// Run the actual page scripts with the existing service worker and mock Chrome APIs.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { makeBrowser, flush } = require("./ui-harness.cjs");
const media = require("../domain/media.js");

const dates = day => "2025-01-0" + day + "T00:00:00.000Z";
const titleOf = page => page.byClass("media-title").map(n => n.textContent);
const selectors = page => page.byClass("status-select");
const total = page => Number(page.get("total-count").textContent);
const count = (browser, action) => browser.messages.filter(m => m.action === action).length;
function seed(browser, n = 6) {
    // Deliberately scramble insertion order. The oldest record is already watched.
    const records = [];
    for (const day of [3, 1, 5, 2, 4, 6]) {
        if (day > n) continue;
        const details = day === 4 ? { seasons: 1 } : day === 5 ? { duration: "2h" } : {};
        const entry = media.create({
            title: "Title " + day, year: 2000 + day, type: day % 2 ? "movie" : "tv", ...details
        }, dates(day));
        const record = day === 1 ? media.changeStatus(entry, "watched", dates(7)) : entry;
        browser.db["media:" + record.id] = record;
        records[day] = record;
    }
    return records;
}
function deferred() {
    let release;
    const promise = new Promise(resolve => { release = resolve; });
    return { promise, release };
}

test("T-017 · Three newest by date added across movies and TV, full totals include the sixth", async () => {
    const b = makeBrowser();
    seed(b);
    const popup = b.open("popup"), dash = b.open("dashboard");
    await flush();
    assert.deepEqual(titleOf(popup), ["Title 6", "Title 5", "Title 4"]);
    assert.deepEqual(titleOf(dash), [6, 5, 4, 3, 2, 1].map(n => "Title " + n));
    assert.equal(popup.get("total-count").textContent, "6 titles");
    assert.equal(popup.get("caption").textContent, "3 of 6");
    assert.equal(popup.get("summary").textContent, "6 titles · 5 to watch · 0 watching · 1 watched");
    assert.equal(total(dash), 6);
    assert.equal(popup.byClass("remove-button").length, 0);
    const oldest = selectors(dash)[5];
    oldest.value = "watching";
    await oldest.change();
    await flush();
    assert.deepEqual(titleOf(popup), ["Title 6", "Title 5", "Title 4"]);
    assert(popup.get("summary").textContent.includes("1 watching"));
});

test("T-017 · The popup shows up to three titles and reports the full count from zero through four", async () => {
    for (let n = 0; n <= 4; n++) {
        const b = makeBrowser();
        seed(b, n);
        const original = structuredClone(b.db);
        const popup = b.open("popup");
        await flush();
        assert.equal(popup.get("total-count").textContent, n === 1 ? "1 title" : n + " titles");
        assert.equal(popup.get("caption").textContent, n === 4 ? "3 of 4" : "");
        assert.equal(popup.get("list-heading").hidden, n === 0);
        assert.deepEqual(titleOf(popup), Array.from({length: Math.min(n, 3)}, (_, i) => "Title " + (n - i)));
        for (const id of ["filters", "all-tab", "plan-tab", "watching-tab", "watched-tab"]) {
            assert(!popup.get(id));
        }
        assert.equal(selectors(popup).length, Math.min(n, 3));
        assert.deepEqual(b.db, original);
    }
});

test("T-017 · A new save moves into the popup while older titles remain accessible on Google and the dashboard", async () => {
    const b = makeBrowser();
    seed(b, 3);
    const pop = b.open("popup"), dash = b.open("dashboard"), google = b.open("my watchlist");
    const film = b.open("interstellar", "Interstellar", "2014 · Sci-fi/Adventure · 2h 49m");
    await flush();
    assert.deepEqual(titleOf(pop), ["Title 3", "Title 2", "Title 1"]);
    await film.button().click();
    await flush();
    assert.deepEqual(titleOf(pop), ["Interstellar", "Title 3", "Title 2"]);
    assert.equal(pop.get("caption").textContent, "3 of 4");
    assert.deepEqual(titleOf(dash), [...titleOf(pop), "Title 1"]);
    assert.equal(google.rows().length, 3);
    await google.byClass("expand")[0].click();
    assert.equal(google.rows().length, 4);
    assert(google.findText("Title 1"));
    dash.get("watched-tab").click();
    assert.deepEqual(titleOf(dash), ["Title 1"]);
    assert.deepEqual(titleOf(pop), ["Interstellar", "Title 3", "Title 2"]);
    assert.equal(count(b, "ADD"), 1);
});

