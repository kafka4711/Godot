# Wandelt das glTF-Modell des Gruppe-B-Autos in js/modelGroupBData.js um.
#
# Aufruf (Blender 4.x, ohne Oberfläche):
#   Blender -b --factory-startup -P tools/convert_groupb.py -- <modell.glb> js/modelGroupBData.js
#
# Was das Skript macht:
# - Logos, Schriftzüge und Sponsoren aus der Lackierungstextur entfernen und Orange und Rot
#   durch das Gelb des Spiels ersetzen (Lackierung Weiß, Gelb, Grau)
# - Original-Kennzeichen entfernen
# - Räder aus dem gemeinsamen Reifenteil heraustrennen (ein Rad vorne rechts bleibt übrig)
# - Teile nach Material zusammenfassen und die Dreieckszahl stark reduzieren
# - Daten binär (quantisiert) als Base64 in eine klassische JS-Datei schreiben (tools/model_export.py)
import bpy
import os
import sys
import base64
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model_export as mx

args = sys.argv[sys.argv.index('--') + 1:]
SRC, DST = args[0], args[1]

# Anteil der Dreiecke, der nach dem Reduzieren übrig bleibt (Vorlage: ca. 1,5 Mio. Flächen)
RATIO = {'body': 0.055, 'interior': 0.25, 'tire': 0.1}
TEXTURED = ('carpaint', 'windowglass')
# Startnummernfeld an der Tür (Spielkoordinaten, Meter)
DECAL_RECT = (-0.42, 0.36, 0.22, 0.62)

# Logos und Schriftzüge in der Textur (Pixel, 1024 × 1024, von oben links): x0, y0, x1, y1.
# Jede Zeile eines Rechtecks wird aus den Pixeln links und rechts daneben aufgefüllt,
# so laufen Streifen und Kanten der Lackierung durch.
LOGOS = [
    (306, 44, 360, 96), (378, 56, 572, 90), (588, 44, 642, 96), (953, 44, 1002, 90),
    (83, 150, 152, 184), (273, 164, 364, 186), (668, 120, 840, 150), (522, 130, 646, 252),
    (746, 154, 838, 176), (871, 154, 970, 217), (78, 203, 154, 282), (23, 338, 70, 386),
    (378, 320, 740, 360), (184, 423, 354, 449), (53, 453, 151, 516), (184, 456, 274, 476),
    (661, 462, 752, 483), (875, 450, 946, 483), (380, 428, 502, 552), (866, 503, 946, 582),
    (308, 598, 638, 702), (745, 598, 957, 618), (486, 746, 616, 874), (250, 766, 297, 812),
    (78, 850, 347, 872), (493, 923, 610, 1000), (758, 920, 952, 987),
]
# Logos als Geometrie: Dreiecke mit Mittelpunkt in der Box werden entfernt
# (Material, x0, x1, y0, y1, z0, z1 in Spielkoordinaten)
LOGO_BOXES = [
    ('chrome', 1.90, 1.95, 0.54, 0.69, -0.15, 0.15),     # Ringe im Kühlergrill
    ('black', 1.86, 1.925, 0.56, 0.675, -0.135, 0.135),    # Unterlage der Ringe
    ('black', -2.10, -1.93, 0.875, 0.935, 0.15, 0.55),   # Schriftzug am Heck rechts
    ('black', -2.10, -1.93, 0.875, 0.935, -0.55, -0.15), # Schriftzug am Heck links
]
ORANGE = np.array([255, 150, 0], dtype=np.float64)   # Orange der Vorlage (wird gemessen)
RED = np.array([238, 36, 2], dtype=np.float64)       # Rot der Zierstreifen (wird gemessen)
YELLOW = np.array([242, 194, 27], dtype=np.float64)  # Gelb des Spiels (GROUP_B_BODY.yellow)
WHITE = np.array([255, 255, 255], dtype=np.float64)


def clean_livery(img, out_path):
    """Logos übermalen, Orange gegen Gelb tauschen, als PNG speichern; gibt die Daten-URL zurück."""
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float64).reshape(h, w, 4)[::-1] * 255   # Zeile 0 = oben
    for x0, y0, x1, y1 in LOGOS:
        left = px[y0:y1, max(x0 - 2, 0), :3]
        right = px[y0:y1, min(x1 + 1, w - 1), :3]
        t = (np.arange(x0, x1) - x0 + 1) / (x1 - x0 + 1)
        same = (np.abs(left - right).sum(1) < 40)[:, None, None]
        blend = left[:, None, :] * (1 - t[None, :, None]) + right[:, None, :] * t[None, :, None]
        near = np.where(t[None, :, None] < 0.5, left[:, None, :], right[:, None, :])
        px[y0:y1, x0:x1, :3] = np.where(same, blend, near)
    # Orange und Rot messen und samt allen Mischungen mit Weiß (Kanten, Zierlinien) in Gelb umfärben
    rgb = px[:, :, :3]
    hot = (rgb[:, :, 0] > 200) & (rgb[:, :, 2] < 40)
    for found, fallback in (
        (hot & (rgb[:, :, 1] > 100) & (rgb[:, :, 1] < 190), ORANGE),
        (hot & (rgb[:, :, 1] < 90), RED),
    ):
        src = np.median(rgb[found], axis=0) if found.any() else fallback
        a = np.clip((rgb[:, :, 2] - src[2]) / (255 - src[2]), 0, 1)[:, :, None]
        predicted = a * WHITE + (1 - a) * src
        mix = (np.abs(rgb - predicted).sum(2) < 30)[:, :, None]
        rgb = np.where(mix, a * WHITE + (1 - a) * YELLOW, rgb)
    px[:, :, :3] = rgb
    out = bpy.data.images.new('livery', w, h)
    out.pixels.foreach_set((px[::-1] / 255).reshape(-1).astype(np.float32))
    out.filepath_raw = out_path
    out.file_format = 'PNG'
    out.save()
    with open(out_path, 'rb') as f:
        return 'data:image/png;base64,' + base64.b64encode(f.read()).decode()


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']

