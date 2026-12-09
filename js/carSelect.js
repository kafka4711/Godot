'use strict';

const CAR_STORAGE_KEY = 'rallye.car';

/**
 * Fahrzeugauswahl in der Garage: ← / → (oder Klick auf die Pfeile) wechselt
 * das Auto, die Wahl wird im Browser gespeichert. Zeigt Name, Daten und die
 * Rekorde des gewählten Autos.
 */
class CarSelection {
  constructor(element) {
    this.el = element;
    this.ids = Object.keys(CARS);
    let saved = null;
    try {
      saved = localStorage.getItem(CAR_STORAGE_KEY);
    } catch {
      // ohne Speicher (z. B. privater Modus) bleibt es beim Standardauto
    }
    const index = this.ids.indexOf(saved);
    this.index = index >= 0 ? index : Math.max(0, this.ids.indexOf(DEFAULT_CAR));
  }

  get spec() {
    return CARS[this.ids[this.index]];
  }

  /** Nächstes (dir = 1) oder vorheriges (dir = −1) Auto wählen. */
  step(dir) {
    const n = this.ids.length;
    this.index = (this.index + dir + n) % n;
    try {
      localStorage.setItem(CAR_STORAGE_KEY, this.ids[this.index]);
    } catch {
      // Speichern nicht möglich – Auswahl gilt nur bis zum Neuladen
    }
    return this.spec;
  }

  /** Auswahl anzeigen (visible) mit den Rekorden des Autos. */
  render(visible, records) {
    this.el.classList.toggle('hidden', !visible);
    if (!visible) return;
    const spec = this.spec;
    const multi = this.ids.length > 1;
    const best = records && records.bestRace != null
      ? `Rekord: ${Utils.formatTime(records.bestRace)} · Runde ${Utils.formatTime(records.bestLap)}`
      : 'Noch kein Rekord';
    this.el.innerHTML = `
      <div class="car-name">${multi ? '<span class="arrow" data-dir="-1">◀</span>' : ''}${spec.name}${multi ? '<span class="arrow" data-dir="1">▶</span>' : ''}</div>
      <div class="car-desc">${spec.description}</div>
      <div class="car-record">${best}</div>
      ${multi ? '<div class="car-hint"><kbd>←</kbd> <kbd>→</kbd> Auto wählen</div>' : ''}`;
  }
}
