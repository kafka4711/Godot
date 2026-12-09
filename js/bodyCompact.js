'use strict';

/**
 * Maße des Kompaktwagens in Metern (Vorbild: Corsa B GSi, dreitürig).
 * Ursprung: Vorderachse am Boden; +X vorne, +Y oben, +Z rechts.
 * Die Karosserie entsteht als Loft aus Querschnitten entlang der Länge
 * (rundliche Form in Seitenansicht und Draufsicht).
 */
const COMPACT_BODY = {
  front: 0.745,           // Stoßfänger vorne (Länge gesamt 3,74 m)
  rear: -3.0,             // Heck
  axleRear: -2.443,       // Radstand 2443 mm
  halfWidth: 0.80,        // Breite 1,60 m
  noseRound: 0.13,        // Rundung der Front in der Seitenansicht
  tailRound: 0.08,
  planRoundFront: 0.30,   // Rundung der Ecken in der Draufsicht
  planRoundRear: 0.16,
  wheelY: 0.298,          // Radmitte (Reifenradius)
  archFront: 0.37,        // Radius Radausschnitt
  archRear: 0.36,
  cabinInset: 0.96,       // Breite der Fahrgastzelle an der Brüstung (Anteil)
  cabinRound: 2.8,        // Exponent des Dachquerschnitts (2 = Ellipse, größer = kantiger)
  cabinOpening: 0.6,      // Rand der Öffnung im Unterbau unter der Fahrgastzelle (Querschnittswinkel)
  paint: '#b3121c',       // Rot
  trim: '#1a1a1a',
  stripe: '#2b2b2b',
  // Seitenlinien [x, y], von hinten nach vorne
  top: [[-3.0, 0.90], [-2.88, 0.935], [-2.6, 0.965], [-1.7, 0.95], [-0.9, 0.925], [-0.3, 0.9],
    [-0.05, 0.825], [0.3, 0.765], [0.55, 0.705], [0.66, 0.67], [0.745, 0.63]],
  shoulder: [[-3.0, 0.60], [-2.6, 0.62], [-1.0, 0.61], [-0.3, 0.6], [0.3, 0.53], [0.745, 0.45]],
  bottom: [[-3.0, 0.31], [-2.85, 0.25], [-2.6, 0.235], [0.45, 0.235], [0.62, 0.24], [0.745, 0.30]],
  roof: [[-2.87, 0.93], [-2.72, 1.11], [-2.55, 1.265], [-2.38, 1.34], [-1.95, 1.39], [-1.45, 1.405],
    [-1.1, 1.38], [-0.85, 1.27], [-0.55, 1.08], [-0.3, 0.905]],
};

