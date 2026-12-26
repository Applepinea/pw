"""NDS Lite: split base / buttons, rebuild the lid, close it, add both screens.
The base and the buttons are the source's. The lid is built from scratch after photographs of a real one (corners with
continuous curvature, one opaque piece), and so are the small dark parts: speaker holes,
microphone, lights, headphone jack and the gaps around the buttons.
Numbers below are in source units, glTF axes (x right, y up, z towards the player)."""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403
from common import outline as rounded  # noqa: E402  (`outline` is a variable below)
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils.geometry import closest_point_on_tri, tessellate_polygon  # noqa: E402
from mathutils.interpolate import poly_3d_calc  # noqa: E402

# The model is a little thick for its width (closed 133 x 25.0 mm at true width, real 133 x 21.5).
# 0.98 splits the difference; squashing Y alone would make the hinge barrel oval.
SCALE = 0.98 * 0.133 / 13.4
SEAM = 0.02            # gap between closed lid rim and base, source units (0.2 mm)
CORNER = 8.0           # length of the rounded corners along the side, mm
PRESS = 0.0005
OPEN_DEG = 140
LIFT = 0.0001          # screens sit this far above the removed faces, clear of the coplanar frame (m)

src, out = script_args()
body = load(src)[0]
mat = body.data.materials[0]


# --- textures: the black screen patch was painted over neighbouring islands ---------------------------
def pixels(img):
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1].copy()     # row 0 = top, like UV v in glTF


def store(img, a):
    img.pixels.foreach_set(a[::-1].ravel())
    img.update()
    img.pack()


def fix_texture(img, channels):
    """Refill the edge strip (right side of the base) and the lid lip from clean texels next to them."""
    a = pixels(img)
    h, w = a.shape[:2]
    c = list(channels)
    x0, x1, ref_x = int(0.2325 * w), int(0.2585 * w) + 1, int(0.266 * w)
    y0, y1, ref_y = int(0.575 * h), int(0.602 * h), int(0.571 * h)
    for ch in c:
        a[y0:, x0:x1, ch] = a[y0:, ref_x, ch][:, None]
        a[y0:y1, :x1, ch] = a[ref_y, :x1, ch][None, :]
    store(img, a)


def blur(a, r):
    for _ in range(3):
        for axis in (0, 1):
            p = np.concatenate([np.repeat(np.take(a, [0], axis), r + 1, axis), a, np.repeat(np.take(a, [-1], axis), r, axis)], axis)
            c = np.cumsum(p, axis=axis, dtype=np.float64)
            n = a.shape[axis]
            a = (np.take(c, range(2 * r + 1, n + 2 * r + 1), axis) - np.take(c, range(n), axis)) / (2 * r + 1)
    return a


def fill_dark(a, u0, v0, u1, v1):
    """Replace dark spots in the occlusion by what surrounds them, inside a box given in texture coordinates."""
    h, w = a.shape[:2]
    part = a[int(v0 * h):int(v1 * h), int(u0 * w):int(u1 * w), 0]
    ok = 1.0 - (blur((part < 0.4).astype(float), 6) > 0.004)       # the spot and its soft rim
    part[:] = blur(part * ok, 30) / np.maximum(blur(ok, 30), 1e-6)


# A patch of dark grey plastic where the texture held the screens, for marks that must share their button's material.
def patch(a):
    h, w = a.shape[:2]
    return a[int(0.68 * h):int(0.72 * h), int(0.08 * w):int(0.12 * w)]


for img in bpy.data.images:
    if 'baseColor' in img.name:
        fix_texture(img, (0, 1, 2))
        # Grey smudge on the back of the hinge barrel, hidden in the source pose, visible when closed.
        a = pixels(img)
        h, w = a.shape[:2]
        x0, x1 = int(0.750 * w), int(0.797 * w)
        a[int(0.635 * h):int(0.650 * h), x0:x1, :3] = a[int(0.632 * h), x0:x1, :3]
        y0, y1 = int(0.218 * h), int(0.254 * h)                    # painted lights, modelled below
        x0, x1 = int(0.300 * w), int(0.330 * w)
        t = np.linspace(0, 1, x1 - x0)[None, :, None]
        a[y0:y1, x0:x1, :3] = a[y0:y1, x0, :3][:, None] * (1 - t) + a[y0:y1, x1, :3][:, None] * t
        # The D-pad's marks are thin grooves, modelled below; the letters on the buttons are a lighter grey.
        plain = a[int(0.70 * h), int(0.45 * w), :3].copy()
        a[int(0.610 * h):int(0.662 * h), int(0.377 * w):int(0.427 * w), :3] = plain
        letters = a[int(0.720 * h):int(0.742 * h), int(0.314 * w):int(0.400 * w), :3]
        letters += (plain - letters) * 0.2
        patch(a)[:, :, :3] = plain * 0.55
        store(img, a)
    elif 'normal' in img.name:
        # Along the front edge of the base the islands' margins hold sideways normals that show as a row of dashes.
        a = pixels(img)
        h, w = a.shape[:2]
        edge = a[int(0.035 * h):int(0.09 * h), :int(0.52 * w), :3]
        edge[edge[:, :, 1] < 0.46] = (0.5, 0.5, 1)
        patch(a)[:, :, :3] = (0.5, 0.5, 1)
        store(img, a)
    elif 'metallicRoughness' in img.name:
        fix_texture(img, (1, 2))               # roughness, metalness; occlusion (R) is fine there
        # Occlusion was baked with the lid open, so the back of the hinge barrel is black when closed.
        a = pixels(img)
        h, w = a.shape[:2]
        barrel_uv = a[int(0.592 * h):int(0.708 * h), int(0.592 * w):int(0.955 * w), 0]
        np.maximum(barrel_uv, 0.85, out=barrel_uv)
        a[int(0.03 * h):int(0.09 * h), :int(0.505 * w), 1] = a[int(0.2 * h), int(0.45 * w), 1]
        # Black between the islands bleeds over their edges as dashes; and the hinge caps, dark from the open lid.
        ao = a[:, :, 0]
        ok = (ao > 0.03).astype(float)
        near = blur(ok, 8)
        spread = blur(ao * ok, 8) / np.maximum(near, 1e-6)
        ao[:] = np.where((ok == 0) & (near > 1e-4), spread, ao)
        for u0, v0, u1, v1 in ((0.165, 0.118, 0.355, 0.262), (0.158, 0.385, 0.370, 0.542)):
            caps = ao[int(v0 * h):int(v1 * h), int(u0 * w):int(u1 * w)]      # their islands lie inside the screens'
            np.maximum(caps, 0.85, out=caps)
        # Black discs under the buttons, whose edges came out as grey blocks around them. The gaps are modelled now.
        for box in ((0.036, 0.168, 0.116, 0.250), (0.388, 0.166, 0.484, 0.268), (0.380, 0.086, 0.424, 0.146)):
            fill_dark(a, *box)
        smooth = a[int(0.6 * h):int(0.765 * h), int(0.235 * w):int(0.424 * w), 0]       # the buttons' own islands
        np.maximum(smooth, 0.9, out=smooth)
        patch(a)[:, :, :3] = (1, a[int(0.2 * h), int(0.45 * w), 1], 0)
        store(img, a)


