const fs=require('fs'),vm=require('vm'),assert=require('assert/strict')
let files={},db={},events=[],tabs=[],errors=[]
for(const dir of ['.','google','domain','background','repositories','services']) for(const f of fs.readdirSync(dir)) {
 if (/\.(html|js|json)$/.test(f)) files[f]=fs.readFileSync(dir+'/'+f,'utf8')
}
const manifest=JSON.parse(files['manifest.json'])
const notify=o=>events.forEach(f=>f(o,'local'))
let listener;
const chrome={runtime:{id:"test-extension",onMessage:{addListener:fn=>listener=fn},
sendMessage:message=>new Promise((resolve,reject)=>{
 if(listener(structuredClone(message),{id:"test-extension"},r=>resolve(structuredClone(r)))!==true)reject(new Error("No receiver"))
}),getURL:x=>x},tabs:{create:async x=>tabs.push(x.url)},storage:{local:{get:async k=>structuredClone(k?(Object.hasOwn(db,k)?{[k]:db[k]}:{}):db),set:async o=>{Object.assign(db,structuredClone(o));notify(o)},remove:async k=>{delete db[k];notify({[k]:{}})}},onChanged:{addListener:f=>events.push(f)}}}
const worker=vm.createContext({chrome,console:{warn(){}}});
worker.importScripts=(...paths)=>paths.forEach(p=>vm.runInContext(files[p.split('/').pop()],worker));
vm.runInContext(files['service-worker.js'],worker);
class E{
 constructor(tag){Object.assign(this,{tag,children:[],style:{},dataset:{},isConnected:true})}
 append(...es){for(let e of es){e.parent=this;this.children.push(e)}}
 appendChild(e){this.append(e)}
 prepend(e){this.append(e)}
 replaceChildren(...a){this.children=[];this.append(...a)}
 addEventListener(k,f){this[k]=f}
 setAttribute(k,v){this[k]=v}
 attachShadow(){this.shadowRoot=new E('shadow')}
 remove(){this.isConnected=false;this.parent.children=this.parent.children.filter(e=>e!==this)}
 all(){return [this,...this.children.flatMap(c=>c.all()),...(this.shadowRoot?.all()||[])]}
}
function open(q,title,subtitle){
 const body=new E('body'),get=id=>body.all().find(e=>e.id===id)
 const doc={body,getElementById:get,createElement:k=>new E(k),querySelector:k=>doc[k]}
 if(title){doc['[data-attrid="title"]']={textContent:title};doc['[data-attrid="subtitle"]']={textContent:subtitle}}
 let scripts=manifest.content_scripts[0].js
 if(['popup','dashboard'].includes(q)){
 const html=files[q+'.html'];body.dataset.page=html.match(/data-page="(.*?)"/)[1];for(let [,id] of html.matchAll(/ id="(.*?)"/g))body.append(Object.assign(new E(),{id}));scripts=[...html.matchAll(/script src="(.*?)"/g)].map(x=>x[1])}
 const w={location:{search:'?q='+encodeURIComponent(q)},addEventListener(k,f){w[k]=f},alert(){},confirm:()=>true,close(){}}
 const c=vm.createContext({window:w,document:doc,chrome,URLSearchParams,console:{log(){},table(){},error(...a){errors.push(a)}},setInterval(){},setTimeout:f=>{w.tick=f;return 1},MutationObserver:class{constructor(f){w.changed=f}observe(){}}})
 for(const s of scripts)vm.runInContext(files[s.split('/').pop()],c,{filename:s})
 return {w,body,get,doc,button:()=>get('watchlist-add-button'),rows:()=>body.all().filter(e=>e.className==='media-row')}
}
const flush=()=>new Promise(r=>setImmediate(r))
;(async()=>{
 const m=open('interstellar','Interstellar','CBFC: U/A 2014 · Sci-fi · 2h 49m'),t=open('breaking bad','Breaking Bad','2008 · Drama · 5 seasons')
 assert(!open('python').button());assert(!open('virat','Virat Kohli','Indian cricketer').button())
 await m.button().click();await t.button().click();await m.button().click();assert.equal(Object.keys(db).length,2);assert.equal(db['media:tv:2008:breaking bad'].seasons,5)
 const list=open('my watchlist'),p=open('popup'),dash=open('dashboard');await flush();assert.equal(list.rows().length,2);await p.get('open-dashboard').click();assert.deepEqual(tabs,['dashboard.html'])
 let select=dash.body.all().find(e=>e.tag==='select');select.value='watching';await select.change();await flush();assert.equal(+dash.get('watching-count').textContent,1);assert(p.get('summary').textContent.includes('1 watching'))
 await list.rows()[0].all().find(e=>e.textContent==='Mark Watched').click();await flush();assert.equal(+dash.get('watched-count').textContent,1)
 const rem=()=>list.rows().find(e=>e.all().some(n=>n.textContent==='Interstellar')).all().find(n=>n.textContent==='Remove')
 list.w.confirm=()=>false;await rem().click();assert.equal(Object.keys(db).length,2);list.w.confirm=()=>true;await rem().click();await flush();assert.equal(m.button().textContent,'Add to Watchlist');assert.equal(list.rows().length,1)
 m.button().remove();m.w.changed();m.w.tick();await flush();assert(m.button());list.get('watchlist-container').remove();list.w.changed();list.w.tick();await flush();assert.equal(list.rows().length,1)
 m.w.location.search='?q=python';m.w.popstate();m.w.tick();assert(!m.button());assert.deepEqual(errors,[]);console.log('PASS simulation: detection, unrelated queries, saves, duplicates, list, popup, dashboard, status, cancel/remove, recovery, stale panel')
 m.w.location.search='?q=interstellar';m.w.popstate();m.w.tick();console.log('NAV-01 same panel quick return, button present:',!!m.button())
})().catch(error=>{console.error(error);process.exitCode=1})
