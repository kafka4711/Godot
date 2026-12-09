'use strict';

/** Maßstab: 1 Meter entspricht WORLD_SCALE Welt-Einheiten. */
const WORLD_SCALE = 10.5;
const GRAVITY = 9.81;

/**
 * Fahrzeugdaten aller wählbaren Autos. Physikwerte in SI-Einheiten
 * (m, kg, s, N, Nm, rad), Abmessungen für Darstellung und Kollision
 * (length, width, radius, wheelRadius) in Welt-Einheiten.
 *
 * Fahrwerk: Federraten sind Radfederraten (N/m am Rad), Stabilisatoren als
 * zusätzliche Wanksteifigkeit der Achse (Nm/rad). Daraus ergeben sich Wanken,
 * Nicken und die Radlastverteilung in Kurven.
 *
 * Reifen: normiertes Modell (Pacejka-Form F = μ·Fz·sin(C·atan(B·s))) mit
 * Schräglaufwinkel und Längsschlupf, die auf ihren Höchstwert bezogen werden.
 */
const CARS = {
  /**
   * Gruppe-B-Rallyeauto nach dem Vorbild des S1 E2 (1985):
   * 1090 kg, 2,1-l-Fünfzylinder-Turbo mit ca. 350 kW (≈ 480 PS) und ca. 480 Nm,
   * permanenter Allradantrieb, 6 Gänge, Radstand 2224 mm, 0–100 km/h in ca. 3,1 s.
   * Übersetzungen, Schwerpunkt, Fahrwerk und Reifen sind plausible Schätzungen.
   */
  groupB: {
    id: 'groupB',
    name: 'Gruppe B',
    description: 'Allrad · 2,1-l-Turbo · 480 PS · 6 Gänge',
    model: 'groupB',

    // Darstellung / Kollision (Welt-Einheiten)
    length: 44,
    width: 24,
    radius: 16,
    wheelRadius: 7,
    visualTrack: 22,         // Spurweite des 3D-Modells (Reifenspuren)

    // Masse und Geometrie
    mass: 1170,              // kg: 1090 kg + Fahrer
    inertia: 1450,           // kg·m², Gierträgheit (kurzer Radstand)
    rollInertia: 380,        // kg·m², Wankträgheit
    pitchInertia: 1300,      // kg·m², Nickträgheit
    wheelbase: 2.224,        // m
    cgToFront: 0.98,         // m, Schwerpunkt → Vorderachse (56 % vorne: Motor vor der Vorderachse)
    cgHeight: 0.45,          // m
    trackFront: 1.50,        // m, Spurweite
    trackRear: 1.49,
    tireRadius: 0.32,        // m
    wheelInertia: 1.1,       // kg·m² je Rad (Rad, Reifen, Bremsscheibe)

    // Fahrwerk (Schotter-Abstimmung der Werksautos, geschätzt)
    springFront: 42000,      // N/m Radfederrate
    springRear: 45000,
    arbFront: 30000,         // Nm/rad Stabilisator (vorne straffer: stabil am Limit)
    arbRear: 6000,
    rollCentreFront: 0.08,   // m Wanzentrum über Boden
    rollCentreRear: 0.12,
    antiPitch: 0.25,         // Anteil der Längs-Lastverlagerung, der über die Achsgeometrie wirkt
    dampingRatio: 0.45,      // Dämpfung bezogen auf die kritische Dämpfung

    // Reifen (Schotterreifen)
    peakSlipAngleFront: 0.197,  // rad, Schräglaufwinkel bei maximaler Seitenkraft
    peakSlipAngleRear: 0.187,
    peakSlipRatio: 0.14,         // Längsschlupf bei maximaler Antriebs-/Bremskraft
    tireC: 1.25,                 // Formfaktor: Abfall nach dem Maximum (Schotter: gering)
    loadSensitivity: 0.25,       // Haftung sinkt mit steigender Radlast

    // Motor: Drehmomentkurve [U/min, Nm] bei vollem Ladedruck
    torqueCurve: [
      [1000, 160], [2500, 230], [3500, 340], [4500, 455], [5500, 480],
      [6500, 470], [7500, 445], [8000, 420], [8400, 380],
    ],
    idleRpm: 1000,
    maxRpm: 8400,
    launchRpm: 5000,         // Drehzahl beim Anfahren mit schleifender Kupplung
    turboLag: 0.35,          // s bis voller Ladedruck
    baseBoost: 0.45,         // Anteil des Drehmoments ohne Ladedruck
    engineInertia: 0.1,      // kg·m², Motor mit leichtem Schwungrad
    engineBrake: 45,         // Nm Schleppmoment bei Höchstdrehzahl

    // Getriebe (geschätzt, ausgelegt auf ca. 215 km/h Höchstgeschwindigkeit)
    gears: [3.5, 2.3, 1.7, 1.33, 1.08, 0.88],
    reverseGear: 3.4,
    finalDrive: 5.35,
    driveEfficiency: 0.85,
    shiftUpRpm: 7900,
    shiftDownRpm: 4200,
    shiftTime: 0.12,         // s ohne Antrieb beim Schalten
    frontDriveShare: 0.38,   // Momentenverteilung vorne/hinten (hecklastig: mit Gas eindrehen)
    centerLock: 0.5,         // Sperrwert des Mitteldifferentials (0 = offen, 1 = gesperrt)
    diffLockFront: 0.25,     // Sperrwert der Achsdifferentiale
    diffLockRear: 0.45,

    // Bremsen und Widerstände
    brakeTorque: 3400,       // Nm gesamt
    brakeFront: 0.6,
    handbrakeTorque: 2400,   // Nm an der Hinterachse
    dragCoeff: 0.48,         // ½·ρ·cw·A

    // Lenkung (Radeinschlag in rad)
    maxSteer: 0.6,
    steerRate: 3.6,
    steerReturn: 5.0,
    steerSlipMargin: 0.22,   // Einschlag über den kinematischen Kurvenwinkel hinaus
    steerAlign: 0.9,         // Anteil, mit dem die Räder der Fahrtrichtung folgen (Nachlauf)
    steeringRatio: 9,        // Lenkrad zu Radeinschlag (für die Cockpit-Anzeige)

    // Motorsound
    cylinders: 5,
    turbo: true,
  },
};

/** Abgeleitete Werte, die sich aus den Fahrzeugdaten ergeben. */
for (const spec of Object.values(CARS)) {
  const topGear = spec.gears[spec.gears.length - 1];
  // Höchstgeschwindigkeit am Drehzahlbegrenzer im letzten Gang (Welt-Einheiten/s)
  spec.maxSpeed = ((spec.maxRpm / 60) * 2 * Math.PI * spec.tireRadius) /
    (topGear * spec.finalDrive) * WORLD_SCALE;
  spec.cgToRear = spec.wheelbase - spec.cgToFront;
  // Wanksteifigkeit je Achse aus Federn (k·t²/2) und Stabilisator
  spec.rollStiffFront = (spec.springFront * spec.trackFront * spec.trackFront) / 2 + spec.arbFront;
  spec.rollStiffRear = (spec.springRear * spec.trackRear * spec.trackRear) / 2 + spec.arbRear;
  // Nicksteifigkeit aus den Federn beider Achsen
  spec.pitchStiff = 2 * spec.springFront * spec.cgToFront * spec.cgToFront +
    2 * spec.springRear * spec.cgToRear * spec.cgToRear;
}

const DEFAULT_CAR = 'groupB';
