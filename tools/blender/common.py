"""Shared helpers for process_<id>.py. Run through: node tools/pipeline/build.mjs <id>

Axes: the glTF importer turns Y-up into Blender Z-up, the exporter turns it back.
  glTF (x, y, z)  ->  Blender (x, -z, y)
So "front = glTF +Z" is Blender -Y, and "up = glTF +Y" is Blender +Z.
Local X is the same in both, so *_pivot rotation.x values carry over unchanged.
Custom properties are exported as they are: write pressAxis in glTF axes with to_gltf().
"""
import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

MM = 1e-3


def script_args():
    argv = sys.argv[sys.argv.index('--') + 1:]
    return argv[0], argv[1]


def to_gltf(v):
    return [round(v[0], 6), round(v[2], 6), round(-v[1], 6)]


def to_blender(v):
    return Vector((v[0], -v[2], v[1]))


def load(path):
    """Import into an empty scene, bake every transform into the mesh data, drop empties. Returns meshes."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path, merge_vertices=False)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in meshes:
        world = o.matrix_world.copy()
        if o.data.users > 1:
            o.data = o.data.copy()
        o.parent = None
        bake(o, world)
    for o in [o for o in bpy.context.scene.objects if o.type != 'MESH']:
        bpy.data.objects.remove(o)
    return meshes


def bake(obj, matrix):
    """Move matrix into the mesh data and reset the object transform. Fixes winding for mirrored matrices."""
    obj.data.transform(matrix)
    if matrix.determinant() < 0:
        obj.data.flip_normals()
    obj.matrix_world = Matrix.Identity(4)


def transform_all(objs, matrix):
    for o in objs:
        bake(o, matrix @ o.matrix_world)


def bounds(objs):
    """World-space (min, max) of the objects, from vertices."""
    if not isinstance(objs, (list, tuple, set)):
        objs = [objs]
    lo, hi = Vector((math.inf,) * 3), Vector((-math.inf,) * 3)
    for o in objs:
        for v in o.data.vertices:
            p = o.matrix_world @ v.co
            for i in range(3):
                lo[i], hi[i] = min(lo[i], p[i]), max(hi[i], p[i])
    return lo, hi


def center(objs):
    lo, hi = bounds(objs)
    return (lo + hi) / 2


def select_only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def loose_parts(obj, weld=1e-6):
    """Split into connected parts. Vertices closer than `weld` count as connected (UV and normal
    seams split vertices in glTF), but the mesh itself is not welded, so shading stays intact.
    Returns the list of new objects; the original is consumed."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    parent = list(range(len(bm.verts)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    cells = {}
    for v in bm.verts:
        key = tuple(round(c / weld) for c in v.co)
        if key in cells:
            parent[find(v.index)] = find(cells[key])
        else:
            cells[key] = v.index
    for e in bm.edges:
        a, b = (find(v.index) for v in e.verts)
        if a != b:
            parent[a] = b
    groups = {}
    for f in bm.faces:
        groups.setdefault(find(f.verts[0].index), []).append(f.index)
    bm.free()
    return split_faces(obj, list(groups.values()))


def split_faces(obj, groups):
    """Split obj into one object per list of face indices, keeping UVs, normals and materials.
    Faces in no group are dropped. The original is consumed."""
    out = []
    for i, faces in enumerate(groups):
        keep = set(faces)
        dup = obj.copy()
        dup.data = obj.data.copy()
        dup.name = f'{obj.name}_part{i}'
        bpy.context.scene.collection.objects.link(dup)
        bm = bmesh.new()
        bm.from_mesh(dup.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context='FACES')
        bm.to_mesh(dup.data)
        bm.free()
        out.append(dup)
    bpy.data.objects.remove(obj)
    return out


def split_by(obj, key):
    """Split by key(face_center_world, face_normal_world) -> hashable. Returns {key: object}."""
    groups = {}
    normal_m = obj.matrix_world.to_3x3().inverted().transposed()
    for p in obj.data.polygons:
        k = key(obj.matrix_world @ p.center, (normal_m @ p.normal).normalized())
        groups.setdefault(k, []).append(p.index)
    keys = list(groups)
    return dict(zip(keys, split_faces(obj, [groups[k] for k in keys])))


def join(objs, name):
    objs = list(objs)
    if len(objs) > 1:
        select_only(objs)
        bpy.ops.object.join()
    objs[0].name = objs[0].data.name = name
    return objs[0]


def set_origin(obj, point):
    """Move the origin to a world point without moving the geometry. Object must be unrotated and unparented."""
    d = Vector(point) - obj.matrix_world.translation
    obj.data.transform(Matrix.Translation(-d))
    obj.matrix_world = Matrix.Translation(point)


def empty(name, location, parent=None, matrix=None):
    """An unrotated empty has glTF-aligned axes after export: local Z = front (+Z), local X = +X."""
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.matrix_world = matrix if matrix is not None else Matrix.Translation(location)
    bpy.context.view_layer.update()
    if parent:
        set_parent(e, parent)
    return e


def set_parent(child, parent):
    bpy.context.view_layer.update()
    world = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = Matrix.Identity(4)
    child.matrix_basis = parent.matrix_world.inverted() @ world
    bpy.context.view_layer.update()


def pivot_part(obj, name, origin, axis):
    """Name a part that turns: origin on its axis, turnAxis (given in Blender world axes) for src/devices/motion.js."""
    obj.name = obj.data.name = name
    set_origin(obj, origin)
    obj['turnAxis'] = to_gltf(Vector(axis).normalized())
    return obj


