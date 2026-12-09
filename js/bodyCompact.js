'use strict';

/**
 * Kompaktwagen aus einem fertigen 3D-Modell (Daten: js/modelCompactData.js,
 * erzeugt von tools/convert_compact.py). Farben, Kennzeichen und Startnummer
 * kommen von hier, der Aufbau aus buildModelBody (js/modelBody.js).
 */
const COMPACT_BODY = {
  paint: 0xb3121c,              // Lack
  plateText: ['K', 'XU 400'],   // Kennzeichen: Unterscheidungszeichen, Erkennungsnummer
  number: '12',                 // Startnummer an den Türen
  numberFrame: '#111111',
  rallyRaise: 0.03,             // Rallyefahrwerk: Karosserie höher als in der Vorlage (m)
  // Material je Materialname der Vorlage: [Farbe (null = Lack), Glanz (0 = matt), Deckkraft]
  materials: {
    carpaint: [null, 70, 1],
    black: [0x121212, 12, 1],
    chrome: [0xc8ccd0, 110, 1],
    interior: [0x2a2a2c, 0, 1],
    mirror: [0x9aa4ae, 120, 1],
    rim: [0xd6d8da, 90, 1],
    rim_second: [0xb8bbbe, 70, 1],
    tire: [0x171717, 0, 1],
    windowglass: [0x1d2a33, 100, 0.45],
    clearglass: [0xdfe8ee, 120, 0.3],
    orangeglass: [0xff8c1a, 80, 0.8],
    redglass: [0xb00d14, 80, 0.85],
  },
  // Augenpunkt des Fahrers und Blickziel, Motorhauben-Kamera (vorwärts und rückwärts)
  view: {
    eye: [-0.1, 1.1, -0.34],
    look: [9, 0.95, -0.34],
    hoodEye: [1.42, 0.97, 0],
    hoodLook: [12.1, 0.6, 0],
    hoodBackEye: [-1.81, 1.05, 0],
    hoodBackLook: [-12.9, 0.9, 0],
  },
};

CAR_BODIES.compact = {
  build: (shell, spec) => buildModelBody(shell, spec, COMPACT_MODEL_DATA, COMPACT_BODY),
};
