const test = require("node:test");
const assert = require("node:assert/strict");
const { panelFixture, nestedGooglePanel, node } = require("./panel-fixture.cjs");
const {
    readPanel, isWatchlistQuery, detectMedia
} = require("../google/media-detector.js");

function detect(query, title, subtitle) {
    return detectMedia(query, readPanel(panelFixture(title, subtitle)));
}

const film = "CBFC: U/A 2014 · Sci-fi/Adventure · 2h 49m";
const movie = { title: "Interstellar", year: 2014, type: "movie", duration: "2h 49m" };
const show = "2008 · Drama · 5 seasons";

test("T-001 T-002 · DET-01 independently read the two nested branches in the live Google layout", () => {
    const fixture = nestedGooglePanel("Interstellar", film);
    assert.deepEqual(readPanel(fixture), { title: "Interstellar", subtitle: film });
});

test("T-001 T-002 · DET-01 parse Google's U+2027 separator in a flat header", () => {
    assert.deepEqual(detect("interstellar", "Interstellar",
        "CBFC: U/A 2014 \u2027 Sci-fi/Adventure \u2027 2h 49m"), movie);
});

test("T-001 T-002 · DET-01 replay both observed movie and TV headers end to end", () => {
    const filmHeader = nestedGooglePanel("Interstellar", "CBFC: U/A 2014 ‧ Sci-fi/Adventure ‧ 2h 49m");
    const tvHeader = nestedGooglePanel("Breaking Bad", "2008 ‧ Drama ‧ 5 seasons");
    assert.deepEqual(detectMedia("interstellar", readPanel(filmHeader)), movie);
    assert.deepEqual(detectMedia("breaking bad", readPanel(tvHeader)),
        { title: "Breaking Bad", year: 2008, type: "tv", seasons: 5 });
});

test("T-001 T-002 · DET-01 reject boundaries, excessive nesting and competing results", () => {
    for (const tag of ["article", "section", "main"]) {
        const fixture = nestedGooglePanel("Interstellar", film);
        fixture.details.parentElement.tag = tag;
        assert.equal(readPanel(fixture), null, tag);
    }
    const deep = nestedGooglePanel("Interstellar", film);
    deep.heading.parentElement = node(deep.heading.parentElement);
    assert.equal(readPanel(deep), null);
    const separate = nestedGooglePanel("Interstellar", film);
    separate.header.attributes.id = "rso";
    assert.equal(readPanel(separate), null);
    const competing = nestedGooglePanel("Interstellar", film);
    competing.fields.push(...nestedGooglePanel("Breaking Bad", show).fields);
    assert.equal(readPanel(competing), null);
});

test("T-001/T-003 use the displayed title, including casing, for qualified searches", () => {
    for (const query of ["interstellar", " INTERSTELLAR   movie ", "Interstellar (2014)",
        "Interstellar 2014 film", "interstellar movie 2014"]) {
        assert.deepEqual(detect(query, "  Interstellar ", film), movie);
    }
});

test("T-002 classify Breaking Bad and Dark as TV without a duration", () => {
    assert.deepEqual(detect("breaking bad", "Breaking Bad", show),
        { title: "Breaking Bad", year: 2008, type: "tv", seasons: 5 });
    assert.deepEqual(detect("dark tv series", "Dark", "2017 · Thriller · 3 seasons"),
        { title: "Dark", year: 2017, type: "tv", seasons: 3 });
});

test("T-003 · DET-02 · A matching type or year permits omitting a leading The", () => {
    const panel = readPanel(nestedGooglePanel("The Bear", "2022 ‧ Drama ‧ 5 seasons"));
    const expected = {title: "The Bear", type: "tv", year: 2022, seasons: 5};
    for (const query of ["the bear", "the bear series", "bear series", "BEAR TV SHOW",
        "bear (2022)", "bear tv series 2022", "bear 2022 series"]) {
        assert.deepEqual(detectMedia(query, panel), expected, query);
    }
    assert.equal(detect("dark knight film", "The Dark Knight", "2008 · Action · 2h 32m").title,
        "The Dark Knight");
    assert.equal(detect("100 series", "The 100", "2014 · Drama · 7 seasons").title, "The 100");
});

