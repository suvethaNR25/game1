(function (global) {
  'use strict';

  class LabAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.started = false;
      this.ambientGain = null;
      this.sensorOsc = null;
      this.sensorGain = null;
      this.warmOsc = null;
      this.warmGain = null;
    }

    init() {
      if (this.started) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        const master = this.ctx.createGain();
        master.gain.value = this.muted ? 0 : 0.25;
        master.connect(this.ctx.destination);
        this.masterGain = master;

        // Calm laboratory air-handling / room tone (very soft lowpass filtered pink-like drone)
        const roomOsc = this.ctx.createOscillator();
        roomOsc.type = 'sine';
        roomOsc.frequency.value = 62;
        this.ambientGain = this.ctx.createGain();
        this.ambientGain.gain.value = 0.045;
        roomOsc.connect(this.ambientGain);
        this.ambientGain.connect(master);
        roomOsc.start();

        // Bolometer baseline tone that rises gently in pitch and warmth with filament temp
        this.sensorOsc = this.ctx.createOscillator();
        this.sensorOsc.type = 'triangle';
        this.sensorOsc.frequency.value = 140;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 680;

        this.sensorGain = this.ctx.createGain();
        this.sensorGain.gain.value = 0.0;

        this.sensorOsc.connect(filter);
        filter.connect(this.sensorGain);
        this.sensorGain.connect(master);
        this.sensorOsc.start();

        // Harmonic shimmer when filament enters incandescent lock zone
        this.warmOsc = this.ctx.createOscillator();
        this.warmOsc.type = 'sine';
        this.warmOsc.frequency.value = 440;
        this.warmGain = this.ctx.createGain();
        this.warmGain.gain.value = 0.0;
        this.warmOsc.connect(this.warmGain);
        this.warmGain.connect(master);
        this.warmOsc.start();

        this.started = true;
      } catch (_) {
        // AudioContext unavailable or blocked; fail silently.
      }
    }

    resume() {
      if (!this.started) this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.25, this.ctx.currentTime, 0.04);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    updateSensor(signal, glowNormalized, active) {
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      if (!active) {
        this.sensorGain.gain.setTargetAtTime(0, now, 0.08);
        this.warmGain.gain.setTargetAtTime(0, now, 0.08);
        return;
      }

      const freq = 135 + glowNormalized * 245;
      const vol = 0.012 + signal * 0.065;
      this.sensorOsc.frequency.setTargetAtTime(freq, now, 0.06);
      this.sensorGain.gain.setTargetAtTime(vol, now, 0.06);

      const harmonicVol = glowNormalized > 0.55 ? (glowNormalized - 0.55) * 0.065 : 0;
      this.warmOsc.frequency.setTargetAtTime(freq * 2, now, 0.06);
      this.warmGain.gain.setTargetAtTime(harmonicVol, now, 0.08);
    }

    playPing(hit) {
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hit ? 620 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(hit ? 880 : 210, now + 0.14);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    playLockComplete() {
      if (!this.started || !this.ctx || this.muted) return;
      const notes = [440, 554.37, 659.25, 880];
      const base = this.ctx.currentTime;
      notes.forEach((freq, idx) => {
        const t = base + idx * 0.075;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.1, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    }
  }

  global.BolometerGame = global.BolometerGame || {};
  global.BolometerGame.LabAudio = LabAudio;
})(window);
