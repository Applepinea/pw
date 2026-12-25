"""McLaren F1 wheel (dhimasdc9, CC BY 4.0) -> f1.glb. Run: node tools/pipeline/build.mjs f1

Source: 332k tris, 4.15 units wide, already upright and front-facing (Blender -Y).
"""
import os
import subprocess
import sys
from array import array
from itertools import chain

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403

WIDTH = 0.280
FRONT, BACK = (0, 1, 0), (0, -1, 0)     # push away from the driver / pull towards the driver

src, out = script_args()
load(src)
D = bpy.data
O = {o.name: o for o in D.objects}


def take(prefix):
    return next(o for n, o in O.items() if n.startswith(prefix))


# --- materials ---------------------------------------------------------------------------------
def bsdf_of(mat):
    return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def base_color(mat):
    return tuple(bsdf_of(mat).inputs['Base Color'].default_value)


def tune_maps(mat, tiling, normal_strength):
    """Tile only the normal and metallic-roughness maps; the base colour atlas keeps its own UVs."""
    nt = mat.node_tree
    uv = nt.nodes.new('ShaderNodeUVMap')
    uv.uv_map = 'UVMap'
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (tiling, tiling, 1)
    nt.links.new(uv.outputs['UV'], mapping.inputs['Vector'])
    base = bsdf_of(mat).inputs['Base Color']
    base_img = base.links[0].from_node if base.is_linked else None
    for n in nt.nodes:
        if n.type == 'TEX_IMAGE' and n != base_img:
            nt.links.new(mapping.outputs['Vector'], n.inputs['Vector'])
        if n.type == 'NORMAL_MAP':
            n.inputs['Strength'].default_value = normal_strength


def use_vertex_color(mat):
    nt = mat.node_tree
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Color'
    nt.links.new(vc.outputs['Color'], bsdf_of(mat).inputs['Base Color'])


def paint(obj, color):
    """Write the old base colour into a vertex colour, so parts of different colours share a material."""
    paint_mesh(obj.data, color)


def paint_mesh(mesh, color):
    layer = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    for d in layer.data:
        d.color = color


def recolor(obj, shared):
    paint(obj, base_color(obj.data.materials[0]))
    obj.data.materials.clear()
    obj.data.materials.append(shared)


def ensure_uv(obj):
    uv = obj.data.uv_layers
    if not uv:
        layer = uv.new(name='UVMap')
        for loop, d in zip(obj.data.loops, layer.data):
            c = obj.data.vertices[loop.vertex_index].co
            d.uv = (c.x * 0.5, c.z * 0.5)
    uv[0].name = 'UVMap'


for ob in O.values():
    ensure_uv(ob)

# The weave repeats far too coarsely (18 mm per cell): the source lost the tiling its artist used.
CARBON_TILING, CARBON_NORMAL = 8, 0.2
tune_maps(D.materials['maincase'], CARBON_TILING, CARBON_NORMAL)
tune_maps(D.materials['gray'], CARBON_TILING, CARBON_NORMAL)
tune_maps(D.materials['handle'], 3, 0.5)
tune_maps(D.materials['buttons'], 3, 0.15)
tune_maps(D.materials['rotary_sticker'], 3, 0.1)

alcantara = D.materials['handle']
satin = D.materials['screen_frame'].copy()
satin.name = 'satin'
tune_maps(satin, 3, 0.15)
led_mat = D.materials['led_indicator_top']


# --- mesh reduction ----------------------------------------------------------------------------
# Blender's Decimate ignores normals: it drops the support loops next to bevels and leaves holes or creases.
# meshoptimizer (an npm dependency of this repo) scores normal and UV error too, and only ever picks from the
# original vertices, so shading and UVs stay exact.
SIMPLIFY_JS = """
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const [path, nv, target] = [process.argv[1], +process.argv[2], +process.argv[3]];
const buf = readFileSync(path);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const pos = new Float32Array(ab, 0, nv * 3);
const attr = new Float32Array(ab, nv * 12, nv * 5);
const idx = new Uint32Array(ab, nv * 32);
const [out] = S.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.5, 0.5, 0.5, 0.3, 0.3], null, target * 3, 1, []);
writeFileSync(path, new Uint8Array(out.buffer, out.byteOffset, out.byteLength));
"""


