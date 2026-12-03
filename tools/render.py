"""Shot renderer for the 3D story engine. Run from the story folder (or set PROJ).
The story folder holds web/ (engine modules + story files), shots.json, words.json.
python3 render.py qc [ID...]          -> automatic visual QC report (qc_report.txt) + stills
python3 render.py stills ID [ID...]   -> stills/ID_xx.jpg at 3 moments
python3 render.py video [ID...]       -> shots/ID.mp4 (skips nothing: use resume.sh to continue)
python3 render.py gpu [ID]          -> which graphics card is used + speed test (1 shot, 30 frames)
Env: RW/RH resolution, PORT http port, PROJ story folder,
     GPU = auto (default: graphics card on Windows/Mac, software on Linux servers) | 1 | 0,
     HEADLESS = 1 (default) | 0 (visible window, if the card is not used without one).
Files missing from the story's web/ folder (engine modules, node_modules) are served from the engine's web/ folder,
so a story only needs its own files (shots.js, characters, sets).
"""
import base64, json, os, platform, subprocess, sys, time, threading, http.server, functools
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.environ.get('PROJ', os.getcwd()))
FPS = 30
W, H = int(os.environ.get('RW', 1080)), int(os.environ.get('RH', 1920))
shots = {s['id']: s for s in json.load(open(os.path.join(ROOT, 'shots.json')))}
WORDS = json.load(open(os.path.join(ROOT, 'words.json'))) if os.path.exists(os.path.join(ROOT, 'words.json')) else []

# per-shot colour grading in post
# grade.json in the story folder: {"shot_id": "ffmpeg filter", ...}
# handy presets: memory = 'eq=saturation=0.85:brightness=0.03:gamma=1.05,colorbalance=rs=0.05:bs=-0.04,vignette=PI/4.5'
#                cold   = 'eq=saturation=0.78'
_g = os.path.join(ROOT, 'grade.json')
GRADE = json.load(open(_g)) if os.path.exists(_g) else {}


ENGINE_WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web')


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def translate_path(self, path):
        p = super().translate_path(path)
        if not os.path.exists(p):  # fall back to the engine's own files, then to the story folder (story.json)
            rel = os.path.relpath(p, os.path.join(ROOT, 'web'))
            for base in (ENGINE_WEB, ROOT):
                alt = os.path.join(base, rel)
                if os.path.exists(alt):
                    return alt
        return p


def serve():
    h = functools.partial(Quiet, directory=os.path.join(ROOT, 'web'))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('PORT', 8788))), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()


def words_for(sid):
    s = shots[sid]
    return [{'w': w['w'], 'start': w['start'] - s['start'], 'end': w['end'] - s['start']} for w in WORDS]


def use_gpu():
    g = os.environ.get('GPU', 'auto')
    return g == '1' or (g == 'auto' and platform.system() in ('Windows', 'Darwin'))


