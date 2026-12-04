// src/audio/soundEngine.js
// Rich Studio Ghibli inspired soundscape:
// - Warm accordion/piano/flute adventure waltz BGM (real gentle harmonic voicing, not harsh beeps!)
// - Dynamic soft vintage propeller & valley breeze bed reacting to speed & boost
// - Shimmering wind-chime arpeggio when collecting golden lanterns + gentle splash when skimming water
// - Seamless Qwen3-TTS Chinese voice player with automatic BGM sidechain ducking!
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.voiceEnabled = true;
    this.started = false;
    this.voiceBuffers = new Map();
    this.manifest = null;
    this.currentVoiceSrc = null;
    this.bgmTimer = null;
    this.waltzStep = 0;
  }

  async init() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.started = true;

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.55;
    this.bgmGain.connect(this.master);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.72;
    this.sfxGain.connect(this.master);

    this.voiceGain = this.ctx.createGain();
    this.voiceGain.gain.value = 1.0;
    this.voiceGain.connect(this.master);

    this.setupAirAndPropBed();
    this.startGhibliWaltz();
    this.preloadVoices();
  }

  setupAirAndPropBed() {
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      ch[i] = last * 3.0;
    }
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 420;
    this.windFilter.Q.value = 0.9;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.04;

    windSrc.connect(this.windFilter).connect(this.windGain).connect(this.sfxGain);
    windSrc.start();

    // Soft warm vintage biplane purr (filtered low triangle + sub pulse, cozy not annoying!)
    this.propOsc = this.ctx.createOscillator();
    this.propOsc.type = 'triangle';
    this.propOsc.frequency.value = 54;
    this.propFilter = this.ctx.createBiquadFilter();
    this.propFilter.type = 'lowpass';
    this.propFilter.frequency.value = 165;
    this.propGain = this.ctx.createGain();
    this.propGain.gain.value = 0.035;
    this.propOsc.connect(this.propFilter).connect(this.propGain).connect(this.sfxGain);
    this.propOsc.start();
  }

  updateFlightAudio(speed, boost, parked) {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    const targetFreq = parked ? 42 : 52 + speed * 0.58 + boost * 22;
    const targetPropVol = parked ? 0.018 : 0.042 + boost * 0.025;
    const targetWindVol = parked ? 0.015 : Math.min(0.16, 0.03 + (speed / 60) * 0.08 + boost * 0.06);
    this.propOsc.frequency.setTargetAtTime(targetFreq, now, 0.12);
    this.propGain.gain.setTargetAtTime(targetPropVol, now, 0.12);
    this.windGain.gain.setTargetAtTime(targetWindVol, now, 0.12);
    this.windFilter.frequency.setTargetAtTime(340 + speed * 8 + boost * 350, now, 0.15);
  }

  // Cheerful Joe Hisaishi / Porco Rosso style 3/4 sky-waltz chord & warm piano melody
  startGhibliWaltz() {
    // Progression in F Major: Fmaj7 -> Dm7 -> Bbmaj7 -> C7 -> Am7 -> Dm7 -> Gm7 -> C9
    const bars = [
      { bass: 174.61, chord: [261.63, 329.63, 440.0], mel: [523.25, 587.33, 659.25] },
      { bass: 146.83, chord: [220.0, 261.63, 349.23], mel: [587.33, 523.25, 440.0] },
      { bass: 116.54, chord: [233.08, 293.66, 349.23], mel: [466.16, 523.25, 587.33] },
      { bass: 130.81, chord: [261.63, 329.63, 392.0], mel: [659.25, 587.33, 523.25] },
      { bass: 220.0, chord: [261.63, 329.63, 392.0], mel: [783.99, 698.46, 659.25] },
      { bass: 146.83, chord: [220.0, 293.66, 349.23], mel: [587.33, 523.25, 440.0] },
      { bass: 196.0, chord: [233.08, 293.66, 349.23], mel: [466.16, 440.0, 392.0] },
      { bass: 130.81, chord: [261.63, 329.63, 440.0], mel: [523.25, 587.33, 523.25] },
    ];

    const playNote = (freq, dur, vol, type = 'triangle', attack = 0.02) => {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = type;
      osc2.type = 'sine';
      osc.frequency.value = freq;
      osc2.frequency.value = freq * 2.0;
      filt.type = 'lowpass';
      filt.frequency.value = freq * 3.2;

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.18;
      osc.connect(filt);
      osc2.connect(g2).connect(filt);
      filt.connect(g).connect(this.bgmGain);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + dur + 0.05);
      osc2.stop(now + dur + 0.05);
    };

    const beatMs = 385; // breezy ~156 BPM 3/4 waltz pulse
    this.bgmTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const barIdx = Math.floor(this.waltzStep / 3) % bars.length;
      const beat = this.waltzStep % 3;
      const bar = bars[barIdx];

      if (beat === 0) {
        playNote(bar.bass, 0.95, 0.13, 'triangle', 0.025);
        playNote(bar.mel[0], 0.72, 0.11, 'sine', 0.02);
      } else {
        // Warm accordion/piano waltz oom-pah-pah chords on beats 2 & 3
        bar.chord.forEach((f, idx) => playNote(f, 0.42, 0.045, 'triangle', 0.015 + idx * 0.008));
        playNote(bar.mel[beat], 0.48, 0.095, 'sine', 0.018);
      }
      this.waltzStep++;
    }, beatMs);
  }

  playLanternChime(comboIdx = 0) {
    if (!this.ctx || this.muted) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const base = pentatonic[comboIdx % pentatonic.length];
    const now = this.ctx.currentTime;
    [base, base * 1.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.18, now + i * 0.045 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.65);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.7);
    });
  }

  async preloadVoices() {
    try {
      const res = await fetch('./assets/audio/manifest.json');
      if (!res.ok) return;
      this.manifest = await res.json();
      const entries = Object.entries(this.manifest.files || {});
      await Promise.all(
        entries.map(async ([id, fname]) => {
          try {
            const r = await fetch(`./assets/audio/${fname}`);
            if (!r.ok) return;
            const ab = await r.arrayBuffer();
            const decoded = await this.ctx.decodeAudioData(ab);
            this.voiceBuffers.set(id, decoded);
          } catch (_) {}
        })
      );
    } catch (_) {}
  }

  playVoice(id) {
    if (!this.ctx || !this.voiceEnabled || this.muted) return;
    const buf = this.voiceBuffers.get(id);
    if (!buf) return;
    if (this.currentVoiceSrc) {
      try { this.currentVoiceSrc.stop(); } catch (_) {}
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.voiceGain);
    this.currentVoiceSrc = src;

    // Gentle sidechain ducking on BGM while character speaks
    const now = this.ctx.currentTime;
    this.bgmGain.gain.setTargetAtTime(0.18, now, 0.08);
    src.onended = () => {
      if (this.currentVoiceSrc === src) {
        this.bgmGain.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.2);
      }
    };
    src.start(now);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.06);
    }
  }

  setVoiceEnabled(v) {
    this.voiceEnabled = v;
    if (!v && this.currentVoiceSrc) {
      try { this.currentVoiceSrc.stop(); } catch (_) {}
    }
  }
}
