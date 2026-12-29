// Run the real views and worker. Only the simulated storage transport is disturbed.
const test = require("node:test");
const assert = require("node:assert/strict");
const { makeBrowser, flush } = require("./ui-harness.cjs");
const media = require("../domain/media.js");

const google = "my watchlist";
const plan = "plan_to_watch";
const status = page => page.byClass("status-select")[0];
const count = (b, action) => b.messages.filter(m => m.action === action).length;
const summary = p => (p.get("summary") || p.byClass("summary")[0]).textContent;
const warned = p => p.get("read-error") ? !p.get("read-error").hidden : !!p.findText("Retry");

async function open(view) {
    const b = makeBrowser();
    const entry = media.create({ title: "Interstellar", year: 2014, type: "movie" },
        "2024-12-01T00:00:00.000Z");
    const key = "media:" + entry.id;
    b.db[key] = entry;
    const page = b.open(view);
    await flush();
    assert.equal(status(page).value, plan);
    return { b, page, key, entry, local: b.chrome.storage.local };
}

async function choose(page, value) {
    const select = status(page);
    assert(!select.disabled);
    select.value = value;
    await select.change();
    await flush();
}

async function remove(page) {
    await page.findText("Remove").click();
    await page.findText("Remove now").click();
    await flush();
}

async function failList({ local, page }, action) {
    const get = local.get;
    local.get = async key => {
        if (key === null) throw new Error("simulated read failure");
        return get(key);
    };
    try {
        await action();
        await flush();
        assert(warned(page), "A failed LIST must leave a visible recovery action");
    } finally {
        local.get = get;
    }
}

for (const view of ["popup", "dashboard", google]) {
    test("T-019 T-022–024 T-056 · " + view + " sends the reversal after a failed refresh", async () => {
        const ctx = await open(view);
        const { page, b, key, local } = ctx;
        await failList(ctx, () => choose(page, "watching"));
        assert.equal(b.db[key].status, "watching");
        // The reversal must recover even if this write produces no notification.
        local.set = async data => Object.assign(b.db, structuredClone(data));
        await choose(page, plan);
        assert.equal(count(b, "UPDATE_STATUS"), 2);
        assert.equal(b.db[key].status, plan);
        assert.equal(status(page).value, plan);
        assert.match(summary(page), /1 to watch · 0 watching/);
        assert(!warned(page));
        const reopened = b.open("dashboard");
        await flush();
        assert.equal(status(reopened).value, plan);
        assert.equal(+reopened.get("watching-count").textContent, 0);
    });

    test("T-019 T-035 · " + view + " recovers the saved status when the reversal fails", async () => {
        const ctx = await open(view);
        const { page, b, key, local } = ctx;
        await failList(ctx, () => choose(page, "watching"));
        local.set = async () => { throw new Error("quota"); };
        await choose(page, plan);
        assert.equal(b.db[key].status, "watching");
        assert.equal(status(page).value, "watching");
        assert.match(summary(page), /0 to watch · 1 watching/);
        assert(page.findText("Storage is full. Free space before trying again."));
        assert(!warned(page));
    });

    test("T-019 T-022–024 · " + view + " preserves a concurrent no-op after a failed refresh", async () => {
        const ctx = await open(view);
        const { page, b, key, local } = ctx;
        await failList(ctx, () => choose(page, "watching"));
        const newer = media.changeStatus(b.db[key], plan, "2030-01-01T00:00:00.000Z");
        b.db[key] = structuredClone(newer);
        let writes = 0;
        local.set = async () => { writes++; };
        await choose(page, plan);
        assert.equal(count(b, "UPDATE_STATUS"), 2);
        assert.equal(writes, 0);
        assert.deepEqual(b.db[key], newer);
        assert(!warned(page));
    });
}

