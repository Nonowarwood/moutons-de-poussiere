# Découpe les pièces du HUD dans « Stone UI » (pack gratuit téléchargé par Noah,
# ~/Desktop/Stone UI.zip) et les range dans public/ui/pierre/.
#   python3 -I scripts/extraire-stone.py
# La police du pack n'est pas utilisée (Noah ne l'aime pas) : les textes du HUD
# restent en Jersey 10.
import os
import sys
import tempfile
import zipfile

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

ZIP = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/Stone UI.zip')
SORTIE = os.path.join(ICI, '..', 'public', 'ui', 'pierre')
os.makedirs(SORTIE, exist_ok=True)

with zipfile.ZipFile(ZIP) as z, tempfile.TemporaryDirectory() as tmp:
    chemin = os.path.join(tmp, 'planche.png')
    with open(chemin, 'wb') as f:
        f.write(z.read('Stone_UI_Sprite_Sheet.png'))
    W, H, P = png.lire(chemin)

P = [[tuple(px) if len(px) == 4 else tuple(px) + (255,) for px in rang] for rang in P]


def colonnes(xs, y0, y1):
    """Image faite des colonnes xs (dans l'ordre donné), lignes y0 à y1 incluses."""
    return [[P[y][x] for x in xs] for y in range(y0, y1 + 1)]


def ecrire(nom, pix):
    png.ecrire(os.path.join(SORTIE, nom), len(pix[0]), len(pix), pix)
    print(nom, len(pix[0]), '×', len(pix))


# Barres « cœur » et « orbe » (versions vides, longues : y 38-56). Chacune est
# coupée en deux : le médaillon avec sa jonction, puis la piste (une colonne du
# milieu, étirée par le CSS, et le bout droit). Le remplissage est une couleur
# unie sur les lignes 46-49 (8 à 11 de l'image) : #cf573c (rouge), #73bed3 (bleu).
Y0, Y1 = 38, 56
ecrire('coeur.png', colonnes(range(214, 235), Y0, Y1))  # cœur + jonction (21 colonnes)
ecrire('piste-rouge.png', colonnes([244, 258, 259, 260], Y0, Y1))
ecrire('orbe.png', colonnes(range(343, 363), Y0, Y1))  # orbe + jonction (20 colonnes)
ecrire('piste-bleue.png', colonnes([373, 386, 387, 388], Y0, Y1))
# Barre du chef (gardien, boss) : la piste rouge avec un bout de chaque côté.
ecrire('piste-chef.png', colonnes([260, 259, 258, 244, 258, 259, 260], Y0, Y1))

# Cadre de pierre (panneau carré 48 × 48 en x 0, y 0) réduit à ce qui compte
# pour un border-image : bords de 4 (haut), 3 (côtés), 5 (bas, avec l'ombre).
LIGNES = [0, 1, 2, 3, 24, 43, 44, 45, 46, 47]
COLS = [0, 1, 2, 24, 45, 46, 47]
cadre = [[P[y][x] for x in COLS] for y in LIGNES]
ecrire('cadre.png', cadre)

# Variantes recolorées : or (arme évoluée), violet (objet légendaire).
def recolorer(pix, table):
    return [[table.get('%02x%02x%02x' % px[:3], None) or px for px in rang] for rang in pix]


def rgb(h, a=255):
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


OR = {'819793': rgb('f4d58d'), '6b8685': rgb('d9a441'), '577777': rgb('b9862c'), '4a6466': rgb('9c6b1f'), '394d50': rgb('6e4a12')}
VIOLET = {'819793': rgb('dcc2ff'), '6b8685': rgb('a77fe0'), '577777': rgb('8a64c4'), '4a6466': rgb('6a4a9c'), '394d50': rgb('4a3270'), '152028': rgb('2c1f3d')}
ecrire('cadre-or.png', recolorer(cadre, OR))
ecrire('cadre-violet.png', recolorer(cadre, VIOLET))

with open(os.path.join(SORTIE, 'SOURCE.txt'), 'w') as f:
    f.write('« Stone UI » (pack gratuit téléchargé par Noah), découpé par scripts/extraire-stone.py.\n'
            'coeur/orbe : médaillons des barres de vie et d’expérience ; piste-* : bout droit + colonne étirée ;\n'
            'cadre : panneau carré réduit (bords 4/3/5/3) ; cadre-or et cadre-violet : recolorés.\n'
            'La police du pack n’est pas utilisée.\n')
