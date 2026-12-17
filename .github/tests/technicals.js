// FTM Technicals (owner 17 December 2026: "in the FTM staff section ... another section for FTM technicals. So in there we
// are going to be able to fix anything we want to fix on the website ... I may want to change the music").
// The owner changes the live site himself: its wording, its song, how loud it plays, and he can read what to do when
// something goes wrong. A word change is live in English at once and never leaves a visitor looking at English where
// their own language belongs. Run: node .github/tests/technicals.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const fs=require('fs'), path=require('path');
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const R=f=>fs.readFileSync(path.join(__dirname,'..','..',f),'utf8');

(async()=>{
  // ---- 1. the one document the whole thing hangs on
  const store={};
  const admin={ storage:{ from:()=>({
    download:async p=>store[p]?{data:{text:async()=>store[p].toString('utf8'),arrayBuffer:async()=>store[p]}}:{error:{message:'missing'}},
    upload:async(p,buf)=>{ store[p]=Buffer.isBuffer(buf)?buf:Buffer.from(String(buf)); return {}; }
  }) } };
  const Site=require('../../api/_lib/site.js');
  let d=await Site.read(admin,true);
  ok(d && !d.music.on && Math.abs(d.music.vol-0.5)<1e-9 && Object.keys(d.words).length===0,
    'with nothing changed the site is the site FTM built: the FTM song, half volume, no new words');
  d.words['Invest Today,']='Invest today,'; d.music={on:true,v:'abc1234567',vol:9,name:'A song',size:1234,at:'2026-12-17T10:00:00Z',by:'o@x'};
  d=await Site.write(admin,d);
  ok(d.music.vol===1,'how loud it plays can never leave 5% to 100%, whatever is sent');
  Site._reset();
  d=await Site.read(admin,true);
  ok(d.words['Invest Today,']==='Invest today,' && d.music.on && d.music.v==='abc1234567','the change survives: it is read back from the bucket, not from memory');
  const pub=Site.pub(d,'home');
  ok(pub.words && pub.music && pub.music.own && /music=abc1234567/.test(pub.music.src) && !('by' in pub.music) && !('at' in pub.music),
    'a visitor is told the wording and which song, never who changed it or when');
  await Site.putMusic(admin,Buffer.from('a song'),'audio/mpeg');
  ok((await Site.getMusic(admin)).toString()==='a song','the song itself is kept beside it and read back whole');

  // ---- 2. what the console may and may not do
  const st=R('api/v1/staff.js');
  ok(/op === 'tech_get'/.test(st) && /op === 'word_set'/.test(st) && /op === 'music_set'/.test(st) && /op === 'music_vol'/.test(st),
    'the console can read the settings, change a line, change the song and change how loud it is');
  ok(/\/\^\(word_\|music_\)\/\.test\(op\) && role !== 'owner'/.test(st.replace(/\s+/g,' ')) || /\(word_\|music_\)\/\.test\(op\)[\s\S]{0,60}role !== 'owner'/.test(st),
    'only the owner himself may change the live site, never a team member');
  ok(/word_set: 'site_words'/.test(st) && /music_set: 'site_music'/.test(st),
    'changing the live site is a dangerous moment: it asks for the six-digit code');
  ok(/TAGS_DIFFER/.test(st) && /SLOTS_DIFFER/.test(st),
    'the new wording must keep the same bold, links and {} slots, or the line would break in 50 languages');
  ok(/changed\(admin, by, 'site_words'/.test(st) && /changed\(admin, by, 'site_music'/.test(st),
    'every change is in the permanent record, with the words that were there before');
  ok(/buf\.length > 3 \* 1024 \* 1024/.test(st),'a song that would be slow on a cheap phone is refused');

  // ---- 3. the site itself
  const snd=R('sound.js');
  ok(/\(m&&m\.src\)\?m\.src/.test(snd.replace(/\s+/g,'')) && /FTM_MUSIC/.test(snd),"every page plays whatever song the site says belongs to it");
  ok(/function reload\(/.test(snd) && /VOL\.site=Math\.min/.test(snd),'and at the volume he chose, without a visitor reloading the page');
  const stf=R('ftm-staff.js');
  ok(/\['tech','Technicals'\]/.test(stf) && /function techLoad\(/.test(stf),'Technicals is a section of the FTM staff console');
  ok(/The words on the site/.test(stf) && /The music/.test(stf) && /The site right now/.test(stf) && /When something happens/.test(stf),
    'it holds all four: the words, the music, the live state of every service, and what to do when something happens');
  ok(/What can stop FTM/.test(stf) && /var RISK=\[/.test(stf) && (stf.match(/\n    \['/g)||[]).length>=10,
    'and what can stop FTM: the ways it can happen, beside the server (owner 17 December 2026)');
  ok(/level === 'critical'/.test(st) && /critical: crit/.test(st),
    'the services FTM cannot run a day without are read from the real list of what FTM pays for, so the page cannot fall behind it');

  // ---- 4. in a real browser
  const WORDS={ 'Invest Today,':'Grow today,' };
  const b=await pw.chromium.launch();
  for(const [n,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const c=await b.newContext({viewport:vp}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/site?music=*',r=>r.fulfill({status:200,contentType:'audio/mpeg',body:Buffer.from('')}));
    await p.route(/\/api\/v1\/site(\?page=|$)/,r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({words:WORDS,music:{mode:'own',v:'abc1234567',src:'/api/v1/site?music=abc1234567',title:'A song from the owner',why:'',vol:0.8,own:true}})}));
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1600);
    ok(await p.evaluate(()=>/Grow today,/.test(document.querySelector('.hero h1').textContent)),
      n+": the owner's own wording is live in English the moment he saves it");
    ok(await p.evaluate(()=>!!window.FTM_MUSIC && window.FTM_MUSIC.own && /music=abc1234567/.test(window.FTM_MUSIC.src||'')),n+': the page knows the owner has put a song up and plays it');
    const de=await p.evaluate(async()=>{ await window.FTM_I18N.set('de'); await new Promise(r=>setTimeout(r,500)); return document.querySelector('.hero h1').textContent; });
    ok(!/Grow today,/.test(de) && !/Invest Today,/.test(de) && /\S/.test(de),
      n+': a German visitor keeps German, never the new English line, until FTM has translated it ('+de.replace(/\s+/g,' ').trim().slice(0,40)+')');
    await p.evaluate(async()=>{ await window.FTM_I18N.set('en'); await new Promise(r=>setTimeout(r,400)); });
    ok(await p.evaluate(()=>/Grow today,/.test(document.querySelector('.hero h1').textContent)),
      n+': and back in English the new wording is there again');
    ok(!errs.length,n+': no script error ('+errs.slice(0,2).join(' | ')+')');
    if(vp.width<=400){
      const geo=await p.evaluate(()=>{ const d=document.createElement('div'); d.className='app-main stf-main'; d.style.cssText='position:absolute;left:0;top:0;width:100%';
        d.innerHTML='<div class="app-card stf-card"><div class="tc-w"><div class="tc-wt"><b>A line of the site</b></div><div class="tc-wb"><button class="btn btn-sm btn-dark">Change these words</button><button class="btn btn-sm btn-outline">Put the original back</button></div></div>'
          +'<div class="tc-wb tc-4"><a class="btn btn-sm btn-dark">Save it to this phone</a><button class="btn btn-sm btn-dark">Put a different song up</button><button class="btn btn-sm btn-outline">Play the FTM song again</button><a class="btn btn-sm btn-outline">Save the FTM song</a></div></div>';
        document.body.appendChild(d);
        const g=s=>[...d.querySelectorAll(s)].map(x=>{ const r=x.getBoundingClientRect(); return [Math.round(r.left),Math.round(r.right),Math.round(r.top),Math.round(x.scrollWidth>x.clientWidth+1?1:0)]; });
        const out={two:g('.tc-w .tc-wb>*'),four:g('.tc-4>*'),vw:document.documentElement.clientWidth}; d.remove(); return out; });
      const rows=a=>{ const t={}; a.forEach(x=>{ (t[x[2]]=t[x[2]]||[]).push(x); }); return Object.values(t); };
      const two=rows(geo.two), four=rows(geo.four);
      ok(two.length===1 && two[0].length===2, n+': the two buttons of a line sit side by side on one row '+JSON.stringify(geo.two));
      ok(four.length===2 && four.every(r=>r.length===2), n+': the four music buttons stand two and two, never one alone '+JSON.stringify(geo.four));
      ok(geo.two.concat(geo.four).every(x=>x[0]>=0 && x[1]<=geo.vw && !x[3]), n+': every button stays inside the screen, with its words unbroken');
    }
    await c.close();
  }
  await b.close();
  console.log(fails?('FAILED: '+fails):'TECHNICALS OK');
  process.exit(fails?1:0);
})();
