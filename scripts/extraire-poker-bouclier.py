# Bouclier (arme) et cartes (bonus Joker).
#  - Boucliers : « weapons_and_tools » de Beast Pixels (CC BY 4.0,
#    https://beast-pixels.itch.io/), cases de 24 px ; contour sombre ajouté
#    → public/sprites/objets/bouclier.png, egide.png (jeu) et public/icones/
#    bouclier.png, egide.png (34 × 34, comme les autres icônes).
#  - Cartes : « Pixelated Deck » (paquet classique, 48 × 64) → public/sprites/cartes/
#    1..52.png (1-13 ♣, 14-26 ♥, 27-39 ♠, 40-52 ♦ ; As, 2…10, Valet, Dame, Roi),
#    joker.png, et l'icône du bonus (joker réduit de moitié, 34 × 34).
# Usage : python3 -I scripts/extraire-poker-bouclier.py ~/Desktop
import os
import shutil
import sys
import tempfile
import zipfile

sys.path.insert(0, os.path.dirname(__file__))
import png_outil as png  # noqa: E402

BUREAU = sys.argv[1]
RACINE = os.path.join(os.path.dirname(__file__), '..', 'public')
ENCRE = (26, 14, 19, 255)  # #1a0e13, le contour du chevalier

# ---- Boucliers ----
w, h, P = png.lire(os.path.join(BUREAU, 'weapons_and_tools', 'weapon_and_tools.png'))


def case24(l, c):
    return [[tuple(P[l * 24 + y][c * 24 + x]) for x in range(24)] for y in range(24)]


def recadrer(pix):
    ys = [y for y in range(len(pix)) if any(p[3] for p in pix[y])]
    xs = [x for x in range(len(pix[0])) if any(pix[y][x][3] for y in range(len(pix)))]
    return [r[min(xs):max(xs) + 1] for r in pix[min(ys):max(ys) + 1]]


os.makedirs(os.path.join(RACINE, 'sprites', 'objets'), exist_ok=True)
for nom, (l, c) in {'bouclier': (1, 6), 'egide': (2, 6)}.items():
    pix = recadrer(case24(l, c))
    pw, ph = len(pix[0]) + 2, len(pix) + 2
    pix = png.contour(png.centrer(pix, len(pix[0]), len(pix), pw, ph), pw, ph, ENCRE)
    png.ecrire(os.path.join(RACINE, 'sprites', 'objets', nom + '.png'), pw, ph, pix)
    png.ecrire(os.path.join(RACINE, 'icones', nom + '.png'), 34, 34, png.centrer(pix, pw, ph, 34, 34))

# ---- Cartes ----
dossier = os.path.join(RACINE, 'sprites', 'cartes')
os.makedirs(dossier, exist_ok=True)
tmp = tempfile.mkdtemp()
with zipfile.ZipFile(os.path.join(BUREAU, 'Pixelated Deck.zip')) as z:
    z.extractall(tmp)
base = os.path.join(tmp, 'Pixelated Deck')
for n in range(1, 53):
    shutil.copy(os.path.join(base, 'Separated Cards', f'{n}.png'), os.path.join(dossier, f'{n}.png'))
jw, jh, J = png.lire(os.path.join(base, 'JokerSheet.png'))
joker = [[tuple(J[y][x]) for x in range(48)] for y in range(64)]
png.ecrire(os.path.join(dossier, 'joker.png'), 48, 64, joker)
# Icône : le joker réduit de moitié (un pixel sur deux), centré dans 34 × 34
petit = [[joker[y * 2][x * 2] for x in range(24)] for y in range(32)]
png.ecrire(os.path.join(RACINE, 'icones', 'joker.png'), 34, 34, png.centrer(petit, 24, 32, 34, 34))
shutil.rmtree(tmp)
with open(os.path.join(dossier, 'SOURCE.txt'), 'w') as f:
    f.write('« Pixelated Deck » (paquet classique), téléchargé par Noah ; pas de licence fournie (READ ME vide), à vérifier.\n')
print('ok')
