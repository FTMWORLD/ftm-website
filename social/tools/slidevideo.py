"""Turns result slides into a 9:16 video with FTM's own vibrant finance music (no third-party music, so no copyright claims).
python3 social/tools/slidevideo.py out.mp4 slide1.jpg slide2.jpg ...   (each slide 5 s, slow zoom, soft crossfade)
Owner 23 Nov: the one result video carries the red "Tap the link in our bio" badge (TAP=0 turns it off), centred in the top band."""
import sys, subprocess, wave, numpy as np, os, tempfile
out, slides = sys.argv[1], sys.argv[2:]
per, fade, sr = float(os.environ.get('PER', 5)), 0.6, 48000
tot = per * len(slides) - fade * (len(slides) - 1)
tmp = tempfile.mkdtemp()
# owner 3 Dec 2026 ("they were looking so tiny in the screen with a lot of space left"): the 2 Dec slides were drawn at 1680x2300
# and shrunk by half into the safe zone. Slides must be made at the safe-zone size (social/tools/factslides.js, 840x1150) and fill it.
# SIZECHECK=0 skips this only for drafts.
if os.environ.get('SAFE', '1') == '1' and os.environ.get('SIZECHECK', '1') == '1':
    from PIL import Image
    bad = []
    for s_ in slides:
        im = Image.open(s_).convert('L'); w_, h_ = im.size; k_ = min(840 / w_, 1150 / h_)
        px = im.point(lambda v: 255 if v > 150 else 0).getbbox()  # bright pixels = text, figures, buttons
        fill = 0 if not px else ((px[3] - px[1]) * k_) / 1150
        if k_ < 0.75: bad.append('%s: drawn at %dx%d, would be shrunk to %d%% (make it 840x1150 with social/tools/factslides.js)' % (s_, w_, h_, k_ * 100))
        elif fill < 0.55: bad.append('%s: words fill only %d%% of the screen height (needs 55%%+): bigger text or more lines' % (s_, fill * 100))
    if bad: sys.exit('SLIDES TOO SMALL:\n  ' + '\n  '.join(bad))
# video: each slide centred on a navy 1080x1920 canvas with a slow zoom, then crossfades
parts = []
for i, s in enumerate(slides):
    p = os.path.join(tmp, 'p%d.mp4' % i)
    # owner 29 Nov ("ours is so messy, the others are clean"): TikTok/Reels lay their own tabs (top), buttons (right edge)
    # and caption (bottom ~25%) over the video. SAFE=1 (default) keeps every slide inside the visible safe zone:
    # y 330..1480, 840 wide; owner 1 Dec 2026: on the exact horizontal centre (x 120..960), the badge just above it.
    if os.environ.get('SAFE', '1') == '1':
        bx, by, bw, bh = 120, 330, 840, 1150
        vf = ("scale=w=%d:h=%d:force_original_aspect_ratio=decrease,pad=1080:1920:%d+(%d-iw)/2:%d+(%d-ih)/2:color=0x0b1640,"
              "zoompan=z='min(zoom+0.0005,1.03)':d=%d:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30,format=yuv420p" % (bw, bh, bx, bw, by, bh, int(per * 30)))
    else:
      vf = ("scale=1080:-1,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x0b1640,"
            "zoompan=z='min(zoom+0.0007,1.04)':d=%d:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30,format=yuv420p" % int(per * 30))
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-loop', '1', '-i', s, '-vf', vf, '-t', str(per), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', p], check=True)
    parts.append(p)
if len(parts) == 1:
    vid = parts[0]
else:
    inputs = sum([['-i', p] for p in parts], [])
    fc, last, off = '', '[0:v]', 0.0
    for i in range(1, len(parts)):
        off += per - fade
        lab = '[v%d]' % i
        fc += '%s[%d:v]xfade=transition=fade:duration=%s:offset=%s%s;' % (last, i, fade, round(off, 2), lab)
        last = lab
    vid = os.path.join(tmp, 'v.mp4')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y'] + inputs + ['-filter_complex', fc.rstrip(';'), '-map', last, '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', vid], check=True)
# music (owner 20 Nov: "a more finance sound that is vibrant"): a driving market-news bed at 122 bpm, minor chords,
# pulsing bass with a soft sidechain pump, plucked stabs, a bell motif, crisp hats and claps, a riser and whoosh into every
# slide change, an impact at the start and a final hit. Stereo. Our own synthesis, so no copyright claims.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from finbed import finance_bed
cuts = [round((per - fade) * i, 3) for i in range(1, len(slides))]
L, R = finance_bed(tot, cuts, sr)
wav = os.path.join(tmp, 'm.wav')
st = np.empty(2 * len(L)); st[0::2], st[1::2] = L, R
o = wave.open(wav, 'w'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(sr); o.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes()); o.close()
if os.environ.get('TAP', '1') != '0':
    from PIL import Image, ImageDraw, ImageFont
    S2 = 2; fnt = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf' if os.path.exists('/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf') else '/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf', 34 * S2)
    txt = os.environ.get('TAPTEXT', 'Tap the link in our bio'); tw = int(fnt.getlength(txt)); H = 74 * S2; W = tw + 112 * S2
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, W - 1, H - 1], radius=H // 2, fill=(229, 50, 62, 240))
    ax, ay = 26 * S2, 22 * S2; d.rounded_rectangle([ax, ay + 8 * S2, ax + 26 * S2, ay + 24 * S2], radius=8 * S2, outline='white', width=5 * S2); d.rounded_rectangle([ax + 16 * S2, ay + 8 * S2, ax + 42 * S2, ay + 24 * S2], radius=8 * S2, outline='white', width=5 * S2)  # link icon
    d.text((86 * S2, H // 2), txt, font=fnt, fill='white', anchor='lm')
    im = im.resize((W // S2, H // S2), Image.LANCZOS); tapf = os.path.join(tmp, 'tap.png'); im.save(tapf)
    v2 = os.path.join(tmp, 'vt.mp4')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', vid, '-loop', '1', '-i', tapf, '-filter_complex', "[1]format=rgba,fade=in:st=0.3:d=0.4:alpha=1[t];[0][t]overlay=%s:shortest=1,format=yuv420p" % ('(W-w)/2:244' if os.environ.get('SAFE', '1') == '1' else '(W-w)/2:150'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', v2], check=True)
    vid = v2
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', vid, '-i', wav, '-filter_complex', '[1]loudnorm=I=-14:TP=-1.5:LRA=7[a]', '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-shortest', '-movflags', '+faststart', out], check=True)
if os.environ.get('NOSIG') != '1':  # owner 1 Dec 2026: every video ends with the FTM signature (social/tools/signature.py)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import signature; signature.add(out)
print('ok', out, round(tot, 1))
