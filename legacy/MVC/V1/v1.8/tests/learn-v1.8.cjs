// A guided trace through the production worker and views. All records are
// temporary objects in Node. Nothing here opens or modifies Chrome.
const assert = require("node:assert/strict");
const { makeBrowser, flush } = require("./ui-harness.cjs");
const media = require("../domain/media.js");

async function run() {
    const b = makeBrowser();
    const store = b.chrome.storage.local;
    const good = media.create({ title:"Interstellar", type:"movie", year:2014 });
    const key = "media:" + good.id;
    const damaged = "media:tv:2008:breaking bad";

    console.log("1. A partial read");
    b.db[key] = good;
    b.db[damaged] = null;
    const page = b.open("dashboard");
    await flush();
    console.log("   Stored keys =", Object.keys(b.db).length);
    console.log("   Visible title =", page.byClass("media-title")[0].textContent);
    console.log("   Warning =", page.get("record-warning").textContent);
    assert.equal(b.db[damaged], null);
    assert.equal(page.byClass("media-title").length,1);

    console.log("\n2. Simulate a write rejection");
    const select = page.byClass("status-select")[0];
    const realSet = store.set;
    store.set = async () => { throw new Error("QUOTA_BYTES exceeded"); };
    select.value = "watched";
    await select.change();
    await flush();
    console.log("   Requested watched. Visible =", select.value, "Stored =", b.db[key].status);
    console.log("   Recovery =", page.get("message").textContent);
    assert.equal(select.value, "plan_to_watch");
    assert.equal(b.db[key].status,select.value);

    console.log("\n3. Restore the simulated storage adapter and retry");
    store.set = realSet;
    select.value = "watched";
    await select.change();
    await flush();
    console.log("   Visible =",select.value, "Stored =", b.db[key].status);
    console.log("   Request order =", b.messages.map(m=>m.action).join(" -> "));
    assert.equal(select.value,"watched");
    assert.equal(b.db[key].status,select.value);
    assert.equal(b.db[damaged], null);

    console.log("\n4. An unrelated Google search in a separate simulation");
    const other = makeBrowser();
    other.open("python programming");
    await flush();
    console.log("   Extension messages =",other.messages.length, "Saved keys =",Object.keys(other.db).length);
    console.log("   Extension logs =",other.logs.length, "Fetch requests =",other.requests.length);
    assert.deepEqual([other.messages,other.logs,other.requests,other.db],[[],[],[],{}]);
    console.log("\nAll checks passed. This demo only used disposable in-memory data.");
}
run().catch(error=>{ console.error(error); process.exitCode=1; });
