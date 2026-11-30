# Gardiens : « Frogger » (crapaud) et « Gollux » (golem), deux packs de bosses
# téléchargés par Noah (bureau, 29 nov. 2026) → public/sprites/<crapaud|golem>/.
#   python3 -I scripts/extraire-bosses.py
# Planches d'origine : cases de 384 × 128 (le personnage au milieu, x ≈ 192,
# pieds en bas), sauf le repos en cases de 128 × 128 — recentré ici dans des
# cases de 384 pour que toutes les animations aient la même ancre. Tournés vers
# la droite.
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import png_outil as png  # noqa: E402

BUREAU = os.path.expanduser('~/Desktop')
SORTIE = os.path.join(ICI, '..', 'public', 'sprites')
BOSSES = {
    'crapaud': ('Frogger', {'repos': 'frogger_idle', 'marche': 'frogger_move', 'langue': 'frogger_tongue', 'crachat': 'frogger_spit'}),
    'golem': ('Gollux', {'repos': 'gollux_idle', 'marche': 'gollux_move', 'balayage': 'gollux_attack_A', 'frappe': 'gollux_attack_B'}),
}
L, H = 384, 128
for nom, (dossier, anims) in BOSSES.items():
    os.makedirs(os.path.join(SORTIE, nom), exist_ok=True)
    for anim, fichier in anims.items():
        w, h, px = png.lire(os.path.join(BUREAU, dossier, f'{fichier}.png'))
        case = 128 if anim == 'repos' else L
        n = w // case
        decal = (L - case) // 2
        sortie = [[(0, 0, 0, 0)] * (n * L) for _ in range(H)]
        for i in range(n):
            for y in range(H):
                for x in range(case):
                    p = px[y][i * case + x]
                    if len(p) == 4 and p[3]:
                        sortie[y][i * L + decal + x] = tuple(p)
        png.ecrire(os.path.join(SORTIE, nom, f'{anim}.png'), n * L, H, sortie)
        print(nom, anim, n, 'images')
    with open(os.path.join(SORTIE, nom, 'SOURCE.txt'), 'w') as f:
        f.write(f'« {dossier} » (Bosses_{dossier}.zip), pack téléchargé par Noah ; préparé par scripts/extraire-bosses.py.\n')

# Vignettes du bestiaire : la première image de repos, cadrée sur le personnage.
for nom in BOSSES:
    w, h, px = png.lire(os.path.join(SORTIE, nom, 'repos.png'))
    boite = [(x, y) for y in range(H) for x in range(L) if px[y][x][3]]
    x0 = min(b[0] for b in boite) - 2
    x1 = max(b[0] for b in boite) + 2
    y0 = min(b[1] for b in boite) - 2
    cote = max(x1 - x0, H - y0)
    cx = (x0 + x1) // 2
    sortie = [[tuple(px[y][x]) if 0 <= x < L and 0 <= y < H and len(px[y][x]) == 4 else (0, 0, 0, 0) for x in range(cx - cote // 2, cx - cote // 2 + cote)] for y in range(H - cote, H)]
    png.ecrire(os.path.join(SORTIE, nom, 'vignette.png'), cote, cote, sortie)
    print(nom, 'vignette', cote)

# Bestiaire : le crapaud s'étire beaucoup pendant ses bonds ; sa marche y est
# montrée réduite aux 3/4 (chaque pixel de sortie garde le pixel le plus
# marquant de son bloc : les contours sombres survivent).
def reduire(px, w, h, k):
    W2, H2 = int(w * k), int(h * k)
    sortie = []
    for y in range(H2):
        rang = []
        y0, y1 = int(y / k), max(int(y / k) + 1, int((y + 1) / k))
        for x in range(W2):
            x0, x1 = int(x / k), max(int(x / k) + 1, int((x + 1) / k))
            bloc = [tuple(px[yy][xx]) for yy in range(y0, min(y1, h)) for xx in range(x0, min(x1, w))]
            vus = [p for p in bloc if len(p) == 4 and p[3]]
            if len(vus) * 2 < len(bloc):
                rang.append((0, 0, 0, 0))
                continue
            moy = [sum(p[i] for p in vus) / len(vus) for i in range(3)]
            rang.append(max(vus, key=lambda p: sum(abs(p[i] - moy[i]) for i in range(3)) + (60 if sum(p[:3]) < 150 else 0)))
        sortie.append(rang)
    return W2, H2, sortie

w, h, px = png.lire(os.path.join(SORTIE, 'crapaud', 'marche.png'))
W2, H2, mini = reduire(px, w, h, 0.75)
png.ecrire(os.path.join(SORTIE, 'crapaud', 'bestiaire.png'), W2, H2, mini)
print('crapaud bestiaire', W2, H2)
