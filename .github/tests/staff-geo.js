// Where the people of FTM come from (owner 11 Dec 2026: "where are the people in FTM coming from? Which countries?
// ... an affiliate registered right now from Cote d'Ivoire ... I practically need more statistics on the dashboard").
// The staff console counts members and affiliates by country, taking the Know Your Customer country first, then the
// country they chose in the Community, then the country they signed up from. An affiliate types their country by
// hand, so "Cote d'Ivoire", "ivory coast" and "CI" must all count as one country.
// Run: node .github/tests/staff-geo.js [baseUrl]   (site on :8765 for the browser part)
const path = require('path'), Module = require('module');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const BASE = process.argv[2] || 'http://localhost:8765';

(async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'k'; process.env.SUPABASE_URL = 'https://x.supabase.co';
  const now = new Date().toISOString(), day = 864e5;
  const iso = d => new Date(Date.now() - d * day).toISOString();
  // five members: one with a KYC country, one who chose a country in the Community, two with only a sign-up
  // country, one with nothing at all; plus affiliates whose country is typed by hand.
  const users = {
    tokS: { id: 's1', email: 'ftmwebnation@gmail.com', email_confirmed_at: now, created_at: iso(200), last_sign_in_at: now },
    tokA: { id: 'c1', email: 'ada@x.com', email_confirmed_at: now, created_at: iso(5), last_sign_in_at: now, user_metadata: { ftm_src: 'ig', ftm_cc: 'GB' } },
    tokB: { id: 'c2', email: 'kwame@x.com', email_confirmed_at: now, created_at: iso(3), last_sign_in_at: now, user_metadata: { ftm_src: 'tt', ftm_cc: 'GH' } },
    tokC: { id: 'c3', email: 'mei@x.com', email_confirmed_at: now, created_at: iso(2), user_metadata: { ftm_src: 'tt', ftm_cc: 'NG' } },
    tokD: { id: 'c4', email: 'sam@x.com', email_confirmed_at: now, created_at: iso(1) }
  };
  const byId = id => Object.values(users).find(u => u.id === id);
  const prof = { c1: ['auto'], c2: ['auto'] };            // c1 and c2 pay
  // c1's Know Your Customer country is Nigeria, which must beat the GB they signed up from (a trip, a VPN...)
  const kyc = { c1: 'NG' };
  const engine = { callEngine: async (p, o) => {
    if (/\/customer\/accounts$/.test(p)) return { ok: true, status: 200, body: { ok: true, accounts: [] } };
    if (/billing\/status$/.test(p)) return { ok: true, status: 200, body: { status: 'ACTIVE' } };
    if (/customer\/me$/.test(p)) return { ok: true, status: 200, body: { client_id: 'FTM-' + o.authSubject } };
    if (/kyc-profile$/.test(p)) return { ok: true, status: 200, body: { profile: { country: kyc[o.authSubject] || '' } } };
    return { ok: true, status: 200, body: {} }; } };

  const files = {};
  const put = (p, o) => { files[p] = JSON.stringify(o); };
  const fake = { createClient: () => ({
    auth: { getUser: async t => ({ data: { user: users[t] || null } }), admin: {
      getUserById: async id => ({ data: { user: byId(id) } }),
      updateUserById: async (id, o) => { Object.assign(byId(id), o); return { data: {}, error: null }; },
      listUsers: async () => ({ data: { users: Object.values(users) } }) } },
    from: () => ({ select: () => ({ eq: (c, id) => ({ maybeSingle: async () => ({ data: { products: prof[id] || [] } }) }), range: async () => ({ data: Object.keys(prof).map(id => ({ id, products: prof[id] })) }) }), upsert: async () => ({}) }),
    storage: { getBucket: async () => ({ error: null }), createBucket: async () => ({}), from: () => ({
      download: async p => files[p] ? { data: { text: async () => files[p] } } : { error: { message: 'nf' } },
      upload: async (p, b) => { files[p] = b.toString(); return { error: null }; }, remove: async () => ({}), list: async () => ({ data: [] }) }) } }) };
  const orig = Module._load;
  Module._load = function (r, ...a) { if (r === '@supabase/supabase-js') return fake; if (r === 'web-push') return { setVapidDetails() {}, sendNotification: async () => ({}) }; if (/_lib\/engineClient$/.test(r)) return engine; return orig.call(this, r, ...a); };

  const Community = require(path.join(__dirname, '../../api/v1/community.js'));
  // c3 chose Kenya for herself in the Community; her sign-up country was Nigeria, and her own choice wins
  put('index.json', { members: { [Community._midOf('c3')]: { since: now, nickname: 'mei', country: 'KE', visible: true } } });
  put('presence.json', {}); put('posts.json', { posts: [] });
  // three affiliates, the same country written three different ways, plus one rejected that must not count
  put('aff/index.json', { affs: {
    AFFCI1: { code: 'AFFCI1', email: 'a1@x.com', name: 'A1', country: "Cote d'Ivoire", status: 'approved', applied: iso(0) },
    AFFCI2: { code: 'AFFCI2', email: 'a2@x.com', name: 'A2', country: 'ivory coast', status: 'approved', applied: iso(4) },
    AFFCI3: { code: 'AFFCI3', email: 'a3@x.com', name: 'A3', country: 'nowhere at all', cc: 'CI', status: 'pending', applied: iso(6) },
    AFFNG1: { code: 'AFFNG1', email: 'a4@x.com', name: 'A4', country: 'Nigeria', status: 'approved', applied: iso(400) },
    AFFNO1: { code: 'AFFNO1', email: 'a5@x.com', name: 'A5', country: 'Nigeria', status: 'rejected', applied: iso(2) } } });

  const H = require(path.join(__dirname, '../../api/v1/staff.js'));
  const call = async (token, body) => { let code = 0, out = null;
    const res = { setHeader() {}, status(c) { code = c; return this; }, json(o) { out = o; return this; } };
    await H({ method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body }, res);
    return [code, out]; };

  const [code, r] = await call('tokS', { op: 'dashboard' });
  ok(code === 200 && r && r.ok, 'the console answers the owner (HTTP ' + code + ')');
  const G = r && r.geo, by = {}; (G ? G.countries : []).forEach(c => { by[c.cc] = c; });

  ok(!!G, 'the answer carries a country picture');
  ok(by.CI && by.CI.affiliates === 3, "an affiliate's country counts whether they wrote \"Cote d'Ivoire\", \"ivory coast\" or nothing (CI affiliates: " + ((by.CI && by.CI.affiliates) || 0) + ', expected 3)');
  ok(!by.CI || !by.CI.people, 'an affiliate is not counted as a member of that country too (' + ((by.CI && by.CI.people) || 0) + ')');
  ok(by.NG && by.NG.people === 1 && by.NG.paying === 1, 'the Know Your Customer country wins over the country someone signed up from (' + JSON.stringify(by.NG || null) + ')');
  ok(!by.GB, 'so the country she signed up from is not counted as well (' + JSON.stringify(by.GB || null) + ')');
  ok(by.KE && by.KE.people === 1, 'the country a member chose in the Community is used when there is no Know Your Customer country (' + JSON.stringify(by.KE || null) + ')');
  ok(by.GH && by.GH.people === 1 && by.GH.paying === 1, 'otherwise the country they signed up from is used (' + JSON.stringify(by.GH || null) + ')');
  ok(by.NG && by.NG.affiliates === 1, 'members and affiliates of one country sit on the same row (' + JSON.stringify(by.NG || null) + ')');
  ok(!Object.keys(by).some(cc => !/^[A-Z]{2}$/.test(cc)), 'every country is a real two-letter code (' + Object.keys(by).join(',') + ')');
  ok(G && G.known === 3 && G.total === 5, 'it says plainly how many people have a country at all (' + (G && G.known) + ' of ' + (G && G.total) + ', expected 3 of 5)');
  ok(G && G.affiliates_total === 4 && G.affiliates_known === 4, 'a rejected affiliate is left out (' + (G && G.affiliates_known) + ' of ' + (G && G.affiliates_total) + ', expected 4 of 4)');
  ok(G && G.by_source && G.by_source.kyc === 1 && G.by_source.community === 1 && G.by_source.signup === 1, 'it says where each country came from (' + JSON.stringify(G && G.by_source) + ')');
  const first = G && G.countries[0];
  ok(first && (first.people + first.affiliates) >= (G.countries[1] ? G.countries[1].people + G.countries[1].affiliates : 0), 'the largest country is first (' + (first && first.cc) + ')');

  // the dated rows the board filters by period must carry the country too
  const rows = (r.ev && r.ev.users) || [];
  ok(rows.length === 5 && rows.every(u => u.length >= 5), 'every member row carries a country, so any period can be counted');
  ok(rows.filter(u => u[4] === 'NG').length === 1 && rows.filter(u => u[4] === '').length === 2, 'the rows use the same country as the totals (' + rows.map(u => u[4] || '-').sort().join(',') + ')');
  ok((r.ev.affs || []).length === 4 && r.ev.affs.every(a => a.length === 2), 'affiliate rows carry their date and country, so a period can be counted too');
  ok((r.ev.affs || []).filter(a => a[1] === 'CI').length === 3, 'the affiliate rows normalise the typed country as well');

  Module._load = orig;

  // the console itself
  let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
  const geo = { countries: [{ cc: 'NG', name: 'Nigeria', people: 7, paying: 3, investors: 1, affiliates: 2 }, { cc: 'CI', name: "Côte d'Ivoire", people: 1, paying: 0, investors: 0, affiliates: 3 }],
    known: 8, total: 11, by_source: { kyc: 3, community: 2, signup: 3 }, affiliates_known: 5, affiliates_total: 5 };
  // the five recent sign-ups always fall in the current calendar month (on the 2nd of a month, "two days ago" is last
  // month: that broke the month rows on 2 January 2027), and the two older ones share one month two months back
  const D0 = new Date(), m0 = Date.UTC(D0.getUTCFullYear(), D0.getUTCMonth(), 1), o0 = Date.UTC(D0.getUTCFullYear(), D0.getUTCMonth() - 2, 5);
  const rc = n => Math.max(Date.now() - n * day, m0 + n * 60e3);
  const ev = { users: [[rc(1), 0, 'ig', 'p', 'NG'], [rc(2), 0, 'ig', 'p', 'NG'], [rc(2), 0, 'tt', 'f', 'NG'], [rc(3), 0, 'direct', 'i', 'CI'], [rc(4), 0, 'tt', 'f', ''],
      // two older sign-ups, one of whom still opens FTM: that is what the "Do they stay?" card follows
      [o0 + day, Date.now() - 2 * day, 'tt', 'f', ''], [o0, 0, 'tt', 'f', '']],
    posts: [], affs: [[Date.now() - day, 'CI'], [Date.now() - 2 * day, 'CI'], [Date.now() - 3 * day, 'NG']] };
  const over = { ok: true, role: 'owner', at: now, crawl_ms: 900, stats: { customers: 11, paying: 3, investors: 1, free: 7, new_1d: 1, new_7d: 4, new_30d: 4, active_1d: 1, active_7d: 2, paying_with_account: 3, accounts: 3, trading: 2, open_positions: 4, real: 3, demo: 0, community: 5, online: 1, posts_7d: 0, no_account: 0, attention: 0, conversion: 27.3, sources_30d: { ig: 2, tt: 2 } },
    days: [], ev, geo, money: {}, by_status: {}, by_tier: {}, by_broker: {}, payments: null, accounts: [], problems: [], free: [] };

  const b = await pw.chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  for (const [nm, dev] of [['laptop', { viewport: { width: 1440, height: 900 } }], ['phone', pw.devices['iPhone 13']]]) {
    const c = await b.newContext(dev), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api|fonts\.g)/, r => r.abort());
    await p.route('**/api/v1/**', r => { const u = r.request().url(); let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.includes('/community') && d.action === 'staff') return J({ ok: true, staff: true, role: 'owner' });
      if (u.includes('/staff')) { if (d.op === 'pulse') return J({ ok: true, sig: 'x' }); if (d.op === 'dashboard') return J(over); return J({ ok: true, items: [], members: [], affiliates: [] }); }
      if (/\/customer\/accounts(\?|$)/.test(u)) return J({ ok: true, accounts: [] });
      if (u.includes('/billing')) return J({ status: 'ACTIVE', plan: 'ANNUAL' });
      return J({ ok: true, positions: [], trades: [], page: { total: 0 } }); });
    await p.goto(BASE + '/'); await p.waitForTimeout(700);
    await p.evaluate(() => { const F = window.FTM; F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('t'), signOut: () => Promise.resolve() }); F.session = { email: 'ftmwebnation@gmail.com', products: ['auto'], name: 'O' }; });
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
    await p.waitForTimeout(4000);
    await p.evaluate(() => { const n = document.querySelector('.app-nav-item[data-view="staff"]'); if (n) n.click(); });
    await p.waitForTimeout(3500);
    const card = await p.evaluate(() => {
      const t = [...document.querySelectorAll('#appView .stf-pane[data-p="board"] .stf-card')].find(x => /Where FTM is growing/.test(x.textContent));
      if (!t) return null;
      const rows = [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
      const sc = t.querySelector('.app-scroll'), tb = sc && sc.querySelector('table');
      return { rows, note: (t.querySelector('.stf-note') || {}).textContent || '', wide: t.scrollWidth <= document.documentElement.clientWidth + 1,
        find: (t.querySelector('.stf-find') || {}).textContent || '', tw: tb ? tb.scrollWidth : 0, sw: sc ? sc.clientWidth : 0,
        fits: !!tb && tb.scrollWidth <= sc.clientWidth + 1 };
    });
    ok(!!card, nm + ': the board has a "Where FTM is growing" card');
    if (card) {
      ok(card.rows.length === 2, nm + ': one row per country (' + card.rows.length + ')');
      ok(/Nigeria/.test(card.rows[0][0]) && /🇳🇬/.test(card.rows[0][0]), nm + ': the country is named with its flag AFTER the name (' + card.rows[0][0] + ')');
      ok(card.rows[0][1] === '3' && card.rows[0][2] === '2' && card.rows[0][4] === '1', nm + ': members, paying and affiliates are counted for the period (' + card.rows[0].join(' | ') + ')');
      ok(/Ã?´|Ivoire/.test(card.rows[1][0]) && card.rows[1][4] === '2', nm + ': the second country is there with its affiliates (' + card.rows[1].join(' | ') + ')');
      ok(/have a country on record/.test(card.note), nm + ': it says plainly how many people have a country at all');
      ok(card.wide, nm + ': the card fits the screen');
      ok(card.fits, nm + ': the table of countries is read without dragging it sideways (' + card.tw + ' in ' + card.sw + ')');
      ok(/Nigeria/.test(card.find) && /TikTok/.test(card.find) && /Affiliate link/.test(card.find),
        nm + ': it says where to find the people of each country (' + card.find.replace(/\s+/g, ' ').slice(0, 90) + ')');
    }
    const found = await p.evaluate(() => {
      const t = [...document.querySelectorAll('#appView .stf-pane[data-p="board"] .stf-card')].find(x => /How they found us/.test(x.textContent));
      if (!t) return null;
      return { text: t.textContent, rows: [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim())) };
    });
    ok(!!found, nm + ': the board also shows how people found us');
    if (found) {
      ok(/Instagram/.test(found.text) && /TikTok/.test(found.text), nm + ': the links are named in plain words, not ig and tt');
      const ig = found.rows.find(x => /Instagram/.test(x[0]));
      ok(ig && ig[1] === '2' && ig[2] === '2' && ig[3] === '100%', nm + ': it shows how many of them went on to pay (' + (ig ? ig.join(' | ') : 'none') + ')');
    }
    const stay = await p.evaluate(() => {
      const t = [...document.querySelectorAll('#appView .stf-pane[data-p="board"] .stf-card')].find(x => /Do they stay\?/.test(x.textContent));
      if (!t) return null;
      const sc = t.querySelector('.app-scroll'), tb = sc && sc.querySelector('table');
      return { tiles: [...t.querySelectorAll('.stf-tiles>div')].map(d => d.textContent.trim()),
        rows: [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim())),
        fits: !!tb && tb.scrollWidth <= sc.clientWidth + 1 };
    });
    ok(!!stay, nm + ': the board says whether people stay');
    if (stay) {
      ok(/^50%/.test(stay.tiles[0] || ''), nm + ': it counts who still opens FTM a month after joining (' + stay.tiles[0] + ')');
      ok(stay.rows.length === 2, nm + ': one row per month of sign-ups (' + stay.rows.length + ')');
      ok(stay.rows[0][1] === '5' && stay.rows[0][2] === '3', nm + ': the month follows its own people forward (' + stay.rows[0].join(' | ') + ')');
      ok(stay.rows[1][1] === '2' && stay.rows[1][4] === '1', nm + ': an older month shows how many of its people came back (' + stay.rows[1].join(' | ') + ')');
      ok(stay.fits, nm + ': that table is read without dragging it sideways either');
    }
    ok(!errs.length, nm + ': no script errors ' + (errs[0] || ''));
    await c.close();
  }
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'STAFF GEO OK');
  process.exit(fails ? 1 : 0);
})();
