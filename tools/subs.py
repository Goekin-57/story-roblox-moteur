"""TikTok-style subtitles: 2-5 words at a time, bright yellow, thick black
outline, current word enlarged, key words in white. Safe-zone placement."""
import json, re


import os
# key words shown in white: one per line in keywords.txt (story folder)
_kw = [l.strip() for l in open('keywords.txt', encoding='utf-8')] if os.path.exists('keywords.txt') else []
KEY = re.compile(r"^(" + "|".join(re.escape(k) for k in _kw if k) + r")$", re.I) if _kw else re.compile(r"^$")


def ts(t):
    t = max(0.0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"


words = json.load(open('words.json')) if os.path.exists('words.json') else []
groups, cur = [], []
for i, w in enumerate(words):
    if cur:
        prev = cur[-1]
        gap = w['start'] - prev['end']
        hard = re.search(r"[.!?]$", prev['w'])
        soft = re.search(r"[,;:]$", prev['w'])
        if hard or gap > 0.45 or len(cur) >= 4 or (soft and len(cur) >= 2):
            groups.append(cur); cur = []
    cur.append(w)
if cur:
    groups.append(cur)
# merge single-word groups into the previous one when possible (keep 2-5 words)
merged = []
for g in groups:
    if merged and len(g) == 1 and len(merged[-1]) < 5 and g[0]['start'] - merged[-1][-1]['end'] < 0.4:
        merged[-1] = merged[-1] + g
    else:
        merged.append(g)
groups = merged

head = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: S,Archivo Black,86,&H0000F0FF,&H0000F0FF,&H00000000,&H96000000,0,0,0,0,100,100,1,0,1,8,4,5,90,210,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
ev = []
for gi, g in enumerate(groups):
    g_end = g[-1]['end'] + 0.35
    if gi + 1 < len(groups):
        g_end = min(g_end, groups[gi + 1][0]['start'])
    for wi, w in enumerate(g):
        a = w['start']
        b = g[wi + 1]['start'] if wi + 1 < len(g) else g_end
        parts = []
        for k, x in enumerate(g):
            txt = x['w']
            style = ''
            if KEY.match(re.sub(r"[^\wÀ-ÿ'-]", "", txt)):
                style += r'\c&HFFFFFF&'
            if k == wi:
                style += r'\fscx122\fscy122'
            parts.append('{' + style + '}' + txt + '{\\r}' if style else txt)
        # v3: each new group "jumps" in (65 % -> 112 % -> 100 %), the current word is bigger
        pop = r'\fscx65\fscy65\t(0,80,\fscx112\fscy112)\t(80,160,\fscx100\fscy100)' if wi == 0 else ''
        ev.append(f"Dialogue: 0,{ts(a)},{ts(b)},S,,0,0,0,,{{\\an5\\pos(500,1180){pop}}}" + ' '.join(parts))
# v3 hook: big title at the top during the first seconds (montage.json {"hook": "..."})
cfg = json.load(open('montage.json')) if os.path.exists('montage.json') else {}
if not cfg.get('hook') and os.path.exists('story.json'):
    cfg['hook'] = json.load(open('story.json', encoding='utf-8')).get('hook')
if cfg.get('hook'):
    hook = cfg['hook'].replace('\n', r'\N')
    ev.insert(0, f"Dialogue: 1,{ts(0.15)},{ts(cfg.get('hookDur', 2.6))},H,,0,0,0,,{{\\an8\\pos(540,290)\\fscx60\\fscy60\\t(0,120,\\fscx108\\fscy108)\\t(120,220,\\fscx100\\fscy100)\\fad(0,250)}}" + hook)
    head = head.replace('Style: S,', 'Style: H,Archivo Black,118,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,1,0,1,9,5,8,70,70,0,1\nStyle: S,')
# v4 overlays from story.json (per shot "overlay", times as fractions of the shot)
#   counter / money / year: {"type": "counter", "from": 0, "to": 100, "label": "JOURS", "at": [0.1, 0.9]}
#   message: {"type": "message", "text": "Où es-tu ?", "from": "Maman"}    alert: {"type": "alert", "text": "ACCÈS REFUSÉ"}
#   panel / screen: {"type": "panel", "text": "Bienvenue à Pierrefonds"}   power: {"type": "power", "text": "SUPER FORCE", "level": 0.8}
if os.path.exists('story.json') and os.path.exists('shots.json'):
    story = json.load(open('story.json', encoding='utf-8'))
    starts = {s['id']: s for s in json.load(open('shots.json'))}
    styles = ['Style: OB,Archivo Black,128,&H00FFFFFF,&H00FFFFFF,&H00000000,&HA0000000,0,0,0,0,100,100,2,0,1,9,4,8,60,60,0,1',
              'Style: OL,Archivo Black,50,&H00FFFFFF,&H00FFFFFF,&H00000000,&HA0000000,0,0,0,0,100,100,3,0,1,6,2,8,60,60,0,1',
              'Style: OM,Archivo Black,54,&H00202020,&H00202020,&H00FFFFFF,&H00000000,0,0,0,0,100,100,0,0,3,18,0,7,60,60,0,1',
              'Style: OA,Archivo Black,64,&H00FFFFFF,&H00FFFFFF,&H002020D0,&H00000000,0,0,0,0,100,100,2,0,3,20,0,8,60,60,0,1',
              'Style: OP,Archivo Black,58,&H00FFFFFF,&H00FFFFFF,&H00305A8A,&H00000000,0,0,0,0,100,100,1,0,3,22,0,8,60,60,0,1']
    n_ov = 0
    for sh in story['shots']:
        ov = sh.get('overlay')
        if not ov or sh['id'] not in starts: continue
        for o in (ov if isinstance(ov, list) else [ov]):
            st = starts[sh['id']]; a0, a1 = o.get('at', [0.05, 0.95]); A = st['start'] + a0 * st['dur']; B = st['start'] + a1 * st['dur']
            kind = o.get('type', 'panel'); pop = r'\fscx70\fscy70\t(0,100,\fscx106\fscy106)\t(100,180,\fscx100\fscy100)'
            if kind in ('counter', 'money', 'year'):
                f0, f1 = float(o.get('from', 0)), float(o.get('to', 100)); steps = max(2, int((B - A) * 15))
                fmt = (lambda v: f"{int(round(v)):,}".replace(',', ' ') + ' €') if kind == 'money' else (lambda v: str(int(round(v)))) if kind == 'year' else (lambda v: f"{int(round(v)):,}".replace(',', ' '))
                for k in range(steps):
                    u = k / (steps - 1); e = u * u * (3 - 2 * u); v = f0 + (f1 - f0) * min(1, e * 1.15)
                    ev.append(f"Dialogue: 2,{ts(A + (B - A) * k / steps)},{ts(A + (B - A) * (k + 1) / steps)},OB,,0,0,0,,{{\\an8\\pos(540,250){pop if k == 0 else ''}}}" + fmt(v))
                if o.get('label'): ev.append(f"Dialogue: 2,{ts(A)},{ts(B)},OL,,0,0,0,,{{\\an8\\pos(540,410)\\fad(150,150)}}" + o['label'])
            elif kind == 'message':
                who = (o.get('from', '') + r'\N') if o.get('from') else ''
                ev.append(f"Dialogue: 2,{ts(A)},{ts(B)},OM,,0,0,0,,{{\\an7\\pos(110,300){pop}\\fad(0,200)}}" + who + o['text'])
            elif kind == 'alert':
                ev.append(f"Dialogue: 2,{ts(A)},{ts(B)},OA,,0,0,0,,{{\\an8\\pos(540,260){pop}\\t(0,400,\\alpha&H30&)\\t(400,800,\\alpha&H00&)}}" + '/!\\ ' + o['text'])
            elif kind == 'power':
                bar = '█' * int(10 * o.get('level', 1)) + '░' * (10 - int(10 * o.get('level', 1)))
                ev.append(f"Dialogue: 2,{ts(A)},{ts(B)},OP,,0,0,0,,{{\\an8\\pos(540,260){pop}}}" + o['text'] + r'\N' + bar)
            else:
                ev.append(f"Dialogue: 2,{ts(A)},{ts(B)},OP,,0,0,0,,{{\\an8\\pos(540,260){pop}\\fad(120,200)}}" + o.get('text', ''))
            n_ov += 1
    if n_ov:
        head = head.replace('Style: S,', '\n'.join(styles) + '\nStyle: S,')
        print(n_ov, 'overlay(s)')
open('subs.ass', 'w').write(head + '\n'.join(ev) + '\n')
print(len(groups), 'groups,', len(ev), 'events')
for g in groups[:8]:
    print(' '.join(w['w'] for w in g))
