// Each invocation is a new process. Only this test adapter knows the file path.
const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const assert=require("node:assert/strict");
const snapshot=require("../browser/snapshot.js");
const Media=require("../../domain/media.js");
const Service=require("../../services/watchlist-service.js");
const Repository=require("../../repositories/chrome-watchlist-repository.js");
const [mode,file]=process.argv.slice(2);
const load=()=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):{};
const save=db=>fs.writeFileSync(file,JSON.stringify(db));
const area={
    async get(k){const db=load(); return k===null?db:Object.hasOwn(db,k)?{[k]:db[k]}:{};},
    async set(patch){save({...load(),...patch});},
    async remove(k){const db=load(); delete db[k]; save(db);}
};
async function main(){
    if(mode==="old") {
        // Run the original storage code from the PoC, including its timestamp rules.
        const ctx=vm.createContext({chrome:{storage:{local:area}}});
        vm.runInContext(fs.readFileSync(path.join(__dirname,"poc/storage.js.txt"),"utf8"),ctx);
        await snapshot.prepare(area,ctx.saveMedia,ctx.updateMediaStatus);
    } else {
        const service=new Service(new Repository(area),Media);
        if(mode==="new") {
            const initial=await service.list();
            assert.equal(initial.length,0);
            for(const [i,input] of snapshot.inputs.entries()){
                assert.equal(await service.add(input),true);
                await service.updateStatus(snapshot.id(input),snapshot.status(i));
            }
        } else if(mode!=="read") throw new Error("Unknown test mode");
        const {entries,skipped}=await service.listWithDiagnostics();
        assert.equal(skipped,0);
        for (const row of entries) assert.equal(await service.isSaved(row),true);
        process.stdout.write(JSON.stringify(entries));
    }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
