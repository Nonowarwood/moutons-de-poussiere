// Pluie de pièces et de gemmes derrière les menus (leçon de Vampire Survivors) :
// quand on reçoit quelque chose (niveau, sanctuaire, coffre), une averse, puis
// une pluie continue tant que l'écran reste ouvert : des pièces qui
// tournent sur elles-mêmes et des gemmes tombent du haut de l'écran, par-dessus
// le voile sombre mais SOUS les panneaux : elles passent derrière les menus.
//
// Une seule toile en gros pixels (ECHELLE px d'écran par pixel), rangée comme
// premier enfant du calque ouvert ; elle le suit d'un écran à l'autre (coffre,
// puis choix de l'objet légendaire) sans que la pluie s'interrompe. Les gouttes
// « loin » sont plus petites, plus lentes et plus pâles : un peu de profondeur.
import { assetUrl } from '../assets.js';
import { UNIVERS as U } from '../univers/actif.js';

const ECHELLE = 2;
const GRAVITE = 240; // pixels de la toile par seconde²
const VITESSE_MAX = 300;
const MAX = 400; // gouttes en même temps, au plus
// Pièce qui tourne : largeur relative de chaque image (vue de face → de profil)
const TOUR = [1, 0.86, 0.57, 0.21, 0.57, 0.86];

const piece = new Image();
piece.src = assetUrl('/icones/piece-14.png');

// Gemme en pixels (losange de 5 × 7), dessinée une fois par palette.
const gemmes = new Map();
function gemme({ couleur, contour, reflet }) {
  const cle = couleur + contour + reflet;
  let c = gemmes.get(cle);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 7;
  c.height = 9;
  const g = c.getContext('2d');
  // demi-largeur de chaque ligne (contour compris)
  const lignes = [0, 1, 2, 3, 3, 2, 1, 1, 0];
  lignes.forEach((w, y) => {
    g.fillStyle = contour;
    g.fillRect(3 - w, y, 2 * w + 1, 1);
    if (w > 0 && y > 0 && y < 8) {
      g.fillStyle = couleur;
      g.fillRect(4 - w, y, 2 * w - 1, 1);
    }
  });
  g.fillStyle = reflet;
  g.fillRect(2, 3, 1, 2);
  g.fillRect(3, 2, 1, 1);
  gemmes.set(cle, c);
  return c;
}

