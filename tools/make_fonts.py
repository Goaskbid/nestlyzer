"""r32 (owner: "make the site faster"): the display font Bricolage Grotesque is a variable font with three axes. The site
uses weights 400 to 800 and widths 75 to 100 %, at heading sizes, so the optical-size axis is fixed at 32 and lighter
weights are dropped. The Latin file shrinks from 132 KB to about 75 KB; every page preloads it. Keeps the originals in
build/source/fonts/ so the step can be repeated. OFL 1.1 allows modified versions under the same licence (OFL-bricolage.txt).
  python3 tools/make_fonts.py"""
import io, os, shutil
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
D = os.path.join(os.path.dirname(__file__), '..', 'assets', 'fonts'); S = os.path.join(os.path.dirname(__file__), '..', 'build', 'source', 'fonts'); os.makedirs(S, exist_ok=True)
for f in ['bricolage-grotesque-latin-standard-normal.woff2', 'bricolage-grotesque-latin-ext-standard-normal.woff2']:
    if not os.path.exists(os.path.join(S, f)): shutil.copy2(os.path.join(D, f), os.path.join(S, f))
    t = TTFont(os.path.join(S, f)); t = instancer.instantiateVariableFont(t, dict(opsz=32, wght=(400, 800)))
    t.flavor = 'woff2'; b = io.BytesIO(); t.save(b); open(os.path.join(D, f), 'wb').write(b.getvalue())
    print(f, os.path.getsize(os.path.join(S, f)), '->', len(b.getvalue()))
