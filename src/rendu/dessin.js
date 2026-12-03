import { UNIVERS as U } from '../univers/actif.js';
import { MOUVEMENT, VUE, FLASH_COUP, COULEURS_DASH, etatDash, BUTIN_RARE, DUREE_BUTIN_SOL, echelleVue, PORTAIL, CLAIRIERE, sansTerreClairiere, prixCoffrePayant } from '../jeu/regles.js';
import { RUEE, TYPES } from '../jeu/ennemis.js';
import { decorDans, maresDans } from '../jeu/monde.js';
import { creerSol, hacher, tirerTuile } from './sol.js';
import { creerVent } from './vent.js';
import { creerLumiere, cielA, MAX_LUMIERES } from './lumiere.js';
import { creerRelief } from './relief.js';
import { creerOmbres } from './ombres.js';
import { CONSOMMABLES, visee } from '../jeu/consommables.js';
import { composer } from '../univers/personnages/composer.js';
import { assetUrl } from '../assets.js';

const TAU = Math.PI * 2;
const alea = (a, b) => a + Math.random() * (b - a);
const POLICE = '"Jersey 10", monospace';
const couleurSource = (id) => (id === 'megaTiret' ? { couleur: '#ff4060' } : U.armes[id] || U.legendaires[id] || U.consommables?.[id] || { couleur: '#ffffff' }).couleur;

// Réglages de l'aura de poussière aux pieds : distincte du fond ocre et plus dense à l'état prêt.
const INDIC_DASH_PIEDS = Object.freeze({
  cadenceNormale: 0.09, cadencePrete: 0.018,
  vieMin: 0.28, vieMax: 0.48,
  teintesNormales: ['#8d6948', '#a77b50'],
  pale: COULEURS_DASH.pale, violet: COULEURS_DASH.violet, rouge: COULEURS_DASH.rouge,
  paleCoeur: COULEURS_DASH.paleCoeur, violetCoeur: COULEURS_DASH.violetCoeur, rougeCoeur: COULEURS_DASH.rougeCoeur,
  particulesAnneau: 22, vieAnneauMin: 0.34, vieAnneauMax: 0.52,
});

// Rendu 2D en 16 bits. Le monde est dessiné sur une petite toile (« basse
// résolution ») où un pixel vaut un pixel du personnage, puis agrandie d'un
// facteur entier sans lissage : tout devient des gros pixels nets.
// Les formes nombreuses (ennemis, gemmes, tirs, particules) sont tracées en
// rectangles alignés sur la grille, groupés par couleur : un seul remplissage
// par couleur et par image, ce qui reste rapide même avec des centaines d'ennemis.

// Les 8 directions des images de personnage, dans l'ordre des angles (y vers le bas).
const DIRECTIONS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
const directionDe = (dx, dy) => DIRECTIONS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];

// ---------- Couleurs ----------
const versRvb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const versHex = (rvb) => '#' + rvb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const melanger = (a, b, t) => {
  const x = versRvb(a);
  const y = versRvb(b);
  return versHex(x.map((v, i) => v + (y[i] - v) * t));
};

// ---------- Petites images en lettres (une lettre = un pixel) ----------
function bitmap(lignes, palette) {
  const c = document.createElement('canvas');
  c.width = lignes[0].length;
  c.height = lignes.length;
  const g = c.getContext('2d');
  lignes.forEach((ligne, y) => {
    [...ligne].forEach((l, x) => {
      if (l === '.' || !palette[l]) return;
      g.fillStyle = palette[l];
      g.fillRect(x, y, 1, 1);
    });
  });
  return c;
}

// Objets au sol, à l'échelle du chevalier (un caractère = un pixel du jeu).
// (Les coffres sont des images : U.coffres.)
// K contour ; L clair ; D sombre ; les autres lettres : voir les palettes.
const DESSINS = {
  coeur: [
    '..KKK...KKK..',
    '.KLLRK.KRRRK.',
    'KLWLRRKRRRRDK',
    'KLLRRRRRRRRDK',
    'KRRRRRRRRRRDK',
    'KRRRRRRRRRRDK',
    '.KRRRRRRRRDK.',
    '..KRRRRRRDK..',
    '...KRRRRDK...',
    '....KRRDK....',
    '.....KDK.....',
    '......K......',
  ],
  // Pièce qui tourne : de face, de trois quarts, de profil
  piece: [
    ['...KKKKK...', '.KKLLLLLKK.', '.KLWYYYYDK.', 'KLLYYDYYYDK', 'KLYYYDYYYDK', 'KLYYYDYYYDK', 'KLYYYDYYYDK', 'KLYYYDYYDDK', '.KYYYYYYDK.', '.KKDDDDDKK.', '...KKKKK...'],
    ['..KKK..', '.KLLLK.', 'KLYYYDK', 'KLYDYDK', 'KLYDYDK', 'KLYDYDK', 'KLYDYDK', 'KLYDYDK', 'KLYYYDK', '.KDDDK.', '..KKK..'],
    ['.K.', 'KLK', 'KYK', 'KYK', 'KYK', 'KYK', 'KYK', 'KYK', 'KYK', 'KDK', '.K.'],
  ],
  aimant: [
    'KKKK.....KKKK',
    'KWWK.....KWWK',
    'KGWK.....KGWK',
    'KKKK.....KKKK',
    'KLRK.....KRDK',
    'KLRK.....KRDK',
    'KLRK.....KRDK',
    'KLRRK...KRRDK',
    '.KLRRKKKRRDK.',
    '.KLRRRRRRRDK.',
    '..KRRRRRDDK..',
    '...KKKKKKK...',
  ],
  sablier: [
    'KKKKKKKKKKK',
    'KWWWWWWWWVK',
    'KKKKKKKKKKK',
    '.KGSSSSSGK.',
    '.KGCSSSCGK.',
    '..KGCSCGK..',
    '...KGSGK...',
    '....KSK....',
    '...KGSGK...',
    '..KGCSCGK..',
    '.KGCCSCCGK.',
    '.KGSSSSSGK.',
    'KKKKKKKKKKK',
    'KWWWWWWWWVK',
    'KKKKKKKKKKK',
  ],
  bombe: [
    '..........S....',
    '.........SFS...',
    '........F.S....',
    '.....KKKFK.....',
    '...KKBBGGBKK...',
    '..KBBBBBBBBBK..',
    '.KBBLLBBBBBBBK.',
    '.KBLLBBBBBBBBK.',
    'KBBLBBBBBBBBBDK',
    'KBBBBBBBBBBBBDK',
    'KBBBBBBBBBBBBDK',
    'KBBBBBBBBBBBDDK',
    '.KBBBBBBBBBDDK.',
    '.KDBBBBBBBDDDK.',
    '..KKDDDDDDDKK..',
    '....KKKKKKK....',
  ],
};

// Forme (0 petit pot, 1 amphore, 2 grand pot) et couleur (planche) d'un pot,
// tirées de son nombre `t` (entre 0 et 10, fixé par la carte) : un pot garde
// son apparence, et ses débris aussi.
function variantePot(t) {
  const n = Math.floor(t * 977);
  return { forme: n % 3, couleur: Math.floor(n / 3) % U.cassable.planches.length };
}

// Personnage dessiné en lettres (src/univers/personnages/) : chaque image
// d'animation devient une petite toile, un pixel par lettre.
function construirePersonnage(sp) {
  const m = sp.modele;
  const p = { sp, type: 'grille', pret: true, animations: {}, teintes: new Map() };
  for (const [nom, a] of Object.entries(m.animations)) p.animations[nom] = a.images.map((image) => bitmap(composer(m, image), m.palette));
  return p;
}

// Charge les images du personnage décrit dans l'univers (si l'univers en a un) :
// dessiné en lettres, ou exporté de PixelLab (dossier d'images, 8 directions).
function chargerPersonnage(sp) {
  if (!sp) return null;
  if (sp.modele) return construirePersonnage(sp);
  const p = { sp, type: 'images', pret: false, arret: {}, animations: {}, teintes: new Map() };
  let attendus = 0;
  let charges = 0;
  const charger = (url) => {
    const img = new Image();
    attendus++;
    img.onload = () => {
      if (++charges === attendus) {
        p.finir?.();
        p.pret = true;
      }
    };
    img.src = assetUrl(url);
    return img;
  };
  if (sp.profil) {
    // Vue de profil : une seule direction (vers la droite), retournée pour la gauche.
    const k = sp.echelle ?? 1;
    p.arret = sp.sansArret ? null : charger(`${sp.dossier}/arret.png`);
    for (const [nom, a] of Object.entries(sp.animations)) p.animations[nom] = Array.from({ length: a.images }, (_, n) => charger(`${sp.dossier}/${a.dossier}/frame_${String(n).padStart(3, '0')}.png`));
    // Une fois tout chargé : mise à l'échelle (pixels doublés, ou réduits sans
    // flou) et ancres recalculées ; sans image d'arrêt, la 1ʳᵉ du repos.
    p.finir = () => {
      if (k !== 1) {
        const taille = (img) => {
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
          if (k < 1) return reduire(c, k);
          const g = document.createElement('canvas');
          g.width = img.width * k;
          g.height = img.height * k;
          const cg = g.getContext('2d');
          cg.imageSmoothingEnabled = false;
          cg.drawImage(c, 0, 0, g.width, g.height);
          return g;
        };
        for (const nom in p.animations) p.animations[nom] = p.animations[nom].map(taille);
        if (p.arret) p.arret = taille(p.arret);
        const a = (v) => v && v.map((x) => Math.round(x * k));
        p.sp = { ...sp, ancreArret: a(sp.ancreArret), ancreAnimation: a(sp.ancreAnimation), animations: Object.fromEntries(Object.entries(sp.animations).map(([n, an]) => [n, { ...an, ancre: a(an.ancre) }])) };
      }
      if (!p.arret) p.arret = p.animations.repos?.[0];
    };
    return p;
  }
  for (const d of DIRECTIONS) p.arret[d] = charger(`${sp.dossier}/rotations/${d}.png`);
  for (const [nom, a] of Object.entries(sp.animations)) {
    p.animations[nom] = {};
    for (const d of DIRECTIONS) p.animations[nom][d] = Array.from({ length: a.images }, (_, k) => charger(`${sp.dossier}/${a.dossier}/${d}/frame_${String(k).padStart(3, '0')}.png`));
  }
  return p;
}

// Réduit une image de pixel art d'un facteur k (entre 0,5 et 1) sans flou ni
// pixels inégaux : chaque pixel d'arrivée couvre 1 ou 2 pixels de départ par
// côté, et l'on garde celui qui tranche le plus avec son voisinage (à égalité,
// le plus sombre). Les contours et les petits détails, comme les yeux, restent.
export function reduire(source, k) {
  const W = source.width;
  const H = source.height;
  const w = Math.ceil(W * k);
  const h = Math.ceil(H * k);
  const s = source.getContext('2d').getImageData(0, 0, W, H).data;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const sortie = g.createImageData(w, h);
  const o = sortie.data;
  const debut = (t, n) => Math.min(n - 1, Math.floor(t / k));
  const fin = (t, n) => Math.min(n, Math.max(debut(t, n) + 1, Math.floor((t + 1) / k)));
  for (let y = 0; y < h; y++) {
    const y0 = debut(y, H);
    const y1 = fin(y, H);
    for (let x = 0; x < w; x++) {
      const x0 = debut(x, W);
      const x1 = fin(x, W);
      // Couleur moyenne du voisinage (le bloc élargi d'un pixel), pixels visibles seulement
      let n = 0;
      let mr = 0;
      let mv = 0;
      let mb = 0;
      for (let yy = Math.max(0, y0 - 1); yy < Math.min(H, y1 + 1); yy++) {
        for (let xx = Math.max(0, x0 - 1); xx < Math.min(W, x1 + 1); xx++) {
          const i = (yy * W + xx) * 4;
          if (s[i + 3] <= 20) continue;
          n++;
          mr += s[i];
          mv += s[i + 1];
          mb += s[i + 2];
        }
      }
      let choisi = -1;
      let meilleur = -1;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * W + xx) * 4;
          if (s[i + 3] <= 20) continue;
          const ecart = (s[i] - mr / n) ** 2 + (s[i + 1] - mv / n) ** 2 + (s[i + 2] - mb / n) ** 2;
          const score = ecart + (765 - s[i] - s[i + 1] - s[i + 2]) * 1e-3;
          if (score > meilleur) {
            meilleur = score;
            choisi = i;
          }
        }
      }
      if (choisi < 0) continue;
      const j = (y * w + x) * 4;
      for (let q = 0; q < 4; q++) o[j + q] = s[choisi + q];
    }
  }
  g.putImageData(sortie, 0, 0);
  return c;
}

// Ennemis dessinés avec des planches d'images (champ `sprite` dans l'univers) :
// chaque planche est une ligne d'images carrées, personnage tourné vers la
// gauche. On découpe chaque image en petite toile, plus sa version retournée
// (vers la droite). Tant que les images ne sont pas chargées, l'ennemi reste une boule.
function chargerEnnemis() {
  const tous = {};
  for (const [type, u] of Object.entries(U.ennemis)) {
    const sp = u.sprite;
    if (!sp) continue;
    // Avec `echelle` (< 1), les images sont réduites au chargement ; tailles et
    // ancre suivent.
    const k = sp.echelle ?? 1;
    // Cases carrées (taille) ou rectangulaires ([largeur, hauteur]) ; images
    // tournées vers la gauche, sauf `regard: 'droite'`.
    const [CL, CH] = Array.isArray(sp.taille) ? sp.taille : [sp.taille, sp.taille];
    const s = { sp, pret: false, anims: {}, taille: Math.ceil(CL * k), hautCase: Math.ceil(CH * k), ancre: sp.ancre.map((v) => Math.round(v * k)), hauteur: Math.round(sp.hauteur * k), ombre: sp.ombre ?? Math.round(9 * k) };
    const noms = Object.keys(sp.animations);
    let charges = 0;
    for (const nom of noms) {
      const a = sp.animations[nom];
      const img = new Image();
      img.onload = () => {
        const gauche = [];
        const droite = [];
        for (let n = 0; n < a.images; n++) {
          let g = document.createElement('canvas');
          g.width = CL;
          g.height = CH;
          g.getContext('2d', { willReadFrequently: true }).drawImage(img, n * CL, 0, CL, CH, 0, 0, CL, CH);
          if (k !== 1) g = reduire(g, k);
          const d = document.createElement('canvas');
          d.width = s.taille;
          d.height = s.hautCase;
          const cd = d.getContext('2d');
          cd.translate(s.taille, 0);
          cd.scale(-1, 1);
          cd.drawImage(g, 0, 0);
          gauche.push(g);
          droite.push(d);
        }
        s.anims[nom] = sp.regard === 'droite' ? { gauche: droite, droite: gauche } : { gauche, droite };
        if (++charges === noms.length) s.pret = true;
      };
      img.src = assetUrl(`${sp.dossier}/${a.fichier}`);
    }
    tous[type] = s;
  }
  return tous;
}

// ---------- Formes en pixels ----------
// Un disque (ou une ellipse) = une pile de lignes horizontales ; on regroupe
// les lignes de même largeur en un seul rectangle.
const tablesRuns = new Map();
function runs(rx, ry) {
  const cle = rx * 1000 + ry;
  let t = tablesRuns.get(cle);
  if (t) return t;
  t = [];
  for (let dy = -ry; dy <= ry; dy++) {
    const k = 1 - (dy / (ry + 0.5)) ** 2;
    const w = Math.floor((rx + 0.5) * Math.sqrt(Math.max(0, k)));
    const der = t[t.length - 1];
    if (der && der[2] === w) der[1]++;
    else t.push([dy, 1, w]);
  }
  tablesRuns.set(cle, t);
  return t;
}
// Losange (gemmes) : demi-hauteur s.
const tablesLosange = new Map();
function runsLosange(s) {
  let t = tablesLosange.get(s);
  if (t) return t;
  t = [];
  for (let dy = -s; dy <= s; dy++) {
    const w = Math.floor((s - Math.abs(dy)) * 0.7 + 0.5);
    const der = t[t.length - 1];
    if (der && der[2] === w) der[1]++;
    else t.push([dy, 1, w]);
  }
  tablesLosange.set(s, t);
  return t;
}

// Carte au sol (bonus Joker), lisible de loin : carte blanche, sa valeur en
// haut à gauche et un grand symbole, rouge (♥ ♦) ou noir (♣ ♠).
const GLYPHES_RANG = {
  2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'], 6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'], 10: ['#.###', '#.#.#', '#.#.#', '#.#.#', '#.###'],
  11: ['..#', '..#', '..#', '#.#', '###'], 12: ['.#.', '#.#', '#.#', '##.', '.##'], 13: ['#.#', '##.', '#..', '##.', '#.#'], 14: ['.#.', '#.#', '###', '#.#', '#.#'],
};
const GLYPHES_COULEUR = [
  ['..###..', '..###..', '##.#.##', '#######', '##.#.##', '...#...', '..###..'], // ♣
  ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...', '.......'], // ♥
  ['...#...', '..###..', '.#####.', '#######', '#######', '...#...', '..###..'], // ♠
  ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'], // ♦
];
function dessinCarte(rang, couleur) {
  const L = 13;
  const H = 18;
  const g = Array.from({ length: H }, (_, y) => Array.from({ length: L }, (_, x) => (x === 0 || y === 0 || x === L - 1 || y === H - 1 ? 'K' : x === L - 2 || y === H - 2 ? 'G' : 'W')));
  // coins arrondis
  for (const [x, y] of [[0, 0], [L - 1, 0], [0, H - 1], [L - 1, H - 1]]) g[y][x] = '.';
  for (const [x, y] of [[1, 1], [L - 2, 1], [1, H - 2], [L - 2, H - 2]]) g[y][x] = 'K';
  const poser = (motif, ox, oy) => motif.forEach((l, y) => [...l].forEach((c, x) => c === '#' && (g[oy + y][ox + x] = 'S')));
  poser(GLYPHES_RANG[rang], 2, 2);
  poser(GLYPHES_COULEUR[couleur], 3, 9);
  return g.map((l) => l.join(''));
}

