'use strict';

/**
 * Streckendeko: Zuschauer, Absperrband, Richtungstafeln, Strohballen,
 * Pavillons, Felsen und Büsche. Maße in Welt-Einheiten (1 m = 10,5), Abstände
 * „off“ seitlich von der Mittellinie der Strecke.
 */
const SCENERY = {
  seed: 9001,
  // Zuschauer
  tapeOffset: 122,         // Absperrband (hinter den Leitpfosten bei ca. 115)
  tapeSpacing: 24,         // Abstand der Pfähle
  tapeTolerance: 8,        // so viel näher an der Piste darf ein Pfahl stehen (enge Kurven)
  crowdNear: 129,          // erste Reihe
  rowGap: 8,               // Abstand der Reihen
  rows: 3,
  personSpacing: 6.5,      // Abstand in der Reihe
  crowdDensity: 0.7,       // Anteil der besetzten Plätze
  personRadius: 3.2,       // Kollisionsradius
  cheerDistance: 520,      // ab diesem Abstand zum Auto jubeln die Zuschauer
  cheerRate: 9,            // Hüpfen (rad/s)
  jumpHeight: 3.2,
  // Zuschauer auf der Piste: springen vor dem Auto zurück hinter das Band
  straysPerCrowd: [1, 3],  // so viele je Gruppe (von, bis)
  strayOffset: [30, 95],   // seitlicher Abstand von der Mittellinie (Pistenrand bei 75)
  fleeDistance: 260,       // spätestens bei diesem Abstand zum Auto springen sie weg
  fleeTime: 1.6,           // … bzw. so viele Sekunden, bevor das Auto bei ihnen ist
  fleeSpeed: 120,          // Tempo beim Wegspringen
  fleeHop: 45,             // Weite eines Sprungs
  fleeArc: 14,             // Sprunghöhe (über das Absperrband)
  returnDistance: 1400,    // erst wenn das Auto so weit weg ist, gehen sie zurück auf die Piste
  returnDelay: 4,          // … und frühestens nach so vielen Sekunden
  walkSpeed: 14,           // Gehtempo zurück
  // Kurven: Tafeln und Strohballen außen, Zuschauer innen
  cornerWindow: 8,         // Richtungsänderung gemessen über ± so viele Stützpunkte
  cornerMinTurn: 0.4,      // ab dieser Richtungsänderung (rad) gilt es als enge Kurve
  cornerSpacing: 45,       // Mindestabstand zweier Kurven (Stützpunkte)
  cornerCount: 6,
  gateClearance: 14,       // keine Kurvendeko so nah an Start und Checkpoints (Stützpunkte)
  signOffset: 132,
  baleOffset: 119,
  baleRadius: 7.5,
  // Pavillons, Felsen, Büsche
  tentOffset: 190,
  tentSize: 32,
  rockCount: 170,
  bushCount: 260,
  scatterNear: 175,
  scatterFar: 900,
  jackets: [0xd62f2f, 0x2f6fd6, 0xf2c21b, 0x2a9d4b, 0xf07c1e, 0xffffff, 0x222222, 0x7b3fb5, 0x3fb5b0, 0xe85c9a],
  pants: [0x23304a, 0x2b2b2b, 0x4a3b2b, 0x3c4a5a, 0x1d2a3a],
  skins: [0xf1c7a5, 0xe0ac85, 0xc68a62, 0x8d5a3b, 0xf5d5bd],
  tents: [0xd62f2f, 0x2f6fd6, 0xf2c21b, 0xffffff],
};

