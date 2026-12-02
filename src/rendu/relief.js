// Relief des sprites : petits effets qui posent les personnages dans le monde.
// Tout est calculé une fois par image (mis en cache), puis dessiné tel quel :
// aucun coût par image de jeu, même avec des centaines d'ennemis.
//
// La lumière vient d'en haut à gauche (comme le reflet des ennemis en boules).
//  1. Ombre portée : la silhouette du sprite, aplatie et penchée au sol vers
//     le bas à droite (posée par dessin.js dans les ombres communes, ombres.js).
//  2. Contour teinté (« selout ») : les sprites sans trait sombre en reçoivent
//     un d'un pixel. Côté lumière, le trait prend une version foncée de la
//     couleur qu'il borde ; côté ombre, il reste sombre.
//  3. Lumière de bord : le premier pixel intérieur tourné vers la lumière
//     s'éclaircit d'un liseré chaud ; en face (bas, droite), un biseau sombre.
//  4. Ombre de contact : le bas du sprite (les pieds) s'assombrit, près du sol.

export const RELIEF_DEFAUT = Object.freeze({
  // Ombre portée : penche (pixels vers la droite par pixel de hauteur),
  // écrasement (hauteur de l'ombre / hauteur du sprite). Sa couleur et sa
  // force sont celles de toutes les ombres (U.lumiere.ombres).
  ombre: { penche: 0.55, ecrasement: 0.34 },
  // Contour : couleur du trait ajouté (celui du héros) ; côté lumière, part de
  // la couleur bordée (assombrie de `sombre`) mêlée au trait.
  contour: { couleur: '#1a0e13', ajouter: true, force: 0.6, sombre: 0.45 },
  // Lumière de bord : couleur et force (haut), un peu moins sur le côté.
  bord: { couleur: '#fff1d0', force: 0.5, cote: 0.75 },
  // Biseau : le premier pixel intérieur du côté de l'ombre (bas, droite), assombri.
  biseau: { force: 0.28 },
  // Ombre de contact : bas du sprite (part de sa hauteur), assombri jusqu'à `force` au ras du sol.
  pieds: { hauteur: 0.3, force: 0.38 },
});

