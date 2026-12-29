// Tests for the report generator. Case names deliberately omit requirement
// tags so synthetic samples cannot count as coverage of the product.
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {catalogue,srsIDs,tags,collect}=require("./run.cjs");
test("Catalogue parsing counts requirement definitions exactly once and excludes later stages",()=>{
    const srs=fs.readFileSync(path.join(__dirname,"../docs/SRS.md"),"utf8");
    const ids=srsIDs(srs);
    const rows=catalogue();
    assert.equal(ids.length,59);
    assert.equal(new Set(ids).size,59);
    assert.deepEqual(ids.sort(),rows.map(r=>r.requirement).sort());
    assert.deepEqual(rows.filter(r=>!r.stage.startsWith("V1.")).map(r=>r.id),["T-036","T-037"]);
    assert.equal(rows.find(r=>r.id==="T-047").requirement,"NFR-10");
});
test("Report parser expands ranges and never counts a failed, skipped or absent check as a pass",()=>{
    assert.deepEqual(tags("T-022–025 and T-022"),["T-022","T-023","T-024","T-025"]);
    const raw=["ok 1 - T-001 T-002 correct","not ok 2 - T-002 incorrect","ok 3 - T-003 skipped # SKIP",
        "ok 4 - T-004 todo # TODO"].join("\n");
    const {mapping}=collect(raw,catalogue());
    assert.equal(mapping.length,57);
    assert.deepEqual(mapping.slice(0,5).map(m=>m.automated),["PASS","FAIL","FAIL","FAIL","NO TEST"]);
});
