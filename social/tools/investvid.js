// Homepage "FTM Investment" banner as a living photo (owner 1 Dec 2026: "make it a video"): a slow push-in toward the tablet and,
// on its screen, the FTM equity curve drawing itself upward. 16 s seamless loop, no audio (the site's own music plays with it).
// node social/tools/investvid.js  -> invest-consult.mp4, .webm (browsers without H.264) + invest-consult-poster.jpg in the site root
const {chromium}=require('playwright'), fs=require('fs'), path=require('path'), {execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'../..'), TMP=fs.mkdtempSync('/tmp/claude-0/invv-'), FPS=30, T=16, W=1200, H=997;
const html=`<!doctype html><html><body style="margin:0;background:#000"><canvas id="c" width="${W}" height="${H}"></canvas><script>
const c=document.getElementById('c'),g=c.getContext('2d'),im=new Image();im.src='data:image/jpeg;base64,${fs.readFileSync(path.join(ROOT,'invest-consult.jpg')).toString('base64')}';
const SCR='rgb(20,28,51)', GOLD='#E3B62F', P=[[0,.18],[.12,.24],[.22,.2],[.34,.36],[.45,.33],[.57,.5],[.68,.46],[.8,.68],[.9,.72],[1,.92]];
const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
window.draw=function(t){
  const s=1+.055*(.5-.5*Math.cos(2*Math.PI*t/${T})), cx=770, cy=640;
  g.setTransform(1,0,0,1,0,0); g.fillStyle='#000'; g.fillRect(0,0,${W},${H});
  g.setTransform(s,0,0,s,cx*(1-s),cy*(1-s)); g.drawImage(im,0,0,${W},${H});
  g.save(); g.translate(765,662); g.rotate(-.03);
  const bw=250, bh=118, x0=-bw/2, y0=-bh/2;
  const fe=g.createLinearGradient(x0-14,0,x0+bw+14,0); fe.addColorStop(0,'rgba(20,28,51,0)'); fe.addColorStop(.06,SCR); fe.addColorStop(.94,SCR); fe.addColorStop(1,'rgba(20,28,51,0)');
  g.fillStyle=fe; g.fillRect(x0-14,-26,bw+28,52);
  const k=t%8, p=k<5?ease(k/5):1, a=k<6.6?1:Math.max(0,1-(k-6.6)/1.1);
  g.globalAlpha=a*.35; g.strokeStyle='rgba(255,255,255,.18)'; g.lineWidth=1; for(const yy of [.33,.66]){ g.beginPath(); g.moveTo(x0,y0+bh*yy); g.lineTo(x0+bw,y0+bh*yy); g.stroke(); }
  g.globalAlpha=a; const X=u=>x0+u*bw, Y=v=>y0+bh-v*bh;
  const pts=[]; for(let i=0;i<P.length;i++){ if(P[i][0]<=p) pts.push(P[i]); else { const q=P[i-1], f=(p-q[0])/(P[i][0]-q[0]); pts.push([p,q[1]+(P[i][1]-q[1])*f]); break; } }
  if(pts.length>1){
    const ar=g.createLinearGradient(0,y0,0,y0+bh); ar.addColorStop(0,'rgba(227,182,47,.32)'); ar.addColorStop(1,'rgba(227,182,47,0)');
    g.beginPath(); g.moveTo(X(pts[0][0]),Y(0)); pts.forEach(q=>g.lineTo(X(q[0]),Y(q[1]))); g.lineTo(X(pts[pts.length-1][0]),Y(0)); g.closePath(); g.fillStyle=ar; g.fill();
    g.shadowColor='rgba(227,182,47,.8)'; g.shadowBlur=10; g.strokeStyle=GOLD; g.lineWidth=4; g.lineJoin='round'; g.lineCap='round';
    g.beginPath(); pts.forEach((q,i)=>i?g.lineTo(X(q[0]),Y(q[1])):g.moveTo(X(q[0]),Y(q[1]))); g.stroke(); g.shadowBlur=0;
    g.fillStyle=GOLD; P.forEach((q,i)=>{ if(q[0]<=p&&i%3===0) { g.beginPath(); g.arc(X(q[0]),Y(q[1]),4.5,0,7); g.fill(); } });
    const e=pts[pts.length-1], pu=.5+.5*Math.sin(t*6); g.fillStyle='rgba(227,182,47,'+(.35*pu)+')'; g.beginPath(); g.arc(X(e[0]),Y(e[1]),9+5*pu,0,7); g.fill();
    g.fillStyle='#fff'; g.beginPath(); g.arc(X(e[0]),Y(e[1]),4,0,7); g.fill();
  }
  g.restore();
};
</script></body></html>`;
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:W,height:H}});
  await p.setContent(html); await p.waitForFunction(()=>document.querySelector('canvas')&&window.draw&&(()=>{const i=new Image();return true})()); await p.waitForTimeout(500);
  const N=FPS*T; for(let i=0;i<N;i++){ await p.evaluate(t=>draw(t),i/FPS); await (await p.$('#c')).screenshot({path:path.join(TMP,'f'+String(i).padStart(4,'0')+'.png')}); }
  await p.evaluate(()=>draw(6)); await (await p.$('#c')).screenshot({path:path.join(TMP,'poster.png')}); await b.close();
  execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(FPS),'-i',path.join(TMP,'f%04d.png'),'-vf','scale=960:-2,format=yuv420p','-c:v','libx264','-preset','slow','-crf','27','-movflags','+faststart','-an',path.join(ROOT,'invest-consult.mp4')]);
  execFileSync('ffmpeg',['-loglevel','error','-y','-i',path.join(TMP,'poster.png'),'-vf','scale=960:-2','-q:v','4',path.join(ROOT,'invest-consult-poster.jpg')]);
  execFileSync('ffmpeg',['-loglevel','error','-y','-i',path.join(ROOT,'invest-consult.mp4'),'-c:v','libvpx-vp9','-b:v','0','-crf','40','-row-mt','1','-cpu-used','2','-an',path.join(ROOT,'invest-consult.webm')]);
  fs.rmSync(TMP,{recursive:true,force:true}); console.log('ok invest-consult.mp4', fs.statSync(path.join(ROOT,'invest-consult.mp4')).size);
})();
