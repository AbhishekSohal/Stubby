const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const load = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const old = { id:"tv:2008:breaking bad", type:"tv", title:"Breaking Bad", year:2008,
    seasons:5, status:"watched", dateAdded:"2020-01-01T00:00:00.000Z", updatedAt:"2020-01-02T00:00:00.000Z" };
const key = "media:" + old.id;
function setup(initial = {}) {
    const db = structuredClone(initial);
    const local = {
        async get(k) {
            if (k === null) return structuredClone(db);
            return Object.hasOwn(db, k) ? { [k]: structuredClone(db[k]) } : {};
        },
        async set(patch) { Object.assign(db, structuredClone(patch)); },
        async remove(k) { delete db[k]; }
    };
    const env = vm.createContext({ chrome:{storage:{local}}, console:{warn(){}} });
    vm.runInContext(load("domain/media.js"), env);
    vm.runInContext(load("storage.js"), env);
    return { db, env, local };
}
test("legacy read and same-status assignment never write back", async () => {
    const {env,db} = setup({[key]:old, preference:true});
    const [item] = await env.getWatchlist();
    assert.equal(item.watchedAt,null);
    assert.equal(item.schemaVersion,1);
    await env.updateMediaStatus(old.id,"watched");
    assert.deepEqual(db,{[key]:old,preference:true});
});
test("case and spacing duplicates keep the original record", async () => {
    const {env,db} = setup({[key]:old});
    assert.equal(await env.saveMedia({...old,title:" BREAKING   Bad "}), false);
    assert.deepEqual(db,{[key]:old});
});
test("new record, completed, repeated completion and reset", async () => {
    const {env,db} = setup();
    assert.equal(await env.saveMedia(old),true);
    assert.equal(db[key].status,"plan_to_watch");
    await env.updateMediaStatus(old.id,"watched");
    const first=structuredClone(db[key]);
    assert.ok(first.watchedAt);
    await env.updateMediaStatus(old.id,"watched");
    assert.deepEqual(db[key],first);
    await env.updateMediaStatus(old.id,"watching");
    assert.equal(db[key].watchedAt,null);
    assert.equal(db[key].dateAdded,first.dateAdded);
});
test("legacy edits preserve custom fields and unrelated keys", async () => {
    const {env,db}=setup({[key]:{...old,note:"keep"},settings:42});
    await env.updateMediaStatus(old.id,"watching");
    assert.equal(db[key].schemaVersion,1);
    assert.equal(db[key].note,"keep");
    assert.equal(db.settings,42);
});
test("unknown versions and corrupt rows do not hide valid titles or get replaced", async () => {
    const input = {[key]:{...old,schemaVersion:2},"media:broken":null};
    const {env,db}=setup(input);
    await assert.rejects(env.saveMedia(old));
    await assert.rejects(env.removeMedia(old.id));
    await assert.rejects(env.updateMediaStatus(old.id,"watching"));
    assert.deepEqual(db,input);
    await env.saveMedia({title:"Interstellar",type:"movie",year:2014});
    assert.equal((await env.getWatchlist()).length,1);
});
test("invalid status, unavailable write and deleted title fail safely", async () => {
    const {env,local,db}=setup({[key]:old});
    await assert.rejects(env.updateMediaStatus(old.id,"invalid"));
    local.set=async()=>{throw new Error("quota")};
    await assert.rejects(env.updateMediaStatus(old.id,"watching"),/quota/);
    assert.deepEqual(db[key],old);
    await env.removeMedia(old.id);
    await assert.rejects(env.updateMediaStatus(old.id,"watched"));
    assert.deepEqual(db,{});
});
test("all entry points load the model before storage", () => {
    const manifest=JSON.parse(load("manifest.json"));
    const injected=manifest.content_scripts[0].js;
    for (const file of injected) assert.ok(load(file).length);
    assert.deepEqual(injected.slice(0,2),["domain/media.js","storage.js"]);
    for(const page of ["popup.html","dashboard.html"]) {
        const scripts=Array.from(load(page).matchAll(/script src="([^"]+)"/g),m=>m[1]);
        assert.deepEqual(scripts,["domain/media.js","storage.js","pages.js"]);
    }
});
