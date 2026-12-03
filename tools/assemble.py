"""Final assembly (Windows, Mac, Linux; same as assemble.sh). Run from the story folder:
    python ../moteur/tools/assemble.py nom_de_la_video
Needs shots/*.mp4, mix.wav, subs.ass (subs.py). MONTAGE=0 to skip the TikTok editing pass (montage.py)."""
import json, os, subprocess, sys

TOOLS = os.path.dirname(os.path.abspath(__file__))
out = sys.argv[1] if len(sys.argv) > 1 else 'video'
run = lambda *a, **k: subprocess.run(list(a), check=True, **k)
ids = [s['id'] for s in json.load(open('shots.json'))]
open('list.txt', 'w').write(''.join(f"file 'shots/{i}.mp4'\n" for i in ids))
run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', 'joined.mp4')
D = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', 'joined.mp4'], capture_output=True, text=True).stdout)
mf = ''
if os.environ.get('MONTAGE', '1') != '0':
    run(sys.executable, os.path.join(TOOLS, 'montage.py'))
    mf = open('montage_filter.txt').read() + ','
try:  # chemin relatif : évite le « C: » de Windows, mal lu par le filtre subtitles
    fonts = os.path.relpath(os.path.join(TOOLS, 'fonts')).replace('\\', '/')
except ValueError:  # autre lecteur que le dossier de l'histoire
    fonts = os.path.join(TOOLS, 'fonts').replace('\\', '/').replace(':', '\\:')
FADE = float(os.environ.get('FADE', 1.8))  # durée du fondu final (s)
vf = f"{mf}subtitles=subs.ass:fontsdir='{fonts}',fade=t=in:st=0:d=0.3,fade=t=out:st={D - FADE}:d={FADE}"
run('ffmpeg', '-v', 'error', '-y', '-i', 'joined.mp4', '-i', 'mix.wav', '-vf', vf, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', str(D), '-movflags', '+faststart', out + '.part.mp4')
os.replace(out + '.part.mp4', out + '.mp4')
print(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate:format=duration,size', '-of', 'compact', out + '.mp4'], capture_output=True, text=True).stdout)
bd = subprocess.run(['ffmpeg', '-v', 'info', '-i', out + '.mp4', '-vf', 'blackdetect=d=0.3:pix_th=0.08', '-an', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('\n'.join(l for l in bd.splitlines() if 'black_start' in l) or 'aucune image noire')
vd = subprocess.run(['ffmpeg', '-v', 'info', '-i', out + '.mp4', '-af', 'volumedetect', '-vn', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('\n'.join(l for l in vd.splitlines() if 'max_volume' in l))
run('ffmpeg', '-v', 'error', '-y', '-i', out + '.mp4', '-vf', 'fps=1/6,scale=216:384,tile=6x4', '-frames:v', '1', 'planche.jpg')
print('planche.jpg a relire')
