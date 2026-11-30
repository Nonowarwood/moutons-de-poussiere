// Bonus passifs : ils ne tirent pas, ils renforcent tout le reste.
// Jusqu'au niveau 40 ; chaque prise ajoute sa rareté (1 ; 1,4 ; 1,9 ; 2,6)
// à la valeur du bonus. Noms et icônes dans l'univers.
import { NIVEAU_MAX } from './regles.js';
import { FAMILLES, calculerFamilles } from './familles.js';
import { CHANCE_CARTE_MAX, chanceCarte } from './poker.js';

const pct = (x) => `${Math.round(x * 100)} %`;

export const BONUS = {
  puissance: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.08 * v)} de dégâts` },
  cadence: { max: NIVEAU_MAX, effet: (v) => `Armes ${pct(0.05 * v)} plus rapides` },
  zone: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.04 * v)} de taille des attaques` },
  duree: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.05 * v)} de durée et de portée` },
  multiplicite: { max: 4, sansRarete: true, effet: () => '+1 projectile pour chaque arme' },
  emplacement: { max: 1, sansRarete: true, effet: () => '+1 emplacement d’arme (une seule fois)' },
  vitesse: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.03 * v)} de vitesse de déplacement` },
  vitalite: { max: NIVEAU_MAX, effet: (v) => `+${Math.round(20 * v)} PV max (et soigne autant)` },
  regeneration: { max: NIVEAU_MAX, effet: (v) => `+${(0.15 * v).toFixed(2).replace('.', ',')} PV par seconde` },
  aimant: { max: NIVEAU_MAX, effet: (v) => `Ramasse ${pct(0.12 * v)} plus loin` },
  armure: { max: NIVEAU_MAX, effet: (v) => `Encaisse mieux les coups (environ −${pct(0.03 * v)})` },
  chance: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.015 * v)} de critiques, raretés plus hautes` },
  croissance: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.04 * v)} d’expérience` },
  // (effet(v, niveau) : au 1er niveau, ce que fait le bonus ; ensuite, ce que la prise ajoute)
  joker: { max: 8, effet: (v, n = 1) => (n <= 1 ? `Les ennemis lâchent des cartes (${pct(0.015 + 0.004 * v)}) : 5 cartes ramassées = une main de poker jouée` : `+${pct(0.004 * v)} de chances qu’un ennemi lâche une carte (4,5 % au plus)`) },
  malediction: { max: 10, effet: (v) => `+${pct(0.08 * v)} d’ennemis, plus rapides · +${pct(0.1 * v)} d’expérience et d’or` },
};

// Bonus dont l'effet plafonne (zone ×3, vitesse ×2, chance 80 %, cartes du
// Joker 4,5 %) : une fois le plafond atteint, une prise de plus ne sert à rien,
// alors il ne sort plus dans les tirages (ameliorations.js), même sous son niveau max.
const PLAFONDS = {
  zone: (j) => 1 + 0.04 * (j.valeurs.zone || 0) >= 3,
  vitesse: (j) => (1 + 0.03 * (j.valeurs.vitesse || 0) + 0.04 * (j.meta.vitesse || 0)) * (1 + (j.perso?.mod?.vitesse || 0)) >= 2,
  chance: (j) => 0.015 * (j.valeurs.chance || 0) + 0.03 * (j.meta.chance || 0) + 0.12 * (j.legendaires.trefle || 0) >= 0.8,
  joker: (j) => chanceCarte(j.valeurs.joker || 0) >= CHANCE_CARTE_MAX,
};
export const bonusAFond = (j, id) => !!PLAFONDS[id]?.(j);

export function recalculerMod(j) {
  const v = (id) => j.valeurs[id] || 0;
  const m = (id) => j.meta[id] || 0;
  const l = (id) => j.legendaires[id] || 0;
  const maudit = v('malediction');
  const p = j.perso?.mod || {}; // différences du personnage choisi
  j.mod = {
    degats: (1 + 0.08 * v('puissance') + 0.05 * m('puissance')) * (1 + 0.04 * j.extra.degats),
    recharge: 1 / (1 + 0.05 * v('cadence')),
    zone: Math.min(3, 1 + 0.04 * v('zone')),
    duree: 1 + 0.05 * v('duree'),
    projectiles: j.bonus.multiplicite || 0,
    vitesse: Math.min(2, (1 + 0.03 * v('vitesse') + 0.04 * m('vitesse')) * (1 + (p.vitesse || 0))),
    regen: 0.15 * v('regeneration') + 0.1 * m('recuperation'),
    aimant: 70 * (1 + 0.12 * v('aimant') + 0.15 * m('aimant')),
    armure: 1 - (1 - (p.armure || 0)) / (1 + 0.03 * v('armure') + 0.04 * m('armure')),
    chance: Math.min(0.8, 0.015 * v('chance') + 0.03 * m('chance') + 0.12 * l('trefle')),
    xp: (1 + 0.04 * v('croissance') + 0.03 * m('croissance')) * (1 + 0.1 * maudit),
    or: (1 + 0.1 * m('avidite')) * (1 + 0.1 * maudit) * (1 + 0.5 * l('tresor')),
    malediction: maudit,
    tiret: (1 - 0.1 * m('tiret')) * (1 + (p.tiret || 0)),
  };
  // Familles d'armes (src/jeu/familles.js) : l'Acier renforce les dégâts,
  // les autres agissent à chaque coup (combat.js)
  const fam = calculerFamilles(j);
  j.familles = fam.paliers;
  j.famillesN = fam.n;
  j.mod.degats *= 1 + FAMILLES.acier.degats[fam.paliers.acier];
  // Effets passagers (la nourriture : src/jeu/consommables.js)
  for (const b of j.boosts || []) {
    if (b.vitesse) j.mod.vitesse *= 1 + b.vitesse;
    if (b.tiret) j.mod.tiret *= b.tiret;
    if (b.armure) j.mod.armure = 1 - (1 - j.mod.armure) * (1 - b.armure);
    if (b.degats) j.mod.degats *= 1 + b.degats;
  }
}