def open_page(p):
    if use_gpu():
        angle = {'Windows': 'd3d11', 'Darwin': 'metal'}.get(platform.system(), 'gl')
        args = [f'--use-angle={angle}', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-sandbox']
        headless = os.environ.get('HEADLESS', '1') != '0'
        exe = os.environ.get('CHROME')  # chemin d'un Chrome/Chromium installé (si le Chromium de Playwright ne démarre pas)
        if exe:
            b = p.chromium.launch(args=args, headless=headless, executable_path=exe)
        else:
            # full Chromium (new headless mode) keeps the graphics card; the light headless shell does not
            b = p.chromium.launch(args=args, headless=headless, channel='chromium' if headless else None)
    else:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': W, 'height': H})
    pg.on('console', lambda m: print('  [js]', m.text[:300]) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: print('  [pageerror]', str(e)[:500]))
    return b, pg


def gpu_name(pg):
    return pg.evaluate("""() => { const gl = window.__R.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info');
      return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); }""")


def gpu_test(sid=None):
    sid = sid or next(iter(shots))
    with sync_playwright() as p:
        b, pg = open_page(p)
        load(pg, sid); d = shots[sid]['dur']
        name = gpu_name(pg)
        soft = any(k in name.lower() for k in ('swiftshader', 'llvmpipe', 'software', 'basic render'))
        print('Carte graphique utilisée :', name)
        if soft and use_gpu():
            print('  -> rendu logiciel : la carte n\'est pas utilisée. Réessayer avec HEADLESS=0 (fenêtre visible).')
        pg.evaluate('([t,d])=>frame(t,d)', [0, d]); jpg(pg)
        t0 = time.time()
        for i in range(30):
            pg.evaluate('([t,d])=>frame(t,d)', [i / FPS, d]); jpg(pg)
        s = (time.time() - t0) / 30
        print(f'{s:.3f} s par image -> environ {s * 3000 / 60:.0f} min pour une vidéo de 100 s (un seul processus)')
        b.close()


def load(pg, sid):
    pg.goto(f'http://127.0.0.1:{os.environ.get('PORT', 8788)}/index.html?w={W}&h={H}&fx={os.environ.get('FX', '1')}&merge={os.environ.get('MERGE', '0')}')
    pg.wait_for_function('window.ready === true', timeout=120000)
    pg.evaluate('([id, w]) => setupShot(id, w)', [sid, words_for(sid)])


def jpg(pg, q=0.93):
    return base64.b64decode(pg.evaluate(f'grab({q})').split(',', 1)[1])


def stills(ids, fracs=(0.1, 0.5, 0.9)):
    os.makedirs(os.path.join(ROOT, 'stills'), exist_ok=True)
    with sync_playwright() as p:
        b, pg = open_page(p)
        for sid in ids:
            d = shots[sid]['dur']
            t0 = time.time()
            try:
                load(pg, sid)
                tb = time.time() - t0
                for f in fracs:
                    t = round(d * f * FPS) / FPS
                    t1 = time.time()
                    pg.evaluate('([t, d]) => frame(t, d)', [t, d])
                    open(os.path.join(ROOT, 'stills', f'{sid}_{int(f*100):02d}.jpg'), 'wb').write(jpg(pg, 0.85))
                print(sid, f'build {tb:.1f}s frame {time.time()-t1:.2f}s', flush=True)
            except Exception as e:
                print(sid, 'ERROR', str(e)[:400], flush=True)
        b.close()


def video(ids):
    outdir = os.environ.get('SHOTDIR', os.path.join(ROOT, 'shots'))
    os.makedirs(outdir, exist_ok=True)
    with sync_playwright() as p:
        b, pg = open_page(p)
        for sid in ids:
            s = shots[sid]; d = s['dur']; n = s['frames']
            out = os.path.join(outdir, f'{sid}.mp4'); tmp = out.replace('.mp4', '.part.mp4')
            t0 = time.time()
            load(pg, sid)
            vf = ['-vf', GRADE[sid]] if sid in GRADE else []
            ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-', *vf,
                                   '-frames:v', str(n), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', str(FPS), tmp], stdin=subprocess.PIPE)
            for i in range(n):
                pg.evaluate('([t, d]) => frame(t, d)', [i / FPS, d])
                ff.stdin.write(jpg(pg))
            ff.stdin.close(); rc = ff.wait()
            try:  # sound events recorded by story.js (steps, doors…), used by mix.py for synced foley
                json.dump(pg.evaluate('typeof sfxEvents === "function" ? sfxEvents() : []'), open(out.replace('.mp4', '.sfx.json'), 'w'))
            except Exception:
                pass
            if rc == 0:
                os.replace(tmp, out)
            print(sid, n, 'frames', f'{time.time()-t0:.0f}s', 'ok' if rc == 0 else 'FAIL', flush=True)
        b.close()


def image_checks(path, opts):
    """Exposure checks on a still: washed-out white frame, too dark, flat."""
    import numpy as np
    from PIL import Image
    L = np.asarray(Image.open(path).convert('L'), dtype=np.float32)
    mean, sd = float(L.mean()), float(L.std())
    out = []
    allow = opts.get('allowImage', [])
    if mean > 225 and sd < 25 and 'bright' not in allow:      # almost all white, no detail left
        out.append(('ALERTE', f'image brûlée : presque tout blanc (luminosité {round(mean)}/255, contraste {round(sd)})'))
    if mean < 22 and 'dark' not in allow:
        out.append(('ALERTE', f'image trop sombre (luminosité moyenne {round(mean)}/255)'))
    elif sd < 14 and 'flat' not in allow and mean <= 225:
        out.append(('info', f'image terne, peu de contraste (écart {round(sd)})'))
    return out


def ang(a, b):
    import math
    d = sum(x * y for x, y in zip(a, b)); d = max(-1, min(1, d))
    return math.degrees(math.acos(d))


def motion_checks(pg, t, d, opts):
    """Camera motion around t: speed of the view and of the subjects on screen, shaking."""
    dt = 1 / FPS
    samples = []
    for k in range(3):
        pg.evaluate('([t, d]) => frame(t, d)', [min(d, t + k * dt), d])
        samples.append(pg.evaluate('qcData()'))
    out = []
    allow = opts.get('allowCam', [])
    w1, w2 = ang(samples[0]['dir'], samples[1]['dir']) / dt, ang(samples[1]['dir'], samples[2]['dir']) / dt
    if max(w1, w2) > 75 and 'fast' not in allow:
        out.append(('ALERTE', f'caméra qui tourne trop vite ({round(max(w1, w2))}°/s)'))
    # jitter: direction changes erratically from one frame to the next
    if min(w1, w2) > 4 and max(w1, w2) / max(min(w1, w2), 0.01) > 4 and 'shake' not in allow:
        out.append(('info', 'caméra saccadée (vitesse irrégulière d\'une image à l\'autre)'))
    s0 = {s['name']: s for s in samples[0]['subs']}
    for s in samples[1]['subs']:
        if s['name'] in s0 and s.get('req'):
            v = ((s['x'] - s0[s['name']]['x']) ** 2 + (s['y'] - s0[s['name']]['y']) ** 2) ** 0.5 / 2 / dt
            if v > 0.9 and 'fast' not in allow:
                out.append(('ALERTE', f"{s['name']} traverse l'écran trop vite ({round(v*100)} % de l'écran par seconde)"))
    return out, samples[0]


def cross_checks(order, data, opts={}):
    """Continuity between consecutive shots of the same sequence."""
    out = []
    for a, b in zip(order, order[1:]):
        if a not in data or b not in data or shots[a].get('seq') != shots[b].get('seq'):
            continue
        A, B = data[a][-1], data[b][0]
        sa, sb = {s['name']: s for s in A['subs']}, {s['name']: s for s in B['subs']}
        common = [n for n in sa if n in sb]
        # 180-degree rule: two characters swap sides between the shots
        for i in range(len(common)):
            for j in range(i + 1, len(common)):
                p, q = common[i], common[j]
                da, db = sa[p]['x'] - sa[q]['x'], sb[p]['x'] - sb[q]['x']
                if abs(da) > 0.15 and abs(db) > 0.15 and da * db < 0 and not opts.get(b, {}).get('allowFlip'):
                    out.append((b, 'ALERTE', f'règle des 180° : {p} et {q} changent de côté entre {a} et {b}'))
        # jump cut: almost the same framing twice in a row
        ma = max(sa, key=lambda n: sa[n]['size']) if sa else None
        mb = max(sb, key=lambda n: sb[n]['size']) if sb else None
        if ma and ma == mb and not opts.get(b, {}).get('matchCut'):
            main = ma
            r = sb[main]['size'] / max(sa[main]['size'], 1e-3)
            if ang(A['dir'], B['dir']) < 15 and 0.8 < r < 1.25 and abs(sa[main]['x'] - sb[main]['x']) < 0.25:
                out.append((b, 'ALERTE', f'faux raccord : {b} a presque le même cadrage que {a} sur {main} (changer d\'angle ou de taille)'))
    return out


def validate_story():
    if os.path.exists(os.path.join(ROOT, 'story.json')):
        r = subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'validate.py'), os.path.join(ROOT, 'story.json')], cwd=ROOT)
        if r.returncode: sys.exit('story.json invalide : corriger les erreurs ci-dessus')


