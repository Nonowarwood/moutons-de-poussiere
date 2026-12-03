import { distSegment2, ennemisProches, exploser, infligerDegats, plusProches } from './combat.js';
import { RARETES } from './raretes.js';

// Les armes : uniquement la mécanique. Noms, couleurs et icônes sont dans
// l'univers (src/univers/), pour pouvoir changer de thème sans toucher ici.
//
// Une arme monte jusqu'au niveau 10 (NIVEAU_MAX) : chaque niveau tire au
// sort une amélioration parmi `gains` (2 en Épique et Légendaire), plus forte
// selon la rareté. Au niveau max, si l'on possède le bonus de son combo, le
// coffre d'un gardien (ou un coffre légendaire) la transforme en sa version
// évoluée, qui garde ses améliorations (leçon de Vampire Survivors).

const TAU = Math.PI * 2;

// Ce qu'un niveau peut augmenter. `base` est multipliée par la rareté,
// sauf pour les gains entiers (+1, ou +2 en Légendaire).
export const GAINS = {
  degats: { base: 0.45, poids: 3 },
  recharge: { base: 0.16, poids: 2 },
  taille: { base: 0.16, poids: 1.2 },
  duree: { base: 0.18, poids: 1 },
  vitesse: { base: 0.14, poids: 0.8 },
  nombre: { base: 1, poids: 1.4, entier: true },
  perce: { base: 1, poids: 0.9, entier: true },
  rebonds: { base: 1, poids: 0.9, entier: true },
};

