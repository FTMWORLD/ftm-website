// Owner 16 December 2026: the shares list must also say what each shareholder DOES for FTM and what the money
// means for them. Every row carries the roles read from the board seats and the staff team, and their part of
// every euro FTM has taken in: their group's share by the board's rule, then their slice inside that group,
// against what FTM has already paid them. No figure is typed and no shareholder is named in the code.
// Run: node .github/tests/shares-roles.js
const path=require('path'), fs=require('fs'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const R=path.join(__dirname,'../..');
const B=require(path.join(R,'api/_lib/board.js')), Fin=require(path.join(R,'api/_lib/finance.js'));
const H=[{id:'a',group:'principal',share:60},{id:'b',group:'principal',share:20},{id:'c',group:'public',share:1},{id:'d',group:'early',lost:3000},{id:'e',group:'early',lost:1000}];
ok(B.sliceOf(H,H[0])===75, 'a principal with 60 of 80 principal percent holds three quarters of their pot');
ok(B.sliceOf(H,H[2])===100, 'the only public shareholder holds the whole public pot');
ok(B.sliceOf(H,H[3])===75&&B.sliceOf(H,H[4])===25, 'the founding members share by what they lost');
ok(B.groupPctOf('principal',Fin.SPLIT)===10, 'the principal shareholders are given 10% of every euro');
const pub=B.groupPctOf('public',Fin.SPLIT), ear=B.groupPctOf('early',Fin.SPLIT);
ok(Math.round((pub+ear)*100)/100===5, 'the public and the founding members together are given the 5% public share');
ok(Math.round(ear/(pub+ear)*100)===10, 'the founding members hold a tenth of that public share');
ok(B.groupName('early',Fin.SPLIT)==='Founding members', 'each group has its name');
const api=fs.readFileSync(path.join(R,'api/v1/staff.js'),'utf8');
const bg=api.slice(api.indexOf("op === 'board_get'"), api.indexOf("op === 'board_save'"));
ok(/h\.roles = r;/.test(bg), 'every shareholder row carries the roles they hold at FTM');
ok(/doc\.seats \|\| \[\]\)\.forEach/.test(bg), 'the roles are read from the board seats, never typed twice');
ok(/StaffLib\.team\(admin, true\)/.test(bg), 'a shareholder who is also staff shows that role');
ok(/StaffLib\.owners\(\)/.test(bg)&&/put\('Owner'\)/.test(bg), 'an owner is named as the owner');
ok(/h\.pot = \{ groupPct: B2\.groupPctOf\(h\.group, Fin2\.SPLIT\), slicePct: B2\.sliceOf\(doc\.holders, h\)/.test(bg), 'their part of the money follows the board rule, counted again on every read');
ok(/require\('\.\.\/_lib\/revenue'\)\.payments\(admin\)/.test(bg), 'the money in is read from the payments FTM really took');
ok(/money: money/.test(bg), 'the list is sent what came in so the figure can never be out of date');
ok(!/money\s*=\s*\{[^}]*amount:\s*\d/.test(bg), 'no amount is written into the code');
const ui=fs.readFileSync(path.join(R,'ftm-staff.js'),'utf8');
ok(/function shRoles\(h\)/.test(ui)&&/sh2-role/.test(ui), 'the console shows the roles on the row');
ok(/function shPart\(h\)/.test(ui)&&/h\.pot\.groupPct/.test(ui), 'it works out their part from the same rule');
ok(/Their part of the money/.test(ui), 'the row says what their part of the money is');
ok(/still theirs/.test(ui)&&/paid so far/.test(ui), 'it says what FTM has paid them and what is still theirs');
ok(/FTM cannot read the payments right now/.test(ui), 'when the payments cannot be read it says so instead of guessing');
ok((ui.match(/shRoles\(h\)/g)||[]).length>=3, 'the roles show on the principal rows and on the founding members');
ok(/shPotRow\(h,po\)/.test(ui)&&/shPotRow\(h,PO\.filter/.test(ui), 'the money part shows for every group');
const html=fs.readFileSync(path.join(R,'index.html'),'utf8');
ok(/\.sh2-roles\{display:flex;flex-wrap:wrap/.test(html), 'the roles wrap instead of running out of the row on a phone');
ok(/\.sh2-role\{[^}]*text-overflow:ellipsis/.test(html), 'a long role never breaks the line');
ok(!/Chimamaka/i.test(api)&&!/Chimamaka/i.test(ui), 'no shareholder is named in the code');
console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0);
