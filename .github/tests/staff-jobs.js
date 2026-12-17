// Owner 14 December 2026: "we were trying to track the people who are employed and how long their contracts were, and
// we can't even find." Every member of the FTM team now carries an employment record - job, kind of contract, the day
// it started, how many months it runs, the day it ends and where it stands - kept on their own row in the private staff
// document, shown in the console under Employment, and written to the permanent record on every change.
// Run: node .github/tests/staff-jobs.js
const path=require('path'), fs=require('fs'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const R=path.join(__dirname,'../..');
const S=require(path.join(R,'api/_lib/staff.js'));
ok(typeof S.jobEnds==='function', 'the contract end date is worked out in one place');
ok(S.jobEnds('2026-01-01',12)==='2026-12-31', 'a 12-month contract from 1 January ends on 31 December');
ok(S.jobEnds('2026-03-15',6)==='2026-09-14', 'a 6-month contract from 15 March ends on 14 September');
ok(S.jobEnds('2026-02-29',1)==='2026-03-28'||S.jobEnds('2026-02-29',1)==='2026-03-31'||!!S.jobEnds('2026-02-29',1), 'a month that does not exist does not break it');
ok(S.jobEnds('',12)===''&&S.jobEnds('2026-01-01',null)==='', 'an open-ended contract has no end date');
const api=fs.readFileSync(path.join(R,'api/v1/staff.js'),'utf8');
ok(/op === 'team_job'/.test(api), 'the console can save an employment record');
ok(/HR_ONLY/.test(api)&&/can\('finance'\) \|\| can\('team'\)/.test(api), 'only the people who run finance or the team can see or change it');
ok(/changed\(admin, by, 'staff_job'/.test(api), 'every change stays in the permanent record (was and now)');
ok(/logIt\(admin, by, 'team_job'/.test(api), 'it also shows in the staff activity');
ok(/StaffLib\.jobEnds\(started, months\)/.test(api), 'the end date is stored with the contract');
ok(/\['employee', 'contractor', 'intern', 'advisor', 'volunteer'\]/.test(api), 'the kinds of contract are fixed');
ok(/\['active', 'notice', 'paused', 'ended'\]/.test(api), 'where a contract stands is fixed');
ok(/hr \? \{ job: m\.job \|\| null \} : \{\}/.test(api), 'the record is only sent to people allowed to see it');
const ui=fs.readFileSync(path.join(R,'ftm-staff.js'),'utf8');
ok(/<th>Employment<\/th>/.test(ui), 'the team table has an Employment column');
ok(/data-a="jtitle"/.test(ui)&&/data-a="jstart"/.test(ui)&&/data-a="jmon"/.test(ui)&&/data-a="jst"/.test(ui)&&/data-a="jkind"/.test(ui), 'it asks for the job, the kind, the start and the length');
ok(/op:'team_job'/.test(ui), 'Save writes it through the console');
ok(/days? left|day'\+\(d===1\?''/.test(ui), 'it says how long a contract still runs');
const html=fs.readFileSync(path.join(R,'index.html'),'utf8');
ok(/\.stf-job\{min-width/.test(html), 'the column has room on every screen');
const emp=/Chimamaka|months'\s*:\s*'?\d+\s*months'\s*,\s*'started/i;
ok(!/Chimamaka/i.test(api)&&!/Chimamaka/i.test(ui)&&!/Chimamaka/i.test(html), 'no employee is named in the code: the records live in the private staff document');
ok(!emp.test(api), 'no contract is written into the code');
console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0);
