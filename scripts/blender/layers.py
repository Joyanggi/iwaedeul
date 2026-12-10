"""PNG helpers shared by the layer bakers (muscle_map.py, medal.py). Size comes from the image or array, not a global."""
import bpy
import numpy as np


def pixels(path):
    """RGBA float array (rows bottom-up, straight alpha) of a PNG; the file's own size."""
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(img)
    return a


def save_alpha(alpha, path, white=True, steps=64):
    """Alpha rounded to `steps` levels: invisible after tinting, and the PNGs compress to about a third."""
    h, w = alpha.shape
    rgba = np.zeros((h, w, 4), dtype=np.float32)
    rgba[..., :3] = 1.0 if white else 0.0
    rgba[..., 3] = np.round(np.clip(alpha, 0, 1) * steps) / steps
    img = bpy.data.images.new('out', w, h, alpha=True)
    img.pixels[:] = rgba.ravel()
    scene = bpy.context.scene
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 100
    img.save_render(path, scene=scene)
    bpy.data.images.remove(img)
