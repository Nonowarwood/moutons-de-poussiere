# Découpe les pièces d'interface dans les packs téléchargés par Noah (dossier
# « UI » du bureau) et les range dans public/ui/, recolorées aux teintes du
# donjon quand il le faut.
#   python3 -I scripts/extraire-ui.py ~/Desktop/UI
# Packs : « Pixel UI pack 3 », « Tiny Wonder UI Free », « Retro Pixel Ribbons,
# Banners and Frames 2 » (libres de droits).
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

SOURCE = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/UI')
SORTIE = os.path.join(ICI, '..', 'public', 'ui')
os.makedirs(SORTIE, exist_ok=True)
P3 = os.path.join(SOURCE, 'Pixel UI pack 3')
TW = os.path.join(SOURCE, 'Tiny Wonder UI Free')
RB = os.path.join(SOURCE, 'Retro Pixel Ribbons, Banners and Frames 2')

_cache = {}


def planche(chemin):
    if chemin not in _cache:
        _cache[chemin] = png.lire(chemin)
    return _cache[chemin]


def couper(chemin, x, y, w, h):
    _, _, p = planche(chemin)
    return [list(rang[x:x + w]) for rang in p[y:y + h]]


def ecrire(nom, pix):
    png.ecrire(os.path.join(SORTIE, nom + '.png'), len(pix[0]), len(pix), [[tuple(px) for px in r] for r in pix])