export const ARMES = {
  // Arme de départ du chevalier (leçon du fouet de Vampire Survivors).
  poing: {
    desc: 'Frappe devant toi, du côté où tu regardes, tout ce qui est à portée.',
    base: { degats: 16, recharge: 1.15, nombre: 1, portee: 80, hauteur: 60, recul: 150, deuxCotes: false },
    gains: ['degats', 'recharge', 'taille', 'nombre'],
    echelle: { taille: ['portee', 'hauteur'] },
    plafonds: { nombre: 4 },
    libelles: { nombre: ['coup', 'coups'], taille: 'Coups plus larges', recharge: 'Frappe plus souvent' },
    combo: { bonus: 'armure', devient: 'fracas' },
    maj: majPoing,
  },
  fracas: {
    evolution: true,
    de: 'poing',
    desc: 'Des coups énormes, des deux côtés à la fois.',
    base: { degats: 40, recharge: 0.8, nombre: 1, portee: 125, hauteur: 90, recul: 240, deuxCotes: true },
    maj: majPoing,
  },

  tir: {
    desc: 'Tire sur les ennemis les plus proches.',
    base: { degats: 12, recharge: 0.9, nombre: 1, perce: 1, vitesse: 470, taille: 6, duree: 1.25, dispersion: 0 },
    gains: ['degats', 'recharge', 'nombre', 'perce', 'taille', 'vitesse'],
    echelle: { taille: ['taille'], vitesse: ['vitesse'] },
    plafonds: { nombre: 8, perce: 10 },
    libelles: { nombre: ['projectile', 'projectiles'], taille: 'Projectiles plus gros', vitesse: 'Projectiles plus rapides' },
    combo: { bonus: 'cadence', devient: 'rafale' },
    maj: majTir,
  },
  rafale: {
    evolution: true,
    de: 'tir',
    desc: 'Un flot continu de tirs qui traversent.',
    base: { degats: 17, recharge: 0.24, nombre: 1, perce: 6, vitesse: 640, taille: 7, duree: 1.25, dispersion: 0.14 },
    maj: majTir,
  },

  orbes: {
    desc: 'Des orbes tournent autour de toi.',
    base: { nombre: 2, degats: 12, taille: 11, rayon: 85, vitesse: 2.8, recharge: 0.35 },
    gains: ['degats', 'nombre', 'taille', 'vitesse', 'recharge'],
    echelle: { taille: ['taille', 'rayon'], vitesse: ['vitesse'] },
    plafonds: { nombre: 10 },
    libelles: { nombre: ['orbe', 'orbes'], taille: 'Orbes plus grosses, cercle plus large', vitesse: 'Tournent plus vite', recharge: 'Frappent plus souvent' },
    combo: { bonus: 'zone', devient: 'anneau' },
    maj: majOrbes,
  },
  anneau: {
    evolution: true,
    de: 'orbes',
    desc: 'Un grand anneau d’orbes qui broie tout.',
    base: { nombre: 6, degats: 34, taille: 16, rayon: 140, vitesse: 3.4, recharge: 0.28 },
    maj: majOrbes,
  },

  aura: {
    desc: 'Blesse en continu les ennemis autour de toi.',
    base: { degats: 8, taille: 80, recharge: 0.5, soin: 0 },
    gains: ['degats', 'taille', 'recharge'],
    echelle: { taille: ['taille'] },
    libelles: { taille: 'Aura plus large', recharge: 'Brûle plus souvent' },
    combo: { bonus: 'vitalite', devient: 'halo' },
    maj: majAura,
  },
  halo: {
    evolution: true,
    de: 'aura',
    desc: 'Une grande aura qui te soigne quand elle touche.',
    base: { degats: 11, taille: 150, recharge: 0.4, soin: 0.06 },
    maj: majAura,
  },

  // La lance (ancien « rayon » : l'identifiant reste pour les sauvegardes et les quêtes).
  rayon: {
    desc: 'Un coup de lance droit devant, dans la direction où tu vas.',
    base: { degats: 22, recharge: 1.2, nombre: 1, longueur: 230, taille: 16 },
    gains: ['degats', 'recharge', 'nombre', 'taille'],
    echelle: { taille: ['taille', 'longueur'] },
    plafonds: { nombre: 8 },
    libelles: { nombre: ['direction', 'directions'], taille: 'Lance plus longue et plus large' },
    combo: { bonus: 'puissance', devient: 'faisceau' },
    maj: majRayon,
  },
  faisceau: {
    evolution: true,
    de: 'rayon',
    desc: 'Des lances immenses frappent en croix.',
    base: { degats: 20, recharge: 0.95, nombre: 4, longueur: 380, taille: 30 },
    maj: majRayon,
  },

  boomerang: {
    desc: 'Part vers un ennemi et revient vers toi.',
    base: { nombre: 1, degats: 13, portee: 260, recharge: 1.7, vitesse: 430, taille: 12, etoile: false },
    gains: ['degats', 'nombre', 'recharge', 'taille', 'duree'],
    echelle: { taille: ['taille'], duree: ['portee'], vitesse: ['vitesse'] },
    plafonds: { nombre: 8 },
    libelles: { nombre: ['os', 'os'], taille: 'Os plus gros', duree: 'Va plus loin' },
    combo: { bonus: 'vitesse', devient: 'tourbillon' },
    maj: majBoomerang,
  },
  tourbillon: {
    evolution: true,
    de: 'boomerang',
    desc: 'Des os lancés en étoile.',
    base: { nombre: 4, degats: 13, portee: 360, recharge: 1.3, vitesse: 520, taille: 14, etoile: true },
    maj: majBoomerang,
  },

  eclair: {
    desc: 'La foudre frappe un ennemi au hasard et rebondit.',
    base: { nombre: 1, rebonds: 2, degats: 20, recharge: 2, portee: 135, explosion: 0, explosionMult: 0 },
    gains: ['degats', 'nombre', 'rebonds', 'recharge', 'taille'],
    echelle: { taille: ['portee'] },
    plafonds: { nombre: 6, rebonds: 10 },
    libelles: { nombre: ['éclair', 'éclairs'], taille: 'Rebondit plus loin' },
    combo: { bonus: 'chance', devient: 'orage' },
    maj: majEclair,
  },
  orage: {
    evolution: true,
    de: 'eclair',
    desc: 'Un orage qui explose à chaque impact.',
    base: { nombre: 2, rebonds: 3, degats: 36, recharge: 1.3, portee: 150, explosion: 44, explosionMult: 0.35 },
    maj: majEclair,
  },

  // Bouclier (identifiant « pavois » : « bouclier » est déjà un objet légendaire).
  // Il tourne tout près du joueur, frappe ce qu'il touche, et arrête les tirs
  // ennemis qui le heurtent ainsi que les coups au contact venus de son côté
  // (`arc` : largeur couverte, en radians ; voir ennemis.js).
  pavois: {
    desc: 'Des boucliers tournent autour de toi : ils frappent ce qu’ils touchent et arrêtent les tirs et les coups venus de leur côté.',
    base: { nombre: 1, degats: 10, taille: 13, rayon: 44, vitesse: 2.2, recharge: 0.5, recul: 220, arc: 0.9, soin: 0 },
    gains: ['degats', 'nombre', 'taille', 'vitesse', 'recharge'],
    echelle: { taille: ['taille', 'rayon'], vitesse: ['vitesse'] },
    plafonds: { nombre: 4 },
    libelles: { nombre: ['bouclier', 'boucliers'], taille: 'Boucliers plus grands', vitesse: 'Tournent plus vite', recharge: 'Frappent plus souvent' },
    combo: { bonus: 'regeneration', devient: 'egide' },
    maj: majBouclier,
  },
  egide: {
    evolution: true,
    de: 'pavois',
    desc: 'Trois grands boucliers ; chaque coup arrêté te soigne.',
    base: { nombre: 3, degats: 24, taille: 17, rayon: 52, vitesse: 2.6, recharge: 0.4, recul: 300, arc: 1.1, soin: 2 },
    maj: majBouclier,
  },

  flaque: {
    desc: 'Pose des flaques qui blessent ce qui marche dedans.',
    base: { nombre: 1, taille: 46, duree: 3, degats: 3, tic: 0.4, recharge: 3.6, ralentit: 0 },
    gains: ['degats', 'nombre', 'taille', 'duree', 'recharge'],
    echelle: { taille: ['taille'], duree: ['duree'] },
    plafonds: { nombre: 6 },
    libelles: { nombre: ['flaque', 'flaques'], taille: 'Flaques plus larges', duree: 'Durent plus longtemps' },
    combo: { bonus: 'duree', devient: 'maree' },
    maj: majFlaque,
  },
  maree: {
    evolution: true,
    de: 'flaque',
    desc: 'De grandes flaques qui ralentissent tout.',
    base: { nombre: 3, taille: 66, duree: 5, degats: 3.5, tic: 0.35, recharge: 3, ralentit: 0.5 },
    maj: majFlaque,
  },

  // --- Armes ajoutées le 2 déc. 2026 (icônes du pack « 32x32 », scripts/importer-icones-armes.py) ---

  // Hache : lancée en l'air, elle retombe en tournant et traverse tout ce
  // qu'elle croise (chaque ennemi une fois par hache).
  hache: {
    desc: 'Lance des haches en l’air : elles retombent en tournant et traversent tout.',
    base: { degats: 26, recharge: 1.7, nombre: 1, vitesse: 560, taille: 13, ecart: 150 },
    gains: ['degats', 'recharge', 'nombre', 'taille', 'vitesse'],
    echelle: { taille: ['taille'], vitesse: ['vitesse'] },
    plafonds: { nombre: 6 },
    libelles: { nombre: ['hache', 'haches'], taille: 'Haches plus grosses', vitesse: 'Lancées plus haut' },
    combo: { bonus: 'croissance', devient: 'moisson' },
    maj: majHache,
  },
  moisson: {
    evolution: true,
    de: 'hache',
    desc: 'Une volée de grandes haches, lancées tout autour de toi.',
    base: { degats: 44, recharge: 1.3, nombre: 3, vitesse: 620, taille: 19, ecart: 260 },
    maj: majHache,
  },

  // Éclats : des éclats de cristal filent dans la direction où tu vas
  // (ou celle où tu regardes à l'arrêt), l'un derrière l'autre.
  eclats: {
    desc: 'Des éclats de cristal filent droit devant, dans la direction où tu vas.',
    base: { degats: 14, recharge: 0.6, nombre: 1, perce: 1, vitesse: 640, taille: 7, duree: 0.85, deuxSens: false },
    gains: ['degats', 'recharge', 'nombre', 'perce', 'vitesse'],
    echelle: { vitesse: ['vitesse'] },
    plafonds: { nombre: 8, perce: 6 },
    libelles: { nombre: ['éclat', 'éclats'], vitesse: 'Éclats plus rapides' },
    combo: { bonus: 'multiplicite', devient: 'lames' },
    maj: majEclats,
  },
  lames: {
    evolution: true,
    de: 'eclats',
    desc: 'Une pluie d’éclats, devant et derrière toi, qui traversent plusieurs ennemis.',
    base: { degats: 15, recharge: 0.45, nombre: 3, perce: 4, vitesse: 780, taille: 9, duree: 0.9, deuxSens: true },
    maj: majEclats,
  },

  // Grenade : lancée en cloche sur un ennemi proche, elle explose en touchant le sol.
  grenade: {
    desc: 'Lance une grenade en cloche sur un ennemi : elle explose à l’atterrissage.',
    base: { degats: 30, recharge: 2.3, nombre: 1, taille: 54, vol: 0.65, feu: 0 },
    gains: ['degats', 'recharge', 'nombre', 'taille'],
    echelle: { taille: ['taille'] },
    plafonds: { nombre: 5 },
    libelles: { nombre: ['grenade', 'grenades'], taille: 'Explosions plus larges', recharge: 'Lance plus souvent' },
    combo: { bonus: 'malediction', devient: 'poudriere' },
    maj: majGrenade,
  },
  poudriere: {
    evolution: true,
    de: 'grenade',
    desc: 'De grosses explosions qui laissent le sol en feu.',
    base: { degats: 62, recharge: 1.6, nombre: 2, taille: 78, vol: 0.6, feu: 7 },
    maj: majGrenade,
  },

  // Baguette : des étincelles qui partent en tous sens puis foncent sur les
  // ennemis (elles changent de cible si la leur meurt).
  baguette: {
    desc: 'Des étincelles magiques qui poursuivent les ennemis.',
    base: { degats: 9, recharge: 1.25, nombre: 2, perce: 1, vitesse: 300, taille: 6, duree: 3, virage: 5 },
    gains: ['degats', 'recharge', 'nombre', 'perce', 'vitesse'],
    echelle: { vitesse: ['vitesse'] },
    plafonds: { nombre: 8, perce: 5 },
    libelles: { nombre: ['étincelle', 'étincelles'], vitesse: 'Étincelles plus rapides' },
    combo: { bonus: 'aimant', devient: 'sceptre' },
    maj: majBaguette,
  },
  sceptre: {
    evolution: true,
    de: 'baguette',
    desc: 'Une nuée d’étincelles qui ne lâchent jamais leur proie.',
    base: { degats: 8, recharge: 1.1, nombre: 4, perce: 2, vitesse: 390, taille: 8, duree: 3.5, virage: 9 },
    maj: majBaguette,
  },
};

