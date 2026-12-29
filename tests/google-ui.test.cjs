// Integration tests for the Google UI. The harness runs the manifest scripts,
// worker, service and repository with synthetic page and Chrome APIs.
const test = require("node:test");
const assert = require("node:assert/strict");
const { makeBrowser, flush } = require("./ui-harness.cjs");
const film = ["interstellar", "Interstellar", "CBFC: U/A 2014 ‧ Sci-fi/Adventure ‧ 2h 49m"];
const tv = ["breaking bad", "Breaking Bad", "2008 ‧ Drama ‧ 5 seasons"];
const savedKey = "media:movie:2014:interstellar";
const count = (messages, action) => messages.filter(m => m.action === action).length;

function gate() {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    return { wait, release };
}

test("T-003 T-012 · DET-02 · Save via bear series, then revisit the bear without creating a duplicate", async () => {
    const { open, messages, db } = makeBrowser();
    const tab = open("bear series", "The Bear", "2022 · Drama · 5 seasons");
    await flush();
    assert.equal(tab.buttonCount(), 1);
    assert.equal(tab.button().textContent, "Add to Watchlist");
    await tab.button().click();
    await flush();
    const key = "media:tv:2022:the bear";
    assert.deepEqual(Object.keys(db), [key]);
    assert.equal(db[key].title, "The Bear");
    assert.equal(db[key].seasons, 5);
    for (const query of ["the bear", "the bear series", "bear series"]) {
        tab.navigate(query);
        await flush();
        assert.equal(tab.buttonCount(), 1);
        assert.equal(tab.button().textContent, "Added to Watchlist");
        assert(tab.button().disabled);
    }
    assert.equal(count(messages, "ADD"), 1);
});

test("T-003 T-012 · DET-02 · A changed panel cannot be saved from an old bear series button", async () => {
    const { open, messages, db } = makeBrowser();
    const tab = open("bear series", "The Bear", "2022 · Drama · 5 seasons");
    await flush();
    assert.equal(tab.buttonCount(), 1);
    tab.panel.details.textContent = "2022 · Drama · 2h";
    await tab.button().click();
    tab.mutate();
    await flush();
    assert.equal(tab.buttonCount(), 0);
    assert.equal(count(messages, "ADD"), 0);
    assert.deepEqual(db, {});
});

test("T-008 · Resize moves a single host, preserving the title, button and reads", async () => {
    const { open, messages } = makeBrowser();
    const tab = open(...film);
    await flush();
    const button = tab.button();
    const host = tab.get("watchlist-action");
    assert(host === tab.panel.heading.nextElementSibling);
    assert.equal(host.dataset.layout, "beside");
    tab.w.innerWidth = 360;
    tab.w.resize();
    assert(host.parentElement === tab.panel.header);
    assert.equal(host.dataset.layout, "below");
    tab.w.innerWidth = 1100;
    tab.w.resize();
    assert(host === tab.panel.heading.nextElementSibling);
    const row = tab.panel.heading.parentElement;
    row.scrollWidth = 720; // Extra controls overflow the available 652px.
    tab.w.resize();
    assert(host.parentElement === tab.panel.header);
    row.scrollWidth = 131;
    tab.panel.heading.scrollWidth = 560;
    tab.w.resize();
    assert(host.parentElement === tab.panel.header);
    for (let n = 0; n < 10; ++n) tab.mutate();
    await flush();
    assert(tab.button() === button);
    assert.equal(tab.buttonCount(), 1);
    assert.equal(tab.panel.heading.textContent, film[1]);
    assert.equal(tab.panel.details.textContent, film[2]);
    assert.equal(count(messages, "IS_SAVED"), 1);
    assert.equal(count(messages, "ADD"), 0);
});

test("T-054 · Replacing the header for the same ID invalidates its old button", async () => {
    const { open, messages } = makeBrowser();
    const tab = open(...film);
    await flush();
    const old = tab.button();
    tab.install(film[1], film[2]);
    await old.click();
    tab.mutate();
    await flush();
    assert(!old.isConnected);
    assert(tab.button() !== old);
    assert.equal(tab.buttonCount(), 1);
    assert.equal(count(messages, "ADD"), 0);
    tab.get("watchlist-action").remove();
    tab.mutate();
    await flush();
    assert.equal(tab.buttonCount(), 1);
    assert.equal(tab.button().textContent, "Add to Watchlist");
});

