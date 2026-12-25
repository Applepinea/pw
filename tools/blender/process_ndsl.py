"""NDS Lite: split base / lid / buttons, close the lid, add both screens.
Numbers below are in source units, glTF axes (x right, y up, z towards the player)."""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils.geometry import closest_point_on_tri  # noqa: E402
from mathutils.interpolate import poly_3d_calc  # noqa: E402

# The model is a little thick for its width (closed 133 x 25.0 mm at true width, real 133 x 21.5).
# 0.98 splits the difference; squashing Y alone would make the hinge barrel oval.
SCALE = 0.98 * 0.133 / 13.4
SEAM = 0.02            # gap between closed lid rim and base, source units (0.2 mm)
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


for img in bpy.data.images:
    if 'baseColor' in img.name:
        fix_texture(img, (0, 1, 2))
        # Grey smudge on the back of the hinge barrel, hidden in the source pose, visible when closed.
        a = pixels(img)
        h, w = a.shape[:2]
        x0, x1 = int(0.750 * w), int(0.797 * w)
        a[int(0.635 * h):int(0.650 * h), x0:x1, :3] = a[int(0.632 * h), x0:x1, :3]
        store(img, a)
    elif 'metallicRoughness' in img.name:
        fix_texture(img, (1, 2))               # roughness, metalness; occlusion (R) is fine there
        # Occlusion was baked with the lid open, so the back of the hinge barrel is black when closed.
        a = pixels(img)
        h, w = a.shape[:2]
        barrel_uv = a[int(0.592 * h):int(0.708 * h), int(0.592 * w):int(0.955 * w), 0]
        np.maximum(barrel_uv, 0.85, out=barrel_uv)
        store(img, a)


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
        holes.append(p)                        # speaker holes in the lid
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
lid = join([lid, *holes], 'lid')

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
transform_all([lid, lid_scr], close)
for o in (lid, lid_scr):
    for v in o.data.vertices:
        t = min(max((math.hypot(v.co.y - hinge.y, v.co.z - hinge.z) - radius - 0.02) / RAMP, 0), 1)
        t = t * t * (3 - 2 * t)
        v.co += Vector((0, -dz * t, dy * t))
    o.data.update()

# --- hinge fit ----------------------------------------------------------------------------------------
# In the source the end caps are squarish and sit off the barrel axis, and the lid stops 1 mm short of them. Make barrel
# and caps one cylinder (same axis, same radius) and give the lid a concentric edge, so nothing opens up as it turns.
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


def is_barrel(c):
    return abs(c.x) < 48.3 * MM and math.hypot(c.z - old_y, -c.y - old_z) < 1.1 * radius


def move_barrel(c):
    y, z = c.z - old_y, -c.y - old_z
    r = math.hypot(y, z)
    k = R / r if r > 0.8 * radius else R / radius
    x = math.copysign(cap_in - GAP, c.x) if abs(c.x) > 47.9 * MM else c.x
    return Vector((x, -(ax_z + z * k), ax_y + y * k))


def is_edge(c):
    return abs(c.x) > 47.9 * MM and -c.y - old_z < 6.2 * MM and not is_barrel(c)


# Where the lid plate leaves the barrel, seen from the axis (lower, upper side).
NECK = math.radians(-24.4), math.radians(30.1)


def move_edge(c):
    if abs(c.x) < 48.5 * MM:                   # inner corner: ends exactly on the neck, or the surface creases there
        t = min(max((c.z - edge_y[0]) / (edge_y[1] - edge_y[0]), 0), 1)
        a = NECK[0] + (NECK[1] - NECK[0]) * t
        return Vector((math.copysign(cap_in - GAP, c.x), -(ax_z + R * math.cos(a)), ax_y + R * math.sin(a)))
    y = max(c.z - ax_y, 0)
    return Vector((c.x, -(ax_z + math.sqrt((R + GAP) ** 2 - y * y)), c.z))


edit(base, lambda c: abs(c.x) > 47.9 * MM and c.z > ax_y and -c.y < cz1 + 0.05, long_yz, 1, move_cap)
corner = [v.co.z for v in lid.data.vertices if is_edge(v.co) and abs(v.co.x) < 48.5 * MM]
edge_y = min(corner), max(corner)
# Lid edge first: is_edge depends on where the barrel points still are.
edit(lid, is_edge, lambda a, b: abs(a.z - b.z) > 1.5 * MM, 3, move_edge)
edit(lid, is_barrel, long_yz, 1, move_barrel)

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
for o in (base, lid):
    me = o.data
    normals = [tuple(n.vector) for n in me.corner_normals]
    for p in me.polygons:
        co = [me.vertices[i].co for i in p.vertices]
        rad = [Vector((0, c.y + ax_z, c.z - ax_y)) for c in co]
        if all(R - 0.02 * MM < r.length < R + 0.2 * MM for r in rad) and abs(p.normal.x) < 0.3:
            for li, r in zip(p.loop_indices, rad):
                normals[li] = tuple(r.normalized() * (1 if p.normal.dot(r) > 0 else -1))
        elif o is lid and abs(p.normal.z) > 0.9 and all(
                abs(c.x) < 60.5 * MM and -c.y - old_z < 11 * MM for c in co):
            # The strip next to the barrel slopes a little; shade it like the flat plate so it does not show as a band.
            for li in p.loop_indices:
                normals[li] = (0, 0, math.copysign(1, p.normal.z))
    me.normals_split_custom_set(normals)

hinge = Vector((0, -ax_z, ax_y))

# --- scale to metres ----------------------------------------------------------------------------------
everything = [base, lid, base_scr, lid_scr, *buttons.values()]
transform_all(everything, Matrix.Scale(SCALE, 4))
hinge = hinge * SCALE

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
