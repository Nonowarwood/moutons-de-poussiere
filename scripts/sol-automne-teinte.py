# L'ancien sol (TopDownFantasy-Forest, sprites/sol/foret.png) repeint en automne
# → public/sprites/sol/foret-automne.png. Même planche, mêmes tuiles : seules les
# couleurs changent, une par une. Herbe : vert vif → ocre proche de l'herbe du
# pack Mana Seed (mais un aplat calme, comme avant). Terre : orange → brun gris,
# sinon elle se fondrait dans l'herbe ocre. Eau des étangs : turquoise plus calme.
#   python3 -I scripts/sol-automne-teinte.py
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

SOURCE = os.path.join(ICI, '..', 'public', 'sprites', 'sol', 'foret.png')
SORTIE = os.path.join(ICI, '..', 'public', 'sprites', 'sol', 'foret-automne.png')

COULEURS = {
    # herbe
    (163, 179, 21): (168, 128, 56),   # herbe pleine
    (112, 128, 26): (138, 98, 44),    # herbe sombre (taches)
    (75, 67, 23): (92, 62, 30),       # liseré sombre des bords d'herbe
    (74, 134, 54): (144, 96, 38),     # touffes : brins
    (35, 93, 49): (114, 70, 32),      # touffes : ombre
    (7, 51, 59): (78, 46, 30),        # touffes : creux
    # terre
    (164, 97, 43): (122, 91, 70),
    (162, 98, 47): (120, 90, 70),
    (175, 144, 116): (168, 146, 120), # cailloux clairs
    (122, 63, 32): (92, 68, 52),      # fissures
}

# L'eau des étangs (lignes 10-14) : vert d'eau vif → turquoise plus calme ;
# nénuphars moins fluo.
EAU = {
    (19, 141, 89): (44, 116, 104),    # eau
    (18, 117, 97): (34, 94, 92),      # eau sombre (bords, ombres)
    (20, 173, 130): (74, 150, 132),   # reflets
    (94, 246, 203): (156, 222, 200),  # éclats
    (54, 191, 54): (96, 158, 66),     # feuilles de nénuphar
}
# Tuiles d'eau seule (colonnes 6-7, lignes 10-14) : leurs nénuphars partagent des
# verts avec les touffes d'herbe, qu'on ne veut pas y repeindre en brun.
def eau_seule(x, y):
    return 96 <= x < 128 and 160 <= y < 240


w, h, pix = png.lire(SOURCE)
vus = {}
for y, rang in enumerate(pix):
    for x, p in enumerate(rang):
        c = tuple(p[:3])
        if not p[3]:
            continue
        if c in EAU:
            rang[x] = EAU[c] + (p[3],)
        elif c in COULEURS and not eau_seule(x, y):
            rang[x] = COULEURS[c] + (p[3],)
        else:
            continue
        vus[c] = vus.get(c, 0) + 1
png.ecrire(SORTIE, w, h, [[tuple(p) for p in r] for r in pix])
print('écrit', os.path.normpath(SORTIE), '·', sum(vus.values()), 'pixels repeints')
