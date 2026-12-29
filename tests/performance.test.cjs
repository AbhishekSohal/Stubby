const test = require("node:test");
const assert = require("node:assert/strict");
const { makeBrowser, flush } = require("./ui-harness.cjs");
const { fixture, toStore, newest, stats } = require("./perf-fixtures.cjs");
const { identity } = require("../domain/media.js");
const { totals } = require("../domain/collection.js");

function start(records) {
    const b = makeBrowser();
    Object.assign(b.db, toStore(records));
    return b;
}
const ids = rows => rows.map(r => r.id);

// Reconstruct identity from what a user sees. No IDs are added to Google's DOM.
function checkRows(nodes, expected) {
    const actual = nodes.map(row => {
        const [info, actions] = row.children;
        const [title, details] = info.children;
        const [year, format] = details.textContent.split(" · ");
        assert(["TV Show","Movie"].includes(format));
        return [identity({title:title.textContent, year:+year, type:format==="Movie"?"movie":"tv"}),
            actions.children[0].children[0].value];
    });
    assert.deepEqual(actual, expected.map(e => [e.id,e.status]));
}
function checkDashboard(dash, expected, full=expected) {
    checkRows(dash.get("watchlist").children,expected);
    const counts = totals(full);
    for (const [control,name] of [["total","all"],["pending","plan_to_watch"],["watching","watching"],["watched","watched"]])
        assert.equal(+dash.get(control+"-count").textContent, counts[name]);
}
function checkKeys(b, records) {
    const saved = Object.values(b.db);
    assert.deepEqual(ids(saved).sort(),ids(records).sort());
    for (const entry of records) assert.deepEqual(b.db["media:"+entry.id],entry);
}
test("T-038 · p95 uses rank 19 in 20 measured runs and median uses the middle pair", () => {
    const samples = Array.from({length:20},(_,i)=>20-i);
    assert.deepEqual(stats(samples),{median:10.5,p95:19});
    assert.equal(samples[0],20);
});

for (const size of [100, 500, 1000]) test("T-049 · "+size+" exact records across actions, three views and restart",async()=>{
    const records = fixture(size), b = start(records);
    const ordered = newest(records);
    const dash = b.open("dashboard"), pop = b.open("popup"), g = b.open("my watchlist");
    await flush();
    const preview = () => pop.get("watchlist").children;
    checkKeys(b, records);
    checkDashboard(dash, ordered);
    checkRows(preview(), ordered.slice(0,3));
    checkRows(g.rows(), ordered.slice(0,3));
    g.byClass("expand")[0].click();
    checkRows(g.rows(), ordered);
    const before = g.rows();
    const search = dash.get("search-titles"), type = dash.get("type-filter");
    const listCalls = () => b.messages.filter(m=>m.action==="LIST").length;
    const initial = listCalls();
    search.value = " sample    0 "; search.input();
    type.value="tv"; type.change();
    dash.get("watching-tab").click();
    const subset = ordered.filter(e => e.title.includes("Sample 0") && e.type==="tv" && e.status==="watching");
    assert(subset.length>0);
    checkDashboard(dash,subset,records);
    search.value=""; search.input();
    type.value="all"; type.change();
    dash.get("all-tab").click();
    checkDashboard(dash,ordered);
    assert.equal(listCalls(), initial);
    const changed = ordered[0];
    const select = pop.byClass("status-select")[0];
    select.value=changed.status==="watching"?"watched":"watching";
    await select.change();
    await flush();
    const updated = b.db["media:"+changed.id];
    assert.equal(updated.status,select.value);
    assert.equal(updated.dateAdded,changed.dateAdded);
    const wanted = [updated, ...ordered.slice(1)];
    checkKeys(b,wanted);
    checkDashboard(dash,wanted);
    const after = g.rows();
    checkRows(after,wanted);
    assert(after.every((row,i)=>row===before[i]));
    const lastIndex = size-1;
    await dash.byClass("remove-button")[lastIndex].click();
    await dash.byClass("confirm-remove")[lastIndex].click();
    await flush();
    const remaining = wanted.slice(0,-1);
    checkKeys(b,remaining);
    checkDashboard(dash,remaining);
    checkRows(g.rows(), remaining);
    await dash.findText("Undo").click();
    await flush();
    checkDashboard(dash,wanted);
    checkRows(g.rows(),wanted);
    checkRows(preview(),wanted.slice(0,3));
    checkKeys(b,wanted);
    assert.deepEqual(b.errors,[]);
    // Rebuild both worker and views from only the durable bytes.
    const restarted = makeBrowser();
    Object.assign(restarted.db,structuredClone(b.db));
    const fresh = restarted.open("dashboard");
    await flush();
    checkDashboard(fresh,wanted);
    checkKeys(restarted,wanted);
    assert.equal(restarted.messages.filter(m=>m.action!=="LIST").length,0);
});

