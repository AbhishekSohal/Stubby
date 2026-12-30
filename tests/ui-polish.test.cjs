// V1.12 beta feedback. Exercise shipped handlers with synthetic Google pages,
// separate Chrome views, a real worker queue and disposable storage.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { makeBrowser, flush } = require("./ui-harness.cjs");
const Media = require("../domain/media.js");
const source = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const google = "my watchlist";

function seed(n = 1) {
    const b = makeBrowser();
    for (let i = 1; i <= n; i++) {
        const entry = Media.create({ title: "Film " + i, year: 2014, type: "movie" },
            "2026-01-0" + i + "T12:00:00.000Z");
        b.db["media:" + entry.id] = entry;
    }
    return b;
}
const select = p => p.byClass("status-select")[0];
function change(p, value, event) {
    const field = select(p);
    assert(!field.disabled, "keyboard input must remain available");
    field.value = value;
    return field.change(event);
}

test("T-008 T-056 · Inline Add accounts for the existing gap and falls below on narrow rows", async () => {
    const p = makeBrowser().open("Dune", "Dune", "2021 · Drama · 2h");
    await flush();
    const host = p.get("watchlist-action");
    const row = p.panel.heading.parentElement;
    assert.equal(host.style.marginInlineStart, "10px");
    row.layout.columnGap = "6px";
    p.w.resize();
    assert.equal(host.style.marginInlineStart, "4px");
    row.layout.columnGap = "14px";
    p.w.resize();
    assert.equal(host.style.marginInlineStart, "0px");
    p.w.innerWidth = 360;
    p.w.resize();
    assert.equal(host.dataset.layout, "below");
    assert.equal(host.style.marginInlineStart, "");
    assert.equal(p.buttonCount(), 1);
});

for (const [backgroundColor, theme] of [
    ["rgb(32, 33, 36)", "dark"], ["rgb(255, 255, 255)", "light"],
    ["rgba(0, 0, 0, 0)", "dark"]
]) {
    test("T-056 T-059 · Both injected views select a theme for " + backgroundColor, async () => {
        const b = seed();
        const p = b.open("unrelated", "Dune", "2021 · Drama · 2h");
        p.body.layout = { backgroundColor };
        const listeners = new Set();
        const preference = {
            matches: backgroundColor !== "rgb(32, 33, 36)",
            addEventListener: (_, fn) => listeners.add(fn),
            removeEventListener: (_, fn) => listeners.delete(fn)
        };
        p.w.matchMedia = () => preference;
        for (const q of ["dune", google]) {
            p.navigate(q);
            await flush();
            const host = p.get(q === google ? "watchlist-container" : "watchlist-action");
            assert.equal(host.dataset.theme, theme);
            if (backgroundColor.startsWith("rgba")) {
                assert.equal(listeners.size, 1);
                preference.matches = false;
                listeners.forEach(fn => fn());
                assert.equal(host.dataset.theme, "light");
                preference.matches = true;
            } else assert.equal(listeners.size, 0);
        }
        p.navigate("unrelated");
        await flush();
        assert.equal(listeners.size, 0);
        assert.equal(b.requests.length, 0);
    });
}

test("T-053 · Pasted whitespace is accepted, malformed years fail and editing clears old errors", async () => {
    const b = seed(0);
    const p = b.open("dashboard");
    await flush();
    p.get("add-title").click();
    const form = p.get("manual"), year = p.get("manual-year"), error = p.get("form-error");
    p.get("manual-title").value = "  Interstellar ";
    year.value = "201x";
    await form.submit();
    assert(!error.hidden);
    assert.equal(p.doc.activeElement, year);
    assert.deepEqual(b.db, {});
    year.value = " 2014 ";
    form.input({ target: year });
    assert(error.hidden);
    assert.equal(error.textContent, "");
    await form.submit();
    await flush();
    assert.deepEqual(Object.keys(b.db), ["media:movie:2014:interstellar"]);
    // The DOM harness sends submit directly. Also check that real HTML cannot
    // block a padded year with an earlier, stricter native validator.
    assert.match(source("dashboard.html"), /<form id="manual"[^>]*\bnovalidate\b/);
    assert.doesNotMatch(source("dashboard.html"), /id="manual-year"[^>]*\bpattern=/);
});

test("T-020 T-053 · First use identifies Stubby, the manual route and the search shortcut", async () => {
    const b = seed(0);
    const popup = b.open("popup"), dash = b.open("dashboard"), g = b.open(google);
    await flush();
    for (const view of [popup, dash, g]) {
        const copy = view.byClass("empty")[0].all().map(n => n.textContent).join(" ");
        assert.match(copy, /my watchlist/i);
        assert.match(copy, /\+ Add title|\+ in the popup/);
    }
    const html = source("popup.html");
    assert.match(html, /class="eyebrow">Stubby</);
    assert.match(html, /id="quick-add"[^>]* title="Add a title in the dashboard"/);
    await popup.get("quick-add").click();
    assert.deepEqual(b.tabs, ["dashboard.html#add"]);
});

