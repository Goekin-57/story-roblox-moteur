#!/bin/bash
# Render every shot that has no finished mp4 yet. Run in the foreground in chunks:
#   timeout 580 bash resume.sh   (repeat until it prints ALLDONE)
TOOLS=$(dirname "$(readlink -f "$0")")
IDS=$(python3 -c "import json,os;print(' '.join(s['id'] for s in json.load(open('shots.json')) if not os.path.exists(f'shots/{s[\"id\"]}.mp4')))")
rm -f shots/*.part.mp4
[ -z "$IDS" ] && echo ALLDONE && exit 0
python3 "$TOOLS/render.py" video $IDS
