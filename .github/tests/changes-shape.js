// data/changes.json is the only record of what a customer could see change, and the Monthly
// Letter is written from it. On 27 December 41 entries from 17-19 December were found written
// as {on, what} instead of {date, text}: reach.js read them, but letterAuto.js filtered on
// c.date and c.text, so every one of those changes - the day's music, Sub-Earn stars, the
// Portfolio, the 2030 goal, the 5,000 ceiling, the three ways to pay for a prop account -
// would have been silently missing from the letter sent on 2 January. The entries were
// rewritten and both readers now take either shape. This test keeps one shape, so the next
// writer who invents a key name fails here instead of quietly emptying a letter.
// Run: node .github/tests/changes-shape.js
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..');
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

const raw=fs.readFileSync(path.join(ROOT,'data','changes.json'),'utf8');
let C=null; try{ C=JSON.parse(raw); }catch(e){ C=null; }
ok(Array.isArray(C),'data/changes.json is a list'+(C?'':' (it did not parse)'));
if(Array.isArray(C)){
  const noDate=C.map((x,i)=>[i,x]).filter(([,x])=>!x||typeof x!=='object'||!x.date);
  const noText=C.map((x,i)=>[i,x]).filter(([,x])=>!x||typeof x!=='object'||!x.text);
  const odd=C.map((x,i)=>[i,x]).filter(([,x])=>x&&typeof x==='object'&&Object.keys(x).some(k=>k==='on'||k==='what'));
  const badDate=C.map((x,i)=>[i,x]).filter(([,x])=>x&&x.date&&!/^\d{4}-\d{2}-\d{2}$/.test(String(x.date)));
  ok(!noDate.length,'every change carries a date '+(noDate.slice(0,3).map(([i])=>'#'+i).join(' ')||''));
  ok(!noText.length,'every change carries the words a customer reads '+(noText.slice(0,3).map(([i])=>'#'+i).join(' ')||''));
  ok(!odd.length,'no change is written as {on, what}, which the Monthly Letter cannot read '+(odd.slice(0,3).map(([i])=>'#'+i).join(' ')||''));
  ok(!badDate.length,'every date is written YYYY-MM-DD '+(badDate.slice(0,3).map(([i,x])=>'#'+i+' '+x.date).join(' ')||''));

  const L=require(path.join(ROOT,'api','_lib','letterAuto.js'));
  const months=[...new Set(C.map(x=>String(x.date).slice(0,7)))].filter(m=>/^\d{4}-\d{2}$/.test(m));
  ok(months.length>0,'the record covers '+months.length+' months');
  const src=fs.readFileSync(path.join(ROOT,'api','_lib','letterAuto.js'),'utf8');
  ok(/c\.date \|\| c\.on/.test(src)&&/c\.text \|\| c\.what/.test(src),'the Monthly Letter reads either shape, as the weekly sweep does');
  const reach=fs.readFileSync(path.join(ROOT,'api','_lib','reach.js'),'utf8');
  ok(/x\.text \|\| x\.what/.test(reach),'the weekly sweep still reads either shape too');
  const dec=C.filter(x=>String(x.date).slice(0,7)==='2026-12').length;
  ok(dec>=60,'December\'s letter has every change of the month to draw on ('+dec+')');
}
console.log(fails?('CHANGES SHAPE FAILED: '+fails):'CHANGES SHAPE OK');
process.exit(fails?1:0);
