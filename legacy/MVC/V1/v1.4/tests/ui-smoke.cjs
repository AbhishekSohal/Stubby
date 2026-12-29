// Run real extension scripts in separate JS contexts. Timers, Google DOM,
// extension messaging and storage are simulated, with no external requests.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { panelFixture, nestedGooglePanel } = require("./panel-fixture.cjs");
const load = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const manifest = JSON.parse(load("manifest.json"));
const run = (file, context) => vm.runInContext(load(file), context, { filename: file });
const flush = () => new Promise(resolve => setImmediate(resolve));

const db = {};
const events = [], tabs = [], errors = [], messages = [];
const notify = changes => events.forEach(fn => fn(changes, "local"));
let listener;
const chrome = {
    runtime: {
        id: "test-extension",
        onMessage: { addListener: fn => { listener = fn; } },
        sendMessage(message) {
            messages.push(structuredClone(message));
            return new Promise((resolve, reject) => {
                const handled = listener(structuredClone(message), { id: this.id },
                    reply => resolve(structuredClone(reply)));
                if (handled !== true) reject(new Error("No receiver"));
            });
        },
        getURL: file => file
    },
    tabs: { create: async tab => tabs.push(tab.url) },
    storage: {
        local: {
            async get(key) {
                if (key === null) return structuredClone(db);
                return Object.hasOwn(db, key) ? { [key]: structuredClone(db[key]) } : {};
            },
            async set(data) { Object.assign(db, structuredClone(data)); notify(data); },
            async remove(key) { delete db[key]; notify({ [key]: {} }); }
        },
        onChanged: { addListener: fn => events.push(fn) }
    }
};
const worker = vm.createContext({ chrome, console: { warn() {} } });
const workerFile = manifest.background.service_worker;
worker.importScripts = (...paths) => paths.forEach(p =>
    run(path.posix.join(path.posix.dirname(workerFile), p), worker));
run(workerFile, worker);

class Element {
    constructor(tag) {
        Object.assign(this, { tag, children: [], style: {}, dataset: {}, isConnected: true });
    }
    append(...nodes) {
        for (const n of nodes) { n.parent = this; this.children.push(n); }
    }
    appendChild(n) { this.append(n); }
    prepend(n) { n.parent = this; this.children.unshift(n); }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    addEventListener(event, fn) { this[event] = fn; }
    setAttribute(key, value) { this[key] = value; }
    attachShadow() { this.shadowRoot = new Element("shadow"); }
    remove() {
        this.isConnected = false;
        this.parent.children = this.parent.children.filter(n => n !== this);
    }
    all() { return [this, ...this.children.flatMap(n => n.all()), ...(this.shadowRoot?.all() || [])]; }
}

function open(query, title, subtitle, makePanel = panelFixture) {
    const body = new Element("body");
    const get = id => body.all().find(n => n.id === id);
    const panel = makePanel(title, subtitle);
    const doc = { body, documentElement: body, getElementById: get, createElement: tag => new Element(tag),
        querySelectorAll: panel.querySelectorAll };
    let scripts = manifest.content_scripts[0].js;
    if (["popup", "dashboard"].includes(query)) {
        const html = load(query + ".html");
        body.dataset.page = html.match(/data-page="(.*?)"/)[1];
        for (const [, id] of html.matchAll(/ id="(.*?)"/g)) body.append(Object.assign(new Element(), { id }));
        scripts = [...html.matchAll(/script src="(.*?)"/g)].map(match => match[1]);
    }
    const w = {
        location: { search: "?q=" + encodeURIComponent(query) },
        addEventListener(event, fn) { w[event] = fn; },
        alert() {}, confirm: () => true, close() {}
    };
    let pending;
    const context = vm.createContext({
        window: w, document: doc, chrome, URLSearchParams,
        console: { log() {}, table() {}, error(...args) { errors.push(args); } },
        setInterval(fn) { w.poll = fn; },
        setTimeout(fn) {
            assert.equal(pending, undefined, "one pending reconciliation per page");
            pending = fn;
            return 1;
        },
        MutationObserver: class { constructor(fn) { w.changed = fn; } observe() {} }
    });
    for (const script of scripts) run(script, context);
    function tick() {
        const fn = pending;
        pending = undefined;
        assert.ok(fn, "expected a scheduled reconciliation");
        fn();
    }
    function navigate(q) {
        w.location.search = "?q=" + encodeURIComponent(q);
        w.popstate();
        tick();
    }
    return {
        w, body, get, panel, tick, navigate,
        mutate() { w.changed(); tick(); },
        button: () => get("watchlist-add-button"),
        buttonCount: () => body.all().filter(n => n.id === "watchlist-add-button").length,
        rows: () => body.all().filter(n => n.className === "media-row")
    };
}

