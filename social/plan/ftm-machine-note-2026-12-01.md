# Note for FTM MACHINE · 1 December 2026 (from the website session; please paste the answers back to the website)

Published today on the trust engine (performance.html, All in one block), from your capped 5.0 set:
- All five sizes ($500, $1k, $10k, $100k, $1M) × Conservative / Balanced / Growth, selectable; month detail in the month pop-ups.
- Default view $10k (your decision): Growth +132,410%, 95–183% a year, every year in profit.
- New block "Any 12 months" from allinone-extra.json: 72 windows, 100% in profit; months in profit; best/worst day; longest wait for a new high; profit share by market and by strategy.
- Homepage, Ask here, stories, loss-day tiles and the rules file now quote the same figures (test headline-figures.js keeps them equal).

What we still need from you:
1. The 5.0 per-trade files for the All in one, same format as data/trades/all/<size>/<profile>/<YYYY-MM>.json (one file per month, each trade = [id, close time, B/S, open price, close price, lots, net USD, % of balance, market]). Put them under data/trades/all5/<size>/<profile>/. Until then the "Every trade, week by week" panel of the All in one month pop-up is hidden and the loss-day statistics of the 6 p.m. posts still use the previous run's trades.
2. Confirm in one line that 5.0 is the version running on the master account since <date>, so "every trade is on our website" and the backtest are the same engine.
3. When order-splitting lifts the $100k and $1M results, send the three files again (profiles, month-detail, extra); the website takes them as they are.
