# Icônes des menus : « Lucid » v1.2 (CC0, aucun crédit exigé), version avec
# ombre, 14 × 14 px (affichées à ×2) → public/ui/lucid/<nom>.png
#   python3 -I scripts/extraire-lucid.py [dossier du pack]
import os
import shutil
import sys

PACK = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/Lucid V1.2')
SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'ui', 'lucid')
os.makedirs(SORTIE, exist_ok=True)
ICONES = {
    'jouer': 'Play', 'boutique': 'Cart', 'quetes': 'Bookmark', 'collection': 'Grid', 'stats': 'Bulleted-List',
    'reglages': 'Gear', 'credits': 'Info', 'recommencer': 'Redo', 'quitter': 'Exit', 'maison': 'Home',
    'retour': 'Left-Arrow', 'suite': 'Double-Chevron-Arrow-Right', 'rembourser': 'Backward', 'cadenas': 'Lock-Closed',
    'son': 'Speaker-1', 'affichage': 'Magnifying-Glass', 'manette': 'Game-Controller', 'disquette': 'Floppy-Drive',
    'copier': 'Upload', 'coller': 'Download', 'effacer': 'Slash', 'plus': 'Plus', 'pause': 'Pause', 'etoile': 'Star', 'coeur': 'Heart',
}
for nom, src in ICONES.items():
    shutil.copy(os.path.join(PACK, 'PNG', 'Shadow', '16', f'{src}.png'), os.path.join(SORTIE, f'{nom}.png'))
print(len(ICONES), 'icônes →', os.path.normpath(SORTIE))
