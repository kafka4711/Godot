'use strict';

/** Einstellungen für das Gelände (Welt-Einheiten). */
const TERRAIN = {
  cell: 25,              // Rasterweite der Höhenkarte
  margin: 1400,          // Gelände reicht so weit über die Fahrfläche hinaus
  edgeFade: 700,         // zum Rand hin auf Höhe 0 auslaufen (Übergang zur Ebene)
  trackSmoothing: 20,    // Stützpunkte, über die das Pistenprofil geglättet wird
  roadDip: 1.2,          // Boden unter Piste/Bankett leicht absenken (kein Durchstechen)
  blendStart: 15,        // ab Bankettrand + blendStart beginnt freies Gelände …
  blendEnd: 180,         // … und ist ab + blendEnd voll ausgeprägt
  // Kuppen auf der Piste: Position (Anteil der Runde), Höhe, Breite in Stützpunkten.
  // Bei ca. 70 km/h hebt das Auto über einer Kuppe ab.
  crests: [
    { at: 0.36, height: 18, width: 10 },
    { at: 0.84, height: 20, width: 10 },
    { at: 0.95, height: 14, width: 9 },
  ],
};

function smoothstep(a, b, x) {
  const t = Utils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Höhenkarte der Welt. heightAt(x, z) liefert die Bodenhöhe, die Physik und
 * alle Objekte verwenden; groundMeshHeight(...) ist für das Gelände-Mesh.
 * x/z entsprechen den 2D-Koordinaten x/y der Strecke.
 */
class Terrain {
  constructor(track) {
    this.track = track;
    const rand = Utils.seededRandom(777);

    // Hügel: Überlagerung schräg laufender Sinuswellen (glatt und schnell)
    const makeWaves = (list) => list.map(([wavelength, amp]) => {
      const a = rand() * Math.PI * 2;
      return { dx: Math.cos(a), dz: Math.sin(a), k: (Math.PI * 2) / wavelength, amp, phase: rand() * Math.PI * 2 };
    });
    this.hills = makeWaves([[2200, 55], [1700, 40], [900, 22], [520, 10], [330, 5]]);
    this.relief = makeWaves([[1300, 1], [800, 0.6], [450, 0.3]]);

    this.buildTrackProfile();
    this.buildGrid();
  }

  static waveSum(waves, x, z) {
    let h = 0;
    for (const w of waves) h += w.amp * Math.sin((w.dx * x + w.dz * z) * w.k + w.phase);
    return h;
  }

  /** Freies Gelände an (x, z) bei Abstand d zur Strecke. */
  freeHeight(x, z, d) {
    // Abseits der Strecke zusätzliche, höhere Hügel
    const far = smoothstep(250, 1100, d);
    const relief = Terrain.waveSum(this.relief, x, z); // ca. −1,9 … 1,9
    return Terrain.waveSum(this.hills, x, z) + far * (60 + 45 * relief);
  }

  /** Höhenprofil entlang der Piste: geglättete Hügel plus Kuppen. */
  buildTrackProfile() {
    const { points, N } = this.track;
    const raw = points.map((p) => Terrain.waveSum(this.hills, p.x, p.y));
    const s = TERRAIN.trackSmoothing;
    this.trackHeights = raw.map((_, i) => {
      let sum = 0;
      for (let k = -s; k <= s; k++) sum += raw[(i + k + N) % N];
      return sum / (2 * s + 1);
    });
    for (const c of TERRAIN.crests) {
      const center = c.at * N;
      for (let i = 0; i < N; i++) {
        let di = Math.abs(i - center);
        di = Math.min(di, N - di);
        this.trackHeights[i] += c.height * Math.exp(-((di / c.width) ** 2));
      }
    }
  }

  /**
   * Pistenhöhe an (x, z), linear entlang des Streckenabschnitts interpoliert
   * (ohne Interpolation entstünde eine Treppe mit ca. 13 Einheiten Stufenbreite).
   */
  trackHeightAt(x, z, i) {
    const { points, N } = this.track;
    const project = (j) => {
      const p = points[j];
      const q = points[(j + 1) % N];
      const dx = q.x - p.x;
      const dz = q.y - p.y;
      return ((x - p.x) * dx + (z - p.y) * dz) / (dx * dx + dz * dz || 1);
    };
    let j = i;
    let t = project(j);
    if (t < 0) {
      j = (i - 1 + N) % N;
      t = project(j);
    }
    t = Utils.clamp(t, 0, 1);
    return this.trackHeights[j] + (this.trackHeights[(j + 1) % N] - this.trackHeights[j]) * t;
  }

  /** Höhe aus Streckennähe und freiem Gelände; gibt auch die Absenkung unter der Piste zurück. */
  computeHeight(x, z) {
    const { track } = this;
    const near = track.nearest(x, z);
    const band = track.roadWidth / 2 + track.vergeWidth;
    const w = smoothstep(band + TERRAIN.blendStart, band + TERRAIN.blendEnd, near.dist);
    let h = Utils.lerp(this.trackHeightAt(x, z, near.index), this.freeHeight(x, z, near.dist), w);

    // Am Rand des Rasters weich auf 0 auslaufen
    const edge = Math.min(x - this.x0, this.x1 - x, z - this.z0, this.z1 - z);
    h *= smoothstep(0, TERRAIN.edgeFade, edge);

    const dip = TERRAIN.roadDip * (1 - smoothstep(band, band + 20, near.dist));
    return { h, dip };
  }

  buildGrid() {
    const { track } = this;
    const c = TERRAIN.cell;
    this.x0 = -TERRAIN.margin;
    this.z0 = -TERRAIN.margin;
    this.nx = Math.ceil((track.width + 2 * TERRAIN.margin) / c);
    this.nz = Math.ceil((track.height + 2 * TERRAIN.margin) / c);
    this.x1 = this.x0 + this.nx * c;
    this.z1 = this.z0 + this.nz * c;

    const count = (this.nx + 1) * (this.nz + 1);
    this.heights = new Float32Array(count);
    this.meshHeights = new Float32Array(count);
    for (let iz = 0; iz <= this.nz; iz++) {
      for (let ix = 0; ix <= this.nx; ix++) {
        const { h, dip } = this.computeHeight(this.x0 + ix * c, this.z0 + iz * c);
        const i = iz * (this.nx + 1) + ix;
        this.heights[i] = h;
        this.meshHeights[i] = h - dip;
      }
    }
  }

  /** Bilineare Interpolation im Raster. */
  sample(arr, x, z) {
    const c = TERRAIN.cell;
    const fx = Utils.clamp((x - this.x0) / c, 0, this.nx - 1e-6);
    const fz = Utils.clamp((z - this.z0) / c, 0, this.nz - 1e-6);
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const row = this.nx + 1;
    const i = iz * row + ix;
    const a = arr[i] + (arr[i + 1] - arr[i]) * tx;
    const b = arr[i + row] + (arr[i + row + 1] - arr[i + row]) * tx;
    return a + (b - a) * tz;
  }

  /** Bodenhöhe für Physik und Objekte. */
  heightAt(x, z) {
    return this.sample(this.heights, x, z);
  }

  /** Höhe des sichtbaren Gelände-Meshes (unter der Piste leicht abgesenkt). */
  groundMeshHeight(x, z) {
    return this.sample(this.meshHeights, x, z);
  }

  /** Steigung (dh/dx, dh/dz) per zentralem Differenzenquotient. */
  gradientAt(x, z, out = { x: 0, y: 0 }) {
    const e = TERRAIN.cell * 0.5;
    out.x = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e);
    out.y = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
    return out;
  }
}
