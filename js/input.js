'use strict';

const GAME_KEYS = [
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
];

class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();

    window.addEventListener('keydown', (e) => {
      if (GAME_KEYS.includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  isDown(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  /** true nur im ersten Frame eines Tastendrucks */
  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  endFrame() {
    this.pressed.clear();
  }

  get throttle() {
    return this.isDown('ArrowUp', 'KeyW') ? 1 : 0;
  }

  get brake() {
    return this.isDown('ArrowDown', 'KeyS') ? 1 : 0;
  }

  get steer() {
    let s = 0;
    if (this.isDown('ArrowLeft', 'KeyA')) s -= 1;
    if (this.isDown('ArrowRight', 'KeyD')) s += 1;
    return s;
  }

  get handbrake() {
    return this.isDown('Space');
  }

  /** Nach hinten schauen, solange V gehalten wird */
  get lookBack() {
    return this.isDown('KeyV');
  }
}

/** Eingabe ohne Tasten – für Countdown und Ziel. */
const NO_INPUT = { throttle: 0, brake: 0, steer: 0, handbrake: false };
