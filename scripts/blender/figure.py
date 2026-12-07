"""Minimal-anatomy figure for 이왜들's weekly muscle map.

Body: "GEO-body_male_realistic" from Blender's Human Base Meshes bundle (CC0,
https://www.blender.org/download/demo-files/ → Asset Bundles). Pass the bundle's .blend path.
This script tags every face with a muscle region (by nearest bone segment) and carves shallow grooves
on the region borders so ambient occlusion draws the anatomy lines.

    Blender -b --factory-startup --python scripts/blender/figure.py -- <bundle.blend> preview <out_dir>
"""
import math
import sys
from collections import deque

import bpy
import numpy as np
from mathutils import Vector

V = Vector
BODY = 'GEO-body_male_realistic'

# Joint positions measured on the base mesh (metres, Z up, the figure faces -Y).
CENTRE = {
    'pelvis': (0, 0.0, 0.93), 'waist': (0, 0.005, 1.08), 'chest': (0, 0.0, 1.22), 'upper': (0, 0.0, 1.36),
    'neck': (0, -0.01, 1.45), 'head': (0, -0.02, 1.56), 'crown': (0, -0.02, 1.69),
}
SIDE = {
    'hip': (0.09, -0.005, 0.89), 'knee': (0.122, -0.005, 0.48), 'ankle': (0.168, 0.045, 0.08),
    'toe': (0.19, -0.12, 0.02), 'clavicle': (0.03, -0.02, 1.37), 'shoulder': (0.175, 0.0, 1.335),
    'elbow': (0.275, 0.02, 1.07), 'wrist': (0.36, 0.0, 0.845), 'hand': (0.405, -0.01, 0.70),
}


def joints():
    out = {k: V(p) for k, p in CENTRE.items()}
    for k, (x, y, z) in SIDE.items():
        out[f'{k}.L'] = V((x, y, z))
        out[f'{k}.R'] = V((-x, y, z))
    return out


BONES = {  # name: (head joint, tail joint, parent)
    'spine': ('pelvis', 'waist', None), 'spine2': ('waist', 'chest', 'spine'), 'chest': ('chest', 'upper', 'spine2'),
    'neck': ('upper', 'neck', 'chest'), 'head': ('neck', 'crown', 'neck'),
}
for s in 'LR':
    BONES.update({
        f'thigh.{s}': (f'hip.{s}', f'knee.{s}', 'spine'), f'shin.{s}': (f'knee.{s}', f'ankle.{s}', f'thigh.{s}'),
        f'foot.{s}': (f'ankle.{s}', f'toe.{s}', f'shin.{s}'), f'clavicle.{s}': (f'clavicle.{s}', f'shoulder.{s}', 'chest'),
        f'arm.{s}': (f'shoulder.{s}', f'elbow.{s}', f'clavicle.{s}'), f'forearm.{s}': (f'elbow.{s}', f'wrist.{s}', f'arm.{s}'),
        f'hand.{s}': (f'wrist.{s}', f'hand.{s}', f'forearm.{s}'),
    })

# Heat-map regions (names shared with src/home/MuscleVolumeMap.tsx). 'body' is never tinted.
REGIONS = ['body', 'chest', 'upperChest', 'frontShoulders', 'shoulders', 'rearShoulders', 'biceps', 'triceps',
           'forearms', 'core', 'upperBack', 'lats', 'lowerBack', 'hips', 'quads', 'adductors', 'hamstrings', 'calves']


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, roughness=0.55, subsurface=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = roughness
    if subsurface:
        p.inputs['Subsurface Weight'].default_value = subsurface
        p.inputs['Subsurface Radius'].default_value = (0.05, 0.03, 0.02)
        p.inputs['Subsurface Scale'].default_value = 0.02
    m.diffuse_color = (*color, 1)
    return m


def set_color(mat, color):
    mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*color, 1)


def nearest_bone(points, js):
    names = list(BONES)
    best = np.full(len(points), np.inf)
    which = np.zeros(len(points), dtype=int)
    ts = np.zeros(len(points))
    for i, n in enumerate(names):
        a, b = np.array(js[BONES[n][0]]), np.array(js[BONES[n][1]])
        ab = b - a
        t = np.clip(((points - a) @ ab) / (ab @ ab), 0, 1)
        d = np.linalg.norm(points - (a + t[:, None] * ab), axis=1)
        if n.startswith('clavicle'):
            d += 0.05  # the clavicle bone is only a pivot; its surface belongs to chest/arm
        closer = d < best
        best[closer], which[closer], ts[closer] = d[closer], i, t[closer]
    return [names[i] for i in which], ts


