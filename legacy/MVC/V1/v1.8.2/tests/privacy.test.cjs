// The tests load production scripts against disposable in-memory records.
// No connection to an installed Chrome profile is possible from this harness.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { makeBrowser, flush } = require("./ui-harness.cjs");
const media = require("../domain/media.js");
const Service = require("../services/watchlist-service.js");
const read = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const manifest = JSON.parse(read("manifest.json"));
const movie = ["interstellar", "Interstellar", "2014 · Sci-fi/Adventure · 2h 49m"];
const valid = media.create({ title:"Interstellar", year:2014, type:"movie" }, "2020-01-01T00:00:00.000Z");
const key = "media:" + valid.id;
const bad = "media:tv:2017:dark";
const google = "https://www.google.com/search?q=";
const extension = "chrome-extension://test-extension/";
const sender = (url, props = {}) => ({id:"test-extension",url,frameId:0,...props});
const command = (action, extra = {}) => ({ channel:"watchlist",action,...extra });
const views = b => ["dashboard", "popup", "my watchlist"].map(name => b.open(name));
const warning = view => view.byClass("record-warning")[0] || view.get("record-warning");
const titles = v => v.body.all().filter(n => n.tag === "h3" || n.className === "media-title")
    .map(n=>n.textContent);
const messages = (b,action) => b.messages.filter(m=>m.action === action).length;

test("T-035 · Four unreadable shapes stay intact, only valid records enter all three views", async () => {
    const b = makeBrowser();
    Object.assign(b.db, { [key]:valid, [bad]:null, unrelated:{color:"orange"},
        "media:movie:2000:wrong-key":valid,
        "media:wrong":{...valid,status:"unknown"},
        "media:future":{...valid,schemaVersion:55} });
    const original = structuredClone(b.db);
    const pages = views(b);
    await flush();
    assert.equal(pages[1].get("total-count").textContent, "1 readable");
    for (const v of pages) {
        assert.deepEqual(titles(v),["Interstellar"]);
        assert.match(warning(v).textContent, /^4 saved entries/);
        assert.equal(warning(v).hidden,false);
        assert(!v.findText("Your watchlist is empty"));
    }
    assert.deepEqual(b.db,original);
    assert.deepEqual(b.logs,[]);
    const status = pages[0].byClass("status-select")[0];
    status.value = "watching";
    await status.change();
    await flush();
    assert.equal(b.db[key].status,"watching");
    assert.deepEqual({...b.db,[key]:original[key]},original);
    assert(pages.every(v=>v.byClass("status-select")[0].value==="watching"));
});

test("T-035 · All unreadable differs from empty in each surface, and a new read clears warnings", async () => {
    const b = makeBrowser();
    b.db[key] = { ...valid, schemaVersion:99 };
    const pages = views(b);
    await flush();
    assert.equal(pages[1].get("total-count").textContent, "—");
    for (const page of pages) {
        assert.equal(page.byClass("empty").length,page.get("page-title") ? 1 : 0);
        assert(page.findText("No readable titles"));
        assert(!page.findText("Your watchlist is empty"));
        assert.match(warning(page).textContent,/^1 saved entry/);
        assert(page.findText("Check again"));
    }
    assert.equal(b.db[key].schemaVersion,99);
    // Supply a healthy fixture. The extension must never erase the original itself.
    await b.chrome.storage.local.set({[key]:valid});
    await flush();
    assert.equal(pages[1].get("total-count").textContent, "1 title");
    for (const page of pages) {
        assert(warning(page).hidden);
        assert.deepEqual(titles(page),["Interstellar"]);
    }
});

test("T-035 · Conflicting unreadable records resist an add and checks retry without saving", async () => {
    const b = makeBrowser();
    b.db[key] = null;
    const result = b.open(...movie);
    const dash = b.open("dashboard");
    await flush();
    assert.equal(result.button().textContent,"Unreadable entry · Recheck");
    await result.button().click();
    assert.equal(messages(b,"ADD"),0);
    dash.get("add-title").click();
    dash.get("manual-title").value = "Interstellar";
    dash.get("manual-year").value = "2014";
    await dash.get("manual").submit();
    assert.match(dash.get("form-error").textContent,/unreadable/);
    assert.equal(dash.get("manual-title").value,valid.title);
    assert.deepEqual(b.db,{[key]:null});
    assert.equal(messages(b,"ADD"),1);
});

test("T-035 · A programming error fails the read instead of being counted as corruption", async () => {
    const repo = { list:async()=>[{id:valid.id,record:valid}] };
    const broken = {read(){throw new Error("unexpected failure");}};
    await assert.rejects(new Service(repo,broken).listWithDiagnostics(),/unexpected failure/);
});

