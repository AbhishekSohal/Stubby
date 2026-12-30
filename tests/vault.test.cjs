const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const {browser,access,command,base,google,popup,dashboard,src}=require("./vault-browser.cjs");
const {fixture,toStore}=require("./perf-fixtures.cjs");
const phrase="a disposable test phrase only";
const start=(setup=true,allow=false,fields={})=>access("UNLOCK",{phrase,accepted:true,setup,google:allow,...fields});
const sample={title:"Test Movie",year:2007,type:"movie"};
const unlocked=async(b,setup=true,allow=false)=>{
    const r=await b.send(start(setup,allow),popup);
    assert.equal(r.ok,true);assert(r.result.ticket);return r.result.ticket;
};

test("Vault · Consent, sender and missing-ticket checks precede access to old records", async()=>{
    const db=toStore(fixture(100).slice(0,2)), b=browser(db);
    const local=b.chrome.storage.local, get=local.get;
    let reads=0;local.get=async k=>{reads++;return get(k);};
    assert.equal((await b.send(access("STATE"))).result.mode,"setup");
    for(const fields of [{accepted:false},{setup:false},{google:"yes"},{phrase:" "},{phrase:"short"}])
        assert.equal((await b.send(start(true,false,fields))).ok,false);
    for(const url of [google+"test",base+"/other.html",dashboard+".evil","https://example.org/"])
        assert.equal((await b.send(start(),url)).ok,false);
    await assert.rejects(b.send(start(),popup,{frameId:1}));
    assert.equal((await b.send(command(null,"LIST"))).ok,false);
    assert.equal((await b.send(access("CHECK"),google+"private")).result,null);
    assert.deepEqual(b.db,db);assert.equal(reads,0);
});

test("Vault · 20 exact entries, opaque identifiers, worker suspension, full restart and wrong phrase",async()=>{
    const old=fixture(100).slice(0,20), b=browser({...toStore(old),unrelated:42});
    const ticket=await unlocked(b);
    assert.deepEqual(Object.keys(b.db).sort(),["stubbyAccess","stubbyVault","unrelated"]);
    assert.equal(b.db.unrelated,42);
    assert(!JSON.stringify(b.db).includes("Sample"));
    assert(!JSON.stringify([b.db,b.ram]).includes(phrase));
    assert(!JSON.stringify(b.db).includes(b.ram.stubbyAccess.secret));
    b.restart();
    const list=async t=>(await b.send(command(t,"LIST"))).result.entries;
    const order=entries=>entries.sort((a,b)=>a.id.localeCompare(b.id));
    assert.deepEqual(order(await list(ticket)),order(old));
    b.restart(true);
    assert.equal((await b.send(command(ticket,"LIST"))).ok,false);
    const prior=structuredClone(b.db);
    for(const m of [start(),start(false,false,{phrase:phrase+"x"})])assert.equal((await b.send(m)).ok,false);
    assert.deepEqual(b.db,prior);
    assert.deepEqual(order(await list(await unlocked(b,false))),order(old));
});

test("Vault · Google opt-in, lock, stale edits, duplicate safety, Undo and status persistence",async()=>{
    const b=browser();
    const off=await unlocked(b);
    const result=google+"test+movie", embedded=google+"my+watchlist";
    assert.equal((await b.send(command(off,"ADD",{media:sample}),result)).ok,false);
    assert.equal((await b.send(access("CHECK"),result)).result,null);
    assert.equal((await b.send(access("LOCK"),result)).ok,false);
    await b.send(access("LOCK"));
    const on=await unlocked(b,false,true);
    assert.equal((await b.send(access("CHECK"),embedded)).result,on);
    assert.equal((await b.send(command(on,"LIST"),result)).ok,false);
    const add=()=>b.send(command(on,"ADD",{media:sample}),result);
    const iv=b.db.stubbyVault.iv;
    assert.deepEqual((await Promise.all([add(),add()])).map(r=>r.result),[true,false]);
    assert.notEqual(iv,b.db.stubbyVault.iv);
    const {id}=(await b.send(command(on,"LIST"),embedded)).result.entries[0];
    assert.equal((await b.send(command(on,"UPDATE_STATUS",{id,status:"watching"}),popup)).ok,true);
    const removed=(await b.send(command(on,"REMOVE",{id}),embedded)).result;
    assert.equal(removed.status,"watching");
    assert((await b.send(command(on,"RESTORE",{record:removed}),embedded)).result);
    const [,oldWrite]=await Promise.all([b.send(access("LOCK")),b.send(command(on,"REMOVE",{id}),embedded)]);
    assert.equal(oldWrite.ok,false);assert.deepEqual(b.ram,{});
    const next=await unlocked(b,false,true);
    assert.notEqual(next,on);assert.equal((await add()).ok,false);
    assert.equal((await b.send(command(next,"LIST"))).result.entries[0].status,"watching");
});

