# Pièces des menus : « Dark Ages UI » de Hypnobius (https://hypnobius.itch.io/dark-ages-ui,
# gratuit, sans IA, crédit facultatif ; modification permise) → public/ui/da/<teinte>/.
#   python3 -I scripts/extraire-darkages.py [dossier du pack]
#   python3 -I scripts/extraire-darkages.py --cadre-bouton  (refait seulement cadre-bouton.png)
# Une planche de 384 × 352 (tuiles de 32 px). On découpe les pièces utiles et on
# en fait plusieurs teintes : Noah trouvait l'originale trop sombre pour le jeu.
# Seuls les fonds sombres changent ; l'or, le bleu et les contours restent.
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

PACK = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/DarkAgesUi_v1.0')
SORTIE = os.path.join(ICI, '..', 'public', 'ui', 'da')

# Pièces : nom → (x0, y0, x1, y1) inclus
PIECES = {
    'cadre': (0, 0, 95, 95),  # grand cadre doré à entrelacs (9 tranches, 24 px)
    'parchemin': (96, 0, 191, 95),
    'panneau': (210, 18, 269, 77),  # cadre à entrelacs sombre (60 × 60)
    'panneau-clair': (306, 18, 365, 77),
    'bouton': (0, 104, 63, 122),  # bouton sombre (19 px de haut)
    'bouton-gris': (64, 104, 127, 122),
    'bouton-choisi': (128, 104, 191, 122),  # bleu bordé d'or
    'cimier': (145, 96, 175, 103),  # l'ornement d'or au-dessus du bouton choisi
    'case': (194, 101, 221, 127),
    'case-grise': (226, 101, 253, 127),
    'case-choisie': (256, 96, 287, 127),
    'jauge': (197, 137, 282, 149),  # cadre de jauge à cimier
    'jauge-bleue': (296, 144, 377, 147),
    'jauge-rouge': (199, 176, 280, 179),
    'jauge-verte': (295, 176, 376, 179),
    'reglette': (102, 141, 185, 147),  # barre aux pointes d'or
    'reglette-grise': (102, 172, 185, 178),
    'reglette-nuit': (102, 205, 185, 211),
    'entrelacs': (213, 268, 267, 275),  # séparateurs
    'entrelacs-sombre': (213, 300, 267, 307),
    'filet-g': (297, 270, 333, 275),
    'filet-d': (339, 270, 375, 275),
    'filet-sombre-g': (296, 302, 332, 307),
    'filet-sombre-d': (338, 302, 374, 307),
    'losange': (10, 266, 22, 277),
    'losange-gris': (10, 298, 22, 309),
    'alerte': (105, 232, 118, 248),
    'croix': (76, 236, 82, 243),
    'petit-parchemin': (0, 320, 63, 351),
}

# Teintes des fonds sombres (couleur d'origine → nouvelle couleur)
TEINTES = {
    'original': {},
    'pierre': {  # violet-gris des menus actuels
        (0x16, 0x1d, 0x1d): (0x2a, 0x22, 0x33), (0x2e, 0x32, 0x2a): (0x3b, 0x2f, 0x46),
        (0x15, 0x20, 0x2f): (0x2c, 0x24, 0x3c), (0x00, 0x00, 0x00): (0x14, 0x0e, 0x18),
        (0x41, 0x53, 0x6c): (0x52, 0x5c, 0x7a), (0x00, 0x03, 0x2d): (0x1c, 0x14, 0x2a),
    },
    'brume': {  # plus clair, plus doux
        (0x16, 0x1d, 0x1d): (0x3c, 0x35, 0x48), (0x2e, 0x32, 0x2a): (0x55, 0x4b, 0x63),
        (0x15, 0x20, 0x2f): (0x3e, 0x38, 0x55), (0x00, 0x00, 0x00): (0x22, 0x1b, 0x2a),
        (0x41, 0x53, 0x6c): (0x5e, 0x6c, 0x8c), (0x00, 0x03, 0x2d): (0x2a, 0x22, 0x3c),
    },
}


# Le cadre du bouton pour une boîte haute (la boîte de dialogue du marchand) :
# ses coins (6 rangées du haut, 6 du bas) et, entre eux, une rangée de rail à
# étirer. Le nœud du milieu des côtés se pose à part, centré (ui.css).
def cadre_bouton(dossier):
    _, _, b = png.lire(os.path.join(dossier, 'bouton.png'))
    rangs = [list(map(tuple, r)) for r in b[0:6] + [b[3]] + b[13:19]]
    png.ecrire(os.path.join(dossier, 'cadre-bouton.png'), len(rangs[0]), len(rangs), rangs)


if __name__ == '__main__' and len(sys.argv) > 1 and sys.argv[1] == '--cadre-bouton':
    for t in TEINTES:
        cadre_bouton(os.path.join(SORTIE, t))
    sys.exit()

W, H, PIX = png.lire(os.path.join(PACK, '32x32-Tilesheet.png'))
for teinte, carte in TEINTES.items():
    dossier = os.path.join(SORTIE, teinte)
    os.makedirs(dossier, exist_ok=True)
    for nom, (x0, y0, x1, y1) in PIECES.items():
        sortie = []
        for y in range(y0, y1 + 1):
            rang = []
            for x in range(x0, x1 + 1):
                p = PIX[y][x]
                p = tuple(p) if len(p) == 4 else tuple(p) + (255,)
                if p[3] and p[:3] in carte:
                    p = carte[p[:3]] + (p[3],)
                rang.append(p if p[3] else (0, 0, 0, 0))
            sortie.append(rang)
        png.ecrire(os.path.join(dossier, f'{nom}.png'), x1 - x0 + 1, y1 - y0 + 1, sortie)
    cadre_bouton(dossier)
print(len(PIECES), 'pièces ×', len(TEINTES), 'teintes →', os.path.normpath(SORTIE))
