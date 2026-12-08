'use strict';

/** Maßstab: 1 Meter entspricht WORLD_SCALE Welt-Einheiten. */
const WORLD_SCALE = 10.5;
const GRAVITY = 9.81;

/**
 * Fahrzeugdaten, orientiert am Gruppe-B-Rallyeauto S1 E2 (1985):
 * 1090 kg Leergewicht, 2,1-l-Fünfzylinder-Turbo mit ca. 350 kW (≈ 480 PS)
 * bei 8000/min und ca. 480 Nm, permanenter Allradantrieb, 6-Gang-Getriebe,
 * Radstand 2224 mm, 0–100 km/h in ca. 3,1 s (auf Asphalt).
 * Getriebeübersetzungen, Schwerpunkt und Reifenwerte sind plausible Schätzungen.
 *
 * Physikwerte in SI-Einheiten (m, kg, s, N), Abmessungen für Darstellung und
 * Kollision in Welt-Einheiten.
 */
const CAR = {
  // Darstellung / Kollision (Welt-Einheiten)
  length: 44,
  width: 24,
  radius: 16,
  wheelRadius: 7,

  // Masse und Geometrie
  mass: 1170,            // kg: 1090 kg + Fahrer
  inertia: 1450,         // kg·m², Trägheitsmoment um die Hochachse (≈ m·a·b, kurzer Radstand)
  wheelbase: 2.224,      // m
  cgToFront: 1.07,       // m, Schwerpunkt → Vorderachse
  cgHeight: 0.45,        // m
  tireRadius: 0.32,      // m

  // Motor: Drehmomentkurve [U/min, Nm] bei vollem Ladedruck
  torqueCurve: [
    [1000, 160], [2500, 230], [3500, 340], [4500, 455], [5500, 480],
    [6500, 470], [7500, 445], [8000, 420], [8400, 380],
  ],
  idleRpm: 1000,
  maxRpm: 8400,
  launchRpm: 5000,       // Drehzahl beim Anfahren mit schleifender Kupplung
  turboLag: 0.35,        // s bis voller Ladedruck
  baseBoost: 0.45,       // Anteil des Drehmoments ohne Ladedruck

  // Getriebe (geschätzt, ausgelegt auf ca. 215 km/h Höchstgeschwindigkeit)
  gears: [3.5, 2.3, 1.7, 1.33, 1.08, 0.88],
  reverseGear: 3.4,
  finalDrive: 5.35,
  driveEfficiency: 0.85,
  shiftUpRpm: 7900,
  shiftDownRpm: 4200,
  shiftTime: 0.12,       // s ohne Antrieb beim Schalten
  frontDriveShare: 0.38, // Antriebsverteilung vorne/hinten (hecklastig: mit Gas eindrehen)
  minLongShareRear: 0.45, // Mindestanteil der Haftung für Antrieb hinten, auch in voller Kurvenfahrt

  // Bremsen und Widerstände
  brakeForce: 15000,     // N gesamt (wird durch die Haftung begrenzt)
  brakeFront: 0.62,
  handbrakeMu: 0.75,     // Gleitreibung der blockierten Hinterräder (Anteil von μ)
  dragCoeff: 0.48,       // ½·ρ·cw·A
  engineBrake: 900,      // N

  // Lenkung (Radeinschlag in rad)
  maxSteer: 0.6,
  steerRate: 3.6,
  steerReturn: 5.0,
  steerSlipMargin: 0.22, // zusätzlicher Einschlag über den kinematischen Kurvenwinkel hinaus
  steeringRatio: 9,      // Lenkrad zu Radeinschlag (für die Cockpit-Anzeige)

  // Reifen (vereinfachte Pacejka-Formel: F = μ·Fz·sin(C·atan(B·α))).
  // Vorne etwas weicher als hinten: leicht untersteuernd und bei hohem Tempo
  // stabil (mit weicheren Hinterreifen würde das Auto ab ca. 115 km/h instabil).
  // Das willige Einlenken kommt aus Lenkung, Gierträgheit und Kraftverteilung.
  tireBFront: 9.5,
  tireBRear: 10,
  tireC: 1.45,
};

/** Höchstgeschwindigkeit in Welt-Einheiten/s (Drehzahlbegrenzer im 6. Gang). */
CAR.maxSpeed = ((CAR.maxRpm / 60) * 2 * Math.PI * CAR.tireRadius) /
  (CAR.gears[CAR.gears.length - 1] * CAR.finalDrive) * WORLD_SCALE;

const RPM_PER_RADS = 60 / (2 * Math.PI);
const NO_SLOPE = Object.freeze({ x: 0, y: 0 });

