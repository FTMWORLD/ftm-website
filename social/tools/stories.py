"""FTM daily stories (owner 21 Nov 2026): 5 own stories a day at 08:00, 10:30, 13:00, 15:30, 18:00 (owner 21 Nov: nothing at 20:00; built here), plus the
reposts of the feed posts (06:05 morning video, 23:00 day result built by the daily result job with storyvid.js). Every story is a 10 s video: centred, moving, music,
a real figure, FOMO and a call to action. Figures come from /api/v1/community?dayresult= (never typed by hand).
python3 social/tools/stories.py YYYY-MM-DD [out-dir]  -> <out>/story-D-0800|1030|1200|1530|2030.mp4
python3 social/tools/stories.py YYYY-MM-DD out-dir night '<dayresult json>'  -> <out>/day-D-story.mp4 (23:00 result story)"""
import sys, json, os, re, subprocess, datetime, urllib.request

D = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else 'social/posts/v3'
MODE = sys.argv[3] if len(sys.argv) > 3 else 'day'
HERE = os.path.dirname(os.path.abspath(__file__))
MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
EVE = D >= '2026-11-23'  # owner 22 Nov: from Mon 23 Nov the result post is at 6 p.m. (yesterday's full result)
WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']


def pc(v):
    return ('+' if v > 0 else '−' if v < 0 else '') + '%.2f%%' % abs(v)


def fetch(day):
    url = 'https://www.ftmwealthnation.com/api/v1/community?dayresult=' + day
    req = urllib.request.Request(url, headers={'User-Agent': 'ftm-social'})
    return json.load(urllib.request.urlopen(req, timeout=30))


def latest_before(d):
    day = datetime.date.fromisoformat(d)
    for k in range(1, 8):
        x = (day - datetime.timedelta(days=k)).isoformat()
        try:
            j = fetch(x)
            if j.get('ok') and j.get('trades', 0) > 0:
                return j
        except Exception:
            pass
    raise SystemExit('no posted day result in the last 7 days')


def render(cfg, out):
    env = dict(os.environ, NODE_PATH=os.environ.get('NODE_PATH', '/opt/node-tools/node_modules'))
    subprocess.run(['node', os.path.join(HERE, 'storyvid.js'), json.dumps(cfg), out], check=True, env=env)
    if os.environ.get('NOSIG') != '1':  # owner 1 Dec 2026: every story ends with the FTM signature
        sys.path.insert(0, HERE); import signature; signature.add(out)


def month_facts(j):
    cal = j.get('cal') or []
    return {'trades': sum(c.get('n', 0) for c in cal), 'green': sum(1 for c in cal if c.get('pct', 0) > 0),
            'red': sum(1 for c in cal if c.get('pct', 0) < 0)}


BRAND = [
    {'kicker': 'Portfolio · 2020 to 2026', 'hook': 'Five markets. <b>One account.</b>', 'big': '+132,410%', 'bigTone': 'gold',
     'bigLabel': 'Growth profile · full backtest', 'title': '7 of 7 years profitable. <b>Every trade on the trust engine.</b>', 'cta': 'Open every trade'},
    {'kicker': 'Your money', 'hook': 'Your money never <b>leaves your account.</b>', 'title': 'FTM MACHINE trades on your own broker account, in your name.',
     'chips': ['Pause any time', 'Every trade shown'], 'cta': 'Tap the link in our bio'},
    {'kicker': 'Around the clock', 'hook': 'Markets move <b>at 3 a.m.</b>', 'title': 'FTM MACHINE doesn\'t sleep. <b>You can.</b>',
     'chips': ['Gold', 'Bitcoin', 'US Tech 100', 'USD/JPY', 'Hang Seng 50'], 'cta': 'Tap the link in our bio'},
    {'kicker': 'Built for', 'hook': 'Nurses, pilots, drivers, <b>parents.</b>', 'title': 'Too busy to watch the markets? <b>FTM is built for you.</b>',
     'cta': 'Create your account'},
    {'kicker': 'Your account', 'hook': 'Watch it all <b>before you start.</b>', 'title': 'The live account, every trade, every day. <b>In your account.</b>',
     'chips': ['No card needed', 'One tap'], 'cta': 'Open your account'},
    {'kicker': 'Transparency', 'hook': 'Every trade. <b>Every day. Public.</b>', 'title': 'Every trade is on our website. <b>Nothing hidden.</b>',  # owner 27 Nov: never claim every loss day is posted
     'cta': 'Open your account'},
    {'kicker': 'How it works', 'hook': '3 steps. <b>About 10 minutes.</b>', 'title': 'You stay in control. <b>Pause any time.</b>',
     'chips': ['1 · Create your account', '2 · Connect your broker', '3 · FTM MACHINE trades'], 'cta': 'Start with step 1'},
    {'kicker': 'Community', 'hook': 'Meet people <b>running FTM MACHINE.</b>', 'title': 'Leaderboard, chat and every result. <b>Inside your account.</b>',
     'cta': 'Join in one tap'},
    {'kicker': 'Every evening' if EVE else 'Every night', 'hook': 'Today at <b>6 p.m.</b>' if EVE else 'Tonight at <b>11 p.m.</b>', 'title': ('Yesterday\'s real result, every single trade. ' if EVE else 'Today\'s real result, every single trade. ') + '<b>Follow so it finds you.</b>',
     'cta': 'Follow + link in bio'},
]


