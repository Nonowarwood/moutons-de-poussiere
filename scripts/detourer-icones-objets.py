# Icônes détourées des objets, pour le HUD (petites, sans fond, avec un
# contour de la couleur de leur rareté, à la Risk of Rain : src/ui/hud.js).
#   python3 scripts/detourer-icones-objets.py [dossier du pack 32x32]
# Pour chaque objet (bloc `legendaires` de src/univers/prototype.js), on
# reprend son icône d'origine (« icons_32x32_origine », d'après SOURCES.txt)
# et on retire le fond : le carré violet, le disque sombre et son liseré, par
# remplissage depuis le bord (les parties sombres enfermées par le dessin
# restent). Les icônes venues d'anciens packs sont prises dans le jeu ; la
# petite série carrée « 2 Icons » est découpée en disque.
# Sortie : public/icones/32x32/detourees/<même nom>.png (32 × 32).
# Pas le dossier « icons_32x32 » du pack : sa série « 1/2 Icons » n'est pas
# numérotée comme la version avec fond, et son détourage troue des dessins.
import math
import os
import re
import sys
from PIL import Image

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
PACK = ARGS[0] if ARGS else os.path.expanduser('~/Desktop/environnement et upadate du matin/32x32')
ORIGINE = os.path.join(PACK, 'icons_32x32_origine')
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONES = os.path.join(ICI, 'public/icones/32x32')
SORTIE = os.path.join(ICONES, 'detourees')
CARREES = {'comete.png', 'supernova.png', 'jouvence.png', 'rayon-celeste.png'}
# Icônes dont une partie sombre, enfermée, fait partie du dessin (couleur du
# trèfle et du pique, moitié noire du masque, verre de la lanterne) : on n'y
# retire que le fond relié au bord.
GARDER_INTERIEUR = {'carte-trefle.png', 'carte-pique.png', 'masque-brise.png', 'lanterne.png'}


def fond(p, x, y):
    r, g, b, a = p
    if a == 0:
        return True
    # couronne extérieure (bord de l'ancien disque) : tout pixel très sombre
    if math.hypot(x - 15.5, y - 15.5) > 12.5 and r < 50 and g < 30 and b < 40:
        return True
    if 55 <= r <= 68 and 28 <= g <= 40 and 50 <= b <= 62:  # carré et liseré du disque
        return True
    return 28 <= r <= 46 and 13 <= g <= 24 and 18 <= b <= 32  # disque sombre


def disque(p):
    r, g, b, a = p
    if a == 0:
        return False
    return (28 <= r <= 46 and 13 <= g <= 24 and 18 <= b <= 32) or (55 <= r <= 68 and 28 <= g <= 40 and 50 <= b <= 64)


def retirer(im, interieur=True):
    w, h = im.size
    px = im.load()
    vu = set()
    pile = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    while pile:
        x, y = pile.pop()
        if (x, y) in vu or not (0 <= x < w and 0 <= y < h):
            continue
        vu.add((x, y))
        if not fond(px[x, y], x, y):
            continue
        px[x, y] = (0, 0, 0, 0)
        pile += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    # Le disque vu à travers le dessin (centre d'un anneau, d'un collier,
    # d'une roue dentée…) : les zones de sa couleur enfermées par le dessin
    # partent aussi, à partir de 4 pixels (en dessous, c'est de l'ombrage).
    vus = set()
    for sx in range(w if interieur else 0):
        for sy in range(h):
            if (sx, sy) in vus or not disque(px[sx, sy]):
                continue
            zone, file = [], [(sx, sy)]
            vus.add((sx, sy))
            while file:
                cx, cy = file.pop()
                zone.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in vus and disque(px[nx, ny]):
                        vus.add((nx, ny))
                        file.append((nx, ny))
            if len(zone) >= 4:
                for z in zone:
                    px[z] = (0, 0, 0, 0)
    # petits amas sombres restés seuls (1 à 3 pixels)
    vus = set()
    for sx in range(w):
        for sy in range(h):
            if (sx, sy) in vus or px[sx, sy][3] == 0:
                continue
            amas, file = [], [(sx, sy)]
            vus.add((sx, sy))
            while file:
                cx, cy = file.pop()
                amas.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1), (cx + 1, cy + 1), (cx - 1, cy - 1), (cx + 1, cy - 1), (cx - 1, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in vus and px[nx, ny][3]:
                        vus.add((nx, ny))
                        file.append((nx, ny))
            if len(amas) <= 3 and all(max(px[a][:3]) < 70 for a in amas):
                for a in amas:
                    px[a] = (0, 0, 0, 0)
    return im


def en_disque(im):
    px = im.load()
    for x in range(32):
        for y in range(32):
            if math.hypot(x - 15.5, y - 15.5) > 15.6:
                px[x, y] = (0, 0, 0, 0)
    return im


univers = open(os.path.join(ICI, 'src/univers/prototype.js'), encoding='utf-8').read()
bloc = univers[univers.index('  legendaires: {'):]
bloc = bloc[: bloc.index('\n  },')]
noms = sorted({m + '.png' for m in re.findall(r"image: ico\('([^']+)'\)", bloc)})
sources = {}
for l in open(os.path.join(ICONES, 'SOURCES.txt'), encoding='utf-8'):
    if '  <-  ' in l:
        n, s = l.strip().split('  <-  ', 1)
        sources.setdefault(n, s)

os.makedirs(SORTIE, exist_ok=True)
for nom in noms:
    s = sources.get(nom, '')
    chemin = os.path.join(ORIGINE, s)
    if s and not s.startswith(('ancien:', 'detoure:')) and os.path.exists(chemin):
        im = Image.open(chemin).convert('RGBA')
    else:
        # ancien pack : l'icône du jeu (34 × 34, bordée d'1 px)
        im = Image.open(os.path.join(ICONES, nom)).convert('RGBA')
        if im.size == (34, 34):
            im = im.crop((1, 1, 33, 33))
    im = retirer(im, nom not in GARDER_INTERIEUR)
    if nom in CARREES:
        im = en_disque(im)
    im.save(os.path.join(SORTIE, nom))
print(f'{len(noms)} icônes détourées dans {os.path.relpath(SORTIE, ICI)}')
