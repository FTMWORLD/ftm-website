/* Money a member asks FTM to send them (owner 17 December 2026).

   "The customer, when you take them to portfolio, they can withdraw, they can then input amount, and
   then we always use only Bitcoin and USDT. But if they decide to withdraw from auto trading, then when
   they click auto trading, then it takes them to the broker's login because the broker has their money."

   So this file is every payout FTM itself owes: what the member's shares have earned, affiliate
   commission and Earn daily. Auto Trading is never here - that money sits at the broker and is taken out
   there - and Investment keeps its own flow, because its unlock rules live in the engine.

   Stored in the private bucket at staff/payouts.json, never in this public repository: it carries email
   addresses and wallet addresses. A member only ever receives their own rows. */
const P = require('./push');
const FILE = 'staff/payouts.json';
const STATES = ['open', 'paid', 'refused'];

/* Only Bitcoin and USDT, as the owner said. USDT travels on several chains, so the member picks one. */
const NETWORKS = {
  TRC20: { name: 'USDT · TRON (TRC-20)', coin: 'USDT', re: /^T[1-9A-HJ-NP-Za-km-z]{33}$/ },
  ERC20: { name: 'USDT · Ethereum (ERC-20)', coin: 'USDT', re: /^0x[0-9a-fA-F]{40}$/ },
  BEP20: { name: 'USDT · BNB Smart Chain (BEP-20)', coin: 'USDT', re: /^0x[0-9a-fA-F]{40}$/ },
  SOL: { name: 'USDT · Solana', coin: 'USDT', re: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ },
  POLYGON: { name: 'USDT · Polygon', coin: 'USDT', re: /^0x[0-9a-fA-F]{40}$/ },
  BTC: { name: 'Bitcoin', coin: 'BTC', re: /^(bc1[02-9ac-hj-np-z]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/ }
};
const NETS = Object.keys(NETWORKS);

const s = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const mail = v => { const e = s(v, 160).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ''; };
const when = v => { const d = new Date(s(v, 40)); return isFinite(+d) ? d.toISOString() : null; };
const money = v => { const x = +v; return isFinite(x) && x > 0 ? Math.round(x * 100) / 100 : 0; };
const one = (v, L, d) => L.indexOf(String(v || '')) !== -1 ? String(v) : d;
function id() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
const keep = x => /^[a-z0-9]{6,20}$/.test(String(x || '')) ? String(x) : id();

function addressOk(net, addr) { const n = NETWORKS[net]; return !!(n && n.re.test(String(addr || '').trim())); }

const CLEAN = x => ({
  id: keep(x.id), email: mail(x.email), amount: money(x.amount), cur: 'EUR',
  network: one(x.network, NETS, 'TRC20'), address: s(x.address, 120),
  from: s(x.from, 120), at: when(x.at) || new Date().toISOString(),
  state: one(x.state, STATES, 'open'), doneAt: when(x.doneAt), ref: s(x.ref, 60), note: s(x.note, 500)
});
function clean(doc) { return { requests: (Array.isArray(doc && doc.requests) ? doc.requests : []).slice(0, 5000).map(CLEAN) }; }

async function get(admin) { const f = await P.read(admin, FILE, null); return Object.assign({ updated: null, by: null }, clean(f || {})); }
async function save(admin, doc, by) { const out = clean(doc); out.updated = new Date().toISOString(); out.by = s(by, 160); await P.write(admin, FILE, out); return out; }

function mineOf(doc, email) { const e = mail(email); return (doc.requests || []).filter(r => r.email === e); }
/* What a member has already asked for and FTM has not yet paid or refused. It is held back from what
   they can ask for again, so the same euro is never requested twice. */
function openOf(doc, email) { return Math.round(mineOf(doc, email).filter(r => r.state === 'open').reduce((a, r) => a + r.amount, 0) * 100) / 100; }

async function add(admin, email, amount, network, address, from) {
  const doc = await get(admin);
  const row = CLEAN({ email, amount, network, address, from, at: new Date().toISOString(), state: 'open' });
  doc.requests.push(row);
  await save(admin, doc, email);
  return row;
}

module.exports = { FILE, NETWORKS, NETS, STATES, clean, get, save, add, mineOf, openOf, addressOk };