test("T-017 · Equal timestamps get the same deterministic order in every view", async () => {
    const b = makeBrowser();
    seed(b);
    for (const e of Object.values(b.db)) e.dateAdded = dates(1);
    const popup = b.open("popup"), dashboard = b.open("dashboard"), google = b.open("my watchlist");
    await flush();
    const expected = Object.values(b.db).sort((a, b) => a.id.localeCompare(b.id)).map(e => e.title);
    assert.deepEqual(titleOf(popup), expected.slice(0, 3));
    assert.deepEqual(titleOf(dashboard), expected);
    assert.deepEqual(google.body.all().filter(n => n.tag === "h3").map(n => n.textContent), expected.slice(0, 3));
    if (expected.length > 3) await google.byClass("expand")[0].click();
    assert.deepEqual(google.body.all().filter(n => n.tag === "h3").map(n => n.textContent), expected);
});

test("T-018 · Repeated activation opens one dashboard and only closes after success", async () => {
    const b = makeBrowser();
    const hold = deferred();
    const create = b.chrome.tabs.create;
    b.chrome.tabs.create = async request => { await hold.promise; return create(request); };
    const popup = b.open("popup");
    const button = popup.get("open-dashboard");
    const first = button.click();
    await button.click();
    assert(button.disabled);
    assert(!popup.w.closed);
    hold.release();
    await first;
    assert.deepEqual(b.tabs, ["dashboard.html"]);
    assert(popup.w.closed);
});

test("T-018 · Failed tab creation leaves an operable dashboard button", async () => {
    const b = makeBrowser();
    const create = b.chrome.tabs.create;
    b.chrome.tabs.create = async () => { throw new Error("Tab failed"); };
    const popup = b.open("popup");
    await flush();
    const button = popup.get("open-dashboard");
    await button.click();
    assert(!button.disabled && !popup.w.closed && !popup.get("message").hidden);
    assert(popup.doc.activeElement === button);
    b.chrome.tabs.create = create;
    await button.click();
    assert.equal(b.tabs.length, 1);
    assert(popup.w.closed);
});

test("T-020 · Zero records and removing the last entry give helpful empty states", async () => {
    const b = makeBrowser();
    const popup = b.open("popup"), dash = b.open("dashboard"), google = b.open("my watchlist");
    await flush();
    function checkEmpty() {
        assert.equal(total(dash), 0);
        assert.equal(google.byClass("empty").length, 1);
        for (const page of [popup, dash]) {
            assert.equal(page.get("summary").textContent, "0 titles · 0 to watch · 0 watching · 0 watched");
            assert(page.get("list-heading").hidden);
            assert.equal(page.byClass("empty").length, 1);
            assert(page.findText("Search Google for a movie or TV show, then choose Add to Watchlist."));
        }
    }
    checkEmpty();
    const film = b.open("interstellar", "Interstellar", "2014 · Sci-fi/Adventure · 2h 49m");
    await flush();
    await film.button().click();
    await flush();
    assert.equal(total(dash), 1);
    assert.match(popup.get("summary").textContent, /^1 title ·/);
    const remove = dash.findText("Remove");
    remove.focus();
    await remove.click();
    assert.equal(dash.doc.activeElement, dash.byClass("cancel-remove")[0]);
    await dash.byClass("cancel-remove")[0].click();
    assert.equal(dash.doc.activeElement, remove);
    assert.equal(count(b, "REMOVE"), 0);
    await remove.click();
    await dash.byClass("confirm-remove")[0].click();
    await flush();
    checkEmpty();
    assert(dash.doc.activeElement === dash.get("page-title"));
});

test("T-021 · Optional metadata, singular seasons and accessible status labels", async () => {
    const b = makeBrowser();
    seed(b);
    for (const view of ["popup", "dashboard"]) {
        const page = b.open(view);
        await flush();
        const labels = page.byClass("details").map(el => el.textContent);
        const expected = [
            "2006 · TV Show", "2005 · Movie · 2h", "2004 · TV Show · 1 season", "2003 · Movie"
        ];
        assert.deepEqual(labels.slice(0, 4), view === "popup" ? expected.slice(0, 3) : expected);
        for (const select of selectors(page)) {
            assert.match(select.getAttribute("aria-label"), /^Watch status for Title \d \(200\d\)$/);
            assert.deepEqual(select.children.map(n => n.value), ["plan_to_watch", "watching", "watched"]);
        }
        assert(!labels.some(text => /undefined|null/.test(text)));
    }
});

