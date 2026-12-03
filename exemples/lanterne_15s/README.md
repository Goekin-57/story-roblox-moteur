# Exemple test 15 s : « La lanterne qui ne s'allumait pas »
Histoire originale (4 phrases), 8 plans, voix ElevenLabs Hugo (eleven_v4, 307 crédits, une seule génération).
- `web/lanterne.js` : rue du village au crépuscule, lanternes sur pied à couvercle, guirlandes, luciole, Noé
- `web/shots.js` : q1 à q8 ; `shotlist.py` → `shots.json` ; `align.py` → `words.json` / `voice.wav`
- `mix.py` : ambiance et musique de `sons/` + bruitages synthétisés (allumage, charnière, ailes)
Rendu : `python ../../tools/render_all.py`, puis `subs.py`, puis `FADE=0.6 python ../../tools/assemble.py lanterne_test_15s`.