# The emissive map only holds the power light, which is modelled now.
for link in [l for l in mat.node_tree.links if l.to_socket.name.startswith('Emission')]:
    mat.node_tree.links.remove(link)
next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = 0


# --- parts --------------------------------------------------------------------------------------------
def g(o):
    """Bounds in glTF axes: (min, max)."""
    lo, hi = bounds(o)
    return (lo.x, lo.z, -hi.y), (hi.x, hi.z, -lo.y)


def is_screen(o, poly):
    uv = o.data.uv_layers[0].data
    us = [uv[i].uv for i in poly.loop_indices]
    u = sum(p[0] for p in us) / len(us)
    v = 1 - sum(p[1] for p in us) / len(us)
    return 0.0125 < u < 0.2315 and 0.603 < v < 0.935


def cut_screen(o):
    """Remove the modelled screen faces. Returns (object without them, screen object)."""
    name = o.name
    scr = [p.index for p in o.data.polygons if is_screen(o, p)]
    s = set(scr)
    rest, screen = split_faces(o, [[p.index for p in o.data.polygons if p.index not in s], scr])
    rest.name = name
    return rest, screen


parts = sorted(loose_parts(body, 1e-4), key=lambda p: -tri_count(p))
base, lid, small = parts[0], parts[1], parts[2:]
buttons, holes = {}, []
for p in small:
    c = center(p)
    x, y, z = c.x, c.z, -c.y
    if y > 3:
        holes.append(p)                        # speaker holes in the lid, rebuilt
    elif x < 0:
        buttons['btn_dpad'] = p
    elif z > 2.5:
        buttons['btn_start' if z < 3.5 else 'btn_select'] = p
    elif abs(x - 4.98) < 0.2:
        buttons['btn_x' if z < 0.4 else 'btn_b'] = p
    else:
        buttons['btn_a' if x > 5 else 'btn_y'] = p
assert len(buttons) == 7 and len(holes) == 12

base, base_scr = cut_screen(base)
lid, lid_scr = cut_screen(lid)


# Shoulder buttons are raised blocks on the rear corners.
def shoulder(c, _n):
    x, y, z = c.x, c.z, -c.y
    if z < -1.805 and y < 0.746:
        if x > 4.678:
            return 'btn_r'
        if x < -5.005:
            return 'btn_l'
    return 'base'


cut = split_by(base, shoulder)
base = cut.pop('base')
buttons.update(cut)
for p in holes:
    bpy.data.objects.remove(p)

# --- hinge --------------------------------------------------------------------------------------------
# Open angle from the flat inside face of the lid: closed it points straight down (glTF -Y).
n = lid_scr.data.polygons[0].normal
ny, nz = n.z, -n.y
open_angle = math.atan2(-nz, -ny)              # rotation about X that takes (y, z) = (-1, 0) to (ny, nz)

# Barrel axis: circle through the outer barrel vertices at the lid's end face (least squares).
ring = {(round(v.co.z, 3), round(-v.co.y, 3)) for v in lid.data.vertices if abs(abs(v.co.x) - 4.95) < 0.01}
ring = np.array([p for p in ring if p[0] < 2.21 and math.hypot(p[0] - 1.71, p[1] + 1.9) > 0.4])
sol = np.linalg.lstsq(np.c_[2 * ring, np.ones(len(ring))], (ring ** 2).sum(1), rcond=None)[0]
barrel = sol[:2]


def closed_yz(axis):
    p = np.array([(v.co.z, -v.co.y) for v in lid.data.vertices]) - axis
    c, s = math.cos(-open_angle), math.sin(-open_angle)
    return np.c_[p[:, 0] * c - p[:, 1] * s, p[:, 0] * s + p[:, 1] * c] + axis


# The lid turns about the barrel centre, so the barrel stays in line with its end caps at every angle. Closed that
# way the lid plate sits slightly inside the base and overhangs in front, so the plate (not the barrel) is moved:
# rim SEAM above the base top, front edges aligned. RAMP blends the move in next to the barrel.
RAMP = 0.35
radius = math.sqrt(sol[2] + barrel @ barrel)
base_top = 1.176
base_front = g(base)[1][2]
q = closed_yz(barrel)
dy, dz = base_top + SEAM - q[:, 0].min(), base_front - q[:, 1].max()
print('HINGE barrel (y, z)', barrel.round(4), 'radius %.3f' % radius,
      'plate moved up %.2f, forward %.2f mm' % (dy * SCALE * 1000, dz * SCALE * 1000))
print('SOURCE ANGLE %.2f deg' % math.degrees(open_angle))

hinge = Vector((0, -barrel[1], barrel[0]))
close = Matrix.Translation(hinge) @ Matrix.Rotation(-open_angle, 4, 'X') @ Matrix.Translation(-hinge)
transform_all([lid_scr], close)
for o in (lid_scr,):
    for v in o.data.vertices:
        t = min(max((math.hypot(v.co.y - hinge.y, v.co.z - hinge.z) - radius - 0.02) / RAMP, 0), 1)
        t = t * t * (3 - 2 * t)
        v.co += Vector((0, -dz * t, dy * t))
    o.data.update()

# --- hinge fit ----------------------------------------------------------------------------------------
# In the source the end caps are squarish and sit off the barrel axis. Make them round; the lid's barrel is built as one
# cylinder with them (same axis, same radius) and the lid gets a concentric edge, so nothing opens up as it turns.
MM = 0.001 / SCALE
GAP = 0.12 * MM        # lid edge and barrel ends to caps
cap_in = 48.7 * MM     # inner face of the caps
cap = [(v.co.z, -v.co.y) for v in base.data.vertices if 52 * MM < abs(v.co.x) < 57.5 * MM and v.co.z > base_top + 0.3]
cz0, cz1, ctop = min(c[1] for c in cap), max(c[1] for c in cap), max(c[0] for c in cap)
R = (cz1 - cz0) / 2
ax_z, ax_y = (cz0 + cz1) / 2, ctop - R
old_y, old_z = hinge.z, -hinge.y
print('HINGE axis moved up %.2f, forward %.2f mm; radius %.2f mm' % ((ax_y - old_y) / MM, (ax_z - old_z) / MM, R / MM))

