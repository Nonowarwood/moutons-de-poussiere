# Prépare le sol et le décor du pack « Forgotten Memories » (dossier
# ~/Desktop/ForgottenMemories : TileSet.png, Props.png).
#   python3 -I scripts/extraire-forgotten.py [dossier du pack]
#
# Sol → public/sprites/sol/forgotten.png (tuiles de 16 px), rangé comme
# l'attend src/rendu/sol.js (voir U.sol dans src/univers/prototype.js) :
#   - colonnes 0-19 : les gabarits de bords, un niveau par bande de 10 lignes
#     (0 herbe claire sur terre, 1 herbe moyenne, 2 herbe sombre). Chaque bande :
#     la « croix » (10 × 10 tuiles, colonnes 0-9) puis le « carré troué »
#     (colonnes 10-19). Les formes du pack sont posées sur une grille de 32 px
#     décalée de 16 px : une marge d'une tuile, 4 × 4 cases de 2 × 2 tuiles.
#   - colonnes 20-35, lignes 0-15 : la terre (texture de 256 px qui se répète).
#   - ligne 16, colonnes 20-22 : herbe pleine claire, moyenne, sombre.
#   - lignes 17-25, colonnes 20-35 : les touffes des trois herbes (3 lignes de
#     16 par herbe), fond transparent, pied en bas : d'abord les feuilles et
#     fleurs découpées dans les textures d'herbe du pack (24 au plus), puis 24
#     brins d'herbe dessinés ici dans les couleurs du pack.
#
# Décor → public/sprites/decor/fm-<sorte>.png et fm-<sorte>-ombre.png : planches
# de 3 lignes (stades 1 à 3) × 10 colonnes (variantes), cases carrées, comme
# l'ancien décor. L'ombre (couleur à part dans le pack) est séparée de l'objet ;
# les buissons, rochers et souches n'en ont pas : on leur en dessine une.
import os
import random
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

SOURCE = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Desktop/ForgottenMemories')
RACINE = os.path.join(ICI, '..', 'public', 'sprites')
VIDE = (0, 0, 0, 0)
OMBRE = (44, 33, 51, 125)  # la couleur des ombres du pack


def rgba(px):
    return tuple(px) if len(px) == 4 else tuple(px) + (255,)


def charger(nom):
    w, h, pix = png.lire(os.path.join(SOURCE, nom))
    return [[rgba(p) for p in rang] for rang in pix]


def vierge(w, h):
    return [[VIDE] * w for _ in range(h)]


def copier(src, x0, y0, w, h, dst, dx, dy):
    for y in range(h):
        for x in range(w):
            dst[dy + y][dx + x] = src[y0 + y][x0 + x]


# ---------------------------------------------------------------- sol
T = 16
tuiles = charger('TileSet.png')
planche = vierge(36 * T, 30 * T)

# Gabarits : (croix, carré troué) de chaque niveau, coin haut-gauche des blocs de 160 px.
GABARITS = [
    ((0, 320), (160, 320)),  # herbe claire, bord ombré sur la terre
    ((992, 0), (1152, 0)),  # herbe moyenne (posée sur la claire)
    ((992, 160), (1152, 160)),  # herbe sombre (posée sur la moyenne)
]
for n, (croix, trou) in enumerate(GABARITS):
    copier(tuiles, croix[0], croix[1], 160, 160, planche, 0, n * 160)
    copier(tuiles, trou[0], trou[1], 160, 160, planche, 160, n * 160)

# Terre : texture brune de 256 px (cailloux dans un coin, herbe rare).
copier(tuiles, 1312, 320, 256, 256, planche, 20 * T, 0)

