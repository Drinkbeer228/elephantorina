#!/usr/bin/env python3
"""Переносит статьи «Элефантологии» на сайт. Текст копируется без изменений, картинки уменьшаются.

Запуск: python3 -I scripts/content/import-articles.py <путь к клону репозитория elephantology>
"""
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[2]
src = Path(sys.argv[1])
sources = json.loads((root / 'content/sources.json').read_text())['sources']
books = [s['library_book_id'] for s in sources if s.get('library_book_id')]
images = set()
for book in books:
    text = (src / 'docs' / f'{book}.md').read_text()
    out = root / 'content/articles' / f'{book}.md'
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src / 'docs' / f'{book}.md', out)
    images |= set(re.findall(r'!\[[^\]]*\]\(/images/([^)\s]+)', text))
for name in sorted(images):
    out = (root / 'public/img/articles' / name).with_suffix('.jpg')
    out.parent.mkdir(parents=True, exist_ok=True)
    picture = Image.open(src / 'public/images' / name).convert('RGB')
    picture.thumbnail((1400, 1400))
    picture.save(out, quality=82, optimize=True)
print(f'статей {len(books)}, картинок {len(images)}')
