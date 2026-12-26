// The FTM Telegram channel runs by itself (.github/workflows/telegram-auto.yml). On 26 December 2026 the 17:07 UTC
// results run never started, and the week's result would simply never have gone out: GitHub does not guarantee that a
// scheduled run happens at all, and the hourly run only posted the planned videos. So the hourly run now also posts a
// result that is owed and still unposted, from 18:05 Berlin and only on the same Berlin day, which turns a missed cron
// into minutes late instead of a week lost. This holds that behaviour, and the bounds on it, in place.
// Run: node .github/tests/telegram-catchup.js
const {execFile}=require('child_process'), http=require('http'), fs=require('fs'), os=require('os'), path=require('path');
const R=path.join(__dirname,'../..'); let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

// a stand-in for the site, so the figures are the test's own and nothing depends on a live read
const DAY={ok:true,last24:{pct:1.0},mtd:5.5,cal:[{date:'2026-12-24',pct:1.27},{date:'2026-12-22',pct:4.98}]};
const srv=http.createServer((q,s)=>{ s.writeHead(200,{'content-type':'application/json'}); s.end(JSON.stringify(DAY)); });

function run(when,seed){
  const f=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'tg-')),'sent.json');
  fs.writeFileSync(f,JSON.stringify(seed||[]));
  const env=Object.assign({},process.env,{DRY:'1',MODE_NOW:when,SENT:f,TOKEN:'x',
    SITE:'http://127.0.0.1:'+srv.address().port,
    http_proxy:'',https_proxy:'',HTTP_PROXY:'',HTTPS_PROXY:'',no_proxy:'127.0.0.1,localhost',NO_PROXY:'127.0.0.1,localhost'});
  return new Promise(res=>execFile('python3',[path.join(R,'social/tools/tgauto.py'),'sched'],{cwd:R,env,timeout:60000},
    (e,out,err)=>res((out||'')+(err||'')+(e?'\nEXIT '+e.message:''))));
}
const week=o=>/DRY sendMessage.*This week on FTM/.test(o), month=o=>/DRY sendMessage.*December on FTM/.test(o);

srv.listen(0,'127.0.0.1',async()=>{
  const sat=await run('2026-12-26T18:23');
  ok(week(sat),'a Saturday evening run posts the week when the 18:07 job never came');
  ok(/catch-up: the result for 2026-12-26/.test(sat),'and it says plainly that it is making up for a run that did not happen');
  ok(!/EXIT/.test(sat),'the run itself ends clean');

  ok(!week(await run('2026-12-26T17:40')),'before 18:05 Berlin it waits: the week is not closed yet');
  ok(week(await run('2026-12-26T23:23')),'late the same evening it still goes out');
  ok(!week(await run('2026-12-27T00:30')),'after midnight the week is dropped, never sent stale under a new day');
  ok(!week(await run('2026-12-23T18:23')),'on an ordinary weekday there is no result post at all (owner 9 December: Saturday only)');
  ok(!week(await run('2026-12-26T18:23',['results-2026-12-26'])),'and a result the 18:07 job already posted is never posted a second time');

  ok(month(await run('2027-01-01T18:23')),'on the 1st the month that ended is caught up the same way');

  const prod=fs.readFileSync(path.join(R,'social/tools/tgauto.py'),'utf8');
  ok(/def nowb\(\)/.test(prod) && /os\.environ\.get\('MODE_NOW'\)/.test(prod),'the clock has one source, so a run can be placed in time to test it');
  ok(/try: catchup\(\)/.test(prod),'the hourly run always reaches the catch-up, whatever the planned videos did');

  srv.close(); console.log(fails?'FAILED: '+fails:'TELEGRAM CATCHUP OK'); process.exit(fails?1:0);
});
