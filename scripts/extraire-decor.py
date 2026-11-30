# Prépare la végétation et les rochers d'automne du pack « Seedgrown »
# (Kestrelworks, gratuit, téléchargé par Noah : ~/Desktop/Seedgrown).
#   python3 -I scripts/extraire-decor.py
# Pour chaque planche (3 stades × 10 variantes, cases carrées) : l'objet seul
# (version « no_shadow ») et son ombre seule (pixels que la version
# « with_shadow » ajoute autour), pour poser l'ombre au sol sous les personnages
# et l'objet à sa place parmi eux. → public/sprites/decor/
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

SOURCE = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/Seedgrown')
SORTIE = os.path.join(ICI, '..', 'public', 'sprites', 'decor')
os.makedirs(SORTIE, exist_ok=True)

SAISON = 'autumn'
PLANCHES = [  # (nom dans le pack, taille des cases, nom dans le jeu)
    ('oak', 64, 'chene'),
    ('pine', 64, 'pin'),
    ('bush', 64, 'buisson'),
    ('rock', 64, 'rocher'),
    ('bush', 32, 'buisson'),
    ('rock', 32, 'rocher'),
]


def rgba(px):
    return tuple(px) if len(px) == 4 else tuple(px) + (255,)


for nom, taille, sortie in PLANCHES:
    dossier = os.path.join(SOURCE, f'Seedgrown_{taille}px')
    w, h, objet = png.lire(os.path.join(dossier, 'no_shadow', f'{nom}_{SAISON}_{taille}px.png'))
    _, _, avec = png.lire(os.path.join(dossier, 'with_shadow', f'{nom}_{SAISON}_{taille}px.png'))
    objet = [[rgba(px) for px in rang] for rang in objet]
    ombre = [[(0, 0, 0, 0) if objet[y][x][3] else rgba(avec[y][x]) for x in range(w)] for y in range(h)]
    png.ecrire(os.path.join(SORTIE, f'{sortie}-{taille}.png'), w, h, objet)
    png.ecrire(os.path.join(SORTIE, f'{sortie}-{taille}-ombre.png'), w, h, ombre)
    print(f'{sortie}-{taille}', w, '×', h)

with open(os.path.join(SORTIE, 'SOURCE.txt'), 'w') as f:
    f.write('Décor : « Seedgrown » de Kestrelworks (https://kestrelworks.itch.io), gratuit, saison automne.\n'
            'Planches de 3 lignes (stades : jeune pousse, jeune, adulte) × 10 colonnes (variantes),\n'
            'cases de 64 ou 32 px. X-64.png = l’objet seul, X-64-ombre.png = son ombre seule.\n'
            'Préparé par scripts/extraire-decor.py.\n')
