'use strict';

// Maße und Farben der Karosserie in Welt-Einheiten (1 m = WORLD_SCALE).
// Vorbild ist ein kurzes Gruppe-B-Rallyecoupé Mitte der 1980er Jahre:
// lange Front mit großer Schürze, kurzer Radstand, kurzes Heck, großer Heckflügel.
const GROUP_B_BODY = {
  halfWidth: 10.8,        // Unterbau (Türen), halbe Breite
  cabinHalfWidth: 10.4,   // Fahrgastzelle an der Brüstung, halbe Breite
  tumblehome: 0.17,       // Einzug der Fahrgastzelle bis zum Dach (Anteil)
  flareZ: [9.6, 12.4],    // Kotflügelverbreiterungen (z innen, außen)
  flareBand: 1.4,         // Breite der Wulst um den Radausschnitt
  sill: 3.6,              // Unterkante der Karosserie
  belt: 15.8,             // Brüstungslinie
  roof: 24.35,            // höchster Punkt des Dachs
  tail: -20.4,            // Heckblech
  archFront: 8.0,         // Radius Radausschnitt vorne
  archRear: 7.8,          // Radius Radausschnitt hinten
  liveryY: [0, 26],       // Höhenbereich der Lackierungs-Textur
  axleFront: 11.235,      // Lage der Vorderachse im Modell (Radausschnitte)
  axleRear: -12.117,      // Lage der Hinterachse im Modell
  white: 0xf4f4f0,
  yellow: 0xf2c21b,
  grey: 0x6b7177,
};

/**
 * Karosserie des Gruppe-B-Autos aus eigenen Geometrien (Profile, Extrusion).
 * Koordinaten in Welt-Einheiten, lokale Achsen wie CarModel. Fahrer sitzt links (−Z).
 */
