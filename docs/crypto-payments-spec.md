# FTM × the crypto payment partner — crypto payments: what FTM needs

**From:** FTM Wealth Nation (engineering)
**To:** our crypto payment partner (named only outside this public repository)
**Date:** 13 December 2026
**Subject:** Technical design for USDT / BTC payments in and out of FTM

---

## 1. The one-page version

FTM sells subscriptions and takes investment funding. Nigerian bank rails are failing us, so crypto
becomes a main payment method, not a side option.

**What the customer must experience:** on the FTM website they tap **Pay with USDT** (or BTC). They land on a
page, choose where their crypto is (a wallet app, Binance, Bybit, somewhere else), press **Confirm once**, and
the money leaves. FTM credits the subscription. **Target: under one minute, start to credited.**

**What we are asking the partner to build:** one API that hides the rail. FTM creates an order and listens for one
webhook. the partner decides whether that order is settled by a wallet signature, by an exchange's merchant rail, or
by a watched address. When the partner adds a new rail, **no FTM code changes.**

**Five things we need, in this order:**

1. `POST /orders` — create a payment order (idempotent, with a locked quote)
2. `GET /orders/{id}` — status, for our page to poll
3. **Signed webhook** on every status change — the only thing FTM treats as proof of payment
4. `POST /payouts` — withdrawals, money going back out to a customer's wallet
5. **Sandbox / testnet** — FTM has 151 automatic tests and ships nothing it cannot test

**The honest constraint, up front:** the one-minute promise is real for **USDT on TRON (TRC-20) and BSC
(BEP-20)** — three-second blocks, so ~20 confirmations lands inside a minute, and fees are cents. It is **not
possible for BTC**, where one block averages ten minutes. We should launch on USDT and treat BTC as a
20-to-60-minute payment that we describe honestly, or that the partner credits at zero confirmations under a risk
limit the partner sets.

---

## 2. Why "connect your wallet" means three different things

This is the part that decides the whole build, so it is worth being exact. What the customer calls
"connect my wallet" is three unrelated mechanisms:

**A. A self-custody wallet app** (Trust Wallet, MetaMask, Bitget Wallet, TronLink). The customer holds the
keys. A website can open the wallet app with a prepared transaction through **WalletConnect v2** (or a
TronLink deep link), and the customer taps Confirm once. **This is exactly the experience the brief
describes, and it is available today.**

**B. An exchange account** (Binance, Bybit, OKX). The customer does **not** hold the keys — the exchange does.
There is no public API that lets a third party pull funds out of a customer's exchange account on their
behalf. Withdrawal permissions belong to the account owner and need their own 2FA and address whitelisting.
The one-tap experience *does* exist inside those apps, but only through the exchange's own merchant product
(**Binance Pay**, **Bybit Pay**): the merchant creates an order, the customer confirms it inside the exchange
app. That needs a merchant account and KYB — the partner's, not FTM's.

**C. Everyone else.** A unique deposit address and an exact amount, watched on-chain. Works with every wallet
and every exchange, needs nothing on the customer's side, and is how most crypto payment providers actually
operate. The customer has to copy an address, so it is two to three minutes, not one.

**So the design is a ladder, best rail first.** One FTM order, one status, one webhook; the partner routes:

| Rail | Who it serves | Taps | Realistic time |
|---|---|---|---|
| A · WalletConnect / TronLink | Wallet app holders | 1 confirm | 20–60 s |
| B · Binance Pay / Bybit Pay | Exchange holders | 1 confirm | 20–60 s |
| C · Address + exact amount + QR | Everyone | copy & send | 2–3 min |

The FTM page asks one question — *"Where is your crypto?"* — and routes. Nothing else about FTM changes.

---

## 3. The API we need

All requests server-to-server over HTTPS. FTM authenticates with a bearer key; the partner signs webhooks with a
shared secret. **The browser never talks to the partner with anything that decides money.**

### 3.1 `POST /orders` — create a payment order

```json
{
  "reference":   "ftm_sub_9f2c41a8",
  "amount_usd":  49.00,
  "asset":       "USDT",
  "chain":       "TRON",
  "purpose":     "subscription",
  "customer":    { "id": "ftm_7731", "email": "member@example.com" },
  "return_url":  "https://www.ftmwealthnation.com/?app=1&pay=ftm_sub_9f2c41a8",
  "webhook_url": "https://www.ftmwealthnation.com/api/v1/pay/partner",
  "expires_in":  900
}
```

Response:

```json
{
  "order_id":   "zn_01HX...",
  "status":     "awaiting_payment",
  "pay_url":    "https://pay.partner.example/o/zn_01HX...",
  "rails":      ["walletconnect", "tron_deeplink", "address"],
  "asset_amount": "49.000000",
  "quote_locked_until": "2026-12-13T14:35:00Z",
  "address":    "TXyz...",
  "expires_at": "2026-12-13T14:45:00Z"
}
```

Two requirements that matter more than anything else in this document:

- **Idempotent on `reference`.** Posting the same reference twice returns the *same* order, never a second
  one. Customers double-tap, networks retry, our own job retries. A duplicate order means a customer pays
  twice.
- **The quote is locked.** We price in USD. Whoever carries the price movement between order and settlement
  must be named here: either the partner holds it for `quote_locked_until`, or the partner states the tolerance band
  (e.g. ±1%) inside which we still credit in full.

### 3.2 `GET /orders/{order_id}` — status

Our page polls this every 2 seconds while the customer waits.