for (const view of ["dashboard", google]) {
    test("T-025 T-030 · " + view + " reconciles Remove and Undo without notifications", async () => {
        const { b, page, key, local, entry } = await open(view);
        local.remove = async id => { delete b.db[id]; };
        local.set = async data => Object.assign(b.db, structuredClone(data));
        await remove(page);
        assert.equal(b.db[key], undefined);
        assert.equal(status(page), undefined);
        assert.match(summary(page), /^0 titles/);
        await page.findText("Undo").click();
        await flush();
        assert.deepEqual(b.db[key], entry);
        assert.equal(status(page).value, plan);
        assert.match(summary(page), /^1 title · 1 to watch/);
        assert.equal(count(b, "REMOVE"), 1);
        assert.equal(count(b, "RESTORE"), 1);
    });

    test("T-025 T-030 T-035 · " + view + " retries stale reads without repeating writes", async () => {
        const ctx = await open(view);
        const { b, page, key, local, entry } = ctx;
        local.remove = async id => { delete b.db[id]; };
        local.set = async data => Object.assign(b.db, structuredClone(data));
        await failList(ctx, () => remove(page));
        assert.equal(b.db[key], undefined);
        await page.findText("Retry").click();
        assert(!status(page));
        await failList(ctx, () => page.findText("Undo").click());
        assert.deepEqual(b.db[key], entry);
        assert(page.findText("Undo").hidden);
        await page.findText("Retry").click();
        assert.equal(status(page).value, plan);
        assert.equal(count(b, "REMOVE"), 1);
        assert.equal(count(b, "RESTORE"), 1);
    });

    test("T-030 · " + view + " shows the newer copy after a silent re-add", async () => {
        const { b, page, key, entry } = await open(view);
        await remove(page);
        const newer = media.changeStatus(entry, "watched", "2025-04-04T00:00:00.000Z");
        b.db[key] = structuredClone(newer);
        await page.findText("Undo").click();
        await flush();
        assert.deepEqual(b.db[key], newer);
        assert.equal(status(page).value, "watched");
        assert(page.findText("Already saved. The newer copy was kept."));
    });

    test("T-030 T-050 · " + view + " reconciles a delayed Undo even after Dismiss", async () => {
        const { b, page, key, entry, local } = await open(view);
        await remove(page);
        let release;
        const paused = new Promise(resume => { release = resume; });
        local.set = async data => {
            await paused;
            Object.assign(b.db, structuredClone(data));
        };
        const restoring = page.findText("Undo").click();
        await flush();
        await page.findText("Dismiss").click();
        release();
        await restoring;
        await flush();
        assert.deepEqual(b.db[key], entry);
        assert.equal(status(page).value, plan);
        assert(page.byClass("undo-bar")[0].hidden);
    });

    test("T-019 T-025 T-030 · " + view + " reuses a refresh completed before the reply", async () => {
        const { b, page } = await open(view);
        const send = b.chrome.runtime.sendMessage;
        b.chrome.runtime.sendMessage = async (message, sender) => {
            const reply = await send(message, sender);
            if (message.action !== "LIST") await flush();
            return reply;
        };
        await choose(page, "watching");
        await remove(page);
        await page.findText("Undo").click();
        await flush();
        assert.equal(status(page).value, "watching");
        assert.equal(count(b, "LIST"), 4, "initial read plus one per change");
    });
}

test("T-019 T-030 · Late notices after Undo read current state and preserve search focus", async () => {
    const { b, local, entry, key } = await open("popup");
    const events = b.chrome.storage.onChanged;
    const add = events.addListener;
    const delayed = [];
    // Capture only the dashboard subscription. The worker's temporary listeners
    // must still be removable by their original function identity.
    events.addListener = fn => {
        events.addListener = add;
        add((...args) => delayed.push(() => fn(...args)));
    };
    const page = b.open("dashboard");
    await flush();
    const search = page.get("search-titles");
    search.value = "stellar";
    search.input();
    await remove(page);
    assert.equal(status(page), undefined);
    search.focus();
    await page.findText("Undo").click();
    await flush();
    assert.equal(status(page).value, plan);
    assert.equal(delayed.length, 2);
    for (const notify of delayed.reverse()) notify();
    await flush();
    assert.equal(page.doc.activeElement, search);
    assert.equal(search.value, "stellar");
    assert.equal(status(page).value, plan);
    assert.deepEqual((await local.get(key))[key], entry);
});

test("T-019 T-056 · An untrusted Google selection cannot issue a storage command", async () => {
    const { b, page, key } = await open(google);
    const select = status(page);
    select.value = "watched";
    await select.change({ isTrusted: false });
    await flush();
    assert.equal(count(b, "UPDATE_STATUS"), 0);
    assert.equal(b.db[key].status, plan);
    assert.equal(select.value, plan);
});
