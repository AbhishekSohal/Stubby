// QA-02. Change the submitted query and the Google result independently.
// The harness runs the actual content scripts and worker with disposable storage.
const test = require("node:test");
const assert = require("node:assert/strict");
const { makeBrowser, flush } = require("./ui-harness.cjs");

const modern = "2021 · Sci-fi · 2h 35m";
const classic = "1984 · Sci-fi · 2h 17m";
const first = "media:movie:2021:dune";
const second = "media:movie:1984:dune";
const writes = browser => browser.messages.filter(m => m.action === "ADD");

async function start(query = "Dune 2021", title = "Dune", subtitle = modern) {
    const browser = makeBrowser();
    const tab = browser.open(query, title, subtitle);
    await flush();
    assert.equal(tab.button()?.textContent, "Add to Watchlist");
    return { browser, tab };
}

async function move(tab, query) {
    tab.navigate(query);
    await flush();
}

function expectChoice(tab, year = 2021) {
    assert.equal(tab.buttonCount(), 1);
    assert.equal(tab.button().textContent, "Use " + year + " edition?");
    assert.equal(tab.button().disabled, false);
    assert.match(tab.button().getAttribute("aria-label"), new RegExp(String(year)));
}

for (const mode of ["replacement", "in place"]) {
    test("T-014 T-007 · QA-02 · No early save before a same-title year change, " + mode, async () => {
        const { browser, tab } = await start();
        const old = tab.button();
        await move(tab, "Dune");
        await old.click();
        if (tab.scheduled()) tab.tick();
        await tab.button().click();
        await flush();
        assert.deepEqual(writes(browser), []);
        assert.deepEqual(browser.db, {});
        if (mode === "replacement") tab.install("Dune", classic);
        else tab.panel.details.textContent = classic;
        tab.mutate();
        await flush();
        assert.equal(tab.buttonCount(), 1);
        assert.equal(tab.button().textContent, "Add to Watchlist");
        await tab.button().click();
        await flush();
        assert.deepEqual(Object.keys(browser.db), [second]);
        assert.equal(writes(browser).length, 1);
    });
}

test("T-014 · QA-02 · An unchanged film can be chosen and saved with two deliberate actions", async () => {
    const { browser, tab } = await start();
    await move(tab, "Dune");
    for (let i = 0; i < 4; i++) tab.mutate();
    expectChoice(tab);
    const button = tab.button();
    await button.click({ isTrusted: false });
    expectChoice(tab);
    await button.click({ detail: 1 });
    assert.equal(button.textContent, "Add 2021 to Watchlist");
    await button.click({ detail: 2 }); // second half of one double-click
    await button.click({ isTrusted: false });
    assert.deepEqual(writes(browser), []);
    await button.click({ detail: 1 });
    await flush();
    assert.deepEqual(Object.keys(browser.db), [first]);
    assert.equal(writes(browser).length, 1);
    assert.deepEqual(Object.keys(writes(browser)[0].media).sort(), ["duration", "title", "type", "year"]);
    assert.ok(button.disabled);
    assert.match(button.textContent, /2021/);
});

test("T-014 · QA-02 · Reject an edition change between the two clicks before the observer runs", async () => {
    const { browser, tab } = await start();
    await move(tab, "Dune");
    await tab.button().click();
    tab.panel.details.textContent = classic;
    await tab.button().click();
    assert.deepEqual(writes(browser), []);
    tab.tick();
    await flush();
    assert.equal(tab.button().textContent, "Add to Watchlist");
    await tab.button().click();
    await flush();
    assert.deepEqual(Object.keys(browser.db), [second]);
});

test("T-014 T-052 · QA-02 · Missing fields and cloned old panels cannot inherit a choice", async () => {
    const { browser, tab } = await start();
    await move(tab, "Dune movie");
    await tab.button().click();
    const stale = tab.button();
    tab.panel.details.textContent = "";
    tab.mutate();
    assert.equal(tab.buttonCount(), 0);
    assert.equal(browser.listeners(), 0);
    tab.install("Dune", modern);
    tab.mutate();
    await flush();
    await stale.click();
    if (tab.scheduled()) tab.tick();
    expectChoice(tab);
    assert.deepEqual(writes(browser), []);
    assert.equal(browser.listeners(), 1);
});