def classify(points, normals, js):
    """Per vertex: heat region and a finer 'groove' id whose borders become anatomy lines."""
    bones, ts = nearest_bone(points, js)
    region, groove = [], []
    for (x, y, z), (nx, ny, nz), bone, t in zip(points, normals, bones, ts):
        side = 'L' if x >= 0 else 'R'
        ax = abs(x)
        r, g = 'body', 'body'
        if bone in ('spine', 'spine2', 'chest', 'neck') or bone.startswith('clavicle'):
            front, back = ny < -0.2, ny > 0.2
            pec_low = 1.185 + 0.55 * ax  # lower pec edge rises toward the armpit
            trap = 0.17 - (z - 1.37) if z >= 1.37 else 0.17 * (z - 1.10) / 0.27  # diamond from neck to mid-back
            if back and ax < trap:
                r = g = 'upperBack'
            elif front and pec_low < z <= 1.385 and ax < 0.175 + (z - 1.2) * 0.2:
                r = g = 'upperChest' if z > pec_low + 0.62 * (1.385 - pec_low) else 'chest'
            elif front and 0.87 < z <= min(pec_low, 1.21):
                r = 'core'
                g = f'abs{int((1.19 - z) / 0.08)}' if ax < 0.068 else 'oblique'
            elif back and ax < 0.058 and 0.95 < z <= 1.16:
                r = g = 'lowerBack'
            elif (back or ny > 0) and 1.0 + 0.45 * ax < z <= 1.32 and not front:
                r = g = 'lats'
            elif back and 0.76 < z <= 0.955 - 0.35 * max(0.0, ax - 0.09):
                r = g = 'hips'
            elif not front and not back and 0.97 < z <= 1.2 and ny <= 0:
                r, g = 'core', 'oblique'
            elif not front and not back and 0.80 < z <= 0.98:
                r, g = 'hips', 'hipside'
        else:
            kind = bone.split('.')[0]
            a, b = js[BONES[bone][0]], js[BONES[bone][1]]
            axis = (b - a).normalized()
            p = V((x, y, z)) - a.lerp(b, t)
            outward = V((1 if side == 'L' else -1, 0, 0))
            outward = (outward - axis * outward.dot(axis)).normalized()
            fwd = axis.cross(outward).normalized()
            if fwd.y > 0:
                fwd = -fwd
            f, s = p.dot(fwd), p.dot(outward)
            angle = math.degrees(math.atan2(f, s))  # 90 = front, 0 = outside, ±180 = inside, -90 = back
            if kind == 'arm':
                if t < 0.32 and s > -0.01:
                    r = g = 'frontShoulders' if angle > 40 else 'rearShoulders' if angle < -40 else 'shoulders'
                elif t >= 0.28:
                    r = g = 'biceps' if f > 0 else 'triceps'
            elif kind == 'forearm':
                r, g = 'forearms', 'flexor' if f > 0 else 'extensor'
            elif kind == 'thigh':
                if f < 0 and z > 0.765 - 0.25 * max(0.0, s):  # glute fold
                    if z <= 0.955 - 0.35 * max(0.0, ax - 0.09):
                        r = g = 'hips'
                elif abs(angle) > 140 and t < 0.75:
                    r = g = 'adductors'
                elif f >= 0 and t > 0.08:
                    r = 'quads'
                    g = 'vastusLat' if angle < 55 else 'vastusMed' if angle > 125 and t > 0.55 else 'rectus'
                elif f < 0 and t > 0.1:
                    r, g = 'hamstrings', 'hamLat' if s > 0 else 'hamMed'
            elif kind == 'shin':
                if f < 0 and t < 0.65:
                    r, g = 'calves', 'calfLat' if s > 0 else 'calfMed'
                elif f > 0 and s > 0 and t < 0.7:
                    g = 'tibialis'
        region.append(r)
        groove.append(f'{g}.{side}' if g != 'body' and ax > 0.004 else g)
    return region, groove


