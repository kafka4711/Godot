'use strict';

/** Synthetischer Motorsound mit Turbopfeifen über die Web Audio API; Zylinderzahl und Turbo kommen aus den Fahrzeugdaten. */
class EngineSound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Muss in einer Nutzeraktion aufgerufen werden (Autoplay-Regeln der Browser). */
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
    this.filter.frequency.value = 900;

    this.osc1 = this.ctx.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc2 = this.ctx.createOscillator();
    this.osc2.type = 'square';
    this.osc1.connect(this.filter);
    this.osc2.connect(this.filter);
    this.filter.connect(this.gain);
    this.gain.connect(this.ctx.destination);

    // Turbolader: leises, hohes Pfeifen abhängig vom Ladedruck
    this.turbo = this.ctx.createOscillator();
    this.turbo.type = 'sine';
    this.turboGain = this.ctx.createGain();
    this.turboGain.gain.value = 0;
    this.turbo.connect(this.turboGain);
    this.turboGain.connect(this.ctx.destination);

    this.osc1.start();
    this.osc2.start();
    this.turbo.start();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
  }

  /**
   * car: Zustand der Fahrphysik (Drehzahl, Gas, Ladedruck, Fahrzeugdaten) oder
   * null; active: Ton überhaupt ausgeben.
   */
  update(car, active) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const spec = car ? car.spec : null;
    const rpm = car ? car.rpm : 0;
    const rpmRatio = spec ? rpm / spec.maxRpm : 0;
    const throttle = car ? car.throttle : 0;
    const boost = spec && spec.turbo ? car.boost : 0;
    // Zündfrequenz eines Viertakters: Drehzahl/60 · Zylinder/2 – eine Oktave tiefer klingt voller
    const cylinders = spec ? spec.cylinders : 4;
    const freq = Math.max(20, (rpm / 60) * (cylinders / 2) * 0.5);
    this.osc1.frequency.setTargetAtTime(freq, t, 0.03);
    this.osc2.frequency.setTargetAtTime(freq * 0.5, t, 0.03);
    this.filter.frequency.setTargetAtTime(500 + rpmRatio * 1400 + throttle * 300, t, 0.05);

    const on = !this.muted && active;
    this.gain.gain.setTargetAtTime(on ? 0.03 + throttle * 0.03 : 0, t, 0.06);
    this.turbo.frequency.setTargetAtTime(1800 + boost * 2600 * Math.max(rpmRatio, 0.3), t, 0.08);
    this.turboGain.gain.setTargetAtTime(on ? boost * 0.006 : 0, t, 0.1);
  }
}
