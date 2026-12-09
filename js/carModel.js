'use strict';

/**
 * Karosserien der Autos, eingetragen von js/body*.js (Schlüssel = spec.model).
 * build(shell, spec) baut die Karosserie in die Gruppe shell und gibt die
 * Darstellungsdaten zurück: Maßstab der Koordinaten (scale), Lage der
 * Vorderachse im Modell (axleFront), Kamerapunkte (eye/look, hood…), Räder
 * (wheel.create) und buildInterior (Teile nur fürs Cockpit, Lenkrad).
 * Kamerapunkte in Modellkoordinaten.
 */
const CAR_BODIES = {};

/**
 * 3D-Modell eines Autos: Karosserie aus CAR_BODIES, Räder, Cockpit.
 * Lokale Achsen: +X = vorne, +Y = oben, +Z = rechts. Fahrer sitzt links (−Z).
 */
class CarModel {
  constructor(spec) {
    this.spec = spec;
    this.root = new THREE.Group();   // Position, Fahrtrichtung und Lage im Gelände
    this.root.rotation.order = 'YXZ';
    this.body = new THREE.Group();   // Karosserie (wankt und nickt um den Schwerpunkt)
    this.root.add(this.body);
    this.shell = new THREE.Group();  // Modellkoordinaten der Karosserie
    this.body.add(this.shell);

    const def = CAR_BODIES[spec.model];
    const view = def.build(this.shell, spec);
    // Die Karosserie sitzt so, dass ihre Vorderachse über den Vorderrädern liegt
    // (der Ursprung von root ist der Schwerpunkt aus spec.cgToFront)
    this.shell.scale.setScalar(view.scale);
    this.shell.position.x = spec.cgToFront * WORLD_SCALE - view.axleFront * view.scale;
    const toBody = (p) => new THREE.Vector3(...p).multiplyScalar(view.scale).add(this.shell.position);
    this.eye = toBody(view.eye);
    this.look = toBody(view.look);
    this.hoodEye = toBody(view.hoodEye);
    this.hoodLook = toBody(view.hoodLook);
    this.hoodBackEye = toBody(view.hoodBackEye);
    this.hoodBackLook = toBody(view.hoodBackLook);

    this.buildWheels(spec, view.wheel);

    this.root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });

    // Innenraum erst nach dem Schattendurchlauf anlegen: er wirft keine Schatten
    this.interior = new THREE.Group();
    this.interior.visible = false;
    this.shell.add(this.interior);
    this.steeringWheel = null;
    view.buildInterior(this, this.interior);

    this.tmpQuat = new THREE.Quaternion();
  }

  /**
   * Räder an Drehpunkten am root (die Räder wanken nicht mit der Karosserie).
   * w: { z (Abstand zur Mitte), create(left) } — create liefert ein Rad mit
   * Achse entlang z, Außenseite +z (rechts) bzw. −z (links).
   */
  buildWheels(spec, w) {
    const R = spec.wheelRadius;
    // Reihenfolge wie in der Physik: vorne links, vorne rechts, hinten links, hinten rechts
    const xF = spec.cgToFront * WORLD_SCALE;
    const xR = -spec.cgToRear * WORLD_SCALE;
    this.wheels = [];
    this.frontPivots = [];
    for (const [x, z] of [[xF, -w.z], [xF, w.z], [xR, -w.z], [xR, w.z]]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, R, z);
      const wheel = new THREE.Group();
      wheel.add(w.create(z < 0));
      pivot.add(wheel);
      this.root.add(pivot);
      this.wheels.push(wheel);
      if (x > 0) this.frontPivots.push(pivot);
    }
  }

  /** Wanken/Nicken sofort zurücksetzen (nach Reset oder Neustart). */
  resetPose() {
    this.body.rotation.set(0, 0, 0);
  }

  setCockpitView(active) {
    this.interior.visible = active;
  }

  /** Augenpunkt des Fahrers und Blickziel in Weltkoordinaten. */
  cockpitView(eyeOut, lookOut, upOut) {
    this.root.updateMatrixWorld(true);
    this.body.localToWorld(eyeOut.copy(this.eye));
    this.body.localToWorld(lookOut.copy(this.look));
    this.body.getWorldQuaternion(this.tmpQuat);
    upOut.set(0, 1, 0).applyQuaternion(this.tmpQuat);
  }

  /** Motorhauben-Kamera (bzw. Heck-Kamera beim Rückblick) in Weltkoordinaten. */
  hoodView(back, eyeOut, lookOut, upOut) {
    this.root.updateMatrixWorld(true);
    this.body.localToWorld(eyeOut.copy(back ? this.hoodBackEye : this.hoodEye));
    this.body.localToWorld(lookOut.copy(back ? this.hoodBackLook : this.hoodLook));
    this.body.getWorldQuaternion(this.tmpQuat);
    upOut.set(0, 1, 0).applyQuaternion(this.tmpQuat);
  }

  /** Geometrien, Materialien und Texturen freigeben (beim Wechsel des Autos). */
  dispose() {
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    });
  }

  /** Überträgt den Zustand der Fahrphysik auf das Modell. */
  update(car, dt) {
    // Lage im Gelände: Höhe, Querneigung (rechts runter > 0), Längsneigung (Nase hoch > 0);
    // Euler-Reihenfolge YXZ wird im Konstruktor gesetzt
    this.root.position.set(car.x, car.z || 0, car.y);
    this.root.rotation.set(car.groundRoll || 0, -car.heading, car.groundPitch || 0);

    for (const p of this.frontPivots) p.rotation.y = -car.steerAngle;
    // Jedes Rad dreht mit seiner eigenen Drehzahl (Durchdrehen und Blockieren sichtbar)
    for (let i = 0; i < 4; i++) this.wheels[i].rotation.z -= car.wheelOmega[i] * dt;

    // Wanken und Nicken kommen aus dem Fahrwerksmodell, leicht verstärkt, damit
    // man die Bewegung auch aus der Verfolgerkamera sieht
    const g = CarModel.BODY_MOTION_GAIN;
    this.body.rotation.set(car.bodyRoll * g, 0, car.bodyPitch * g);

    // Das Lenkrad ist auch von außen durch die Scheiben sichtbar
    if (this.steeringWheel) this.steeringWheel.rotation.x = car.steerAngle * this.spec.steeringRatio;
  }
}

// Verstärkung der Karosseriebewegung in der Darstellung (Physik bleibt unverändert)
CarModel.BODY_MOTION_GAIN = 1.6;
