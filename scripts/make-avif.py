"""Makes the AVIF version of every screenshot and animation the landing page (site/) and the README show: x.avif
beside x.jpg or x.gif, usually half the bytes or less. Both offer the AVIF first in a <picture> and keep the original
as the fallback (tests/site-images.test.js checks this). A file is only redone when its original is newer.
The share picture (site/og.png) and the icons are left alone: link previews and icons need their own formats.
Run from the repository:  python3 scripts/make-avif.py   (needs Pillow, and ffmpeg with SVT-AV1 for the animation)"""
import pathlib, re, subprocess
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
used = {ROOT / 'site' / m for m in re.findall(r'<img[^>]*src="([a-z-]+\.jpg)"', (ROOT / 'site/index.html').read_text())}
used |= {ROOT / m for m in re.findall(r'<img[^>]*src="((?:site|docs)/[a-z-]+\.(?:jpg|gif))"', (ROOT / 'README.md').read_text())}
for original in sorted(used):
    avif = original.with_suffix('.avif')
    if avif.exists() and avif.stat().st_mtime >= original.stat().st_mtime:
        print('up to date  ', avif.relative_to(ROOT)); continue
    if original.suffix == '.gif':       # an animation: AV1 keeps every frame and its timing
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(original), '-c:v', 'libsvtav1', '-crf', '30', '-preset', '6',
                        '-pix_fmt', 'yuv420p', '-svtav1-params', 'log-level=0', '-f', 'avif', str(avif)], check=True)
    else:
        Image.open(original).save(avif, 'AVIF', quality=60, speed=4)
    print('wrote %-26s %4d KB (was %d KB)' % (avif.relative_to(ROOT), avif.stat().st_size // 1024, original.stat().st_size // 1024))
