"""Muscle-map layers for src/home/MuscleMap.tsx, baked from the flat paths in body-highlighter/{front,back}.svg (MIT).

    Blender -b --factory-startup --python scripts/blender/muscle_map.py -- assets/muscle-map

Every SVG path becomes its own curve, extruded with a rounded bevel, so each muscle piece reads as a raised tile lit
from the upper left (picture B1, chosen by the owner 2026-12-10; docs/DEV-RECORD-v2.8.md). Per view (front, back) it writes white PNGs whose
alpha carries the information, so the app can tint them:
  <view>-body.png     silhouette (all pieces; the gaps between them stay transparent)
  <view>-<region>.png one mask per muscle region (the path id prefix, see the SVG header), plus upperChest and
                      shoulders cut from the chest and deltoid masks
  <view>-shade.png    where the lit render is darker than the reference tone (drawn black on top)
  <view>-light.png    where it is brighter (drawn white on top)
Layering tint(body) -> tint(regions) -> shade -> light gives a shaded heat map with plain RN Images.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector as V

SVG_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body-highlighter')
W, H = 480, 954                 # viewBox 644x1280 at the old 480 px width
K = 0.0254 / 90                 # the SVG importer maps 1 unit to 1/90 inch
SCALE = 5.0                     # about 1.8 m tall, so the light sizes below make sense
BEVEL, EXTRUDE = 4.0, 2.0       # in SVG units
BEVEL_SHARE = 0.3               # bevel at most this share of a piece's mean width
MERGE = 2.0                     # SVG units: shorter path segments are merged away
CORNER = 2.0                    # handle length cap on smoothed sharp corners, in bevels
SIDE_DELT = 0.4                 # generic shoulders = outer 40% of each deltoid (side delt)
UPPER_CHEST = 0.376             # upper chest = top 37.6% of the chest mask (the cut the draft used, y < 362)


def pixels(path):
    img = bpy.data.images.load(path)
    a = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)
    bpy.data.images.remove(img)
    return a


def save_alpha(alpha, path, white=True, steps=64):
    """Alpha rounded to `steps` levels: invisible after tinting, and the PNGs compress to about a third."""
    rgba = np.zeros((H, W, 4), dtype=np.float32)
    rgba[..., :3] = 1.0 if white else 0.0
    rgba[..., 3] = np.round(np.clip(alpha, 0, 1) * steps) / steps
    img = bpy.data.images.new('out', W, H, alpha=True)
    img.pixels[:] = rgba.ravel()
    scene = bpy.context.scene
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 100
    img.save_render(path, scene=scene)
    bpy.data.images.remove(img)


def mean_width(curve):
    """2 * area / perimeter of the control polygon: the width of a strip, the radius-ish of a blob."""
    area = perimeter = 0.0
    for spline in curve.splines:
        pts = [p.co.xy for p in spline.bezier_points] or [p.co.xy for p in spline.points]
        for a, b in zip(pts, pts[1:] + pts[:1]):
            area += a.x * b.y - b.x * a.y
            perimeter += (b - a).length
    return abs(area) / max(perimeter, 1e-9)


def merge_short_segments(curve, eps):
    """The source paths have many sub-unit segments (tiny rounded corners). The bevel offset turns them inside out
    (dark dots, broken fills), so a run of points closer than eps collapses into its first point, which keeps the
    run's incoming and outgoing handles: the outline moves by less than eps."""
    for old in list(curve.splines):
        keep = []  # [co, handle_left, handle_right]
        for p in old.bezier_points:
            if keep and (p.co - keep[-1][0]).length < eps:
                keep[-1][2] = p.handle_right.copy()
            else:
                keep.append([p.co.copy(), p.handle_left.copy(), p.handle_right.copy()])
        if len(keep) > 3 and (keep[-1][0] - keep[0][0]).length < eps:  # the closing point
            keep[0][1] = keep.pop()[1]
        if len(keep) == len(old.bezier_points) or len(keep) < 3:
            continue
        new = curve.splines.new('BEZIER')
        new.bezier_points.add(len(keep) - 1)
        for q, (co, left, right) in zip(new.bezier_points, keep):
            q.handle_left_type = q.handle_right_type = 'FREE'
            q.co, q.handle_left, q.handle_right = co, left, right
        new.use_cyclic_u = old.use_cyclic_u
        curve.splines.remove(old)


