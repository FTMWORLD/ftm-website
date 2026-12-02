// Sales loop 2 Dec 2026: pictures, videos, fonts and the site song are kept by the browser for a day (then refreshed in the background),
// so a returning visitor does not re-ask the server for every file on every page. Pages, scripts and the API are never cached this way.
// Run: node .github/tests/media-cache.js
const v=require('../../vercel.json'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const rule=(v.headers||[]).find(h=>/mp3/.test(h.source)&&/webp/.test(h.source));
ok(!!rule,'vercel.json has a cache rule for media files');
const cc=rule&&(rule.headers.find(h=>/cache-control/i.test(h.key))||{}).value||'';
ok(/max-age=86400/.test(cc)&&/stale-while-revalidate/.test(cc)&&!/immutable/.test(cc),'media are kept a day and refreshed in the background, never frozen ('+cc+')');
const re=rule?new RegExp('^'+rule.source+'$'):/$^/;
for(const u of ['/hero-bg-1-m.webp','/sound/site.mp3','/busy-people.mp4','/social/posts/v2/x-nc.mp4']) ok(re.test(u),u+' is cached');
for(const u of ['/','/index.html','/performance.html','/ftm-calc.js','/sound.js','/api/v1/community','/i18n/de.json']) ok(!re.test(u),u+' is not cached by this rule');
console.log(fails?'FAILED: '+fails:'MEDIA CACHE OK'); process.exit(fails?1:0);
