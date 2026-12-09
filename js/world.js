'use strict';

const SKY_TOP = 0x5b9bd5;
const SKY_HORIZON = 0xcfe3ee;

/** Erzeugt prozedurale Texturen auf einem Canvas. */
function makeTexture(size, draw, anisotropy = 1) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function speckle(ctx, size, rand, count, colors, minS, maxS) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    const s = minS + rand() * (maxS - minS);
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }
}

/** Baut die komplette 3D-Szenerie rund um die Strecke. */
class World {
  constructor(scene, track, renderer, terrain) {
    this.scene = scene;
    this.track = track;
    this.terrain = terrain;
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.rand = Utils.seededRandom(4242);
    this.gatePosts = [];   // Kollisionskreise der Torpfosten

    this.addSkyAndLights();
    this.addGround();
    this.addRoad();
    this.addMarkerPosts();
    this.addStartLine();
    this.addGate(0, 'START · ZIEL', '#111111', '#ffffff');
    track.checkpoints.forEach((cp, i) => this.addGate(cp, `CHECKPOINT ${i + 1}`, '#f5c542', '#111111'));
    this.addTrees();
    this.addMountains();
    // Zuschauer und Streckendeko (js/scenery.js); Tor- und Leitpfosten bleiben frei
    this.scenery = new TrackScenery(scene, track, terrain,
      this.gatePosts.concat(this.postSpots.map((p) => ({ x: p.x, y: p.z, r: 3 }))));
  }

  // ---------------------------------------------------------------- Himmel & Licht

  addSkyAndLights() {
    const sky = document.createElement('canvas');
    sky.width = 2;
    sky.height = 256;
    const ctx = sky.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#' + SKY_TOP.toString(16).padStart(6, '0'));
    grad.addColorStop(0.55, '#' + SKY_HORIZON.toString(16).padStart(6, '0'));
    grad.addColorStop(1, '#' + SKY_HORIZON.toString(16).padStart(6, '0'));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2, 256);
    this.scene.background = new THREE.CanvasTexture(sky);
    this.scene.fog = new THREE.Fog(SKY_HORIZON, 900, 4200);

    this.scene.add(new THREE.HemisphereLight(0xdceeff, 0x4a6b2e, 0.7));

