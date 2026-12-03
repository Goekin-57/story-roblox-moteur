#!/bin/bash
# Usage (from the story folder): bash assemble.sh nom_de_la_video
# Needs shots/*.mp4 (from render.py video), mix.wav (audio.py), subs.ass (subs.py)
set -e
OUT=${1:-video}
python3 -c "
import json
ids=[s['id'] for s in json.load(open('shots.json'))]
open('list.txt','w').write(''.join(f\"file 'shots/{i}.mp4'\\n\" for i in ids))"
ffmpeg -v error -y -f concat -safe 0 -i list.txt -c copy joined.mp4
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 joined.mp4)
# v3 TikTok editing (zooms on key words, dips between sequences, flashes, hook): MONTAGE=0 to skip
MF=""
if [ "${MONTAGE:-1}" != "0" ]; then python3 "$(dirname "$0")/montage.py" && MF="$(cat montage_filter.txt),"; fi
ffmpeg -v error -y -i joined.mp4 -i mix.wav -vf "${MF}subtitles=subs.ass:fontsdir='$(dirname "$0")/fonts',fade=t=in:st=0:d=0.3,fade=t=out:st=$(python3 -c "print($D-1.8)"):d=1.8" \
  -map 0:v -map 1:a -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -t $D -movflags +faststart $OUT.part.mp4
mv $OUT.part.mp4 $OUT.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration,size -of compact $OUT.mp4
ffmpeg -v info -i $OUT.mp4 -vf blackdetect=d=0.3:pix_th=0.08 -an -f null - 2>&1 | grep -o "black_start.*" || echo "aucune image noire"
ffmpeg -v info -i $OUT.mp4 -af volumedetect -vn -f null - 2>&1 | grep -E "max_volume"
ffmpeg -v error -y -i $OUT.mp4 -vf "fps=1/6,scale=216:384,tile=6x4" -frames:v 1 planche.jpg && echo "planche.jpg a relire"
