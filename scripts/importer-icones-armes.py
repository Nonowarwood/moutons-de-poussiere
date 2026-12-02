# Icônes et sprites des armes ajoutées le 2 déc. 2026 (hache, éclats, grenade,
# baguette et leurs évolutions), tirés du pack « 32x32 » posé sur le bureau
# (dessiné par Noah : pas de licence ni de crédit tiers).
#   python3 scripts/importer-icones-armes.py [dossier du pack] [--forcer]
# - Icônes (menus, HUD) : version « icons_32x32_origine » (avec le fond rond),
#   bordées d'1 px en recopiant le pixel voisin (34 × 34), comme les autres
#   icônes de public/icones/32x32 (voir SOURCES.txt).
# - Sprites de projectile : version détourée (« icons_32x32 »), avec 1 px de
#   marge transparente, dans public/sprites/projectiles.
import os
import sys
from PIL import Image

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
PACK = ARGS[0] if ARGS else os.path.expanduser('~/Desktop/32x32')
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONES = os.path.join(ICI, 'public/icones/32x32')
SPRITES = os.path.join(ICI, 'public/sprites/projectiles')

ICONES_ARMES = {
    'hache': '1 Icons with back/Icons_09.png',
    'haches-croisees': 'grille 4/trhG8G_058_32x32.png',
    'eclat-cristal': 'grille 2/cc4xXd_012_32x32.png',
    'bombe-rouge': 'grille 2/cc4xXd_039_32x32.png',
    'caisse-explosifs': '1 Icons with back/Icons_33.png',
    'baguette': 'grille 4/trhG8G_041_32x32.png',
    'sceptre': 'grille 4/trhG8G_043_32x32.png',
}

SPRITES_ARMES = {
    'hache': '2 Icons/Icons_09.png',
    'eclat': 'grille 2/cc4xXd_012_32x32.png',
    'bombe': 'grille 2/cc4xXd_039_32x32.png',
}


def border(im):
    w, h = im.size
    out = Image.new('RGBA', (w + 2, h + 2))
    out.paste(im, (1, 1))
    for x in range(w + 2):
        sx = min(max(x - 1, 0), w - 1)
        out.putpixel((x, 0), im.getpixel((sx, 0)))
        out.putpixel((x, h + 1), im.getpixel((sx, h - 1)))
    for y in range(h + 2):
        sy = min(max(y - 1, 0), h - 1)
        out.putpixel((0, y), im.getpixel((0, sy)))
        out.putpixel((w + 1, y), im.getpixel((w - 1, sy)))
    return out


os.makedirs(SPRITES, exist_ok=True)
lignes = []
for nom, src in ICONES_ARMES.items():
    dest = os.path.join(ICONES, nom + '.png')
    assert not os.path.exists(dest) or '--forcer' in sys.argv, f'{dest} existe déjà'
    border(Image.open(os.path.join(PACK, 'icons_32x32_origine', src)).convert('RGBA')).save(dest)
    lignes.append(f'{nom}.png  <-  {src}')
for nom, src in SPRITES_ARMES.items():
    im = Image.open(os.path.join(PACK, 'icons_32x32', src)).convert('RGBA')
    # 1 px de marge transparente : le rendu y pose le contour sombre (haches)
    marge = Image.new('RGBA', (im.width + 2, im.height + 2))
    marge.paste(im, (1, 1))
    marge.save(os.path.join(SPRITES, nom + '.png'))

sources = os.path.join(ICONES, 'SOURCES.txt')
texte = open(sources).read()
nouvelles = [l for l in lignes if l not in texte]
if nouvelles:
    open(sources, 'a').write('\n'.join(nouvelles) + '\n')
open(os.path.join(SPRITES, 'SOURCE.txt'), 'w').write(
    'Sprites de projectiles : icônes détourées du pack « 32x32 » dessiné par Noah (dossier icons_32x32),\n'
    'importées par scripts/importer-icones-armes.py.\n'
    + ''.join(f'{n}.png  <-  {s}\n' for n, s in SPRITES_ARMES.items())
)
print('icônes :', ', '.join(ICONES_ARMES), '\nsprites :', ', '.join(SPRITES_ARMES))
