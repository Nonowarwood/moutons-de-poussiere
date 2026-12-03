import { creerHasard } from './hasard.js';
import { creerEnnemi } from './ennemis.js';
import { lacherCoffre, lacherGemme, lacherObjet, peutLacherRare } from './combat.js';
import { CLAIRIERE, COFFRE_PAYANT, PORTAIL, besoinPortail } from './regles.js';

// Ce qui est posé sur le sol : objets cassables et sanctuaires.
const TAU = Math.PI * 2;
const BLOC = 700;

// ---------- Décor : bosquets, buissons, rochers ----------
// Généré par blocs comme les cassables, mais plus loin autour du joueur (deux
// blocs) pour qu'il soit déjà là quand il entre à l'écran. Chaque élément :
// { x, y (pied), sorte, stade (1 à 3), v (0 à 1, la variante dessinée), place }.
// Les arbres et les gros rochers sont solides : un cercle (cx, cy, r) près du
// pied, que ni le joueur ni les ennemis ne traversent (les tirs, si).
// Sortes : chene (feuillus : orange, bouleau jaune, bleu-vert), pin, saule
// (rare, au cœur de certains bosquets), buisson, rocher, caillou, buissonnet,
// souche ; l'univers dit comment les dessiner. Tailles en unités du monde
// (un pixel d'image = U.pixel ≈ 1,7 unité).
const PORTEE_DECOR = 2;
const DEPART_LIBRE = 300; // rien autour du point de départ
const CELLULE = 100; // grille des obstacles
const SOLIDES = { // [rayon, hauteur du centre au-dessus du pied]
  chene: { 2: [6, 3], 3: [12, 5] },
  pin: { 2: [7, 3], 3: [7, 3] },
  saule: { 3: [30, 10] },
  rocher: { 2: [18, 12], 3: [26, 18] },
  souche: { 3: [32, 18] },
};
const PLACE = { // encombrement au sol, pour espacer les éléments
  chene: [0, 20, 34, 50],
  pin: [0, 16, 26, 30],
  saule: [0, 0, 0, 130],
  buisson: [0, 16, 24, 36],
  rocher: [0, 18, 28, 40],
  caillou: [0, 8, 10, 12],
  buissonnet: [0, 10, 12, 14],
  souche: [0, 10, 14, 40],
};
// Sur la terre battue (etat.monde.terre, si on le sait), moins de végétation :
// chance qu'un élément de cette sorte n'y pousse pas.
const MOINS_SUR_TERRE = { chene: 0.75, pin: 0.75, saule: 0.9, buisson: 0.6, buissonnet: 0.5, souche: 0.5 };
const cleCase = (i, k) => (i + 32768) * 65536 + (k + 32768);
const cleBloc = (bx, by) => (bx + 32768) * 65536 + (by + 32768);

// ---------- Mares : petits étangs ----------
// Un rectangle d'eau aux coins arrondis (x0, y0, x1, y1, coin), posé avant le
// reste du décor de son bloc (rien ne pousse dedans). Solide comme les arbres :
// ni le joueur ni les ennemis n'y entrent (les tirs passent au-dessus). Le
// rectangle est la partie infranchissable ; le rendu y ajoute la berge autour
// et l'aligne sur les tuiles du sol. `v` : hasard pour le dessin.
// Désactivées le 30 nov. (rectangles trop carrés à son goût) : remettre `chance` à 0,4 pour les revoir.
const MARE = { chance: 0, largeur: [130, 240], hauteur: [110, 180], coin: 14 };

// Le point (x, y) est-il à moins de `marge` de la mare ?
function pres(M, x, y, marge) {
  return x > M.x0 - marge && x < M.x1 + marge && y > M.y0 - marge && y < M.y1 + marge;
}

// Repousse le rond o hors de la mare M (rectangle aux coins arrondis).
function sortirDeMare(o, M) {
  const c = M.coin;
  const qx = Math.max(M.x0 + c, Math.min(M.x1 - c, o.x));
  const qy = Math.max(M.y0 + c, Math.min(M.y1 - c, o.y));
  const dx = o.x - qx;
  const dy = o.y - qy;
  const min = o.r + c;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    o.x = qx + (dx / d) * min;
    o.y = qy + (dy / d) * min;
    return;
  }
  // Au cœur de la mare : on sort par le bord le plus proche.
  const g = o.x - M.x0;
  const dr = M.x1 - o.x;
  const hh = o.y - M.y0;
  const b = M.y1 - o.y;
  const p = Math.min(g, dr, hh, b);
  if (p === g) o.x = M.x0 - o.r;
  else if (p === dr) o.x = M.x1 + o.r;
  else if (p === hh) o.y = M.y0 - o.r;
  else o.y = M.y1 + o.r;
}

