"""Render the shots of a story with a cache: only the shots whose sources changed are rendered again.
Works on Windows, Mac and Linux (CPU software rendering by default on servers, GPU when available). Run from the story folder:
    python render_all.py            render what is missing or changed, then link shots/ID.mp4 (final 1080x1920)
    python render_all.py 580        same, but stops cleanly after 580 s (run it again to continue)
    PREVIEW=1 python render_all.py  low-resolution preview (540x960) in previews/, separate cache
    python render_all.py --status   what is cached / to render, without rendering
Env: WORKERS=n processes (default: GPU 2, CPU = cores/2), VERIFY=full to decode every reused segment.
Cache: cache/<final|preview_WxH>/<fingerprint>.mp4. The fingerprint of a shot covers the engine files, the story files
(for story.json: its global parts, the shot and the previous shots of the same set; for shots.js: the shot's own function
and the other story modules), the shot timing and words, resolution, fps, image options and grade. Progress and errors:
render_progress.json and render_logs/."""
import glob, hashlib, json, os, re, shutil, signal, subprocess, sys, threading, time

TOOLS = os.path.dirname(os.path.abspath(__file__)); ENGINE = os.path.dirname(TOOLS)
sys.path.insert(0, TOOLS)
ENGINE_VERSION = 'v4'
args = [a for a in sys.argv[1:] if not a.startswith('--')]
limit = float(args[0]) if args else None
PREVIEW = os.environ.get('PREVIEW') == '1'
W, H = (int(os.environ.get('RW', 540)), int(os.environ.get('RH', 960))) if PREVIEW else (1080, 1920)
os.environ['RW'], os.environ['RH'] = str(W), str(H)
FPS = 30
MODE = 'final' if not PREVIEW else f'preview_{W}x{H}'
OUT = 'shots' if not PREVIEW else 'previews'
CACHE = os.path.join('cache', MODE); WORK = os.path.join(CACHE, 'work')
if os.path.exists('story.json') and subprocess.run([sys.executable, os.path.join(TOOLS, 'validate.py')]).returncode:
    sys.exit('story.json invalide : corriger les erreurs ci-dessus')
shots = json.load(open('shots.json'))
words = json.load(open('words.json')) if os.path.exists('words.json') else []
grade = json.load(open('grade.json')) if os.path.exists('grade.json') else {}

def h(*parts):
    m = hashlib.sha256()
    for p in parts:
        m.update(p if isinstance(p, bytes) else str(p).encode()); m.update(b'\0')
    return m.hexdigest()

def files_hash(paths):
    return h(*[os.path.basename(p) + ':' + open(p, 'rb').read().hex() if p.endswith(('.js', '.html', '.json', '.glsl')) else
               os.path.basename(p) + ':' + str(os.path.getsize(p)) for p in sorted(paths)])

