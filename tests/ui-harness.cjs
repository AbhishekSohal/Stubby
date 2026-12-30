// Run real extension scripts in separate JS contexts. Timers, Google DOM,
// extension messaging and storage are simulated, with no external requests.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { node } = require("./panel-fixture.cjs");
const load = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const manifest = JSON.parse(load("manifest.json"));
const run = (file, context) => vm.runInContext(load(file), context, { filename: file });
const flush = () => new Promise(resolve => setImmediate(resolve));

// Each test can open several tabs that share one simulated extension worker.
function makeBrowser() {
    const db = {};
    const events = new Set(), tabs = [], errors = [], messages = [], logs = [], requests = [];
    const logger = Object.fromEntries(["log", "info", "debug", "warn", "error", "table"].map(level =>
        [level, (...args) => {
            logs.push({ level, args:args.map(String) });
            if (level === "error") errors.push(args);
        }]));
    const network = url => { requests.push(String(url)); throw new Error("Unexpected request"); };
    const notify = changes => events.forEach(fn => fn(changes, "local"));
    let listener;
    const chrome = {
        runtime: {
            id: "test-extension",
            onMessage: { addListener: fn => { listener = fn; } },
            sendMessage(message, sender) {
                messages.push(structuredClone(message));
                return new Promise((resolve, reject) => {
                    const handled = listener(structuredClone(message), sender,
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
            onChanged: { addListener: fn => events.add(fn), removeListener: fn => events.delete(fn) }
        }
    };
    const worker = vm.createContext({ chrome, URL, console: logger, fetch:network });
    const workerFile = "tests/plain-worker.js";
    worker.importScripts = (...paths) => paths.forEach(p =>
        run(path.posix.join("background", p), worker));
    run(workerFile, worker);

    return { db, tabs, errors, messages, chrome, logs, requests, listeners: () => events.size,
        open: (...args) => openPage(chrome, logger, network, ...args) };
}

// Minimal tree model. document.getElementById does not cross shadow roots.
// Mutation and resize callbacks are driven explicitly by the tests.
class Element {
    constructor(tag, attrs = {}) {
        Object.assign(this, node(null, attrs, tag));
        this.children = [];
        this.disabled = false;
        this.style = {};
        this.dataset = {};
        this.clientWidth = 652;
        this.scrollWidth = 131;
    }
    get isConnected() {
        return this.tag === "body" || Boolean((this.parentElement || this.host)?.isConnected);
    }
    get previousElementSibling() {
        const children = this.parentElement?.children || [];
        return children[children.indexOf(this) - 1] || null;
    }
    get nextElementSibling() {
        const children = this.parentElement?.children || [];
        return children[children.indexOf(this) + 1] || null;
    }
    getBoundingClientRect() { return { left: 124, width: this.scrollWidth }; }
    addEventListener(event, handler) {
        this[event] = (extra = {}) => handler({ isTrusted:true, stopPropagation() {}, preventDefault() {}, ...extra });
    }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    getAttribute(key) { return this.attributes[key] ?? null; }
    attachShadow() {
        this.shadowRoot = new Element("shadow");
        this.shadowRoot.host = this;
        return this.shadowRoot;
    }
    focus() {
        if (!this.isConnected || this.disabled || this.hidden) return;
        let root = this;
        while (root.parentElement) root = root.parentElement;
        root.activeElement = this;
    }
    remove() {
        if (!this.parentElement) return;
        const siblings = this.parentElement.children;
        siblings.splice(siblings.indexOf(this), 1);
        this.parentElement = null;
    }
    append(...nodes) {
        for (const n of nodes) {
            n.remove();
            n.parentElement = this;
            this.children.push(n);
        }
    }
    appendChild(n) { this.append(n); return n; }
    prepend(n) { n.remove(); n.parentElement = this; this.children.unshift(n); }
    insertSibling(n, offset) {
        n.remove();
        n.parentElement = this.parentElement;
        const siblings = this.parentElement.children;
        siblings.splice(siblings.indexOf(this) + offset, 0, n);
    }
    before(n) { this.insertSibling(n, 0); }
    after(n) { this.insertSibling(n, 1); }
    replaceChildren(...nodes) {
        for (const child of this.children) child.parentElement = null;
        this.children = [];
        this.textContent = "";
        this.append(...nodes);
    }
    all(shadow = true) {
        const inside = shadow && this.shadowRoot ? this.shadowRoot.all() : [];
        return [this, ...this.children.flatMap(n => n.all(shadow)), ...inside];
    }
}

function openPage(chrome, logger, network, query, title, subtitle, { pathname = "/search", results = true, width = 1100, hash = "", reducedMotion = true } = {}) {
    const body = new Element("body");
    // Index the fixed HTML controls. A full synthetic tree walk for each ID
    // lookup would make the stress run measure the harness instead of the view.
    const staticIds = new Map();
    const get = id => staticIds.get(id) || body.all(false).find(n => n.id === id);
    const metrics = { created:0, scans:0, schedules:0, callbacks:0 };
    const byClass = css => body.all().filter(n => n.className === css);
    const doc = { body, documentElement: body, getElementById: get, createElement(tag) { metrics.created++; return new Element(tag); },
        get activeElement() {
            const active = body.activeElement;
            return active?.isConnected && !active.hidden && !active.disabled ? active : body;
        },
        querySelectorAll(selector) { metrics.scans++; return body.all(false).filter(n => n.matches(selector)); } };
    const search = new Element("div", { id: "search" });
    search.id = "search";
    const native = new Element("a");
    native.textContent = "Native result";
    search.append(native);

    let panel;
    function install(name, details) {
        panel?.header.remove();
        const header = new Element("div");
        const heading = new Element("div", { "data-attrid": "title", role: "heading" });
        const metadata = new Element("div", { "data-attrid": "subtitle" });
        heading.textContent = name || "";
        metadata.textContent = details || "";
        // Real Google layout verified for Interstellar and Breaking Bad.
        for (const field of [heading, metadata]) {
            const outer = new Element("div"), inner = new Element("div");
            inner.layout = { display: "flex", flexDirection: "row" };
            header.append(outer);
            outer.append(inner);
            if (field.textContent) inner.append(field);
        }
        search.append(header);
        panel = { header, heading, details: metadata };
        return panel;
    }

    let scripts = manifest.content_scripts[0].js;
    if (["popup", "dashboard"].includes(query)) {
        const html = load(query + ".html");
        body.dataset.page = html.match(/data-page="(.*?)"/)[1];
        for (const [, tag, attrs, id, text] of html.matchAll(/<(\w+)([^>]*? id="([^"]+)"[^>]*)>([^<]*)/g)) {
            const el = new Element(tag);
            el.id = id;
            staticIds.set(id, el);
            el.hidden = /\shidden\b/.test(attrs);
            el.textContent = text.trim();
            body.append(el);
        }
        if (query === "dashboard") {
            get("manual").reset = () => {
                get("manual-title").value = get("manual-year").value = "";
                get("manual-type").value = "movie";
            };
            get("manual").reset();
            get("search-titles").value = "";
            get("type-filter").value = "all";
            get("sort").value = "added";
        }
        scripts = [...html.matchAll(/script src="(.*?)"/g)].map(match => match[1]);
    } else {
        if (results) body.append(search);
        install(title, subtitle);
    }
    const w = {
        matchMedia: () => ({ matches: reducedMotion }),
        location: { pathname, hash, search: "?q=" + encodeURIComponent(query) }, innerWidth: width,
        addEventListener(event, fn) { w[event] = fn; },
        alert() { throw new Error("Unexpected blocking alert"); },
        confirm() { throw new Error("Unexpected blocking confirmation"); }, close() { w.closed = true; }
    };
    // Give Chrome its own view of the caller separate from the payload.
    function sender() {
        const origin = body.dataset.page ? "chrome-extension://" + chrome.runtime.id : "https://www.google.com";
        const path = body.dataset.page ? "/" + query + ".html" + w.location.hash
            : w.location.pathname + w.location.search;
        return { id:chrome.runtime.id, frameId:0, origin, url:origin + path };
    }
    const pageChrome = { ...chrome, runtime:{ ...chrome.runtime,
        sendMessage: message => chrome.runtime.sendMessage(message, sender()) } };
    let pending;
    const context = vm.createContext({
        window: w, document: doc, chrome:pageChrome, URLSearchParams, URL, fetch:network,
        getComputedStyle: node => node.layout || { display: "block", flexDirection: "row" },
        console:logger,
        setInterval(fn) { w.poll = fn; },
        setTimeout(fn) {
            assert.equal(pending, undefined, "one pending reconciliation per page");
            metrics.schedules++;
            pending = fn;
            return 1;
        },
        MutationObserver: class {
            constructor(fn) { this.fn = fn; }
            observe(target) { this.target = target; target.signal = records => { metrics.callbacks++; this.fn(records); }; }
            disconnect() { delete this.target.signal; }
        }
    });
    // Exercise the post-consent UI with the in-memory repository. The
    // separate vault suite drives the real production worker and gates.
    for (const script of scripts) {
        if (script === "ui/access.js") vm.runInContext("startWatchlistPage()",context);
        else if (script === "google/access.js") vm.runInContext("startGoogle()",context);
        else run(script, context);
    }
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
    const byButtonId = () => body.all().filter(n => n.id === "watchlist-add-button");
    return {
        w, body, doc, get, byClass, search, native, install, metrics, scheduled: () => Boolean(pending), get panel() { return panel; }, tick, navigate,
        mutate(target = body) { target.signal(); tick(); },
        button: () => byButtonId()[0], buttonCount: () => byButtonId().length,
        rows: () => byClass("media-row"),
        findText: text => body.all().find(n => n.textContent === text)
    };
}

module.exports = { makeBrowser, flush, Element };
