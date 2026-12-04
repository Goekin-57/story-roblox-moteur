"""Builds the compact catalogue of everything a story.json can use, read straight from the engine sources:
CATALOGUE.md (to read instead of the whole engine) and tools/registry.json (used by validate.py).
Run after any engine change:  python tools/catalogue.py"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W = os.path.join(ROOT, 'web')
src = {f: open(os.path.join(W, f), encoding='utf-8').read() for f in ('world.js', 'creatures.js', 'story.js', 'base.js', 'helpers.js', 'env.js', 'fx.js')}
def block(text, start, end_pat=r'\n\};'):
    i = text.index(start); j = re.search(end_pat, text[i:]).start() + i
    return text[i:j]
sets = re.findall(r'^  (\w+)\(ctx\) \{', block(src['world.js'], 'const SETS = {', r'\n\};\nexport|\n\};\nSETS'), re.M) + re.findall(r'^SETS\.(\w+) =', src['world.js'], re.M)
rooms = re.findall(r"(\w+): \['", re.search(r"const fur = \{(.*?)\}\[kind\]", src['world.js'], re.S).group(1))
furniture = re.findall(r"case '(\w+)':", block(src['world.js'], 'export function makeFurniture', r'\n\}\n'))
vehicles = re.findall(r"kind === '(\w+)'", block(src['world.js'], 'export function makeVehicle', r'\n\}\n'))
creatures = re.findall(r'^  (\w+): \{', block(src['creatures.js'], 'const K = {'), re.M) + ['monster', 'giant', 'moon']
props = re.findall(r'^  (\w+): \(', block(src['story.js'], 'export const PROPS = {'), re.M)
verbs = re.findall(r"'(\w+)'", re.search(r'export const VERBS = \[(.*?)\];', src['story.js'], re.S).group(1))
events = re.findall(r"'(\w+)'", re.search(r'export const EVENTS = \[(.*?)\];', src['story.js'], re.S).group(1))
moods = re.findall(r'^  (\w+): \{ face', src['base.js'], re.M)
gestures = re.findall(r"'(\w+)'", re.search(r'export const GESTURES = \[(.*?)\];', src['base.js'], re.S).group(1))
cams = re.findall(r"case '(\w+)':", block(src['helpers.js'], 'export function camShot', r'\n\}\n'))
times = re.findall(r'^  (\w+): \{ sky', src['env.js'], re.M)
fx = re.findall(r'^  (\w+): \{ bloom', src['fx.js'], re.M)
hair = ['messy', 'short', 'bun', 'long', 'bob', 'ponytail', 'pigtails', 'spiky', 'curly', 'afro', 'bald']
reg = {'sets': sets, 'rooms': rooms, 'furniture': furniture, 'vehicles': vehicles, 'creatures': creatures, 'props': props, 'verbs': verbs, 'events': events,
       'moods': moods, 'gestures': gestures, 'cameras': cams, 'times': times, 'fx': fx, 'hairStyles': hair, 'tops': ['jacket', 'hoodie', 'vest', 'overalls'],
       'patterns': ['stripes', 'plaid', 'dots', 'check'], 'hats': sorted(set(re.findall(r"c.hat === '(\w+)'", src['base.js']))),
       'overlays': ['counter', 'money', 'year', 'message', 'alert', 'panel', 'power'], 'transitions': ['cut', 'dip', 'flash'],
       'setObjects': sorted(set(['porte', 'couvercle', 'tiroir', 'passage_secret', 'mer', 'bateau', 'voiture0', 'voiture1', 'voiture2'] + re.findall(r'out\.objects\.(\w+) =', src['world.js']))),
       'anchors': sorted(set(['center', 'street', 'door', 'window', 'square', 'well', 'clearing', 'path', 'gate', 'court', 'tower', 'shore', 'sea', 'trail', 'peak', 'entrance', 'crystal', 'secret', 'glade', 'book', 'reef', 'plaza']
                             + re.findall(r'out\.anchors\.(\w+) =', src['world.js']))) + ['door<N>', '<meuble>']}
json.dump(reg, open(os.path.join(ROOT, 'tools', 'registry.json'), 'w'), indent=1)
L = ['# Catalogue story.json (généré par tools/catalogue.py — ne pas éditer)', '',
     'Lire ce fichier et `exemples/demo_v4/story.json` suffit pour écrire une histoire. Format détaillé : en-tête de `web/story.js`.', '']
for k, title in [('sets', 'Décors (`sets.<nom>.type`)'), ('rooms', 'Pièces (`type: room`, `kind`)'), ('times', 'Moments / lumières (`time`)'), ('creatures', 'Créatures (`cast.<nom>.creature`)'),
                 ('props', 'Objets (`props.<nom>.type`)'), ('furniture', 'Meubles (aussi en `props`)'), ('vehicles', 'Véhicules (`props`)'), ('verbs', 'Verbes (`act`)'),
                 ('moods', 'Humeurs (`mood`)'), ('gestures', 'Gestes (`gesture`)'), ('cameras', 'Caméras (`cam`)'), ('events', 'Événements (`events`)'), ('overlays', 'Incrustations (`overlay`)'),
                 ('fx', 'Ambiances image (`fx`)'), ('transitions', 'Transitions (`transition`)'), ('hairStyles', 'Coiffures (`look.hairStyle`)'), ('tops', 'Hauts (`look.top`)'),
                 ('patterns', 'Motifs (`look.pattern`)'), ('hats', 'Chapeaux (`look.hat`)'), ('setObjects', 'Objets animables des décors'), ('anchors', 'Ancres de position')]:
    L.append(f'- **{title}** : ' + ', '.join(reg[k]))
L += ['', 'Paramètres utiles : `at: [début, fin]` en fraction du plan ; walk/run `to` ou `path` ; follow/chase `who` ; give `obj`, `to` ; grab/drop `obj` ; hug/help `with` ;',
      'grow/shrink `to` (échelle) ; float `height`, `flip` ; mount `on`, `seat` ; wear `look` ; injure `part` (head, arm, leg) ; transform `into` (créature, plan suivant) ;',
      'mood `m` ; gesture `g` ; look `at` ; jump `height` ; open/close sur `porte`, `couvercle`, `tiroir`, `passage_secret` ; drive `path`.',
      'Caméra : `[type, { target, target2, yaw, dist, height, fov, tension }]`. Événements : `[type, { at, power | to | obj }]`.',
      'Plan : `line`, `pos`, `face`, `act`, `cam`, `fx`, `tension`, `transition`, `overlay`, `sfx`, `silence`, `events`, `qc`, `code`.']
open(os.path.join(ROOT, 'CATALOGUE.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('CATALOGUE.md :', sum(len(v) for v in reg.values()), 'entrées')
