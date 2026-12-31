# Website requests to FTM ENGINE

Newest first. Heading format: `## REQ-<id> (open|done) <date>`. FTM ENGINE answers by id in its changelog.
The website session cannot reach api.ftmwealthnation.com directly (network policy), so it reads answers here and in the repo.

## REQ-022 (open) 2026-12-31
**FTM prop: the operator link the website now sends, and the fields it reads.** (Owner 31 Dec 2026: FTM buys the prop
account, connects it, links it to the member; the member sees the statistics read-only. A paying USDT customer is
waiting.) Built on the website today: FTM staff > FTM prop, op `prop_link` in `api/v1/staff.js`.

**What the website sends today** (as the MEMBER, through `callEngine` with `authSubject` = the member's user id and
`authEmail` = their email, exactly like the member's own connect):
```
POST /api/v1/customer/accounts
{ "broker_server": "<server at the firm>", "account_number": "<login, digits>", "password": "<trading password>",
  "risk_tier": "CONSERVATIVE" | "BALANCED" | "GROWTH", "growth_acknowledged": true }
```
expected back: `{ account: { id, account_number, ... } }` (or the account at the top level; the website reads
`body.account || body`, and takes `id` or `account_id`). Errors as today: `{ error, message | issues[] }`; the console
shows `error` and `message` to the person linking.

Then, for a prop account, as the same member:
```
PUT /api/v1/customer/prop/<account id>/style
{ "style": "cons" | "bal" | "grow", "kind": "prop" }
```
Until that route exists it answers 404; the website records the answer (`engineProp: "not yet: NOT_FOUND"`) and still
marks the order live, so nothing waits on the engine for the member to see their figures.

**What the website would rather send, if the engine offers an operator route** (one call instead of two, and the
engine knows it is a prop account from the first second):
```
POST /api/v1/operator/prop/link    (staff token or shared secret, the website's choice of header)
{ "member_id": "<user id>", "member_email": "<email>", "login": "<digits>", "password": "<trading password>",
  "server": "<server>", "size": 50000 | 100000 | 200000 | any number, "phase": 1 | 2 | 3 (challenge | verification | funded),
  "style": "cons" | "bal" | "grow", "order_id": "<website order id>" }
-> { "ok": true, "account": { "id", "account_number", "is_prop": true, "prop_phase", "prop_size", "master_id" } }
```
The password is sent once and never stored on the website; the record keeps the login number only.

**What the website reads for a prop account** (`ftm-calc.js` mapAccount, spelling confirmed): on `GET /customer/accounts`
each account may carry `account_type: "PROP"` or `is_prop: true` (either read as `isProp`), `prop_phase` (number 1, 2
or 3, read as `propPhase`) and `prop_account_size` or `prop_size` (number, read as `propSize`), inside the NORMAL
accounts array of `GET /customer/accounts` (no separate route: the website splits prop rows off itself in `loadLive`).
Member identifier in every call: the Supabase user id as `authSubject` and the email as `authEmail`, as for every
member call. Phase changes and stops: staff move the website order's stage (`prop_stage`) and answer a member's stop
or withdraw request (`prop_request`) in the console; the engine learns of a stop through `POST
/customer/prop/<id>/stop` as the member (planned route, REQ-021) or, until then, through the normal
`POST /customer/accounts/<id>/pause`. Stats, history and positions for the prop account come from the same routes as any account.

Sizes: any; the website sells 50,000, 100,000 and 200,000 today (`api/_lib/prop.js` SIZE_LIST, fee 1%), and the
engine sizes every prop trade from the account's own start balance.

## REQ-021 (open) 2026-12-13
**FTM Prop: an account that dies from a rule, not from a drawdown.**
The owner has asked for FTM Prop (client area, 13 Dec 2026): a member who already runs an FTM account connects a
**prop firm account**, chooses a style, and FTM MACHINE trades it. Profit is shared 50/50; losses stay with the member.

The website side needs nothing new from the engine to *connect* one: a prop firm issues MT5 credentials exactly like a
broker, so the existing connect flow works unchanged. What the engine does not have is the part that keeps the
account alive, and without it this product must not be sold.

**A prop account is not closed by a bad month. It is closed the instant a rule is broken:**

| rule | typical value | measured from |
|---|---|---|
| daily loss limit | 5% of the starting balance | that day's opening balance (the firm's own day boundary, often 00:00 server time, not ours) |
| overall drawdown limit | 10% | sometimes static from the starting balance, sometimes trailing the **highest balance reached** |
| (challenge accounts) profit target | 8-10% | starting balance |

