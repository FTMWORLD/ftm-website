"""The website's day songs (owner 17 December 2026: the music follows what the day IS in the world - a country's
national day, a religious or world day). Each piece is FTM's own synthesis, copyright-free, built on the same calm
pads as the FTM song (social/tools/calmbed.py): no anthem recording, no borrowed melody, nothing to licence.

One piece per musical region of the world and one per occasion, plus the real anthems whose music is out of
copyright, played by FTM on the same pads (A below). data/daymusic.json says which day takes which.
python3 social/tools/daysong.py [id ...]   ->  sound/day/<id>.mp3   (all of them when no id is given)
"""
import os, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from calmbed import pad, bell, lowpass, reverb, SR

NOTES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def f(n):
    """f('A3') = 220.0 ; 'Eb4', 'F#2' also work."""
    s = NOTES[n[0]]; i = 1
    while i < len(n) and n[i] in '#b':
        s += 1 if n[i] == '#' else -1; i += 1
    return 440.0 * 2 ** ((s - 9 + (int(n[i:]) - 4) * 12) / 12)


# id: (chords, bell notes per chord, seconds per chord, how loud the bells are, how low the drone sits)
P = {
    'af':      (['F2 C3 F3 A3 C4', 'C3 G3 C4 E4 G4', 'D3 A3 D4 F4 A4', 'Bb2 F3 Bb3 D4 F4'],
                ['A4 C5', 'G4 E5', 'F4 A4', 'D5 F5'], 6.0, 0.13, 1),
    'arab':    (['D2 A2 D3 F#3 A3', 'Bb2 D3 F3 A3 D4', 'G2 D3 G3 Bb3 D4', 'A2 E3 A3 C#4 E4'],
                ['F#4 G4', 'Bb4 A4', 'D5 C5', 'E5 C#5'], 6.5, 0.12, 1),
    'india':   (['C2 G2 C3 E3 G3', 'C2 G2 Db3 F3 Ab3', 'C2 G2 C3 F3 Ab3', 'C2 G2 B3 E4 G4'],
                ['E4 F4', 'Ab4 Db5', 'F4 Ab4', 'B4 C5'], 7.0, 0.11, 1),
    'asia':    (['D3 A3 D4 E4 F#4', 'B2 F#3 B3 D4 E4', 'G2 D3 G3 A3 B3', 'A2 E3 A3 B3 D4'],
                ['F#5 A5 B5', 'D5 E5', 'B4 D5', 'A4 B4 E5'], 5.5, 0.16, 0),
    'latin':   (['A2 E3 A3 C#4 E4', 'F#2 C#3 F#3 A3 C#4', 'D3 A3 D4 F#4 A4', 'E3 B3 E4 G#4 B4'],
                ['C#5 E5', 'A4 C#5', 'F#5 A5', 'B4 G#5'], 5.5, 0.14, 1),
    'med':     (['Bb2 F3 Bb3 D4 F4', 'C3 G3 C4 E4 G4', 'F2 C3 F3 A3 C4', 'Eb3 Bb3 Eb4 G4 Bb4'],
                ['D5 F5', 'E5 G5', 'A4 C5', 'G4 Bb4'], 6.0, 0.12, 1),
    'nordic':  (['E2 B2 E3 G3 B3', 'C3 G3 C4 E4 G4', 'A2 E3 A3 C4 E4', 'B2 F#3 B3 D4 F#4'],
                ['B4 E5', 'G4 B4', 'E5 A5', 'F#5 D5'], 7.5, 0.10, 1),
    'slav':    (['D2 A2 D3 F3 A3', 'Bb2 F3 Bb3 D4 F4', 'F2 C3 F3 A3 C4', 'A2 E3 A3 C#4 E4'],
                ['F4 A4', 'D5 F5', 'C5 A4', 'E5 C#5'], 6.5, 0.11, 1),
    'euro':    (['G2 D3 G3 B3 D4', 'C3 G3 C4 E4 G4', 'E3 B3 E4 G4 B4', 'D3 A3 D4 F#4 A4'],
                ['B4 D5', 'E5 G5', 'G4 B4', 'F#5 A5'], 6.5, 0.11, 1),
    'anglo':   (['G2 D3 G3 B3 D4', 'F2 C3 F3 A3 C4', 'C3 G3 C4 E4 G4', 'D3 A3 D4 F4 A4'],
                ['D5 B4', 'A4 C5', 'G5 E5', 'F5 A4'], 6.0, 0.12, 1),
    'pacific': (['C3 G3 C4 E4 A4', 'F2 C3 F3 A3 D4', 'G2 D3 G3 B3 E4', 'A2 E3 A3 C4 E4'],
                ['A4 E5', 'D5 F5', 'B4 E5', 'C5 A4'], 7.0, 0.11, 1),
    'noel':    (['F2 C3 F3 A3 C4', 'Bb2 F3 Bb3 D4 F4', 'C3 G3 C4 E4 G4', 'A2 E3 A3 C4 F4'],
                ['A4 C5 F5', 'D5 F5', 'E5 G5', 'C5 A4'], 5.5, 0.17, 1),
    'easter':  (['D3 A3 D4 F#4 A4', 'G2 D3 G3 B3 D4', 'A2 E3 A3 C#4 E4', 'B2 F#3 B3 D4 F#4'],
                ['F#5 A5', 'B4 D5', 'C#5 E5', 'D5 F#5'], 6.0, 0.14, 1),
    'eid':     (['C2 G2 C3 E3 G3', 'F2 C3 F3 A3 C4', 'Bb2 F3 Bb3 D4 F4', 'G2 D3 G3 Bb3 D4'],
                ['E4 F4 G4', 'A4 C5', 'Bb4 D5', 'D5 Bb4'], 6.5, 0.12, 1),
    'diwali':  (['C3 G3 C4 E4 G4', 'D3 A3 D4 F#4 A4', 'G2 D3 G3 B3 E4', 'A2 E3 A3 C4 E4'],
                ['E5 F#5 G5', 'A4 D5', 'B4 E5', 'C5 E5'], 5.5, 0.17, 1),
    'lunar':   (['F2 C3 F3 G3 A3', 'C3 G3 C4 D4 F4', 'D3 A3 D4 F4 G4', 'A2 E3 A3 C4 D4'],
                ['A4 C5 D5', 'F5 G5', 'D5 F5', 'C5 D5'], 5.5, 0.16, 0),
    'newyear': (['C3 G3 C4 E4 G4', 'A2 E3 A3 C4 E4', 'F2 C3 F3 A3 C4', 'G2 D3 G3 B3 D4'],
                ['E5 G5', 'C5 E5', 'A4 C5', 'D5 B4'], 5.5, 0.15, 1),
    'peace':   (['C3 G3 B3 D4 E4', 'A2 E3 G3 B3 C4', 'F2 F3 A3 C4 E4', 'G2 D3 G3 B3 E4'],
                ['E5 G5', 'C5 E5', 'A4 C5', 'D5 G5'], 8.0, 0.09, 1),
    'remember':(['B2 F#3 B3 D4 F#4', 'G2 D3 G3 B3 D4', 'E2 B2 E3 G3 B3', 'F#2 C#3 F#3 A3 C#4'],
                ['D5', 'B4', 'G4', 'F#4'], 8.5, 0.08, 1),
}


