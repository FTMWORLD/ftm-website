// Community feed (owner 1 Dec 2026): liking, voting or saving a post far down the feed keeps the reader on the same post (no jump back
// to the first post) and a playing video keeps playing; every video and photo post has a "Save to your phone" button that saves the
// file. Real api/v1/community.js on an in-memory stand-in for Supabase. Run: node .github/tests/feed-like.js (site on :8765)
const path=require('path'), Module=require('module'), orig=Module._load;
const {chromium}=(()=>{try{return require('playwright');}catch(e){return require('/opt/node-tools/node_modules/playwright');}})();
const files={}, users={tokA:{id:'00000000-0000-4000-8000-00000000000a'},tokB:{id:'00000000-0000-4000-8000-00000000000b'}};
const fake={createClient:()=>({auth:{getUser:async t=>({data:{user:users[t]||null}})},
  from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{products:['auto']}})})})}),
  storage:{getBucket:async()=>({error:null}),createBucket:async()=>({}),from:()=>({download:async p=>files[p]?{data:{text:async()=>files[p].toString(),arrayBuffer:async()=>files[p]}}:{error:{message:'nf'}},upload:async(p,b)=>{files[p]=Buffer.isBuffer(b)?b:Buffer.from(String(b));return {};}})}})};
Module._load=function(r,...a){ if(r==='@supabase/supabase-js') return fake; return orig.call(this,r,...a); };
process.env.SUPABASE_SERVICE_ROLE_KEY='test';
const H=require(path.join(__dirname,'../../api/v1/community.js'));
const BASE=process.argv[2]||'http://localhost:8765';
const tab=(p,t)=>p.click('#cTabs [data-tab="'+t+'"]');
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
async function open(b,tok,name){
  const p=await b.newPage(global.VP||{viewport:{width:1280,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
  await p.route('**/api/v1/**',async r=>{ const u=r.request().url();
    if(u.includes('/api/v1/community?postimg=')){ const d=files['posts/'+decodeURIComponent(u.match(/postimg=([^&]+)/)[1])+'.jpg']; return d?r.fulfill({status:200,contentType:'image/jpeg',body:d}):r.fulfill({status:404,body:''}); }
    if(u.includes('/api/v1/community?avatar=')){ const d=files['avatars/'+decodeURIComponent(u.match(/avatar=([^&]+)/)[1])+'.jpg']; return d?r.fulfill({status:200,contentType:'image/jpeg',body:d}):r.fulfill({status:404,body:''}); }
    if(u.includes('/api/v1/community')){ const auth=r.request().headers()['authorization']||''; const body=JSON.parse(r.request().postData()||'{}');
      const out=await new Promise(res=>{ const rs={s:200,status(c){this.s=c;return this;},json(j){res([this.s,j]);},end(){res([this.s,{}]);}}; H({method:'POST',headers:{authorization:auth},body},rs); });
      return r.fulfill({status:out[0],contentType:'application/json',body:JSON.stringify(out[1])}); }
    if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000'+(tok==='tokA'?'a1':'b1'),account_number:tok==='tokA'?'1001':'1002',currency:'USD',balance:'500',equity:'500',display_status:'ACTIVE',status_reason:'OK',is_trading:true,deposits:'500',withdrawals:'0'}]})});
    if(u.includes('/billing')) return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE","plan":"ANNUAL"}'});
    return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"positions":[],"history":[]}'}); });
  await p.goto(BASE+'/'); await p.waitForTimeout(700);
  await p.evaluate(([tok,name])=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve(tok),signOut:()=>Promise.resolve()}); F.session={email:name.toLowerCase()+'@x.com',products:['auto'],name:name}; },[tok,name]);
  await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(1200);
  await p.evaluate(()=>FTM.showView('community')); await p.waitForTimeout(900);
  p.errs=errs; return p;
}

(async()=>{
  if(H._sched) H._sched().length=0;
  const now=Date.now(), posts=[];
  for(let i=0;i<12;i++) posts.push({id:'p'+i,a:'ftm',ftm:true,x:'Post number '+i+' — '+'some words about the day. '.repeat(6),t:new Date(now-i*3600e3).toISOString(),lk:[],c:[]});
  posts[3].vid={src:'/social/posts/v2/vid-2026-12-01-nov-nc.mp4',poster:'/social/posts/v2/vid-2026-12-01-nov-cover.jpg'}; posts[3].poll={o:[{t:'Keep watching',v:[]},{t:'Start with FTM today',v:[]}]};
  files['posts.json']=Buffer.from(JSON.stringify({posts}));
  const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
  for(const [label,vp] of [['laptop',{viewport:{width:1280,height:900}}],['phone',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'}]]){
    global.VP=vp; const p=await open(b,label==='laptop'?'tokA':'tokB',label==='laptop'?'Ada':'Ben'); await tab(p,'feed'); await p.waitForTimeout(1500);
    await p.route('**/social/posts/**',r=>r.fulfill({status:200,contentType:r.request().url().endsWith('.mp4')?'video/mp4':'image/jpeg',body:Buffer.alloc(2048,1)}));
    const n=await p.evaluate(()=>document.querySelectorAll('#fdList>[data-pid]').length);
    ok(n>=10,'['+label+'] the feed shows the posts ('+n+')');
    // put post 8 in the middle of the screen, then like it
    const at=async id=>p.evaluate(id=>{ const a=document.querySelector('#fdList>[data-pid="'+id+'"]'); return a?Math.round(a.getBoundingClientRect().top):null; },id);
    await p.evaluate(()=>document.querySelector('#fdList>[data-pid="p8"]').scrollIntoView({block:'center'})); await p.waitForTimeout(300);
    const t0=await at('p8'), y0=await p.evaluate(()=>{ let e=document.querySelector('#fdList').parentNode; while(e&&e!==document.body&&!(e.scrollHeight>e.clientHeight+2&&/auto|scroll/.test(getComputedStyle(e).overflowY))) e=e.parentNode; return e&&e!==document.body?e.scrollTop:scrollY; });
    await p.evaluate(()=>document.querySelector('#fdList>[data-pid="p8"] [data-like]').click()); await p.waitForTimeout(900);
        const t1=await at('p8'), liked=await p.evaluate(()=>document.querySelector('#fdList>[data-pid="p8"] [data-like]').classList.contains('on')||/1/.test(document.querySelector('#fdList>[data-pid="p8"] [data-like]').textContent));
    ok(t0!==null&&Math.abs(t1-t0)<=3&&y0>200,'['+label+'] liking post 8 keeps it where it was ('+t0+' -> '+t1+'), no jump to the first post');
    ok(liked,'['+label+'] the like is shown on post 8');
    // a "playing" video is the same element after a like elsewhere and a vote on its own post
    await p.evaluate(()=>{ const v=document.querySelector('#fdList>[data-pid="p3"] .fd-vid video'); v._mark='kept'; v.scrollIntoView({block:'center'}); }); await p.waitForTimeout(200);
    const t3=await at('p3');
    await p.evaluate(()=>document.querySelector('#fdList>[data-pid="p2"] [data-like]').click()); await p.waitForTimeout(500);
    await p.evaluate(()=>document.querySelector('#fdList>[data-pid="p3"] [data-vote="1"]').click()); await p.waitForTimeout(700);
    const kept=await p.evaluate(()=>{ const v=document.querySelector('#fdList>[data-pid="p3"] .fd-vid video'); return v&&v._mark==='kept'; });
    ok(kept,'['+label+'] the video stays the same player (keeps playing) after a like on another post and a vote on its own post');
    const t4=await at('p3'); ok(Math.abs(t4-t3)<=40,'['+label+'] voting keeps the video post in view ('+t3+' -> '+t4+')');
    // save to phone
    const btn=await p.evaluate(()=>{ const d=document.querySelector('#fdList>[data-pid="p3"] .fd-vid [data-dl]'); if(!d) return null; const r=d.getBoundingClientRect(), v=d.parentNode.getBoundingClientRect(); return {lbl:d.getAttribute('aria-label'),inside:r.right<=v.right+1&&r.top>=v.top-1,src:d.getAttribute('data-dl')}; });
    ok(btn&&btn.lbl==='Save to your phone'&&btn.inside&&/vid-2026-12-01-nov-nc\.mp4/.test(btn.src),'['+label+'] the video has a "Save to your phone" button on it '+JSON.stringify(btn));
    if(label==='laptop'){ const dl=p.waitForEvent('download',{timeout:8000}).catch(()=>null); await p.evaluate(()=>document.querySelector('#fdList>[data-pid="p3"] .fd-vid [data-dl]').click()); const d=await dl; ok(d&&/\.mp4$/.test(d.suggestedFilename()),'['+label+'] tapping it saves the video file ('+(d&&d.suggestedFilename())+')'); }
    else { await p.evaluate(()=>{ window.__shared=null; navigator.canShare=()=>true; navigator.share=o=>{ window.__shared=o.files&&o.files[0]&&o.files[0].name; return Promise.resolve(); }; }); await p.evaluate(()=>document.querySelector('#fdList>[data-pid="p3"] .fd-vid [data-dl]').click()); await p.waitForTimeout(800);
      const sh=await p.evaluate(()=>window.__shared); ok(sh==='FTM-video.mp4','['+label+'] on a phone it opens the share sheet with the video, so it can be saved to Photos ('+sh+')'); }
    ok(!p.errs.length,'['+label+'] no script errors '+p.errs.join(' | '));
    await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'FEED OK'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
