"""The December comeback video (owner 19 Dec 2026: "highlight the fact that FTM has the power to come back from a
drop... always try to highlight very important details in every video you make... have a center of attention").
One object holds the whole video: the live account's December curve. It falls to its low, holds, climbs and crosses
zero, and every figure lands on the point of the curve it belongs to. Figures come from the engine's own day result
(the same cal array the website chains), never typed.

  python3 social/tools/comebackvid.py [YYYY-MM-DD]      -> social/posts/v2/vid-<key>.mp4
Rebuild it after 18:00 with the final figures by running it again; it overwrites the same key."""
import json, os, re, subprocess, sys, datetime as dt
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comeback_data import compute, nword, say, spoken

day = sys.argv[1] if len(sys.argv) > 1 else dt.date.today().isoformat()
D = compute(day)
cal, low, lowpct, mtd, flo = D['cal'], D['low'], D['lowpct'], D['mtd'], D['flo']
wkpct, best, days_back = D['wkpct'], D['best'], D['days_back']
SIDE, MKTS, lead, other = D['SIDE'], D['MKTS'], D['lead'], D['other']
sideword, otherword = D['sideword'], D['otherword']
print('side %s | markets %s' % (SIDE, MKTS[:3]))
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
if os.environ.get('SCENES_ONLY'): print('scene file', scn); sys.exit()
env = dict(os.environ, APPLAUSE=os.environ.get('APPLAUSE', 'week:0.9'), VO_TEMPO=os.environ.get('VO_TEMPO', '1.08'),
           VO_TEMPO_BY=os.environ.get('VO_TEMPO_BY', 'sig:1.0,cta:1.03,auto:1.05'),
           STYLE=os.environ.get('STYLE', 'cinema'))
subprocess.run(['python3', os.path.join(root, 'tools', 'buildvid.py'), key, scn, '112', '2'], check=True, env=env)
print('ok', os.path.join(root, 'posts', 'v2', 'vid-%s.mp4' % key))
