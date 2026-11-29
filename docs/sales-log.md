# Sales log (owner 29 Nov 2026: "never be idle; make us close sales this week and forever")

Every 4 hours the sales improvement loop picks ONE change with the biggest effect on sign-ups and paid subscriptions, builds it, tests it, ships it and logs it here.

## Proposals that need the owner (never done without him)
- Accept USDT and/or a Nigerian payment provider (Paystack/Flutterwave) next to Stripe: many visitors from Nigeria cannot pay by card in EUR (owner list A2).
- Remove "10M+ customers", "$1T+ monthly volume" and the invented review quotes: scam-wary visitors leave on numbers they cannot check (owner list A3).

## Open ideas (biggest expected effect first)
- Speed: split the 415 KB client-area script and its CSS out of index.html into cached files, so first-time visitors download ~40% less before the page shows.
- Speed: load the login library (supabase, 220 KB) only when someone opens Log in / Create account or is already signed in.
- Trust above the fold: a live "today on FTM" strip (last trade, month so far) near the hero, from the live engine data.
- Phone: sticky "Activate FTM MACHINE" button that appears after the first scroll, opening the plan chooser.
- Checkout: show the monthly plan (€99, 2 months for 1) first for visitors from countries with lower incomes.

## Done
- 29 Nov 2026 · Speed: the FTM MACHINE video (472 KB) and its poster no longer load on arrival; they load when the visitor scrolls near the section. Before: on a mid-range phone over slow 4G the homepage downloaded 985 KB at arrival, LCP 5.1 s, FCP 2.7 s (Playwright, Moto G4, 1.6 Mbps, 150 ms, CPU ×4).
