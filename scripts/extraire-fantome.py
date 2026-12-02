"""Fantôme : découpe la planche d'aperçu (GIF 768 × 768, pixels ×4, 4 directions)
en planches pour le jeu : public/sprites/fantome/repos.png et marche.png.

On garde le fantôme de gauche (tourné vers la gauche, comme les autres
ennemis), on revient à la taille d'origine (1 pixel sur 4), on retire le fond
en damier et l'ombre au sol (le jeu pose la sienne), et le contour noir prend
la couleur de celui du chevalier (U.contourJouable).

Usage : python3 scripts/extraire-fantome.py chemin/vers/fantome.gif
"""

import sys
from pathlib import Path

from PIL import Image

ECHELLE = 4  # le GIF est agrandi ×4
CASE = 32  # cases de 32 × 32 dans la planche du jeu
# Zone du fantôme de gauche dans l'image d'origine (192 × 192), ombre comprise
ZONE = (40, 82, 84, 116)
FOND = {(45, 45, 45), (56, 56, 56), (30, 28, 32)}  # damier + ombre au sol
CONTOUR = (0, 0, 0)
CONTOUR_JEU = (0x1A, 0x0E, 0x13)

racine = Path(__file__).resolve().parent.parent
gif = Image.open(sys.argv[1])

images = []
for n in range(gif.n_frames):
    gif.seek(n)
    grand = gif.convert('RGB')
    petit = grand.resize((grand.width // ECHELLE, grand.height // ECHELLE), Image.NEAREST)
    zone = petit.crop(ZONE).convert('RGBA')
    px = zone.load()
    for y in range(zone.height):
        for x in range(zone.width):
            c = px[x, y][:3]
            if c in FOND:
                px[x, y] = (0, 0, 0, 0)
            elif c == CONTOUR:
                px[x, y] = (*CONTOUR_JEU, 255)
    images.append(zone)

# Boîte commune à toutes les images, pour que le fantôme ne saute pas.
boites = [im.getbbox() for im in images]
x0 = min(b[0] for b in boites)
y0 = min(b[1] for b in boites)
x1 = max(b[2] for b in boites)
y1 = max(b[3] for b in boites)
l, h = x1 - x0, y1 - y0
assert l <= CASE and h <= CASE, (l, h)
# Centré en largeur, pieds sur la dernière ligne utile (CASE - 2)
dx = (CASE - l) // 2 - x0
dy = CASE - 2 - y1

sortie = racine / 'public/sprites/fantome'
sortie.mkdir(parents=True, exist_ok=True)
# Le GIF enchaîne deux animations (80 ms par image) : repos (images 0 à 3,
# jouées deux fois) puis marche (images 8 à 13, jouées trois fois).
for nom, rang in (('repos', range(0, 4)), ('marche', range(8, 14))):
    planche = Image.new('RGBA', (CASE * len(rang), CASE), (0, 0, 0, 0))
    for n, k in enumerate(rang):
        planche.paste(images[k], (n * CASE + dx, dy), images[k])
    planche.save(sortie / f'{nom}.png')
print(f'fantôme de {l} × {h} px, pieds à y = {CASE - 2}, milieu x = {(CASE - l) // 2 + l / 2}')