MYTHS = [  # owner 23 Nov 2026: more formats; every fact here is true and shown on the website
    ('You must watch the charts all day.', 'It watches. <b>You watch the result.</b>'),
    ('You send your money to a platform.', 'It stays in <b>your own broker account.</b>'),
    ('Once it starts, you can\'t stop it.', '<b>One tap pauses it.</b> Any time.'),
    ('It\'s only for traders.', 'It is for <b>people with no time.</b>'),
    ('You only see results after you pay.', '<b>Every trade is open to watch.</b>'),
    ('One good month proves a strategy.', '<b>7 of 7 years</b> profitable, 2020–2026.'),
    ('Automated trading never has a loss day.', 'It does. <b>Every trade is on our website.</b>'),  # owner 27 Nov: never "we post every loss day"
]
POVS = [
    ('POV: you\'re asleep and <b>Bitcoin moves at 3 a.m.</b>', 'FTM MACHINE was awake. <b>Every trade shown.</b>'),
    ('POV: you lost a trade and want it <b>back right now.</b>', 'That\'s revenge trading. <b>FTM MACHINE has no feelings.</b>'),
    ('POV: you check the app at lunch and the <b>move already happened.</b>', 'FTM MACHINE was there when it started.'),
    ('POV: you moved your stop <b>"just this once".</b>', 'FTM MACHINE never moves its stop. <b>Fixed rules.</b>'),
    ('POV: payday, and you don\'t know <b>where to start.</b>', 'Watch a live account first. <b>Every trade shown.</b>'),
    ('POV: the market opens in Tokyo <b>while you sleep in Berlin.</b>', 'FTM MACHINE trades 5 markets, <b>24/7.</b>'),
]
SOUNDS = ['drive', 'lofi', 'news', 'cinema', 'bright']


def pick(lst, o, k=0):
    return lst[(o + k) % len(lst)]


