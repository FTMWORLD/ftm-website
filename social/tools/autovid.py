"""One spec file -> one finished FTM video in the style of the 3 Dec 2026 6 p.m. video the owner liked
(moving background, words that land when Jon says them, count-up figures, confetti, applause, music under the voice, vote, signature).
python3 social/tools/autovid.py social/plan/auto/<id>.json        (writes the scene file + journey entry + cover, then runs buildvid.py)
Spec: {id, slot, format, audience, pillar, sound, bpm, chord, title, vote{q,a,b}, cover{top,big,title,sub,tone,bg}, applause, source,
       scenes:[{id ('hook' first), vo ('Jon: ...'), type: text|photo|bars|versus|cta, hue, img, kick, items:[...], conf, flash, bars, left, right}]}
item = {t: line|big|kick|pill, text, size, color, d (seconds after the scene starts), count, dp, pre, suf, dur}"""
import sys, os, json, subprocess, re
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # social/
S = json.load(open(sys.argv[1]))
vid = S['id']
GOLD, GREEN, WHITE, SOFT, RED = '#E3B62F', '#5fe39b', '#fff', '#dfe4ff', '#E5323E'
COL = {'gold': GOLD, 'green': GREEN, 'white': WHITE, 'soft': SOFT, 'red': '#ff6b74'}

def width(txt, size):
    w = 0
    for ch in re.sub(r'<[^>]+>', '', txt):
        w += 0.30 if ch == ' ' else 0.34 if ch in '.,:;!\'’·' else 0.68 if (ch.isupper() or ch.isdigit() or ch in '%+−-€$₦') else 0.56
    return w * size

def fit(txt, size, maxw=960):
    w = width(txt, size)
    return int(size if w <= maxw else max(28, size * maxw / w))

def js(s): return json.dumps(s, ensure_ascii=False)

H = {'kick': 96, 'pill': 110}
def item_h(it):
    if it['t'] in H: return H[it['t']]
    return int(it['_size'] * (1.0 if it['t'] == 'big' else 1.1))

def layout(items, extra_h=0, center=905, gap=34):
    for it in items:
        it['color'] = COL.get(it.get('color', 'white'), it.get('color', WHITE))
        if it['t'] in ('line', 'big'):
            base = it.get('size', 96 if it['t'] == 'line' else 240)
            it['_size'] = fit(it.get('text', '') if not it.get('count') else (it.get('pre', '') + ('%.*f' % (it.get('dp', 0), it['count'])) + it.get('suf', '')), base, 1000 if it['t'] == 'big' else 960)
    tot = sum(item_h(i) for i in items) + gap * max(0, len(items) - 1) + extra_h
    y = max(400, int(center - tot / 2))
    for it in items:
        it['_top'] = y; y += item_h(it) + gap
    return y

def item_js(it):
    d, top, c = it.get('d', 0), it['_top'], it['color']
    if it['t'] == 'kick': return 'kick(t,%s,%d,%s)' % (js(it['text']), top, d)
    if it['t'] == 'pill': return 'pill(t,%s,%d,%s)' % (js(it['text']), top, d)
    if it['t'] == 'line': return 'line(t,%s,%d,%d,%s,%s)' % (js(it['text']), top, it['_size'], js(c), d)
    if it['t'] == 'big':
        if it.get('count') is not None:
            sep = 'true' if it.get('sep') else 'false'
            txt = '%s+cnt(t,%s,%s,%d,%s,%s)+%s' % (js(it.get('pre', '')), it['count'], it.get('dur', 1.3), it.get('dp', 0), d, sep, js(it.get('suf', '')))
        else: txt = js(it['text'])
        return 'big(t,%s,%s,%d,%d,%s)' % (txt, js(c), top, it['_size'], d)
    raise ValueError(it)