/** Fahrphysik (Einspurmodell mit Reifenkräften) in der Ebene, x/y = 3D x/z. */
class Car {
  constructor() {
    this.reset(0, 0, 0);
  }

  reset(x, y, heading) {
    this.x = x;
    this.y = y;
    this.heading = heading;
    this.vx = 0;            // Welt-Einheiten/s
    this.vy = 0;
    this.yawRate = 0;       // rad/s
    this.steerAngle = 0;    // Radeinschlag in rad
    this.steer = 0;         // −1 … 1 (Anteil vom maximalen Einschlag)
    this.gear = 1;          // −1 = Rückwärtsgang
    this.rpm = CAR.idleRpm;
    this.boost = 0;
    this.shiftTimer = 0;
    this.longAccel = 0;     // m/s², für die Achslastverlagerung
    this.vF = 0;            // Welt-Einheiten/s längs
    this.vR = 0;            // Welt-Einheiten/s quer
    this.accelF = 0;        // Welt-Einheiten/s² längs
    this.slip = 0;
    this.wheelspin = false;
    this.spinAmount = 0;
    this.fyFPrev = 0;
    this.fyRPrev = 0;
    this.throttle = 0;
    // Höhe über Grund (Welt-Einheiten) – wird vom Spiel aus dem Gelände gesetzt
    this.z = 0;
    this.vz = 0;
    this.airborne = false;
    this.groundPitch = 0;   // > 0: Nase zeigt bergauf
    this.groundRoll = 0;    // > 0: rechte Seite tiefer
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get kmh() {
    return Math.round((this.speed / WORLD_SCALE) * 3.6);
  }

  get gearLabel() {
    return this.gear === -1 ? 'R' : String(this.gear);
  }

  /**
   * slope: Steigung des Geländes {x: dh/dx, y: dh/dy} (dimensionslos),
   * erzeugt die Hangabtriebskraft. In der Luft: surface = SURFACES.air, slope = 0.
   */
  update(dt, input, surface, slope = NO_SLOPE) {
    const vFBefore = this.vF;
    // Feste kleine Teilschritte halten das Reifenmodell stabil
    const steps = Math.max(1, Math.ceil(dt * 240));
    const h = dt / steps;
    this.spinAmount = 0;
    for (let i = 0; i < steps; i++) this.step(h, input, surface, slope);
    this.wheelspin = this.spinAmount > 0.2;

    const fx = Math.cos(this.heading);
    const fy = Math.sin(this.heading);
    this.vF = this.vx * fx + this.vy * fy;
    this.vR = this.vx * -fy + this.vy * fx;
    this.slip = Math.abs(this.vR);
    this.accelF = dt > 0 ? (this.vF - vFBefore) / dt : 0;
    this.steer = this.steerAngle / CAR.maxSteer;
  }

  static torqueAt(rpm) {
    const c = CAR.torqueCurve;
    if (rpm <= c[0][0]) return c[0][1];
    for (let i = 1; i < c.length; i++) {
      if (rpm <= c[i][0]) {
        const t = (rpm - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
        return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * t;
      }
    }
    return c[c.length - 1][1];
  }

  gearRatio(gear) {
    if (gear === -1) return CAR.reverseGear * CAR.finalDrive;
    return CAR.gears[gear - 1] * CAR.finalDrive;
  }

  /** Motordrehzahl, die sich aus der Radgeschwindigkeit u (m/s) ergibt. */
  rpmFromSpeed(u, gear) {
    return (Math.abs(u) / CAR.tireRadius) * this.gearRatio(gear) * RPM_PER_RADS;
  }

  updateGearbox(h, u, speed, input) {
    // Gangwechsel vorwärts ↔ rückwärts nur im (fast) Stillstand. Solange das
    // Auto noch rutscht – auch rückwärts nach einem Dreher – bremst die Taste.
    if (this.gear >= 1 && input.brake && !input.throttle && speed < 0.5) {
      this.gear = -1;
      return;
    }
    if (this.gear === -1 && input.throttle && !input.brake && speed < 0.5) {
      this.gear = 1;
      return;
    }
    if (this.shiftTimer > 0) {
      this.shiftTimer -= h;
      return;
    }
    if (this.gear < 1) return;
    const rpm = this.rpmFromSpeed(u, this.gear);
    if (this.gear < CAR.gears.length && rpm > CAR.shiftUpRpm) {
      this.gear++;
      this.shiftTimer = CAR.shiftTime;
    } else if (this.gear > 1 && rpm < CAR.shiftDownRpm &&
               this.rpmFromSpeed(u, this.gear - 1) < CAR.shiftUpRpm - 600) {
      this.gear--;
      this.shiftTimer = CAR.shiftTime * 0.6;
    }
  }

  /** Seitenkraft eines Reifens (positiv = nach rechts) für Schräglaufwinkel alpha. */
  static lateralForce(alpha, maxForce, stiffness) {
    return -maxForce * Math.sin(CAR.tireC * Math.atan(stiffness * alpha));
  }

  step(h, input, surface, slope) {
    const S = WORLD_SCALE;
    const m = CAR.mass;
    const mu = surface.mu;
    const L = CAR.wheelbase;
    const a = CAR.cgToFront;
    const b = L - a;

    const fx = Math.cos(this.heading);
    const fy = Math.sin(this.heading);
    const rx = -fy;
    const ry = fx;
    let vxm = this.vx / S;
    let vym = this.vy / S;
    const u = vxm * fx + vym * fy;   // längs, m/s
    const w = vxm * rx + vym * ry;   // quer (rechts positiv), m/s
    let r = this.yawRate;
    const speed = Math.hypot(u, w);

    // --- Lenkung: maximaler Einschlag sinkt mit dem Tempo (bleibt nahe am Haftlimit)
    const limit = Math.min(CAR.maxSteer, Math.atan((L * mu * GRAVITY) / Math.max(u * u, 1)) + CAR.steerSlipMargin);
    const target = input.steer * limit;
    const returning = Math.abs(target) < Math.abs(this.steerAngle) ||
      Math.sign(target) !== Math.sign(this.steerAngle);
    const rate = returning ? CAR.steerReturn : CAR.steerRate;
    this.steerAngle += Utils.clamp(target - this.steerAngle, -rate * h, rate * h);
    const d = this.steerAngle;
    const cosD = Math.cos(d);
    const sinD = Math.sin(d);

    // --- Getriebe und Pedale (im Rückwärtsgang sind Gas und Bremse vertauscht)
    this.updateGearbox(h, u, speed, input);
    const reverse = this.gear === -1;
    const throttle = reverse ? input.brake : input.throttle;
    const brake = reverse ? input.throttle : input.brake;
    this.throttle = throttle ? 1 : 0;

    // --- Motor
    this.boost = Utils.clamp(this.boost + ((throttle ? 1 : 0) - this.boost) * (h / CAR.turboLag) * 3, 0, 1);
    const wheelRpm = this.rpmFromSpeed(u, this.gear);
    const lowGear = this.gear === 1 || reverse;
    let targetRpm = Math.max(wheelRpm, CAR.idleRpm);
    if (throttle && lowGear) targetRpm = Math.max(targetRpm, CAR.launchRpm);
    if (throttle) targetRpm = Math.max(targetRpm, wheelRpm + 1500 * this.spinAmount);
    targetRpm = Math.min(targetRpm, CAR.maxRpm);
    this.rpm += (targetRpm - this.rpm) * (1 - Math.exp(-15 * h));

    let drive = 0;
    if (throttle && this.shiftTimer <= 0 && wheelRpm < CAR.maxRpm) {
      const torque = Car.torqueAt(this.rpm) * (CAR.baseBoost + (1 - CAR.baseBoost) * this.boost);
      drive = (torque * this.gearRatio(this.gear) * CAR.driveEfficiency) / CAR.tireRadius;
      if (reverse) drive = -drive;
    } else if (!throttle && !reverse && Math.abs(u) > 1) {
      drive = -Math.sign(u) * CAR.engineBrake;
    }

    // --- Achslasten mit Lastverlagerung beim Beschleunigen/Bremsen
    const shift = (m * this.longAccel * CAR.cgHeight) / L;
    const fzF = Math.max(0.15 * m * GRAVITY, (m * GRAVITY * b) / L - shift);
    const fzR = Math.max(0.15 * m * GRAVITY, (m * GRAVITY * a) / L + shift);
    const maxF = mu * fzF;
    const maxR = mu * fzR;

    // --- Längskräfte pro Achse (Antrieb + Bremse), begrenzt durch die Haftung
    const brakeTotal = brake && Math.abs(u) > 0.3 ? -Math.sign(u) * CAR.brakeForce : 0;
    let fxF = drive * CAR.frontDriveShare + brakeTotal * CAR.brakeFront;
    let fxR = (input.handbrake ? 0 : drive * (1 - CAR.frontDriveShare)) + brakeTotal * (1 - CAR.brakeFront);
    // Durchdrehen: wie weit die Antriebskraft über der Haftgrenze liegt (0..1)
    const excess = Math.max(Math.abs(fxF) / (maxF * 0.98), Math.abs(fxR) / (maxR * 0.98));
    if (throttle && drive !== 0) {
      this.spinAmount = Math.max(this.spinAmount, Utils.clamp((excess - 1) / 1.5, 0, 1));
    }
    // Seitenführung hat Vorrang: Längskraft bekommt nur, was die Querkraft des
    // letzten Teilschritts übrig lässt (mindestens 30 %, damit man aus dem
    // Drift herausbeschleunigen kann)
    const capF = Math.max(0.3 * maxF, Math.sqrt(Math.max(0, maxF * maxF - this.fyFPrev * this.fyFPrev))) * 0.98;
    const capR = Math.max(CAR.minLongShareRear * maxR, Math.sqrt(Math.max(0, maxR * maxR - this.fyRPrev * this.fyRPrev))) * 0.98;
    fxF = Utils.clamp(fxF, -capF, capF);
    fxR = Utils.clamp(fxR, -capR, capR);

    // --- Seitenkräfte (Reibkreis: was längs verbraucht wird, fehlt quer)
    const latMaxF = Math.max(0.2 * maxF, Math.sqrt(Math.max(0, maxF * maxF - fxF * fxF)));
    const latMaxR = Math.max(0.2 * maxR, Math.sqrt(Math.max(0, maxR * maxR - fxR * fxR)));

    const wF = w + r * a;
    const vLongF = u * cosD + wF * sinD;
    const vLatF = -u * sinD + wF * cosD;
    const alphaF = Math.atan2(vLatF, Math.max(Math.abs(vLongF), 2));
    const fyF = Car.lateralForce(alphaF, latMaxF, CAR.tireBFront);

    const wR = w - r * b;
    let fyR;
    const rearSlide = Math.hypot(u, wR);
    if (input.handbrake && rearSlide > 0.5) {
      // Blockierte Hinterräder: Gleitreibung entgegen der Rutschrichtung
      const k = (CAR.handbrakeMu * maxR) / rearSlide;
      fxR = -u * k;
      fyR = -wR * k;
    } else {
      const alphaR = Math.atan2(wR, Math.max(Math.abs(u), 2));
      fyR = Car.lateralForce(alphaR, latMaxR, CAR.tireBRear);
    }
    this.fyFPrev = fyF;
    this.fyRPrev = fyR;

    // --- Widerstände
    const resist = -CAR.dragCoeff * u * speed - (Math.abs(u) > 0.3 ? Math.sign(u) * surface.roll * m * GRAVITY : 0);
    const resistLat = -CAR.dragCoeff * w * speed;

    // --- Hangabtriebskraft (Schwerkraftanteil entlang des Hangs)
    const gx = -m * GRAVITY * slope.x;
    const gy = -m * GRAVITY * slope.y;
    const slopeF = gx * fx + gy * fy;
    const slopeR = gx * rx + gy * ry;

    // --- Summe der Kräfte im Fahrzeugsystem
    const forceX = fxF * cosD - fyF * sinD + fxR + resist + slopeF;
    const forceY = fxF * sinD + fyF * cosD + fyR + resistLat + slopeR;
    const torque = a * (fxF * sinD + fyF * cosD) - b * fyR;

    this.longAccel = forceX / m;
    vxm += ((forceX * fx + forceY * rx) / m) * h;
    vym += ((forceX * fy + forceY * ry) / m) * h;
    r += (torque / CAR.inertia) * h;

    // Im Stand ohne Gas zur Ruhe kommen (kein Zittern oder Kriechen; Schwelle
    // liegt über der Grenze von 0,3 m/s, ab der der Rollwiderstand wirkt)
    if (!throttle && Math.hypot(vxm, vym) < 0.4) {
      vxm = 0;
      vym = 0;
      r *= 0.5;
    }

    this.heading += r * h;
    this.yawRate = r;
    this.vx = vxm * S;
    this.vy = vym * S;
    this.x += this.vx * h;
    this.y += this.vy * h;
  }

  /** Nach einem Aufprall: Drehung dämpfen. */
  onCollision() {
    this.yawRate *= 0.5;
  }

  /** Weltkoordinaten der Hinterräder (für Reifenspuren und Staub). */
  rearWheels() {
    const fx = Math.cos(this.heading);
    const fy = Math.sin(this.heading);
    const back = -CAR.length * 0.27;
    const side = CAR.width * 0.46;
    return [-1, 1].map((s) => ({
      x: this.x + fx * back - fy * side * s,
      y: this.y + fy * back + fx * side * s,
    }));
  }
}
