'use strict';

/**
 * Hilfsfunktionen für die Automodelle: Modelldaten aus tools/convert_*.py
 * entpacken und Texturkoordinaten für Aufkleber setzen. Kennt nur THREE.
 */
const CarGeometry = {
  /**
   * Entpackt Modelldaten aus tools/convert_*.py: Base64-Block mit quantisierten
   * Positionen (Int16, auf min … max skaliert), Normalen (Int8), optional
   * Texturkoordinaten (Uint16) und Indizes.
   * Gibt je Teil { part, material, geometry } zurück.
   */
  decodeMeshes(data) {
    const bin = atob(data.blob);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const buf = bytes.buffer;
    return data.meshes.map((m) => {
      const q = new Int16Array(buf, m.position, m.vertices * 3);
      const pos = new Float32Array(m.vertices * 3);
      for (let i = 0; i < q.length; i++) {
        const k = i % 3;
        pos[i] = m.min[k] + ((q[i] + 32768) / 65535) * (m.max[k] - m.min[k]);
      }
      const nq = new Int8Array(buf, m.normal, m.vertices * 4);
      const nrm = new Float32Array(m.vertices * 3);
      for (let i = 0; i < m.vertices; i++) {
        const x = nq[4 * i];
        const y = nq[4 * i + 1];
        const z = nq[4 * i + 2];
        const len = Math.hypot(x, y, z) || 1;
        nrm[3 * i] = x / len;
        nrm[3 * i + 1] = y / len;
        nrm[3 * i + 2] = z / len;
      }
      const index = m.index32
        ? new Uint32Array(buf.slice(m.index, m.index + m.indices * 4))
        : new Uint16Array(buf.slice(m.index, m.index + m.indices * 2));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      if (m.uv !== undefined) {
        // Texturkoordinaten (Uint16, auf uvMin … uvMax skaliert)
        const qu = new Uint16Array(buf, m.uv, m.vertices * 2);
        const uv = new Float32Array(m.vertices * 2);
        for (let i = 0; i < qu.length; i++) {
          const k = i % 2;
          uv[i] = m.uvMin[k] + (qu[i] / 65535) * (m.uvMax[k] - m.uvMin[k]);
        }
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      }
      geo.setIndex(new THREE.BufferAttribute(index, 1));
      geo.computeBoundingSphere();
      return { part: m.part, material: m.material, geometry: geo };
    });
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
};
