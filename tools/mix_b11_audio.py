#!/usr/bin/env python3
"""
tools/mix_b11_audio.py
Builds millisecond-accurate timeline.json + studio-mastered Ghibli sky-adventure stereo audio track for B11:
- 8 Qwen3-TTS 6-role Chinese voice tracks (1.14x lively anime adventure pacing, pitch-preserved via ffmpeg atempo)
- Cheerful Joe Hisaishi / Porco Rosso style 3/4 sky-waltz (warm accordion + felt piano + airy flute melody) with smooth sidechain ducking!
- Soft vintage biplane propeller purr + valley breeze + waterfall roar + water-skim splash + shimmering golden lantern wind-chimes
- Broadcast loudnorm mastered to -14.5 LUFS stereo WAV (48kHz)
"""
import os, json, math, wave, subprocess
import numpy as np

AUDIO_DIR = "/Volumes/AIGO-Work/Project/漫画X/商单工坊/实验场/B11-哈基米红翼飞越山谷/public/assets/audio"
WORK_DIR = "/Users/evan/.gemini/antigravity-cli/brain/69039133-abd8-45e1-becc-4367f0a698a8/scratch/video_build"
os.makedirs(WORK_DIR, exist_ok=True)

SR = 48000
TEMPO = 1.14

def load_voice_paced(mp3_name, tempo=TEMPO):
    src = os.path.join(AUDIO_DIR, mp3_name)
    tmp = os.path.join(WORK_DIR, f"tmp_{mp3_name}.wav")
    subprocess.run([
        "/opt/homebrew/bin/ffmpeg", "-y", "-i", src,
        "-af", f"atempo={tempo}",
        "-ar", str(SR), "-ac", "2", tmp
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with wave.open(tmp, "rb") as wf:
        raw = wf.readframes(wf.getnframes())
        data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        data = data.reshape(-1, wf.getnchannels())
    os.remove(tmp)
    return data

# Fixed 36.0s director tour aligned precisely to the 8 landmark beats!
TOTAL_DUR = 36.5
TOTAL_SAMPLES = int(math.ceil(TOTAL_DUR * SR))

CUES_SPEC = [
    ("tour_01_hakimi_start", 0.55, "tour_01_hakimi_start.mp3"),
    ("tour_02_xiaofan",      4.65, "tour_02_xiaofan.mp3"),
    ("tour_03_hakimi_fall",  8.55, "tour_03_hakimi_fall.mp3"),
    ("tour_04_dafeiyu",     13.10, "tour_04_dafeiyu.mp3"),
    ("tour_05_daju",        17.65, "tour_05_daju.mp3"),
    ("tour_06_grok",        22.35, "tour_06_grok.mp3"),
    ("tour_07_bailong",     26.65, "tour_07_bailong.mp3"),
    ("tour_08_hakimi_finale", 31.15, "tour_08_hakimi_finale.mp3"),
]

voices = {}
cues = {}
cursor_end = 0.0
for key, want_t, fname in CUES_SPEC:
    fpath = os.path.join(AUDIO_DIR, fname)
    if not os.path.exists(fpath):
        raise FileNotFoundError(f"Missing voice MP3: {fpath}")
    buf = load_voice_paced(fname)
    dur = len(buf) / SR
    start_t = max(want_t, cursor_end + 0.18)
    voices[key] = buf
    cues[key] = {"start": round(start_t, 3), "end": round(start_t + dur, 3), "dur": round(dur, 3)}
    cursor_end = start_t + dur

TOTAL_DUR = round(max(36.5, cursor_end + 1.4), 2)
TOTAL_SAMPLES = int(math.ceil(TOTAL_DUR * SR))
print(f"B11 Master Audio Duration: {TOTAL_DUR:.2f}s")
for k, v in cues.items():
    print(f"  {k:24s}: {v['start']:6.2f}s -> {v['end']:6.2f}s ({v['dur']:.2f}s)")

# 1. Warm Joe Hisaishi / Porco Rosso inspired 3/4 Sky-Waltz Bed (Accordion + Felt Piano + Airy Flute)
bgm = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)

# F Major sunlit sky-waltz progression
BARS = [
    (174.61, [261.63, 329.63, 440.00], [523.25, 587.33, 659.25]), # Fmaj7
    (146.83, [220.00, 261.63, 349.23], [587.33, 523.25, 440.00]), # Dm7
    (116.54, [233.08, 293.66, 349.23], [466.16, 523.25, 587.33]), # Bbmaj7
    (130.81, [261.63, 329.63, 392.00], [659.25, 587.33, 523.25]), # C7
    (220.00, [261.63, 329.63, 392.00], [783.99, 698.46, 659.25]), # Am7
    (146.83, [220.00, 261.63, 349.23], [587.33, 523.25, 440.00]), # Dm7
    (196.00, [233.08, 293.66, 349.23], [466.16, 440.00, 392.00]), # Gm7
    (130.81, [261.63, 329.63, 440.00], [523.25, 587.33, 659.25]), # C9
]

def add_note(bus, t_sec, freq, dur, vol, timbre="piano", pan=0.0):
    st = int(t_sec * SR)
    nd = min(TOTAL_SAMPLES, st + int(dur * SR))
    if nd <= st: return
    t = np.arange(nd - st, dtype=np.float32) / SR
    if timbre == "piano":
        env = np.minimum(1.0, t / 0.015) * np.exp(-t * 2.2)
        sig = (np.sin(2*np.pi*freq*t) + 0.28*np.sin(2*np.pi*freq*2.0*t)*np.exp(-t*3.5) + 0.09*np.sin(2*np.pi*freq*3.0*t)*np.exp(-t*5.0)) * env
    elif timbre == "accordion":
        # Warm French/Ghibli musette accordion (slight dual-reed detune + soft swell)
        env = np.minimum(1.0, t / 0.045) * np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.08))
        sig = (
            0.55 * np.sin(2*np.pi*freq*t) +
            0.40 * np.sin(2*np.pi*(freq*1.0035)*t) +
            0.22 * np.sin(2*np.pi*freq*2.0*t) +
            0.08 * np.sin(2*np.pi*freq*3.0*t)
        ) * env
    else: # airy flute
        vib = 1.0 + 0.004 * np.sin(2*np.pi*5.2*t)
        env = np.minimum(1.0, t / 0.05) * np.exp(-t * 1.4)
        sig = (np.sin(2*np.pi*freq*vib*t) + 0.14*np.sin(2*np.pi*freq*2.0*t)) * env
    gL = vol * (0.5 - pan * 0.35 + 0.5) * 0.72
    gR = vol * (0.5 + pan * 0.35 + 0.5) * 0.72
    bus[st:nd, 0] += sig * gL
    bus[st:nd, 1] += sig * gR

