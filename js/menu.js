'use strict';

/** Menüpunkte je Seite: [Aktion, Beschriftung]. Die Aktionen führt Game.menuAction aus. */
const MENU_ITEMS = {
  main: [['drive', 'Fahren'], ['garage', 'Garage'], ['settings', 'Einstellungen']],
  pause: [['resume', 'Weiterfahren'], ['restart', 'Neustart'], ['settings', 'Einstellungen'], ['main', 'Hauptmenü']],
  finished: [['restart', 'Neues Rennen'], ['main', 'Hauptmenü']],
};

const MENU_HINT = '<kbd>↑</kbd> <kbd>↓</kbd> wählen · <kbd>Enter</kbd> bestätigen';

/**
 * Kamera in der Garage: Kreisbahn um das Auto, mit gedrückter Maustaste drehbar.
 * Abstände in Welt-Einheiten (mal spec.cameraScale), Winkel im Bogenmaß.
 */
const GARAGE_VIEW = {
  dist: 92,           // Abstand der Kamera zum Blickpunkt
  lookHeight: 9,      // Blickpunkt über dem Boden
  fov: 45,
  shiftUp: 0.13,      // Bild nach oben schieben (Anteil der Höhe), damit der Infokasten unten nichts verdeckt
  startYaw: 0.7,      // Startblick schräg von vorne rechts (relativ zur Fahrtrichtung)
  pitch: 0.28,        // Startneigung (von oben)
  minPitch: 0.03,
  maxPitch: 1.25,
  dragSpeed: 0.007,   // Drehung pro Pixel Mausweg
  autoSpin: 0.15,     // langsames Weiterdrehen ohne Maus (rad/s)
  idleDelay: 3,       // Sekunden nach dem Loslassen, bis es weiterdreht
  minClearance: 3,    // Mindesthöhe der Kamera über dem Gelände
};

/**
 * Senkrechte Liste von Menüpunkten: ↑ ↓ (bzw. W S) wählt, Enter bestätigt,
 * mit der Maus genügen Zeigen und Klicken. onSelect(aktion) führt den Punkt aus.
 */
class MenuList {
  constructor(element, onSelect) {
    this.el = element;
    this.onSelect = onSelect;
    this.items = [];
    this.index = 0;
    const indexOf = (e) => {
      const btn = e.target.closest('[data-index]');
      return btn ? Number(btn.dataset.index) : -1;
    };
    // Kein Fokus auf den Knöpfen: Enter und Leertaste sollen nicht zusätzlich einen Klick auslösen
    element.addEventListener('mousedown', (e) => e.preventDefault());
    element.addEventListener('pointermove', (e) => {
      const i = indexOf(e);
      if (i >= 0 && i !== this.index) this.select(i);
    });
    element.addEventListener('click', (e) => {
      const i = indexOf(e);
      if (i >= 0) this.onSelect(this.items[i][0]);
    });
  }

  /** Punkte anzeigen (null = Liste ausblenden); selected: Aktion, die anfangs markiert ist. */
  show(items, selected) {
    this.items = items || [];
    this.el.classList.toggle('hidden', !items);
    this.el.innerHTML = this.items.map(([, label], i) =>
      `<button type="button" class="menu-item" tabindex="-1" data-index="${i}">${label}</button>`
    ).join('');
    this.select(Math.max(0, this.items.findIndex(([action]) => action === selected)));
  }

  select(index) {
    this.index = index;
    [...this.el.children].forEach((btn, i) => btn.classList.toggle('active', i === index));
  }

  /** Tasten auswerten (einmal pro Frame); true, wenn ein Punkt ausgeführt wurde. */
  update(input) {
    const n = this.items.length;
    if (!n) return false;
    if (input.wasPressed('ArrowUp', 'KeyW')) this.select((this.index + n - 1) % n);
    if (input.wasPressed('ArrowDown', 'KeyS')) this.select((this.index + 1) % n);
    if (input.wasPressed('Enter', 'NumpadEnter')) {
      this.onSelect(this.items[this.index][0]);
      return true;
    }
    return false;
  }
}

/**
 * Kreisbahn der Garagen-Kamera. Ziehen mit gedrückter Maustaste (oder dem
 * Finger) auf element dreht um das Auto (waagrecht) und neigt die Sicht
 * (senkrecht). Ohne Maus dreht sich die Kamera nach kurzer Zeit langsam weiter.
 */
class GarageOrbit {
  constructor(element) {
    this.enabled = false;
    this.drag = null;
    this.yaw = 0;
    this.pitch = GARAGE_VIEW.pitch;
    this.idle = 0;

    element.addEventListener('pointerdown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      element.setPointerCapture(e.pointerId);
      document.body.classList.add('dragging');
    });
    element.addEventListener('pointermove', (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const V = GARAGE_VIEW;
      this.yaw += (e.clientX - this.drag.x) * V.dragSpeed;
      this.pitch = Utils.clamp(this.pitch + (e.clientY - this.drag.y) * V.dragSpeed, V.minPitch, V.maxPitch);
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.idle = 0;
    });
    const end = (e) => {
      if (this.drag && e.pointerId === this.drag.id) this.endDrag();
    };
    element.addEventListener('pointerup', end);
    element.addEventListener('pointercancel', end);
  }

  /** Garage betreten: Startblick relativ zur Fahrtrichtung heading. */
  start(heading) {
    this.enabled = true;
    this.yaw = heading + GARAGE_VIEW.startYaw;
    this.pitch = GARAGE_VIEW.pitch;
    this.idle = 0;
  }

  stop() {
    this.enabled = false;
    this.endDrag();
  }

  endDrag() {
    this.drag = null;
    document.body.classList.remove('dragging');
  }

  update(dt) {
    if (this.drag) return;
    this.idle += dt;
    if (this.idle >= GARAGE_VIEW.idleDelay) this.yaw += GARAGE_VIEW.autoSpin * dt;
  }

  /**
   * Kamera um den Punkt (x, h, y) setzen (2D-Physik → 3D wie überall: (x, h, y)).
   * scale: Größe des Autos (spec.cameraScale). Liefert Position und Blickziel.
   */
  place(pos, look, x, h, y, scale) {
    const V = GARAGE_VIEW;
    look.set(x, h + V.lookHeight * scale, y);
    const d = V.dist * scale;
    const flat = Math.cos(this.pitch) * d;
    pos.set(look.x + Math.cos(this.yaw) * flat, look.y + Math.sin(this.pitch) * d, look.z + Math.sin(this.yaw) * flat);
  }
}
