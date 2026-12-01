# Cadres de pierre recolorés à la couleur de chaque famille d'armes (HUD) :
# public/ui/pierre/cadre-<famille>.png, depuis cadre.png (scripts/extraire-stone.py).
# Les 5 tons de la pierre sont remplacés par une rampe tirée de la couleur de la famille.
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import png_outil as png  # noqa: E402

DOSSIER = os.path.join(os.path.dirname(__file__), '..', 'public', 'ui', 'pierre')
FAMILLES = {'acier': 'c9d3e0', 'foudre': '7fdcec', 'eau': '5aa7f5', 'braise': 'f2814a'}
# Tons de la pierre, du plus clair au plus sombre, et ce qu'ils deviennent :
# facteur appliqué à la couleur (>1 : vers le blanc, <1 : vers le noir)
TONS = [('819793', 1.35), ('6b8685', 1.0), ('577777', 0.78), ('4a6466', 0.6), ('394d50', 0.42)]


def ton(h, k):
    c = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    if k >= 1:
        c = [v + (255 - v) * (k - 1) for v in c]
    else:
        c = [v * k for v in c]
    return tuple(int(max(0, min(255, v))) for v in c) + (255,)


w, h, cadre = png.lire(os.path.join(DOSSIER, 'cadre.png'))
for nom, couleur in FAMILLES.items():
    table = {t: ton(couleur, k) for t, k in TONS}
    pix = [[table.get('%02x%02x%02x' % tuple(px[:3])) if px[3] and '%02x%02x%02x' % tuple(px[:3]) in table else tuple(px) for px in rang] for rang in cadre]
    png.ecrire(os.path.join(DOSSIER, f'cadre-{nom}.png'), w, h, pix)
    print('cadre-' + nom)
