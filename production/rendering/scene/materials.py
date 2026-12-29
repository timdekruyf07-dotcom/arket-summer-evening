"""Materials of the store. Scans are Poly Haven (CC0); see docs/asset-licenses.md."""
from pathlib import Path

import bpy

TEX = Path(__file__).resolve().parents[1] / "textures"
_cache = {}


def srgb(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[x / 12.92 if x < 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c], 1)


class Nodes:
    """Small helper that keeps node graphs readable."""

    def __init__(self, name):
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        self.tree = self.material.node_tree
        self.bsdf = self.tree.nodes["Principled BSDF"]
        self.out = self.tree.nodes["Material Output"]

    def add(self, kind, inputs=None, **props):
        node = self.tree.nodes.new("ShaderNode" + kind)
        for key, value in props.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            self.set(node, key, value)
        return node

    def set(self, node, key, value):
        socket = node.inputs[key]
        if hasattr(value, "outputs"):
            value = value.outputs[0]
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = value

    def shade(self, **inputs):
        for key, value in inputs.items():
            self.set(self.bsdf, key.replace("_", " "), value)
        return self

    def coords(self, size=1.0, rotation=(0, 0, 0), source="Object"):
        tc = self.add("TexCoord")
        return self.add("Mapping", {"Vector": tc.outputs[source], "Scale": (1 / size,) * 3 if not isinstance(size, tuple) else tuple(1 / s for s in size), "Rotation": rotation})

    def image(self, file, vector, data=False, box=True):
        img = bpy.data.images.load(str(TEX / file), check_existing=True)
        if data:
            img.colorspace_settings.name = "Non-Color"
        node = self.add("TexImage", {"Vector": vector}, image=img)
        if box:
            node.projection = "BOX"
            node.projection_blend = 0.15
        return node

    def mix(self, a, b, factor=1.0, mode="MULTIPLY"):
        node = self.add("Mix", data_type="RGBA", blend_type=mode)
        for index, value in ((0, factor), (6, a), (7, b)):
            if hasattr(value, "outputs"):
                value = value.outputs[2] if value.bl_idname == "ShaderNodeMix" else value.outputs[0]
            if isinstance(value, bpy.types.NodeSocket):
                self.tree.links.new(value, node.inputs[index])
            else:
                node.inputs[index].default_value = value
        return node.outputs[2]

    def ramp(self, factor, *stops):
        node = self.add("ValToRGB", {"Fac": factor})
        els = node.color_ramp.elements
        while len(els) < len(stops):
            els.new(0.5)
        for e, (pos, col) in zip(els, stops):
            e.position = pos
            e.color = srgb(col) if isinstance(col, str) else (col, col, col, 1)
        return node.outputs[0]

    def noise(self, vector, scale, detail=4, distortion=0.0, rough=0.5):
        return self.add("TexNoise", {"Vector": vector, "Scale": scale, "Detail": detail, "Distortion": distortion, "Roughness": rough})

    def bump(self, height, strength, distance=0.01, normal=None):
        node = self.add("Bump", {"Height": height, "Strength": strength, "Distance": distance})
        if normal is not None:
            self.set(node, "Normal", normal)
        return node

    def math(self, op, a, b=0.0):
        return self.add("Math", {0: a, 1: b}, operation=op)

    def grey(self, value):
        return self.add("RGBToBW", {"Color": value})


def material(fn):
    def wrapped(*args):
        key = (fn.__name__, *args)
        if key not in _cache:
            _cache[key] = fn(*args).material
        return _cache[key]
    return wrapped


def _scan(n, file, vector, tint=None, saturation=1.0, value=1.0, bump=0.4, distance=0.004):
    color = n.image(f"{file}.color.webp", vector)
    out = n.add("HueSaturation", {"Color": color, "Saturation": saturation, "Value": value})
    height = n.grey(color)
    n.shade(Normal=n.bump(height, bump, distance))
    if tint:
        out = n.mix(out, srgb(tint))
    return out


# --- walls and floors -------------------------------------------------------

@material
def plaster(color="#d3aaa4", rough=0.86):
    n = Nodes(f"Plaster {color}")
    v = n.coords(1)
    cloud = n.noise(v, 0.9, 5, 0.6)
    trowel = n.noise(n.coords((1.0, 1.0, 0.45)), 5, 8, 1.2, 0.62)
    fine = n.noise(v, 160, 3)
    base = n.mix(srgb(color), n.ramp(cloud, (0.3, 0.80), (0.72, 1.0)), 0.55)
    base = n.mix(base, n.ramp(trowel, (0.32, 0.84), (0.66, 1.0)), 0.5)
    b = n.bump(fine, 0.12, 0.002, n.bump(trowel, 0.16, 0.012))
    return n.shade(Base_Color=base, Roughness=rough, Normal=b)


