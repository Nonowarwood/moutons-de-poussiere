# Icônes des objets (reliques) ajoutés le 3 déc. 2026, tirées du pack « 32x32 »
# posé sur le bureau (dessiné par Noah : pas de licence ni de crédit tiers).
#   python3 scripts/importer-icones-objets.py [dossier du pack] [--forcer]
# Même traitement que scripts/importer-icones-armes.py : version
# « icons_32x32_origine » (avec le fond rond), bordée d'1 px en recopiant le
# pixel voisin (34 × 34). Les icônes sans fond (« 2 Icons ») sont bordées de
# la même façon. Une ligne par icône est ajoutée à SOURCES.txt.
import os
import sys
from PIL import Image

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
PACK = ARGS[0] if ARGS else os.path.expanduser('~/Desktop/32x32')
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONES = os.path.join(ICI, 'public/icones/32x32')

G = {1: 'grille 1/0vPhvD_{:03d}_32x32.png', 2: 'grille 2/cc4xXd_{:03d}_32x32.png', 3: 'grille 3/kN9l6v_{:03d}_32x32.png',
     4: 'grille 4/trhG8G_{:03d}_32x32.png', 5: 'grille 5/xEmRB__{:03d}_32x32.png'}
g = lambda n, i: G[n].format(i)
A = lambda i: f'1 Icons with back/Icons_{i:02d}.png'
B = lambda i: f'2 Icons with back/Icons_{i:02d}.png'
S = lambda i: f'2 Icons/Icon_{i:02d}.png'

ICONES_OBJETS = {
    # Communes
    'tas-de-poussiere': g(3, 4), 'gland': g(1, 7), 'pot-de-miel': g(1, 17), 'plume-azur': A(11), 'ressort': g(3, 29),
    'fromage': A(12), 'lingot-or': g(3, 7),
    'epee-garde-1': g(4, 6), 'epee-garde-2': g(4, 7), 'epee-garde-3': g(4, 8), 'epee-garde-4': g(4, 9),
    'chiffre-1': g(4, 13), 'bandage-croix': g(4, 32), 'clous': g(3, 28), 'galet': B(36), 'amanite': g(1, 6),
    'boucle-ceinture': g(3, 39), 'bobine': g(3, 30), 'gourde': g(2, 13), 'brindilles': g(1, 4), 'coquillage': g(4, 45),
    'parchemin-vierge': g(3, 19), 'lettre': A(28), 'bouton': g(3, 40), 'toile': B(31),
    'carte-trefle': g(4, 28), 'carte-carreau': g(4, 27), 'carte-pique': g(4, 26),
    # Rares
    'collier-crocs': g(1, 26), 'seringue': g(4, 33), 'cle-argent': g(1, 33), 'trousseau': g(1, 25), 'anneau-rubis': g(2, 14),
    'eclat-givre': g(2, 15), 'rouage': g(4, 34), 'amulette-amethyste': g(2, 16), 'saphirs': g(3, 33), 'cristal-braise': g(3, 23),
    'loupe': g(3, 32), 'trophee': g(4, 44), 'lanterne': g(5, 9), 'longue-vue': g(5, 20), 'corne': g(5, 24), 'gong': A(32),
    'gelee': g(3, 22), 'chiffre-2': g(4, 14), 'carte-tarot': g(5, 8), 'croix-medicale': g(4, 55),
    # Épiques
    'masques': g(4, 50), 'grimoire': g(5, 33), 'pointe-fleche': g(2, 35), 'prisme': S(2), 'comete': S(4), 'rose': B(22),
    'echine': g(5, 34), 'diamant': g(5, 39), 'obsidienne': B(37), 'chiffre-10': g(4, 16), 'chiffre-5': g(4, 15),
    'coeur-rubis': B(7), 'fanion': g(4, 56), 'globe': B(16), 'lanterne-ames': A(3),
    # Légendaires
    'cle-doree': B(9), 'bracelet-temps': B(39), 'supernova': S(6), 'vortex': S(1), 'boite-pandore': g(5, 21),
    'jouvence': S(8), 'rayon-celeste': S(3),
    # Maudits
    'amulette-maudite': g(5, 5), 'crane-pacte': g(4, 23), 'masque-brise': g(4, 49), 'bandelettes': B(29), 'estomac': g(4, 59),
    # Arme : le fouet
    'fouet': B(25),
    # Vitalité : le gros cœur (son ancienne icône, coeur.png, passe à la Carte de cœur)
    'coeur-gros': S(5),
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


lignes = []
for nom, src in ICONES_OBJETS.items():
    dest = os.path.join(ICONES, nom + '.png')
    assert not os.path.exists(dest) or '--forcer' in sys.argv, f'{dest} existe déjà'
    border(Image.open(os.path.join(PACK, 'icons_32x32_origine', src)).convert('RGBA')).save(dest)
    lignes.append(f'{nom}.png  <-  {src}')

sources = os.path.join(ICONES, 'SOURCES.txt')
deja = open(sources, encoding='utf-8').read()
nouvelles = [l for l in lignes if l.split('  <-  ')[0] + '  <-' not in deja]
if nouvelles:
    with open(sources, 'a', encoding='utf-8') as f:
        if not deja.endswith('\n'):
            f.write('\n')
        f.write('\n'.join(nouvelles) + '\n')
print(len(lignes), 'icônes ;', len(nouvelles), 'lignes ajoutées à SOURCES.txt')
