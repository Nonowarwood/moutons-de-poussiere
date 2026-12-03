// Bonus passifs : ils ne tirent pas, ils renforcent tout le reste.
// Jusqu'au niveau 8 (NIVEAU_MAX_BONUS) ; chaque prise ajoute sa rareté (1 ;
// 1,4 ; 1,9 ; 2,6) à la valeur du bonus. Noms et icônes dans l'univers.
// Régénération et armure restent modestes et plafonnées (REGEN_MAX,
// ARMURE_MAX) : elles ne doivent pas rendre le joueur intouchable.
import { NIVEAU_MAX_BONUS as NIVEAU_MAX } from './regles.js';
import { FAMILLES, calculerFamilles } from './familles.js';

const pct = (x) => `${Math.round(x * 100)} %`;
export const PV_VITALITE = 25; // PV max par niveau de Vitalité (× rareté)
export const REGEN_MAX = 1.5; // PV par seconde, hors objets maudits et effets passagers
export const ARMURE_MAX = 0.4; // part des dégâts évitée, hors effets passagers

export const BONUS = {
  puissance: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.12 * v)} de dégâts` },
  cadence: { max: NIVEAU_MAX, effet: (v) => `Armes ${pct(0.07 * v)} plus rapides` },
  zone: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.07 * v)} de taille des attaques` },
  duree: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.07 * v)} de durée et de portée` },
  multiplicite: { max: 4, sansRarete: true, effet: () => '+1 projectile pour chaque arme' },
  emplacement: { max: 1, sansRarete: true, effet: () => '+1 emplacement d’arme (une seule fois)' },
  vitesse: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.04 * v)} de vitesse de déplacement` },
  vitalite: { max: NIVEAU_MAX, effet: (v) => `+${Math.round(PV_VITALITE * v)} PV max (et soigne autant)` },
  regeneration: { max: NIVEAU_MAX, effet: (v) => `+${(0.12 * v).toFixed(2).replace('.', ',')} PV par seconde (${String(REGEN_MAX).replace('.', ',')} au plus)` },
  aimant: { max: NIVEAU_MAX, effet: (v) => `Ramasse ${pct(0.2 * v)} plus loin` },
  armure: { max: NIVEAU_MAX, effet: (v) => `Encaisse mieux les coups (environ −${pct(0.04 * v)}, ${pct(ARMURE_MAX)} au plus)` },
  chance: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.025 * v)} de critiques, raretés plus hautes` },
  croissance: { max: NIVEAU_MAX, effet: (v) => `+${pct(0.06 * v)} d’expérience` },
  malediction: { max: 10, effet: (v) => `+${pct(0.08 * v)} d’ennemis, plus rapides · +${pct(0.1 * v)} d’expérience et d’or` },
};

// Bonus dont l'effet plafonne (zone ×3, vitesse ×2, chance 80 %) : une fois le plafond atteint, une prise de plus ne sert à rien,
// alors il ne sort plus dans les tirages (ameliorations.js), même sous son niveau max.
const PLAFONDS = {
  zone: (j) => 1 + 0.07 * (j.valeurs.zone || 0) >= 3,
  vitesse: (j) => (1 + 0.04 * (j.valeurs.vitesse || 0) + 0.04 * (j.meta.vitesse || 0)) * (1 + (j.perso?.mod?.vitesse || 0)) >= 2,
  chance: (j) => (j.mod?.chance ?? 0) >= 0.8,
};
export const bonusAFond = (j, id) => !!PLAFONDS[id]?.(j);

export function recalculerMod(j) {
  const v = (id) => j.valeurs[id] || 0;
  const m = (id) => j.meta[id] || 0;
  const l = (id) => j.legendaires[id] || 0;
  const maudit = v('malediction');
  const p = j.perso?.mod || {}; // différences du personnage choisi
  // Objets (legendaires.js) : un vrai gain, souvent avec un prix (les maudits)
  const crane = l('craneJumeau') > 0;
  const estomac = l('estomac') > 0;
  const adrenaline = j.adrenaline ? 0.15 + 0.1 * l('adrenaline') : 0;
  j.mod = {
    degats: (1 + 0.12 * v('puissance') + 0.05 * m('puissance')) * (1 + 0.04 * j.extra.degats) * (1 + 0.03 * l('epeeGarde')) * (1 + (j.tropheeDegats || 0)) * (crane ? 2 : 1),
    recharge: 1 / ((1 + 0.07 * v('cadence')) * (1 + adrenaline)),
    zone: Math.min(3, (1 + 0.07 * v('zone')) * (1 + 0.08 * l('amanite'))),
    duree: (1 + 0.07 * v('duree')) * (1 + 0.1 * l('longueVue')),
    projectiles: j.bonus.multiplicite || 0,
    vitesse: (1 + 0.04 * v('vitesse') + 0.04 * m('vitesse')) * (1 + (p.vitesse || 0)) * (estomac ? 0.85 : 1) * (adrenaline ? 1.15 : 1),
    regen: Math.min(REGEN_MAX, 0.12 * v('regeneration') + 0.1 * m('recuperation') + 0.1 * l('bandage')) * (l('bandelettes') ? 3 : 1),
    aimant: 70 * (1 + 0.2 * v('aimant') + 0.15 * m('aimant')) * (1 + 0.25 * l('longueVue')) * (estomac ? 2 : 1),
    armure: Math.min(ARMURE_MAX, 1 - ((1 - (p.armure || 0)) / (1 + 0.04 * v('armure') + 0.04 * m('armure'))) * 0.97 ** l('galet')),
    chance: 0.025 * v('chance') + 0.03 * m('chance') + 0.12 * l('trefle') + 0.015 * l('bouton'),
    xp: (1 + 0.06 * v('croissance') + 0.03 * m('croissance')) * (1 + 0.1 * maudit) * (1 + 0.04 * l('coquillage')) * (estomac ? 1.2 : 1),
    or: (1 + 0.1 * m('avidite')) * (1 + 0.1 * maudit) * (1 + 0.5 * l('tresor')) * (1 + 0.05 * l('lingot')),
    malediction: maudit,
    tiret: (1 - 0.1 * m('tiret')) * (1 + (p.tiret || 0)) * Math.max(0.5, 0.94 ** l('plumeAzur')),
    tiretVitesse: 1 + Math.min(0.4, 0.06 * l('ressort')),
    // Dégâts reçus (Crâne jumeau ×2, Tragédie des Masques +20 %)
    recus: crane ? 2 : 1,
  };
  // Familles d'armes (src/jeu/familles.js) : l'Acier renforce les dégâts,
  // les autres agissent à chaque coup (combat.js)
  const fam = calculerFamilles(j);
  j.familles = fam.paliers;
  j.famillesN = fam.n;
  j.mod.degats *= 1 + FAMILLES.acier.degats[fam.paliers.acier] + (fam.paliers.acier ? 0.05 * l('boucle') : 0);
  // Effets passagers (nourriture, Poker, objets : Tarot, Masques, Obsidienne…)
  for (const b of j.boosts || []) {
    if (b.vitesse) j.mod.vitesse *= 1 + b.vitesse;
    if (b.tiret) j.mod.tiret *= b.tiret;
    if (b.armure) j.mod.armure = 1 - (1 - j.mod.armure) * (1 - b.armure);
    if (b.degats) j.mod.degats *= 1 + b.degats;
    if (b.cadence) j.mod.recharge /= 1 + b.cadence;
    if (b.regen) j.mod.regen += b.regen;
    if (b.chance) j.mod.chance += b.chance;
    if (b.aimant) j.mod.aimant *= 1 + b.aimant;
    if (b.recus) j.mod.recus *= 1 + b.recus;
  }
  j.mod.vitesse = Math.min(2, j.mod.vitesse);
  j.mod.chance = Math.min(0.8, j.mod.chance);
}
