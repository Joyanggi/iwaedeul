"""Mascot 번쩍이 (kettlebell, v2.9 A안) in three poses — PLAN v2.9 4.1.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/mascot.py -- assets

Writes 1024x1024 RGBA PNGs (transparent, no outline, one image for light and dark):
  mascot.png        base pose (empty states, first run, today-tab bubble)
  mascot-best.png   cheer: arms up and out, smiling eyes, open mouth (finish screen)
  mascot-level.png  flex: right arm curled, right-eye wink, open mouth (level-up card)
The shapes are the A안 SVG (viewBox 200, `bell()` in the design mock) read verbatim below; poses change only arms,
eyes and mouth. Pure numpy signed-distance shapes like app_icon.py (which imports `layers`/`paint`), no add-ons.
"""
import math
import os
import re
import sys

import bpy
import numpy as np

N = 1024
UNIT = N / 200  # px per SVG unit

COLOR = {'body': '#2763EE', 'limb': '#1F55D6', 'shoe': '#FFC233', 'ink': '#14161B', 'tongue': '#EE4F78'}
# iOS tinted icon / Android themed icon (4.1): same shape, greys instead of colours
MONO = {'body': '#EDEDED', 'limb': '#CFCFCF', 'shoe': '#B8B8B8', 'ink': '#1A1A1A', 'tongue': '#8A8A8A'}

HANDLE = 'M64 96 V74 a36 36 0 0 1 72 0 V96'
BODY = 'M100 76 c34 0 60 24 60 58 c0 20 -10 32 -24 32 h-72 c-14 0 -24 -12 -24 -32 c0 -34 26 -58 60 -58z'
SHINE = 'M60 106 a46 46 0 0 1 30 -22'
SMILE = 'M91 140 q9 8 18 0'
OPEN_MOUTH = 'M90 137 h20 a10 10 0 0 1 -20 0z'
TONGUE = 'M95 143 a5 4 0 0 1 10 0 a10 10 0 0 1 -10 0z'
HAPPY_EYES = ('M74.5 126 q7.5 -12 15 0', 'M110.5 126 q7.5 -12 15 0')
WINK = 'M110.5 125 q7.5 -9 15 0'
POSES = {'base': 'mascot.png', 'cheer': 'mascot-best.png', 'level': 'mascot-level.png'}


def hex_rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)


def rounded_box(x, y, cx, cy, hw, hh, r):
    qx, qy = np.abs(x - cx) - hw + r, np.abs(y - cy) - hh + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def rect(x, y, rx, ry, w, h, r, rot=None):
    """SVG <rect x y width height rx> with an optional rotate(deg cx cy)."""
    if rot:
        a, ox, oy = math.radians(rot[0]), rot[1], rot[2]
        x, y = ox + (x - ox) * math.cos(a) + (y - oy) * math.sin(a), oy - (x - ox) * math.sin(a) + (y - oy) * math.cos(a)
    return rounded_box(x, y, rx + w / 2, ry + h / 2, w / 2, h / 2, r)


def circle(x, y, cx, cy, r):
    return np.hypot(x - cx, y - cy) - r


def ellipse(x, y, cx, cy, rx, ry):
    """Distance to an ellipse, first-order (exact enough within a pixel of the edge, which is all coverage needs)."""
    u, v = (x - cx) / rx, (y - cy) / ry
    f = np.hypot(u, v)
    g = np.hypot(u / rx, v / ry)
    return np.where(f < 1e-3, -min(rx, ry), (f - 1) * f / np.maximum(g, 1e-6))  # 0/0 at the centre


