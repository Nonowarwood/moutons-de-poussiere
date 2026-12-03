import { BUTIN_RARE, echelleVue, CHANCE_COFFRE_LEGENDAIRE, CHANCE_COFFRE_LEGENDAIRE_DEFI, FLASH_COUP, MAX_GEMMES, MAX_PIECES_SOL, PORTAIL, rayonRecyclage } from './regles.js';
import { chanceJoker, periodeBouclier } from './legendaires.js';
import { FAMILLES } from './familles.js';
import { MAX_CARTES_SOL, tirerCarte } from './poker.js';
import { apresCoup, coupDuDix, modifierCoup, surBlesse, surEsquive, surTue } from './reliques.js';
import { CAUCHEMAR, chargesTiret, degatsEnnemis } from './regles.js';

// Grille de voisinage : chaque ennemi est rangé dans les cases que son cercle
// touche, pour ne tester que les ennemis proches. Les listes sont gardées
// d'une image à l'autre (moins de mémoire à recycler, moins d'à-coups).
const CELLULE = 48;
const cle = (cx, cy) => (cx + 32768) * 65536 + (cy + 32768);
const grille = new Map();
let marqueur = 0;
let menage = 0;

export function construireGrille(etat) {
  if (++menage >= 600) {
    menage = 0;
    grille.clear();
  } else for (const l of grille.values()) l.length = 0;
  for (const e of etat.ennemis) {
    if (e.mort || e.cache) continue; // un fantôme effacé ne peut pas être touché
    const x0 = Math.floor((e.x - e.r) / CELLULE);
    const x1 = Math.floor((e.x + e.r) / CELLULE);
    const y0 = Math.floor((e.y - e.r) / CELLULE);
    const y1 = Math.floor((e.y + e.r) / CELLULE);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const k = cle(cx, cy);
        const l = grille.get(k);
        if (l) l.push(e);
        else grille.set(k, [e]);
      }
    }
  }
  etat.grille = grille;
}

// Ennemis vivants dont le cercle touche le cercle (x, y, rayon).
// `sortie` : tableau réutilisé par l'appelant (chaque appelant a le sien).
export function ennemisProches(etat, x, y, rayon, sortie = []) {
  sortie.length = 0;
  const g = etat.grille;
  if (!g) return sortie;
  const m = ++marqueur;
  const x0 = Math.floor((x - rayon) / CELLULE);
  const x1 = Math.floor((x + rayon) / CELLULE);
  const y0 = Math.floor((y - rayon) / CELLULE);
  const y1 = Math.floor((y + rayon) / CELLULE);
  for (let cx = x0; cx <= x1; cx++) {
    for (let cy = y0; cy <= y1; cy++) {
      const l = g.get(cle(cx, cy));
      if (!l) continue;
      for (let i = 0; i < l.length; i++) {
        const e = l[i];
        if (e.marque === m || e.mort) continue;
        e.marque = m;
        const dx = e.x - x;
        const dy = e.y - y;
        const rr = rayon + e.r;
        if (dx * dx + dy * dy <= rr * rr) sortie.push(e);
      }
    }
  }
  return sortie;
}

// Les n ennemis vivants les plus proches, du plus proche au plus loin.
const meilleurs = [];
export function plusProches(etat, x, y, n, max = Infinity) {
  meilleurs.length = 0;
  const max2 = max * max;
  let pire = Infinity; // distance du n-ième, quand la liste est pleine
  for (const e of etat.ennemis) {
    if (e.mort || e.cache) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > max2 || (meilleurs.length >= n && d2 >= pire)) continue;
    let i = meilleurs.length;
    if (i >= n) i = n - 1;
    while (i > 0 && meilleurs[i - 1].d2 > d2) {
      meilleurs[i] = meilleurs[i - 1];
      i--;
    }
    meilleurs[i] = { e, d2 };
    if (meilleurs.length > n) meilleurs.length = n;
    if (meilleurs.length >= n) pire = meilleurs[n - 1].d2;
  }
  return meilleurs.map((m) => m.e);
}

// Distance au carré entre un point et un segment.
export function distSegment2(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const qx = x1 + t * dx - px;
  const qy = y1 + t * dy - py;
  return qx * qx + qy * qy;
}

