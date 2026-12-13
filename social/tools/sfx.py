"""Advertising sound effects, made here (no third-party audio, so no copyright claims). Owner 13 Dec 2026, on the
Nigeria ad: "it's not very advertising... add more sound, most importantly, and effects... in the first 3 to 6 seconds
you should catch the attention", and the same evening: "if you can make the effects also better, it would be nice".
So every effect is now built in layers the way a finance or bank ad is cut: a sub that is felt, a body an actual phone
speaker can play (phones drop almost everything under 200 Hz, so a pure 40 Hz boom is silent on them), a bright
transient that cuts through the voice, and a short room tail so it sounds like a room and not a beep.
python3 social/tools/sfx.py out.wav whoosh|impact|riser|tick|stab|chime|sweep [seconds]"""
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, lfilter

KINDS = ('whoosh', 'impact', 'riser', 'tick', 'stab', 'chime', 'sweep')


def _noise(n, rng):
    return rng.standard_normal(n)


def _norm(x, peak=.9):
    return (x / (np.abs(x).max() + 1e-9) * peak).astype(np.float32)


def _sat(x, k=2.2):
    """Soft saturation: adds the harmonics that make a hit read loud on a small speaker."""
    return np.tanh(x * k) / np.tanh(k)


def _tail(x, sr, size=.19, mix=.3, n_taps=7, seed=1):
    """A short room tail. Cheap and dry enough to sit under a voice without smearing it."""
    rng = np.random.default_rng(seed); out = x.copy()
    for i in range(n_taps):
        d = int(sr * size * (i + 1) / n_taps * (.7 + .6 * rng.random()))
        if d >= len(x): break
        g = mix * (1 - i / n_taps) ** 1.6 * (.6 + .8 * rng.random())
        out[d:] += x[:len(x) - d] * g
    b, a = butter(2, 5200, btype='low', fs=sr)
    return lfilter(b, a, out)


