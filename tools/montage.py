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

zooms = []
if cfg.get('zooms', True):
    last = -99
    for w in words:
        if clean(w['w']) in kw and w['start'] - last >= cfg.get('gap', 3.5) and w['start'] > 2.0:
            zooms.append(round(w['start'], 3)); last = w['start']
A = cfg.get('zoom', 0.07)
terms = [f"{cfg.get('hookZoom', 0.12)}*max(0,1-it/1.2)*max(0,1-it/1.2)"]
for k, tk in enumerate(zooms):
    a = A if k % 2 == 0 else A * 0.75
    terms.append(f"{a}*if(between(it,{tk},{tk + 1.8}),if(lt(it-{tk},0.08),(it-{tk})/0.08,exp(-(it-{tk}-0.08)/0.45)),0)")
Z = '1+' + '+'.join(terms)
chain = [f"zoompan=z='{Z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30"]

dips = []
if cfg.get('dips', True):
    prev = None
    for sid, seq, st in starts:
        if prev is not None and seq is not None and seq != prev and st > 1:
            dips.append(round(st, 3))
        prev = seq
flashes = [round(st, 3) for sid, seq, st in starts if sid in cfg.get('flash', [])]
b = []
for td in dips: b.append(f"-0.85*max(0,1-abs(t-{td})/0.16)")
for tf in flashes: b.append(f"0.75*if(between(t,{tf},{tf + 0.5}),exp(-(t-{tf})/0.12),0)")
if b:
    chain.append(f"eq=brightness='{'+'.join(b)}':eval=frame")
open('montage_filter.txt', 'w').write(','.join(chain))
print(f"montage : {len(zooms)} zooms, {len(dips)} transitions, {len(flashes)} flashs")
