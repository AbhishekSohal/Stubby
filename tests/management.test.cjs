// V1.7 checks use the extension's real script order, service, worker and repository.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { makeBrowser, flush } = require("./ui-harness.cjs");
const media = require("../domain/media.js");
const { query, totals, manualInput, pickUnwatched } = require("../domain/collection.js");
const getTitles = page => page.byClass("media-title").map(el => el.textContent);
const selects = page => page.byClass("status-select");
const col = rows => rows.map(m => m.title);
const when = day => "2024-12-0" + day + "T00:00:00.000Z";
const samples = [
    ["Interstellar", 2014, "movie", "plan_to_watch"],
    ["Breaking Bad", 2008, "tv", "watching"],
    ["Dark", 2017, "tv", "watched"],
    ["Arrival", 2016, "movie", "watching"],
    ["Severance", 2022, "tv", "plan_to_watch"],
    ["Dune", 2021, "movie", "watched"]
];
function populate(b, n = samples.length) {
    return samples.slice(0, n).map(([title, year, type, status], i) => {
        const record = media.changeStatus(media.create({ title, year, type }, when(i+1)), status, when(7));
        b.db["media:" + record.id] = record;
        return record;
    });
}
async function change(control, value) {
    control.value = value;
    await control.change();
    await flush();
}
async function removeFirst(page) {
    await page.findText("Remove").click();
    await page.findText("Remove now").click();
    await flush();
}
async function submit(page, title, year, type = "movie") {
    page.get("manual-title").value = title;
    page.get("manual-year").value = year;
    page.get("manual-type").value = type;
    await page.get("manual").submit();
    await flush();
}

test("T-026–029 · Match, combine, order and count without rewriting input", () => {
    const rows = populate(makeBrowser());
    const original = structuredClone(rows);
    assert.deepEqual(col(query(rows, {text:"  StElLaR "})), ["Interstellar"]);
    assert.deepEqual(col(query(rows, {text:"breaking   bad", type:"tv", status:"watching"})), ["Breaking Bad"]);
    assert.deepEqual(col(query(rows, {sort:"title"})), ["Arrival","Breaking Bad","Dark","Dune","Interstellar","Severance"]);
    assert.deepEqual(query(rows, {sort:"year"}).map(m=>m.year), [2022,2021,2017,2016,2014,2008]);
    assert.deepEqual(query(rows), [...rows].reverse());
    assert.deepEqual(totals(rows), {all:6,plan_to_watch:2,watching:2,watched:2});
    for (const sort of ["added","year","title"]) {
        const ties = rows.map(m => ({ ...m, year:2010, title:"Twin", dateAdded:when(1) }));
        assert.deepEqual(query(ties, {sort}), query(ties.reverse(), {sort}));
    }
    assert.deepEqual(rows, original);
});

test("T-026–029 · Dashboard controls work together and never send a write or another read", async () => {
    const b = makeBrowser();
    populate(b);
    const dash = b.open("dashboard");
    await flush();
    const calls = b.messages.length;
    const search = dash.get("search-titles");
    search.value = "STELLAR";
    search.input();
    assert.deepEqual(getTitles(dash), ["Interstellar"]);
    search.value = "";
    search.input();
    assert.equal(getTitles(dash).length, 6);
    dash.get("watching-tab").click();
    await change(dash.get("type-filter"), "tv");
    assert.deepEqual(getTitles(dash), ["Breaking Bad"]);
    assert.equal(dash.get("caption").textContent, "1 of 6 titles");
    assert.equal(+dash.get("watching-count").textContent, 2);
    search.value = "Dune";
    search.input();
    assert(dash.findText("No matching titles"));
    assert(dash.get("board").hidden);
    dash.findText("Clear filters").click();
    assert.equal(search.value, "");
    assert.equal(dash.get("type-filter").value, "all");
    for (const [sort, first] of [["title","Arrival"],["year","Severance"],["added","Dune"]]) {
        await change(dash.get("sort"), sort);
        assert.equal(getTitles(dash)[0], first);
    }
    assert.equal(b.messages.length, calls);
});

