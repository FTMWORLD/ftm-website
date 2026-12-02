# RESUME HERE (written 2 Dec 2026, before a possible pause of the Claude subscription)

Start a cloud session on FTMWORLD/ftm-website and say: "continue from docs/RESUME-HERE.md". Read CLAUDE.md first, then HANDOFF.md section 00d.

## Live without Claude (runs by itself on Vercel / GitHub)
- Website, client area, staff console, trust engine, Ask here.
- Daily jobs in vercel.json: customer result emails (news-cron 16:05/17:05/18:05 UTC), monthly Letter (letter-cron), renewal reminders (renew-cron), birthday emails (birthday-cron 07:07 UTC), status alert, Brevo sync.
- Telegram sends run through the GitHub workflow .github/workflows/telegram.yml (only when a job dispatches it).

## Stops while Claude is paused, restarts by itself afterwards
Scheduled tasks on the owner's claude.ai account, firing into the FTM-WEB.COM session: stories 07:22, 13:00 video 11:31, 6 p.m. trust engine fact (one fact a day from social/plan/trust-facts.json; no daily results since 2 Dec), evening batch 21:37, midnight 9:30 video, Saturday weekly (profit weeks only, else a trust fact), daily review 13:47, sales loop every 4 h. No posts go out while paused.

## Shipped on 2 Dec 2026
Finance and services (all services, where each key lives: api/_lib/services.js); FTM board shareholders (api/_lib/board.js); birthday on the KYC page + birthday email; privacy company number 7309997 and contact email; price line "from 99€ for one month to 4,999€ for lifetime"; sale flag one line on phones; song fixes for phones (iPhone silent switch, button tap restarts a blocked song); music button inside the phone Activate bar; client-area scroll speed.

## Open items and the next step for each
1. Privacy page still shows 10 yellow lawyer notes (privacy.html, class "todo"). Next: owner sends the lawyer's final wording, or says "remove the notes" with the keeping periods for support messages and server logs; update privacy.html and all i18n/legal/*.json.
2. Shareholders: owner adds them in staff console → FTM board (or sends name, email, birthday).
3. Finance amounts and renewal dates: owner fills them in staff console → Finance and services.
4. Trustpilot review link to members, WhatsApp forwarding of videos, collaborators accepting 13:00 invites: owner, ongoing.
5. Meta ads, X, OpenAI key: parked (no budget).
6. "Your own return" (money-weighted) figure: owner says yes or no (social/plan/owner-todo.md item 13).
7. Website: ask the owner whether "no daily results" also applies to the Community feed's automatic daily result card (news-cron); today it still posts there.
8. Ideas queue: docs/sales-log.md "Open ideas" and docs/benchmark.md (next: "Where FTM MACHINE traded this quarter" on the trust engine).

## Repository visibility
FTMWORLD/ftm-website is public. Advice given to the owner on 2 Dec: keep it public for now (no keys or passwords are in it; private would use paid GitHub test minutes beyond 2,000 a month and break the raw.githubusercontent video links that Metricool and Telegram post from). Owner decides.
