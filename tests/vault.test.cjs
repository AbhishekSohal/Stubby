const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const {browser,access,command,base,google,popup,dashboard,src}=require("./vault-browser.cjs");
const {fixture,toStore}=require("./perf-fixtures.cjs");
const phrase="a disposable test phrase only";
const list={channel:"watchlist",action:"LIST"};
const sample={title:"Test Movie",year:2007,type:"movie"};
const opt=enabled=>access("GOOGLE",{enabled});
const convert=fields=>access("CONVERT",{phrase,accepted:true,...fields});
async function enable(b) {
    assert((await b.send(opt(true),popup)).ok);
    const r=await b.send(access("CHECK"),google+"dune");
    assert(r.result);
    return r.result;
}

// Generate the old beta format independently, only in the test suite.
function oldBox(records) {
    const {randomBytes,pbkdf2Sync,createCipheriv}=require("node:crypto");
    const salt=randomBytes(16), iv=randomBytes(12);
    const cipher=createCipheriv("aes-256-gcm",pbkdf2Sync(phrase,salt,600000,32,"sha256"),iv);
    cipher.setAAD(Buffer.from("Stubby/v1/PBKDF2-SHA256/600000/AES-256-GCM/"+salt.toString("base64")));
    const data=Buffer.concat([cipher.update(JSON.stringify(records)),cipher.final(),cipher.getAuthTag()]);
    return {version:1,salt:salt.toString("base64"),iv:iv.toString("base64"),data:data.toString("base64")};
}
test("Local · Empty profile opens without setup or Google access",async()=>{
    const b=browser();
    assert.deepEqual((await b.send(access("STATE"))).result,{mode:"local",google:false,welcome:true});
    assert.deepEqual((await b.send(list,popup)).result,{entries:[],skipped:0});
    assert.deepEqual(b.db,{});
    assert.equal((await b.send(access("UNLOCK"))).ok,false);
});
test("Local · 20 unchanged records on upgrade and restart without changing the list",async()=>{
    const db={...toStore(fixture(100).slice(0,20)),unrelated:42,stubbyAccess:"old"};
    const b=browser(db);
    for(const full of [false,true]) {
        b.restart(full);
        assert.equal((await b.send(list)).result.entries.length,20);
        assert.deepEqual(b.db,db);
        assert.equal((await b.send(access("CHECK"),google+"test")).result,null);
    }
});
test("Consent · No other sender may enable Google or convert a list",async()=>{
    const b=browser();
    for(const url of [google+"test",base+"/other.html",dashboard+".evil","https://example.org/"]) {
        for(const m of [opt(true),convert(),list]) assert.equal((await b.send(m,url)).ok,false);
    }
    await assert.rejects(b.send(opt(true),popup,{frameId:1}));
    assert.equal((await b.send(opt("yes"))).ok,false);
    assert.deepEqual(b.db,{});
});
test("Consent · Persistent grant, duplicate safety, Undo, stale clicks and revocation",async()=>{
    const b=browser(), result=google+"test+movie", embedded=google+"my+watchlist";
    assert.equal((await b.send(list,embedded)).ok,false);
    const on=await enable(b);
    b.restart(true);
    assert.equal((await b.send(access("CHECK"),embedded)).result,on);
    assert.equal((await b.send(command(on,"LIST"),result)).ok,false);
    const add=()=>b.send(command(on,"ADD",{media:sample}),result);
    assert.deepEqual((await Promise.all([add(),add()])).map(r=>r.result),[true,false]);
    const {id}=(await b.send(command(on,"LIST"),embedded)).result.entries[0];
    assert((await b.send({channel:"watchlist",action:"UPDATE_STATUS",id,status:"watching"},popup)).ok);
    const record=(await b.send(command(on,"REMOVE",{id}),embedded)).result;
    assert.equal(record.status,"watching");
    assert((await b.send(command(on,"RESTORE",{record}),embedded)).ok);
    const [,stale]=await Promise.all([b.send(opt(false)),b.send(command(on,"REMOVE",{id}),embedded)]);
    assert.equal(stale.ok,false);
    b.restart(true);
    assert.equal((await b.send(access("CHECK"),embedded)).result,null);
    assert.notEqual(await enable(b),on);
    assert.equal((await add()).ok,false);
    assert.equal((await b.send(list)).result.entries[0].status,"watching");
});
test("Consent · Failed revocation is reported and can be retried",async()=>{
    const b=browser(), ticket=await enable(b), area=b.chrome.storage.local, set=area.set;
    area.set=async()=>{throw new Error("unavailable");};
    assert.equal((await b.send(opt(false))).ok,false);
    assert.equal((await b.send(access("CHECK"),google+"a")).result,ticket);
    area.set=set;
    assert((await b.send(opt(false))).ok);
    assert.equal((await b.send(access("CHECK"),google+"a")).result,null);
});
const records=toStore(fixture(100).slice(0,20)), box=oldBox(records);
test("Conversion · Existing vault requires informed consent and its original phrase",async()=>{
    const b=browser({stubbyVault:box,stubbyAccess:"old",other:5});
    assert.equal((await b.send(access("STATE"))).result.mode,"convert");
    const before=structuredClone(b.db);
    for(const m of [list,opt(true),convert({accepted:false}),convert({phrase:phrase+"x"})])
        assert.equal((await b.send(m)).ok,false);
    assert.equal((await b.send(convert(),google+"test")).ok,false);
    assert.deepEqual(b.db,before);
    assert((await b.send(convert())).ok);
    b.restart(true);
    assert.deepEqual(b.db,{...records,other:5});
    assert.equal((await b.send(list)).result.entries.length,20);
});
test("Conversion · Conflicts and damaged vaults block replacement",async()=>{
    for (const initial of [{stubbyVault:box,[Object.keys(records)[0]]:42},
        {stubbyVault:{...box,data:"broken"}},{stubbyVault:null}]) {
        const b=browser(initial);
        assert.equal((await b.send(convert())).ok,false);
        assert.deepEqual(b.db,initial);
    }
});
test("Conversion · Quota, incomplete writes and failed cleanup retain the vault until retry",async()=>{
    const b=browser({stubbyVault:box}), area=b.chrome.storage.local, {set,remove}=area;
    area.set=async()=>{throw new Error("quota");};
    assert.equal((await b.send(convert())).ok,false);
    assert.deepEqual(b.db,{stubbyVault:box});
    area.set=async data=>set(Object.fromEntries(Object.entries(data).slice(0,3)));
    assert.equal((await b.send(convert())).ok,false);
    assert.deepEqual(b.db.stubbyVault,box);
    area.set=set;
    area.remove=async k=>{if(k==="stubbyVault")throw new Error("interrupted");await remove(k);};
    assert.equal((await b.send(convert())).ok,false);
    assert.equal((await b.send(list)).ok,false);
    area.remove=remove;
    assert((await b.send(convert())).ok);
    assert.deepEqual(b.db,records);
});
test("Conversion · 1000 titles and one unrecognized record survive exactly",async()=>{
    const data={...toStore(fixture(1000)),"media:unknown":{bad:1}};
    const b=browser({stubbyVault:oldBox(data)});
    assert((await b.send(convert())).ok);
    assert.deepEqual(b.db,data);
});

