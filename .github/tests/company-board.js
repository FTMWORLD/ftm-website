const fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] || 'http://localhost:8765';
const R = path.join(__dirname, '../..');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const board = fs.readFileSync(path.join(R, 'api/_lib/board.js'), 'utf8');
const staffApi = fs.readFileSync(path.join(R, 'api/v1/staff.js'), 'utf8');
const stf = fs.readFileSync(path.join(R, 'ftm-staff.js'), 'utf8');
const community = fs.readFileSync(path.join(R, 'api/v1/community.js'), 'utf8');

const SEATS = [['Chief Executive Officer', 'CEO'], ['Chief Operating Officer', 'COO'], ['Chief Advisory Officer', 'CAO'],
  ['Chief Financial Officer', 'CFO'], ['Chief Legal Officer', 'CLO'], ['Government Liaison', 'GOV']];
SEATS.forEach(([t, s]) => ok(board.includes("title: '" + t + "', short: '" + s + "'"), 'the board has a seat for the ' + t + ' (' + s + ')'));
ok(/Media reports here/.test(board), 'media sits under finance, as the owner said on 13 December');
ok(/seats: x =>/.test(board) && /KEYS = Object.keys\(CLEAN\)/.test(board), 'the seats are stored in the same private board document, cleaned like every other collection');
const seatBlock = board.slice(board.indexOf('const SEATS'), board.indexOf('const EMPTY'));
const allowed = ['title', 'short', 'order', 'unit'];
const keysUsed = [...new Set((seatBlock.match(/(\w+):/g) || []).map(k => k.slice(0, -1)))];
ok(keysUsed.every(k => allowed.indexOf(k) !== -1),
  'THIS REPOSITORY IS PUBLIC. A seeded seat carries only ' + allowed.join(', ') + ' - there is nowhere in the code to put a person, a candidate or a late member, so none can be published by accident. Found: ' + keysUsed.join(', '));

