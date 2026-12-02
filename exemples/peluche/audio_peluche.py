"""Original score + sound effects, all synthesised (no third-party audio).
Writes music.wav, sfx.wav, voice_48k.wav and mix.wav (stereo 48 kHz)."""
import json
import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
shots = {s['id']: s for s in json.load(open('shots.json'))}
TOTAL = sum(s['dur'] for s in shots.values())
N = int(TOTAL * SR) + SR
rng = np.random.default_rng(7)
st = lambda i: shots[i]['start']
en = lambda i: shots[i]['start'] + shots[i]['dur']

music = np.zeros((N, 2)); sfx = np.zeros((N, 2)); amb = np.zeros((N, 2))  # amb = background ambiences (rain, wind, thunder)


def add(buf, sig, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= N or len(sig) == 0:
        return
    if sig.ndim == 1:
        l, r = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
        sig = np.stack([sig * l * 1.414, sig * r * 1.414], 1)
    j = min(N, i + len(sig))
    buf[i:j] += sig[: j - i] * gain


def tt(d):
    return np.arange(int(d * SR)) / SR


def env(d, a=0.01, r=0.3):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4)); e *= np.clip((d - t) / max(r, 1e-4), 0, 1); return e


def lp(x, fc, order=2):
    b, a = signal.butter(order, fc / (SR / 2), 'low'); return signal.lfilter(b, a, x)


def hp(x, fc, order=2):
    b, a = signal.butter(order, fc / (SR / 2), 'high'); return signal.lfilter(b, a, x)


def bp(x, f1, f2, order=2):
    b, a = signal.butter(order, [f1 / (SR / 2), f2 / (SR / 2)], 'band'); return signal.lfilter(b, a, x)


def noise(d):
    return rng.standard_normal(int(d * SR))


def mtof(m):
    return 440 * 2 ** ((m - 69) / 12)


# ---------------------------------------------------------------- instruments
def piano(m, d=2.5, vel=0.5):
    f = mtof(m); t = tt(d)
    s = sum((1 / k ** 1.4) * np.sin(2 * np.pi * f * k * t * (1 + 0.0004 * k * k)) * np.exp(-t * (1.2 + k * 0.6)) for k in range(1, 7))
    s += 0.02 * noise(d) * np.exp(-t * 60)
    return s * vel * np.minimum(1, t / 0.004)


def strings(ms, d, vel=0.25, bright=2200, a=0.8, r=1.0):
    t = tt(d); s = np.zeros(len(t))
    for m in ms:
        for det in (-0.12, 0.0, 0.11):
            f = mtof(m + det)
            s += signal.sawtooth(2 * np.pi * f * t + rng.random() * 6) * (1 + 0.15 * np.sin(2 * np.pi * 5.2 * t + rng.random() * 6))
    s = lp(s, bright) / (len(ms) * 3)
    return s * env(d, a, r) * vel


def pad(ms, d, vel=0.2, a=1.5, r=1.5):
    t = tt(d); s = np.zeros(len(t))
    for m in ms:
        f = mtof(m)
        s += np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.003 * t) + 0.15 * np.sin(2 * np.pi * f * 0.5 * t)
    return s / len(ms) * env(d, a, r) * vel * (1 + 0.1 * np.sin(2 * np.pi * 0.2 * t))


def bell(f, d=2.0, vel=0.2, decay=2.5):
    t = tt(d)
    s = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 3) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 6)
    return s * np.exp(-t * decay) * vel * np.minimum(1, t / 0.002)


def boom(d=2.5, vel=1.0, f0=70):
    t = tt(d); f = f0 * (1 + 2.5 * np.exp(-t * 18))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.2) + lp(noise(d), 300) * 0.4 * np.exp(-t * 6)
    return s * vel


def drum(vel=0.6, f0=110, d=0.6):
    t = tt(d); f = f0 * (1 + 1.5 * np.exp(-t * 30))
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) + bp(noise(d), 800, 4000) * 0.25 * np.exp(-t * 30)) * vel


def tick(vel=0.25):
    d = 0.05; t = tt(d)
    return (bp(noise(d), 2500, 7000) * np.exp(-t * 180) + np.sin(2 * np.pi * 3200 * t) * np.exp(-t * 120) * 0.5) * vel


