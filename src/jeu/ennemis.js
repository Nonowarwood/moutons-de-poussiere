import { CAUCHEMAR, DIFFICULTE, DUREE_PARTIE, MAX_ENNEMIS, PORTAIL, forceChefs, pouls, pvEnnemis, rayonApparition, rayonRecyclage } from './regles.js';
import { blesserJoueur, ennemisProches, tuer } from './combat.js';
import { sortirDesObstacles } from './monde.js';

// Types d'ennemis (mécanique seulement ; apparence dans l'univers).
// r : rayon, dps : dégâts par seconde au contact, recul : sensibilité aux coups.
export const TYPES = {
  base: { r: 12, pv: 8, vitesse: 54, dps: 10, xp: 1, recul: 1 },
  rapide: { r: 9, pv: 5, vitesse: 96, dps: 8, xp: 1, recul: 1.2 },
  costaud: { r: 22, pv: 55, vitesse: 37, dps: 18, xp: 4, recul: 0.35 },
  // Rats de la nuée : ils déboulent en bande serrée dans un couloir annoncé
  // (RUEE), plus vite que le joueur ne court. Pas de dégâts continus : chaque
  // rat qui passe sur le joueur le piétine une fois (`dps` = dégâts du coup).
  // Solides, impossibles à repousser et presque sans expérience : on les
  // esquive, on ne les farme pas.
  nuee: { r: 8, pv: 10, vitesse: 250, dps: 6, xp: 0.25, recul: 0, ligne: true, pietine: true },
  cracheur: { r: 14, pv: 22, vitesse: 50, dps: 10, xp: 3, recul: 0.8, tir: { distance: 270, recharge: 4, degats: 9, vitesse: 160 } },
  // Petit ennemi qui s'arrête, vise, puis fonce sur toi.
  bondisseur: { r: 11, pv: 30, vitesse: 70, dps: 14, xp: 3, recul: 0.6, charge: { recharge: 3.2, preparation: 0.5, duree: 0.35, vitesse: 430 } },
  // Énorme et lent : un mur qui avance.
  colosse: { r: 32, pv: 260, vitesse: 30, dps: 30, xp: 12, recul: 0.12 },
  // Fantôme : traverse arbres, rochers et autres ennemis en ondulant ; par
  // moments il s'efface (`cache` s, toutes les `visible` + `cache` s) : on ne
  // peut plus le toucher, il ne blesse plus, et il en profite pour filer.
  fantome: { r: 11, pv: 16, vitesse: 60, dps: 11, xp: 2, recul: 0.9, spectre: { visible: 3, cache: 1.4, elan: 1.5, ondule: 0.45, frequence: 2.2 } },
  // Gardiens (un toutes les 5 minutes, crapaud et golem à tour de rôle) : ils
  // avancent, puis frappent avec l'une de leurs attaques quand le joueur est à
  // portée, immobiles le temps du coup. Les temps suivent leurs animations :
  // `coup` = fenêtre où le coup touche, `tir.lacher` = moment où le crachat part.
  // zone : 'ligne' (droit devant, à hauteur), 'devant' (demi-cercle devant),
  // 'cercle' (tout autour) ; avertir : zone marquée au sol pendant l'élan.
  crapaud: {
    r: 36,
    vitesse: 70,
    dps: 22,
    xp: 40,
    recul: 0.04,
    chef: true,
    gardien: true,
    // Il avance par bonds : il ne bouge que pendant le saut (de `debut` à `fin` du cycle).
    bonds: { periode: 0.75, debut: 0.1, fin: 0.75, elan: 2.2 },
    attaques: [
      { nom: 'langue', zone: 'ligne', debut: 35, portee: 220, hauteur: 30, duree: 0.7, coup: [0.26, 0.52], degats: 26, recharge: 2.2 },
      { nom: 'crachat', min: 200, portee: 560, duree: 0.95, tir: { lacher: 0.6, nombre: 5, ecart: 0.55, vitesse: 280, degats: 14 }, recharge: 3.5 },
    ],
  },
  golem: {
    r: 34,
    vitesse: 44,
    dps: 28,
    xp: 40,
    recul: 0.03,
    chef: true,
    gardien: true,
    attaques: [
      { nom: 'frappe', zone: 'cercle', rayon: 170, portee: 180, duree: 1.9, coup: [0.6, 0.7], degats: 38, recharge: 5.5, avertir: true },
      { nom: 'balayage', zone: 'devant', rayon: 120, portee: 110, duree: 1.2, coup: [0.28, 0.49], degats: 26, recharge: 1.8 },
    ],
  },
  boss: {
    r: 58,
    vitesse: 52,
    dps: 35,
    xp: 0,
    recul: 0,
    chef: true,
    charge: { recharge: 5, preparation: 0.9, duree: 0.8, vitesse: 380 },
    invoque: { recharge: 6, type: 'rapide', nombre: 10 },
  },
};

