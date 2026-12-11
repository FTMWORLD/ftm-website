# Posting plan, 18 to 24 December 2026

Written 11 December. The autopilot (social/plan/auto/) covers 4 to 17 December. This file covers the week
after it runs out, so nothing falls into a gap on 18 December.

## The day, as the standing orders now stand

| Time | What | Where it comes from |
|---|---|---|
| 09:30 | One story video: a person, a situation, one figure at the end | the brief for that day, `social/briefs/<date>-0930.md` |
| 18:12 | Mon–Fri: ONE trust engine fact from the seven years | `social/plan/trust-facts.json`, first unused id, logged there |
| 18:00 | **Saturday 19 Dec only:** the week's result, last Sat 18:00 to this Sat 18:00 | built live by the Saturday job, never pre-written |
| 20:30 | TikTok only, ~15 s, one counted-up trust engine fact + vote + signature | `social/tools/autovid.py` from `social/plan/auto/<date>-2030.json` |

There is **no 13:00 post**. The slot was switched off for good on 8 December. The seven 13:00 stories that had
been written for this week are not thrown away: they are in `social/briefs/reserve/<date>-spare.md` and can be
used as a 09:30 story on any day a fresh idea is short.

## The 09:30 stories for the week

| Date | Day | Story | Audience | Pillar |
|---|---|---|---|---|
| 18 Dec | Fri | Your 2027 resolutions | people planning their new year | system |
| 19 Dec | Sat | see `social/briefs/2026-12-19-0930.md` | — | — |
| 20 Dec | Sun | see `social/briefs/2026-12-20-0930.md` | — | — |
| 21 Dec | Mon | see `social/briefs/2026-12-21-0930.md` | — | — |
| 22 Dec | Tue | see `social/briefs/2026-12-22-0930.md` | — | — |
| 23 Dec | Wed | see `social/briefs/2026-12-23-0930.md` | — | — |
| 24 Dec | Thu | see `social/briefs/2026-12-24-0930.md` | — | — |

Every one of them obeys the 8 December rules: the first frame is a person or a real scene with one spoken
line, never a figure on a navy slide; one idea per video; no line longer than about nine words; Jon only;
a new picture or movement at least every 1.5 seconds; the caption opens with the phrase a person would type;
the signature at the end.

## What the owner has to send

Each 09:30 story needs 2 or 3 realistic ChatGPT images, 9:16, no text and no logos, calm top 20% and
bottom 30%, FTM colours, the same person across the images of one video. The prompts are at the bottom of
each brief under **Images**.

- 18 Dec `2026-12-18-0930-01 … 03`
- 19 Dec `2026-12-19-0930-01 … 03`
- 20 Dec `2026-12-20-0930-01 … 03`
- 21 Dec `2026-12-21-0930-01 … 03`
- 22 Dec `2026-12-22-0930-01 … 03`
- 23 Dec `2026-12-23-0930-01 … 02`
- 24 Dec `2026-12-24-0930-01 … 03`

Without them the evening batch falls back to our own animation, which is weaker.

## What happens by itself

From 18 December the evening batch builds and schedules the next day's 20:30 TikTok clip, and the weekday
18:12 fact post, the same way the autopilot did. The Saturday job owns 19 December at 18:00 and replaces that
day's fact posts with the week's real result; it never creates a second post beside them.
