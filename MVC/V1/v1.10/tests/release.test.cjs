// Unit, integration and regression describe different questions. The Bear
// regression below uses the real detector without opening a browser.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"), os=require("node:os"), path=require("node:path");
const {execFileSync}=require("node:child_process");
const {detectMedia}=require("../google/media-detector.js");
const {makeBrowser,flush}=require("./ui-harness.cjs");
const Media=require("../domain/media.js");
const sample=require("./browser/snapshot.js");

test("T-003 · Regression lesson — qualified and full names produce the same ID",()=>{
    // Arrange a complete TV header.
    const panel={title:"The Bear",subtitle:"2022 · Drama · 5 seasons"};
    // Act with two valid ways of finding one show.
    const qualified=detectMedia("bear series",panel);
    const full=detectMedia("the bear",panel);
    // Assert independently specified results, including a negative case.
    assert.equal(qualified?.title,"The Bear");
    assert.equal(Media.identity(qualified),"tv:2022:the bear");
    assert.equal(Media.identity(full),Media.identity(qualified));
    assert.equal(detectMedia("bear movie",panel),null);
});

function profiles(t){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),"watchlist-rc-"));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const file=name=>path.join(dir,name+".json");
    return {
        raw:name=>JSON.parse(fs.readFileSync(file(name),"utf8")),
        run(mode,name="a"){
            const out=execFileSync(process.execPath,[path.join(__dirname,"fixtures/profile.cjs"),mode,file(name)],
                {encoding:"utf8",timeout:30000});
            return out?JSON.parse(out):null;
        }
    };
}
test("T-031 · Independent file-backed stores isolate two simulated profiles",t=>{
    const p=profiles(t);
    const a=p.run("new","a");
    assert.equal(a.length,20);
    assert.deepEqual(p.run("read","b"),[]);
    assert.deepEqual(p.run("read","a"),a);
});
test("T-032 T-041 · Fresh Node process recovers the exact 20-record snapshot",t=>{
    const p=profiles(t);
    const initial=p.run("new"), original=p.raw("a");
    assert.equal(initial.length,20);
    assert.equal(new Set(initial.map(e=>e.id)).size,20);
    assert.equal(new Set(initial.map(e=>e.status)).size,3);
    assert.equal(new Set(initial.map(e=>e.type)).size,2);
    const reopened=p.run("read");
    assert.deepEqual(reopened,initial);
    assert.deepEqual(p.raw("a"),original);
    for(const entry of initial) assert.deepEqual(original["media:"+entry.id],entry);
});
test("T-033 T-047 · Upgrade original PoC data twice, edit one legacy row and preserve the other 19",async t=>{
    const p=profiles(t);
    p.run("old");
    const raw=p.raw("a");
    sample.verify(raw);
    const before=sample.canonical(raw);
    const first=p.run("read");
    assert.equal(first.length,20);
    assert.deepEqual(p.run("read"),first);
    assert.deepEqual(first,Object.values(raw).map(x=>Media.read(x)));
    sample.compare(p.raw("a"),before);
    const b=makeBrowser();
    Object.assign(b.db,structuredClone(raw));
    const page=b.open("dashboard"),pop=b.open("popup"),list=b.open("my watchlist");
    await flush();
    assert.equal(page.byClass("media-title").length,20);
    assert.equal(pop.byClass("media-title").length,3);
    list.byClass("expand")[0].click();
    assert.equal(list.rows().length,20);
    const index=page.byClass("media-title").findIndex(n=>n.textContent==="Archive test 01");
    assert.notEqual(index,-1);
    const select=page.byClass("status-select")[index];
    select.value="watched";
    await select.change(); await flush();
    const key=sample.key(sample.inputs[0]);
    assert.equal(b.db[key].schemaVersion,1);
    assert.equal(b.db[key].status,"watched");
    assert.equal(b.db[key].dateAdded,raw[key].dateAdded);
    assert.equal(b.db[key].watchedAt,b.db[key].updatedAt);
    for(const k in raw) if(k!==key) assert.deepEqual(b.db[k],raw[k]);
    assert.deepEqual(b.errors,[]);
});
test("T-009 T-019 T-034 T-047 · Offline popup to dashboard and back using the real worker in a simulated browser",async()=>{
    const b=makeBrowser();
    const source=b.open("bear series","The Bear","2022 · Drama · 5 seasons");
    await flush();
    assert.deepEqual(b.db,{});
    await source.button().click();
    await flush();
    assert.equal(b.db["media:tv:2022:the bear"].status,"plan_to_watch");
    const pop=b.open("popup");
    await flush();
    await pop.get("open-dashboard").click();
    assert.deepEqual(b.tabs,["dashboard.html"]);
    const dash=b.open("dashboard");
    await flush();
    const control=dash.byClass("status-select")[0];
    control.value="watching"; await control.change(); await flush();
    const reopened=b.open("popup");
    await flush();
    assert.equal(reopened.byClass("status-select")[0].value,"watching");
    assert.deepEqual(b.requests,[]);
    assert.deepEqual(b.errors,[]);
});
test("T-011 T-040 · Two simultaneous qualified Google tabs preserve the same saved progress",async()=>{
    const b=makeBrowser();
    const a=b.open("bear series","The Bear","2022 · Drama · 5 seasons");
    const c=b.open("the bear","The Bear","2022 · Drama · 5 seasons");
    await flush();
    await Promise.all([a.button().click(),c.button().click()]);
    await flush();
    assert.deepEqual(Object.keys(b.db),["media:tv:2022:the bear"]);
    assert.equal(a.button().textContent,"Added to Watchlist");
    assert.equal(c.button().textContent,"Added to Watchlist");
    const list=b.open("my watchlist"); await flush();
    const select=list.byClass("status-select")[0];
    select.value="watched"; await select.change(); await flush();
    const saved=structuredClone(b.db);
    const again=b.open("bear series","The Bear","2022 · Drama · 5 seasons");
    await flush(); await again.button().click(); await flush();
    assert.deepEqual(b.db,saved);
    assert.equal(b.db["media:tv:2022:the bear"].status,"watched");
    assert.deepEqual(b.errors,[]);
});
