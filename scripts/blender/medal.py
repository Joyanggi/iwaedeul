"""Medal layers for the GR4 medal (PLAN v2.8 GR6), baked from a disc mesh this script builds (no outside model).

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/medal.py -- assets/medal
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/medal.py -- assets/medal shield

The optional shape (PLAN v2.9 DS11: one per medal group) is circle (default), shield, rounded or wave. A shape other
than circle writes face-{shape}.png, shade-{shape}.png and light-{shape}.png; the ribbon is shared, so only circle
writes it. The same rim profile is laid out along each shape's outline, so all shapes shade alike.

Writes 512x512 PNGs whose alpha carries the information, so the app can tint them (same scheme as muscle_map.py):
  ribbon.png  the two crossed straps above the medal (white; tinted with the medal kind's colour, not drawn when locked)
  face.png    the medal disc: raised rounded rim around a slightly domed plate (white; tinted with the metal colour)
  shade.png   where the lit metal render is darker than the plate (black, drawn on top of the face)
  light.png   where it is brighter (white, drawn on top; not drawn when locked)
Layering tint(ribbon) -> tint(face) -> shade -> light gives a shaded metal medal with plain RN Images; the app draws
the kind's SF Symbol in the middle of the plate.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layers import pixels, save_alpha

N = 512
PX = N / 2.0                     # px per scene unit: the ortho camera frames 2 units
R = 172 / PX                     # disc radius
CY = (256 - 324) / PX            # disc centre, 324 px from the top
PLATE, RIM = 0.70, 0.76          # plate edge, rim foot (share of R): the slope between them is the inner bevel
SEGMENTS, RINGS = 256, 240


def profile(r):
    """Height (share of R) at radius r (share of R): domed plate, inner bevel, rounded rim, rounded outer edge."""
    if r <= PLATE:
        return 0.045 + 0.02 * (1 - (r / PLATE) ** 2)
    if r <= RIM:  # smoothstep up the inner bevel
        t = (r - PLATE) / (RIM - PLATE)
        return 0.045 + 0.075 * t * t * (3 - 2 * t)
    if r <= 0.95:
        return 0.12 + 0.03 * math.sin(math.pi * (r - RIM) / (0.95 - RIM))
    return 0.12 * math.sqrt(max(0.0, 1 - ((r - 0.95) / 0.05) ** 2))


def shield_outline():
    """(angles, radii) of a shield seen from its centre, y up: flat-ish rounded top (superellipse) and sides that
    curve in to a point at the bottom (a quadratic Bezier meeting the top with the same vertical tangent)."""
    phi = np.linspace(0, math.pi, 400)
    c, s = np.cos(phi), np.sin(phi)
    top = np.stack([0.88 * np.sign(c) * np.abs(c) ** (2 / 4.5), 0.80 * np.abs(s) ** (2 / 4.5)], 1)
    t = np.linspace(0, 1, 400)[:, None]
    p0, p1, p2 = np.array([0.88, 0.0]), np.array([0.88, -0.6]), np.array([0.0, -1.0])
    right = (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2
    pts = np.concatenate([top, right[::-1] * [-1, 1], right])
    ang = np.mod(np.arctan2(pts[:, 1], pts[:, 0]), 2 * math.pi)
    order = np.argsort(ang)
    return ang[order], np.hypot(pts[:, 0], pts[:, 1])[order]


SHIELD = shield_outline()


def outline(shape, a, r):
    """How far out (share of R) the profile point at share r of the way out sits along angle a: 1 for the circle.
    The wave only ripples the outer rim; the other shapes bend the whole medal, so the plate follows the outline."""
    if shape == 'circle':
        return 1.0
    if shape == 'rounded':  # superellipse n=4, scaled so its area is close to the circle's
        return 0.9 * (abs(math.cos(a)) ** 4 + abs(math.sin(a)) ** 4) ** -0.25
    if shape == 'wave':  # 14 scallops on the rim only, smoothstepped in from 80% of the way out
        t = min(1.0, max(0.0, (r - 0.8) / 0.2))
        return 1 - 0.04 * t * t * (3 - 2 * t) * (1 - math.cos(14 * a)) / 2
    if shape == 'shield':
        return float(np.interp(a, *SHIELD, period=2 * math.pi))
    raise ValueError(shape)


def disc(shape):
    radii = np.linspace(0, 1, RINGS + 1)[1:]
    verts = [(0.0, CY, profile(0) * R)]
    for r in radii:
        for k in range(SEGMENTS):
            a = 2 * math.pi * k / SEGMENTS
            o = outline(shape, a, r)
            verts.append((r * o * R * math.cos(a), CY + r * o * R * math.sin(a), profile(r) * R))
    faces = [(0, 1 + (k + 1) % SEGMENTS, 1 + k) for k in range(SEGMENTS)]
    for i in range(RINGS - 1):
        a, b = 1 + i * SEGMENTS, 1 + (i + 1) * SEGMENTS
        faces += [(a + k, a + (k + 1) % SEGMENTS, b + (k + 1) % SEGMENTS, b + k) for k in range(SEGMENTS)]
    mesh = bpy.data.meshes.new('medal')
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    ob = bpy.data.objects.new('medal', mesh)
    bpy.context.scene.collection.objects.link(ob)
    mat = bpy.data.materials.new('metal')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.3
    mesh.materials.append(mat)


def studio():
    """A world brighter toward the upper left (what the bevels reflect) plus a soft key light for the rim highlight."""
    scene = bpy.context.scene
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    nt = world.node_tree
    coord = nt.nodes.new('ShaderNodeTexCoord')
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = (-0.62, 0.62, 0.48)
    ramp = nt.nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = -1, 1
    ramp.inputs['To Min'].default_value, ramp.inputs['To Max'].default_value = 0.08, 1.1
    nt.links.new(coord.outputs['Generated'], dot.inputs[0])
    nt.links.new(dot.outputs['Value'], ramp.inputs['Value'])
    nt.links.new(ramp.outputs['Result'], nt.nodes['Background'].inputs['Strength'])
    scene.world = world
    key = bpy.data.objects.new('key', bpy.data.lights.new('key', 'AREA'))
    key.data.energy, key.data.size = 60, 1.2
    key.location = (-1.6, CY + 1.6, 2.0)
    key.rotation_euler = (Vector((0, CY, 0)) - key.location).to_track_quat('-Z', 'Y').to_euler()  # at the disc centre
    scene.collection.objects.link(key)


def render(path):
    scene = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale = 'ORTHO', 2.0
    cam.location = (0, 0, 3)
    scene.camera = cam
    scene.render.resolution_x = scene.render.resolution_y = N
    scene.render.film_transparent = True
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 128
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'Standard'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return pixels(path)


def strap(x, y, top, bottom, width):
    """Coverage of a straight strap of `width` px from top=(x, y) to bottom=(x, y), cut flat at both ends."""
    (x0, y0), (x1, y1) = top, bottom
    dx, dy = x1 - x0, y1 - y0
    length = math.hypot(dx, dy)
    along = ((x - x0) * dx + (y - y0) * dy) / length
    across = ((x - x0) * dy - (y - y0) * dx) / length
    d = np.maximum(np.abs(across) - width / 2, np.maximum(-along, along - length))
    return np.clip(0.5 - d, 0, 1)


def ribbon():
    """Two straps crossing into a V behind the disc top; a thin gap along the front strap shows which lies on top.
    Rows top-down here, flipped to Blender's bottom-up on return."""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) + 0.5
    back = strap(x, y, (190, -20), (300, 250), 104)
    front = strap(x, y, (322, -20), (212, 250), 104)
    # just outside the front strap's left edge: (52 + 3) px across = 55 * 291.5 / 270 ≈ 59 px along x
    gap = strap(x, y, (322 - 59, -20), (212 - 59, 250), 6)
    return np.maximum(back * (1 - gap), front)[::-1]