def riser(d, vel=0.3):
    t = tt(d); x = noise(d)
    out = np.zeros(len(x)); seg = int(0.05 * SR)
    for i in range(0, len(x), seg):
        fc = 300 + 5000 * (i / len(x)) ** 2
        out[i:i + seg] = bp(x[i:i + seg + 2000], fc * 0.7, min(fc * 1.4, 20000))[:len(x[i:i + seg])]
    return out * (t / d) ** 2 * vel



def wind(d, vel=0.25):
    x = lp(np.cumsum(noise(d)) * 0.02, 600)
    x = x - lp(x, 40)
    t = tt(d)
    return x / (np.abs(x).max() + 1e-9) * vel * (0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t + 1)) * env(d, 1.0, 1.0)


def rumble(d, vel=0.5, clack_period=0.0):
    x = lp(noise(d), 140, 4) * 6; t = tt(d)
    out = x * vel
    if clack_period:
        k = 0.0
        while k < d - 0.1:
            for off in (0, 0.12):
                c = bp(noise(0.08), 400, 2500) * np.exp(-tt(0.08) * 50)
                i = int((k + off) * SR); out[i:i + len(c)] += c[: len(out) - i] * vel * 0.9
            k += clack_period
    return out * env(d, 0.4, 0.6)


def chuffs(d, period=0.45, vel=0.3):
    out = np.zeros(int(d * SR)); k = 0
    while k < d - 0.3:
        c = bp(noise(0.3), 300, 3000) * np.exp(-tt(0.3) * 9)
        i = int(k * SR); out[i:i + len(c)] += c[: len(out) - i] * vel; k += period
    return out


def whistle(d=1.6, vel=0.35):
    t = tt(d); s = np.zeros(len(t))
    for f in (523, 659, 784):
        s += np.sin(2 * np.pi * f * t * (1 + 0.004 * np.sin(2 * np.pi * 6 * t))) + 0.3 * np.sin(4 * np.pi * f * t)
    s += bp(noise(d), 500, 3000) * 0.5
    return s / 4 * env(d, 0.12, 0.5) * vel


def hiss(d=1.2, vel=0.3):
    return hp(noise(d), 3000) * env(d, 0.02, d * 0.8) * vel


def squeal(d=1.5, vel=0.15):
    t = tt(d); f = 2900 + 200 * np.sin(2 * np.pi * 7 * t) + 80 * noise(d).cumsum() / SR
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(d, 0.1, 0.4) * vel


def steps(d, period=0.42, vel=0.25):
    out = np.zeros(int(d * SR)); k = 0.05
    while k < d - 0.15:
        c = bp(noise(0.14), 700, 4000) * np.exp(-tt(0.14) * 25) * (0.7 + 0.3 * rng.random())
        i = int(k * SR); out[i:i + len(c)] += c[: len(out) - i] * vel; k += period
    return out


def crackle(d, vel=0.2):
    out = lp(noise(d), 400) * 0.08
    for _ in range(int(d * 14)):
        i = rng.integers(0, len(out) - 500); out[i:i + 300] += bp(noise(300 / SR), 1500, 6000) * np.exp(-np.arange(300) / 40) * rng.random()
    return out * vel


def creak(d=0.8, vel=0.2):
    t = tt(d); f = 140 + 40 * np.sin(2 * np.pi * 3 * t) + 30 * np.sin(2 * np.pi * 11 * t)
    return signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * env(d, 0.05, 0.2) * vel * 0.4


def shimmer(d=2.0, vel=0.2):
    out = np.zeros(int(d * SR))
    for i in range(14):
        b = bell(mtof(84 + [0, 3, 7, 10, 12, 15, 19][i % 7]), 1.0, 0.5, 4)
        j = int(i * d / 14 * SR); out[j:j + len(b)] += b[: len(out) - j]
    return (out + riser(d, 0.4)) * vel


def heartbeat(d, bpm=72, vel=0.35):
    out = np.zeros(int(d * SR)); per = 60 / bpm; k = 0
    while k < d - 0.4:
        for off, a in ((0, 1.0), (0.22, 0.7)):
            b = boom(0.25, a, 50)
            i = int((k + off) * SR); out[i:i + len(b)] += b[: len(out) - i]
        k += per
    return lp(out, 200) * vel


