const fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] || 'http://localhost:8765';
const R = path.join(__dirname, '../..');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const board = fs.readFileSync(path.join(R, 'api/_lib/board.js'), 'utf8');
const staffApi = fs.readFileSync(path.join(R, 'api/v1/staff.js'), 'utf8');
const stf = fs.readFileSync(path.join(R, 'ftm-staff.js'), 'utf8');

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
ok(!!m && !!mt, 'seatsCard() and tableCard() can be read from the console file');

(async () => {
  if (m && mt) {
    const b = await pw.chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
    const seats = SEATS.map(([title, short], k) => ({ title, short, name: k < 2 ? ['A Named Person', 'A Long Operating Name'][k] : '',
      candidates: k === 2 ? 'First One - Second One - Third One' : '', memoriam: k === 5 ? 'A Past Holder, 2024' : '',
      unit: 'What this seat carries, in a line that is not short' }));
    for (const [name, vp] of [['laptop', { width: 1366, height: 850 }], ['phone', { width: 390, height: 844 }], ['small phone', { width: 360, height: 740 }]]) {
      const c = await b.newContext({ viewport: vp }); const p = await c.newPage();
      await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
      await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
      const r = await p.evaluate(({ src, tsrc, seats }) => {
        const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        const CAN = () => true; let SEAT = seats, SEATED = false;
        // eslint-disable-next-line no-eval
        const tableCard = eval('(' + tsrc.trim().replace(/^function tableCard\(\)/, 'function ()') + ')');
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
          table: !!host.querySelector('.stf-table .tb-a') && !!host.querySelector('.stf-table .tb-b'),
          tableIn: (() => { const e = host.querySelector('.stf-table'); return !!e && e.getBoundingClientRect().right <= innerWidth + 1; })() };
      }, { src: m[0], tsrc: mt[0], seats });
      ok(r.n === 6, name + ': all six seats are shown (' + r.n + ')');
      ok(r.titles.join('|') === SEATS.map(s => s[0]).join('|'), name + ': in order, CEO first');
      ok(r.open === 4 && r.names[2] === 'Not named yet', name + ': a seat with nobody in it says so instead of being hidden');
      ok(!r.over && !r.pageOver, name + ': every seat stays inside the screen, nothing scrolls sideways');
      const rows = {}; r.boxes.forEach(x => { (rows[x.t] = rows[x.t] || []).push(x); });
      const aligned = Object.values(rows).every(g => g.every(x => x.h === g[0].h));
      ok(aligned, name + ': seats side by side are exactly the same height ' + JSON.stringify(r.boxes.map(x => x.h)));
      ok(/Six chairs and one table\. Seven\./.test(r.note) && /Four chairs still to be named/.test(r.note), name + ': six chairs and one table, and it says how many chairs are open');
      ok(r.cand === 'First One - Second One - Third One' && r.mem === 'A Past Holder, 2024' && r.memRed, name + ': possible names show on an empty seat, a late holder shows in red');
      ok(r.table && r.tableIn, name + ': the table is there and inside the screen');
      await c.close();
    }
    await b.close();
  }
  console.log(fails ? 'COMPANY BOARD: ' + fails + ' BROKEN' : 'COMPANY BOARD OK');
  process.exit(fails ? 1 : 0);
})();
