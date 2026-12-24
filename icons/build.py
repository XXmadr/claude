"""Renders the Liquid Glass icon pack from mapping.txt.

Discord colors icons with their transparency only, so the glass consists of a see-through
body, edges which catch the light, and a soft reflection.

    npm install @phosphor-icons/core && pip install numpy pillow scipy resvg-py
    python3 build.py node_modules/@phosphor-icons/core/assets
"""
import io
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np
import resvg_py
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

SIZE = 96  # 24dp on the sharpest screens
SCALE = 4
BIG = SIZE * SCALE
OUT = Path(__file__).with_name("liquid-glass")
assets = Path(sys.argv[1]) if len(sys.argv) > 1 else None


@lru_cache(None)
def shape(name, size=BIG):
    """Mask of a shape, from 0 to 1"""
    weight = "bold" if name.endswith("!") else "fill"
    name = name.rstrip("!")
    svg = (assets / weight / f"{name}-{weight}.svg").read_text()
    svg = svg.replace("<svg ", f'<svg width="{size}" height="{size}" ', 1)
    # Some shapes reach the border, and their edge needs a little space
    svg = svg.replace('viewBox="0 0 256 256"', 'viewBox="-3 -3 262 262"')
    png = bytes(resvg_py.svg_to_bytes(svg_string=svg))
    return np.asarray(Image.open(io.BytesIO(png)).convert("RGBA").resize((size, size)))[..., 3] / 255


def circle(cx, cy, r):
    y, x = np.mgrid[0:BIG, 0:BIG] + 0.5
    return np.clip(r - np.hypot(x - cx, y - cy) + 0.5, 0, 1)


def mask(spec):
    match = re.fullmatch(r"([\w-]+!?)(?:\+([\w-]+)|/(slash))?", spec)
    base, badge, slash = match.groups()
    result = shape(base).copy()
    y, x = np.mgrid[0:BIG, 0:BIG] + 0.5
    if slash:
        along, across = (x + y - BIG) / 2 ** 0.5, (x - y) / 2 ** 0.5
        length = np.clip(BIG * 0.52 - abs(along), 0, 1)
        line = lambda width: np.clip(width - abs(across) + 0.5, 0, 1) * length
        result = np.maximum(result * (1 - line(BIG * 0.085)), line(BIG * 0.042))
    if badge:
        center, size = BIG * 0.77, int(BIG * 0.44)
        result *= 1 - circle(center, center, BIG * (0.22 if badge == "circle" else 0.265))
        if badge == "circle":
            return np.maximum(result, circle(center, center, BIG * 0.145))
        outlined = badge in {"check", "x", "plus", "minus", "arrow-right", "arrow-down", "list", "question"}
        start = int(center - size / 2)
        small = shape(badge + "!" * outlined, size)
        result[start:start + size, start:start + size] = np.maximum(result[start:start + size, start:start + size], small)
    return result


def glass(m):
    unit = BIG / 96
    inside = distance_transform_edt(m > 0.5) / unit
    # Thin parts get a thinner edge, or they would have no see-through body left
    slope = gaussian_filter(np.minimum(inside, 9), 1.3 * unit)
    dy, dx = np.gradient(slope)
    steep = np.hypot(dx, dy) + 1e-6
    # Light from the top left, which leaves the glass at the opposite side
    facing = -(dx * -0.55 + dy * -0.83) / steep
    lit = np.where(facing > 0, 0.72 * facing, 0.95 * -facing) ** 1.1

    y = np.linspace(0, 1, BIG)[:, None]
    x = np.linspace(0, 1, BIG)[None, :]
    body = 0.34 + 0.1 * (1 - y)
    # Reflection across the upper part, with a curved lower border
    border = 0.47 + 0.16 * (x - 0.5) ** 2 * 4 - 0.1 * x
    reflection = 0.17 * np.clip((border - y) * 40, 0, 1) * np.clip(inside / 5 - 0.5, 0, 1)
    # Light collects at the bottom
    pool = 0.2 * np.exp(-((x - 0.58) / 0.3) ** 2 - ((y - 0.84) / 0.16) ** 2)
    edge = np.exp(-(np.maximum(inside - 1.1, 0) / 1.9) ** 2) * (0.5 + 0.5 * np.clip(lit, 0, 1))
    alpha = 1 - (1 - body - reflection - pool) * (1 - edge)
    return np.clip(alpha, 0, 1) * m


def render(job):
    spec, files = job
    alpha = glass(mask(spec)).reshape(SIZE, SCALE, SIZE, SCALE).mean((1, 3))
    alpha = np.round(alpha * 63) / 63 * 255
    # White with an alpha palette, much smaller than full color
    image = Image.fromarray(np.round(alpha / 255 * 63).astype("uint8"), "P")
    image.putpalette([255] * 192)
    for file in files:
        path = OUT / file
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(path, optimize=True, transparency=bytes(round(i * 255 / 63) for i in range(64)))


def read_mapping():
    folder = ""
    for line in Path(__file__).with_name("mapping.txt").read_text().splitlines():
        if line.startswith("["):
            folder = line[1:-1]
        elif " = " in line and not line.startswith("#"):
            name, spec = line.split(" = ")
            yield f"{folder}/{name}.png", spec


if __name__ == "__main__":
    jobs, files = {}, []
    for file, spec in read_mapping():
        jobs.setdefault(spec, []).append(file)
        files.append(file)
    with ProcessPoolExecutor() as pool:
        list(pool.map(render, jobs.items()))
    # The client only replaces what is listed here
    (OUT / "files.txt").write_text("\n".join(sorted(files)) + "\n")
    print(len(files), "icons,", len(jobs), "different")
