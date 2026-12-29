"""Generates the travertine and rose tile textures procedurally.

    python texture-generator.py

All maps tile seamlessly. Colour maps are sRGB, normal maps use the
OpenGL convention.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parent / "textures"
SIZE = 1024
rng = np.random.default_rng(1874)
fx, fy = np.meshgrid(np.fft.fftfreq(SIZE) * SIZE, np.fft.fftfreq(SIZE) * SIZE)
U, V = np.meshgrid(np.arange(SIZE) / SIZE, np.arange(SIZE) / SIZE)


def noise(sx, sy, power=2.0):
    """Tileable noise; sx and sy are the main feature counts per tile."""
    radius = np.sqrt((fx / sx) ** 2 + (fy / sy) ** 2)
    spectrum = np.fft.fft2(rng.standard_normal((SIZE, SIZE))) / (1 + radius ** 2) ** power
    field = np.real(np.fft.ifft2(spectrum))
    return (field - field.mean()) / field.std()


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def color(hexes, t):
    stops = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in hexes], float)
    t = np.clip(t, 0, 1) * (len(stops) - 1)
    i = np.minimum(t.astype(int), len(stops) - 2)
    f = (t - i)[..., None]
    return stops[i] * (1 - f) + stops[i + 1] * f


def save(name, rgb, quality=84):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(
        OUT / f"{name}.webp", quality=quality, method=6)


def save_normal(name, height, strength):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    save(f"{name}-normal", n * 127.5 + 127.5, 88)


def travertine():
    warp = noise(3, 4) * 0.03
    bands = np.sin((V * 5 + warp * 12 + noise(2, 6) * 0.12) * 2 * np.pi)
    cloud = noise(4, 7, 1.6)
    fine = noise(60, 90, 1.0)
    holes = step(2.0, 2.7, noise(26, 70, 1.5) + 0.25 * bands)
    veins = step(0.12, 0.0, np.abs(noise(3, 9) * 0.6 + bands * 0.5)) * 0.35
    t = 0.56 + 0.1 * bands + 0.12 * cloud + 0.035 * fine - veins * 0.3
    rgb = color(["#bba98d", "#d3c5ab", "#e2d7c1", "#ece4d3"], t)
    save("travertine-color", rgb * (1 - 0.3 * holes)[..., None])


def rose_tiles():
    columns, rows = 8, 8
    cu, cv = U * columns, V * rows
    du = np.abs(cu - np.round(cu)) / columns
    dv = np.abs(cv - np.round(cv)) / rows
    joint = step(0.0042, 0.0022, np.minimum(du, dv))
    pillow = step(0.0, 0.028, np.minimum(du, dv))
    index = (np.floor(cu).astype(int) % columns, np.floor(cv).astype(int) % rows)
    tone = rng.standard_normal((columns, rows))[index]
    t = 0.5 + 0.13 * tone + 0.09 * noise(9, 9, 1.4) + 0.1 * (1 - pillow)
    glaze = color(["#94584e", "#b57467", "#c98d7f", "#dba99b"], t)
    save("rose-tiles-color", glaze * (1 - joint)[..., None] + np.array([200, 178, 163]) * joint[..., None])
    tilt = (rng.standard_normal((columns, rows))[index] * (cu % 1) + rng.standard_normal((columns, rows))[index] * (cv % 1)) * 0.6
    save_normal("rose-tiles", (pillow * 5 + tilt + noise(26, 26, 1.4) * 0.22) * (1 - joint), 0.4)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    travertine()
    rose_tiles()