test("T-050 · Focus follows an unchanged title, then the nearest remaining row", async () => {
    const b = makeBrowser();
    seed(b);
    const dash = b.open("dashboard"), popup = b.open("popup");
    await flush();
    const focused = selectors(dash)[2];
    focused.focus();
    const second = selectors(popup)[1];
    second.value = "watching";
    await second.change();
    await flush();
    assert(dash.doc.activeElement === focused && focused === selectors(dash)[2]);
    const remove = dash.byClass("remove-button")[2];
    remove.focus();
    await remove.click();
    await dash.byClass("confirm-remove")[2].click();
    await flush();
    assert(dash.doc.activeElement === selectors(dash)[2]);
    assert.equal(titleOf(dash)[2], "Title 3");
    assert.deepEqual(titleOf(popup), ["Title 6", "Title 5", "Title 3"]);
    assert.equal(popup.get("caption").textContent, "3 of 5");
    await dash.findText("Undo").click();
    await flush();
    assert.deepEqual(titleOf(popup), ["Title 6", "Title 5", "Title 4"]);
    assert.equal(popup.get("caption").textContent, "3 of 6");
});

test("T-055 · Popup edits persist once, synchronize other views and survive reopening", async () => {
    const b = makeBrowser();
    const records = seed(b);
    const dash = b.open("dashboard"), popup = b.open("popup"), google = b.open("my watchlist");
    await flush();
    const select = selectors(popup)[0];
    select.focus();
    for (const next of ["watching", "watched", "plan_to_watch"]) {
        select.value = next;
        await select.change();
        await flush();
        assert.equal(b.db["media:" + records[6].id].status, next);
        assert.equal(selectors(dash)[0].value, next);
        assert.equal(selectors(popup)[0].value, next);
        assert(popup.doc.activeElement === select);
        assert(google.findText(popup.get("summary").textContent));
        assert.equal(total(dash), 6);
    }
    const reopened = b.open("popup");
    await flush();
    assert.equal(selectors(reopened)[0].value, "plan_to_watch");
    assert.equal(count(b, "UPDATE_STATUS"), 3);
    assert.equal(count(b, "ADD"), 0);
    assert.equal(Object.keys(b.db).length, 6);
    assert.equal(b.db["media:" + records[6].id].dateAdded, dates(6));
});

test("T-055 · Pending edit guards repeated events and leaves other rows usable", async () => {
    const b = makeBrowser();
    seed(b);
    const hold = deferred(), set = b.chrome.storage.local.set;
    b.chrome.storage.local.set = async input => { await hold.promise; await set(input); };
    const popup = b.open("popup");
    await flush();
    const [first, second] = selectors(popup);
    first.focus();
    first.value = "watching";
    const pending = first.change();
    await first.change();
    assert(first.disabled && !second.disabled);
    second.focus();
    assert.equal(count(b, "UPDATE_STATUS"), 1);
    hold.release();
    await pending;
    await flush();
    assert(popup.doc.activeElement === second);
    assert(!first.disabled);
});

test("T-055 · Failed writes revert the dropdown, keep the total and allow another edit", async () => {
    const b = makeBrowser();
    seed(b);
    const popup = b.open("popup");
    await flush();
    const original = b.chrome.storage.local.set;
    b.chrome.storage.local.set = async () => { throw new Error("Quota"); };
    const first = selectors(popup)[0];
    first.value = "watching";
    await first.change();
    assert.equal(first.value, "plan_to_watch");
    assert(!first.disabled && !popup.get("message").hidden);
    assert(popup.get("summary").textContent.includes("5 to watch"));
    b.chrome.storage.local.set = original;
    first.value = "watching";
    await first.change();
    await flush();
    assert(popup.get("message").hidden);
    assert(popup.get("summary").textContent.includes("1 watching"));
});

