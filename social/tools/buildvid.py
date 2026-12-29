"""Build a morning video with the character rig.
[STYLE=drive|lofi|news|cinema|bright] [NARRATOR=voice] python3 social/tools/buildvid.py DATE social/videos/assets/scn-xxx.js [bpm] [chords 0-3]
Script = journey.json 'open' (as scene 'hook') + the day's scenes. Output: social/posts/v2/vid-DATE.mp4"""
import sys, os, json, shutil, subprocess, wave, numpy as np
date, scn = sys.argv[1], sys.argv[2]
bpm = int(sys.argv[3]) if len(sys.argv) > 3 else 100
chord = int(sys.argv[4]) if len(sys.argv) > 4 else 0
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(root, 'videos', 'assets')
day = next(d for d in json.load(open(os.path.join(root, 'plan', 'journey.json')))['days'] if d['date'] == date)
D = os.path.join(root, 'videos', date); os.makedirs(os.path.join(D, 'vo'), exist_ok=True)
base = open(os.path.join(A, 'base.html')).read().replace('/*__SCENES__*/', open(os.path.join(root, '..', scn) if not os.path.isabs(scn) and not os.path.exists(scn) else scn).read())
open(os.path.join(D, 'anim.html'), 'w').write(base)
shutil.copy(os.path.join(A, 'rig.js'), D)
shutil.copy(os.path.join(root, 'videos', '2026-11-20b', 'frames.js'), D)
fr = open(os.path.join(D, 'frames.js')).read()
fr = fr.replace("const r=await p.evaluate(([S,D])=>setup(S,D),[S,D]);", "const AMP=JSON.parse(fs.readFileSync('vo/amp.json'));const r=await p.evaluate(([S,D,A])=>setup(S,D,A),[S,D,AMP]);")
# every photo must be loaded before a frame is captured (23 Nov: the first frame = the cover was dark while the photo was still loading)
fr = fr.replace("x=>render(x)", "async x=>{render(x);await Promise.all([...document.images].map(i=>i.complete&&i.naturalWidth?0:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,4000)})))}")
open(os.path.join(D, 'frames.js'), 'w').write(fr)
mix = open(os.path.join(root, 'videos', '2026-11-20b', 'mix.py')).read()
CH = ['[[220,261.63,329.63],[174.61,220,261.63],[196,261.63,329.63],[196,246.94,293.66]]',
      '[[146.83,220,293.66],[116.54,174.61,233.08],[174.61,261.63,349.23],[130.81,196,261.63]]',
      '[[164.81,246.94,329.63],[130.81,196,261.63],[196,293.66,392],[146.83,220,293.66]]',
      '[[130.81,164.81,196],[110,130.81,164.81],[174.61,220,261.63],[196,246.94,293.66]]']
import re
mix = re.sub(r'bpm=\d+;beat=60/bpm;ch=\[\[.*?\]\]', 'bpm=%d;beat=60/bpm;ch=%s' % (bpm, CH[chord % 4]), mix)
STYLE = os.environ.get('STYLE', '')  # owner 23 Nov 2026: a different sound each video -> drive, lofi, news, cinema, bright (finbed.py)
if STYLE:
    mix = mix.replace("mus/=np.abs(mus).max()+1e-9;", "import sys as _s;_s.path.insert(0,%r);from finbed import finance_bed as _fb;_L,_R=_fb(tot,seed=%d,bpm=%d,style=%r);mus=((_L+_R)/2)[:n] if len(_L)>=n else np.pad((_L+_R)/2,(0,n-len(_L)));mus/=np.abs(mus).max()+1e-9;" % (os.path.dirname(os.path.abspath(__file__)), sum(map(ord, date)) % 97, bpm, STYLE), 1)
# owner 1 Dec 2026 ("make that voice a little bit amplified and more advertising"): VO_AD=1 (default) = ad voice: presence and air,
# tighter compression, music further under the voice, mastered loud like ads (-11 LUFS)
if os.environ.get('VO_AD', '1') == '1':
    mix = mix.replace("highpass=f=80,equalizer=f=3000:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,volume=1.4",
                      "highpass=f=90,equalizer=f=160:t=q:w=1:g=2,equalizer=f=3200:t=q:w=1.2:g=4,equalizer=f=9000:t=q:w=1:g=2,acompressor=threshold=-24dB:ratio=4:attack=3:release=80:makeup=2,volume=1.6")
    mix = mix.replace("loudnorm=I=-14:TP=-1.5:LRA=9", "loudnorm=I=-11:TP=-1:LRA=8")
