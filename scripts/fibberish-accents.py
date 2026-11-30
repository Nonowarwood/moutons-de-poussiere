# Ajoute les accents français (et quelques signes) à la police « Fibberish »
# (Nathan Scott, CC BY 3.0 : modifications permises, crédit apprécié), qui
# n'a que l'ASCII. Les accents sont dessinés au pixel, dans son style (traits
# de deux pixels). Sortie : public/polices/fibberish-fr.ttf
#   PYTHONPATH=<fonttools> python3 scripts/fibberish-accents.py [fibberish.ttf]
import os
import sys

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

SOURCE = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/Fibberish v1.0/fibberish.ttf')
ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'public', 'polices', 'fibberish-fr.ttf')
P = 64  # unités par pixel

f = TTFont(SOURCE)
gl = f['glyf']
cm = f.getBestCmap()


def pixels(ch):
    """Pixels (x, y) d'un glyphe existant (y = 0 sur la ligne de base)."""
    g = gl[cm[ord(ch)]]
    if g.numberOfContours <= 0:
        return set()
    co, fins, _ = g.getCoordinates(gl)
    contours, d = [], 0
    for e in fins:
        contours.append(list(co[d:e + 1]))
        d = e + 1
    pix = set()
    for py in range(-6, 14):
        for px in range(-2, 16):
            x, y = (px + 0.5) * P, (py + 0.5) * P
            dedans = False
            for c in contours:
                for i in range(len(c)):
                    (x1, y1), (x2, y2) = c[i], c[(i + 1) % len(c)]
                    if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                        dedans = not dedans
            if dedans:
                pix.add((px, py))
    return pix


def avance(ch):
    return f['hmtx'][cm[ord(ch)]][0] // P


def dessin(lignes, x0=0, haut=None):
    """Petit dessin en lettres ('#' = pixel), ligne du haut à y = haut."""
    pix = set()
    for i, l in enumerate(lignes):
        for j, c in enumerate(l):
            if c == '#':
                pix.add((x0 + j, haut - i))
    return pix


def accent(sorte, base):
    xs = [p[0] for p in base]
    x0, x1 = min(xs), max(xs)
    c = (x0 + x1) // 2
    t = max(p[1] for p in base) + 3  # une ligne vide, puis deux lignes d'accent
    if sorte == 'aigu':
        return {(c + 1, t), (c + 2, t), (c, t - 1), (c + 1, t - 1)}
    if sorte == 'grave':
        return {(c - 1, t), (c, t), (c, t - 1), (c + 1, t - 1)}
    if sorte == 'circ':
        return {(c, t), (c + 1, t), (c - 1, t - 1), (c + 2, t - 1)}
    if sorte == 'trema' and x1 - x0 < 4:  # lettre étroite (ï) : deux points d'un pixel
        return {(x0 - 1, t - 1), (x1, t - 1)}
    if sorte == 'trema':
        return {(x0, t - 1), (x0 + 1, t - 1), (x1 - 1, t - 1), (x1, t - 1)}
    if sorte == 'cedille':
        return {(c, -1), (c + 1, -1), (c - 1, -2), (c, -2)}
    raise ValueError(sorte)


def sans_point(pix):
    return {p for p in pix if p[1] <= 5}  # i et j sans leur point


NOUVEAUX = {}  # caractère → (pixels, avance)
ACCENTS = {
    'à': ('a', 'grave'), 'â': ('a', 'circ'), 'ä': ('a', 'trema'), 'ç': ('c', 'cedille'),
    'é': ('e', 'aigu'), 'è': ('e', 'grave'), 'ê': ('e', 'circ'), 'ë': ('e', 'trema'),
    'î': ('i', 'circ'), 'ï': ('i', 'trema'), 'ô': ('o', 'circ'), 'ö': ('o', 'trema'),
    'ù': ('u', 'grave'), 'û': ('u', 'circ'), 'ü': ('u', 'trema'), 'ÿ': ('y', 'trema'),
    'À': ('A', 'grave'), 'Â': ('A', 'circ'), 'Ä': ('A', 'trema'), 'Ç': ('C', 'cedille'),
    'É': ('E', 'aigu'), 'È': ('E', 'grave'), 'Ê': ('E', 'circ'), 'Ë': ('E', 'trema'),
    'Î': ('I', 'circ'), 'Ï': ('I', 'trema'), 'Ô': ('O', 'circ'), 'Ö': ('O', 'trema'),
    'Ù': ('U', 'grave'), 'Û': ('U', 'circ'), 'Ü': ('U', 'trema'), 'Ÿ': ('Y', 'trema'),
}
for ch, (b, sorte) in ACCENTS.items():
    base = pixels(b)
    if b == 'i':
        base = sans_point(base)
    if b == 'y':  # les points au-dessus du corps de la lettre (sans le jambage)
        corps = {p for p in base if p[1] >= 0}
        NOUVEAUX[ch] = (base | accent(sorte, corps), avance(b))
        continue
    NOUVEAUX[ch] = (base | accent(sorte, base), avance(b))