function genererMare(etat, bx, by, h) {
  const m = etat.monde;
  const mares = [];
  m.mares.set(cleBloc(bx, by), mares);
  if (h() >= MARE.chance) return mares;
  const l = h.entre(...MARE.largeur);
  const ht = h.entre(...MARE.hauteur);
  const cx = (bx + h.entre(0.3, 0.7)) * BLOC;
  const cy = (by + h.entre(0.3, 0.7)) * BLOC;
  const M = { x0: cx - l / 2, y0: cy - ht / 2, x1: cx + l / 2, y1: cy + ht / 2, coin: MARE.coin, mare: true, v: h() };
  if (pres(M, 0, 0, DEPART_LIBRE)) return mares;
  mares.push(M);
  // Inscrite dans toutes les cases d'obstacles qu'elle touche.
  for (let i = Math.floor(M.x0 / CELLULE); i <= Math.floor(M.x1 / CELLULE); i++) {
    for (let k = Math.floor(M.y0 / CELLULE); k <= Math.floor(M.y1 / CELLULE); k++) {
      const c = cleCase(i, k);
      if (!m.solides.has(c)) m.solides.set(c, []);
      m.solides.get(c).push(M);
    }
  }
  return mares;
}

function genererDecor(etat, bx, by) {
  const m = etat.monde;
  const liste = [];
  m.decor.set(cleBloc(bx, by), liste);
  const h = creerHasard((etat.graine ^ 0x5bd1e995 ^ Math.imul(bx, 83492791) ^ Math.imul(by, 297121507)) >>> 0);
  const x0 = bx * BLOC + 50;
  const y0 = by * BLOC + 50;
  const x1 = (bx + 1) * BLOC - 50;
  const y1 = (by + 1) * BLOC - 50;
  const mares = genererMare(etat, bx, by, h);
  // Pose un élément s'il reste de la place (sinon rien).
  const poser = (sorte, stade, x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return;
    const place = PLACE[sorte][stade];
    if (Math.hypot(x, y) < DEPART_LIBRE + place) return;
    if (MOINS_SUR_TERRE[sorte] && m.terre?.(x, y) && h() < MOINS_SUR_TERRE[sorte]) return;
    for (const M of mares) if (pres(M, x, y, place + 16)) return;
    for (const o of liste) if ((o.x - x) ** 2 + (o.y - y) ** 2 < (o.place + place) ** 2 * 0.8) return;
    const o = { x, y, sorte, stade, v: h(), place };
    const s = SOLIDES[sorte]?.[stade];
    if (s) {
      o.cx = x;
      o.cy = y - s[1];
      o.r = s[0];
      const k = cleCase(Math.floor(o.cx / CELLULE), Math.floor(o.cy / CELLULE));
      if (!m.solides.has(k)) m.solides.set(k, []);
      m.solides.get(k).push(o);
    }
    liste.push(o);
  };
  // Autour d'un point : n éléments à une distance entre d0 et d1.
  const autour = (cx, cy, n, d0, d1, choisir) => {
    for (let i = 0; i < n * 3 && n > 0; i++) {
      const a = h() * TAU;
      const d = h.entre(d0, d1);
      const avant = liste.length;
      poser(...choisir(), cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8);
      if (liste.length > avant) n--;
    }
  };
  const stade = (p3, p2) => (h() < p3 ? 3 : h() < p2 ? 2 : 1);
  const buissons = () => ['buisson', stade(0.3, 0.6)];

  // Un bosquet dans deux blocs sur trois à peu près.
  if (h() < 0.68) {
    const cx = (bx + h.entre(0.28, 0.72)) * BLOC;
    const cy = (by + h.entre(0.28, 0.72)) * BLOC;
    const genre = h();
    if (genre < 0.5) {
      if (h() < 0.2) autour(cx, cy, 1, 0, 20, () => ['saule', 3]); // un vieux saule au milieu
      autour(cx, cy, 2 + h.entier(4), 0, 140, () => ['chene', h() < 0.75 ? 3 : 2]);
      autour(cx, cy, 2 + h.entier(3), 90, 190, buissons);
      if (h() < 0.3) autour(cx, cy, 1, 80, 180, () => ['rocher', 2]);
      if (h() < 0.35) autour(cx, cy, 1, 60, 180, () => ['souche', 1 + h.entier(3)]);
    } else if (genre < 0.75) {
      autour(cx, cy, 3 + h.entier(4), 0, 130, () => ['pin', 3]);
      autour(cx, cy, 1 + h.entier(2), 70, 170, buissons);
      if (h() < 0.3) autour(cx, cy, 1, 60, 170, () => ['souche', 1 + h.entier(2)]);
    } else if (genre < 0.88) {
      autour(cx, cy, 1 + h.entier(2), 0, 110, () => ['chene', 3]);
      autour(cx, cy, 1 + h.entier(3), 40, 150, () => ['pin', 3]);
      autour(cx, cy, 2 + h.entier(2), 90, 190, buissons);
    } else {
      autour(cx, cy, 1 + h.entier(2), 0, 70, () => ['rocher', 3]);
      autour(cx, cy, 1 + h.entier(2), 40, 120, () => ['rocher', 2]);
      autour(cx, cy, 2 + h.entier(3), 50, 150, () => ['caillou', 1 + h.entier(3)]);
      autour(cx, cy, 1 + h.entier(2), 60, 150, buissons);
    }
  }
  // Quelques éléments isolés partout.
  const isoles = 3 + h.entier(3);
  for (let i = 0; i < isoles; i++) {
    const x = h.entre(x0, x1);
    const y = h.entre(y0, y1);
    const r = h();
    if (r < 0.3) poser('caillou', 1 + h.entier(3), x, y);
    else if (r < 0.58) poser('buissonnet', 1 + h.entier(3), x, y);
    else if (r < 0.78) poser('buisson', h() < 0.5 ? 1 : 2, x, y);
    else if (r < 0.88) poser('chene', h() < 0.6 ? 3 : 1 + h.entier(2), x, y);
    else if (r < 0.95) poser('souche', 1 + h.entier(2), x, y);
    else poser('rocher', 2, x, y);
  }
}

