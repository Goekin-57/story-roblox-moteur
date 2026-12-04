# Catalogue story.json (généré par tools/catalogue.py — ne pas éditer)

Lire ce fichier et `exemples/demo_v4/story.json` suffit pour écrire une histoire. Format détaillé : en-tête de `web/story.js`.

- **Décors (`sets.<nom>.type`)** : town, village, forest, room, castle, beach, mountain, cave, lab, fantasy, miniature, underwater, void, future
- **Pièces (`type: room`, `kind`)** : bedroom, living, kitchen, classroom, shop, lab
- **Moments / lumières (`time`)** : day, golden, dusk, overcast, underwater, night, mystery, frozen, storm, danger, sunrise, interior
- **Créatures (`cast.<nom>.creature`)** : dog, wolf, fox, cat, rabbit, bear, horse, deer, cow, pig, bird, owl, fish, shark, whale, dragon, monster, giant, moon
- **Objets (`props.<nom>.type`)** : key, ball, box, book, letter, phone, lantern, flower, gift, portal, house, tree, rock, sock, yarn, needles, yarnball, sword
- **Meubles (aussi en `props`)** : bed, desk, chair, table, sofa, wardrobe, shelf, rug, lamp, tv, counter, fridge, board, chest, console, pod, crate, barrel, armchair, bench, well, fence
- **Véhicules (`props`)** : car, bus, cart, boat, bike
- **Verbes (`act`)** : walk, run, follow, chase, jump, climb, sit, sleep, lie, fall, getUp, crouch, hide, kneel, push, pull, carry, hold, hug, help, gesture, mood, look, say, grab, give, drop, place, open, close, drive, fly, swim, attack, roar, bark, eat, action, wear, grow, shrink, injure, heal, transform, mount, dismount, float, knit
- **Humeurs (`mood`)** : neutral, happy, smile, sad, crying, scared, terrified, surprised, angry, furious, worried, thinking, determined, tired, suspicious, amazed, cold
- **Gestes (`gesture`)** : point, wave, scratch, startle, shrug, facepalm, cover, crossArms, hips, reach, nod, no, clap, hug, cheer, bow, sigh, lookAround, chin, knock, shush
- **Caméras (`cam`)** : aerial, pan, macro, track, low, pov, reveal, follow, ots, wide, closeup, orbit
- **Événements (`events`)** : quake, lightning, flood, collapse
- **Incrustations (`overlay`)** : counter, money, year, message, alert, panel, power
- **Ambiances image (`fx`)** : day, night, memory, horror
- **Transitions (`transition`)** : cut, dip, flash
- **Coiffures (`look.hairStyle`)** : messy, short, bun, long, bob, ponytail, pigtails, spiky, curly, afro, bald
- **Hauts (`look.top`)** : jacket, hoodie, vest, overalls
- **Motifs (`look.pattern`)** : stripes, plaid, dots, check
- **Chapeaux (`look.hat`)** : beanie, cap, conductor, cowboy, flat, straw, top, toque
- **Objets animables des décors** : bateau, boite_aux_lettres, boulangerie, couvercle, mer, passage, passage_secret, porte, tiroir, voiture0, voiture1, voiture2
- **Ancres de position** : bakery, book, bridge, center, clearing, corridor, court, crystal, door, entrance, farhouse, farwindow, gate, glade, path, peak, plaza, postbox, reef, river, sea, secret, shore, square, street, tower, trail, well, window, door<N>, <meuble>

Paramètres utiles : `at: [début, fin]` en fraction du plan ; walk/run `to` ou `path` ; follow/chase `who` ; give `obj`, `to` ; grab/drop `obj` ; hug/help `with` ;
grow/shrink `to` (échelle) ; float `height`, `flip` ; mount `on`, `seat` ; wear `look` ; injure `part` (head, arm, leg) ; transform `into` (créature, plan suivant) ;
mood `m` ; gesture `g` ; look `at` ; jump `height` ; open/close sur `porte`, `couvercle`, `tiroir`, `passage_secret` ; drive `path`.
Caméra : `[type, { target, target2, yaw, dist, height, fov, tension }]`. Événements : `[type, { at, power | to | obj }]`.
Plan : `line`, `pos`, `face`, `act`, `cam`, `fx`, `tension`, `transition`, `overlay`, `sfx`, `silence`, `events`, `qc`, `code`.
