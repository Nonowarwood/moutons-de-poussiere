# Découpe les personnages jouables téléchargés par Noah (dossier « personnage »
# du bureau) en images séparées (frame_000.png…), comme le chevalier d'acier.
#   python3 -I scripts/extraire-personnages.py ~/Desktop/personnage
# - « Meow Knight » : planches verticales, images de tailles inégales ; chaque
#   image est recalée sur une toile de 32 × 24, les pieds sur la ligne 21.
# - Chevalier écarlate (« knight 3 ») : planches horizontales de 42 × 42.
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

SOURCE = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/personnage')
SPRITES = os.path.join(ICI, '..', 'public', 'sprites')


def ecrire(dossier, k, pix):
    os.makedirs(dossier, exist_ok=True)
    png.ecrire(os.path.join(dossier, f'frame_{k:03d}.png'), len(pix[0]), len(pix), [[tuple(px) for px in r] for r in pix])


def blocs(p, w, h):
    """Images d'une planche verticale : suites de lignes non vides."""
    pleines = [any(p[y][x][3] for x in range(w)) for y in range(h)]
    res, y = [], 0
    while y < h:
        if pleines[y]:
            y0 = y
            while y < h and pleines[y]:
                y += 1
            res.append((y0, y - 1))
        else:
            y += 1
    return res


# Meow Knight
MK = os.path.join(SOURCE, 'Meow Knight')
L, H, PIED = 32, 24, 21
for anim, fichier in [('repos', 'Idle'), ('marche', 'Run'), ('glissade', 'Dodge'), ('mort', 'Death')]:
    w, h, p = png.lire(os.path.join(MK, f'Meow-Knight_{fichier}.png'))
    for k, (y0, y1) in enumerate(blocs(p, w, h)):
        toile = [[(0, 0, 0, 0)] * L for _ in range(H)]
        haut = y1 - y0 + 1
        for j in range(haut):
            for x in range(w):
                toile[PIED - haut + 1 + j][x] = p[y0 + j][x]
        ecrire(os.path.join(SPRITES, 'meow', anim), k, toile)
    print('meow', anim, len(blocs(p, w, h)), 'images')

# Chevalier écarlate
for anim, fichier in [('repos', 'knight 3 idle.png'), ('marche', 'knight walk animation.png'), ('mort', 'knight death animation.png')]:
    w, h, p = png.lire(os.path.join(SOURCE, fichier))
    for k in range(w // 42):
        ecrire(os.path.join(SPRITES, 'ecarlate', anim), k, [r[k * 42:(k + 1) * 42] for r in p])
    print('écarlate', anim, w // 42, 'images')

for nom, texte in [('meow', '« Meow Knight » (pack gratuit téléchargé par Noah) : Idle → repos, Run → marche, Dodge → glissade (dash), Death → mort.'),
                   ('ecarlate', '« knight 3 » (pack gratuit téléchargé par Noah) : idle → repos, walk → marche, death → mort.')]:
    with open(os.path.join(SPRITES, nom, 'SOURCE.txt'), 'w') as f:
        f.write(texte + '\nDécoupé par scripts/extraire-personnages.py.\n')