def qc(ids, fracs=(0.1, 0.5, 0.9)):
    validate_story()
    os.makedirs(os.path.join(ROOT, 'stills'), exist_ok=True)
    lines, n_err, n_warn = [], 0, 0
    data, allopts = {}, {}
    with sync_playwright() as p:
        b, pg = open_page(p)
        for sid in ids:
            d = shots[sid]['dur']
            try:
                load(pg, sid)
            except Exception as e:
                lines.append(f'{sid:6s} ERREUR  le plan ne se construit pas : {str(e)[:200]}'); n_err += 1; print(sid, 'ERREUR', flush=True); continue
            opts = pg.evaluate('qcOpts()'); allopts[sid] = opts
            found = {}
            data[sid] = []
            # v4: also sample the key moments declared by the shot (grabs, gestures, falls...), not only 10/50/90 %
            extra = [round(x, 3) for x in pg.evaluate('qcTimes()') if all(abs(x - f) > 0.06 for f in fracs)][:4]
            sigs = []
            for f in sorted(set(fracs) | set(extra)):
                t = round(d * f * FPS) / FPS
                pg.evaluate('([t, d]) => frame(t, d)', [t, d])
                still = os.path.join(ROOT, 'stills', f'{sid}_{int(f*100):02d}.jpg')
                open(still, 'wb').write(jpg(pg, 0.85))
                res = [(r['level'], r['what']) for r in pg.evaluate('qc()')]
                sig = pg.evaluate('qcSig()'); sigs.append(sig)
                pg.evaluate('([t, d]) => frame(t, d)', [min(d, t + 1 / FPS), d]); sig2 = pg.evaluate('qcSig()')
                for name, a in sig.items():  # jump between two consecutive frames = teleport
                    b2 = sig2.get(name)
                    if b2 and sum((x - y) ** 2 for x, y in zip(a['p'], b2['p'])) ** 0.5 * FPS > 14:
                        res.append(('ALERTE', f'{name} se téléporte (saut de position entre deux images)'))
                pg.evaluate('([t, d]) => frame(t, d)', [t, d])
                res += image_checks(still, opts)
                mo, sd = motion_checks(pg, t, d, opts)
                res += mo; data[sid].append(sd)
                for key in res:
                    found.setdefault(key, []).append(f'{round(f*100)}%')
            # frozen: a main character that does not move at all during a shot of more than 2.5 s
            if d > 2.5 and len(sigs) >= 3:
                for name in sigs[0]:
                    if all(name in x for x in sigs) and len({(tuple(x[name]['p']), x[name]['j']) for x in sigs}) == 1 and 'still' not in opts.get('allowCam', []):
                        found.setdefault(('ALERTE' if sigs[0][name]['hero'] else 'info', f'{name} reste figé pendant tout le plan'), []).append('plan')
            issues = sorted(found.items(), key=lambda kv: ['ERREUR', 'ALERTE', 'info'].index(kv[0][0]))
            for (lvl, what), when in issues:
                lines.append(f'{sid:6s} {lvl:7s} {what}  [{", ".join(sorted(set(when)))}]')
                n_err += lvl == 'ERREUR'; n_warn += lvl == 'ALERTE'
            print(sid, 'ok' if not any(l != 'info' for (l, _) in found) else f'{sum(l != "info" for (l, _) in found)} problème(s)', flush=True)
        b.close()
    order = [s for s in shots if s in data]
    for (sid, lvl, what) in cross_checks(order, data, allopts):
        lines.append(f'{sid:6s} {lvl:7s} {what}  [raccord]'); n_warn += lvl == 'ALERTE'
    rep_ = os.path.join(ROOT, 'qc_report.txt')
    open(rep_, 'w').write('\n'.join(lines) + f'\n\n{n_err} erreur(s), {n_warn} alerte(s)\n')
    print(f'{n_err} erreur(s), {n_warn} alerte(s) -> {rep_}')


if __name__ == '__main__':
    serve()
    mode, ids = sys.argv[1], sys.argv[2:] or list(shots)
    if mode == 'gpu':
        gpu_test(sys.argv[2] if len(sys.argv) > 2 else None)
    elif mode == 'qc':
        qc(ids)
    elif mode == 'stills':
        stills(ids)
    else:
        video(ids)
