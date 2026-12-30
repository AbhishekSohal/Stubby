// Build a separate, offline, unpacked Chrome extension. Node 24, no packages.
// The regular extension never loads the lab scripts or seeds its storage.
const path = require("node:path"), fs = require("node:fs");
const { fixture, toStore } = require("./perf-fixtures.cjs");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root,file),"utf8");
function build(out) {
    fs.mkdirSync(out); // Refuse to overwrite any existing directory.
    const put = (name,text) => fs.writeFileSync(path.join(out,name),text);
    const copy = name => fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
    const manifest = JSON.parse(read("manifest.json"));
    const scripts = manifest.content_scripts[0].js;
    delete manifest.content_scripts;
    manifest.name = "Watchlist Performance Lab";
    manifest.description = "Offline V1.9 tests with synthetic titles. Click the toolbar icon to start.";
    manifest.action = {default_title:"Open Watchlist Performance Lab"};
    // The Shadow DOM style is normally inserted into a Google page. On
    // the offline extension fixture allow just its exact static stylesheet.
    const css=read("google/watchlist-view.js").replace(/\r\n/g,"\n").match(/style\.textContent = \`([^\`]*)\`;/)?.[1];
    if(!css || css.includes("${")) throw new Error("Review the embedded style before building.");
    const digest=require("node:crypto").createHash("sha256").update(css).digest("base64");
    manifest.content_security_policy.extension_pages+="; style-src 'self' 'sha256-"+digest+"'";
    put("manifest.json", JSON.stringify(manifest,null,2));
    for(const name of ["background","domain","repositories","services","ui","google","fonts","icons","privacy.html","privacy.css",
        "pages.js","pages.css","content.js","storage.js"]) copy(name);
    fs.cpSync(path.join(__dirname,"lab"),out,{recursive:true});
    put("background/service-worker.js",read("tests/plain-worker.js")+
        '\nchrome.action.onClicked.addListener(() => chrome.tabs.create({url:chrome.runtime.getURL("lab.html")}));\n');
    // Test fixture can only read LIST. No external hosts or Google search access.
    const anchor='if (url.pathname === "/dashboard.html")';
    const policy=read("background/message-policy.js");
    if(!policy.includes(anchor)) throw new Error("Review fixture policy before building.");
    put("background/message-policy.js",policy.replace("const actions = {",'const actions = {\n        fixture:["LIST"],')
        .replace(anchor,'if (url.pathname === "/fixture.html") return "fixture";\n            '+anchor));
    for(const name of ["dashboard.html","popup.html"]) {
        const html=read(name).replace('<script src="ui/access.js" defer></script>',"")
            .replace(/<section id="access"[\s\S]*?<main class="shell" hidden>/,'<main class="shell">'), entry='<script src="pages.js" defer></script>';
        if(!html.includes(entry)) throw new Error("Page script order changed");
        put(name,html.replace(entry,'<script src="probe.js" defer></script>\n    '+entry));
    }
    const fixtureHTML = files => '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Search fixture · Watchlist Lab</title>'+
        '<link rel="stylesheet" href="lab.css">'+files.map(file=>'<script src="'+file+'" defer></script>').join("")+
        '</head><body><main><p class="kicker">Local search fixture</p><h1>Search</h1><input id="typing" aria-label="Synthetic typing"><section id="search"><p id="noise">Results</p></section></main></body></html>';
    put("pages.js",read("pages.js")+"\nstartWatchlistPage();\n");
    put("content.js",read("content.js")+"\nstartGoogle();\n");
    put("fixture.html",fixtureHTML([...scripts.slice(0,-2),"probe.js","content.js"]));
    put("control.html",fixtureHTML(["probe.js"]));
    // All subsets come from the same deterministic generator as the Node tests.
    put("fixtures.js","const labData = "+JSON.stringify(Object.fromEntries(
        [100,500,1000].map(size=>[size,toStore(fixture(size))])))+";\n");
    return out;
}
if(require.main===module) console.log(build(path.resolve(process.argv[2] || "../Watchlist-V1.9-Chrome-Lab")));
module.exports = {build};