def smooth_corners(curve, cap, limit=math.radians(15)):
    """A sharp corner is a zero-radius bend, and the inward bevel offset folds over it (a dark dot). Sharp points get
    smooth (AUTO) handles, cut to `cap` so the outline only rounds the corner instead of bulging the whole side."""
    for spline in curve.splines:
        pts = spline.bezier_points
        sharp = []
        for i, p in enumerate(pts):
            into = p.co - p.handle_left if (p.co - p.handle_left).length > 1e-9 else p.co - pts[i - 1].co
            out = p.handle_right - p.co if (p.handle_right - p.co).length > 1e-9 else pts[(i + 1) % len(pts)].co - p.co
            if into.length > 1e-9 and out.length > 1e-9 and into.angle(out) > limit:
                sharp.append(p)
        for p in pts:  # a zero-length handle leaves the tangent undefined at that end: point it at the neighbour
            if (p.handle_left - p.co).length < 1e-9:
                p.handle_left_type = 'VECTOR'
            if (p.handle_right - p.co).length < 1e-9:
                p.handle_right_type = 'VECTOR'
        for p in sharp:
            p.handle_left_type = p.handle_right_type = 'AUTO'
        for p in sharp:
            left, right = p.handle_left - p.co, p.handle_right - p.co
            p.handle_left_type = p.handle_right_type = 'FREE'
            p.handle_left = p.co + left.normalized() * min(left.length, cap)
            p.handle_right = p.co + right.normalized() * min(right.length, cap)


def load_view(view):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_curve.svg(filepath=f'{SVG_DIR}/{view}.svg')
    obs = [o for o in bpy.data.objects if o.type == 'CURVE']
    mat = bpy.data.materials.new('skin')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
    bsdf.inputs['Roughness'].default_value = 0.55
    for i, o in enumerate(obs):
        c = o.data
        # A bevel wider than the piece turns the inward offset inside out: black dots and white wedges on the thin
        # pieces (back of the neck, triceps tips). Thin pieces get a thinner bevel instead.
        bevel = min(BEVEL * K, BEVEL_SHARE * mean_width(c))
        merge_short_segments(c, MERGE * K)
        smooth_corners(c, CORNER * bevel)
        c.dimensions = '2D'
        c.fill_mode = 'BOTH'
        c.extrude = EXTRUDE * K
        c.bevel_depth = bevel
        c.bevel_resolution = 6
        c.offset = -bevel  # pull the outline in by as much as the bevel grows it, so the gaps stay
        c.materials.clear()
        c.materials.append(mat)
        o.scale = (SCALE,) * 3
        o.location = o.location * SCALE
        # Thin pieces have a lower top (smaller bevel): lift every top to the same height, then later paths sit on top
        # (SVG paint order). Without it overlaps (hair over head) speckle or the thin piece hides under the thick one.
        o.location.z += (BEVEL * K - bevel) * SCALE + i * 1e-4
    assert obs, f'no paths in {view}.svg'
    return obs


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


def lit(centre, path):
    scene = bpy.context.scene
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.32, 0.33, 0.35, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.25
    scene.world = world
    for name, off, energy, size in (('key', (-2.0, 2.6, 3.0), 90, 2.4), ('fill', (2.6, 0.6, 2.0), 30, 3.0)):
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, 'AREA'))
        light.data.energy, light.data.size = energy, size
        light.location = centre + V(off)
        light.rotation_euler = (centre - light.location).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(light)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return pixels(path)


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
    for name in os.listdir(out_dir):  # layers this run no longer makes must not linger
        if name.endswith('.png') and name.split('-')[0] in ('front', 'back'):
            os.remove(os.path.join(out_dir, name))
    tmp = bpy.app.tempdir
    for view in ('front', 'back'):
        obs = load_view(view)
        centre = camera(obs)
        regions = masks(obs, f'{tmp}/mask.png')
        px = lit(centre, f'{tmp}/lit.png')
        alpha = px[..., 3]
        lum = px[..., :3] @ np.array([0.2126, 0.7152, 0.0722])  # loaded PNGs are straight alpha: no division
        ref = np.percentile(lum[alpha > 0.9], 70)
        save_alpha(alpha, f'{out_dir}/{view}-body.png')
        save_alpha(np.clip((ref - lum) / ref * 1.7, 0, 0.8) * alpha, f'{out_dir}/{view}-shade.png', white=False)
        save_alpha(np.clip((lum - ref) / (1 - ref), 0, 0.6) * alpha, f'{out_dir}/{view}-light.png')
        if 'chest' in regions:
            rows = np.where(regions['chest'].max(axis=1) > 0.5)[0]
            top, bottom = rows.max(), rows.min()  # Blender rows run bottom-up
            upper = regions['chest'].copy()
            upper[:int(top - UPPER_CHEST * (top - bottom))] = 0
            regions['upperChest'] = upper
        for delt in ('frontShoulders', 'rearShoulders'):
            if delt in regions:
                regions['shoulders'] = side_delts(regions[delt])
        for region, mask in regions.items():
            save_alpha(mask, f'{out_dir}/{view}-{region}.png')


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1])
