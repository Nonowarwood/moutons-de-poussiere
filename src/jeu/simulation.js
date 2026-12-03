import { ajouterCarte, DUREE_CARTE } from './poker.js';
import { construireGrille, distSegment2, ennemisProches, exploser, exploserBombe, infligerDegats, majBrulures, plusProches } from './combat.js';
import { creerArme, GRAVITE_HACHE, majArmes } from './armes.js';
import { directeur, majEnnemis, majTirsEnnemis } from './ennemis.js';
import { recalculerMod } from './bonus.js';
import { gagnerOr, payerCoffrePayant } from './ameliorations.js';
import { periodePendule } from './legendaires.js';
import { PERSONNAGES, PERSONNAGE_DEFAUT } from './personnages.js';
import { majMonde, sortirDesObstacles } from './monde.js';
import { donnerObjet, majConsommables, objetAuHasard } from './consommables.js';
import { quetesActives, verifierQuetes } from './quetes.js';
import { BUTIN_RARE, chargesTiret, DUREE_BUTIN_SOL, DUREE_GEL_SABLIER, MOUVEMENT, PV_DEPART, xpPour } from './regles.js';
import { diviserBalle, majReliques, pendantTiret, rebondirBalle, surGemme, surNiveau, surTiret } from './reliques.js';
import { creerEtat } from './etat.js';
import { majClairiere } from './marchand.js';

// options.meta : niveaux achetés en boutique ; options.debloques : armes,
// bonus et objets disponibles (absent = tout) ; options.quetesFaites : ids ;
// options.totaux : cumuls des parties précédentes.
export function nouvellePartie({ graine = (Math.random() * 2 ** 32) >>> 0, meta = {}, debloques = null, quetesFaites = [], totaux = {}, personnage = PERSONNAGE_DEFAUT, cauchemar = false } = {}) {
  const etat = creerEtat(graine);
  etat.cauchemar = !!cauchemar; // mode Cauchemar (regles.js, CAUCHEMAR)
  const j = etat.joueur;
  j.meta = { ...meta };
  j.personnage = PERSONNAGES[personnage] ? personnage : PERSONNAGE_DEFAUT;
  j.perso = PERSONNAGES[j.personnage];
  j.pvMax = j.pv = PV_DEPART + 10 * (meta.vitalite || 0) + j.perso.pv;
  j.relances = 3 + (meta.relance || 0);
  j.bannissements = 2 + (meta.bannissement || 0);
  etat.debloques = debloques ? new Set(debloques) : null;
  etat.quetesRestantes = quetesActives(quetesFaites);
  etat.totaux = totaux;
  recalculerMod(j);
  j.armes.push(creerArme(j.perso.arme));
  return etat;
}

// Après la victoire : on continue, les ennemis aussi.
export function continuerSansFin(etat) {
  etat.fin = null;
  etat.sansFin = true;
}

// Un pas de simulation (dt fixe, 1/60 s dans le jeu).
export function pas(etat, dt) {
  if (etat.fin) return;
  if (etat.teleportEnAttente) return; // le voyage d'un portail (marchand.js, voyager)
  if (etat.zone) return pasClairiere(etat, dt);
  etat.temps += dt;
  if (Math.floor(etat.temps / 60) > etat.stats.parMinute.length) etat.stats.parMinute.push({ ...etat.stats.degats });
  if (etat.gel > 0) etat.gel -= dt;
  directeur(etat, dt);
  majJoueur(etat, dt);
  majConsommables(etat, dt);
  majMonde(etat, dt);
  construireGrille(etat);
  majReliques(etat, dt);
  majArmes(etat, dt);
  majProjectiles(etat, dt);
  majZones(etat, dt);
  majEnnemis(etat, dt);
  majBrulures(etat, dt);
  majTirsEnnemis(etat, dt);
  nettoyer(etat);
  majGemmes(etat, dt);
  majObjets(etat, dt);
  majEffets(etat, dt);
  const j = etat.joueur;
  if (j.pv <= 0 && !etat.fin) {
    if (j.legendaires.renaissance > 0) {
      // Seconde vie : on revient, et le temps s'arrête un instant.
      j.legendaires.renaissance--;
      j.pv = j.pvMax * 0.5;
      j.intouchable = 3;
      etat.gel = Math.max(etat.gel, 3);
      etat.evenements.push({ type: 'renaissance' });
      etat.evenements.push({ type: 'annonce', cle: 'renaissance', fort: true });
    } else {
      j.pv = 0;
      etat.fin = 'mort';
      etat.evenements.push({ type: 'fin', victoire: false });
    }
  }
  if (etat.fin || etat.temps >= etat.prochaineVerif) {
    etat.prochaineVerif = etat.temps + 0.5;
    verifierQuetes(etat);
  }
}