# engine (all modules + page + renderer) -> any engine change re-renders everything, on purpose
engine_h = files_hash(glob.glob(os.path.join(ENGINE, 'web', '*.js')) + [os.path.join(ENGINE, 'web', 'index.html'), os.path.join(TOOLS, 'render.py')])
story_files = [p for p in glob.glob(os.path.join('web', '*')) if os.path.isfile(p)]
per_shot = {}
if os.path.exists('story.json'):
    st = json.load(open('story.json', encoding='utf-8'))
    glob_h = h(json.dumps({k: st.get(k) for k in ('seed', 'cast', 'props', 'sets')}, sort_keys=True))
    extra = files_hash(story_files) if story_files else ''
    # real dependencies: a shot depends on the earlier shots only through the start state of what it shows
    # (same continuity rules as story.js simulate()); editing a shot only re-renders the shots whose start state changes
    import copy
    state, starts = {}, []
    for sh in st['shots']:
        start = copy.deepcopy(state)
        for n, v in start.items():
            if v.get('posBySet', {}).get(sh['set']) is not None and v.get('set') != sh['set']: v['pos'] = v['posBySet'][sh['set']]; v['face'] = v.get('faceBySet', {}).get(sh['set'])
        for n, p in (sh.get('pos') or {}).items():
            start[n] = {**start.get(n, {}), 'set': sh['set'], 'pos': p, 'face': None, 'holder': None if start.get(n, {}).get('holder') else start.get(n, {}).get('holder')}
        for n, v in start.items():
            if v.get('holder') and start.get(v['holder'], {}).get('set') == sh['set']: v['set'] = sh['set']
        starts.append(start); state = copy.deepcopy(start)
        for n, f in (sh.get('face') or {}).items(): state.setdefault(n, {'set': sh['set']})['face'] = f
        for a in sh.get('act') or []:
            who, verb, o = a[0], a[1], (a[2] if len(a) > 2 else {})
            s_ = state.setdefault(who, {'set': sh['set']}); s_['set'] = sh['set']
            if verb in ('walk', 'run', 'chase') and 'to' in o: s_['face'] = {'from': s_.get('pos'), 'to': o['to']}; s_['pos'] = o['to']
            if verb in ('walk', 'run') and 'path' in o:
                P = o['path']; s_['face'] = {'from': P[-2] if len(P) > 1 else s_.get('pos'), 'to': P[-1]}; s_['pos'] = P[-1]
            if verb in ('open', 'close'): s_.setdefault('opened', {})[o.get('part', '_')] = {'angle': o.get('angle'), 'axis': o.get('axis'), 'slide': bool(o.get('slide')), 'by': o.get('by')} if verb == 'open' else False
            if verb == 'mood': s_['mood'] = o.get('m')
            if verb == 'wear': s_['look'] = {**s_.get('look', {}), **o.get('look', {})}
            if verb in ('grow', 'shrink'): s_['size'] = o.get('to')
            if verb == 'injure': s_['injuries'] = s_.get('injuries', []) + [o.get('part', 'head')]
            if verb == 'heal': s_['injuries'] = []
            if verb == 'transform': s_['creature'] = o.get('into')
            if verb == 'mount': s_['mount'] = o.get('on')
            if verb == 'dismount': s_['mount'] = None
            if verb == 'grab': state[o['obj']] = {**state.get(o['obj'], {}), 'holder': who, 'set': sh['set']}
            if verb == 'give': state[o['obj']] = {**state.get(o['obj'], {}), 'holder': o.get('to'), 'set': sh['set']}
            if verb in ('drop', 'place'): state[o['obj']] = {**state.get(o['obj'], {}), 'holder': None, 'pos': o.get('to', s_.get('pos')), 'set': sh['set']}
            if verb in ('sit', 'sleep', 'lie', 'fly', 'swim'): s_['rest'] = verb
            elif verb in ('walk', 'run', 'getUp', 'chase'): s_['rest'] = None
        for n, v in state.items():
            if v.get('set') == sh['set'] and v.get('pos') is not None: v.setdefault('posBySet', {})[sh['set']] = v['pos']; v.setdefault('faceBySet', {})[sh['set']] = v.get('face')
    for i, sh in enumerate(st['shots']):
        shown = {k: {kk: vv for kk, vv in v.items() if kk not in ('posBySet', 'faceBySet')} for k, v in starts[i].items() if v.get('set') == sh['set']}
        per_shot[sh['id']] = h(glob_h, json.dumps(sh, sort_keys=True), json.dumps(shown, sort_keys=True), extra)
else:
    src = open(os.path.join('web', 'shots.js'), encoding='utf-8').read() if os.path.exists(os.path.join('web', 'shots.js')) else ''
    marks = [(m.group(1), m.start()) for m in re.finditer(r'^  ([A-Za-z0-9_]+)\(S\)\s*\{', src, re.M)]
    head = src[:marks[0][1]] if marks else src
    others = files_hash([p for p in story_files if not p.endswith('shots.js')])
    for k, (sid, a) in enumerate(marks):
        b = marks[k + 1][1] if k + 1 < len(marks) else len(src)
        per_shot[sid] = h(head, src[a:b], others)
fx = os.environ.get('FX', '1') + os.environ.get('GPU', '')
def fingerprint(s):
    ws = [w for w in words if s['start'] <= w['start'] < s['start'] + s['dur']]
    return h(ENGINE_VERSION, engine_h, per_shot.get(s['id'], files_hash(story_files)), s['frames'], s['dur'], json.dumps(ws), W, H, FPS, fx, grade.get(s['id'], ''))[:24]

def frames_of(path):
    try:
        r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=nb_frames,width,height', '-of', 'csv=p=0', path], capture_output=True, text=True, timeout=60)
        w, hh, n = r.stdout.strip().split(',')[:3]
        if (int(w), int(hh)) != (W, H): return -1
        if os.environ.get('VERIFY') == 'full':
            bad = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'null', '-'], capture_output=True, text=True, timeout=300).stderr.strip()
            if bad: return -1
        return int(n)
    except Exception:
        return -1

def link(src, dst):
    if os.path.lexists(dst): os.remove(dst)
    try: os.link(src, dst)
    except OSError: shutil.copyfile(src, dst)

os.makedirs(CACHE, exist_ok=True); os.makedirs(WORK, exist_ok=True); os.makedirs(OUT, exist_ok=True); os.makedirs('render_logs', exist_ok=True)
for f in glob.glob(os.path.join(WORK, '*')) + glob.glob(os.path.join(OUT, '*.part.mp4')):  # leftovers of an interrupted run
    os.remove(f)
progress = {'mode': MODE, 'shots': {}, 'started': time.strftime('%Y-%m-%d %H:%M:%S')}
def save():
    json.dump(progress, open('render_progress.json', 'w'), indent=1, ensure_ascii=False)
