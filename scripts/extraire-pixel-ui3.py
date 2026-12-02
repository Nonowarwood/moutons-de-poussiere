# Découpe les cadres de barres (vie, expérience) dans « Pixel UI pack 3 »
# (~/Desktop/Pixel UI pack 3/04.png) et les range dans public/ui/pack3/.
#   python3 -I scripts/extraire-pixel-ui3.py
# Cadres 48 × 11 : bouts de 6 px (biseautés), milieu étirable ; le trou
# (lignes 7 à 9, en parallélogramme) est bouché en sombre pour la partie vide.
# Le remplissage est dessiné en CSS (couleurs du pack, voir src/style.css).
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

SOURCE = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/Pixel UI pack 3/04.png')
SORTIE = os.path.join(ICI, '..', 'public', 'ui', 'pack3')
os.makedirs(SORTIE, exist_ok=True)

W, H, P = png.lire(SOURCE)
P = [[tuple(px) if len(px) == 4 else tuple(px) + (255,) for px in rang] for rang in P]
VIDE = (20, 16, 26, 255)

for nom, y0 in (('acier', 3), ('gris', 19), ('cuivre', 35)):
    img = [list(P[y][0:48]) for y in range(y0, y0 + 11)]
    for rang in img[4:7]:  # lignes 7 à 9 de la planche : le trou
        xs = [x for x, px in enumerate(rang) if px[3] and sum(px[:3]) < 60]
        for x in range(xs[0] + 1, xs[-1]):
            if not rang[x][3]:
                rang[x] = VIDE
    png.ecrire(os.path.join(SORTIE, f'barre-{nom}.png'), 48, 11, img)

# barre-pierre : le cadre gris recoloré dans la pierre violette de l'interface
# (variables --pierre-3, --gris de src/style.css) : clair, moyen, ombre.
PIERRE = {(180, 180, 180): (138, 122, 152), (133, 133, 133): (96, 80, 110), (93, 93, 93): (59, 47, 70), (0, 0, 0): (10, 7, 13)}
W2, H2, G = png.lire(os.path.join(SORTIE, 'barre-gris.png'))
G = [[tuple(px) if len(px) == 4 else tuple(px) + (255,) for px in rang] for rang in G]
png.ecrire(os.path.join(SORTIE, 'barre-pierre.png'), W2, H2, [[PIERRE.get(px[:3], px[:3]) + (px[3],) for px in rang] for rang in G])

with open(os.path.join(SORTIE, 'SOURCE.txt'), 'w') as f:
    f.write('« Pixel UI pack 3 » (04.png), découpé par scripts/extraire-pixel-ui3.py.\n'
            'barre-* : cadres de barre 48 × 11 (bouts 6 px, milieu étirable, trou sombre).\n'
            'barre-pierre : barre-gris recolorée en pierre violette (celle du HUD).\n')
