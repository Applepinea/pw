"""iPod (1st generation). Run: node tools/pipeline/build.mjs ipod

The source LCD picture is painted on a recess in the inner panel and is hidden by a front panel that is flagged
BLEND but has alpha 1, so the front is made really transparent here.

Everything seen from the front is rebuilt after photographs of a real one, since the source's parts are coarse slabs
that do not even share a centre:
- One outline with curvature-continuous corners. Clear shell, white core and steel back are the same line, moved
  inwards, so the clear rim is equally wide all round.
- The four buttons are a glossy ring that stands 0.6 mm proud of the front. Wheel: flat. Select button: a slight dome.
- The LCD sits in a black surround.
Only the button symbols (redrawn from the source's colour map) and the sockets on top are the source's own.
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403
import numpy as np  # noqa: E402
from mathutils.geometry import tessellate_polygon  # noqa: E402

SCALE = 0.705e-3        # source units -> metres, gives 61 x 102 x 20 mm
PRESS = 0.0007
TILT = math.radians(2.6)  # a ring button gives way at its outer edge, so its highlight moves
MM = 1e-3
HALF_W, Z0, Z1 = 30.45, -48.65, 53.31   # outer outline
CORNER = 7.8                            # length of a corner along the side; its tightest radius is about 4.7
RIM = 1.7                               # clear rim around the white core
FRONT, CORE, LEDGE, BACK, REAR = -9.31, -8.05, -7.5, -3.5, 11.1  # depth of the clear front, the core's front, the ledge around it, the joint, the steel back
WHEEL_Z = -15.98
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


def squircle(inset, seg=22):
    """The iPod's outline, moved inwards by `inset` mm. The corners' curvature rises from 0 and falls back to 0 (G2),
    unlike an arc's, which jumps. Same format as outline()."""
    n = 400
    ramp = lambda t: (lambda v: v * v * (3 - 2 * v))(min(1, max(0, t / 0.42)))  # noqa: E731
    bend = np.array([ramp(t) * ramp(1 - t) for t in (np.arange(n) + 0.5) / n])
    angle = np.concatenate([[0], np.cumsum(bend)])
    angle *= math.pi / 2 / angle[-1]
    mid = (angle[1:] + angle[:-1]) / 2
    # Travelling up the right side (0, 1), turning left.
    x, z = (np.concatenate([[0], np.cumsum(f(mid))]) for f in (lambda a: -np.sin(a), np.cos))
    k = CORNER / z[-1]
    at = np.interp(np.linspace(0, angle[-1], seg + 1), angle, np.arange(n + 1))  # evenly by direction
    corner = [tuple(np.interp(i, np.arange(n + 1), v) for v in (x * k, z * k, angle)) for i in at]
    corner = [(0, 0, 0)] + corner[1:-1] + [(-CORNER, CORNER, math.pi / 2)]
    cz, hz, pts = (Z0 + Z1) / 2, (Z1 - Z0) / 2, []
    for q in range(4):
        w, h = (HALF_W, hz) if q % 2 == 0 else (hz, HALF_W)
        c, s_ = round(math.cos(q * math.pi / 2)), round(math.sin(q * math.pi / 2))
        for px, pz, a in corner:
            nx, nz = math.cos(a), math.sin(a)
            u, v = w + px - nx * inset, h - CORNER + pz - nz * inset
            pts.append(((u * c - v * s_) * MM, (u * s_ + v * c + cz) * MM, nx * c - nz * s_, nx * s_ + nz * c))
    return pts


