"""Hasselblad 500C/M: drop the prism finder, build a folding waist-level finder, name parts, decimate.

Source: Z up after import, lens towards -Y (glTF +Z), so no rotation is needed; body 180 units wide -> 90 mm.
Finder dimensions below are millimetres in Blender axes, taken from photographs and fitted to the scaled body.
Opening order (panels would cross otherwise): lid, back, right side, left side, overlapping in time.
The finder is one linkage: src/devices/hasselblad-hood.js works out every pivot from the angle of the short link at the back.
"""
import os
import sys

import bmesh

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403

MM = 0.001
UP = Vector((0, 0, 1))
src, out = script_args()
load(src)
scene = bpy.context.scene


def by_name(text):
    return [o for o in scene.objects if o.type == 'MESH' and text in o.name]


# --- source meshes: the exporter split each material at 65k vertices, so join before looking at loose parts ---
for o in by_name('ViewFidner'):
    bpy.data.objects.remove(o)
body = join(by_name('Body002'), 'body')
lens = by_name('Lens002')[0]
rings = by_name('MidPoly_rings')[0]
knobs = join(by_name('Knopjes'), 'knobs')
logos = by_name('Logo_Plates')[0]
transform_all([body, lens, rings, knobs, logos], Matrix.Scale(0.5, 4))


def sort_parts(obj, rule):
    """Group loose parts by rule(center_mm, size_mm); one joined object per group. Group None is deleted."""
    groups = {}
    for p in loose_parts(obj):
        lo, hi = bounds(p)
        groups.setdefault(rule((lo + hi) / 2 / MM, (hi - lo) / MM), []).append(p)
    for p in groups.pop(None, []):
        bpy.data.objects.remove(p)
    return {k: join(v, k) for k, v in groups.items()}


def knob_rule(c, s):
    if c.z > 100:
        return None  # a pin that belonged to the prism finder
    if c.x < -28 and c.y < -44 and 5 < s.y:  # long plunger inside the release collar
        return 'btn_shutter' if c.z < 10 and s.x < 6 else 'trim'
    if c.x < -43 and c.y > 48 and 25 < c.z < 60:
        return 'crank_film'  # winding crank of the film magazine
    if -37 < c.x < -30 and -46 < c.y < -38 and 11.5 < c.z < 19:
        return 'lever_time'  # T/O catch around the release button
    if c.x < -41 and abs(c.y - 4.5) < 5 and 20 < c.z < 34:
        return 'btn_mirror'  # pre-release catch under the winding crank
    if c.x < -48.5 and c.y < 31:
        return 'crank'
    return 'trim'


small = sort_parts(knobs, knob_rule)
trim, crank, shutter = small['trim'], small['crank'], small['btn_shutter']
r = sort_parts(rings, lambda c, s: 'knob_focus' if -67 < c.y < -62 else 'rings')
focus = r['knob_focus']
lens = join([lens, r['rings']], 'lens')
logos.name = logos.data.name = 'logos'



def shade(obj, sharp=35):
    select_only([obj])
    if obj.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth()
    obj.data.set_sharp_from_angle(angle=math.radians(sharp))
    w = obj.modifiers.new('normals', 'WEIGHTED_NORMAL')
    w.mode = 'FACE_AREA_WITH_ANGLE'
    w.weight = 60
    w.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier=w.name)


def reduce(obj, tris):
    """Decimate, then rebuild shading: collapse scrambles the imported normals, and copying them back from the
    dense mesh puts bevel normals on the corners of big flat faces. Area-weighted normals keep flats flat."""
    before, after = tri_count(obj), decimate(obj, tris)
    shade(obj)
    print('DECIMATE', obj.name, before, '->', after)


for obj, tris in ((body, 9500), (lens, 15400), (focus, 3600), (trim, 3000), (crank, 1700), (small['crank_film'], 700),
                  (small['lever_time'], 160), (small['btn_mirror'], 90), (shutter, 300), (logos, 3300)):
    reduce(obj, tris)


