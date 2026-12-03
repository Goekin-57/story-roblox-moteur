# Mixage du test 15 s : voix ElevenLabs + musique et ambiance de la bibliothèque sons/ + bruitages synthétisés
import json, subprocess, os, tempfile, numpy as np, soundfile as sf
from scipy import signal
SR = 48000; SONS = os.path.join('..', '..', 'sons')
S = {s['id']: s for s in json.load(open('shots.json'))}
st = lambda i: S[i]['start']; en = lambda i: S[i]['start'] + S[i]['dur']
voice, _ = sf.read('voice.wav'); N = len(voice); T = N / SR
TMP = os.path.join(tempfile.gettempdir(), '_mix_a.wav')
def load(path):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-ar', str(SR), '-ac', '1', TMP], check=True)
    x, _ = sf.read(TMP); return x
rms = lambda x: np.sqrt((x[np.abs(x) > 1e-4] ** 2).mean()) + 1e-9
vr = rms(voice)
venv = signal.filtfilt(*signal.butter(1, 4 / (SR / 2)), np.abs(voice))
speaking = np.clip(venv / (vr * 0.5), 0, 1)
db = lambda g: 10 ** (g / 20)
amb = np.zeros(N); sfx = np.zeros(N); mus = np.zeros(N)
cache = {}
def snd(name):
    if name not in cache: x = load(os.path.join(SONS, name + '.mp3')); cache[name] = x / rms(x)
    return cache[name]
def place(bus, x, a, b, gain, fade=0.8, offset=0.0):
    i0, i1 = int(a * SR), min(N, int(b * SR)); L = i1 - i0
    o = int(offset * SR); seg = np.resize(x[o:], L)
    f = min(int(fade * SR), L // 2); env = np.ones(L); env[:f] = np.linspace(0, 1, f); env[L - f:] = np.linspace(1, 0, f)
    bus[i0:i1] += seg * env * vr * db(gain)
def hit(x, at, gain):
    i0 = int(at * SR); L = min(len(x), N - i0)
    sfx[i0:i0 + L] += x[:L] / rms(x) * vr * db(gain)
rng = np.random.default_rng(3)
def env_ad(L, att, dec):
    t = np.arange(L) / SR; return np.minimum(1, t / att) * np.exp(-np.maximum(0, t - att) / dec)
def fwoom(dur=0.9):  # souffle doux d'allumage
    L = int(dur * SR); n = rng.standard_normal(L)
    n = signal.sosfilt(signal.butter(2, [250, 1800], 'band', fs=SR, output='sos'), n)
    t = np.arange(L) / SR; tone = np.sin(2 * np.pi * (520 + 140 * t) * t) * 0.25
    return (n + tone) * env_ad(L, 0.05, 0.28)
def creak(dur=0.6):  # petit grincement de charnière métallique
    L = int(dur * SR); t = np.arange(L) / SR
    f = 700 + 180 * np.sin(2 * np.pi * 1.7 * t) + 40 * rng.standard_normal(L).cumsum() / np.sqrt(L)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = signal.sawtooth(ph) * (0.5 + 0.5 * (np.sin(2 * np.pi * 23 * t) > 0))
    x = signal.sosfilt(signal.butter(2, [500, 3000], 'band', fs=SR, output='sos'), x)
    return x * env_ad(L, 0.08, 0.25)
def flutter(dur=1.4):  # battements d'ailes minuscules
    L = int(dur * SR); t = np.arange(L) / SR
    n = signal.sosfilt(signal.butter(2, [2500, 7000], 'band', fs=SR, output='sos'), rng.standard_normal(L))
    return n * (0.5 + 0.5 * np.sin(2 * np.pi * 38 * t)) * env_ad(L, 0.1, 0.6)

# ambiance : nuit tombante (grillons, chouette) + murmures du village au début
place(amb, snd('foret_nuit_brume'), 0, T, -20, 1.0, offset=3)
place(amb, snd('village_1890_ambiance'), 0, en('q4'), -24, 1.0, offset=6)
# bruitages
T_ON = st('q3') + 0.55
hit(fwoom(), T_ON - 0.04, -12)
hit(creak(), st('q6') + 0.4, -17)
WAKE = st('q8') + 1.35
hit(snd('smartphone_allumage'), WAKE - 0.05, -12)   # carillon doux du réveil
hit(flutter(), WAKE + 0.1, -20)
# musique : début mystérieux du morceau, puis sa fin chaleureuse au réveil
m = snd('musique_mystere_revelation_115s')
place(mus, m, 0, WAKE + 0.5, -14, 0.6, offset=0)
place(mus, m, WAKE - 0.4, T, -13, 0.6, offset=len(m) / SR - (T - WAKE + 0.4))
duck = 1 - (1 - db(-6)) * speaking
mix = voice + mus * duck + amb * (1 - (1 - db(-8)) * speaking) + sfx * (1 - (1 - db(-3)) * speaking)
fo = int(0.8 * SR); mix[-fo:] *= np.linspace(1, 0, fo) ** 1.5
mix = mix / np.abs(mix).max() * db(-1.2)
sf.write('mix.wav', np.stack([mix, mix], 1).astype(np.float32), SR)
print('durée', round(T, 2), '| crête -1.2 dB | voix/ambiance (dB):', round(20 * np.log10(vr / rms(amb)), 1))
