# Gemeinsame Helfer der Blender-Skripte tools/convert_*.py: Dreiecke reduzieren,
# Koordinaten ins Spiel umrechnen und die Daten als klassische JS-Datei schreiben.
#
# Spielkoordinaten: Meter, +X vorne, +Y oben, +Z rechts, Boden bei y = 0.
# Beide Vorlagen liegen in Blender gleich: Zentimeter, x links, y hinten, z oben.
import bpy
import math
import json
import base64
import numpy as np

MIN_TRIS = 300        # kleine Teile bleiben unverändert
SMOOTH_ANGLE = 38     # Kanten über diesem Winkel bleiben hart


def to_game(p):
    """Blender (cm; x links, y hinten, z oben) -> Spiel (m; x vorne, y oben, z rechts). p: (N, 3)."""
    p = np.asarray(p, dtype=np.float64).reshape(-1, 3)
    return np.stack([-p[:, 1], p[:, 2], -p[:, 0]], axis=1) / 100.0


def tri_count(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def reduce(objs, ratio_of):
    """Dreiecke reduzieren (ratio_of(o) = Anteil, der bleibt), triangulieren, weich schattieren."""
    before = sum(tri_count(o) for o in objs)
    for o in objs:
        t = tri_count(o)
        bpy.context.view_layer.objects.active = o
        if t > MIN_TRIS:
            mod = o.modifiers.new('dec', 'DECIMATE')
            mod.ratio = max(ratio_of(o), MIN_TRIS / t)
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


def material_name(o, index):
    slot = o.material_slots[index] if index < len(o.material_slots) else None
    name = slot.material.name if slot and slot.material else 'black'
    return name.split('.')[0]   # Endungen wie „.089“ aus dem glTF-Import entfernen


def triangles(o):
    """Dreiecke eines Objekts in Spielkoordinaten: Positionen (T, 3, 3), Normalen (T, 3, 3),
    Texturkoordinaten (T, 3, 2) oder None, Materialnamen (T)."""
    m = o.data
    m.calc_loop_triangles()
    mw = np.array(o.matrix_world)
    co = np.array([v.co for v in m.vertices]) @ mw[:3, :3].T + mw[:3, 3]
    co = to_game(co)
    rot = mw[:3, :3] / np.cbrt(abs(np.linalg.det(mw[:3, :3])))
    cn = np.array([c.vector for c in m.corner_normals]) @ rot.T
    cn = to_game(cn) * 100.0
    tris = m.loop_triangles
    vi = np.array([t.vertices[:] for t in tris])
    li = np.array([t.loops[:] for t in tris])
    uv = None
    if m.uv_layers.active:
        data = m.uv_layers.active.data
        all_uv = np.array([d.uv[:] for d in data])
        uv = all_uv[li]
    mats = [material_name(o, t.material_index) for t in tris]
    return co[vi], cn[li], uv, mats


def plate(pos, nrm):
    """Ebene eines Kennzeichens aus seinen Dreiecken (Spielkoordinaten)."""
    p = pos.reshape(-1, 3)
    n = nrm.reshape(-1, 3).sum(0)
    n /= np.linalg.norm(n)
    lo, hi = p.min(0), p.max(0)
    return {'center': ((lo + hi) / 2).round(4).tolist(), 'normal': n.round(4).tolist(),
            'width': round(float(hi[2] - lo[2]), 4), 'height': round(float(hi[1] - lo[1]), 4),
            'depth': round(float(hi[0] - lo[0]), 4)}


def decal_mask(pos, nrm, rect):
    """Lackflächen seitlich am Auto, die das Rechteck rect (x0, y0, x1, y1) berühren."""
    x0, y0, x1, y1 = rect
    xs, ys = pos[:, :, 0], pos[:, :, 1]
    side = np.abs(nrm[:, :, 2].mean(1)) > 0.5
    return side & (xs.max(1) > x0) & (xs.min(1) < x1) & (ys.max(1) > y0) & (ys.min(1) < y1)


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


def steering_axis(points):
    """Lenkradachse = Richtung kleinster Streuung (Hauptachsenanalyse), zeigt nach vorne."""
    c = points.mean(0)
    _, v = np.linalg.eigh(np.cov((points - c).T))
    axis = v[:, 0] if v[0, 0] > 0 else -v[:, 0]
    return (points.min(0) + points.max(0)) / 2, axis


class Packer:
    """Sammelt Teile (je Teil und Material) und schreibt sie quantisiert in einen Binärblock:
    Positionen Int16 (auf min … max skaliert), Normalen Int8, Texturkoordinaten Uint16, Indizes."""

    def __init__(self):
        self.groups = {}

    def add(self, part, material, pos, nrm, uv=None):
        g = self.groups.setdefault((part, material), {'p': [], 'n': [], 'uv': []})
        g['p'].append(pos.reshape(-1, 3))
        g['n'].append(nrm.reshape(-1, 3))
        if uv is not None:
            g['uv'].append(uv.reshape(-1, 2))

    def points(self, part):
        return np.concatenate([np.concatenate(g['p']) for (k, _), g in self.groups.items() if k == part])

    def write(self, path, var, info, script, transform=None):
        meshes = []
        blob = bytearray()

        def pad4():
            while len(blob) % 4:
                blob.append(0)

        for (part, mat), g in sorted(self.groups.items()):
            p = np.concatenate(g['p'])
            n = np.concatenate(g['n'])
            uv = np.concatenate(g['uv']) if g['uv'] and len(g['uv']) == len(g['p']) else None
            if transform:
                p, n = transform(part, p, n)
            n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            lo, hi = p.min(0), p.max(0)
            qp = np.round((p - lo) / np.maximum(hi - lo, 1e-6) * 65535 - 32768).astype(np.int16)
            qn = np.round(n * 127).astype(np.int8)
            cols = [qp.view(np.uint16).astype(np.int64), qn.astype(np.int64) + 128]
            entry = {'part': part, 'material': mat, 'min': lo.round(5).tolist(), 'max': hi.round(5).tolist()}
            if uv is not None:
                ulo, uhi = uv.min(0), uv.max(0)
                qu = np.round((uv - ulo) / np.maximum(uhi - ulo, 1e-6) * 65535).astype(np.uint16)
                cols.append(qu.astype(np.int64))
                entry['uvMin'] = ulo.round(5).tolist()
                entry['uvMax'] = uhi.round(5).tolist()
            # Doppelte Ecken zusammenlegen
            key = np.concatenate(cols, axis=1)
            _, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
            inverse = inverse.reshape(-1)
            order = np.argsort(first)
            remap = np.empty_like(order)
            remap[order] = np.arange(len(order))
            sel = first[order]
            idx = remap[inverse]
            count = len(sel)
            entry['vertices'] = int(count)
            entry['indices'] = int(len(idx))
            pad4()
            entry['position'] = len(blob)
            blob += qp[sel].astype('<i2').tobytes()
            pad4()
            entry['normal'] = len(blob)
            blob += np.concatenate([qn[sel], np.zeros((count, 1), np.int8)], axis=1).tobytes()
            if uv is not None:
                pad4()
                entry['uv'] = len(blob)
                blob += qu[sel].astype('<u2').tobytes()
            pad4()
            entry['index'] = len(blob)
            entry['index32'] = count >= 65536
            blob += idx.astype('<u4' if entry['index32'] else '<u2').tobytes()
            meshes.append(entry)

        info = dict(info, meshes=meshes)
        with open(path, 'w') as f:
            f.write("'use strict';\n\n")
            f.write('// Erzeugt von %s, nicht von Hand bearbeiten.\n' % script)
            f.write('// Vorlage und Lizenz: siehe README (Abschnitt Fahrzeugmodelle).\n')
            f.write('const %s = %s;\n' % (var, json.dumps(info)))
            f.write("%s.blob = '%s';\n" % (var, base64.b64encode(bytes(blob)).decode()))
        tris = sum(e['indices'] for e in meshes) // 3
        print('Datei: %s, %d Teile, %d Dreiecke, %.0f KB' % (path, len(meshes), tris, len(blob) * 4 / 3 / 1024))
        for e in meshes:
            print('  %-10s %-14s %6d Ecken %6d Dreiecke' % (e['part'], e['material'], e['vertices'], e['indices'] // 3))