test("Consent · The shipped content scripts ignore page data before permission and after revocation",async()=>{
    const b=browser(), url=google+"sample", wait=()=>new Promise(r=>setTimeout(r,12));
    let reads=0, observers=0, polls=0;
    const w={location:{get pathname(){reads++;return "/search";},get search(){reads++;return "?q=";}},
        addEventListener(){},removeEventListener(){}};
    const env=vm.createContext({chrome:b.api(url),window:w,URLSearchParams,document:{documentElement:{}},
        MutationObserver:class{observe(){observers++;}disconnect(){observers--;}},
        setInterval(){polls++;return 1;},clearInterval(){polls--;},clearTimeout(){}});
    for(const name of JSON.parse(src("manifest.json")).content_scripts[0].js)vm.runInContext(src(name),env,{filename:name});
    await wait();assert.equal(reads,0);
    await b.send(opt(false));await wait();assert.equal(reads,0);assert.equal(observers,0);assert.equal(polls,0);
    await enable(b);await wait();
    assert(reads>0);assert.equal(observers,1);assert.equal(polls,1);
    await b.send(opt(false));await wait();assert.equal(observers,0);assert.equal(polls,0);
    const previous=reads;vm.runInContext("scheduleReconcile();currentPageMatch();",env);
    assert.equal(reads,previous);
});

test("Conversion · Failed attempts return keyboard focus to an enabled field", async () => {
    const elements = {}, attempts = [];
    const el = id => elements[id] ??= {
        reset(){}, addEventListener(name,fn){this[name]=fn;},
        focus(){attempts.push(Boolean(this.disabled));}
    };
    const form = el("access-form"), field = el("phrase");
    form.elements = [field];
    const env = vm.createContext({
        window:{addEventListener(){}}, sessionTicket:null,
        document:{getElementById:el,querySelector:el},
        chrome:{storage:{onChanged:{addListener(){}}},runtime:{
            sendMessage:async m => m.action==="STATE" ? {ok:true,result:{mode:"convert"}} : {ok:false}
        }}
    });
    vm.runInContext(src("ui/access.js"),env);
    await new Promise(resolve => setImmediate(resolve));
    field.value = phrase;
    el("accept-local").checked = true;
    await form.submit({preventDefault(){}});
    assert.deepEqual(attempts,[false,false]);
    assert.equal(field.value,"");
});

