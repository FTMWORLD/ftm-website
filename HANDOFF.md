# FTM — Project Handoff

**Written:** 21 September 2026 · **Last updated:** 5 October 2026 (section 0 and the corrections marked *updated*) · **For:** a fresh Claude session, or a new developer

Read this file first. It is written so someone with no prior context can pick the work up
without re-reading the original conversation.

---

## 00. Cloud-session briefing — read this before anything else (written 9 October 2026)


**A figure is grouped the way the reader's language groups it (25 December 2026).** The rule is FTMNUM in
`live.js`, which asks Intl, so the separators are CLDR's and not ours. `legal-i18n.js` uses it on the trust
engine, performance.html through one `LOC()`, and `ftm-app.js` on the home page and the client area.
`ftm-app.js` is on the `no-comments` list, so the reasoning lives here instead:
- A figure standing alone ("+132,410%") has no words, so it has no translation key; the translator groups
  it instead of leaving it as English wrote it.
- A figure dropped into a translated sentence comes from the English side of the pattern, so it is grouped
  when it is substituted.
- `ftm-app.js` is a blocking script two thirds down the page and `live.js` is deferred, so the page is
  normally translated before the rule exists. `live.js` calls `I18NE.refresh()` when it defines FTMNUM; that
  restores the English originals and translates again, which also covers the part of the page that had not
  been parsed when the first pass ran. The set of nodes that came from the HTML stays open until a pass runs
  on a finished document.
- ONLY text that stood in the HTML before any script ran is treated as English. The page's own scripts
  already write their figures in the reader's language (`FTM_NUMLOCALE`), and reading a correct German
  "+566.650" back as English returns "+566,650" - the same thousandfold error in the other direction. In page
  text only a thousands comma is rewritten; a lone decimal point is changed only inside a translated pattern.
- `data-chg` (drawn by CSS as a market tile's badge) and `data-v` (the figure the profile switch writes into
  the headline) are grouped on the attribute, because neither can be reached as text.
- **The page says when a language is applied.** `legal-i18n.js` puts `data-i18n-ready="<code>"` on `<html>`
  once the dictionary is fetched AND written into the page, and takes it off at the start of every pass. A
  test on performance.html, terms.html or privacy.html waits for that mark, never for a timer: under four CI
  jobs at once the dictionary can still be on its way when the network falls idle, which is what made
  `perf-templates` report a French page as untranslated twice in a row while it passed when run alone.
- A test that spells a figure with an English comma will fail in German. Compare the digits, not the
  separator. Tests: `.github/tests/figure-grouping.js`, and the number parts of `perf-templates`, `perf-how`,
  `auto-panel`, `signup-proof` and `number-format`.
**Never run a browser test while `run-ci.sh` is running** (25 December 2026). The same reason as the
server rule: CI runs four jobs in parallel and a second Playwright run starves them, so tests that pass
alone report BROKEN. On 25 Dec this cost a full run - `fits-every-language`, `perf-how` and `auto-panel`
all failed in CI and all passed on their own a minute later. Wait for the run, or stop it first.

**You are a Claude Cloud session working on the repo `FTMWORLD/ftm-website`.** This repo is
your only memory. The owner's previous work happened in a Local session on a Mac that is not
always on, so everything has been moved here. If this section disagrees with older text below,
this section wins.

### What you can and cannot do from here

- You can read and edit every file in the repo and push **branches** to GitHub through the
  Claude GitHub app.
- You **cannot** see: the owner's iCloud folder, the Vercel / Supabase / Stripe dashboards or
  their environment variables, the trading VPS, or any other Claude session (you cannot message
  one and cannot be messaged back). Anything that needs those goes to the owner in plain words:
  say exactly what he must click or run, and what to paste back.
- There is no memory outside this repo. When you finish something that the next session must
  know, **write it into this file** and push.

### How to push (follow this exactly)

1. Work on your own branch named `claude/<short-topic>`. **Do not push to `main` and do not
   merge unless the owner explicitly says so.** `main` deploys straight to the live site
   (https://www.ftmwealthnation.com) through Vercel, so a push to `main` is a release.
2. Commit in small steps, with a clear message. End every commit message with the line
   `Co-Authored-By: Claude <noreply@anthropic.com>`. Never force-push. Never rewrite history.
3. Open a pull request into `main` and give the owner a short plain summary: what changed, what
   he will see, how you checked it, and anything you could not check. He decides when it merges.
4. Before pushing, check the inline scripts parse (extract every `<script>` without `src` from
   `index.html` and run each through `node --check` or `new Function(code)`), and for any
   translation change run the checks in `i18n/_tools/README.md`.
5. **Never put a secret in the repo or in chat**: no API keys, tokens, passwords, `.env` files,
   database dumps, or customer data. Secrets live only in Vercel environment variables.
   `.env.example` lists the names only.

### What has been built (state at 9 October 2026, `main` = `4956016`)

- **Site:** one `index.html` plus `terms.html`, `privacy.html` (draft, not linked, noindex) and
  Vercel functions under `api/`. Live at www.ftmwealthnation.com. Company is **registered in
  Nigeria** and trades since 2021. Never describe it as a German company, anywhere.
- **Payment to account flow:** proven end to end (Stripe Payment Link, webhook
  `api/stripe/webhook.js`, Supabase invite, set password, login, plan unlocked).
- **Client area** with real data (balance, equity, floating P/L, closed-trade history with a
  detail popup, open positions, calendar with day detail and a percentage toggle,
  leaderboard, community profile page). Leaderboard, Community, member profiles and chats are
  **still sample content**; never show invented numbers to real customers.
- **50 languages (49 translations plus English).** Every string on the page is translated, not
  only headings. Files: `i18n/<code>.json` (about 700 entries each), the engine is the `I18NE`
  block in `index.html`, the language list is `const LANGS` in `index.html`, and
  `i18n/_tools/` has the source strings, the build and register scripts and a README on adding a
  language. Urdu, Persian, Arabic and Hebrew switch the page to right-to-left. These are machine
  translations: before launch they should be checked by native speakers, especially risk and
  legal wording. Terms and Privacy are translated into all 49 languages since 17 Nov 2026 by
  `legal-i18n.js` from `i18n/legal/<code>.json` (language picker in the top bar, a note that the English
  version applies, test `.github/tests/legal-i18n.js`). They should get a native-speaker legal review.
  A search box above the language list (desktop and phone menu) for the 50-entry menu is merged and live.
- **Engine "deploy A" hand-over implemented (commit `4956016`):** every amount is in the
  account's own currency via `FTM.moneyIn` (never a guessed EUR/USD; a missing currency shows
  the bare number); status `SETUP_FAILED` and any unknown status show the existing "Action
  required" chip with the existing contact-support text and never a raw engine code; the refused
  login text and "Update and try again" form show only while `can_retry_password` is true; a
  Growth information icon beside the risk profile reveals exactly "Growth scales at twice my
  normal size" and the connect request still sends exactly four keys; 409
  `ACCOUNT_REMOVAL_IN_PROGRESS` shows "This account is still being removed. Please wait a
  minute and try again."; a removed account's card disappears at once; PROVIDER uses the broker
  name; the sub-line never shows a raw `trade_mode`. The new engine fields
  (`broker_trade_disabled`, `provisioning_*`, `trade_allowed`, `growth_acknowledged_*`) are
  deliberately **not shown**. The connect form never had a minimum-balance text.
- **Proxy privacy checked:** every `api/v1/customer/*` route calls `verifyCustomer(req)`, which
  validates the Supabase session server-side, and uses only that verified id. Logs never print
  account payloads. Keep it that way.

### Rules from the owner that always apply

- **Global standard:** one worldwide behaviour, high bar for security, privacy and clarity.
  Where the company is registered affects legal paperwork only, never how the product behaves.
- **Never fabricate** data, P/L, prices, reviews or track records for real customers.
- **Do not guess backend shapes.** The engine is built in a separate session that the owner
  runs. Ask the owner for the exact endpoint and response before wiring anything.
- Customer-facing sentences about money, risk or accounts are **owner-approved wording**. Do not
  invent new ones; propose them to the owner.
- Keep the Community, Leaderboard, profiles and chats on sample content until the backend design
  arrives.
- Raise legal points once, plainly, then do the work as asked.

### Letter from FTM and Year by year (16 November 2026)
- Staff console › Letter (owners and staff, not support): month, figures, five text parts, preview per language, send. Server: `api/_lib/letter.js` + `letter_*` ops in `api/v1/staff.js`; stored in the community bucket under `letters/`.
- Figures: the console switches its own view to the chosen account (FTM master account first) and reads `FTM.metrics().seg()` for the month and since 1 January, the same function as every dashboard; trades and winning share are counted from the engine's closed trades in that month. Then it switches back.
- Languages: each member's language is saved as `user_metadata.ftm_lang` when they use the site (falls back to their phone-notification language, then English). Translation: once per language per letter version via the Anthropic API (ANTHROPIC_API_KEY, same as Ask here), kept in `letters/<id>-<lang>.json`; editing a draft makes them out of date. Untranslated languages get English.
- Sending: 60 per call, resumable, once per member per letter; a sent letter cannot be edited. Optional FTM news post (English) and phone notification ("Letter from FTM", translated in i18n).
- Year by year table: seven columns, adjustments under End, "-$0.00" fixed, phone shows year/return/end. Tests: `.github/tests/letter.js`, `.github/tests/year-table.js`.

### Letter from FTM is automatic (16 November 2026, owner: "the site should generate and send the emails")
- `ftm-calc.js` (site root) now holds the dashboards' calculation (mapAccount, mapExecution, mapStats, build = the former F._metricsRaw), moved verbatim; index.html loads it and `F._metricsRaw` calls `FTMCalc.build`. The server requires the same file, so letter figures can never differ from the dashboards.
- `api/v1/letter-cron.js` (Vercel cron daily 09:23 UTC) runs `api/_lib/letterAuto.js`: on the 1st writes last month's letter (engine master account, read as the FTM owner login; text by the Anthropic API from the figures and `data/changes.json`, checked for unknown figures, promises, "traders", broker names, else plain text), emails owners a preview, schedules 2nd 09:00 UTC. Then translates and sends to every confirmed login, once each, posts FTM news, phone notification. Calls itself again when it runs out of time. A staff draft for the month is sent instead. Staff console › Letter: Hold/Release, "Write last month's now".
- Test: `.github/tests/letter-auto.js`.

### Staff trade export (17 November 2026, asked by the FTM MACHINE research session for a backtest comparison)
- FTM staff › Customers › open a customer › each account card › "Export trades (CSV)" (owners and staff). Read-only: op export_trades in api/v1/staff.js, history via api/_lib/accountHistory.js (shared with the Letter). The FTM master account is on every customer's page (it is their preview account), so look up the FTM owner login or any customer to export it.
- Columns: position, open/close time (UTC), symbol, side, volume, open/close price, sl, tp, comment, magic (empty when the engine's customer API does not send them), commission, swap, net profit, balance at open and after close (from the engine's full deal history through ftm-calc.js), close reason, closed by, copied by FTM.

