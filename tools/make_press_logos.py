"""r31 press kit: the Nestlyzer logos as SVG, with the wordmark turned into outlines (no font needed by whoever uses it).
Pin from favicon.svg; wordmark "Nestlyzer" in Bricolage Grotesque (OFL), instanced at weight 700, width 80, optical size 96.
Writes assets/press/nestlyzer-logo.svg, -logo-white.svg, -logo-on-navy.svg and -mark.svg. PNGs are rendered from these.
  python3 tools/make_press_logos.py      (needs: pip install fonttools brotli)"""
import os, re
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = os.path.join(R, 'assets/press'); os.makedirs(OUT, exist_ok=True)
NAVY, SUN, BLUE = '#0B2E5C', '#F5B700', '#2E6DB4'
f = TTFont(os.path.join(R, 'assets/fonts/bricolage-grotesque-latin-standard-normal.woff2'))
axes = {a.axisTag: a for a in f['fvar'].axes} if 'fvar' in f else {}
loc = {k: v for k, v in {'wght': 700, 'wdth': 80, 'opsz': 96}.items() if k in axes}
loc = {k: max(axes[k].minValue, min(axes[k].maxValue, v)) for k, v in loc.items()}
if loc: f = instantiateVariableFont(f, loc)
gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm
def word(text, size):
    pen = SVGPathPen(gs); x = 0; s = size / upm; hm = f['hmtx']
    for ch in text:
        g = cmap[ord(ch)]; gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, 0))); x += hm[g][0] * s
    return pen.getCommands(), x
PIN = open(os.path.join(R, 'favicon.svg')).read()
pin = re.sub(r'^.*?<svg[^>]*>|</svg>\s*$', '', PIN, flags=re.S).strip()
def pin_g(body_fill, egg_fill, x, y, scale):
    p = pin.replace('fill="#0B2E5C"', 'fill="@BODY@"', 1).replace('fill="#FFFFFF"', 'fill="@EGG@"').replace('@BODY@', body_fill).replace('@EGG@', egg_fill)
    return f'<g transform="translate({x} {y}) scale({scale})">{p}</g>'
d, w = word('Nestlyzer', 100)
H, PW = 140, 140 * 64 / 64
def logo(name, text_fill, body, egg, bg=None):
    W = 30 + PW * 0.9 + 22 + w + 30
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H}" role="img" aria-label="Nestlyzer">']
    if bg: out.append(f'<rect width="{W:.0f}" height="{H}" fill="{bg}"/>')
    out.append(pin_g(body, egg, 30, H / 2 - 64 * 0.9 * 1.0 / 2 * 1.9 / 1.9 - 28, 1.9))
    out.append(f'<path transform="translate({30 + PW * 0.9 + 22:.1f} {H / 2 + 36})" d="{d}" fill="{text_fill}"/>')
    out.append('</svg>'); open(os.path.join(OUT, name), 'w').write('\n'.join(out) + '\n')
logo('nestlyzer-logo.svg', NAVY, NAVY, '#FFFFFF')
logo('nestlyzer-logo-white.svg', '#FFFFFF', '#FFFFFF', NAVY)
logo('nestlyzer-logo-on-navy.svg', '#FFFFFF', BLUE, '#FFFFFF', NAVY)
open(os.path.join(OUT, 'nestlyzer-mark.svg'), 'w').write(PIN)
print('logos written to', OUT, 'wordmark width', round(w))
