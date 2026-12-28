const assert = require('node:assert/strict');
const {buildPublicCatalogue,selectHotFonts,matchesFont,getFreeFile,seasonLabel} = require(process.argv[2]);
const row=(league,name,enabled=true)=>({league,name,normalized_name:name.toLowerCase(),enabled});
const enabled=[row('premier-league','League-wide'),row('laliga','League-wide'),row('serie-a','League-wide'),row('bundesliga','League-wide'),row('club','Arsenal'),row('club','Barcelona'),row('club','Bayern München'),row('club','Inter Milan'),row('country','Argentina'),row('world-cup','Argentina')];
const initial=buildPublicCatalogue(enabled,[]);
assert.equal(initial.fonts.length,8);
assert.deepEqual(selectHotFonts(initial.fonts).slice(0,2).map(f=>f.league),['premier-league','laliga']);
assert.equal(initial.fonts.filter(f=>f.sourcePath).length,0);
assert.equal(initial.collections.some(c=>c.league==='country'),false);
const pl={...initial.fonts[0],id:'actual-pl',sourcePath:'pl.ttf',hot:true};
const legacy={...pl,id:'arg-real',league:'country',club:'Argentina',season:'2022',sourcePath:'arg.ttf',hot:false};
const result=buildPublicCatalogue(enabled,[legacy,pl]);
assert.equal(result.fonts.find(f=>f.id==='arg-real').league,'world-cup');
assert.equal(result.fonts.some(f=>f.id==='sample-premier-league-2627'),false);
assert.equal(selectHotFonts(result.fonts)[0].id,'actual-pl');
assert.equal(matchesFont(pl,'premier league 2026/2027'),true);
for(const league of ['country','world-cup']){
  const hidden=enabled.map(c=>c.league===league?{...c,enabled:false}:c);
  assert.equal(buildPublicCatalogue(hidden,[legacy]).fonts.some(f=>f.id===legacy.id),false);
}
const hiddenLeague=enabled.map(c=>c.league==='laliga'?{...c,enabled:false}:c);
assert.equal(buildPublicCatalogue(hiddenLeague,[]).fonts.some(f=>f.league==='laliga'),false);
assert.rejects(getFreeFile(initial.fonts[0]),/illustrative preview/).then(()=>console.log('PASS: 8 reference samples; PL/LALIGA hot order; real upload replaces sample; league and dual World Cup visibility; year search; samples not downloadable.'));
