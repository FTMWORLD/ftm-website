// Homepage "Made for busy people" photo as a living video (owner 1 Dec 2026): a slow push-in, the green light on her phone
// pulses and a small wordless FTM notification (logo, green arrow, rising gold line) rises from the phone every 4 s.
// 12 s seamless loop, no audio (the site music plays). node social/tools/busyvid.js -> busy-people.mp4, .webm (browsers without H.264) + busy-people-poster.jpg
const {chromium}=require('playwright'), fs=require('fs'), path=require('path'), {execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'../..'), TMP=fs.mkdtempSync('/tmp/claude-0/busyv-'), FPS=30, T=12, W=1600, H=885;
const img=fs.readFileSync(path.join(ROOT,'busy-people.jpg')).toString('base64');
const html=`<!doctype html><html><body style="margin:0;background:#000"><canvas id="c" width="${W}" height="${H}"></canvas><script>
const c=document.getElementById('c'),g=c.getContext('2d'),im=new Image();im.src='data:image/jpeg;base64,${img}';
const GOLD='#E3B62F', NAVY='rgba(11,20,64,.92)', GREEN='#2ecc71';
function rr(x,y,w,h,r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }
function card(cx,cy,a,sc){ if(a<=0) return; g.save(); g.globalAlpha=a; g.translate(cx,cy); g.scale(sc,sc);
  const w=170,h=56; g.shadowColor='rgba(0,0,0,.35)'; g.shadowBlur=18; g.shadowOffsetY=6; rr(-w/2,-h/2,w,h,16); g.fillStyle=NAVY; g.fill(); g.shadowBlur=0; g.shadowOffsetY=0;
  g.lineWidth=1.5; g.strokeStyle='rgba(227,182,47,.7)'; g.stroke();
  rr(-w/2+10,-18,36,36,9); g.fillStyle='#1f3a9a'; g.fill(); g.strokeStyle=GOLD; g.lineWidth=3; g.lineJoin='round'; g.beginPath(); g.moveTo(-w/2+17,8); g.lineTo(-w/2+25,-1); g.lineTo(-w/2+31,4); g.lineTo(-w/2+39,-8); g.stroke();
  g.fillStyle=GREEN; g.beginPath(); g.moveTo(-14,8); g.lineTo(-4,-10); g.lineTo(6,8); g.closePath(); g.fill();
  g.strokeStyle=GOLD; g.lineWidth=3.2; g.lineCap='round'; g.beginPath(); const P=[[14,12],[30,6],[44,9],[58,-2],[70,1],[78,-12]]; P.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); g.stroke();
  g.fillStyle='#fff'; g.beginPath(); g.arc(78,-12,3.6,0,7); g.fill(); g.restore(); }
window.draw=function(t){
  const s=1+.04*(.5-.5*Math.cos(2*Math.PI*t/${T})), cx=1010, cy=400;
  g.setTransform(1,0,0,1,0,0); g.fillStyle='#000'; g.fillRect(0,0,${W},${H}); g.setTransform(s,0,0,s,cx*(1-s),cy*(1-s)); g.drawImage(im,0,0,${W},${H});
  const pu=.5-.5*Math.cos(2*Math.PI*t/1.5); g.fillStyle='rgba(46,204,113,'+(.45*(1-pu))+')'; g.beginPath(); g.arc(1042,437,5+11*pu,0,7); g.fill();
  const k=t%4, e=k<1.1?1-Math.pow(1-k/1.1,3):1, a=k<.3?k/.3:k<2.9?1:Math.max(0,1-(k-2.9)/.8);
  card(1000,300-48*e,a,.85+.15*e);
};
</script></body></html>`;
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:W,height:H}});
  await p.setContent(html); await p.waitForFunction(()=>window.draw); await p.waitForTimeout(600);
  for(let i=0;i<FPS*T;i++){ await p.evaluate(t=>draw(t),i/FPS); await (await p.$('#c')).screenshot({path:path.join(TMP,'f'+String(i).padStart(4,'0')+'.png')}); }
  await p.evaluate(()=>draw(2)); await (await p.$('#c')).screenshot({path:path.join(TMP,'poster.png')}); await b.close();
  execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(FPS),'-i',path.join(TMP,'f%04d.png'),'-vf','scale=1200:-2,format=yuv420p','-c:v','libx264','-preset','slow','-crf','27','-movflags','+faststart','-an',path.join(ROOT,'busy-people.mp4')]);
  execFileSync('ffmpeg',['-loglevel','error','-y','-i',path.join(TMP,'poster.png'),'-vf','scale=1200:-2','-q:v','4',path.join(ROOT,'busy-people-poster.jpg')]);
  execFileSync('ffmpeg',['-loglevel','error','-y','-i',path.join(ROOT,'busy-people.mp4'),'-c:v','libvpx-vp9','-b:v','0','-crf','40','-row-mt','1','-cpu-used','2','-an',path.join(ROOT,'busy-people.webm')]);
  fs.rmSync(TMP,{recursive:true,force:true}); console.log('ok busy-people.mp4', fs.statSync(path.join(ROOT,'busy-people.mp4')).size);
})();