// Dans la clairière du marchand (src/jeu/marchand.js) : le temps de la partie
// est suspendu. Seul le joueur bouge (dash compris), sans attaquer ; ses PV
// et le Pendule n'avancent pas. E près du marchand ouvre son étal (main.js).
function pasClairiere(etat, dt) {
  const j = etat.joueur;
  if (etat.entree.megaTiret && etat.zone.pres) {
    etat.entree.megaTiret = false;
    etat.marchandEnAttente = true;
  }
  const { pv, pendule } = j;
  // Le temps passé ici, à part (l'aura de dash de la barre de vie, aura-vie.js,
  // en a besoin pour s'animer alors que etat.temps est arrêté).
  etat.tempsClairiere = (etat.tempsClairiere || 0) + dt;
  majJoueur(etat, dt);
  j.pv = pv;
  j.pendule = pendule;
  majClairiere(etat, dt);
}

const TIRET = MOUVEMENT.tiret;
const MEGA_TIRET = TIRET.mega;
const GLISSADE = MOUVEMENT.glissade;
const lisser = (dt, tau) => 1 - Math.exp(-dt / tau);

function lancerTiret(etat, mega = false) {
  const j = etat.joueur;
  const charges = mega ? MEGA_TIRET.charges : 1;
  // Le Cinq : un dash sur (6 − n) devient un méga-dash, pour une seule charge
  const cinq = j.legendaires.cinq || 0;
  if (!mega && cinq > 0 && !etat.zone && (j.dashsCinq = (j.dashsCinq || 0) + 1) >= 6 - cinq) {
    j.dashsCinq = 0;
    mega = true;
  }
  const reglages = mega ? MEGA_TIRET : TIRET;
  // Le délai de recharge part dès la première charge dépensée. Pour le
  // méga-dash, les deux charges reviennent donc, comme d'habitude, l'une
  // après l'autre.
  j.tiretMax = TIRET.recharge * j.mod.tiret;
  if (j.tiretCharges === chargesTiret(j)) j.tiretRecharge = j.tiretMax;
  j.tiretCharges -= charges;
  j.tiretActif = reglages.duree;
  j.tiretMega = mega;
  j.tiretMegaTouches = mega ? new Set() : null;
  j.depuisTiret = 0;
  j.intouchable = Math.max(j.intouchable, reglages.intouchable);
  j.tiretX = j.dirX; // direction des touches, ou celle où le héros regarde
  j.tiretY = j.dirY;
  j.tiretVitesse = reglages.vitesse * (!mega ? 1 + j.elan * TIRET.enchaine : 1);
  if (j.legendaires.fievre > 0) j.fievre = 3;
  surTiret(etat, mega); // objets : Mouton, Flèches du fuyard
  etat.evenements.push({ type: 'tiret', dx: j.tiretX, dy: j.tiretY, enchaine: !mega && j.elan > 0.15, mega });
}