export const ARMES_DE_BASE = Object.keys(ARMES).filter((id) => !ARMES[id].evolution);

// La version de base d'une arme (une arme évoluée garde ses gains, libellés et combo d'origine).
export const racine = (id) => (ARMES[id].evolution ? ARMES[ARMES[id].de] : ARMES[id]);

export function creerArme(id) {
  return {
    id,
    niveau: 1,
    t: 0.3,
    angle: 0,
    positions: [],
    taille: 0,
    rayonActuel: 0,
    pulse: 0,
    gains: { degats: 0, recharge: 0, taille: 0, duree: 0, vitesse: 0, nombre: 0, perce: 0, rebonds: 0 },
  };
}

// Statistiques réelles d'une arme : sa base + tout ce que ses niveaux ont apporté.
export function statsArme(a) {
  const def = ARMES[a.id];
  const r = racine(a.id);
  const g = a.gains;
  const s = { ...def.base };
  s.degats *= 1 + g.degats;
  if (s.recharge) s.recharge /= 1 + g.recharge;
  if (s.nombre !== undefined) s.nombre += g.nombre;
  if (s.perce !== undefined) s.perce += g.perce;
  if (s.rebonds !== undefined) s.rebonds += g.rebonds;
  for (const stat in r.echelle) {
    const f = 1 + g[stat];
    for (const k of r.echelle[stat]) s[k] *= f;
  }
  return s;
}