test("T-014 · A cached Google document preserves edition confirmation only for the same grant", async () => {
    const b = browser(), events = {}, location = {pathname:"/search",search:"?q=Dune+2021"};
    await enable(b);
    const w = {location,addEventListener(k,f){(events[k]??=new Set()).add(f);},
        removeEventListener(k,f){events[k].delete(f);}};
    const emit = k => Promise.all([...events[k]].map(f=>f({persisted:true})));
    const env = vm.createContext({chrome:b.api(google+"dune"),window:w,URLSearchParams,
        document:{documentElement:{}},MutationObserver:class{observe(){} disconnect(){}},
        setInterval(){},clearInterval(){},clearTimeout(){}});
    const run = code => vm.runInContext(code,env);
    for (const file of ["domain/media.js","storage.js","google/media-detector.js","content.js"]) run(src(file));
    run(`readPanelElements = () => ({});
        readPanel = () => ({title:"Dune",subtitle:"2021 · Sci-fi · 2h 35m"});
        createWatchlistAction = match => ({match,refresh(){},destroy(){},matches(){return false;}});
        subscribeWatchlistChanges = () => () => {};`);
    run(src("google/access.js"));
    const flush = () => new Promise(resolve => setImmediate(resolve));
    await flush();
    location.search = "?q=dune";
    run("reconcilePage()");
    assert.equal(run("action.match.confirmYear"),true);
    await emit("pagehide");
    assert.equal(run("action"),null);
    await emit("pageshow"); await flush();
    assert.equal(run("action.match.confirmYear"),true);
    await emit("pagehide");
    await b.send(opt(false)); await enable(b);
    assert.equal(run("running"),false);
    await emit("pageshow"); await flush();
    assert.equal(run("action.match.confirmYear"),false);
});

test("Welcome · Both choices survive restarts and stale welcome screens cannot change them",async()=>{
    for(const enabled of [false,true]){
        const b=browser();
        const first=flag=>access("GOOGLE",{enabled:flag,initial:true});
        assert((await b.send(first(enabled),popup)).ok);
        assert.equal((await b.send(first(!enabled),dashboard)).ok,false);
        b.restart(true);
        assert.deepEqual((await b.send(access("STATE"))).result,{mode:"local",google:enabled,welcome:false});
        assert((await b.send(opt(false))).ok);
        assert.equal((await b.send(access("STATE"))).result.welcome,false);
    }
});

test("Welcome · A prior grant is kept and an absent preference never opts in",async()=>{
    const prior=browser({stubbyGoogle:require("node:crypto").randomUUID()});
    assert.deepEqual((await prior.send(access("STATE"))).result,{mode:"local",google:true,welcome:false});
    const fresh=browser();
    assert.equal((await fresh.send(access("CHECK"),google+"film")).result,null);
    assert.equal((await fresh.send(access("STATE"))).result.welcome,true);
});

const mediaKey="media:movie:2014:interstellar";
const original={title:"Interstellar",year:2014,details:[{name:"Nolan",id:1},null]};
const reordered={details:[{id:1,name:"Nolan"},null],title:"Interstellar",year:2014};
const orderBox=oldBox({[mediaKey]:original});
test("Conversion order · Verify reordered Chrome storage reads after writing",async()=>{
    const b=browser({stubbyVault:orderBox}), area=b.chrome.storage.local, {set}=area;
    area.set=async data=>{
        assert.deepEqual(structuredClone(data[mediaKey]),original);
        await set({[mediaKey]:reordered});
    };
    assert((await b.send(convert())).ok);
    assert.deepEqual(b.db,{[mediaKey]:reordered});
});
test("Conversion order · Retry with reordered nested fields",async()=>{
    const b=browser({stubbyVault:orderBox,[mediaKey]:reordered});
    assert((await b.send(convert())).ok);
    assert.deepEqual(b.db,{[mediaKey]:reordered});
});
test("Conversion order · Reject changed values, fields, types and array order",async()=>{
    for(const change of [{year:"2014"},{year:2015},{extra:null},{details:[null,reordered.details[0]]},
        {details:[{id:1},null]},{details:{"0":reordered.details[0],"1":null}}]){
        const initial={stubbyVault:orderBox,[mediaKey]:{...reordered,...change}};
        const b=browser(initial);
        assert.equal((await b.send(convert())).ok,false);
        assert.deepEqual(b.db,initial);
    }
});