def arc(p0, p1, rx, ry, large, sweep, steps):
    """Points of an SVG elliptical arc (no x-axis rotation), SVG 1.1 F.6.5 endpoint-to-centre conversion."""
    hx, hy = (p0 - p1) / 2
    lam = (hx / rx) ** 2 + (hy / ry) ** 2
    if lam > 1:
        rx, ry = rx * math.sqrt(lam), ry * math.sqrt(lam)
    den = (rx * hy) ** 2 + (ry * hx) ** 2
    co = math.sqrt(max(0.0, ((rx * ry) ** 2 - den) / den)) * (-1 if large == sweep else 1)
    cx, cy = co * rx * hy / ry, -co * ry * hx / rx
    t0 = math.atan2((hy - cy) / ry, (hx - cx) / rx)
    dt = math.atan2((-hy - cy) / ry, (-hx - cx) / rx) - t0
    if sweep and dt < 0:
        dt += 2 * math.pi
    if not sweep and dt > 0:
        dt -= 2 * math.pi
    t = t0 + dt * np.linspace(0, 1, steps + 1)[1:]
    mid = (p0 + p1) / 2
    return np.stack([mid[0] + cx + rx * np.cos(t), mid[1] + cy + ry * np.sin(t)], 1)


def flatten(d, steps=48):
    """Polyline of a one-subpath SVG path (M H V C Q A Z, absolute or relative — what the mock uses)."""
    assert d.upper().count('M') == 1, 'one subpath only: Z closes to the first point'
    toks = re.findall(r'[A-Za-z]|-?\d*\.?\d+', d)
    pts, p, i, cmd = [], np.zeros(2), 0, ''
    t = np.linspace(0, 1, steps + 1)[1:, None]
    while i < len(toks):
        if toks[i].isalpha():
            cmd = toks[i]
            i += 1
        c, rel = cmd.upper(), cmd.islower()
        n = {'M': 2, 'H': 1, 'V': 1, 'C': 6, 'Q': 4, 'A': 7, 'Z': 0}[c]
        v = np.array([float(s) for s in toks[i:i + n]])
        i += n
        if c == 'Z':
            pts.append(pts[0][:1])
            continue
        if c == 'M':
            p = v + p * rel
            pts.append(p[None])
            continue
        if c in 'HV':
            k = 'HV'.index(c)
            q = p.copy()
            q[k] = v[0] + p[k] * rel
            new = q[None]
        elif c == 'A':
            new = arc(p, v[5:] + p * rel, v[0], v[1], int(v[3]), int(v[4]), steps)
        else:
            cp = v.reshape(-1, 2) + p * rel
            if c == 'C':
                new = (1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * cp[0] + 3 * (1 - t) * t ** 2 * cp[1] + t ** 3 * cp[2]
            else:
                new = (1 - t) ** 2 * p + 2 * (1 - t) * t * cp[0] + t ** 2 * cp[1]
        pts.append(new)
        p = new[-1]
    return np.concatenate(pts)


def polyline(x, y, pts):
    """Unsigned distance to a polyline, plus even-odd inside (for closed paths)."""
    d = np.full(x.shape, np.inf, np.float32)
    inside = np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        dx, dy = bx - ax, by - ay
        s = np.clip(((x - ax) * dx + (y - ay) * dy) / max(dx * dx + dy * dy, 1e-12), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - s * dx, y - ay - s * dy))
        if ay != by:
            cross = ((ay > y) != (by > y)) & (x < ax + (y - ay) * dx / dy)
            inside ^= cross
    return d, inside


def fill(x, y, d):
    dist, inside = polyline(x, y, flatten(d))
    return np.where(inside, -dist, dist)


def stroke(x, y, d, width):
    return polyline(x, y, flatten(d))[0] - width / 2


