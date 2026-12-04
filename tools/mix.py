"""v4: sound mix of a story.json, with a cache (the mix is redone only when its own inputs change, never after a
purely visual fix). Run from the story folder after plan.py:  python mix.py   -> mix.wav (48 kHz stereo)
story.json "audio" (all optional; files are looked up in the story folder, then in the engine's sons/):
  "music": [ { "file": "musique.mp3", "from": "s01", "to": "s20", "gain": -17 } ]   several pieces cross-fade (emotion changes)
  "amb":   { "rue": { "file": "ville_circulation.mp3", "gain": -24 } }              one loop per set, on its own track
  per shot: "sfx": [ ["porte_bois.mp3", 0.2, -6, -0.4] ]   file, time (fraction of the shot), gain dB, pan -1..1
            "silence": true   music fades out on this shot (dramatic silence); "tension": 0..1 lifts the music a little
Rules kept from the skill: ambiences ~15 dB under the voice and 7 dB more while it speaks, high frequencies softened,
music ducked under the voice, fades of 1-2 s, final peak at -1.2 dB."""
import hashlib, json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
TOOLS = os.path.dirname(os.path.abspath(__file__)); SONS = os.path.join(os.path.dirname(TOOLS), 'sons')
story = json.load(open('story.json', encoding='utf-8')); shots = json.load(open('shots.json'))
A = story.get('audio', {}); byid = {s['id']: s for s in shots}; sinfo = {s['id']: s for s in story['shots']}
D = shots[-1]['start'] + shots[-1]['dur']
def find(f):
    for p in (f, os.path.join('sons', f), os.path.join(SONS, f), os.path.join(SONS, f + '.mp3')):
        if os.path.exists(p): return p
    raise SystemExit(f'son introuvable : {f}')
# ---- cache: only audio inputs and timings
used = (['voice.wav'] if os.path.exists('voice.wav') else []) + [find(m['file']) for m in A.get('music', [])] + [find(a['file']) for a in A.get('amb', {}).values()] + \
       [find(x[0]) for sh in story['shots'] for x in sh.get('sfx', [])]
key = hashlib.sha256(json.dumps([open(__file__, encoding='utf-8').read(), A, [(s['id'], s['start'], s['dur']) for s in shots], [(sh['id'], sh.get('sfx'), sh.get('silence'), sh.get('tension'), sh.get('set')) for sh in story['shots']],
                                 [(p, os.path.getsize(p)) for p in used],
                                 [open(p).read() for p in sorted(__import__('glob').glob('shots/*.sfx.json') + __import__('glob').glob('previews/*.sfx.json'))]], sort_keys=True).encode()).hexdigest()[:20]
if os.path.exists('mix.wav') and os.path.exists('mix_cache.json') and json.load(open('mix_cache.json')).get('key') == key and '--force' not in sys.argv:
    print('mix.wav à jour (cache)'); sys.exit(0)

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
db = lambda g: 10 ** (g / 20)
N = int((D + 0.5) * SR)
def place(track, x, at, gain=0.0, pan=0.0):
    a = int(at * SR); x = x[:max(0, N - a)] * db(gain)
    if pan: x = x * np.array([min(1, 1 - pan), min(1, 1 + pan)], np.float32)
    track[a:a + len(x)] += x
def fade(x, fi=1.0, fo=1.5):
    n = len(x); e = np.ones(n, np.float32)
    a, b = min(n, int(fi * SR)), min(n, int(fo * SR))
    if a: e[:a] = np.linspace(0, 1, a)
    if b: e[n - b:] = np.minimum(e[n - b:], np.linspace(1, 0, b))
    return x * e[:, None]
def env(x, win=0.25):  # smoothed loudness envelope (0..1) of a track
    m = np.abs(x).mean(1); k = int(win * SR); c = np.convolve(m, np.ones(k) / k, 'same')
    return np.clip(c / (c.max() + 1e-9) * 4, 0, 1)
t0 = lambda sid: byid[sid]['start']; t1 = lambda sid: byid[sid]['start'] + byid[sid]['dur']

voice = np.zeros((N, 2), np.float32)
if os.path.exists('voice.wav'): v = load('voice.wav'); voice[:min(N, len(v))] = v[:N]
speak = env(voice)
# ---- music: pieces, cross-faded; tension lifts it, "silence" shots fade it out
music = np.zeros((N, 2), np.float32)
for m in A.get('music', []):
    x = load(find(m['file'])); a = t0(m.get('from', shots[0]['id'])); b = t1(m.get('to', shots[-1]['id']))
    x = np.tile(x, (int(np.ceil((b - a) * SR / len(x))) + 1, 1))[:int((b - a) * SR)]
    place(music, fade(x, m.get('fadeIn', 1.5), m.get('fadeOut', 2.0)), a, m.get('gain', -17))
gainc = np.ones(N, np.float32)
for sh in story['shots']:
    if sh['id'] not in byid: continue
    a, b = int(t0(sh['id']) * SR), int(t1(sh['id']) * SR)
    if sh.get('silence'): gainc[a:b] = 0.0
    elif sh.get('tension'): gainc[a:b] = db(3 * sh['tension'])
