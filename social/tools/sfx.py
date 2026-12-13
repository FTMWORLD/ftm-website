"""Advertising sound effects, made here (no third-party audio, so no copyright claims). Owner 13 Dec 2026, on the
Nigeria ad: "it's not very advertising... add more sound, most importantly, and effects... in the first 3 to 6 seconds
you should catch the attention". These are the sounds bank and fund ads cut with: a whoosh across a cut, a deep impact
under a word that lands, a riser that pulls the viewer into the next line, and a soft tick for small moves.
python3 social/tools/sfx.py out.wav whoosh|impact|riser|tick [seconds]"""
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, lfilter

KINDS = ('whoosh', 'impact', 'riser', 'tick')


def _noise(n, rng):
    return rng.standard_normal(n)


def whoosh(dur=0.55, sr=48000, seed=3):
    """Filtered noise swept up then down: the sound of a cut moving."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr
    x = _noise(n, rng); out = np.zeros(n); step = max(1, sr // 200)
    for i in range(0, n, step):                                   # sweep the band centre up and back
        f = i / max(1, n); c = 300 + 3400 * np.sin(np.pi * f) ** 1.3
        b, a = butter(2, [max(80, c * .55), min(sr / 2 - 600, c * 1.9)], btype='band', fs=sr)
        seg = lfilter(b, a, x[i:i + step]); out[i:i + step] = seg
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.4
    return (out / (np.abs(out).max() + 1e-9) * env * .9).astype(np.float32)


def impact(dur=0.9, sr=48000, seed=5):
    """A low boom with a short click on top: a word or a figure landing."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr
    f = 118 * np.exp(-t * 7) + 42                                  # pitch drops away fast
    boom = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t * 5.2)
    L = int(sr * .035); b, a = butter(2, [1200, 7000], btype='band', fs=sr)
    click = np.zeros(n); click[:L] = lfilter(b, a, _noise(L, rng)) * np.exp(-np.arange(L) / (L / 3.5))
    b2, a2 = butter(2, 160, btype='low', fs=sr)
    out = lfilter(b2, a2, boom) * .95 + click * .35
    return (out / (np.abs(out).max() + 1e-9) * .9).astype(np.float32)


def riser(dur=1.6, sr=48000, seed=11):
    """Noise and a tone climbing together, pulling the viewer into the next line."""
    rng = np.random.default_rng(seed); n = int(dur * sr); t = np.arange(n) / sr; f = t / dur
    x = _noise(n, rng); out = np.zeros(n); step = max(1, sr // 200)
    for i in range(0, n, step):
        c = 400 + 5200 * (i / max(1, n)) ** 1.6
        b, a = butter(2, [max(120, c * .6), min(sr / 2 - 600, c * 1.6)], btype='band', fs=sr)
        out[i:i + step] = lfilter(b, a, x[i:i + step])
    tone = np.sin(2 * np.pi * np.cumsum(220 * (1 + 2.6 * f ** 1.8)) / sr) * .35
    env = (f ** 1.5) * np.minimum(1, (dur - t) / .06)
    out = (out / (np.abs(out).max() + 1e-9) + tone) * env
    return (out / (np.abs(out).max() + 1e-9) * .85).astype(np.float32)


def tick(dur=0.12, sr=48000, seed=2):
    """A short bright tick for a small move: a number stepping, a line appearing."""
    rng = np.random.default_rng(seed); n = int(dur * sr)
    b, a = butter(2, [1800, 9000], btype='band', fs=sr)
    out = lfilter(b, a, _noise(n, rng)) * np.exp(-np.arange(n) / (n / 4.5))
    return (out / (np.abs(out).max() + 1e-9) * .8).astype(np.float32)


def make(kind, dur=None, sr=48000, seed=None):
    f = {'whoosh': whoosh, 'impact': impact, 'riser': riser, 'tick': tick}[kind]
    kw = {'sr': sr}
    if dur: kw['dur'] = dur
    if seed is not None: kw['seed'] = seed
    return f(**kw)


if __name__ == '__main__':
    k = sys.argv[2] if len(sys.argv) > 2 else 'whoosh'
    d = float(sys.argv[3]) if len(sys.argv) > 3 else None
    a = make(k, d); sf.write(sys.argv[1], np.stack([a, np.roll(a, 90)], 1), 48000)
    print('ok', sys.argv[1], k, '%.2f s' % (len(a) / 48000))