def _sweep_noise(n, sr, lo, hi, curve, rng):
    """Band-swept noise: the band centre travels from lo to hi along `curve` (0..1 per sample)."""
    x = _noise(n, rng); out = np.zeros(n); step = max(1, sr // 200)
    for i in range(0, n, step):
        c = lo + (hi - lo) * curve(i / max(1, n))
        b, a = butter(2, [max(80, c * .55), min(sr / 2 - 600, c * 1.9)], btype='band', fs=sr)
        out[i:i + step] = lfilter(b, a, x[i:i + step])
    return out


def whoosh(dur=0.55, sr=48000, seed=3):
    """A cut moving: swept noise, a doppler tone passing with it, and a tail behind it."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr; f = t / dur
    air = _sweep_noise(n, sr, 300, 3700, lambda u: np.sin(np.pi * u) ** 1.3, rng)
    # A tone that rises and falls with the noise is what turns a hiss into a movement.
    dop = np.sin(2 * np.pi * np.cumsum(260 * (1 + 2.2 * np.sin(np.pi * f) ** 2)) / sr) * .28
    body = _sweep_noise(n, sr, 120, 700, lambda u: u ** .7, rng) * .45
    env = np.sin(np.pi * np.clip(f, 0, 1)) ** 1.4
    out = (_norm(air, 1.0) + dop + _norm(body, .6)) * env
    return _norm(_tail(out, sr, .13, .22, 5, seed), .9)


def impact(dur=0.9, sr=48000, seed=5):
    """A word or a figure landing: sub drop, a body the phone can play, a click, and a room tail."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr
    fsub = 120 * np.exp(-t * 7) + 41
    sub = np.sin(2 * np.pi * np.cumsum(fsub) / sr) * np.exp(-t * 5.2)
    # The octave above the sub is what a phone speaker actually reproduces, so the hit lands there too.
    fbod = 210 * np.exp(-t * 9) + 96
    body = _sat(np.sin(2 * np.pi * np.cumsum(fbod) / sr) * np.exp(-t * 7.5), 1.7) * .55
    L = int(sr * .04); b, a = butter(2, [1100, 8000], btype='band', fs=sr)
    click = np.zeros(n); click[:L] = lfilter(b, a, _noise(L, rng)) * np.exp(-np.arange(L) / (L / 3.2))
    b2, a2 = butter(2, 170, btype='low', fs=sr)
    out = lfilter(b2, a2, sub) * .95 + body + click * .4
    return _norm(_tail(out, sr, .16, .18, 6, seed), .9)


def riser(dur=1.6, sr=48000, seed=11):
    """Pulls the viewer into the next line: noise and a tone cluster climbing, a gate that speeds
    up with them, then a clean cut so the next word lands in the gap."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr; f = t / dur
    air = _sweep_noise(n, sr, 400, 5600, lambda u: u ** 1.6, rng)
    ph = np.cumsum(220 * (1 + 2.6 * f ** 1.8)) / sr
    tone = (np.sin(2 * np.pi * ph) + .5 * np.sin(2 * np.pi * 1.5 * ph) + .3 * np.sin(2 * np.pi * 2 * ph)) * .22
    gate = .55 + .45 * np.sin(2 * np.pi * np.cumsum(4 + 14 * f ** 2) / sr) ** 2   # 4 Hz up to 18 Hz
    env = (f ** 1.5) * np.minimum(1, (dur - t) / .06)
    out = (_norm(air, 1.0) + tone) * (.45 + .55 * gate) * env
    return _norm(out, .85)


def tick(dur=0.12, sr=48000, seed=2):
    """A small move: a number stepping, a line appearing. Noise plus a short pitched blip to carry."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr
    b, a = butter(2, [1800, 9000], btype='band', fs=sr)
    air = lfilter(b, a, _noise(n, rng)) * np.exp(-t * (36 / max(dur, .01) * .12))
    blip = np.sin(2 * np.pi * 2100 * t) * np.exp(-t * 90) * .35
    return _norm(air + blip, .8)


def stab(dur=0.7, sr=48000, seed=7):
    """An orchestral/brass hit under a figure: root, fifth and octave struck together, with a
    noise transient and a tail. This is the sound a bank ad puts under its number."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr
    out = np.zeros(n)
    for fr, g in ((110.0, 1.0), (164.81, .6), (220.0, .7), (329.63, .35), (440.0, .22)):
        det = 1 + .004 * ((seed + int(fr)) % 3 - 1)
        v = np.zeros(n)
        for h, hg in ((1, 1.0), (2, .45), (3, .26), (4, .14), (5, .08)):
            v += np.sin(2 * np.pi * fr * det * h * t) * hg
        out += v * g * np.exp(-t * (5.0 + h * .2))
    L = int(sr * .05); b, a = butter(2, [700, 6500], btype='band', fs=sr)
    hit = np.zeros(n); hit[:L] = lfilter(b, a, _noise(L, rng)) * np.exp(-np.arange(L) / (L / 3.0))
    out = _sat(_norm(out, .8), 1.9) + hit * .35
    return _norm(_tail(out, sr, .2, .26, 7, seed), .9)


def chime(dur=1.5, sr=48000, seed=13):
    """Bright and premium, for the result itself: a bell cluster with a shimmer tail.
    Inharmonic partials, the way a real bell rings, so it never sounds like a phone beep."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr
    out = np.zeros(n)
    for fr, g, dk in ((880.0, 1.0, 2.4), (1318.5, .55, 3.0), (1760.0, .45, 3.6),
                      (2637.0, .3, 4.6), (3520.0, .2, 5.6), (5274.0, .12, 7.0)):
        out += np.sin(2 * np.pi * fr * t + rng.random() * 6.28) * g * np.exp(-t * dk)
    strike = np.zeros(n); L = int(sr * .012)
    b, a = butter(2, [2600, 11000], btype='band', fs=sr)
    strike[:L] = lfilter(b, a, _noise(L, rng)) * np.exp(-np.arange(L) / (L / 2.5))
    out = _norm(out, .85) + strike * .3
    return _norm(_tail(out, sr, .28, .3, 8, seed), .85)


def sweep(dur=1.1, sr=48000, seed=17):
    """A reverse cymbal swelling into a cut: the sound that puts a slide on screen.
    It ends exactly on the cut, so the slide and the hit are the same moment."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr; f = t / dur
    air = _sweep_noise(n, sr, 700, 9000, lambda u: u ** 1.3, rng)
    shim = np.sin(2 * np.pi * np.cumsum(1400 * (1 + 3.4 * f ** 2)) / sr) * .14
    env = f ** 2.2 * np.minimum(1, (dur - t) / .035)
    return _norm((_norm(air, 1.0) + shim) * env, .85)


def make(kind, dur=None, sr=48000, seed=None):
    f = {'whoosh': whoosh, 'impact': impact, 'riser': riser, 'tick': tick,
         'stab': stab, 'chime': chime, 'sweep': sweep}[kind]
    kw = {'sr': sr}
    if dur: kw['dur'] = dur
    if seed is not None: kw['seed'] = seed
    return f(**kw)


if __name__ == '__main__':
    k = sys.argv[2] if len(sys.argv) > 2 else 'whoosh'
    d = float(sys.argv[3]) if len(sys.argv) > 3 else None
    a = make(k, d); sf.write(sys.argv[1], np.stack([a, np.roll(a, 90)], 1), 48000)
    print('ok', sys.argv[1], k, '%.2f s' % (len(a) / 48000))