/** Baut die Deko entlang der Strecke und animiert die Zuschauer. */
class TrackScenery {
  constructor(scene, track, terrain, blockers) {
    this.scene = scene;
    this.track = track;
    this.terrain = terrain;
    this.rand = Utils.seededRandom(SCENERY.seed);
    this.colliders = [];
    // Belegte Kreise (Bäume, Torpfosten, Deko), damit nichts ineinander steht
    this.occupied = track.trees.map((t) => ({ x: t.x, y: t.y, r: t.r }))
      .concat(blockers.map((b) => ({ x: b.x, y: b.y, r: b.r + 4 })));

    const corners = this.findCorners();
    this.people = [];
    this.tape = [];
    this.tentSpots = [];

    // Zuschauer an Start/Ziel (beide Seiten), an den Checkpoints und innen in den Kurven
    const N = track.N;
    this.addCrowd(N - 22, N - 4, 1, true);
    this.addCrowd(N - 22, N - 4, -1, true);
    this.addCrowd(6, 20, 1, false);
    track.checkpoints.forEach((cp, i) => this.addCrowd(cp + 4, cp + 16, i % 2 ? 1 : -1, true));
    for (const c of corners) this.addCrowd(c.index - 7, c.index + 7, c.inside, c.index % 2 === 0);

    this.buildPeople();
    this.buildTape();
    this.buildCornerDeco(corners);
    this.buildTents();
    this.buildScatter();
  }

  // ---------------------------------------------------------------- Platzierung

