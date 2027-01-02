# FTM website: rules for every session

Read HANDOFF.md section 00 first.

## Translations (owner instruction, 10 October 2026)
Every customer-facing text must be live in all 50 languages at the same moment it is live in English.
- When you add or change any visible text (HTML, attributes, or messages shown by scripts), add its
  translation to every `i18n/<code>.json` file in the same commit.
- Before every push run `python3 i18n/_tools/check_translations.py`. It must print
  "0 strings missing". `--list` shows what is missing.
- New messages built in JavaScript go in `i18n/_tools/source_strings_js.json`.
  Names, codes and brands that must stay English go in `i18n/_tools/keep_english.json`.
- Keep HTML tags and `{}` placeholders exactly as in the English key. Details: `i18n/_tools/README.md`.
- terms.html and privacy.html are translated by `legal-i18n.js` from `i18n/legal/<code>.json` (key = the English text or block). When you change their text, add the new translation to every `i18n/legal/<code>.json`; the checker covers them.
- performance.html (the trust engine) is translated by the SAME `legal-i18n.js`, from `i18n/perf/<code>.json`, and it
  also reads the site dictionary `i18n/<code>.json`, so a word already translated for the home page is never written
  twice. Its script tag says where to put the picker: `data-dir="perf" data-base="1" data-host=".topbar" data-note=""`.
  When you change any of its text, add the new translation to every `i18n/perf/<code>.json` with
  `python3 i18n/_tools/build_perf.py <code> <file of id|translation lines>` (the English key list is
  `i18n/_tools/numbered_perf.txt`); the checker covers them. Test: .github/tests/perf-i18n.js.
  Lines the page's own scripts write while a visitor reads (the one-sentence summary under a section heading, "62 of
  83 months") are still English: they are built by joining fragments to a figure, so they need `{}` templates first.
  Its title, description and share text are translated the same way, listed in `i18n/_tools/source_strings_perf.json`,
  and it carries the 50 hreflang links and 49 sitemap entries that make a translated page findable. Keep the three in
  step: hreflang, sitemap and translation. Never add the links for a page whose text is still English.

## Before pushing
- Check every inline script in `index.html` and `performance.html` still parses.
- No red CI, no "Run failed" emails to the owner (owner 1 Dec 2026): before pushing site code run `bash .github/tests/run-ci.sh` (the exact CI test list) and push only when it prints 0 failed. The pre-push hook in `.githooks` runs it automatically after `git config core.hooksPath .githooks`; pushes touching only social/, docs/, CLAUDE.md or HANDOFF.md skip it, as CI does.
- Keep customer replies short: the key facts only.

## The first screen never waits for the whole stylesheet (15 December 2026)
- index.html carries its ~436 KB of CSS twice: `<style id="first-screen">` in the head (only what the
  first screen needs) and `<style id="all-styles">` straight after the hero (the COMPLETE sheet, original
  order). The complete sheet comes last, so the finished page is styled exactly as before; the small one
  only decides what a visitor sees while the rest is still arriving.
- NEVER hand-edit `first-screen`. Edit `all-styles`, then rebuild it:
  `python3 -m http.server 8766 --bind 127.0.0.1 &` and `node .github/tools/firstscreen.js http://127.0.0.1:8766`.
- Test: .github/tests/first-paint.js (the first screen must look the same with `all-styles` removed).