def reduce(obj, target):
    """Bring obj down to about target triangles."""
    me = obj.data
    me.calc_loop_triangles()
    before = len(me.loop_triangles)
    if before <= target:
        return obj
    uv = me.uv_layers[0].data
    col = me.color_attributes.get('Color')
    verts, normals, uvs, index, lookup = [], [], [], [], {}
    for t in me.loop_triangles:
        for li in t.loops:
            co, n, w = me.vertices[me.loops[li].vertex_index].co, me.corner_normals[li].vector, uv[li].uv
            key = (*co, *(round(c, 3) for c in n), *(round(c, 5) for c in w))
            if key not in lookup:
                lookup[key] = len(verts)
                verts.append(tuple(co))
                normals.append(tuple(n))
                uvs.append(tuple(w))
            index.append(lookup[key])
    path = os.path.abspath(f'{out}.simplify.bin')
    with open(path, 'wb') as fh:
        array('f', chain.from_iterable(verts)).tofile(fh)
        array('f', chain.from_iterable((*n, *w) for n, w in zip(normals, uvs))).tofile(fh)
        array('I', index).tofile(fh)
    subprocess.run(['node', '--input-type=module', '-e', SIMPLIFY_JS, path, str(len(verts)), str(target)], check=True)
    with open(path, 'rb') as fh:
        kept = array('I', fh.read())
    os.remove(path)

    used = {v: i for i, v in enumerate(dict.fromkeys(kept))}
    new = D.meshes.new(me.name)
    new.from_pydata([verts[v] for v in used], [], [[used[v] for v in kept[i:i + 3]] for i in range(0, len(kept), 3)])
    layer = new.uv_layers.new(name='UVMap').data
    for loop, d, v in zip(new.loops, layer, kept):
        d.uv = uvs[v]
    if col:
        paint_mesh(new, tuple(col.data[0].color))
    for p in new.polygons:
        p.use_smooth = True
    new.normals_split_custom_set([normals[v] for v in kept])
    for m in me.materials:
        new.materials.append(m)
    obj.data = new
    D.meshes.remove(me)
    print('REDUCE', obj.name, before, '->', tri_count(obj))
    return obj


def cut_disc(obj, cx, cz, radius, front_of):
    """Split off the faces whose vertices all lie within `radius` of (cx, cz) and in front of y = front_of."""
    r2 = radius * radius
    inside, rest = [], []
    vs = obj.data.vertices
    for p in obj.data.polygons:
        ok = all((vs[i].co.x - cx) ** 2 + (vs[i].co.z - cz) ** 2 < r2 and vs[i].co.y < front_of for i in p.vertices)
        (inside if ok else rest).append(p.index)
    return split_faces(obj, [inside, rest])


statics = []

# Rear quick-release: never visible from the front.
for name in ('Circle.004_connector_0', 'Circle.004_connector2_0'):
    D.objects.remove(O.pop(name))

# --- case and its two built-in thumb buttons ------------------------------------------------------
case = take('Plane_maincase')
caps = {}
for side, cx in (('l', -1.4315), ('r', 1.4315)):
    cap, case = cut_disc(case, cx, 0.8055, 0.0715, 0.0)
    caps[side] = [(0.8055, cap)]
    reduce(cap, 220)
statics.append(join([reduce(case, 15500)], 'case'))

# --- button panels ---------------------------------------------------------------------------------
CENTERS = [(0.9355, 0.2745), (0.9935, -0.043), (1.0175, -0.3715), (0.9365, -0.687)]
panels = []
for part in loose_parts(take('Plane.011_buttons'), 1e-5):
    x = center(part).x
    if tri_count(part) < 2000:           # the guard ring around PLS
        panels.append(reduce(part, 300))
        continue
    side = 'l' if x < 0 else 'r'
    for cx, cz in CENTERS:
        cap, part = cut_disc(part, cx if x > 0 else -cx, cz, 0.0822, -0.0139)
        caps[side].append((cz, reduce(cap, 220)))
    panels.append(reduce(part, 1500))
