const assert=require("node:assert/strict");
const {kitReference,isPL,PL_TEAMS,formatForPath}=require(process.argv[2]);
const i={name:"Premier League",league:"premier-league",club:"League-wide",season:"2024/25"};
assert.equal(kitReference(i).status,"league");
assert.equal(kitReference(i).style.kitPattern,"league-graphic");
assert.equal(kitReference(i).crest,"/images/leagues/premier-league.png");
assert.equal(isPL(i),true);
assert.equal(PL_TEAMS.length,6);
for(const season of ["2024/25","2025/26","2026/27"]){
 for(const team of PL_TEAMS){
  const r=kitReference({...i,season},team);
  assert.equal(r.status,"season-reference");assert.ok(r.reference);assert.ok(r.crest);
 }
}
const barca={name:"Barcelona",league:"club",club:"Barcelona",season:"2019/20"};
assert.equal(kitReference(barca).style.kitPattern,"checkerboard");
assert.equal(kitReference({...barca,season:"2018/19"}).status,"unverified");
assert.equal(kitReference({...barca,club:"Argentina",league:"world-cup",season:"2026"}).style.kitPattern,"gradient-stripes");
assert.equal(kitReference({...barca,club:"Bayern Munich",season:"2024/25"}).status,"season-reference");
assert.deepEqual(formatForPath("private/font.otf"),["OTF"]);
assert.deepEqual(formatForPath("private/font.rar"),[]);
console.log("PASS: exact season lookup, historical patterns, no nearest-season substitution, PL six team references 2024–27, league main, actual format detection");
