"""
Нарезает лист персонажа (одна картинка с позами) на отдельные прозрачные картинки для сайта.
  python3 scripts/make-mascot.py <лист.jpg> public/mascot
Фон листа — кремовая бумага: он убирается заливкой от краёв, мелкий мусор (листья по краям) отбрасывается.
"""
import sys, collections
from PIL import Image, ImageFilter, ImageDraw
import numpy as np

src, out = sys.argv[1], sys.argv[2]
sheet = Image.open(src).convert('RGB')

# (имя, x0, y0, x1, y1) в пикселях листа 2000×2000
BOXES = [
    ('front', 130, 140, 665, 665), ('threeq', 725, 140, 1262, 665), ('side', 1310, 185, 1925, 665),
    ('joy', 70, 805, 452, 1275), ('curious', 448, 805, 850, 1275), ('thinking', 855, 805, 1150, 1275),
    ('surprise', 1180, 805, 1585, 1275), ('sad', 1588, 805, 1910, 1275),
    ('hello', 60, 1440, 490, 1890), ('explain', 485, 1440, 840, 1890), ('congrats', 835, 1440, 1148, 1890), ('onward', 1145, 1440, 1525, 1890),
]
ICON = (1525, 1440, 1935, 1890)

def cut(box, size=380):
    c = sheet.crop(box)
    a = np.asarray(c).astype(int)
    bg = (a[:, :, 1] >= 212) & (a[:, :, 2] >= 185)          # бумага
    h, w = bg.shape
    seen = np.zeros_like(bg)
    q = collections.deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bg[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and bg[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    fgm = ~bg  # всё, что не цвет бумаги; внутренние просветы разберём ниже
    # оставить самую большую связную область (убирает листья и пятна)
    lab = np.zeros((h, w), int); best = (0, 0); n = 0
    for y in range(h):
        for x in range(w):
            if fgm[y, x] and not lab[y, x]:
                n += 1; q = collections.deque([(y, x)]); lab[y, x] = n; cnt = 0
                while q:
                    cy, cx = q.popleft(); cnt += 1
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and fgm[ny, nx] and not lab[ny, nx]:
                            lab[ny, nx] = n; q.append((ny, nx))
                if cnt > best[0]: best = (cnt, n)
    mask = (lab == best[1])
    # Замкнутые участки цвета бумаги: белки глаз и бивни оставляем, просветы между ногами и под брюхом делаем прозрачными.
    enc = bg & ~seen
    el = np.zeros((h, w), int); m = 0
    keep_enc = np.zeros((h, w), bool)
    for y in range(h):
        for x in range(w):
            if enc[y, x] and not el[y, x]:
                m += 1; q = collections.deque([(y, x)]); el[y, x] = m; pts = []
                while q:
                    cy, cx = q.popleft(); pts.append((cy, cx))
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and enc[ny, nx] and not el[ny, nx]:
                            el[ny, nx] = m; q.append((ny, nx))
                cy_mean = sum(py for py, _ in pts) / len(pts)
                # глаза и бивни лежат в верхней части, просветы между ногами — внизу
                if not (len(pts) > 150 and cy_mean > 0.58 * h) and len(pts) < 1500:
                    for cy, cx in pts: keep_enc[cy, cx] = True
    alpha = ((mask | keep_enc)).astype(np.uint8) * 255
    alpha_img = Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(1.1))
    rgba = c.convert('RGBA'); rgba.putalpha(alpha_img)
    bbox = rgba.getbbox(); rgba = rgba.crop(bbox)
    scale = size / max(rgba.size)
    return rgba.resize((max(1, round(rgba.width * scale)), max(1, round(rgba.height * scale))), Image.LANCZOS)

for name, *b in BOXES:
    cut(tuple(b)).save(f'{out}/{name}.webp', quality=88, method=6)

# значок приложения: круг с крупным планом
x0, y0, x1, y1 = ICON
c = sheet.crop(ICON)
s = min(c.size)
c = c.crop(((c.width - s) // 2, (c.height - s) // 2, (c.width - s) // 2 + s, (c.height - s) // 2 + s)).resize((512, 512), Image.LANCZOS)
m = Image.new('L', (512, 512), 0); ImageDraw.Draw(m).ellipse((6, 6, 506, 506), fill=255)
m = m.filter(ImageFilter.GaussianBlur(1)); c = c.convert('RGBA'); c.putalpha(m)
c.save(f'{out}/icon.webp', quality=90, method=6)
c.resize((192, 192), Image.LANCZOS).save(f'{out}/icon-192.png')
c.resize((180, 180), Image.LANCZOS).save(f'{out}/apple-touch-icon.png')
c.resize((48, 48), Image.LANCZOS).save(f'{out}/favicon-48.png')
print('готово')
