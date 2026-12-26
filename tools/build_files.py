"""Writes the list of files the game keeps offline into sw.js, and checks the version.

Run it after adding or removing a file:  python3 tools/build_files.py
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
version = re.search(r"VERSION = '([^']+)'", (ROOT / 'js/config.js').read_text())[1]
files = ['./', './index.html', './manifest.webmanifest']
for folder in ('css', 'js', 'assets'):
    for p in sorted((ROOT / folder).rglob('*')):
        if p.is_file() and p.suffix != '.txt' and p.name != 'share.jpg':
            files.append('./' + p.relative_to(ROOT).as_posix())
sw = (ROOT / 'sw.js').read_text()
body = '\n' + ''.join(f"  '{f}',\n" for f in files)
sw = re.sub(r'const FILES = \[[\s\S]*?\];', lambda m: f'const FILES = [{body}];', sw)
sw = re.sub(r"const VERSION = '[^']+'", f"const VERSION = '{version}'", sw)
(ROOT / 'sw.js').write_text(sw)
size = sum((ROOT / f[2:]).stat().st_size for f in files[1:]) / 1e6
print(f'version {version}, {len(files)} files, {size:.1f} MB')
