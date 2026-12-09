# Wandelt das OBJ-Modell des Kompaktwagens in js/modelCompactData.js um.
#
# Aufruf (Blender 4.x, ohne Oberfläche):
#   Blender -b --factory-startup -P tools/convert_compact.py -- <modell.obj> js/modelCompactData.js
#
# Was das Skript macht:
# - Logos und die Original-Kennzeichen entfernen (das Spiel zeichnet eigene Schilder)
# - Teile nach Material zusammenfassen und die Dreieckszahl reduzieren
# - ein Rad (vorne rechts) und das Lenkrad getrennt ausgeben, damit sie sich drehen können
# - Koordinaten ins Spiel umrechnen: Meter, +X vorne, +Y oben, +Z rechts, Boden bei y = 0
# - Daten binär (quantisiert) als Base64 in eine klassische JS-Datei schreiben
import bpy
import bmesh
import sys
import math
import json
import base64
import struct
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:]
SRC, DST = args[0], args[1]

# Anteil der Dreiecke, der nach dem Reduzieren übrig bleibt
RATIO = {'body': 0.16, 'interior': 0.22, 'wheel': 0.16, 'steer': 0.35}
MIN_TRIS = 300           # kleine Teile bleiben unverändert
SMOOTH_ANGLE = 38        # Kanten über diesem Winkel bleiben hart
DROP = ('logo_part', 'LicPlate')
# Rad vorne rechts (Datei: x < 0 ist rechts, y < 0 ist vorne), ohne das Logo auf der Radkappe
WHEEL_FR = ['wheel_part%d' % i for i in (7, 10, 11, 12, 13)]
WHEELS_OTHER = ['wheel_part'] + ['wheel_part%d' % i for i in list(range(1, 10)) + list(range(14, 28)) if 'wheel_part%d' % i not in WHEEL_FR]
# Startnummernfeld an der Tür (Spielkoordinaten, Meter)
DECAL_RECT = (-0.2, 0.34, 0.5, 0.59)   # x0, y0, x1, y1 (unter der Zierleiste, vor dem Türgriff)


def to_game(v):
    """Datei (cm; x links, y hinten, z oben) -> Spiel (m; x vorne, y oben, z rechts)."""
    return (-v[1] / 100.0, v[2] / 100.0, -v[0] / 100.0)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=SRC, use_split_groups=True, forward_axis='Y', up_axis='Z')
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']

plates = []
for o in list(objs):
    if o.name.startswith('LicPlate'):
        # Ebene des Schilds: flächengewichtete Normale, Mittelpunkt und Ausdehnung
        m = o.data
        n = np.zeros(3)
        for p in m.polygons:
            n += np.array(p.normal) * p.area
        n /= np.linalg.norm(n)
        pts = np.array([to_game(v.co) for v in m.vertices])
        lo, hi = pts.min(0), pts.max(0)
        ng = np.array(to_game(n * 100.0))
        plates.append({'center': ((lo + hi) / 2).round(4).tolist(), 'normal': ng.round(4).tolist(),
                       'width': round(float(hi[2] - lo[2]), 4), 'height': round(float(hi[1] - lo[1]), 4),
                       'depth': round(float(hi[0] - lo[0]), 4)})
    if o.name.startswith(DROP) or o.name in WHEELS_OTHER:
        bpy.data.objects.remove(o)
        objs.remove(o)


def kind(o):
    if o.name in WHEEL_FR:
        return 'wheel'
    if o.name == 'Steering_wheel':
        return 'steer'
    mats = [s.material.name for s in o.material_slots if s.material]
    if mats == ['interior']:
        return 'interior'
    return 'body'


def tri_count(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


before = sum(tri_count(o) for o in objs)
for o in objs:
    t = tri_count(o)
    r = RATIO[kind(o)]
    bpy.context.view_layer.objects.active = o
    if t > MIN_TRIS:
        mod = o.modifiers.new('dec', 'DECIMATE')
        mod.ratio = max(r, MIN_TRIS / t)
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mod = o.modifiers.new('tri', 'TRIANGULATE')
    bpy.ops.object.modifier_apply(modifier=mod.name)
    # Eigene Normalen der Vorlage verwerfen, weich schattieren mit harten Kanten
    if o.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for o2 in bpy.context.selected_objects:
        o2.select_set(False)
    o.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(SMOOTH_ANGLE))
    o.select_set(False)
after = sum(tri_count(o) for o in objs)
print('Dreiecke: %d -> %d' % (before, after))

# Sammeln: groups[(teil, material)] = Liste von Ecken (pos, normal)
groups = {}
decal = {'L': [], 'R': []}
for o in objs:
    m = o.data
    m.calc_loop_triangles()
    co = np.array([to_game(v.co) for v in m.vertices])
    cn = m.corner_normals
    k = kind(o)
    for tri in m.loop_triangles:
        mat = o.material_slots[tri.material_index].material.name if o.material_slots else 'black'
        corners = []
        for li, vi in zip(tri.loops, tri.vertices):
            corners.append((co[vi], np.array(to_game(np.array(cn[li].vector) * 100.0))))
        groups.setdefault((k, mat), []).extend(corners)
        if o.name == 'Front_Doors' and mat == 'carpaint':
            xs = [c[0][0] for c in corners]
            ys = [c[0][1] for c in corners]
            x0, y0, x1, y1 = DECAL_RECT
            if max(xs) > x0 and min(xs) < x1 and max(ys) > y0 and min(ys) < y1:
                side = 'R' if corners[0][0][2] > 0 else 'L'
                # 3 mm nach außen versetzt, damit nichts flimmert
                decal[side].extend([(p + n * 0.003, n) for p, n in corners])
