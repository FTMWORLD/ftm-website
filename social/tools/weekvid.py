"""Animated, narrated weekly video (owner 20 Nov: like the newsroom week video, every day of the week shown, profit days and loss days).
python3 social/tools/weekvid.py week.json   (from social/tools/week.py)  -> social/posts/v2/vid-week-<to>.mp4"""
import json, sys, os, subprocess, datetime as dt
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = json.load(open(sys.argv[1]))
NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
days = [(dt.date.fromisoformat(x['date']), x) for x in W['days']]
week = [[NAMES[d.weekday()][:3], x['pct'], x['n']] for d, x in days]
said = lambda v: ('plus ' if v > 0 else 'minus ' if v < 0 else '') + ('%.2f' % abs(v)) + ' percent'
on = [(d, x) for d, x in days if x['n']]
best = max(on, key=lambda p: p[1]['pct']); low = min(on, key=lambda p: p[1]['pct'])
key = 'week-' + W['to']
scenes = [['week', 'Here is this week on FTM, day by day. Real numbers from the account.'],
          ['best', 'The best day was %s, %s, and the lowest was %s, %s.' % (NAMES[best[0].weekday()], said(best[1]['pct']), NAMES[low[0].weekday()], said(low[1]['pct']))],
          ['total', 'The week in total: %s, from %d closed trades' % (said(W['pct']), W['trades']) + ('' if W.get('mtd') is None else ', and %s so far: %s.' % (dt.date.fromisoformat(W['to']).strftime('%B'), said(W['mtd'])))],
          ['cta', 'Every trade is on our website. Tap the link in our bio to create your account, and follow for the last 24 hours on FTM at 6 p.m.']]  # owner 27 Nov: never claim every loss day is shown
J = json.load(open(os.path.join(root, 'plan', 'journey.json')))
J['days'] = [d for d in J['days'] if d.get('date') != key] + [{'date': key, 'stage': '2 · Proof', 'format': 'Weekly recap (newsroom, real figures)', 'title': 'This week on FTM',
             'open': '%s days, Saturday to Friday. Here is the week, day by day.' % ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][len(week)], 'hook': 'Our week, in numbers.', 'scenes': scenes}]
json.dump(J, open(os.path.join(root, 'plan', 'journey.json'), 'w'), indent=1, ensure_ascii=False)
src = open(os.path.join(root, 'videos', 'assets', 'scn-week7.js')).read().replace('/*__WEEK__*/[]', json.dumps(week))
scn = os.path.join(root, 'videos', 'assets', 'scn-%s.js' % key); open(scn, 'w').write(src)
subprocess.run(['python3', os.path.join(root, 'tools', 'buildvid.py'), key, scn, '104', '0'], check=True)
print('ok', os.path.join(root, 'posts', 'v2', 'vid-%s.mp4' % key))