// Le méga-dash touche chaque ennemi une seule fois, même si le héros reste
// contre lui pendant plusieurs images. On teste le segment parcouru : à grande
// vitesse, un simple test au point d'arrivée laisserait passer des ennemis.
function frapperMegaTiret(etat, x0, y0) {
  const j = etat.joueur;
  for (const e of etat.ennemis) {
    if (e.mort || e.cache || j.tiretMegaTouches.has(e.id)) continue;
    const rayon = MEGA_TIRET.rayon + e.r;
    if (distSegment2(e.x, e.y, x0, y0, j.x, j.y) > rayon * rayon) continue;
    j.tiretMegaTouches.add(e.id);
    infligerDegats(etat, e, MEGA_TIRET.degats, 'megaTiret', j.tiretX, j.tiretY, MEGA_TIRET.recul);
    // Les six premiers impacts ont aussi une petite étincelle : au-delà, les
    // chiffres de dégâts suffisent et évitent de surcharger l'écran.
    if (j.tiretMegaTouches.size <= 6) etat.effets.push({ type: 'impact', source: 'megaTiret', x: e.x, y: e.y - e.r * 0.3, vie: MEGA_TIRET.effet, vieMax: MEGA_TIRET.effet });
  }
}

function majJoueur(etat, dt) {
  const j = etat.joueur;
  const l = j.legendaires;
  const ix = etat.entree.x;
  const iy = etat.entree.y;
  const n = Math.hypot(ix, iy);
  j.bouge = n > 0.01;
  if (j.bouge) {
    j.dirX = ix / n;
    j.dirY = iy / n;
  }
  // Charges du dash : rechargées l'une après l'autre (l'Échine en ajoute)
  const chargesMax = chargesTiret(j);
  if (j.tiretCharges < chargesMax) {
    j.tiretRecharge -= dt;
    if (j.tiretRecharge <= 0) {
      j.tiretCharges++;
      j.tiretRecharge = j.tiretCharges < chargesMax ? j.tiretMax : 0;
    }
  }
  j.depuisTiret += dt;
  if (j.intouchable > 0) j.intouchable -= dt;
  if (j.bouclierPret > 0) j.bouclierPret -= dt;
  if (j.fievre > 0) j.fievre -= dt;
  if (l.pendule > 0) {
    j.pendule -= dt;
    if (j.pendule <= 0) {
      j.pendule = periodePendule(l.pendule);
      etat.gel = Math.max(etat.gel, 3);
      etat.evenements.push({ type: 'gel' });
    }
  }
  if (etat.entree.tiret) {
    etat.entree.tiret = false;
    j.tiretMemoire = TIRET.memoire;
  }
  if (etat.entree.megaTiret) {
    etat.entree.megaTiret = false;
    // Il ne remplace jamais un dash en cours et ne consomme rien s'il manque
    // une charge : E reste donc sans effet tant que les deux ne sont pas prêtes.
    if (j.tiretCharges >= MEGA_TIRET.charges && j.tiretActif <= 0) {
      j.tiretMemoire = 0;
      lancerTiret(etat, true);
    }
  }
  if (j.tiretMemoire > 0) {
    j.tiretMemoire -= dt;
    if (j.tiretCharges > 0 && j.tiretActif <= 0) {
      j.tiretMemoire = 0;
      lancerTiret(etat);
    }
  }
  // Le côté où il regarde : celui du dash, sinon celui où il va (s'il va assez de côté).
  if (j.tiretActif > 0) {
    if (Math.abs(j.tiretX) > 0.05) j.cote = j.tiretX < 0 ? -1 : 1;
  } else if (j.bouge && Math.abs(j.dirX) > 0.15) j.cote = j.dirX < 0 ? -1 : 1;
  const vmax = j.vitesse * j.mod.vitesse;
  if (j.tiretActif > 0) {
    j.tiretActif -= dt;
    j.vx = j.tiretX * j.tiretVitesse;
    j.vy = j.tiretY * j.tiretVitesse;
    pendantTiret(etat); // Givre du dash
    // Fin du dash : il garde de l'élan (glissade)
    if (j.tiretActif <= 0) j.elan = Math.min(GLISSADE.max, j.elan * 0.5 + GLISSADE.bonus);
  } else {
    // L'élan ne tient que si on continue à peu près dans la direction du dash
    const garde = j.bouge && j.dirX * j.tiretX + j.dirY * j.tiretY > GLISSADE.angle;
    j.elan *= Math.exp(-dt / (garde ? GLISSADE.duree : GLISSADE.duree / 4));
    if (j.elan < 0.01) j.elan = 0;
    const cible = j.bouge ? vmax * (1 + j.elan) : 0;
    const k = lisser(dt, j.bouge ? MOUVEMENT.acceleration : MOUVEMENT.freinage);
    j.vx += (j.dirX * cible - j.vx) * k; // sans touche, cible = 0 : il freine en glissant un peu
    j.vy += (j.dirY * cible - j.vy) * k;
    if (!j.bouge && Math.hypot(j.vx, j.vy) < 4) j.vx = j.vy = 0;
  }
  const xAvant = j.x;
  const yAvant = j.y;
  j.x += j.vx * dt;
  j.y += j.vy * dt;
  sortirDesObstacles(etat, j); // arbres et rochers : on glisse le long
  if (j.tiretMega) frapperMegaTiret(etat, xAvant, yAvant);
  if (j.tiretActif <= 0) {
    j.tiretMega = false;
    j.tiretMegaTouches = null;
  }
  if (j.mod.regen) j.pv = Math.min(j.pvMax, j.pv + j.mod.regen * dt);
  if (j.blesse > 0) j.blesse -= dt;
}

