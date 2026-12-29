"""Geometry helpers. Units are metres, z is up, y runs from street to orchestra."""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

collection = None


def link(obj, mat=None):
    (collection or bpy.context.scene.collection).objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def from_data(name, verts, faces, mat=None, uvs=None, smooth=True, loc=(0, 0, 0), rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], faces)
    if uvs:
        layer = mesh.uv_layers.new(name="UVMap")
        for loop in mesh.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    if smooth:
        mesh.shade_smooth()
    obj = link(bpy.data.objects.new(name, mesh), mat)
    obj.location, obj.rotation_euler = loc, rot
    return obj


def bevel(obj, width, segments=3):
    m = obj.modifiers.new("bevel", "BEVEL")
    m.width, m.segments, m.limit_method = width, segments, "ANGLE"
    m.harden_normals = False
    obj.data.shade_smooth()
    n = obj.modifiers.new("normals", "WEIGHTED_NORMAL")
    n.keep_sharp = True
    return obj


def box(name, size, loc, mat, edge=0.004, rot=(0, 0, 0)):
    """Box standing on loc (centre of its base)."""
    x, y, z = size[0] / 2, size[1] / 2, size[2]
    v = [(sx * x, sy * y, h) for h in (0, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    obj = from_data(name, v, f, mat, smooth=False, loc=loc, rot=rot)
    return bevel(obj, edge) if edge else obj


def lathe(name, profile, mat, loc=(0, 0, 0), segments=64, arc=math.tau, start=0.0):
    """profile: [(radius, z), ...]"""
    closed = arc >= math.tau - 1e-4
    cols = segments if closed else segments + 1
    v, f, uv = [], [], []
    for i in range(cols):
        a = start + arc * i / segments
        for j, (r, z) in enumerate(profile):
            v.append((r * math.cos(a), r * math.sin(a), z))
            uv.append((i / segments, j / (len(profile) - 1)))
    n = len(profile)
    for i in range(segments):
        k = (i + 1) % cols
        for j in range(n - 1):
            f.append((i * n + j, k * n + j, k * n + j + 1, i * n + j + 1))
    return from_data(name, v, f, mat, uv, loc=loc)


def cylinder(name, radius, height, loc, mat, edge=0.006, segments=96):
    e = min(edge, height / 3)
    p = [(0, 0), (radius - e, 0), (radius - e * 0.3, e * 0.3), (radius, e), (radius, height - e),
         (radius - e * 0.3, height - e * 0.3), (radius - e, height), (0, height)]
    return lathe(name, p, mat, loc, segments)


def tube(name, points, radius, mat, closed=False, smooth=True, resolution=6):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = radius, resolution, True
    if smooth:
        s = curve.splines.new("NURBS")
        s.order_u = min(4, len(points))
        s.use_endpoint_u = not closed
        s.resolution_u = 8
    else:
        s = curve.splines.new("POLY")
    s.points.add(len(points) - 1)
    for p, c in zip(s.points, points):
        p.co = (*c, 1)
    s.use_cyclic_u = closed
    s.use_smooth = True
    return link(bpy.data.objects.new(name, curve), mat)


def ring(name, radius, thickness, loc, mat, segments=96, squash=1.0):
    pts = [(radius * math.cos(a), radius * squash * math.sin(a), 0) for a in (math.tau * i / segments for i in range(segments))]
    o = tube(name, pts, thickness, mat, closed=True, smooth=False)
    o.location = loc
    return o


def rect(x0, z0, x1, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


def arch(x0, z0, x1, z1, rise=None, steps=28):
    """Opening with a rounded head; rise defaults to a full semicircle."""
    w = (x1 - x0) / 2
    rise = w if rise is None else rise
    c = (x0 + x1) / 2
    top = [(c + w * math.cos(math.pi * i / steps), z1 - rise + rise * math.sin(math.pi * i / steps)) for i in range(steps + 1)]
    return [(x0, z0), (x1, z0)] + top


def panel(name, outline, holes, thickness, mat, loc=(0, 0, 0), rot=0.0, edge=0.0):
    """Upright wall (x, z) with real openings, extruded along y."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions, curve.fill_mode = "2D", "BOTH"
    curve.extrude = thickness / 2 - edge
    curve.bevel_depth, curve.bevel_resolution = edge, 2
    if edge:
        curve.offset = -edge
    for loop in [outline, *holes]:
        s = curve.splines.new("POLY")
        s.points.add(len(loop) - 1)
        for p, (x, z) in zip(s.points, loop):
            p.co = (x, z, 0, 1)
        s.use_cyclic_u = True
    temp = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(temp)
    mesh = bpy.data.meshes.new_from_object(temp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(temp)
    mesh.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
    mesh.materials.clear()
    obj = link(bpy.data.objects.new(name, mesh), mat)
    obj.location, obj.rotation_euler = loc, (0, 0, rot)
    return obj


def frame_of(name, loop, width, depth, mat, loc, rot=0.0):
    """Slim frame that follows an opening."""
    pts = [(x, 0, z) for x, z in loop]
    c = Vector((sum(p[0] for p in pts) / len(pts), 0, sum(p[2] for p in pts) / len(pts)))
    v, f = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        a, b = Vector(pts[i - 1]), Vector(pts[(i + 1) % n])
        p = Vector(p)
        t = ((p - a).normalized() + (b - p).normalized()).normalized()
        nrm = Vector((-t.z, 0, t.x))
        if nrm.dot(c - p) < 0:
            nrm = -nrm
        d1 = (p - a).normalized()
        s = max(0.5, abs(Vector((-d1.z, 0, d1.x)).dot(nrm)))
        q = p + nrm * width / s
        for w in (p, q):
            v += [(w.x, -depth / 2, w.z), (w.x, depth / 2, w.z)]
    for i in range(n):
        k = (i + 1) % n
        A, B = i * 4, k * 4
        f += [(A, B, B + 2, A + 2), (A + 1, A + 3, B + 3, B + 1), (A + 2, B + 2, B + 3, A + 3), (A, A + 1, B + 1, B)]
    return from_data(name, v, f, mat, smooth=False, loc=loc, rot=(0, 0, rot))


def sheet(name, columns, rows, fn, mat, loc=(0, 0, 0), rot=(0, 0, 0), thickness=0.0, closed=False):
    """fn(u, v) -> point"""
    v, f, uv = [], [], []
    for r in range(rows + 1):
        for c in range(columns + 1):
            v.append(fn(c / columns, r / rows))
            uv.append((c / columns, r / rows))
    w = columns + 1
    for r in range(rows):
        for c in range(columns):
            a = r * w + c
            f.append((a, a + 1, a + w + 1, a + w))
    obj = from_data(name, v, f, mat, uv, loc=loc, rot=rot)
    if closed:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(obj.data)
        bm.free()
    if thickness:
        m = obj.modifiers.new("thickness", "SOLIDIFY")
        m.thickness = thickness
        m.offset = 0
    return obj


def curtain(name, points, height, mat, folds=14, depth=0.05, base=0.0, seed=1):
    """Cloth hanging along a plan line."""
    rnd = random.Random(seed)
    ph = [rnd.uniform(0, 6.28) for _ in range(4)]
    pts = [Vector((x, y, 0)) for x, y in points]
    lens = [0.0]
    for a, b in zip(pts, pts[1:]):
        lens.append(lens[-1] + (b - a).length)

    def at(u):
        d = u * lens[-1]
        for i in range(1, len(pts)):
            if d <= lens[i] + 1e-9:
                t = (d - lens[i - 1]) / (lens[i] - lens[i - 1])
                p = pts[i - 1].lerp(pts[i], t)
                e = (pts[i] - pts[i - 1]).normalized()
                return p, Vector((-e.y, e.x, 0))
        return pts[-1], Vector((0, 1, 0))

    def fn(u, v):
        p, n = at(u)
        z = 1 - v
        w = math.sin(u * folds * math.tau + ph[0] + 0.5 * math.sin(v * 2 + ph[1]))
        w += 0.35 * math.sin(u * folds * 2.3 * math.tau + ph[2] + v)
        q = p + n * depth * (0.55 + 0.45 * v) * w
        return (q.x, q.y, base + z * height)

    return sheet(name, int(folds * 16), 14, fn, mat)


def rounded(name, size, loc, mat, radius=0.05, puff=0.0, rot=(0, 0, 0), levels=2, seed=None):
    """Soft upholstered or folded volume."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=5, use_grid_fill=True)
    half = Vector(size) / 2
    rnd = random.Random(seed or 0)
    off = [rnd.uniform(0, 9) for _ in range(6)]
    for v in bm.verts:
        p = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        core = Vector([max(-half[i] + min(radius, half[i]), min(half[i] - min(radius, half[i]), p[i])) for i in range(3)])
        d = p - core
        if d.length > 1e-6:
            p = core + d.normalized() * min(radius, d.length * 1.2)
        q = Vector((v.co.x * 2, v.co.y * 2, v.co.z * 2))
        p.z += puff * q.z * (1 - q.x ** 2) * (1 - q.y ** 2)
        if seed is not None:
            p += Vector((math.sin(p.y * 30 + off[0]), math.sin(p.x * 26 + off[1]), math.sin(p.x * 21 + p.y * 17 + off[2]))) * 0.004
        v.co = p + Vector((0, 0, half.z))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    obj = link(bpy.data.objects.new(name, mesh), mat)
    obj.location, obj.rotation_euler = loc, rot
    s = obj.modifiers.new("smooth", "SUBSURF")
    s.levels = s.render_levels = levels
    return obj


def instance(source, loc, rot=(0, 0, 0), scale=1.0, mat=None):
    """Linked copy: shares the mesh, optionally with another material."""
    obj = source.copy()
    (collection or bpy.context.scene.collection).objects.link(obj)
    obj.location, obj.rotation_euler = loc, rot
    obj.scale = (scale,) * 3 if not isinstance(scale, tuple) else scale
    if mat:
        obj.material_slots[0].link = "OBJECT"
        obj.material_slots[0].material = mat
    return obj