test("T-022–025 · Google, dashboard and popup agree on all three states and dates", async () => {
    const b = makeBrowser();
    const [record] = populate(b, 1);
    const key = "media:" + record.id;
    const dash = b.open("dashboard"), google = b.open("my watchlist"), popup = b.open("popup");
    await flush();
    await change(selects(dash)[0], "watching");
    const reopened = b.open("dashboard");
    await flush();
    assert.equal(selects(reopened)[0].value, "watching");
    assert.equal(+dash.get("watching-count").textContent, 1);
    await change(selects(google)[0], "watched");
    assert.equal(selects(dash)[0].value, "watched");
    assert.equal(b.db[key].watchedAt, b.db[key].updatedAt);
    assert(b.db[key].watchedAt);
    assert.equal(popup.get("total-count").textContent, "1 title");
    assert.equal(selects(popup)[0].value, "watched");
    assert.match(popup.get("summary").textContent, /1 watched$/);
    await change(selects(popup)[0], "plan_to_watch");
    assert.equal(b.db[key].watchedAt, null);
    assert.equal(selects(google)[0].value, "plan_to_watch");
    assert.equal(+dash.get("pending-count").textContent, 1);
    assert.equal(b.db[key].dateAdded, record.dateAdded);
    await google.findText("Remove").click();
    await google.findText("Cancel").click();
    assert(b.db[key]);
});

test("T-025, T-030 · Restore a completed title in either view with every original field", async () => {
    for (const source of ["my watchlist", "dashboard"]) {
        const b = makeBrowser();
        populate(b);
        const original = structuredClone(b.db);
        const page = b.open(source), other = b.open(source === "dashboard" ? "my watchlist" : "dashboard");
        await flush();
        await removeFirst(page);
        assert.equal(Object.keys(b.db).length, 5);
        assert(!other.findText("Dune"));
        assert.equal(other.byClass("undo-bar")[0].hidden, true);
        const undo = page.findText("Undo");
        await Promise.all([undo.click(), undo.click()]);
        await flush();
        assert.equal(b.messages.filter(m=>m.action === "RESTORE").length, 1);
        assert.deepEqual(b.db, original);
        assert(other.findText("Dune"));
        assert(page.findText("Restored Dune."));
        page.findText("Dismiss").click();
        assert(page.byClass("undo-bar")[0].hidden);
    }
});

test("T-030 · Keep a newer copy, keep Undo on a failed write and replace only the most recent slot", async () => {
    const b = makeBrowser();
    populate(b, 3);
    const page = b.open("dashboard"), google = b.open("dark", "Dark", "2017 · Thriller · 3 seasons");
    await flush();
    await removeFirst(page);
    await google.button().click();
    await flush();
    const current = structuredClone(b.db);
    await page.findText("Undo").click();
    assert.deepEqual(b.db, current);
    assert(page.findText("Already saved. The newer copy was kept."));
    await removeFirst(page);
    await removeFirst(page);
    const storage = b.chrome.storage.local;
    const write = storage.set;
    storage.set = async () => { throw new Error("no space"); };
    await page.findText("Undo").click();
    assert(page.findText("Storage is full. Free space before trying again."));
    assert(!page.findText("Undo").disabled);
    storage.set = write;
    await page.findText("Undo").click();
    await flush();
    assert.deepEqual(getTitles(page), ["Breaking Bad", "Interstellar"]);
});