@material
def travertine_floor():
    n = Nodes("Travertine floor")
    v = n.coords(3.4)
    color = _scan(n, "wall.stone", v, "#f2dfca", 0.55, 1.28, 0.10, 0.003)
    grey = n.noise(n.coords(1), 2.2, 6)
    return n.shade(Base_Color=color, Roughness=n.ramp(grey, (0.3, 0.26), (0.75, 0.44)), Specular_IOR_Level=0.5)


@material
def travertine():
    n = Nodes("Travertine")
    v = n.coords(1.3)
    c = n.image("travertine-color.webp", v)
    return n.shade(Base_Color=n.mix(c, srgb("#f3e6d6")), Roughness=0.5, Normal=n.bump(n.grey(c), 0.6, 0.006))


@material
def terrazzo():
    """Honed grey terrazzo for the two lounge columns and the drum platform.

    A solid material in world metres: every chip is a Voronoi cell cut by the
    surface, as in real terrazzo. So the scale is the same on every object, and
    there are no seams, repeats or stretched sides. Slightly lighter than the
    reference photo, to read as the same grey in the evening light. See docs/terrazzo.md.
    """
    n = Nodes("Terrazzo grey")
    world = n.add("NewGeometry").outputs["Position"]
    warp = n.noise(world, 260, 2)
    offset = n.add("VectorMath", {0: n.add("VectorMath", {0: warp.outputs["Color"], 1: (0.5,) * 3}, operation="SUBTRACT"), 1: (0.0022,) * 3}, operation="MULTIPLY")
    point = n.add("VectorMath", {0: world, 1: offset}, operation="ADD")
    cloud, sand = n.noise(world, 9, 4), n.noise(world, 620, 3, rough=0.7)
    base = n.mix(n.ramp(cloud, (0.3, "#b4ada6"), (0.7, "#beb7af")), n.ramp(sand, (0.3, 0.52), (0.5, 0.97), (0.72, 1.26)))
    chips = None
    # cell size (m), stretch, rotation, gap between chips, then (share of the cells, colour, …)
    for size, stretch, turn, gap, kinds in TERRAZZO:
        v = n.add("Mapping", {"Vector": point, "Scale": tuple(1 / (size * k) for k in stretch), "Rotation": turn})
        cell = n.add("TexVoronoi", {"Vector": v, "Scale": 1.0}, feature="F1")
        edge = n.add("TexVoronoi", {"Vector": v, "Scale": 1.0}, feature="DISTANCE_TO_EDGE")
        pick = n.add("SeparateColor", {"Color": cell.outputs["Color"]})
        kind = n.add("ValToRGB", {"Fac": pick.outputs[0]})
        kind.color_ramp.interpolation = "CONSTANT"
        els, at = kind.color_ramp.elements, 0.0
        while len(els) < len(kinds) + 1:
            els.new(0.5)
        for e, (share, col) in zip(els, [*kinds, (0, "#b9b2aa")]):
            e.position, e.color = at, srgb(col)
            at += share
        tone = n.ramp(pick.outputs[1], (0.0, 0.84), (1.0, 1.1))
        # Chips differ in size, and cells without a chip stay cement.
        inset = n.math("ADD", n.math("MULTIPLY", pick.outputs[2], 0.16), gap)
        inside = n.math("DIVIDE", n.math("SUBTRACT", edge.outputs["Distance"], inset), 0.05)
        inside = n.math("MINIMUM", n.math("MAXIMUM", inside, 0.0), 1.0)
        mask = n.math("MULTIPLY", inside, n.math("LESS_THAN", pick.outputs[0], sum(k[0] for k in kinds)))
        base = n.mix(base, n.mix(kind, tone), mask, "MIX")
        chips = mask if chips is None else n.math("MAXIMUM", chips, mask)
    rough = n.math("SUBTRACT", 0.46, n.math("MULTIPLY", chips, 0.08))
    height = n.math("ADD", n.math("MULTIPLY", chips, 0.5), n.math("MULTIPLY", sand, 0.5))
    return n.shade(Base_Color=base, Roughness=rough, Normal=n.bump(height, 0.10, 0.0006))


