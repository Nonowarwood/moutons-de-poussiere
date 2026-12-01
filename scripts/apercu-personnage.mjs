// Aperçu d'un personnage en pixel art : vérifie les lignes et dessine toutes ses
// images, très agrandies, dans un PNG.
//   node scripts/apercu-personnage.mjs sortie.png [veilleuse]
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { composer } from '../src/univers/personnages/composer.js';

const nom = process.argv[3] || 'veilleuse';
const module = await import(`../src/univers/personnages/${nom}.js`);
const P = Object.values(module)[0];
const grille = (image) => (Array.isArray(image) ? image : composer(P, image));

const erreurs = [];
const verifier = (nom, lignes, n) => {
  if (lignes.length !== n) erreurs.push(`${nom} : ${lignes.length} lignes au lieu de ${n}`);
  lignes.forEach((l, i) => {
    if (l.length !== P.largeur) erreurs.push(`${nom} ligne ${i} : ${l.length} caractères au lieu de ${P.largeur}`);
    for (const c of l) if (c !== '.' && !P.palette[c]) erreurs.push(`${nom} ligne ${i} : lettre inconnue « ${c} »`);
  });
};
if (P.haut) {
  verifier('haut', P.haut, P.haut.length);
  for (const [k, v] of Object.entries(P.jambes)) verifier(`jambes.${k}`, v, P.hauteur - P.haut.length);
}
for (const [k, a] of Object.entries(P.animations)) a.images.forEach((im, i) => Array.isArray(im) && verifier(`${k}[${i}]`, im, P.hauteur));
if (erreurs.length) {
  console.log(erreurs.join('\n'));
  process.exit(1);
}

const images = Object.values(P.animations).flatMap((a) => a.images.map(grille));
const Z = 8;
const marge = 2;
const W = images.length * (P.largeur + marge) * Z;
const H = P.hauteur * Z;
const px = Buffer.alloc(W * H * 4);
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const damier = (Math.floor(x / Z) + Math.floor(y / Z)) % 2 ? 236 : 248;
    px[i] = damier;
    px[i + 1] = damier - 8;
    px[i + 2] = damier - 4;
    px[i + 3] = 255;
  }
}
images.forEach((grille, n) => {
  const ox = n * (P.largeur + marge) * Z;
  grille.forEach((ligne, y) => {
    [...ligne].forEach((c, x) => {
      if (c === '.') return;
      const [r, g, b] = hex(P.palette[c]);
      for (let yy = 0; yy < Z; yy++) {
        for (let xx = 0; xx < Z; xx++) {
          const i = ((y * Z + yy) * W + ox + x * Z + xx) * 4;
          px[i] = r;
          px[i + 1] = g;
          px[i + 2] = b;
        }
      }
    });
  });
});
// Encodage PNG minimal
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const bloc = (type, data) => {
  const t = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const brut = Buffer.alloc((W * 4 + 1) * H);
for (let y = 0; y < H; y++) px.copy(brut, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
writeFileSync(process.argv[2] || 'apercu.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(brut)), bloc('IEND', Buffer.alloc(0))]));
console.log(`${images.length} images, aperçu écrit`);
