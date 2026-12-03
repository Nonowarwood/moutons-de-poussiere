# Découpe d'objets de décor en planches d'une ligne, au format de U.decor
# (scripts/extraire-camp.py, scripts/extraire-temple.py) : X.png = l'objet
# seul, X-ombre.png = son ombre seule (couleur des ombres de la forêt), une
# colonne par variante, cases carrées, une même ancre (le pied) pour la planche.
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

OMBRE_PACK = (1, 1, 1, 71)
OMBRE = (44, 33, 51, 125)  # celle de la forêt (extraire-forgotten.py)


def charger(chemin):
    w, h, pix = png.lire(chemin)
    return [[tuple(p) if len(p) == 4 else tuple(p) + (255,) for p in ligne] for ligne in pix]


def vierge(l, h):
    return [[(0, 0, 0, 0)] * l for _ in range(h)]


def decouper(src, boite, a_plat=False, sans_ombre=False):
    """(objet, ombre, l, h, pied) d'une boîte (x0, y0, x1, y1 exclus)."""
    x0, y0, x1, y1 = boite
    l, h = x1 - x0, y1 - y0
    objet, ombre = vierge(l, h), vierge(l, h)
    for y in range(h):
        for x in range(l):
            p = src[y0 + y][x0 + x]
            if not p[3]:
                continue
            if p == OMBRE_PACK:
                ombre[y][x] = OMBRE
            else:
                objet[y][x] = p
    ys = [y for y in range(h) for x in range(l) if objet[y][x][3]]
    xs = [x for y in range(h) for x in range(l) if objet[y][x][3]]
    # Pied : au milieu, en bas de l'objet. À plat (un tapis) : en HAUT, pour
    # que tout ce qui se tient dessus soit dessiné après lui.
    pied = ((min(xs) + max(xs) + 1) / 2, min(ys) if a_plat else max(ys))
    if not a_plat and not sans_ombre and not any(ombre[y][x][3] for y in range(h) for x in range(l)):
        ombre = ombre_dessinee(objet, l, h, pied, xs)
    return objet, ombre, l, h, pied


def ombre_dessinee(objet, l, h, pied, xs):
    """Une ombre plate au pied, bord crénelé (comme celles de la forêt)."""
    rx = (max(xs) - min(xs) + 1) * 0.5 + 1
    ry = max(2.5, rx * 0.3)
    cx, cy = pied[0], pied[1] - ry * 0.35
    ombre = vierge(l, h + 6)
    for y in range(h + 6):
        for x in range(l):
            bruit = ((x * 73856093) ^ (y * 19349663)) % 7 / 7
            if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 < 1 - 0.25 * bruit:
                ombre[y][x] = OMBRE
    return ombre


def planche(sortie, nom, src, case, boites, a_plat=False, sans_ombre=False):
    morceaux = [decouper(src, b, a_plat, sans_ombre) for b in boites]
    # Une ancre pour toute la planche : pied centré, assez haut pour les ombres.
    dessous = max(max([py] + [y for y in range(len(om)) for x in range(l) if om[y][x][3]]) - py for _, om, l, h, (px, py) in morceaux)
    dessus = max(py for _, _, _, _, (px, py) in morceaux)
    ancre = (case // 2, min(case - 1 - dessous, max(dessus, case // 2)) if not a_plat else 2)
    obj, omb = vierge(10 * case, case), vierge(10 * case, case)
    for v, (objet, ombre, l, h, (px, py)) in enumerate(morceaux):
        dx = v * case + ancre[0] - round(px)
        dy = ancre[1] - py
        assert dx >= v * case and dx + l <= (v + 1) * case, (nom, v, 'trop large')
        assert dy >= 0 and dy + h <= case, (nom, v, 'trop haut', dy, h)
        for y in range(len(ombre)):
            for x in range(l):
                if y < h and objet[y][x][3]:
                    obj[dy + y][dx + x] = objet[y][x]
                if ombre[y][x][3] and dy + y < case:
                    omb[dy + y][dx + x] = ombre[y][x]
    png.ecrire(os.path.join(sortie, f'{nom}.png'), 10 * case, case, obj)
    png.ecrire(os.path.join(sortie, f'{nom}-ombre.png'), 10 * case, case, omb)
    print(f'{nom}: case {case}, ancre {list(ancre)}, {len(boites)} variantes')