test("T-053 · Strict manual input and duplicate protection after detection in a Google fixture", async () => {
    for (const args of [["   ","2014","movie"],["Film","1e3","movie"],["Film","0123","tv"],["Film","2000","any"]]) {
        assert.throws(() => manualInput(...args), TypeError);
    }
    const b = makeBrowser();
    const result = b.open("interstellar","Interstellar","CBFC U/A 2014 · Sci-fi/Adventure · 2h 49m");
    const popup = b.open("popup");
    await flush();
    await result.button().click();
    await flush();
    await change(selects(popup)[0], "watched");
    const original = structuredClone(b.db);
    await popup.get("quick-add").click();
    assert.deepEqual(b.tabs, ["dashboard.html#add"]);
    const dash = b.open("dashboard",null,null,{hash:"#add"});
    await flush();
    assert(!dash.get("manual").hidden);
    assert.equal(dash.doc.activeElement,dash.get("manual-title"));
    await submit(dash, "    ", "2014");
    assert.match(dash.get("form-error").textContent,/Enter/);
    await submit(dash, " interstellar  ", "2014");
    assert.match(dash.get("form-error").textContent,/Already/);
    assert.deepEqual(b.db, original);
    dash.get("watched-tab").click();
    await submit(dash, " Interstellar ", "2014", "tv");
    assert.equal(Object.keys(b.db).length,2);
    assert.equal(b.db["media:tv:2014:interstellar"].status,"plan_to_watch");
    assert(dash.get("manual").hidden);
    assert.equal(getTitles(dash).length,2);
    assert.equal(dash.get("all-tab").getAttribute("aria-pressed"),"true");
    assert.equal(result.button().textContent, "Added to Watchlist");
});

test("T-053 · A failed manual write keeps input and retry renders title text literally", async () => {
    const b = makeBrowser();
    const dash = b.open("dashboard");
    await flush();
    assert(dash.get("board").hidden);
    dash.get("add-title").click();
    dash.get("manual").keydown({key:"Escape"});
    assert(dash.get("manual").hidden);
    dash.get("add-title").click();
    const title = "<em>My film</em>";
    const storage = b.chrome.storage.local, set = storage.set;
    storage.set = async () => { throw new Error("failed to save"); };
    await submit(dash, title, "2014");
    assert(!dash.get("form-error").hidden);
    assert.equal(dash.get("manual-title").value,title);
    assert.equal(getTitles(dash).length,0);
    storage.set = set;
    await dash.get("manual").submit();
    await flush();
    assert.deepEqual(getTitles(dash),[title]);
    assert.equal(dash.body.all().filter(el=>el.tag === "em").length,0);
    assert.equal(dash.get("board-title").textContent,title);
    assert.equal(dash.get("board-title").className,"full-title");
});

test("T-057 · Random choices exclude completed and repeated titles, including zero and one", () => {
    const rows = populate(makeBrowser());
    assert.equal(pickUnwatched([], null), null);
    assert.equal(pickUnwatched([rows[2]], null), null);
    assert.equal(pickUnwatched([rows[0],rows[2]],rows[0].id), rows[0]);
    assert.equal(pickUnwatched(rows,rows[0].id,()=>0),rows[1]);
    assert.equal(pickUnwatched(rows,rows[0].id,()=>.9999),rows[4]);
    assert.equal(pickUnwatched(rows,rows[4].id,()=>.9999),rows[3]);
});

test("T-057 · The dashboard board follows selection, steps and filters without marking anything watched", async () => {
    const b = makeBrowser();
    populate(b);
    const dash = b.open("dashboard");
    await flush();
    const calls = b.messages.length;
    const title = () => dash.get("board-title").textContent;
    assert.equal(title(),"Severance");
    dash.get("fold").click();
    assert(dash.get("board-body").hidden);
    dash.findText("Breaking Bad").click();
    assert(!dash.get("board-body").hidden);
    assert.equal(title(),"Breaking Bad");
    dash.get("next").click();
    assert.equal(title(),"Interstellar");
    dash.get("next").click();
    assert.equal(title(),"Dune");
    dash.get("previous").click();
    assert.equal(title(),"Interstellar");
    await change(dash.get("type-filter"),"movie");
    dash.get("shuffle").click();
    assert.equal(title(),"Arrival");
    assert.equal(dash.byClass("cell").length,14);
    assert.equal(dash.byClass("half top turning").length,0);
    dash.get("watched-tab").click();
    assert(dash.get("shuffle").disabled);
    assert.equal(title(),"Dune");
    assert.equal(b.messages.length,calls);
});

