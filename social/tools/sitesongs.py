"""Five candidate website songs (owner 1 Dec 2026, evening: "not too calming ... I don't want to come to the website and sleep.
I want to be engaged ... it should make me want to explore the site"). Our own compositions (copyright-free), rendered with the
General MIDI FluidR3 sound set: a steady pulse (86-112 BPM), a groove you nod to, a short hook, no vocals, nothing loud or clubby.
Each is a seamless loop (the release tail is folded back onto the start).
python3 social/tools/sitesongs.py OUTDIR   ->  OUTDIR/song-1-discovery.mp3 ... song-5-sunrise.mp3
Needs: apt fluidsynth fluid-soundfont-gm, pip pretty_midi soundfile pyloudnorm (optional)."""
import os, sys, subprocess, tempfile, numpy as np, soundfile as sf, pretty_midi as pm

SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'; SR = 44100
rng = np.random.default_rng(7)
N = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}


def nt(name, octv):
    return 12 * (octv + 1) + N[name]


class Song:
    def __init__(s, bpm, bars, swing=0.0):
        s.bpm, s.bars, s.sw = bpm, bars, swing; s.beat = 60 / bpm; s.m = pm.PrettyMIDI(initial_tempo=bpm); s.inst = {}

    def ins(s, key, prog, drum=False):
        if key not in s.inst: s.inst[key] = pm.Instrument(program=prog, is_drum=drum, name=key); s.m.instruments.append(s.inst[key])
        return s.inst[key]

    def t(s, bar, beat):  # bar from 0, beat in quarter notes; swing pushes the off-8ths/16ths late
        frac = beat % 0.5
        if s.sw and abs(frac - 0.25) < 1e-6: beat += s.sw * 0.25
        return (bar * 4 + beat) * s.beat

    def n(s, key, prog, pitch, bar, beat, dur, vel, drum=False):
        v = int(np.clip(vel + rng.integers(-6, 7), 1, 127)); st = s.t(bar, beat) + rng.normal(0, 0.004) * (not drum)
        s.ins(key, prog, drum).notes.append(pm.Note(velocity=v, pitch=int(pitch), start=max(0, st), end=max(0, st) + dur * s.beat))

    def d(s, pitch, bar, beat, vel):
        s.n('drums', 0, pitch, bar, beat, 0.2, vel, True)

    def length(s):
        return s.bars * 4 * s.beat


def chord(root, kind, octv=3):
    iv = {'maj': [0, 4, 7], 'min': [0, 3, 7], 'maj7': [0, 4, 7, 11], 'min7': [0, 3, 7, 10], 'dom7': [0, 4, 7, 10], 'add9': [0, 4, 7, 14],
          'min9': [0, 3, 7, 10, 14], 'maj9': [0, 4, 7, 11, 14], 'sus2': [0, 2, 7]}[kind]
    r = nt(root, octv); return [r + i for i in iv]


