'use strict';

/**
 * Karosserie des Kompaktwagens aus einem fertigen 3D-Modell (Meter, Modellkoordinaten:
 * +X vorne, +Y oben, +Z rechts, Boden bei y = 0). Die Daten erzeugt
 * tools/convert_compact.py in js/modelCompactData.js (COMPACT_MODEL_DATA).
 * Räder und Lenkrad sind eigene Teile, damit sie sich drehen; Kennzeichen,
 * Startnummern und Farben kommen von hier.
 */
const COMPACT_BODY = {
  paint: 0xb3121c,              // Lack
  plateText: ['K', 'XU 400'],   // Kennzeichen: Unterscheidungszeichen, Erkennungsnummer
  number: '12',                 // Startnummer an den Türen
  axleFront: 1.139,             // Lage der Vorderachse im Modell (x)
  rallyRaise: 0.03,             // Rallyefahrwerk: Karosserie höher als in der Vorlage (m)
  // Material je Materialname der Vorlage: [Farbe (null = Lack), Glanz (0 = matt), Deckkraft]
  materials: {
    carpaint: [null, 70, 1],
    black: [0x121212, 12, 1],
    chrome: [0xc8ccd0, 110, 1],
    interior: [0x2a2a2c, 0, 1],
    mirror: [0x9aa4ae, 120, 1],
    rim: [0xd6d8da, 90, 1],
    rim_second: [0xb8bbbe, 70, 1],
    tire: [0x171717, 0, 1],
    windowglass: [0x1d2a33, 100, 0.45],
    clearglass: [0xdfe8ee, 120, 0.3],
    orangeglass: [0xff8c1a, 80, 0.8],
    redglass: [0xb00d14, 80, 0.85],
  },
};

/** Material zu einem Materialnamen der Vorlage; Gläser sind durchsichtig und schreiben keine Tiefe. */
function compactMaterial(name) {
  const [color, shininess, opacity] = COMPACT_BODY.materials[name] || COMPACT_BODY.materials.black;
  const params = { color: color === null ? COMPACT_BODY.paint : color, side: THREE.DoubleSide };
  if (opacity < 1) Object.assign(params, { transparent: true, opacity, depthWrite: false });
  if (!shininess) return new THREE.MeshLambertMaterial(params);
  return new THREE.MeshPhongMaterial({ ...params, shininess, specular: shininess > 90 ? 0x888888 : 0x333333 });
}

/**
 * Deutsches Kennzeichen als Canvas-Textur (520 × 110 mm, 2 px/mm):
 * Euroband, Unterscheidungszeichen, Plaketten, Erkennungsnummer.
 * rear = true: zusätzlich die runde Prüfplakette.
 */