profile = sorted({(round(math.atan2(y - ax_y, z - ax_z), 3), round(math.hypot(y - ax_y, z - ax_z), 4)) for y, z in cap})


def cap_radius(a):
    """Distance from the axis to the original cap outline (straight between its points)."""
    a = min(max(a, profile[0][0]), profile[-1][0])
    for (a0, r0), (a1, r1) in zip(profile, profile[1:]):
        if a0 <= a <= a1 and a1 > a0:
            return r0 * r1 * math.sin(a1 - a0) / (r0 * math.sin(a - a0) + r1 * math.sin(a1 - a))
    return profile[-1][1]


def edit(o, member, subdivide, cuts, move):
    """Split the edges whose ends are both members, then move every member (new points included)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    es = [e for e in bm.edges if member(e.verts[0].co) and member(e.verts[1].co) and subdivide(*[v.co for v in e.verts])]
    bmesh.ops.subdivide_edges(bm, edges=es, cuts=cuts, use_grid_fill=True)
    for v in bm.verts:
        if member(v.co):
            v.co = move(v.co.copy())
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def long_yz(a, b):
    return math.hypot(a.y - b.y, a.z - b.z) > 0.5 * MM


def move_cap(c):
    y, z = c.z - ax_y, -c.y - ax_z
    k = R / cap_radius(math.atan2(y, z))
    return Vector((c.x, -(ax_z + z * k), ax_y + y * k))


edit(base, lambda c: abs(c.x) > 47.9 * MM and c.z > ax_y and -c.y < cz1 + 0.05, long_yz, 1, move_cap)

# Cradle under the barrel: closes the slit between barrel and base.
RC = R + 0.15 * MM
arc = [(-RC * math.cos(a), RC * math.sin(a)) for a in np.radians(np.linspace(-40, 8, 10))]   # (y, z) from the axis
floor = base_top - ax_y - 0.2 * MM
outline = [(floor, -R), (arc[0][0], -R), *arc, (floor, arc[-1][1])]      # front face stays hidden below the barrel
verts = [(x, -(ax_z + z), ax_y + y) for x in (-cap_in, cap_in) for y, z in outline]
k = len(outline)
me = bpy.data.meshes.new('cradle')
me.from_pydata(verts, [], [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)])
me.materials.append(mat)
cradle = bpy.data.objects.new('cradle', me)
bpy.context.scene.collection.objects.link(cradle)
base.data.calc_loop_triangles()
probe = Vector((-4.95, -3.3, base_top))         # plain plastic; under the barrel the texture has baked shadow
tri = min((t for t in base.data.loop_triangles if t.normal.z > 0.9),
          key=lambda t: (closest_point_on_tri(probe, *[base.data.vertices[i].co for i in t.vertices]) - probe).length)
w = poly_3d_calc([base.data.vertices[i].co for i in tri.vertices], probe)
uv = sum((base.data.uv_layers[0].data[l].uv * f for l, f in zip(tri.loops, w)), Vector((0, 0)))
layer = me.uv_layers.new(name=base.data.uv_layers[0].name)
for l in layer.data:
    l.uv = uv
base = join([base, cradle], 'base')

# True cylinder normals on everything that now lies on the hinge circle; the rest keeps its own.
for o in (base,):
    me = o.data
    normals = [tuple(n.vector) for n in me.corner_normals]
    for p in me.polygons:
        co = [me.vertices[i].co for i in p.vertices]
        rad = [Vector((0, c.y + ax_z, c.z - ax_y)) for c in co]
        if all(R - 0.02 * MM < r.length < R + 0.2 * MM for r in rad) and abs(p.normal.x) < 0.3:
            for li, r in zip(p.loop_indices, rad):
                normals[li] = tuple(r.normalized() * (1 if p.normal.dot(r) > 0 else -1))
    me.normals_split_custom_set(normals)

hinge = Vector((0, -ax_z, ax_y))

# --- scale to metres ----------------------------------------------------------------------------------
bpy.data.objects.remove(lid)
everything = [base, base_scr, lid_scr, *buttons.values()]
transform_all(everything, Matrix.Scale(SCALE, 4))
hinge = hinge * SCALE
# Everything below is measured with the closed console's middle at the origin; the hinge is 7.38 up and 30.87 back.
HY, HZ, HR = 7.38, -30.87, R * SCALE / 1e-3
shift = Vector((0, -HZ * 1e-3, HY * 1e-3)) - hinge
transform_all(everything, Matrix.Translation(shift))
hinge = hinge + shift

# --- screens: same place as the removed faces ---------------------------------------------------------
lo, hi = bounds(base_scr)
hi.z += LIFT
bottom = screen_quad('screen_bottom', (lo.x, lo.y, hi.z), (hi.x, lo.y, hi.z), (lo.x, hi.y, hi.z))
smat = bottom.data.materials[0]
lo, hi = bounds(lid_scr)
lo.z -= LIFT
# Closed: faces down, picture top towards the player (glTF +Z = Blender -Y), left still at -X.
top = screen_quad('screen_top', (lo.x, hi.y, lo.z), (hi.x, hi.y, lo.z), (lo.x, lo.y, lo.z), smat)
for o in (base_scr, lid_scr):
    bpy.data.objects.remove(o)
top.location.z = 6.35e-3                    # just in front of the new lid's floor

# --- new parts, all in mm and glTF axes (x right, y up, z towards the player), closed ------------------
CAP = cap_in * SCALE / 1e-3
W, FRONT, RIM_Y, FLOOR_Y, TOP_Y = 64.68, 36.06, 1.84, 6.4, 10.15
FIT = 0.12


def P(x, y, z):
    return Vector((x, -z, y)) * 1e-3


def simple(name, color, rough, metal=0, glow=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if glow:
        b.inputs['Emission Color'].default_value = (*glow, 1)
        b.inputs['Emission Strength'].default_value = 1
    return m


black = simple('black', (0.004, 0.0045, 0.005), 0.6)
gap_mat = simple('gap', (0.035, 0.055, 0.06), 0.9)
rubber = simple('jack', (0.03, 0.036, 0.04), 0.55)
print_mat = simple('print', (0.16, 0.21, 0.22), 0.7)
gold = simple('gold', (0.7, 0.45, 0.16), 0.35, 1)
led = simple('led', (0.10, 0.42, 0.01), 0.5, 0, (0.05, 0.30, 0.0))


def sheet(name, material, rows, close=False):
    """Surface through rows of (point, normal) of equal length, faces turned to match the normals."""
    n, verts = len(rows[0]), [q for row in rows for q in row]
    faces = []
    for k in range(len(rows) - 1):
        for i in range(n if close else n - 1):
            j = (i + 1) % n
            f = [k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i]
            a, b, c, d = (P(*verts[v][0]) for v in f)
            want = sum((P(*verts[v][1]) for v in f), Vector())
            faces.append(f if (c - a).cross(d - b).dot(want) > 0 else f[::-1])
    me = bpy.data.meshes.new(name)
    me.from_pydata([P(*q[0]) for q in verts], [], faces)
    return dress(name, me, material, [P(*q[1]).normalized() for q in verts])


def dress(name, me, material, normals):
    layer = me.uv_layers.new(name=base.data.uv_layers[0].name)
    for l in layer.data:
        l.uv = uv                               # plain plastic
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = True
    me.normals_split_custom_set_from_vertices(normals)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def flat(name, material, loop, y, up, holes=()):
    """Filled outline [(x, z)] at height y."""
    me = bpy.data.meshes.new(name)
    tris = tessellate_polygon([[Vector((x, z, 0)) for x, z in line] for line in (loop, *holes)])
    pts = [P(x, y, z) for line in (loop, *holes) for x, z in line]
    out_ = []
    for t in tris:
        a, b, c = (pts[i] for i in t)
        out_.append(t if ((b - a).cross(c - a).z > 0) == up else t[::-1])
    me.from_pydata(pts, [], out_)
    return dress(name, me, material, [Vector((0, 0, 1 if up else -1))] * len(pts))


def turned(o, face):
    """Turn a plate() built towards the front so that it faces 'up' or 'down'. Down: x and z stay as drawn."""
    bake(o, Matrix.Rotation(math.pi / 2 * (1 if face == 'down' else -1), 4, 'X'))
    layer = o.data.uv_layers[0]
    layer.name = base.data.uv_layers[0].name
    for l in layer.data:
        l.uv = uv
    return o


def path(inset):
    """The lid's side from the back right over the front to the back left, moved inwards: [(x, z, nx, nz)] in mm."""
    loop = g2_outline(W, 40, FRONT - 40, CORNER, inset, 14)
    side = [(x / 1e-3, z / 1e-3, nx, nz) for x, z, nx, nz in loop[:len(loop) // 2]]
    return side


def back_z(y, r=HR + FIT):
    """Where the lid ends next to the hinge at height y: concentric with the caps."""
    d = max(y - HY, 0)
    return HZ + math.sqrt(r * r - d * d)


def sweep(name, material, profile):
    """profile: [(inset, y, share of outward normal, share of upward normal)]"""
    rows = []
    for inset, y, side, up in profile:
        ring = path(inset)
        ring = [(ring[0][0], back_z(y), 1, 0), *ring, (ring[-1][0], back_z(y), -1, 0)]
        rows.append([((x, y, z), (nx * side, up, nz * side)) for x, z, nx, nz in ring])
    return sheet(name, material, rows)


def bend(d0, y0, a, b, n, s=1):
    """Quarter ellipse from the vertical wall at inset d0, y0 up to the flat top."""
    out_ = []
    for i in range(n + 1):
        t = math.pi / 2 * i / n
        nx, ny = math.cos(t) / a, math.sin(t) / b
        k = math.hypot(nx, ny)
        out_.append((d0 + a * (1 - math.cos(t)), y0 + b * math.sin(t), s * nx / k, s * ny / k))
    return out_


# Outside: rim, side, one wide curve into the top.
outer = [(0.15, RIM_Y, 0.7, -0.7), (0, RIM_Y + 0.25, 1, 0), *bend(0, 6.2, 4.6, TOP_Y - 6.2, 12)]
# Inside: rim, wall, fillet to the floor.
inner = [(0.15, RIM_Y, 0, -1), (1.75, RIM_Y, 0, -1)]
wall = [(1.75 + 0.25 * math.sin(t), RIM_Y + 0.25 * (1 - math.cos(t)), -math.sin(t), -math.cos(t)) for t in np.linspace(0, math.pi / 2, 4)]
wall += [(2.2 + 1.1 * (1 - math.cos(t)), FLOOR_Y - 1.1 + 1.1 * math.sin(t), -math.cos(t), -math.sin(t)) for t in np.linspace(0, math.pi / 2, 7)]
tray = [sweep('tray_out', mat, outer), sweep('tray_in', mat, inner + wall)]


def cover(inset, y, z_end):
    ring = path(inset)
    return [(ring[0][0], z_end), *[(x, z) for x, z, _, _ in ring], (ring[-1][0], z_end)]


# The deck's texture runs evenly along x and z: (u, v) = (x, z, 1) @ DECK_UV. Points of other parts are left out.
rows_ = [(c.x / 1e-3, -c.y / 1e-3, *base.data.uv_layers[0].data[li].uv) for p in base.data.polygons if p.normal.z > 0.99
         for li in p.loop_indices for c in [base.data.vertices[base.data.loops[li].vertex_index].co] if abs(c.z / 1e-3 - 1.63) < 0.02]
rows_ = np.array(rows_)
at, to = np.c_[rows_[:, :2], np.ones(len(rows_))], rows_[:, 2:]
far = (abs(rows_[:, 0]) > 60) & (abs(to - np.array(uv)).max(1) > 0.02)
DECK_UV = np.linalg.lstsq(at[far], to[far], rcond=None)[0]
for _ in range(12):
    err = abs(at @ DECK_UV - to).max(1)
    good = err <= max(np.median(err) * 2, 1e-3)
    DECK_UV = np.linalg.lstsq(at[good], to[good], rcond=None)[0]
print('DECK UV', DECK_UV.round(5).tolist(), 'fits', good.mean().round(2), 'error', err[good].max().round(4))
assert good.mean() > 0.5 and err[good].max() < 0.004

# Shades of the lid's plastic from dark to light, for the logo. Painted where the texture held the screens.
SHADE = (0.03, 0.74, 0.21, 0.78)                # u0, v0, u1, v1, v from the top
SHADES = (0.7, 1.1)
for img in bpy.data.images:
    if not any(k in img.name for k in ('baseColor', 'normal', 'metallicRoughness')):
        continue
    a = pixels(img)
    h, w = a.shape[:2]
    plain = a[int((1 - uv[1]) * h), int(uv[0] * w), :3].copy()
    x0, x1 = int(SHADE[0] * w), int(SHADE[2] * w)
    a[int(SHADE[1] * h):int(SHADE[3] * h), x0 - 8:x1 + 8, :3] = plain
    if 'baseColor' in img.name:
        a[int(SHADE[1] * h):int(SHADE[3] * h), x0:x1, :3] = np.clip(plain * np.linspace(*SHADES, x1 - x0)[None, :, None], 0, 1)
    if 'metallicRoughness' in img.name:
        # Baked shadow on the deck: replaced by an even one under the hinge, which the screen's block gets as well.
        vv, uu = np.mgrid[0:h, 0:w]
        m = np.linalg.inv(DECK_UV[:2].T)
        du, dv = (uu + 0.5) / w - DECK_UV[2, 0], 1 - (vv + 0.5) / h - DECK_UV[2, 1]
        X, Z = m[0, 0] * du + m[0, 1] * dv, m[1, 0] * du + m[1, 1] * dv
        area = (abs(X) > 34.8) & (abs(X) < 63.4) & (Z > -30.4) & (Z < 33.4)
        a[:, :, 0] = np.where(area, plain[0] * (1 - 0.5 * np.exp(-(np.maximum(Z + 27, 0) / 2.8) ** 2)), a[:, :, 0])
    store(img, a)


def deck_uv(o):
    """Give a part of the lower half the deck's texture, from a plain strip beside the D-pad."""
    layer = o.data.uv_layers[0].data
    for l in o.data.loops:
        z = min(max(-o.data.vertices[l.vertex_index].co.y / 1e-3, -30), 32)
        layer[l.index].uv = np.array((-61.5, z, 1)) @ DECK_UV
    return o


def shaded(o, shades):
    """One shade for every point, in the order they were made."""
    layer = o.data.uv_layers[0].data
    for l in o.data.loops:
        t = (shades[l.vertex_index] - SHADES[0]) / (SHADES[1] - SHADES[0])
        layer[l.index].uv = (SHADE[0] + (SHADE[2] - SHADE[0]) * min(max(t, 0.005), 0.995), 1 - (SHADE[1] + SHADE[3]) / 2)
    return o


# Logo: two raised frames, round on top. The site's light comes from the player's side, which makes a ridge seen from
# above look like a groove; so its normals are mirrored front to back, as if lit from the top, with a soft shadow below.
LOGO, LOGO_W, LOGO_H = [(-6.35, 6.35, pz - 5.2, pz + 5.2) for pz in (-4.95, 6.2)], 1.1, 0.4


def frame_line(x0_, x1_, z0_, z1_, r, seg=6):
    pts = []
    for qx, qz, a0 in ((x1_ - r, z0_ + r, -90), (x1_ - r, z1_ - r, 0), (x0_ + r, z1_ - r, 90), (x0_ + r, z0_ + r, 180)):
        pts += [(qx + r * math.cos(math.radians(a0 + 90 * i / seg)), qz + r * math.sin(math.radians(a0 + 90 * i / seg)),
                 math.cos(math.radians(a0 + 90 * i / seg)), math.sin(math.radians(a0 + 90 * i / seg))) for i in range(seg + 1)]
    return pts


for box in LOGO:
    line = frame_line(*box, 1.9)
    ridge = []
    for t in np.linspace(-1, 1, 9):                         # from the outer edge over the top to the inner one
        d, slope = LOGO_W * (t + 1) / 2, -4 * LOGO_H / LOGO_W * t
        ridge.append([((x - nx * d, TOP_Y - 0.01 + LOGO_H * (1 - t * t), z - nz * d), (nx * slope, 1, nz * slope)) for x, z, nx, nz in line])
    o = shaded(sheet('logo', mat, ridge, close=True), [1 - 0.12 * max(0, q[1][2]) / math.hypot(1, q[1][0], q[1][2]) for row in ridge for q in row])
    o.data.normals_split_custom_set_from_vertices([P(q[1][0], q[1][1], -q[1][2]).normalized() for row in ridge for q in row])
    tray.append(o)
    for grow, drop, dark in ((1.1, 0.6, 0.72), (-0.8, 0.5, 0.8)):      # outside, inside
        d0 = 0 if grow > 0 else -LOGO_W
        soft = [[((x + nx * (d0 + grow * t), TOP_Y + 0.03 - 0.02 * t, z + nz * (d0 + grow * t) + drop * t * (nz * grow > 0)), (0, 1, 0)) for x, z, nx, nz in line]
                for t in (0, 0.35, 0.7, 1)]
        tone = [1 - (1 - dark) * (1 - t) ** 1.5 * (0.35 + 0.65 * max(0, nz * (1 if grow > 0 else -1))) for t in (0, 0.35, 0.7, 1) for _, _, nx, nz in line]
        tray.append(shaded(sheet('logo_shadow', mat, soft, close=True), tone))
tray.append(flat('tray_top', mat, cover(outer[-1][0], outer[-1][1], HZ + 3), outer[-1][1], True))
tray.append(flat('tray_floor', mat, cover(wall[-1][0], FLOOR_Y, HZ + 3.6), FLOOR_Y, False))
# End faces next to the caps, following their curve.
heights = [RIM_Y, RIM_Y + 0.25, 3.5, FLOOR_Y - 1.1, *[w[1] for w in wall[5:]], 6.6, 7.4, *[o_[1] for o_ in outer[2:]]]
heights = sorted(set(round(h_, 4) for h_ in heights))
for s_ in (1, -1):
    rows = []
    for y in heights:
        d_out = np.interp(y, [q[1] for q in outer], [q[0] for q in outer])
        x_in = CAP - FIT if y >= FLOOR_Y else W - np.interp(y, [q[1] for q in wall], [q[0] for q in wall])
        z, dy = back_z(y), max(y - HY, 0)
        nz, ny = -(z - HZ), -dy
        rows.append([((s_ * x, y, z), (0, ny, nz)) for x in (x_in, W - d_out)])
    tray.append(sheet('tray_end', mat, rows))

# Barrel: one cylinder with the caps, ends slightly rounded.
barrel_rows = []
end = CAP - FIT
for x, r, nx in ((-end, HR - 1.5, -1), (-end, HR - 0.15, -1), (-end + 0.15, HR, 0), (end - 0.15, HR, 0), (end, HR - 0.15, 1), (end, HR - 1.5, 1)):
    ring = [2 * math.pi * i / 64 for i in range(64)]
    barrel_rows.append([((x, HY + r * math.sin(a), HZ + r * math.cos(a)),
                         (nx, math.sin(a) * (1 - abs(nx)), math.cos(a) * (1 - abs(nx)))) for a in ring])
tray.append(sheet('barrel', mat, barrel_rows, close=True))


def on_barrel(name, material, x, a_mid, half_w, half_len, lift=0.03, n=20):
    """Slot with round ends on the hinge cylinder. a_mid: direction seen from the axis, 0 = player, 90 = up."""
    rows = []
    for t in np.linspace(-1, 1, n + 1):
        t = math.sin(t * math.pi / 2)                       # denser at the ends
        over = max(0, abs(t) * half_len - (half_len - half_w))
        w_ = math.sqrt(max(half_w ** 2 - over ** 2, 1e-6))
        a = math.radians(a_mid) + t * half_len / HR
        r = HR + lift
        rows.append([((x + k * w_, HY + r * math.sin(a), HZ + r * math.cos(a)), (0, math.sin(a), math.cos(a))) for k in (-1, 1)])
    return sheet(name, material, rows)


# Microphone: on the lid's barrel, facing halfway between the two open halves.
MIC = -90 - (180 - OPEN_DEG) / 2        # closed; opening turns it to 90 - 20 = 70 degrees
tray.append(on_barrel('mic', black, -0.7, MIC, 0.55, 1.75))
curve = bpy.data.curves.new('mic_text', 'FONT')
curve.body, curve.size, curve.resolution_u = 'MIC.', 2.5, 2
text = bpy.data.objects.new('mic_text', curve)
bpy.context.scene.collection.objects.link(text)
bpy.context.view_layer.update()
me = bpy.data.meshes.new_from_object(text)
bpy.data.objects.remove(text)
bm = bmesh.new()                                # enough points up and down to follow the barrel
bm.from_mesh(me)
for y in np.arange(0.2, 2, 0.2):
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0))
bm.to_mesh(me)
bm.free()
normals = []
for v in me.vertices:
    # Read with the lid open from the player's side: up on the picture is away from the player.
    a = math.radians(MIC) + (v.co.y - 0.9) / HR
    r = HR + 0.03
    v.co = P(1.1 + v.co.x, HY + r * math.sin(a), HZ + r * math.cos(a))
    normals.append(P(0, math.sin(a), math.cos(a)).normalized())
