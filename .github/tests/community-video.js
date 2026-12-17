// Owner 1 Dec 2026: every video we post on our socials also goes on the FTM Community feed. data/community-schedule.json lists them;
// the first feed read after `at` publishes each one once as an FTM post (video + cover, optional poll), never early, never twice.
// The feed card plays the video (vidHTML in index.html) and only accepts our own /social/posts/ files. Run: node .github/tests/community-video.js
const path = require('path'), fs = require('fs'), Module = require('module'); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const orig = Module._load; Module._load = function (r, ...a) { if (/supabase|web-push|engineClient/.test(r)) return new Proxy(function () {}, { get: () => () => ({}) }); return orig.call(this, r, ...a); };
const C = require(path.join(__dirname, '../../api/v1/community.js')), S = C._sched();
ok(Array.isArray(S) && S.every(s => s.id && !isNaN(Date.parse(s.at)) && /^\/social\/posts\/.+\.mp4/.test(s.video || '') && String(s.text || '').trim()), 'every scheduled Community post has an id, a time, our own video and a text (' + S.length + ')');
ok(new Set(S.map(s => s.id)).size === S.length, 'no scheduled post is listed twice');
for (const s of S) { const p = path.join(__dirname, '../..', s.video.split('?')[0]); ok(fs.existsSync(p), s.id + ': the video file is in the site (' + s.video + ')'); if (s.poster) ok(fs.existsSync(path.join(__dirname, '../..', s.poster.split('?')[0])), s.id + ': the cover is in the site'); }
if (S.length) { const s = S[0], t = Date.parse(s.at), P = { posts: [] };
  ok(!C._scheduled(P, t - 60e3) && !P.posts.length, 'nothing is published before its time');
  ok(C._scheduled(P, t + 60e3) && P.posts.length === 1 && P.posts[0].ftm && P.posts[0].vid && P.posts[0].t === new Date(t).toISOString(), 'after its time it is published once, as FTM, with the video, dated at its time');
  ok(!C._scheduled(P, t + 3600e3) && P.posts.length === 1, 'a second feed read does not publish it again');
  /* Owner 17 December 2026: Sub-Earn must open THAT video's post, so the post keeps the id of the video it came
     from and the feed hands it to the page (outPost sends `sched`). */
  ok(P.posts[0].sched === s.id, 'the published post remembers which video it is (' + P.posts[0].sched + ')');
  const api = fs.readFileSync(path.join(__dirname, '../../api/v1/community.js'), 'utf8');
  ok(/const outPost = x => \(\{ id: x\.id, sched: x\.sched \|\| null,/.test(api), 'and the feed sends that id to the page, so Sub-Earn can open the post itself'); }
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8') + fs.readFileSync(path.join(__dirname, '../../ftm-app.js'), 'utf8')+fs.readFileSync(path.join(__dirname, '../../ftm-staff.js'), 'utf8')+fs.readFileSync(path.join(__dirname, '../../ftm-dash.js'), 'utf8'), m = /function vidHTML\(p\)\{[\s\S]*?\n/.exec(html);
ok(!!m, 'the feed card has a video player (vidHTML)');
if (m) { const tr2 = x => x, esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); const vidHTML = eval('(' + m[0].replace(/^function vidHTML/, 'function') + ')');
  ok(/<video src="\/social\/posts\/v2\/a\.mp4" poster="\/social\/posts\/v2\/a\.jpg" controls playsinline preload="none">/.test(vidHTML({ video: { src: '/social/posts/v2/a.mp4', poster: '/social/posts/v2/a.jpg' } })), 'our own video plays in the card, with its cover, and loads only when tapped');
  ok(vidHTML({ video: { src: 'https://evil.example/x.mp4' } }) === '' && vidHTML({ video: { src: '/social/posts/x.mp4" onerror="alert(1)' } }) === '', 'any other video address is refused'); }
console.log(fails ? fails + ' BROKEN' : 'ALL OK'); process.exit(fails ? 1 : 0);
