// perf-data.js is 1.4 MB of JSON and it blocks everything the trust engine draws. 57% of those bytes
// are date labels that repeat three times in every one of its 66 profiles: weekly_bal, weekly_dd and
// weekly all walk the same calendar, and monthly and yearly walk theirs. Vercel compresses on the fly
// at a low brotli quality, so it does not find that repetition: it serves 349 KB where brotli q11
// would serve 133 KB. We cannot choose Vercel's compressor, so we take the repetition out of the
// source instead, which also halves the JSON a cheap phone has to parse.
//
// Each of those arrays becomes [firstLabel, values] when its calendar has no gap, and
// [firstLabel, values, gaps] when it has. A rehydrator shipped at the top of perf-data.js walks the
// data once on load and puts the [label, value] pairs back, so every consumer - performance.html,
// perf-months.js, the tests - sees exactly what it saw before.
//
// This tool writes nothing unless the file it produces, actually evaluated, deep-equals the data
// that went in. Run it again whenever FTM MACHINE delivers a new month and perf-data.js is
// regenerated:  node .github/tools/packperf.js   (--check reports without writing)
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const FILE=path.join(__dirname,'..','..','perf-data.js');
const NAMES=['GS','BS','SJ','SU','SX','SHK','SA','SE'];
const SER=['weekly_bal','weekly_dd','weekly','monthly','yearly'];

// Shipped verbatim at the top of perf-data.js. Kept here as the one copy, so this tool verifies the
// very code that ships rather than a second implementation of the same idea.
const RUNTIME=[
'var PDH=(function(){var S={weekly_bal:1,weekly_dd:1,weekly:1,monthly:1,yearly:1};',
'function wk(y){var d=new Date(Date.UTC(y,11,28)),n=(d.getUTCDay()+6)%7;',
'd.setUTCDate(d.getUTCDate()-n+3);',
'var f=new Date(Date.UTC(d.getUTCFullYear(),0,4)),g=(f.getUTCDay()+6)%7;',
'f.setUTCDate(f.getUTCDate()-g+3);return 1+Math.round((d-f)/6048e5)}',
'function mk(k,f,n){var o=[],i;',
'if(k==="weekly_bal"||k==="weekly_dd"){var t=Date.UTC(+f.slice(0,4),+f.slice(5,7)-1,+f.slice(8,10));',
'for(i=0;i<n.length;i++)o.push(new Date(t+n[i]*6048e5).toISOString().slice(0,10));return o}',
'if(k==="weekly"){var y=+f.slice(0,4),w=+f.slice(6);',
'for(i=0;i<n.length;i++){var s=w+n[i],yy=y,c=wk(yy);',
'while(s>c){s-=c;yy++;c=wk(yy)}',
'while(s<1){yy--;c=wk(yy);s+=c}',
'o.push(yy+"-W"+(s<10?"0":"")+s)}return o}',
'if(k==="monthly"){var Y=+f.slice(0,4),M=+f.slice(5)-1;',
'for(i=0;i<n.length;i++){var a=M+n[i],b=Y+Math.floor(a/12),m=((a%12)+12)%12;',
'o.push(b+"-"+(m<9?"0":"")+(m+1))}return o}',
'var y0=+f;for(i=0;i<n.length;i++)o.push(String(y0+n[i]));return o}',
'function walk(o){if(o===null||typeof o!=="object")return o;',
'if(Array.isArray(o)){for(var i=0;i<o.length;i++)o[i]=walk(o[i]);return o}',
'for(var k in o){var v=o[k];',
'if(S[k]&&Array.isArray(v)&&typeof v[0]==="string"&&Array.isArray(v[1])){',
'var a=v[1],g=v[2],n=[0],j;',
'if(g){for(j=0;j<g.length;j++)n.push(n[j]+g[j])}else{for(j=1;j<a.length;j++)n.push(j)}',
'var L=mk(k,v[0],n),out=[];for(j=0;j<a.length;j++)out.push([L[j],a[j]]);o[k]=out}',
'else o[k]=walk(v)}return o}return walk})();\n'
].join('');

