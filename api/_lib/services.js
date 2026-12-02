/* FTM services (owner 2 Dec 2026): every outside service FTM uses, paid ones first, then the ones that cost nothing.
   Shown to owners only, under Finance and services in the staff console. It names WHERE each key or login is kept,
   never the key itself. Update this list in the same commit whenever a service is added, changed or dropped. */
const ENV = 'Vercel → project ftm-website → Settings → Environment Variables';
const LIST = [
  // Paid
  { name: 'Vercel', use: 'Hosts the website, the customer login API and the daily jobs (emails, letter, results)', level: 'critical', plan: 'Pro', paid: true, cost: '$20 a month, more with traffic', key: 'Owner login at vercel.com. All website keys below live in ' + ENV },
  { name: 'Supabase', use: 'Customer logins, database and stored files (photos, staff files)', level: 'critical', plan: 'Pro', paid: true, cost: '$25 a month', key: 'Owner login at supabase.com; SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in ' + ENV },
  { name: 'Contabo server', use: 'Runs FTM MACHINE (the engine) and the copy accounts', level: 'critical', plan: 'Cloud VPS', paid: true, cost: 'About €33 a month', key: 'Owner login at contabo.com; server access is held by the FTM MACHINE session' },
  { name: 'Domain ftmwealthnation.com (Cloudflare)', use: 'Website address, DNS, and the lock in front of the engine API', level: 'critical', plan: 'Registrar at cost', paid: true, cost: 'About €10.50 a year', key: 'Owner login at cloudflare.com; CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET in ' + ENV },
  { name: 'Claude (claude.ai)', use: 'Claude: builds and runs the website, videos, posting and all scheduled jobs', level: 'critical', plan: 'Max', paid: true, cost: '$100–200 a month', key: 'Owner login at claude.ai. Work is saved in GitHub and continues after a pause (HANDOFF.md)' },
  { name: 'Anthropic API', use: 'The Ask here assistant on the website', level: 'critical', plan: 'Prepaid usage', paid: true, cost: 'About €20 a month', key: 'ANTHROPIC_API_KEY in ' + ENV },
  { name: 'Metricool', use: 'Posts every video to Instagram, Facebook, TikTok, YouTube and LinkedIn', level: 'important', plan: 'Starter', paid: true, cost: '€20 a month', key: 'Owner login at metricool.com; connected to Claude as a connector (claude.ai → Settings → Connectors)' },
  { name: 'ElevenLabs', use: "Jon's voice in every video", level: 'important', plan: 'Creator', paid: true, cost: '$22 a month', key: "Owner login at elevenlabs.io; the key is a network secret of Claude's cloud environment" },
  { name: 'Runway', use: 'Turns our pictures into moving video', level: 'important', plan: 'Standard + developer credits', paid: true, cost: '$15 a month + prepaid credits', key: "Owner login at runwayml.com; the developer key is a network secret of Claude's cloud environment" },
  { name: 'ChatGPT', use: 'Realistic pictures for the 9:30 and 1 p.m. videos', level: 'important', plan: 'Plus', paid: true, cost: 'About €23 a month', key: 'Owner login at chatgpt.com' },
  // Free or no monthly fee
  { name: 'Stripe', use: 'Card payments for every plan', level: 'critical', plan: 'Standard', paid: false, cost: 'No monthly fee; about 1.5% + €0.25 per payment', key: 'Owner login at stripe.com; STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in ' + ENV },
  { name: 'GitHub', use: 'Home of the website code, the automatic tests and the Telegram sending job', level: 'critical', plan: 'Free (public repository)', paid: false, cost: 'Free', key: 'Owner login at github.com (FTMWORLD); TELEGRAM_BOT_TOKEN in the repository secrets' },
  { name: 'Resend', use: 'Sends every FTM email: results, logins, letters, birthdays', level: 'critical', plan: 'Free', paid: false, cost: 'Free up to 3,000 emails a month (100 a day)', key: 'RESEND_API_KEY in ' + ENV },
  { name: 'Gmail ftmwebnation@gmail.com', use: 'Support inbox and backup email sending', level: 'important', plan: 'Free', paid: false, cost: 'Free', key: 'Owner login; SMTP_USER and SMTP_PASS in ' + ENV },
  { name: 'Google account ftm@ftmwealthnation.com', use: 'The FTM logo next to our emails in Gmail', level: 'optional', plan: 'Free', paid: false, cost: 'Free', key: 'Owner login' },
  { name: 'Phone notifications (web push)', use: 'Messages, likes, trades in profit and leaderboard alerts on phones', level: 'important', plan: 'Built into browsers', paid: false, cost: 'Free', key: 'VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in ' + ENV },
  { name: 'Telegram channel t.me/FTMstrategy', use: 'Every feed video and its poll', level: 'important', plan: 'Free', paid: false, cost: 'Free', key: 'Bot token only in the GitHub secret TELEGRAM_BOT_TOKEN; channel owned by the owner' },
  { name: 'Instagram', use: 'Reels, stories, carousels', level: 'important', plan: 'Business account', paid: false, cost: 'Free', key: 'Owner login; posting through Metricool' },
  { name: 'Facebook', use: 'Reels and posts', level: 'important', plan: 'Page', paid: false, cost: 'Free', key: 'Owner login; posting through Metricool' },
  { name: 'TikTok', use: 'Videos', level: 'important', plan: 'Personal account', paid: false, cost: 'Free', key: 'Owner login; posting through Metricool' },
  { name: 'YouTube', use: 'Shorts and long videos', level: 'important', plan: 'Channel', paid: false, cost: 'Free', key: 'Owner login; posting through Metricool' },
  { name: 'LinkedIn', use: 'Posts and the daily poll', level: 'important', plan: 'Profile', paid: false, cost: 'Free', key: 'Owner login; posting through Metricool' },
  { name: 'Trustpilot', use: 'Reviews from members ("Rate us on Trustpilot")', level: 'important', plan: 'Free', paid: false, cost: 'Free', key: 'Owner login at trustpilot.com (business page claimed 24 Nov)' },
  { name: 'Brevo', use: 'Older email list of sign-ups (kept in step)', level: 'optional', plan: 'Free', paid: false, cost: 'Free', key: 'BREVO_API_KEY in ' + ENV },
  { name: 'MT5 broker of the master account (IC Markets)', use: 'Where the FTM master account trades', level: 'critical', plan: 'Trading account', paid: false, cost: 'No fee (trading costs only)', key: 'Held by the FTM MACHINE session and the owner' },
  { name: 'Deriv partner', use: "FTM's partner and affiliate product", level: 'optional', plan: 'Affiliate', paid: false, cost: 'Free', key: 'Owner login at deriv.com' },
  { name: 'Price and exchange-rate feeds', use: 'Currency switch and Compare charts (Frankfurter, open.er-api, gold-api, Binance, Coinbase, Stooq)', level: 'optional', plan: 'Public', paid: false, cost: 'Free', key: 'No key needed' },
  { name: 'Google Fonts', use: 'The website fonts', level: 'optional', plan: 'Public', paid: false, cost: 'Free', key: 'No key needed' },
  { name: 'Video tools (ffmpeg, Playwright, Python)', use: 'Build, check and render every video and picture', level: 'important', plan: "Inside Claude's cloud environment", paid: false, cost: 'Free', key: 'No key needed' }
];
module.exports = { LIST };
