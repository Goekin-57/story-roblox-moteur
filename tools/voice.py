"""v4.1: narration -> voice.wav + words.json, aligned on the story text, with natural pauses.
    python voice.py narration.mp3 [--para 1.2] [--sent 0.45] [--comma 0.3] [--lead 0.4]
- transcribes with faster-whisper (small, cached), aligns the recognised words on the "line"s of story.json
  (spelling of story.json kept for the subtitles),
- lengthens the silences: at least --para s between scenes ("seq"), --sent s after . ! ? inside a scene,
  cutting only inside the existing silence (never inside a word), with 20 ms fades,
- a shot can ask for a beat after its line: "pauseAfter": 0.5 (seconds of silence before the next shot's words),
- writes voice.wav (48 kHz mono) and words.json [{w, start, end}].
"""
import sys, json, re, difflib, subprocess, os
import numpy as np, soundfile as sf

args = sys.argv[1:]
src = args[0]
opt = lambda k, d: float(args[args.index(k) + 1]) if k in args else d
PARA, SENT, COMMA, LEAD = opt('--para', 1.2), opt('--sent', 0.45), opt('--comma', 0.0), opt('--lead', 0.4)
SR = 48000
story = json.load(open('story.json', encoding='utf-8'))

subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', str(SR), '/tmp/_voice_raw.wav'], check=True)
audio, _ = sf.read('/tmp/_voice_raw.wav', dtype='float32')

from faster_whisper import WhisperModel
model = WhisperModel('small', device='cpu', compute_type='int8')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '16000', '/tmp/_voice_16k.wav'], check=True)
a16, _ = sf.read('/tmp/_voice_16k.wav', dtype='float32')   # numpy input: no dependency on the PyAV version
segs, _ = model.transcribe(a16, language='fr', word_timestamps=True, beam_size=5)
rec = [dict(w=w.word.strip(), start=w.start, end=w.end) for s in segs for w in s.words if w.word.strip()]

norm = lambda t: re.sub(r"[^\w]", '', t.lower().replace('’', "'"))
def toks(t):
    return [x for x in re.split(r"[\s'’\-]+", t) if norm(x)]
# the story words, with the scene and whether a sentence ends on them
txt, whole = [], []   # whole: the words as written (qu'un, Bourg-les-Blocs), for the subtitles
for sh in story['shots']:
    line = sh.get('line', '')
    ws = []
    for word in line.split():   # French spacing: "maisons !" -> "maisons !" stays one written word
        if not norm(word) and ws: ws[-1] += '\u00a0' + word
        elif norm(word): ws.append(word)
    for word in ws:
        whole.append(word)
        for x in toks(word):
            txt.append(dict(w=x, seq=sh.get('seq', sh.get('set')), sent=bool(re.search(r'[.!?…]$', word)) and x == toks(word)[-1],
                            comma=word.endswith(',') and x == toks(word)[-1], extra=0.0, parent=len(whole) - 1))
    if txt and sh.get('pauseAfter'): txt[-1]['extra'] = float(sh['pauseAfter'])   # comic / dramatic beat after this shot's line
# split recognised words the same way, keeping their timing (shared evenly)
R = []
for w in rec:
    parts = toks(w['w']) or [w['w']]
    d = (w['end'] - w['start']) / len(parts)
    for k, p in enumerate(parts):
        R.append(dict(w=p, start=w['start'] + k * d, end=w['start'] + (k + 1) * d))
m = difflib.SequenceMatcher(None, [norm(x['w']) for x in txt], [norm(x['w']) for x in R], autojunk=False)
tim = [None] * len(txt)
for a, b, n in m.get_matching_blocks():
    for k in range(n):
        tim[a + k] = (R[b + k]['start'], R[b + k]['end'])
miss = [i for i, t in enumerate(tim) if t is None]
# unmatched story words: share the time between their matched neighbours
i = 0
while i < len(tim):
    if tim[i] is None:
        j = i
        while j < len(tim) and tim[j] is None: j += 1
        a = tim[i - 1][1] if i > 0 else 0.0
        b = tim[j][0] if j < len(tim) else len(audio) / SR
        for k in range(i, j): tim[k] = (a + (b - a) * (k - i) / (j - i), a + (b - a) * (k - i + 1) / (j - i))
        i = j
    else: i += 1
print(f'{len(txt)} mots du texte, {len(rec)} reconnus, {len(miss)} recalés sans correspondance')

# quiet point inside a gap (lowest 20 ms energy) where silence can be inserted
def quiet(a, b):
    a, b = int(a * SR), int(b * SR)
    if b - a < int(0.04 * SR): return (a + b) // 2
    win = int(0.02 * SR); e = np.convolve(audio[a:b] ** 2, np.ones(win) / win, 'same')
    return a + int(np.argmin(e))
inserts = []  # (sample, seconds of silence to add)
for k in range(len(txt) - 1):
    gap = tim[k + 1][0] - tim[k][1]
    want = max(PARA if txt[k + 1]['seq'] != txt[k]['seq'] else SENT if txt[k]['sent'] else COMMA if txt[k]['comma'] else 0, txt[k]['extra'])
    if want and gap < want:
        inserts.append((quiet(tim[k][1], tim[k + 1][0]), want - max(0.0, gap)))
out, last, shift, fade = [np.zeros(int(LEAD * SR), np.float32)], 0, [], int(0.02 * SR)
for pos, add in inserts:
    seg = audio[last:pos].copy()
    if len(seg) > 2 * fade: seg[-fade:] *= np.linspace(1, 0, fade);
    if out and len(seg) > 2 * fade and shift: seg[:fade] *= np.linspace(0, 1, fade)
    out.append(seg); out.append(np.zeros(int(add * SR), np.float32)); shift.append((pos / SR, add))
    last = pos
tail = audio[last:].copy()
if shift and len(tail) > 2 * fade: tail[:fade] *= np.linspace(0, 1, fade)
out.append(tail)
voice = np.concatenate(out)
sf.write('voice.wav', voice, SR)
def moved(t):
    return t + LEAD + sum(add for pos, add in shift if pos <= t + 1e-4)
words = []
for x, (a, b) in zip(txt, tim):   # one entry per written word, from its first to its last piece
    if words and words[-1]['_p'] == x['parent']: words[-1]['end'] = round(moved(b), 3)
    else: words.append(dict(w=whole[x['parent']], start=round(moved(a), 3), end=round(moved(b), 3), _p=x['parent']))
for w in words: w.pop('_p')
if '--pieces' in args:   # older stories: one entry per piece (qu, un), as the first V4.1 renders used
    words = [dict(w=x['w'], start=round(moved(a), 3), end=round(moved(b), 3)) for x, (a, b) in zip(txt, tim)]
json.dump(words, open('words.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(f'voice.wav : {len(voice) / SR:.1f} s (brut {len(audio) / SR:.1f} s, {len(shift)} pauses allongées)')
