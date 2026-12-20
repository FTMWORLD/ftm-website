"""The December comeback figures, in one place.

Every video that tells the comeback story reads its numbers from here, so the percent chaining exists once
(owner 9 Nov 2026: one shared function feeds every view, never a second formula). The chaining is exactly the
one social/tools/render.js uses: start balance = end balance minus every result in the window, then each
trade's result on the balance at that moment, chained inside its group.

  from comeback_data import compute
  D = compute('2026-12-19')     # DAYJSON / DAYJSON_<YYYYMMDD> in the environment replace the live reads
"""
import json, os, re, urllib.request, datetime as dt

API = 'https://www.ftmwealthnation.com/api/v1/community?dayresult=%s&preview=1'
NICE = {'XAUUSD': 'Gold', 'BTCUSD': 'Bitcoin', 'USTEC': 'US Tech 100', 'NAS100': 'US Tech 100',
        'USDJPY': 'USD/JPY', 'HK50': 'Hang Seng 50', 'HSI': 'Hang Seng 50'}
_ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
_TENS = {2: 'twenty', 3: 'thirty', 4: 'forty', 5: 'fifty', 6: 'sixty', 7: 'seventy', 8: 'eighty', 9: 'ninety'}


def nword(n):
    n = int(n)
    if n < 20: return _ONES[n]
    t, o = divmod(n, 10)
    return _TENS[t] + ('-' + _ONES[o] if o else '')


def say(v):
    """A percentage as Jon should read it: 'plus seven point eight eight percent'."""
    return ('plus ' if v > 0 else 'minus ' if v < 0 else '') + re.sub(r'\.', ' point ', '%.2f' % abs(v)) + ' percent'


def spoken(m):
    """The screen keeps the market's full name; the voice drops the number in it ('US Tech 100' -> 'US Tech')."""
    return re.sub(r'\s+\d+$', '', m)


def _day(day, main=False):
    src = os.environ.get('DAYJSON') if main else os.environ.get('DAYJSON_' + day.replace('-', ''))
    if src: return json.loads(open(src).read())
    return json.loads(urllib.request.urlopen(API % day, timeout=60).read().decode())


def compute(day):
    R = _day(day, main=True)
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

    # Owner 19 Dec: "around the middle of the video... show buys and sells, how much you made from buy trades and how
    # much from sell trades... or the pair we traded". The week's own closed trades, grouped exactly as render.js
    # groups them. Percentages only: no money, no lot size, no entry time, never the whole list.
    rows, endbal = [], float(R['balance'])
    for d in [c[0] for c in wk]:
        rows += [dict(r) for r in ((R if d == day else _day(d)).get('rows') or [])]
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
    return {'R': R, 'cal': cal, 'cum': cum, 'low': low, 'lowpct': lowpct, 'lowday': lowday, 'mtd': mtd, 'flo': flo,
            'wk': wk, 'wkpct': wkpct, 'best': best, 'days_back': (to - lowday).days, 'trades': len(rows),
            'SIDE': SIDE, 'MKTS': MKTS, 'lead': lead, 'other': other, 'sideword': sideword, 'otherword': otherword}