BLACK, SOOT, WHITE, CREAM, PALE, WARM, MOUSE, STEEL, SAND, RUST = (
    "#2f2b28", "#46413d", "#e8e3dc", "#d9cfbc", "#c8c2ba", "#c3b49f", "#9f9993", "#a8a7a4", "#bf9f74", "#9c6440")
# From fine to coarse: a large chip is never crossed by a smaller one.
TERRAZZO = [
    (0.0044, (1.1, 0.95, 1), (0.7, 0.5, 1.3), 0.04, ((0.085, BLACK), (0.045, WHITE), (0.12, MOUSE), (0.12, PALE))),
    (0.0095, (1.2, 0.9, 0.9), (1.1, 0.3, 2.2), 0.05, ((0.16, PALE), (0.12, MOUSE), (0.12, STEEL), (0.02, WARM), (0.024, WHITE), (0.02, CREAM))),
    (0.0088, (1.25, 0.8, 0.9), (0.2, 1.3, 2.7), 0.06, ((0.105, BLACK), (0.025, SOOT), (0.024, WHITE), (0.004, RUST))),
    (0.0185, (1, 1, 0.8), (0.4, 0.2, 0.9), 0.05, ((0.11, PALE), (0.09, MOUSE), (0.10, STEEL), (0.025, WARM))),
    (0.0150, (1.25, 0.85, 0.85), (0.3, 0.8, 1.9), 0.06, ((0.036, WHITE), (0.030, CREAM), (0.006, SAND), (0.006, RUST))),
    (0.0150, (0.8, 1.25, 0.9), (0.9, 0.1, 0.6), 0.06, ((0.098, BLACK), (0.018, SOOT))),
]


@material
def brick(tint="#95735f", value=0.7):
    n = Nodes(f"Brick {tint}")
    tc = n.add("TexCoord")
    # Straight wall projection: x along the wall, z up.
    sep = n.add("SeparateXYZ", {"Vector": tc.outputs["Object"]})
    flat = n.add("CombineXYZ", {"X": n.math("ADD", sep.outputs[0], sep.outputs[1]), "Y": sep.outputs[2]})
    v = n.add("Mapping", {"Vector": flat, "Scale": (0.92, 0.98, 1)})
    c = n.image("wall.brick-red.color.webp", v, box=False)
    col = n.add("HueSaturation", {"Color": c, "Saturation": 0.62, "Value": value})
    dirt = n.noise(n.coords(1), 0.7, 6, 0.4)
    col = n.mix(n.mix(col, srgb(tint), 0.55), n.ramp(dirt, (0.3, 0.6), (0.7, 1.0)), 0.6)
    return n.shade(Base_Color=col, Roughness=0.88, Normal=n.bump(n.grey(c), 0.7, 0.012))


@material
def paving():
    """Dutch street clinkers in running bond."""
    n = Nodes("Clinker paving")
    v = n.coords(1, (0, 0, 0.0))
    warp = n.noise(v, 3, 2)
    vec = n.add("VectorMath", {0: v, 1: n.add("VectorMath", {0: warp.outputs["Color"], 1: (0.008,) * 3}, operation="MULTIPLY")}, operation="ADD")
    b = n.add("TexBrick", {"Vector": vec, "Scale": 1.0, "Color1": srgb("#86695a"), "Color2": srgb("#655549"), "Mortar": srgb("#3d3630"), "Mortar Size": 0.006, "Mortar Smooth": 0.4, "Bias": -0.1, "Brick Width": 0.21, "Row Height": 0.07})
    stain = n.noise(v, 1.3, 8, 0.5)
    fine = n.noise(v, 60, 5)
    c = n.mix(b.outputs["Color"], n.ramp(stain, (0.28, 0.55), (0.7, 1.05)), 0.8)
    c = n.mix(c, n.ramp(fine, (0.3, 0.75), (0.7, 1.05)), 0.7)
    h = n.math("SUBTRACT", n.math("MULTIPLY", fine, 0.3), b.outputs["Fac"])
    return n.shade(Base_Color=c, Roughness=n.ramp(stain, (0.35, 0.55), (0.65, 0.85)), Normal=n.bump(h, 0.6, 0.008))


@material
def limestone(color="#b9ab98"):
    n = Nodes(f"Limestone {color}")
    v = n.coords(1)
    a, f = n.noise(v, 2, 8, 0.4), n.noise(v, 90, 4)
    c = n.mix(srgb(color), n.ramp(a, (0.3, 0.72), (0.7, 1.0)))
    return n.shade(Base_Color=c, Roughness=0.78, Normal=n.bump(f, 0.25, 0.003))


