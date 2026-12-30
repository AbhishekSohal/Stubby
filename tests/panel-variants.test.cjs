// Replays of the displayed title and subtitle fields, with simulated Chrome APIs.
const test = require("node:test");
const assert = require("node:assert/strict");
const { makeBrowser, flush, Element } = require("./ui-harness.cjs");
const { detectMedia, parseMediaPanel } = require("../google/media-detector.js");
const one = ["Dune: Part One", "CBFC: U/A 2021 ‧ Sci-fi/Adventure ‧ 2h 35m"];
const three = ["Dune: Part Three", "2026 · Sci-fi/Adventure · 2h 30m"];
const partial = ["nakhrewaalii", "Nakhrewaalii", "Movie"];
const thirdKey = "media:movie:2026:dune: part three";
const manualKey = "media:movie:2026:nakhrewaalii";
const year = p => p.byClass("release-year")[0];
const writes = b => b.messages.filter(m => m.action === "ADD");
const record = (query, [title, subtitle]) => detectMedia(query, { title, subtitle });

test("T-001 T-003 T-004 · Plain Dune and Dune 1 agree with Google's first installment", () => {
    for (const query of ["dune", "dune 1", "Dune: Part 1", "dune part one", "dune 2021",
        "dune 1 film 2021", "Dune: Part One (2021)"]) {
        assert.deepEqual(record(query, one), { title: one[0], year: 2021, type: "movie", duration: "2h 35m" }, query);
    }
});

test("T-003 T-007 · Match the numbered part and keep the full panel title", () => {
    for (const query of ["dune 3", "DUNE PART 3", "dune ３ movie", "dune part three", "dune 3 2026 film"]) {
        assert.deepEqual(record(query, three), { title: three[0], year: 2026, type: "movie", duration: "2h 30m" }, query);
    }
    assert.equal(record("dune 3", [three[0], three[1].replace("-", "\u2011")]).title, three[0]);
    assert.equal(record("another film 2", ["Another Film: Part Two", "2025 · Drama · 93m"]).year, 2025);
    assert.equal(record("orbit 2", ["Orbit Part 2", "2016 · Action · 2h"]).title, "Orbit Part 2");
});

test("T-006 T-007 T-052 · A series name cannot authorize arbitrary sequels, substrings or qualifiers", () => {
    for (const q of ["dune", "dune 1", "dune part two", "dune 2", "dune 30", "dune 3 cast",
        "dune 3 series", "dune 3 2021", "dune 2026", "dun 3", "part 3", "dune soundtrack"]) {
        assert.equal(record(q, three), null, q);
    }
    for (const q of ["dune 2", "dune 3", "dune 1984", "dune 1 2026", "dune tv", "dune trailer"]) {
        assert.equal(record(q, one), null, q);
    }
    assert.equal(record("dune 1", ["Dune", "1984 · Sci-fi · 2h 17m"]), null);
    assert.equal(record("dune", ["Dune: Part One Extended", one[1]]), null);
    assert.equal(record("dune 3", [three[0], "2026 · Drama · 3 seasons"]), null);
    assert.equal(record("1917", ["1917", "2019 · War · 1h 59m"]).year, 2019);
});

test("T-009 T-012 T-013 · Shorthand saves each displayed part once, with independent progress", async () => {
    const b = makeBrowser();
    const first = b.open("dune", ...one), third = b.open("dune 3", ...three);
    await flush();
    for (const p of [first, third]) {
        assert.equal(p.buttonCount(), 1);
        assert.equal(p.button().textContent, "Add to Watchlist");
        await p.button().click();
    }
    const alias = b.open("dune 1", ...one);
    await flush();
    assert.equal(alias.button().textContent, "Added to Watchlist");
    assert.deepEqual(Object.keys(b.db).sort(), ["media:movie:2021:dune: part one", thirdKey]);
    assert.equal(writes(b).length, 2);
    assert.deepEqual(writes(b)[1].media, { title: three[0], year: 2026, type: "movie", duration: "2h 30m" });
});

test("T-014 T-007 · A stale first panel cannot be saved while moving to part three", async () => {
    const b = makeBrowser(), p = b.open("dune", ...one);
    await flush();
    const old = p.button();
    p.navigate("dune 3");
    await old.click();
    if (p.scheduled()) p.tick();
    assert.equal(p.buttonCount(), 0);
    p.panel.heading.textContent = three[0];
    p.mutate();
    assert.equal(p.buttonCount(), 0);
    p.panel.details.textContent = three[1];
    p.mutate();
    await flush();
    assert.deepEqual(writes(b), []);
    await p.button().click();
    assert.deepEqual(Object.keys(b.db), [thirdKey]);
});

test("T-014 · Dropping an explicit year on a part alias still requires a deliberate edition choice", async () => {
    const b = makeBrowser(), p = b.open("dune 1 2021", ...one);
    await flush();
    p.navigate("dune");
    await flush();
    assert.equal(p.button().textContent, "Use 2021 edition?");
    await p.button().click();
    assert.deepEqual(writes(b), []);
    assert.equal(p.button().textContent, "Add 2021 to Watchlist");
    await p.button().click();
    assert.deepEqual(Object.keys(b.db), ["media:movie:2021:dune: part one"]);
});