def metal_hit(vel=0.35, f=420):
    return (bell(f, 1.2, 1.0, 4) + bell(f * 1.73, 1.2, 0.6, 6) + bp(noise(1.2), 1000, 6000) * np.exp(-tt(1.2) * 25)) * vel


def crack(vel=0.5):
    return (hp(noise(0.25), 1500) * np.exp(-tt(0.25) * 20) + boom(0.8, 0.5, 60)[: int(0.25 * SR)]) * vel


def glass_crack(vel=0.3):
    out = np.zeros(int(0.8 * SR))
    for i in range(6):
        c = hp(noise(0.04), 4000) * np.exp(-tt(0.04) * 90)
        j = int(i * 0.06 * SR); out[j:j + len(c)] += c
    out += bell(3800, 0.8, 0.3, 6)
    return out * vel


def birds(d, vel=0.12):
    out = np.zeros(int(d * SR))
    for _ in range(int(d * 3)):
        cd = 0.12 + rng.random() * 0.15; t = tt(cd)
        f = 3000 + 1500 * np.sin(2 * np.pi * (8 + rng.random() * 10) * t) + rng.random() * 1500
        c = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / cd)
        j = rng.integers(0, len(out) - len(c)); out[j:j + len(c)] += c * (0.5 + rng.random() * 0.5)
    return out * vel


def water(d, vel=0.15):
    return bp(noise(d), 300, 6000) * env(d, 0.6, 0.6) * vel


def murmur(d, vel=0.12):
    x = bp(noise(d), 250, 1100); t = tt(d)
    m = 0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 3.1 * t) * np.sin(2 * np.pi * 1.7 * t + 1))
    return x * m * env(d, 0.6, 0.6) * vel




# ---------------------------------------------------------------- extra instruments / sfx
def musicbox(m, vel=0.25):
    b = bell(mtof(m + 12), 1.8, vel, 3.0); b[:int(0.6 * SR)] += bell(mtof(m + 24), 0.6, vel * 0.25, 7)
    return b


def rain(d, vel=0.3):
    """Soft rain bed: warm low-passed hiss with slow swells and gentle drops (no harsh clicks)."""
    t = tt(d)
    x = lp(bp(noise(d), 300, 6000), 3500) * 0.55
    x *= 0.8 + 0.2 * np.sin(2 * np.pi * 0.11 * t + 1.3) * np.sin(2 * np.pi * 0.07 * t)
    for _ in range(int(d * 45)):  # many small, soft drops instead of a few loud cracks
        i = rng.integers(0, len(x) - 900)
        x[i:i + 800] += bp(noise(800 / SR), 1200, 3800) * np.exp(-np.arange(800) / 120) * rng.random() * 0.35
    return x * env(d, 1.2, 1.2) * vel


def thunder(vel=0.6, d=3.5):
    t = tt(d); x = lp(noise(d), 180, 4) * 10 * (np.exp(-t * 1.2) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 1.3 * t))))
    return (x + boom(d, 0.5, 40)) * vel * np.minimum(1, t / 0.15)


def rustle(d, vel=0.15):
    t = tt(d); x = bp(noise(d), 1800, 7000)
    m = np.abs(np.sin(2 * np.pi * 2.3 * t) * np.sin(2 * np.pi * 0.9 * t + 0.4)) ** 1.5
    return x * m * env(d, 0.05, 0.2) * vel


def snip(vel=0.3):
    return (hp(noise(0.06), 3000) * np.exp(-tt(0.06) * 70) + bell(5200, 0.06, 0.2, 60)) * vel


def sewing(d, vel=0.15, rate=11):
    t = tt(d); out = lp(signal.sawtooth(2 * np.pi * 95 * t), 400) * 0.25
    k = 0
    while k < d - 0.05:
        c = bp(noise(0.03), 1500, 6000) * np.exp(-tt(0.03) * 120); i = int(k * SR); out[i:i + len(c)] += c[: len(out) - i]; k += 1 / rate
    return out * env(d, 0.1, 0.2) * vel


def breath(d, vel=0.06, per=3.2):
    t = tt(d); x = bp(noise(d), 350, 1800)
    return x * np.sin(np.pi * (t % per) / per) ** 4 * env(d, 0.3, 0.3) * vel


