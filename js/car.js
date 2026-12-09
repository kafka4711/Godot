'use strict';

const RPM_PER_RADS = 60 / (2 * Math.PI);
const NO_SLOPE = Object.freeze({ x: 0, y: 0 });

/** Feste Werte des Physikmodells, unabhängig vom Auto. */
const PHYSICS = {
  stepsPerSecond: 240,     // feste Teilschritte für Reifen und Fahrwerk
  minLongSpeed: 1.5,       // m/s, Untergrenze im Nenner des Längsschlupfs
  minLatSpeed: 2,          // m/s, Untergrenze im Nenner des Schräglaufwinkels
  diffStiffness: 120,      // Nm je rad/s Drehzahlunterschied im Sperrdifferential
  brakeRamp: 6,            // 1/s, Druckaufbau der Bremse (Tastatur ist nur an/aus)
  stopSpeed: 0.4,          // m/s, darunter kommt das Auto ohne Gas zur Ruhe
  downshiftDelay: 1,       // s, frühestes Zurückschalten nach dem Hochschalten
};

// Reihenfolge der Räder: vorne links, vorne rechts, hinten links, hinten rechts
const WHEEL_FL = 0;
const WHEEL_FR = 1;
const WHEEL_RL = 2;
const WHEEL_RR = 3;

/**
 * Fahrphysik in der Ebene (x/y = 3D x/z) mit vier Rädern:
 * - Radlasten aus statischer Verteilung, Längs- und Querlastverlagerung. Der
 *   elastische Anteil läuft über Wank- und Nickbewegung der Karosserie (Federn,
 *   Stabilisatoren, Dämpfer), der Rest über die Achsgeometrie (Wankzentren).
 * - Reifen mit kombiniertem Schlupf (Längsschlupf und Schräglaufwinkel teilen
 *   sich die Haftung) und Lastempfindlichkeit.
 * - Drehende Räder: Antrieb, Bremse und Reifenkraft bestimmen die Raddrehzahl,
 *   daraus ergeben sich Durchdrehen und Blockieren.
 * - Antriebsstrang mit Drehmomentkurve, Turbo, Kupplung, Automatikgetriebe,
 *   Längsverteilung (Allrad) und Achsdifferentialen mit einstellbarer Sperre.
 */
class Car {
  constructor(spec) {
    this.spec = spec;
    // Lage der Radaufstandspunkte relativ zum Schwerpunkt (m): vorne +, rechts +
    const a = spec.cgToFront;
    const b = spec.cgToRear;
    const tf = spec.trackFront / 2;
    const tr = spec.trackRear / 2;
    this.wheelPos = [[a, -tf], [a, tf], [-b, -tr], [-b, tr]];
    const fs = spec.frontDriveShare;
    this.driveShare = [fs / 2, fs / 2, (1 - fs) / 2, (1 - fs) / 2];
    this.peakSlipTan = [
      Math.tan(spec.peakSlipAngleFront), Math.tan(spec.peakSlipAngleFront),
      Math.tan(spec.peakSlipAngleRear), Math.tan(spec.peakSlipAngleRear),
    ];
    // Formfaktor so, dass die Kraft bei s = 1 ihr Maximum erreicht
    this.tireB = Math.tan(Math.PI / (2 * spec.tireC));
    this.nominalLoad = (spec.mass * GRAVITY) / 4;
    const rollStiff = spec.rollStiffFront + spec.rollStiffRear;
    this.rollDamping = 2 * spec.dampingRatio * Math.sqrt(rollStiff * spec.rollInertia);
    this.pitchDamping = 2 * spec.dampingRatio * Math.sqrt(spec.pitchStiff * spec.pitchInertia);

    // Arbeitsspeicher pro Rad (wird in jedem Teilschritt überschrieben)
    this.wheelTorque = [0, 0, 0, 0];
    this.wheelInertiaEff = [0, 0, 0, 0];
    this.steerWheel = [0, 0, 0, 0];
    this.tire = { fx: 0, fy: 0, kappa: 0 };
    // Lenkhilfe (Einstellung): Räder folgen von selbst der Fahrtrichtung (Nachlauf).
    // Aus: kein automatisches Gegenlenken, der Fahrer fängt Drifts selbst ab.
    this.steerAssist = true;
    this.reset(0, 0, 0);
  }