# The real anthems, played by FTM on calm pads: never a recording, and only where the MUSIC itself is out of
# copyright (the composer is named with the year he died in api/_lib/daymusic.js, or the tune is older than any
# copyright). One is added at a time, each one listened to before it goes up.
# id: (chords, melody [(note, beats)], seconds per beat, beats per chord, how loud the melody is)
A = {
    'a-GB': (['G2 D3 G3 B3 D4', 'D3 A3 D4 F#4 A4', 'E2 B2 E3 G3 B3', 'G2 D3 G3 B3 D4',
              'D3 A3 D4 F#4 A4', 'G2 D3 G3 B3 D4', 'G2 D3 G3 B3 D4', 'D3 A3 D4 F#4 A4',
              'C3 G3 C4 E4 G4', 'A2 E3 A3 C4 E4', 'G2 D3 G3 B3 D4', 'C3 G3 C4 E4 G4',
              'D3 A3 D4 F#4 A4', 'G2 D3 G3 B3 D4'],
             [('G4', 1), ('G4', 1), ('A4', 1),
              ('F#4', 1.5), ('G4', .5), ('A4', 1),
              ('B4', 1), ('B4', 1), ('C5', 1),
              ('B4', 1.5), ('A4', .5), ('G4', 1),
              ('A4', 1), ('G4', 1), ('F#4', 1),
              ('G4', 3),
              ('D5', 1), ('D5', 1), ('D5', 1),
              ('D5', 1.5), ('C5', .5), ('B4', 1),
              ('C5', 1), ('C5', 1), ('C5', 1),
              ('C5', 1.5), ('B4', .5), ('A4', 1),
              ('B4', 1), ('C5', 1), ('D5', 1),
              ('E5', 1), ('D5', 1), ('C5', 1),
              ('B4', 1.5), ('A4', .5), ('G4', 1),
              ('G4', 3)], 0.78, 3, 0.20),
    'a-FR': (['G2 D3 G3 B3 D4', 'G2 D3 G3 B3 D4', 'D3 A3 D4 F#4 A4', 'G2 D3 G3 B3 D4'],
             [('D4', .5), ('D4', .75), ('D4', .25),
              ('G4', 1), ('G4', 1), ('A4', 1), ('A4', 1),
              ('D5', 1.5), ('B4', .5), ('G4', 1), ('G4', .5), ('F#4', .5),
              ('G4', 1), ('A4', 1), ('A4', 4.5)], 0.56, 4, 0.22),
    'a-US': (['C3 G3 C4 E4 G4', 'C3 G3 C4 E4 G4', 'G2 D3 G3 B3 D4', 'C3 G3 C4 E4 G4',
              'C3 G3 C4 E4 G4', 'G2 D3 G3 B3 D4', 'C3 G3 C4 E4 G4', 'G2 D3 G3 B3 D4',
              'C3 G3 C4 E4 G4'],
             [('G4', .75), ('E4', .25),
              ('C4', 1), ('E4', 1), ('G4', 1),
              ('C5', 2), ('E5', 1),
              ('D5', .75), ('C5', .25), ('E4', 1), ('F#4', 1),
              ('G4', 2), ('G4', .5), ('G4', .5),
              ('E5', 1), ('D5', 1), ('C5', 1),
              ('B4', 2), ('A4', .75), ('B4', .25),
              ('C5', 1), ('C5', 1), ('G4', 1),
              ('E4', 1), ('C4', 4)], 0.62, 3, 0.20),
    'a-IN': (['C3 G3 C4 E4 G4', 'G2 D3 G3 B3 D4', 'C3 G3 C4 E4 G4', 'C3 G3 C4 E4 G4',
              'C3 G3 C4 E4 G4', 'F2 C3 F3 A3 C4', 'G2 D3 G3 B3 D4', 'C3 G3 C4 E4 G4'],
             [('C4', 1), ('C4', 1), ('C4', 1), ('C4', 1),
              ('D4', 1), ('E4', 1), ('E4', 1), ('E4', 1),
              ('E4', 1), ('F4', 1), ('E4', 1), ('D4', 1),
              ('C4', 1), ('D4', 1), ('C4', 2),
              ('E4', 1), ('E4', 1), ('E4', 1), ('E4', 1),
              ('F4', 1), ('G4', 1), ('G4', 1), ('G4', 1),
              ('G4', 1), ('A4', 1), ('G4', 1), ('F4', 1),
              ('E4', 2), ('C4', 2)], 0.52, 4, 0.20),
}


