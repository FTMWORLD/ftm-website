/* POST /api/v1/customer/claim — the founding members (owner 15 December 2026).
   "There are a group of people who lost money in FTM when we were having different passions that we are failing.
   I will search for them and have them get at least a free account on FTM ... they will be part of people who I
   will give them 10% of FTM public shares. All of them join together equal to 10% ... And they see it in their
   portfolio, their share from the shares. So also prepare a process for this as well on the website."

   The process: a person who was with FTM in those years signs in and tells us, from their own client area, what
   they put in and when. The claim lands in the private shares document with the status "pending". The owner
   checks it in the console and, when it is right, it becomes a holder row in the group "early": from that moment
   the person's own shares page and Portfolio carry their part of the founding members' tenth of the public pot.
   Nothing here decides anything by itself, and nobody can claim twice.

   GET  tells the caller where their own claim stands.
   POST { lost, cur, when, proof } files or replaces a claim that is still pending. */
const { createClient } = require('@supabase/supabase-js');
const { verifyCustomer } = require('../../_lib/engineClient');
const board = require('../../_lib/board');
const FX = require('../../_lib/fx');

const CURS = ['EUR', 'USD', 'GBP', 'NGN'];
/* Owner 20 December 2026: "make it that in the button nobody can fill more than 5,000 because none of them have
   invested more than that ... so that somebody doesn't go there and write 100,000 and it gets approved and almost
   all the shares are with the person." The founding members' tenth is split by the amounts in these notes, so an
   invented figure would take the whole pot. The ceiling binds on VALUE, not on digits: 5,000 euros or what that
   is worth in the currency the person chose, so a claim in naira is neither blocked nor a way round it. If FTM
   has never read a rate, fx counts foreign money one for one, which refuses rather than lets anything through. */
const CAP_EUR = 5000;
const s = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const user = await verifyCustomer(req).catch(() => null);
  if (!user || !user.email) return res.status(401).json({ ok: false, error: 'UNAUTHENTICATED' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(200).json({ ok: true, claim: null });
  const me = String(user.email).toLowerCase();
  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const doc = await board.get(admin);
    const claims = Array.isArray(doc.claims) ? doc.claims : [];
    const mineHolder = (doc.holders || []).some(h => h.email && String(h.email).toLowerCase() === me);
    const own = () => { const c = claims.filter(x => x.email === me)[0]; return c ? { status: c.status, lost: c.lost, cur: c.cur, when: c.when, at: c.at } : null; };
    res.setHeader('Cache-Control', 'private, no-store');
    if (req.method === 'GET') return res.status(200).json({ ok: true, claim: own(), holder: mineHolder });
    if (mineHolder) return res.status(400).json({ ok: false, error: 'ALREADY_A_SHAREHOLDER' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const lost = Math.round(Math.max(0, +body.lost || 0) * 100) / 100;
    if (!lost) return res.status(400).json({ ok: false, error: 'AMOUNT_NEEDED' });
    const when = /^\d{4}-\d{2}(-\d{2})?$/.test(String(body.when || '')) ? String(body.when) : '';
    if (!when) return res.status(400).json({ ok: false, error: 'DATE_NEEDED' });
    const cur = CURS.indexOf(String(body.cur || '').toUpperCase()) !== -1 ? String(body.cur).toUpperCase() : 'EUR';
    /* One percent either way, because the page and the server can hold rates read a few minutes apart. */
    const inEur = await FX.toEur(admin, { [cur]: lost }).catch(() => ({ amount: lost, exact: false }));
    if (inEur.amount > (cur === 'EUR' ? CAP_EUR : CAP_EUR * 1.01)) return res.status(400).json({ ok: false, error: 'TOO_MUCH' });
    const i = claims.findIndex(x => x.email === me);
    if (i !== -1 && claims[i].status !== 'pending') return res.status(400).json({ ok: false, error: 'ALREADY_DECIDED' });
    const row = {
      id: i !== -1 ? claims[i].id : undefined, name: s(user.user_metadata && user.user_metadata.full_name, 80) || me.split('@')[0],
      email: me, lost: lost, cur: cur,
      when: when, proof: s(body.proof, 300), status: 'pending', by: me, at: new Date().toISOString()
    };
    if (i !== -1) claims[i] = row; else claims.push(row);
    doc.claims = claims;
    const r = await board.save(admin, doc, me);
    if (!r.ok) return res.status(400).json(r);
    return res.status(200).json({ ok: true, claim: { status: 'pending', lost: lost, cur: row.cur, when: when, at: row.at } });
  } catch (e) {
    console.error('FTM claim:', e.message);
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