// Les PV des ennemis grimpent avec les minutes (la partie dure 30 min et plus).
export const facteurPV = (min) => 1 + 0.12 * min + 0.045 * min * min + 0.0006 * min ** 3;
// Mode sans fin : chaque minute après 30:00, les ennemis se renforcent vite
// (leçon de la nuée finale de Megabonk) — tôt ou tard, on finit par tomber.
const rage = (min) => Math.max(0, min - DUREE_PARTIE / 60);

const PV_CHEF = {
  crapaud: (min) => 600 * facteurPV(min),
  golem: (min) => 600 * facteurPV(min),
  boss: (min) => 2500 * facteurPV(min),
};

// Flux continu : jusqu'à `a` secondes, on maintient `cible` ennemis en jeu,
// tirés au sort selon les poids de `types`.
export const PHASES = [
  { a: 60, cible: 18, types: { base: 1 } },
  { a: 180, cible: 45, types: { base: 3, rapide: 1 } },
  { a: 300, cible: 80, types: { base: 3, rapide: 2, costaud: 1 } },
  { a: 480, cible: 120, types: { base: 3, rapide: 2, costaud: 1, cracheur: 1 } },
  { a: 660, cible: 180, types: { base: 2, rapide: 3, costaud: 2, cracheur: 1, fantome: 1 } },
  { a: 900, cible: 260, types: { base: 1, rapide: 3, costaud: 2, cracheur: 1, bondisseur: 2, fantome: 1 } },
  // La nuit tombe : de plus en plus de fantômes
  { a: 1200, cible: 330, types: { rapide: 3, costaud: 2, cracheur: 2, bondisseur: 2, colosse: 1, fantome: 2 } },
  { a: 1500, cible: 400, types: { rapide: 3, costaud: 3, cracheur: 2, bondisseur: 3, colosse: 2, fantome: 2 } },
  { a: DUREE_PARTIE, cible: 470, types: { rapide: 3, costaud: 3, cracheur: 2, bondisseur: 3, colosse: 3, fantome: 3 } },
  { a: Infinity, cible: 550, types: { rapide: 3, costaud: 3, cracheur: 2, bondisseur: 3, colosse: 3, fantome: 3 } },
];

// Ruée des rats : un couloir visé sur le joueur s'allume au sol pendant
// `preavis` s, puis `nombre` rats le traversent d'un bord à l'autre de l'écran,
// en bande de `largeur` × `profondeur`. Plusieurs couloirs s'enchaînent à
// `ecart` s d'intervalle, chacun visé là où le joueur est allé entre-temps.
// Le couloir reste marqué (plus pâle) tant que les rats le parcourent.
export const RUEE = { preavis: 1.1, largeur: 320, profondeur: 200, ecart: 1.7 };

// Moments forts, à heure fixe (en secondes), jusqu'au boss de 30:00.
function construireEvenements() {
  const ev = [];
  // [moment, rats par couloir, couloirs]
  const nuees = [[150, 40, 1], [380, 50, 1], [560, 60, 1], [750, 65, 2], [960, 75, 2], [1140, 85, 2], [1330, 90, 3], [1520, 100, 3], [1700, 110, 3]];
  for (const [t, nombre, couloirs] of nuees) ev.push({ t, type: 'nuee', nombre, couloirs });
  const elites = ['base', 'costaud', 'cracheur', 'rapide', 'bondisseur', 'costaud', 'colosse'];
  let k = 0;
  for (let t = 210; t < DUREE_PARTIE; t += 100) ev.push({ t, type: 'elite', ennemi: elites[k++ % elites.length] });
  const cercles = [[450, 'costaud', 28], [690, 'base', 48], [1050, 'bondisseur', 40], [1380, 'costaud', 56], [1650, 'colosse', 30]];
  for (const [t, ennemi, nombre] of cercles) ev.push({ t, type: 'cercle', ennemi, nombre });
  for (let t = 300; t < DUREE_PARTIE; t += 300) ev.push({ t, type: 'gardien' });
  ev.push({ t: DUREE_PARTIE, type: 'boss' });
  return ev.sort((a, b) => a.t - b.t);
}
export const EVENEMENTS = construireEvenements();