### Automatic results on FTM news + email (17 November 2026, owner request)
- `api/v1/news-cron.js` (Vercel crons 21:00 and 22:00 UTC; the one that is 23:00 in Europe/Berlin acts) runs `api/_lib/results.js`: posts the FTM master account's day (every trade closed that Berlin day, net and % via ftm-calc.js seg, like the Calendar pop-up), on Fridays also the week (Saturday-Friday), on the 1st also last month. Never twice (`results/posted.json`). Posts carry `card`; the feed draws it (rcHTML in index.html) in the viewer's language and local time; it shows in For you, Following and FTM news.
- Then emails every confirmed login the same period for their OWN accounts (see the next line), labels from the site's i18n files in the member's language, times in Berlin time; calls itself again until done.
- Free sign-up pop-up (20 Nov 2026, owner): index.html opens the free sign-up after 20 s, once per device (localStorage ftm_nudge), never for customers (F.session, ftm_customer, passkey, Supabase session) and never when GET /api/v1/nudge says this IP already saw it, signed up or logged in (api/_lib/nudge.js, nudge/ips.json, IPs stored only as a keyed hash). auth-email marks signed/customer IPs. Test .github/tests/signup-nudge.js.
- Sign-up links per platform (20 Nov 2026, owner): https://www.ftmwealthnation.com/?start=<src> (ig, fb, tt, yt, wa, ...) opens the free sign-up at once and remembers the source 30 days (localStorage ftm_src); auth-email signup saves user_metadata.ftm_src once; staff overview stats.sources_30d counts sign-ups per source. Use these links in bios, captions, pinned comments and video descriptions. Test .github/tests/start-link.js.
- Welcome emails (20 Nov 2026, owner): the Brevo automations (free sign-up list, paid "Customers" list -> Welcome aboard) stopped with Brevo on 13 Nov. Replaced by api/_lib/journeyMail.js, run daily from /api/v1/letter-cron (09:23 UTC): free F0/F2/F5/F9, paid P0/P2 (only while no account connected)/P7, translated per language with letter.translate (cached journey/i18n-<lang>-<step>.json), state journey/<mid>.json, one email per member per day, overdue steps (>10 days) skipped except P0 and the last step, owners excluded. Samples to owners: /api/v1/letter-cron?welcome=sample[&lang=xx]. subscribe.js / addToCustomerList still try Brevo lists (harmless, not configured). Test .github/tests/welcome-emails.js.
- "Why no trade today?" (20 Nov 2026, owner; idea from FTM ENGINE): a member's own account that closed no trade on a day gets a short reason box in its daily email (results.js whyNone + emailFor): trades still open; master had no trade; account below 2,000 while the master traded (sized to the balance, below the broker's 0.01-lot minimum, skipped); 2,000+ while the master traded (we check the connection). The website infers the reason; when FTM ENGINE sends a per-account skip log with reasons, use it instead. Test .github/tests/why-no-trade.js; strings translated in all i18n files.
- Result emails (changed 17 Nov 2026, owner instruction): each member is emailed the day/week/month result of THEIR OWN accounts (`mail()` reads each member's accounts from the engine as them, drops isMaster/isPreview, builds the same card with `cardFor`). Never the master's: the master's results are only on FTM news. No own account = no email; a switched-off account with no trades in the period = no email. Progress per key in `results/own-<key>.json` (saved before sending, so no duplicates; posts before 17 Nov 12:00 UTC are never emailed again). 17 Nov was emailed with master figures at 22:00 UTC, before the change, so it was sent again with own figures; owners got copies of 3 customer emails then, which the owner did not want: never copy customer emails to FTM. The owner logins (StaffLib.owners) get the master account's result plus their own accounts (`mailAccounts`), nothing else; lock `results/mail-lock.json`; engine failures retried, skipped after 3 tries. Note: CRON_SECRET is not set in Vercel, so /api/v1/news-cron can be called by anyone (harmless: it never posts or emails twice).
- Test: `.github/tests/news-results.js`. Also fixed: feed posts now shrink to the screen (min-width:0), so small phones fit.

### Service status page + CI fix (17 November 2026, daily review)
- `/api/v1/status?history=1` (public, cached 60 s) returns six components (web, login, engine, email, pay, ask), the last hourly result and 90 days of counts; it never runs the checks. The watchdog (`?alert=1`: Vercel crons every 2 h in vercel.json, since GitHub's hourly timer ran only 1–2 times a day, plus that GitHub job) records each run in the community bucket `status/history.json`. Page: footer link `.js-status` / `#status`, Customer support menu, `FTM.openStatus()`. Test: `.github/tests/service-status.js`.
- GitHub Actions: all workflows pinned to `ubuntu-24.04` (ubuntu-latest became 26.04 on 16 Nov; Playwright 1.56 cannot install a browser there).

### "Is it really FTM?" / Fraud prevention (23 November 2026, daily review)
- `#ofModal` (`FTM.openOfficial()`, links `.js-official` / `#official`): official website, email addresses (…@ftmwealthnation.com and ftmwebnation@gmail.com), the five social accounts (cloned from `footer .socials`, so change links only there), two safety rules, "Chat with FTM support". Footer > Legal > Fraud prevention and client area > Customer support > Fraud prevention open it. If a new official channel (email, social account) is added, add it here and to the Ask here fact in `api/v1/chat.js`. Test: `.github/tests/official-channels.js`.

### Calendar day pop-up (17 November 2026, owner request)
- `#dayTradesModal` (.dtm): navy band with the FTM logo, the account (or FTM master account) and close; Balance (viewed account's engine balance) and Risk profile tiles; phone rows show market + P/L, then direction, size, open → close.
- `F.openTradeModal(t, back)`: the optional `back` runs when the trade details close; the calendar passes one so it returns to the day. Escape on the trade details stops there (stopImmediatePropagation). Test: `.github/tests/calendar-day.js`.

### Trade statistics on Performance (17 November 2026, owner request)
- `.ts-card` after Worst/Best periods (renderPerfX): total/wins/losses from engine stats (trades_closed, wins, losses, win_rate_pct), the rest counted from the closed-trade history in the viewer's local time (trades per week/month = closed trades / calendar weeks or months from the first trade to now). Test: `.github/tests/trade-stats.js`. Calendar day pop-up shows the profile as "Growth" (owner: no 2×).

### Waiting on the owner (do not build these on your own)

1. Approved translations of the two new English sentences (the Growth icon sentence and the
   removal-in-progress sentence). Until then they show in English in every language.
2. Engine items the owner has not decided: the PROVIDER text for an unresolved broker, the text
   if a removal is held for a person, number style (comma/point, sign/code) worldwide, a
   notice for small accounts about proportionally larger risk, showing the Growth
   acknowledgement, changing tier after connecting, a chip label for `SETUP_FAILED`, a separate
   label for the Growth icon.
3. Lawyer review of the Terms and the Investment service, and the placeholders in
   `privacy.html` (company address, registration number, data-protection contact, retention,
   hosting provider, transfer safeguards). Do not link the Privacy page from the site until they
   are filled.
4. Section 0 below is the launch checklist; it is still accurate except where this section says
   otherwise.

### Housekeeping the owner holds

- The owner pushes from his own Mac with a GitHub token that expires on **8 November 2026**.
  The cloud session does not need that token.
- Stripe test payments and test link, and the test accounts, are left as they are by the owner's
  choice.

---

## 00h. Earn daily: how a day turns into money (15 December 2026)

Subscribe and earn now holds two ways to earn. The old one is the follow record (`api/v1/customer/earn.js`,
`staff/earn.json`): when our channels get monetised, that money comes back to the members who followed.
The new one is Earn daily, a job: a member does the media support on FTM's own accounts every day and is
paid for the day.

- A STAR IS A CHANNEL, not a verb (owner, 15 December, second message: "You can get 8 stars. X is not
  available, so currently 7 stars"). Every channel FTM is on is worth one star a day, and that star is
  earned by doing the whole day's work there: watch every video we published that day, and like, comment,
  share and repost each one where the channel has that action. `rate x (stars earned / stars available)`.
- Model and arithmetic: `api/_lib/earnday.js`. `NETWORKS` is the eight channels (X `live:false` until we
  are on it); the channels that count are stored in `doc.live`, so switching X on is a tap in the console,
  not a release. On a day FTM published nothing there is no star at all and the day does not count against
  anybody - nobody can watch a video that does not exist.
- The day's playlist is the real posting plan: `videosOn(date)` reads `data/community-schedule.json`,
  takes the entries whose Berlin day matches and whose time has passed, and the server accepts a recorded
  step only for a video in that list. The channel cards wear real post covers (`recentCovers`).
- The player is ours and there is no skipping: `index.html` (the earn view) plays each video in turn,
  counts the seconds really watched, pulls a forward jump back and pauses when the page is hidden. The
  same rules are kept on the server, not only in the page: `EARLIER_VIDEO_FIRST`, `WATCH_IT_FIRST`,
  `NOT_WATCHED` (under 5 seconds), `NOT_TODAYS_VIDEO`, `CHANNEL_UNKNOWN`, `STEP_UNKNOWN`.
- Three states, and the words match what we really know: `auto` (a machine checked it: the watching, and
  everything on our own FTM Community feed), `declared` (the member says so - it counts and is paid unless
  a reviewer rejects it), `rejected`. Never call anything on this page proof. No other network will tell us
  who liked, shared or reposted; on our own posts they do tell us who COMMENTED, so the comment is the
  first outside step a machine can take over. Cheapest next integrations: a YouTube Data API key
  (`commentThreads`), then Telegram (we already hold `TELEGRAM_BOT_TOKEN`).
- Member door: `api/v1/customer/earn-daily.js` (GET the dashboard; POST join / handles / step / undo). A
  member can only ever write their own rows, only for today, only while their place is open.
- Console: staff ops `earn_list`, `earn_person`, `earn_status`, `earn_reject`, `earn_live`, `earn_pay`,
  `earn_rate` in `api/v1/staff.js`, page in `ftm-staff.js`. Opening a place, switching a channel, setting a
  rate and paying are `finance` only; checking and rejecting a step is for anyone on the team. Every
  decision goes to the permanent record. The page also shows what the places cost FTM a month.
- Money: the amount waiting to be paid is a Portfolio line in the client area, and "Subscribe and earn
  (Earn daily)" is a cost line on the finance page (`api/_lib/finance.js`). That line counts itself:
  `earnCost()` reads the Earn daily document every time the finance page opens and returns the rate x the
  open places x 30, so it is 0 while no place is open and right the moment a place is opened. ONE FIELD,
  the rate in the console, decides what a full day pays everywhere; the owner has still to fix it (he said
  "$50, $30, please ... EUR 30?" and then that FTM decides it).
- Applying takes ONE TAP (owner, 15 December, evening: "That's a long process. Many people don't like to
  type. Talk more of typing up to 6 different usernames"). The not-joined pack has no form at all: Apply
  sends only the name FTM already holds. The username boxes still exist, folded away under "Your username
  on each account (not needed)" and every one of them may stay empty; they only help a reviewer find a
  member's comment faster.
- The dashboard hero: the refresh button and "Updated ..." sit at the right-hand end of the bottom row of
  `.hx` (owner 15 December: "the same line of initial deposit, but on the side of the chart"), not under
  the floating badge. On a phone that row wraps and they land under the chart on their own line.
- Everything about a person lives in the private bucket at `staff/earn-daily.json`. Never in this
  repository: it carries names, usernames and money.
- Test: `.github/tests/earn-daily.js` (the arithmetic, the member door and every no-skipping rule, the
  staff ops and permissions, the page, the cards and the player at 1440/390/360). It replaces
  `data/community-schedule.json` with its own plan, so it never depends on what we happen to be posting.
## 00n. FTM prop onboarding: pay, buy, link, see (31 December 2026)
Owner, by phone: a member paid for a prop account in USDT, the console showed nothing about it, there was nowhere to
link the bought account to the member, and he had no email. Built the same day; FTM MACHINE relayed two more orders
(sizes are a list, 50,000 included; FTM buys and links, the member reads only).
- One list of sizes: `api/_lib/prop.js` SIZE_LIST (50/100/200 thousand, fee 1%). `SIZES`, `FEE` and `sizeName()` derive
  from it; the page's `SIZE` array in the prop script and the staff console (`prop_list` answers `sizes`) follow it.
  A size without a Stripe link says so and offers transfer or crypto.
- Emails, all in `api/_lib/prop.js`: `paidEmail` (payment in: card webhook, crypto `grantProp`, a transfer confirmed in
  the console), `liveEmail` (account linked, with the login), `linkedEmail` (a normal account connected by staff).
  Each is in the permanent record (`member` / `prop_paid`, `account_linked`).
- Staff: tab FTM prop (`ftm-staff.js` propLoad/propRender), red point `.stf-dot[data-dot="prop"]` from
  `Prop.needs()` (payments to confirm + paid accounts not yet live + open requests). Orders needing a person on top with
  Money is in / Refuse, FTM is buying it, Link the account; a free form to link any account to any member.
- Op `prop_link` (finance right): POST `/customer/accounts` in the engine AS the member (`authSubject`/`authEmail`),
  then PUT `/customer/prop/<id>/style` (404 until the engine builds it, recorded as `engineProp: not yet`). Writes
  `account`, `accountId`, `server`, `kind`, `linkedAt`, `linkedBy`, stage `live`; the password is never stored.
  `prop_stage` refuses `live` without an account (`LINK_FIRST`).
- Member: `linked(o)` on the prop page shows the account read live from `F.data.accounts`/`F.propAccounts` (balance,
  equity, open profit, growth), Open my Dashboard, Stop trading and withdraw (`prop-order` request `stop`); redraws
  every 15 s while shown. `ftm-calc.js` also accepts `is_prop` and `prop_size` from the engine.
- Engine side: REQ-022 in docs/engine-requests.md (exact request and the field names). Messaging the engine session
  is still refused from this container; the file is the channel.
- Tests: prop.js, prop-pay.js (crypto email), staff-area.js (server ops and the tab on every width).
- Same evening, the owner's screenshot: the tab at zero while a member's USDT was in the wallet. The crypto order lives in
  `pay/usdt-orders.json` until the chain matches it, and the tab read only `staff/prop.json`. Now `prop_list` sweeps the
  chain first (within 8 s), returns `crypto: {orders, unmatched, last}` from `usdt.pendingList`, and `needs.toConfirm`
  counts the open crypto orders. Ops `crypto_paid` {id, tx?, note?} (tx → `usdt.claim`, else `confirmByHand`, both end
  in `grant` → the prop order + paidEmail) and `crypto_refuse`. The tab shows the chain line (last read, open, matched,
  error), the crypto rows in Needs a person with Money is in / Refuse, and the fold "Crypto received without an order"
  with Attach. The sweep workflow (.github/workflows/usdt-sweep.yml, every 10 min) is throttled by GitHub to a few runs
  a day, so the tab's own read is the reliable one. `d.last` in the orders file remembers the last pass.

## 00m. Sub-Earn, 17 December 2026: a star is the whole task, and nobody waits

Two owner instructions of 17 December, both in `api/_lib/earnday.js`, `api/v1/customer/earn-daily.js` and the
Earn daily script in `index.html`. Test: `.github/tests/earn-daily.js`.

- "Each of those media accounts, first of all, should also have the person should repost, share, like,
  comment, and as well watch the video." A star is now every step the channel has, not one watch:
  `stepsFor(k)` = `['watch'].concat(NETWORKS[k].acts)`, and `starsOn` only gives the star when every step is
  done on every video of that day. The player has two stages: the video and the Watch link first, then the
  step buttons and a link back to the post.
- ON FTM COMMUNITY THE MACHINE CHECKS IT. `onOurFeed()` reads the day's post out of `posts.json` in the
  private bucket and looks for the member's own `mid` in `lk` (likes) and `c` (comments); the step is
  refused with `LIKE_IT_FIRST` / `COMMENT_FIRST` until it is really there, and is recorded as `state:'auto'`.
  Everything on another network is `state:'declared'` and a reviewer can still take it back. Nothing we
  cannot read is ever called proof.
- "My approval should never hold any application." There is no `pending` status any more: `cleanPerson`
  maps anything that is not `paused` or `ended` to `active`, `join` writes `active` and the welcome email
  says the place is open and today already counts. The console's Sub-Earn pane shows "New this week ·
  nobody waits for you" instead of an approvals queue; an owner can still pause or end a place afterwards.
- The card shows STARS IN TOTAL next to the day's figures, so a member can see what they have built up.

## 00n. The staff board: red points, not a band (17 December 2026)

Owner, 17 December: "Two things need attention. Remove it. Open problems. Remove that stuff there... you can
have it as red points there... so that the other down parts can come up also, so that I can also be able to
see the Growth graph. And that graph, make the candles in green."

- The red band at the top of the board is gone. Anything needing attention is now a red point, exactly like
  the green points that mark something new: `.app-nav-item.has-alert::after` on the gold FTM staff item in
  the client-area menu, and `.stf-dot[data-dot="..."]` at the far side of that section's own name inside the
  console (`marks()` in `ftm-staff.js`). A red point stays until the problem is fixed; it is not cleared by
  opening the page, unlike the green one.
- So the menu can carry the point without the console being open, `crawl()` now stores `attention` (the
  number of problems) on the cached crawl, and `op:'pulse'` returns it with one read and no crawl.
- The growth candles are green (`#34d07f` to `#16a34a`).
- Fixed while there: `F.pdFill` filled EVERY `select.pd-sel`, including the Growth card's own "Who"
  drop-down, which is why the board showed two identical "All time" boxes and no way to choose who. It now
  fills `select.pd-sel[data-pd]` only.

## 00o. Withdraw leads to the Portfolio, and the Portfolio adds up (17 December 2026)

Owner, 17 December 2026: "The withdraw button on the client page, anytime someone clicks on withdraw, it should lead
them to the portfolio page... the figures are not adding up... I'm seeing 127,000 on my portfolio. Why?... the customer,
when you take them to portfolio, they can withdraw, they can then input amount, and then we always use only Bitcoin and
USDT. But if they decide to withdraw from auto trading, then when they click auto trading, then it takes them to the
broker's login because the broker has their money."

**What the 127,000 was.** The Portfolio's FTM shares row multiplied `holder.share` (a PERCENTAGE of the company) by
`prices[].price` (the price of one per cent for the year). 1.5% x 52,000 put about 23,000 of paper value on top of a
104,000 trading account. Two more rows added money the member does not hold with FTM: FTM staff counted salary already
PAID OUT (it is in their bank, not here), and FTM prop summed a `paid_out` field that exists nowhere in the engine, so it
was always 0 anyway.

**The rule now.** The Portfolio totals WHAT FTM IS HOLDING FOR YOU RIGHT NOW plus your trading account. Not lifetime
earnings. That is what makes the figure withdrawable, which is exactly what the owner asked the page to be.
- FTM shares = your class's slice of FTM income, less what has already been paid out to you (`incomeOf()` minus the
  holder's payouts). The old share x price line only shows as a sub-line when there is no income yet.
- FTM staff = 0, with the salary and what has been paid as sub-lines; the page says "Your pay is sent to you, never
  held here."
- FTM prop = 0, with the funded size and the fee as sub-lines; the capital is FTM's.

**Taking money out.** `api/_lib/payout.js` (the store, `staff/payouts.json` in the private bucket) and
`api/v1/customer/payout.js` (GET what is ready, POST a request). The amount is NEVER taken from the page: `readyFor()`
recomputes it on the server from the same libraries every other page reads (board + finance + revenue for shares,
`affiliate.summary().stats.payable`, `earnday.dashboard().owed`), and what the member has already asked for and not been
paid is held back, so the same euro cannot be requested twice. Only Bitcoin and USDT (TRC20, ERC20, BEP20, SOL, POLYGON,
BTC), each with its own address pattern.

**What the Portfolio does NOT pay out, and why.** Auto Trading money sits at the broker: `#dxWithdraw` now opens the
Portfolio, and the Portfolio's own `#poBk` button opens the broker behind `F.warnFirst('withdraw')`. Investment keeps its
own request (`ivW*` in ftm-app.js) because its unlock rules live in the engine and it already asks the engine through
`requestInvestmentWithdrawal`; rebuilding it in payout.js would let the same euros be asked for twice. The Portfolio's
`#poIv` button takes the member straight there. So the Portfolio is the one front door, and each kind of money leaves by
the route that owns its rules.

**FTM side.** FTM staff > Finance > "Money members asked for": who is waiting, how much is owed, the wallet, and Mark
paid / Refuse (ops `payout_list` and `payout_state`, finance right, `payout_state` is a dangerous moment so it asks for
the six-digit code). An open request is a red point on the board: `crawl()` puts `payouts_open` on the crawl and
`problems()` turns each one into an item, serious after a day.

**Phone.** `mShort()` writes a million as 1.5M and a billion as 1.2B; below a million the full figure stays. A shortened
figure carries `data-full` and `fz-on`, so a tap opens the exact amount in #fzModal with its row name (zoom() now reads
`data-label` and `data-full`, and knows `.po-row` and `.po-card`).

Tests: .github/tests/portfolio.js (the total is the rows added up, shares is not share x price, staff and prop add 0,
only Bitcoin and USDT, the request carries amount/network/wallet, Withdraw opens the Portfolio, and on a 360 px phone
millions are short and one tap shows the whole figure), .github/tests/staff-area.js (the payout library, and the Finance
card paying someone), .github/tests/buttons.js (Withdraw opens the Portfolio instead of the old broker warning).

## 00p. Words that lead, not words that explain (17 December 2026)

Owner, 17 December 2026: "Each one takes you straight to a section that's active or activates it, not to explain. Our
wording should always be directional, leading the customer somewhere, bringing them in, convincing them, encouraging
them, inspiring them."

On the Create your account panel: the lead is now "Take the one you want, or take all three. One tap opens it." and the
three card links say Open Auto Trading / Open Investment / Open Affiliate Marketing, never "See". The empty Auto Trading
panel says "Take a plan and FTM MACHINE begins trading for you." with the button "Take an Auto Trading plan"; it used to
say "Choose a plan to get started", which the 14 December rule already forbade. The Portfolio hero says "Places", not
"Places your money is", because on a 360 px phone the long label wrapped to two lines beside a one-line "Invested".

## 00A2. The rest of the "See" labels, and the test that keeps them out (18 December 2026)

00p fixed the Create your account panel. The rule was not carried through the rest of the site, so on 18 December
the homepage still said "See subscription plans" twice on one phone screen and "Learn more" five times in the
markets cards. Every tappable label now names what happens:

Take a plan (was See the plans / See subscription plans / See plans, 11 places) · Open performance (was See
performance / See the performance, 4) · Open the full record → (was See the full performance record →, 2) ·
Open the results (was Learn more, the five market cards, which open that market on performance.html) · Open the
full test · All {} positions (was See all {} positions) · Less / More (was See less / See more) · Open our
support desk (performance.html, terms.html, privacy.html) · Open it in Community and Open shares in the staff
console. All seven new customer-facing strings went into the 49 other languages and i18n/legal in the same
commit, and "Open the results" replaced the English of the keyed string link.learn.

The guard is in `.github/tests/words.js`: it reads every `<a>` and `<button>` on index, performance, terms and
privacy (694 labels) and every string the scripts hand to `tr(...)`, and fails on a label that opens with See,
Learn more, Read more, Find out, Click here or "Choose a plan to". Two deliberate exceptions: a label ending in
a full stop is prose, not a label (so "See each day's profit and loss on your account." stands), and "Discover"
is allowed because it is the name of a Community tab, not a promise to explain. A label longer than 90
characters is prose too and is skipped.

## 00A4. One member's figures never reach another's page (18 December 2026)

The owner signed into a member's account and her Portfolio showed a shareholding, a part of FTM income and a
six-figure share value. None of it was hers; all of it belonged to the account he had been signed into before. *"Are we seeing figures that are not meant for someone
else in somebody else's portfolio?"*

The server was right: `/api/v1/shares` matches on the login email and returned `holder: null` for her. The page was
wrong, in two layers:

1. **The Portfolio's store was never cleared.** `var S={...}` in the Portfolio's IIFE held the shares, pay,
   affiliate, prop, earn and payout answers, with `S.asked` so `load()` ran once. Signing into a second account in
   the same tab left every one of those answers in place. The prop section had the same shape (`S.acct`, `S.order`).
2. **Drawn views were never rebuilt.** `drawn[name]` in ftm-app.js marks a view as rendered. A second member in the
   same tab got the first member's DOM back untouched, because `draw()` returns early on a drawn view.

The rule now, in one place: a per-member store is stamped with the member it belongs to and dropped the moment that
changes.
- `F.whoseData()` is the signed-in email, lower case. `F.forget(fn)` registers a store, `F.forgetAll()` drops them
  all and also clears `F.invest`. It runs on sign-out and when a session ends.
- `fresh()` in ftm-app.js runs at the top of `draw()` and `redrawAllViews()`: when `F.whoseData()` differs from
  `F._drawnFor` it calls `forgetAll()` and marks every view undrawn, so the whole client area is rebuilt for the new
  member. This covers every view, not only the Portfolio.
- The Portfolio and the prop section also check their own stamp in `renderPort` / `renderProp`, so they are right
  even if something reaches them another way.
- `api/v1/shares.js` sets `Cache-Control: private, no-store` before any answer, not only the holder one.

Any new per-member store must call `F.forget(...)` and carry its own `em` stamp, or it will leak the same way.

Also in this round, from the same message:

- **The total is live and green** (owner: *"that amount there should always be green and be floating ... it's an
  equity"*). `.po-tot b` is #4ade9b with a `po-live` mark beside the currency, and it flashes up or down whenever the
  figure moves, which it does on every live refresh because it is the equity of the member's own accounts.
- **Take money out carries the trading account** (owner: *"their trading money should also reflect in the money that
  can be taken out ... we advise them to not take more than 50%"*). The headline is what they could take today: what
  FTM holds, plus half the trading equity, plus anything available in the investment, with one line each saying where
  it comes from and how it is taken. The request form still only asks for the part FTM holds, and the server still
  recomputes that itself.

Tests: the switching-member block and the three source checks at the end of `.github/tests/portfolio.js`.

## 00A3. The Portfolio tells the truth about every figure (18 December 2026)

The owner opened the Portfolio and found four figures that were not his.

1. **"This 8,571, why does it show for everyone?"** `ftm-app.js` seeded `F.invest.investments` with two demo rows
   (INV-1042 5,000 and INV-1187 3,000) so the Investment page had something to draw. The Portfolio read that same
   list, so every member was shown a payable investment that was not theirs, and one member's total read five
   figures against a real trading balance in the hundreds. Opening the Investment page swapped the real (empty) list in, which
   is why the figure disappeared after visiting it and coming back.
   Fixed: the seed is now `F.invest.sample`, `investments` starts empty, `F._ivSample` points at the sample, and
   `F.investMetrics(list)` takes the list to count. The Portfolio fetches the member's own investments in `load()`
   (`F.remote.fetchInvestments()`, cached on `F.invest.live`) and counts only `S.inv`. Nothing in the Portfolio
   reads the global list any more.
2. **"For my FTM shares, it says 0.0%. It should show my percentage of earnings."** With no shareholder row on the
   login the row printed `0.00%`. Now a login with no holder row says "Your shares - None on this login" and
   "Own a part of FTM."; a holder sees their share, **their part of FTM income** (groupPct x slicePct) and what
   the shares are worth.
3. **Income, not revenue.** The owner: *"when we receive income, not revenue, income ... So inside, for instance, a
   500 euro subscription for a year, how much is our income inside there, or profits? So it is from there, the
   profit that principal shareholders get 10% of."* The 10% and 5% were being taken from gross payments.
   Now: `Fin.spent(items, from, to)` walks every cost over the window (a cost runs from `since`/`added`/the budget
   date to `until` or the end of the window; a one-off counts once, on its day; a planned cost counts nothing), and
   `Fin.paidOut(admin)` adds the salaries FTM has really paid, from each team row's `paid` list - money and dates
   only, never a name. `Rev.income(admin, from, to)` returns `{inCur, costCur, payments, first, from, to}` and
   `api/v1/shares.js` hands it to the client with the group's percentage and the member's slice.
   One formula for both places: `F.incomeMine(inc, conv)` in ftm-app.js, used by the Portfolio (`incomeOf`, with the
   fx it already loads) and by the shares pop-up (`incBlock`, which now loads `/api/v1/fx` itself through
   `incFxLoad`). The pop-up shows four tiles: money taken in (per currency, as it came in), what it cost to run,
   FTM income, and your part.
4. **The circle sits higher.** The two "Auto Trading sits with your broker" / "Your investment has its own page"
   buttons left `takeOut()` for their own `elsewhere(ivAv)` and now render inside the "Where your money is" card,
   under the ring and its legend.

Also in this round:

- **The staff console confirmed nothing.** `teamList()` rewrote `box.innerHTML` straight after `flash(o, ...)`, so
  the "salary set" message the owner was looking for was destroyed in the same tick. `teamList(msg, bad)` now
  carries the message into the list it has just drawn, and every save (`team_pay`, `team_paid`, `team_job`,
  `team_add`, `team_remove`) passes it instead of flashing first.
- **"Why this thing is always logging out and in?"** One 401 from the engine called `liveExpired()`, which made one
  forced `refreshSession()` and signed the member out if that single call came back empty. A network blink is not
  proof a login is over. `liveExpired(n)` now tries three times (0s, 2.5s, 6s), never signs anybody out while
  `navigator.onLine` is false, and `F._expiring` stops two refused requests starting two sign-outs.
- The FTM staff row stays on the page for everyone (owner, 15 December: "if you are a paid staff. If not, it shows
  0") but its Salary line now says "Not set yet" when the person is staff with no salary on their row, so a CEO
  who has set a salary and sees nothing knows it is the row, not the page.

Tests: `.github/tests/portfolio.js` (the sample never reaches a member, the Portfolio counts its own fetch, the
cost maths over a year and a month, the buttons under the circle), `.github/tests/own-money.js` (the part of FTM
income is one figure the portfolio can match), `.github/tests/staff-area.js` (every save says so afterwards),
`.github/tests/app-script.js` (a session is not ended by one blink).

Still open for the owner: his own shareholder row carries an email that is not the login he uses, which is why the
shares pop-up still asks him about the early years; and the team row holding his salary has to carry that
same login email before the Portfolio can show it.

## 00y. day-music.js must not need ffmpeg (17 December 2026)

The first push of the evening turned "Client area buttons" red on GitHub with
`BROKEN all 19 pieces are there ... (af could not be read; arab could not be read; india could not be read;
asia could not be read)`. Nothing is wrong with those four files: ffmpeg is not on the ubuntu-24.04 runner, so
EVERY piece failed, and the message printed only `bad.slice(0,4)`, which made four of nineteen look broken.

The test now asks once whether ffmpeg is there. The length and the loudness of every piece are measured in the
browser from the decoded audio, which needs nothing installed; ffmpeg is a second opinion where it exists, and a
failure now carries its own first line instead of a bare "could not be read". The count is printed, so a partial
failure can never look like a complete one again. Checked both ways here: with ffmpeg, and with a fake ffmpeg on
the PATH that exits 127.

Lesson for any new test: measure in the browser or in node, never in a binary the runner may not have, and put the
number of failures in the message, not only the first few.

## 00w. A browser hiccup no longer fails the whole CI run (17 December 2026)

Every test in `.github/workflows/buttons.yml` (184 of them) is called as
`bash .github/tests/retry-flake.sh node .github/tests/<test>.js [url]`. The wrapper repeats a test ONCE, and only
when the log carries a torn-down-browser signature ("Execution context was destroyed", "Target closed", "Protocol
error", "browser has disconnected") AND no line says BROKEN or FAIL. A real failure is never retried and its
output is printed in full. `run-ci.sh` reads the same list (its awk accepts the wrapper prefix and takes the test
name from the first `.js` word), so local runs are still exactly the CI commands; its per-test timeout is 600 s,
since a repeated test may run twice.

When you add a test, add it WITH the wrapper prefix - `.github/tests/retry-flake-check.js` fails if any line in
that step calls `node .github/tests/...` bare, and it also checks the six behaviours of the wrapper itself.

## 00x. Stale drafts on 18 December in Metricool (17 December 2026)

Three posts (Instagram 454434056, TikTok 454434322, YouTube 454434453) sit at 18 Dec 18:00 as DRAFTS, created on
4 Dec by the autopilot pre-scheduling. They carry trust fact f19 (every 2-year stretch in profit, weakest +322.6%),
which ALREADY posted on 4 Dec, and they are on a full hour, which the rules forbid. They will not publish while they
are drafts. Do not make them live. The evening batch builds 18 Dec's own 18:12 fact posts with an unused fact; if it
only looks for "a post in this slot on this network", remember these three are at 18:00, not 18:12, and tomorrow's
evening slot is still empty.

## 00A. Why the homepage still lays out all 19,000 px (18 December 2026)

Tried and taken back out the same night; index.html on main is unchanged. Two things are settled now.

`contain-intrinsic-size` is the CONTENT box, not the border box. Feeding it
`getBoundingClientRect().height` is what made the 15 December trial 1,586 px too long. Measure
`height - paddingTop - paddingBottom - borderTop - borderBottom`, per breakpoint, and the page comes out the
same length to the pixel. With that fixed, `content-visibility:auto` on every section after the trust band took
a full relayout from 105 ms to 22 ms on a phone frame throttled 4x.

What blocks it: a section the visitor JUMPS to from the menu is blank for a moment. `#pricing` scrolled to the
middle of the screen still had empty `innerText` 400 ms later and filled in after about 1.6 s. Ordinary
scrolling is fine. `.github/tests/price-line.js` caught it; do not "fix" that by making the test wait. The way
forward is to leave the nine menu targets out of the rule and keep it on the rest. `site-sound` also reported
the floating button touching the risk note at 360 px at the foot of the page, not yet explained.

## 00z. The 18 December batch (17 December 2026, evening)

Everything for 18 December is built, pushed and scheduled in Metricool (brand 8233028, Europe/Berlin). Nothing
waits on the owner.

- **09:30 "The last salary of the year"** (`vid-2026-12-18-0930`, 26.7 s). The brief asked for fresh ChatGPT images
  of a man on a bus; they have not arrived, so it was built from the **30 November photo set** (a man, 45, glasses,
  reading a letter at his kitchen table) as the brief itself allows. Frame 1 is his face and one spoken line.
  Figure: **+81.34%** (f37, January to November 2026), with confetti and applause on the figure. -11.0 LUFS, sound
  clean, COVER OK, signature in the last seconds. Five separate posts: Instagram reel, Facebook reel, TikTok,
  YouTube Short, LinkedIn.
- **18:12 one trust engine fact** (`vid-2026-12-18-1800`, 23.7 s): **f15**, 8,572 trades across five markets, none
  by hand. The three stale 18:00 drafts of 00x were UPDATED into this post (same ids, moved to 18:12, draft off),
  never duplicated; Facebook and LinkedIn were created, and the LinkedIn poll at 18:42.
- **20:30 TikTok-only clip** (`vid-2026-12-18-2030`, 17.1 s): **f24**, 29 of 83 months above +10%.
- **Five stories** at 08:00, 10:30, 12:00, 15:30 and 20:30, each 15 s with the signature.
- Telegram: both feed videos are in `social/plan/telegram-schedule.json`, so the autopilot workflow sends them by
  itself. The Community feed gets both through `data/community-schedule.json`.
- Three different figures on the day (f37, f15, f24), one post per network per slot, nothing on a full hour except
  the 20:30 TikTok clip, which stays alone.

From 19 December on, nothing is pre-scheduled any more: the autopilot pack ran out on 17 December, so the evening
batch has to build the next day every night.

## 00v. FTM Community is for every member (17 December 2026)

Two reports from the owner, minutes apart: "customers from Nigeria are unable to comment on the community posts or
post on FTM community" and "when they like and also choose something from the polls. When they try to comment or
refresh, it disappears, so it doesn't save."

Both were ONE rule. `api/v1/community.js` only let a member write if `isPaid()` found a product on their profile, and
an automatic Community profile was only created for `paid || isOwner`. So a member without a paid plan was refused on
post, comment, like, vote and bookmark - with `READ_ONLY` or `PROFILE_FIRST`. Nigeria is where most of our members
without a plan are, which is why it looked like a country problem. The vanishing like was the same thing seen from the
page: `act()` in ftm-app.js draws the like at once, the server refused it, and the next read showed the truth.

What changed:

- Every signed-in member gets the automatic Community profile, paying or not (the `me` action). `sub` still marks a
  subscriber, so the badge is unchanged.
- `post` and `comment` no longer ask whether the member pays. What keeps the feed clean is a real FTM login, the
  selling filter and a limit counted from `posts.json` itself (`dayCount`): 10 posts and 60 comments a day without a
  plan, 20 and 200 with one. The old in-memory `postsSent` map is gone - it forgot everything whenever a new server
  answered.
- `PROFILE_FIRST` now applies only to post, comment and edit (a name is shown there). A like, a vote, a bookmark or a
  comment-like needs nothing but a login.
- ftm-app.js: the "Posting is for subscribers" line, its plans button and the disabled composer are gone, and `act()`
  reloads the feed when the server refuses, so nothing stays on screen that was not saved.
- Private messages stay for subscribers (that is the usual path for spam between strangers, and the owner asked about
  the feed).

Tests: `.github/tests/community-api.js` (a member who pays for nothing posts, comments, likes - and the like is still
there when the feed is read again) and `.github/tests/free-board.js` (nobody is told the feed is read-only and the
comment box is always there).

## 00t. The Portfolio counts only the member's own money (17 December 2026)

The owner, with his own account and his wife's: "I'm seeing 127,000 on my portfolio. Why? ... In auto trading, it has
about 104,000" and "Tanaya's portfolio says she has 107 euros. Why? Obviously, in her dashboard, she's having balance
of 587 ... every account can be the master, but the master should not be calculated to the portfolio of the person."

Two faults, both in `sources()` in the Portfolio view of index.html:

1. It added up EVERY account the engine returned, the FTM master and the master preview among them. A member who can
   see the master saw the company's balance inside their own portfolio. It now filters exactly as
   `ownAccounts()` in `api/_lib/results.js` does: `!a.isMaster && !a.isPreview`.
2. It read `+a.equity||0`, so an account the engine has not yet sent an equity for counted as zero and pulled the
   total down (Tanaya's 587 became 107). It now falls back to the balance when equity is missing, and the other way
   round, and only reports a dash when a currency cannot be converted at all.

The hero's second figure counted "Places"; the owner: "change that places to income". It says Income.

Test: `.github/tests/portfolio.js` - the fixture now carries three accounts (one with both figures, one the engine has
sent only a balance for, one VIEW_ONLY master of 904,321) and asserts Auto Trading equals the member's own two
accounts alone and that the hero says Income.

## 00u. The early-years note on FTM shares can be sent (17 December 2026)

The owner, with a screenshot of "That did not work. Please try again.": "When I click on FTM share ... And I say where
you with FTM. When I fill that stuff and send it, it doesn't go anywhere."

`api/v1/customer/claim.js` refuses with `DATE_NEEDED` unless `when` is `YYYY-MM`. The form asked for the month with
`<input type="month">`, which Safari draws as an ordinary text box, so what he typed ("13 April") was never a month and
the note was refused - and the page showed one blank refusal for every cause. Fixed in three ways:

- The month is two drop-downs (`#clMon` the month in the page's own language, `#clYr` every year back to 2015), so an
  invalid value cannot be sent from any browser.
- `claimSend()` checks the amount and the date itself and says which one is missing, before it calls the API.
- Every refusal the API can return now has its own sentence (`CLERR`): already a shareholder, already answered, or
  sign in again. A member who already holds shares is not shown the form at all.

Test: `.github/tests/shares-popup.js` (the drop-downs exist and carry 12 months and this year, an empty amount and a
missing date each say so without calling the API, a filled note reaches FTM as `2023-04`, and a shareholder is never
asked to claim).

## 00s. Sub-Earn opens the video, not the page (17 December 2026)

The owner: "I click open it FTM community ... but then it takes me to FTM community, but the overview of my page.
That's not what you should show. You show that particular video on FTM community."

A scheduled Community post already carried `sched` (the id of the video in data/community-schedule.json) in storage,
but the feed never sent it, so the page had no way to find the post. Now `outPost` sends `sched`, `F.openFeedPost(key)`
in ftm-app.js looks for a post whose id or `sched` matches (loading the feed and retrying up to 7 times, since the
feed is fetched after the view opens), opens its comments, scrolls it to the middle and rings it in gold for a moment,
and the Earn daily button carries `data-vid` so it can be handed that very video.

Tests: `.github/tests/earn-daily.js` (a watched FTM Community video asks for the like, the comment and the share, the
button names the video, and tapping it opens that video and not the overview) and `.github/tests/community-video.js`
(the published post remembers which video it is, and the feed sends that id to the page).

## 00q. No line ends alone on a phone (17 December 2026)

The owner's recurring complaint ("one word is cutting to the next line, especially on the phone") is now a test, not a
sweep: `.github/tests/phone-lines.js` loads the home page and 13 client-area views at 360 px and 390 px and fails on
three things - the page scrolling sideways, any figure or word running past its box, and any heading, button, label or
figure whose last line holds a single word. It finds the lone word by grouping every word of an element into the line it
is painted on, so inline gold spans no longer fool it.

What it found and how each was fixed:
- Hero `Invest Today, / Secure Tomorrow`: "Secure Tomorrow" needed 326 px of a 320 px line at 360 px. The phone clamp
  went from `clamp(40px,11vw,56px)` to `clamp(37px,10.4vw,56px)`. The brand line itself is untouched.
- `How FTM MACHINE works`: the non-breaking space sat between FTM and MACHINE, so the only possible breaks gave
  "How / FTM MACHINE / works". It now binds the last two words (`How FTM MACHINE&nbsp;works`) and the phone clamp is
  `clamp(34px,10.4vw,46px)`, giving "How FTM / MACHINE works". The `how.title` key is unchanged, so no language moved.
- `Best win streak` in Performance: rewritten to `Best streak` (translated into all 49 languages), per the owner's rule
  that a label which wraps beside a one-line label is rewritten, not shrunk.
- `FTM affiliate programme` in Sub-Earn: the hero now has `padding:22px 18px` and a 21 px title under 430 px, so the
  whole title sits on one line.

`text-wrap: balance` and `text-wrap: pretty` were both measured and neither helps: when the longest unbreakable unit is
wider than the line, the browser has no two-line solution to find. Room, binding or shorter words are the only fixes.

## 00r. The day music is all at one level (17 December 2026)

The 23 pieces in `sound/day/` were between -19 and -27 dB mean, so the website got louder or quieter depending on what
day it was in the world. They are all levelled to the FTM song's -24.6 dB with peaks under -10 dB, each re-encoded in
its own original format (2 channels, 48 kHz, 80 kbps - a first attempt at 64k mono collapsed the stereo and was thrown
away). `.github/tests/day-music.js` now measures them in the browser with `OfflineAudioContext`, so CI needs no ffmpeg:
every piece must be within 2 dB of the FTM song, never peak above -3 dBFS and never be shorter than 20 s.

## 00i. Everything a member has with FTM, and the founding members (15 December 2026)
Owner, 15 December: "portfolio should show the total money you have from different places ... from FTM shares, from
FTM affiliates, from FTM Pro, from FTM staff ... If not, it shows 0 ... It shows everything, categorizing them", and
"every euro divided, you should share it to allocation of funds ... principal shareholders get 100 euro, which is 10%
... that 10% is then shared according to the share owners ... Then they see their share in their pages and in their
portfolios", and about the people who lost money in the early years: "they will be part of people who I will give them
10% of FTM public shares. All of them join together equal to 10% ... And they see it in their portfolio."

- **The Portfolio always lists all eight parts of FTM** (index.html `sources()`): Auto Trading, Investment, FTM shares,
  FTM affiliates, FTM prop, FTM staff, Earn daily, Subscribe and earn. A part a member does not have reads nothing; it
  is never left out, because the empty line is what tells them FTM has more for them. Every new part of FTM gets its
  row and its check in `.github/tests/own-money.js`.
- **Where the money figures come from.** One request per part, each the part's own endpoint, converted with the `fx`
  the page already loads. `/api/v1/customer/pay` is new: a member reads only their own row of the private staff
  document (salary and every payment). Nobody can read anyone else's.
- **A shareholder's share of FTM's income.** `/api/v1/shares` now answers an `income` block: what FTM has taken in
  (`api/_lib/revenue.js`, the same payments the board finance page reads, money only, never a payer), the share of
  every euro their group is given by `SPLIT` in `api/_lib/finance.js`, and their own part of that group's pot. Their
  own page counts each currency as it came in, so no exchange rate is ever guessed; the Portfolio row converts.
- **The founding members** are a third group of holders, `group: 'early'`, with `lost` and `lostCur` on the row. They
  hold `EARLY_PCT` (10) of the public pot; the ordinary public holders then share the other 90%. Inside the group each
  part follows what the person lost, and an equal part where no figure is recorded, so a missing figure never leaves
  somebody out. The maths is in `api/_lib/board.js` (`sliceOf`, `groupPctOf`, `groupName`) and nowhere else.
- **How a person becomes one.** They tell FTM from their own client area, under FTM shares ("Were you with FTM in the
  early years?"), which files a `claims` row through `/api/v1/customer/claim`: one per person, no second claim, and
  nothing is decided by the website. The owner opens the console, Shares tab, "Founding members", and either makes
  them a founding member (which writes the holder row) or marks them as not one of them. Both are recorded.
- **Editing the shares no longer drops the board.** The console used to save only the collections it has a form for,
  so the executive board's seats were rebuilt empty after any shares edit. It now carries `seats` and `claims` through
  every save.
- **What FTM pays its staff.** `team_pay` sets a person's salary, `team_paid` records a payment; both need the finance
  right, both ride on `logIt` and `changed`, and the Team table carries them for whoever may see FTM's money.

## 00f. Where the staff console gets a country from (11 December 2026)

The board's "Where FTM is growing", "Where to find them" and "Do they stay?" cards (ftm-staff.js geoCard,
stayCard; api/v1/staff.js op dashboard) are built from `ev.users` rows `[joined, lastLogin, source, kind, country]`
and `ev.affs` rows `[applied, country]` — dated numbers only, never a name or an email.

A member's country is taken from three places, best first, in `ccOf()`:
1. the Know Your Customer country from the engine (`/api/v1/customer/kyc-profile`), read in `crawl()`;
2. the country they chose themselves in their Community profile (`index.json` keyed by `community.js _midOf`);
3. the country they signed up from, saved as `user_metadata.ftm_cc` by `api/v1/auth-email.js` from Vercel's
   `x-vercel-ip-country` header. Kept once, never overwritten, only ever a fallback. It starts on 11 Dec 2026,
   so members from before that date show a country only if they gave one. The card prints how many have one.

An affiliate's country is the one typed on the application form, matched by name in `cc2()`; the connection
country is stored as `cc` in `aff/index.json` as well, so a blank field still places them.

`cc2()` resolves names and codes with the browser's own `Intl` data instead of a hand-kept list, so historic
codes answer for the country they became (DD→DE, SU→RU, ZR→CD) and non-countries (ZZ, QO, EU) are dropped.
Three bugs that caught out a hand-rolled version first: "United Kingdom" matched UK before GB, "Germany"
matched DD before DE, and ZZ came back as "Unknown Region". `ALIAS` holds the one case Intl does not canonicalise
(EL→GR) and `also` the spellings people actually type.

ftm-staff.js is covered by .github/tests/no-comments.js, so none of this can live as a comment in that file.
Its fingerprint in index.html (`x.src='/ftm-staff.js?v=<sha1 of the file, 10 chars>'`) must be recomputed after
every edit or .github/tests/app-script.js fails.

## 00g. Creating an account is finished on the page, with a 6-digit code (12 December 2026)
- Why: the sign-up email carried only a link, so every new member had to leave the site, find the email, tap the link and wait for a second full page load (measured 8.3 s on a throttled iPhone 13 at 700 kbps). The three confirmation reminders in `api/_lib/journeyMail.js` (3 hours, 3 days, 7 days, sent to users with no `email_confirmed_at`) exist because many never came back.
- What happens now: `makeLink` in `api/_lib/passwordEmail.js` already received Supabase's `email_otp` next to the link and discarded it. `sendPasswordEmail` now passes it into `html()`, which prints the code above the button, and puts it in the subject ("Your FTM code: 482913 · welcome to FTM") so a phone notification shows it without the email being opened. The link and the "Create my password" button are unchanged.
- In the page: `#suSent` in index.html holds a code box (`#suCodeForm`, `#suCode`). It takes digits only and submits itself on the sixth, so an autofilled code needs no tap. It calls `window.FTM_signupCode(email, code)` (ftm-app.js, defined next to `promptSetPassword`), the one place that turns a typed sign-up code into an account: `FTM.auth.verifyOtp(email, code, ['invite','recovery','magiclink','email','signup'])`, then `promptSetPassword(r, true)` ("Welcome to FTM — create your password") or straight in when a password already exists.
- `verifyOtp` takes an optional list of kinds (the login screen still uses its old `['email','magiclink']`), because a sign-up code is an **invite** token for a new email and a **recovery** token for one that already exists. Verifying a recovery token makes Supabase announce `PASSWORD_RECOVERY`, which `wireRecovery` would turn into the "Reset your password" window on top of the welcome one. `codeVerifyUntil` closes that: while a typed code is being checked, `fireRecovery` returns early. Never remove it without another guard.
- Test: `.github/tests/signup-code.js`. Translations: four keys in all 49 files; "Sending your code…" replaced "Sending your link…" in `source_strings_js.json`.

## 00d. No 13:00 video during the autopilot weeks, 4 to 17 December 2026 (decided 4 Dec)
- The autopilot plan (social/plan/auto/posts.json) posts two videos a day (09:30 and 18:00) and already uses the 13:00 ideas of social/plan/december-plan.md in later 09:30 slots (e.g. "Night shift" = 7 Dec 09:30, "December vs January" = 12 Dec 09:30). A 13:00 post built from the plan would repeat a video a few days later, so the 13:00 job stays silent until 17 Dec. On 4 Dec the night-shift video was built at 11:40 and dropped for this reason. From 18 Dec the 13:00 slot returns unless the owner says otherwise. The 18–24 Dec scripts (09:30 + 13:00, Jon only, signature) are in social/plan/december-plan-2.md with one brief per post in social/briefs/; sent to the owner on 7 Dec for the ChatGPT images. Beats 2–3 of 23 Dec 09:30 are filled on the day with two confirmed 2026 market moments. TikTok-only clip at 20:30 every day (owner 7 Dec: yes to the viral-research idea): a 15 s autovid clip (one trust engine fact counted up, vote, signature), TikTok only, separate from the 09:30/13:00/18:00 posts; 8–17 Dec are built (social/plan/auto/<date>-2030.json) and scheduled in Metricool; from 18 Dec the evening batch builds the next day's clip from an unused fact in social/plan/trust-facts.json.

## 00e. Engine outage: no unconfirmed figure is ever shown as zero (9 December 2026)
- On 9 Dec the engine answered Cloudflare **530** (the tunnel reached no origin) from about 07:00 UTC for hours. The client area then showed a silent "Refreshing…" and, on a device with no saved snapshot, **0.00** everywhere — the worst answer a financial company can give, because it reads as "your money is gone". Asked of FTM ENGINE as REQ-018 in docs/engine-requests.md.
- What the website does now. `liveBar(show)` in ftm-app.js (next to `loadLive`) shows `#liveBar` in index.html from the **second** consecutive failed attempt (one failure alone is normal; the 2 s retry usually wins) when the failure is not 401 and not a hard account error, and sets `F._noLive = show && !F._liveLoaded`. The bar is hidden again on the first success and on logout. It re-renders only when that flag changes.
- `F._noLive` is the single gate: `F.moneyIn` and `F.pctS` (the two shared formatters, ftm-app.js) return an em dash while it is true, so every amount and every percentage in the client area reads as a dash without a second formula anywhere. The hero stamp in index.html (`stamp()`) prints nothing instead of "Updated just now", the factsheet stamp in ftm-dash.js does the same, and the floating line is "— floating" with no up/down colour. The flag is only ever set while `F.session` exists, so public homepage figures are never touched.
- Text: `#liveBar` carries one key, "<b>Your figures cannot be loaded right now.</b> FTM is reconnecting. Nothing is lost.", translated in all 49 files, plus the existing "Service status" button (`.js-status`, delegated). Test: `.github/tests/engine-outage.js` (laptop, phone, phone in German; bar appears, is translated, no sideways scroll, gone when the engine answers).
- The hourly live check (`.github/tests/live.js`) now prints **OUTAGE** for an outside service that is simply not answering (`answered 5xx/0`, "Not reachable", "cannot be reached") instead of failing the run: `/api/v1/status?alert=1` already emails the real alarm with the service name and reason, and a second empty "Run failed" mail is what the owner refuses. The homepage and trust engine page, and anything that is ours to fix (a missing key in Vercel, a rejected key), still fail the run.

## 00a2. Homepage client-area script lives in ftm-app.js (4 December 2026)
- The big client-area script (FTM.auth, render, dashboards, Community, staff; ~450 KB) was moved out of index.html into `ftm-app.js`, loaded by a normal `<script src="/ftm-app.js?v=...">` at the same place, so it runs in the same order. Edit client-area code THERE now. After any change to ftm-app.js, set `?v=<sha1(ftm-app.js)[:10]>` in index.html; `.github/tests/app-script.js` fails otherwise. vercel.json caches ftm-app.js and perf-data.js for a year (immutable), which is only safe because the fingerprint changes. Tests that read the homepage code read index.html + ftm-app.js.
- Since 5 Dec 2026 the staff console (`var MAINT=…`, ~124 KB) lives in `ftm-staff.js` and the dashboard cards script (riskCard, factsheet; ~46 KB) in `ftm-dash.js`, each loaded at its old place with its own `?v=<sha1[:10]>` and the same one-year cache rule; app-script.js checks all three. Homepage tests read index.html + ftm-app.js + ftm-staff.js + ftm-dash.js.
- Since 5 Dec 2026 the Inter font is self-hosted: `/fonts/inter-v20-<subset>.woff2` (7 subsets, SIL OFL in fonts/OFL.txt), `@font-face` rules inline in the head of index.html and performance.html, Latin file preloaded, `/fonts/(.*)` cached immutable. Never link Google Fonts again; a new font version gets a new file name. Test: self-hosted-font.js.

## 00b. Trust engine data: FTM MACHINE 5.0 All in one (1 December 2026)
- Since 4 Dec 2026 the ten data sets (GS, BS, SJ, SU, SX, SHK, SA, SE, GMD, BMD) live in `perf-data.js`, not inline in `performance.html` (page 4.27 MB → 154 KB; the data file is cached and the homepage prefetches it when a trust engine link comes into view or is touched, never on Data Saver/2G/3G). After ANY change to perf-data.js, set the new fingerprint `?v=<sha1(perf-data.js)[:10]>` in performance.html (preload + script) and in index.html (`var D=`); `.github/tests/perf-data.js` fails otherwise.
- `performance.html` `const SA` = the capped 5.0 set from FTM MACHINE (allinone-profiles.json + month-detail as `months`), `const SE` = allinone-extra.json (rolling 12 months, months positive, best/worst day, yearly max drop, profit share by market and strategy, rendered by `proof()` in section `#proof-a`). Default size `MSZ.all='10000'`, `MKT.all.yrs=6.9`; every headline figure elsewhere is derived from it and pinned by `.github/tests/headline-figures.js`.
- FTM MACHINE 5.0 runs on the master account since 1 December 2026, 11:27 Berlin (FTM MACHINE, installed and verified). Master trades from that moment on come from the same 5.0 engine as the published backtest; trades before it were 4.1, so never say the whole live history is 5.0. The prop account (challenge) runs 5.0 since 1 December 2026, 14:02 Berlin (FTM MACHINE).
- Why $100k and $1M look lower than $10k: every copied order is limited to the broker's maximum order size (the engine's real behaviour); FTM MACHINE sends new files when order-splitting lifts that.
- The All in one per-trade files are `data/trades/all5/<size>/<profile>/<YYYY-MM>.json` (FTM MACHINE 5.0, received 1 Dec 11:30, 1,246 files; the final balance of all 15 size/profile pairs matches the profiles to the dollar; close prices are derived from profit and can be a few points off where swap or commission applies). The month popup reads them; `render.js lossContext` uses `all5/10000/g2`. `data/trades/all/` is the previous run, kept for the other tools until they are moved.

## 00c. Master statistics are loaded at most once an hour (1 December 2026)
- `api/_lib/dayCache.js`: `/api/v1/community?dayresult=` serves the master's day results from one shared file (`community` bucket, `cache/dayresults.json`, last 45 days, 1-hour TTL, plus one refresh in the hour after 18:00 Berlin for `preview=1`, the 6 p.m. post; a 3-minute lock against stampedes). Before, every serverless instance loaded the master's `/stats` every 10 minutes, which logged throw-away terminals into the master account and got its broker logins refused (FTM MACHINE, 1 Dec). Scheduled Community video posts also publish on these public reads. Test: `.github/tests/day-cache.js`.

- 1 Dec afternoon (owner batch A + B): Community likes keep your place (renderFeed per-post diff, test feed-like.js); save-to-phone arrow on feed videos/photos (.fd-dl); F.foldList "See more" on By market and long lists; homepage busy-section Get started; "Users worldwide". Lagos ad first line re-recorded clean; buildvid.py now hears every voice line back (faster-whisper) and re-records rushed/unclear lines; social/tools/master.py masters videos to -11 LUFS (two-pass). Trust engine: menu marks the market in view (old scroll-spy measured hidden blocks), month chart amounts + hover, year axis nice steps, "to Nov" for All in one, no FTM MACHINE version anywhere public (test in headline-figures.js). GitHub "Run failed" emails came from our own red pushes: .github/tests/run-ci.sh runs the exact CI list in parallel; .githooks/pre-push runs it for site pushes (git config core.hooksPath .githooks).

## 00d. If the Claude subscription pauses (owner 2 Dec 2026)
- Everything that matters is in this GitHub repository (main): the website, all scripts and tools (social/tools), every plan and log (social/plan: owner-todo.md, trust-facts.json, journey.json, notrade.json, playbook.md, platforms.md, collabs.json), docs/ (sales-log.md, benchmark.md, engine requests) and CLAUDE.md with every owner rule. Nothing lives only in a Claude chat.
- The website, the customer area, the result and renewal emails, the monthly Letter and the birthday emails run on Vercel by themselves (vercel.json crons); they do NOT need Claude. Telegram sends run on GitHub Actions.
- What stops while Claude is paused: the scheduled posting jobs (stories 07:22, 13:00 video 11:31, 6 p.m. trust engine fact, evening batch 21:37, midnight 9:30 video, Saturday weekly), the 4-hourly sales loop and the daily review. They are scheduled tasks on the owner's claude.ai account and fire again by themselves once the subscription is active.
- To resume: open the FTM-WEB.COM session (or start a new cloud session on FTMWORLD/ftm-website), say "continue from HANDOFF.md 00d". Claude reads CLAUDE.md, HANDOFF.md, social/plan/owner-todo.md and docs/sales-log.md and carries on. Keys stay where they are (Vercel environment variables, GitHub secret TELEGRAM_BOT_TOKEN, the Claude environment's network secrets for ElevenLabs and Runway, the Metricool connector); the full list with where each key lives is in the staff console → Finance and services (api/_lib/services.js).

## 00e. 3 December 2026
- Staff console tab bar glides (index.html glide()): on a laptop the tab row moves slowly right to left and back so people see there are more tabs; it stops while the cursor or a finger is on it, follows the person's own scroll, and goes on a moment after they leave; never in the phone menu (tabs in a column) and never with reduced motion.
- Shareholder page (index.html shares pop-up open()/mine(), api/v1/shares.js): a logged-in person whose login email is on the staff Shares list (or who bought through the Stripe shares link, api/stripe/webhook.js recordShares) sees their share, value today, investments, payouts, rules and events instead of the buy pop-up. Owner: put the person's FTM login email on their row in staff Shares; the row then shows "client area linked".
- Day results include partial closes (api/_lib/results.js realized()): the 3 Dec master closed parts of 11 open trades (+2.34%) and the day result said "no trades". Rows now come from the engine's closing deals per position inside the window.
- Video pipeline (social/tools/buildvid.py): VO_TEMPO (default 1.12) speeds every line without changing pitch, MUSIC (default 0.34) keeps the bed audible under the voice, APPLAUSE=scene:seconds adds the crowd; the voice check reads decimals ("two point three four" = 2.34).


### Autopilot (3 Dec 2026, evening)
- The owner's Claude subscription may pause. Pre-scheduled 4-17 Dec: 28 videos (09:30 + 18:00) in Metricool, Telegram autopilot workflow (telegram-auto.yml + social/tools/tgauto.py + social/plan/telegram-schedule.json), Community entries. Video generator: social/tools/autovid.py (specs in social/plan/auto/). buildvid.py voice check now reads spoken years ("twenty twenty" = 2020), lone tens ("sixty" = 60) and buy/by.
- Throwaway email domains are refused at sign-up (api/_lib/disposable.js). euploading.com / mailinator.com sign-ups seen 3 Dec were bots or testers, not a breach.

## 0. Current state and launch checklist (updated 5 October 2026)

**Read this section first; sections 2, 3 and 6 below were corrected, the rest is the
21 September text.**

### Where things stand

- **Live at https://www.ftmwealthnation.com**, deployed by Vercel from the GitHub repo
  `FTMWORLD/ftm-website` (branch `main`). The artifact is no longer the source of truth.
  The site is still one `index.html`, plus `terms.html` and Vercel serverless functions under
  `/api` (a proxy to the trading engine, and the Stripe webhook).
- **Customer accounts:** Supabase project "ftm production" (Frankfurt). Customers log in with
  email and password, or an emailed code; password reset exists.
- **Payment to account flow, proven end to end on 5 October 2026** with a 1€ live test:
  Stripe Payment Link, then webhook `/api/stripe/webhook`, then Supabase invite email, then the
  customer creates a password, then logs in with the plan unlocked. The test found the
  `profiles` table had no grant for the service role (fixed with
  `grant all on table public.profiles to service_role;`). The webhook's reply body reports what
  happened and is readable in Stripe's event delivery log.
- **Real data in the client area:** connected accounts, balance, equity, account-level floating
  profit, closed-trade history, open positions. Per-position current price, floating profit
  and swap were shipped by the engine on 1 October and wired in; **not yet seen with a real open
  position**.
- **Still sample content:** the Community, the Leaderboard, member profile pages and chats.
- **Secrets live only in Vercel environment variables** (`FTM_WEBSITE_API_TOKEN`,
  `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`,
  `STRIPE_WEBHOOK_SECRET`). They are never put in the repo or in chat.
- **Two Claude sessions work together:** one on the website, one on the trading engine. The
  engine session decides engine priorities with the owner and sends exact endpoint shapes
  before the site is wired to anything. Do not guess shapes.

### Launch checklist

**Engine / backend (the programmers)**

- [ ] Automatic provisioning of customer trading terminals. *In progress.*
- [ ] Copy-latency work. *In progress.*
- [ ] Currency conversion where the account currency differs from the symbol's quote currency.
      *Flagged as a pre-launch blocker.*
- [ ] Minimum lot-size failures on small accounts, which fail silently. *Flagged as a
      pre-launch blocker.*
- [ ] Live-gate / multi-strategy work the owner prioritised. *The engine session holds the
      details.*
- [ ] Pause / resume, and one-account-at-a-time enforcement. *Deprioritised by the owner.*
- [ ] Deposit-history and subscription/billing data. Without it the dashboard's "Plan" box is
      blank and percentages use an estimated starting balance.
- [ ] Real community: members, leaderboard, follow, block, report, messaging (section 9.6).
      *Queued; order is the owner's decision.*
- [x] Account validator, fix-login-details and remove-account flows.
- [x] Per-position current price, floating profit and swap (verify on the first live position).

**Website**

- [ ] Show the plan name in the "Plan" box once a billing feed exists.
- [ ] Wire the Community and Leaderboard once the backend design arrives.
- [ ] Confirm live open-position P/L on the first real position.
- [x] Translations: 50 languages, full page (machine translations; native-speaker review before launch).
- [ ] Decide what to do with sample and unverifiable content before launch (section 9.4).
- [x] Terms page (sidebar, jump links, support button). **Still needs lawyer review.**
- [x] Payment, invite and set-password flow.

**Business and legal (the owner)**

- [ ] **Investment service authorisation** (section 9.3). Blocking; the Investment payment link
      is live now.
- [ ] Lawyer review of the Terms, and a decision on what happens to Investment capital on a loss.
- [ ] Confirm with the brokers that the credential-based trading approach is permitted (9.1).
- [ ] Claims that cannot be backed up (9.4).
- [ ] Set the Investment Stripe minimum to 5,000€ to match the page.
- [ ] Real customer reviews and a verified track-record page.
- [ ] LATER (owner, 8 November 2026), after the site set-up is finished: payments without a third party.
      Stripe limits FTM to about 10,000 (the limit may rise, but the owner prefers not to depend on a
      third-party processor). Plan a way for customers to pay directly into an FTM-held account (bank
      transfer with a reference per customer, confirmed automatically or by FTM), wired to the same plan
      grant as the Stripe webhook (profiles.products, engine PUT /billing/subscription, branded emails).
- [ ] LATER (owner, 8 November 2026): crypto payments for customers who pay in crypto, with the same
      automatic plan grant, receipts and alerts as card payments.
- [ ] Housekeeping from the 5 October test: refund the 1€ test payments, deactivate the 1€
      test link in Stripe. The owner chose to keep the test accounts; they still hold the
      Auto Trading plan.

---

## 1. The business

**Follow The Market Ltd. (FTM)** — founded 2021, **registered in Nigeria** (corrected 5 October 2026 — earlier versions of this file, and the legal notes in 9.1 and 9.3 below, wrongly assumed a German base). The website says "Base: Worldwide" and must not describe FTM as a German company.
Founder and CEO: Gospel Chukwujekwu Ubaka. The website says "Base: Europe".

Slogan: **Invest Today, Secure Tomorrow.**

FTM sells three things:

| Service | What the customer gets | Payment |
|---|---|---|
| **Auto Trading** (FTM MACHINE) | An automated trading strategy run for them on their own MT5 account | Stripe, 3 one-off plans |
| **Investment** | Deposit into a pooled FTM account; share of profit after 13 months | Stripe, one link |
| **Affiliate Marketing** | Commission for referring traders to Deriv, where FTM is a master affiliate | Free; Deriv pays |

**Pricing**

- Auto Trading: Annual **999€** (13 months for the price of 12) · 5 Years **3,999€** (64 months
  for 60, marked "Popular") · Lifetime **9,999€**
- Investment: minimum **5,000€**

**The Investment profit rule** (implemented in code, one place, `FTM.rule`)

- Lock period 13 full months. Eligible on the **1st of the month after** 13 full months.
  Join September 2026 → eligible 1 November 2027.
- Client receives **half** of the percentage the FTM account returned over their period,
  applied to the amount they invested. Account makes 40% → client gets 20% of their deposit.
- Payable figure shown = **deposit + profit share** (client can withdraw capital too).
- **Assumption I made, not confirmed by the owner:** if the period ends at a loss, the deposit
  carries the loss (deposit × (1 + return)). FTM shares profit but not loss. **This must be
  confirmed and written into the terms.**

---

## 2. Where everything lives

| Thing | Location |
|---|---|
| **Website source** *(updated)* | GitHub `FTMWORLD/ftm-website`, branch `main`. A copy lives at `~/Library/Mobile Documents/com~apple~CloudDocs/FTM Website/` (iCloud Drive); it is updated with `git pull` and can lag if macOS blocks access |
| **Published site** *(updated)* | https://www.ftmwealthnation.com, built by Vercel on every push to `main` |
| **Old artifact** | https://claude.ai/artifact/Bx7vb1htHx3PDFMFjjuXSQ — the earlier hosting; no longer the live site |
| **Memory files** | `~/.claude/projects/-Users-razerr-…-scratch-2026-09-14-0d7915/memory/` |

The site is **one self-contained HTML file**, ~323 KB, ~3,925 lines. No build step, no
dependencies, no framework. Only external requests are the Inter font from Google Fonts and
the outbound links listed in section 6.

**Original workflow (superseded: now commit and push to GitHub, and Vercel deploys)**

1. Edit the file in the scratch workspace (Python string replacement has been the usual tool —
   the file is large, so whole-file rewrites are avoided).
2. `cp` it to the iCloud folder.
3. Publish with the Artifact tool using the same file path, which keeps the URL.
4. Verify in a browser before publishing (see section 8 for the local-server trick).

---

## 3. Version history

**Updated:** the project is now under Git, hosted at `FTMWORLD/ftm-website` on GitHub, and every
change since the move is a commit with a message explaining why. The history before that is
only the artifact version list, 1 to 110, described below. Keep Git repositories out of iCloud
Drive; the iCloud folder here is a working copy updated by `git pull`.

**Rough milestone history, reconstructed** (artifact versions in brackets)

- v1–30 — Homepage built from Deriv's layout with FTM branding; language switcher grew to 18
  languages; Partner section; Markets section rebuilt as a scroll-driven sticky stage.
- v31–66 — Auto Trading subscription plans and compounding calculator; Performance, How it
  works and Company sections; client login and trading dashboard preview.
- v67–85 — Full trading dashboard: metrics engine, calendar, leaderboard, community with
  report/block, sessions, candle charts; MT5 server picker; master password field.
- v86–100 — Investment service and investor client area; Get started chooser; unified login
  with first-password rule and change password; dropdown and mobile fixes.
- v101–110 — Mobile bug fixes (markets blank area, client area overflow, support chat overlap,
  scrollable menu); social links; payment received page; live profit on Monitor card.

---

## 4. Memory files

Two files exist in the memory directory. A fresh session loads `MEMORY.md` automatically.

**`MEMORY.md`** — the index, one line:

```
- [FTM website project](ftm-website-project.md) — site file in iCloud Drive, artifact URL, wired links, open items
```

**`ftm-website-project.md`** — type `project`. Holds the company facts, the file location, the
artifact URL, the Deriv links, the plan prices, a warning about unescaped apostrophes breaking
the script, and a "State as of 2026-09-20 (artifact version 92)" section covering the services,
the client area, the preview-only login, and the unresolved questions.

That file is now **partly out of date** — it stops at version 92 and this handoff covers
through 110. It has been updated alongside this document.

---

## 5. What the site contains

Sections in page order, with the line where each begins:

| Line | Section | Notes |
|---|---|---|
| 967 | NAV | Floating pill. Auto Trading and Partner have mega menus. Menu collapses to a burger below 1240px |
| 1044 | HERO | "Invest Today, Secure Tomorrow", faint blurred crowd and algorithm art on the left |
| 1067 | TRUST | Three cards, stats, "Established since 2021" |
| 1088 | FTM MACHINE | Live card: blinking Running, moving chart, +205% growing monthly, -15% drawdown, 6 open trades |
| 1100 | PRICING | Three plans, all wired to Stripe; compounding calculator |
| 1154 | PERFORMANCE | Target ≥50%, 3–6 trades, 3 risk profiles, 15% max drawdown |
| 1169 | HOW IT WORKS | 4 steps. **Subscribe is step 1, broker account is step 2** (changed deliberately) |
| 1187 | INVESTMENT | Full service description, rules, share calculator, capital-at-risk box |
| 1239 | MARKETS | Six markets. Desktop: sticky phone slides horizontally. Mobile: text then phone, interleaved |
| 1273 | 24/7 BANNER | "Trade all day" |
| 1284 | PLATFORMS | MT5 feature and risk-management feature |
| 1301 | SUPPORT | Chat mockup; bubbles stack on mobile |
| 1311 | PARTNER | Three affiliate cards, all wired to the Deriv partner link |
| 1325 | TESTIMONIALS | 30 cards in an endless right-to-left marquee |
| 1333 | STEPS | Three stacked sticky cards: Subscribe, AutoTrade, Monitor |
| 1354 | COMPANY | Facts table: company, developer "FTM Team", founded, base, focus, flagship |
| 1371 | CTA | Red "Join 50K+ global traders" |
| 2000 | FOOTER | Link columns, social icons, legal text, risk warning (no longer fixed to the screen) |

**Overlays**, each a full-screen element toggled by the `hidden` attribute:

| Id | What it is |
|---|---|
| `authOverlay` | Client log in |
| `appView` | Auto Trading client area (8 views) |
| `invView` | Investment client area (4 views) |
| `gsOverlay` | Get started chooser: Auto Trading / Investment / Affiliate |
| `pwModal` | Change password |
| `repModal` | Report a community member |
| `paidView` | Payment received page |

---

## 6. Every outbound link

| Where | URL |
|---|---|
| Open account, all "Learn more", Create account, step 1 | `https://t.deriv.link?t=ECECYN33UYBT` (owner, 9 Nov 2026; was M44EJ6HPC8Z8) |
| All partner and affiliate buttons | `https://t.deriv.link?t=XBTNX2FUBYN9` (owner, 9 Nov 2026; was M8A8ZGSDWZNB) |
| Annual plan | `https://buy.stripe.com/eVq00idqj6Fm7Jo2Jm7wA0f` |
| 5 Years plan | `https://buy.stripe.com/aFa3cubib3ta3t897K7wA0g` |
| Lifetime plan | `https://buy.stripe.com/dRmbJ0dqj4xee7M5Vy7wA0h` |
| Investment deposit | `https://buy.stripe.com/5kA7uka0Y4t27zWbIN` |
| Instagram | `https://www.instagram.com/ftm_wealth_nation` |
| Facebook *(24 Nov 2026: the page Metricool posts to, page id 1317460198120687; old link was profile.php?id=61595064296217)* | `https://www.facebook.com/1317460198120687` |
| TikTok | `https://www.tiktok.com/@ftm_wealth_nation` |
| YouTube *(new channel, 21 Nov 2026; same channel Metricool posts to)* | `https://www.youtube.com/channel/UCZGQ7Mx-qpDOF-JF6St1qOQ` |
| X *(added)* | `https://x.com/ftmwealthnation` |
| LinkedIn *(added 24 Nov 2026; the profile Metricool posts to)* | `https://www.linkedin.com/in/ftm-wealth-nation-14a6b5451` |
| Email sending *(24 Nov 2026)* | Resend, domain ftmwealthnation.com verified through Cloudflare; key in Vercel `RESEND_API_KEY` (Production). /api/v1/status shows "Resend domain verified" when live; Gmail mailbox stays as backup. Sender: FTM <ftm@ftmwealthnation.com> (owner 24 Nov: no "no-reply", no "support"); replies go to support@. |
| Telegram *(added 24 Nov 2026; posts via .github/workflows/telegram.yml, token in GitHub secret TELEGRAM_BOT_TOKEN)* | `https://t.me/FTMstrategy` |

**Still pointing nowhere:** Log in destination (opens the preview overlay), Explore FTM MT5,
View verified track record, Contact us, Meet the team, Terms and Conditions, Risk Disclosure,
Secure and Responsible Trading, Help centre, FTM Academy, Community, and most footer links.

*(Updated)* The Terms and Conditions page now exists at `/terms.html`. The support email in use is `ftmwebnation@gmail.com`, shown by the floating support button.

---

## 7. How the code is organised

Everything is in one `<style>` block and one `<script>` block. The script is a series of
independent IIFEs, each introduced by a comment. They talk to each other only through
`window.FTM`.

**The global API**

| Member | Purpose |
|---|---|
| `FTM.data` | Auto Trading account: `{account:{currency,deposits,withdrawals}, closed:[…], open:[…], accounts:[…], leaderboard:[…], profile:{…}, members:[…], threads:[…], plan}` |
| `FTM.metrics()` | Computes every trading figure from `FTM.data`. Nothing on the dashboard is typed in |
| `FTM.render()` | Redraws the Auto Trading dashboard |
| `FTM.invest` | Investment data: `{pool:[{t,v}…], investments:[…], withdrawals:[…]}` |
| `FTM.investMetrics()` | Computes eligibility, profit share and payable amounts |
| `FTM.renderInvest()` | Redraws the investor area |
| `FTM.rule` | `{lockMonths:13, share:0.5, currency:'EUR'}` — the profit-share rule, single source |
| `FTM.eligibleOn(date)` | The eligibility date calculation |
| `FTM.openArea('auto'\|'invest')` | Opens a client area and sets the product switcher |
| `FTM.session` | `{email, products:[…]}` for the logged-in preview user |
| `FTM.server()` | The MT5 server chosen in the connect form |
| `FTM.renderBoard()`, `FTM.header()`, `FTM.curveRange` | Leaderboard redraw, client-area header, chart period |

**The metrics engine** (line ~2311) is the most important piece. Given an account and a list of
closed and open trades it derives: net profit, compounded gain, balance, equity, floating
profit, highest balance, max balance and equity drawdown, deposits, commission and swap, total
lots, expectancy, standard deviation, Sharpe ratio, win rate, profit factor, average win and
loss, average trade duration, trade count, win streaks in days and trades, profit this year,
and the balance curve. **Replace the sample data and every screen shows real numbers.**

**Sample data blocks to replace**, each clearly commented:

- Line ~2572 `F.data=` — Auto Trading sample: 250 generated trades, +24.9%, 57.6% win rate,
  1.26 profit factor, 13.2% max drawdown. Tuned to be believable and to sit inside the 15%
  drawdown the marketing page claims.
- Line ~3501 `F.invest=` — Investment sample: a generated pool growth series plus two deposits.
- Line ~2162 `ACCOUNTS=` — the preview login list, three emails.
- Line ~3367 `SERVERS` — 56 MT5 server names for the connect form.

**Other things worth knowing**

- **18 languages**, 43 translated keys. The dictionary is in the language switcher module.
  Only headings, nav and buttons are translated; body copy stays English. Arabic switches the
  page to right-to-left.
- **Apostrophes in JS strings have broken the page before.** French copy containing `d'affiliation`
  inside a single-quoted string silently disabled the whole script for several versions.
  Always escape, and always check the browser console after editing translated strings.
- **Class-name collisions have caused two bugs.** A `.clock` style for the marketing banner threw
  the session clock across the screen. Prefix new classes.
- **Grid and flex children need `min-width:0`** or they refuse to shrink and push the client area
  sideways on phones. There is a defensive rule for this; keep it.

---

## 8. How to verify changes

There is **no LibreOffice, no Node, no pdftoppm, no python-docx** on this machine. Chrome is
installed at `/Applications/Google Chrome.app`.

**Browser testing** (the pane will not load `file://`, so serve over HTTP):

```bash
cd <folder-with-index.html> && (python3 -m http.server 8765 >/dev/null 2>&1 &)
# then navigate the browser pane to http://localhost:8765/index.html?v=<bump>
# always kill it afterwards: pkill -f "http.server 8765"
```

**A trap:** the preview pane reports `innerWidth` around 980 no matter what width is set, so
`@media (max-width:820px)` rules never trigger. To test phone layout, inject the media-query
bodies as plain CSS and constrain the element width to 384px. This technique found the client
area overflow bug and is worth reusing.

**PDF from HTML:**

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu \
  --no-pdf-header-footer --print-to-pdf=out.pdf --virtual-time-budget=4000 "file://$PWD/in.html"
```

---

## 9. Open questions and blockers

Ordered by how much they block launch.

### 9.1 How does FTM MACHINE actually trade a client's account? — unresolved, blocking

This is the central unsolved problem. The website describes a service that FTM cannot yet
deliver.

- **Deriv has refused** to allow logging into customer accounts to place trades. The owner
  asked them directly.
- The owner's programmer proposed a **server-side receiver**: the client gives their MT5
  account number, server and master password; FTM runs a terminal per client on its servers and
  a logic-free receiver places the trades. This works technically.
- **The risks with that approach:** most brokers forbid sharing account passwords in their
  terms; FTM would hold a database of trading passwords; and trading a client's account for a
  fee can count as portfolio management under securities law, in Nigeria and in the countries where customers live. *(Updated: originally written assuming a German base.)*
- **Alternatives that were explored:** broker copy trading or social trading (no install, needs
  a broker to accept FTM as a strategy provider); MAM or PAMM (needs a licence or a licensed
  partner); MT5 Signals marketplace; a client-installed EA, which the owner rejected because he
  does not want to hand over the strategy; and a thin receiver EA the client installs, which he
  also rejected because he does not want customers setting anything up.
- **Owner's position:** he wants to sell a service with zero client setup. That narrows it to
  broker copy trading, MAM/PAMM, or the credential route.
- **Current state *(updated)*:** the credential approach was built. The connect form on the
  site posts to the engine through the site's own proxy, accounts are validated, and customers
  can fix login details or remove an account. Automatic provisioning of terminals is in progress
  on the engine side. The broker-permission and legal risks above remain open.

### 9.2 Authentication — built and proven *(updated)*

The preview login described in the original handoff has been replaced. Customers sign in with
Supabase (email and password, or an emailed code, plus password reset). A paid customer is
created automatically by the Stripe webhook, which emails an invite link that opens a "create
your password" step. See section 0 for the proven flow.

### 9.3 Legal authorisation for the Investment service — unresolved, blocking

Taking deposits into a pooled account, trading it, and paying a share of profit is likely a regulated
investment activity, and which regulators apply depends on where FTM is registered (Nigeria) and
where customers live (for example the EU). *(Updated: originally written assuming a German base; the lawyer must re-check this.)* Doing it without authorisation is a criminal offence, not a
fine. The owner has been told this repeatedly and has not yet seen a lawyer. The Stripe link
is live on the page, so **this can take real money today.**

### 9.4 Claims that cannot currently be backed up

Flagged to the owner, who chose to keep them. A fresh session should keep flagging but not
silently change them.

- **"Past performance indicates possible future results"** — the reverse of the disclaimer
  regulators require.
- **The +205% figure** on the FTM MACHINE card grows by 5–20% every month automatically.
- **30 testimonials** are invented. The owner asked to label them "Verified review"; that was
  declined, and the label was removed instead. They now show a name and no label.
- **Sample data** fills both client areas with no visible marker, after the owner asked for the
  preview banner to be removed.
- **The risk warning no longer stays on screen** while scrolling, at the owner's request. EU
  rules for CFD promotions expect it to remain visible, and the required percentage of losing
  retail accounts is a bracketed placeholder.
- **"Registered and regulated by the Corporate Affairs Commission"** — the CAC is Nigeria's
  company registrar and does not regulate investment firms. "Registered with" would be accurate.

### 9.5 Smaller open items

- Terms and Conditions page — *(updated)* built; it still needs lawyer review. A tick box at
  checkout depends on what Stripe Payment Links allow.
- Stripe minimum for the Investment link should be set to 5,000€ to match the page.
- Real customer reviews, a verified track record URL, a real support email.
- What happens to Investment capital on a loss (see section 1).
- Translations cover headings and buttons only; the Investment section is English only.
- *(Done)* Facebook and YouTube now point to the FTM brand pages; an X link was added.

### 9.6 Backend tasks requested by the owner (added 2026-10-05)

- **Real community members and messaging.** The Community area, the Leaderboard
  and the member profile pages (opened by clicking a name on the Leaderboard) all run on
  hard-coded sample data: made-up members, made-up leaderboard figures, and chats nobody
  can answer. Needed from the backend before this can be real:
  - member profiles keyed to real customers (display name, country, bio, a visibility
    opt-in, which the site already has a switch for);
  - a real leaderboard computed from connected accounts' results, for members who opted in;
  - follow / unfollow, block / report;
  - messaging between members: send, receive, unread state, and delivery to the recipient.
  Until this exists, the site must keep treating the Community and Leaderboard as sample
  content. Requested by the owner, who asked for it to be queued for the programmers.

---

## 10. Working preferences observed

- The owner sends **screenshots with short instructions**. Match the screenshot exactly, then
  say what you assumed.
- He often sends **copy to replace verbatim**. Use his words; fix only clear typos and say so.
- He works from **two Macs**. The file lives in iCloud for that reason. Remote Control is on for
  the original session.
- Connection drops have happened repeatedly. **Check whether the last change was published**
  before redoing work; several messages arrived mid-turn asking to "do the previous task".
- He values **speed and visible progress**. Verify in the browser, publish, then report briefly.
- He has accepted every compliance flag raised so far without objection, but has not acted on
  the legal ones. Keep raising them once, plainly, then do the work as asked.
- **Global standard (owner instruction, 6 October 2026).** FTM is a global company. Everything
  built, on the website and on the engine, must meet a global, international standard: one
  worldwide behaviour for every customer, built to a high bar for security, privacy, data
  handling, reliability and clear customer-facing states. Do not build region-specific or
  minimum-viable versions. Where the country FTM is registered in (Nigeria) matters is legal
  paperwork only, never product behaviour. Any place where doing it properly needs a decision
  or costs noticeably more time goes to the owner. Country-specific selling and marketing
  restrictions are a lawyer question and do not change how the product works.
- **Every language should fully change the page (owner instruction, 6 October 2026).** Switching
  language must translate everything customers see, not only headings.

---

## 11. First moves for a fresh session

1. Read this file and `memory/ftm-website-project.md`.
2. Make sure you are on a fresh `claude/<topic>` branch off the latest `main` (see section 00).
3. To change the live site, open a pull request into `main`; the owner merges it and Vercel deploys.
4. If the task touches the backend, ask for the programmer's endpoint and response format
   first; that chat is separate and its decisions are not visible here.
5. If the task is a launch step, raise section 9.3 before building anything that takes money.


## Client ID (9 Nov 2026)
Every customer gets a Client ID FTM-XXXX-XXXXXX made from the first 10 hex characters of the engine customer_public_id (GET /me). It is only shown when the engine answers, so it never changes. It is shown in the account menu, side menu, Accounts page and on statements. If FTM ENGINE later issues its own customer number, switch F.loadCid to it.

## Statement PDF
Accounts > Account activity > Download statement builds the PDF in the browser with /vendor/html2pdf.bundle.min.js (html2pdf.js 0.10.1, MIT, self-hosted). If the library fails to load it falls back to the print window.

## Face ID / fingerprint login (passkeys, 9 Nov 2026)
api/v1/passkey.js (@simplewebauthn/server). Passkeys are stored in the Supabase user's app_metadata.passkeys (server-only), rpID ftmwealthnation.com. Challenges are signed with a key derived from SUPABASE_SERVICE_ROLE_KEY (3 min). A verified login returns a magic-link token_hash that the browser exchanges with supabase.auth.verifyOtp. Only works on ftmwealthnation.com (not on preview URLs).

## Statistics: rules and the automatic check (10 Nov 2026)
- Every figure's definition: docs/statistics.md (owner rules + GIPS time-weighted return + NAV-style drawdown).
- .github/tests/stats-fuzz.js builds accounts of every shape (start balance, deposits, withdrawals, dividends/tax, credit,
  partial closes, open trades, same-second deals, 2,300-row history with paging, account switching, both history orders)
  and checks every figure on every view against its own calculation. CI runs 30 new accounts a day (buttons.yml).
  Run locally: node .github/tests/stats-fuzz.js 40 <seed>. A failure prints the seed; rerun with that seed to reproduce.
- Any change to a figure: change docs/statistics.md, the website and the checker together.
- The browser logs history_gap / return_gap / pl_gap / history_partial to /api/v1/client-log when the engine and the
  website disagree: tell FTM ENGINE (via FTM MACHINE).

## Community (interim service, 10 Nov 2026)
- api/v1/community.js: profiles, Discover, follow, block, report and direct messages, stored as JSON in a private Supabase
  Storage bucket "community" (created on first use with the service role key). Members are addressed by an opaque id.
- The page polls every 4 s while Community is open. Tests: .github/tests/community-api.js and community-e2e.js.
- FTM ENGINE's Community (verified figures, phases A/B/C) will replace this; move profiles (nickname, bio, visible) over.
- 10 Nov: chat has emojis (picker, Recent saved in the browser), reactions (8 fixed emojis, toggle), reply-to quotes, remove own
  message, typing signal (typing/<pair>.json, shown 7 s), day separators and times; tapping a person opens a profile card
  (action "profile"). Tests cover all of it.

## Know Your Customer (10 Nov 2026)
- Menu item at the bottom of the client menu, gold "Verify your KYC" badge until FTM ENGINE says kyc_completed, then a check.
- Engine: GET/PUT /customer/kyc-profile (proxy ALLOW + vercel rewrite). Country is shared with the leaderboard flag.
- LIVE for every customer since 10 Nov 2026 (Gospel approved). F.kycOn=false would hide it again.
- Dashboard banner "Complete your KYC" at most once a week (localStorage ftm_kyc_ban). Test: .github/tests/kyc-e2e.js.

## Wording rule (owner, 10 Nov 2026)
- FTM is for everyone: say "people" or "members", never "traders", for FTM customers.

## Community feed and notifications (10 Nov 2026)
- api/v1/community.js actions feed/post/like/comment/delpost/delcomment/pin/notifs; posts.json (max ~600, pinned kept), images posts/<id>.jpg
  served by GET ?postimg=; notifications notif/<mid>.json (likes, comments, follows) plus FTM posts computed from posts.json.
- FTM staff = login on @ftmwealthnation.com or listed in env FTM_COMMUNITY_ADMINS; staff posts show as "FTM" with a gold tick and can pin/delete anything.
- Tests: community-api.js (feed rules), community-e2e.js (two browsers: post with photo, double-tap like, comment, notifications).

## Leaderboard nickname and flag (engine a11c68a, 10 Nov 2026 16:57)
- Nickname: 2 changes in any 7 days; a 3rd gets 429 NICKNAME_RATE_LIMIT with next_change_at; the website shows
  "You can change your nickname twice in 7 days. Next change: <date>" (test: buttons.js "Nickname third change in a week").
- Leaderboard flag = KYC country only (PUT /customer/kyc-profile). Country sent to /leaderboard/profile is ignored.
  Community country is separate and stays in api/v1/community.js.

## 11 Nov 2026: currency drop-down, calendar phone line, chat back button, visible by default
- Display currency: `F.dispCcy` (localStorage `ftm_ccy`), rates from `/api/v1/fx` (open.er-api, fallback frankfurter, cached 1h). `F.moneyIn` converts every amount; `F.toDisp(n)` for compact cells. Every €/% switch (`.unit-sw [data-unit=amount]`, `.tf [data-u=amount]`) gets a caret (`.ccy-car`) that opens `#ccyPop`. The account currency itself is unchanged.
- Calendar ≤700px: Trades/Wins hidden, Net P&L + Percent + switch on one line. Day pop-up has `#dayNet` (sum of the day's closed trades + shared seg %).
- Performance summary tiles are buttons; `F.fsPop(cell)` opens period statistics.
- Community: every subscriber gets a visible auto profile (member_xxxx) on first `me`; old hidden profiles without `vis_set` become visible once; any save records the member's own choice. Leaderboard default-on needs FTM ENGINE (note sent via owner).
- Phone chat: `.chat-card.in-chat` toggles list/chat; `.chat-back` returns to the list.

## 11 Nov 2026 (evening): Terms and Privacy update (approved by Gospel)
- Terms: new sections 10-15 (Leaderboard & Community, results, copy trading, KYC profile, live charts, emails); old 10-24 renumbered 16-30; homepage footer links moved to #s16/#s18/#s19 (all languages). Risk summary added to section 5. No broker named (master account only). Money amounts never shown to other members.
- Privacy: data table (Leaderboard/Community, KYC profile), legal bases (visibility by default = legitimate interest with opt-out; news emails = consent via Terms 15), sharing with members, deletion right.
- Both pages are English-only (the 49-language engine runs on the main site only). Phone fixes: section menu is one scrolling row, top bar no longer sticky on phones. Test: .github/tests/legal-pages.js.
- CI note (11 Nov): failed-run emails came from Ubuntu package servers being down while installing the test browser (now retried, then installs the browser alone) and a same-millisecond "typing" check (fixed). Before pushing a workflow change, validate it: python3 -c "import yaml;yaml.safe_load(open('.github/workflows/buttons.yml'))". A colon followed by a space inside an unquoted run line breaks the file.

## 12 Nov 2026: Face ID, onboarding, phone speed
- Face ID (passkeys): options are pre-fetched (FTM.pk.prepLogin / prepRegister) so navigator.credentials.get/create runs straight from the tap (Safari needs this). Laptops without a platform authenticator still show the button (the browser offers "use a phone" with a QR code). Test: .github/tests/passkey-e2e.js (virtual authenticator + real @simplewebauthn/server).
- New subscriber with no own account: #appView.onboard + #obCard (3 steps, opens F.cxWizard); zero tiles hidden. F._acctsKnown marks that the engine answered. Connecting accounts get their own subtitle. Test: onboarding-e2e.js.
- Phone speed: #cvPulse runs 3 times only (SVG transform animation re-laid out the page every frame); box-shadow pulses (blink, kycP, grPulse) replaced by opacity/transform; cards off screen get .is-off (animations paused); feature reels rest 12 s after coming into view (.is-rest), wake on touch/hover. Test: perf-idle.js (re-layouts and style work while idle).

## 12 Nov 2026: Account progress chart
- Dashboard chart "Account progress": gold = balance; equity line + light fill green (floating profit) or red (floating loss), in its own "now" zone at the right (min 10% laptop, 16% phone). No fixed amounts: hover/tap shows equity, floating and balance. Owner rejected the fixed floating pill and row (12 Nov).
- Full equity history needs the engine (note sent: GET /customer/accounts/:id/equity-history). The chart already draws `FTM.data.equityHist` ([{t,v}]) when filled; wire the loader once the endpoint is live.
- Test: .github/tests/figures.js ("Account progress chart shows equity").

## 12 Nov 2026: Face ID straight to the scan
- Owner: phone showed an extra "Continue" sheet before Face ID. That sheet is the OS account picker shown when allowCredentials is empty.
- Fix: the device remembers its own credential id (localStorage ftm_pk_id, saved on Turn on and on every passkey login) and the tap sends allowCredentials=[that id, transports internal]. If that fails with NotAllowedError, the next tap falls back to the picker (pickAll).
- Also conditional mediation (passkey offered above the keyboard in the email field, autocomplete="username webauthn"); aborted before the button's request and when the login window closes.
- Test: .github/tests/passkey-e2e.js (the test holds conditional requests pending like a real person, because Chromium's virtual authenticator auto-accepts them).

## 12 Nov 2026: empty dashboard after login (owner: "dent on our credibility")
- Cause: one failed engine request (token renewal hiccup after sleep, or network) made loadLive wipe F.data to empty and delete the snapshot, with no retry. A 401 was treated as final.
- Fix: getAccessToken renews when the token is missing/expiring (refreshSession); call() repeats a 401 once with a forced renewal; loadLive keeps figures on failure and retries (2s,5s,10s,20s,40s), also on 'online' and when the tab becomes visible again (data older than 2 min); an empty account list right after having accounts is re-asked once; a truly ended session opens the login window with a message. client-log events: live_fail, accounts_empty, session_end.
- Test: .github/tests/live-recovery.js (fails 9 checks on the old code).
- Year by year table: nowrap numbers, right-aligned, month under best/worst %.

## 12 Nov 2026: long figures never break (owner, naira)
- Root cause: `.app-tile b{overflow-wrap:anywhere}` broke numbers mid-way, and the shrink-to-fit only covered .hx-stat/.fs-c/#dxVal. Phone CSS also forced sizes with !important.
- Fix: one shared fitter (FTM.fitNums) for every text with a 5+ digit number in #appView/#invView: nowrap, then shrink (setProperty important) until it fits its block, card and screen (min 45%, 7.5px); tap-to-zoom (.fz-on) when shrunk. Runs on DOM changes (MutationObserver, throttled), clicks, resize and every 1.2 s; cached per text+width.
- Test: .github/tests/figures-fit.js (NGN on a big account, 8 sizes x 8 views; FIT_CCY=IDR also passes).

## 12 Nov 2026: accounts stuck on "Connecting" (customer DERIV 101875056, engine never validated it)
- Website: status re-check no longer stops after 15 min (2 s / 5 s / 20 s); setup step 3 and the account row show minutes waiting and any engine status; after 10 min an honest message, and client-log ev connect_stuck emails the support inbox once (server limits: 1 per account per 6 h, 20 a day). Connecting accounts are no longer labelled "View only" in the account picker.
- Engine note sent (scratchpad to-ftm-engine-connect-stuck-101875056.txt): validate the account, root cause, always send a reason, add validation_started_at / validation_attempts.
- Test: .github/tests/connect-wait.js.

## 12 Nov 2026: Brevo paused sending ("account under review")
- Every FTM email goes through Brevo, including account emails (api/_lib/passwordEmail.js: paid/free create-password, login code, reset) and alerts.
- Fallback: when Brevo refuses, passwordEmail.js sends the same flow through Supabase's mailer (resetPasswordForEmail with the setpw redirect; signInWithOtp for login). Logged as email_fallback. If Supabase also uses Brevo SMTP as custom SMTP, set Supabase back to its default mailer or another SMTP until Brevo is restored.
- Abuse protection on /api/v1/auth-email: hidden honeypot field (website), max 8 emails per sender IP per hour, max 300 per hour per instance.
- Likely triggers to check in Brevo (Transactional logs): bursts of welcome emails to unknown addresses, bounces, and marketing campaigns to the sign-up list (every sign-up is added with consent via the Terms).
- Test: .github/tests/email-fallback.js.

## 13 Nov 2026: Brevo ban is final -> Google Workspace
- Brevo refuses automated-trading businesses, even transactional email (final). Owner chose Google Workspace (support@ftmwealthnation.com mailbox, alias no-reply@). Setup guide sent to the owner (DNS at Cloudflare: verification TXT, MX smtp.google.com, SPF include:_spf.google.com, DKIM google._domainkey, DMARC rua to support@).
- Code: api/_lib/mail.js sends every email (Google SMTP smtp.gmail.com:587 when SMTP_USER + SMTP_PASS are set, from SMTP_FROM or no-reply@ftmwealthnation.com, reply-to SUPPORT_EMAIL or SMTP_USER; else Brevo). Used by passwordEmail.js, client-log, status watchdog, Stripe webhook alerts. nodemailer 6.10.1 in package.json. Supabase fallback stays.
- Watchdog "Emails" check logs in to Google every hour once configured.
- Keep account emails factual (no performance figures or promotion) and do not send newsletters from this mailbox.
- 13 Nov (later): Google Workspace verification stalled; owner needs email by 14 Nov. mail.js now tries Resend (RESEND_API_KEY, MAIL_FROM) -> SMTP mailbox (SMTP_USER/SMTP_PASS; the owner's Gmail ftmwebnation@gmail.com with an app password as instant backup; from = SMTP_FROM or the mailbox) -> Brevo -> (account emails) Supabase. Supabase Auth SMTP: smtp.resend.com, port 465, user "resend", password = Resend API key.
- 13 Nov: owner added SMTP_USER / SMTP_PASS (Gmail backup) in Vercel; deployment triggered by this commit so the new variables are used (manual Redeploy asked for an Apple-relay email code).

## 13 Nov 2026: phone notifications + new-device security email
- Web Push: manifest.json, sw.js, icon-192/512.png, notif-badge.png; client module at the end of index.html (menu "Phone notifications" .um-nt, sheet #ntSheet, one-time card #ntAsk, iPhone needs Add to Home Screen, deep links ?open=community|perf|board&chat=<mid>).
- Server: api/_lib/push.js (VAPID derived from SUPABASE_SERVICE_ROLE_KEY, overridable by VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY; subscriptions + prefs in community bucket push/<mid>.json; texts translated from i18n/<lang>.json), api/v1/push.js (subscribe/unsubscribe/status/prefs/test; engine events trade_profit, leaderboard_up, account_connected with header x-ftm-engine-key = ENGINE_PUSH_SECRET). Community hooks: message, follow, like, comment.
- Login alerts: api/v1/login-alert.js; known devices in app_metadata.ftm_devices; first device silent; new device -> "New sign-in" email (max 3/h) with "This wasn't me" (signed 7-day link) -> app_metadata.ftm_revoked_at + reset email; website signs out sessions older than that (FTM.loginCheck on every enter and every 10 min).
- Dependencies: web-push 3.6.7. Test: .github/tests/notifications.js.
- Needs: ENGINE_PUSH_SECRET in Vercel + the same value given to FTM ENGINE (note to engine in chat 13 Nov).

## 15 Nov 2026: leaderboard → Community profile; "copying resumed" email
- Leaderboard names (podium cards and table names, not your own row or FTM MASTER) open the member's Community profile peek (Follow / Message). Client: FTM.openMemberByNick → community action `find`.
- Mapping: community action `lbsync` asks the engine (GET /customer/leaderboard/profile, verified user) for the member's leaderboard nickname and stores it as `lb` on the Community index; an automatic (never edited) Community name takes the leaderboard name when free. Runs once a day per login from the leaderboard script.
- /api/v1/push engine event `copying_resumed` {user_id|email, account_number, since, cause:'broker_maintenance'}: designed FTM email (passwordEmail.html('copying_resumed')) + phone notification, max once per account per 12 h (mail/resumed-<mid>-<acct>.json). Needs ENGINE_PUSH_SECRET in Vercel and the engine; note for FTM ENGINE written 15 Nov (accounts 2022 and 4701).
- Tests: leaderboard-community.js, buttons.js step "Leaderboard name opens Community profile", notifications.js copying_resumed checks.

## 15 Nov 2026: FTM staff area (client area, staff logins only)
- Menu item "FTM staff" is added by script only after the server confirms staff (community action `staff`, op `check`). Staff = confirmed email on @ftmwealthnation.com, ftmwebnation@gmail.com, or env FTM_COMMUNITY_ADMINS. Customers get 403 and never see the menu or page.
- Tools: Overview (logins, new/active in 24 h, Community members, online, posts); Email customers (templates: copying resumed - broker maintenance / other cause, or own message in the FTM design; up to 50 addresses; per-address result; 12-h no-double rule for copying resumed); Post on FTM news (official gold-tick post, optional pin, "Use the maintenance update" text).
- Shared email code: api/_lib/notices.js (copyingResumed, custom); templates in passwordEmail.html('copying_resumed' | 'notice'). Buttons in own messages only link to ftmwealthnation.com.
- Staff page text is English only (not customer-facing). Add new staff tools as new cards + ops in the same action.
- Test: .github/tests/staff-area.js (server rules + laptop/phone, customer vs staff).

## 15 Nov 2026 (later): FTM staff console (api/v1/staff.js + staff script in index.html)
- Tabs: Board · Problems · Accounts · Customers · Messages · Health · Activity. Staff only (api/_lib/staff.js: confirmed email on @ftmwealthnation.com, ftmwebnation@gmail.com, or FTM_COMMUNITY_ADMINS). Menu item added by script only after the server says staff.
- Board (op dashboard): customers, paying, conversion, new/active, sign-ups per day (30 d, hover), money under copy per currency and ≈EUR (via /api/v1/fx), trading now, open positions, status/risk/broker breakdowns, Stripe payments (MTD/30/90 days, plans sold, latest) when STRIPE_SECRET_KEY is set.
- Engine figures: the server reads GET /customer/accounts, /billing/status and /customer/me for every paying customer AS that customer (website token + X-FTM-Auth-Subject), 8 at a time, cached 5 min in community bucket staff/crawl.json. vercel.json functions: staff.js maxDuration 60.
- Problems: engine not answering, paid without account (>1 day), account not ACTIVE (with reason and waiting time), billing not ACTIVE, plan ending ≤14 days, paid but never logged in; each with a one-click fix.
- Customers (op lookup): by email, account number, client ID, Community/leaderboard nickname (numbers and IDs come from the crawl cache). Shows login, devices, plan, Stripe payments, KYC, Community, leaderboard, push devices, accounts + full engine statistics. Fixes (op act): reset / login code / create-password emails, confirm email, sign out every device, check payment & repair plan (Stripe proof only), test/reset notifications, hide/show Community profile, email this customer (templates).
- Messages: group email or phone notification (op broadcast; segments paying / no_account / attention / free / everyone; 60 emails or 300 pushes per call, resumable by id, nobody twice), listed customers email, FTM news post.
- Health: /api/v1/status. Activity: staff/log.json (every action and group send).
- Test: .github/tests/staff-area.js (server rules with mocked engine/Supabase/mail + every tab on laptop, phone, small phone; customers never see it).
- Team (15 Nov): staff console > Team (owners only). Roles owner / staff / support (api/_lib/staff.js role()). Permanent owners: ftmwebnation@gmail.com + FTM_COMMUNITY_ADMINS. Team list in community bucket staff/team.json. Adding sends a create-password email (new login) or a short note; removing signs the person out at once. Support: no group sends, no FTM posts, no payments, no Team tab.
- 15 Nov: leaderboard names no longer underlined (still clickable). Community `find` falls back to resolveFromBoard(): asks the engine for every paying customer's leaderboard nickname (server to server, 10 at a time), keeps lbmap.json (rebuilt at most every 2 min) and creates the automatic Community profile if the member never had one. vercel.json community.js maxDuration 30. Desktop sidebar "What's on your mind?" button removed (Ask here stays).

## 15 Nov 2026: comment stickers + site audit fixes
- Community comments: smiley button in every comment box opens a shared picker (#fdCPop, position fixed, z-index 140): Stickers tab (tap = send at once, shown 38px via .fd-cbig/bigEmo()) + the emoji sets. Test comment-emoji.js.
- Audit fixes: trust headline static (no marquee); phone keeps the 4 "How it works" steps; investment timeline in order on phones; Monitor mock labels; homepage bullets no longer repeat the banner; performance charts fit phones (no min-width, larger axis text); perf "deepest drawdown" heading uses the same figure as the Max drawdown tile; "Profitable years" end date per market; performance page footer (.pf-foot); calendar avg loss never "-0.00"; Community subtitle; charts market picker styled, no stray dash; Accounts empty row + note only with accounts; Performance empty states; bigger tap area for dashboard period/unit buttons. Test site-polish.js.
- Waiting for Gospel: privacy.html placeholders and legal review note, review/customer-count claims (12,400 reviews, 1M+, $2B+), testimonials wording, sale end date, "Five years" vs 6.8 years headline, registered address.
- 16 Nov: "Why we recommend 2,000 or more" email (passwordEmail.html('topup2000'), Notices.topup, once per customer per 30 days, mail/topup-<mid>.json). Staff console: Problems lists every account below 2,000 with "Send upgrade email (2,000)"; Messages > Who "An account below 2,000" + Start from "Upgrade to 2,000"; customer page Plan > Send upgrade email. Replies ("I have topped up") go to the support mailbox; FTM ENGINE must then refresh the account size (engine sizes trades from the balance at activation).
- 16 Nov: free accounts see the leaderboard (read only): board .soc-lock hidden for .free; names are not links for free (FTM.isFreeView()); community `find` refuses non-paid, non-staff logins (READ_ONLY). Community and connecting an account stay subscriber-only. Test free-board.js.

- CTA faces (`faces/1-10.webp`, 18 Nov 2026): owner wanted whole faces, not half faces. Crops from hero-bg-1..5 (1920 wide) at centre (x*2.4, y*2.4+30) with half-size 128px, saved 208px: 1 bg1 540,140 · 2 bg1 672,140 · 3 bg1 535,272 · 4 bg2 519,180 · 5 bg2 649,238 · 6 bg3 608,203 · 7 bg4 660,88 · 8 bg4 640,250 · 9 bg5 517,110 · 10 bg5 598,222. Head, chin and shoulders must all show.

- CI emails (18 Nov 2026): every failed GitHub run emails the owner. 16-17 Nov: 7+ failures came from ubuntu-latest moving to 26.04 (fixed: runs-on ubuntu-24.04); the rest were tests a push broke. Rule: before pushing anything that touches figures or tables, run `FUZZ_TZ=Africa/Lagos node .github/tests/stats-fuzz.js 30 <seed>` and the tests that read the changed view. Scheduled runs reduced (buttons once a day 04:41 UTC, live check every 6 hours; the Watchdog stays hourly) so one problem cannot send an email every hour.

### Plan renewal reminders and grace (20 November 2026, owner's request)
- Daily job /api/v1/renew-cron (10:19 UTC, api/_lib/renewals.js): from 30 days before a plan ends, weekly emails until it is renewed; weekly during the one-month grace after the end. State in community storage renewals/state.json.
- Only plans that really end: 5 Years, or an Annual whose Stripe subscription is cancelled (cancel_at_period_end / canceled). An Annual that renews by itself gets no reminder (telling it to "resubscribe" would charge it twice). Lifetime never.
- The email shows the member's own result with FTM since joining (engine history, only when positive), what stops, Renew now (/#pricing). No promises (CLAUDE.md).
- Website: during grace the plan bar says until when they can log in; after end + 30 days FTM.graceCheck logs them out with the reason and See plans (not investors, Lifetime or active plans). Trading during grace is the engine's rule (unchanged).

## Social media (owner instructions, 19 Nov 2026)
- Accounts via Metricool (brand 8233028, Europe/Berlin): Instagram, Facebook, TikTok, YouTube. Images/videos are served from /social/posts on the site (Metricool needs public URLs).
- Daily result at 23:05 Berlin (scheduled task in the FTM-WEB.COM session): carousel = summary slide, trade slides (time, market, lots, BUY/SELL, result), last slide ends with the account balance and "The same trades are taken in members' accounts of any size". Never say "copied" or copy trading. Data: /api/v1/community?dayresult=YYYY-MM-DD (the posted FTM news day card + engine month-to-date and closing balance). Renderer: social/tools/render.js.
- Captions: short, the same on every platform (YouTube writes ftmwealthnation.com instead of "link in bio"), always end with "Click the link in our bio to get started." plus hashtags. No promises or "get rich" wording (platform rules).
- Sound on every post where the API allows it: TikTok photo posts autoAddMusic; videos carry our own music. Instagram image carousels cannot carry music through the API.
- Videos: keep the main content (logo, text) centred vertically, clear of the platform buttons at top and bottom (9:16, safe area about 250 px top and 400 px bottom).
- Intro video (animated, voice by Kokoro TTS af_heart): social/intro2 (anim.html, script.json, frames.js, mix.py). Brief for other tools: social/intro2/FTM-Intro-Video-Brief.pdf.
- Owner voice ad (20 Nov 2026): social/ownerad. The owner's own recording (social/voice/owner-take1.m4a) cleaned to -16 LUFS, pauses shortened (edit.py -> vo.wav, words re-timed with faster-whisper -> vo.words.json). Photo plates are ChatGPT's image pack (gpt/), green phone screens keyed by prep.py (plates.json = CSS matrix3d per screen) so real FTM screens (19 Nov result, trades, 17/9 Nov cards, the real sign-up screen) sit inside the phones. ad.html render(t), frames.js (SHARP=1, 30 fps), mix.py (music + sound design, -14 LUFS). Output social/posts/v2/ftm-owner-ad-9x16.mp4. Paid version (owner approved 20 Nov): RISK=1 shows the capital-at-risk line on the end card; render it with RISK=1 FROM=27.9 and splice onto the organic cut -> ftm-owner-ad-paid-9x16.mp4.
- Video A and Video B (owner 21 Nov 2026): the owner picked the couple ad 23 s and his voice ad 23 s (both with the small risk line) as organic videos, no longer ads. Files social/posts/v2/video-A.mp4 (couple) and video-B.mp4 (owner voice). Post only on the day the owner names.
- Couple ad "Eleven o'clock" (20 Nov 2026): social/couplead. Owner and partner dialogue (social/voice/couple-take1.m4a, script social/voice/script-couple.md). edit.py cleans, levels both voices to the same loudness, tightens gaps (vo.wav, vo.lines.json speaker per line); words re-timed with faster-whisper (vo.words.json; "ftmworldnation" is shown as ftmwealthnation.com). ad.html shows the dialogue as chat bubbles with the two faces from the couple photo, ChatGPT plates with real FTM screens keyed in (plates.json from social/ownerad/prep.py). frames.js -> timing.json (cut and sound-effect times) -> mix.py. Paid version: RISK=1 FROM=<end card start> render spliced on.
- Weekly summary (owner 20 Nov 2026): every Saturday 06:00 Berlin, the week from last Saturday to this Friday (7 days, owner 20 Nov), on all platforms (scheduled task "FTM weekly summary Saturday 06:00", runs 05:38). Data: social/tools/week.py (chains the posted day results' time-weighted %), slides: render.js week (post, days, story), video: slidevideo.py. On Saturdays the morning video moves to 07:00. Daily and weekly result videos use the vibrant finance bed social/tools/finbed.py.
- Floating on the 23:00 post (owner 20 Nov 2026): /api/v1/community?dayresult=<today> returns floating {pl, pct of balance, n open trades, equity} live from the engine (only for today, the hour after midnight, or &preview=1). render.js day shows it next to "<Month> so far"; the caption adds "Open trades (floating): ...".
- Stories and covers (owner 21 Nov 2026): exactly 5 OWN stories a day (08:00, 10:30, 13:00, 15:30, 18:00; owner 21 Nov: nothing at 20:00, the evening belongs to the 23:00 post), plus the reposts of the feed posts (06:05 morning video, 23:00 day result, Saturday weekly) which do not count. Every story is a 10 s video from social/tools/storyvid.js: content centred and growing from the centre, moving from frame 1, FTM's own music (finbed), a real figure or strong hook, FOMO, and a call to action ("Start free in one tap", "Tap our name for the link"). Daily job "FTM stories (5 a day)" (07:22 Berlin) runs python3 social/tools/stories.py D social/posts/v3 and puts the 5 videos into the slots; the 23:00 job makes day-D-story.mp4 with stories.py night. Lead with the best results: when yesterday was red, the 11:00 story shows the month's best real day.
- No-trade day (owner 21 Nov): the 23:00 post becomes render.js quiet (note "Not every day needs a trade" + live month stats + quiet days in the trust engine backtest: days without a trade, quiet weekdays, longest quiet run, computed from data/trades/all/100000/g2; never big-profit figures on these days) and the story says the same; caption starts "Night N · No trades today on FTM."
- One post, not two (owner 21 Nov): on Instagram and Facebook the video and the slides go in ONE post, video first, slides after (Metricool accepts mixed media; tested). TikTok cannot mix, so it gets the video only; YouTube gets the Short. Never a separate photo post next to a video post.
- Captions (owner 21 Nov): "Today on FTM: ...", "This week on FTM: ..." — never "on the FTM master account"; few words, straight to the point.
- Video length (22 Nov): Instagram/Facebook Stories take at most 60 s, so the 06:05 story repost of a morning video longer than 59 s uses a sped-up copy (ffmpeg setpts/atempo, file vid-D-story.mp4). Reels 3 min, YouTube Shorts 3 min, TikTok 10 min: the full video posts uncut there.
- Posting times (owner 21 Nov): 06:00 = education/eye-openers/about FTM; 23:00 = day results; weekly/5-day recaps only on Saturdays or the last day of a month. 22 Nov 06:00 recap replaced by "Does FTM rest at the weekend?" (scn-weekend.js; backtest trades held over a weekend: 577, 56% won vs 49% overall, avg result 1.9x; best weekend 30 Jan-2 Feb 2026 +18.35%; live Sat 14 Nov +0.64%). Note: FTM opens and closes no trades on Saturday/Sunday in the backtest; weekend profit comes from trades held open.
- Covers v2 (owner 21 Nov: sharper, unique): render.js cover = glass card with the big figure or hook, live badge, red play button, optional "bars" (the day's trades or the week's days), all inside the centre 1080x1440 the profile grid shows; plus a 1280x720 YouTube thumb.
- Weekly video (owner 20 Nov): python3 social/tools/weekvid.py week.json -> social/posts/v2/vid-week-<Friday>.mp4, the newsroom presenter + voice (scn-week7.js), all 7 days Saturday to Friday, best and lowest day, week total. Posted as the Saturday 06:00 video.
- Broker choice (owner 21 Nov 2026): every "open a broker account" button goes to #open-account = a page with Deriv (https://t.deriv.link?t=ECECYN33UYBT) and Exness (FTM affiliate link https://one.toexness.com/boarding/sign-up/303589/a/2lnoimb9l4). Used by How FTM MACHINE works > Open account, Get started > Create account, and "No broker account yet? Create one" in the connect form (step 1) and the first-steps card. Script FTM.brokerPick at the end of index.html; test .github/tests/broker-pick.js.
- FTM affiliate programme (owner 21 Nov 2026), the main affiliate programme (Deriv stays as a second option in the Partner menu):
  - Rules (api/_lib/affiliate.js): 10% of every subscription payment (first and renewals, never investments), customers get 5% off their first payment with the code, payable 30 days after the payment, paid monthly by bank or PayPal from 50 EUR; anyone applies, staff approve; the first affiliate wins a customer, never self-referral.
  - Flow: application (Partner menu > Become an FTM affiliate = #affiliate, or client area > Affiliate) -> api/v1/affiliate.js -> staff console tab Affiliates (approve/reject/mark paid, api/v1/staff.js aff_*) -> approval email with link https://www.ftmwealthnation.com/?ref=CODE and the code.
  - Tracking: ?ref= stored 60 days in the browser (ftm_ref), counted (aff/clicks.json), sent with the free sign-up (auth-email.js -> attribute) and as prefilled_promo_code on plan checkout links; Stripe webhook (api/stripe/webhook.js affiliatePayment) records 10% per invoice.paid (subscriptions) or paid one-time plan checkout, one row per payment id (aff/commissions.json).
  - Needs in Stripe: STRIPE_SECRET_KEY with write access (creates coupon ftm-affiliate-5 and one promotion code per affiliate on approval; staff see "Stripe 5% code not created" otherwise), and "Allow promotion codes" switched on for the Annual, 5 Years and Lifetime payment links (not the Investment link).
  - Done by the owner 21 Nov 2026: the site key is the restricted key "STRIPE_SECRET_KEY" (rk_live). It now has Coupons + Promotion Codes = Write, Subscriptions = Read, Checkout Sessions = Read. "Allow promotion codes" is on for Annual, 5 Years and Lifetime. If a new Stripe call is added, add its permission to that restricted key.
  - Test: .github/tests/affiliate.js.


## Staff console redesign and FTM Finance (25 Nov 2026)
- Console: navy header, grouped left menu on laptop (Overview, People, Communication, Company, System), scrolling chips on phones; long cards fold into drop-downs (foldCards/fold in index.html); affiliates are compact rows with search and 25 at a time.
- Finance (owners only): api/_lib/finance.js, staff ops fin_get / fin_save, file staff/finance.json. Sections Subscriptions, Advertising, Salaries, Other; priority Mandatory / Important / Optional; amount, currency, cycle, renewal date, status. Unknown amounts stay empty until the owner adds them (never guessed). Totals per month/year in EUR via /api/v1/fx.
- 25 Nov later (owner): staff menu back on top (tabs at 1350px and wider; a Menu button that opens the list below that), the navy 'Good to see you' header removed. Finance seed v2: every cost has now → when-we-grow range (amount, max) from the FTM budget PDF (FTM FINANCE session), the owner (Contabo about 33) and official price pages; tiles show Mandatory per month, Everything per month, Per year, Planned on top.
- 25 Nov (owner, after talking with staff): staff console Jobs section (all staff roles): what to do by position (Anyone on the team, Social media and community, Customer support, Growth and partners, Website and quality), each job daily/weekly with links to our pages and the Trustpilot review link; honesty rules (no fake reviews, no rewards for reviews, no bought followers, no profit promises). Content is the JOBS array in index.html.

## The permanent record (owner 14 December 2026)
`api/_lib/record.js` is FTM's one append-only stream: `records/<YYYY-MM-DD>.json` in the private community bucket,
`{day, items:[...]}`, never trimmed (cap 20,000 a day), never deleted. `add(admin, ev|[ev])` files each entry on the
day it happened and never throws, so a record that cannot be written never stops what the person was doing.
`range(admin, from, to)` reads the day files; `summary(items)` counts per day, per hour, per kind and how many
different visitors; `first(admin)` lists the bucket for the earliest day, which is what "All time" uses.

Who writes to it:
- staff: `logIt` in api/v1/staff.js (every console action), and `changed(...)` for board seats, shareholders and what
  FTM pays for, which store `was` and `now` as readable lines.
- members: login and a new device (api/v1/login-alert.js), connecting a trading account (api/v1/customer/accounts.js),
  a prop order or request (api/v1/customer/prop-order.js), becoming a customer (api/v1/customer/welcome.js).
- visits: `POST /api/v1/track`, sent once per page by the beacon at the end of live.js on `pagehide`,
  `visibilitychange` and a 90 s backstop. The server adds the country (`x-vercel-ip-country`) and the kind of device,
  drops robots, and files it under `Rec.visitorKey(ip, ua, day)` - a salted daily hash. Nothing identifying is stored,
  and the site sets nothing in the browser for it.

Reading it: `POST /api/v1/staff {op:'rec', from, to, kind, q}` (any staff login; `from:'all'` means from the first day
there is a record). The console's Activity tab draws the four hero tiles, a bar per day, a bar per hour of the day,
who did the most, and the list, with a kind drop-down and a search.

Known limit: a day file is read, appended to and written back, so two writes in the same instant can lose one entry.
At FTM's traffic this has not happened; if visits grow, split the file per hour before anything else.

## Filters on every statistic (owner 14 December 2026)
The trust engine's sections used to carry one drop-down (risk profile). Each one now carries up to three, on its title
line, right of the eyebrow, inside a `.sec-fil` bar: **Account size**, **Period**, **Risk profile** (profile stays
last/rightmost so the older geometry test still holds). Trades carries size + profile only, Any 12 months profile only.

How it works in performance.html:
- `SECZ[market][section]` holds a section's account-size override, `SECP[market][section]` its period; `SEC` still holds
  the profile. `DSZ(m)` is that market's size table (GS, BS, SJ, SU, SX, SHK, SA), `curZ(m)` the block's own size.
- `secP(s)` is the profile object for a section (its size + its profile); `clip(p, key)` returns a copy cut to the
  period; `secD(s)` is the two together, and `draw()` feeds each render function from it.
- `clip` filters `monthly`, `weekly`, `weekly_bal`, recomputes `weekly_dd` and `bdd` from the balances inside the
  period, sets `start`/`final`/`yrs`, and keeps `episodes` whose peak is in range. A year that is whole inside the
  period keeps its stored `yearly` figure (gold's stored year and its chained months differ: 22.56 vs 19.58 for 2024,
  so chaining would have made the number change when you picked that year); partial years are chained.
- `cagr(p)` now divides by `p.yrs||YEARS`, so a period's "average a year" is its own length.
- The month a person opens from the heat map follows the Month by month section's size and profile, not the block's.
Tests: .github/tests/perf-filters.js, .github/tests/perf-section-profile.js.

## Nothing goes out of date (owner 14 December 2026)
- `live.js` (on index, performance, terms, privacy): fills `[data-now="year"]` and rewrites `© <year>` in every footer to the current year, through a MutationObserver so it survives a language change. The old copyYear snippet in ftm-app.js is gone; one mechanism, one place.
- `legal-i18n.js` now normalises `© <year>` to `© {year}` on both sides of the dictionary lookup (and the dictionary is keyed by `norm()`), so a footer whose year has already moved still finds its translation.
- `.github/tests/dates-live.js`: the backtest ranges typed on the pages are compared with the month files in `data/trades/` (per market), the four pages load `live.js`, and with the browser clock set to 1 January of next year every footer already shows that year, English and German.

## FTM Finance split from FTM Services (owner 14 December 2026)
- The owner: the costs page is the *services* data; Finance must be "the board view of our finance... the income, the revenue... the amount that went into savings for that month", with a period you can change, like the trading dashboards.
- Two tabs now. **Services** = the old page (every cost, folds, add/change, "Paid in this period"). **Finance** = the board view, and only people with the `finance` right see the tab at all.
- The split of every euro lives in ONE place, `api/_lib/finance.js` `SPLIT` (and `splitOf()`, which throws if the shares stop making 100): savings 50, running FTM 30, principal shareholders 10, public shareholders 5, reserve 4, donations 1.
- Where the money comes from: staff op `fin_rev` (api/v1/staff.js) reads every Stripe checkout session and every USDT payment of the last three years, caches them in `staff/fin-rev.json` for ten minutes ("Read the payments again" forces a fresh read) and returns money only, no names. The console converts each payment to EUR with /api/v1/fx.
- The page: Money in / Running FTM / Left over / Since the first payment; "Every euro, divided" with the period drop-down (`sfinb`), the split ring, one row per share with its amount, and the all-time line; "Running FTM: what the rule allows" (30% of the period's revenue against what the costs actually cost in those days); money in month by month; the payments of the period. Everything has `data-tip` details on hover.
- Nothing is typed in, so no period can go stale: change the period and every figure is recomputed from the payments and the costs.
- Tests: `.github/tests/staff-area.js` (the split makes 100, the board view renders, Services keeps the cost list), `.github/tests/staff-finance-dates.js` (automatic start dates).

## 30 Nov 2026: posted results re-check themselves; results held until 1 Dec
- Cause: the 18:00 FTM news card for Sun 29 Nov was posted before the engine's statement reader caught up (it stopped at the last-quote clock of a forex-only broker at the weekend; FTM ENGINE fixed it live, Snapshot 1.1). It showed 1 trade +0.36% instead of 2 trades -0.20%.
- Fix: api/_lib/results.js recheck() rebuilds every FTM news day/week/month card posted in the last 5 days from the engine and corrects it in place (card.fixed, card.was); a re-read with fewer trades is never applied. Runs from news-cron (first hop) and letter-cron (every morning). Test: .github/tests/news-results.js.
- Owner 30 Nov: "don't post any results again till Dec. 1". results.js HOLD = [{until:'2026-12-01', showMonthAt:'2026-12-01T17:00:00Z'}]: result cards dated before 1 Dec are stored with post.hold (true = never shown; the November month card shows from 1 Dec 18:00 Berlin). Customers' own result emails still go out (owner chose "hold the post only"). community.js held() keeps held posts out of every feed, count, share link and trend. Remove the HOLD entry after 1 Dec.

## Monthly statement PDF attached to the email (1 Dec 2026)
- Owner: customers could not download the statement from the email (the button opens the website). From the December statement on, the monthly statement email (api/_lib/results.js mail(), month-YYYY-MM, own accounts only) carries the statement PDF.
- api/_lib/statementPdf.js builds the same statement as the client area's "Download statement (PDF)" (same rows from engine deals/flows/adj, running balance from the engine balance, ftm-calc seg return) and renders it with headless Chromium (@sparticuz/chromium + puppeteer-core); bottom navy band with the motto on every page.
- Fonts: api/_fonts (Noto, OFL) for every script of the 50 languages; bundled with api/v1/news-cron.js via vercel.json includeFiles. If the PDF fails, the email still goes out without it (no "attached" line).
- mail.js sendMail takes attachments (Resend, SMTP, Brevo). Test: .github/tests/news-results.js (Playwright's Chromium stands in for @sparticuz/chromium).

## Period drop-down on every client-area box (owner 1 Dec 2026)
- ftm-calc.js M.range(a,b): the trade statistics of any period from the same history as the all-time figures (count, wins, win rate, profit factor, streaks, markets, % and money via seg, drawdown measured at closes like the engine). Test: .github/tests/period-range.js (all time = all-time figures exactly).
- index.html F.pdRange / F.pdGet / F.pdFill / F.pdChanged: <select class="pd-sel" data-pd="<box>" [data-def="year"]>, options all, today, this week, last week, this month, last month, this year, last year; remembered per box on the device (localStorage ftm-pd-<box>). "All time" keeps the engine figures; other periods use range().
- Boxes: dashboard Profit (default this year), Max drawdown, Win rate, By market, Trade count, Best win streak, Risk level; Performance By market, weekly boxes, trade results, time in trade, best/worst periods, Trade statistics; Calendar trades by hour; Sessions (both boxes share one period). Year/month tables and the calendar already show every period. Test: .github/tests/period-boxes.js (laptop, phone, small phone).

## 00f. The autopilot batch and the brand tag (9 December 2026, evening batch)

Two things were fixed in the 4-17 December autopilot batch.

**The 10 December 20:30 TikTok clip had a tick at the end of the signature.** audiocheck.py
reported "click at 15.290 s". Measured at 48 kHz: a 0.12 single-sample step with smooth sound on
both sides, and the voice fell from rms 0.30 (peak 0.86) to the music floor inside one 10 ms
frame. A spoken word decays over 50-150 ms, so the last word was cut, not finished. Rebuilt from
the same spec file, so the words, figures, cover and vote are unchanged: audiocheck clean,
COVER OK, -11.0 LUFS, true peak -1.23 dB, sig.wav 3.868 s (9 Dec: 3.866 s).

Two measurement traps worth remembering. ffmpeg's `-ac 1` downmix sums the two channels and can
read above 1.0 on a file that does not clip: astats on the real file said max level 0.868. And
audiocheck loads at 48 kHz, so a 16 kHz extraction hides the single-sample steps it reports.

**Two different "the figures are not live" states, do not merge them.** `F._noLive` (ftm-app.js, `liveBar`) means the
engine did not answer: everything is dashed and the reconnecting bar shows. `F._feedDown` (`feedBar`) means the engine
answered but its price feed is silent, which is what happened on 10 Dec between the reboot and 12:37 Berlin: balance and
closed trades are exact and must NOT be dashed, only the figures that move with the market. The verdict is in
`api/_lib/feed.js` and nowhere else; `api/v1/status.js` requires it and `/api/v1/health` serves it as `feed_state`.
Both fail open: a check that cannot be made claims nothing, so a blocked request never invents an outage. Test:
`.github/tests/feed-down.js`.

**Hover lifts are for devices that have hover.** `.btn:hover{transform:translateY(-2px)}` and the five other hover
lifts (`.app-tile`, `.dx-card`, `.lb-card.lb-click`, `.tp-btn`, `.pp-t`, and `.calc-cta a` on performance.html) now sit
inside `@media (hover:hover)`. On a touch screen a hover lift is a trap: the pointer rests on the button, the button
lifts 2 px out from under it, un-hovers, drops back under it and hovers again - for ever. On 10 Dec it turned CI red
(`signup-e2e` timed out for 30 s on "element is not stable" clicking `#suResend`, after the pane's new phone spacing put
the submit button's centre exactly on the resend button's edge), and a real person sees the same flicker. Laptops keep
the lift; a touch device gets none. Guarded by `.github/tests/signup-proof.js` (the Create button must not move when the
pointer rests on it).

**The sign-up window is width-driven, not text-driven: shortening the title changed the proof card.** `.auth-split
.auth-form` is a one-column grid, so the auto column takes the widest child's max-content. On a 360 px phone the German
title "Erstellen Sie ein kostenloses Konto" was 266 px wide, 14 px wider than the 252 px content box, and the whole
column (the dark proof card included) overflowed the pane's padding. Replacing it with the shorter "Create your account"
removed the overflow, the card snapped back to 252 px, the caption beside the gold figure lost 14 px and wrapped one line
further, and the Create button fell 2 px below the first screen of a 360x640 phone - which is what `signup-proof` caught.
The fix is structural, in the `max-width:520px` block of index.html: the gold figure and its caption stack (the caption
gets the full card width instead of 94 px), the grid gap and pane padding are tighter, and `.auth-sub` /
`.auth-agree-note` are a step smaller. Those last two need the `.auth-split .auth-form` prefix: their base rules sit
further down the stylesheet, so a bare class selector in an earlier media query loses on source order. Worst language of
the 49 (Telugu) now ends 30 px above the fold. If you touch this pane, re-measure every language at 360x640, not just
English and German.

**The Community is open to members without a plan (owner, 10 Dec 2026: "anybody who has a free account can be able
to access the community as well").** The engine was already built for it: in `api/v1/community.js` only `post`,
`comment` and `send` (direct messages) ask `isPaid`; feed, members, profile, follow, like, vote, bookmark and
notifications never did. What blocked it was one CSS line in index.html (`#appView.free .app-view[data-view="community"]
.app-main>*:not(.soc-lock){display:none}`) plus the two `.soc-lock` cards and `window.FTM.isFreeView()`, which also made
leaderboard names unclickable. All of that is gone, and the `find` action (open a member by nickname) no longer asks
`isPaid` either, because it only looks a visible member up. For a member without a plan the composer is replaced by one
line and a "See the plans" button (`.fd-compose.ro`), and the comment box is hidden (`.fd-list.ro .fd-cform`), so nobody
meets a form the engine will refuse. Posting, commenting and messaging are still subscriber-only on the engine; opening
them is a product decision for the owner, not a code change here. Test: .github/tests/free-board.js (both account kinds,
laptop and phone). chat.js line 17 had promised this access since long before: the site now does what it said.

**Emails greet the person by name (owner, 10 Dec 2026: "it would be nicer if you say, hello gospel").** One resolver,
`api/_lib/person.js`: the name on the Supabase account (full_name / name / first+last / greet_name), else the Know Your
Customer name from the engine (`/api/v1/customer/kyc-profile`), else the name inside the email address, and `''` when
none of those is safe. A name found on the engine or in the address is written back to `user_metadata.greet_name`, and
`greet_checked` stops the engine being asked more than once a month per person, so the weekly mail-out does not fan out
engine calls. The address is only read when it really looks like a name: letters only, 3-12 characters (14 with a dot or
underscore), not a word like info/trading/support, so "famouzthefirst@" and "jd@" stay nameless rather than produce a
wrong greeting. `Person.first()` is the only first-name function left (passwordEmail, letter, journeyMail, birthdays): it
tidies case ("GOSPEL OKEKE" -> "Gospel"), keeps double names ("Jean-Luc") and leaves other alphabets untouched. Wired
into notices, results, letter, journey, birthdays, renewals (which had no greeting at all before) and the staff console.
Test: .github/tests/greet-name.js.

**A single mask layer must never keep an intersecting composite (11 Dec 2026, the owner's blank homepage).** `.hero-photo` and `.hero-bg::after` set two mask layers plus `-webkit-mask-composite:source-in` / `mask-composite:intersect` at the top level. Every phone rule (max-width:820px) replaces `mask-image` with ONE layer and used to leave the composite alone. A single layer composited with `source-in` is intersected with nothing, so WebKit paints nothing: on an iPhone the hero photo and the background photo were simply absent and the first screen looked empty. Chromium treats the bottom layer as `source-over` and showed everything, which is why no test and no screenshot here ever caught it. There is now a reset (`-webkit-mask-composite:source-over;mask-composite:add` under 820px) and `.github/tests/hero-paint.js` fails on ANY element, on either public page, whose computed mask has one layer and an intersecting composite. The same test forbids text painted only by a gradient (`color:transparent` + `background-clip:text`): the homepage and trust engine headlines used it, so a paint that fails left no words. Keep both rules in mind when adding masks or gradient text.

**An expired email link no longer lands on a silent homepage (11 Dec 2026).** Supabase sends a dead link back to the
`redirect_to` URL with `#error=access_denied&error_code=otp_expired`, and until now ftm-app.js only answered that when the
URL also carried `?setpw=1` (the sign-up and reminder links). The one-tap button in every login email comes back to
`/?login=1` and the reset link came back to a bare `/`, so an expired or already-used one showed nothing at all: no window,
no message, no fresh email. The guard is now the error alone, and the message branches: `setpw` keeps its old text (we have
emailed you a new one), everything else gets "This link has expired or was already used. Enter your email below and tap
Continue..." with the password row hidden, so Continue on an empty password sends a 6-digit code (that is what the live
submit handler already does). `sendLoginEmail` and `sendResetEmail` now put `&e=<address>` on their redirect, as the
sign-up link always did, so the field fills itself; links already sitting in people's inboxes carry no address and simply
open the window empty. Only the setpw branch auto-sends a new email - the others wait for the tap, so a forwarded URL
cannot make us email a stranger. Test: .github/tests/expired-link.js.

**The daily stories need `audiocheck.py <file> --music`.** They are music plus the signature clip
and carry no other speech, so Jon's one line in the signature raises the voice threshold and a
quiet bar of the music bed before it is reported as a "pause" nobody hears. On 10 December that
false positive cost a rebuild and a trim attempt on two clean stories before the flag was used;
the trim produced a real click, because the music runs continuously and there is no silence to cut.
Any clip whose only speech is the signature gets --music; a video with its own voice lines never does.

**No post in the batch carried #FTMWealthNation.** The captions in social/plan/auto/posts.json
were written on 3 and 8 December, before the 8 December order that every post on every network
ends with the brand tag, last. 140 captions in that file and all 88 posts still scheduled in
Metricool for 10-17 December were corrected, per platform: Instagram 5 tags with the brand last
(#FTMMachine dropped to stay inside 5), TikTok lower case in place of #ftmmachine, YouTube 3 plus
#shorts, LinkedIn 3 professional, Facebook the brand alone.

Still open from this: the batch repeats the same tag block on consecutive days, which the
8 December order also forbids ("no tag block is repeated two days running"). The tags now differ
only by platform, not by day.

**A control must read the real state, not the flag (11 Dec 2026, the speaker button).** Stopping the site music faded it out over about a second while the button already showed muted, and the toggle asked `on` instead of "is the element still playing". People tapped again and started it. Anything that turns something off must take effect at once and stay off when tapped twice.

## The first screen does not wait for the whole stylesheet (15 December 2026)

index.html holds about 436 KB of CSS. It all sat in one `<style>` in `<head>`, so the browser had to pull
and parse every byte of it before it even reached the hero markup, which began at byte 460,000 of the
stream. On a cheap phone (4x CPU throttle, ~700 kbps) that measured: first paint 5,872 ms, hero headline
styled 6,165 ms, largest paint 6,528 ms.

The page now carries the sheet twice:

- `<style id="first-screen">` in `<head>`: the 529 rules (63 KB) the first screen needs.
- `<style id="all-styles">` immediately before `<div class="m-cta-bar">`, i.e. straight after the hero:
  the COMPLETE sheet, every rule, original order, 436 KB.

Why twice and not "the rest"? A first attempt put only the leftover rules in the second sheet. That
reorders rules across the two blocks, and the cascade noticed: `@supports(...){.inv-keys{row-gap:18px}}`
stayed in the head while `.inv-keys-line{gap:0}` moved after it, so the gap flipped from 18px to 0 and the
Investment section lost 18 px of height. Repeating the whole sheet last removes the hazard by construction:
every rule in the head also exists later, at the same specificity but a later position, so the later copy
always wins and the finished page is identical. The cost is ~63 KB of repeated text, which gzip squeezes to
almost nothing because it is a literal repeat.

After: first paint 1,648 ms, hero headline styled 1,981 ms, largest paint 2,324 ms.

How it was proved identical: every element of the page compared between the old and new file, 34 computed
properties plus its rect, at 360, 390, 768, 1366 and 1920, with animations frozen and reduced motion on.
Zero differences except the two clock hands of the 24/7 dial, which are set to the real time and differ
between any two loads (that is the noise floor - a control run of the old file against itself shows the
same two).

To change the CSS: edit `all-styles`, never `first-screen`, then rebuild

    python3 -m http.server 8766 --bind 127.0.0.1 &
    node .github/tools/firstscreen.js http://127.0.0.1:8766

The tool asks a real browser, at seven widths and in both text directions, which rules match anything on
the first screen (including the nav, the language menu, the mobile menu, the chooser and the auth overlay,
which open straight from it), and keeps `@font-face`, `@keyframes`, `@supports` and every `html`/`body`/
`:root`/`*` rule whatever happens. It is idempotent: run on an already-split file it rebuilds from
`all-styles`.

`.github/tests/first-paint.js` loads the page with `all-styles` stripped out and fails if the first screen
renders any differently, so the two sheets cannot drift apart.

performance.html was checked and left alone: 178 KB in total with 43 KB of head CSS, first paint already
under a second.

## Every language fits the phone (15 December 2026)

Walking all 50 languages at 360 px found 15 broken where English was fine, all at points a person taps.

- `.btn` was `white-space:nowrap`, so a long label (Greek, Hungarian, Malayalam, Burmese, Sinhala, Telugu, Zulu)
  grew the pill past its card. Under 860 px buttons now wrap (`white-space:normal`, `overflow-wrap:break-word`,
  `hyphens:auto`, `max-width:100%`); the top bar keeps its own `nowrap`.
- The top bar could not shrink (`.nav-right{flex:none}`), so a longer "Log in" (Arabic, Czech, Spanish, Malay,
  Romanian) pushed the menu button off the screen. Under 520 px the bar shrinks: smaller logo, tighter language
  pill, and the log in button may ellipsize as a last resort. Spanish and Arabic now use the short word every
  bank uses - "Entrar", "دخول" - so no language reaches that last resort.
- `.lcx-seg` used `1fr 1fr 1fr`, whose auto minimum is the longest word, so in Russian, German and Greek a
  profile name was cut off AND the gold mark (sized at exactly one third) sat under the wrong name. Now
  `repeat(3,minmax(0,1fr))` with a fluid font.
- The gold mark moved with `left` + `translateX`, which does not flip: in Arabic, Farsi, Hebrew and Urdu it
  marked the opposite profile. Now `inset-inline-start` with an RTL transform.

Test: `.github/tests/fits-every-language.js` (10 languages at 360, 3 at 390). The tool that found it is
`/tmp` only; to repeat the sweep, walk every `i18n/<code>.json` at 360 px and look for anything tappable whose
box leaves the screen or its nearest clipping parent.

## 00j. What the owner left while the session was away (16-17 December 2026)

Six instructions arrived in one stretch. They are tasks #41 to #46 and this is the record of them, in his
own sense, so nothing is lost if a session restarts again.

1. **Create your account must lead into the client area, not to money.** The flow changes, every design
   stays. Create your account / Activate auto trading / the investment chooser take the visitor to a log in
   with email and password, and when there is no account yet they create one there; then they land inside
   the client area on exactly what they clicked (the FTM MACHINE dashboard, the free account view, or their
   existing auto-trading account). Only an express "Activate FTM MACHINE" may still go to the plan chooser.
   Log in and Create your account belong at the TOP of the page, not far below, and a Get started button
   goes in the menu bar, above all on the phone. His reason: "if they can't pay, they will just leave it and
   they may never visit again" - we must hold their email from the first visit.
2. **FTM Prop shows the customer their own name and nothing else.** No broker, no broker account id, no
   trace anywhere that the account is traded for them, because prop firms forbid copy trading. Every prop
   view, statement, email and popup. And FTM Prop must be the best on the market in design and technology.
3. **The plan popup.** Pay with USDT and Pay with Bitcoin go directly under Continue; the reassurance lines
   (money stays in your own broker account, pause any time, 0% of your profit, Stripe, card/Apple Pay/Google
   Pay) move below them. A payment button must never be hidden behind text.
4. **Writing and layout, phone first, everywhere.** No single word wrapping alone to the next line, no row
   of three statistics with an empty fourth place, big figures shortened (1.5M, 320K) rather than stretching
   a card. "Precision, excellence, standard, quality, summary of things, designs that are in plumb."
5. **FTM Community gets an Ads tab.** Every ad video we make is posted there and anyone - staff, affiliates,
   any member - can download it for their own marketing.
6. **FTM staff keeps employment records.** He and the COO could not find who is employed or how long each
   contract runs. The console needs people records (role, start, contract length and end, status, pay,
   documents) on top of the permanent record in `api/_lib/record.js`. He is having the information compiled
   and will send it.

And, on Sub-Earn: "finish it, make it very powerful... statistics, how many stars they earn, everything with
FTM designs, well proportioned, precisioned, with excellence and standard, and highly automated."

### How the Sub-Earn star counts itself (index.html, 16 December 2026)

`wire(v, away)` in the Earn daily player: on FTM Community the video is ours, so the player's `ended` event
records the watch. On any other channel `Watch on <channel>` opens FTM's own post there, `PL.left` notes the
moment, and `backFromPost()` (on `visibilitychange` and `focus`) measures how long the member was away. The
bar is the same on both sides: `dur > 0 ? max(4, dur - 2) : minWatch`, in the page and in
api/v1/customer/earn-daily.js, so a short video asks for a short visit and a long one for a long visit.
Nobody is ever asked to tick a box, and no developer comment goes in index.html (that rule again).

## 00k. What was built for 00j (17 December 2026)

Every point of 00j is in the code now. Where a rule had to live somewhere a reader cannot see it (no
developer comments in index.html, performance.html, terms.html, privacy.html, ftm-app.js, ftm-staff.js,
ftm-dash.js), it is written here instead.

**1. The way in leads into the client area (#41).** `intoArea(k)` in ftm-app.js is the single door. The
"How would you like to join?" cards call it: when nobody is signed in it writes `sessionStorage.ftm_open`
(`auto` or `invest`) and clicks the log-in button; when somebody is signed in it opens the client area and
shows that view. After a log in, `enter()` reads `ftm_open` and lands the member on what they chose, or on
their first product. Become an affiliate still opens the affiliate form. The express buttons on the page
itself (`.js-activate` in the sections and the sticky bar, `.js-invest` in the Investment section) still go
straight to payment, which is what the owner kept. The phone top bar has its own gold `Open account`
(`.nav-mini`, hidden above 640px); the two hide rules for `.js-start` carry `:not(.nav-mini)`, and the whole
phone-bar block sits at the END of `all-styles` because later rules there set `.lang-wrap{display:block}`.
Test: .github/tests/get-started-buy.js.

**2. FTM prop is the member's own account (#42).** `holder()` in the prop view builds the name from the
session (or from the email when no name is set) and nothing else: no provider, no server, no account
number, in the setting-up card, the running card and the proof card. `api/_lib/services.js` calls the
provider "Funded account provider"; the real provider and the account number stay in the private staff
document only.

**3. The plan popup (#43).** `.pp-pays` (USDT and Bitcoin) now sits directly after Continue in index.html;
the reassurance lines follow underneath.

**4. Phone precision (#44).** The orphan and overflow sweep is repeatable:
`/tmp/.../lineaudit.js` (homepage) and `cliaudit.js` (client area) in the scratchpad, or the same scan by
hand: a word split across lines, a last line holding one word, `scrollWidth > clientWidth`. What was fixed:
`.cta h2` `min(10vw,44px)` on phones (at 44px it broke into three lines with "worldwide" alone),
`.hw .hw-title .section-title` `min(6.9vw,46px)` (one line on every phone), the mock client-area header
wraps so its caption has the full width, the support bubble takes the full width, the portfolio row became
a grid (`"d n v" / "d s s"`) with each pill `white-space:nowrap` AND a space before it so a pill can still
start a new line, `.bill-list` rows wrap the value under a long label, `(You)` drops below the name on a
phone, `.why-list` and `.pr-figs` give a lone last card the full row, and the prop proof card got a fourth
real figure ("Years in profit 5 / 5") so the row is balanced. Big figures already shorten themselves to
1.5M / 320K: `fitNums()` in index.html shrinks first, then switches to the short form and keeps the exact
figure in the tap-to-zoom pop-up.

**5. The Ads tab (#45).** `social/tools/adslist.py` writes `data/ads.json` from the post plans and
`social/posts/v2`, so the tab never goes stale; run it after every evening batch. The tab itself is the
last script block in index.html: it only plays and offers files that match `/social/...mp4|webm`. Test:
.github/tests/community-ads.js.

**6. Employment records (#46).** `team_job` in api/v1/staff.js keeps job, kind of contract, start, length in
months, end date (`StaffLib.jobEnds`, the day before the same date N months later), status and a note on the
person's own row in the private staff document. Only finance or team rights may read or write it, every
change goes to the permanent record as `staff_job` with `was` and `now`, and the console shows it under
Employment. The owner is sending the compiled list of who is employed and for how long; it is typed into the
console, never into the repository. Test: .github/tests/staff-jobs.js.

**Open trades (#40).** `openCheck` in ftm-app.js no longer hides the list when the engine's counter and its
trade list disagree: it re-reads `/accounts`, then the positions up to twice more, and the list always wins
and stays on screen. The disagreement is reported once as the `positions_stale` client log so FTM ENGINE can
see it. Test: .github/tests/open-positions-match.js.

**FTM prop in the trust engine (#36).** performance.html `#prop-a` now carries "Year by year, funded" (the
three profiles side by side) and "Month by month, funded" with a Risk profile switch. The monthly figures
are the backtest's own, in a `<script type="application/json">` block, and the Year column uses the stored
year figure, never the chained months, so the two tables can never disagree.

## 00l. The three older points finished (17 December 2026)

These were the last items from the owner's earlier lists that were still open. They are in the code now,
with their own CI tests. No developer comment can live in index.html, ftm-app.js or ftm-staff.js, so the
reasoning sits here.

**1. The staff Sign-ups card is a real growth chart (#18).** The old card was a row of bars of new sign-ups
and nothing else. `growCard()`, `growLine()` and `growBars()` in ftm-staff.js replace it with the Growth
card: a gold line of EVERY FTM login there has ever been, climbing day by day, with the new members of the
day, week or month as bars underneath.

- The line is a running total: the members who joined before the first bucket start it (`before`), then
  `run += b.signups` for every bucket. A running total can only climb, so the card can never show a fall
  that did not happen.
- Four figures stand over it, in four equal columns (`.stf-t4`, two by two on a phone): members now, new in
  this period, the growth on the members who were already there, and the change against the period before,
  which is exactly as long as the period shown (`pStart = t0 - span`). Where there is nothing to compare
  against it prints a dash, never an invented percentage.
- The card has its own two drop-downs on its title line: WHO (everyone, paying, no subscription yet,
  investors, with an account) and the period. The Who choice is held in `GRO` and redrawn by the one
  `change` listener on the staff view; the period keeps the shared `ssig` box.
- A long period is drawn by week (over 62 days) or by month (over 420), so it is never 400 unreadable days.
- Every point and every bar carries `data-tip`, so hovering or tapping says the date, the total and how many
  joined. The SVG works with the shared tooltip because that tooltip uses `closest('[data-tip]')`, which
  SVG elements answer too.
- Test: `.github/tests/staff-growth.js`.

**2. The shares list says what each shareholder does and what the money means for them (#20).** `board_get`
in api/v1/staff.js now hangs two things on every holder row:

- `roles`: read from the board seats (by email, else by name), then the staff team (`StaffLib.team`), then
  the owner list, then the free-text Role field, then their group. Nothing is typed twice: a seat changed on
  the Board tab changes the shares list as well.
- `pot`: `{ groupPct, slicePct, groupName }` straight from `board.groupPctOf` and `board.sliceOf` — the same
  two functions the member's own shareholder page uses, so the console and the person can never disagree.
  The answer also carries `money` (what FTM has taken in, per currency, from the real payments, plus the
  board's split), so the console works out their part on every read instead of storing a figure.
- ftm-staff.js shows the roles as chips on the row (`shRoles`) and, when the row is opened, "Does for FTM"
  and "Their part of the money": their euro part of everything FTM has taken in, the rule behind it, what
  FTM has already paid them, and what is still theirs. When the payments cannot be read it says so rather
  than guess.
- Test: `.github/tests/shares-roles.js`.

**3. The security block (#19).** Known devices and the "was this you?" email already existed. What was
missing was the confirmation of a new device and a second check at the dangerous moment. Both now live in
ONE place, `api/_lib/step2.js`:

- `guard(admin, user, { act, dev, code, what })` is the only gate. With no code it emails a six-digit code
  and answers `CODE_SENT`; the website asks for the digits and sends the same request again with `code`.
  Right code -> through, and the device it came from is marked confirmed. Wrong -> `CODE_WRONG` with the
  tries left; five wrong tries kill the code (`CODE_DEAD`). After a success the same action does not ask
  again for five minutes (`KEEPS`), so a form that saves twice does not ask twice.
- Every code answer is **403, never 401**. ftm-app.js's `call()` fetches a fresh token on a 401 and repeats
  the request, which would have emailed a second code for every attempt.
- Only a hash of the code is stored (`HMAC(service key, uid.act.code)`), next to the known devices in the
  login's own `app_metadata`. So a code read out of the database is useless, and a code for one action can
  never open another one or another person's.
- A second request for the same change within a minute reuses the code already on its way, and no account
  gets more than `MAX_A_DAY` codes.
- What always asks: the wallet money is paid to, the affiliate payout wallet, a withdrawal, disconnecting a
  trading account, and the staff actions in `STEP2_OPS` (who owns FTM, the board seats, who works for FTM,
  employment records, salary payments, what FTM pays for, what Earn daily pays, and writing to every member
  at once).
- The withdrawal asks BEFORE anything is sent: ftm-app.js now calls `withdraw_note` through the code flow
  first and only then asks the engine, so a code is never demanded after the money has already moved.
- Disconnecting an account carries `?device=&code=`; if FTM cannot reach the login store at that moment the
  action is let through, because our own outage must never lock a customer out of their own account.
- A new device is kept with `cf:false` and its own seven-day code. The new-device email now carries the
  code AND a one-tap "Yes, it was me" (`?yes=` link, the same signature as "This wasn't me"). Until it is
  confirmed the device can look at everything; it simply cannot do any of the things above without a code.
- The client area has one shared box: `FTM.codeAsk(err)` and `FTM.withCode(run)`. Every caller wraps its
  request in `withCode`, so the person sees the same window everywhere. The staff console has its own
  (`codeBox` in ftm-staff.js) because the console is staff-only and stays in English.
- Your devices now shows which devices are confirmed and lets the person confirm the one they are on.
- Tests: `.github/tests/step2-danger.js` (the lib's own behaviour, with a stubbed mailer and login store,
  plus every wiring point) and `.github/tests/confirm-code.js` (the box in a real browser at 1440, 390 and
  360: it fits, its two buttons are on one line, the cursor is in it, a phone gets the number pad and can
  fill the code from the email, a wrong code asks again, the right one confirms the device).

### 00l-1. Two decisions the tests forced out into the open (17 December 2026)

**The code is asked once for a round of console work, every time for money.** `api/_lib/step2.js` keeps a
`fam()` split: `wallet_set`, `payout`, `withdraw_note` and `account_disconnect` each hold their own five-minute
proof, so changing the wallet and then asking for a payout are two separate codes - that pair is the attack we
are guarding. Everything in the console (board, seats, team, employment, salary, finance, Earn daily, writing
to every member) shares one proof called `console`: the owner saving the board and then adding a team member
would otherwise be five emails in two minutes, and a check nobody can face is a check people route around.
The pending code is still tied to the exact action, so a code asked for one thing cannot be typed into another
before it is used. Counting who a letter would reach (`dry`) changes nothing and is not gated.

**A figure is never shrunk for a screen it was never on.** `fitNums()` in index.html shrinks a long figure
until it sits inside its box. It treated any box that clips as a box the figure must fit on screen - but the
sessions strip (`.sess-tick`) is 1,960 px of content inside a 730 px window with `overflow:hidden`, so every
item waiting its turn off to the right was judged to be spilling off the screen and was shrunk to the 8.5 px
floor. By the time a person saw it, the strip had moved it into view at that unreadable size. An ancestor now
counts as a scroller when it clips AND its content is genuinely wider than itself, the same as `auto` or
`scroll`. Caught by .github/tests/figures-fit.js on a tablet; it is a rule about every moving strip, not about
sessions.

### 00l-2. Three places on the phone that were not in plumb (17 December 2026)

The owner's rule from 17 December: *"In a place where there are 3 buttons, you find something else to make it
4 so that it's balanced."* A sweep at 390 px and 360 px looked for any row of controls that wraps and leaves
one item alone with empty space beside it. Three were real; the rest (the app bar, a market row, a review
card) are deliberate two-line blocks.

- **The trust engine's filters** (`.sec-fil`, five sections) wrapped 2 + 1, the risk profile hanging on its
  own with half a line empty. Under 760 px they are now a two-column grid and the LAST one spans both columns
  when the count is odd - so three filters read as two plus one full-width, one filter fills the line, and two
  sit side by side. It is written as `:last-child:nth-child(odd)`, so it stays right as sections gain or lose
  a filter.
- **The trust engine's footer** had five links wrapping 2 + 2 + 1. It is a two-column grid on a phone now, and
  a sixth real link - Create your account - makes three even rows and gives the page its call to action.
- **Download statement** sat short of the right edge under the period row. The button now fills its line and
  the period select fills the rest of the line above it, so both edges line up.

### 00l-3. FTM Technicals: the owner's own hands on the live site (17 December 2026)

Owner, 17 December: *"in the FTM staff section of the website another section … for FTM technicals. So in there we are
going to be able to fix anything we want to fix on the website. Make it possible that I can go personally and change
things, change wordings… For instance, I may want to change the music on the website."* And, the same evening, after the
9 December outage: *"what else has the strongest force or power to stop our business?"*

Staff console > System > **Technicals**, five cards:

1. **The words on the site.** He searches any of the 616 lines index.html shows, types new words, saves, and they are
   live. The override is keyed by the English the site was built with, so the i18n engine (ftm-app.js) resolves it in
   this order: English visitor → his words; any other language → the translation of his words if one exists, else the
   translation already in that language file. A visitor is therefore never shown English where their own language
   belongs. The guard that this depends on is the last `return null` in `lookup()`: returning his English there leaked
   the new line into German during the moment between `set('de')` and the dictionary arriving, which the test caught.
   New words must carry exactly the same HTML tags and `{}` slots (TAGS_DIFFER / SLOTS_DIFFER), or the sentence would
   break in 50 languages at once.
2. **The music.** Save the song to his phone, put a different one up (≤ 2.5 MB, stored at `site/music.mp3` in the
   private bucket, served by `/api/v1/site?music=<hash>`), set how loud it plays for everyone, or go back to the FTM
   song. sound.js asks `/api/v1/site` on every page, so it works on performance.html, terms.html and privacy.html too,
   which do not load the client area.
3. **The site right now** — the live watchdog, the same checks as Health.
4. **When something happens** — eight real troubles, what each looks like, and what he can do himself.
5. **What can stop FTM** — ten ways the company can be stopped that are not the server (a payment of ours failing, the
   domain, card payments cut off, the master account closed, a social ban, our mail marked as spam, one person holding
   every login, the engine's machine, a leaked key, a regulator), each with what stands between us and it; then every
   service marked `critical` in `api/_lib/services.js`, read from that list so this page can never fall behind it.

Everything lives in one document, `staff/site.json` (api/_lib/site.js). Only an owner may write it, it is a dangerous
moment (six-digit code), and every change is in the permanent record with the words that were there before.
Test: `.github/tests/technicals.js`.

### 00l-4. The music follows the day (17 December 2026)

Owner, the same evening: *"I really want it to be a real thing. Most websites do not have it… We will have the anthem of
every country… so let's say today is 17th, and there is a country that have 17th of December as their independence, or
one very great story in the country, or holiday, or religious thing… a song related to it, either the anthem or a song
related to that stuff, will be playing on the background of the website. If it's a day that we have so many powerful
things happening around the world… then the homepage can have song of one, the client area can have song of one."*

- **The calendar is generated, never typed.** `social/tools/daymusic.js` reads the public holidays of all 207 countries
  (npm `date-holidays`, names in English so Christmas/Noël/Navidad merge into one day of 176 countries) and each
  country's musical region (npm `world-countries`), and writes `data/daymusic.json`: for every day of 2026–2030, up to
  four things, ranked world day → national day → the country's other holidays, each with how many countries keep it.
  329 of the 365 days of 2026 carry something. Re-run it each year (`node social/tools/daymusic.js 2027 5`).
- **The pieces are ours.** `social/tools/daysong.py` renders 19 loops on the same calm pads as the FTM song
  (`social/tools/calmbed.py`): eleven for the musical regions of the world (af, arab, india, asia, latin, med, nordic,
  slav, euro, anglo, pacific) and eight for occasions (noel, easter, eid, diwali, lunar, newyear, peace, remember).
  Each is ~48 s, seamless, mastered to −24 LUFS like site.mp3, about 500 KB, in `sound/day/`.
  **No anthem recording and no borrowed melody**: a recording is always in copyright even when the anthem is not, and a
  melody written from memory would be both wrong and unlicensed. A real anthem can be added later as a piece of its
  own, one country at a time, where its music is demonstrably out of copyright — the model already allows it
  (a day's `s` is just a song id).
- **Per page.** `api/_lib/daymusic.js` `forPage()`: home takes the first thing about the day, the client area the
  second, Performance/Terms/Privacy the third; with one thing, every page carries it; with nothing, the FTM song.
  `/api/v1/site?page=home|app|other` answers, cached 5 minutes. The day edge is Berlin, like every other FTM edge.
- **sound.js owns the song now** (ftm-app.js only applies the words): it asks with its own page, and asks again when the
  visitor opens or leaves the client area, so the song changes with the room they are in.
- **The owner's switch** (Technicals > The music): follow the day, one piece always, only his own song, only the FTM
  song — `music_mode` in `api/v1/staff.js`, stored as `mode`/`pick` in `staff/site.json`. `pub()` returns the mode that
  is really playing, not the one stored, so "my own song" with no song put up falls back to the day, never to silence.
- Test: `.github/tests/day-music.js` (the calendar covers next year, every piece exists and is quiet, Christmas plays
  noel, a crowded day splits across the pages, a quiet day does not, and the browser really plays the day's file).
### 00l-5. The real anthems (17 December 2026)

The owner asked for real anthems as well ("Add real anthems too"). FTM plays four, and plays them itself:
God Save the King (traditional, 18th century), La Marseillaise (Rouget de Lisle, died 1836), The Star-Spangled
Banner (John Stafford Smith, died 1836) and Jana Gana Mana (Tagore, died 1941). Each is FTM's own calm reading
on the same pads as the other day pieces (`social/tools/daysong.py`, dict `A`, `sound/day/a-<CC>.mp3`), never a
recording: a recording is in copyright even where the anthem is not.

- `api/_lib/daymusic.js` `ANTHEMS` names each one and why its music is free, and `anthemOf()` prefers it on that
  country's OWN national day only. A national day a country keeps with its overseas territories (the 14th of
  July) carries every code in `cc`, and `NATDAY` says which of them the date belongs to.
- Nigeria's cannot be used: both the 1978 anthem (Benedict Odiase, died 2013) and the restored "Nigeria, We Hail
  Thee" are still in copyright, so Nigeria's day keeps the Africa piece. The same for Russia, Turkey, South Korea,
  Thailand, South Africa and Kenya. Add a country only when its COMPOSER's music is demonstrably out of copyright.
- The United Kingdom has no national day in the world calendar, so God Save the King never comes up by itself;
  the owner can still pick it in Technicals.
- Test: `.github/tests/day-music.js`.


## 00A5 Every Portfolio row opens the place it belongs to (18 December 2026)

Owner, 18 December: "When I click on shares, it should take me to the shares page also and show, okay, how much
shares. Every of those places should lead to the page if you click them to show you what you have in them."

Seven of the eight rows already opened the right place. FTM staff opened the trading metrics view, which says
nothing about anybody's pay. It now opens the staff console (it clicks `.nav-staff`, so the console also lands on
its own tab; `showView('staff')` is the fallback).

Only people who are on the FTM team have that console, so only their row is a button. For everyone else the row is
drawn as a flat `div.po-row.po-flat` instead: still there, still showing nothing, but it does not pretend to lead
anywhere. That keeps both rules at once — own-money.js's "every part of FTM is on the page, every time" and "a part
with nothing in it shows nothing, it is not hidden", and the 17 December rule that every label names what happens
when it is tapped. An earlier attempt hid the row for non-staff and own-money.js caught it; the row must stay.

The row's value stays 0 either way: pay already sent to you is not money in hand, so it never enters the total or
the donut.

## 00A6 The FTM name is never cut across two lines (18 December 2026)

Measured at 360 px on the live site: "FTM MACHINE" broke across two lines in five places, the price screen among
them ("One plan for every market FTM / MACHINE trades.").

How to bind a name safely: put a real non-breaking space (U+00A0, or `&nbsp;` in the markup) inside it. The runtime
`norm()` in ftm-app.js collapses `\s+`, which in JavaScript includes U+00A0, and `check_translations.py` does the
same, so the translation key is unchanged and no language file needs touching. The ONE exception is a block whose
whole innerHTML is the key: there the browser re-serialises U+00A0 as `&nbsp;` and the key really does change. A
blanket replacement over all 73 visible occurrences was tried and reverted for that reason - it created 3 new keys
and would have broken the 28 test files that match on the plain text.

Two places could not be bound and were rewritten instead:
- The price screen: "One plan. Every market, every risk profile." (new key, 49 languages).
- "How FTM MACHINE works" -> "Your account in three steps". Bound on one line it overflowed at 360 px; allowed to
  wrap it left "works" alone. Fitting it would have meant 24 px against 37 px for every other section title. The
  new words are the owner's own approved wording (CLAUDE.md 14 Dec) and `i18n/_keyed_english.json` `how.title` now
  points at them; every language already had the phrase.

Test: `.github/tests/phone-lines.js` fails if any FTM name is cut across two lines at 360 px or 390 px. It caught
both of the first attempts.

## 00A7 The 50,000 gate, and a founding member's real figures (18 December 2026)

**The gate.** Owner, 18 December: "FTM will start paying shareholders after we hit 50,000 euros. In income, not
revenue, in income... Also, staff salaries will also begin paying after we hit 50K revenue... all this should
determine when money unlocks for them to withdraw from portfolio."

ONE rule, `GATE` with `gateOf()` and `gates()` in `api/_lib/finance.js`:
- `dividends` waits on **income** - what came in, less what the same days cost to run.
- `salaries` waits on **revenue** - what came in.
- Both 50,000 EUR. A gate FTM cannot measure stays shut: money is never released on a figure nobody has.
- Everything a member earns for themselves - Subscribe and earn, FTM affiliates, FTM prop, their own trading
  account - rides no gate at all. An investment follows its own contract.

What reads it:
- `api/_lib/revenue.js` `totals(admin)` gives revenue, cost and income as ONE euro figure each, plus `exact`.
- `api/_lib/fx.js` (new) is the server's own exchange rates: the same two public sources as `/api/v1/fx`, an hour
  in memory and a copy in the private bucket (`staff/fx.json`). `eur(byCur, R)` returns `{amount, exact}`; a
  currency with no rate counts one for one and `exact` goes false, so a page can say the figure is still being
  converted rather than show a guess.
- `api/v1/customer/payout.js` is the truth about what may leave. `readyFor()` now builds `from` (free to take) and
  `held` (behind a gate) and returns the gates themselves. `sharesOwed()` counts EVERY group the member belongs to
  and every currency; `payOwed()` (new) is the salary, from the one shared formula in `api/_lib/staff.js`.
- The Portfolio's Withdrawable card lists only what is free, and `heldBlock()` names the held money with the rule
  and a progress bar. The shares popup carries the same sentence (`gateNote`). FTM staff > Finance shows it on the
  pay card (`bfGate`, from `payout_list`'s new `gates`).
- `/api/v1/customer/pay` and `/api/v1/shares` each carry their own gate, so no page has to work it out.

A trap worth remembering: `fitNums` in index.html shrinks any text holding a five-digit number, so a SENTENCE
with a figure in it ("...reaches 50,000.") gets treated as a figure. Mark such sentences `fz-skip`.

**The founding members.** Owner, same day, about a founding member's own page: the share of FTM, the value of it
and the amount put in all read as nothing, when the person had put real money into FTM in the early years. And
about a member who belongs to two groups: the page showed one share where two were owed, and nobody could see how
the figure had been arrived at.

- `Board.partsFor(holders, mine, split)` and `Board.revPctOf(parts)` are now the ONE formula: every group a member
  belongs to, their slice of each, and the share of revenue the whole lot comes to. `api/v1/shares.js`, the
  Portfolio and the payout API all read it, so a member who is both a founding member and a public shareholder is
  counted in both instead of one.
- `Board.pctOfFtm` gives a founding member a real share of FTM: their slice of the founding members' tenth of the
  public shares, so one who put in four fifths of the total holds 80% of that pot and 0.4% of FTM. YOUR SHARE and
  VALUE TODAY are real figures again, and the Invested tile falls back to what they put in in the early years
  (`lost`), with the small text "in the early years".
- The popup's hero names every group, and a line under the tiles says which slice they hold of each.

Tests: `.github/tests/portfolio.js` (both gates, and the withdrawable figure is only the parts free to take),
`.github/tests/shares-popup.js` (a real share of FTM, a real value today, the amount put in in the early years, a
member in two groups, and the sentence that says when dividends start), `.github/tests/own-money.js` (one figure, never two
amounts with a plus; a founding member's share is never 0%).

## 00A8 The figures agree, one page per account, and the phone stops lagging (18 December 2026)

**The owner's words.** "I really need the calculations and mathematical back end of everything working properly.
I do not want any mistakes"; "all these calculations should always correlate"; "every single detail about that
account should be able to be seen ... And I should be able to make the person anything I want"; "I'm still
experiencing some hiccup and lagging on the website, especially on the mobile."

**The founding-member arithmetic was already right.** The founding members hold a tenth of the public shares
(`board.groupPctOf('early')` = the public 5% × 10% = 0.5% of FTM) and divide it by what each of them put in. A
member with 4,000 of 5,000 holds 80% of that pot, which is 0.40% of FTM; the other, with 1,000, holds 0.10%, and
the two always add up to the whole pot. What was missing was the page saying so, which is why it looked wrong.
`earlyChain()` in index.html now writes the chain out in four lines, and `.github/tests/person-page.js` checks the
slices always sum to the pot.

**Why one figure read 121 and the other 130.56.** Both were the same dividend: euros on the FTM shares page and
the member's own account currency in the Portfolio. The shares popup now converts every figure into the member's
currency (`myCur`, `fromEur`, `myMoney`), so the two pages read the same number.

**Why the Portfolio said FTM shares 0.0% beside a dividend.** `shLeft = max(0, earned − paid out)`: the dividend
had already been paid out, so nothing was waiting, and share VALUE is deliberately left out of the Portfolio by
the 17 December rule ("a share of the company is not money in hand"). The row now says which of the three it is:
waiting, held until FTM grows, or fully paid out.

**One page per account.** `company360()` in `api/v1/staff.js` reads a person's shares, board seat, team row with
job and pay, Subscribe and earn, affiliate record, FTM prop and money taken out, each from the same file the
member's own page reads. `ftm-staff.js` draws them as cards every member of staff can read, and a "Make this
person" card only an owner is shown. The new op `person_shares` (owners only, behind the six-digit code, written
to the permanent record) holds ONE ROW PER GROUP, so saving a public shareholding never overwrites a founding
membership. Role, job and pay reuse `team_add`, `team_job` and `team_pay` from the same page.

**The lag, found by measuring.** On a 390 px phone at 4× CPU slowdown, opening the client area blocked for about
0.7 s and the page grew heavier the longer a visit ran. `drawCurve()` wired a NEW ResizeObserver, a NEW
two-second interval and ten more pointer listeners on every call, and it is called by every `F.render()`. The
whole home page - 224 animations and two looping videos - also kept running behind the client area. Fixed:
`svg._cvWired` wires the chart once; `queueDraw()` draws the dashboard's eight sections in steps; `fitNums()`
measures what is on screen first and queues the rest in 22 ms slices; the hero figure fits in one measurement
instead of sixteen; and `html.ftm-in-app` stops everything outside the client area, videos included. Test:
`.github/tests/app-speed.js`.

**Still for the owner** (social/plan/owner-todo.md): the Instagram bio link, confirming the founding members'
rows, and whether social visitors should see the homepage before the sign-up panel.

## 00A9 The phone pass after the account page (18 December 2026)

Four things the owner would have seen on his phone, found by taking a screenshot of every client-area
view at 390 px and looking at them rather than only running the tests:

- **Every statistics card's filters floated on the right of their own line**, leaving a hole under the
  title. On a phone they now take the whole line and line up with the title
  (`#appView .pd-row>.pd-ctl{flex:1 0 100%;margin-left:0;justify-content:flex-start}`).
- **The account figure in the dashboard hero was 28 px** in a band of 86 px. It is now
  `clamp(30px,9vw,38px)`, so the most important number on the screen reads like one.
- **The Portfolio hero repeated the page's own subtitle.** It now says what the Portfolio IS -
  "What FTM holds for you" - and the count beside it is named "Income sources", not "Income".
- **Subscribe and earn said its own title twice and its subtitle three times.** The hero now carries
  only "Two ways to earn." and the one line that explains Earn daily, so "Take my place" is on the
  first screen.

Both new strings are live in all 49 languages. The four CI failures that came out of the 18 December
batch were: eight block comments left in index.html and ftm-staff.js; `.lbl-slim` clipped at 320 px
(the label could shrink below its text, so the row now wraps instead); the animation pause reaching
every pop-up outside the client area and freezing its entry transform 14 px low (it is now scoped to
`#top`, the footer and the risk line, and `app-speed.js` checks no overlay is ever frozen); and the
menu test still expecting the old four-item Dashboard group.

## 00B0 What run-ci.sh was not running (18 December 2026)

GitHub turned the 18 December push red on 20 checks of `stats-fuzz.js` ("Month by month in %" still
showing money after the unit was switched), while `bash .github/tests/run-ci.sh` said 186 of 186 green.
Two things were wrong, and both are fixed:

- **The local runner read only the lines of the CI step that begin with `node` or with
  `retry-flake.sh node`.** The 30-account fuzz line begins with its own time zone and seed
  (`Z=(…); FUZZ_TZ=… node .github/tests/stats-fuzz.js 30 …`), so it was never run here, and neither was
  `YT_DIV=0 node .github/tests/year-table.js`. The awk now takes every line that runs a test, and a
  basename used twice gets four characters of the command's md5 after it. The suite is 188 locally.
- **`F.redrawAllViews` had been made lazy** with the rest of the drawing work, so a switch between money
  and % queued the eight sections one per 16 ms. On a slower machine the table was still in money when it
  was read. It draws synchronously again: a member asking for % must see % at once. The staged drawing
  stays where it belongs, on the first opening of the client area, and the real speed fix (the chart
  wiring its listeners once instead of on every redraw) is untouched.

Reproduce the CI run exactly with `FUZZ_TZ=America/New_York node .github/tests/stats-fuzz.js 30 62`
(6,835 checks on 30 accounts).

## 00B1 Why the client area felt heavy on a phone (18 December 2026)

Two measured causes, both fixed:

- **The home page scrolled behind the client area.** `#appView` is `position:fixed` with its own
  scroller, but `html` and `body` kept the whole 2,516 px home page scrollable underneath, so a swipe
  that reached the end of a list carried on into the page behind (scroll chaining), which reads as a
  jump or a drag. `html.ftm-in-app,html.ftm-in-app body{overflow:hidden}` holds the page still while a
  member is inside, and `#appView,#invView{overscroll-behavior:contain}` stops the chaining itself.
  Programmatic scrolling still works, so nothing in the tests or the code had to change.
- **The calendar sized its figures one half-pixel at a time.** `fitCal` ran a loop of up to 24 steps per
  cell, each step writing a font size and then reading `scrollWidth`, which forces a full layout: about
  1,500 forced layouts for one month. It is now a binary search over the same half-pixel steps (about
  five reads instead of twenty-four) and lands on exactly the same size.

How it was measured, so the next session can repeat it: Chromium at 360x740 with
`Emulation.setCPUThrottlingRate 4`, a CPU profile around `FTM.openArea('auto')`, and a counter that
wraps `Element.prototype.getBoundingClientRect` to see who forces layout. Opening the client area was
one blocking task of about 790 ms at 4x; `getBoundingClientRect` was 593 ms of it, in only about 330
calls - four of them from `drawCurve` at about 87 ms each, because each one forces the whole document
to lay out again.

What was tried and dropped: `content-visibility:hidden` on the home page's sections while in the client
area. It changed nothing measurable (the sections already carry `contain-intrinsic-size`, so they keep
their reserved height), and `#floatSupport` (Ask here and the sound button), `#mCtaBar`, `#planPick`,
`#investPay` and `#usdtPay` all live inside `#top`, so hiding `#top` itself would take the chat and the
payment pop-ups away from the client area. Do not try it again without moving those out first.

Test: `.github/tests/app-speed.js` now checks both the lock and the overscroll containment.

## 00B2 The autopilot window ran out on 17 December (18 December 2026)

Metricool had NOTHING scheduled for Saturday 19 December: the 4-17 December pre-scheduled batch covered
its last day on the 17th, and 18 December was the last day with posts in the calendar. From now on the
evening batch (trig_013m8D2c62UhsFQgc7Du28Fu, 21:37 Berlin) has to build and schedule the whole of the
next day, not only fill gaps. Check `getScheduledPosts` for tomorrow at the start of every evening batch.

What went out for 19 December, all built tonight:

- 09:30, five separate posts (Instagram, Facebook, TikTok, YouTube, LinkedIn): a father's question at the
  family table at the end of the year, `social/plan/auto/2026-12-19-0930.json`, proof figure 72 of 72
  twelve-month stretches in profit. The brief asked for Christmas-lights photographs that the owner has
  not sent yet, so the story was rewritten around the father-and-son set we have
  (`social/videos/assets/2026-11-26-1300/`) rather than putting a lights line over pictures of a dinner.
- 18:12, five separate posts: the trust engine fact f07, the best year on record, 2023 at +638.56%.
- 18:42: the LinkedIn poll, "Your best year ever?", three days.
- 20:30: the TikTok-only clip on fact f14, 62 of 83 months in profit.
- Five stories at 08:00, 10:30, 12:00, 15:30 and 20:30 (Instagram and Facebook together).
- Telegram goes by itself from `social/plan/telegram-schedule.json`; the two feed videos have their
  Community entries in `data/community-schedule.json`.

Saturday 18:12 belongs to the weekly job (trig_011VpKJHSauRkmJ1yLbo9KxT). Its first step sets "today's
five pre-scheduled 18:12 fact posts" to draft and puts the week's result into those same posts, and it is
told never to create posts next to them - so the five fact posts have to EXIST for it to work. That is
why they were scheduled tonight even though the weekly will probably replace them.

Facts f07 and f14 are logged as used in `social/plan/trust-facts.json` at scheduling time, which is what
the autopilot did, so a later day cannot pick them again.

## 00B3 The page behind the client area was still animating (18 December 2026)

Second measured pass on the phone, after 00B1. Measured with `.github/tests/perf-idle.js`, which watches
ten idle seconds on a slowed phone with the client area open and reports Chromium's `RecalcStyleDuration`.

Before: 760-830 ms of style work in that idle window. After: 350-385 ms. Roughly half the work the phone
was doing for a page nobody could see.

What was wrong. `html.app-open` hid the marketing page behind the client area and paused its animations,
but the pause selector only reached the DIRECT children of `main#top` that are `section` or `.hero-shell`
(`html.app-open main#top>section *`). Anything else inside `#top`, and everything in `footer` and
`.nav-wrap`, kept animating under the overlay. The JavaScript block that walks `document.getAnimations()`
caught the ones that existed at the moment the area opened, and ran again 1500 ms later, but an animation
started after that stayed running.

The fix is declarative, so it also covers animations created later:
`html.app-open main#top,html.app-open main#top *,html.app-open footer,html.app-open footer *,html.app-open
.nav-wrap,html.app-open .nav-wrap *{animation-play-state:paused!important}`.

The Ask here button is the one exception. `#floatSupport` (the support circle and the sound button) lives
INSIDE `#top`, so the broad rule would stop its gentle pulse - and commit 9e15a97d had already stopped it
that morning through the `ftm-in-app` rule, which nobody noticed. Both classes now carry an exemption at
higher specificity: `html.app-open #top .float-support`, `html.ftm-in-app #top .float-support` and their
descendants are forced back to `running`. The JavaScript walk always exempted `.float-support`; the CSS
now matches it.

A dead end worth recording. The `getAnimations()` walk looks redundant once the CSS pauses everything, and
removing it saves 208 ms of self time at 4x CPU throttle. It is NOT redundant: a CSS animation paused with
`animation-play-state:paused` keeps `Animation.playState === 'running'` in Chromium, even with
`visibility:hidden` and the computed `animation-play-state` reading `paused`. perf-idle.js checks
`playState`, and 19 animations inside `#top` still read as running with the walk removed. It was restored.
Do not take it out again without first proving, in Chromium, that the CSS pause really detaches the
animation from the frame loop.

Also in this pass: the `--barH` block (the inline script near the end of `ftm-app.js` that measures each
`.app-bar`) read a height and wrote a CSS variable inside the same loop, which forces a layout flush per
iteration, and it is itself driven by a `ResizeObserver` on those bars - so the write fed the observer.
It now reads every height first, writes afterwards, and skips a write when the value has not changed. The
measured cost of `sync` fell from 198 ms to 73 ms.

Honest note on wall clock: the blocking task when the client area opens still measures 724-832 ms across
runs at 4x throttle, and the spread between runs is bigger than any of these changes, so none of them can
be claimed as a stopwatch improvement in opening speed. What is proven is the idle style work above and
the removed layout flushes. The one large remaining cost is `drawCurve`, 416 ms of
`getBoundingClientRect` across only FOUR calls: one rect read per call, each forcing a full layout of the
client area. Three of those four draws happen while `#appView` is still hidden or still resizing, so the
chart is drawn at the wrong width and then redrawn by the `ResizeObserver` at ftm-app.js:1443. Skipping a
draw while the SVG has no usable width is the obvious fix and was NOT done: that observer only re-renders
when `F._cv` is already set, so skipping the first draw can leave the chart never drawn at all. Anyone
taking it on must make the "a draw is owed" state explicit first.

## 00B4 The join funnel ended on "Client log in" (19 December 2026)

Walked the funnel as a first-time visitor on a 360 px phone and on a laptop: hero **Create your account**
-> the chooser "How would you like to join?" -> **Activate FTM MACHINE** -> a panel headed **Client log
in**. Somebody who has just said they want to join was asked for a password they have never had. The same
on the investment card, so every route through the chooser ended there.

Cause, in `intoArea()` in `ftm-app.js`: it stored the choice in `sessionStorage` and then clicked the
header's `.js-login` button, whose handler only un-hides the log-in pane. The `FTM_openSignup()` branch
written underneath it was unreachable, because the header always has a `.js-login`. So the only path the
function could take was the wrong one.

It now calls `window.FTM_openSignup()` first (same panel, create-account pane, `#suEmail` focused) and
falls back to the log-in click only if that function is missing. `intoArea` has exactly one caller, the
chooser card handler at ftm-app.js:4893, so no other route changed. Returning members lose nothing: the
signup pane carries `#signupToLogin` ("Already have an account? Log in") and the header's own Log in
button is untouched - both are asserted by the test.

Test: `.github/tests/join-route.js`, laptop and Pixel 7, both cards. It was proven against the old code
first, where it printed four FAIL lines naming "Client log in". The CI list is now 189 tests.

## 00B5 The trust engine hands over the trades themselves (25 December 2026)

A page that claims +132,410% is asking to be disbelieved. Everything on the trust engine is FTM's own
drawing of FTM's own data, so a careful visitor has no way to check any of it; they can only decide
whether to trust the pictures. Section 5 (Trades) now carries **Download every trade**, which builds a
spreadsheet of the whole backtest - every closed trade of the seven years - for the account size and
risk profile that section is set to, and hands it over.

The point is not how many people open it. It is that the page says it at all: nobody publishes the
trades behind a figure they invented.

**It reconciles.** The file's Result column sums to $13,240,959 on the $10,000 account, which is the
published +132,410% to the last digit. The test asserts this, so the day a data file and the headline
stop agreeing, CI says so before a visitor finds it.

Where it is: seven buttons, one in each `<section id="trades*">` of performance.html, `data-dl` naming
the market. The builder is the last inline script on the page. It reads the section's own drop-downs
(`secZ(mk,'trades')` for the size; the profile is read from `SEC[mk].trades` directly, NOT through
`secK`, which uses the page's current market global and would give the wrong profile for a button in a
hidden block), takes the month list from `PM[series]`, fetches `/data/trades/<dir>/<size>/<profile>/<month>.json`
six months at a time, and sorts by close time.

Things that were decided rather than assumed:
- **The separator follows the language.** A reader whose language writes 1.234,56 gets `;`, because a
  comma file would put every price in the wrong column for them. The decimal mark is read from `Intl`
  through the page's own `LOC()`, so there is no second list of which language does what.
- **The headings are translated**, and a downloaded file never passes the observer that translates the
  page, so `legal-i18n.js` now exposes `window.FTMI18N.t()` / `.lang()`. Eleven of the fourteen words
  were already in the site dictionary (Opened, Closed, Market, Direction, Entry price, Close price,
  Size, Result, Buy, Sell, and the error line), so only three strings were new: Download every trade,
  Building your file…, Result %. They are ids 185-187 of `numbered_perf.txt`, in all 49 languages.
- **A single-market file still names its market.** Only the `all5` rows carry a market name; the rest
  have eight fields. The name is read from that market's own `<h2>` in `#mk-<key>`, not from a copy.
- **Prices are written as prices.** The first version padded every price to five decimals
  (`1519.93000`), which reads like a machine dump rather than a statement.

A note for later: chaining the Result % column over 8,572 trades gives about +200,000%, not +132,410%.
That is not a disagreement in the data - it is the stored percentages being rounded to two decimals,
and a 0.1148 stored as 0.11 compounding thousands of times. The money column is the one that
reconciles, and it is the one the test checks. Do not "fix" the headline to match a chained % column.

Test: `.github/tests/perf-download.js` - 26 assertions, laptop, German, and a 360 px phone. The CI list
is now 218 tests in the workflow.

## 00B6 A figure read backwards in Arabic (26 December 2026)

Found while checking the trust engine in the four languages that read right to left (Arabic, Hebrew,
Farsi, Urdu). Two separate faults, both invisible in English, both on the page whose whole job is to be
believed.

**1. The chart labels hung outside their charts.** Seven of them per language, including the growth
curve's end figure. A chart is drawn in pixel coordinates that run left to right, and its labels are
placed with `text-anchor="end"`, which means "the text ENDS at this x". When the SVG inherits
`direction: rtl` from `<html dir="rtl">`, `end` becomes the logical end - the LEFT - so every label
extended the wrong way and walked out of its box. The y-axis ticks were wrong too: all seven sat at the
same left edge instead of sharing a right edge. A time series runs left to right in Arabic financial
media as it does everywhere, so the chart's coordinate system is simply held left to right:
`.chart svg{direction:ltr}`.

**2. Worse: a minus sign left its number.** `direction: ltr` alone fixed the position and broke the
text, so this needed a second, different fix. The bidirectional algorithm treats a leading `+` or `-`
as a NEUTRAL character: it does not belong to the digits, so in a right-to-left sentence it drifts to
the far side of the words. `-8 to -6` on the distribution axis was rendered to an Arabic reader as
`8 إلى 6` with two minus signs adrift - **a loss bucket shown as a gain, on the trust engine.** Eight
labels per language. Measured with `Range.getClientRects()`, which returns one rectangle per visual
piece: `+5.77%` came back in three.

The fix is one line in one place. Every one of those eight labels is a `{}` pattern filled by
`legal-i18n.js`, and `grp()` is already the single place a figure is prepared for a translated sentence
(it is where the thousands separator is settled). A figure is one thing, so `grp()` now wraps it in a
bidi isolate, `U+2066 ... U+2069`, which keeps sign, digits and per-cent sign together whichever way the
words around them run. All four languages: 0 broken figures, 0 labels outside a chart. English unchanged.

**3. And the Arabic spreadsheet would not have added up.** Checking the new download in Arabic:
`Intl.NumberFormat` puts an invisible LRM before every negative number, so the file carried 8,874 of
them and a spreadsheet would read those cells as text rather than figures. The CSV builder now strips
`\u200E \u200F \u061C \u2066-\u2069`: a cell holds the figure and nothing else. The Arabic file adds up
to the same published +132,410%.

`legal-i18n.js` is now `?v=14` on performance.html, terms.html and privacy.html - the isolate helps the
legal pages too, wherever a figure sits in a right-to-left sentence.

Test: `.github/tests/perf-download.js`, extended to 35 assertions - the four right-to-left languages,
no label outside its chart, no signed figure broken apart, no invisible marks in the file, and the
Arabic file reconciling to the published figure.

## 00B7 The search circle was taking taps meant for Create your account (26 December 2026)

Found by walking the home page as a visitor on a cheap Android rather than by reading the code.

**What was wrong.** `.srch-corner` (search.js) is pinned `position:fixed; inset-inline-start:16px;
bottom:20px; z-index:88`. The page's own sticky red button, `.m-cta`, is `left:16px; right:88px` - it
reserves 88 px on the RIGHT for the support and sound circles, because that cluster was there first.
Nothing was ever reserved on the LEFT, where the search and back-to-top circles were added later
(21-22 December). So the left corner had no lane, and on a phone it landed on whatever was there.

Measured at three phone sizes, at half-screen steps down the whole page:

| | search circle over a control |
|---|---|
| 360x640 | **23 of 54 stops**, including scroll 0 |
| 360x740 | 5 of 46 |
| 390x844 | 3 of 41, including scroll 0 |

At 360x640 it covered **19% of the hero's "Create your account" button**, at its left end, on the first
screen a visitor ever sees. `elementFromPoint` at the button's left edge returned the search circle: a
thumb there opened search instead of opening an account.

**Why no test caught it.** `touch-targets.js` checks each target's CENTRE (and a 12 px reach). The
centre was always clean; only the left end was stolen. A test that samples one point per control cannot
see a corner being eaten.

**The fix, three rules in one idea - a floating convenience never takes a tap meant for a control the
page is offering.** All in search.js:
1. On a phone the first screen belongs to one thing, so the corner's search circle waits until the
   visitor is past the hero (`y > 600`, the line the back-to-top arrow already used). Nothing is lost:
   the top bar is `position:fixed` and carries its own search at every moment, and the menu carries
   "Search FTM". A laptop is untouched - the circle is there from the first screen as before.
2. When the page's sticky red button is up, the corner rides above it
   (`body:has(.m-cta.on) .srch-corner{bottom:calc(112px + safe-area)}`).
3. Lifting alone only moves the problem up the page, where there are buttons too, so the corner also
   reads what is beneath it each scroll frame (nine sample points, `elementsFromPoint`) and steps aside
   when it would land on a control. It keeps its box while away - only the paint and the taps go
   (`opacity:0;pointer-events:none`) - so what it reads next frame is the page and never its own state,
   which is what stops it flickering between two answers.

**After:** 0 stolen taps at 360x640, 360x740, 390x844, 414x896 and on a laptop, with the corner still
painted at 95%+ of scroll positions, so back-to-top is still there when it is wanted.

Test: `.github/tests/float-clear.js`. It asks the question a finger asks - at this point on this control,
who answers? - rather than comparing rectangles, because a sticky bar sitting behind the button it
carries is the design, not a bug. The page's own furniture (the fixed top bar, the sticky call-to-action
bar) is excluded for the same reason; what is judged is the convenience circles. Verified against the
old search.js: it reports the hero button's left edge dead and names the thief.

## 00B8 The rule I wrote last night was wrong, and CI said so (26 December 2026)

00B7 shipped with a test demanding that NO floating circle overlap ANY control at ANY scroll position.
It passed here and failed on GitHub: at 390x844 the sound circle, bottom right, sat on a full-width
"Create your account" button.

My first answer was to make all three floating clusters dodge: hide whichever one sat on a control, on
every scroll frame. That was worse, and the suite caught it - three tests red:
- `view-speed`: 523 ms of blocking work while scrolling (limit 150). The dodge hit-tested 3 clusters x
  25 points on every frame.
- `site-sound`, `search-anywhere`: TimeoutError. A hidden circle is `pointer-events:none`, so the
  buttons could no longer be used at all. I had made the circles unusable to stop them being in the way.

The rule itself was the fault. A 44 px circle over the right end of a full-width button is what every
site with a chat bubble does, and the visitor still has 300 px of button. Demanding zero overlap can
only be satisfied by deleting the circles, which costs more than it buys. What was genuinely wrong in
00B7 was narrower and still is: the search circle covered a FIFTH of the hero's call to action on the
FIRST SCREEN, before the visitor has scrolled, where that one button is the whole point of the page and
there is nowhere else to go.

So the site keeps exactly the 00B7 fix (on a phone the search circle waits until the visitor is past the
hero, and it rides above the sticky button) and nothing more. The test now asks the honest question:
- on the first screen, a primary call to action must be whole;
- anywhere else, a button must keep its MIDDLE and at least three quarters of its WIDTH.

It also parks every call to action in the corner where the circles live instead of scrolling past in
steps of three quarters of a screen, because which buttons land there depends on the page's exact height,
which is not the same on two machines. That is what made it pass here and fail on GitHub. Checked both
ways: red on the pre-00B7 code (4 broken, the hero button taken at its middle), green on the shipped code.

Test: `.github/tests/float-clear.js`.

## 00B9 A result figure that does not say when is not a result (26 December 2026)

On the join screen the Auto Trading card read "$13.3M / from $10k, Portfolio". No period, and no word
saying it is a backtest. FTM's own standard is already on the sign-up panel one tap away - "FTM MACHINE
Portfolio, Growth, backtest since 2020" - so the entry screen was the one place not holding to it.

A stranger from TikTok reads an unqualified "$13.3M from $10k" one of two ways: as a promise FTM never
made, or as an invented number. Neither sells anything. Reading every little card found seven more of
the same kind: "+3,658% Gold, Growth", "+570% Bitcoin, Growth", "+232% US Tech 100, Growth", "+1,638%
HK50, Growth", "+176.1% average a year", and "95-183% Conservative to Growth." - that last one next to
an identical figure that DOES say "a year, Portfolio since 2020".

Every one of them now carries its period, in 13 places across the three cards that share the reel.
Measured first, not guessed: the card is 167 px wide at 360 px, and each new label was measured in the
page's own font before being written - "from $10k, Portfolio, 2020-2026" needed 175 px, so it is "from
$10k, 2020-2026" (123 px); the sibling slide names the Portfolio. Nothing wraps in English, German,
French or Arabic at 360 px or 390 px.

The market names stay English (`i18n/_tools/keep_english.json`, as "Bitcoin, Growth" already did); the
four strings with real words in them are translated into all 49 languages, built from each language's
existing wording and its own comma (، for Arabic, 、 for Japanese, ， for Chinese).

Guard: `.github/tests/figure-period.js`. It reads every `<b>figure</b><small>what</small>` card and
requires a period on anything that states a RESULT. A plain "50%" is a share of something, not a result,
so a sign or a range is what marks one.

Also fixed here: `.github/tests/perf-download.js` failed on GitHub with "no download in 120 s" on a
commit that did not touch it. The download button carries `[disabled]` until that market's trades have
arrived, and a click on a disabled button starts nothing, so the download timeout was really a data
timeout wearing the wrong name. The two waits are separate now and each says what actually did not
happen.

## 00C0 A form that cannot save must say why (26 December 2026)

The KYC form answered every refusal with one of two lines. The engine can refuse it for at least four
different reasons, and one of them - an expired session - was being answered with "try again", which is
the one instruction that cannot work: the member needs to log in, and nothing told them so.

`kerr()` in ftm-app.js now maps each reason the client can actually see to its own sentence, by code and
by HTTP status (401, 404, 422, 429, 502-504), and beacons anything unknown to client-log as
`kyc_error` so a new engine code arrives with its name. The codes are not guessed: UNAUTHENTICATED and
BAD_RESPONSE are thrown by `call()` itself, the other three come from `api/v1/customer/proxy.js`.

Three sentences were new and are in all 49 files; the rest reuse dictionary entries that already existed,
which is also why the diff is 147 lines and not 300.

ftm-app.js is in the no-comments list, so the reasoning lives in `.github/tests/kyc-refusal.js`.

## 00C1 view-speed sits on its limit, and the limit is right (26 December 2026)

Do not loosen it, and do not read one run as a verdict. Measured today on one unchanged tree: scrolling
123, 116, 212 ms against a 150 ms limit on an idle container, 469 ms under the full suite, and the
PRE-change baseline worse than the change under test (246 vs 183). The variance is this container, not
the diff - but 120 ms of blocking work per scroll here is close to a second on a cheap phone, which is
what the limit is protecting.

What is actually needed is a scroll-path profile of the dashboard, and for the test to report its spread
rather than a single sample. Logged as an open finding at the end of docs/sales-log.md.

## 00C2 The scroll was laying the page out on every frame (26 December 2026)

Cause of 00C1. The floating search circle decides whether it is covering a control with a 3x3 grid of
`document.elementsFromPoint` - nine forced layouts - and `spy()` ran that on every animation frame of
every scroll. Two scrolls on a 4x slower processor cost 1801 ms of blocking work.

Now the cheap half (is the circle out yet) runs per frame and the hit test is throttled to four times a
second plus a run as the page settles, which is the state a finger meets. 1801 ms -> 710 ms, and
view-speed's scrolling step 123/116/212 ms -> 50/0/0 against its 150 ms limit.

DO NOT make the hit test conditional on scroll position: `.srch-corner .js-search` is only hidden
inside `@media (max-width:820px)`, so on a laptop the circle is visible at every position and `clear`
is the only thing keeping it off a control. Throttle it; never skip it.

Guard: .github/tests/scroll-hittest.js (counts the hit tests a scroll costs, phone and laptop, and
checks the resting state is the true one). Still open: heroH/onScroll in ftm-app.js and upd in
index.html re-measure the hero every frame, about 120 ms, same shape, separate change.

## 00C3 The top bar re-measured the hero on every scroll (26 December 2026)

Second half of 00C2, found in the same profile. `onScroll` called `heroH()`, which did a
`querySelector('.hero')` AND read `offsetHeight` - a forced layout - on every scroll event, only to
compare the scroll against a number that does not change while scrolling. Now measured once and
measured again on resize, on load, and through a ResizeObserver on the hero itself.

Blocking work over two scrolls: 710 ms -> 324 ms (1801 ms before both fixes today, so 82% less), and
`heroH` is gone from the profile entirely.

The hero follows the VIEWPORT HEIGHT, not the width (390x1000 -> 937 px, 390x600 -> 607 px; 1366 wide
-> 658 and 380 wide -> 657). A phone changes its viewport height every time the address bar slides
away, so a remembered measurement must be refreshed - that is what the ResizeObserver is for.

Guarded in .github/tests/scroll-hittest.js. Note for whoever edits that guard: it only catches a stale
measurement if the scroll sits BETWEEN the old hero edge and the new one. A first version of this
assertion scrolled to y 300, where a fresh and a stale measurement agree, and it passed happily with
the refresh deleted. Verified both ways now: with the refresh it passes, without it it fails.


### 00C4 · Download every trade answered an early tap with a false error (26 December 2026)
`buttons` went red on a01266f3 with a bare 300 s TimeoutError in perf-download.js, and the same failure
reproduced locally about one run in four to six. It was neither slowness nor the search-circle change in
that commit: bisection cleared both of the day's changes (each passed alone and together), and ten runs of
the download in isolation passed. Instrumenting the page inside the real test flow caught it: at the moment
of failure not one trade file had been requested (`fetch: 0`) and the button read "Something went wrong.
Please try again.".

Cause: `.dlbtn` carries no `disabled` attribute, so it is live from first paint, while the months it builds
from arrive later in `perf-months.js` (loaded at performance.html:1542). A tap inside that window reached
`months(mk)` before `window.PM` existed, took the `if(!ms.length)` branch and told the visitor something had
gone wrong when nothing had. The test's wait for `!b.disabled` was therefore vacuous, and raising the download
limit from 120 s to 300 s earlier that day had only lengthened the symptom.

Fixed in `run()` in performance.html: a tap now waits for its data (`look()` every 150 ms, up to 25 s) and
then builds, instead of refusing. Also in the same path, each month file is fetched with a 20 s abort and up
to three tries, and a month that cannot be read now fails the whole download rather than silently producing a
file missing a month on a page that promises every trade; a genuine 404 still counts as an empty month. The
object URL is revoked after 60 s rather than 4 s, and the anchor is detached on the next tick, so a download
that is slow to start on a loaded phone is not killed. The one shared `busy` flag is gone: it made a second
market's button do nothing at all, without a word, while another file was building; each button is already
disabled while its own file builds.

Guard: the last block of .github/tests/perf-download.js holds `perf-months.js` back by 6 s, taps the button
inside that window and requires the spreadsheet. Verified both ways on 26 December: with the old behaviour
restored it reports NO FILE, with the fix DELIVERED.

### 00C5 · Six hand-rolled downloads, six wrong timers (26 December 2026)

00C4 fixed one download. Looking for the same fault elsewhere found it was never one bug: every place the
client area hands over a file wrote the anchor-and-blob dance by hand, and each got the timing wrong in its
own way.

| where | what it saves | let the address go after |
|---|---|---|
| `ftm-app.js` feed download | a Community video or picture | 4 s |
| `ftm-app.js` share sheet | the post picture | **0.5 s** |
| `ftm-dash.js` `save()` | the member's statement PDF | 4 s |
| `ftm-staff.js` free accounts | a CSV of every free account | **0.5 s** |
| `ftm-staff.js` accounts | a CSV of every connected account | **0.5 s** |
| `ftm-staff.js` trade export | the full trade history of an account | 4 s |

The browser reads a blob through its address AFTER `click()` returns, so revoking it early cancels a download
that has not finished being written. Half a second is nothing for a multi-megabyte video or a trade export of
tens of thousands of rows on a phone on a slow network. Two of them also detached the link synchronously,
while the browser was still reading it.

Root cause is not the numbers; it is that six places each invented the same procedure. Fixed with one shared
`window.FTM.saveFile(blob, name)` at the top of ftm-app.js (hidden link, appended, clicked, detached on the
next tick, address released after 60 s). All six call it: ftm-dash.js through `F.saveFile`, ftm-staff.js
through a one-line `dl()`. Fingerprints bumped for all three files.

Guard in .github/tests/app-script.js, two kinds. By structure: `revokeObjectURL` appears exactly once across
the three files (inside the helper), the only blob address made for a download is its own (the staff file's
one other `createObjectURL` is a Worker, which must keep its address), the timer is 60 s and the link is
detached on the next tick. By behaviour: the page saves a 6 MB blob and the whole 6,291,456 bytes must arrive
under the right name, with no `a[download]` left in the page.

Honest limit, checked on 26 December: putting the timer back to 1 ms fails the structural assertion but NOT
the behavioural one. Chromium on localhost has the blob written before any revoke can land, and a blob
download does not go through the network layer, so it cannot be throttled. The browsers where this actually
bites (Safari on iOS, a loaded Android phone) are not available here. So the timer is held by the source
assertion; the behavioural test proves the happy path and that the page is left clean.

### 00C6 · A missed cron cost a whole week's Telegram post (26 December 2026)

The 17:07 UTC results run of telegram-auto.yml never started on 26 December. The week's result was posted by
hand at 18:03 UTC, over 50 minutes late, and only because someone was watching.

The script already knew that GitHub starts scheduled runs late: `sched` posts anything due up to 10 hours
late and leans on the SENT list so nothing goes twice. `results` had none of that. It read "now", and the
only cron that called it was the one that did not fire, so the week was simply lost. Worse, had that run
started after midnight Berlin, `today` would have been Sunday: the Saturday branch would not match, and the
key `results-<Sunday>` would have been marked as done.

Fixed in social/tools/tgauto.py: the hourly run (`sched`, cron '23 * * * *') now also posts a result that is
owed and still unposted, through `catchup()`. It is bounded on both sides: nothing before 18:05 Berlin,
because the week is not closed yet, and nothing after midnight, because a week result sent under a new day is
stale rather than late. The existing SENT key `results-<date>` keeps it to one post whichever run gets there
first, and the workflow cache carries that list between runs. With this, 26 December would have recovered by
itself at 18:23 Berlin.

One seam was added for the test and for nothing else: `nowb()` / `nowu()` are the single source of the clock
and honour MODE_NOW, and SITE can be pointed at a stand-in. Production behaviour with neither set is
unchanged.

Guard: .github/tests/telegram-catchup.js, in the CI list. It stands up a stub for the site and runs the
script at eight different moments: the Saturday evening recovery, before 18:05, late that evening, after
midnight, an ordinary weekday, a result already posted, and the 1st of a month. Verified both ways on
26 December: with `catchup()` removed, five of the eleven assertions fail.

Note for anyone writing a test like it: the stub must not be served from the same process that waits on the
child. execFileSync blocks the event loop, so the server never answers and the run hangs until its timeout.

### 00C7 · A test that contradicted itself (26 December 2026)

`buttons` went red on c456008b with `390px: every one of them was really measured (144 of 145)` in
tap-targets-app.js. Every assertion about actual tap targets passed; only the test's own tally failed. And the
commit touched no client-area code at all: 6f076798, with index.html and ftm-app.js byte for byte identical,
had passed the same check green 37 minutes earlier. Same page, two verdicts, so it was the test and not the
site.

Cause: the test named each control by its POSITION in a live NodeList, and looked that position up again on a
second round trip to measure it. The client area lays out more of itself as it is scrolled, so one control
appearing anywhere above shifts every later position. The readiness check and the measurement could land on
two different elements, and the second one may not be laid out yet, which is exactly the `!e.offsetParent`
that made `measured` fall one short of `seen`.

Demonstrated on the real page rather than argued: mark the element at position 3, insert one control above it,
look position 3 up again, and it is a different element ("Withdraw"); take the element with evaluateHandle
instead and it is still the one that was marked. Both halves printed in one run.

Fixed by taking the element once with `page.evaluateHandle` and passing that handle to both steps, then
disposing it. No assertion was weakened and nothing was skipped or quarantined: the false negative is gone and
every real check stands as it was. tap-targets-app.js now reports 143 of 143 at 360 px and at 390 px, and the
full suite is 225 of 225.

General point for any test that walks a list of elements: an index is not an identity. Hold the element.

### 00C8 · 133 KB of lettering nobody could read (27 December 2026)

The trust engine downloaded four Inter files an English visitor never sees rendered: Cyrillic, Greek,
Vietnamese and Latin-ext, 133 KB, at about 670 ms, straight into the window where perf-data.js is still
arriving on a phone. Found by recording the request waterfall, not by reading the page.

Cause: the language picker lists all 50 languages in their own scripts, so Русский, Ελληνικά, Tiếng Việt,
Română and Čeština sit in the document from first paint. The browser needs a font to measure them even
though they are inside a closed select, and Inter is self-hosted here in seven subsets, so it fetched four
of them. terms.html and privacy.html carry the same picker and fetch nothing, because they self-host no
Inter at all; the home page declares all seven and fetches none, because its picker holds no foreign names.
So performance.html was the only page paying for this.

Two wrong turns worth recording. The CSS is not the cause: removing text-overflow:ellipsis and lifting the
98 px cap changed nothing, all four still came down. And filling the picker only when it is touched does
work -- 0 subsets at rest, all 50 on the first pointer -- but Playwright's selectOption looks for the option
element rather than the value, and timed out, which is the same thing assistive technology does when it
enumerates a control before interacting with it. A language picker that reads as one item until touched is
the wrong trade for the control a non-English visitor most needs, so that version was thrown away even
though it was built and passing.

What shipped is one line of CSS: the picker is drawn in the device's own UI font. All 50 names stay in the
page, in their own scripts, and nothing about the control changes -- same 98x40 pill, same weight, same
position, indistinguishable in a 2x screenshot. A visitor reading the page in Russian still gets real
Cyrillic Inter for the page itself, and now gets only Cyrillic and Latin where they used to get five files.

The test pins it both ways (.github/tests/perf-fonts.js): no subset for a script the visitor is not reading,
AND all 50 languages present at load in their own scripts, AND real Cyrillic for a Russian reader. Without
those last two, the check could be satisfied by emptying the picker or by dropping the font declarations,
which are both worse than the fault.

### 00C9 · Half of perf-data.js was the same dates written out again (27 December 2026)

The trust engine's data file was 1.44 MB raw and Vercel served 349 KB of it to every first visitor. 57%
of those bytes - 822 KB - were date labels. weekly_bal, weekly_dd and weekly all walk the same calendar in
every one of the 66 profiles, and each wrote its own copy of every label: 43,100 dates in one file.

The first finding was about the compressor, not the data. Brotli at quality 11 takes that same file to
133 KB, so Vercel's on-the-fly compression is leaving 216 KB on the table (and 152 KB on perf-months.js,
79 KB on index.html). We cannot choose Vercel's compressor. Serving pre-compressed bytes through a
function was considered and rejected: a function in front of the trust engine's data turns a page that is
merely slow into a page that can be blank, and the brotli measurement shows exactly why the repetition
costs so much - a weak compressor cannot see it. So the repetition was taken out of the source, where it
helps whatever compressor runs.

Each of the five date series now ships as [firstLabel, values] when its calendar has no gap, and
[firstLabel, values, gaps] when it has, and a rehydrator at the top of the file puts the [label, value]
pairs back on load. Nothing downstream changed: performance.html, perf-months.js and every test see the
same structures they always saw. 1.44 MB -> 538 KB raw, and on a 1.6 Mbps phone at 4x CPU throttle, served
compressed, 253 KB -> 158 KB transferred, download 1794 ms -> 1329 ms, DOMContentLoaded 4406 ms -> 4138 ms.

Two things the work turned up. The HK50 weekly series are not sorted - they step backwards in places
(2023-08-14 followed by 2023-08-07) - so the encoding carries signed gaps and reproduces them exactly
rather than tidying them; that is data for FTM MACHINE to look at, not for the website to silently correct.
And my own ISO-week arithmetic was wrong on the first attempt: the weeks-in-year value was reused across
points instead of being recomputed per point, so any series crossing a 53-week year drifted by one week.
The packer caught it because it refuses to write unless the file it produces, actually evaluated,
deep-equals the data that went in. That check is the whole safety of this change and must stay.

Run `node .github/tools/packperf.js` whenever FTM MACHINE delivers a new month and perf-data.js is
regenerated; it is idempotent and reports what it saved. `.github/tests/perf-data-pack.js` fails until it
has been run. One consumer had to change with it: headline-figures.js was JSON.parsing a text slice of the
file, which is what its sibling perf-data.js test had already stopped doing - both now evaluate it in a vm.

Not done, and the next real win on this page: perf-months.js is 2.67 MB raw and 278 KB from Vercel. It is
keyed by month rather than held in [label, value] pairs, so this packer does not apply to it; it needs its
own. It is lazy-loaded 300 ms after load, so it is not what a visitor waits for, but it is the largest file
FTM serves.

## 00C10 · The trust engine built fifteen thousand number formatters to draw one page (27 December 2026)

Measured on a cheap phone (390 px, 1.6 Mbps, 4× CPU throttle), performance.html froze for about a
second shortly after loading. The first guess was the data: perf-months.js is 2.67 MB and is fetched
300 ms after load whether or not anyone opens a month. That guess was wrong, and the test that proved
it is worth keeping: blocking the file outright changed total blocking time not at all (2438–2723 ms
with it, 2526–3040 ms without). Parsing it is not what costs the time.

A CPU profile pointed at the page's own small helpers instead: `pct` 7% of all samples, `css` 3%,
`fmt` 2%, `usd` 2%. All three number helpers call `Number.prototype.toLocaleString(locale, options)`,
and **every such call builds a fresh `Intl.NumberFormat` inside the browser**. Measured directly:
118.67 µs a call that way against 2.63 µs with a formatter that is kept — 45× — and a real page load
made **14,901 of them, costing 1,667 ms**. Attribution put 14,050 of those 14,901 on three lines.

So three lines changed, plus a six-line helper (`NFC`, `nf(a,b)`) that builds one `Intl.NumberFormat`
per language and digit count and reuses it, falling back to `toLocaleString` if `Intl` ever throws:

- `usd` → `nf().format(...)`
- `pct` → `nf(d).format(...)`
- `fmt` (the promo figures) → `nf().format(...)`

After: **719 calls, 68 ms** (was 14,901 / 1,667 ms). Total blocking **2438–2723 ms → 1693–1740 ms**,
worst single task **~990 ms → ~565 ms**, consistent over three runs. Output is byte-identical: 3,825
comparisons across all 51 languages, zero differences, which matters because `LOC()` appends
`-u-nu-latn` and Arabic, Farsi, Hebrew, Urdu, Hindi, Bengali and Thai all had to come back the same.

Test: `.github/tests/perf-formatters.js` — it pins both halves (the formatters are kept; a page load
makes under 2,000 such calls) and fails on the old page with 5 BROKEN.

Two things for whoever picks this up:

- **`css()` is still 3% of samples**: it calls `getComputedStyle(document.documentElement)` on every
  single call. Same shape of waste, not yet measured properly, not yet touched.
- **A stale test server invalidated a measurement, and nearly a decision.** The scratch brotli server
  caches compressed bodies in a `Map` at first read, so after editing a file every measurement was of
  the old bytes. A packed perf-months.js (`var PM=JSON.parse('…')`, which cold-parses in 99 ms against
  308 ms as an object literal) appeared to give nothing and was reverted on that reading. The revert
  still stands on the blocking test above, which was fair because both of its arms were equally stale
  — but the direct before/after was never honestly taken. Restart the server after every edit, and
  re-measure that idea properly before dismissing it.

## 00C11 · The Monthly Letter was going to forget half of December (27 December 2026)

Found by the daily review, not by a complaint. `data/changes.json` is the record the Monthly Letter
is written from. 41 entries covering 17-19 December had been written as `{on, what}` instead of
`{date, text}`. `api/_lib/reach.js` reads `x.text || x.what`, so the weekly sweep saw them;
`api/_lib/letterAuto.js` filtered on `c.date` and `c.text` and dropped every one. The letter going
out on 2 January would have been missing the day's music, Sub-Earn stars, the Portfolio, the 2030
shares goal, the 5,000 ceiling and the three ways to pay for a prop account - most of what FTM
shipped in the second half of the month.

Fixed at the root, three ways: the 41 entries are rewritten to `{date, text}`; `letterAuto.js` now
reads either shape, as `reach.js` already did; and `.github/tests/changes-shape.js` holds one shape,
so the next writer who invents a key name fails in CI rather than quietly emptying a letter.
December went from 255 readable changes to 296.

## 00C12 · The Portfolio drew itself with 972 throwaway formatters (27 December 2026)

The same fault fixed on the trust engine this morning also lived on the first screen a member lands
on. Measured at 4x CPU throttle on a 390 px phone, across all twelve client-area views: 979 calls to
`Number.prototype.toLocaleString` costing 165 ms, of which **972 calls and 149 ms were the Portfolio
alone**. Attribution: `F.moneyIn` 691, `money` (ftm-app.js:3495) 172, `n2` (:2820) 90, then `eur`
and `pct`. `F.moneyIn` was the worst - besides the number it built a whole currency
`Intl.NumberFormat` on every single call just to read one symbol.

`window.FTM.nfmt(loc, dp)` and `window.FTM.csym(currency)` now build each formatter once and keep
it. Both are pure functions of their arguments, and the locale is part of the key, so a language
switch is safe. Result: **2 calls, 5 ms**. Proof that nothing a member reads changed:
`.github/tests/app-formatters.js` compares 3,436 values across all 49 languages, 14 amounts, five
decimal settings and six currencies - zero differences - and the rendered Portfolio text is the same
length to the character (1597) before and after.

ftm-app.js is fingerprinted: `?v=bf4c398873` became `?v=f0906a20fe` in both places in index.html.

## 00C13 · Two leads measured and closed, so nobody chases them again (27 December 2026)

- **`css()` on performance.html.** The CPU profile put it at 3% of samples and it does call
  `getComputedStyle` every time. Measured properly in the page at 4x throttle: 2.23 us live against
  0.13 us cached, over 6,479 calls a load - about **14 ms**. Not worth a cache plus its two
  invalidation paths (the `prefers-color-scheme` media query and the `data-theme` attribute, both of
  which really do redefine `--up`, `--down`, `--ink`, `--gold`, `--grid`). Dead lead.
- **The CI flake in `tap-targets-app.js`.** The red run of 26 December 21:07 was
  `BROKEN 390px: every one of them was really measured (144 of 145)`. The test measures each control
  in two steps - confirm it is in view, then read it - and counted an element that disappeared
  between the two as seen-but-unmeasured. It now tells a vanished control (`!isConnected` or no
  `offsetParent`) apart from one it genuinely could not measure, reports how many vanished, and
  fails only if more than three do. The real tap check is untouched. The other red run of that day
  (16:20) was `perf-download.js` timing out on a download; that was already fixed at its root by
  `b40bad37` at 18:01 the same day and has passed in every run since.

## 00C14 - Why the 18:12 evening post stopped going out (27 December 2026)

Two things have to be true for the daily 18:12 trust-engine fact post to appear, and both stopped being true:

1. **The pre-scheduled run ended.** The autopilot of 3 December filled Metricool with 09:30 and 18:12 posts for
   4 to 17 December only. From 18 December each day's 18:12 post has to be built and scheduled on the day.
2. **Every FTM video needs Jon's voice, and the voice account is unpaid.** ElevenLabs answers HTTP 401
   `payment_required`, so `buildvid.py` cannot render a single line. Stories are unaffected because they carry
   no narration (their signature is the pre-rendered `social/videos/assets/signature.mp4`), which is why the
   five daily stories keep going out while the two feed videos do not.

Checked on 27 December with `getScheduledPosts` for 17:00-24:00 Berlin: the only posts in that window were the
two 20:30 stories (Instagram and Facebook, both PENDING). No 18:12 post existed on any network, and the slot had
already passed when the job's notification arrived. A late post is worse than none - it would break the one
post per network per slot rule and land at a minute the rules reserve - so nothing was posted.

This is not a code fault and there is nothing to fix in the repository. It is one unpaid invoice. It is on the
owner's list twice now, with the cost named: three evening posts lost so far.

## 1 January 2027: hero order and the busy strip on phones
- Owner: "Make this the photo that comes first" (the farm: nurse, doctor, farmer) "and this last" (the city: pilot). The
  FILES were swapped, not the markup: hero-bg-1(.webp, -m.webp) is now the farm photo and hero-bg-5 the city photo
  (`?v=2` on both), so every test that names hero-bg-1 as "the first photo" still holds. The faces/1-10.webp crops
  noted on 18 Nov were cut before the swap (faces 1-3 came from the city photo, 9-10 from the farm photo).
- Owner: "Remove this from mobile view" (the three bullets "Every trade on our website · Every year in profit
  (backtest) · 24/7, nothing to install"): `.busy-strip{display:none}` at 820 px and under; laptop unchanged.
  busy-hero.js asserts shown on a laptop, hidden on a phone.

## 1 January 2027, late: the phone home page shows few words (owner, from the road)
- The owner sent twelve phone screenshots one after the other and then the rule: "we must not have too many write-ups,
  especially on mobile ... few key words are okay with drops that lead to more details when necessary ... make it the best".
- Done in one commit: the live line reads all time (`dayData().all` in `api/_lib/dayCache.js`, `all` on
  `/api/v1/community?dayresult`); the trust cards fold on phones (`.td-open`); the 2030 line and the figure badges are
  gone and the three figures sit on one row; the chips sit on one line; "backtest" left index.html for good (trust engine
  and terms only, owner); the hero button sits right; the year bars fold behind `#axCap` (`.ax-open`); the gold eyebrow
  sits above the media on phones (`.eb-top`, a second copy of the eyebrow shown only under 820/900 px, the original
  hidden); "One plan. Every market."; the security list folds behind `#hwSecT` (`.hw-open`); the calculator notes and
  the company paragraph are phone-hidden; the top-bar search button is gold.
- Test: `.github/tests/phone-home.js` measures all of it: at most 36 words of prose on any section's first phone screen
  outside a drop-down, what folds and opens, what is hidden, the eyebrow above the media, the rows. The ceiling is the
  rule for every future section on the home page.

## 1 January 2027, night: the owner's second look from home
- Live line: all-time only (`j.all`), never a month figure; the line stays hidden until the day cache carries `all`
  (the cache rebuilds within its hour TTL after a deploy). Test live-proof.js.
- Trust points on phones and tablets (≤1023): `.td-grid{display:contents}` inside a flex column, the three cards
  joined into one box (td-p1 top corners, td-p3 bottom corners), headings `clamp(13px,4.5vw,18px)` on one line.
- Company figures on ≤1023: no white box, 56 px above, and a JavaScript roll (`.stats-track.st-roll`): six items
  positioned absolutely, moving left to right, scale 0.78 to 1.28 by distance from the centre, paused off-screen and
  under prefers-reduced-motion. Tests measure `offsetTop` when the roll is on.
- Busy band button right-aligned on phones; the Performance head 28 px higher on phones, on the LEFT since 2 Jan 2027 (owner: "shift this to the other side").
- The sticky Activate FTM MACHINE button is removed on a device that holds `ftm_customer`, `ftm_pk_id` or a
  Supabase auth token in localStorage (phone-home.js).
- Saturday 2 January posts scheduled (Metricool 498439953, 498439981, 498440021, 498440050; stories 498440083,
  498440107, 498440139, 498440203, 498440242). Growth note: social/plan/growth-2027.md.

## 2 January 2027, midday: four orders from the phone
- Cashier: on phones and tablets (860 px and under) the client-area menu carries Cashier, a page with Deposit, Withdraw and
  Pause trading full width; the dashboard top bar carries none of them. The row (`.dx-cash`) is MOVED by the script after
  the bar-title script in index.html into `#cashierBox`, and back into the bar on a laptop, so every handler and the
  Pause state keep working; never a second copy (ids stay unique). With no broker account the page says "Add your trading
  account first." VIEW_META.cashier in ftm-app.js. Test: .github/tests/cashier.js.
- Phone Dashboard row: a tap opens the dashboard and leaves the list shut; only the arrow opens it (index.html navDash
  script: `head` click → `set(!phone())`). phone-nav.js rewritten for this; CLAUDE.md rule replaced.
- Community keeps the tab: `F.renderCommunity` opens the tab the member chose (`F._cmTab`), Overview only from the menu
  item, so a redraw after the share sheet (saving a video) no longer jumps to Overview. Test: community-stay.js.
- "All in one" is a trust-engine name only: trust-facts.json fact sentences now say Portfolio, every fact has a `short`
  label (storyvid.js figure label), and .github/tests/public-words.js fails on "All in one" in the public social files.
- Stories: storyvid.js draws only headline, one line, figure and button (no sources, chips, second link line or second
  pill) and refuses more than 24 words on screen; the 15:30 and 20:30 stories of 2 January were rebuilt and swapped in
  Metricool (ids 499281141, 499281161).
- The FTM ladder (owner 2 Jan 2027, evening): YouTube explainer built in landscape (buildvid.py LAND=1; the scene file
  sets the 1920x1080 stage itself, frames.js already took LAND) from the reused November clips (frames extracted to the
  scratchpad, see the scene file header); the same scenes build the portrait short cut. Ladder paragraph in journeyMail
  F9, new step F14 (day 14), reach.js every fourth week, chat.js line. Brief: social/briefs/2027-01-03-ladder.md.
