"""Render every shot that has no finished mp4 yet, with several processes in parallel, until all are done.
Works on Windows, Mac and Linux (replaces resume.sh on a PC). Run from the story folder:
    python ../moteur/tools/render_all.py            (WORKERS=3 to choose the number of processes)
On a server with a time limit, add a limit in seconds: python render_all.py 580  (then run it again)."""
import json, os, subprocess, sys, time

TOOLS = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, TOOLS)
limit = float(sys.argv[1]) if len(sys.argv) > 1 else None
shots = json.load(open('shots.json'))
os.makedirs('shots', exist_ok=True)
for f in os.listdir('shots'):
    if f.endswith('.part.mp4'):
        os.remove(os.path.join('shots', f))
todo = [s for s in shots if not os.path.exists(os.path.join('shots', f"{s['id']}.mp4"))]
if not todo:
    print('ALLDONE'); sys.exit(0)
import render  # noqa: E402  (for use_gpu)
n = int(os.environ.get('WORKERS', 0)) or (2 if render.use_gpu() else max(1, (os.cpu_count() or 2) // 2))
# share the work by number of frames, longest shots first
todo.sort(key=lambda s: -s['frames'])
bins = [[] for _ in range(n)]; load = [0] * n
for s in todo:
    i = load.index(min(load)); bins[i].append(s['id']); load[i] += s['frames']
t0 = time.time()
print(f"{len(todo)} plans, {sum(load)} images, {n} processus", flush=True)
procs = []
for i, ids in enumerate(bins):
    if ids:
        env = {**os.environ, 'PORT': str(8790 + i)}
        procs.append(subprocess.Popen([sys.executable, os.path.join(TOOLS, 'render.py'), 'video', *ids], env=env))
try:
    for p in procs:
        p.wait(timeout=None if limit is None else max(1, limit - (time.time() - t0)))
except subprocess.TimeoutExpired:
    for p in procs:
        p.kill()
    print('limite atteinte : relancer la commande pour continuer'); sys.exit(1)
left = [s for s in shots if not os.path.exists(os.path.join('shots', f"{s['id']}.mp4"))]
print('ALLDONE' if not left else f'{len(left)} plan(s) en échec : relancer', f'({time.time() - t0:.0f} s)')