def ring_button(name, mat, c, mid, r0, r1, base, height, gap, bevel, uv, segs=(14, 24)):
    """A quarter of the button ring: across it an ellipse from r0 to r1 that rises `height` above `base`, rounded
    down towards the cuts on either side. mm, `mid` = direction in degrees."""
    nr, na = segs
    us = [-math.cos(math.pi * i / nr) for i in range(nr + 1)]
    ds = [bevel * (1 - math.cos(math.pi / 2 * i / 5)) for i in range(6)]  # distance from the cut
    def point(u, d, side):
        """d = distance from the cut line, None: share `side` of the way between the bevels."""
        r = (r0 + r1) / 2 + u * (r1 - r0) / 2
        edge = lambda e, s: math.radians(mid) + s * (math.pi / 4 - math.asin((gap + e) / r))  # noqa: E731
        a = edge(d, side) if d is not None else edge(bevel, -1) + (edge(bevel, 1) - edge(bevel, -1)) * side
        crown = height * math.sqrt(max(0, 1 - u * u))
        if d is not None:
            crown *= math.sqrt(max(0, 1 - (1 - d / bevel) ** 2)) * 0.45 + 0.55
        return Vector((c.x + r * MM * math.cos(a), (base - crown) * MM, c.z + r * MM * math.sin(a)))
    cols = [(d, -1) for d in ds] + [(None, i / na) for i in range(1, na)] + [(d, 1) for d in reversed(ds)]
    grid = [[point(u, *col) for col in cols] for u in us]
    rows, w = len(us), len(cols)
    normals = []
    for j in range(rows):
        for i in range(w):
            jj = min(max(j, 1), rows - 2)
            ii = min(max(i, 1), w - 2)
            n = (grid[jj + 1][ii] - grid[jj - 1][ii]).cross(grid[jj][ii + 1] - grid[jj][ii - 1]).normalized()
            n = n if n.y < 0 else -n
            if j in (0, rows - 1):  # the ellipse ends upright
                out_ = Vector((grid[j][i].x - c.x, 0, grid[j][i].z - c.z)).normalized()
                n = out_ if j else -out_
            normals.append(n)
    verts = [p for row in grid for p in row]
    faces = [(j * w + i, (j + 1) * w + i, (j + 1) * w + i + 1, j * w + i + 1) for j in range(rows - 1) for i in range(w - 1)]
    # Walls down into the gap.
    rim = [j * w for j in range(rows)], [(rows - 1) * w + i for i in range(w)], [j * w + w - 1 for j in range(rows - 1, -1, -1)], [i for i in range(w - 1, -1, -1)]
    for line in rim:
        first = len(verts)
        a, b = verts[line[0]], verts[line[-1]]
        for v in line:
            p = verts[v]
            for y in (p.y, (base + 1.6) * MM):
                verts.append(Vector((p.x, y, p.z)))
        for k in range(len(line) - 1):
            q = [first + 2 * k, first + 2 * k + 1, first + 2 * k + 3, first + 2 * k + 2]
            n = (verts[q[1]] - verts[q[0]]).cross(verts[q[3]] - verts[q[0]])
            faces.append(q)
        for k in range(len(line)):
            d = verts[line[min(k + 1, len(line) - 1)]] - verts[line[max(k - 1, 0)]]
            n = Vector((d.z, 0, -d.x)).normalized()
            mid_p = Vector((c.x + (r0 + r1) / 2 * MM * math.cos(math.radians(mid)), 0, c.z + (r0 + r1) / 2 * MM * math.sin(math.radians(mid))))
            normals += [n, n]
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    layer = me.uv_layers.new(name='UVMap')
    for l in me.loops:
        v = verts[l.vertex_index]
        layer.data[l.index].uv = uv(v.x, v.z)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    me.validate()
    # Every face and normal outwards: seen from the middle of the button, below its surface.
    heart = Vector((c.x + (r0 + r1) / 2 * MM * math.cos(math.radians(mid)), base * MM, c.z + (r0 + r1) / 2 * MM * math.sin(math.radians(mid))))
    count = rows * w
    for p in me.polygons:
        n0 = Vector(normals[p.vertices[0]])
        if p.vertices[0] >= count:  # wall: away from the button's middle line
            m = p.center
            r = math.hypot(m.x - c.x, m.z - c.z)
            radial = Vector((m.x - c.x, 0, m.z - c.z)).normalized()
            out_ = radial * (1 if r > (r0 + r1) / 2 * MM else -1)
            side = Vector((-radial.z, 0, radial.x))
            if abs(p.normal.dot(side)) > 0.7:
                out_ = side * (1 if (m - heart).dot(side) > 0 else -1)
            for v in p.vertices:
                if Vector(normals[v]).dot(out_) < 0:
                    normals[v] = -Vector(normals[v])
            n0 = out_
        if p.normal.dot(n0) < 0:
            p.flip()
    me.update()
    me.normals_split_custom_set_from_vertices([tuple(n) for n in normals])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def symbols(image, fit, size=1024, span=53.0):
    """The buttons' symbols as a sharp picture of their own: light grey-white with grey signs. Covers `span` mm around
    the wheel's centre. Returns the image and the mapping (x, z) -> (u, v)."""
    w, h = image.size
    px = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)[:, :, :3].mean(axis=2)
    g = (np.arange(size) + 0.5) / size - 0.5
    x, z = np.meshgrid(g * span * MM, g * span * MM + WHEEL_Z * MM)
    uv = np.stack([x - 0.05 * MM, z, np.ones_like(x)], axis=-1) @ fit
    u, v = uv[..., 0] % 1 * w - 0.5, uv[..., 1] % 1 * h - 0.5
    i, j = np.clip(u.astype(int), 0, w - 2), np.clip(v.astype(int), 0, h - 2)
    fu, fv = u - i, v - j
    val = (px[j, i] * (1 - fu) + px[j, i + 1] * fu) * (1 - fv) + (px[j + 1, i] * (1 - fu) + px[j + 1, i + 1] * fu) * fv
    r = np.hypot(x, z - WHEEL_Z * MM) / MM
    band = (r > 21.6) & (r < 25.2)
    light, dark = np.percentile(val[band], 60), np.percentile(val[band], 0.3)
    print('SYMBOLS light', light, 'dark', dark)
    t = np.clip((light - val) / (light - dark) * 1.0, 0, 1) * band
    t = np.clip((t - 0.35) / 0.3, 0, 1)
    t = t * t * (3 - 2 * t)
    out = np.ones((size, size, 4), dtype=np.float32)
    for k, (a, b) in enumerate(zip((0.972, 0.975, 0.98), (0.42, 0.43, 0.45))):
        out[..., k] = a + (b - a) * t
    img = bpy.data.images.new('symbols', size, size)
    img.pixels.foreach_set(out.ravel())
    img.pack()
    return img, lambda x_, z_: (x_ / MM / span + 0.5, (z_ / MM - WHEEL_Z) / span + 0.5)