def carve(mesh, groove, depth=0.0032, rings=(1.0, 0.55, 0.2)):
    """Push vertices on groove borders inward along the normal."""
    n = len(mesh.vertices)
    neighbours = [[] for _ in range(n)]
    for e in mesh.edges:
        a, b = e.vertices
        neighbours[a].append(b)
        neighbours[b].append(a)
    dist = np.full(n, -1)
    queue = deque()
    for i in range(n):
        if groove[i] != 'body' and any(groove[j] != groove[i] for j in neighbours[i]):
            dist[i] = 0
            queue.append(i)
    while queue:
        i = queue.popleft()
        if dist[i] + 1 >= len(rings):
            continue
        for j in neighbours[i]:
            if dist[j] < 0:
                dist[j] = dist[i] + 1
                queue.append(j)
    for v, d in zip(mesh.vertices, dist):
        if d >= 0:
            v.co -= v.normal * depth * rings[d]


def build(bundle, color=(0.82, 0.81, 0.79), levels=2):
    clear()
    with bpy.data.libraries.load(bundle) as (_, dst):
        dst.objects = [BODY, f'{BODY}.eye.L', f'{BODY}.eye.R']
    body, *eyes = dst.objects
    scene = bpy.context.scene
    for o in dst.objects:
        scene.collection.objects.link(o)
    body.location = (0, 0, 0)
    bpy.context.view_layer.update()
    for o in eyes:
        world = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = world
    bpy.context.view_layer.objects.active = body
    multires = body.modifiers[0]
    multires.levels = multires.render_levels = levels
    bpy.ops.object.modifier_apply(modifier=multires.name)
    js = joints()
    mesh = body.data
    points = np.array([v.co[:] for v in mesh.vertices])
    normals = np.array([v.normal[:] for v in mesh.vertices])
    region, groove = classify(points, normals, js)
    carve(mesh, groove)
    mesh.materials.clear()
    mats = {}
    for name in REGIONS:
        mats[name] = material(name, color, 0.58, 0.05)
        mesh.materials.append(mats[name])
    index = {name: i for i, name in enumerate(REGIONS)}
    for poly in mesh.polygons:
        votes = [region[v] for v in poly.vertices]
        poly.material_index = index[max(set(votes), key=votes.count)]
        poly.use_smooth = True
    for o in eyes:
        o.data.materials.clear()
        o.data.materials.append(mats['body'])
    return body, mats


def studio(samples=24):
    """Soft three-light studio for Cycles on CPU (the sandbox has no Metal device)."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.film_transparent = True
    scene.view_settings.view_transform = 'AgX'
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.32, 0.33, 0.35, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.55
    scene.world = world
    for name, loc, energy, size in (('key', (-2.2, -3.0, 3.2), 520, 2.4), ('fill', (3.0, -2.2, 1.6), 180, 3.0),
                                    ('rim', (1.5, 3.0, 3.0), 380, 1.6)):
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, 'AREA'))
        light.data.energy = energy
        light.data.size = size
        light.location = loc
        light.rotation_euler = (V((0, 0, 1.0)) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(light)


def camera(ortho_scale):
    scene = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = ortho_scale
    scene.camera = cam
    return cam


def aim(cam, loc, target):
    cam.location = loc
    cam.rotation_euler = (V(target) - V(loc)).to_track_quat('-Z', 'Y').to_euler()


def preview(out_dir, mats=None):
    scene = bpy.context.scene
    studio(12)
    if mats:  # show the regions in rotating colours to check the classification
        palette = [(0.9, 0.3, 0.2), (0.2, 0.5, 0.9), (0.3, 0.8, 0.4), (0.9, 0.8, 0.2), (0.7, 0.3, 0.8), (0.2, 0.8, 0.8)]
        for i, name in enumerate(REGIONS[1:]):
            set_color(mats[name], palette[i % len(palette)])
    scene.render.resolution_x, scene.render.resolution_y = 400, 600
    cam = camera(1.95)
    for view, loc in (('front', (0, -5, 0.86)), ('back', (0, 5, 0.86)), ('side', (5, 0, 0.86)),
                      ('three', (3.2, -3.8, 1.4))):
        aim(cam, loc, (0, 0, 0.86))
        scene.render.filepath = f'{out_dir}/{view}.png'
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    body, mats = build(argv[0])
    if argv[1] == 'preview':
        preview(argv[2])
    elif argv[1] == 'regions':
        preview(argv[2], mats)
