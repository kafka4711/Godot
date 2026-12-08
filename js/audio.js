'use strict';

/** Einfacher synthetischer Motorsound über die Web Audio API. */
class EngineSound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Muss nach einer Nutzeraktion aufgerufen werden (Autoplay-Regeln der Browser). */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    this.gain = this.ctx.createGain();
    this.gain.gain.value = 0;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 700;

    this.osc1 = this.ctx.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc2 = this.ctx.createOscillator();
    this.osc2.type = 'square';

    this.osc1.connect(this.filter);
    this.osc2.connect(this.filter);
    this.filter.connect(this.gain);
    this.gain.connect(this.ctx.destination);
    this.osc1.start();
    this.osc2.start();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
  }

  /** speedRatio: 0..1, throttle: 0/1 */
  update(speedRatio, throttle, active) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Einfache "Gangschaltung": Drehzahl steigt pro Gang und fällt beim Schalten
    const gears = 5;
    const g = Math.min(gears - 1, Math.floor(speedRatio * gears));
    const inGear = speedRatio * gears - g;
    const rpm = 0.25 + inGear * 0.6 + g * 0.03;
    const freq = 45 + rpm * 110;
    this.osc1.frequency.setTargetAtTime(freq, t, 0.05);
    this.osc2.frequency.setTargetAtTime(freq * 0.5, t, 0.05);
    const vol = this.muted || !active ? 0 : 0.035 + throttle * 0.03;
    this.gain.gain.setTargetAtTime(vol, t, 0.08);
  }
}
