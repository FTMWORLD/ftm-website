"""Telegram on autopilot (owner 3 Dec 2026: "everything should run automatically without me"). Run by .github/workflows/telegram-auto.yml.
  python3 social/tools/tgauto.py sched     posts every entry of social/plan/telegram-schedule.json that is due and not posted yet
  python3 social/tools/tgauto.py results   Saturday 18:00: the week when in profit; 1st: the month when in profit (owner 9 Dec 2026: no daily results)
DRY=1 prints instead of posting. The bot token comes only from the GitHub secret TELEGRAM_BOT_TOKEN (env TOKEN)."""
import os, sys, json, time, datetime, subprocess, urllib.request, urllib.parse
from zoneinfo import ZoneInfo
BER = ZoneInfo('Europe/Berlin')
CHAT = os.environ.get('CHAT', '@FTMstrategy')
DRY = os.environ.get('DRY') == '1'
SITE = os.environ.get('SITE', 'https://www.ftmwealthnation.com')
def nowb():
    t = os.environ.get('MODE_NOW')
    return datetime.datetime.fromisoformat(t).replace(tzinfo=BER) if t else datetime.datetime.now(BER)
def nowu(): return nowb().astimezone(datetime.timezone.utc)
LINK = SITE + '/?start=tg'
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def api(method, data):
    if DRY: print('DRY', method, json.dumps(data)[:400]); return {'message_id': 0}
    tok = os.environ.get('TOKEN', '')
    if not tok: sys.exit('The secret TELEGRAM_BOT_TOKEN is not set.')
    req = urllib.request.Request('https://api.telegram.org/bot' + tok + '/' + method, data=urllib.parse.urlencode(data).encode())
    try: r = json.load(urllib.request.urlopen(req, timeout=90))
    except urllib.error.HTTPError as e: r = json.load(e)
    if not r.get('ok'): raise RuntimeError(method + ' failed: ' + str(r.get('description')))
    return r['result']

def video(url, cap):
    if DRY: print('DRY sendVideo', url, cap[:200]); return
    subprocess.run(['curl', '-sSfL', '--retry', '3', '-o', 'v.mp4', url], check=True)
    out = subprocess.run(['curl', '-sS', '--retry', '2', 'https://api.telegram.org/bot' + os.environ['TOKEN'] + '/sendVideo',
                          '--form-string', 'chat_id=' + CHAT, '--form-string', 'caption=' + cap[:1024],
                          '--form-string', 'supports_streaming=true', '-F', 'video=@v.mp4;type=video/mp4'], capture_output=True, text=True)
    r = json.loads(out.stdout or '{}')
    if not r.get('ok'): raise RuntimeError('sendVideo failed: ' + str(r.get('description')))

def poll(q, opts):
    if q and len(opts) >= 2:
        time.sleep(2); api('sendPoll', {'chat_id': CHAT, 'question': q[:300], 'options': json.dumps([{'text': o[:100]} for o in opts[:10]]), 'is_anonymous': 'true'})

def get(path):
    for k in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(SITE + path, headers={'User-Agent': 'ftm-telegram-auto'}), timeout=60))
        except Exception as e: err = e; time.sleep(10)
    raise RuntimeError('site read failed: %s %s' % (path, err))

# GitHub starts scheduled runs late, sometimes by hours (6 Dec: the 06:40 run started 15:57 UTC), so a run never owns a fixed window:
# every run posts what is due now or within the next 65 minutes, up to 10 hours late, and the list of posted ids (kept between runs in
# the workflow cache, file SENT) makes sure nothing goes out twice (6 Dec: the 18:00 video went out at 19:31 and again at 22:56 UTC).
SENT = os.environ.get('SENT', os.path.join(root, '.tg-sent.json'))
def sent():
    try: return set(json.load(open(SENT)))
    except Exception: pass
    # first run without a list: everything already past counts as posted, so nothing old is sent again
    cut = nowu() - datetime.timedelta(minutes=5)
    old = [x['id'] for x in json.load(open(os.path.join(root, 'social', 'plan', 'telegram-schedule.json')))['posts'] if datetime.datetime.fromisoformat(x['at']).astimezone(datetime.timezone.utc) < cut]
    old.append('results-' + nowb().date().isoformat())
    json.dump(sorted(old), open(SENT, 'w')); return set(old)
def mark(key):
    if DRY: return
    s = sent(); s.add(key); json.dump(sorted(s)[-400:], open(SENT, 'w'))
