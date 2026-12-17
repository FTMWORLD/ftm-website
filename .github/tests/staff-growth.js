// Owner 16 December 2026: the Sign-ups card in the staff console had to become a real growth chart. It is now the
// Growth card: a climbing line of every FTM login there has ever been, the new members of each day, week or month
// as bars beneath it, four figures (members now, new in the period, growth on what came before, and against the
// period before), its own Who and Period drop-downs, and a figure on every point.
// Run: node .github/tests/staff-growth.js
const path=require('path'), fs=require('fs'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const R=path.join(__dirname,'../..');
const ui=fs.readFileSync(path.join(R,'ftm-staff.js'),'utf8');
ok(/function growCard\(\)/.test(ui), 'the board has a Growth card');
ok(!/'Sign-ups <small>'/.test(ui), 'the old Sign-ups bar card is gone');
ok(/growCard\(\)\+/.test(ui), 'the card is on the board, where the old one was');
ok(/function growLine\(/.test(ui)&&/<polyline class="gro-stroke"/.test(ui), 'it draws a real line, not only bars');
ok(/run\+=b\.signups; b\.total=run;/.test(ui), 'the line is the running total, so it can only climb');
ok(/var before=0;[\s\S]{0,200}if\(u\[0\]<B\[0\]\.a\) before\+\+/.test(ui), 'the members who were already there start the line, so the total is the real total');
ok(/data-grow="who"/.test(ui)&&/GWHO=\[\['all','Everyone'\],\['p','Paying members'\]/.test(ui), 'the chart can be filtered by who the members are');
ok(/PDS\('ssig','month'\)/.test(ui), 'it keeps its period drop-down');
ok(/\[data-grow\]/.test(ui)&&/GRO\[g\.dataset\.grow\]=g\.value; render\(\)/.test(ui), 'choosing in the drop-down redraws the chart');
ok(/'Members now'/.test(ui)&&/'New in this period'/.test(ui)&&/'Growth'/.test(ui)&&/'Against the period before'/.test(ui), 'four figures stand on one line, not three');
ok(/var pStart=t0-span/.test(ui), 'the period before is exactly as long as the period shown');
ok(/gro==null\?'—'/.test(ui)&&/vs==null\?'—'/.test(ui), 'with nothing to compare against it says so instead of inventing a percentage');
ok(/data-tip="'\+esc\(lb\(b\)\+': '\+n0\(b\.total\)\+' members'/.test(ui), 'every point on the line says its date, the total and the new members');
ok(/function growBars\(/.test(ui)&&/new member'/.test(ui), 'every bar says how many joined');
ok(/span<=62\*864e5\?'d':\(span<=420\*864e5\?'w':'m'\)/.test(ui), 'a long period is drawn by week or by month, never 400 unreadable days');
ok(/preserveAspectRatio="none"/.test(ui)&&/role="img" aria-label="FTM members over time"/.test(ui), 'the chart fits its card on every screen and has a name');
ok(/Best '\+\(st==='m'\?'month'/.test(ui), 'it names the best day, week or month');
const html=fs.readFileSync(path.join(R,'index.html'),'utf8');
ok(/\.gro-line\{margin:14px 0 0;height:210px\}/.test(html), 'the line has room');
ok(/\.gro-stroke\{[^}]*stroke:#D4AF37/.test(html), 'the line is FTM gold');
ok(/\.gro-grid line\{stroke:#e7eaf3/.test(html), 'it has a quiet grid to read the figures against');
ok(/\.stf-t4\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important\}/.test(html), 'the four figures sit in four equal columns that cannot overflow');
ok(/max-width:600px\)\{\.stf-t4\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important\}/.test(html), 'on a phone they become two by two, still in line');
ok(/\.gro-figs>div b\{font-size:clamp\(18px,4\.6vw,24px\)/.test(html), 'a long figure shrinks instead of breaking out of its card');
ok(/\.gro-dots circle\{[^}]*cursor:pointer/.test(html), 'the points can be tapped');
console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0);