todo = []
for s in shots:
    fp = fingerprint(s); cached = os.path.join(CACHE, fp + '.mp4')
    ok = os.path.exists(cached) and frames_of(cached) == s['frames']
    if os.path.exists(cached) and not ok: os.remove(cached)  # broken or incomplete segment
    if ok:
        link(cached, os.path.join(OUT, s['id'] + '.mp4'))
        if os.path.exists(cached.replace('.mp4', '.sfx.json')): link(cached.replace('.mp4', '.sfx.json'), os.path.join(OUT, s['id'] + '.sfx.json'))
    else:
        todo.append(s)
        if '--status' not in sys.argv and os.path.lexists(os.path.join(OUT, s['id'] + '.mp4')): os.remove(os.path.join(OUT, s['id'] + '.mp4'))  # never assemble a stale shot (--status only reads)
    progress['shots'][s['id']] = {'fp': fp, 'status': 'cache' if ok else 'à rendre', 'frames': s['frames']}
save()
print(f"{len(shots) - len(todo)} plan(s) repris du cache, {len(todo)} à rendre ({sum(s['frames'] for s in todo)} images, {MODE})", flush=True)
if '--status' in sys.argv or not todo:
    print('ALLDONE' if not todo else ''); sys.exit(0)

import render  # noqa: E402
n = int(os.environ.get('WORKERS', 0)) or (2 if render.use_gpu() else max(1, (os.cpu_count() or 2) // 2))
todo.sort(key=lambda s: -s['frames'])
bins = [[] for _ in range(n)]; load = [0] * n
for s in todo:
    i = load.index(min(load)); bins[i].append(s['id']); load[i] += s['frames']
procs, t0, lock = [], time.time(), threading.Lock()

def watch(p, i):
    log = open(os.path.join('render_logs', f'worker{i}.log'), 'a', encoding='utf-8')
    for line in p.stdout:
        log.write(line); log.flush()
        m = re.match(r'^(\S+) (\d+) frames (\d+)s (ok|FAIL)', line)
        with lock:
            if m and m.group(1) in progress['shots']:
                sid, st = m.group(1), progress['shots'][m.group(1)]
                tmp = os.path.join(WORK, sid + '.mp4')
                if m.group(4) == 'ok' and frames_of(tmp) == st['frames']:
                    dst = os.path.join(CACHE, st['fp'] + '.mp4'); os.replace(tmp, dst); link(dst, os.path.join(OUT, sid + '.mp4'))
                    if os.path.exists(tmp.replace('.mp4', '.sfx.json')):
                        os.replace(tmp.replace('.mp4', '.sfx.json'), dst.replace('.mp4', '.sfx.json')); link(dst.replace('.mp4', '.sfx.json'), os.path.join(OUT, sid + '.sfx.json'))
                    st['status'] = 'fait'; st['seconds'] = int(m.group(3))
                else:
                    st['status'] = 'échec'; st['error'] = 'rendu ou nombre d\'images incorrect (voir render_logs)'
                save(); print(line.strip(), flush=True)
            elif 'pageerror' in line or 'Error' in line:
                for sid in progress['shots']:
                    if progress['shots'][sid]['status'] == 'en cours ' + str(i):
                        progress['shots'][sid].setdefault('errors', []).append(line.strip()[:300])
                save(); print(f'[w{i}]', line.strip()[:300], flush=True)

def stop(*_):
    for p in procs:
        try:
            if os.name == 'nt': p.kill()
            else: os.killpg(p.pid, signal.SIGKILL)
        except Exception: pass
    for f in glob.glob(os.path.join(WORK, '*')): os.remove(f)
    for sid, st in progress['shots'].items():
        if st['status'] == 'à rendre': st['status'] = 'interrompu'
    save()
signal.signal(signal.SIGTERM, lambda *a: (stop(), sys.exit(1)))
threads = []
for i, ids in enumerate(bins):
    if not ids: continue
    env = {**os.environ, 'PORT': str(8790 + i), 'SHOTDIR': WORK, 'PYTHONUNBUFFERED': '1'}
    p = subprocess.Popen([sys.executable, os.path.join(TOOLS, 'render.py'), 'video', *ids], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                         start_new_session=(os.name != 'nt'))
    procs.append(p); th = threading.Thread(target=watch, args=(p, i), daemon=True); th.start(); threads.append(th)
print(f"{n} processus, {W}x{H}", flush=True)
try:
    for p in procs:
        p.wait(timeout=None if limit is None else max(1, limit - (time.time() - t0)))
    for th in threads: th.join(timeout=5)
except (subprocess.TimeoutExpired, KeyboardInterrupt):
    stop(); print('arrêt propre (limite de temps) : relancer la même commande pour continuer'); sys.exit(1)
left = [sid for sid, st in progress['shots'].items() if st['status'] not in ('cache', 'fait')]
progress['finished'] = time.strftime('%Y-%m-%d %H:%M:%S'); save()
print('ALLDONE' if not left else f"{len(left)} plan(s) non rendus : {', '.join(left)} (voir render_progress.json)", f'({time.time() - t0:.0f} s)')
