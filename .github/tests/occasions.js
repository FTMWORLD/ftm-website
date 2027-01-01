// FTM greets its members on the days the world celebrates (owner 1 January 2027): a world day (New Year, Christmas,
// Eid, Diwali, Lunar New Year) goes to every confirmed member, a national day to the members of that country; the
// greeting comes first and then leads back to FTM (last year's real figures on New Year's Day); one email per person
// per occasion per year; days of remembrance are never greeted. Run: node .github/tests/occasions.js
const path = require('path'); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
(async () => {
  const files = {};
  const strip = h => String(h).replace(/<(head|style|script)[\s\S]*?<\/\1>/gi, '').replace(/<div style="display:none[\s\S]*?<\/div>/i, '').replace(/<[^>]+>/g, ' ').replace(/&#\d+;/g, '').replace(/\s+/g, ' ');
  const admin = { auth: { admin: { updateUserById: async () => ({}) } }, storage: { from: () => ({ download: async p => files[p] ? { data: { text: async () => files[p] } } : { error: { message: 'nf' } }, upload: async (p, b) => { files[p] = b.toString(); return { error: null }; } }) } };
  const O = require(path.join(__dirname, '../../api/_lib/occasions.js'));
  const conf = '2026-01-01T00:00:00Z';
  const users = [
    { id: 'a', email: 'ada@x.com', email_confirmed_at: conf, user_metadata: { full_name: 'Ada Obi', ftm_cc: 'NG' } },
    { id: 'b', email: 'ben@x.com', email_confirmed_at: conf, user_metadata: { ftm_cc: 'DE' } },
    { id: 'c', email: 'cy@x.com', user_metadata: { ftm_cc: 'NG' } }
  ];
  const mails = []; const send = async m => { mails.push(m); };
  const at = d => Date.parse(d + 'T10:00:00Z');
  // the calendar
  const ny = O.todays(at('2027-01-01'));
  ok(ny.list.some(x => x.kind === 'newyear' && !x.cc), '1 January is a New Year greeting for everyone');
  ok(O.todays(at('2027-12-25')).list.some(x => x.kind === 'noel'), '25 December is Christmas');
  const oct = O.todays(at('2027-10-01')).list.find(x => x.kind === 'nat' && x.cc && x.cc.indexOf('NG') !== -1);
  ok(!!oct && /Independence/.test(oct.day), '1 October is Independence Day for the members from Nigeria');
  ok(!O.todays(at('2027-11-11')).list.some(x => /remembrance|armistice/i.test(x.day)), 'a day of remembrance is never a greeting');
  // New Year: last year's figures from the December letter, greeting first, then FTM
  files['letters/index.json'] = JSON.stringify({ items: [{ id: 'ltr001a', month: '2026-11', status: 'sent' }, { id: 'ltr002b', month: '2026-12', status: 'scheduled' }] });
  files['letters/ltr002b.json'] = JSON.stringify({ id: 'ltr002b', month: '2026-12', figs: { month_pct: 2.28, ytd_pct: 41.5, trades: 181 } });
  files['letters/ltr001a.json'] = JSON.stringify({ id: 'ltr001a', month: '2026-11', figs: { month_pct: 1.1, ytd_pct: 38.3, trades: 150 } });
  let r = await O.run(admin, { now: at('2027-01-01'), users, send });
  ok(r.sent === 2 && mails.some(m => m.to === 'ada@x.com') && mails.some(m => m.to === 'ben@x.com') && !mails.some(m => m.to === 'cy@x.com'), 'on 1 January every confirmed member is greeted, an unconfirmed one is not');
  const m = mails.find(x => x.to === 'ada@x.com'), txt = strip(m.html);
  ok(/Happy New Year from FTM/.test(m.subject) && /Happy New Year, Ada!/.test(txt), 'the subject and the first line are the greeting, with the first name');
  ok(txt.indexOf('Happy New Year, Ada!') < txt.indexOf('How FTM MACHINE did in 2026') && /\+41\.50%/.test(txt) && /2026/.test(txt), 'the greeting comes first, then what FTM MACHINE did last year, with the real year figure from the December letter');
  ok(!/\b181 trades|\b331 trades/.test(txt) || /every trade/.test(txt), 'a year without all twelve letters shows no trade count it cannot add up');
  ok(!/\b\d+ trades\b/.test(txt), 'ten months of letters missing: no invented trade count');
  ok(/email-fireworks\.gif/.test(m.html) && require('fs').existsSync(path.join(__dirname, '../../email-fireworks.gif')), 'the fireworks flash at the top of the New Year email, from a picture FTM serves itself');
  ok(txt.split('Open my client area')[0].split(/\s+/).length < 120, 'the whole greeting is under 120 words');
  ok(/What 2027 holds/.test(txt) && /Open my client area/.test(txt) && /Invest today, secure tomorrow\./.test(txt) && /#0b1640/i.test(m.html) && /email-logo\.png/.test(m.html), 'then what the new year holds, the button and the FTM footer');
  ok(!/guarantee|promise|free/i.test(txt.split('Open my client area')[0]), 'no promise, no guarantee, never "free" in the greeting');
  r = await O.run(admin, { now: at('2027-01-01') + 3600e3, users, send });
  ok(r.sent === 0 && mails.length === 2, 'a second run the same day sends nothing again');
  // a national day reaches only that country, and leads back to FTM with the month so far when in profit
  mails.length = 0; r = await O.run(admin, { now: at('2027-10-01'), users, send, mtd: 3.4 });
  ok(r.sent === 1 && mails[0].to === 'ada@x.com' && /Independence Day/.test(mails[0].subject), 'on 1 October only the member from Nigeria gets the Independence Day greeting');
  const t2 = strip(mails[0].html);
  ok(/Happy Independence Day, Ada!/.test(t2) && /FTM MACHINE keeps working/.test(t2) && /\+3\.40%/.test(t2), 'the greeting first, then FTM MACHINE at work and the month so far');
  mails.length = 0; r = await O.run(admin, { now: at('2027-12-25'), users, send, mtd: -1.2 });
  ok(r.sent === 2 && !/%/.test(strip(mails[0].html)), 'Christmas goes to everyone; a month in loss shows no figure');
  // the cron is on the schedule
  const crons = require(path.join(__dirname, '../../vercel.json')).crons || [];
  ok(crons.filter(c => c.path === '/api/v1/occasion-cron').length >= 1, 'the daily greeting job is scheduled in vercel.json');
  console.log(fails ? 'OCCASIONS BROKEN (' + fails + ')' : 'OCCASIONS OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('BROKEN ' + e.stack); process.exit(1); });