test("T-056 · Delayed and failed first reads remain distinct from an empty list", async () => {
    const b = makeBrowser();
    seed(b, 2);
    const hold = deferred(), get = b.chrome.storage.local.get;
    b.chrome.storage.local.get = async () => { await hold.promise; throw new Error("Read failed"); };
    const pages = [b.open("popup"), b.open("dashboard")];
    await flush();
    for (const page of pages) {
        assert.equal(page.get("collection").getAttribute("aria-busy"), "true");
        assert.equal(page.get("summary").textContent, "Loading watchlist…");
        assert.equal(page.byClass("empty").length, 0);
    }
    hold.release();
    await flush();
    b.chrome.storage.local.get = get;
    for (const page of pages) {
        assert(!page.get("read-error").hidden);
        assert.equal(page.byClass("empty").length, 0);
        assert.equal(page.get("summary").textContent, "Watchlist unavailable");
        page.get("retry").focus();
        await page.get("retry").click();
        assert(page.get("read-error").hidden);
        assert.equal(selectors(page).length, 2);
        assert(page.doc.activeElement === selectors(page)[0]);
    }
});

test("T-056 · A refresh failure keeps the old list available and retry loads the new one", async () => {
    const b = makeBrowser();
    const records = seed(b);
    const dash = b.open("dashboard");
    await flush();
    const get = b.chrome.storage.local.get;
    b.chrome.storage.local.get = async () => { throw new Error("Read failed"); };
    await b.chrome.storage.local.remove("media:" + records[2].id);
    await flush();
    assert.equal(total(dash), 6);
    assert(!dash.get("read-error").hidden);
    assert.match(dash.get("read-message").textContent, /last available list/);
    b.chrome.storage.local.get = get;
    await dash.get("retry").click();
    assert.equal(total(dash), 5);
    assert(dash.get("read-error").hidden);
});

test("T-056 · An obsolete reply cannot erase a newer list or show stale errors", async () => {
    const b = makeBrowser();
    const records = seed(b);
    const hold = deferred(), send = b.chrome.runtime.sendMessage.bind(b.chrome.runtime);
    let first = true;
    b.chrome.runtime.sendMessage = async (message, sender) => {
        const delay = first && message.action === "LIST";
        if (delay) first = false;
        const result = await send(message, sender);
        if (delay) await hold.promise;
        return result;
    };
    const popup = b.open("popup");
    await flush();
    await b.chrome.storage.local.remove("media:" + records[6].id);
    await flush();
    assert.equal(titleOf(popup)[0], "Title 5");
    hold.release();
    await flush();
    assert.equal(titleOf(popup)[0], "Title 5");
    assert(popup.get("summary").textContent.includes("5 titles"));
});

// Check actual CSS token pairs in both themes. Browser contrast, forced
// colors, clipping and keyboard behavior still need an installed check.
function luminance(hex) {
    assert(hex, "Missing CSS color token");
    const rgb = hex.length === 3 ? [...hex].map(d => d + d).join("") : hex;
    const [r, g, b] = rgb.match(/../g).map(d => {
        const value = parseInt(d, 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const css = fs.readFileSync(path.join(__dirname, "..", "pages.css"), "utf8");
const themes = [...css.matchAll(/:root\s*\{([^}]+)\}/g)];
for (const [i, name] of ["light", "dark"].entries()) {
    test("T-050 · " + name + " text and focus color pairs", () => {
        const colors = Object.fromEntries([...themes[i][1].matchAll(/--([\w-]+):\s*#([a-f0-9]+);/gi)]
            .map(([, key, value]) => [key, luminance(value)]));
        const pairs = [
            ["ink", "canvas"], ["ink", "paper"], ["muted", "canvas"], ["muted", "paper"],
            ["plan", "plan-bg"], ["active", "active-bg"], ["done", "done-bg"], ["brand", "soft"],
            ["danger", "danger-bg"], ["on-brand", "brand"], ["brand", "canvas"]
        ];
        for (const bg of ["paper", "canvas", "danger-bg"]) pairs.push(["ring", bg]);
        for (const [fg, bg] of pairs) {
            const hi = Math.max(colors[fg], colors[bg]), lo = Math.min(colors[fg], colors[bg]);
            const ratio = (hi + 0.05) / (lo + 0.05);
            assert(ratio >= (fg === "ring" ? 3 : 4.5), name + " " + fg + "/" + bg + " " + ratio);
        }
    });
}