export function creerEnnemi(etat, type, x, y, opt = {}) {
  const def = TYPES[type];
  const min = etat.temps / 60;
  const elite = !!opt.elite;
  const r = rage(min);
  // Chefs et élites : plus solides si le joueur est en avance sur le niveau attendu
  const chef = def.chef || elite ? forceChefs(etat.joueur.niveau, min) : 1;
  const cauchemar = etat.cauchemar ? CAUCHEMAR : null;
  const pv = (def.chef ? PV_CHEF[type](min) : def.pv * facteurPV(min) * (elite ? 12 : 1)) * 1.15 ** r * pvEnnemis(etat.temps) * chef * (cauchemar?.pv ?? 1);
  const e = {
    id: etat.prochainId++,
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    r: def.r * (elite ? 1.6 : 1),
    pv,
    pvMax: pv,
    vitesse: def.vitesse * (elite ? 0.9 : 1) * (1 + 0.006 * min + 0.03 * r) * (1 + 0.04 * etat.joueur.mod.malediction) * (cauchemar?.vitesse ?? 1) * etat.hasard.entre(0.92, 1.08),
    dps: def.dps * (1 + 0.07 * min) * 1.12 ** r * (elite ? 1.6 : 1),
    // Plus tard dans la partie, chaque ennemi rapporte un peu plus d'expérience.
    // Plus d'ennemis (DIFFICULTE.nombre) ne veut pas dire plus d'expérience : la
    // part de chacun baisse d'autant, sinon on monte de niveau bien trop vite.
    // (Le Cauchemar garde son surplus : ses ennemis sont aussi bien plus solides.)
    xp: elite ? 20 * (1 + 0.05 * min) : (def.xp * (1 + 0.03 * min)) / DIFFICULTE.nombre,
    // Avec les minutes, les ennemis se laissent de moins en moins repousser.
    recul: (def.recul * (elite ? 0.25 : 1)) / (1 + min / 8),
    elite,
    gardien: !!def.gardien,
    legendaire: !!opt.legendaire, // élite d'un autel de défi : lâche un coffre légendaire
    flash: 0,
    lent: 0,
    gele: 0,
    mort: false,
    t: etat.hasard.entre(0.5, 2.5),
    ti: 3,
    ia: 'marche',
  };
  if (opt.ligne) {
    e.lx = opt.ligne.x;
    e.ly = opt.ligne.y;
    e.vie = 30; // au-delà, elle peut disparaître, mais seulement hors de l'écran
  }
  etat.ennemis.push(e);
  return e;
}

export function pointAnneau(etat, rayon = rayonApparition(etat.temps)) {
  const j = etat.joueur;
  const ang =
    j.bouge && etat.hasard() < 0.55
      ? Math.atan2(j.dirY, j.dirX) + etat.hasard.entre(-1.1, 1.1)
      : etat.hasard() * Math.PI * 2;
  return { x: j.x + Math.cos(ang) * rayon, y: j.y + Math.sin(ang) * rayon };
}

function tirerType(etat, types) {
  let total = 0;
  for (const k in types) total += types[k];
  let r = etat.hasard() * total;
  for (const k in types) {
    r -= types[k];
    if (r <= 0) return k;
  }
  return Object.keys(types)[0];
}

// Le texte affiché vient de l'univers (UNIVERS.textes[cle]).
function annonce(etat, cle, fort = false) {
  etat.evenements.push({ type: 'annonce', cle, fort });
}

