"""v4: timings of a story.json from its narration (replaces the per-story shotlist scripts).
Each shot has a "line" (the narration it covers). The lines are aligned on words.json (faster-whisper output),
then every shot gets start/dur/frames; a shot without line shares the time of the previous one ("dur" forces a length).
    python plan.py                 -> shots.json (+ checks: missing words, too short shots)
    python plan.py --narration     -> narration.txt for ElevenLabs (lines + emotion tags from "tone"), 1 paragraph per "seq"
Run from the story folder."""
import difflib, json, re, sys, unicodedata

FPS = 30
story = json.load(open('story.json', encoding='utf-8'))
norm = lambda w: re.sub(r"[^a-z0-9]", "", unicodedata.normalize('NFKD', w.lower()).encode('ascii', 'ignore').decode())
toks = lambda s: [norm(w) for w in re.split(r"[\s'’-]+", s) if norm(w)]

if '--narration' in sys.argv:
    out, seq = [], None
    for sh in story['shots']:
        if not sh.get('line'):
            continue
        s = sh.get('seq', sh.get('set'))
        if seq is not None and s != seq:
            out.append('\n')
        seq = s
        out.append((f"[{sh['tone']}] " if sh.get('tone') else '') + sh['line'] + ' ')
    open('narration.txt', 'w', encoding='utf-8').write(''.join(out).strip() + '\n')
    print(''.join(out).strip()); sys.exit(0)

import os
words = json.load(open('words.json', encoding='utf-8')) if os.path.exists('words.json') else []
W, widx = [], []
for k, w in enumerate(words):  # same splitting as the lines (l'agent -> l, agent)
    for t in toks(w['w']):
        W.append(t); widx.append(k)
seqT, owner = [], []
for i, sh in enumerate(story['shots']):
    for t in toks(sh.get('line', '')):
        seqT.append(t); owner.append(i)
m = difflib.SequenceMatcher(None, seqT, W, autojunk=False)
first = {}
for a, b, n in m.get_matching_blocks():
    for k in range(n):
        i = owner[a + k]
        first.setdefault(i, words[widx[b + k]]['start'])
if not words:  # no narration: every shot uses its own "dur"
    acc = 0.0
    for k, sh in enumerate(story['shots']): first[k] = acc; acc += sh.get('dur', 3)
issues = []
starts = []
for i, sh in enumerate(story['shots']):
    if sh.get('line') and i not in first and words:
        issues.append(f"{sh['id']} : texte introuvable dans la narration")
    starts.append(first.get(i))
starts[0] = 0.0
# shots without a line (or not found) start where the previous one would end, sharing the time evenly
end_all = words[-1]['end'] + story.get('tail', 1.2) if words else sum(sh.get('dur', 3) for sh in story['shots'])
i = 0
while i < len(starts):
    if starts[i] is None:
        j = i
        while j < len(starts) and starts[j] is None:
            j += 1
        a, b = starts[i - 1], (starts[j] if j < len(starts) else end_all)
        for k in range(i, j):
            starts[k] = a + (b - a) * (k - i + 1) / (j - i + 1)
        i = j
    else:
        i += 1
out, frame = [], 0
for i, sh in enumerate(story['shots']):
    end = starts[i + 1] if i + 1 < len(starts) else end_all
    if sh.get('dur') and not sh.get('line'):
        end = starts[i] + sh['dur']
    n = max(1, round((end - starts[i]) * FPS))
    if n < FPS * 0.8:
        issues.append(f"{sh['id']} : plan très court ({n / FPS:.1f} s)")
    out.append({'id': sh['id'], 'seq': sh.get('seq', sh.get('set')), 'start': round(frame / FPS, 3), 'frames': n, 'dur': round(n / FPS, 3)})
    frame += n
json.dump(out, open('shots.json', 'w'), indent=1)
print(f"{len(out)} plans, {frame / FPS:.1f} s")
for x in issues:
    print('ALERTE', x)
