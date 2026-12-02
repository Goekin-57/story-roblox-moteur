# Mixage : voix + musique ElevenLabs + bruitages/ambiances ElevenLabs (bibliothèque sons/)
import json, subprocess, numpy as np, soundfile as sf
from scipy import signal
SR = 48000
S = {s['id']: s for s in json.load(open('shots.json'))}
st = lambda i: S[i]['start']; en = lambda i: S[i]['start'] + S[i]['dur']
voice, _ = sf.read('voice.wav'); N = len(voice); T = N / SR
def load(path, tempo=None):
    af = ['-af', f'atempo={tempo}'] if tempo else []
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, *af, '-ar', str(SR), '-ac', '1', '/tmp/_a.wav'], check=True)
    x, _ = sf.read('/tmp/_a.wav'); return x
rms = lambda x: np.sqrt((x[np.abs(x) > 1e-4] ** 2).mean()) + 1e-9
vr = rms(voice)
venv = signal.filtfilt(*signal.butter(1, 4 / (SR / 2)), np.abs(voice))
speaking = np.clip(venv / (vr * 0.5), 0, 1)
def db(g): return 10 ** (g / 20)
amb = np.zeros(N); sfx = np.zeros(N)
cache = {}
def place(bus, name, a, b, gain=-15, fade=1.2, offset=0.0):
    if name not in cache: x = load(f'sons/{name}.mp3'); cache[name] = x / rms(x)
    x = cache[name]; i0, i1 = int(a * SR), min(N, int(b * SR)); L = i1 - i0
    if L <= 0: return
    o = int(offset * SR) % len(x)
    seg = np.resize(np.roll(x, -o), L) if L > len(x) - o else x[o:o + L]
    f = min(int(fade * SR), L // 2); env = np.ones(L); env[:f] = np.linspace(0, 1, f); env[L - f:] = np.linspace(1, 0, f)
    bus[i0:i1] += seg * env * vr * db(gain)
def hit(name, at, gain=-11, dur=None):
    if name not in cache: x = load(f'sons/{name}.mp3'); cache[name] = x / rms(x)
    x = cache[name][: int((dur or 99) * SR)]; i0 = int(at * SR); L = min(len(x), N - i0)
    f = min(int(0.3 * SR), L // 2); e = np.ones(L); e[L - f:] = np.linspace(1, 0, f)
    sfx[i0:i0 + L] += x[:L] * e * vr * db(gain)
# --- S01-S02 village 1890
place(amb, 'village_1890_ambiance', 0, en('p02') + 0.6, -14, 1.5)
hit('cheval_charrette', st('p02'), -12, dur=en('p02') - st('p02') + 0.8)
place(amb, 'maison_nuit_horloge_parquet', st('p03') - 0.2, en('p04') + 0.3, -18, 0.6)
hit('cloche_eglise', st('p03') + 0.3, -17, dur=4.0)
place(amb, 'village_1890_ambiance', st('p05') - 0.4, en('p07'), -17, 1.0, offset=12)
place(amb, 'maison_nuit_horloge_parquet', st('p06'), en('p06'), -20, 0.5, offset=6)
place(amb, 'foret_matin_oiseaux', st('p08') - 0.3, en('p08') + 0.6, -16, 0.6)
# --- S03 nuit
place(amb, 'foret_nuit_brume', st('p09') - 0.5, en('p12b') + 0.6, -17, 1.2)
place(amb, 'grondement_moteur_lointain', st('p11') - 0.6, en('p12b'), -13, 1.0)
place(amb, 'maison_nuit_horloge_parquet', st('p12'), en('p12'), -18, 0.4, offset=10)
# --- S04-S05 forêt du matin, l'objet
place(amb, 'foret_matin_oiseaux', st('p13') - 0.6, en('p19') + 0.4, -16, 1.2, offset=4)
hit('pas_feuilles', st('p13'), -15, dur=S['p13']['dur'])
hit('smartphone_allumage', st('p15') + 0.56 * S['p15']['dur'] - 0.05, -9)
place(amb, 'maison_nuit_horloge_parquet', st('p20'), en('p20'), -20, 0.3, offset=3)
# --- S06 maison la nuit, départ
place(amb, 'maison_nuit_horloge_parquet', st('p21') - 0.4, en('p23'), -15, 0.8, offset=1)
place(amb, 'foret_nuit_brume', st('p24') - 0.2, en('p28') + 0.4, -15, 1.0, offset=8)
hit('pas_feuilles', st('p25'), -15, dur=S['p25']['dur'])
hit('camera_motorisee', st('p27') + 0.3, -9)
place(amb, 'tunnel_bourdonnement', st('p28'), en('p29') + 0.5, -16, 0.8)
# --- S08-S11 monde moderne
place(amb, 'ville_circulation', st('p30') - 0.3, en('p34'), -14, 1.2)
place(amb, 'village_1890_ambiance', st('p35'), en('p35'), -17, 0.4, offset=5)
place(amb, 'ville_circulation', st('p36'), en('p40'), -17, 0.8, offset=9)
place(amb, 'foret_matin_oiseaux', st('p41'), en('p42'), -18, 0.4, offset=12)
place(amb, 'ville_circulation', st('p43'), en('p44') + 0.4, -17, 0.6, offset=15)
# --- S12 liberté
place(amb, 'village_1890_ambiance', st('p45') - 0.4, en('p45') + 0.3, -15, 0.8, offset=18)
place(amb, 'foret_matin_oiseaux', st('p46'), en('p46') + 0.2, -16, 0.4, offset=20)
place(amb, 'ville_circulation', st('p47'), en('p47') + 0.2, -15, 0.4, offset=3)
place(amb, 'village_1890_ambiance', st('p48'), T, -18, 2.0, offset=8)
hit('cloche_eglise', st('p48') + 1.0, -18, dur=5)
# --- musique : étirée à la durée de la vidéo, sous la voix
m = load('music_eleven.mp3', tempo=round(115.03 / (T - 0.3), 4)); m = np.pad(m, (0, max(0, N - len(m))))[:N]
m = m / rms(m) * vr * db(-11)
duck = 1 - (1 - db(-6)) * speaking
amb_duck = 1 - (1 - db(-8)) * speaking
mix = voice + m * duck + amb * amb_duck + sfx * (1 - (1 - db(-4)) * speaking)
fo = int(2.0 * SR); mix[-fo:] *= np.linspace(1, 0, fo) ** 1.5
mix = mix / np.abs(mix).max() * db(-1.2)
sf.write('mix.wav', np.stack([mix, mix], 1).astype(np.float32), SR)
seg = lambda a, b: 20 * np.log10(np.sqrt((mix[int(a * SR):int(b * SR)] ** 2).mean()))
print('durée', round(T, 2), '| niveau global', round(seg(0, T), 1), 'dB | voix/ambiance (dB):', round(20 * np.log10(vr / rms(amb * amb_duck)), 1))
for a in range(0, int(T), 10): print(a, round(seg(a, a + 10), 1), end=' | ')
