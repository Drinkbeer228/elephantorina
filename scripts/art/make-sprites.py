#!/usr/bin/env python3
"""
Спрайты фауны для экрана «Путь» («Слоноведение», саванна): белый фон JPEG → прозрачность, обрезка по содержимому,
уменьшение и сохранение в WebP (≤150 КБ).

  python3 scripts/art/make-sprites.py <папка с исходными JPEG> [папка вывода]

Фон убирается заливкой от краёв (внутренние белые детали — полосы зебры, перья — остаются), а у кромки тёмный контур
получает мягкую альфу с «снятием белого» (un-matte), чтобы не было белой каймы.
Зависимости: Pillow, numpy (sharp в проекте нет, новых npm-зависимостей не добавляем).
"""
import sys
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / 'Загрузки'
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / 'public/img/savanna/sprites'
OUT.mkdir(parents=True, exist_ok=True)
BG_TOL = 34      # расстояние от белого, в пределах которого пиксель — фон (шум JPEG и «сетка» фона)
HALO = 3         # ширина мягкой кромки, px (в исходном разрешении)
MAX_BYTES = 150 * 1024


def background_mask(rgb: np.ndarray) -> np.ndarray:
    """Фон = светлые пиксели, связанные с краем кадра (заливка от краёв)."""
    h, w, _ = rgb.shape
    light = (255 - rgb.astype(np.int16)).max(axis=2) <= BG_TOL
    bg = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if light[y, x] and not bg[y, x]:
                bg[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if light[y, x] and not bg[y, x]:
                bg[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and light[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True; q.append((ny, nx))
    return bg


def enclosed_pockets(rgb: np.ndarray, bg: np.ndarray, min_area: int = 2500) -> np.ndarray:
    """Замкнутые «карманы» чисто белого фона (между ног птицы и т.п.), не связанные с краем кадра.
    Белые детали рисунка (полосы зебры, пятнышки цесарки) мелкие или не чисто белые и остаются."""
    h, w, _ = rgb.shape
    white = (rgb.min(axis=2) >= 246) & ~bg
    seen = np.zeros((h, w), bool)
    out = np.zeros((h, w), bool)
    for y0, x0 in zip(*np.nonzero(white)):
        if seen[y0, x0]:
            continue
        q = deque([(y0, x0)]); seen[y0, x0] = True; comp = [(y0, x0)]
        while q:
            y, x = q.popleft()
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and white[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True; q.append((ny, nx)); comp.append((ny, nx))
        if len(comp) >= min_area:
            ys, xs = zip(*comp)
            out[list(ys), list(xs)] = True
    return out


def cut_out(im: Image.Image) -> Image.Image:
    rgb = np.asarray(im.convert('RGB'))
    bg = background_mask(rgb)
    bg |= enclosed_pockets(rgb, bg)
    # кромка: пиксели переднего плана в HALO px от фона
    bgi = Image.fromarray((bg * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(HALO * 2 + 1))
    near = (np.asarray(bgi) > 0) & ~bg
    f = rgb.astype(np.float32)
    mn = f.min(axis=2)
    alpha = np.where(bg, 0.0, 1.0).astype(np.float32)
    # мягкая альфа на кромке: чем светлее пиксель, тем прозрачнее; тёмный контур остаётся непрозрачным
    soft = np.clip((255.0 - mn) / (255.0 - 150.0), 0.0, 1.0)
    alpha = np.where(near, np.minimum(1.0, soft), alpha)
    a = np.maximum(alpha, 1e-3)[..., None]
    # снимаем белую подложку: pix = a*c + (1-a)*255
    un = np.clip((f - (1 - a) * 255.0) / a, 0, 255)
    rgb2 = np.where(near[..., None], un, f)
    out = np.dstack([rgb2, alpha * 255.0]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def trim(im: Image.Image, pad: int = 2) -> Image.Image:
    box = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    if not box:
        raise SystemExit('пустое изображение')
    l, t, r, b = box
    return im.crop((max(0, l - pad), max(0, t - pad), min(im.width, r + pad), min(im.height, b + pad)))


def save(im: Image.Image, name: str, max_w: int) -> None:
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    q = 90
    while True:
        p = OUT / f'{name}.webp'
        im.save(p, 'WEBP', quality=q, method=6, alpha_quality=95)
        if p.stat().st_size <= MAX_BYTES or q <= 50:
            break
        q -= 6
    print(f'{name}.webp  {im.width}x{im.height}  {p.stat().st_size // 1024} КБ  q={q}')


def components(alpha: np.ndarray, step: int = 4, min_px: int = 60):
    """Связные компоненты по уменьшенной маске → список рамок (l,t,r,b) в исходных координатах."""
    m = alpha[::step, ::step] > 40
    h, w = m.shape
    seen = np.zeros_like(m)
    boxes = []
    for sy in range(h):
        for sx in range(w):
            if m[sy, sx] and not seen[sy, sx]:
                q = deque([(sy, sx)]); seen[sy, sx] = True
                ys, xs = [], []
                while q:
                    y, x = q.popleft(); ys.append(y); xs.append(x)
                    for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                        if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True; q.append((ny, nx))
                if len(ys) >= min_px:
                    boxes.append((min(xs) * step, min(ys) * step, (max(xs) + 1) * step, (max(ys) + 1) * step))
    return boxes


def find(prefix: str) -> Path:
    hits = sorted(SRC.glob(f'{prefix}*.jpg'))
    if not hits:
        raise SystemExit(f'нет файла {prefix}*.jpg в {SRC}')
    return hits[0]


# Спрайт → (префикс файла, ширина, имя)
SIMPLE = [
    ('Cartoon_ostrich_running', 520, 'ostrich'),
    ('Cartoon_giraffe_standing', 420, 'giraffe'),
    ('Three_cartoon_zebras', 560, 'zebras'),
    ('Meerkat_family', 440, 'meerkats'),
    ('Lion_sleeping', 520, 'lion'),
]
for prefix, w, name in SIMPLE:
    save(trim(cut_out(Image.open(find(prefix)))), name, w)

# Следы: 9 отпечатков по одному, чтобы раскладывать цепочками по обе стороны тропы
fp = cut_out(Image.open(find('Cartoon_elephant_footprints')))
boxes = sorted(components(np.asarray(fp.getchannel('A'))), key=lambda b: b[0])
print('следов найдено:', len(boxes))
save(trim(fp.crop(boxes[0])), 'footprint', 160)

# Цесарки и бабочки: пять отдельных предметов; цесарок — две позы, бабочек — три цвета
sv = cut_out(Image.open(find('Cartoon_savanna_animals')))
parts = sorted(components(np.asarray(sv.getchannel('A'))), key=lambda b: b[0])
print('частей найдено:', len(parts), parts)
if len(parts) != 5:
    raise SystemExit(f'ожидалось 5 предметов (2 цесарки + 3 бабочки), найдено {len(parts)}')
birds, bfl = parts[:2], parts[2:]  # слева направо: две цесарки, затем оранжевая, голубая, розовая бабочки
for i, b in enumerate(birds):
    save(trim(sv.crop(b)), f'guineafowl-{i + 1}', 400)
for i, b in enumerate(bfl):
    save(trim(sv.crop(b)), f'butterfly-{i + 1}', 150)

# Стадо на горизонте: обрезка по нижней кромке оранжевой полосы
hd = trim(cut_out(Image.open(find('Elephants_walking_on_horizon'))))
a = np.asarray(hd)
orange = (a[..., 3] > 200) & (a[..., 0] > 190) & (a[..., 1] > 100) & (a[..., 1] < 170) & (a[..., 2] < 110)
rows = np.where(orange.sum(axis=1) > hd.width * 0.5)[0]
hd = hd.crop((0, 0, hd.width, int(rows.max()) + 1))
print('полоса стада: строки', int(rows.min()), '–', int(rows.max()))
save(trim(hd, 0), 'herd', 1200)
