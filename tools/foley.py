"""Foley synthesised by the engine (no external file, no licence issue: usable commercially, no attribution).
python foley.py -> sons/foley/*.wav (several variants per sound, deterministic). mix.py calls it if missing.
Sounds: step_<surface>_<n> (stone, wood, grass, dirt, sand, metal), door_open, door_close, stone_slide, pickup, drop, land, thud,
cloth, bark, meow, roar, shout, magic, rumble, thunder, water, crash, engine."""
import os, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'sons', 'foley')
R = np.random.default_rng(7)
t_ = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f): return sosfilt(butter(2, f, 'low', fs=SR, output='sos'), x)
def hp(x, f): return sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x)
def env(n, a, d):  # attack / exponential decay
    t = np.arange(n) / SR; e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d); return e
def noise(d): return R.standard_normal(int(d * SR))
def save(name, x):
    os.makedirs(OUT, exist_ok=True); x = x / (np.abs(x).max() + 1e-9) * 0.9
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())

def step(surface, k):
    d = 0.22; n = int(d * SR); r = 0.85 + 0.3 * R.random()
    if surface == 'grass': x = bp(noise(d), 900 * r, 4500) * env(n, 0.006, 0.05) + 0.4 * bp(noise(d), 200, 800) * env(n, 0.002, 0.03)
    elif surface == 'dirt': x = bp(noise(d), 300 * r, 2500) * env(n, 0.003, 0.04) + 0.6 * lp(noise(d), 300) * env(n, 0.001, 0.03)
    elif surface == 'sand': x = bp(noise(d), 1500 * r, 7000) * env(n, 0.015, 0.06)
    elif surface == 'wood': x = (np.sin(2 * np.pi * 160 * r * t_(d)) * env(n, 0.001, 0.035) + 0.5 * bp(noise(d), 1500, 5000) * env(n, 0.0005, 0.008))
    elif surface == 'metal': x = sum(np.sin(2 * np.pi * f * r * t_(d)) * env(n, 0.0005, 0.06) for f in (950, 2380, 3700)) * 0.4 + 0.4 * bp(noise(d), 2000, 8000) * env(n, 0.0005, 0.005)
    else: x = 0.7 * bp(noise(d), 1800 * r, 7000) * env(n, 0.0005, 0.01) + lp(noise(d), 400) * env(n, 0.001, 0.025)  # stone: grit click + heel
    return x
def creak(d=0.9, rev=False):
    tt = t_(d); f = 260 + 220 * (tt / d if not rev else 1 - tt / d) + 15 * np.sin(2 * np.pi * 9 * tt)
    ph = 2 * np.pi * np.cumsum(f) / SR; x = (np.sign(np.sin(ph)) * 0.3 + np.sin(ph * 2.01) * 0.3) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 23 * tt)))
    x = bp(x + 0.2 * noise(d), 250, 3000) * np.minimum(1, tt / 0.05) * np.minimum(1, (d - tt) / 0.1)
    return x
def thump(d=0.35, f=70): tt = t_(d); return np.sin(2 * np.pi * f * tt * (1 - 0.3 * tt / d)) * env(len(tt), 0.002, 0.08) + 0.3 * lp(noise(d), 500) * env(len(tt), 0.001, 0.03)
def voice_like(f0, d, form, vib=5, harsh=0.0):
    tt = t_(d); f = f0 * (1 + 0.15 * np.sin(np.pi * tt / d)) * (1 + 0.02 * np.sin(2 * np.pi * vib * tt)); ph = 2 * np.pi * np.cumsum(f) / SR
    src = sum(np.sin(ph * h) / h for h in range(1, 14)) + harsh * noise(d)
    x = sum(bp(src, a, b) * g for a, b, g in form)
    return x * np.minimum(1, tt / 0.015) * np.minimum(1, (d - tt) / 0.06)

