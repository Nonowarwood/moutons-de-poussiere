// Effets des objets (legendaires.js) qui ne sont pas de simples
// multiplicateurs (ceux-là sont dans bonus.js, recalculerMod). Le moteur
// appelle chaque fonction à un moment précis :
//   majReliques    à chaque pas : minuteries, auras        (simulation.js)
//   surTiret       au début d'un dash                       (simulation.js)
//   pendantTiret   à chaque pas d'un dash                   (simulation.js)
//   diviserBalle / rebondirBalle   une balle touche         (simulation.js)
//   surGemme / surNiveau           gemme, niveau gagné      (simulation.js)
//   modifierCoup   avant un coup : multiplicateurs          (combat.js)
//   apresCoup      après un coup direct (pas secondaire)    (combat.js)
//   surTue         un ennemi battu                          (combat.js)
//   surBlesse      le joueur encaisse un coup               (combat.js)
//   surEsquive     un coup évité pendant un dash            (combat.js)
// L'état propre aux objets (minuteries, compteurs, cumuls) est dans
// j.reliques ; il naît à la première utilisation.
import { distSegment2, ennemisProches, exploser, infligerDegats, plusProches } from './combat.js';
import { facteurPV } from './ennemis.js';
import { recalculerMod } from './bonus.js';
import { ARMES } from './armes.js';

const TAU = Math.PI * 2;
// Dégâts fixes d'un objet : suivent la résistance des ennemis (comme le Poker).
const D = (etat, x) => x * facteurPV(etat.temps / 60);
const etatReliques = (j) => (j.reliques ||= { coups: {}, rayons: {}, vortex: [] });
const estArme = (j, source) => j.armes.some((a) => a.id === source);
const chef = (e) => e.elite || e.gardien || e.type === 'boss';

function soigner(etat, x) {
  const j = etat.joueur;
  j.pv = Math.min(j.pvMax, j.pv + x);
}

// Un cercle qui suit le joueur (Fromage) ou reste posé (Fanion), dessiné
// discrètement ; une seule zone par objet, retrouvée par z.aura.
function aura(etat, id, r, x, y, suit) {
  let z = etat.zones.find((zn) => zn.aura === id);
  if (!z) {
    z = { source: id, aura: id, discret: true, x, y, r, vie: 1e9, vieMax: 1e9 + 1, tic: 1e9, t: 1e9, degats: 0, ralentit: 0 };
    etat.zones.push(z);
  }
  z.suit = suit;
  z.r = r;
  if (!suit) {
    z.x = x;
    z.y = y;
  }
  return z;
}

// Une onde qui s'élargit un instant (Corne, Gong) : une zone sans dégâts.
function onde(etat, id, x, y, r) {
  etat.zones.push({ source: id, x, y, r, vie: 0.4, vieMax: 0.45, tic: 1e9, t: 1e9, degats: 0, ralentit: 0 });
}

// Repousse les ennemis autour de (x, y)
function repousser(etat, x, y, r, force, etourdir, tampon) {
  for (const e of ennemisProches(etat, x, y, r, tampon)) {
    if (etourdir) e.gele = Math.max(e.gele, etourdir);
    if (!(e.recul > 0)) continue;
    const d = Math.hypot(e.x - x, e.y - y) || 1;
    e.vx += ((e.x - x) / d) * force * e.recul;
    e.vy += ((e.y - y) / d) * force * e.recul;
  }
}

function tirer(etat, source, x, y, ang, { vitesse = 420, degats, r = 4, perce = 1, vie = 0.7, guide = 0, eclat = false, touches = null }) {
  etat.projectiles.push({
    type: 'balle',
    source,
    x,
    y,
    vx: Math.cos(ang) * vitesse,
    vy: Math.sin(ang) * vitesse,
    r,
    degats,
    perce,
    vie,
    guide: guide || undefined,
    eclat,
    touches: touches || new Set(),
  });
}

// Boosts passagers (bonus.js les applique ; consommables.js les retire à leur fin)
function booster(etat, saveur, id, effet, duree) {
  const j = etat.joueur;
  j.boosts = j.boosts.filter((b) => b.saveur !== saveur);
  j.boosts.push({ ...effet, saveur, id, fin: etat.temps + duree });
  recalculerMod(j);
}

// Tarot : les arcanes, un effet de 60 s chacun.
const ARCANES = {
  force: { degats: 0.3 },
  chariot: { vitesse: 0.25 },
  soleil: { regen: 2 },
  roue: { chance: 0.15 },
  ermite: { armure: 0.3 },
  etoile: { aimant: 1 },
};

const tamponAura = [];
const tamponOnde = [];
const tamponVortex = [];
const tamponRayon = [];

