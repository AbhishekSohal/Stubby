// Exercise the disposable package and its navigation without claiming Chrome paint data.
const {test,after} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const {build} = require("./build-lab.cjs");
const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"watchlist-lab-"));
after(()=>fs.rmSync(dir,{recursive:true,force:true}));
const destination=build(path.join(dir,"lab"));
const read=file=>fs.readFileSync(path.join(destination,file),"utf8");
const manifest=JSON.parse(read("manifest.json"));
const fixtureScript=new vm.Script(read("fixtures.js"));

test("Lab build is offline, links all assets and adds LIST only for its fixture",()=>{
    assert.throws(()=>build(destination),{code:"EEXIST"});
    assert.deepEqual(manifest.permissions,["storage"]);
    for(const key of ["content_scripts","host_permissions","key"]) assert(!Object.hasOwn(manifest,key));
    assert.match(manifest.content_security_policy.extension_pages,/connect-src 'none'/);
    assert.match(manifest.content_security_policy.extension_pages,/style-src 'self' 'sha256-/);
    for(const page of ["lab","dashboard","popup","control","fixture"]) {
        const markup=read(page+".html");
        for(const [,file] of markup.matchAll(/(?:src|href)="([^"]+)"/g)) assert(read(file).length);
        const scripts=[...markup.matchAll(/script src="([^"]+)"/g)].map(m=>m[1]);
        for (const script of scripts) new vm.Script(read(script));
        if(page==="dashboard"||page==="popup") assert.deepEqual(scripts.slice(-2),["probe.js","pages.js"]);
        if(page==="fixture") assert.deepEqual(scripts.slice(-2),["probe.js","content.js"]);
    }
    const sender={id:"lab",url:"chrome-extension://lab/fixture.html",frameId:0};
    const policy=vm.runInNewContext(read("background/message-policy.js")+"\nWatchlistPolicy",
        {URL,chrome:{runtime:{id:"lab"}}});
    for(const action of ["LIST","ADD","UPDATE_STATUS","REMOVE","RESTORE","OPEN_DASHBOARD","IS_SAVED"])
        assert.equal(policy.rejection({channel:"watchlist",action},sender),action==="LIST"?null:"FORBIDDEN");
    const main=fs.readFileSync(path.join(__dirname,"../background/message-policy.js"),"utf8");
    assert(!main.includes("fixture.html"));
});

// Small mocks of the browser navigation, storage and layout surfaces. Production
// row rendering and the worker are exercised separately in performance.test.cjs.
async function simulate(db) {
    const session=new Map();
    const sessionStorage={getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)};
    const current=()=>JSON.parse(session.get("perf19") || "null");
    const chrome={runtime:{getManifest:()=>manifest},storage:{local:{
        get:async()=>structuredClone(db),
        remove:async ids=>ids.forEach(id=>delete db[id]),
        set:async data=>Object.assign(db,structuredClone(data))
    }}};
    let file="lab.html", count=0;
    while(++count<=75) {
        let next;
        const location={replace:page=>{next=page;},reload:()=>{next=file;}};
        const state=current(), entries=Object.values(db), n=entries.length;
        const total=value=>entries.filter(x=>x.status===value).length;
        const summary=[n+" titles",total("plan_to_watch")+" to watch",total("watching")+" watching",
            total("watched")+" watched"].join(" · ");
        const node=()=>({firstChild:{},dispatchEvent(){},append(){},getBoundingClientRect:()=>({width:104})});
        const ids=new Map([["total-count",{textContent:String(n)}]]);
        const document={visibilityState:"visible",createElement:node,getElementById(id) {
            if(!ids.has(id)) ids.set(id,node());
            return ids.get(id);
        },querySelectorAll:()=>Array.from({length:state?.surface==="dashboard"?n:3},node),
            querySelector:()=>({textContent:summary})};
        ids.set("watchlist-container",{shadowRoot:document});
        const window={MutationObserver:class {},addEventListener:(name,handler)=>{if(name==="load")setImmediate(handler);},dispatchEvent(){}};
        const context=vm.createContext({sessionStorage,location,chrome,document,window,performance,
            Event,PerformanceObserver:class {static supportedEntryTypes=[];},
            requestAnimationFrame:fn=>setImmediate(fn),setTimeout:(fn,ms)=>{if(ms<30000)setImmediate(fn);},
            getSearchQuery:()=>"",getWatchlistSnapshot:async()=>({entries}),requestWatchlist(){},
            innerWidth:1280,innerHeight:720,devicePixelRatio:1,navigator:{userAgent:"fixture",hardwareConcurrency:1}});
        if(file==="lab.html") {
            fixtureScript.runInContext(context);
            vm.runInContext(read("lab.js"),context);
            if(!state) ids.get("run").onclick();
        } else {
            vm.runInContext(read("probe.js"),context);
            if(["dashboard","popup","embedded"].includes(state.surface)) await context.getWatchlistSnapshot();
        }
        for(let turn=0;turn<120&&!next;turn++) {
            await new Promise(resolve=>setImmediate(resolve));
            if(ids.get("status")?.textContent?.startsWith("Run stopped") || state?.done) break;
        }
        if(!next) return {state:current(),status:ids.get("status")?.textContent};
        file=next;
    }
    assert.fail("Navigation did not settle");
}

test("Lab refuses to seed a store with unexpected data",async()=>{
    const db={unrelated:{id:"example"}};
    const result=await simulate(db);
    assert.match(result.status,/Unexpected records/);
    assert.deepEqual(db,{unrelated:{id:"example"}});
});
test("Lab driver completes three sets of 21 reads, two activity runs and both capacity checks",async()=>{
    const db={};
    const {state,status}=await simulate(db);
    assert.equal(state.done,true,status);
    assert.match(status,/Local run complete/);
    assert.deepEqual(state.timings.map(t=>[t.surface,t.size,t.samples.length]),[
        ["dashboard",100,20],["popup",100,20],["embedded",100,20],["dashboard",500,0],["dashboard",1000,0]]);
    assert.deepEqual(state.overhead.map(t=>[t.enabled,t.inputs.length]),[[false,40],[true,40]]);
    assert.equal(Object.keys(db).length,1000);
});