// Les premiers niveaux comptent un peu plus que les derniers (×1,9 au
// niveau 1, ×1,5 au niveau 10) : 10 niveaux au plus, chacun pèse lourd.
export const attenuation = (niveau) => (1.5 * 4) / (3 + niveau / 10);

// Tire les gains d'un niveau d'arme : 1 gain (2 en Épique et Légendaire).
export function tirerGains(etat, id, rarete, gainsActuels, niveau = 1) {
  const r = racine(id);
  const base = ARMES[id].base;
  const mult = RARETES[rarete].mult;
  const pool = r.gains.filter((st) => {
    const p = r.plafonds?.[st];
    return !p || (base[st] ?? 0) + (gainsActuels?.[st] ?? 0) < p;
  });
  const n = rarete >= 2 ? 2 : 1;
  const res = [];
  for (let k = 0; k < n && pool.length; k++) {
    const total = pool.reduce((s, st) => s + GAINS[st].poids, 0);
    let x = etat.hasard() * total;
    let i = 0;
    for (; i < pool.length - 1; i++) {
      x -= GAINS[pool[i]].poids;
      if (x <= 0) break;
    }
    const st = pool.splice(i, 1)[0];
    res.push({ stat: st, valeur: GAINS[st].entier ? (rarete >= 3 ? 2 : 1) : GAINS[st].base * mult * attenuation(niveau) });
  }
  return res;
}

export function majArmes(etat, dt) {
  for (const a of etat.joueur.armes) ARMES[a.id].maj(a, etat, dt, statsArme(a));
}

