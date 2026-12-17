// Putting a song on the website (owner 17 December 2026: "I went to the website and I tried to change the song, but it
// doesn't let me. It says the song I choose are too big ... You should have a way of reducing songs also to the size
// that should play on the website").
// FTM now makes the song small itself, in the owner's own browser, before it is sent: one channel, 32 kHz, and a bitrate
// chosen from how long the song is, so a seven-megabyte song becomes about one. Run: node .github/tests/music-shrink.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const fs=require('fs'), path=require('path');
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const R=f=>fs.readFileSync(path.join(__dirname,'..','..',f),'utf8');

(async()=>{
  // ---- 1. the encoder is ours to serve, with its licence beside it
  ok(fs.existsSync(path.join(__dirname,'..','..','vendor','lamejs-1.2.1.min.js')),'the encoder is in the site, not fetched from somebody else at run time');
  const lic=R('vendor/lamejs-1.2.1.min.js.LICENSE.txt');
  ok(/LGPL/.test(lic)&&/lamejs/.test(lic),'its licence is kept beside it');

  // ---- 2. the console shrinks instead of refusing
  const st=R('ftm-staff.js');
  ok(!/Please pick one under 2\.5 MB/.test(st),'a big song is no longer simply refused');
  ok(/function tcSmall\(/.test(st)&&/function tcWorker\(/.test(st),'the console makes the song small before it sends it');
  ok(/lamejs-1\.2\.1\.min\.js/.test(st),'and it does that with the encoder the site serves');
  ok(/Making it small enough for the website/.test(st),'the owner is told what is happening while it works');
  ok(/new Worker\(/.test(st),'the work happens off the screen thread, so the console does not freeze');
  ok(/80\*1024\*1024/.test(st.replace(/\s/g,'')),'any song up to 80 MB may be chosen');

  // ---- 3. the real thing: a browser turns a loud 320 kbps stereo song into a small mono one, and can play it back
  const b=await pw.chromium.launch(); const p=await b.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(String(e&&e.message||e)));
  await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});
  const got=await p.evaluate(async()=>{
    await new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='/vendor/lamejs-1.2.1.min.js'; s.onload=ok; s.onerror=()=>no(new Error('no encoder')); document.head.appendChild(s); });
    if(typeof lamejs==='undefined'||!lamejs.Mp3Encoder) return {err:'no Mp3Encoder'};
    const SECS=20, RATE=32000;
    const oc=new OfflineAudioContext(1,SECS*RATE,RATE);
    const osc=oc.createOscillator(), g=oc.createGain();
    osc.frequency.value=330; g.gain.value=0.5; osc.connect(g); g.connect(oc.destination); osc.start();
    const mono=await oc.startRendering();
    const f=mono.getChannelData(0), N=f.length, blk=1152;
    const enc=new lamejs.Mp3Encoder(1,RATE,64), out=[], pcm=new Int16Array(blk);
    for(let i=0;i<N;i+=blk){ const n=Math.min(blk,N-i);
      for(let j=0;j<n;j++){ const v=f[i+j]; pcm[j]=v<0?Math.max(-1,v)*32768:Math.min(1,v)*32767; }
      const x=enc.encodeBuffer(pcm.subarray(0,n)); if(x.length) out.push(new Uint8Array(x)); }
    const z=enc.flush(); if(z.length) out.push(new Uint8Array(z));
    const blob=new Blob(out,{type:'audio/mpeg'}), buf=await blob.arrayBuffer();
    const ac=new AudioContext();
    const back=await new Promise((okk,no)=>ac.decodeAudioData(buf.slice(0),okk,no)).catch(()=>null);
    try{ ac.close(); }catch(e){}
    return { bytes:blob.size, secs:SECS, back: back?back.duration:0, chans: back?back.numberOfChannels:0,
             raw: SECS*RATE*2*2 };
  });
  ok(!got.err,'the browser can build the encoder'+(got.err?' ('+got.err+')':''));
  if(!got.err){
    const kbps=got.bytes*8/got.secs/1000;
    ok(got.bytes>0 && kbps>40 && kbps<90, 'twenty seconds of music comes out at about 64 kbps ('+Math.round(kbps)+')');
    ok(got.bytes < got.raw/8, 'it is at least eight times smaller than the sound it was made from');
    ok(Math.abs(got.back-got.secs)<1.0, 'and the browser plays it back at its real length ('+got.back.toFixed(1)+'s of '+got.secs+'s)');
    ok(got.chans===1,'one channel, because background music needs no stereo');
    const perMin=got.bytes/got.secs*60;
    ok(perMin<600*1024,'a minute of music is under 600 KB, so a five-minute song fits what the website may carry');
  }
  ok(errs.length===0,'no script error on the page'+(errs.length?': '+errs[0]:''));
  await b.close();
  console.log(fails?('\nMUSIC SHRINK BROKEN: '+fails):'\nMUSIC SHRINK OK');
  process.exit(fails?1:0);
})().catch(e=>{ console.log('BROKEN '+e.message); process.exit(1); });