test("T-014 · QA-02 · An explicit different year waits for Google, including on Back", async () => {
    const { browser, tab } = await start();
    await move(tab, "Dune 1984");
    assert.equal(tab.buttonCount(), 0);
    tab.install("Dune", classic);
    tab.mutate();
    await flush();
    assert.equal(tab.button().textContent, "Add to Watchlist");
    await move(tab, "Dune 2021");
    assert.equal(tab.buttonCount(), 0);
    tab.panel.details.textContent = modern;
    tab.mutate();
    await flush();
    await tab.button().click();
    assert.deepEqual(Object.keys(browser.db), [first]);
});

test("T-014 · QA-02 · A new panel arriving before the query is immediately usable after navigation", async () => {
    const { browser, tab } = await start();
    tab.panel.details.textContent = classic;
    tab.mutate();
    assert.equal(tab.buttonCount(), 0);
    await move(tab, "Dune");
    await tab.button().click();
    await flush();
    assert.deepEqual(Object.keys(browser.db), [second]);
});

test("T-014 · QA-02 · Poll, cached restore and Back keep the action tied to this query", async () => {
    const { browser, tab } = await start("Dune film 2021");
    const old = tab.button();
    tab.w.location.search = "?q=dune+film";
    await old.click();
    tab.w.poll();
    tab.tick();
    await flush();
    expectChoice(tab);
    tab.w.pageshow({ persisted: true });
    await flush();
    expectChoice(tab);
    await move(tab, "Dune film 2021");
    assert.equal(tab.button().textContent, "Add to Watchlist");
    assert.deepEqual(writes(browser), []);
});

test("T-014 · QA-02 · Keep a number in the title distinct from a year qualifier", async () => {
    const { browser, tab } = await start("1917 movie", "1917", "2019 · War · 1h 59m");
    await move(tab, "1917");
    assert.equal(tab.button().textContent, "Add to Watchlist");
    await move(tab, "1917 ２０１９ film");
    assert.equal(tab.button().textContent, "Add to Watchlist");
    await move(tab, "1917");
    expectChoice(tab, 2019);
    assert.deepEqual(writes(browser), []);
});

test("T-014 T-003 · QA-02 · Ordinary TV aliases keep one-click Add, a dropped TV year needs a choice", async () => {
    const { browser, tab } = await start("bear series", "The Bear", "2022 · Drama · 5 seasons");
    await move(tab, "the bear");
    assert.equal(tab.button().textContent, "Add to Watchlist");
    await move(tab, "bear 2022 tv series");
    await move(tab, "the bear");
    expectChoice(tab, 2022);
    await move(tab, "bear movie");
    assert.equal(tab.buttonCount(), 0);
    await move(tab, "the bear 2022");
    await tab.button().click();
    assert.deepEqual(Object.keys(browser.db), ["media:tv:2022:the bear"]);
});

test("T-014 T-010 · QA-02 · A failed read and Retry cannot substitute for choosing the year", async () => {
    const { browser, tab } = await start();
    const local = browser.chrome.storage.local;
    const read = local.get;
    local.get = async () => { throw new Error("Temporary read failure"); };
    await move(tab, "Dune");
    assert.equal(tab.button().textContent, "Check failed · Retry");
    local.get = read;
    await tab.button().click();
    expectChoice(tab);
    await tab.button().click();
    assert.deepEqual(writes(browser), []);
    assert.equal(tab.button().textContent, "Add 2021 to Watchlist");
});

test("T-014 T-012 T-013 · QA-02 · Another tab can save and remove the questioned edition", async () => {
    const { browser, tab } = await start();
    await move(tab, "Dune");
    await tab.button().click();
    const other = browser.open("Dune", "Dune", modern);
    await flush();
    await other.button().click();
    await flush();
    assert.ok(tab.button().disabled);
    assert.match(tab.button().textContent, /2021.*Added/);
    const dash = browser.open("dashboard");
    await flush();
    await dash.findText("Remove").click();
    await dash.findText("Remove now").click();
    await flush();
    expectChoice(tab);
    assert.equal(writes(browser).length, 1);
    assert.deepEqual(browser.db, {});
});

test("T-014 T-050 · QA-02 · Holding Enter cannot confirm the year and save in one gesture", async () => {
    const { browser, tab } = await start();
    await move(tab, "Dune");
    const button = tab.button();
    await button.click({ detail: 0 });
    let prevented = 0;
    const preventDefault = () => { prevented++; };
    button.keydown({ key: "Enter", repeat: true, preventDefault });
    button.keydown({ key: "Enter", repeat: false, preventDefault });
    assert.equal(prevented, 1);
    assert.deepEqual(writes(browser), []);
    await button.click({ detail: 0 });
    assert.deepEqual(Object.keys(browser.db), [first]);
});
