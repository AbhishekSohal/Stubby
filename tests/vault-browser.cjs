// Real MV3 worker code and Web Crypto, in-memory Chrome APIs, no user profile.
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const src = name => fs.readFileSync(path.join(__dirname,"..",name),"utf8");
const base = "chrome-extension://test-extension";
const dashboard = base + "/dashboard.html", popup = base + "/popup.html";
const google = "https://www.google.com/search?q=";
const access = (action, data = {}) => ({channel:"access",action,...data});
const command = (ticket,action,data = {}) => ({channel:"watchlist",action,ticket,...data});
function browser(initial = {}) {
    const db=structuredClone(initial), ram={}, events=new Set();
    const onChanged = {addListener:f=>events.add(f), removeListener:f=>events.delete(f)};
    function area(store, areaName) {
        function notify(keys) {
            const changes=Object.fromEntries(keys.map(k=>[k,Object.hasOwn(store,k)?{newValue:structuredClone(store[k])}:{}]));
            if (areaName === "local") for(const listener of [...events]) listener(changes,areaName);
        }
        return {
            async get(k){return structuredClone(k===null ? store : Object.hasOwn(store,k) ? {[k]:store[k]} : {});},
            async getBytesInUse(k){return Object.hasOwn(store,k) ? JSON.stringify(store[k]).length+k.length : 0;},
            async set(data){Object.assign(store, structuredClone(data)); notify(Object.keys(data));},
            async remove(keys){
                const existing=[].concat(keys).filter(k=>Object.hasOwn(store,k));
                for(const k of existing) delete store[k];
                if(existing.length) notify(existing);
            }
        };
    }
    const local=area(db,"local"), session=area(ram,"session");
    let handler;
    const chrome={storage:{local,session,onChanged},runtime:{id:"test-extension",
        onMessage:{addListener:fn=>{handler=fn;}},getURL:f=>base+"/"+f},tabs:{create:async()=>{}}};
    function restart(full=false){
        if(full) for(const k of Object.keys(ram))delete ram[k];
        const env=vm.createContext({chrome,URL,TextEncoder,TextDecoder,atob,btoa,crypto:require("node:crypto").webcrypto});
        env.importScripts=(...files)=>files.forEach(file=>vm.runInContext(src("background/"+file),env,{filename:file}));
        vm.runInContext(src("background/service-worker.js"),env);
    }
    restart();
    function send(message,url=dashboard,extra={}) {
        return new Promise((resolve,reject)=>{
            const origin=url.startsWith(base)?base:new URL(url).origin;
            const ok=handler(structuredClone(message),{id:chrome.runtime.id,url,origin,frameId:0,...extra},
                reply=>resolve(structuredClone(reply)));
            if(ok!==true)reject(new Error("No receiver"));
        });
    }
    return {db,ram,send,restart,chrome,api:url=>({storage:{onChanged},runtime:{
        ...chrome.runtime,sendMessage:msg=>send(msg,url)}})};
}
module.exports={browser,access,command,base,google,popup,dashboard,src};