for p in me.polygons:
    if p.normal.dot(normals[p.vertices[0]]) < 0:
        p.flip()
me.materials.clear()
for l in list(me.uv_layers):
    me.uv_layers.remove(l)
tray.append(dress('mic_text', me, print_mat, normals))

# Around the upper screen: black border, raised frame, and four small pads.
def rect(x0_, x1_, z0_, z1_, r, hole=False):
    loop = outline_mm(x0_, x1_, z0_, z1_, r)
    return [(x, z, -nx, -nz) for x, z, nx, nz in loop] if hole else loop


def outline_mm(x0_, x1_, z0_, z1_, r, seg=6):
    return rounded(x0_ * 1e-3, x1_ * 1e-3, z0_ * 1e-3, z1_ * 1e-3, r * 1e-3, seg)


def screen_box(o):
    lo_, hi_ = bounds(o)
    return lo_.x / 1e-3, hi_.x / 1e-3, -hi_.y / 1e-3, -lo_.y / 1e-3


bpy.context.view_layer.update()
sx0, sx1, sz0, sz1 = screen_box(top)
E1 = 0.7
edge = plate('screen_edge', black, [rect(sx0 - E1 - .2, sx1 + E1 + .2, sz0 - E1 - .2, sz1 + E1 + .2, .6), rect(sx0 + .02, sx1 - .02, sz0 + .02, sz1 - .02, .05, True)], 6.32e-3, 6.45e-3, 0, 0)
frame = plate('screen_frame', mat, [rect(sx0 - 3.6, sx1 + 3.6, sz0 - 3.6, sz1 + 3.6, 1.6), rect(sx0 - E1, sx1 + E1, sz0 - E1, sz1 + E1, .7, True)], 6.0e-3, 6.45e-3, 0.15e-3, 3)
tray += [turned(edge, 'down'), turned(frame, 'down')]
for px, pz in ((-46.8, 29.2), (46.8, 29.2), (-46.8, -21.5), (46.8, -21.5)):
    tray.append(turned(plate('pad', mat, [rect(px - 1.8, px + 1.8, pz - 1.8, pz + 1.8, .5)], 6.12e-3, 6.45e-3, 0.12e-3, 2), 'down'))
