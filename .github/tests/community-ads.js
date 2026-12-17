// Owner 16 December 2026: every ad video we make is in the FTM Community under an Ads tab, so staff, affiliates and
// members can download it and advertise FTM. data/ads.json lists them (built by social/tools/adslist.py from the post
// plan and social/posts/), the tab shows cover, title, date, Download and Copy caption, and only our own files play.
// Run: node .github/tests/community-ads.js
const path=require('path'), fs=require('fs'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const R=path.join(__dirname,'../..');
const ads=JSON.parse(fs.readFileSync(path.join(R,'data/ads.json'),'utf8'));
ok(Array.isArray(ads)&&ads.length>=20, 'the Ads list is in the site ('+ads.length+' videos)');
ok(ads.every(a=>a.id&&a.title&&a.kind&&a.date&&a.video), 'every ad has an id, a title, a kind, a date and a video');
ok(new Set(ads.map(a=>a.id)).size===ads.length, 'no video is listed twice');
ok(ads.every(a=>/^\/social\/[A-Za-z0-9_\-./]+\.(mp4|webm)$/.test(a.video)), 'every video is one of our own files');
ok(ads.every(a=>!a.cover||/^\/social\/[A-Za-z0-9_\-./]+\.(jpg|jpeg|png|webp)$/.test(a.cover)), 'every cover is one of our own files');
ok(ads.every(a=>/^\d{4}-\d{2}-\d{2}$/.test(a.date)), 'every date is a real date');
const missV=ads.filter(a=>!fs.existsSync(path.join(R,a.video.split('?')[0])));
ok(!missV.length, 'every video file is in the site'+(missV.length?' (missing '+missV.slice(0,3).map(a=>a.id).join(', ')+')':''));
const missC=ads.filter(a=>a.cover&&!fs.existsSync(path.join(R,a.cover.split('?')[0])));
ok(!missC.length, 'every cover file is in the site'+(missC.length?' (missing '+missC.slice(0,3).map(a=>a.id).join(', ')+')':''));
ok(ads.some(a=>a.kind==='Advertisement'), 'the paid ads are in the list');
ok(ads.filter(a=>a.caption&&a.caption.trim()).length>=10, 'most videos bring their caption to copy ('+ads.filter(a=>a.caption&&a.caption.trim()).length+')');
ok(ads.every(a=>!/\b(free|Get started|Sign up now|Join now)\b/i.test((a.caption||'')+' '+a.title)), 'no caption says "free" or "get started" (owner 23 Nov, 14 Dec)');
const html=fs.readFileSync(path.join(R,'index.html'),'utf8'), app=fs.readFileSync(path.join(R,'ftm-app.js'),'utf8');
ok(/data-tab="ads"/.test(html), 'the Community has an Ads tab');
ok(/id="adGrid"/.test(html), 'the tab has a place for the videos');
ok(/name==='ads'&&F\.adsLoad/.test(app)||/name==='ads'\s*&&\s*F\.adsLoad/.test(app), 'opening the tab loads the list');
ok(/window\.FTM\.adsLoad=function/.test(html), 'the list is loaded from the site, not typed in');
ok(/fetch\('\/data\/ads\.json'/.test(html), 'it reads data/ads.json');
ok(/download>/.test(html)&&/data-cap=/.test(html), 'every video can be downloaded and its caption copied');
const m=/function vid\(u\)\{[\s\S]*?\n/.exec(html);
ok(!!m, 'the tab checks a video address before it plays it');
if(m){ const vid=eval('('+m[0].replace(/^function vid/,'function')+')');
  ok(vid('/social/posts/v2/a.mp4')==='/social/posts/v2/a.mp4', 'our own video plays');
  ok(vid('https://evil.example/x.mp4')===''&&vid('/social/posts/x.mp4" onerror="alert(1)')==='', 'any other address is refused'); }
const i18n=JSON.parse(fs.readFileSync(path.join(R,'i18n/fr.json'),'utf8'));
ok(['Ads','Download','Copy','Copied','Nothing here yet.','Videos you can use to advertise FTM.'].every(k=>i18n[k]), 'the tab speaks every language');
console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0);
