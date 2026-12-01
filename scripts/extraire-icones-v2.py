# Icônes remplacées (choisies avec Noah ; il a gardé les anciennes pour le reste) :
#  - « Shikashi's Fantasy Icons Pack v2 », Matt Firth (shikashipx), CC BY 4.0
#    (beaucoup d'icônes d'après game-icons.net, CC BY 3.0) ;
# Cases de 32 × 32 → public/icones/v2/<nom>.png, plus une planche « avant /
# après » pour comparer (argument 2, facultatif).
# Usage : python3 -I scripts/extraire-icones-v2.py ~/Desktop [apercu.png]
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import png_outil as png  # noqa: E402

BUREAU = sys.argv[1]
SORTIE = os.path.join(os.path.dirname(__file__), '..', 'public', 'icones', 'v2')
os.makedirs(SORTIE, exist_ok=True)
SHIK = os.path.join(BUREAU, "Shikashi's Fantasy Icons Pack v2", '#1 - Transparent Icons.png')

# nom : (pack, ligne, colonne)
CHOIX = {
    'boomerang': ('shik', 6, 6),
    'flaque': ('shik', 0, 10),
    'regeneration': ('shik', 9, 6),
    'chance': ('shik', 13, 13),
    'croissance': ('shik', 2, 2),
    'malediction': ('shik', 0, 4),
}

planches = {'shik': png.lire(SHIK)}


def case(pack, l, c):
    w, h, P = planches[pack]
    return [[tuple(P[l * 32 + y][c * 32 + x]) for x in range(32)] for y in range(32)]


icones = {}
for nom, (pack, l, c) in CHOIX.items():
    pix = case(pack, l, c)
    icones[nom] = pix
    png.ecrire(os.path.join(SORTIE, nom + '.png'), 32, 32, pix)

with open(os.path.join(SORTIE, 'LICENCE.txt'), 'w') as f:
    f.write("Icônes tirées de :\n- « Shikashi's Fantasy Icons Pack v2 », Matt Firth (shikashipx), CC BY 4.0 — https://shikashipx.itch.io/shikashis-fantasy-icons-pack (d'après game-icons.net, CC BY 3.0)\nDécoupées par scripts/extraire-icones-v2.py.\n")
print(len(icones), 'icônes')

# Planche de comparaison : pour chaque nom, l'icône actuelle puis la nouvelle (×2)
if len(sys.argv) > 2:
    ACTUELLES = sys.argv[3].split(',') if len(sys.argv) > 3 else []
    actuelles = dict(a.split('=') for a in ACTUELLES)
    noms = list(CHOIX)
    K, PAS = 2, 36 * 2 * 2 + 16
    colonnes = 6
    lignes = (len(noms) + colonnes - 1) // colonnes
    W, H = colonnes * PAS, lignes * (36 * K + 12)
    out = [[(34, 30, 44, 255)] * W for _ in range(H)]
    for i, nom in enumerate(noms):
        ox = (i % colonnes) * PAS
        oy = (i // colonnes) * (36 * K + 12)
        for j, pix in enumerate([png.lire(actuelles[nom])[2] if nom in actuelles else None, icones[nom]]):
            if pix is None:
                continue
            for y in range(len(pix)):
                for x in range(len(pix[0])):
                    p = tuple(pix[y][x])
                    if p[3] < 128:
                        continue
                    for dy in range(K):
                        for dx in range(K):
                            out[oy + y * K + dy][ox + j * 36 * K + x * K + dx] = p[:3] + (255,)
    png.ecrire(sys.argv[2], W, H, out)