for px in (-53.4, -48.7, -44.0, 44.0, 48.7, 53.4):
    for pz in (-0.3, 4.4):
        disc = [(px + 0.68 * math.cos(a), pz + 0.68 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 20, endpoint=False)]
        tray.append(flat('speaker', black, disc, FLOOR_Y - 0.03, False))
lid = join(tray, 'lid')

# --- base: rounder corners like the lid's --------------------------------------------------------------
BF = 35.69
old = [(W, BF - CORNER), (W, 32.44), (64.25, 34.06), (63.06, 35.25), (61.44, BF), (W - CORNER, BF)]
new = [(x / 1e-3, z / 1e-3, nx, nz) for x, z, nx, nz in g2_outline(W, 40, BF - 40, CORNER, 0, 24)[:25]]
cx, cz = W - CORNER, BF - CORNER


def reach(line, a):
    """Distance from the corner's centre to the outline in direction a, and the outline's normal direction there."""
    for p0, p1 in zip(line, line[1:]):
        a0, a1 = math.atan2(p0[1] - cz, p0[0] - cx), math.atan2(p1[1] - cz, p1[0] - cx)
        if a0 - 1e-6 <= a <= a1 + 1e-6 and a1 > a0:
            r0, r1 = math.hypot(p0[0] - cx, p0[1] - cz), math.hypot(p1[0] - cx, p1[1] - cz)
            r = r0 * r1 * math.sin(a1 - a0) / (r0 * math.sin(a - a0) + r1 * math.sin(a1 - a))
            t = (a - a0) / (a1 - a0)
            return r, Vector((p0[2] + (p1[2] - p0[2]) * t, p0[3] + (p1[3] - p0[3]) * t)).normalized() if len(p0) > 2 else None
    return 1, None


