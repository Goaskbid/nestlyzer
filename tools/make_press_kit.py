"""r31 press kit: packs the logos and screenshots in assets/press into one download (nestlyzer-press-kit.zip).
Fixed timestamps and a fixed order, so the same files always give the same archive. Run after make_press_logos.py
and after new screenshots; the build only links the archive."""
import os, zipfile
D = os.path.join(os.path.dirname(__file__), '..', 'assets', 'press')
OUT = os.path.join(D, 'nestlyzer-press-kit.zip')
README = """Nestlyzer press kit
==================

Logos (SVG for print and web, PNG for slides and documents)
  nestlyzer-logo.svg / .png           navy wordmark for light backgrounds
  nestlyzer-logo-white.svg / .png     white wordmark for dark backgrounds and photos
  nestlyzer-logo-on-navy.svg / .png   wordmark on its own navy field
  nestlyzer-mark.svg / .png           the pin alone, for avatars and small spaces

Please use the logos as supplied: no recolouring, stretching, outlines or shadows.
Keep free space around the logo of at least the width of the pin.

Screenshots (JPEG, free to publish with the credit "Nestlyzer")
  nestlyzer-home.jpg, nestlyzer-app-map.jpg, nestlyzer-atlas-world.jpg, nestlyzer-atlas-switzerland.jpg,
  nestlyzer-place-page.jpg, nestlyzer-ranking-page.jpg, nestlyzer-phone-place.jpg, nestlyzer-phone-atlas.jpg

Facts, ready-made descriptions and how to cite: https://nestlyzer.com/press/
"""
files = sorted(f for f in os.listdir(D) if f.startswith('nestlyzer-') and f.rsplit('.', 1)[-1] in ('svg', 'png', 'jpg'))
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
    def put(name, data):
        i = zipfile.ZipInfo('nestlyzer-press-kit/' + name, (2026, 12, 7, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16
        z.writestr(i, data)
    put('README.txt', README)
    for f in files:
        with open(os.path.join(D, f), 'rb') as fh: put(f, fh.read())
print(OUT, os.path.getsize(OUT), 'bytes,', len(files), 'files')