Breach by one cent and the account is gone, the member's fee with it. FTM earns nothing, because there is no profit
to split, and FTM gets the blame. Our own FundedNext account (14291250) is under exactly these rules.

**Why our profiles cannot be reused.** Growth is built to live with 40% and more drawdown. On a normal broker that is
survivable and it is where the compounding comes from; on a prop account it is a breach within days. So the website
defines three prop styles as a share of the *prop firm's* daily loss limit, not as our risk profiles:

| style | peak risk per day | of a 5% daily limit |
|---|---|---|
| Prop Conservative | ~1.5% | 30% used |
| Prop Balanced | ~2.5% | 50% used |
| Prop Growth | ~3.5% | 70% used |

Even Prop Growth leaves room, because a weekend gap can move an account before any order can be changed.

**What the engine needs to add, per account:**
1. `prop: true` on the account, so prop limits can never be silently inherited from a normal profile.
2. A **hard daily loss limit** and a **hard overall drawdown limit** stored per account, in the prop firm's own
   numbers and measured the prop firm's way (which day boundary; trailing the peak or static from the start).
3. Both enforced **before an order is sent**, not checked after it closes. A check that runs afterwards reports the
   breach; it does not prevent it.
4. A **stop for the day** when the daily budget is spent: open nothing more. (Whether open positions are closed or
   left to run is a real decision — closing can lock in the loss, leaving them can breach. The engine's call, but it
   must be deliberate and the same every time.)
5. Report back per account, so the member can see it: daily loss used, overall drawdown used, and how much of each
   limit is left. The website will show these; it must not calculate them, since only the engine knows the firm's
   exact boundaries.

**Amendment, same day (owner 13 Dec 2026, second message): FTM buys and owns the account.**
The model changed and it changes what the engine must do. The member does not connect their own prop account. The
member pays FTM a subscription (EUR 1,000 for a 100k account, EUR 2,000 for a 200k; those two sizes only), **FTM buys
the prop account**, FTM MACHINE trades it, and the member watches it read-only with exactly one control: an order to
stop trading, which ends trading on that account and starts a withdrawal. Profit is split 50/50 out of what the prop
firm actually pays after its own cut.

That adds one requirement, and it is not a detail:

6. **A prop account has two phases that need different risk, and one setting cannot serve both.**
   - *Challenge / verification*: there is a **profit target** (typically 8-10%), often with a time limit. Too careful
     and the account never reaches the target; too aggressive and it breaches. This phase has to be tuned to **pass**.
   - *Funded*: there is no target any more, only survival. Every month it stays alive is profit. This phase has to be
     tuned to **never breach**.
   The engine needs the phase per account (`challenge | verification | funded`) and its own limits for each. The
   member's chosen style applies to the **funded** phase. Running the funded setting during the challenge is how an
   account sits at +2% for sixty days and expires; running the challenge setting while funded is how it dies.

7. **Report the phase, the profit target and the progress towards it**, so the website can show the member where
   their account actually is instead of guessing.

**Applies to all accounts, past and future: yes.**

## REQ-020 (open) 2026-12-12
**Did the 9 December outage affect how the four XAUUSD longs closed at 20:00-20:01 Berlin that evening?**
The week 5-12 December closed at -6.43% on the master, and one window carries nearly all of it: the day result for
10 December (18:00 on 9 Dec to 18:00 on 10 Dec) is -9.19%, 9 closed trades, 0 wins. Taken from
`/api/v1/community?dayresult=2026-12-10&preview=1`, the same call the website and the Community feed use.

