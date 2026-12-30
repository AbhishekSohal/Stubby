// Only in the two test packages. A hash and a per-tab plan guard the probes.
// The production extension has no test route and no extra message permissions.
(() => {
    const manifest=chrome.runtime.getManifest();
    const legacy=manifest.name==="Watchlist QA Original";
    if ((!legacy && manifest.name!=="Watchlist QA Candidate") || !(manifest.options_page||"").endsWith("checks.html")) return;
    const get=id=>document.getElementById(id);
    const {local,session}=chrome.storage;
    const ref="qa10-reference", plan="qa10-plan", log="qa10-log", epoch="qa10-session";
    const path=location.pathname;
    const opened=path==="/checks.html";
    if(!opened && (location.hash!=="#qa10" || !sessionStorage.getItem(plan))) return;
    let phase="Read test state";
    // This isolated QA page only compares synthetic records after manual unlock.
    const read=async()=>{
        const raw=await local.get(null);
        if(legacy || !raw.stubbyVault) return raw;
        const vault=makeVault({local,session});
        const state=await vault.current();
        if(!state) throw new Error("Unlock the QA candidate in the popup first");
        return vault.withRecords(state,area=>area.get(null));
    };
    const requireThat=(value,message)=>{if(!value) throw new Error(message);};
    const history=()=>JSON.parse(localStorage.getItem(log)||"[]");
    const message=text=>{get("status").textContent=text;};
    const tick=()=>new Promise(done=>setTimeout(done,35));
    async function until(predicate) {
        const deadline=Date.now()+12000;
        while(!predicate()){
            requireThat(Date.now()<deadline,"Timeout");
            await tick();
        }
    }
    function showLog(){
        const list=get("runs");
        list.replaceChildren();
        const items=history();
        get("history").hidden=items.length===0;
        for(const item of items){
            const el=document.createElement("li");
            el.textContent=item.result+" · "+item.check+" · "+new Date(item.date).toLocaleString();
            list.append(el);
        }
    }
    function finish(result,check) {
        const items=history();
        items.push({result,check,date:new Date().toISOString()});
        localStorage.setItem(log,JSON.stringify(items));
        sessionStorage.removeItem(plan);
        if(!opened) return location.replace("checks.html");
        showLog();
        message(result+" · "+check);
    }
    function fail(){
        finish("FAIL",phase+". No automatic cleanup. Check the profile and folder before retrying.");
    }
    function go(mode,step){
        sessionStorage.setItem(plan,JSON.stringify({mode,step}));
        location.replace((step==="popup"?"popup":"dashboard")+".html#qa10");
    }
    const rows=()=>Array.from(document.querySelectorAll(".media-card"));
    const titles=()=>Array.from(document.querySelectorAll(".media-title"),el=>el.textContent);
    const firstSelect=()=>document.querySelector(".status-select");
    async function drive() {
        const {mode,step}=JSON.parse(sessionStorage.getItem(plan));
        requireThat(["upgrade","restart","clean"].includes(mode),"Invalid plan");
        requireThat(["dashboard","popup","reopen"].includes(step),"Invalid step");
        const popup=step==="popup";
        requireThat(path===(popup?"/popup.html":"/dashboard.html"),"Wrong page");
        phase=mode+" / "+step+" · Wait for the list";
        await until(()=>get("collection")?.getAttribute("aria-busy")==="false");
        requireThat(get("read-error").hidden && get("record-warning").hidden,"Page read failed");
        if(mode!=="clean") {
            phase=mode+" · Verify every saved field and all rendered titles";
            const db=await read();
            WatchlistSnapshot.compare(db,localStorage.getItem(ref));
            const sorted=Object.values(db).sort((a,b)=>b.dateAdded.localeCompare(a.dateAdded)||a.id.localeCompare(b.id));
            const visible=popup?sorted.slice(0,3):sorted;
            const names=titles(),selects=Array.from(document.querySelectorAll(".status-select"));
            requireThat(names.length===visible.length && visible.every((e,i)=>
                e.title===names[i] && e.status===selects[i]?.value),"Wrong rows");
            if(!popup) {
                requireThat(Number(get("total-count").textContent)===20,"Wrong total");
                phase=mode+" · Check dashboard filters and flipboard";
                get("watching-tab").click();
                requireThat(rows().length===7,"Wrong watching count");
                get("all-tab").click();
                get("search-titles").value="Archive test 01";
                get("search-titles").dispatchEvent(new Event("input",{bubbles:true}));
                requireThat(rows().length===1 && get("board-title").textContent==="Archive test 01","Wrong match");
                return go(mode,"popup");
            }
            requireThat(get("caption").textContent==="3 of 20","Wrong preview");
            await session.set({[epoch]:true});
            return finish("PASS",mode==="upgrade"?
                "Upgrade · 20 exact records, filters, flipboard and popup. Fully exit Chrome and compare again.":
                "New session · 20 exact records and both pages. Confirm a full Chrome exit separately.");
        }
        if(step==="dashboard"){
            phase="Clean profile · Empty list and a manual save";
            requireThat(Object.keys(await read()).length===0 && rows().length===0 && Number(get("total-count").textContent)===0,"Nonempty");
            get("add-title").click();
            get("manual-title").value="QA fixture";
            phase="Clean profile · Reject an invalid year before any write";
            const form=get("manual"),year=get("manual-year"),error=get("form-error");
            get("manual-type").value="movie";
            year.value="201x";
            form.requestSubmit();
            requireThat(!error.hidden && error.textContent && !form.hidden,"Missing year error");
            requireThat(Object.keys(await read()).length===0,"Invalid title was stored");
            phase="Clean profile · Clear the error and save a padded year";
            year.value=" 2014 ";
            form.dispatchEvent(new Event("input",{bubbles:true}));
            requireThat(error.hidden && !error.textContent,"Stale year error");
            form.requestSubmit();
            await until(()=>titles()[0]==="QA fixture" && get("manual").hidden);
            requireThat(rows().length===1 && firstSelect().value==="plan_to_watch","Add failed");
            phase="Clean profile · Distinguish a manual addition from a random pick";
            await until(()=>get("board-label").textContent==="Your selection");
            get("shuffle").click();
            requireThat(get("board-label").textContent==="Tonight’s pick","Wrong shuffle label");
            return go(mode,"popup");
        }
        const key="media:movie:2014:qa fixture";
        phase="Clean profile · Verify the one disposable title";
        const db=await read();
        requireThat(Object.keys(db).length===1 && db[key]?.title==="QA fixture" &&
            rows().length===1 && titles()[0]==="QA fixture","Unexpected record");
        if(popup) {
            phase="Clean profile · Change status through the popup page";
            const select=firstSelect();
            requireThat(select.value==="plan_to_watch","Unexpected starting status");
            select.value="watching";
            select.dispatchEvent(new Event("change",{bubbles:true}));
            await until(()=>!select.disabled && select.value==="watching" && get("summary").textContent.includes("1 watching"));
            return go(mode,"reopen");
        }
        phase="Clean profile · Reopen the dashboard and check persistence";
        requireThat(db[key].status==="watching" && firstSelect().value==="watching" &&
            Number(get("watching-count").textContent)===1,"Wrong status");
        requireThat(get("board-label").textContent==="From your list","Wrong initial label on reopen");
        finish("PASS","Clean profile · Empty start, invalid and padded years, flipboard labels, popup edit and reopened dashboard");
    }
    async function start(action){
        for(const id of ["seed","clean","compare"]) get(id).disabled=true;
        try{
            phase="Check the test profile";
            const db=await read();
            if(action==="compare" && !legacy){
                phase="Compare all keys and fields with the original 20. Use the original test path";
                WatchlistSnapshot.compare(db,localStorage.getItem(ref));
                const upgraded=history().some(h=>h.result==="PASS" && h.check.startsWith("Upgrade ·"));
                const marker=await session.get(epoch);
                if(upgraded && marker[epoch]) {
                    message("This is still the same session. Fully exit Chrome and reopen Extension options.");
                    return;
                }
                return go(upgraded?"restart":"upgrade","dashboard");
            }
            phase="Use a fresh, empty test profile. Existing records were left alone";
            requireThat(Object.keys(db).length===0 && !localStorage.getItem(ref),"Already occupied");
            if(legacy && action==="seed"){
                phase="Prepare 20 disposable titles with the original PoC";
                const original=await WatchlistSnapshot.prepare(local,saveMedia,updateMediaStatus);
                localStorage.setItem(ref,original);
                finish("PASS","Original · Saved 20 titles. Close this tab, copy the candidate into this same folder and reload.");
            } else if(!legacy && action==="clean") go("clean","dashboard");
        } catch {fail();}
        finally {for(const id of ["seed","clean","compare"]) get(id).disabled=false;}
    }
    if(!opened) {drive().catch(fail);return;}
    get("heading").textContent=legacy?"Original watchlist":"Candidate checks";
    get(legacy?"legacy":"candidate").hidden=false;
    showLog();
    if(history().length) message(history().at(-1).result+" · "+history().at(-1).check);
    for(const id of ["seed","clean","compare"]) get(id).onclick=()=>start(id);
    get("export").onclick=()=>{
        const data={stage:"V1.13",userAgent:navigator.userAgent,platform:navigator.platform,
            events:history(),note:"Only the owner can confirm separate profiles, full exit, Chrome channel and live searches."};
        const link=document.createElement("a");
        link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
        link.download=localStorage.getItem(ref)?"watchlist-upgrade.json":"watchlist-clean.json";
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    };
})();