test("T-035 · First read rejection never claims empty, retry works in all three views", async () => {
    const b = makeBrowser();
    const store = b.chrome.storage.local, get = store.get;
    b.db[key] = valid;
    store.get = async () => { throw new Error("Private storage detail"); };
    const pages = views(b);
    await flush();
    for (const page of pages) {
        assert(page.findText("Watchlist unavailable"));
        assert(!page.findText("Your watchlist is empty"));
        assert(warning(page).hidden);
    }
    store.get = get;
    for (const page of pages) {
        await page.findText("Retry").click();
        assert.deepEqual(titles(page),["Interstellar"]);
    }
    assert.deepEqual(b.db,{[key]:valid});
});

test("T-035 · A bad response cannot replace the last good snapshot or lose its warning", async () => {
    const b = makeBrowser();
    b.db[key] = valid;
    b.db[bad] = null;
    const [dash, popup, embedded] = views(b);
    await flush();
    const send = b.chrome.runtime.sendMessage;
    b.chrome.runtime.sendMessage = async () => ({ok:true, result:{entries:[null], skipped:0}});
    await b.chrome.storage.local.set({ [key]:valid });
    await flush();
    for (const v of [dash, popup, embedded]) {
        assert.deepEqual(titles(v),["Interstellar"]);
        assert(!warning(v).hidden);
        assert(v.findText("Retry"));
    }
    assert(!dash.get("read-error").hidden);
    b.chrome.runtime.sendMessage = send;
    await dash.get("retry").click();
    assert(dash.get("read-error").hidden);
});

test("T-035 · Failed dashboard delete leaves progress and no Undo. Retry targets only one record", async () => {
    const b = makeBrowser();
    b.db[key] = valid;
    b.db[bad] = {bad:true};
    const dash = b.open("dashboard");
    await flush();
    const store = b.chrome.storage.local, remove = store.remove;
    const confirm = async () => {
        dash.byClass("remove-button")[0].click();
        await dash.byClass("confirm-remove")[0].click();
        await flush();
    };
    store.remove = async () => { throw new Error("remove failed"); };
    await confirm();
    assert.deepEqual(b.db,{[key]:valid,[bad]:{bad:true}});
    assert(dash.byClass("undo-bar")[0].hidden);
    assert(!dash.get("message").hidden);
    store.remove = remove;
    await confirm();
    assert.deepEqual(b.db,{[bad]:{bad:true}});
    assert(!dash.byClass("undo-bar")[0].hidden);
    assert(dash.findText("No readable titles"));
    await dash.findText("Undo").click();
    await flush();
    assert.deepEqual(b.db,{[key]:valid,[bad]:{bad:true}});
});

test("T-035 · Quota error keeps form fields, allows retry and leaves other records intact", async () => {
    const b = makeBrowser();
    b.db[key] = valid;
    const dash = b.open("dashboard");
    await flush();
    const store = b.chrome.storage.local, set = store.set;
    dash.get("add-title").click();
    dash.get("manual-title").value = "Dark";
    dash.get("manual-type").value = "tv";
    dash.get("manual-year").value = "2017";
    store.set = async () => { throw new Error("QUOTA_BYTES exceeded"); };
    await dash.get("manual").submit();
    assert.match(dash.get("form-error").textContent,/Storage is full/);
    assert.equal(dash.get("manual-title").value,"Dark");
    assert(!dash.get("save-title").disabled);
    assert.deepEqual(b.db,{[key]:valid});
    store.set = set;
    await dash.get("manual").submit();
    await flush();
    assert.equal(b.db[bad].title,"Dark");
    assert.deepEqual(b.db[key],valid);
});

test("T-035 · A lost reply after a committed save triggers a read before any other save", async () => {
    const b = makeBrowser();
    const page = b.open(...movie);
    await flush();
    const send = b.chrome.runtime.sendMessage;
    b.chrome.runtime.sendMessage = async (message, caller) => {
        const response = await send(message,caller);
        if (message.action === "ADD") throw new Error("connection closed");
        return response;
    };
    await page.button().click();
    await flush();
    // A storage event can trigger a confirmed re-read during the save.
    if (page.button().textContent !== "Added to Watchlist") {
        assert.equal(page.button().textContent,"Check status · Retry");
        await page.button().click();
    }
    assert.equal(messages(b,"ADD"),1);
    assert(messages(b,"IS_SAVED")>=2);
    assert.equal(page.button().textContent,"Added to Watchlist");
    assert.equal(Object.keys(b.db).length,1);
});

test("T-035 · An invalid success envelope cannot show Added when no write took place",async()=>{
    const b = makeBrowser();
    const page = b.open(...movie);
    await flush();
    const send = b.chrome.runtime.sendMessage;
    b.chrome.runtime.sendMessage = async () => ({ok:true});
    await page.button().click();
    assert.equal(page.button().textContent,"Check status · Retry");
    assert.deepEqual(b.db,{});
    b.chrome.runtime.sendMessage = send;
    await page.button().click();
    assert.equal(page.button().textContent,"Add to Watchlist");
    assert.equal(messages(b,"ADD"),0);
});