def circle(c, r, seg):
    """Hole: normals point to the centre."""
    angles = [2 * math.pi * i / seg for i in range(seg)]
    return [(c.x + r * math.cos(a), c.z + r * math.sin(a), -math.cos(a), -math.sin(a)) for a in angles]


def plate(name, mat, loops, front, back, edge, seg):
    """Slab without a rear face. loops[0] is the outline, the others are holes. The front edges are rounded with
    radius `edge` (0 = sharp; a pair = width and depth of an elliptic, "2.5D" edge). A loop may carry its own back depth and edge: (points, back, edge)."""
    verts, normals, faces, rims = [], [], [], []
    for loop in loops:
        pts, b, e = loop if isinstance(loop, tuple) else (loop, back, edge)
        n = len(pts)
        wide, e = e if isinstance(e, tuple) else (e, e)
        steps = (min(seg, 2) if e < 0.2 * MM else seg) if e else 0  # tiny edges need no more
        rows = [(0, b, 1, 0), (0, front + e, 1, 0)]     # inset, depth, share of side normal, of front normal
        for i in range(1, steps + 1):
            a = math.pi / 2 * i / steps
            side, face = math.cos(a) * e, math.sin(a) * wide  # an ellipse's normal
            rows.append((wide * (1 - math.cos(a)), front + e * (1 - math.sin(a)), side / math.hypot(side, face), face / math.hypot(side, face)))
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

    def simple(name, color, rough, metal=0):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        for k, v in (('Base Color', (*color, 1)), ('Roughness', rough), ('Metallic', metal)):
            bsdf_of(m).inputs[k].default_value = v
        return m

    # --- wheel and buttons (see the note at the top) ---
    plastic = simple('plastic', (0.94, 0.945, 0.955), 0.36)
    core_mat = simple('core', (0.90, 0.905, 0.915), 0.6)
    rim_mat = simple('rim', (0.72, 0.73, 0.745), 0.7)
    gap_mat = simple('gap', (0.12, 0.12, 0.125), 0.9)
    surround = simple('surround', (0.003, 0.003, 0.0035), 0.95)
    lip_mat = simple('lip', (0.5, 0.51, 0.52), 0.28, 1)
    steel = simple('steel', (0.78, 0.78, 0.79), 0.12, 1)

    wheel = parts.pop('clickwheel_low')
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

    c = Vector((0, 0, WHEEL_Z * MM))
    mm = lambda pts: [(r * MM, y * MM) for r, y in pts]
    image = next(n.image for n in body_mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name == 'sRGB'
                 and 'baseColor' in n.image.name)
    label = simple('label', (1, 1, 1), 0.36)
    tex = label.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image, uv = symbols(image, fit)
    label.node_tree.links.new(tex.outputs['Color'], bsdf_of(label).inputs['Base Color'])

    def arc(r, y, e, a0, a1, n=5):
        """Rounded edge around (r, y); degrees, 0 = outwards, 90 = to the front."""
        return [(r + e * math.cos(math.radians(a)), y - e * math.sin(math.radians(a))) for a in np.linspace(a0, a1, n)]
    # Dome of the select button: 0.3 mm high.
    dome = [(r, -9.62 + 0.3 * (r / 7.2) ** 2) for r in (0, 1.5, 3, 4.5, 5.8, 6.9)]
    pieces = {
        'btn_select': lathe('btn_select', plastic, c, mm(dome + arc(7.12, -8.97, 0.38, 80, 0) + [(7.5, -7.4)]), 64),
        'wheel': lathe('wheel', plastic, c, mm([(7.72, -7.4)] + arc(8.0, -8.92, 0.28, 180, 90) + []
                                               + arc(20.4, -8.93, 0.28, 90, 0) + [(20.68, -7.4)]), 112),
    }
    for name, mid in (('btn_next', 0), ('btn_menu', 90), ('btn_prev', 180), ('btn_play', 270)):
        pieces[name] = ring_button(name, label, c, mid, 20.8, 25.95, -9.15, 0.8, 0.07, 0.3, uv)
    for name, o in pieces.items():
        if name == 'wheel':
            set_origin(o, Vector((0, -9.2 * MM, c.z)))
            continue
        button(o, name, INTO, PRESS)
        if name != 'btn_select':
            a = math.radians({'btn_next': 0, 'btn_menu': 90, 'btn_prev': 180, 'btn_play': 270}[name])
            o['pressTilt'] = [-math.sin(a) * TILT, math.cos(a) * TILT, 0.0]  # rotation vector, glTF axes
    wc = empty('wheel_center', (0, -9.2 * MM, c.z))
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
    x0, x1 = (x0 - x1) / 2, (x1 - x0) / 2       # the source's is a little off centre
    print('LCD', x0, x1, z0, z1, 'floor', floor)
    y = floor - 0.0001
    screen = screen_quad('screen', (x0, y, z0), (x1, y, z0), (x0, y, z1))
    mat = screen.data.materials[0]
    bsdf_of(mat).inputs['Base Color'].default_value = (0.45, 0.47, 0.45, 1)  # unlit LCD until the site draws on it

    # --- clear shell, white core, steel back ---
    for name in ('transparent_panel_low', 'separation_panel_low', 'inner_plastic_panel_low', 'metal_back_low'):
        bpy.data.objects.remove(parts.pop(name))
    glass = plate('front_glass', glass_mat, [squircle(0), (circle(c, 26.05 * MM, 128), BACK * MM, 0.08 * MM)], FRONT * MM, BACK * MM, (2.6 * MM, 1.3 * MM), 10)
    hole = lambda d, r: [(x, z, -nx, -nz) for x, z, nx, nz in outline(x0 - d, x1 + d, z0 - d, z1 + d, r, 8)]  # noqa: E731
    # What the clear rim shows, from the inside out: a ledge of the white core, then the edge of the steel back. On a
    # real one the steel lies 4 mm deeper and the acrylic's curve bends the view onto it; here it sits right behind.
    holes = lambda: [(loop, BACK * MM, 0) for loop in (circle(c, 26.3 * MM, 64), hole(1.2 * MM, 1.3 * MM))]  # noqa: E731
    back = plate('plate', rim_mat, [squircle(0.85), *holes()], LEDGE * MM, BACK * MM, 0.3 * MM, 3)
    lip = plate('lip', lip_mat, [squircle(0.08), *holes()], (LEDGE + 0.1) * MM, (LEDGE + 1) * MM, 0.75 * MM, 5)
    b = 0.7 * MM  # black surround of the LCD
    panel = plate('panel', core_mat, [squircle(RIM), circle(c, 26.1 * MM, 96), (hole(b, 1.3 * MM), floor, 0.15 * MM)],
                  CORE * MM, (BACK + 0.01) * MM, 0.35 * MM, 3)
    around = plate('surround', surround, [[(x, z, -nx, -nz) for x, z, nx, nz in hole(b * 1.05, 1.3 * MM)], hole(0, 0.5 * MM)],
                   floor - 0.35 * MM, floor, 0, 0)
    gap = lathe('gap', gap_mat, c, mm([(0, -7.6), (26.2, -7.6)]), 64)
    # Steel: turned round at the back.
    r = 4.2
    rows = [(0.35, BACK + 0.05)] + [(0.35 + r * (1 - math.cos(a)), REAR - r + r * math.sin(a)) for a in np.linspace(0, math.pi / 2, 8)]
    loops = [squircle(d) for d, _ in rows]
    n = len(loops[0])
    verts = [(x, y * MM, z) for loop, (_, y) in zip(loops, rows) for x, z, _, _ in loop]
    faces = [(k * n + i, (k + 1) * n + i, (k + 1) * n + (i + 1) % n, k * n + (i + 1) % n) for k in range(len(rows) - 1) for i in range(n)]
    faces.append(tuple(range((len(rows) - 1) * n, len(rows) * n)))
    me = bpy.data.meshes.new('steel')
    me.from_pydata(verts, [], faces)
    me.uv_layers.new(name='UVMap')
    me.materials.append(steel)
    for p in me.polygons:
        p.use_smooth = True
        if p.normal.dot(p.center - Vector((0, 0, 2.3 * MM))) < 0:
            p.flip()
    metal = bpy.data.objects.new('steel', me)
    bpy.context.scene.collection.objects.link(metal)
    parts.update(panel=panel, plate=back, surround=around, gap=gap, steel=metal, lip=lip)
    for name in ('firewire_metal_low', 'firewire_plug_low', 'hold_switch_low', 'top_io_low'):  # clear of the rim
        parts[name].data.transform(Matrix.Translation(Vector((0.3, 0.4, -0.25)) * MM))
    body = join(parts.values(), 'body')
    finish([body, glass, screen, wc, *pieces.values()], out)


main()
