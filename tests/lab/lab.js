(() => {
    const byId=id=>document.getElementById(id);
    const status=byId("status");
    const key="perf19";
    const state=JSON.parse(sessionStorage.getItem(key)||"null");
    const save = data => sessionStorage.setItem(key,JSON.stringify(data));
    function fail(err) {
        byId("intro").hidden=true;
        status.textContent="Run stopped. "+err.message+" Open the lab from its toolbar icon to start a fresh run.";
    }
    async function seed(size) {
        const manifest=chrome.runtime.getManifest();
        if(manifest.name!=="Watchlist Performance Lab" || manifest.content_scripts ||
            !Object.hasOwn(labData,size)) throw new Error("Incorrect lab package.");
        const db=await chrome.storage.local.get(null);
        const known=labData[1000];
        // Never clear storage. Refuse to overwrite records outside this fixture.
        for(const [id,e] of Object.entries(db)) {
            if(!Object.hasOwn(known,id) || e?.id!==known[id].id || e.dateAdded!==known[id].dateAdded)
                throw new Error("Unexpected records detected. Use a new lab folder.");
        }
        const stale=Object.keys(db).filter(id=>!Object.hasOwn(labData[size],id));
        if(stale.length) await chrome.storage.local.remove(stale);
        await chrome.storage.local.set(labData[size]);
    }

    function row(target, values) {
        const tr=document.createElement("tr");
        for(const value of values) {
            const cell=document.createElement("td");
            cell.textContent=String(value);
            tr.append(cell);
        }
        byId(target).append(tr);
    }
    function show(data) {
        byId("intro").hidden=true;
        byId("results").hidden=false;
        const label={dashboard:"Dashboard",popup:"Popup layout",embedded:"Embedded fixture"};
        const format=value=>value==null?"—":value.toFixed(1);
        for(const item of data.timings) row("timings",[label[item.surface],item.size,
            format(item.first),format(item.median),format(item.p95)]);
        for(const item of data.overhead) row("overhead",[item.enabled?"Enabled":"Disabled",
            item.callbacks,item.scans,item.longTasks??"Unavailable",format(item.inputP95),item.idleReads]);
        status.textContent="Local run complete. The first sample is separate. Each 100-title view has 20 more samples. Larger lists have one capacity sample each.";
        byId("save").onclick=()=>{
            const link=document.createElement("a");
            link.download="watchlist-v19-measurements.json";
            link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
            link.click();
            setTimeout(()=>URL.revokeObjectURL(link.href),1000);
        };
    }
    async function advance(data) {
        if(data.failed) throw new Error(data.failed);
        if(data.done) return show(data);
        byId("intro").hidden=true;
        status.textContent="Preparing "+data.size+" disposable titles…";
        await seed(data.size);
        save(data);
        location.replace("dashboard.html");
    }
    if(state) advance(state).catch(fail);
    else byId("run").onclick=()=>{
        byId("run").disabled=true;
        advance({size:100,surface:"dashboard",samples:[],timings:[],overhead:[],
            environment:{userAgent:navigator.userAgent,logicalCPUs:navigator.hardwareConcurrency,
                viewport:[innerWidth,innerHeight],pixelRatio:devicePixelRatio,started:new Date().toISOString()},
            method:"List read to second animation frame. Synthetic search fixture. Check the paint trace separately."
        }).catch(fail);
    };
})();