def cut(obj, point, normal):
    """Insert an edge loop where the plane crosses obj. Clear custom normals first."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=point, plane_no=normal)
    bm.to_mesh(obj.data)
    bm.free()


def button(obj, name, axis, depth):
    """Name a button, centre its origin, write pressAxis (given in Blender world axes) and pressDepth (m)."""
    obj.name = obj.data.name = name
    set_origin(obj, center(obj))
    obj['pressAxis'] = to_gltf(Vector(axis).normalized())
    obj['pressDepth'] = float(depth)
    return obj


def screen_quad(name, bottom_left, bottom_right, top_left, material=None):
    """Two-triangle screen. Corners are those of the displayed picture, in Blender world space.
    Normal = right x up, so it faces the viewer. The node itself is rotated: in the exported glb its local X is
    right, Y is up and Z is the normal, which is what the site's screenPose() reads. Exported UVs are (0,0) at bottom left, (1,1) at top
    right, which is what a three.js CanvasTexture (flipY = true) needs. The exporter flips V, hence 1 - v."""
    bl, br, tl = map(Vector, (bottom_left, bottom_right, top_left))
    c = (br + tl) / 2
    me = bpy.data.meshes.new(name)
    hx, hy = (br - bl).length / 2, (tl - bl).length / 2
    right, up = (br - bl).normalized(), (tl - bl).normalized()
    me.from_pydata([(-hx, 0, -hy), (hx, 0, -hy), (hx, 0, hy), (-hx, 0, hy)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='UVMap')
    for loop, (u, v) in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = (u, 1 - v)
    if material is None:
        material = bpy.data.materials.new('screen')
        material.use_nodes = True
        bsdf = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1)
        bsdf.inputs['Roughness'].default_value = 0.4
    me.materials.append(material)
    o = bpy.data.objects.new(name, me)
    o.matrix_world = Matrix.Translation(c) @ Matrix((right, up.cross(right), up)).transposed().to_4x4()
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    return o


def decimate(obj, target_tris, angle_limit=None):
    """Collapse-decimate to about target_tris. Welds first, because split seams would tear open."""
    tris = tri_count(obj)
    if tris <= target_tris:
        return tris
    select_only([obj])
    w = obj.modifiers.new('weld', 'WELD')
    w.merge_threshold = 1e-6
    d = obj.modifiers.new('dec', 'DECIMATE')
    d.ratio = target_tris / tris
    d.use_collapse_triangulate = True
    for m in ('weld', 'dec'):
        bpy.ops.object.modifier_apply(modifier=m)
    return tri_count(obj)


def tri_count(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def finish(objs, path):
    """Parent parentless objects to `device`, move the resting bounding box centre to the origin, export."""
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    device = empty('device', center(meshes))
    for o in objs:
        if o.parent is None:
            set_parent(o, device)
    device.location = (0, 0, 0)
    bpy.context.view_layer.update()
    lo, hi = bounds(meshes)
    size = hi - lo
    print('SIZE mm (glTF x, y, z): %.1f %.1f %.1f' % (size.x * 1000, size.z * 1000, size.y * 1000))
    print('TRIS', sum(tri_count(o) for o in meshes))
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
        export_animations=False, export_tangents=False, export_cameras=False, export_lights=False,
        export_image_format='AUTO',
    )


# --- shapes: built facing the front (glTF +Z, Blender -Y), points are (x, z) in metres --------------------
def outline(x0, x1, z0, z1, r, seg):
    """Rounded rectangle, counter-clockwise seen from the front: [(x, z, nx, nz)]."""
    pts = []
    for cx, cz, start in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(start + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a), math.cos(a), math.sin(a)))
    return pts


def g2_outline(half_w, half_h, cz, corner, inset=0, seg=22):
    """Rounded rectangle around (0, cz), moved inwards by `inset`, all in mm; `corner` = length of a corner along the
    side. The corners' curvature rises from 0 and falls back to 0 (G2), unlike an arc's, which jumps.
    Starts at the right side's upper corner. Same format as outline()."""
    n = 400
    ramp = lambda t: (lambda v: v * v * (3 - 2 * v))(min(1, max(0, t / 0.42)))  # noqa: E731
    bend = np.array([ramp(t) * ramp(1 - t) for t in (np.arange(n) + 0.5) / n])
    angle = np.concatenate([[0], np.cumsum(bend)])
    angle *= math.pi / 2 / angle[-1]
    mid = (angle[1:] + angle[:-1]) / 2
    # Travelling up the right side (0, 1), turning left.
    x, z = (np.concatenate([[0], np.cumsum(f(mid))]) for f in (lambda a: -np.sin(a), np.cos))
    k = corner / z[-1]
    at = np.interp(np.linspace(0, angle[-1], seg + 1), angle, np.arange(n + 1))  # evenly by direction
    turn = [tuple(np.interp(i, np.arange(n + 1), v) for v in (x * k, z * k, angle)) for i in at]
    turn = [(0, 0, 0)] + turn[1:-1] + [(-corner, corner, math.pi / 2)]
    pts = []
    for q in range(4):
        w, h = (half_w, half_h) if q % 2 == 0 else (half_h, half_w)
        c, s_ = round(math.cos(q * math.pi / 2)), round(math.sin(q * math.pi / 2))
        for px, pz, a in turn:
            nx, nz = math.cos(a), math.sin(a)
            u, v = w + px - nx * inset, h - corner + pz - nz * inset
            pts.append(((u * c - v * s_) * MM, (u * s_ + v * c + cz) * MM, nx * c - nz * s_, nx * s_ + nz * c))
    return pts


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