statics.append(join(panels, 'button_panels'))

pressables = []
for side, items in caps.items():
    for i, (_, cap) in enumerate(sorted(items, key=lambda t: -t[0]), 1):
        pressables.append((cap, f'btn_{side}{i}', FRONT, 0.0008))

# --- rotary knobs ------------------------------------------------------------------------------------
for i, names in enumerate((('Circle.007_knob_0', 'Circle.007_knob_purple'), ('Circle.006_knob',),
                           ('Circle.005_knob_0', 'Circle.005_knob_white')), 1):
    parts = []
    for n in names:
        o = take(n)
        recolor(o, satin)
        parts.append(reduce(o, 1600 if o.name.endswith('knob_0') else 300))
    pressables.append((join(parts, f'knob_{i}'), f'knob_{i}', FRONT, 0.0008))

# --- toggles: the purple lever moves, the collar stays ------------------------------------------------
satin_static = []
for side, lever, collar in (('l', 'Plane.012_toggle2', 'Plane.012_toggle_0'), ('r', 'Plane.005_toggle2', 'Plane.005_toggle_0')):
    a, b = take(lever), take(collar)
    recolor(a, satin)
    recolor(b, satin)
    pressables.append((reduce(a, 300), f'toggle_{side}', FRONT, 0.001))
    satin_static.append(reduce(b, 200))
for n, t in (('Plane.009_toggle_back_0', 300), ('Plane.009_toggle_back2', 300), ('Plane.010_screen_frame', 2800)):
    o = take(n)
    recolor(o, satin)
    satin_static.append(reduce(o, t))
statics.append(join(satin_static, 'trim'))

# --- shift paddles (upper rear pair) and the static ones -----------------------------------------------
for p in loose_parts(take('Plane.006_gray'), 1e-5):
    side = 'l' if center(p).x < 0 else 'r'
    pressables.append((reduce(p, 800), f'paddle_{side}', BACK, 0.002))
statics.append(join([reduce(take('Plane.007_gray'), 1100), reduce(take('Plane.008_gray'), 900)], 'rear_paddles'))

# --- grips, stickers, thumb rollers ----------------------------------------------------------------------
grips = []
for n, t in (('Plane.001_handle', 2400), ('Plane.002_handle2', 2500), ('Plane.003_handle2', 900)):
    o = take(n)
    recolor(o, alcantara)
    grips.append(reduce(o, t))
use_vertex_color(alcantara)
use_vertex_color(satin)
statics.append(join(grips, 'grips'))
statics.append(join([reduce(take('Circle_rotary_sticker'), 1300)], 'dials'))
statics.append(join([reduce(p, 900) for p in loose_parts(take('Cylinder.004_rotarywheel'), 1e-5)], 'rollers'))

# --- LEDs: three separate meshes, so the site can light them --------------------------------------------------
for src_name, name in (('Circle.003_led', 'leds_top'), ('Circle.009_led', 'leds_left'), ('Circle.008_led', 'leds_right')):
    o = take(src_name)
    o.data.materials.clear()
    o.data.materials.append(led_mat)
    statics.append(join([reduce(p, 60) for p in loose_parts(o, 1e-5)], name))
glass = D.materials['glass']
statics.append(join([reduce(take('Plane.013_glass'), 400)], 'led_glass'))

# --- display: exact quad, plus a glass quad just in front of it -------------------------------------------------
old = take('Plane.014_screen')
lo, hi = bounds(old)
D.objects.remove(old)


def quad(name, y, mat):
    return screen_quad(name, (lo.x, y, lo.z), (hi.x, y, lo.z), (lo.x, y, hi.z), mat)


statics.append(quad('screen', lo.y, None))
statics.append(quad('screen_glass', lo.y - 0.006, glass))

# --- scale, name, export ------------------------------------------------------------------------------------------
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
a, b = bounds(meshes)
transform_all(meshes, Matrix.Scale(WIDTH / (b.x - a.x), 4))
for ob, name, axis, depth in pressables:
    button(ob, name, axis, depth)
for ob in meshes:
    print('PART', ob.name, tri_count(ob), [m.name for m in ob.data.materials])
finish(meshes, out)
