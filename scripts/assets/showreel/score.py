"""Synthesises the showreel's score from scratch: sine, noise and envelopes only.
Bars start at 2.05 s and last 2.25 s, so every second one lands on a cut.

    python3 scripts/assets/showreel/score.py
"""
import os
import wave
import numpy as np

SR, LEN = 44100, 32.5
N = int(SR * LEN)
rng = np.random.default_rng(4)
L, R = np.zeros(N + SR * 4), np.zeros(N + SR * 4)
SEND = np.zeros(N + SR * 4)
BEAT, ZERO = 0.5625, 2.05
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def put(x, at, pan=0.0, send=0.0):
    i = int(at * SR)
    if i < 0:
        x, i = x[-i:], 0
    x = x[: len(L) - i]
    L[i : i + len(x)] += x * np.sqrt((1 - pan) / 2)
    R[i : i + len(x)] += x * np.sqrt((1 + pan) / 2)
    SEND[i : i + len(x)] += x * send


def t(d):
    return np.arange(int(d * SR)) / SR


def bell(m, d=1.6, amp=0.1):
    x, f = t(d), hz(m)
    return amp * np.exp(-x * 3.4) * np.sin(2 * np.pi * f * x + 1.6 * np.exp(-x * 9) * np.sin(2 * np.pi * f * 2.0 * x)) * np.minimum(1, x * 400)


def pad(m, d, amp=0.03):
    x, f = t(d), hz(m)
    env = np.minimum(1, x / 0.5) * np.minimum(1, (d - x) / 0.7)
    s = sum(np.sin(2 * np.pi * f * k * c * x + p) / k ** 1.7 for k in (1, 2, 3, 4) for c, p in ((0.9975, 0), (1.0026, 2)))
    return amp * env * s


def kick(amp=0.6):
    x = t(0.34)
    return amp * np.sin(2 * np.pi * (48 * x + 5.2 * (1 - np.exp(-x * 34)))) * np.exp(-x * 11)


def noise(d, lo, hi, amp):
    n = int(d * SR)
    s = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    s *= 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6)
    y = np.fft.irfft(s, n)
    return amp * y / (np.abs(y).max() + 1e-9)


def clap():
    x = t(0.2)
    return noise(0.2, 900, 5200, 0.16) * (np.exp(-x * 26) + 0.5 * np.exp(-np.maximum(x - 0.012, 0) * 60) * (x > 0.012))


def hat(amp=0.035, d=0.05):
    return noise(d, 7000, 15000, amp) * np.exp(-t(d) * 70)


def whoosh(d=0.9, amp=0.12):
    x = t(d) / d
    return (noise(d, 300, 1800, amp) * (1 - x) + noise(d, 1500, 9000, amp) * x) * x ** 2.4 * np.minimum(1, (1 - x) * 14)


chords = [[45, 60, 64, 67, 71], [41, 57, 60, 64, 67], [48, 59, 64, 67, 74], [43, 59, 62, 66, 69]]  # Am9 Fmaj9 Cmaj9 Gmaj7
steps = [1, 3, 2, 4, 3, 1, 4, 2]

for i in range(8):
    put(bell(69 + [0, 3, 7, 10, 14, 15, 19, 22][i], 1.8, 0.06), 0.12 + i * 0.2, (-1) ** i * 0.4, 0.5)
for i, at in enumerate((2.05, 8.8, 13.3, 17.8, 22.3, 26.8, 30.35)):
    put(whoosh(), at - 0.86, 0.3 * (-1) ** i, 0.25)

bars = 12
for b in range(bars):
    at = ZERO + b * 4 * BEAT
    c = chords[(b // 2) % 4]
    calm = 13.0 < at < 17.6  # water: no drums, more air
    d = 4 * BEAT + 0.6
    for k, m in enumerate(c[1:]):
        put(pad(m, d, 0.016), at, -0.5 + k * 0.33, 0.35)
    x = t(4 * BEAT)
    f = hz(c[0] - 12)
    put(0.2 * np.sin(2 * np.pi * f * x + 0.4 * np.sin(4 * np.pi * f * x)) * np.minimum(1, x * 60) * np.minimum(1, (4 * BEAT - x) * 20) * (0.55 if calm else 1), at)
    for s in range(8):
        note = c[steps[(s + b) % 8] % len(c)] + (12 if s % 3 else 24)
        put(bell(note, 1.3, 0.05 + 0.02 * (s % 4 == 0)), at + s * BEAT / 2, 0.55 * np.sin(s * 1.7 + b), 0.45)
    if not calm:
        for q in range(4):
            put(kick(0.5 if b > 0 else 0.35), at + q * BEAT)
            if b > 0:
                put(hat(), at + (q + 0.5) * BEAT, 0.25)
                put(hat(0.018), at + (q + 0.75) * BEAT, -0.3)
            if q % 2 and b > 0:
                put(clap(), at + q * BEAT, 0, 0.25)
for k, m in enumerate((45, 57, 64, 67, 71, 76)):
    put(bell(m + 12, 2.6, 0.08), 30.4 + k * 0.045, -0.5 + k * 0.2, 0.6)
    put(pad(m, 2.1, 0.02), 30.4, -0.5 + k * 0.2, 0.4)

# A short plate: exponentially decaying noise, convolved.
n = int(SR * 2.4)
for ch, seed in ((L, 1), (R, 2)):
    ir = np.random.default_rng(seed).standard_normal(n) * np.exp(-np.arange(n) / SR * 3.1)
    ir[: int(0.012 * SR)] = 0
    size = len(SEND) + n
    wet = np.fft.irfft(np.fft.rfft(SEND, size) * np.fft.rfft(ir, size), size)[: len(ch)]
    ch += 0.32 * wet / np.sqrt(n) * 3
mix = np.stack([L[:N], R[:N]], 1)
fade = np.minimum(1, (LEN - np.arange(N) / SR) / 0.9)[:, None]
mix = np.tanh(mix * fade / np.abs(mix).max() * 1.5) * 0.8
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "score.wav")
with wave.open(path, "wb") as w:
    w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print(path, f"peak {np.abs(mix).max():.2f} rms {np.sqrt((mix ** 2).mean()):.3f}")
