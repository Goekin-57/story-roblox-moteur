# Démo du moteur v3 (4 plans de 4 s, sans narration)
Sert de test sur un nouvel ordinateur : `python ../../tools/render.py gpu` affiche la carte graphique utilisée et la vitesse.
Rendu complet : `python ../../tools/render_all.py`. Le dossier `web/` ne contient que `shots.js` : le reste est pris dans le moteur.
- d1 : six figurants (`randomLook`) avec six humeurs, pétales
- d2 : gestes enchaînés (`gesture` + `gu`) et regard qui suit une balle (`lookAt`)
- d3 : foule (`makeCrowd`), héros qui suit un chemin (`walkAlong` + `dist`), feuilles
- d4 : nuit, rayon de lune (`lightShaft`), flaque qui reflète (`puddle`), lucioles et poussière
