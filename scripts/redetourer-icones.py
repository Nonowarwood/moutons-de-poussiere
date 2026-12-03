# Détoure proprement les icônes « detoure: » de public/icones/32x32/SOURCES.txt
# (étoile du sanctuaire doré, crâne du sanctuaire de défi, bourse du portail du marchand) depuis les dessins
# d'origine de Noah, qui ont un fond violet foncé.
#
# Le fond = les pixels sombres et violacés reliés au bord de l'image (remplissage
# depuis les bords, 4 voisins) : le liseré clair de l'objet arrête le remplissage,
# donc ses ombres intérieures, même sombres, restent. On borde ensuite d'1 px
# transparent (34 × 34, comme les autres icônes) : le jeu y pose son contour
# (avecContour, src/rendu/dessin.js), régulier tout autour.
#
#   python3 -I scripts/redetourer-icones.py [dossier des dessins] [--essai dossier]
# (par défaut : ~/Desktop/32x32/icons_32x32_origine ; --essai écrit ailleurs
# que dans public/, pour comparer avant de remplacer).
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from png_outil import ecrire, lire

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONES = os.path.join(RACINE, 'public', 'icones', '32x32')
SEUIL = 58  # luminosité au-dessous de laquelle un pixel violacé peut être du fond
NOIR = 45  # au-dessous, du fond quelle que soit la teinte (ombres brunâtres du fond)
ILOT = 6  # groupes de pixels isolés plus petits que ça : effacés

args = sys.argv[1:]
sortie = ICONES
if '--essai' in args:
    i = args.index('--essai')
    sortie = args[i + 1]
    del args[i:i + 2]
origine = args[0] if args else os.path.expanduser('~/Desktop/32x32/icons_32x32_origine')


def fond_possible(px):
    r, g, b, a = px
    if a == 0:
        return True
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    return lum < NOIR or (lum < SEUIL and g <= r and g <= b)


def detourer(w, h, pix):
    fond = [[False] * w for _ in range(h)]
    pile = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    while pile:
        x, y = pile.pop()
        if fond[y][x] or not fond_possible(pix[y][x]):
            continue
        fond[y][x] = True
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            xx, yy = x + dx, y + dy
            if 0 <= xx < w and 0 <= yy < h and not fond[yy][xx]:
                pile.append((xx, yy))
    # Îlots : quelques pixels du fond restés coincés (reliés seulement en
    # diagonale) ; on efface les groupes de moins de ILOT pixels.
    vu = [[False] * w for _ in range(h)]
    for y0 in range(h):
        for x0 in range(w):
            if fond[y0][x0] or vu[y0][x0]:
                continue
            groupe, pile = [], [(x0, y0)]
            vu[y0][x0] = True
            while pile:
                x, y = pile.pop()
                groupe.append((x, y))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < w and 0 <= yy < h and not fond[yy][xx] and not vu[yy][xx]:
                        vu[yy][xx] = True
                        pile.append((xx, yy))
            if len(groupe) < ILOT:
                for x, y in groupe:
                    fond[y][x] = True
    # 1 px transparent tout autour
    vide = (0, 0, 0, 0)
    out = [[vide] * (w + 2)]
    for y in range(h):
        out.append([vide] + [vide if fond[y][x] else pix[y][x] for x in range(w)] + [vide])
    out.append([vide] * (w + 2))
    return w + 2, h + 2, out


os.makedirs(sortie, exist_ok=True)
for ligne in open(os.path.join(ICONES, 'SOURCES.txt'), encoding='utf-8'):
    if '<-  detoure:' not in ligne:
        continue
    nom, source = [m.strip() for m in ligne.split('<-')]
    source = source[len('detoure:'):]
    w, h, pix = lire(os.path.join(origine, source))
    W, H, res = detourer(w, h, pix)
    ecrire(os.path.join(sortie, nom), W, H, res)
    print(nom, '<-', source, f'{W}×{H}')