function lancerEvenement(etat, ev) {
  const j = etat.joueur;
  switch (ev.type) {
    case 'nuee': {
      // Les couloirs sont visés plus tard (majRuees), là où sera le joueur.
      for (let k = 0; k < (ev.couloirs || 1); k++) etat.ruees.push({ attente: k * RUEE.ecart, nombre: ev.nombre });
      annonce(etat, 'nuee');
      break;
    }
    case 'cercle': {
      for (let i = 0; i < ev.nombre; i++) {
        const a = (i / ev.nombre) * Math.PI * 2;
        creerEnnemi(etat, ev.ennemi, j.x + Math.cos(a) * 440, j.y + Math.sin(a) * 440);
      }
      annonce(etat, 'cercle');
      break;
    }
    case 'elite': {
      const p = pointAnneau(etat);
      creerEnnemi(etat, ev.ennemi, p.x, p.y, { elite: true });
      break;
    }
    case 'gardien':
    case 'boss': {
      // Gardiens : crapaud, puis golem, puis crapaud…
      const d = etat.directeur;
      const type = ev.type === 'gardien' ? (d.gardiens = (d.gardiens || 0) + 1) % 2 ? 'crapaud' : 'golem' : ev.type;
      const p = pointAnneau(etat);
      etat.chef = creerEnnemi(etat, type, p.x, p.y);
      annonce(etat, type, true);
      break;
    }
  }
}

// Couloirs des ruées : attente → alerte (couloir visé sur le joueur, marqué au
// sol) → course (les rats partent du bord de l'écran) → effacé une fois passés.
// r.t : temps restant de l'étape en cours ; (r.x, r.y) : centre du couloir ;
// (r.dx, r.dy) : sens de la course ; r.longueur : demi-longueur du couloir.
function majRuees(etat, dt) {
  if (etat.gel > 0) return; // sablier : tout attend
  const l = etat.ruees;
  let w = 0;
  for (const r of l) {
    if (!r.etape) {
      r.attente -= dt;
      if (r.attente <= 0) {
        const j = etat.joueur;
        const ang = etat.hasard() * Math.PI * 2;
        r.etape = 'alerte';
        r.t = RUEE.preavis;
        r.x = j.x;
        r.y = j.y;
        r.dx = Math.cos(ang);
        r.dy = Math.sin(ang);
        r.longueur = rayonApparition(etat.temps) + 20;
        etat.evenements.push({ type: 'ruee' });
      }
    } else {
      r.t -= dt;
      if (r.t <= 0 && r.etape === 'alerte') {
        // Bande serrée : les rats se répartissent sur toute la largeur (un par
        // tranche, pour qu'aucun trou ne laisse rester au milieu), en profondeur au hasard.
        for (let i = 0; i < r.nombre; i++) {
          const lat = ((i + etat.hasard()) / r.nombre - 0.5) * RUEE.largeur;
          const lon = r.longueur + etat.hasard() * RUEE.profondeur;
          creerEnnemi(etat, 'nuee', r.x - r.dy * lat - r.dx * lon, r.y + r.dx * lat - r.dy * lon, { ligne: { x: r.dx, y: r.dy } });
        }
        r.etape = 'course';
        r.t = (2 * r.longueur + RUEE.profondeur) / TYPES.nuee.vitesse;
      }
      if (r.t <= 0) continue;
    }
    l[w++] = r;
  }
  l.length = w;
}

// Debug (touche X) : fait venir le gardien suivant.
export const appelerGardien = (etat) => lancerEvenement(etat, { type: 'gardien' });

// Mode sans fin (après le boss) : les moments forts reviennent en boucle.
const ELITES_SANS_FIN = ['costaud', 'colosse', 'bondisseur', 'cracheur'];
function evenementsSansFin(etat) {
  const d = etat.directeur;
  if (!d.sansFin) d.sansFin = { gardien: DUREE_PARTIE + 300, boss: DUREE_PARTIE + 900, nuee: DUREE_PARTIE + 120, elite: DUREE_PARTIE + 60, k: 0 };
  const p = d.sansFin;
  const t = etat.temps;
  if (t >= p.gardien) {
    p.gardien += 300;
    lancerEvenement(etat, { type: 'gardien' });
  }
  if (t >= p.boss) {
    p.boss += 900;
    lancerEvenement(etat, { type: 'boss' });
  }
  if (t >= p.nuee) {
    p.nuee += 150;
    lancerEvenement(etat, { type: 'nuee', nombre: 115, couloirs: 3 });
  }
  if (t >= p.elite) {
    p.elite += 70;
    lancerEvenement(etat, { type: 'elite', ennemi: ELITES_SANS_FIN[p.k++ % ELITES_SANS_FIN.length] });
  }
}

