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


words = json.load(open('words.json'))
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
if cfg.get('hook'):
    hook = cfg['hook'].replace('\n', r'\N')
    ev.insert(0, f"Dialogue: 1,{ts(0.15)},{ts(cfg.get('hookDur', 2.6))},H,,0,0,0,,{{\\an8\\pos(540,290)\\fscx60\\fscy60\\t(0,120,\\fscx108\\fscy108)\\t(120,220,\\fscx100\\fscy100)\\fad(0,250)}}" + hook)
    head = head.replace('Style: S,', 'Style: H,Archivo Black,118,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,1,0,1,9,5,8,70,70,0,1\nStyle: S,')
open('subs.ass', 'w').write(head + '\n'.join(ev) + '\n')
print(len(groups), 'groups,', len(ev), 'events')
for g in groups[:8]:
    print(' '.join(w['w'] for w in g))
