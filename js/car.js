'use strict';

const CAR = {
  length: 44,
  width: 24,
  radius: 16,          // Kollisionsradius
  wheelRadius: 7,
  accel: 430,          // Einheiten/s²
  brake: 700,
  reverseAccel: 250,
  maxSpeed: 640,       // Einheiten/s  (~190 km/h)
  maxReverse: 160,
  turnRate: 2.7,       // rad/s
  steerSpeed: 7,       // wie schnell das Lenkrad einschlägt
  kmhFactor: 0.3,
};

/** Fahrphysik des Rallyeautos (in der Ebene, x/y = 3D x/z). */
class Car {
  constructor() {
    this.reset(0, 0, 0);
  }

  reset(x, y, heading) {
    this.x = x;
    this.y = y;
    this.heading = heading;
    this.vx = 0;
    this.vy = 0;
    this.vF = 0;
    this.vR = 0;
    this.accelF = 0;
    this.yawRate = 0;
    this.steer = 0;
    this.slip = 0;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get kmh() {
    return Math.round(this.speed * CAR.kmhFactor);
  }

  update(dt, input, surface) {
    const headingBefore = this.heading;
    const fx = Math.cos(this.heading);
    const fy = Math.sin(this.heading);
    const rx = -fy;
    const ry = fx;

    // Geschwindigkeit in Längs- und Querrichtung zerlegen
    let vF = this.vx * fx + this.vy * fy;
    let vR = this.vx * rx + this.vy * ry;
    const vFBefore = vF;

    // Gas / Bremse / Rückwärts
    if (input.throttle && vF < CAR.maxSpeed) {
      vF += CAR.accel * surface.engine * dt;
    }
    if (input.brake) {
      if (vF > 20) vF -= CAR.brake * dt;
      else if (vF > -CAR.maxReverse) vF -= CAR.reverseAccel * surface.engine * dt;
    }
    if (input.handbrake) {
      vF -= Math.sign(vF) * Math.min(Math.abs(vF), 260 * dt);
    }

    // Roll- und Luftwiderstand
    vF -= vF * surface.drag * dt;
    if (!input.throttle && !input.brake && Math.abs(vF) < 8) vF = 0;

    // Seitenhaftung: je weniger Grip, desto mehr rutscht das Auto
    const grip = surface.grip * (input.handbrake ? 0.28 : 1);
    vR *= Math.exp(-grip * dt);

    // Lenkung (sanft einschlagen, bei hoher Geschwindigkeit etwas weniger)
    this.steer += Utils.clamp(input.steer - this.steer, -CAR.steerSpeed * dt, CAR.steerSpeed * dt);
    const speedFactor = Utils.clamp(Math.abs(vF) / 120, 0, 1) *
      (1 - 0.35 * Utils.clamp(Math.abs(vF) / CAR.maxSpeed, 0, 1));
    const hb = input.handbrake ? 1.4 : 1;
    this.heading += this.steer * CAR.turnRate * speedFactor * Math.sign(vF) * surface.steer * hb * dt;

    this.vx = fx * vF + rx * vR;
    this.vy = fy * vF + ry * vR;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.slip = Math.abs(vR);

    // Werte für die 3D-Darstellung (Wanken, Nicken, Raddrehung)
    this.accelF = dt > 0 ? (vF - vFBefore) / dt : 0;
    this.yawRate = dt > 0 ? (this.heading - headingBefore) / dt : 0;
    this.vF = vF;
    this.vR = vR;
  }

  /** Weltkoordinaten der Hinterräder (für Reifenspuren und Staub). */
  rearWheels() {
    const fx = Math.cos(this.heading);
    const fy = Math.sin(this.heading);
    const back = -CAR.length * 0.32;
    const side = CAR.width * 0.46;
    return [-1, 1].map((s) => ({
      x: this.x + fx * back - fy * side * s,
      y: this.y + fy * back + fx * side * s,
    }));
  }
}