def in_corner(c, x_min=cx, z_min=cz):
    return abs(c.x) / 1e-3 > x_min and -c.y / 1e-3 > z_min


# Points where the corners start, or the walls beyond would be pulled along.
bm = bmesh.new()
bm.from_mesh(base.data)
for co, no in ((P(cx, 0, 0), (1, 0, 0)), (P(-cx, 0, 0), (1, 0, 0)), (P(0, 0, cz), (0, 1, 0))):
    near = [f for f in bm.faces if any(in_corner(v.co, 40, 10) for v in f.verts)]
    geom = near + list({e for f in near for e in f.edges}) + list({v for f in near for v in f.verts})
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
bm.to_mesh(base.data)
bm.free()
edit(base, lambda c: in_corner(c, 61.4, 32.4), lambda a, b: math.hypot(a.x - b.x, a.y - b.y) > 1.2e-3 and abs(a.z - b.z) < 1e-5, 3, lambda c: c)


def round_off(c):
    x, z = abs(c.x) / 1e-3 - cx, -c.y / 1e-3 - cz
    a = math.atan2(z, x)
    k = reach(new, a)[0] / reach(old, a)[0]
    return Vector((math.copysign(cx + x * k, c.x) * 1e-3, -(cz + z * k) * 1e-3, c.z))