test("T-012 · During a delayed initial read there is no writable Add action", async () => {
    const { open, messages, chrome } = makeBrowser();
    const first = open(...film);
    await flush();
    await first.button().click();
    const hold = gate();
    const get = chrome.storage.local.get;
    chrome.storage.local.get = async key => { await hold.wait; return get(key); };
    const second = open(...film);
    await flush();
    assert.equal(second.button().textContent, "Checking watchlist…");
    assert(second.button().disabled);
    await second.button().click();
    hold.release();
    await flush();
    assert.equal(second.button().textContent, "Added to Watchlist");
    assert(second.button().disabled);
    assert.equal(count(messages, "ADD"), 1);
});

test("T-010 and T-045 · A double activation during a delayed save sends one ADD", async () => {
    const { open, messages, db, chrome } = makeBrowser();
    const hold = gate();
    const set = chrome.storage.local.set;
    chrome.storage.local.set = async data => { await hold.wait; await set(data); };
    const tab = open(...film);
    await flush();
    const pending = tab.button().click();
    await flush();
    assert.equal(tab.button().textContent, "Saving…");
    assert.equal(tab.button().attributes["aria-busy"], "true");
    assert(tab.button().disabled);
    await tab.button().click();
    assert.equal(count(messages, "ADD"), 1);
    assert.equal(Object.keys(db).length, 0);
    hold.release();
    await pending;
    await flush();
    assert.equal(db[savedKey].title, film[1]);
    assert.equal(tab.button().textContent, "Added to Watchlist");
    assert.equal(tab.button().attributes["aria-busy"], "false");
    assert.equal(tab.button().disabled, true);
});

test("T-010 · Read retry only checks, failed save never claims success and retry works", async () => {
    const { open, chrome, db, messages } = makeBrowser();
    const local = chrome.storage.local;
    const { get, set } = local;
    local.get = async () => { throw new Error("Read failed"); };
    const tab = open(...film);
    await flush();
    assert.equal(tab.button().textContent, "Check failed · Retry");
    local.get = get;
    await tab.button().click();
    assert.equal(tab.button().textContent, "Add to Watchlist");
    assert.equal(count(messages, "ADD"), 0);
    local.set = async () => { throw new Error("Quota exceeded"); };
    await tab.button().click();
    assert.equal(tab.button().textContent, "Storage full · Retry");
    assert.equal(Object.keys(db).length, 0);
    local.set = set;
    await tab.button().click();
    assert.equal(tab.button().textContent, "Added to Watchlist");
    assert.equal(Object.keys(db).length, 1);
});

test("T-013 · Dashboard removal immediately updates only the matching action", async () => {
    const { open, messages, db } = makeBrowser();
    const tab = open(...film), other = open(...tv);
    await flush();
    await tab.button().click();
    const dash = open("dashboard");
    await flush();
    const before = count(messages, "IS_SAVED");
    await dash.findText("Remove").click();
    await dash.findText("Remove now").click();
    await flush();
    assert.equal(tab.button().textContent, "Add to Watchlist");
    assert(!tab.button().disabled);
    assert.equal(other.button().textContent, "Add to Watchlist");
    assert.equal(count(messages, "IS_SAVED"), before + 1);
    assert.equal(Object.keys(db).length, 0);
});

test("T-014 · Navigating mid-save cannot paint the next title as saved", async () => {
    const { open, chrome, db } = makeBrowser();
    const hold = gate();
    const set = chrome.storage.local.set;
    chrome.storage.local.set = async data => { await hold.wait; await set(data); };
    const tab = open(...film);
    await flush();
    const pending = tab.button().click();
    await flush();
    tab.navigate(tv[0]);
    assert(!tab.button());
    tab.install(tv[1], tv[2]);
    tab.mutate();
    hold.release();
    await pending;
    await flush();
    assert.equal(tab.button().textContent, "Add to Watchlist");
    assert.equal(tab.buttonCount(), 1);
    assert.deepEqual(Object.keys(db), [savedKey]);
    tab.navigate(film[0]);
    tab.install(film[1], film[2]);
    tab.mutate();
    await flush();
    assert.equal(tab.button().textContent, "Added to Watchlist");
});

test("T-014 · A page restored from cache rereads its state after missed changes", async () => {
    const { open, db } = makeBrowser();
    const tab = open(...film);
    await flush();
    await tab.button().click();
    delete db[savedKey]; // Simulate a missed notification while frozen.
    tab.w.pageshow({ persisted: true });
    await flush();
    assert.equal(tab.button().textContent, "Add to Watchlist");
    assert.equal(tab.buttonCount(), 1);
});