image = next(i for i in bpy.data.images if i.size[0] > 0)
livery = clean_livery(image, os.path.join(bpy.app.tempdir or '/tmp', 'livery.png'))

# Kennzeichen: nur die Lage merken, Teile entfernen
plates = []
for o in list(objs):
    if mx.material_name(o, 0).startswith('LicPlate'):
        if mx.material_name(o, 0) == 'LicPlate_white':
            pos, nrm, _, _ = mx.triangles(o)
            front = pos[:, :, 0].mean(1) > 0
            plates = [mx.plate(pos[front], nrm[front]), mx.plate(pos[~front], nrm[~front])]
        bpy.data.objects.remove(o)
        objs.remove(o)


def kind(o):
    name = mx.material_name(o, 0)
    return 'interior' if name == 'interior' else 'tire' if name == 'tire' else 'body'


mx.reduce(objs, lambda o: RATIO[kind(o)])

# Radzylinder aus dem Reifenteil: je Ecke Mitte, Radius und Breite
tire = next(o for o in objs if kind(o) == 'tire')
tp = mx.triangles(tire)[0].reshape(-1, 3)
wheels = {}
for front in (True, False):
    for right in (True, False):
        q = tp[((tp[:, 0] > 0) == front) & ((tp[:, 2] > 0) == right)]
        lo, hi = q.min(0), q.max(0)
        wheels[(front, right)] = {'center': (lo + hi) / 2, 'radius': (hi[1] - lo[1]) / 2, 'z': (lo[2], hi[2])}
for k, wdef in wheels.items():
    print('Rad', k, wdef['center'].round(3), round(wdef['radius'], 4), np.round(wdef['z'], 3))


def wheel_of(pos):
    """Index-Maske je Rad: Dreiecke, deren Ecken alle im Radzylinder liegen."""
    masks = {}
    for k, wdef in wheels.items():
        c = wdef['center']
        r = np.hypot(pos[:, :, 0] - c[0], pos[:, :, 1] - c[1])
        z = pos[:, :, 2]
        inside = (r < wdef['radius'] + 0.004) & (z > wdef['z'][0] - 0.004) & (z < wdef['z'][1] + 0.004)
        masks[k] = inside.all(1)
    return masks


packer = mx.Packer()
for o in objs:
    pos, nrm, uv, mats = mx.triangles(o)
    mats = np.array(mats)
    c = pos.mean(1)
    keep = np.ones(len(pos), bool)
    for mat, x0, x1, y0, y1, z0, z1 in LOGO_BOXES:
        keep &= ~((mats == mat) & (c[:, 0] > x0) & (c[:, 0] < x1) & (c[:, 1] > y0) & (c[:, 1] < y1)
                  & (c[:, 2] > z0) & (c[:, 2] < z1))
    pos, nrm, mats = pos[keep], nrm[keep], mats[keep]
    uv = uv[keep] if uv is not None else None
    masks = wheel_of(pos)
    in_wheel = np.zeros(len(pos), bool)
    for m in masks.values():
        in_wheel |= m
    part = 'interior' if kind(o) == 'interior' else 'body'
    for mat in np.unique(mats):
        sel = mats == mat
        tex = uv if mat in TEXTURED else None
        # Reifenreste außerhalb der Radzylinder gehören zu den anderen Rädern
        body = sel & ~in_wheel if mat != 'tire' else np.zeros(len(pos), bool)
        if body.any():
            packer.add(part, mat, pos[body], nrm[body], None if tex is None else tex[body])
        fr = sel & masks[(True, True)]
        if fr.any():
            packer.add('wheel', mat, pos[fr], nrm[fr])
    if kind(o) == 'body':
        sel = (mats == 'carpaint') & ~in_wheel & mx.decal_mask(pos, nrm, DECAL_RECT)
        for side, mask in (('R', pos[:, 0, 2] > 0), ('L', pos[:, 0, 2] <= 0)):
            m = sel & mask
            if m.any():
                # 4 mm nach außen versetzt, damit nichts flimmert
                packer.add('decal' + side, 'decal', pos[m] + nrm[m] * 0.004, nrm[m])

wheel_center = wheels[(True, True)]['center']


def transform(part, p, n):
    return (p - wheel_center, n) if part == 'wheel' else (p, n)


packer.write(DST, 'GROUP_B_MODEL_DATA', {
    'plates': plates,
    'wheelCenter': wheel_center.round(4).tolist(),
    'wheelRadius': round(float(wheels[(True, True)]['radius']), 4),
    'axleRear': round(float(wheels[(False, True)]['center'][0]), 4),
    'decalRect': DECAL_RECT,
    'livery': livery,
}, 'tools/convert_groupb.py', transform)
