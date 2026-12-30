// Procedural Web Audio API sound & classroom ambience engine.
// Zero external audio files required, instant load, reacts dynamically to physics velocity and events.

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.ambienceGain = null;
    this.crowdGain = null;
    this.compressor = null;
    this.ambienceRunning = false;
    this.crowdBusyUntil = 0;
    this.murmurTimer = null;
    this.settings = { masterVolume: 0.75, sfxVolume: 0.9, ambienceVolume: 0.55 };
    this.lastImpactAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.01;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.crowdGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();

      this.sfxGain.connect(this.compressor);
      this.crowdGain.connect(this.compressor);
      this.ambienceGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applySettings(this.settings);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.ambienceRunning && this.ctx) {
      this.startClassroomAmbience();
    }
  }

  applySettings(settings) {
    this.settings = { ...this.settings, ...settings };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.masterVolume, t, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, t, 0.08);
    if (this.crowdGain) {
      this.crowdGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.52, t, 0.1);
    }
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambienceVolume * 0.16, t, 0.15);
  }

  createNoiseBuffer(duration = 2) {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  createBrownNoiseBuffer(duration = 4) {
    // Smooth integrated noise with natural low-end warmth and zero harsh hiss
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 2.8;
    }
    // Gentle crossfade at loop seam so looping never clicks
    const fadeLen = Math.min(Math.floor(sampleRate * 0.25), Math.floor(len / 4));
    for (let i = 0; i < fadeLen; i++) {
      const w = i / fadeLen;
      data[i] = data[i] * w + data[len - fadeLen + i] * (1 - w);
    }
    return buffer;
  }

  startClassroomAmbience() {
    if (!this.ctx || this.ambienceRunning) return;
    this.ambienceRunning = true;

    // Warm, steady classroom room tone (low-passed brown noise — no hissing or LFO "fissh")
    const roomBuf = this.createBrownNoiseBuffer(5.0);
    const roomSrc = this.ctx.createBufferSource();
    roomSrc.buffer = roomBuf;
    roomSrc.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    lp.Q.value = 0.5;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 65;

    const roomGain = this.ctx.createGain();
    roomGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    roomGain.gain.linearRampToValueAtTime(0.32, this.ctx.currentTime + 1.4);

    roomSrc.connect(hp);
    hp.connect(lp);
    lp.connect(roomGain);
    roomGain.connect(this.ambienceGain);
    roomSrc.start();

    // Subtle organic student whispers/murmur swells spaced randomly every few seconds
    const scheduleMurmur = () => {
      if (!this.ambienceRunning || !this.ctx) return;
      const delayMs = 2800 + Math.random() * 4200;
      this.murmurTimer = setTimeout(() => {
        if (this.ctx && this.ctx.state === 'running') {
          this.playSubtleStudentMurmur();
        }
        scheduleMurmur();
      }, delayMs);
    };
    scheduleMurmur();
  }

  playSubtleStudentMurmur() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 0.55 + Math.random() * 0.55;
    const baseFreq = 165 + Math.random() * 85;

    // Soft vowel-like hum (fundamental + gentle 2nd harmonic) simulating distant quiet chatter
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc1.frequency.linearRampToValueAtTime(baseFreq * (0.94 + Math.random() * 0.14), now + dur);
    osc2.frequency.setValueAtTime(baseFreq * 1.5, now);
    osc2.frequency.linearRampToValueAtTime(baseFreq * 1.42, now + dur);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 460;
    lp.Q.value = 0.9;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(g);
    g.connect(this.ambienceGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.04);
    osc2.stop(now + dur + 0.04);
  }

  playFlick(power = 0.7) {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160 + power * 120, now);
    osc.frequency.exponentialRampToValueAtTime(520 + power * 280, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 + power * 0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);

    // Subtle fingernail snap
    const buf = this.createNoiseBuffer(0.06);
    const snap = this.ctx.createBufferSource();
    snap.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.22 * (0.5 + power * 0.5), now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    snap.connect(hp);
    hp.connect(sg);
    sg.connect(this.sfxGain);
    snap.start(now);
  }

  playPenWoodHit(strength = 0.5) {
    if (!this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastImpactAt < 38) return;
    this.lastImpactAt = nowMs;

    const s = Math.max(0.08, Math.min(1, strength));
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 185 + Math.random() * 65;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);

    g.gain.setValueAtTime(0.22 * s, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playPenClash(strength = 0.7) {
    if (!this.ctx) return;
    const s = Math.max(0.15, Math.min(1, strength));
    const now = this.ctx.currentTime;

    // Crisp dual-harmonic plastic/metal clack
    [820, 1490].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 140, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.48, now + 0.07);
      g.gain.setValueAtTime((idx === 0 ? 0.34 : 0.18) * s, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.09);
    });
  }

  playKnockoutFall() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.36);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 480;
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  playCrowdOoh() {
    if (!this.ctx || !this.crowdGain) return;
    const nowMs = performance.now();
    if (nowMs < this.crowdBusyUntil) return;
    this.crowdBusyUntil = nowMs + 650;

    const now = this.ctx.currentTime;
    // Warm multi-voice tonal "ooh!" swell (no harsh hissing noise)
    const voices = [
      { f0: 245, fPeak: 315, fEnd: 225, delay: 0.0, vol: 0.14 },
      { f0: 310, fPeak: 390, fEnd: 290, delay: 0.03, vol: 0.11 },
      { f0: 385, fPeak: 465, fEnd: 350, delay: 0.05, vol: 0.08 },
    ];

    voices.forEach((v) => {
      const start = now + v.delay;
      const dur = 0.48;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(v.f0, start);
      osc.frequency.exponentialRampToValueAtTime(v.fPeak, start + 0.14);
      osc.frequency.exponentialRampToValueAtTime(v.fEnd, start + dur);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, start);
      lp.frequency.exponentialRampToValueAtTime(920, start + 0.15);
      lp.frequency.exponentialRampToValueAtTime(480, start + dur);
      lp.Q.value = 1.1;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(v.vol, start + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.crowdGain);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    });
  }

  playSoftPalmClap(startTime, gainScale = 0.12) {
    if (!this.ctx || !this.crowdGain) return;
    // Soft palm clap: quick woody mid-body thump + gently filtered warm noise puff (no static hiss)
    const bodyOsc = this.ctx.createOscillator();
    bodyOsc.type = 'sine';
    const base = 180 + Math.random() * 90;
    bodyOsc.frequency.setValueAtTime(base, startTime);
    bodyOsc.frequency.exponentialRampToValueAtTime(base * 0.55, startTime + 0.045);

    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.0001, startTime);
    bg.gain.linearRampToValueAtTime(gainScale * 0.7, startTime + 0.005);
    bg.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.055);
    bodyOsc.connect(bg);
    bg.connect(this.crowdGain);
    bodyOsc.start(startTime);
    bodyOsc.stop(startTime + 0.065);

    const buf = this.createBrownNoiseBuffer(0.08);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 820 + Math.random() * 340;
    bp.Q.value = 1.6;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, startTime);
    ng.gain.linearRampToValueAtTime(gainScale * 0.9, startTime + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.065);

    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.crowdGain);
    src.start(startTime);
  }

  playCrowdCheer(duration = 1.35) {
    if (!this.ctx || !this.crowdGain) return;
    const nowMs = performance.now();
    if (nowMs < this.crowdBusyUntil) return;
    this.crowdBusyUntil = nowMs + Math.max(900, duration * 1000 * 0.85);

    const now = this.ctx.currentTime;
    const dur = Math.min(2.0, Math.max(0.85, duration));

    // Warm small-group vocal cheer chord ("woo! / yeah!") — zero harsh white-noise roar
    const cheerVoices = [
      { f0: 293.66, f1: 392.0, delay: 0.0, vol: 0.11 },
      { f0: 369.99, f1: 493.88, delay: 0.06, vol: 0.09 },
      { f0: 440.0, f1: 587.33, delay: 0.11, vol: 0.075 },
    ];
    cheerVoices.forEach((v) => {
      const st = now + v.delay;
      const vDur = dur * 0.62;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(v.f0, st);
      osc.frequency.exponentialRampToValueAtTime(v.f1, st + vDur * 0.28);
      osc.frequency.exponentialRampToValueAtTime(v.f0 * 1.12, st + vDur);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(750, st);
      lp.frequency.exponentialRampToValueAtTime(1150, st + vDur * 0.25);
      lp.frequency.exponentialRampToValueAtTime(520, st + vDur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(v.vol, st + 0.09);
      g.gain.setValueAtTime(v.vol * 0.72, st + vDur * 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, st + vDur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.crowdGain);
      osc.start(st);
      osc.stop(st + vDur + 0.05);
    });

    // Natural staggered clapping from a handful of students sitting around the desk
    const clapCount = Math.min(12, Math.max(5, Math.floor(dur * 5.5)));
    for (let i = 0; i < clapCount; i++) {
      const ct = now + 0.08 + (i / clapCount) * (dur * 0.72) + Math.random() * 0.09;
      const env = Math.sin(((i + 0.5) / clapCount) * Math.PI);
      this.playSoftPalmClap(ct, 0.075 + env * 0.085);
    }
  }

  playVictoryFanfare() {
    this.unlock();
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      g.gain.setValueAtTime(0.001, now + i * 0.11);
      g.gain.linearRampToValueAtTime(0.24, now + i * 0.11 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.48);
    });
    this.playCrowdCheer(2.1);
  }

  playDefeatSting() {
    this.unlock();
    if (!this.ctx) return;
    const notes = [392.0, 349.23, 311.13, 261.63];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 600;
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      g.gain.setValueAtTime(0.001, now + i * 0.14);
      g.gain.linearRampToValueAtTime(0.14, now + i * 0.14 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.38);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.42);
    });
  }

  playUiClick() {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playCoinChime() {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.18, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.3);
    });
  }
}
