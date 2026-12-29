"""Turns the garment patterns into hanging cloth with a Blender simulation.

    python garments.py patterns.json garments.blend [name ...]

Each garment is pinned where the hanger carries it and falls for a number
of frames, so that folds come from gravity instead of from a formula.
"""
import json
import sys

import bpy
import bmesh
from mathutils import Vector, kdtree, noise

FRAMES = 46


def pinned(kind, x, y, z):
    """Weight 0..1: how firmly the hanger holds this point (z is up)."""
    if kind == "trousers":
        return 1.0 if z > -0.045 else 0.0
    line = -0.455 * max(0.0, abs(x) - 0.075)
    depth = line - z
    reach = 0.185 if kind == "dress" else 0.205
    if abs(x) > reach:
        return 0.0
    return max(0.0, min(1.0, (0.062 - depth) / 0.03))


def split_trims(bm):
    """Separates sewn-on parts (collar, buttons, pockets) from the main cloth."""
    todo, trims = set(bm.verts), []
    while todo:
        island, stack = set(), [todo.pop()]
        while stack:
            v = stack.pop()
            island.add(v)
            for e in v.link_edges:
                o = e.other_vert(v)
                if o in todo:
                    todo.discard(o)
                    stack.append(o)
        spread = max(v.co.z for v in island) - min(v.co.z for v in island)
        if len(island) < 420 or spread < 0.12:
            trims.extend(island)
    return trims


def build(name, data):
    kind = name.split("-")[0]
    seed = float(name[-1]) * 7.3 + len(kind)
    p = data["position"]
    points = [Vector((p[i], -p[i + 2], p[i + 1])) for i in range(0, len(p), 3)]
    idx = data["index"]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], [idx[i:i + 3] for i in range(0, len(idx), 3)])
    layer = mesh.uv_layers.new(name="UVMap")
    for loop in mesh.loops:
        layer.data[loop.index].uv = (data["uv"][loop.vertex_index * 2], data["uv"][loop.vertex_index * 2 + 1])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0007)
    bmesh.ops.join_triangles(bm, faces=bm.faces, angle_face_threshold=0.7, angle_shape_threshold=1.2)
    # Trims keep their place relative to the cloth they are sewn to.
    trims = set(split_trims(bm))
    if kind == "trousers":
        trims = set()
    trim_mesh = None
    if trims:
        tb = bm.copy()
        chosen = {v.index for v in trims}
        bm.verts.index_update()
        chosen = {v.index for v in trims}
        tb.verts.ensure_lookup_table()
        bmesh.ops.delete(tb, geom=[v for i, v in enumerate(tb.verts) if i not in chosen], context="VERTS")
        trim_mesh = bpy.data.meshes.new(name + "-trims")
        tb.to_mesh(trim_mesh)
        tb.free()
        bmesh.ops.delete(bm, geom=list(trims), context="VERTS")
    # Irregular start: real cloth never falls symmetrically.
    for v in bm.verts:
        n = noise.noise_vector(v.co * 7 + Vector((seed, 0, seed)))
        fall = min(1.0, max(0.0, -v.co.z) * 2.2)
        v.co += Vector((n.x * 0.006, n.y * 0.016, 0)) * fall
    bm.to_mesh(mesh)
    bm.free()

    rest = [v.co.copy() for v in mesh.vertices]
    pin = obj.vertex_groups.new(name="pin")
    for v in mesh.vertices:
        w = pinned(kind, *v.co)
        if w > 0:
            pin.add([v.index], w, "REPLACE")

    cloth = obj.modifiers.new("cloth", "CLOTH")
    s = cloth.settings
    s.quality = 7
    s.mass = 0.32 if kind == "jacket" else 0.18
    stiff = {"jacket": 40, "trousers": 24}.get(kind, 15)
    s.tension_stiffness = s.compression_stiffness = stiff
    s.shear_stiffness = stiff * 0.4
    s.bending_stiffness = {"jacket": 2.2, "trousers": 0.5}.get(kind, 0.22)
    s.air_damping = 2.0
    s.vertex_group_mass = "pin"
    s.pin_stiffness = 1.0
    # Slightly generous cut: the surplus cloth has to go into folds.
    s.shrink_min = {"jacket": -0.015, "dress": -0.05}.get(kind, -0.035)
    cloth.point_cache.frame_end = FRAMES
    scene = bpy.context.scene
    for frame in range(1, FRAMES + 1):
        scene.frame_set(frame)
    result = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    result.name = name
    if trim_mesh:
        tree = kdtree.KDTree(len(rest))
        for i, co in enumerate(rest):
            tree.insert(co, i)
        tree.balance()
        for v in trim_mesh.vertices:
            near = tree.find_n(v.co, 6)
            total = sum(1 / (d + 0.004) for _, _, d in near)
            v.co += sum(((result.vertices[i].co - rest[i]) / (d + 0.004) for _, i, d in near), Vector()) / total
        bm = bmesh.new()
        bm.from_mesh(result)
        bm.from_mesh(trim_mesh)
        bm.to_mesh(result)
        bm.free()
    low = min(v.co.z for v in result.vertices)
    wide = max(abs(v.co.x) for v in result.vertices)
    deep = max(abs(v.co.y) for v in result.vertices)
    print(f"{name}: {len(result.vertices)} vertices, length {-low:.2f}, half width {wide:.2f}, half depth {deep:.2f}", flush=True)
    bpy.data.objects.remove(obj)
    result.shade_smooth()
    final = bpy.data.objects.new(name, result)
    scene.collection.objects.link(final)
    thickness = final.modifiers.new("thickness", "SOLIDIFY")
    thickness.thickness = 0.0022 if kind == "jacket" else 0.0011
    smooth = final.modifiers.new("smooth", "SUBSURF")
    smooth.levels = smooth.render_levels = 1
    return final


if __name__ == "__main__":
    source, target, *names = sys.argv[1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    patterns = json.load(open(source))
    objects = {build(n, patterns[n]) for n in (names or patterns)}
    for o in objects:
        o.modifiers.active = o.modifiers[0]
    bpy.data.libraries.write(target, {o for o in objects} | {o.data for o in objects}, fake_user=True)