## Emails (owner instruction, 15 October 2026)
- Every FTM email ends with the full-width dark-blue footer (#0b1640): "Invest today, secure tomorrow." in gold, then the FTM logo (blue square with the gold chart line, https://www.ftmwealthnation.com/email-logo.png, plus the white word FTM), then the risk note and unsubscribe link.

## Advertising figures (owner instruction, 18 October 2026)
- Never show FTM MACHINE's version number ("5.0", "v5"…) to the public (owner 1 Dec 2026): website, client area, Ask here, emails, letters, posts, videos. It is internal only; say "FTM MACHINE". Only when the owner orders a post about a version. Test: .github/tests/headline-figures.js.
- Lead with the best results: Growth (the most aggressive profile a market has) is the default and headline figure everywhere, on every market and in every design.
- Profile names (owner instruction, 27 November 2026, repeated): only "Growth", "Balanced" and "Conservative". Never "Growth 2×", "2x", "×2" or "two times" anywhere: website, client area, emails, Ask here, letters, videos, posts, ads, all languages.
- Since 1 December 2026 the best result is All in one (five markets on one account), FTM MACHINE 5.0 on real ticks, Jan 2020 to Nov 2026, default view the $10,000 account (FTM MACHINE's decision, 1 Dec): Growth +132,410%, 95–183% a year, every year and every 12-month window in profit; all five sizes ($500 to $1M) are on the trust engine. Use All in one, not gold, for headline advertising figures. Outside the trust engine it is called "Portfolio".

## Risk warnings (owner instruction, 18 October 2026)
- Risk and past-performance warnings live only in the homepage footer and in terms.html. Never add them to statistics, backtests, the trust engine or designs.
- Exception (owner instruction, 20 November 2026): paid ads (boosted or promoted posts) end with one small line: "Capital at risk. Trading can lose money. Past results do not guarantee future results." Organic posts stay without it.

## Design standard (owner instruction, 20 October 2026)
- Every page, section, slide and line of text must show FTM as the most standard, unique and outstanding financial company in the world. Benchmark against the best finance sites (Binance, Deriv, Revolut, Stripe, eToro, Wealthfront) and do better.
- Lively but mature: movement and gold accents, never loud or cheap. Calm headlines, numbers that move, clear calls to action.
- Keep the FTM colours in every redesign: navy (#0B1440 / #152a7a), gold (#D4AF37 / #E3B62F), red (#E5323E) and white. Every section must keep something gently moving.

## Original look (owner instruction, 20 October 2026)
- The public site must show no trace of how it was built: no developer comments in index.html, performance.html, terms.html or privacy.html (HTML, CSS or JS comments), and no mention of AI tools, sessions or assistants. Keep notes in HANDOFF.md instead.
- Never name the broker a test ran on (FundedNext, Deriv etc.) on the trust engine or in results. Deriv stays only where it is FTM's own partner/affiliate product.

## Replies to the owner (owner instruction, 3 November 2026)
- ALWAYS END WITH "WHAT I NEED YOU TO DO" (owner instruction, 8 December 2026: "these long notes you write... they are
  too much for me to read. When there are important things or tasks you want me to do, list them separately"). Every
  reply that needs anything from the owner ends with a short numbered list under that heading, one action per line, each
  one thing he can do without reading anything above it (where to tap, what to send). Nothing else goes in that list:
  no explanation, no findings, no "for information". If there is nothing for him to do, write "Nothing for you to do."
- Always answer in 5 to 6 short sentences at most. No long notes, no long tables unless asked.
- Format replies as short bullet points, one point per line, with space between them. Never one dense paragraph.

## Ask here knows every solved problem (owner instruction, 7 November 2026)
- Every customer problem we solve gets a short cause-and-fix line in the TROUBLESHOOTING list in `api/v1/chat.js`, in the same commit, so the Ask here assistant can answer it.
- Messages for FTM ENGINE go through the FTM MACHINE session, which passes them on.

## Monthly Letter is automatic (owner instruction, 16 November 2026)
- The Letter from FTM is written and sent by the site itself (daily job /api/v1/letter-cron): written on the 1st, owners get a preview, sent on the 2nd at 09:00 UTC. Never make it depend on someone pressing Send.
- Every change customers can see gets one short, plain dated line in `data/changes.json` in the same commit, so the letter can say what changed that month.
- The letter's figures use `ftm-calc.js`, the same calculation file the dashboards load. Change figure logic only there.

## Figures come from the engine (owner instruction, 9 November 2026)
- FTM is a financial company: every customer figure must be exact. Balance, equity, deposits, withdrawals, P/L, growth, drawdown, win rate and trade counts are taken directly from the FTM engine (`/customer/accounts`, `/customer/accounts/:id/stats`, `/history`, `/positions`), never estimated by the website when the engine has the number.
- The website only calculates what the engine does not send, and then from the engine's full history. When a figure is missing, ask FTM ENGINE (via FTM MACHINE) to add it rather than approximating.

## Every fix is for every customer (owner instruction, 9 November 2026, repeated with emphasis)
- Every correction goes into the code (website and, through a note to FTM ENGINE, the engine) so past, present and future customers never meet the same problem. Never fix one account by hand.
- For every fix: find the root cause in shared code; check every account type (customer, master preview, demo, free, new sign-up) and every view (dashboard, performance, calendar, popups, statement, phone and laptop); add an automatic test in .github/tests so it cannot come back.
- Every report to Gospel ends with: "Applies to all accounts, past and future: yes".

## FTM document standard (owner instruction, 9 November 2026)
- Every FTM document (statements, reports, PDFs) has: top = navy band with the FTM logo on the left and the document name on the right; bottom of EVERY page = a slim full-width navy band (#0b1640) with "Invest today, secure tomorrow." centred in gold.

## How FTM figures are calculated (owner instruction, 9 November 2026)
- Money profit = sum of closed-trade results (net). Deposits and withdrawals change the balance only, never profit, % or drawdown.
- Every % (gain, profit this year, profit by period, monthly, weekly, daily, yearly, chart in %) is time-weighted: each trade's result on the balance at that moment, chained. One shared function (FTM.metrics().seg) feeds every view; never add a second formula.
- Highest balance = the highest balance the account actually reached (engine peak_balance, with its date). Drawdown = engine max_drawdown_closed_balance_pct. The website never estimates these.

## Risk profiles (owner instruction, 9 November 2026)
- Normal drawdown range per profile: Conservative 10–20%, Balanced 20–40%, Growth 40% and more. The Risk level card compares the engine's max_drawdown_closed_balance_pct with this range.
- Profit and % always come from the closed-trade history (engine deals), never from balance minus deposits. If the engine's balance disagrees with deposits − withdrawals + history, log it (client-log history_gap) and tell FTM ENGINE; on 9 Nov the history was right and the reported master balance was wrong.

## People, not traders (owner instruction, 10 November 2026)
- FTM is for everyone, not only traders. In every text (all pages, emails, Ask here, all languages) call customers and members "people" or "members", never "traders". Example: "Meet other people running FTM MACHINE".

## Country flag (owner instruction, 10 November 2026)
- The country flag always comes after the name, never before (leaderboard, community, chat, profiles).
- The leaderboard (and every official place) uses the Know Your Customer country. The Community country is the member's own free choice and is never overwritten by KYC, and KYC is never overwritten by Community.

## Hashtags on every post (owner instruction, 8 December 2026)
- Every post on every network carries **#FTMWealthNation** (the brand tag; the owner said "FTM World Nation", the brand is
  FTM Wealth Nation). It goes last, after the topic tags, so the brand is the name people end on.
- Plus topic tags that make the post findable, chosen to fit THAT video, never one fixed block copied every day. Draw from:
  investing (#Investing #InvestingTips #PassiveIncome #WealthBuilding #FinancialFreedom #MoneyTips #CompoundInterest),
  trading (#Trading #AlgoTrading #AutomatedTrading #TradingBot #DayTrading #TradingPsychology #RiskManagement),
  forex and markets (#Forex #ForexTrading #Gold #XAUUSD #Crypto #Bitcoin #StockMarket #SP500 #Nasdaq).
- Per platform: Instagram at most 5 tags (3 topic + #FTMWealthNation, 5 maximum). TikTok 4-5, in the caption after the
  search phrase, lower case. YouTube Shorts 3 plus #shorts. Facebook 0-2 plus the brand. LinkedIn 2-3 professional only
  (#FinTech #Investing #FTMWealthNation). Telegram none.
- No tag block is repeated two days running, and no tag is used that does not describe the video (the platforms demote
  irrelevant tags). Log each day's tags in social/plan/journey.json next to the audience and angle.

## Making videos people actually watch (owner instruction, 8 December 2026: "I just make better videos. I'm tired, man.")
Measured 8 Dec (social/plan/views.md): 11 TikTok followers, Instagram skip rate inside 3 seconds averaging 65% (up to
90%), TikTok views per video down from 100-230 to 0. The new-account boost ran out while the videos were not holding
anyone. So every video now obeys these, and a video that fails one is rebuilt, not posted:
- **The first 3 seconds decide everything.** Frame 1 is a person, a face or a real scene with ONE short spoken line that
  names who it is for or asks a question they cannot not answer. Never a figure on a navy slide as the opening frame.
- **No percentage-slide videos.** A video whose whole content is a backtest figure is finished as a format: both the
  09:30 and the evening post are story videos (a person, a situation, one figure at the end as proof). This replaces the
  "18:12 = one trust engine statistic" rule above.
- **Faster and clearer.** Jon at VOICE speed 1.15+ (VO_TEMPO 1.12), no line longer than about 9 words, a new picture or
  movement at least every 1.5 seconds, music clearly under the voice, mastered loud (loudnorm I=-11 TP=-1).
- **Searchable.** The caption opens with the phrase a person would actually type ("how to grow money while working",
  "automated trading nigeria"), because search is where an account this small gets found.
- **One idea per video.** If it needs two sentences of setup, it is two videos.

## Posting times (owner instruction, 22 November 2026; replaces 21 Nov)
- TWO POSTS A DAY ONLY (owner 8 December 2026: "the 13 o'clock video, you can switch it off completely. So we only post morning and evening"). The 13:00 slot is off for good: never schedule a 13:00 post on any network, never bring it back in a content plan, and the 13:00 job stays disabled: BOTH trig_01ByBvCPLWje9n7PA3WCyVwZ and the
  wrapper that called it daily, trig_012p8oJfVq4Kqc595VF5JzL1, which was still firing on its own until 9 Dec. Morning 09:30 and evening 18:12 only, plus the Saturday weekly, the monthly results on the 1st and the 20:30 TikTok-only clip.
- From Sunday 22 Nov 2026: 09:30 = education and insights about FTM; 13:00 = today's reality: a story, today's news, real statistics or a website feature, told through different people (owner 23 Nov: not couples by default; plan in social/plan/november-plan.md); 18:00 = the LAST 24 HOURS on FTM (owner 23 Nov: every trade closed from 18:00 yesterday to 18:00 today, social/tools/last24.py; take the data only AFTER 18:00, since trades close up to the last minute, and post at about 18:05–18:08; the figure is the site's shared seg (dayresult &last24=1); the caption fits the day: a small profit day = small wins add up, sustainable profit is built by little wins day after day; a profit day = celebrate with the figure; a loss day = honesty, the month in context; percentages only, never the balance; on days without a trade a sharp no-trade video instead, never nothing; Saturday 18:00 = the weekly summary instead). Sunday 22 Nov 23:00 is the last 23:00 post; the 18:00 results start Monday 23 Nov. Monday 23 Nov 09:30 = Video A. Chosen from Metricool's audience data: our people are most active at 10:00, 12:00–13:00 and 18:00.
- Weekly or 5-day recaps go out only on Saturdays or on the last day of a month, never on other days.
- Monthly results (owner 1 Dec 2026): on the 1st of every month the 09:30 post is LAST MONTH'S RESULTS instead of the usual 09:30 video: month result, best day, profit factor, wins vs losses, strongest markets, "Every trade is on our website" and the backtest (7 of 7 years); real figures from /api/v1/community?dayresult=<last day>&preview=1 and the month's closed trades, percentages only, lead with the strongest true numbers. The evening batch on the last day of the month builds it (example: scn-2026-12-01-nov.js). No second month summary at 18:00.
- Instagram: TRIAL REELS ARE OPEN AGAIN (owner 20 December 2026: "our CAO has found a way to make it possible that we can post trial reels"). Metricool takes `instagramData.type: "TRIAL_REEL"`, so a trial reel is scheduled like any reel, with a video. A trial reel goes only to NON-FOLLOWERS first, which is exactly the audience a small account needs, so it is the format for a video we want tested on strangers. The daily 09:30 and 18:12 videos stay normal REELS (owner 22 Nov: followers must see every video); a trial reel is an EXTRA post at its own minute, never in place of one of those two and never on a full or half hour.
- Metricool cannot switch on "share trial to followers automatically" (it sends `shareTrialAutomatically: false`), so that switch lives in the Instagram app on the account. With it off, a trial reel that does well still has to be shared to followers by hand in the app.
- An already-published reel CANNOT be turned into a trial reel (checked again 20 December 2026, owner asked): the trial is chosen when the reel is created, and nothing in the app or the API changes a live reel afterwards. To give a past video a trial-reel run, schedule it again as a new TRIAL_REEL post.
- When a past video goes out again as a trial reel it is RE-CUT, never uploaded as the same file: Instagram holds back reach on a reel it recognises as content already on the account. A new opening (frame 1 a person or a real scene, as the video rules above require), a new caption and a new first-comment vote make it a new reel to the system and a better one to a stranger.
- The trial-reel slot is 11:47 Berlin, Instagram only. Jobs that build the day never touch it and never put another Instagram post there.
- LinkedIn (owner 22 Nov): every feed post (09:30, 13:00, 18:00, Saturday weekly) also goes to LinkedIn as its own Metricool post at the same time: the video (no stories), videoThumbnailUrl = the cover, linkedinData {type post}, the same caption with a link https://www.ftmwealthnation.com/?start=li instead of "link in our bio", and a few professional hashtags (#FinTech #Investing).
- Instagram collaborators (owner 22 Nov): ONLY on the 13:00 post (never 09:30 or 18:00). Instagram takes at most 3 collaborators per post through the API, so take 3 a day in rotation from social/plan/collabs.json (accounts list + next index; update it after each post). Each accepts the invite in their app. Add new collaborators to that file when the owner names them.
- Covers (owner 22 Nov, very important): every feed video's FIRST FRAME is its cover (social/tools/coverfirst.py; render.js cover and buildvid.py apply it automatically), because TikTok (personal account) and YouTube Shorts show frame 1 and ignore the uploaded thumbnail. YouTube Shorts: send NO videoThumbnailUrl (YouTube does not take custom Shorts thumbnails through the API, which caused the "could not upload thumbnail" warning mails; the channel's phone is already verified). The cover is the Short's first frame instead. This overrides any job prompt that says to send a YouTube thumbnail.
- Covers are always sharp and designed (owner 1 Dec 2026: the Lagos ad showed a dark, blurry fade-in frame as its cover on every platform): every video, ads included, gets a render.js cover (designed, real photo or figure, big clear words) as frame 1 and as videoThumbnailUrl where allowed. Before posting, social/tools/covercheck.py <video> <cover> must print COVER OK (1080x1920, bright, sharp, clear text); never post on COVER BAD.
- No-trade posts never repeat (owner 22 Nov): render.js quiet has variants (1, 2, …); use a different one each time (social/plan/notrade.json) and fresh caption wording; add new variants with other real statistics.
- ONE video per post time (owner 23 Nov, repeated): the 6 p.m. result is one video (Instagram post/reel, Facebook reel, TikTok, Short, LinkedIn); never a second story video next to it. That video carries the red "Tap the link in our bio" badge (social/tools/slidevideo.py adds it).
- End slide and votes (owner 25 Nov, shortened 29 Nov): the 6 p.m. end slide says only "All taken by FTM MACHINE." and "No emotions. Fixed rules.", then the vote and the button; no number of trades. Few words, straight to the point, on every slide.
- Safe zone (owner 29 Nov: "ours is so messy, the others are clean"): TikTok, Reels and Shorts lay their tabs (top ~12%), buttons (right ~14%) and caption (bottom ~22%) over the video. Every slide, text and figure stays inside x 40–880, y 330–1480 of the 1080×1920 frame: slidevideo.py (SAFE=1, default) and the video template base.html do this automatically; check a frame of every video under these areas before posting. Every first-comment vote on Instagram, Facebook, TikTok and YouTube starts with the QUESTION, then the options (people who did not watch the slides must see what they vote on).
- Exact centre and few words (owner 1 Dec 2026, overrides the left shift above): every slide and frame, the FTM logo included, sits on the exact horizontal centre of the screen (base.html no longer shifts the stage left); still keep clear of the top tabs and the bottom caption. Every slide shows only the main line; the voice says the rest (end slide = one line + the vote + the button, nothing else). Celebrate the win at the moment it is said, never before (owner 1 Dec): the word or figure appears when the voice says it, with a confetti burst, and the main profit figure also gets applause and a cheering crowd (social/tools/applause.py, our own sound) as in scn-2026-12-01-nov.js.
- Always automatic (owner 1 Dec 2026): every video, post and text that shows a result says that every trade and every profit was made automatically, right after the result: "All trades taken in our customers' accounts automatically, while they live their life." (voice and screen).
- Signature (owner 1 Dec 2026, repeated): every video we post, reels, shorts, stories, the 6 p.m. result, the weekly summary and ads, ends with our signature: the FTM logo, "FTM Wealth Nation" and "Invest today, secure tomorrow." on screen, and Jon saying "FTM Wealth Nation. Invest today, secure tomorrow." buildvid.py renders it (scene 'sig'); stories.py, slidevideo.py and scenevid.py append the shared clip social/videos/assets/signature.mp4 through social/tools/signature.py (NOSIG=1 only for drafts). Check the last 5 s of every video before posting; never leave it out.
- Trades slide (owner 24 Nov): no time and no lot size. One line per market and direction ("US Tech 100 · BUY", no trade count) with the combined result (each trade's % chained within the group), then the 24-hour total.
- Loss days (owner 24 Nov): after the trades slide comes the context slide (render.js lossContext): "Loss days are part of the plan. Profit years: 7 of 7." with real backtest figures (share of loss days, backtest days worse than today) and the month so far; the month slide then says "One day down. The month is up." when the month is in profit. Short, catchy words; we show every loss day and amplify the profit days.
- Loss-day statistics (owner 24 Nov): 24 Nov used the agreed design (share of loss days · days worse than today · +183% average yearly profit; "The real profit is in the long term, not in one day."). Every later loss day keeps the same idea but changes ALL THREE tiles (9 real backtest statistics in rotation), the headline and the bottom line (render.js lossContext, by date); nothing is fixed.
- Customer result emails go out at 18:00 Berlin (owner 24 Nov; WEEKLY ONLY since 10 Dec 2026, see the standing order below), covering 18:00 the day before to 18:00, like the 6 p.m. posts (api/_lib/results.js edge(); crons 16:05/17:05 UTC plus an 18:05 UTC catch-up). Weeks and months use the same 18:00 edges; the client-area Calendar keeps calendar days.
- Customer result emails (owner 24 Nov): no entry times or lot sizes; one row per market and Buy/Sell with the combined result, plus a short loss-day line. No-trade emails for accounts below the recommended size say they trade about 60% of the time.
- Unusual days (24 Nov daily review): last24.py flags a result far outside the month's normal range; the 6 p.m. slide then explains it in one calm line and the caption says the same in plain words (what happened, same fixed rules). Never hide or soften the figure.
- Open (floating) trades are shown ONLY when they are in profit (owner 23 Nov): never on a slide, story, video or caption while they are in loss (last24.py, render.js and stories.py drop them).
- Stories are at most 60 s: a longer video gets a sped-up story copy (vid-D-story.mp4); Reels, Shorts (3 min) and TikTok take the full video.

## Autopilot while Claude is away (owner 3 Dec 2026: "schedule it so that even if you are not there, they can be posting by themselves")
- 4 to 17 Dec 2026: two videos a day are pre-scheduled in Metricool (09:30 education/news, 18:12 one trust engine fact), each as separate Instagram, Facebook, TikTok, YouTube and LinkedIn posts. Each video is built by social/tools/autovid.py from social/plan/auto/<id>.json (the style of the 3 Dec 6 p.m. video the owner liked); the full post plan with every caption is social/plan/auto/posts.json.
- Telegram runs by itself: .github/workflows/telegram-auto.yml posts every video in social/plan/telegram-schedule.json at its time, and at about 18:07 Berlin the last 24 hours when in profit, on Saturday the week when in profit, on the 1st the month when in profit (read live from /api/v1/community). Add new Telegram videos to that file instead of dispatching telegram.yml, and never send the 6 p.m. result to Telegram by hand as well.
- Every pre-scheduled video also has its Community feed entry in data/community-schedule.json.
- When Claude runs again (owner 9 Dec 2026: results only on Saturday): the weekday 6 p.m. job never touches the pre-scheduled 18:12 fact posts. Only the Saturday job replaces them, with the weekly summary: its FIRST action is to set all five fact posts to draft (before building anything), then it puts the week's result in those same posts; it never creates new posts next to them. Jobs that find a slot already filled stay silent.
- TikTok 20:30 clip (owner 7 Dec 2026: yes): every day one extra TikTok-only clip at 20:30 Berlin, about 15 s: one trust engine fact counted up (unused in social/plan/trust-facts.json, log it there), the vote, the signature; built with social/tools/autovid.py from social/plan/auto/<date>-2030.json, its own TikTok caption with the vote. 8–17 Dec are scheduled; from 18 Dec the evening batch builds and schedules the next day's clip.
- Sign-up refuses throwaway email domains (api/_lib/disposable.js; test .github/tests/disposable-email.js). Add new ones there when fake sign-ups appear.

## Never the same post twice (owner 8 Dec 2026: "some posts are going out twice ... Be careful")
- Causes found: Metricool published one scheduled Facebook post twice at the crowded 18:00 minute (7 Dec, 18:16 and 18:28); on a profit day the 6 p.m. job replaced the 18:00 fact after Facebook and LinkedIn had already sent it (4 Dec, two 18:00 videos); a reel plus a separate carousel with the same video on Instagram; the same figure in the 09:30 and 18:00 videos (8 Dec, 2022 +95.97%).
- Rules: scheduled posts never sit on a full hour or half hour (evening fact 18:12, 20:30 TikTok stays alone); one post per network per slot, and a change is an update of that post, never a second post; before scheduling, read getScheduledPosts for that day and stop if the slot already has a post on that network; no figure or fact appears twice on the same day (09:30, 18:12, 20:30); after each slot, check the published list (analytics); if a double went out, tell the owner at once which one to delete (Metricool cannot delete published posts).

## STANDING ORDER: results only on Saturday (owner 9 December 2026)
- "No more daily. On Saturday 6 p.m. then post the result, which will show the whole week from last Saturday 6 p.m. to that Saturday 6 p.m., to carry those results and everything. Make it a standing order."
- There is NO daily result post on social media any more, on a profit day or any other day. This replaces the 3 Dec profit-day rule and is final until the owner changes it.
- SATURDAY 18:00 is the only result post: the week from LAST SATURDAY 18:00 to THIS SATURDAY 18:00 (Berlin, the site's shared seg), carrying the week %, profit days and loss days, the best day, the strongest markets and the trade count. The data is taken only after 18:00; the post goes out about 18:05-18:12. Job: trig_011VpKJHSauRkmJ1yLbo9KxT.
- Every other day at 18:12 the post is ONE trust engine statistic from the 7 years (Jan 2020 to Nov 2026): a real figure, a new fact and a new angle every day, logged in social/plan/trust-facts.json so nothing repeats. "Every trade is on our website" and the call to action stay. Job: trig_012RnMZcMx9xWioXnGotih8Z.
- The monthly results on the 1st are unchanged. Customer result emails: see the 10 December standing order below - they are now weekly, not daily.
- Telegram follows the same rule: the week when it is in profit on Saturday, the month on the 1st, never a day result.
- Partly closed trades count: the day result lists every position that realised a result in the window (api/_lib/results.js realized(), test .github/tests/realized-rows.js).
- Slides fill the screen (owner 3 Dec 2026: "they were looking so tiny in the screen with a lot of space left"): slide videos are made with social/tools/factslides.js (drawn at the safe-zone size 840x1150, text grows to fill it) and social/tools/slidevideo.py, which stops with SLIDES TOO SMALL when a slide would be shrunk or leaves the screen mostly empty. Never bypass it.
- Videos (owner 3 Dec: "boring... add sound in the background, speak faster, make them move"): music clearly under the voice (buildvid.py MUSIC 0.34, it dips only 40% under the voice), Jon sped up (VO_TEMPO 1.12), something moves in every frame (counters, confetti, bars, moving background), applause on the main profit figure (APPLAUSE=scene:seconds). The owner liked the 3 Dec 6 p.m. video (scn-2026-12-03-18.js): use it as the model. Owner 3 Dec, evening: "How you was very sharp... the words were coming and going fast... this should be the foundation of how you make videos, with respect to sound and feeling and speed": that sound, feel and speed (Jon via eleven_v3, VO_TEMPO 1.12, music under the voice, moving figures) is the FOUNDATION of every video; improve on it, never go slower or calmer.
- Older rules below about the 6 p.m. day result (last24.py, trades slide, loss-day slides, unusual days) apply only if the owner brings daily results back.

## STANDING ORDER: customer reports are weekly too (owner 10 December 2026)
- After the 9 December server outage: "henceforth, we only send out reports of tradings at the end of the week, just like
  how we post. No more daily reports. Stop that." Final until the owner changes it.
- Members (paying and free) are emailed the WEEK and the MONTH only. There is NO daily result email to anyone.
- The week emailed is the week we post: Saturday 18:00 to Saturday 18:00 Berlin (api/_lib/results.js, the weekly card is
  built on Saturday, not Friday as before). The monthly statement on the 1st is unchanged.
- The day card is still POSTED (the website, the day-result API and the homepage's live figures read it); only the email
  stops. The rule lives in one place, EMAIL_KINDS in api/_lib/results.js; a caller can still ask for the day kind, so the
  daily template stays covered by tests and works at once if the owner brings daily reports back.
- Test: .github/tests/news-results.js (no daily email goes out; the week runs Sunday to Saturday; the daily template
  still works when it is asked for).

## Loss streaks and weekly focus (owner 27 Nov 2026)
- Sales texts (plans, chooser, ads, website offers) never mention losses or loss months (owner 27 Nov); they speak positively about what FTM MACHINE does, without promising results.
- Live results on the website are always loaded live (never typed in): the FTM MACHINE alerts show the last 15 trading days, profit days first, at most one small loss day (under 2%) after every three profit days and never two loss days in a row. Backtest figures (95–183%, +132,410%, 7 of 7) stay fixed because they do not change.
- Because some loss days are not posted, posts never claim "we show every loss day" or "every day shown"; they say "Every trade is on our website" (the website keeps every trade public).
- Full automation (owner 27 Nov, done 29 Nov): the owner must not have to approve posts. The Allow taps came from the Metricool connector's own tool permissions on claude.ai; the owner set them to Always allow (claude.ai/customize/connectors > Metricool), confirmed working 29 Nov. All posting jobs run in the FTM-WEB.COM session (social/plan/takeover.md).

## Each platform its own way (owner instruction, 24 November 2026; overrides job prompts that send one shared caption)
- Same video and figures, but presented the way each platform rewards it: follow social/plan/platforms.md. Instagram, Facebook and TikTok are now SEPARATE Metricool posts (one create call each), never one combined post with one caption; YouTube, LinkedIn and Telegram as before but with their own text.
- Instagram and Facebook get the moving version without the cover frame (`<video>-nc.mp4`, kept by coverfirst.py; at 6 p.m. build `day-T-short-nc.mp4` with slidevideo.py without the cover slide) and the cover as videoThumbnailUrl. TikTok and YouTube keep the cover as frame 1.
- No repeated slide (owner 24 Nov): in an Instagram carousel the item after the video never repeats what the video opens with. At 6 p.m. the video (`day-T-short-nc.mp4`) opens with the result slide, so the carousel is [video, trades1, (trades2), (context), (month), end], without day-T-post.jpg; the same for the Saturday weekly (never put the slide the video opens with right after it).
- Instagram: at most 5 hashtags, a "send this to…" line. TikTok: a search-word caption and the vote in the caption. Facebook: short and conversational, 0–2 hashtags. YouTube: title of 40 characters or less. LinkedIn: no link in the post.
- Goal (owner 24 Nov): at least 10 new accounts a day. Judge every change by sign-ups (staff console sources ig/fb/tt/yt/li/tg), not by likes.

## FTM Community feed (owner instruction, 1 December 2026)
- Every video we post on our socials (09:30, 13:00, 18:00, Saturday weekly, monthly results) also goes on the FTM Community feed at the same time: add one entry to data/community-schedule.json ({id, at (UTC), text, video "/social/posts/v2/<file>-nc.mp4", poster "<file>-cover.jpg", poll [A, B]}) in the same push as the video. The first feed read after `at` publishes it once as an FTM post with the video player (api/v1/community.js scheduled()). Test: .github/tests/community-video.js.
- LinkedIn is connected again (owner 1 Dec): every feed video goes to LinkedIn as well, as its own post.

## FTM Community is for every member (owner instruction, 17 December 2026)
- "Customers from Nigeria are unable to comment on the community posts or post on FTM community. Have that fixed
  immediately." Every signed-in member reads, likes, votes, comments and posts on the feed, whether or not they pay for
  anything. Never gate taking part in the feed on a plan again. Private messages between members stay for subscribers.
- What keeps the feed clean is the FTM login, the selling filter and a daily limit counted from the stored posts
  (`dayCount` in `api/v1/community.js`): 10 posts and 60 comments a day without a plan, 20 and 200 with one. Never an
  in-memory counter: a new server forgets it.
- Nothing the page draws may outlive a refusal: any action that fails reloads the feed, so what a member sees is always
  what FTM saved ("they like ... when they try to comment or refresh, it disappears"). Apply this to every optimistic
  action anywhere in the client area.
- Tests: `.github/tests/community-api.js`, `.github/tests/free-board.js`.

## Telegram (owner instruction, 24 November 2026)
- Every feed video (09:30, 13:00, 18:00, Saturday weekly) also goes to the Telegram channel https://t.me/FTMstrategy at the same time, through the GitHub workflow `.github/workflows/telegram.yml` (workflow_dispatch: video URL, caption, poll question + answers separated by |, post_at up to 5 h ahead). Metricool has no Telegram.
- Caption = the Instagram caption with "Create your account: https://www.ftmwealthnation.com/?start=tg" instead of "link in our bio". The A/B(/C) vote goes out as a real Telegram poll (live %), not as a comment.
- The bot token lives only in the GitHub secret TELEGRAM_BOT_TOKEN; never in chat, code or files.
- post_at can be at most 5 hours ahead (GitHub job limit): for the 09:30 video the midnight job sets a send_later at about 09:15 that dispatches the workflow; the 13:00 and 18:00 jobs dispatch it directly.

## Never "tap our name" (owner instruction, 23 November 2026)
- It is not professional. Say "Tap the link in our bio" (or "link in bio", "the link below" where a link is in the caption, "visit our profile"). Never "tap our name" in voice, screen, badge, caption or comment.

## Financial, elegant words (owner instruction, 14 December 2026)
- "In everything we do, we should use words that are financial, that are sustainable, that are authentic, that are
  wealthy, that are elegant, that are excellent. Our words should not be cheap." This is a standing record.
- Never "Get this account", "Get started", "Grab", "Sign up now", "Join now", "Get your free…". Say what a financial
  company says: "Take this account", "Buy the account", "Create your account", "Open your account", "Your account in
  three steps", "Talk to FTM support".
- Applies to every page, button, email, Ask here answer, letter, video script, post and ad, in all 50 languages.
- Test: .github/tests/words.js.

## FTM Technicals: the owner fixes the site himself (owner instruction, 17 December 2026)
- "In the FTM staff section of the website another section ... for FTM technicals. So in there we are going to be able to fix
  anything we want to fix on the website. Make it possible that I can go personally and change things, change wordings. It
  shows you technical possibilities, what you can do technically when things go down or when things happen."
- FTM staff > System > Technicals. The words on the site (any line of index.html, live in English at once, the other
  languages keep their wording until it is translated; the new words must keep the same tags and `{}` slots), the music
  (the day's piece, one piece always, his own song, the FTM song, how loud, save to phone), the live watchdog, what to do
  when something happens, and what can stop FTM. Only an owner may write any of it; it asks for the six-digit code; every
  change is in the permanent record with the words that were there before. One document, `staff/site.json`
  (`api/_lib/site.js`), served to visitors by `/api/v1/site`. Test: .github/tests/technicals.js.
- Anything new that the owner should be able to change himself goes on that page in the same commit.

## Cashier on the phone (owner instruction, 2 January 2027)
- "For mobile, put all these under cashier that can be found on the menu bar, remove it from the dashboard." On phones
  and tablets (860 px and under) the client-area menu carries Cashier, its own page with Deposit, Withdraw and Pause
  trading full width; the dashboard and its top bar carry none of them. The buttons are the same elements moved
  (`#cashierBox`, the mover script after the bar-title script in index.html), never copies. A laptop keeps the row in
  the top bar and has no Cashier item. With no broker account the page says "Add your trading account first."
  Test: .github/tests/cashier.js.
- A redraw of the client area never moves a member off the tab they chose (owner 2 January 2027: saving a feed video
  opened the share sheet, and coming back the Community jumped to Overview): `F.renderCommunity` keeps the open tab;
  only the menu item opens Overview. Test: .github/tests/community-stay.js.
- Stories and every public piece are a headline, at most one more line, a figure and a button (owner 2 January 2027,
  on the 08:00 story: "look how congested and packed it is. Who will be interested to read all this?"): storyvid.js
  draws no source line, chips or second link line and refuses more than 24 words on screen; every trust fact carries
  a `short` label for its figure.
- "All in one" is a trust-engine name only (owner 2 January 2027, repeated): in every post, caption, story, video,
  email and ad it is "Portfolio". The fact sentences in social/plan/trust-facts.json say Portfolio; test
  .github/tests/public-words.js reads the public social files and fails on "All in one".

## The FTM ladder: where a person starts (owner instruction, 2 January 2027)
- "What is the minimum to trade in FTM?" is answered with a ladder, as ADVICE, never a rule ("we cannot stop the person").
  FTM MACHINE can trade a 500 euro account, but only from about 2,000 euros does an account follow the master trade for
  trade. So: under 2,000 euros, an FTM prop account (500 / 1,000 / 2,000 EUR for 50,000 / 100,000 / 200,000); from about
  2,000 euros your own trading account, or FTM Investment from 1,000 euros (the same rung); then FTM shares (5,000 EUR
  for 1%); at every rung, FTM affiliate. Never say that a small account "loses more": say it cannot copy every trade
  exactly.
- Told once in full in the YouTube video (social/briefs/2027-01-03-ladder.md, scn-2027-01-03-ladder.js, LAND=1 for
  16:9), and from time to time everywhere else: free-account emails (journeyMail.js F9 and F14), the weekly sweep every
  fourth week (reach.js ladderWeek), Ask here (chat.js), reels, shorts and stories. The word in the centre is "ladder".

## Sub-Earn: nobody waits, and a star is the whole task (owner instruction, 17 December 2026)
- "My approval should never hold any application. Please. Please." A place in Subscribe and earn opens the moment a
  person takes it. There is no pending state anywhere in the code; an owner may pause or end a place afterwards.
- A star is the WHOLE task on that channel: watch the video to the end, then like, comment, share and repost it there
  (`stepsFor` in `api/_lib/earnday.js`). One watch is never a star.
- On FTM Community the like and the comment are read from our own feed (`onOurFeed`), so the machine, not the member,
  says it happened. On the other channels the member declares it and a reviewer can take it back. Never call a
  declaration proof.
- Open it in FTM Community opens THAT video's post on our feed (17 Dec 2026), scrolled to, ringed in gold and with
  its comments open, never the Community overview: the feed sends each post's `sched` (the video it came from) and
  `F.openFeedPost` finds it. Any new place that sends a member to a post passes the post, never only the page.
- The member sees their stars in total, not only the day's. Test: `.github/tests/earn-daily.js`.

## What a tap opens is on the screen (owner 1 January 2027: "I tapped Money is in ... nothing happens")
- Measured: the prop order table is 1,603 px wide on a 300 px phone screen; the Money is in button sits 1,100 px in,
  and the confirmation row it opened began at the table's left edge, 1,000 px out of view. Nothing was broken and
  nothing was seen.
- Nothing that a tap opens (a form, a confirmation, an answer) is ever rendered INSIDE a sideways-scrolling table or
  any element the tap's target scrolled away from. It opens in a card outside the scroll, right under the list, and the
  page scrolls to it (`propShow` in ftm-staff.js); the tapped row is tinted so the two are seen together.
- Every test of a tap that opens something measures that what opened is on screen at the phone sizes
  (`.github/tests/staff-area.js`, the FTM prop part).

## The staff board: red points, never a band (owner instruction, 17 December 2026)
- Nothing needing attention is announced in a band on the board. It is a red point, like the green point that marks
  something new: on the gold FTM staff item in the menu, and at the far side of the name of the section it belongs to.
- A red point stays until the thing is fixed; opening the page does not clear it.
- The growth candles are green. Test: `.github/tests/staff-area.js`.

## The Portfolio is what FTM holds for you (owner instruction, 17 December 2026)
- "The withdraw button on the client page, anytime someone clicks on withdraw, it should lead them to the portfolio
  page." Withdraw anywhere in the client area opens the Portfolio. Never a broker link straight from a Withdraw button.
- The Portfolio total is WHAT FTM IS HOLDING FOR YOU RIGHT NOW plus your trading account, never lifetime earnings and
  never paper value. It counts the member's OWN accounts only (17 Dec 2026): the FTM master and the master preview are
  never in anybody's portfolio, and an account the engine has not yet sent an equity for counts at its balance, never at
  zero. Any new client-area figure that adds up accounts filters `!a.isMaster && !a.isPreview`, as `ownAccounts()` does. A share of the company is not money in hand; pay already sent to you is not money in hand; FTM's
  own prop capital is not yours. Every row must be a figure the member could actually be paid.
- Taking money out: only Bitcoin and USDT. The amount is recomputed on the server (`api/v1/customer/payout.js`
  `readyFor()`), never trusted from the page, and what was already asked for and not paid is held back.
- Money that lives elsewhere leaves by the route that owns its rules: Auto Trading at the broker, the investment on its
  own page. The Portfolio carries a button to each, so it is still the one front door.
- FTM staff > Finance shows who is waiting, with the wallet and Mark paid / Refuse; an unpaid request is a red point.
- A form a member fills in never answers with one blank refusal: every reason the API can return has its own sentence,
  and a date or a choice is a drop-down, never a typed box (`<input type="month">` is a text box in Safari).
- Test: `.github/tests/portfolio.js`, `.github/tests/shares-popup.js` (and the payout part of `.github/tests/staff-area.js`).

## Words that lead, not words that explain (owner instruction, 17 December 2026)
- "Each one takes you straight to a section that's active or activates it, not to explain. Our wording should always be
  directional, leading the customer somewhere, bringing them in, convincing them, encouraging them, inspiring them."
- Never "See X", "Choose a plan to get started", or a line that promises an explanation. Say "Open X", "Take a plan",
  "Take the one you want". Every label names what happens when it is tapped.
- On a phone, the shorter word wins: a label that wraps to two lines beside a one-line label next to it is rewritten,
  not shrunk.
- Big figures are written short (1.5M, 240K) and a tap shows the exact amount with its name (`mShort`, `data-full`,
  `fz-on`). Apply this wherever a money figure can run long.

## The 2030 goal belongs on a member's own shares page (owner instruction, 20 December 2026)
- "They can see how much their shares would worth when ftm hits its 2030 goal of being a $1 trillion company ... so they
  can actually see that, okay, this is actually a small amount that can grow so big in 3 years ... Don't go writing too
  much, just estimate and values."
- The member's FTM shares page carries, right under their share and today's value, their own percentage of a $1 trillion
  company: the short figure (`$18.2B`), the exact amount on a tap (`fz-on`, `data-full`), and how many times today's
  value that is. Four short lines, no paragraph.
- It is FTM's GOAL, and the page says so in the same block ("FTM's goal for 2030, not today's value."). Never a promise,
  never a risk warning (those live only in the homepage footer and terms.html).
- The figure is the member's share applied to $1,000,000,000,000, shown in the member's own currency when FTM has a rate
  and in dollars when it has none, so the block never disappears and never shows a guess.
- Test: `.github/tests/shares-popup.js`.

## A founding member's note stops at 5,000 (owner instruction, 20 December 2026)
- "Make it that in the button nobody can fill more than 5,000 because none of them have invested more than that ... so
  that somebody doesn't go there and write 100,000 and it gets approved and almost all the shares are with the person."
- The founding members' tenth of the public shares is split by the amounts in those notes, so the ceiling is what keeps
  one invented figure from taking the pot. It is held in BOTH places: the form (max, the line that says it, and typing
  more is brought back) and `api/v1/customer/claim.js`, which is the one that decides.
- The ceiling binds on VALUE, not on digits: 5,000 euros, or what that is worth in the currency the person chose, so a
  note in naira is neither blocked nor a way round it. With no rate read, foreign money counts one for one, which
  refuses rather than lets anything through.
- Every refusal has its own sentence on the page, this one included.
- Tests: `.github/tests/claim-cap.js`, `.github/tests/shares-popup.js`.

## Three ways to pay for a prop account (owner instruction, 20 December 2026)
- "For ftm prop ... we need to have more than the subscription Stripe payments link ... we need to have payment
  processes of Stripe, local transfers, and crypto. Very important, USDT and Bitcoin. So set up all those panels and
  let the customer choose when they are signing off a prop account."
- FTM Prop takes CARD (Stripe), LOCAL TRANSFER (a euro account for Europe, a naira account for Nigeria) and CRYPTO
  (USDT or Bitcoin). The member chooses before they take the account, and gives the name the account is opened in.
- NO WAY TO PAY ENDS ON A SCREEN THAT SAYS NOTHING. A transfer answers with the account, the exact amount and the
  reference to write on it (the order's own id), and says so when an owner has not filled the account in yet. A crypto
  order answers with the address, the exact amount, the one network and a warning that anything else is lost.
- FTM never says it has money it has not seen: a transfer is recorded `paid: 'await'` until FTM staff confirm it in
  FTM staff > Finance (Money is in / Refuse, and an unpaid request is a red point). A crypto payment confirms itself
  on the chain and writes the paid order by itself, once, under `ref: crypto_<order>`.
- A crypto order the chain has NOT matched is never invisible (owner 31 December 2026, a tab at zero while the coin
  was in the wallet): FTM staff > FTM prop lists every open crypto order (`usdt.pendingList`), counts it as a payment to
  confirm (red point), reads the chain each time the tab opens, and lets finance confirm it with the transaction id
  (the chain proves it) or by hand (`crypto_paid`, under the staff member's name) or refuse it (`crypto_refuse`). A
  coin that arrived without an order is listed under the same tab and attached to an order with one tap. Any new way
  a payment can arrive gets the same: a list of what waits, a person's way to confirm it, and the member's email.
- The transfer accounts are personal banking data: they live only in the private document `staff/prop.json` (`bank`),
  filled in by an owner in the console, never in the repository. The record keeps only the last four digits.
- Any new way to pay, anywhere on FTM, follows the same three rules: the member is told exactly what to do next, the
  money is only called received when FTM has seen it, and every refusal has its own sentence in all 50 languages.
- Tests: `.github/tests/prop-pay.js`, and the prop part of `.github/tests/staff-area.js`.

## Records of everything (owner instruction, 14 December 2026)
- "There should be records of basically everything. Everything. Every single thing." and "the board, let's say a board
  retires or is changed, records of all that should always remain", and "everything the user does should record in that
  staff activity, so that as a CEO I can monitor things from there as well".
- ONE permanent record: `api/_lib/record.js` writes `records/<YYYY-MM-DD>.json` in the private bucket, append-only. It
  is never trimmed and never deleted. The old `staff/log.json` keeps only the last 500 and is no longer the record.
- Four kinds: `visit` (someone opened the site), `member` (a signed-in person did something), `staff` (a console
  action), `change` (something that must always remain: board seats, shareholders, what FTM pays for, team, settings -
  with `was` and `now`).
- Every new staff op and every new member action adds its line in the same commit: staff actions ride on `logIt`,
  changes on `changed(admin, by, what, target, was, now, detail)` in `api/v1/staff.js`.
- A visit names nobody. Its key is a salted hash of the address and browser THAT CHANGES EVERY DAY, so the same person
  counts once a day and cannot be followed to the next day or back to a person. Never add a lasting visitor id, and
  never put an address, a browser string or a name in a visit record: privacy.html promises counting without cookies
  and without identifying anyone, in all 50 languages.
- The console shows it under Activity: the period, the kind, a search, the count per day and per hour, and the list.
- Test: .github/tests/records.js (and the Activity part of .github/tests/staff-area.js).

## Every statistic can be filtered (owner instruction, 14 December 2026)
- "Anywhere there is statistics, there should be a selector of periods, time frames, different categories of things
  concerning that chart that the person can choose in case they want to filter, analyze, and study."
- Every chart, table and figure block carries its own arrow drop-downs, on its title line: the PERIOD, plus the
  categories that belong to that figure (trust engine: account size and risk profile; client area: the period switch
  and the money/% switch).
- Only offer a drop-down where the figure is really recalculated for that choice. Never a filter that leaves the number
  unchanged, and never one we cannot compute honestly: trade statistics (win rate, profit factor, the distribution)
  exist only for the whole backtest, so those sections carry no period.
- A whole year uses the stored year figure, so a number never changes between All time and that year; shorter periods
  chain the real months, and the drawdown of a period is recomputed from the balances inside it.
- Test: .github/tests/perf-filters.js (and .github/tests/perf-section-profile.js for the profile drop-downs).

## Nothing on the site goes out of date (owner instruction, 14 December 2026)
- "There should be something that always updates it... I don't want our site to ever look outdated."
- Anything that means NOW (the copyright year, "this year", a period) is read from the clock, never typed:
  `live.js` fills `[data-now="year"]` and keeps the © year right on every page and in all 50 languages.
- Anything that is a fact about our data (the backtest years, "Jan 2020 to Nov 2026") must match the files in
  `data/trades/`: when FTM MACHINE delivers a new month, CI fails until every page says the new range.
- The share price by year in the staff console shows the current year and says when its price is still missing.
- Test: .github/tests/dates-live.js. Never type a year that will change.

## Creating an account: the button first, the code second (owner instruction, 20 December 2026)
- "I don't even understand why are we using this code process for sign up. Normally it was they put in their email, then
  get a button to which they click and set their password." The welcome email carries BOTH, so the page leads with the
  button ("Tap Create my password in that email") and offers the code underneath. Never make the code the only way, and
  never open the keyboard on the code box.
- THE PAGE NEVER SHOWS WHAT FTM DID NOT DO: the sign-up panel opens only after `/api/v1/auth-email` has answered that the
  email really went out. A refused send says so on the form, with the Create button ready again; the code panel never
  opens for a send that failed. `auth-email` answers `sent: 'already'` instead of a bare `ok` when it is holding back a
  repeat, and `via` says which mailer took it.
- Limits that are per internet address lock out whole countries: in Nigeria, India and Indonesia thousands of people
  share one carrier address. The ceiling there is 60 account emails an hour; the guard that protects a stranger is 5 an
  hour to the SAME address. Never tighten a per-address limit without checking it against a shared carrier.
- Every account email is in the permanent record (`kind: member`, `what: account_email`) with the mailer that sent it, so
  "no email arrived" is answered from the record, not guessed at.
- Tests: .github/tests/signup-code.js, .github/tests/signup-e2e.js, .github/tests/email-fallback.js.

## STANDING ORDER: every screen, in plumb (owner 29 December 2026, from the iPad)
- "Design with precision ... things being in plumb with each other ... in the same measurement ... in the same line with
  the other box ... symmetric. Imagine you are building a house: the windows in the top floor are not going to be hanging
  on the left while the ones on the down floor are hanging diagonal." Measured that evening: on an iPad in landscape
  (1024 px) the My accounts card was cut off at its right edge; the Initial deposit box sat on a different line from
  "Updated just now"; a label said "Avg day win / avg day loss".
- EVERY change is looked at on the laptop (1366), the iPad both ways (1024x768, 820x1180, 768x1024) AND the phones (390,
  360) before it is pushed; a layout that is right on one of them is not done. Every test that measures a layout runs at
  the iPad widths too, not only laptop and phone.
- Things that sit side by side are on one line and the same height; nothing overlaps, nothing is cut by its box, no card
  is wider than its track (a two-column grid becomes one column before its second column is narrower than what it holds:
  the dashboard top is one column under 1180 px).
- Never a repeated word in a label: "Avg day win / loss", never "Avg day win / avg day loss". Say a thing once.
- Room between sections on a phone (owner 1 January 2027: "too jampacked, I have complained this a lot"): on phones
  every home-page section has 104 px above and below it (`--sec` at 760 px and under, the pricing band 72 px, prop and
  reviews the same as the rest), tablets 96-112 px. A section that gets its own padding rule must never fall back to
  the 52 px default; add it to the `--sec` list. Never pack sections closer on a phone than on a laptop.
- Every action a member takes answers on screen at once (29 Dec: Pause trading, Pause and close, Resume trading each
  show a line saying what was done and what happens now, in the member's language: `F.told` in ftm-app.js).
- Tests: .github/tests/hero-row.js, .github/tests/pause-told.js, .github/tests/phone-words.js.

## STANDING ORDER: whatever stops, we improvise (owner 29 December 2026)
- "There must always be an improvised strategy, always, with every service, with every person, with everything. You are
  telling me that we'll have to wait till ElevenLabs until we post. Never again." Every service FTM depends on has a
  fallback that is already built and tested, and a post is never skipped because a supplier is down.
- Voice: when ElevenLabs refuses (401, 402, 429, a server error), buildvid.py reads the line with the offline Kokoro voice
  on this machine (am_michael, the owner's pick of 29 December) through the same loudness and clarity checks, and prints
  VOICE FALLBACK. The models live in the scratchpad tts folder (kokoro-v1.0.onnx, voices-v1.0.bin; re-download from the
  kokoro-onnx releases on GitHub if the container is new). Second fallback: a caption-led video with music and no voice.
- Pictures: Runway out of credit = reuse the designs and photos already in social/videos and social/posts; never wait.
- Apply the same thinking to email (Resend down = the record keeps the mail and a retry sends it), payments (card down =
  transfer and crypto stay open) and the engine (a second machine, see the server brief of 29 December).

## STANDING ORDER: every post a different scene of life (owner 29 December 2026)
- "It's really boring that you post almost everything the same ... Everything connects to everything. So you can start
  from anything and then still lead it back to FTM. In 2027 I need real growth."
- Every video and every story starts from a DIFFERENT real-life scene and only then leads back to FTM: the year's end
  and what the year gave, New Year plans made in December, the January rent, a wedding, a first salary, a night shift, a
  market day, a graduation, a child's school fees, a father's question. Never two days with the same story, look, sound,
  layout or opening; the stories (statuses) never repeat a template two days running. social/plan/journey.json is the
  record; the evening batch reads the last 7 entries and must differ from all of them in scene AND format.
- TikTok (measured 29 December: 30-180 views on 1-4 December, 0 views every video since 23 December, 12 followers):
  ONE TikTok a day, the 18:12 video, no 20:30 clip and no second post; no percentage figure in the TikTok caption, title
  or opening frame (TikTok treats promised returns as a violation): the figure stays in the video's body and on the other
  networks; fresh hashtags every day; the account is a Business account from 29 December (link in bio works at once).
  Measure for 7 days before changing anything else.
- Ads for the Community Ads tab (owner: "so when we start wanting to post ads, we'll have a lot of ads there"): the
  evening batch makes one new ad every three days (social/tools/adslist.py lists them), each from a different scene.

## STANDING ORDER: the phone shows few words, the rest is behind a drop-down (owner 29 December 2026)
- "The area of the phone is really small. The wordings, the way we write in the laptop should not be the same way in
  the phone. Most of the wordings you write in the phone should have a drop-down button or a drop-down arrow. Customers
  do not have the time and interest to read all the blah blah blah. If it is information that must be there, then put
  it on a drop-down. Whoever is interested should click on the drop-down and read it." Measured reason: 15 of 35
  visitors never came back.
- On a phone every section shows its headline, its figure and its button. Explanations, lists of options, help text and
  anything a visitor does not need in order to act live behind a drop-down arrow (closed by default) or are cut.
- The trust engine first (owner: "especially in the trust engine ... you have to scroll 4 times" before a figure):
  account size and risk profile are ONE drop-down that shows the current choice ("$100,000 · Growth ▾"), never a
  wall of choices before the performance. Then the home page, the client area and the staff console.
- Benchmark Deriv and the established sites: short labels, one line, the detail one tap away.
- A laptop may show more, but the same discipline applies: precise, short, summarised.
- Test: .github/tests/phone-words.js (to be written with the first section): on 360 and 390 px no section above the fold
  of its own first screen carries more than a set number of words outside a drop-down.

## Nothing a member must read stands on every page (owner instruction, 20 December 2026)
- "Instead of just keeping it static there and especially on the phone, when you switch from different page to
  different page, because it is stuck there, that what if stuff, you don't even know if you're changing." A panel that
  repeats on every view makes the client area look frozen on a phone. An invitation comes FORWARD instead: the What if
  figure (`#wiPop`) opens by itself 10 seconds after a member without a plan enters the client area, again every 2
  minutes, and closes on Not now, the X, the backdrop or Escape. It never opens over another sheet, while a field is
  being typed in, or when the tab is in the background. Any future invitation follows this: a pop-up with a way out,
  never a fixture. Test: .github/tests/free-first-screen.js.
- On a phone the Dashboard row OPENS THE DASHBOARD and leaves its list shut (owner 2 January 2027: "I should only see
  the drop down when I click the drop down arrow"); only the arrow, with a finger-sized target of at least 46 px, opens
  the list, and the arrow, a choice or a tap elsewhere closes it. Test: .github/tests/phone-nav.js.

## Emails are short (owner 1 January 2027: "who do you expect to read that whole textbook you sent as a mail?")
- The monthly Letter is at most 120 words outside its figure table (`MAX_WORDS` in `api/_lib/letterAuto.js`): one
  sentence in, two on the month, at most three changes of one line each, one sentence out. Text over the limit is
  replaced by the short plain letter; a long automatic letter already written is rewritten short before it goes out.
- A letter nobody sent within two weeks of its time is closed, never sent weeks late (a November letter surfaced on
  1 January).
- Every greeting, result or letter FTM sends is read on a phone in twenty seconds; a celebration email starts with a
  picture that moves (the New Year fireworks, `email-fireworks.gif`, drawn by FTM itself). Tests:
  .github/tests/letter-auto.js, .github/tests/occasions.js.

## STANDING ORDER: the day in the world is in everything we make (owner 1 January 2027)
- "None of them carried the New Year vibe, this must not repeat. Our posts, stories, mails, song on website, etc. must
  always reflect what is happening in the world. We mix today's event, yesterday's history and what the future holds
  together." Measured: the 1 January posts and stories carried no New Year at all while the site's music and the
  greeting email did.
- Before ANY post, story, video, email or ad is written, read what the day is: `data/daymusic.json` through
  `api/_lib/daymusic.js` (`Day.today(date)`: the world days, the national days, the region), the news of that day
  (two reliable sources, social/plan/news.json) and what happened on that date in history. The piece opens with that,
  mixes today's event, yesterday's history and the future it points to, and only then leads back to FTM. A day with
  nothing in the calendar still has its news and its history; "nothing today" is never an answer.
- The New Year greeting of 2027 was sent but plain ("could have been better, next year do better"): every occasion
  email is designed for that occasion (its picture, its colours, its first line), never the standard shell with a new
  subject. Every greeting is sent on the day, by the job, never forgotten (`api/v1/occasion-cron`).
- Log the day's hook next to the scene in social/plan/journey.json, so the record shows the world day was used.

## STANDING ORDER: no paid subscriptions until FTM is profitable (owner 1 January 2027)
- "We are not paying ElevenLabs and many other subscriptions this period, until we are profitable. We must improvise
  and give the best we can." So: the offline Kokoro voice (am_michael) IS the voice of every video now, not a
  fallback; Runway is not topped up (designs, photos and motion from what we have); nothing is ever held back or
  skipped because a paid service is off, and no job asks the owner to pay an invoice. Owner items about these
  invoices are closed on the to-do list. Make the free tools sound and look their best: loudness, clarity, pacing
  and music as in the 3 December model.

## STANDING ORDER: FTM greets every member on every day the world celebrates (owner 1 January 2027)
- "No one got any Happy New Year message from FTM, which is exactly against the orders I gave to you... FTM must be
  sensitive to seasons, to times, to news, to events... always you begin with the particular event happening... and
  then look for a way to link it to FTM... this will never repeat itself again."
- `api/_lib/occasions.js`, daily job `/api/v1/occasion-cron` (09:07 Berlin, catch-up 12:13): it reads what today is
  from the same world calendar as the site's music (`data/daymusic.json`, 207 countries). A world day (New Year,
  Christmas, Epiphany, Easter, Eid, Diwali, the Lunar New Year, Workers' Day: kept by 8 countries or more) is emailed
  to every confirmed member; a national day to the members of that country (the country they signed up from,
  `ftm_cc`, until Know Your Customer gives `kyc_cc`). Days of remembrance are never greeted. Birthdays stay in
  `api/_lib/birthdays.js`.
- EVERY greeting starts with the day ("Happy New Year, Ada!") and then leads back to FTM with real figures: on New
  Year's Day what FTM MACHINE did last year (the master account's year from the December letter, the seven-year
  record) and what the new year holds; on other days the month so far when in profit. Never a promise, never
  "free", no money amounts.
- One email per person per occasion per year (`occasions/<year>.json`), in the member's language, resumable. A new
  kind of day the owner names gets its words in `WORDS` and a line in the test, in the same commit.
- Test: .github/tests/occasions.js.

## STANDING ORDER: every member hears from FTM at least once a week (owner 20 December 2026)
- "Every single person, be it a sub, an end customer, auto trading, whichever person, every single email that has
  signed up or logged in FTM, we should always find a way to reach them minimum every week. Okay, something somehow
  should cause an email to happen to them." And: "basically almost every single thing one does should receive an email
  with respect to that action."
- NOTHING IS APPROVED IN SILENCE. The moment shares in FTM are registered in someone's name, that person is
  congratulated by email and sent to FTM shares in the client area (`api/_lib/shareMail.js`, called from
  `person_shares` in `api/v1/staff.js`). This was found missing on 20 December: a founding member was approved and
  heard nothing ("This is very bad, very very bad"). Every future approval, seat, place or state a person is given
  adds its email in the same commit as the code that grants it.
- The weekly sweep: `api/v1/reach-cron` (daily, 08:37 UTC) reads who the week result already reached
  (`results/own-week-<date>.json`) and writes to everybody else once that week, with FTM MACHINE's own week and what
  changed on FTM (`api/_lib/reach.js`, list `reach/week-<date>.json`). So a member is written to once a week by one of
  the two, never by both, and the people with no account of their own - who get no result email, because there are no
  figures of theirs to send - are no longer the people who never hear from us.
- Every email FTM sends a member is in the permanent record, so "nothing arrived" is answered from the record.
- Still to add on top of this floor: a reminder to finish Know Your Customer (it needs one engine read per member, so
  it belongs in its own job, not in the sweep).
- Test: .github/tests/reach-weekly.js.

## Never say "free" (owner instruction, 23 November 2026)
- FTM is not chasing a free market. No post, caption, slide, story, video, voice line, cover or first comment says "free" ("free account", "start free", "free to watch", "watch free"…).
- Say instead: "Tap the link in our bio to create your account", "Create your account · link in bio", "Watch every FTM trade", "Every trade shown".

## Posting without waiting (owner instruction, 24 November 2026)
- Every video is still sent to the owner first. If he has not answered 2 hours before its posting time, it goes out as planned: schedule it then (or schedule it right away and hold/change it if he asks before then). His "hold" or changes always win.

## Evening batch (owner 26 Nov 2026)
- Metricool posting can need the owner's Allow tap, and he is busy in the day. So every post for tomorrow that does not depend on the 6 p.m. data (09:30 video, 13:00 video, 5 stories, their Telegram send_laters) is built and scheduled in ONE sitting by the evening batch job at 21:37 Berlin. The morning, midnight and 11:31 jobs only fill what is missing. The 6 p.m. result is the only daytime posting.

## Votes, not written questions (owner instruction, 23 November 2026)
- Add a C option whenever some people fit neither A nor B (owner 23 Nov: "Nvidia: sold in fear / held on" also needs "C: wasn't in the market"); answers stay at most 23 characters.
- People don't write comments; they tap. Every post asks ONE A-or-B question that fits the day (e.g. "A: one big win, then big losses · B: small wins that add up"), never an open written question.
- LinkedIn: a real poll (linkedinData type poll, 2 options of at most 30 characters, duration THREE_DAYS) as its own post 30 minutes after the 18:00 video, once a day, which shows the live % per answer.
- Instagram, Facebook, TikTok, YouTube: the first comment is the A/B vote ("Vote with one tap 👇 🅰️ … 🅱️ … Reply 🅰️ or 🅱️"), and the closing slide/end card carries the same "A or B?" line. Real poll stickers with live % exist only in Instagram/Facebook stories and cannot be added through Metricool's API.
- One video per post time everywhere (09:30, 13:00, 18:00): no story repost of the same video at 09:35 or 13:05.

## Images and scripts (owner instruction, 22 November 2026)
- Every 09:30 and 13:00 video uses ChatGPT's realistic images (mixed with our own animation is fine, but always with his images). For every script, write a brief file in social/briefs/ (script + numbered image prompts: same characters, 9:16, no text/logos, calm top 20% and bottom 30%, FTM colours) and send it to the owner, who gets the images from ChatGPT. The 18:00 results need no images.
- The 13:00 video (owner 23 Nov): storytelling of today's reality — news, statistics, a website feature (compare chart, trust engine, calendar, affiliate programme) — through different people (youth, old people, mothers, workers…), never the same format twice; built on FTM's ideology with real figures. 09:30 = eye-opening education with FOMO that welcomes people to FTM. Both always end with a call to action.
- Voices (owner 25 Nov 2026, replaces 22 Nov): every video uses ElevenLabs voices (key in the environment's network secrets), never the owner's or his wife's recordings and no longer Kokoro. ALWAYS MIX: several characters in one video with different accents (Nigerian, Indian, Asian, Kenyan/South African, American, British…), never the same cast twice in a row; the cast list is social/plan/voices.json. In the script a line "Ify: …" is spoken by that person (buildvid.py); NARRATOR=<cast name> for unnamed lines. Before posting, transcribe the finished video and read it back; run social/tools/audiocheck.py: it must say clean. Look at the frames too (phone screens, text, end card centred).
- Energy (owner 27 Nov: "the voices are sluggish, slow, boring; how do you make sales with this tempo?"): every voice line is fast and lively (buildvid.py: ElevenLabs speed 1.15, style 0.6, stability 0.32); write short, punchy lines; never a slow, flat read.
- ONE voice (owner 1 Dec 2026, replaces "always mix" and the cast rotation): every line of every video is spoken by Jon (social/plan/voices.json, American), the voice the owner picked from the November video ("every single trade is on our website"), until a better voice is found. Read naturally: VOICE_MODEL=eleven_v3 VOICE_STAB=0.0 VOICE_TAGS=0 (no [excited] tags, they made the others sound awkward), short exclamations in the text, ad mix (buildvid.py VO_AD=1, the default: presence, compression, music under the voice, -11 LUFS).
- Loud and persuasive (owner 1 Dec: "the voiceover is just so calm... you need to be alive, compelling, persuading, convincing, loud, like advertisement videos"): Jon reads like a real ad: VOICE_MODEL=eleven_v3 VOICE_STAB=0.0, short exclamations, and the finished video mastered loud (ffmpeg loudnorm I=-11 TP=-1). Never a calm, flat read. Never another voice (owner 1 Dec, repeated): buildvid.py forces Jon for every line.
- Pronunciation (owner 23 Nov: "where Nvidia lives" was read with a long i): words with two pronunciations (lives, live, close, read, lead, wind, tear, minute, record, present…) are checked by buildvid.py, which prints the sounds the voice will use and stops on a known wrong reading. Reword the line ("home of Nvidia") rather than risk it; the speech-to-text check cannot hear a wrong pronunciation.
- Ideas: the owner gives the idea when he can; when he cannot, we create the idea ourselves (fresh every time, never repeating an angle such as "busy shift workers"), write the brief, he gets the images from ChatGPT, we build it with our voices.

## Every post different, every audience reached (owner instruction, 22 November 2026)
- No two posts alike: post 2 must differ from post 1 in hook, story, look and angle, while keeping FTM's principles, logic, ideology and doctrine.
- Rotate the target audience: people who trade themselves (traders), working people, busy people, people not working (students, at home, retired), people struggling with trading, emotional traders (fear, revenge, greed), families/couples, sceptics who want proof. Speak to ONE of them per video, in their words and their situation, and name them in the hook ("Stop scrolling if you trade gold and keep moving your stop…").
- Faceless videos can reach millions: win with the hook (first second), a real story, real figures and clean sound. Log each post's audience and angle in social/plan/journey.json so the next one is different.

## Why FTM exists: the 09:30 content pillars (owner and his wife, 22 November 2026)
Every 09:30 video takes ONE of these and tells it through a fresh, concrete scenario (there are 100 ways to tell each):
1. Time: most people cannot be in the market 24 hours. They are working, sleeping, cooking, shopping, with family; the market moves without them and the chance is gone.
2. Emotion: when people do trade, fear and greed decide. A loss makes them want to "win it back" (revenge trading); a win makes them overconfident.
3. System: even calm people fail with a bad strategy or poor execution (late entries, no stop, moving targets).
FTM MACHINE answers all three: it is in the market around the clock, has no emotions, and follows fixed, tested rules.

## Creative variety and the day's news (owner instruction, 23 November 2026)
- Every 09:30 video, 13:00 couple video and story follows social/plan/playbook.md: a different format each time (news reaction, POV, myth vs fact, quiz, texting, countdown, honest loss day…), never the same format as the last 7 posts; a different sound style each time (finbed styles drive, lofi, news, cinema, bright); 21–40 s; one viewer named in the first 1.5 s.
- Relate to the day: the evening job checks the day's market and money news and ties one real item to FTM's pillars (time, emotion, system). Only facts confirmed by two reliable sources, with the source; never an intraday move as a close; never an invented number. Verified items go in social/plan/news.json.
- Learn from our numbers: every Monday pull Metricool analytics and write what worked into the playbook.

## Percentages only on social media (owner instruction, 23 November 2026)
- Our social media posts never show money amounts ($, €): not in captions, slides, videos, stories or covers. Open trades (floating), closed trades, day/week/month results and the account are shown as percentages only, e.g. "Open trades right now: +0.52%", never "+$579.43".
- Each closed trade's % = its result on the balance at that moment (start balance = end balance − the day's results), chained; the trades of a day chain to exactly the day's %. social/tools/render.js does this.

## Centred, always a call to action (owner instruction, 23 November 2026, repeated)
- Every post, slide, story, cover and video frame is laid out in the CENTRE of the screen: never text at the top with an empty middle and bottom. Check a frame of each before posting.
- Every post and story ends with a clear call to action (e.g. "Tap the link in our bio", "Create your account · link in bio", "Follow for 6 p.m."). No quiet posts without one.
- Lines break at the sentence, never inside one (owner 23 Nov): each sentence or figure group stays on one line ("Every trade shown." / "8 profit days, 7 loss days."), never a lone word or number at a line end. social/tools/storyvid.js puts the gold part of a title or headline on its own line and shrinks it to fit; check every frame for this before posting.
- Old pre-made picture stories are never posted: each story slot gets that day's video story from social/tools/stories.py; if it cannot be made in time, the slot stays empty (draft) rather than posting an old picture.

## Profit days and loss days (owner instruction, 21 November 2026)
- Say "profit days" and "loss days" (and "loss weeks"), never "good days / bad days" or "green days / red days", in every post, caption, story, video, slide and ad from now on.

## Precision (owner instruction, 21 November 2026, repeated)
- Things that sit side by side line up exactly: buttons, headings and bottom edges of cards in one row are on one straight line (horizontal or vertical), on the site and in the client area. Test: .github/tests/aligned-buttons.js.
- A page refresh always starts at the top of the page, even after jumping to a menu section.

## Phone first (owner instruction, 1 December 2026)
- Most people visit on their phone. Every change is checked on phone (390 px and a small 360 px phone) as carefully as on laptop before it is pushed; a layout that only works on laptop is not done.
- And on every language, not only English (15 Dec 2026): a translated label is often much longer, so buttons wrap instead of running out of their card, the top bar shrinks instead of pushing the menu button off the screen, and anything laid out in equal columns uses `minmax(0,1fr)`. Sliding marks (the gold mark on the risk profiles) must follow the text direction in Arabic, Farsi, Hebrew and Urdu. Test: .github/tests/fits-every-language.js.

## Sound and video (owner instruction, 1 December 2026)
- No line ends alone (17 Dec 2026): no heading, button, label or figure may put its last word on a line by
  itself on a phone. Headings that sit on the edge are given room (a smaller clamp at 360-430 px) or bound with a
  non-breaking space; a label that still wraps is rewritten shorter. Test: `.github/tests/phone-lines.js` (360 px and
  390 px, the home page and 13 client-area views: no sideways scroll, nothing past its box, no lone last word).
- The music follows the day (owner 17 December 2026, replaces "one song" below): "We will have the anthem of every country...
  a song related to it will be playing on the background of the website. If it's a day that we have so many powerful things
  happening around the world... then the homepage can have song of one, the client area can have song of one." FTM knows what
  every day is in the world (`data/daymusic.json`, rebuilt by `social/tools/daymusic.js` from the public holidays of all 207
  countries) and plays the piece that belongs to it: `api/_lib/daymusic.js` gives the home page the biggest thing about that
  day, the client area the second and the other pages the third. The pieces are FTM's own synthesis
  (`social/tools/daysong.py`, `sound/day/*.mp3`), one per musical region of the world and one per occasion, each as quiet and
  calm as the FTM song: NEVER an anthem recording and never a borrowed melody, so there is nothing to licence. A real anthem
  may be added as a piece of its own, one country at a time, only where its music is out of copyright. On a day the calendar
  carries nothing, the FTM song plays. The owner switches it in FTM staff > Technicals (follow the day, one piece always, his
  own song, or only the FTM song). Test: .github/tests/day-music.js.
- The FTM song itself is still sound/site.mp3, made with social/tools/calmbed.py (own synthesis, copyright-free), quiet (-24 LUFS file, played at half volume). Sound is ON by default (owner 1 Dec, late: "default when you come to the website"): sound.js starts it at once where the browser allows sound, otherwise softly at the visitor's first tap or click anywhere (most browsers allow no sound before that), the speaker button (bottom right, above the chat button) turns it off and remembers it, it plays in the client area too (owner 2 Dec 2026), and slow or data-saver connections get no autoplay. Test: .github/tests/site-sound.js.
- Pictures may become living videos (the investment banner: social/tools/investvid.js). Keep them short seamless loops, muted (the site music plays), lazy-loaded, with a poster.

## Design first, figures fit (owner instruction, 10 November 2026)
- Long figures (big balances, many digits) must never stretch or break a box or the layout. They shrink to fit; when shrunk, tapping them opens the full figure large in a small pop-up (class fz-on, #fzModal). Apply this everywhere.
- After every change, check laptop and phone (and small phones) before publishing.

## Money or % everywhere (owner instruction, 1 December 2026)
- Every client-area figure in money can also be shown in %, as the person chooses: one shared switch (localStorage ftm_unit, F.setUnit) shown in each money card's header next to the period choice (F.unitMount ids) and in the dashboard hero. A new card with money figures gets the switch and a check in .github/tests/unit-switch.js.
- A trade's % is its result on the balance just before it closed (F.tradePct, the same base as seg); groups chain those. Never a second formula.

## Charts explain themselves (owner instruction, 10 November 2026)
- Every chart, bar, pie or drawing in the client area shows its details on hover (tap on phones): date, money, %, trades. New charts must do the same (data-tip on each part, or a crosshair), and get a check in .github/tests/charts-hover.js.

## Real reviews replace sample reviews (owner instruction, 6 December 2026)
- "For every real review we get, we take out one fake on our site, until they are all real people." The review band on the homepage (#reviewMarquee) keeps 30 cards: each real review (a card with class rv-real, data-real, five Trustpilot stars, the person's own words unchanged, first name + initial, flag after the name, and a link to that review on Trustpilot) replaces one sample card, in both halves of the looping band. Add the removed name to REMOVED in .github/tests/real-reviews.js so it never comes back.
- Remove first the samples that describe FTM wrongly (broker, spreads, deposits, demo account, learning material).

## No refunds, no guarantees (owner instruction, 12 November 2026)
- Subscriptions are not refundable. FTM makes no satisfaction guarantee or "promise" of any kind. This is final and is not to be argued or discussed, on the site, in Ask here, or in proposals.

## Reminders for the owner
- The owner's open to-do list lives in social/plan/owner-todo.md.
- Every step we ask the owner to do, and every idea that needs him, goes on that list at once (owner 25 Nov: "always add them to my list so I don't forget"). Show it (✅ done, ⬜ open) at the end of every round of work with the owner, and tick an item only when he says it is done (owner 24 Nov: "I always want to see them").
