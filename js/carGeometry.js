'use strict';

/**
 * Hilfsfunktionen für die eigenen Geometrien des Automodells: Profile mit
 * abgerundeten Ecken, Extrusion mit Fase, Zierstreifen entlang eines Profils,
 * Einzug der Fahrgastzelle und weiche Normalen. Kennt nur THREE, keine Spiellogik.
 * Profile liegen in der x-y-Ebene (Seitenansicht), extrudiert wird entlang z.
 */
const CarGeometry = {
  /**
   * Geschlossene Kontur aus Punkten [x, y, r]. Bei r > 0 wird die Ecke mit einer
   * quadratischen Kurve abgerundet. Der erste Punkt darf nicht gerundet sein.
   */
  roundedShape(pts) {
    const shape = new THREE.Shape();
    const n = pts.length;
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n; i++) {
      const [x, y, r] = pts[i];
      if (!r) {
        shape.lineTo(x, y);
        continue;
      }
      const prev = pts[i - 1];
      const next = pts[(i + 1) % n];
      const a = CarGeometry.toward(x, y, prev[0], prev[1], r);
      const b = CarGeometry.toward(x, y, next[0], next[1], r);
      shape.lineTo(a[0], a[1]);
      shape.quadraticCurveTo(x, y, b[0], b[1]);
    }
    return shape;
  },

  /** Punkt im Abstand r von (x, y) in Richtung (tx, ty), höchstens 45 % der Strecke. */
  toward(x, y, tx, ty, r) {
    const dx = tx - x;
    const dy = ty - y;
    const len = Math.hypot(dx, dy) || 1;
    const d = Math.min(r, len * 0.45);
    return [x + (dx / len) * d, y + (dy / len) * d];
  },

  /** Kreisbogenpunkte [x, y, 0] von Winkel a0 bis a1 (inklusive). */
  arc(cx, cy, r, a0, a1, segs) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0]);
    }
    return pts;
  },

  /** Punkt auf der Strecke a→b im Abstand d von a (2D, [x, y]). */
  along(a, b, d) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len];
  },

  /**
   * Extrudiert ein Profil von z0 bis z1. Die Fase rundet die Kanten ab, ohne
   * die Seitenansicht zu vergrößern (bevelOffset = −bevel).
   */
  extrude(shape, z0, z1, bevel = 0, bevelSegments = 2, curveSegments = 4) {
    const total = z1 - z0;
    const b = Math.min(bevel, total * 0.45);
    const depth = Math.max(total - 2 * b, 0.01);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      steps: 1,
      curveSegments,
      bevelEnabled: b > 0,
      bevelThickness: b,
      bevelSize: b,
      bevelOffset: -b,
      bevelSegments,
    });
    geo.translate(0, 0, z0 + b);
    return geo;
  },

  /** Konturpunkte eines Profils (wie bei der Extrusion), gefiltert, als [x, y]. */
  profilePoints(shape, curveSegments, filter) {
    return shape.extractPoints(curveSegments).shape
      .filter((p) => filter(p.x, p.y))
      .map((p) => [p.x, p.y]);
  },

  /**
   * Streifen, der einem Profil (Punktliste [x, y]) im Abstand offset nach außen
   * folgt, von z0 bis z1. (refX, refY) gibt grob die Außenseite an.
   */
  profileStrip(pts, z0, z1, offset, refX, refY) {
    const m = pts.length;
    const nrm = [];
    let side = 0;
    for (let i = 0; i < m; i++) {
      const p = pts[Math.max(i - 1, 0)];
      const q = pts[Math.min(i + 1, m - 1)];
      const tx = q[0] - p[0];
      const ty = q[1] - p[1];
      const len = Math.hypot(tx, ty) || 1;
      nrm.push([-ty / len, tx / len]);
      side += (-ty / len) * refX + (tx / len) * refY;
    }
    const s = side >= 0 ? 1 : -1;
    const pos = [];
    for (let i = 0; i < m; i++) {
      const x = pts[i][0] + s * nrm[i][0] * offset;
      const y = pts[i][1] + s * nrm[i][1] * offset;
      pos.push(x, y, z0, x, y, z1);
    }
    const idx = [];
    for (let i = 0; i < m - 1; i++) {
      const a = 2 * i;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      const dx = pts[i + 1][0] - pts[i][0];
      const dy = pts[i + 1][1] - pts[i][1];
      // Normale des Dreiecks (a, b, c) zeigt in Richtung (−dy, dx)
      const out = (-dy * (nrm[i][0] + nrm[i + 1][0]) + dx * (nrm[i][1] + nrm[i + 1][1])) * s;
      if (out > 0) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  },

  /**
   * Einzug nach oben (Tumblehome): z wird zwischen y0 und y1 linear bis auf
   * (1 − k) gestaucht. Normalen danach neu berechnen.
   */
  taperZ(geo, y0, y1, k) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = Math.min(Math.max((pos.getY(i) - y0) / (y1 - y0), 0), 1);
      pos.setZ(i, pos.getZ(i) * (1 - k * t));
    }
    return geo;
  },

  /** Texturkoordinate v nach der Höhe y (für die Lackierungs-Textur mit Querbändern). */
  heightUV(geo, y0, y1) {
    const pos = geo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[2 * i] = 0.5;
      uv[2 * i + 1] = (pos.getY(i) - y0) / (y1 - y0);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geo;
  },

  /**
   * Weiche Normalen: Flächen, die an einer Position zusammenstoßen und weniger
   * als creaseDeg voneinander abweichen, werden (nach Fläche gewichtet) gemittelt.
   * Schärfere Kanten bleiben hart.
   */
  smoothNormals(geo, creaseDeg = 35) {
    if (geo.index) geo = geo.toNonIndexed();
    const pos = geo.attributes.position;
    const n = pos.count;
    const faceN = new Float32Array(n);      // Einheitsnormale je Dreieck
    const faceW = new Float32Array(n);      // Normale mit Flächengewicht
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let f = 0; f < n; f += 3) {
      a.fromBufferAttribute(pos, f);
      b.fromBufferAttribute(pos, f + 1).sub(a);
      c.fromBufferAttribute(pos, f + 2).sub(a);
      b.cross(c);
      faceW[f] = b.x;
      faceW[f + 1] = b.y;
      faceW[f + 2] = b.z;
      const len = b.length();
      if (len > 1e-12) b.divideScalar(len);
      faceN[f] = b.x;
      faceN[f + 1] = b.y;
      faceN[f + 2] = b.z;
    }
    const groups = new Map();
    for (let i = 0; i < n; i++) {
      const key = Math.round(pos.getX(i) * 500) + '_' + Math.round(pos.getY(i) * 500) + '_' + Math.round(pos.getZ(i) * 500);
      const list = groups.get(key);
      if (list) list.push(i);
      else groups.set(key, [i]);
    }
    const cos = Math.cos((creaseDeg * Math.PI) / 180);
    const out = new Float32Array(n * 3);
    for (const list of groups.values()) {
      for (const i of list) {
        const fi = i - (i % 3);
        let x = 0;
        let y = 0;
        let z = 0;
        for (const j of list) {
          const fj = j - (j % 3);
          const dot = faceN[fi] * faceN[fj] + faceN[fi + 1] * faceN[fj + 1] + faceN[fi + 2] * faceN[fj + 2];
          if (dot >= cos) {
            x += faceW[fj];
            y += faceW[fj + 1];
            z += faceW[fj + 2];
          }
        }
        let len = Math.hypot(x, y, z);
        if (len < 1e-12) {
          x = faceN[fi];
          y = faceN[fi + 1];
          z = faceN[fi + 2];
          len = Math.hypot(x, y, z);
          if (len < 1e-12) {
            x = 0;
            y = 1;
            z = 0;
            len = 1;
          }
        }
        out[3 * i] = x / len;
        out[3 * i + 1] = y / len;
        out[3 * i + 2] = z / len;
      }
    }
    geo.setAttribute('normal', new THREE.BufferAttribute(out, 3));
    return geo;
  },

  /** Spiegelt eine Geometrie an der Ebene z = 0 (mit korrigierter Dreiecksrichtung). */
  mirrorZ(src) {
    const geo = src.clone();
    for (const name of ['position', 'normal']) {
      const attr = geo.attributes[name];
      if (!attr) continue;
      for (let i = 0; i < attr.count; i++) attr.setZ(i, -attr.getZ(i));
    }
    if (geo.index) {
      const idx = geo.index;
      for (let i = 0; i < idx.count; i += 3) {
        const t = idx.getX(i + 1);
        idx.setX(i + 1, idx.getX(i + 2));
        idx.setX(i + 2, t);
      }
    } else {
      for (const name of Object.keys(geo.attributes)) {
        const attr = geo.attributes[name];
        const s = attr.itemSize;
        const arr = attr.array;
        for (let i = 0; i < attr.count; i += 3) {
          for (let k = 0; k < s; k++) {
            const p = (i + 1) * s + k;
            const q = (i + 2) * s + k;
            const t = arr[p];
            arr[p] = arr[q];
            arr[q] = t;
          }
        }
      }
    }
    return geo;
  },

  /** Flaches Vieleck (Punkte [x, y]) in der Ebene z, Vorderseite zeigt nach +z. */
  flatPolygon(pts, z) {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))));
    geo.translate(0, 0, z);
    return geo;
  },

  /**
   * Loft: Fläche aus Querschnitten entlang x. rows: x-Werte (Stationen),
   * cols(x): Querschnittsparameter t an dieser Station (gleich viele je Station,
   * aufsteigend), section(x, t) → [y, z]. Aufsteigendes t muss auf der rechten
   * Seite (z > 0) nach oben laufen, dann zeigen die Flächen nach außen.
   * offset > 0 verschiebt die Fläche entlang ihrer Normalen nach außen
   * (für Scheiben, Leuchten und Aufkleber, die auf der Karosserie liegen).
   * UV: u läuft über die Stationen, v über den Querschnitt (jeweils 0 … 1).
   */
  loft(rows, cols, section, offset = 0) {
    const xs = rows.slice().sort((a, b) => a - b);
    const n = xs.length;
    let m = 0;
    const pos = [];
    const uv = [];
    for (let i = 0; i < n; i++) {
      const ts = cols(xs[i]);
      m = ts.length;
      for (let j = 0; j < m; j++) {
        const [y, z] = section(xs[i], ts[j]);
        pos.push(xs[i], y, z);
        uv.push(i / (n - 1), j / (m - 1));
      }
    }
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < m - 1; j++) {
        const a = i * m + j;
        const b = a + m;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal;
    // Zusammengezogene Stationen (Spitze vorne/hinten) haben keine Normale: nach außen zeigen lassen
    for (let i = 0; i < nrm.count; i++) {
      if (!Number.isFinite(nrm.getX(i)) || Math.hypot(nrm.getX(i), nrm.getY(i), nrm.getZ(i)) < 0.5) {
        nrm.setXYZ(i, Math.sign(pos[3 * i]) || 1, 0, 0);
      }
    }
    if (offset) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        p.setXYZ(i, p.getX(i) + nrm.getX(i) * offset, p.getY(i) + nrm.getY(i) * offset,
          p.getZ(i) + nrm.getZ(i) * offset);
      }
    }
    return geo;
  },

  /** n Werte von a bis b; ease > 0 verdichtet sie an beiden Enden (Kosinus-Verteilung). */
  range(a, b, n, ease = 0) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const s = ease ? (1 - Math.cos(Math.PI * t)) / 2 : t;
      out.push(a + (b - a) * (ease * s + (1 - ease) * t));
    }
    return out;
  },

  /** Seitenprojektion als Texturkoordinaten: u nach x, v nach y (für Lackierungen). */
  sideUV(geo, x0, x1, y0, y1) {
    const pos = geo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[2 * i] = (pos.getX(i) - x0) / (x1 - x0);
      uv[2 * i + 1] = (pos.getY(i) - y0) / (y1 - y0);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geo;
  },

  /** Kreis als Punktliste (Vector2), gegen den Uhrzeigersinn. */
  circle(r, segs) {
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    return pts;
  },
};
