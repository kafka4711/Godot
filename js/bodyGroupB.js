'use strict';

/**
 * Gruppe-B-Auto aus einem fertigen 3D-Modell (Daten: js/modelGroupBData.js,
 * erzeugt von tools/convert_groupb.py). Die Lackierung (Weiß, Gelb, Grau, ohne
 * Logos) steckt als Textur in den Daten; Farben der übrigen Teile und die
 * Startnummer kommen von hier, der Aufbau aus buildModelBody (js/modelBody.js).
 */
const GROUP_B_BODY = {
  paint: 0xffffff,              // Lack: Farbe kommt aus der Lackierungs-Textur
  plateText: null,              // keine Kennzeichen
  number: '7',                  // Startnummer an den Türen
  numberFrame: '#f2c21b',
  rallyRaise: 0,
  // Material je Materialname der Vorlage: [Farbe (null = Lack), Glanz (0 = matt), Deckkraft, Textur]
  materials: {
    carpaint: [null, 80, 1, true],
    black: [0x141414, 12, 1],
    chrome: [0xb4b8bc, 100, 1],
    mattemetal: [0x9a9da0, 40, 1],
    brakedisk: [0x6a6a6a, 40, 1],
    interior: [0x303032, 0, 1],
    mirror: [0x9aa4ae, 120, 1],
    tire: [0x161616, 0, 1],
    windowglass: [0x1d2a33, 100, 0.5, true],
    clearglass: [0xdfe8ee, 120, 0.3],
    darkglass: [0x202428, 100, 0.7],
    orangeglass: [0xff8c1a, 80, 0.8],
    redglass: [0xb00d14, 80, 0.85],
  },
  // Augenpunkt des Fahrers und Blickziel, Motorhauben-Kamera (vorwärts und rückwärts)
  view: {
    eye: [-0.45, 1.06, -0.38],
    look: [9, 0.9, -0.38],
    hoodEye: [0.75, 1.12, 0],
    hoodLook: [12, 0.7, 0],
    hoodBackEye: [-2.2, 1.0, 0],
    hoodBackLook: [-14, 0.85, 0],
  },
};

CAR_BODIES.groupB = {
  build: (shell, spec) => buildModelBody(shell, spec, GROUP_B_MODEL_DATA, GROUP_B_BODY),
};
