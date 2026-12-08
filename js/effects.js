'use strict';

/** Staubwolken als Punktpartikel mit eigenem Shader (Größe und Transparenz pro Partikel). */
class Dust {
  constructor(max = 700) {
    this.max = max;
    this.list = [];

    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.sizes = new Float32Array(max);
    this.alphas = new Float32Array(max);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('psize', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('palpha', new THREE.BufferAttribute(this.alphas, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    this.geometry = geo;

    this.material = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 } },
      vertexShader: `
        attribute vec3 pcolor;
        attribute float psize;
        attribute float palpha;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = pcolor;
          vAlpha = palpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = psize * uScale / max(-mv.z, 1.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(vColor, vAlpha * (1.0 - d * 2.0));
        }`,
      transparent: true,
      depthWrite: false,
    });

    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.tmpColor = new THREE.Color();
  }

  /** Umrechnung Weltgröße → Pixelgröße passend zur Kamera. */
  setScale(viewportHeightPx, fovDeg) {
    this.material.uniforms.uScale.value = viewportHeightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
  }

  clear() {
    this.list.length = 0;
    this.geometry.setDrawRange(0, 0);
  }

  /** Staubpartikel am Bodenpunkt (x, groundY, z). */
  spawn(x, groundY, z, vx, vz, color) {
    if (this.list.length >= this.max) this.list.shift();
    const life = 0.7 + Math.random() * 0.8;
    this.tmpColor.set(color);
    this.list.push({
      x, y: groundY + 3, z,
      vx: vx * 0.15 + (Math.random() - 0.5) * 50,
      vy: 6 + Math.random() * 14,
      vz: vz * 0.15 + (Math.random() - 0.5) * 50,
      size: 8 + Math.random() * 8,
      life,
      maxLife: life,
      r: this.tmpColor.r,
      g: this.tmpColor.g,
      b: this.tmpColor.b,
    });
  }

  update(dt) {
    const damp = Math.max(0, 1 - 1.8 * dt);
    for (const p of this.list) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= damp;
      p.vz *= damp;
      p.size += 22 * dt;
      p.life -= dt;
    }
    this.list = this.list.filter((p) => p.life > 0);

    this.list.forEach((p, i) => {
      this.positions[i * 3] = p.x;
      this.positions[i * 3 + 1] = p.y;
      this.positions[i * 3 + 2] = p.z;
      this.colors[i * 3] = p.r;
      this.colors[i * 3 + 1] = p.g;
      this.colors[i * 3 + 2] = p.b;
      this.sizes[i] = p.size;
      this.alphas[i] = 0.5 * (p.life / p.maxLife);
    });
    const attrs = this.geometry.attributes;
    attrs.position.needsUpdate = true;
    attrs.pcolor.needsUpdate = true;
    attrs.psize.needsUpdate = true;
    attrs.palpha.needsUpdate = true;
    this.geometry.setDrawRange(0, this.list.length);
  }
}

/** Reifenspuren als Ringpuffer flacher Streifen (ein InstancedMesh). */
class SkidMarks {
  constructor(max = 4000) {
    this.max = max;
    this.next = 0;

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    // Undurchsichtig, damit sich überlappende Segmente nicht zu dunklen Streifen aufaddieren
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;

    const black = new THREE.Color(0x000000);
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, black);

    this.dummy = new THREE.Object3D();
    this.dummy.rotation.order = 'YZX';   // Gieren, dann Steigung (um die lokale Z-Achse)
    this.color = new THREE.Color();
  }

  clear() {
    this.next = 0;
    this.mesh.count = 0;
  }

  /** Streifen von (x1, y1, z1) nach (x2, y2, z2); y = Bodenhöhe. */
  add(x1, y1, z1, x2, y2, z2, width, color) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.5 || len > 60) return;
    const d = this.dummy;
    d.position.set((x1 + x2) / 2, (y1 + y2) / 2 + 1.1, (z1 + z2) / 2);
    // erst um die Hochachse in Spurrichtung drehen, dann der Steigung nach kippen
    d.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(y2 - y1, len));
    d.scale.set(len + 0.2, 1, width);
    d.updateMatrix();
    this.mesh.setMatrixAt(this.next, d.matrix);
    this.mesh.setColorAt(this.next, this.color.set(color));
    this.next = (this.next + 1) % this.max;
    this.mesh.count = Math.min(this.max, Math.max(this.mesh.count, this.next === 0 ? this.max : this.next));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}
