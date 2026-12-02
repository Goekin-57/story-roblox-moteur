"""Shot renderer for the 3D story engine. Run from the story folder (or set PROJ).
The story folder holds web/ (engine modules + story files), shots.json, words.json.
python3 render.py qc [ID...]          -> automatic visual QC report (qc_report.txt) + stills
python3 render.py stills ID [ID...]   -> stills/ID_xx.jpg at 3 moments
python3 render.py video [ID...]       -> shots/ID.mp4 (skips nothing: use resume.sh to continue)
Env: RW/RH resolution, PORT http port, PROJ story folder.
"""
import base64, json, os, subprocess, sys, time, threading, http.server, functools
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.environ.get('PROJ', os.getcwd()))
FPS = 30
W, H = int(os.environ.get('RW', 1080)), int(os.environ.get('RH', 1920))
shots = {s['id']: s for s in json.load(open(os.path.join(ROOT, 'shots.json')))}
WORDS = json.load(open(os.path.join(ROOT, 'words.json')))

# per-shot colour grading in post
# grade.json in the story folder: {"shot_id": "ffmpeg filter", ...}
# handy presets: memory = 'eq=saturation=0.85:brightness=0.03:gamma=1.05,colorbalance=rs=0.05:bs=-0.04,vignette=PI/4.5'
#                cold   = 'eq=saturation=0.78'
_g = os.path.join(ROOT, 'grade.json')
GRADE = json.load(open(_g)) if os.path.exists(_g) else {}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    h = functools.partial(Quiet, directory=os.path.join(ROOT, 'web'))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('PORT', 8788))), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()


def words_for(sid):
    s = shots[sid]
    return [{'w': w['w'], 'start': w['start'] - s['start'], 'end': w['end'] - s['start']} for w in WORDS]


def open_page(p):
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': W, 'height': H})
    pg.on('console', lambda m: print('  [js]', m.text[:300]) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: print('  [pageerror]', str(e)[:500]))
    return b, pg


def load(pg, sid):
    pg.goto(f'http://127.0.0.1:{os.environ.get('PORT', 8788)}/index.html?w={W}&h={H}')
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
    os.makedirs(os.path.join(ROOT, 'shots'), exist_ok=True)
    with sync_playwright() as p:
        b, pg = open_page(p)
        for sid in ids:
            s = shots[sid]; d = s['dur']; n = s['frames']
            out = os.path.join(ROOT, 'shots', f'{sid}.mp4'); tmp = out.replace('.mp4', '.part.mp4')
            t0 = time.time()
            load(pg, sid)
            vf = ['-vf', GRADE[sid]] if sid in GRADE else []
            ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-', *vf,
                                   '-frames:v', str(n), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', str(FPS), tmp], stdin=subprocess.PIPE)
            for i in range(n):
                pg.evaluate('([t, d]) => frame(t, d)', [i / FPS, d])
                ff.stdin.write(jpg(pg))
            ff.stdin.close(); rc = ff.wait()
            if rc == 0:
                os.replace(tmp, out)
            print(sid, n, 'frames', f'{time.time()-t0:.0f}s', 'ok' if rc == 0 else 'FAIL', flush=True)
        b.close()


def qc(ids, fracs=(0.1, 0.5, 0.9)):
    os.makedirs(os.path.join(ROOT, 'stills'), exist_ok=True)
    lines, n_err, n_warn = [], 0, 0
    with sync_playwright() as p:
        b, pg = open_page(p)
        for sid in ids:
            d = shots[sid]['dur']
            load(pg, sid)
            found = {}
            for f in fracs:
                t = round(d * f * FPS) / FPS
                pg.evaluate('([t, d]) => frame(t, d)', [t, d])
                open(os.path.join(ROOT, 'stills', f'{sid}_{int(f*100):02d}.jpg'), 'wb').write(jpg(pg, 0.85))
                for r in pg.evaluate('qc()'):
                    key = (r['level'], r['what'])
                    found.setdefault(key, []).append(f'{int(f*100)}%')
            issues = sorted(found.items(), key=lambda kv: ['ERREUR', 'ALERTE', 'info'].index(kv[0][0]))
            for (lvl, what), when in issues:
                lines.append(f'{sid:6s} {lvl:7s} {what}  [{", ".join(when)}]')
                n_err += lvl == 'ERREUR'; n_warn += lvl == 'ALERTE'
            print(sid, 'ok' if not any(l != 'info' for (l, _) in found) else f'{sum(l != "info" for (l, _) in found)} problème(s)', flush=True)
        b.close()
    rep_ = os.path.join(ROOT, 'qc_report.txt')
    open(rep_, 'w').write('\n'.join(lines) + f'\n\n{n_err} erreur(s), {n_warn} alerte(s)\n')
    print(f'{n_err} erreur(s), {n_warn} alerte(s) -> {rep_}')


if __name__ == '__main__':
    serve()
    mode, ids = sys.argv[1], sys.argv[2:] or list(shots)
    if mode == 'qc':
        qc(ids)
    elif mode == 'stills':
        stills(ids)
    else:
        video(ids)