// Coup de poing : une frappe en demi-ellipse devant le joueur (portée devant
// lui, hauteur au-dessus et au-dessous), du côté où il regarde. Avec plusieurs
// coups, ils partent l'un après l'autre en changeant de côté (devant, derrière,
// devant…) ; la version évoluée frappe chaque fois des deux côtés.
const ECART_COUPS = 0.14;
const tamponPoing = [];
function majPoing(a, etat, dt, s) {
  const j = etat.joueur;
  if (a.coups?.length) {
    for (const c of a.coups) c.dans -= dt;
    while (a.coups.length && a.coups[0].dans <= 0) frapper(a, etat, s, a.coups.shift().cote);
  }
  a.t -= dt;
  if (a.t > 0) return;
  a.t = s.recharge * j.mod.recharge;
  const n = s.nombre + j.mod.projectiles;
  a.coups = [];
  for (let k = 0; k < n; k++) a.coups.push({ dans: k * ECART_COUPS, cote: k % 2 ? -j.cote : j.cote });
  while (a.coups.length && a.coups[0].dans <= 0) frapper(a, etat, s, a.coups.shift().cote);
}

function frapper(a, etat, s, cote) {
  const j = etat.joueur;
  const zone = Math.sqrt(j.mod.zone);
  const L = s.portee * zone;
  const H = s.hauteur * zone;
  for (const c of s.deuxCotes ? [cote, -cote] : [cote]) {
    let impacts = 0;
    for (const e of ennemisProches(etat, j.x + (c * L) / 2, j.y, Math.hypot(L / 2, H), tamponPoing)) {
      const dx = (e.x - j.x) * c;
      const dy = e.y - j.y;
      if (dx < -e.r) continue; // derrière le joueur
      const ex = dx / (L + e.r);
      const ey = dy / (H + e.r);
      if (ex * ex + ey * ey > 1) continue;
      infligerDegats(etat, e, s.degats, a.id, c, ey * 0.5, s.recul);
      if (impacts++ < 6) etat.effets.push({ type: 'impact', source: a.id, x: e.x, y: e.y - e.r * 0.3, vie: 0.14, vieMax: 0.14 });
    }
    // La traînée suit le joueur pendant qu'elle se dessine.
    etat.effets.push({ type: 'poing', source: a.id, cote: c, portee: L, hauteur: H, vie: 0.28, vieMax: 0.28 });
  }
  etat.evenements.push({ type: 'poing' });
}

function majTir(a, etat, dt, s) {
  a.t -= dt;
  if (a.t > 0) return;
  const j = etat.joueur;
  const m = j.mod;
  const n = s.nombre + m.projectiles;
  const cibles = plusProches(etat, j.x, j.y, n, 640);
  if (cibles.length === 0) {
    a.t = 0.1;
    return;
  }
  a.t = s.recharge * m.recharge;
  for (let i = 0; i < n; i++) {
    const c = cibles[i % cibles.length];
    let ang = Math.atan2(c.y - j.y, c.x - j.x);
    // Plus de projectiles que de cibles : on les écarte en éventail.
    if (i >= cibles.length) ang += Math.ceil((i - cibles.length + 1) / 2) * 0.18 * (i % 2 ? 1 : -1);
    if (s.dispersion) ang += (etat.hasard() - 0.5) * s.dispersion;
    etat.projectiles.push({
      type: 'balle',
      source: a.id,
      x: j.x,
      y: j.y,
      vx: Math.cos(ang) * s.vitesse,
      vy: Math.sin(ang) * s.vitesse,
      r: s.taille * Math.sqrt(m.zone),
      degats: s.degats,
      perce: s.perce,
      vie: s.duree * m.duree,
      touches: new Set(),
    });
  }
  etat.evenements.push({ type: 'tir' });
}

const tamponOrbes = [];
// Boucliers : comme les orbes (plus près, moins nombreux), avec un gros recul.
// a.bloque / a.arc / a.soin servent aux ennemis (tirs arrêtés, contact couvert).
function majBouclier(a, etat, dt, s) {
  const j = etat.joueur;
  const m = j.mod;
  a.angle += s.vitesse * dt;
  const n = Math.min(6, s.nombre + m.projectiles);
  const R = s.rayon * Math.sqrt(m.zone);
  a.taille = s.taille * Math.sqrt(m.zone);
  a.bloque = true;
  a.arc = s.arc;
  a.soin = s.soin;
  while (a.positions.length < n) a.positions.push({ x: 0, y: 0, ang: 0 });
  a.positions.length = n;
  const attente = s.recharge * m.recharge;
  for (let k = 0; k < n; k++) {
    const ang = a.angle + (k * TAU) / n;
    const p = a.positions[k];
    p.ang = ang;
    p.x = j.x + Math.cos(ang) * R;
    p.y = j.y + Math.sin(ang) * R;
    for (const e of ennemisProches(etat, p.x, p.y, a.taille, tamponOrbes)) {
      const cds = e.cds || (e.cds = {});
      if ((cds[a.id] ?? -1) > etat.temps) continue;
      cds[a.id] = etat.temps + attente;
      infligerDegats(etat, e, s.degats, a.id, e.x - j.x, e.y - j.y, s.recul);
    }
  }
}