# 1 DISCOVERY - modern tech: bright electric-piano arpeggio in 16ths, warm pad, round synth bass, light beat, vibraphone hook. 112 BPM, A major.
def discovery():
    S = Song(112, 16); P = [('F#', 'min7'), ('D', 'maj9'), ('A', 'add9'), ('E', 'sus2')]
    hook = [(0, 'E5', .75), (.75, 'C#5', .75), (1.5, 'B4', .5), (2, 'C#5', 1.5), (4, 'E5', .5), (4.5, 'F#5', .75), (5.25, 'E5', .75), (6, 'C#5', 2)]
    for b in range(S.bars):
        r, k = P[b % 4]; c = chord(r, k, 3); full = b >= 4
        for i in range(16):
            S.n('arp', 5, c[[0, 1, 2, 3, 2, 1][i % 6] % len(c)] + 12, b, i * .25, .3, 58 if i % 4 else 70)
        S.n('pad', 89, c[0] + 12, b, 0, 4, 40); [S.n('pad', 89, x + 12, b, 0, 4, 34) for x in c[1:3]]
        bn = nt(r, 2)
        for e in [0, 1.5, 2, 3, 3.5] if full else [0, 2]: S.n('bass', 38, bn, b, e, .4, 82)
        if full:
            for e in [0, 1.75, 2.5]: S.d(36, b, e, 92)
            for e in [1, 3]: S.d(39, b, e, 62)
            for i in range(8): S.d(42, b, i * .5, 44 if i % 2 else 56)
            if b % 4 == 3: [S.d(46, b, 3.5, 50)]
        if b in (4, 6, 12, 14):
            for o, p, dur in hook: S.n('hook', 11, nt(p[:-1], int(p[-1])), b + int(o // 4), o % 4, dur, 76)
    return S


# 2 LO-FI GROOVE - head-nod: swung boom-bap, Rhodes seventh chords, fingered bass, a little guitar answer. 86 BPM.
def lofi():
    S = Song(86, 16, swing=0.55); P = [('F', 'maj9'), ('E', 'min7'), ('D', 'min9'), ('C', 'maj7')]
    lick = [(0, 'A4', .5), (.5, 'C5', .5), (1, 'E5', 1), (2.5, 'D5', .5), (3, 'C5', 1)]
    for b in range(S.bars):
        r, k = P[b % 4]; c = chord(r, k, 3)
        for e, l in [(0, 1.4), (1.75, .6), (2.5, 1.4)]:
            for x in c: S.n('keys', 4, x + 12, b, e + .02 * c.index(x), l, 60)
        bn = nt(r, 2); [S.n('bass', 33, bn + (7 if e == 2.75 else 0), b, e, .5, 84) for e in [0, .75, 2, 2.75]]
        for e in [0, 1.75, 2.25]: S.d(36, b, e, 96)
        for e in [1, 3]: S.d(38, b, e, 72)
        for i in range(8): S.d(42, b, i * .5, 40 if i % 2 else 54)
        if b % 2 == 1 and b >= 4:
            for o, p, dur in lick: S.n('gtr', 26, nt(p[:-1], int(p[-1])), b, o, dur, 64)
    return S


# 3 AFRO PULSE - warm, light Afrobeats-inspired groove (home for many of our members): marimba 3-3-2 pattern, kalimba hook,
# shaker 16ths, congas, rim, syncopated bass, clean guitar picking. 104 BPM, C major.
def afro():
    S = Song(104, 16); P = [('C', 'maj'), ('A', 'min'), ('F', 'maj'), ('G', 'maj')]
    hook = [(0, 'G5', .5), (.75, 'E5', .5), (1.5, 'D5', .5), (2, 'C5', .75), (3, 'D5', .5), (3.5, 'E5', .5)]
    for b in range(S.bars):
        r, k = P[b % 4]; c = chord(r, k, 4); full = b >= 2
        for i, e in enumerate([0, .75, 1.5, 2, 2.75, 3.5]): S.n('mar', 12, c[i % 3], b, e, .4, 72)
        for i, e in enumerate([.5, 1.25, 2.5, 3.25]): S.n('gtr', 27, c[(i + 1) % 3] + 12, b, e, .2, 50)
        if full:
            bn = nt(r, 2); [S.n('bass', 33, bn + (12 if e == 2.5 else 0), b, e, .4, 88) for e in [0, .75, 2.5, 3]]
            for e in [0, 1.5, 2.5]: S.d(36, b, e, 90)
            for e in [1, 3]: S.d(37, b, e + .0, 66)
            for i in range(16): S.d(82, b, i * .25, 26 if i % 2 else 38)
            for e, p in [(.5, 63), (1.25, 64), (2.75, 63), (3.5, 64)]: S.d(p, b, e, 58)
        if b >= 4 and b % 2 == 0:
            for o, p, dur in hook: S.n('kal', 108, nt(p[:-1], int(p[-1])), b, o, dur, 80)
    return S


# 4 MOMENTUM - cinematic keynote feel: driving staccato strings in 8ths, piano motif, low strings, soft timpani pulse,
# hats from bar 5, claps in the second half. 100 BPM, D minor.
def momentum():
    S = Song(100, 16); P = [('D', 'min'), ('A#', 'maj'), ('F', 'maj'), ('C', 'maj')]
    motif = [(0, 'A5', .5), (.5, 'F5', .5), (1, 'D5', .5), (1.5, 'F5', .5), (2, 'A5', 1), (3, 'G5', 1)]
    for b in range(S.bars):
        r, k = P[b % 4]; c = chord(r, k, 4)
        for i in range(8): S.n('str', 45 if b < 4 else 48, c[[0, 2, 1, 2][i % 4]], b, i * .5, .35, 66 if i % 2 else 80)
        S.n('low', 42, nt(r, 2), b, 0, 4, 64); S.n('low', 42, nt(r, 3), b, 0, 4, 52)
        for e in [0, 2]: S.d(36, b, e, 86 if b >= 2 else 64)
        S.n('timp', 47, nt(r, 2) + (0 if r != 'A#' else -12), b, 0, 1, 70)
        if b >= 4:
            for i in range(16): S.d(42, b, i * .25, 30 if i % 2 else 42)
        if b >= 8:
            for e in [1, 3]: S.d(39, b, e, 56)
        if b >= 4 and b % 2 == 0:
            for o, p, dur in motif: S.n('pno', 0, nt(p[:-1], int(p[-1])), b, o, dur, 78)
        if b % 4 == 3: [S.d(t, b, e, 60) for t, e in [(45, 3), (47, 3.25), (48, 3.5), (50, 3.75)]]
    return S


# 5 SUNRISE - bright acoustic pop: piano on the off-beats, nylon guitar picking, claps, bass, a whistled-flute hook. 108 BPM, G major.
def sunrise():
    S = Song(108, 16); P = [('G', 'add9'), ('D', 'maj'), ('E', 'min7'), ('C', 'maj9')]
    hook = [(0, 'B5', .5), (.5, 'D6', .5), (1, 'B5', .5), (1.5, 'A5', 1), (3, 'G5', .5), (3.5, 'A5', .5), (4, 'B5', 1.5), (6, 'D6', 1)]
    for b in range(S.bars):
        r, k = P[b % 4]; c = chord(r, k, 4)
        for e in [.5, 1.5, 2.5, 3.5]: [S.n('pno', 0, x, b, e, .35, 58) for x in c[:3]]
        for i in range(8): S.n('gtr', 24, chord(r, k, 3)[[0, 2, 1, 2][i % 4]], b, i * .5, .5, 62)
        bn = nt(r, 2); [S.n('bass', 33, bn, b, e, .45, 84) for e in [0, 1.5, 2, 3]]
        if b >= 2:
            for e in [0, 2.5]: S.d(36, b, e, 90)
            for e in [1, 3]: S.d(39, b, e, 54)
            for i in range(8): S.d(42, b, i * .5, 26 if i % 2 else 36)
        if b in (4, 6, 12, 14):
            for o, p, dur in hook: S.n('flute', 73, nt(p[:-1], int(p[-1])) - 12, b + int(o // 4), o % 4, dur, 82)
    return S


SONGS = [('song-1-discovery', discovery), ('song-2-lofi-groove', lofi), ('song-3-afro-pulse', afro), ('song-4-momentum', momentum), ('song-5-sunrise', sunrise)]


def render(S, out_mp3, lufs=-18.0):
    with tempfile.TemporaryDirectory() as td:
        mid, wav = os.path.join(td, 's.mid'), os.path.join(td, 's.wav'); S.m.write(mid)
        subprocess.run(['fluidsynth', '-ni', '-g', '0.5', '-r', str(SR), '-F', wav, SF2, mid], check=True, capture_output=True)
        x, sr = sf.read(wav); x = x if x.ndim == 2 else np.stack([x, x], 1)
        L = int(round(S.length() * sr)); y = np.zeros((L, 2)); y[:min(L, len(x))] = x[:L]
        tail = x[L:]; y[:len(tail)] += tail[:L]  # fold the ringing tail onto the start: a seamless loop
        y /= np.abs(y).max() + 1e-9; y *= 0.9; mid2 = os.path.join(td, 'm.wav'); sf.write(mid2, y, sr)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', mid2, '-af', f'loudnorm=I={lufs}:TP=-1.5:LRA=11', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '160k', out_mp3], check=True)


if __name__ == '__main__' and os.environ.get('ROUND') != '2':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'; os.makedirs(out, exist_ok=True)
    only = sys.argv[2:] if len(sys.argv) > 2 else None
    for name, fn in SONGS:
        if only and not any(o in name for o in only): continue
        p = os.path.join(out, name + '.mp3'); render(fn(), p); print('ok', p, round(fn().length(), 1), 's')


# ---- Round 2 (owner 1 Dec 2026, late evening: "a little bit similar to the one we already have ... a little bit calming and still
# engaging"): the current site song's own warm pads (calmbed.py) under each one, plus a gentle pulse, a bass and a melody.
PAD_SETS = {}


def calm_plus(name, bpm, prog, bars_per_chord, parts):
    S = Song(bpm, 16); S.pads = []
    for b in range(S.bars):
        ci = (b // bars_per_chord) % len(prog); r, k = prog[ci]
        if b % bars_per_chord == 0: S.pads.append((S.t(b, 0), bars_per_chord * 4 * S.beat, [nt(r, 2)] + chord(r, k, 3)))
        parts(S, b, r, k, b % bars_per_chord)
    return S


def glow():  # felt piano arpeggio in 8ths, soft kick and shaker, a bell answer. 92 BPM.
    hook = [(0, 'E5', 1), (1, 'G5', .5), (1.5, 'B5', 1.5), (3, 'A5', 1)]
    def P(S, b, r, k, i):
        c = chord(r, k, 4)
        for j in range(8): S.n('pno', 0, c[[0, 2, 1, 3, 2, 1, 3, 2][j] % len(c)], b, j * .5, .6, 52 if j % 2 else 60)
        if b >= 2:
            for e in [0, 2]: S.d(36, b, e, 62)
            for j in range(8): S.d(82, b, j * .5, 20 if j % 2 else 26)
            S.d(37, b, 3, 40)
        if b % 4 == 2:
            for o, p, d in hook: S.n('bell', 11, nt(p[:-1], int(p[-1])), b, o, d, 50)
    return calm_plus('glow', 92, [('C', 'maj9'), ('A', 'min9'), ('F', 'maj7'), ('G', 'add9')], 2, P)


def drift():  # Rhodes on syncopated beats, round bass, soft swung hats and rim. 84 BPM.
    lick = [(0, 'E5', .5), (.5, 'G5', .5), (1, 'A5', 1.5), (3, 'G5', .5), (3.5, 'E5', .5)]
    def P(S, b, r, k, i):
        c = chord(r, k, 3)
        for e, l in [(0, 1.2), (1.5, .5), (2.5, 1.2)]: [S.n('keys', 4, x + 12, b, e, l, 50) for x in c[1:]]
        bn = nt(r, 2); [S.n('bass', 33, bn, b, e, .6, 70) for e in [0, 1.5, 2.5]]
        for e in [0, 2.5]: S.d(36, b, e, 64)
        S.d(37, b, 1, 42); S.d(37, b, 3, 46)
        for j in range(8): S.d(42, b, j * .5, 22 if j % 2 else 30)
        if b % 4 == 3:
            for o, p, d in lick: S.n('vib', 11, nt(p[:-1], int(p[-1])), b, o, d, 58)
    S = calm_plus('drift', 84, [('F', 'maj9'), ('E', 'min7'), ('D', 'min9'), ('C', 'maj7')], 2, P); S.sw = 0.5; return S


def horizon():  # a soft plucked arpeggio in 16ths moving forward, gentle kick from bar 5, warm bass. 100 BPM.
    def P(S, b, r, k, i):
        c = chord(r, k, 4)
        for j in range(16): S.n('harp', 46, c[[0, 1, 2, 3, 4, 3, 2, 1][j % 8] % len(c)], b, j * .25, .3, 48 if j % 4 else 58)
        bn = nt(r, 2); [S.n('bass', 38, bn, b, e, .9, 58) for e in [0, 2]]
        if b >= 4:
            for e in [0, 2]: S.d(36, b, e, 58)
            S.d(39, b, 3, 34)
    return calm_plus('horizon', 100, [('D', 'maj9'), ('B', 'min9'), ('G', 'maj7'), ('A', 'add9')], 2, P)


def heartbeat():  # a soft four-on-the-floor heartbeat, pulsing bass in 8ths, off-beat hats: lounge, not club. 100 BPM.
    def P(S, b, r, k, i):
        bn = nt(r, 2)
        for j in range(8): S.n('bass', 38, bn + (12 if j == 7 else 0), b, j * .5, .35, 52 if j % 2 else 62)
        for e in range(4): S.d(36, b, e, 54)
        for e in [.5, 1.5, 2.5, 3.5]: S.d(42, b, e, 30)
        if b % 2 == 1: S.d(39, b, 3, 30)
        if b >= 4 and b % 4 in (0, 1):
            c = chord(r, k, 4); [S.n('ep', 5, c[q % len(c)] + 12, b, e, .4, 46) for q, e in enumerate([0, .75, 1.5, 2.5])]
    return calm_plus('heartbeat', 100, [('A', 'min9'), ('F', 'maj7'), ('C', 'maj9'), ('G', 'add9')], 2, P)


def morning():  # a hopeful piano melody over moving 8ths, light shaker, a bell answer. 96 BPM.
    mel = [[(0, 'B5', 1), (1, 'A5', .5), (1.5, 'G5', 1), (2.5, 'D5', 1.5)], [(0, 'E5', 1), (1, 'G5', 1), (2, 'A5', 2)],
           [(0, 'G5', 1), (1, 'E5', .5), (1.5, 'D5', 1), (2.5, 'C5', 1.5)], [(0, 'D5', 1), (1, 'F#5', 1), (2, 'A5', 2)]]
    def P(S, b, r, k, i):
        c = chord(r, k, 3)
        for j in range(8): S.n('lh', 0, c[[0, 2, 3, 2][j % 4] % len(c)], b, j * .5, .5, 44)
        if b >= 4 and i == 0:
            for o, p, d in mel[(b // 2) % 4]: S.n('mel', 0, nt(p[:-1], int(p[-1])) - 12, b, o, d, 64)
        if b >= 2:
            for j in range(8): S.d(82, b, j * .5, 16 if j % 2 else 22)
            for e in [0, 2.5]: S.d(36, b, e, 56)
    return calm_plus('morning', 96, [('G', 'maj9'), ('E', 'min9'), ('C', 'maj7'), ('D', 'add9')], 2, P)


SONGS2 = [('song-6-glow', glow), ('song-7-drift', drift), ('song-8-horizon', horizon), ('song-9-heartbeat', heartbeat), ('song-10-morning', morning)]


def render2(S, out_mp3, lufs=-18.0):
    import calmbed as cb
    with tempfile.TemporaryDirectory() as td:
        mid, wav = os.path.join(td, 's.mid'), os.path.join(td, 's.wav'); S.m.write(mid)
        subprocess.run(['fluidsynth', '-ni', '-R', '0', '-g', '0.5', '-r', str(SR), '-F', wav, SF2, mid], check=True, capture_output=True)
        x, sr = sf.read(wav); x = x if x.ndim == 2 else np.stack([x, x], 1); m = x.mean(1)
        L = int(round(S.length() * sr)); n = L + 6 * sr; mus = np.zeros(n); mus[:min(n, len(m))] = m[:n]
        pad = np.zeros(n)
        for st, du, notes in S.pads:
            fr = [440 * 2 ** ((q - 69) / 12) for q in notes]; p = cb.pad(fr, du + 2.5, seed=int(st * 10)); a = int(st * sr); e = min(n, a + len(p)); pad[a:e] += p[:e - a]
        pad = cb.lowpass(pad, 9); rms = lambda v: np.sqrt((v[:L] ** 2).mean()) + 1e-12
        mix = mus / rms(mus) + pad / rms(pad) * 0.85
        mix = cb.reverb(mix, mix=0.28)
        y = mix[:L].copy(); y[:n - L] += mix[L:n]
        y /= np.abs(y).max() + 1e-9; st2 = np.stack([y, np.roll(y, int(0.011 * sr))], 1) * 0.9
        tmp = os.path.join(td, 'm.wav'); sf.write(tmp, st2, sr)
        Sp = np.abs(np.fft.rfft(y)) ** 2; fq = np.fft.rfftfreq(len(y), 1 / sr); pres = 10 * np.log10(Sp[(fq >= 2000) & (fq < 6000)].sum() / Sp.sum())
        tilt = 'treble=g=5:f=3500,' if pres < -24 else ('treble=g=-5:f=3000,' if pres > -18 else '')  # dull mixes get a little air, sharp ones are softened
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-af', tilt + f'loudnorm=I={lufs}:TP=-1.5:LRA=11', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '160k', out_mp3], check=True)


if __name__ == '__main__' and os.environ.get('ROUND') == '2':
    out = sys.argv[1]
    for name, fn in SONGS2:
        p = os.path.join(out, name + '.mp3'); render2(fn(), p); print('ok', p, round(fn().length(), 1), 's')
