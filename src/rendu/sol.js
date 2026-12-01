// Le sol en tuiles : herbe claire, terre battue en taches et en chemins, quelques
// taches d'herbe sombre. Tout vient d'un hasard fixé par la position : la carte
// est infinie et toujours la même. Ce module ne dessine rien (il tourne aussi
// sans navigateur) : il dit quelles tuiles poser, et dans quel ordre, pour un
// carré de tuiles. Les coordonnées des tuiles dans la planche viennent de
// l'univers (U.sol).

// Nombre entre 0 et 1, toujours le même pour (a, b, c).
export function hacher(a, b, c = 0) {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Bruit doux (valeurs au hasard aux nœuds d'une grille, lissées entre eux).
const lisse = (t) => t * t * (3 - 2 * t);
function bruit(x, y, sel) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = lisse(x - xi);
  const fy = lisse(y - yi);
  const a = hacher(xi, yi, sel);
  const b = hacher(xi + 1, yi, sel);
  const c = hacher(xi, yi + 1, sel);
  const d = hacher(xi + 1, yi + 1, sel);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// Tuile [colonne, ligne] tirée selon les poids ([colonne, ligne, poids]), x entre 0 et 1.
export function tirerTuile(liste, x) {
  let total = 0;
  for (const t of liste) total += t[2];
  x *= total;
  for (const t of liste) {
    x -= t[2];
    if (x < 0) return t;
  }
  return liste[0];
}

// Tuile d'herbe qui borde la terre, selon les voisins en terre (n, e, s, o et
// diagonales), en coordonnées relatives : `b` = bloc 3 × 3 (bords et coins),
// `c` = coins rentrants (2 × 3). null : le pack n'a pas de tuile pour ce cas.
// `diagonales` : le pack a-t-il les deux tuiles « terre en deux coins opposés » ?
function raccord(n, e, s, o, ne, no, se, so, diagonales = true) {
  const cardinaux = n + e + s + o;
  if (cardinaux === 0) {
    const d = ne + no + se + so;
    if (d === 0) return null; // pas de terre autour : herbe pleine (traitée à part)
    if (d === 1) {
      if (se) return ['c', 0, 0];
      if (so) return ['c', 1, 0];
      if (ne) return ['c', 0, 1];
      return ['c', 1, 1];
    }
    if (d === 2 && no && se) return diagonales ? ['c', 0, 2] : false;
    if (d === 2 && ne && so) return diagonales ? ['c', 1, 2] : false;
    return false;
  }
  if ((n && s) || (e && o) || cardinaux >= 3) return false;
  if (cardinaux === 1) {
    if (n) return so || se ? false : ['b', 1, 0];
    if (s) return no || ne ? false : ['b', 1, 2];
    if (o) return ne || se ? false : ['b', 0, 1];
    return no || so ? false : ['b', 2, 1];
  }
  if (n && o) return se ? false : ['b', 0, 0];
  if (n && e) return so ? false : ['b', 2, 0];
  if (s && o) return ne ? false : ['b', 0, 2];
  return no ? false : ['b', 2, 2];
}


export function creerSol(s) {
  // Terre « brute » : un bruit doux à grande échelle, plus un peu de détail.
  const c = s.terre.chemins;
  const d = c.detail;
  const graine = c.graine ?? 11;
  const terreBrute = (i, j) => bruit(i / c.echelle, j / c.echelle, graine) * (1 - d.poids) + bruit(i / d.echelle, j / d.echelle, graine + 1) * d.poids > c.seuil;
  // Passes qui changent en terre l'herbe impossible à border (bandes d'une tuile…).
  const NETTOYAGES = c.nettoyages;
  const diag = s.herbe.diagonales !== false;

  // Carré de n × n tuiles à partir de (i0, j0) : pour chaque tuile, la liste des
  // tuiles de la planche à poser l'une sur l'autre : [colonne, ligne, retournée].
  function carre(i0, j0, n) {
    // Terre ou herbe sur une zone plus grande (le nettoyage regarde les voisins).
    const m = NETTOYAGES + 2;
    const N = n + 2 * m;
    let terre = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) terre[y * N + x] = terreBrute(i0 - m + x, j0 - m + y) ? 1 : 0;
    const voisins = (t, x, y) => {
      const v = (dx, dy) => t[(y + dy) * N + x + dx];
      return [v(0, -1), v(1, 0), v(0, 1), v(-1, 0), v(1, -1), v(-1, -1), v(1, 1), v(-1, 1)];
    };
    for (let passe = 0; passe < NETTOYAGES; passe++) {
      const suite = terre.slice();
      for (let y = 1; y < N - 1; y++) {
        for (let x = 1; x < N - 1; x++) {
          if (terre[y * N + x]) continue;
          if (raccord(...voisins(terre, x, y), diag) === false) suite[y * N + x] = 1;
        }
      }
      terre = suite;
    }
    const estTerre = (i, j) => terre[(j - j0 + m) * N + (i - i0 + m)] === 1;

    // Taches d'herbe sombre : un rectangle (bords compris) par cellule, parfois,
    // à au moins 3 tuiles de la terre « brute » (le nettoyage ne l'étend en
    // pratique que d'une ou deux tuiles). On n'en juge que sur la terre brute,
    // la même pour tous : chaque morceau de carte arrive à la même conclusion et
    // une tache n'est jamais coupée entre deux morceaux.
    const t = s.taches;
    const taches = new Map();
    const tache = (cx, cy) => {
      if (!t || hacher(cx, cy, 21) >= t.chance) return null;
      const l = t.min + Math.floor(hacher(cx, cy, 22) * (t.max - t.min + 1));
      const h = t.min + Math.floor(hacher(cx, cy, 23) * (t.max - t.min + 1));
      const x0 = cx * t.cellule + 1 + Math.floor(hacher(cx, cy, 24) * (t.cellule - l - 1));
      const y0 = cy * t.cellule + 1 + Math.floor(hacher(cx, cy, 25) * (t.cellule - h - 1));
      const marge = 3;
      for (let y = y0 - marge; y < y0 + h + marge; y++) for (let x = x0 - marge; x < x0 + l + marge; x++) if (terreBrute(x, y)) return null;
      return { x0, y0, x1: x0 + l - 1, y1: y0 + h - 1 };
    };
    const tacheDe = (i, j) => {
      if (!t) return null;
      const cx = Math.floor(i / t.cellule);
      const cy = Math.floor(j / t.cellule);
      const k = `${cx},${cy}`;
      if (!taches.has(k)) taches.set(k, tache(cx, cy));
      const r = taches.get(k);
      return r && i >= r.x0 && i <= r.x1 && j >= r.y0 && j <= r.y1 ? r : null;
    };

    const res = [];
    for (let j = j0; j < j0 + n; j++) {
      for (let i = i0; i < i0 + n; i++) {
        const h = hacher(i, j);
        const miroir = hacher(i, j, 7) < 0.5;
        const sol = [];
        if (estTerre(i, j)) {
          // Les variantes opaques sont facultatives : le prototype les laisse
          // vides pour éviter une mosaïque, puis dessin.js sème les cailloux.
          if (s.terre.tuiles.length) {
            const d = tirerTuile(s.terre.tuiles, hacher(i, j, 9));
            sol.push([d[0], d[1], s.terre.tuiles.length > 1 && miroir]);
          }
        } else {
          // Les touffes opaques du PNG ne servent pas de fond : répétées, elles
          // formaient une grille. Le fond est la couleur unie, enrichie par les
          // rares brins déterministes dessinés dans dessin.js.
          const fonds = s.herbe.fond;
          if (fonds?.length) {
            const fond = tirerTuile(fonds, hacher(i, j, 6));
            sol.push([fond[0], fond[1], fonds.length > 1 && miroir]);
          }
          const x = i - i0 + m;
          const y = j - j0 + m;
          const r = raccord(...voisins(terre, x, y), diag);
          if (r && s.herbe.bords && s.herbe.creux) {
            // Herbe qui borde la terre : la terre dessous, le bord d'herbe dessus.
            const d = tirerTuile(s.terre.tuiles, h);
            sol.push([d[0], d[1], false]);
            const o = r[0] === 'b' ? s.herbe.bords : s.herbe.creux;
            sol.push([o[0] + r[1], o[1] + r[2], false]);
          } else {
            const tc = tacheDe(i, j);
            if (tc) {
              sol.push([s.herbe.pleine[0], s.herbe.pleine[1], s.herbe.tuiles.length > 1 && miroir]);
              const bx = i === tc.x0 ? 0 : i === tc.x1 ? 2 : 1;
              const by = j === tc.y0 ? 0 : j === tc.y1 ? 2 : 1;
              sol.push([t.bloc[0] + bx, t.bloc[1] + by, false]);
            } else {
              if (s.herbe.tuiles.length && hacher(i, j, 8) < (s.herbe.chance ?? 1)) {
                const d = tirerTuile(s.herbe.tuiles, hacher(i, j, 9));
                sol.push([d[0], d[1], s.herbe.tuiles.length > 1 && miroir]);
              }
            }
          }
        }
        res.push({ couches: sol, terre: estTerre(i, j) });
      }
    }
    return res;
  }
  return { carre, terreBrute };
}
