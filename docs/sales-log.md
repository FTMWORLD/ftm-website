# Sales log (owner 29 Nov 2026: "never be idle; make us close sales this week and forever")

Every 4 hours the sales improvement loop picks ONE change with the biggest effect on sign-ups and paid subscriptions, builds it, tests it, ships it and logs it here.

## 2 January 2027, 16:00 - the FTM ladder: the answer to "what is the minimum?" in a video, in the emails and in Ask here

What: the question people ask FTM most, "what is the minimum to start?", now has one answer everywhere, told as a
ladder and as advice: under 2,000 euros an FTM prop account (500 / 1,000 / 2,000 EUR for 50,000 / 100,000 / 200,000),
from about 2,000 euros your own trading account or FTM Investment from 1,000 euros, then FTM shares (5,000 EUR for
1%), and the affiliate rail at every rung. A 2:56 landscape YouTube video (Wednesday 6 January 16:07 Berlin, the best
YouTube hour in Metricool's data), an 80-second reel cut (Sunday 3 January 12:47 on Instagram, Facebook, Shorts,
LinkedIn, Telegram and the Community feed), a day-14 free-account email (journeyMail F14), a paragraph in the day-9
email, the weekly sweep every fourth week (reach.js ladderWeek) and the first TROUBLESHOOTING line of Ask here.

Why it matters: a person with 500 euros who hears "the minimum is 2,000" leaves; a person who hears "start on rung
one, here is what 500 euros opens" stays. The same person with 3,000 euros is told the straight road. Every answer
names the next purchase.

How measured: sign-ups from ?start=yt and ?start=li in the week after Wednesday (staff console sources), the
YouTube video's retention curve, replies to the F14 email. Tests: welcome-emails, reach-weekly, words, public-words,
community-video; full run-ci 242 of 242 before the push.

Health this run: the one red run of the day (05:36, Client area buttons) was fixed at its root at 10:00 (see above);
every run since is green. Benchmark rotation still blocked by the network allowlist (ig.com, revolut.com on the
owner's list).

## 2 January 2027, 10:00 - CI red at its root: a confirmation sentence printed at 8.5 px on a phone

What: the Client area buttons run on this morning's push was red: on the phone sizes, after an owner links a prop
account, the test could not read "Linked. Account 7772222" from the page. Reproduced here with the CPU throttled 8x
(the test now takes CPU=8 to do that). The cause was not timing but a real fault a person would meet: the
fit-to-width shrinker, built for big balances, takes any text with five digits in a row, and the confirmation sentence
carries the account number, so the whole 170-character sentence was set nowrap at 8.5 px on a 360 px phone. The
shrinker now leaves any text of more than eight words alone (a sentence is never a figure); the test reads the
message's own element and fails if it is under 12 px. Under the same 8x throttle the whole staff test now passes,
the three other timing failures included.

Why it matters: "Nothing that a tap opens is ever out of sight" (owner, 1 January). A confirmation the owner cannot
read on his phone is the same fault in another dress, and the red run would have sent him a failure email.

How measured: .github/tests/staff-area.js (CPU=8 locally), figures-fit, portfolio, daily-tip, site-search; full
run-ci before the push.

## 2 January 2027, 06:00 - the sign-up panel's own heading broke in two on a 360 px phone

What: measured the way in on a 360 px phone over an emulated slow 3G link (400 kbit/s, 400 ms), as a first-time
visitor from a video: first paint 1.0 s, the hero's Create your account button tappable at 1.5 s, the sign-up panel
open with the email field in view 0.1 s after the tap, before the rest of the page had even arrived. No script errors.
The one fault was in the panel itself: its heading read "Create your / account", a lone word on its own line, the
thing the standing order of 17 December forbids. The panel's 28 px heading now scales down on phones under 420 px
(clamp 19 to 24 px) and sits on one line at 360 and 390.

Why it matters for sales: the panel is the last screen before the email is typed. A heading cut in two is the first
thing the visitor reads there.

How measured: Playwright with CDP throttling; .github/tests/phone-lines.js now opens the panel at 360 and 390 and
fails on a lone last word or an overflow inside it. Two tests were made honest on the way: staff-geo's fixture put
"two days ago" in last month on the 2nd of a month (its dates now stay inside the current month), and vision-goals
measured a rolling figure at the edge of its roll (it now measures the track).

Also measured, for the next speed run: the home page costs a stranger 290 KB of HTML (brotli) plus 216 KB of
client-area scripts (ftm-app.js 148 KB, supabase 58 KB, ftm-calc 10 KB) that block the parser at line 7233, so
DOMContentLoaded lands at 14.7 s on slow 3G while first paint is 1.0 s. The public sections and the sign-up panel are
all above that line and work before it, which is why the funnel is fine; 45 inline scripts after it read window.FTM
at their top level, so these scripts cannot simply be deferred. The cure is the client area in its own document, a
run of its own.

## 2 January 2027, 02:00 - the owner's phone sweep is live and measured on the real site

What: two rounds of the owner's own orders from his phone on 1 January, 14 in the afternoon (cb161210) and 6 at night
(f91bc5a0), are live. Measured on the live page at 390 px just now, with no script errors: the live line under the
hero reads "FTM MACHINE is trading now +7.20% all time, 331 trades" (the engine's own all-time figures; the month
wording is gone for good); the three trust points sit in one box, each heading on one line with its arrow; the three
company figures roll left to right and grow at the centre, no white box, 56 px of air above; the chips, the hero
button, the busy-band button and the Performance heading sit where he asked; the sticky Activate FTM MACHINE button is
on the page for a stranger and removed on a device that already has an FTM account (localStorage ftm_customer,
ftm_pk_id or a Supabase token).

Why it matters for sales: 15 of 35 visitors never came back (owner, 29 December); his reason is the phone screen,
"too jampacked", and the money figures that meant nothing. A first screen with few words, one figure and one button,
and detail behind an arrow, is what Deriv and Revolut do, and it is what he asked for line by line.

How measured: .github/tests/phone-home.js, vision-goals.js, live-proof.js, trust-dial.js, phone-lines.js,
fits-every-language.js (360, 390, 768, 1024, 1366); full run-ci 239 tests; the live page at 390 px by Playwright.

Health at 02:00: home page 200 in 0.44 s, trust engine 200 in 0.47 s, the last eight GitHub runs green (the two
re-runs of 1 January passed on their second attempt).

Still the next speed item, NOT done tonight: the trust engine's 171 KB data script. Looked at again: the numbers are
already compact (average 1.5 decimals, dates as offsets), so the only cure is the split. A night run is the wrong
time for it: performance.html reads every market's table at the top level (`let PG=GS[SIZE]`, `ctx()` touches all
seven tables, the promos read GS, BS and SHK directly), so the split needs a loader that holds the main script until
the default table (SA, 130 KB) is in, draws, then merges the other six and redraws, with every perf test run. Plan
for a daytime run with the full test list.

## 1 January 2027, 18:00 - measured on a slow 3G phone: the home page is fast, the trust engine waits 7 seconds for its data

What: both pages were loaded on an emulated slow 3G phone (400 kbit/s, 400 ms latency, 390 px). The home page paints
at 0.7 s and is ready at 0.7 s. The trust engine paints at 1.3 s but is only ready at 7.2 s: its data script is
171 KB on the wire (538 KB before compression) and every figure on the page waits for it, because the page's own
scripts read the tables at the top level the moment the script has arrived (GS, BS, SJ, SU, SX, SHK, six sizes each,
every market and profile). A visitor from a video lands on this page; on a cheap phone the headline figure stands
for six seconds with nothing under it.

Not changed in this run: the cure is to serve the default view (All in one, $10,000, Growth) in a first small script
and the other sizes, markets and profiles after it, with the page redrawing when they arrive. That touches the
top-level reads in the trust engine's scripts and every perf test, so it gets its own run with the full list, not a
four-hour slot. Logged as the next speed item.

Also looked at: the plan path has two wordings, "Activate FTM MACHINE" (the express buttons, the owner's words of
27 November) and "Take a plan" (the phrase the wording rule itself prescribes). Both are the owner's; they stay.

How measured: Playwright with CDP network throttling, first paint and DOMContentLoaded, the response sizes of every
request; the wire size of perf-data.js with brotli.

## 1 January 2027, 14:00 - one wording for one path: Open the record

What: the home page offered the trade record under three names: "View performance record" (the hero's performance
card and the performance section), "Open performance" (the how-it-works step and the compound card) and "Open the
record" (the live line under the hero). Deriv, studied this morning, repeats one call to action in one wording seven
times on its homepage, and a visitor learns the path once. Now every button that opens the trust engine says "Open the
record", on the home page and in the client area's shares card; "Create your account" was already the one wording for
the account path. No new translation: the wording was already in all 49 dictionaries.

Why: a first-time visitor should recognise the two paths (the record, the account) by their words alone, on every
screen, without reading the sentence around the button.

How measured: words.js, touch-targets.js, aligned-buttons.js, phone-lines.js, first-paint.js; the 80 inline scripts
parse; the translation checker at 0 missing; the full run-ci.sh list before the push. Next in the same line: one
wording for the plan path ("Activate FTM MACHINE" in three places, "Take a plan" in one), which touches six tests and
the chat, so it gets its own run.

## 29 December 2026, evening - the trust engine on a phone: one line instead of four screens of choices

Owner's words the same afternoon: "especially in the trust engine ... you have to scroll 4 times" before a figure. Measured on a 390 px
phone: the account-size buttons (194 px) and the risk-profile buttons (137 px) in every market head, and the market picker in the hero
(405 px), put the first result 4.6 screens down. Now on a phone each market head shows one line, "$10k · Growth ▾", and the hero one
line, "All in one · $100k ▾"; a tap opens the rows of buttons, a choice closes them again and redraws the figures. The first results
card of All in one is 0.4 screens under its heading. Laptop unchanged. The same evening, from the owner's iPad: the Initial deposit box
and "Updated just now" now sit on one line at every width, the dashboard top is one column under 1180 px (the My accounts card was
cut off at 1024 px), "Avg day win / loss", and Pause trading / Pause and close / Resume trading each answer on screen.
Tests: phone-words.js, hero-row.js, pause-told.js.

## 1 January 2027, 10:00 - the first day of a month is when the live line was blank

What: the live proof line under the hero ("FTM MACHINE is trading now · +2.28% This month · 181 trades · Open the
record") reads yesterday's day card and showed nothing at all on the 1st of every month, because yesterday belonged
to last month. The first day of a month is exactly when a whole closed month is the strongest true figure we have,
and it is the day the December results video sends people to the site. Now on the 1st the line shows last month's
closed result with the label "Last month" (already in all 49 dictionaries; German phone checked: "LETZTER MONAT"),
and from the 2nd it is "This month" as before. Same rule as always: engine figure, in profit only, never typed.

Why: a first-time visitor on 1 January found the band under the hero without its one live number.

How measured: live-proof.js (phone 390 and laptop 1280, the 1st and every other day); screenshots of the line in
German and English with a mocked 31 December card; run-ci.sh 0 failed before the push.

## 1 January 2027, 02:00 - the first red run of the year, at its root

What: the Client area buttons job went red on the first run after midnight. Three tests had their fixtures pinned to
November 2026 and read "last month" and "this year" from the clock, so they broke the moment the year turned
(period-boxes.js, why-card.js) or mocked "a period holds entries" as "the period starts this year" (staff-area.js).
Two more read the first day of a year or month wrongly: figures.js expected trades of 2 to 8 days ago under "profit this
year", and live-proof.js expected the hero's month line on the 1st, when yesterday's card is last month's and the page
rightly shows nothing. The fixtures are now dated from the clock (the 4th of last month), the year period is computed from
the fixture, the mock answers empty only for a period that ended before today, and the two calendar edges are expected. One real defect came out with it: the staff board's
sign-up chart counted sign-ups made after the end of a period (last week, last month, last year) because its last
bucket ran past the period's end; the bucket is now cut at the end. Live figures on the board were right before only
because nobody had signed up inside the overrun.

The strip of periods on the dashboard (This week, This month, Last month, YTD, 1Y, All time) showed a new face at the
year turn too: on 1 January the 1Y cell holds every trade, so a naira member's money line read "+₦2,622,498,006.11" in a
cell 62 px wide on the smallest phone and spilled out of it at the smallest readable size. Money from a million up is now
written short in that strip (₦2.6B), as the owner's rule says, and the tap on the cell still opens the exact figures.

A sixth test, dates-live.js, had already gone red at 21:24 on 31 December on its own: it moved the browser's clock
forward by 365.25 days to stand on "1 January next year", which from 31 December lands in the year after. The clock is
now set to midday on 1 January of next year exactly.

How measured: the seven tests green on 1 January; the full run-ci.sh list before the push.

## 31 December 2026, night - the year turns in two hours: nothing on the site goes stale (measured, nothing to change)

What: every typed "2026" on the public pages and scripts was read in context before midnight. All of them are
facts about data (the backtest to November 2026, the "2026 (to 20 Nov)" rows, "Last updated 11 November 2026"
on the legal pages) or dated notes; the copyright year, "this year" and every period come from the clock
(live.js, dates-live.js). Ask here was asked a first-time visitor's four doubts from outside (where is my money,
can I stop, who are you, how much and how to pay from Nigeria): each answer was right, short and honest, naming
the own broker account, the non-refundable subscription, the registered company and the card, Apple Pay, Google
Pay, USDT and Bitcoin routes. Health: homepage, trust engine and client area answer in 0.3 to 0.5 s; the last
runs on main are green or still running.

How measured: curl of the four questions against /api/v1/chat; grep of 2026 in index.html, performance.html,
terms.html, privacy.html, ftm-app.js, ftm-calc.js, live.js, ftm-staff.js. Nothing shipped; the next run looks
at the site as a 1 January visitor.

## 31 December 2026, evening - a crypto payment the chain did not match is never invisible

What: the owner's screenshot of the FTM prop tab at zero while a member's USDT was in the wallet. The chain is read by
itself, but a coin sent on another network or with a rounded amount never meets its order, and that open order lived
in the payments file the tab did not read. Now the tab reads the chain when it opens, lists every open crypto order
as a payment to confirm (red point), and finance confirms it with the transaction id (proved on the chain) or by
hand under their name, or refuses it; coins that arrived without an order are listed and attached with one tap.
Confirming writes the paid prop order and emails the member. Live 17:40 Berlin.

How measured: staff-area.js (the ops and the tab on every width), usdt.js, crypto-bitcoin.js, prop-pay.js. From now
"paid but nothing happened" is answered on one tab in one tap; the measure is prop orders confirmed the same day.

## 31 December 2026, afternoon - a paid prop customer is never left in silence (owner, by phone)

What: a member paid for a prop account in USDT; the chain confirmed it and the order was written, but no email went out,
the staff console had no prop view, and there was no way to link the bought account to the member. A paid customer who
hears nothing is the most expensive loss there is. Now: `paidEmail` at every payment (card webhook, crypto grant, a
transfer confirmed in the console), a FTM prop tab in the staff console with a red point for every order that needs a
person, `prop_link` that opens the bought account in the engine as the member and marks it prop (REQ-022 to the
engine for the prop phase and size fields), `liveEmail` with the login when it is linked, and the member's prop page
reading the account live (balance, equity, open profit, growth) with Stop trading and withdraw. Sizes are one list
(50,000 added, fee 1%). Eight new strings in 49 languages.

How measured: prop.js, prop-pay.js (the crypto email), staff-area.js (the ops and the tab on 1366/1024/390/360).
From now, FTM staff > FTM prop shows 0 orders waiting when nothing is owed to a customer; today it shows 1 until the
owner buys and links the USDT customer's account.

## 31 December 2026, midday - the floating search circle takes no tap while it slides

What: found by the longer home page. On a phone, when the sticky bar goes away near the footer, the search circle slides
down over 0.3 s and could land on a control (the newsletter checkbox, the Facebook link); its check did not count a
`label` as a control, and a hidden circle still answered taps on phones because the button re-enabled pointer events.
search.js: a label counts, the circle is clear for the whole slide (transitionstart to transitionend) and re-checks on
scrollend; the hidden state switches pointer events off on the buttons too. The client-area hero link "Open the full
test" is a 44 px pill instead of a 21 px text line.

How measured: .github/tests/float-clear.js and tap-targets-app.js, both red before, green after. search-anywhere.js
had passed by that accident (its tap on the arrow went through a faded corner on the trust engine, where a profile row
sits under it); it now taps from the first resting place where the corner is out.

## 31 December 2026, morning - FTM prop: its own entrance, its own page (owner, by phone, after a customer call)

What: a customer from Tajikistan who wanted a prop account tapped Take this account and was sent to the FTM MACHINE
plans. Cause: the client-area prop page required an FTM MACHINE subscription, an investment, shares or 1,000 EUR of
affiliate commission first, and the public site had no FTM prop entry at all (no menu item, no section), so the only
way in was the FTM MACHINE sign-up. Done in two pushes:
1. The gate is gone: every signed-in member takes a prop account at once (card, transfer or crypto). Live at 11:40 Berlin.
2. The entrance and the page: a home-page section (#prop, after Investment) with Open your prop account, Open the full
   test, the three steps and four proof figures; FTM prop in the laptop drop-down (its own column) and the phone menu;
   the button keeps the prop intent through sign-up and, signed in, opens the prop page. The client-area page is now one
   hero (proof figures, Open the full test, the Choose / Pay / FTM trades strip), card 1 Choose the account (two sizes,
   three styles on one row, Growth the default), card 2 Choose how you pay (the choice repeated as size, style, price;
   card, transfer, crypto; the name; Take this account), and the terms behind What you agree to, closed by default.
   12 new strings in all 49 languages.

Why: a paying customer, on the phone, could not buy. FTM prop and FTM MACHINE are different products with different
onboarding (owner, 31 Dec); the page must sell a prop account on its own.

How measured: .github/tests/prop.js (54 checks: the gate is gone, the section and menus exist, signed out the button
opens the sign-up and keeps the intent, signed in it opens the prop page with the hero, two cards and the closed
drop-down); prop-pay.js for the three ways to pay; screenshots on 390, 1024 and 1366 px.

## 31 December 2026, early morning - the same rule on every view, not only the dashboard

What: during an engine outage the Calendar (win rate, trades, wins), Performance and Sessions views now show "—"
instead of 0.00% and 0 as well. One shared helper, F.noLiveScrub in ftm-app.js, blanks pure-zero figures in the five
engine views while the outage bar is up (the data underneath is empty then, so every zero there is unknown, never
real); it runs when the bar appears, on every view switch and every 1.2 s, and stops the moment live data arrives.
Community counts are FTM's own data and are left alone.

Why: the house rule "every fix, every view". Last night's fix covered the dashboard only; a scan of every view in a
simulated outage found Calendar win rate 0.00%, the Sessions table 0.00% / 0 and a Performance cell 0.

How measured: .github/tests/engine-outage.js now opens calendar, perf, sessions, charts and metrics during the
outage and looks for any zero figure: 9 failures on the previous code (laptop, phone, German phone), 0 on the fix.

## 31 December 2026, night - an outage shows a dash, never a zero or "No account"

What: while FTM cannot reach the trading engine, every figure on the dashboard reads "—" (Profit, Gain, Net P&L,
Trade count, Best streak, Win rate, Max drawdown), and the account name reads "—" instead of "No account". The real
figures return by themselves when the engine answers.

Why: the owner's screenshot during the 30 December outage (engine 530 from ~13:43 to ~00:00 Berlin) showed Balance
"—" next to Profit 0.00%, Gain 0.00%, Trade count 0, Best streak 0/0 and "No account · Active". A member seeing that
believes their account is empty or gone. Root cause: the dashboard's own set()/pct() helpers ignored F._noLive,
which moneyIn() and pctS() already respected, and the account label said "No account" whenever the list was empty,
even when FTM had never been told what the list was (F._acctsKnown false).

How measured: .github/tests/engine-outage.js now checks the figures, not only the bar: on the old code 9 checks
failed (laptop, phone, German phone: 0.00%, 0, "+—", "No account"/"Kein Konto"); on the fix all pass, and the real
balance returns when the engine answers. Measure in use: no support message "my account is empty" during the next
outage.

## 30 December 2026, evening - the precision sweep is complete (measurement only, nothing to change)

- **What:** after the two fixes of today (calendar cards, the no-trades note), all 14 client-area views and both
  public pages (home, trust engine) were swept at 1366, 1024, 820, 768, 390 and 360 px for sideways scroll,
  anything past the screen, cards side by side whose titles or bottoms differ, and buttons whose text wraps.
- **Result:** clean. What the sweep still reports is by design: the moving strips (`#lvList`, `.sess-tick`) fade at
  their edges, and the Portfolio, shares, Prop and Affiliate heroes clip a decorative glow. Card titles that sit in a
  row with a drop-down are centred on the drop-down, so they can be 4-10 px off a neighbour without one; that is
  one global rule (`.pd-row` centring) and was left as it is.
- **Do not repeat:** the next precision pass starts from the staff console, which this sweep does not cover.

## 30 December 2026, afternoon - every card's title stays at the top, even with no trades yet

- **What:** for a member with no closed trades yet, each statistics card shows a "No closed trades" note. It was
  put ABOVE the card's title, so a card with the note had its title up to 80 px lower than the card beside it
  (Sessions, Metrics, Calendar), and the title no longer led the card. The note now goes under the title row in
  every card.
- **Why:** owner's standing order of 29 December (every screen in plumb, by 1 January). New members are the ones
  who see these empty cards first.
- **How measured:** a sweep of all 14 client-area views at 1366, 1024, 820, 768, 390 and 360 px found it;
  `.github/tests/hero-row.js` now checks at all six widths that no note sits above its card's title.

## 30 December 2026, morning - the calendar's two cards line up, and nothing sits on the gauge

- **What:** on the Trading calendar, the Daily win rate and Avg day win / loss cards sit side by side. On an iPad the
  second card's title was pushed up by its money/% switch, so the two titles sat at different heights. For a member
  with no closed trades yet, the "No closed trades" note took the first of the cards' four shared rows, and the
  win-rate legend was laid over the gauge's 0% and 100%. Now both titles sit on their own line with the controls
  under them, and the cards get a fifth row while the note is showing.
- **Why:** the owner's standing order of 29 December (every screen in plumb). New members, who have no trades yet,
  are the ones who saw the overlap.
- **How measured:** `.github/tests/hero-row.js` checks at 1366, 1024, 820, 768, 390 and 360 px that the titles and
  figures are on one line, no card cuts off what it holds, and the legend sits under the gauge's labels.

## 30 December 2026, early morning - the FTM shares page reads like a statement

- **What:** on a member's FTM shares page the line under the title began with a loose "·" when no name was stored,
  the Invested and Paid out cards carried a bare number under the figure ("0", "1"), and the revenue card could read
  "12 payments since —". Now the header joins only what exists, the cards say "Payments · 3" (or nothing when there
  is nothing), and a missing date drops the "since".
- **Why:** this page is what a shareholder shows other people; a loose dot or a lone digit looks unfinished.
- **How measured:** `.github/tests/shares-popup.js` checks the header has no loose "·" and no caption is a bare
  number or ends in a dash, on the laptop and both phones.

## 30 December 2026, night - an empty Account activity reads on one line

- **What:** on Accounts, a member with no trades yet saw "No activity yet." stacked one word under the other on the
  iPad and the laptop: the empty line inherited the three-column row of a real activity line and squeezed its words
  into the 38 px icon column. It is now a plain full-width line at every width.
- **Why:** the owner's standing order of 29 December (every screen in plumb). A new member, who has no activity, is
  exactly the person who sees it, right after creating an account.
- **How measured:** `.github/tests/hero-row.js` now checks the empty line is one line at 1366, 1024, 820, 768, 390
  and 360 px.

## 29 December 2026, night - the market strip in the client area gets its own band

- **What:** the moving market strip under the client-area top bar (markets, today, this week, profit years 7 / 7) was
  laid over whatever came first: white words over the white Featured card and over the top of the menu, half visible,
  on the laptop and on the owner's iPad ("things overlapping on each other"). It now sits on a slim navy band of its
  own under the top bar, from one edge of the screen to the other, and the first card starts under it. Nothing else
  moves; phones are unchanged.
- **Why:** the owner's standing order of 29 December: every screen in plumb, nothing on top of something else. A
  ghosted strip over the first card is the first thing a member sees after logging in.
- **How measured:** `.github/tests/app-ticker.js` now checks, on the laptop and on an iPad in landscape, that the
  strip's words sit on a dark band the full width of the screen and that the first card starts below it.

## FOR THE OWNER TO DECIDE (nothing changed, these are his calls)

**9. Should the first screen say what FTM does?** Walking the home page tonight as a stranger on a
360 px phone: the first screen is the headline "Invest Today, Secure Tomorrow", the photo of four
people, "Built for busy people: workers, doctors, pilots, students, professionals... anyone" and the
button. Nowhere on it does FTM say what it actually does. The first statement of the product,
"Money working 24/7 - automate your trading and investments with proven strategies", is at about
600 px, one full swipe down; "Gold, forex, crypto and stocks, traded automatically in your own
account" is at 2,400 px. Someone arriving from a TikTok link has to swipe once on faith before they
learn what they are looking at. The sign-up panel says it well the moment it opens, so the words
exist - they are just behind a tap. This is the hero, which you have tuned yourself more than once,
so I have changed nothing: it is your call whether the subline keeps speaking only to who it is for,
or also says what it is.


**8. Shall the trust engine hero offer a way in?** Google lands people straight on performance.html in
49 languages, and its first screen has no "Create your account" - the follow-along dock only appears
after about 2,300 px of scrolling. The home page offers the action immediately. Adding one gold button
to that hero is a change to a design you shaped yourself (the watch, 7 of 7 inside the dial), so it is
yours to say yes or no to.

7. **Shall Ask here be able to answer "how did MY account do last month"?** Interactive Brokers and
   Robinhood both spent 2026 building exactly this (benchmark, 28 December). FTM's Ask here today knows
   the company and the solved problems, and nothing about the person asking. FTM is better placed than
   either of them, because every figure is exact from the engine and every trade is already public.
   It is your call because it means a member's own figures go to a model. The safe shape: the model
   never calculates anything - it chooses which engine figure answers the question, and the page prints
   that figure exactly as the dashboard prints it. Yes or no?

6. **The only words permanently on a stranger's screen are "Log in" and "Activate FTM MACHINE".** The top bar
   and the red bottom bar follow the visitor down all 21 screens of the home page, and those are the two labels
   they carry. Neither speaks to somebody who has no account and has never heard of FTM: "Log in" is for people
   who are already in, and you cannot activate a machine you have not bought. "Create your account" appears at
   708 px and then not again for 3,025 px. The bottom bar is where almost every finance site puts the one thing
   it wants a first-time visitor to do. Changing its words is a headline decision, so it waits for you: shall
   the sticky bottom bar say "Create your account" for a visitor who is not signed in, and keep "Activate FTM
   MACHINE" for one who is?

5. **Our headline figures are gross of the subscription.** +132,410%, 95-183% a year and every month on the trust
   engine are the engine's results before the member pays for FTM MACHINE. On a small account the subscription is a
   real share of the year, and every serious house states returns "net of fees" (Man Group does it in every quarterly
   statement). Showing a second, net figure would make us harder to argue with, not weaker. It changes a published
   claim, so nothing was touched. May the trust engine show the result after the subscription cost as well?

1. **The FTM MACHINE section never shows a price.** On a 360 px phone the whole pricing screen reads "FTM AUTO
   TRADING SUBSCRIPTION / FTM MACHINE trades for you / One plan for every market / 24/7 / Activate FTM MACHINE /
   Pay by card, USDT or Bitcoin". A visitor has to tap the red button to find out what it costs, and most people
   do not tap a button to learn a price - they leave. Every serious finance house puts a figure on the page
   ("from X a month"). May we show the lowest plan's price under the button? No price would change.
2. **"Sale: up to 50% off every plan until 1 January 2028."** A sale that lasts more than a year does not read
   as a sale; it reads as the real price, and it makes the rest of the page look less serious. Either give it a
   real end date or take the line off. His decision, so nothing was touched.

3. **A visitor from a social link never sees the site before being asked to sign up.** Arriving on
   `?start=ig`, `?start=tt` or any other social link opens the full-screen sign-up panel at once, over a page
   the visitor cannot scroll (the body is locked). They are asked for an email before they have seen one word
   about FTM. The plain homepage does not do this. Instagram and TikTok traffic is cold traffic: people tap out
   of curiosity, and a wall is the easiest thing in the world to close. The alternative is to let them land on
   the hero, read the figure and the proof band, and meet the panel on the first tap of a red button, or after
   a few seconds of scrolling. That is a change to the funnel, so nothing was touched. Shall we let social
   visitors see the homepage first?

4. **The first screen never says what FTM is.** The hero reads "Invest Today, Secure Tomorrow" over a photo of
   a nurse, a pilot and two professionals holding phones, and its only sentence is "Built for busy people:
   workers, doctors, pilots, students, professionals... anyone". The photo already shows exactly those people,
   so the one sentence a visitor reads repeats the picture instead of answering what FTM does. A stranger from
   TikTok sees a slogan and a crowd; "Invest today, secure tomorrow" could be a bank, an insurer or a savings
   app. The answer comes one screen later ("Your money, working 24/7"), which is one screen too late for
   somebody who is still deciding whether to scroll. The sub-line could say what it is and keep the welcome in
   fewer words, for instance "FTM MACHINE trades five markets for you, day and night. Built for anyone." That
   is his own positioning line, so nothing was touched. May the hero sentence say what FTM MACHINE does?

## 25 December 2026, morning - half our languages were reading our prices as a hundredth

**What was wrong.** English writes a thousand as "1,999". German, Dutch, Turkish, Indonesian, Greek,
Portuguese, Romanian and Vietnamese read that comma as a DECIMAL point. So on the checkout panel - the
screen a buyer is on when they decide - the 5-year plan read as **1.99 euros** and the lifetime plan as
4.99, and on the trust engine our headline "+132,410%" read as **132.41%**, a hundredth of the truth.
French, Czech, Russian, Swedish, Ukrainian and Uzbek group with a narrow space instead; Spanish,
Italian, Polish and Hungarian do not group a four-digit number at all. 18 of our 50 languages were
wrong, and in 8 of them actively misleading.

**Why it happened.** Three separate places each wrote the English form: the plan data in index.html,
the figures performance.html prints (22 hardcoded `'en-US'` calls), and figures copied verbatim into
translated sentences. A figure standing alone ("+132,410%") has no words, so it has no translation key
and nothing ever looked at it.

**The rule, in one place.** `FTMNUM` in live.js. The grouping is not ours to invent: Intl gives each
language what CLDR says, Latin digits always so a page never mixes two alphabets, and only the
separators change - never the number. It is used by the trust engine's translator (legal-i18n.js, both
for figures dropped into a sentence and for figures standing alone), by performance.html through one
`LOC()` that replaces every hardcoded `'en-US'`, and by the checkout panel. 343 figures already baked
into translated sentences were regrouped by the same rule in i18n/, i18n/perf/ and i18n/legal/.

**Measured.** German now reads 1.999€ and +132.410%, French 1 999€ and +132 410%, Spanish 1999€,
English unchanged at 1,999€ and +132,410%. No English grouping is left anywhere on the German or
French trust engine.

**Guard.** `.github/tests/figure-grouping.js` - the checkout price in German, French, Spanish and
English, and the trust engine's headline. On the old code it reports 7 broken.

**Tried and dropped, with the measurement:** deferring the 220 KB Supabase script. It is 58 KB
compressed of a 758 KB first visit and does not block first paint, so it buys about 1.2 s of full
load on a slow link - and it sits on the sign-up path the owner has already been burned on twice.
Wrong trade. Also profiled the whole first visit on a throttled cheap phone: the main thread is idle
42 of 43 seconds, so nothing here is CPU-bound and no script needs optimising.

**Checked and found healthy:** the path to pay. Two taps from the top of the home page to a clear
price, three ways to pay, and the three doubts answered on the same screen (money stays in your own
broker account, pause or stop any time, FTM takes 0% of your profit). The panel is fully translated.
Also "who are you": Follow The Market Ltd, Company No. 7309997, since 2021, with a Who we are link.

**Left for the next run, with the reason:** the home page's moving counters (+132,410%, +9,846%) are
written by their own scripts after the translator has passed, so they keep English grouping; they need
the same LOC() treatment index-side, which touches the client area and deserves its own run. The same
applies to decimal points (German should read +638,6%, not +638.6%) - safe to convert from an English
source, but ambiguous enough to want its own measurement rather than riding on this.

## 25 December 2026, early - every chart on the trust engine was labelled in English

**What.** The 108 chart labels on performance.html now read in all 50 languages: "Share of weeks", the
winning and losing week bars, "63% won (226)" / "37% lost (134)", the hold-time buckets from "< 1 hour"
to "> 4 days", and the profile names on the axis. With them, the two sentences that are the charts'
conclusion ("More/Fewer weeks win than lose, and the average win is larger than the average loss.").

**Why they were English.** `legal-i18n.js` skipped everything inside an `<svg>`, and for a real reason:
SVG text does not wrap, so a longer translation runs off the chart instead of flowing onto a second
line. On top of that, `flush()` threw away any mutation root inside an svg, so a chart drawn when a
visitor opened a section was never looked at again even once svg was allowed. The charts ARE the
argument on that page, and 49 of our 50 audiences were reading them in a foreign language.

