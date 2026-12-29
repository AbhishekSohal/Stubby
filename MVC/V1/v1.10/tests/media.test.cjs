const test = require("node:test");
const assert = require("node:assert/strict");
const m = require("../domain/media.js");
const t0 = "2026-12-18T12:00:00.000Z", t1 = "2026-12-19T12:00:00.000Z";
const tv = { title: "Breaking Bad", year: 2008, type: "tv", seasons: 5 };
const movie = { title: "Interstellar", year: 2014, type: "movie", duration: "2h 49m" };
test("T-011 T-051 · preserve existing IDs", () => {
    assert.equal(m.identity(movie), "movie:2014:interstellar");
    assert.equal(m.identity({...tv,title:" BREAKING   bad "}), "tv:2008:breaking bad");
    assert.notEqual(m.identity(movie), m.identity({...movie,year:1999}));
    assert.notEqual(m.identity(movie), m.identity({...movie,type:"tv"}));
});
test("T-009 T-051 · new entries set defaults and ignore supplied progress", () => {
    const x=m.create({...movie,status:"watched"}, t0);
    assert.equal(x.status,"plan_to_watch");
    assert.equal(x.watchedAt,null);
    assert.equal(x.seasons,null);
    assert.equal(x.schemaVersion,1);
    assert.equal(m.create({...tv,seasons:undefined},t0).seasons,null);
});
test("T-051 · reject malformed or contradictory fields", () => {
    for (const patch of [{year:"2014"},{title:" "},{type:"music"},{seasons:2},{duration:0}])
        assert.throws(()=>m.create({...movie,...patch}));
    assert.throws(()=>m.create({...tv,seasons:0}));
    assert.throws(()=>m.changeStatus(m.create(tv),"unknown"));
});
test("T-022 T-023 T-024 T-051 · all status transitions preserve identity and dates", () => {
    const options=["plan_to_watch","watching","watched"];
    for(const start of options) for(const next of options) {
        const x=Object.freeze(m.changeStatus(m.create(tv,t0),start,t0));
        const y=m.changeStatus(x,next,t1);
        assert.equal(y.id,x.id);
        assert.equal(y.dateAdded,t0);
        assert.equal(y.updatedAt,start===next?t0:t1);
        assert.equal(y.status,next);
        assert.equal(y.watchedAt,next==="watched"?y.updatedAt:null);
    }
});
test("T-033 T-051 · legacy read is idempotent and preserves unknown completion dates", () => {
    const old=Object.freeze({...tv,id:m.identity(tv),dateAdded:t0,updatedAt:t1,status:"watched",extra:7});
    const x=m.read(old);
    assert.equal(x.watchedAt,null);
    assert.equal(x.extra,7);
    assert.deepEqual(m.read(x),x);
    assert.equal(old.schemaVersion,undefined);
});
test("T-035 T-051 · reject future versions, corrupted IDs and impossible dates", () => {
    const x=m.create(tv,t1);
    for(const patch of [{schemaVersion:2},{id:"wrong"},{updatedAt:t0},{watchedAt:t1}])
        assert.throws(()=>m.read({...x,...patch}));
});
