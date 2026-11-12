"""Генерирует библиотеку звуков синтезом (собственный контент, CC0).
Запуск: python3 tools/gen_sounds.py client/public/sounds  (нужен ffmpeg)"""
import math, random, struct, subprocess, sys, wave, os, tempfile

SR = 22050
out_dir = sys.argv[1]
random.seed(7)

def env(i, n, a=0.01, r=0.2):
    t = i / SR; d = n / SR
    if t < a: return t / a
    return max(0.0, 1 - (t - a) / max(1e-6, d - a)) ** (1 / max(r, 1e-3) / 5)

def tone(freqs, dur, shape='sine', decay=3.0, vib=0.0, sweep=None):
    n = int(SR * dur); out = []; ph = 0.0
    for i in range(n):
        t = i / SR
        f = freqs[0] if sweep is None else sweep(t / dur)
        f *= 1 + vib * math.sin(2 * math.pi * 6 * t)
        ph += 2 * math.pi * f / SR
        if shape == 'sine': v = math.sin(ph) + sum(0.4 / (k + 1) * math.sin(ph * fr / freqs[0]) for k, fr in enumerate(freqs[1:]))
        elif shape == 'square': v = 0.5 if math.sin(ph) > 0 else -0.5
        elif shape == 'tri': v = 2 / math.pi * math.asin(math.sin(ph))
        else: v = 0
        a = min(1, t / 0.005) * math.exp(-decay * t)
        out.append(v * a)
    return out

def noise(dur, decay=20, lp=0.5):
    n = int(SR * dur); out = []; y = 0
    for i in range(n):
        y = lp * y + (1 - lp) * random.uniform(-1, 1)
        out.append(y * math.exp(-decay * i / SR))
    return out

def mix(*parts):
    n = max(len(p) for p, _ in parts); o = [0.0] * n
    for p, off in parts:
        s = int(off * SR)
        for i, v in enumerate(p):
            if s + i < n: o[s + i] += v
            else: o.append(v)
    return o

def cat(*parts):
    o = []
    for p in parts: o += p
    return o

def silence(d): return [0.0] * int(SR * d)

def write(name, data):
    peak = max(1e-6, max(abs(v) for v in data))
    tmp = tempfile.mktemp(suffix='.wav')
    with wave.open(tmp, 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(v / peak * 0.85 * 32767)) for v in data))
    dst = os.path.join(out_dir, name + '.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-ac', '1', '-b:a', '64k', dst], check=True)
    os.remove(tmp)
    print(name, os.path.getsize(dst))

clap = mix((noise(0.15, 30, 0.2), 0), (noise(0.15, 35, 0.2), 0.012), (noise(0.2, 25, 0.3), 0.025))
write('clap', clap)
write('pop', tone([400], 0.12, 'sine', 25, sweep=lambda p: 300 + 900 * p))
write('bell', mix((tone([880, 2200, 3500], 1.4, 'sine', 3), 0), (tone([1320], 1.0, 'sine', 4), 0)))
write('jump', tone([200], 0.35, 'square', 6, sweep=lambda p: 180 + 700 * p))
write('boing', tone([150], 0.7, 'sine', 4, vib=0.25, sweep=lambda p: 120 + 200 * (1 - p)))
write('drum', mix((tone([80], 0.4, 'sine', 9, sweep=lambda p: 130 - 70 * p), 0), (noise(0.08, 40), 0)))
write('whistle', tone([1200], 0.8, 'sine', 1.5, vib=0.02, sweep=lambda p: 900 + 900 * math.sin(p * math.pi)))
write('laser', tone([1500], 0.35, 'square', 5, sweep=lambda p: 1800 - 1500 * p))
write('splash', noise(0.7, 5, 0.6))
write('meow', tone([600], 0.6, 'sine', 2, vib=0.03, sweep=lambda p: 500 + 400 * math.sin(p * math.pi) - 150 * p))
woof = tone([300], 0.18, 'square', 12, sweep=lambda p: 380 - 200 * p)
write('woof', cat(woof, silence(0.1), woof))
write('moo', tone([140, 280, 420], 1.1, 'sine', 1.2, vib=0.02, sweep=lambda p: 120 + 40 * math.sin(p * math.pi)))
chirp = tone([3000], 0.08, 'sine', 15, sweep=lambda p: 2500 + 1500 * p)
write('chirp', cat(chirp, silence(0.05), chirp, silence(0.05), chirp))
write('horse', tone([700], 0.9, 'sine', 2, vib=0.12, sweep=lambda p: 900 - 500 * p))
for name, f in [('note_do', 261.63), ('note_re', 293.66), ('note_mi', 329.63), ('note_fa', 349.23), ('note_sol', 392.0), ('note_la', 440.0)]:
    write(name, tone([f, f * 2, f * 3], 0.9, 'sine', 3))
write('komuz', mix(*[(tone([f, f * 2], 0.5, 'tri', 6), i * 0.13) for i, f in enumerate([392, 440, 392, 330, 392])]))
write('win', mix(*[(tone([f, f * 2], 0.35, 'tri', 5), i * 0.1) for i, f in enumerate([523, 659, 784, 1047])]))