export function majReliques(etat, dt) {
  const j = etat.joueur;
  const l = j.legendaires;
  const R = etatReliques(j);
  const t = etat.temps;

  // Adrénaline : sous 30 % de PV (recalculerMod lit j.adrenaline)
  if (l.adrenaline) {
    const a = j.pv < 0.3 * j.pvMax;
    if (a !== !!j.adrenaline) {
      j.adrenaline = a;
      recalculerMod(j);
    }
  }
  // Miel : au plus 3 PV/s de soin
  if (l.miel) R.miel = Math.min(3, (R.miel ?? 3) + 3 * dt);
  // Cumuls qui retombent : Collier, Obsidienne
  if (R.collierN && t > R.collierFin) R.collierN = 0;
  if (R.obsN && t > R.obsFin) R.obsN = 0;

  // Fromage : puanteur autour du joueur, un tic toutes les 0,5 s
  if (l.fromage) {
    const rayon = 60 + 6 * (l.fromage - 1);
    aura(etat, 'fromage', rayon, j.x, j.y, true);
    R.fromage = (R.fromage ?? 0.5) - dt;
    if (R.fromage <= 0) {
      R.fromage += 0.5;
      for (const e of ennemisProches(etat, j.x, j.y, rayon, tamponAura)) infligerDegats(etat, e, 1.5 * l.fromage, 'fromage', 0, 0, 0, true);
    }
  }

  // Corne : un cri qui repousse et étourdit
  if (l.corne) {
    R.corne = (R.corne ?? 5) - dt;
    if (R.corne <= 0) {
      R.corne = Math.max(10, 30 - 5 * (l.corne - 1));
      repousser(etat, j.x, j.y, 170, 320, 1, tamponOnde);
      onde(etat, 'corne', j.x, j.y, 170);
      etat.evenements.push({ type: 'explosion' });
    }
  }

  // Comète : sur l'ennemi le plus résistant à portée
  if (l.comete) {
    R.comete = (R.comete ?? 3) - dt;
    if (R.comete <= 0) {
      let cible = null;
      for (const e of ennemisProches(etat, j.x, j.y, 600, tamponAura)) if (!cible || e.pv > cible.pv) cible = e;
      if (cible) {
        R.comete = 8 - 2 * (l.comete - 1);
        etat.effets.push({ type: 'eclair', source: 'comete', points: [{ x: cible.x - 140, y: cible.y - 420 }, { x: cible.x, y: cible.y }], vie: 0.25, vieMax: 0.25, explosion: 0 });
        exploser(etat, cible.x, cible.y, 80 * Math.sqrt(j.mod.zone), D(etat, 45), 'comete');
      } else R.comete = 0.5;
    }
  }

  // Masques : Comédie puis Tragédie, 15 s chacune
  if (l.masques) {
    R.masques = (R.masques ?? 0) - dt;
    if (R.masques <= 0) {
      R.masques = 15;
      R.tragedie = !R.tragedie;
      const k = 1 + 0.5 * (l.masques - 1);
      const effet = R.tragedie ? { degats: 0.4 * k, recus: 0.2 } : { vitesse: 0.3 * k, cadence: 0.2 * k };
      booster(etat, 'masques', 'masques', effet, 15);
    }
  }

  // Tarot : chaque minute, des arcanes au hasard
  if (l.tarot) {
    R.tarot = (R.tarot ?? 0) - dt;
    if (R.tarot <= 0) {
      R.tarot = 60;
      const ids = Object.keys(ARCANES);
      for (let k = 0; k < Math.min(l.tarot, ids.length); k++) {
        const id = ids.splice(etat.hasard.entier(ids.length), 1)[0];
        booster(etat, `tarot-${id}`, 'tarot', ARCANES[id], 60);
      }
      etat.evenements.push({ type: 'combo' });
    }
  }

  // Fanion : 1 s sans bouger le plante ; son cercle donne dégâts et soin
  if (l.fanion) {
    R.immobile = !j.bouge && !(j.tiretActif > 0) ? (R.immobile || 0) + dt : 0;
    const rayon = 110;
    const f = R.fanion;
    j.dansFanion = !!f && (j.x - f.x) ** 2 + (j.y - f.y) ** 2 < rayon * rayon;
    if (R.immobile >= 1 && !j.dansFanion) {
      R.fanion = { x: j.x, y: j.y };
      aura(etat, 'fanion', rayon, j.x, j.y, false);
      j.dansFanion = true;
      etat.evenements.push({ type: 'charge', palier: 1 });
    }
    if (j.dansFanion) soigner(etat, 2 * l.fanion * dt);
  }

  // Rose : sous 25 % de PV, une vague de feu qui soigne
  if (l.rose && j.pv > 0 && j.pv < 0.25 * j.pvMax && t >= (R.rose ?? 0)) {
    R.rose = t + 90 - 20 * (l.rose - 1);
    soigner(etat, 0.3 * j.pvMax);
    exploser(etat, j.x, j.y, 190 * Math.sqrt(j.mod.zone), D(etat, 40), 'rose');
    etat.evenements.push({ type: 'soin' });
  }

  // Vortex : aspire 3 s autour de l'ennemi le plus proche, puis explose
  if (l.vortex) {
    R.vortexT = (R.vortexT ?? 6) - dt;
    if (R.vortexT <= 0) {
      const c = plusProches(etat, j.x, j.y, 1, 500)[0];
      if (c) {
        R.vortexT = 20 - 4 * (l.vortex - 1);
        R.vortex.push({ x: c.x, y: c.y, t: 3 });
        etat.zones.push({ source: 'vortex', x: c.x, y: c.y, r: 220, vie: 3, vieMax: 3.15, tic: 1e9, t: 1e9, degats: 0, ralentit: 0 });
      } else R.vortexT = 0.5;
    }
  }
  if (R.vortex.length) {
    for (const v of R.vortex) {
      v.t -= dt;
      for (const e of ennemisProches(etat, v.x, v.y, 220, tamponVortex)) {
        if (!(e.recul > 0)) continue;
        const d = Math.hypot(v.x - e.x, v.y - e.y) || 1;
        e.vx += ((v.x - e.x) / d) * 900 * dt * e.recul;
        e.vy += ((v.y - e.y) / d) * 900 * dt * e.recul;
      }
      if (v.t <= 0) exploser(etat, v.x, v.y, 160 * Math.sqrt(j.mod.zone), D(etat, 90), 'vortex');
    }
    R.vortex = R.vortex.filter((v) => v.t > 0);
  }

  // Rayon céleste : chaque arme évoluée tire un rayon de lumière
  if (l.rayonCeleste) {
    const periode = 4 - (l.rayonCeleste - 1);
    for (const a of j.armes) {
      if (!ARMES[a.id].evolution) continue;
      R.rayons[a.id] = (R.rayons[a.id] ?? periode) - dt;
      if (R.rayons[a.id] > 0) continue;
      const c = plusProches(etat, j.x, j.y, 1, 520)[0];
      if (!c) {
        R.rayons[a.id] = 0.3;
        continue;
      }
      R.rayons[a.id] = periode;
      const d = Math.hypot(c.x - j.x, c.y - j.y) || 1;
      const x1 = j.x + ((c.x - j.x) / d) * 560;
      const y1 = j.y + ((c.y - j.y) / d) * 560;
      for (const e of ennemisProches(etat, (j.x + x1) / 2, (j.y + y1) / 2, 290, tamponRayon)) {
        if (distSegment2(e.x, e.y, j.x, j.y, x1, y1) < (16 + e.r) ** 2) infligerDegats(etat, e, D(etat, 30), 'rayonCeleste', x1 - j.x, y1 - j.y, 60, true);
      }
      etat.effets.push({ type: 'eclair', source: 'rayonCeleste', points: [{ x: j.x, y: j.y - 10 }, { x: x1, y: y1 }], vie: 0.3, vieMax: 0.3, explosion: 0 });
      etat.evenements.push({ type: 'rayon' });
    }
  }
}

