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

// Owner 20 December 2026: "there are 3 shares departments in FTM: principal shareholders, public shareholders,
// and founding members ... the founding members did not add them in making up the figures for shareholders in
// FTM ... So calculate that and always update." The departments are counted from the list on every read: the
// console draws them and never counts them a second time.
const D=[{id:'p1',group:'principal',share:40},{id:'p2',group:'principal',share:20},{id:'p3',group:'principal',share:10},{id:'p4',group:'principal',share:5},{id:'p5',group:'principal',share:5},
  {id:'u1',group:'public',share:2,email:'a@example.test',has_login:true},{id:'u2',group:'public',share:2,email:'b@example.test'},{id:'u3',group:'public',share:1},{id:'u4',group:'public',share:1,email:'d@example.test',has_login:true},
  {id:'e1',group:'early',lost:4000,email:'e@example.test',has_login:true},{id:'e2',group:'early',lost:1000},{id:'e3',group:'early',lost:1000,email:'g@example.test',has_login:true}];
const dep=B.departments(D,Fin.SPLIT), byG=g=>dep.filter(x=>x.group===g)[0];
ok(dep.length===3&&dep[0].group==='principal'&&dep[1].group==='public'&&dep[2].group==='early', 'FTM has three share departments, in one order');
ok(byG('principal').people===5&&byG('public').people===4&&byG('early').people===3, 'each department counts its own people');
ok(B.shareholders(D)===12, 'the shareholder figure is every department together, the founding members included');
ok(Math.round((byG('public').incomePct+byG('early').incomePct)*100)/100===5, 'the public 5% is shared between the public shareholders and the founding members together');
ok(byG('principal').incomePct===10, 'the principal shareholders are given 10% of every euro of income profit');
ok(byG('early').incomePct>0, 'the founding members are given a part of every euro, never nothing');
ok(byG('early').pct===Math.round(byG('early').incomePct*100)/100, 'the founding members hold what their tenth of the public share is worth, added up once and not rounded row by row');
ok(byG('public').pct===6, 'a department holds the sum of its rows');
ok(byG('early').linked===2&&byG('early').withEmail===2, 'each department says how many of its people can open their own shares page');
ok(B.departments([],Fin.SPLIT).length===3&&B.departments([],Fin.SPLIT).every(x=>x.people===0), 'an empty list still names the three departments');
ok(/Shared between every public shareholder, the founding members among them/.test(fs.readFileSync(path.join(R,'api/_lib/finance.js'),'utf8')), 'the board rule itself says the founding members are paid out of the public share');
ok(/B2\.departments\(doc\.holders, Fin2\.SPLIT\)/.test(api)&&/shareholders: B2\.shareholders\(doc\.holders\)/.test(api), 'the console is sent the departments, counted on the server');
ok(/SH\.departments&&SH\.departments\.length/.test(ui), 'the console reads the departments it was sent');
ok(/Shareholders<\/span><b>'\+allH\+'/.test(ui), 'the Shareholders figure is every department, not the principal and public only');
ok(/founding&nbsp;members<\/small>/.test(ui), 'the figure says how many of them are founding members, on one line');
ok(/Of every euro of income profit/.test(ui)&&/DEPS\.map/.test(ui), 'the page shows what each department is given of every euro');
ok(/function shMail\(h\)/.test(ui)&&(ui.match(/shMail\(h\)/g)||[]).length>=3, 'one formula says whether a shareholder is linked to their FTM login, used by every department');
ok(/no email on this row yet/.test(ui), 'a shareholder with no email at all is shown as such, so they can be located and linked');
ok(/stf-dot\[data-dot="shareholders"\]/.test(ui)&&/d\.hidden=!toLink/.test(ui), 'a shareholder who cannot open their own page is a red point on the section');
ok(/\.shb-alloc ul\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/.test(html), 'the three departments share the width equally and cannot push each other out');
ok(/@media \(max-width:430px\)\{\.shb-alloc ul\{grid-template-columns:minmax\(0,1fr\)/.test(html), 'on a small phone each department takes its own line');
console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0);