const tamponBalle = [];
const tamponZone = [];
function majProjectiles(etat, dt) {
  const j = etat.joueur;
  const l = etat.projectiles;
  const t = etat.temps;
  let w = 0;
  for (let i = 0; i < l.length; i++) {
    const p = l[i];
    if (p.type === 'balle') {
      if (p.guide) guider(etat, p, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vie -= dt;
      for (const e of ennemisProches(etat, p.x, p.y, p.r, tamponBalle)) {
        if (p.touches.has(e.id)) continue;
        p.touches.add(e.id);
        infligerDegats(etat, e, p.degats, p.source, p.vx, p.vy, p.recul ?? 70);
        diviserBalle(etat, p, e); // Prisme
        if (--p.perce <= 0) {
          if (!rebondirBalle(etat, p)) p.vie = 0; // Gelée
          break;
        }
      }
    } else if (p.type === 'hache') {
      // Hache : monte, retombe (gravité), traverse tout ; chaque ennemi une fois.
      p.vy += GRAVITE_HACHE * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 11 * p.sens;
      p.vie -= dt;
      for (const e of ennemisProches(etat, p.x, p.y, p.r, tamponBalle)) {
        if (p.touches.has(e.id)) continue;
        p.touches.add(e.id);
        infligerDegats(etat, e, p.degats, p.source, p.vx, p.vy, 90);
      }
    } else if (p.type === 'obus') {
      // Grenade : vole en cloche jusqu'à son point d'arrivée, puis explose.
      p.t += dt;
      const k = Math.min(1, p.t / p.T);
      p.x = p.x0 + (p.x1 - p.x0) * k;
      p.y = p.y0 + (p.y1 - p.y0) * k;
      p.h = 4 * 70 * k * (1 - k);
      if (k >= 1) {
        p.vie = 0;
        exploser(etat, p.x, p.y, p.r, p.degats, p.source);
        if (p.feu) etat.zones.push({ source: p.source, x: p.x, y: p.y, r: p.r * 0.8, vie: 2.5, vieMax: 2.5, tic: 0.4, t: 0, degats: p.feu, ralentit: 0 });
      }
    } else {
      // Boomerang : ralentit à l'aller, accélère au retour.
      p.rot += dt * 14;
      p.vie -= dt;
      let mx;
      let my;
      if (!p.retour) {
        const ralenti = Math.max(0.25, 1 - (p.parcouru / p.portee) * 0.75);
        const pasD = p.v * ralenti * dt;
        p.x += p.dx * pasD;
        p.y += p.dy * pasD;
        p.parcouru += pasD;
        mx = p.dx;
        my = p.dy;
        if (p.parcouru >= p.portee) {
          p.retour = true;
          p.vr = 60;
        }
      } else {
        const dx = j.x - p.x;
        const dy = j.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        p.vr = Math.min(p.vr + 1100 * dt, 820);
        const pasD = Math.min(p.vr * dt, d);
        p.x += (dx / d) * pasD;
        p.y += (dy / d) * pasD;
        mx = dx;
        my = dy;
        if (d < j.r + 8) p.vie = 0;
      }
      for (const e of ennemisProches(etat, p.x, p.y, p.r, tamponBalle)) {
        if ((p.cds.get(e.id) ?? -1) > t) continue;
        p.cds.set(e.id, t + 0.5);
        infligerDegats(etat, e, p.degats, p.source, mx, my, 80);
      }
    }
    if (p.vie > 0) l[w++] = p;
  }
  l.length = w;
}

// Projectile guidé (Baguette) : il vire vers sa cible, au plus de p.guide
// radians par seconde ; il en cherche une autre si la sienne meurt.
function guider(etat, p, dt) {
  // (une cible déjà touchée ne compte plus : l'étincelle qui traverse passe à la suivante)
  if (!p.cible || p.cible.mort || p.cible.cache || p.touches.has(p.cible.id)) p.cible = plusProches(etat, p.x, p.y, 4, 520).find((e) => !p.touches.has(e.id)) || null;
  if (!p.cible) return;
  const v = Math.hypot(p.vx, p.vy);
  const a = Math.atan2(p.vy, p.vx);
  let d = Math.atan2(p.cible.y - p.y, p.cible.x - p.x) - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const b = a + Math.max(-p.guide * dt, Math.min(p.guide * dt, d));
  p.vx = Math.cos(b) * v;
  p.vy = Math.sin(b) * v;
}

// z.suit : la zone reste sur le joueur (aura du Fromage) ; z.degats = 0 :
// elle ne fait que ralentir (nuage du Mouton) ou se voir (ondes des objets).
function majZones(etat, dt) {
  const l = etat.zones;
  const j = etat.joueur;
  let w = 0;
  for (let i = 0; i < l.length; i++) {
    const z = l[i];
    z.vie -= dt;
    z.t -= dt;
    if (z.suit) {
      z.x = j.x;
      z.y = j.y;
    }
    if (z.t <= 0) {
      z.t = z.tic;
      for (const e of ennemisProches(etat, z.x, z.y, z.r, tamponZone)) {
        if (z.degats > 0) infligerDegats(etat, e, z.degats, z.source);
        if (z.ralentit) {
          e.lentForce = e.lent > 0 ? Math.max(e.lentForce || 0, z.ralentit) : z.ralentit;
          e.lent = Math.max(e.lent, 0.5);
        }
      }
    }
    if (z.vie > 0) l[w++] = z;
  }
  l.length = w;
}

function nettoyer(etat) {
  const l = etat.ennemis;
  let w = 0;
  for (let i = 0; i < l.length; i++) if (!l[i].mort) l[w++] = l[i];
  l.length = w;
  if (etat.chef && etat.chef.mort) etat.chef = null;
}

function ramasser(etat, valeur) {
  const j = etat.joueur;
  j.xp += valeur * j.mod.xp;
  etat.stats.ramasse += valeur;
  surGemme(etat); // Miel
  etat.evenements.push({ type: 'ramasse', valeur });
  while (j.xp >= xpPour(j.niveau)) {
    j.xp -= xpPour(j.niveau);
    j.niveau++;
    etat.niveauxEnAttente++;
    etat.evenements.push({ type: 'niveau', niveau: j.niveau });
    surNiveau(etat); // Jouvence
  }
}

// Gemmes et pièces : aspirées dans le rayon de l'aimant (petit recul d'abord).
function aspirer(o, j, dt) {
  const dx = j.x - o.x;
  const dy = j.y - o.y;
  const d = Math.hypot(dx, dy) || 0.001;
  if (!o.attire && d < j.mod.aimant) {
    o.attire = true;
    o.v = -160;
  }
  if (o.attire) {
    o.v = Math.min(o.v + 1700 * dt, 950);
    const s = Math.min(o.v * dt, d);
    o.x += (dx / d) * s;
    o.y += (dy / d) * s;
  }
  return d;
}

function majGemmes(etat, dt) {
  const j = etat.joueur;
  const l = etat.gemmes;
  let w = 0;
  for (let i = 0; i < l.length; i++) {
    const g = l[i];
    if (aspirer(g, j, dt) < j.r + 6) {
      ramasser(etat, g.valeur);
      continue;
    }
    l[w++] = g;
  }
  l.length = w;
}

const COFFRES = { petitCoffre: 'petit', coffre: 'normal', coffreLegendaire: 'legendaire' };

function majObjets(etat, dt) {
  const j = etat.joueur;
  const l = etat.objets;
  let w = 0;
  for (let i = 0; i < l.length; i++) {
    const o = l[i];
    o.t += dt;
    const piece = o.type === 'piece' || o.type === 'sac';
    // Cartes (Joker) : on choisit les siennes, rien ne les attire ; elles finissent par disparaître
    if (o.type === 'carte' && o.t > DUREE_CARTE) continue;
    // Objets rares (cœur, aimant, bombe, sablier) : ils disparaissent aussi
    if (BUTIN_RARE[o.type] && o.t > DUREE_BUTIN_SOL) continue;
    const d = piece ? aspirer(o, j, dt) : Math.hypot(j.x - o.x, j.y - o.y);
    if (d < j.r + (o.type === 'carte' ? 8 : 18)) {
      // Coffre payant : il reste fermé tant qu'on n'a pas l'or ; payé, il
      // s'ouvre avec sa loterie (coffresEnAttente)
      if (o.type === 'coffrePayant' && !payerCoffrePayant(etat)) {
        l[w++] = o;
        continue;
      }
      // Un coffre ramassé reste un instant au sol, ouvert (pour le rendu).
      if (o.type === 'coffrePayant') etat.evenements.push({ type: 'coffreOuvert', sorte: o.type, x: o.x, y: o.y });
      if (o.type === 'coffreObjet' || COFFRES[o.type]) etat.evenements.push({ type: 'coffreOuvert', sorte: o.type, x: o.x, y: o.y });
      switch (o.type) {
        case 'coeur':
          // Trousse : +50 % par exemplaire ; Bandelettes (maudit) : rien
          if (!j.legendaires.bandelettes) j.pv = Math.min(j.pvMax, j.pv + 30 * (1 + 0.5 * (j.legendaires.trousse || 0)));
          etat.evenements.push({ type: 'soin' });
          break;
        case 'aimant':
          for (const g of etat.gemmes) if (!g.attire) Object.assign(g, { attire: true, v: -120 });
          for (const p of etat.objets) if ((p.type === 'piece' || p.type === 'sac') && !p.attire) Object.assign(p, { attire: true, v: -120 });
          etat.evenements.push({ type: 'aimant' });
          break;
        case 'piece':
        case 'sac':
          gagnerOr(etat, o.valeur);
          etat.evenements.push({ type: o.type });
          break;
        case 'bombe':
          exploserBombe(etat);
          break;
        case 'carte':
          ajouterCarte(etat, o.carte);
          break;
        case 'sablier':
          etat.gel = Math.max(etat.gel, DUREE_GEL_SABLIER);
          etat.evenements.push({ type: 'gel' });
          etat.evenements.push({ type: 'annonce', cle: 'gel' });
          break;
        case 'coffreObjet':
          // Coffre à objet : un objet à usage limité, tout de suite, sans tirage.
          donnerObjet(etat, objetAuHasard(etat));
          etat.evenements.push({ type: 'coffre' });
          break;
        default:
          if (COFFRES[o.type]) etat.coffresEnAttente.push(o.gardien ? 'gardien' : COFFRES[o.type]);
      }
      continue;
    }
    l[w++] = o;
  }
  l.length = w;
}

function majEffets(etat, dt) {
  const l = etat.effets;
  let w = 0;
  for (let i = 0; i < l.length; i++) {
    l[i].vie -= dt;
    if (l[i].vie > 0) l[w++] = l[i];
  }
  l.length = w;
}
