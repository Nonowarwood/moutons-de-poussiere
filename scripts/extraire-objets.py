# Prépare les images des objets à usage limité → public/sprites/objets/.
#   python3 -I scripts/extraire-objets.py
# Fusil à pompe : « Ranitayas Guns Pack (16+ pixelart guns) » (bureau de Noah),
# Shotguns/Outlined/4Shotgun04.png, dont le contour blanc est repeint de la
# couleur du contour du chevalier (#1a0e13). Les pixels de contour sont ceux de
# la version « Outlined » qui n'existent pas dans la version sans contour
# (décalée d'un pixel : le contour ajoute une ligne de chaque côté).
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

PACK = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/Ranitayas Guns Pack (16+ pixelart guns)')
SORTIE = os.path.join(ICI, '..', 'public', 'sprites', 'objets')
os.makedirs(SORTIE, exist_ok=True)
CONTOUR = (0x1a, 0x0e, 0x13, 255)


def contour_sombre(dossier, nom):
    _, _, sans = png.lire(os.path.join(PACK, dossier, nom))
    w, h, avec = png.lire(os.path.join(PACK, dossier, 'Outlined', nom))
    sortie = []
    for y in range(h):
        rang = []
        for x in range(w):
            px = tuple(avec[y][x]) if len(avec[y][x]) == 4 else tuple(avec[y][x]) + (255,)
            dedans = 0 < x < w - 1 and 0 < y < h - 1 and sans[y - 1][x - 1][3] > 0
            rang.append(CONTOUR if px[3] and not dedans else px)
        sortie.append(rang)
    return w, h, sortie


w, h, fusil = contour_sombre('Shotguns', '4Shotgun04.png')
png.ecrire(os.path.join(SORTIE, 'fusil.png'), w, h, fusil)
print('fusil.png', w, '×', h)

# Nourriture : « Ghostpixxells pixel food » (32 × 32), les 8 que Noah a posées sur son bureau.
import shutil  # noqa: E402
BUREAU = os.path.expanduser('~/Desktop')
ALIMENTS = {
    '101_waffle': 'gaufre', '26_chocolate': 'chocolat', '61_jam': 'confiture', '07_bread': 'brioche',  # sucrés
    '36_dumplings': 'raviolis', '38_friedegg': 'oeuf', '85_roastedchicken': 'poulet', '95_steak': 'steak',  # salés
}
for source, nom in ALIMENTS.items():
    shutil.copyfile(os.path.join(BUREAU, f'{source}.png'), os.path.join(SORTIE, f'{nom}.png'))
    print(f'{nom}.png')

with open(os.path.join(SORTIE, 'SOURCE.txt'), 'w') as f:
    f.write('fusil.png : « Ranitayas Guns Pack (16+ pixelart guns) », Shotguns/Outlined/4Shotgun04.png, téléchargé par Noah\n'
            'le 29 nov. 2026 ; contour blanc repeint en #1a0e13 (celui du chevalier) par scripts/extraire-objets.py.\n'
            '33 × 9 px, canon vers la droite.\n'
            'gaufre, chocolat, confiture, brioche (sucrés), raviolis, oeuf, poulet, steak (salés) : « Ghostpixxells pixel food »\n'
            '(32 × 32), copiés tels quels depuis le bureau de Noah (101_waffle, 26_chocolate, 61_jam, 07_bread, 36_dumplings,\n'
            '38_friedegg, 85_roastedchicken, 95_steak).\n')