test("T-003 · DET-02 · Omission still requires every other word and compatible qualifiers", () => {
    for (const q of ["bear", "bears series", "bea series", "bear cub series", "bear facts",
        "bear movie", "bear 2023", "bear 2022 movie", "bear series 2021", "bear series cast"]) {
        assert.equal(detect(q, "The Bear", "2022 · Drama · 5 seasons"), null, q);
    }
    assert.equal(detect("bear series", "The Bear", "2022 · Drama · 2h"), null);
    assert.equal(detect("bear series", "The Bear", "2022 · Drama"), null);
    assert.equal(detect("knight movie", "The Dark Knight", film), null);
    assert.equal(detect("bear series", "Theodore Bear", show), null);
    assert.equal(detect("bear series", "Bear", "2022 · Drama · 5 seasons").title, "Bear");
});

test("T-004 certification spacing and rating digits stay out of the year", () => {
    for (const prefix of ["CBFC U/A ", "CBFC: U/A ", "CBFC: U/A", "UA 13+ ", "PG-13 ", ""]) {
        assert.deepEqual(detect("oppenheimer", "Oppenheimer", prefix + "2023 · Thriller · 3 hours"),
            { title: "Oppenheimer", year: 2023, type: "movie", duration: "3 hours" });
    }
});

test("T-005 whole runtime fields accept short, long and minute-only forms", () => {
    for (const runtime of ["2h 49m", "3 hours", "1 hr 5 mins", "90 min", "120 minutes", "2h05m", "1h"]) {
        assert.deepEqual(detect("demo", "Demo", "2020 · Comedy · " + runtime),
            { title: "Demo", year: 2020, type: "movie", duration: runtime });
    }
    assert.equal(detect("demo", "Demo", "2020 · 1 season").seasons, 1);
    assert.equal(detect("demo", "Demo", "2020 · limited series · 1 Season").seasons, 1);
});

test("T-007 a bare runtime needs a film label or certification, a season count can stand alone", () => {
    assert.equal(detect("demo", "Demo", "2026 · 3 hours"), null);
    assert.equal(detect("demo", "Demo", "CBFC: U/A 2026 · 3 hours").type, "movie");
    assert.equal(detect("demo", "Demo", "2026 · Film · 3 hours").type, "movie");
    assert.equal(detect("demo", "Demo", "2026 · 3 seasons").type, "tv");
});

test("T-004 · Whitespace, formatting marks, bullets and title punctuation preserve display text", () => {
    assert.deepEqual(detect("spider man", " Spider-Man ", "2002\u200e • Action / Adventure • 2h\u00a0 1m"),
        { title: "Spider-Man", year: 2002, type: "movie", duration: "2h 1m" });
    assert.equal(detect("1917 movie 2019", "1917", "2019 · War · 1h 59m").title, "1917");
    assert.equal(detect("दिल 1990", "दिल", "1990 · Romance · 2h 52m").title, "दिल");
});

test("T-006 unrelated searches and incomplete page states yield null", () => {
    assert.equal(detect("virat kohli", "Virat Kohli", "Indian cricketer"), null);
    assert.equal(detect("python programming"), null);
    for (const q of ["", "   ", "inter", "python programming", "interstellar travel"]) {
        assert.equal(detect(q, "Interstellar", film), null, q);
    }
    for (const [name, text] of [["Interstellar", null], [null, film], ["  ", film], ["Interstellar", ""]]) {
        assert.equal(detect("interstellar", name, text), null);
    }
});

test("T-007 conflicting query years, types and partial titles cannot reuse a panel", () => {
    for (const q of ["interstellar 2024", "interstellar tv", "interstellar movie 2024"]) {
        assert.equal(detect(q, "Interstellar", film), null);
    }
    assert.equal(detect("breaking bad movie", "Breaking Bad", show), null);
    assert.equal(detect("dark knight", "Dark", "2017 · Thriller · 3 seasons"), null);
    assert.equal(detect("itinerary", "It", "2017 · Horror · 2h 15m"), null);
});

