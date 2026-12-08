'use strict';

/**
 * Fahrbahnbeläge: Haftreibungsbeiwert μ (Rallyereifen) und Rollwiderstand.
 * Auf Schotter liegt μ deutlich unter Asphalt (≈ 1,0) – deshalb dauert
 * 0–100 km/h hier etwa 4 s statt der 3,1 s auf Asphalt.
 */
const SURFACES = {
  asphalt: { name: 'Asphalt', mu: 1.0, roll: 0.015, dust: null, skid: '#232323' },
  road:  { name: 'Schotter', mu: 0.8,  roll: 0.03, dust: '#c9ad7c', skid: '#8a6d45' },
  verge: { name: 'Bankett',  mu: 0.65, roll: 0.06, dust: '#a08a5c', skid: '#6b5a3a' },
  grass: { name: 'Wiese',    mu: 0.5,  roll: 0.1,  dust: '#6f9a4e', skid: '#3a5a26' },
  // In der Luft: praktisch keine Haftung (μ > 0, damit nirgends durch 0 geteilt wird)
  air:   { name: 'In der Luft', mu: 0.001, roll: 0, dust: null, skid: null },
};

/** Kontrollpunkte der Strecke (werden zu einer geschlossenen Kurve geglättet). */
const TRACK_DEF = {
  roadWidth: 150,
  vergeWidth: 34,
  // Asphaltabschnitte als Anteil der Strecke [von, bis] (Rest ist Schotter)
  asphalt: [[0.06, 0.2], [0.52, 0.66]],
  controlPoints: [
    [400, 1600], [300, 1050], [480, 560], [950, 320], [1450, 430],
    [1650, 850], [2150, 820], [2650, 420], [3050, 650], [3000, 1250],
    [2550, 1500], [2150, 1330], [1850, 1720], [1300, 1950], [780, 1980],
  ],
};

/**
 * Streckenlogik in der Ebene. Eine 2D-Koordinate (x, y) entspricht in der
 * 3D-Welt dem Punkt (x, 0, y) – die Höhe spielt für die Physik keine Rolle.
 */
class Track {
  constructor(def) {
    this.roadWidth = def.roadWidth;
    this.vergeWidth = def.vergeWidth;

    const margin = 420;
    const raw = Track.catmullRom(def.controlPoints, 40);
    const minX = Math.min(...raw.map((p) => p.x));
    const minY = Math.min(...raw.map((p) => p.y));
    this.points = raw.map((p) => ({ x: p.x - minX + margin, y: p.y - minY + margin }));
    this.N = this.points.length;
    this.width = Math.ceil(Math.max(...this.points.map((p) => p.x)) + margin);
    this.height = Math.ceil(Math.max(...this.points.map((p) => p.y)) + margin);

    // Checkpoints bei 25 %, 50 % und 75 % der Strecke
    this.checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(f * this.N));

    // Belag pro Stützpunkt und zusammenhängende Abschnitte [von, bis, asphalt?]
    this.asphaltAt = new Array(this.N).fill(false);
    for (const [from, to] of def.asphalt || []) {
      for (let i = Math.floor(from * this.N); i <= Math.floor(to * this.N); i++) {
        this.asphaltAt[i % this.N] = true;
      }
    }
    this.sections = [];
    let start = 0;
    for (let i = 1; i <= this.N; i++) {
      if (i === this.N || this.asphaltAt[i] !== this.asphaltAt[start]) {
        this.sections.push({ from: start, to: i, asphalt: this.asphaltAt[start] });
        start = i;
      }
    }

    this.trees = this.generateTrees(Utils.seededRandom(1337));
    this.minimap = this.renderMinimap(200);
  }

  /** Geschlossene Catmull-Rom-Kurve durch alle Kontrollpunkte. */
  static catmullRom(ctrl, steps) {
    const out = [];
    const n = ctrl.length;
    for (let i = 0; i < n; i++) {
      const p0 = ctrl[(i - 1 + n) % n];
      const p1 = ctrl[i];
      const p2 = ctrl[(i + 1) % n];
      const p3 = ctrl[(i + 2) % n];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        const f = (a, b, c, d) =>
          0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) });
      }
    }
    return out;
  }

  /** Nächster Streckenpunkt zu (x, y): Index und Abstand zur Mittellinie. */
  nearest(x, y) {
    let best = Infinity;
    let index = 0;
    for (let i = 0; i < this.N; i++) {
      const dx = this.points[i].x - x;
      const dy = this.points[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < best) {
        best = d;
        index = i;
      }
    }
    return { index, dist: Math.sqrt(best) };
  }

  surfaceAt(dist, index = 0) {
    const half = this.roadWidth / 2;
    if (dist < half) return this.asphaltAt[index] ? SURFACES.asphalt : SURFACES.road;
    if (dist < half + this.vergeWidth) return SURFACES.verge;
    return SURFACES.grass;
  }

  /** Fahrtrichtung der Strecke an einem Index (Winkel in Radiant). */
  directionAt(i) {
    const a = this.points[((i % this.N) + this.N) % this.N];
    const b = this.points[(((i + 1) % this.N) + this.N) % this.N];
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  /** Geglättete Normale (zeigt nach rechts zur Fahrtrichtung). */
  normalAt(i) {
    const a = this.points[(i - 1 + this.N) % this.N];
    const b = this.points[(i + 1) % this.N];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: -dy / len, y: dx / len };
  }

  generateTrees(rand) {
    const trees = [];
    const minDist = this.roadWidth / 2 + this.vergeWidth + 45;
    for (let attempt = 0; attempt < 1600 && trees.length < 340; attempt++) {
      const r = 16 + rand() * 18;
      const x = r + rand() * (this.width - 2 * r);
      const y = r + rand() * (this.height - 2 * r);
      if (this.nearest(x, y).dist < minDist + r) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + r + 10)) continue;
      trees.push({ x, y, r, shade: rand(), rot: rand() * Math.PI * 2 });
    }
    return trees;
  }

  tracePath(ctx, scale = 1) {
    ctx.beginPath();
    this.points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x * scale, p.y * scale);
      else ctx.lineTo(p.x * scale, p.y * scale);
    });
    ctx.closePath();
  }

  renderMinimap(size) {
    const scale = size / Math.max(this.width, this.height);
    const c = document.createElement('canvas');
    c.width = Math.ceil(this.width * scale);
    c.height = Math.ceil(this.height * scale);
    const ctx = c.getContext('2d');
    ctx.lineJoin = 'round';
    this.tracePath(ctx, scale);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Asphaltabschnitte dunkelgrau hervorheben
    ctx.strokeStyle = '#7d8790';
    ctx.lineCap = 'round';
    for (const sec of this.sections.filter((s) => s.asphalt)) {
      ctx.beginPath();
      for (let i = sec.from; i <= sec.to; i++) {
        const p = this.points[i % this.N];
        if (i === sec.from) ctx.moveTo(p.x * scale, p.y * scale);
        else ctx.lineTo(p.x * scale, p.y * scale);
      }
      ctx.stroke();
    }
    const s = this.points[0];
    ctx.fillStyle = '#f5c542';
    ctx.fillRect(s.x * scale - 3, s.y * scale - 3, 6, 6);
    return { canvas: c, scale };
  }
}