@material
def rose_stone():
    """The pink-veined marbled stone of the material board."""
    n = Nodes("Pink-veined stone")
    v = n.coords(1, (0.5, 0.35, 0.2))
    warp = n.noise(v, 1.9, 3, 0.3)
    vec = n.add("VectorMath", {0: v, 1: n.add("VectorMath", {0: warp.outputs["Color"], 1: (0.85,) * 3}, operation="MULTIPLY")}, operation="ADD")
    bands = n.add("TexWave", {"Vector": vec, "Scale": 1.7, "Distortion": 3.4, "Detail": 5, "Detail Scale": 1.5, "Detail Roughness": 0.6}, wave_type="BANDS")
    c = n.ramp(bands, (0.0, "#8c4f48"), (0.14, "#b57a70"), (0.36, "#d9b0a2"), (0.62, "#e6cbbb"), (0.82, "#cf9c90"), (1.0, "#a2635a"))
    fine = n.noise(v, 40, 6)
    c = n.mix(c, n.ramp(fine, (0.3, 0.85), (0.7, 1.0)))
    return n.shade(Base_Color=c, Roughness=0.2, Coat_Weight=0.2, Coat_Roughness=0.1)


@material
def tile(kind="rose"):
    n = Nodes(f"Glazed tile {kind}")
    v = n.coords(0.62 if kind == "rose" else 0.8)
    c = n.image("rose-tiles-color.webp", v)
    normal = n.image("rose-tiles-normal.webp", v, data=True)
    h = n.grey(normal)
    if kind == "rose":
        col = n.mix(n.add("HueSaturation", {"Color": c, "Saturation": 0.55, "Value": 1.38}), srgb("#f6cbd3"))
    else:
        g = n.grey(c)
        col = n.ramp(g, (0.12, "#120d0b"), (0.3, "#2f211b"), (0.42, "#4a342a"), (0.5, "#6d5a4c"))
    wobble = n.noise(n.coords(1), 9, 3)
    return n.shade(Base_Color=col, Roughness=0.16, Normal=n.bump(h, 0.3, 0.004, n.bump(wobble, 0.12, 0.01)), Coat_Weight=0.4, Coat_Roughness=0.06)


# --- wood, metal, glass -----------------------------------------------------

@material
def wood(kind="walnut", grain="z"):
    n = Nodes(f"Wood {kind} {grain}")
    rot = {"z": (0, 0, 0), "x": (0, 1.5708, 0), "y": (1.5708, 0, 0)}[grain]
    file, size, tint, sat, val, rough = {
        "walnut": ("wall.walnut", 1.3, "#b07e63", 1.15, 0.72, 0.42),
        "dark": ("wall.walnut", 1.5, "#70493a", 1.0, 0.55, 0.45),
        "oak": ("wall.oak", 1.2, "#f3d6ae", 1.25, 1.12, 0.55),
        "board": ("floor.oak", 2.2, "#e8c39a", 0.85, 0.95, 0.5),
    }[kind]
    c = _scan(n, file, n.coords(size, rot), tint, sat, val, 0.18, 0.002)
    return n.shade(Base_Color=c, Roughness=rough, Coat_Weight=0.12, Coat_Roughness=0.3)


@material
def steel(rough=0.27, color="#c9c5bf"):
    n = Nodes(f"Brushed steel {color} {rough}")
    brushed = n.noise(n.coords((1.0, 1.0, 0.012)), 14, 3)
    return n.shade(Base_Color=srgb(color), Metallic=1.0, Roughness=n.ramp(brushed, (0.3, rough * 0.8), (0.7, rough * 1.35)), Anisotropic=0.5, Normal=n.bump(brushed, 0.03, 0.001))


@material
def metal(color="#2a2320", rough=0.4):
    return Nodes(f"Metal {color}").shade(Base_Color=srgb(color), Metallic=0.9, Roughness=rough)


@material
def pane():
    """Architectural glazing: reflections without refraction noise."""
    n = Nodes("Window glass")
    fresnel = n.add("LayerWeight", {"Blend": 0.12})
    mix = n.add("MixShader", {0: n.math("MINIMUM", n.math("ADD", fresnel.outputs["Fresnel"], 0.045), 0.7)})
    n.set(mix, 1, n.add("BsdfTransparent", {"Color": (0.93, 0.95, 0.93, 1)}))
    n.set(mix, 2, n.add("BsdfGlossy", {"Roughness": 0.0}))
    n.set(n.out, "Surface", mix)
    return n


