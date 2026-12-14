"""Flat muscle-map layers for issue #141 (docs/PLAN-v2.9.md section 22), from the same body-highlighter paths (MIT).

    Blender -b --factory-startup --python scripts/blender/muscle_map_flat.py -- <out_dir>

muscle_map.py extrudes and bevels every path (B1). Here every path is a flat fill, so the layers are plain shapes and
there is no shade or light layer. Per view (front, back) it writes white PNGs whose alpha is the information; the app
tints them like today (tint(body) -> tint(regions)):
  <view>-body.png            flat silhouette; the gaps between pieces stay (pictures A, B)
  <view>-silhouette.png      gaps closed and holes filled: only the outline is left (picture C)
  <view>-<region>.png        hard mask per region, plus upperChest and shoulders (picture A; PartIcon in all pictures)
  <view>-<region>-glow.png   the mask blurred (thermal bleed) and clipped to body (picture B)
  <view>-<region>-glowS.png  the same clipped to silhouette (picture C)
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layers import pixels, save_alpha
from muscle_map import SCALE, SVG_DIR, camera, cut_regions, emission, masks

CLOSE = 3.0   # px: grow then shrink by about 2 * CLOSE, so gaps up to about 12 px close (all inside a limb, fingers)
GLOW = 16.0   # px blur of the thermal bleed: about 5.5 pt on the 170 pt wide figure
GAIN = 1.7    # the bleed stays solid inside the region and fades out over about one GLOW outside it


def load_flat(view):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_curve.svg(filepath=f'{SVG_DIR}/{view}.svg')
    obs = [o for o in bpy.data.objects if o.type == 'CURVE']
    assert obs, f'no paths in {view}.svg'
    white = emission('flat', 1.0)
    for i, o in enumerate(obs):
        o.data.dimensions = '2D'
        o.data.fill_mode = 'BOTH'
        o.data.materials.clear()
        o.data.materials.append(white)
        o.scale = (SCALE,) * 3
        o.location = o.location * SCALE
        o.location.z += i * 1e-4  # later paths on top (SVG paint order)
    return obs


def blur(a, sigma):
    """Separable Gaussian blur with zero padding (the canvas edge is empty anyway)."""
    r = int(3 * sigma)
    k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * sigma * sigma))
    k /= k.sum()
    for axis in (0, 1):
        pad = np.pad(a, [(r, r) if i == axis else (0, 0) for i in (0, 1)])
        n = a.shape[axis]
        a = sum(w * pad.take(range(i, i + n), axis=axis) for i, w in enumerate(k))
    return a


def smoothstep(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def close(alpha, sigma):
    """Morphological closing with a Gaussian disk: grow by about 2 sigma (blur > 2 %), shrink back by the same
    (blur > 98 %, a 1 px soft edge). Straight outlines stay where they were; gaps narrower than about 4 sigma fill."""
    grown = (blur(alpha, sigma) > 0.02).astype(np.float32)
    return np.maximum(smoothstep(0.96, 0.99, blur(grown, sigma)), alpha)


def grow1(mask):
    """One pixel wider (4-neighbour)."""
    out = mask.copy()
    out[1:] |= mask[:-1]
    out[:-1] |= mask[1:]
    out[:, 1:] |= mask[:, :-1]
    out[:, :-1] |= mask[:, 1:]
    return out


def fill_holes(alpha):
    """What the outside cannot reach becomes solid body: gaps the closing left enclosed (between the pecs, at the knees)
    and half-filled specks. Flood fill from the canvas edge through the empty (< 50 %) pixels; the outline's soft edge
    is the one-pixel rim next to what the fill reached, and keeps its alpha."""
    empty = alpha < 0.5
    out = np.zeros_like(empty)
    out[0], out[-1], out[:, 0], out[:, -1] = empty[0], empty[-1], empty[:, 0], empty[:, -1]
    while True:
        grown = grow1(out) & empty
        if (grown == out).all():
            break
        out = grown
    return np.where(grow1(out), alpha, 1.0)


def main(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    tmp = bpy.app.tempdir
    for view in ('front', 'back'):
        obs = load_flat(view)
        camera(obs)
        regions = cut_regions(masks(obs, f'{tmp}/mask.png'))
        bpy.context.scene.render.filepath = f'{tmp}/body.png'
        bpy.ops.render.render(write_still=True)
        body = pixels(f'{tmp}/body.png')[..., 3]
        silhouette = fill_holes(close(body, CLOSE))
        # self-check: the outline barely moves (straight edges return), only gaps fill — area grows a little, not a lot
        assert 1 < (silhouette > 0.5).sum() / (body > 0.5).sum() < 1.45, 'closing moved the outline'
        save_alpha(body, f'{out_dir}/{view}-body.png')
        save_alpha(silhouette, f'{out_dir}/{view}-silhouette.png')
        for region, mask in regions.items():
            glow = np.clip(blur(mask, GLOW) * GAIN, 0, 1)
            save_alpha(mask, f'{out_dir}/{view}-{region}.png')
            save_alpha(glow * body, f'{out_dir}/{view}-{region}-glow.png')
            save_alpha(glow * silhouette, f'{out_dir}/{view}-{region}-glowS.png')


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1])
