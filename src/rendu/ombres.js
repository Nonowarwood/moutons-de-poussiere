// Ombres au sol : un seul système pour tout ce qui en jette une (décor,
// personnages, ennemis, objets), avec le même rendu que les ombres de nuages.
//
// Chaque image de jeu :
//  1. les formes des ombres sont posées pleines sur un calque (leur union :
//     deux ombres qui se croisent ne s'additionnent pas) ;
//  2. ce calque est « creusé » dans l'alpha de la toile du monde, juste après
//     le sol, avec un anneau d'un pixel autour (la pénombre). Tout ce qui est
//     dessiné ensuite (personnages, arbres, objets…) rebouche l'alpha : il
//     cache donc l'ombre qui passe sous lui ;
//  3. le shader de lumière (lumiere.js) lit cet alpha et assombrit comme sous
//     un nuage : même teinte froide, mêmes trois paliers (rien, demi-ombre,
//     ombre), même trame de Bayer accrochée au monde. Sous un nuage, l'ombre
//     d'un objet ne s'ajoute pas à celle du nuage (on garde la plus forte).
//
// Alpha de la toile : 1 = pas d'ombre, 0,5 (ou moins) = ombre pleine.
// Sans WebGL, `resoudre` fond l'ombre dans une couleur unie à la place.

export function creerOmbres(runs) {
  const calque = document.createElement('canvas');
  const g = calque.getContext('2d');
  const bord = document.createElement('canvas');
  const gb = bord.getContext('2d');
  let vide = true;

  // Version pleine d'une image (alpha 0 ou 1) : les ombres dessinées
  // semi-transparentes (décor) ou les pixels adoucis d'un sprite comptent
  // comme ombre entière. Calculée une fois par image.
  const pleines = new WeakMap();
  function pleine(img) {
    let c = pleines.get(img);
    if (c) return c;
    const W = img.naturalWidth || img.width;
    const H = img.naturalHeight || img.height;
    c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const cg = c.getContext('2d', { willReadFrequently: true });
    cg.drawImage(img, 0, 0);
    const d = cg.getImageData(0, 0, W, H);
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const a = p[i + 3] >= 32 ? 255 : 0;
      p[i] = p[i + 1] = p[i + 2] = 0;
      p[i + 3] = a;
    }
    cg.putImageData(d, 0, 0);
    pleines.set(img, c);
    return c;
  }

  function commencer(l, h) {
    for (const c of [calque, bord]) {
      if (c.width !== l || c.height !== h) {
        c.width = l;
        c.height = h;
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, l, h);
    g.imageSmoothingEnabled = false;
    vide = true;
  }

  // Une ombre déjà dessinée (décor) : la case (sx, sy, l, h) de `img` posée en (dx, dy).
  function image(img, sx, sy, l, h, dx, dy) {
    if (!img) return;
    g.drawImage(pleine(img), sx, sy, l, h, dx, dy, l, h);
    vide = false;
  }

  // Ombre portée : la silhouette de `img`, dont le point d'ancrage (ax, ay)
  // — sous les pieds — tombe en (px, py), couchée au sol à l'opposé de la
  // lumière : x' = px ± u + penche·(−v), y' = py + écrasement·(−v).
  // `cas` : [sx, sy, l, h], la case d'une planche (sinon l'image entière ;
  // l'ancrage se compte alors depuis le coin de la case).
  function silhouette(img, ax, ay, px, py, miroir, penche, ecrasement, cas = null) {
    if (!img?.width) return;
    g.setTransform(miroir ? -1 : 1, 0, -penche, -ecrasement, px, py);
    if (cas) g.drawImage(pleine(img), cas[0], cas[1], cas[2], cas[3], -ax, -ay, cas[2], cas[3]);
    else g.drawImage(pleine(img), -ax, -ay);
    g.setTransform(1, 0, 0, 1, 0, 0);
    vide = false;
  }

  // Ombre ronde (au pied d'un objet ou d'un ennemi), en pixels nets.
  // `force` < 1 : ombre qui s'efface (objet qui disparaît).
  function ellipse(cx, cy, rx, ry, force = 1) {
    if (force <= 0.01 || rx < 1 || ry < 1) return;
    g.globalAlpha = Math.min(1, force);
    g.beginPath();
    for (const [dy, h, w] of runs(rx, ry)) g.rect(cx - w, cy + dy, 2 * w + 1, h);
    g.fill();
    g.globalAlpha = 1;
    vide = false;
  }

  // Creuse le calque dans l'alpha de `ctx` (la toile du monde, juste après le
  // sol). `frange` : force de l'anneau de pénombre (0 à 1, 0 = bord net).
  // Renvoie true si une ombre a été posée.
  function appliquer(ctx, frange = 0) {
    if (vide) return false;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'destination-out';
    if (frange > 0) {
      // Anneau : le calque décalé d'un pixel dans les quatre directions.
      gb.clearRect(0, 0, bord.width, bord.height);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) gb.drawImage(calque, dx, dy);
      ctx.globalAlpha = 0.5 * frange;
      ctx.drawImage(bord, 0, 0);
    }
    ctx.globalAlpha = 0.5;
    ctx.drawImage(calque, 0, 0);
    ctx.restore();
    return true;
  }

  // Sans le shader : on bouche l'alpha avec une couleur d'ombre unie (posée
  // derrière tout ce qui est déjà dessiné).
  function resoudre(ctx, couleur) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = couleur;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }

  return { commencer, image, silhouette, ellipse, appliquer, resoudre };
}