test("T-057 · A new flip replaces an unfinished turn and allows single-title replay", async () => {
    const b = makeBrowser();
    populate(b,2);
    const dash = b.open("dashboard",null,null,{reducedMotion:false});
    await flush();
    dash.get("shuffle").click();
    const old = dash.byClass("cell")[2];
    assert.equal(old.children.length,4);
    dash.get("shuffle").click();
    old.animationend({animationName:"unfold"});
    const cells = dash.byClass("cell");
    assert.equal(cells[2].children.length,4);
    for (const c of cells) c.animationend?.({animationName:"unfold"});
    assert(cells.every(c=>c.children.length === 2));
    dash.get("plan-tab").click();
    dash.get("shuffle").click();
    assert(dash.byClass("half top turning").length > 0);
    assert.equal(dash.get("board-title").textContent,"Interstellar");
});

test("T-058 · Expand every saved title inline, keep expansion after an edit and open the fixed dashboard", async () => {
    const b = makeBrowser();
    populate(b);
    const g = b.open("my watchlist");
    const pop = b.open("popup");
    await flush();
    const expand = g.byClass("expand")[0];
    assert.equal(g.rows().length,3);
    assert.equal(g.byClass("summary")[0].textContent,"6 titles · 2 to watch · 2 watching · 2 watched");
    assert.deepEqual(g.rows().map(r=>r.all().find(n=>n.tag==="h3").textContent),["Dune","Severance","Arrival"]);
    expand.click();
    assert.equal(g.rows().length,6);
    assert.equal(expand.getAttribute("aria-expanded"),"true");
    assert(g.native.isConnected);
    await change(selects(g)[5],"watching");
    assert.equal(g.rows().length,6);
    assert(!pop.get("watching-tab"));
    assert.deepEqual(getTitles(pop),["Dune","Severance","Arrival"]);
    assert.equal(pop.get("summary").textContent,"6 titles · 1 to watch · 3 watching · 2 watched");
    assert(!pop.get("board"));
    assert(!g.byClass("cell").length);
    expand.click();
    assert.equal(g.rows().length,3);
    await g.byClass("open")[0].click();
    assert.deepEqual(b.tabs,["dashboard.html"]);
    assert.deepEqual(b.errors,[]);
});

