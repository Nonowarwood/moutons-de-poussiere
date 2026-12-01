import { facteurPV } from './ennemis.js';
import { recalculerMod } from './bonus.js';

// Objets à usage limité (idée de Noah). Un objet obtenu tourne autour du
// joueur (un tour complet, en orbite) ; la touche E utilise le premier. Quand
// ses charges sont épuisées, il disparaît. Mécanique seulement : noms et
// images dans l'univers (consommables).
export const MAX_OBJETS = 3; // au-delà, le plus ancien laisse sa place
// L'orbite ne doit jamais cacher le chevalier : il tient dans une ellipse de
// 27 × 33 unités autour de sa poitrine ; les objets tournent à CORPS (sa plus
// grande demi-taille et une marge) plus la demi-longueur du plus grand objet tenu.
const CORPS = 37;
const CENTRE = -20; // sa poitrine (le centre du joueur est à ses hanches)
const VITESSE_ORBITE = 2.2; // radians par seconde (un tour en ~3 s)
const TAU = Math.PI * 2;
const ecart = (a, b) => ((((a - b + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

// Nourriture (usage unique) : elle soigne une part des PV max et donne un effet
// passager selon sa saveur. Manger la même saveur relance la durée (pas de cumul).
//   sucré : soigne un peu, plus rapide, dash rechargé plus vite ;
//   salé : soigne un peu plus, plus résistant, plus de dégâts.
export const SAVEURS = {
  sucre: { soin: 0.12, duree: 12, vitesse: 0.25, tiret: 0.5 },
  sale: { soin: 0.22, duree: 12, armure: 0.3, degats: 0.25 },
};
const aliment = (saveur) => ({ famille: 'soin', saveur, charges: 1, attente: 0, taille: [20, 20], utiliser: manger });

// famille : les coffres tirent d'abord une famille (à chances égales), puis un
// objet dedans : le fusil n'est pas noyé parmi les huit plats.
// taille : demi-longueur et demi-épaisseur de l'image, en unités du jeu ;
// oriente : l'objet pointe vers la direction visée (sinon il reste droit).
export const CONSOMMABLES = {
  // Fusil à pompe : 5 coups ; chacun lâche une gerbe de plombs dans la
  // direction où va le joueur (calée sur les 8 directions).
  fusil: { famille: 'attaque', charges: 5, attente: 0.35, taille: [27, 8], oriente: true, utiliser: tirerFusil },
  gaufre: aliment('sucre'),
  chocolat: aliment('sucre'),
  confiture: aliment('sucre'),
  brioche: aliment('sucre'),
  raviolis: aliment('sale'),
  oeuf: aliment('sale'),
  poulet: aliment('sale'),
  steak: aliment('sale'),
};

export function donnerObjet(etat, id) {
  const j = etat.joueur;
  if (j.objets.length >= MAX_OBJETS) j.objets.shift();
  j.objets.push({ id, charges: CONSOMMABLES[id].charges, attente: 0, x: j.x, y: j.y });
  etat.evenements.push({ type: 'annonce', cle: `objet_${id}` });
}

// Un objet au hasard (pour les coffres à objet) : une famille, puis un objet de cette famille.
export function objetAuHasard(etat) {
  const familles = [...new Set(Object.values(CONSOMMABLES).map((c) => c.famille))];
  const famille = familles[etat.hasard.entier(familles.length)];
  const ids = Object.keys(CONSOMMABLES).filter((id) => CONSOMMABLES[id].famille === famille);
  return ids[etat.hasard.entier(ids.length)];
}

function manger(etat, o) {
  const j = etat.joueur;
  const def = CONSOMMABLES[o.id];
  const s = SAVEURS[def.saveur];
  j.pv = Math.min(j.pvMax, j.pv + s.soin * j.pvMax);
  j.boosts = j.boosts.filter((b) => b.saveur !== def.saveur);
  j.boosts.push({ ...s, saveur: def.saveur, id: o.id, fin: etat.temps + s.duree });
  recalculerMod(j);
  etat.evenements.push({ type: 'soin' });
  etat.evenements.push({ type: 'annonce', cle: `manger_${def.saveur}` });
}

// Direction visée : celle où le joueur va (ou allait), en huitièmes de tour.
export const visee = (j) => Math.round(Math.atan2(j.dirY, j.dirX) / (Math.PI / 4)) * (Math.PI / 4);

export function majConsommables(etat, dt) {
  const j = etat.joueur;
  const n = j.objets.length;
  if (n) {
    j.orbite = ((j.orbite || 0) + VITESSE_ORBITE * dt) % TAU;
    let R = 0;
    for (const o of j.objets) R = Math.max(R, CONSOMMABLES[o.id].taille[0]);
    R += CORPS;
    for (let k = 0; k < n; k++) {
      const o = j.objets[k];
      // Places réparties sur le cercle ; quand un objet arrive ou s'en va, les
      // autres glissent en douceur vers leur nouvelle place.
      const place = (k / n) * TAU;
      if (o.d === undefined) o.d = place;
      o.d += ecart(place, o.d) * Math.min(1, dt * 5);
      const a = j.orbite + o.d;
      o.x = j.x + Math.cos(a) * R;
      o.y = j.y + CENTRE + Math.sin(a) * R;
      if (o.attente > 0) o.attente -= dt;
    }
  }
  // Fin des effets passagers
  if (j.boosts.length && j.boosts.some((b) => b.fin <= etat.temps)) {
    j.boosts = j.boosts.filter((b) => b.fin > etat.temps);
    recalculerMod(j);
  }
  if (!etat.entree.utiliser) return;
  etat.entree.utiliser = false;
  const o = j.objets[0];
  if (!o || o.attente > 0) return;
  const def = CONSOMMABLES[o.id];
  def.utiliser(etat, o);
  o.attente = def.attente;
  if (--o.charges <= 0) j.objets.shift();
}

function tirerFusil(etat, o) {
  const j = etat.joueur;
  const ang0 = visee(j);
  const cx = Math.cos(ang0);
  const cy = Math.sin(ang0);
  // Les plombs suivent la force des ennemis (leurs PV grandissent avec le temps).
  const degats = 12 * facteurPV(etat.temps / 60);
  const PLOMBS = 9;
  for (let k = 0; k < PLOMBS; k++) {
    const ang = ang0 + (k / (PLOMBS - 1) - 0.5) * 0.6 + (etat.hasard() - 0.5) * 0.08;
    const v = etat.hasard.entre(600, 720);
    etat.projectiles.push({
      type: 'balle',
      source: 'fusil',
      x: o.x + cx * 16,
      y: o.y + cy * 16,
      vx: Math.cos(ang) * v,
      vy: Math.sin(ang) * v,
      r: 6,
      degats,
      perce: 2,
      vie: 0.42,
      recul: 240,
      touches: new Set(),
    });
  }
  // Éclair à la bouche du canon
  etat.effets.push({ type: 'impact', source: 'fusil', x: o.x + cx * 22, y: o.y + cy * 22, vie: 0.12, vieMax: 0.12 });
  etat.evenements.push({ type: 'fusil' });
}
