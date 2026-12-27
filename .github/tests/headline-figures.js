// The headline figures the homepage, Ask here, the social tools and CLAUDE.md quote come from the trust engine's
// All in one data (performance.html SA, the default size MSZ.all, Growth). They must never drift apart again
// (1 Dec 2026: FTM MACHINE 5.0 moved every figure). Run: node .github/tests/headline-figures.js
const fs=require('fs'), path=require('path'); const R=path.join(__dirname,'../..'); let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const perf=fs.readFileSync(path.join(R,'performance.html'),'utf8');
const vm=require('vm'); const PDC={}; vm.runInNewContext(fs.readFileSync(path.join(R,'perf-data.js'),'utf8')+';this.SA=SA;',PDC); const SA=PDC.SA;
const size=/const MSZ=\{[^}]*all:'(\d+)'/.exec(perf)[1], yrs=+/suf:'-a',yrs:([\d.]+)\}/.exec(perf)[1];
const F=p=>{ const x=SA[size][p], g=x.final/x.start; return { ret:(g-1)*100>=0?'+'+Math.round((g-1)*100).toLocaleString('en-US')+'%':'', dd:'-'+x.bdd+'%', tr:x.trades.toLocaleString('en-US'),
  by:'+'+Math.max(...x.yearly.map(y=>y[1])).toFixed(2)+'%', cagr:Math.round((Math.pow(g,1/yrs)-1)*100), final:x.final }; };
const G=F('g2'), B=F('balanced'), C=F('conservative'), range=C.cagr+'–'+G.cagr+'%';
console.log('trust engine default', '$'+size, G.ret, G.dd, G.tr, G.by, range);
const idx=fs.readFileSync(path.join(R,'index.html'),'utf8')+fs.readFileSync(path.join(R,'ftm-app.js'),'utf8')+fs.readFileSync(path.join(R,'ftm-staff.js'),'utf8')+fs.readFileSync(path.join(R,'ftm-dash.js'),'utf8');
ok(idx.includes('id="lcRet" data-no-i18n>'+G.ret+'<'), 'homepage card total return = trust engine ('+G.ret+')');
ok(idx.includes('id="lcDD" data-no-i18n>'+G.dd+'<') && idx.includes('id="lcTr" data-no-i18n>'+G.tr+'<') && idx.includes('id="lcBY" data-no-i18n>'+G.by+'<'), 'homepage card drawdown, trades and best year = trust engine');
const pr=/var PR=\[\{y:(\[[^\]]*\]),ret:'([^']*)'/.exec(idx); ok(pr && JSON.stringify(JSON.parse(pr[1]))===JSON.stringify(SA[size].g2.yearly.map(y=>y[1])) && pr[2]===G.ret, 'homepage yearly bars = trust engine Growth years');
ok((idx.match(/95–183%|\d+–\d+% a year/g)||[]).every(s=>s.startsWith(range)) && idx.includes(range+' a year'), 'homepage "a year" range = trust engine ('+range+')');
ok(idx.includes('<span>'+B.ret+' total return · −'+B.dd.slice(1)+' max drawdown</span>') && idx.includes('<span>'+C.ret+' total return · −'+C.dd.slice(1)+' max drawdown</span>'), 'homepage ticker Balanced and Conservative = trust engine');
ok(idx.includes('<b>$'+(G.final/1e6).toFixed(1)+'M</b><small>from $'+(size/1000)+'k, 2020-2026</small>'), 'homepage reel final balance and start size = trust engine');
for(const [f,label] of [['api/v1/chat.js','Ask here'],['CLAUDE.md','CLAUDE.md'],['social/tools/stories.py','stories.py']]) ok(fs.readFileSync(path.join(R,f),'utf8').includes(G.ret), label+' quotes '+G.ret);
ok(fs.readFileSync(path.join(R,'social/tools/render.js'),'utf8').includes("['+"+G.cagr+"%', 'average yearly<br>profit'"), 'render.js loss-day tile = Growth average a year (+'+G.cagr+'%)');
ok(perf.includes('<em>All in one</em><b>'+G.ret+'</b>') && perf.includes("['All in one "+G.ret+"','y']"), 'performance.html tickers = trust engine');
const old=['98,644','54–176','36.91','6,209','317.94','98.7M'];
for(const f of ['index.html','performance.html','api/v1/chat.js','CLAUDE.md','social/tools/render.js','social/tools/stories.py']) { const t=fs.readFileSync(path.join(R,f),'utf8'); const left=old.filter(o=>t.includes(o)); ok(!left.length, f+': no figure from the previous backtest ('+left.join(', ')+')'); }
let miss=0; for(const f of fs.readdirSync(path.join(R,'i18n')).filter(x=>/^[a-z-]+\.json$/i.test(x)&&!x.startsWith('_'))) { const t=fs.readFileSync(path.join(R,'i18n',f),'utf8'); if(t.includes('98,644')||t.includes('54–176')||t.includes('%%')) miss++; }
ok(!miss, 'every language file carries the current figures (files with old ones: '+miss+')');
// owner 1 Dec 2026: FTM MACHINE's version number is internal only, never shown to the public
for(const f of ['index.html','performance.html','terms.html','privacy.html','api/v1/chat.js','data/changes.json']) { const t=fs.readFileSync(path.join(R,f),'utf8'); ok(!/MACHINE\s*(v\s*)?\d+(\.\d+)?\b/i.test(t), f+': no FTM MACHINE version number shown'); }
console.log(fails?'FAILED: '+fails:'HEADLINE FIGURES OK'); process.exit(fails?1:0);