@material
def glass_block():
    n = Nodes("Glass block")
    v = n.coords(1)
    ripple = n.noise(v, 21, 2, 0.8)
    n.shade(Base_Color=srgb("#eef3ea"), Roughness=0.04, Transmission_Weight=1.0, IOR=1.4, Normal=n.bump(ripple, 0.35, 0.02))
    return n


@material
def tinted_glass(color="#d69a2c"):
    n = Nodes(f"Glass {color}")
    n.shade(Base_Color=tuple(c ** 0.42 for c in srgb(color)), Roughness=0.02, Transmission_Weight=1.0, IOR=1.45)
    # Coloured light instead of black shadows (caustics are off).
    path = n.add("LightPath")
    mix = n.add("MixShader", {0: path.outputs["Is Shadow Ray"]})
    n.set(mix, 1, n.bsdf)
    n.set(mix, 2, n.add("BsdfTransparent", {"Color": srgb(color)}))
    n.set(n.out, "Surface", mix)
    return n


@material
def mirror():
    return Nodes("Mirror").shade(Base_Color=(0.86, 0.85, 0.83, 1), Metallic=1.0, Roughness=0.02)


@material
def ceramic(color="#e4d8c6", rough=0.5):
    n = Nodes(f"Ceramic {color}")
    f = n.noise(n.coords(1), 45, 5)
    return n.shade(Base_Color=n.mix(srgb(color), n.ramp(f, (0.3, 0.86), (0.7, 1.0))), Roughness=rough, Normal=n.bump(f, 0.15, 0.002))


# --- textiles ---------------------------------------------------------------

@material
def cloth(color="#e8ddc8", weave="linen"):
    n = Nodes(f"Cloth {weave} {color}")
    uv = "UV"
    if weave == "check":
        c = n.image("fabric.boucle.color.webp", n.coords((0.45, 0.3, 1), source=uv), box=False)
        col = n.mix(n.add("HueSaturation", {"Color": c, "Saturation": 0.35, "Value": 0.9}), srgb(color))
        return n.shade(Base_Color=col, Roughness=0.95, Sheen_Weight=0.2)
    if weave == "knit":
        w = n.add("TexWave", {"Vector": n.coords(1, source="UV"), "Scale": 34, "Distortion": 0.6, "Detail": 1}, bands_direction="X")
        w2 = n.add("TexWave", {"Vector": n.coords(1, source="UV"), "Scale": 40, "Distortion": 0.8, "Detail": 1}, bands_direction="Y")
        h = n.math("MULTIPLY", w, w2)
        col = n.mix(srgb(color), n.ramp(h, (0.0, 0.62), (0.5, 1.0)), 0.8)
        return n.shade(Base_Color=col, Roughness=1.0, Sheen_Weight=0.35, Normal=n.bump(h, 0.55, 0.004))
    v = n.coords(0.34)
    c = n.image("fabric.linen.color.webp", v)
    g = n.grey(c)
    slub = n.noise(n.coords((0.02, 0.02, 0.5)), 1.6, 5)
    col = n.mix(srgb(color), n.ramp(g, (0.32, 0.72), (0.5, 1.0)), 0.75)
    col = n.mix(col, n.ramp(slub, (0.35, 0.86), (0.65, 1.0)), 0.6)
    n.shade(Base_Color=col, Roughness=0.93, Sheen_Weight=0.15, Normal=n.bump(g, 0.3, 0.002))
    # A little light passes through summer cloth.
    mix = n.add("MixShader", {0: 0.16})
    n.set(mix, 1, n.bsdf)
    n.set(mix, 2, n.add("BsdfTranslucent", {"Color": col}))
    n.set(n.out, "Surface", mix)
    return n


@material
def velvet(color="#56642a"):
    n = Nodes(f"Velvet {color}")
    v = n.coords(0.5)
    g = n.grey(n.image("fabric.velvet.color.webp", v))
    crush = n.noise(n.coords(1), 4.5, 4, 1.0)
    col = n.mix(srgb(color), n.ramp(crush, (0.3, 0.66), (0.72, 1.0)), 0.8)
    return n.shade(Base_Color=col, Roughness=0.82, Sheen_Weight=0.4, Sheen_Roughness=0.3, Sheen_Tint=srgb("#b9bd8a"), Normal=n.bump(crush, 0.16, 0.02, n.bump(g, 0.2, 0.002)))