def hexa(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def noir(c):
    return c[0] < 24 and c[1] < 24 and c[2] < 24


def recolorer(pix, rampe, garder=None):
    """Remplace chaque couleur (sauf le noir du contour et `garder`) par la
    teinte de la rampe (du plus sombre au plus clair) de même rang de luminosité."""
    garder = garder or set()
    couleurs = sorted({tuple(px[:3]) for r in pix for px in r if px[3] and not noir(px) and tuple(px[:3]) not in garder}, key=lum)
    if not couleurs:
        return pix
    cibles = [hexa(h) for h in rampe]
    if len(cibles) == 1:
        return [[(cibles[0] + (px[3],)) if px[3] and not noir(px) and tuple(px[:3]) not in garder else tuple(px) for px in r] for r in pix]
    table = {}
    for i, c in enumerate(couleurs):
        t = i / max(1, len(couleurs) - 1)
        table[c] = cibles[round(t * (len(cibles) - 1))]
    return [[(table[tuple(px[:3])] + (px[3],)) if px[3] and tuple(px[:3]) in table else tuple(px) for px in r] for r in pix]


def recolorer_continu(pix, rampe):
    """Comme recolorer, mais pour les dégradés (rubans) : la luminosité de
    chaque couleur est placée sur la rampe, interpolée."""
    vis = [tuple(px[:3]) for r in pix for px in r if px[3] and not noir(px)]
    lo, hi = min(map(lum, vis)), max(map(lum, vis))
    cibles = [hexa(h) for h in rampe]

    def teinte(c):
        t = (lum(c) - lo) / max(1, hi - lo) * (len(cibles) - 1)
        i = min(len(cibles) - 2, int(t))
        f = t - i
        return tuple(round(cibles[i][k] + (cibles[i + 1][k] - cibles[i][k]) * f) for k in range(3))

    return [[(teinte(px[:3]) + (px[3],)) if px[3] and not noir(px) else tuple(px) for px in r] for r in pix]


def vider_interieur(pix):
    """Rend transparent l'intérieur d'un cadre : tout ce qui est relié au
    centre sans traverser le contour noir."""
    h, w = len(pix), len(pix[0])
    pile = [(w // 2, h // 2)]
    vu = set()
    while pile:
        x, y = pile.pop()
        if (x, y) in vu or not (0 <= x < w and 0 <= y < h):
            continue
        px = pix[y][x]
        if px[3] and noir(px):
            continue
        vu.add((x, y))
        pix[y][x] = (0, 0, 0, 0)
        pile += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return pix


# Teintes du donjon (du plus sombre au plus clair)
RAMPES = {
    'or': ['#6a4510', '#b07f2a', '#f4d58d'],
    'sang': ['#4a0c18', '#a3203a', '#e0566c'],
    'commune': ['#3a3242', '#6f6378', '#b3a7bd'],
    'rare': ['#18306a', '#3a6ad0', '#9cc0ff'],
    'epique': ['#3a1866', '#8048c8', '#d0a8ff'],
    'legendaire': ['#6a3a08', '#d08018', '#ffd780'],
}
# Intérieur des boutons : pierre violacée au lieu du gris neutre
PIERRE = {(0x85, 0x85, 0x85): '#5a4a66', (0x5d, 0x5d, 0x5d): '#3b2f46', (0x3d, 0x3d, 0x3d): '#2e2437'}


def pierre(pix):
    return [[(hexa(PIERRE[tuple(px[:3])]) + (px[3],)) if px[3] and tuple(px[:3]) in PIERRE else tuple(px) for px in r] for r in pix]


p00 = os.path.join(P3, '00.png')
# Boutons (48 × 22) : cadre arrondi, intérieur en pierre
cuivre = couper(p00, 128, 85, 48, 22)
acier = couper(p00, 0, 85, 48, 22)
ecrire('bouton-cuivre', pierre(cuivre))
ecrire('bouton-acier', pierre(acier))
interieur = set(PIERRE)
ecrire('bouton-sang', pierre(recolorer(cuivre, RAMPES['sang'], interieur)))
ecrire('bouton-or', pierre(recolorer(cuivre, RAMPES['or'], interieur)))
# Cadres (même forme, intérieur vide) aux couleurs des raretés, et en or
for nom, rampe in RAMPES.items():
    ecrire('cadre-' + nom, vider_interieur(recolorer(couper(p00, 128, 85, 48, 22), rampe, interieur)))
ecrire('cadre-acier', vider_interieur(couper(p00, 0, 85, 48, 22)))
ecrire('cadre-cuivre', vider_interieur(couper(p00, 128, 85, 48, 22)))
# Petites barres arrondies (48 × 12 et 16 × 12 environ) : petits boutons
ecrire('pilule-cuivre', couper(p00, 144, 18, 48, 12))
ecrire('pilule-acier', couper(p00, 16, 18, 48, 12))
ecrire('pilule-sombre', couper(p00, 80, 18, 48, 12))
# Flèche de sélection, losange d'ornement
ecrire('fleche', couper(p00, 176, 0, 16, 15))
ecrire('losange', couper(p00, 289, 4, 14, 26))
ecrire('losange-acier', couper(p00, 241, 4, 14, 26))
# Interrupteurs (oui / non)
ecrire('inter-oui', couper(p00, 209, 134, 14, 20))
ecrire('inter-non', couper(p00, 289, 134, 14, 20))
# Étoiles et cœurs
ecrire('etoile-vide', couper(p00, 1, 114, 14, 12))
ecrire('etoile', couper(p00, 65, 114, 14, 12))
ecrire('grande-etoile-vide', couper(p00, 7, 135, 18, 17))
ecrire('grande-etoile', couper(p00, 135, 135, 18, 17))
ecrire('coeur-vide', couper(p00, 82, 114, 12, 12))
ecrire('coeur', couper(p00, 114, 114, 12, 12))

p01 = os.path.join(P3, '01.png')
# Blasons ailés (80 × 40), ailes seules (80 × 18)
ecrire('blason-rouge', couper(p01, 80, 100, 80, 40))
ecrire('blason-bleu', couper(p01, 176, 100, 80, 40))
ecrire('ailes', couper(p01, 0, 8, 80, 18))

p04 = os.path.join(P3, '04.png')
# Onglets (plaques hexagonales 42 × 11)
ecrire('onglet', couper(p04, 3, 83, 42, 11))
ecrire('onglet-actif', couper(p04, 3, 99, 42, 11))

# Barres du HUD : cadres en biseau (48 × 11) et barres fines assorties
# (42 × 5), qui se placent à 3 pixels du bord du cadre.
ecrire('hud-cadre-cuivre', couper(p04, 0, 35, 48, 11))
ecrire('hud-cadre-acier', couper(p04, 0, 3, 48, 11))
ecrire('hud-barre-bleue', couper(p04, 51, 38, 42, 5))
ecrire('hud-barre-rouge', couper(p04, 51, 6, 42, 5))

p06 = os.path.join(P3, '06.png')
# Jauges segmentées (27 × 8) : vide et pleines
ecrire('jauge-vide', couper(p06, 226, 116, 27, 8))
ecrire('jauge-cuivre', couper(p06, 66, 116, 27, 8))
ecrire('jauge-verte', couper(p06, 66, 148, 27, 8))
ecrire('jauge-orange', couper(p06, 66, 180, 27, 8))
ecrire('jauge-argent', couper(p06, 66, 212, 27, 8))

p02 = os.path.join(P3, '02.png')
# Cadres lumineux animés (24 × 24, 4 images) : vert, orange, cyan, violet
for nom, xs, y in [('vert', [4, 36, 68, 100], 20), ('orange', [132, 164, 196, 228], 20), ('cyan', [4, 36, 68, 100], 100), ('violet', [132, 164, 196, 228], 100)]:
    for k, x in enumerate(xs):
        ecrire(f'lueur-{nom}-{k}', [[(0, 0, 0, 0) if px[3] and noir(px) else tuple(px) for px in r] for r in couper(p02, x, y, 24, 24)])

# Icônes (14 × 14) d'une seule couleur, passées en parchemin
ti = os.path.join(TW, 'icons free.png')
PARCHEMIN = ['#f1e6cf']
for nom, (x, y, w, h) in {'croix': (1, 1, 14, 14), 'coche': (17, 2, 14, 13), 'plus': (1, 17, 14, 14), 'moins': (17, 21, 14, 6), 'reglages': (33, 17, 14, 14), 'interdit': (1, 33, 14, 14)}.items():
    ecrire('ico-' + nom, recolorer(couper(ti, x, y, w, h), PARCHEMIN))
# Le point d'interrogation et le bouton marche/arrêt sont en deux morceaux
ecrire('ico-aide', recolorer(couper(ti, 34, 0, 14, 16), PARCHEMIN))
ecrire('ico-quitter', recolorer(couper(ti, 17, 32, 14, 15), PARCHEMIN))

# Rubans (titres) : le ruban droit à queues repliées, recoloré
rouge = couper(os.path.join(RB, '10.png'), 0, 85, 80, 27)
jaune = couper(os.path.join(RB, '01.png'), 0, 85, 80, 27)
ecrire('ruban-sang', recolorer_continu(rouge, ['#3a0812', '#7a1428', '#b52a44', '#d8485e']))
ecrire('ruban-or', recolorer_continu(jaune, ['#4a2e08', '#9a6418', '#dca238', '#ffe08a']))
ecrire('ruban-pierre', recolorer_continu(rouge, ['#1a141f', '#2e2437', '#4a3d55', '#6f6378']))
# Accents en or (au lieu du cuivre) : flèche, losange, jauge, cadre de l'XP, interrupteur
OR4 = ['#5a3a0c', '#a8741c', '#e0b048', '#fbe4a2']
ecrire('fleche-or', recolorer(couper(p00, 176, 0, 16, 15), OR4))
ecrire('losange-or', recolorer(couper(p00, 289, 4, 14, 26), OR4))
ecrire('jauge-or', recolorer(couper(p06, 66, 116, 27, 8), OR4))
ecrire('hud-cadre-or', recolorer(couper(p04, 0, 35, 48, 11), OR4))
ecrire('inter-oui-or', recolorer(couper(p00, 209, 134, 14, 20), OR4))


def arche():
    """Ruban en arche (queues repliées) : sa forme exacte vient du gabarit blanc
    Ram.png (la pièce qui contient le point (120, 120)). Renvoie la boîte et le masque."""
    _, _, p = planche(os.path.join(RB, 'Ram.png'))
    pile, vu = [(120, 120)], set()
    while pile:
        x, y = pile.pop()
        # Les pièces de la planche se touchent en diagonale : on reste dans la zone de l'arche
        if (x, y) in vu or not (80 <= x <= 159 and 112 <= y <= 143) or not p[y][x][3]:
            continue
        vu.add((x, y))
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                pile.append((x + dx, y + dy))
    xs = [x for x, _ in vu]
    ys = [y for _, y in vu]
    return min(xs), min(ys), max(xs) - min(xs) + 1, max(ys) - min(ys) + 1, vu


ax, ay, aw, ah, masque = arche()
# Colonne du milieu du haut plat de l'arche : c'est elle qu'on répète pour allonger
_, _, ram = planche(os.path.join(RB, 'Ram.png'))
haut = {x: min(y for (xx, y) in masque if xx == x) for x in range(ax, ax + aw)}
plat = [x for x in haut if haut[x] == min(haut.values())]
milieu = (min(plat) + max(plat)) // 2 - ax
for nom, feuille, rampe in [('sang', '10.png', ['#3a0812', '#7a1428', '#b52a44', '#d8485e']),
                            ('or', '01.png', ['#4a2e08', '#9a6418', '#dca238', '#ffe08a']),
                            ('pierre', '10.png', ['#1a141f', '#2e2437', '#4a3d55', '#6f6378'])]:
    _, _, q = planche(os.path.join(RB, feuille))
    pix = [[tuple(q[ay + j][ax + i]) if (ax + i, ay + j) in masque else (0, 0, 0, 0) for i in range(aw)] for j in range(ah)]
    pix = recolorer_continu(pix, rampe)
    ecrire(f'arche-{nom}-g', [r[:milieu] for r in pix])
    ecrire(f'arche-{nom}-m', [r[milieu:milieu + 1] for r in pix])
    ecrire(f'arche-{nom}-d', [r[milieu + 1:] for r in pix])
print('arche :', aw, '×', ah, 'px, colonne répétée :', milieu, '· haut plat de', len(plat), 'px')
print('pièces écrites dans', os.path.normpath(SORTIE))