test("T-059 · Local assets, both themes, reduced motion and existing manifest scope", () => {
    const read = name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");
    const manifest = JSON.parse(read("manifest.json"));
    assert.deepEqual(manifest.permissions,["storage"]);
    assert.deepEqual(manifest.content_scripts[0].matches,["https://www.google.com/search*"]);
    assert(!manifest.host_permissions);
    const source = ["pages.css","dashboard.html","popup.html","pages.js","ui/flipboard.js",...manifest.content_scripts[0].js].map(read).join("\n");
    assert.doesNotMatch(source, /#14232c|#86e8b8|#87dfbd|#202b34|#0f172a|#1e293b|https?:\/\/|\.innerHTML\b|\bfetch\(/i);
    assert.match(read("pages.css"), /prefers-color-scheme: dark/);
    assert.match(read("pages.css"), /prefers-reduced-motion:reduce/);
    assert.match(read("content.js"), /prefers-color-scheme: dark/);
    for (const file of ["google/watchlist-view.js", "google/watchlist-button.js"]) {
        assert.match(read(file), /data-theme="dark"/);
    }
    assert(read("fonts/OFL.txt").length > 0);
    assert(fs.statSync(path.join(__dirname,"../fonts/BarlowCondensed_700Bold.ttf")).size > 0);
});

test("T-057 · A grapheme stays in one cell and full title remains accessible", async () => {
    const b = makeBrowser();
    const entry = media.create({title:"A\u0301BC", type:"movie", year:2024}, when(1));
    b.db["media:" + entry.id] = entry;
    const dash = b.open("dashboard");
    await flush();
    assert.equal(dash.get("board-title").textContent,entry.title);
    const letters = dash.byClass("half top").map(h => h.children[0].textContent).filter(c=>c!==" ");
    assert.deepEqual(letters,["A\u0301","B","C"]);
});

test("T-058 · Google failed status write rolls back and a stale dashboard control cannot open a tab", async () => {
    const b = makeBrowser();
    populate(b);
    const g = b.open("my watchlist");
    await flush();
    const open = g.byClass("open")[0];
    const storage = b.chrome.storage.local;
    storage.set = async () => { throw new Error("quota"); };
    await change(selects(g)[0],"watching");
    assert.equal(selects(g)[0].value,"watched");
    assert(g.findText("Storage is full. Free space before trying again."));
    await open.click({isTrusted:false});
    g.navigate("abc");
    await open.click();
    assert.equal(b.tabs.length,0);
});

test("T-027 · Editing the sole filtered match updates counts without erasing the rest", async () => {
    const b = makeBrowser();
    populate(b,2);
    const dash = b.open("dashboard");
    await flush();
    dash.get("watching-tab").click();
    assert.deepEqual(getTitles(dash),["Breaking Bad"]);
    await change(selects(dash)[0],"watched");
    assert(dash.findText("No matching titles"));
    assert.equal(+dash.get("watched-count").textContent,1);
    assert.equal(+dash.get("total-count").textContent,2);
    dash.findText("Clear filters").click();
    assert.deepEqual(getTitles(dash),["Breaking Bad","Interstellar"]);
});

// Another view has already saved the requested value. Skip its notification
// here to reproduce the gap between a successful command and a storage event.
for (const view of ["popup", "dashboard", "my watchlist"]) {
    test("T-022–024 · " + view + " reconciles a no-op status before the next edit", async () => {
        const b = makeBrowser();
        const [entry] = populate(b, 1);
        const key = "media:" + entry.id;
        const page = b.open(view);
        await flush();
        const select = selects(page)[0];
        const stored = media.changeStatus(entry, "watching", when(8));
        b.db[key] = stored;
        let writes = 0;
        const save = b.chrome.storage.local.set;
        b.chrome.storage.local.set = data => { writes++; return save(data); };

        await change(select, "watching");
        assert.equal(writes, 0);
        assert.deepEqual(b.db[key], stored);
        const summary = view === "popup" ? page.get("summary") : page.byClass("summary")[0];
        const watching = view === "dashboard" ? page.get("watching-count").textContent
            : summary.textContent.match(/(\d+) watching/)[1];
        await change(select, "plan_to_watch");
        assert.equal(b.db[key].status, "plan_to_watch", "the second selection must persist");
        assert.equal(Number(watching), 1);
        assert.equal(writes, 1);
        assert.equal(selects(page)[0].value, "plan_to_watch");
    });
}

for (const destination of ["search", "dismiss"]) {
    test("T-030, T-050 · Delayed Undo keeps keyboard focus on " + destination, async () => {
        const b = makeBrowser();
        populate(b, 1);
        const page = b.open("dashboard");
        await flush();
        await removeFirst(page);
        const undo = page.findText("Undo"), dismiss = page.findText("Dismiss");
        const search = page.get("search-titles");
        const save = b.chrome.storage.local.set;
        const hold = Promise.withResolvers();
        b.chrome.storage.local.set = async data => { await hold.promise; return save(data); };
        undo.focus();
        const pending = undo.click();
        assert(undo.disabled);
        assert.equal(page.doc.activeElement, page.doc.body);
        if (destination === "search") search.focus();
        hold.resolve();
        await pending;
        await flush();
        assert(undo.hidden);
        assert(page.doc.activeElement === (destination === "search" ? search : dismiss));
    });
}

test("T-030, T-050 · Google Undo respects focus inside its shadow root", async () => {
    const b = makeBrowser();
    populate(b, 2);
    const page = b.open("my watchlist");
    await flush();
    const host = page.get("watchlist-container");
    const shadow = host.shadowRoot;
    const undo = page.findText("Undo");
    // The harness exposes shadow focus directly. Model the host seen by document.
    undo.getRootNode = () => shadow;
    for (const move of [false, true]) {
        await removeFirst(page);
        host.focus();
        undo.focus();
        const pending = undo.click();
        const select = selects(page)[0];
        if (move) select.focus();
        await pending;
        await flush();
        assert(shadow.activeElement === (move ? select : page.findText("Dismiss")));
    }
});
