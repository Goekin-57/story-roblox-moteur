"""Checks a story.json before anything is rendered: names, verbs, references, parameters, timings, states, files.
Explicit messages, nothing is replaced silently. Exit code 1 if there is an error.
    python validate.py [story.json]     (render.py qc and render_all.py run it automatically)"""
import json, os, re, sys

TOOLS = os.path.dirname(os.path.abspath(__file__)); SONS = os.path.join(os.path.dirname(TOOLS), 'sons')
REG = json.load(open(os.path.join(TOOLS, 'registry.json')))
path = sys.argv[1] if len(sys.argv) > 1 else 'story.json'
E, A = [], []
err = lambda m: E.append(m); warn = lambda m: A.append(m)
try:
    st = json.load(open(path, encoding='utf-8'))
except Exception as e:
    print(f'ERREUR {path} illisible : {e}'); sys.exit(1)
for k in ('cast', 'sets', 'shots'):
    if k not in st: err(f'clé « {k} » manquante')
cast, props, sets, shots = st.get('cast', {}), st.get('props', {}), st.get('sets', {}), st.get('shots', [])
HEX = re.compile(r'^#[0-9a-fA-F]{6}$')
def color(where, v):
    if v is not None and not (isinstance(v, str) and HEX.match(v)): err(f'{where} : couleur « {v} » invalide (format #rrggbb)')
LOOK = {'hairStyle': REG['hairStyles'], 'top': REG['tops'], 'pattern': REG['patterns'], 'hat': REG['hats']}
for n, c in cast.items():
    if c.get('creature') and c['creature'] not in REG['creatures']: err(f"cast.{n} : créature « {c['creature']} » inconnue ({', '.join(REG['creatures'])})")
    for k, v in (c.get('look') or {}).items():
        if k in LOOK and v not in LOOK[k]: err(f'cast.{n}.look.{k} : « {v} » inconnu ({", ".join(LOOK[k])})')
        if k in ('skin', 'hair', 'shirt', 'pants', 'shoes', 'jacket', 'vest', 'overalls', 'stripe', 'hatColor', 'backpack', 'scarf', 'tie'): color(f'cast.{n}.look.{k}', v)
    color(f'cast.{n}.color', c.get('color'))
for n, p in props.items():
    t = p.get('type')
    if t not in REG['props'] + REG['furniture'] + REG['vehicles']: err(f'props.{n} : type « {t} » inconnu')
    if p.get('on') and p['on'] not in cast and p['on'] not in props: err(f"props.{n}.on : « {p['on']} » n'existe pas")
    if n in cast: err(f'« {n} » est à la fois dans cast et props')
for n, s in sets.items():
    if s.get('type') not in REG['sets']: err(f"sets.{n} : type « {s.get('type')} » inconnu ({', '.join(REG['sets'])})")
    if s.get('time') and s['time'] not in REG['times']: err(f"sets.{n}.time : « {s['time']} » inconnu ({', '.join(REG['times'])})")
    if s.get('type') == 'room' and s.get('kind') and s['kind'] not in REG['rooms']: err(f"sets.{n}.kind : « {s['kind']} » inconnu")
names = set(cast) | set(props) | set(REG['setObjects'])
anchor_ok = lambda v: isinstance(v, str) and (v in REG['anchors'] or re.match(r'^door\d+$', v) or v in REG['furniture'])
def pos_ok(where, v):
    if isinstance(v, list):
        if len(v) not in (2, 3) or not all(isinstance(x, (int, float)) for x in v): err(f'{where} : position {v} invalide ([x, z] ou [x, y, z])')
    elif isinstance(v, str):
        if not anchor_ok(v) and v not in names: err(f'{where} : ancre « {v} » inconnue')
    else: err(f'{where} : position {v} invalide')
ids = [s.get('id') for s in shots]
for d in {i for i in ids if ids.count(i) > 1}: err(f'identifiant de plan en double : {d}')
holder, need = {}, {
    'walk': [('to', 'path')], 'run': [('to', 'path')], 'follow': [('who',)], 'chase': [('who',)], 'give': [('obj',), ('to',)], 'grab': [('obj',)], 'drop': [('obj',)], 'place': [('obj',)],
    'mood': [('m',)], 'gesture': [('g',)], 'look': [('at', 'to')], 'mount': [('on',)], 'wear': [('look',)], 'grow': [('to',)], 'shrink': [('to',)], 'transform': [('into',)], 'action': [('name',)]}
