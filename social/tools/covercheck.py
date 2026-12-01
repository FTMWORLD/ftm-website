"""Cover check (owner 1 Dec 2026: the Lagos ad's cover was a dark, blurry fade-in frame on every platform). Every video we post must open
on its designed cover: frame 1 (what TikTok, YouTube Shorts and feeds show) and the -cover.jpg must be full size (1080x1920), bright
enough and sharp. python3 social/tools/covercheck.py <video.mp4> [cover.jpg]  -> prints COVER OK, or COVER BAD with the reasons and exits 1."""
import sys, subprocess, tempfile, os, numpy as np
from PIL import Image
def stats(path):
    im = Image.open(path).convert('L'); a = np.asarray(im, dtype=float)
    lap = np.abs(a[1:-1, 1:-1] * 4 - a[:-2, 1:-1] - a[2:, 1:-1] - a[1:-1, :-2] - a[1:-1, 2:])
    return im.size, a.mean(), lap.var(), (a > 200).mean()
def check(video, cover=None):
    bad = []; tmp = os.path.join(tempfile.mkdtemp(), 'f1.png')
    subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-i', video, '-frames:v', '1', tmp], check=True)
    for name, p in [('frame 1', tmp)] + ([('cover', cover)] if cover else []):
        size, mean, sharp, bright = stats(p)
        if size != (1080, 1920): bad.append('%s is %dx%d, not 1080x1920' % (name, size[0], size[1]))
        if mean < 35: bad.append('%s is too dark (mean %.0f)' % (name, mean))
        if sharp < 60: bad.append('%s is blurry (sharpness %.0f, needs 60+)' % (name, sharp))
        if bright < 0.004: bad.append('%s has no clear text or bright figure' % name)
    return bad
if __name__ == '__main__':
    b = check(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    print('COVER OK' if not b else 'COVER BAD: ' + '; '.join(b)); sys.exit(1 if b else 0)
