# Moteur « Story Roblox » : vidéos TikTok d'histoires en 3D style blocs

Le moteur fait le rendu 3D (three.js dans un Chromium sans écran), un MP4 par plan, puis le montage avec ffmpeg. Il comprend un contrôle qualité automatique des incohérences visuelles. Le skill `video-histoire-3d-tiktok` décrit le déroulé complet et les règles client. Ce fichier explique comment remettre le moteur en route.

## 0. V4 : une histoire = un fichier `story.json` (à lire en premier)
Plus besoin de programmer chaque vidéo : on décrit l'histoire, le moteur construit les plans.
```
histoire/ story.json  voice.wav  words.json  keywords.txt        (rien d'autre : web/ est facultatif)
python ~/moteur/tools/plan.py --narration   # narration.txt à envoyer à ElevenLabs (lignes des plans + "tone")
python ~/moteur/tools/plan.py               # shots.json : durées des plans calées sur la narration (alignement whisper)
RW=540 RH=960 python ~/moteur/tools/render.py qc    # contrôle qualité + stills
PREVIEW=1 python ~/moteur/tools/render_all.py       # aperçu 540x960 (cache séparé)
python ~/moteur/tools/render_all.py 580             # rendu final, à relancer jusqu'à ALLDONE (reprise et cache automatiques)
python ~/moteur/tools/mix.py && python ~/moteur/tools/subs.py && python ~/moteur/tools/assemble.py nom
```
- Format : en tête de `web/story.js` (cast, props, sets, shots avec `line`, `pos`, `face`, `act`, `cam`, `fx`, `overlay`, `sfx`, `tension`, `transition`). Exemple complet : `exemples/demo_v4/story.json`.
- Registre (identifiants simples) :
  - décors `buildSet` (`web/world.js`) : town, village, forest, room (bedroom, living, kitchen, classroom, shop, lab), castle, beach, mountain, cave, lab, fantasy, miniature. Génération par `seed`, plan de placement anti-chevauchement (aucun meuble devant une porte, aucun arbre dans une maison). Ancres : `door0…`, `center`, `door`, `window`, `bed`, `desk`… ; objets animables : `porte`, `couvercle`, `tiroir`, `passage_secret`, véhicules (`makeVehicle` : car, bus, cart, boat, bike).
  - créatures `makeCreature` (`web/creatures.js`) : dog, cat, wolf, fox, rabbit, bear, horse, deer, cow, pig, bird, owl, fish, shark, whale, dragon, monster, giant ; actions sit, lie, sleep, jump, fly, swim, attack, roar, bark, eat ; humeurs happy, sad, scared, angry ; `lookAt` ; marche par distance (pattes qui ne glissent pas) ; `size` garde les pieds au sol.
  - verbes d'action : walk, run, follow, jump, climb, sit, sleep, fall, getUp, crouch, hide, kneel, push, pull, carry, hold, hug, gesture, mood (transition douce), look, say, grab, give, drop, place, open, close, drive, fly, swim, attack, roar, bark, eat.
  - caméras `camShot` (`helpers.js`) : aerial, pan, macro, track, low, pov, reveal, follow, ots, wide, closeup, orbit ; `tension` 0 à 1 = poussée lente et léger flottement.
  - overlays (`subs.py`, champ `overlay` d'un plan) : counter, money, year, message, alert, panel, power.
- Continuité : position, humeur et objets tenus en fin de plan = début du plan suivant dans le même décor (calculé sans rendu).
- Code spécifique seulement pour une scène vraiment nouvelle : `"code": "nomFonction"` (dans `web/custom.js` de l'histoire). Ce qui est réutilisable va ensuite dans le moteur.
- Montage : rythme lu dans `story.json` (zooms seulement si `tension` ≥ 0,5, flash seulement si `"transition": "flash"`, passage au noir aux changements de lieu). Accroche : `"hook"`.
- Son (`tools/mix.py`, section `audio` + `sfx`/`silence` par plan) : musique enchaînée et plus présente quand la tension monte, silences dramatiques, ambiances par décor sur leur piste, bruitages calés et spatialisés, cache indépendant des corrections d'image. Le script rappelle les droits : sur l'offre gratuite ElevenLabs, pas d'usage commercial et mention « elevenlabs.io » (« Eleven Music » pour la musique).
- Rendu : cache par empreinte (moteur, histoire, plan et plans précédents du même décor, timing, résolution, options) ; seuls les plans touchés sont refaits ; segments vérifiés par ffprobe avant réutilisation (`VERIFY=full` pour tout décoder) ; aperçu et final séparés ; arrêt propre et reprise ; suivi dans `render_progress.json` et `render_logs/`. GitHub Actions facultatif : `.github/workflows/render.yml` (lancement manuel uniquement, sans secret).
- Contrôle qualité V4 : en plus des contrôles existants, pieds au sol (flotte / enfoncé), objet tenu resté dans la main, personnage principal figé, téléportation entre deux images, échantillons supplémentaires aux moments clés des actions ; au montage : décodage complet, silences anormaux, sonie (cible -14 LUFS), narration couverte par la vidéo.
- Remotion évalué : non intégré. Il ajouterait une seconde chaîne de rendu (React + Chromium, environ 3 000 images de plus par vidéo) pour des incrustations que les overlays ASS font déjà dans la même passe ffmpeg, sans coût de rendu.

### 0.1 V4.1 (qualité et optimisation)
Deux façons d'écrire une histoire, à ne pas mélanger :
- **Déclaratif (recommandé, toute nouvelle vidéo)** : `story.json` seul. Le moteur sert `web/` lui-même (pas de copie). Étapes : `tools/validate.py` (erreurs explicites, aucune substitution silencieuse : verbe, entité, décor, ancre, type de caméra inconnus = arrêt), `CATALOGUE.md` (liste compacte générée par `tools/catalogue.py` : lire seulement la section utile), puis la chaîne ci-dessus.
- **Ancien workflow JavaScript** (Quartier, Village, Lanterne…) : `web/shots.js` écrit à la main, une fonction par plan. Toujours rendu à l'identique (cache par fonction de plan) ; ne plus l'utiliser pour une nouvelle histoire.

Ajouts V4.1 :
- États persistants dans toute l'histoire, même après un changement de décor : tenue, taille, blessures, humeur, objet tenu, transformation, monture, repos (assis, couché, vol, nage), position par décor, **orientation** (un personnage qui a marché vers la porte lui fait encore face au plan suivant) et **objets ouverts** (porte, coffre, tiroir, passage secret restent ouverts jusqu'à `close`).
- Verbes : chase, lie, help, wear, grow, shrink, injure, heal, transform, mount, dismount, float ; évènements `events` : quake, lightning, flood, collapse ; props : key, ball, box, book, letter, phone, lantern, flower, gift, portal, house, tree, rock, sword ; décors : underwater, void, future, mountain enneigé (`snow`).
- Animation : anticipation et inertie (`poseBlend`), regard vers celui qui parle, prise en main par cinématique inverse, contacts vérifiés (pieds, objet tenu), câlin et aide à deux, sursaut auto sur la peur, monstres et géants qui rugissent avec le visage (`furious`), synchro labiale si `words.json`.
- Pièces : la porte du fond est une vraie ouverture avec un couloir sombre derrière (ancre `corridor`) : on peut y cacher une créature qui apparaît à l'ouverture.
- Caméra `ots` : option `up` (caméra au-dessus de l'épaule).
- Son : bruitages synthétisés par le moteur (`tools/foley.py`, 42 sons, licence propre/CC0, registre `sons/LICENCES.md`) calés à l'image près sur les pas (surface du décor), portes, objets, chutes, cris d'animaux, évènements ; montage selon `"genre"` (suspense, frisson, emotion, humour, aventure) sans zoom ni transition systématique.
- Cache par dépendances réelles : un plan n'est refait que si son contenu ou l'état de départ de ce qu'il montre change ; changer un fichier du moteur refait tout.
- `MERGE=1` (fusion des décors statiques) : gain mesuré d'environ 5 %, donc désactivé par défaut (le rendu est limité par le remplissage des pixels, pas par le nombre d'objets).
- GitHub Actions : `gh workflow run` ne passe pas ici (GraphQL bloqué) ; lancer par l'API REST :
  `gh api -X POST repos/Goekin-57/story-roblox-moteur/actions/workflows/render.yml/dispatches -f ref=main -f 'inputs[story]=exemples/demo_v4' -f 'inputs[mode]=preview'`.
  Le MP4 est dans l'artefact `rendu-preview`/`rendu-final` de l'onglet Actions (le téléchargement de l'artefact depuis une session Claude est bloqué par le proxy). Le dossier `cache/` est gardé entre exécutions par le cache Actions.
- Exemple de validation : `exemples/scenes_v41/story.json` (émotion, suspense, spectacle).

### 0.2 Ajouts « La chaussette de la Lune » (décembre 2026)
- Narration : `tools/voice.py narration.mp3 --para 1.6 --sent 0.65 --comma 0.3` aligne la voix sur les `line` (faster-whisper local), allonge les silences entre scènes, phrases et virgules (jamais au milieu d'un mot) et écrit `voice.wav` + `words.json`. Un plan peut demander un temps après sa phrase : `"pauseAfter": 0.5`.
- `web/knit.js` : props `sock` (chaussette géante tricotée, mailles et pois en relief, se plie en vol), `yarn` (fil continu le long d'un chemin, extrémités `from`/`to` qui suivent une entité : `"chaussette:toe"`, `"aiguilles:tip"`, une main), `needles`, `yarnball` (`spin`) ; créature `moon` (sphère à cratères, visage expressif, sans membres ; humeurs `cold` bleutée qui grelotte, `happy` chaude et lumineuse, `tired` yeux fermés).
- Verbes : `knit` (avec `obj` : aiguilles entre les mains, se combine avec `sit`), `fly` et `float` aussi pour les objets (chemin 3D, `tilt`, `bob`). `look` prend sa cible dans `to` (alors `at` = moment) ; l'ancienne forme `{"at": cible}` marche encore. `sit` accepte un prop (`"on": "fauteuil"`). Humeur `cold`.
- Village (`type: village`) : `cobble`, `river {z, w}` avec pont de pierre praticable, `farHouse {z}` (ancres `farhouse`, `farwindow`), `bakery` (enseigne, auvent, volets `volet_g`/`volet_d` de l'objet `boulangerie`, qui restent fermés une fois fermés), `postbox [x, z]`, `lamps`, `fences: false`, `clear [[x, z, w, d]]` (place gardée pour un grand objet). Décors : `crowdLook` (ex. `{"glasses": false}`) et `walkers` pour la foule ; `crowd: false` par plan. Pièces : `furniture` (liste de meubles), meuble `armchair`.
- `tools/catalogue.py` lit maintenant les ancres et objets animables directement dans `world.js`.
- Droits : `sons/README.md` sépare les sons de l'offre gratuite et ceux de l'offre Starter ; `"voicePlan": "starter"` dans story.json quand la narration a été générée sur une offre payante ; `mix.py` affiche l'usage permis.
- Exemple complet : `exemples/chaussette_lune/` (`make_story.py` génère story.json : 28 plans, 6 décors, 78 s).

## 1. Installation (session vide)
```bash
# Le code complet du moteur est sur GitHub (dépôt privé de Clément) :
git clone https://github.com/Goekin-57/story-roblox-moteur ~/moteur   # via add_repo si besoin
mkdir -p ~/histoire/web
cd ~/histoire/web && npm init -y >/dev/null && npm i three@0.187.0
pip install --break-system-packages playwright faster-whisper soundfile scipy numpy pillow
python3 -m playwright install chromium   # si Chromium manque
```
Copier `moteur/web/*.js` et `moteur/web/index.html` dans `~/histoire/web/`, puis ajouter les fichiers propres à l'histoire : `shots.js` (obligatoire, exporte `SHOTS`), ses personnages et ses décors.

### Sur un PC avec carte graphique (10 à 30 fois plus rapide)
- Windows : `powershell -ExecutionPolicy Bypass -File setup_windows.ps1` (dans `tools/`, ou téléchargé depuis GitHub) installe tout et teste la carte.
- Le moteur utilise la carte graphique automatiquement sur Windows et Mac (`GPU=0` pour forcer le rendu logiciel). Si le test affiche un rendu logiciel, relancer avec `HEADLESS=0` (une fenêtre Chromium s'ouvre pendant le rendu).
- Commandes multiplateformes : `python tools/render.py gpu` (test), `python tools/render_all.py` (rendu de tous les plans manquants, plusieurs processus, `WORKERS=n`), `python tools/assemble.py nom` (montage final). Les `.sh` restent pour le serveur.
- Une histoire n'a besoin que de ses propres fichiers dans `web/` : les modules du moteur et `node_modules` sont pris dans `moteur/web/` s'ils manquent.
- Test : `exemples/demo_v3/` (4 plans, toutes les nouveautés v3).

## 2. Structure d'une histoire
```
histoire/
  web/          modules du moteur + fichiers de l'histoire (shots.js, persos.js…)
  shots.json    [{id, seq, start, frames, dur}] calculé depuis words.json
  words.json    mots de la narration avec leurs temps (Whisper aligné sur le texte)
  voice.wav     narration avec les pauses ajoutées
  keywords.txt  mots-clés à afficher en blanc dans les sous-titres
  grade.json    {"id_plan": "filtre ffmpeg"} (optionnel : souvenirs, ambiance froide…)
```

## 3. Modules
- `web/base.js` : personnages en blocs `makeChar({..., name, hero})`, visages en texture de canevas, maisons, arbres, lampadaires.
  - Le clignement est maintenant optionnel (`pose({blink:true})`).
  - Les yeux fermés sont lisibles (paupière épaisse + cils).
  - Pour agrandir une tête (enfant, bébé) : `perso.setHeadScale(1.15)`, jamais `perso.head.scale` seul (le visage et les cheveux resteraient enfouis dans la tête).
- `web/env.js` : ambiances (`applyPreset`), ciel, terrain, forêt, neige, fumées (`makePuffs`), halos (`glowSprite`).
- `web/style.js` : look global des blocs. `STYLE.round` (coins arrondis, 0 = blocs vifs) et `STYLE.outline` (épaisseur des contours, 1 = ancien look). Se règle une fois pour toute la vidéo.
- `web/look.js` : finition automatique, appliquée à chaque plan après sa construction (désactivable avec `S.polish = false`) :
  - textures nettes et jamais étirées sur les blocs (les UV suivent la vraie taille de chaque face) ;
  - deux blocs qui partagent une face (scintillement) : le plus petit est rentré de 2,5 mm ;
  - contours exclus du contrôle qualité, ombres plus douces.
  - Un objet peut garder ses UV d'origine avec `obj.userData.keepUV = true` (étiquette, affiche…).
- `web/textures.js` : bibliothèque de matières procédurales à échelle cohérente : `surface('planks', { color: '#a0703c', tile: 1.2 })`.
  Matières : wood, planks, fabric, knit, brick, stone, cobble, grass, dirt, sand, tiles, plaster, carpet, metal, paper, leaves, water. `tile` = taille d'un motif en unités du monde, identique sur toutes les faces.
- **Moteur v3 (image)** — tout est automatique, rien à changer dans une histoire :
  - `web/fx.js` : chaîne d'image après le rendu. Occlusion ambiante (ombres de contact dans les coins et sous les objets, estompée avant le brouillard), flou d'arrière-plan sur les plans rapprochés (mise au point automatique sur le personnage le plus central), halo sur les lumières fortes (lampes, écrans, bougies), étalonnage (contraste, tons chauds/froids, vignette légère, netteté), et éclaircissement automatique des images très sombres.
    Le brouillard, les ciels et les voiles transparents (nuages, fumée) sont corrigés pour garder exactement le rendu v2 de chaque ambiance.
    Réglages par plan : `S.fx = false` (rendu v2), ou `S.fx = { ao: 1, bloom: 0.3, dof: 'auto' | false | { focus: objet, aperture: 1 }, grade: { contrast, sat, warm, vignette, sharpen } }`. Préréglages : `FX_PRESETS.day / night / memory / horror` (à déplier dans `S.fx`).
  - `web/detail.js` (appelé par `look.js`) : grain fin et taches douces sur les couleurs unies (fin de l'aspect plastique), relief tiré de la texture sur les matières `surface()`, variation à grande échelle qui cache la répétition des motifs. Panneaux, écrans, visages et photos restent nets. Désactiver : `S.detail = false` ou `obj.userData.noDetail = true`.
  - `web/textures.js` : textures en 512 px avec une couche d'usure (taches, mouchetis, rayures et éclats sur les matières dures) ; pavés irréguliers, briques et pierres en relief, planches avec clous, herbe et terre plus variées.
  - `web/dress.js` : habillage automatique du sol au premier image de chaque plan. Touffes d'herbe (avec quelques fleurs) sur le sol vert, petits cailloux sur les chemins de terre et le terrain, sur 90 m devant la caméra, jamais sur les haies, toits ou sols intérieurs. Désactiver : `S.dress = false` ; densités : `S.dress = { grass: 1, pebbles: 1, flowers: 1 }` ; exclure un sol : `mesh.userData.noDress = true`.
  - Comparer avec l'ancien rendu : `FX=0` devant `render.py` (désactive la chaîne d'image).
  - Coût : environ 1,5 s par image et par processus (anticrénelage FXAA au lieu du MSAA, relief limité aux pavés, briques, pierres et planches), soit environ 40 min de rendu pour 100 s de vidéo avec deux processus.
- **Personnages v3** (`web/base.js`, tout passe par `perso.pose({...})`, les anciennes options marchent toujours) :
  - Humeurs (visage + attitude du corps en un mot) : `pose({ t, mood: 'scared' })`. Liste : neutral, happy, smile, sad, crying, scared, terrified, surprised, angry, worried, thinking, determined, tired, suspicious, amazed. `face` reste prioritaire.
  - Gestes : `pose({ t, gesture: 'scratch', gu: u })`, `gu` va de 0 à 1 sur la durée du geste (entrée, maintien, sortie) ; sans `gu` le geste est tenu. Liste : point, wave, scratch, startle, shrug, facepalm, cover, crossArms, hips, reach, nod, no, clap, hug, cheer, bow, sigh, lookAround, chin, knock, shush.
  - Regard : `pose({ t, lookAt: vecteur })` : la tête tourne, puis les épaules, et les yeux suivent. `lookAmount` (0 à 1) pour un regard partiel.
  - Marche : balancement des épaules, inclinaison, tête stable ; `run` pour courir. `walkAlong(perso, points, u)` (helpers.js) fait suivre un chemin courbe et renvoie `dist` : `pose({ t, dist })` pour des pieds qui ne glissent jamais.
  - Au repos : respiration, transfert de poids et petits mouvements de tête automatiques (`still: true` pour figer).
  - Tenues : coiffures `messy, short, bun, long, bob, ponytail, pigtails, spiky, curly, afro, bald` ; motifs `pattern: 'stripes' | 'plaid' | 'dots' | 'check'` (couleur 2 = `stripe`) ; hauts `top: 'jacket' | 'hoodie' | 'vest' | 'overalls'` (couleurs `jacket`, `vest`, `overalls`) ; accessoires `backpack`, `scarf`, `tie` (couleurs) ; chapeaux en plus : `beanie`, `straw`, `cowboy` (`hatColor`).
- `web/crowd.js` : `makeCrowd(scene, { area: [x0, z0, x1, z1], n, seed, walkers: 0.6, avoid: [[x, z, rayon]] })` puis `crowd.update(t)` dans le plan. Figurants variés (`randomLook(seed, surcharges)`), certains marchent en aller-retour, d'autres discutent par deux. Exclus du contrôle qualité et de l'habillage du sol.
- `web/life.js` (décor vivant) :
  - vent automatique sur l'herbe, les arbres (`makeTree`) et les forêts (`makeForest`) ; `S.wind = 0` (aucun) à 3 (tempête) ;
  - particules : `addLife(S, { dust, leaves, petals, fireflies, rain, embers, center, size })`, chaque valeur = densité (1 = normal) ; poussière dans la lumière, feuilles, pétales, lucioles, pluie, braises ;
  - `lightShaft(S, depuis, vers, { radius, spread, color, opacity })` : rayon de lumière (fenêtre, porte, lune, lanterne), qui s'efface si la caméra s'en approche ;
  - `puddle(S, x, z, { w, d })` et `mirrorFloor(S, géométrie)` : vrais reflets (flaques, rue mouillée, sol ciré, lac).
- `tools/montage.py` (appelé par `assemble.sh`, `MONTAGE=0` pour l'éviter) : montage façon TikTok.
  - Accroche : le premier plan part légèrement zoomé et se pose ; titre d'accroche en gros en haut si `montage.json` contient `"hook"`.
  - Zooms rapides sur les mots-clés (`keywords.txt`), au plus un toutes les 3,5 s.
  - Passage au noir très court entre les séquences ; flash blanc sur les plans listés dans `"flash"`.
  - `montage.json` : `{"hook": "Ce quartier\nn'a AUCUNE sortie", "flash": ["q20"], "zoom": 0.07, "gap": 3.5, "zooms": true, "dips": true}`.
  - Sous-titres : chaque groupe « saute » à l'apparition, le mot en cours est plus gros.
- `web/train.js` : primitives (`bx`, `cyl`, `woodMat`) et trains.
- `web/props.js` : horloges, gares, intérieurs, accessoires.
- `web/helpers.js` :
  - `hero(S, nom, perso, opts)` : déclare un sujet pour le contrôle qualité. Fait automatiquement pour tout personnage qui porte `root.userData.char`.
  - `faceToward(obj, cible)` : oriente un objet vers un point, sans calcul d'angle à la main.
  - `placeOn(scene, obj, x, z)` : pose un objet sur la surface en dessous (sol, lit, table).
  - `heroLight(S, cible)` : petite lumière qui suit un héros pour garder ses vraies couleurs.
  - `frameAll(cam, points, dir)` : cadre la caméra pour faire entrer plusieurs sujets dans le format 9:16.
  - `camPath(cam, KEYS, t / d)` : mouvement de caméra fluide entre des poses clés `{pos, look, fov}` (courbe + accélération douce, horizon toujours droit). À préférer aux `lerp` faits main.
  - `orbit(cam, centre, {radius, height, from, to}, u)`, `push(cam, cible, dir, d0, d1, u)` : arc lent et travelling avant/arrière.
  - `sway(cam, t)` : léger flottement « caméra à l'épaule » sans tremblement.
  - `lineSide(cam, A, B)` : côté de la ligne entre deux personnages ; garder le même signe dans toute une scène (règle des 180°).
- `web/qc.js` + `tools/render.py qc` : contrôle qualité automatique.
  - Pour chaque sujet : dans le cadre et assez grand, visage tourné vers la caméra, visage ni caché ni recouvert ni enfoui dans sa propre tête, aucune partie du corps qui traverse un meuble ou un objet, yeux fermés (info).
  - Caméra : à l'intérieur d'un objet, collée à un objet (objet coupé), horizon penché, rotation trop rapide, mouvement saccadé, personnage qui traverse l'écran trop vite.
  - Image : scintillement (deux faces au même endroit), texture étirée, image brûlée (presque toute blanche), trop sombre, terne.
  - Raccords entre plans consécutifs d'une même séquence : règle des 180° (deux personnages qui changent de côté), faux raccord (même cadrage deux fois de suite).

  Options par plan, dans la fonction du plan (pour déclarer un choix voulu) :
  - `S.qc = { focus: ['Nino'] }` : seuls ces sujets sont obligatoires dans ce plan ;
  - `S.qc = { allow: { Nino: ['back', 'faceOut', 'hidden', 'clip'] } }` : de dos, visage hors cadre, caché, qui traverse un objet ;
  - `S.qc = { allowCam: ['tilt', 'close', 'zfight', 'fast', 'shake'] }` : caméra penchée, très proche, scintillement, rapide, qui tremble ;
  - `S.qc = { allowImage: ['bright', 'dark', 'flat'] }` : flash blanc, nuit noire, brouillard voulus ;
  - `S.qc = { matchCut: true }` : même cadrage que le plan précédent voulu (transformation), `allowFlip: true` : inversion gauche/droite voulue.
- Objets mous (couette, couverture, coussin) : `obj.userData.soft = true`, pour qu'un personnage puisse y être sans alerte.
- Donner un nom lisible aux objets du décor (`obj.userData.label = 'couette'`) pour que le rapport soit clair.

## 4. Commandes (lancées depuis le dossier de l'histoire)
```bash
RW=360 RH=640 python3 ~/moteur/tools/render.py qc          # rapport qc_report.txt + stills/ (3 images par plan)
python3 ~/moteur/tools/grid.py grille.jpg p1 p2 p3 …       # planche des stills à relire
timeout 590 bash ~/moteur/tools/resume.sh                  # rendu 1080x1920 avec cache, à relancer jusqu'à ALLDONE
python3 ~/moteur/tools/subs.py                             # subs.ass depuis words.json
bash ~/moteur/tools/assemble.sh nom_video                  # montage + vérifications (format, noir, volume, planche)
```
- Une commande lancée en arrière-plan s'arrête à la fin du tour. Toujours rendre au premier plan, par tranches de moins de 10 minutes.
- Corriger toutes les ERREUR et ALERTE du rapport (ou les déclarer voulues avec `S.qc`) avant le rendu complet.

## 5. Exemple complet : `exemples/peluche/`
« La peluche qui vieillissait » (145 s, 63 plans) :
- `nino.js` : peluche avec 5 états d'usure ;
- `pel.js` : personnages, chambre, rue, souvenirs, ruelle, atelier, fumée de cauchemar ;
- `shots.js` : 63 plans ;
- `shotlist_peluche.py` : plans ancrés sur les mots de la narration ;
- `audio_peluche.py` : musique et bruitages synthétisés, thème original, ducking, mixage ;
- `narration_prompt.txt` : texte envoyé à ElevenLabs, avec balises d'émotion.

`audio_peluche.py` mixe quatre pistes : voix, musique, bruitages ponctuels et ambiances (pluie, vent, orage). Les ambiances ont leur propre réglage, calé sous la voix (15 dB dessous, et encore 8 dB de moins quand la voix parle), avec une pluie douce filtrée et un limiteur sur les coups de tonnerre.

Il contient aussi la bibliothèque d'instruments (piano, cordes, nappe, cloche, boîte à musique, pluie, tonnerre, tissu, ciseaux, machine à coudre…) à réutiliser : garder les fonctions, réécrire la partition.