present = set()
for i, sh in enumerate(shots):
    sid = sh.get('id', f'#{i}')
    if not re.match(r'^[A-Za-z0-9_]+$', str(sid)): err(f'plan {sid} : identifiant invalide (lettres, chiffres, _)')
    if sh.get('set') not in sets: err(f"plan {sid} : décor « {sh.get('set')} » non déclaré dans sets"); continue
    if not sh.get('line') and not sh.get('dur'): warn(f'plan {sid} : ni « line » ni « dur » (il partagera le temps du plan voisin)')
    for n, v in (sh.get('pos') or {}).items():
        if n not in names: err(f"plan {sid} pos : « {n} » n'existe pas")
        pos_ok(f'plan {sid} pos.{n}', v)
    for n, v in (sh.get('face') or {}).items():
        if n not in names: err(f"plan {sid} face : « {n} » n'existe pas")
    for j, a in enumerate(sh.get('act') or []):
        if not isinstance(a, list) or len(a) < 2: err(f'plan {sid} act[{j}] : format attendu ["qui", "verbe", {{…}}]'); continue
        who, verb, o = a[0], a[1], (a[2] if len(a) > 2 else {})
        w = f'plan {sid} act[{j}] {who} {verb}'
        if who not in names: err(f"{w} : « {who} » n'existe pas (cast, props ou objet de décor)")
        if verb not in REG['verbs']: err(f"{w} : verbe inconnu ({', '.join(REG['verbs'])})"); continue
        for alts in need.get(verb, []):
            if not any(k in o for k in alts): err(f"{w} : paramètre « {' ou '.join(alts)} » manquant")
        at = o.get('at')
        if at is not None:
            if isinstance(at, list) and (len(at) != 2 or not (0 <= at[0] < at[1] <= 1)): err(f'{w} : at {at} invalide (0 ≤ début < fin ≤ 1)')
            if isinstance(at, (int, float)) and not 0 <= at <= 1: err(f'{w} : at {at} hors de 0..1')
        for k in ('who', 'to', 'with', 'on', 'obj'):
            v = o.get(k)
            if isinstance(v, str) and k != 'to' and v not in names: err(f"{w} : {k} « {v} » n'existe pas")
        if verb == 'give' and isinstance(o.get('to'), str) and o['to'] not in cast: err(f"{w} : on ne donne qu'à un personnage (« {o['to']} »)")
        if verb in ('walk', 'run') and 'to' in o: pos_ok(f'{w} to', o['to'])
        if verb == 'mood' and o.get('m') not in REG['moods']: err(f"{w} : humeur « {o.get('m')} » inconnue")
        if verb == 'gesture' and o.get('g') not in REG['gestures']: err(f"{w} : geste « {o.get('g')} » inconnu")
        if verb == 'transform' and o.get('into') not in REG['creatures']: err(f"{w} : créature « {o.get('into')} » inconnue")
        if verb in ('open', 'close') and who not in REG['setObjects'] and props.get(who, {}).get('type') not in ('chest', 'wardrobe', 'fridge', 'desk'): err(f'{w} : « {who} » ne s\'ouvre pas')
        # states: who holds what
        if verb == 'grab':
            h = holder.get(o.get('obj'))
            if h and h != who: err(f"{w} : « {o['obj']} » est déjà dans les mains de {h}")
            holder[o.get('obj')] = who
        if verb == 'give':
            if holder.get(o.get('obj')) not in (who, None): err(f"{w} : {who} ne tient pas « {o.get('obj')} » (c'est {holder.get(o.get('obj'))})")
            holder[o.get('obj')] = o.get('to')
        if verb in ('drop', 'place'):
            if holder.get(o.get('obj')) != who: err(f"{w} : {who} ne tient pas « {o.get('obj')} »")
            holder[o.get('obj')] = None
    cam = sh.get('cam')
    if cam is not None:
        if isinstance(cam, list):
            if cam[0] not in REG['cameras']: err(f"plan {sid} cam : type « {cam[0]} » inconnu ({', '.join(REG['cameras'])})")
            co = cam[1] if len(cam) > 1 else {}
            for k in ('target', 'target2'):
                if isinstance(co.get(k), str) and co[k] not in names and not anchor_ok(co[k]): err(f"plan {sid} cam.{k} : « {co[k]} » inconnu")
        elif not isinstance(cam, dict) or 'keys' not in cam: err(f'plan {sid} cam : format attendu ["type", {{…}}] ou {{"keys": […]}}')
    else: warn(f'plan {sid} : pas de caméra (plan large par défaut)')
    if isinstance(sh.get('fx'), str) and sh['fx'] not in REG['fx']: err(f"plan {sid} fx : « {sh['fx']} » inconnu ({', '.join(REG['fx'])})")
    if sh.get('transition') and sh['transition'] not in REG['transitions']: err(f"plan {sid} transition : « {sh['transition']} » inconnue")
    for ov in (sh.get('overlay') if isinstance(sh.get('overlay'), list) else [sh['overlay']] if sh.get('overlay') else []):
        if ov.get('type') not in REG['overlays']: err(f"plan {sid} overlay : type « {ov.get('type')} » inconnu")
    for ev in sh.get('events') or []:
        if ev[0] not in REG['events']: err(f"plan {sid} events : « {ev[0]} » inconnu ({', '.join(REG['events'])})")
        if ev[0] == 'collapse' and (len(ev) < 2 or ev[1].get('obj') not in names): err(f'plan {sid} collapse : « obj » manquant ou inconnu')
    for e in sh.get('sfx') or []:
        f = e[0]
        if not any(os.path.exists(p) for p in (f, os.path.join('sons', f), os.path.join(SONS, f))): err(f'plan {sid} sfx : fichier « {f} » introuvable (dossier de l\'histoire ou sons/)')
    if not 0 <= sh.get('tension', 0) <= 1: err(f'plan {sid} : tension hors de 0..1')
for kind, items in (('music', st.get('audio', {}).get('music', [])), ('amb', list(st.get('audio', {}).get('amb', {}).values()))):
    for m in items:
        f = m.get('file', '')
        if not any(os.path.exists(p) for p in (f, os.path.join('sons', f), os.path.join(SONS, f))): err(f'audio.{kind} : fichier « {f} » introuvable')
        for k in ('from', 'to'):
            if m.get(k) and m[k] not in ids: err(f'audio.{kind}.{k} : plan « {m[k]} » inconnu')
if os.path.exists('shots.json'):
    sj = json.load(open('shots.json'))
    if [s['id'] for s in sj] != ids: err('shots.json ne correspond plus à story.json : relancer plan.py')
    for s in sj:
        if s['dur'] < 0.8: warn(f"plan {s['id']} : très court ({s['dur']:.1f} s)")
    total = sum(s['dur'] for s in sj)
    if total > 150: warn(f'durée totale {total:.0f} s (référence 90 s)')
for m in A: print('ALERTE', m)
for m in E: print('ERREUR', m)
print(f"{path} : {len(E)} erreur(s), {len(A)} alerte(s)")
sys.exit(1 if E else 0)