def alarm(d=1.3, vel=0.25):
    out = np.zeros(int(d * SR)); k = 0
    while k < d - 0.05:
        b = bell(2300, 0.05, 1, 30) + bell(3100, 0.05, 0.5, 30)[:int(0.05 * SR)]; i = int(k * SR); out[i:i + len(b)] += b[: len(out) - i]; k += 0.045
    return out * env(d, 0.01, 0.4) * vel


def plush_steps(d, period=0.38, vel=0.1):
    out = np.zeros(int(d * SR)); k = 0.05
    while k < d - 0.12:
        c = lp(noise(0.1), 900) * np.exp(-tt(0.1) * 35)
        i = int(k * SR); out[i:i + len(c)] += c[: len(out) - i] * vel; k += period * (0.9 + 0.2 * rng.random())
    return out


def kids(d, vel=0.1):
    out = murmur(d, 1.0) * 0.6
    for _ in range(int(d * 2.5)):
        cd = 0.25 + rng.random() * 0.3; t = tt(cd); f0 = 450 + rng.random() * 300
        f = f0 * (1 + 0.25 * np.sin(2 * np.pi * 7 * t)) * (1.2 - 0.3 * t / cd)
        c = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * np.sin(np.pi * t / cd) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 9 * t)))
        j = rng.integers(0, len(out) - len(c)); out[j:j + len(c)] += c * 0.3
    return out * vel


# ---------------------------------------------------------------- THE NINO THEME (original lullaby motif, C major)
THEME = [(76, 1), (79, 1), (81, 2), (79, 1), (76, 1), (74, 1), (72, 1), (74, 1), (76, 3)]


def theme(t0, beat=0.8, inst='box', tr=0, vel=0.25, detune=0.0, upto=99):
    k = t0
    for i, (m, b) in enumerate(THEME[:upto]):
        mm = m + tr + (detune * (rng.random() - 0.5) if detune else 0)
        if inst == 'box':
            add(music, musicbox(mm, vel), k, 1, 0.2 * np.sin(i))
        else:
            add(music, piano(mm, b * beat * 2 + 1, vel), k, 1, 0.1)
        k += b * beat
    return k


def chords(t0, seq, beat, inst='pad', vel=0.12, oct=0):
    k = t0
    for ms, b in seq:
        d = b * beat
        ms = [m + oct for m in ms]
        if inst == 'pad':
            add(music, pad(ms, d + 1.2, vel, 0.6, 1.0), k)
        elif inst == 'strings':
            add(music, strings(ms, d + 1.0, vel, 1800, 0.7, 1.0), k)
        else:
            for j, m in enumerate(ms):
                add(music, piano(m, d + 1.5, vel), k + j * 0.06)
        k += b * beat
    return k


C, Am, F, G, Dm, Em, E = [48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59], [50, 57, 65], [52, 59, 67], [52, 56, 59]
Am_low, Fmaj7, Esus = [45, 52, 57], [41, 52, 57], [40, 47, 52]
SQ = {sid: (st(sid), en(sid)) for sid in shots}
seq_t = {}
for s_ in shots.values():
    a, b = seq_t.get(s_['seq'], (1e9, 0)); seq_t[s_['seq']] = (min(a, s_['start']), max(b, s_['start'] + s_['dur']))
S0 = lambda n: seq_t[n][0]
S1 = lambda n: seq_t[n][1]

# ---- 1  hook: soft impact, mysterious piano in A minor, tick-tock, one music-box note
add(music, boom(3.0, 0.35, 55), 0.0)
add(music, pad([45, 52, 60, 64], S1(1) + 0.5, 0.1, 0.3, 1.0), 0)
for i, m in enumerate([69, 72, 76, 74, 72, 71]):
    add(music, piano(m, 2.5, 0.22), 0.3 + i * 0.75)
add(music, musicbox(76, 0.3), st('p2') + 0.05)
add(music, musicbox(79, 0.22), st('p2') + 0.6)
add(music, piano(57, 3, 0.25), st('p4')); add(music, piano(64, 3, 0.18), st('p4') + 0.4)
for i in range(int((S1(1) - 0.2) / 0.5)):
    add(sfx, tick(0.12 if i % 2 else 0.09), 0.2 + i * 0.5)