@material
def boucle(color="#e9e0d0"):
    n = Nodes("Boucle")
    v = n.add("TexVoronoi", {"Vector": n.coords(1), "Scale": 95, "Randomness": 1.0}, feature="SMOOTH_F1")
    col = n.mix(srgb(color), n.ramp(v.outputs["Distance"], (0.1, 1.0), (0.75, 0.6)))
    return n.shade(Base_Color=col, Roughness=1.0, Sheen_Weight=0.3, Normal=n.bump(n.math("MULTIPLY", v.outputs["Distance"], -1.0), 1.0, 0.012))


@material
def leather(color="#3b1f16", rough=0.42):
    n = Nodes(f"Leather {color}")
    c = n.image("fabric.leather.color.webp", n.coords(0.35))
    return n.shade(Base_Color=srgb(color), Roughness=rough, Normal=n.bump(n.grey(c), 0.35, 0.002))


# --- plants -----------------------------------------------------------------

@material
def leaf(color="#24401f", light="#4f7230", rough=0.3):
    n = Nodes(f"Leaf {color}")
    info = n.add("ObjectInfo")
    uv = n.add("TexCoord").outputs["UV"]
    x = n.add("SeparateXYZ", {"Vector": uv})
    rib = n.math("ABSOLUTE", n.math("SUBTRACT", x.outputs[0], 0.5))
    veins = n.add("TexWave", {"Vector": uv, "Scale": 7, "Distortion": 1.0}, bands_direction="DIAGONAL")
    col = n.mix(srgb(color), srgb(light), info.outputs["Random"], "MIX")
    col = n.mix(srgb("#93a35c"), col, n.ramp(rib, (0.008, 0.0), (0.03, 1.0)), "MIX")
    n.shade(Base_Color=col, Roughness=rough, Normal=n.bump(veins, 0.06, 0.004))
    mix = n.add("MixShader", {0: 0.22})
    n.set(mix, 1, n.bsdf)
    n.set(mix, 2, n.add("BsdfTranslucent", {"Color": srgb("#7f9b34")}))
    n.set(n.out, "Surface", mix)
    return n


@material
def bark(color="#5b4a3b"):
    n = Nodes(f"Bark {color}")
    f = n.noise(n.coords((1, 1, 4)), 26, 7, 1.0)
    return n.shade(Base_Color=n.mix(srgb(color), n.ramp(f, (0.3, 0.4), (0.7, 1.1))), Roughness=0.95, Normal=n.bump(f, 0.9, 0.02))


@material
def flat(color, rough=0.8):
    return Nodes(f"Plain {color}").shade(Base_Color=srgb(color), Roughness=rough)


@material
def glow(color="#ffd6a0", strength=6.0):
    n = Nodes(f"Glow {color} {strength}")
    e = n.add("Emission", {"Color": srgb(color), "Strength": strength})
    n.set(n.out, "Surface", e)
    return n


@material
def projection(strength=1.0):
    """Projected light on woven linen: the cloth itself stays visible."""
    n = Nodes("Projection on linen")
    uv = n.add("TexCoord").outputs["UV"]
    img = n.image("orchestra-projection.webp", uv, box=False)
    img.extension = "CLIP"
    g = n.grey(n.image("fabric.linen.color.webp", n.coords(0.5)))
    weave = n.ramp(g, (0.3, 0.75), (0.5, 1.0))
    slub = n.noise(n.coords((0.03, 0.03, 0.8)), 1.4, 5)
    weave = n.mix(weave, n.ramp(slub, (0.35, 0.8), (0.65, 1.0)))
    light = n.mix(n.mix(img, srgb("#fff0dc")), weave)
    n.shade(Base_Color=n.mix(srgb("#e9dcc6"), weave), Roughness=0.95, Emission_Color=light, Emission_Strength=strength, Normal=n.bump(g, 0.25, 0.002))
    return n


@material
def view(strength=1.0):
    """Canal seen through the garden windows."""
    n = Nodes("Canal view")
    img = n.image("canal-evening.webp", n.add("TexCoord").outputs["UV"], box=False)
    img.extension = "CLIP"
    n.shade(Base_Color=srgb("#000000"), Roughness=1.0, Specular_IOR_Level=0.0, Emission_Color=n.mix(img, srgb("#ffe9d0")), Emission_Strength=strength)
    return n