export function creerRendu(canvas) {
  const ecranCtx = canvas.getContext('2d', { alpha: false });
  const basse = document.createElement('canvas');
  // Avec alpha : il porte les ombres jusqu'au shader de lumière (voir ombres.js).
  const ctx = basse.getContext('2d');
  // l, h : fenêtre (px CSS) ; f : pixels d'écran par pixel du jeu ; bl, bh :
  // taille de la toile basse ; px : pixels du jeu par px CSS ; z : pixels du
  // jeu par unité du monde ; ox, oy : où tombe l'origine du monde sur la toile.
  const r = { l: 1, h: 1, dpr: 1, zoom: 1, f: 1, vue: 1, ech: 1, fx: 0, fy: 0, avanceX: 0, avanceY: 0, bl: 1, bh: 1, px: 1, z: 1, ox: 0, oy: 0, jx: 0, camX: null, camY: null, cameraJoueur: null, camKickX: 0, camKickY: 0, camKickCibleX: 0, camKickCibleY: 0, vitesseJoueur: null, poussiereVirage: 0, particules: [], dashParticuleTemps: 0, dashChargesPrecedentes: null, nombres: [], traces: [], cadavres: [], eclats: [], enchant: 0, etincelle: 0, lucioles: [], feuilles: [], explosions: [], gel: 0, depuisGel: 9, nuit: 0, temps: 0, debris: [], coffresOuverts: [], poussieres: [], roule: false, bouffee: 0, secousse: 0, rougeur: 0, eclat: 0 };
  // Tous les personnages jouables sont chargés d'avance ; `perso` est celui de la partie.
  const persos = Object.fromEntries(Object.entries(U.personnages || {}).map(([id, u]) => [id, chargerPersonnage(u.sprite)]));
  // Couleurs d'armure du chevalier (U.joueur.couleurs) : le même sprite, chargé depuis un autre dossier.
  const armures = Object.fromEntries(Object.entries(U.joueur.couleurs || {}).map(([id, c]) => [id, chargerPersonnage({ ...U.joueur.sprite, dossier: c.dossier })]));
  let perso = persos.acier || chargerPersonnage(U.joueur.sprite);
  let persoId = 'acier';
  const persoDe = (id) => (id === 'acier' && armures[options.armure]) || persos[id] || perso;
  const spritesEnnemis = chargerEnnemis();
  const silhouettes = new WeakMap();
  // Réglages du joueur (écran Paramètres)
  const options = { secousses: true, nombres: true, lumieres: true, relief: true, effets: true };
  // Relief des sprites (src/rendu/relief.js) : ombres portées, contour teinté,
  // lumière de bord, pieds assombris. `enRelief` : l'image à dessiner.
  const relief = creerRelief(U.relief);
  const enRelief = (img, miroir = false, l = 0, h = 0) => (options.relief && img ? relief.eclairee(img, miroir, l, h) : img);
  // Ombres au sol de tout le monde (src/rendu/ombres.js), rendues comme celles des nuages.
  const ombres = creerOmbres(runs);
  let vignette = null;
  let motifSol = null;
  const images = new Map();
  const bitmaps = new Map();
  const teintesEnnemis = {};

  function redim() {
    r.dpr = Math.min(window.devicePixelRatio || 1, 2);
    r.l = window.innerWidth;
    r.h = window.innerHeight;
    canvas.width = Math.round(r.l * r.dpr);
    canvas.height = Math.round(r.h * r.dpr);
    // L'écran ne montre jamais plus que VUE : on zoome pour remplir la fenêtre.
    r.zoom = Math.max(r.l / VUE.largeur, r.h / VUE.hauteur);
    // Taille d'un pixel du jeu (U.pixel unités du monde), arrondie à un
    // nombre entier de pixels d'écran (sinon les pixels seraient inégaux).
    r.f = Math.max(1, Math.round((U.pixel ?? 1.7) * r.zoom * r.dpr));
    r.px = r.dpr / r.f;
    r.z = r.zoom * r.px;
    ajusterToile();
  }

  // Taille de la toile basse pour le dézoom en cours (r.vue, 1 = normal) :
  // les sprites gardent leur taille en pixels du jeu, c'est la toile qui montre
  // plus de monde ; elle est ensuite agrandie de r.ech = r.f / r.vue pixels
  // d'écran par pixel du jeu. MARGE : pixels en plus sur chaque bord, pour
  // pouvoir la décaler d'une fraction de pixel (caméra fluide, voir dessiner).
  const MARGE = 2;
  function ajusterToile() {
    r.ech = r.f / r.vue;
    const bl = Math.ceil(canvas.width / r.ech) + 2 * MARGE;
    const bh = Math.ceil(canvas.height / r.ech) + 2 * MARGE;
    if (bl === r.bl && bh === r.bh) return;
    r.bl = bl;
    r.bh = bh;
    basse.width = bl;
    basse.height = bh;
    vignette = null;
  }
  // Toile intermédiaire du dézoom : la toile basse agrandie d'un nombre entier
  // de fois (pixels nets), puis réduite en lissant jusqu'à r.ech (« sharp
  // bilinear ») : les pixels restent égaux même quand r.ech n'est pas entier.
  const inter = document.createElement('canvas');
  const interCtx = inter.getContext('2d', { alpha: false });
  window.addEventListener('resize', redim);
  redim();

  function image(url) {
    let img = images.get(url);
    if (!img) {
      img = new Image();
      img.src = assetUrl(url);
      images.set(url, img);
    }
    return img.complete && img.naturalWidth ? img : null;
  }
  // Contour d'un pixel (U.contourJouable, celui du héros) autour d'une image,
  // case par case (planches de `l` × `h`) : posé sur les pixels transparents qui
  // touchent (haut, bas, gauche, droite) un pixel opaque de la même case. Une
  // image dont le bord est déjà sombre à plus de 60 % est rendue telle quelle
  // (sinon le trait serait double). Calculé une fois par image.
  const contournees = new WeakMap();
  function avecContour(img, l = 0, h = 0) {
    if (!img) return null;
    let c = contournees.get(img);
    if (c) return c;
    const W = img.naturalWidth || img.width;
    const H = img.naturalHeight || img.height;
    l ||= W;
    h ||= H;
    c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H);
    const p = d.data;
    const opaque = (x, y) => p[(y * W + x) * 4 + 3] >= 128;
    const voisins = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const dedans = (x, y, x0, y0) => x >= x0 && y >= y0 && x < x0 + l && y < y0 + h;
    let bord = 0;
    let sombre = 0;
    const ajouts = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const x0 = x - (x % l);
        const y0 = y - (y % h);
        if (opaque(x, y)) {
          if (!voisins.some(([dx, dy]) => !dedans(x + dx, y + dy, x0, y0) || !opaque(x + dx, y + dy))) continue;
          bord++;
          const i = (y * W + x) * 4;
          if (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2] < 45) sombre++;
        } else if (voisins.some(([dx, dy]) => dedans(x + dx, y + dy, x0, y0) && opaque(x + dx, y + dy))) ajouts.push(y * W + x);
      }
    }
    if (bord && sombre / bord > 0.6) {
      contournees.set(img, img);
      return img;
    }
    const [R, V, B] = versRvb(U.contourJouable ?? '#1a0e13');
    for (const k of ajouts) {
      p[k * 4] = R;
      p[k * 4 + 1] = V;
      p[k * 4 + 2] = B;
      p[k * 4 + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    contournees.set(img, c);
    return c;
  }

  // Barre Pixel UI pack 3 : on découpe la première image de la rangée du haut
  // de 06.png (le cadre complet à cinq losanges) et on la teinte. Les losanges
  // remplis du pack sont clairs, les vides sombres : on teinte les clairs à la
  // couleur de charge, et on garde les sombres (vides) tels quels.
  const barresTeintees = new Map();
  function barreDashTeintee(img, remplis, couleur) {
    const cle = `${remplis}|${couleur}`;
    let c = barresTeintees.get(cle);
    if (!c) {
      c = document.createElement('canvas');
      c.width = 32;
      c.height = 16;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, 32, 16, 0, 0, 32, 16);
      const d = g.getImageData(0, 0, 32, 16);
      const p = d.data;
      const rvb = versRvb(couleur);
      // Les cinq losanges sont centrés sur les colonnes x ≈ 12,16,20,24,28
      // (après les bordurures). On garde les losanges de rang < remplis clairs,
      // les autres sombres : on ne touche qu'aux losanges alignés sur les
      // cellules du pack.
      const cellules = [11, 15, 19, 23, 27];
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 32; x++) {
          const i = (y * 32 + x) * 4;
          const a = p[i + 3];
          if (!a) continue;
          const clair = p[i] > 200 && p[i + 1] > 200 && p[i + 2] > 200;
          const sombre = p[i] < 45 && p[i + 1] < 45 && p[i + 2] < 45;
          if (!clair || sombre) continue;
          // C'est un pixel clair ; est-ce dans un losange de cellule ?
          const cx = cellules.findIndex((c0) => Math.abs(x - c0) <= 3);
          if (cx < 0) continue;
          p[i] = rvb[0];
          p[i + 1] = rvb[1];
          p[i + 2] = rvb[2];
          if (cx >= remplis) {
            p[i] = Math.round(p[i] * 0.3);
            p[i + 1] = Math.round(p[i + 1] * 0.3);
            p[i + 2] = Math.round(p[i + 2] * 0.3);
          }
        }
      }
      g.putImageData(d, 0, 0);
      barresTeintees.set(cle, c);
    }
    return c;
  }
  function petit(nom, palette, cle = nom, variante = null) {
    let c = bitmaps.get(cle);
    if (!c) {
      c = bitmap(variante ?? DESSINS[nom], palette);
      bitmaps.set(cle, c);
    }
    return c;
  }

  // Passage du monde aux pixels de la toile basse.
  const X = (x) => Math.round(x * r.z + r.ox);
  const Y = (y) => Math.round(y * r.z + r.oy);
  // Force du flash blanc d'un ennemi touché : 1 (pleine) au début, puis `reste`.
  const FC = U.flashCoup;
  const forceFlash = (e) => (e.flash <= 0 ? 0 : e.flash > FLASH_COUP - FC.plein ? 1 : FC.reste);
  // Fantôme : opacité selon son cycle (mécanique : e.ts, TYPES.fantome.spectre).
  // Il s'efface en `fondu` s jusqu'à `min`, et revient de même juste avant de
  // redevenir tangible : le joueur voit venir le moment où il peut frapper.
  const opacite = (e) => {
    const s = TYPES[e.type].spectre;
    if (!s || e.ts === undefined) return 1;
    const { min, fondu } = U.ennemis[e.type].spectre;
    const fin = s.visible + s.cache;
    const part = e.ts < s.visible ? 1 - (e.ts - (s.visible - fondu)) / fondu : (e.ts - (fin - fondu)) / fondu;
    return min + (1 - min) * Math.max(0, Math.min(1, part));
  };
  const L = (u) => Math.max(1, Math.round(u * r.z));
  const pixels = () => ctx.setTransform(1, 0, 0, 1, 0, 0);
  const disque = (cx, cy, R) => {
    for (const [dy, h, w] of runs(R, R)) ctx.rect(cx - w, cy + dy, 2 * w + 1, h);
  };
  const losange = (cx, cy, s) => {
    for (const [dy, h, w] of runsLosange(s)) ctx.rect(cx - w, cy + dy, 2 * w + 1, h);
  };
  // Trait épais en pixels (e : épaisseur), de (x0, y0) à (x1, y1).
  const trait = (x0, y0, x1, y1, e) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))) || 1;
    const d = Math.floor(e / 2);
    if (Math.abs(dx) >= Math.abs(dy)) for (let i = 0; i <= n; i++) ctx.rect(Math.round(x0 + (dx * i) / n), Math.round(y0 + (dy * i) / n) - d, 1, e);
    else for (let i = 0; i <= n; i++) ctx.rect(Math.round(x0 + (dx * i) / n) - d, Math.round(y0 + (dy * i) / n), e, 1);
  };
  // Cercle en pixels (contour), éventuellement en pointillés ou en arc.
  const anneau = (cx, cy, R, e = 1, { debut = 0, fin = TAU, tiret = 0, trou = 0, decalage = 0 } = {}) => {
    const n = Math.max(8, Math.ceil((fin - debut) * R * 1.2));
    const d = Math.floor(e / 2);
    for (let i = 0; i <= n; i++) {
      const a = debut + ((fin - debut) * i) / n;
      if (tiret && ((a * R + decalage) % (tiret + trou) + tiret + trou) % (tiret + trou) > tiret) continue;
      ctx.rect(Math.round(cx + Math.cos(a) * R) - d, Math.round(cy + Math.sin(a) * R) - d, e, e);
    }
  };
  const remplir = (couleur, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = couleur;
    ctx.fill();
    ctx.globalAlpha = 1;
  };

  // Ennemi en images : ses pieds tombent sous le bas de son cercle de collision,
  // comme le chevalier, pour que le corps couvre à peu près la zone qui touche.
  const decalagePied = (s, pr) => Math.max(Math.round(s.hauteur * 0.27), pr - 1);

  // Styles des chiffres de dégâts (police pixel à sa taille native).
  const STYLES = {
    // Dessinés sur l'écran final, en pleine résolution. `echelle` : taille d'un
    // pixel de la police (Jersey 10, grille de 10) en pixels du jeu ; toujours
    // arrondie à un nombre entier de pixels d'écran, sinon la police devient floue.
    // `saut` : en plus à l'apparition (en pixels d'écran par pixel de police) ;
    // `tremble` : en pixels du jeu.
    normal: { echelle: 1.5, couleur: U.texte, saut: 2 },
    crit: { echelle: 2, couleur: '#f5b83d', saut: 2 },
    fatal: { echelle: 2.5, couleur: '#ff4d6d', saut: 3, tremble: 1 },
  };

  // Gel d'impact (U.gelImpact) : main.js arrête la simulation tant que r.gel > 0.
  const geler = (duree) => {
    if (!duree || r.depuisGel < U.gelImpact.repos) return;
    r.gel = Math.max(r.gel, duree);
    r.depuisGel = 0;
  };
  function evenements(liste) {
    const G = U.gelImpact;
    for (const ev of liste) {
      if (ev.type === 'teleport') {
        // Passage d'un portail : la caméra saute avec le joueur.
        r.camX = null;
        r.avanceX = r.avanceY = 0;
      }
      if (G) {
        if (ev.type === 'degat' && ev.fatal) geler(G.fatal);
        else if (ev.type === 'mort' && TYPES[ev.ennemi].chef) geler(G.chef);
        else if (ev.type === 'mort' && ev.elite) geler(G.elite);
        else if (ev.type === 'coupChef') geler(G.coupChef);
        else if (ev.type === 'bombe') geler(G.bombe);
        else if (ev.type === 'blesse' && ev.montant > 3) geler(G.blesse);
      }
      if (ev.type === 'tiret') {
        const force = MOUVEMENT.camera.chocTiret * (ev.mega ? 1.7 : 1);
        r.camKickCibleX = (ev.dx || 0) * force;
        r.camKickCibleY = (ev.dy || 0) * force;
        if (ev.mega) {
          r.secousse = Math.max(r.secousse, 7);
          r.eclat = Math.max(r.eclat, 0.35);
        }
      }
      switch (ev.type) {
        case 'degat':
          if (!options.nombres) break;
          // 40 chiffres à la fois au plus (60 pour les critiques) : au-delà, ils
          // s'empilaient en colonnes illisibles par-dessus l'action.
          if (r.nombres.length < (ev.crit ? 60 : 40) || ev.fatal) r.nombres.push({ x: ev.x + alea(-6, 6), y: ev.y, texte: String(Math.round(ev.valeur)), style: ev.fatal ? 'fatal' : ev.crit ? 'crit' : 'normal', vie: ev.fatal ? 0.9 : 0.55, vieMax: ev.fatal ? 0.9 : 0.55 });
          break;
        case 'mort': {
          const c = U.ennemis[ev.ennemi].couleur;
          const n = ev.elite ? 18 : TYPES[ev.ennemi].chef ? 40 : 5;
          for (let k = 0; k < n && r.particules.length < 600; k++) {
            const a = Math.random() * TAU;
            const s = alea(60, 180) * (ev.r / 12) ** 0.5;
            const vie = alea(0.25, 0.5);
            r.particules.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: alea(2, 4) * Math.sqrt(ev.r / 12), vie, vieMax: vie, c });
          }
          if (ev.elite || TYPES[ev.ennemi].chef) r.secousse = Math.max(r.secousse, 7);
          // Ennemi avec une animation de mort : il s'effondre et reste un instant au sol.
          const s = spritesEnnemis[ev.ennemi];
          if (!s?.pret && r.eclats.length < 60) r.eclats.push({ x: ev.x, y: ev.y, r: ev.r, t: 0 });
          if (s?.pret && s.anims.mort && r.cadavres.length < 60) {
            r.cadavres.push({ x: ev.x, y: ev.y, type: ev.ennemi, t: 0, droite: ev.lx !== undefined ? ev.lx > 0 : r.jx > ev.x, pied: decalagePied(s, Math.max(2, Math.round(ev.r * r.z))) });
          }
          break;
        }
        case 'blesse':
          r.rougeur = Math.min(0.45, r.rougeur + 0.08);
          r.secousse = Math.max(r.secousse, ev.montant > 3 ? 5 : 2);
          break;
        case 'niveau':
          r.eclat = 0.35;
          break;
        case 'combo':
        case 'coffre':
          r.secousse = Math.max(r.secousse, 6);
          r.eclat = 0.5;
          break;
        case 'annonce':
          if (ev.fort) r.secousse = Math.max(r.secousse, 9);
          break;
        case 'bombe':
        case 'renaissance':
          r.secousse = Math.max(r.secousse, 12);
          r.eclat = 0.9;
          break;
        case 'sanctuaire':
          r.eclat = 0.45;
          break;
        case 'fusil':
          r.secousse = Math.max(r.secousse, 4);
          break;
        case 'coupChef': {
          // Coups des gardiens : on sent la frappe (poussière, secousse).
          if (!U.poussiere) break;
          const P = U.poussiere;
          if (ev.zone === 'cercle') {
            r.secousse = Math.max(r.secousse, 11);
            souffler(P.frappe.centre, ev.x, ev.y + 2, 1, POUSSIERE_JOUEUR);
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * TAU + alea(-0.2, 0.2);
              const d = ev.rayon * alea(0.45, 0.75);
              souffler(P.frappe.couronne, ev.x + Math.cos(a) * d, ev.y + Math.sin(a) * d * 0.6, Math.cos(a), POUSSIERE_JOUEUR);
            }
          } else if (ev.zone === 'devant') {
            r.secousse = Math.max(r.secousse, 5);
            for (let k = 0; k < 3; k++) souffler(P.balayage.devant, ev.x + ev.face * ev.rayon * (0.35 + 0.25 * k), ev.y + alea(-10, 10), ev.face, POUSSIERE_JOUEUR);
          }
          break;
        }
        case 'coffreOuvert':
          if (r.coffresOuverts.length < 8) r.coffresOuverts.push({ x: ev.x, y: ev.y, sorte: ev.sorte, t: 0 });
          break;
        case 'casse': {
          // Le pot joue son animation de bris, ses débris restent un moment au sol.
          const pot = { x: ev.x, y: ev.y, ...variantePot(ev.t), t: 0 };
          if (r.debris.length < 40) r.debris.push(pot);
          const planche = U.cassable.planches[pot.couleur];
          for (let k = 0; k < 6 && r.particules.length < 600; k++) {
            const a = Math.random() * TAU;
            const s = alea(50, 130);
            const vie = alea(0.2, 0.35);
            r.particules.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: alea(1.5, 3), vie, vieMax: vie, c: k % 2 ? planche.clair : planche.couleur });
          }
          break;
        }
      }
    }
  }

  // ---------- Sol : dalles de pierre, en quinconce ----------
  function construireSol() {
    const s = U.sol;
    const W = 16;
    const H = 12;
    const c = document.createElement('canvas');
    c.width = W * 4;
    c.height = H * 4;
    const g = c.getContext('2d');
    let graine = 7;
    const hasard = () => {
      graine = (graine * 16807) % 2147483647;
      return graine / 2147483647;
    };
    g.fillStyle = s.joint;
    g.fillRect(0, 0, c.width, c.height);
    for (let ligne = 0; ligne < 4; ligne++) {
      const dec = ligne % 2 ? W / 2 : 0;
      for (let col = -1; col < 4; col++) {
        const x = col * W + dec;
        const y = ligne * H;
        g.fillStyle = s.variantes[Math.floor(hasard() * s.variantes.length)];
        g.fillRect(x + 1, y + 1, W - 1, H - 1);
        g.fillStyle = s.reflet;
        g.fillRect(x + 1, y + 1, W - 2, 1);
        g.fillRect(x + 1, y + 1, 1, H - 2);
        g.fillStyle = s.ombre;
        g.fillRect(x + 1, y + H - 1, W - 1, 1);
        g.fillRect(x + W - 1, y + 1, 1, H - 1);
        // quelques éclats et fissures
        g.fillStyle = s.joint;
        if (hasard() < 0.5) g.fillRect(x + 3 + Math.floor(hasard() * (W - 6)), y + 3 + Math.floor(hasard() * (H - 6)), 1, 1);
        if (hasard() < 0.25) {
          let fx = x + 4 + Math.floor(hasard() * (W - 8));
          let fy = y + 2;
          for (let k = 0; k < 4; k++) {
            g.fillRect(fx, fy, 1, 1);
            fx += hasard() < 0.5 ? 1 : 0;
            fy += 1;
          }
        }
      }
    }
    return ctx.createPattern(c, 'repeat');
  }

  // ---------- Sol en tuiles (U.sol.tuiles) : herbe, terre battue, herbe sombre ----------
  // Le sol est coupé en morceaux de MORCEAU × MORCEAU tuiles, dessinés une fois
  // dans une petite toile puis gardés (on oublie les moins récents au-delà de
  // MORCEAUX_MAX). Chaque tuile est tirée d'un hasard fixé par sa position.
  const MORCEAU = 16;
  const MORCEAUX_MAX = 48;
  const morceaux = new Map();
  // (le sol est posé à l'échelle réelle r.z : pixel du sol = unité du monde × r.z)
  const sol = U.sol.tuiles ? creerSol(U.sol, (x, y) => sansTerreClairiere(x / r.z, y / r.z)) : null; // quelles tuiles poser où (src/rendu/sol.js)

  // ---------- Vent dans l'herbe (U.sol.vent, src/rendu/vent.js) ----------
  // Les touffes (feuilles, fleurs : tuiles à fond transparent de la planche)
  // sont semées sur l'herbe pleine de chaque niveau et dessinées à chaque
  // image, penchées par le vent. Chaque touffe est découpée (ses pixels non
  // transparents)
  // puis redessinée d'avance dans toutes ses penchées : chaque pixel glisse
  // d'autant plus qu'il est haut dans la touffe (le pied ne bouge pas), arrondi
  // au pixel près. Une ligne de l'atlas par (touffe, retournée, lumière), une
  // colonne par penchée (−M à +M).
  const vent = U.sol.vent && sol ? creerVent(U.sol.vent) : null;
  let touffes = null;

  function preparerTouffes(planche) {
    const s = U.sol;
    const T = s.taille;
    const v = s.vent;
    const M = v.penchee;
    const L = T + 2 * M;
    const N = 2 * M + 1;
    const lire = document.createElement('canvas');
    lire.width = planche.naturalWidth;
    lire.height = planche.naturalHeight;
    const lg = lire.getContext('2d', { willReadFrequently: true });
    lg.drawImage(planche, 0, 0);
    // Les touffes de tous les niveaux à la suite : [colonne, ligne] ; pour
    // chaque niveau, [première, nombre] dans cette liste.
    const liste = [];
    const niveaux = s.niveaux.map((n) => {
      const debut = liste.length;
      if (n.touffes) for (let k = 0; k < n.touffes[2]; k++) liste.push([n.touffes[0] + (k % 16), n.touffes[1] + Math.floor(k / 16)]);
      return [debut, liste.length - debut];
    });
    const atlas = document.createElement('canvas');
    atlas.width = L * N;
    atlas.height = T * Math.max(1, liste.length) * 4;
    const ag = atlas.getContext('2d');
    const img = ag.createImageData(atlas.width, atlas.height);
    const pointes = v.pointes || [214, 226, 96]; // couleur vers laquelle tirent les pointes au soleil
    const sortes = [];
    liste.forEach(([col, lig], si) => {
      const d = lg.getImageData(col * T, lig * T, T, T).data;
      const px = [];
      let haut = T;
      let bas = 0;
      for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
          const i = (y * T + x) * 4;
          if (d[i + 3] < 128) continue;
          px.push([x, y, d[i], d[i + 1], d[i + 2]]);
          haut = Math.min(haut, y);
          bas = Math.max(bas, y);
        }
      }
      px.sort((a, b) => b[1] - a[1]); // du pied vers la pointe : les pointes passent devant
      sortes.push({ haut, bas });
      const h = Math.max(1, bas - haut);
      for (let miroir = 0; miroir < 2; miroir++) {
        for (let lum = 0; lum < 2; lum++) {
          const ligne = ((si * 2 + miroir) * 2 + lum) * T;
          for (let k = 0; k < N; k++) {
            for (const [x0, y, R, G, B] of px) {
              const x = miroir ? T - 1 - x0 : x0;
              const w = Math.pow((bas - y) / h, 1.2);
              const nx = x + M + Math.round((k - M) * w);
              const t = lum && w > 0.35 ? 0.45 : 0;
              const o = ((ligne + y) * atlas.width + k * L + nx) * 4;
              img.data[o] = R + (pointes[0] - R) * t;
              img.data[o + 1] = G + (pointes[1] - G) * t;
              img.data[o + 2] = B + (pointes[2] - B) * t;
              img.data[o + 3] = 255;
            }
          }
        }
      }
    });
    ag.putImageData(img, 0, 0);
    touffes = { atlas, sortes, L, N, M, T, niveaux };
  }

  // Touffe semée en (i, j) (tuile) sur l'herbe pleine d'un niveau (U.sol.niveaux :
  // `touffes` = [colonne, ligne, nombre] dans la planche, `semis` = chance par tuile).
  // Renvoie [x, y, pied, sorte, retournée] en pixels du sol (x, y : coin
  // haut-gauche de la tuile), ou null.
  function toufeDe(i, j, couches, gx, gy) {
    const n = sol.niveauPlein(couches);
    if (!n) return null;
    const niveau = U.sol.niveaux[n - 1];
    if (!niveau.touffes || hacher(i, j, 31) >= niveau.semis * sol.densite(i, j)) return null;
    const [premiere, nombre] = touffes.niveaux[n - 1];
    const sorte = premiere + Math.floor(hacher(i, j, 32) * nombre);
    const ox = Math.floor(hacher(i, j, 33) * 7) - 3;
    const oy = Math.floor(hacher(i, j, 34) * 7) - 3;
    return [gx + ox, gy + oy, 0, sorte, hacher(i, j, 35) < 0.5 ? 1 : 0];
  }

  function construireMorceau(mx, my, planche) {
    const s = U.sol;
    const T = s.taille;
    const c = document.createElement('canvas');
    c.width = c.height = MORCEAU * T;
    const g = c.getContext('2d');
    const tuiles = sol.carre(mx * MORCEAU, my * MORCEAU, MORCEAU);
    const herbe = [];
    for (let k = 0; k < tuiles.length; k++) {
      const dx = (k % MORCEAU) * T;
      const dy = Math.floor(k / MORCEAU) * T;
      const couches = tuiles[k];
      if (vent) {
        const t = toufeDe(mx * MORCEAU + (k % MORCEAU), my * MORCEAU + Math.floor(k / MORCEAU), couches, mx * MORCEAU * T + dx, my * MORCEAU * T + dy);
        if (t) {
          t[2] = t[1] + touffes.sortes[t[3]].bas;
          herbe.push(t);
        }
      }
      // Les couches de la case, l'une sur l'autre : [colonne, ligne, retournée]
      for (const [col, lig, miroir] of couches) {
        if (!miroir) {
          g.drawImage(planche, col * T, lig * T, T, T, dx, dy, T, T);
          continue;
        }
        g.setTransform(-1, 0, 0, 1, dx + T, dy);
        g.drawImage(planche, col * T, lig * T, T, T, 0, 0, T, T);
        g.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
    herbe.sort((a, b) => a[2] - b[2]); // de haut en bas : les touffes du bas passent devant
    return { c, herbe };
  }

  // Les touffes d'un morceau, penchées par le vent et écartées par les personnages.
  const pieds = [];
  const SANS_PIEDS = [];
  function dessinerHerbe(m, temps) {
    const { atlas, L, M, T } = touffes;
    for (const [x, y, pied, sorte, miroir] of m.herbe) {
      const sx = r.ox + x - M;
      const sy = r.oy + y;
      if (sx > r.bl || sy > r.bh || sx < -L || sy < -T) continue;
      if (dansMare(x + T / 2, y + T / 2)) continue; // pas de touffe dans l'eau
      const { penche, lumiere } = vent.pencher(x + T / 2, pied, temps, pieds);
      const k = Math.max(-M, Math.min(M, Math.round(penche))) + M;
      const ligne = ((sorte * 2 + miroir) * 2 + (lumiere ? 1 : 0)) * T;
      ctx.drawImage(atlas, k * L, ligne, L, T, sx, sy, L, T);
    }
  }

  // ---------- Mares (U.sol.mares) ----------
  // Le monde donne la partie infranchissable ; on l'entoure de `berge` pixels et
  // on l'arrondit à un nombre entier de tuiles (3 au moins), centré, en pixels du
  // sol. Berge : bloc 3 × 3 du pack (coins, bords) ; milieu : tuiles d'eau tirées
  // au hasard (fixé par la mare). Berge de terre s'il y a de la terre autour.
  const maresVues = []; // [x0, y0, x1, y1] en pixels du sol, pour écarter les touffes
  const maresListe = [];
  const dansMare = (x, y) => {
    for (const q of maresVues) if (x >= q[0] && x < q[2] && y >= q[1] && y < q[3]) return true;
    return false;
  };
  function dessinerMares(etat, planche) {
    maresVues.length = 0;
    const cfg = U.sol.mares;
    if (!cfg || !etat?.monde?.mares) return;
    const z = r.z;
    const T = U.sol.taille;
    maresDans(etat, -r.ox / z - 100, -r.oy / z - 100, (r.bl - r.ox) / z + 100, (r.bh - r.oy) / z + 100, maresListe);
    for (const M of maresListe) {
      const n = Math.max(3, Math.round(((M.x1 - M.x0) * z + 2 * cfg.berge) / T));
      const q = Math.max(3, Math.round(((M.y1 - M.y0) * z + 2 * cfg.berge) / T));
      const X = Math.round(((M.x0 + M.x1) / 2) * z - (n * T) / 2);
      const Y = Math.round(((M.y0 + M.y1) / 2) * z - (q * T) / 2);
      maresVues.push([X, Y, X + n * T, Y + q * T]);
      if (M.terre === undefined || M.z !== z) {
        // De la terre sous la berge ou juste autour ? (gardé tant que l'échelle ne change pas)
        M.z = z;
        M.terre = false;
        const i0 = Math.floor(X / T) - 1;
        const j0 = Math.floor(Y / T) - 1;
        for (let j = j0; j <= j0 + q + 2 && !M.terre; j++) for (let i = i0; i <= i0 + n + 2; i++) if (sol.terreBrute(i, j)) { M.terre = true; break; }
      }
      const b = M.terre ? cfg.bords.terre : cfg.bords.herbe;
      const graine = Math.floor(M.v * 1e6);
      for (let ky = 0; ky < q; ky++) {
        const dy = r.oy + Y + ky * T;
        if (dy > r.bh || dy < -T) continue;
        const by = ky === 0 ? 0 : ky === q - 1 ? 2 : 1;
        for (let kx = 0; kx < n; kx++) {
          const dx = r.ox + X + kx * T;
          if (dx > r.bl || dx < -T) continue;
          const bx = kx === 0 ? 0 : kx === n - 1 ? 2 : 1;
          let col = b[0] + bx;
          let lig = b[1] + by;
          if (bx === 1 && by === 1) [col, lig] = tirerTuile(cfg.eau, hacher(graine, kx, ky));
          ctx.drawImage(planche, col * T, lig * T, T, T, dx, dy, T, T);
        }
      }
    }
  }

  function dessinerSol(etat, temps) {
    const s = U.sol;
    pixels();
    if (!s.tuiles) {
      // Ancien sol : dalles de pierre en motif
      if (!motifSol) motifSol = construireSol();
      motifSol.setTransform(new DOMMatrix([1, 0, 0, 1, r.ox, r.oy]));
      ctx.fillStyle = motifSol;
      ctx.fillRect(0, 0, r.bl, r.bh);
      return;
    }
    const planche = image(s.tuiles);
    if (!planche) {
      ctx.fillStyle = s.couleur;
      ctx.fillRect(0, 0, r.bl, r.bh);
      return;
    }
    if (vent && !touffes) preparerTouffes(planche);
    const P = MORCEAU * s.taille;
    const mx0 = Math.floor(-r.ox / P);
    const mx1 = Math.floor((r.bl - r.ox) / P);
    const my0 = Math.floor(-r.oy / P);
    const my1 = Math.floor((r.bh - r.oy) / P);
    const vus = [];
    for (let my = my0; my <= my1; my++) {
      for (let mx = mx0; mx <= mx1; mx++) {
        const cle = `${mx},${my}`;
        let m = morceaux.get(cle);
        if (m) morceaux.delete(cle); // remis en dernier : le plus récent
        else m = construireMorceau(mx, my, planche);
        morceaux.set(cle, m);
        if (morceaux.size > MORCEAUX_MAX) morceaux.delete(morceaux.keys().next().value);
        ctx.drawImage(m.c, r.ox + mx * P, r.oy + my * P);
        vus.push(m);
      }
    }
    dessinerMares(etat, planche);
    if (!vent) return;
    // Pieds qui écartent l'herbe : le joueur et le gardien (en pixels du sol).
    const z = r.z;
    pieds.length = 0;
    const j = etat?.joueur;
    if (j) pieds.push(j.x * z, (j.y + 12) * z, 12);
    const chef = etat?.chef;
    if (chef) pieds.push(chef.x * z, (chef.y + chef.r) * z, chef.r * z * 1.3);
    for (const m of vus) dessinerHerbe(m, temps);
  }

  // ---------- Lumière (U.lumiere, src/rendu/lumiere.js) ----------
  // On rassemble les lumières visibles (les plus importantes d'abord, au plus
  // MAX_LUMIERES), puis la carte graphique éclaire la petite toile, qu'on
  // recopie à sa place. `?heure=20` dans l'adresse fixe l'heure (minutes) pour essayer.
  const lumiere = U.lumiere ? creerLumiere() : { pret: false };
  const lums = new Float32Array(MAX_LUMIERES * 4);
  const couls = new Float32Array(MAX_LUMIERES * 3);
  const rvb01 = new Map();
  const couleur01 = (hex) => {
    let c = rvb01.get(hex);
    if (!c) rvb01.set(hex, (c = versRvb(hex).map((v) => v / 255)));
    return c;
  };
  const heureForcee = (() => {
    const h = new URLSearchParams(location.search).get('heure');
    return h === null ? null : Number(h) * 60;
  })();
  // Post-traitement (U.post) : bloom, étalonnage, vignette. ?post=0 le coupe.
  const P = U.post;
  const postCoupe = new URLSearchParams(location.search).get('post') === '0';
  const postDose = P && { ...P, bloom: { ...P.bloom }, etalonnage: { ...P.etalonnage } };
  const postActif = () => !!P && options.effets && !postCoupe && lumiere.pret && lumiere.post();
  const ciel = { ambiante: [1, 1, 1], gris: 0, nuit: 0, fond: [0, 0, 0], teinte: 0, halo: 0, flash: 0, origine: [0, 0], temps: 0, brume: 0, brumeCoul: [1, 1, 1], brumeEch: 100, brumeVit: [0, 0], nuages: 0, nuagesEch: 500, nuagesVit: [0, 0], ombres: 0, teinteOmbre: [1, 1, 1] };

  const FLASH_ECLAIR = new Set(['eclair', 'orage', 'joker', 'comete', 'rayonCeleste']);
  // Renvoie true si la passe WebGL a eu lieu (elle rend aussi les ombres) ;
  // sinon, les ombres restent à résoudre (voir dessiner).
  function eclairer(etat, visible, avecOmbres) {
    r.nuit = 0;
    if (!lumiere.pret) return false;
    const L = U.lumiere;
    const O = L.ombres;
    const t = heureForcee ?? etat.temps;
    // Lumières coupées (Paramètres) : plein jour, sans nuages ; les ombres
    // des objets passent quand même par le shader, pour garder leur rendu.
    const allume = options.lumieres;
    const amb = allume ? cielA(L.cycle, t) : [1, 1, 1, 0];
    const clarte = 0.3 * amb[0] + 0.55 * amb[1] + 0.15 * amb[2];
    const nuit = Math.max(0, Math.min(1, (1 - clarte) / 0.6));
    const nuages = allume && L.nuages;
    const effets = postActif();
    if (nuit <= 0.01 && clarte >= 0.99 && !nuages && !avecOmbres && !effets) return false; // plein jour, rien à ombrer
    r.nuit = nuit;
    const z = r.z;
    let n = 0;
    const ajouter = (x, y, rayon, coul, force) => {
      if (n >= MAX_LUMIERES || !visible(x, y, rayon)) return;
      lums[n * 4] = X(x);
      lums[n * 4 + 1] = Y(y);
      lums[n * 4 + 2] = rayon * z;
      lums[n * 4 + 3] = force;
      couls.set(coul, n * 3);
      n++;
    };
    let flash = 0;
    let arcs = 0;
    const j = etat.joueur;
    if (allume) {
    ajouter(j.x, j.y - 8, L.joueur.rayon, L.joueur.couleur, L.joueur.force);
    for (const f of etat.effets) {
      const k = f.vie / f.vieMax;
      if (f.type === 'eclair') {
        // Le flash de tout l'écran : armes de foudre et gros effets rares seulement.
        // Les arcs de l'Arc électrique, du Diamant et de la famille Foudre partent à
        // chaque coup ou presque : l'écran clignotait sans arrêt. Et 8 arcs
        // éclairés à la fois au plus.
        if (FLASH_ECLAIR.has(f.source)) flash = Math.max(flash, L.eclair.flash * k);
        if (arcs++ < 8) for (const p of f.points) ajouter(p.x, p.y, L.eclair.rayon, L.eclair.couleur, L.eclair.force * k);
      } else if (f.type === 'explosion') {
        ajouter(f.x, f.y, f.r * L.explosion.echelle, L.explosion.couleur, L.explosion.force * k);
      }
    }
    for (const s of etat.sanctuaires) {
      if (s.fait) continue;
      const c = couleur01(U.sanctuaires[s.type].couleur);
      if (s.type !== 'portail') {
        ajouter(s.x, s.y, L.sanctuaire.rayon, c, L.sanctuaire.force);
        continue;
      }
      // Portail : la lueur sort de l'anneau ; faible en charge, vive ouvert.
      const ouvert = s.ouvert > 0;
      const canal = s.canal ? Math.min(1, s.canal / PORTAIL.canal) : 0;
      const force = ouvert ? 1.1 + 0.15 * Math.sin(r.temps * 4) + 0.8 * canal : 0.35 + 0.5 * s.charge;
      ajouter(s.x, s.y - (U.portail.ancre[1] - U.portail.anneau[1]) / z, L.sanctuaire.rayon * (ouvert ? 1.3 + 0.4 * canal : 0.9), c, L.sanctuaire.force * force);
    }
    if (etat.zone) {
      ajouter(etat.zone.marchand.x, etat.zone.marchand.y - 20, 200, [1, 0.78, 0.5], 0.9); // lanterne du marchand
      // Le feu de camp : une lueur orange qui vacille
      const f = etat.zone.feu;
      if (f) ajouter(f.x, f.y - 14, 260 + 18 * Math.sin(r.temps * 7.3) + 10 * Math.sin(r.temps * 17.1), [1, 0.55, 0.22], 1.1 + 0.15 * Math.sin(r.temps * 11.7));
    }
    for (const o of etat.objets) {
      if (o.type === 'carte') ajouter(o.x, o.y, 30, [1, 0.97, 0.9], 0.6);
      else if (o.type === 'coffre' || o.type === 'petitCoffre') ajouter(o.x, o.y, L.coffre.rayon, L.coffre.couleur, L.coffre.force);
      else if (o.type === 'coffreLegendaire') ajouter(o.x, o.y, L.coffre.rayon, couleur01(U.objets.coffreLegendaire), L.coffre.force);
    }
    // Chaque coup qui porte jette un petit éclat de lumière (sinon, la nuit, le flash blanc virerait au gris)
    // Lueurs blanches des coups et des morts : une dizaine à la fois au plus. Une
    // aura qui touche 40 ennemis en faisait une grosse tache blanche qui cachait
    // le personnage (elles s'additionnent).
    let blancs = 0;
    const blanc = (x, y, rayon) => blancs++ < FC.lumiere.max && ajouter(x, y, rayon, [1, 1, 1], FC.lumiere.force);
    for (const c of r.cadavres) if (c.t < FC.mort) blanc(c.x, c.y, 26 * FC.lumiere.echelle);
    for (const c of r.eclats) blanc(c.x, c.y, c.r * FC.lumiere.echelle * 1.5);
    for (const e of etat.ennemis) if (e.flash > FLASH_COUP - FC.plein) blanc(e.x, e.y, e.r * FC.lumiere.echelle);
    if (L.lucioles) for (const l of r.lucioles) ajouter(l.x, l.y, L.lucioles.rayon, L.lucioles.lumiere, L.lucioles.force * l.b);
    const brille = (id) => !L.emetteurs || L.emetteurs.includes(id);
    for (const a of j.armes) if (!a.bloque && brille(a.id)) for (const p of a.positions) ajouter(p.x, p.y, L.orbe.rayon, couleur01(couleurSource(a.id)), L.orbe.force);
    for (const zn of etat.zones) if (brille(zn.source)) ajouter(zn.x, zn.y, zn.r * L.zone.echelle, couleur01(couleurSource(zn.source)), L.zone.force);
    for (const p of etat.projectiles) if (brille(p.source)) ajouter(p.x, p.y, L.tir.rayon, couleur01(couleurSource(p.source)), L.tir.force);
    for (const g of etat.gemmes) ajouter(g.x, g.y, g.rouge ? L.gemme.rayon * 2.5 : L.gemme.rayon, g.rouge ? U.gemmeRouge.lumiere : L.gemme.couleur, g.rouge ? L.gemme.force * 1.6 : L.gemme.force);
    }

    ciel.ambiante = amb.slice(0, 3);
    ciel.gris = amb[3];
    ciel.nuit = nuit;
    ciel.fond = L.fond.map((v) => v * nuit);
    ciel.teinte = L.teinte;
    ciel.halo = L.halo;
    ciel.flash = flash * nuit;
    ciel.origine[0] = r.ox;
    ciel.origine[1] = r.oy;
    ciel.temps = r.temps;
    ciel.brume = allume && L.brume ? L.brume.force * Math.max(0, nuit - 0.3) / 0.7 : 0;
    ciel.nuages = nuages ? L.nuages.force * (1 - nuit * 0.8) : 0;
    ciel.ombres = avecOmbres ? O.force * (1 - (1 - O.nuit) * nuit) : 0;
    ciel.teinteOmbre = O.teinte;
    if (nuages) {
      ciel.nuagesEch = L.nuages.echelle * z;
      ciel.nuagesVit = L.nuages.vitesse.map((v) => v * z);
    }
    if (L.brume) {
      ciel.brumeCoul = L.brume.couleur;
      ciel.brumeEch = L.brume.echelle * z;
      ciel.brumeVit = L.brume.vitesse.map((v) => v * z);
    }
    pixels();
    if (effets) {
      // La nuit : lueurs plus fortes, contraste plus doux (les ombres sont déjà sombres).
      postDose.bloom.force = P.bloom.force + (P.bloom.nuit - P.bloom.force) * nuit;
      postDose.etalonnage.contraste = P.etalonnage.contraste * (1 - (1 - (P.etalonnage.contrasteNuit ?? 1)) * nuit);
    }
    ctx.drawImage(lumiere.appliquer(basse, lums, couls, n, ciel, effets ? postDose : null), 0, 0);
    return true;
  }

  // Feuilles d'automne (U.feuilles) : elles se détachent des chênes et des
  // buissons visibles, tombent en virevoltant, poussées par les rafales, puis
  // restent un instant au sol. Position au sol (x, y) + hauteur h en pixels.
  function dessinerFeuilles(visible, dt) {
    const F = U.feuilles;
    if (!F) return;
    const l = r.feuilles;
    const z = r.z;
    if (dt > 0) {
      for (const o of decorVu) {
        const src = F.sources[o.sorte];
        if (!src || o.stade < 2 || l.length >= F.max) continue;
        const rafale = vent ? vent.rafale(o.x * z, o.y * z, r.temps) : 0;
        if (Math.random() > dt * F.parSeconde * (1 + 3 * rafale)) continue;
        l.push({ x: o.x + alea(-src[0], src[0]) / z, y: o.y + alea(-2, 6) / z, h: alea(src[1], src[2]), ph: alea(0, TAU), vh: alea(9, 15), c: F.couleurs[Math.floor(Math.random() * F.couleurs.length)], sol: 0 });
      }
    }
    pixels();
    let w = 0;
    for (const f of l) {
      if (dt > 0) {
        f.ph += dt * 4;
        if (f.h > 0) {
          const rafale = vent ? vent.rafale(f.x * z, f.y * z, r.temps) : 0;
          f.x += ((Math.sin(f.ph) * 10 + 6 + rafale * 50) * dt) / z;
          f.h = Math.max(0, f.h - f.vh * dt);
        } else f.sol += dt;
      }
      if (f.sol > 2.5) continue;
      l[w++] = f;
      if (!visible(f.x, f.y, 10)) continue;
      ctx.globalAlpha = f.sol > 2 ? (2.5 - f.sol) * 2 : 1;
      ctx.fillStyle = f.c;
      const x = X(f.x);
      const y = Y(f.y) - Math.round(f.h);
      // Elle virevolte : tantôt à plat, tantôt de profil
      if (f.h <= 0 || Math.sin(f.ph * 2) > 0) ctx.fillRect(x, y, 2, 1);
      else ctx.fillRect(x, y, 1, 2);
    }
    l.length = w;
    ctx.globalAlpha = 1;
  }

  // Lucioles (U.lumiere.lucioles) : seulement la nuit, autour de la caméra.
  const CAMERA_TERRASSE = 34; // assez pour passer sous la barre du haut de l'écran
  function dessinerLucioles(camX, camY, dt) {
    const c = U.lumiere?.lucioles;
    const lu = r.lucioles;
    if (!c || r.nuit < 0.35) {
      lu.length = 0;
      return;
    }
    const z = r.z;
    const dx = r.bl / 2 / z + 30;
    const dy = r.bh / 2 / z + 30;
    while (lu.length < c.nombre) lu.push({ x: camX + alea(-dx, dx), y: camY + alea(-dy, dy), vx: 0, vy: 0, ph: alea(0, TAU), v: alea(1, 2.2), b: 0 });
    const force = Math.min(1, (r.nuit - 0.35) / 0.3);
    pixels();
    ctx.fillStyle = c.couleur;
    for (const l of lu) {
      // Elles flânent : petite dérive au hasard, amortie
      l.vx = (l.vx + alea(-40, 40) * dt) * (1 - dt * 0.8);
      l.vy = (l.vy + alea(-40, 40) * dt) * (1 - dt * 0.8);
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      // Hors champ : elle réapparaît ailleurs dans le champ
      if (Math.abs(l.x - camX) > dx || Math.abs(l.y - camY) > dy) {
        l.x = camX + alea(-dx, dx);
        l.y = camY + alea(-dy, dy);
      }
      l.ph += l.v * dt;
      const s = Math.max(0, Math.sin(l.ph));
      l.b = s * s * force;
      if (l.b < 0.05) continue;
      const x = X(l.x);
      const y = Y(l.y);
      ctx.globalAlpha = l.b;
      ctx.fillRect(x, y, 1, 1);
      if (l.b > 0.5) {
        ctx.globalAlpha = (l.b - 0.5) * 0.9;
        ctx.fillRect(x - 1, y, 3, 1);
        ctx.fillRect(x, y - 1, 1, 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  function dessiner(etat, dt, temps) {
    r.temps = temps;
    r.dt = dt;
    const j = etat?.joueur;
    // En temps réel : pendant un menu (jeu en pause), la secousse s'éteint quand même
    const reel = Math.min(0.1, Math.max(0, temps - (r.tAvant ?? temps)));
    r.tAvant = temps;
    if (reel > 0) {
      r.secousse *= Math.exp(-12 * reel);
      if (r.secousse < 0.15) r.secousse = 0;
      r.rougeur *= Math.exp(-5 * reel);
      r.eclat *= Math.exp(-6 * reel);
      const retourChoc = Math.exp(-reel / MOUVEMENT.camera.retourChoc);
      const reponseChoc = 1 - Math.exp(-reel / MOUVEMENT.camera.reponseChoc);
      r.camKickCibleX *= retourChoc;
      r.camKickCibleY *= retourChoc;
      r.camKickX += (r.camKickCibleX - r.camKickX) * reponseChoc;
      r.camKickY += (r.camKickCibleY - r.camKickY) * reponseChoc;
    }
    // Dézoom : suit le temps de la partie, en douceur.
    const vue = etat ? echelleVue(etat.temps) : 1;
    if (Math.abs(vue - r.vue) > 1e-4) {
      r.vue += (vue - r.vue) * (reel > 0 ? 1 - Math.exp(-reel / 0.5) : 1);
      ajusterToile();
    }
    let avanceX = j ? j.vx * MOUVEMENT.camera.anticipation : 0;
    let avanceY = j ? j.vy * MOUVEMENT.camera.anticipation : 0;
    const avance = Math.hypot(avanceX, avanceY);
    if (avance > MOUVEMENT.camera.anticipationMax) {
      const ratio = MOUVEMENT.camera.anticipationMax / avance;
      avanceX *= ratio;
      avanceY *= ratio;
    }
    const dtCamera = Math.min(j ? dt : reel, MOUVEMENT.camera.pasMax);
    // L'anticipation est lissée à part : un dash ou un demi-tour ne tire plus
    // la caméra d'un coup, elle glisse vers sa nouvelle avance.
    if (dtCamera > 0) {
      const k = 1 - Math.exp(-dtCamera / MOUVEMENT.camera.lissageAnticipation);
      r.avanceX += (avanceX - r.avanceX) * k;
      r.avanceY += (avanceY - r.avanceY) * k;
    }
    const cibleX = j ? j.x + r.avanceX : temps * 22;
    let cibleY = j ? j.y + r.avanceY : temps * 9;
    // Dans la clairière, la caméra ne monte pas plus haut qu'un liseré de la
    // terrasse (CAMERA_TERRASSE px du jeu) au-dessus du mur : vue de trop
    // haut, on voyait bien que son sol n'était pas plus haut (Noah).
    if (etat?.zone && j) {
      const u = U.decor.mur;
      const haut = CLAIRIERE.y + CLAIRIERE.mur - (u.ancre[1] + CAMERA_TERRASSE) / r.z;
      cibleY = Math.max(cibleY, haut + (r.bh / 2 - MARGE) / r.z);
    }
    if (r.camX === null || r.camY === null || r.cameraJoueur !== !!j) {
      r.camX = cibleX;
      r.camY = cibleY;
      r.cameraJoueur = !!j;
    } else if (dtCamera > 0) {
      const lissage = 1 - Math.exp(-dtCamera / MOUVEMENT.camera.lissage);
      r.camX += (cibleX - r.camX) * lissage;
      r.camY += (cibleY - r.camY) * lissage;
    }
    const camX = r.camX;
    const camY = r.camY;
    const vueX = camX + r.camKickX;
    const vueY = camY + r.camKickY;
    r.jx = j ? j.x : camX;
    const z = r.z;
    const tremble = r.secousse && options.secousses;
    const sx = tremble ? Math.round(alea(-1, 1) * r.secousse * r.px) : 0;
    const sy = tremble ? Math.round(alea(-1, 1) * r.secousse * r.px) : 0;
    // Caméra au pixel d'écran près : le monde est dessiné au pixel du jeu près
    // (r.ox entier), et le reste (r.fx, entre 0 et 1) décale la toile entière
    // à l'affichage. Sans ça, la vue avançait par sauts d'un pixel du jeu (3 ou
    // 4 pixels d'écran) : saccadé quand la caméra glisse lentement.
    const ox = r.bl / 2 - vueX * z;
    const oy = r.bh / 2 - vueY * z;
    r.ox = Math.floor(ox) + sx;
    r.oy = Math.floor(oy) + sy;
    r.fx = ox - Math.floor(ox);
    r.fy = oy - Math.floor(oy);
    const x0 = vueX - r.bl / 2 / z - 40;
    const x1 = vueX + r.bl / 2 / z + 40;
    const y0 = vueY - r.bh / 2 / z - 40;
    const y1 = vueY + r.bh / 2 / z + 40;
    const visible = (x, y, m) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;

    ctx.imageSmoothingEnabled = false;
    dessinerSol(etat, temps);
    let avecOmbres = false;
    if (etat) {
      trouverDecor(etat, { x0, y0, x1, y1 });
      const ennemis = preparerEnnemis(etat, visible, temps, dt);
      const objets = listerObjets(etat, visible, temps, dt);
      // Toutes les ombres d'un coup, sur le sol nu : ce qui vient ensuite les cache.
      avecOmbres = dessinerOmbres(etat, visible, ennemis, objets, temps);
      dessinerZones(etat, visible, temps);
      dessinerRuees(etat, temps);
      dessinerSanctuaires(etat, visible, temps);
      dessinerCassables(etat, visible, dt);
      dessinerCadavres(visible, dt);
      dessinerGemmes(etat, visible, temps);
      dessinerObjets(objets);
      dessinerPoussieres(visible, dt);
      dessinerSousEnnemis(ennemis, temps);
      dessinerParProfondeur(etat, ennemis, temps, dt);
      dessinerEclats(visible, dt);
      dessinerExplosions(visible, dt);
      dessinerTirsEnnemis(etat, visible);
      dessinerArmes(etat, visible, temps);
      dessinerEffets(etat);
      dessinerParticules(dt);
      dessinerFeuilles(visible, dt);
      // Sans la passe WebGL, les ombres creusées dans l'alpha sont bouchées d'une couleur unie.
      if (!eclairer(etat, visible, avecOmbres) && avecOmbres) ombres.resoudre(ctx, U.lumiere.ombres.secours);
      dessinerLucioles(camX, camY, dt);

      // Écran : rougeur quand on prend des coups, éclat aux moments forts, flèches.
      pixels();
      if (r.rougeur > 0.01) {
        if (!vignette) {
          const c = document.createElement('canvas');
          c.width = Math.ceil(r.bl / 4);
          c.height = Math.ceil(r.bh / 4);
          const g = c.getContext('2d');
          const grad = g.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.3, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.7);
          grad.addColorStop(0, 'rgba(160, 16, 40, 0)');
          grad.addColorStop(1, 'rgba(160, 16, 40, 1)');
          g.fillStyle = grad;
          g.fillRect(0, 0, c.width, c.height);
          vignette = c;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = r.rougeur;
        ctx.drawImage(vignette, 0, 0, r.bl, r.bh);
        ctx.globalAlpha = 1;
        ctx.imageSmoothingEnabled = false;
      }
      if (r.eclat > 0.01) {
        ctx.fillStyle = `rgba(255, 244, 220, ${r.eclat * 0.45})`;
        ctx.fillRect(0, 0, r.bl, r.bh);
      }
      if (etat.gel > 0) {
        ctx.fillStyle = `rgba(120, 190, 240, ${Math.min(0.16, etat.gel * 0.05)})`;
        ctx.fillRect(0, 0, r.bl, r.bh);
      }
      const versToile = (x, y) => ({ x: (x - camX) * z + r.bl / 2, y: (y - camY) * z + r.bh / 2 });
      for (const o of etat.objets) {
        if (o.type !== 'coffre' && o.type !== 'coffreLegendaire' && o.type !== 'petitCoffre') continue;
        if (!visible(o.x, o.y, -40)) fleche(versToile(o.x, o.y), o.type === 'coffreLegendaire' ? U.objets.coffreLegendaire : U.objets.coffre);
      }
      for (const s of etat.sanctuaires) if (!s.fait && !visible(s.x, s.y, -40)) fleche(versToile(s.x, s.y), U.sanctuaires[s.type].couleur);
      if (etat.chef && !visible(etat.chef.x, etat.chef.y, -etat.chef.r)) fleche(versToile(etat.chef.x, etat.chef.y), U.ennemis[etat.chef.type].couleur);
    }
    // On agrandit la toile basse à la taille de l'écran, décalée de la fraction
    // de pixel de la caméra (sa marge déborde de l'écran).
    const dx = (r.fx - MARGE) * r.ech;
    const dy = (r.fy - MARGE) * r.ech;
    if (Math.abs(r.ech - r.f) < 1e-3) {
      // Pas de dézoom : agrandissement entier, sans lissage (décalage au pixel d'écran).
      ecranCtx.imageSmoothingEnabled = false;
      ecranCtx.drawImage(basse, Math.round(dx), Math.round(dy), r.bl * r.f, r.bh * r.f);
    } else {
      const k = Math.ceil(r.ech);
      if (inter.width !== r.bl * k || inter.height !== r.bh * k) {
        inter.width = r.bl * k;
        inter.height = r.bh * k;
      }
      interCtx.imageSmoothingEnabled = false;
      interCtx.drawImage(basse, 0, 0, inter.width, inter.height);
      ecranCtx.imageSmoothingEnabled = true;
      ecranCtx.imageSmoothingQuality = 'low';
      ecranCtx.drawImage(inter, dx, dy, r.bl * r.ech, r.bh * r.ech);
    }
    if (etat) {
      dessinerNombres(dt);
      dessinerInvite(etat);
      dessinerPrixCoffres(etat, dt);
    }
  }


  // Flèche au bord de l'écran vers un objet hors champ (en pixels du jeu).
  function fleche(p, couleur) {
    const cx = r.bl / 2;
    const cy = r.bh / 2;
    const a = Math.atan2(p.y - cy, p.x - cx);
    const m = 34 * r.px;
    const k = Math.min((r.bl / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (r.bh / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
    const fx = Math.round(cx + Math.cos(a) * k);
    const fy = Math.round(cy + Math.sin(a) * k);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const pt = (u, v) => [fx + u * c - v * s, fy + u * s + v * c];
    const forme = (t) => {
      ctx.beginPath();
      const p0 = pt(7 * t, 0);
      ctx.moveTo(p0[0], p0[1]);
      for (const [u, v] of [[-4, -5], [-2, 0], [-4, 5]]) {
        const q = pt(u * t, v * t);
        ctx.lineTo(q[0], q[1]);
      }
      ctx.closePath();
    };
    forme(1.35);
    ctx.fillStyle = U.encre;
    ctx.fill();
    forme(1);
    ctx.fillStyle = couleur;
    ctx.fill();
  }

  function dessinerZones(etat, visible, temps) {
    pixels();
    for (const zn of etat.zones) {
      if (!visible(zn.x, zn.y, zn.r)) continue;
      // (zn.discret : les auras permanentes des objets, Fromage et Fanion)
      const a = Math.min(1, zn.vie / 0.4) * Math.min(1, (zn.vieMax - zn.vie) / 0.15) * (zn.discret ? 0.35 : 1);
      const c = couleurSource(zn.source);
      const cx = X(zn.x);
      const cy = Y(zn.y);
      const R = L(zn.r);
      ctx.beginPath();
      disque(cx, cy, R);
      remplir(c, 0.26 * a);
      ctx.beginPath();
      anneau(cx, cy, R, 1);
      remplir(c, 0.75 * a);
    }
    const j = etat.joueur;
    for (const ar of j.armes) {
      if (!ar.rayonActuel) continue;
      const c = couleurSource(ar.id);
      const cx = X(j.x);
      const cy = Y(j.y);
      const R = L(ar.rayonActuel);
      // Braises qui montent dans le cercle
      if (r.dt > 0 && U.effets.braises) {
        let n = U.effets.braises.parSeconde * (ar.rayonActuel / 100) ** 2 * r.dt;
        while (n > 0 && r.particules.length < 600) {
          if (n < 1 && Math.random() > n) break;
          n--;
          const an = Math.random() * TAU;
          const d = Math.sqrt(Math.random()) * ar.rayonActuel;
          const vie = alea(0.5, 1);
          r.particules.push({ x: j.x + Math.cos(an) * d, y: j.y + Math.sin(an) * d * 0.8, vx: alea(-6, 6), vy: alea(-50, -30), r: alea(1, 1.8), vie, vieMax: vie, c: Math.random() < 0.3 ? '#fff3c4' : c });
        }
      }
      ctx.beginPath();
      disque(cx, cy, R);
      remplir(c, 0.1 + (ar.pulse || 0) * 0.1);
      ctx.beginPath();
      anneau(cx, cy, R, 1, { tiret: 4, trou: 4, decalage: -temps * 14 });
      remplir(c, 0.7);
    }
  }

  function dessinerSanctuaires(etat, visible, temps) {
    pixels();
    for (const s of etat.sanctuaires) {
      if (s.type === 'portail') {
        solPortail(s, visible, temps);
        continue;
      }
      if (!visible(s.x, s.y, s.r + 30)) continue;
      const u = U.sanctuaires[s.type];
      const a = s.fait ? Math.max(0, 1 - s.fin) : 1;
      const grand = s.fait ? 1 + s.fin * 0.6 : 1;
      const cx = X(s.x);
      const cy = Y(s.y);
      const R = L(s.r * grand);
      ctx.beginPath();
      disque(cx, cy, R);
      remplir(u.couleur, a * (s.dedans ? 0.2 : 0.11));
      // Anneau en tirets et arc de charge, cernés du contour des éléments jouables
      const tirets = { tiret: 5, trou: 4, decalage: -temps * (s.dedans ? 24 : 8) };
      ctx.beginPath();
      anneau(cx, cy, R, 3, tirets);
      remplir(U.contourJouable, a * 0.85);
      ctx.beginPath();
      anneau(cx, cy, R, 1, tirets);
      remplir(u.couleur, a * 0.85);
      if (s.charge > 0 && !s.fait) {
        const arc = { debut: -Math.PI / 2, fin: -Math.PI / 2 + TAU * s.charge };
        ctx.beginPath();
        anneau(cx, cy, L(s.r), 5, arc);
        remplir(U.contourJouable);
        ctx.beginPath();
        anneau(cx, cy, L(s.r), 3, arc);
        remplir(u.couleur);
      }
      // Icône qui flotte au centre (son ombre : dessinerOmbres)
      const img = u.image && enRelief(avecContour(image(u.image)));
      const flotte = Math.round(Math.sin(temps * 3 + s.x) * 2);
      ctx.globalAlpha = a;
      if (img) ctx.drawImage(img, cx - (img.width >> 1), cy - img.height + 6 + flotte);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- Portail du marchand : une arche de pierre (U.portail) ----------
  // Au sol (dessinerSanctuaires) : en charge, son cercle de chasse
  // (PORTAIL.portee) ; ouvert, la barrière que les ennemis ne passent pas
  // (PORTAIL.barriere, ennemis.js). L'arche est
  // dessinée parmi le décor (dessinerArche), triée PIED_PORTAIL au-dessus de
  // son centre. Sa charge, puis le temps qui reste : les runes de son anneau.
  const PIED_PORTAIL = 10;
  function solPortail(s, visible, temps) {
    const ouvert = s.ouvert > 0 && !s.fait;
    const chasse = !ouvert && !s.fait;
    if (!visible(s.x, s.y, (chasse ? PORTAIL.portee : PORTAIL.barriere) + 30)) return;
    const u = U.sanctuaires.portail;
    const cx = X(s.x);
    const cy = Y(s.y);
    if (chasse) {
      const tirets = { tiret: 5, trou: 7, decalage: temps * 6 };
      ctx.beginPath();
      anneau(cx, cy, L(PORTAIL.portee), 4, tirets);
      remplir(U.contourJouable, 0.35);
      ctx.beginPath();
      anneau(cx, cy, L(PORTAIL.portee), 2, tirets);
      remplir(u.couleur, 0.55);
      return;
    }
    // Ouvert : la barrière que les ennemis ne passent plus (l'arche montre
    // elle-même qu'on y entre : plus de zone au sol, Noah).
    if (!ouvert || s.retour) return;
    ctx.beginPath();
    anneau(cx, cy, L(PORTAIL.barriere), 1, { tiret: 2, trou: 6, decalage: -temps * 10 });
    remplir(u.couleur, 0.35);
  }

  // L'état d'animation de chaque portail (image, opacité), gardé par le rendu.
  const animsPortail = new WeakMap();
  function animPortail(s) {
    let e = animsPortail.get(s);
    if (!e) animsPortail.set(s, (e = { debut: null, phase: 0, image: 0, alpha: 1, voile: 1 }));
    return e;
  }
  function avancerPortail(s, e, temps, dt) {
    const P = U.portail;
    const O = P.ouverture.images;
    if (s.fait) {
      // Il se referme (ou vient d'emporter le joueur) : l'ouverture à l'envers, puis il s'efface.
      const k = Math.min(1, s.fin / P.fermeture);
      e.image = k >= 1 ? 0 : O[Math.round((1 - k) * (O.length - 1))];
      e.alpha = s.fin < P.fermeture ? 1 : Math.max(0, 1 - (s.fin - P.fermeture) / (1 - P.fermeture));
      return;
    }
    e.alpha = 1;
    if (!(s.ouvert > 0)) {
      e.debut = null;
      e.image = 0;
      return;
    }
    if (e.debut === null) {
      // Le portail du retour (et celui qu'on retrouve déjà ouvert) ne rejoue pas son ouverture.
      const deja = s.retour || s.ouvert < PORTAIL.ouvert - 0.5;
      e.debut = deja ? -Infinity : temps;
      e.phase = 2;
      if (!deja) ouverturePortail(s);
    }
    const t = temps - e.debut;
    if (t < O.length / P.ouverture.fps) {
      e.image = O[Math.floor(t * P.ouverture.fps)];
      return;
    }
    const B = P.boucle;
    const canal = s.canal ? Math.min(1, s.canal / PORTAIL.canal) : 0;
    e.phase += dt * B.fps * (1 + B.accelere * canal);
    e.image = B.images[Math.floor(e.phase) % B.images.length];
  }
  // Centre de l'anneau, en unités du monde.
  const coeurPortail = (s) => ({ x: s.x, y: s.y - (U.portail.ancre[1] - U.portail.anneau[1]) / r.z });
  // Il s'ouvre : une secousse, et une gerbe d'étincelles qui jaillit de l'anneau.
  function ouverturePortail(s) {
    r.secousse = Math.max(r.secousse, 6);
    const c = coeurPortail(s);
    const C = U.portail.aspiration.couleurs;
    for (let k = 0; k < 28 && r.particules.length < 600; k++) {
      const a = (k / 28) * TAU + alea(-0.1, 0.1);
      const v = alea(90, 170);
      const vie = alea(0.4, 0.75);
      r.particules.push({ x: c.x + Math.cos(a) * 20, y: c.y + Math.sin(a) * 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: alea(1.2, 2), vie, vieMax: vie, c: C[k % C.length] });
    }
  }

  // Les runes gravées sur l'anneau (pixels de la couleur U.portail.rune dans
  // l'image 0), regroupées en glyphes et rangées dans le sens des aiguilles
  // d'une montre depuis le haut. Lues une fois dans l'image.
  let runesArche = null;
  function runesPortail(img) {
    if (runesArche) return runesArche;
    const P = U.portail;
    const c = document.createElement('canvas');
    c.width = P.l;
    c.height = P.h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, P.l, P.h, 0, 0, P.l, P.h);
    const p = g.getImageData(0, 0, P.l, P.h).data;
    const pts = [];
    for (let y = 0; y < P.h; y++) {
      for (let x = 0; x < P.l; x++) {
        const i = (y * P.l + x) * 4;
        if (p[i + 3] === 255 && p[i] === P.rune[0] && p[i + 1] === P.rune[1] && p[i + 2] === P.rune[2]) pts.push([x, y]);
      }
    }
    // Un glyphe : des pixels à moins de 2 px les uns des autres.
    const chef = pts.map((_, i) => i);
    const racine = (i) => (chef[i] === i ? i : (chef[i] = racine(chef[i])));
    for (let i = 0; i < pts.length; i++) {
      for (let k = i + 1; k < pts.length; k++) {
        if (Math.max(Math.abs(pts[i][0] - pts[k][0]), Math.abs(pts[i][1] - pts[k][1])) <= 2) chef[racine(i)] = racine(k);
      }
    }
    const groupes = new Map();
    pts.forEach((pt, i) => {
      const k = racine(i);
      if (!groupes.has(k)) groupes.set(k, []);
      groupes.get(k).push(pt);
    });
    runesArche = [...groupes.values()]
      .map((px) => {
        const mx = px.reduce((t, q) => t + q[0], 0) / px.length + 0.5 - P.anneau[0];
        const my = px.reduce((t, q) => t + q[1], 0) / px.length + 0.5 - P.anneau[1];
        return { px, a: (Math.atan2(mx, -my) / TAU + 1) % 1 };
      })
      .sort((a, b) => a.a - b.a);
    return runesArche;
  }

  function dessinerArche(s, j, temps, dt) {
    const P = U.portail;
    const img = image(P.planche);
    if (!img) return;
    const u = U.sanctuaires.portail;
    const e = animPortail(s);
    avancerPortail(s, e, temps, dt);
    const x = X(s.x) - P.ancre[0];
    const y = Y(s.y) - P.ancre[1];
    // Le joueur passe derrière l'arche : elle devient transparente.
    const jx = X(j.x);
    const jy = Y(j.y + 12);
    const derriere = j.y + 12 < s.y - PIED_PORTAIL && Math.abs(jx - X(s.x)) < 72 && jy > y + 8;
    e.voile += ((derriere ? 0.5 : 1) - e.voile) * (1 - Math.exp(-dt * 11));
    const a = e.alpha * e.voile;
    if (a <= 0.01) return;
    ctx.globalAlpha = a;
    ctx.drawImage(img, e.image * P.l, 0, P.l, P.h, x, y, P.l, P.h);
    const ouvert = s.ouvert > 0 && !s.fait;
    const canal = ouvert && s.canal ? Math.min(1, s.canal / PORTAIL.canal) : 0;
    const cx = x + Math.round(P.anneau[0]);
    const cy = y + Math.round(P.anneau[1]);
    // Ouvert, l'anneau luit ; quand on canalise, un halo clair grandit dedans.
    if (ouvert && e.image >= 6) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      disque(cx, cy, P.interieur);
      remplir(u.couleur, a * (0.1 + 0.05 * Math.sin(temps * 4)));
      if (canal > 0) {
        ctx.beginPath();
        disque(cx, cy, Math.round(3 + (P.interieur - 3) * canal));
        remplir(P.runeVive, a * (0.2 + 0.5 * canal));
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // Les runes : allumées une à une pendant la charge, puis elles s'éteignent
    // avec le temps qui reste (celui du retour : toutes, il ne se ferme pas).
    if (!s.fait) {
      const R = runesPortail(img);
      const part = s.retour ? 1 : ouvert ? s.ouvert / PORTAIL.ouvert : s.charge;
      const allumees = part * R.length;
      const pulse = 0.75 + 0.25 * Math.sin(temps * (ouvert ? 6 : 4));
      for (let i = 0; i < R.length && i < allumees; i++) {
        const partielle = Math.min(1, allumees - i);
        // En charge, la dernière allumée est vive et palpite ; ouvert, toutes palpitent.
        const vive = canal > 0.5 || (!ouvert && i === Math.ceil(allumees) - 1);
        ctx.beginPath();
        for (const [px, py] of R[i].px) ctx.rect(x + px, y + py, 1, 1);
        remplir(vive ? P.runeVive : P.runeAllumee, a * partielle * (ouvert || vive ? pulse : 1));
      }
    }
    ctx.globalAlpha = 1;
    // Des particules aspirées vers l'anneau.
    if (dt > 0 && !s.fait) {
      const A = P.aspiration;
      let n = (ouvert ? A.ouvert + (A.canal - A.ouvert) * canal : A.charge * s.charge) * dt;
      const c = coeurPortail(s);
      while (n > 0 && r.particules.length < 600) {
        if (n < 1 && Math.random() > n) break;
        n--;
        const an = Math.random() * TAU;
        const d = alea(30, 62) / r.z;
        const vie = alea(0.45, 0.7);
        r.particules.push({ x: c.x + Math.cos(an) * d, y: c.y + Math.sin(an) * d, vx: -Math.cos(an) * d * 5, vy: -Math.sin(an) * d * 5, r: alea(1, 1.7), vie, vieMax: vie, c: A.couleurs[Math.floor(Math.random() * A.couleurs.length)] });
      }
    }
  }

  // Pots : chacun garde la même forme et la même couleur (tirées de son
  // nombre `t`, fixé par la carte). Images de 32 × 32 prises dans la planche.
  // ---------- Poussière : roulade du chevalier, charges des ennemis ----------
  // Une bouffée = une planche de l'univers (U.poussiere.planches) jouée une fois,
  // posée au sol par son `pied`. Orientée, elle file dans le sens du mouvement
  // (dx) ; ronde, elle est retournée au hasard. Rythme un peu varié aussi.
  // Les ennemis s'arrêtent à POUSSIERE_ENNEMIS bouffées : il en reste pour le joueur.
  const POUSSIERE_ENNEMIS = 70;
  const POUSSIERE_JOUEUR = 110;
  function souffler(moment, x, y, dx, max = POUSSIERE_ENNEMIS) {
    if (!moment?.length || r.poussieres.length >= max) return;
    const p = U.poussiere.planches[moment[Math.floor(Math.random() * moment.length)]];
    const miroir = p.oriente && Math.abs(dx) > 0.2 ? dx < 0 : Math.random() < 0.5;
    r.poussieres.push({ p, x, y, miroir, t: 0, fps: p.fps * alea(0.85, 1.15) });
  }
  // Ennemis qui chargent (bondisseur, gardien, boss) : élan au départ, traînée,
  // dérapage à l'arrêt ; les chefs ont leurs propres planches, plus grosses.
  // Crapaud : une giclée quand il décolle, un nuage quand il retombe.
  function poussiereBond(e, j) {
    const b = TYPES[e.type].bonds;
    const p = (e.bond || 0) / b.periode;
    const avant = e.bondVu ?? p;
    e.bondVu = p;
    if (e.att) return;
    const sens = j.x - e.x;
    const pied = e.y + e.r;
    const passe = (seuil) => (avant < seuil && p >= seuil) || (avant > p && (avant < seuil || p >= seuil));
    // (de part et d'autre du corps : dessous, la poussière serait cachée)
    if (passe(b.debut)) souffler(U.poussiere.bond.depart, e.x - Math.sign(sens || 1) * e.r * 1.1, pied, -sens, POUSSIERE_JOUEUR);
    if (passe(b.fin)) {
      souffler(U.poussiere.bond.fin, e.x - e.r * 1.2, pied, -1, POUSSIERE_JOUEUR);
      souffler(U.poussiere.bond.fin, e.x + e.r * 1.2, pied, 1, POUSSIERE_JOUEUR);
      r.secousse = Math.max(r.secousse, 2);
    }
  }
  function poussiereCharge(e, dt) {
    const m = TYPES[e.type].chef ? U.poussiere.chargeChef : U.poussiere.charge;
    const pied = e.y + e.r;
    if (e.ia === 'charge') {
      if (e.iaVue !== 'charge') {
        e.tPoussiere = 0.04;
        souffler(m.depart, e.x, pied, e.cx);
      } else if ((e.tPoussiere -= dt) <= 0) {
        e.tPoussiere = alea(0.05, 0.08);
        souffler(m.trainee, e.x + alea(-0.3, 0.3) * e.r, pied, e.cx);
      }
    } else if (e.iaVue === 'charge') souffler(m.fin, e.x, pied, e.cx);
    e.iaVue = e.ia;
  }
  function dessinerPoussieres(visible, dt) {
    if (!r.poussieres.length) return;
    pixels();
    let w = 0;
    for (const s of r.poussieres) {
      s.t += dt;
      const n = Math.floor(s.t * s.fps);
      if (n >= s.p.images) continue;
      r.poussieres[w++] = s;
      if (!visible(s.x, s.y, 60)) continue;
      const img = image(s.p.image);
      if (!img) continue;
      const { l, h, pied } = s.p;
      const px = X(s.x) - (s.miroir ? l - pied[0] : pied[0]);
      const py = Y(s.y) - pied[1];
      if (!s.miroir) {
        ctx.drawImage(img, n * l, 0, l, h, px, py, l, h);
        continue;
      }
      ctx.save();
      ctx.translate(px + l, py);
      ctx.scale(-1, 1);
      ctx.drawImage(img, n * l, 0, l, h, 0, 0, l, h);
      ctx.restore();
    }
    r.poussieres.length = w;
  }

  function dessinerCassables(etat, visible, dt) {
    const u = U.cassable;
    const T = u.taille;
    const poser = (p, n) => {
      const planche = enRelief(avecContour(image(u.planches[p.couleur].image), T, T), false, T, T);
      if (planche) ctx.drawImage(planche, n * T, p.forme * T, T, T, X(p.x) - u.ancre[0], Y(p.y) + 9 - u.ancre[1], T, T);
    };
    pixels();
    // Pots cassés : éclatement (images 1 et 2), débris au sol (image 3), puis effacement.
    let w = 0;
    for (const p of r.debris) {
      p.t += dt;
      if (p.t >= u.debris) continue;
      r.debris[w++] = p;
      if (!visible(p.x, p.y, 24)) continue;
      ctx.globalAlpha = Math.min(1, (u.debris - p.t) / 0.5);
      poser(p, p.t < 0.06 ? 1 : p.t < 0.14 ? 2 : 3);
    }
    ctx.globalAlpha = 1;
    r.debris.length = w;
    for (const c of etat.cassables) {
      if (!visible(c.x, c.y, 24)) continue;
      poser({ x: c.x, y: c.y, ...variantePot(c.t) }, 0);
    }
  }

  function dessinerGemmes(etat, visible, temps) {
    pixels();
    // 0-2 : petite, moyenne, grosse ; 3 : la gemme rouge (le trop-plein)
    const groupes = [[], [], [], []];
    for (const g of etat.gemmes) {
      if (!visible(g.x, g.y, 24)) continue;
      groupes[g.rouge ? 3 : g.valeur < 5 ? 0 : g.valeur < 20 ? 1 : 2].push(g);
    }
    const taille = (g) =>
      g.rouge
        ? Math.max(6, Math.round((Math.min(24, 12 + Math.log2(1 + g.valeur) * 1.1) + (Math.sin(temps * 6) > 0 ? 1 : 0)) * r.z))
        : Math.max(4, Math.round(Math.min(16, 8 + Math.log2(1 + g.valeur) * 1.3) * r.z));
    // Contour noir épais d'abord, pour toutes : le losange tamponné tout autour
    // (|dx| + |dy| <= e), comme le contour des autres choses à ramasser.
    const e = U.contourGemmes ?? 2;
    ctx.beginPath();
    for (const liste of groupes) {
      for (const g of liste) {
        const x = X(g.x);
        const y = Y(g.y);
        const s = taille(g);
        for (let dx = -e; dx <= e; dx++) for (let dy = Math.abs(dx) - e; dy <= e - Math.abs(dx); dy++) if (dx || dy) losange(x + dx, y + dy, s);
      }
    }
    remplir(U.contourJouable);
    for (let cat = 0; cat < 4; cat++) {
      const liste = groupes[cat];
      if (!liste.length) continue;
      const u = cat === 3 ? U.gemmeRouge : U.gemmes[cat];
      ctx.beginPath();
      for (const g of liste) losange(X(g.x), Y(g.y), taille(g));
      remplir(u.contour);
      ctx.beginPath();
      for (const g of liste) losange(X(g.x), Y(g.y), taille(g) - 1);
      remplir(u.couleur);
      ctx.beginPath();
      for (const g of liste) {
        const s = taille(g);
        ctx.rect(X(g.x) - 1, Y(g.y) - s + 2, 1, Math.max(2, s >> 2));
      }
      remplir(u.reflet);
    }
  }

  // Objets au sol à poser cette image (leur ombre est posée à part, avec les autres).
  function listerObjets(etat, visible, temps, dt) {
    const o2 = U.objets;
    const aPoser = [];
    for (const o of etat.objets) {
      if (!visible(o.x, o.y, 30)) continue;
      // Objet rare : il clignote ses 5 dernières secondes au sol
      if (BUTIN_RARE[o.type] && o.t > DUREE_BUTIN_SOL - 5 && Math.sin(temps * 18) < 0) continue;
      const flotte = Math.round(Math.sin(temps * 4 + o.x) * 1.5);
      const cx = X(o.x);
      const sol = Y(o.y);
      const poser = (img, dx = 0, dy = 0, halo = null) => aPoser.push({ img, cx: cx + dx, cy: sol + flotte + dy, sol: sol + dy, halo });
      if (o.type === 'coeur') poser(petit('coeur', { K: '#1a0a10', L: '#ff9aac', W: '#ffe8ee', R: o2.coeur, D: '#9c2238' }));
      else if (o.type === 'aimant') poser(petit('aimant', { K: '#140c10', L: '#ff6a7e', R: o2.aimant, D: '#8e1c2e', W: '#ece8f2', G: '#9a96a6' }));
      else if (o.type === 'sablier') poser(petit('sablier', { K: '#14101a', W: '#c9a46a', V: '#7a5a30', S: '#f0d48a', G: '#e8f4ff', C: o2.sablier }));
      else if (o.type === 'bombe') {
        const etincelle = Math.sin(temps * 30) > 0;
        poser(petit('bombe', { K: '#0c0a10', B: o2.bombe, L: '#7a7290', D: '#26222e', F: '#c9a078', G: '#8a8698', S: etincelle ? '#ffd36e' : '#ff6a3d' }, `bombe${etincelle}`));
      } else if (o.type === 'carte') {
        // Elle clignote ses 5 dernières secondes au sol
        if (o.t > 20 && Math.sin(temps * 18) < 0) continue;
        const { rang, couleur } = o.carte;
        poser(petit('carte', { K: '#1a0e13', W: '#f4f1ea', G: '#c9c4bb', S: couleur % 2 ? '#d8343c' : '#1d1a24' }, `carte${rang}-${couleur}`, dessinCarte(rang, couleur)));
      } else if (o.type === 'piece' || o.type === 'sac') {
        const largeur = Math.abs(Math.cos(temps * 3 + o.x));
        const k = largeur > 0.66 ? 0 : largeur > 0.33 ? 1 : 2;
        const img = petit('piece', { K: o2.pieceContour, Y: o2.piece, L: '#fff1a8', W: '#ffffff', D: '#b5821f' }, `piece${k}`, DESSINS.piece[k]);
        if (o.type === 'sac') for (const [dx, dy] of [[-6, 3], [6, 3], [0, -4]]) poser(img, dx, dy);
        else poser(img);
      } else {
        const legendaire = o.type === 'coffreLegendaire';
        const aObjet = o.type === 'coffreObjet';
        const petitC = o.type === 'petitCoffre';
        // Halo qui pulse
        const halo = { r: Math.round((legendaire ? 17 : petitC ? 11 : 14) + Math.sin(temps * 5) * 1.5), c: legendaire ? o2.coffreLegendaire : aObjet ? o2.coffreObjet : o2.coffre };
        const img = imageCoffre(o.type);
        if (img) poser(img, 0, 0, halo);
      }
    }
    // Coffres ramassés : ouverts au sol, puis effacés (U.coffres.ouvert secondes).
    let w = 0;
    for (const c of r.coffresOuverts) {
      c.t += dt;
      if (c.t >= U.coffres.ouvert) continue;
      r.coffresOuverts[w++] = c;
      const img = imageCoffre(c.sorte, true);
      if (img && visible(c.x, c.y, 30)) aPoser.push({ img, cx: X(c.x), cy: Y(c.y) - (img.height - imageCoffre(c.sorte).height), sol: Y(c.y), alpha: Math.min(1, (U.coffres.ouvert - c.t) / 0.4) });
    }
    r.coffresOuverts.length = w;
    return aPoser;
  }
  // Halos, puis les objets.
  function dessinerObjets(aPoser) {
    pixels();
    for (const a of aPoser) {
      if (!a.halo) continue;
      ctx.beginPath();
      disque(a.cx, a.cy, a.halo.r);
      remplir(a.halo.c, 0.2);
    }
    for (const a of aPoser) {
      ctx.globalAlpha = a.alpha ?? 1;
      ctx.drawImage(a.img, a.cx - (a.img.width >> 1), a.cy - (a.img.height >> 1));
    }
    ctx.globalAlpha = 1;
  }

  // Coffre d'une sorte (U.coffres.types), fermé ou ouvert : sa case de la
  // planche, recadrée sur ses pixels (pour être centré comme les autres objets).
  const coffres = new Map();
  function imageCoffre(sorte, ouvert = false) {
    const cle = `${sorte}${ouvert ? '-ouvert' : ''}`;
    let c = coffres.get(cle);
    if (c) return c;
    const u = U.coffres;
    const planche = image(u.planche);
    const pos = u.types[sorte];
    if (!planche || !pos) return null;
    const T = u.case;
    const lire = document.createElement('canvas');
    lire.width = lire.height = T;
    const lg = lire.getContext('2d', { willReadFrequently: true });
    lg.drawImage(planche, pos[0] * T, (pos[1] + (ouvert ? 1 : 0)) * T, T, T, 0, 0, T, T);
    const d = lg.getImageData(0, 0, T, T).data;
    let x0 = T, y0 = T, x1 = -1, y1 = -1;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (d[(y * T + x) * 4 + 3]) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    if (x1 < 0) return null;
    c = document.createElement('canvas');
    c.width = x1 - x0 + 1;
    c.height = y1 - y0 + 1;
    c.getContext('2d').drawImage(lire, -x0, -y0);
    coffres.set(cle, c);
    return c;
  }

  function teintesDe(type) {
    let t = teintesEnnemis[type];
    if (!t) {
      const u = U.ennemis[type];
      t = teintesEnnemis[type] = { contour: u.contour, ombre: melanger(u.couleur, '#120a18', 0.38), corps: u.couleur, reflet: melanger(u.couleur, '#ffffff', 0.5) };
    }
    return t;
  }

  // Barre de vie (élites et chefs).
  function barreVie(cx, by, w, part) {
    const bx = cx - (w >> 1);
    ctx.fillStyle = U.encre;
    ctx.fillRect(bx - 1, by - 1, w + 2, 4);
    ctx.fillStyle = '#3a1820';
    ctx.fillRect(bx, by, w, 2);
    ctx.fillStyle = '#ff4060';
    ctx.fillRect(bx, by, Math.round(w * Math.max(0, part)), 2);
  }

  // Image d'un ennemi en images selon ce qu'il fait, tournée de son côté.
  function imageEnnemi(e, j) {
    const s = spritesEnnemis[e.type];
    const a = s.sp.animations;
    const def = TYPES[e.type];
    // Il regarde le joueur (ou la direction de sa charge), avec une petite
    // marge pour ne pas changer de côté sans arrêt quand il est juste au-dessus.
    // Ceux qui filent en ligne droite (nuée) regardent où ils vont.
    const vise = (e.ia === 'prepare' || e.ia === 'charge') && e.cx !== undefined;
    const dx = e.att ? e.face * 100 : vise ? e.cx * 100 : e.lx !== undefined ? e.lx * 100 : j.x - e.x;
    if (dx > 6) e.droite = true;
    else if (dx < -6) e.droite = false;
    let nom = 'marche';
    let k = Math.floor(e.ha * a.marche.fps);
    if (e.att && s.anims[e.att.nom]) {
      // Gardiens : l'attaque défile sur sa durée (le coup tombe au bon moment).
      nom = e.att.nom;
      k = Math.min(a[nom].images - 1, Math.floor((e.ta / e.att.duree) * a[nom].images));
    } else if (def.bonds) {
      // Le crapaud : un bond par cycle de la mécanique.
      k = Math.floor(((e.bond || 0) / def.bonds.periode) * a.marche.images);
    } else if (e.ia === 'prepare' && s.anims.prepare) {
      // Visée : les images défilent sur la durée de la préparation.
      nom = 'prepare';
      k = Math.floor((1 - e.tp / def.charge.preparation) * a.prepare.images);
    } else if (e.ia === 'charge' && s.anims.charge) {
      nom = 'charge';
      k = Math.floor(e.ha * a.charge.fps);
    } else if (def.tir && s.anims.tir) {
      // Tir : quelques images avant que le crachat parte (e.t = temps avant
      // le prochain tir), le reste juste après.
      const t = a.tir;
      const suite = t.suite ?? [...Array(t.images).keys()];
      const avant = t.lacher / t.fps;
      const apres = def.tir.recharge - e.t;
      let rang = -1;
      if (e.t > 0 && e.t <= avant) rang = Math.floor((avant - e.t) * t.fps);
      else if (apres >= 0 && apres < (suite.length - t.lacher) / t.fps) rang = t.lacher + Math.floor(apres * t.fps);
      if (rang >= 0) {
        nom = 'tir';
        k = suite[Math.min(suite.length - 1, rang)];
      }
    }
    const liste = s.anims[nom][e.droite ? 'droite' : 'gauche'];
    return { img: liste[Math.max(0, k) % liste.length], ax: e.droite ? s.taille - s.ancre[0] : s.ancre[0], ay: s.ancre[1] };
  }

  // Zombies qui s'effondrent : animation de mort, puis un moment au sol, puis ils s'effacent.
  function dessinerCadavres(visible, dt) {
    if (!r.cadavres.length) return;
    pixels();
    let w = 0;
    for (const c of r.cadavres) {
      const s = spritesEnnemis[c.type];
      const a = s.sp.animations.mort;
      const fin = a.images / a.fps + 1.4;
      c.t += dt;
      if (c.t >= fin) continue;
      r.cadavres[w++] = c;
      if (!visible(c.x, c.y, 40)) continue;
      const liste = s.anims.mort[c.droite ? 'droite' : 'gauche'];
      const img = liste[Math.min(liste.length - 1, Math.floor(c.t * a.fps))];
      const ax = c.droite ? s.taille - s.ancre[0] : s.ancre[0];
      ctx.globalAlpha = Math.min(1, (fin - c.t) / 0.5);
      ctx.drawImage(c.t < FC.mort ? teinte(img, FC.couleur) : enRelief(img), X(c.x) - ax, Y(c.y) + c.pied - s.ancre[1]);
    }
    ctx.globalAlpha = 1;
    r.cadavres.length = w;
  }

  // Explosions en sprites (U.effets.explosion / explosionGrande au-delà de `des`)
  function dessinerExplosions(visible, dt) {
    if (!r.explosions.length) return;
    pixels();
    let w = 0;
    let grandes = 0;
    for (const x of r.explosions) {
      const grande = x.r >= U.effets.explosionGrande.des;
      const u = grande ? U.effets.explosionGrande : U.effets.explosion;
      x.t += dt;
      const n = Math.floor(x.t * u.fps);
      if (n >= u.images) continue;
      r.explosions[w++] = x;
      const img = image(u.planche);
      if (!img || !visible(x.x, x.y, x.r * 2)) continue;
      // Les grandes (fumée comprise, ~4,5 fois leur rayon) : 6 à la fois au plus,
      // un peu transparentes, pour qu'on voie encore ce qu'il y a derrière.
      if (grande && ++grandes > 6) continue;
      const k = (2 * x.r * r.z) / u.largeur;
      const s = Math.round(u.case * k);
      ctx.globalAlpha = grande ? 0.7 : 0.85;
      ctx.drawImage(img, n * u.case, 0, u.case, u.case, X(x.x) - s / 2, Y(x.y) - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    r.explosions.length = w;
  }

  // Slimes qui meurent : une tache blanche qui gonfle, pleine puis à moitié.
  function dessinerEclats(visible, dt) {
    if (!r.eclats.length) return;
    pixels();
    let w = 0;
    for (const force of [1, FC.reste]) {
      ctx.beginPath();
      for (const c of r.eclats) {
        const plein = c.t < FC.eclat * 0.5;
        if ((force === 1) !== plein || !visible(c.x, c.y, 20)) continue;
        disque(X(c.x), Y(c.y), L(c.r * (1 + (c.t / FC.eclat) * 0.5)));
      }
      remplir(FC.couleur, force);
    }
    for (const c of r.eclats) {
      c.t += dt;
      if (c.t < FC.eclat) r.eclats[w++] = c;
    }
    r.eclats.length = w;
  }

  // ---------- Ennemis ----------
  // Positions en pixels des ennemis visibles : en boules (vus) ou en images (figures).
  function preparerEnnemis(etat, visible, temps, dt) {
    const vus = []; // dessinés en boules
    const figures = []; // dessinés avec des images
    const j0 = etat.joueur;
    for (const e of etat.ennemis) {
      if (!visible(e.x, e.y, e.r + 24)) continue;
      if (U.poussiere && !(etat.gel > 0 || e.gele > 0)) {
        if (TYPES[e.type].charge) poussiereCharge(e, dt);
        else if (TYPES[e.type].bonds) poussiereBond(e, j0);
      }
      // Famille Braise : les ennemis qui brûlent fument de braises
      if (e.brule > 0 && dt > 0 && Math.random() < dt * 7 && r.particules.length < 600) {
        const vie = alea(0.3, 0.6);
        r.particules.push({ x: e.x + alea(-e.r, e.r) * 0.7, y: e.y - e.r * alea(0, 1), vx: alea(-8, 8), vy: alea(-55, -35), r: alea(1, 1.6), vie, vieMax: vie, c: Math.random() < 0.5 ? '#ffb347' : '#f2814a' });
      }
      e.px = X(e.x);
      e.pr = Math.max(2, Math.round(e.r * r.z));
      const s = spritesEnnemis[e.type];
      if (s?.pret) {
        // Horloge d'animation propre à chaque ennemi : décalée de l'un à
        // l'autre, arrêtée quand il est figé, ralentie quand il est ralenti.
        if (e.ha === undefined) e.ha = (e.id * 0.37) % 1;
        if (!(etat.gel > 0 || e.gele > 0)) e.ha += dt * (e.lent > 0 ? 0.5 : 1);
        e.py = Y(e.y);
        e.pied = e.py + decalagePied(s, e.pr);
        figures.push(e);
        continue;
      }
      // Position en pixels, petit sautillement d'un pixel (deux images de marche)
      e.py = Y(e.y) - (Math.sin(temps * 9 + e.id) > 0.2 ? 1 : 0);
      vus.push(e);
    }
    return { vus, figures };
  }

  // ---------- Ombres (src/rendu/ombres.js) ----------
  // Toutes les ombres au sol, posées ensemble sur le sol nu puis rendues par
  // le shader comme celles des nuages : décor, pots, sanctuaires, objets,
  // ennemis, joueur, objets tenus, grenades. Renvoie true si une ombre est posée.
  function dessinerOmbres(etat, visible, { vus, figures }, objets, temps) {
    const O = ombres;
    O.commencer(r.bl, r.bh);
    // Décor : l'ombre dessinée du pack, posée au pied. Pots et coffres : leur
    // silhouette couchée avec le relief (plus bas), une ombre ronde sinon.
    const silhouettes = options.relief;
    for (const o of decorVu) {
      if (o.marchand) continue; // son ombre ronde est plus bas
      if (o.portail) {
        const P = U.portail;
        if (animPortail(o.portail).alpha > 0.5) O.image(image(P.ombre), 0, 0, P.l, P.h, X(o.x) - P.ancre[0], Y(o.portail.y) - P.ancre[1]);
        continue;
      }
      const u = U.decor[o.sorte];
      const [sx, sy] = caseDecor(o);
      const x = X(o.x) - u.ancre[0];
      const y = Y(o.y) - u.ancre[1];
      if (u.frise) for (let i = -u.frise[1]; i <= u.frise[1]; i++) O.image(image(u.ombre), i ? 0 : sx, sy, u.case, u.case, x + i * u.frise[0], y);
      else O.image(image(u.ombre), sx, sy, u.case, u.case, x, y);
    }
    if (!silhouettes) {
      for (const c of etat.cassables) if (visible(c.x, c.y, 24)) O.ellipse(X(c.x), Y(c.y) + 9, 7, 2);
    }
    if (etat.zone) O.ellipse(X(etat.zone.marchand.x), Y(etat.zone.marchand.y), 9, 2); // le marchand
    // Sanctuaires : sous l'icône qui flotte
    for (const s of etat.sanctuaires) {
      if (s.type === 'portail' || !visible(s.x, s.y, s.r + 30)) continue; // le portail : l'ombre de son arche (plus haut)
      O.ellipse(X(s.x), Y(s.y) + 9, 9, 2, s.fait ? 1 - s.fin : 1);
    }
    // Objets au sol : à la taille de chacun (les coffres : leur silhouette)
    const coffre = (a) => a.halo || a.alpha !== undefined;
    for (const a of objets) if (!(silhouettes && coffre(a))) O.ellipse(a.cx, a.sol + (a.img.height >> 1) + 2, Math.max(3, Math.round(a.img.width * 0.4)), 2, a.alpha ?? 1);
    // Ennemis : en boules, en images, gardiens (une ombre franche, un peu sous les pieds)
    for (const e of vus) O.ellipse(e.px, Y(e.y) + e.pr - 1, e.pr, Math.max(1, Math.round(e.pr * 0.35)));
    for (const e of figures) {
      const chef = TYPES[e.type].chef;
      const largeur = spritesEnnemis[e.type].ombre;
      if (chef) O.ellipse(e.px, e.pied + 2, largeur + 4, 5);
      else O.ellipse(e.px, e.pied - 1, largeur + (e.elite ? 2 : 0), 2, opacite(e));
    }
    // Joueur : sa silhouette (plus bas) ; une ombre ronde seulement sans elle
    const j = etat.joueur;
    const avecImages = perso?.pret;
    if (!(silhouettes && avecImages)) O.ellipse(X(j.x), Y(j.y + j.r * 0.85), avecImages ? (perso.sp.ombre ?? 9) : L(j.r * 0.95), avecImages ? 2 : L(j.r * 0.35));
    // Objets tenus (ils tournent autour du joueur)
    for (const o of j.objets) {
      const u = U.consommables[o.id];
      const img = u && imageObjet(u);
      if (img) O.ellipse(X(o.x), Y(o.y + 14), Math.max(6, Math.round(img.width * 0.3)), 1);
    }
    // Grenades en vol : l'ombre rétrécit quand elles montent
    for (const p of etat.projectiles) {
      if (p.type !== 'obus' || !visible(p.x, p.y, 40)) continue;
      const R = Math.max(2, Math.round(L(10) * (1 - p.h / 140)));
      O.ellipse(X(p.x), Y(p.y) + 2, R, Math.max(1, Math.round(R * 0.45)));
    }
    // Ombres portées (relief) : la silhouette de chaque personnage, pot et
    // coffre, couchée au sol à l'opposé de la lumière.
    if (silhouettes) {
      const { penche, ecrasement } = relief.ombre;
      const P = U.cassable;
      for (const c of etat.cassables) {
        if (!visible(c.x, c.y, 24)) continue;
        const v = variantePot(c.t);
        O.silhouette(image(P.planches[v.couleur].image), P.ancre[0], P.ancre[1], X(c.x), Y(c.y) + 9, false, penche, ecrasement, [0, v.forme * P.taille, P.taille, P.taille]);
      }
      // Coffres (posés au sol ; les petits objets flottent : leur ombre ronde suffit)
      for (const a of objets) {
        if (coffre(a)) O.silhouette(a.img, a.img.width >> 1, a.img.height, a.cx, a.sol + (a.img.height >> 1), false, penche, ecrasement);
      }
      for (const e of figures) {
        if (opacite(e) < 1) continue; // fantôme qui s'efface : plus d'ombre portée (son ombre ronde pâlit)
        const { img, ax, ay } = imageEnnemi(e, j);
        O.silhouette(img, ax, ay, e.px, e.pied, false, penche, ecrasement);
      }
      if (avecImages) {
        const { img, ancre, miroir } = imagePersonnage(j, temps);
        O.silhouette(img, ancre[0], ancre[1], X(j.x), Y(j.y + 12), miroir, penche, ecrasement);
      }
    }
    return O.appliquer(ctx, U.lumiere.ombres.frange);
  }

  // Couloirs des nuées de rats (mécanique : etat.ruees, RUEE) : une bande
  // rouge qui clignote de plus en plus vite pendant l'alerte, des chevrons qui
  // défilent dans le sens de la course, puis une trace pâle pendant le passage.
  function dessinerRuees(etat, temps) {
    if (!etat.ruees?.length) return;
    pixels();
    for (const ru of etat.ruees) {
      if (!ru.etape) continue;
      const alerte = ru.etape === 'alerte';
      const { dx, dy } = ru;
      const L0 = ru.longueur + 60;
      const ax = X(ru.x - dx * L0);
      const ay = Y(ru.y - dy * L0);
      const bx = X(ru.x + dx * L0);
      const by = Y(ru.y + dy * L0);
      // Épaisseur verticale (ou horizontale) des tranches qui forment la bande
      const e = Math.max(2, Math.round(L(RUEE.largeur) / Math.max(Math.abs(dx), Math.abs(dy))));
      const presse = alerte ? 1 - ru.t / RUEE.preavis : 0; // 0 → 1 pendant l'alerte
      const clignote = alerte ? 0.13 + 0.08 * Math.sin(temps * (14 + 22 * presse)) : 0.07;
      ctx.beginPath();
      trait(ax, ay, bx, by, e);
      remplir('#ff4060', clignote);
      // Bords francs
      const px = -dy * (RUEE.largeur / 2);
      const py = dx * (RUEE.largeur / 2);
      ctx.beginPath();
      for (const s of [1, -1]) trait(X(ru.x + px * s - dx * L0), Y(ru.y + py * s - dy * L0), X(ru.x + px * s + dx * L0), Y(ru.y + py * s + dy * L0), 2);
      remplir('#ff4060', alerte ? 0.55 : 0.2);
      if (!alerte) continue;
      // Chevrons « > » sur l'axe, qui avancent dans le sens de la course
      const pas = 90;
      const bras = 22;
      const decal = (temps * 260) % pas;
      ctx.beginPath();
      for (let s = -L0 + decal; s < L0; s += pas) {
        const cx = ru.x + dx * s;
        const cy = ru.y + dy * s;
        for (const c of [1, -1]) trait(X(cx - dx * bras + -dy * bras * c), Y(cy - dy * bras + dx * bras * c), X(cx), Y(cy), 2);
      }
      remplir('#ffd0d6', 0.35 + 0.35 * presse);
    }
  }

  // Au sol, sous tout le monde : avertissements de charge (les ombres : dessinerOmbres).
  function dessinerSousEnnemis({ vus, figures }, temps) {
    pixels();
    // Gardiens : zone du coup marquée au sol pendant l'élan (frappe du golem :
    // tout autour ; langue du crapaud : droit devant)
    for (const e of figures) {
      const a = e.att;
      if (!a?.coup || e.ta >= a.coup[0]) continue;
      const clignote = 0.14 + 0.1 * Math.sin(temps * 30);
      ctx.beginPath();
      if (a.zone === 'cercle') anneau(e.px, Y(e.y), L(a.rayon), 2);
      else if (a.zone === 'ligne') trait(X(e.x + e.face * a.debut), Y(e.y), X(e.x + e.face * a.portee), Y(e.y), Math.max(2, L(a.hauteur * 0.6)));
      else if (a.zone === 'devant') anneau(e.px, Y(e.y), L(a.rayon), 2, { debut: e.face > 0 ? -Math.PI / 2 : Math.PI / 2, fin: e.face > 0 ? Math.PI / 2 : (3 * Math.PI) / 2 });
      remplir('#ff4060', a.zone === 'cercle' ? clignote + 0.25 : clignote);
    }
    // Avertissement de charge (chefs, squelettes)
    for (const e of vus.concat(figures)) {
      if (e.ia !== 'prepare') continue;
      ctx.beginPath();
      trait(e.px, e.py, X(e.x + e.cx * e.portee), Y(e.y + e.cy * e.portee), Math.max(2, Math.round(e.pr * 1.6)));
      remplir('#ff4060', 0.16 + 0.1 * Math.sin(temps * 30));
    }
  }

  // Ennemis en boules (une partie d'entre eux : une bande de profondeur), groupés par type.
  function dessinerBoules(vus, etat, temps) {
    if (!vus.length) return;
    pixels();
    const j = etat.joueur;
    const parType = {};
    for (const e of vus) (parType[e.type] ||= []).push(e);
    // Élites et chefs : liseré doré (violet pour ceux d'un autel de défi)
    const chefs = vus.filter((e) => e.elite || TYPES[e.type].chef);
    if (chefs.length) {
      ctx.beginPath();
      for (const e of chefs) disque(e.px, e.py, e.pr + 2);
      remplir(U.encre);
      for (const leg of [false, true]) {
        const l = chefs.filter((e) => !!e.legendaire === leg);
        if (!l.length) continue;
        ctx.beginPath();
        for (const e of l) disque(e.px, e.py, e.pr + 1);
        remplir(leg ? U.objets.coffreLegendaire : U.objets.coffre);
      }
    }
    // Corps, groupés par type : contour, ombre, corps décalé (lumière en haut à gauche), reflet
    for (const type in parType) {
      const t = teintesDe(type);
      const l = parType[type];
      ctx.beginPath();
      for (const e of l) disque(e.px, e.py, e.pr);
      remplir(t.contour);
      ctx.beginPath();
      for (const e of l) disque(e.px, e.py, e.pr - 1);
      remplir(t.ombre);
      ctx.beginPath();
      for (const e of l) if (e.pr > 2) disque(e.px - 1, e.py - 1, e.pr - 2);
      remplir(t.corps);
      ctx.beginPath();
      for (const e of l) {
        if (e.pr < 4) continue;
        const hx = e.px - Math.ceil(e.pr * 0.5);
        const hy = e.py - Math.ceil(e.pr * 0.55);
        ctx.rect(hx, hy, 2, 1);
        ctx.rect(hx, hy + 1, 1, 1);
      }
      remplir(t.reflet);
    }
    // Gel (sablier, pendule ou givre)
    const geles = etat.gel > 0 ? vus : vus.filter((e) => e.gele > 0);
    if (geles.length) {
      ctx.beginPath();
      for (const e of geles) disque(e.px, e.py, e.pr - 1);
      remplir('#9fd8ff', 0.55);
    }
    // Flash blanc quand ils prennent un coup
    for (const force of [1, FC.reste]) {
      const touches = vus.filter((e) => forceFlash(e) === force);
      if (!touches.length) continue;
      ctx.beginPath();
      for (const e of touches) disque(e.px, e.py, e.pr + (force === 1 ? 1 : 0));
      remplir(FC.couleur, force);
    }
    // Yeux tournés vers le joueur
    ctx.beginPath();
    for (const e of vus) {
      let dx;
      let dy;
      if (e.lx !== undefined) {
        dx = e.lx;
        dy = e.ly;
      } else {
        const d = Math.hypot(j.x - e.x, j.y - e.y) || 1;
        dx = (j.x - e.x) / d;
        dy = (j.y - e.y) / d;
      }
      const R = e.pr;
      const ex = e.px + dx * R * 0.35;
      const ey = e.py + dy * R * 0.35 - R * 0.15;
      const o = Math.max(1.2, R * 0.32);
      const t = R >= 9 ? 2 : 1;
      ctx.rect(Math.round(ex - dy * o), Math.round(ey + dx * o), t, t + (R >= 5 ? 1 : 0));
      ctx.rect(Math.round(ex + dy * o), Math.round(ey - dx * o), t, t + (R >= 5 ? 1 : 0));
    }
    remplir(U.encre);
    // Barre de vie des élites et des chefs
    for (const e of chefs) barreVie(e.px, e.py - e.pr - 7, Math.max(8, Math.round(e.pr * 1.6)), e.pv / e.pvMax);
  }

  // Ennemis en images (triés du plus loin au plus proche).
  function dessinerFigures(figures, etat) {
    const j = etat.joueur;
    pixels();
    if (figures.length) {
      for (const e of figures) {
        const { img, ax, ay } = imageEnnemi(e, j);
        // Pendant le blanc plein du flash, il s'écrase sous le coup (pieds fixes).
        const force = forceFlash(e);
        const ex = force === 1 ? FC.ecrase[0] : 1;
        const ey = force === 1 ? FC.ecrase[1] : 1;
        const w = Math.round(img.width * ex);
        const h = Math.round(img.height * ey);
        const x = e.px - Math.round(ax * ex);
        const y = e.pied - Math.round(ay * ey);
        const a = opacite(e);
        ctx.globalAlpha = a;
        // Élites : liseré doré tout autour (violet pour ceux d'un autel de défi)
        if (e.elite) {
          // (autour de l'image en relief : son trait ajouté ne cache pas le liseré)
          const c = teinte(enRelief(img), e.legendaire ? U.objets.coffreLegendaire : U.objets.coffre);
          ctx.drawImage(c, x - 1, y, w, h);
          ctx.drawImage(c, x + 1, y, w, h);
          ctx.drawImage(c, x, y - 1, w, h);
          ctx.drawImage(c, x, y + 1, w, h);
        }
        ctx.drawImage(enRelief(img), x, y, w, h);
        // Gel (sablier, pendule ou givre), puis flash blanc quand il prend un coup
        if (etat.gel > 0 || e.gele > 0) {
          ctx.globalAlpha = 0.55 * a;
          ctx.drawImage(teinte(img, '#9fd8ff'), x, y, w, h);
        }
        if (force > 0) {
          ctx.globalAlpha = force * a;
          ctx.drawImage(teinte(img, FC.couleur), x, y, w, h);
        }
        ctx.globalAlpha = 1;
      }
      for (const e of figures) if (e.elite) barreVie(e.px, e.pied - spritesEnnemis[e.type].hauteur - 6, Math.max(12, Math.round(e.pr * 1.6)), e.pv / e.pvMax);
    }
  }

  function dessinerTirsEnnemis(etat, visible) {
    pixels();
    const tirs = etat.tirsEnnemis.filter((b) => visible(b.x, b.y, 10));
    if (tirs.length) {
      const R = Math.max(2, Math.round(6 * r.z));
      ctx.beginPath();
      for (const b of tirs) disque(X(b.x), Y(b.y), R);
      remplir(U.tirEnnemi.contour);
      ctx.beginPath();
      for (const b of tirs) if (b.sorte !== 'eau') disque(X(b.x), Y(b.y), R - 1);
      remplir(U.tirEnnemi.couleur);
      // Crachat du crapaud : gouttes d'eau
      ctx.beginPath();
      for (const b of tirs) if (b.sorte === 'eau') disque(X(b.x), Y(b.y), R - 1);
      remplir('#7fd4ff');
      ctx.beginPath();
      for (const b of tirs) ctx.rect(X(b.x) - 1, Y(b.y) - 1, 1, 1);
      remplir('#ffd0d8');
    }
  }

  // ---------- Décor (arbres, buissons, rochers) et tri par profondeur ----------
  // Le décor visible (U.decor dit comment dessiner chaque sorte) : son ombre est
  // posée au sol avec les autres (dessinerOmbres), l'objet est dessiné à sa
  // place parmi les personnages.
  const decorVu = [];
  const caseDecor = (o) => {
    const u = U.decor[o.sorte];
    return [Math.min(9, Math.floor(o.v * 10)) * u.case, (o.stade - 1) * u.case];
  };
  function trouverDecor(etat, vue) {
    // Les arbres dépassent vers le haut : on prend des pieds jusque sous l'écran
    // (le saule, le plus grand : ~120 px de demi-largeur, ~200 px de haut).
    decorDans(etat, vue.x0 - 210, vue.y0 - 40, vue.x1 + 210, vue.y1 + 360, decorVu);
    if (etat.zone) decorVu.push({ x: etat.zone.marchand.x, y: etat.zone.marchand.y, marchand: true }); // dans la clairière
    // Portails du marchand : leur arche (U.portail), triée un peu au-dessus de
    // leur centre (le pied de l'anneau) : qui se tient sur les marches passe devant.
    for (const s of etat.sanctuaires) {
      if (s.type === 'portail' && s.x > vue.x0 - 200 && s.x < vue.x1 + 200 && s.y > vue.y0 - 60 && s.y < vue.y1 + 260) decorVu.push({ x: s.x, y: s.y - PIED_PORTAIL, portail: s });
    }
    decorVu.sort((a, b) => a.y - b.y);
  }
  // Transparence du décor quand le joueur passe derrière : elle glisse vers sa
  // cible au lieu de sauter (ESTOMPE.vitesse : ~95 % du chemin en 3 / vitesse s).
  const ESTOMPE = { alpha: 0.45, vitesse: 11 };
  const fondus = new WeakMap(); // objet du décor → opacité actuelle
  function dessinerElementDecor(o, j, dt) {
    const u = U.decor[o.sorte];
    const img = image(u.planche);
    if (!img) return;
    let [sx, sy] = caseDecor(o);
    if (u.images) sx = (Math.floor(r.temps * u.vitesse) % u.images) * u.case; // animé (le feu de camp)
    const x = X(o.x) - u.ancre[0];
    const y = Y(o.y) - u.ancre[1];
    // Le joueur passe derrière (ses pieds plus haut que le pied de l'objet, et
    // sa silhouette sous l'objet) : l'objet devient transparent.
    let alpha = 1;
    if (u.estompe && (o.stade > 1 || o.camp)) {
      let cible = 1;
      if (j.y + 12 < o.y) {
        const jx = X(j.x);
        const jy = Y(j.y + 12);
        const m = u.estompe === true ? u.case * 0.4 : u.estompe; // demi-largeur de la zone (px)
        if (jx + 10 > x + u.case / 2 - m && jx - 10 < x + u.case / 2 + m && jy > y + u.case * 0.1 && jy - 38 < y + u.ancre[1]) cible = ESTOMPE.alpha;
      }
      const avant = fondus.get(o);
      alpha = avant === undefined ? cible : avant + (cible - avant) * (1 - Math.exp(-dt * ESTOMPE.vitesse));
      if (Math.abs(alpha - cible) < 0.01) alpha = cible;
      fondus.set(o, alpha);
    }
    if (u.frise) {
      // Une frise (le mur de la terrasse) : la case du milieu, et des deux
      // côtés la colonne 0, collées au pixel près ; au-dessus, sa tuile
      // `dessus` jusqu'en haut de l'écran.
      const [p, n] = u.frise;
      for (let i = -n; i <= n; i++) ctx.drawImage(img, i ? 0 : sx, sy, u.case, u.case, x + i * p, y, u.case, u.case);
      const t = u.dessus && image(u.dessus);
      if (t) for (let yy = y - t.height; yy > -t.height; yy -= t.height) for (let i = -n; i <= n; i++) ctx.drawImage(t, x + i * p, yy);
      return;
    }
    ctx.globalAlpha = alpha;
    // Vent : le haut du feuillage penche avec les rafales de l'herbe, le pied
    // ne bouge pas. On dessine par bandes de 4 lignes, chacune décalée au pixel.
    const p = u.vent && vent ? vent.pencher(o.x * r.z, o.y * r.z, r.temps, SANS_PIEDS).penche : 0;
    const dec = Math.max(-u.vent, Math.min(u.vent, Math.round((p * u.vent) / 3)));
    if (!dec) ctx.drawImage(img, sx, sy, u.case, u.case, x, y, u.case, u.case);
    else {
      const H = u.ancre[1];
      for (let yb = 0; yb < u.case; yb += 4) {
        const h = Math.min(4, u.case - yb);
        const k = Math.max(0, (H - yb - h / 2) / H);
        ctx.drawImage(img, sx, sy + yb, u.case, h, x + Math.round(dec * k * k), y + yb, u.case, h);
      }
    }
    ctx.globalAlpha = 1;
  }
  // Ennemis, joueur et décor, du plus loin (en haut) au plus proche (en bas).
  // Les ennemis en boules restent groupés : on ne coupe qu'entre deux éléments
  // du décor. Dans une bande : boules, puis ennemis en images, puis le joueur.
  function dessinerParProfondeur(etat, { vus, figures }, temps, dt) {
    const j = etat.joueur;
    const pied = (e) => e.y + e.r;
    vus.sort((a, b) => pied(a) - pied(b));
    figures.sort((a, b) => pied(a) - pied(b));
    let iv = 0;
    let fi = 0;
    let joueurFait = false;
    const jusqua = (y) => {
      const v0 = iv;
      while (iv < vus.length && pied(vus[iv]) < y) iv++;
      if (iv > v0) dessinerBoules(vus.slice(v0, iv), etat, temps);
      const f0 = fi;
      while (fi < figures.length && pied(figures[fi]) < y) fi++;
      if (fi > f0) dessinerFigures(figures.slice(f0, fi), etat);
      if (!joueurFait && j.y + 12 < y) {
        joueurFait = true;
        dessinerJoueur(etat, temps, dt);
      }
    };
    for (const o of decorVu) {
      jusqua(o.y);
      pixels();
      if (o.marchand) dessinerMarchand(o, j, temps);
      else if (o.portail) dessinerArche(o.portail, j, temps, dt);
      else dessinerElementDecor(o, j, dt);
    }
    jusqua(Infinity);
  }

  // Le marchand de la clairière (U.marchand) : au repos, tourné vers le joueur.
  function dessinerMarchand(o, j, temps) {
    const M = U.marchand;
    const img = avecContour(image(M.repos.image), M.case, M.case);
    if (!img) return;
    const n = Math.floor(temps * M.repos.vitesse) % M.repos.images;
    const miroir = j.x < o.x;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.translate(X(o.x), Y(o.y));
    if (miroir) ctx.scale(-1, 1);
    ctx.drawImage(img, n * M.case, 0, M.case, M.case, -M.ancre[0], -M.ancre[1], M.case, M.case);
    ctx.restore();
  }

  // Au-dessus du marchand, quand on est assez près : « E Marchander ».
  function dessinerInvite(etat) {
    const z = etat.zone;
    if (!z?.pres) return;
    const g = ecranCtx;
    const s = Math.max(1, Math.round(1.6 * r.ech));
    const x = Math.round((X(z.marchand.x) + r.fx - MARGE) * r.ech);
    const y = Math.round((Y(z.marchand.y) - U.marchand.ancre[1] - 10 + Math.sin(r.temps * 4) * 1.5 + r.fy - MARGE) * r.ech);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${10 * s}px ${POLICE}`;
    const texte = U.marchand.invite;
    g.fillStyle = U.encre;
    for (const [ox, oy] of CONTOUR) g.fillText(texte, x + ox * s, y + oy * s);
    g.fillStyle = '#f4d58d';
    g.fillText(texte, x, y);
  }

  // Au-dessus des coffres payants proches : leur prix (un nombre et une
  // pièce), doré si on peut payer, rouge sinon. Il apparaît en fondu en
  // montant un peu quand on approche, et repart de même quand on s'éloigne.
  const apparitionPrix = new WeakMap(); // coffre -> 0..1
  function dessinerPrixCoffres(etat, dt) {
    if (etat.zone) return;
    const j = etat.joueur;
    const prix = prixCoffrePayant(etat.temps);
    const g = ecranCtx;
    const s = Math.max(1, Math.round(r.ech)); // pixels d'écran par pixel de police
    const texte = String(prix);
    const couleur = etat.or >= prix ? '#f4d58d' : '#ff7a7a';
    const o2 = U.objets;
    const piece = petit('piece', { K: o2.pieceContour, Y: o2.piece, L: '#fff1a8', W: '#ffffff', D: '#b5821f' }, 'piece0', DESSINS.piece[0]);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `${10 * s}px ${POLICE}`;
    const lt = g.measureText(texte).width;
    const lp = piece.width * s;
    const ecart = 2 * s;
    for (const o of etat.objets) {
      if (o.type !== 'coffrePayant') continue;
      const d2 = (o.x - j.x) ** 2 + (o.y - j.y) ** 2;
      if (d2 > 420 * 420) {
        apparitionPrix.delete(o);
        continue;
      }
      const cible = d2 < 170 * 170 ? 1 : 0;
      let a = apparitionPrix.get(o) ?? 0;
      a = cible > a ? Math.min(1, a + dt * 5) : Math.max(0, a - dt * 4);
      apparitionPrix.set(o, a);
      if (a <= 0) continue;
      const e = 1 - (1 - a) ** 3; // décélère en arrivant
      const x0 = Math.round((X(o.x) + r.fx - MARGE) * r.ech - (lt + ecart + lp) / 2);
      const y = Math.round((Y(o.y) - 20 + (1 - e) * 6 + Math.sin(r.temps * 3 + o.x) * 1 + r.fy - MARGE) * r.ech);
      g.globalAlpha = e;
      g.fillStyle = U.encre;
      for (const [ox, oy] of CONTOUR) g.fillText(texte, x0 + ox * s, y + oy * s);
      g.fillStyle = couleur;
      g.fillText(texte, x0, y);
      g.drawImage(piece, x0 + lt + ecart, Math.round(y - (piece.height * s) / 2), lp, piece.height * s);
    }
    g.globalAlpha = 1;
  }

  function dessinerJoueur(etat, temps, dt) {
    const j = etat.joueur;
    const vitesse = Math.hypot(j.vx, j.vy);
    const vitesseMax = Math.max(1, j.vitesse * j.mod.vitesse);
    const vitesseAvant = r.vitesseJoueur ?? vitesse;
    const acceleration = dt > 0 ? (vitesse - vitesseAvant) / dt : 0;
    const depart = j.bouge && j.tiretActif <= 0 ? Math.max(0, Math.min(1, acceleration / MOUVEMENT.animation.accelerationMax)) : 0;
    const arret = !j.bouge && j.tiretActif <= 0 && j.elan < 0.1 ? Math.max(0, Math.min(1, -acceleration / MOUVEMENT.animation.freinageMax)) : 0;
    const virage = j.bouge && vitesse > vitesseMax * 0.45 ? (j.vx * j.dirY - j.vy * j.dirX) / vitesse : 0;
    const inclinaison = Math.max(-1, Math.min(1, virage)) * MOUVEMENT.animation.inclinaison;
    const echelleX = 1 + depart * MOUVEMENT.animation.etirement - arret * MOUVEMENT.animation.etirement * 0.75;
    const echelleY = 1 - depart * MOUVEMENT.animation.etirement * 0.55 + arret * MOUVEMENT.animation.etirement * 0.75;
    r.vitesseJoueur = vitesse;
    r.poussiereVirage = Math.max(0, r.poussiereVirage - dt);
    if (dt > 0 && j.bouge && j.tiretActif <= 0 && vitesse > vitesseMax * 0.55 && Math.abs(virage) > MOUVEMENT.animation.seuilVirage && r.poussiereVirage <= 0) {
      souffler(U.poussiere?.roulade?.trainee, j.x, j.y + 12, j.vx || j.dirX, POUSSIERE_JOUEUR);
      r.poussiereVirage = MOUVEMENT.animation.poussiereVirage;
    }
    // De quel côté regarde le personnage (vue de profil)
    r.regardGauche = j.cote < 0; // décidé par la mécanique (c'est aussi le côté du coup de poing)
    pixels();
    const cx = X(j.x);
    const cy = Y(j.y);
    // Poussière de la roulade : un élan au départ, des bouffées pendant qu'il
    // roule, une à l'arrivée ; chaque fois une planche tirée au hasard.
    if (U.poussiere) {
      const m = U.poussiere.roulade;
      const pieds = j.y + 12;
      if (j.tiretActif > 0) {
        if (!r.roule) {
          r.roule = true;
          r.bouffee = 0.03;
          souffler(m.depart, j.x, pieds, j.tiretX, POUSSIERE_JOUEUR);
        } else if ((r.bouffee -= dt) <= 0) {
          r.bouffee = alea(0.04, 0.07);
          souffler(m.trainee, j.x + alea(-4, 4), pieds + alea(-2, 2), j.tiretX, POUSSIERE_JOUEUR);
        }
      } else if (r.roule) {
        r.roule = false;
        souffler(m.fin, j.x, pieds, j.tiretX, POUSSIERE_JOUEUR);
      }
    }
    // Traînée du tiret
    if (j.tiretActif > 0 && dt > 0) r.traces.push({ x: j.x, y: j.y, vie: j.tiretMega ? 0.28 : 0.22, mega: j.tiretMega, inclinaison, echelleX, echelleY, ...(perso?.pret ? imagePersonnage(j, temps) : {}) });
    let gardees = 0;
    for (const t of r.traces) {
      t.vie -= dt;
      if (t.vie <= 0) continue;
      const vieTrace = t.mega ? 0.28 : 0.22;
      const couleurTrace = t.mega ? '#ff4060' : U.joueur.trainee;
      if (t.img) poserPersonnage(t.img, t.ancre, t.x, t.y, couleurTrace, (t.vie / vieTrace) * (t.mega ? 0.7 : 0.5), t.miroir, t.inclinaison, t.echelleX, t.echelleY);
      else {
        ctx.beginPath();
        disque(X(t.x), Y(t.y), L(j.r * (0.6 + t.vie * 2)));
        remplir(couleurTrace, (t.vie / vieTrace) * (t.mega ? 0.7 : 0.45));
      }
      r.traces[gardees++] = t;
    }
    r.traces.length = gardees;
    // Fièvre : halo rouge pendant le bonus de dégâts
    if (j.fievre > 0) {
      ctx.beginPath();
      disque(cx, cy, L(j.r + 12));
      remplir(U.legendaires.fievre.couleur, 0.25 + Math.sin(temps * 20) * 0.1);
    }
    // Barre de charge du dash : la jauge segmentée du pack Pixel UI 3
    // (27×8, public/ui/jauge-*.png), posée sous les pieds et étirée à la
    // largeur de deux charges. La piste vide et la piste pleine, teintée à la
    // couleur de charge, se superposent comme dans le HUD (clip sur --p).
    // L'aura aux pieds reprend la palette partagée avec le HUD.
    const { charges: chargesDash, pret: dashPret, couleur: couleurDashPret, megaPret } = etatDash(j);
    const chargesPrecedentes = r.dashChargesPrecedentes;
    if (dashPret && (chargesPrecedentes === null || chargesPrecedentes === 0 || chargesDash > chargesPrecedentes)) {
      const couleur = couleurDashPret;
      const coeur = megaPret ? INDIC_DASH_PIEDS.rougeCoeur : chargesDash === 1 ? INDIC_DASH_PIEDS.paleCoeur : INDIC_DASH_PIEDS.violetCoeur;
      for (let i = 0; i < INDIC_DASH_PIEDS.particulesAnneau && r.particules.length < 600; i++) {
        const angle = (i / INDIC_DASH_PIEDS.particulesAnneau) * TAU;
        const vie = alea(INDIC_DASH_PIEDS.vieAnneauMin, INDIC_DASH_PIEDS.vieAnneauMax);
        const couleurParticule = i % 4 === 0 ? coeur : couleur;
        const vitesse = alea(34, 56);
        const tailles = [1.7, 2.2, 2.8];
        r.particules.push({
          x: j.x + Math.cos(angle) * j.r * 0.82,
          y: j.y + 10 + Math.sin(angle) * j.r * 0.42,
          vx: Math.cos(angle) * vitesse, vy: Math.sin(angle) * vitesse * 0.55 - 9,
          r: tailles[i % tailles.length], vie, vieMax: vie, c: couleurParticule,
        });
      }
    }
    r.dashChargesPrecedentes = dashPret ? chargesDash : 0;
    if (dt > 0) {
      r.dashParticuleTemps -= dt;
      const cadence = dashPret ? INDIC_DASH_PIEDS.cadencePrete : INDIC_DASH_PIEDS.cadenceNormale;
      let tentatives = 0;
      while (r.dashParticuleTemps <= 0 && r.particules.length < 600 && tentatives++ < 8) {
        const vie = alea(INDIC_DASH_PIEDS.vieMin, INDIC_DASH_PIEDS.vieMax);
        const couleur = dashPret
          ? couleurDashPret
          : INDIC_DASH_PIEDS.teintesNormales[Math.floor(Math.random() * INDIC_DASH_PIEDS.teintesNormales.length)];
        const coeur = dashPret && Math.random() < 0.26;
        const teinte = coeur
          ? (megaPret ? INDIC_DASH_PIEDS.rougeCoeur : chargesDash === 1 ? INDIC_DASH_PIEDS.paleCoeur : INDIC_DASH_PIEDS.violetCoeur)
          : couleur;
        const tailles = dashPret ? [1.35, 1.9, 2.5] : [1.1, 1.45, 1.8];
        r.particules.push({
          x: j.x + alea(-j.r * 0.68, j.r * 0.68), y: j.y + alea(9, 14),
          vx: alea(-13, 13), vy: alea(-24, -8), r: tailles[Math.floor(Math.random() * tailles.length)],
          vie, vieMax: vie, c: teinte,
        });
        r.dashParticuleTemps += cadence;
      }
    }
    if (j.tiretMega) {
      ctx.beginPath();
      anneau(cx, cy, L(j.r + 11), 1, { tiret: 3, trou: 2, decalage: temps * 30 });
      remplir('#ff4060', 0.8);
    }
    // Bouclier prêt : une bulle autour du joueur
    if (j.legendaires.bouclier > 0 && j.bouclierPret <= 0) {
      ctx.beginPath();
      anneau(cx, cy, L(j.r + 12), 1);
      remplir('#7fb8f0', 0.6);
    }
    // Enchantement : force de 0 à 5 selon les ennemis battus dans la partie
    const E = U.enchantement;
    r.enchant = 0;
    if (E) {
      const b = etat.stats.battus;
      const p = E.paliers;
      for (let k = 0; k < p.length; k++) {
        if (b >= p[k]) r.enchant = k + 1;
        else {
          const avant = k ? p[k - 1] : p[0] * 0.6;
          if (b > avant) r.enchant += Math.min(1, (b - avant) / (p[k] - avant)) * (k ? 1 : 0.5);
          break;
        }
      }
      // Étincelles qui montent (4e palier et plus)
      if (r.enchant >= 3.5 && dt > 0 && (r.etincelle -= dt) <= 0) {
        r.etincelle = alea(0.08, 0.2) / (r.enchant - 2.5);
        const vie = alea(0.5, 0.9);
        r.particules.push({ x: j.x + alea(-10, 10), y: j.y + alea(-22, 6), vx: alea(-8, 8), vy: alea(-70, -40), r: alea(1, 1.6), vie, vieMax: vie, c: r.enchant >= 5 ? (Math.random() < 0.5 ? E.ultime : E.ultimeClair) : E.clair });
      }
    }
    const clignote = j.intouchable > 0 ? (Math.sin(temps * 50) > 0 ? 0.45 : 0.85) : 1;
    if (perso?.pret) dessinerPersonnage(j, temps, clignote, inclinaison, echelleX, echelleY);
    else dessinerRond(j, clignote, inclinaison, echelleX, echelleY);
    // Objets à usage limité : ils tournent autour de lui (sans jamais le cacher).
    dessinerObjetsTenus(j.objets, j);
    // (La vie est affichée dans le HUD, à gauche.)
  }

  // Image d'un objet tenu, réduite une fois pour toutes s'il a une `echelle`.
  const objetsReduits = new Map();
  function imageObjet(u) {
    const img = image(u.image);
    if (!img || !u.echelle || u.echelle === 1) return img;
    let c = objetsReduits.get(u.image);
    if (!c) {
      const g = document.createElement('canvas');
      g.width = img.width;
      g.height = img.height;
      g.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
      c = reduire(g, u.echelle);
      objetsReduits.set(u.image, c);
    }
    return c;
  }
  // Un objet tenu tourne autour du joueur. Une arme (oriente) pointe vers la
  // direction visée ; tournée vers la gauche, elle est aussi retournée de haut
  // en bas pour ne pas être à l'envers. La nourriture reste droite.
  function dessinerObjetsTenus(liste, j) {
    if (!liste.length) return;
    const ang = visee(j);
    pixels();
    for (const o of liste) {
      const u = U.consommables[o.id];
      const img = u && imageObjet(u);
      if (!img) continue;
      const k = u.echelle ?? 1;
      const x = X(o.x);
      const y = Y(o.y);
      ctx.save();
      ctx.translate(x, y);
      if (CONSOMMABLES[o.id].oriente) {
        ctx.rotate(ang);
        if (Math.cos(ang) < -0.01) ctx.scale(1, -1);
      }
      ctx.drawImage(img, -Math.round(u.ancre[0] * k), -Math.round(u.ancre[1] * k));
      ctx.restore();
    }
  }

  // Silhouette colorée d'une image (flash quand on prend un coup, gel, liseré
  // des élites), gardée en mémoire pour chaque image et chaque couleur.
  function teinte(img, couleur) {
    let parCouleur = silhouettes.get(img);
    if (!parCouleur) silhouettes.set(img, (parCouleur = new Map()));
    let c = parCouleur.get(couleur);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = couleur;
    g.fillRect(0, 0, c.width, c.height);
    parCouleur.set(couleur, c);
    return c;
  }

  // Le personnage en pixel art : arrêt, marche, ou glissade pendant le tiret.
  function imagePersonnage(j, temps) {
    const sp = perso.sp;
    if (perso.type === 'grille') {
      // Vue de profil : on regarde à gauche ou à droite (image retournée).
      const m = sp.modele;
      const tiret = j.tiretActif > 0 || j.depuisTiret < 0.25;
      const nom = tiret ? 'tiret' : j.bouge ? 'marche' : 'arret';
      const liste = perso.animations[nom];
      return { img: liste[Math.floor(temps * m.animations[nom].fps) % liste.length], ancre: m.ancre, miroir: r.regardGauche };
    }
    const glissade = sp.animations.glissade;
    const depuisTiret = j.depuisTiret;
    if (sp.profil) {
      const miroir = r.regardGauche;
      if (glissade && depuisTiret < glissade.duree) {
        const liste = perso.animations.glissade;
        return { img: liste[Math.min(liste.length - 1, Math.floor((depuisTiret / glissade.duree) * liste.length))], ancre: sp.ancreAnimation, miroir };
      }
      if (j.bouge && perso.animations.marche) {
        const liste = perso.animations.marche;
        return { img: liste[Math.floor(temps * sp.animations.marche.fps) % liste.length], ancre: sp.animations.marche.ancre ?? sp.ancreAnimation, miroir };
      }
      // À l'arrêt (ou en mouvement s'il n'a pas encore de marche) : animation de repos.
      if (perso.animations.repos) {
        const liste = perso.animations.repos;
        return { img: liste[Math.floor(temps * sp.animations.repos.fps) % liste.length], ancre: sp.animations.repos.ancre ?? sp.ancreAnimation, miroir };
      }
      return { img: perso.arret, ancre: sp.ancreArret, miroir };
    }
    let img;
    let ancre = sp.ancreAnimation;
    if (glissade && depuisTiret < glissade.duree) {
      const liste = perso.animations.glissade[directionDe(j.tiretX, j.tiretY)];
      img = liste[Math.min(liste.length - 1, Math.floor((depuisTiret / glissade.duree) * liste.length))];
    } else if (j.bouge && perso.animations.marche) {
      const liste = perso.animations.marche[directionDe(j.dirX, j.dirY)];
      img = liste[Math.floor(temps * sp.animations.marche.fps) % liste.length];
    } else {
      img = perso.arret[directionDe(j.dirX, j.dirY)];
      ancre = sp.ancreArret;
    }
    return { img, ancre };
  }

  // Dessine une image du personnage à sa taille réelle (un pixel d'image =
  // un pixel du jeu), les pieds sous le point (x, y + 12) du joueur ;
  // miroir : retournée pour regarder vers la gauche.
  function poserPersonnage(img, ancre, x, y, teinteCouleur = null, alpha = 1, miroir = false, angle = 0, echelleX = 1, echelleY = 1) {
    const ax = ancre[0];
    const px = X(x);
    const py = Y(y + 12);
    const source = teinteCouleur ? teinte(img, teinteCouleur) : img;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.scale(miroir ? -echelleX : echelleX, echelleY);
    ctx.drawImage(source, -ax, -ancre[1]);
    ctx.restore();
  }

  // Reflet d'enchantement : bandes en diagonale qui glissent, découpées à la
  // forme du personnage (toile de travail réutilisée), ajoutées en lumière.
  const toileReflet = document.createElement('canvas');
  const gReflet = toileReflet.getContext('2d');
  function reflet(img, temps, force, couleur) {
    const w = img.width;
    const h = img.height;
    if (toileReflet.width !== w || toileReflet.height !== h) {
      toileReflet.width = w;
      toileReflet.height = h;
    } else gReflet.clearRect(0, 0, w, h);
    gReflet.globalCompositeOperation = 'source-over';
    gReflet.fillStyle = couleur;
    // Deux bandes, l'une large et lente, l'autre fine et plus rapide, au pixel près
    const L = w + h;
    const bandes = [[temps * (14 + force * 4), 5, 1], [temps * (23 + force * 6) + L * 0.55, 2, 0.7]];
    for (const [pos, ep, a] of bandes) {
      const d = ((pos % L) + L) % L - h;
      gReflet.globalAlpha = a;
      for (let y = 0; y < h; y++) gReflet.fillRect(Math.round(d + y * 0.6), y, ep, 1);
    }
    gReflet.globalAlpha = 1;
    // Découpé à la forme du personnage
    gReflet.globalCompositeOperation = 'destination-in';
    gReflet.drawImage(img, 0, 0);
    gReflet.globalCompositeOperation = 'source-over';
    return toileReflet;
  }

  function dessinerPersonnage(j, temps, alpha, angle = 0, echelleX = 1, echelleY = 1) {
    const { img, ancre, miroir } = imagePersonnage(j, temps);
    const e = r.enchant;
    const E = U.enchantement;
    // Liseré d'enchantement derrière lui (2e palier et plus), qui respire ; épais au 4e
    if (e > 1) {
      const u = 1 / r.z; // un pixel du jeu en unités du monde
      const souffle = 0.75 + 0.25 * Math.sin(temps * 3);
      const a = Math.min(1, (e - 1) * 0.45) * souffle * alpha;
      const coul = e >= 5 ? E.ultime : E.couleur;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) poserPersonnage(img, ancre, j.x + dx * u, j.y + dy * u, coul, a, miroir, angle, echelleX, echelleY);
      if (e > 3) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) poserPersonnage(img, ancre, j.x + dx * u, j.y + dy * u, coul, a * Math.min(1, e - 3) * 0.45, miroir, angle, echelleX, echelleY);
    }
    poserPersonnage(enRelief(img, miroir), ancre, j.x, j.y, null, alpha, miroir, angle, echelleX, echelleY);
    if (e > 0) {
      ctx.globalCompositeOperation = 'lighter';
      poserPersonnage(reflet(img, temps, e, e >= 5 ? E.ultime : E.couleur), ancre, j.x, j.y, null, Math.min(0.85, 0.25 + e * 0.15) * alpha, miroir, angle, echelleX, echelleY);
      ctx.globalCompositeOperation = 'source-over';
    }
    // Touché : blanc d'abord (0,2 s de blessure au total), puis sa teinte de blessure
    if (j.blesse > 0.2 - FC.joueur) poserPersonnage(img, ancre, j.x, j.y, FC.couleur, alpha, miroir, angle, echelleX, echelleY);
    else if (j.blesse > 0) poserPersonnage(img, ancre, j.x, j.y, U.joueur.blesse, 0.6 * alpha, miroir, angle, echelleX, echelleY);
  }

  // Sans images : le joueur est un rond avec deux yeux.
  function dessinerRond(j, alpha, angle = 0, echelleX = 1, echelleY = 1) {
    const cx = X(j.x);
    const cy = Y(j.y);
    const R = L(j.r);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(echelleX, echelleY);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    disque(0, 0, R);
    ctx.fillStyle = U.joueur.contour;
    ctx.fill();
    ctx.beginPath();
    disque(0, 0, R - 1);
    ctx.fillStyle = j.blesse > 0 ? U.joueur.blesse : U.joueur.couleur;
    ctx.fill();
    ctx.fillStyle = U.encre;
    const ex = Math.round(j.dirX * 2);
    const ey = Math.round(j.dirY * 2) - 1;
    ctx.fillRect(ex - 3, ey, 1, 2);
    ctx.fillRect(ex + 2, ey, 1, 2);
    ctx.restore();
  }

  function dessinerArmes(etat, visible, temps) {
    pixels();
    const E = U.effets;
    const jx = etat.joueur.x;
    const jy = etat.joueur.y;
    // Orbes qui tournent : boules d'eau tournées dans le sens de leur course
    const be = E.bouleEau && image(E.bouleEau.planche);
    // Boucliers : leur sprite, droit, qui flotte un peu
    for (const a of etat.joueur.armes) {
      if (!a.bloque || !a.positions.length) continue;
      const img = image(U.armes[a.id].sprite);
      if (!img) continue;
      for (let k = 0; k < a.positions.length; k++) {
        const p = a.positions[k];
        if (!visible(p.x, p.y, 30)) continue;
        const flotte = Math.round(Math.sin(temps * 5 + k * 2) * 1);
        ctx.drawImage(img, X(p.x) - (img.width >> 1), Y(p.y) - (img.height >> 1) + flotte);
      }
    }
    for (const a of etat.joueur.armes) {
      if (!a.positions.length || !be || a.bloque) continue;
      const u = E.bouleEau;
      const boucle = u.images - u.depart;
      for (let k = 0; k < a.positions.length; k++) {
        const p = a.positions[k];
        if (!visible(p.x, p.y, 30)) continue;
        // Elles tournent dans le sens des angles croissants : la course est à +90°
        const ang = Math.atan2(p.y - jy, p.x - jx) + Math.PI / 2;
        const dir = ((Math.round(ang / (TAU / 16)) % 16) + 16) % 16;
        const n = u.depart + (Math.floor(temps * u.fps + k * 3) % boucle);
        const c = caseTournee(be, (n % u.colonnes) * u.case, Math.floor(n / u.colonnes) * u.case, u.case, u.case, u.centre, dir, 16);
        const s = Math.round((c.width * 2 * a.taille * r.z) / u.corps);
        ctx.drawImage(c, X(p.x) - s / 2, Y(p.y) - s / 2, s, s);
      }
    }
    for (const a of etat.joueur.armes) {
      if (!a.positions.length || be || a.bloque) continue;
      const R = Math.max(2, Math.round(a.taille * r.z));
      const c = couleurSource(a.id);
      ctx.beginPath();
      for (const p of a.positions) disque(X(p.x), Y(p.y), R);
      remplir(U.encre);
      ctx.beginPath();
      for (const p of a.positions) disque(X(p.x), Y(p.y), R - 1);
      remplir(melanger(c, '#000000', 0.25));
      ctx.beginPath();
      for (const p of a.positions) disque(X(p.x) - 1, Y(p.y) - 1, Math.max(0, R - 2));
      remplir(c);
      ctx.beginPath();
      for (const p of a.positions) ctx.rect(X(p.x) - Math.ceil(R * 0.45), Y(p.y) - Math.ceil(R * 0.45), R >= 4 ? 2 : 1, 1);
      remplir('#ffffff', 0.9);
    }
    // Tirs : petits disques lumineux, groupés par arme
    const balles = {};
    for (const p of etat.projectiles) if (p.type === 'balle' && !p.sprite && visible(p.x, p.y, 20)) (balles[p.source] ||= []).push(p);
    const co = E.comete && image(E.comete.planche);
    for (const source in balles) {
      const l = balles[source];
      const c = couleurSource(source);
      if (co) {
        const u = E.comete;
        const img = effetTeinte(co, c);
        for (const p of l) {
          p.vieInit ??= p.vie;
          const age = p.vieInit - p.vie;
          const n = age < 0.08 ? u.depart[Math.min(u.depart.length - 1, Math.floor(age / 0.02))] : u.vol[Math.floor(temps * 14) % u.vol.length];
          const dir = ((Math.round(Math.atan2(p.vy, p.vx) / (TAU / 16)) % 16) + 16) % 16;
          const t = caseTournee(img, (n % u.colonnes) * u.l, Math.floor(n / u.colonnes) * u.h, u.l, u.h, u.tete, dir, 16);
          const s = Math.round((t.width * Math.max(5, 2 * p.r * r.z)) / u.corps);
          ctx.drawImage(t, X(p.x) - s / 2, Y(p.y) - s / 2, s, s);
        }
        continue;
      }
      ctx.beginPath();
      for (const p of l) disque(X(p.x), Y(p.y), Math.max(1, Math.round(p.r * r.z)));
      remplir(melanger(c, '#000000', 0.55));
      ctx.beginPath();
      for (const p of l) disque(X(p.x), Y(p.y), Math.max(0, Math.round(p.r * r.z) - 1));
      remplir(c);
      ctx.beginPath();
      for (const p of l) ctx.rect(X(p.x), Y(p.y) - 1, 1, 1);
      remplir('#ffffff');
    }
    // Os (arme « boomerang ») : un os qui tourne autour de son centre, aux
    // couleurs de l'icône : contour d'encre, os crème, ombre gris-bleu.
    const os = etat.projectiles.filter((p) => p.type === 'boomerang' && visible(p.x, p.y, 20));
    if (os.length) {
      const formes = os.map((p) => {
        const R = Math.max(4, Math.round(p.r * r.z * 1.2)); // demi-longueur
        const ux = Math.cos(p.rot);
        const uy = Math.sin(p.rot);
        const cx = X(p.x);
        const cy = Y(p.y);
        const k = Math.max(1.5, R * 0.32); // écart des deux bosses de chaque bout
        const bouts = [-1, 1].map((sg) => [cx + ux * R * sg, cy + uy * R * sg]);
        const bosses = bouts.flatMap(([bx, by]) => [[bx - uy * k, by + ux * k], [bx + uy * k, by - ux * k]]);
        return { R, bouts, bosses, e: Math.max(2, Math.round(R * 0.4)), b: Math.max(1, Math.round(R * 0.3)) };
      });
      const passe = (plus, coul, dx = 0, dy = 0) => {
        ctx.beginPath();
        for (const f of formes) {
          trait(f.bouts[0][0] + dx, f.bouts[0][1] + dy, f.bouts[1][0] + dx, f.bouts[1][1] + dy, f.e + 2 * plus);
          for (const [bx, by] of f.bosses) disque(Math.round(bx + dx), Math.round(by + dy), f.b + plus);
        }
        remplir(coul);
      };
      passe(1, U.encre);
      passe(0, '#a7acba');
      passe(0, '#e6deca', -0.6, -0.6);
    }
    dessinerProjectilesImages(etat, visible, temps);
  }

  // Projectiles dessinés avec l'image de leur arme (U.armes[id].projectile) :
  // éclats (tournés dans le sens du vol), haches (qui tournent sur elles-mêmes,
  // avec un contour sombre pour bien les voir), grenades (en cloche, avec leur
  // ombre au sol).
  // ORIENTATION : angle où pointe la lame dans l'image (0 = vers la droite).
  const ORIENTATION = { eclat: Math.PI / 4 };
  function dessinerProjectilesImages(etat, visible, temps) {
    for (const p of etat.projectiles) {
      if (p.type === 'boomerang' || (p.type === 'balle' && !p.sprite)) continue;
      if (!visible(p.x, p.y, 40)) continue;
      let img = image(U.armes[p.source]?.projectile);
      if (!img) continue;
      if (p.type === 'hache') img = avecContour(img);
      let angle = 0;
      let taille = 2.4 * p.r; // taille de l'image dans le monde
      let dy = 0;
      if (p.type === 'balle') {
        angle = Math.atan2(p.vy, p.vx) - (ORIENTATION[p.sprite] ?? 0);
        taille = 4.2 * p.r;
      } else if (p.type === 'hache') {
        angle = p.rot;
        taille = 3.4 * p.r;
      } else if (p.type === 'obus') {
        // (son ombre au sol, qui rétrécit quand elle monte : dessinerOmbres)
        angle = Math.sin(temps * 9 + p.x0) * 0.35;
        taille = 26;
        dy = -p.h;
      }
      const N = 16;
      const dir = ((Math.round(angle / (TAU / N)) % N) + N) % N;
      const t = caseTournee(img, 0, 0, img.width, img.height, [img.width / 2, img.height / 2], dir, N);
      const k = (taille * r.z) / img.width;
      const w = Math.max(6, Math.round(t.width * k));
      ctx.drawImage(t, Math.round(X(p.x) - w / 2), Math.round(Y(p.y + dy) - w / 2), w, w);
    }
  }

  // Case (sx, sy, w, h) d'une image, tournée de dir/N tours autour de `pivot`
  // (plus proche voisin : les pixels restent nets), gardée en mémoire. Le
  // pivot tombe au centre de la toile rendue.
  const tournees = new WeakMap();
  function caseTournee(img, sx, sy, w, h, pivot, dir, N) {
    let m = tournees.get(img);
    if (!m) tournees.set(img, (m = new Map()));
    const cle = `${sx},${sy},${dir},${N}`;
    let c = m.get(cle);
    if (c) return c;
    const D = 2 * Math.ceil(Math.max(Math.hypot(pivot[0], pivot[1]), Math.hypot(w - pivot[0], h - pivot[1]), Math.hypot(pivot[0], h - pivot[1]), Math.hypot(w - pivot[0], pivot[1])));
    c = document.createElement('canvas');
    c.width = c.height = D;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(D / 2, D / 2);
    g.rotate((dir / N) * TAU);
    g.drawImage(img, sx, sy, w, h, -pivot[0], -pivot[1], w, h);
    m.set(cle, c);
    return c;
  }
  // Image d'effet teintée de la couleur de l'arme en gardant ses nuances
  // (le blanc devient la couleur, le gris une couleur plus sombre).
  const teintesEffets = new Map();
  function effetTeinte(img, couleur) {
    if (!couleur || couleur === '#ffffff') return img;
    const cle = img.src + couleur;
    let c = teintesEffets.get(cle);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = couleur;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(img, 0, 0);
    teintesEffets.set(cle, c);
    return c;
  }
  // Image n d'une planche d'effet (colonnes × lignes de cases carrées).
  function poserEffet(u, img, n, dx, dy, k = 1, miroir = false, ax = 0) {
    const sx = (n % u.colonnes) * u.case;
    const sy = Math.floor(n / u.colonnes) * u.case;
    const w = Math.round(u.case * k);
    if (!miroir) return ctx.drawImage(img, sx, sy, u.case, u.case, dx, dy, w, w);
    ctx.save();
    ctx.translate(2 * ax, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, u.case, u.case, dx, dy, w, w);
    ctx.restore();
  }
  // Coup de poing : la traînée balaie devant le joueur (et le suit), agrandie
  // pour couvrir la portée réelle du coup ; une étincelle sur chaque ennemi touché.
  function dessinerCoup(f, j, c) {
    const u = U.effets.coup;
    const img = image(u.planche);
    if (!img) return;
    const k = (f.portee * r.z) / u.portee;
    const n = Math.min(u.images - 1, Math.floor((1 - f.vie / f.vieMax) * u.images));
    const jx = X(j.x);
    const jy = Y(j.y - 4);
    const dx = Math.round(jx - u.origine[0] * k);
    const dy = Math.round(jy - u.origine[1] * k);
    // Contour sombre d'un pixel tout autour, pour qu'elle se détache sur l'herbe
    const contour = teinte(img, U.encre);
    ctx.globalAlpha = 0.75;
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) poserEffet(u, contour, n, dx + ox, dy + oy, k, f.cote < 0, jx);
    ctx.globalAlpha = 1;
    poserEffet(u, effetTeinte(img, c), n, dx, dy, k, f.cote < 0, jx);
  }
  // Coup de lance : le trait jaillit du joueur (et le suit) dans l'une des 8
  // directions, étiré à la longueur du coup. Pour chaque direction (0 = droite,
  // 1 = bas-droite, 2 = bas… dans le sens des aiguilles d'une montre) :
  // l'orientation de l'image et s'il faut la retourner en x, en y.
  const ESTOC = [
    ['horizontale', -1, 1], ['diagonale', -1, 1], ['verticale', 1, -1], ['diagonale', 1, 1],
    ['horizontale', 1, 1], ['diagonale', 1, -1], ['verticale', 1, 1], ['diagonale', -1, -1],
  ];
  function dessinerEstoc(f, j, c) {
    const u = U.effets.estoc;
    const [nom, fx, fy] = ESTOC[f.dir];
    const o = u[nom];
    const img = image(o.planche);
    if (!img) return;
    const n = Math.min(u.images - 1, Math.floor((1 - f.vie / f.vieMax) * u.images));
    const longueur = f.longueur * r.z;
    const sx = longueur * o.echelle[0] * fx;
    const sy = longueur * o.echelle[1] * fy;
    const vertical = nom === 'verticale';
    const ix = vertical ? 0 : n * o.l;
    const iy = vertical ? n * o.h : 0;
    const px = X(j.x);
    const py = Y(j.y - 4);
    const poser = (source, ox, oy) => {
      ctx.setTransform(sx, 0, 0, sy, px + ox, py + oy);
      ctx.drawImage(source, ix, iy, o.l, o.h, -o.depart[0], -o.depart[1], o.l, o.h);
    };
    // Contour sombre d'un pixel, puis le trait teinté de la couleur de l'arme
    const contour = teinte(img, U.encre);
    ctx.globalAlpha = 0.75;
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) poser(contour, ox, oy);
    ctx.globalAlpha = 1;
    poser(effetTeinte(img, c), 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function dessinerImpact(f, c) {
    const u = U.effets.impact;
    const img = image(u.planche);
    if (!img) return;
    const n = Math.min(u.images - 1, Math.floor((1 - f.vie / f.vieMax) * u.images));
    poserEffet(u, effetTeinte(img, c), n, X(f.x) - u.case / 2, Y(f.y) - u.case / 2);
  }

  function dessinerEffets(etat) {
    pixels();
    for (const f of etat.effets) {
      const a = Math.max(0, f.vie / f.vieMax);
      const c = couleurSource(f.source);
      if (f.type === 'poing') {
        dessinerCoup(f, etat.joueur, c);
      } else if (f.type === 'impact') {
        dessinerImpact(f, c);
      } else if (f.type === 'rayon') {
        dessinerEstoc(f, etat.joueur, c);
      } else if (f.type === 'explosion') {
        // Sprite joué par dessinerExplosions (plus long que l'effet de la mécanique)
        if (!f.vu) {
          f.vu = true;
          if (r.explosions.length < 40) r.explosions.push({ x: f.x, y: f.y, r: f.r, t: 0 });
        }
      } else if (f.type === 'eclair') {
        if (!f.zig) {
          f.zig = [f.points[0]];
          for (let i = 1; i < f.points.length; i++) {
            const p = f.points[i - 1];
            const q = f.points[i];
            const nx = -(q.y - p.y);
            const ny = q.x - p.x;
            const nl = Math.hypot(nx, ny) || 1;
            for (let s = 1; s < 4; s++) {
              const k = s / 4;
              const o = alea(-12, 12);
              f.zig.push({ x: p.x + (q.x - p.x) * k + (nx / nl) * o, y: p.y + (q.y - p.y) * k + (ny / nl) * o });
            }
            f.zig.push(q);
          }
        }
        for (const [e, coul] of [[3, c], [1, '#ffffff']]) {
          ctx.beginPath();
          for (let i = 1; i < f.zig.length; i++) trait(X(f.zig[i - 1].x), Y(f.zig[i - 1].y), X(f.zig[i].x), Y(f.zig[i].y), e);
          remplir(coul, a);
        }
        if (f.explosion) {
          ctx.beginPath();
          for (let i = 1; i < f.points.length; i++) disque(X(f.points[i].x), Y(f.points[i].y), L(f.explosion * (1.2 - a * 0.4)));
          remplir(c, 0.35 * a);
        }
      }
    }
  }

  function dessinerParticules(dt) {
    const l = r.particules;
    let w = 0;
    const amorti = Math.exp(-5 * dt);
    const groupes = {};
    for (let i = 0; i < l.length; i++) {
      const p = l[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= amorti;
      p.vy *= amorti;
      p.vie -= dt;
      if (p.vie <= 0) continue;
      const palier = Math.ceil((p.vie / p.vieMax) * 3); // 3 niveaux : la particule rapetisse
      (groupes[`${p.c}|${palier}`] ||= []).push(p);
      l[w++] = p;
    }
    l.length = w;
    pixels();
    for (const k in groupes) {
      const [c, palier] = k.split('|');
      ctx.beginPath();
      for (const p of groupes[k]) {
        const s = Math.max(1, Math.round(p.r * r.z * (Number(palier) / 3) * 1.4));
        ctx.rect(X(p.x) - (s >> 1), Y(p.y) - (s >> 1), s, s);
      }
      remplir(c, palier === '1' ? 0.6 : 1);
    }
  }

  function dessinerNombres(dt) {
    const l = r.nombres;
    const g = ecranCtx;
    let w = 0;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < l.length; i++) {
      const n = l[i];
      n.vie -= dt;
      n.y -= 34 * dt;
      if (n.vie <= 0) continue;
      const st = STYLES[n.style];
      // Il apparaît plus gros et se pose en 0,08 s ; les coups fatals tremblent un peu.
      const age = (n.vieMax ?? n.vie) - n.vie;
      const s = Math.max(1, Math.round(st.echelle * r.ech)) + (age < 0.08 ? st.saut : 0); // pixels d'écran par pixel de police
      const tr = st.tremble && age < 0.2 ? Math.round(alea(-st.tremble, st.tremble) * r.ech) : 0;
      const x = Math.round((X(n.x) + r.fx - MARGE) * r.ech) + tr;
      const y = Math.round((Y(n.y) + r.fy - MARGE) * r.ech);
      g.globalAlpha = Math.min(1, n.vie / 0.25);
      g.font = `${10 * s}px ${POLICE}`;
      // Contour d'un pixel de police tout autour, et une ombre en bas à droite
      g.fillStyle = U.encre;
      for (const [ox, oy] of CONTOUR) g.fillText(n.texte, x + ox * s, y + oy * s);
      g.fillStyle = st.couleur;
      g.fillText(n.texte, x, y);
      l[w++] = n;
    }
    l.length = w;
    g.globalAlpha = 1;
  }
  const CONTOUR = [[1, 2], [2, 1], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];

  return {
    evenements,
    dessiner,
    enGel() {
      return r.gel > 0;
    },
    // Gel d'impact en cours ? (décompte en temps réel)
    gele(dt) {
      r.depuisGel += dt;
      if (r.gel <= 0) return false;
      r.gel -= dt;
      return true;
    },
    // Pour la minimap : unités du monde → pixels du sol (r.z, arrondi selon la
    // fenêtre), et la taille de la vue en unités du monde.
    vueMonde() {
      return { z: r.z, l: (r.bl - 2 * MARGE) / r.z, h: (r.bh - 2 * MARGE) / r.z };
    },
    choisirPersonnage(id) {
      persoId = id;
      perso = persoDe(id);
    },
    regler(o) {
      Object.assign(options, o);
      perso = persoDe(persoId);
      if (!options.nombres) r.nombres.length = 0;
    },
    reinitialiser() {
      r.camX = null;
      r.camY = null;
      r.cameraJoueur = null;
      r.camKickX = 0;
      r.camKickY = 0;
      r.camKickCibleX = 0;
      r.camKickCibleY = 0;
      r.avanceX = 0;
      r.avanceY = 0;
      r.vitesseJoueur = null;
      r.poussiereVirage = 0;
      r.dashParticuleTemps = 0;
      r.dashChargesPrecedentes = null;
      r.gel = 0;
      r.depuisGel = 9;
      r.particules.length = 0;
      r.coffresOuverts.length = 0;
      r.nombres.length = 0;
      r.traces.length = 0;
      r.cadavres.length = 0;
      r.debris.length = 0;
      r.poussieres.length = 0;
      r.roule = false;
      r.secousse = 0;
      r.rougeur = 0;
      r.eclat = 0;
    },
  };
}