add(sfx, breath(st('p4') - st('p3'), 0.05, 2.0), st('p3'))
add(sfx, shimmer(0.8, 0.12), st('p4') + 0.4 * shots['p4']['dur'])

# ---- 2  first friend: warm theme on piano + music box
b2 = 0.62
chords(S0(2), [(C, 4), (F, 4), (C, 4), (G, 4)], b2 * 0.95, 'pad', 0.11)
theme(S0(2) + 0.2, b2, 'piano', 0, 0.22)
theme(S0(2) + 0.2 + 12 * b2 * 0.5, b2 * 0.5, 'box', 0, 0.12, upto=6)
add(sfx, kids(shots['p7']['dur'], 0.09), st('p7'))
add(amb, wind(shots['p7']['dur'], 0.08), st('p7'))
add(amb, thunder(0.35), st('p8') + 0.1)
add(amb, rain(shots['p8']['dur'], 0.12), st('p8'))

# ---- 3  first traces: detuned theme, fabric, seam crack, mysterious pad
theme(S0(3) + 0.1, 0.72, 'box', 0, 0.18, detune=0.7)
add(music, pad([45, 52, 60], S1(3) - S0(3) + 0.5, 0.11, 1.0, 1.0), S0(3))
add(music, pad([44, 51, 59], 3.5, 0.06, 1.0, 1.0), st('p11'))
add(sfx, crack(0.18), st('p9') + 0.55 * shots['p9']['dur'])
add(sfx, rustle(1.2, 0.18), st('p9') + 0.3)
add(sfx, rustle(1.0, 0.15), st('p10') + 0.2)
for i in range(3):
    add(sfx, shimmer(0.4, 0.05), st('p11') + (i + 1) / 3 * shots['p11']['dur'] - 0.15)
add(sfx, rustle(1.2, 0.1), st('p12') + 0.4)

# ---- 4  pretending to sleep: night, prominent tick-tock, chime, silence before Nino moves
add(amb, wind(S1(4) - S0(4), 0.06), S0(4))
add(music, pad([45, 52, 57, 62], S1(4) - S0(4), 0.08, 1.5, 0.5), S0(4))
add(music, strings([57, 64], S1(4) - st('p14'), 0.05, 1500, 2.0, 0.8), st('p14'))
for i in range(int((st('p16') + 0.6 - S0(4)) / 0.5)):
    t_ = S0(4) + i * 0.5
    vol = 0.16 if st('p15') <= t_ < st('p16') else 0.1
    add(sfx, tick(vol * (1.0 if i % 2 else 0.8)), t_)
add(sfx, alarm(1.2, 0.18), st('p15') + 0.45 * shots['p15']['dur'])
add(sfx, rustle(0.6, 0.08), st('p16') + 0.25 * shots['p16']['dur'])
add(sfx, plush_steps(0.4, 0.3, 0.2), st('p16') + 0.75 * shots['p16']['dur'])
c0, c1 = int((st('p16') + 0.4) * SR), int((st('p16') + 0.7 * shots['p16']['dur']) * SR)
music[c0:c1] *= np.linspace(1, 0.15, c1 - c0)[:, None]

# ---- 5  Nino comes alive: magical, crystalline, soft steps
b5 = 0.55
chords(S0(5), [(Am, 4), (F, 4), (C, 4), (G, 4)], b5, 'pad', 0.1, 0)
for i in range(int((S1(5) - S0(5)) / (b5 / 2))):
    m = [81, 84, 88, 86, 84, 79, 76, 79][i % 8]
    add(music, bell(mtof(m + 12), 1.0, 0.05 + 0.02 * (i % 3 == 0), 4), S0(5) + i * b5 / 2, 1, 0.4 * np.sin(i))
add(sfx, plush_steps(shots['p17']['dur'], 0.35, 0.18), st('p17'))
add(sfx, rustle(shots['p18']['dur'], 0.14), st('p18'))
add(sfx, plush_steps(shots['p19']['dur'], 0.33, 0.12), st('p19'))
add(sfx, shimmer(1.6, 0.2), st('p20') + 0.3 * shots['p20']['dur'])

