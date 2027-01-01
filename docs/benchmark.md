# FTM benchmark log

Owner's instruction (9 November 2026): learn from the best trading platforms and investment firms, compare honestly
with FTM, and turn the best ideas into something better and unique for FTM. Never copy their look, names or content.
The daily review takes the next 1-2 names from the rotation, studies their public websites, and writes the verdict here.

## Rotation

Trading platforms (by size and reputation):
1. Binance
2. Coinbase
3. Interactive Brokers
4. Robinhood
5. eToro
6. Charles Schwab
7. Fidelity
8. Deriv
9. IG
10. Revolut (trading)

Hedge funds and asset managers:
11. Bridgewater Associates
12. Citadel
13. Renaissance Technologies
14. Millennium Management
15. D.E. Shaw
16. Two Sigma
17. Man Group
18. Elliott Management
19. AQR Capital Management
20. Point72

After 20, start again at 1 and look for what changed.

## Verdicts

### 29 December 2026 (daily review): eToro and Charles Schwab - risk as a line, not a number

**eToro.** Their Popular Investor stats page is five cards, and the one worth studying is Risk. The
headline is not a snapshot: it is the average risk score over the last seven days, on a 1-10 scale
built from a standard value-at-risk calculation, and under it sits a chart of that average month by
month for the past twelve months. They also publish the maximum drawdown as three separate figures -
daily, weekly and yearly - and state that the page is recomputed every day at 00:00 GMT.

Two things they get right. First, an average cannot be dressed up on the day someone looks: a trader
can close positions an hour before you visit and a snapshot would flatter them, while a seven-day
average would not. Second, risk is shown as a SHAPE over time, next to the return, so a person can
see whether a good year was bought with rising risk.

**What FTM already does better.** Their page carries one fixed period and one fixed definition. FTM's
cards each carry their own period drop-down - All time, today, this week, last week, this month, last
month, this year, last year - so a member recalculates any figure for the window they care about
(the 14 December rule). FTM's drawdown is the engine's own max_drawdown_closed_balance_pct, not a
website estimate, and the Risk level card reads it against the normal band for the member's profile.
eToro's risk score is a number from 1 to 10 whose meaning a person has to go and look up; FTM says
"Growth: 40% and more is normal" in words they already understand.

**What they do better, honestly.** FTM shows risk as one number per chosen period. It never shows
risk as a line. A member cannot see, at a glance, whether this month is riskier than the six before
it - only what the figure is for the window they picked.

**Charles Schwab.** Little to take on performance: their public pages are pricing and onboarding, not
figures. Two habits are worth noting anyway. Their pricing guide carries a date on its face (January
2026, and July 2026 for the advisor edition), so a reader knows how old the terms they are reading
are. And they send you to an INDEPENDENT register, FINRA BrokerCheck, to look them up rather than
asking you to take their word. FTM already does the second thing in its own way - the company number
and legal name are in the page's structured data and the reviews link out to Trustpilot - and the
first is covered by the rule that nothing on the site may carry a typed year.

**Ideas, ranked**
1. **Risk over time.** A small line under the Risk level card: the member's realised drawdown month by
   month for the last twelve months, from the engine's own history, with the profile's normal band
   drawn behind it, so rising risk is visible rather than inferred. Better than eToro's because it is
   a real figure in percent, not a 1-10 score, and because the band says what is normal FOR THAT
   MEMBER'S profile. Needs: the series computed from the engine's full history (never estimated),
   hover details per point, the money/% switch, 50 languages, and a check in charts-hover.js.
2. The same line on the trust engine, per account size and profile, so a stranger sees it before
   signing up as well as after.
3. Each figure saying when it was last recomputed, as eToro does, wherever it is not already obvious.

**Not built today, deliberately.** Idea 1 is the right build and it is a real one - an engine-derived
series, a new chart with per-point details, the unit switch and 49 translations. Starting it with
what was left of this run would have produced a half-finished chart in the client area, which is
worse than none. It is the next daily review's build, and it is specified above so that review can
start on it directly. Two improvements did ship today, from the sales runs: the welcome emails and
Ask here now describe what FTM actually sends, and the two payment pop-ups now share one answer about
which coins FTM takes.

### 28 December 2026 (daily review): Interactive Brokers and Robinhood - both spent 2026 building the same thing

Their sites are blocked from this container, so this is from their own newsroom, investor releases and
trade press, not from browsing the products.

- **Interactive Brokers: "Ask IBKR".** Launched October 2025, extended through 2026. A client opens it
  from an icon in the Client Portal and asks questions about their OWN account: compare performance
  across accounts, which holdings did best. IBKR's own Q4 release describes it as letting clients query
  portfolio performance. The roadmap adds statements and reporting.
- **Robinhood: the same bet, twice.** Cortex Assistant for real-time insight, plus Robinhood Strategies,
  whose stated purpose is "helping customers understand how and why their money moves so they can invest
  with confidence". Strategies reached 350,000 funded customers and over $2bn under management in Q3 2026.
- **The pattern.** Two firms with nothing else in common spent the year on one idea: a member should be
  able to ASK about their own money in their own words, instead of reading a dashboard and working it out.
  Both pitch it as confidence, which is a trust product, not a reporting product.

- **What they do better than FTM.** FTM's Ask here (`api/v1/chat.js`) is a 372-line knowledge prompt:
  what the plans cost, how withdrawal works, and a growing list of solved problems. It is good at that
  and it knows nothing about the person asking. A member cannot ask "how did my account do last month",
  "which market made me the most this year", or "why is my drawdown higher than last month" - the three
  questions a member actually has.
- **What FTM does better, and it is the whole point.** Neither firm publishes the record the answer would
  come from. FTM already has every figure, exact, from the engine, and every trade of the live account is
  public the same day. IBKR's assistant answers from a private account nobody else can check; FTM's could
  answer from numbers the member can verify on the trust engine the same minute. That is a different and
  stronger thing than what either of them shipped.

