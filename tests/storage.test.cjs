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
    let listener;
    const runtime = {
        id:"test-extension",
        onMessage:{addListener(fn){listener=fn;}},
        sendMessage(message) {
            return new Promise((resolve,reject)=>{
                const url = message.action === "IS_SAVED"
                    ? "https://www.google.com/search?q=breaking+bad"
                    : "chrome-extension://test-extension/dashboard.html";
                const handled = listener(structuredClone(message), {id:runtime.id, url, frameId:0},
                    response => resolve(structuredClone(response)));
                if (handled !== true) reject(new Error("No receiver"));
            });
        }
    };
    function restart() {
        const worker = vm.createContext({URL,chrome:{storage:{local,onChanged:{addListener(){},removeListener(){}}},runtime}, console:{warn(){}}});
        worker.importScripts = (...files) => {
            for (const file of files) vm.runInContext(load(path.posix.join("background", file)),worker);
        };
        vm.runInContext(load("tests/plain-worker.js"),worker);
    }
    restart();
    const env = vm.createContext({ chrome:{runtime}, console:{warn(){}} });
    vm.runInContext(load("domain/media.js"), env);
    vm.runInContext(load("storage.js"), env);
    return { db, env, local, runtime, restart };
}
test("T-033 · legacy read and same-status assignment never write back", async () => {
    const {env,db} = setup({[key]:old, preference:true});
    const [item] = await env.getWatchlist();
    assert.equal(item.watchedAt,null);
    assert.equal(item.schemaVersion,1);
    await env.updateMediaStatus(old.id,"watched");
    assert.deepEqual(db,{[key]:old,preference:true});
});
test("T-011 · case and spacing duplicates keep the original record", async () => {
    const {env,db} = setup({[key]:old});
    assert.equal(await env.saveMedia({...old,title:" BREAKING   Bad "}), false);
    assert.deepEqual(db,{[key]:old});
});
test("T-022 T-024 · new record, completed, repeated completion and reset", async () => {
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
test("T-033 · legacy edits preserve custom fields and unrelated keys", async () => {
    const {env,db}=setup({[key]:{...old,note:"keep"},settings:42});
    await env.updateMediaStatus(old.id,"watching");
    assert.equal(db[key].schemaVersion,1);
    assert.equal(db[key].note,"keep");
    assert.equal(db.settings,42);
});
test("T-035 · unknown versions and corrupt rows do not hide valid titles or get replaced", async () => {
    const input = {[key]:{...old,schemaVersion:2},"media:broken":null};
    const {env,db}=setup(input);
    await assert.rejects(env.saveMedia(old));
    await assert.rejects(env.removeMedia(old.id));
    await assert.rejects(env.updateMediaStatus(old.id,"watching"));
    assert.deepEqual(db,input);
    await env.saveMedia({title:"Interstellar",type:"movie",year:2014});
    assert.equal((await env.getWatchlist()).length,1);
});
test("T-035 · invalid status, unavailable write and deleted title fail safely", async () => {
    const {env,local,db}=setup({[key]:old});
    await assert.rejects(env.updateMediaStatus(old.id,"invalid"));
    local.set=async()=>{throw new Error("quota")};
    await assert.rejects(env.updateMediaStatus(old.id,"watching"),/quota/);
    assert.deepEqual(db[key],old);
    await env.removeMedia(old.id);
    await assert.rejects(env.updateMediaStatus(old.id,"watched"));
    assert.deepEqual(db,{});
});
test("T-046 · all entry points load the model before storage", () => {
    const manifest=JSON.parse(load("manifest.json"));
    const injected=manifest.content_scripts[0].js;
    for (const file of injected) assert.ok(load(file).length);
    assert.deepEqual(injected.slice(0,2),["domain/media.js","storage.js"]);
    for(const page of ["popup.html","dashboard.html"]) {
        const scripts=Array.from(load(page).matchAll(/script src="([^"]+)"/g),m=>m[1]);
        assert.deepEqual(scripts, ["domain/media.js", "storage.js", "domain/collection.js", "ui/controls.js",
            ...(page === "dashboard.html" ? ["ui/flipboard.js"] : []), "pages.js", "ui/access.js"]);
        for (const file of scripts) assert.ok(load(file).length);
    }
});

test("T-040 · two simultaneous adds commit only once", async () => {
    const {env,db,local}=setup();
    let writes=0;
    const original=local.set;
    local.set=async data=>{writes++;await original(data)};
    const results=await Promise.all([env.saveMedia(old), env.saveMedia({...old,title:" BREAKING BAD "})]);
    assert.deepEqual(results,[true,false]);
    assert.equal(writes,1);
    assert.equal(Object.keys(db).length,1);
});
test("T-025 · update then remove cannot resurrect a deleted title", async () => {
    const {env,db,local}=setup({[key]:old});
    let release, started;
    const blocked=new Promise(r=>release=r);
    const ready=new Promise(r=>started=r);
    const original=local.set;
    local.set=async data=>{started();await blocked;await original(data)};
    const update=env.updateMediaStatus(old.id,"watching");
    await ready;
    const remove=env.removeMedia(old.id);
    release();
    await Promise.all([update,remove]);
    assert.deepEqual(db,{});
});
test("T-025 · remove then stale status update rejects without recreating entry", async () => {
    const {env,db}=setup({[key]:old});
    const results=await Promise.allSettled([env.removeMedia(old.id),env.updateMediaStatus(old.id,"watching")]);
    assert.equal(results[0].status,"fulfilled");
    assert.equal(results[1].status,"rejected");
    assert.deepEqual(db,{});
});
test("T-019 · status changes use latest record in FIFO order", async () => {
    const {env,db}=setup({[key]:old});
    await Promise.all([env.updateMediaStatus(old.id,"watching"),env.updateMediaStatus(old.id,"watched")]);
    assert.equal(db[key].status,"watched");
    assert.notEqual(db[key].watchedAt,null);
    assert.equal(db[key].dateAdded,old.dateAdded);
});
test("T-035 · read errors and unknown messages don't stop future requests", async () => {
    const {env,local}=setup({[key]:old});
    const original=local.get;
    local.get=async()=>{throw new Error("read failed")};
    await assert.rejects(env.getWatchlist(),/read failed/);
    local.get=original;
    await assert.rejects(env.requestWatchlist("BOGUS"),/Unknown/);
    assert.equal((await env.getWatchlist()).length,1);
});
test("T-032 · worker reactivation reads persistent state, not cached global state", async () => {
    const {env,restart,db}=setup();
    await env.saveMedia(old);
    const snapshot=structuredClone(db);
    restart();
    assert.equal(await env.isMediaSaved(old),true);
    assert.deepEqual(db,snapshot);
});
test("T-048 · service works with an in-memory repository without Chrome", async ()=>{
    const Service=require("../services/watchlist-service.js");
    const media=require("../domain/media.js");
    const records=new Map();
    const repository={
        get:async id=>records.get(id),list:async()=>Array.from(records,([id,record])=>({id,record})),
        save:async entry=>records.set(entry.id,entry),remove:async id=>records.delete(id)
    };
    const service=new Service(repository,media,{now:()=>"2026-12-21T00:00:00.000Z"});
    assert.equal(await service.add(old),true);
    assert.equal(await service.add(old),false);
    await service.updateStatus(old.id,"watched");
    assert.equal((await service.list())[0].watchedAt,"2026-12-21T00:00:00.000Z");
    await service.remove(old.id);
    assert.deepEqual(await service.list(),[]);
});

test("T-030 · Undo after a worker restart restores even an unversioned row exactly once", async () => {
    const original = { ...old, note: "Preserve this field too" };
    const { env, db, restart } = setup({ [key]: original, unrelated: 42 });
    const removed = await env.removeMedia(old.id);
    assert.deepEqual(removed, original);
    assert.equal(await env.removeMedia(old.id), null);
    restart();
    assert.deepEqual(await Promise.all([env.restoreMedia(removed), env.restoreMedia(removed)]), [true, false]);
    assert.deepEqual(db, { [key]: original, unrelated: 42 });
});

test("T-030 · Remove returns the latest queued change and retry restores its dates", async () => {
    const { env, local, db } = setup({ [key]: old });
    const [, removed] = await Promise.all([env.updateMediaStatus(old.id, "watching"), env.removeMedia(old.id)]);
    assert.equal(removed.status, "watching");
    assert.equal(removed.dateAdded, old.dateAdded);
    assert.notEqual(removed.updatedAt, old.updatedAt);
    const set = local.set;
    local.set = async () => { throw new Error("No space"); };
    await assert.rejects(env.restoreMedia(removed), { code:"QUOTA" });
    assert.deepEqual(db, {});
    local.set = set;
    assert.equal(await env.restoreMedia(removed), true);
    assert.deepEqual(db[key], removed);
});

test("T-030 · Malformed restore input is rejected and occupied keys cannot be overwritten", async () => {
    const { env, db } = setup();
    await assert.rejects(env.restoreMedia({ ...old, id:"unrelated" }), { code:"INVALID" });
    await assert.rejects(env.restoreMedia({ ...old, schemaVersion: 2 }), { code:"INVALID" });
    assert.deepEqual(db, {});
    db[key] = { unreadable:true };
    assert.equal(await env.restoreMedia(old), false);
    assert.deepEqual(db[key], { unreadable:true });
});
