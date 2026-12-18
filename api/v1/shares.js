/* GET /api/v1/shares — the logged-in customer's own FTM shareholding (owner 3 Dec 2026).
   The staff "Shares" list (private bucket, api/_lib/board.js) holds every shareholder with an email. When the
   customer's login email is on a row, their client area shows a shareholder page (their share, value, payments,
   dividends, dates) instead of the "buy a share" pop-up. Only the caller's own rows ever leave the server.

   Owner 15 December 2026: "every euro divided ... principal shareholders get 100 euro, which is 10%. So as we
   grow, that 10% is then shared according to the share owners ... Then they see their share in their pages and
   in their portfolios." So the answer also carries the income side: what FTM has taken in (money only, never a
   payer), the share of it their group is given by the board's rule in api/_lib/finance.js (principal 10%,
   public 5%, of which a tenth belongs to the founding members), and what part of that group's pot is theirs — their shareholding inside their own group. It is
   counted again every time the page is opened, so nobody types a figure and it can never go out of date.

   Owner 18 December 2026: the shareholder's figures come off the REVENUE by the board's rule, not off what is
   left after costs ("my part should be 58% of the 10% of the revenue"). So the answer carries the whole rule
   (api/_lib/finance.js SPLIT) and the page works every tile out of it: running costs are the 30% the rule
   allows, the shareholders' portion is principal + public together, and the member's dividend is their slice
   of their own group's share. ?from=&to= (YYYY-MM-DD) count the same figures over one period only, so every
   figure on the page can be read for a time frame the member chooses. */
const { createClient } = require('@supabase/supabase-js');
const { verifyCustomer } = require('../_lib/engineClient');
const board = require('../_lib/board');
const Fin = require('../_lib/finance');
const Rev = require('../_lib/revenue');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const user = await verifyCustomer(req).catch(() => null);
  if (!user || !user.email) return res.status(401).json({ ok: false, error: 'UNAUTHENTICATED' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(200).json({ ok: true, holder: null });
  try {
    res.setHeader('Cache-Control', 'private, no-store');
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const d = await board.get(admin), me = String(user.email).toLowerCase();
    const mine = (d.holders || []).filter(h => h.email && String(h.email).toLowerCase() === me);
    if (!mine.length) return res.status(200).json({ ok: true, holder: null });
    const ids = mine.map(h => h.id);
    const own = L => (L || []).filter(x => ids.indexOf(x.holder) !== -1).map(x => ({ date: x.date, amount: x.amount, cur: x.cur, kind: x.kind, note: x.note }));
    const since = mine.map(h => h.since).filter(Boolean).sort()[0] || null;
    const h0 = mine.slice().sort((a, b) => (+b.share || 0) - (+a.share || 0))[0];
    /* Every group the member belongs to, not one of them (owner 18 December 2026: a member who is both a public
       shareholder and a founding member was counted in one group only, so half of what is theirs was dropped).
       Their share of FTM is counted the same way for all three groups, so a founding member is never 0%. */
    const share = Math.round(mine.reduce((a, h) => a + board.pctOfFtm(d.holders, h, Fin.SPLIT), 0) * 100) / 100;
    const parts = board.partsFor(d.holders, mine, Fin.SPLIT).map(q => Object.assign({}, q, { own: Math.round(q.own * 100) / 100 }));
    const group = parts.length ? parts[0].group : 'public';
    const groupPct = parts.length ? parts[0].groupPct : 0;
    const slicePct = parts.length ? parts[0].slicePct : 0;
    const lost = mine.reduce((a, h) => a + (+h.lost || 0), 0);
    let income = null;
    try {
      const dt = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null);
      const q = req.query || {};
      const inc = await Rev.income(admin, dt(q.from), dt(q.to));
      if (inc) income = Object.assign({}, inc, { group, groupPct, groupName: board.groupName(group, Fin.SPLIT), slicePct, parts,
        split: Fin.SPLIT.map(x => ({ key: x.key, pct: x.pct, name: x.name })) });
    } catch (e) { console.error('FTM shares income:', e.message); }
    /* When the dividends start (owner 18 December 2026): FTM pays its shareholders once FTM income reaches
       50,000. Always measured on everything FTM has ever taken in, never on the period the member is looking at. */
    let gate = null;
    try { gate = Fin.gateOf('dividends', await Rev.totals(admin)); } catch (e) { console.error('FTM shares gate:', e.message); }
    return res.status(200).json({ ok: true, gate, holder: {
      name: h0.name, group, parts, share, since, serial: mine.map(h => h.serial).filter(Boolean).join(', '), role: h0.role || '', unit: h0.unit || '',
      lost: lost > 0 ? lost : null, lostCur: lost > 0 ? (mine.filter(h => +h.lost > 0)[0] || {}).lostCur || 'EUR' : null
    }, income, investments: own(d.investments), payouts: own(d.payouts), prices: (d.prices || []).map(p => ({ year: p.year, price: p.price, cur: p.cur })),
      rules: (d.rules || []).map(r => r.text), events: (d.events || []).map(e => ({ title: e.title, date: e.date, rule: e.rule, status: e.status })) });
  } catch (e) {
    console.error('FTM shares:', e.message);
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