/** Glatte Kurve durch Punkte [x, y] (monotone kubische Interpolation, x aufsteigend). */
function smoothCurve(pts) {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      m[i] = (3 * a * d[i]) / h;
      m[i + 1] = (3 * b * d[i]) / h;
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/** Potenz mit Vorzeichen (für Superellipsen). */
function signedPow(v, e) {
  return Math.sign(v) * Math.pow(Math.abs(v), e);
}

/** Form des Kompaktwagens: Querschnitte von Unterbau und Fahrgastzelle. */
class CompactShape {
  constructor() {
    const B = COMPACT_BODY;
    this.top = smoothCurve(B.top);
    this.shoulder = smoothCurve(B.shoulder);
    this.bottomBase = smoothCurve(B.bottom);
    this.roof = smoothCurve(B.roof);
  }

  /** Unterkante mit Radausschnitten. */
  bottom(x) {
    const B = COMPACT_BODY;
    let y = this.bottomBase(x);
    for (const [cx, r] of [[0, B.archFront], [B.axleRear, B.archRear]]) {
      const dx = x - cx;
      if (Math.abs(dx) < r) y = Math.max(y, B.wheelY + Math.sqrt(r * r - dx * dx));
    }
    return y;
  }

  /** Halbe Breite in der Draufsicht (abgerundete Ecken vorne und hinten). */
  width(x) {
    const B = COMPACT_BODY;
    const round = (d, r) => B.halfWidth - r + Math.sqrt(Math.max(0, r * r - d * d));
    if (x > B.front - B.planRoundFront) return round(x - (B.front - B.planRoundFront), B.planRoundFront);
    if (x < B.rear + B.planRoundRear) return round(B.rear + B.planRoundRear - x, B.planRoundRear);
    return B.halfWidth;
  }

  /** Rundung von Nase und Heck in der Seitenansicht (1 = volle Höhe, 0 = Spitze). */
  endFactor(x) {
    const B = COMPACT_BODY;
    let d = 0;
    if (x > B.front - B.noseRound) d = (x - (B.front - B.noseRound)) / B.noseRound;
    if (x < B.rear + B.tailRound) d = (B.rear + B.tailRound - x) / B.tailRound;
    return Math.sqrt(Math.max(0, 1 - Math.min(d, 1) ** 2));
  }

  /** Querschnitt des Unterbaus bei x: Mitte, halbe Höhen oben/unten, Exponenten. */
  bodySection(x) {
    const top = this.top(x);
    const bottom = this.bottom(x);
    // Breiteste Stelle liegt zwischen Unterkante und Oberkante
    const mid = Utils.clamp(this.shoulder(x), bottom + 0.05, top - 0.05);
    const f = this.endFactor(x);
    // Im Bereich der Fahrgastzelle ist die Schulter kantiger (breite Brüstung)
    const cabin = Utils.clamp((-0.25 - x) / 0.25, 0, 1);
    return {
      mid,
      up: (top - mid) * f,
      down: (mid - bottom) * f,
      nUp: 2.6 + 3 * cabin,
      nDown: 3.5,
      w: this.width(x),
    };
  }

  /** Punkt [y, z] auf dem Unterbau; t = −π/2 unten, 0 rechts, π/2 oben. */
  bodyPoint(x, t) {
    const s = this.bodySection(x);
    const c = Math.cos(t);
    const sn = Math.sin(t);
    const n = sn >= 0 ? s.nUp : s.nDown;
    return [s.mid + (sn >= 0 ? s.up : s.down) * signedPow(sn, 2 / n), s.w * signedPow(c, 2 / n)];
  }

  /**
   * Fahrgastzelle bei x: Sie beginnt im Unterbau (belt liegt unter dessen
   * Oberkante), sichtbar wird sie erst oberhalb der Schulter.
   */
  cabinSection(x) {
    const belt = this.top(x) - 0.1;
    return { belt, h: Math.max(0, this.roof(x) - belt), w: this.width(x) * COMPACT_BODY.cabinInset };
  }

  /** Punkt [y, z] auf der Fahrgastzelle; t = 0 Brüstung rechts, π/2 Dach, π Brüstung links. */
  cabinPoint(x, t) {
    const s = this.cabinSection(x);
    const e = 2 / COMPACT_BODY.cabinRound;
    return [s.belt + s.h * Math.pow(Math.abs(Math.sin(t)), e), s.w * signedPow(Math.cos(t), e)];
  }

  /** Querschnittsparameter t zur Höhe y auf der rechten Seite der Fahrgastzelle. */
  cabinT(x, y) {
    let lo = 0;
    let hi = Math.PI / 2;
    for (let i = 0; i < 30; i++) {
      const t = (lo + hi) / 2;
      if (this.cabinPoint(x, t)[0] < y) lo = t;
      else hi = t;
    }
    return (lo + hi) / 2;
  }

  /** Querschnittsparameter t zur Höhe y auf der rechten Seite (Unterbau). */
  bodyT(x, y) {
    let lo = -Math.PI / 2;
    let hi = Math.PI / 2;
    for (let i = 0; i < 30; i++) {
      const t = (lo + hi) / 2;
      if (this.bodyPoint(x, t)[0] < y) lo = t;
      else hi = t;
    }
    return (lo + hi) / 2;
  }

  /** Punkt auf der rechten Außenseite des Unterbaus in Höhe y: [x, y, z]. */
  bodySurface(x, y) {
    const [py, pz] = this.bodyPoint(x, this.bodyT(x, y));
    return [x, py, pz];
  }
}

CAR_BODIES.compact = {
  build(shell, spec) {
    const B = COMPACT_BODY;
    const G = CarGeometry;
    const shape = new CompactShape();
    const add = (geo, mat, parent = shell) => {
      const m = new THREE.Mesh(geo, mat);
      parent.add(m);
      return m;
    };
    const addBoth = (geo, mat) => {
      add(geo, mat);
      add(G.mirrorZ(geo), mat);
    };

    const livery = new THREE.MeshPhongMaterial({ map: compactLivery(), shininess: 90, specular: 0x555555 });
    const paint = new THREE.MeshPhongMaterial({ color: B.paint, shininess: 90, specular: 0x555555 });
    const glass = new THREE.MeshPhongMaterial({ color: 0x1d2b3a, shininess: 120, specular: 0x8899aa });
    const black = new THREE.MeshPhongMaterial({ color: B.trim, shininess: 25, specular: 0x222222 });
    const well = new THREE.MeshLambertMaterial({ color: 0x0b0b0b, side: THREE.DoubleSide });
    const lens = new THREE.MeshPhongMaterial({ color: 0xd9e2ea, emissive: 0x6a6a62, shininess: 120, specular: 0xffffff });
    const fog = new THREE.MeshBasicMaterial({ color: 0xfff3c0 });
    const tail = new THREE.MeshPhongMaterial({ color: 0xff2a1a, emissive: 0x901000, shininess: 100, specular: 0xffcccc });
    const indicator = new THREE.MeshPhongMaterial({ color: 0xe08a20, emissive: 0x402000, shininess: 100 });
    const metal = new THREE.MeshPhongMaterial({ color: 0x9a9da0, shininess: 90, specular: 0x666666 });
    const mirrorGlass = new THREE.MeshBasicMaterial({ color: 0x9fb4c8 });
    const red = new THREE.MeshLambertMaterial({ color: 0xd01818 });

    // --- Unterbau: Loft vom Heck bis zur Nase, dicht an den Enden und Radausschnitten
    const xs = G.range(B.rear, B.front, 76, 0.35);
    for (const [cx, r] of [[0, B.archFront], [B.axleRear, B.archRear]]) {
      for (const dx of [-r - 0.004, -r + 0.004, r - 0.004, r + 0.004]) xs.push(cx + dx);
      for (let k = 1; k < 9; k++) xs.push(cx - r + (2 * r * k) / 9);
    }
    // Unter der Fahrgastzelle ist der Unterbau oben offen (sonst läge dort ein
    // Deckel auf Brüstungshöhe, den man von innen sähe). Der Querschnitt beginnt
    // dann an der linken Schulter und läuft über den Boden zur rechten Schulter.
    const bodyRing = (x) => {
      const open = x < -0.28 && x > -2.87 ? Utils.clamp((shape.roof(x) - shape.top(x) - 0.04) / 0.08, 0, 1) : 0;
      const edge = Math.PI / 2 - open * (Math.PI / 2 - B.cabinOpening);
      return G.range(Math.PI - edge, 2 * Math.PI + edge, 37);
    };
    const bodyGeo = G.loft(xs, bodyRing, (x, t) => shape.bodyPoint(x, t));
    add(G.sideUV(bodyGeo, B.rear, B.front, 0, 1.5), livery);

    // --- Fahrgastzelle: Frontscheibe, rundes Dach, steile Heckklappe
    const cabX = G.range(-2.87, -0.28, 44, 0.3);
    const cabT = G.range(0, Math.PI, 25);
    const cabGeo = G.loft(cabX, () => cabT, (x, t) => shape.cabinPoint(x, t));
    add(G.sideUV(cabGeo, B.rear, B.front, 0, 1.5), livery);

    // Teilflächen der Fahrgastzelle (Scheiben, Rahmen) im Parameterraum
    const cabinPatch = (x0, x1, nx, t0, t1, nt, off) =>
      G.loft(G.range(x0, x1, nx), (x) => G.range(t0(x), t1(x), nt), (x, t) => shape.cabinPoint(x, t), off);
    // Fensterkanten in der Seitenansicht: unten über der Brüstung, oben unter dem
    // Dach bzw. der A-Säule; das hintere Seitenfenster läuft nach hinten spitz zu
    const sillY = (x) => shape.top(x) + 0.025;
    const headY = (x) => shape.roof(x) - 0.05;
    const quarterY = (x) => sillY(x) + (headY(-2.36) - sillY(-2.36)) * Utils.clamp((-1.72 - x) / 0.64, 0, 1) ** 2;
    const atY = (fy) => (x) => shape.cabinT(x, fy(x));
    const shift = (fy, d) => (x) => fy(x) + d;
    // Schwarzer Fensterrahmen (inkl. B-Säule), darauf Tür- und Seitenscheibe
    addBoth(cabinPatch(-2.38, -0.36, 40, atY(shift(quarterY, -0.02)), atY(shift(headY, 0.02)), 8, 0.003), black);
    addBoth(cabinPatch(-1.62, -0.42, 26, atY(sillY), atY(headY), 8, 0.006), glass);
    addBoth(cabinPatch(-2.34, -1.73, 14, atY(quarterY), atY(headY), 8, 0.006), glass);
    // Front- und Heckscheibe über die ganze Breite zwischen den Säulen
    add(cabinPatch(-1.0, -0.36, 14, () => 0.62, () => Math.PI - 0.62, 18, 0.004), glass);
    add(cabinPatch(-2.8, -2.43, 10, () => 0.62, () => Math.PI - 0.62, 18, 0.004), glass);

    // Teilflächen des Unterbaus (Leuchten, Kühlergrill)
    const bodyPatch = (x0, x1, nx, t0, t1, nt, off) =>
      G.loft(G.range(x0, x1, nx), () => G.range(t0, t1, nt), (x, t) => shape.bodyPoint(x, t), off);
    // Scheinwerfer: groß, um die Ecke gezogen, oben entlang der Haubenkante
    addBoth(bodyPatch(B.front - 0.2, B.front - 0.035, 10, 0.32, 1.08, 12, 0.004), lens);
    // Blinker unter dem Scheinwerfer
    addBoth(bodyPatch(B.front - 0.16, B.front - 0.06, 5, 0.12, 0.3, 4, 0.004), indicator);
    // Schmaler Kühlergrill zwischen den Scheinwerfern
    add(bodyPatch(B.front - 0.09, B.front - 0.025, 5, 1.27, Math.PI - 1.27, 10, 0.003), black);
    // Lufteinlass im Stoßfänger und Nebelscheinwerfer
    add(bodyPatch(B.front - 0.06, B.front - 0.008, 5, -Math.PI / 2 - 0.85, -Math.PI / 2 + 0.85, 16, 0.003), black);
    addBoth(bodyPatch(B.front - 0.1, B.front - 0.05, 4, -0.62, -0.42, 4, 0.004), fog);
    // Rückleuchten: hoch, an den Heckecken, mit dunklem Rahmen und Blinker oben
    addBoth(bodyPatch(B.rear + 0.008, B.rear + 0.17, 8, -0.2, 0.8, 12, 0.003), black);
    addBoth(bodyPatch(B.rear + 0.014, B.rear + 0.15, 8, -0.14, 0.52, 10, 0.005), tail);
    addBoth(bodyPatch(B.rear + 0.014, B.rear + 0.15, 8, 0.56, 0.74, 4, 0.005), indicator);
    // Kennzeichenmulde hinten
    add(bodyPatch(B.rear + 0.004, B.rear + 0.04, 3, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5, 8, 0.002), black);

    // --- Radhäuser: dunkle Auskleidung und Innenwände
    for (const [x, r] of [[0, B.archFront], [B.axleRear, B.archRear]]) {
      const len = 2 * (B.halfWidth - 0.02);
      const liner = new THREE.CylinderGeometry(r - 0.006, r - 0.006, len, 20, 1, true, Math.PI / 2, Math.PI);
      liner.rotateX(Math.PI / 2);
      liner.rotateZ(Math.PI / 2);
      liner.translate(x, B.wheelY, 0);
      add(liner, well);
      const wall = new THREE.CircleGeometry(r - 0.006, 20, 0, Math.PI);
      wall.translate(x, B.wheelY, 0);
      for (const z of [-0.5, 0.5]) add(wall, well).position.z = z;
    }

    // --- Heckspoiler am Dachende
    const spoiler = G.roundedShape([[-2.32, 1.345, 0], [-2.53, 1.318, 0.015], [-2.55, 1.298, 0.015], [-2.4, 1.312, 0]]);
    add(G.smoothNormals(G.extrude(spoiler, -0.52, 0.52, 0.03, 2, 4), 35), paint);

    // --- Außenspiegel, Türgriffe, Schmutzfänger, Auspuff, Dachlüfter, Abschleppschlaufe
    // Spiegelfuß an der vorderen Ecke des Türfensters, knapp unter der Brüstung
    const mirrorBase = shape.bodySurface(-0.5, shape.top(-0.5) - 0.04);
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.06, 0.035, 0.1), black).position.set(mirrorBase[0], mirrorBase[1] + 0.04, s * (mirrorBase[2] + 0.03));
      const housing = add(new THREE.SphereGeometry(1, 14, 10), paint);
      housing.position.set(-0.53, mirrorBase[1] + 0.07, s * (mirrorBase[2] + 0.12));
      housing.scale.set(0.07, 0.06, 0.1);
      const m = add(new THREE.CircleGeometry(1, 14), mirrorGlass);
      m.position.set(-0.6, mirrorBase[1] + 0.07, s * (mirrorBase[2] + 0.12));
      m.rotation.y = -Math.PI / 2;
      m.scale.set(0.05, 0.085, 1);
      const handle = shape.bodySurface(-1.42, 0.85);
      add(new THREE.BoxGeometry(0.14, 0.025, 0.02), black).position.set(handle[0], handle[1], s * (handle[2] + 0.004));
      for (const fx of [-0.42, B.axleRear - 0.42]) {
        add(new THREE.BoxGeometry(0.012, 0.24, 0.3), black).position.set(fx, 0.17, s * (B.halfWidth - 0.17));
      }
    }
    const pipe = new THREE.CylinderGeometry(0.03, 0.03, 0.22, 12, 1, true);
    pipe.rotateZ(Math.PI / 2);
    add(pipe, metal).position.set(B.rear + 0.04, 0.2, -0.42);
    const vent = add(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), black);
    vent.position.set(-1.28, shape.roof(-1.28) - 0.012, 0);
    vent.scale.set(0.12, 0.035, 0.08);
    add(new THREE.BoxGeometry(0.02, 0.05, 0.035), red).position.set(B.front - 0.03, 0.34, 0.36);

    // --- Startnummern auf den Türen (Teilflächen, folgen der Wölbung)
    const numberMat = new THREE.MeshLambertMaterial({ map: CarModel.numberTexture('12', '#111111') });
    const n0 = shape.bodyT(-1.0, 0.56);
    const n1 = shape.bodyT(-1.0, 0.8);
    const numberGeo = bodyPatch(-1.32, -0.78, 6, n0, n1, 6, 0.003);
    add(numberGeo, numberMat);
    const numberLeft = G.mirrorZ(numberGeo);
    const uv = numberLeft.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    add(numberLeft, numberMat);

    return {
      scale: WORLD_SCALE,
      axleFront: 0,
      // Augenpunkt des Fahrers und Blickziel, Motorhauben-Kamera (vorwärts und rückwärts)
      eye: [-1.38, 1.15, -0.36],
      look: [8, 0.98, -0.36],
      hoodEye: [0.28, 0.9, 0],
      hoodLook: [11, 0.5, 0],
      hoodBackEye: [-2.95, 1.0, 0],
      hoodBackLook: [-14, 0.85, 0],
      wheel: { halfWidth: 0.0925 * WORLD_SCALE, rimRatio: 0.6, spokes: 6, rimColor: 0xf2f2f2, z: spec.visualTrack / 2 },
      buildInterior: (model, interior) => buildCompactInterior(model, interior, shape),
    };
  },
};

