// Check the examples in the V1.13 documentation against the shipped code.
// The harness injects disposable in-memory data after authorization. Test the gate in vault.test.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { makeBrowser } = require("./ui-harness.cjs");
const { detectMedia } = require("../google/media-detector.js");
const Media = require("../domain/media.js");
const Repository = require("../repositories/chrome-watchlist-repository.js");
const Service = require("../services/watchlist-service.js");
const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const example = JSON.parse(read("docs/DATA-MODEL.md").match(/```json\s*([\s\S]*?)```/)[1]);
const panel = { title: "The Bear", subtitle: "2022 · Drama · 5 seasons" };
const media = detectMedia("bear series", panel);
const id = Media.identity(media);
const key = "media:" + id;

async function checkExample() {
    const b = makeBrowser();
    const repo = new Repository(b.chrome.storage.local);
    let clock = "2026-12-29T10:00:00.000Z";
    const service = new Service(repo, Media, { now: () => clock });
    assert.equal(await service.add(media), true);
    assert.deepEqual(b.db, example, "Documented key or value differs from the actual save");
    assert.equal(Media.identity(detectMedia("the bear", panel)), id);
    assert.equal(detectMedia("bear movie", panel), null);
    console.log("1. The two searches share one key — " + key);
    const at = minute => "2026-12-29T10:" + minute + ":00.000Z";
    clock = at("05");
    await service.updateStatus(id, "watching");
    clock = at("06");
    assert.equal(await service.add(media), false);
    assert.equal(b.db[key].updatedAt, at("05"));
    clock = at("30");
    await service.updateStatus(id, "watched");
    clock = at("35");
    await service.updateStatus(id, "watched");
    assert.equal(b.db[key].updatedAt, at("30"));
    assert.equal(b.db[key].watchedAt, at("30"));
    clock = at("40");
    await service.updateStatus(id, "plan_to_watch");
    const saved = await service.remove(id);
    assert.equal(await service.restore(saved), true);
    assert.deepEqual(b.db[key], { ...example[key], updatedAt: at("40") });
    console.log("   The saved fields, status timestamps and Undo match the example.");
}

const urls = [
    "https://www.google.com/search?q=bear+series",
    "https://www.google.com/search?q=my+watchlist",
    "chrome-extension://test-extension/popup.html",
    "chrome-extension://test-extension/dashboard.html"
];
const call = (b, view, action, data) => b.chrome.runtime.sendMessage(
    { channel: "watchlist", action, ...data },
    { id: b.chrome.runtime.id, url: urls[view], frameId: 0 }
);

async function checkCommands() {
    // The worker uses its actual clock. Give it a past record so that a
    // status edit stays valid even when the fixed example is in the future.
    const previous = Media.create(media, "2020-01-01T00:00:00.000Z");
    const requests = {
        IS_SAVED: { media }, ADD: { media }, LIST: {},
        UPDATE_STATUS: { id, status: "watching" }, REMOVE: { id },
        RESTORE: { record: previous }, OPEN_DASHBOARD: {}
    };
    const section = read("docs/LLD.md").split("## Worker message contract")[1].split("## What if")[0];
    const table = section.split(/\r?\n/).filter(row => row.startsWith("|"));
    assert.equal(table[0].trim(), "| Action | Extra fields | Title page | Embedded | Popup | Dashboard | Success value |");
    const lines = table.slice(2);
    const cells = lines.map(row => row.split("|").slice(1, -1).map(cell => cell.trim()));
    assert.deepEqual(cells.map(c => c[0]).sort(), Object.keys(requests).sort());
    for (const [action, fields, ...rest] of cells) {
        assert.equal(rest.length, 5);
        assert.equal(fields, Object.keys(requests[action]).join(", ") || "—", action);
        for (let view = 0; view < urls.length; view++) {
            const b = makeBrowser();
            if (action !== "RESTORE" && action !== "ADD") b.db[key] = structuredClone(previous);
            const reply = await call(b, view, action, requests[action]);
            const expected = rest[view];
            assert.ok(["yes", "no"].includes(expected));
            assert.equal(reply.ok, expected === "yes", action + " at " + urls[view]);
            if (!reply.ok) assert.equal(reply.code, "FORBIDDEN");
        }
    }
    console.log("2. All 28 documented command combinations match the post-consent policy.");
}

async function checkQueue() {
    const b = makeBrowser();
    // Start all three without waiting. The worker queues them in arrival order.
    const replies = await Promise.all([
        call(b, 0, "ADD", { media }),
        call(b, 3, "UPDATE_STATUS", { id, status: "watching" }),
        call(b, 0, "ADD", { media: detectMedia("the bear", panel) })
    ]);
    assert.deepEqual(replies, [true, null, false].map(result => ({ ok: true, result })));
    assert.deepEqual(Object.keys(b.db), [key]);
    assert.equal(b.db[key].status, "watching");
    console.log("3. Add, mark Watching, add again — one record remains Watching.");
}

function checkReferences() {
    const documents = ["README.md", "release/START-HERE.md", "release/SIGNOFF.md", "release/STORE.md", ...fs.readdirSync(path.join(root, "docs"))
        .filter(file => file.endsWith(".md")).map(file => "docs/" + file)];
    for (const doc of documents) {
        for (const [, target] of read(doc).matchAll(/\]\(([^)]+)\)/g)) {
            if (/^(https?:|#)/.test(target)) continue;
            const file = path.resolve(root, path.dirname(doc), target.split("#")[0]);
            assert.ok(fs.existsSync(file), "Missing link from " + doc + " to " + target);
        }
    }
    const { runtime } = JSON.parse(read("release/evidence/build.json"));
    for (const [name, hash] of Object.entries(runtime)) {
        const actual = createHash("sha256").update(fs.readFileSync(path.join(root, name))).digest("hex");
        assert.equal(actual, hash, name + " changed since V1.13. Review the build and its evidence.");
    }
    console.log("4. Local guide links resolve. All " + Object.keys(runtime).length + " recorded runtime files match V1.13.");
}

async function main() {
    await checkExample();
    await checkCommands();
    await checkQueue();
    checkReferences();
    console.log("PASS · Documentation examples in simulated Chrome. Installed checks are separate.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