fns = []
for sc in S['scenes']:
    ty, items, parts = sc.get('type', 'text'), [dict(i) for i in sc.get('items', [])], []
    hue = js(sc.get('hue', '#1d3590'))
    if ty == 'photo':
        bg = 'IMG(%s,t,{z0:1.04,dz:.1,d:d})+SHADE(.45,.92)+`<div style="position:absolute;inset:0;background:rgba(5,9,31,.38)"></div>`' % js('../assets/' + sc['img'])
    else:
        bg = 'BG(t,%s)' % hue
    if ty in ('text', 'photo'):
        layout(items)
    elif ty == 'bars':
        bars = sc['bars']; bh = 430
        top = layout(items, extra_h=bh + 34)
        mx = max(abs(b[1]) for b in bars); n = len(bars); bw = min(118, int(900 / n) - 18)
        cells = []
        for i, (lab, val, txt) in enumerate(bars):
            cells.append('bar(t,%d,%s,%s,%s,%d,%s)' % (i, js(lab), js(txt), round(abs(val) / mx * 300 + 30), bw, js(GREEN if val >= 0 else '#ff6b74')))
        parts.append('`<div style="position:absolute;left:0;right:0;top:%dpx;height:%dpx;display:flex;justify-content:center;align-items:flex-end;gap:18px">${%s}</div>`' % (top, bh, '+'.join(cells)))
    elif ty == 'versus':
        L, R = sc['left'], sc['right']; bh = 520
        top = layout(items, extra_h=bh + 34)
        parts.append('vs(t,%d,%s,%s,%s,%s,%s,%s,%s)' % (top, js(L['label']), js(L['value']), js(COL.get(L.get('color', 'red'), L.get('color'))), js(R['label']), js(R['value']), js(COL.get(R.get('color', 'green'), R.get('color'))), sc.get('rd', 1.0)))
    elif ty == 'cta':
        q, a, b, c = S['vote']['q'], S['vote']['a'], S['vote']['b'], S['vote'].get('c')
        nopt = 3 if c else 2
        blk = 70 + nopt * 146 + 170
        top = layout(items, extra_h=blk + 34)
        parts.append('cta(t,%d,%s,%s,%s,%s,%s)' % (top, js(q), js(a), js(b), js(c or ''), sc.get('od', 1.0)))
    parts = [item_js(i) for i in items] + parts
    if sc.get('conf') is not None:
        # conf is the SECOND the burst fires, not a flag: a bool here would write Python's True into the JavaScript
        cf = sc['conf']
        if isinstance(cf, bool): raise SystemExit('scene %s: "conf" is the second the confetti fires, not true/false' % sc.get('id'))
        cf = float(cf)
        parts.insert(0, '(t>%s?CONF(t-%s):"")' % (cf, cf))
    if sc.get('flash'): parts.append('`<div style="position:absolute;inset:0;background:#fff;opacity:${Math.max(0,1-t/.3)*.45}"></div>`')
    fns.append('  %s(t, d) { return %s + %s; }' % (re.sub(r'\W', '_', sc['id']), bg, ' + '.join(parts) if parts else "''"))