export function directeur(etat, dt) {
  const d = etat.directeur;
  const t = etat.temps;
  while (d.faits < EVENEMENTS.length && EVENEMENTS[d.faits].t <= t) lancerEvenement(etat, EVENEMENTS[d.faits++]);
  majRuees(etat, dt);
  if (etat.sansFin) evenementsSansFin(etat);
  const phase = PHASES.find((p) => t < p.a);
  // Malédiction et Cauchemar : plus d'ennemis à l'écran ; le pouls fait
  // respirer les vagues (regles.js).
  const nombre = DIFFICULTE.nombre * (etat.cauchemar ? CAUCHEMAR.nombre : 1) * (1 + 0.08 * etat.joueur.mod.malediction);
  const manque = Math.round(phase.cible * nombre * pouls(t)) - etat.ennemis.length;
  if (manque <= 0) {
    d.budget = 0;
    return;
  }
  // Débit plafonné : un joueur très fort ne fait pas pleuvoir les ennemis (ni l'expérience).
  const debitMax = (6 + 2.2 * (t / 60)) * nombre * Math.max(1, pouls(t));
  d.budget += Math.min(debitMax, 1.5 + manque * 1.2) * dt;
  while (d.budget >= 1 && etat.ennemis.length < MAX_ENNEMIS) {
    d.budget -= 1;
    const p = pointAnneau(etat);
    creerEnnemi(etat, tirerType(etat, phase.types), p.x, p.y);
  }
}

const voisins = [];

// Attaques des gardiens : le joueur est-il à portée pour la lancer, puis
// est-il dans la zone au moment du coup ?
function aPortee(a, dx, dy, d) {
  if (a.zone === 'ligne') return Math.abs(dy) < a.hauteur * 1.5 && Math.abs(dx) < a.portee * 0.9 && Math.abs(dx) > a.debut * 0.5;
  return d >= (a.min || 0) && d <= a.portee;
}
function coupTouche(a, e, j) {
  const rx = j.x - e.x;
  const ry = j.y - e.y;
  if (a.zone === 'ligne') {
    const devant = rx * e.face;
    return devant > a.debut - j.r && devant < a.portee + j.r && Math.abs(ry) < a.hauteur + j.r * 0.5;
  }
  const dist = Math.hypot(rx, ry);
  if (dist > a.rayon + j.r) return false;
  return a.zone !== 'devant' || rx * e.face > -20;
}

