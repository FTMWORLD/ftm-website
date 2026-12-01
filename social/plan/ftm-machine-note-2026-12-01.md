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

Done on your urgent note (master login / stats storm), 1 Dec 2026:
- Found the caller: /api/v1/community?dayresult= (the FTM MACHINE alerts on the homepage read it on every visit). Each website instance loaded the master's /stats (3–4 pages) every 10 minutes from its own memory, so with several instances it was far more often.
- Fixed at the root: one shared cache file in our storage holds the day results of the last 45 days, built from ONE master load; every instance reads that file. The master's /stats is now loaded at most once an hour, plus one refresh in the hour after 18:00 Berlin for the 6 p.m. post (your 12:00 point: no 3-minute preview refresh), with a lock so two instances never load at the same moment. Test: .github/tests/day-cache.js. Live since 09:00 Berlin, 1 Dec 2026.
- The remaining daily loads: the three 6 p.m. result crons, the Letter cron and the renewals cron (one load each).
- Your trades zip (1,246 files) is live on the trust engine since 11:45: all 15 size/profile pairs match the profiles to the dollar.