# Ligatures œ, Œ : o (ou O) puis e (ou E), une colonne partagée
for ch, (a, b) in {'œ': ('o', 'e'), 'Œ': ('O', 'E')}.items():
    pa, pb = pixels(a), pixels(b)
    dx = max(p[0] for p in pa) - min(p[0] for p in pb)
    NOUVEAUX[ch] = (pa | {(x + dx, y) for x, y in pb}, avance(a) + dx)

NOUVEAUX['’'] = (pixels("'"), avance("'"))
NOUVEAUX['×'] = (pixels('x'), avance('x'))
NOUVEAUX['−'] = (pixels('-'), avance('-'))
NOUVEAUX['–'] = (pixels('-'), avance('-'))
NOUVEAUX['—'] = (dessin(['.########', '########.'], 1, 4), 11)
NOUVEAUX['·'] = (dessin(['##', '##'], 1, 3), 4)
NOUVEAUX['…'] = ({(x + k * 3, y) for k in range(3) for x, y in pixels('.')}, 10)
NOUVEAUX['«'] = (dessin(['.#..#', '#..#.', '.#..#'], 1, 4), 7)
NOUVEAUX['»'] = (dessin(['#..#.', '.#..#', '#..#.'], 1, 4), 7)
NOUVEAUX['‹'] = (dessin(['.#', '#.', '.#'], 1, 4), 4)
NOUVEAUX['›'] = (dessin(['#.', '.#', '#.'], 1, 4), 4)
NOUVEAUX['→'] = (dessin(['....##..', '.....##.', '########', '.....##.', '....##..'], 1, 5), 10)
ESPACE = 4  # l'espace d'origine (8 px) écartait trop les mots
NOUVEAUX['\u00a0'] = (set(), ESPACE)  # espace insécable
NOUVEAUX['\u202f'] = (set(), 3)  # espace fine (séparateur des milliers en français)


def glyphe(pix):
    pen = TTGlyphPen(None)
    # Une rangée de pixels contigus = un rectangle (sens horaire, comme TrueType)
    for y in sorted({p[1] for p in pix}):
        xs = sorted(p[0] for p in pix if p[1] == y)
        debut = prec = None
        for x in xs + [None]:
            if debut is None:
                debut = prec = x
                continue
            if x is not None and x == prec + 1:
                prec = x
                continue
            x0, x1, y0, y1 = debut * P, (prec + 1) * P, y * P, (y + 1) * P
            pen.moveTo((x0, y0))
            pen.lineTo((x0, y1))
            pen.lineTo((x1, y1))
            pen.lineTo((x1, y0))
            pen.closePath()
            debut = prec = x
    return pen.glyph()


for ch, (pix, adv) in NOUVEAUX.items():
    nom = f'uni{ord(ch):04X}'
    g = glyphe(pix)
    gl[nom] = g
    g.recalcBounds(gl)
    f['hmtx'][nom] = (adv * P, getattr(g, 'xMin', 0) if pix else 0)
    for t in f['cmap'].tables:
        if t.isUnicode():
            t.cmap[ord(ch)] = nom
f['hmtx'][cm[32]] = (ESPACE * P, 0)
f.setGlyphOrder(list(gl.glyphOrder))  # glyf ajoute lui-même les nouveaux noms
if 'post' in f:
    f['post'].formatType = 3.0  # sans noms de glyphes (plus simple, plus léger)
f['name'].setName('Fibberish FR', 1, 3, 1, 0x409)
f.save(SORTIE)
print(len(NOUVEAUX), 'glyphes ajoutés →', os.path.normpath(SORTIE))
