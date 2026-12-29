// Node timing ends at the first event-loop turn after LIST. No layout or paint.
// Use deterministic work counts, not these wall-clock timings, as assertions.
const os = require("node:os");
const assert = require("node:assert/strict");
const { makeBrowser, flush } = require("./ui-harness.cjs");
const { fixture, toStore, stats } = require("./perf-fixtures.cjs");
const clock = () => performance.now();
const ms = n => +n.toFixed(3);
function prepare(size) {
    const b = makeBrowser();
    Object.assign(b.db, toStore(fixture(size)));
    return b;
}
async function readTiming(view) {
    const samples = [];
    for (let n=0; n<=20; n++) {
        const b = prepare(100);
        let start;
        const send = b.chrome.runtime.sendMessage;
        b.chrome.runtime.sendMessage = (m, sender) => {
            if (m.action === "LIST") start = clock();
            return send(m, sender);
        };
        const page = b.open(view);
        await flush();
        const time = ms(clock() - start);
        const expected = view === "dashboard" ? 100 : 3;
        assert(Number.isFinite(time));
        assert.equal(page.byClass("status-select").length, expected);
        assert(page.findText("100 titles · 34 to watch · 33 watching · 33 watched"));
        samples.push(time);
    }
    const first = samples.shift();
    return {first, ...stats(samples), samples};
}
async function workload(size) {
    const b = prepare(size);
    let reads = 0;
    const get = b.chrome.storage.local.get;
    b.chrome.storage.local.get = async key => { if (key === null) reads++; return get(key); };
    const dash = b.open("dashboard"), pop = b.open("popup"), google = b.open("my watchlist");
    await flush();
    const initialDashboardElements = dash.metrics.created;
    const expand = google.byClass("expand")[0];
    const begin = clock();
    expand.click();
    const expandMs = ms(clock()-begin);
    const old = google.rows();
    const before = google.metrics.created;
    const titles = dash.byClass("media-title");
    let labelWrites = 0, selectionWrites = 0;
    for (const title of titles) {
        const write = title.setAttribute.bind(title);
        title.setAttribute = (name, value) => {
            if (name === "aria-label") labelWrites++;
            if (name === "aria-pressed") selectionWrites++;
            write(name, value);
        };
    }
    dash.get("next").click();
    const pressWrites = selectionWrites;
    const startReads = reads;
    const selector = pop.byClass("status-select")[0];
    selector.value = selector.value === "watching" ? "watched" : "watching";
    const start = clock();
    await selector.change();
    await flush();
    const editMs = ms(clock()-start);
    const now = google.rows();
    assert.equal(now.length, size);
    assert.equal(now[0].all().find(el=>el.className==="status-select").value, selector.value);
    assert.equal(dash.byClass("status-select")[0].value, selector.value);
    assert.equal(b.errors.length, 0);
    return {size, initialDashboardElements, expandMs, editMs, fullReadsForEdit:reads-startReads,
        newGoogleElements:google.metrics.created-before, replacedRows:now.filter((r,i)=>r!==old[i]).length,
        dashboardLabelWrites:labelWrites, flipboardPressedWrites:pressWrites};
}
async function overhead(enabled) {
    const b = makeBrowser();
    const page = enabled ? b.open("python programming") : null;
    const callbacks = 40;
    const before = page?.metrics.scans || 0;
    const target = {parentElement:page?.native};
    const start=clock();
    for (let i=0; i<callbacks; i++) {
        target.data=String(i);
        if (enabled) {
            page.body.signal([{type:"characterData",target}]);
            if(page.scheduled()) page.tick();
        }
    }
    const elapsedMs=ms(clock()-start);
    for (let i=0; i<10; i++) page?.w.poll();
    await flush();
    assert.equal(b.messages.length,0);
    return {enabled, textChanges:callbacks, callbacks:page?.metrics.callbacks||0,
        scans:(page?.metrics.scans||0)-before, timers:page?.metrics.schedules||0,
        storageMessages:b.messages.length, elapsedMs};
}
async function run() {
    const result = {environment:{node:process.version,system:os.platform()+" "+os.arch(),
        cpu:os.cpus()[0].model,logicalCPUs:os.cpus().length,ramMiB:Math.round(os.totalmem()/1048576)},
        scope:"Simulated DOM, worker and memory storage. Milliseconds to next event-loop turn. No paint.",
        timing:{}, workload:[]};
    for (const surface of ["dashboard","popup","my watchlist"]) result.timing[surface]=await readTiming(surface);
    result.mutationFixture=[await overhead(false), await overhead(true)];
    for (const size of [100,500,1000]) result.workload.push(await workload(size));
    console.log(JSON.stringify(result,null,2));
}
run().catch(error => { console.error(error); process.exitCode=1; });
