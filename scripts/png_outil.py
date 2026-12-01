# Lecture / écriture PNG (RGBA 8 bits, RGB 8 bits ou palette) sans bibliothèque externe.
import struct, zlib, colorsys


def lire(chemin):
    d = open(chemin, 'rb').read()
    assert d[:8] == b'\x89PNG\r\n\x1a\n'
    i = 8
    idat = b''
    plte = None
    trns = None
    while i < len(d):
        n, t = struct.unpack('>I4s', d[i:i + 8])
        c = d[i + 8:i + 8 + n]
        if t == b'IHDR':
            w, h, prof, typ, _, _, entrelace = struct.unpack('>IIBBBBB', c)
        elif t == b'PLTE':
            plte = [tuple(c[k:k + 3]) for k in range(0, len(c), 3)]
        elif t == b'tRNS':
            trns = list(c)
        elif t == b'IDAT':
            idat += c
        i += 12 + n
    assert entrelace == 0 and (prof == 8 or (typ == 3 and prof in (1, 2, 4))), (prof, entrelace)
    canaux = {6: 4, 2: 3, 3: 1, 0: 1, 4: 2}[typ]
    brut = zlib.decompress(idat)
    pas = w * canaux if prof == 8 else (w * prof + 7) // 8
    lignes = []
    prec = bytearray(pas)
    p = 0
    for y in range(h):
        f = brut[p]
        ligne = bytearray(brut[p + 1:p + 1 + pas])
        p += 1 + pas
        for x in range(pas):
            a = ligne[x - canaux] if x >= canaux else 0
            b = prec[x]
            cc = prec[x - canaux] if x >= canaux else 0
            if f == 1:
                ligne[x] = (ligne[x] + a) & 255
            elif f == 2:
                ligne[x] = (ligne[x] + b) & 255
            elif f == 3:
                ligne[x] = (ligne[x] + (a + b) // 2) & 255
            elif f == 4:
                pp = a + b - cc
                pa, pb, pc = abs(pp - a), abs(pp - b), abs(pp - cc)
                pr = a if pa <= pb and pa <= pc else (b if pb <= pc else cc)
                ligne[x] = (ligne[x] + pr) & 255
        lignes.append(ligne)
        prec = ligne
    pix = []
    for ligne in lignes:
        rang = []
        for x in range(w):
            if typ == 6:
                rang.append(tuple(ligne[x * 4:x * 4 + 4]))
            elif typ == 2:
                rang.append(tuple(ligne[x * 3:x * 3 + 3]) + (255,))
            elif typ == 3:
                if prof == 8:
                    k = ligne[x]
                else:
                    bit = x * prof
                    k = (ligne[bit // 8] >> (8 - prof - bit % 8)) & ((1 << prof) - 1)
                a = trns[k] if trns and k < len(trns) else 255
                rang.append(plte[k] + (a,))
            elif typ == 0:
                rang.append((ligne[x],) * 3 + (255,))
            elif typ == 4:
                rang.append((ligne[x * 2],) * 3 + (ligne[x * 2 + 1],))
        pix.append(rang)
    return w, h, pix


def ecrire(chemin, w, h, pix):
    brut = b''.join(b'\x00' + b''.join(bytes(px) for px in rang) for rang in pix)

    def bloc(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

    png = b'\x89PNG\r\n\x1a\n' + bloc(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + bloc(b'IDAT', zlib.compress(brut, 9)) + bloc(b'IEND', b'')
    open(chemin, 'wb').write(png)


def teinte(pix, cible_h, sat_mult=1.0, ref_h=None):
    """Décale la teinte de chaque pixel opaque vers cible_h (0..1), garde la luminosité."""
    sortie = []
    for rang in pix:
        r2 = []
        for (r, g, b, a) in rang:
            if a == 0:
                r2.append((r, g, b, a))
                continue
            h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            s = min(1, s * sat_mult)
            rr, gg, bb = colorsys.hls_to_rgb(cible_h, l, s)
            r2.append((round(rr * 255), round(gg * 255), round(bb * 255), a))
        sortie.append(r2)
    return sortie


def contour(pix, w, h, couleur=(10, 7, 13, 255)):
    """Ajoute un contour d'un pixel autour des pixels opaques (même taille d'image)."""
    opaque = [[pix[y][x][3] > 40 for x in range(w)] for y in range(h)]
    sortie = [list(r) for r in pix]
    for y in range(h):
        for x in range(w):
            if opaque[y][x]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, yy = x + dx, y + dy
                if 0 <= xx < w and 0 <= yy < h and opaque[yy][xx]:
                    sortie[y][x] = couleur
                    break
    return sortie


def centrer(pix, w, h, W, H):
    """Place l'image au centre d'une toile W × H transparente."""
    ox, oy = (W - w) // 2, (H - h) // 2
    sortie = [[(0, 0, 0, 0)] * W for _ in range(H)]
    for y in range(h):
        for x in range(w):
            sortie[y + oy][x + ox] = pix[y][x]
    return sortie