HEAD = r'''window.GAP = 0.15;
window.NOCAP = 1;
// %s
const BG = (t, hue) => {
  const pts = []; for (let i = 0; i <= 40; i++) { const x = i * 27, y = 1500 - i * 18 - 60 * sin(i * .55 + t * 1.6) * (1 - i / 60); pts.push(x + ',' + y.toFixed(1)); }
  const sh = (t * 40) %% 80;
  let dots = ''; for (let i = 0; i < 26; i++) { const x = (i * 211) %% 1080, y = (1920 - ((t * (40 + i * 7) + i * 157) %% 1920)); dots += `<i style="position:absolute;left:${x}px;top:${y}px;width:${4 + i %% 4}px;height:${4 + i %% 4}px;border-radius:50%%;background:#D4AF37;opacity:${.25 + .2 * sin(t * 3 + i)}"></i>`; }
  return `<div style="position:absolute;inset:0;background:radial-gradient(80%% 55%% at 50%% 45%%,${hue || '#1d3590'} 0%%,#122a7a 35%%,#0b1640 70%%,#050a24 100%%)"></div>
    <div style="position:absolute;inset:-80px;opacity:.08;background-image:linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px);background-size:80px 80px;transform:translateY(${sh}px)"></div>
    <svg style="position:absolute;left:0;top:0" width="1080" height="1920"><polyline points="${pts.join(' ')}" fill="none" stroke="#D4AF37" stroke-width="5" opacity=".35"/></svg>${dots}`;
};
const CONF = (tt) => {
  const COL = ['#E3B62F', '#5fe39b', '#E5323E', '#ffffff', '#4f7dff', '#f6d77a']; let cf = '';
  for (let i = 0; i < 90; i++) { const r = (k) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) %% 1 + 1) %% 1;
    const x0 = 540 + (r(1) - .5) * 300, vx = (r(2) - .5) * 1500, vy = -900 - r(3) * 900, g = 1500;
    const x = x0 + vx * tt * (1 - Math.min(.6, tt * .25)), y = 980 + vy * tt + g * tt * tt * .5, rot = r(4) * 720 * tt + r(5) * 180, w = 14 + r(6) * 14, h = 8 + r(7) * 18;
    if (y < 2100) cf += `<i style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(0)}px;height:${h.toFixed(0)}px;background:${COL[i %% 6]};border-radius:${i %% 3 ? 3 : 50}px;transform:rotate(${rot.toFixed(0)}deg) scaleX(${Math.cos(tt * 9 + i).toFixed(2)});opacity:.95"></i>`; }
  return `<div style="position:absolute;inset:0">${cf}</div>`;
};
const pop = (t, d) => back((t - (d || 0)) / .35);
const big = (t, txt, col, top, size, d) => { const a = pop(t, d); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.05em;line-height:1;white-space:nowrap;color:${col};text-shadow:0 0 90px ${col}66,0 18px 60px rgba(0,0,0,.5);opacity:${cl(a)};transform:scale(${.6 + .4 * a})">${txt}</div>`; };
const line = (t, txt, top, size, col, d) => { const a = ease((t - (d || 0)) / .25); return `<div style="position:absolute;left:30px;right:30px;top:${top}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;color:${col || '#fff'};opacity:${a};transform:translateY(${(1 - a) * 40}px);text-shadow:0 8px 30px rgba(0,0,0,.6)">${txt}</div>`; };
const kick = (t, txt, top, d) => { const a = ease((t - (d || 0)) / .25); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;opacity:${a}"><span style="display:inline-block;padding:16px 34px;border-radius:60px;border:3px solid rgba(227,182,47,.7);background:rgba(11,22,64,.7);color:#E3B62F;font-weight:900;font-size:40px;letter-spacing:.16em;white-space:nowrap">${txt}</span></div>`; };
const pill = (t, txt, top, d) => { const a = ease((t - (d || 0)) / .3); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;opacity:${a}"><span style="display:inline-block;padding:24px 50px;border-radius:60px;background:rgba(11,22,64,.78);border:3px solid rgba(227,182,47,.6);font-size:52px;font-weight:800;white-space:nowrap">${txt}</span></div>`; };
const cnt = (t, to, dur, dp, d, sep) => { const v = to * ease((t - (d || 0)) / dur); return sep ? Math.round(v).toLocaleString('en-US') : v.toFixed(dp); };
const bar = (t, i, lab, txt, h, w, col) => { const a = ease((t - .5 - i * .22) / .45); return `<div style="display:flex;flex-direction:column;align-items:center;gap:12px;opacity:${cl(a * 1.5)}"><div style="font-size:${Math.min(40, w * .42)}px;font-weight:900;color:${col};white-space:nowrap">${txt}</div><div style="width:${w}px;height:${(h * a).toFixed(0)}px;border-radius:14px 14px 6px 6px;background:linear-gradient(180deg,${col},${col}88)"></div><div style="font-size:34px;font-weight:800;color:#dfe4ff">${lab}</div></div>`; };
const vs = (t, top, l1, v1, c1, l2, v2, c2, rd) => { const a = ease((t - .2) / .35), b = back((t - rd) / .4);
  const box = (lab, val, col, o, s, x) => `<div style="width:440px;padding:40px 20px;border-radius:40px;background:rgba(5,10,34,.72);border:3px solid ${col};text-align:center;opacity:${cl(o)};transform:translateY(${(1 - cl(o)) * 40}px) scale(${s})"><div style="font-size:40px;font-weight:800;color:#dfe4ff;white-space:nowrap">${lab}</div><div style="font-size:${String(val).length > 7 ? 96 : 120}px;font-weight:900;color:${col};letter-spacing:-.04em;margin-top:16px;white-space:nowrap;text-shadow:0 0 60px ${col}55">${val}</div></div>`;
  return `<div style="position:absolute;left:0;right:0;top:${top}px;display:flex;justify-content:center;gap:40px">${box(l1, v1, c1, a, 1, -1)}${box(l2, v2, c2, b, .9 + .1 * cl(b), 1)}</div>`; };
const cta = (t, top, q, a, b, c, od) => {
  const opt = (k, x, i) => { const e = ease((t - od - i * .25) / .3); return `<div style="display:flex;align-items:center;gap:22px;width:780px;margin:0 auto 22px;padding:22px 30px;border-radius:28px;background:rgba(5,10,34,.72);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.9)' : 'rgba(255,255,255,.3)'};opacity:${e};transform:translateX(${(1 - e) * (k === 'A' ? -40 : 40)}px)"><b style="flex:none;width:84px;height:84px;border-radius:22px;display:grid;place-items:center;font-size:50px;background:${k === 'B' ? '#D4AF37' : '#152a7a'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:${x.length > 18 ? 50 : 58}px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
  return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center"><div style="font-size:${q.length > 30 ? 40 : 46}px;font-weight:800;letter-spacing:.04em;color:#dfe4ff;margin-bottom:24px;white-space:nowrap;opacity:${ease((t - od + .2) / .3)}">${q}</div>${opt('A', a, 0)}${opt('B', b, 1)}${c ? opt('C', c, 2) : ''}
    <div style="display:inline-block;margin-top:26px;padding:30px 64px;border-radius:70px;background:#E5323E;font-weight:900;font-size:58px;white-space:nowrap;opacity:${ease((t - od - .8) / .3)};transform:scale(${1 + .04 * sin(t * 6)})">Tap the link in our bio</div></div>`; };
const SCN = {
'''
src = HEAD % (S.get('title', vid) + ' | ' + S.get('source', '')).replace('\n', ' ') + ',\n'.join(fns) + '\n};\n'
scn = os.path.join(root, 'videos', 'assets', 'scn-auto-%s.js' % vid)
open(scn, 'w').write(src)

