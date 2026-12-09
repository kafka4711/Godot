# Wandelt das OBJ-Modell des Kompaktwagens in js/modelCompactData.js um.
#
# Aufruf (Blender 4.x, ohne Oberfläche):
#   Blender -b --factory-startup -P tools/convert_compact.py -- <modell.obj> js/modelCompactData.js
#
# Was das Skript macht:
# - Logos und die Original-Kennzeichen entfernen (das Spiel zeichnet eigene Schilder)
# - Teile nach Material zusammenfassen und die Dreieckszahl reduzieren
# - ein Rad (vorne rechts) und das Lenkrad getrennt ausgeben, damit sie sich drehen können
# - Daten binär (quantisiert) als Base64 in eine klassische JS-Datei schreiben (tools/model_export.py)
import bpy
import os
import sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model_export as mx

args = sys.argv[sys.argv.index('--') + 1:]
SRC, DST = args[0], args[1]

# Anteil der Dreiecke, der nach dem Reduzieren übrig bleibt
RATIO = {'body': 0.16, 'interior': 0.22, 'wheel': 0.16, 'steer': 0.35}
DROP = ('logo_part', 'LicPlate')
# Rad vorne rechts (Vorlage: x < 0 ist rechts, y < 0 ist vorne), ohne das Logo auf der Radkappe
WHEEL_FR = ['wheel_part%d' % i for i in (7, 10, 11, 12, 13)]
WHEELS_OTHER = ['wheel_part'] + ['wheel_part%d' % i for i in list(range(1, 10)) + list(range(14, 28))
                                 if 'wheel_part%d' % i not in WHEEL_FR]
# Startnummernfeld an der Tür (Spielkoordinaten, Meter)
DECAL_RECT = (-0.2, 0.34, 0.5, 0.59)   # x0, y0, x1, y1 (unter der Zierleiste, vor dem Türgriff)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=SRC, use_split_groups=True, forward_axis='Y', up_axis='Z')
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']

plates = []
for o in list(objs):
    if o.name.startswith('LicPlate'):
        pos, nrm, _, _ = mx.triangles(o)
        plates.append(mx.plate(pos, nrm))
    if o.name.startswith(DROP) or o.name in WHEELS_OTHER:
        bpy.data.objects.remove(o)
        objs.remove(o)


def kind(o):
    if o.name in WHEEL_FR:
        return 'wheel'
    if o.name == 'Steering_wheel':
        return 'steer'
    mats = [s.material.name for s in o.material_slots if s.material]
    return 'interior' if mats == ['interior'] else 'body'


mx.reduce(objs, lambda o: RATIO[kind(o)])

packer = mx.Packer()
for o in objs:
    pos, nrm, _, mats = mx.triangles(o)
    mats = np.array(mats)
    for mat in np.unique(mats):
        sel = mats == mat
        packer.add(kind(o), mat, pos[sel], nrm[sel])
    if o.name == 'Front_Doors':
        sel = (mats == 'carpaint') & mx.decal_mask(pos, nrm, DECAL_RECT)
        for side, mask in (('R', pos[:, 0, 2] > 0), ('L', pos[:, 0, 2] <= 0)):
            m = sel & mask
            # 3 mm nach außen versetzt, damit nichts flimmert
            packer.add('decal' + side, 'decal', pos[m] + nrm[m] * 0.003, nrm[m])

# Rad und Lenkrad in eigene Koordinaten verschieben
wp = packer.points('wheel')
wheel_center = (wp.min(0) + wp.max(0)) / 2
steer_center, steer_axis = mx.steering_axis(packer.points('steer'))
steer_rot = mx.rot_to_x(steer_axis)


def transform(part, p, n):
    if part == 'wheel':
        return p - wheel_center, n
    if part == 'steer':
        return (p - steer_center) @ steer_rot.T, n @ steer_rot.T
    return p, n


packer.write(DST, 'COMPACT_MODEL_DATA', {
    'plates': plates,
    'wheelCenter': wheel_center.round(4).tolist(),
    'steering': {'center': steer_center.round(4).tolist(), 'axis': steer_axis.round(4).tolist()},
    'decalRect': DECAL_RECT,
}, 'tools/convert_compact.py', transform)