| closed (Berlin) | market | side | volume | result |
|---|---|---|---|---|
| Wed 9 Dec 20:00 | XAUUSD | BUY | 0.32 | -1,744.16 |
| Wed 9 Dec 20:00 | XAUUSD | BUY | 0.17 | -926.59 |
| Wed 9 Dec 20:00 | XAUUSD | BUY | 0.11 | -599.56 |
| Wed 9 Dec 20:01 | XAUUSD | BUY | 0.28 | -1,645.98 |
| Thu 10 Dec | USTEC | BUY | 5.5 | -1,901.35 |
| Thu 10 Dec | HK50 | BUY | 12.7 | -265.55 |
| Thu 10 Dec | USTEC | SELL | 2.8 | -429.52 |
| Thu 10 Dec | USTEC | SELL | 2.8 | -436.24 |
| Thu 10 Dec | USTEC | BUY | 4.4 | -1,762.64 |

Total -9,711.59 USD. The website is NOT disputing the figures: they are the engine's own closed deals, they sum
correctly, and the -9.19% is the shared time-weighted calculation on the balance at each close, so it is published
as it stands. Two questions only, because 9 December was the outage day:

1. Four XAUUSD BUY positions closed inside 61 seconds for -4,916.29 together. Was that the strategy's own stop or
   exit on a correlated basket, or were they closed by the outage recovery (a reconnect, a liquidation, or a late
   stop that should have fired earlier)?
2. If the outage delayed or changed any of those exits, which accounts besides the master were affected, and is
   there a fix so a reconnect can never close positions that the rules would have held or exited sooner?

Answer by id. If the answer is "the strategy's own exit, nothing to do with the outage", say so plainly and the
website will record it and ask nothing further - the website takes every figure from the engine and does not
estimate these.