def sched():
    now = nowu(); done = sent()
    items = json.load(open(os.path.join(root, 'social', 'plan', 'telegram-schedule.json')))['posts']
    at = lambda x: datetime.datetime.fromisoformat(x['at']).astimezone(datetime.timezone.utc)
    due = sorted([x for x in items if x['id'] not in done and now - datetime.timedelta(hours=10) <= at(x) <= now + datetime.timedelta(minutes=65)], key=lambda x: x['at'])
    print('%s: %d posts due' % (now.isoformat(), len(due)))
    bad = 0
    for x in due:
        wait = datetime.datetime.fromisoformat(x['at']).timestamp() - time.time()
        if wait > 0 and not DRY: print('waiting %d s for %s' % (wait, x['id'])); time.sleep(wait)
        try:
            if x['id'] in sent(): print('already posted', x['id']); continue
            video(x['video'], x['caption']); mark(x['id']); poll(x.get('poll_question'), x.get('poll_options', [])); print('posted', x['id'])
        except Exception as e: print('FAILED', x['id'], e); bad += 1
    try: catchup()
    except Exception as e: print('FAILED results catch-up', e); bad += 1
    if bad: sys.exit(1)

# GitHub does not only start a scheduled run late, it sometimes never starts it at all: on 26 December the 17:07
# results run never fired and the week's result would have been lost. So the hourly run also posts a result that is
# owed and still unposted, from 18:05 Berlin and only on the same Berlin day, after which the figure is too late to
# be that evening's post and is dropped rather than sent stale. The SENT key keeps it to one post either way.
def catchup():
    nb = nowb()
    if nb.weekday() != 5 and nb.day != 1: return
    if (nb.hour, nb.minute) < (18, 5): return
    if ('results-' + nb.date().isoformat()) in sent(): return
    print('catch-up: the result for %s has not gone out, posting it now' % nb.date().isoformat())
    results(nb.date())

def pc(v): return ('+' if v >= 0 else '') + ('%.2f' % v) + '%'
AUTO = "All trades taken in our customers' accounts automatically, while they live their life. Every trade is on our website."
def results(day=None):
    today = day or nowb().date()
    if os.environ.get('MODE_DAY'): today = datetime.date.fromisoformat(os.environ['MODE_DAY'])
    msgs = []
    if today.day == 1:  # the month that just ended (owner 1 Dec: monthly results on the 1st)
        last = today - datetime.timedelta(days=1)
        d = get('/api/v1/community?dayresult=%s' % last.isoformat())
        if d.get('ok') and d.get('mtd') is not None and d['mtd'] > 0:
            cal = d.get('cal') or []; prof = sum(1 for c in cal if c.get('pct', 0) > 0); best = max(cal, key=lambda c: c.get('pct', 0)) if cal else None
            msgs.append('🏆 %s on FTM: %s.\n\n%d profit days.%s\n\n%s\n\nCreate your account: %s' % (last.strftime('%B'), pc(d['mtd']), prof,
                        (' Best day: %s, %s.' % (datetime.date.fromisoformat(best['date']).strftime('%-d %B'), pc(best['pct']))) if best else '', AUTO, LINK))
    d = get('/api/v1/community?dayresult=%s&preview=1&last24=1' % today.isoformat())
    l24 = (d.get('last24') or {}).get('pct')
    if today.weekday() == 5:  # Saturday 18:00 = the week (owner 22 Nov), chained from the seven 18:00-to-18:00 days
        g, n = 1.0, 0
        for k in range(7):
            day = today - datetime.timedelta(days=k)
            r = d if k == 0 else get('/api/v1/community?dayresult=%s&last24=1' % day.isoformat())
            p = (r.get('last24') or {}).get('pct')
            if p is None and k: r = get('/api/v1/community?dayresult=%s&preview=1&last24=1' % day.isoformat()); p = (r.get('last24') or {}).get('pct')
            if p is not None: g *= 1 + p / 100; n += 1
        wk = (g - 1) * 100
        if n and wk > 0:
            msgs.append('📈 This week on FTM: %s.\n\n%s\n\nCreate your account: %s' % (pc(wk), AUTO, LINK))
    if not msgs: print('no profit result to post today (last 24 hours: %s)' % l24); return
    key = 'results-' + today.isoformat()
    if key in sent(): print('results already posted for', today); return
    mark(key)
    for m in msgs: api('sendMessage', {'chat_id': CHAT, 'text': m}); print('posted:', m.replace('\n', ' ')[:160])

if __name__ == '__main__':
    {'sched': sched, 'results': results}[sys.argv[1]]()