// secondaire : dégâts d'une explosion ou d'un arc, qui ne déclenchent pas
// à leur tour les effets des objets légendaires (pas de réaction en chaîne).
export function infligerDegats(etat, e, base, source, dx = 0, dy = 0, recul = 0, secondaire = false) {
  if (e.mort || e.cache) return 0;
  const j = etat.joueur;
  const l = j.legendaires;
  let d = base * j.mod.degats;
  if (j.fievre > 0) d *= 1 + 0.6 * (l.fievre || 0);
  d = modifierCoup(etat, e, d); // objets : Premier sang, Loupe, Collier, Obsidienne, Fanion
  // Critique : ×2, +30 % par Anneau de rubis ; le Dix force un critique ×3
  const dix = !secondaire && coupDuDix(etat, source);
  const crit = dix || (j.mod.chance > 0 && etat.hasard() < j.mod.chance);
  if (dix) d *= 3;
  else if (crit) d *= 2 + 0.3 * (l.anneauRubis || 0);
  const fatal = !secondaire && l.coupFatal > 0 && etat.hasard() < 0.03 * l.coupFatal;
  if (fatal) d *= 9;
  // (un ennemi déjà à 0 PV, pas encore retiré — touché par l'explosion du
  // Détonateur qui l'a achevé — ne compte plus : sinon la stat devient négative)
  const reel = Math.max(0, Math.min(d, e.pv));
  e.pv -= d;
  if (source !== 'braise') e.flash = FLASH_COUP; // (pas de flash à chaque brûlure)
  if (recul > 0 && e.recul > 0) {
    const n = Math.hypot(dx, dy) || 1;
    e.vx += (dx / n) * recul * e.recul;
    e.vy += (dy / n) * recul * e.recul;
    // Recul plafonné : une pluie de coups ne doit pas tenir les ennemis à distance pour toujours.
    const v = Math.hypot(e.vx, e.vy);
    if (v > 260) {
      e.vx *= 260 / v;
      e.vy *= 260 / v;
    }
  }
  etat.stats.degats[source] = (etat.stats.degats[source] || 0) + reel;
  etat.evenements.push({ type: 'degat', x: e.x, y: e.y - e.r, valeur: d, crit, fatal });
  if (!secondaire) {
    // Détonateur : une explosion toutes les 0,25 s au plus (avec des dizaines de
    // coups par seconde, l'écran n'était plus qu'explosions).
    if (l.detonateur > 0 && etat.temps >= (etat.detonateurPret || 0) && etat.hasard() < 0.04 * l.detonateur) {
      etat.detonateurPret = etat.temps + 0.25;
      exploser(etat, e.x, e.y, 70 * Math.sqrt(j.mod.zone), base * 1.5, 'detonateur');
    }
    if (l.chaine > 0 && etat.hasard() < 0.05 * l.chaine) arcElectrique(etat, e, base, 'chaine');
    if (l.givre > 0 && etat.hasard() < 0.06 * l.givre) e.gele = 2;
    // Familles d'armes
    const F = j.familles;
    if (F) {
      // (Bobine, Gourde, Brindilles : la famille active va plus loin)
      if (F.foudre && etat.hasard() < FAMILLES.foudre.chance[F.foudre] + 0.03 * (l.bobine || 0)) arcElectrique(etat, e, base * FAMILLES.foudre.part, 'foudre', FAMILLES.foudre.cibles[F.foudre]);
      if (F.eau) {
        const r = Math.min(0.9, FAMILLES.eau.ralenti[F.eau] + 0.05 * (l.gourde || 0));
        e.lentForce = e.lent > 0 ? Math.max(e.lentForce || 0, r) : r;
        e.lent = Math.max(e.lent, FAMILLES.eau.temps);
      }
      if (F.braise) {
        // La brûlure garde la plus forte ; ses dégâts sont déjà comptés avec les bonus
        const dps = (d * (FAMILLES.braise.brulure[F.braise] + 0.05 * (l.brindilles || 0))) / j.mod.degats;
        e.bruleDps = e.brule > 0 ? Math.max(e.bruleDps, dps) : dps;
        e.brule = FAMILLES.braise.temps;
      }
    }
    apresCoup(etat, e, base, crit, source); // objets : Deux, Diamant
  }
  if (e.pv <= 0) tuer(etat, e);
  return d;
}

const tamponExplosion = [];
export function exploser(etat, x, y, r, degats, source) {
  for (const e of ennemisProches(etat, x, y, r, tamponExplosion)) infligerDegats(etat, e, degats, source, e.x - x, e.y - y, 90, true);
  etat.effets.push({ type: 'explosion', source, x, y, r, vie: 0.3, vieMax: 0.3 });
  etat.evenements.push({ type: 'explosion' });
}

const tamponArc = [];
// Brûlures (famille Braise) : un tic toutes les 0,5 s
export function majBrulures(etat, dt) {
  for (const e of etat.ennemis) {
    if (!(e.brule > 0) || e.mort) continue;
    e.brule -= dt;
    e.bruleT = (e.bruleT || 0) + dt;
    if (e.bruleT >= 0.5) {
      e.bruleT -= 0.5;
      infligerDegats(etat, e, e.bruleDps * 0.5, 'braise', 0, 0, 0, true);
    }
  }
}