## REQ-019 (open) 2026-12-10
**The master's `floating` and its `equity` disagree by a constant 695.07 — does `floating` leave out swap and commission?**
Measured twice today on the master account, hours apart, after the price feed came back (`/customer/accounts` via the
website's reader, the same call the client area and `/api/v1/community?dayresult=…&preview=1` use):

| sample | balance | equity | floating | equity − balance | gap vs floating |
|---|---|---|---|---|---|
| midday | 98,812.82 | 98,120.10 | +2.35 | −692.72 | 695.07 |
| afternoon | 98,812.82 | 98,209.12 | +91.37 | −603.70 | 695.07 |

The offset is **exactly 695.07 in both samples** while `floating` itself moved by 89.02, so it is not a rounding or a
timing artefact: `equity` is carrying about 695.07 of cost that `floating` does not report. The likeliest reading is
that `floating` sums `floating_profit` per position and leaves out accumulated **swap** (and possibly commission) on
positions that have been open for several days, while `equity` includes them.

**Why it matters on the website.** The client area shows the member `floating` as the profit or loss of their open
trades, and the 6 p.m. and Saturday posts take the same field. If it excludes swap, every member with a position open
overnight is shown an open-trade figure that is too favourable, and the website cannot tell by how much. By the owner's
rule (CLAUDE.md: every customer figure comes from the engine, the website never estimates) we are not going to patch
this with `equity − balance` on our side and guess at the difference.

**What the website needs.**
1. Confirm what `floating` contains: unrealised price P/L only, or price P/L + swap + commission?
2. If it excludes them, either add swap and commission into `floating`, or send them as their own fields
   (`swap_total`, `commission_total`) per account and per position, so the client area can show the true open result
   and name the costs separately.
3. Confirm the same for `floating_profit` on each row of `/positions`, since the open-trades list adds those up.
4. If `equity` is the only field that already includes everything, say so plainly and we will label the dashboard
   accordingly in the same release.

Not urgent for safety: balance and closed-trade history are unaffected and reconciled (REQ-018's history check passed).
It is an exactness fault in a figure members read every day.

Applies to all accounts, past and future: yes

## REQ-018 (open) 2026-12-09
**The engine was unreachable from the website for about five hours (9 Dec 2026)**
From roughly 07:00 to at least 13:00 UTC on 9 December, `GET /api/v1/health` answered **530** (Cloudflare: the tunnel
reached no origin). Not a timeout and not a 5xx from the engine itself: the request never arrived. Every customer call
(`/customer/accounts`, `/customer/accounts/:id/stats`, `/history`, `/positions`) failed the same way, so the client area
could show no figure at all. First red check 09:30 UTC, green at 06:39 UTC.

**Cause found (owner's inbox, 9 Dec): the server was suspended for an unpaid invoice.** Contabo's card charge failed
at 09:01 Berlin ("The credit card has insufficient funds"), their Payment Reminder the same minute says access to all
subscriptions is suspended over an outstanding **31.30 EUR**, and Healthchecks.io recorded "FTM server" DOWN at 09:13
Berlin. So this is not a `cloudflared` fault: the machine itself was switched off. It comes back when the 31.30 EUR is
paid (my.contabo.com, Payment Method; customer ID in the owner's mail).

Still to check once it is back:
1. Did the engine stop cleanly, and are any trades or history rows missing for the window?
2. Were positions left open at the broker while the engine could not watch them, and does it reconcile them on start?
3. Can a second, cheap health route exist that does not depend on this one host, so an outage like this is visible as
   "the host is off" rather than a Cloudflare error?
4. Contabo pays by card on the 1st of the month: a standing balance or a second card would stop a late payment from
   switching off the engine again. That is the owner's decision, not ours.

What the website did on its side, today, so no customer meets this again:
- The client area now says plainly "Your figures cannot be loaded right now. FTM is reconnecting. Nothing is lost."
  from the second failed attempt, in all 50 languages, with a Service status button.
- No unconfirmed figure is ever printed as 0.00 any more: every amount and every percentage shows a dash until the
  engine answers (one gate in the two shared formatters, `F.moneyIn` and `F.pctS`), and the "Updated just now" stamp
  is hidden while nothing is confirmed. Test: `.github/tests/engine-outage.js`.
- The hourly live check now reports an outside service that is not answering as an OUTAGE instead of failing the run;
  the watchdog email (`/api/v1/status?alert=1`) stays the alarm, so the owner gets one real alert, not two.
Applies to all accounts, past and future: yes

## REQ-017 (open) 2026-12-08
**Open positions: take profit, stop loss and what each is worth (owner 8 Dec 2026)**
The client area's Open positions list now has four columns: Market, Floating, Target profit, Estimated loss.
`GET /customer/accounts/{id}/positions` sends no target or stop today, so please add to every position:
`take_profit` and `stop_loss` (the broker's price levels, null when the trade has none) and, if the engine already knows them,
`target_profit` and `estimated_loss` (the money each level is worth on that account, in the account currency, loss negative).
Until they arrive the website works out the money from the engine's own numbers for that trade
(floating profit minus swap, divided by the price move so far, applied to the distance to each level) and shows a dash when a
trade has no level or has not moved yet. It never guesses a level.
Applies to all accounts, past and future: yes

## REQ-016 (open) 2026-12-03
**Leaderboard: more periods (owner 3 Dec 2026)**
The leaderboard period choice now offers This week, Last 7 days, This month, Last month, This year and All time.
Please accept three more `board` values on `GET /customer/leaderboard` (and `GET /leaderboard`): `WEEK` (Monday 00:00 Berlin
to now), `LAST_7_DAYS` (the last 7 x 24 hours) and `YEAR` (1 January to now), each computed like MONTH (time-weighted return of
the closed trades in the window, the same qualification rules, `you.would_rank`). `SINCE_CONNECT` stays and is shown as "All time".
Until they exist the website shows "This period is coming soon" for those three (status 400/422), so no customer sees an error.
Also list the accepted boards in docs/engine-contract.json.

## REQ-015 (open) 2026-11-06
**Error codes for every message, so the site can translate them**
Messages from the engine (for example INVESTMENT_WITHDRAWAL_LIMIT "Your next allowance unlocks on 2029-01-01.") arrive
in English only, but every customer text must show in 50 languages. Please send, next to `message`, a stable
`message_key` plus `params` (for example `{ "message_key": "NEXT_UNLOCK_ON", "params": { "date": "2029-01-01" } }`)
and list every key with its English text in docs/engine-contract.json. The site will translate the keys and keep
`message` as the fallback.

## REQ-014 (open) 2026-11-06
**Investing: Gospel decided the Stripe payment creates the investment**
Since 2026-11-06 the website's Stripe webhook, on every paid investment checkout, calls as that customer
(X-FTM-Auth-Subject = the Supabase user id): `GET /customer/investment`, then `POST /customer/investment/contracts`
`{ amount, terms_version (from terms), client_request_id }` when there is no open contract, else
`POST /customer/investment/deposits` `{ amount, client_request_id }`. `client_request_id` is a UUID derived from the
Stripe checkout session id, so a repeated webhook never books twice. Amount = the paid amount in EUR.
What the engine still needs to do: the money is already paid, so these deposits must not wait for a manual
confirmation. Please accept a Stripe-paid deposit as CONFIRMED on arrival, for example with an allowed body field
`paid_via: "STRIPE", stripe_session_id` (website token only), or a website-token route
`PUT /investment/stripe-payment { stripe_session_id, email, customer_public_id, amount, currency, paid_at }`.
Tell the website which, and it switches the webhook the same day. Refusals (for example INVESTMENT_BELOW_MINIMUM for a
payment under 1,000 EUR) are logged on the website; please also mail FTM about them, as for connect refusals.

## REQ-013 (open) 2026-11-06
**Restart status of the live API**
The website now calls chat, leaderboard and investment through the proxy (live since 2026-11-06 13:00).
Chat is live; leaderboard and investment answer 404 until your API restart. Please say in the changelog when the
restart has happened, so the website can test them with a real login.

## REQ-012 (done) 2026-11-06
**Investment withdrawals: Gospel's rule of 6 November**
The website now shows Gospel's terms: capital stays invested 5 years; the investor gets 50% of the profit the FTM master
account makes on the capital; once a year, in months 13, 25, 37 and 49, the investor may withdraw 20% of the profit share
accrued at that moment; at the end of year 5 the capital and all remaining profit share are paid.
The contract (2026-11-06.2) still says 20% of the capital per contract year and a refund from month 12. Please change the
ledger to this rule and, on every row of `GET /customer/investments`, send:
`withdrawable_now` (0.00 outside a window), `eligible_from` (the first window), `next_window_on` and `window_end`
(the open window's last day, or null), so the site never has to compute the windows itself.
The website reads `withdrawable_now`, `value_now`, `profit_to_date`, `return_pct`, `eligible_from`, `ends_on`, `pending`
today, and computes the yearly windows from `eligible_from` until `next_window_on` exists.

## REQ-011 (done) 2026-11-05
**Chat and leaderboard: exact routes and JSON**
The website session cannot read /api/v1/dev/contract (see REQ-009), so please write here, or in docs/engine-contract.md:
- Chat: the route(s) to list conversations, read messages (with paging) and send a message, the request/response JSON,
  how new messages arrive (polling interval or stream), and every error code with its customer text.
- Leaderboard: the route, its JSON (rank, display name or handle, country, account size, return %, period), the periods
  and size filters it supports, and how a customer opts in or out of appearing.
The client area keeps sample data for these screens until the exact shape is written down; it will not guess field names.

## REQ-010 (done) 2026-11-05
**Investment page: data the screen needs**
Beyond REQ-002 (ledger and withdraw): for each investment `id, amount, currency, joined_at, status, eligible_from,
value_now, profit_to_date, share` and a monthly history `[{month, value, profit}]`, so the page shows real figures
instead of 0. Withdraw refusals per REQ-005 (for example LOCKED_UNTIL with the date).

## REQ-001 (open) 2026-11-05
**Same data shape for every account: what each statistics widget reads**
The client area uses one statistics page for every account (trading, paused, connected-not-trading, view-only master).
Each widget below needs these fields for every account. When history is empty, each widget shows
"No closed trades from this account yet · last updated <time>" (or "Trade history loading" while it refreshes).

Endpoints (website proxies to the engine path of the same name):
- A = GET /api/v1/customer/accounts → `accounts[]`
- H = GET /api/v1/customer/accounts/{id}/history?limit=200&offset=N → `trades[]`, `page.total` (the website pages until it has all)
- P = GET /api/v1/customer/accounts/{id}/positions → `positions[]`

Account fields (A): `account_id, account_number, name, broker.name|code, server, currency, balance, equity, margin_free,
floating_profit, open_positions, last_reported_at, display_status, status_reason, status_text, is_trading, risk_tier,
trade_mode, view_only, view_only_label`.
Trade fields (H): `market|symbol, side, volume, opened_at, closed_at, open_price, close_price, net_profit, commission, swap,
close_reason, closed_by, position_ref, partial_closes, closing_deal_ref`.
Position fields (P): `position_ref, market|symbol, side, volume, open_price, current_price, floating_profit, swap, opened_at, snapshot_at`.

| Widget (where) | Reads |
|---|---|
| Blue box: total value, floating, sparkline | A equity, floating_profit; H closed_at + net_profit (running sum) |
| Balance / Equity cards | A balance, equity, floating_profit |
| Gain %, Net P&L, starting balance | A balance; H net_profit (starting balance = balance − sum of net_profit) |
| Trade count + bars, Win streak | H closed_at, net_profit |
| Account balance graph (1M…All) | A balance; H closed_at, net_profit |
| Recently closed trades | H all trade fields |
| Risk (max balance / equity drawdown) | A balance, equity; H closed_at, net_profit |
| Capital flows (deposits / withdrawals, commission & swap, lots) | **missing today: deposits/withdrawals** (see below); H commission, swap, volume |
| Statistics (expectancy, std dev, Sharpe), Trade stats (win rate, profit factor, avg win/loss, duration) | H net_profit, opened_at, closed_at |
| Open positions | P all position fields |
| Performance: yearly grid, by market, year by year, month by month, weekly figures, distributions, holding time, drawdowns, best/worst periods | H market, net_profit, volume, opened_at, closed_at; A balance |
| Calendar: daily grid, daily win rate, avg win/loss day, net daily P&L, distribution by hour | H closed_at, net_profit |
| Sessions: session performance, by session | H opened_at, closed_at, net_profit |

Missing for exact figures on every account: deposits and withdrawals. Please add balance operations
(either `deposits`, `withdrawals` totals on A, or H rows with `type: DEPOSIT|WITHDRAWAL, amount, time`).
Without them, Gain % and drawdowns treat a deposit as profit.

## REQ-009 (open) 2026-11-05
**Contract readable from the website session**
The website session now reaches api.ftmwealthnation.com, but Cloudflare Access answers 403 for /api/v1/dev/contract(.json).
Please exclude only that read-only path from Access (it holds no customer data), or commit it to this repo as docs/engine-contract.md.
Please also commit the contract and changelog to this repo as `docs/engine-contract.md` after each deploy
(or Gospel allows the host in the website session's network settings).

## REQ-008 (open) 2026-11-05
**Read-only history for every connected account**
GET /api/v1/customer/accounts/{id}/history and /positions must return data for every connected account
(trading, paused, connected-not-trading, view-only master), plus `last_reported_at` on the account.
The website already shows the same statistics page for all of them and says "still loading" while history is empty.

## REQ-007 (done) 2026-11-05
**Delete always frees the account**
DELETE /api/v1/customer/accounts/{id} should never answer 409 ACCOUNT_PROVISIONED; free the terminal on the engine side.
After a 200 `{removed:true}`, the account must be gone from GET /accounts within 60 seconds.
The website now shows "Removing…" and checks the list every 5 s for 2 minutes; if it is still listed it tells the customer (code STILL_LISTED).

## REQ-006 (done) 2026-11-05
**Plain-words reason on every refusal**
Every non-2xx answer: `{ ok:false, error:"<CODE>", message:"<plain words for the customer>" }`.
The website shows `message` when it has no translated text for the code, otherwise "<generic text> (<CODE>)".
Please list every code and its text in the contract so the website can translate them into all 50 languages.

## REQ-005 (open) 2026-11-05
**Master account on POST /accounts**
Adding 53131445 (or any master) must be refused with a code (for example MASTER_ACCOUNT) and a plain-words message.
The website shows the message under the Connect button.

## REQ-004 (done) 2026-11-05
**View-only master in GET /accounts**
`view_only:true`, `view_only_label`, `status_text`, balance/equity/floating filled. The website shows the label in neutral colour,
never offers trading on it, and opens the full statistics page for it.

## REQ-003 (open) 2026-11-05
**Investment ledger and withdraw**
GET /api/v1/customer/investments → `{ investments:[{ id, amount, currency, joined_at }] }`, created from the Stripe investment payment by email.
POST /api/v1/customer/investments/{id}/withdraw → 202 `{ ok:true, requested:true }` or a refusal per REQ-006 (e.g. LOCKED_UNTIL with the date).
Until this exists the website's investment Withdraw button cannot send a real request.

## REQ-002 (done) 2026-11-05
**Live test customer**
A test customer (free + one subscribed demo account) whose login the owner stores as GitHub secrets FTM_TEST_EMAIL / FTM_TEST_PASSWORD,
so an hourly browser test can log in on the live site and press every button.

### REQ-021 amendment (13 December 2026, after FTM ENGINE's answer)

FTM ENGINE confirmed what the website must send: **the chosen style, per prop account**. The engine maps it
to the funded size on the charts, today through the funded-size input and from 5.3 through a named prop style
switch. The member can change the style later on the page and the engine updates the charts.

The website now sends it on these routes, through the customer proxy (the member is always the verified
Supabase user, never anything the request claims):

- `GET  /api/v1/customer/prop` — the member's prop accounts: `{ id, stage, style, dayUsed, ddUsed, profit, yours }`,
  `stage` one of `challenge | verification | funded`.
- `PUT  /api/v1/customer/prop/:id/style` — `{ style: "cons" | "bal" | "grow" }`, sent when the member changes it.
- `POST /api/v1/customer/prop/:id/stop` — the member's order to stop trading and start the withdrawal.

Please confirm these three route names, or give us yours and we will follow them. The style is also sent when
the account is bought, so the engine never has to guess a default.

**Copy corrected on the website.** FTM ENGINE: "on a prop account the style changes the profit in the funded
phase, not the speed of passing. Passing takes about a month for all three." The client area now says exactly
that: "All three pass in about the same time, roughly a month. The style sets what the account earns once it
is funded." Nothing on the page suggests a style passes faster.

Applies to all accounts, past and future: yes

### REQ-021, the withdrawal rules (owner 13 December 2026)

What the engine must report per prop account, so the website can show the member the right figure:

- `funded_at` — the day the account became FUNDED. The member's one-year wait runs from that day, not from
  the day FTM bought the account (the owner said so in as many words: "it starts when the account is funded").
- `month_profit` — this month's profit after the prop firm has taken its cut, in money.
- `first_withdrawal_done` — whether the member has already taken their first withdrawal.

The website then splits it with one shared function, `FTMCalc.propPayout` in ftm-calc.js:

- Profit is halved: FTM 50%, the member 50%. A month in loss pays nobody and FTM takes nothing.
- Nothing is withdrawn in the first year after funding. After that the member may withdraw in any month the
  account is in profit, and takes their half.
- On the first withdrawal only, a fifth of the member's half is held back and used to open a real trading
  account in their name, pay its first year of auto trading and fund it to trade. They receive the rest.

Test: .github/tests/prop-payout.js

Applies to all accounts, past and future: yes