export function surTiret(etat, mega) {
  if (etat.zone) return; // dans la clairière du marchand, rien
  const j = etat.joueur;
  const l = j.legendaires;
  // Mouton : un nuage de poussière qui ralentit
  if (l.mouton) {
    const vie = 1.5 + 0.5 * (l.mouton - 1);
    etat.zones.push({ source: 'mouton', x: j.x, y: j.y, r: 55, vie, vieMax: vie + 0.15, tic: 0.2, t: 0, degats: 0, ralentit: 0.3 });
  }
  // Flèches du fuyard : une gerbe vers l'arrière
  if (l.flechesFuyard) {
    const n = 5 + 3 * (l.flechesFuyard - 1);
    const dos = Math.atan2(-j.tiretY, -j.tiretX);
    for (let k = 0; k < n; k++) tirer(etat, 'flechesFuyard', j.x, j.y, dos + (k / (n - 1 || 1) - 0.5) * 1.1, { vitesse: 520, degats: D(etat, 8), r: 4, perce: 2, vie: 0.5 });
  }
  void mega;
}

// Givre du dash : les ennemis traversés sont gelés
export function pendantTiret(etat) {
  const j = etat.joueur;
  const n = j.legendaires.givreDash;
  if (!n || etat.zone) return;
  const duree = 0.8 + 0.4 * (n - 1);
  for (const e of ennemisProches(etat, j.x, j.y, j.r + 6, tamponAura)) e.gele = Math.max(e.gele, duree);
}