def build():
    for s in ('stone', 'wood', 'grass', 'dirt', 'sand', 'metal'):
        for k in range(4): save(f'step_{s}_{k}', step(s, k))
    save('door_open', np.concatenate([creak(0.9), np.zeros(int(0.05 * SR))]))
    save('door_close', np.concatenate([creak(0.45, True), thump(0.4, 90)]))
    save('stone_slide', lp(noise(1.6), 600) * np.minimum(1, t_(1.6) / 0.2) * np.minimum(1, (1.6 - t_(1.6)) / 0.3) + 0.3 * thump(1.6, 45))
    save('pickup', bp(noise(0.18), 1200, 6000) * env(int(0.18 * SR), 0.01, 0.04) + 0.5 * sum(np.sin(2 * np.pi * f * t_(0.18)) for f in (2800, 4100)) * env(int(0.18 * SR), 0.001, 0.05))
    save('drop', thump(0.35, 120) + 0.4 * bp(noise(0.35), 2000, 6000) * env(int(0.35 * SR), 0.0005, 0.02))
    save('land', thump(0.4, 60) + 0.5 * bp(noise(0.4), 300, 3000) * env(int(0.4 * SR), 0.001, 0.05))
    save('thud', thump(0.6, 50) * 1.2 + 0.6 * bp(noise(0.6), 200, 2000) * env(int(0.6 * SR), 0.001, 0.08))
    save('cloth', bp(noise(0.5), 800, 5000) * np.sin(np.pi * t_(0.5) / 0.5) ** 2 * 0.6)
    save('bark', np.concatenate([voice_like(480, 0.16, [(400, 900, 1), (1200, 2200, 0.6)], harsh=0.4), np.zeros(int(0.12 * SR)), voice_like(520, 0.14, [(400, 900, 1), (1200, 2400, 0.6)], harsh=0.4)]))
    save('meow', voice_like(600, 0.7, [(500, 1200, 1), (1600, 3200, 0.5)], vib=6))
    save('roar', voice_like(85, 1.4, [(80, 500, 1), (500, 1500, 0.5)], vib=3, harsh=1.2) + 0.4 * lp(noise(1.4), 400) * np.sin(np.pi * t_(1.4) / 1.4))
    save('shout', voice_like(260, 0.5, [(500, 1100, 1), (1300, 2600, 0.7)], vib=5, harsh=0.2))
    tt = t_(1.2); save('magic', sum(np.sin(2 * np.pi * f * (1 + tt) * tt) / (i + 1) for i, f in enumerate((660, 990, 1320, 1760))) * np.sin(np.pi * tt / 1.2) + 0.2 * hp(noise(1.2), 6000) * np.sin(np.pi * tt / 1.2))
    tt = t_(3); b = np.cumsum(noise(3)); b -= lp(b, 5); save('rumble', lp(b, 120) * np.sin(np.pi * tt / 3) + 0.2 * lp(noise(3), 60))
    tt = t_(3.5); crack = hp(noise(3.5), 1500) * env(len(tt), 0.001, 0.08); b = np.cumsum(noise(3.5)); b -= lp(b, 5); save('thunder', crack * 2 + lp(b, 200) * env(len(tt), 0.2, 1.2) * 3)
    tt = t_(2.5); save('water', bp(noise(2.5), 300, 2500) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.8 * tt)) * np.minimum(1, tt / 0.4) * np.minimum(1, (2.5 - tt) / 0.5))
    tt = t_(2.4); x = np.zeros_like(tt)
    for k in range(9): a = int((0.05 + R.random() * 1.6) * SR); seg = thump(0.5, 50 + 60 * R.random()) + 0.6 * bp(noise(0.5), 800, 5000) * env(int(0.5 * SR), 0.001, 0.06); x[a:a + len(seg)] += seg[:len(x) - a]
    save('crash', x)
    tt = t_(3); f = 55 + 4 * np.sin(2 * np.pi * 0.5 * tt); ph = 2 * np.pi * np.cumsum(f) / SR; save('engine', lp(sum(np.sign(np.sin(ph * h)) / h for h in (1, 2, 3)), 900) * np.minimum(1, tt / 0.3) * np.minimum(1, (3 - tt) / 0.3))
    print('foley :', len(os.listdir(OUT)), 'fichiers dans', OUT)

if __name__ == '__main__':
    build()
