'use strict';

const Utils = {
  clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  },

  lerp(a, b, t) {
    return a + (b - a) * t;
  },

  /** Deterministischer Zufallsgenerator, damit die Strecke immer gleich aussieht. */
  seededRandom(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },

  formatTime(ms) {
    if (ms == null || !isFinite(ms)) return '--:--.---';
    const m = Math.floor(ms / 60000);
    const s = Math.floor(ms / 1000) % 60;
    const r = Math.floor(ms % 1000);
    return `${m}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
  },
};
