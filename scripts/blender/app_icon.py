"""App icon for 이왜들: white dumbbell on the app's blue accent gradient.

    Blender -b --factory-startup --python scripts/blender/app_icon.py -- assets

Writes <out>/icon.png (1024 RGB, iOS) and <out>/adaptive-icon.png (1024 RGBA foreground, Android safe zone).
Pure numpy signed-distance shapes, so it needs no add-ons or render engine.
"""
import os
import sys

import bpy
import numpy as np

N = 1024


def rounded_box(x, y, cx, cy, hw, hh, r):
    qx, qy = np.abs(x - cx) - hw + r, np.abs(y - cy) - hh + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def dumbbell(x, y, scale):
    """Signed distance (px) of a horizontal dumbbell centred at the origin."""
    s = scale
    parts = [rounded_box(x, y, 0, 0, 250 * s, 30 * s, 30 * s)]
    for side in (-1, 1):
        parts.append(rounded_box(x, y, side * 168 * s, 0, 46 * s, 178 * s, 40 * s))
        parts.append(rounded_box(x, y, side * 258 * s, 0, 32 * s, 122 * s, 28 * s))
    return np.minimum.reduce(parts)


def coverage(d):
    return np.clip(0.5 - d, 0, 1)


def save(rgba, path, alpha):
    img = bpy.data.images.new('icon', N, N, alpha=alpha)
    img.pixels[:] = np.ascontiguousarray(rgba[::-1]).ravel()  # Blender rows are bottom-up
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def main(out):
    os.makedirs(out, exist_ok=True)
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) + 0.5
    x, y = x - N / 2, y - N / 2
    # background: accent #1E66E0 lifted to the top-left, deepened to the bottom-right
    t = np.clip((x + y) / (N * 1.1) + 0.5, 0, 1)[..., None]
    top, bottom = np.array([0.33, 0.58, 1.0]), np.array([0.06, 0.29, 0.78])
    rgb = top * (1 - t) + bottom * t
    # soft drop shadow, then the white dumbbell
    shadow = np.clip((60 - dumbbell(x, y - 22, 1.0)) / 120, 0, 1) * 0.22
    rgb = rgb * (1 - shadow[..., None])
    mark = coverage(dumbbell(x, y, 1.0))[..., None]
    rgb = rgb * (1 - mark) + np.array([1.0, 1.0, 1.0]) * mark
    save(np.concatenate([rgb, np.ones((N, N, 1))], 2), f'{out}/icon.png', alpha=False)
    # Android adaptive foreground: same mark inside the 66% safe zone, transparent around it
    fg = coverage(dumbbell(x, y, 0.62))[..., None]
    save(np.concatenate([np.ones((N, N, 3)), fg], 2), f'{out}/adaptive-icon.png', alpha=True)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1])
