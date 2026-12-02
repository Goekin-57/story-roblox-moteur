# Mixage « Le quartier sans sortie » : voix + musique (bibliothèque) + sons ElevenLabs + boîte à musique synthétisée (fin)
import json, subprocess, numpy as np, soundfile as sf
from scipy import signal
SR = 48000
S = {s['id']: s for s in json.load(open('shots.json'))}
st = lambda i: S[i]['start']; en = lambda i: S[i]['start'] + S[i]['dur']
voice, _ = sf.read('voice.wav'); N = len(voice); T = N / SR
LIB = '/home/claude/story-roblox-moteur/sons'
def load(path, tempo=None):
    af = ['-af', f'atempo={tempo}'] if tempo else []
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, *af, '-ar', str(SR), '-ac', '1', '/tmp/_a.wav'], check=True)
    x, _ = sf.read('/tmp/_a.wav'); return x
rms = lambda x: np.sqrt((x[np.abs(x) > 1e-4] ** 2).mean()) + 1e-9
vr = rms(voice)
venv = signal.filtfilt(*signal.butter(1, 4 / (SR / 2)), np.abs(voice))
speaking = np.clip(venv / (vr * 0.5), 0, 1)
db = lambda g: 10 ** (g / 20)
amb = np.zeros(N); sfx = np.zeros(N); cache = {}
def snd(name):
    if name not in cache:
        import os
        p = f'sons/{name}.mp3' if os.path.exists(f'sons/{name}.mp3') else f'{LIB}/{name}.mp3'
        x = load(p); cache[name] = x / rms(x)
    return cache[name]
def place(name, a, b, gain=-15, fade=1.0, offset=0.0):
    x = snd(name); i0, i1 = int(a * SR), min(N, int(b * SR)); L = i1 - i0
    if L <= 0: return
    o = int(offset * SR) % len(x); seg = np.resize(np.roll(x, -o), L)
    f = min(int(fade * SR), L // 2); e = np.ones(L); e[:f] = np.linspace(0, 1, f); e[L - f:] = np.linspace(1, 0, f)
    amb[i0:i1] += seg * e * vr * db(gain)
def hit(name, at, gain=-11, dur=None):
    x = snd(name)[: int((dur or 99) * SR)]; i0 = int(at * SR); L = min(len(x), N - i0)
    f = min(int(0.25 * SR), L // 2); e = np.ones(L); e[L - f:] = np.linspace(1, 0, f)
    sfx[i0:i0 + L] += x[:L] * e * vr * db(gain)
# --- quartier
place('quartier_artificiel', 0, en('q08') + 0.5, -15, 1.0)
hit('voiture_interieur', st('q04'), -12, dur=S['q04']['dur'] + 0.3)
hit('voiture_interieur', st('q06'), -12, dur=S['q06']['dur'])
place('quartier_artificiel', st('q09') - 0.3, en('q19') + 0.3, -15, 0.8, offset=6)
hit('carton_pose', st('q10') + 0.4, -12)
hit('camera_motorisee', st('q16') + 1.0, -10)
hit('garage_robot_livraison', st('q18') - 0.3, -10, dur=S['q18']['dur'] + S['q19']['dur'] + 0.3)
hit('carton_pose', st('q19') + 0.55 * S['q19']['dur'], -12)
# --- complexe
place('tunnel_bourdonnement', st('q20') - 0.2, en('q22') + 0.4, -15, 0.6)
hit('garage_robot_livraison', st('q22'), -16, dur=1.4)
place('salle_surveillance', st('q23') - 0.3, en('q29'), -14, 1.0)
hit('porte_secours_vent', st('q29') + 0.35 * S['q29']['dur'], -9)
# --- dehors
place('foret_matin_oiseaux', st('q30') - 0.2, en('q32') + 0.3, -14, 0.8)
# --- retour salle, puis la famille « heureuse »
place('salle_surveillance', st('q33') - 0.2, en('q35') + 0.1, -13, 0.4, offset=8)
place('quartier_artificiel', st('q36'), T - 2.2, -17, 0.3, offset=3)
# --- musique : bibliothèque, accélérée pour finir avant le dernier plan
cut = st('q36')
m = load(f'{LIB}/musique_mystere_revelation_115s.mp3', tempo=round(115.03 / (cut + 1.0), 4)); m = np.pad(m, (0, max(0, N - len(m))))[:N]
m = m / rms(m) * vr * db(-11)
f = int(1.0 * SR); i = int(cut * SR); m[i:i + f] *= np.linspace(1, 0, f); m[i + f:] = 0
# boîte à musique joyeuse et artificielle qui se dérègle, puis silence brutal
box = np.zeros(N); notes = [72, 76, 79, 84, 79, 76, 72, 76, 79, 84, 88, 84, 79, 76, 74, 72]
t0, step = cut + 0.2, 0.3; k = 0; tt = t0
while tt < T - 2.2:
    nn = notes[k % len(notes)]; drift = max(0, tt - (T - 5.2)) / 3.0  # se désaccorde à la fin
    fr = 440 * 2 ** ((nn - 69) / 12) * (1 - 0.06 * drift)
    L = int(0.6 * SR); x = np.arange(L) / SR
    tone = (np.sin(2 * np.pi * fr * x) + 0.35 * np.sin(2 * np.pi * fr * 2.01 * x)) * np.exp(-x * 5)
    j = int(tt * SR); box[j:j + L] += tone[: max(0, min(L, N - j))]
    k += 1; tt += step * (1 + 0.5 * drift)
box = box / rms(box) * vr * db(-14)
end = int((T - 2.2) * SR); box[end:] = 0; amb[end:] = 0; sfx[end:] = 0
mix = voice + m * (1 - (1 - db(-6)) * speaking) + box * (1 - (1 - db(-5)) * speaking) + amb * (1 - (1 - db(-8)) * speaking) + sfx * (1 - (1 - db(-4)) * speaking)
mix = mix / np.abs(mix).max() * db(-1.2)
sf.write('mix.wav', np.stack([mix, mix], 1).astype(np.float32), SR)
seg = lambda a, b: 20 * np.log10(np.sqrt((mix[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-12)
print('durée', round(T, 2)); [print(a, round(seg(a, a + 10), 1), end=' | ') for a in range(0, int(T), 10)]
