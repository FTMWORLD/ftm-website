# Sales log (owner 29 Nov 2026: "never be idle; make us close sales this week and forever")

Every 4 hours the sales improvement loop picks ONE change with the biggest effect on sign-ups and paid subscriptions, builds it, tests it, ships it and logs it here.

## Proposals that need the owner (never done without him)
- The "FTM scores ★★★★★ 4.5 out of 5 based on Performance" strip under the hero uses Trustpilot-style green stars for a score FTM gives itself; scam-wary visitors may read it as a fake review score. Proposal: remove it, or replace it with the real Trustpilot rating once there are reviews (owner list A6).
- Accept USDT and/or a Nigerian payment provider (Paystack/Flutterwave) next to Stripe: many visitors from Nigeria cannot pay by card in EUR (owner list A2).
- Remove "10M+ customers", "$1T+ monthly volume" and the invented review quotes: scam-wary visitors leave on numbers they cannot check (owner list A3).

## Open ideas (biggest expected effect first)
- Health note 30 Nov: Vercel's firewall shows a "Security Checkpoint" challenge to scripted requests from cloud networks (curl from this session got 403 on about half the requests); real browsers and GitHub's live check pass. Check with a browser or the Live site check, not curl.
- Speed: split the 415 KB client-area script and its CSS out of index.html into cached files, so first-time visitors download ~40% less before the page shows.
- Speed: load the login library (supabase, 220 KB) later. Checked 30 Nov: the auth code calls it synchronously in many places (FTM.auth.ready() at parse time); deferring it risks breaking login for a small first-visit gain (it is cached afterwards). Only with a careful refactor.
- Trust above the fold: a live "today on FTM" strip (last trade, month so far) near the hero, from the live engine data.
- Checkout: show the monthly plan (€99, 2 months for 1) first for visitors from countries with lower incomes.

## Done
- 1 Dec 2026 · Owner request: every statistics box in the client area has a period drop-down (all time, today, this week, last week, this month, last month, this year, last year), from one shared calculation (ftm-calc.js range). Also: statement PDF attached to the monthly statement email; FTM videos play in the Community feed; trust engine opens with the All in one portfolio. Tests: period-range.js, period-boxes.js, community-video.js, news-results.js.
- 30 Nov 2026 · Short phones (screen 760 px tall or less, e.g. Moto G4, iPhone SE): the hero photo is shorter there, so the sentence explaining FTM MACHINE and the Get started button are on the first screen; before, a first-time visitor saw only the slogan and the photo. Taller phones and laptops unchanged. Test: sticky-cta.js (short phones).
- 30 Nov 2026 · FAQ "What does FTM Auto Trading cost?" now also names the monthly plan ("You can also start with one month for 99€.", all 49 languages); it listed only the yearly, 5-year and lifetime prices, so visitors who cannot pay 499€ at once never learned there is a 99€ start. Test: plan-chooser.js checks the FAQ names every price the chooser sells. Checked and dropped: smaller hero photos (the photo box is tall; 1920 px is already needed for sharp phones and laptops).
- 30 Nov 2026 · Plan chooser: right under Continue, three facts from the FAQ answer the last doubts at the moment of paying: your money stays in your own broker account; pause or stop any time; FTM takes 0% of your profit (all 49 languages), above "Secure payment by Stripe". Measure: Continue clicks per chooser opening and Stripe checkouts this week vs last. Test: plan-chooser.js.
- 30 Nov 2026 · Wording (owner rule "never 2x / two times"): the risk-profile FAQ, the Connect-account info note, the trust engine notes (8 places) and the Ask here assistant no longer describe Growth as "twice the size"; it is now "the largest positions", in all 49 languages. The profile-names test now also blocks "twice" next to Growth.
- 30 Nov 2026 · Phones: a sticky "Activate FTM MACHINE" button appears after the first screen and opens the plan chooser in one tap; it steps aside at the plans and the footer, never covers the chat button, never shows on laptops or in the client area. Why: on a phone the plans were only reachable by scrolling back or through the menu. Measure: plan-chooser opens and Stripe checkouts from phones (staff console sources) this week vs last week. Test: .github/tests/sticky-cta.js.
- 29 Nov 2026 · Speed: the FTM MACHINE video (472 KB) and its poster no longer load on arrival; they load when the visitor scrolls near the section. Before: on a mid-range phone over slow 4G the homepage downloaded 985 KB at arrival, LCP 5.1 s, FCP 2.7 s (Playwright, Moto G4, 1.6 Mbps, 150 ms, CPU ×4).
