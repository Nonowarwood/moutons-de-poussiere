// Bonus Joker : les ennemis lâchent des cartes ; ramassées dans l'ordre, elles
// forment une main de 5. À la 5e carte, la main est jouée : sa combinaison
// déclenche un événement (onde, éclairs, gel, explosions…), puis la main repart
// de zéro. Une carte : { rang: 2..14 (11 Valet, 12 Dame, 13 Roi, 14 As),
// couleur: 0 ♣, 1 ♥, 2 ♠, 3 ♦ }. Noms des combinaisons dans l'univers (U.poker).
import { exploser, infligerDegats, ennemisProches, exploserBombe } from './combat.js';
import { facteurPV } from './ennemis.js';
import { gagnerOr } from './ameliorations.js';
import { recalculerMod } from './bonus.js';

export const TAILLE_MAIN = 5;
export const DUREE_CARTE = 25; // secondes au sol avant de disparaître (elle clignote les 5 dernières)

// Chance qu'un ennemi ordinaire lâche une carte (v : valeur du bonus Joker)
// (plafonnée : au niveau max, il en tombait beaucoup trop)
export const CHANCE_CARTE_MAX = 0.045;
export const chanceCarte = (v) => Math.min(CHANCE_CARTE_MAX, 0.015 + 0.004 * v);
export const MAX_CARTES_SOL = 8; // au-delà, plus aucune carte ne tombe

// Les cartes de couleur (objets trefleCarte, coeurCarte, piqueCarte,
// carreauCarte) forcent une part des cartes dans leur couleur : 25 % par
// exemplaire ; à plusieurs, leurs parts se partagent la donne.
const OBJETS_COULEUR = ['trefleCarte', 'coeurCarte', 'piqueCarte', 'carreauCarte']; // ♣ ♥ ♠ ♦
export function tirerCarte(etat) {
  const l = etat.joueur.legendaires;
  const rang = 2 + etat.hasard.entier(13);
  const parts = OBJETS_COULEUR.map((id) => Math.min(1, 0.25 * (l[id] || 0)));
  const total = parts.reduce((a, b) => a + b, 0);
  if (total > 0) {
    let h = etat.hasard() * Math.max(1, total);
    for (let c = 0; c < 4; c++) if ((h -= parts[c]) < 0) return { rang, couleur: c };
  }
  return { rang, couleur: etat.hasard.entier(4) };
}

// Combinaison d'une main (2 à 5 cartes) : { id, indices } — indices = cartes
// qui forment le coup. Une quinte ou une couleur demande 5 cartes.
export function evaluer(cartes) {
  const parRang = new Map();
  cartes.forEach((c, i) => parRang.set(c.rang, [...(parRang.get(c.rang) || []), i]));
  const groupes = [...parRang.values()].sort((a, b) => b.length - a.length || cartes[b[0]].rang - cartes[a[0]].rang);
  const tous = cartes.map((_, i) => i);
  let couleur = false;
  let quinte = false;
  let haute = 0;
  if (cartes.length === 5) {
    couleur = cartes.every((c) => c.couleur === cartes[0].couleur);
    const rangs = [...parRang.keys()].sort((a, b) => a - b);
    if (rangs.length === 5) {
      if (rangs[4] - rangs[0] === 4) {
        quinte = true;
        haute = rangs[4];
      } else if (rangs.join() === '2,3,4,5,14') {
        quinte = true; // la petite quinte, As en bas
        haute = 5;
      }
    }
  }
  if (quinte && couleur) return { id: haute === 14 ? 'quinteRoyale' : 'quinteFlush', indices: tous };
  if (groupes[0].length === 4) return { id: 'carre', indices: groupes[0] };
  if (groupes[0].length === 3 && groupes[1]?.length === 2) return { id: 'full', indices: tous };
  if (couleur) return { id: 'couleur', indices: tous };
  if (quinte) return { id: 'quinte', indices: tous };
  if (groupes[0].length === 3) return { id: 'brelan', indices: groupes[0] };
  if (groupes[0].length === 2 && groupes[1]?.length === 2) return { id: 'doublePaire', indices: [...groupes[0], ...groupes[1]] };
  if (groupes[0].length === 2) return { id: 'paire', indices: groupes[0] };
  // Carte haute : la plus forte
  let m = 0;
  cartes.forEach((c, i) => {
    if (c.rang > cartes[m].rang) m = i;
  });
  return { id: 'carte', indices: cartes.length ? [m] : [] };
}