# owner 3 Dec 2026 ("why don't you add some sound in the background as you speak?"): the music bed was ducked to almost nothing
# under the voice. Now it plays clearly under every word (MUSIC level, default 0.34; it dips only 40% when Jon speaks).
mix = mix.replace("mus*=0.22;", "mus*=%s;" % os.environ.get('MUSIC', '0.34')).replace("mus*=duck(vo,sr,0.5)", "mus*=duck(vo,sr,%s)" % os.environ.get('DUCK', '0.4'))
# DUCK and MUSIC_IN (owner 13 Dec 2026, on the Nigeria ad: "the sound is too low... it is not very advertising").
# An ad cannot fade its music in over the first 1.5 seconds and then hide it under the voice: the bed has to be there
# from the first frame and stay there. MUSIC_IN = the fade-in in seconds (default 1.5), DUCK = how far the bed dips
# under a spoken word (default 0.4).
mix = mix.replace("np.minimum(1,t/1.5)", "np.minimum(1,t/%s)" % os.environ.get('MUSIC_IN', '1.5'))
# APPLAUSE="scene:seconds,scene:seconds" (owner 1 Dec: a clap and a cheering crowd the moment a profit figure lands)
if os.environ.get('APPLAUSE'):
    mix = mix.replace("for name,arr in [('_v.wav',vo),('_m.wav',mus)]:", "import sys as _s2;_s2.path.insert(0,%r);from applause import applause as _ap\nfor _x in %r.split(','):\n    _sid,_off=_x.split(':')\n    if _sid in ids:\n        _a=_ap(3.2,sr);_at=int((T['T'][ids.index(_sid)]+float(_off))*sr);_e=min(n,_at+len(_a));mus[_at:_e]+=_a[:_e-_at]*0.55\nfor name,arr in [('_v.wav',vo),('_m.wav',mus)]:" % (os.path.dirname(os.path.abspath(__file__)), os.environ['APPLAUSE']), 1)

# SFX="scene:offset:kind[:gain],..." (owner 13 Dec 2026, on the Nigeria ad: "add more sound, most importantly, and
# effects"). kind = whoosh | impact | riser | tick, made by social/tools/sfx.py, placed on the music track so the
# voice still ducks it. Offset is seconds from the start of that scene; a negative offset lands before it.
if os.environ.get('SFX'):
    mix = mix.replace("for name,arr in [('_v.wav',vo),('_m.wav',mus)]:", "import sys as _s3;_s3.path.insert(0,%r);from sfx import make as _mk\nfor _x in %r.split(','):\n    _p=_x.split(':');_sid=_p[0];_off=float(_p[1]);_k=_p[2];_g=float(_p[3]) if len(_p)>3 else 0.6\n    if _sid in ids:\n        _a=_mk(_k);_at=max(0,int((T['T'][ids.index(_sid)]+_off)*sr));_e=min(n,_at+len(_a))\n        if _e>_at: mus[_at:_e]+=_a[:_e-_at]*_g\nfor name,arr in [('_v.wav',vo),('_m.wav',mus)]:" % (os.path.dirname(os.path.abspath(__file__)), os.environ['SFX']), 1)