CAR_BODIES.groupB = {
  build(shell, spec) {
    const B = GROUP_B_BODY;
    const W = spec.width;
    const R = spec.wheelRadius;
    const xF = B.axleFront;
    const xR = B.axleRear;

    // Klassische Gruppe-B-Lackierung: weiße Grundfarbe, gelbe und graue Bänder, graues Dach
    const livery = new THREE.MeshPhongMaterial({ map: groupBLivery(), shininess: 80, specular: 0x444444 });
    const paint = new THREE.MeshPhongMaterial({ color: B.white, shininess: 80, specular: 0x444444 });
    const yellow = new THREE.MeshPhongMaterial({ color: B.yellow, shininess: 70, specular: 0x333333 });
    const grey = new THREE.MeshPhongMaterial({ color: B.grey, shininess: 60, specular: 0x333333 });
    const glass = new THREE.MeshPhongMaterial({ color: 0x1d2b3a, shininess: 120, specular: 0x8899aa });
    const black = new THREE.MeshLambertMaterial({ color: 0x151515 });
    const trim = new THREE.MeshPhongMaterial({ color: 0x202224, shininess: 20, specular: 0x111111 });
    const well = new THREE.MeshLambertMaterial({ color: 0x0b0b0b, side: THREE.DoubleSide });
    const metal = new THREE.MeshPhongMaterial({ color: 0x9a9da0, shininess: 90, specular: 0x666666 });
    const light = new THREE.MeshBasicMaterial({ color: 0xfff6b0 });
    const tail = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    const mirrorGlass = new THREE.MeshBasicMaterial({ color: 0x9fb4c8 });

    const G = CarGeometry;
    const add = (geo, mat, parent = shell) => {
      const m = new THREE.Mesh(geo, mat);
      parent.add(m);
      return m;
    };
    // Teil rechts (z > 0) anlegen und gespiegelt auch links
    const addBoth = (geo, mat) => {
      add(geo, mat);
      add(G.mirrorZ(geo), mat);
    };
    const painted = (geo) => G.smoothNormals(G.heightUV(geo, B.liveryY[0], B.liveryY[1]), 35);

    // --- Unterbau: Seitenprofil mit Radausschnitten, Motorhaube und Heckdeck ---
    const aF = Math.asin((B.sill - R) / B.archFront);   // Winkel, an dem der Ausschnitt unten endet
    const aR = Math.asin((B.sill - R) / B.archRear);
    const aRearTop = (Math.PI * 5) / 6;                  // hinterer Ausschnitt endet am Heck
    const lowerShape = G.roundedShape([
      [21.6, B.sill, 0],          // Kinn
      [23.1, 5.2, 0.6],
      [23.3, 11.8, 1.2],          // Bugfront
      [22.2, 13.9, 1.2],          // Nase oben
      [7.6, 17.1, 0.3],           // Windlauf (lange, keilförmige Haube)
      [7.2, B.belt, 0],
      [-16.0, B.belt, 0],
      [-16.4, 17.0, 0.3],         // kurzes Heckdeck
      [-19.8, 17.0, 0.8],
      [B.tail, 16.0, 0.6],
      [B.tail, 11.6, 0.5],
      ...G.arc(xR, R, B.archRear, aRearTop, aR, 14),
      ...G.arc(xF, R, B.archFront, Math.PI - aF, aF, 16),
    ]);
    add(painted(G.extrude(lowerShape, -B.halfWidth, B.halfWidth, 1.2, 3, 4)), livery);

    // --- Fahrgastzelle: steile Frontscheibe, kurzes Dach, steile Heckscheibe, Einzug nach oben ---
    const ws0 = [7.6, 17.1];      // Frontscheibe unten
    const ws1 = [-0.6, 23.6];     // Frontscheibe oben
    const rw0 = [-11.6, 24.0];    // Heckscheibe oben
    const rw1 = [-16.3, 17.2];    // Heckscheibe unten
    const cabShape = G.roundedShape([
      [8.2, 14.4, 0],
      [ws0[0], ws0[1], 0.3],
      [ws1[0], ws1[1], 1.5],
      [-6.0, B.roof, 0],
      [rw0[0], rw0[1], 1.4],
      [rw1[0], rw1[1], 0.3],
      [-16.6, 14.4, 0],
    ]);
    const taper = (geo) => G.taperZ(geo, B.belt, B.roof, B.tumblehome);
    add(painted(taper(G.extrude(cabShape, -B.cabinHalfWidth, B.cabinHalfWidth, 1.4, 3, 4))), livery);

    // Scheiben: liegen knapp außen auf der Zelle und sind von innen unsichtbar
    const flatWidth = B.cabinHalfWidth - 1.4;
    const pane = (a, b, d0, d1, z, mat, rx, ry) => {
      const pts = [G.along(a, b, d0), G.along(a, b, d1)];
      const geo = taper(G.profileStrip(pts, -z, z, 0.06, rx, ry));
      geo.computeVertexNormals();
      return add(geo, mat);
    };
    const wsLen = Math.hypot(ws1[0] - ws0[0], ws1[1] - ws0[1]);
    pane(ws0, ws1, 0.6, wsLen - 1.8, flatWidth - 0.6, glass, 1, 1);
    const rwLen = Math.hypot(rw1[0] - rw0[0], rw1[1] - rw0[1]);
    pane(rw0, rw1, 1.6, rwLen - 0.6, flatWidth - 0.9, glass, -1, 1);

    // Seitenscheiben und Lufteinlässe im hinteren Seitenfenster
    const side = (pts, mat, out = 0.05) => {
      const geo = taper(G.flatPolygon(pts, B.cabinHalfWidth + out));
      geo.computeVertexNormals();
      addBoth(geo, mat);
    };
    side([[4.45, 17.3], [-7.2, 17.3], [-7.2, 22.1], [-1.55, 22.1]], glass);
    side([[-8.2, 17.3], [-14.05, 17.3], [-10.73, 22.1], [-8.2, 22.1]], trim);
    for (const y of [18.4, 19.6, 20.8]) {
      // Lamellen im Lufteinlass
      const x0 = -14.05 + ((y - 17.3) / 4.8) * 3.32;
      side([[-8.5, y], [x0 + 0.3, y], [x0 + 0.5, y + 0.35], [-8.5, y + 0.35]], grey, 0.12);
    }

    // --- Zierstreifen: gelb mit grauen Kanten über Haube und Heckdeck, gelb über das Dach ---
    // Haube: Bugrundung und Haubenlinie, aber nicht der Radausschnitt darunter
    const hoodY = (x) => 13.9 + ((22.2 - x) / 14.6) * 3.2;
    const hoodPts = G.profilePoints(lowerShape, 4, (x, y) => x >= 7.5 && y >= 12.5 && (x > 19.5 || y >= hoodY(x) - 0.6));
    const deckPts = G.profilePoints(lowerShape, 4, (x, y) => x <= -16.25 && x >= -20.0 && y >= 16.5);
    for (const pts of [hoodPts, deckPts]) {
      add(G.profileStrip(pts, -2.4, 2.4, 0.05, 0, 1), yellow);
      add(G.profileStrip(pts, 2.4, 3.1, 0.05, 0, 1), grey);
      add(G.profileStrip(pts, -3.1, -2.4, 0.05, 0, 1), grey);
    }
    const roofPts = G.profilePoints(cabShape, 4, (x, y) => y >= 23.3 && x <= 0.5 && x >= -12.6);
    const roofStripe = taper(G.profileStrip(roofPts, -2.4, 2.4, 0.06, 0, 1));
    roofStripe.computeVertexNormals();
    add(roofStripe, yellow);

    // Lufteinlässe auf der Motorhaube
    const hoodLine = (x) => [x, hoodY(x)];
    const vent = G.profileStrip([hoodLine(18.6), hoodLine(15.0)], 4.4, 7.4, 0.05, 0, 1);
    addBoth(vent, trim);

    // --- Kotflügelverbreiterungen: Wulst um jeden Radausschnitt ---
    const flareShape = (xc, ri, rearCut) => {
      const ro = ri + B.flareBand;
      const yEnd = B.sill + 0.2;
      const ao = Math.asin((yEnd - R) / ro);
      const ai = Math.asin((yEnd - R) / ri);
      // hinten endet die Wulst am Heckblech
      const aoEnd = rearCut ? Math.acos((B.tail + 0.1 - xc) / ro) : Math.PI - ao;
      const aiEnd = rearCut ? aRearTop : Math.PI - ai;
      return G.roundedShape([
        ...G.arc(xc, R, ro, ao, aoEnd, 14),
        ...G.arc(xc, R, ri, aiEnd, ai, 14),
      ]);
    };
    for (const shape of [flareShape(xF, B.archFront, false), flareShape(xR, B.archRear, true)]) {
      add(painted(G.extrude(shape, B.flareZ[0], B.flareZ[1], 0.6, 2, 4)), livery);
      add(painted(G.extrude(shape, -B.flareZ[1], -B.flareZ[0], 0.6, 2, 4)), livery);
    }

    // Radhäuser: dunkle Auskleidung und Innenwände, damit man nicht durch das Auto sieht
    for (const [x, r, a0, a1, wallZ] of [
      [xF, B.archFront - 0.15, aF, Math.PI - aF, 4.5],
      [xR, B.archRear - 0.15, aR, aRearTop, 5.0],
    ]) {
      const liner = new THREE.CylinderGeometry(r, r, 2 * B.flareZ[1] - 0.2, 20, 1, true, a0 + Math.PI / 2, a1 - a0);
      liner.rotateX(Math.PI / 2);
      liner.translate(x, R, 0);
      add(liner, well);
      const wall = new THREE.CircleGeometry(r, 20, a0, a1 - a0);
      wall.translate(x, R, 0);
      for (const z of [-wallZ, wallZ]) add(wall, well).position.z = z;
    }

    // --- Front: große Schürze mit Spoilerlippe, Lufteinlässe, Scheinwerfer ---
    const apron = G.roundedShape([
      [19.6, 1.8, 0],
      [23.6, 1.8, 0.3],
      [24.2, 2.6, 0.3],
      [23.8, 5.8, 0.4],
      [22.8, 6.4, 0.3],
      [19.6, 4.4, 0],
    ]);
    add(G.smoothNormals(G.extrude(apron, -11.8, 11.8, 0.4, 2, 3), 35), trim);

    const noseLine = (y) => [23.1 + ((y - 5.2) * 0.2) / 6.6, y];
    const noseQuad = (y0, y1, z0, z1, mat) => add(G.profileStrip([noseLine(y0), noseLine(y1)], z0, z1, 0.05, 1, 0), mat);
    noseQuad(6.5, 10.5, -3.8, 3.8, trim);                  // Kühlereinlass Mitte
    for (const s of [-1, 1]) {
      const z0 = s > 0 ? 4.8 : -9.0;
      const z1 = s > 0 ? 9.0 : -4.8;
      noseQuad(6.5, 8.6, z0, z1, trim);                     // seitliche Einlässe
      noseQuad(9.0, 10.6, z0, z1, light);                   // Scheinwerfer
    }

    // Zusatzscheinwerfer (Rallye-Fernlicht) vor dem Kühlergrill
    const lampGeo = new THREE.CylinderGeometry(1.6, 1.6, 1.0, 16);
    lampGeo.rotateZ(Math.PI / 2);
    const lensGeo = new THREE.CircleGeometry(1.35, 16);
    lensGeo.rotateY(Math.PI / 2);
    // Nebelscheinwerfer in der Schürze
    const fogGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.6, 12);
    fogGeo.rotateZ(Math.PI / 2);
    for (const s of [-1, 1]) {
      add(lampGeo, black).position.set(23.8, 8.4, s * 2.2);
      add(lensGeo, light).position.set(24.32, 8.4, s * 2.2);
      add(fogGeo, light).position.set(24.0, 4.0, s * 8.0);
    }

    // --- Heck: Rückleuchten, Heckblende, Auspuff ---
    for (const s of [-1, 1]) {
      const z0 = s > 0 ? 6.0 : -9.2;
      add(G.profileStrip([[B.tail, 12.6], [B.tail, 14.4]], z0, z0 + 3.2, 0.05, -1, 0), tail);
    }
    add(new THREE.BoxGeometry(0.6, 3.6, 15.6), trim).position.set(B.tail + 0.2, 9.9, 0);
    const pipe = new THREE.CylinderGeometry(0.7, 0.7, 3.0, 12, 1, true);
    pipe.rotateZ(Math.PI / 2);
    add(pipe, metal).position.set(B.tail - 0.1, 5.2, 4.2);
    const pipeEnd = new THREE.CircleGeometry(0.62, 12);
    pipeEnd.rotateY(-Math.PI / 2);
    add(pipeEnd, black).position.set(B.tail - 1.5, 5.2, 4.2);

    // --- Großer Heckflügel auf zwei Stützen ---
    const foil = [
      [0, 0.2, 0], [-0.5, 0.95, 0.3], [-2.4, 1.3, 0.8], [-4.6, 1.05, 0],
      [-5.6, 1.6, 0], [-5.75, 1.05, 0], [-4.4, 0.25, 0.4], [-1.6, -0.3, 0.6], [-0.4, -0.25, 0.2],
    ].map(([x, y, r]) => [-16.4 + x, 21.0 + y - x * 0.05, r]);  // leicht angestellt
    add(G.smoothNormals(G.extrude(G.roundedShape(foil), -11.0, 11.0, 0, 1, 3), 35), yellow);
    const plate = G.roundedShape([[-15.9, 19.8, 0], [-15.9, 23.4, 0.6], [-22.6, 23.8, 0.6], [-22.6, 19.8, 0.6]]);
    add(G.extrude(plate, 11.0, 11.35), grey);
    add(G.extrude(plate, -11.35, -11.0), grey);
    const strut = G.roundedShape([[-17.6, 16.6, 0], [-19.8, 16.6, 0], [-19.4, 21.6, 0], [-18.3, 21.6, 0]]);
    add(G.extrude(strut, 5.7, 6.3), black);
    add(G.extrude(strut, -6.3, -5.7), black);

    // --- Außenspiegel ---
    const housingGeo = new THREE.SphereGeometry(1, 12, 8);
    const mirrorGeo = new THREE.CircleGeometry(1, 14);
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.7, 0.5, 1.8), black).position.set(5.6, 17.9, s * 10.9);
      const housing = add(housingGeo, paint);
      housing.position.set(5.3, 18.3, s * 12.1);
      housing.scale.set(0.7, 0.65, 1.0);
      const m = add(mirrorGeo, mirrorGlass);
      m.position.set(4.58, 18.3, s * 12.1);
      m.rotation.y = -Math.PI / 2;
      m.scale.set(0.85, 0.55, 1);
    }

    // --- Schmutzfänger hinter den Rädern ---
    const flapFront = new THREE.BoxGeometry(0.25, 3.3, 4.8);
    const flapRear = new THREE.BoxGeometry(0.25, 7.2, 4.8);
    for (const s of [-1, 1]) {
      add(flapFront, black).position.set(3.6, 2.55, s * (W / 2 - 1));
      add(flapRear, black).position.set(B.tail + 0.65, 4.5, s * (W / 2 - 1));
    }

    // --- Startnummern an beiden Türen ---
    const numberMat = new THREE.MeshLambertMaterial({ map: CarModel.numberTexture('7', '#f2c21b') });
    const plateGeo = new THREE.PlaneGeometry(5.4, 3.4);
    for (const s of [-1, 1]) {
      const p = add(plateGeo, numberMat);
      p.position.set(-0.55, 12.7, s * (B.halfWidth + 0.05));
      p.rotation.y = s === 1 ? 0 : Math.PI;
    }

    return {
      scale: 1,
      axleFront: B.axleFront,
      // Augenpunkt des Fahrers und Blickziel, Motorhauben-Kamera (vorwärts und rückwärts)
      eye: [-3.5, 21.3, -4.5],
      look: [80, 16.5, -4.5],
      hoodEye: [12, 19.5, 0],
      hoodLook: [120, 14, 0],
      hoodBackEye: [-23, 17, 0],
      hoodBackLook: [-140, 12, 0],
      wheel: { halfWidth: 2.55, rimRatio: 4.75 / 7, spokes: 8, rimColor: 0xe6e6e6, z: W / 2 - 1 },
      buildInterior: (model, interior) => buildGroupBInterior(model, interior, yellow, black),
    };
  },
};

