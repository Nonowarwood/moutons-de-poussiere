# Pointeur de souris : flèche dorée du « Complete UI Book Styles Pack » (gratuit)
# de Crusenho (https://crusenho.itch.io/complete-ui-book-styles-pack, crédit
# demandé) → public/ui/curseur/<nom>-<k>.png, agrandie sans flou ×2 (écrans
# ordinaires) et ×4 (Retina, via image-set).
#   python3 -I scripts/extraire-curseur.py [dossier TravelBookLite]
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

PACK = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/Complete_UI_Book_Styles_Pack_Free_v1.0/01_TravelBookLite')
SORTIE = os.path.join(ICI, '..', 'public', 'ui', 'curseur')
os.makedirs(SORTIE, exist_ok=True)
IMAGES = {
    'fleche': 'Sprites/UI_TravelBook_Cursor01c.png',  # pointe en (1, 1)
    # Clic : la flèche s'enfonce et lance des éclats (pointe en (8, 6))
    'clic-1': 'Sprites Animated/UI_TravelBook_MouseCursorClick01a_1.png',
    'clic-2': 'Sprites Animated/UI_TravelBook_MouseCursorClick01a_2.png',
    'clic-3': 'Sprites Animated/UI_TravelBook_MouseCursorClick01a_3.png',
    'clic-4': 'Sprites Animated/UI_TravelBook_MouseCursorClick01a_4.png',
}
for nom, f in IMAGES.items():
    w, h, px = png.lire(os.path.join(PACK, f))
    for k in (2, 4):
        sortie = [[tuple(px[y // k][x // k]) if len(px[y // k][x // k]) == 4 else tuple(px[y // k][x // k]) + (255,) for x in range(w * k)] for y in range(h * k)]
        png.ecrire(os.path.join(SORTIE, f'{nom}-{k}.png'), w * k, h * k, sortie)
print(len(IMAGES), 'images →', os.path.normpath(SORTIE))
