# Icônes dessinées pour le jeu, au format du pack « 496 pixel art icons »
# (34 × 34, contour noir, lumière en haut à gauche), quand le pack n'a rien
# de lisible : l'aimant (bonus et boutique) et le trèfle doré (objet légendaire).
#   python3 -I scripts/icones-dessinees.py
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

SORTIE = os.path.join(ICI, '..', 'public', 'icones')
T = 34


def hexa(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


def aimant():
    """Aimant en fer à cheval, pôles vers le bas, rouge et argent."""
    cx, cy = 16.5, 14.5  # centre de l'arc
    R, r = 13.0, 6.0  # rayons extérieur et intérieur
    bas = 30  # bas des branches
    pointes = 24  # début des pôles argentés
    forme = [[None] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            px, py = x + 0.5, y + 0.5
            if py <= cy:
                d = math.hypot(px - cx, py - cy)
                dedans = r <= d <= R
            else:
                dedans = (cx - R <= px <= cx - r or cx + r <= px <= cx + R) and py <= bas
            if not dedans:
                continue
            # Lumière : en haut à gauche ; ombre : en bas à droite de chaque branche
            if py <= cy:
                ang = math.atan2(py - cy, px - cx)
                d = math.hypot(px - cx, py - cy)
                t = (d - r) / (R - r)  # 0 bord intérieur → 1 bord extérieur
                lumiere = -math.sin(ang) * 0.5 + (-math.cos(ang)) * 0.3
            else:
                gauche = px < cx
                bord = (px - (cx - R)) / (R - r) if gauche else (px - (cx + r)) / (R - r)
                t = 1 - bord if gauche else bord
                lumiere = 0.35 if gauche else -0.15
                lumiere += (0.5 - bord) * 0.6
            argent = py > pointes
            forme[y][x] = ('argent' if argent else 'rouge', lumiere, t)
    pal = {
        'rouge': ['#5c0e1f', '#a3203a', '#d8344c', '#ff6a7e', '#ffc0c8'],
        'argent': ['#4a4d5c', '#8a8ea0', '#c8ccd8', '#eef0f6', '#ffffff'],
    }
    img = [[(0, 0, 0, 0)] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            f = forme[y][x]
            if not f:
                continue
            mat, lum, t = f
            k = 2 + lum * 2.2
            if mat == 'rouge' and 0.25 < t < 0.55 and lum > 0.1:
                k += 0.8  # reflet en bande
            k = max(0, min(4, round(k)))
            img[y][x] = hexa(pal[mat][k])
    # Séparation entre le rouge et l'argent
    for x in range(T):
        if forme[pointes][x] and forme[pointes + 1][x]:
            img[pointes + 1][x] = hexa('#2a2430')
    # Contour noir d'un pixel autour de la forme
    contour = [[False] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            if forme[y][x]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < T and 0 <= ny < T and forme[ny][nx]:
                    contour[y][x] = True
    for y in range(T):
        for x in range(T):
            if contour[y][x]:
                img[y][x] = hexa('#0c0810')
    return img


def trefle_dore():
    """Le trèfle du pack, passé à l'or (objet légendaire)."""
    w, h, p = png.lire(os.path.join(SORTIE, 'I_Clover.png'))
    vis = [px for r in p for px in r if px[3] and max(px[:3]) > 40]
    lo = min(0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] for c in vis)
    hi = max(0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] for c in vis)
    rampe = [hexa(c)[:3] for c in ['#5a3a08', '#9a6418', '#dca238', '#f4d58d', '#fff6d0']]

    def teinte(c):
        t = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] - lo) / max(1, hi - lo) * (len(rampe) - 1)
        i = min(len(rampe) - 2, int(t))
        f = t - i
        return tuple(round(rampe[i][k] + (rampe[i + 1][k] - rampe[i][k]) * f) for k in range(3))

    return [[(teinte(px) + (px[3],)) if px[3] and max(px[:3]) > 40 else tuple(px) for px in r] for r in p]


png.ecrire(os.path.join(SORTIE, 'aimant.png'), T, T, aimant())
t = trefle_dore()
png.ecrire(os.path.join(SORTIE, 'trefle-dore.png'), len(t[0]), len(t), t)
print('icônes écrites')