// Multiplicateurs d'un coup (appelé pour chaque coup : doit rester rapide)
export function modifierCoup(etat, e, d) {
  const j = etat.joueur;
  const l = j.legendaires;
  if (l.premierSang && !e.entame) d *= 1 + 0.25 * l.premierSang;
  e.entame = true;
  if (l.loupe && chef(e)) d *= 1 + 0.2 * l.loupe;
  const R = j.reliques;
  if (R) {
    if (R.collierN) d *= 1 + 0.005 * R.collierN;
    if (R.obsN) d *= 1 + (0.03 + 0.03 * l.obsidienne) * R.obsN;
  }
  if (j.dansFanion) d *= 1.35 + 0.15 * (l.fanion - 1);
  return d;
}

// Après un coup direct : Deux (double frappe), Diamant (critique qui rebondit)
export function apresCoup(etat, e, base, crit, source) {
  const j = etat.joueur;
  const l = j.legendaires;
  if (l.deux && e.pv > 0 && estArme(j, source) && etat.hasard() < Math.min(0.5, 0.08 * l.deux)) infligerDegats(etat, e, base, source, 0, 0, 0, true);
  if (crit && l.diamant && etat.hasard() < 0.25 + 0.15 * (l.diamant - 1)) {
    let autre = null;
    let dmin = Infinity;
    for (const o of ennemisProches(etat, e.x, e.y, 140, tamponAura)) {
      const d = (o.x - e.x) ** 2 + (o.y - e.y) ** 2;
      if (o !== e && d < dmin) {
        dmin = d;
        autre = o;
      }
    }
    if (autre) {
      etat.effets.push({ type: 'eclair', source: 'diamant', points: [{ x: e.x, y: e.y }, { x: autre.x, y: autre.y }], vie: 0.15, vieMax: 0.15, explosion: 0 });
      infligerDegats(etat, autre, base * 2, source, 0, 0, 0, true);
    }
  }
}

// Le Dix : le n-ième coup de chaque arme est un critique ×3
export function coupDuDix(etat, source) {
  const j = etat.joueur;
  const n = j.legendaires.dix;
  if (!n || !estArme(j, source)) return false;
  const c = etatReliques(j).coups;
  c[source] = (c[source] || 0) + 1;
  if (c[source] < 12 - 2 * n) return false;
  c[source] = 0;
  return true;
}

export function surTue(etat, e) {
  const j = etat.joueur;
  const l = j.legendaires;
  const R = etatReliques(j);
  if (l.collier) {
    R.collierN = Math.min(20 + 10 * (l.collier - 1), (R.collierN || 0) + 1);
    R.collierFin = etat.temps + 5;
  }
  if (l.trophee && e.gardien) {
    j.pvMax += 5 * l.trophee;
    soigner(etat, 5 * l.trophee);
    j.tropheeDegats = (j.tropheeDegats || 0) + 0.02 * l.trophee;
    recalculerMod(j);
  }
  // Lanterne des âmes : des feux follets qui cherchent les ennemis
  if (l.lanterneAmes && (R.ames = (R.ames || 0) + 1) >= 100 - 20 * (l.lanterneAmes - 1) && etat.temps >= (R.amesPret ?? 0)) {
    R.ames = 0;
    R.amesPret = etat.temps + 4;
    for (let k = 0; k < 8; k++) tirer(etat, 'lanterneAmes', j.x, j.y, (k / 8) * TAU, { vitesse: 280, degats: D(etat, 18), r: 5, vie: 3, guide: 5 });
  }
  // Supernova : une explosion qui balaie l'écran (15 s au moins entre deux :
  // tard dans la partie, on bat des dizaines d'ennemis par seconde)
  if (l.supernova && (R.nova = (R.nova || 0) + 1) >= 150 - 30 * (l.supernova - 1) && etat.temps >= (R.novaPret ?? 0)) {
    R.nova = 0;
    R.novaPret = etat.temps + 15;
    exploser(etat, j.x, j.y, 600, D(etat, 30), 'supernova');
    etat.evenements.push({ type: 'bombe' }); // son, flash et petit arrêt d'image
  }
}

