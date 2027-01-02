// Owner 2 January 2027: "for advertisement purposes and anything that has to do with public, all in one is called
// portfolio. It is only all in one when you go deep down into the website and in the trust engine." So the files
// that feed posts, captions, stories and the community feed never say "All in one"; the trust engine keeps the name.
// Run: node .github/tests/public-words.js
const fs=require('fs'), path=require('path'); let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const ROOT=path.join(__dirname,'..','..');
const BAD=/\ball[ -]in[ -]one\b/i;
function scan(file, pick){ const raw=fs.readFileSync(path.join(ROOT,file),'utf8'); const hits=pick(raw).filter(t=>BAD.test(t)); ok(hits.length===0, file+': no "All in one" in public text'+(hits.length?' ('+hits.length+': '+JSON.stringify(hits[0].slice(0,80))+')':'')); }
const facts=JSON.parse(fs.readFileSync(path.join(ROOT,'social/plan/trust-facts.json'),'utf8')).facts;
ok(facts.every(f=>!BAD.test(f.fact)&&!BAD.test(f.short||'')), 'social/plan/trust-facts.json: every fact sentence and short label says Portfolio');
ok(facts.every(f=>(f.short||'').trim().length>0), 'social/plan/trust-facts.json: every fact carries a short label for its figure');
scan('social/plan/news.json', raw=>{ const j=JSON.parse(raw); return Object.keys(j).filter(d=>d>='2027-01-02').flatMap(d=>[j[d].hook,j[d].title,j[d].kicker].concat(j[d].chips||[]).filter(Boolean)); });
scan('data/community-schedule.json', raw=>JSON.parse(raw).filter(e=>String(e.at||'')>='2027-01-02').map(e=>e.text||''));
// the day files the evening batch writes from today on
const auto=path.join(ROOT,'social/plan/auto'); const days=fs.existsSync(auto)?fs.readdirSync(auto).filter(f=>/^\d{4}-\d\d-\d\d-/.test(f)&&f>'2027-01-02'&&f.endsWith('.json')):[];
let bad=0; days.forEach(f=>{ const j=JSON.parse(fs.readFileSync(path.join(auto,f),'utf8')); const txt=JSON.stringify(j,(k,v)=>k==='source'?undefined:v); if(BAD.test(txt)) { bad++; console.log('  '+f); } });
ok(bad===0, 'social/plan/auto: no day file from 2 January 2027 says All in one ('+days.length+' read)');
console.log(fails?'FAILED: '+fails:'PUBLIC WORDS OK'); process.exit(fails?1:0);
