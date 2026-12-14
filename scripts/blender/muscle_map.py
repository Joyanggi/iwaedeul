"""Muscle-map layers for src/home/MuscleMap.tsx and src/ui/PartIcon.tsx, baked from the flat paths in
body-highlighter/{front,back}.svg (MIT).

    Blender -b --factory-startup --python scripts/blender/muscle_map.py -- assets/muscle-map

Every SVG path is a flat fill (picture B (flat + bleed), chosen 2026-12-14; docs/PLAN-v2.9.md section 22): no bevel, no
light, so there is no shade or light layer. Per view (front, back) it writes white PNGs whose alpha carries the
information, so the app can tint them:
  <view>-body.png             flat silhouette (all pieces; the gaps between them stay and draw the muscle lines)
  <view>-<region>.png         hard mask per muscle region (the path id prefix, see the SVG header), plus upperChest and
                              shoulders cut from the chest and deltoid masks — PartIcon
  <view>-<region>-glow.png    max(mask, blur(mask) * GAIN) clipped to body: solid inside the region, a soft bleed of
                              about one GLOW outside it — the map
Layering tint(body) -> tint(glow) gives the map with plain RN Images.
"""
import os
import sys

import bpy
import numpy as np
from mathutils import Vector as V

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layers import pixels, save_alpha

SVG_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body-highlighter')
W, H = 480, 954                 # viewBox 644x1280 at the old 480 px width
K = 0.0254 / 90                 # the SVG importer maps 1 unit to 1/90 inch
SCALE = 5.0                     # about 1.8 m tall, so the light sizes below make sense
SIDE_DELT = 0.4                 # generic shoulders = outer 40% of each deltoid (side delt)
UPPER_CHEST = 0.376             # upper chest = top 37.6% of the chest mask (the cut the draft used, y < 362)
GLOW = 16.0                     # px blur of the bleed: about 5.5 pt on the 170 pt wide figure
GAIN = 1.7                      # the blur reaches full strength a little inside the edge and fades out over about one GLOW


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


def camera(obs):
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    lo = V([min((o.matrix_world @ V(c))[i] for o in obs for c in o.bound_box) for i in range(3)])
    hi = V([max((o.matrix_world @ V(c))[i] for o in obs for c in o.bound_box) for i in range(3)])
    centre = (lo + hi) / 2
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 1280 * K * SCALE  # frame height = viewBox height
    cam.location = (centre.x, centre.y, 3)
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.render.film_transparent = True
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.view_settings.view_transform = 'Standard'
    return centre


def emission(name, value):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    em = nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (value, value, value, 1)
    m.node_tree.links.new(em.outputs[0], nodes['Material Output'].inputs['Surface'])
    return m


def masks(obs, path):
    """Each region's pieces in white emission, the rest black, so overlaps are respected."""
    scene = bpy.context.scene
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    white, black = emission('w', 1.0), emission('b', 0.0)
    skin = obs[0].data.materials[0]
    out = {}
    for region in sorted({o.name.split('__')[0] for o in obs} - {'base'}):
        for o in obs:
            o.data.materials[0] = white if o.name.split('__')[0] == region else black
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        px = pixels(path)
        mask = px[..., 0] * px[..., 3]
        mask[mask < 0.05] = 0  # sampling noise far from the region
        out[region] = mask
    for o in obs:
        o.data.materials[0] = skin
    return out


def side_delts(delts):
    """Generic 'shoulders' = the outer SIDE_DELT of each deltoid (the side delt), drawn over the front/rear layer
    like the upper chest, so 어깨 and 후면/전면 어깨 levels show together."""
    out = np.zeros_like(delts)
    for half in (slice(0, W // 2), slice(W // 2, W)):
        cols = np.where(delts[:, half].max(axis=0) > 0.5)[0]
        if not cols.size:
            continue
        lo, hi = cols.min(), cols.max()
        cut = lo + SIDE_DELT * (hi - lo) if half.start == 0 else hi - SIDE_DELT * (hi - lo)
        keep = np.arange(half.start, half.stop) - half.start
        keep = keep < cut if half.start == 0 else keep > cut
        out[:, half] = delts[:, half] * keep
    return out


def main(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    for name in os.listdir(out_dir):  # layers this run no longer makes (shade, light) must not linger
        if name.endswith('.png') and name.split('-')[0] in ('front', 'back'):
            os.remove(os.path.join(out_dir, name))
    tmp = bpy.app.tempdir
    for view in ('front', 'back'):
        obs = load_flat(view)
        camera(obs)
        regions = cut_regions(masks(obs, f'{tmp}/mask.png'))
        bpy.context.scene.render.filepath = f'{tmp}/body.png'
        bpy.ops.render.render(write_still=True)
        body = pixels(f'{tmp}/body.png')[..., 3]
        save_alpha(body, f'{out_dir}/{view}-body.png')
        for region, mask in regions.items():
            # solid inside the region (a thin muscle must read as dark as a thick one), bleeding outward only
            glow = np.maximum(mask, np.clip(blur(mask, GLOW) * GAIN, 0, 1)) * body
            inside = glow[mask > 0.9].mean()
            assert inside > 0.95, f'{view}-{region}: bleed is not solid inside the region ({inside:.2f})'
            print(f'inside {view}-{region} {inside:.3f}')
            save_alpha(mask, f'{out_dir}/{view}-{region}.png')
            save_alpha(glow, f'{out_dir}/{view}-{region}-glow.png')


def cut_regions(regions):
    """Adds upperChest (top of the chest mask) and shoulders (side delts) to the region masks."""
    if 'chest' in regions:
        rows = np.where(regions['chest'].max(axis=1) > 0.5)[0]
        top, bottom = rows.max(), rows.min()  # Blender rows run bottom-up
        upper = regions['chest'].copy()
        upper[:int(top - UPPER_CHEST * (top - bottom))] = 0
        regions['upperChest'] = upper
    for delt in ('frontShoulders', 'rearShoulders'):
        if delt in regions:
            regions['shoulders'] = side_delts(regions[delt])
    return regions


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1])