test("Vault · Interrupted cleanup resumes, mismatched old records block migration",async()=>{
    const old=toStore(fixture(100).slice(0,3)), b=browser(old);
    const area=b.chrome.storage.local, remove=area.remove;
    area.remove=async ids=>{await remove(ids[0]);throw new Error("interrupted");};
    assert.equal((await b.send(start())).ok,false);
    assert.deepEqual(b.ram,{});
    const key=Object.keys(old)[1];const stored=structuredClone(b.db.stubbyVault);
    b.db[key].title="Changed externally";
    area.remove=remove;
    assert.equal((await b.send(start(false))).ok,false);
    assert.deepEqual(b.db.stubbyVault,stored);assert.equal(b.db[key].title,"Changed externally");
    b.db[key]=old[key];
    const ticket=await unlocked(b,false);
    assert.equal((await b.send(command(ticket,"LIST"))).result.entries.length,3);
    assert(!Object.keys(b.db).some(k=>k.startsWith("media:")));
});

test("Vault · Quota and failed readback retain legacy data and never unlock",async()=>{
    const old=toStore(fixture(100).slice(0,3)), b=browser(old);
    const area=b.chrome.storage.local, set=area.set;
    area.set=async()=>{throw new Error("quota");};
    assert.equal((await b.send(start())).code,"QUOTA");assert.deepEqual(b.db,old);
    area.set=async patch=>{await set(patch);b.db.stubbyVault.data="AAAA";};
    assert.equal((await b.send(start())).ok,false);assert.deepEqual(b.ram,{});
    for(const [k,v] of Object.entries(old))assert.deepEqual(b.db[k],v);
});

test("Vault · Damaged authenticated data fails closed and cannot be overwritten by Add",async()=>{
    const b=browser(), t=await unlocked(b);
    b.db.stubbyVault.data="AAAA";
    const before=structuredClone(b.db);
    for(const msg of [command(t,"LIST"),command(t,"ADD",{media:sample})])
        assert.equal((await b.send(msg)).ok,false);
    assert.deepEqual(b.db,before);
});

test("Vault · A 1000-title migration keeps unreadable rows and the complete list",async()=>{
    const b=browser({...toStore(fixture(1000)),"media:bad":null});
    const t=await unlocked(b);
    const r=await b.send(command(t,"LIST"));
    assert.equal(r.result.entries.length,1000);assert.equal(r.result.skipped,1);
    assert(!JSON.stringify(b.db).includes("media:"));
});

test("Consent · The shipped content scripts ignore page data before permission and after Lock",async()=>{
    const b=browser(), url=google+"sample", wait=()=>new Promise(r=>setTimeout(r,12));
    let reads=0, observers=0, polls=0;
    const w={location:{get pathname(){reads++;return "/search";},get search(){reads++;return "?q=";}},
        addEventListener(){},removeEventListener(){}};
    const env=vm.createContext({chrome:b.api(url),window:w,URLSearchParams,document:{documentElement:{}},
        MutationObserver:class{observe(){observers++;}disconnect(){observers--;}},
        setInterval(){polls++;return 1;},clearInterval(){polls--;},clearTimeout(){}});
    for(const name of JSON.parse(src("manifest.json")).content_scripts[0].js)vm.runInContext(src(name),env,{filename:name});
    await wait();assert.equal(reads,0);
    await unlocked(b);await wait();assert.equal(reads,0);assert.equal(observers,0);assert.equal(polls,0);
    await b.send(access("LOCK"));await unlocked(b,false,true);await wait();
    assert(reads>0);assert.equal(observers,1);assert.equal(polls,1);
    await b.send(access("LOCK"));await wait();assert.equal(observers,0);assert.equal(polls,0);
    const previous=reads;vm.runInContext("scheduleReconcile();currentPageMatch();",env);
    assert.equal(reads,previous);
});