**How they are made to fit.** A label is translated, then shrunk until it takes no more width than the
English took - so it can never reach further across the chart than it did before this change. Below
0.72 of the original size it would stop being readable, so there the English is kept. A chart that
still reads beats a translation nobody can see. Measured in French, German, Japanese, Russian, Hindi,
Swahili, Spanish and Polish at 390 px and 360 px: 0 labels run off a chart, no sideways scroll, and at
most one label per language stays English (German's "Size of the average week" is the honest case).

**Guard.** `.github/tests/perf-chart-labels.js` checks both halves - the labels are translated AND
nothing runs off a chart - in French, German and Japanese at 390 px and German at 360 px. On the old
code it reports 4 broken.

**Found but not changed, because it is the owner's call** (already on the proposals above): the price
on the homepage reads "Paid monthly from EUR 50", so a visitor cannot tell what they would actually
pay without opening the chooser; and the sale line runs "until 1 January 2028", which is not a sale.

**Corrected the same morning.** The first version of the test asked that NO chart label run off its
chart, and GitHub's runner failed it on `2026 (to Nov)` - a year on an axis, which has no translation
key and which this change never touches; it already sat a hair outside its box on the old code, and
only the runner's font metrics made the difference visible. The fit rule now marks what it writes
(`data-i18n-fit`) and the test measures those 176-178 labels, with a guard so it cannot pass on zero.
Scoped to the claim it exists to defend: a translation never runs off a chart. legal-i18n.js v=10.

**Found and logged, not fixed this run:** in Arabic 8 chart labels sit outside their chart. That is an
older right-to-left layout problem, not a translation one - before this change it was 10, so this run
improved it slightly. It needs the charts themselves to lay out RTL and is its own piece of work.

**Checked and found healthy this run:** the sign-up funnel. One tap from the hero to a clean panel with
a single email field, the right promise ("FTM MACHINE trades five markets for you, day and night, by
fixed rules", "Your money stays with your broker"), and one button. No dead end, no second field, no
script error.

**How measured.** Sign-ups from non-English visitors (staff console sources), and time on
performance.html in a non-English language.

## 25 December 2026, night - the trust engine was showing pidgin, not English

**What.** `legal-i18n.js` turned every `{}` key into a regex whose slot accepts anything, then returned
the FIRST key that matched. So the two-word key `{} to {}` matched almost any sentence and beat the
precise one. On the French trust engine a visitor read:

    $10,000 grew a $13,250,959, about 183% a year
    The deepest drawdown was 32.7%, from 25 Nov 2021 a 26 Jan 2022
    100% of all 72 twelve-month windows ended in de profit
    ... and each one recovered a a new high.

The correct French sentences were in `i18n/perf/fr.json` the whole time and lost to a two-word pattern.
One swapped word inside an English sentence reads as machine-made, and it was on the page whose only job
is to be believed - in 49 languages, on four statements of our results.

**Why it happened.** The slot has to accept anything, because a figure can be `+132,410%`, `25 Nov 2021`
or `6.9 years`. That generosity is what made a short key a wildcard. 29 keys have a literal part of ten
characters or less (`{} to {}`, `{} profit`, `{} trades`, `Month {}` ...), in all 49 languages.

**The fix, in `legal-i18n.js`, two rules and no list of exceptions:**
1. the key with the most literal text wins, so a precise sentence always beats a vague one;
2. a slot holds a value - a figure, a date, a name - never a clause, so a match is refused when a slot
   runs past four words. That is what separates `25 Dec 2026` from half a sentence.

Checked against the real dictionaries in all 49 languages: no working template lost, no sentence still
eaten by a wildcard. The home page and client area were never affected - `ftm-app.js` uses a
figure-shaped slot, so `{} to {}` could only ever match figure-to-figure there.

Where no key exists the sentence now stays in plain English, which is the right answer: English is
honest, pidgin is not.

**The guard.** `.github/tests/perf-no-pidgin.js` reads the page in French, Spanish and German and fails
on the signature of the bug (an English sentence with one foreign connector in it) and on the precise
sentence being replaced by a word swap. On the old code it reports 9 broken; on the fix, none.
`legal-i18n.js?v=7` to `?v=8` on performance.html, terms.html and privacy.html.

**Also measured this run, and deliberately not changed.** The homepage's loading is already close to
what it can be: first paint 4.2 s on slow 3G and 0.97 s on regular 3G (iPhone 13, CPU 4x throttled),
only the first hero image eager and the rest on an idle callback, fingerprinted immutable JS. Two ideas
were tested and dropped on the evidence:
- moving `all-styles` out of index.html into a cacheable `styles.css` (the 470 KB sheet, of which a
  logged-out visitor uses 94 KB). First-visit paint was identical, and the live site already answers an
  unchanged page with a 304, so the saving is only ~92 KB per deploy that does not touch CSS. Not worth
  touching the most load-bearing part of the page for. Reverted.
- the hero images and the freshness watcher looked like waste in a first measurement that read
  `content-length` instead of bytes on the wire. They are not: the watcher's HEAD transfers nothing and
  the images are already deferred.

**How measured.** Sign-ups from non-English visitors (staff console sources), and time on
performance.html in a non-English language.

## 25 December 2026 - half the trust engine's statistics were English, and the guard said 0 missing

**What.** 48 statistic labels on performance.html now read in all 50 languages: Weeks tested, Profitable
weeks, the average winning and losing week, Buy and Sell trades, Average and Biggest win and loss, the
Sharpe ratio, Streaks, the hold-time buckets (< 1 hour to > 4 days), the 2nd and 3rd best and worst month,
Any 12 months, Median 12 months, the longest wait for a new high, "Every trade has a stop loss.", the month
pop-up's rows, and the headline "+132,410% total return". That is 2,401 translations.

**Why nobody saw it.** The weeks, trades and streaks blocks are not markup: performance.html's own inline
scripts write them. `check_translations.py` reads HTML and skips `<script>`, so those 48 strings were
invisible to it and it printed "0 strings missing" while 49 of our 50 audiences read the whole lower half
of the trust engine in English. It is the same blindness found one day earlier in the client area, one page
further on. The labels needed no code change: the MutationObserver added to `legal-i18n.js` on 24 December
already follows script-written content, so a dictionary key is enough - proved on one key before the other
48 were written.

**The guard.** All 48 are now in `source_strings_perf.json` and `numbered_perf.txt`, so the checker holds
them. On top of that `.github/tests/perf-stats-translated.js` reads the page the way a visitor does, in
French, Japanese and Arabic, and fails if any sample label is still English; take three keys out of
`i18n/perf/fr.json` and it breaks. It also checks the figures survive the translation and that no script
errors appear.

**"+132,410% total return"** is a figure joined to words, so it went through as the `{}` template
`{}% total return` rather than a plain key - no change to performance.html, because `legal-i18n.js` matches
patterns since this morning.

**Checked.** fr, ja, ar and de at 360 and 390 px: no sideways scroll, nothing overflowing its box, the week
figures still there (16 numbers in the French block). Translation checker: 0 strings missing.

**Still English, for the next run (all of them figures joined to words in the same inline scripts, so each
needs a `{}` template, and some need the script to build one string instead of three):**
"week of 28 Oct 2024", "62 of 83 months", "1,649 trades · 51.5% won · average +0.196%", "63% won (226)",
"Winning week +5.77%", "from $10,000 · historical test", "6.9 years", "balance · -32.73% equity",
"48.2% winning trades", "worst +22.4% · best +638.6%", "median month +6.0%", "worst day -10.63%",
"One account trading 5 markets at once: ...", "More/Fewer weeks win than lose ..." (assembled from pieces
with `${}`), "Growth · best results", and the SVG chart axis labels, which `skipEl` skips on purpose.
Also the three aria-labels on the drop-downs (Account size / Period / Risk profile for this section) and
the city names in the market-hours strip, which should go to `keep_english.json` rather than be translated.

**How measured.** Sign-ups from non-English visitors (staff console sources) and time on performance.html
in a non-English language.

## 24 December 2026, night - the sign-up panel opened in 1.3 seconds and could not be closed for 10

**What was wrong.** The panel's markup sits at 8% of the document and `FTM_openSignup` just after it, so on a
400 kbps phone the panel can open 1.3 s after the visitor arrives. Everything that makes it work lives in
`ftm-app.js`, at 71% of the document, which lands at 11.1 s. In those 9.8 seconds the panel was a box with no
way out: the X did nothing, Escape did nothing, tapping beside it did nothing, the page behind stayed locked
(`body overflow: hidden`), and "Already have an account? Log in" did nothing. Measured, not reasoned about:
iPhone 13, 400 kbps, 350 ms latency, processor slowed four times.

Who met it: every visitor from a social link. `?start=ig`, `?start=tt` and the rest open that panel on arrival,
so the cold traffic the owner is buying attention for landed in a box it could not leave. A stranger who is not
ready to give an email has one thing they want to do, and we had taken it away.

**What was built.** The panel's own controls are now wired in the early block that already opens it, next to the
sign-up early-submit that was built on 20 December. The X, Escape and a tap on the backdrop close it and give
the page back; "Already have an account? Log in" and "New to FTM?" switch panes; "No subscription yet? Take a
plan" closes it. The first step of logging in goes the same way: it is one call to our own
`/api/v1/auth-email`, which has nothing to do with the login library, so the member asks for their code at
1.3 s instead of 11.1 s and `Client log in` opens the form at once instead of holding a busy button. When
`ftm-app.js` lands it takes the panel over, finds `FTM_earlyLogin` and moves itself to the code step with the
email already filled in, so nothing is asked twice.

The two paths the early panel cannot answer honestly - a password typed into the login form, and "Forgot
password?" - hold the tap with a busy mark and fire it again the moment the real handler lands, the same
proven pattern the sign-up form uses. Nothing pretends to have happened that did not.

**No new words.** Every string reused is one already in `source_strings_js.json`, so all 49 languages were
already covered: the checker prints 0 strings missing.

**The guard.** `.github/tests/early-auth.js` (new, in CI) loads the page with `ftm-app.js`, the login library
and `ftm-calc.js` held back, opens the panel and checks all of it: the X, Escape, the backdrop, the page given
back, both pane switches, the code request going to our own server with the right email, the code step
appearing, the hand-over flag, "use a different email", a wrong email sending nothing and saying so, and that
with the whole page loaded the early handlers stand down and the real ones still work. Run against the old
page it reports 4 BROKEN before it even reaches the login step.

**Why it matters for sales.** This is the first thing a visitor from Instagram or TikTok touches, and for ten
seconds it was a trap. Judged by sign-ups from ig/tt/fb/yt/li and by bounce on the home page from social
sources.

**What this run did not do.** The 21 December note planned to defer the 58 KB login library tonight. That plan
rested on a figure that had gone stale: it said the opener was at byte 714,348, but the panel was moved to the
top of the document on 22 December, so the panel is no longer what the library is holding up. The measurement
above replaced the plan. The library can still be deferred, and should be looked at again, but it is now worth
far less than it looked.

**Next run.** The sentence the code step writes, "Code sent to <email>. It expires shortly, so enter it soon.",
and the link under it, "Use a different email, or resend the code", are built by joining strings to a value, so
they are English in all 49 languages - in `ftm-app.js` today and in the early path that now mirrors it. They
want one `{}` template each in `source_strings_js.json`, which fixes both places at once. Same family as the
trust engine's remaining English lines.

## 24 December 2026, morning - the trust engine fell back to English the moment you touched it

Going after the 13 English fragments logged this morning, I found something worse underneath them.
legal-i18n.js calls translateTree(document.body) ONCE, when a language is chosen, and has no
MutationObserver - unlike the client-area engine, which has had one all along.

performance.html is the page the owner had filters built into on 14 December: every chart and table
carries its own period, account size and risk profile drop-downs, and each one redraws its section
with script. So the page translated itself on load and then undid that the first time a visitor used
it. Measured on an iPhone 13 at /performance.html?lang=fr:

  on load             Meilleur mois ... Pire mois
  after risk profile  Best month ... Worst month
  after account size  Best month ... Worst month
  after the period    Best month ... Worst month

and it stayed English until a reload. On the one page whose whole job is to be believed, in all 49
languages, for anyone who did the thing the page invites them to do.

The fix is the watcher the other engine already had: legal-i18n.js now follows the page instead of
translating it once, with guards (wroteText / wroteAttr / wroteHtml) so it never re-translates its own
output, batching on a timeout, and unwatch() in restore() so switching language still puts the English
back. A filter change costs about 185 ms more. terms.html and privacy.html use the same engine and
still translate. The script tag went to ?v=5 on all three pages so visitors actually get it.

With the page holding its language, the remaining gap is just dictionary: "Trades a month" and "Days
with a trade" were missing, so the month facts card read half French. Added in all 49 languages, in
the site dictionary where their siblings ("Best month", "Period") already live.

Test: .github/tests/perf-stays-translated.js - it passes on the new engine and fails on the old one
with exactly the three filter regressions.

**Next run.** Two things are left on this page. The sentences built from figures are still English in
49 languages - the risk sentence ("Drawdowns of 20% or more happened 14 times in 6.8 years..."), the
proof paragraph, the weeks caption and the method line - because legal-i18n.js has no {} pattern
support, unlike the app engine's buildPatterns; adding it would translate all of them with no change
to performance.html. And SELECT and OPTION are in the engine's SKIP list, so every drop-down on the
page reads English ("All time") in every language, which is odd next to translated prose.

## 24 December 2026, 08:00 - the listen check has been passing without listening

Checking today's 5 stories for the signature, I found faster_whisper is not installed in this
container. buildvid.py's heard() catches that and returns `True, 'no speech check available'`, so the
owner's rule of 23 November - transcribe the finished video and read it back, and never risk a word
with two pronunciations - has been reporting clear on every video built here without hearing a thing.
It fails open, which is the same shape as the translation guard found this morning: a check whose
false answer looks exactly like a pass.

Today's stories are fine and were left alone: all five end with the signature on screen, and the
shared Jon clip (social/videos/assets/signature.mp4, 5.55 s) aligns to the exact end of each one
(envelope match 0.58-0.73, ending 0.00-0.05 s from the end), which is how signature.py builds them.

PROPOSAL FOR THE OWNER (needs his approval, so not done): add faster_whisper to the environment's
setup script so the listen check is real on every video this session builds. A pip install here is
lost when the container is reclaimed, so the setup script is the only durable place. Until then,
heard() should at least say so loudly rather than return a pass - worth a small change in a later run.

## 24 December 2026, morning - half the client area was never translated at all

The run before this one fixed six sentences the client area builds in code. Looking for the rest, I
found the cause under them, and it was not six sentences.

The translation engine is built inside ftm-app.js and handed out as `window.FTM_I18N`. But about
fifty helpers across index.html and ftm-app.js are written as
`(window.I18NE && I18NE.t) ? I18NE.t(x) : x`. That name was never exported. The guard was false on
every page load, in every language, so every one of those helpers quietly returned the English and
nobody saw an error. Measured in a real browser with the engine working: the page heading came back
"Un trading automatise qui suit des regles, pas l'humeur.", and the same engine asked through that
guard came back "Pause trading" instead of "Mettre le trading en pause".

So a visitor in French, Arabic, Japanese or Hindi read a translated page with English scattered
through everything the page wrote while they used it: the sign-up panel's progress, the trade hints,
the session clock, the report sheet, the alerts. On a page that asks a stranger for money, that reads
as a site half-finished.

The fix is one line - the engine is now exported under the name every helper already checks - plus
the seven messages that were joined together in code, which never reached the dictionary at all and
are now `{}` templates translated into all 49 languages. The checker was taught to read the
member-facing scripts and fail on any English sentence joined to a value that never reaches the
translator, so this class cannot come back silently; .github/tests/js-text-i18n.js holds the export,
the templates, and the fallback that keeps a missing key showing English rather than nothing.

Why it was invisible for so long: the engine also walks the DOM and translates text nodes, so the
page looked translated. Only text written by script after that walk stayed English, and only a
reader in another language would ever see it.

**Next run - the same fault on the trust engine (task #104).** performance.html is translated by
legal-i18n.js, which exports NOTHING to window: `tr()` is private to it. So the trust engine's own
inline scripts have no way at all to translate a line they build, and 13 English fragments are joined
to figures there - 'Starting balance', 'Account balance and drawdown', 'Return per year', 'Return of
every week', 'Winning weeks versus losing weeks', 'recovered to a new high', 'is listed with its
recovery date', 'Best month', 'Worst month', 'Trades a month', 'Days with a trade'. Fixing it is the
same shape as 24 December: give legal-i18n.js a public translator, turn those into {} templates, put
them in i18n/perf/<code>.json with build_perf.py, and extend the checker's joined_english() to read
performance.html's inline scripts the way it now reads the member-facing ones.

## DONE - the trust engine now exists for search in 50 languages (20 December 2026)
The 19 December note said the hreflang links and the sitemap entries had to wait until the text was translated,
because pointing 49 search engines at an English page is worse than leaving it alone. The text shipped earlier today,
so the rest went with it: 51 hreflang links, 49 sitemap entries, and the title, description and share text through the
same dictionary (i18n/_tools/source_strings_perf.json). Measured by impressions for performance.html in Search Console
per language, and by sign-ups from organic search. Test: .github/tests/perf-i18n.js.

## DONE - the trust engine was English only (20 December 2026)
The one page a stranger reads before trusting FTM with money is now live in all 50 languages, from
`i18n/perf/<code>.json` through the same engine as the legal pages. It follows the language chosen on the home
page and carries its own picker. Next run: the sentences its charts write while a visitor reads.

## DONE - the Portfolio had no way out, and Finance showed one kind of money out of six, 20 December 2026

**What was wrong.** The Withdrawable card drew its form only when `ready > 0`. A member with nothing
waiting saw a figure and no way to act on it, and nothing on the page said FTM pays in crypto. In the
staff console, Finance carried salaries and the requests members had already made; dividends, Earn
daily, affiliate commission and FTM prop were money FTM owed that no finance page named.

**What was built.** `api/_lib/owed.js` is one ledger over all six kinds, read from the documents that
own them. `payout_list` carries it, and Finance draws two new cards: "What FTM has to pay" (owed,
payable today, held by the board's rule, paid in total, then one row per kind with the people behind
it) and "FTM prop" (accounts, fees in, payments to confirm, what members asked FTM to do). On the
customer's side the crypto route is always on the Portfolio, each ready source is named, and the
circle sits above it.

**The bug underneath.** The ready figure and the typed amount were in different currencies on any
account not kept in euros. Both are the member's own currency now, and FTM is asked in euros.

**Guards.** `.github/tests/owed-ledger.js` (new, in CI), plus new blocks in `portfolio.js` and
`staff-area.js`. Two stale assertions were corrected on the way: the board's tile count was reading
tiles from every tab, not the board's.

## DONE - the code in the email was longer than the box on the page, 20 December 2026

**What was wrong.** A person creating an account from Malta was emailed a code of eight digits. The box on the
page stopped at six. He typed the code, the box took the first six digits and sent those, and FTM told him the
code was wrong. There was no way through it: every attempt failed the same way, and the account was never
created. Four places on the site had the number six written into them - the box on the sign-up step, the box on
the log in window, the sentence that checks what was typed, and seven lines of help text - and none of them had
any business knowing it.

**Why the number was never ours to write.** The code is made by the login service, and its length is a setting
there, between six and ten digits. Nothing in the emails FTM sends says how long it is; they simply print it.
So the page was promising a number that the page does not decide, and the day that setting moved, sign-up broke
for everybody who met it.

**The fix.** Both boxes take up to ten digits, both checks accept four to ten, and no line on the site promises
a length: "6-digit code" is now "Code from your email", in English and in all 49 other languages. The box also
no longer sends the code half-typed - it waits until typing stops before it submits, so a long code goes in one
piece. `api/v1/chat.js` carries the cause and the fix, so Ask here can answer anyone who still has the old page
in their browser: reload once, then type the whole code.

**Guarded.** `.github/tests/signup-code.js` now types an eight-digit code and checks that all eight digits reach
FTM and that the account is created, as well as the six-digit case it already covered.

**For anyone stuck right now.** The same FTM email carries a **Create my password** button. Tapping it finishes
the account without the code at all, on any version of the page.

## DONE - the Create your account button did nothing for the first two and a half seconds, 20 December 2026

**What was wrong.** A visitor who taps the link in our Instagram or TikTok bio arrives on `?start=ig`, and the
sign-up window opens over the page at once. Measured on a throttled Pixel 5 (1.6 Mbps, 300 ms latency, 4x CPU)
against the live site, three moments were timed: the window is open in front of the visitor, email box and red
button ready, at **1.65 s**; the button is first wired to anything at **4.08 s**; `window.FTM.auth`, the only
thing that can ask FTM for a code, also arrives at **4.08 s**. So for about two and a half seconds the one
button on the screen was a plain HTML form button. A tap in that window submitted the form the way a page with
no JavaScript does: the browser reloaded the page, the window closed, the address the visitor had typed was
gone, and because the opener had already taken `?start=` out of the URL the window did not even come back. They
were left on the home page with nothing, after the hardest step of all - deciding to join.

A second, smaller window followed it. Once the handler existed but `FTM.auth` did not, the handler fell into the
newsletter branch: it added the address to the mailing list and told the visitor **"Your account is ready. Log
in to open your client area."** No account had been created and no code had been sent, so the login they were
sent to could not let them in.

**Why it matters more today than yesterday.** Our two trial reels go to non-followers - people who have never
heard of FTM, on their own phones, on whatever connection they have. The bio link is the only path from the
video to an account, and this was the first thing it did.

**The fix.** A guard sits in the page in the same script that opens the window, so it is in place the moment the
window can appear. It catches any submit of a sign-up or newsletter form, stops the browser from reloading,
turns the button to its working state, and holds the sign-up until the real handler is there - then hands it
over. The real handler no longer decides anything on whether a library happened to have loaded: every sign-up
waits for `FTM.auth` (up to 20 s) and then takes the one real path. If FTM never answers it says "We could not
send the email. Please send it again." The sentence "Your account is ready. Log in to open your client area."
is gone from the page, because the page can no longer be in a position to say it.

**Guarded.** `.github/tests/signup-race.js` opens the page with `ftm-app.js` held back, presses the button
inside the window, and checks that the page did not reload, that the button shows it is working, and that the
visitor ends on the "check your email" step with their own address. Run against the old page first, it reported
9 broken, including "the tap did not reload the page out from under them" - so it is known to test the thing it
claims to test. It is in the CI list (195 tests).

**How it will be measured.** Sign-ups from `ig` and `tt` in the staff console, against the trial reels running
today and tomorrow. Nothing else about the window changed; the laptop and 390 px phone views are pixel for pixel
what they were.

**One thing it turned up.** Verifying the fix on the live site meant pressing the button for real, and the
address used for it - `notareal.address.for.a.check@example.com` - was accepted: it is now one unconfirmed
entry in the sign-up list and one address on the mailing list. No account exists (an account is only created
when the code is typed) and example.com can receive no mail, so nobody was written to. The hole is closed:
`api/_lib/disposable.js` now refuses example.com, .net, .org and .edu and anything ending in the reserved
`.test`, `.invalid`, `.localhost` and `.example`, which are names IANA keeps for documents and tests and which
no person can ever read mail at. A real person who mistypes one is told at once instead of waiting for an email
that could never arrive, and the daily sign-up count the owner judges us by stays clean. Test:
`.github/tests/disposable-email.js`.

## DONE - the trust page understated FTM by two years, in its own headline, 20 December 2026

**What was wrong.** performance.html is the page a sceptic opens to decide whether FTM is real. Its headline,
the largest line on the page, read "Five years with FTM, every trade on record." Four centimetres below it the
ticker said "Profitable years, All in one: 7 of 7", the eyebrow said "2020 to November 2026" and the Period row
said "Jan 2020 to Nov 2026". The files on disk settle it: data/trades/all5 holds 83 months, January 2020 to
November 2026, which is seven calendar years. So the one page whose whole job is trust opened by contradicting
itself and by selling FTM two years short.

**How it was measured.** The page was opened on a throttled Pixel 5 (1.6 Mbps, 300 ms latency, 4x CPU) as a
first-time visitor from Nigeria would see it; the headline was the first thing read. The span was then counted
from data/trades/all5 rather than from any page: first 2020-01, last 2026-11, 83 months, 7 calendar years.

**The fix.** The headline now reads "Seven years with FTM, every trade on record." Nothing else changed: the
eyebrow, the Period row and the ticker were already right.

**Guarded.** The headline carries data-span="years" and .github/tests/dates-live.js now reads that element and
requires the word to equal the number of calendar years in data/trades/all5. It was run against the old wording
first and failed ("the headline counts the years the data really holds, seven (Five years with FTM...)"), so it
is known to test the thing it claims to test. The day FTM MACHINE delivers January 2027, CI goes red until the
headline says eight. Checked on a laptop, a 390 px phone and a 360 px phone: three lines, no lone word at a
line end, nothing out of its box.

## DONE - the site forgot the language a visitor arrived in, 19 December 2026

**What was wrong.** FTM publishes 50 language addresses and lists all of them in sitemap.xml, so a person in
Madrid who finds us on Google arrives on `/?lang=es` and reads the whole page in Spanish. The choice was
written down (`localStorage ftm-lang = es`) but it was only ever read back when a second flag,
`ftm-lang-manual`, was set - and that flag was set by one thing only: the language picker in the menu. So the
moment that visitor opened a second page, or came back the next day on the plain address, FTM opened in
English. Every advert, every share and every search result we send to a `?lang=` address was spending its
welcome once and losing it. terms.html and privacy.html were worse: legal-i18n.js read the `?lang=` in the
address but never stored anything at all.

**How it was measured.** Live, on the real site, in a fresh browser: `/?lang=es` gave `html lang="es"` and the
Spanish headline, and `ftm-lang` did read `es`; `/performance.html` opened in English; going back to `/` gave
`lang="en"` and "Invest Today, Secure Tomorrow". Three pages, one visitor, two of them wrong.

**The fix.** An arrival on `?lang=` is now kept as the visitor's own choice - the language is stored and the
"this person chose it" flag is set with it - in ftm-app.js (home page and client area) and in legal-i18n.js
(terms and privacy). Nothing else changed: a first-time visitor is still read from their browser's own
language, and a language picked by hand still wins over everything.

**Guarded.** .github/tests/lang-remembered.js, eight checks across three separate browsers. It was run against
the OLD code first and failed four of them, so it is known to test the thing it claims to test. 191 CI tests,
0 failed. Checked on a laptop and on a Pixel 5, in Spanish and in Arabic: no layout change and the Arabic page
still turns right to left.

## NEXT, measured but not built - performance.html is a single English page to search, 19 December 2026

While fixing the home page's head, the same question was asked of the other public pages. terms.html and
privacy.html are already handled: legal-i18n.js translates their title from i18n/legal/<code>.json.
performance.html is not. It has its own title ("FTM Trust engine | FTM MACHINE results") and its own
description, carries ZERO hreflang links, and appears in sitemap.xml once, as the bare URL with no
?lang= variants - while the home page has 52 hreflang lines and 50 sitemap entries.

So the whole trust engine, which is the page that answers "is this real", exists for search in English
only. That is the natural next piece of the same work: the 50 hreflang links, the 49 sitemap entries and
its two head strings through the same headMeta() path. Not started, so nothing is claimed for it; it is
written down so the next run does not have to measure it again.

Measured again on 19 December, and it is NOT a one-run job: performance.html carries 231 distinct visible
strings, of which 50 are already in the language files and 181 are not - 139 real phrases plus 42 tickers and
formulas that stay English. 139 phrases x 49 languages is about 6,800 hand-written lines, and there is no
machine-translation path in this repository. So it needs its own planned run (or several), not a four-hour
slot, and shipping the hreflang links and the sitemap entries BEFORE the text is translated would point 49
search engines at an English page - worse than leaving it alone. The next run should not re-measure this.

## DONE - CI was failing every morning between 08:00 and 09:59, 19 December 2026

Found by the health check at the top of this run, which is the first one in weeks to happen during that
hour. The 30-account statistics fuzz is started from the clock:

    FUZZ_TZ=${Z[$(( $(date +%H) % 6 ))]} node .github/tests/stats-fuzz.js 30 $(( $(date +%j) % 97 + 1 ))

`date +%H` is zero-padded, and bash reads a leading zero as octal, so at 08:xx and 09:xx the whole step
died before the test ran: `09: value too great for base (error token is "09")`. Any push in those two
hours turned CI red and mailed the owner "Run failed", which he has asked twice never to receive.

The day-of-year was wrong rather than fatal, and had been all year: `019` was read as octal 17, so the
fuzz seed was off on every zero-padded day, and on days 080-099 (21 March to 8 April) it would have
failed outright too.

Fixed by forcing base ten, `10#$(date +%H)` and `10#$(date +%j)`. Checked every padded case (00, 07, 08,
09, 10, 23 against 008, 019, 080, 099, 365): all 30 compute, and the seed is now the real day number.
The line itself was then run at 09:xx: 6,733 checks on 30 accounts, ALL STATISTICS OK.

Worth remembering: two other tests failed in that same run (sticky-cta, signup-e2e) and neither was
real. Both are timing assertions - "appears after the first screen" waits 500 ms, "shows at once" wants
under 1000 ms and read 1057 - and both failed only because this session was running extra browsers
beside the suite. sticky-cta passed 6 times out of 6 alone on this commit and 6 out of 6 on the one
before it. Never judge a timing test while something else is using the CPU.

## DONE - 49 translated pages that no search engine could find, 19 December 2026

The site is translated into 49 languages. Every one of them is advertised to Google in sitemap.xml
(`/?lang=es`, `/?lang=hi`, ...), each has its own hreflang line, and the rendered page already fixes
`<html lang>`, the text direction and the canonical so each language URL points at itself. All of that
was right. The two things a search engine actually shows a person were not: the `<title>` and the
`<meta name="description">` stayed English on all 49.

What that cost: a person in Lagos, Lima or Lahore searching in their own language cannot match a page
whose title reads "Automated trading on your own account" in English, so the page does not come up at
all; and on the rare query where it did, the blue link and the two lines under it arrived in a language
they had not asked for, which is the cheapest click in the world to not make. The same English text was
what appeared whenever anyone shared our link on WhatsApp, Telegram or LinkedIn. Measured by fetching
`/?lang=es`, `/?lang=fr`, `/?lang=hi`, `/?lang=ar` and reading the rendered head: title, description,
og:title, og:description, twitter:title and twitter:description, all six in English on all four.

The cause is that the translation checker deliberately skips everything inside `<head>`, so these three
strings were never on anyone's list. They are now in `i18n/_tools/source_strings_js.json`, which means
the checker will refuse a push that leaves a language behind, the same as for any line on the page.

Shipped: the three head strings translated into all 49 languages, and `headMeta()` in ftm-app.js, which
runs inside `applyLang` the moment the catalogue finishes loading and writes the title, the description
and both social cards. English is untouched: `I18NE.t` returns the key unchanged for `en`. The brand
stays English in every language - the title keeps "FTM - Follow The Market | " and only the half that
describes what we do is translated. The description reuses the broker sentence already published in
every language file, so the two halves cannot drift apart. No new claim, no figure, no price.

How measured: `.github/tests/head-i18n.js` reads all 49 language files, then loads six languages in a
real browser and asserts the title, the description and both social cards are the translated ones, that
English is unchanged, and that each language page still points search engines at itself. Proven on the
old code first: it printed 18 BROKEN lines. Now 49 ok lines, HEAD I18N OK. In the CI list (190 tests).

How we judge it: non-English sign-ups in the staff console, and whether Search Console starts showing
impressions on non-English queries. This one is slow - search takes weeks, not days - so it will not
show in tomorrow's numbers.

## CHECKED, nothing shipped - the whole way in, end to end, 19 December 2026

A run spent looking for the next thing worth building, after the join funnel was repaired. Seven things were
measured on a phone and found sound, so no change was made. Writing them down so no later run pays for them
again:

- **Sign-up form.** One field. After the email it does NOT send the visitor out to their mail app: a 6-digit
  code is typed on the page, with "Open my email", "Send the code again" and a spam note. That is already the
  shape that loses fewest people.
- **The second, unlabelled box under Email** is a bot honeypot (`name="website"`, `.hp-f`). Measured: it sits
  at x -9,988 with opacity 0, so no person can see or fill it. Correct as built.
- **Language.** Detected from the browser. fr, pt, hi all arrive translated; ar arrives translated AND in
  right-to-left. A visitor never has to find a language menu.
- **The sticky "Activate FTM MACHINE" bar.** Scanned every 250 px down the whole page: shown for 76% of it,
  hidden only on the first screen and across `#pricing`, `#partner` and the footer, which carry their own
  buttons. Working as designed.
- **The social links** (`?start=ig|tt|fb|yt|li|tg`) all land on "Create your account", and the wall closes by
  the x, by Escape and by tapping outside, at 320 px as well as 360. Whether that wall should greet a social
  visitor at all is the owner's open question above; that it traps nobody is now checked.
- **The support button does not cover the sticky CTA.** They sit side by side with an 18 px gap at 320, 360,
  390 and 412 px.
- **Health.** Home 0.49 s, performance.html 0.46 s, terms 0.29 s, /api/v1/site 0.60 s; every GitHub check green.

## TRIED AND TAKEN BACK OUT - lifting the support button off the risk note, 19 December 2026

The 18 December entry left one thread: "`site-sound` also reported the floating button overlapping the risk
note at 360 px at the foot of the page, which was not chased down." Chased down now.

It is real, and it is narrower than it sounded. At the TRUE end of the page there is no overlap: the band's
`padding-bottom:80px` holds the last line at y 698 and the button starts at 710. The overlap happens only
while the last ~44 px of the page are still unscrolled - which is exactly when somebody is reading the note.
A picture at that scroll position shows the circle sitting on "...work before / engaging your money."

Two further facts found while fixing it, worth keeping:

- The circle over the text is NOT `.float-support`. It is `.snd-btn`, a separate `position:fixed` element at
  z-index 89 that sound.js positions with an INLINE `bottom`, so a stylesheet change cannot move it. Anything
  that tries to move the bottom-right controls has to go through sound.js's own positioning, which is
  owner-specified (14 Dec: the small sound button sits on the big support circle) and guarded by site-sound.js.
- Lifting both controls clear of the risk band works - 0 covered lines at 320, 360, 390, 412 and 1280 px, with
  both buttons still fully on screen - but a picture shows why that is not a fix: raised by the band's height,
  the button lands on the footer text instead, covering "...this website prevails" and the copyright line. A
  fixed button over a page of text covers SOMETHING wherever it is put; Binance, Revolut and Stripe all behave
  this way.

So it was reverted, whole, and the page on main is unchanged. It is not worth changing owner-specified,
test-guarded button positioning to move an overlap from one line of small print to another. Reopen only if the
owner asks for the foot of the page to be clear, in which case the honest answer is to hide the controls while
the risk band is on screen, not to shuffle them upward.

## DONE - the join funnel ended on "Client log in", 19 December 2026

A visitor with no account who taps **Create your account** in the hero gets the chooser "How would you like
to join?". Tapping **Activate FTM MACHINE** (or the investment card) then opened a panel headed **Client log
in** - asking a person who has just said they want to join for a password they have never had. Walked on a
360 px phone and on a laptop: the dead end was on every route through the chooser.

Cause: `intoArea()` in `ftm-app.js` remembered the choice and then clicked the header's `.js-login` button,
whose handler only un-hides the log-in pane. The `FTM_openSignup()` branch underneath it was dead code,
because the header always has a `.js-login`. So the only path it could ever take was the wrong one.

Fix: `intoArea()` now calls `window.FTM_openSignup()` first, which opens the same panel on the **create your
account** pane with the email box focused, and only falls back to the log-in click if that function is
missing. Returning members lose nothing: the signup pane already carries "Already have an account? Log in"
one tap away, and the header's own Log in button is untouched.

How measured: `.github/tests/join-route.js` walks the real funnel on a laptop and a Pixel 7, for both the
Auto Trading and the Investment card, and asserts the create-account pane is the one that opens, that log in
is one tap from there, and that the header Log in button still opens the log in. Proven on the old code
first: it printed four FAIL lines naming "Client log in". Now 15 ok lines, JOIN ROUTE OK. In the CI list
(189 tests).

## DONE - the best trust sentence we had was written only for Google, 18 December 2026

The sentence that answers a first-time visitor's biggest fear -

    Your money stays with your broker. FTM only places the trades.

- appeared six times in index.html, and every one of them was inside a `<meta>` tag: `description`,
`og:description` and `twitter:description`. It was written for search results and for link previews. A person
who actually opened the page never saw it anywhere.

Measured on the live site at 360 px, 390 px and 1280 px, reading the page as a cold visitor arriving from
TikTok. The first screen says who FTM is for ("workers, doctors, pilots, students, professionals... anyone")
and the second says what it does ("Your money, working 24/7 / Automate your trading and investments with
proven strategies."). Neither says where the money sits. For somebody in Lagos or Lisbon deciding whether an
automated trading service is a scam, that is THE question, and the page left it to a section three screens
further down ("traded automatically in your own account") in small supporting type.

The sentence now sits in gold under "Automate your trading and investments with proven strategies.", in the
section where the visitor is already asking it. Nothing else changed: no price, no plan, no figure, no claim
about results. The wording is the one already published in the meta tags, so it is not a new claim.

It was live in all 50 languages the moment it went live in English without a single new translation: the whole
sentence was already translated in every `i18n/<code>.json` from the meta description, so keeping it as ONE
string instead of splitting it into two spans left the checker at "0 strings missing". Splitting it would have
needed 49 hand-written halves and a sentence-boundary guess in Chinese, Japanese, Thai, Hindi, Burmese, Khmer
and Amharic.

Checked: 360, 390 and 1280 px (two balanced lines, the break falls at the sentence, nothing past its box, no
sideways scroll), gold on every width - the first attempt put the rule inside an existing
`@media (max-width:760px)` block, so it was invisible on laptops until it was moved to the top level -
first-screen rebuilt, scripts parse, translation checker 0 missing, 188 CI tests green.

How we measure it: sign-ups from ig/tt/yt/li/tg in the staff console, against the days before.

## DONE - the client area was getting heavier the longer a member stayed, 18 December 2026

Measured on a 390 px phone at four times the CPU slowdown. Opening the client area blocked the main thread for
about 0.7 s, and the page kept getting slower the longer a visit ran. The cause: every redraw of the equity
chart (and `F.render()` runs on every live refresh, unit switch, period change and language change) created a
NEW ResizeObserver on the chart, a NEW two-second interval and ten more pointer listeners on the same element.
After twenty redraws, twenty intervals were firing every two seconds and one finger move over the chart ran
twenty handlers, each one able to call `F.render()` again. On top of that the whole home page - 224 animations,
marquees, SVG draws and two looping videos - kept running behind the client area where nobody could see it.

Fixed at the root: the chart wires its listeners once (`svg._cvWired`); the dashboard's eight sections are drawn
in steps instead of in one 0.7 s block; long figures are measured on the part of the page the member is looking
at first and the rest follow in 22 ms slices; and everything outside the client area stops moving while it is
open, videos included. Test: `.github/tests/app-speed.js` fails if a redraw ever adds a second observer, timer
or listener again, or if the home page keeps animating behind the client area.

## DONE - the sign-up panel never said what FTM MACHINE is, 18 December 2026

Measured on a 360 px phone against the live site. A visitor coming from Instagram or TikTok meets the sign-up
panel before anything else, and the panel showed a figure (+132,410%), where the figure comes from, and the line
about the broker. Nowhere did it say what FTM MACHINE actually does. A cold visitor was being asked for an email
on the strength of a percentage alone.

One line now sits between the figure and the broker line:

    FTM MACHINE trades five markets for you, day and night, by fixed rules.

It answers the three things a first-time visitor needs in eleven words: what it is (a machine that trades), what
it covers (five markets), and why it can be trusted (fixed rules, no person deciding). It uses the three pillars
the owner and his wife set on 22 November - time, emotion, system - without naming them.

Checked: 360 px and 390 px (two lines, no lone last word, nothing past its box, no sideways scroll), all 49 other
languages through fits-every-language, first-screen rebuilt, 184 CI tests green.

How we measure it: sign-ups from ig/tt/yt/li/tg in the staff console, against the days before.

## DONE - the company's own name was being cut in half on every phone, 18 December 2026

Measured on the live site at 360 px with a real browser: the words **FTM MACHINE** were broken across two lines in
five places, one of them the price screen, which read

    One plan for every market FTM
    MACHINE trades.

That is the screen where a visitor decides to pay, and the product's name arrives split in two. Four of the five
were bound with a non-breaking space, which costs nothing and creates no new translation key (the runtime's `norm()`
and the checker both collapse it). The other two were fixed by writing less:

- The price screen's line is now **"One plan. Every market, every risk profile."** - shorter, no name to split, and
  it no longer repeats the "All markets and all 3 risk profiles" line directly beneath it. New in all 49 languages.
- **"How FTM MACHINE works"** could not be bound: held on one line it ran past its box at 360 px, and allowed to
  wrap it left "works" alone on a line. Shrinking the heading enough to fit would have taken it to 24 px against
  37 px for every other section title. So it is now **"Your account in three steps"** - the owner's own approved
  wording (CLAUDE.md, 14 December), shorter, and it leads instead of promising an explanation. The eyebrow above it
  already says "How it works", so nothing is lost. All 49 languages already had the phrase; `how.title` in
  `i18n/_keyed_english.json` now points at it.

Guarded by a new check in `.github/tests/phone-lines.js`: at 360 px and 390 px no FTM name may be cut across two
lines. It caught both of my own first attempts - the bound heading overflowing its box, and a sixth split at 390 px
that 360 px had not shown.

What it is measured by: sign-ups from the homepage (staff console sources). This is the price screen, so it is the
screen where polish is worth the most.

Applies to all accounts, past and future: yes

## DONE - the Portfolio counts only what is really yours, 18 December 2026

The owner went through the Portfolio and found four figures that were not his. All four had one cause each, all in
shared code, all fixed for every account past and future (HANDOFF.md section 00A3):

- **The phantom 8,571.** `ftm-app.js` seeded every member's `F.invest.investments` with two demo rows so the
  Investment page had something to draw. The Portfolio added them up, so everybody was shown an investment that was
  not theirs, and one member's total read five figures against a real balance in the hundreds. The seed is now `F.invest.sample`, the list starts
  empty, and the Portfolio fetches the member's own investments itself.
- **FTM shares at 0.0%.** A login with no shareholder row now says so plainly instead of printing a percentage, and a
  holder sees their part of FTM income.
- **Income, not revenue.** The 10% for principal shareholders and the 5% for public shareholders were being taken off
  the gross payments. They are now taken off income: what came in, less every cost of the same days (the cost list and
  the salaries FTM really paid). One formula, `F.incomeMine`, used by the shares page and the Portfolio.
- **The circle sits higher.** The broker and investment lines moved under the "Where your money is" ring.

Also: the staff console confirms every save again (the list used to redraw over its own message), and one refused
request no longer signs a member out - FTM waits, tries three times, and never signs anybody out while they are
offline. That one was costing sign-ups quietly: a member thrown back to the login screen mid-session often does not
come back.

Applies to all accounts, past and future: yes

## DONE - every button now says what it does, 18 December 2026

The owner's rule of 17 December ("Each one takes you straight to a section that's active or activates it, not to
explain. Our wording should always be directional") was written down but never enforced, and the site was still
full of the exact words he banned. A first-time visitor on a 360 px phone met "See subscription plans" twice on
one screen, and the markets section offered "Learn more" five times.

Changed everywhere, in all 50 languages in the same commit:

- "See the plans", "See subscription plans", "See plans" (11 places) -> **Take a plan**, his own wording. It is
  also half the width, so the button stops being the widest thing on a phone screen.
- "See performance", "See the performance" (4) -> **Open performance**.
- "See the full performance record ->" (2) -> **Open the full record ->**.
- "Learn more" in the five market cards -> **Open the results** (they open that market's record).
- "See the full test" -> **Open the full test**; "See all {} positions" -> **All {} positions**;
  "See less"/"See more" -> **Less**/**More**; "See our support desk" (terms, privacy, performance) ->
  **Open our support desk**; staff console "See it in Community"/"See shares" -> **Open ...**.

It cannot come back: `.github/tests/words.js` now reads every `<a>` and `<button>` on the four public pages
(694 labels) and every label the scripts build with `tr(...)`, and fails on any that opens with See, Learn more,
Read more, Find out, Click here or "Choose a plan to". A full sentence is prose and is left alone, which is why
"See section 6.5 of the Terms" still stands.

What it is measured by: sign-ups from the homepage (staff console sources). A label that names the next step is
the cheapest conversion work there is; nothing else on the page changed, so the comparison is clean.

## MEASURED, nothing to fix - the homepage is already fast, 18 December 2026

Before picking the work above, the loop measured the live site on a 360 px phone at 4x CPU throttle:

- Fast 4G: first paint 388-660 ms, largest paint ~1.0 s, load 3.2-3.5 s.
- Slow 3G: first paint 824 ms, largest paint 1.5 s.
- The document is 1.16 MB raw and 267 KB over the wire (brotli); the rest of a first visit is 525 KB.

The head/hero split of 15 December is doing its job: the first screen does not wait for the 457 KB stylesheet.
Speed is not what is losing visitors, so the remaining layout idea below is not worth its risk.

## NOT SHIPPED, and now we know why - laying out the homepage only as far as the visitor has reached, 18 December 2026

Built it, measured it, found a second problem and took it back out. The page on main is unchanged.

What is now certain, and worth the run on its own:

- The cost is real and it is all `main#top`: a full relayout (the web font swapping in on a first visit, a
  language switch, turning the phone) took 105 ms on a phone frame throttled 4x, and 5 ms with `main` hidden.
- `content-visibility:auto` on every section after the trust band takes that to 22 ms at 390 px, 26 at 360 and
  768, 44 at 1280.
- The 1,586 px the 15 December trial added was not a mystery and not a reason to drop the idea:
  `contain-intrinsic-size` is the CONTENT box, not the border box. The trial fed it
  `getBoundingClientRect().height`, so every section came out its own padding too tall. Subtract the padding and
  the border and the page is the same length to the pixel - 19,776 px at 390 and 19,096 px at 1280, cold and
  warm, at 360, 390, 768 and 1280 - and a full-page picture before and after matches to SSIM 0.995. The measured
  content-box heights per breakpoint are in the session notes; measuring them again takes two minutes.

What stopped it, and what the next run has to solve first: a section the visitor JUMPS to is blank for a moment.
`#pricing` scrolled into the middle of the screen still had an empty `innerText` 400 ms later and only filled in
after about 1.6 s. Scrolling down to it normally is fine, because the browser renders a section before it is
reached; a menu jump is not. That is a flash of nothing on the page whose job is the first impression, so it does
not go out unattended. It was the price-line test that caught it, which is the test doing its job, and the right
answer is to fix the page, never to make the test wait longer. `site-sound` also reported the floating button
overlapping the risk note at 360 px at the foot of the page, which was not chased down.

CLOSED on 18 December, after the measurement above. The win is 83 ms of layout on a throttled phone, once, on a
page whose first paint is already 388-660 ms. Against that: the nine sections the menu jumps to are most of the
page's height, so excluding them leaves little; keeping them in means a section can be blank for a moment on a
jump; and `contain-intrinsic-size` would have to be re-measured per breakpoint AND per language, because a
translated section is not the height of the English one. The cost/benefit is poor and the risk lands on the first
impression. Do not reopen it without a new reason - a real speed complaint, or the page growing much longer.

## DONE - the red run of tonight: a test was measuring with a tool the runner does not have, 17 December 2026

Straight after the wrapper above went in, GitHub turned "Client area buttons" red on the earlier commit and mailed
the owner. Not a flake, and the wrapper was right not to retry it: day-music.js called ffmpeg to read the length and
the loudness of the 19 day pieces, and ffmpeg is not installed on the ubuntu-24.04 runner. Every piece failed, and
because the message printed only the first four of the list, four of nineteen looked broken while the truth was all
nineteen. The length and the loudness are measured in the browser now, from the decoded audio, with ffmpeg kept as a
second opinion where it exists; the message carries the number of failures. Proved both ways here, including with a
fake ffmpeg that exits 127. No other CI test calls ffmpeg or ffprobe.

## DONE - one browser hiccup can no longer fail the whole run and mail the owner, 17 December 2026

The oldest item on the open list, and the one that costs the owner something every time: twice a test has died
on the GitHub runner with "Execution context was destroyed, most likely because of a navigation" - live-recovery
on 12 Dec and figures-fit on 10 Dec - forty minutes into the single long job, on commits that had nothing to do
with either test, neither reproducible here (live-recovery passed 5 of 5 alone and 183 of 183 three times). That
is the runner tearing the page down under load, not a fault in the page, and it turned the whole run red and sent
the owner a "Run failed" email, against his standing instruction of 1 December.

Every one of the 184 tests in .github/workflows/buttons.yml now runs through .github/tests/retry-flake.sh, which
repeats a test ONCE and only when both are true: the log carries that signature (or "Target closed", "Protocol
error", "browser has disconnected") AND no line of it says BROKEN or FAIL. So a real failure is never retried,
never hidden, and its output is still printed in full. run-ci.sh reads the same list through the same wrapper, so
what runs here is still exactly what runs on GitHub.

The wrapper has its own test, .github/tests/retry-flake-check.js: it builds fake tests that count their own runs
and checks all six cases - a pass runs once, a BROKEN failure runs once and fails, a torn-down browser runs twice,
a hiccup that passes the second time ends green, an assertion failure is not retried even when the browser also
died, and every test in the workflow goes through the wrapper with the extraction still finding all 184.

Measured: 184 CI tests, 0 failed. Why it matters for sales: a red run blocks every improvement behind it until
someone looks, and the owner stops trusting the mails he does need to read.

## DONE - the homepage stops animating while a member is in the client area, 15 December 2026

Found while a borderline test refused a push. With the client area open on a phone, 32 CSS animations were
still running, 27 of them on the marketing page behind it - a page the member cannot see. The page was
already hidden (content-visibility, visibility) and a CSS rule tried to pause it, but a rule cannot reach
into a subtree whose style the browser has stopped computing, so the animations kept ticking. They are
objects, so they are now paused as objects: when the client area opens, every animation inside main#top,
the footer and the top bar is paused (the floating support and sound button stays alive), and closing the
area starts them again. 32 running became 5. Measured: 30 running before, 4 while open, 29 after closing.

The gate itself was also wrong. It measured one 10-second window on a shared machine and compared it with a
limit the page sat 2% under, so it failed about half the time for reasons that had nothing to do with the
site. Other work on the machine can only ADD style work, never remove it, so it now takes up to three
windows and judges the lightest one - the honest estimate of what the page itself costs, and a real
regression still raises every window. The pause and the resume are now checked by the same test.

## DONE - the sound button was burning a phone's battery on every page, 15 December 2026

The find of the day, and it was hiding behind a flaky test. With the client area open and nobody touching
anything, a slowed phone was doing 1.18 seconds of style work every 10 seconds. Pausing the animations one
at a time named the culprit in one run: `sndPulse`, the gold ring that pulses on the sound button until the
visitor's first tap, cost 732 ms of that 1,074 ms. Everything else together cost about 175 ms.

Why: the pulse animated `box-shadow`, and the button carries `backdrop-filter: blur(10px)`. A shadow cannot
be handed to the compositor, so every single frame re-ran style, repainted the button and re-blurred the
backdrop behind it - on the main thread, on the homepage, on every page, for every visitor, from the moment
the page loads until they tap. It is the first thing a phone does when it arrives at FTM.

The ring is now a `::after` circle that animates `transform: scale()` and `opacity`, which the compositor
owns. The look is the same gold ring expanding and fading. The equalizer bars had the same disease -
animating `height` four times over while the music plays - and now animate `transform: scaleY()` from a
fixed height.

Measured, same test, same machine: 1,182 ms of idle style work became 449 ms. A 62% cut, and it is paid
back on every phone that opens the site, not only in the client area.

Two smaller things found on the way. The marketing page behind the client area was still running 27
animations: it is hidden and a CSS rule tried to pause it, but a rule cannot reach into a subtree whose
style the browser has stopped computing. The animations are objects, so they are paused as objects now
(the floating support and sound button stays alive) and started again when the area closes: 30 running
before, 4 while open, 29 after. And a timer rewrote `aria-expanded` on every row of every table four times
a second whether or not it had changed - 975 pointless writes in 8 seconds, now written only on a change.

The gate itself was also wrong: one 10-second window on a shared machine against a limit the page sat 2%
under, so it failed about half the time for reasons outside the site. Other work on the machine can only
ADD style work, so it now takes up to three windows and judges the lightest one. The pause and the resume
are checked by the same test.

## DONE - Earn daily, the second way to earn in Subscribe and earn, 15 December 2026

Owner, 15 December: "There should be a package in the subscribe and earn called earn daily ... So there are
two ways to earn from subscribe and earn." The first way was already there: when our channels start earning,
that money comes back to the members who followed. The second is a job. A member supports FTM on our own
accounts every day - follow and stay following, like, comment, share and repost - and is paid for the day.

Owner, same message: "We pay her EUR 1, and in order to complete that EUR 1, it's determined by how many
stars she gets. Following has 1 star, which is permanent ... If she gets all the stars, she gets EUR 1 for
that day." So each action is one star and a day pays `rate x (stars earned / stars available that day)`.
The rate and the list of actions are stored, not typed into the code, so they change in the console without
a release. On a day FTM published nothing only the follow star is available, and that smaller card still
pays the whole day: nobody can like a post that does not exist.

What we can honestly know decided the design. No network will tell us who liked a post or who followed an
account; those lists are closed. On our own posts a network does tell us who COMMENTED. So a star is in one
of three states - auto (a machine really checked it), declared (the member says so; it counts and is paid
unless a reviewer rejects it), rejected - and nothing on the page is ever called proof. The permanent follow
star is FTM's to give, never the member's to claim: it is written only once someone has confirmed by eye that
the account really follows FTM. The next machine checks to add, in order of cheapness: a YouTube Data API key
(commentThreads gives the commenter's name) and Telegram, where we already hold the bot token.

Member side: `/api/v1/customer/earn-daily` and the Earn daily package in the client area - how it works,
apply with your name and your username on each account, then today's stars, six figures (stars today, earned
today, this month, earned in total, paid out, waiting to be paid) and every day you have worked. Owner, same
message: "she can see her dashboard ... like a whole statistics about this business."

Staff side: a new Earn daily section in the console - applications waiting, the people earning, every
declared star for a spot check, paused and ended places, payments made. Opening a place, setting a rate and
paying money out are owners only; anyone on the team can look at the work and reject a star they checked.
Every one of those decisions goes into the permanent record (records/<date>.json), with what it was and what
it is now.

Nothing about a person is in this repository: the whole thing lives in the private bucket at
staff/earn-daily.json. 107 checks in .github/tests/earn-daily.js cover the arithmetic, the member door (a
member can only ever write their own rows, only for today, only for an action available today, and never the
follow star), the staff ops and the page at 1440, 390 and 360 px.

Measured by the number of places working, the share of a day's stars earned, and sign-ups from our channels
(staff console sources ig/fb/tt/yt/li/tg).

## DONE - the first screen no longer waits for the whole stylesheet, 15 December 2026

The one route left on the first screen, and it was worth more than it looked. index.html carries about
436 KB of CSS and all of it sat in <head>, so the hero markup did not begin until byte 460,000 of the
stream. Measured on a cheap phone (4x CPU, ~700 kbps): first paint 5,872 ms, the hero headline styled at
6,165 ms, largest paint 6,528 ms. A visitor from Nigeria on a slow line stared at white for six seconds
before FTM said anything at all. That is the cheapest possible way to lose someone who was willing to look.

index.html now carries the sheet twice: <style id="first-screen"> in the head with the 529 rules the
first screen actually needs (63 KB), and <style id="all-styles"> straight after the hero with the
COMPLETE sheet in its original order (436 KB). Because the complete sheet comes last, the finished page
is styled exactly as it was - proven, not assumed: every element of the page was compared, computed style
by computed style and rect by rect, at 360, 390, 768, 1366 and 1920, before and after. The only
differences were the clock hands of the 24/7 dial, which are set to the real time.

After: first paint 1,648 ms, hero headline styled 1,981 ms, largest paint 2,324 ms. Four and a quarter
seconds earlier, 2.8x faster to the hero. Nothing about the page changed except when it arrives.

The split is generated, never hand-written: .github/tools/firstscreen.js rebuilds the head sheet by
asking a real browser, at seven widths and in both text directions, which rules match anything on the
first screen. .github/tests/first-paint.js holds the two in step - it loads the page with "all-styles"
stripped out and fails if the first screen renders one pixel differently.

Measured by first paint and largest paint on a throttled phone, and by sign-ups per visit (staff console).

## DONE - the site fits the phone in all 50 languages, 15 December 2026

FTM sells in 50 languages and English is the one we look at. Walking every language at 360 px found 15 of 50
broken, every one of them at a point a person taps: the menu button sat off the screen in Arabic, Czech,
Spanish, Malay and Romanian; buttons ran out of their card in Greek, Hungarian, Malayalam, Burmese, Sinhala,
Telugu and Zulu ("Activate FTM MACHINE" is a long sentence in Burmese); and the risk-profile selector gave its
three columns to the longest word, cutting a profile name off in Russian, German and Greek. Worse, the gold
mark on that selector is sized at exactly one third, so with uneven columns it marked the wrong profile - and
in Arabic, Farsi, Hebrew and Urdu it marked the opposite one, because it moved with `left` and a transform
that does not flip.

Four root causes in CSS, not 15 patches: buttons wrap on phones, the top bar shrinks instead of pushing the
menu button out, equal columns use `minmax(0,1fr)`, and the sliding mark uses `inset-inline-start`. Spanish and
Arabic also got the short log-in word every bank uses ("Entrar", "دخول"). After it: 0 of 50 languages broken at
360, 390 and 1440.

Measured by the sweep itself (15 of 50 -> 0 of 50) and locked by .github/tests/fits-every-language.js.

## DONE - the Vision 2030 figures now say they are goals, 15 December 2026

A first-time visitor on a 360 px phone meets the trust section ("Verified Performance - Risk Transparency -
Long-Term Philosophy") and, one screen later, three big numbers: 10M+ users worldwide, $1T+ monthly volume,
2021 established since. The qualifier, "Vision 2030", was 11 px of gold BELOW them, in English only (it sits in
keep_english.json), and on laptop the strip scrolls sideways, so at most moments a number stood on screen with
no qualifier at all. FTM plainly does not have ten million users. A visitor who reads one number as untrue
reads the backtest the same way, and the backtest is the only thing we have to sell with. That is the single
cheapest way we were losing sceptical visitors.

The figures and the layout are untouched - the owner decided on 7 December to keep them, moving, with
Vision 2030 under them. What changed is that they now say what they are, in all 50 languages:
one line above the strip ("What FTM is building towards by 2030, not today's figures.") and a badge on each
figure that travels with it - "2030 goal" in gold on the two goals, "Today" in green on "Established since 2021".
Test: .github/tests/vision-goals.js (laptop 1440, phones 390 and 360, English and German).

Worth telling the owner at the next evening report, since he looked at this strip himself on 7 December.

## DONE - FTM prop proof card, 14 December 2026

The proof card said "Funded accounts lost: 0". FTM ENGINE, reading the EA's own test output, reports that this
holds for Conservative and Balanced but that 1 of 38 funded start dates reached the limit on Growth - FTM's own
guard closed it 0.2% above the firm's line, the firm never closed it, and it ended the 12-month window at -10%,
so the engine counts it as lost. A figure we know to be untrue cannot stay on a page while we wait for wording,
so it is off.

The card now reads "Challenges passed 97% - Challenges lost 0 / 178 - Months in profit 88%": true for all three
profiles, stronger than what it replaced, and needing no caveat. The honesty line about that one Growth account
is a separate proposal on the owner's list; the page does not depend on it.

## Proposals that need the owner (never done without him)
- (1 January 2027, measured) On a 390 px phone the price first appears 6,038 px down a 18,962 px page: seven
  screens after the hero, behind Money working 24/7, the automation band, the busy-people band and Performance. A
  visitor who came to ask "how much?" scrolls seven times or leaves. Proposal for the owner: move the FTM MACHINE
  plans band (or one price line with a button to it) to right after Money working 24/7, third on the page. It is a
  change of the page's order, not of any price, so it waits for him; the 21 December to-do item about his one
  sentence on price is the same question.
- The trust engine headline says "Five years with FTM, every trade on record." but the page covers January 2020 to November 2026, and every other figure we publish says 7 of 7 years. Proposal: change it to seven years (a claim about results, so it is the owner's call).
- The "FTM scores ★★★★★ 4.5 out of 5 based on Performance" strip under the hero uses Trustpilot-style green stars for a score FTM gives itself; scam-wary visitors may read it as a fake review score. Proposal: remove it, or replace it with the real Trustpilot rating once there are reviews (owner list A6).
- A Nigerian payment provider (Paystack/Flutterwave) next to Stripe: many visitors from Nigeria cannot pay by card in EUR (owner list A2). Crypto is now done (USDT and Bitcoin, 13 Dec); naira by card or bank transfer still needs the owner's decision on a provider.
- Show visitors, with no account, that FTM MACHINE is trading RIGHT NOW (10 Dec, from the Deriv benchmark: their TradersView hands over real market analysis before registration, and our equivalent asset is the live engine). Today's outage made the gap plain: a sceptic can see seven years of audited trades but cannot see that anything is running this minute, which is the one thing a backtest cannot fake. The public day-result API already refuses today's date until the day card is posted after 18:00 and exits before the open-trades block, so the figure is unreachable all day; that is a small, safe fix. What needs the owner is the consequence: the same strip that says "trading now, 5 markets open" has to say something honest on a day like today, so visitors would see our outages. The engine side is now covered (FTM ENGINE added a price-feed alert to the owner's phone on 10 Dec) and the status page already shows it to members. Proposal: yes or no to visitors seeing it too, and if yes, whether an outage shows as "prices are not arriving" or only as the strip going quiet.
- (ANSWERED 13 Dec, no longer the owner's to decide) The sign-up sheet over the whole homepage for link traffic.
  Rather than ask him to guess, paid links now split 50/50 and the campaign measures it. Organic links are unchanged
  until the paid arms report. See the entry below.
- Invented review quotes: decided 6 Dec, each real Trustpilot review replaces one (29 samples left). The 10M+ / $1T+ / 2021 figures: owner decided 7 Dec 2026 to keep them, moving, with "Vision 2030" under them; no longer a proposal.

## 22 December 2026 (sales loop + daily review) - the band under the hero had no figure that was real yet

**What was wrong.** After the hero, the first band a visitor meets is "Money working 24/7": three trust cards, the
24/7 dial, and a scrolling strip of three figures - 10M+ users (2030 goal), $1T+ monthly volume (2030 goal), 2021
(established). Its own caption says "What FTM is building towards by 2030, not today's figures." So the first screen
after the hero contains no evidence that FTM MACHINE is running at all. The proof exists further down (the live
alerts, the trust engine, the calendar), but a stranger from TikTok decides whether to keep scrolling long before
that. The benchmark the same day (Elliott) showed the opposite habit: one hard figure, with a date on it, up front.

**What was built.** A slim live line under "Money working 24/7": a beating dot, "FTM MACHINE is trading now", the
month's result and the month's trade count, and "Open the record" into the trust engine. Every figure comes from the
engine's own day card (`/api/v1/community?dayresult=`), the same source as the homepage alerts and the 6 p.m. posts:
the percentage is the engine's `mtd`, never a calculation of ours, and the trade count is the sum of the month's
days.

**What it never does.** It does not appear at all when the engine sends no month figure (an outage sets `mtd` to
null), when the month is not in profit (the owner's rule: sales texts never mention loss months), when the only card
we hold is last month's (the 1st of a month), or when the call fails. There is no fallback text and no typed figure,
so the line is either true today or absent.

**It also made the page lighter.** The strip and the live alerts now share one request for the day
(`window.FTM_DAY`), so the homepage asks the engine for a given day once instead of twice.

Measured by sign-ups from social sources (staff console ig/fb/tt/yt/li/tg) against the days before.
Test: .github/tests/live-proof.js (shown with real figures; hidden on a null month, a loss month and an outage; one
request per day; fits a 360 px phone and a laptop; no script errors).

## Open ideas (biggest expected effect first)
- Stories, found 13 Dec, CLOSED 14 Dec (not a defect): the "pause 1.2 s" audiocheck reported on some daily stories was the tool being called without --music. A storyvid.js story has no voice at all; its only speech is the signature, so the music bed's own cut at 3.3 s and its 0.8 s fade-out read as pauses against a voice threshold raised by Jon's signature line. audiocheck.py documents exactly this case and the daily job uses the flag: all five stories of 14 Dec return clean with "audiocheck.py <file> --music". Nothing in stories.py to fix.
- (DONE 17 Dec, see above) CI fragility: one browser hiccup no longer fails the whole run. Every test goes
  through .github/tests/retry-flake.sh, which repeats it once and only when the browser was torn down with no
  assertion failed.
- Health note 30 Nov: Vercel's firewall shows a "Security Checkpoint" challenge to scripted requests from cloud networks (curl from this session got 403 on about half the requests); real browsers and GitHub's live check pass. Check with a browser or the Live site check, not curl.
- (DONE 15 Dec, see above) Splitting the head stylesheet. Moving the whole sheet to a cached file is still
  settled and must not be retried - it makes the first paint worse. The split that worked keeps the complete
  sheet in the document, after the hero, so the cascade cannot change.
- (CLOSED 21 Dec with figures, do not reopen) Making `all-styles` an external cached file. Measured on a
  400 kbps phone: the sign-up panel becomes ready 1.5 s LATER and the login library 1.9 s later, while the
  first paint does not move. The bytes are the same; they only arrive over two connections sharing one line.
  Earlier entries in this log called this "the real lever" - they were reasoning, not measuring. The full
  table is in the 21 December entry.
- (CLOSED 18 Dec, do not reopen without a new reason - a real speed complaint or a much longer page) Laying
  out the sections below the fold only when they are reached. The full reasoning is in the 18 December entry
  below. This bullet used to read as an instruction to try again; it is not one.
- The hidden overlays are NOT a speed problem: #appView (the client area, 3,229 nodes) and the rest are
  already `display:none` and cost nothing in layout (measured 15 Dec). Do not spend a run moving them.
- Speed: load the login library (supabase, 220 KB) later. Checked 30 Nov: the auth code calls it synchronously in many places (FTM.auth.ready() at parse time); deferring it risks breaking login for a small first-visit gain (it is cached afterwards). Only with a careful refactor.
- Trust above the fold, live part: a "today on FTM" strip (last trade, month so far) near the hero, from the live engine data (the fixed proof line under Get started was removed by the owner on 4 Dec; do not change the hero without him).
- Checkout: show the monthly plan (€99, 2 months for 1) first for visitors from countries with lower incomes.

## 14 December 2026 (daily review) - on a small phone, Get started looked finished when it was not

Seven buttons on the homepage open one panel: "How would you like to join?", with Auto Trading, Investment and
Affiliate Marketing, and below them "Create your account". It is the one screen where a visitor chooses, so
whatever is not on it does not exist.

Measured on the live site, panel open, nothing scrolled:

- 320x568 (iPhone SE): the main card runs to 638 px on a 568 px screen, so **its "Activate FTM MACHINE" button
  was off the bottom of the screen entirely**, and the second card began 90 px below the fold.
- 360x640: the main card ended at 638 px on a 640 px screen - the first screen stopped exactly at the card's
  edge, with 0 px of the second card showing.

The second case is the worse one, because nothing looks wrong. A page that cuts a card in half invites a
scroll; a page that ends cleanly at a card's edge reads as the whole panel. On that phone a visitor could
reasonably conclude that Auto Trading was the only way in and that there was no account to create.

The panel is 1,517 px of content in a 640 px window, so the fix is not to fit everything - it is to make the
first screen honest: the main card whole, its button tappable, and enough of the next card visible to say there
is more. Two rules, both tied to the height of the screen rather than its width, so a phone that already fits
is not touched:

- under 760 px tall, the lead paragraph goes (three big cards with names, a sentence and a button each explain
  themselves better than a sentence telling you to choose one);
- under 620 px tall, the panel's own spacing tightens - padding, the gap under the card icon, the gap under the
  heading. Spacing only: no text shrinks, so nothing is harder to read on the smallest screen.

Measured after, same panel, no scrolling. The main card and its button are whole on every size, and the second
card shows: 320x568 42 px (was -90, button off-screen), 360x640 76 px (was 0), 375x667 127 px, 390x844 210 px
(unchanged), 412x915 281 px (unchanged), tablet and laptop unchanged, all three cards still side by side. The
lead sentence stays in the page everywhere, so its translation is never lost, and it is still shown on every
phone tall enough for it.

Test .github/tests/start-panel-fit.js (6 sizes from a 320 px iPhone SE to a laptop): the panel opens with all
three ways in; the main card ends on the first screen and its button is fully visible; the next card shows at
least 30 px on every phone; the panel scrolls down to "Create your account"; it never scrolls sideways; the
lead sentence is in the page everywhere and shown wherever there is room; and no script errors. With the two
rules removed the test reports 7 broken checks, including the off-screen button on the iPhone SE.

Measure: panel opens that end in a card tap or an account, against panel opens that end in a close.

Also checked this round and found clean, so it is not re-checked next time: all 26 homepage CTAs reach a live
handler (the two that looked dead, #affiliate and #open-account, have delegated handlers; the first match was a
hidden twin inside the nav dropdown); the plan chooser fits a 360 px phone with the price, Continue and the
three trust facts on one screen; ?start= attribution is captured and carried for 30 days; robots.txt points at
the sitemap; and the client area shows no side-scroll, no clipped figure and no script error across all eight
views at 360, 390 and 1440 px.

## 14 December 2026 (sales loop, late morning) - a person who sees a video and searches our name later

Our only traffic is social. The path that matters is: someone watches a TikTok or a reel, does not tap
anything, and three days later types "FTM Wealth Nation" into Google. Until today nothing on the site told a
search engine that ftmwealthnation.com, the TikTok account, the Instagram account, the YouTube channel, the
Facebook page, the LinkedIn page, the Telegram channel and the X account are one company. Every public page
had Open Graph and Twitter cards, which are for the preview when a link is pasted, and no structured data at
all - not one application/ld+json block anywhere in index.html, performance.html, terms.html or privacy.html.

So the brand search had nothing to anchor it: no logo beside the result, no company record, and no connection
between the site and the accounts the person actually saw. That is the whole value of a social post walked
backwards.

The homepage now carries one JSON-LD graph of three nodes, built only from facts the page already states in
public:

- the company: Follow The Market Ltd, company number 7309997 (the same number as the footer), trading since
  2021, the 512 px FTM mark as its logo, "Invest today, secure tomorrow." as its slogan, and sameAs pointing
  at all seven social profiles the footer links to;
- the site: its name, its publisher, and the 50 languages we actually ship, taken from the same i18n files
  that feed the hreflang set added yesterday;
- the page itself, tied to both.

The trust engine carries a smaller graph pointing at the same company record, so the two pages read as one
site. terms.html and privacy.html get none: both are noindex, so it would be data no one reads.

Two things were needed to make it true rather than decorative:

- A ?lang= page must describe itself. The small script that already repairs the canonical and og:url for the
  49 translated homepages now also rewrites the WebPage node, so /?lang=fr says it is the French page in
  French, not a copy of the English root. A code we do not have (?lang=zz9) changes nothing.
- No performance figure appears anywhere in the structured data, and the test fails if one ever does. Backtest
  percentages belong on the page where their method is shown, not in metadata a search engine may reprint
  stripped of context.

Nothing moved on screen: this is head metadata, and the layout is byte for byte what it was.

Test .github/tests/structured-data.js (62 checks, laptop and phone): the data parses in the file and in the
browser; the company number matches the footer; the logo is on our domain, exists and is at least 112 px;
sameAs is exactly the set of social links in the page, so the two can never drift apart; the language list is
exactly the language files; the noindex pages carry none; no percentage can creep in; and on ?lang=fr and
?lang=yo the structured data, the canonical and the declared language all agree, on an iPhone and on a laptop.
Measure: brand searches and impressions in Search Console once the owner has verified the site, and sign-ups
with no start= source (the people who arrive by searching the name).

## 14 December 2026 (sales loop, early) - the section bar was making the page jump 45 px under the reader

**Red CI first.** The Client area buttons run on main failed on month-popup-card.js: "closing returns to the
same place on the page", broken on all three screens. It reproduced here about one run in three.

**Root cause, measured.** When it failed, the reader had moved by exactly 45 px (51 on a laptop): the height
of the section bar added to the trust engine last night. The bar sat in the page flow inside the sticky
market row, so the moment it appeared the page grew by its height, and the browser, keeping the content you
are looking at steady, moved the scroll position down by the same 45 px. The test caught it, but the real
victim was the reader: start scrolling into any market on the trust engine and the page gave a small jolt.

**The fix.** The bar no longer takes part in the page flow: it is positioned under the market row
(`position:absolute; top:100%`) with its own navy background and shadow, so the page height never changes
and nothing moves when it appears or goes. `--barh`, which keeps a tapped section landing below the bar, now
adds the floating bar's own height. The look is unchanged.

**Tests.** perf-sections.js grew three assertions per screen: the bar really is hidden at the top and appears
inside a market; the page height is identical before and after it appears; and the page does not scroll
itself when it appears. Checked that these catch the old behaviour: putting the bar back in the flow fails
them on all three screens (15,590 -> 15,636 px). month-popup-card.js now passes 18 runs out of 18, and
perf-data, perf-how, perf-promo, perf-idle, perf-section-profile, figures-fit and aligned-buttons all pass.

## 14 December 2026 (sales loop) - 49 translated homepages that search engines were never told about

**What was wrong.** The site has spoken 49 languages for weeks, and `?lang=fr`, `?lang=yo`, `?lang=hi` all
render a fully translated homepage: headline, buttons, every figure. Checked tonight: `/?lang=yo` returns
"Dokowo loni, Daabo bo ola" with `<html lang="yo">`. But every one of those pages carried
`<link rel="canonical" href="https://www.ftmwealthnation.com/">` - it told Google "I am a duplicate of the
English page, do not index me" - and the site map listed four English URLs and nothing else. There was no
hreflang anywhere on the site. So forty-nine finished translations were invisible in search: a person
searching in French, Portuguese, Hindi or Yoruba could not find FTM, however well the page would have
answered them.

**The fix.** No new text, no design change, nothing the owner has to decide.
- The head of index.html now carries 51 `<link rel="alternate" hreflang>` lines: English, the 49 languages,
  and x-default. Because every language is served from the same file, each language page automatically
  links back to every other, which is what Google requires before it will trust the set.
- A short script in the head makes each language page canonical to itself (`?lang=fr` canonicalises to
  `?lang=fr`, not to the root) and moves `og:url` with it. It only accepts a code that is already one of the
  hreflang links, so an invented `?lang=zz9` cannot change anything.
- sitemap.xml now lists the 49 language homepages so Google finds them, and no longer submits terms.html and
  privacy.html, which are both `noindex` (submitting them only earns a "Submitted URL marked noindex" error
  in Search Console).

**Measured how.** Google Search Console: impressions and clicks by country and by page over the coming
weeks, and sign-ups by source. The ceiling is large and the cost was one head block.

**Test.** .github/tests/hreflang.js (51 assertions, in buttons.yml): the hreflang set equals the language
files exactly, no duplicates, no language we do not have, every href absolute and on our own domain, the
site map in step, and in a real browser at laptop and phone size for fr, yo and zh-tw: the page declares its
own language, canonicalises to itself, moves og:url with it, carries all 51 alternates, and an invented code
changes nothing.

**Not done, and why.** The run began on the pricing section, which shows no price at all ("Sale: up to 50%
off" with no figure). That is the owner's explicit decision of 9 December - "already when you click on
Activate FTM MACHINE you get to see the pricing range, so you don't need to show it here already" - and
.github/tests/price-line.js enforces it. The work was reverted untouched. The picker behind the button is
good: 999 EUR struck through, 499 EUR, about 42 EUR a month, +1 extra month, card, USDT and Bitcoin.

**Health at the start of the run.** Homepage, trust engine and client area all 200 with no script errors;
the last GitHub Actions runs on main all green. First visit on a throttled phone (slow 4G, 4x CPU):
first paint 1.24 s, largest paint 2.52 s, 167 KB over 16 requests. Speed is not what is costing us sign-ups.

## 13 December 2026 (owner) - the section bar now fills the width instead of sitting in the middle

The owner looked at it on a laptop: the chips were centred with dead space at both ends and "8 FTM prop" was
orphaned on a second row. "Use up the space by the right and left side of it ... and redesign it to look good."

- One row at every laptop width, never wrapped, never cut: the bar and the market row above it both run to
  1180 px with the same 20 px gutter, and the chips are spread with `space-between` so the first sits on the
  left edge and the last on the right edge.
- The nine labels needed 1,088 px and only had 1,040. The section number is now a small gold badge inside the
  chip, hidden below 1280 px, which buys back the 150 px the narrow case was missing.
- Look: a soft light wash down the bar, the chip you are on filled with a gold gradient and a gold glow under
  it, and a navy fade at whichever edge still has chips beyond it (phones only, in practice).

Checked at 1000, 1280, 1512, 1920 and 390/360 px: one row, equal gutters, lined up with the market row.
perf-sections.js grew 16 assertions (53 in all); perf-data, perf-how, perf-promo, perf-idle, no-comments and
aligned-buttons all OK.

## 13 December 2026 (sales loop, night) - the trust engine was nineteen screens with no way to navigate

**What was wrong.** Measured on the live site at 390 px: the All in one panel runs 15,590 px, about nineteen
phone screens. The sections inside it (At a glance, 1 Account growth ... 8 FTM prop) had no navigation at all.
The sticky market bar jumps between markets and account sizes, never between sections, and on a phone its
market tabs are hidden, so the bar carried a logo and a dropdown and nothing else. The FTM prop section added
this morning sits at y 12,737 of 15,590: 82% down. The reader most likely to buy - the one who came to check
the proof - had to scroll past everything to reach the part they came for, and the prop button was in
practice unreachable.

**The fix.** A second row inside the sticky bar, built by script from the panel the reader is in: one chip per
section, taken from the headings already on the page (so no new text, nothing to translate), the chip of the
section they are in filled gold, a tap scrolls there. It is hidden at the top of the page, where the panel
chooser already offers everything, appears once they are past the panel head, and goes away at the foot.
Each market builds its own chips, so Gold shows its seven and All in one its nine. The jump offset is measured
from the bar's real height (`--barh`), so the heading lands under the bar and not behind it at any width, and
no `#section` is written into the address, so a reload still starts at the top (owner, 21 November).

**Checked.** New test `.github/tests/perf-sections.js`, in the CI list: 36 of 36 OK across 390 px, 360 px and
1280 px plus the Gold panel. perf-data, perf-how, perf-section-profile, perf-promo, perf-idle, prop,
no-comments and aligned-buttons all OK, 12 inline scripts parse, translations 0 missing. Screenshots at 390 px
and 1280 px: chips centred, gold active chip, nothing clipped, no script errors.

**How we will know.** Reads of the FTM prop section and of sections 6 and 7, and sign-ups whose first page was
performance.html. The trust engine is our longest-read page and was the hardest to use.

## 13 December 2026 (sales loop, evening) - the trust engine's "Open FTM prop" button was dead for visitors

**What was wrong.** This morning's work put an "Open FTM prop" button at the end of the new FTM prop section on
performance.html, pointing at `/?open=prop`. The homepage only ever understood two intents, `aff` and `invest`:
the early handler at the top of index.html stored nothing for `prop`, and both routers wait for the client area
(`#appView`) to be visible before they act. A signed-out visitor - which is almost everyone reading the trust
engine - therefore landed on a bare homepage with no sign-up sheet, no prop page and no explanation. The one
visitor who had just read four years of prop results and reached for the button was the one we dropped.

**The fix.** Four small changes in index.html, no change to ftm-app.js (so no new fingerprint):
1. the early intent handler now accepts `prop` as well as `aff` and `invest`, so the intent survives sign-up;
2. the `open=` parameter is stripped from the address and stored for `prop` like the other two;
3. the intent poller routes `prop` to `F.showView('prop')` once the client area is open;
4. a visitor with no session gets the sign-up sheet 0.7 s after load, and the stored intent carries them to
   FTM prop the moment the account exists.

Paid traffic is untouched: the A/B arms key off `?start=`, not `?open=`.

**Checked.** prop.js extended with four checks (the button exists on the trust engine, the homepage keeps the
prop intent, a signed-out visitor is offered the sheet with `open=` gone from the address, a member lands on
FTM prop) - 37 of 37 OK. app-script.js OK, no-comments.js OK, 73 inline scripts parse, translations 0 missing
(no new visible text). Screenshots at 390 px and 360 px: the sheet opens clean, no page errors.

**How we will know.** Sign-ups whose first page was performance.html. The trust engine is our longest-read page;
until today it had no way into prop at all.

## 13 December 2026 (owner request) - the first paid campaign, and what it is allowed to teach us

The owner is putting EUR 10 a day for 5 days into TikTok and asked whether I could set the campaign up myself.

**I cannot, and the reason is worth recording.** TikTok's ads API lives on business-api.tiktok.com, which this
session's network policy refuses; there is no ads token anywhere in the project; and the FTM TikTok account is a
**personal** account, which TikTok Ads Manager will not run a campaign from at all. Metricool, our only social
connector, schedules organic posts and reads analytics - it has no advertising surface. So the account creation, the
card and the ad authorisation are his taps. The recipe is below so he never has to think about it.

**What I could do instead, and did: make the EUR 50 buy an answer, not just clicks.**

For weeks there has been a question in the proposals list that nobody could settle: everyone arriving from a link
lands on the sign-up sheet covering the whole homepage, before they have seen a word about FTM. It catches the people
who already decided; it may be a wall to a stranger who just watched a 25-second video. Both arguments are plausible
and neither is evidence.

A paid campaign is the one moment that question can be answered honestly, because for once the traffic is uniform:
same creative, same audience, same budget, same five days. So paid links now split:

- `?start=ttads` -> `ttads_a` : the sign-up sheet opens at once, exactly as today
- `?start=ttads` -> `ttads_b` : the homepage, with the hero, the proof and Get started

The arm is drawn once and kept in `localStorage.ftm_ab`, so a person always sees the same FTM. The suffix rides the
existing `ftm_src` field into `user_metadata`, so both arms appear as their own rows in the staff console's 30-day
sources with **no backend change at all** - the source field was already free-form. Organic links (`tt`, `ig`, `fb`
...) are untouched and still open the sheet. The same split covers `ads` and `fbads` for the next campaign.

After five days the console says, in accounts rather than opinions, which half won. Test: `.github/tests/paid-traffic.js`
(10 assertions, both arms, organic unaffected, clean address bar).

**The campaign recipe, for when his Ads Manager account exists**

1. ads.tiktok.com, sign in with the FTM TikTok account. Country Nigeria, currency EUR, time zone Africa/Lagos. Add
   the card. (If TikTok still shows the account as Personal: Settings > Account > Switch to Business first.)
2. Spark Ad authorisation, in the TikTok app: the ad video > "..." > Ad settings > Ad authorisation ON > copy the
   code. This is what makes the views, the likes and the followers land on the FTM profile instead of evaporating
   into a nameless ad. It is worth more than the EUR 50 itself and it is the step people skip.
3. Campaign objective **Traffic** (not Video views: views are vanity, and we are counting accounts). Conversions
   would be better still, but it needs the TikTok pixel on the site and a conversion event, which is the next build
   once we know the campaign runs at all.
4. One ad group: Nigeria only, age 25-54, no interest targeting at this budget (at EUR 10 a day a narrow audience
   starves the algorithm before it learns anything). Placement: TikTok only, off for Pangle and the audience network.
5. Budget EUR 10 a day, 5 days, standard delivery, no bid cap.
6. Destination `https://www.ftmwealthnation.com/?start=ttads`. This exact link, or the five days teach us nothing.
7. Creative: the Spark post. The ad ends with the paid-ads risk line already (owner rule, 20 Nov).

**The sound, in the same sitting.** The COO said the background was "too machinery" and he was right in a way that can
be measured: every event in the bed sat exactly on the grid, at exactly the same volume, as a bare sine wave with no
tail. A machine is audible as the absence of variation. The `ad` style in `social/tools/finbed.py` now has
micro-timing (each hit lands a few milliseconds off the grid), velocity variation, strings that drift in tuning, bow
and attack noise, soft saturation and a shared room so everything sits in one space. Bar-to-bar correlation of the
bed fell from **+0.278 to +0.127** (1.000 is a perfect loop), and in the finished mix it is 0.015. Jon's read was not
touched - every line was reused from the previous build - so only the music changed. Measured on the finished cut:
-11.1 LUFS, sound check clean, cover ok, signature on the last frame.

**Also fixed while in there:** `social/plan/owner-todo.md` carried the owner's full name and his hosting customer ID,
in a public repository, from the 10 December outage entry. Replaced with an instruction to read them off the invoice.

**Not logged in data/changes.json:** members never arrive on `?start=ads`, so no customer sees a difference; this is
an experiment on visitor traffic, not a product change the monthly letter should mention.

## 13 December 2026 (owner request) - the company board on the staff console

What: the Board tab now opens with a Company board card, above the company figures: six seats - CEO, COO, CAO
(Chief Advisory Officer), CFO, CLO and a Government Liaison, the direct line to government at all times. A seat
with nobody in it says "Not named yet" instead of being hidden, and the card counts how many are still open.
The owner types the names and what each seat carries straight into the card and saves. Media sits under Finance.

Why: the owner opened Board and found figures, visions and connected people, but nothing about the board that
actually runs FTM. "Where are details giving us the board informations?"

How it is built: the seats live in the same private board document as the shares (staff/shares.json, never in
this repository), so no person's name is written into the code - the console writes them. Every member of staff
can read the seats (seats_get); only the owner can change them (seats_save, the shares right), the same rule the
share figures already follow.

A seat with nobody in it can carry the names being considered, and a seat whose holder has died keeps that
record, in red, under the seat. The seventh place is not a chair: it is the table the six chairs sit on, FTM and
Claude as the two halves of an infinity - FTM the values and the norms, Claude the design and the engineering.

WHERE THE NAMES LIVE, AND WHY: this repository is public. Board members, the people being considered for a seat
and a late member are the company's own business, so not one of them is written into the code. A seeded seat
carries only its title, its short code, its order and what it carries - there is nowhere in the code to put a
person. The names are typed in the console and saved to the private document, the same place the share figures
already live. The test enforces this by the shape of the seed, not by listing the names (listing them would
publish them).

Two faults CI caught in this work, both mine, both fixed at the root:
- The Board tab waited for the seats before it drew anything, so a slow seats request would have hung the whole
  tab. The seats now load on their own and the card appears when they arrive.
- A local "var rows" in the click handler shadowed the rows() helper that draws a customer's account statistics
  for the whole handler, because var is function-wide. Renamed, and the test now checks that handler for it.

Test: .github/tests/company-board.js (the six seats and their short codes, media under finance, nowhere in the
code to put a person, the two permissions, the card above the company figures, the table and both halves of the
infinity, no shadowing "rows", and on laptop, phone and a 360 px phone: six seats in order, an empty seat saying
so with its possible names, a late holder in red, the table inside the screen, nothing off the screen, and seats
side by side exactly the same height).

## 13 December 2026 (sales loop, morning) - the homepage draws a second earlier on a slow phone

What: the homepage head no longer preloads the hero photo. The photo is still fetched the moment its markup
arrives (fetchpriority="high" on the img), so nothing about the design changes - only the order in which the
bytes come down.

Why: measured on a 360 px phone at 400 kbps with a 4x slower processor, which is what the Nigeria ad is about to
send us. The page is bandwidth-bound from the first byte to the last, so anything in front of the document delays
the first paint by exactly its size. The hero preload is 48 KB: it finished at 3.5 s, a full second BEFORE the
page could paint anything, so it bought nothing and cost a second. Worse, for every visitor arriving from a
social link (?start=ig|fb|tt|yt|li|tg) the sign-up sheet covers the hero completely, so we were paying a second
of blank white screen for a photo they cannot see.

Measured, three runs each, median:

    first paint   hero photo   font ready   page loaded
    before   4056 ms   3512 ms      3542 ms      13647 ms
    after    3108 ms   5592 ms      2576 ms      13054 ms

So: first paint 948 ms earlier, and the real font arrives 966 ms earlier too (it was competing with the photo),
which means the headline is in Inter at the first paint instead of swapping. At 3.3 s the visitor now sees the
whole branded hero - FTM, "Invest Today, Secure Tomorrow", the code animation, Get started, the Trustpilot
stars - where before there was a white screen with a logo. The photo lands 2 s later over the navy gradient that
was always behind it. Laptop at 4 Mbps: no regression (first paint 980 to 876 ms, photo 210 ms later).

Why not more: lowering the preload's priority instead of removing it changed nothing (4040 ms, inside the noise)
- the browser fetches a preload at full urgency whatever fetchpriority says, so only removing it helps.
Re-encoding the photo smaller was measured and dropped: it is already well compressed (48.9 KB to 32 KB at a
quality that starts to show), 17 KB for a visible loss. Dropping the font preload as well would buy another
second but the headline would then swap font after the paint, which is a worse first impression than a second.

How it is measured: sign-ups by source ig/fb/tt/yt/li/tg in the staff console, against the bounce on the first
screen. The next lever on this page is the 427 KB of CSS inlined in the head (88 KB gzipped, 1.8 s of pipe on
this connection); that is the critical-CSS split already in the open ideas above.

Test: .github/tests/first-paint.js (no image is preloaded in the head, the hero img keeps fetchpriority="high",
the font preload stays, and the head stays under 450 KB).

## 13 December 2026 (sales loop, night) - the page now says you can pay without a card

What: the FTM Auto Trading subscription section carries one line under the Activate button, with the three marks -
card, USDT, Bitcoin - saying "Pay by card, USDT or Bitcoin". Live in all 50 languages.

Why: Bitcoin went live earlier tonight, but a visitor only found that out after opening the plan window. "Can I
even pay?" is the first doubt of someone with no card in euros, and the Nigeria ad is about to send exactly those
people to this page. A visitor who believes card is the only way leaves before the window is ever opened.

How it is measured: the share of visitors who reach the plan window at all (the window opening is the step before
every payment), and sign-ups by source ig/fb/tt/yt/li/tg in the staff console.

Test: .github/tests/pay-ways.js (the line, its three marks in their own colours, one line and inside the screen on
laptop, phone and a 360 px phone, under the Activate button, translated, and the plan window still offering both
coins behind it).

## 13 December 2026 (sales loop) - Bitcoin next to USDT, and crypto for investment deposits too

What: the plan window and every Invest now button now ask how you want to pay - card, USDT or Bitcoin - and both
coins work for a subscription and for an investment deposit. The amount opens straight in the wallet app, the
account unlocks by itself once the payment is confirmed on the chain, and affiliate and investor payouts can be
sent to a Bitcoin address as well.

Why: the owner said on 13 December "We are accepting only USDT and Bitcoin" and "investment deposits can also be
paid in crypto". A card in EUR is the one thing a visitor in Nigeria often cannot produce, and it was the single
biggest hole in the path to pay; Bitcoin is the coin that people there already hold when they hold nothing else.
Investment was worse than the subscription: an investor who wanted to put money in had no route at all but a card.

How it is built: one shared order engine with a coin registry (api/_lib/usdt.js), everything Bitcoin in its own
file (api/_lib/btc.js). Each open order gets its own amount, down to 10 satoshi, so a payment can only belong to
one order. Only confirmed transactions count - an unconfirmed one unlocks nothing. The live rate comes from three
sources, the chain from two explorers. An investment deposit goes to the engine the same way a Stripe one does.

How it is measured: sign-ups and paid subscriptions by source in the staff console, and the share of plan windows
that end in a crypto order rather than closing.

Tests: .github/tests/crypto-bitcoin.js (30 checks: address checksums, the live rate, unique amounts, the wallet
link, an unconfirmed payment unlocking nothing, the plan granted on confirmation, the 1,000 EUR investment
minimum, an investor with no account getting a login, Bitcoin payouts, the page markup).

## 12 December 2026 (sales loop, evening) - the Get started button was dead for the first seconds of every visit

The one button the whole site is built around did nothing for the first seconds of every visit. Its click
handler lives in ftm-app.js (228 KB), and nothing else answered the tap: href="#get-started" points at an id
that exists nowhere in index.html, so the tap only put "#get-started" in the address bar.

Measured on an iPhone 13 on a slow connection (700 kbps, 300 ms latency), live site: the button was on screen
at 3.0 s and first worked at 7.1 s. A 4.1 second hole in which a first-time visitor can tap the one thing we
want them to tap, as often as they like, and get nothing back. On the local page, where the whole document is
parsed, the same measurement put ftm-app.js even later: the button was in the page at 6.6 s and the handler was
only bound at 21.0 s.

The sign-up panel (#gsOverlay) is plain HTML that is already in the page: three cards, real figures, real
links. It needs nothing from the network to be shown. So the page itself now answers the tap: a small handler
near the top of index.html opens the panel, closes it on the close button and on Escape, and keeps the page
from scrolling behind it. ftm-app.js still binds exactly as before and takes over when it arrives; both paths
only set hidden on the same element, so they cannot fight.

Two things were needed to make it real:

- The first attempt fell back to DOMContentLoaded when the panel's markup had not been parsed yet. That gained
  nothing, because the ftm-app.js tag blocks parsing, so DOMContentLoaded is roughly when ftm-app.js is ready.
  It now watches for the panel markup instead and opens the moment it exists.
- A tap that cannot be answered this instant must still look answered. The tapped button gets a gold pulse
  (no words, so no translation), which stops when the panel opens.

Measured after, one single tap like a real person, same throttled phone. On the local page, where nothing is
compressed, the panel opens at 9.2 s instead of 21.0 s. On the live site, which is the number that counts:
the button is on screen at 3.06 s and the panel is open at 3.47 s, so the hole a visitor could fall into went
from 4.10 s to 0.41 s, and the button shows it heard the tap at the moment of the tap. No script errors.

What is left of that 0.41 s is the HTML between the hero and the panel markup arriving; closing it would mean
moving the panel higher up the document, which is a layout change for another run and worth little now.

The same button on terms.html and privacy.html links to /#get-started, so it was dead there as well: it put a
visitor on the homepage with nothing open and nothing explained. Arriving with that hash now opens the panel,
and the hash is cleared so a refresh still starts at the top of the page.

Test .github/tests/start-button.js (32 checks, laptop and phone): with ftm-app.js blocked entirely the button
still opens the panel, the close button and Escape still close it, and the page scrolls again afterwards; with
the panel markup held back, one tap shows the waiting state and still opens the panel the moment the markup
arrives; arriving from the terms page opens it with a clean address bar; and on an ordinary visit all seven Get started
buttons open it with no script errors.

## 12 December 2026 (daily review run) - the busy pictures are now really deferred

Measured what a first-time visitor on a phone actually reads, screen by screen (iPhone 13, 29 screens):
median 83 words a screen, and the two apparent spikes were not text at all - the first screen's 163 counted
words are 140 words of decorative background code (the real copy is 21 words: headline, one line, one button),
and the 219-word screen is the odometer digit reels (0-9 columns) in the figures band. So the phone copy is
already lean; the rating line fixed earlier today was the one genuine case. Recorded so no later run "reduces
wording" that no one is reading.

What was wrong instead: the three busy-section pictures (busy-photo, busy-phone, busy-lady, 190 KB) carry
data-src and an IntersectionObserver, but the script then called the loader unconditionally on window load as
well, so the observer never decided anything and every visitor downloaded all 190 KB. The section is 4.3 phone
screens down (2862 px, viewport 664). The 11 December change had moved the bytes past the load event, which is
where the 2.2 s ftm-app.js gain came from, but it never stopped them being spent.

Fixed: the load-event fallback now runs only where there is no IntersectionObserver, and the observer margin is
1200 px (about 1.8 phone screens ahead), chosen from the measured offset so it fires at roughly 1000 px of
scroll. Measured on an iPhone 13: a visitor who does not scroll downloads 0 KB of the three instead of 190 KB;
a visitor who scrolls steadily has all three fully loaded (1600/812/674) by the time the section reaches the top
of the screen; with IntersectionObserver deleted the page load still fills them, so they can never stay blank.
Test .github/tests/lazy-images.js now asserts all three of those (it previously asserted the opposite of the
first, which is why the waste was invisible).

### Checked and NOT done this run, with the reason

- The performance band repeats the same three profile figures nine times in its track. It looks wasteful in the
  DOM but it is a ticker: one line is on screen at a time, and the duplicate half is what makes the loop
  seamless on a wide screen. Left alone.
- The markets cards describe Forex as "Major currency pairs with tight spreads." Spreads are a broker's offer
  and FTM is not a broker - this is the same wrongness the owner ordered removed from the sample reviews on
  6 December ("broker, spreads, deposits, demo account, learning material"). It is two places in index.html and
  a key in all 49 language files. Not changed in this run because it is positioning copy about what FTM is, and
  the owner has strong views on that wording; it is on his list to confirm, and it is the first item for the
  next run if he says go.
- Client area reviewed on laptop 1440, iPhone 13 and a 360 px Android across all eight views with realistic
  engine data: no script errors, scrollWidth equal to the viewport everywhere, no empty views, no overflow
  outside the sideways-scrolling strips that are meant to scroll.

## Done

### 25 December 2026, evening - FTM was writing a member's own money in a language they do not read

**What was wrong.** This morning the trust engine learned to write a figure the way the reader's language
writes it, and this afternoon the home page did. The emails had not. A German member's renewal email read
"Since you joined, FTM MACHINE has made +$1,234.56 (+5.67%) on your account." To a German reader that comma
is a decimal point: it says FTM made them a dollar twenty-three. The reminder email said "+10.45%" where
their dashboard says "+10,45%", and the email that congratulates a founding member put their 2,500 euros as
"2,500 EUR" - two and a half euros, in the one email that tells somebody what is registered in their name.

**What was NOT wrong, which only reading the code showed.** The weekly result email already wrote MONEY in
the member's locale: `emailFor` builds its own currency formatter from the member's language. The
`toLocaleString('en-US')` a search finds in `api/_lib/results.js` builds the PUBLIC post line, which is
English everywhere it appears. So the defect in the result email was the PERCENTAGE alone, and only four of
the five places a search flagged were real. The fifth, the top-up template in `passwordEmail.js`, is written
in English from end to end and is sent without a language at all - its figure matches its text, and
translating that template is a separate job, now on the idea list above.

**What was built.** One shared formatter, `api/_lib/num.js`, which asks Intl exactly as the website does, so
an email and the page it is about can never disagree. `money`, `pct`, `num` and `upto` write the sign
themselves, keep Latin digits as the client area does, and fall back to English for a language code they do
not know rather than stopping an email from going out. The four builders now call it: the result email's
percentages, both figures in the renewal sentence, the founding member's amount and a shareholder's percent
of FTM, and the reminder email's month figure. English output is unchanged, character for character.

**One figure moved, and it moved to the right place.** `toFixed` rounds the binary value and Intl rounds the
decimal a person would write, so they disagree on a half-way digit: a day of +1.605% was emailed as "+1.60%"
while the dashboard showed 1.61%. The email now says what the dashboard says. `news-results` caught this
immediately, which is how it was found; its own re-derivation of the figure carried floating-point error
that `toFixed` had been hiding, and it now takes the value to six decimals before writing it.

**How it is measured.** `.github/tests/email-figures.js`: the shared rule across six languages, no figure
with two signs, an unknown language still producing a figure, Arabic keeping Latin digits, the reminder
email in English and in German, the founding member's amount and the shareholder's percent, and a guard
over thirteen mail builders that fails if a new one writes a member's figure in English. On the old code it
reports four broken. The customers' line is in `data/changes.json`.


### 25 December 2026, afternoon (daily review) - the home page was reading its own headline as a hundredth

**What was wrong.** This morning's run put the trust engine right: a figure is now written the way the
reader's own language writes it. The home page was not touched, and the home page is where a stranger
meets the figure first. Read as a German, Dutch, Turkish, Indonesian, Greek, Portuguese, Romanian or
Vietnamese visitor, "+132,410%" is 132.41 per cent - our largest claim shown as a hundredth of itself, in
the hero reel, on the market tiles, on the profile switch and in the sign-up panel's own proof line.
Measured on the German and French home page: 32 distinct places on first load.

**Why it had survived the morning fix.** Three separate reasons, and the first two are the same ones found
on the trust engine, so the fix is the same shape:
- A figure standing on its own carries no words, so it has no translation key, and the translator left it
  exactly as English wrote it.
- A figure dropped into a translated sentence came from the English side of the pattern, so "+1,772% total
  return" kept its English comma inside a German sentence.
- The third was new and is why this morning's attempt measured no change: ftm-app.js is a blocking script
  two thirds of the way down the page, and live.js, which holds the rule, is deferred. The page was always
  translated before the rule existed. The translator is now told when the rule arrives and makes one more
  pass over the finished document - which also covers the part of the page that had not been parsed yet
  when the first pass ran.

**Two attributes, not text.** data-chg is drawn by CSS as the badge on a market tile and data-v is the
figure the profile switch writes into the headline. Neither can be reached as text, so the figure is
grouped on the attribute itself and restored with the rest when the language changes.

**The rule had to grow, carefully.** A price like "4,031.20" needs both separators changed, not one, so
FTMNUM now reads the decimal part too. That made it dangerous in a way it had not been: the page's own
scripts already write their figures in the reader's language, and reading a correct German "+566.650€"
back as English turned it into "+566,650€" - the same thousandfold error in the other direction. Caught by
measurement, not by reasoning. The rule is now applied only to text that stood in the HTML before any
script ran, and in page text only a thousands comma is rewritten; a lone decimal point is changed only
inside a translated pattern, where the source is certainly English.

**How it was measured.** A scan of every text node and figure-carrying attribute on the German, French and
English home page, before and after: 32 wrong places down to 0 in German and French, English untouched.
The compound calculator was correct before and is correct after (+566.650€ German, +566 650€ French,
+566,650€ English).

**The guard.** .github/tests/figure-grouping.js now carries a home-page part as well as the checkout panel
and the trust engine: the headline, the tiles, the switch and the calculator, in German, French and
English. It reports 6 broken on the old code and 0 on the new.

**Left as it is, and why.** Two price labels inside a decorative, aria-hidden chart on the home page
("XAUUSD 2,650.4", "BTCUSD 68,120"). They are illustrative, not our claims, and they sit in SVG, which the
translator excludes wholesale because rewriting SVG text breaks chart layout. Changing that is a bigger
decision than this fix deserves.

**Next.** The AQR idea from today's benchmark: a "Download every trade" button on the trust engine, so a
sceptic can take the whole seven years - 8,572 trades for the chosen market, size and profile - into a
spreadsheet and add it up. The data is already public at those URLs, so it needs no owner decision; it
needs about 16 new strings in 49 languages, which is a full run's work on its own.

**No second line in data/changes.json.** This morning's line already says it: "Prices and figures are now
written the way your own language writes them, so a thousand is never read as a decimal." It was a little
ahead of itself when it was written, because only the trust engine and the checkout panel were fixed. It
is true site-wide now. A second, near-identical line under the same date would be noise in the monthly
letter.

**Found while checking where else the same error lives, and ranked above the download button.** The emails
FTM sends a member hardcode English grouping, so a German member's weekly result reads "+$1,234.56" - the
same thousandfold error, in the one place where the figure is their OWN money rather than our claim. Four
builders: `api/_lib/results.js` (the weekly and monthly result), `api/_lib/renewals.js`,
`api/_lib/shareMail.js` and `api/_lib/passwordEmail.js`, each with a `money()` or `amount()` that calls
`toLocaleString('en-US')`. `results.js` already knows the member's language and even builds
`const loc = LOCALE[lang] || lang` on line 211 - `money()` on line 45 simply does not take it. So the fix
is to pass the locale the file already has, not to invent anything. Next run.


### 12 Dec 2026 - 65 KB taken off the first screen, and nothing at all for the slowest visitors
Measured live on a phone viewport: the homepage pulls **805 KB** on arrival (html 217, script 228, img 255, font 47).
Of the images, **65 KB was hero-bg-2-m.webp**, the SECOND slideshow photo, fetched 300 ms after `load` although the
slideshow does not show it for another 6 s. It now waits for `requestIdleCallback`, so on a cheap phone it can never
take bandwidth from the first screen; the swap code already refuses to change picture until the image is `complete`,
so a late arrival just waits one more tick.
Visitors on **Save-Data or a 2G connection now skip the slideshow entirely**; they keep the first hero photo, which is
preloaded as before. Measured on the live site after the push, iPhone 13, first 9 s: a normal phone pulls **874 KB**
including 2 slideshow photos (134 KB); a Save-Data phone pulls **740 KB** and 0 slideshow photos, so **15% fewer bytes**
in the window that decides whether a first-time visitor stays, and more as the later slides would have loaded.
Also deleted the `.hero-people` drawing: 173 DOM nodes and 12.8 KB of SVG that carried `mix-blend-mode`, a blur filter
and an infinite animation, but had `display:none !important` at top level, so it has not rendered on any screen.
DOM nodes 9,147 -> 8,975. Test: `.github/tests/hero-weight.js` (added to the CI list).
Measured how, so it can be repeated: Playwright, iPhone 13, `performance.getEntriesByType('resource')` transfer sizes;
Save-Data simulated by overriding `navigator.connection` in an init script.

Checked and NOT done this run, with the reason:
- Deferring `ftm-app.js` (139 KB) and `supabase` (57 KB), which are render-blocking in the middle of the body:
  **29 inline script blocks after them call `window.FTM` at parse time** with no load guard, so `defer` would break
  them all. Confirms the existing open idea; it needs those 29 blocks moved behind a ready callback first.
- Moving the 10 `app-view` sections (105 KB raw, **23 KB gzipped, 11% of the HTML**) out of index.html: worth doing,
  but it changes what the client area loads after login, which is not a safe one-run change.

- 12 Dec 2026 · A member without a subscription opened their client area on a red alarm. The first thing in the dashboard was a red bar with a padlock reading "Not subscribed" - on a financial site the visual language of a suspended account - and it carried the Upgrade button, so the moment that has to sell was dressed as a fault. The one card that actually makes the case, "If you had joined FTM MACHINE…" (a real figure computed from the master account's own closed trades through the shared seg, with "Start FTM MACHINE" next to it), sat at y=740 on an iPhone 13 whose screen is 664 px: below the fold, about one and a half screens down from the Upgrade button. So a person arriving seconds after signing up from a social post met a warning and had to scroll past someone else's balance to reach the proof. Now the bar is the FTM navy-and-gold invitation ("This is the real FTM master. Subscribe to run it on your own account.", 14 words, inside the owner's 16-word budget of 7 Dec) with a gold way in and the chart mark instead of the padlock, and the proof card sits directly under it: measured 740 -> 358 on an iPhone 13 (664 px), 740 -> 379 on a small 360x640 phone, 262 -> 164 on a laptop; on every one of them the figure and its button are now on the first screen. Nothing changes for a subscriber: both elements are hidden for them and their own figures stay first, which the test checks on all three sizes. Three things that looked like faults on the way were checked and were not: the deposit, withdraw and pause buttons do not reach a free member (the master preview carries no server and no is_trading, so both gates already close), and an "Invalid Date" in the what-if card came from a mock using the engine's field names wrongly, not from the site. Test: .github/tests/free-first-screen.js. Measure: paid subscriptions started from the client area (the js-free-plans button) per member without a subscription, and how far down the dashboard new members scroll.
- 12 Dec 2026 · Creating an account forced the visitor to leave the site, and the site already knew most of them never came back. The sign-up email carried only a link: open your mail app, find the email, tap the link, wait for the whole page to download again, then choose a password. Three reminder emails (after 3 hours, 3 days and 7 days, api/_lib/journeyMail.js) exist for exactly the people who never finished - a patch on the symptom, with the cause untouched. The cause is the detour itself. Supabase was already handing us a 6-digit code with every sign-up link (generateLink returns email_otp) and the login screen has verified codes for months; the sign-up simply threw the code away. Now the same email carries the code, and the code is in the subject line too ("Your FTM code: 482913 · welcome to FTM"), so a phone shows it in the notification without the email being opened. The create-account window shows a code box the moment the email is sent, with the keyboard already in it; six digits (typed or autofilled, the box takes nothing but digits and submits itself on the sixth) and the person is choosing their password on the page they were already on. The link and its button still work exactly as before, for anyone who prefers them or who closed the page. Measured: the return trip the code replaces costs a second full page load of 8.3 s on a throttled iPhone 13 (700 kbps, quarter processor: ttfb 661, first paint 2980, ready 8180) on top of switching apps and finding the email; the code path is one request on a page that is already loaded. One correctness trap found and closed before shipping: a sign-up code for an email that already exists is a recovery code, and Supabase announces PASSWORD_RECOVERY for it, which would have opened "Reset your password" on top of the welcome window - a typed code is now never also treated as an opened email link (ftm-app.js codeVerifyUntil). Ask here was taught the new flow (TROUBLESHOOTING in api/v1/chat.js). Test: .github/tests/signup-code.js (laptop, phone and a small 360 px phone: the code is in the email and its subject, an older Supabase that sends no code still gets the old link email, the box appears focused and fits the screen, a wrong code says so and offers a new one, a sign-up code is checked as a sign-up first, six digits lead to the password window with the overlay closed, and the window reopens clean). Measure: sign-ups per visitor from the social links (staff console sources ig/fb/tt/yt/li/tg), and the number of accounts still unconfirmed after a day - the reminder emails should have far less to do.
- 11 Dec 2026 · 190 KB of pictures nobody had scrolled to yet were taking the bandwidth of the file the client area waits for. Found by measuring the live site on a throttled iPhone (700 kbps, quarter processor) right after the landing-window fix: first paint 2.8 s, the create-account window 4.2 s, but ftm-app.js (139 KB) did not finish until 9.1 s and the page was not interactive until 10.3 s - and in the middle of that, at 3.0 s, three images of the busy section (busy-photo 68 KB, busy-phone 68 KB, busy-lady 54 KB) started downloading. They sit below the first screen and already carried loading="lazy"; Chromium honours that hint only beyond about 3000 px, which on a phone is the very next section, so they were fetched as eagerly as anything on screen. They now carry data-src and an IntersectionObserver with a 400 px margin brings them in as the section approaches, with the page's own load event as a safety net so a person who never scrolls there still gets them - the same pattern the page already uses for the alternate hero photos. Measured A/B on the same throttled phone: ftm-app.js arrives 2.2 s sooner and the page is ready 2.1 s sooner (24.1 s to 22.0 s uncompressed locally, where the figures are inflated), first paint unchanged at 6.3 s because those pictures were never on the first screen. Nothing about the section changed on screen: checked on laptop and phone, the photo, the phone mock-up and the lady all render as before, in webp not the heavier jpg. Test: .github/tests/lazy-images.js (laptop and phone: they do not download while the page is still loading, they arrive for someone who never scrolls, they arrive on scrolling, and the webp source is used). Measure: time to interactive on a slow phone, and sign-ups from social links where the client area has to be ready before anything can happen.
- 11 Dec 2026 · The page most of our traffic actually lands on took 25 seconds to appear on a cheap phone. A person who taps a TikTok or Instagram link arrives on ?start=tt and the create-account window opens over the homepage - that window IS their landing page, as the 11 Dec entry below already established. Measured on an iPhone throttled to 700 kbps and a quarter of the processor, which is what a mid-range phone on a Lagos mobile connection behaves like: the window appeared after 25.4 seconds. On a fast connection, 1.35 seconds. Cause, found by reading the document rather than guessing: the script that opened it sat at the very end of index.html, 896 KB into a 954 KB page, and then waited a further fixed 900 ms; the window's own markup and every element it touches were complete at 601 KB. It was waiting on 146 KB of inline script it did not need, and on a throttled processor the cost is parsing, not download - which is why moving it earlier gained far more than the byte count suggested. There is now ONE opener, FTM_openSignup, defined immediately after the window's markup, and the Create your account buttons call it instead of carrying their own copy of the same six lines of DOM work; that single definition is what makes the move safe, because there is no second copy to drift. Measured again on the same throttled phone: 10.6 seconds, and 0.30 seconds on a fast connection. Two things guarded carefully. A member who is already signed in must never have "Create your account" thrown at them: the old 900 ms wait was buying that by accident, simply by being late, so the window now opens at once only when the device carries no sign-in trace at all (no sb-*-auth-token, no customer flag) - which is every genuinely new visitor, the ones this is for - and with any trace it waits for the page to finish exactly as before. The intended signal for this, html.ftm-restoring, turned out to be dead code: ftm-app.js removes the class but nothing ever adds it, so #sessionGate can never show; left alone here, noted for later. Second, the ?start= source is now recorded in the HEAD of the page instead of at the end, so a visitor who leaves after three seconds is still counted in the console's "How they found us" card; before today we lost them completely. Test: .github/tests/social-landing.js (laptop, phone and a 360 px phone: the window opens from a social link, the email box is ready, the source is recorded, the link is tidied out of the address, the window still toggles between log in and sign up and closes, a signed-in member is never shown the sign-up side, and with a sign-in trace it never opens before the page is ready; plus structural checks that there is still only one opener and no blind 900 ms wait). Measure: accounts created per social visit, by source (ig/fb/tt/yt/li/tg) in the staff console, this week against last.
- 11 Dec 2026 (owner) · "Where are the people in FTM coming from? Which countries are they coming from? Where can we find them? I just saw that there is an affiliate that registered right now from Cote d'Ivoire... I practically need more statistics on the dashboard." The console could not answer any of it: it counted people, money and sign-up links, but nothing said where a single person was. Three cards now do. **Where FTM is growing** lists every country with its people, paying members, investors and affiliates, for any period, the flag after the name. The country is taken from three places, best first: the Know Your Customer country the member gave us, the country they chose in their Community profile, and - new today - the country they signed up from, which Vercel reads off the connection and costs the person nothing. Affiliates are on the same rows: the country typed on the application form is matched by name ("Cote d'Ivoire", "ivory coast", "CI" all land on CI) and the connection country is kept as well, so an affiliate who leaves the field blank is still placed. Country matching is done by the browser's own Intl data, not a list kept by hand, so DD becomes Germany, SU Russia and ZR Congo on their own; three bugs it caught before shipping: "United Kingdom" resolving to UK over GB, "Germany" to East Germany, and ZZ to "Unknown Region". The card says plainly how many people have a country at all and where each figure came from, so no number pretends to be more complete than it is - members from before today only show a country if they already gave us one. **Where to find them** answers the second half of the question: for each country, the links its people actually came in on (Nigeria: TikTok 9 · Instagram 5 · Affiliate link 4), so the next video or ad goes where those people already are. **Do they stay?** follows every month of sign-ups forward to today: how many of that month's people pay now, how many still open FTM, how many never came back after signing up - the first retention figure FTM has ever had on a screen. Checked on laptop and on an iPhone: both new tables fit the phone without dragging sideways (the two least important columns step aside and the words wrap). Test: .github/tests/staff-geo.js (41 checks, server and browser, laptop and phone). Measure: whether we can now name the three countries worth a video, and whether the pay rate of a month's sign-ups rises.
- 11 Dec 2026 (owner) · "Oftentimes, when I load the page... everything just looks blank... especially on the phone. Please ensure that no hiccups like this happen again." His screenshot showed the hero with no picture, no headline and no lead line: only the navy, the code rain and the Get started button. Cause found by reading the computed styles rather than guessing: the hero photo and the hero background each carry TWO mask layers on laptop, composited with -webkit-mask-composite:source-in / mask-composite:intersect. On phones (max-width:820px) the rules replace the mask with ONE layer but never reset the composite, and a single layer composited with source-in has nothing to intersect with, so Safari masks the element away to nothing. Chromium hides the fault because it treats the bottom layer as source-over. Reset to the default under 820px. Second cause, same screenshot: both big headlines (homepage and trust engine) were painted ONLY by a gradient (color:transparent + background-clip:text), so a paint that does not happen leaves no words at all; they are now solid white and solid gold with a glow and a colour pulse instead. Phones also stop three always-on animations (grid drift, photo zoom, candles) that only cost compositor layers on an older iPhone. New test .github/tests/hero-paint.js walks every element of the homepage and the trust engine at five widths and fails on any single-layer mask with an intersecting composite and on any text painted only by a gradient - it found the trust engine headline by itself. Measured by: the owner opening the homepage on his phone.
- 11 Dec 2026 (owner) · "This particular section on the phone is not moving... anyone that comes up should show big." The three figures (10M+ users, $1T+ monthly volume, 2021) sat still on phones with the middle one fixed as the big one. They now take turns on a 9-second loop: each rises and grows to 1.2x in dark navy for about two seconds while the other two sit small and grey, then the next. Reduced-motion keeps the old still card. trust-dial.js now checks that all three come up big in turn and that the one in front is at least 1.3x the others.
- 11 Dec 2026 · A member who tapped an old login link was dropped on the homepage with no message at all. Measured on the live site: /?login=1#error=access_denied&error_code=otp_expired (what Supabase sends back when a one-tap login link has expired or was already used) and the same for the password-reset link, which came back to a bare /, both showed nothing: no window, no line, no new email. Only the sign-up link (?setpw=1) was handled. Every login email we send carries a one-tap button next to the 6-digit code, and that button dies after an hour or after one use, so anyone who opens the email later, or taps it twice, met a silent homepage and no way back into their account. Fixed at the root: the site now answers ANY Supabase error that comes back on the link (ftm-app.js), not only the sign-up one - it opens the log in window, says "This link has expired or was already used" and asks only for the email, so one tap on Continue sends a new 6-digit code. The login and reset emails now carry the person's address back with them (&e=, as the sign-up link already did), so the field is filled in and the person only taps Continue. 49 languages, test .github/tests/expired-link.js (48 checks on phone and laptop, including that the login and reset emails carry the address). Measured by: fewer people stuck outside their account, sign-ups and logins from email links.
- 11 Dec 2026 · The screen most of our traffic lands on was offering almost nothing. A visitor who taps a social link arrives on ?start=ig and the create-account window opens over the page, so that window is the real landing page - and the line under its title promised "Get FTM updates by email and auto trade or invest whenever you are ready." An email newsletter is not a reason for a stranger to type their address, and "whenever you are ready" postpones the only thing that is free today. As of last night it is also out of date: the FTM Community is open to every account, so a person who creates one can read the whole feed, follow members, open their profiles and watch the master account's trades without paying anything. The line now says what they actually get: "No card needed. See every FTM trade, the leaderboard and the FTM Community." It is 18 characters SHORTER than the line it replaces, which matters more than it sounds - this is the window measured at 360x640 in all 49 languages last night, and the red button now ends 104 px above the fold in English with every language still clear of it. Nothing was promised that is not true: those three things are exactly what an account without a plan opens, and Ask here has been describing them that way since long before. 49 languages in the same commit, 0 missing. Measure: accounts created per opening of the create-account window, by source, this week vs last. Found while measuring the funnel, and fixed in the same run: every anonymous visit was writing a fault into our own error log. The client area boots loadLive() on every page view, the token call fails locally with a synthetic 401 because nobody is logged in, and that was recorded as "live_fail 401 UNAUTHENTICATED" and POSTed to /api/v1/client-log - once per visitor, on the homepage, for people who have no account and never had one. It is the mirror image of the 10 Dec finding: there a dead feed looked alive, here a normal visit looks like a failure, and both end with us unable to see the real ones. A 401 with no session is now simply "not logged in" and is not logged; a 401 for someone who IS logged in still is, because that one means an expired session. Test: app-script.js (two new checks: a visitor who is not logged in reports no fault, on laptop and phone).
- 10 Dec 2026 · The Community was locked to the people most likely to be persuaded by it (owner: "anybody who has a free account can be able to access the community as well"). A member without a plan who tapped Community met a red card: "For subscribers and investors". That is the wrong door to close. The people in that room are our own members posting real results, and the visitor standing outside is exactly the person deciding whether FTM is real - our own Ask here text had been promising them "access to the client area (leaderboard, community, charts)" all along, so the site was contradicting its own promise. The engine had never gated it either: in api/v1/community.js only post, comment and send ask isPaid; feed, members, profiles, follow, like, vote and notifications never did. The whole lock was three lines of CSS in index.html and one isFreeView() check that also made leaderboard names unclickable. All of it is gone. A member without a plan now reads the whole feed, likes, votes, follows people, opens any member from the leaderboard and builds their own profile; posting, commenting and messaging stay with a subscription, and instead of a form the engine would refuse they get one line - "Posting is for subscribers. You can read, like and follow." - with a red See the plans button beside it. That button is the point: the moment of strongest desire to join is while reading somebody else's profit week, not while reading a price table, and until today that moment had nowhere to go. Nothing was opened that the engine refuses, no price, plan or claim changed, no new text to translate (both lines were already in all 49 languages). Measure: subscriptions started from the client area by members who had no plan, this week vs last, and how many plan-less members open Community at all. Test: free-board.js (rewritten): with and without a plan, laptop and phone - the Community opens, the feed shows posts, the tabs are there, the leaderboard names open a profile, and the composer and comment box are replaced by the subscriber line for members without a plan and kept for subscribers.
- 10 Dec 2026 · Our emails were greeting paying customers as strangers (owner: "it would be nicer if you say, hello gospel"). Every FTM template already had a greeting with a name in it - but the name came from one place, the Supabase account metadata, which is empty for anyone who did not type their name at sign-up, so they got a bare "Hello,". Meanwhile their full legal name was sitting in Know Your Customer on the engine, where they had typed it themselves. One resolver now answers "what do we call this person" for every email: the account, then the Know Your Customer name, then the name inside the email address, then nothing. It caches what it finds back onto the account, and marks the date it looked, so the weekly mail-out asks the engine at most once a month per person instead of once per email. The email-address guess is deliberately timid - letters only, 3 to 12 characters, not a word like info or trading - because "Hello Famouzthefirst," is worse than "Hello,": a wrong name in a financial email costs more trust than a missing one. First names are tidied once, in one place ("GOSPEL OKEKE" to "Gospel", "Jean-Luc" kept whole, Chinese, Arabic and Cyrillic names left exactly as written). Wired into every email a customer can receive: the outage and copying-resumed notices, the welcome and password mails, the monthly Letter, the journey reminders, birthdays, the staff console - and the renewal emails, which had no greeting at all and now open with one. Why it matters for sales: the renewal mail is a sales email, and "Hello Gospel," is the difference between a message and a mailing. Measure: opens and renewals on the plan-ending emails, this month vs last. Test: greet-name.js (new, in CI).
- 10 Dec 2026 · The screen most of our traffic lands on was selling the one thing the owner said we are not selling. Almost every visitor arrives from a social link (?start=ig/tt/fb/yt/li/tg), which opens the create-account window for them, and that window said "Create a free account" as its heading and "Create free account" on its red button. The owner's instruction of 23 Nov is "FTM is not chasing a free market", with his own replacement wording: "create your account". The ban was written against posts and captions, and nobody had carried it onto the site - but the sign-up screen is where the audience is actually chosen, so it matters more there than in any caption: the word "free" selects for people who want something for nothing, which is the opposite of someone who will pay 499 EUR. Seven visible places now say "Create your account" (the window heading and button, the log-in footer link, the mobile menu, the Get started footer, the plan pop-up, the FAQ answer) and Ask here was told the same, so the assistant stops sending people to a "free account". "No card needed." stays as the first line under the heading, which answers the real objection ("will this cost me now?") without the word. Prices, plans and the free tier itself are untouched - this is wording, not an offer. 49 languages in the same commit, 0 missing. The honest risk: "free" lowers the barrier, so sign-ups could fall; that is the owner's call and one word reverses it. Measure: accounts created per opening of the sign-up window, by source, this week vs last. One thing the change uncovered, which is why it is worth reading twice: the sign-up window is laid out by a one-column grid whose width follows its widest child, so the old German title was 14 px wider than the pane's content box and the dark proof card had been overflowing its padding. The shorter title removed the overflow, the card snapped back to its proper width, and the caption beside the gold +132,410% lost a line of room and pushed the red Create button 2 px below the fold of a 360x640 phone. Rather than put 2 px back, the pane was rebuilt for phones: the gold figure and its caption now stack, so the caption gets the full card width instead of 94 px, and the spacing, the sub-line and the agreement note are each a step tighter. Measured in all 49 languages at 360x640 - the worst of them, Telugu, now ends 30 px above the fold. Before the change ELEVEN of the 49 (Khmer, Malayalam, Mongolian, Burmese, Russian, Swahili, Tamil, Telugu, Uzbek, Vietnamese, Zulu) had the red button at or below the fold of a 360 px phone and nobody knew, because signup-proof only ever checked English and German. Every language is measured now. Found while getting that green: on a touch screen every hover lift on the site was a flicker trap - the pointer rests on a button, the button lifts 2 px out from under it, un-hovers, drops back and hovers again, without end. It showed up as a 30-second CI timeout on the sign-up window's "Send the link again" button, but it is a real person's experience too, on any phone where a finger rests on a button. All seven hover lifts (buttons, the app tiles, the Deriv cards, the leaderboard cards, the plan tiles, the community posts and the calculator link on performance.html) are now inside @media (hover:hover): laptops keep the lift, phones get none. Test: no-free-word.js (new, in CI): nothing a visitor reads on index.html or performance.html says "free account", "free trial", "for free" and the rest, no message built in JavaScript says it either, all 49 languages carry the replacement, terms.html keeps its legal "free or paid", and the analytics event name stays as it was so the owner's sign-up series is not split in two.
- 10 Dec 2026 · A dead price feed was indistinguishable from a working one, which is the fault behind the owner's own question today ("on the website I can't even see the open trades"). Yesterday's outage had two halves, and only the first was obvious: from 07:00 UTC on 9 Dec the engine answered nothing, and the client area already handles that - yesterday's fix dashes the figures and shows the reconnecting bar. The second half is the dangerous one. After the server came back this morning the engine answered every request normally while its own price-feed terminal stayed logged out until 12:37 Berlin: `/api/v1/health` reported `stale: true` with `tick_age_sec: null` on every market, BTCUSD included with `market_closed: false`. Nothing was flagged. Accounts loaded, the reconnecting bar stayed hidden, equity and the open-trade figure were served from the last tick before the outage, the green live dot kept pulsing and the stamp said "Updated just now". A member looking at their dashboard was told, in four separate ways, that a standing figure was live. That is the exact opposite of the owner's rule that every customer figure must be exact, and it is worse than showing nothing, because nothing at least asks a question. The verdict on whether prices are arriving now lives in ONE place (api/_lib/feed.js: a market the engine says is closed is never a fault, so weekends are quiet not broken; every open market silent is a dead feed whatever the engine's own flag says; a single slow symbol counts only when the engine also reports the feed stale) and the public Service status page now requires that same file instead of its own copy, so the two can never drift. It is served to the browser on /api/v1/health as `feed_state`, additively - every field the engine sends passes through untouched, and an unreachable engine still answers 502 exactly as before. In the client area a silent feed now shows its own bar ("Live prices are not arriving right now. Your balance and closed trades are exact. Market figures are not current.", with the Service status button), stops the live dot, blanks "Updated just now" and dashes the floating figure. What it deliberately does NOT do: it never dashes the balance or a closed trade, because those are exact whether prices move or not, and it fails open - if the check itself cannot be made, nothing is claimed, so a blocked request can never invent an outage. The check runs once the engine has answered and then every 60 seconds, only while the client area is open and the tab is in front. Why it matters for sales as well as honesty: the members who tell other people about FTM are the ones who trust the figures, and a number that silently lies once costs more than a number that is missing for an hour. 49 languages, 0 strings missing. Test: feed-down.js (new, in CI): the status page and the client area share one verdict, health adds feed_state without touching anything else, the bar appears and the live dot stops on laptop, phone and a 360 px phone, the bar invents no figure, the balance is never dashed, and the bar goes away by itself when prices return.
- 10 Dec 2026 · The one field our whole sign-up goal runs through was the one field with no autofill. Almost every visitor arrives on a social link (?start=ig/tt/fb/yt/li/tg), which opens the Create account window for them, so that window - not the homepage - is the landing page for most of our traffic, and #suEmail is the only thing standing between a visitor and an account. It carried type="email" and nothing else: no autocomplete, so no browser ever offered the address the person already has, and they typed it by hand on a phone keyboard. Every other email field on the site already had it (log in, investment, affiliate, support gate), so this was a gap, not a decision. It costs twice: the typing itself at the decisive moment, and a typo, which ends the sign-up silently - the confirmation mail goes to an address nobody reads and the person believes FTM never answered. The field now carries autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false", and the footer subscribe box the same. The attributes matter more for us than for most sites: our visitors come through the Instagram and TikTok in-app browsers, which are exactly where these are least often inferred from type="email" alone, and where autocapitalize can send "Name@..." instead of "name@...". No text changed, so nothing to translate; the spam trap beside the field keeps autocomplete="off" so autofill cannot fill it and get a real person rejected; the submit handler reads input[type=email] and is untouched. Verified as a negative control before shipping: the new test run against the live site failed on exactly these four attributes and passed on every other field. Why it matters: the owner's goal is 10 new accounts a day, and this is the last tap before one. Measure: accounts created per sign-up window opening, phone visitors with a ?start= source, this week vs last. Test: email-autofill.js (new, in CI).
- 10 Dec 2026 · Measured and dropped, so the open idea below is honest: splitting the head stylesheet into first-screen rules and the rest buys less than it looks. Chromium coverage on a first-screen render with no scrolling (the right measurement - 9 Dec judged the idea on whole-page height, which a critical sheet is not meant to produce) says the first screen uses 91 KB of the 438 KB on a 390 px phone and 84 KB on a laptop, about 21%. So the best case is bytes-before-hero falling from 451 KB to roughly 150 KB, a 3x cut rather than the 17x the move-to-a-file attempt promised, worth perhaps 0.7 s of the measured 4.0 s first paint - against a real risk of a wrong first screen on the page the whole business runs through, and only if the split is exact. There is a safe shape for it if it is ever done: keep every rule inline and in its present order, but move the non-first-screen half to just after the hero markup, so the cascade is unchanged and no extra round trip is added (the 9 Dec failure was the round trip, not the inlining). It is still a job of its own with section-by-section checking, and it is now a 0.7 s job, not a 2 s one.
- 10 Dec 2026 · What FTM looks like where people meet it first. Almost every visitor arrives from a social post, and those links get forwarded - on WhatsApp above all, which is how things spread in Nigeria. The card WhatsApp, Telegram, Facebook and X draw for https://www.ftmwealthnation.com/, and the snippet Google shows, read: "forex, metals, stocks, indices, commodities and crypto on one platform, plus FTM MACHINE for automated trading and support around the clock." That describes a venue to trade on - the one thing FTM is not, and the same mistake that got a sample review taken down on 6 Dec for calling FTM "my main broker". The picture on the card was already right ("Automated trading that follows the market, not the mood", "on your own account"); only the words beside it were wrong, so a forwarded link contradicted itself. The card and the search snippet now say: "FTM MACHINE trades gold, forex, indices and crypto on your own account, around the clock. Your money stays with your broker. FTM only places the trades." - 152 characters, so Google shows all of it - under the title "FTM - Automated trading that follows the market, not the mood." Every word is wording already approved and live on the site (the card's own picture, and the sign-up proof line that is translated into 49 languages), so no new claim about results was invented; the page title keeps the brand but drops "Auto Trading, Investment & Affiliate", which sold the affiliate programme to someone who had never heard of us. Found with it and fixed: the trust engine page, the one people share as proof, had no twitter title or text at all and no og:url or og:type, so a shared link there resolved on whatever the network guessed. Prices, plans and every figure are untouched. Why it matters: this text is read far more often than any page, by people deciding in one second whether to tap. Measure: visits that arrive with a referrer from WhatsApp, Telegram and Facebook, and sign-ups per such visit, this week vs last. Test: share-preview.js (new, in CI): both pages draw a full large-picture card that points at themselves, the words are the same on every network, the snippet is 70-160 characters, the picture is the 1200x630 the networks crop to and under 1 MB, the homepage card answers where the money is, and nothing we show may call FTM a platform, exchange or brokerage again.
- 10 Dec 2026 · The live proof on the homepage no longer goes blank when the engine is unreachable. Found in the 00:49 health check: /api/v1/community?dayresult= answered 500 twice from a phone browser, and the live trade cards over the machine video - the one place a first-time visitor sees FTM's real trading days - rendered nothing. The cause is in the shared day cache (api/_lib/dayCache.js), not in the homepage: the cache keeps the master's day results for 45 days and rebuilds them once an hour, and the rebuild's one engine load was the only call in it with no catch. When the cache passed its hour and the engine could not be loaded, the whole read failed - so the day's figures (the month to date, the balance and the calendar the cards are built from) came back as null even on a 200 answer, and the cards vanished; on a day with no posted card the read answered 500. The engine has been off since 9 Dec 09:13 (the server bill), which is why this surfaced now, but it would do the same for any outage, a broker maintenance window included. The rebuild now falls back to the day it already holds, however old, instead of nothing. Two limits keep a stale figure from ever being published as a current one. Preview reads (the 6 p.m. and the Saturday result posts) do not fall back at all: they still fail loudly. And on every other read the figures that claim "right now" - the month to date, the balance and the last 24 hours - are left out while the engine is unreachable, because the posting tools that read without preview (the Telegram autopilot, the weekly summary) take those; only the dated day results and the calendar are served, which stay true whatever the engine is doing. Nothing is estimated anywhere - it is the engine's own figures, dated, or none. Checked: the day result keeps its calendar through an outage for every day of the 45-day window, a preview read still refuses, and an empty cache still reports the error rather than inventing a day. Why it matters: that strip is the proof a visitor sees before the price, and it was empty during an outage. Measure: no empty .mx-alerts on the Live site check, and sign-ups per homepage visit on outage days. Test: day-cache.js (three new checks).
- 9 Dec 2026 (evening) · Measured and dropped, so nobody spends a day on it: moving the homepage's 424 KB inline stylesheet to a cached file makes the first screen SLOWER, not faster. It was built, measured and reverted in one run. On a 400 kbit/s phone with a 4x slower processor the live homepage draws its first pixels at 4.0 s, and that 4.0 s is entirely the connection, not the phone: the same page with the processor throttling removed also draws at 4.0 s, and on a fast connection it draws at 0.23 s. So only the bytes in front of the hero matter. 451 KB of index.html came before the hero markup and 424 KB of that was one <style> block, so moving it out cut the bytes before the hero 17-fold (451 KB to 27 KB) and the document from 211 to 129 KB compressed - and first paint went from 4.0 s to 7.0 s. The reason: a stylesheet in a separate file still blocks the first paint, so the browser now waits for the page, then discovers the link, then fetches the sheet - one extra round trip and the same bytes, where inline CSS arrived inside the same stream. Inlining it is already the right thing for a first visit; the page is simply big. Renders were checked pixel by pixel first (phone 390, small phone 360, laptop 1280: identical page heights, differences within the noise of two runs of the same build), so the revert was for speed only. Also ruled out: a first-screen split cannot be done by taking the top of the sheet, because the sheet is not in page order (.hero at 38% of the file, .hero-photo at 62%), and Chromium's "used rules" subset (128 KB, 27 KB compressed) renders the page 63,712 px tall instead of 19,715 - it is not a usable first-screen sheet. What would work is a real critical-CSS tool with section-by-section checking; that is a job of its own, not a 4-hour run. Nothing shipped to the site this run: the homepage is byte-for-byte as it was.
- 9 Dec 2026 · Every visitor from a social link was downloading 626 KB of music they could not hear. Measured as a first-time visitor on a cheap phone (1.6 Mbit, 150 ms, 4x slower processor) arriving at /?start=tt: the whole first visit was 1,093 KB, and 626 KB of it — 57% — was site.mp3, finishing while the hero pictures were still arriving (the last one landed at 11.6 s). The 4 December guard was right but was being walked around: a social visitor has the sign-up window opened for them by script, and that synthetic click looked to sound.js like the visitor's own first tap, so it fetched the song — and the browser then refused to play it, because there had been no real gesture. They paid for music nobody heard, on the slowest part of the visit. sound.js now ignores an untrusted event (e.isTrusted === false), so only a real tap counts; the owner's rule is unchanged (on by default, starts by itself where the browser allows sound, otherwise at the first tap). Checked on a 390 px phone with sound blocked, both paths: arriving from a social link and arriving plain, 0 song requests before a tap, and the visitor's own tap still downloads and plays it, no script errors. The old plain-homepage case passed throughout — which is why this was never caught: the test had no social-link visit, and that is the path almost all our visitors use. Why it matters: those 626 KB are the first thing competing with the pictures and the sign-up window on a slow connection. Measure: first paint and largest paint for visitors with ?start= sources (Vercel Speed Insights), and sign-ups per social-link visit, this week vs last. Test: site-sound.js (new block: the sign-up window opening downloads nothing, a real tap still starts the song). sound.js is fingerprinted ?v=12 on index.html and performance.html.
- 9 Dec 2026 · The phone plan chooser got its selling line back, and its plan names got their language. Last night the owner asked for the four plan boxes to go on phones and the single drop-down to return. That shipped, but it quietly took two things with it. (a) The per-month figure built on 7 Dec lived only inside the boxes, so a phone visitor saw "Annual · 499€" with nothing telling them that is about 42€ a month - on the device almost all our visitors use, at the moment they decide. The card now carries one green line, "About 42€ a month", under the price on phones only (laptops keep it on the tiles, so nothing is said twice); 5 Years does not repeat it because its own line already says about 33€ a month, and Monthly and Lifetime have no per-month figure. (b) The drop-down's plan names were never translated - a known gap from 6 Dec that did not matter while the drop-down was hidden, but German, French and Hausa phone visitors were reading "Monthly · 99€" in the payment window. The cause was that the option is one string, "Monthly · 99€", which no language file can match. Four pattern keys ("Monthly · {}" …) were added to all 49 languages, each composed from that language's own approved plan name, so the figure stays and the word translates whatever the price is and however early the chooser opens. Checked live-equivalent on 390 and 360 px phones and laptop, in English, German, French and Hausa: no script errors, Continue still on the first screen. Why it matters: the chooser is the last screen before Stripe. Measure: Continue clicks per chooser opening and the share of Annual in checkouts, phone visitors, this week vs last. Test: plan-tiles.js (per-month line present on phone for Annual and nowhere else, hidden on laptop, drop-down names translated in German).
- 8 Dec 2026 (evening) · The log in window told visitors FTM is not real. Under "Client log in" sat a yellow note: "**Preview only.** This is a design mock-up, not a real account system, so do not type a password you use anywhere else", with three demo email addresses. It was removed by script only once the log in library had loaded and reported ready (`FTM.auth.ready()`), so on a slow phone, a failed vendor script or any error before that line, a real customer — or a visitor one tap from paying — read that FTM is a mock-up on the exact screen where they type their password. The note is gone from the page altogether, the old "choose the password you want" hint is hidden unless the preview path is actually running, and the reset button is null-guarded. Checked on phone and laptop, twice each: normally, and with the log in library blocked so the ready() check fails — the window opens, asks for the email, sends the code, no script errors and no mock-up wording either way. Why it matters most: every paid customer and every returning visitor passes this window, and a visitor who reads "not a real account system" does not come back. Measure: log in codes sent per log in window opening, this week vs last. Test: no-mockup.js (in CI). Also fixed this run: affiliate-apply-path.js turned the Actions run red (it clicked Apply now while the partner cards were still sliding in and the neighbouring card was over the button); it now waits until the button is the topmost element at its own centre.
- 8 Dec 2026 (owner, morning) · Homepage, laptop first. The white border around the hero became FTM's own frame: a navy fence carrying the FTM MACHINE code along the top and the market names down both sides (owner: "since Deriv uses white, why don't we do something different"). The hero card is shorter and rounded inside it, so the bottom edge of the frame is visible on a laptop without scrolling. Every band now keeps 100-132 px of air above and below its content on a laptop (the trust section had 18 px, which is why "Your money, working 24/7" sat right under the hero). Menu: Partner before Performance. "The long-term idea" in gold. In "All your markets in one place" each market card now grows out of the phone as the phone slides in, with the red connector drawing after it, the way Deriv does it. On the 24/7 dial the five markets are written inside the watch in gold, with no pill around them. Tests: hero-frame (the navy fence), section-space (the air around every band, the cards growing out of the phone), dial-labels. Sent the owner three designs for the Investment and shares section, with "Invest now" moved up under the headline in all three; waiting on his pick.
- 8 Dec 2026 (second run) · Every visitor was downloading the staff console: /ftm-staff.js is 128 KB (37 KB gzipped) of internal FTM tooling — the board, jobs, customers, finance, shares and team screens, with our internal email templates — and index.html fetched it on every single visit, for everyone, then the file itself checked whether you are staff and did nothing for 99.9% of people. It is now fetched only after the page knows the signed-in person IS staff (the loader asks /api/v1/community {action:staff, op:check} with their token first). Visitors and ordinary members never download it; staff still get it with no change. That is 37 KB of a phone's data and parsing gone from every first visit, and our internal screens are no longer part of the public download. Tests: staff-gate.js (a signed-in member fetches it 0 times, a signed-in staff account 1 time) and head-speed.js (updated: a visitor who is not staff never requests it). Measured on a throttled cheap phone (1.6 Mbit, 150 ms, 4x CPU) before the change: TTFB 889 ms, first paint 2,352 ms, interactive 7,077 ms, and ftm-staff.js among the eight biggest transfers.
- 8 Dec 2026 · Two ideas from the list below measured and dropped, so nobody spends a day on them: (a) "split the client-area rules out of the 364 KB head stylesheet" — only 15% of the head CSS (60 KB raw, about 12 KB gzipped of 208 KB for the whole page) is client-area-only, so the split buys about 6% of the document for a real risk of unstyled screens; (b) "dead CSS from the old section designs" — of 1,637 classes in the head stylesheet only 22 are unused anywhere (al-more, awards, featured, g-important, g-mandatory, g-optional, grp, hp-grid, hp-it, laurel, lb-master, lv-more, mm-login, org, pl-head, pw-optional, rk-hist, s3, sell, sp-dot, them2, tl-dates). The page is big because it does a lot, not because it is careless. The real waste was the staff console above.
- 8 Dec 2026 · Plan prices in the visitor's own money: every price in the plan chooser was in euros only (99€, 499€, 1,999€, 4,999€), so most of the people our videos reach — Nigeria, Ghana, Kenya, India, the Philippines, Brazil — had to work out what a plan costs them before they could decide, at the exact moment they decide. The chooser now shows one gold line under the euro price: "About ₦814,000 · charged in euros" (₹, R, ₱, R$, ฿ … by country), from the new /api/v1/geo (the visitor's country, never cached) and the exchange rates the client area already uses; both are fetched only when the chooser opens, so nothing is added to the first screen. Prices, plans and the payment providers are unchanged and the charge stays in euros — the line is a guide, and euro countries see the euro price alone. Live check: the chooser read "About $540 · charged in euros" under 499€, no script errors. Watch for the opposite effect too: seeing the number in local money can also put someone off, so if Continue clicks per chooser opening fall, the line is the first thing to test. Measure: Continue clicks per chooser opening and Stripe/USDT checkouts from non-euro countries, this week vs last. Test: local-price.js (Nigeria sees naira and the euro headline, Monthly updates it, Germany and an unknown country see nothing extra). New line in all 50 languages, an Ask here answer, changes.json.
- 8 Dec 2026 · Test that turned a clean push red: auto-panel.js measured the busy-people towers 1.6 s after scrolling them into view, but they grow in, and with four browsers sharing the processor it read 190px against its own 200px rule. It now waits until the height stops changing. Same class of fault as the eight timing tests made serial earlier today; this one is fixed properly, so it holds on GitHub's runner too (no "Run failed" mail to the owner).
- 8 Dec 2026 · Shorter path to pay from the trust engine and our emails: the 18 "Start auto trading" / "See plans" buttons on performance.html, the renewal email's "Renew now" and the welcome emails' "See the plans" all link to /#pricing, which only scrolled to the middle of the homepage; the person then had to find Activate and tap again to see the plans. Every #pricing link on the homepage itself already opened the plan chooser, so arriving at /#pricing now opens it too (subscription section behind it; a refresh still starts at the top with nothing open, owner rule). Why: people who come from the trust engine have just seen the proof and are the closest to paying; renewals come from the email. Measure: Checkout events from page /, and renewals per renewal email, this week vs last. Test: pricing-hash.js (360x640 phone and laptop: chooser opens with 4 plans, Continue to Stripe on the first screen, close, refresh at the top, no script errors).
- 7 Dec 2026 (evening) · Health 20:50 UTC: Actions green (Live site check, Translations, Client area buttons), privacy.html live without the lawyer notes. Done with the owner today, so removed from the proposals: privacy page notes (lawyer confirmed; Google Fonts paragraph removed, host Contabo, keeping periods "as long as needed", 50 languages; test legal-no-drafts.js). Checked on a 360x640 phone: homepage first screen and the plan chooser (tiles, price, Continue on the first screen), no script errors. No separate loop change this run: the owner is still choosing homepage sections one by one.
- 7 Dec 2026 · Homepage rework with the owner (no separate loop change this run, to avoid clashing with the sections he is choosing): trust section became the 24-hour dial ("Your money, working 24/7", "Automate your trading and investments with proven strategies.", markets around the dial on phones too, "7 of 7 years in profit"), the moving 10M+/$1T+/2021 strip with Vision 2030 is back, Auto Trading became design 3 with "plan" in gold and "mood" crossed out in gold, and the phone Activate bar no longer covers Apply now in Partner. Health 16:49 UTC: homepage and performance.html 200, last Actions runs green. Next: the owner picks 1 of 5 designs each for How it works and Performance (canvas sent). Tests: trust-dial.js, auto-panel.js, sticky-cta.js.
- 7 Dec 2026 · Plan chooser shows the monthly cost on each tile: the tiles showed only the full prices (499€, 1,999€, 4,999€) next to Monthly 99€, so the longer plans looked four to fifty times dearer and a visitor had to open each one (or do the maths) to see their value. Each tile now carries one short green line: Monthly "+1 month free", Annual "About 42€ a month" (499€ / 12), 5 Years "About 33€ a month" (1,999€ / 60, the same figure its card already gave), Lifetime "Never pay again"; prices unchanged, all 49 languages (the line is translated by the page's pattern translator). Continue stays on the first screen of a 360x640 phone (tiles a little tighter on short screens; the line fits one line at 360 px). Found with it: none broken on the live path (homepage → Activate → chooser → Stripe, 360 px phone, no script errors). Measure: share of Stripe checkouts on Annual and 5 Years, and Continue clicks per chooser opening, this week vs last. Test: plan-tiles.js (value line on every tile, per-month figures checked against the prices, translated in German, 360x640 and laptop).
- 6 Dec 2026 · Owner: on phones the sound button sat on top of the support (chat) button. It now sits beside it, to its left on the same line (homepage and trust engine; laptop unchanged; inside the Activate bar as before). Test: site-sound.js.
- 6 Dec 2026 · First real review on the site (owner rule: each real review replaces one invented one): Chiagozie U. 🇳🇬, 5 stars on Trustpilot, 21 Nov 2026, "Very good website, user friendly and perfect for investing.", with a link to the review itself. It replaced the sample "Amara O." (which called FTM "my main broker"). The band still has 29 samples; each new Trustpilot review takes out the next one. Test: real-reviews.js.
- 6 Dec 2026 · Trust engine speed: the page could draw no figure until its 4.1 MB data file had arrived (658 KB as served; about 3.8 s of download on a slow phone, figures at about 6 s). 2.6 MB of it were the trade lists of every single month, used only in a month's pop-up. They now live in /perf-months.js (cached for a year), fetched after the page has finished loading; a month opened earlier waits for them and then shows its trades. perf-data.js 4.1 MB → 1.4 MB. Data joined back is identical (checked field by field). Test: perf-data.js (extended). Live check below.
- 6 Dec 2026 · Speed, part 2 (largest paint): on a throttled phone the live homepage's largest paint (LCP, what Google ranks on) was the faint code text behind the hero at 5.2 s, because the small script that builds it sat after the 140 KB ftm-app.js and had to wait for it. The builder now sits right after the hero element, so the code text paints with the first screen; same look (phone and laptop screenshots identical). Local throttled measure: LCP 9.9 s → 2.8 s (uncompressed local server). Test: hero-code-early.js. Live (throttled phone, 2 runs): largest paint 5.2 s → 1.3–1.5 s, now at the same moment as the first pixels.
- 6 Dec 2026 · Speed, first screen: on a throttled phone (1.6 Mbit/s, 150 ms, 4x slower CPU) the live homepage drew its first pixels after 3.3 s and its main picture after 5.0 s. Two causes: the 58 KB log in library sat as a blocking script in <head>, so nothing could be drawn until it had downloaded and run; and every visitor downloaded the 39 KB staff console with the page, competing for the same slow connection. The log in library and ftm-calc.js now load right before ftm-app.js (the only code that uses them; same order), and the staff console loads after the page has finished loading (staff still get it within a moment). Test head-speed.js (no blocking script in <head>, log in and staff console still work, staff file only after load); app-script.js updated; staff, log in, passkey and first-load tests pass. Measured live after deploy, same throttled phone, time after the server's first byte: first pixels 2.3 s → 1.2 s; main picture 4.0 s → 3.9 s (the hero photo still shares the line with the 140 KB client-area script; next step: load ftm-app.js later or split it).
- 6 Dec 2026 · Plan chooser shows every plan at once: the four plans sat inside a drop-down, so a visitor (above all on a phone) saw only "Annual · 499€" and had to open the list to discover the 99€ start, 5 years or lifetime. Each plan is now a tile with its name and price (2×2 under "Choose your plan"; translated names, prices unchanged); tapping a tile fills the card and points Continue at that plan's Stripe link. Annual is still chosen first. Continue stays on the first screen of a 360x640 phone; arrow keys move the choice. Found with it: the drop-down's plan names were never translated (German showed "Monthly · 99€"); the tiles are translated, the drop-down is now hidden. Why: people who cannot pay 499€ at once left without seeing the 99€ month. Measure: Continue clicks per chooser opening and the mix of Stripe checkouts by plan, this week vs last. Test: plan-tiles.js (360x640 and laptop, EN and DE).
- 6 Dec 2026 · Sign-up window on phones shows the proof: people from our social posts (?start=ig/fb/tt/yt/li/tg) land straight in "Create a free account". Laptops show the proof panel beside the form, but phones (most of these visitors) hid it, so the first screen was a bare email form with no reason to trust FTM. Phones now show a compact navy card above the title: the trust engine headline figure (+132,410%, FTM MACHINE Portfolio, Growth, backtest since 2020) and "Your money stays with your broker. FTM only places the trades." (existing translated texts, 49 languages). Also: on small phones the window kept its top off screen when it was taller than the screen; it now starts at the top, with tighter side padding, so the card, the close button and the Create button fit the first screen of a 360x640 phone. Laptop unchanged. Measure: sign-ups per social-link visit (staff console sources ig/fb/tt/yt/li/tg), this week vs last. Test: signup-proof.js (360/390/laptop, English and German).
- 6 Dec 2026 · Log in from /#login fixed (the Log in link on terms.html and privacy.html, and any bookmarked or shared /#login address): the window opened before the log in set-up had finished, so a script error ("Cannot set properties of undefined") stopped the rest of it; Continue then reloaded the page instead of sending the code, and the close button and Escape did nothing. The /#login opening now runs at the end of the set-up. Found by the health check (page error on the live /#login). Why: a person who reads the Terms before paying or returns to log in from there could not log in at all. Measure: no page errors on /#login in the Live site check; log in codes sent per /#login visit. Test: login-hash.js (phone + laptop: no error, close, Escape, Continue sends the code and shows the code field).
- 4 Dec 2026 · Speed: the 440 KB client-area script moved from inside index.html to a cached file (ftm-app.js, fingerprinted, cached for a year; perf-data.js too). Homepage HTML 1,470 KB → 1,031 KB (compressed about 384 → 250 KB); returning visitors skip that download and phones reuse the compiled script, so the homepage and client area open faster on every visit after the first. Same order of execution, so nothing changes on screen. Why: most people arrive from social posts more than once before they pay; each visit was re-downloading the whole client area. Measure: homepage first paint for returning visitors (Vercel Speed Insights) and Get started taps per visit. Test: app-script.js.
- 5 Dec 2026 · Speed: the staff console (124 KB) and the dashboard cards script (46 KB) moved out of index.html into cached, fingerprinted files (ftm-staff.js, ftm-dash.js). Homepage HTML 1,031 KB → 860 KB, so the page every visitor from social posts lands on is about 17% lighter on the first visit and the staff code is no longer re-downloaded inline. Same order of execution, nothing changes on screen. Measure: homepage first paint (Vercel Speed Insights) and Get started taps per visit. Test: app-script.js.
- 5 Dec 2026 · Speed and privacy: the Inter font is now served from our own site (/fonts, 7 woff2 files, cached for a year, Latin file preloaded) instead of Google Fonts. The Google stylesheet was render-blocking and needed two extra servers (fonts.googleapis.com and fonts.gstatic.com: DNS + TLS each) before the first paint, which costs most on slow phone networks in Nigeria and elsewhere; it also sent every visitor's IP to Google (a known GDPR issue in Germany). Homepage and trust engine page; same look. Measure: first paint on a throttled phone (was 2.24 s on 1.6 Mbps/150 ms) and Get started taps per visit. Test: self-hosted-font.js.
- 4 Dec 2026 · Speed: the trust engine page (performance.html) was 4.27 MB of HTML (about 700 KB compressed) because all 7 years of results sat inline; every visit downloaded it again. The data now lives in perf-data.js (fingerprinted, cached), the page is 154 KB, and the homepage quietly prefetches page + data once a trust engine link comes into view or is touched (not on Data Saver/2G/3G). Why: the trust engine is the proof step before people pay; on a phone it took seconds to show. Identical render checked (118 texts, 6 markets, 390 and 1440). Measure: performance.html visits that go on to the plan chooser. Test: perf-data.js.
- 4 Dec 2026 · Owner: the three Get started buttons are now one size (the size of Activate FTM MACHINE; on laptops the window sets all three to the widest, so it holds in every language; on phones they already fill the card). Test get-started-buy.js checks it.
- 4 Dec 2026 · Owner: in "How would you like to join?" every card has its own button: Activate FTM MACHINE (now blue) opens the plan chooser, Invest now (red) goes to the investment payment page like the Investment section's Invest now, Become an affiliate (gold) opens the affiliate form like the FTM affiliate programme's Apply now; 49 languages. The three buttons sit on one line on laptops: the card under the mouse no longer lifts 6 px until the mouse moves (the click on Get started left the cursor on the first card). Test get-started-buy.js.
- 4 Dec 2026 · Owner: the new hero line moved the whole text block right, into the photo. Cause: on laptops the hero text block was sized by its text (flex item, shrink-to-fit), so a shorter line made it narrower and it re-centred. It now always fills its container (width:100%), so the block keeps its place for any wording or language. Owner also removed the "7 of 7 years profitable · No emotions" line under Get started (laptop and phone). Test hero-layout.js (replaces hero-proof.js). Lesson: when only words change, compare old and new screenshots at the same sizes before pushing.
- 4 Dec 2026 · Owner: the homepage line under the headline now reads "Automated trading and investment profitable across Gold, Crypto, Stocks, Forex, and Indices since 2020." (was "Let FTM MACHINE execute your wealth building plan… across Gold, Stocks, Crypto, Forex…"), in all 49 languages.
- 4 Dec 2026 · First phone visit lighter: the site song (640 KB, about 70% of everything a first homepage visit downloaded on a phone: total 907 KB, next largest the 66 KB hero photo) was fetched at load on every visit, even though phones block sound until the first tap. sound.js now first checks with a 20 ms silent clip (or the browser's autoplay policy) whether sound may start; only then it loads the song, otherwise it loads it at the first tap, as before the song starts there. Owner rule unchanged: on by default, starts by itself where allowed, otherwise at the first tap. Test site-sound.js: no song download before the first tap on a phone that blocks sound, download and play at the tap.
- 4 Dec 2026 · Staff console audit (13 tabs, 1280/1440 laptop, 390/360 phone): no script errors or sideways scroll. Fixed on phones: (1) staff tables were cut off by their card (the phone rule that turns client trade tables into cards set every .app-scroll to overflow:visible); tables that stay tables now scroll sideways; (2) Finance range figures ("€3,236 – €…") were cut with … (the shared fit-to-box only looks at numbers of 5+ digits); the staff hero figures now use the fit-to-box loop of the hero stats (widening the shared rule made prose nowrap: layout.js and letter.js caught it); (3) a long price ("€250–350 a month (vendor to confirm)") ran off the screen; prices now wrap, never inside a range. Tests in staff-area.js.
- 4 Dec 2026 · Owner (staff Shares): "Paid out" showed small and grey next to "Invested". Cause: a total in several currencies is wrapped in a span (EUR total, breakdown on hover) and the tile label style `.stf-tiles span` hit it. Nested figure spans now inherit the figure style in tiles and the hero. Test: staff-area.js adds a USD investment and compares styles.
- 4 Dec 2026 · Owner: the leaderboard opens on All time (was This month); the period drop-down still switches, and the menu dot follows the All time board. Test lb-unranked.js checks the default.
- 4 Dec 2026 · Laptop client-area audit (1024–1920 px, 11 views): no sideways scroll, clipping or script errors. One fix: at 1280 px the Best win streak footer broke "2 trades · 2 / days"; card footers now keep the figure whole and move it under the label when narrow. Test rg-foot-wrap.js (laptop + phone).
- 4 Dec 2026 · CI flake fixed at its root: aligned-buttons.js compared a button inside an open fixed pop-up (the FTM shares window that the shares view opens and never closed) with a button elsewhere on the page, as if they were two cards in one row; whether they matched depended on timing (failed 3 Dec and today, blocking pushes). Fixed-position pop-ups no longer count as cards in a row, and every pop-up is closed before the next view is scanned.
- 4 Dec 2026 · CI health: "Client area buttons" was red on the last two site pushes (owner gets "Run failed" emails). Cause: get-started-buy.js tapped the new Activate button with Playwright's default wait for the element to be "stable"; on GitHub's headless browser that wait never ends (here the button is still across frames). The tap now skips only that wait and the test still proves the tap closes the window and opens the plan chooser with the Stripe link; it also logs any frame-to-frame movement so CI shows the cause if it is real. Site code unchanged.
- 4 Dec 2026 · Client area on phones: on 375–479 px phones (most iPhones and Androids) the top bar wrapped to two rows because the word FTM next to the logo pushed the menu down (163 px instead of 119 px, about 44 px of the first screen lost before any figure). The word now hides below 480 px as it already did below 370 px; the logo mark, Auto Trading / Investment switch, language and menu stay on one line. Every client-area view checked at 360 and 390 px (no sideways scroll, nothing cut off, no script errors). Test: app-bar-phone.js (360/375/390/412/430/479).
- 4 Dec 2026 · Shorter path to pay: "Get started" opens "How would you like to join?", whose Auto Trading card only led to more reading (Get started → card → section → Activate → plan chooser → Stripe). The card now has its own red "Activate FTM MACHINE" button that opens the plan chooser at once (2 taps to the Stripe button instead of 4); "See Auto Trading" stays for people who want to read first. On phones the window's top is tighter so the button is on the first screen of a 360×640 phone, and the window now opens at its top (it scrolled itself down when the first card took focus, half hiding the close button). Laptop keeps the three card links on one line (button below the link). Existing translated button text, all 49 languages. Why: a visitor who taps Get started has decided; every extra screen loses some of them. Measure: plan chooser opens and Stripe clicks per Get started tap, this week vs last. Test: get-started-buy.js.
- 4 Dec 2026 · Trust on the first screen: under the homepage headline one short proof line now says "7 of 7 years profitable" (opens the trust engine) and "No emotions: every trade follows the rules", in all 49 languages (existing translated phrases). On phones it sits in the faded bottom of the hero photo, so the sentence and the Get started button stay where they were (Moto G4 and iPhone SE still show Get started on the first screen). Why: a first-time phone visitor saw a slogan, a photo and a button, but no reason to trust FTM before scrolling. Measure: Get started taps and performance.html visits per homepage visit, this week vs last. Test: hero-proof.js (first screen, no overlap with text or button, language, 360/390/820/1366).
- 3 Dec 2026 · Checkout in the visitor's language: every plan button now opens Stripe's payment page in the language picked on the site (locale=de, fr, zh-TW… for the 24 site languages Stripe supports; others keep the browser language), test stripe-locale.js. Why: a visitor who switched the site to German or French was dropped into an English payment page at the last step, where doubt costs the sale. Measure: Stripe checkout completion rate for non-English visitors over the next 2 weeks.
- 3 Dec 2026 · Real sign-ups only: sign-up now refuses throwaway email domains (euploading.com and about 100 others, api/_lib/disposable.js, test disposable-email.js), with a clear "Please enter a valid email address" in every language. Why: fake sign-ups inflate the funnel, cost welcome emails and hide which posts bring real people. Measure: share of confirmed sign-ups in the staff console sources (ig/fb/tt/yt/li/tg) over the next 2 weeks.
- 3 Dec 2026 · CI stability: the client-area speed check (view-speed.js) failed 3 of 4 pre-push runs today on code that passes alone (e.g. scrolling 0–67 ms alone, 167–339 ms while the other 92 tests ran), blocking pushes and risking failure emails. Outside load only adds blocking time, so each step is now measured up to 3 times and the best try counts; a really slow view still fails every try. Also seen once: aligned-buttons.js flagged a status pop-up row on the shares/KYC views (1 of 5 runs, not reproduced in 4 debug runs); open item below.
- 3 Dec 2026 · Plan chooser: under "Secure payment by Stripe" (now with a lock icon) one line says "Pay by card, Apple Pay or Google Pay" (49 languages). Why: a first-time buyer, above all on a phone in Nigeria, does not know before Continue whether their way of paying works; the answer was only on Stripe's page, one step too late. How measured: Continue clicks per chooser opening and Stripe checkouts this week vs last. Test: plan-chooser.js (line present, inside the box, one line on a 360 px phone).
- 3 Dec 2026 · CI red fixed at the root: the new Largest profits card cut off its sub-line on phones with real data ("21 Jun 2026 · +138.48%" in an 85 px column). Each part (date, market, figure) now gets its own line on phones; laptops keep one line. Test: period-boxes.js now names any cut-off element; figures-fit.js and layout.js cover it on every phone size.
- 3 Dec 2026 · Customer audio review (8 points) fixed and live (72a09ef): language switch inside the client area (globe button by the name) and language search by code or own name (DE, Deutsch, Deutschland); show-password eye on every password field, sign-up and login included (mistyped passwords block first logins); gold Largest profits card on the dashboard (best day, month, trade, any period) so members see their strongest results as clearly as their drawdown; affiliate country from a list; affiliates can no longer earn on their own payments (same inbox incl. gmail dots/+tags, or same full name); Stripe Link SMS step: owner list item 19 plus an Ask here answer. Why: a real customer named each as friction. How measured: login/sign-up errors and support questions on these topics in the staff console over 7 days. Tests: review-dec2.js, affiliate.js, period-boxes.js.
- 2 Dec 2026 · Client area speed (found because the scroll speed check failed before this push): the routine that shrinks long figures to fit walked every element of the client area after every small page change, every 4 seconds and during scrolling. It now walks only the changed part, and the 4-second check runs only when the screen width or fonts changed (a full check still every 20 s). Measured with the phone profile of view-speed.js (CPU slowed 4×): blocking work while scrolling 177–601 ms before, 0–73 ms after; idle 15 s 100–400 ms before, mostly 0 after. Tests: view-speed.js, figures-fit.js, daily-tip.js.
- 2 Dec 2026 · Phones look finished at the bottom: the music button (a dark circle with four dots before the song starts) floated over the page on every screen of the homepage, over card edges, the calculator button, the social icons and the footer text, which reads as a broken page to a first-time visitor. On phones it now sits inside the frosted Activate bar, in the space beside the button, and drops to the bottom corner where the bar is hidden (footer), with room under the risk note. Found with it: the tucked chat button's invisible box caught taps meant for the music button in that corner; it now lets taps through. Also this run: the Community chat test that turned CI red once on 2 Dec (reaction step) now waits for the page instead of fixed delays. How measured: screenshots at 390 and 360 px; test site-sound.js (inside the bar, centred on the Activate button, clear of the risk note, tap works).
- 2 Dec 2026 · Repeat visits faster: every picture, video, font and the site song were served with "max-age=0, must-revalidate", so each page view re-asked the server for every file (one round trip each, slow on weak networks). vercel.json now lets browsers keep media for a day and refresh them in the background (stale-while-revalidate 30 days); pages, scripts and the API are untouched. Why: most buyers visit several times before paying. How measured: live response headers in a real browser (not curl: Vercel's bot check answers scripts with 403). Test: .github/tests/media-cache.js.
- 2 Dec 2026 · Price clear before the chooser: the FTM MACHINE section (the homepage's main sales block) showed results and the Activate button but no price; a visitor learned the price only after opening the plan chooser. It now says "From 99€ for one month, or 499€ for a full year." above the button (the chooser's own prices, all 49 languages). Why: an unknown price is a top reason to leave a pricing page; showing it lets the click on Activate come from people who already accept the price. How measured: Activate clicks vs. Stripe checkouts in the staff console sources over the next 7 days. Test: .github/tests/price-line.js (matches the chooser, fits phones).
- 2 Dec 2026 · Speed on first phone visit: the desktop hero photo is no longer fetched on phones (its preload is now limited to wide screens, with a phone preload for the phone crop), hero slides 2–5 load one slide ahead of the show and only while the hero is on screen, and the two homepage video posters load together with their videos (the photo underneath is shown until then). Measured on a 390 px phone: about 420 KB fewer image bytes on arrival (before: 5 hero slides + desktop hero + 2 posters ≈ 590 KB of images; after: 2 phone slides ≈ 112 KB). Why: most visitors are on phones and many on slow networks; every 100 KB is about 2 s on a weak 3G link before the page settles. Test: .github/tests/first-load.js (and hero-phone.js waits for the slides).
- 1 Dec 2026 · Data cost on slow networks: on Data Saver or a 2G/3G connection the new site music no longer starts by itself and the two homepage videos stay as still pictures (the speaker button still plays music); the four music tracks are re-encoded 33% smaller (~400 KB each). Why: our main visitors are on prepaid mobile data in Nigeria; today's music and videos would have cost them up to ~3 MB on one visit. Measured: .github/tests/site-sound.js (data saver: 0 music or video files downloaded).
- 1 Dec 2026 · Owner rule applied to the site: under the homepage results card and the trust engine's All in one head, one line says "All trades taken in our customers' accounts automatically, while they live their life." (49 languages). Why: the results looked like a trader's record; the sentence tells a first-time visitor that nothing is done by hand and nothing is asked of them. Also this run: the scheduled Community video post now publishes on every homepage read (it waited for a member to open the feed), and the Community API test no longer depends on the real schedule. Measure: plan chooser opens per homepage visit this week vs last. Tests: layout.js, site-polish.js, headline-figures.js.
- 1 Dec 2026 · Trust engine on FTM MACHINE 5.0 (owner + FTM MACHINE decision): All in one data replaced by the capped 5.0 set (real ticks, Jan 2020–Nov 2026, five sizes, three profiles, month detail), default view $10k; new "Any 12 months" block (100% of 72 windows in profit, profit share by market and strategy); every headline figure on the homepage, Ask here, stories, loss-day tiles and CLAUDE.md moved with it (Growth +132,410%, 95–183% a year). Test: headline-figures.js keeps them equal to the trust engine from now on. Measure: performance.html visits → plan chooser opens.
- 1 Dec 2026 · Phones: the sticky "Activate FTM MACHINE" button now sits on a frosted full-width bottom bar (shown and hidden with the button, phone only), like the main action bar of finance apps. Before, the pill floated over the page and headings and text ran behind it on every screen ("Verified Performance", "AUTO TRADING", body copy), which looked unfinished. Also this run: CI was red on the period drop-down commits (phone Performance cards no longer folded); fixed at the root, all checks green. Measure: plan-chooser opens and Stripe checkouts from phones this week vs last. Tests: sticky-cta.js, layout.js, aligned-buttons.js, site-polish.js.
- 1 Dec 2026 · Owner request: every statistics box in the client area has a period drop-down (all time, today, this week, last week, this month, last month, this year, last year), from one shared calculation (ftm-calc.js range). Also: statement PDF attached to the monthly statement email; FTM videos play in the Community feed; trust engine opens with the All in one portfolio. Tests: period-range.js, period-boxes.js, community-video.js, news-results.js.
- 30 Nov 2026 · Short phones (screen 760 px tall or less, e.g. Moto G4, iPhone SE): the hero photo is shorter there, so the sentence explaining FTM MACHINE and the Get started button are on the first screen; before, a first-time visitor saw only the slogan and the photo. Taller phones and laptops unchanged. Test: sticky-cta.js (short phones).
- 30 Nov 2026 · FAQ "What does FTM Auto Trading cost?" now also names the monthly plan ("You can also start with one month for 99€.", all 49 languages); it listed only the yearly, 5-year and lifetime prices, so visitors who cannot pay 499€ at once never learned there is a 99€ start. Test: plan-chooser.js checks the FAQ names every price the chooser sells. Checked and dropped: smaller hero photos (the photo box is tall; 1920 px is already needed for sharp phones and laptops).
- 30 Nov 2026 · Plan chooser: right under Continue, three facts from the FAQ answer the last doubts at the moment of paying: your money stays in your own broker account; pause or stop any time; FTM takes 0% of your profit (all 49 languages), above "Secure payment by Stripe". Measure: Continue clicks per chooser opening and Stripe checkouts this week vs last. Test: plan-chooser.js.
- 30 Nov 2026 · Wording (owner rule "never 2x / two times"): the risk-profile FAQ, the Connect-account info note, the trust engine notes (8 places) and the Ask here assistant no longer describe Growth as "twice the size"; it is now "the largest positions", in all 49 languages. The profile-names test now also blocks "twice" next to Growth.
- 30 Nov 2026 · Phones: a sticky "Activate FTM MACHINE" button appears after the first screen and opens the plan chooser in one tap; it steps aside at the plans and the footer, never covers the chat button, never shows on laptops or in the client area. Why: on a phone the plans were only reachable by scrolling back or through the menu. Measure: plan-chooser opens and Stripe checkouts from phones (staff console sources) this week vs last week. Test: .github/tests/sticky-cta.js.
- 29 Nov 2026 · Speed: the FTM MACHINE video (472 KB) and its poster no longer load on arrival; they load when the visitor scrolls near the section. Before: on a mid-range phone over slow 4G the homepage downloaded 985 KB at arrival, LCP 5.1 s, FCP 2.7 s (Playwright, Moto G4, 1.6 Mbps, 150 ms, CPU ×4).
- 6 Dec 2026 · Open positions (owner screenshot vs MT5): the engine's /positions for the master served a read from before 4 Dec 17:00 UTC (closed HK50 still listed, USTEC sell missing) while the account row matched MT5 (4 trades, -1,061). The site now re-reads the account row when the list's count differs and, if it still differs, shows the row's count with "The trade list is updating." and no old trades; logs client-log positions_stale. Test open-positions-match.js. Engine asked (owner relays) to serve /positions from the newest reading.
- 6 Dec 2026 · Sound button fix follow-up: after the homepage placed it beside the chat, its side position stayed in the client area and covered the photo editor's buttons (CI photo-edit). It now returns to the corner in the client area; site-sound.js checks it.
- 6 Dec 2026 · Homepage trust line rewritten (owner): "FTM automates your participation in the financial market with profitable proven strategies." All 49 languages.
- 6 Dec 2026 · Telegram: GitHub started the scheduled runs hours late (06:40 run at 15:57 UTC), so the 18:00 video went out twice and the 09:30 video not at all. tgauto.py now runs hourly, posts what is due (up to 10 h late), and keeps a posted list in the workflow cache so nothing goes out twice; one concurrency group.
- 7 Dec 2026 · Homepage shortened after studying deriv.com (owner: "make things short and exact... represent things with images, diagrams"). Same facts and steps: trust cards, steps, performance notes, company and support say it in one line; Auto Trading points, "Your funds stay yours" and the partner cards became icon chips (the partner points were hidden on phones before; they now show); the four steps are joined by arrows; FTM affiliate leads with a big 10%. All 49 languages. Measure: scroll depth and "Get started"/plan-chooser taps vs last week. Test: .github/tests/short-copy.js.
- 7 Dec 2026 · Invest calculator: the 50-word payout paragraph ("In months 13, 25, 37 and 49, 20% of your profit share unlocks...") became a timeline: Month 1 You join → 13 / 25 / 37 / 49 "20% unlocks" → End of year N "Capital + the rest", plus one line "Unlocked amounts stay available until you take them." Horizontal on laptop, vertical on phones; follows the chosen years. Why: investors' main doubt is when they can take money out; a picture answers it in one glance (Deriv-style). Measure: "Invest now" taps vs last week. Test: short-copy.js.
- 7 Dec 2026 · Trust engine (performance.html) in fewer words, same figures: the opening line (30 → 13 words), the profile note (20 → 10, in all 7 markets), the row hint (17 → 11), the log-scale note (34 → 11; the legend already names the lower panel), the month note (now a loss/gain colour key plus one line, keeping where each test ends) and the trades note on five markets (19 → 6; the chart titles say the rest). Test: short-copy.js (trust engine part).
- 7 Dec 2026 · Connect account (the step that turns a paid subscriber into an active one): the 50-word password paragraph became one line ("The master password your broker sent with the account.") and four chips: ✓ Lets FTM MACHINE place trades · ✓ Cannot withdraw money · ✓ Change it in MT5 to stop access · ✗ Not the investor password or portal login. The server hint is shorter too. Why: giving a password is the biggest doubt at this step; a checklist answers it at a glance. Measure: accounts connected per new subscriber (staff console) and wrong-password errors this week vs last. All 49 languages. Test: short-copy.js (connect part).
- 7 Dec 2026 · Free members' dashboard banner (seen on every visit by everyone without a plan): 20 → 16 words, "Free account. You are viewing the FTM master. Subscribe to run it on your own account." Same facts, one short line next to Upgrade. Measure: Upgrade taps from the free banner vs last week. All 49 languages. Test: short-copy.js (free banner part).

## 9 December 2026
- Owner's changes: the FTM Auto Trading subscription section lost the 95–183% tile, the "7 of 7 Profitable years" tile, the "Portfolio backtest since 2020" sentence and the price line. Reason (owner): the prices are shown in the chooser behind Activate FTM MACHINE, and both figures already appear in two other places. Measured by sign-ups from the section (staff console).
- Vision 2030 figures on the phone: one still white card with the middle figure large (the Deriv layout the owner sent), instead of the small vertical marquee.
- The subscription clips are framed to the left on the phone, so the people are clear of the profit alerts.
- "Your money, working 24/7" now carries the homepage frame navy on laptop and phone.
- Tests: price-line.js rewritten (the section must carry no price and no return figure, the chooser must still carry every price, the clips framed left), trust-dial.js extended (navy section, white title, still card on the phone).
- Owner 9 Dec (night): the "Your money, working 24/7" section now carries the homepage frame texture (grid + gold/red glow), not only the navy. The white spark when scrolling into it is gone: the section no longer fades in from the white page, only its contents do (the reveal class moved from the section to its container). On the phone the plan chooser is one drop-down again (no four boxes), so price, promise, Continue, the three lines and USDT all fit on one screen.
- 9 Dec 2026 · The engine was unreachable (Cloudflare 530) from about 07:00 UTC. Two root fixes, both for every customer, past and future. (1) Honest figures: no unconfirmed amount or percentage is ever printed as zero any more. While the engine cannot be reached and nothing has loaded in this session, one gate in the two shared formatters (F.moneyIn, F.pctS) makes every figure a dash, the hero stamp stops saying "Updated just now", and a navy bar says "Your figures cannot be loaded right now. FTM is reconnecting. Nothing is lost." with a Service status button — in all 50 languages, on laptop, phone and small phone. Why: a figure we cannot confirm shown as 0.00 is the worst answer a financial company can give; it reads as "your money is gone". Test: .github/tests/engine-outage.js. (2) No more empty failure mails: the hourly live check reports an outside service that is simply not answering as an OUTAGE instead of failing the run, because /api/v1/status already emails the real alarm with the service name and the reason, and anything that is ours to fix (a missing key in Vercel, a rejected key, the homepage itself) still fails loudly.
- 9 Dec 2026 · Two red checks that emailed the owner, both fixed at the root and neither a fault in the site. relogin.js evaluated the page while a late redirect was still landing on a loaded CI runner ("Execution context was destroyed"); it now waits with waitForFunction, which re-attaches after a navigation. The hourly Watchdog job failed only because the engine is down, although /api/v1/status had already emailed the real alert (alert_sent true) with the service name and the reason; it now warns on 503 and fails only when the watchdog itself could not run, which is the one case where nobody is warned at all.
- 9 Dec 2026 · Community messages: a real bug found by a failing CI run, not a flaky test. A message's timestamp is its only identity — reply, react and unsend all look it up with msgs.filter(z => z.t === t)[0] — so two messages sent in the same millisecond shared one identity and the lookup returned whichever came first in the thread. Proof: before the fix, twelve messages sent back to back produced 2 distinct ids; a member could react to, quote or delete the wrong message, including someone else's. The timestamp is now nudged forward until it is free in that thread, so it stays a readable time and every stored thread keeps working. Test: community-api.js (twelve in a row all get their own id; removing one leaves the other eleven; the other person still cannot remove any). Applies to all accounts, past and future: yes.

### 11 December 2026 - the speaker button did not stop the music (owner report)
The owner, on his phone: "when I click the button for the sound to stop, it doesn't stop."
Root cause, reproduced on laptop and phone: the tap set the button to muted at once but the song
faded out over about a second (volume steps of .06 every 60 ms from half volume). The person still
heard music, tapped again, and the second tap was read as "turn it on", because the button asked
"is the sound flag on?" (already false) instead of "is sound still coming out?". So the music came back.
Fixed in sound.js: stopping now fades in steps of .25 every 40 ms and pauses in at most 200 ms, and both
the button and the first-tap listener decide on whether the song is actually playing, so a second tap
while it is dying away stops it again instead of restarting it. It affected every visitor on every page,
phones and laptops; phones showed it most because people tap again when they still hear sound.
Test: .github/tests/site-sound.js (stops straight away; two quick taps leave it off). Verified failing
on the old file before the fix.

### 11 December 2026 - the red CI run of 10 December (daily review)
GitHub Actions in the last 24 h: one red, "Client area buttons" on 2b1a1361 (10 Dec 18:10). It was not site
code: signup-e2e.js clicked "Send the link again" with a real click, and on the loaded two-core runner the
window was still settling, so Playwright retried for 30 s and threw "element is not stable". The owner got a
failure email for nothing. The next commit went green on its own, which is how a flake hides.
Fixed at its root: that step now checks the button the way a person meets it (shown, not disabled, big enough
to tap, nothing covering it) and then runs its handler, as this file already does for the sign-up link. The
check is stronger than the old click and cannot time out. Verified on laptop, phone and small phone.

## 13 December 2026 — FTM prop: selling the thing we already own

The owner's decision, in his words: FTM buys the prop account, FTM MACHINE trades it, the member watches and can
stop it, and we keep half of what the prop firm pays out. The member pays a subscription for the seat
(€1,000 for a 100,000 account, €2,000 for 200,000) and nothing else. If the account fails, that is the
member's loss of the subscription; we earn only when the account earns.

Why this sells where a normal prop offer does not:

- It removes the part people actually fear. A member who buys a prop account himself carries the whole
  cost of failing the challenge and the whole job of passing it. Here he carries the subscription and
  nothing after it, and the passing is our problem.
- It sells to people who have already paid us. The gate is auto trading, an investment, shares, or an
  affiliate balance of €1,000 or more not yet taken out. These are the four positions where money has
  already moved towards FTM, so the ask is an upgrade, not a first purchase.
- It pays us like an engine, not like a product. A €1,000 subscription is the entry; the half of every
  payout is the business. That is the only line in the client area where our income rises because the
  member's income rose.
- It is honest in the place where prop offers usually lie. The terms say plainly that the subscription is
  not returned if the account does not pass, and that profit is split after the prop firm's own cut. We
  do not say "risk free", because it is not, and a member who reads the card and takes it anyway is a
  member who will not ask for his money back.

What it still needs: two Stripe payment links. Until the owner sends them, the Take this account button
opens Ask here, which is a conversation rather than a sale.

## 15 December 2026 — Earn daily becomes a day of real work (DONE)

The owner saw the first Earn daily page and rebuilt the idea on the spot: "the task is actually that these
people every day watch, follow, like, share, comment, repost ... How do we monitor this? ... I think we
should change follow to watch. When they click on watch, it opens a page where every video we did for that
day is available ... you can't skip ... before the next video, you must have to like, comment, share and
repost ... When the person completes the task, they get a star. You can get 8 stars. X is not available, so
currently 7 stars."

What that changes for sales, and why it is worth the build:

- A star is now a CHANNEL, not a verb. Seven stars today, eight the day X is added, and the switch is one
  tap in the console. The member sees one card per channel with a real FTM post as its background.
- The watching is the one thing we can honestly check, and now we own it: our page, our player, our server.
  A video must run to the end, a forward jump is pulled back, and the videos are done in order. Everything
  on the FTM Community feed is ours as well. Outside that, a like or a repost is recorded as what the member
  said, never as proof, and a reviewer can take it off.
- Every video of the day is watched by every member on Earn daily, on every channel, before anything else
  counts. That is the cheapest watch time and the earliest engagement a post can get, and it is the first
  hour that decides whether a platform shows it to anybody else.
- The cost is visible before it is spent: the places, the rate and the month's cost sit on the console page,
  and "Subscribe and earn (Earn daily)" is now a line on the finance page.

What it still needs: the owner to fix what a full day pays (he said "$50, $30, please ... €30?" and then
that FTM decides it). It is one field in the console and nothing in the code depends on the number.

## 18 December 2026 — the 50,000 gate, and the founding members' real figures

What the owner asked: "FTM will start paying shareholders after we hit 50,000 euros. In income, not revenue, in
income... Also, staff salaries will also begin paying after we hit 50K revenue... all this should determine when
money unlocks for them to withdraw from portfolio."

What it means for sign-ups:
- Nothing a member earns for themselves waits for anything: Subscribe and earn, FTM affiliates, FTM prop and
  their own trading account are withdrawable today. That is the money a new member actually comes for, and the
  Portfolio now says so in plain words instead of showing one figure that quietly held part of itself back.
- What FTM does hold back - a shareholder's dividend and FTM's own salaries - is shown with the figure, the rule
  and how far FTM is from the 50,000. A company that says when it will pay is trusted more than one that is
  silent; a figure a member cannot explain is the fastest way to lose them.
- A founding member's page was showing 0% and 0 invested to people who had put thousands into FTM in the years it
  failed them. It now shows their real share of FTM, what it is worth at today's share price, and what they put
  in. These are the members most likely to speak for FTM to other people.

One rule in one place (api/_lib/finance.js), the server decides and not the page, and both gates are tested, so
nobody can quietly change when FTM pays.

## 19 December 2026 - DONE: the trust engine is held to the phone standard

The page 27 homepage links lead to had never been checked on a phone. It passes - nothing past its box,
no sideways scroll, no lone last word at 360 px or 390 px - and `.github/tests/phone-lines.js` now walks
it at both widths so it stays that way. The calculator caption balances its two lines.

## NEXT, measured: the trust engine speaks only English

`performance.html` loads no translation engine. 203 distinct visible strings; 45 (22%) already exist in
`i18n/<code>.json` because the homepage shares the wording; 158 do not, about 130 of them real sentences
once tickers, formulas and market names are set aside. A visitor reading the homepage in one of the other
49 languages taps "see every trade" and lands on English. This is the largest conversion hole we can still
close ourselves, and it must be done in one clear run: a half-translated proof page is worse than an
English one. The hreflang and sitemap gap recorded on 18 December is the second half of the same job.

### 19 Dec 2026 (owner)
- Home page: the gold Open account beside Log in is gone on a phone (two buttons left: Log in and Create your account); the two chooser buttons are named Get started; every Create your account (9 of them) opens the e-mail form itself, measured on laptop and phone with ftm-app.js blocked. Why: three identical calls to action and a chooser between the visitor and the form both cost sign-ups. Measure: sign-ups by source in the staff console.
- The trust head lost a line of text and the 24/7 watch carries "7 of 7 / Years in profit" inside it.

### 20 Dec 2026 (owner, Nigeria): no code arrives and the page keeps asking for one

Measured before changing anything: the whole chain works. A real sign-up email left Resend and reached an
outside inbox in 0.9 s, from ftm@ftmwealthnation.com, with DKIM signed for the root domain and SPF aligned
through send.ftmwealthnation.com; the code it carried was 8 digits and verified first try. So nothing was
broken in the mail. What was broken was the page and one limit:

- The page opened the "Check your email · type the code" panel BEFORE the email was sent, then sent it and
  put any failure in a small line under the code box. A person whose email never left therefore sat in
  front of a code box, which is exactly what the owner was told. The panel now opens only after the send
  has been confirmed, and a refused send is said on the form itself.
- Eight account emails an hour per internet address. In Nigeria, India and Indonesia most people reach the
  internet through a mobile carrier that puts thousands of customers behind one address, so the ninth
  person on that carrier got a 429 and, on the old page, no message at all. 60 an hour now; the guard that
  actually protects a stranger is 5 an hour to the same address, which was already there.
- The 5-an-hour guard answered a bare `{ok:true}` and sent nothing, so the page said "check your email"
  for an email that was never sent. It answers `sent: 'already'` now and the page says so.

Why it matters for sales: every one of these ends a sign-up at the last step, after the person has already
decided. Measure: sign-ups by source in the staff console, and the new `account_email` lines in the record,
which now name the mailer that took each one.

### 20 Dec 2026 (owner): three ways to pay for a prop account

Measured first: FTM Prop had one way to pay, a card link, and on a Stripe link a person in Nigeria who has
no card that works across borders reaches the end of the page and stops. Nothing in the console showed how
many, because a person who cannot pay leaves no order.

- Card, local transfer (a euro account for Europe, a naira account for Nigeria) and crypto (USDT or
  Bitcoin) are now chosen on the page itself, before the account is taken, with the name the account is
  opened in.
- No way to pay ends on a screen that says nothing: a transfer answers with the account, the exact amount
  and the reference to write, a crypto order with the address, the amount, the one network and the warning
  that anything else is lost.
- FTM never says it has money it has not seen: a transfer is held at `await` until Finance confirms it;
  crypto confirms itself on the chain.

Why it matters for sales: the prop account is the highest-value thing FTM sells and the only one that was
card-only. Measure: prop orders by `via` in the record, and refused orders, which did not exist before.

### 20 Dec 2026: the 2030 figure on a member's own shares page

A founding member's shares page now carries their own share of a $1 trillion company, the short figure, the
exact amount on a tap, and how many times today's value that is, said plainly as FTM's goal for 2030. Why:
a few hundred euros of shares reads as nothing until it is put beside what it becomes. Measure: taps on the
figure (`fz-on`) and new founding-member notes.

### 21 Dec 2026: the first tap on Create your account was lost for ten seconds

Measured on the live site with a 390 px phone, 400 kbps and a 4x slower processor - a cheap Android on a
mobile network, which is most of our traffic:

- the red **Create your account** button is on screen at **1.2 s** (the first-screen stylesheet does its job);
- the sign-up panel's markup only exists at **9.7 s**, `FTM_openSignup` at **9.8 s**, and the click listeners
  at **11.4 s**, because they sit about 70% of the way down a 1.2 MB document that is still streaming;
- so a tap between 1.2 s and 11.4 s did **nothing at all**. Not a delay: the tap was dropped, with no spinner,
  no message and no second chance. Tapped at 1.9 s, the page was still unchanged ten seconds later.
- The same was true of **Log in**, which ftm-app.js wires at 10.7 s.

Every visitor from Instagram or TikTok lands on that button, and the ones on the slowest phones - the ones we
most want - were the ones whose tap was thrown away.

**What was built.** The head of index.html now carries the same early catch the Get started chooser has had for
weeks: a capture listener on `.js-signup` and `.js-login`, in place from the first byte. It marks the button
busy (the spinner that already exists), remembers the intent, and opens the real panel the moment it is there -
`FTM_openSignup` for sign-up, and for log in it replays the click once ftm-app.js reports `FTM_loginWired`, so
session restoring still runs in one place. Once the page wires its own buttons the catch stands aside, so there
is no second panel and no double open. Nothing moved and no text changed, so no translation work.

Measured after: tapped at 2.3 s on the same throttled profile, the sign-up panel opens by itself at 10.6 s and
the log-in panel at 11.6 s, both with the spinner running in between. Before: never.

Why it matters for sales: this is the first action of every funnel we have. Measure: sign-ups by source in the
staff console, especially ig/tt, and the share of sessions that open the panel.

**Next run:** the deeper fix is to stop making people wait at all - the auth overlay and its small script sit at
line 5643 of index.html and could be moved to just after the hero, which would put the panel on screen in about
two seconds instead of ten. It is a bigger move (the `?start=` auto-open block must stay where it is, and CSS
order and the first-screen rebuild need checking), so it was not done in the same run as the catch.

Test: .github/tests/early-tap.js (in CI) taps both buttons while the page is still arriving and proves the
panel opens, and that a normal tap after load still opens it exactly once.

## 2026-12-21 05:50 UTC — The headline proof card was unreadable on a phone

**What a visitor saw.** On a 390 px phone, the FTM MACHINE card — the one piece of proof the
whole home page is built around — printed "Best year" as a smear. The digits were drawn on top
of one another. "Max drawdown" was a hair short of the same fault. The figure a visitor is
meant to be convinced by was the one figure they could not read.

**Why.** Each digit of a rolling figure is its own small window (`.od`) holding a column of
0–9, clipped with `overflow:hidden`. Those windows sit in an `inline-flex` row
(`.lcx-stats b`), and a flex item shrinks by default. "+638.56%" needs 87.5 px at 17 px type;
the tile gives it 74 px. So every window was squeezed to 8.3 px around an 11 px glyph and the
clip cut each digit in half. Nothing in the code was wrong about the number — only about the
room it was given.

**The fix.**
- `.od` and `.od-s` never shrink. A digit window is always at least as wide as its digit.
- The figure shrinks its *font* instead, through the fitter the rest of the site already uses
  (`fitStats`), which now also covers `.lcx-num` and `.lcx-stats b`. Its cache key reads
  `aria-label` first, so a rolling figure refits when its value changes.
- The three tiles standing in one row settle on one size (the smallest of the three), so they
  read as a row and not as three accidents.
- Digit windows and separators now share one box (`height:1.1em; line-height:1.1;
  vertical-align:top`), which removed the faint sliver of the neighbouring digit that bled in
  above every number.
- The odometer lands on `translateY(-n*10%)` of its own column instead of `-n*1.1em`, so the
  roll cannot drift by a rounding error.

**How measured.** Live and local, 360 / 390 / 1280 px: zero clipped digit windows at any point
through the card's profile cycle (was 5 clipped on "Best year"), one font size across the three
tiles, no script errors. New test `.github/tests/odometer.js` (15 assertions) fails with 3
breakages when `flex:none` is removed.

**Not done, and why.** The sign-up panel cannot be moved up the document (tried, reverted): put
inside `main#top` it is frozen by the in-app pause rule, and it has to stay after `#appView`
because both sit at `z-index:100`. The measured gain was ~2.8 s on a throttled local server —
not worth the structural risk. This entry then named an external, cached `all-styles` as "the
real lever" on first-visit speed. It was measured on 21 December and it is the opposite: the
sign-up panel becomes ready 1.5 s later, because the same bytes still have to land before the
opener can run and now they cross two connections on one slow line. See the 21 December entry
"making the big stylesheet an external file is a regression".

## 21 December 2026, 08:49 — every small link is a real target on a phone

**What.** A `@media (pointer:coarse)` rule gives fourteen of the home page's action links an
invisible 44 px hit area (`::before`, 8 px wider than the text on each side): the hero's
"Read our reviews on Trustpilot", the four "How it works" links (Take a plan, Open account,
Open performance, Log in), "Questions? Read the FAQ", the five "Open the results" links, the
two "Read it on Trustpilot" review links and "Contact us".

**Why.** Measured on the live site at 360 px and 390 px, those links are drawn 20–27 px tall.
A finger covers about 10 mm, so a tap that lands a few pixels above or below the words hit
nothing at all — the visitor taps, nothing happens, and the most common reading of that is
"the site is broken". Five of the fourteen are the links that lead to the plans, the sign-up
form and the proof, so a lost tap there is a lost sign-up. The fix costs 347 bytes of CSS and
changes nothing visually: the area is transparent and the text keeps its exact size.

The footer's legal links were deliberately left out. They sit inline inside a running
sentence, where a 44 px overlay would steal taps from the line above and below.

**How measured.** `.github/tests/touch-targets.js` loads the page as a touch phone at 360 px
and 390 px, scrolls each link clear of the top bar and the sticky bottom bar, and asks the
browser with `elementFromPoint` who answers a tap at the middle of the link and 20 px above
and below it. All three points must reach that link. With the rule removed, all fourteen fail
at both widths; with it, all fourteen pass.

Two traps worth remembering for the next test of this kind. The page grows while you scroll
(sections are laid out as the visitor reaches them), so a single `scrollIntoView` leaves the
element thousands of pixels below the fold — the test now re-scrolls until the element is
really on screen. And several of these classes have a hidden twin inside the phone menu, so
anything that measures them has to filter on `offsetParent` first.

## 22 December 2026, early - the search found pages but not answers

**What was wrong.** The search shipped a few hours earlier indexed headings only, because the builder
walked `h1,h2,h3`. The twelve questions that actually stand between a visitor and a payment - what it
costs, whether FTM takes a share, hidden fees, where the money is, whether they can stop, whether
anything must be installed, guarantees, refunds - live in `<details>` panels inside the FAQ dialog, and
no heading walk reaches them. A stranger typing "refund" or "can I stop" was shown the terms page
instead of the one sentence that answers them.

**What was built.** Each question has a stable id (`faq1`...`faq12`); the builder collects it with its
answer as a place of its own (240 places now, up from 228); and a result tagged as an answer does not
jump to a hidden anchor - it closes the search, opens the FAQ, expands that question, scrolls it into
view and rings it in gold. From the terms or privacy page the question travels in the address
(`/#faq11`) and opens on arrival.

**In every language.** The questions and the answers were already keys in all 50 dictionaries, so the
answer is shown in the visitor's own language: typing "aufhoeren" in German returns "Kann ich jederzeit
pausieren oder aufhoeren?" with the German answer under it.

**Measured by** sign-ups after a search (the console's sources), and by how often an answer result is
the one tapped. Guard: the answer path is now part of `.github/tests/site-search.js`.

**Checked and discarded on the way.** A slow-phone measurement showed the Supabase library fetched
twice; on the live site it is fetched once - the duplicate was the local test server sending no cache
headers, so the preload could not be reused. Splitting the client-area CSS out of the document was
measured too: only 12% of the sheet is client-area-only, which does not pay for the risk.

## 22 December 2026 - the site can be searched, and the sign-up panel is 8 seconds faster

**Search (owner's request).** "We are building this website to be very vast and deep, that at some
point you need to search to find your way around." A search button now sits in the top bar of every
public page and as the first row of the phone menu. A word lists every place on FTM that carries it -
228 places are indexed across the home page, the trust engine, the terms and the privacy policy -
grouped by page, with the word marked in each line, and a tap goes straight there. "machine" finds 35
places, "drawdown" 18, "gold" 14.

What makes it honest: the list is built from the pages themselves by `.github/tools/searchindex.js`,
in a real browser, so it cannot offer a place that no longer exists; the CI test re-checks that every
anchor it points at is still on the page. Nothing is downloaded until a visitor opens the panel, so
the first screen pays nothing for it. A word typed in one of the other 49 languages is matched
through that language's own dictionary and still finds the English page, and the headings in the
results are shown translated.

**The sign-up panel.** Measured on a 400 kbps phone, it existed only after 9.2 seconds, because it
sat at byte 706,000 of a 1.2 MB document. It now sits beside the navigation: ready in 1.1 seconds.
The hero paints 180 ms later, which is the price of 3.7 KB arriving ahead of it. Figures are in the
commit.

**Two headings in fewer words (owner).** "Your money, working 24/7" is now "Money working 24/7", on
one straight line on laptop and phone, checked in all 50 languages including the right-to-left ones;
"All your markets in one place" is now "All markets in one portfolio".

## 21 December 2026, night - a day the clocks go back is 25 hours, and we were only counting 24

**How it was found.** Tonight's CI run turned red on one test: the day chart's pop-up named the money and
the trade count for Sunday 25 October 2026 and then showed no best or worst trade. It looked like a flaky
test. It was not.

**What was wrong.** Every "this day" window was built as local midnight plus 864e5 milliseconds. That is
true for 363 days a year. On the Sunday the clocks go back the local day is 25 hours long, so the window
ended an hour early and the last hour of the day fell outside it; on the Sunday they go forward the day is
23 hours and the window reached an hour into the next day. The failing day had exactly one trade and it
closed in the repeated hour, so the pop-up quietly dropped the line instead of naming it.

**Where it was.** Three places, all built the same way: the day pop-up on the Calendar chart
(`ftm-app.js`), the day's incoming money used to set the opening balance of a day (`ftm-app.js`), and the
"Today", "This week", "This month" and "This year" figures that run live on the home page (`index.html`).

**The fix.** One shared pair in `ftm-calc.js`, the file every dashboard and the monthly letter already
load: `dayStart` and `dayEnd`, where the end of a day is the next local midnight, not a fixed number of
milliseconds. All three now ask for it, so a fourth place cannot invent its own version. The reason is
written above the function with the date it was found.

**The guard.** `.github/tests/day-length.js` (new, in CI) checks the long Sunday, the short Sunday and two
ordinary days: each is 25, 23 and 24 hours, each starts and ends at local midnight, each day ends exactly
where the next begins, and a trade closing at 23:30 on the long Sunday is inside its day - and would have
been outside a day built the old way. Deterministic, so it does not depend on the clock the way the chart
test did.

**Why it matters to a customer.** Twice a year an hour of their own trading disappeared from the day they
were looking at: the day's best and worst trade, the money coming in that day, and the live percentages on
the home page. FTM is a financial company; a figure that is right 363 days a year is not right.

## 21 December 2026, late - MEASURED AND CLOSED: making the big stylesheet an external file is a regression

**Why this was measured.** Two entries in this log named the same next step: "the real lever is making
all-styles an external cached stylesheet". It was never measured, only reasoned about, and it was about to
cost a whole run. It has now been measured, and it is wrong.

**What was built to test it.** A complete copy of the live page with the 461,531-byte `all-styles` block
lifted out into `/all-styles.css` and replaced by a `<link>` in the same position, served from a local
server that gzips exactly as the live site does. Nothing else differed.

**The sizes.** Today's single document is 276,696 bytes on the wire. Split in two it is 186,016 bytes of
document plus 90,391 bytes of stylesheet: 276,407 bytes, the same total. Nothing is saved on a first visit,
because the bytes do not disappear, they only move.

**The numbers** (390 px phone, 400 kbps, 350 ms latency, processor slowed four times, two runs each; time
until `window.FTM_openSignup` exists is the moment the sign-up panel can open):

| | first paint | sign-up panel ready | login library ready |
|---|---|---|---|
| today, one document | 900 / 892 ms | 9,297 / 9,237 ms | 10,455 / 10,508 ms |
| stylesheet as a file | 892 / 912 ms | 10,845 / 10,675 ms | 12,439 / 12,337 ms |

**Why it loses.** A browser will not run a script while a stylesheet it has already met is still arriving.
The opener sits after the sheet either way, so the same bytes must land before the panel can open - and now
they land over two connections that share one slow line, with a second round trip in front of them. First
paint does not move at all, because the first screen is already served by its own sheet in the head. The
page is 1.5 seconds slower to answer the only tap that matters, and the only thing gained is a cached sheet
on a second visit, which cold traffic from TikTok and Instagram never has.

**What is actually in the way.** The opener is at byte 714,348 of 1,212,105. Everything before it must
arrive: the first-screen sheet, the hero, `all-styles`, and the whole homepage. The three candidates for
moving it were each measured or checked tonight and none pays: the sheet as a file costs 1.5 s (above);
moving the panel up the document was tried and reverted this morning (the in-app pause rule freezes it
inside `main#top`, and it has to stay with `#appView` at the same z-index) for a gain of about 2.8 s; and
the client-area-only rules, the obvious thing to defer, are 212 rules and 19 KB of the 461 KB, which is
about 3 KB on the wire. The sheet is not padded either: it is hand-written with indentation, and gzip
already removes nearly all of that.

**So the honest position.** The panel cannot open much before 9 seconds on a 400 kbps phone without
rebuilding how the page is assembled, which is not a four-hour job and must not be started as one. Today's
two changes took the right path instead: the first screen paints in under a second, and the button answers
the tap the instant it is given. Do not reopen the external stylesheet without a new reason; the figures
above are the reason not to.

**Nothing was shipped.** No code changed. The variant lived only in a scratch folder.

## 21 December 2026 - the first screen stopped racing its own scripts

**What.** The three `<link rel="preload" as="script">` tags in the head of index.html
(`vendor/supabase-2.119.0.min.js` 220 KB, `ftm-calc.js` 28 KB, `ftm-app.js` 475 KB) now carry
`fetchpriority="low"`. Nothing else changed: the same three files are still preloaded, still
in the head, still fetched once.

**Why.** They were added on 20 December so the blocking scripts at 72% of a 1.18 MB document
travel beside the HTML instead of waiting for it. That part worked, and the note recorded the
first paint as unchanged. It was not unchanged. A preload in the head is a high-priority
fetch, so on a narrow line those 723 KB race the document the visitor is waiting to see. On a
cheap phone the visitor met a blank screen for most of six seconds, and a visitor who sees
nothing is not a sign-up.

**How measured.** A throttled phone (390 px, 4x slower processor), two runs each, four
variants of the same head, first paint from `performance.getEntriesByType('paint')` and
`FTM.auth` from a 50 ms poll:

| head | paint, 400 kbps | paint, slow 4G | FTM.auth, slow 4G |
|---|---|---|---|
| default priority (20 Dec) | 5,756 ms | 1,452 ms | 8,731 ms |
| low priority (now) | 4,120 ms | 1,092 ms | 8,712 ms |
| no script preloads | 3,036 ms | 864 ms | 10,771 ms |
| supabase dropped, other two low | 3,940 ms | 1,020 ms | 10,213 ms |

Low priority is the only one of the four that is better than what we had on both counts: the
screen arrives 1.6 s sooner at 400 kbps and 0.36 s sooner on slow 4G, and the buttons are
wired at the same moment as before. Removing the preloads altogether buys another second of
paint and pays two seconds of dead buttons for it, which is a trade, not a win. Dropping only
the supabase preload is worse than both: it is first in document order, so without its preload
the other two queue behind it anyway.

`.github/tests/first-paint.js` now asserts the priority as part of the mechanism, with those
figures in the file, so nobody raises it back by tidying the tag.

**Live after the push**, same throttled phone, two runs: first paint 944 ms and 1,040 ms, with
FTM.auth at 10.8 s and 11.1 s. The live figures are far below the local ones because production
serves the page gzipped over HTTP/2 while the test server sends it raw over HTTP/1.1; the old
head cannot be measured live any more, so the before-and-after above stays the local pair.

**Still on the list.** The real fix underneath is the 1.18 MB document: `all-styles` is
461 KB of it and could be an external, cached stylesheet (about 90 KB on the wire, and nothing
to re-download on the second page). That needs `.github/tools/firstscreen.js` and
`.github/tests/first-paint.js` reworked and is a run of its own.

## 21 December 2026 - the red button answers the tap it was given

**What.** `.btn.is-busy` and its spinner now live in the head's first-screen sheet, not only
in the deferred one. Nothing was designed or restyled: the spinner already existed and the
head's early-tap guard already switched it on. It simply could not draw.

**Why.** Measured on the live site from a throttled phone at 400 kbps: a visitor who taps
"Create your account" at 3.2 s gets the sign-up panel at 9.6 s. For those 6.4 seconds the
button is unchanged - same red, same words, no spinner, still looking untapped - because the
rule that marks it busy was in the 461 KB sheet that had not arrived yet. The page was
painted and inviting at one second and then swallowed the first tap in silence. On a cheap
phone that is the whole funnel: a visitor who taps a button and sees nothing taps again, or
leaves, and they were the visitor who had already decided.

**How built.** `.github/tools/firstscreen.js` picks the critical rules by loading the page and
keeping what the first screen matches, so a rule for a state the page is not yet in can never
be picked - the button is only `is-busy` after a tap. The tool now has a short `ALWAYS` list
for exactly that case, with the reason in the file, and the sheet was rebuilt with it
(543 of 4,435 rules, 65,691 bytes).

**How measured.** Same throttled phone, local: tap at 3 s, and 400 ms later the label is
transparent, the spinner is 18 px and turning, and the button refuses a second tap.
`.github/tests/first-paint.js` asserts all three with the deferred sheet stripped out; with
the rule removed from the head, all three fail. Full CI green.

**What this does not fix.** The 6.4 seconds themselves. The panel waits for the document, and
the document is 1.18 MB because `all-styles` is 461 KB of it. (Later the same night that way out
was measured and it is a regression - see the entry above. Answering the tap instantly and then
opening is not the second best; for now it is the best there is.)

## 23 December 2026 — the What if invitation no longer takes a tap meant for a button
**What.** The invitation that comes forward for a member without a plan opened ten seconds after they entered the
client area, with no regard for what they were doing. Ten seconds is exactly when someone is still reading and
reaching, so the sheet could arrive under a finger already on its way down and swallow the tap. It now also holds
back while the member is active (any tap, scroll, wheel or key in the last three seconds) and retries four seconds
later instead of waiting out the full two minutes, so the invitation still arrives promptly once they are still.
**Why it matters for sales.** The buttons it could swallow are the ones that sell: "Take a plan" in Metrics, "Upgrade"
on the master bar, "Renew subscription". A member who taps and nothing happens, or who gets a sheet they did not ask
for, does not tap again.
**How it was found.** The 390 px tap-target test had been red on GitHub on 21 and 22 December and green locally,
because the run has to last past the ten seconds to meet the pop-up at all. That red was the owner's "Run failed"
emails.
**How measured.** .github/tests/tap-targets-app.js, .github/tests/free-first-screen.js, 209 of 209 CI tests green.

## 23 December 2026, later — the invitation watches a touch, not every scroll
**What.** The guard added earlier today listened for `scroll` at capture on the window, which makes the browser
deliver a scroll event to the window for every element that scrolls. A scroll always begins with a touch on a phone
or a wheel on a laptop, and both were already watched, so the scroll listener told us nothing the others had not.
**Why it matters for sales.** Metrics is the view with the least room left in the speed budget, and it is the view
that carries "Take a plan". Anything that makes it slower is paid for in sign-ups on a cheap phone.
**How measured.** .github/tests/view-speed.js: idle 51 ms of 150, Metrics 664 ms of 700. 209 of 209 CI tests green,
live and confirmed on www.ftmwealthnation.com.
**Also today.** The Facebook reel that failed this morning on "could not generate thumbnail" was rebuilt without a
thumbnail for the 18:12 slot and published cleanly on all five networks, with no double post.

## 23 December 2026, evening — Christmas Eve built as three stories, not three slides

**What.** Tomorrow is scheduled in full: 09:30 a family at the table on the evening the market finishes
early, with 2021 at +191.22% as the proof at the end; 18:12 what people do after their worst month against
a machine that changed nothing, +51.6% in March 2022; 20:30 a TikTok clip arguing the calm profile is not
the weak one, Conservative at 66 of 83 months in profit. Five stories through the day, the Community feed,
Telegram and the LinkedIn poll.

**Why it matters for sales.** Christmas Eve is the one day of the year when the pitch writes itself: nobody
wants to be at a screen, and that is the whole argument for an automatic system. The three figures are
different facts with different angles, so a person who sees all three gets three reasons rather than one
repeated. Not one of them is a figure on a navy slide as the opening frame.

**How measured.** Sign-ups by source (ig/fb/tt/yt/li/tg) on 24 and 25 December, against the 23rd.

## 23 December 2026, night — the home page was calling three foreign price APIs every five seconds, for nothing

**What was wrong.** An inline script at the foot of index.html polled api.gold-api.com, then Coinbase, then
Binance, every five seconds for as long as the tab was open, and wrote the answer into `#gtBid` and `#gtAsk`.
Those two elements do not exist anywhere on the site and have not for a long time, so every answer was thrown
away. Measured on a phone profile: 12 requests in 16 seconds, which is 720 round trips an hour on a visitor's
mobile data, plus three DNS lookups and three TLS handshakes to foreign hosts competing with the page's own
images during the first load.

**What was built.** The block is gone. The page now reaches nobody but its own origin while a visitor reads
it. Nothing on the screen changed: the screenshots before and after are the same, and no element lost a value,
because no element was being given one.

**The guard.** `.github/tests/idle-requests.js` (new, in CI) opens the home page on an iPhone profile, waits
three seconds for the load to settle, then watches for twelve. It fails if the page reaches any origin that is
not ours, if any single address is asked for more than twice, or if a script keeps writing into an element the
page does not have. Checked both ways: it passes on the fixed page and fails on the old one, naming all three
hosts.

**Why it matters for sales.** The owner's traffic is cold traffic on cheap phones in Nigeria, India and
Indonesia, where data costs money and a slow first load is the cheapest reason in the world to leave. Three
foreign connections at the moment of first paint is exactly the wrong thing to spend a visitor's first second
on.

**How measured.** Bounce on the home page from social sources, and sign-ups per visit from ig/tt.

**Next run.** `/vendor/supabase-2.119.0.min.js` is 58 KB compressed and loads on every first visit, before the
visitor has tapped anything. A stranger does not need the sign-in library until they open the panel. The safe
shape: load it at once when a stored session exists or the URL carries an auth parameter (a returning member
changes nothing), and otherwise inject it on the first tap, with `FTM.auth.configure` running when it lands.
Not done tonight on purpose: it touches the login path, and a broken login overnight costs far more than 58 KB
saves. It wants a session of its own, with the auth tests run before and after.

## 24 December 2026, evening - the periods you filter by, in your own language

**What.** The trust engine's drop-downs translated. Of the 121 on the page only one set ever needed it:
the 35 period selects, whose first four options read "All time", "Last 12 months", "Last 3 years",
"Last 5 years". The 42 account-size selects are figures ($1M ... $500), the years are years, and the
language picker lists each language in its own words - none of those should ever change.

**Why it was English.** `legal-i18n.js` carried SELECT and OPTION in its SKIP list, so the whole of
every drop-down was invisible to the engine. That was the right guard while nothing in it could be
translated safely; it is the wrong one now. Removing the two names lets option text go through the
same dictionary as the rest of the page, which also brought the three risk profiles into line with the
home page: a French visitor already read "Prudent / Equilibre / Croissance" there and
"Conservative / Balanced / Growth" here. Figures and years pass through untouched because they are not
dictionary keys, and no `{}` pattern matches them (checked: 143 pattern keys, none matches any option).

**Translations.** "All time" was already in the site dictionary in all 49 languages, so only three
strings were missing: 147 new translations in `i18n/perf/<code>.json`, registered in
`source_strings_perf.json`. Checker: 0 strings missing.

**The language picker.** The engine now marks it `data-no-i18n`. It is safe today only because no
language name is a dictionary key - remove the attribute and nothing changes yet. It is there so the
picker stays safe the day someone adds "English" to a dictionary, which is now a live risk.

**Checked.** fr, ja, ar, tr at 390 px: periods translated, sizes and years untouched, picker untouched,
no script errors. Changing a period in French still recalculates the block it belongs to and the list
stays French. The table is 914 px wide in English and 962 px in French inside the same 326 px scroll
box, so the longer labels change no layout. Six checks added to
`.github/tests/perf-stays-translated.js`; put SELECT and OPTION back and two of them break.

**How measured.** Sign-ups from non-English visitors (staff console sources), and time spent on
performance.html in a non-English language - a visitor who cannot read the filter does not use it.

Next run: the figure-block labels further down the page (about 24 of them - Weeks tested, Average
winning week, Biggest win, Streaks), then the SVG chart labels, which `skipEl` skips on purpose; decide
whether a chart axis should be translated at all before touching it.

## 24 December 2026, midday - the trust engine's headlines were English in all 49 languages

The morning's fix made the page hold its language through a filter. That showed what was underneath:
every heading on the page is written by script with a figure inside it, so no fixed dictionary key
could ever match it. "All 7 years were profitable" and "62 of 83 months were profitable" stood in
English, in the largest type FTM uses, over tables whose own headers were half translated.

Fixed by giving `legal-i18n.js` the `{}` template matching the client-area engine has always had,
then writing the 10 templates that cover all 42 headings and the 11 missing table headers into all 49
languages. Twenty-one of those languages had to be reworded so the count comes before the total,
because the engine fills slots in order.

The 21 keys live in i18n/perf/<code>.json, the trust engine's own dictionary, and are registered in
i18n/_tools/source_strings_perf.json. Putting them in the site dictionary instead made perf-i18n fail:
that test requires every registered source string to be in the perf file, which is the right place for
a string that exists only on this page.

Test: .github/tests/perf-templates.js, 173 checks, in CI.

Next run: the figure-block labels further down the page (about 24 of them), the 121 period drop-downs
(SELECT and OPTION are in the engine's skip list), and whether the SVG chart labels should be
translated at all.

## 25 December 2026, night - the trust engine hands over the trades themselves

**What a first-time visitor actually meets.** I measured the page as a cold visitor on a cheap phone before
choosing anything, because the loop is judged on sign-ups, not on tidiness. Two things I expected to be
problems were not. Speed: the headline, the photo, "Create your account" and the Trustpilot band are all on
screen at 800 ms over a 400 kbit/s connection with a 4x slower processor. (An earlier reading of eight seconds
was my own test serving 1,200 KB uncompressed; the live site sends 285 KB brotli. The first-screen split is
doing its job.) Breakage: the six 404s in the console are Vercel routes that a static local server does not
have. So neither speed nor a defect is costing us sign-ups on that page.

**What I changed, and why that one.** The weakness that is left on the trust engine is not how it looks but
what it can prove. Every figure on it is FTM's own drawing of FTM's own data. A visitor who wants to check
+132,410% has nothing to check it with; they can only decide whether to believe the pictures. Section 5 now
carries **Download every trade**: a spreadsheet of every closed trade of the seven years, for the account
size and risk profile that section is set to - 8,572 rows for the Portfolio at $10,000.

The value is not the download count. It is that the page says it at all. Nobody publishes the trades behind
a figure they invented, and a sceptic who was going to leave at "that cannot be real" now has somewhere to go
that is not away. This is the single thing on the page a competitor cannot copy by writing better words.

**It reconciles to the dollar.** The file's Result column sums to $13,240,959 on a $10,000 account, which is
the published +132,410% exactly. That is asserted in the test, so if a data file and the headline ever stop
agreeing, CI says so before a visitor does.

Built within remit: no price, no plan, no legal text, no new claim - every one of those trades was already
published on the page. Seven markets, all five account sizes, all three risk profiles. The separator and the
decimal mark follow the reader's language (a comma language gets semicolons, or every price lands in the
wrong column), the headings are translated into all 49, and the button is a 48 px tap target at 360 px.

How it will be measured: sign-ups from the trust engine, against the fortnight before. Not downloads.

Test: `.github/tests/perf-download.js` (26 assertions). Detail in HANDOFF.md 00B5.

## 26 December 2026, night - a loss shown as a gain, in four languages

Health was green (home 0.66 s, performance.html 0.45 s, every workflow run passing), so I went looking
rather than fixing. I checked the three doubts this job names - who are you, where is my money, can I
stop - and the page answers all three already ("Your money stays with your broker. FTM only places the
trades.", "Pause or stop any time", "Follow The Market Ltd. Registered and trading since 2021"). So I
looked at the audience we translate into 50 languages for and almost never actually look at.

**The trust engine was broken for every reader of Arabic, Hebrew, Farsi and Urdu.** Not cosmetically.

Seven chart labels per language hung outside their charts, including the growth curve's end figure, and
the y-axis ticks were aligned to the wrong edge. The cause is that a chart's labels are positioned with
`text-anchor="end"` in left-to-right pixel coordinates, and the SVG was inheriting the page's
right-to-left direction, which reverses what "end" means.

Then the real one. Fixing the direction exposed that the bidirectional algorithm treats a leading
minus sign as a neutral character, so in a right-to-left sentence it drifts away from its digits. The
distribution axis bucket `-8 to -6` was being shown to an Arabic reader as `8 إلى 6` with the minus
signs adrift - **a loss bucket displayed as a gain, on the page we ask people to trust.** Eight labels
per language, in four languages. I measured it with `Range.getClientRects()`, which returns one
rectangle per visual piece: `+5.77%` came back in three.

The fix is one line, in the one place a figure is already prepared for a translated sentence: `grp()`
in legal-i18n.js now wraps a figure in a bidi isolate, so its sign, digits and per-cent sign stay
together whichever way the words run.

While I was there I checked yesterday's new download in Arabic and found it would not have added up:
Intl puts an invisible mark before every negative number, 8,874 of them in one file, and a spreadsheet
reads such a cell as text. The CSV now strips them, and the Arabic file reconciles to the same
+132,410%.

Why this is worth a run: we spend real effort translating every word into 50 languages to reach exactly
these markets, and a visitor there was meeting charts with labels falling off them and a minus sign in
the wrong place. No wording would have fixed that, and no English test would ever have caught it.

How it will be measured: sign-ups from Arabic, Hebrew, Farsi and Urdu visitors, against the fortnight
before. Test: `.github/tests/perf-download.js`, now 35 assertions. Detail in HANDOFF.md 00B6.

## 26 December 2026, early - our own search button was eating taps on Create your account

Health was green, so I measured the page as a first-time visitor on a cheap Android instead of reading
code. Most of what I checked came back good, and that is worth recording so no later run redoes it:

- First paint **848 ms** at 400 kbit with a 6x CPU throttle. The first-screen stylesheet split works.
- Tap the red button at **1.2 s** and the email box is usable **197 ms later**, on that same slow phone -
  the sign-up panel and its opener sit at 8% of the document, before the hero. Excellent, leave it alone.
- The hero rotator already defers slides 2-5 past `load` and respects data-saver.
- The sign-up panel asks for one field, and leads with the figure and "Your money stays with your broker."
- "Where is my money", "can I stop", "who are you" are all answered on the page.

Then I walked the page on a 360x640 phone and found this: **the floating search circle was sitting on the
left fifth of the hero's "Create your account" button.** `elementFromPoint` at the button's left edge
returned the search circle, so a thumb there opened search instead of opening an account - on the one
button the business depends on, on the first screen. Measured over the whole page it sat on a control at
**23 of 54 scroll positions** on that phone, 5 of 46 at 360x740, 3 of 41 at 390x844.

The cause is plain once seen: the page reserves a lane on the right for the support circle (`.m-cta` keeps
88 px clear of it) and never reserved one on the left, where the search and back-to-top circles were added
a month later. `touch-targets.js` missed it because it tests each target's centre, and the centre was
always clean - only the left end was being eaten.

Fixed in shared code as one rule: a floating convenience never takes a tap meant for a control the page is
offering. On a phone the circle waits until the visitor is past the hero (the fixed top bar carries search
the whole time, so nothing is lost); it rides above the sticky red button when that is up; and wherever it
would still land on a control it steps aside until clear. Now 0 stolen taps at 360x640, 360x740, 390x844,
414x896 and on a laptop, with the circle still painted at 95%+ of scroll positions.

Why it is worth a run: every visitor from a social link lands on that screen, on a phone, and a dead left
end on the one red button is the cheapest possible way to lose them. How it will be measured: sign-ups
from phone sources (ig/fb/tt) against the fortnight before. Test: `.github/tests/float-clear.js`.
Detail in HANDOFF.md 00B7.

## 26 December 2026, morning - the test was wrong, not the site

What: last night's check demanded that no floating circle ever overlap any button. CI failed on it, and
the fix I reached for first (make every circle dodge, every frame) was worse: 523 ms of blocking work
while scrolling, and the circles became untappable. Reverted. The site keeps exactly last night's change;
the check now asks what actually matters - a call to action must be whole on the first screen, and
everywhere else must keep its middle and three quarters of its width.

Why: a rule that can only be satisfied by deleting our own search, support and sound buttons is not a
rule worth keeping, and shipping it cost a red build and an hour.

How measured: the check parks every call to action where the circles live rather than scrolling past in
steps, so it answers the same on any machine - that is what reproduced the GitHub failure here. Verified
both ways: red on the code from before last night (the hero button taken at its middle), green now.
Scroll cost back to 0 ms.

## 26 December 2026, morning - "$13.3M from $10k" with no date on it

What: every result figure on the join screens now says over what period it was made. Eight figures had
none at all, including the first one a stranger meets on the Auto Trading card.

Why: this is the "does anything look fake?" question. An unqualified $13.3M either promises something
FTM never promised or reads as invented, and a sceptic leaves rather than argue. FTM already labels the
same figure correctly on the sign-up panel, so the entry screen was simply behind its own standard.
Nothing about the claims changed - only what they say about themselves.

How measured: each label was measured in the page's own font against the real 167 px card before being
written (the first attempt at the money line needed 175 px and was shortened). Nothing wraps in English,
German, French or Arabic at 360 px or 390 px. Guard: .github/tests/figure-period.js, which finds all
eight on the old markup.

## 26 December 2026, afternoon - the run that went to the daily review, and one open finding

The 12:49 sales firing and the daily review landed in the same minute. The review's build (Know Your
Customer never answers with a blank refusal, see docs/benchmark.md) was already committed and under test,
so this firing added no second build: editing the tree while run-ci.sh is running is how a green suite
turns into a false pass. The next firing should start fresh rather than repeat either item.

### CLOSED the same day, below. Open finding as first written: the client area sits on its own speed limit

Not fixed today, and recorded so it is not mistaken for noise next time. `.github/tests/view-speed.js`
allows 150 ms of blocking work while scrolling the dashboard. On an idle container the same unchanged
tree measured 123, 116 and 212 ms over three runs, and under the full suite 469 ms. The pre-change
baseline measured WORSE than the change that was being tested (246 ms against 183 ms), which is how we
know the variance is the machine and not the diff.

Two things follow, and neither is "raise the limit":
- A real visitor on a cheap phone runs about 6x slower than this container. 120 ms of blocking work per
  scroll here is most of a second of jank there, so the figure is close to the limit for a reason.
- The limit cannot be judged from one run. The test should report the spread it measured, the way
  perf-download now separates its two waits, so a loaded machine is told apart from a slow page.

The root-cause work is a scroll-path profile of the dashboard: what runs on scroll, and why. That is a
build of its own and belongs to a run that can finish it.

## 26 December 2026, afternoon - found and fixed: a scroll was laying the page out sixty times a second

The finding above said the scroll path needed a profile. It got one, and the cause was not subtle.

The floating search circle hides itself when it sits on a control the page is offering (that guard
exists because the circle once covered the left end of Create your account on a 360 px phone). It
answers "is a control under me" with a 3x3 grid of `document.elementsFromPoint`, nine hit tests, each
of which forces the browser to lay the whole page out. That ran inside `spy()`, on EVERY animation
frame of every scroll, on the home page and in the client area.

Profiled on a 4x slower processor, two scrolls: 1801 ms of blocking work, of which elementsFromPoint
432 ms, getBoundingClientRect 384 ms, querySelectorAll 151 ms - all of it under `spy`.

The fix is a question of when, not what. Whether a control sits under the circle only matters when a
finger is about to land, and a finger lands when the page is still. So the cheap half (is the circle
out yet) still runs every frame; the hit test runs four times a second at most, plus once more as soon
as the page settles - which is the state a visitor actually touches. Every resting position is decided
exactly as before.

One thing that had to be got right: the circle is only hidden by a media query at 820 px and below, so
on a LAPTOP it is visible at every scroll position and this class is the only thing keeping it off a
control. Skipping the test while the circle "is not out yet" would have been correct on a phone and
wrong on a laptop. It is not skipped; it is throttled.

Measured after, same profile, same machine:
- blocking work over two scrolls 1801 ms -> 710 ms, and the main thread's idle time 478 ms -> 807 ms;
- `.github/tests/view-speed.js` scrolling: 123, 116 and 212 ms before (and 469 under the full suite)
  against a 150 ms limit, now 50, 0 and 0 ms. The test had been sitting on its limit, which is why a
  loaded machine tipped it over this morning;
- `float-clear.js`, `search-anywhere.js` and `site-search.js` unchanged and green.

Guarded by `.github/tests/scroll-hittest.js`, which counts the hit tests a real scroll costs on a phone
and a laptop and checks the resting state is the true one. Against the old code it reports 156 and 198
hit tests; against the fix, 15 and 27.

### Still open on the scroll path

The profile also named `heroH` and `onScroll` (ftm-app.js) and `upd` (index.html), together about
120 ms, which re-measure the hero on every frame. Smaller, same shape, and a separate change.


### 26 December 2026, evening run - Download every trade answered an early tap with a false error

**What.** On the trust engine, "Download every trade" is live from the moment it is painted, but the months it
builds the spreadsheet from arrive later, in their own script. A visitor who tapped inside that window was told
"Something went wrong. Please try again." when nothing had gone wrong. A tap now waits for its data and then
hands over the file.

**Why it matters for sales.** The trust engine is the page that answers "are these numbers real?", and the
download is the strongest answer we have: here are the trades, check them yourself. A sceptic who taps the
proof button and is told something went wrong does not try again; they leave. The window is widest on a slow
phone and a slow network, which is most of the people we are trying to win.

**How it was found.** CI went red with a bare 300 s timeout in perf-download.js, and it reproduced locally about
one run in four. Bisection cleared both of the day's changes, and the download passed ten times in isolation,
so it was neither slowness nor a regression. Instrumenting the page inside the real test flow caught it: at the
moment of failure not one trade file had been requested and the button carried the error text. Raising the
test's limit from 120 s to 300 s that morning had treated the symptom.

**Also fixed in the same path.** A month file is fetched with a timeout and up to three tries, and a month that
cannot be read now fails the whole download instead of quietly producing a file missing a month on a page that
promises every trade. The object URL is revoked after 60 s rather than 4 s, so a download slow to start on a
loaded phone is not killed. The one shared flag that made a second market's button do nothing at all, without a
word, is gone.

**How it is measured.** Downloads started from the trust engine, and the share of sessions that reach the
download at all. The guard is the last block of .github/tests/perf-download.js: it holds the months script back
by 6 s, taps the button inside that window and requires the spreadsheet. Verified both ways - the old behaviour
reports NO FILE, the fix DELIVERED.

## 26 December 2026, evening - two faults that cost us silently

**The Telegram week depended on one cron that did not fire.** The 17:07 UTC results run never started; the
week's result reached the channel only because it was posted by hand, 50 minutes late. The script already
treated a late run as normal for the planned videos (up to ten hours late, guarded by the sent list) but the
results half read "now" and had a single caller. Had that run started after midnight Berlin it would have been
worse: the Saturday branch would not have matched and the day would have been marked done. The hourly run now
recovers an owed result between 18:05 Berlin and midnight - late is acceptable, stale under a new day is not.
Why it matters for sales: the Saturday result is the one post a week that shows real figures, and it is where
"Every trade is on our website" is proved rather than claimed. It had no test at all before; it has eleven
now (.github/tests/telegram-catchup.js). Measured by: the week post appearing without anyone watching.

**A test that contradicted itself turned main red.** tap-targets-app.js named controls by their position in a
live NodeList and looked each position up twice; the client area renders more of itself as it scrolls, so the
two looks could land on different elements. Red CI is not cosmetic here - it mails the owner "Run failed" and
it stops the next change from shipping. Fixed by holding the element instead of counting to it, proved both
ways on the real page. Measured by: buttons staying green across pushes that do not touch the client area.

## 29 December 2026, morning - every visit asked FTM twice which coins it takes

Measured the site the way a visitor in Lagos meets it: a cheap phone, CPU throttled four times, 400
kbps with 300 ms of latency. The results are good and worth recording so no later run re-measures them:

- Live, with compression: first paint 1.2 s, whole page 14.3 s, 353 KB of resources beyond the HTML.
  A 1.2 s first paint on slow 3G is better than most finance sites manage. The split stylesheet is
  earning its keep.
- With the API refused outright, the page is identical: hero, buttons, no NaN, no script error, no
  empty box. One rolling figure shows "-", which is the honest answer. FTM survives its own outage.

**What the measurement turned up.** `/api/v1/usdt?coins=1` was fetched TWICE on every single visit.
The plan pop-up asked which coins FTM can take so it could show or hide its USDT and Bitcoin buttons,
and the investment pop-up asked the same question for its own two buttons, each with its own fetch
written out in full. Two requests, one answer, every visitor, every time.

The waste is the smaller half of it. The real fault is that two separate answers can disagree: if one
fetch failed and the other succeeded, FTM would offer Bitcoin in one pop-up and not in the other, on
the same screen, in the same second. That is the kind of thing a person notices and does not ask about
- they just leave.

**Done.** One `FTM.coins()` asks once, remembers the answer and hands the same one to both pop-ups.
Verified in a browser: one call instead of two; with only USDT switched on, Bitcoin is hidden in BOTH
pop-ups; with the coin list failing, both are left exactly as before. The guard lives in the usdt test,
which now fails if the page asks more than once or if a pop-up stops reading the shared answer - proved
by putting a second fetch back and watching it break.

No line in changes.json: a customer cannot see this, except on the failure day it prevents.

**How it is measured.** By that endpoint's invocations halving, and by the two pop-ups never being able
to disagree again.

## 29 December 2026, early - the screen where the money is decided was only ever tested in English

This run walked the whole funnel as a first-time visitor on a 360 and a 390 px phone instead of
reading code, and the honest headline is that it is in good shape. Worth recording what was measured,
so no later run repeats it:

- The home page is 285 KB on the wire (brotli) and answers in 0.43 s. Media is 166 KB over four files,
  WebP, with phone-sized hero variants. Speed is not what is costing us sign-ups.
- "Create your account" opens a panel that says what FTM MACHINE does, that the money stays with your
  own broker, and that no card is needed - the three things a stranger needs at that moment.
- "Activate FTM MACHINE" opens the plan chooser in one tap: the price, "About 42 EUR a month", three
  reassurances (money in your own broker account, pause or stop any time, FTM takes 0% of your profit),
  Continue to a real Stripe link, and USDT and Bitcoin underneath. The path to pay is one tap long.
- The pop-up is clean in all ten languages checked at 360 px, right-to-left Arabic included.

**What was missing.** Not a defect in the page - a hole in what we guard. `fits-every-language.js`
walks the home page in ten languages at 360 and 390 px, and it is the test that caught fifteen broken
languages on 15 December. But it only ever read the page as a visitor finds it. It never opened the
plan pop-up. So the one surface every paying customer has to get through was tested in English alone,
and a price or a Continue button half out of its sheet in Greek or Arabic would have reached
production with every check green.

**Done.** The same loop now opens the plan pop-up in each language and checks four things: that it
opens at all, that nothing inside it sits outside its sheet, that it does not push the page sideways,
and that the price, Continue, USDT and Bitcoin are each whole inside it. Proved by widening the USDT
button on purpose and watching it fail in every language, naming the translated label. The test grew
from 46 to 58 seconds against CI's 600-second limit.

Two things found on the way, neither worth a change tonight: the page carries a second, hidden plan
sheet (`#ppModal.pk-sheet`) that nothing opens - the live one is `#planPick .pp-box` - and the first
screen never says what FTM does, which is proposal 9 above.

**How it is measured.** By whether a layout break on the money screen can ever again reach production
in a language nobody reads here.

## 29 December 2026, afternoon - the price a Nigerian sees at the payment screen read "About 873000"

**What was wrong.** Two things on the one screen where the money is decided.

First, the number was not money. The plan pop-up writes the price in the visitor's own currency, and it
read "About 873000 · charged in euros": no naira mark, no thousands separators. The cause is a name
collision of the kind we have hit before. Line 5503 of index.html declares `var money = function(x)` - a
plain digit-grouping helper - and twenty lines later, in the SAME script block, sits
`function money(n, c)`, the currency formatter. JavaScript hoists the declaration, then the `var`
assignment overwrites it, so the currency formatter could never run. It was dead code, and every visitor
outside the euro zone saw a naked run of digits at the moment they decide to pay. Renamed to `ccyMoney`,
which nothing can overwrite: it now reads "About ₦873,000 · charged in euros".

**Second, the page asked for the exchange rates four times.** Four places in index.html each fetched
`/api/v1/fx` and kept their own copy: the plan pop-up, the currency switch, the income figures and the
shares page. So one visitor could hold four answers to one question, and if one call failed while
another succeeded the page disagreed with itself about the rate. Worse, the plan pop-up asked for the
rates AGAIN at the moment of payment, chained after its own geo call - two round trips, about three
seconds on the connection a cheap phone gets, before a Nigerian saw their price. They now share one
memoised `FTM.rates()`, exactly as the coin list was shared this morning. Measured on the home page:
two fx requests before, one after.

**Third, a bad moment no longer lasts the whole visit.** If the rate read failed, `sniff()` had already
set `asked = true` and never tried again, so the local price stayed missing however many times the
visitor opened the plan screen. It retries on the next open now. Proved with a route that fails the
first call and succeeds the second: before, the line stayed empty; after, it appears.

**Measured.** Phone (390 px) and laptop (1280 px) screenshots of the payment screen, Nigeria geo: the
gold line reads "About ₦873,000 · charged in euros", nothing out of its box, no script error.
Guarded by .github/tests/local-price.js, which now demands the currency mark and the commas instead of
tolerating a bare number, and asserts one fx fetch, four readers of the shared answer, and that the
local price is written by the formatter nothing can overwrite. Restoring the old call made three checks
fail; restoring the fix made them pass.

**Open question for the next run.** The same `var money = ...` shadowing pattern may exist elsewhere:
index.html carries three functions called `money` in different scopes. Worth one careful sweep for a
declared function that a `var` of the same name overwrites in the same block.

**Specified, not built: the log in library should not be downloaded by people who never log in.**
`/vendor/supabase-2.119.0.min.js` is 57 KB and every visitor fetches it, though only members use it;
it finished at 6.6 s on a 400 kbps link. The site already does exactly this for the staff console
("a visitor who is not staff never downloads the staff console", head-speed.js). The reason it was not
done today: `FTM.auth.ready()` currently means "the client exists", and several places read it to
decide live-versus-sample data, so deferring the library changes what a logged-out visitor is shown
unless every one of those is handled. The safe shape: load it eagerly when a Supabase session token is
already in localStorage (members behave exactly as today), lazily otherwise, with every async auth
method wrapped so no call site can be missed, and head-speed.js updated to the new contract. It needs a
run where the whole login path can be exercised, which is worth doing properly.

## 29 December 2026 - FTM was promising every new member a daily email it stopped sending in December

Last night's entry said the next run should stop re-walking the page and look at what happens AFTER a
sign-up. It did, and the first thing it found is the worst wording defect of the week.

**What a new member was told.** The day-0 welcome email, sent to every person who signs up, said:
"Every evening at 11 p.m. (Berlin time) we post the day's result: good days and bad days." The day-5
email was titled "Every day, shown. Even the red ones." and said "FTM shows you every day" and that
every trade's "size" is posted. And Ask here, the support assistant, told customers in three separate
places that they would receive their own account's result "every evening at 23:00" with "a weekly
summary every Friday at 23:00".

**Why every line of that is wrong.**
- The 23:00 result post ended on 22 November 2026, and the owner's standing order of 9 December ended
  the daily result outright: one post a week, Saturday at 18:00.
- His standing order of 10 December ended the daily result EMAIL: members are emailed the week
  (Saturday 18:00 to Saturday 18:00) and the month, and nothing else.
- "good days and bad days" and "the red ones" are the exact phrases he banned on 21 November: it is
  "profit days" and "loss days".
- "FTM shows you every day" is the claim he forbade on 27 November, because the live alerts
  deliberately do not carry every loss day. The approved line is "Every trade is on our website".
- Lot sizes are never in a result email (24 November), so promising each trade's size was wrong twice.

So a person who signed up in December was told to expect an email at 11 p.m. that was never going to
arrive, in words the company had already stopped using, and when they asked Ask here about it they were
told the same thing again. That is the opposite of how a financial company earns trust, and it lands on
exactly the people the sales loop exists to convert.

**Fixed.** The welcome email now says the week comes on Saturday evening and the statement on the first
of the month. The day-5 email is now "Every trade is on our website" and points at the seven-year
record on the trust engine. Ask here's three answers now describe the Saturday week, the monthly
statement, "there is no daily result email to anyone", and that members without an account of their own
are still written to every week. The sample Community message that said "two red days" now says loss
days. The emails are translated automatically from a hash of the English, so all 49 languages follow
with no separate translation step.

**Why it was possible, and the guard.** `.github/tests/words.js` is the wording guard, and it only ever
read the four public pages and the three front-end scripts. It had never looked at `api/`, which is
where everything FTM SENDS a member is written. It reads journeyMail.js, chat.js, ftm-app.js and
ftm-dash.js now, for seven patterns: the banned day words, the "every day shown" claim, a daily 11 p.m.
or 23:00 promise, and a Friday week. Proved by restoring the old welcome email and watching it name
both breaches.

**How it is measured.** By what the day-0 and day-5 emails say matching what FTM actually sends, which
the guard now holds. Not by sign-ups.

## 28 December 2026, night - the sales checklist is now fully examined. Here is the evidence for each item.

Five runs went out today. Two found real defects and fixed them; three found nothing, and one of those
three was my own measurement error. That pattern says the step-3 checklist has been walked to its end,
so this entry records what is known about every item on it, with evidence, so no future run spends a
slot re-discovering it.

| The question the job asks | Answer, with how it was measured |
|---|---|
| Does the page load fast? | 285 KB over the wire (brotli) + 147 KB of script. First paint 4.2 s on an emulated 400 Kbps connection with a 4x slower phone, 1.1 s on Fast 3G. The two-stylesheet design is doing its job. |
| Is it instantly clear what FTM MACHINE does? | Hero, then the trust band, then the proof. Checked on a 390 px phone across six languages. |
| Why trust it? | The trust engine with every trade public, the review band, "Follow The Market Ltd" with the company number in the structured data, "Registered and trading since 2021". |
| Is the price clear? | Not on the home page - prices live only in the plan picker. That is the owner's call, open as proposals 2 and 3. |
| Is the path to pay short? | Trust engine dock to #pricing lands at 6,035 px with the plans, 499 EUR, "About 42 EUR a month", "Pay by card, USDT or Bitcoin" and "Activate FTM MACHINE" all on screen. |
| Where is my money? | FAQ answers it: in your own broker account, FTM never has withdrawal access. |
| Can I stop? | FAQ answers it, and correctly: you may stop trading from the dashboard at any time, with no implied refund, which matches the non-refundable terms. The wording was already careful. |
| Who are you? | Answered, as above. |
| Anything broken, slow, cheap or fake? | Nothing found in five runs. The two defects fixed today were both invisible to a sighted visitor on a fast phone: a sample member described as a trader, and three h1 elements. |

**What this means for the next run.** Do NOT re-walk the list above; start from what it does not cover.
The page converts a visitor into a sign-up. Nothing in the job's checklist looks at what happens AFTER
that - whether a member who signed up and has not paid is ever drawn to pay. That is where the owner's
own goal lives ("at least 10 new accounts a day, judge by sign-ups"), and it is the next layer. The
floor already exists (the What if pop-up and the weekly reach email), so the question is whether the
floor works, which is measurable from the records rather than guessable from the page.

**Nothing was built this run.** The checklist is clean and inventing a change would repeat this
morning's mistake.

## 28 December 2026, evening - the trust engine funnel is sound. Nothing built, and that is the finding.

**The lead.** The trust engine is the page every post points at ("Every trade is on our website") and
the page Google lands people on in 49 languages. No run had ever checked what a visitor convinced by
the proof can actually DO there. It is 20.3 phone screens tall.

**What I thought I found, and why it was wrong.** Two probes said there was no call to action between
3,793 px and 15,919 px - over 14 screens of proof with nothing to tap. Both were my own measurement
error. The first recorded each element's `top + scrollY` after scrolling to the end, which for a
POSITION:FIXED element gives a coordinate near the bottom of the document - so the dock appeared in my
data as a footer link at "17,182 px". The second listed what was on screen but printed only the first
seven items, and the dock's link fell outside the cut. Lesson, the same one as this morning: a fixed
element has no document position, and a truncated debug print is not evidence.

**What is actually true.** The page already carries a follow-along dock - "Let FTM MACHINE trade for
you / Take a plan" - and it is up and on screen continuously from 3,000 px to 16,000 px, hiding only at
the very bottom where the real calls to action sit. Tapping it lands on the subscription section at
6,035 px with the plans, the prices (499 EUR, "About 42 EUR a month", "13 months for the price of 12"),
"Pay by card, USDT or Bitcoin" and "Activate FTM MACHINE" all on screen. The funnel works.

**Also verified, and worth keeping.** The dock's wording is not in the trust engine's own dictionary -
only "Let FTM MACHINE trade for you" is; "Take a plan" lives in the site dictionary. That is the shared
dictionary design working as intended, and it resolves: read in the browser, the dock says "Souscrire
une formule" in French, "Contrata un plan" in Spanish, "Plan buchen" in German and the correct Arabic,
and fits the phone in all four including right-to-left. A string already translated for the home page
genuinely does not need translating twice.

**Nothing was built.** Two leads examined, both closed clean. After this morning's wrong diagnosis the
right answer to a clean page is to say so, not to find something to change.

**One thing for the owner, written up as proposal 8.** The dock only arrives at about 2,300 px, so the
trust engine's FIRST screen offers no way in - and that is the screen Google delivers people to. The
home page has "Create your account" on screen at 0 px. Changing the trust engine hero is his design
call, so it is a proposal, not a change.

## 28 December 2026, afternoon - a blind visitor was told the home page was called "Payment received"

**What I checked first, and closed.** The trigger's own list has two items no run had measured.
*Slow network:* index.html is 1.2 MB on disk but 285 KB over the wire (brotli), plus 147 KB of script.
On an emulated 400 Kbps connection with a 4x slower phone, first paint is 4.2 s; on Fast 3G, 1.1 s.
That is the two-stylesheet design working as intended - a visitor sees the first screen long before the
rest arrives. Nothing to fix. *"Who are you":* answered already - Follow The Market Ltd, the company
number in the page's structured data, and "Registered and trading since 2021" on the page itself.

**What I found.** index.html had THREE `<h1>` elements: the hero, the FAQ dialog ("Frequently asked
questions") and the payment dialog ("Payment received"). An `<h1>` is not decoration - it is the
element that tells assistive software what this page IS. So a blind visitor opening the FTM home page
was told it had three titles, one of them "Payment received", on a page where nobody had paid
anything.

**The fix, and why it is this one and not the obvious one.** The obvious fix is to make them `<h2>`.
I measured first: neither has a class, and their sizes (28px and 32px on a phone, 40px and 50px on a
laptop) come from contextual CSS that selects them by tag. Changing the tag would have shrunk both and
forced a stylesheet change and a first-screen rebuild - a visible risk for an invisible gain. Instead
both keep the tag and carry `aria-level="2"`, which is what assistive technology actually reads.
Verified on phone and laptop: identical sizes, identical weight, no script errors, and a screen reader
now hears exactly one top-level heading, "Invest Today, Secure Tomorrow".

**The guard.** `.github/tests/unique-ids.js` now checks all four public pages have exactly one
top-level heading. Proved by reverting one attribute and watching it fail.

**How it is measured.** Not by sign-ups. By the page saying what it is to a visitor who cannot see it.

## 28 December 2026, afternoon - I WAS WRONG about the idle dashboard. There is no lag.

This replaces the "OPEN LEAD" entry that stood here. I am leaving the correction in full rather than
deleting it quietly, because the wrong version was written as the next run's first candidate and
somebody would have spent a day chasing it.

**What I claimed this morning.** That `view-speed` showed 1013 ms of blocking work on an idle
dashboard against a 150 ms budget, that the same numbers appeared on the previous commit so it was
pre-existing, and that it was the "mobile lag" the owner reported.

**What is actually true.** The client area does NOTHING measurable while idle:

- On GitHub's runner, the same commit: **idle 15 s = 0 ms. Scrolling = 0 ms.** Opening metrics 449
  against a 700 budget. Read from the job log of the green run on a18c494e.
- On this container once it was genuinely quiet: 0 ms on one run, 153 ms on the next.
- The 934-1013 ms readings were taken while the container's 15-minute load average was 3.45-3.84,
  right after a 234-test suite. The test counts *long tasks*, and a long task is any main-thread task
  over 50 ms - so on a loaded box the same small chunks of work stretch past the threshold and get
  counted. Same code, 0 ms or 1000 ms, depending on nothing but the machine.

**What I did about it.** I had already started a fix: give `fitStats` the observer-driven treatment
its neighbour `fitNums` has, and slow its blind 1.2 s sweep to 4 s. It worked as designed (that timer
went from 192 ms to 55 ms over 15 seconds) and I have thrown it away, because measuring properly
showed there was nothing to fix. index.html is untouched. A change that makes a real number smaller
is still the wrong change when the number did not matter.

**What the measuring did teach, and it is worth keeping.** Instrumenting every timer, animation frame
and observer on a 4x-slower phone showed where the client area's idle work actually sits: ~380 ms in
timers (the 1.2 s number-fitting sweep and a 2 s dashboard sync are the two biggest), and the rest in
one animation-frame callback that the timers themselves wake by writing to the DOM. None of it
reaches the long-task threshold on a healthy machine, which is why both the runner and a quiet
container report zero. It is headroom, not a defect. If the client area ever does get heavy, that is
the map.

**The one thing to be careful of.** `view-speed`'s idle budget is 150 ms and a quiet container
produced 153 ms once. On the runner it is 0 ms, so CI is not at risk today, but the margin is thinner
on a slow machine than the numbers suggest. I tried to make the test detect a loaded machine with a
calibration workload and measured that it does not work: with four cores pegged the calibration came
back *faster* (50 ms) than on the quiet box (60 ms), because Chromium's CPU throttling masks real
contention. So that approach is closed. Noted here so nobody tries it again.

## 28 December 2026, morning - FTM called one of its own members a trader

**What I looked for.** The run's own checklist had one line no earlier run had tested: is the price
clear? It is not on the page at all - the section says "One plan. Every market, every risk profile"
and the figures (99EUR, 499EUR, 1,999EUR, 4,999EUR) appear only after a tap. That is proposal 2 and
proposal 3 at the top of this file, so it stays the owner's call, not mine. I also checked the
monthly plan's "+1 extra month" badge, which looked like the annual plan's benefit pasted onto the
wrong card; it is not, the plan's own fields say "2 months for the price of 1" in all three labels,
so it is an offer the owner set and I left it alone. The link preview a shared FTM page gives on
WhatsApp is correct: 1200x630, 302 KB, on brand.

**What I found instead.** Of the 66 rules in CLAUDE.md, 35 name a test; all 35 exist and all 35 run
in CI. 38 sections name none. Most of those are posting process that CI cannot check, but one is a
plain text rule about the site: "FTM is for everyone, not only traders. In every text (all pages,
emails, Ask here, all languages) call customers and members 'people' or 'members', never 'traders'."
(owner, 10 November). Nothing was checking it, and it had drifted: a member in the community list
was introduced as **"Swing trader turned automation convert."** FTM, in its own words, calling one of
its members a trader - in the one place on the site where members are meant to recognise themselves.

**What I did not change.** The word "trader" is in six other places and every one of them is right:
MetaTrader 5 is the platform the backtests ran in, Trader's Hub is Deriv's own screen that a member
has to find by its name, and the rest are broker web addresses and an MT5 server name. Five languages
also carry a legacy line saying FTM was "built by traders, analysts, investors and programmers" - that
says who built FTM, not what we call the people who use it, and the live dictionaries override every
one of them anyway. I checked that by loading the page in English, French, Spanish, German, Portuguese
and Italian: all six show the current sentence, none shows the legacy one.

**The fix.** The bio now reads "Did it by hand for years. Now hands off." - she is introduced by what
she did, not by a label. The bios are stand-ins for text members write themselves, so they are not
translated, and the checker confirms nothing went missing.

**The guard.** `.github/tests/people-not-traders.js`, 21 checks. It does not ban the word; it lists
every occurrence that exists today with the reason it is allowed, and fails on anything new. Proved
twice: it reports BROKEN on the original bio, and on a freshly invented "A trader who stopped
guessing." Whoever writes the next one must either reword it or put it on that list on purpose.

**How it is measured.** Not by sign-ups - this is one sentence. It is measured by the rule holding:
an owner instruction that was drifting silently for seven weeks now cannot drift again. No line in
data/changes.json: a sample bio is not a change worth a paragraph in the monthly letter, and padding
that file makes the letter worth less.

## 28 December 2026 - anyone who arrived on the trust engine was remembered as nobody

**What was wrong.** Where a visitor came from is kept in `ftm_src` for 30 days, and `live.js` reads it on all
four public pages. Only index.html ever wrote it. So a person whose FIRST page was performance.html,
terms.html or privacy.html reached the sign-up with no source and was recorded as "direct".

**Why that matters more than it sounds.** performance.html carries 49 hreflang links and 49 sitemap entries,
so Google sends people straight to it, and it is the page every post points to for proof. Every one of those
arrivals was invisible to the staff console's source counts - the one figure the owner judges all of social
media by ("judge every change by sign-ups, not by likes"). A broken instrument makes every judgement made
with it wrong.

**The fix.** live.js stores the source itself, guarded by `window.FTM_START`, which the home page sets in its
head before this deferred file runs. The home page therefore writes exactly what it wrote before and the a/b
split that ads need stays in one place; the other three pages gain the memory they were already reading. The
source is cleaned the same way the home page cleans it, so a link with junk in it cannot store junk.

**Measured.** Against the previous files the new test reports 12 failures, among them the trust engine
storing `null`. After: landing on each of the three pages with `?start=tg`, walking to the home page and
checking again returns `tg` every time; `/?start=ig` still stores `ig` with its nudge, and `/?start=ttads`
still becomes `ttads_a` or `ttads_b`. Test: `.github/tests/source-memory.js`. 233 CI tests, 0 failed.

**One test of mine was brittle and is now not.** site-once.js named `live.js?v=4` outright, so raising the
version failed a test nothing was wrong with. It now reads the version from each page and holds that the four
agree, which is the real risk: a bump applied to one page and not the others leaves that page's visitors on
the cached old file.

**A follow-up at 04:49: that new test turned CI red, and it was my mistake.** source-memory.js asked for
Playwright at /opt/node-tools, which is where this container keeps it; the GitHub runner has it under the
plain name. So it passed every local run and died on the runner with "Cannot find module". The test now asks
by name first, as every other browser test already did, and retry-flake-check.js reads every test file and
holds that rule, so the next one cannot repeat it. The site code was never affected - only the signal.

**Six more ideas were measured and dropped this run.** The home page under a total API outage: identical when
every /api/v1 call returns 500 and when every call hangs - no spinners, no zeros, no script errors, on the
whole 18,000 px page. "Read our reviews onTrustpilot": the span is `display:none` on phones by design and
154 px on laptop, so there is no missing space. The red bar over the sign-up panel: it is `opacity:0` and
`elementFromPoint` at the bottom of the screen returns the overlay, so it cannot be tapped by mistake. The
odd `start=null`, `start=value` and `start=ttad` in the repository: all three are my own search matching
JavaScript (`start=valueAt(...)`), not links. And the funnel itself is one tap from the home page to a panel
with the email field in it.

## 27 December 2026, night - two elements were answering to the same name

**What was wrong.** An id names one element; `getElementById` returns whichever comes first and the second is
unreachable, so what is written for it lands somewhere else. Two pairs were live on index.html. The Face ID
toast's sentence and the FTM Community profile's "Message" button both answered to `pkMsg`, and the button
comes first - so every Face ID message ftm-dash.js wrote ("Face ID login is on for this device.", "Face ID was
cancelled. Tap Turn on to try again.") replaced the Message button's label, while the toast the member was
reading kept its old sentence. And the FTM Community dialog said `aria-labelledby="ppTitle"`, which resolved to
the plan picker's "Choose your plan" heading, so a member on a screen reader was told they had opened the plan
picker.

**Proved in a browser before fixing.** Two elements carry `pkMsg` (a BUTTON "Message" and a P "Log in faster
next time with Face ID..."); `getElementById('pkMsg')` returns the BUTTON; the Community dialog is announced
as "Choose your plan". Each now has its own name.

**The passkey test was green on the broken behaviour** - it asserted on `getElementById('pkMsg')`, the same
wrong element - so it now reads the toast, which is what a member actually sees.

**How it cannot come back.** `.github/tests/unique-ids.js` reads the markup of index.html, performance.html,
terms.html and privacy.html and holds that every id names one element and that every `aria-labelledby`,
`aria-describedby`, `aria-controls` and `for` points at exactly one. Against the previous files it reports 6
failures naming `ppTitle x2` and `pkMsg x2`. 232 CI tests, 0 failed.

**Four ideas were measured and dropped this run, which is the other half of the work.** Loading the 57 kB
Supabase library only when needed: it already downloads in parallel and finishes a full second before
ftm-app.js, so deferring it saves nothing, and `FTM.auth.ready()` is read synchronously at parse time.
Brotli instead of gzip on the critical script: the edge serves brotli at 147,391 bytes against gzip's 144,062,
so visitors already get the smaller one. Minifying ftm-app.js (482 kB raw, 144 kB on the wire): that needs a
build step this repository does not have, and the no-comments rule means the source is the artifact. More
calls to action down the page: the top bar and a bottom bar both follow the visitor, so a way in is on screen
at every scroll depth.

**What that last measurement did show, and it is the owner's call: proposal 6 below.**

## 27 December 2026, afternoon - every visitor was asking FTM the same question twice

**What was wrong.** `/api/v1/site` carries the owner's Technicals settings: the words he has changed and
the day's music. Two scripts want it on every page load - `ftm-app.js` reads `j.words`, `sound.js` reads
`j.music` - and each fetched it for itself. Seen in the waterfall of the live home page on a throttled
phone: `site?page=home` twice, one millisecond apart. Every visitor, on every page, paid for two round
trips and FTM paid for two server reads where one would do.

**The fix, in one place.** `window.FTMSite(page)` in live.js asks once per page key and hands the same
promise to every caller; both callers now go through it and keep a direct fetch only as a fallback if
live.js never arrived. A failed read is not kept, so a later caller can still try. The key is the page
('home', 'app', 'other'), which is exactly what makes sound.js ask again when the visitor opens or leaves
the client area - a different key is a different question, so that behaviour is unchanged.

**Measured.** Home, trust engine, terms and privacy: 2 requests each before, 1 each after. On a Lagos
connection with 150 ms of latency that is a round trip saved on every page a visitor opens, and half the
invocations of that function on our side.

**How it was checked.** `.github/tests/site-once.js` (22 assertions, phone and laptop): the page asks
once, asking twice for the same page returns the same answer rather than a second request, the client
area is still its own question, and every page serves the new live.js and sound.js. Against the previous
code the same test reports "asks for the site document once (2 times)", so it cannot pass by accident.
site-sound, day-music, technicals, app-script and dates-live all still pass.

**Not added to data/changes.json:** a saved round trip is not something a customer can point at, and that
file is the record the Monthly Letter is written from.

**Nothing else was worth changing this run, and that is the finding.** The live home page on a simulated
cheap phone at 1.6 Mbps: first paint 1,140 ms, 453 ms of blocked main thread, longest task 206 ms, three
number-formatter calls in the whole load. It is healthy. The 220 kB prefetch of the trust engine looked
wasteful until I read the code: it is already skipped outright on `saveData` and on 2g/3g, so the cheap
phone this loop is meant to serve never downloads it. The four changes with the biggest remaining effect
on sign-ups are all at the top of this file waiting on the owner, and have been for days.

## 27 December 2026 - the trust engine built a number formatter for every number it wrote

**What.** `pct`, `usd` and the promo `fmt` in performance.html called
`Number.prototype.toLocaleString(locale, options)`, which builds a fresh `Intl.NumberFormat` on every
call. Three lines now take a formatter kept per language and digit count.

**Why.** On a cheap phone (390 px, 1.6 Mbps, 4x CPU) the trust engine froze for about a second after
loading. Profiling found the cost was not the data but these helpers: a real load made 14,901 such
calls costing 1,667 ms, 14,050 of them on three lines. A kept formatter is 45x cheaper per call
(2.63 us against 118.67 us).

**How measured.** 14,901 calls / 1,667 ms -> 719 calls / 68 ms. Total blocking time 2438-2723 ms ->
1693-1740 ms over three runs each; worst single task ~990 ms -> ~565 ms. Output identical in 3,825
comparisons across all 51 languages. Guarded by .github/tests/perf-formatters.js.

**Not done, and why.** Two leads found and deliberately left:
- `css()` calls `getComputedStyle` per call and is still 3% of samples.
- perf-months.js as `JSON.parse` of a string cold-parses in 99 ms against 308 ms as an object literal,
  at the same compressed size. It was built, tested and then reverted because it showed no page-level
  gain - but that reading came from a test server serving cached bytes, so it deserves an honest
  re-measure rather than the conclusion recorded against it.

**Checked and found healthy, so not changed.** The homepage first screen is complete at ~1.1 s on the
same phone, and the hero "Create your account" button works from 480 ms, before window.FTM exists:
the early-tap catcher in the head of index.html does its job and .github/tests/early-tap.js pins it.

## 27 December 2026, early - half of the trust engine's data was the same dates written twice over

**What.** perf-data.js, the file every figure on performance.html is drawn from, was 1.44 MB raw and
349 KB over the wire. 57% of it was date labels: weekly_bal, weekly_dd and weekly walk the same calendar in
every one of the 66 profiles and each wrote out every label, 43,100 dates in one file. They now ship as a
first label plus the values (plus signed gaps where the calendar has one), rehydrated into the same
[label, value] pairs on load. New tool `.github/tools/packperf.js`, new test
`.github/tests/perf-data-pack.js`.

**Why.** Measured on a 1.6 Mbps phone at 4x CPU throttle, the trust engine's shell paints in under a second
and then the visitor waits with no figures while this file arrives. It is the page a sceptic opens to decide
whether FTM is real, so that wait is paid for in sign-ups. A side finding worth keeping: Vercel's on-the-fly
brotli is weak. The same file at brotli q11 is 133 KB against Vercel's 349 KB, perf-months.js 126 KB against
278 KB, index.html 206 KB against 285 KB. We cannot choose Vercel's compressor, and putting a function in
front of the trust engine's data to serve pre-compressed bytes would turn a slow page into one that can be
blank, so the fix was to remove the redundancy at the source, which helps whatever compressor runs.

**How measured.** Median of 3 loads, served compressed as production serves it: transfer 253 KB -> 158 KB,
download 1794 ms -> 1329 ms, DOMContentLoaded 4406 ms -> 4138 ms. Raw 1.44 MB -> 538 KB, so roughly half the
JSON for a cheap phone to parse. Every headline figure unchanged and checked: +132,410%, 95-183%, 7 of 7,
+183% a year. The packer refuses to write unless the file it produces, evaluated, deep-equals the data that
went in, and that check caught a real bug in my own ISO-week arithmetic before anything shipped.

**Next on this page, not done.** perf-months.js is 2.67 MB raw, 278 KB from Vercel, the largest file FTM
serves. It is keyed by month instead of held in pairs, so this packer does not apply; it needs its own. It
is lazy-loaded 300 ms after load, so no visitor waits on it, which is why it was not done tonight.

**For FTM MACHINE, not a website fault.** The HK50 weekly series are not in date order - 2023-08-14 is
followed by 2023-08-07, and there are three such steps. The packing reproduces them exactly rather than
tidying them. Worth a look at whichever export produces them.

## 27 December 2026 - the trust engine stopped paying for fonts nobody reads

Measured the trust engine's waterfall on a 390 px phone instead of guessing at it: 716 KB gzipped in all,
and inside that, four Inter font files totalling 133 KB that an English visitor never sees rendered. They
arrive at about 670 ms, exactly while perf-data.js is still coming down, so on a slow Nigerian connection
they compete with the figures the page exists to show. Cause was the language picker: 50 names in their own
scripts sit in the document from first paint and the browser loads fonts to measure them. Fixed by drawing
the picker in the device's own UI font - one line, no visible difference at 2x, all 50 languages still
there. Why it matters for sales: this is the page a sceptic opens before paying, and it was the slowest
thing we serve. Measured by: the page's transferred bytes on a cold load, and .github/tests/perf-fonts.js.

Next on this page, not done tonight: perf-data.js is 329 KB gzipped and blocks DOMContentLoaded (124 ms to
653 ms locally, far worse on a phone) to deliver a handful of headline figures the first screen needs. The
rest - every account size crossed with every risk profile - is read only when a visitor changes a filter.
Splitting the first-screen figures out of it is the biggest remaining speed win on the site, and it is a
real refactor with tests attached, not a one-run job.