    const sun = new THREE.DirectionalLight(0xfff0d0, 0.85);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -450;
    sc.right = 450;
    sc.top = 450;
    sc.bottom = -450;
    sc.near = 50;
    sc.far = 2000;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;
    this.sunOffset = new THREE.Vector3(-380, 700, -260);
  }

  /** Der Schattenbereich wandert mit dem Auto mit. */
  followSun(x, z, y = 0) {
    this.sun.position.set(x + this.sunOffset.x, y + this.sunOffset.y, z + this.sunOffset.z);
    this.sun.target.position.set(x, y, z);
  }

  // ---------------------------------------------------------------- Boden & Strecke

  addGround() {
    const { track } = this;
    const size = Math.max(track.width, track.height) + 9000;
    const tex = makeTexture(256, (ctx, s) => {
      ctx.fillStyle = '#4c7a36';
      ctx.fillRect(0, 0, s, s);
      speckle(ctx, s, this.rand, 2600, ['rgba(30,60,20,0.35)', 'rgba(120,160,80,0.3)', 'rgba(70,110,45,0.4)'], 2, 6);
    }, this.aniso);
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    const TILE = 220;   // Texturkachel in Welt-Einheiten, für alle Bodenflächen gleich

    /** Ebene von (ax, az) bis (bx, bz) mit Unterteilung; UV aus Weltkoordinaten. */
    const groundPatch = (ax, az, bx, bz, segX, segZ, heightFn) => {
      const geo = new THREE.PlaneGeometry(bx - ax, bz - az, segX, segZ);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + (ax + bx) / 2;
        const z = pos.getZ(i) + (az + bz) / 2;
        pos.setXYZ(i, x, heightFn(x, z), z);
        uv.setXY(i, x / TILE, z / TILE);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // Gelände-Mesh aus der Höhenkarte (Rasterpunkte = Höhenkarte)
    const t = this.terrain;
    groundPatch(t.x0, t.z0, t.x1, t.z1, t.nx, t.nz, (x, z) => t.groundMeshHeight(x, z));

    // Weite Ebene auf Höhe 0 rund um das Gelände: vier Streifen ohne Überlappung,
    // das Gelände läuft an seinem Rand genau auf Höhe 0 aus
    const ox = track.width / 2 - size / 2;
    const oz = track.height / 2 - size / 2;
    const flat = () => 0;
    groundPatch(ox, oz, t.x0, oz + size, 1, 1, flat);            // links
    groundPatch(t.x1, oz, ox + size, oz + size, 1, 1, flat);     // rechts
    groundPatch(t.x0, oz, t.x1, t.z0, 1, 1, flat);               // oben
    groundPatch(t.x0, t.z1, t.x1, oz + size, 1, 1, flat);        // unten
  }

  /** Band entlang der Mittellinie (Stützpunkte from … to) mit der halben Breite halfWidth. */
  ribbon(halfWidth, y, material, tileLength, from = 0, to = this.track.N) {
    const { points, N } = this.track;
    const pos = [];
    const uv = [];
    const idx = [];
    let v = 0;
    for (let i = from; i <= to; i++) {
      const p = points[i % N];
      const n = this.track.normalAt(i % N);
      if (i > from) {
        const q = points[(i - 1) % N];
        v += Math.hypot(p.x - q.x, p.y - q.y) / tileLength;
      }
      // links (−Normale) und rechts (+Normale), jeweils auf Geländehöhe + y
      const lx = p.x - n.x * halfWidth;
      const lz = p.y - n.y * halfWidth;
      const rx = p.x + n.x * halfWidth;
      const rz = p.y + n.y * halfWidth;
      pos.push(lx, this.terrain.heightAt(lx, lz) + y, lz);
      pos.push(rx, this.terrain.heightAt(rx, rz) + y, rz);
      uv.push(0, v, 1, v);
    }
    for (let i = 0; i < to - from; i++) {
      const a = 2 * i;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();   // Dreiecke zeigen nach oben (+Y), auch am Hang
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  addRoad() {
    const { track } = this;
    const rand = this.rand;

    const gravel = makeTexture(256, (ctx, s) => {
      ctx.fillStyle = '#b99c6b';
      ctx.fillRect(0, 0, s, s);
      // Spurrillen
      for (const u of [0.3, 0.7]) {
        const g = ctx.createLinearGradient((u - 0.08) * s, 0, (u + 0.08) * s, 0);
        g.addColorStop(0, 'rgba(110,85,50,0)');
        g.addColorStop(0.5, 'rgba(110,85,50,0.45)');
        g.addColorStop(1, 'rgba(110,85,50,0)');
        ctx.fillStyle = g;
        ctx.fillRect((u - 0.08) * s, 0, 0.16 * s, s);
      }
      speckle(ctx, s, rand, 5000, ['rgba(90,70,40,0.45)', 'rgba(235,215,175,0.45)', 'rgba(140,115,80,0.5)'], 1, 3);
    }, this.aniso);

    const verge = makeTexture(128, (ctx, s) => {
      ctx.fillStyle = '#8c7a4e';
      ctx.fillRect(0, 0, s, s);
      speckle(ctx, s, rand, 1400, ['rgba(70,100,40,0.5)', 'rgba(60,45,25,0.4)', 'rgba(170,150,110,0.4)'], 1, 4);
    }, this.aniso);

    const asphalt = makeTexture(256, (ctx, s) => {
      ctx.fillStyle = '#47494c';
      ctx.fillRect(0, 0, s, s);
      speckle(ctx, s, rand, 6000, ['rgba(20,20,22,0.5)', 'rgba(120,122,126,0.35)', 'rgba(70,72,76,0.5)'], 1, 2);
      // Fahrspuren etwas dunkler und glatter gefahren
      for (const u of [0.3, 0.7]) {
        ctx.fillStyle = 'rgba(25,25,28,0.18)';
        ctx.fillRect((u - 0.07) * s, 0, 0.14 * s, s);
      }
      // weiße Randlinien und gestrichelte Mittellinie
      ctx.fillStyle = '#e8e8e2';
      ctx.fillRect(0.03 * s, 0, 0.025 * s, s);
      ctx.fillRect(0.945 * s, 0, 0.025 * s, s);
      ctx.fillRect(0.4925 * s, 0, 0.015 * s, s * 0.5);
    }, this.aniso);

    const half = track.roadWidth / 2;
    this.ribbon(half + track.vergeWidth, 0.3,
      new THREE.MeshLambertMaterial({ map: verge, side: THREE.DoubleSide }), 90);
    const gravelMat = new THREE.MeshLambertMaterial({ map: gravel, side: THREE.DoubleSide });
    const asphaltMat = new THREE.MeshLambertMaterial({ map: asphalt, side: THREE.DoubleSide });
    for (const sec of track.sections) {
      this.ribbon(half, sec.asphalt ? 0.62 : 0.6, sec.asphalt ? asphaltMat : gravelMat,
        sec.asphalt ? 140 : 160, sec.from, sec.to);
    }
  }

  /** Rot-weiße Leitpfosten entlang beider Fahrbahnränder. */
  addMarkerPosts() {
    const { track } = this;
    const spots = [];
    const off = track.roadWidth / 2 + track.vergeWidth + 6;
    for (let i = 0; i < track.N; i += 14) {
      const p = track.points[i];
      const n = track.normalAt(i);
      for (const s of [-1, 1]) spots.push({ x: p.x + n.x * off * s, z: p.y + n.y * off * s });
    }
    this.postSpots = spots;
    // Umfahrbar: Treffer und Flugphase berechnet MarkerPosts (js/posts.js)
    this.markerPosts = new MarkerPosts(this.scene, spots, (x, z) => this.terrain.heightAt(x, z));
  }

  addStartLine() {
    const { track } = this;
    const sq = 10;
    const rows = 2;
    const cols = Math.ceil(track.roadWidth / sq);
    // Textur: u quer zur Fahrbahn (cols Felder), v in Fahrtrichtung (rows Felder)
    const c = document.createElement('canvas');
    c.width = cols * 16;
    c.height = rows * 16;
    const ctx = c.getContext('2d');
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        ctx.fillStyle = (r + k) % 2 === 0 ? '#ffffff' : '#111111';
        ctx.fillRect(k * 16, r * 16, 16, 16);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    const mat = new THREE.MeshLambertMaterial({
      map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    // Als kurzes Band über den ersten Streckenabschnitt – folgt so dem Gelände
    const a = track.points[0];
    const b = track.points[1];
    this.ribbon(track.roadWidth / 2, 0.8, mat, Math.hypot(b.x - a.x, b.y - a.y), 0, 1);
  }

  /** Torbogen mit Banner quer über die Strecke. */
  addGate(index, text, bg, fg) {
    const { track } = this;
    const p = track.points[index];
    const span = track.roadWidth + 2 * track.vergeWidth + 16;
    const dir = track.directionAt(index);
    const group = new THREE.Group();
    // Pfosten 2 Einheiten in den Boden, damit sie auch am Hang nicht schweben
    group.position.set(p.x, this.terrain.heightAt(p.x, p.y) - 2, p.y);
    group.rotation.y = -dir;
    for (const s of [-1, 1]) {
      this.gatePosts.push({
        x: p.x - Math.sin(dir) * (s * span) / 2,
        y: p.y + Math.cos(dir) * (s * span) / 2,
        r: 4,
      });
    }

    const postMat = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(5, 80, 5), postMat);
      post.position.set(0, 40, (s * span) / 2);
      group.add(post);
    }

    const c = document.createElement('canvas');
    // Seitenverhältnis passend zur Bannerfläche, damit die Schrift nicht verzerrt wird
    c.height = 128;
    c.width = Math.round((128 * (span + 5)) / 18);
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
    ctx.fillStyle = fg;
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, c.width / 2, c.height / 2 + 4);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = this.aniso;

    const plain = new THREE.MeshLambertMaterial({ color: new THREE.Color(bg) });
    const banner = new THREE.MeshLambertMaterial({ map: tex });
    // Reihenfolge der Box-Seiten: +X, −X, +Y, −Y, +Z, −Z
    const bannerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3, 18, span + 5),
      [banner, banner, plain, plain, plain, plain]
    );
    bannerMesh.position.set(0, 72, 0);
    group.add(bannerMesh);

    group.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    this.scene.add(group);
  }

  // ---------------------------------------------------------------- Bäume & Berge

  addTrees() {
    const trees = this.track.trees;
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.25, 1, 6);
    trunkGeo.translate(0, 0.5, 0);
    const crownGeo = new THREE.ConeGeometry(1, 1, 8);
    crownGeo.translate(0, 0.5, 0);

    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x5a3d22 }), trees.length);
    const crownsLow = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), trees.length);
    const crownsHigh = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), trees.length);

    const d = new THREE.Object3D();
    const col = new THREE.Color();
    trees.forEach((t, i) => {
      const h = t.r * 4.2;
      const ground = this.terrain.heightAt(t.x, t.y);
      // Stamm reicht je nach Hangneigung tiefer in den Boden (am Hang kein Schweben)
      const gr = this.terrain.gradientAt(t.x, t.y);
      const sink = 1 + Math.hypot(gr.x, gr.y) * t.r * 1.3 * 0.25;
      d.position.set(t.x, ground - sink, t.y);
      d.rotation.set(0, t.rot, 0);
      d.scale.set(t.r * 1.3, h * 0.35 + sink, t.r * 1.3);
      d.updateMatrix();
      trunks.setMatrixAt(i, d.matrix);

      d.position.set(t.x, ground + h * 0.22, t.y);
      d.scale.set(t.r * 1.25, h * 0.55, t.r * 1.25);
      d.updateMatrix();
      crownsLow.setMatrixAt(i, d.matrix);

      d.position.set(t.x, ground + h * 0.5, t.y);
      d.scale.set(t.r * 0.9, h * 0.5, t.r * 0.9);
      d.updateMatrix();
      crownsHigh.setMatrixAt(i, d.matrix);

      const g = 0.32 + t.shade * 0.18;
      col.setRGB(g * 0.35, g, g * 0.35);
      crownsLow.setColorAt(i, col);
      col.setRGB(g * 0.45, g * 1.15, g * 0.4);
      crownsHigh.setColorAt(i, col);
    });

    for (const mesh of [trunks, crownsLow, crownsHigh]) {
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
  }

  addMountains() {
    const { track } = this;
    const cx = track.width / 2;
    const cz = track.height / 2;
    const baseR = Math.hypot(track.width, track.height) / 2 + 1400;
    const mat = new THREE.MeshLambertMaterial({ color: 0x6d8a6a, flatShading: true });
    const snow = new THREE.MeshLambertMaterial({ color: 0xf2f5f7, flatShading: true });
    const rand = this.rand;
    const count = 46;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand() * 0.1;
      const r = baseR + rand() * 900;
      const h = 500 + rand() * 900;
      const w = 600 + rand() * 700;
      const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 7), mat);
      m.position.set(cx + Math.cos(a) * r, h / 2 - 20, cz + Math.sin(a) * r);
      m.rotation.y = rand() * Math.PI;
      this.scene.add(m);
      if (h > 1050) {
        const capH = h * 0.22;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.22 * 1.02, capH, 7), snow);
        cap.position.set(m.position.x, h - 20 - capH / 2 + 1, m.position.z);
        cap.rotation.y = m.rotation.y;
        this.scene.add(cap);
      }
    }
  }
}