function majOrbes(a, etat, dt, s) {
  const j = etat.joueur;
  const m = j.mod;
  a.angle += s.vitesse * dt;
  const n = s.nombre + m.projectiles;
  const R = s.rayon * Math.sqrt(m.zone);
  a.taille = s.taille * m.zone;
  while (a.positions.length < n) a.positions.push({ x: 0, y: 0 });
  a.positions.length = n;
  const attente = s.recharge * m.recharge;
  for (let k = 0; k < n; k++) {
    const ang = a.angle + (k * TAU) / n;
    const p = a.positions[k];
    p.x = j.x + Math.cos(ang) * R;
    p.y = j.y + Math.sin(ang) * R;
    for (const e of ennemisProches(etat, p.x, p.y, a.taille, tamponOrbes)) {
      const cds = e.cds || (e.cds = {});
      if ((cds[a.id] ?? -1) > etat.temps) continue;
      cds[a.id] = etat.temps + attente;
      infligerDegats(etat, e, s.degats, a.id, e.x - j.x, e.y - j.y, 140);
    }
  }
}

const tamponAura = [];
function majAura(a, etat, dt, s) {
  const j = etat.joueur;
  const m = j.mod;
  a.rayonActuel = s.taille * m.zone;
  a.pulse = Math.max(0, a.pulse - dt * 3);
  a.t -= dt;
  if (a.t > 0) return;
  a.t = s.recharge * m.recharge;
  const touches = ennemisProches(etat, j.x, j.y, a.rayonActuel, tamponAura);
  const n = touches.length;
  for (const e of touches) infligerDegats(etat, e, s.degats, a.id, e.x - j.x, e.y - j.y, 35);
  if (s.soin && n) j.pv = Math.min(j.pvMax, j.pv + s.soin * Math.min(n, 5));
  if (n) a.pulse = 1;
}

// Lance : un coup droit depuis le joueur, dans la direction où il va (et, avec
// plusieurs directions, réparties autour de lui). Les directions sont calées
// sur les 8 du clavier (huitièmes de tour) : l'image du coup reste nette.
const HUITIEME = TAU / 8;
const tamponRayon = [];
function majRayon(a, etat, dt, s) {
  a.t -= dt;
  if (a.t > 0) return;
  const j = etat.joueur;
  const m = j.mod;
  a.t = s.recharge * m.recharge;
  const d = s.nombre + m.projectiles;
  const base = Math.atan2(j.dirY, j.dirX);
  const L = s.longueur * Math.sqrt(m.zone);
  const W = s.taille * m.zone;
  for (let k = 0; k < d; k++) {
    const huitieme = Math.round((base + (k * TAU) / d) / HUITIEME);
    const ang = huitieme * HUITIEME;
    const cx = Math.cos(ang);
    const cy = Math.sin(ang);
    const x2 = j.x + cx * L;
    const y2 = j.y + cy * L;
    let impacts = 0;
    for (const e of ennemisProches(etat, (j.x + x2) / 2, (j.y + y2) / 2, L / 2 + W, tamponRayon)) {
      const lim = W / 2 + e.r;
      if (distSegment2(e.x, e.y, j.x, j.y, x2, y2) > lim * lim) continue;
      infligerDegats(etat, e, s.degats, a.id, cx, cy, 90);
      if (impacts++ < 6) etat.effets.push({ type: 'impact', source: a.id, x: e.x, y: e.y - e.r * 0.3, vie: 0.14, vieMax: 0.14 });
    }
    // dir : 0 = droite, 1 = bas-droite, 2 = bas… (sens des aiguilles d'une montre, y vers le bas)
    etat.effets.push({ type: 'rayon', source: a.id, dir: ((huitieme % 8) + 8) % 8, longueur: L, largeur: W, vie: 0.25, vieMax: 0.25 });
  }
  etat.evenements.push({ type: 'rayon' });
}

function majBoomerang(a, etat, dt, s) {
  a.t -= dt;
  if (a.t > 0) return;
  const j = etat.joueur;
  const m = j.mod;
  const n = s.nombre + m.projectiles;
  const c = plusProches(etat, j.x, j.y, 1, 600)[0];
  if (!c && !s.etoile) {
    a.t = 0.15;
    return;
  }
  a.t = s.recharge * m.recharge;
  const base = c ? Math.atan2(c.y - j.y, c.x - j.x) : etat.hasard() * TAU;
  for (let k = 0; k < n; k++) {
    const ang = s.etoile ? base + (k * TAU) / n : base + (k - (n - 1) / 2) * 0.45;
    etat.projectiles.push({
      type: 'boomerang',
      source: a.id,
      x: j.x,
      y: j.y,
      dx: Math.cos(ang),
      dy: Math.sin(ang),
      v: s.vitesse,
      vr: 0,
      parcouru: 0,
      portee: s.portee * m.duree,
      retour: false,
      r: s.taille * Math.sqrt(m.zone),
      degats: s.degats,
      vie: 5,
      cds: new Map(),
      rot: 0,
    });
  }
}