  reset(x, y, heading) {
    this.x = x;
    this.y = y;
    this.heading = heading;
    this.vx = 0;            // Welt-Einheiten/s
    this.vy = 0;
    this.yawRate = 0;       // rad/s
    this.steerAngle = 0;    // Radeinschlag in rad (Mitte der Vorderachse)
    this.steer = 0;         // −1 … 1 (Anteil vom maximalen Einschlag)
    this.gear = 1;          // −1 = Rückwärtsgang
    this.rpm = this.spec.idleRpm;
    this.boost = 0;
    this.shiftTimer = 0;
    this.sinceUpshift = 0;
    this.brakeLevel = 0;    // 0 … 1, Bremsdruck
    this.vF = 0;            // Welt-Einheiten/s längs
    this.vR = 0;            // Welt-Einheiten/s quer
    this.accelF = 0;        // Welt-Einheiten/s² längs
    this.slip = 0;
    this.wheelspin = false;
    this.spinAmount = 0;
    this.throttle = 0;
    // Räder: Drehzahl (rad/s), Radlast (N), Längsschlupf
    this.wheelOmega = [0, 0, 0, 0];
    this.wheelLoad = [0, 0, 0, 0];
    this.wheelSlip = [0, 0, 0, 0];
    // Beschleunigung im Fahrzeugsystem (m/s²) aus dem letzten Teilschritt
    this.ax = 0;
    this.ay = 0;
    // Karosserie: Wankwinkel (> 0: rechte Seite tiefer) und Nickwinkel (> 0: Nase hoch)
    this.bodyRoll = 0;
    this.bodyRollRate = 0;
    this.bodyPitch = 0;
    this.bodyPitchRate = 0;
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
    const steps = Math.max(1, Math.ceil(dt * PHYSICS.stepsPerSecond));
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
    this.steer = this.steerAngle / this.spec.maxSteer;
  }

