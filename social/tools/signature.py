"""Owner 1 Dec 2026: every video we post (reels, shorts, stories, the 6 p.m. result, ads) ends with our signature: the FTM logo,
"FTM Wealth Nation" and "Invest today, secure tomorrow." on screen, and Jon's voice saying "FTM Wealth Nation. Invest today, secure
tomorrow." The clip is social/videos/assets/signature.mp4 (cut from the owner-approved November results video).
buildvid.py renders its own signature scene; every other video tool calls add() so no video goes out without it.
    python3 social/tools/signature.py <video.mp4> [<out.mp4>]     (in place when no out is given)"""
import os, sys, json, shutil, subprocess, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
SIG = os.path.join(HERE, '..', 'videos', 'assets', 'signature.mp4')

def _probe(p):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height', '-show_entries', 'format=duration', '-of', 'json', p], capture_output=True, text=True, check=True)
    j = json.loads(r.stdout); st = j.get('streams', [])
    v = next((s for s in st if s.get('codec_type') == 'video'), {})
    return {'w': v.get('width', 1080), 'h': v.get('height', 1920), 'audio': any(s.get('codec_type') == 'audio' for s in st), 'dur': float(j.get('format', {}).get('duration', 0))}

def add(src, out=None):
    out = out or src
    i = _probe(src); W, H = i['w'], i['h']
    tmp = tempfile.mkdtemp()
    try:
        dst = os.path.join(tmp, 'out.mp4')
        X = 0.4  # the video dissolves into the signature and its sound crossfades into Jon's line: no gap, no jump
        a0 = '[0:a]aresample=48000,aformat=channel_layouts=stereo[a0];' if i['audio'] else 'anullsrc=r=48000:cl=stereo,atrim=0:%.3f[a0];' % i['dur']
        fc = ('[0:v]fps=25,scale=%d:%d:force_original_aspect_ratio=decrease,pad=%d:%d:(ow-iw)/2:(oh-ih)/2:color=0x0b1640,setsar=1,format=yuv420p,settb=AVTB[v0];' % (W, H, W, H) + a0 +
              '[1:v]fps=25,scale=%d:%d:force_original_aspect_ratio=decrease,pad=%d:%d:(ow-iw)/2:(oh-ih)/2:color=0x0b1640,setsar=1,format=yuv420p,settb=AVTB[v1];' % (W, H, W, H) +
              '[1:a]aresample=48000,aformat=channel_layouts=stereo[a1];'
              '[v0][v1]xfade=transition=fade:duration=%.2f:offset=%.3f[v];[a0][a1]acrossfade=d=%.2f:c1=tri:c2=tri[a]' % (X, max(0.0, i['dur'] - X), X))
        subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-i', src, '-i', SIG, '-filter_complex', fc, '-map', '[v]', '-map', '[a]',
                        '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', dst], check=True)
        shutil.move(dst, out)
    finally: shutil.rmtree(tmp, ignore_errors=True)
    return out

if __name__ == '__main__':
    print(add(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None))
