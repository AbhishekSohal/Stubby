// Simulate the guide itself before running the same files in a real test profile.
const {test,after}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),vm=require("node:vm"),path=require("node:path");
const {makeBrowser,flush}=require("./ui-harness.cjs");
const {build}=require("./build-checks.cjs");
const samples=require("./browser/snapshot.js");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"watchlist-browser-"));
after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
const kit=build(path.join(tmp,"kit"));
const read=(root,file)=>fs.readFileSync(path.join(root,file),"utf8");
const original=path.join(kit,"01-original"),candidate=path.join(kit,"02-candidate");

test("T-044 T-046 T-047 · Check packages isolate the original writer and preserve all candidate runtime scripts",()=>{
    assert.throws(()=>build(kit),{code:"EEXIST"});
    const root=path.resolve(__dirname,"..");
    const current=JSON.parse(read(candidate,"manifest.json"));
    const originalManifest=JSON.parse(read(original,"manifest.json"));
    assert(!originalManifest.content_scripts);
    assert.deepEqual(originalManifest.permissions,["storage"]);
    const expected=JSON.parse(read(root,"manifest.json"));
    assert.deepEqual(current,{...expected,name:"Watchlist QA Candidate",options_page:"checks.html"});
    assert(!read(root,"dashboard.html").includes("checks.js"));
    assert(!read(root,"popup.html").includes("checks.js"));
    for(const file of fs.readdirSync(candidate,{recursive:true})){
        if(file.endsWith(".js")&&!["snapshot.js","checks.js"].includes(file))
            assert.equal(read(candidate,file),read(root,file));
    }
    for(const dir of [original,candidate]) {
        for(const file of ["dashboard.html","popup.html","checks.html"]){
            const html=read(dir,file);
            for(const [,asset] of html.matchAll(/(?:href|src)="([^"]+)"/g)) assert(read(dir,asset).length);
        }
    }
});
function webStorage(){
    const map=new Map();
    return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
}
function makeProfile(){
    const b=makeBrowser(),localStorage=webStorage();
    let chromeSession={};
    async function run(dir,action) {
        const manifest=JSON.parse(read(dir,"manifest.json"));
        const chrome={runtime:{getManifest:()=>manifest},storage:{local:b.chrome.storage.local,session:{
            get:async key=>({[key]:chromeSession[key]}),set:async value=>Object.assign(chromeSession,value)
        }}};
        const sessionStorage=webStorage();
        let target="checks.html";
        for(let depth=0;depth<7;depth++) {
            const [file,fragment]=target.split("#");
            target="";
            const location={pathname:"/"+file,hash:fragment?"#"+fragment:"",replace:url=>{target=url;}};
            const menu=file==="checks.html",ids={};
            let doc;
            if(menu) {
                for (const [,id] of read(dir,file).matchAll(/id="([^"]+)"/g))
                    ids[id]={replaceChildren(){},append(){}};
                doc={getElementById:id=>ids[id],createElement:()=>({})};
            } else {
                const page=b.open(file.split(".")[0]);
                await flush();
                doc=page.doc;
                doc.querySelectorAll=s=>page.byClass(s.slice(1));
                doc.querySelector=s=>doc.querySelectorAll(s)[0];
                for(const n of page.body.all()) n.dispatchEvent=event=>n[event.type]();
                if(page.get("manual")) page.get("manual").requestSubmit=()=>page.get("manual").submit();
                await flush();
            }
            const context=vm.createContext({document:doc,sessionStorage,localStorage,chrome,location,Event,setTimeout:fn=>setImmediate(fn)});
            if(dir===original)vm.runInContext(read(dir,"storage.js"),context);
            vm.runInContext(read(dir,"snapshot.js"),context);
            vm.runInContext(read(dir,"checks.js"),context);
            if(menu && depth===0) await ids[action].onclick();
            if(menu&&!target) return ids.status.textContent;
            for(let i=0;i<50&&!target;i++) await flush();
            assert(target,"The scripted guide failed to progress");
        }
        assert.fail("Too many navigations");
    }
    return {run,db:b.db,localStorage,restart(){chromeSession={};}};
}
test("T-041 T-047 · Guide checks all fields, rejects a same-session repeat and detects timestamp-only damage",async()=>{
    const a=makeProfile();
    assert.match(await a.run(original,"seed"),/^PASS/);
    const snapshot=structuredClone(a.db);
    assert.match(await a.run(candidate,"compare"),/^PASS · Upgrade/);
    assert.match(await a.run(candidate,"compare"),/same session/);
    a.restart();
    assert.match(await a.run(candidate,"compare"),/^PASS · New session/);
    assert.match(await a.run(candidate,"compare"),/same session/);
    assert.deepEqual(a.db,snapshot);
    const record=a.db[samples.key(samples.inputs[0])];
    record.updatedAt="2090-01-01T00:00:00.000Z";
    a.restart();
    assert.match(await a.run(candidate,"compare"),/^FAIL/);
    assert.equal(record.updatedAt,"2090-01-01T00:00:00.000Z");
});
test("T-031 T-047 T-053 T-057 · Clean guide edits through the candidate UI and refuses occupied stores",async()=>{
    const b=makeProfile();
    assert.match(await b.run(candidate,"clean"),/^PASS · Clean profile .*invalid and padded years, flipboard labels/);
    const originalState=structuredClone(b.db);
    assert.equal(b.db["media:movie:2014:qa fixture"].status,"watching");
    assert.match(await b.run(candidate,"clean"),/^FAIL/);
    assert.match(await b.run(original,"seed"),/^FAIL/);
    assert.match(await b.run(candidate,"compare"),/^FAIL/);
    assert.deepEqual(b.db,originalState);
    const a=makeProfile();
    assert.match(await a.run(original,"seed"),/^PASS/);
    assert.equal(Object.keys(a.db).length,20);
    assert.deepEqual(b.db,originalState);
});
