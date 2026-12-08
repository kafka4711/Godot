'use strict';

/**
 * 3D-Modell des Rallyeautos aus einfachen Grundkörpern.
 * Lokale Achsen: +X = vorne, +Y = oben, +Z = rechts.
 */
class CarModel {
  constructor() {
    this.root = new THREE.Group();   // Position und Fahrtrichtung
    this.body = new THREE.Group();   // Karosserie (wankt und nickt)
    this.root.add(this.body);

    const L = CAR.length;
    const W = CAR.width;
    const R = CAR.wheelRadius;

    // Klassische Gruppe-B-Lackierung: weiße Grundfarbe mit gelben und grauen Streifen
    const paint = new THREE.MeshPhongMaterial({ color: 0xf4f4f0, shininess: 80, specular: 0x444444 });
    const yellow = new THREE.MeshPhongMaterial({ color: 0xf2c21b, shininess: 70, specular: 0x333333 });
    const grey = new THREE.MeshPhongMaterial({ color: 0x6b7177, shininess: 60, specular: 0x333333 });
    const glass = new THREE.MeshPhongMaterial({ color: 0x1d2b3a, shininess: 120, specular: 0x8899aa });
    const black = new THREE.MeshLambertMaterial({ color: 0x151515 });
    const light = new THREE.MeshBasicMaterial({ color: 0xfff6b0 });
    const tail = new THREE.MeshBasicMaterial({ color: 0xff2a1a });

    const box = (w, h, d, mat, x, y, z, parent = this.body) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    // Karosserie
    box(L, 9, W, paint, 0, 10, 0);                 // Unterbau
    box(L * 0.32, 3, W - 2, paint, L * 0.3, 15.2, 0);  // Motorhaube (leicht erhöht)
    box(22, 9, W - 4, glass, -3, 18.5, 0);          // Fahrgastzelle mit Scheiben
    box(19, 1.6, W - 5, grey, -4, 23.6, 0);         // Dach (grau)
    box(L + 0.3, 3.2, W + 0.3, yellow, 0, 8, 0);    // gelbes Band unten rundum
    box(L + 0.3, 1.2, W + 0.3, grey, 0, 10.3, 0);   // graue Zierlinie darüber
    box(L * 0.32 + 0.2, 0.4, 6, yellow, L * 0.3, 16.9, 0);  // Haubenstreifen gelb
    for (const z of [-3.6, 3.6]) {
      box(L * 0.32 + 0.2, 0.42, 1.2, grey, L * 0.3, 16.9, z); // graue Kanten
    }
    box(19.2, 0.4, 6, yellow, -4, 24.5, 0);         // Dachstreifen gelb
    box(2, 6, W + 0.4, black, L / 2, 8, 0);         // Frontschürze
    box(2, 5, W + 0.4, black, -L / 2, 8, 0);        // Heckschürze

    // Heckspoiler (gelb)
    box(5, 1.2, W - 1, yellow, -L / 2 + 2, 21, 0);
    box(2, 6, 1.2, black, -L / 2 + 2, 17.5, -7);
    box(2, 6, 1.2, black, -L / 2 + 2, 17.5, 7);

    // Scheinwerfer, Zusatzscheinwerfer und Rücklichter
    box(1, 3, 5, light, L / 2 + 0.2, 11.5, -7.5);
    box(1, 3, 5, light, L / 2 + 0.2, 11.5, 7.5);
    for (const z of [-4.5, 4.5]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 1.5, 12), light);
      lamp.rotation.z = Math.PI / 2;
      lamp.position.set(L / 2 + 1.2, 13.5, z);
      this.body.add(lamp);
    }
    box(1, 2.5, 5, tail, -L / 2 - 0.2, 12, -8);
    box(1, 2.5, 5, tail, -L / 2 - 0.2, 12, 8);

    // Startnummern an beiden Seiten
    const numberTex = CarModel.numberTexture('7');
    for (const side of [-1, 1]) {
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 5),
        new THREE.MeshBasicMaterial({ map: numberTex })
      );
      plate.position.set(-0.5, 11.4, side * (W / 2 + 0.25));
      plate.rotation.y = side === 1 ? 0 : Math.PI;
      this.body.add(plate);
    }

    // Räder: Drehpunkte am root (sie wanken nicht mit der Karosserie)
    const tireGeo = new THREE.CylinderGeometry(R, R, 5, 18);
    tireGeo.rotateX(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(R * 0.55, R * 0.55, 5.3, 8);
    hubGeo.rotateX(Math.PI / 2);
    const hubMat = new THREE.MeshPhongMaterial({ color: 0xc8c8c8, shininess: 90 });

    this.wheels = [];
    this.frontPivots = [];
    // Radstand 2224 mm im Weltmaßstab, Schwerpunkt wie in CAR.cgToFront
    const xF = CAR.cgToFront * WORLD_SCALE;
    const xR = -(CAR.wheelbase - CAR.cgToFront) * WORLD_SCALE;
    for (const [x, z] of [[xF, -W / 2 + 1], [xF, W / 2 - 1], [xR, -W / 2 + 1], [xR, W / 2 - 1]]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, R, z);
      const wheel = new THREE.Group();
      wheel.add(new THREE.Mesh(tireGeo, black));
      wheel.add(new THREE.Mesh(hubGeo, hubMat));
      pivot.add(wheel);
      this.root.add(pivot);
      this.wheels.push(wheel);
      if (x > 0) this.frontPivots.push(pivot);
    }

    this.root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });

    // Innenraum erst nach dem Schattendurchlauf anlegen: er wirft keine Schatten
    this.buildInterior(yellow, black);

    this.roll = 0;
    this.pitch = 0;
    this.tmpQuat = new THREE.Quaternion();
  }

  /**
   * Cockpit für die First-Person-Ansicht. Fahrer sitzt links (lokal −Z).
   * Die Fahrgastzelle ist von innen unsichtbar (Rückseiten werden nicht
   * gezeichnet), daher reicht es, Armaturenbrett, Lenkrad, A-Säulen und
   * Überrollkäfig hinzuzufügen.
   */
  buildInterior(paint, black) {
    const interior = new THREE.Group();
    interior.visible = false;
    this.body.add(interior);
    this.interior = interior;

    const dash = new THREE.MeshLambertMaterial({ color: 0x2a2a2a });
    const cage = new THREE.MeshPhongMaterial({ color: 0xd8d8d8, shininess: 70 });
    const add = (geo, mat, x, y, z, parent = interior) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    // Armaturenbrett mit Hutze über den Instrumenten
    add(new THREE.BoxGeometry(4, 3, 19), dash, 7, 16, 0);
    add(new THREE.BoxGeometry(3, 1.6, 6), dash, 6.6, 18.1, -4.5);

    // Instrumente (Drehzahlmesser und Tacho) als Kreisflächen, zum Fahrer gedreht
    this.gauges = [];
    for (const z of [-6, -3]) {
      const face = add(new THREE.CircleGeometry(1.1, 20),
        new THREE.MeshBasicMaterial({ color: 0x111111 }), 4.95, 16.9, z);
      face.rotation.y = -Math.PI / 2;
      const needle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1, 0.12),
        new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
      needle.geometry.translate(0, 0.45, 0);
      const pivot = new THREE.Group();
      pivot.position.set(4.9, 16.9, z);
      pivot.add(needle);
      interior.add(pivot);
      this.gauges.push(pivot);
    }

    // A-Säulen (leicht nach hinten geneigt)
    for (const z of [-9.4, 9.4]) {
      const pillar = add(new THREE.BoxGeometry(1.2, 9.5, 1.2), black, 6.2, 18.8, z);
      pillar.rotation.z = 0.45;
    }
    // Rahmen oben an der Windschutzscheibe
    add(new THREE.BoxGeometry(1.2, 1.2, 19.5), black, 4.2, 22.9, 0);

    // Innenspiegel
    add(new THREE.BoxGeometry(0.6, 1.3, 4), dash, 3.8, 21.8, 0);
    add(new THREE.BoxGeometry(0.3, 1.1, 3.6), new THREE.MeshBasicMaterial({ color: 0x9fb4c8 }), 3.45, 21.8, 0);

    // Überrollkäfig
    for (const z of [-9, 9]) add(new THREE.BoxGeometry(18.2, 0.8, 0.8), cage, -4.9, 22.6, z);
    add(new THREE.BoxGeometry(0.8, 0.8, 18), cage, -13, 22.6, 0);
    const diag = add(new THREE.BoxGeometry(0.8, 0.8, 24), cage, -13, 18.6, 0);
    diag.rotation.x = 0.35;

    // Lenkrad: Neigung (tilt) → Drehung um die Lenksäule (spin)
    const tilt = new THREE.Group();
    tilt.position.set(2.2, 16.3, -4.5);
    tilt.rotation.z = -0.35;   // Lenksäule steigt zum Fahrer hin an
    interior.add(tilt);
    const spin = new THREE.Group();
    tilt.add(spin);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3, 0.42, 8, 28), black);
    rim.rotation.y = Math.PI / 2;
    spin.add(rim);
    add(new THREE.BoxGeometry(0.6, 0.7, 5.6), dash, 0, 0, 0, spin);       // Querspeiche
    add(new THREE.BoxGeometry(0.6, 3, 0.7), dash, 0, -1.5, 0, spin);      // untere Speiche
    add(new THREE.BoxGeometry(0.7, 0.8, 0.8), paint, 0, 2.95, 0, spin);   // Markierung oben
    add(new THREE.CylinderGeometry(0.6, 0.6, 6, 8), dash, 3, 0, 0, tilt).rotation.z = Math.PI / 2;
    this.steeringWheel = spin;
  }

  /** Wanken/Nicken sofort zurücksetzen (nach Reset oder Neustart). */
  resetPose() {
    this.roll = 0;
    this.pitch = 0;
    this.body.rotation.set(0, 0, 0);
  }

  setCockpitView(active) {
    this.interior.visible = active;
  }

  /** Augenpunkt des Fahrers und Blickziel in Weltkoordinaten. */
  cockpitView(eyeOut, lookOut, upOut) {
    this.root.updateMatrixWorld(true);
    this.body.localToWorld(eyeOut.copy(CarModel.EYE));
    this.body.localToWorld(lookOut.copy(CarModel.LOOK));
    this.body.getWorldQuaternion(this.tmpQuat);
    upOut.set(0, 1, 0).applyQuaternion(this.tmpQuat);
  }

  static numberTexture(text) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 80;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f2c21b';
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
    // Auf dem Gelände: Höhe, dann Gieren → Wanken → Nicken (Euler-Reihenfolge YXZ)
    this.root.rotation.order = 'YXZ';
    this.root.position.set(car.x, car.z || 0, car.y);
    this.root.rotation.set(car.groundRoll || 0, -car.heading, car.groundPitch || 0);

    for (const p of this.frontPivots) p.rotation.y = -car.steerAngle;
    // Räder drehen beim Durchdrehen sichtbar schneller
    const spin = car.wheelspin ? Math.max(Math.abs(car.vF), 250) * Math.sign(car.vF || 1) : car.vF;
    for (const w of this.wheels) w.rotation.z -= (spin / CAR.wheelRadius) * dt;

    // Wanken in Kurven (Querbeschleunigung) und Nicken beim Beschleunigen/Bremsen,
    // jeweils ca. 0,01 rad pro m/s²
    const latAccel = (car.yawRate * car.vF) / WORLD_SCALE;
    const targetRoll = Utils.clamp(-latAccel * 0.01, -0.09, 0.09);
    const targetPitch = Utils.clamp((car.accelF / WORLD_SCALE) * 0.006, -0.05, 0.05);
    const k = 1 - Math.exp(-8 * dt);
    this.roll += (targetRoll - this.roll) * k;
    this.pitch += (targetPitch - this.pitch) * k;
    this.body.rotation.set(this.roll, 0, this.pitch);

    if (this.interior.visible) {
      this.steeringWheel.rotation.x = car.steerAngle * CAR.steeringRatio;
      // Zeiger laufen von links unten (−135°) im Uhrzeigersinn nach rechts unten
      // Drehzahlmesser bis 9000/min, Tacho bis 240 km/h
      this.gauges[0].rotation.x = -2.35 + Utils.clamp(car.rpm / 9000, 0, 1) * 4.7;
      this.gauges[1].rotation.x = -2.35 + Utils.clamp(car.kmh / 240, 0, 1) * 4.7;
    }
  }
}

// Augenpunkt (Kopf des Fahrers) und Blickziel, lokal zur Karosserie
CarModel.EYE = new THREE.Vector3(-3.5, 21.3, -4.5);
CarModel.LOOK = new THREE.Vector3(80, 16.5, -4.5);