const versRvb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function creerRelief(reglages = {}) {
  const R = {};
  for (const k of Object.keys(RELIEF_DEFAUT)) R[k] = { ...RELIEF_DEFAUT[k], ...reglages[k] };
  const [bR, bV, bB] = versRvb(R.bord.couleur);
  const [cR, cV, cB] = versRvb(R.contour.couleur);

  // Une cache par côté de lumière : une image retournée au dessin (miroir)
  // doit être éclairée depuis sa droite pour l'être depuis la gauche à l'écran.
  // Clé : l'image, puis la taille des cases ("l×h") pour les planches.
  const caches = [new WeakMap(), new WeakMap()];

  // Version en relief (effets 2, 3, 4) d'une image, case par case (planches de
  // `l` × `h`, comme avecContour) ; `miroir` : elle sera dessinée retournée.
  function eclairee(img, miroir = false, l = 0, h = 0) {
    if (!img) return img;
    const W = img.naturalWidth || img.width;
    const H = img.naturalHeight || img.height;
    if (!W || !H) return img;
    l ||= W;
    h ||= H;
    const cache = caches[miroir ? 1 : 0];
    let parTaille = cache.get(img);
    if (!parTaille) cache.set(img, (parTaille = new Map()));
    const cle = l + 'x' + h;
    let c = parTaille.get(cle);
    if (c) return c;

    c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H);
    const o = d.data;
    const p = new Uint8ClampedArray(o); // lecture : l'image d'origine
    const lx = miroir ? 1 : -1; // côté de la lumière, en x dans l'image

    for (let y0 = 0; y0 < H; y0 += h) {
      for (let x0 = 0; x0 < W; x0 += l) {
        const x1 = Math.min(W, x0 + l);
        const y1 = Math.min(H, y0 + h);
        const opaque = (x, y) => x >= x0 && y >= y0 && x < x1 && y < y1 && p[(y * W + x) * 4 + 3] >= 128;
        const luma = (i) => 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
        const auBord = (x, y) => !opaque(x + 1, y) || !opaque(x - 1, y) || !opaque(x, y + 1) || !opaque(x, y - 1);

        // Haut et bas des pixels opaques de la case ; part de bord déjà sombre.
        let haut = -1;
        let bas = -1;
        let bord = 0;
        let sombre = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            if (!opaque(x, y)) continue;
            if (haut < 0) haut = y;
            bas = y;
            if (auBord(x, y)) {
              bord++;
              if (luma((y * W + x) * 4) < 70) sombre++;
            }
          }
        }
        if (haut < 0) continue;
        // Sans trait sombre dans l'image : on en ajoute un (dehors), et le bord
        // de l'image compte comme intérieur.
        const sansTrait = R.contour.ajouter && sombre / bord < 0.6;
        const trait = (x, y) => !sansTrait && opaque(x, y) && luma((y * W + x) * 4) < 70 && auBord(x, y);
        const dehors = (x, y) => !opaque(x, y) || trait(x, y);
        // Couleur intérieure la plus proche de (x, y), en partant du côté opposé à la lumière.
        const interieur = (x, y) => {
          for (const [dx, dy] of [[-lx, 0], [0, 1], [-lx, 1], [lx, 0], [0, -1], [lx, 1], [-lx, -1], [lx, -1]]) {
            if (opaque(x + dx, y + dy) && !trait(x + dx, y + dy)) return ((y + dy) * W + x + dx) * 4;
          }
          return -1;
        };
        const teinter = (i, j, lumiere) => {
          // Côté ombre : le trait sombre ; côté lumière : mêlé à la couleur bordée assombrie.
          const k = lumiere ? R.contour.force : 0;
          const base = [cR, cV, cB];
          for (let q = 0; q < 3; q++) o[i + q] = base[q] + (p[j + q] * R.contour.sombre - base[q]) * k;
          o[i + 3] = 255;
        };

        const hauteurPieds = Math.max(2, (bas - haut + 1) * R.pieds.hauteur);
        const debutPieds = bas + 1 - hauteurPieds;

        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = (y * W + x) * 4;
            if (!opaque(x, y)) {
              // 2. Trait ajouté autour des sprites qui n'en ont pas.
              if (!sansTrait) continue;
              if (!(opaque(x + 1, y) || opaque(x - 1, y) || opaque(x, y + 1) || opaque(x, y - 1))) continue;
              const j = interieur(x, y);
              // Côté lumière : le corps est sous lui ou du côté opposé à la lumière.
              if (j >= 0) teinter(i, j, opaque(x, y + 1) || opaque(x - lx, y));
              continue;
            }
            if (trait(x, y)) {
              // 2. Trait de l'image, teinté côté lumière seulement.
              if (opaque(x, y - 1) && opaque(x + lx, y)) continue;
              const j = interieur(x, y);
              if (j >= 0) teinter(i, j, true);
              continue;
            }
            let rv = p[i];
            let vv = p[i + 1];
            let bv = p[i + 2];
            // 3. Lumière de bord (côté lumière), sinon biseau sombre (côté ombre).
            const k = (dehors(x, y - 1) ? R.bord.force : 0) || (dehors(x + lx, y) ? R.bord.force * R.bord.cote : 0);
            if (k) {
              // Éclairci en proportion (une matière sombre reste sombre), teinté de la couleur du liseré.
              rv += (Math.min(255, rv * 1.5 + 40) * (bR / 255) - rv) * k;
              vv += (Math.min(255, vv * 1.5 + 40) * (bV / 255) - vv) * k;
              bv += (Math.min(255, bv * 1.5 + 40) * (bB / 255) - bv) * k;
            } else if (dehors(x - lx, y) || dehors(x, y + 1)) {
              const s = 1 - R.biseau.force;
              rv *= s;
              vv *= s;
              bv *= s;
            }
            // 4. Ombre de contact : de plus en plus sombre vers le bas.
            if (y >= debutPieds) {
              const t = (y + 1 - debutPieds) / hauteurPieds;
              const s = 1 - R.pieds.force * t * t;
              rv *= s;
              vv *= s;
              bv *= s;
            }
            o[i] = rv;
            o[i + 1] = vv;
            o[i + 2] = bv;
          }
        }
      }
    }
    g.putImageData(d, 0, 0);
    parTaille.set(cle, c);
    return c;
  }

  return { eclairee, ombre: R.ombre };
}