// Une carte ramassée : dans la main ; à la 5e, la main est jouée.
export function ajouterCarte(etat, carte) {
  const p = etat.poker;
  p.main.push(carte);
  etat.evenements.push({ type: 'carte', carte, n: p.main.length });
  const l = etat.joueur.legendaires;
  if (carte.couleur === 3 && l.carreauCarte) gagnerOr(etat, 2); // chaque ♦ : 2 pièces
  if (carte.couleur === 1 && l.coeurCarte) etat.joueur.pv = Math.min(etat.joueur.pvMax, etat.joueur.pv + 2); // chaque ♥ : 2 PV
  if (p.main.length < TAILLE_MAIN) return;
  const cartes = p.main;
  p.main = [];
  const { id, indices } = evaluer(cartes);
  etat.stats.mains = (etat.stats.mains || 0) + 1;
  jouer(etat, id, cartes);
  etat.evenements.push({ type: 'poker', id, cartes, indices });
}

// Les plus gros ennemis près du joueur (rayon r), n au plus
const tampon = [];
function plusGros(etat, r, n) {
  const j = etat.joueur;
  return ennemisProches(etat, j.x, j.y, r, tampon)
    .filter((e) => !e.mort)
    .sort((a, b) => b.pv - a.pv)
    .slice(0, n);
}

function foudroyer(etat, cibles, degats) {
  const j = etat.joueur;
  for (const e of cibles) {
    etat.effets.push({ type: 'eclair', source: 'joker', points: [{ x: j.x, y: j.y - 20 }, { x: e.x, y: e.y }], vie: 0.3, vieMax: 0.3, explosion: 0 });
    infligerDegats(etat, e, degats, 'joker', e.x - j.x, e.y - j.y, 160, true);
  }
}

// Bonus de dégâts passager (+degats, pendant duree s), affiché dans le HUD
function booster(etat, saveur, degats, duree) {
  const j = etat.joueur;
  j.boosts = j.boosts.filter((b) => b.saveur !== saveur);
  j.boosts.push({ degats, saveur, id: 'joker', fin: etat.temps + duree });
  recalculerMod(j);
}

function jouer(etat, id, cartes) {
  const j = etat.joueur;
  const f = facteurPV(etat.temps / 60); // suit la résistance des ennemis
  const D = (x) => x * f;
  switch (id) {
    case 'carte':
      gagnerOr(etat, 3);
      break;
    case 'paire': // la plus fréquente : dégâts doublés 3 s
      booster(etat, 'paire', 1, 3);
      break;
    case 'doublePaire':
      exploser(etat, j.x, j.y, 230, D(50), 'joker');
      break;
    case 'brelan':
      foudroyer(etat, plusGros(etat, 450, 3), D(110));
      break;
    case 'quinte':
      foudroyer(etat, plusGros(etat, 650, 12), D(70));
      break;
    case 'couleur': {
      const c = cartes[0].couleur;
      if (c === 1) {
        j.pv = Math.min(j.pvMax, j.pv + j.pvMax * 0.35); // ♥ soin
        etat.evenements.push({ type: 'soin' });
      } else if (c === 3) {
        gagnerOr(etat, 25); // ♦ or, et tout le butin vient à toi
        for (const g of etat.gemmes) if (!g.attire) Object.assign(g, { attire: true, v: -120 });
        for (const o of etat.objets) if ((o.type === 'piece' || o.type === 'sac') && !o.attire) Object.assign(o, { attire: true, v: -120 });
      } else if (c === 0) {
        etat.gel = Math.max(etat.gel, 4 + (j.legendaires.trefleCarte ? 2 : 0)); // ♣ tout gèle
        etat.evenements.push({ type: 'gel' });
      } else {
        booster(etat, 'pique', 1, 8 + (j.legendaires.piqueCarte ? 4 : 0)); // ♠ dégâts doublés 8 s
      }
      break;
    }
    case 'full':
      etat.gel = Math.max(etat.gel, 2);
      exploser(etat, j.x, j.y, 320, D(120), 'joker');
      break;
    case 'carre':
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        exploser(etat, j.x + Math.cos(a) * 150, j.y + Math.sin(a) * 150, 150, D(150), 'joker');
      }
      break;
    case 'quinteFlush':
      exploserBombe(etat);
      break;
    case 'quinteRoyale':
      exploserBombe(etat);
      gagnerOr(etat, 50);
      etat.objets.push({ type: 'coffreLegendaire', x: j.x + 60, y: j.y, t: 0, valeur: 0, attire: false, v: 0 });
      break;
  }
}
