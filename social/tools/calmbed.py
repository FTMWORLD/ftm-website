"""The website's one background song (owner 1 Dec 2026: "one unique song throughout the website ... very mild, calm,
not loud, even at the highest volume very calm and a little bit quiet"). Own synthesis, copyright-free: slow warm pads on a
gentle major-seventh progression, a soft low root, a few quiet bell notes, long reverb, no drums. Seamless loop.
python3 social/tools/calmbed.py out.wav [seconds_per_chord=8] [loops_of_4_chords=2]"""
import sys, numpy as np, soundfile as sf

SR = 44100


def pad(freqs, dur, sr=SR, seed=0):
    rng = np.random.default_rng(seed); t = np.arange(int(dur * sr)) / sr; out = np.zeros_like(t)
    for f in freqs:
        for det in (-0.9, 0.0, 0.8):  # three slightly detuned voices per note = soft chorus
            ph = rng.uniform(0, 2 * np.pi); ff = f * (1 + det / 1200 * 6)
            out += np.sin(2 * np.pi * ff * t + ph) * 0.6 + 0.12 * np.sin(4 * np.pi * ff * t + ph)
    att, rel = 2.6, 2.6  # very slow swell in and out: no edges anywhere
    env = np.minimum(1, t / att) * np.minimum(1, (dur - t) / rel); env = np.clip(env, 0, 1) ** 1.5
    return out * env / (len(freqs) * 3)


def bell(f, dur, sr=SR):
    t = np.arange(int(dur * sr)) / sr
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t)) * np.exp(-t * 1.6) * np.minimum(1, t / 0.02)


def lowpass(x, k):
    return np.convolve(x, np.ones(k) / k, 'same')


def reverb(x, sr=SR, secs=3.2, mix=0.35, seed=3):
    rng = np.random.default_rng(seed); n = int(secs * sr)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / sr * 2.2); ir = lowpass(ir, 30); ir /= np.abs(ir).sum() / 8
    wet = np.convolve(x, ir)[:len(x)]
    return x * (1 - mix) + wet * mix


def build(chord_s=8.0, loops=2):
    # Cmaj9 - Am9 - Fmaj7 - G6(add9), voiced low and close: calm, open, hopeful
    CH = [[130.81, 196.00, 246.94, 293.66, 329.63], [110.00, 164.81, 196.00, 246.94, 261.63],
          [87.31, 174.61, 220.00, 261.63, 329.63], [98.00, 146.83, 196.00, 246.94, 329.63]]
    BELLS = [[659.25, 783.99], [523.25, 659.25], [880.00, 698.46], [587.33, 783.99]]
    steps = len(CH) * loops; T = steps * chord_s; tail = 6.0; n = int((T + tail) * SR); mix = np.zeros(n)
    for i in range(steps):  # the last chord and the reverb ring past the end and are folded back onto the start
        c = CH[i % 4]; a = int(i * chord_s * SR); p = pad(c, chord_s + 3.0, seed=i) ; b = min(n, a + len(p))
        if a < n: mix[a:b] += p[:b - a]
        sub = pad([c[0] / 2], chord_s + 3.0, seed=100 + i) * 0.9; b = min(n, a + len(sub))
        if a < n: mix[a:b] += sub[:b - a]
        for k, f in enumerate(BELLS[i % 4]):
            s = a + int((1.5 + k * 3.1) * SR); bb = bell(f, 3.0) * 0.10; e = min(n, s + len(bb))
            if s < n: mix[s:e] += bb[:e - s]
    mix = lowpass(mix, 9)
    mix = reverb(mix)
    L = int(T * SR); out = mix[:L].copy(); out[:n - L] += mix[L:n]  # fold the tail into the start: seamless loop
    out /= np.abs(out).max() + 1e-9
    st = np.stack([out, np.roll(out, int(0.011 * SR))], 1)  # slight stereo width
    return st * 0.8


if __name__ == '__main__':
    o = sys.argv[1]; cs = float(sys.argv[2]) if len(sys.argv) > 2 else 8.0; lp = int(sys.argv[3]) if len(sys.argv) > 3 else 2
    sf.write(o, build(cs, lp), SR); print('ok', o)