# --- lens rings. The scales are printed on the rings, so they turn with them. ---
# From the front: shutter speed ring (ribbed, with speeds and EV numbers), aperture ring (with the coupling button),
# the fixed barrel with the index line, focusing ring (rubber, with the distance scale).
SPEED_FRONT, SPEED_BACK = -99.7 * MM, -91.0 * MM
AXIS = Vector((0.3, 0, 41.3)) * MM
groups = {'lens': [], 'ring_shutter': [], 'ring_aperture': [], 'btn_link': [], 'knob_focus': [focus]}
for p in loose_parts(lens, 1e-5):
    lo, hi = bounds(p)
    c, size = (lo + hi) / 2 / MM, (hi - lo) / MM
    if size.x < 12 and c.z > 68 and c.x < -5:
        groups['btn_link'].append(p)
    elif abs(c.y + 100.1) < 2 and size.y < 7:
        groups['ring_shutter'].append(p)
    elif abs(c.y + 68.6) < 2 and size.y > 12:
        groups['knob_focus'].append(p)
    elif size.y > 25:
        select_only([p])
        if p.data.has_custom_normals:
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
        cut(p, (0, SPEED_FRONT, 0), (0, 1, 0))
        cut(p, (0, SPEED_BACK, 0), (0, 1, 0))

        def band(c, n):
            if c.y < SPEED_FRONT or math.hypot(c.x - AXIS.x, c.z - AXIS.z) < 27 * MM:
                return 'lens'
            return 'ring_shutter' if c.y < SPEED_BACK else 'ring_aperture'
        for name, part in split_by(p, band).items():
            shade(part)
            groups[name].append(part)
    else:
        groups['lens'].append(p)
print('RINGS', {n: [tri_count(o) for o in v] for n, v in groups.items()})
rings_of = {n: join(v, n) for n, v in groups.items()}
lens, focus = rings_of['lens'], rings_of['knob_focus']
# The source shows no distance at all under the index line. Start at about 1.2 m, as src/devices/hasselblad.js says.
focus.data.transform(Matrix.Translation(AXIS) @ Matrix.Rotation(math.radians(222.6), 4, (0, -1, 0)) @ Matrix.Translation(-AXIS))


def material(name, color, metallic, roughness):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Roughness'].default_value = roughness
    return m


BLACK = material('hood_black', (0.018, 0.018, 0.019), 0.2, 0.55)
CHROME = material('hood_chrome', (0.6, 0.6, 0.595), 1.0, 0.24)
LEATHER = body.data.materials[0]