edit(base, in_corner, lambda a, b: False, 1, round_off)
me = base.data
normals = [tuple(n.vector) for n in me.corner_normals]
for p in me.polygons:
    if abs(p.normal.z) > 0.92 or not all(in_corner(me.vertices[i].co, cx - 0.01, cz - 0.01) for i in p.vertices):
        continue
    for li, vi in zip(p.loop_indices, p.vertices):
        c = me.vertices[vi].co
        a = min(max(math.atan2(-c.y / 1e-3 - cz, abs(c.x) / 1e-3 - cx), 0), math.pi / 2)
        n = reach(new, a)[1]
        down = min(max((-5.65 - c.z / 1e-3) / 5.8, 0), 1)
        h_ = math.sqrt(1 - down * down)
        normals[li] = (math.copysign(n.x * h_, c.x), -n.y * h_, -down)
me.normals_split_custom_set(normals)

# --- base: headphone jack, gaps around the buttons, lights ---------------------------------------------
bm = bmesh.new()
bm.from_mesh(base.data)
inside = [f for f in bm.faces if 40.5 < f.calc_center_median().x / 1e-3 < 53 and -6.8 < f.calc_center_median().z / 1e-3 < -1
          and 30 < -f.calc_center_median().y / 1e-3 < 35.6]
bmesh.ops.delete(bm, geom=inside, context='FACES')
bm.to_mesh(base.data)
bm.free()
KX, KY, KR, K0, KH = 49.2, -4.2, 2.85, 40.3, 2.15       # round part: centre, radius; long part: left end, half height


def keyhole(d, hole=False):
    r, h_, x0_, e = KR - d, KH - d, K0 + d, max(0.8 - d, 0.2)
    a1 = math.pi - math.asin(h_ / r)
    pts = [(KX + r * math.cos(a), KY + r * math.sin(a), math.cos(a), math.sin(a)) for a in np.linspace(-a1, a1, 33)]
    pts += [(x0_ + e - e * math.sin(t), KY + h_ - e + e * math.cos(t), -math.sin(t), math.cos(t)) for t in np.linspace(0, math.pi / 2, 5)]
    pts += [(x0_ + e - e * math.cos(t), KY - h_ + e - e * math.sin(t), -math.cos(t), -math.sin(t)) for t in np.linspace(0, math.pi / 2, 5)]
    return [(x * 1e-3, y * 1e-3, -nx if hole else nx, -ny if hole else ny) for x, y, nx, ny in pts]


def ring_mm(x, y, r, hole=False, seg=28):
    f_ = -1 if hole else 1
    return [((x + r * math.cos(a)) * 1e-3, (y + r * math.sin(a)) * 1e-3, f_ * math.cos(a), f_ * math.sin(a))
            for a in np.linspace(0, 2 * math.pi, seg, endpoint=False)]


front = -(BF + 0.06) * 1e-3
# The source's opening is a little smaller: widen it to stay hidden behind the frame.
for v in base.data.vertices:
    x, y, z = v.co.x / 1e-3, v.co.z / 1e-3, -v.co.y / 1e-3
    if abs(z - BF) > 0.02 or not (40.5 < x < 51.5 and -6 < y < -1.5):
        continue
    r = math.hypot(x - KX, y - KY)
    if x > 47:
        v.co.x, v.co.z = (KX + (x - KX) * 2.72 / r) * 1e-3, (KY + (y - KY) * 2.72 / r) * 1e-3
    else:
        v.co.z = (KY + math.copysign(KH - 0.25, y - KY)) * 1e-3
bits = [plate('jack', rubber, [keyhole(0), keyhole(0.55, True)], front, front + 2.2e-3, 0.05e-3, 2),
        plate('jack_floor', black, [keyhole(0.5)], front + 1.6e-3, front + 1.7e-3, 0, 0),
        plate('jack_ring', rubber, [ring_mm(KX, KY, KR - 0.6), ring_mm(KX, KY, KR - 1.0, True)], front + 0.7e-3, front + 1.7e-3, 0.1e-3, 2)]
for x in (42.4, 44.2):
    bits.append(plate('contact', gold, [outline_mm(x, x + 0.6, KY + 0.35, KY + 1.4, 0.1, 2)], front + 1.3e-3, front + 1.65e-3, 0, 0))


def gap(name, inner_, outer_):
    y = 1.65 + 0.04
    return sheet(name, gap_mat, [[((x, y, z), (0, 1, 0)) for x, z in line] for line in (inner_, outer_)], close=True)


def cross(d):
    """The D-pad's outline, moved outwards by d."""
    ax0, ax1, bx0, bx1 = -58.2 - d, -41.0 + d, -52.5 - d, -46.7 + d
    az0, az1, bz0, bz1 = -5.8 - d, 0.0 + d, -11.4 - d, 5.7 + d
    return [(ax0, az0), (bx0, az0), (bx0, bz0), (bx1, bz0), (bx1, az0), (ax1, az0), (ax1, az1), (bx1, az1), (bx1, bz1), (bx0, bz1), (bx0, az1), (ax0, az1)]


# The corners' lower halves are only two or three flats: a smooth skin over them.
levels = [(0, 1.65, 1, 0), (0, -8.24, 1, 0)]
levels += [(3.24 * (1 - math.cos(t)), -8.24 - 3.24 * math.sin(t), math.cos(t), -math.sin(t)) for t in np.linspace(0, math.pi / 2, 7)[1:]]
for s_ in (1, -1):
    bits.append(sheet('corner', mat, [[((s_ * (x + nx * (0.02 - d)), y, z + nz * (0.02 - d)), (s_ * nx * side, up, nz * side))
                                       for x, z, nx, nz in new[::2]] for d, y, side, up in levels]))
bits.append(gap('gap_dpad', cross(-0.5), cross(0.32)))
for name, o in buttons.items():
    if name in ('btn_dpad', 'btn_l', 'btn_r'):
        continue
    bx0, bx1, bz0, bz1 = screen_box(o)
    r = (bx1 - bx0) / 2
    circle_ = lambda q: [((bx0 + bx1) / 2 + q * math.cos(a), (bz0 + bz1) / 2 + q * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)]  # noqa: E731
    bits.append(gap('gap_' + name, circle_(r - 0.5), circle_(r + 0.22)))
bits.append(on_barrel('led_charge', black, 52.6, 78, 0.5, 2.9))
bits.append(on_barrel('led_power', led, 54.9, 78, 0.5, 2.9))