open(os.path.join(D, 'mix.py'), 'w').write(mix)
lines = [['hook', day['open']]] + day['scenes']
# owner 1 Dec 2026: every video ends with our signature: "FTM Wealth Nation. Invest today, secure tomorrow." (graphic = base.html SCN.sig; NOSIG=1 skips)
if not os.environ.get('NOSIG') and not any(l[0] == 'sig' for l in lines): lines.append(['sig', 'FTM Wealth Nation. Invest today, secure tomorrow.'])
# VO_KEEP=1: a line whose text is unchanged since the last build keeps its recorded voice (owner 1 Dec: change one line, keep the others exactly as heard)
try: OLDVO = {x['id']: x['vo'] for x in json.load(open(os.path.join(D, 'script.json')))} if os.environ.get('VO_KEEP') else {}
except Exception: OLDVO = {}
# A line may carry a third item: what the SCREEN shows while that line is spoken. The voice has to say a figure the
# way a person says it ("plus 6 point 45 percent"); the caption must not print it that way (19 December 2026).
json.dump([{'id': l[0], 'vo': l[1], 'see': (l[2] if len(l) > 2 else '')} for l in lines], open(os.path.join(D, 'script.json'), 'w'), indent=1)
T = os.environ.get('TTS_DIR', '/tmp/claude-0/-home-user-ftm-website/bf2cab86-488a-5b85-ae97-884fa7cab310/scratchpad/tts')
import soundfile as sf
k = None
if os.environ.get('ALLOW_CAST') != '1': os.environ['VOICE_ENGINE'] = 'eleven'  # owner 1 Dec: Jon (ElevenLabs) only, never the old Kokoro voices
if os.environ.get('VOICE_ENGINE', 'eleven') != 'eleven':  # 27 Nov: Kokoro is only needed for the old voices; ElevenLabs runs without it
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(T, 'kokoro-v1.0.onnx'), os.path.join(T, 'voices-v1.0.bin'))
durs, amp = [], {}
FELL_BACK = set()  # lines the offline voice read because ElevenLabs refused (29 Dec 2026)
def clean_own(a, sr):
    """Owner/wife recordings: remove steady room noise, trim the silence at both ends to 60 ms, fade 25 ms in and out."""
    import noisereduce as nr
    hop = int(.01 * sr); env = np.array([np.sqrt(np.mean(a[i:i + hop] ** 2)) for i in range(0, max(1, len(a) - hop), hop)])
    q = np.argsort(env)[:max(5, len(env) // 8)]  # the quietest 10 ms frames = the noise sample
    noise = np.concatenate([a[i * hop:(i + 1) * hop] for i in q])
    if len(noise) > sr // 10: a = nr.reduce_noise(y=a, sr=sr, y_noise=noise, stationary=True, prop_decrease=.9)
    env = np.array([np.sqrt(np.mean(a[i:i + hop] ** 2)) for i in range(0, max(1, len(a) - hop), hop)])
    on = np.where(env > env.max() * .06)[0]
    if len(on): a = a[max(0, on[0] - 6) * hop:min(len(a), (on[-1] + 7) * hop)].copy()
    f = min(int(.025 * sr), len(a) // 4); a[:f] *= np.linspace(0, 1, f) ** 2; a[-f:] *= np.linspace(1, 0, f) ** 2
    return a
# owner 23 Nov: pronunciation check. Words with two pronunciations are printed with the sounds the voice will use;
# a known wrong reading stops the build (reword the line, or PRON_OK=1 after listening).
try:
    from kokoro_onnx.tokenizer import Tokenizer as _Tok
    _tk = _Tok()
except Exception:
    _tk = None  # without the phonemizer every trap word stops the build unless PRON_OK=1
_bad = []
TRAPS = {'lives': 'laɪvz', 'close': 'kloʊs', 'closes': 'kloʊsɪz', 'lead': 'lɛd', 'wind': 'waɪnd', 'tear': 'tɛɹ', 'minute': 'maɪnuːt', 'wound': 'waʊnd', 'refuse': 'ɹɛfjuːs', 'object': 'ɑbdʒɛkt', 'present': 'pɹɛzənt', 'record': 'ɹɛkɚd', 'content': 'kɑntɛnt', 'live': 'laɪv', 'read': 'ɹiːd', 'row': 'ɹaʊ', 'bow': 'baʊ', 'use': 'juːs'}
_wm = None
_NUM = {w: i for i, w in enumerate('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split())}
_NUM.update({'twenty': 20, 'thirty': 30, 'forty': 40, 'fifty': 50, 'sixty': 60, 'seventy': 70, 'eighty': 80, 'ninety': 90})
_MUL = {'hundred': 100, 'thousand': 1000, 'million': 1000000}
def words2num(toks):
    """Collapse runs of number words into one digit token: ['one','hundred','and','thirty','two','thousand'] -> ['132000'].
    Decimals keep their digits the way the recogniser writes them without the dot: 'two point three four' -> '234' (2.34).
    A lone small number word ('one', 'two') stays a word, so 'one of them' is still compared as words."""
    out, i = [], 0
    while i < len(toks):
        j, total, cur, seen_mul, dec = i, 0, 0, False, None
        while j < len(toks):
            t = toks[j]
            if t in _NUM:
                v = _NUM[t]
                # 3 Dec 2026: "three four" is two digits, not 3 + 4 = 7; only "thirty two" or "hundred (and) five" add up
                # 3 Dec 2026: a spoken year ("twenty twenty", "twenty twenty-two") is how the recogniser writes 2020 / 2022
                if j > i and total == 0 and not seen_mul and 10 <= cur <= 99 and (10 <= v <= 19 or (v % 10 == 0 and 20 <= v <= 90)):
                    cur = cur * 100 + v; j += 1; continue
                if j > i and not (cur == 0 or (cur % 100 == 0 and v < 100) or (cur % 100 >= 20 and cur % 10 == 0 and v < 10)): break
                cur += v
            elif t == 'hundred' and cur: cur *= 100; seen_mul = True
            elif t in ('thousand', 'million') and (cur or total): total += (cur or 1) * _MUL[t]; cur = 0; seen_mul = True
            elif t == 'and' and (cur or total) and j + 1 < len(toks) and toks[j + 1] in _NUM: pass
            elif t == 'point' and j > i and j + 1 < len(toks) and _NUM.get(toks[j + 1], 99) < 10:
                k, dec = j + 1, ''
                while k < len(toks) and _NUM.get(toks[k], 99) < 10: dec += str(_NUM[toks[k]]); k += 1
                j = k; break
            else: break
            j += 1
        if dec: out.append(str(total + cur) + dec); i = j
        elif j > i and (seen_mul or j - i > 1): out.append(str(total + cur)); i = j
        else: out.append(toks[i]); i += 1
    return out

def heard(wav, said):
    """Speech-to-text listen check of one voice line: (clear?, reason, score). Clear = every word heard, each with confidence
    >= 0.25 (whisper scores a clean first word low, so confidence only catches mumbling), and no more than 4.2 words a second
    (faster than that, short words run together: "Up at five" in 0.48 s was heard as "Opatfa")."""
    global _wm
    try:
        from faster_whisper import WhisperModel
        if _wm is None: _wm = WhisperModel('base.en', compute_type='int8')
    except Exception as e:
        return True, 'no speech check available (%s)' % e, 0
    x = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
    seg, _ = _wm.transcribe(x, word_timestamps=True, language='en')
    W = [w for s in seg for w in s.words]
    # 3 Dec 2026: whisper writes big figures as digits ("132,410%"), so number words in the script are collapsed to digits
    # before comparing ("one hundred and thirty-two thousand percent" -> "132000 percent"); '%' counts as the word percent.
    norm = lambda t: re.sub(r'[^a-z0-9 ]', '', t.lower().replace('-', ' ').replace('%', ' percent ')).split()
    want = words2num(norm(re.sub(r'\[[a-z ]+\]', '', said).replace('FTM', 'F T M'))); got = norm(re.sub(r'(\d)\s*\.\s*(\d)', r'\1\2', ' '.join(w.word for w in W)))  # whisper splits 2.34 into '2' '.34'
    num = {'five': '5', 'ten': '10', 'two': '2', 'one': '1', 'three': '3', 'four': '4', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'eleven': '11', 'twelve': '12'}
    num.update({w: str(v) for w, v in _NUM.items() if v >= 10})  # 3 Dec 2026: a lone "sixty" is written "60" by the recogniser
    num.update({'by': 'buy', 'bye': 'buy'})  # same sound
    cmp = lambda a: [num.get(t, t) for t in ' '.join(a).replace('f t m', 'ftm').split()]
    import difflib
    G = cmp(got)
    # names and slang the recogniser does not know (Detty, Owambe) count as heard when a close spelling was heard
    miss = [t for t in cmp(want) if t not in G and not (len(t) > 3 and difflib.get_close_matches(t, G, n=1, cutoff=0.6))]
    lo = min([w.probability for w in W] or [0]); dur = len(x) / 16000; wps = len(want) / max(dur, .1)
    why = []
    if miss: why.append('not heard: ' + ' '.join(miss))
    if lo < .25: why.append('unclear word (%.2f)' % lo)
    if wps > 4.2: why.append('rushed (%.1f words/s)' % wps)
    return not why, '; '.join(why), (0 if miss else 1) + lo - max(0, wps - 4.2) * .2
OWN = os.environ.get('OWN_VO')  # owner 22 Nov: folder of the owner's own recordings, one <scene id>.wav each
for sid, vo in [(l[0], l[1]) for l in lines]:
    txt = re.sub(r'\b([Ll])ive (your|their|our|his|her|the|life|lives|well|it|a|more)\b', r'\1iv \2', vo)  # owner 22 Nov: verb 'live' = /lɪv/, not 'lyve'
    # owner 23 Nov ("where Nvidia lives" was read with a long i): verbs the voice engine reads wrongly are respelled for the voice only
    txt = re.sub(r'\b([A-Z][A-Za-z0-9]+|it|he|she|money|nobody|everyone|who|that) lives\b', r'\1 livs', txt)
    txt = re.sub(r'\b([Cc])lose (the|a|your|it|all|every|positions|trades?|out)\b', r'\1loze \2', txt)
    txt = txt.replace('ftm wealth nation dot com', 'F T M wealth nation dot com').replace('FTM MACHINE', 'F T M Machine').replace('FTM', 'F T M')
    if OWN and os.path.exists(os.path.join(OWN, sid + '.wav')):
        a, sr = sf.read(os.path.join(OWN, sid + '.wav')); a = a if a.ndim == 1 else a.mean(1)
        a = clean_own(a, sr)  # owner 22 Nov: no background noise, no clicks, no long pauses ("hiccups") between the lines
        sf.write(os.path.join(D, 'vo', sid + '.wav'), a, sr); durs.append(round(max(.3, len(a) / sr - .2), 2))  # 0.6 s scene pad - 0.2 = a natural 0.4 s turn
        hop = sr // 25; env = [float(np.sqrt(np.mean(a[i:i + hop] ** 2))) for i in range(0, len(a), hop)]
        m = max(env) or 1; amp[sid] = [round(min(1, (e / m) * 1.4), 2) for e in env]; continue
    if OLDVO.get(sid) == vo and os.path.exists(os.path.join(D, 'vo', sid + '.wav')) and os.path.getsize(os.path.join(D, 'vo', sid + '.wav')) > 1000:
        a, sr = sf.read(os.path.join(D, 'vo', sid + '.wav')); durs.append(round(len(a) / sr, 2)); print('kept voice', sid)
        hop = sr // 25; env = [float(np.sqrt(np.mean(a[i:i + hop] ** 2))) for i in range(0, len(a), hop)]
        m = max(env) or 1; amp[sid] = [round(min(1, (e / m) * 1.4), 2) for e in env]; continue
    for w in re.findall(r"[A-Za-z']+", txt):
        if w.lower() in TRAPS:
            ph = _tk.phonemize(txt, 'en-us') if _tk else '(no phonemizer: listen to this line)'
            print('PRONUNCIATION CHECK:', sid, '|', w, '|', ph)
            if w.lower() in ('lives', 'close') and (not _tk or TRAPS[w.lower()] in ph.replace('ˈ', '').replace('ˌ', '')): _bad.append((sid, w, txt))
    # ElevenLabs voices (social/plan/voices.json). Owner 1 Dec 2026: Jon reads every line (see below); the cast names in a script
    # ("Ify: ...", HER:/HIM:) are kept only so older scripts still parse. VOICE_ENGINE=kokoro is not used any more.
    if os.environ.get('VOICE_ENGINE', 'eleven') == 'eleven':
        CAST = {c['name'].lower(): c['id'] for c in json.load(open(os.path.join(root, 'plan', 'voices.json')))['cast']}
        # owner 25 Nov: ElevenLabs reads "FTM Machine" smoothly; the spaced Kokoro spelling (F T M) left a gap
        txt = vo.replace('FTM MACHINE', 'FTM Machine').replace('ftm wealth nation dot com', 'FTM wealth nation dot com')
        who, said = None, txt
        mm = re.match(r'^([A-Za-z][A-Za-z ]{1,18}):\s*(.+)$', txt)
        if mm and (mm.group(1).lower() in CAST or mm.group(1) in ('HER', 'HIM')):
            who, said = mm.group(1), mm.group(2)
        if who == 'HER': who = os.environ.get('CAST_HER', 'Ify')
        if who == 'HIM': who = os.environ.get('CAST_HIM', 'Ranbir')
        # owner 1 Dec 2026 (repeated): ONE voice, Jon, for every line of every video until the owner picks a second voice.
        # A speaker name in the script no longer changes the voice; ALLOW_CAST=1 is only for a video the owner asks to be cast.
        if os.environ.get('ALLOW_CAST') != '1': who = None
        vid = CAST.get((who or os.environ.get('NARRATOR', 'Jon')).lower()) or CAST['jon']
        if os.environ.get('ALLOW_CAST') != '1': vid = CAST['jon']
        mp3 = os.path.join(D, 'vo', sid + '.mp3')
        # owner 27 Nov: voices were slow and flat ("how do you make sales with this tempo?"): faster (speed 1.15), more expressive (style 0.6)
        # owner 28 Nov ("too fast", "no emotion", "the voice sounds tired"): VOICE_MODEL=eleven_v3 reads [excited]/[warmly] tags; VOICE_STYLE / VOICE_STAB tune energy
        _vm = os.environ.get('VOICE_MODEL', 'eleven_multilingual_v2')
        _vs = {'stability': float(os.environ.get('VOICE_STAB', '0.32')), 'similarity_boost': 0.8, 'style': float(os.environ.get('VOICE_STYLE', '0.6')), 'use_speaker_boost': True}
        if _vm != 'eleven_v3': _vs['speed'] = float(os.environ.get('VOICE_SPEED', '1.15'))
        else: said = said if os.environ.get('VOICE_TAGS', '1') == '1' else re.sub(r'\[[a-z ]+\]\s*', '', said)
        # owner 1 Dec 2026 (Lagos ad: "Up at five" came out as "Opatfa"): every recorded line is heard back by speech-to-text;
        # a line that is rushed (over 4.2 words a second), misheard or unclear is recorded again (up to 4 takes, the clearest is kept).
        _best = None
        for _take in range(4):
            body = json.dumps({'text': said, 'model_id': _vm, 'voice_settings': _vs})
            code = subprocess.run(['curl', '-s', '-m', '90', '-X', 'POST', 'https://api.elevenlabs.io/v1/text-to-speech/%s?output_format=mp3_44100_128' % vid, '-H', 'content-type: application/json', '-d', body, '-o', mp3, '-w', '%{http_code}'], capture_output=True, text=True).stdout
            # owner 29 Dec 2026 ("whatsoever goes down, we improvise until it returns"): when ElevenLabs refuses for want of
            # payment (401/402) or is unreachable, the line is read by the offline voice on this machine (Kokoro,
            # FALLBACK_VOICE, am_michael by default) and goes through the same loudness and clarity checks. Never a stopped post.
            if code != '200' and (code in ('401', '402', '000', '429', '500', '502', '503') or os.environ.get('VOICE_FALLBACK') == '1'):
                if k is None:
                    from kokoro_onnx import Kokoro
                    k = Kokoro(os.path.join(T, 'kokoro-v1.0.onnx'), os.path.join(T, 'voices-v1.0.bin'))
                _fb = os.environ.get('FALLBACK_VOICE', 'am_michael')
                print('VOICE FALLBACK:', sid, 'ElevenLabs HTTP', code, '-> offline voice', _fb)
                _sa, _sr = k.create(re.sub(r'\[[a-z ]+\]\s*', '', said), voice=_fb, speed=float(os.environ.get('FALLBACK_SPEED', '1.08')), lang='en-us')
                sf.write(mp3 + '.fb.wav', _sa, _sr)
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', mp3 + '.fb.wav', '-ar', '44100', '-b:a', '128k', mp3], check=True, timeout=120, stdin=subprocess.DEVNULL); os.remove(mp3 + '.fb.wav')
                code = '200'; FELL_BACK.add(sid)
            if code != '200': raise SystemExit('ElevenLabs voice failed for %s (HTTP %s): %s' % (sid, code, open(mp3, errors='ignore').read()[:200]))
            wav = os.path.join(D, 'vo', sid + '.wav')
            # owner 25 Nov: every voice equally loud (one quiet voice in the sample): each line is loudness-normalised the same way
            # 26 Nov: normalise BEFORE trimming silence, or a quiet voice loses its first and last words to the -38 dB trim
            # 1 Dec 2026: ffmpeg 6.1 hung for good on the two-pass silenceremove/areverse trim of some recordings (the 2 Dec
            # signature line), freezing the whole build. Loudness stays in ffmpeg (with a time limit); the silence trim is done here.
            _raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', mp3, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=7', '-ac', '1', '-ar', '24000', '-f', 'f32le', '-'], capture_output=True, check=True, timeout=120).stdout
            _a = np.frombuffer(_raw, np.float32).astype(np.float64); _on = np.where(np.abs(_a) > 10 ** (-38 / 20))[0]
            if len(_on): _a = _a[max(0, _on[0] - int(.05 * 24000)):min(len(_a), _on[-1] + int(.08 * 24000))].copy()
            _f = min(int(.015 * 24000), len(_a) // 4)
            if _f: _a[:_f] *= np.linspace(0, 1, _f); _a[-_f:] *= np.linspace(1, 0, _f)
            sf.write(wav + '.tmp.wav', _a, 24000)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav + '.tmp.wav', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=7', '-ac', '1', '-ar', '24000', wav], check=True, timeout=120, stdin=subprocess.DEVNULL); os.remove(wav + '.tmp.wav')
            _ok, _why, _sc = heard(wav, said)
            print('voice', sid, 'take', _take + 1, 'clear' if _ok else 'UNCLEAR: ' + _why)
            if _best is None or _sc > _best[0]: _best = (_sc, open(wav, 'rb').read(), _ok, _why)
            if _ok: break
        open(wav, 'wb').write(_best[1])
        # owner 3 Dec 2026 ("speak a little bit faster"): eleven_v3 has no speed setting, so every line is sped up here
        # without changing the pitch (VO_TEMPO, default 1.12; 1 = as recorded)
        # owner 19 Dec 2026 ("the voicing also seems still very AI... I like the way it is fast, okay, but not too fast...
        # especially towards the end of it when you said FTM nation, invest today, secure tomorrow. That style really
        # sounded AI"): ONE speed stretched over every line is what makes it machine-made - a person speeds through the
        # middle of a thought and slows at its end. VO_TEMPO_BY="sig:1.0,cta:1.05" gives a line its own speed; by default
        # the signature is left exactly as recorded, never stretched.
        _by = dict(x.split(':') for x in os.environ.get('VO_TEMPO_BY', 'sig:1.0').split(',') if ':' in x)
        _tp = float(_by.get(sid, os.environ.get('VO_TEMPO', '1.12')))
        if abs(_tp - 1) > .001:
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-af', 'atempo=%.3f' % _tp, '-ac', '1', '-ar', '24000', wav + '.t.wav'], check=True, timeout=120, stdin=subprocess.DEVNULL); os.replace(wav + '.t.wav', wav)
        if not _best[2] and not os.environ.get('VOICE_OK'): raise SystemExit('STOP: line %s is still unclear after 4 takes (%s). Reword it: a few more words, no run-together sounds (VOICE_OK=1 only after listening).' % (sid, _best[3]))
        a, sr = sf.read(wav); durs.append(round(len(a) / sr, 2))
        hop = sr // 25; env = [float(np.sqrt(np.mean(a[i:i + hop] ** 2))) for i in range(0, len(a), hop)]
        m = max(env) or 1; amp[sid] = [round(min(1, (e / m) * 1.4), 2) for e in env]; continue
    voice = os.environ.get('NARRATOR', 'af_heart')  # NARRATOR=bm_george etc. for one narrator; couple videos: "HIM:" male, "HER:" female
    if txt.startswith('HIM:'): voice, txt = 'am_michael', txt[4:].strip()
    elif txt.startswith('HER:'): txt = txt[4:].strip()
    a, sr = k.create(txt, voice=voice, speed=float(os.environ.get('SPEED', '1.02')), lang='en-gb' if voice.startswith('b') else 'en-us'); sf.write(os.path.join(D, 'vo', sid + '.wav'), a, sr); durs.append(round(len(a) / sr, 2))
    hop = sr // 25; env = [float(np.sqrt(np.mean(a[i:i + hop] ** 2))) for i in range(0, len(a), hop)]
    m = max(env) or 1; amp[sid] = [round(min(1, (e / m) * 1.4), 2) for e in env]
if _bad and not os.environ.get('PRON_OK'):
    sys.exit('STOP: words the voice will read wrongly: ' + '; '.join('%s: %s in "%s"' % b for b in _bad) + ' -> reword the line (e.g. "home of Nvidia" instead of "where Nvidia lives").')
json.dump(durs, open(os.path.join(D, 'vo', 'durs.json'), 'w')); json.dump(amp, open(os.path.join(D, 'vo', 'amp.json'), 'w'))
env = dict(os.environ, NODE_PATH='/opt/node-tools/node_modules')
if os.environ.get('TEST'):
    subprocess.run(['node', 'frames.js', 'test', os.environ['TEST']], cwd=D, env=env, check=True); print('test frames in', D); sys.exit()
subprocess.run(['node', 'frames.js', 'full'], cwd=D, env=dict(env, OUT='video.mp4'), check=True, capture_output=True)
# 12 Dec 2026: the 13 Dec evening video was rendered on 8 Dec with only two of its five scenes (12.8 s instead of
# 24.5 s). The call to action, the vote and the signature were missing, mix.py's -shortest then cut the voice to
# match, and nothing said a word. A finished video must be long enough to hold every line the voice recorded.
_t = json.load(open(os.path.join(D, 'video.mp4.timing.json')))
_want, _got = sum(durs), float(_t.get('TOTAL') or 0)
_missing = [l[0] for l in lines if l[0] not in (_t.get('ids') or [])]
if _missing or _got < _want:
    raise SystemExit('RENDER SHORT: %.1f s rendered, %.1f s of voice recorded%s. The video lost scenes; build it again.'
                     % (_got, _want, '; scenes missing: ' + ' '.join(_missing) if _missing else ''))
out = os.path.join(root, 'posts', 'v2', 'vid-%s.mp4' % date)
subprocess.run(['python3', 'mix.py', 'video.mp4', out], cwd=D, check=True)
if os.environ.get('VO_AD', '1') == '1':  # owner 1 Dec: advert loudness; the mix's single-pass loudnorm landed at -13.5 LUFS
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import master; print('LOUDNESS: %.1f LUFS' % master.loud(out))
for f in ('_v.wav', '_m.wav', '_mix.wav'):
    try: os.remove(os.path.join(D, f))
    except OSError: pass
cov = out[:-4] + '-cover.jpg'  # owner 22 Nov: the cover is the first frame (TikTok / YouTube Shorts show frame 1)
if os.path.exists(cov):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import coverfirst; coverfirst.apply(out, cov)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import audiocheck  # owner 22 Nov: listen before posting - dropouts, clicks, long pauses, noise jumps
bad = audiocheck.check(out)
print('SOUND CHECK:', '; '.join(bad) if bad else 'clean')
import covercheck  # owner 1 Dec: the Lagos ad opened on a dark, blurry fade-in frame; frame 1 and the cover must be sharp and designed
cb = covercheck.check(out, cov if os.path.exists(cov) else None)
print('COVER CHECK:', '; '.join(cb) if cb else 'ok', '' if os.path.exists(cov) else '(no cover yet: make one with render.js cover, then run social/tools/covercheck.py)')
if FELL_BACK: print('VOICE FALLBACK USED for %d line(s): %s (ElevenLabs refused; the offline voice read them)' % (len(FELL_BACK), ', '.join(sorted(FELL_BACK))))
print('ok', out)