async function main() {
    const film = "CBFC: U/A 2014 ‧ Sci-fi/Adventure ‧ 2h 49m";
    const m = open("interstellar movie", "Interstellar", film, nestedGooglePanel);
    const t = open("breaking bad", "Breaking Bad", "2008 ‧ Drama ‧ 5 seasons", nestedGooglePanel);
    assert.equal(m.buttonCount(), 1, "DET-01 Interstellar must show a button");
    assert.equal(t.buttonCount(), 1, "DET-01 Breaking Bad must show a button");
    assert(!open("python programming").button());
    assert(!open("virat kohli", "Virat Kohli", "Indian cricketer").button());
    assert(!open("", "Interstellar", film).button());
    const unrelated = open("my watchlist ideas");
    await flush();
    assert(!unrelated.get("watchlist-container"));
    assert.equal(Object.keys(db).length, 0);
    await m.button().click();
    await t.button().click();
    await m.button().click();
    assert.equal(Object.keys(db).length, 2);
    assert.equal(db["media:movie:2014:interstellar"].title, "Interstellar");
    assert.equal(db["media:movie:2014:interstellar"].duration, "2h 49m");
    assert.equal(db["media:tv:2008:breaking bad"].seasons, 5);
    assert.equal(m.button().textContent, "Added to Watchlist");
    assert.equal(t.button().textContent, "Added to Watchlist");

    const list = open("  My Watchlist  "), popup = open("popup"), dash = open("dashboard");
    await flush();
    assert.equal(list.rows().length, 2);
    await popup.get("open-dashboard").click();
    assert.deepEqual(tabs, ["dashboard.html"]);
    const select = dash.body.all().find(n => n.tag === "select");
    select.value = "watching";
    await select.change();
    await flush();
    assert.equal(+dash.get("watching-count").textContent, 1);
    assert(popup.get("summary").textContent.includes("1 watching"));
    await list.rows()[0].all().find(n => n.textContent === "Mark Watched").click();
    await flush();
    assert.equal(+dash.get("watched-count").textContent, 1);
    const remove = () => list.rows().find(row => row.all().some(n => n.textContent === "Interstellar"))
        .all().find(n => n.textContent === "Remove");
    list.w.confirm = () => false;
    await remove().click();
    assert.equal(Object.keys(db).length, 2);
    list.w.confirm = () => true;
    await remove().click();
    await flush();
    assert.equal(m.button().textContent, "Add to Watchlist");
    assert.equal(list.rows().length, 1);
    console.log("PASS save, duplicate, embedded list, popup, dashboard, status, removal and sync");

    m.button().remove();
    m.mutate();
    await flush();
    assert.equal(m.buttonCount(), 1);
    list.get("watchlist-container").remove();
    list.mutate();
    await flush();
    assert.equal(list.rows().length, 1);

    // NAV-01: same exact nodes and text across both transitions.
    m.navigate("python programming");
    assert(!m.button());
    m.navigate("interstellar movie");
    assert.equal(m.buttonCount(), 1);
    const restored = m.button();
    m.w.changed(); m.w.changed(); m.w.changed();
    m.tick();
    assert.equal(m.button(), restored);
    assert.equal(m.buttonCount(), 1);
    console.log("PASS NAV-01 quick return, single action, recovery and mutation coalescing");

    const addCount = () => messages.filter(message => message.action === "ADD").length;
    const before = addCount();
    m.w.location.search = "?q=oppenheimer";
    await restored.click(); // Before the observer or timer has caught up.
    m.w.poll();
    m.tick();
    assert(!m.button());
    m.panel.fields.splice(0, 2, ...panelFixture("Interstellar", film).fields);
    m.mutate(); // Old title in newly allocated nodes.
    assert(!m.button());
    m.panel.fields[0].textContent = "Oppenheimer";
    m.mutate(); // New title with the old subtitle.
    assert(!m.button());
    m.panel.fields[1].textContent = "CBFC U/A 2023 · Thriller · 3 hours";
    m.mutate();
    assert.equal(m.buttonCount(), 1);
    m.panel.fields.push(...panelFixture("Dark", "2017 · Thriller · 3 seasons").fields);
    await m.button().click(); // Ambiguity appeared between render and click.
    m.tick();
    assert(!m.button());
    assert.equal(addCount(), before);
    m.panel.fields.splice(2);
    m.mutate();
    assert.equal(m.buttonCount(), 1);
    await m.button().click();
    assert.equal(db["media:movie:2023:oppenheimer"].duration, "3 hours");
    assert.equal(addCount(), before + 1);
    console.log("PASS URL changes, stale clicks, replaced nodes, mixed metadata and competing panels");

    const late = open("dark");
    assert(!late.button());
    late.panel.heading.textContent = "Dark";
    late.panel.details.textContent = "2017 · Thriller · 2 seasons";
    late.panel.fields.push(late.panel.heading);
    late.mutate();
    assert(!late.button());
    late.panel.fields.push(late.panel.details);
    late.mutate();
    assert.equal(late.buttonCount(), 1);
    late.panel.details.textContent = "2017 · Thriller · 3 seasons";
    await late.button().click();
    assert.equal(db["media:tv:2017:dark"].seasons, 3);
    late.panel.details.textContent = "Thriller · 2017 · 3 seasons";
    const previousCount = addCount();
    await late.button().click();
    late.tick();
    assert(!late.button());
    assert.equal(addCount(), previousCount);
    late.navigate("my watchlist");
    await flush();
    assert.equal(late.rows().length, 3);
    late.navigate("my watchlist ideas");
    await flush();
    assert(!late.get("watchlist-container"));
    late.w.location.search = "?q=dark";
    late.panel.details.textContent = "2017 · Thriller · 3 seasons";
    late.w.poll();
    late.tick();
    await flush();
    assert.equal(late.button().textContent, "Added to Watchlist");
    delete late.panel.heading.attributes["data-attrid"];
    late.mutate();
    assert(!late.button());
    assert.equal(+dash.get("total-count").textContent, 3);
    assert(popup.get("summary").textContent.includes("3 titles"));
    // A delayed LIST response must not restore a panel after navigation.
    const pending = open("my watchlist", "Interstellar", film);
    pending.navigate("interstellar");
    await flush();
    assert(!pending.get("watchlist-container"));
    assert.equal(pending.buttonCount(), 1);
    assert.deepEqual(errors, []);
    console.log("PASS delayed metadata, fresh season count, watchlist routing, query polling and missing selectors");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