function readProbe(b) {
    const store = b.chrome.storage.local, get = store.get;
    let reads = 0, release;
    const paused = new Promise(r=>{release=r;});
    store.get = async key => {
        if (key !== null) return get(key);
        reads++;
        const data = await get(key);
        if (reads===1) await paused;
        return data;
    };
    const send = (action="LIST", fields={}, url="chrome-extension://test-extension/dashboard.html") =>
        b.chrome.runtime.sendMessage({channel:"watchlist",action,...fields},{id:"test-extension",frameId:0,url});
    return {send, release, reads:()=>reads};
}
test("T-038 · Only simultaneous authorized readers share work, no retained snapshot",async()=>{
    const b=start(fixture(100));
    const p=readProbe(b);
    const a=p.send();
    await flush();
    const c=p.send("LIST",{},"chrome-extension://test-extension/popup.html");
    assert.equal((await p.send("LIST",{},"https://www.google.com/search?q=unknown")).code,"FORBIDDEN");
    p.release();
    const [first,second]=await Promise.all([a,c]);
    assert.equal(p.reads(),1);
    assert.deepEqual(first,second);
    assert.notEqual(first.result.entries, second.result.entries);
    await p.send();
    assert.equal(p.reads(),2);
    assert.equal(b.listeners(),0);
});
test("T-038 · A pending write separates two read groups, even when the first read finishes late",async()=>{
    const entry=fixture(100)[0];
    const b=start([entry]), p=readProbe(b);
    const old=p.send();
    await flush();
    const write=p.send("UPDATE_STATUS",{id:entry.id,status:"watched"});
    const current=p.send();
    p.release();
    assert.equal((await old).result.entries[0].status,"plan_to_watch");
    assert((await write).ok);
    assert.equal((await current).result.entries[0].status,"watched");
    assert.equal(p.reads(),2);
    assert.equal(b.listeners(),0);
});
test("T-038 · An external storage change also invalidates a pending read",async()=>{
    const entry=fixture(100)[0];
    const b=start([entry]), p=readProbe(b);
    const old=p.send();
    await flush();
    await b.chrome.storage.local.remove("media:"+entry.id);
    const fresh=p.send();
    p.release();
    assert.equal((await old).result.entries.length,1);
    assert.equal((await fresh).result.entries.length,0);
    assert.equal(p.reads(),2);
    assert.equal(b.listeners(),0);
});
test("T-038 · A failed read releases every waiter and the next read retries", async()=>{
    const b=start(fixture(100)), store=b.chrome.storage.local;
    const original=store.get;
    let attempts=0;
    store.get=async()=>{attempts++; throw new Error("temporary error");};
    const dash=b.open("dashboard"), pop=b.open("popup");
    await flush();
    assert.equal(attempts,1);
    assert(!dash.get("read-error").hidden && !pop.get("read-error").hidden);
    store.get=original;
    await pop.get("retry").click();
    assert.equal(pop.get("total-count").textContent,"100 titles");
    assert.equal(b.listeners(),2);
});
test("T-039 · Ignore unrelated text, keep relevant text, mixed batches and navigation",async()=>{
    const b=makeBrowser(), tab=b.open("bear series","The Bear","2022 · Drama · 5 seasons");
    await flush();
    const textAt = parentElement => ({type:"characterData",target:{parentElement}});
    const noise = textAt(tab.native);
    const scans=tab.metrics.scans;
    for(let i=0;i<40;i++) tab.body.signal([noise]);
    for(let i=0;i<10;i++) tab.w.poll();
    assert.equal(tab.metrics.scans,scans);
    assert(!tab.scheduled());
    assert.equal(b.messages.length,1);
    tab.panel.details.textContent="2022 · Drama · 2h";
    tab.body.signal([noise,textAt(tab.panel.details)]);
    tab.body.signal([noise,{type:"childList",target:tab.search}]);
    assert.equal(tab.metrics.schedules,1);
    tab.tick();
    assert.equal(tab.buttonCount(),0);
    tab.panel.details.textContent="2022 · Drama · 5 seasons";
    tab.body.signal([textAt(tab.panel.details)]);
    tab.tick();
    await flush();
    assert.equal(tab.buttonCount(),1);
    tab.w.location.search="?q=unrelated";
    tab.body.signal([noise]);
    tab.tick();
    assert.equal(tab.buttonCount(),0);
    assert.equal(b.listeners(),0);
});
test("T-039 · A relevant row can change metadata, status and confirm removal after reuse",async()=>{
    const item=fixture(100).find(e=>e.type==="tv" && e.status==="plan_to_watch");
    const b=start([item]), g=b.open("my watchlist");
    await flush();
    const row=g.rows()[0];
    const select=g.byClass("status-select")[0];
    await g.findText("Remove").click();
    await b.chrome.storage.local.set(toStore([{...item,seasons:19,status:"watching"}]));
    await flush();
    assert.equal(g.rows()[0],row);
    assert.equal(g.byClass("status-select")[0],select);
    assert.equal(select.value,"watching");
    assert(g.byClass("details")[0].textContent.endsWith("19 seasons"));
    assert(!g.findText("Remove now"));
    select.value="plan_to_watch";
    await select.change();
    await flush();
    assert.equal(b.db["media:"+item.id].status,"plan_to_watch");
    await g.findText("Remove").click();
    await g.findText("Remove now").click();
    await flush();
    assert.equal(g.rows().length,0);
});
test("T-038 · Flipboard steps touch just two row labels and filtering preserves selection semantics",async()=>{
    const b=start(fixture(100));
    const dash=b.open("dashboard");
    await flush();
    let writes=0;
    for(const t of dash.byClass("media-title")) {
        const original=t.setAttribute.bind(t);
        t.setAttribute=(key,v)=>{if(key==="aria-pressed")writes++;original(key,v);};
    }
    dash.get("next").click();
    assert.equal(writes,2);
    const search=dash.get("search-titles");
    for (const text of ["no match","sample 001",""]) {
        search.value=text; search.input();
        const selected=dash.byClass("media-title").filter(t=>t.getAttribute("aria-pressed")==="true");
        assert.equal(selected.length, text==="no match"?0:1);
        if (selected.length) assert.equal(selected[0].textContent,dash.get("board-title").textContent);
    }
});
