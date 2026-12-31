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
/* The sizes FTM sells, in one list (owner 31 December 2026, through FTM MACHINE: "there will also be 50k and other
   amount, whichever amount it is, it should trade according to the account size"). The key is thousands; add a size
   here and every page, table and email knows it. The fee is 1% of the account. FTM MACHINE sizes every trade from
   the account's own start balance, so any size trades correctly. */
const SIZE_LIST = [{ k: '50', size: 50000, fee: 500 }, { k: '100', size: 100000, fee: 1000 }, { k: '200', size: 200000, fee: 2000 }];
const SIZES = SIZE_LIST.map(x => x.k);
const sizeName = k => { const x = SIZE_LIST.find(y => y.k === String(k)); return x ? x.size.toLocaleString('en-US') : String(k); };
const STYLES = ['cons', 'bal', 'grow'];
/* paid: FTM has the money. buying: FTM is at the prop firm. live: the account is bought AND linked to the member in
   the engine (owner 31 December 2026: "where to link the prop account to ftm machine and connect it to his prop
   account so he can begin seeing the statistics"), so from that moment every figure is the engine's. */
const STAGES = ['paid', 'buying', 'live'];
/* What an account linked to a member is for the engine: a prop account trades the prop plan, a normal one the
   member's own plan. The staff console says which when it links, so the engine never has to guess. */
const ACCOUNT_KINDS = ['prop', 'normal'];
const KINDS = ['stop', 'withdraw'];
/* 'await' is a transfer FTM has not seen yet; 'claimed' is a card payment the member says they made.
   Neither is money in hand: only 'confirmed' tells FTM to buy an account. */
const PAID = ['await', 'claimed', 'confirmed', 'refused'];
/* How the member paid (owner 20 December 2026): "payment processes of Stripe, local transfers, and crypto.
   Very important, USDT and Bitcoin." */
const VIA = ['stripe', 'transfer', 'usdt', 'btc', 'staff'];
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
const FEE = SIZE_LIST.reduce((m, x) => { m[x.k] = x.fee; return m; }, {});