function buildGroupBInterior(model, interior, paint, black) {
  const dash = new THREE.MeshLambertMaterial({ color: 0x2a2a2a });
  const cage = new THREE.MeshPhongMaterial({ color: 0xd8d8d8, shininess: 70 });
  const add = (geo, mat, x, y, z, parent = interior) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Boden und Türverkleidungen (verdecken den Unterbau von innen)
  add(new THREE.BoxGeometry(22.4, 0.3, 19.6), dash, -4.6, 15.95, 0);
  for (const z of [-9.6, 9.6]) add(new THREE.BoxGeometry(20, 1.8, 0.4), dash, -4, 16.8, z);

  // Armaturenbrett unter der Frontscheibe, Hutze mit Instrumenten über dem Lenkrad
  add(new THREE.BoxGeometry(3.9, 2.6, 19), dash, 4.95, 16, 0);
  add(new THREE.BoxGeometry(1.6, 1.2, 4.4), dash, 4, 17.9, -4.5);

  // Instrumente (Drehzahlmesser und Tacho) als helle Kreisflächen, zum Fahrer
  // gedreht, sichtbar über dem Lenkradkranz
  model.gauges = [];
  const dialMat = new THREE.MeshBasicMaterial({ color: 0xe4e0d4 });
  for (const z of [-5.6, -3.4]) {
    const face = add(new THREE.CircleGeometry(0.5, 20), dialMat, 3.15, 18, z);
    face.rotation.y = -Math.PI / 2;
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.1),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
    needle.geometry.translate(0, 0.2, 0);
    const pivot = new THREE.Group();
    pivot.position.set(3.1, 18, z);
    pivot.add(needle);
    interior.add(pivot);
    model.gauges.push(pivot);
  }

  // A-Säulen entlang der schrägen Frontscheibe
  for (const z of [-8.6, 8.6]) {
    const pillar = add(new THREE.BoxGeometry(0.6, 10.3, 0.6), dash, 3.45, 20.35, z);
    pillar.rotation.z = 0.913;
  }
  // Rahmen oben an der Windschutzscheibe (liegt knapp über dem Sichtfeld)
  add(new THREE.BoxGeometry(0.4, 0.4, 16.4), dash, -0.8, 23.4, 0);

  // Innenspiegel
  add(new THREE.BoxGeometry(0.3, 0.6, 2.2), dash, -0.2, 22.7, 0);
  add(new THREE.BoxGeometry(0.15, 0.5, 2), new THREE.MeshBasicMaterial({ color: 0x9fb4c8 }), -0.42, 22.7, 0);

  // Überrollkäfig: Längsrohre unter dem Dach, Hauptbügel hinter den Sitzen
  for (const z of [-7.7, 7.7]) {
    add(new THREE.BoxGeometry(11.2, 0.8, 0.8), cage, -5.8, 22.9, z);
    add(new THREE.BoxGeometry(0.8, 7, 0.8), cage, -11, 19.4, z);
  }
  add(new THREE.BoxGeometry(0.8, 0.8, 16.2), cage, -11, 22.9, 0);
  const diag = add(new THREE.BoxGeometry(0.8, 0.8, 16.9), cage, -11, 19.4, 0);
  diag.rotation.x = 0.427;

  // Lenkrad: Neigung (tilt) → Drehung um die Lenksäule (spin)
  const tilt = new THREE.Group();
  tilt.position.set(0.6, 16.6, -4.5);
  tilt.rotation.z = -0.35;   // Lenksäule steigt zum Fahrer hin an
  interior.add(tilt);
  const spin = new THREE.Group();
  tilt.add(spin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.34, 8, 28), black);
  rim.rotation.y = Math.PI / 2;
  spin.add(rim);
  add(new THREE.BoxGeometry(0.5, 0.6, 4.2), dash, 0, 0, 0, spin);       // Querspeiche
  add(new THREE.BoxGeometry(0.5, 2.2, 0.6), dash, 0, -1.1, 0, spin);    // untere Speiche
  add(new THREE.BoxGeometry(0.6, 0.7, 0.7), paint, 0, 2.15, 0, spin);   // Markierung oben
  add(new THREE.CylinderGeometry(0.6, 0.6, 5, 8), dash, 2.5, 0, 0, tilt).rotation.z = Math.PI / 2;
  model.steeringWheel = spin;
}

/**
 * Lackierung als schmale Textur mit Querbändern, die über die Höhe (y) auf
 * Unterbau, Kotflügel und Fahrgastzelle projiziert wird: grauer Schweller,
 * gelbes Band mit grauer Zierlinie, graues Dach, sonst Weiß.
 */
function groupBLivery() {
const B = GROUP_B_BODY;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 512;
  const ctx = c.getContext('2d');
  const py = (y) => (1 - (y - B.liveryY[0]) / (B.liveryY[1] - B.liveryY[0])) * c.height;
  const band = (y0, y1, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, py(y1), c.width, py(y0) - py(y1));
  };
  band(B.liveryY[0], B.liveryY[1], '#f4f4f0');
  band(B.liveryY[0], 4.8, '#6b7177');   // grauer Schweller
  band(7.4, 9.6, '#f2c21b');            // gelbes Band
  band(9.9, 10.5, '#6b7177');           // graue Zierlinie
  band(23.0, B.liveryY[1], '#6b7177');  // graues Dach
  return new THREE.CanvasTexture(c);
}
