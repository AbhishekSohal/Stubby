// This script is inserted only in the separate offline lab, never in the product.
(() => {
    const key="perf19";
    const run=JSON.parse(sessionStorage.getItem(key)||"null");
    if(!run || run.done || run.failed) return;
    const wait=ms=>new Promise(done=>setTimeout(done,ms));
    const frame=()=>new Promise(done=>requestAnimationFrame(done));
    const p95=values=>values.slice().sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
    const persist=()=>sessionStorage.setItem(key,JSON.stringify(run));
    let finished=false;
    function route(surface,file) {
        if(finished) return;
        finished=true;
        run.surface=surface;
        persist();
        location.replace(file);
    }
    function stop(error) {
        if(finished) return;
        run.failed=error.message || String(error);
        route("error","lab.html");
    }
    function requireCheck(passed,message) { if(!passed) throw new Error(message); }
    function foreground() {
        requireCheck(document.visibilityState==="visible","The measurement tab lost visibility.");
    }
    const surface=run.surface;
    const fixture=surface==="embedded" || surface==="enabled";
    const activity=surface==="enabled" || surface==="disabled";
    const counts={callbacks:0,scans:0,reads:0};
    let query=surface==="embedded"?"my watchlist":"python programming";
    if(fixture) {
        // The isolated fixture has no Google URL. Only the query source is replaced.
        getSearchQuery=()=>query;
        if(activity) {
            const original=window.MutationObserver;
            window.MutationObserver=class extends original {
                constructor(cb) { super((records,observer)=>{counts.callbacks++;cb(records,observer);}); }
            };
            const queryAll=document.querySelectorAll.bind(document);
            document.querySelectorAll=selector=>{
                if(selector.startsWith("[data-attrid=")) counts.scans++;
                return queryAll(selector);
            };
            const request=requestWatchlist;
            requestWatchlist=(action,...args)=>{
                if(action==="LIST" || action==="IS_SAVED") counts.reads++;
                return request(action,...args);
            };
        }
    }
    function validate() {
        const embedded=surface==="embedded";
        const root=embedded ? document.getElementById("watchlist-container")?.shadowRoot : document;
        requireCheck(root,"Missing list");
        const n=run.size;
        const controls=root.querySelectorAll(".status-select");
        requireCheck(controls.length===(surface==="dashboard"?n:3),"Unexpected visible rows");
        requireCheck(!controls[0].disabled && controls[0].getBoundingClientRect().width>0,"List is not usable");
        const text=[n+" titles",Math.ceil(n/3)+" to watch",Math.floor((n+1)/3)+" watching",
            Math.floor(n/3)+" watched"].join(" · ");
        requireCheck(root.querySelector(embedded?".summary":"#summary")?.textContent===text,"Incorrect totals");
        if(surface==="dashboard") {
            requireCheck(+document.getElementById("total-count").textContent===n,"Incorrect dashboard count");
        }
    }
    async function record(label) {
        await frame();
        await frame();
        performance.mark(label+"-frame");
        const ms=performance.measure(label,label+"-start",label+"-frame").duration;
        foreground();
        validate();
        run.samples.push(ms);
        // Give Chrome time to present the frame and record trace events.
        await wait(75);
        if(run.size===100 && run.samples.length<21) {
            finished=true;
            persist();
            location.reload();
            return;
        }
        const [first,...more]=run.samples;
        const sorted=more.slice().sort((a,b)=>a-b);
        run.timings.push({surface,size:run.size,first,samples:more,
            median:more.length?(sorted[9]+sorted[10])/2:null,p95:more.length?p95(more):null});
        run.samples=[];
        if(run.size===500) {
            run.size=1000;
            route("dashboard","lab.html");
        } else if(run.size===1000) {
            run.done=true;
            route("report","lab.html");
        } else if(surface==="dashboard") route("popup","popup.html");
        else if(surface==="popup") route("embedded","fixture.html");
        else route("disabled","control.html");
    }
    async function exercise() {
        foreground();
        const input=document.getElementById("typing");
        const node=document.getElementById("noise").firstChild;
        const inputs=[];
        const supported=PerformanceObserver.supportedEntryTypes.includes("longtask");
        let tasks=0;
        const observer=new PerformanceObserver(list=>{ tasks+=list.getEntries().length; });
        if(supported) observer.observe({entryTypes:["longtask"]});
        performance.mark("search-"+surface+"-start");
        const queries=["python programming","laptop stand","ticket counter"];
        for(let i=0; i<40; i++) {
            if(i%14===0) {
                query=queries[Math.floor(i/14)];
                window.dispatchEvent(new Event("popstate"));
            }
            const start=performance.now();
            input.value=query.slice(0,1+i%14);
            input.dispatchEvent(new Event("input",{bubbles:true}));
            node.data="Sample result "+i;
            await frame();
            await frame();
            inputs.push(performance.now()-start);
        }
        await wait(400);
        const before=counts.reads;
        await wait(1500);
        foreground();
        performance.mark("search-"+surface+"-end");
        if(supported) { tasks+=observer.takeRecords().length; observer.disconnect(); }
        run.overhead.push({enabled:surface==="enabled",...counts,idleReads:counts.reads-before,
            longTasks:supported?tasks:null,inputP95:p95(inputs),inputs});
        if(surface==="disabled") route("enabled","fixture.html");
        else {run.size=500; route("dashboard","lab.html");}
    }
    setTimeout(()=>stop(new Error("No complete sample within 30 seconds.")),30000);
    if(activity) window.addEventListener("load",()=>exercise().catch(stop),{once:true});
    else {
        const get=getWatchlistSnapshot;
        let started=false;
        getWatchlistSnapshot=async()=>{
            if(started) return get();
            started=true;
            const label="watchlist-"+surface+"-"+run.size+"-"+run.samples.length;
            performance.mark(label+"-start");
            try {
                const data=await get();
                record(label).catch(stop);
                return data;
            } catch(error) {
                stop(new Error("The local fixture could not be read."));
                throw error;
            }
        };
    }
})();