const wkJS=y=>{
  const d=new Date(Date.UTC(y,11,28)),n=(d.getUTCDay()+6)%7;
  d.setUTCDate(d.getUTCDate()-n+3);
  const f=new Date(Date.UTC(d.getUTCFullYear(),0,4)),g=(f.getUTCDay()+6)%7;
  f.setUTCDate(f.getUTCDate()-g+3);
  return 1+Math.round((d-f)/6048e5);
};
const WC={};
const weeksIn=y=>WC[y]!==undefined?WC[y]:(WC[y]=wkJS(y));
const absWeek=(y,w)=>{ let t=0; for(let q=2000;q<y;q++) t+=weeksIn(q); return t+w; };
function index(k,label,first){
  if(k==='weekly_bal'||k==='weekly_dd'){
    const a=Date.UTC(+first.slice(0,4),+first.slice(5,7)-1,+first.slice(8,10));
    const b=Date.UTC(+label.slice(0,4),+label.slice(5,7)-1,+label.slice(8,10));
    const d=(b-a)/864e5;
    if(d%7) throw new Error('a weekly label is not a whole number of weeks from the first: '+label);
    return d/7;
  }
  if(k==='weekly') return absWeek(+label.slice(0,4),+label.slice(6))-absWeek(+first.slice(0,4),+first.slice(6));
  if(k==='monthly') return (+label.slice(0,4)-(+first.slice(0,4)))*12+(+label.slice(5)-(+first.slice(5)));
  return +label-(+first);
}
function pack(o){
  if(o===null||typeof o!=='object') return o;
  if(Array.isArray(o)) return o.map(pack);
  const out={};
  for(const k of Object.keys(o)){
    const v=o[k];
    if(SER.indexOf(k)>=0&&Array.isArray(v)&&v.length&&Array.isArray(v[0])&&typeof v[0][0]==='string'){
      const first=v[0][0], idx=v.map(x=>index(k,x[0],first)), vals=v.map(x=>x[1]);
      if(idx[0]!==0) throw new Error('the first index of '+k+' is not 0');
      const gaps=[]; for(let i=1;i<idx.length;i++) gaps.push(idx[i]-idx[i-1]);
      out[k]=gaps.every(g=>g===1)?[first,vals]:[first,vals,gaps];
    } else out[k]=pack(v);
  }
  return out;
}
function spans(src){
  const at={};
  for(const n of NAMES){
    const tag='const '+n+'=', i=src.indexOf(tag);
    if(i<0) throw new Error('no '+tag+' in perf-data.js');
    let d=0,j=i+tag.length;
    for(;j<src.length;j++){ if(src[j]==='{')d++; else if(src[j]==='}'){ d--; if(!d){ j++; break; } } }
    at[n]=[i+tag.length,j];
  }
  return at;
}
const read=src=>{ const g={}; vm.runInNewContext(src+'\n;__out={'+NAMES.map(n=>n+':'+n).join(',')+'};',g); return g.__out; };
function same(a,b,at){
  if(a===b) return;
  if(typeof a!==typeof b||a===null||b===null||typeof a!=='object')
    throw new Error('differs at '+at+': '+JSON.stringify(a)+' vs '+JSON.stringify(b));
  if(Array.isArray(a)!==Array.isArray(b)) throw new Error('shape differs at '+at);
  const ka=Object.keys(a);
  if(ka.length!==Object.keys(b).length) throw new Error('key count differs at '+at);
  for(const k of ka) same(a[k],b[k],at+'/'+k);
}

const src=fs.readFileSync(FILE,'utf8');
const packedAlready=src.startsWith('var PDH=');
const at=spans(src);
const parts=[]; let last=0;
for(const n of NAMES){
  const [a,b]=at[n];
  parts.push(src.slice(last,a));
  parts.push(packedAlready?src.slice(a,b):'PDH('+JSON.stringify(pack(JSON.parse(src.slice(a,b))))+')');
  last=b;
}
parts.push(src.slice(last));
const final=packedAlready?src:RUNTIME+parts.join('');

same(read(src),read(final),'');
const q5=s=>zlib.brotliCompressSync(Buffer.from(s),{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}}).length;
console.log('round-trip is exact: every label and every value comes back identical');
console.log('raw   '+src.length+' -> '+final.length+'  ('+(100-Math.round(100*final.length/src.length))+'% smaller)');
console.log('br q5 '+q5(src)+' -> '+q5(final)+'  ('+(100-Math.round(100*q5(final)/q5(src)))+'% smaller)');
if(packedAlready){ console.log('perf-data.js is already packed; nothing written'); process.exit(0); }
if(process.argv.indexOf('--check')>=0){ console.log('NOT PACKED (run without --check to write it)'); process.exit(0); }
fs.writeFileSync(FILE,final);
console.log('written');
