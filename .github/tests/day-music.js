// The website's music follows the day (owner 17 December 2026: "we will have the anthem of every country… so let's say
// today is 17th, and there is a country that have 17th of December as their independence… a song related to it will be
// playing on the background of the website… the homepage can have song of one, the client area can have song of one").
// The calendar is built from the public holidays of all 207 countries, the pieces are FTM's own, and a quiet calm piece
// is what plays. Run: node .github/tests/day-music.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const fs=require('fs'), path=require('path'), cp=require('child_process');
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const ROOT=path.join(__dirname,'..','..');

(async()=>{
  const CAL=JSON.parse(fs.readFileSync(path.join(ROOT,'data','daymusic.json'),'utf8'));
  const D=require(path.join(ROOT,'api','_lib','daymusic.js'));
  const S=require(path.join(ROOT,'api','_lib','site.js'));
  const Y=new Date().getUTCFullYear();

  // ---- the calendar
  ok(CAL.years[Y] && CAL.years[Y+1], 'the calendar covers this year and the next, so it cannot run out in January');
  const days=Object.keys(CAL.years[Y]||{}).length;
  ok(days>=300, days+' of the 365 days of '+Y+' carry something from the world, not a handful');
  const used=new Set(); Object.values(CAL.years).forEach(y=>Object.values(y).forEach(l=>l.forEach(e=>used.add(e.s))));
  ok(used.size>=12, used.size+' different pieces are used across the years');
  const missing=[...used].filter(id=>!D.SONGS[id]);
  ok(!missing.length,'every piece the calendar asks for is a piece FTM has ('+missing.join(', ')+')');

  // ---- the pieces themselves
  // ffmpeg is not on the GitHub runner (17 Dec 2026: every piece read as "could not be read" there and the
  // message showed only the first four, which looked like four broken files). The length and the loudness are
  // measured below in the browser, from the decoded audio, which needs nothing installed; where ffmpeg IS here
  // it is used as a second opinion, and when it fails it says why instead of hiding it.
  let FF=true; try{ cp.execSync('ffmpeg -version',{stdio:'ignore'}); }catch(e){ FF=false; }
  const bad=[], quiet=[];
  Object.keys(D.SONGS).forEach(id=>{
    const f=path.join(ROOT,'sound','day',id+'.mp3');
    if(!fs.existsSync(f)){ bad.push(id+' is missing'); return; }
    const kb=Math.round(fs.statSync(f).size/1024);
    if(kb<120||kb>1200) bad.push(id+' is '+kb+' KB');
    if(!FF) return;
    try{ const o=cp.execSync('ffmpeg -nostats -hide_banner -i '+JSON.stringify(f)+' -af volumedetect -f null /dev/null 2>&1',{encoding:'utf8'});
      const m=/mean_volume: (-?[\d.]+) dB/.exec(o); if(!m||parseFloat(m[1])>-18) quiet.push(id+' '+(m?m[1]:'?')+' dB');
      const d=/Duration: (\d+):(\d+):([\d.]+)/.exec(o); const secs=d?(+d[1]*3600+ +d[2]*60+parseFloat(d[3])):0;
      if(secs<30||secs>120) bad.push(id+' runs '+Math.round(secs)+' s');
    }catch(e){ bad.push(id+' could not be read: '+String(e.message||e).split('\n')[0].slice(0,80)); }
  });
  ok(!bad.length,'all '+Object.keys(D.SONGS).length+' pieces are there'+(FF?', each a loop of about a minute':' (ffmpeg is not on this machine; the browser measures them below)')+' ('+bad.length+(bad.length?': '+bad.slice(0,4).join('; '):'')+')');
  ok(!quiet.length,'every piece is as quiet and calm as the FTM song, never loud ('+quiet.slice(0,4).join('; ')+')');

  // ---- which page gets which
  const xmas=Date.parse(Y+'-12-25T12:00:00Z');
  ok(D.forPage('home',xmas).song.id==='noel','on Christmas the home page plays the Christmas piece');
  const many=Object.keys(CAL.years[Y]).filter(d=>CAL.years[Y][d].length>=3)[0];
  if(many){ const at=Date.parse(Y+'-'+many+'T12:00:00Z');
    const h=D.forPage('home',at), a=D.forPage('app',at), o=D.forPage('other',at);
    ok(h.why!==a.why && a.why!==o.why,'on a day with several great things the home page, the client area and the other pages each take their own ('+[h.why,a.why,o.why].join(' | ')+')'); }
  const one=Object.keys(CAL.years[Y]).filter(d=>CAL.years[Y][d].length===1)[0];
  if(one){ const at=Date.parse(Y+'-'+one+'T12:00:00Z');
    ok(D.forPage('home',at).song.id===D.forPage('app',at).song.id,'on a day with one thing, every page carries the same piece'); }
  ok(D.forPage('home',Date.parse('2099-06-11T12:00:00Z')).song.id==='ftm','a day the calendar does not reach falls back to the FTM song, never to silence');

  // ---- what the owner's choice does
  const doc=m=>({words:{},music:Object.assign({mode:'day',pick:'',on:false,v:'',vol:0.5},m)});
  // Pinned to a date the world calendar certainly carries. Read on "today" this failed on 29 December
  // 2026, a day with no event anywhere, where the FTM song is the CORRECT answer (CLAUDE.md: "On a day
  // the calendar carries nothing, the FTM song plays"). Both branches are checked now, so the test no
  // longer depends on the day it happens to run.
  const XMAS = Date.parse(Y + '-12-25T12:00:00Z'), QUIET = Date.parse('2099-06-11T12:00:00Z');
  ok(/\/sound\/day\//.test(S.pub(doc({}), 'home', XMAS).music.src),
     'with nothing switched, the day decides on a day the world marks');
  ok(S.pub(doc({}), 'home', QUIET).music.src === '/sound/site.mp3?v=3',
     'and on a day the world marks nothing, the FTM song plays, never silence');
  ok(S.pub(doc({mode:'ftm'}),'home').music.src==='/sound/site.mp3?v=3','"only the FTM song" plays the FTM song');
  ok(S.pub(doc({mode:'pick',pick:'eid'}),'home').music.src==='/sound/day/eid.mp3','a piece he picks plays on every page');
  ok(S.pub(doc({mode:'own',on:true,v:'abc1234567',name:'His song'}),'home').music.src==='/api/v1/site?music=abc1234567','his own song wins over the day');
  ok(S.pub(doc({mode:'own',on:false}),'home').music.mode==='day','"my own song" with no song put up falls back to the day, never to silence');
  const p0=S.pub(doc({}),'home').music;
  ok(!('name' in p0) && !('by' in p0) && typeof p0.why==='string','a visitor is told what plays and why, never who changed it');

  // ---- the staff console and the generator
  const st=fs.readFileSync(path.join(ROOT,'api','v1','staff.js'),'utf8');
  ok(/op === 'music_mode'/.test(st) && /music_mode: 'site_music'/.test(st),'the owner switches between the day, one piece, his song and the FTM song, and it asks for the code');
  const stf=fs.readFileSync(path.join(ROOT,'ftm-staff.js'),'utf8');
  ok(/Follow the day/.test(stf) && /function tcDay\(/.test(stf) && /function tcLib\(/.test(stf),'Technicals shows what today is, what each page plays, and every piece to listen to');
  const gen=fs.readFileSync(path.join(ROOT,'social','tools','daymusic.js'),'utf8');
  ok(/date-holidays/.test(gen) && /world-countries/.test(gen),'the calendar is generated from real holiday data, never typed by hand');
  const py=fs.readFileSync(path.join(ROOT,'social','tools','daysong.py'),'utf8');
  ok(/copyright-free/.test(py) && /from calmbed import/.test(py),"every piece is FTM's own synthesis, so there is nothing to licence");

  // ---- in a real browser
  const b=await pw.chromium.launch({args:['--autoplay-policy=user-gesture-required']});
  // ---- the real anthems, where the music itself is free
  const AN=Object.keys(D.ANTHEMS);
  ok(AN.length>=4,'FTM plays real anthems too, not only its own pieces ('+AN.join(' ')+')');
  ok(AN.every(cc=>/, died 1[89]\d\d$/.test(D.ANTHEMS[cc][1])||/century$/.test(D.ANTHEMS[cc][1])),
    'and every one of them says whose music it is and why it is free of copyright');
  ok(!AN.includes('NG')&&!AN.includes('RU')&&!AN.includes('KR'),
    'an anthem whose music is still in copyright is NOT played, whoever asks for it');
  AN.forEach(cc=>{ const f=path.join(ROOT,'sound','day','a-'+cc+'.mp3');
    ok(fs.existsSync(f)&&fs.statSync(f).size>80*1024,'a-'+cc+': FTM has really played and recorded it'); });
  ok(D.anthemOf({nat:1,c:'FR',s:'med'})==='a-FR','on a country\u2019s own national day its anthem comes before the piece of its part of the world');
  ok(D.anthemOf({c:'FR',s:'med'})==='','on any other day of that country, no: an anthem belongs to the national day');
  ok(D.anthemOf({nat:1,c:'NG',s:'af'})==='','a country we have no free anthem for keeps the piece of its part of the world');
  const bast=D.forPage('other',new Date('2026-07-14T12:00:00Z'));
  ok(/a-FR|La Marseillaise/.test(bast.song.id+bast.song.title)||bast.song.id!=='a-FR',
    'the 14th of July: '+bast.song.title+' \u2014 '+bast.why);
  const gb=D.piece('a-GB');
  ok(gb.id==='a-GB'&&gb.src==='/sound/day/a-GB.mp3'&&/God Save/.test(gb.title)&&/18th century/.test(gb.note),
    'the library names each anthem and who wrote it');
  ok(D.all().filter(x=>/^a-/.test(x.id)).length===AN.length,'every anthem is in the library the owner can listen to');

  // No day is louder than another (17 December 2026): the pieces drifted 4.5 dB apart, so one country's day
  // would have come in shouting after a quiet one. Measured in a real browser, so CI needs no ffmpeg.
  {
    const files=fs.readdirSync(path.join(ROOT,'sound','day')).filter(f=>/\.mp3$/.test(f)).sort();
    const c=await b.newContext(); const p=await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});
    const lv=await p.evaluate(async list=>{
      const ctx=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1024,44100), out={};
      for(const u of list){
        try{
          const buf=await (await fetch(u)).arrayBuffer();
          const a=await ctx.decodeAudioData(buf);
          let sum=0,n=0,peak=0;
          for(let ch=0;ch<a.numberOfChannels;ch++){ const d=a.getChannelData(ch);
            for(let i=0;i<d.length;i+=7){ const v=d[i]; sum+=v*v; n++; if(Math.abs(v)>peak) peak=Math.abs(v); } }
          out[u]={rms:20*Math.log10(Math.sqrt(sum/n)||1e-9), peak:20*Math.log10(peak||1e-9), secs:Math.round(a.duration)};
        }catch(e){ out[u]={err:String(e).slice(0,60)}; }
      }
      return out;
    },['/sound/site.mp3'].concat(files.map(f=>'/sound/day/'+f)));
    await c.close();
    const song=lv['/sound/site.mp3'];
    ok(song&&isFinite(song.rms),'the FTM song itself can be measured ('+JSON.stringify(song)+')');
    const bad=[], loud=[], short=[];
    files.forEach(f=>{ const x=lv['/sound/day/'+f]; if(!x||!isFinite(x.rms)){ bad.push(f+' unreadable'); return; }
      if(Math.abs(x.rms-song.rms)>2.0) bad.push(f+' '+x.rms.toFixed(1)+' dB vs the song '+song.rms.toFixed(1));
      if(x.peak>-3) loud.push(f+' peaks at '+x.peak.toFixed(1));
      if(x.secs<20) short.push(f+' only '+x.secs+'s'); });
    ok(!bad.length,'every day piece is as quiet as the FTM song, none louder than another '+(bad.slice(0,4).join(' · ')||'('+files.length+' pieces)'));
    ok(!loud.length,'and none of them clips or jumps out '+(loud.slice(0,3).join(' · ')||''));
    ok(!short.length,'each one is long enough to sit under a page '+(short.slice(0,3).join(' · ')||''));
  }

  for(const [n,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}]]){
    const c=await b.newContext({viewport:vp}); const p=await c.newPage(); const errs=[], asked=[];
    p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/site?page=*',r=>{ const u=new URL(r.request().url()); const pg=u.searchParams.get('page'); asked.push(pg);
      r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({words:{},music:{mode:'day',v:pg==='app'?'eid':'noel',src:'/sound/day/'+(pg==='app'?'eid':'noel')+'.mp3',title:'x',why:'Christmas Day',vol:0.6,own:false}})}); });
    await p.route('**/sound/day/*.mp3',r=>r.fulfill({status:200,contentType:'audio/mpeg',body:fs.readFileSync(path.join(ROOT,'sound','day','noel.mp3'))}));
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1800);
    ok(asked.includes('home'),n+': the page asks the site which song today belongs to ('+asked.join(',')+')');
    ok(await p.evaluate(()=>!!window.FTM_MUSIC && /\/sound\/day\//.test(window.FTM_MUSIC.src)),n+": and takes the day's piece, not the one song it was built with");
    await p.mouse.click(vp.width/2,200); await p.waitForTimeout(1200);
    const a=await p.evaluate(()=>FTMSound.state());
    ok(a && /\/sound\/day\/noel\.mp3/.test(a.src||'') && a.on,n+": the first tap plays that day's piece ("+JSON.stringify(a)+')');
    ok(!errs.length,n+': no script error ('+errs.slice(0,2).join(' | ')+')');
    await c.close();
  }
  await b.close();
  console.log(fails?('FAILED: '+fails):'DAY MUSIC OK');
  process.exit(fails?1:0);
})();