- **Idea 1 (the owner's call, written up as a proposal in docs/sales-log.md).** Let Ask here see the
  signed-in member's own engine figures and answer questions about them. It is his decision and not a
  small one: it means a member's financial figures go to a model, and CLAUDE.md requires every customer
  figure to be exact - a model that paraphrases a number is a model that can get one wrong. The safe shape,
  if he wants it: the model never does arithmetic. It picks which stored figure answers the question, and
  the page prints that figure straight from the engine, exactly as the dashboard would.
- **Idea 2, considered and dropped:** copying Robinhood's "Strategies" framing. FTM has one system and
  three risk profiles, which is already simpler than a menu of managed portfolios. Nothing to take.

### 27 December 2026 (daily review): Binance and Coinbase, round five - the score we are not going to copy

Rotation restarted at 1 and 2. Their sites refuse this network, so this round is from search, and
anything I could not confirm twice is marked as unconfirmed rather than written down as fact.

- **Coinbase.** The one concrete thing it shipped this year that touches us: a per-account
  **Security Checkup with a security score** (its own blog, 10 November 2026), under a consumer
  protection series. Third-party reviews still rate it the easiest large exchange to trust because
  it is a public company with audited reporting, while noting it is behind the proof-of-reserves
  leaders on exchange-wide solvency.
- **Binance.** Still the strongest at the dated, checkable snapshot: a proof-of-reserves taken at a
  stated moment, with a zero-knowledge proof over it, re-taken after an incident. Reports of an
  October 2026 security incident and the re-snapshot come from community posts, not primary
  sources, so they are recorded here as unconfirmed.
- **What they do better than FTM.** Both publish a solvency statement about the whole company that
  an outsider can check. FTM publishes every trade, which is a different and in some ways harder
  promise, but it says nothing about whether FTM itself is sound.
- **What FTM does better.** Every trade of the live account is public the same day, with the
  account size and the risk profile behind it, and a member's own figures are the same time-weighted
  calculation as the public ones. Neither of them lets you download the trades behind a headline
  figure. FTM does.

**Idea 1, already ours: the security screen.** Checked before building anything: FTM already has
"Your devices" in the account menu on both products, listing each device with where and when, which
one you are on, and whether it was confirmed, plus signing out everywhere else - with the API behind
it (`login-alert` op list / signout_others) and a test (`.github/tests/devices.js`). Nothing to build.

**Idea 2, deliberately NOT taken: the score itself.** Coinbase can put a number on an account
because it has a dozen switches to count. FTM has two or three real ones. A 1-10 score over three
inputs is invented precision dressed as a measurement, and this file's own rule says never offer a
figure we cannot compute honestly. FTM shows the real thing instead: your devices, where, when, and
one action. Recorded so a later round does not re-propose it.

**Built today instead** (from the review, not the benchmark): the Portfolio - the first screen a
member lands on - was calling `Number.prototype.toLocaleString` 972 times to draw itself, 149 ms of
blocked main thread on a cheap phone, because each call builds a fresh Intl formatter inside the
browser. `F.moneyIn` was the worst: on top of the number it built a whole currency formatter on
every call just to read one symbol. Formatters are now built once and kept (`F.nfmt`, `F.csym`):
**972 calls and 149 ms became 2 calls and 5 ms**, with 3,436 comparisons across all 49 languages and
six currencies proving not one figure changed. This is the same root cause fixed on the trust engine
this morning, applied where it also lived. Test: `.github/tests/app-formatters.js`.

**Also found today, and worth more than either idea.** `data/changes.json` is the record the Monthly
Letter is written from. 41 entries from 17-19 December had been written as `{on, what}` instead of
`{date, text}`. `reach.js` read them; `letterAuto.js` filtered on `c.date` and `c.text` and dropped
every one. The letter customers get on 2 January would have been missing the day's music, Sub-Earn
stars, the Portfolio, the 2030 goal, the 5,000 ceiling and the three ways to pay for a prop account.
The entries are rewritten, both readers now take either shape, and
`.github/tests/changes-shape.js` keeps one shape so the next writer who invents a key name fails in
CI instead of quietly emptying a letter. December now has 296 changes for the letter to draw on
instead of 255.

**Measured and closed, so no later round chases it again.** The CPU profile of performance.html
showed `css()` at 3% of samples, and it does call `getComputedStyle` on every call. Measured
properly: 2.23 us live against 0.13 us cached, over 6,479 calls a load - about 14 ms. Not worth a
cache and its two invalidation paths (the dark-mode media query and `data-theme`). The lead is dead.


### 25 December 2026 (daily review): AQR and Point72, and the record a sceptic can take away

Rotation positions 19 and 20, which closes the first full circuit of the list. Sources: web search only;
neither firm's site is on this session's allowlist, so this is search-summary level, not a page-by-page
read. Figures are as reported, not verified by us. Built In's pages on Point72 are, by their own note,
generated summaries not reviewed by the firm - weak evidence, and treated as such below.

**AQR Capital Management.** What they do better, and it is the strongest single habit found in this whole
rotation: they give the data away. The AQR Data Library publishes the return series behind each of their
papers as downloadable files, free, monthly and in some cases daily, updated with about a two-month lag.
They are also plain about what the data is not: simulated factor and portfolio returns from the papers,
not live fund returns, and the entire history is restated whenever a vendor corrects an error. Their
backtest exhibits state what they are net of - transaction and financing costs - and what they are gross
of - management and performance fees. So a reader can ask "net of what?" and "can I check it myself?" and
get an answer to both.

What FTM does better: our record is per TRADE, not per month, and it is the real test of the product we
actually sell rather than a factor study. No account, no minimum, no two-month lag, and the whole thing is
public to anyone.

Idea taken, and it is the next build: FTM already publishes every trade - 8,572 of them for All in one,
$10k, Growth - as monthly files under /data/trades/, and the trust engine draws them one month at a time,
but only after a visitor picks a month. There is no way to take the record away. A "Download every trade"
button in section 5 of each market would assemble the whole seven years for the chosen market, account
size and risk profile into one file a person can open in a spreadsheet and add up for themselves. It
publishes nothing new - it is the same data the page already serves at those URLs - so it needs no owner
decision. It needs about 16 new strings in all 49 languages, which is why it is written down here as the
next build rather than done today: today's hour went to a larger error found while reading the page as a
German visitor (see docs/sales-log.md, 25 December, afternoon).

Second idea, which does need the owner and is already on the proposal list: AQR says what its figures are
net of. Ours are gross of the subscription and nothing on the site says so.

**Point72.** What they do better: their public site is about people, not performance. Careers is the front
door - student and early-career programmes, intern spotlights, recruiter interview tips, a case
competition, the benefits they pay for. A firm that will not publish its returns sells its bench instead,
and it does that properly. The hard numbers it does give carry a date.

What FTM does better: we can do the thing Point72 cannot, which is publish the record itself. And our
people are already named: the board, the team, Follow The Market Ltd, Company No. 7309997, trading since
2021.

Nothing built from Point72 today. Its lesson is the mirror image of FTM's position - it sells the bench
because it cannot sell the record, and we can - so the right answer was to spend the day making our record
readable rather than adding more about us.

**Rotation complete (1-20).** The next daily review starts again at 1, Binance, looking for what changed.


### 22 December 2026 (daily review): Man Group and Elliott, and the figure that carries a date

Rotation positions 17 and 18. Sources: web search only; neither firm's site is on this session's allowlist, so this is
search-summary level, not a page-by-page read. Figures are as reported, not verified by us.

**Man Group (Man AHL, now Man Systematic).** What they do better: they publish strategy-level returns in quarterly
trading statements, stated net of management and performance fees, and a distributor document breaks a year's result
down by SOURCE rather than giving one number. A reader can therefore ask "net of what?" and "from where?" and get an
answer. What FTM does better: our record is per trade and public to anybody, with no account, no minimum and no
quarterly wait. Idea taken: a figure means little without the frame around it. FTM's headline figures are gross of the
subscription, and nothing on the site says so - a proposal for the owner, because it touches the published claims.

**Elliott Management.** What they do better: one hard figure with a date on it ("approximately $80.3 billion as of
June 30, 2026"), and each argument published as its own standalone, linkable document rather than buried in a site.
What FTM does better: we publish results, not positions. Idea taken, and BUILT today: every figure in the band under
our hero was either a 2030 goal or the founding year - nothing said FTM is trading right now. A stranger from TikTok
read three numbers, two of which are openly not real yet. The live proof line fixes that.

**Built: the live proof line (see docs/sales-log.md, 22 December).**

### 14 Dec 2026 (daily review): Renaissance Technologies and Millennium, round four - the number a sceptic already carries
Rotation positions 13 and 14. Sources: web search only; neither firm's site is on this session's allowlist, so this is
search-summary level, not a page-by-page read. Figures are as reported by the press, not verified.

- **Renaissance: nothing new, fourth round running.** No 2026 figure for RIEF or RIDA could be found; the most recent
  reported numbers are still October and November 2025 (RIEF -14.39%, then +12.65%, ending 2025 up 2.34%). Medallion
  stays closed and unpublished. Their shop window has not changed in four rounds: there is nothing to study.
- **Millennium: +0.9% in November 2026, +6.6% for the year, on about $95bn** (Hedgeweek / Business Insider, 3 Dec 2026;
  "a person close to the firm", as always). Point72 +2.4% in November and +11.2% for the year.
- **What they do better:** nothing in presentation. Every figure for both firms still reaches the public through
  "people familiar", never from the firm.
- **What FTM does better:** FTM publishes every master trade the same day, with dates, on a page anyone can open
  without an account. Neither firm lets anyone check a single trade.
- **The honest thing this round taught us, and it is not comfortable:** a visitor who reads the financial press carries
  a number in their head - the best-regarded funds in the world report high single digits a year, and that is a good
  year. FTM's headline is a backtest at +132,410% and 95-183% a year. To that visitor the headline does not read as
  ambitious, it reads as impossible, and nothing on the first screen tells them why FTM's figure is a different kind of
  number from Millennium's (a backtest of a fixed-rule machine on one account at a chosen risk level, not a $95bn fund
  that moves the market it trades in). This is not an argument for smaller figures - the owner has decided them, they
  are real backtest results and they stay. It is an argument that the proof has to be reachable at the moment the doubt
  appears, not nine screens later.
- **Idea 1 (recorded, the owner's call):** a plain line that frames the figure against what a big fund can do and why
  the two are not comparable. Wording about results is his decision, so it goes on his list, not into the page.
- **Idea 2, tested and dropped:** "make the proof reachable from wherever the doubt starts" turned out to be
  already done. Measured on the live homepage: 31 places show a backtest figure, 59 links point at the trust
  engine, and all but one figure has a link to the record within a few elements of it (the exception is a
  decorative mock ticket inside a step illustration, where a link would only clutter the drawing). Recorded so
  the next round does not build what exists.

Built this round: not from these two names - Renaissance publishes nothing, Millennium's lesson is the owner's
to decide, and the proof links already exist. What was built came from the review itself: the Get started panel
now fits a short phone. Details and measurements in docs/sales-log.md.

### 12 Dec 2026 (daily review): Bridgewater and Citadel, round four - who gives something away before you sign up
Rotation positions 11 and 12. Sources: web search over each firm's own site and press coverage; their hosts are not on
this session's allowlist, so this is search-summary level, not a page-by-page read. Honest first: **for Bridgewater
there is nothing public-facing to study this round.** Nothing in 2026 points to a retail product, a site rebuild or a
transparency policy; the only governance item is the Brunei Investment Agency taking just under 20% of the parent
holding company in August 2025, and everything else that is public about them is other people's 13F scrapers, not
anything Bridgewater chose to publish. Three rounds running, the verdict is the same: they publish essays, not
products, and there is nothing in their shop window for FTM to learn from.

- **Citadel Securities: a dated, free, data-backed series aimed at the small investor.** Their "Retail Detail" and
  market-structure pieces are published openly on their own site with no account and no email wall - e.g. "The Toolkit
  Expands" (July 2026) reporting a record $6.7bn of retail options premium a day on their platform, and a 1H 2026
  market-structure report built on their ~35% share of US-listed retail volume. They do not sell anything in these
  pieces. The firm that has the least need to court small investors publishes the most for them.
- **What FTM does better:** everything Citadel publishes is *about* retail investors in aggregate; nothing lets a
  reader check it. FTM publishes every single trade of its own machine, with dates, on a public page, which is a
  stronger claim than any market-share statistic - and the one thing a sceptic can actually verify.
- **What they do better:** cadence and findability. Their pieces are dated, titled for search, and each one stands
  alone, so they accumulate into a body of work. FTM's equivalent writing (the monthly Letter) goes to members by
  email; a first-time visitor from a search engine has no way to land on it.
- **Idea 1 (same pattern as Deriv's TradersView, 10 Dec):** give the monthly Letter a public, dated page so the work
  FTM already does each month is findable and shareable without an account. Needs the owner: the Letter carries
  figures, and publishing it publicly is a decision about claims.
- **Idea 2:** nothing to take from Bridgewater. Recorded so the next round does not spend time looking again.

Built this round: nothing from these two names. Bridgewater publishes nothing to learn from, and the one
Citadel idea (a public dated page for the monthly Letter) carries figures, so it is the owner's call and is on
his list. What was built instead came from the review itself: the three busy-section pictures (190 KB) were
being downloaded by every visitor even though they sit 4.3 phone screens down, because a load-event fallback
overrode the observer that was meant to defer them. Details and measurements in docs/sales-log.md.


(Each entry: date, name, what they do better, what FTM does better, ideas for FTM, built yes/no.)

### 9 Nov 2026: Binance, eToro, Revolut, Bridgewater, Man Group
(binance.com and etoro.com were blocked by the session network; these findings come from help-centre articles, press releases and reviews.)

**They do better**
- Binance: one written PnL formula on every screen, and Proof of Reserves.
- eToro: a 1-10 risk score, a benchmark comparison and a "stats updated" stamp.
- Revolut: a documents hub (monthly statements), alerts at each 10% loss, and very clean cards.
- Bridgewater: principles and research build trust.
- Man Group: factsheets in a fixed format.

**FTM does better**
- Deposit and withdrawal markers on the balance chart.
- Calendar, statement and performance in one place.
- 50 languages on the web.
- Live public results.

**Built today**
- "How we count" tips on every dashboard figure.
- Show more / Show less lists.
- Profit by period card.
- Redesigned balance chart.

**Next, ranked**
1. Monthly statement PDF. BUILT 9 Nov (Accounts > Account activity > Download statement).
2. Freshness stamp ("updated Xs ago").
3. Risk gauge 1-10 next to the chosen profile (engine figure).
4. Factsheet strip: month, YTD, 12m, annualised, best and worst month.
5. "Verify my account" card with a history checksum (engine).

### 9 Nov 2026 (afternoon): design critique of the client area against Robinhood, Revolut and Trading 212
**Built**
- Price scale on the right of the balance chart.
- Even 24px spacing between sections.
- Open-positions empty state.
- Segmented risk scale.
- Phone fixes on Performance and Calendar.
- Risk gauge.
- Instant load.
- Fast connect.
- Face ID login.
- Statement PDF.

**Kept by owner choice**
- Win-streak circles.
- Red call-to-action buttons.

**Next candidates**
- One compact card for free accounts in place of three half-empty ones.
- A true minus sign (−) in all figures.
- Merge the four statistics cards into one "Full statistics" card (folded on phone).
- Show open positions right under the hero when there are any.

### 10 Nov 2026: Interactive Brokers, Coinbase
- Interactive Brokers (PortfolioAnalyst): better than FTM: compares the account with up to 3 benchmarks (S&P 500 total return, world indices), toggles time-weighted vs money-weighted return, GIPS-style method, downloadable reports. FTM better: one-tap, phone-first, live trades on the chart, plain language, every figure checked automatically.
  Ideas: (1) compare the balance % with a market on the same chart (BUILT 10 Nov: Gold / US Tech 100 / Bitcoin, real daily prices from FTM's feed); (2) a money-weighted return next to the time-weighted one, explained in one line; (3) a quarterly PDF report with benchmarks.
- Coinbase: better than FTM: one big balance with a time-frame graph, per-asset "Portfolio %", net invested vs return explained simply. FTM better: true time-weighted %, drawdown, risk level, trade-by-trade history, sessions and calendar.
  Ideas: (1) "net invested" (deposits - withdrawals) shown beside total return on the blue card; (2) per-market share of the balance (by market card already shows trade share).

### 11 Nov 2026: Robinhood, Charles Schwab
(robinhood.com and schwab.com do not resolve from the session network; findings come from their own help and guarantee pages found by search.)
- Robinhood: better than FTM: one very simple portfolio chart (today's return in money and %, quick time spans), annualized returns shown for periods of 1 year or more on managed "Strategies", comparison with a market benchmark, return method named (Modified Dietz). FTM better: true time-weighted chaining from every closed trade, drawdown and risk level from the engine, trade-by-trade history, calendar, sessions, per-period statistics pop-ups, any display currency, 49 languages.
  Ideas: (1) average yearly return for periods of a year or more, with the method explained in one line (BUILT 11 Nov: "Per year (average)" + "Time-weighted…" note in every period pop-up); (2) a one-tap "share my result" card for the Community (nickname + %, no amounts).
- Charles Schwab: better than FTM: a written Satisfaction Guarantee (refund of eligible fees if a client is not satisfied, limits stated plainly), corporate fact sheet with size and client numbers, daily monitoring and automatic rebalancing explained simply. FTM better: live, per-trade transparency; every figure straight from the broker statement; instant client area on phone.
  Ideas: (1) an "FTM promise" page: REJECTED by Gospel (12 Nov): subscriptions are not refundable and FTM makes no guarantees; (2) a one-page FTM fact sheet (members, markets, live since, figures from the engine).

### 12 Nov 2026: Deriv and Binance (deep dive, owner's request)
(deriv.com and binance.com are blocked from the session network; facts come from their own help, FAQ, blog and API pages found by search.)
- Binance Copy Trading: lead-trader profile with ROI, PnL, max drawdown, win rate, AUM, Sharpe (hidden under 30 days), copiers, "Historical Copier PnL", "Mock Copiers", 7/30/90-day windows, compare tool; copier stop loss (trigger, not floor); Portfolio Insight (7D/1M/3M/1Y PnL, net of deposits); anti-phishing code in emails; 3 beginner tasks after verification.
- Deriv: Trader's Hub with real/demo switch and Total assets; transfers with 25/50/75/100% quick picks; payment methods by country with limits and times; withdrawal status stages; help centre search, live chat 24/7, WhatsApp, community; trust strip (since 1999, 3M+ customers, Trustpilot 4.4). Deriv copy trading uses cTrader Copy (ROI, max equity drop, profit factor, investors).
- FTM better: true time-weighted chaining from every closed trade (stronger than Binance's max-base-balance ROI), engine drawdown with risk-profile range, calendar, sessions, per-period pop-ups, any display currency, 49 languages, Face ID.
- Ideas (existing data): (1) "What if you had joined" calculator on the master's real history for free members (Binance Mock Copiers) — BUILDING 12 Nov; (2) share card of your result (% only) for the Community; (3) trust strip with provable live numbers (members copying, years of track record, trades copied); (4) anti-phishing code in every FTM email; (5) security checklist (Face ID on, KYC done, anti-phishing code) as "3 of 4 done"; (6) help box searches the troubleshooting list first, then Ask here, then a person; (7) "How to fund your MT5" guide by KYC country.
- Ideas needing FTM ENGINE: members' median real result (Historical Copier PnL), Sharpe ratio, "pause copying if my equity falls X%", connection-health notices (password changed, balance below minimum, idle).

### 12 Nov 2026 (daily review): Fidelity and IG
(fidelity.com and ig.com are blocked from the session network; facts come from their help/glossary pages via search and from reviews: NerdWallet, Bankrate, SmartAsset, ForexBrokers, FXEmpire, App Store. Logged-in dashboards not seen.)
- Fidelity better: two returns side by side (time-weighted for the strategy, money-weighted "personal rate of return") with a plain explanation of the difference; goal tracking with monthly progress reports; risk questionnaire and sample portfolio before sign-up; trust from scale and named people (coaches over $25k); one "full view" of all accounts.
- IG better: hard trust facts (segregated client money, named regulators, ~50 years, FTSE 250, a "what we do with your money" page); Trade Analytics unlocked after 10 closed trades; price/event alerts by push, SMS or email per alert; free Academy courses with quizzes and a demo account. IG has no native copy trading.
- FTM better: live detail (daily P&L calendar, sessions, live charts, drawdown against the profile's range), fully automatic sized copying, community, leaderboard and "What if" calculator, any display currency, 49 languages, Face ID, an assistant that knows every solved problem.
- Ideas: (1) DONE 12 Nov (Risk level card: gold 'Now' ring and line from the engine's current_drawdown_pct, usual / deeper / smaller than the profile's range) calm drawdown context on the dashboard: how far below the highest balance the account is now, against the profile's normal range, so members understand an expected dip instead of panicking (existing engine data); (2) goal tracker (target balance and date, ahead / on track / behind) with a monthly progress email; (3) "Your return" money-weighted next to the time-weighted % (engine: cash-flow dates); (4) alerts by push/email: drawdown near the top of the range, new highest balance, copying stopped or MT5 disconnected (engine: connection-status event); (5) "Learn FTM in 10 minutes" lessons with a one-question check.

### 13 Nov 2026 (daily review): Citadel and Renaissance Technologies
(citadel.com, citadelsecurities.com and rentec.com do not resolve from the session network; facts come from search snippets of their pages, Wikipedia/MarketsWiki, Bloomberg coverage and the rentec careers brochure.)
- Citadel better: one calm identity sentence plus who trusts them; very few numbers, each footnoted with source and date ("#1 US retail market maker, ~35%[1]"); authority through research notes ("Retail Detail"); a strong people/technology story.
- Renaissance better: extreme restraint (no performance marketing at all); one unforgettable identity line ("run by scientists"); authority from people and method; publicly lists its real web addresses to stop impostors.
- FTM better: radical retail transparency (every member sees live time-weighted results from every closed trade, drawdown against the profile range); open to everyone, 49 languages, Face ID, community. Neither firm shows anything to the public.
- Ideas: (1) every headline figure (+98,644%, 54-176% a year) gets a small footnote mark linking to one "How we measure" page with the data period, method and an "as of" date (engine: per-figure as-of timestamp and closed-trade count); (2) a three-sentence "How FTM MACHINE thinks" (rules, sizing to balance and profile, risk caps), no figures; (3) an "Official FTM channels" note (real domain, email sender) against copy-cat scams; (4) a short monthly market note per market, written for people.
- Built today instead (from the 12 Nov full-site audit, affects every phone member): DONE 13 Nov, phone tab bar keeps the open tab in view with a gold line under it.

### 14 Nov 2026 (daily review): Millennium Management and D.E. Shaw
(mlp.com and deshaw.com do not resolve from the session network; facts from search snippets of their pages and press: Hedgeweek, Bloomberg, Institutional Investor.)
- Millennium better: one purpose sentence repeated everywhere ("managing risk is central to what we do"), so risk discipline is the brand; explains its structure as a system (independent teams inside one central risk framework); a recurring people series; calm, no figures on the site.
- D.E. Shaw better: a concrete identity ("investment and technology development firm", 700+ engineers, open-source code); a dated origin story and named leadership; science-first wording; outside validation (press archive, awards).
- FTM better: every member sees their own live time-weighted results and drawdown against their profile's stated range; a live, personal product (Face ID, phone notifications, leaderboard, community, 49 languages). Both firms show the public nothing.
- Ideas: (1) a calm "How FTM manages risk" section: sizing to balance and profile, the normal drawdown ranges, what happens when a range is passed (process, not a warning), with a live "within range" status per market (engine); (2) a "Built by FTM" panel: uptime, copy speed (95 s from Add account to a trade open at the broker), trades copied, each with an "as of" date (engine); (3) a dated milestones timeline.
- Built today (from the 12 Nov audit): DONE 14 Nov, money never shows "-0" or "+0" (tiny results show cents, zero has no sign), in every figure and the phone calendar.

### 15 Nov 2026 (daily review): Two Sigma and AQR
(twosigma.com and aqr.com do not resolve from the session network; facts from search snippets of their pages, AQR Insights/Data Library/Learning Center, Venn by Two Sigma, and press: Bloomberg, Institutional Investor, ThinkAdvisor, the SEC release.)
- AQR better: teaches first (a plain learning centre that explains the method in one line before any figure); argues openly against its own approach ("Fact, Fiction and Factor Investing", data-mining papers); candid letters in bad years; a free data library so outsiders can check the numbers.
- Two Sigma better: presents itself as a science and technology firm (research, engineering blog, open source); explains risk drivers in plain words (Venn "factor lens"); calm, no headline returns. Warning sign: the SEC fined it $90M in Jan 2025 for model flaws known since 2019 and fixed only in 2023, so model oversight is now judged in public.
- FTM better: ordinary people see live results per account and per market; 49 languages, phone-first, for everyday people. Neither firm shows the public any live result.
- Ideas: (1) a public "Model changes" log on the trust engine (date, what changed, why), each result tied to the strategy version that produced it (engine: strategy version tag on each deal); (2) "When FTM has a bad month": past worst stretches, time to recover, what the machine did (engine: drawdown start, trough and recovery dates); (3) a short "Myths about automated trading" explainer answering curve-fitting with FTM's live-versus-backtest comparison.
- Built today (from the 12 Nov audit, public performance page): DONE 15 Nov, promo cards show one slide at a time (no overlapping text on phones) and big figures with thousands separators (+3,658%, not +3658%).

### 16 Nov 2026 (daily review): Elliott Management and Point72
(Neither firm's own pages came up in search from the session network; facts from point72.com (What We Do, Point72 Academy, AUM footnote) and press coverage of Elliott: Institutional Investor, The Deal, interviews with Jon Pollock.)
- Elliott better: public letters that are sharp and data-rich, with a concrete target and a date (e.g. "$9+ free cash flow per share in 2026"), and one repeatable, explained process ("a three-pronged test"). People know what Elliott will do and why.
- Point72 better: every headline number carries a footnote that defines exactly what is counted (its AUM figure explains which assets and funds are in it); it teaches (Point72 Academy: basics of finance, research, market behaviour) before it asks for trust.
- FTM better: live results per member account, open to the member every minute; people can see each other on the leaderboard; phone-first, 49 languages. Neither firm shows outsiders a single live figure.
- Ideas: (1) every figure explains itself with a precise definition, Point72-style footnote (built today); (2) a short monthly "Letter from FTM" in the Staff console, Elliott-style: what FTM MACHINE did this month, the figures, what changed and why, one concrete focus for next month; (3) "FTM Academy" in Ask here and Community: five two-minute lessons (drawdown, risk profile, why account size matters, time-weighted return, how copying works).
- Built today: DONE 16 Nov, every dashboard figure shows a small ⓘ (hover on laptop, tap on phone) with its exact definition; "Profit this year" now says it is time-weighted (deposits and withdrawals do not change it) and "Max drawdown" that it is measured on the closed balance, matching how the engine calculates them. All 49 languages.

### 17 Nov 2026 (daily review): Binance and Coinbase, round two (what changed)
(Their own sites are blocked from the session network; facts from search: Binance's monthly Proof of Reserves reports (45th report, 1 Aug 2026 snapshot; October snapshot with Merkle tree plus zk-SNARK), Coinbase's official status page (Statuspage, ~99.6% uptime over 90 days per trackers) and its Q4 2025 shareholder letter.)
- Binance better: proof on a schedule. Every month a dated snapshot, a reserve ratio per asset (e.g. BTC/ETH 100.25%) and a tool for each user to check their own balance is included. Trust comes from proof anyone can verify, not from claims.
- Coinbase better: a public status page with every component, 90 days of history as bars and incident notes; plus a quarterly letter with hard numbers, including bad quarters (Q4 2025 net loss stated plainly).
- FTM better: every trade of the master account is published the same evening (FTM news + email since today), live per-member figures, a monthly letter that writes itself from engine figures; neither shows a member their own live result trade by trade.
- Ideas: (1) public Service status with 90 days of hourly checks per FTM service (built today); (2) "Check it yourself": from a daily result post, open the same day in your own Calendar to compare your account with the master, trade by trade; (3) a quarterly page of FTM's own key numbers (members, accounts, money under copy), stated plainly, good or bad.
- Built today: DONE 17 Nov, Service status (footer and Customer support menu): six FTM services, whether each runs now, uptime and a 90-day bar per service with a tip for every day, from the hourly watchdog; laptop and phone, 49 languages. Also fixed: the GitHub checks had been red since 16 Nov only because GitHub moved its machines to Ubuntu 26.04; pinned to 24.04.

### 18 Nov 2026 (daily review): Interactive Brokers and Robinhood, round two (what changed)
(Their own sites are not reachable from the session network; facts from search: IBKR PortfolioAnalyst release notes via fxnewsgroup / Business Wire (money- vs time-weighted toggle, Tax Planner, Ask IBKR AI), Robinhood support pages (device approvals, device monitoring, 2FA for new devices).)
- Interactive Brokers better: depth of reporting (performance by sector and region, tax planner, an AI that answers questions about your own portfolio); a client can switch between money-weighted and time-weighted returns.
- Robinhood better: security you can see and control. A sign-in on a new device must be approved from a device you already use, and the account shows which devices are signed in.
- FTM better: every FTM figure is one shared time-weighted calculation from the engine, with a definition on every figure; statements in 50 languages with any date range (since today); a daily result email of your own account; the new-device email with a one-tap "This wasn't me".
- Ideas: (1) Your devices: see where the account is logged in and sign the others out (built today); (2) Ask here answers questions about the member's own account from engine figures ("how did I do in October?"), IBKR-style but in 50 languages; (3) approve a new device from a device already logged in (needs a login step on the new device; later, together with the QR login task).
- Built today: DONE 18 Nov, account menu > Your devices: every device the account is logged in on (this device first and marked, approximate place, last activity) and "Sign out all other devices", which revokes their sessions on the server and on the website and forgets them, so they need the password (and trigger a new-device email) to come back. Laptop and phone, 49 languages, tests in notifications.js and devices.js.

### 19 Nov 2026 (daily review): eToro and Charles Schwab, round two (what changed)
- Note: both sites refused automated fetching from the review machine; the verdict is from their own published pages, help articles and press releases found through search.
- eToro does better: every copied person has one stats page in five clear cards (performance, risk, copiers, trading, extra), monthly and yearly returns side by side, a 1-10 risk score with a 12-month history, and the line "stats updated daily at 00:00 GMT"; live alerts when a copied person opens or closes a trade. Weak: two of its own posts describe the monthly return differently (chained vs deposit-weighted), and the drawdown window is not stated consistently.
- Schwab does better: a short daily "what moved" summary at the top of the account page (May 2026), a performance report against a market index, trusted-device management and a public security guarantee. Weak: its home value chart moves with deposits and withdrawals, so people read cash moves as gains (third-party criticism); no public page explains how returns are calculated.
- FTM does better: one time-weighted method everywhere and stated on every figure (deposits never count as profit), engine figures only, drawdown measured one way (closed balance) with the profile's normal range, a daily result email per member, 50 languages, and as of today a comparison line against 12 markets.
- Ideas: (1) a "Last trading day" strip at the top of the dashboard: the day's result and %, trades and wins, best and worst trade, a badge when the account reached a new highest balance, one tap to that day's trades (built, then removed: duplicate of existing sections); (2) a consistency card: winning weeks %, average holding time and trades in the last 12 months, with an "updated" time; (3) a risk history: the engine's monthly closed-balance drawdown for the last 12 months against the profile range (needs the engine to send it per month).
- Built and REMOVED 19 Nov at the owner's request (it repeated what the sections below already show; do not add summary strips that duplicate existing sections): dashboard "Last trading day" (or "Today so far") strip from the engine's closed trades: net result, the same time-weighted % as the Calendar, trades and wins, best and worst trade, "New highest balance" when the engine's peak date is that day, and "See the trades" opens that day in the Calendar pop-up. Laptop, phone, small phone; 49 languages; test last-day.js.

### 20 Nov 2026 (daily review): Fidelity and Deriv, round two (what changed)
- Note: both sites are not reachable from the review machine; verdict from their own help, newsroom and release-note pages found through search, plus press. Complaint items are user reports, not verified.
- Fidelity does better: explains its return methods in plain words (money-weighted "personal rate of return" vs time-weighted) and splits a balance change into market result and the client's own deposits/withdrawals; small but useful 2026 app updates (security checklist, position search and filters, one documents hub, custom date ranges); a written guarantee against unauthorised account activity. Weak: repeated login/app outages in April 2026 with no published cause; its personal return is labelled "an estimate only".
- Deriv does better: ships fast (free AI market-analysis site June 2026, indices on TradingView July 2026); Deriv Bot has a plain stop-loss setting; copy-trading help tells people to judge by realised return and drawdown; help in many languages. Weak: many withdrawal complaints logged by third parties; its bot offers Martingale as a quick strategy; bot results are only a win/loss total.
- FTM does better: one time-weighted method from the engine on every figure with its definition, statements with opening balance, deposits, withdrawals, trading result and closing balance for any period in 50 languages, "Updated N min ago" on the figures, a daily result email per member that now explains a day with no trade, and the full month shown day by day (red days included) on every losing day.
- Ideas: (1) a "balance bridge" per period (start + deposits − withdrawals + result = end): already in Statements, so not added to the dashboard (owner rule: no duplicate sections); (2) member-set alerts (daily result, unusually large trade) by email/push in their language: daily result email and trade-in-profit push exist; a drawdown alert would be a risk message outside the footer/terms, so it needs the owner's decision first; (3) a public incident note with cause and fix whenever engine data is late (FTM already shows "Updated N min ago" and has a status page; an incident line on the status page is a small next step).
- Built today: DONE 20 Nov, open positions on the dashboard became a right-to-left ticker with every open trade (owner's request), figures never auto-shrunk inside it, layout and figure-fit checks taught that the ticker scrolls on purpose (they had turned the button tests red). Laptop, phones, small phones, enlarged text: layout and figures-fit green locally.

### 21 Nov 2026 (daily review): IG and Revolut, round two (what changed)
- Note: ig.com is not reachable from the review machine; IG verdict from IG help pages and press found through search. Complaint items are user reports, not verified.
- IG does better: one new all-in-one app with every position from every account in one view and swipe-to-edit; Trade Analytics on the member's own history after 10 closed trades. Weak: the new app still lacks price alerts, demo and some account types with no dates; login outages on 10 May and 24 Aug 2026, and its status page showed "operational" while clients could not sign in.
- Revolut does better: start from €10, automatic recurring top-ups, ISA and UK ETFs, private-market funds in the EEA (July 2026), Revolut Ventures announced for 2027; monthly statements in the app. Weak: robo-advisor reporting unchanged and basic; many frozen-account complaints with slow, unexplained answers.
- FTM does better: engine-exact time-weighted figures, statements for any period in 50 languages, daily result emails (including why a day had no trade), live open-positions ticker, a calendar of green and red days, and a status page driven by the hourly automatic checks (not set by hand).
- Ideas: (1) say plainly what went wrong on the status page, so it never looks green while something failed; (2) an insights card after N closed trades (best weekday, average holding time) from the engine's history; (3) a "why" card when an account is paused or under review, so members are never left guessing.
- Built today: DONE 21 Nov, Service status now lists "Problems in the last 14 days" (date, service, how many hourly checks failed), newest first, or "No problems found"; from the same hourly record that draws the 90-day bars, all 50 languages, laptop and phones, test service-status.js extended.

### 22 Nov 2026 (daily review): Bridgewater and Citadel, round two (what changed)
- Note: verdict from their own public pages (Bridgewater Research & Insights, In the News) and press (Bloomberg, Hedgeweek, CNBC via Reuters/AOL); performance figures for Citadel are secondhand reports, not verified.
- Bridgewater does better: publishes its thinking openly and often (2026 pieces on "modern mercantilism and AI", inflation risks, a stated outlook for the year), so clients understand the WHY behind positioning; leaders explain decisions in public talks. Weak: the strategy itself stays a black box, and client retention became a public problem for the CEO.
- Citadel does better: writes to clients when something unusual happens (Aug 2026 letter explaining the unwind of a bought portfolio: what, why, how much risk, how fast), and returns profits when it judges capacity is full (about $5bn). Weak: results reach the public only through leaks and press; nothing is shown trade by trade.
- FTM does better: every trade, every day, public and exact from the engine (both firms show nothing comparable); daily result at 6 p.m., profit days and loss days alike; free account to watch before paying.
- Ideas: (1) an "unusual day" note: when a day is far outside the normal range (big loss, big win, many trades) the 18:00 post and the member email add 2 lines on what happened and what the rules did, like Citadel's client letter; (2) a short monthly "how FTM MACHINE sees the markets" piece in the Letter from FTM (rules-based, no forecasts or promises); (3) a public capacity statement is not relevant to FTM (each member trades their own account).
- Built today: DONE 22 Nov, the client-area test that had been red since 21 Nov (and was sending the failure emails) fixed at its root: the test's own reference figure used a balance of zero or less for "Best trade %", which the site rightly shows as 0; rule written in docs/statistics.md, 6,608 checks green locally; social-only changes no longer start the 27-minute test run. Also: every video's first frame is now its cover, so TikTok and YouTube never show an empty cover again.

### 23 Nov 2026 (daily review): Renaissance Technologies and Millennium Management, round two (what changed)
- Note: rentec.com and mlp.com still do not resolve from the review machine; verdict from search results (an mlp.com "Notices: Misuse of Millennium's Brand" page and "mChats" interviews, the UK FCA warning list) and press (Institutional Investor, Bloomberg, Hedgeweek, Realtid, 247wallst). All return figures below are press reports, not verified.
- Renaissance does better: still total restraint and one clear identity (science, method, no marketing). What changed: its funds for outside investors fell sharply in Oct 2025 (RIEF about −14%, RIDA about −16%, then RIEF +12.65% in Nov), and outside money has shrunk by about two-thirds since 2020 (RIEF about $19.6bn in June 2026), while the staff-only Medallion fund keeps strong results. Weak: the famous result is not the one clients can get, and nothing is explained to the public, so clients left quietly.
- Millennium does better: risk clarity as a habit (its "mChats" people series: every portfolio manager should know exactly how much risk capital they have) and brand protection in public: a notices page on misuse of its name, and the UK FCA lists clone firms using Millennium names. What changed: sold about 15% of the firm (about $2bn, Nov 2025) for succession; about $97bn under management; 2026 so far reported as −2.1% in July, flat in September (+8.1% to September), a loss in October.
- FTM does better: the result people see is the result they get: every trade of the master account is public the same day, each member sees their own account with the same time-weighted figures, profit days and loss days alike, in 50 languages. Neither firm shows outsiders a single live figure.
- Ideas: (1) an "Is it really FTM?" window with FTM's official website, emails and social accounts, so copy-cat pages and fake DMs are easy to spot (built today); (2) "Your account next to FTM": the member's own % beside the master's % for the same period, with the reason for any gap (size, start date, profile), so the headline and the member's result never drift apart unexplained (Renaissance lesson); (3) one plain line per risk profile where it is chosen, saying what it means in practice, Millennium-style (needs the owner's wording first).
- Built today: DONE 23 Nov, "Is it really FTM?" (footer > Fraud prevention, which used to open the Terms' "Prohibited Conduct" section, and client area > Customer support > Fraud prevention): the official website, the email addresses, the five social media accounts (same links as the footer), two safety rules and a "Chat with FTM support" button to report a fake. Laptop, phones, small phones, right-to-left languages; all 50 languages; Ask here knows the official channels; test official-channels.js.

### 24 Nov 2026 (daily review): D.E. Shaw and Two Sigma, round two (what changed)
- Note: verdict from press (Bloomberg, Reuters via Boursorama, Fortune, Hedgeweek) and third-party 13F trackers (HedgeFollow, Equibles); Two Sigma published no official 2026 return figures. All figures below are press or third-party estimates, not verified.
- D.E. Shaw does better: steady flagship results (up to about 28% in 2025, ahead of the S&P 500) and a rare, explained capacity decision: it stopped returning profits to clients for 2026 instead of quietly growing. What changed: fees went up again (3% management + 35% of profits, plus a 0.12% technology surcharge on Composite), about $90bn+ committed capital (Mar 2026).
- Two Sigma does better: gives institutional clients a real analytics tool (Venn) to see risk and factor exposure in their own portfolio. Weak: 2026 results are only visible through 13F estimates (about −8% Q1, +12% Q2 on reported holdings), nothing official; no public live figure at all.
- FTM does better: every trade of the live account is public the same day; members see their own account with the same time-weighted figures; one plan price and 0% of the member's profit (already on the pricing page, next to managed accounts and copy trading), against 3% + 35% at D.E. Shaw.
- Ideas: (1) explain the unusual day in public (built today); (2) a member "What drove my month" card: the month's % split by market and by week, Venn-style, from the engine's history; (3) keep the fee contrast short and factual on the pricing page (already there: no new work).
- Built today: DONE 24 Nov, the 6 p.m. post explains an unusual day by itself: social/tools/last24.py flags a day whose result is at least 2× the month's average daily size (and at least 2%), or with twice the usual number of trades; render.js then adds a calm line under the figure ("A bigger loss day than usual (about 2.6× the normal size). Same fixed rules as every day. Every trade is on the next slide."). Normal days show nothing extra. Also today: two new warmer sound styles (afro, house) and conversion-focused stories.

### 25 Nov 2026 (daily review): Man Group and Elliott Management, round two (what changed)
- Note: man.com and elliottmgmt.com do not resolve from the review machine; verdict from search results quoting their releases and press (Hedgeweek, Bloomberg, Investegate RNS, MarketBeat, MarketScreener/Reuters/WSJ). Firm figures marked official come from their releases as quoted; returns are press reports, not verified.
- Man Group does better: audited quarterly reporting that names the losing strategy next to the winning one (H1 2026: AHL Alpha +7.1%, AHL Evolution -3.7%, earnings-call summaries); a deep research library; regulated funds. What changed: record assets (official) $270.9bn on 30 Sep 2026 (from $227.6bn end 2025), H1 core pre-tax profit $297m, a fifth US ETF. Weak: no live or trade-level figures for outsiders; factsheets mostly behind professional-investor gates; some returns only "estimated".
- Elliott does better: long, candid investor letters that explain a lagging year and the risks ahead; a 48-year record. What changed: about $80.3bn (official, 30 Jun 2026); under 2% for the first nine months of 2026 against about 13% for the S&P 500 (WSJ via Reuters, from the letter); an AI research hire. Weak: no public performance at all (outsiders learn returns from leaked letters); fees not published.
- FTM does better: every trade of the live account is public the same day, each member sees their own account with the same time-weighted figures, profit days and loss days alike; one plan price, 0% of profit.
- Ideas: (1) every period shows each market's result separately, losers included, Man-style (built today); (2) an honest "how we compare" line in the monthly Letter: FTM next to an index and cash, said plainly when FTM lags, Elliott-style; (3) a "figures as of" time on every member figure with a "how this is calculated" link (FTM already shows "Updated N min ago" on the dashboard; extend to the period pop-up).
- Built today: DONE 25 Nov, the period pop-up (Performance > tap This week, This month, YTD, All time...) now shows "By market": each market's result for that period as a bar, best to worst, losers included; tap or hover a bar for %, money and trades. Each market's % is its trades' results on the balance at that moment, chained (FTM.metrics().groups in ftm-calc.js, the same history as seg), so the markets chain exactly to the period's %. Tests: figures.js (every market shown, markets chain to the period %), charts-hover.js (laptop and phone tooltips). Also fixed: on phones, tapping a bar in the pop-up lost its tooltip at once (the tap moved focus away); the bars now keep focus, so the details stay.

### 26 Nov 2026 (daily review): AQR and Point72, round two (what changed)
- Note: aqr.com and point72.com pages came only through search results; returns are press reports (Bloomberg, Bloomberg Government), not verified.
- AQR does better: a dated research library that keeps publishing (2026 Capital Market Assumptions, a Total Portfolio Approach piece in Aug 2026), and honest labels on its own figures: a fund page says returns before a 12 May 2026 strategy change came from a different strategy. What changed: assets back near records after a strong 2025 (Bloomberg: about $179bn, "a taste for secrecy"); Morningstar raised its parent rating. Weak: no live or trade-level figures; the openness is in research, not in results.
- Point72 does better: teaching as a habit; the Point72 Academy turned 10 in May 2026 (200+ graduates placed as analysts) with insight weeks in London and Tokyo. What changed: press reported +17.5% for 2025. Weak: performance for outsiders only through the press.
- FTM does better: every trade of the live account is public the same day; members see their own account with the same time-weighted figures, in 50 languages.
- Ideas: (1) every member figure says how fresh it is (built today); (2) a dated "rule changes" note on the trust engine whenever FTM MACHINE's rules change, so results before and after are never mixed up, AQR-style (needs FTM ENGINE to send the dates); (3) "FTM Academy": the five two-minute lessons already planned (16 Nov idea 3), Point72-style, in Ask here and Community.
- Built today: DONE 26 Nov, the period pop-up (Performance > tap a period) now ends with "Updated just now" / "Updated N min ago", the same time as the dashboard, so a member always knows how fresh the figures are. Uses the dashboard's existing text (all 50 languages already). Test: figures.js checks the line is there.


### 27 Nov 2026 (daily review): Binance and Coinbase, round three (what changed)
- Note: binance.com and coinbase.com are not reachable from the review machine; verdict from official page titles in search results (Binance proof-of-reserves FAQ, coinbase.com/blog listings) and press (The Block, TechCrunch, Cryptobriefing, TradersUnion, CrowdfundInsider). Figures are press reports, not verified.
- Binance does better: richer copy-trading controls (press: lead-trader history up to 360 days since Mar 2026; copy all positions or only new ones since Aug 2026) and a monthly proof of reserves where each customer can check their own balance is included. What changed: press reports a suspected hack and paused withdrawals on 29 Oct 2026, then an extra proof of reserves on 2 Nov. Weak: trust hit; lead traders' results are self-selected, not one audited track record.
- Coinbase does better: security taught as a weekly habit ("Consumer Protection Tuesday", a per-account "Security Checkup", 10 Nov 2026) and clear limits for automated trading (Agent Controls: cap trades, choose products, pause, 11 Nov 2026). What changed: a national trust company for custody (9 Nov), a trading competition, options and prediction markets. Weak: a crowded "financial supermarket"; no copy trading; subscription on top of trading fees.
- FTM does better: one master account, every trade public the same day, members see their own account with the same time-weighted figures; money stays in the member's own broker account, pause in one tap; one plan price, 0% of profit.
- Ideas: (1) "Account safety" card: a few yes/no steps (passkey or two-step login on, email confirmed, other devices signed out, broker connected) shown as "3 of 4 done", Coinbase-style, from data the site already has (overlaps 12 Nov idea 5); (2) "Since you joined": the member's own % next to the master's % for the same dates, with 30/90/360-day switches (overlaps 23 Nov idea 2); (3) a monthly dated snapshot of the master account (closed trades, result) members can match against their own trades, Binance proof-of-reserves style, from the existing history.
- Built today: DONE 27 Nov, the client-area test run (red since 25 Nov, sending failure emails) is green again at its root: the 25 Nov staff-console redesign put the section tabs behind a Menu button below 1,349 px, and the Letter test still clicked the hidden tab; it now opens the menu first, as the staff test already did. The affiliate test is updated for today's plan chooser too (the annual checkout link appears only once the chooser opens; the affiliate code still reaches the checkout). No customer-facing change.

### 28 Nov 2026 (daily review): Interactive Brokers and Robinhood, round three (what changed)
- Note: interactivebrokers.com and robinhood.com are not reachable from the review machine; verdict from the firms' own newsroom/support pages as quoted in search results and press (BusinessWire, fintech.global, Finance Magnates, NerdWallet, PYMNTS). Figures are as reported, not verified.
- Interactive Brokers does better: deep client analytics (PortfolioAnalyst: time-weighted returns against benchmarks, tax and retirement planners) and "Ask IBKR", plain-language answers about the client's own portfolio. What changed: AI assistants can draft trades for clients to approve (June 2026), one-click orders in its desktop app, prediction markets (May 2026). Weak: complex for beginners, tools spread over many products.
- Robinhood does better: Robinhood Social (identity-checked profiles that can only post their own real trades, with 1-year and daily results) and Robinhood Strategies, which publishes its result after fees next to the S&P 500, including when it lags (6.4% vs 0.5% behind, 31 Mar 2026). What changed: self-built "Robinhood Agents" that trade automatically (Sep 2026), weekend share trading pending approval, Canada launch. Weak: spread thin over many bets (leverage, tokens), several awaiting regulators.
- FTM does better: one master account with every trade public the same day, the member's own account with the same time-weighted figures, 0% of profit, money in the member's own broker account.
- Ideas: (1) "Ask here" answers from the member's own figures ("my best month", "profit days this month", "my drawdown against my profile's normal range") through FTM.metrics().seg, IBKR-style; (2) the member's own % next to one index for the same dates on the Performance chart, with one plain sentence (overlaps 23 Nov idea 2 and 25 Nov idea 2); (3) a "verified live account" tick on Community cards, opt-in, % only.
- Built today: nothing customer-facing. The posting outage (every Metricool post in the FTM POSTING session waits for an Allow tap; 28 Nov 09:30, 13:00 and stories missed) took priority, and another session is editing index.html heavily today. Next build candidate: idea (1).

### 29 Nov 2026 (daily review): eToro and Charles Schwab, round three (what changed)
- Note: etoro.com and schwab.com are not reachable from the review machine; verdict from the firms' own press releases as listed in search results and press (GlobeNewswire, Business Wire, FX News Group, InvestmentNews, NerdWallet). Figures are as reported, not verified.
- eToro does better: a large social layer (follow and copy named people), an assistant that comments on each member's own portfolio (new app, 7 Jul 2026), goal sub-accounts, and Agent Portfolios where members connect their own automated agent with risk limits (Mar 2026). What changed: Smart Portfolios for US users through a registered adviser (10 Nov 2026); Q3: 4.39M funded accounts, net income down sharply. Weak: copy results depend on a person, not on fixed rules; eToro's own terms warn agent logic can malfunction.
- Schwab does better: scale and long trust as a regulated custodian; plain-language explanations of each client's own performance (May 2026) and a conversational assistant (Sep 2026); clients can connect their own assistant to their accounts (Nov 2026 pilot). Weak: its robo holds 6–22.5% cash and the hybrid tier was shut (Q1 2026); the new tools explain, they do not improve results.
- FTM does better: one rules-based master account with every trade public the same day, the member's own account with the same time-weighted figures, 0% of profit.
- Ideas: (1) "Why my month moved": three exact lines from the member's own engine history (markets that added or took away the most, profit days vs loss days, the largest closed trade), no guesswork (overlaps 24 Nov idea 2 and 28 Nov idea 1); (2) goal labels on the dashboard (e.g. "School fees") with time-weighted progress, display only; (3) "Master vs me": the master's trade next to the same trade on the member's account, with a match score.
- Built today: nothing customer-facing. Posting is still blocked (every Metricool post in the FTM POSTING session waits for the owner's Allow tap; 28 and 29 Nov posts built but not posted). Next build candidate: idea (1), which reuses FTM.metrics().groups from the period pop-up.

### 30 Nov 2026 (daily review): Fidelity and Deriv, round three (what changed)
Sources: Fidelity app "What's new" (fidelity.com/mobile/whats-new-fidelity-app), Fidelity Trader+ launch (businesswire, Sept 2025), Deriv developer product updates (developers.deriv.com/product-updates), Deriv newsroom (brand campaign "Trading for anyone. Anywhere. Anytime."; Deriv One open-sourced), FinanceFeeds (Deriv MT5: 400 global stocks, extended US hours), FXStreet (Deriv TradersView, June 2026).
- Fidelity better: one combined Documents area (tax forms, statements) and month-to-date / year-to-date views everywhere; very calm, plain wording. FTM better: every trade public, live figures from the engine, faster onboarding, nothing to install.
- Deriv better: one clear promise repeated everywhere ("Trading for anyone. Anywhere. Anytime."), a free no-sign-up market page (TradersView) that brings visitors in, and a much wider MT5 market list. FTM better: a done-for-you machine (people do not need to trade), honest loss days, simpler pricing.
- Ideas for FTM: (1) one short promise line repeated on every page, email and post (e.g. "Your account. Our machine. Every trade public."), owner to choose the wording; (2) a public, no-login "today on FTM" market page (sessions, news line, FTM markets) as an entry door from social posts; (3) a single "Documents" place in the client area (statements, receipts, Letter archive) — receipts and statements exist today, they just sit in different places.
- Built today: Client area buttons check fixed at its root (the "day not posted yet" test picked 30 Nov, a date its own sample data had posted; it failed on 29 Nov only); plan chooser answers the last three doubts under Continue (money stays in your broker account, pause or stop any time, 0% of your profit); Growth no longer described as "twice the size" anywhere; sticky Activate button on phones.

### 1 Dec 2026 (daily review): IG and Revolut, round three (what changed)
Sources: IG help centre "What is coming soon to the new IG app" and "What do I need to know about the IG app at launch" (ig.com, undated pages), FinanceMagnates "Five things to know about IG's new all-in-one app"; Revolut newsroom pages on its Robo-Advisor (EEA launch 21 Feb 2024, Singapore Jan 2025, US launch). No dated November 2026 changelog was found for either; ig.com itself is not reachable from the review machine.
- IG better: one app is replacing its separate apps; MT4 and MT5 accounts now sit in the same wallet; swipe to edit a position. Still missing in the new app: price alerts, demo accounts, options, and the SIPP and Smart Portfolio accounts (IG gives no dates).
- Revolut better: automatic investing in a few taps, round-ups of card spending into the portfolio, recurring top-ups, ESG choices; fee 0.75% a year of the balance in the EEA. Weak: reporting on the robo portfolio stays basic (what happened and why is not explained).
- FTM better: every trade public on the master account, the member's own figures exact from the engine for any period, 0% of the profit and no fee on the balance.
- Ideas: (1) "What moved your result": the result, the market that added and the one that took away the most, profit days and loss days and the largest closed trade, for any period, straight from the member's own history (third time on this list: built today); (2) price alerts on the FTM markets in the client area (IG still lacks them in its new app); (3) recurring deposit reminder on payday (Revolut's recurring top-ups), display only, nothing automatic with money.
- Built today: DONE 1 Dec, dashboard card "What moved your result" with its own period drop-down (default this month): result in % and money, the market that added the most and the one that took away the most (time-weighted, FTM.metrics().groups), profit days / loss days, largest closed trade with market and date; "No closed trades in this period." when empty; 49 languages; laptop and phones; test why-card.js checks every item against an independent count of the fixture's trades.

### 2 Dec 2026 (daily review): Bridgewater and Citadel, round three (what changed)
Sources (search summaries; bridgewater.com, citadel.com and hedgeweek.com are not reachable from the review machine): RootData 17 Nov 2026 (Bridgewater Q3 13F), bridgewater.com/in-the-news (28 Oct CEO interview), Bloomberg Government 30 Sep 2026 (Bridgewater AI labour note), AlphaMaven / Hedgeweek early Nov 2026 (Citadel October), ZeroHedge 21 Aug 2026 (Griffin letter).
- Bridgewater better: respected research with a public AI section, a CEO who explains views in public. What changed: Q3 13F (about $23bn, 974 holdings) moved toward AI hardware and energy. Weak: returns are never on its own site, they leak through press "sources" (Pure Alpha 2026 figures differ between reports); Pure Alpha is closed to new money.
- Citadel better: results always framed against peers (October about +1.7%, about 15.3% this year, while Millennium fell; unnamed sources, uncertain); client letters explain risk events. Weak: no published track record, every figure comes from "people familiar".
- FTM better: every master trade public the same day, members' own figures straight from the engine, anyone can join at a public price, 0% of profit.
- Ideas: (1) "Where FTM MACHINE traded this quarter": share of closed trades and of profit by market, with the change from last quarter, on the trust engine (from each closed trade's market); (2) "Your month in context": the member's month %, the master's month % and where the drawdown sits in the profile's range (overlaps 23 Nov idea 2 and 1 Dec "What moved your result"); (3) an automatic weekly note: strongest market, win rate, profit factor, trades, closed trades only.
- Built today: phone layout fix from the review: the music button no longer floats over page content (inside the Activate bar, bottom corner at the footer) and the tucked chat button no longer swallows its taps; the flaky Community chat test step made robust. Next build candidate: idea (1).

### 3 Dec 2026 (daily review): Renaissance Technologies and Millennium Management, round three (what changed)
Sources (search summaries; the firms' sites and the paywalled articles are not reachable from the review machine): Institutional Investor ("Renaissance suffers huge losses October", "Renaissance's public funds stage double-digit comeback November", Dec 2025), Hedgeweek / AlphaMaven / Bloomberg via search (Millennium Sept–Nov 2026), HedgeCo (Nov 2026). Figures are as reported, not verified; no November 2026 figure was found for either firm.
- Renaissance does better: the most respected quant name; its outside funds (RIEF, RIDA) aim at clear targets (beat the S&P 500 with low beta; a fixed volatility target). What changed: nothing new found for 2026; the last reported swing was October 2025 (RIEF −14.4%, RIDA −15.6%) and November 2025 (RIEF +12.7%). Weak: results reach the public only through databases and press; Medallion is closed and unpublished.
- Millennium does better: size (about $95–97bn) and a pod model that cuts losing teams fast. What changed: flat September, −2.3% October (Bloomberg), about +8% for the year to September, more credit pods leaving (6 Nov). Weak: every figure comes from "people familiar"; the client sees a monthly number, not the trades.
- FTM better: every master trade public the same day, the trust engine's 7 years on real ticks per market and strategy, members' own figures straight from the engine.
- Ideas: (1) show, under each market and strategy on the trust engine, its trades, win rate and average trade as text (the data was only in a hover tip, invisible on phones); (2) a "worst month, then what came next" line on the trust engine (needs the All in one monthly series in the data file); (3) a fixed target line like Renaissance's ("aim: profit in every 12-month window"), owner to decide the wording.
- Built today: DONE 3 Dec, idea (1): each market and strategy bar on the trust engine's All in one section now shows "1,649 trades · 51.5% won · average +0.196%" under it, on laptop and phones (360 px checked); test trust-shares.js. The 24-hour Actions check: the only red run (Client area buttons on d5fb70a, 04:16) was already fixed at its root by the next commit; everything since is green.

### 4 Dec 2026 (daily review): D.E. Shaw and Two Sigma, round three (what changed)
Sources (search summaries; the firms' sites and paywalled articles are not reachable from the review machine): Hedgeweek 3 Nov 2026 (D.E. Shaw assets about $125bn, new funds, AI), AlphaMaven 13 Nov 2026 (Composite +15.3% to September), Bloomberg 2 Jan 2026 (2025 results, cash returns paused), Hedgeweek / Bloomberg spring 2026 (Two Sigma March and April), HedgeFollow (13F estimate). Figures are as reported, not verified; no November 2026 figure was found for either firm.
- D.E. Shaw does better: one long-run anchor figure that everyone quotes (Composite about 13% a year since 2001) and steady growth (assets from about $98bn to about $125bn in 2026, new funds, more AI). What changed: Composite about +15.3% to September; fees stay 3% + 35% plus a 0.12% technology charge. Weak: every figure still comes through press "sources".
- Two Sigma does better: publishes a free yearly factor report (Venn) that explains what drove markets, which builds trust beyond its own results. What changed: Spectrum +3% and Absolute Return +3.7% to March while peers lost; its China macro fund fell 7.9% in March; a co-CEO left over governance. Weak: no official results at all; HedgeFollow's 13F estimate (Q3 2026 −0.26%) is not a fund return.
- FTM does better: every master trade public the same day, members' own figures straight from the engine, a public price and 0% of the member's profit (against 3% + 35%).
- Ideas: (1) a short public yearly "What drove FTM MACHINE's year" report (markets, months, profit days vs loss days) from the trust engine data, Two Sigma-style but for everyone; (2) keep one anchor line next to the headline range (95–183% a year, 7 of 7 years) everywhere it appears, as D.E. Shaw's 13% is; (3) a quarterly "where FTM MACHINE traded" note (2 Dec idea 1), still the next build candidate.
- Built today (from the review): client area on laptop and phone, staff console on laptop and phone: leaderboard opens on All time (owner); Best win streak footer never breaks inside a figure; staff Shares totals in several currencies look like every other figure (owner); staff tables scroll on phones instead of being cut, range figures fit, prices stay on screen. Tests: lb-unranked.js, rg-foot-wrap.js (new), staff-area.js. The 24-hour Actions check: 3 red runs were the "element is not stable" tap fixed this morning (b4a3f80); the 4th (3 Dec 21:02) was period-boxes.js reading the page during a slow reload; it now waits until the page is ready. Everything since ddbeaa2 is green.

### 5 Dec 2026 (daily review): Man Group and Elliott Management, round three (what changed)
Sources (search summaries; man.com and elliottmgmt.com are not readable from the review machine): Man Group Q3 trading statement 16 Oct 2026 as quoted by Bloomberg, Yahoo Finance and LSE.co.uk; Elliott's October 2026 letter as reported by the WSJ (via Reuters) and AlphaMaven. No November 2026 figure was found for either firm; figures are as reported, not verified.
- Man Group does better: a fixed quarterly rhythm (record $270.9bn on 30 Sep 2026, $10.1bn net inflows, $5.9bn from performance), with each figure split into where it came from (inflows vs performance, long-only vs alternatives). What changed since 25 Nov: nothing new published; next update with the full-year results. Weak: still no live or trade-level figures for outsiders.
- Elliott does better: says plainly when it lags (under 2% to September vs about 13% for the S&P 500 and about 3% for T-bills) and explains why (defensive positioning, "virtually every alarm bell" ringing). What changed: the October letter's bear-market warning became the public story. Weak: no official public performance at all; outsiders read it through the press.
- FTM does better: every master trade public the same day; members' own figures straight from the engine in 50 languages; one public price, 0% of the member's profit.
- Ideas: (1) split a member's balance change into "from deposits" and "from results" for any period, Man-style (the Statements balance bridge has it; a one-line version on the period pop-up, display only); (2) the monthly Letter shows FTM's month next to cash (T-bill) and one index, said plainly either way, Elliott-style (25 Nov idea 2, still open; needs the owner's wording since it touches result claims); (3) the quarterly "where FTM MACHINE traded" note (2 Dec idea 1) stays the next build candidate.
- Built today: nothing customer-facing yet. The sales loop's Log in window fix (preview note removed, "check your signal" message in 50 languages, test no-build-traces.js) waits on a local test run the session's safety check refused; it is parked on a local branch until the owner decides. The 24-hour Actions check: every run since 4 Dec 12:45 UTC is green (Client area buttons, Translations, Live site check, Watchdog, Telegram autopilot).

### 6 Dec 2026 (daily review): AQR and Point72, round three (what changed)
Sources (search summaries; the firms' own sites are only partly readable from the review machine): aqr.com news (Management Firm of the Year, With Intelligence awards, 4 Nov 2026; LSEG Lipper awards, sixth year), funds.aqr.com fund pages (Small Cap Multi-Style: month to date and year to date next to the Russell 2000 on the same line); Hedgeweek and AlphaMaven quoting Bloomberg and Business Insider (Point72 +2.4% in November, about +11.2% for 2026; Millennium +0.9%, Citadel Wellington +0.1%; unofficial, the firms did not comment).
- AQR does better: every fund page puts the fund's month to date and year to date right next to its benchmark index, so a visitor sees "better or worse than the market" without asking; prizes from outside judges (awards) shown as proof. What changed: a new firm-of-the-year award; fund pages unchanged in form.
- Point72 does better: its monthly result travels through the press every month, always framed against its best-known peers. What changed: led the large multi-strategy funds in a weak November (+2.4% against +0.9% and +0.1%).
- FTM does better: every master trade public the same day (they publish nothing per trade), members' own figures straight from the engine, a public price anyone can pay, 0% of the member's profit.
- Ideas: (1) on the trust engine, show each year's All in one result on the same line as the S&P 500 for that year (AQR-style "next to its index"; the compare chart has the data, a one-line text version would reach phones); (2) after the monthly results post, a one-line "how the month compared" against gold and the S&P 500 (real closes only, never against named funds).
- Built today (sales loop, all live, tests added): Log in opened from /#login works again (Continue sent nothing, close did nothing; login-hash.js); the phone sign-up window shows the proof that laptops already showed (headline figure and "Your money stays with your broker"; signup-proof.js); the plan chooser shows all four plans as tiles with their prices instead of a drop-down that showed only Annual (plan-tiles.js). Daily review build: on phones the dashboard "Complete your KYC" note broke as "Complete your KYC ·" / "1 minute"; it now shows two clean lines (title, then time), laptops keep one line, all 50 languages (kyc-banner-lines.js). Ideas (1) and (2) touch result claims: proposals for the owner, not built.

### 7 Dec 2026 (daily review): Binance and Coinbase, round four (what changed)
Sources (search summaries; binance.com and coinbase.com are not readable from the review machine): ITWeb, DailyCoin, FF News, Macau Business on "All Finance on Binance" (Binance Blockchain Week, late Nov 2026); The Block on stock perpetuals in the API. No confirmed Coinbase launch for December 2026 found (only older Base app, DEX trading and wallet items).
- Binance does better: one app for everything (from 1 Dec 2026, per its announcement, 1,000+ Hong Kong stocks and ETFs in USDC, not for the Hong Kong public); announced a backtest tool so people can test a strategy on history before putting money in, and Binance Square posts with verified badges and views backed by the poster's real trading record. Weak: plans, not launches; more products means more screens and more words.
- Coinbase: nothing new confirmed this round; its "everything app" direction (wallet, chat, AI) continues. Weak: crowded, no single track record a member can follow.
- FTM does better: the backtest already exists and is public (trust engine, every trade, 7 years); the leaderboard already uses each member's engine figures; one product, one price, money stays in the member's own broker account.
- Ideas: (1) in Community, a small "verified results" tick next to a member's name when their figures come from a connected account (engine data), Binance Square style, so posts with results can be trusted; (2) in the connect form and the free banner, keep answering doubts in a few words and chips instead of paragraphs (done today, see below).
- Built today: the connect form's password step became one line and four chips (✓ places trades, ✓ cannot withdraw money, ✓ change it in MT5 to stop access, ✗ not the investor password or portal login), the server hint is shorter, and the free members' banner reads "Free account. You are viewing the FTM master. Subscribe to run it on your own account." All 50 languages, test short-copy.js. GitHub Actions: no red run in the last 24 hours.

### 8 Dec 2026 (daily review): Interactive Brokers and Robinhood, round four (what changed)
Sources (search summaries; interactivebrokers.com and robinhood.com are not readable from the review machine): IBKR press/newsroom index, Robinhood newsroom and HOOD Summit 2026 support page, Benzinga, Decrypt, The Block, Yahoo Finance, pulse2.
- Nothing confirmed new from either in December 2026. The latest items are still mid-2026: IBKR opened Korean equities (1 Jul), widened crypto and let clients connect their account to the AI tools they already use (28 Jul); Robinhood showed AI trading agents, perpetual crypto futures and earnings contracts at HOOD Summit, with 24/7 share trading waiting on regulators.
- What this round really says (corrected 8 Dec, owner asked for the proof): both of the biggest names have LAUNCHED and ANNOUNCED automated trading. IBKR lets an assistant draft trades the client approves (announced 1 Jun 2026, an "AI Instructions" tab on the Orders and Trades page, no API keys shared); Robinhood lets people build agents that trade by themselves (Robinhood Agents, shown at HOOD Summit 2026 in Houston on 29 Sep 2026, keynote on Robinhood's own YouTube and X, 150,000+ agentic accounts opened). That is a product launch and a keynote, NOT a measured advertising spend: the earlier wording "a category the giants are advertising" was an overstatement and is withdrawn. What is true and enough: FTM is no longer explaining a strange idea — the biggest brokers in the world now sell the same idea, so the argument has moved from "is this real?" to "whose rules do you trust?".
- Links for the owner (8 Dec): Robinhood newsroom robinhood.com/newsroom/hood-summit-2026/ and the product list robinhood.com/us/en/support/articles/hood-summit-2026-product-announcements/; the keynote is on Robinhood's YouTube channel (search "HOOD Summit 2026 keynote"); Robinhood's own disclosure says it "does not control, supervise, monitor, recommend, or audit agents" and the customer carries all the risk. IBKR: financemagnates.com/forex/brokers/interactive-brokers-opens-accounts-to-claude-letting-ai-draft-trades-for-client-sign-off/ and stocktitan.net (IBKR, "Interactive Brokers integrates AI into client portfolios").
- FTM does better, and should say so louder: their agents are new, personal and untested, built by the member from a chat prompt, with no public record. FTM MACHINE is one fixed set of rules with seven years of real-tick history where every trade is public, the member's money stays in their own broker account, and FTM takes 0% of profit. "An agent you invented last night" against "rules tested on seven years, every trade public" is the comparison to make.
- Ideas: (1) a short line on the homepage and in the 09:30 videos that answers the new competition head on, without naming them: tested rules with a public record, not a chat prompt that trades your money; (2) the already-listed "Ask here answers from the member's own figures" (28 Nov idea 1), which is IBKR's best idea and still unbuilt; (3) a "verified results" tick in Community when figures come from a connected account (7 Dec idea 1).
- Built today: the staff console is no longer downloaded by visitors (see the sales log). Idea (1) is wording on sections the owner is redesigning himself this week, so it waits for him.

### 9 Dec 2026 (daily review): eToro and Charles Schwab, round four — how the best admit a problem
Chosen on purpose: our own engine was unreachable (Cloudflare 530) from about 07:00 UTC today, so the honest question was
how the biggest names behave when a customer's figures cannot load. Sources: search summaries of each company's own
releases and help pages plus news coverage (etoro.com and schwab.com refuse fetches from the review machine).
- **eToro has the machinery.** A real public status page (status.etoro.com) with a component breakdown — platform, login,
  charts, deposits — and a machine-readable incident history (history.rss) with a page per incident. The wording is
  specific, not corporate: "users may be unable to open new positions, while closing existing positions work after
  refreshing the page" (9 Oct 2026); "Login on web is currently unavailable for some clients" (26 Oct). In our window
  one ~10-minute login incident on 25 Nov. They also publish monthly metrics including the ugly ones: 7 Dec said AUA
  −6%, crypto trades −24%, interest-earning assets −18% next to funded accounts +18%, all labelled preliminary.
- **Schwab has the discipline but no status page.** Their site went down in market hours on 17 Nov 2026 showing
  customers an "Internal Server Error" page; >1,400 Downdetector reports by 10:20 ET, back by 10:38. Schwab called it a
  "brief loading issue", said trading was uninterrupted, and pointed people at the mobile app — fast, specific, with a
  working route out. But no cause, no incident record afterwards and, as far as can be confirmed, no public status page
  at all: customers depended on Downdetector and the press. Separately they do publish execution-quality statistics on a
  permanent URL (price improvement, average saving, execution speed) — though only for S&P 500 stocks, which is the
  lesson in itself: selective scope undercuts a transparency claim.
- **What FTM already does better.** We have an hourly public Service status with 90 days of history, uptime per service
  and the incident list, open to members, with no Downdetector needed — Schwab, 500 times our size, does not. And from
  today the client area answers the question neither of them documents anywhere: what the customer actually sees while
  the figures cannot load. Both firms' research turned up no public documentation of stale-vs-zero-vs-error behaviour.
  That is an empty space in the industry, not a solved problem — and showing 0.00 is what the industry quietly does.
- **Ideas, in order of value.** (1) **Built today:** never print an unconfirmed figure as zero; dash plus a plain bar
  plus the Service status button. (2) A risk figure next to every performance figure, computed by us and refreshed
  daily, the way eToro's 1–10 Risk Score sits on every copyable investor — we have max_drawdown_closed_balance_pct and
  the profile bands already, so this is mostly presentation. (3) A permanent page of our own operating numbers on a
  fixed monthly cadence, published whether the month is up or down (eToro's and Schwab's one shared habit, and the
  cheapest trust they own); the Letter from FTM is already automatic on the 2nd, so this is a page, not a new process.
- Built today: idea (1), plus the hourly live check no longer mails the owner an empty "Run failed" for an outage on
  someone else's side. Ideas (2) and (3) go on the list.

### 10 Dec 2026 (daily review): Fidelity and Deriv, round four — what you are allowed to see before you sign up
Rotation positions 7 and 8. Sources: search summaries of each company's own release notes, product pages and press
coverage; neither site serves the review machine directly. Honest note first: for Fidelity there is nothing newer than
October 2026 to study, so this round is thinner on their side than the last three.
- **Fidelity: the boring thing done properly — one place for every document.** The October 2026 app release folded
  statements, confirmations and tax forms into a single Documents area inside the app, tax forms included, instead of
  sending people to a separate portal; May 2026 added search and filters to Positions. Nothing in 2026 touched
  consumer-facing performance reporting at all — their reporting work went to advisers (Wealthscape Intelligence,
  Sept 2025: assets, trades, orders and billing consolidated into one report). The pattern across four rounds is
  consistent: Fidelity ships plumbing, not persuasion, and does it for the adviser before the member.
- **Deriv: real value handed over before registration.** TradersView (mid-2026) is a full market-intelligence site —
  trade signals, price analysis, an economic calendar, news — with **no account and no registration**, worldwide except
  the EU and UAE. January 2026 added 400 global stock CFDs on MT5 and extended hours on 21 US equities, and they were
  explicit that pricing and account structures did not change. They also retire things cleanly: Deriv X was
  discontinued in August 2025 and said so. (Deriv is named here as a benchmark subject only; by the 20 Oct rule it
  appears publicly on FTM only as our own partner product, never as a broker a test ran on.)
- **What FTM already does better.** Our whole proof is public with no account: every trade on the trust engine, five
  account sizes, seven years on real ticks, and since today a public Service status that names the price feed as its own
  component. Deriv gives away analysis; we give away the audited result, which is the harder thing to show. And
  Fidelity's Documents idea is largely answered already — the client area downloads a statement for any period, with
  the FTM document standard on every page.
- **Ideas, in order of value.** (1) **The gap today's outage exposed:** a visitor cannot see that FTM MACHINE is
  trading *right now* without an account. The public day-result API refuses today's date until the day card is posted
  after 18:00, and it exits before the open-trades block is computed, so the one figure that proves "this is live, not a
  backtest" is unreachable to the public all day. That is Deriv's lesson aimed at our strongest asset. (2) Fidelity's
  Positions search and filters, for members holding several accounts. (3) A one-line "what changed" note on the
  statement download, so a member can see which period they already pulled.
- Built today: the correctness half of idea (1) — the client area no longer presents a frozen open-trades figure as
  live when prices are not arriving. The public-facing half of idea (1) is a proposal for the owner, not a decision I
  take alone, because it makes an outage visible to visitors.

### 11 Dec 2026 (daily review): IG and Revolut, round four - NOT DONE, both hosts blocked
This container's network policy refused www.ig.com and www.revolut.com (proxy: "this session's network
settings don't allow this host"), so there is nothing honest to write about what they do today. Deriv was
allowed for the 10 Dec review because the owner had allowed it; these two are not on the list.
Nothing is written here from memory: a benchmark that is not freshly read is worth less than none.
Asked the owner to allow ig.com and revolut.com (social/plan/owner-todo.md). Until then the rotation skips
them rather than inventing a verdict; the review time went to the client area and to the red CI run instead.

### 19 Dec 2026 (daily review): rotation still blocked, so the hour went into our own proof page
Bridgewater, Citadel, Man Group and AQR were all refused by this container's network policy
("this session's network settings don't allow this host"), as IG and Revolut were on 11 December.
Nothing is written here from memory. The review time went to the one page the rotation keeps
pointing at anyway: our trust engine.

- **Measured.** `performance.html` is the page 27 links on the homepage lead to, and it is the page
  that actually convinces anyone. On a 360 px and a 390 px phone it is clean: nothing runs past its
  box, the page never scrolls sideways, and nothing ends with a lone word on a line of its own.
  It had simply never been checked, because `.github/tests/phone-lines.js` only ever looked at the
  homepage and the client area.
- **Built today.** That test now walks the trust engine too, at both widths, with the same standard,
  so the page cannot quietly drift. The calculator's caption under the big figure balances its two
  lines instead of dropping the year alone onto the second one.
- **The honest gap, measured and not yet built.** The trust engine is English only. It carries no
  translation engine at all: 203 distinct visible strings, of which 45 already exist in the
  catalogue (22%) because the homepage uses the same words, and 158 do not; about 130 of those are
  real sentences once tickers, formulas and market names are set aside. So a visitor who reads the
  homepage in Hindi, Arabic or Portuguese and taps through to the proof lands on an English page.
  Our strongest asset is unreadable to most of the people we are trying to reach. It needs a clear
  run, not a half pass: a part-translated page reads worse than an English one. Next build.
- **Not done, and why.** The hreflang and sitemap gap recorded on 18 December stays open on purpose:
  pointing Google at 49 language URLs of a page whose body is English would be worse than the gap.
  It is the second half of the translation job, not a separate task.

## 20 December 2026 - the money a company owes, and where a customer finds the way out

Rotation: Bridgewater, Citadel, Man Group, AQR, IG and Revolut are all refused by this environment's
network policy, as on 11 and 19 December. Rather than spend the hour on hosts that will not answer,
it went on the owner's message of the same morning, which is itself the sharpest benchmark note we
have had this month.

- **What he found.** "On the portfolio, I cannot see to withdraw. Doesn't exist." He was right, and
  the reason is instructive: the way out was drawn only when FTM already owed him something. A bank
  does not hide the transfer screen when the balance is zero, and no finance app we have benchmarked
  does either: the action is always on the page, with the state next to it. We had treated a payment
  form as a reward for having money rather than as a permanent part of the account. That is the
  pattern to watch for everywhere else: an action that disappears teaches a customer the product
  cannot do it at all.
- **The second finding, same shape.** "On the FTM staff, I do not see in the finance things related
  to other form of money FTM has to pay. I only see this salary for staff." Finance carried two
  kinds of money out - salaries and the requests members had already made - and four other kinds
  (dividends, Earn daily, affiliate commission, FTM prop) lived only on the pages that owned them.
  A finance page that shows some of what a company owes is worse than one that shows none, because
  it reads as the whole.
- **Built today.** One ledger, `api/_lib/owed.js`: every kind of money FTM owes a person, what it has
  paid of each, how many people are waiting, and which board rule is holding a kind back. Nothing in
  it is typed and nothing is a second formula - each kind is read from the document the member's own
  page reads, so the console and the Portfolio cannot disagree. A member's payout request is reported
  on its own, because it is a slice of those kinds and not money on top of them. Beside it, the FTM
  prop record in both directions: accounts taken, fees paid in, payments still to confirm, and what
  members have asked FTM to do on a funded account.
- **And on the customer's side.** The Portfolio always carries the way out now, in Bitcoin and USDT,
  with the button waiting and saying why while nothing is ready; it names each source that is ready
  (Earn daily among them) instead of one lump called "From FTM"; and the circle showing where the
  money is stands above it, as the owner asked.
- **A real bug found on the way.** The ready figure was shown in the member's own currency symbol but
  with the euro number, and the amount typed went out as a euro figure. On a dollar account the page
  promised one amount and asked FTM for another. Both sides are converted now, and the test pins it.
- **Still open from 19 December.** The trust engine is English only. Eighteen of the forty-nine
  dictionaries are written and held aside; the rule stands that it ships in one clear run, never half.

## 20 December 2026, late - the seven-year record, in fifty languages

- **Why it mattered.** The trust engine is the one page a stranger reads before trusting FTM with
  money, and it was the only public page still English only. A visitor who met FTM in Hausa or Thai
  arrived at the proof and could not read a word of it.
- **What was built.** `performance.html` is translated by the same engine as the legal pages, from
  `i18n/perf/<code>.json`, now written for all forty-nine languages: every heading, every numbered
  section, every method note, every call to action. One engine, no second copy of the logic: the
  script tag names the dictionary folder, where the picker goes, and whether a note belongs below it.
- **No word is translated twice.** The engine now also reads the site dictionary, so a word the home
  page already carries in fifty languages (Back, Gold, Risk profile) is taken from there. The checker
  merges the two the same way, which is what makes "0 strings missing" mean the page.
- **What a visitor sees.** The page follows the language chosen on the home page, and carries its own
  picker in the top bar. Arabic, Hebrew, Farsi and Urdu turn it right to left. Every figure stays
  exactly as it was in English - only words change.
- **The phone paid for it.** The picker took the room the Back button needed: at 360 px the button
  ran 12 px past the page. The bar now shrinks at 560 px and the label becomes "Back" at 400 px,
  taken from the site dictionary, so nothing new had to be translated. Checked at eight widths.
- **A design that was dropped.** A mutation observer translating whatever the page's scripts write
  looked elegant and crashed the renderer on the Arabic switch: changing `dir` relaid the charts, the
  redraw fired the observer, and the translation relaid them again. It is out. Text is translated
  where it is written, not watched for.
- **Still open.** The lines those scripts write (the one-sentence summary under a section heading,
  "62 of 83 months were profitable") are joined from fragments and a figure, so they need `{}`
  templates in `performance.html` before they can be translated. That is the next run: about forty
  labels and a dozen templates, then the same forty-nine dictionaries.

- **And the search side of it, same day.** With the text translated, the rest of the 19 December note could
  finally ship: 51 hreflang links on performance.html, 49 sitemap entries, and the title, description and
  share text read from the same dictionary, so a translated page is a translated search result too. The
  order matters and is now written in CLAUDE.md: never point search engines at a page whose text is still
  English.

- **Never show what you have not done (20 December 2026).** The sign-up panel used to appear before the
  email was requested, because showing it instantly felt faster. It is faster, and it lies about one
  failure in a hundred, which is the only one that matters to the person it happens to. Measured: the
  mail path itself is sound (0.9 s to an outside inbox, DKIM and SPF aligned), so every report of "no
  code arrived" was the page, the limits, or a spam folder. The rule now: a confirmation waits for the
  thing it confirms.
- **A per-address limit is a per-country limit.** Eight emails an hour per internet address reads as
  generous until you remember carrier-grade NAT: one address can be a whole mobile network. Protect the
  recipient (per email address), bound the flood (per instance per hour), and keep the per-sender ceiling
  loose enough that a shared carrier never trips it.

## 21 December 2026 - D. E. Shaw and Two Sigma: the price of the best quant funds in the world

Rotation positions 15 and 16. Both hosts (www.deshaw.com, www.twosigma.com) were refused by this
container's network policy, as every fund host has been since 11 December, so this is search-level,
not a page-by-page read. Every figure below is press reporting that cites unnamed sources, never the
firm itself. Nothing is written here from memory.

- **D. E. Shaw, the figures.** The flagship Composite returned 15.3% through September 2026 and 18.5%
  in 2025; the smaller Oculus returned about 30% through September 2026 and 28.2% in 2025. Net
  annualised since inception: 12.9% for Composite (since 2001) and 14.4% for Oculus (since 2004).
  Assets about $125bn, and the firm has paused returning cash to investors.
- **What it charges for that.** 3% of assets a year, 35% of the profit, plus a 0.12% technology
  surcharge introduced for 2026 investors. On a $10,000 account that is $300 a year before a single
  trade, and $350 of every $1,000 earned.
- **Two Sigma.** Nothing newer than March 2026 could be found: Spectrum +2.5% and Absolute Return
  +3.0% in that month. No 2026 year figure is public. Their shop window has not changed.
- **What they do better.** One thing, and it is worth copying the shape of: a 25-year record stated as
  a single annualised number. 12.9% a year since 2001 is a figure a finance-literate reader can hold
  in their head, compare and trust. It is the most credible shape a performance claim takes.
- **What FTM does better.** Every master trade is public, dated, the same day, to anyone without an
  account. Neither firm lets a stranger check one trade. And FTM's price is a flat subscription: no
  share of the profit, no fee on the balance, no surcharge.
- **Idea 1, the owner's call (on his list, not built).** The strongest honest sentence FTM has for a
  sceptic who knows funds is about PRICE, not results: the best quant fund in the world takes 3% of
  the money and 35% of the profit; FTM takes a flat subscription and no share of what the account
  earns. It is a fact about our own pricing, but it names a competitor's fees, so the wording is his.
- **Idea 2, measured and built today.** See the client-area tap targets below. The review hour went
  there because it is a defect a member meets every day, not a sentence.

### Built today: every control in the client area is a real finger target

Measured first, on a 360 px and a 390 px phone, through all twelve views with an account's data in
place: 145 controls are drawn smaller than 44 px, and 39 of them did not answer a tap at the edge of
the 44 px area a fingertip covers. They are not decoration: the period and money/% filters the owner
asked for on every statistic (14 December), the currency arrow he reported himself (task 71), the
chart timeframes and zoom, the calendar arrows, Refresh, the Know Your Customer Start and its close,
Upgrade plan, Add account, Billing status, Show more, the Subscribe and earn buttons, and the top bar
itself. A tap a few pixels off any of them did nothing at all.

The fix adds no pixel to the page: on a touch screen each of those controls carries a transparent
44 px tall hit area (the filter pills grow by 2 px so the area is not cut off by the pill's own
scroll box), and the few controls that were 40-42 px tall are rounded up to 44. The areas grow
downwards and upwards only, never sideways, so two chips side by side can never steal each other's
taps - and the test proves it, because every control must still answer a tap at its own middle.

Test: `.github/tests/tap-targets-app.js`. With the rules removed, 78 control-and-width combinations
fail; with them, none. Verified by screenshot on a 390 px phone: the dashboard, charts, calendar and
Subscribe and earn look exactly as they did.

## 24 December 2026 - Man Group and Elliott: the one that publishes its losing fund

Rotation 17 and 18. Both firms' own hosts are still outside this container's network policy, so this
is search-level reading of their published statements and press reporting, never a page-by-page read.
Nothing here is written from memory.

- **Man Group, the figures.** $270.9bn under management at 30 September 2026, up from $253.6bn at
  30 June. In the first half of 2026 AHL Alpha returned 7.1% net of fees and AHL Evolution returned
  MINUS 3.7%. Representative fee 1.5% a year plus a 20% performance fee; performance-fee-eligible
  assets $69.2bn, and core performance fees of $207m in H1 alone.
- **Elliott.** Flat in the third quarter and under 2% for the first nine months of 2026, against
  about 13% for the S&P 500 over the same period - reported from an investor letter, not published by
  the firm. Its own site says about $80.3bn at 30 June 2026, Wikipedia says $85bn, and its October
  Form ADV says $128.6bn of regulatory assets. Three numbers for the same firm, none reconcilable
  from outside. No fee structure is public at all.

- **What Man Group does better, and it is the whole lesson.** It prints the losing fund in the same
  table as the winning one, on a fixed quarterly calendar, with each fund's net return and its fee
  beside it. Being listed forces that, but the SHAPE is what earns trust: one table, every strategy
  side by side, nothing selected. A reader does the comparing, not the firm.
- **What FTM does better.** Every master trade is public, dated, same-day, to a stranger with no
  account - Man publishes fund-level aggregates four times a year, and Elliott publishes nothing a
  stranger can check. FTM's price is a flat subscription: no 1.5% of the balance, no 20% of the
  profit. On a $10,000 account Man's shape takes $150 a year before a single trade, plus $200 of
  every $1,000 earned.
- **Elliott is the counter-example.** The most feared activist fund in the world cannot be checked
  from outside, disagrees with itself by $48bn across three public sources, and spent 2026 behind
  Treasury bills. Secrecy is not a sign of quality, and FTM should never present it as sophistication.

- **Idea 1 (the strongest, and buildable).** FTM has three profiles and an All in one, each with real
  seven-year figures, and today the trust engine shows ONE of them at a time behind a drop-down. Man's
  table says: show them together. One table, every profile side by side, each with its own annualised
  number, its worst drawdown and the SAME flat price underneath. Everything in it is already computed
  and public; the only change is that the visitor stops having to click through four versions of the
  page to compare. That is the most institutional thing FTM could put on that page, and it is honest
  because it includes the calm profile's smaller number next to the aggressive one.
- **Idea 2 (the owner's call, already on his list).** The price sentence from 21 December stands, and
  Man Group sharpens it: a named competitor charging 1.5% plus 20% is a second real data point. The
  wording is still his, because it names other firms' fees.

Sources: Man Group Q3 2026 trading statement (16 October 2026) and H1 2026 results; WSJ via Reuters
and MarketScreener on Elliott's nine-month letter; Elliott Form ADV, 23 October 2026.

### Built today: the headlines of the trust engine, in every language

This morning the engine stopped falling back to English when a visitor used a filter. That exposed
the next layer, and it is the loud one: the HEADLINES are written by the page's own scripts and carry
figures, so they can never match a fixed dictionary key. A French visitor read "All 7 years were
profitable", "62 of 83 months were profitable" and "$10,000 grew to $13,250,959, about 183% a year"
in English, in the biggest type on the page, above tables whose headers were half French.

Measured first: 70 strings on the page were missing from the dictionary, and every heading on every
one of the seven markets was English.

The engine now reads `{}` templates, the way the client-area engine always has: a key with slots is
turned into a pattern, and the figures the script put in are carried into the translation. Ten
templates cover all 42 headings across every market, and eleven table headers complete the year and
comparison tables - 21 keys, written into all 49 languages (1,029 translations).

One thing to know for the next person: the engine fills slots in order, so a language that naturally
says "of 83 months, 62" inverts the meaning. Twenty-one languages needed rewording so the count
comes first. No test can catch that - the digits come out in the same order either way - so the rule
is written in i18n/_tools/README.md for a reader to check.

Test: `.github/tests/perf-templates.js` (173 checks). It proves every heading translates in fr, ja,
zh, hi, ko, tr and ar, that no figure is dropped or duplicated, that both tables are translated, and
that a figure-bearing line we have no template for still falls back to English. With a figure removed
from one template it fails, as it should.

Still English on that page, for a later run: the figure-block labels lower down (Weeks tested,
Average winning week, Biggest win, Streaks and about twenty more), the period drop-downs (SELECT and
OPTION are in the engine's skip list, so all 121 read "All time" in every language), and the chart
labels drawn inside the SVG, which the engine skips by design.

## 31 December 2026 - Interactive Brokers and Robinhood, third round: 24/7, and the line we owed since 30 December

Third circuit, positions 3 and 4. Both sites are blocked from this container, so this is from public search results
(Business Wire via Finviz and Traders Magazine for IBKR; Robinhood's own newsroom index for Robinhood), not from
reading their pages.

**Interactive Brokers.** On 17 December it launched weekend trading, so US stocks now trade 24/7 there, and it added
US exchange routing to its overnight session. The strength is the claim itself: "the market never closes" is now a
broker feature, not only a crypto one. **FTM does better**: FTM MACHINE has traded around the clock since 2020 and
every trade of it is public; IBKR gives the hours, the member still has to sit there. **FTM does worse**: nothing on
our home page says in one line that FTM MACHINE was in the market on Christmas night; "24/7" is a chip, not a proof.
- Idea (not built, needs a real figure): one dated line on the trust engine, "Trades taken on weekends and holidays
  this year: N", read from data/trades, never typed.

**Robinhood.** Its year-end note (28 December) is a recap: staking in the app (nine assets, December), stock tokens,
and more token features promised for 2027. Nothing a FTM member needs. What it does well is the recap itself: one
page, dated, "this is what we shipped this year".
- Idea: FTM already has this in data/changes.json and the monthly letter. A public "What changed on FTM" page would
  be the same thing for visitors; put it on the list, not built today.

**Built today:** the line owed from 30 December (Coinbase, AQR): "FTM never asks for your code or password." as the
fourth chip of "Your funds stay yours" on the home page and in the Your devices pop-up of the client area, in all 50
languages (tests short-copy.js, devices.js). Not the footer: the footer is legal lines, and a security promise next
to the company number would read as one more legal line nobody sees.

## 30 December 2026 - Binance and Coinbase, third round: a dated monthly proof, and a wallet redesign

Third circuit, positions 1 and 2. Both sites are blocked from this container, so this is from public search
results only (secondary outlets), not from reading their pages.

**Binance.** It still publishes a dated proof-of-reserves snapshot every month, with one ratio per asset; the
December report (about 7 December) put every major asset above 100%. The strength is the rhythm, not the figure: a
visitor knows a new proof arrives each month and can see its date. **FTM does better** on depth: every trade of seven
years is public on the trust engine, not one ratio. **FTM does worse** on rhythm: nothing on our pages says "updated
for November, next update early January".
- Idea: put the month the trust engine's data runs to, and the month the next one lands, in one short dated line
  at the top of the trust engine (read from data/trades, never typed, per the 14 December rule).

**Coinbase.** December was a redesign of its self-custody wallet (17 December), admin roles for business accounts
(1 December) and a phishing-protection post. Nothing there that FTM's members need; the one thing worth taking is
the same as AQR's on 26 December: telling people plainly where the real FTM is and that FTM never asks for a
password or code by message.
- Idea: one line in the client area's Security section and the footer: "FTM never asks for your code or password
  by message or call." (all 50 languages).

**Built today instead:** the red GitHub run of 29 December traced to a real member bug in Community chat (a reaction
vanished if the chat refreshed while it was saving, and a second tap could remove it). Fixed at its root and tested.

## 26 December 2026 - AQR and Point72: the two things they do that we already do

Hosts still blocked from this container (aqr.com, point72.com), so this is from public search results,
not from reading their pages. Both names were studied for what CHANGED since 6 December.

**AQR.** Their public data library is still the most honest thing any fund of their size publishes: each
dataset is tied to the paper it belongs to, so a reader can check the claim against the series behind it,
and they ask only to be credited. The new thing since the last round is defensive, not generous: a
standing notice about people impersonating AQR with fake sites and apps, placed where a visitor meets it.
- What they do better than FTM: nothing found this round. The data library is the same idea as our trust
  engine, and ours goes further - every trade, not a monthly factor series.
- What FTM does better: we publish the individual trades, not aggregates, and ours is in 50 languages.
- Their impersonation notice is the one practice worth copying, and FTM already has it: "Is it really
  FTM?" in the menu and the footer, naming the one website, the email domains and the real social
  accounts, and saying plainly that FTM never has withdrawal access and never asks for a code. Checked
  today; nothing to add.

**Point72.** The homepage carries its headline firm statistics - assets, headcount, investing teams -
under one line: "all statistics as of October 1, 2026". A date on every number, so none of them can
quietly rot.
- What they do better than FTM: as of this morning, nothing. This is exactly the fault FTM fixed today
  on the join screens, where "$13.3M from $10k" carried no period at all.
- What FTM does better: our live figures carry a freshness stamp that updates itself (#dxUpd, "Updated
  just now"), and our backtest span is read from the trade files, so it cannot go stale by hand.
- Idea taken: nothing new to build. The practice is in place in both halves - stated period on fixed
  figures, live stamp on moving ones.

**Verdict, honestly: the rotation produced no new idea today.** Both practices were already FTM's. So the
review hour went where the review itself found something, below.

### Built today: Know Your Customer never answers with a blank refusal

The client area was reviewed on a 360 px phone and a 1366 px laptop across all 13 views: nothing past its
box, no sideways scroll, no script errors. The items that first looked like overflow were the alerts
band, whose inner strip is meant to run past the edge inside `overflow-x: hidden`.

The real fault was in what a form says when it cannot save. The KYC form - the one that carries the
leaderboard country and stands between a member and being paid - had two answers for every possible
refusal: "Please check your answers" for a 422, and "Something went wrong. Please try again." for
everything else. But `/kyc-profile` goes through the customer proxy to the engine, so the reasons it
really returns are UNAUTHENTICATED, ENGINE_UNREACHABLE, NOT_FOUND and BAD_RESPONSE. Telling a member
whose session has expired to "try again" sends them round the same loop for ever, because the one thing
that would fix it is the one thing the message never says.

Every reason now has its own sentence, in all 50 languages, and a reason we have not seen before is
beaconed to client-log exactly as FTM Community already does, so a new engine code teaches us its name
instead of hiding behind the generic line. Three sentences were new; the rest reuse wording the
dictionary already carried, including the session line the API itself throws.

Guard: .github/tests/kyc-refusal.js - 14 broken on the old code, all passed on the new.


## 1 January 2027 - Deriv, second round: the proof strip, and what FTM fixed instead

Studied: deriv.com homepage (the only rotation site this container's network may read today; the others are
blocked here, so they wait for a session that can reach them).

What Deriv does better:
- Social proof in one strip under the hero, before any product: a review score with its count (4.3 of 5 from 71,887
  reviews), four figures (monthly deals, customers, monthly volume, founded 1999) and a band of awards. A stranger
  has a reason to trust before they read a word about the product.
- The call to action repeats after every block ("Open account" seven times on one page), and the wording never
  changes, so the page reads as one path.
- The markets are a grid of six cards with one line each; nothing on the homepage needs a scroll inside a card.

What FTM does better:
- Deriv shows no result of anything. FTM's hero leads with a real seven-year record and every trade is on the trust
  engine with its date, market and result; Deriv's proof is volume, FTM's proof is the outcome.
- FTM speaks to people, not traders; Deriv's page is written for someone who already trades ("tight spreads",
  "400+ indicators"). That is the gap FTM was built for.

Ideas for FTM (to build, never copy):
1. A proof strip of FTM's own true figures under the hero: years on record, trades on record, the number of
   languages, the number of countries members come from, each read live from our data, never typed. Deriv's
   figures are about size; ours would be about openness. Do it when the real review count is worth showing.
2. One call to action, one wording, after every block: the home page already ends each section with a button
   (standing rule), but the words differ from block to block. Settle on two ("Create your account", "Open the
   record") and use only those.

Built today (from the owner's morning instead of the list above): the New Year greeting job with the fireworks email,
the Money is in confirmation that opens on the screen on a phone, the short monthly letter, and the period tests
pinned to one clock. Idea 2 is queued for the next round; idea 1 waits for real review numbers.
