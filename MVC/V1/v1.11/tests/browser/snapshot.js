// Only the throwaway Chrome check and Node tests import this file.
const WatchlistSnapshot = (() => {
    const inputs = Array.from({length:20}, (_,i) => ({
        title:"Archive test " + String(i+1).padStart(2,"0"),
        year:1990+i, type:i%2 ? "tv":"movie",
        ...(i%2 ? { seasons:i%4+1 } : { duration:"1h 42m" })
    }));
    const status = i => ["plan_to_watch","watching","watched"][i%3];
    const id = item => [item.type,item.year,item.title.toLowerCase()].join(":");
    const key = item => "media:" + id(item);
    const check = (value,message) => { if (!value) throw new Error(message); };
    const timestamp = value => typeof value==="string" && Number.isFinite(Date.parse(value))
        && new Date(value).toISOString()===value;
    function verify(db) {
        check(db && Object.keys(db).length===20,"Expected exactly 20 sample records.");
        inputs.forEach((item,i)=>{
            const row = db[key(item)];
            check(row && row.id===id(item) && Object.keys(item).every(k=>row[k]===item[k]) &&
                row.status===status(i) && timestamp(row.dateAdded) && timestamp(row.updatedAt) &&
                row.updatedAt>=row.dateAdded &&
                Object.keys(row).length===Object.keys(item).length+4,
                "A sample key or field changed. Inspect your test profile.");
        });
    }
    function canonical(db) {
        verify(db);
        return JSON.stringify(Object.keys(db).sort().map(k=>
            [k,Object.entries(db[k]).sort(([a],[b])=>a.localeCompare(b))]));
    }
    async function prepare(store, save, change) {
        check(Object.keys(await store.get(null)).length===0,"Storage is occupied. Start with an empty test profile.");
        for(const [i,item] of inputs.entries()) {
            check(await save({...item}),"The original save failed.");
            if(i%3) await change(id(item),status(i));
        }
        return canonical(await store.get(null));
    }
    function compare(db, expected) {
        check(typeof expected==="string" && expected.length>0,"Missing original snapshot. Use the same folder and profile.");
        check(canonical(db)===expected,"Saved fields differ from the original snapshot.");
        return true;
    }
    return { inputs, status, id, key, verify, canonical, prepare, compare };
})();
if (typeof module!=="undefined") module.exports=WatchlistSnapshot;