  /** Engste Kurven: Index, Innenseite (+1 rechts, −1 links), Richtungsänderung. */
  findCorners() {
    const { track } = this;
    const S = SCENERY;
    const N = track.N;
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const gates = [0, ...track.checkpoints];
    const idxDist = (a, b) => Math.min(Math.abs(a - b), N - Math.abs(a - b));
    const candidates = [];
    for (let i = 0; i < N; i++) {
      const turn = wrap(track.directionAt(i + S.cornerWindow) - track.directionAt(i - S.cornerWindow));
      if (Math.abs(turn) >= S.cornerMinTurn) candidates.push({ index: i, turn });
    }
    candidates.sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn));
    const corners = [];
    for (const c of candidates) {
      if (corners.length >= S.cornerCount) break;
      if (gates.some((g) => idxDist(g, c.index) < S.gateClearance)) continue;
      if (corners.some((k) => idxDist(k.index, c.index) < S.cornerSpacing)) continue;
      // Rechtskurve (Winkel wächst): innen ist rechts
      corners.push({ index: c.index, turn: c.turn, inside: c.turn > 0 ? 1 : -1 });
    }
    return corners;
  }

  /**
   * Punkte entlang der Strecke von Index i0 bis i1 im Abstand spacing, seitlich
   * um off versetzt (side +1 = rechts). fn(x, y, dir) für jeden Punkt.
   */
  alongTrack(i0, i1, side, off, spacing, fn) {
    const { track } = this;
    const N = track.N;
    let carry = 0;
    for (let j = i0; j < i1; j++) {
      const a = track.points[((j % N) + N) % N];
      const b = track.points[(((j + 1) % N) + N) % N];
      const na = track.normalAt(((j % N) + N) % N);
      const nb = track.normalAt((((j + 1) % N) + N) % N);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const dir = Math.atan2(b.y - a.y, b.x - a.x);
      for (let u = carry; u < len; u += spacing) {
        const t = u / len;
        const nx = na.x + (nb.x - na.x) * t;
        const ny = na.y + (nb.y - na.y) * t;
        const nl = Math.hypot(nx, ny) || 1;
        fn(a.x + (b.x - a.x) * t + (nx / nl) * off * side, a.y + (b.y - a.y) * t + (ny / nl) * off * side, dir);
        carry = u + spacing - len;
      }
      if (carry < 0) carry = 0;
    }
  }

  /** Frei, wenn der Kreis (x, y, r) nichts Belegtes berührt und weit genug von der Piste weg ist. */
  isFree(x, y, r, minTrackDist) {
    if (this.track.nearest(x, y).dist < minTrackDist) return false;
    return !this.occupied.some((o) => (o.x - x) ** 2 + (o.y - y) ** 2 < (o.r + r) ** 2);
  }

  occupy(x, y, r, collide) {
    this.occupied.push({ x, y, r });
    if (collide) this.colliders.push({ x, y, r });
  }

  /** Zuschauergruppe mit Absperrband; tent: Pavillon dahinter, falls Platz ist. */
  addCrowd(i0, i1, side, tent) {
    const S = SCENERY;
    const rand = this.rand;
    const before = this.people.length;
    for (let row = 0; row < S.rows; row++) {
      const off = S.crowdNear + row * S.rowGap;
      this.alongTrack(i0, i1, side, off, S.personSpacing, (x, y) => {
        if (rand() > S.crowdDensity) return;
        x += (rand() - 0.5) * 3;
        y += (rand() - 0.5) * 3;
        if (!this.isFree(x, y, S.personRadius, S.crowdNear - 6)) return;
        this.occupy(x, y, S.personRadius, true);
        this.people.push(this.newPerson(x, y));
      });
    }
    if (this.people.length === before) return;
    // Zuschauer schauen zur Mittellinie
    for (let k = before; k < this.people.length; k++) {
      const p = this.people[k];
      const n = this.track.points[this.track.nearest(p.x, p.y).index];
      p.facing = Math.atan2(n.y - p.y, n.x - p.x);
      p.rot = p.facing;
    }
    this.addStrays(i0, i1, side);
    // Absperrband: Pfähle vor der Gruppe. Innen in engen Kurven springen die
    // versetzten Punkte; dort das Band unterbrechen, damit es nie über die Piste läuft.
    let run = [];
    const minDist = S.tapeOffset - S.tapeTolerance;
    this.alongTrack(i0, i1, side, S.tapeOffset, S.tapeSpacing, (x, y) => {
      const last = run[run.length - 1];
      const ok = this.track.nearest(x, y).dist >= minDist;
      const jump = last && Math.hypot(x - last.x, y - last.y) > 1.6 * S.tapeSpacing;
      const midOk = !last || this.track.nearest((x + last.x) / 2, (y + last.y) / 2).dist >= minDist;
      if (!ok || jump || !midOk) {
        if (run.length > 1) this.tape.push(run);
        run = [];
      }
      if (ok) run.push({ x, y });
    });
    if (run.length > 1) this.tape.push(run);
    if (tent) this.tentSpots.push({ i: Math.round((i0 + i1) / 2), side });
  }

  /** Neuer Zuschauer an (x, y) mit zufälligem Aussehen. */
  newPerson(x, y) {
    const S = SCENERY;
    const rand = this.rand;
    return {
      x, y,
      facing: 0,
      phase: rand() * Math.PI * 2,
      rate: S.cheerRate * (0.8 + rand() * 0.4),
      height: 0.9 + rand() * 0.2,
      jacket: S.jackets[Math.floor(rand() * S.jackets.length)],
      pants: S.pants[Math.floor(rand() * S.pants.length)],
      skin: S.skins[Math.floor(rand() * S.skins.length)],
      cheer: 0,
      rot: 0,
    };
  }

  /**
   * Einzelne Zuschauer auf der Piste vor der Gruppe. Jeder hat einen freien
   * Platz hinter der letzten Reihe (home), auf den er vor dem Auto springt.
   * Sie sind keine Hindernisse: Sie springen rechtzeitig weg.
   */
  addStrays(i0, i1, side) {
    const S = SCENERY;
    const rand = this.rand;
    const { track } = this;
    const N = track.N;
    const [lo, hi] = S.straysPerCrowd;
    const count = lo + Math.floor(rand() * (hi - lo + 1));
    for (let n = 0; n < count; n++) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const j = ((Math.floor(i0 + rand() * (i1 - i0)) % N) + N) % N;
        const c = track.points[j];
        const nn = track.normalAt(j);
        const off = S.strayOffset[0] + rand() * (S.strayOffset[1] - S.strayOffset[0]);
        const back = S.crowdNear + S.rows * S.rowGap + rand() * 4;
        const hx = c.x + nn.x * back * side + (rand() - 0.5) * 6;
        const hy = c.y + nn.y * back * side + (rand() - 0.5) * 6;
        if (!this.isFree(hx, hy, S.personRadius, S.crowdNear - 6)) continue;
        this.occupy(hx, hy, S.personRadius, false);
        const p = this.newPerson(c.x + nn.x * off * side, c.y + nn.y * off * side);
        // Auf der Piste schauen sie den kommenden Autos entgegen
        p.road = { x: p.x, y: p.y, facing: track.directionAt(j) + Math.PI };
        p.home = { x: hx, y: hy, facing: Math.atan2(c.y - hy, c.x - hx) };
        p.state = 'road';
        p.facing = p.rot = p.road.facing;
        p.idle = 0;
        this.people.push(p);
        break;
      }
    }
  }

  /** Neues Rennen: alle Zuschauer von der Piste wieder auf ihren Platz auf der Piste. */
  reset() {
    if (!this.personMeshes) return;
    this.people.forEach((p, i) => {
      if (p.state) {
        p.state = 'road';
        p.x = p.road.x;
        p.y = p.road.y;
        p.facing = p.rot = p.road.facing;
        p.idle = 0;
        p.ground = this.terrain.heightAt(p.x, p.y);
      }
      p.cheer = 0;
      if (p.state) this.writePerson(p, i, 0, 0);
    });
    for (const m of this.personMeshes) m.instanceMatrix.needsUpdate = true;
  }

  /** Bewegung zum Ziel to starten (state: 'flee' springen, 'return' gehen). */
  startMove(p, to, speed, state) {
    const d = Math.hypot(to.x - p.x, to.y - p.y);
    p.from = { x: p.x, y: p.y };
    p.to = to;
    p.t = 0;
    p.duration = Math.max(0.3, d / speed);
    p.hops = Math.max(1, Math.round(d / SCENERY.fleeHop));
    p.state = state;
  }

  /**
   * Zuschauer von der Piste: springt weg, wenn das Auto kommt, und geht später
   * zurück. Gibt null zurück, wenn er wie die anderen jubeln soll, sonst ob
   * sich etwas geändert hat.
   */
  updateStray(p, i, dt, car) {
    const S = SCENERY;
    const dist = Math.hypot(car.x - p.x, car.y - p.y);
    const danger = dist < Math.max(S.fleeDistance, car.speed * S.fleeTime);
    if (danger && (p.state === 'road' || p.state === 'return')) this.startMove(p, p.home, S.fleeSpeed, 'flee');

    if (p.state === 'flee' || p.state === 'return') {
      p.t += dt;
      const f = Math.min(1, p.t / p.duration);
      p.x = p.from.x + (p.to.x - p.from.x) * f;
      p.y = p.from.y + (p.to.y - p.from.y) * f;
      p.ground = this.terrain.heightAt(p.x, p.y);
      p.rot = Math.atan2(p.to.y - p.from.y, p.to.x - p.from.x);
      let lift = 0;
      let arms = 0;
      if (p.state === 'flee') {
        // in großen Sätzen, Arme hoch
        lift = S.fleeArc * Math.abs(Math.sin(Math.PI * f * p.hops));
        arms = 2.8;
      } else {
        // gemütlich gehen
        lift = 0.6 * Math.abs(Math.sin(p.t * 7));
        arms = 0.2 * Math.sin(p.t * 7);
      }
      if (f >= 1) {
        const back = p.state === 'flee';
        p.state = back ? 'crowd' : 'road';
        p.facing = p.rot = back ? p.home.facing : p.road.facing;
        p.cheer = back ? 1 : 0;
        p.idle = 0;
        lift = 0;
        arms = back ? 2.2 : 0;
      }
      this.writePerson(p, i, lift, arms);
      return true;
    }
    if (p.state === 'crowd') {
      p.idle = dist > S.returnDistance ? p.idle + dt : 0;
      if (p.idle > S.returnDelay) this.startMove(p, p.road, S.walkSpeed, 'return');
    }
    return null;
  }

  // ---------------------------------------------------------------- Zuschauer

  buildPeople() {
    const n = this.people.length;
    if (!n) return;
    // Teile eines Zuschauers (lokal: +X schaut nach vorne, Boden bei y = 0)
    const legs = new THREE.BoxGeometry(2.4, 8.6, 3.9);
    legs.translate(0, 4.3, 0);
    const torso = new THREE.BoxGeometry(2.9, 7.2, 4.9);
    torso.translate(0, 12.2, 0);
    const head = new THREE.IcosahedronGeometry(1.45, 0);
    head.translate(0, 17.3, 0);
    const arm = new THREE.BoxGeometry(1.3, 6.8, 1.3);
    arm.translate(0, -3.4, 0);   // Drehpunkt an der Schulter
    this.shoulder = { y: 15.3, z: 3.1 };

    const mat = () => new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.legsMesh = new THREE.InstancedMesh(legs, mat(), n);
    this.torsoMesh = new THREE.InstancedMesh(torso, mat(), n);
    this.headMesh = new THREE.InstancedMesh(head, mat(), n);
    this.armMesh = new THREE.InstancedMesh(arm, mat(), 2 * n);
    const col = new THREE.Color();
    this.people.forEach((p, i) => {
      this.legsMesh.setColorAt(i, col.setHex(p.pants));
      this.torsoMesh.setColorAt(i, col.setHex(p.jacket));
      this.headMesh.setColorAt(i, col.setHex(p.skin));
      this.armMesh.setColorAt(2 * i, col.setHex(p.jacket));
      this.armMesh.setColorAt(2 * i + 1, col.setHex(p.jacket));
      p.ground = this.terrain.heightAt(p.x, p.y);
    });
    this.personMeshes = [this.legsMesh, this.torsoMesh, this.headMesh, this.armMesh];
    for (const m of this.personMeshes) {
      m.castShadow = true;
      m.frustumCulled = false;
      this.scene.add(m);
    }

    this.mBase = new THREE.Matrix4();
    this.mPart = new THREE.Matrix4();
    this.mTmp = new THREE.Matrix4();
    this.qTmp = new THREE.Quaternion();
    this.vTmp = new THREE.Vector3();
    this.sTmp = new THREE.Vector3();
    this.yAxis = new THREE.Vector3(0, 1, 0);
    this.time = 0;
    this.people.forEach((p, i) => this.writePerson(p, i, 0, 0));
  }

  /** Matrizen eines Zuschauers schreiben: Hüpfen jump, Armwinkel arms. */
  writePerson(p, i, jump, arms) {
    const s = p.height;
    this.qTmp.setFromAxisAngle(this.yAxis, -p.rot);
    this.vTmp.set(p.x, p.ground + jump, p.y);
    this.sTmp.set(s, s, s);
    this.mBase.compose(this.vTmp, this.qTmp, this.sTmp);
    this.legsMesh.setMatrixAt(i, this.mBase);
    this.torsoMesh.setMatrixAt(i, this.mBase);
    this.headMesh.setMatrixAt(i, this.mBase);
    // Arme: an der Schulter seitlich nach oben drehen (rechts −, links +)
    for (const side of [1, -1]) {
      this.mPart.makeRotationX(-side * arms);
      this.mTmp.makeTranslation(0, this.shoulder.y, side * this.shoulder.z);
      this.mTmp.multiply(this.mPart);
      this.mPart.multiplyMatrices(this.mBase, this.mTmp);
      this.armMesh.setMatrixAt(2 * i + (side > 0 ? 0 : 1), this.mPart);
    }
  }

  /** Zuschauer in der Nähe des Autos jubeln, hüpfen und schauen ihm nach. */
  update(dt, car) {
    if (!this.people.length || dt <= 0) return;
    const S = SCENERY;
    this.time += dt;
    const k = 1 - Math.exp(-4 * dt);
    const turnK = 1 - Math.exp(-6 * dt);
    let changed = false;
    this.people.forEach((p, i) => {
      if (p.state) {
        const handled = this.updateStray(p, i, dt, car);
        if (handled !== null) {
          changed = changed || handled;
          return;
        }
      }
      const dx = car.x - p.x;
      const dy = car.y - p.y;
      const near = dx * dx + dy * dy < S.cheerDistance * S.cheerDistance;
      if (!near && p.cheer < 0.002) {
        if (p.cheer > 0) {
          p.cheer = 0;
          p.rot = p.facing;
          this.writePerson(p, i, 0, 0);
          changed = true;
        }
        return;
      }
      p.cheer += ((near ? 1 : 0) - p.cheer) * k;
      // zum Auto bzw. zurück zur Strecke drehen
      const target = near ? Math.atan2(dy, dx) : p.facing;
      p.rot += Math.atan2(Math.sin(target - p.rot), Math.cos(target - p.rot)) * turnK;
      const wave = Math.sin(this.time * p.rate + p.phase);
      const jump = p.cheer * Math.max(0, wave) * S.jumpHeight;
      const arms = p.cheer * (2.2 + 0.5 * wave);
      this.writePerson(p, i, jump, arms);
      changed = true;
    });
    if (changed) for (const m of this.personMeshes) m.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- Absperrband

  buildTape() {
    const stakes = this.tape.flat();
    const segs = this.tape.reduce((n, s) => n + Math.max(0, s.length - 1), 0);
    if (!stakes.length) return;
    const stakeGeo = new THREE.CylinderGeometry(0.5, 0.5, 11, 5);
    stakeGeo.translate(0, 4.5, 0);   // 1 Einheit im Boden
    const stakeMesh = new THREE.InstancedMesh(stakeGeo, new THREE.MeshLambertMaterial({ color: 0xdedede }), stakes.length);

    const tex = makeTexture(64, (ctx, s) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#d62f2f';
      for (let x = 0; x < s; x += 32) ctx.fillRect(x, 0, 16, s);
    });
    const tapeGeo = new THREE.PlaneGeometry(1, 1.2);
    tapeGeo.translate(0.5, 9, 0);    // von 0 bis 1 entlang x
    const tapeMat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
    const tapeMesh = new THREE.InstancedMesh(tapeGeo, tapeMat, segs);

    const d = new THREE.Object3D();
    let si = 0;
    let ti = 0;
    for (const row of this.tape) {
      row.forEach((s, k) => {
        s.h = this.terrain.heightAt(s.x, s.y);
        d.position.set(s.x, s.h, s.y);
        d.rotation.set(0, 0, 0);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        stakeMesh.setMatrixAt(si++, d.matrix);
        if (k === 0) return;
        const a = row[k - 1];
        const len = Math.hypot(s.x - a.x, s.y - a.y);
        const rise = s.h - a.h;
        d.position.set(a.x, a.h, a.y);
        d.rotation.set(0, -Math.atan2(s.y - a.y, s.x - a.x), Math.atan2(rise, len), 'YZX');
        d.scale.set(Math.hypot(len, rise), 1, 1);
        d.updateMatrix();
        tapeMesh.setMatrixAt(ti++, d.matrix);
      });
    }
    for (const m of [stakeMesh, tapeMesh]) {
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }

  // ---------------------------------------------------------------- Kurven

  /** Gelb-schwarze Richtungstafeln und Strohballen außen an den engsten Kurven. */
  buildCornerDeco(corners) {
    if (!corners.length) return;
    const S = SCENERY;
    const arrowTex = (right) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f5c400';
      ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#111111';
      for (let k = 0; k < 3; k++) {
        const x0 = 40 + k * 64;
        ctx.beginPath();
        // Pfeilspitze zeigt in Kurvenrichtung (aus Sicht des Fahrers)
        if (right) {
          ctx.moveTo(x0, 16); ctx.lineTo(x0 + 26, 16); ctx.lineTo(x0 + 58, 64);
          ctx.lineTo(x0 + 26, 112); ctx.lineTo(x0, 112); ctx.lineTo(x0 + 32, 64);
        } else {
          ctx.moveTo(x0 + 58, 16); ctx.lineTo(x0 + 32, 16); ctx.lineTo(x0, 64);
          ctx.lineTo(x0 + 32, 112); ctx.lineTo(x0 + 58, 112); ctx.lineTo(x0 + 26, 64);
        }
        ctx.closePath();
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      return tex;
    };
    const signMats = {
      right: [new THREE.MeshLambertMaterial({ map: arrowTex(true) })],
      left: [new THREE.MeshLambertMaterial({ map: arrowTex(false) })],
    };
    const back = new THREE.MeshLambertMaterial({ color: 0x3a3a3a });
    const boardGeo = new THREE.BoxGeometry(1, 13, 26);
    boardGeo.translate(0, 15, 0);
    const legGeo = new THREE.BoxGeometry(1.2, 10, 1.2);
    legGeo.translate(0, 4, 0);
    const legMat = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });

    const bales = [];
    for (const c of corners) {
      const outside = -c.inside;
      const right = c.turn > 0;
      // Tafeln vor dem Scheitel, quer zur Anfahrt
      this.alongTrack(c.index - 6, c.index + 3, outside, S.signOffset, 34, (x, y, dir) => {
        if (!this.isFree(x, y, 6, S.signOffset - 12)) return;
        this.occupy(x, y, 6, false);
        const g = new THREE.Group();
        g.position.set(x, this.terrain.heightAt(x, y) - 1, y);
        g.rotation.y = -dir;
        // Box-Seiten: +X, −X, +Y, −Y, +Z, −Z; −X zeigt zum anfahrenden Fahrer
        const mats = [back, (right ? signMats.right : signMats.left)[0], back, back, back, back];
        const board = new THREE.Mesh(boardGeo, mats);
        board.castShadow = true;
        g.add(board);
        for (const z of [-9, 9]) {
          const leg = new THREE.Mesh(legGeo, legMat);
          leg.position.z = z;
          g.add(leg);
        }
        this.scene.add(g);
      });
      // Strohballen in einer Reihe am Außenrand
      this.alongTrack(c.index - 9, c.index + 9, outside, S.baleOffset, 2 * S.baleRadius + 1.5, (x, y, dir) => {
        if (!this.isFree(x, y, S.baleRadius, S.baleOffset - 10)) return;
        this.occupy(x, y, S.baleRadius, true);
        bales.push({ x, y, dir });
      });
    }
    if (!bales.length) return;

    const baleTex = makeTexture(64, (ctx, s) => {
      ctx.fillStyle = '#d9b75a';
      ctx.fillRect(0, 0, s, s);
      speckle(ctx, s, this.rand, 500, ['rgba(150,110,40,0.5)', 'rgba(240,215,130,0.6)'], 1, 3);
    });
    const baleGeo = new THREE.CylinderGeometry(S.baleRadius, S.baleRadius, 12, 12);
    baleGeo.rotateX(Math.PI / 2);   // liegend, Achse entlang z
    baleGeo.translate(0, S.baleRadius - 0.5, 0);
    const baleMesh = new THREE.InstancedMesh(baleGeo, new THREE.MeshLambertMaterial({ map: baleTex }), bales.length);
    const d = new THREE.Object3D();
    bales.forEach((b, i) => {
      d.position.set(b.x, this.terrain.heightAt(b.x, b.y), b.y);
      // Achse quer zur Strecke, leicht ungeordnet
      d.rotation.set(0, -b.dir + (this.rand() - 0.5) * 0.3, 0);
      d.updateMatrix();
      baleMesh.setMatrixAt(i, d.matrix);
    });
    baleMesh.castShadow = true;
    baleMesh.frustumCulled = false;
    this.scene.add(baleMesh);
  }

  // ---------------------------------------------------------------- Pavillons

  /** Faltpavillons hinter einigen Zuschauergruppen (nur, wo Platz ist). */
  buildTents() {
    const S = SCENERY;
    const half = S.tentSize / 2;
    const legGeo = new THREE.CylinderGeometry(0.5, 0.5, 24, 5);
    legGeo.translate(0, 11, 0);
    const roofGeo = new THREE.ConeGeometry(half * Math.SQRT2, 9, 4, 1, true);
    roofGeo.rotateY(Math.PI / 4);
    roofGeo.translate(0, 26.5, 0);
    const valanceGeo = new THREE.BoxGeometry(S.tentSize, 3, S.tentSize);
    valanceGeo.translate(0, 20.5, 0);
    const legMat = new THREE.MeshLambertMaterial({ color: 0x9a9da0 });

    this.tentSpots.forEach((spot, k) => {
      const p = this.track.points[((spot.i % this.track.N) + this.track.N) % this.track.N];
      const n = this.track.normalAt(((spot.i % this.track.N) + this.track.N) % this.track.N);
      const x = p.x + n.x * S.tentOffset * spot.side;
      const y = p.y + n.y * S.tentOffset * spot.side;
      const r = half * Math.SQRT2;
      if (!this.isFree(x, y, r, S.tentOffset - 25)) return;
      this.occupy(x, y, r, true);
      const color = S.tents[k % S.tents.length];
      const roofMat = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
      const g = new THREE.Group();
      g.position.set(x, this.terrain.heightAt(x, y) - 1, y);
      g.rotation.y = -this.track.directionAt(spot.i);
      for (const [lx, lz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(lx * (half - 1), 0, lz * (half - 1));
        g.add(leg);
      }
      g.add(new THREE.Mesh(roofGeo, roofMat));
      g.add(new THREE.Mesh(valanceGeo, roofMat));
      g.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      this.scene.add(g);
    });
  }

  // ---------------------------------------------------------------- Felsen & Büsche

  /** Kleine Felsen und Büsche auf der Wiese (ohne Kollision). */
  buildScatter() {
    const S = SCENERY;
    const rand = this.rand;
    const { track } = this;
    const pick = (count, minR, maxR) => {
      const out = [];
      for (let attempt = 0; attempt < count * 6 && out.length < count; attempt++) {
        const i = Math.floor(rand() * track.N);
        const p = track.points[i];
        const n = track.normalAt(i);
        const off = S.scatterNear + rand() * (S.scatterFar - S.scatterNear);
        const side = rand() < 0.5 ? -1 : 1;
        const x = p.x + n.x * off * side + (rand() - 0.5) * 60;
        const y = p.y + n.y * off * side + (rand() - 0.5) * 60;
        const r = minR + rand() * (maxR - minR);
        if (x < 0 || y < 0 || x > track.width || y > track.height) continue;
        if (!this.isFree(x, y, r, S.scatterNear - 20)) continue;
        this.occupied.push({ x, y, r });
        out.push({ x, y, r, rot: rand() * Math.PI * 2, shade: rand() });
      }
      return out;
    };

    const place = (items, geo, color, shapeY, sink) => {
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), items.length);
      const d = new THREE.Object3D();
      const col = new THREE.Color();
      items.forEach((it, i) => {
        d.position.set(it.x, this.terrain.heightAt(it.x, it.y) + it.r * (shapeY - sink), it.y);
        d.rotation.set(0, it.rot, 0);
        d.scale.set(it.r, it.r * shapeY, it.r * (0.8 + it.shade * 0.4));
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
        mesh.setColorAt(i, color(col, it.shade));
      });
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    };

    place(pick(S.rockCount, 3, 9), new THREE.DodecahedronGeometry(1, 0),
      (c, s) => c.setRGB(0.42 + s * 0.15, 0.42 + s * 0.14, 0.4 + s * 0.12), 0.6, 0.25);
    place(pick(S.bushCount, 5, 11), new THREE.IcosahedronGeometry(1, 1),
      (c, s) => c.setRGB(0.17 + s * 0.1, 0.36 + s * 0.16, 0.13 + s * 0.06), 0.7, 0.2);
  }
}