# ---- 6  the secret: magic breath, chimes, melancholic piano, emotional silence at the end
add(sfx, riser(2.5, 0.08), st('p21'))
add(sfx, lp(noise(S1(6) - st('p21')), 200) * 0.04 * env(S1(6) - st('p21'), 1, 1), st('p21'))
add(sfx, shimmer(shots['p22']['dur'], 0.22), st('p22'))
add(music, pad([45, 52, 59, 62], st('p23') - st('p21') + 1, 0.11, 1.0, 1.0), st('p21'))
for i, (m, dd) in enumerate([(76, 1), (74, 1), (72, 1), (71, 2), (69, 3)]):
    add(music, piano(m, 3, 0.2), st('p23') + sum(x[1] for x in [(76, 1), (74, 1), (72, 1), (71, 2), (69, 3)][:i]) * 0.55)
add(music, strings([45, 52, 60], st('p24') + 1.5 - st('p23'), 0.07, 1400, 1.0, 1.2), st('p23'))
add(sfx, breath(1.8, 0.05, 1.6), st('p24'))
c0 = int((S1(6) - 1.0) * SR); c1 = int(S1(6) * SR)
music[c0:c1] *= np.linspace(1, 0.1, c1 - c0)[:, None]

# ---- 7  the night too many: rain, thunder, low piano, growing strings, tired breathing
add(amb, rain(S1(7) - S0(7) + 0.5, 0.16), S0(7))
add(amb, wind(S1(7) - S0(7), 0.12), S0(7))
add(amb, thunder(0.4), S0(7) + 0.3); add(amb, thunder(0.25), st('p26') + 1.2); add(amb, thunder(0.28), st('p28') + 0.5)
for i, m in enumerate([33, 33, 36, 35, 33, 31, 33, 33]):
    add(music, piano(m + 12, 2.0, 0.28), S0(7) + i * 1.15)
add(music, strings([45, 52, 57, 60], S1(7) - st('p26'), 0.09, 1600, 3.0, 0.6), st('p26'))
add(music, strings([57, 64, 69], S1(7) - st('p27'), 0.08, 2600, 2.5, 0.4), st('p27'))
add(sfx, breath(shots['p27']['dur'] + 1, 0.07, 1.0), st('p27'))
add(sfx, riser(shots['p28']['dur'], 0.1), st('p28'))
add(sfx, shimmer(shots['p28']['dur'], 0.16), st('p28') + 0.5)

# ---- 8  Nino no longer moves: almost silence, very soft piano, melancholic strings, NO chimes
add(sfx, birds(shots['p29']['dur'], 0.04), st('p29'))
for i, m in enumerate([69, 67, 64, 62, 64]):
    add(music, piano(m, 3.2, 0.14), st('p30') + i * 1.1)
add(music, strings([45, 52, 60], S1(8) - st('p30') + 1, 0.08, 1300, 2.0, 1.4), st('p30'))
add(music, strings([41, 48, 57], S1(8) - st('p32') + 0.8, 0.07, 1300, 1.5, 1.2), st('p32'))
add(sfx, rustle(0.9, 0.08), st('p31') + 0.2)

# ---- 9  the forgotten label: fabric, paper, crystalline note, hopeful theme returns
add(sfx, rustle(1.4, 0.15), st('p33') + 0.2)
add(sfx, rustle(1.0, 0.14), st('p34') + 0.4)
add(sfx, crackle(0.8, 0.5), st('p34') + 1.0)
add(sfx, bell(mtof(96), 2.5, 0.12, 2), st('p35') + 0.25)
chords(st('p35'), [(F, 3), (G, 3), (C, 4)], 0.6, 'pad', 0.1)
theme(st('p35') + 0.3, 0.42, 'box', 0, 0.12, upto=6)

# ---- 10 the workshop: street, steps, light wind, shop bell, discovery music
add(sfx, murmur(S1(10) - S0(10), 0.14), S0(10))
add(sfx, birds(S1(10) - S0(10), 0.05), S0(10))
add(amb, wind(S1(10) - S0(10), 0.06), S0(10))
add(sfx, steps(st('p40') - st('p38') + 1, 0.4, 0.14), st('p38'))
bt = st('p40') + 0.25 * shots['p40']['dur']
add(sfx, bell(2093, 1.6, 0.18, 2.5), bt); add(sfx, bell(2637, 1.4, 0.14, 2.8), bt + 0.09)
add(sfx, creak(0.7, 0.12), bt)
b10 = 0.5
chords(S0(10), [(F, 4), (C, 4), (Dm, 4), (G, 4)], b10, 'strings', 0.08)
for i in range(16):
    add(music, piano([60, 64, 67, 72, 65, 69, 72, 77][i % 8], 1.5, 0.12), S0(10) + i * b10)