const tamponEclair = [];
const visibles = [];
function majEclair(a, etat, dt, s) {
  a.t -= dt;
  if (a.t > 0) return;
  const j = etat.joueur;
  const m = j.mod;
  visibles.length = 0;
  for (const e of etat.ennemis) if (!e.mort && !e.cache && Math.abs(e.x - j.x) < 620 && Math.abs(e.y - j.y) < 350) visibles.push(e);
  if (!visibles.length) {
    a.t = 0.2;
    return;
  }
  a.t = s.recharge * m.recharge;
  const frappes = s.nombre + m.projectiles;
  const touches = new Set();
  const explosion = s.explosion * m.zone;
  for (let f = 0; f < frappes; f++) {
    let c = null;
    for (let essai = 0; essai < 8 && !c; essai++) {
      const e = visibles[etat.hasard.entier(visibles.length)];
      if (!touches.has(e.id) && !e.mort) c = e;
    }
    if (!c) break;
    const points = [{ x: c.x + etat.hasard.entre(-30, 30), y: c.y - 280 }];
    for (let r = 0; r <= s.rebonds && c; r++) {
      touches.add(c.id);
      const cx = c.x;
      const cy = c.y;
      points.push({ x: cx, y: cy });
      infligerDegats(etat, c, s.degats, a.id);
      if (explosion) {
        for (const e of ennemisProches(etat, cx, cy, explosion, tamponEclair)) {
          if (!touches.has(e.id)) infligerDegats(etat, e, s.degats * s.explosionMult, a.id, e.x - cx, e.y - cy, 60, true);
        }
      }
      let suivant = null;
      let md = Infinity;
      for (const e of ennemisProches(etat, cx, cy, s.portee * m.zone, tamponEclair)) {
        if (touches.has(e.id) || e.mort) continue;
        const d = (e.x - cx) ** 2 + (e.y - cy) ** 2;
        if (d < md) {
          md = d;
          suivant = e;
        }
      }
      c = suivant;
    }
    etat.effets.push({ type: 'eclair', source: a.id, points, vie: 0.22, vieMax: 0.22, explosion });
  }
  etat.evenements.push({ type: 'eclair' });
}

function majFlaque(a, etat, dt, s) {
  a.t -= dt;
  if (a.t > 0) return;
  const j = etat.joueur;
  const m = j.mod;
  a.t = s.recharge * m.recharge;
  const n = s.nombre + m.projectiles;
  const proches = plusProches(etat, j.x, j.y, 12, 380);
  for (let k = 0; k < n; k++) {
    let x;
    let y;
    if (proches.length) {
      const e = proches[etat.hasard.entier(proches.length)];
      x = e.x;
      y = e.y;
    } else {
      const ang = etat.hasard() * TAU;
      const d = etat.hasard.entre(40, 160);
      x = j.x + Math.cos(ang) * d;
      y = j.y + Math.sin(ang) * d;
    }
    const duree = s.duree * m.duree;
    etat.zones.push({ source: a.id, x, y, r: s.taille * m.zone, vie: duree, vieMax: duree, tic: s.tic, t: 0, degats: s.degats, ralentit: s.ralentit });
  }
}

// Hache : vitesse vers le haut, un peu de côté, puis la gravité la fait
// retomber (comme la hache de Vampire Survivors). Mouvement dans majProjectiles.
export const GRAVITE_HACHE = 1250;
function majHache(a, etat, dt, s) {
  a.t -= dt;
  if (a.t > 0) return;
  const j = etat.joueur;
  const m = j.mod;
  a.t = s.recharge * m.recharge;
  const n = s.nombre + m.projectiles;
  for (let k = 0; k < n; k++) {
    // Réparties de part et d'autre, du côté où il regarde d'abord.
    const f = n === 1 ? 0.5 : k / (n - 1);
    const vx = (f - 0.5) * 2 * s.ecart + j.cote * 60 + etat.hasard.entre(-25, 25);
    etat.projectiles.push({
      type: 'hache',
      source: a.id,
      x: j.x,
      y: j.y - 10,
      vx,
      vy: -s.vitesse * Math.sqrt(m.duree) * etat.hasard.entre(0.92, 1.08),
      r: s.taille * Math.sqrt(m.zone),
      degats: s.degats,
      vie: 3,
      rot: 0,
      sens: vx < 0 ? -1 : 1,
      touches: new Set(),
    });
  }
  etat.evenements.push({ type: 'hache' });
}

