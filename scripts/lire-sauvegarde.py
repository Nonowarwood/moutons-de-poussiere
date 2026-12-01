# Lit, sans toucher au jeu, ce que le jeu a rangé dans le stockage local du
# navigateur intégré de VS Code (LevelDB) : sauvegarde, record, parties récentes.
# Usage : python3 -I scripts/lire-sauvegarde.py [sortie.json]
# (adapté de ~/tour-albums/scripts/lire-sauvegarde.py)
import sys, struct, os, json, shutil, tempfile

SOURCE = os.path.expanduser('~/Library/Application Support/Code/Partitions/vscode-browser/Local Storage/leveldb')
PREFIXE = b"_http://localhost:5177\x00\x01"
CLES = [b'moutons-sauvegarde', b'moutons-record', b'moutons-parties']


def varint(b, i):
    r = 0; s = 0
    while True:
        c = b[i]; i += 1; r |= (c & 0x7f) << s; s += 7
        if c < 0x80:
            return r, i


def records(path):
    data = open(path, 'rb').read(); out = []; buf = b''
    bs = 32768; pos = 0
    while pos < len(data):
        blockend = (pos // bs + 1) * bs
        if blockend - pos < 7:
            pos = blockend; continue
        crc, ln, typ = struct.unpack('<IHB', data[pos:pos + 7])
        if typ == 0 and ln == 0:
            pos = blockend; continue
        frag = data[pos + 7:pos + 7 + ln]; pos += 7 + ln
        if typ == 1: out.append(frag)
        elif typ == 2: buf = frag
        elif typ == 3: buf += frag
        elif typ == 4: buf += frag; out.append(buf); buf = b''
    return out


def unsnappy(b):
    n, i = varint(b, 0); out = bytearray()
    while i < len(b):
        t = b[i] & 3
        if t == 0:
            l = b[i] >> 2; i += 1
            if l >= 60:
                k = l - 59; l = int.from_bytes(b[i:i + k], 'little'); i += k
            l += 1; out += b[i:i + l]; i += l; continue
        if t == 1: l = ((b[i] >> 2) & 7) + 4; o = ((b[i] >> 5) << 8) | b[i + 1]; i += 2
        elif t == 2: l = (b[i] >> 2) + 1; o = int.from_bytes(b[i + 1:i + 3], 'little'); i += 3
        else: l = (b[i] >> 2) + 1; o = int.from_bytes(b[i + 1:i + 5], 'little'); i += 5
        for _ in range(l): out.append(out[-o])
    return bytes(out)


def block(data, off, size):
    raw = data[off:off + size]; typ = data[off + size]
    return unsnappy(raw) if typ == 1 else raw


def entries(b):
    nr = struct.unpack('<I', b[-4:])[0]; end = len(b) - 4 - 4 * nr; i = 0; key = b''
    while i < end:
        sh, i = varint(b, i); ns, i = varint(b, i); vl, i = varint(b, i)
        key = key[:sh] + b[i:i + ns]; i += ns; v = b[i:i + vl]; i += vl
        yield key, v


def texte(v):
    return v[1:].decode('latin-1') if v[0] == 1 else v[1:].decode('utf-16-le')


copie = tempfile.mkdtemp()
for f in os.listdir(SOURCE):
    if f != 'LOCK':
        shutil.copy(os.path.join(SOURCE, f), copie)
vals = {}  # clé → [(seq, valeur)]
for f in sorted(os.listdir(copie)):
    p = os.path.join(copie, f)
    if f.endswith('.log'):
        for r in records(p):
            seq, cnt = struct.unpack('<QI', r[:12]); i = 12
            for _ in range(cnt):
                t = r[i]; i += 1
                kl, i = varint(r, i); k = r[i:i + kl]; i += kl
                if t == 1:
                    vl, i = varint(r, i); v = r[i:i + vl]; i += vl
                    if k.startswith(PREFIXE):
                        vals.setdefault(k[len(PREFIXE):], []).append((seq, v))
    elif f.endswith('.ldb'):
        d = open(p, 'rb').read(); foot = d[-48:]; i = 0
        _, i = varint(foot, i); _, i = varint(foot, i); io, i = varint(foot, i); isz, i = varint(foot, i)
        for k, v in entries(block(d, io, isz)):
            bo, j = varint(v, 0); bsz, j = varint(v, j)
            for k2, v2 in entries(block(d, bo, bsz)):
                if k2[:-8].startswith(PREFIXE):
                    vals.setdefault(k2[:-8][len(PREFIXE):], []).append((struct.unpack('<Q', k2[-8:])[0] >> 8, v2))
shutil.rmtree(copie)

resultat = {}
for cle, liste in vals.items():
    liste.sort(key=lambda x: x[0])
    v = texte(liste[-1][1])
    try:
        resultat[cle.decode()] = json.loads(v)
    except ValueError:
        resultat[cle.decode()] = v
print(json.dumps(resultat, ensure_ascii=False, indent=1)[:6000])
if len(sys.argv) > 1:
    open(sys.argv[1], 'w').write(json.dumps(resultat, ensure_ascii=False))
