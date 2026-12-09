'use strict';

/**
 * Karosserien der Autos, eingetragen von js/body*.js (Schlüssel = spec.model).
 * build(shell, spec) baut die Karosserie in die Gruppe shell und gibt die
 * Darstellungsdaten zurück: Maßstab der Koordinaten (scale), Lage der
 * Vorderachse im Modell (axleFront), Kamerapunkte (eye/look, hood…), Räder
 * (wheel) und den Innenraum (buildInterior). Kamerapunkte in Modellkoordinaten.
 */
const CAR_BODIES = {};

/**
 * 3D-Modell eines Autos: Karosserie aus CAR_BODIES, Räder, Cockpit.
 * Lokale Achsen: +X = vorne, +Y = oben, +Z = rechts. Fahrer sitzt links (−Z).
 * Alle Außenteile sind nur von außen sichtbar (FrontSide), daher sieht man aus
 * dem Cockpit durch die Karosserie hindurch nach draußen.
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
    this.gauges = [];
    this.steeringWheel = null;
    view.buildInterior(this, this.interior);

    this.tmpQuat = new THREE.Quaternion();
  }

  /**
   * Räder an Drehpunkten am root (die Räder wanken nicht mit der Karosserie).
   * w: { z (Abstand zur Mitte), create(left) } — create liefert ein Rad mit
   * Achse entlang z, Außenseite +z (rechts) bzw. −z (links). Ohne create
   * entstehen Räder aus Grundkörpern (siehe proceduralWheel).
   */
  buildWheels(spec, w) {
    const create = w.create || this.proceduralWheel(spec, w);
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
      wheel.add(create(z < 0));
      pivot.add(wheel);
      this.root.add(pivot);
      this.wheels.push(wheel);
      if (x > 0) this.frontPivots.push(pivot);
    }
  }

  /**
   * Rad aus Grundkörpern (Welt-Einheiten): Reifen als Drehkörper, Felge mit Speichen.
   * w: { halfWidth, rimRatio (Felgen- zu Reifenradius), spokes, rimColor }
   * Gibt create(left) für buildWheels zurück.
   */
  proceduralWheel(spec, w) {
    const G = CarGeometry;
    const R = spec.wheelRadius;
    const k = w.halfWidth / 2.55;   // Breite relativ zur Vorlage
    const s = R / 7;                // Radius relativ zur Vorlage
    const rimR = w.rimRatio * R;
    const rIn = rimR - 0.1 * s;
    // Reifenprofil (Vorlage: Radius 4,65 … 7, Breite ±2,55) mit runder Flanke, Achse entlang z
    const tireProfile = [
      [4.65, -1.4], [4.7, -2.3], [5.6, -2.55], [6.3, -2.5], [6.75, -2.2], [6.97, -1.6], [7.0, -0.8],
      [7.0, 0.8], [6.97, 1.6], [6.75, 2.2], [6.3, 2.5], [5.6, 2.55], [4.7, 2.3], [4.65, 1.4],
    ].map(([r, a]) => new THREE.Vector2(rIn + ((r - 4.65) / (7 - 4.65)) * (R - rIn), a * k));
    const tireGeo = new THREE.LatheGeometry(tireProfile, 24);
    tireGeo.rotateX(Math.PI / 2);
    // Felge mit Speichen (Aussparungen zwischen den Speichen)
    const rimShape = new THREE.Shape(G.circle(rimR, 28));
    const step = (Math.PI * 2) / w.spokes;
    const gap = Math.min(0.14, step * 0.15);
    for (let n = 0; n < w.spokes; n++) {
      const a = n * step;
      const pts = [];
      for (let i = 0; i <= 4; i++) {
        const t = a + gap + ((step - 2 * gap) * i) / 4;
        pts.push(new THREE.Vector2(Math.cos(t) * rimR * 0.82, Math.sin(t) * rimR * 0.82));
      }
      for (let i = 0; i <= 3; i++) {
        const t = a + step - 2 * gap - ((step - 4 * gap) * i) / 3;
        pts.push(new THREE.Vector2(Math.cos(t) * rimR * 0.36, Math.sin(t) * rimR * 0.36));
      }
      rimShape.holes.push(new THREE.Path(pts));
    }
    const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.5 * k, bevelEnabled: false, curveSegments: 1 });
    rimGeo.translate(0, 0, 0.9 * k);
    const discGeo = new THREE.CylinderGeometry(rimR - 0.25 * s, rimR - 0.25 * s, 0.4 * k, 24);
    discGeo.rotateX(Math.PI / 2);
    discGeo.translate(0, 0, -0.3 * k);
    const hubGeo = new THREE.CylinderGeometry(1.1 * s, 1.3 * s, 0.7 * k, 10);
    hubGeo.rotateX(Math.PI / 2);
    hubGeo.translate(0, 0, 1.6 * k);
    const tireMat = new THREE.MeshLambertMaterial({ color: 0x161616 });
    const rimMat = new THREE.MeshPhongMaterial({ color: w.rimColor, shininess: 90, specular: 0x555555 });
    const discMat = new THREE.MeshLambertMaterial({ color: 0x2e2e2e });

    return (left) => {
      const wheel = new THREE.Group();
      wheel.add(new THREE.Mesh(tireGeo, tireMat));
      wheel.add(new THREE.Mesh(discGeo, discMat));
      // Felgenseite zeigt nach außen
      const face = new THREE.Group();
      face.add(new THREE.Mesh(rimGeo, rimMat));
      face.add(new THREE.Mesh(hubGeo, rimMat));
      if (left) face.rotation.y = Math.PI;
      wheel.add(face);
      return wheel;
    };
  }

  /**
   * Lenkrad für das Cockpit: Kranz mit Speichen, das sich um die Lenksäule dreht.
   * pos/tilt in Modellkoordinaten, size: Radius des Kranzes.
   */
  addSteeringWheel(parent, pos, tilt, size, rimMat, markMat, hubMat) {
    const holder = new THREE.Group();
    holder.position.set(...pos);
    holder.rotation.z = tilt;   // Lenksäule steigt zum Fahrer hin an
    parent.add(holder);
    const spin = new THREE.Group();
    holder.add(spin);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(size, size * 0.15, 8, 28), rimMat);
    rim.rotation.y = Math.PI / 2;
    spin.add(rim);
    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(size * 0.22, size * 0.27, size * 1.9), hubMat);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(size * 0.22, size, size * 0.27), hubMat);
    spokeB.position.y = -size * 0.5;
    const mark = new THREE.Mesh(new THREE.BoxGeometry(size * 0.27, size * 0.32, size * 0.32), markMat);
    mark.position.y = size * 0.98;
    spin.add(spokeA, spokeB, mark);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.27, size * 0.27, size * 2.3, 8), hubMat);
    column.rotation.z = Math.PI / 2;
    column.position.x = size * 1.15;
    holder.add(column);
    this.steeringWheel = spin;
  }

  /** Rundinstrument mit Zeiger, zum Fahrer (−X) gedreht. Reihenfolge: Drehzahl, Tempo. */
  addGauge(parent, pos, size) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(size, 20), new THREE.MeshBasicMaterial({ color: 0xe4e0d4 }));
    face.position.set(...pos);
    face.rotation.y = -Math.PI / 2;
    parent.add(face);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(size * 0.1, size * 0.9, size * 0.2),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
    needle.geometry.translate(0, size * 0.4, 0);
    const pivot = new THREE.Group();
    pivot.position.set(pos[0] - size * 0.1, pos[1], pos[2]);
    pivot.add(needle);
    parent.add(pivot);
    this.gauges.push(pivot);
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

  /** Startnummer als Canvas-Textur (Rahmenfarbe frame). */
  static numberTexture(text, frame) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 80;
    const ctx = c.getContext('2d');
    ctx.fillStyle = frame;
    ctx.fillRect(0, 0, 128, 80);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 7, 114, 66);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 43);
    return new THREE.CanvasTexture(c);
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

    // Das Lenkrad kann auch von außen sichtbar sein (Modell mit Innenraum)
    if (this.steeringWheel) this.steeringWheel.rotation.x = car.steerAngle * this.spec.steeringRatio;
    if (this.interior.visible) {
      // Zeiger laufen von links unten (−135°) im Uhrzeigersinn nach rechts unten
      // Drehzahlmesser bis zum nächsten vollen Tausender über dem Begrenzer, Tacho bis 240 km/h
      const rpmScale = Math.ceil(this.spec.maxRpm / 1000) * 1000;
      if (this.gauges[0]) this.gauges[0].rotation.x = -2.35 + Utils.clamp(car.rpm / rpmScale, 0, 1) * 4.7;
      if (this.gauges[1]) this.gauges[1].rotation.x = -2.35 + Utils.clamp(car.kmh / 240, 0, 1) * 4.7;
    }
  }
}

// Verstärkung der Karosseriebewegung in der Darstellung (Physik bleibt unverändert)
CarModel.BODY_MOTION_GAIN = 1.6;
