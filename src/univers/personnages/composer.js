// Assemble une image d'animation d'un personnage dessiné en lettres :
// les jambes en bas, le haut du corps décalé de dy (sautillement) et dx,
// la flamme plus vive une image sur deux. Renvoie une grille de lettres.
export function composer(p, { jambes, dy = 0, dx = 0, flamme = false }) {
  const g = Array.from({ length: p.hauteur }, () => Array(p.largeur).fill('.'));
  p.jambes[jambes].forEach((ligne, y) => {
    [...ligne].forEach((c, x) => {
      if (c !== '.') g[p.haut.length + y][x] = c;
    });
  });
  p.haut.forEach((ligne, y) => {
    [...ligne].forEach((c, x) => {
      const yy = y + dy;
      const xx = x + dx;
      if (c === '.' || yy >= p.hauteur || xx >= p.largeur) return;
      g[yy][xx] = flamme && c === 'Y' ? 'y' : flamme && c === 'y' ? 'Y' : c;
    });
  });
  return g.map((l) => l.join(''));
}
