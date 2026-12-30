// Package test copies only. The working extension directory is never modified.
const fs=require("node:fs"),path=require("node:path");
const src=path.resolve(__dirname,".."), original=path.join(__dirname,"fixtures/poc");
const read=p=>fs.readFileSync(p,"utf8");
function build(out){
    fs.mkdirSync(out);
    const checks=path.join(__dirname,"browser");
    fs.copyFileSync(path.join(checks,"GUIDE.md"),path.join(out,"START-HERE.md"));
    for(const old of [true,false]){
        const dir=path.join(out,old?"01-original":"02-candidate");
        fs.mkdirSync(dir);
        const root=old?original:src;
        const manifest=JSON.parse(read(path.join(root,old?"manifest.fixture.json":"manifest.json")));
        manifest.name=old?"Watchlist QA Original":"Watchlist QA Candidate";
        manifest.options_page="checks.html";
        // The old version is a storage and UI fixture only. It never runs on Google.
        if(old) delete manifest.content_scripts;
        fs.writeFileSync(path.join(dir,"manifest.json"),JSON.stringify(manifest,null,2)+"\n");
        const files=["pages.css","pages.js","storage.js"];
        if(!old) files.push("icons","privacy.html","privacy.css","background","content.js","domain","fonts","google","repositories","services","ui");
        for(const f of files) fs.cpSync(path.join(root,old?f+".txt":f),path.join(dir,f),{recursive:true});
        for(const f of ["snapshot.js","checks.js","checks.css"])
            fs.copyFileSync(path.join(checks,f),path.join(dir,f));
        const hook='<script src="background/vault.js" defer></script>\n<script src="snapshot.js" defer></script>\n<script src="checks.js" defer></script>';
        for(const page of ["dashboard.html","popup.html"]){
            let html=read(path.join(root,old?page+".txt":page));
            if(!old) html=html.replace("</head>",hook+"\n</head>");
            fs.writeFileSync(path.join(dir,page),html);
        }
        let menu=read(path.join(checks,"checks.html"));
        if(old) menu=menu.replace("</head>",'<script src="storage.js" defer></script>\n</head>');
        if(!old) menu=menu.replace("<head>",'<head><script src="background/vault.js"></script>');
        fs.writeFileSync(path.join(dir,"checks.html"),menu);
    }
    return out;
}
if(require.main===module) console.log(build(path.resolve(process.argv[2]||"../Stubby-V1.13-Chrome-Checks")));
module.exports={build};