test("T-007/T-052 reject malformed, conflicting, reordered and non-media details", () => {
    for (const row of [
        "Drama · 2014 · 2h", "2014 · Drama", "2014 · · 3h", "Thriller · 3 hours",
        "2014 · 2018 · 2h", "2014 · Drama · 2h · 3 seasons", "2014 · 2h · 3 seasons",
        "2024 · TV series · 43m", "2018 · Movie · 2 seasons", "2008 · Drama · 0 seasons",
        "2008 · Drama · -1 season", "2008 · Drama · 1.5 seasons",
        "2008 · Drama · 9007199254740993 seasons", "2020 · Drama · 1h 61m",
        "2020 · Drama · 0h", "2020 · Drama · 0m", "2020 · Drama · 2 hours ago",
        "2020 · Drama · 20m 30s", "2020 · Drama · 1h and 1 season",
        "2008 · Drama · 2 episodes", "2025 · Song · 3m", "2025 · Album · 45 minutes",
        "2026 · Workshop · 3 hours", "2024 · Podcast · 45m", "2022 · Book · 8h",
        "20143 · Drama · 2h", "2014-2017 · Drama · 4 seasons", "2023 · Drama · 2h from trailer"
    ]) assert.equal(detect("demo", "Demo", row), null, row);
});

test("T-007 multiple matching or conflicting fields never pick the first one", () => {
    const fixture = panelFixture("Interstellar", film);
    const other = panelFixture("Dark", "2017 · Thriller · 3 seasons");
    fixture.fields.push(other.heading);
    assert.equal(readPanel(fixture), null);
    fixture.fields.push(other.details);
    assert.equal(readPanel(fixture), null);
    other.header.attributes.hidden = "";
    assert.deepEqual(readPanel(fixture), { title: "Interstellar", subtitle: film });
    delete other.header.attributes.hidden;
    other.header.attributes["aria-hidden"] = "true";
    assert.deepEqual(readPanel(fixture), { title: "Interstellar", subtitle: film });
    fixture.fields.push(panelFixture("Interstellar", film).details);
    assert.equal(readPanel(fixture), null);
});

test("T-052 support siblings and a heading wrapper, never merge independent cards", () => {
    const fixture = panelFixture("Interstellar", film);
    assert.equal(readPanel(fixture).title, "Interstellar");
    fixture.heading.parentElement = fixture.header;
    assert.equal(readPanel(fixture).title, "Interstellar");
    fixture.details.parentElement = node(fixture.header);
    assert.equal(readPanel(fixture).title, "Interstellar");
    fixture.details.parentElement = node(fixture.header, {}, "article");
    assert.equal(readPanel(fixture), null);
    fixture.details.parentElement = node(fixture.header.parentElement);
    assert.equal(readPanel(fixture), null);
    fixture.heading.parentElement = fixture.details.parentElement = fixture.header.parentElement;
    assert.equal(readPanel(fixture), null);
});

test("T-052 missing or renamed selectors produce no candidate", () => {
    const fixture = panelFixture("Interstellar", film);
    fixture.heading.attributes["data-attrid"] = "unknown";
    assert.equal(readPanel(fixture), null);
    fixture.heading.attributes["data-attrid"] = "title";
    fixture.details.attributes.hidden = "";
    assert.equal(readPanel(fixture), null);
});

test("T-015 only the reserved phrase ignores case and surrounding spaces", () => {
    assert.ok(isWatchlistQuery("  My WATCHLIST  "));
    assert.equal(detect("my watchlist", "My Watchlist", film), null);
    for (const q of ["my watchlist ideas", "my  watchlist", "watchlist", "my watchlist!"]) {
        assert.equal(isWatchlistQuery(q), false);
    }
});

test("T-014 · NAV-01 a prior title can return, but a half-updated pair is suppressed", () => {
    const old = { title: "Interstellar", subtitle: film };
    assert.equal(detectMedia("python", old, old), null);
    assert.deepEqual(detectMedia("interstellar", old, old), movie);
    assert.equal(detectMedia("dark", { ...old, title: "Dark" }, old), null);
    assert.equal(detectMedia("dark", { ...old, subtitle: show }, old), null);
    assert.equal(detectMedia("dark", { title: "Dark", subtitle: "2017 · Thriller · 3 seasons" }, old).type, "tv");
});