test("T-006 T-007 T-043 · Movie alone stays outside automatic detection and never invents a year", async () => {
    assert.equal(parseMediaPanel({ title: partial[1], subtitle: partial[2] }), null);
    const b = makeBrowser(), p = b.open(...partial);
    await flush();
    assert.equal(p.buttonCount(), 1);
    assert.equal(p.button().textContent, "Add to Watchlist");
    assert.equal(p.get("watchlist-action").dataset.layout, "below");
    assert.equal(year(p).value, "");
    assert.deepEqual(b.messages, []);
    assert.deepEqual(b.requests, []);
    assert.deepEqual(b.db, {});
});

test("T-006 T-007 T-052 · Manual entry requires a matching title and an explicit movie label", async () => {
    const b = makeBrowser();
    for (const [q, label] of [["not the same title", "Movie"], ["demo tv", "Film"], ["demo", ""],
        ["demo", "Movie trailer"], ["demo", "Song"], ["demo", "2026 · Drama"], ["demo", "2h"],
        ["demo", "TV series"], ["demo", "Movie · Album"], ["demo cast", "Movie"]]) {
        assert.equal(b.open(q, "Demo", label).buttonCount(), 0, q + " / " + label);
    }
    const p = b.open(...partial);
    p.search.append(new Element("div", { "data-attrid": "subtitle" }));
    p.mutate();
    assert.equal(p.buttonCount(), 0);
    await flush();
    assert.deepEqual(b.messages, []);
});

test("T-009 T-010 T-053 · Manual year errors stay local, one valid entry syncs with the dashboard", async () => {
    const b = makeBrowser(), p = b.open(...partial);
    const field = year(p);
    for (const bad of ["", "202", "20267", "20x6", "0000", "2026.5"]) {
        field.value = bad;
        await p.button().click();
        assert.equal(field.getAttribute("aria-invalid"), "true");
        assert.equal(p.get("watchlist-action").shadowRoot.activeElement, field);
    }
    assert.deepEqual(b.messages, []);
    field.value = " 2026 ";
    field.input();
    assert.equal(field.getAttribute("aria-invalid"), "false");
    await p.button().click();
    await flush();
    assert.deepEqual(writes(b).map(m => m.media), [{ title: partial[1], type: "movie", year: 2026 }]);
    assert.equal(b.db[manualKey].duration, null);
    assert.equal(p.button().textContent, "2026 · Added to Watchlist");
    const dash = b.open("dashboard");
    await flush();
    assert.equal(Number(dash.get("total-count").textContent), 1);
    assert(dash.findText(partial[1]));
    await dash.findText("Remove").click();
    await dash.findText("Remove now").click();
    await flush();
    assert(!p.button().disabled);
    assert(!field.disabled);
    assert.equal(p.button().textContent, "Add to Watchlist");
});

test("T-012 T-050 T-053 · Manual entry preserves an existing record, supports Enter and refuses synthetic input", async () => {
    const b = makeBrowser(), full = b.open(partial[0], partial[1], "2026 · Comedy · 2h");
    await flush();
    await full.button().click();
    await flush();
    b.db[manualKey].status = "watching";
    const before = structuredClone(b.db);
    const p = b.open(...partial);
    const field = year(p);
    field.value = "2026";
    await p.button().click({ isTrusted: false });
    await field.keydown({ key: "Enter", isTrusted: false });
    await field.keydown({ key: "Enter", repeat: true });
    assert.equal(writes(b).length, 1);
    await field.keydown({ key: "Enter" });
    await flush();
    assert.equal(writes(b).length, 2);
    assert.deepEqual(b.db, before);
    assert(p.button().disabled);
    assert.match(p.button().textContent, /Added/);
});

test("T-014 T-052 · A richer panel arriving before a click invalidates the manual year control", async () => {
    const b = makeBrowser(), p = b.open(...partial);
    const old = p.button();
    year(p).value = "2025";
    p.panel.details.textContent = "2026 · Comedy · 1h 50m";
    await old.click();
    p.tick();
    await flush();
    assert.deepEqual(writes(b), []);
    assert.equal(year(p), undefined);
    await p.button().click();
    assert.equal(b.db[manualKey].duration, "1h 50m");
});

test("T-014 T-052 · Reusing the same nodes for another film cannot carry over the typed year", async () => {
    const b = makeBrowser(), p = b.open(...partial);
    year(p).value = "2026";
    const old = p.button();
    p.panel.heading.textContent = "Other";
    await old.click();
    p.tick();
    assert.equal(p.buttonCount(), 0);
    assert.deepEqual(writes(b), []);
    p.navigate("other");
    assert.equal(year(p).value, "");
});

test("T-010 T-053 · A failed manual save leaves the year editable for retry", async () => {
    const b = makeBrowser(), p = b.open("sample film", "Sample", "Film");
    const local = b.chrome.storage.local, write = local.set;
    local.set = async () => { throw new Error("write failed"); };
    const field = year(p);
    field.value = "2025";
    await p.button().click();
    assert.match(p.button().textContent, /Retry/);
    assert(!field.disabled);
    local.set = write;
    field.value = "2026";
    field.input();
    await p.button().click();
    await flush();
    assert.deepEqual(Object.keys(b.db), ["media:movie:2026:sample"]);
});
