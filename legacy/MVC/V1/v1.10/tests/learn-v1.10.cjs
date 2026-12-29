// A one-change experiment. Both detectors live in memory. Never edit the app.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const assert=require("node:assert/strict");
const file=path.join(__dirname,"../google/media-detector.js");
const current=fs.readFileSync(file,"utf8");
const rule='return title.startsWith("the ") && matchesQualifiedTitle(title.slice(4));';
assert.equal(current.split(rule).length,2,"The implementation changed. Update the example before using it.");
const broken=current.replace(rule,"return false;");
const detector=source=>vm.runInNewContext(source+"\ndetectMedia");
const panel={title:"The Bear",subtitle:"2022 · Drama · 5 seasons"};
function check(detect){
    const match=detect("bear series",panel);
    assert.equal(match?.title,"The Bear","Expected the TV heading to match bear series");
    assert.equal(match.type,"tv");
    assert.equal(detect("bear movie",panel),null,"Reject contradictory types");
}
console.log("1. Arrange a valid header for The Bear (2022).");
console.log("2. Remove the leading-article rule only from a temporary copy in memory.");
const changed=detector(broken);
assert.equal(changed("the bear",panel)?.title,"The Bear");
assert.equal(changed("bear series",panel),null);
assert.throws(()=>check(changed),{code:"ERR_ASSERTION"});
console.log("   Expected failure caught. The full title still works, but bear series lost its button.");
console.log("3. Check the unchanged candidate with the same assertions.");
check(detector(current));
assert.equal(fs.readFileSync(file,"utf8"),current);
console.log("   PASS. The candidate recognizes bear series and still rejects bear movie.");