ALOOPS = {'a-GB': 1, 'a-FR': 4, 'a-US': 2, 'a-IN': 2}


def anthem(aid, loops=None):
    """FTM's own calm reading of an anthem whose music is free: pads underneath, the melody on bells."""
    chords, mel, beat_s, cb, ml = A[aid]
    loops = loops or ALOOPS.get(aid, 2)
    CH = [[f(x) for x in c.split()] for c in chords]
    beats = sum(b for _, b in mel)
    one = len(CH) * cb
    if abs(beats - one) > 1e-6:
        raise SystemExit('%s: the melody is %g beats, its chords are %g' % (aid, beats, one))
    T = beats * beat_s * loops
    tail = 6.0
    n = int((T + tail) * SR)
    mix = np.zeros(n)
    for L in range(loops):
        base = L * beats * beat_s
        for i, c in enumerate(CH):
            a0 = int((base + i * cb * beat_s) * SR)
            p = pad(c, cb * beat_s + 3.0, seed=i + 7 * L)
            b = min(n, a0 + len(p))
            if a0 < n:
                mix[a0:b] += p[:b - a0]
            s2 = pad([c[0] / 2], cb * beat_s + 3.0, seed=100 + i) * 0.85
            b = min(n, a0 + len(s2))
            if a0 < n:
                mix[a0:b] += s2[:b - a0]
        t = base
        for note, bt in mel:
            s0 = int(t * SR)
            bb = bell(f(note), max(1.6, bt * beat_s + 1.4)) * ml
            e = min(n, s0 + len(bb))
            if s0 < n:
                mix[s0:e] += bb[:e - s0]
            t += bt * beat_s
    mix = reverb(lowpass(mix, 9))
    Ln = int(T * SR)
    out = mix[:Ln].copy()
    out[:n - Ln] += mix[Ln:n]
    out /= np.abs(out).max() + 1e-9
    return np.stack([out, np.roll(out, int(0.011 * SR))], 1) * 0.8