```json
{
  "order_id": "zn_01HX...",
  "reference": "ftm_sub_9f2c41a8",
  "status": "confirming",
  "asset": "USDT", "chain": "TRON",
  "paid_amount": "49.000000",
  "credited_usd": 49.00,
  "network_fee": "1.100000",
  "tx_hash": "a1b2...",
  "confirmations": 11,
  "required_confirmations": 19,
  "updated_at": "2026-12-13T14:31:12Z"
}
```

**The status ladder we build our page against:**

`created` → `awaiting_payment` → `detected` → `confirming` → **`paid`**
and the ones that are not happy paths: `underpaid`, `overpaid`, `expired`, `failed`, `refunded`.

**`underpaid` and `overpaid` must be first-class, not an error.** In Nigeria people routinely send the network
fee *out of* the amount, so $49.00 arrives as $48.90. We need to decide per order whether a shortfall inside a
tolerance is credited in full, topped up, or refunded — so the response must tell us the exact shortfall, not
just "failed".

### 3.3 Webhook — the only proof of payment

FTM treats **only** the signed webhook as proof. A customer returning to `return_url` proves nothing; the
polling endpoint is for the user interface, not for crediting.

```
POST https://www.ftmwealthnation.com/api/v1/pay/partner
X-the partner-Signature: sha256=<hex HMAC of the exact raw body, shared secret>
X-the partner-Timestamp: 1765636272
X-the partner-Event-Id: evt_01HX...
```

- **HMAC-SHA256 over the raw body**, not over a re-serialised object.
- We reject anything with a timestamp older than **5 minutes** (replay protection).
- **At-least-once delivery with retry and backoff**, and a stable `event_id` so we can discard a repeat.
- We answer 2xx within a second and do the work asynchronously; please do not expect a long-running response.
- Please send an event on **every** status change, including `expired` and `underpaid` — not only on success.

### 3.4 `POST /payouts` — withdrawals

The other half of the brief: money going back out to a member's own wallet.

```json
{
  "reference": "ftm_wd_4411",
  "amount_usd": 250.00,
  "asset": "USDT",
  "chain": "TRON",
  "destination_address": "TAbc...",
  "customer": { "id": "ftm_7731" }
}
```

Status ladder: `queued` → `sending` → `sent` → `confirmed`, plus `failed` and `rejected`.

- **Validate the address and detect the chain before accepting**, and reject rather than guess. A USDT
  payment sent on the wrong chain is gone.
- **Never auto-retry an ambiguous payout.** If the partner cannot tell whether a broadcast succeeded, the status is
  `unknown` and a human decides. A duplicated payout is the one failure that costs real money.
- FTM side: withdrawals above a threshold already need an owner's approval in our staff console before we
  ever call this endpoint.

### 3.5 Reconciliation and sandbox

- `GET /settlements?from=&to=` — every order and payout in a window with its on-chain transaction, the network
  fee and the partner's fee, so FTM's books tie out to the chain daily. This is what keeps two companies friends in
  month three.
- **Sandbox on testnet**, with a way to *force* each outcome: underpaid, overpaid, expired, failed, a late
  confirmation. FTM runs 151 automatic tests before every release and will not ship a payment path it cannot
  test.

---

## 4. What FTM builds on our side

So the boundary is unambiguous:

- **Our pay page** (`/?app=1&pay=…`): the "Where is your crypto?" question, the QR, the exact amount with a
  copy button, a live countdown to `expires_at`, and the status, polled from `GET /orders/{id}`. Phone first —
  most of our members are on a phone.
- **`POST /api/v1/pay/partner`**: signature check, timestamp check, `event_id` de-duplication, then credit the
  subscription or the investment and email the member. Idempotent — the same event twice credits once.
- **The order is created server-side from our own price list.** The browser never sends an amount. A customer
  cannot propose what they owe.
- **Staff console**: every order and payout with its the partner id and transaction hash, so support can answer "has
  my payment arrived?" in one look.
- **Our own records stay the source of truth** for what a member is owed; the partner is the source of truth for what
  moved on-chain. The daily reconciliation is where the two must agree.

---

## 5. What we need from the partner to start

1. Sandbox credentials and the API reference for the four endpoints above.
2. The shared webhook secret, and the IP addresses the webhooks come from, so we can allowlist them.
3. **Assets and chains at launch: USDT on TRON (TRC-20) and on BSC (BEP-20).** These are what our market
   actually holds and the fees are cents. BTC second, with its honest timing.
4. The fee schedule, and who carries the price movement inside the quote window.
5. Limits: minimum and maximum per order, per customer per day.
6. Which rails exist today and which are roadmap — specifically whether a **Binance Pay / Bybit Pay merchant
   account** is in place or being applied for, since that has the longest lead time and serves the largest
   group of our customers.
7. Settlement: where the partner holds the funds and how FTM draws them down.

---

## 6. Phasing — what can ship in days

The brief says "the nearest to it right now", and that is the right instinct. Suggested order:

- **Phase 1 (days): Rail C, USDT on TRON and BSC.** Unique address, exact amount, QR, chain watching, signed
  webhook. No wallet integration at all. This already makes a real USDT subscription payment work end to end,
  and everything built here is reused by every later rail.
- **Phase 2: Rail A, WalletConnect v2 and TronLink.** This is where the one-tap, one-minute promise is
  actually delivered, for self-custody wallets.
- **Phase 3: Rail B, Binance Pay and Bybit Pay.** The biggest group of customers, the longest lead time
  because of merchant onboarding. Start the application now, in parallel with Phase 1.
- **Phase 4: payouts**, once money in is proven.

If FTM has a signed webhook and an idempotent order endpoint, Phases 2, 3 and 4 add rails without FTM
shipping a single line of new payment code. That is the whole point of the design.

---

*Questions to FTM engineering through the FTM Wealth Nation office.*
