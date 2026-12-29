// Run from the project root with Node 24. No shell glob expansion or installed packages.
const fs=require("node:fs"),path=require("node:path"),{spawnSync}=require("node:child_process");
const {createHash}=require("node:crypto");
const root=path.resolve(__dirname,"..");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const files=fs.readdirSync(__dirname).filter(f=>f.endsWith(".test.cjs")).sort().map(f=>"tests/"+f);
let out;
const save=(name,body)=>fs.writeFileSync(path.join(out,name),body);
const groups=[];
function execute(label,args){
    const r=spawnSync(process.execPath,args,{cwd:root,encoding:"utf8",timeout:180000,maxBuffer:16*1024*1024});
    const raw=[r.stdout,r.stderr,r.error?.message].filter(Boolean).join("\n").split(root).join("<project>");
    save(label+".log",raw);
    groups.push({name:label,pass:r.status===0,exit:r.status,signal:r.signal});
    if(r.status!==0) console.error("FAIL",label,"— see",label+".log");
    return raw;
}
function runtime(){
    const paths=["manifest.json","popup.html","dashboard.html","content.js","storage.js","pages.js","pages.css","privacy.html","privacy.css"];
    for(const dir of ["domain","ui","google","background","services","repositories","fonts","icons"]){
        for(const file of fs.readdirSync(path.join(root,dir)))paths.push(dir+"/"+file);
    }
    return Object.fromEntries(paths.sort().map(file=>[file,createHash("sha256")
        .update(fs.readFileSync(path.join(root,file))).digest("hex")]));
}
function tags(name){
    const result=new Set();
    for(const [,first,last] of name.matchAll(/T-(\d{3})(?:[–-](?:T-)?(\d{3}))?/g)){
        for(let i=+first;i<=+(last||first);i++) result.add("T-"+String(i).padStart(3,"0"));
    }
    return [...result];
}
function catalogue(){
    const table=read("docs/RTM.md").split(/\r?\n/).filter(s=>/^\| (?:FR|NFR|ADD)-[\d.]+ \|/.test(s));
    return table.map(row=>{
        const [,requirement,stage,decision,,id,check]=row.split("|").map(x=>x.trim());
        return {requirement,stage,decision,id,check};
    });
}
function collect(raw,rows){
    const cases=[];
    for(const [,verdict,name] of raw.matchAll(/^(ok|not ok) \d+ - (.+)$/gm)) {
        const pass=verdict==="ok" && !/ # (?:SKIP|TODO)/i.test(name);
        cases.push({name,pass,tags:tags(name)});
    }
    const mapping=rows.filter(r=>r.stage.startsWith("V1.")).map(r=>{
        const hits=cases.filter(c=>c.tags.includes(r.id));
        return {...r,linked:hits.length,automated:!hits.length?"NO TEST":hits.every(h=>h.pass)?"PASS":"FAIL",
            first:hits[0]?.name||""};
    });
    return {cases,mapping};
}
function srsIDs(srs) {
    // The SRS also cites these IDs later in examples and clarifications.
    const section=srs.match(/^## 4[.] Requirements catalogue\s*([\s\S]*?)^## 5[.] Data/m);
    return [...(section?.[1]||"").matchAll(/^\| ((?:FR|NFR|ADD)-[\d.]+) \|/gm)].map(m=>m[1]);
}
module.exports={tags,collect,catalogue,srsIDs};
if(require.main===module) {
    out=fs.mkdtempSync(path.join(root,"regression-"));
    console.log("V1.12 · Running unit and integration suites on disposable data…");
    const raw=execute("suite",["--test","--test-concurrency=2","--test-reporter=tap",...files]);
    const rows=catalogue();
    const {cases,mapping}=collect(raw,rows);
    const passed=cases.filter(c=>c.pass).length;
    const full=c=>new Set(c).size===c.length;
    const required=Array.from({length:59},(_,i)=>"T-"+String(i+1).padStart(3,"0"));
    const srs=srsIDs(read("docs/SRS.md"));
    const scope=rows.length===59 && mapping.length===57 && srs.length===59 && full(srs)
        && full(rows.map(r=>r.requirement)) && full(rows.map(r=>r.id)) && rows.every(r=>srs.includes(r.requirement))
        && required.every(id=>rows.some(r=>r.id===id))
        && rows.filter(r=>!r.stage.startsWith("V1.")).map(r=>r.id).sort().join()==="T-036,T-037";
    const green=mapping.filter(m=>m.automated==="PASS").length;
    const expected=Number(raw.match(/^# tests (\d+)/m)?.[1]);
    const complete=scope && expected===cases.length && cases.length===passed &&
        green===57 && !/^# (?:fail|skipped|cancelled|todo) [1-9]/m.test(raw);
    console.log(passed+" / "+cases.length+" test cases passed");
    console.log(green+" / 57 V1 requirements with passing automated checks. Review Chrome evidence separately.");
    if(!complete) console.error("Check counts, test results, or missing mappings",{SRS:srs.length,RTM:rows.length,validCatalogue:scope,expectedTests:expected,missingOrFailed:mapping.filter(r=>r.automated!=="PASS").map(r=>r.id)});
    const smoke=execute("smoke",["tests/ui-smoke.cjs"]);
    execute("recovery",["tests/learn-v1.8.cjs"]);
    execute("lesson",["tests/learn-v1.10.cjs"]);
    const smokeCount=(smoke.match(/^PASS /gm)||[]).length;
    const ok=complete && smokeCount===4 && groups.every(g=>g.pass);
    const result={stage:"V1.12",node:process.version,platform:process.platform,arch:process.arch,
        runtime:runtime(),automated:ok?"PASS":"FAIL",chrome:"Separate installed checks required",
        suites:files,groups,tests:cases.length,passed,smokeCount,requirementsWithPassingTests:green,
        validCatalogue:scope,excluded:["T-036","T-037"],mapping,cases};
    save("report.json",JSON.stringify(result,null,2)+"\n");
    const md=["# V1.12 · Automated test evidence","",
        "Node "+process.version+" · "+process.platform+" "+process.arch+" · **"+result.automated+"**","",
        passed+" of "+cases.length+" test cases and "+smokeCount+" smoke groups passed. See report.json for runtime file fingerprints and all test names.","",
        "Each row records the linked automated subset. Installed acceptance, keyboard checks and live Google behavior require separate evidence. T-036 and T-037 belong to later versions.","",
        "| Requirement | Test | Linked cases | Automated subset | Example |","|---|---|---:|---|---|",
        ...mapping.map(r=>"| "+[r.requirement,r.id,r.linked,r.automated,r.first.replaceAll("|","/")].join(" | ")+" |")];
    save("matrix.md",md.join("\n")+"\n");
    console.log(ok?"PASS · Automated regression complete":"FAIL · Inspect the report and logs before continuing");
    console.log("Report folder",path.basename(out));
    if(!ok) process.exitCode=1;
}
