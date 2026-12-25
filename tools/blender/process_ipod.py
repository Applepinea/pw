"""iPod (1st generation). Run: node tools/pipeline/build.mjs ipod

The click wheel is one connected mesh: select button r < 7.6 mm, touch ring to 20.8 mm, then a ring of four
buttons separated at the diagonals. The source LCD picture is painted on a recess in the inner panel and is
hidden by a front panel that is flagged BLEND but has alpha 1, so the front is made really transparent here.
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403

SCALE = 0.705e-3        # source units -> metres, gives 61 x 102 x 20 mm
PRESS = 0.0005
SKIRT = 0.0015          # depth of the added side walls, must exceed PRESS
R_SELECT = 0.0077       # between the vertex rings at 7.6 and 20.6 mm
R_WHEEL = 0.0207        # between the vertex rings at 20.6 and 20.8 mm; see split below
INTO = Vector((0, 1, 0))  # into the device, Blender axes


def bsdf_of(mat):
    return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def unlink(mat, name):
    for link in list(bsdf_of(mat).inputs[name].links):
        mat.node_tree.links.remove(link)


def add_skirt(obj, depth=SKIRT):
    """Add side walls going into the device along every open front edge, so a pressed button shows a wall
    instead of a gap. New vertices are separate, and copy the UV of the edge they start from."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.active
    # Glued copy to find real open edges: UV seams also look open in the split mesh.
    count = {}
    key = lambda v: tuple(round(c * 1e6) for c in v.co)
    for f in bm.faces:
        for l in f.loops:
            k = frozenset((key(l.vert), key(l.link_loop_next.vert)))
            count[k] = count.get(k, 0) + 1
    front = min(v.co.y for v in bm.verts)
    quads = []
    for f in bm.faces:
        if f.normal.y > -0.5:
            continue
        for l in f.loops:
            a, b = l.vert, l.link_loop_next.vert
            if count[frozenset((key(a), key(b)))] == 1:
                quads.append((a.co.copy(), b.co.copy(), l[uv].uv.copy(), l.link_loop_next[uv].uv.copy(), f.material_index))
    first = len(bm.faces)
    for a, b, ua, ub, mi in quads:
        vs = [bm.verts.new(p) for p in (b, a, a + INTO * depth, b + INTO * depth)]
        f = bm.faces.new(vs)
        f.material_index = mi
        f.smooth = False
        for l, t in zip(f.loops, (ub, ua, ua, ub)):
            l[uv].uv = t
    bm.to_mesh(me)
    bm.free()
    print(f'SKIRT {obj.name}: {len(quads)} walls (faces {first}+), front {front:.4f}')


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
    for name in ('Base Color', 'Alpha'):
        unlink(glass_mat, name)
    bsdf_of(glass_mat).inputs['Base Color'].default_value = (0.97, 0.985, 1, 1)
    bsdf_of(glass_mat).inputs['Alpha'].default_value = 0.12
    glass_mat.surface_render_method = 'BLENDED'

    # --- wheel ---
    wheel = parts.pop('clickwheel_low')
    c = center(wheel)

    def zone(p, n):
        d = p - c
        r = math.hypot(d.x, d.z)
        # Face centres: select ~5 mm, touch ring 11.9 and 16.3 mm, buttons 22.4 mm and more.
        if r < R_SELECT:
            return 'btn_select'
        if r < R_WHEEL:
            return 'wheel'
        if abs(d.z) > abs(d.x):
            return 'btn_menu' if d.z > 0 else 'btn_play'
        return 'btn_next' if d.x > 0 else 'btn_prev'

    pieces = split_by(wheel, zone)
    print('PIECES', {k: tri_count(o) for k, o in pieces.items()})
    for name, o in pieces.items():
        o.name = o.data.name = name
        add_skirt(o)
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

    glass = parts.pop('transparent_panel_low')
    glass.name = glass.data.name = 'front_glass'
    body = join(parts.values(), 'body')
    finish([body, glass, screen, wc, *pieces.values()], out)


main()