// ---------- Clairière du marchand (src/jeu/marchand.js) ----------
// Posée une fois, loin de tout : une forêt épaisse en anneau (CLAIRIERE.foret)
// autour d'un cercle d'herbe, avec quelques cailloux et buissonnets. Ses blocs
// sont remplis d'avance : genererDecorAutour n'y ajoute rien.
// La scène de la clairière (idée de Noah) : le marchand attend au pied d'un
// temple qu'on n'atteint pas ; on est en contrebas. Derrière lui, le mur de
// soutènement d'une terrasse (CLAIRIERE.mur : y de son pied) barre toute la
// scène, et le sol de la terrasse (son `dessus`, voir U.decor.mur) monte
// jusqu'en haut de l'écran : rien ne pousse derrière. Devant : l'arche
// du portail du retour, contre le mur, un chemin de pierres plates qui descend
// jusqu'à l'estrade ronde du marchand, des dalles éparses, deux stèles contre
// le mur, une colonne tombée et des cailloux
// (pack « Resurrected RPG », public/sprites/temple/ ; voir U.decor).
// [sorte, variante (colonne de la planche), x, y depuis le centre de la
// clairière, encombrement, solide [rayon, hauteur du centre au-dessus du pied,
// décalage en x] ou null]. Le marchand est en CLAIRIERE.marchand, le portail
// du retour en CLAIRIERE.sortie : le chemin entre les deux reste libre.
const [MX, MY] = CLAIRIERE.marchand;
const MUR = CLAIRIERE.mur;
export const CAMP = [
  ['mur', 0, 0, MUR, 0, null], // en frise sur toute la largeur
  // Le chemin : des dalles simples, de sortes variées, en file un peu
  // irrégulière, du pied de l'arche (CLAIRIERE.sortie) jusqu'à l'estrade
  ['dallette', 4, -4, -100, 0, null],
  ['dallette', 6, 7, -62, 0, null],
  ['dallette', 1, -8, -26, 0, null],
  ['dallette', 9, 5, 10, 0, null],
  ['dalle', 0, MX, MY - 30, 0, null],
  // Des dalles éparses : autour de l'estrade, le long du chemin, et contre le mur
  ['dallette', 2, -100, 150, 0, null],
  ['dallette', 7, 104, 160, 0, null],
  ['dallette', 4, -118, -20, 0, null],
  ['dallette', 9, 126, 6, 0, null],
  ['dallette', 1, -150, MUR + 14, 0, null],
  ['dallette', 5, 158, MUR + 22, 0, null],
  ['dallette', 8, -312, MUR + 70, 0, null],
  ['ruine', 3, -230, MUR + 18, 20, [14, 4]], // les deux stèles, contre le mur
  ['ruine', 3, 230, MUR + 18, 20, [14, 4]],
  ['ruine', 2, 262, 60, 24, [18, 6]], // une colonne tombée
  // Cailloux à gauche : un éboulis et des pierres autour ; quelques-uns à droite
  // (solides à leur taille : gros éboulis ~100 unités de large, pierres
  // ~50, moyennes ~40, cailloux ~22 ; le centre un peu au-dessus du pied)
  ['eboulis', 0, -296, -96, 70, [40, 16]],
  ['pierre', 0, -248, -70, 14, [18, 8]],
  ['pierre', 2, -320, -48, 10, [14, 5]],
  ['pierre', 6, -214, -126, 12, [18, 8]],
  ['pierre', 3, -276, -150, 8, [8, 3]],
  ['pierre', 9, -196, 34, 12, [18, 8]],
  ['pierre', 7, -300, 40, 10, [14, 5]],
  ['pierre', 4, -168, 112, 12, [18, 8]],
  ['eboulis', 1, 300, -120, 70, [40, 16]],
  ['pierre', 5, 254, -96, 12, [18, 8]],
  ['pierre', 8, 210, 120, 10, [8, 3]],
];

