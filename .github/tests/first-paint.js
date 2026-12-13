const fs = require('fs');
let bad = 0;
const ok = (c, m) => { console.log((c ? '  ok  ' : '  BROKEN  ') + m); if (!c) bad++; };

const s = fs.readFileSync(__dirname + '/../../index.html', 'utf8');
const head = s.slice(0, s.indexOf('</head>'));

const preloads = head.match(/<link[^>]+rel="preload"[^>]*>/g) || [];
const imgPreloads = preloads.filter(t => /as="image"/.test(t));

ok(imgPreloads.length === 0,
  'the homepage head preloads no image: on a 400 kbps phone every 47 KB in front of the page costs about a second of first paint, and the hero photo was arriving a second before the page could paint anything' +
  (imgPreloads.length ? ' — found ' + imgPreloads.join(' ') : ''));

ok(/<img src="\/hero-bg-1\.webp[^"]*"[^>]*fetchpriority="high"/.test(s),
  'the hero photo is still fetched as soon as its markup arrives (fetchpriority="high" on the img)');

ok(head.includes('<link rel="preload" href="/fonts/inter-v20-latin.woff2" as="font" type="font/woff2" crossorigin>'),
  'the Latin font is still preloaded, so the headline is in Inter at the first paint and never swaps');

const headBytes = Buffer.byteLength(head, 'utf8');
ok(headBytes < 460000, 'the head is ' + Math.round(headBytes / 1024) + ' KB (under 450 KB; it is downloaded before anything can be painted)');

console.log(bad ? 'FIRST PAINT: ' + bad + ' BROKEN' : 'FIRST PAINT OK');
process.exit(bad ? 1 : 0);