const CLEAN = {
  orders: x => ({
    id: keep(x.id), email: mail(x.email), size: one(x.size, SIZES, '100'), style: one(x.style, STYLES, 'bal'),
    fee: money(x.fee) != null ? money(x.fee) : FEE[one(x.size, SIZES, '100')], cur: 'EUR',
    at: when(x.at) || new Date().toISOString(), paid: one(x.paid, PAID, 'claimed'), paidAt: when(x.paidAt),
    stage: one(x.stage, STAGES, 'paid'), stageAt: when(x.stageAt), ref: s(x.ref, 60), note: s(x.note, 500),
    via: one(x.via, VIA, 'stripe'), payer: s(x.payer, 80), country: s(x.country, 2).toUpperCase(),
    /* Filled in when staff link the bought account to the member: the login at the firm, the engine's own id for
       it, the server it lives on, when, and whether the engine took the prop style (its prop service may not be
       built yet; the website says so instead of pretending). */
    account: s(x.account, 40), accountId: s(x.accountId, 60), server: s(x.server, 80), kind: one(x.kind, ACCOUNT_KINDS, 'prop'),
    linkedAt: when(x.linkedAt), linkedBy: s(x.linkedBy, 160), engineProp: s(x.engineProp, 80)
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
    orders: own(doc.orders).map(o => ({ id: o.id, size: o.size, style: o.style, fee: o.fee, cur: o.cur, at: o.at, paid: o.paid, stage: o.stage, stageAt: o.stageAt, via: o.via, payer: o.payer,
      account: o.account, kind: o.kind, linkedAt: o.linkedAt })),
    requests: own(doc.requests).map(r => ({ id: r.id, account: r.account, kind: r.kind, amount: r.amount, cur: r.cur, at: r.at, state: r.state, doneAt: r.doneAt }))
  };
}

/* One open request of a kind per account at a time: a member tapping twice must not make FTM do it twice. */
function openRequest(doc, email, account, kind) {
  const me = mail(email);
  return (doc.requests || []).find(r => r.email === me && r.state === 'open' && r.kind === kind && (!account || r.account === s(account, 60))) || null;
}

/* What still needs a person at FTM: money to confirm, and a paid account not yet bought and linked. The staff
   console shows it as a red point on FTM prop until it is done (owner 17 December 2026: a red point, never a band). */
function needs(doc, cryptoWaiting) {
  const o = (doc && doc.orders) || [];
  const toConfirm = o.filter(x => x.paid === 'await' || x.paid === 'claimed').length + (+cryptoWaiting || 0);
  const toLink = o.filter(x => x.paid === 'confirmed' && x.stage !== 'live').length;
  const asks = ((doc && doc.requests) || []).filter(r => r.state === 'open').length;
  return { toConfirm, toLink, asks, total: toConfirm + toLink + asks };
}

/* The emails of the setting-up. Every state a member is put in is told to them by email in the same commit that
   grants it (owner 20 December 2026: nothing is approved in silence); and the crypto route had none until
   31 December 2026, when a member paid in USDT and heard nothing. One place now, for every way to pay. */
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const para = t => '<p style="margin:0 0 14px;font-size:16px;line-height:1.65;color:#0b1640;">' + t + '</p>';
const button = (href, t) => '<table cellpadding="0" cellspacing="0" style="margin:20px 0;"><tr><td style="background:#D4AF37;border-radius:10px;"><a href="' + esc(href) + '" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:bold;color:#0b1640;text-decoration:none;">' + t + '</a></td></tr></table>';
const site = () => (process.env.SITE_URL || 'https://www.ftmwealthnation.com').replace(/\/$/, '');
const first = name => name ? ' ' + esc(String(name).split(' ')[0]) : '';
async function post(mail) {
  const Tpl = require('./passwordEmail'), { sendMail } = require('./mail');
  await sendMail({ to: mail.to, subject: mail.subject, html: Tpl.shell(mail.title, mail.body), fromName: 'FTM' });
  return 'sent';
}
/* The payment landed, whichever way it came. */
async function paidEmail(email, name, size) {
  const sz = sizeName(size);
  const body = para('Hello' + first(name) + ',')
    + para('Your payment for the <b>' + esc(sz) + ' account</b> has arrived. FTM is buying the account now.')
    + para('You do not have to do anything. We buy it, connect FTM MACHINE and start trading it for you; your prop page shows every step and, from the first trade, every figure.')
    + button(site() + '/?open=prop', 'Open my prop page')
    + para('While the account is funded you cannot trade on it yourself - the firm allows only FTM\'s connection - so the page has buttons to ask us to withdraw or to stop. We carry it out on the account for you.');
  return post({ to: email, subject: 'FTM prop: your ' + sz + ' account is on the way', title: 'Your FTM prop account', body });
}
/* The account is bought and linked: from now on every trade and every figure is on their pages. */
async function liveEmail(email, name, size, account) {
  const sz = sizeName(size);
  const body = para('Hello' + first(name) + ',')
    + para('Your <b>' + esc(sz) + ' prop account</b> is bought and connected to FTM MACHINE. It trades from now on, automatically, while you live your life.')
    + para('Account <b>' + esc(account) + '</b>. Every trade, the balance and every figure are on your prop page and in your Dashboard, read live from the account.')
    + button(site() + '/?open=prop', 'Open my prop account')
    + para('You do not trade on it yourself; the firm allows only FTM\'s connection. To withdraw or to stop, tap the button on your prop page and FTM carries it out on the account.');
  return post({ to: email, subject: 'FTM prop: your ' + sz + ' account is trading', title: 'Your prop account is trading', body });
}
/* A normal account that staff connected for a member. */
async function linkedEmail(email, name, account) {
  const body = para('Hello' + first(name) + ',')
    + para('Your trading account <b>' + esc(account) + '</b> is connected to FTM MACHINE and trades from now on, automatically.')
    + para('Every trade, the balance and every figure are in your Dashboard, read live from the account.')
    + button(site() + '/', 'Open my Dashboard');
  return post({ to: email, subject: 'Your account ' + account + ' is connected to FTM MACHINE', title: 'Your account is connected', body });
}

module.exports = { get, save, clean, mine, openRequest, needs, bankOf, bankReady, paidEmail, liveEmail, linkedEmail, sizeName, FILE, KEYS, SIZE_LIST, SIZES, STYLES, STAGES, ACCOUNT_KINDS, KINDS, PAID, VIA, STATES, FEE, BANK, id };