beat_dur = 0.365  # Joyful buoyant Ghibli flying waltz!
step = 0
t_cur = 0.08
while t_cur < TOTAL_DUR - 0.3:
    bass, chord, mel = BARS[(step // 3) % len(BARS)]
    beat = step % 3
    if beat == 0:
        add_note(bgm, t_cur, bass, 0.95, 0.14, "piano", -0.25)
        add_note(bgm, t_cur, mel[0], 0.78, 0.11, "flute", 0.15)
        add_note(bgm, t_cur, mel[0] * 0.5, 0.70, 0.06, "accordion", -0.1)
    else:
        for i, cf in enumerate(chord):
            add_note(bgm, t_cur + i*0.012, cf, 0.34, 0.052, "accordion", (i - 1) * 0.4)
        add_note(bgm, t_cur, mel[beat], 0.45, 0.095, "piano", 0.2)
    step += 1
    t_cur += beat_dur

# 2. Natural Valley Breeze + Soft Vintage Propeller Purr + Waterfall & Water-Skim Foley
rng = np.random.default_rng(11)
sfx = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
t_all = np.arange(TOTAL_SAMPLES, dtype=np.float32) / SR

# Smooth pink wind bed
w_noise = rng.standard_normal((TOTAL_SAMPLES, 2)).astype(np.float32)
k_wind = np.exp(-np.linspace(0, 3.0, 28)).astype(np.float32); k_wind /= k_wind.sum()
wind = np.column_stack([np.convolve(w_noise[:,0], k_wind, mode="same"), np.convolve(w_noise[:,1], k_wind, mode="same")])
# Boost wind swell during waterfall dive (7.5-11.5s) & village sprint (17.5-23s)
wind_env = 0.022 + 0.028 * np.exp(-((t_all - 9.2)/2.6)**2) + 0.024 * np.exp(-((t_all - 20.2)/3.0)**2)
sfx += wind * wind_env[:, None]

# Gentle warm vintage biplane purr (low rounded rumble, cozy not buzzy!)
prop_freq = 56.0 + 18.0 * np.exp(-((t_all - 9.2)/3.2)**2) + 14.0 * np.exp(-((t_all - 20.2)/3.2)**2)
prop_phase = np.cumsum(2 * np.pi * prop_freq / SR)
prop_sig = (0.55 * np.sin(prop_phase) + 0.25 * np.sin(prop_phase * 2.0) + 0.08 * np.sin(prop_phase * 3.0)) * 0.036
sfx[:, 0] += prop_sig
sfx[:, 1] += prop_sig

# Golden lantern wind-chime sparkles synced along the tour!
CHIME_TIMES = [2.4, 5.8, 7.9, 9.6, 11.4, 12.6, 14.4, 16.0, 18.5, 20.2, 21.8, 24.5, 28.4, 30.2]
PENTA = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66]
for idx, ct in enumerate(CHIME_TIMES):
    base = PENTA[idx % len(PENTA)]
    for h_i, mult in enumerate([1.0, 1.5]):
        add_note(sfx, ct + h_i * 0.045, base * mult, 0.65, 0.14, "flute", -0.35 + (idx % 3) * 0.35)

# 3. Voice bus + smooth sidechain ducking on BGM
voice_bus = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
duck = np.ones(TOTAL_SAMPLES, dtype=np.float32)
for key, _, _ in CUES_SPEC:
    st = int(cues[key]["start"] * SR)
    buf = voices[key]
    nd = min(TOTAL_SAMPLES, st + len(buf))
    voice_bus[st:nd] += buf[:nd - st] * 0.98
    d0 = max(0, st - int(0.12 * SR))
    d1 = min(TOTAL_SAMPLES, nd + int(0.18 * SR))
    duck[d0:d1] = 0.28

k_duck = np.ones(int(0.16 * SR), dtype=np.float32); k_duck /= k_duck.sum()
duck_s = np.convolve(duck, k_duck, mode="same")
bgm *= duck_s[:, None]

mix = bgm + sfx + voice_bus
fade_n = int(1.5 * SR)
mix[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)[:, None]
peak = float(np.max(np.abs(mix))) + 1e-6
if peak > 0.94:
    mix *= 0.94 / peak

raw_wav = os.path.join(WORK_DIR, "b11_mix_raw.wav")
master_wav = os.path.join(WORK_DIR, "b11_master_audio.wav")
pcm16 = np.clip(mix * 32767.0, -32768, 32767).astype(np.int16)
with wave.open(raw_wav, "wb") as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
    wf.writeframes(pcm16.tobytes())

subprocess.run([
    "/opt/homebrew/bin/ffmpeg", "-y", "-i", raw_wav,
    "-af", "loudnorm=I=-14.5:TP=-1.2:LRA=9",
    "-ar", str(SR), "-ac", "2", master_wav
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
os.remove(raw_wav)

timeline = {"fps": 24, "total_dur": TOTAL_DUR, "cues": cues}
with open(os.path.join(WORK_DIR, "timeline.json"), "w", encoding="utf-8") as f:
    json.dump(timeline, f, ensure_ascii=False, indent=2)
print("MASTER AUDIO & TIMELINE READY ->", master_wav)
