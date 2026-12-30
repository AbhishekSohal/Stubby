// Independent checks for the beta boundary. The historical report stays read-only.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file));
const json = file => JSON.parse(read(file));
const manifest = json("manifest.json");
const {runtime} = json("release/evidence/build.json");
const prior = json("docs/regression/run/report.json").runtime;
const sha = file => createHash("sha256").update(read(file)).digest("hex");

test("Beta · Chrome sees the selected name, new version and packaged icons", () => {
    assert.equal(manifest.name,"Stubby");
    assert.equal(manifest.version,"0.4.2");
    assert.match(manifest.action.default_title,/^Stubby\b/);
    assert.equal(manifest.action.default_popup,"popup.html");
    assert.match(manifest.description,/my watchlist/);
    assert(manifest.description.length <= 132);
    assert.deepEqual(Object.keys(manifest.icons),["16","32","48","128"]);
    assert.deepEqual(Object.keys(manifest.action.default_icon),["16","32","48"]);
    for (const [key,file] of Object.entries(manifest.icons)) {
        const png=read(file);
        assert.equal(png.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
        assert.equal(png.readUInt32BE(16),Number(key));
        assert.equal(png.readUInt32BE(20),Number(key));
        if (key !== "128") assert.equal(manifest.action.default_icon[key],file);
    }
});

test("Beta · Only three UI scripts changed between the first candidate and the sync build", () => {
    const first = json("release/evidence/before-pr1.json").runtime;
    const revised = ["manifest.json","dashboard.html","popup.html","pages.css"];
    for(const [name,hash] of Object.entries(prior)) {
        if (!revised.includes(name)) assert.equal(first[name],hash,name);
    }
    const expected = [...Object.keys(prior),"privacy.html","privacy.css",...Object.values(manifest.icons)];
    assert.deepEqual(Object.keys(first).sort(), expected.sort());
    const sync = json("release/evidence/before-editions.json").runtime;
    assert.deepEqual(Object.keys(sync).sort(), expected.sort());
    const changes = expected.filter(name => sync[name] !== first[name]).sort();
    assert.deepEqual(changes, ["google/watchlist-view.js", "pages.js", "ui/controls.js"]);
});

test("Beta · The edition fix changes only the Google route, detector and action", () => {
    const sync = json("release/evidence/before-editions.json").runtime;
    assert.deepEqual(sync, json("release/evidence/sync/report.json").runtime);
    const editions = json("release/evidence/before-ui.json").runtime;
    assert.deepEqual(editions, json("release/evidence/editions/report.json").runtime);
    assert.deepEqual(Object.keys(editions).sort(), Object.keys(sync).sort());
    const changes = Object.keys(sync).filter(name => editions[name] !== sync[name]).sort();
    assert.deepEqual(changes, ["content.js", "google/media-detector.js", "google/watchlist-button.js"]);
});

test("Beta · UI refinements preserve the worker, storage, detector, domain, manifest and assets", () => {
    const editions = json("release/evidence/before-ui.json").runtime;
    const ui = json("release/evidence/before-panels.json").runtime;
    assert.deepEqual(ui, json("release/evidence/ui/report.json").runtime);
    assert.deepEqual(Object.keys(ui).sort(), Object.keys(editions).sort());
    const changes = Object.keys(editions).filter(name => ui[name] !== editions[name]).sort();
    assert.deepEqual(changes, ["content.js", "dashboard.html", "google/watchlist-button.js",
        "google/watchlist-view.js", "pages.css", "pages.js", "popup.html", "ui/controls.js", "ui/flipboard.js"]);
});

test("Beta · Panel handling changes only the Google route, detector and action", () => {
    const ui = json("release/evidence/before-panels.json").runtime;
    const runtime = json("release/evidence/before-vault.json").runtime;
    assert.deepEqual(Object.keys(runtime).sort(), Object.keys(ui).sort());
    const changes = Object.keys(ui).filter(name => runtime[name] !== ui[name]).sort();
    assert.deepEqual(changes, ["content.js", "google/media-detector.js", "google/watchlist-button.js"]);
});

test("V1.13 · Fingerprints cover the local candidate and both access scripts", () => {
    for (const name of ["background/vault.js","background/commands.js","google/access.js","ui/access.js"]) assert(Object.hasOwn(runtime,name));
    for (const [file,hash] of Object.entries(runtime)) assert.equal(sha(file),hash,file);
    assert(!manifest.options_page && !manifest.options_ui && !manifest.key);
});

test("Beta · Both notices lead to the local script-free policy and all page assets ship", () => {
    for (const file of ["popup.html","dashboard.html","privacy.html"]) {
        const html=read(file).toString();
        assert.match(html,/<title>[^<]*Stubby/);
        for(const [,name] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
            assert(Object.hasOwn(runtime,name),file+" links to "+name);
        }
        if(file === "privacy.html") {
            assert.doesNotMatch(html,/<(?:script|iframe|form|object)\b/i);
            assert.match(html,/local Chrome storage/);
            assert.match(html,/Limited Use/);
            assert.match(html,/AES-GCM/);
        } else {
            assert.match(html,/Google query and title panel/);
            assert.match(html,/scripts can read entries/);
            assert.match(html,/<a href="privacy.html" target="_blank" rel="noopener noreferrer">Privacy<\/a>/);
        }
    }
});

test("Beta · Test, tooling and promotional assets stay outside Chrome's runtime", () => {
    assert.equal(Object.keys(runtime).length,31);
    for (const file of Object.keys(runtime)) {
        assert.doesNotMatch(file,/^(release|tests|docs|tools|dist|\.git)\/|checks\.js|probe\.js|snapshot\.js|\.cjs$/);
    }
    for(const [w,h] of [[440,280],[1400,560]]) {
        const png=read("release/brand/promo-"+w+"x"+h+".png");
        assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[w,h]);
    }
});