// Palette d'une gemme à la couleur d'une rareté (contour sombre, reflet clair)
const melange = (a, b, t) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a);
  const y = p(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
export const paletteRarete = (rid) => {
  const c = U.raretes[rid].couleur;
  return { couleur: c, contour: melange(c, '#120a18', 0.7), reflet: melange(c, '#ffffff', 0.6) };
};

export function creerPluie({ ecrans }) {
  const toile = document.createElement('canvas');
  toile.className = 'pluie';
  toile.setAttribute('aria-hidden', 'true');
  const g = toile.getContext('2d');
  const gouttes = [];
  let boucle = 0;
  let avant = 0;
  // Pluie continue (gouttes par seconde), tant qu'un écran reste ouvert ;
  // `reste` : fractions de gouttes accumulées d'une image à l'autre.
  let continu = null;
  const reste = { pieces: 0, gemmes: 0 };
  const calme = matchMedia('(prefers-reduced-motion: reduce)');

  function placer() {
    const calque = ecrans.calque;
    if (!calque) return false;
    const l = Math.ceil(calque.clientWidth / ECHELLE);
    const h = Math.ceil(calque.clientHeight / ECHELLE);
    if (toile.width !== l || toile.height !== h) {
      toile.width = l;
      toile.height = h;
    }
    if (toile.parentNode !== calque) {
      // Effacée AVANT d'apparaître dans le nouveau calque : sinon sa dernière
      // image (des pièces tombées en bas de l'écran, à la fin de la pluie
      // précédente) s'affichait une image, avant que les nouvelles gouttes ne
      // repartent du haut : on les voyait « remonter ».
      if (!gouttes.length) g.clearRect(0, 0, l, h);
      calque.prepend(toile);
    }
    return true;
  }

  function image(t) {
    const dt = Math.min(0.05, (t - avant) / 1000);
    avant = t;
    // Plus d'écran ouvert (le jeu reprend) : la pluie s'arrête là.
    if (!placer()) {
      gouttes.length = 0;
      continu = null;
      g.clearRect(0, 0, toile.width, toile.height);
      toile.remove();
      boucle = 0;
      return;
    }
    if (continu) {
      const k = calme.matches ? 0.25 : 1;
      reste.pieces += continu.pieces * k * dt;
      reste.gemmes += continu.gemmes * k * dt;
      const p = Math.floor(reste.pieces);
      const n = Math.floor(reste.gemmes);
      reste.pieces -= p;
      reste.gemmes -= n;
      if (p + n) ajouter(p, n, continu.palettes, 0);
    }
    const H = toile.height;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, toile.width, H);
    let w = 0;
    // Les lointaines d'abord : les proches passent devant
    gouttes.sort((a, b) => a.k - b.k);
    for (const o of gouttes) {
      if (o.attente > 0) {
        o.attente -= dt;
        gouttes[w++] = o;
        continue;
      }
      o.vy = Math.min(VITESSE_MAX * o.k, o.vy + GRAVITE * o.k * dt);
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.tour += o.vt * dt;
      if (o.y > H + 20) continue;
      gouttes[w++] = o;
      const taille = o.k > 0.8 ? 2 : 1; // proches : pixels doublés
      g.globalAlpha = o.k > 0.8 ? 1 : 0.55;
      const x = Math.round(o.x);
      const y = Math.round(o.y);
      if (o.gemme) {
        const im = gemme(o.gemme);
        // Les gemmes scintillent (un clignement de temps en temps)
        if (Math.sin(o.tour * 3) > 0.96) g.globalAlpha *= 0.4;
        g.drawImage(im, x - ((im.width * taille) >> 1), y, im.width * taille, im.height * taille);
      } else if (piece.complete) {
        const l = Math.max(1, Math.round(14 * TOUR[((Math.floor(o.tour) % TOUR.length) + TOUR.length) % TOUR.length])) * taille;
        g.drawImage(piece, x - (l >> 1), y, l, 14 * taille);
      }
    }
    gouttes.length = w;
    g.globalAlpha = 1;
    boucle = gouttes.length || continu ? requestAnimationFrame(image) : 0;
    if (!boucle) g.clearRect(0, 0, toile.width, H);
  }

  function ajouter(pieces, nbGemmes, palettes, duree) {
    const L = toile.width;
    const n = Math.min(pieces + nbGemmes, MAX - gouttes.length);
    for (let i = 0; i < n; i++) {
      const k = Math.random() < 0.35 ? 0.6 : 1; // loin ou près
      gouttes.push({
        x: Math.random() * L,
        y: -30 - Math.random() * 20,
        vx: (Math.random() - 0.5) * 24 * k,
        vy: (40 + Math.random() * 90) * k,
        k,
        attente: Math.random() * duree,
        tour: Math.random() * TOUR.length,
        vt: (8 + Math.random() * 8) * (Math.random() < 0.5 ? -1 : 1),
        gemme: i < pieces ? null : palettes[Math.floor(Math.random() * palettes.length)],
      });
    }
  }

  // Une averse : pieces, gemmes = combien ; palettes : couleurs des gemmes
  // (U.gemmes par défaut) ; duree : les gouttes partent au fil de ces secondes.
  // `continu` : { pieces, gemmes, palettes } par seconde, ensuite, jusqu'à ce
  // que le jeu reprenne (remplace la pluie continue en cours).
  function verser({ pieces = 0, gemmes: nbGemmes = 0, palettes = U.gemmes, duree = 1, continu: suite } = {}) {
    if (!placer()) return;
    if (calme.matches) {
      pieces = Math.ceil(pieces / 4);
      nbGemmes = Math.ceil(nbGemmes / 4);
    }
    ajouter(pieces, nbGemmes, palettes, duree);
    if (suite) continu = { pieces: 0, gemmes: 0, palettes, ...suite };
    if (!boucle) {
      avant = performance.now();
      boucle = requestAnimationFrame(image);
    }
  }

  return { verser };
}