function arcElectrique(etat, cible, degats, source, n = 3) {
  const proches = ennemisProches(etat, cible.x, cible.y, 170, tamponArc)
    .filter((e) => e !== cible)
    .sort((a, b) => (a.x - cible.x) ** 2 + (a.y - cible.y) ** 2 - ((b.x - cible.x) ** 2 + (b.y - cible.y) ** 2))
    .slice(0, n);
  for (const e of proches) {
    etat.effets.push({ type: 'eclair', source, points: [{ x: cible.x, y: cible.y }, { x: e.x, y: e.y }], vie: 0.18, vieMax: 0.18, explosion: 0 });
    infligerDegats(etat, e, degats, source, 0, 0, 0, true);
  }
}

function lacher(etat, type, x, y, valeur = 0) {
  if (type === 'piece') {
    // Trop de pièces au sol : on grossit une pièce existante (comme les gemmes).
    const pieces = etat.objets.filter((o) => o.type === 'piece');
    if (pieces.length >= MAX_PIECES_SOL) {
      pieces[etat.hasard.entier(pieces.length)].valeur += valeur;
      return;
    }
  }
  if (BUTIN_RARE[type]) etat.derniersButins[type] = etat.temps;
  const o = { type, x: x + etat.hasard.entre(-8, 8), y: y + etat.hasard.entre(-8, 8), t: 0, valeur, attire: false, v: 0 };
  etat.objets.push(o);
  return o;
}
export { lacher as lacherObjet };

// Un objet rare (cœur, aimant, bombe, sablier) peut-il tomber maintenant ?
// Délai depuis le dernier du même type, nombre au sol, et pas de sablier
// pendant que le temps est déjà figé (sinon il s'enchaîne sans fin).
export function peutLacherRare(etat, type) {
  const r = BUTIN_RARE[type];
  if (!r) return true;
  if (type === 'sablier' && etat.gel > 0) return false;
  const dernier = etat.derniersButins[type];
  if (dernier !== undefined && etat.temps - dernier < r.delai) return false;
  let n = 0;
  for (const o of etat.objets) if (o.type === type && ++n >= r.maxSol) return false;
  return true;
}

// Un coffre, qui a une petite chance d'être un coffre légendaire.
export function lacherCoffre(etat, sorte, x, y, chance = CHANCE_COFFRE_LEGENDAIRE) {
  // Clé du trésorier : coffres légendaires trois fois plus fréquents
  const legendaire = etat.hasard() < chance * (1 + etat.joueur.mod.chance) * (etat.joueur.legendaires.cleTresorier ? 3 : 1);
  return lacher(etat, legendaire ? 'coffreLegendaire' : sorte, x, y);
}

export function tuer(etat, e, sansButin = false) {
  if (e.mort) return;
  e.mort = true;
  if (sansButin) return;
  const j = etat.joueur;
  etat.stats.battus++;
  // Portail du marchand en charge (src/jeu/monde.js) : chaque ennemi battu près de lui compte.
  // (la Lanterne le charge plus vite)
  for (const s of etat.sanctuaires) if (s.type === 'portail' && !s.fait && !(s.ouvert > 0) && (e.x - s.x) ** 2 + (e.y - s.y) ** 2 < PORTAIL.portee ** 2) s.battus += 1 / 0.75 ** (j.legendaires.lanterne || 0);
  etat.evenements.push({ type: 'mort', x: e.x, y: e.y, r: e.r, ennemi: e.type, elite: e.elite, lx: e.lx });
  lacherGemme(etat, e.x, e.y, e.xp);
  // Objet Poker (id « joker ») : une carte (toujours pour les élites et les gardiens)
  const poker = j.legendaires.joker || 0;
  if (poker && (e.elite || e.gardien || etat.hasard() < chanceJoker(poker)) && etat.objets.filter((o) => o.type === 'carte').length < MAX_CARTES_SOL) {
    etat.objets.push({ type: 'carte', carte: tirerCarte(etat), x: e.x + etat.hasard.entre(-8, 8), y: e.y + etat.hasard.entre(-8, 8), t: 0, valeur: 0, attire: false, v: 0 });
  }
  if (j.legendaires.vampire > 0 && etat.hasard() < 0.04 * j.legendaires.vampire) j.pv = Math.min(j.pvMax, j.pv + 3);
  surTue(etat, e); // objets : Collier, Trophée, Lanterne des âmes, Supernova
  if (e.type === 'boss') {
    etat.stats.boss++;
    if (!etat.sansFin) {
      etat.fin = 'victoire';
      etat.evenements.push({ type: 'fin', victoire: true });
    } else {
      lacher(etat, 'coffreLegendaire', e.x, e.y);
      lacher(etat, 'sac', e.x, e.y, 50);
    }
    return;
  }
  if (e.gardien || e.legendaire) {
    if (e.gardien) etat.stats.gardiens++;
    const c = lacherCoffre(etat, 'coffre', e.x, e.y, e.legendaire ? CHANCE_COFFRE_LEGENDAIRE_DEFI : CHANCE_COFFRE_LEGENDAIRE);
    if (e.gardien && c?.type === 'coffre') c.gardien = true; // il peut faire évoluer une arme
    lacher(etat, 'sac', e.x, e.y, 15);
  } else if (e.elite) {
    lacherCoffre(etat, 'coffre', e.x, e.y);
    lacher(etat, 'sac', e.x, e.y, 6);
  } else {
    let h = etat.hasard();
    const trousse = 1 + 0.5 * (j.legendaires.trousse || 0); // Trousse : plus de cœurs
    for (const type in BUTIN_RARE) {
      h -= BUTIN_RARE[type].chance * (type === 'coeur' ? trousse : 1);
      if (h < 0) {
        if (peutLacherRare(etat, type)) lacher(etat, type, e.x, e.y);
        return;
      }
    }
    if (h < 0.008) lacher(etat, 'piece', e.x, e.y, 1);
  }
}

