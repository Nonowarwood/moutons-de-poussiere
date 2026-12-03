// Le marchand (idée de Noah, 2 déc. 2026). Le portail (src/jeu/monde.js,
// réglages PORTAIL dans regles.js) emmène le joueur dans une autre zone : la
// clairière du marchand (CLAIRIERE). Là-bas, pas d'ennemis et le temps de la
// partie est suspendu ; on marche jusqu'au marchand, E pour lui parler, et
// on reste un instant dans le portail du retour pour revenir là où on était.
// Il vend des objets légendaires contre l'or de la partie : ce qui est
// dépensé ici ne sera pas versé à la boutique.
import { appliquerChoix, BUTIN_OBJETS, candidats, tirerObjet } from './ameliorations.js';
import { LEGENDAIRES } from './legendaires.js';
import { CAMP, canaliser, genererClairiere } from './monde.js';
import { CLAIRIERE, PORTAIL } from './regles.js';

// Ce qui appartient à la partie et reste derrière le portail pendant la visite.
const MIS_DE_COTE = ['ennemis', 'projectiles', 'zones', 'tirsEnnemis', 'ruees', 'gemmes', 'objets', 'effets', 'cassables', 'sanctuaires'];

export function entrerClairiere(etat) {
  if (etat.zone) return;
  genererClairiere(etat);
  const j = etat.joueur;
  const garde = { chef: etat.chef };
  for (const k of MIS_DE_COTE) {
    garde[k] = etat[k];
    etat[k] = [];
  }
  etat.chef = null;
  const C = CLAIRIERE;
  // Le portail du retour : on arrive dedans ; il ne s'active qu'une fois qu'on en est sorti.
  const sortie = { x: C.x + C.sortie[0], y: C.y + C.sortie[1], r: PORTAIL.rayon, type: 'portail', charge: 1, ouvert: PORTAIL.ouvert, canal: 0, fait: false, fin: 0, dedans: true, retour: true, arme: false };
  etat.sanctuaires.push(sortie);
  etat.zone = {
    type: 'clairiere',
    garde,
    retour: { x: j.x, y: j.y },
    marchand: { x: C.x + C.marchand[0], y: C.y + C.marchand[1], r: 14 },
    feu: feuDuCamp(), // pour sa lueur (rendu)
    sortie,
    etal: ouvrirEtal(etat), // le même pendant toute la visite
    pres: false, // assez près pour lui parler
  };
  arreter(j);
  j.x = sortie.x;
  j.y = sortie.y;
  etat.evenements.push({ type: 'teleport' }, { type: 'annonce', cle: 'clairiere' });
}

function feuDuCamp() {
  const f = CAMP.find((c) => c[0] === 'feu');
  return f ? { x: CLAIRIERE.x + f[2], y: CLAIRIERE.y + f[3] } : null;
}

export function quitterClairiere(etat) {
  const z = etat.zone;
  if (!z) return;
  for (const k of MIS_DE_COTE) etat[k] = z.garde[k];
  etat.chef = z.garde.chef;
  etat.zone = null;
  const j = etat.joueur;
  arreter(j);
  j.x = z.retour.x;
  j.y = z.retour.y;
  j.intouchable = Math.max(j.intouchable, 1.5); // le temps de voir où l'on est
  etat.evenements.push({ type: 'teleport' });
}

function arreter(j) {
  j.vx = j.vy = 0;
  j.elan = 0;
  j.tiretActif = 0;
  j.tiretMemoire = 0;
}

// Le voyage, quand la simulation le demande (etat.teleportEnAttente, posé par
// un portail : main.js le fait sous l'écran de transition, simuler.mjs tout de suite).
export function voyager(etat) {
  const vers = etat.teleportEnAttente;
  etat.teleportEnAttente = null;
  if (vers === 'clairiere') entrerClairiere(etat);
  else if (vers === 'monde') quitterClairiere(etat);
}

// Un pas dans la clairière (après le mouvement du joueur, simulation.js).
export function majClairiere(etat, dt) {
  const z = etat.zone;
  const j = etat.joueur;
  const C = CLAIRIERE;
  // On reste dans la clairière…
  const dx = j.x - C.x;
  const dy = j.y - C.y;
  const d = Math.hypot(dx, dy);
  if (d > C.rayon) {
    j.x = C.x + (dx / d) * C.rayon;
    j.y = C.y + (dy / d) * C.rayon;
  }
  // … au pied du mur de la terrasse (CLAIRIERE.mur)…
  const murY = C.y + C.mur + 4 - j.r;
  if (j.y < murY) j.y = murY;
  // … et on ne traverse pas le marchand.
  const m = z.marchand;
  const mx = j.x - m.x;
  const my = j.y - m.y;
  const dm = Math.hypot(mx, my);
  const min = j.r + m.r;
  if (dm < min && dm > 0.001) {
    j.x = m.x + (mx / dm) * min;
    j.y = m.y + (my / dm) * min;
  }
  z.pres = Math.hypot(j.x - m.x, j.y - m.y) < C.parler;
  const s = z.sortie;
  const ds = Math.hypot(j.x - s.x, j.y - s.y);
  s.dedans = ds < s.r;
  if (!s.arme && ds > s.r + 8) s.arme = true;
  if (s.arme && !etat.teleportEnAttente && canaliser(etat, s, dt)) etat.teleportEnAttente = 'monde';
}

export const ETALAGE = 3; // objets proposés à chaque visite
const CHANCE_MAUDIT = 0.35; // l'un des trois est parfois un objet maudit, bon marché

// Prix d'un objet : son prix de base (legendaires.js, selon sa rareté), +50 %
// par exemplaire déjà possédé ; −20 % avec le Globe.
export function prixMarchand(etat, id) {
  const n = etat.joueur.legendaires[id] || 0;
  return Math.round(LEGENDAIRES[id].prix * (1 + 0.5 * n) * (etat.joueur.legendaires.globe ? 0.8 : 1));
}

// L'étalage d'une visite : ETALAGE objets différents, chacun tiré par rareté
// (BUTIN_OBJETS.marchand), et parfois un maudit à la place du dernier.
export function ouvrirEtal(etat) {
  const etal = [];
  const pris = new Set();
  const offre = (c) => {
    pris.add(c.id);
    etal.push({ ...c, prix: prixMarchand(etat, c.id), vendu: false });
  };
  while (etal.length < ETALAGE - 1) {
    const c = tirerObjet(etat, BUTIN_OBJETS.marchand, pris);
    if (!c) break;
    offre(c);
  }
  const maudits = candidats(etat, 'legendaire', { maudits: true });
  if (maudits.length && etat.hasard() < CHANCE_MAUDIT) offre({ ...maudits[etat.hasard.entier(maudits.length)], rarete: 1 });
  else {
    const c = tirerObjet(etat, BUTIN_OBJETS.marchand, pris);
    if (c) offre(c);
  }
  return etal;
}

export const abordable = (etat, offre) => !offre.vendu && Math.floor(etat.or) >= offre.prix;

// Achète un objet de l'étalage. Renvoie true si l'achat s'est fait.
export function acheterAuMarchand(etat, offre) {
  if (!abordable(etat, offre)) return false;
  if ((etat.joueur.legendaires[offre.id] || 0) >= LEGENDAIRES[offre.id].max) return false;
  etat.or -= offre.prix;
  appliquerChoix(etat, offre);
  offre.vendu = true;
  return true;
}