test("T-016 and T-054 · Late results retain the original link, one list and two rows", async () => {
    const { open, db, messages } = makeBrowser();
    const a = open(...film), b = open(...tv);
    await flush();
    await a.button().click();
    await b.button().click();
    const list = open("my watchlist", null, null, { results: false });
    await flush();
    const host = list.get("watchlist-container");
    assert(host.parentElement === list.body);
    list.body.append(list.search);
    list.mutate();
    list.mutate();
    assert(list.search.previousElementSibling === host);
    assert(list.search.children[0] === list.native && list.native.isConnected);
    assert.equal(list.rows().length, 2);
    assert.deepEqual(list.body.all().filter(e => e.tag === "h3").map(e => e.textContent).sort(),
        ["Breaking Bad", "Interstellar"]);
    assert.equal(count(messages, "LIST"), 1);
    await list.findText("Remove").click();
    await list.findText("Cancel").click();
    assert.equal(count(messages, "REMOVE"), 0);
    const oldRemove = list.findText("Remove");
    await oldRemove.click();
    const staleConfirmation = list.findText("Remove now");
    list.navigate("python programming");
    await staleConfirmation.click();
    assert(!list.get("watchlist-container"));
    assert.equal(count(messages, "REMOVE"), 0);
    assert.equal(Object.keys(db).length, 2);
    assert(list.native.isConnected);
});

test("T-016 · Failed list read is distinct from an empty list and can be retried", async () => {
    const { open, chrome } = makeBrowser();
    const local = chrome.storage.local;
    const get = local.get;
    local.get = async () => { throw new Error("Read failed"); };
    const list = open("my watchlist");
    await flush();
    assert(list.findText("Watchlist unavailable"));
    assert.equal(list.byClass("empty").length, 0);
    local.get = get;
    await list.findText("Retry").click();
    assert.equal(list.byClass("empty").length, 1);
    assert(list.findText("0 titles · 0 to watch · 0 watching · 0 watched"));
    assert(list.native.isConnected);
});

// Delay delivery of a reply, leaving the worker free to handle newer requests.
function delayReply(chrome, action) {
    const hold = gate();
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    let held = false;
    chrome.runtime.sendMessage = async (message, sender) => {
        const delay = !held && message.action === action;
        if (delay) held = true;
        const reply = await send(message, sender);
        if (delay) await hold.wait;
        return reply;
    };
    return hold.release;
}

test("T-012 · A late negative reply cannot enable Add after another tab saved", async () => {
    const { open, chrome, messages } = makeBrowser();
    const release = delayReply(chrome, "IS_SAVED");
    const waiting = open(...film);
    const other = open(...film);
    await flush();
    assert.equal(waiting.button().textContent, "Checking watchlist…");
    await other.button().click();
    await flush();
    assert.equal(waiting.button().textContent, "Added to Watchlist");
    release();
    await flush();
    assert.equal(waiting.button().textContent, "Added to Watchlist");
    assert.equal(count(messages, "ADD"), 1);
});

test("T-016 · A late empty list reply cannot replace newer rows", async () => {
    const { open, chrome } = makeBrowser();
    const release = delayReply(chrome, "LIST");
    const list = open("my watchlist");
    const movie = open(...film);
    await flush();
    assert(list.findText("Loading watchlist…"));
    await movie.button().click();
    await flush();
    assert.equal(list.rows().length, 1);
    release();
    await flush();
    assert.equal(list.rows().length, 1);
    assert(list.findText("Interstellar"));
});

test("T-016 · A failed removal keeps the row, retries safely and returns to empty", async () => {
    const { open, chrome, db } = makeBrowser();
    const movie = open(...film);
    const list = open("my watchlist");
    await flush();
    await movie.button().click();
    await flush();
    const remove = chrome.storage.local.remove;
    chrome.storage.local.remove = async () => { throw new Error("Remove failed"); };
    await list.findText("Remove").click();
    await list.findText("Remove now").click();
    assert(list.findText("Could not update this title. Try again."));
    assert.equal(list.rows().length, 1);
    assert(db[savedKey]);
    chrome.storage.local.remove = remove;
    await list.findText("Remove").click();
    await list.findText("Remove now").click();
    await flush();
    assert.equal(list.rows().length, 0);
    assert.equal(list.byClass("empty").length, 1);
    assert.equal(movie.button().textContent, "Add to Watchlist");
    assert.equal(Object.keys(db).length, 0);
});
