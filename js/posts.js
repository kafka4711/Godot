'use strict';

const POST = {
  width: 2.5,           // Welt-Einheiten
  height: 14,
  hitRadius: 1.5,       // Kollisionsradius des Pfostens
  speedLoss: 0.985,     // Anteil der Geschwindigkeit, der dem Auto pro Treffer bleibt
  bounce: 0.3,
  groundFriction: 0.7,
  restSpeed: 8,         // darunter bleibt ein Pfosten liegen (Einheiten/s)
  sink: 1.5,            // so tief steckt ein Pfosten im Boden (> Absenkung TERRAIN.roadDip)
};

/**
 * Rot-weiße Leitpfosten, die beim Anfahren umgeworfen werden.
 * Jeder Pfosten ist eine Instanz zweier InstancedMeshes (Pfosten und Kappe).
 * Positionen beziehen sich auf den Mittelpunkt des Pfostens.
 */
class MarkerPosts {
  /**
   * @param spots   Liste von {x, z} (Fußpunkte)
   * @param groundAt Funktion (x, z) → Bodenhöhe in Welt-Einheiten
   */
  constructor(scene, spots, groundAt = () => 0) {
    this.groundAt = groundAt;
    this.posts = spots.map((s) => ({
      baseX: s.x,
      baseZ: s.z,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      spin: new THREE.Vector3(),
      restQuat: new THREE.Quaternion(),
      state: 'standing',
    }));

    const postGeo = new THREE.BoxGeometry(POST.width, POST.height, POST.width);
    const capGeo = new THREE.BoxGeometry(POST.width + 0.2, 3, POST.width + 0.2);
    capGeo.translate(0, POST.height / 2 - 2, 0);
    this.postMesh = new THREE.InstancedMesh(postGeo, new THREE.MeshLambertMaterial({ color: 0xf4f4f4 }), spots.length);
    this.capMesh = new THREE.InstancedMesh(capGeo, new THREE.MeshLambertMaterial({ color: 0xd7261e }), spots.length);
    for (const mesh of [this.postMesh, this.capMesh]) {
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
    }

    this.matrix = new THREE.Matrix4();
    this.one = new THREE.Vector3(1, 1, 1);
    this.tmpQuat = new THREE.Quaternion();
    this.tmpVec = new THREE.Vector3();
    this.reset();
  }

  /** Alle Pfosten wieder aufstellen (Neustart). */
  reset() {
    for (const p of this.posts) {
      p.state = 'standing';
      p.pos.set(p.baseX, this.groundAt(p.baseX, p.baseZ) + POST.height / 2 - POST.sink, p.baseZ);
      p.vel.set(0, 0, 0);
      p.spin.set(0, 0, 0);
      p.quat.identity();
    }
    this.posts.forEach((p, i) => this.writeMatrix(p, i));
    this.flagUpdate();
  }

  writeMatrix(p, i) {
    this.matrix.compose(p.pos, p.quat, this.one);
    this.postMesh.setMatrixAt(i, this.matrix);
    this.capMesh.setMatrixAt(i, this.matrix);
  }

  flagUpdate() {
    this.postMesh.instanceMatrix.needsUpdate = true;
    this.capMesh.instanceMatrix.needsUpdate = true;
  }

  /** Prüft Treffer durch das Auto und bewegt umfallende Pfosten. */
  update(dt, car) {
    let changed = false;
    const reach = car.spec.radius + POST.hitRadius;
    const gravity = GRAVITY * WORLD_SCALE;

    this.posts.forEach((p, i) => {
      if (p.state === 'standing') {
        const dx = p.pos.x - car.x;
        const dz = p.pos.z - car.y;
        const d2 = dx * dx + dz * dz;
        if (d2 > reach * reach || car.speed < 5) return;
        this.knock(p, car, dx, dz, Math.sqrt(d2) || 1);
        car.vx *= POST.speedLoss;
        car.vy *= POST.speedLoss;
      }
      if (p.state === 'down') return;

      // Flugphase: Schwerkraft, Drehung, Aufprall auf den Boden
      p.vel.y -= gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const angle = p.spin.length() * dt;
      if (angle > 0) {
        this.tmpQuat.setFromAxisAngle(this.tmpVec.copy(p.spin).normalize(), angle);
        p.quat.premultiply(this.tmpQuat);
      }

      const lyingY = this.groundAt(p.pos.x, p.pos.z) + POST.width / 2;
      if (p.pos.y <= lyingY) {
        p.pos.y = lyingY;
        if (p.vel.y < 0) p.vel.y = -p.vel.y * POST.bounce;
        p.vel.x *= POST.groundFriction;
        p.vel.z *= POST.groundFriction;
        p.spin.multiplyScalar(POST.groundFriction);
        // am Boden langsam in die liegende Lage drehen
        p.quat.slerp(p.restQuat, Math.min(1, 10 * dt));
        if (p.vel.length() < POST.restSpeed) {
          p.state = 'down';
          p.quat.copy(p.restQuat);
          p.vel.set(0, 0, 0);
        }
      }
      this.writeMatrix(p, i);
      changed = true;
    });

    if (changed) this.flagUpdate();
  }

  knock(p, car, dx, dz, dist) {
    p.state = 'flying';
    const nx = dx / dist;
    const nz = dz / dist;
    const speed = car.speed;
    // Etwas schneller als das Auto nach vorn, dazu seitlich weg und nach oben
    p.vel.set(car.vx * 1.05 + nx * 40, 40 + speed * 0.12, car.vy * 1.05 + nz * 40);
    // Kippen um eine waagerechte Achse quer zur Flugrichtung
    const ax = -p.vel.z;
    const az = p.vel.x;
    const len = Math.hypot(ax, az) || 1;
    const spinRate = 6 + speed * 0.02;
    p.spin.set((ax / len) * spinRate, (Math.random() - 0.5) * 4, (az / len) * spinRate);
    // Liegende Endlage: 90° um dieselbe Achse gekippt, liegt also in Flugrichtung
    p.restQuat.setFromAxisAngle(this.tmpVec.set(ax / len, 0, az / len), Math.PI / 2);
    p.pos.y += 0.5;
  }
}