// Éclats : en rafale (un éclat toutes les 0,06 s), dans la direction du joueur.
const ECART_ECLATS = 0.06;
function majEclats(a, etat, dt, s) {
  const j = etat.joueur;
  if (a.salve?.length) {
    for (const c of a.salve) c.dans -= dt;
    while (a.salve.length && a.salve[0].dans <= 0) lancerEclat(a, etat, s, a.salve.shift());
  }
  a.t -= dt;
  if (a.t > 0) return;
  a.t = s.recharge * j.mod.recharge;
  const n = s.nombre + j.mod.projectiles;
  a.salve = [];
  for (let k = 0; k < n; k++) a.salve.push({ dans: k * ECART_ECLATS, decal: ((k % 3) - 1) * 7 });
  while (a.salve.length && a.salve[0].dans <= 0) lancerEclat(a, etat, s, a.salve.shift());
}

function lancerEclat(a, etat, s, c) {
  const j = etat.joueur;
  const m = j.mod;
  const d = Math.hypot(j.dirX, j.dirY) > 0.1 ? Math.atan2(j.dirY, j.dirX) : j.cote < 0 ? Math.PI : 0;
  for (const ang of s.deuxSens ? [d, d + Math.PI] : [d]) {
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    etat.projectiles.push({
      type: 'balle',
      sprite: 'eclat',
      source: a.id,
      x: j.x - uy * c.decal,
      y: j.y + ux * c.decal,
      vx: ux * s.vitesse,
      vy: uy * s.vitesse,
      r: s.taille * Math.sqrt(m.zone),
      degats: s.degats,
      perce: s.perce,
      vie: s.duree * m.duree,
      touches: new Set(),
    });
  }
  etat.evenements.push({ type: 'eclats' });
}

// Grenade : vole en cloche du joueur jusqu'à un ennemi proche (au hasard
// parmi les 8 plus proches), puis explose. Le vol est dans majProjectiles.
function majGrenade(a, etat, dt, s) {
  a.t -= dt;
  if (a.t > 0) return;
  const j = etat.joueur;
  const m = j.mod;
  const cibles = plusProches(etat, j.x, j.y, 8, 460);
  if (!cibles.length) {
    a.t = 0.2;
    return;
  }
  a.t = s.recharge * m.recharge;
  const n = s.nombre + m.projectiles;
  const choix = cibles.map((e) => ({ x: e.x, y: e.y }));
  for (let k = 0; k < n; k++) {
    const c = choix.length ? choix.splice(etat.hasard.entier(choix.length), 1)[0] : { x: j.x + etat.hasard.entre(-200, 200), y: j.y + etat.hasard.entre(-150, 150) };
    etat.projectiles.push({
      type: 'obus',
      source: a.id,
      x: j.x,
      y: j.y,
      x0: j.x,
      y0: j.y,
      x1: c.x,
      y1: c.y,
      t: 0,
      T: s.vol * (0.9 + k * 0.08),
      h: 0, // hauteur au-dessus du sol (rendu)
      r: rayonExplosion(s.taille * Math.sqrt(m.zone)),
      degats: s.degats,
      feu: s.feu,
      vie: 5,
    });
  }
  etat.evenements.push({ type: 'grenade' });
}

// Rayon d'une explosion de grenade : au-delà de 80, il grandit deux fois moins
// vite, et jamais plus de 130 (une Poudrière bien montée couvrait tout l'écran).
export const rayonExplosion = (r) => (r <= 80 ? r : Math.min(130, 80 + (r - 80) * 0.45));

// Baguette : les étincelles partent en éventail puis virent vers leur cible.
function majBaguette(a, etat, dt, s) {
  a.t -= dt;
  if (a.t > 0) return;
  const j = etat.joueur;
  const m = j.mod;
  a.t = s.recharge * m.recharge;
  const n = s.nombre + m.projectiles;
  const base = etat.hasard() * TAU;
  for (let k = 0; k < n; k++) {
    const ang = base + (k * TAU) / n;
    etat.projectiles.push({
      type: 'balle',
      source: a.id,
      x: j.x,
      y: j.y,
      vx: Math.cos(ang) * s.vitesse,
      vy: Math.sin(ang) * s.vitesse,
      r: s.taille * Math.sqrt(m.zone),
      degats: s.degats,
      perce: s.perce,
      vie: s.duree * m.duree,
      guide: s.virage,
      cible: null,
      touches: new Set(),
    });
  }
  etat.evenements.push({ type: 'baguette' });
}
