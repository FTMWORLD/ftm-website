"""Applause and a cheering crowd, made here (no third-party audio, so no copyright claims). Owner 1 Dec 2026: "a clap and a roar to
celebrate" the moment a profit figure lands. python3 social/tools/applause.py out.wav [seconds=3.2]"""
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, lfilter
def applause(dur=3.2, sr=48000, seed=7):
    rng = np.random.default_rng(seed); n = int(dur * sr); out = np.zeros(n); t = np.arange(n) / sr
    env = np.minimum(1, t / .25) * np.minimum(1, (dur - t) / 1.4) ** 1.5          # swells in fast, fades out
    for k in range(int(dur * 260)):                                                # hundreds of hand claps
        at = int(rng.random() * (n - sr // 20)); L = int(sr * (0.012 + rng.random() * 0.02))
        b, a = butter(2, [700 + rng.random() * 900, 2600 + rng.random() * 2600], btype='band', fs=sr)
        c = lfilter(b, a, rng.standard_normal(L)) * np.exp(-np.arange(L) / (L / 4)) * (0.4 + rng.random())
        out[at:at + L] += c * env[at]
    b, a = butter(2, [180, 1800], btype='band', fs=sr)                             # the crowd's cheer ("whoo")
    roar = lfilter(b, a, rng.standard_normal(n)) * (np.minimum(1, t / .4) * np.minimum(1, (dur - t) / 1.2)) * (1 + .25 * np.sin(2 * np.pi * 3.1 * t))
    out = out / (np.abs(out).max() + 1e-9) * .8 + roar / (np.abs(roar).max() + 1e-9) * .35
    return (out / (np.abs(out).max() + 1e-9) * .9).astype(np.float32)
if __name__ == '__main__':
    d = float(sys.argv[2]) if len(sys.argv) > 2 else 3.2; a = applause(d); sf.write(sys.argv[1], np.stack([a, np.roll(a, 240)], 1), 48000); print('ok', sys.argv[1])