test("T-042 · Markup-like titles stay text in rows, flipboard, filter results and removal notice", async () => {
    const b = makeBrowser();
    const title = '<b>Film & TV</b> "Special Edition"';
    const [dash, popup, googlePage] = views(b);
    await flush();
    dash.get("add-title").click();
    dash.get("manual-title").value = title;
    dash.get("manual-year").value = "2025";
    await dash.get("manual").submit();
    await flush();
    for (const v of [dash,popup,googlePage]) {
        assert.deepEqual(titles(v),[title]);
        assert.equal(v.body.all().filter(e=>e.tag==="b").length,0);
        assert(v.byClass("status-select")[0].getAttribute("aria-label").includes(title));
    }
    assert.equal(dash.get("board-title").textContent,title);
    dash.get("search-titles").value="<b>";
    dash.get("search-titles").input();
    assert.deepEqual(titles(dash),[title]);
    await googlePage.findText("Remove").click();
    await googlePage.findText("Remove now").click();
    await flush();
    assert(googlePage.findText("Removed " + title + "."));
    assert(!googlePage.body.all().some(el=>el.tag==="b"));
});

test("T-043 · Unrelated queries leave no app messages, storage writes, listeners, logs or requests", async () => {
    const b = makeBrowser();
    b.db[key] = valid;
    const phrase = "unrelated test phrase 18";
    const unrelated = b.open(phrase);
    const person = b.open("virat kohli","Virat Kohli","Indian cricketer");
    const near = b.open("my watchlist ideas");
    await flush();
    assert.equal(b.listeners(),0);
    assert.deepEqual(b.messages,[]);
    assert.deepEqual(b.logs,[]);
    assert.deepEqual(b.requests,[]);
    assert.deepEqual(b.db,{[key]:valid});
    for (const page of [unrelated,person,near]) {
        assert.equal(page.buttonCount(),0);
        assert(!page.get("watchlist-container"));
        assert(page.native.isConnected);
    }
    unrelated.navigate("my watchlist");
    await flush();
    assert.equal(b.listeners(),1);
    unrelated.navigate(phrase);
    await flush();
    assert.equal(b.listeners(),0);
    assert(!JSON.stringify([b.db,b.logs,b.messages,b.requests]).includes(phrase));
});

test("T-043 · A read sends a media candidate and a confirmed add stores only the media data", async () => {
    const b = makeBrowser();
    const page = b.open("interstellar film 2014",movie[1],movie[2]);
    await flush();
    assert.equal(b.listeners(),1);
    assert.deepEqual(b.db,{});
    assert.equal(messages(b,"IS_SAVED"),1);
    await page.button().click();
    await flush();
    assert.equal(b.db[key].title,"Interstellar");
    assert(!JSON.stringify([b.db,b.messages,b.logs,b.requests]).includes("interstellar film 2014"));
    assert.deepEqual(b.requests,[]);
    assert.deepEqual(b.logs,[]);
    page.navigate("something unrelated");
    assert.equal(b.listeners(),0);
});

test("T-043 · No raw storage or messaging errors in the worker reply, logs or interface", async () => {
    const b = makeBrowser();
    const privateText = "private diagnostic sample";
    b.chrome.storage.local.get = async () => {throw new Error(privateText);};
    const response = await b.chrome.runtime.sendMessage(command("LIST"),sender(extension+"dashboard.html"));
    assert.deepEqual(response,{ok:false,code:"READ_FAILED"});
    const dash = b.open("dashboard");
    await flush();
    b.chrome.runtime.sendMessage = async () => {throw new Error(privateText);};
    await dash.get("retry").click();
    assert(!dash.body.all().some(n=>n.textContent?.includes(privateText)));
    assert.deepEqual(b.logs,[]);
    assert(!dash.get("read-error").hidden);
});

test("T-044 · Manifest allows only storage and the original top-frame HTTPS Search match", async () => {
    assert.equal(manifest.manifest_version,3);
    assert.deepEqual(manifest.permissions,["storage"]);
    assert.equal(manifest.content_scripts.length,1);
    const [script] = manifest.content_scripts;
    assert.deepEqual(script.matches,["https://www.google.com/search*"]);
    assert(!script.all_frames && !script.match_about_blank && !script.match_origin_as_fallback);
    for (const name of ["host_permissions","optional_permissions","optional_host_permissions",
        "externally_connectable","web_accessible_resources"]) assert(!Object.hasOwn(manifest,name));
    const b = makeBrowser();
    const similarPath = b.open(...movie,{pathname:"/searching"});
    await flush();
    assert.equal(similarPath.buttonCount(),0);
    assert.deepEqual(b.messages,[]);
    assert.equal(b.listeners(),0);
});

