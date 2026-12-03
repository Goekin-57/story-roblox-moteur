# Moteur « Story Roblox » : vidéos TikTok d'histoires en 3D style blocs

Le moteur fait le rendu 3D (three.js dans un Chromium sans écran), un MP4 par plan, puis le montage avec ffmpeg. Il comprend un contrôle qualité automatique des incohérences visuelles. Le skill `video-histoire-3d-tiktok` décrit le déroulé complet et les règles client. Ce fichier explique comment remettre le moteur en route.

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
  - Coût : environ 2 s par image au lieu de 1 s, soit un rendu complet à peu près deux fois plus long.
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
timeout 580 bash ~/moteur/tools/resume.sh                  # rendu 1080x1920, à relancer jusqu'à ALLDONE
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
