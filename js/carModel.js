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

    const paint = new THREE.MeshPhongMaterial({ color: 0xd7261e, shininess: 80, specular: 0x444444 });
    const white = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 60 });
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
    box(19, 1.6, W - 5, paint, -4, 23.6, 0);        // Dach
    box(L + 0.2, 0.4, 5, white, 0, 14.75, 0);       // Rallyestreifen Haube/Heck
    box(19.2, 0.4, 5, white, -4, 24.5, 0);          // Rallyestreifen Dach
    box(2, 6, W + 0.4, black, L / 2, 8, 0);         // Frontschürze
    box(2, 5, W + 0.4, black, -L / 2, 8, 0);        // Heckschürze

    // Heckspoiler
    box(5, 1.2, W - 1, paint, -L / 2 + 2, 21, 0);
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
        new THREE.PlaneGeometry(11, 7),
        new THREE.MeshBasicMaterial({ map: numberTex })
      );
      plate.position.set(-1, 10, side * (W / 2 + 0.05));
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
    for (const [x, z] of [[L * 0.3, -W / 2 + 1], [L * 0.3, W / 2 - 1], [-L * 0.32, -W / 2 + 1], [-L * 0.32, W / 2 - 1]]) {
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

    this.roll = 0;
    this.pitch = 0;
  }

  static numberTexture(text) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 80;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d7261e';
    ctx.fillRect(0, 0, 128, 80);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(64, 40, 44, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 43);
    return new THREE.CanvasTexture(c);
  }

  /** Überträgt den Zustand der Fahrphysik auf das Modell. */
  update(car, dt) {
    this.root.position.set(car.x, 0, car.y);
    this.root.rotation.y = -car.heading;

    for (const p of this.frontPivots) p.rotation.y = -car.steer * 0.45;
    for (const w of this.wheels) w.rotation.z -= (car.vF / CAR.wheelRadius) * dt;

    // Wanken in Kurven (Fliehkraft) und Nicken beim Beschleunigen/Bremsen
    const targetRoll = Utils.clamp(-car.yawRate * car.vF * 0.00011, -0.09, 0.09);
    const targetPitch = Utils.clamp(car.accelF * 0.00009, -0.05, 0.05);
    const k = 1 - Math.exp(-8 * dt);
    this.roll += (targetRoll - this.roll) * k;
    this.pitch += (targetPitch - this.pitch) * k;
    this.body.rotation.set(this.roll, 0, this.pitch);
  }
}