test("T-042, T-043, T-044 · Local files only, restrictive extension policy and no HTML or code evaluation sinks", () => {
    const csp = manifest.content_security_policy.extension_pages;
    for (const directive of ["default-src 'self'","script-src 'self'","object-src 'none'","connect-src 'none'","form-action 'none'"]) {
        assert(csp.split("; ").includes(directive));
    }
    assert(!/unsafe-|https?:|\*/.test(csp));
    const dirs = [".","background","domain","google","repositories","services","ui"];
    const files = dirs.flatMap(d=>fs.readdirSync(path.join(__dirname,"..",d))
        .filter(name=>/\.(?:js|html|css)$/.test(name)).map(name=>path.join(d,name)));
    for (const file of files) {
        const code = read(file);
        assert.doesNotMatch(code,/\b(?:innerHTML|outerHTML|insertAdjacentHTML|srcdoc|document\.write|eval|new Function)\b/,file);
        assert.doesNotMatch(code,/\b(?:fetch|WebSocket|XMLHttpRequest|sendBeacon|EventSource|importScripts\s*\(\s*["']https?:)\s*\(/,file);
        assert.doesNotMatch(code,/console\.(?:log|debug|info|table|error)\s*\(/,file);
        if (file.endsWith(".html")) {
            assert.doesNotMatch(code,/\bon\w+\s*=|<script(?! src=)|(?:src|href)=["'](?:https?:|\/\/)/i,file);
        }
    }
});

test("T-044 · Sender and action checks run before storage or tab creation", async () => {
    const b = makeBrowser();
    b.db[key] = valid;
    let reads = 0;
    const get = b.chrome.storage.local.get;
    b.chrome.storage.local.get = async k => { reads++; return get(k); };
    for (const source of [sender("https://example.com/search?q=my+watchlist"),
        sender("http://www.google.com/search?q=my+watchlist"),sender(google+"interstellar"),
        sender(google+"my+watchlist",{frameId:3}),sender(google+"my+watchlist",{origin:"null"}),
        sender("https://www.google.com/searching?q=my+watchlist"),sender("bad url"),sender(extension+"random.html")]) {
        const result = await b.chrome.runtime.sendMessage(command("LIST"),source);
        assert.deepEqual(result,{ok:false,code:"FORBIDDEN"});
    }
    const listPage = sender(google+"my+watchlist");
    const call = (action, payload, source = listPage) =>
        b.chrome.runtime.sendMessage(command(action,payload),source);
    assert.equal((await call("OPEN_DASHBOARD",{url:"unused"})).code,"INVALID");
    assert.equal((await call("REMOVE",{id:valid.id},sender(extension+"popup.html"))).code,"FORBIDDEN");
    assert.equal((await call("REMOVE",{id:42})).code,"INVALID");
    assert.equal((await call("ADD",{media:valid})).code,"FORBIDDEN");
    assert.equal((await call("UPDATE_STATUS",{id:valid.id,status:"watched",url:"extra"})).code,"INVALID");
    assert.equal(reads,0);
    assert.deepEqual(b.db,{[key]:valid});
    assert.deepEqual(b.tabs,[]);
    await call("OPEN_DASHBOARD",{});
    assert.deepEqual(b.tabs,["dashboard.html"]);
    assert.deepEqual((await call("LIST",{},sender(extension+"dashboard.html#add"))).result.entries,[valid]);
});

test("T-043 · Normal list replies omit unrelated legacy fields, edits preserve the original", async () => {
    const b = makeBrowser();
    b.db[key] = {...valid,note:"private legacy value"};
    const reply = await b.chrome.runtime.sendMessage(command("LIST"),sender(google+"my+watchlist"));
    assert.deepEqual(reply.result,{entries:[valid],skipped:0});
    await b.chrome.runtime.sendMessage(command("UPDATE_STATUS",{id:valid.id,status:"watching"}),
        sender(extension+"dashboard.html"));
    assert.equal(b.db[key].note,"private legacy value");
    assert.equal(b.db[key].status,"watching");
});

test("T-044 · Wrong extension ID and unrelated channel cannot use the internal listener", async () => {
    const b = makeBrowser();
    const url = extension + "dashboard.html";
    await assert.rejects(b.chrome.runtime.sendMessage(command("LIST"),sender(url,{id:"different"})),/No receiver/);
    await assert.rejects(b.chrome.runtime.sendMessage({...command("LIST"),channel:"other"},sender(url)),/No receiver/);
    const denied = await b.chrome.runtime.sendMessage(command("IS_SAVED",{media:valid}),sender(url));
    assert.equal(denied.code,"FORBIDDEN");
    assert.deepEqual(b.db,{});
});