add(music, shimmer(2.0, 0.25), st('p40') + 0.4 * shots['p40']['dur'])

# ---- 11 guardians of children: music box melody, sewing machines, clicks, warm strings
theme(S0(11) + 0.1, 0.55, 'box', 0, 0.2)
theme(S0(11) + 0.1 + 12 * 0.55, 0.55, 'box', 5, 0.15, upto=5)
chords(S0(11), [(C, 4), (Am, 4), (F, 4), (G, 4)], 0.55, 'strings', 0.08)
add(sfx, sewing(S1(11) - S0(11), 0.06, 12), S0(11))
add(sfx, crackle(S1(11) - S0(11), 0.35), S0(11))
add(music, piano(64, 3, 0.18), st('p44')); add(music, piano(72, 3, 0.18), st('p44') + 0.5)

# ---- 12 Emma's gift: intimate piano, fabric, scissors, the theme gradually returns
for i, m in enumerate([72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84]):
    add(music, piano(m - 12, 2.5, 0.16), S0(12) + i * 0.7)
add(music, pad([48, 55, 64], S1(12) - S0(12), 0.08, 1.5, 1), S0(12))
add(sfx, shimmer(1.5, 0.14), st('p45') + 0.6)
add(sfx, rustle(1.4, 0.12), st('p47') + 0.2)
theme(st('p46'), 0.32, 'box', 0, 0.12, upto=4)
for i in range(6):
    add(sfx, snip(0.28), st('p48') + 0.1 + i * 0.2)

# ---- 13 little stitches: piano + strings, sewing, memory ambiences, suspension
b13 = 0.6
chords(S0(13), [(C, 4), (G, 4), (Am, 4), (F, 2)], b13, 'strings', 0.09)
theme(S0(13) + 0.2, b13, 'piano', 0, 0.2)
for i in range(int(shots['p49']['dur'] / 0.35)):
    add(sfx, rustle(0.15, 0.08), st('p49') + i * 0.35)
add(sfx, kids(shots['p50a']['dur'], 0.07), st('p50a'))
add(amb, thunder(0.25, 1.0), st('p50b'))
add(sfx, birds(shots['p50c']['dur'], 0.05), st('p50c'))
c0 = int(st('p52') * SR); c1 = int((st('p52') + 0.6) * SR)
music[c0:] *= 1.0
music[c0:c1] *= np.linspace(1, 0.35, c1 - c0)[:, None]
music[c1:int(S1(13) * SR)] *= 0.35
add(music, pad([50, 57, 62, 67], S1(13) - st('p52') + 0.4, 0.07, 0.4, 0.6), st('p52'))

# ---- 14 the heart lights up again: the original melody, chimes, warm swell, relief
b14 = 0.62
add(sfx, shimmer(2.4, 0.2), st('p54') + 0.2)
chords(st('p54'), [(F, 4), (C, 4), (G, 4), (C, 4)], b14, 'strings', 0.1)
chords(st('p55'), [(F, 4), (G, 4), (C, 8)], b14, 'pad', 0.1)
theme(st('p55'), b14, 'box', 0, 0.22)
theme(st('p56') - 0.3, b14 * 0.9, 'piano', 12, 0.16)
add(music, strings([60, 64, 67, 72], S1(14) - st('p56') + 0.8, 0.07, 3000, 1.5, 1.0), st('p56'))
add(sfx, breath(1.5, 0.05, 1.5), st('p56') + 0.5)
add(sfx, rustle(0.9, 0.12), st('p56') + 0.3 * shots['p56']['dur'])

# ---- 15 her turn to protect him: very soft piano, last music-box notes, peaceful breathing, chime
add(music, pad([48, 55, 64], S1(15) - S0(15), 0.08, 1.5, 3.0), S0(15))
add(sfx, lp(noise(shots['p58']['dur']), 300) * 0.02, st('p58'))
for i, m in enumerate([72, 76, 79, 76, 72, 74, 76, 72]):
    add(music, piano(m - 12, 3, 0.13), S0(15) + i * 1.2)