# Herbe pleine et touffes : textures de 128 px des trois herbes.
TEXTURES = [(1440, 0), (1568, 0), (1696, 0)]
FONDS = [(128, 132, 73, 255), (106, 106, 70, 255), (82, 81, 61, 255)]
BRINS = [  # (pied, corps, pointe) des brins sur chaque herbe, couleurs du pack
    ((82, 81, 61, 255), (106, 106, 70, 255), (178, 159, 83, 255)),
    ((82, 81, 61, 255), (128, 132, 73, 255), (178, 159, 83, 255)),
    ((64, 62, 50, 255), (106, 106, 70, 255), (128, 132, 73, 255)),
]
for n, ((tx, ty), fond) in enumerate(zip(TEXTURES, FONDS)):
    for y in range(T):
        for x in range(T):
            planche[16 * T + y][(20 + n) * T + x] = fond
    # Les touffes : groupes de pixels qui ne sont pas le fond (la texture se
    # répète : on regarde sur un tore), réunis s'ils se touchent (diagonale comprise).
    N = 128
    tex = [[tuiles[ty + y][tx + x] for x in range(N)] for y in range(N)]
    vu = [[False] * N for _ in range(N)]
    groupes = []
    for y in range(N):
        for x in range(N):
            if vu[y][x] or tex[y][x] == fond:
                continue
            pile = [(x, y)]
            vu[y][x] = True
            pts = []
            while pile:
                cx, cy = pile.pop()
                pts.append((cx, cy))
                for dy in range(-1, 2):
                    for dx in range(-1, 2):
                        nx, ny = (cx + dx) % N, (cy + dy) % N
                        if not vu[ny][nx] and tex[ny][nx] != fond:
                            vu[ny][nx] = True
                            pile.append((cx + dx, cy + dy))
            groupes.append(pts)
    gardes = []
    for pts in groupes:
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        l, h = max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
        if l > T or h > T or len(pts) < 5:
            continue
        gardes.append((len(pts), pts, min(xs), min(ys), l, h))
    gardes.sort(key=lambda g: -g[0])
    gardes = gardes[:24]

    def case(k):  # coin haut-gauche de la k-ième touffe de ce niveau
        return (20 + k % 16) * T, (17 + 3 * n + k // 16) * T

    for k, (_, pts, x0, y0, l, h) in enumerate(gardes):
        cx, cy = case(k)
        ox = cx + (T - l) // 2
        oy = cy + T - h
        for px, py in pts:
            planche[oy + py - y0][ox + px - x0] = tex[py % N][px % N]
    # Brins d'herbe : touffes en éventail, 3 à 7 brins de 4 à 10 pixels qui
    # partent d'un même pied (plus sombre) et s'écartent vers l'extérieur ;
    # le bas des brins est ombré, la pointe parfois claire.
    pied, corps, pointe = BRINS[n]
    hasard = random.Random(7 + n)
    for b in range(24):
        cx, cy = case(len(gardes) + b)
        brins = hasard.randint(3, 7)
        large = brins / 2 + hasard.uniform(0, 1.5)
        centre = T / 2 + hasard.uniform(-1, 1)
        for x in range(int(centre - large / 2), int(centre + large / 2) + 1):
            if 0 <= x < T:
                planche[cy + T - 1][cx + x] = pied
        for k in range(brins):
            d = (k / (brins - 1) - 0.5) * 2  # -1 à gauche, 1 à droite
            x0 = centre + d * large / 2
            haut = hasard.randint(4, 10) - int(abs(d) * 3)
            penche = d * hasard.uniform(0.6, 1.4) + hasard.uniform(-0.3, 0.3)
            clair = hasard.random() < 0.55
            avant = int(round(x0))
            for e in range(1, max(3, haut)):
                t = e / max(1, haut - 1)
                px = int(round(x0 + penche * t * t * 3))
                coul = pied if t < 0.3 else pointe if clair and e >= haut - 2 else corps
                # au plus un pixel de côté par ligne : le brin reste d'un seul tenant
                px = max(avant - 1, min(avant + 1, px))
                avant = px
                if 0 <= px < T:
                    planche[cy + T - 1 - e][cx + px] = coul
    print(f'herbe {n} : {len(gardes)} feuilles et fleurs (sur {len(groupes)} groupes) + 24 brins')

os.makedirs(os.path.join(RACINE, 'sol'), exist_ok=True)
png.ecrire(os.path.join(RACINE, 'sol', 'forgotten.png'), len(planche[0]), len(planche), planche)

# ---------------------------------------------------------------- décor
props = charger('Props.png')


def decouper(boite):
    """Objet et ombre d'une boîte du pack : (objet, ombre, l, h, pied x, pied y)."""
    x0, y0, x1, y1 = boite
    l, h = x1 - x0, y1 - y0
    objet = vierge(l, h)
    ombre = vierge(l, h)
    for y in range(h):
        for x in range(l):
            p = props[y0 + y][x0 + x]
            if p[3] == 0:
                continue
            if p == OMBRE:
                ombre[y][x] = p
            else:
                objet[y][x] = p
    bas = max(y for y in range(h) for x in range(l) if objet[y][x][3])
    # Pied : sous le tronc (milieu des 3 dernières lignes) ; pour un groupe de
    # cailloux dont le plus bas est sur le côté, le milieu de la boîte.
    xs = [x for y in range(bas - 2, bas + 1) for x in range(l) if objet[y][x][3]]
    px = sum(xs) / len(xs)
    if abs(px - l / 2) > l / 4:
        px = l / 2
    pied = (px, bas)
    if not any(ombre[y][x][3] for y in range(h) for x in range(l)):
        ombre = ombre_dessinee(objet, l, h, pied)
    return objet, ombre, l, h, pied


HERBE = (178, 159, 83, 255)  # touffes d'herbe au pied des rochers : pas des pierres


def pierres(objet, l, h):
    """Les morceaux d'un objet (4 voisins, sans l'herbe) : un groupe de
    cailloux en donne un par caillou. Les miettes (< 12 px) ne comptent pas."""
    vu = [[False] * l for _ in range(h)]
    morceaux = []
    for y0 in range(h):
        for x0 in range(l):
            if vu[y0][x0] or not objet[y0][x0][3] or objet[y0][x0] == HERBE:
                continue
            pile, m = [(x0, y0)], []
            vu[y0][x0] = True
            while pile:
                x, y = pile.pop()
                m.append((x, y))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < l and 0 <= yy < h and not vu[yy][xx] and objet[yy][xx][3] and objet[yy][xx] != HERBE:
                        vu[yy][xx] = True
                        pile.append((xx, yy))
            if len(m) >= 12:
                morceaux.append(m)
    return morceaux


def ombre_dessinee(objet, l, h, pied):
    """Une ombre plate au pied, bord crénelé comme celles du pack. Un groupe
    de cailloux : une ombre sous chaque caillou, à sa taille."""
    morceaux = pierres(objet, l, h)
    if len(morceaux) > 1:
        taches = []
        for m in morceaux:
            xs = [x for x, _ in m]
            bas = max(y for _, y in m)
            rx = (max(xs) - min(xs) + 1) * 0.5 + 1
            ry = max(3, rx * 0.36)
            # (sous le caillou, dépassant de ~3 px comme l'ombre d'un caillou seul)
            taches.append(((min(xs) + max(xs) + 1) / 2, bas + 1, rx, ry))
    else:
        xs = [x for y in range(h) for x in range(l) if objet[y][x][3]]
        rx = (max(xs) - min(xs) + 1) * 0.5 + 1
        ry = max(2.5, rx * 0.32)
        taches = [(pied[0], pied[1] - ry * 0.35, rx, ry)]
    ombre = vierge(l, h + 8)
    for y in range(h + 8):
        for x in range(l):
            bruit = ((x * 73856093) ^ (y * 19349663)) % 7 / 7
            for cx, cy, rx, ry in taches:
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 < 1 - 0.25 * bruit:
                    ombre[y][x] = OMBRE
                    break
    return ombre


def planche_decor(nom, case, stades):
    """stades : 3 listes de 10 boîtes (stade 1, 2, 3 ; None = case vide)."""
    morceaux = [[decouper(b) if b else None for b in ligne] for ligne in stades]
    # Même ancre pour toute la planche : pied centré, assez haut pour l'ombre.
    dessous = 0
    for ligne in morceaux:
        for m in ligne:
            if not m:
                continue
            objet, ombre, l, h, (px, py) = m
            bas = max([py] + [y for y in range(len(ombre)) for x in range(l) if ombre[y][x][3]])
            dessous = max(dessous, bas - py)
    ancre = (case // 2, case - 1 - dessous)
    obj = vierge(10 * case, 3 * case)
    omb = vierge(10 * case, 3 * case)
    for s, ligne in enumerate(morceaux):
        for v, m in enumerate(ligne):
            if not m:
                continue
            objet, ombre, l, h, (px, py) = m
            dx = v * case + ancre[0] - round(px)
            dy = s * case + ancre[1] - py
            assert dx >= v * case and dx + l <= (v + 1) * case, (nom, s, v, 'trop large')
            assert dy >= s * case, (nom, s, v, 'trop haut')
            for y in range(len(ombre)):
                for x in range(l):
                    if y < h and objet[y][x][3]:
                        obj[dy + y][dx + x] = objet[y][x]
                    if ombre[y][x][3] and dy + y < (s + 1) * case:
                        omb[dy + y][dx + x] = ombre[y][x]
    png.ecrire(os.path.join(RACINE, 'decor', f'fm-{nom}.png'), 10 * case, 3 * case, obj)
    png.ecrire(os.path.join(RACINE, 'decor', f'fm-{nom}-ombre.png'), 10 * case, 3 * case, omb)
    print(f'fm-{nom}', f'cases de {case} px, ancre {list(ancre)}')


# Grands arbres : orange (O), bleu-vert (T), bouleau jaune (Y) ; jeunes arbres
# (o, t, y, v = vert olive), en deux tailles. L'ordre des colonnes fixe la couleur
# (même couleur d'un stade à l'autre, pour la minicarte).
GRAND = {'O': (2, 4, 76, 140), 'T': (105, 4, 199, 139), 'Y': (229, 2, 285, 127)}
JEUNE = {'y': (129, 235, 186, 306), 't': (257, 235, 314, 306), 'o': (129, 331, 186, 402), 'v': (257, 331, 314, 402)}
PETIT = {'y': (204, 259, 244, 315), 't': (332, 259, 372, 315), 'o': (204, 355, 244, 411), 'v': (332, 355, 372, 411)}
COULEURS = 'OYOTYOYOTO'
JEUNES = 'oyotvoyotv'  # le jaune et l'olive se partagent les colonnes jaunes
planche_decor('chene', 144, [
    [PETIT[c] for c in JEUNES],
    [JEUNE[c] for c in JEUNES],
    [GRAND[c] for c in COULEURS],
])
PIN = (298, 4, 346, 126)
planche_decor('pin', 144, [[PIN] * 10] * 3)
SAULE = (357, 18, 540, 249)
planche_decor('saule', 240, [[None] * 10, [None] * 10, [SAULE] * 10])

# Buissons : 5 couleurs (lignes du pack, 64 px d'écart) × 4 formes.
BUISSON_COULEUR = {'vert': 0, 'olive': 1, 'jaune': 2, 'orange': 3, 'bleu': 4}
FORMES = {'rond': (576, 66, 608, 96), 'haut': (609, 60, 639, 95), 'gros': (647, 51, 701, 96), 'petit': (704, 66, 736, 96)}


def buisson(forme, couleur):
    x0, y0, x1, y1 = FORMES[forme]
    d = 64 * BUISSON_COULEUR[couleur]
    return (x0, y0 + d, x1, y1 + d)


TEINTES = ['orange', 'jaune', 'orange', 'olive', 'jaune', 'orange', 'bleu', 'jaune', 'orange', 'vert']
planche_decor('buisson', 80, [
    [buisson('petit', c) for c in TEINTES],
    [buisson('rond' if k % 2 else 'haut', c) for k, c in enumerate(TEINTES)],
    [buisson('gros', c) for c in TEINTES],
])
planche_decor('buissonnet', 48, [
    [buisson('petit', c) for c in TEINTES],
    [buisson('rond', c) for c in TEINTES],
    [buisson('haut', c) for c in TEINTES],
])

# Rochers : beiges (pack, haut) et gris (64 px plus bas).
GRIS = [False, True, False, False, True, False, True, False, False, True]


def rocher(boite, gris):
    x0, y0, x1, y1 = boite
    return (x0, y0 + 64, x1, y1 + 64) if gris else boite


planche_decor('rocher', 64, [
    [rocher((66, 235, 96, 256), g) for g in GRIS],
    [rocher((66, 235, 96, 256), g) for g in GRIS],
    [rocher((18, 226, 59, 256), g) for g in GRIS],
])
planche_decor('caillou', 32, [
    [rocher((73, 269, 88, 283), g) for g in GRIS],
    [rocher((36, 265, 61, 287), g) for g in GRIS],
    [rocher((1, 263, 32, 284), g) for g in GRIS],
])
# Souches : petite (bouleau, pin), moyenne (chênes), la grande souche.
planche_decor('souche', 64, [
    [(169, 166, 186, 186), (231, 165, 248, 187)] * 5,
    [(35, 163, 61, 188), (98, 163, 126, 189)] * 5,
    [(261, 134, 314, 187)] * 10,
])

for dossier, texte in [
    ('sol', 'forgotten.png (sol actuel) : pack « Forgotten Memories » (TileSet.png), téléchargé par Noah le 2 déc. 2026.\n'
            'Rangé par scripts/extraire-forgotten.py (voir l’en-tête du script pour la disposition).\n'),
    ('decor', 'fm-*.png (décor actuel) : pack « Forgotten Memories » (Props.png), téléchargé par Noah le 2 déc. 2026.\n'
              'Planches de 3 lignes (stades) × 10 colonnes (variantes), cases carrées. fm-X.png = l’objet seul,\n'
              'fm-X-ombre.png = son ombre seule. Préparé par scripts/extraire-forgotten.py.\n'),
]:
    chemin = os.path.join(RACINE, dossier, 'SOURCE.txt')
    ancien = open(chemin).read() if os.path.exists(chemin) else ''
    if 'Forgotten Memories' not in ancien:
        with open(chemin, 'w') as f:
            f.write(texte + '\n' + ancien)