export function majEnnemis(etat, dt) {
  const j = etat.joueur;
  const amorti = Math.exp(-9 * dt);
  let degatsRecus = 0;
  const apparition = rayonApparition(etat.temps);
  const recyclage = rayonRecyclage(etat.temps);
  // Un portail du marchand ouvert : plus aucun ennemi n'y entre (idée de Noah).
  const barriere = etat.sanctuaires.find((s) => s.type === 'portail' && s.ouvert > 0 && !s.fait);
  for (const e of etat.ennemis) {
    if (e.mort) continue;
    if (e.flash > 0) e.flash -= dt;
    if (e.lent > 0) e.lent -= dt;
    if (etat.gel > 0) continue; // sablier : tout est figé, rien ne blesse
    if (e.gele > 0) {
      e.gele -= dt; // givre : cet ennemi est figé
      continue;
    }
    const def = TYPES[e.type];
    const dx = j.x - e.x;
    const dy = j.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    let mx = (dx / d) * e.vitesse;
    let my = (dy / d) * e.vitesse;

    if (def.ligne) {
      // Elle ne disparaît que hors de l'écran : une fois passée et repartie
      // loin du joueur (ou, filet de sécurité, au bout d'un long moment).
      e.vie -= dt;
      const horsEcran = d > apparition + e.r;
      const sEloigne = -dx * e.lx - dy * e.ly > 0;
      if (horsEcran && (sEloigne || e.vie <= 0)) {
        tuer(etat, e, true);
        continue;
      }
      mx = e.lx * e.vitesse;
      my = e.ly * e.vitesse;
    } else if (def.attaques) {
      if (!e.att) {
        if (def.bonds) {
          e.bond = ((e.bond || 0) + dt) % def.bonds.periode;
          const p = e.bond / def.bonds.periode;
          const k = p > def.bonds.debut && p < def.bonds.fin ? def.bonds.elan : 0;
          mx *= k;
          my *= k;
        }
        e.t -= dt;
        if (e.t <= 0) {
          e.pret ??= {};
          for (const a of def.attaques) {
            if ((e.pret[a.nom] || 0) > etat.temps || !aPortee(a, dx, dy, d)) continue;
            e.att = a;
            e.ta = 0;
            e.face = dx < 0 ? -1 : 1;
            e.vise = Math.atan2(dy, dx);
            e.touche = false;
            e.lache = false;
            break;
          }
        }
      } else {
        mx = my = 0;
        const a = e.att;
        const avant = e.ta;
        e.ta += dt;
        // Le coup part (qu'il touche ou non) : poussière et secousse au rendu
        if (a.coup && avant < a.coup[0] && e.ta >= a.coup[0]) etat.evenements.push({ type: 'coupChef', x: e.x, y: e.y + e.r, face: e.face, zone: a.zone, rayon: a.rayon || 0 });
        const force = 1 + 0.02 * (etat.temps / 60);
        if (a.coup && !e.touche && e.ta >= a.coup[0] && e.ta <= a.coup[1] && coupTouche(a, e, j)) {
          e.touche = true;
          blesserJoueur(etat, a.degats * force);
        }
        if (a.tir && !e.lache && e.ta >= a.tir.lacher) {
          e.lache = true;
          const t = a.tir;
          for (let k = 0; k < t.nombre; k++) {
            const ang = e.vise + (t.nombre > 1 ? k / (t.nombre - 1) - 0.5 : 0) * t.ecart;
            etat.tirsEnnemis.push({ x: e.x + e.face * 42, y: e.y - 6, vx: Math.cos(ang) * t.vitesse, vy: Math.sin(ang) * t.vitesse, r: 7, degats: t.degats * force, vie: 3, sorte: 'eau' });
          }
        }
        if (e.ta >= a.duree) {
          e.pret[a.nom] = etat.temps + a.recharge;
          e.att = null;
          e.t = 0.5;
        }
      }
    } else if (def.charge) {
      const c = def.charge;
      if (e.ia === 'marche') {
        e.t -= dt;
        if (e.t <= 0) {
          e.ia = 'prepare';
          e.tp = c.preparation;
          e.cx = dx / d;
          e.cy = dy / d;
          e.portee = c.vitesse * c.duree;
        }
      } else if (e.ia === 'prepare') {
        mx = my = 0;
        e.tp -= dt;
        if (e.tp <= 0) {
          e.ia = 'charge';
          e.tc = c.duree;
        }
      } else {
        mx = e.cx * c.vitesse;
        my = e.cy * c.vitesse;
        e.tc -= dt;
        if (e.tc <= 0) {
          e.ia = 'marche';
          e.t = c.recharge;
        }
      }
      if (def.invoque) {
        e.ti -= dt;
        if (e.ti <= 0) {
          e.ti = def.invoque.recharge;
          for (let k = 0; k < def.invoque.nombre; k++) {
            const a = (k / def.invoque.nombre) * Math.PI * 2;
            creerEnnemi(etat, def.invoque.type, e.x + Math.cos(a) * (e.r + 30), e.y + Math.sin(a) * (e.r + 30));
          }
        }
      }
    } else if (def.spectre) {
      // Cycle visible → effacé, décalé d'un fantôme à l'autre
      const s = def.spectre;
      const periode = s.visible + s.cache;
      e.ts = ((e.ts ?? etat.hasard() * periode) + dt) % periode;
      e.cache = e.ts >= s.visible;
      // Il ondule de côté en avançant, et file plus vite quand il est effacé.
      const cote = Math.sin(etat.temps * s.frequence + e.id) * s.ondule;
      const k = e.cache ? s.elan : 1;
      mx = (mx - (dy / d) * e.vitesse * cote) * k;
      my = (my + (dx / d) * e.vitesse * cote) * k;
    } else if (def.tir) {
      if (d < def.tir.distance) {
        // Garde ses distances en tournant autour du joueur.
        mx = (-dy / d) * e.vitesse * 0.35;
        my = (dx / d) * e.vitesse * 0.35;
      }
      e.t -= dt;
      if (e.t <= 0 && d < def.tir.distance + 90) {
        e.t = def.tir.recharge;
        etat.tirsEnnemis.push({
          x: e.x,
          y: e.y,
          vx: (dx / d) * def.tir.vitesse,
          vy: (dy / d) * def.tir.vitesse,
          r: 6,
          degats: def.tir.degats * (1 + 0.02 * (etat.temps / 60)),
          vie: 4,
        });
      }
    }

    const lent = e.lent > 0 ? 1 - (e.lentForce ?? 0.5) : 1; // flaques : 0,5 ; famille Eau : selon son palier
    e.x += (mx * lent + e.vx) * dt;
    e.y += (my * lent + e.vy) * dt;
    e.vx *= amorti;
    e.vy *= amorti;

    // Séparation : les ennemis se poussent au lieu de s'empiler (le fantôme
    // passe au travers des autres, et des arbres et rochers).
    if (!def.ligne && !def.spectre) {
      ennemisProches(etat, e.x, e.y, e.r, voisins);
      for (const n of voisins) {
        if (n === e || n.lx !== undefined || TYPES[n.type].spectre) continue;
        const sx = e.x - n.x;
        const sy = e.y - n.y;
        const dist = Math.hypot(sx, sy);
        const min = e.r + n.r;
        if (dist >= min || dist === 0) continue;
        const pousse = (min - dist) * (n.r / (e.r + n.r)) * 0.5;
        e.x += (sx / dist) * pousse;
        e.y += (sy / dist) * pousse;
      }
    }
    if (!def.spectre) sortirDesObstacles(etat, e); // ils contournent arbres et rochers
    if (barriere) {
      // Repoussés hors de PORTAIL.barriere (ceux qui étaient dedans en sortent vite, sans sauter).
      const bx = e.x - barriere.x;
      const by = e.y - barriere.y;
      const min = PORTAIL.barriere + e.r;
      const db = Math.hypot(bx, by);
      if (db < min) {
        const pas = Math.min(min - db, 600 * dt);
        if (db < 0.001) e.y += pas;
        else {
          e.x += (bx / db) * pas;
          e.y += (by / db) * pas;
        }
      }
    }

    if (!e.cache && d < e.r + j.r && !bouclierCouvre(j, Math.atan2(e.y - j.y, e.x - j.x))) {
      // Rat de la nuée : un coup, une seule fois (pendant un dash, il passe sans toucher)
      if (!def.pietine) degatsRecus += e.dps * dt;
      else if (!e.pietine) {
        e.pietine = true;
        degatsRecus += e.dps;
      }
    }

    if (!def.ligne && d > recyclage) {
      const p = pointAnneau(etat);
      e.x = p.x;
      e.y = p.y;
      e.vx = e.vy = 0;
    }
  }
  if (degatsRecus > 0) blesserJoueur(etat, degatsRecus);
}

