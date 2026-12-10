# Customer email: the 9 December server outage

**SENT AUTOMATICALLY — nothing for the owner to do** (owner 10 Dec 2026: "Post them, send them the emails
yourself... I don't have the time"). The exact words below are in `data/announcements/2026-12-10-outage.json` and go
out to every confirmed account from the daily news-cron (16:05 UTC and its hops), once per account and never twice
(`api/_lib/announce.js`, test `.github/tests/announce-once.js`). The first paragraph is the version that does not
volunteer the unpaid invoice, with "on our side" added so it does not read as blaming the hosting company.
The FTM email design, the navy footer, the logo, the risk note and the unsubscribe link are added automatically.

---

**Subject**

What happened on 9 December, and a change to your reports

**Title**

The server outage on 9 December

**Text**

On Tuesday 9 December our trading server went offline for about a day, after an administrative problem with the
company that hosts it.

While the server was down, FTM MACHINE could not watch or close the positions that were already open. They stayed
open with no rules managing them, and the FTM master account ended that day 6.29% down.

We want to be plain about the cause. This was not the strategy. FTM MACHINE's rules did not change, and they did not
fail. The loss happened because the machine was switched off at the wrong moment, and that is ours to carry, not
yours to wonder about.

What we are putting in place so it cannot happen again: the hosting is moving to automatic payment with a second
card behind it, and our own monitoring now watches the trading server itself, not only the website, so we are told
the moment it stops receiving market prices.

One more change. From now on we will send you a report at the end of each week instead of every day, the same rhythm
as the results we post publicly. Nothing is hidden by this: every trade stays on our website, and you can look at
any day whenever you want.

Thank you for your patience.

**Button**

See every trade

**Link**

https://www.ftmwealthnation.com/performance.html

---

## One thing to decide before you send

The text says "an administrative problem with the company that hosts it". The real cause was that the hosting
subscription was not paid in time and the provider suspended the server. I did not write that the hosting company
failed, because that would blame them for something that was ours. If you would rather say it plainly, replace the
first paragraph with:

> On Tuesday 9 December our trading server went offline for about a day. The hosting subscription was not paid in
> time and the server was suspended. That was our mistake.

Both are true. The first keeps the detail private, the second is fully open. Your call.
