/* FTM prop orders and member requests (owner 14 December 2026).

   The flow the owner described: a member opens FTM prop, reads it, chooses the account size, taps
   "Take this account", pays through Stripe, and comes back. From that moment FTM has work to do that
   the member cannot do themselves - the prop firm only lets FTM's own IP touch the account - so every
   later wish of theirs (stop the trading, withdraw) is a REQUEST to FTM, which FTM carries out on the
   account and reports back.

   This file is that waiting room. It holds only what the engine cannot know:
     orders    one per paid account: who, which size, which style, when, whether the payment is
               confirmed, and how far the setting-up has got (paid -> buying). The engine owns the
               later stages (credentials -> live) and every figure once the account trades.
     requests  stop and withdraw wishes: who, which account, what they asked for, and what FTM did.

   Stored in the private bucket at staff/prop.json, never in this public repository: it carries
   members' email addresses. A member only ever receives their own rows.

   On payment: a member coming back from Stripe proves nothing - anybody can open that address. So an
   order starts as paid 'claimed' and the member's screen says FTM is checking the payment. It becomes
   'confirmed' when the Stripe webhook (or a member of staff) confirms it, and only a confirmed order
   is a signal to buy an account. */
const P = require('./push');
const FILE = 'staff/prop.json';
const SIZES = ['100', '200'];
const STYLES = ['cons', 'bal', 'grow'];
const STAGES = ['paid', 'buying'];
const KINDS = ['stop', 'withdraw'];
/* 'await' is a transfer FTM has not seen yet; 'claimed' is a card payment the member says they made.
   Neither is money in hand: only 'confirmed' tells FTM to buy an account. */
const PAID = ['await', 'claimed', 'confirmed', 'refused'];
/* How the member paid (owner 20 December 2026): "payment processes of Stripe, local transfers, and crypto.
   Very important, USDT and Bitcoin." */
const VIA = ['stripe', 'transfer', 'usdt', 'btc'];
/* Where FTM takes a local transfer. Empty until an owner fills it in the staff console: the page then says FTM
   will send the details, and never shows a blank account number. Never in this public repository. */
const BANK = () => ({ eur: { holder: '', iban: '', bic: '', bank: '', note: '' }, ngn: { holder: '', account: '', bank: '', note: '' } });
const STATES = ['open', 'done', 'refused'];
const s = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const mail = v => { const e = s(v, 160).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ''; };
const when = v => { const d = new Date(s(v, 40)); return isFinite(+d) ? d.toISOString() : null; };
const money = v => { if (v === '' || v == null) return null; const x = +v; return isFinite(x) && x >= 0 ? Math.round(x * 100) / 100 : null; };
const one = (v, L, d) => L.indexOf(String(v || '')) !== -1 ? String(v) : d;
function id() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
const keep = x => /^[a-z0-9]{6,20}$/.test(String(x || '')) ? String(x) : id();

/* What each account size costs. The two Stripe payment links live in the page, not here: this is the
   price the order is recorded against, so a later change of price never rewrites an old order. */
const FEE = { '100': 1000, '200': 2000 };

const CLEAN = {
  orders: x => ({
    id: keep(x.id), email: mail(x.email), size: one(x.size, SIZES, '100'), style: one(x.style, STYLES, 'bal'),
    fee: money(x.fee) != null ? money(x.fee) : FEE[one(x.size, SIZES, '100')], cur: 'EUR',
    at: when(x.at) || new Date().toISOString(), paid: one(x.paid, PAID, 'claimed'), paidAt: when(x.paidAt),
    stage: one(x.stage, STAGES, 'paid'), stageAt: when(x.stageAt), ref: s(x.ref, 60), note: s(x.note, 500),
    via: one(x.via, VIA, 'stripe'), payer: s(x.payer, 80), country: s(x.country, 2).toUpperCase()
  }),
  requests: x => ({
    id: keep(x.id), email: mail(x.email), account: s(x.account, 60), kind: one(x.kind, KINDS, 'stop'),
    amount: money(x.amount), cur: 'EUR', at: when(x.at) || new Date().toISOString(),
    state: one(x.state, STATES, 'open'), doneAt: when(x.doneAt), note: s(x.note, 500)
  })
};
const KEYS = Object.keys(CLEAN);
const EMPTY = () => ({ orders: [], requests: [] });
function bankOf(b) { const d = BANK(), o = (b && typeof b === 'object') ? b : {};
  Object.keys(d).forEach(r => { const src = (o[r] && typeof o[r] === 'object') ? o[r] : {};
    Object.keys(d[r]).forEach(f => { d[r][f] = s(src[f], f === 'note' ? 300 : 80); }); });
  return d; }
/* A region's details are only worth showing when FTM can actually be paid into them. */
function bankReady(r) { return !!(r && r.holder && (r.iban || r.account)); }
function clean(doc) { const out = {}; KEYS.forEach(k => { out[k] = (Array.isArray(doc && doc[k]) ? doc[k] : []).slice(0, 5000).map(CLEAN[k]); }); out.bank = bankOf(doc && doc.bank); return out; }

async function get(admin) { const f = await P.read(admin, FILE, null); return f && Array.isArray(f.orders) ? clean(f) : Object.assign(EMPTY(), { updated: null, by: null }); }
async function save(admin, doc, by) { const out = clean(doc); out.updated = new Date().toISOString(); out.by = s(by, 160); await P.write(admin, FILE, out); return out; }

/* Everything one member may see about their own prop accounts. Never another member's row. */
function mine(doc, email) {
  const me = mail(email); if (!me) return { orders: [], requests: [] };
  const own = L => (L || []).filter(r => r.email === me);
  return {
    orders: own(doc.orders).map(o => ({ id: o.id, size: o.size, style: o.style, fee: o.fee, cur: o.cur, at: o.at, paid: o.paid, stage: o.stage, stageAt: o.stageAt, via: o.via, payer: o.payer })),
    requests: own(doc.requests).map(r => ({ id: r.id, account: r.account, kind: r.kind, amount: r.amount, cur: r.cur, at: r.at, state: r.state, doneAt: r.doneAt }))
  };
}

/* One open request of a kind per account at a time: a member tapping twice must not make FTM do it twice. */
function openRequest(doc, email, account, kind) {
  const me = mail(email);
  return (doc.requests || []).find(r => r.email === me && r.state === 'open' && r.kind === kind && (!account || r.account === s(account, 60))) || null;
}

module.exports = { get, save, clean, mine, openRequest, bankOf, bankReady, FILE, KEYS, SIZES, STYLES, STAGES, KINDS, PAID, VIA, STATES, FEE, BANK, id };
