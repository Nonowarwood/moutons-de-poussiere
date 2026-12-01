# Prépare le héros et les pots à partir des packs gratuits téléchargés par Noah :
#   python3 -I scripts/extraire-chevalier.py [--chevalier]  (--chevalier : sans les pots)
# - « FreeKnight_v1 » (Colour2 = acier et Colour1 = bronze, avec contour) : planches de N × 120×80, découpées
#   en images séparées (frame_000.png…) recadrées sur 48 × 40 autour du
#   chevalier, les pieds sur la dernière ligne → public/sprites/freeknight/.
# - « Breakable Pots 1.1a » : planches par couleur copiées telles quelles
#   → public/sprites/pots/ (le jeu découpe lui-même les images de 32 × 32).
import os
import shutil
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

BUREAU = os.path.expanduser('~/Desktop')
# Le pack a été rangé depuis dans « moutons de poussiere/personnage » sur le bureau.
PACK_CHEVALIER = next((d for d in (os.path.join(BUREAU, 'FreeKnight_v1'), os.path.join(BUREAU, 'moutons de poussiere', 'personnage', 'FreeKnight_v1')) if os.path.isdir(d)), None)
SEULEMENT_CHEVALIER = '--chevalier' in sys.argv  # ne refait que les deux chevaliers
SPRITES = os.path.join(ICI, '..', 'public', 'sprites')

# ---------- Chevalier ----------
# Deux couleurs, au choix du joueur (Paramètres) : Colour2 = acier (gris),
# Colour1 = bronze (armure brune) → public/sprites/freeknight-bronze/.
COULEURS = [('Colour2', 'freeknight', 'acier'), ('Colour1', 'freeknight-bronze', 'bronze')]
# Cadre commun à toutes les animations (union des silhouettes : x 41-84, y 41-79).
X0, Y0, L, H = 38, 40, 48, 40
ANIMATIONS = [('repos', 'Idle'), ('marche', 'Run'), ('glissade', 'Roll')]

for couleur, nom, quoi in COULEURS:
    PLANCHES = os.path.join(PACK_CHEVALIER, couleur, 'Outline', '120x80_PNGSheets')
    CHEVALIER = os.path.join(SPRITES, nom)
    for anim, fichier in ANIMATIONS:
        w, h, p = png.lire(os.path.join(PLANCHES, f'_{fichier}.png'))
        dossier = os.path.join(CHEVALIER, anim)
        os.makedirs(dossier, exist_ok=True)
        for k in range(w // 120):
            image = [[tuple(p[y][x]) for x in range(k * 120 + X0, k * 120 + X0 + L)] for y in range(Y0, Y0 + H)]
            png.ecrire(os.path.join(dossier, f'frame_{k:03d}.png'), L, H, image)
        print('chevalier', quoi, anim, w // 120, 'images')

    with open(os.path.join(CHEVALIER, 'SOURCE.txt'), 'w') as f:
        f.write(f'Chevalier ({quoi}) : « FreeKnight_v1 » (pack gratuit téléchargé par Noah), {couleur} avec contour.\n'
                'Planches de 120 × 80 recadrées sur 48 × 40 par scripts/extraire-chevalier.py.\n'
                'Idle → repos (10), Run → marche (10), Roll → glissade (12, jouée pendant le dash).\n'
                'Le pack contient aussi Hit, Death, Dash, Attack… (pas encore utilisés).\n')

if SEULEMENT_CHEVALIER:
    sys.exit(0)

# ---------- Pots ----------
POTS = os.path.join(BUREAU, '20.05b - Breakable Pots 1.1a')
SORTIE_POTS = os.path.join(SPRITES, 'pots')
os.makedirs(SORTIE_POTS, exist_ok=True)
for source, nom in [('red', 'rouge'), ('yellow', 'ocre'), ('white', 'blanc'), ('gray', 'gris')]:
    shutil.copyfile(os.path.join(POTS, f'breakable pots ({source}).png'), os.path.join(SORTIE_POTS, f'{nom}.png'))
    print('pots', nom)

with open(os.path.join(SORTIE_POTS, 'SOURCE.txt'), 'w') as f:
    f.write('Pots : « Breakable Pots 1.1a » de Seliel the Shaper (pack gratuit téléchargé par Noah).\n'
            'Une planche par couleur, 128 × 128 : 3 lignes de 32 px (petit pot, amphore, grand pot),\n'
            'chacune avec 4 images de 32 × 32 (pot entier, éclatement, éclats en l’air, débris au sol) ;\n'
            'la dernière ligne contient 6 éclats séparés.\n')