// Sol plein (MAX_GEMMES) : la gemme la plus loin du joueur est absorbée par
// LA grosse gemme rouge, et la nouvelle gemme apparaît quand même là où
// l'ennemi est mort. (Avant, l'XP s'ajoutait à une gemme tirée au hasard,
// souvent laissée loin derrière : passé ~10 min, la plupart des ennemis
// tués ne lâchaient plus rien de visible.) La gemme rouge apparaît là où l'on
// se bat ; si on l'a semée trop loin, elle revient au prochain débordement.
function deborder(etat, x, y) {
  const l = etat.gemmes;
  const j = etat.joueur;
  let loin = -1;
  let dmax = -1;
  let rouge = null;
  for (let i = 0; i < l.length; i++) {
    const g = l[i];
    if (g.rouge) {
      rouge = g;
      continue;
    }
    const d = (g.x - j.x) ** 2 + (g.y - j.y) ** 2;
    if (d > dmax) {
      dmax = d;
      loin = i;
    }
  }
  if (loin < 0) return;
  if (!rouge) {
    rouge = { x, y, valeur: 0, attire: false, v: 0, rouge: true };
    l.push(rouge);
  } else if (!rouge.attire && Math.hypot(rouge.x - j.x, rouge.y - j.y) > rayonRecyclage(etat.temps)) {
    rouge.x = x;
    rouge.y = y;
  }
  rouge.valeur += l[loin].valeur;
  l[loin] = l[l.length - 1];
  l.pop();
}

export function lacherGemme(etat, x, y, valeur) {
  if (valeur <= 0) return;
  if (etat.gemmes.length >= MAX_GEMMES) deborder(etat, x, y);
  etat.gemmes.push({
    x: x + etat.hasard.entre(-4, 4),
    y: y + etat.hasard.entre(-4, 4),
    valeur,
    attire: false,
    v: 0,
  });
}

export function blesserJoueur(etat, montant) {
  const j = etat.joueur;
  if (j.invincible || etat.fin) return;
  if (j.intouchable > 0) {
    if (j.tiretActif > 0) surEsquive(etat, chargesTiret(j)); // Bracelet
    return;
  }
  const b = j.legendaires.bouclier || 0;
  if (b > 0 && j.bouclierPret <= 0) {
    // Le bouclier encaisse le coup et protège une seconde.
    j.bouclierPret = periodeBouclier(b);
    j.intouchable = 1;
    etat.evenements.push({ type: 'bouclier' });
    return;
  }
  j.pv -= montant * degatsEnnemis(etat.temps) * (etat.cauchemar ? CAUCHEMAR.degats : 1) * (1 - j.mod.armure) * j.mod.recus; // (Crâne jumeau, Tragédie des Masques)
  j.blesse = 0.2;
  etat.evenements.push({ type: 'blesse', montant });
  surBlesse(etat); // objets : Clous, Toile, Gong, Obsidienne
}

// Bombe : balaie l'écran. Les chefs et les élites perdent 10 % de leurs PV.
export function exploserBombe(etat) {
  const j = etat.joueur;
  const k = echelleVue(etat.temps); // tout l'écran, même dézoomé
  for (const e of etat.ennemis) {
    if (e.mort || Math.abs(e.x - j.x) > 700 * k || Math.abs(e.y - j.y) > 420 * k) continue;
    if (e.elite || e.gardien || e.type === 'boss') {
      e.pv -= e.pvMax * 0.1;
      e.flash = 0.2;
      if (e.pv <= 0) tuer(etat, e);
    } else tuer(etat, e);
  }
  etat.tirsEnnemis.length = 0;
  etat.evenements.push({ type: 'bombe' });
}
