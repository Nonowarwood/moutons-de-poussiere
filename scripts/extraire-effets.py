# Prépare les effets des coups à partir de « Hit animations » (Viktor Hahn,
# CC-BY 4.0), dossier « Attaque » du bureau de Noah → public/sprites/effets/.
#   python3 -I scripts/extraire-effets.py
# - coup.png  = swing01 (traînée du coup de poing), copiée telle quelle
# - impact.png = hit03 (étincelle sur un ennemi touché), copiée telle quelle
# - estoc-*.png : le coup de lance, d'après hit01 (un trait qui jaillit du coin
#   haut-droit vers le bas-gauche, 10 images de 64 × 64 en 5 × 2). Pour garder
#   des pixels nets dans les 8 directions, sans rotation :
#     diagonale  : l'image d'origine (vers le bas-gauche) ;
#     horizontale : la même, « cisaillée » (chaque colonne descend d'autant
#                   qu'elle est à gauche), ce qui couche le trait à l'horizontale
#                   (vers la gauche) sans toucher aux pixels ;
#     verticale  : l'horizontale transposée (vers le haut).
#   Les autres directions s'obtiennent en retournant l'image au dessin.
import os
import shutil
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

SOURCE = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/Attaque/hit_animations')
SORTIE = os.path.join(ICI, '..', 'public', 'sprites', 'effets')
os.makedirs(SORTIE, exist_ok=True)

shutil.copyfile(os.path.join(SOURCE, 'swing01.png'), os.path.join(SORTIE, 'coup.png'))
shutil.copyfile(os.path.join(SOURCE, 'hit03.png'), os.path.join(SORTIE, 'impact.png'))

C = 64
W, H, P = png.lire(os.path.join(SOURCE, 'hit01.png'))
P = [[tuple(px) if len(px) == 4 else tuple(px) + (255,) for px in rang] for rang in P]
VIDE = (0, 0, 0, 0)
images = [[[P[(k // 5) * C + y][(k % 5) * C + x] for x in range(C)] for y in range(C)] for k in range(10)]

# Diagonale : les 10 images côte à côte.
diag = [[px for im in images for px in im[y]] for y in range(C)]
png.ecrire(os.path.join(SORTIE, 'estoc-diagonale.png'), C * 10, C, diag)

# Horizontale : y' = y + x − 63 + 32 (l'axe x + y = 63 devient la ligne 32),
# puis recadrée sur les lignes utilisées par l'ensemble des images.
cisaillees = []
for im in images:
    sortie = [[VIDE] * C for _ in range(2 * C)]
    for y in range(C):
        for x in range(C):
            if im[y][x][3]:
                sortie[y + x - 63 + C][x] = im[y][x]
    cisaillees.append(sortie)
lignes = [y for y in range(2 * C) if any(s[y][x][3] for s in cisaillees for x in range(C))]
y0, y1 = min(lignes), max(lignes)
h = y1 - y0 + 1
horiz = [[px for s in cisaillees for px in s[y]] for y in range(y0, y1 + 1)]
png.ecrire(os.path.join(SORTIE, 'estoc-horizontale.png'), C * 10, h, horiz)
ligne_axe = C - y0  # la ligne de l'axe du trait dans l'image recadrée

# Verticale : transposée de l'horizontale (images empilées de haut en bas).
vert = [[cisaillees[k][y0 + x][y] for x in range(h)] for k in range(10) for y in range(C)]
png.ecrire(os.path.join(SORTIE, 'estoc-verticale.png'), h, C * 10, vert)

print(f'estoc : diagonale 64 × 64, horizontale 64 × {h} (axe à la ligne {ligne_axe}), verticale {h} × 64')

with open(os.path.join(SORTIE, 'LICENCE.txt'), 'w') as f:
    f.write('Effets : « Hit animations » de Viktor Hahn, licence Creative Commons Attribution 4.0\n'
            '(http://creativecommons.org/licenses/by/4.0/) : le citer dans les crédits du jeu.\n'
            'Téléchargé par Noah (dossier « Attaque » du bureau). Préparé par scripts/extraire-effets.py.\n'
            'coup.png = swing01 (11 images de 64 × 64) ; impact.png = hit03 (10 images en 5 × 2, le jeu joue les 4 premières) ;\n'
            'estoc-diagonale/horizontale/verticale.png = hit01 couché dans trois orientations (voir le script).\n')