k = int(0.8 * SR); gainc = np.convolve(gainc, np.ones(k) / k, 'same')
music *= (gainc * (1 - 0.5 * speak))[:, None]  # ducked ~6 dB under the voice
# ---- ambiences: one loop per set, low-passed, under the voice
amb = np.zeros((N, 2), np.float32); lp = butter(4, 3500, 'low', fs=SR, output='sos')
for setname, a_ in A.get('amb', {}).items():
    ids = [s['id'] for s in story['shots'] if s.get('set') == setname and s['id'] in byid]
    if not ids: continue
    runs, cur = [], [ids[0]]  # consecutive shots of the set = one stretch
    order = [s['id'] for s in shots]
    for x in ids[1:]:
        if order.index(x) == order.index(cur[-1]) + 1: cur.append(x)
        else: runs.append(cur); cur = [x]
    runs.append(cur)
    src = sosfilt(lp, load(find(a_['file'])), axis=0).astype(np.float32)
    for r in runs:
        a, b = t0(r[0]), t1(r[-1]); n = int((b - a) * SR)
        x = np.tile(src, (n // len(src) + 2, 1))[:n]
        place(amb, fade(x, 1.2, 1.2), a, a_.get('gain', -24), a_.get('pan', 0))
amb *= (1 - (1 - db(-7)) * speak)[:, None]
# ---- sound effects, placed on the image (fraction of the shot), with pan
sfx = np.zeros((N, 2), np.float32)
for sh in story['shots']:
    for e in sh.get('sfx', []):
        f, at = e[0], e[1] if len(e) > 1 else 0; g = e[2] if len(e) > 2 else -6; pan = e[3] if len(e) > 3 else 0
        place(sfx, fade(load(find(f)), 0.02, 0.15), t0(sh['id']) + at * byid[sh['id']]['dur'], g, pan)
# ---- synced foley: events recorded during the render (shots/<id>.sfx.json): steps, doors, pick-ups, cries…
FOLEY = os.path.join(SONS, 'foley')
if not os.path.isdir(FOLEY) or len(os.listdir(FOLEY)) < 30:
    subprocess.run([sys.executable, os.path.join(TOOLS, 'foley.py')], check=True)
GAIN = {'step': -17, 'door_open': -8, 'door_close': -7, 'stone_slide': -6, 'pickup': -12, 'drop': -10, 'land': -9, 'thud': -6, 'cloth': -16, 'bark': -8, 'meow': -10,
        'roar': -4, 'shout': -10, 'magic': -9, 'rumble': -3, 'thunder': -2, 'water': -8, 'crash': -3, 'engine': -12}
nf = 0; fcache = {}
if story.get('foley', True):
    for s_ in shots:
        f = next((p for p in (os.path.join('shots', s_['id'] + '.sfx.json'), os.path.join('previews', s_['id'] + '.sfx.json')) if os.path.exists(p)), None)
        if not f: continue
        for k, ev in enumerate(json.load(open(f))):
            typ = ev['type']; name = f"step_{ev.get('surface', 'stone')}_{k % 4}" if typ == 'step' else typ
            path = os.path.join(FOLEY, name + '.wav')
            if not os.path.exists(path): continue
            if path not in fcache: fcache[path] = load(path)
            x = fcache[path]
            if ev.get('dur') and typ in ('engine', 'rumble', 'water'): x = np.tile(x, (int(ev['dur'] * SR / len(x)) + 1, 1))[:int(ev['dur'] * SR)]; x = fade(x, 0.3, 0.6)
            g = GAIN.get(typ, -10) - min(18, 20 * np.log10(max(1, ev.get('dist', 4) / 5))) + (3 if ev.get('run') else 0) + (4 * np.log2(max(0.5, ev.get('size', 1))) if typ == 'step' else 0)
            place(sfx, x, s_['start'] + ev['t'], g, 0.7 * ev.get('x', 0)); nf += 1
mix = voice + music + amb + sfx
# loudness: aim at about -14 LUFS (TikTok) with a soft limiter, instead of only normalising the peak
rms = np.sqrt((mix ** 2).mean()) + 1e-9
mix *= db(-16.5) / rms
lim = db(-2.2); over = np.abs(mix) > lim * 0.8
mix[over] = np.sign(mix[over]) * (lim * 0.8 + (lim * 0.2) * np.tanh((np.abs(mix[over]) - lim * 0.8) / (lim * 0.2)))
import wave
with wave.open('mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
json.dump({'key': key}, open('mix_cache.json', 'w'))
# rights: files generated with ElevenLabs on a free plan can't be used commercially and need attribution
readme = open(os.path.join(SONS, 'README.md'), encoding='utf-8').read() if os.path.exists(os.path.join(SONS, 'README.md')) else ''
paid_part = readme.split('**Offre Starter', 1)[1] if '**Offre Starter' in readme else ''   # sons/README.md: files listed after this line were made on a paid plan
eleven = sorted({os.path.basename(p) for p in used[1:] if os.path.basename(p) in readme})
free = [f for f in eleven if f not in paid_part]
voice_free = os.path.exists('voice.wav') and story.get('voicePlan', 'free') == 'free'   # story.json "voicePlan": "starter" when the narration was made on a paid plan
print(f"mix.wav : {D:.1f} s, voix + {len(A.get('music', []))} musique(s) + {len(A.get('amb', {}))} ambiance(s) + {sum(len(s.get('sfx', [])) for s in story['shots'])} bruitage(s) + {nf} bruitage(s) synchronisés")
if free or voice_free:  # foley/ is generated here: free for any use
    print('DROITS : ' + ', '.join((['voix'] if voice_free else []) + free) + ' : offre gratuite ElevenLabs = pas d\'usage commercial, mention '
          '« elevenlabs.io » dans le titre (« Eleven Music » pour la musique). Usage commercial = offre payante au moment de la génération.')
else:
    print('DROITS : voix, musique et sons générés sur une offre payante ElevenLabs ou par le moteur : usage commercial permis (voir sons/LICENCES.md).')