def main(out_dir, shape='circle'):
    os.makedirs(out_dir, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    disc(shape)
    studio()
    px = render(f'{bpy.app.tempdir}/medal.png')
    alpha = px[..., 3]
    lum = px[..., :3] @ np.array([0.2126, 0.7152, 0.0722])  # loaded PNGs are straight alpha: no division
    y, x = np.mgrid[0:N, 0:N] + 0.5
    r = np.hypot(x - N / 2, y - (N / 2 + CY * PX)) / (R * PX)  # rows bottom-up: CY is already in that frame
    # the plate centre shows the pure tint; 0.5 * PLATE stays inside every shape's plate (the shield top is at 0.8)
    ref = np.median(lum[(r < 0.5 * PLATE) & (alpha > 0.99)])
    suffix = '' if shape == 'circle' else f'-{shape}'
    names = ['face', 'shade', 'light']
    if shape == 'circle':
        save_alpha(ribbon(), f'{out_dir}/ribbon.png')
        names.insert(0, 'ribbon')
    save_alpha(alpha, f'{out_dir}/face{suffix}.png')
    save_alpha(np.clip((ref - lum) / ref * 1.3, 0, 0.75) * alpha, f'{out_dir}/shade{suffix}.png', white=False)
    save_alpha(np.clip((lum - ref) / (1 - ref) * 1.2, 0, 0.85) * alpha, f'{out_dir}/light{suffix}.png')
    for name in names:  # PLAN GR6: each layer at most 100 KB
        path = f'{out_dir}/{name}{"" if name == "ribbon" else suffix}.png'
        assert os.path.getsize(path) <= 100_000, f'{path} is {os.path.getsize(path)} bytes'


if __name__ == '__main__':
    main(*sys.argv[sys.argv.index('--') + 1:])
