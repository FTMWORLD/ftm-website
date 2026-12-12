# Hashtags: the rule and what is still outstanding

Owner instruction, 8 December 2026: every post carries **#FTMWealthNation** last, after the topic tags, plus topic
tags "chosen to fit THAT video, never one fixed block copied every day". No tag block is repeated two days running,
and no tag is used that does not describe the video, because the platforms demote irrelevant tags. Per platform:
Instagram at most 5 (3 topic + brand), TikTok 4-5 lower case, YouTube Shorts 3 + #shorts, Facebook 0-2 + brand,
LinkedIn 2-3 professional only, Telegram none. Each day's tags are logged in social/plan/journey.json.

## What was wrong (found 12 December 2026)

The autopilot posts for 4-17 December were built on 9 December - the day after that instruction - with ONE fixed
block on every day and all five networks:

- Instagram and TikTok: AutomatedTrading, Investing, MoneyTips, FinTech, FTMWealthNation, every single day
- YouTube: AutomatedTrading, Investing, FTMWealthNation, shorts, every day
- Facebook: the brand alone; LinkedIn: FinTech, Investing, brand, every day

The 20:30 TikTok clip plans for 10-17 December also ended with **#ftmmachine instead of the brand tag**. The
Metricool posts already scheduled carry the right brand tag, so nothing wrong published, but from 18 December the
evening batch builds those clips from these files and would have published the wrong tag.

## Done

- social/plan/auto/posts.json: per-day tags for 13-17 December on all five networks, each set matching that day's
  video, no block repeated on consecutive days, within every platform limit.
- social/plan/auto/2026-12-1[3-7]-2030.json: per-day topic tags and the brand tag corrected.
- The eleven Metricool posts for 13 December (5 at 09:30, 5 at 18:12, 1 at 20:30) updated in place - updates, never
  new posts; verified afterwards as exactly eleven, one per network per slot, media and covers unchanged.
- journey.json now logs each day's tags per network.

## Outstanding

The scheduled Metricool posts for **14, 15, 16 and 17 December still carry the old fixed block**. The captions in
posts.json are already correct, so each evening run only has to copy that day's captions onto its eleven scheduled
posts with updateScheduledPost (an update of the same post, never a second post - read getScheduledPosts for the
day first). 10-12 December are left as history: published, or published tonight with the correct brand tag.

From 18 December the evening batch writes the next day's captions itself: give each day its own tags at that point
and log them, rather than copying the previous day's block.