def build(pid, loops=2):
    chords, bells, chord_s, bl, sub = P[pid]
    CH = [[f(x) for x in c.split()] for c in chords]
    BE = [[f(x) for x in b.split()] for b in bells]
    steps = len(CH) * loops; T = steps * chord_s; tail = 6.0
    n = int((T + tail) * SR); mix = np.zeros(n)
    for i in range(steps):
        c = CH[i % len(CH)]; a = int(i * chord_s * SR)
        p = pad(c, chord_s + 3.0, seed=i); b = min(n, a + len(p))
        if a < n: mix[a:b] += p[:b - a]
        if sub:
            s2 = pad([c[0] / 2], chord_s + 3.0, seed=100 + i) * 0.9; b = min(n, a + len(s2))
            if a < n: mix[a:b] += s2[:b - a]
        row = BE[i % len(BE)]
        for k, fr in enumerate(row):
            s = a + int((1.2 + k * (chord_s - 1.6) / max(1, len(row))) * SR)
            bb = bell(fr, 3.0) * bl; e = min(n, s + len(bb))
            if s < n: mix[s:e] += bb[:e - s]
    mix = reverb(lowpass(mix, 9))
    L = int(T * SR); out = mix[:L].copy(); out[:n - L] += mix[L:n]
    out /= np.abs(out).max() + 1e-9
    return np.stack([out, np.roll(out, int(0.011 * SR))], 1) * 0.8


if __name__ == '__main__':
    ids = sys.argv[1:] or (list(P) + list(A))
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, '..', '..', 'sound', 'day'); os.makedirs(out, exist_ok=True)
    for pid in ids:
        wav = os.path.join(out, pid + '.wav'); mp3 = os.path.join(out, pid + '.mp3')
        sf.write(wav, anthem(pid) if pid in A else build(pid), SR)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '80k',
                        '-af', 'loudnorm=I=-24:TP=-3:LRA=7', mp3], check=True)
        os.remove(wav)
        print('ok', pid, round(os.path.getsize(mp3) / 1024), 'KB')