for (const view of [google, "dashboard"]) {
    test("T-025 T-050 · Escape cancels from either confirmation button in " + view, async () => {
        const b = seed(2), p = b.open(view);
        await flush();
        const remove = p.findText("Remove");
        for (const label of ["Cancel", "Remove now"]) {
            remove.click();
            const buttons = remove.parentElement.children;
            const cancel = buttons.find(node => node.textContent === "Cancel");
            const target = buttons.find(node => node.textContent === label);
            target.focus();
            const actions = target.parentElement;
            actions.keydown({ target, key: "Enter" });
            assert(!cancel.hidden);
            actions.keydown({ target, key: "Escape", isTrusted: false });
            assert(!cancel.hidden);
            let stopped = false;
            actions.keydown({ target, key: "Escape", stopPropagation() { stopped = true; } });
            assert(stopped);
            assert(cancel.hidden);
            assert.equal(remove.textContent, "Remove");
            assert(!remove.hidden);
            const root = view === google ? p.get("watchlist-container").shadowRoot : p.doc;
            assert.equal(root.activeElement, remove);
            assert(!select(p).parentElement.hidden);
        }
        assert(!b.messages.some(m => m.action === "REMOVE"));
    });
}

test("T-057 · Only a random pick is called Tonight’s pick", async () => {
    const b = seed(2), p = b.open("dashboard");
    await flush();
    const label = () => p.get("board-label").textContent;
    assert.equal(label(), "From your list");
    p.get("next").click();
    assert.equal(label(), "Your selection");
    p.get("shuffle").click();
    assert.equal(label(), "Tonight’s pick");
    p.get("search-titles").value = "Film 1";
    p.get("search-titles").input();
    assert.equal(label(), "From your list");
    assert.deepEqual(b.messages.map(m => m.action), ["LIST"]);
});

test("T-058 · Google preview count tracks collapse, removal and the three-title boundary", async () => {
    const b = seed(5), p = b.open(google);
    await flush();
    const count = p.byClass("preview-count")[0], toggle = p.byClass("expand")[0];
    assert.equal(count.textContent, "Showing 3 of 5");
    assert(!count.hidden);
    toggle.click();
    assert(count.hidden);
    assert.equal(p.rows().length, 5);
    toggle.click();
    for (const remaining of [4, 3]) {
        p.findText("Remove").click();
        await p.findText("Remove now").click();
        await flush();
        assert.equal(count.hidden, remaining === 3);
        if (!count.hidden) assert.equal(count.textContent, "Showing 3 of " + remaining);
    }
    assert(toggle.hidden);
    assert.equal(p.rows().length, 3);
});

function gate() {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    return { wait, release };
}

for (const failure of ["none", "first", "last"]) {
    test("T-019 T-056 · Google accepts rapid changes during a slow write, failure = " + failure, async () => {
        const b = seed(), hold = gate();
        const store = b.chrome.storage.local, write = store.set;
        const failAt = { none: 0, first: 1, last: 2 }[failure];
        const starts = [];
        store.set = async data => {
            starts.push(Object.values(data)[0].status);
            if (starts.length === 1) await hold.wait;
            if (starts.length === failAt) {
                throw new Error("Simulated storage failure");
            }
            await write(data);
        };
        const p = b.open(google), dash = b.open("dashboard");
        await flush();
        const field = select(p), remove = p.findText("Remove");
        field.focus();
        const first = change(p, "watching");
        await flush();
        assert(remove.disabled);
        const second = change(p, "watched");
        await change(p, "plan_to_watch", { isTrusted: false });
        assert.equal(field.value, "watched");
        assert.equal(field.getAttribute("aria-busy"), "true");
        assert.deepEqual(starts, ["watching"]);
        hold.release();
        await Promise.all([first, second]);
        await flush();
        assert.deepEqual(starts, ["watching", "watched"]);
        assert.equal(b.messages.filter(m => m.action === "UPDATE_STATUS").length, 2);
        const expected = failure === "last" ? "watching" : "watched";
        assert.equal(Object.values(b.db)[0].status, expected);
        assert.equal(select(dash).value, expected);
        assert.equal(field.value, expected);
        assert.equal(field.parentElement.dataset.status, expected);
        assert.equal(p.get("watchlist-container").shadowRoot.activeElement, field);
        assert.equal(field.getAttribute("aria-busy"), "false");
        assert(!remove.disabled);
        assert.equal(!!p.byClass("message")[0].textContent, failure === "last");
    });
}

test("T-019 T-056 · A delayed earlier Google reply cannot revert the latest selection", async () => {
    const b = seed(), hold = gate();
    const send = b.chrome.runtime.sendMessage;
    let delay = true;
    b.chrome.runtime.sendMessage = async (message, sender) => {
        const first = delay && message.action === "UPDATE_STATUS";
        if (first) delay = false;
        const reply = await send(message, sender);
        if (first) await hold.wait;
        return reply;
    };
    const p = b.open(google);
    await flush();
    const first = change(p, "watching");
    await flush();
    await change(p, "plan_to_watch");
    const reads = b.messages.filter(m => m.action === "LIST").length;
    hold.release();
    await first;
    await flush();
    assert.equal(b.messages.filter(m => m.action === "LIST").length, reads);
    assert.equal(select(p).value, "plan_to_watch");
    assert.equal(Object.values(b.db)[0].status, "plan_to_watch");
    assert.equal(p.byClass("message")[0].textContent, "");
});
