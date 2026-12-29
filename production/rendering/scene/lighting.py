"""Low evening sun, soft sky and restrained warm shop lighting."""
import math

import bpy
from mathutils import Vector

from . import materials as m
from . import shapes as s

SUN_DIRECTION = Vector((0.66, 0.66, -0.37))


def spot(loc, target, power, size=55, color="#ffe9d3", radius=0.05, blend=0.7):
    d = bpy.data.lights.new("Spot", "SPOT")
    d.energy, d.spot_size, d.spot_blend, d.shadow_soft_size = power, math.radians(size), blend, radius
    d.color = m.srgb(color)[:3]
    o = s.link(bpy.data.objects.new("Spot", d))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    if abs(loc[0]) > 6:
        return o
    f = s.cylinder("Downlight", 0.05, 0.05, (loc[0], loc[1], 3.965), m.metal("#2c241f"), 0.004, 32)
    f.visible_shadow = False
    return o


def area(loc, target, power, size, color="#ffeedd"):
    d = bpy.data.lights.new("Area", "AREA")
    d.energy, d.shape, d.size, d.size_y = power, "RECTANGLE", size[0], size[1]
    d.color = m.srgb(color)[:3]
    o = s.link(bpy.data.objects.new("Area", d))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    o.visible_glossy = False
    return o


def build():
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Evening")
    scene.world = world
    world.use_nodes = True
    t = world.node_tree
    env = t.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(m.TEX / "venice.exr"))
    mp, tc = t.nodes.new("ShaderNodeMapping"), t.nodes.new("ShaderNodeTexCoord")
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(120))
    t.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    t.links.new(mp.outputs[0], env.inputs[0])
    t.links.new(env.outputs[0], t.nodes["Background"].inputs[0])
    t.nodes["Background"].inputs[1].default_value = 1.0

    d = bpy.data.lights.new("Evening sun", "SUN")
    d.energy, d.angle, d.color = 13.0, math.radians(0.9), m.srgb("#ffcf9b")[:3]
    o = s.link(bpy.data.objects.new("Evening sun", d))
    o.rotation_euler = SUN_DIRECTION.to_track_quat("-Z", "Y").to_euler()

    # The same evening light, reaching the lounge through the garden windows.
    g = spot((-14.5, 20.6, 5.4), (3.2, 14.9, 0.5), 60000, 34, "#ffcf9b", 0.12, 0.2)
    g.name = "Garden window sun"

    # Collection
    for a in (0.6, 2.4, 3.9, 5.4):
        spot((2.35 + 2.0 * math.cos(a), 5.6 + 2.0 * math.sin(a), 3.94), (2.35 + 0.8 * math.cos(a), 5.6 + 0.8 * math.sin(a), 1.3), 70)
    for y in (3.6, 5.2, 6.8):
        spot((4.35, y, 3.94), (5.65, y, 1.3), 62, 60)
    for y in (5.7, 7.4):
        spot((-2.9, y, 3.94), (-3.9, y, 1.2), 62, 60)
    spot((-3.7, 1.9, 3.94), (-3.7, 3.2, 0.9), 60, 62)
    # Material still life and accessories
    spot((-0.7, 7.3, 3.94), (-1.8, 8.5, 0.8), 95, 42, "#ffecd6", 0.035)
    spot((-2.6, 9.5, 3.94), (-1.6, 8.6, 0.8), 40, 45)
    for y in (10.0, 11.9):
        spot((-2.7, y, 3.94), (-4.3, y - 0.1, 0.8), 75, 52)
    for y in (9.05, 10.35, 11.65):
        spot((5.15, y, 2.96), (5.15, y, 0), 14, 95)
    # Lounge and orchestra: dimmer, so the projection carries the room.
    spot((2.6, 14.0, 3.94), (1.6, 16.2, 0.4), 95, 60, "#ffe3c4")
    spot((-1.0, 14.6, 3.94), (-2.2, 16.9, 0.4), 38, 55, "#ffe3c4")
    area((0, 15.4, 4.55), (0, 15.4, 0), 150, (3.6, 3.8), "#ffe6cf")
    area((0, 12.7, 3.4), (0, 21, 2.0), 16, (0.3, 0.3), "#ffd9ab")
    # Large, invisible bounce panels: the fill a photographer would add.
    area((-1.0, 6.5, 3.9), (-1.0, 6.5, 0), 150, (5.0, 7.0), "#fff1e4")
    area((-1.5, 11.5, 3.9), (-2.5, 11.5, 0), 60, (3.5, 3.5), "#fff1e4")
    # Broad entrance glow keeps the threshold between inside and outside soft.
    area((0, 1.6, 3.85), (0, 1.9, 0), 42, (3.5, 1.4))