function compactPlateTexture(rear) {
  const c = document.createElement('canvas');
  c.width = 1040;
  c.height = 220;
  const ctx = c.getContext('2d');
  const round = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  ctx.fillStyle = '#111';
  round(0, 0, 1040, 220, 18);
  ctx.fill();
  ctx.fillStyle = '#f4f4f0';
  round(8, 8, 1024, 204, 12);
  ctx.fill();
  // Euroband mit Sternenkreis und Länderkennung
  ctx.fillStyle = '#1f3f9a';
  round(8, 8, 90, 204, 12);
  ctx.fill();
  ctx.fillRect(60, 8, 38, 204);
  ctx.fillStyle = '#f5c400';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(53 + Math.cos(a) * 26, 68 + Math.sin(a) * 26, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('D', 53, 168);
  // Schrift: schmale, fette Groteskschrift, zusätzlich etwas gestaucht
  ctx.fillStyle = '#111';
  ctx.textAlign = 'left';
  ctx.font = 'bold 172px "DIN Condensed", "DIN Alternate", "Arial Narrow", sans-serif';
  const squeeze = 0.8;
  const drawText = (text, x) => {
    ctx.save();
    ctx.translate(x, 118);
    ctx.scale(squeeze, 1);
    ctx.fillText(text, 0, 0);
    ctx.restore();
    return x + ctx.measureText(text).width * squeeze;
  };
  const [district, ident] = COMPACT_BODY.plateText;
  // Plaketten zwischen Unterscheidungszeichen und Erkennungsnummer
  const sx = drawText(district, 128) + 46;
  const sticker = (y, fill, line) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(sx, y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    ctx.stroke();
  };
  if (rear) sticker(66, '#e8a6c8', '#7a4060');
  sticker(rear ? 152 : 110, '#d9d9d9', '#555');
  ctx.fillStyle = '#111';
  drawText(ident, sx + 52);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Startnummernfeld für die Türen: füllt das Rechteck rect (Seitenansicht,
 * x0, y0, x1, y1 in m), der Rand ist durchsichtig (alphaTest).
 */
function compactNumberTexture(rect) {
  const pxPerM = 400;
  const c = document.createElement('canvas');
  c.width = Math.round((rect[2] - rect[0]) * pxPerM);
  c.height = Math.round((rect[3] - rect[1]) * pxPerM);
  const ctx = c.getContext('2d');
  const m = 10;
  ctx.fillStyle = '#111';
  ctx.fillRect(m, m, c.width - 2 * m, c.height - 2 * m);
  ctx.fillStyle = '#fff';
  ctx.fillRect(m + 8, m + 8, c.width - 2 * m - 16, c.height - 2 * m - 16);
  ctx.fillStyle = '#111';
  ctx.font = `bold ${Math.round(c.height * 0.7)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(COMPACT_BODY.number, c.width / 2, c.height * 0.54);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

CAR_BODIES.compact = {
  build(shell, spec) {
    const B = COMPACT_BODY;
    const data = COMPACT_MODEL_DATA;
    const G = CarGeometry;
    const materials = {};
    const material = (name) => (materials[name] = materials[name] || compactMaterial(name));

    // Räder auf den Reifenradius der Physik skalieren; die Karosserie hebt sich um
    // denselben Betrag plus Höherlegung, damit sie zu den Rädern passt
    const modelRadius = data.wheelCenter[1];
    const tireRadius = spec.wheelRadius / WORLD_SCALE;
    const car = new THREE.Group();
    car.position.y = tireRadius - modelRadius + B.rallyRaise;
    shell.add(car);

    const wheelParts = [];
    const steerSpin = new THREE.Group();
    const numberTex = compactNumberTexture(data.decalRect);
    const numberMat = new THREE.MeshLambertMaterial({
      map: numberTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2,
    });
    for (const { part, material: matName, geometry } of G.decodeMeshes(data)) {
      if (part === 'wheel') {
        wheelParts.push(new THREE.Mesh(geometry, material(matName)));
      } else if (part === 'steer') {
        steerSpin.add(new THREE.Mesh(geometry, material(matName)));
      } else if (part === 'decalL' || part === 'decalR') {
        // Seitenprojektion; links gespiegelt, damit die Zahl lesbar bleibt
        const [x0, y0, x1, y1] = data.decalRect;
        if (part === 'decalR') G.sideUV(geometry, x0, x1, y0, y1);
        else G.sideUV(geometry, x1, x0, y0, y1);
        car.add(new THREE.Mesh(geometry, numberMat));
      } else {
        car.add(new THREE.Mesh(geometry, material(matName)));
      }
    }

    // Kennzeichen vorne und hinten (eigene Schilder statt der Vorlage)
    for (const p of data.plates) {
      const front = p.normal[0] > 0;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.width, p.height),
        new THREE.MeshLambertMaterial({ map: compactPlateTexture(!front) }));
      mesh.position.set(p.center[0] + (front ? 1 : -1) * (p.depth / 2 + 0.002), p.center[1], p.center[2]);
      mesh.rotation.y = front ? Math.PI / 2 : -Math.PI / 2;
      car.add(mesh);
    }

    // Lenkrad: dreht um die Lenksäule (lokale x-Achse der Gruppe)
    const holder = new THREE.Group();
    holder.position.set(...data.steering.center);
    holder.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(...data.steering.axis).normalize());
    holder.add(steerSpin);
    car.add(holder);

    // Räder: Vorlage ist das rechte Vorderrad (Mitte im Ursprung, Außenseite +z),
    // in Welt-Einheiten; links gespiegelt
    const wheelScale = (tireRadius / modelRadius) * WORLD_SCALE;
    const createWheel = (left) => {
      const g = new THREE.Group();
      for (const m of wheelParts) g.add(m.clone());
      g.scale.set(wheelScale, wheelScale, left ? -wheelScale : wheelScale);
      return g;
    };

    const lift = car.position.y;
    return {
      scale: WORLD_SCALE,
      axleFront: B.axleFront,
      // Augenpunkt des Fahrers und Blickziel, Motorhauben-Kamera (vorwärts und rückwärts)
      eye: [-0.1, 1.1 + lift, -0.34],
      look: [9, 0.95 + lift, -0.34],
      hoodEye: [1.42, 0.97 + lift, 0],
      hoodLook: [12.1, 0.6 + lift, 0],
      hoodBackEye: [-1.81, 1.05 + lift, 0],
      hoodBackLook: [-12.9, 0.9 + lift, 0],
      wheel: { z: data.wheelCenter[2] * WORLD_SCALE, create: createWheel },
      buildInterior: (model) => {
        model.steeringWheel = steerSpin;
      },
    };
  },
};
