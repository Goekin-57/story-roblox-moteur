"""TikTok-style editing pass (v3), run by assemble.sh before the subtitles.
- hook: the first shot starts slightly zoomed in and settles (1.2 s), so the video "moves" from frame 1
- punch zooms: a quick zoom-in on key words (keywords.txt), then a soft return; at most one every 3.5 s
- transitions: a short dip to black between sequences (shots.json "seq" changes)
- flashes: a white flash at the start of chosen shots (twists, scares)
Options in montage.json (story folder), all optional:
  {"zooms": true, "zoom": 0.07, "gap": 3.5, "dips": true, "flash": ["q20"], "hook": "Texte d'accroche", "hookZoom": 0.12}
Writes montage_filter.txt (ffmpeg filter chain) and prints a summary."""
import json, os, re

cfg = json.load(open('montage.json')) if os.path.exists('montage.json') else {}
words = json.load(open('words.json')) if os.path.exists('words.json') else []
shots = json.load(open('shots.json'))
kw = [l.strip().lower() for l in open('keywords.txt', encoding='utf-8')] if os.path.exists('keywords.txt') else []
clean = lambda w: re.sub(r"[^\wÀ-ÿ'-]", "", w).lower()

# shot start times (seconds)
starts, t = [], 0.0
for s in shots:
    starts.append((s['id'], s.get('seq'), s.get('start', t)))
    t = s.get('start', t) + s['dur'] if 'start' not in s else s['start'] + s['dur']

# v4: with a story.json the rhythm follows the story: zooms only in tense shots (tension >= 0.5 or "zoom": true),
# stronger when the tension is high; flashes only where a shot asks ("transition": "flash"); dips at a change of place
# (or "transition": "dip"), never with "transition": "cut". Without story.json: v3 behaviour.
story = json.load(open('story.json', encoding='utf-8')) if os.path.exists('story.json') else None
sinfo = {sh['id']: sh for sh in (story or {}).get('shots', [])}
def shot_at(t):
    cur = None
    for sid, seq, st in starts:
        if st <= t: cur = sid
    return sinfo.get(cur, {})
# editing style by genre (story.json "genre"): how often and how hard the zooms hit, and the transitions
GENRE = {'suspense': {'zoom': 0.05, 'gap': 6, 'minT': 0.5}, 'frisson': {'zoom': 0.08, 'gap': 5, 'minT': 0.6}, 'emotion': {'zoom': 0.0, 'gap': 99, 'minT': 1.1},
         'humour': {'zoom': 0.09, 'gap': 3, 'minT': 0.0}, 'aventure': {'zoom': 0.07, 'gap': 4, 'minT': 0.3}}.get((story or {}).get('genre'), {})
A = cfg.get('zoom', GENRE['zoom'] if GENRE else 0.07)
if GENRE: cfg.setdefault('gap', GENRE['gap'])
zooms = []
if cfg.get('zooms', True) and A > 0:
    last = -99
    for w in words:
        sh = shot_at(w['start']); ten = sh.get('tension', 0)
        if story and not (ten >= GENRE.get('minT', 0.5) or sh.get('zoom')): continue
        if clean(w['w']) in kw and w['start'] - last >= cfg.get('gap', 5 if story else 3.5) and w['start'] > 2.0:
            zooms.append((round(w['start'], 3), 0.6 + 0.6 * ten if story else 1)); last = w['start']
terms = [f"{cfg.get('hookZoom', 0.12)}*max(0,1-it/1.2)*max(0,1-it/1.2)"]
for k, (tk, amp) in enumerate(zooms):
    a = (A if k % 2 == 0 else A * 0.75) * amp
    terms.append(f"{a}*if(between(it,{tk},{tk + 1.8}),if(lt(it-{tk},0.08),(it-{tk})/0.08,exp(-(it-{tk}-0.08)/0.45)),0)")
Z = '1+' + '+'.join(terms)
chain = [f"zoompan=z='{Z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30"]

dips = []
if cfg.get('dips', True):
    prev = None
    for sid, seq, st in starts:
        tr = sinfo.get(sid, {}).get('transition')
        if (prev is not None and seq is not None and seq != prev and st > 1 and tr != 'cut') or tr == 'dip':
            dips.append(round(st, 3))
        prev = seq
flashes = [round(st, 3) for sid, seq, st in starts if sid in cfg.get('flash', []) or sinfo.get(sid, {}).get('transition') == 'flash']
b = []
for td in dips: b.append(f"-0.85*max(0,1-abs(t-{td})/0.16)")
for tf in flashes: b.append(f"0.75*if(between(t,{tf},{tf + 0.5}),exp(-(t-{tf})/0.12),0)")
if b:
    chain.append(f"eq=brightness='{'+'.join(b)}':eval=frame")
open('montage_filter.txt', 'w').write(','.join(chain))
print(f"montage{' (rythme de story.json)' if story else ''} : {len(zooms)} zooms, {len(dips)} transitions, {len(flashes)} flashs")