# journey entry (buildvid reads open + scenes from here)
import fcntl  # two builds run at once: lock the read-modify-write and replace the file atomically so neither reads half a file
jp = os.path.join(root, 'plan', 'journey.json'); lk = open(jp + '.lock', 'w'); fcntl.flock(lk, fcntl.LOCK_EX); J = json.load(open(jp))
J['days'] = [d for d in J['days'] if d.get('date') != vid]
J['days'].append({'date': vid, 'slot': S.get('slot'), 'stage': S.get('stage', ''), 'format': S.get('format', ''), 'audience': S.get('audience', ''),
                  'pillar': S.get('pillar', ''), 'sound': S.get('sound', 'drive'), 'voice': 'Jon only (VO_TEMPO 1.12), music under the voice',
                  'title': S.get('title', ''), 'vote': S['vote'], 'open': S['scenes'][0]['vo'],
                  'scenes': [[sc['id'], sc['vo']] for sc in S['scenes'][1:]], 'source': S.get('source', ''), 'auto': 1})
json.dump(J, open(jp + '.tmp', 'w'), indent=1, ensure_ascii=False); os.replace(jp + '.tmp', jp); fcntl.flock(lk, fcntl.LOCK_UN)

out = os.path.join(root, 'posts', 'v2')
if S.get('cover') and not os.environ.get('NOCOVER'):
    cv = dict(S['cover'])
    if cv.get('bg') and not os.path.isabs(cv['bg']): cv['bg'] = os.path.join(root, 'videos', 'assets', cv['bg'])
    subprocess.run(['node', os.path.join(root, 'tools', 'render.js'), 'cover', json.dumps(cv), out, 'vid-' + vid], check=True)
if os.environ.get('ONLY_SCENES'): print('scene file', scn); sys.exit()
env = dict(os.environ, STYLE=S.get('sound', 'drive'), VOICE_MODEL='eleven_v3', VOICE_STAB='0.0', VOICE_TAGS='0')
if S.get('applause'): env['APPLAUSE'] = S['applause']
r = subprocess.run(['python3', os.path.join(root, 'tools', 'buildvid.py'), vid, scn, str(S.get('bpm', 118)), str(S.get('chord', 0))], env=env)
sys.exit(r.returncode)
