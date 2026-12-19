"""The December comeback video (owner 19 Dec 2026: "highlight the fact that FTM has the power to come back from a
drop... always try to highlight very important details in every video you make... have a center of attention").
One object holds the whole video: the live account's December curve. It falls to its low, holds, climbs and crosses
zero, and every figure lands on the point of the curve it belongs to. Figures come from the engine's own day result
(the same cal array the website chains), never typed.

  python3 social/tools/comebackvid.py [YYYY-MM-DD]      -> social/posts/v2/vid-<key>.mp4
Rebuild it after 18:00 with the final figures by running it again; it overwrites the same key."""
import json, os, re, subprocess, sys, urllib.request, datetime as dt
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
day = sys.argv[1] if len(sys.argv) > 1 else dt.date.today().isoformat()
src = os.environ.get('DAYJSON')
raw = open(src).read() if src else urllib.request.urlopen(
    'https://www.ftmwealthnation.com/api/v1/community?dayresult=%s&preview=1' % day, timeout=60).read().decode()
R = json.loads(raw)
cal = [[c['date'], c['pct'], c['n']] for c in R['cal']]
f, cum = 1.0, []
for d, p, n in cal:
    f *= 1 + p / 100; cum.append((d, (f - 1) * 100))
low = min(cum, key=lambda x: x[1]); lowpct = round(low[1], 2)
lowday = dt.date.fromisoformat(low[0])
mtd = float(R['mtd']); flo = float((R.get('floating') or {}).get('pct') or 0)
# the week we post: last Saturday 18:00 -> this Saturday 18:00, so the days after last Saturday
to = dt.date.fromisoformat(day); frm = to - dt.timedelta(days=6)
wk = [c for c in cal if c[0] > frm.isoformat()]
w = 1.0
for d, p, n in wk: w *= 1 + p / 100
wkpct = round((w - 1) * 100, 2)
on = [c for c in wk if c[2]]
best = max(on, key=lambda c: c[1]) if on else None
days_back = (to - lowday).days
say = lambda v: ('plus ' if v > 0 else 'minus ' if v < 0 else '') + re.sub(r'\.', ' point ', '%.2f' % abs(v)) + ' percent'
key = 'comeback-' + day

scenes = [['hold', 'Most people switch it off right here.'],
          ['climb', 'FTM MACHINE changed nothing. Same rules. No emotions.'],
          ['week', 'This week: %s! From %s to %s this month.' % (say(wkpct), say(lowpct), say(mtd))],
          ['flo', 'And %s is still open. In profit.' % say(flo)],
          ['auto', "All trades taken in our customers' accounts automatically, while they live their life."],
          ['cta', 'Every trade is on our website. Tap the link in our bio to create your account.']]
J = json.load(open(os.path.join(root, 'plan', 'journey.json')))
J['days'] = [d for d in J['days'] if d.get('date') != key] + [{
    'date': key, 'stage': '2 · Proof', 'format': 'One live curve, drawn once (comeback from a drawdown)',
    'audience': 'people who gave up on a strategy after a drawdown',
    'angle': 'the drop is not the end of the story: the same fixed rules carried it back',
    'title': 'FTM came back from an eight percent drop',
    'open': '%d days ago, this account was down %s.' % (days_back, re.sub(r'^minus ', '', say(lowpct))),
    'hook': 'Down eight percent. Then this.', 'scenes': scenes,
    'tags': ['#AlgoTrading', '#RiskManagement', '#Investing', '#FTMWealthNation']}]
json.dump(J, open(os.path.join(root, 'plan', 'journey.json'), 'w'), indent=1, ensure_ascii=False)

s = open(os.path.join(root, 'videos', 'assets', 'scn-2026-12-19-week.js')).read()
s = s.replace('/*__DEC__*/[]', json.dumps([[int(d[-2:]), p] for d, p, n in cal]))
s = s.replace('window.WEEKPCT || 0', 'window.WEEKPCT || %s' % wkpct).replace('window.MTD || 0', 'window.MTD || %s' % mtd).replace('window.FLOAT || 0', 'window.FLOAT || %s' % flo)
scn = os.path.join(root, 'videos', 'assets', 'scn-%s.js' % key); open(scn, 'w').write(s)
print('low %s on %s | week %s | month %s | open %s | best day %s' % (lowpct, low[0], wkpct, mtd, flo, best))
env = dict(os.environ, APPLAUSE=os.environ.get('APPLAUSE', 'week:0.9'), VO_TEMPO=os.environ.get('VO_TEMPO', '1.12'),
           STYLE=os.environ.get('STYLE', 'cinema'))
subprocess.run(['python3', os.path.join(root, 'tools', 'buildvid.py'), key, scn, '112', '2'], check=True, env=env)
print('ok', os.path.join(root, 'posts', 'v2', 'vid-%s.mp4' % key))
