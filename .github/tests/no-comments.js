// The public pages show no trace of how they were built (owner 20 Oct 2026, repeated 1 Dec): no HTML comments, no CSS or JS
// block comments and no JS line comments in index.html, performance.html, terms.html and privacy.html. Run: node .github/tests/no-comments.js
const fs=require('fs'), path=require('path'); let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
for(const f of ['index.html','performance.html','terms.html','privacy.html','ftm-app.js','ftm-staff.js','ftm-dash.js','perf-data.js','perf-months.js']){
  const t=fs.readFileSync(path.join(__dirname,'../..',f),'utf8');
  const html=(t.match(/<!--[\s\S]*?-->/g)||[]), block=(t.match(/\/\*\s[^*]{2,}?\*\//g)||[]), line=(t.match(/^[ \t]*\/\/[^\n]*$/gm)||[]);
  ok(!html.length, f+': no HTML comments'+(html.length?' ('+html[0].slice(0,60)+')':''));
  ok(!block.length, f+': no CSS or JS block comments'+(block.length?' ('+block[0].slice(0,60)+')':''));
  ok(!line.length, f+': no JS line comments'+(line.length?' ('+line[0].trim().slice(0,60)+')':''));
}
console.log(fails?'FAILED: '+fails:'NO COMMENTS OK'); process.exit(fails?1:0);
