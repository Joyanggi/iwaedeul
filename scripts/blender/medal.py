"""Medal layers for the GR4 medal (PLAN v2.8 GR6), baked from a disc mesh this script builds (no outside model).

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/medal.py -- assets/medal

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


def disc():
    radii = np.linspace(0, 1, RINGS + 1)[1:]
    verts = [(0.0, CY, profile(0) * R)]
    for r in radii:
        for k in range(SEGMENTS):
            a = 2 * math.pi * k / SEGMENTS
            verts.append((r * R * math.cos(a), CY + r * R * math.sin(a), profile(r) * R))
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


def main(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    disc()
    studio()
    px = render(f'{bpy.app.tempdir}/medal.png')
    alpha = px[..., 3]
    lum = px[..., :3] @ np.array([0.2126, 0.7152, 0.0722])  # straight alpha, as in muscle_map.py
    y, x = np.mgrid[0:N, 0:N] + 0.5
    r = np.hypot(x - N / 2, y - (N / 2 + CY * PX)) / (R * PX)  # rows bottom-up: CY is already in that frame
    ref = np.median(lum[(r < 0.5 * PLATE) & (alpha > 0.99)])  # the plate centre shows the pure tint
    save_alpha(ribbon(), f'{out_dir}/ribbon.png')
    save_alpha(alpha, f'{out_dir}/face.png')
    save_alpha(np.clip((ref - lum) / ref * 1.3, 0, 0.75) * alpha, f'{out_dir}/shade.png', white=False)
    save_alpha(np.clip((lum - ref) / (1 - ref) * 1.2, 0, 0.85) * alpha, f'{out_dir}/light.png')
    for name in ('ribbon', 'face', 'shade', 'light'):  # PLAN GR6: each layer at most 100 KB
        size = os.path.getsize(f'{out_dir}/{name}.png')
        assert size <= 100_000, f'{name}.png is {size} bytes'


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1])