export function surBlesse(etat) {
  const j = etat.joueur;
  const l = j.legendaires;
  const R = etatReliques(j);
  const t = etat.temps;
  // Clous : une étoile de clous (une fois par seconde au plus)
  if (l.clous && t >= (R.clous ?? 0)) {
    R.clous = t + 1;
    const n = 2 + 2 * l.clous;
    const a0 = etat.hasard() * TAU;
    for (let k = 0; k < n; k++) tirer(etat, 'clous', j.x, j.y, a0 + (k / n) * TAU, { vitesse: 400, degats: D(etat, 2.5), r: 3, perce: 2, vie: 0.6 });
  }
  // Toile : les ennemis collés à toi sont ralentis
  if (l.toile) {
    const duree = 0.5 + 0.5 * l.toile;
    for (const e of ennemisProches(etat, j.x, j.y, j.r + 30, tamponOnde)) {
      e.lentForce = e.lent > 0 ? Math.max(e.lentForce || 0, 0.5) : 0.5;
      e.lent = Math.max(e.lent, duree);
    }
  }
  // Gong : une onde qui repousse et blesse (toutes les 3 s au plus)
  if (l.gong && t >= (R.gong ?? 0)) {
    R.gong = t + 3;
    for (const e of ennemisProches(etat, j.x, j.y, 140, tamponOnde)) infligerDegats(etat, e, D(etat, 3) * l.gong, 'gong', e.x - j.x, e.y - j.y, 0, true);
    repousser(etat, j.x, j.y, 140, 260, 0, tamponOnde);
    onde(etat, 'gong', j.x, j.y, 140);
  }
  // Obsidienne : chaque coup encaissé donne des dégâts (10 fois au plus)
  if (l.obsidienne) {
    R.obsN = Math.min(10, (R.obsN || 0) + 1);
    R.obsFin = t + 8;
  }
}

// Bracelet : un coup évité pendant le dash fige le temps et rend une charge
export function surEsquive(etat, chargesMax) {
  const j = etat.joueur;
  const n = j.legendaires.bracelet;
  if (!n) return;
  const R = etatReliques(j);
  if (etat.temps < (R.bracelet ?? 0)) return;
  R.bracelet = etat.temps + 2;
  etat.gel = Math.max(etat.gel, 1 + 0.5 * (n - 1));
  j.tiretCharges = Math.min(chargesMax, j.tiretCharges + 1);
  etat.evenements.push({ type: 'gel' });
}

export function surGemme(etat) {
  const j = etat.joueur;
  const n = j.legendaires.miel;
  if (!n) return;
  const R = etatReliques(j);
  const s = Math.min(0.2 * n, R.miel ?? 3);
  if (s <= 0) return;
  R.miel = (R.miel ?? 3) - s;
  soigner(etat, s);
}

export function surNiveau(etat) {
  const j = etat.joueur;
  const n = j.legendaires.jouvence;
  if (!n) return;
  soigner(etat, (0.25 + 0.15 * (n - 1)) * j.pvMax);
  j.intouchable = Math.max(j.intouchable, 2);
}

// Prisme : au premier ennemi touché, un tir d'arme se divise en éclats
export function diviserBalle(etat, p, e) {
  const n = etat.joueur.legendaires.prisme;
  if (!n || p.eclat || p.prisme || !estArme(etat.joueur, p.source)) return;
  p.prisme = true;
  const ang = Math.atan2(p.vy, p.vx);
  const v = Math.hypot(p.vx, p.vy);
  const m = n + 1;
  for (let k = 0; k < m; k++) {
    const a = ang + (k / (m - 1) - 0.5) * 1.2;
    tirer(etat, p.source, p.x, p.y, a, { vitesse: v, degats: p.degats * 0.5, r: Math.max(2, p.r * 0.7), perce: 1, vie: 0.4, eclat: true, touches: new Set([e.id]) });
  }
}

// Gelée : un tir qui devait s'arrêter rebondit vers un autre ennemi.
// Renvoie true si le tir continue.
export function rebondirBalle(etat, p) {
  const n = etat.joueur.legendaires.gelee;
  if (!n) return false;
  p.rebonds ??= n;
  if (p.rebonds <= 0) return false;
  let cible = null;
  let dmin = Infinity;
  for (const e of ennemisProches(etat, p.x, p.y, 260, tamponAura)) {
    if (p.touches.has(e.id)) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < dmin) {
      dmin = d;
      cible = e;
    }
  }
  if (!cible) return false;
  p.rebonds--;
  const v = Math.hypot(p.vx, p.vy);
  const d = Math.sqrt(dmin) || 1;
  p.vx = ((cible.x - p.x) / d) * v;
  p.vy = ((cible.y - p.y) / d) * v;
  p.perce = 1;
  p.vie = Math.max(p.vie, 0.6);
  return true;
}
