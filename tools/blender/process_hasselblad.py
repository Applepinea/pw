"""Hasselblad 500C/M: drop the prism finder, build a folding waist-level finder, name parts, decimate.

Source: Z up after import, lens towards -Y (glTF +Z), so no rotation is needed; body 180 units wide -> 90 mm.
Finder dimensions below are millimetres in Blender axes, measured against the scaled body.
Opening order (panels would cross otherwise): lid and back together, then both sides.
Each pivot carries openStart / openEnd, the part of the hood animation in which it should turn.
"""
import os
import sys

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


k = sort_parts(knobs, knob_rule)
trim, crank, shutter = k['trim'], k['crank'], k['btn_shutter']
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


for obj, tris in ((body, 9500), (lens, 15400), (focus, 3600), (trim, 3000), (crank, 1700), (k['crank_film'], 700),
                  (k['lever_time'], 160), (k['btn_mirror'], 90), (shutter, 300), (logos, 3300)):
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


# --- waist-level finder ---
def material(name, color, metallic, roughness):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Roughness'].default_value = roughness
    return m


BLACK = material('hood_black', (0.018, 0.018, 0.019), 0.2, 0.55)
CHROME = material('hood_chrome', (0.78, 0.78, 0.77), 1.0, 0.28)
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


OX, OY0, OY1 = 31.5, -30.0, 33.0        # frame outside
IX, IY0, IY1 = OX - 2.5, OY0 + 2.5, OY1 - 2.5  # frame inside
TOP = 101.5
frame = sweep('hood_frame', (-OX, OX, OY0, OY1), 3.0, [
    (0, 86, CHROME), (0, 90.4, CHROME), (0.5, 90.9, BLACK), (0.5, 100.6, CHROME), (0.9, TOP, CHROME),
    (2.1, TOP, CHROME), (2.5, 101.1, BLACK), (2.5, 90.4, BLACK), (4.6, 90.4, BLACK), (4.6, 89.2, BLACK)])
cy = (OY0 + OY1) / 2
half = 27.0
ground = material('ground_glass', (0.42, 0.43, 0.42), 0.0, 0.85)
# Seen from behind the camera, looking down: picture up = lens side (-Y), picture right = -X.
screen = screen_quad('screen', Vector((half, cy + half, 89.6)) * MM, Vector((-half, cy + half, 89.6)) * MM,
                     Vector((half, cy - half, 89.6)) * MM, ground)

LID_Y, LID_Z = OY0 + 0.6, TOP + 1.0
lid = sweep('hood_lid', (-OX, OX, OY0 + 0.4, OY1), 3.0, [
    (0.3, LID_Z - 0.9, CHROME), (0, LID_Z - 0.6, CHROME), (0, LID_Z + 0.5, CHROME), (0.4, LID_Z + 0.9, CHROME),
    (1.6, LID_Z + 0.9, BLACK)], caps=True)
two_sided(lid, BLACK)
# Leather on the lid: one clean patch of the body texture, mirrored across the middle.
U0, U1, V0, V1 = 200 / 900, 330 / 900, 1 - 888 / 900, 1 - 829 / 900
z, a, ym = LID_Z + 0.95, OX - 2.6, (OY0 + OY1) / 2 + 0.2
b0, b1 = OY0 + 3.0, OY1 - 2.6
lv = [(-a, b0), (a, b0), (a, ym), (-a, ym), (a, b1), (-a, b1)]
leather = mesh('leather', [(x * MM, y * MM, z * MM) for x, y in lv], [(0, 1, 2, 3), (3, 2, 4, 5)], [LEATHER] * 2,
               [[(U0, V0), (U1, V0), (U1, V1), (U0, V1)], [(U0, V1), (U1, V1), (U1, V0), (U0, V0)]])
barrel = cylinder('barrel', (0, LID_Y, LID_Z), 1.0, 44, (1, 0, 0), 12, CHROME)
# The folding magnifier, shown as a flat disc on the inside of the lid.
mag_ring = cylinder('mag_ring', (0, 1.5, LID_Z - 1.2), 15, 0.7, (0, 0, 1), 32, CHROME)
mag_glass = cylinder('mag_glass', (0, 1.5, LID_Z - 1.35), 13.2, 0.7, (0, 0, 1), 32, BLACK)
lid = join([lid, leather, barrel, mag_ring, mag_glass], 'hood_lid')

SIDE_X, SIDE_Z, LEN = 28.5, 97.0, 28.2
sides = {s: slab(f'hood_side_{s}', (min(x, x - sgn * LEN), max(x, x - sgn * LEN), IY0 + 0.6, IY1 - 1.2),
                 SIDE_Z - 0.4, SIDE_Z + 0.4, 0.5, BLACK, CHROME)
         for s, sgn, x in (('l', -1, -SIDE_X), ('r', 1, SIDE_X))}
BACK_Y, BACK_Z = IY1 - 0.6, 98.6
back = slab('hood_back', (-IX + 0.1, IX - 0.1, BACK_Y - LEN, BACK_Y), BACK_Z - 0.4, BACK_Z + 0.4, 0.5, BLACK, CHROME)


def pivot(name, at, folded, angle, start, end, child):
    """Empty whose local X is the hinge. Turning by +90 deg takes the folded direction to up."""
    x = Vector(folded).cross(UP)
    if angle < 0:
        x = -x
    # Keep local Z up, so only the heading of the hinge changes.
    m = Matrix((x, UP.cross(x), UP)).transposed().to_4x4()
    # The site only sets rotation.x (Euler XYZ), so the pivot itself must have no base rotation:
    # a fixed parent, *_mount, carries the heading.
    mount = empty(name.replace('_pivot', '_mount'), None, matrix=Matrix.Translation(Vector(at) * MM) @ m)
    e = empty(name, None, parent=mount, matrix=mount.matrix_world.copy())
    e['openAngle'] = angle
    e['openStart'], e['openEnd'] = start, end
    set_parent(child, e)
    return mount


Q = math.pi / 2
mounts = [
    pivot('hood_lid_pivot', (0, LID_Y, LID_Z), (0, 1, 0), Q, 0.0, 0.55, lid),
    pivot('hood_back_pivot', (0, BACK_Y, BACK_Z), (0, -1, 0), -Q, 0.0, 0.55, back),
    pivot('hood_side_l_pivot', (-SIDE_X, cy, SIDE_Z), (1, 0, 0), Q, 0.55, 1.0, sides['l']),
    pivot('hood_side_r_pivot', (SIDE_X, cy, SIDE_Z), (-1, 0, 0), Q, 0.55, 1.0, sides['r']),
]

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
pivot_part(k['lever_time'], 'lever_time', center(shutter), FRONT)
button(k['btn_mirror'], 'btn_mirror', (0, 0, 1), 0.0022)
pivot_part(crank, 'crank', Vector((-50, -12.5, 54)) * MM, (1, 0, 0))
pivot_part(k['crank_film'], 'crank_film', Vector((-47, 58.7, 41.7)) * MM, (1, 0, 0))

finish([body, lens, glass_obj, trim, crank, shutter, focus, rings_of['ring_shutter'], rings_of['ring_aperture'],
        k['crank_film'], k['lever_time'], k['btn_mirror'], logos, frame, screen, *mounts], out)
