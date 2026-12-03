# Le campement du marchand : pack « Basic Camp » de Grajo (https://grajopx.itch.io/basic-camp,
# prix libre, usage commercial permis, crédit facultatif, revente interdite),
# téléchargé par Noah le 3 déc. 2026 → public/sprites/camp/.
#   python3 -I scripts/extraire-camp.py [dossier du pack]
#
# Comme le décor de la forêt (scripts/extraire-forgotten.py) : pour chaque sorte,
# une planche d'une ligne (stade 1) × 10 colonnes (variantes), cases carrées,
# X.png = l'objet seul, X-ombre.png = son ombre seule. Le pack dessine ses
# ombres en noir translucide : on les sépare de l'objet et on les passe à la
# couleur des ombres de la forêt. Les objets qui n'en ont pas en reçoivent une
# (une tache plate au pied). Le feu de camp : ses 6 images en colonnes.
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
from planches_objets import charger, planche as planche_objets  # noqa: E402

PACK = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/basic camp')
SORTIE = os.path.join(ICI, '..', 'public', 'sprites', 'camp')
os.makedirs(SORTIE, exist_ok=True)
camp = charger(os.path.join(PACK, 'basiccamp.png'))
# Caisses (sans contour) : seule, avec un sac à droite, à gauche, seule
planche_objets(SORTIE, 'caisse', camp, 48, [(14, 22, 50, 60), (78, 22, 121, 62), (135, 22, 178, 62), (206, 22, 242, 60)])
# Petit bivouac : souche, billot et sa hache, bûches, foyer éteint, foyer en braises
planche_objets(SORTIE, 'bivouac', camp, 48, [(6, 168, 28, 188), (38, 163, 72, 188), (102, 167, 122, 187), (143, 167, 179, 189), (207, 167, 243, 189)])
# Charrette à bras (avec son ombre), tournée vers la droite puis vers la gauche
planche_objets(SORTIE, 'charrette', camp, 96, [(267, 116, 351, 185), (364, 116, 448, 185)])
# Tentes de toile (avec leur ombre) : 4 formes, chacune dans les deux sens
planche_objets(SORTIE, 'tente', camp, 96, [
    (10, 430, 78, 497), (102, 430, 170, 497), (204, 428, 274, 504), (304, 428, 374, 504),
    (12, 524, 82, 600), (110, 524, 180, 600), (202, 526, 270, 593), (308, 526, 376, 593),
])
# Tapis de couchage, posés à plat
planche_objets(SORTIE, 'tapis', camp, 64, [(397, 259, 460, 304), (397, 355, 460, 400)], a_plat=True)
# Feu de camp : 6 images de 64 px
feu = charger(os.path.join(PACK, 'campfire.png'))
planche_objets(SORTIE, 'feu', feu, 64, [(i * 64, 0, i * 64 + 64, 64) for i in range(6)])
open(os.path.join(SORTIE, 'LICENCE.txt'), 'w').write(
    '« Basic Camp » de Grajo (https://grajopx.itch.io/basic-camp), téléchargé par Noah le 3 déc. 2026.\n'
    'Licence du pack : usage commercial et non commercial permis, modifications permises,\n'
    'revente interdite (même modifié) ; crédit facultatif mais apprécié.\n'
    'Découpé par scripts/extraire-camp.py (objet et ombre séparés, ombre à la couleur de la forêt).\n'
)
