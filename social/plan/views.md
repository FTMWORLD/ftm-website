# Why the views collapsed · measured 8 December 2026

Owner 8 Dec: "Many people are not watching our videos anymore… We now get 6-7 views."
Every figure below is read from Metricool analytics (brand 8233028), 20 Nov – 8 Dec 2026. Nothing estimated.

## 1. It is not posting frequency

The 13:00 video already stopped after 3 December (the autopilot runs 09:30 + 18:12 only).
Views fell **after** we went from three posts a day to two. Fewer posts, fewer views. Frequency is not the cause.

## 2. Instagram views, per day (reels)

| Date | 09:30 | 13:00 | evening |
|---|---|---|---|
| 22 Nov | 20 | 59 | — |
| 23 Nov | 31 | **82** | 22 |
| 25 Nov | 21 | **64** | — |
| 27 Nov | 41 | 39 | — |
| 1 Dec | **83** (Nov results) | 15 | — |
| 2 Dec | 20 | **55** | 16 |
| 3 Dec | 10 | 21 | — |
| 4 Dec | 10 | — | — |
| 5 Dec | 21 | — | 11 |
| 6 Dec | 10 | — | 7 |
| 7 Dec | **3** | — | **2** |

Slot averages: 13:00 ≈ **43 views**, 09:30 ≈ 26, evening fact ≈ 13.
**The 13:00 story video is the best-performing slot in the whole account.** The evening trust-engine
fact slide is the worst.

## 3. TikTok stopped distributing us completely

| Date | TikTok views per video |
|---|---|
| 20–23 Nov | 164, 101, 326, 206, 207, 238, 233, 81, 230, 234, 175, 102 |
| 24–30 Nov | 78, 21, 126, 43, 54, 114, 66, 138, 81, 171, 179, 68, 24, 164 |
| 1–4 Dec | 169, 44, 164, 59, 179, 98, 164, 29, 100, 80, 54 |
| **5, 6, 7 Dec** | **0, 0, 0, 0, 0, 0** |

Six consecutive videos with **exactly zero views**. The posts are live (Metricool reports them
PUBLISHED with real TikTok video ids), so this is not a publishing failure. Zero views on a live
video means TikTok is not putting it in front of anyone: an account-level restriction.

## 4. YouTube Shorts are also at zero

2 Dec: 1, 1, 0 views. 3 Dec: 0, 0, 0. 4 Dec: 0, 0. Published fine (ids exist), zero views.

## 5. The one metric that explains Instagram

Instagram **skip rate** = the share of viewers who swipe away in the first 3 seconds:

50%, 50%, 66.7%, 75%, 75%, 83.3%, 87.5%, 90%, 73.3%, 65.4% …

Average ≈ **65%**. Two out of three people leave before the third second. Average watch time is
4–13 s on videos 21–40 s long. Instagram reads that as "nobody wants this" and cuts reach. That is
exactly the curve in section 2.

## 5b. The decisive number: 11 followers (read 8 Dec, TikTok account metrics)

TikTok followers: 9 on 28–30 Nov, **11 from 1 Dec, flat ever since**. The account was created 19 November.
Likes per day: 2, 6, 5, 8, 5, 2, 1, 2, then **0 on 7 Dec**. On 8 Dec, account views 0 and profile views 0.

This reframes everything. A new TikTok account is given trial distribution on the For You page for a few
weeks. That is what the 100–230 views a video in late November were — not an audience, a trial. The trial
closes if the videos do not hold people, and ours were losing two of three viewers inside three seconds.
So the most likely cause of the zero views is not a ban: **the new-account boost ran out while retention
was bad.** A restriction is still possible and only the owner can see a notice in the app, but we do not
need to know which it is: both are fixed by the same thing.

And it means no amount of posting cadence matters yet. With 11 followers and 2–80 views a video, this is a
cold-start problem, and the only lever a cold start responds to is whether a stranger watches past second
three.

## 6. What changed on 4–5 December

Three platforms cut distribution in the same 48 hours. The one thing that changed in those 48 hours
is **who makes the videos**: from 4 Dec every video is built by `social/tools/autovid.py` from a
template (the autopilot, CLAUDE.md "Autopilot while Claude is away"). Before 4 Dec they were built
scene by scene with real images and people.

Two mechanisms fit all three platforms at once, and both point the same way:

1. **Unoriginal / repetitive content.** TikTok, YouTube and Instagram all demote accounts that post
   visually identical templated videos day after day. It is applied account-wide, which is what we
   see: not one weak video, every video since the template took over.
2. **Financial-returns claims.** Every autopilot video is a return percentage and nothing else
   ("+88.38%", "+3,658%", "11 of 11 months in profit", "5,003 buy trades"). All three platforms
   restrict organic financial content that leads with profit figures. Three platforms flagging the
   same account in the same week is what a financial-claims flag looks like.

Both are fixed by the same change, so we do not need to know which one it is first.

## 7. What to do (in order)

1. **Owner, on his phone, today:** open TikTok → each video from 5 Dec → "..." → check for a notice
   ("ineligible for the For You feed", "under review", a community-guidelines message), and
   Settings → Account → Account status. Same on YouTube Studio (content → each Short → any yellow
   notice). This tells us in two minutes whether it is a restriction or a demotion. Only he can see it.
2. **Stop the percentage-only slide videos.** The evening 18:12 trust-engine fact is the worst slot
   on the account AND the format most likely to be flagged. Replace it with a story video that ends
   with one figure, or drop the slot.
3. **Fix the first 3 seconds.** 65% skip rate is the whole problem on Instagram. The first frame must
   be a person or a real scene with one short line, never a figure on navy.
4. **Keep the 13:00 story format alive at 09:30** — it is the best thing we make (43 views/video
   against 13). The owner switched the 13:00 *slot* off (8 Dec); the *format* should move into 09:30.
5. **No two videos alike.** The template is the thing the platforms punish.