# --- base: the lower screen's block --------------------------------------------------------------------
# After photographs: one block that rises from the deck in a hollow curve, a thin rim, a matt frame a step lower,
# a black border and the screen nearly level with it. The source has a plain box with the screen sunk in.
DECK, BLOCK, FRAME, LCD = 1.63, 2.75, 2.35, 2.05
bm = bmesh.new()
bm.from_mesh(base.data)
old_box = [f for f in bm.faces if max(v.co.z for v in f.verts) > 1.7e-3
           and all(abs(v.co.x) < 35.6e-3 and -25.2e-3 < -v.co.y < 30e-3 and v.co.z < 3e-3 for v in f.verts)]
assert old_box
bmesh.ops.delete(bm, geom=old_box, context='FACES')
bm.to_mesh(base.data)
bm.free()
lx0, lx1, lz0, lz1 = screen_box(bottom)
E2 = 0.9                                        # black border
step = (lx0 - E2 - 3.0, lx1 + E2 + 3.0, lz0 - E2 - 2.8, lz1 + E2 + 2.7)
block = (step[0] - 1.25, step[1] + 1.25, -28.75, step[3] + 1.4)
corner = [q for q in frame_line(*block, 2.2, 8) if q[1] > 0]
sides = np.linspace(block[2], block[3] - 2.2, 4)[:-1]
under = np.linspace(-30.4, block[2], 6)[:-1]            # goes on below the barrel, following it, so no end shows
line = [(block[1], z, 1, 0) for z in (*under, *sides)] + corner + [(block[0], z, -1, 0) for z in (*sides[::-1], *under[::-1])]
# Matt, without the clear coat: that mirrors the room as bright lines along the curve while the lid opens.
matte = mat.copy()
matte.name = 'matte'
coat = next(n for n in matte.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Coat Weight']
for link in list(coat.links):
    matte.node_tree.links.remove(link)
coat.default_value = 0
SOFT = 0.8                                              # the curve starts this far inside the block's edge


def below_barrel(y, z):
    r = HR + 0.12
    return min(y, HY - math.sqrt(r * r - (z - HZ) ** 2)) if abs(z - HZ) < r else y


def slope_at(u):
    """One S-curve from the top (u = 0) to the deck (1), steeper near the top: height 1..0."""
    return 0.5 + 0.5 * math.cos(math.pi * u ** 0.72)


rows = []
for u in np.linspace(0, 1, 15):
    dh = (slope_at(max(u - 0.01, 0)) - slope_at(min(u + 0.01, 1))) / (min(u + 0.01, 1) - max(u - 0.01, 0))
    row = []
    for x, z, nx, nz in line:
        w_ = 2.3 + SOFT                                 # as wide as the buttons on the right leave room for
        d, side = u * w_ - SOFT, dh * (BLOCK - DECK) / w_
        zz = z + nz * d
        row.append(((x + nx * d, below_barrel(DECK + 0.015 + (BLOCK - DECK - 0.015) * slope_at(u), zz), zz), (nx * side, 1, nz * side)))
    rows.append(row)
up = lambda b_, r, hole=False: rect(b_[0], b_[1], -b_[3], -b_[2], r, hole)  # noqa: E731  for plates turned up
grown = lambda d: (lx0 - d, lx1 + d, lz0 - d, lz1 + d)  # noqa: E731
inner_line = [(x - nx * SOFT, z - nz * SOFT) for x, z, nx, nz in line if z >= block[2] - 1e-6]
tuck = [[((x, below_barrel(BLOCK, z), z), (0, 1, 0)) for x in (block[0] + SOFT, block[1] - SOFT)] for z in (*under, block[2])]
hole_line = frame_line(step[0] - 0.12, step[1] + 0.12, step[2] - 0.12, step[3] + 0.12, 1.3)
lip = [[((x - nx * d, y, z - nz * d), (-nx * side, up_, -nz * side)) for x, z, nx, nz in hole_line]
       for d, y, side, up_ in ((-0.1, BLOCK, 0, 1), (0.03, BLOCK - 0.06, 0.7, 0.7), (0.08, BLOCK - 0.18, 1, 0), (0.12, FRAME - 0.05, 1, 0))]
bits += [deck_uv(sheet('block', matte, rows)),
         deck_uv(flat('rim', matte, inner_line, BLOCK, True, [[(x + nx * 0.1, z + nz * 0.1) for x, z, nx, nz in hole_line]])),
         deck_uv(sheet('tuck', matte, tuck)),
         sheet('step', matte, lip, close=True),
         turned(plate('frame', matte, [up((step[0] - 0.35, step[1] + 0.35, step[2] - 0.35, step[3] + 0.35), 1.5), up(grown(E2), 0.6, True)], -FRAME * 1e-3, -(LCD - 0.1) * 1e-3, 0.12e-3, 2), 'up'),
         flat('border', black, [(x, z) for x, z, _, _ in frame_line(*grown(E2 + 0.1), 0.6)], LCD - 0.05, True)]
bottom.location.z += LCD * 1e-3 - bounds(bottom)[0].z
# The caps' inner faces, seen as a wedge under the barrel: baked black on the left, light on the right.
for p in base.data.polygons:
    c = p.center / 1e-3
    if abs(p.normal.x) > 0.9 and 47.5 < abs(c.x) < 50 and -c.y < -20 and c.z > 1:
        for li in p.loop_indices:
            base.data.uv_layers[0].data[li].uv = uv
base = join([base, *bits], 'base')

# D-pad: four thin grooves.
pad, marks = buttons['btn_dpad'], []
for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
    mx, mz, a_, b_ = -49.6 + dx * 5.7, -2.87 + dz * 5.7, *((1.45, 0.21) if dx else (0.21, 1.45))
    marks.append(flat('mark', mat, [(x, z) for x, z, _, _ in frame_line(mx - a_, mx + a_, mz - b_, mz + b_, 0.2, 3)], 2.76, True))
for o in marks:
    for l in o.data.uv_layers[0].data:
        l.uv = (0.1, 0.3)                       # the dark patch. Buttons stay one mesh: the site goes by its name
buttons['btn_dpad'] = join([pad, *marks], 'btn_dpad')


# --- hierarchy and userData ---------------------------------------------------------------------------
base.name = base.data.name = 'base'
mat.name = 'body'
for name, o in buttons.items():
    # Face buttons go down; shoulder buttons go in, towards the player.
    button(o, name, (0, -1, 0) if name in ('btn_l', 'btn_r') else (0, 0, -1), PRESS)

pivot = empty('lid_pivot', hinge)
# The source is posed at 115 degrees; the site opens it wider, closer to the real console's second click stop.
pivot['openAngle'] = -round(math.radians(OPEN_DEG), 5)
set_origin(lid, hinge)
set_parent(lid, pivot)
set_parent(top, pivot)

finish([base, bottom, pivot, *buttons.values()], out)
