"""The comeback story with a face on it: the Instagram trial reel (owner 20 December 2026: "prepare another video
that we're going to make it the best that you can make").

Same figures as the Saturday video (social/tools/comeback_data.py, one source for the percent chaining), same one
object in the middle - the live account's December curve - but it opens on a real person and one spoken line,
because 65% of people leave inside three seconds when a video opens on a figure. The photographs are one person
through four moments: the shock, the giving up, the calm, and the question at the end.

  python3 social/tools/bestvid.py [YYYY-MM-DD]     -> social/posts/v2/vid-best-<day>.mp4
"""
import json, math, os, subprocess, sys, datetime as dt
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comeback_data import compute, nword, say, spoken

day = sys.argv[1] if len(sys.argv) > 1 else dt.date.today().isoformat()
D = compute(day)
cal, lowpct, lowday, mtd = D['cal'], D['lowpct'], D['lowday'], D['mtd']
wkpct, SIDE, MKTS, days_back = D['wkpct'], D['SIDE'], D['MKTS'], D['days_back']
lead, other, sideword, otherword = D['lead'], D['other'], D['sideword'], D['otherword']
# the voice rounds the way a person speaks, from the figure itself; the screen carries the exact number
near = lambda v: ('almost %s percent' % nword(math.ceil(abs(v)))) if abs(v) % 1 >= 0.5 else ('over %s percent' % nword(int(abs(v))))
key = 'best-' + day
lowtxt = '%d %s' % (lowday.day, lowday.strftime('%B'))

# one person, four moments (social/videos/assets/2026-11-24-1300: the same man in every frame)
SET = '2026-11-24-1300/2026-11-24-1300-%s.jpg'
PH = {'shock': SET % '04', 'done': SET % '05', 'worry': SET % '01', 'calm': SET % '06'}
VOTE = {'q': 'On %s you would have\u2026' % lowtxt, 'a': 'Taken your money out', 'b': 'Held on'}

# Short lines, one idea each (owner 8 Dec: no line longer than about nine words). What the screen already
# shows - the low, the month, the trade counts, "Every trade is on our website" - is not said again.
scenes = [
    # [id, what Jon says, what the caption shows] - the voice says a figure the way a person says it,
    # the caption carries the exact number, so neither is read as "plus 7 point 88 percent" on screen
    ['drop', '%s days ago it was down %s.' % (nword(days_back).capitalize(), near(lowpct)),
     '%s days ago it was down %.2f%%.' % (nword(days_back).capitalize(), abs(lowpct))],
    ['quit', 'This is where people stop.'],
    ['climb', 'FTM MACHINE felt nothing. Same rules.'],
    ['week', 'Last week: %s!' % say(wkpct), 'Last week: +%.2f%%' % wkpct],
    ['side', '%s %s. %s %s.' % (nword(lead['n']).capitalize(), sideword,
                                nword(other['n']).capitalize(), otherword),
     '%d %s. %d %s.' % (lead['n'], sideword, other['n'], otherword)],
    ['mkts', '%s.' % '. '.join(spoken(m['market']) for m in MKTS[:3]),
     '%s.' % '. '.join(m['market'] for m in MKTS[:3])],
    ['auto', "All trades taken in our customers' accounts automatically, while they live their life."],
    ['cta', 'Tap the link in our bio to create your account.'],
]
hook = 'You sold at the bottom before. Everyone has.'

J = json.load(open(os.path.join(root, 'plan', 'journey.json')))
J['days'] = [d for d in J['days'] if d.get('date') != key] + [{
    'date': key, 'slot': 'trial reel', 'stage': '2 · Proof',
    'format': 'A face, then the live curve (the comeback told as one person\u2019s moment)',
    'audience': 'anyone who has ever sold at the bottom',
    'angle': 'the drop is where people quit, and quitting is what makes a drop permanent',
    'title': 'You sold at the bottom. Everyone has.', 'open': hook, 'hook': hook, 'scenes': scenes,
    'vote': VOTE, 'sound': 'cinema', 'voice': 'Jon only, natural tempo per scene',
    'photos': '2026-11-24-1300 (one person, four moments)',
    'tags': ['#AlgoTrading', '#TradingPsychology', '#Investing', '#FTMWealthNation']}]
json.dump(J, open(os.path.join(root, 'plan', 'journey.json'), 'w'), indent=1, ensure_ascii=False)

s = open(os.path.join(root, 'videos', 'assets', 'scn-best-dec.js')).read()
s = s.replace('/*__DEC__*/[]', json.dumps([[int(d[-2:]), p] for d, p, n in cal]))
s = s.replace('/*__SIDE__*/{BUY:{n:0,pct:0},SELL:{n:0,pct:0}}', json.dumps(SIDE))
s = s.replace('/*__MKTS__*/[]', json.dumps(MKTS))
s = s.replace("/*__LOWDAY__*/''", json.dumps(lowtxt))
s = s.replace("/*__PH__*/{shock:'',done:'',worry:'',calm:''}", json.dumps(PH))
s = s.replace("/*__VOTE__*/{q:'',a:'',b:''}", json.dumps(VOTE, ensure_ascii=False))
s = s.replace('window.WEEKPCT || 0', 'window.WEEKPCT || %s' % wkpct).replace('window.MTD || 0', 'window.MTD || %s' % mtd)
scn = os.path.join(root, 'videos', 'assets', 'scn-%s.js' % key); open(scn, 'w').write(s)
print('low %s on %s | week %s | month %s | side %s | markets %s' % (lowpct, lowday, wkpct, mtd, SIDE, MKTS[:3]))

if not os.environ.get('NOCOVER'):
    cover = {'top': 'December 2026', 'title': 'You sold at<br><b>the bottom.</b>', 'sub': 'Everyone has',
             'tone': 'gold', 'bg': os.path.join(root, 'videos', 'assets', PH['shock'])}
    subprocess.run(['node', os.path.join(root, 'tools', 'render.js'), 'cover', json.dumps(cover),
                    os.path.join(root, 'posts', 'v2'), 'vid-' + key], check=True)
if os.environ.get('SCENES_ONLY'): print('scene file', scn); sys.exit()
env = dict(os.environ, APPLAUSE=os.environ.get('APPLAUSE', 'week:1.15'),
           VO_TEMPO=os.environ.get('VO_TEMPO', '1.08'),
           VO_TEMPO_BY=os.environ.get('VO_TEMPO_BY', 'sig:1.0,cta:1.02,auto:1.04,hook:1.0,quit:1.03'),
           VOICE_MODEL='eleven_v3', VOICE_STAB='0.0', VOICE_TAGS='0',
           STYLE=os.environ.get('STYLE', 'cinema'))
subprocess.run(['python3', os.path.join(root, 'tools', 'buildvid.py'), key, scn, '112', '2'], check=True, env=env)
print('ok', os.path.join(root, 'posts', 'v2', 'vid-%s.mp4' % key))