ok(/op === 'seats_get'/.test(staffApi), 'the console can read the board (seats_get)');
ok(/if \(op === 'seats_save'\) \{\s*\n\s*if \(!can\('shares'\)\) return res\.status\(403\)/.test(staffApi), 'only the owner can change the board (seats_save needs the shares right)');

// The face beside the name (owner 23 December 2026). A face is personal data, so the bytes live in the
// private bucket and the repository holds no image: the seat keeps only a short version token.
ok(/photo: ph/.test(board) && /ph = s\(x\.photo, 12\)\.replace\(\/\[\^a-f0-9\]\/g, ''\)/.test(board),
  'a seat keeps only a short photo token, nothing a face could be read from');
ok(/const PHOTO = id => 'board\/'/.test(board) && /putPhoto/.test(board) && /getPhoto/.test(board) && /dropPhoto/.test(board),
  'the photo bytes live in the private bucket at board/<seat id>.jpg');
ok(/if \(op === 'seat_photo'\) \{\s*\n\s*if \(!can\('shares'\)\) return res\.status\(403\)/.test(staffApi),
  'only an owner can put a face on a seat (seat_photo needs the shares right)');
ok(/if \(op === 'seat_photo_clear'\) \{\s*\n\s*if \(!can\('shares'\)\) return res\.status\(403\)/.test(staffApi),
  'only an owner can take a face off again');
ok(/PHOTO_TOO_BIG/.test(staffApi) && /400 \* 1024/.test(staffApi), 'a photo over 400 KB is refused, so the board always loads');
ok(/NOT_A_PHOTO/.test(staffApi) && /data:image\\\/\(jpeg\|jpg\|png\|webp\)/.test(staffApi), 'only a real image is taken');
ok(/async function seatsWithFaces/.test(staffApi) && /picFrom = 'own'/.test(staffApi) && /picFrom = 'community'/.test(staffApi),
  'a seat shows the photo put up here, else the person own FTM Community photo');
ok(/_photosFor/.test(community) && /module\.exports\._photosFor/.test(community),
  'the Community photo is looked up in one place, by the email the seat carries');
ok(/catch \(e\) \{ console\.error\('seat faces/.test(staffApi),
  'if the Community lookup fails the board still comes back, without the faces');
ok(/function face\(x\)/.test(stf) && /function initials\(n\)/.test(stf),
  'the console draws a face, or the initials when there is none');
ok(/data-face=/.test(stf) && /seat_photo_clear/.test(stf) && /function shrink\(/.test(stf),
  'the owner picks a photo in the console, it is shrunk in the browser, and it can be taken off again');
ok(/cv\.width=cv\.height=px/.test(stf) && /toDataURL\('image\/jpeg',0\.86\)/.test(stf),
  'a phone photo is cut square and shrunk before it is sent, never uploaded whole');
ok(/delete r\.pic; delete r\.picFrom/.test(stf), 'saving the board sends the text only, never the photos back again');
ok(/data-sk="email"/.test(stf) && /email: \/\^\[\^\\s@\]\+@/.test(board),
  'a seat takes the person FTM email, which is how their Community photo is found');
ok(/class="stf-pick"/.test(stf), 'the photo is chosen with an FTM button, not a bare browser file box');

const i = stf.indexOf('seatsCard()+'), j = stf.indexOf('<h3>Company figures</h3>');
ok(i > 0 && j > i, 'the Company board card is rendered above the company figures on the Board tab');
ok(/data-a="seats-edit"/.test(stf) && /data-a="seats-save"/.test(stf), 'the owner can edit and save the board from the Board tab');
ok(/data-sk="candidates"/.test(stf) && /data-sk="memoriam"/.test(stf), 'a seat takes possible names and a late holder, typed in the console');
ok(/candidates: s\(x\.candidates, 200\)/.test(board) && /memoriam: s\(x\.memoriam, 120\)/.test(board), 'both are stored in the private document with the rest');
ok(/function tableCard\(\)/.test(stf) && /The table . seat 7/.test(stf), 'the seventh place is the table, not a seventh chair');
ok(/FTM brings the values and the norms/.test(stf) && /Claude brings the design and the engineering/.test(stf), 'the table carries both halves of the infinity');
const clickBody = (() => { const a = stf.indexOf('  function onClick(e){'); let d = 0, j = a;
  while (j < stf.length) { const c = stf[j]; if (c === '{') d++; else if (c === '}' && --d === 0) break; j++; } return stf.slice(a, j + 1); })();
ok(!/\bvar\b[^;\n]*\brows\s*=/.test(clickBody), 'the click handler declares no local "rows": var is function-wide, so it would shadow the rows() helper that draws account statistics for the whole handler');

const m = /\n  function seatsCard\(\)\{[\s\S]*?\n  \}\n/.exec(stf);
const mt = /\n  function tableCard\(\)\{[\s\S]*?\n  \}\n/.exec(stf);
const mf = /\n  function face\(x\)\{[\s\S]*?\n  \}\n/.exec(stf);
const mi = /\n  function initials\(n\)\{[\s\S]*?\n  \}\n/.exec(stf);
ok(!!m && !!mt && !!mf && !!mi, 'seatsCard(), tableCard(), face() and initials() can be read from the console file');

(async () => {
  if (m && mt && mf && mi) {
    const b = await pw.chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
    const DOT = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
    const seats = SEATS.map(([title, short], k) => ({ title, short, name: k < 2 ? ['A Named Person', 'A Long Operating Name'][k] : '',
      candidates: k === 2 ? 'First One - Second One - Third One' : '', memoriam: k === 5 ? 'A Past Holder, 2024' : '',
      pic: k === 0 ? DOT : '', picFrom: k === 0 ? 'own' : '',
      unit: 'What this seat carries, in a line that is not short' }));
    for (const [name, vp] of [['laptop', { width: 1366, height: 850 }], ['phone', { width: 390, height: 844 }], ['small phone', { width: 360, height: 740 }]]) {
      const c = await b.newContext({ viewport: vp }); const p = await c.newPage();
      await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
      await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
      const r = await p.evaluate(({ src, tsrc, fsrc, isrc, seats }) => {
        const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        const CAN = () => true; let SEAT = seats, SEATED = false;
        // eslint-disable-next-line no-eval
        const tableCard = eval('(' + tsrc.trim().replace(/^function tableCard\(\)/, 'function ()') + ')');
        // eslint-disable-next-line no-eval
        const initials = eval('(' + isrc.trim().replace(/^function initials\(n\)/, 'function (n)') + ')');
        // eslint-disable-next-line no-eval
        const face = eval('(' + fsrc.trim().replace(/^function face\(x\)/, 'function (x)') + ')');
        // eslint-disable-next-line no-eval
        const seatsCard = eval('(' + src.trim().replace(/^function seatsCard\(\)/, 'function ()') + ')');
        const host = document.createElement('div');
        host.className = 'app stf-pane'; host.style.cssText = 'position:fixed;left:0;top:0;width:100%;z-index:99998;background:#fff;padding:16px';
        host.innerHTML = seatsCard(); document.body.appendChild(host);
        const cards = [...host.querySelectorAll('.stf-seat')];
        const box = e => { const x = e.getBoundingClientRect(); return { l: Math.round(x.left), r: Math.round(x.right), t: Math.round(x.top), h: Math.round(x.height) }; };
        return { n: cards.length, titles: cards.map(e => e.querySelector('small').textContent),
          names: cards.map(e => e.querySelector('b').textContent), open: cards.filter(e => e.classList.contains('is-open')).length,
          boxes: cards.map(box), over: cards.some(e => e.getBoundingClientRect().right > innerWidth + 1),
          pageOver: document.documentElement.scrollWidth > innerWidth + 1,
          note: (host.querySelector('.stf-note') || {}).textContent || '',
          cand: (host.querySelector('.stf-seat u') || {}).textContent || '',
          mem: (host.querySelector('.stf-seat s') || {}).textContent || '',
          memRed: (() => { const e = host.querySelector('.stf-seat s'); return !!e && /rgb\(229, 50, 62\)/.test(getComputedStyle(e).color); })(),
          faces: cards.length === host.querySelectorAll('.stf-face').length,
          withPhoto: !!host.querySelector('.stf-seat .stf-face img'),
          inits: [...host.querySelectorAll('.stf-seat')].slice(1).map(e => { const t = e.querySelector('.stf-face span'); return t ? t.textContent : null; }),
          faceRight: cards.every(e => { const f = e.querySelector('.stf-face'), c = e.getBoundingClientRect(), x = f.getBoundingClientRect();
            return x.left > c.left + c.width / 2 && x.right <= c.right + 1; }),
          faceRound: (() => { const f = host.querySelector('.stf-face'), x = f.getBoundingClientRect(), st = getComputedStyle(f);
            return Math.round(x.width) === Math.round(x.height) && x.width >= 44 && /50%|9999px/.test(st.borderRadius); })(),
          nameClear: cards.every(e => { const b = e.querySelector('b').getBoundingClientRect(), f = e.querySelector('.stf-face').getBoundingClientRect();
            return b.right <= f.left + 1; }),
          table: !!host.querySelector('.stf-table .tb-a') && !!host.querySelector('.stf-table .tb-b'),
          tableIn: (() => { const e = host.querySelector('.stf-table'); return !!e && e.getBoundingClientRect().right <= innerWidth + 1; })() };
      }, { src: m[0], tsrc: mt[0], fsrc: mf[0], isrc: mi[0], seats });
      ok(r.n === 6, name + ': all six seats are shown (' + r.n + ')');
      ok(r.titles.join('|') === SEATS.map(s => s[0]).join('|'), name + ': in order, CEO first');
      ok(r.open === 4 && r.names[2] === 'Not named yet', name + ': a seat with nobody in it says so instead of being hidden');
      ok(!r.over && !r.pageOver, name + ': every seat stays inside the screen, nothing scrolls sideways');
      const rows = {}; r.boxes.forEach(x => { (rows[x.t] = rows[x.t] || []).push(x); });
      const aligned = Object.values(rows).every(g => g.every(x => x.h === g[0].h));
      ok(aligned, name + ': seats side by side are exactly the same height ' + JSON.stringify(r.boxes.map(x => x.h)));
      ok(/Six chairs and one table\. Seven\./.test(r.note) && /Four chairs still to be named/.test(r.note), name + ': six chairs and one table, and it says how many chairs are open');
      ok(r.cand === 'First One - Second One - Third One' && r.mem === 'A Past Holder, 2024' && r.memRed, name + ': possible names show on an empty seat, a late holder shows in red');
      ok(r.faces, name + ': every seat carries a face circle, beside the name');
      ok(r.withPhoto, name + ': a seat with a photo shows the photo');
      ok(r.inits.join('|') === 'AN|FTM|FTM|FTM|FTM', name + ': a seat with no photo shows the initials, an open seat the FTM mark, never an empty circle (' + r.inits.join('|') + ')');
      ok(r.faceRight, name + ': the face sits on the right side of the box, in the space that was empty');
      ok(r.faceRound, name + ': the face is a round, large enough circle');
      ok(r.nameClear, name + ': the name never runs under the face');
      ok(r.table && r.tableIn, name + ': the table is there and inside the screen');
      await c.close();
    }
    await b.close();
  }
  console.log(fails ? 'COMPANY BOARD: ' + fails + ' BROKEN' : 'COMPANY BOARD OK');
  process.exit(fails ? 1 : 0);
})();
