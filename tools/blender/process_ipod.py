"""iPod (1st generation). Run: node tools/pipeline/build.mjs ipod

The source LCD picture is painted on a recess in the inner panel and is hidden by a front panel that is flagged
BLEND but has alpha 1, so the front is made really transparent here.

The click wheel is one mesh of long thin triangles (24 to 48 sides) that shade as rays and wobbly highlights. It is
rebuilt as select button, touch ring and four ring buttons, with the source's cross-section and symbols.

The source's front parts are plain slabs whose corners are hand-placed 6-segment polygons. They are rebuilt from
their measured outlines with true arcs and rounded edges: clear shell, white panel under it, plate behind both.
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403
import numpy as np  # noqa: E402
from mathutils.geometry import tessellate_polygon  # noqa: E402

SCALE = 0.705e-3        # source units -> metres, gives 61 x 102 x 20 mm
PRESS = 0.0005
INTO = Vector((0, 1, 0))  # into the device, Blender axes


def bsdf_of(mat):
    return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def unlink(mat, name):
    for link in list(bsdf_of(mat).inputs[name].links):
        mat.node_tree.links.remove(link)


def outline(x0, x1, z0, z1, r, seg):
    """Rounded rectangle, counter-clockwise seen from the front: [(x, z, nx, nz)]."""
    pts = []
    for cx, cz, start in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(start + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a), math.cos(a), math.sin(a)))
    return pts


def circle(c, r, seg):
    """Hole: normals point to the centre."""
    angles = [2 * math.pi * i / seg for i in range(seg)]
    return [(c.x + r * math.cos(a), c.z + r * math.sin(a), -math.cos(a), -math.sin(a)) for a in angles]


def plate(name, mat, loops, front, back, edge, seg):
    """Slab without a rear face. loops[0] is the outline, the others are holes. The front edges are rounded with
    radius `edge` (0 = sharp). A loop may carry its own back depth and edge: (points, back, edge)."""
    verts, normals, faces, rims = [], [], [], []
    for loop in loops:
        pts, b, e = loop if isinstance(loop, tuple) else (loop, back, edge)
        n = len(pts)
        steps = seg if e else 0
        rows = [(0, b, 1, 0), (0, front + e, 1, 0)]     # inset, depth, share of side normal, of front normal
        for i in range(1, steps + 1):
            a = math.pi / 2 * i / steps
            rows.append((e * (1 - math.cos(a)), front + e * (1 - math.sin(a)), math.cos(a), math.sin(a)))
        base = len(verts)
        for inset, y, side, face in rows:
            for x, z, nx, nz in pts:
                verts.append((x - nx * inset, y, z - nz * inset))
                normals.append((nx * side, -face, nz * side))
        if not e:                                       # sharp edge: the front face needs its own vertices
            for x, z, nx, nz in pts:
                verts.append((x, front, z))
                normals.append((0, -1, 0))
        flip = loop is not loops[0]
        for r in range(len(rows) - 1):
            for i in range(n):
                j = (i + 1) % n
                q = [base + r * n + i, base + r * n + j, base + (r + 1) * n + j, base + (r + 1) * n + i]
                faces.append(q[::-1] if flip else q)
        rims.append(list(range(len(verts) - n, len(verts))))
    flat = [i for rim in rims for i in rim]
    tris = tessellate_polygon([[Vector((verts[i][0], verts[i][2], 0)) for i in rim] for rim in rims])
    for t in tris:
        a, b, c = (Vector(verts[flat[i]]) for i in t)
        t = [flat[i] for i in t]
        faces.append(t if (b - a).cross(c - a).y < 0 else t[::-1])
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.uv_layers.new(name='UVMap')
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    me.normals_split_custom_set_from_vertices(normals)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def lathe(name, mat, c, profile, seg, sector=None, gap=0, uv=None):
    """Turned part around the wheel axis from [(radius, depth)] listed outwards along the front. With `sector`
    (degrees) only that slice, its straight sides `gap` away from the cut lines and closed by walls.
    `uv` is a 3x2 matrix: (x, z, 1) -> (u, v)."""
    verts, normals, faces = [], [], []
    last = len(profile) - 1
    cols = seg + 1 if sector else seg
    for k, (r, y) in enumerate(profile):
        (r0, y0), (r1, y1) = profile[max(k - 1, 0)], profile[min(k + 1, last)]
        t = Vector((r1 - r0, y1 - y0)).normalized()
        nr, ny = (0, -1) if r == 0 else (t.y, -t.x)
        a0, a1 = (math.radians(d) for d in sector or (0, 360))
        if sector:
            a0, a1 = a0 + math.asin(gap / r), a1 - math.asin(gap / r)
        for i in range(cols):
            a = a0 + (a1 - a0) * i / seg
            verts.append((c.x + r * math.cos(a), y, c.z + r * math.sin(a)))
            normals.append((nr * math.cos(a), ny, nr * math.sin(a)))
    for k in range(last):
        for i in range(seg):
            j = (i + 1) % cols
            q = [k * cols + i, (k + 1) * cols + i, (k + 1) * cols + j, k * cols + j]
            faces.append(q[:3] if profile[k][0] == 0 else q)
    for d, i in (zip(sector, (0, seg)) if sector else ()):
        side = 1 if i else -1
        n = (-math.sin(math.radians(d)) * side, 0, math.cos(math.radians(d)) * side)
        first = len(verts)
        verts += [verts[k * cols + i] for k in range(last + 1)]
        normals += [n] * (last + 1)
        wall = list(range(first, first + last + 1))
        faces.append(wall[::-1] if i == 0 else wall)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    layer = me.uv_layers.new(name='UVMap')
    if uv is not None:
        for l in me.loops:
            v = verts[l.vertex_index]
            layer.data[l.index].uv = np.array((v[0], v[2], 1)) @ uv
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    me.normals_split_custom_set_from_vertices(normals)
    bad = [p.index for p in me.polygons if p.normal.dot(Vector(normals[p.vertices[0]])) < -0.2]
    assert not bad, f'{name}: faces inside out: {bad[:5]} of {len(me.polygons)}'
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def main():
    src, out = script_args()
    parts = {o.name: o for o in load(src)}
    transform_all(parts.values(), Matrix.Scale(SCALE, 4) @ Matrix.Rotation(math.pi, 4, 'Z'))

    # --- materials ---
    body_mat = parts['metal_back_low'].data.materials[0]
    glass_mat = parts['transparent_panel_low'].data.materials[0]
    body_mat.name, glass_mat.name = 'body', 'glass'
    # The emissive map only holds the painted LCD (now covered by `screen`); the occlusion map is blank white.
    unlink(body_mat, 'Emission Color')
    bsdf_of(body_mat).inputs['Emission Color'].default_value = (0, 0, 0, 1)
    for n in [n for n in body_mat.node_tree.nodes if n.type == 'GROUP']:
        body_mat.node_tree.nodes.remove(n)
    for name in ('Base Color', 'Alpha', 'Normal'):
        unlink(glass_mat, name)
    bsdf_of(glass_mat).inputs['Base Color'].default_value = (0.97, 0.985, 1, 1)
    bsdf_of(glass_mat).inputs['Alpha'].default_value = 0.12
    glass_mat.surface_render_method = 'BLENDED'

    # --- wheel: turned from the source's own cross-section (see the note at the top) ---
    plastic = bpy.data.materials.new('plastic')
    plastic.use_nodes = True
    bsdf_of(plastic).inputs['Base Color'].default_value = (0.93, 0.965, 1, 1)
    bsdf_of(plastic).inputs['Roughness'].default_value = 0.35
    label = body_mat.copy()                     # same colour map (it holds the button symbols), nothing baked
    label.name = 'label'
    for name in ('Normal', 'Metallic', 'Roughness'):
        unlink(label, name)
    bsdf_of(label).inputs['Metallic'].default_value = 0
    bsdf_of(label).inputs['Roughness'].default_value = 0.35
    bsdf_of(label).inputs['Coat Weight'].default_value = 0

    wheel = parts.pop('clickwheel_low')
    c = center(wheel)
    # The front is mapped flat: fit u and v as linear functions of x and z.
    uv = wheel.data.uv_layers[0].data
    rows, uvs = [], []
    for p in wheel.data.polygons:
        if p.normal.y < -0.9 and p.center.y < -8.7e-3:
            for i in p.loop_indices:
                v = wheel.data.vertices[wheel.data.loops[i].vertex_index].co
                rows.append((v.x, v.z, 1))
                uvs.append(uv[i].uv[:])
    rows, uvs = np.array(rows), np.array(uvs)
    fit = np.linalg.lstsq(rows, uvs, rcond=None)[0]
    print('LABEL UV worst fit error', abs(rows @ fit - uvs).max())
    bpy.data.objects.remove(wheel)

    mm = lambda pts: [(r * 1e-3, y * 1e-3) for r, y in pts]
    pieces = {
        'btn_select': lathe('btn_select', plastic, c, mm(
            [(0, -6.12), (3.5, -6.10), (7.25, -6.00), (7.47, -5.93), (7.55, -5.7), (7.55, -4.4)]), 48),
        'wheel': lathe('wheel', plastic, c, mm(
            [(7.7, -4.4), (7.7, -5.7), (7.78, -5.95), (8.0, -6.08), (12, -6.93), (16.3, -7.83), (20.4, -8.66),
             (20.6, -8.6), (20.68, -8.4), (20.68, -7.2)]), 72),
    }
    ring = mm([(20.85, -7.0), (20.85, -8.4), (20.93, -8.62), (21.2, -8.75), (23.6, -8.8), (25.0, -8.7), (25.6, -8.48),
               (25.9, -8.1), (25.95, -6.6)])
    for name, mid in (('btn_next', 0), ('btn_menu', 90), ('btn_prev', 180), ('btn_play', 270)):
        pieces[name] = lathe(name, label, c, ring, 24, sector=(mid - 45, mid + 45), gap=0.25e-3, uv=fit)
    for name, o in pieces.items():
        if name != 'wheel':
            button(o, name, INTO, PRESS)
    wc = empty('wheel_center', (c.x, bounds(pieces['wheel'])[0].y, c.z))
    wc['radiusInner'] = 0.0077
    wc['radiusOuter'] = 0.0206

    # --- screen: over the LCD recess, 0.1 mm in front of its floor and behind the panel's front face,
    # so the panel hides the square corners behind the recess's rounded ones ---
    inner = parts['inner_plastic_panel_low']
    ys = sorted({round(p.center.y, 5) for p in inner.data.polygons if p.normal.y < -0.9})
    floor = ys[-1]
    ids = {v for p in inner.data.polygons if p.normal.y < -0.9 and abs(p.center.y - floor) < 2e-5 for v in p.vertices}
    pts = [inner.data.vertices[i].co for i in ids]
    x0, x1 = min(p.x for p in pts), max(p.x for p in pts)
    z0, z1 = min(p.z for p in pts), max(p.z for p in pts)
    print('LCD', x0, x1, z0, z1, 'floor', floor, 'front', ys[0])
    y = floor - 0.0001
    screen = screen_quad('screen', (x0, y, z0), (x1, y, z0), (x0, y, z1))
    mat = screen.data.materials[0]
    bsdf_of(mat).inputs['Base Color'].default_value = (0.45, 0.47, 0.45, 1)  # unlit LCD until the site draws on it

    # --- front shell, white panel, plate (see the note at the top) ---
    old_glass, old_plate = parts.pop('transparent_panel_low'), parts.pop('separation_panel_low')
    del parts['inner_plastic_panel_low']
    lo, hi = bounds(old_glass)
    glass = plate('front_glass', glass_mat,
                  [outline(lo.x, hi.x, lo.z, hi.z, 0.0060, 16), circle(c, 0.02605, 96)], lo.y, hi.y, 0.0011, 5)
    back = plate('plate', plastic, [outline(lo.x + 1e-4, hi.x - 1e-4, lo.z + 1e-4, hi.z - 1e-4, 0.0059, 20)],
                 hi.y + 2e-5, hi.y + 4e-5, 0, 0)
    lo, hi = bounds(inner)
    lcd = [(x, z, -nx, -nz) for x, z, nx, nz in outline(x0, x1, z0, z1, 0.0015, 8)]
    panel = plate('panel', plastic, [outline(lo.x, hi.x, lo.z, hi.z, 0.0043, 20), circle(c, 0.02600, 72),
                                     (lcd, floor, 0.0002)], lo.y, hi.y, 0.0004, 3)
    for o in (old_glass, old_plate, inner):
        bpy.data.objects.remove(o)
    parts.update(panel=panel, plate=back)
    body = join(parts.values(), 'body')
    finish([body, glass, screen, wc, *pieces.values()], out)


main()
