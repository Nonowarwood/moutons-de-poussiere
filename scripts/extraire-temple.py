# Le temple en ruine de la clairière du marchand : Props.png du pack
# « Resurrected RPG » d'Immunity (l'auteur de Forgotten Memories ;
# https://immunitys.itch.io/resurected-rpg-tile, prix libre, usage commercial
# permis, crédit facultatif, pas de redistribution), téléchargé par Noah le
# 3 déc. 2026 → public/sprites/temple/.
#   python3 -I scripts/extraire-temple.py [dossier du pack]
# Même format que le campement (scripts/planches_objets.py). Le pack ne dessine
# pas d'ombres : on en pose une au pied ; les dalles et les pierres du chemin,
# à plat, n'en ont pas. Le mur de soutènement (Wall.png) : une tranche de
# 160 px qui se répète sans couture (le rendu la pose en frise), sans ombre,
# et le sol de la terrasse au-dessus (terrasse.png).
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402
from planches_objets import charger, ombre_dessinee, planche, vierge  # noqa: E402

PACK = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/Resurrected RPG 1.1')
SORTIE = os.path.join(ICI, '..', 'public', 'sprites', 'temple')
os.makedirs(SORTIE, exist_ok=True)

props = charger(os.path.join(PACK, 'Props.png'))
# Ruines : obélisque, bloc brisé, colonne tombée, stèle au soleil, petit autel
planche(SORTIE, 'ruine', props, 128, [(16, 16, 48, 96), (86, 56, 132, 96), (152, 41, 192, 97), (400, 64, 432, 176), (208, 198, 239, 244)])
# À plat : l'estrade ronde (sous le marchand), et deux bouts de chemin de pierres
planche(SORTIE, 'dalle', props, 96, [(234, 261, 316, 296)], a_plat=True)
planche(SORTIE, 'paves', props, 128, [(10, 263, 122, 368), (220, 328, 322, 389)], a_plat=True)


# Des dalles plates en plus (les pierres des chemins du pack, une à une) et
# des cailloux : petits (pâles et sombres), puis deux gros éboulis.
planche(SORTIE, 'dallette', props, 48, [
    (10, 291, 29, 320), (17, 321, 40, 343), (34, 341, 71, 364), (59, 321, 98, 365), (92, 349, 122, 368),
    (229, 344, 267, 368), (267, 328, 294, 354), (295, 336, 322, 355), (414, 394, 446, 419), (453, 446, 480, 472),
], a_plat=True)
planche(SORTIE, 'pierre', props, 48, [
    (2, 449, 31, 477), (33, 452, 64, 475), (68, 450, 94, 464), (98, 451, 112, 464), (0, 482, 33, 511),
    (115, 449, 144, 477), (146, 452, 177, 475), (181, 450, 207, 464), (211, 451, 225, 464), (113, 482, 146, 511),
])
planche(SORTIE, 'eboulis', props, 80, [(2, 376, 61, 446), (113, 380, 172, 446)])

# Le mur de la terrasse, derrière le marchand (idée de Noah) : on est en
# contrebas. La face de briques à margelle de Wall.png (160 × 128, l'herbe au
# pied), raccourcie à 96 px (la margelle et le haut, puis le bas et son herbe).
# Pas d'ombre (Noah : une bande sous le mur jurait avec les taches au pied des
# arbres et des rochers). Se répète tous les 160 px (frise).
def mur(wall):
    L, H = 160, 96
    src = vierge(L, H)
    for y in range(H):
        sy = 384 + (y if y < 64 else y + 32)
        for x in range(L):
            src[y][x] = wall[sy][448 + x]
    return src


def hasard(x, y, k=0):
    return ((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) % 1000 / 1000


# Le sol de la terrasse, au-dessus du mur, jusqu'en haut de l'écran : l'herbe
# claire du jeu (sol/forgotten.png, tuile [20, 16]), unie, semée de ses
# touffes ; une tuile de 160 × 96 qui se répète dans les deux sens.
def terrasse(sol):
    L, H = 160, 96
    herbe = sol[256][320]
    t = [[herbe] * L for _ in range(H)]
    for k in range(30):
        n = int(hasard(k, 3) * 48)
        tx, ty = (20 + n % 16) * 16, (17 + n // 16) * 16
        ox, oy = int(hasard(k, 4) * L), int(hasard(k, 5) * H)
        for y in range(16):
            for x in range(16):
                p = sol[ty + y][tx + x]
                if p[3] > 127:
                    t[(oy + y) % H][(ox + x) % L] = p[:3] + (255,)
    return t


# Le portail du marchand (portal-Sheet.png du pack, 17 images de 192 × 112) :
# une arche de pierre et son anneau runique sur un tertre d'éboulis. Image 0 :
# l'anneau vide ; 1 à 3 : une étincelle ; 4 à 7 : la déchirure s'ouvre ; 6 à 16
# : le ciel étoilé, qui tourne en boucle (U.portail, src/rendu/dessin.js).
# Les cases font 128 px de haut (16 de plus en dessous) pour que l'ombre,
# dessinée au pied du tertre, tienne dans portail-ombre.png (une seule case).
def portail(src):
    L, H, N = 192, 112, len(src[0]) // 192
    images = vierge(N * L, 128)
    for y in range(H):
        for x in range(N * L):
            images[y][x] = src[y][x]
    objet = [ligne[:L] for ligne in images[:H]]
    xs = [x for y in range(H) for x in range(L) if objet[y][x][3]]
    ys = [y for y in range(H) for x in range(L) if objet[y][x][3]]
    pied = ((min(xs) + max(xs) + 1) / 2, max(ys))
    ombre = ombre_dessinee(objet, L, H, pied, xs)
    ombre = [(ombre[y] if y < len(ombre) else [(0, 0, 0, 0)] * L) for y in range(128)]
    png.ecrire(os.path.join(SORTIE, 'portail.png'), N * L, 128, images)
    png.ecrire(os.path.join(SORTIE, 'portail-ombre.png'), L, 128, ombre)
    print(f'portail: {N} images de {L} × 128')


portail(charger(os.path.join(PACK, 'portal-Sheet.png')))

planche(SORTIE, 'mur', mur(charger(os.path.join(PACK, 'Wall.png'))), 160, [(0, 0, 160, 96)], sans_ombre=True)
png.ecrire(os.path.join(SORTIE, 'terrasse.png'), 160, 96, terrasse(charger(os.path.join(ICI, '..', 'public', 'sprites', 'sol', 'forgotten.png'))))
open(os.path.join(SORTIE, 'LICENCE.txt'), 'w').write(
    '« Resurrected RPG » (Props.png, Wall.png, portal-Sheet.png) d’Immunity (https://immunitys.itch.io/resurected-rpg-tile),\n'
    'téléchargé par Noah le 3 déc. 2026. Licence du pack : modification et usage personnel ou\n'
    'commercial permis ; crédit facultatif mais apprécié ; ni reconditionnement, ni\n'
    'redistribution, ni revente des fichiers, modifiés ou non.\n'
    'Découpé par scripts/extraire-temple.py (ombres dessinées au pied).\n'
)
