// Процедурный WebAudio-синтезатор для тактильных звуков ByteOS (0 внешних файлов)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    try {
      const saved = localStorage.getItem('byteos_sound');
      if (saved === 'off') this.enabled = false;
    } catch {}
  }

  _ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem('byteos_sound', this.enabled ? 'on' : 'off');
    } catch {}
    if (this.enabled) this.click();
    return this.enabled;
  }

  _tone(freq, duration = 0.06, type = 'sine', volume = 0.05, delay = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this._tone(520, 0.035, 'triangle', 0.035);
  }

  bitFlip(isOne) {
    this._tone(isOne ? 680 : 340, 0.045, 'sine', 0.04);
  }

  openWindow() {
    this._tone(420, 0.06, 'sine', 0.035, 0);
    this._tone(560, 0.07, 'sine', 0.035, 0.04);
  }

  packetSend() {
    this._tone(480, 0.05, 'triangle', 0.03, 0);
    this._tone(740, 0.06, 'sine', 0.03, 0.045);
  }

  success() {
    this._tone(523.25, 0.09, 'sine', 0.045, 0);
    this._tone(659.25, 0.09, 'sine', 0.045, 0.07);
    this._tone(783.99, 0.14, 'sine', 0.05, 0.14);
  }

  error() {
    this._tone(210, 0.11, 'sawtooth', 0.035, 0);
    this._tone(165, 0.14, 'sawtooth', 0.035, 0.09);
  }

  missionComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this._tone(n, 0.14, 'triangle', 0.055, i * 0.08));
  }
}

export const sound = new SoundEngine();