def rounded(x0, x1, y0, y1, radius, seg=4):
    pts = []
    for cx, cy, a0 in ((x1 - radius, y0 + radius, -90), (x1 - radius, y1 - radius, 0),
                       (x0 + radius, y1 - radius, 90), (x0 + radius, y0 + radius, 180)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    return pts


def sweep(name, rect, radius, profile, caps=False):
    """Sweep profile [(inset, z, material of the band that starts here)] round a rounded rectangle.
    Outside first, bottom to top, so faces point outwards. caps closes the first and last loops."""
    verts, faces, mats = [], [], []
    x0, x1, y0, y1 = rect
    for inset, z, _ in profile:
        loop = rounded(x0 + inset, x1 - inset, y0 + inset, y1 - inset, max(radius - inset, 0.3))
        verts += [(x * MM, y * MM, z * MM) for x, y in loop]
    n = len(verts) // len(profile)
    for j in range(len(profile) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
            mats.append(profile[j][2])
    if caps:
        last = (len(profile) - 1) * n
        faces += [tuple(reversed(range(n))), tuple(range(last, last + n))]
        mats += [profile[0][2], profile[-1][2]]
    return mesh(name, verts, faces, mats)


def mesh(name, verts, faces, mats, uvs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    used = list(dict.fromkeys(mats))
    for m in used:
        me.materials.append(m)
    layer = me.uv_layers.new(name='UVMap')
    for i, p in enumerate(me.polygons):
        p.material_index = used.index(mats[i])
        for j, l in enumerate(p.loop_indices):
            layer.uv[l].vector = uvs[i][j] if uvs else (0, 0)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def cylinder(name, c, radius, height, axis, seg, mat):
    """Closed cylinder centred at c (mm)."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=radius * MM, depth=height * MM)
    o = bpy.context.object
    o.name = name
    q = UP.rotation_difference(Vector(axis))
    o.data.transform(Matrix.Translation(Vector(c) * MM) @ q.to_matrix().to_4x4())
    o.matrix_world = Matrix.Identity(4)
    o.data.materials.append(mat)
    o.data.uv_layers[0].name = 'UVMap'
    return o


def slab(name, rect, z0, z1, radius, face, edge, chamfer=0.25):
    o = sweep(name, rect, radius, [(chamfer, z0, edge), (0, z0 + chamfer, edge), (0, z1 - chamfer, edge),
                                      (chamfer, z1, face)], caps=True)
    two_sided(o, face)
    return o


def two_sided(o, mat):
    """Give the bottom cap of a swept solid its own material (the second to last face)."""
    o.data.polygons[-2].material_index = [m.name for m in o.data.materials].index(mat.name)


# --- waist-level finder, the later type that opens in one movement, after photographs of real ones ---
# Seen from the side it is a closed chain. The lid turns on the front of the plate. Each side is two halves with a hinge
# between them, one half hinged to the lid, the other to the back, so the back stays parallel to the lid. A short link at
# the outside of the back, hinged to the rear of the plate and to the back's middle, ties the chain down. That leaves one
# degree of freedom: push the hinges of the sides inwards and everything folds flat under the lid.
W = 30.5                        # lid, half width
LF, LR = -30.7, 30.5            # lid, front and rear edge when closed
HINGE_Y, HINGE_Z = -25.8, 94.6  # in the middle of the thick end, so the lid turns within its own corner
SX, T = 27.6, 0.25              # half distance of the sides, half thickness of the sheet metal
DL = 2.0                        # the sides' hinge on the lid lies this far below the lid's
CLOSED, OPEN = 1.6, 52.4        # distance between lid hinge and back hinge of the sides
HALF = OPEN / 2                 # width of each half
OFF = 0.7                       # the link's joint lies this far outside the back
LINK_Y, LINK_Z = 29.7, 85.9
S0, S0R, S1 = -2.0, -2.7, 43.0  # walls along the lid from its hinge: lower edge in front and at the back, upper edge
half, cy, SCREEN_Z = 27.0, 1.3, 80.8


def chain():
    """Where the link meets the back (along the lid), its length, and its angle closed and open."""
    d, hz = LINK_Y - HINGE_Y, HINGE_Z - LINK_Z
    e0, e1 = DL + CLOSED + OFF, DL + OPEN + OFF
    sj = (d * d + (hz - e0) ** 2 - hz * hz - (e1 - d) ** 2) / (2 * (hz + d))
    return sj, math.hypot(e1 - d, sj + hz), math.atan2(hz - e0, sj - d), math.atan2(sj + hz, e1 - d)


SJ, LINK, PHI0, PHI1 = chain()

ARCH = [(-32, 88.0), (-28, 89.0), (-22, 89.3), (-10, 89.5), (-1, 89.4), (5, 89.2), (14, 88.4), (23, 87.6), (32, 86.7), (35, 86.3)]


def table(pts, v):
    if v <= pts[0][0]:
        return pts[0][1]
    for (a, x), (b, y) in zip(pts, pts[1:]):
        if v <= b:
            return x + (y - x) * (v - a) / (b - a)
    return pts[-1][1]


def arch(y):
    """Top of the body, measured on the source."""
    return table(ARCH, y)


def lid_top(y):
    s = (y - LF) / (LR - LF)
    return 99.6 - 2.9 * s + 4.4 * s * (1 - s)


NOTCH = (-25.4, -24.0)  # the plate is low in front of this, to let the lid turn


def plate_top(y):
    return arch(y) + 0.6 + max(0, y) * 0.045 + 2.6 * min(1, max(0, (y - NOTCH[0]) / (NOTCH[1] - NOTCH[0])))


def lid_rim(y):
    """Lower edge of the lid; open at the front, where the ground glass has to stay in view."""
    return 94.8 if y < LF + 1.1 else 94.0 if y < NOTCH[0] else plate_top(y) + 0.3


# Take the closed top of the body away under the finder: the ground glass lies a little lower than the plate.
HX, HY0, HY1 = 29.2, -26.6, 30.6
select_only([body])
for at, n in (((HX, 0, 0), (1, 0, 0)), ((-HX, 0, 0), (1, 0, 0)), ((0, HY0, 0), (0, 1, 0)), ((0, HY1, 0), (0, 1, 0))):
    cut(body, Vector(at) * MM, n)
bm = bmesh.new()
bm.from_mesh(body.data)
gone = [f for f in bm.faces if abs((c := f.calc_center_median() / MM).x) < HX and HY0 < c.y < HY1 and c.z > 79]
bmesh.ops.delete(bm, geom=gone, context='FACES')
bm.to_mesh(body.data)
bm.free()
shade(body)


def ring(rect, radius, inset, z, steps=9):
    """Rounded rectangle whose long sides have points in between, so it can follow a curve z(y)."""
    x0, x1, y0, y1 = rect
    pts = rounded(x0 + inset, x1 - inset, y0 + inset, y1 - inset, max(radius - inset, 0.3))
    out = []
    for i, (x, y) in enumerate(pts):
        out.append((x, y))
        nx, ny = pts[(i + 1) % len(pts)]
        if abs(ny - y) > 10:
            out += [(x, y + (ny - y) * k) for k in sorted([j / steps for j in range(1, steps)] + [0.057, 0.08, 0.92, 0.943])]
    return [(x, y, z(y) if callable(z) else z) for x, y in out]


def shell(name, rect, radius, profile):
    """Like sweep, but z may be a function of y, and open at both ends."""
    loops = [ring(rect, radius, inset, z) for inset, z, _ in profile]
    n = len(loops[0])
    verts = [tuple(v * MM for v in p) for loop in loops for p in loop]
    faces, mats = [], []
    for j in range(len(loops) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
            mats.append(profile[j][2])
    return mesh(name, verts, faces, mats)


def sheet(name, rows, mat_of, uv=None):
    """Surface from rows of (x, y, z) in mm; mat_of(row, column) gives each cell its material, None leaves it out."""
    n = len(rows[0])
    verts = [tuple(v * MM for v in p) for row in rows for p in row]
    faces, mats, uvs = [], [], []
    for j in range(len(rows) - 1):
        for i in range(n - 1):
            m = mat_of(j, i)
            if m is None:
                continue
            q = (j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i)
            faces.append(q)
            mats.append(m)
            uvs.append([uv(*(c / MM for c in verts[k])) if uv else (0, 0) for k in q])
    return mesh(name, verts, faces, mats, uvs)


# The pressed pattern of small pads on the walls, as a tiling normal map: 4 x 4 pads on 6.4 mm.
def pads():
    n, cells, tile = 128, 4, 6.4
    img = bpy.data.images.new('hood_pads', n, n)
    img.colorspace_settings.name = 'Non-Color'
    cell = n / cells

    def slope(t):  # across one pad: groove, rising edge, flat, falling edge
        t = (t % cell) / cell
        return -1 if 0.08 < t < 0.34 else 1 if 0.66 < t < 0.92 else 0
    px = []
    for j in range(n):
        for i in range(n):
            v = Vector((slope(i + 0.5) * 0.55, slope(j + 0.5) * 0.55, 1)).normalized()
            px += [v.x / 2 + 0.5, v.y / 2 + 0.5, v.z / 2 + 0.5, 1]
    img.pixels = px
    img.pack()
    m = material('hood_wall', (0.022, 0.022, 0.024), 0.0, 0.42)
    t = m.node_tree
    tex, nor = t.nodes.new('ShaderNodeTexImage'), t.nodes.new('ShaderNodeNormalMap')
    tex.image = img
    t.links.new(tex.outputs['Color'], nor.inputs['Color'])
    t.links.new(nor.outputs['Normal'], next(b for b in t.nodes if b.type == 'BSDF_PRINCIPLED').inputs['Normal'])
    return m, tile


PADS, TILE = pads()
FLAT = (0.5 / 4, 0.5 / 4)  # the middle of a pad: no slope

# Plate: chrome, following the arch of the body, with a black well inside for the folded walls.
RECT = (-32.4, 32.4, -32.0, 34.0)
plate = shell('hood_frame', RECT, 3.2, [
    (0, lambda y: arch(y) - 1.6, CHROME), (0, lambda y: arch(y) + 0.4, CHROME), (0.5, lambda y: arch(y) + 0.6, CHROME),
    (1.3, lambda y: arch(y) + 0.6, CHROME), (1.7, plate_top, CHROME), (3.0, plate_top, CHROME),
    (3.3, lambda y: plate_top(y) - 0.4, BLACK), (3.3, 81.4, BLACK), (5.6, 81.4, BLACK), (5.6, 80.2, BLACK)])
pins = [cylinder(f'pin{s}', (s * 30.4, HINGE_Y, HINGE_Z - 0.4), 1.5, 1.4, (1, 0, 0), 14, CHROME) for s in (-1, 1)]
pins += [slab(f'post{s}', (s * 24.5 - 2, s * 24.5 + 2, LINK_Y - 0.9, 31.2), 82, LINK_Z + 1.2, 0.4, BLACK, BLACK, 0.2) for s in (-1, 1)]
frame = join([plate, *pins], 'hood_frame')

ground = material('ground_glass', (0.42, 0.43, 0.42), 0.0, 0.85)
# Seen from behind the camera, looking down: picture up = lens side (-Y), picture right = -X.
screen = screen_quad('screen', Vector((half, cy + half, SCREEN_Z)) * MM, Vector((-half, cy + half, SCREEN_Z)) * MM,
                     Vector((half, cy - half, SCREEN_Z)) * MM, ground)

# Lid, closed. Skirt and inside first.
LID = (-W, W, LF, LR)
skirt = shell('skirt', LID, 2.6, [
    (1.0, lambda y: lid_top(y) - 1.7, BLACK), (1.0, lid_rim, CHROME), (0, lid_rim, CHROME),
    (0, lambda y: lid_top(y) - 0.9, CHROME), (0.35, lambda y: lid_top(y) - 0.25, CHROME), (1.0, lid_top, CHROME),
    (2.0, lid_top, CHROME), (2.2, lambda y: lid_top(y) - 0.35, CHROME)])
# Leather with the raised tongue: wide and high at the hinge, narrow and flush at the catch.
T0, T1 = LF + 6.3, LR - 2.2
LY0, LY1, LX_ = LF + 2.2, LR - 2.2, W - 2.2


def tongue(y):
    s = min(1, max(0, (y - T0) / (T1 - T0)))
    return 13.9 - 5.4 * s ** 2.1, 3.6 * (1 - s) ** 0.8 + 0.35


ym = (LY0 + LY1) / 2
rows, kinds = [], []
marks = [(LY0, 0), (T0, 0), (T0 + 1.3, 1), (T0 + 2.6, 1)]
marks += [(y, 2) for y in [T0 + 3 + (T1 - T0 - 3) * k / 12 for k in range(13)] + [ym]]
for y, kind in sorted(marks):
    w, h = tongue(y)
    base = lid_top(y) - 0.35
    if kind == 0:
        w, h = w - 1.4, 0
    elif y < T0 + 2:
        w -= 0.5
    inner = base + h - (0.3 if kind == 2 else 0)
    xs = [(-LX_, base), (-w, base), (-w + 0.9, base + h), (-w + 2.3, base + h), (-w + 2.5, inner)]
    rows.append([(x, y, z) for x, z in xs] + [(-x, y, z) for x, z in reversed(xs)])
    kinds.append(kind)
U0, U1, V0, V1 = 200 / 900, 330 / 900, 1 - 888 / 900, 1 - 829 / 900


def hide(x, y, z):
    """One clean patch of the body leather, mirrored across the middle."""
    return U0 + (U1 - U0) * (x + LX_) / (2 * LX_), V0 + (V1 - V0) * (1 - abs(y - ym) / (LY1 - ym))


def top_mat(j, i):
    if i in (0, 8) or kinds[j + 1] == 0:
        return LEATHER
    return CHROME if kinds[j] < 2 or i != 4 else LEATHER


leather = sheet('leather', rows, top_mat, hide)
under = sheet('under', [[(x, y, lid_top(y) - 1.7) for x in (W - 1, 1 - W)] for y in
                        [LF + 1 + (LR - LF - 2) * k / 8 for k in range(9)]], lambda j, i: BLACK)
cz = lid_top(LR - 4)
# Catch: a black wedge standing over the rear edge.
catch = [sweep('catch', (-9.2, 9.2, LR - 8.2, LR + 1.4), 1.0, [
    (1.6, cz - 1.2, BLACK), (1.1, cz + 0.4, BLACK), (0, cz + 3.0, BLACK), (0, cz + 3.5, BLACK), (0.3, cz + 3.7, BLACK),
    (1.1, cz + 3.7, BLACK), (1.3, cz + 3.5, BLACK)], caps=True),
         slab('catch_box', (-8.5, 8.5, 20.5, 27.5), cz - 3.6, cz - 1.6, 1.6, BLACK, BLACK, 0.3),
         cylinder('catch_knob', (0, 24, cz - 3.8), 2.6, 0.6, (0, 0, 1), 24, BLACK)]

# Magnifier, stowed: a plate hinged to the lid just above the walls, with a round lens in a stepped rim.
MY0, MY1 = -23.5, 17.0
mz = lambda y: lid_top(y) - 2.4  # noqa: E731
tilt = math.atan2(mz(MY1) - mz(MY0), MY1 - MY0)
glass_mat = material('hood_glass', (0.03, 0.033, 0.036), 0.0, 0.05)
MC = (MY0 + MY1) / 2
SEG_M = 36


def disc(name, profile, mat):
    """Turned part about the middle of the magnifier: profile = (radius, z)."""
    rows = [[(r * math.sin(2 * math.pi * i / SEG_M), MC + r * math.cos(2 * math.pi * i / SEG_M), z) for i in range(SEG_M + 1)] for r, z in profile]
    return sheet(name, rows, lambda j, i: mat)


plate_m = slab('mag_plate', (-26.2, 26.2, MY0, MY1), -0.4, 0.4, 0.8, BLACK, BLACK, 0.15)
rim = disc('mag_rim', [(16.6, -0.4), (16.6, -1.0), (16.2, -1.3), (15.2, -1.3), (15.0, -0.9), (14.2, -0.9), (14.0, -0.5)], BLACK)
lens_m = disc('mag_lens', [(14.0, -0.5), (10.5, -0.95), (7, -1.25), (3.5, -1.4), (0.02, -1.45)], glass_mat)
magnifier = [plate_m, rim, lens_m]
for o in magnifier:
    o.data.transform(Matrix.Translation(Vector((0, MY1, mz(MY1))) * MM) @ Matrix.Rotation(tilt, 4, 'X')
                     @ Matrix.Translation(Vector((0, -MY1, 0)) * MM))
magnifier.append(cylinder('mag_hinge', (0, MY1 + 0.6, mz(MY1)), 0.7, 46, (1, 0, 0), 10, BLACK))
magnifier.append(cylinder('mag_spring', (0, MY1 + 0.6, mz(MY1)), 0.8, 9, (1, 0, 0), 12, CHROME))
lid = join([skirt, leather, under, *catch, *magnifier], 'hood_lid')


# --- the walls: drawn open but in the lid's closed frame (lid = up, along the lid = Y, away from it = -Z), then folded ---
def wall_uv(a, b):
    return a / TILE, b / TILE


def leaf(name, front, plain=()):
    """Thin plate: front = rows of (outside point, inside point, uv); both faces and the edges."""
    n = len(front[0])
    outside = [[p[0] for p in row] for row in front]
    inside = [[p[1] for p in row] for row in front]
    verts = [tuple(c * MM for c in p) for part in (outside, inside) for row in part for p in row]
    uv = [p[2] for row in front for p in row] * 2
    k = n * len(front)
    faces, uvs = [], []

    def add(q, flat=False):
        faces.append(q)
        uvs.append([FLAT if flat else uv[i] for i in q])
    for j in range(len(front) - 1):
        for i in range(n - 1):
            q = (j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i)
            flat = (j, i) in plain
            add(q, flat)
            add(tuple(v + k for v in reversed(q)), flat)
    edge = [i for i in range(n)] + [j * n + n - 1 for j in range(1, len(front))]
    edge += [(len(front) - 1) * n + i for i in range(n - 2, -1, -1)] + [j * n for j in range(len(front) - 2, 0, -1)]
    for a, b in zip(edge, edge[1:] + edge[:1]):
        add((b, a, a + k, b + k), True)
    return mesh(name, verts, faces, [PADS] * len(faces), uvs)


ZL = HINGE_Z - DL  # the sides' hinge on the lid


def turn(at, axis, angle):
    m = Matrix.Translation(Vector(at) * MM)
    return m @ Matrix.Rotation(angle, 4, Vector(axis)) @ m.inverted()


def side(sgn, name, t0, t1, seam):
    """Half of a side, from t0 to t1 away from the lid. Pads in the middle, a plain border, half of the hinge's barrel."""
    a, b = t0 + (0.15 if seam else 0.5), t1 - (0.5 if seam else 0.15)
    rows = [[((sgn * (SX + T), HINGE_Y + s, ZL - t), (sgn * (SX - T), HINGE_Y + s, ZL - t), wall_uv(t, s))
             for t in (a, a + 3.0, b - 3.0, b) for s in (k + v * (S0 + (S0R - S0) * t / OPEN),)]
            for k, v in ((0, 1), (3.0, 0), (S1 - 5.0, 0), (S1, 0))]
    if sgn > 0:
        rows = [list(reversed(r)) for r in rows]
    o = leaf(name, rows, {(j, i) for j in range(3) for i in range(3) if (j, i) != (1, 1)})
    if seam:
        return o
    ys = [S0 + 1 + (S1 - S0 - 2) * k / 5 for k in range(6)]  # barrel, on the half next to the lid
    return join([o, *(cylinder('barrel', (sgn * SX, HINGE_Y + (u + v) / 2, ZL - HALF), 0.42, v - u - 0.4, (0, 1, 0), 8, BLACK)
                      for u, v in zip(ys, ys[1:]))], name)


near = {s: side(g, f'hood_side_{s}_front', 0, HALF, False) for s, g in (('l', -1), ('r', 1))}
far = {s: side(g, f'hood_side_{s}_rear', HALF, OPEN, True) for s, g in (('l', -1), ('r', 1))}

# Back: slanted narrow corners, and a shallow recess above the link.
BW, ZB = 27.9, ZL - OPEN
rows = []
for s in (S0R, S0R + 1.5, SJ + 2.0, SJ + 2.6, S1 - 4.6, S1 - 4.0, S1):
    k = 0.3 if SJ + 2.3 < s < S1 - 4.3 else 0
    row = []
    for x, inner, lift in ((BW, 0, 0), (BW - 2.2, 0, 0), (20.6, 0, 0), (20.0, 1, 0), (-20.0, 1, 0), (-20.6, 0, 0), (2.2 - BW, 0, 0), (-BW, 0, 0)):
        d = k * inner
        row.append(((x, HINGE_Y + s, ZB - T + d), (x, HINGE_Y + s, ZB + T), FLAT))
    rows.append(row)
back = leaf('hood_back', [list(reversed(r)) for r in rows], {(j, i) for j in range(6) for i in range(7)})

# The link, drawn standing up: a plate with a raised rib and its two hinges.
link_ = join([slab('link', (-22.4, 22.4, -T, T), 0.8, LINK - 0.8, 0.2, BLACK, BLACK, 0.1),
              slab('link_rib', (-17, 17, T - 0.1, T + 0.9), LINK - 6.4, LINK - 3.4, 0.4, BLACK, BLACK, 0.3),
              slab('link_rib2', (-17, 17, T - 0.1, T + 0.5), 6.4, LINK - 7.4, 0.2, BLACK, BLACK, 0.2),
              cylinder('link_foot', (0, 0, 0), 0.6, 44, (1, 0, 0), 10, BLACK),
              cylinder('link_head', (0, 0, LINK), 0.5, 42, (1, 0, 0), 10, BLACK)], 'hood_link')
at = Vector((0, LINK_Y, LINK_Z)) * MM
link_.data.transform(Matrix.Translation(at) @ Matrix.Rotation(PHI1 - math.pi / 2, 4, 'X'))
for o in (frame, lid, back, link_, *near.values(), *far.values()):
    shade(o)


def pose(t):
    """The same sums as src/devices/hasselblad-hood.js: angles of lid, sides and link, and how far the back is away."""
    phi = PHI0 + (PHI1 - PHI0) * t
    y, z = LINK_Y - HINGE_Y + LINK * math.cos(phi), LINK_Z - HINGE_Z + LINK * math.sin(phi)
    e = math.sqrt(max(0, y * y + z * z - SJ * SJ))
    d = e - OFF - DL
    return math.atan2(z, y) + math.atan2(e, SJ), math.asin(min(1, d / OPEN)), phi, d


FOLD0 = pose(0)[1]


def placed(t):
    """Movement of every part from the way it is drawn (sides and back open, link up, lid closed) to position t."""
    lid_a, fold, phi, d = pose(t)
    m = turn((0, HINGE_Y, HINGE_Z), (1, 0, 0), lid_a)
    out = {'lid': m, 'back': m @ Matrix.Translation(Vector((0, 0, OPEN - d)) * MM),
           'link': turn((0, LINK_Y, LINK_Z), (1, 0, 0), phi - PHI1)}
    for s, g in (('l', -1), ('r', 1)):
        f = m @ turn((g * SX, 0, ZL), (0, g, 0), math.pi / 2 - fold)
        out[f'{s}_front'] = f
        out[f'{s}_rear'] = f @ turn((g * SX, 0, ZL - HALF), (0, -g, 0), 2 * (math.pi / 2 - fold))
    return out


PARTS = {'lid': lid, 'back': back, 'link': link_, 'l_front': near['l'], 'l_rear': far['l'], 'r_front': near['r'], 'r_rear': far['r']}


def check_chain(steps=60):
    """Print which parts cut into each other on the way, hinged neighbours aside, and whether the chain moves one way only."""
    from mathutils.bvhtree import BVHTree
    hinged = {('lid', 'l_front'), ('lid', 'r_front'), ('l_front', 'l_rear'), ('r_front', 'r_rear'), ('back', 'l_rear'), ('back', 'r_rear'), ('back', 'link')}
    fixed = {'plate': frame, 'glass': screen}
    worst, last = {}, None
    for k in range(steps + 1):
        t, now = k / steps, pose(k / steps)
        if last and (now[0] < last[0] - 1e-4 or now[3] < last[3] - 0.02):
            print('CHAIN turns back at', t, now, last)
        last = now
        m = placed(t)
        trees = {n: BVHTree.FromPolygons([m[n] @ v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons]) for n, o in PARTS.items()}
        trees |= {n: BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons]) for n, o in fixed.items()}
        names = list(trees)
        for i, p in enumerate(names):
            for q in names[i + 1:]:
                if (hits := trees[p].overlap(trees[q])) and not {p, q} <= set(fixed):
                    worst.setdefault(f'{p}/{q}' + (' (hinged)' if (p, q) in hinged or (q, p) in hinged else ''), []).append((round(t, 2), len(hits)))
    print('CHAIN joint', round(SJ, 1), 'link', round(LINK, 1), 'closed', [round(math.degrees(v), 1) for v in pose(0)[:3]], 'open', [round(math.degrees(v), 1) for v in pose(1)[:3]])
    for k, v in worst.items():
        print('CHAIN touch', k, len(v), 'times', v[:1], max(v, key=lambda x: x[1]), v[-1:])


check_chain()


def pivot(name, at, axis, angle, child=None, parent=None):
    """Empty whose local X is the (level) hinge, in the closed position; the site only sets its rotation.x."""
    x = Vector(axis)
    m = Matrix((x, UP.cross(x), UP)).transposed().to_4x4()
    # A fixed parent, *_mount, carries the heading, so that the pivot itself has no base rotation.
    mount = empty(name.replace('_pivot', '_mount'), None, matrix=Matrix.Translation(Vector(at) * MM) @ m)
    e = empty(name, None, parent=mount, matrix=mount.matrix_world.copy())
    e['openAngle'] = angle
    if child:
        set_parent(child, e)
    if parent:
        set_parent(mount, parent)
    return e


rest = placed(0)
for n, o in PARTS.items():
    o.data.transform(rest[n])
lid_pivot = pivot('hood_lid_pivot', (0, HINGE_Y, HINGE_Z), (1, 0, 0), math.pi / 2, lid)
link_pivot = pivot('hood_link_pivot', (0, LINK_Y, LINK_Z), (1, 0, 0), PHI1 - PHI0, link_)
slide = empty('hood_back_slide', None, parent=lid_pivot, matrix=Matrix.Translation(Vector((0, HINGE_Y, ZL - CLOSED)) * MM))
set_parent(back, slide)
for s, g in (('l', -1), ('r', 1)):
    unfold = math.pi / 2 - FOLD0
    f = pivot(f'hood_side_{s}_front_pivot', (g * SX, HINGE_Y, ZL), (0, -g, 0), unfold, near[s], lid_pivot)
    elbow = (g * (SX - HALF * math.cos(FOLD0)), HINGE_Y, ZL - CLOSED / 2)
    pivot(f'hood_side_{s}_rear_pivot', elbow, (0, g, 0), 2 * unfold, far[s], f)
link_pivot['chain'] = [LINK_Y - HINGE_Y, LINK_Z - HINGE_Z, LINK, SJ, OFF + DL, OPEN, PHI0, PHI1]
mounts = [lid_pivot.parent, link_pivot.parent]

# --- front element: the source has a flat grey disc, so lay a coated dome over it ---
glass = material('lens_glass', (0.012, 0.010, 0.022), 0.0, 0.06)
lo, hi = bounds(lens)
LX, LZ = 0.3 * MM, 41.3 * MM
hits = {}
for r_mm in (0, 15):
    ok, p, _, _ = lens.ray_cast(Vector((LX + r_mm * MM, lo.y - 0.01, LZ)), Vector((0, 1, 0)))
    hits[r_mm] = p.y / MM if ok else None
print('GLASS depth by radius (mm)', hits)
R, SAG, rim = 17.2, 2.2, hits[15] - 0.4
dome, faces, SEG = [(LX, (rim - SAG) * MM, LZ)], [], 40
for ring in range(1, 6):
    t = ring / 5
    for i in range(SEG):
        a = 2 * math.pi * i / SEG
        dome.append((LX + R * t * MM * math.cos(a), (rim - SAG * (1 - t * t)) * MM, LZ + R * t * MM * math.sin(a)))
for i in range(SEG):
    j = (i + 1) % SEG
    faces.append((0, 1 + i, 1 + j))
    faces += [(1 + n * SEG + i, 1 + (n + 1) * SEG + i, 1 + (n + 1) * SEG + j, 1 + n * SEG + j) for n in range(4)]
glass_obj = mesh('lens_glass', dome, faces, [glass] * len(faces))
glass_obj.data.shade_smooth()

# --- controls ---
button(shutter, 'btn_shutter', (0, 1, 0), 0.0015)
FRONT = (0, -1, 0)
for name in ('ring_shutter', 'ring_aperture', 'knob_focus'):
    ring = rings_of[name]
    pivot_part(ring, name, Vector((AXIS.x, center(ring).y, AXIS.z)), FRONT)
link = button(rings_of['btn_link'], 'btn_link', (12, 0, -31.5), 0.0006)
set_parent(link, rings_of['ring_aperture'])
pivot_part(small['lever_time'], 'lever_time', center(shutter), FRONT)
button(small['btn_mirror'], 'btn_mirror', (0, 0, 1), 0.0022)
pivot_part(crank, 'crank', Vector((-50, -12.5, 54)) * MM, (1, 0, 0))
pivot_part(small['crank_film'], 'crank_film', Vector((-47, 58.7, 41.7)) * MM, (1, 0, 0))

finish([body, lens, glass_obj, trim, crank, shutter, focus, rings_of['ring_shutter'], rings_of['ring_aperture'],
        small['crank_film'], small['lever_time'], small['btn_mirror'], logos, frame, screen, *mounts], out)