def day_set(d):
    # owner 2 Dec 2026: no daily, weekly-so-far or month-so-far results on social media (only the Saturday weekly and the monthly
    # results on the 1st). The two proof stories show trust engine facts (7 years on real ticks) instead, taken from the facts the
    # 6 p.m. posts already used (social/plan/trust-facts.json), so a story never spends a fact before its 6 p.m. post.
    dt = datetime.date.fromisoformat(d)
    TF = json.load(open(os.path.join(HERE, '..', 'plan', 'trust-facts.json')))
    byid = {x['id']: x for x in TF['facts']}
    seen = []
    for u in TF.get('used', []):
        if u['id'] in byid and u['id'] not in seen and u.get('date', '9999') < d: seen.append(u['id'])
    if len(seen) < 2: seen = [x['id'] for x in TF['facts'][:3]]
    od0 = dt.toordinal()
    # The pair moves on by a whole step each day. With a step of one, a day's first fact was the day before's
    # second, so every day repeated a figure from yesterday. That was invisible while the 6 p.m. posts kept
    # adding facts to "used", and obvious from 25 December, when those posts stopped and the list froze. The
    # step is the smallest that shares no divisor with the pool and is neither 1 nor one less than the pool,
    # so the stories walk every fact in turn and no figure follows itself a day later. A pool of 4 or 6 has no
    # such step; it keeps the old behaviour, and the guard above never lets the pool fall below 3.
    # The day takes the next PAIR of facts, not the next fact. With a step of one, a day's first fact was the
    # day before's second, so every day repeated a figure from yesterday - invisible while the 6 p.m. posts
    # kept adding to "used", obvious from 25 December when those posts stopped and the list froze. Pairs are
    # (0,1), (2,3), (4,5) ..., so two days running can never share a figure, whatever the pool.
    n = len(seen)
    pr = (od0 % max(1, n // 2)) * 2
    f1, f2 = byid[seen[pr]], byid[seen[(pr + 1) % n]]
    # owner 2 January 2027 ("congested and packed"): the label under a figure is a few words, never the whole fact sentence
    def short(f):  # the short label lives in trust-facts.json ('short'); the sentence is for captions and the 6 p.m. post
        return f.get('short') or ' '.join(re.split(r'[:;.]', f['fact'])[0].split()[:6])
    s11 = {'kicker': 'Trust engine', 'hook': 'Tested on <b>real market ticks:</b>', 'big': f1['figure'], 'bigTone': 'up',
           'bigLabel': short(f1), 'title': 'Every trade is on <b>our website.</b>', 'cta': 'Tap the link in our bio', 'seed': dt.day * 3 + 1}
    s17 = {'kicker': 'Trust engine', 'hook': 'Fixed rules. <b>7 years tested.</b>', 'big': f2['figure'], 'bigTone': 'up',
           'bigLabel': short(f2), 'title': 'Every trade is on <b>our website.</b>', 'cta': 'Tap the link in our bio', 'seed': dt.day * 3 + 2}
    o = datetime.date.fromisoformat(d).toordinal() * 3
    br = []
    for k in range(3):
        b = dict(BRAND[(o + k) % len(BRAND)]); b['seed'] = dt.day * 5 + 3 + k; br.append(b)
    od = datetime.date.fromisoformat(d).toordinal()
    my, fa = pick(MYTHS, od)
    myth = {'kicker': 'Myth vs fact', 'hook': 'Heard this <b>before?</b>', 'myth': my, 'fact': fa, 'theme': 'night', 'cta': 'Open the facts', 'seed': dt.day * 5 + 11}
    ph, pt = pick(POVS, od)
    pov = {'kicker': 'POV', 'hook': ph, 'title': pt, 'theme': 'navy', 'cta': 'Tap the link in our bio', 'seed': dt.day * 5 + 13}
    quiz = {'kicker': 'Quick question', 'hook': 'What decides <b>your trades?</b>', 'opts': ['My feelings', 'Fixed rules'],
            'title': 'FTM MACHINE: <b>fixed rules only.</b>', 'theme': 'gold', 'cta': 'Tap the link in our bio', 'seed': dt.day * 5 + 17}
    try:
        news = json.load(open(os.path.join(HERE, '..', 'plan', 'news.json'))).get(d)
    except Exception:
        news = None
    s17['theme'] = 'gold'
    first = dict(news, seed=dt.day * 5 + 19) if news else (myth if od % 2 else pov)
    mid = myth if (od % 2 == 0 and not news) else quiz  # 2 Dec 2026: on odd days 08:00 was already the myth, so 13:00 repeated it
    # Slots (owner 22 Nov 2026, and 8 Dec: the 13:00 post is off for good): 08:00, 10:30, 12:00, 15:30, 20:30.
    # 13:00 and 18:00 belong to the feed videos, so a story is never built for them.
    plan = [('0800', first), ('1030', s11), ('1200', mid), ('1530', s17), ('2030', pov if (news or od % 2) else br[0])]
    # owner rule: no two stories in a row with the same theme (5 Dec 2026: the quiz and the trust engine story were both gold)
    TH = ['navy', 'paper', 'night', 'gold']
    for i in range(1, len(plan)):
        prev, cur = plan[i - 1][1].get('theme', 'navy'), plan[i][1].get('theme', 'navy')
        if cur == prev:
            nxt = plan[i + 1][1].get('theme', 'navy') if i + 1 < len(plan) else None
            plan[i][1]['theme'] = next(t for t in TH if t not in (prev, nxt))
    # stories job: the warm sounds afro and house in at least 2 of the 5, never two neighbours with the same sound
    w0 = od % 2; warm = {w0: 'afro' if od % 4 < 2 else 'house', w0 + 3: 'house' if od % 4 < 2 else 'afro'}
    used = None
    for i, (slot, cfg) in enumerate(plan):
        if not cfg.get('sound'):
            snd = warm.get(i) or SOUNDS[(od + i * 2) % len(SOUNDS)]
            if snd == used: snd = SOUNDS[(SOUNDS.index(snd) + 1) % len(SOUNDS)] if snd in SOUNDS else 'drive'
            cfg['sound'] = snd
        used = cfg['sound']
    return plan


def night(d, j):
    dt = datetime.date.fromisoformat(d); mon = MON[dt.month - 1]; fl = j.get('floating') or {}
    if j.get('trades', 0) == 0:
        cal = j.get('cal') or []; best = max(cal, key=lambda c: c.get('pct', 0)) if cal else None
        Y = j.get('when') == 'yesterday'  # owner 22 Nov: 18:00 post = yesterday's result
        cfg = {'kicker': ('No trades yesterday · %d %s' if Y else 'No trades today · %d %s') % (dt.day, mon[:3]), 'hook': 'Not every day <b>needs a trade.</b>',
               'big': pc(j['mtd']) if j.get('mtd') is not None else '0 trades', 'bigTone': 'up' if (j.get('mtd') or 0) >= 0 else 'down',
               'bigLabel': mon + ' so far on FTM', 'title': 'FTM MACHINE waits for its setups. <b>Waiting is part of the plan.</b>'}
        if best and best.get('pct', 0) > 0:
            bd = datetime.date.fromisoformat(best['date']); cfg['chips0'] = ['Best day: %s (%d %s)' % (pc(best['pct']), bd.day, mon[:3])]
    else:
        Y = j.get('when') == 'yesterday'; L24 = j.get('when') == 'last24'
        cfg = {'kicker': 'Last 24 hours on FTM' if L24 else ('Yesterday on FTM · %d %s' if Y else 'Today on FTM · %d %s') % (dt.day, mon[:3]), 'hook': 'The last 24 hours:' if L24 else ('Yesterday\'s result:' if Y else 'Today\'s result:'), 'big': pc(j['pct']),
               'bigTone': 'up' if j['pct'] >= 0 else 'down', 'bigLabel': '%d trades · every one shown' % j['trades'],
               'title': (('Small wins add up. <b>%s so far: %s</b>' if 0 <= j['pct'] < 0.5 else '%s so far: <b>%s</b>') % (mon, pc(j['mtd']))) if j.get('mtd') is not None else ''}  # owner 23 Nov: the words fit the day
    chips = cfg.pop('chips0', [])
    if fl.get('n') and (fl.get('pct') or 0) > 0:  # owner 23 Nov: open trades only when in profit
        chips.append('Open trades: %s' % pc(fl.get('pct', 0)))  # owner 23 Nov: percentages only on social media
    chips.append('Swipe the post for every trade' if j.get('trades', 0) else 'Swipe the post for the numbers')
    chips = chips[:2]
    cfg.update({'chips': chips, 'cta': 'Tap the link in our bio', 'seed': dt.day * 3 + 4})
    return cfg


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if MODE == 'night':
        j = json.loads(sys.argv[4]) if len(sys.argv) > 4 else fetch(D)
        out = os.path.join(OUT, 'day-%s-story.mp4' % D); render(night(D, j), out); print(out)
    else:
        for slot, cfg in day_set(D):
            out = os.path.join(OUT, 'story-%s-%s.mp4' % (D, slot)); render(cfg, out); print(out)