theme(st('p59') + 0.1, 0.62, 'box', 0, 0.16)
add(sfx, breath(TOTAL - st('p59'), 0.045, 3.0), st('p59'))
add(sfx, rustle(0.8, 0.1), st('p58') + 0.5 * shots['p58']['dur'])
add(sfx, bell(mtof(96), 3.5, 0.12, 1.2), TOTAL - 3.2)
add(music, piano(48, 5, 0.16), TOTAL - 4.2); add(music, piano(55, 5, 0.12), TOTAL - 4.1); add(music, piano(64, 5, 0.12), TOTAL - 4.0)

# ---------------------------------------------------------------- reverb, voice, mix
def reverb(x, mix=0.3):
    out = x.copy()
    for d, g in ((0.031, 0.5), (0.047, 0.42), (0.071, 0.36), (0.113, 0.3), (0.173, 0.24), (0.241, 0.18), (0.33, 0.12)):
        k = int(d * SR)
        out[k:, 0] += x[:-k, 1] * g * mix; out[k:, 1] += x[:-k, 0] * g * mix
    return lp(out.T, 7500).T

music = reverb(music)
v, vsr = sf.read('voice.wav')
if v.ndim > 1:
    v = v.mean(1)
if vsr != SR:
    v = signal.resample_poly(v, SR, vsr)
voice = np.pad(v, (0, max(0, N - len(v))))[:N]
voice = voice + 0.15 * lp(voice, 220)
def compress(x, thr=0.25, ratio=2.5):
    e = np.abs(x); e = signal.filtfilt(*signal.butter(1, 30 / (SR / 2)), e)
    g = np.where(e > thr, (thr + (e - thr) / ratio) / np.maximum(e, 1e-9), 1.0)
    return x * g
voice = compress(voice / np.abs(voice).max())
voice = voice / np.abs(voice).max() * 0.85
venv = signal.filtfilt(*signal.butter(1, 4 / (SR / 2)), np.abs(voice))
duck = 1 - 0.5 * np.clip(venv / 0.06, 0, 1)

def rmsnorm(x, target):
    r = np.sqrt((x ** 2).mean()) + 1e-9
    return np.tanh(x / r * target / 0.6) * 0.6
music = rmsnorm(music, 0.1); sfx = rmsnorm(sfx, 0.1)
# Ambience bus: its level is set against the voice, never normalised with the other effects.
# While someone speaks it sits about 18 dB under the voice while it speaks, 15 dB in the gaps; thunder peaks are softened.
vr0 = np.sqrt((voice[np.abs(voice) > 0.01] ** 2).mean())
act = np.abs(amb).max(1) > 1e-4
ar = np.sqrt((amb[act] ** 2).mean()) if act.any() else 1
amb = np.tanh(amb / ar * 2.0) / 2.0 * ar  # soft limiter on thunder cracks
ar = np.sqrt((amb[act] ** 2).mean()) if act.any() else 1
amb_gain = vr0 * 10 ** (-15 / 20) / ar
amb_duck = 10 ** (-8 / 20) + (1 - 10 ** (-8 / 20)) * duck  # extra -8 dB under the voice
vr = np.sqrt((voice[np.abs(voice) > 0.01] ** 2).mean())
mix = np.stack([voice, voice], 1) + music * (vr / 0.1) * 0.40 * duck[:, None] + sfx * (vr / 0.1) * 0.32 * (0.3 + 0.7 * duck[:, None]) + amb * amb_gain * amb_duck[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.1) / np.tanh(1.1) * 0.9
sf.write('music.wav', music.astype(np.float32), SR)
sf.write('sfx.wav', sfx.astype(np.float32), SR); sf.write('amb.wav', (amb * amb_gain).astype(np.float32), SR)
sf.write('voice_48k.wav', voice.astype(np.float32), SR)
sf.write('mix.wav', mix.astype(np.float32), SR)
print('ok', round(TOTAL, 2), 'rms voice', round(float(np.sqrt((voice ** 2).mean())), 3), 'rms mix', round(float(np.sqrt((mix ** 2).mean())), 3))
