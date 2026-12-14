"""App icons for 이왜들: the mascot 번쩍이 (base pose) on a cream→sky gradient — PLAN v2.9 4.1, decision 18-1.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/app_icon.py -- assets [preview.png]

Writes into <out> (1024x1024):
  icon.png                      RGB, iOS light: mascot on the diagonal gradient (top-left cream → bottom-right sky)
  icon-dark.png                 RGBA, iOS dark: the mascot alone; iOS puts its own dark backdrop behind it
  icon-tinted.png               RGB, iOS tinted: grey mascot (mascot.MONO) on black — iOS tints by brightness, and
                                Expo fills transparency with white, so the black must be baked in
  adaptive-icon.png             RGBA, Android foreground and the launch mark: mascot inside the 66dp safe zone
  adaptive-icon-background.png  RGB, Android background: the same gradient
  splash-icon.png               RGBA, Android themed icon: Android uses alpha only, so the grey mascot's brightness
                                becomes the alpha (same picture as the iOS tinted icon, in Android's format)
With a preview path, also writes a sheet of the iOS icons at 29, 40 and 60 pt (@3x) on light and dark wallpapers.
Shapes and drawing come from mascot.py.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mascot import MONO, N, UNIT, hex_rgb, layers, paint, rounded_box, save

CREAM, SKY = hex_rgb('#FFF3DC'), hex_rgb('#DCEBFF')
ANDROID = 0.62  # mark size inside Android's 108dp adaptive canvas, so it stays in the 66dp safe circle
PT = (29, 40, 60)  # settings/Spotlight, Spotlight/notification, home screen


def mark(k, palette=None):
    """Base-pose mascot at k x the iOS size, placed like the mock: SVG point (100, 113) at 52% height."""
    s = UNIT * k
    return paint(layers('base', s, (N / 2 - 100 * s, N / 2 + 20.5 * k - 113 * s)), palette)


def over(rgba, back):
    """Straight-alpha RGBA over an opaque backdrop, as RGB."""
    a = rgba[..., 3:]
    return rgba[..., :3] * a + back * (1 - a)


def opaque(rgb):
    return np.concatenate([rgb, np.ones(rgb.shape[:2] + (1,), np.float32)], 2)


def shrink(img, m):
    """Area-average downscale of a square image to m px (roughly what the home screen's resize does)."""
    n = img.shape[0]
    e, i = np.arange(n + 1) * m / n, np.arange(m)[:, None]
    w = np.clip(np.minimum(e[1:], i + 1) - np.maximum(e[:-1], i), 0, 1).astype(np.float32)
    return np.tensordot(np.tensordot(w, img, (1, 0)), w, (1, 1)).transpose(0, 2, 1)


def preview(path, light, dark, tinted):
    """Rows: light icon on a light and a dark wallpaper, dark icon, tinted icon (orange tint); columns: PT @3x."""
    cell = 200
    walls = [hex_rgb('#E4E9F2'), hex_rgb('#151A26'), hex_rgb('#151A26'), hex_rgb('#151A26')]
    shown = [light, light, dark, tinted]
    sheet = np.zeros((cell * len(shown), cell * len(PT), 3), np.float32)
    for r, (icon, wall) in enumerate(zip(shown, walls)):
        for c, pt in enumerate(PT):
            m = pt * 3
            yy, xx = np.mgrid[0:m, 0:m].astype(np.float32) + 0.5
            squircle = np.clip(0.5 - rounded_box(xx, yy, m / 2, m / 2, m / 2, m / 2, m * 0.2237), 0, 1)[..., None]
            tile = np.tile(wall, (cell, cell, 1))
            o = (cell - m) // 2
            tile[o:o + m, o:o + m] = shrink(icon, m) * squircle + wall * (1 - squircle)
            sheet[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell] = tile
    save(opaque(sheet), path, alpha=False)


def main(out, preview_path=None):
    os.makedirs(out, exist_ok=True)
    py, px = np.mgrid[0:N, 0:N].astype(np.float32) + 0.5
    t = ((px + py) / (2 * N))[..., None]
    gradient = CREAM * (1 - t) + SKY * t
    icon, grey = mark(1), mark(1, MONO)
    fg, fg_grey = mark(ANDROID), mark(ANDROID, MONO)
    assert fg[..., 3][np.hypot(px - N / 2, py - N / 2) > N * 33 / 108].max() == 0, 'mark leaves the safe zone'
    light, tinted = over(icon, gradient), over(grey, np.zeros(3))
    save(opaque(light), f'{out}/icon.png', alpha=False)
    save(icon, f'{out}/icon-dark.png', alpha=True)
    save(opaque(tinted), f'{out}/icon-tinted.png', alpha=False)
    save(fg, f'{out}/adaptive-icon.png', alpha=True)
    save(opaque(gradient), f'{out}/adaptive-icon-background.png', alpha=False)
    mono = over(fg_grey, np.zeros(3))[..., :1]  # greys: R = G = B = brightness
    save(np.concatenate([np.ones((N, N, 3), np.float32), mono], 2), f'{out}/splash-icon.png', alpha=True)
    if preview_path:
        backdrop = np.linspace(hex_rgb('#2A2B30'), hex_rgb('#0B0B0D'), N)[:, None]  # iOS dark icon backdrop
        preview(preview_path, light, over(icon, backdrop), tinted * hex_rgb('#F2A65A'))


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    main(*args)
