#!/usr/bin/env python3
"""Режет позу joy на слои для «марионетки»: тело, левое ухо, хвост (полноразмерные WebP с прозрачностью).
Запуск из корня репозитория: python3 scripts/mascot/split-puppet.py
Многоугольники заданы в пикселях public/mascot/joy.webp (331×380). Ухо оставляет в теле полоску у корня, чтобы при повороте не было дыры."""
from PIL import Image, ImageDraw
import numpy as np

SRC = 'public/mascot/joy.webp'
OUT = 'public/mascot/puppet/'
SS = 4  # сглаживание кромки масок

PARTS = {
    'ear': {'poly': [(30, 68), (60, 41), (82, 41), (104, 57), (119, 72), (123, 130), (125, 160), (104, 194), (80, 176), (55, 172), (40, 158), (10, 136), (2, 120), (20, 90)], 'keep_x': 108},
    'tail': {'poly': [(38, 222), (49, 222), (49, 240), (41, 250), (41, 262), (33, 284), (12, 277), (12, 258), (26, 246), (36, 240)], 'keep_x': None},
}


def mask(size, poly, max_x=None):
    m = Image.new('L', (size[0] * SS, size[1] * SS), 0)
    ImageDraw.Draw(m).polygon([(x * SS, y * SS) for x, y in poly], fill=255)
    if max_x is not None:
        ImageDraw.Draw(m).rectangle([max_x * SS, 0, size[0] * SS, size[1] * SS], fill=0)
    return np.asarray(m.resize(size, Image.LANCZOS), dtype=np.float32) / 255.0


im = Image.open(SRC).convert('RGBA')
a = np.asarray(im).astype(np.float32)
base_alpha = a[..., 3].copy()
for name, p in PARTS.items():
    full = mask(im.size, p['poly'])
    layer = a.copy()
    layer[..., 3] = a[..., 3] * full
    Image.fromarray(layer.astype(np.uint8)).save(f'{OUT}joy-{name}.webp', quality=90, method=6)
    base_alpha *= 1 - mask(im.size, p['poly'], p['keep_x'])
base = a.copy()
base[..., 3] = base_alpha
Image.fromarray(base.astype(np.uint8)).save(f'{OUT}joy-base.webp', quality=90, method=6)
print('ok')