  torqueAt(rpm) {
    const c = this.spec.torqueCurve;
    if (rpm <= c[0][0]) return c[0][1];
    for (let i = 1; i < c.length; i++) {
      if (rpm <= c[i][0]) {
        const t = (rpm - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
        return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * t;
      }
    }
    return c[c.length - 1][1];
  }

  /** Gesamtübersetzung; im Rückwärtsgang negativ (Räder drehen andersherum). */
  gearRatio(gear) {
    const s = this.spec;
    if (gear === -1) return -s.reverseGear * s.finalDrive;
    return s.gears[gear - 1] * s.finalDrive;
  }

  /** Motordrehzahl, die sich aus der Fahrgeschwindigkeit u (m/s) ergibt. */
  rpmFromSpeed(u, gear) {
    return (Math.abs(u) / this.spec.tireRadius) * Math.abs(this.gearRatio(gear)) * RPM_PER_RADS;
  }

  updateGearbox(h, u, speed, input) {
    const s = this.spec;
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
    this.sinceUpshift += h;
    // Geschaltet wird nach der Fahrgeschwindigkeit, nicht nach durchdrehenden
    // Rädern; zurück frühestens PHYSICS.downshiftDelay nach dem Hochschalten
    const rpm = this.rpmFromSpeed(u, this.gear);
    if (this.gear < s.gears.length && rpm > s.shiftUpRpm) {
      this.gear++;
      this.shiftTimer = s.shiftTime;
      this.sinceUpshift = 0;
    } else if (this.gear > 1 && rpm < s.shiftDownRpm &&
               this.sinceUpshift > PHYSICS.downshiftDelay &&
               this.rpmFromSpeed(u, this.gear - 1) < s.shiftUpRpm - 600) {
      this.gear--;
      this.shiftTimer = s.shiftTime * 0.6;
    }
  }

  /**
   * Reifenkraft im Radsystem bei Raddrehzahl omega. vl/vt: Geschwindigkeit des
   * Aufstandspunkts längs/quer zum Rad (m/s), fMax: μ·Fz. Ergebnis in this.tire
   * (fx vorwärts, fy nach rechts positiv).
   */
  tireForce(i, omega, vl, vt, fMax) {
    const s = this.spec;
    const kappa = (omega * s.tireRadius - vl) / Math.max(Math.abs(vl), PHYSICS.minLongSpeed);
    const tanAlpha = vt / Math.max(Math.abs(vl), PHYSICS.minLatSpeed);
    const sx = kappa / s.peakSlipRatio;
    const sy = tanAlpha / this.peakSlipTan[i];
    const sn = Math.hypot(sx, sy);
    const out = this.tire;
    out.kappa = kappa;
    if (sn < 1e-9) {
      out.fx = 0;
      out.fy = 0;
      return out;
    }
    const f = fMax * Math.sin(s.tireC * Math.atan(this.tireB * sn));
    out.fx = (f * sx) / sn;
    out.fy = (-f * sy) / sn;
    return out;
  }

  /** Radlasten aus statischer Verteilung, Längs- und Querlastverlagerung. */
  updateWheelLoads() {
    const s = this.spec;
    const m = s.mass;
    const L = s.wheelbase;
    const a = s.cgToFront;
    const b = s.cgToRear;
    const load = this.wheelLoad;

    // Längs: Anteil über die Achsgeometrie sofort, Rest über das Nicken der Karosserie
    const longGeo = (m * this.ax * s.cgHeight * s.antiPitch) / L;
    const longEl = (s.pitchStiff * this.bodyPitch + this.pitchDamping * this.bodyPitchRate) / L;
    const dLong = (longGeo + longEl) / 2;

    // Quer: elastisch über Wankwinkel und Dämpfer, geometrisch über die Wankzentren
    const rollStiff = s.rollStiffFront + s.rollStiffRear;
    const rollMoment = (k) => k * this.bodyRoll + (this.rollDamping * k / rollStiff) * this.bodyRollRate;
    const dFront = rollMoment(s.rollStiffFront) / s.trackFront -
      (m * this.ay * (b / L) * s.rollCentreFront) / s.trackFront;
    const dRear = rollMoment(s.rollStiffRear) / s.trackRear -
      (m * this.ay * (a / L) * s.rollCentreRear) / s.trackRear;

    const front = (m * GRAVITY * b) / L / 2;
    const rear = (m * GRAVITY * a) / L / 2;
    load[WHEEL_FL] = Math.max(0, front - dLong - dFront);
    load[WHEEL_FR] = Math.max(0, front - dLong + dFront);
    load[WHEEL_RL] = Math.max(0, rear + dLong - dRear);
    load[WHEEL_RR] = Math.max(0, rear + dLong + dRear);
  }

  /** Wank- und Nickbewegung der Karosserie (Feder-Dämpfer-Systeme). */
  updateBody(h) {
    const s = this.spec;
    const m = s.mass;
    const L = s.wheelbase;
    // Hebelarm zwischen Schwerpunkt und Wankachse
    const rollArm = s.cgHeight - (s.rollCentreFront * s.cgToRear + s.rollCentreRear * s.cgToFront) / L;
    const rollStiff = s.rollStiffFront + s.rollStiffRear;
    const rollAcc = (-m * this.ay * rollArm + (m * GRAVITY * rollArm - rollStiff) * this.bodyRoll -
      this.rollDamping * this.bodyRollRate) / s.rollInertia;
    this.bodyRollRate += rollAcc * h;
    this.bodyRoll += this.bodyRollRate * h;

    const pitchAcc = (m * this.ax * s.cgHeight * (1 - s.antiPitch) - s.pitchStiff * this.bodyPitch -
      this.pitchDamping * this.bodyPitchRate) / s.pitchInertia;
    this.bodyPitchRate += pitchAcc * h;
    this.bodyPitch += this.bodyPitchRate * h;
  }

  /**
   * Motor, Kupplung und Differentiale: Antriebsmoment je Rad (this.wheelTorque)
   * und wirksame Trägheit je Rad inklusive mitgedrehtem Motor (this.wheelInertiaEff).
   */
  updateDrivetrain(h, throttle) {
    const s = this.spec;
    const G = this.gearRatio(this.gear);
    const omega = this.wheelOmega;
    const share = this.driveShare;

    let wheelAvg = 0;
    for (let i = 0; i < 4; i++) wheelAvg += share[i] * omega[i];
    // Motordrehzahl, die die angetriebenen Räder vorgeben (> 0 in Gangrichtung)
    const signedRpm = wheelAvg * G * RPM_PER_RADS;
    const lowGear = this.gear === 1 || this.gear === -1;

    this.boost = Utils.clamp(this.boost + ((throttle ? 1 : 0) - this.boost) * (h / s.turboLag) * 3, 0, 1);
    const boostFactor = s.baseBoost + (1 - s.baseBoost) * this.boost;

    let engineTorque = 0;
    let engaged = false;
    let targetRpm = s.idleRpm;
    if (this.shiftTimer > 0) {
      // Kupplung offen während des Schaltens
      targetRpm = Math.max(s.idleRpm, signedRpm);
    } else if (lowGear && signedRpm < (throttle ? s.launchRpm : s.idleRpm * 1.2)) {
      // Anfahren: Kupplung schleift und überträgt das Motormoment bei Anfahrdrehzahl
      if (throttle) {
        targetRpm = s.launchRpm;
        engineTorque = this.torqueAt(this.rpm) * boostFactor;
      }
    } else {
      engaged = true;
      const rpm = Math.max(signedRpm, s.idleRpm);
      if (throttle && signedRpm < s.maxRpm) {
        engineTorque = this.torqueAt(rpm) * boostFactor;
      } else {
        // Schleppmoment (auch am Drehzahlbegrenzer)
        engineTorque = -s.engineBrake * (0.3 + 0.7 * Math.min(rpm / s.maxRpm, 1));
      }
    }
    if (engaged) {
      this.rpm = Utils.clamp(signedRpm, s.idleRpm, s.maxRpm);
    } else {
      this.rpm += (Math.min(targetRpm, s.maxRpm) - this.rpm) * (1 - Math.exp(-15 * h));
    }

    const driveTorque = engineTorque * G * s.driveEfficiency;
    const engineInertia = engaged ? s.engineInertia * G * G : 0;
    for (let i = 0; i < 4; i++) {
      this.wheelTorque[i] = driveTorque * share[i];
      this.wheelInertiaEff[i] = s.wheelInertia + engineInertia * share[i];
    }

    // Sperrdifferentiale: Moment von der schnelleren zur langsameren Seite,
    // begrenzt durch den Sperrwert (Anteil des Moments, das durch das Differential geht)
    if (s.centerLock > 0) this.applyDiff([WHEEL_FL, WHEEL_FR], [WHEEL_RL, WHEEL_RR], s.centerLock);
    this.applyDiff([WHEEL_FL], [WHEEL_FR], s.diffLockFront);
    this.applyDiff([WHEEL_RL], [WHEEL_RR], s.diffLockRear);
  }

  /** Sperrwirkung zwischen zwei Radgruppen (je eine Achsseite oder je eine Achse). */
  applyDiff(left, right, lock) {
    const T = this.wheelTorque;
    const W = this.wheelOmega;
    const sum = (list, arr) => list.reduce((acc, i) => acc + arr[i], 0);
    const total = Math.abs(sum(left, T) + sum(right, T));
    if (lock <= 0 || total === 0) return;
    const dOmega = sum(left, W) / left.length - sum(right, W) / right.length;
    const t = Utils.clamp(PHYSICS.diffStiffness * dOmega, -lock * total, lock * total);
    for (const i of left) T[i] -= t / left.length;
    for (const i of right) T[i] += t / right.length;
  }

  step(h, input, surface, slope) {
    const s = this.spec;
    const S = WORLD_SCALE;
    const m = s.mass;
    const L = s.wheelbase;

    const fx = Math.cos(this.heading);
    const fy = Math.sin(this.heading);
    const rx = -fy;
    const ry = fx;
    let vxm = this.vx / S;
    let vym = this.vy / S;
    const u = vxm * fx + vym * fy;   // längs, m/s
    const w = vxm * rx + vym * ry;   // quer (rechts positiv), m/s
    const r = this.yawRate;
    const speed = Math.hypot(u, w);

    // --- Lenkung: maximaler Einschlag sinkt mit dem Tempo (bleibt nahe am Haftlimit)
    const limit = Math.min(s.maxSteer,
      Math.atan((L * surface.mu * GRAVITY) / Math.max(u * u, 1)) + s.steerSlipMargin);
    // Bewegungsrichtung der Vorderachse relativ zur Fahrzeugachse (rechts positiv)
    const travel = Math.atan2(w + r * s.cgToFront, Math.max(Math.abs(u), 0.1));
    let target;
    if (this.steerAssist) {
      // Rückstellmoment durch Nachlauf: die Räder drehen von selbst in die
      // Bewegungsrichtung der Vorderachse (wie bei locker gehaltenem Lenkrad).
      // Der Fahrer lenkt damit relativ zur Fahrtrichtung und fängt Drifts ab.
      const align = s.steerAlign * Utils.clamp((u - 2) / 3, 0, 1);
      target = input.steer * limit + align * travel;
    } else {
      // Ohne Lenkhilfe: Einschlag nur vom Fahrer. Beim Gegenlenken (in die
      // Rutschrichtung) reicht der Einschlag bis über den Driftwinkel hinaus,
      // sonst ließe sich ein Drift bei Tempo gar nicht abfangen.
      const counter = input.steer !== 0 && Math.sign(input.steer) === Math.sign(travel);
      target = input.steer * (counter ? Math.max(limit, Math.abs(travel) + s.counterSteerMargin) : limit);
    }
    target = Utils.clamp(target, -s.maxSteer, s.maxSteer);
    const returning = Math.abs(target) < Math.abs(this.steerAngle) ||
      Math.sign(target) !== Math.sign(this.steerAngle);
    const rate = returning ? s.steerReturn : s.steerRate;
    this.steerAngle += Utils.clamp(target - this.steerAngle, -rate * h, rate * h);
    // Ackermann: das kurveninnere Rad schlägt stärker ein
    const tanD = Math.tan(this.steerAngle);
    const half = s.trackFront / 2;
    this.steerWheel[WHEEL_FL] = Math.atan((L * tanD) / (L + half * tanD));
    this.steerWheel[WHEEL_FR] = Math.atan((L * tanD) / (L - half * tanD));

    // --- Getriebe und Pedale (im Rückwärtsgang sind Gas und Bremse vertauscht)
    this.updateGearbox(h, u, speed, input);
    const reverse = this.gear === -1;
    const throttle = reverse ? input.brake : input.throttle;
    const brake = reverse ? input.throttle : input.brake;
    this.throttle = throttle ? 1 : 0;
    this.brakeLevel = Utils.clamp(this.brakeLevel + (brake ? 1 : -1) * PHYSICS.brakeRamp * h, 0, 1);

    this.updateDrivetrain(h, throttle);
    this.updateWheelLoads();

    // --- Räder: Drehzahl implizit integrieren (stabil auch bei großer Reifensteifigkeit),
    // dann Bremse als Reibmoment, das das Rad höchstens bis zum Stillstand abbremst
    let forceX = 0;
    let forceY = 0;
    let torque = 0;
    const R = s.tireRadius;
    for (let i = 0; i < 4; i++) {
      const [px, py] = this.wheelPos[i];
      const d = this.steerWheel[i];
      const cosD = Math.cos(d);
      const sinD = Math.sin(d);
      const vxp = u - r * py;
      const vyp = w + r * px;
      const vl = vxp * cosD + vyp * sinD;
      const vt = -vxp * sinD + vyp * cosD;
      const load = this.wheelLoad[i];
      const sens = Utils.clamp(1 - s.loadSensitivity * (load / this.nominalLoad - 1), 0.6, 1.2);
      const fMax = surface.mu * sens * load;

      const inertia = this.wheelInertiaEff[i];
      const omega0 = this.wheelOmega[i];
      const fx0 = this.tireForce(i, omega0, vl, vt, fMax).fx;
      const dw = Math.max(0.05, Math.abs(omega0) * 1e-3);
      const stiff = Math.max(0, (this.tireForce(i, omega0 + dw, vl, vt, fMax).fx - fx0) / dw);
      let omega = omega0 + (h * (this.wheelTorque[i] - R * fx0)) / (inertia + h * R * stiff);

      const front = i < 2;
      let brakeTorque = this.brakeLevel * s.brakeTorque * (front ? s.brakeFront : 1 - s.brakeFront) / 2;
      if (!front && input.handbrake) brakeTorque += s.handbrakeTorque / 2;
      const brakeStep = (h * brakeTorque) / inertia;
      omega = Math.abs(omega) <= brakeStep ? 0 : omega - Math.sign(omega) * brakeStep;
      this.wheelOmega[i] = omega;

      const t = this.tireForce(i, omega, vl, vt, fMax);
      this.wheelSlip[i] = t.kappa;
      if (throttle && this.wheelTorque[i] !== 0 && t.kappa > s.peakSlipRatio) {
        this.spinAmount = Math.max(this.spinAmount,
          Utils.clamp((t.kappa - s.peakSlipRatio) / (3 * s.peakSlipRatio), 0, 1));
      }
      const fxb = t.fx * cosD - t.fy * sinD;
      const fyb = t.fx * sinD + t.fy * cosD;
      forceX += fxb;
      forceY += fyb;
      torque += px * fyb - py * fxb;
    }

    // --- Widerstände (Luft und Rollwiderstand)
    forceX += -s.dragCoeff * u * speed - (Math.abs(u) > 0.3 ? Math.sign(u) * surface.roll * m * GRAVITY : 0);
    forceY += -s.dragCoeff * w * speed;

    // --- Hangabtriebskraft (Schwerkraftanteil entlang des Hangs)
    const gx = -m * GRAVITY * slope.x;
    const gy = -m * GRAVITY * slope.y;
    const slopeF = gx * fx + gy * fy;
    const slopeR = gx * rx + gy * ry;

    // Beschleunigung, die Fahrer und Federn spüren (ohne Hangabtrieb)
    this.ax = forceX / m;
    this.ay = forceY / m;
    forceX += slopeF;
    forceY += slopeR;

    vxm += ((forceX * fx + forceY * rx) / m) * h;
    vym += ((forceX * fy + forceY * ry) / m) * h;
    let yawRate = r + (torque / s.inertia) * h;
    this.updateBody(h);

    // Im Stand ohne Gas zur Ruhe kommen (kein Zittern oder Kriechen; Schwelle
    // liegt über der Grenze von 0,3 m/s, ab der der Rollwiderstand wirkt)
    if (!throttle && Math.hypot(vxm, vym) < PHYSICS.stopSpeed) {
      vxm = 0;
      vym = 0;
      yawRate *= 0.5;
      for (let i = 0; i < 4; i++) this.wheelOmega[i] = 0;
    }

    this.heading += yawRate * h;
    this.yawRate = yawRate;
    this.vx = vxm * S;
    this.vy = vym * S;
    this.x += this.vx * h;
    this.y += this.vy * h;
  }

  /** Nach einem Aufprall: Drehung dämpfen, Räder an die neue Geschwindigkeit angleichen. */
  onCollision() {
    this.yawRate *= 0.5;
    const u = (this.vx * Math.cos(this.heading) + this.vy * Math.sin(this.heading)) / WORLD_SCALE;
    for (let i = 0; i < 4; i++) this.wheelOmega[i] = u / this.spec.tireRadius;
  }

  /** Weltkoordinaten der Räder einer Achse (für Reifenspuren und Staub). */
  axleWheels(front) {
    const fx = Math.cos(this.heading);
    const fy = Math.sin(this.heading);
    return (front ? [WHEEL_FL, WHEEL_FR] : [WHEEL_RL, WHEEL_RR]).map((i) => {
      const px = this.wheelPos[i][0] * WORLD_SCALE;
      const py = Math.sign(this.wheelPos[i][1]) * this.spec.visualTrack / 2;
      return { x: this.x + fx * px - fy * py, y: this.y + fy * px + fx * py };
    });
  }

  /** Weltkoordinaten der Hinterräder. */
  rearWheels() {
    return this.axleWheels(false);
  }
}