for s in decal:
    if decal[s]:
        groups[('decal' + s, 'decal')] = decal[s]

# Rad und Lenkrad in eigene Koordinaten verschieben
wheel_center = None
pts = np.array([c[0] for (k, _), cs in groups.items() if k == 'wheel' for c in cs])
if len(pts):
    wheel_center = ((pts.min(0) + pts.max(0)) / 2)
steer = None
spts = np.array([c[0] for (k, _), cs in groups.items() if k == 'steer' for c in cs])
if len(spts):
    # Lenkradachse = Richtung kleinster Streuung (Hauptachsenanalyse), zeigt nach vorne
    c = spts.mean(0)
    w, v = np.linalg.eigh(np.cov((spts - c).T))
    axis = v[:, 0] if v[0, 0] > 0 else -v[:, 0]
    # Mittelpunkt des Kranzes: Mitte der Ausdehnung quer zur Achse
    center = (spts.min(0) + spts.max(0)) / 2
    steer = {'center': center, 'axis': axis}


def rot_to_x(a):
    """Drehmatrix, die Richtung a auf +X dreht."""
    a = a / np.linalg.norm(a)
    x = np.array([1.0, 0, 0])
    vv = np.cross(a, x)
    s, cth = np.linalg.norm(vv), np.dot(a, x)
    if s < 1e-9:
        return np.eye(3)
    k = np.array([[0, -vv[2], vv[1]], [vv[2], 0, -vv[0]], [-vv[1], vv[0], 0]])
    return np.eye(3) + k + k @ k * ((1 - cth) / s ** 2)


meshes = []
blob = bytearray()


def pad4():
    while len(blob) % 4:
        blob.append(0)


for (k, mat), corners in sorted(groups.items()):
    p = np.array([c[0] for c in corners])
    n = np.array([c[1] for c in corners])
    if k == 'wheel':
        p = p - wheel_center
    if k == 'steer':
        r = rot_to_x(steer['axis'])
        p = (p - steer['center']) @ r.T
        n = n @ r.T
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    # Quantisieren und doppelte Ecken zusammenlegen
    lo, hi = p.min(0), p.max(0)
    span = np.maximum(hi - lo, 1e-6)
    qp = np.round((p - lo) / span * 65535 - 32768).astype(np.int16)
    qn = np.round(n * 127).astype(np.int8)
    key = np.concatenate([qp.view(np.uint16).astype(np.int64), (qn.astype(np.int64) + 128)], axis=1)
    _, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inverse = inverse.reshape(-1)
    order = np.argsort(first)
    remap = np.empty_like(order)
    remap[order] = np.arange(len(order))
    vp, vn = qp[first[order]], qn[first[order]]
    idx = remap[inverse]
    count = len(vp)
    entry = {'part': k, 'material': mat, 'vertices': int(count), 'indices': int(len(idx)),
             'min': lo.round(5).tolist(), 'max': hi.round(5).tolist()}
    pad4()
    entry['position'] = len(blob)
    blob += vp.astype('<i2').tobytes()
    pad4()
    entry['normal'] = len(blob)
    blob += np.concatenate([vn, np.zeros((count, 1), np.int8)], axis=1).tobytes()
    pad4()
    entry['index'] = len(blob)
    if count < 65536:
        entry['index32'] = False
        blob += idx.astype('<u2').tobytes()
    else:
        entry['index32'] = True
        blob += idx.astype('<u4').tobytes()
    meshes.append(entry)

info = {
    'meshes': meshes,
    'plates': plates,
    'wheelCenter': wheel_center.round(4).tolist(),
    'steering': {'center': steer['center'].round(4).tolist(), 'axis': steer['axis'].round(4).tolist()},
    'decalRect': DECAL_RECT,
}
with open(DST, 'w') as f:
    f.write("'use strict';\n\n")
    f.write('// Erzeugt von tools/convert_compact.py, nicht von Hand bearbeiten.\n')
    f.write('// Vorlage und Lizenz: siehe README (Abschnitt Fahrzeugmodelle).\n')
    f.write('const COMPACT_MODEL_DATA = ' + json.dumps(info) + ';\n')
    f.write("COMPACT_MODEL_DATA.blob = '" + base64.b64encode(bytes(blob)).decode() + "';\n")
print('Datei: %s, %d Teile, %.0f KB' % (DST, len(meshes), len(blob) * 4 / 3 / 1024))
for e in meshes:
    print('  %-10s %-13s %6d Ecken %6d Dreiecke' % (e['part'], e['material'], e['vertices'], e['indices'] // 3))
print(json.dumps({k: info[k] for k in ('plates', 'wheelCenter', 'steering')}))
