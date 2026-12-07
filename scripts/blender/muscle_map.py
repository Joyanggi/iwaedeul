"""Weekly muscle-map layers for src/home/MuscleVolumeMap.tsx, rendered from the figure in figure.py.

    Blender -b --factory-startup --python scripts/blender/muscle_map.py -- <bundle.blend> assets/muscle-map

Per view (front, back) it writes white PNGs whose alpha carries the information, so the app can tint them:
  <view>-body.png    silhouette
  <view>-<region>.png one mask per muscle region (occlusion respected)
  <view>-shade.png   where the lit render is darker than the reference tone (drawn black on top)
  <view>-light.png   where it is brighter (drawn white on top)
Layering tint(body) -> tint(regions) -> shade -> light gives a shaded 3D heat map with plain RN Images.
"""
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import figure as F  # noqa: E402

W, H = 480, 864
VIEWS = {'front': (0, -6, 0.85), 'back': (0, 6, 0.85)}


def pixels(path):
    img = bpy.data.images.load(path)
    a = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)
    bpy.data.images.remove(img)
    return a


def save_alpha(alpha, path, white=True):
    rgba = np.zeros((H, W, 4), dtype=np.float32)
    rgba[..., :3] = 1.0 if white else 0.0
    rgba[..., 3] = np.clip(alpha, 0, 1)
    img = bpy.data.images.new('out', W, H, alpha=True)
    img.pixels[:] = rgba.ravel()
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def soften(mask, passes=3):
    """3x3 box blur a few times: hides the staircase from whole-face region assignment."""
    for _ in range(passes):
        mask = sum(np.roll(np.roll(mask, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9
    return mask


def emission_only(mats, lit):
    """Turn every material into flat white (lit regions) or black emission."""
    for name, m in mats.items():
        nodes, links = m.node_tree.nodes, m.node_tree.links
        out = nodes['Material Output']
        em = nodes.get('mask') or nodes.new('ShaderNodeEmission')
        em.name = 'mask'
        em.inputs['Strength'].default_value = 1.0
        em.inputs['Color'].default_value = (1, 1, 1, 1) if name in lit else (0, 0, 0, 1)
        links.new(em.outputs[0], out.inputs['Surface'])


def main(bundle, out_dir):
    _, mats = F.build(bundle)
    scene = bpy.context.scene
    F.studio(48)
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.view_settings.view_transform = 'Standard'
    cam = F.camera(1.86)
    tmp = bpy.app.tempdir
    os.makedirs(out_dir, exist_ok=True)
    # 1. lit render -> shading layers
    for view, loc in VIEWS.items():
        F.aim(cam, loc, (0, 0, 0.85))
        scene.render.filepath = f'{tmp}/lit-{view}.png'
        bpy.ops.render.render(write_still=True)
        px = pixels(scene.render.filepath)
        alpha = px[..., 3]
        lum = (px[..., :3] @ np.array([0.2126, 0.7152, 0.0722])) / np.maximum(alpha, 1e-4)
        ref = np.percentile(lum[alpha > 0.9], 85)
        save_alpha(alpha, f'{out_dir}/{view}-body.png')
        save_alpha(np.clip((ref - lum) / ref * 1.7, 0, 0.8) * alpha, f'{out_dir}/{view}-shade.png', white=False)
        save_alpha(np.clip((lum - ref) / (1 - ref), 0, 0.6) * alpha, f'{out_dir}/{view}-light.png')
    # 2. flat masks per region
    scene.cycles.samples = 6
    scene.cycles.use_denoising = False
    for region in F.REGIONS[1:]:
        emission_only(mats, {region})
        for view, loc in VIEWS.items():
            F.aim(cam, loc, (0, 0, 0.85))
            scene.render.filepath = f'{tmp}/mask.png'
            bpy.ops.render.render(write_still=True)
            px = pixels(scene.render.filepath)
            mask = soften(px[..., 0] * px[..., 3])
            path = f'{out_dir}/{view}-{region}.png'
            if mask.sum() > 150:
                save_alpha(mask, path)
            elif os.path.exists(path):
                os.remove(path)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    main(argv[0], argv[1])
