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

# Owner 19 Dec: "around the middle of the video... show buys and sells, how much you made from buy trades and how much
# from sell trades... or the pair we traded". The week's own closed trades, grouped exactly as social/tools/render.js
# groups them: start balance = end balance - every result in the window, then each trade's % on the balance at that
# moment, chained inside its group. Percentages only: no money, no lot size, no entry time, never the whole list.
NICE = {'XAUUSD': 'Gold', 'BTCUSD': 'Bitcoin', 'USTEC': 'US Tech 100', 'NAS100': 'US Tech 100',
        'USDJPY': 'USD/JPY', 'HK50': 'Hang Seng 50', 'HSI': 'Hang Seng 50'}
wdays = [c[0] for c in wk]
rows, endbal = [], float(R['balance'])
for d in wdays:
    if d == day:
        rows += [dict(r) for r in (R.get('rows') or [])]; continue
    src_d = os.environ.get('DAYJSON_' + d.replace('-', ''))
    txt = open(src_d).read() if src_d else urllib.request.urlopen(
        'https://www.ftmwealthnation.com/api/v1/community?dayresult=%s&preview=1' % d, timeout=60).read().decode()
    rows += [dict(r) for r in (json.loads(txt).get('rows') or [])]
rows.sort(key=lambda r: r['c'])
bal = endbal - sum(float(r['pl']) for r in rows)
side = {'BUY': [1.0, 0], 'SELL': [1.0, 0]}
grp = {}
for r in rows:
    pl = float(r['pl']); pct = pl / bal * 100 if bal else 0.0; bal += pl
    dirn = r['d'].upper()
    side[dirn][0] *= 1 + pct / 100; side[dirn][1] += 1
    k = (NICE.get(r['s'], r['s']), dirn)
    g = grp.setdefault(k, [1.0, 0]); g[0] *= 1 + pct / 100; g[1] += 1
SIDE = {k: {'n': v[1], 'pct': round((v[0] - 1) * 100, 2)} for k, v in side.items()}
MKTS = sorted(({'market': k[0], 'dir': k[1], 'n': v[1], 'pct': round((v[0] - 1) * 100, 2)}
               for k, v in grp.items()), key=lambda m: -m['pct'])
lead = SIDE['SELL'] if SIDE['SELL']['pct'] >= SIDE['BUY']['pct'] else SIDE['BUY']
sideword = 'sells' if lead is SIDE['SELL'] else 'buys'
other = SIDE['BUY'] if lead is SIDE['SELL'] else SIDE['SELL']
otherword = 'buys' if sideword == 'sells' else 'sells'
_ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
_TENS = {2: 'twenty', 3: 'thirty', 4: 'forty', 5: 'fifty', 6: 'sixty', 7: 'seventy', 8: 'eighty', 9: 'ninety'}
def nword(n):
    n = int(n)
    if n < 20: return _ONES[n]
    t, o = divmod(n, 10)
    return _TENS[t] + ('-' + _ONES[o] if o else '')
# the screen keeps the market's full name; the voice drops the number in it ("US Tech 100" -> "US Tech")
spoken = lambda m: re.sub(r'\s+\d+$', '', m)
print('side %s | markets %s' % (SIDE, MKTS[:3]))
say = lambda v: ('plus ' if v > 0 else 'minus ' if v < 0 else '') + re.sub(r'\.', ' point ', '%.2f' % abs(v)) + ' percent'
key = 'comeback-' + day

scenes = [['hold', 'Most people switch it off right here.'],
          ['climb', 'FTM MACHINE changed nothing. Same rules. No emotions.'],
          ['week', 'This week: %s! From %s to %s this month.' % (say(wkpct), say(lowpct), say(mtd))],
          ['side', '%s %s. %s %s. The %s carried the week.' % (
              nword(lead['n']).capitalize(), sideword, nword(other['n']).capitalize(), otherword, sideword)],
          ['mkts', '%s. One set of rules.' % ', '.join(spoken(m['market']) for m in MKTS[:3])],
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
s = s.replace('/*__SIDE__*/{BUY:{n:0,pct:0},SELL:{n:0,pct:0}}', json.dumps(SIDE))
s = s.replace('/*__MKTS__*/[]', json.dumps(MKTS))
s = s.replace('window.WEEKPCT || 0', 'window.WEEKPCT || %s' % wkpct).replace('window.MTD || 0', 'window.MTD || %s' % mtd).replace('window.FLOAT || 0', 'window.FLOAT || %s' % flo)
scn = os.path.join(root, 'videos', 'assets', 'scn-%s.js' % key); open(scn, 'w').write(s)
print('low %s on %s | week %s | month %s | open %s | best day %s' % (lowpct, low[0], wkpct, mtd, flo, best))
env = dict(os.environ, APPLAUSE=os.environ.get('APPLAUSE', 'week:0.9'), VO_TEMPO=os.environ.get('VO_TEMPO', '1.08'),
           VO_TEMPO_BY=os.environ.get('VO_TEMPO_BY', 'sig:1.0,cta:1.03,auto:1.05'),
           STYLE=os.environ.get('STYLE', 'cinema'))
subprocess.run(['python3', os.path.join(root, 'tools', 'buildvid.py'), key, scn, '112', '2'], check=True, env=env)
print('ok', os.path.join(root, 'posts', 'v2', 'vid-%s.mp4' % key))
