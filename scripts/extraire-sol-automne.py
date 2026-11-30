# Prépare le sol d'automne → public/sprites/sol/automne.png (tuiles de 16 px).
#   python3 -I scripts/extraire-sol-automne.py [dossier du pack]
# Source : « Mana Seed seasonal forest sample (autumn) » de Seliel the Shaper
# (bureau de Noah), « seasonal sample (autumn).png », planche de 16 × 16 tuiles.
# On n'en prend que le sol : herbe, herbe jonchée de feuilles, terre et ses bords.
# Les tuiles sont rangées comme l'attend src/rendu/sol.js (voir U.sol) :
#
#   colonnes 0-2, lignes 0-2 : bords (case d'herbe qui touche la terre au nord,
#                              à l'ouest…, même sens que le bloc 3 × 3 de l'ancien pack)
#   colonnes 3-4, lignes 0-1 : coins rentrants (terre en diagonale seulement)
#   colonne 5,   lignes 0-1 : deux touffes (pour le vent), sur l'herbe pleine
#   ligne 3 : 5 herbes pleines      ligne 4 : 4 herbes jonchées de feuilles
#   ligne 5 : 5 terres
#
# Le pack n'a pas de touffes à part : on reprend la forme des deux touffes de
# l'ancien pack (TopDownFantasy-Forest, sprites/sol/foret.png, tuiles [5,0] et
# [5,1]), repeintes avec les couleurs de l'herbe d'automne.
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

PACK = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/mana seed seasonal forest sample (autumn)')
SOURCE = os.path.join(PACK, 'seasonal sample (autumn).png')
ANCIEN = os.path.join(ICI, '..', 'public', 'sprites', 'sol', 'foret.png')
SORTIE = os.path.join(ICI, '..', 'public', 'sprites', 'sol', 'automne.png')
T = 16
VIDE = (0, 0, 0, 0)

w, h, src = png.lire(SOURCE)
_, _, anc = png.lire(ANCIEN)


def tuile(pix, c, l):
    return [[tuple(pix[l * T + y][c * T + x]) for x in range(T)] for y in range(T)]


# [colonne, ligne] dans la planche Mana Seed → [colonne, ligne] dans la nôtre.
PLACES = {
    # Bords : case d'herbe dont la terre est au…
    (0, 0): (1, 3),  # nord et ouest
    (1, 0): (2, 2),  # nord
    (2, 0): (2, 3),  # nord et est
    (0, 1): (3, 1),  # ouest
    (1, 1): (0, 1),  # (milieu : jamais posé, de l'herbe)
    (2, 1): (1, 1),  # est
    (0, 2): (1, 4),  # sud et ouest
    (1, 2): (2, 0),  # sud
    (2, 2): (2, 4),  # sud et est
    # Coins rentrants : terre seulement en diagonale, au…
    (3, 0): (1, 0),  # sud-est
    (4, 0): (3, 0),  # sud-ouest
    (3, 1): (1, 2),  # nord-est
    (4, 1): (3, 2),  # nord-ouest
}
for k in range(5):
    PLACES[(k, 3)] = (0, 1 + k)  # herbes pleines
    PLACES[(k, 5)] = (4, k)      # terres (4,0 est la même que 2,1)
# Herbes jonchées de feuilles (lignes 6-7 du pack : on en garde 4 bien différentes).
PLACES[(0, 4)] = (0, 6)
PLACES[(1, 4)] = (2, 6)
PLACES[(2, 4)] = (1, 7)
PLACES[(3, 4)] = (3, 7)

COLS, LIGS = 6, 6
out = [[VIDE] * (COLS * T) for _ in range(LIGS * T)]


def poser(t, c, l):
    for y in range(T):
        for x in range(T):
            out[l * T + y][c * T + x] = t[y][x]


for (c, l), (sc, sl) in PLACES.items():
    poser(tuile(src, sc, sl), c, l)

# Touffes : pixels de l'ancienne touffe qui diffèrent de l'ancienne herbe pleine,
# repeints du plus clair au plus sombre avec les tons de l'herbe d'automne.
REPEINT = {
    (74, 134, 54): (186, 146, 76, 255),
    (35, 93, 49): (155, 102, 39, 255),
    (7, 51, 59): (133, 73, 44, 255),
}
fond_ancien = tuile(anc, 1, 1)
pleine = tuile(src, 0, 1)
for k, ligne in enumerate((0, 1)):
    t = tuile(anc, 5, ligne)
    neuf = [r[:] for r in pleine]
    for y in range(T):
        for x in range(T):
            if t[y][x] != fond_ancien[y][x]:
                neuf[y][x] = REPEINT[t[y][x][:3]]
    poser(neuf, 5, k)

png.ecrire(SORTIE, COLS * T, LIGS * T, out)
print('écrit', os.path.normpath(SORTIE))