// Un bouclier (arme « pavois » / « égide ») couvre-t-il cette direction ?
function bouclierCouvre(j, ang) {
  for (const a of j.armes) {
    if (!a.bloque) continue;
    for (const p of a.positions) {
      let d = Math.abs(ang - p.ang) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d < a.arc / 2) return a;
    }
  }
  return null;
}

// Tir arrêté par un bouclier : il disparaît, une étincelle, et l'Égide soigne.
function tirBloque(etat, b) {
  const j = etat.joueur;
  for (const a of j.armes) {
    if (!a.bloque) continue;
    for (const p of a.positions) {
      if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 > (b.r + a.taille) ** 2) continue;
      etat.effets.push({ type: 'impact', source: a.id, x: b.x, y: b.y, vie: 0.14, vieMax: 0.14 });
      etat.evenements.push({ type: 'bloque' });
      if (a.soin) j.pv = Math.min(j.pvMax, j.pv + a.soin);
      return true;
    }
  }
  return false;
}

export function majTirsEnnemis(etat, dt) {
  if (etat.gel > 0) return;
  const j = etat.joueur;
  const l = etat.tirsEnnemis;
  let w = 0;
  for (let i = 0; i < l.length; i++) {
    const b = l[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vie -= dt;
    if (tirBloque(etat, b)) b.vie = 0;
    const dx = b.x - j.x;
    const dy = b.y - j.y;
    if (b.vie > 0 && dx * dx + dy * dy < (b.r + j.r) ** 2) {
      blesserJoueur(etat, b.degats);
      b.vie = 0;
    }
    if (b.vie > 0) l[w++] = b;
  }
  l.length = w;
}