export function genererClairiere(etat) {
  const m = etat.monde;
  if (m.clairiere) return;
  m.clairiere = true;
  const { x: cx, y: cy, foret } = CLAIRIERE;
  const h = creerHasard((etat.graine ^ 0x6d617263) >>> 0);
  for (let bx = Math.floor((cx - foret[1] - 200) / BLOC); bx <= Math.floor((cx + foret[1] + 200) / BLOC); bx++) {
    for (let by = Math.floor((cy - foret[1] - 200) / BLOC); by <= Math.floor((cy + foret[1] + 400) / BLOC); by++) {
      m.decor.set(cleBloc(bx, by), []);
      m.mares.set(cleBloc(bx, by), []);
    }
  }
  const poses = [];
  // Rien autour du portail du retour, ni du marchand, ni sur le chemin entre les deux.
  const sx = cx + CLAIRIERE.sortie[0];
  const sy = cy + CLAIRIERE.sortie[1];
  const mx = cx + CLAIRIERE.marchand[0];
  const my = cy + CLAIRIERE.marchand[1];
  // Ni contre le mur, ni derrière : la terrasse le cache (le mur, en frise,
  // traverse toute la forêt).
  const murY = cy + CLAIRIERE.mur;
  const degage = (x, y, place) =>
    Math.hypot(x - sx, y - sy) < PORTAIL.rayon + 70 + place ||
    Math.hypot(x - mx, y - my) < 110 + place ||
    (Math.abs(x - mx) < 60 + place && y > Math.min(my, sy) && y < Math.max(my, sy)) ||
    y < murY + 10 + place;
  const poser = (sorte, stade, x, y) => {
    const place = PLACE[sorte][stade];
    if (degage(x, y, place)) return;
    for (const o of poses) if ((o.x - x) ** 2 + (o.y - y) ** 2 < (o.place + place) ** 2 * 0.7) return;
    const o = { x, y, sorte, stade, v: h(), place };
    const sol = SOLIDES[sorte]?.[stade];
    if (sol) {
      o.cx = x;
      o.cy = y - sol[1];
      o.r = sol[0];
      const k = cleCase(Math.floor(o.cx / CELLULE), Math.floor(o.cy / CELLULE));
      if (!m.solides.has(k)) m.solides.set(k, []);
      m.solides.get(k).push(o);
    }
    poses.push(o);
    m.decor.get(cleBloc(Math.floor(x / BLOC), Math.floor(y / BLOC)))?.push(o);
  };
  // Le campement du marchand (CAMP), posé d'abord : la forêt et les cailloux
  // l'évitent ensuite.
  for (const [sorte, col, dx, dy, place, solide] of CAMP) {
    const x = cx + dx;
    const y = cy + dy;
    const o = { x, y, sorte, stade: 1, v: (col + 0.5) / 10, place, camp: true }; // camp : s'estompe quand on passe derrière (rendu)
    if (solide) {
      o.cx = x + (solide[2] || 0);
      o.cy = y - solide[1];
      o.r = solide[0];
      const k = cleCase(Math.floor(o.cx / CELLULE), Math.floor(o.cy / CELLULE));
      if (!m.solides.has(k)) m.solides.set(k, []);
      m.solides.get(k).push(o);
    }
    poses.push(o);
    m.decor.get(cleBloc(Math.floor(x / BLOC), Math.floor(y / BLOC)))?.push(o);
  }
  // Les éboulis de part et d'autre de l'arche du portail du retour (U.portail,
  // dessinée par le rendu) : solides ; les marches, au milieu, restent libres.
  for (const dx of [-95, 95]) {
    const o = { cx: sx + dx, cy: sy - 4, r: 40 };
    const k = cleCase(Math.floor(o.cx / CELLULE), Math.floor(o.cy / CELLULE));
    if (!m.solides.has(k)) m.solides.set(k, []);
    m.solides.get(k).push(o);
  }
  // La forêt : de plus en plus serrée vers l'extérieur ; un anneau de
  // buissons à la lisière.
  for (let i = 0; i < 1400; i++) {
    const a = h() * TAU;
    const d = h.entre(foret[0], foret[1]);
    const r = h();
    poser(r < 0.55 ? 'chene' : r < 0.9 ? 'pin' : 'rocher', r < 0.9 ? 3 : 2, cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  for (let i = 0; i < 60; i++) {
    const a = h() * TAU;
    const d = h.entre(foret[0] - 30, foret[0] + 20);
    poser('buisson', h() < 0.5 ? 2 : 3, cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  for (let i = 0; i < 14; i++) {
    const a = h() * TAU;
    const d = h.entre(120, foret[0] - 50);
    poser(h() < 0.5 ? 'caillou' : 'buissonnet', 1 + h.entier(3), cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  for (const l of m.decor.values()) l.sort((a, b) => a.y - b.y);
}

function genererDecorAutour(etat) {
  const j = etat.joueur;
  const m = etat.monde;
  const bx = Math.floor(j.x / BLOC);
  const by = Math.floor(j.y / BLOC);
  for (let cx = bx - PORTEE_DECOR; cx <= bx + PORTEE_DECOR; cx++) {
    for (let cy = by - PORTEE_DECOR; cy <= by + PORTEE_DECOR; cy++) {
      if (!m.decor.has(cleBloc(cx, cy))) genererDecor(etat, cx, cy);
    }
  }
}

// Éléments du décor dont le pied est dans le rectangle (pour le rendu).
export function decorDans(etat, x0, y0, x1, y1, sortie) {
  sortie.length = 0;
  const m = etat.monde;
  for (let bx = Math.floor(x0 / BLOC); bx <= Math.floor(x1 / BLOC); bx++) {
    for (let by = Math.floor(y0 / BLOC); by <= Math.floor(y1 / BLOC); by++) {
      const l = m.decor.get(cleBloc(bx, by));
      if (!l) continue;
      for (const o of l) if (o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1) sortie.push(o);
    }
  }
  return sortie;
}

// Mares qui touchent le rectangle (pour le rendu).
export function maresDans(etat, x0, y0, x1, y1, sortie) {
  sortie.length = 0;
  const m = etat.monde;
  for (let bx = Math.floor(x0 / BLOC) - 1; bx <= Math.floor(x1 / BLOC) + 1; bx++) {
    for (let by = Math.floor(y0 / BLOC) - 1; by <= Math.floor(y1 / BLOC) + 1; by++) {
      const l = m.mares.get(cleBloc(bx, by));
      if (!l) continue;
      for (const M of l) if (M.x1 >= x0 && M.x0 <= x1 && M.y1 >= y0 && M.y0 <= y1) sortie.push(M);
    }
  }
  return sortie;
}

// Repousse un rond (joueur, ennemi : x, y, r) hors des obstacles : il glisse le long.
export function sortirDesObstacles(etat, o) {
  const g = etat.monde.solides;
  const ci = Math.floor(o.x / CELLULE);
  const ck = Math.floor(o.y / CELLULE);
  for (let i = ci - 1; i <= ci + 1; i++) {
    for (let k = ck - 1; k <= ck + 1; k++) {
      const l = g.get(cleCase(i, k));
      if (!l) continue;
      for (const s of l) {
        if (s.mare) {
          sortirDeMare(o, s);
          continue;
        }
        const dx = o.x - s.cx;
        const dy = o.y - s.cy;
        const min = o.r + s.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2);
        if (d < 0.001) {
          o.y = s.cy + min;
          continue;
        }
        o.x = s.cx + (dx / d) * min;
        o.y = s.cy + (dy / d) * min;
      }
    }
  }
}

// Y a-t-il un obstacle (ou, avec `tout`, n'importe quel élément du décor) à
// moins de `rayon` du point ?
function encombre(etat, x, y, rayon, tout = false) {
  const m = etat.monde;
  const bx = Math.floor(x / BLOC);
  const by = Math.floor(y / BLOC);
  for (let i = bx - 1; i <= bx + 1; i++) {
    for (let k = by - 1; k <= by + 1; k++) {
      const ms = m.mares.get(cleBloc(i, k));
      if (ms) for (const M of ms) if (pres(M, x, y, rayon + 12)) return true;
      const l = m.decor.get(cleBloc(i, k));
      if (!l) continue;
      for (const o of l) {
        if (!tout && !o.r) continue;
        const d = tout ? o.place : o.r;
        if ((o.x - x) ** 2 + ((o.cy ?? o.y) - y) ** 2 < (rayon + d) ** 2) return true;
      }
    }
  }
  return false;
}

// Objets cassables (leçon des braseros de Vampire Survivors et des pots de
// Megabonk) : on fonce dedans pour les casser, ils lâchent un objet.
const BUTIN = [
  ['piece', 36],
  ['sac', 8],
  ['coeur', 16],
  ['aimant', 10],
  ['bombe', 10],
  ['sablier', 10],
  ['petitCoffre', 10],
  ['gemme', 7],
];

function genererCassables(etat) {
  const j = etat.joueur;
  const bx = Math.floor(j.x / BLOC);
  const by = Math.floor(j.y / BLOC);
  const ici = `${bx},${by}`;
  if (etat.monde.dernierBloc === ici) return;
  etat.monde.dernierBloc = ici;
  // Deux blocs autour du joueur : avec le dézoom, l'écran dépasse un bloc.
  for (let cx = bx - 2; cx <= bx + 2; cx++) {
    for (let cy = by - 2; cy <= by + 2; cy++) {
      const k = `${cx},${cy}`;
      if (etat.monde.blocs.has(k)) continue;
      etat.monde.blocs.add(k);
      // Même graine + même bloc = mêmes objets : la carte est stable.
      const h = creerHasard((etat.graine ^ Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663)) >>> 0);
      const n = h() < 0.55 ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const x = (cx + h.entre(0.1, 0.9)) * BLOC;
        const y = (cy + h.entre(0.1, 0.9)) * BLOC;
        if (Math.hypot(x, y) < 240) continue;
        const t = h() * 10;
        if (encombre(etat, x, y, 24, true)) continue; // pas de pot dans un buisson ou contre un arbre
        etat.cassables.push({ x, y, r: 13, t });
      }
      // Un coffre payant, parfois (même graine, même place)
      if (h() < COFFRE_PAYANT.chance) {
        const x = (cx + h.entre(0.15, 0.85)) * BLOC;
        const y = (cy + h.entre(0.15, 0.85)) * BLOC;
        if (Math.hypot(x, y) >= COFFRE_PAYANT.distanceMin && !encombre(etat, x, y, 28, true)) etat.objets.push({ type: 'coffrePayant', x, y, t: 0, valeur: 0, attire: false, v: 0 });
      }
    }
  }
}

function tirerButin(etat) {
  const total = BUTIN.reduce((s, b) => s + b[1], 0);
  let x = etat.hasard() * total;
  for (const [type, p] of BUTIN) {
    x -= p;
    if (x <= 0) return type;
  }
  return 'piece';
}

function majCassables(etat) {
  const j = etat.joueur;
  const l = etat.cassables;
  const butins = 1 + (j.legendaires.tresor > 0 ? 1 : 0);
  let w = 0;
  for (let i = 0; i < l.length; i++) {
    const c = l[i];
    const dx = c.x - j.x;
    const dy = c.y - j.y;
    if (dx * dx + dy * dy < (c.r + j.r + 2) ** 2) {
      for (let k = 0; k < butins; k++) {
        let type = tirerButin(etat);
        if (!peutLacherRare(etat, type)) type = 'piece'; // même limites que sur les ennemis
        if (type === 'gemme') lacherGemme(etat, c.x, c.y, 12);
        // Clé du trésorier : un coffre normal au lieu d'un petit
        else if (type === 'petitCoffre') lacherCoffre(etat, j.legendaires.cleTresorier ? 'coffre' : 'petitCoffre', c.x, c.y);
        else lacherObjet(etat, type, c.x, c.y, type === 'sac' ? 10 : 1);
      }
      // Trousseau : parfois un petit coffre en plus
      if (j.legendaires.trousseau && etat.hasard() < 0.06 * j.legendaires.trousseau) lacherCoffre(etat, j.legendaires.cleTresorier ? 'coffre' : 'petitCoffre', c.x, c.y);
      etat.evenements.push({ type: 'casse', x: c.x, y: c.y, t: c.t });
      continue;
    }
    l[w++] = c;
  }
  l.length = w;
}

// Sanctuaires (leçon de Megabonk) : un cercle à charger en restant dedans.
// « charge » : un tirage d'amélioration ; « dore » : au moins Épique ;
// « defi » : deux élites arrivent d'un coup, chacune avec un coffre légendaire.
const PERIODE = 80; // (50 avant le 3 déc. 2026 : chaque sanctuaire est une amélioration, le build se complétait trop tôt)
const CYCLE = ['charge', 'charge', 'dore', 'charge', 'defi'];
const DUREE_CHARGE = { charge: 2.5, dore: 3.5, defi: 1.5 };
const RAYON = { charge: 76, dore: 70, defi: 62 };

function majSanctuaires(etat, dt) {
  const j = etat.joueur;
  const m = etat.monde;
  m.prochainSanctuaire -= dt;
  const actifs = etat.sanctuaires.filter((s) => !s.fait && s.type !== 'portail').length;
  if (m.prochainSanctuaire <= 0 && actifs < 2) {
    m.prochainSanctuaire = PERIODE;
    const type = CYCLE[m.nbSanctuaires % CYCLE.length];
    m.nbSanctuaires++;
    // Un endroit sans arbre ni rocher dans le cercle (huit essais au plus).
    let x = 0;
    let y = 0;
    for (let essai = 0; essai < 8; essai++) {
      const a = etat.hasard() * TAU;
      const d = etat.hasard.entre(420, 620);
      x = j.x + Math.cos(a) * d;
      y = j.y + Math.sin(a) * d;
      if (!encombre(etat, x, y, RAYON[type] + 10)) break;
    }
    etat.sanctuaires.push({ x, y, r: RAYON[type], type, charge: 0, fait: false, fin: 0, dedans: false });
    if (m.nbSanctuaires === 1) etat.evenements.push({ type: 'annonce', cle: 'sanctuaire' });
    else if (type === 'dore' && m.nbSanctuaires === 3) etat.evenements.push({ type: 'annonce', cle: 'sanctuaireDore' });
    else if (type === 'defi' && m.nbSanctuaires === 5) etat.evenements.push({ type: 'annonce', cle: 'sanctuaireDefi' });
  }
  const garder = [];
  for (const s of etat.sanctuaires) {
    const d = Math.hypot(j.x - s.x, j.y - s.y);
    if (s.fait) {
      s.fin += dt;
      if (s.fin < 1) garder.push(s);
      continue;
    }
    if (d > 2600) continue; // trop loin : il disparaît, un autre viendra
    if (s.type === 'portail') {
      majPortail(etat, s, d, dt);
      garder.push(s);
      continue;
    }
    const duree = DUREE_CHARGE[s.type] * 0.75 ** (j.legendaires.lanterne || 0); // Lanterne : plus vite
    const avant = s.charge;
    s.dedans = d < s.r;
    s.charge = s.dedans ? Math.min(1, s.charge + dt / duree) : Math.max(0, s.charge - dt / 8);
    if (Math.floor(s.charge * 4) > Math.floor(avant * 4) && s.charge < 1) etat.evenements.push({ type: 'charge', palier: Math.floor(s.charge * 4) });
    if (s.charge >= 1) {
      s.fait = true;
      if (s.type === 'defi') {
        const types = ['base', 'rapide', 'costaud', 'cracheur', 'bondisseur'];
        for (let k = 0; k < 2; k++) {
          const a = etat.hasard() * TAU;
          creerEnnemi(etat, types[etat.hasard.entier(types.length)], j.x + Math.cos(a) * 420, j.y + Math.sin(a) * 420, { elite: true, legendaire: true });
        }
        for (let k = 0; k < 20; k++) {
          const a = (k / 20) * TAU;
          creerEnnemi(etat, 'rapide', j.x + Math.cos(a) * 460, j.y + Math.sin(a) * 460);
        }
        etat.evenements.push({ type: 'annonce', cle: 'defi', fort: true });
      } else {
        etat.sanctuairesEnAttente.push(s.type === 'dore' ? 2 : 0);
        etat.stats.sanctuaires++;
        etat.evenements.push({ type: 'sanctuaire' });
      }
    }
    garder.push(s);
  }
  etat.sanctuaires = garder;
}

// ---------- Portail du marchand (réglages : PORTAIL dans regles.js) ----------
// Un sanctuaire à part, rangé avec les autres (etat.sanctuaires, type
// « portail ») : on le charge en battant des ennemis à moins de PORTAIL.portee
// de lui (combat.js, tuer), puis il reste ouvert PORTAIL.ouvert secondes. Y
// entrer emmène dans la clairière du marchand (src/jeu/marchand.js).
// s.battus / s.besoin : ennemis battus / à battre ; s.ouvert : temps restant.
export const portailActif = (etat) => etat.sanctuaires.find((s) => s.type === 'portail' && !s.fait) || null;

function apparitionPortail(etat) {
  const m = etat.monde;
  const ecart = () => etat.hasard.entre(-PORTAIL.ecart, PORTAIL.ecart);
  if (m.prochainPortail === null) m.prochainPortail = PORTAIL.premier + ecart();
  if (etat.temps < m.prochainPortail || portailActif(etat)) return;
  m.prochainPortail = etat.temps + PORTAIL.periode + ecart();
  const j = etat.joueur;
  let x = 0;
  let y = 0;
  for (let essai = 0; essai < 8; essai++) {
    const a = etat.hasard() * TAU;
    const d = etat.hasard.entre(420, 620);
    x = j.x + Math.cos(a) * d;
    y = j.y + Math.sin(a) * d;
    // L'arche (U.portail) est bien plus large que le cercle : on lui cherche
    // une place sans arbre ni buisson, un peu au-dessus de son pied.
    if (!encombre(etat, x, y - 40, PORTAIL.degage, true)) break;
  }
  etat.sanctuaires.push({ x, y, r: PORTAIL.rayon, type: 'portail', charge: 0, battus: 0, besoin: besoinPortail(etat.temps), ouvert: 0, fait: false, fin: 0, dedans: false });
  etat.evenements.push({ type: 'annonce', cle: 'portail' });
}

// Un portail ouvert emporte le joueur s'il y reste PORTAIL.canal secondes
// (s.canal : temps passé dedans ; dehors, il redescend deux fois plus vite).
// Renvoie true quand c'est fait. Sert aussi au portail du retour (marchand.js).
export function canaliser(etat, s, dt) {
  const avant = s.canal || 0;
  s.canal = s.dedans ? Math.min(PORTAIL.canal, avant + dt) : Math.max(0, avant - 2 * dt);
  if (s.dedans && Math.floor((s.canal / PORTAIL.canal) * 4) > Math.floor((avant / PORTAIL.canal) * 4) && s.canal < PORTAIL.canal) {
    etat.evenements.push({ type: 'charge', palier: Math.floor((s.canal / PORTAIL.canal) * 4) });
  }
  if (s.canal < PORTAIL.canal) return false;
  etat.evenements.push({ type: 'sanctuaire' });
  return true;
}

function majPortail(etat, s, d, dt) {
  s.dedans = d < s.r;
  if (s.ouvert > 0) {
    s.ouvert -= dt;
    // Tant qu'on est dedans, il ne se referme pas.
    if (canaliser(etat, s, dt)) {
      s.fait = true;
      etat.teleportEnAttente = 'clairiere'; // main.js joue la transition et fait le voyage
    } else if (s.ouvert <= 0 && !s.dedans) {
      s.fait = true;
      etat.evenements.push({ type: 'annonce', cle: 'portailFerme' });
    }
    return;
  }
  const avant = s.charge;
  s.charge = Math.min(1, s.battus / s.besoin);
  if (Math.floor(s.charge * 4) > Math.floor(avant * 4) && s.charge < 1) etat.evenements.push({ type: 'charge', palier: Math.floor(s.charge * 4) });
  if (s.charge >= 1) {
    s.ouvert = PORTAIL.ouvert;
    etat.evenements.push({ type: 'sanctuaire' }, { type: 'annonce', cle: 'portailOuvert', fort: true });
  }
}

export function majMonde(etat, dt) {
  genererDecorAutour(etat);
  genererCassables(etat);
  majCassables(etat);
  apparitionPortail(etat);
  majSanctuaires(etat, dt);
}
