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

    // Darstellung / Kollision (Welt-Einheiten): 4,18 m × 1,85 m (mit Verbreiterungen)
    length: 44,
    width: 19.5,
    radius: 15,
    wheelRadius: 3.36,       // = tireRadius
    visualTrack: 16.1,       // Spurweite des 3D-Modells (Reifenspuren)
    cameraScale: 0.9,        // Abstand der Verfolgerkamera (relativ)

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
    // Bremsmoment mit Reserve: Für 1 g auf Asphalt reichen rechnerisch 1170 kg · 9,81 · 0,32 m ≈ 3700 Nm,
    // mit 5500 Nm blockieren die Räder auf jedem Untergrund, die Haftung begrenzt die Verzögerung.
    // Verteilung nach der Achslast beim Bremsen: statisch 56 % vorne, bei 0,8–1 g etwa 72–76 %.
    // Mit 74 % blockieren die Vorderräder zuerst, das Heck bleibt beim Bremsen in der Kurve stabil.
    brakeTorque: 5500,       // Nm gesamt
    brakeFront: 0.74,
    handbrakeTorque: 2400,   // Nm an der Hinterachse
    dragCoeff: 0.48,         // ½·ρ·cw·A

    // Lenkung (Radeinschlag in rad)
    maxSteer: 0.6,
    steerRate: 3.6,
    steerReturn: 5.0,
    steerSlipMargin: 0.22,   // Einschlag über den kinematischen Kurvenwinkel hinaus
    steerAlign: 0.9,         // Anteil, mit dem die Räder der Fahrtrichtung folgen (Nachlauf)
    counterSteerMargin: 0.08, // ohne Lenkhilfe: Einschlag beim Gegenlenken über den Driftwinkel hinaus
    steeringRatio: 9,        // Lenkrad zu Radeinschlag (für die Cockpit-Anzeige)

    // Motorsound
    cylinders: 5,
    turbo: true,
  },

  /**
   * Kompakter Fronttriebler nach dem Vorbild des Corsa B GSi 16V (1993–1994)
   * mit Rallyefahrwerk. Seriendaten: 1,6-l-Vierzylinder-Sauger mit 16 Ventilen,
   * 80 kW (109 PS) bei 6000/min, 150 Nm bei 3800/min, 5 Gänge, Frontantrieb mit
   * offenem Differential, 975 kg, Radstand 2443 mm, 0–100 km/h in 9,5 s,
   * Höchstgeschwindigkeit 195 km/h.
   * Rallyefahrwerk: straffere Federn und Dämpfer, ca. 30 mm höher (Schwerpunkt
   * höher), Schotterreifen 185/65 R14, Überrollkäfig (+35 kg).
   * Zielwerte im Spiel: 0–100 km/h ca. 10–11 s, Spitze ca. 195 km/h.
   * Getriebe: Übersetzungen des Seriengetriebes (F13); Schwerpunkt, Fahrwerk
   * und Reifen sind plausible Schätzungen.
   */
  compact: {
    id: 'compact',
    name: 'Kompakt 16V',
    description: 'Frontantrieb · 1,6-l-16V · 109 PS · 5 Gänge',
    model: 'compact',

    // Darstellung / Kollision (Welt-Einheiten): 3,73 m × 1,61 m
    length: 39.2,
    width: 17,
    radius: 13,
    wheelRadius: 3.13,
    visualTrack: 14.5,
    cameraScale: 0.8,

    // Masse und Geometrie
    mass: 1085,              // kg: 975 kg + Fahrer + Käfig
    inertia: 1450,           // kg·m², Gierträgheit
    rollInertia: 300,        // kg·m², Wankträgheit
    pitchInertia: 1150,      // kg·m², Nickträgheit
    wheelbase: 2.443,        // m
    cgToFront: 0.93,         // m (62 % vorne: Quermotor vor der Vorderachse)
    cgHeight: 0.53,          // m (Serie ca. 0,50 m, Rallyefahrwerk höher)
    trackFront: 1.39,        // m
    trackRear: 1.37,
    tireRadius: 0.298,       // m (185/65 R14)
    wheelInertia: 0.9,       // kg·m² je Rad

    // Rallyefahrwerk (Schotter): straffer als Serie, hinten Verbundlenkerachse
    springFront: 32000,      // N/m Radfederrate (Serie ca. 20000)
    springRear: 30000,
    arbFront: 9000,          // Nm/rad Stabilisator
    arbRear: 3000,           // hinten nur wenig: Lastwechsel bleibt beherrschbar
    rollCentreFront: 0.07,   // m Wanzentrum (McPherson vorne)
    rollCentreRear: 0.15,    // m (Verbundlenkerachse)
    antiPitch: 0.2,
    dampingRatio: 0.45,

    // Reifen (Schotterreifen)
    peakSlipAngleFront: 0.19,
    peakSlipAngleRear: 0.18,
    peakSlipRatio: 0.14,
    tireC: 1.25,
    loadSensitivity: 0.25,

    // Motor: Saugmotor mit 16 Ventilen, Drehmomentkurve [U/min, Nm]
    torqueCurve: [
      [1000, 95], [2000, 118], [3000, 138], [3800, 150], [4500, 148],
      [5200, 141], [6000, 127], [6500, 114], [6900, 100],
    ],
    idleRpm: 850,
    maxRpm: 6900,
    launchRpm: 3800,
    turboLag: 0.1,           // ohne Turbo: Moment liegt sofort an
    baseBoost: 1,
    engineInertia: 0.12,     // kg·m², Motor mit Serienschwungrad
    engineBrake: 30,         // Nm

    // Getriebe F13 (Seriengetriebe, 5 Gänge)
    gears: [3.727, 2.136, 1.414, 1.121, 0.892],
    reverseGear: 3.545,
    finalDrive: 3.94,
    driveEfficiency: 0.9,    // Quermotor, kurzer Antriebsstrang
    shiftUpRpm: 6500,
    shiftDownRpm: 3400,
    shiftTime: 0.25,         // s, H-Schaltung
    frontDriveShare: 1,      // Frontantrieb
    centerLock: 0,
    diffLockFront: 0,        // offenes Differential (Serie)
    diffLockRear: 0,

    // Bremsen (vorne innenbelüftete Scheiben, hinten Trommeln) und Widerstände
    // Achslast beim Bremsen: statisch 62 % vorne, bei 0,8–0,9 g etwa 80 %. Der Bremskraftregler
    // der Hinterachse hält das Heck leicht unterbremst, die Vorderräder blockieren zuerst.
    brakeTorque: 4000,       // Nm gesamt
    brakeFront: 0.8,
    handbrakeTorque: 1800,
    dragCoeff: 0.40,         // ½·ρ·cw·A mit cw ≈ 0,36 und A ≈ 1,87 m²

    // Lenkung
    maxSteer: 0.6,
    steerRate: 3.0,
    steerReturn: 4.5,
    steerSlipMargin: 0.22,
    steerAlign: 0.9,
    counterSteerMargin: 0.08,
    steeringRatio: 15,

    // Motorsound
    cylinders: 4,
    turbo: false,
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