/**
 * Cockpit (Meter, Modellkoordinaten). Die Außenhaut ist von innen unsichtbar,
 * daher braucht es Armaturenbrett, Türverkleidungen, Säulen, Himmel und Käfig.
 */
function buildCompactInterior(model, interior, shape) {
  const dash = new THREE.MeshLambertMaterial({ color: 0x262626 });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x3a3a3c });
  const cage = new THREE.MeshPhongMaterial({ color: 0xd8d8d8, shininess: 70 });
  const seat = new THREE.MeshLambertMaterial({ color: 0x1c2a4a });
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    interior.add(m);
    return m;
  };
  const box = (sx, sy, sz, mat, x, y, z) => add(new THREE.BoxGeometry(sx, sy, sz), mat, x, y, z);
  // Rohr von a nach b (Überrollkäfig, Säulen)
  const tube = (a, b, r, mat) => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const m = add(new THREE.CylinderGeometry(r, r, len, 8), mat, 0, 0, 0);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
    return m;
  };

  // Boden, Türverkleidungen, Dachhimmel
  box(2.1, 0.02, 1.4, dash, -1.4, 0.3, 0);
  for (const s of [-1, 1]) box(1.3, 0.4, 0.03, trimMat, -1.05, 0.74, s * 0.72);
  box(1.4, 0.02, 1.0, trimMat, -1.75, shape.roof(-1.75) - 0.03, 0);

  // Armaturenbrett: vorne flach unter der Scheibe, zum Fahrer hin höher;
  // Hutze mit den Instrumenten hinter dem Lenkrad
  box(0.24, 0.2, 1.36, dash, -0.44, 0.81, 0);
  box(0.26, 0.28, 1.36, dash, -0.69, 0.84, 0);
  box(0.12, 0.06, 0.38, dash, -0.76, 1.01, -0.36);
  model.addGauge(interior, [-0.825, 0.955, -0.44], 0.05);
  model.addGauge(interior, [-0.825, 0.955, -0.28], 0.05);

  // A-Säulen entlang der Frontscheibe und Rahmen oben
  for (const s of [-1, 1]) tube([-0.32, 0.91, s * 0.7], [-1.0, 1.35, s * 0.57], 0.03, dash);
  box(0.06, 0.05, 1.1, dash, -1.02, 1.345, 0);
  // Innenspiegel
  box(0.02, 0.05, 0.2, dash, -1.0, 1.29, 0);
  box(0.01, 0.045, 0.18, new THREE.MeshBasicMaterial({ color: 0x9fb4c8 }), -1.012, 1.29, 0);

  // Überrollkäfig: Hauptbügel hinter den Sitzen, Längsrohre unter dem Dach, Türkreuze
  const hx = -1.78;
  for (const s of [-1, 1]) {
    tube([hx, 0.32, s * 0.6], [hx, 1.3, s * 0.55], 0.02, cage);
    tube([hx, 1.3, s * 0.55], [-0.98, 1.31, s * 0.55], 0.02, cage);
    tube([-0.98, 1.31, s * 0.55], [-0.45, 0.6, s * 0.66], 0.02, cage);
    tube([hx, 0.5, s * 0.64], [-0.6, 0.62, s * 0.66], 0.018, cage);
  }
  tube([hx, 1.3, -0.55], [hx, 1.3, 0.55], 0.02, cage);
  tube([hx, 0.35, -0.6], [hx, 1.3, 0.55], 0.02, cage);

  // Rückbank und Kofferraumboden (Blick nach hinten)
  box(0.45, 0.12, 1.3, seat, -2.15, 0.5, 0);
  box(0.12, 0.45, 1.3, seat, -2.35, 0.78, 0);
  box(0.5, 0.02, 1.3, trimMat, -2.65, 0.62, 0);
  box(0.02, 0.36, 1.3, trimMat, -2.88, 0.8, 0);

  // Beifahrersitz (Schalensitz)
  box(0.45, 0.1, 0.42, seat, -1.4, 0.42, 0.36);
  box(0.1, 0.62, 0.44, seat, -1.66, 0.76, 0.36);

  // Lenkrad: Lenksäule steigt zum Fahrer hin an
  const rim = new THREE.MeshLambertMaterial({ color: 0x151515 });
  const mark = new THREE.MeshLambertMaterial({ color: 0xd01818 });
  model.addSteeringWheel(interior, [-0.96, 0.88, -0.36], -0.42, 0.18, rim, mark, dash);
}

/**
 * Lackierung als Textur in Seitenprojektion (u nach x, v nach y): Rot, dunkle
 * Schutzleiste in Stoßfängerhöhe, schwarzer unterer Rand, Fugen der Tür.
 */
function compactLivery() {
  const B = COMPACT_BODY;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const px = (x) => ((x - B.rear) / (B.front - B.rear)) * c.width;
  const py = (y) => (1 - y / 1.5) * c.height;
  ctx.fillStyle = B.paint;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = B.trim;
  ctx.fillRect(0, py(0.255), c.width, c.height - py(0.255));      // unterer Rand
  ctx.fillStyle = B.stripe;
  ctx.fillRect(0, py(0.49), c.width, py(0.445) - py(0.49));        // Schutzleiste
  // Türfugen und Unterkante der Tür
  ctx.strokeStyle = 'rgba(20, 0, 0, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const x of [-0.4, -1.66]) {
    ctx.moveTo(px(x), py(0.3));
    ctx.lineTo(px(x), py(0.92));
  }
  ctx.moveTo(px(-1.66), py(0.3));
  ctx.lineTo(px(-0.4), py(0.3));
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}
