// Lightweight Web Audio API synthesizer for lab sound effects (no external audio assets required)

class LabAudio {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
  }

  playTone(freq = 520, dur = 0.08, type = 'sine', gainVal = 0.06) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  click() {
    this.playTone(620, 0.05, 'triangle', 0.05);
  }

  grab() {
    this.playTone(340, 0.07, 'sine', 0.06);
  }

  release() {
    this.playTone(250, 0.07, 'sine', 0.05);
  }

  reaction(exothermic = true) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.playTone(exothermic ? 440 : 330, 0.14, 'triangle', 0.07);
    setTimeout(() => this.playTone(exothermic ? 660 : 280, 0.18, 'sine', 0.06), 90);
  }

  antiGravity(on) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(on ? 220 : 480, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(on ? 520 : 180, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.27);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.28);
  }

  blast(intensity = 1.0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(Math.min(0.18, 0.08 * intensity), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  }
}

export const labAudio = new LabAudio();