def shapes(x, y, pose):
    """(paint role, opacity, signed distance in SVG units) back to front, as the mock's SVG paints them."""
    cheer, flex = pose == 'cheer', pose == 'level'
    if cheer:
        arms = [rect(x, y, 16, 95, 34, 18, 9, (40, 50, 104)), rect(x, y, 150, 95, 34, 18, 9, (-40, 150, 104))]
    else:
        arms = [rect(x, y, 22, 112, 30, 18, 9, (-30, 37, 121))]
        arms += [rect(x, y, 148, 112, 30, 18, 9), rect(x, y, 160, 80, 18, 44, 9), circle(x, y, 169, 82, 10)] if flex \
            else [rect(x, y, 148, 112, 30, 18, 9, (30, 163, 121))]
    open_eye = [('ink', 1, ellipse(x, y, 82, 124, 7.5, 10.5)), ('white', 1, circle(x, y, 85, 119, 2.8))]
    right_eye = [('ink', 1, ellipse(x, y, 118, 124, 7.5, 10.5)), ('white', 1, circle(x, y, 121, 119, 2.8))]
    if cheer:
        eyes = [('ink', 1, stroke(x, y, e, 5.5)) for e in HAPPY_EYES]
    else:
        eyes = open_eye + ([('ink', 1, stroke(x, y, WINK, 5.5))] if flex else right_eye)
    mouth = [('ink', 1, fill(x, y, OPEN_MOUTH)), ('tongue', 1, fill(x, y, TONGUE))] if cheer or flex \
        else [('ink', 1, stroke(x, y, SMILE, 5))]
    return [
        ('body', 1, stroke(x, y, HANDLE, 22)),
        ('limb', 1, rect(x, y, 66, 160, 20, 22, 10)), ('limb', 1, rect(x, y, 114, 160, 20, 22, 10)),
        ('shoe', 1, rect(x, y, 58, 172, 34, 16, 8)), ('shoe', 1, rect(x, y, 108, 172, 34, 16, 8)),
        *[('limb', 1, a) for a in arms],
        ('body', 1, fill(x, y, BODY)),
        ('white', 'shine', stroke(x, y, SHINE, 7)),
        *eyes, *mouth,
    ]


def layers(pose, scale=UNIT, origin=(0.0, 0.0), n=N):
    """Coverage of each painted shape on an n-px canvas where SVG point (u, v) lands at origin + scale * (u, v)."""
    py, px = np.mgrid[0:n, 0:n].astype(np.float32) + 0.5
    x, y = (px - origin[0]) / scale, (py - origin[1]) / scale
    return [(role, op, np.clip(0.5 - d * scale, 0, 1)) for role, op, d in shapes(x, y, pose)]


def paint(lay, palette=None):
    """Straight-alpha RGBA (top-down rows) of the layers composited with `palette` (COLOR or MONO)."""
    palette = palette or COLOR
    mono = palette is MONO
    n = lay[0][2].shape[0]
    rgb, alpha = np.zeros((n, n, 3), np.float32), np.zeros((n, n), np.float32)
    for role, op, cov in lay:
        col = np.ones(3, np.float32) if role == 'white' else hex_rgb(palette[role])
        a = cov * ((0.6 if mono else 0.35) if op == 'shine' else op)
        rgb = rgb * (1 - a[..., None]) + col * a[..., None]  # premultiplied "over"
        alpha = alpha * (1 - a) + a
    return np.concatenate([rgb / np.maximum(alpha, 1e-6)[..., None], alpha[..., None]], 2)


def save(rgba, path, alpha):
    """Top-down float RGBA (straight alpha) to an 8-bit PNG; RGB without an alpha channel when `alpha` is False."""
    h, w = rgba.shape[:2]
    img = bpy.data.images.new('out', w, h, alpha=alpha)
    img.pixels[:] = np.ascontiguousarray(rgba[::-1]).ravel()  # Blender rows are bottom-up
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def self_check():
    """The shared shape code against hand-worked numbers: arc centre, path ends, polygon inside."""
    pts = arc(np.array([60.0, 106]), np.array([90.0, 84]), 46, 46, 0, 1, 8)
    assert np.allclose(pts[-1], [90, 84]) and abs(np.hypot(*(pts[3] - [99.88, 128.93])) - 46) < 0.05, pts
    handle = flatten(HANDLE)
    assert np.allclose(handle[[0, -1]], [[64, 96], [136, 96]]) and abs(handle[:, 1].min() - 38) < 0.01
    body = fill(np.array([100.0, 100, 30]), np.array([130.0, 77, 130]), BODY)
    assert body[0] < -20 and abs(body[1] + 1) < 0.01 and body[2] > 9, body
    assert ellipse(np.array([89.5]), np.array([124.0]), 82, 124, 7.5, 10.5)[0] == 0


def main(out):
    self_check()
    os.makedirs(out, exist_ok=True)
    for pose, name in POSES.items():
        save(paint(layers(pose)), f'{out}/{name}', alpha=True)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1])
