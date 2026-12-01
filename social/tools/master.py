"""Measured two-pass loudness master (owner 1 Dec 2026: every video loud like an advert, -11 LUFS, true peak -1 dB).
A single-pass loudnorm undershoots on short videos (the Lagos ad came out at -13.5 LUFS), so the file is measured first
and then normalised linearly to the target. The picture is copied untouched.
python3 social/tools/master.py video.mp4 [target_lufs=-11]"""
import sys, os, json, subprocess, re, tempfile, shutil

def measure(path, I=-11):
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'loudnorm=I=%s:TP=-1:LRA=8:print_format=json' % I, '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    return json.loads(re.search(r'\{[^{}]*"input_i"[^{}]*\}', e, re.S).group(0))

def loud(path, I=-11, tol=0.7):
    m = measure(path, I)
    if abs(float(m['input_i']) - I) <= tol: return float(m['input_i'])
    af = ('loudnorm=I={I}:TP=-1:LRA=8:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:'
          'measured_thresh={input_thresh}:offset={target_offset}:linear=true,aresample=48000').format(I=I, **m)
    fd, tmp = tempfile.mkstemp(suffix='.mp4', dir=os.path.dirname(os.path.abspath(path))); os.close(fd)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', path, '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '192k',
                    '-movflags', '+faststart', tmp], check=True)
    shutil.move(tmp, path)
    return float(measure(path, I)['input_i'])

if __name__ == '__main__':
    print('mastered', sys.argv[1], '%.1f LUFS' % loud(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else -11))
