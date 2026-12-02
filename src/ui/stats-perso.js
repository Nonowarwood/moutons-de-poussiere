// Panneau « Personnage » : ce que vaut le personnage en ce moment (bonus,
// boutique, objets), une ligne par statistique avec son icône. Affiché dans la
// pause et à côté des cartes de tirage ; dans le tirage, la carte choisie
// montre ce qu'elle changerait (ancienne valeur → nouvelle, en couleur).
import { appliquerChoix } from '../jeu/ameliorations.js';
import { UNIVERS as U } from '../univers/actif.js';
import { ico, nombre, pct } from './outils.js';

const signe = (x) => `${x >= 0 ? '+' : '−'}${pct(Math.abs(x))}`;

// [clé, icône (objet de l'univers), libellé, valeur affichée, valeur brute (pour comparer)]
const STATS = [
  ['pv', () => U.bonus.vitalite, 'PV max', (j) => nombre(j.pvMax), (j) => j.pvMax],
  ['degats', () => U.bonus.puissance, 'Dégâts', (j) => signe(j.mod.degats - 1), (j) => j.mod.degats],
  ['cadence', () => U.bonus.cadence, 'Cadence', (j) => signe(1 / j.mod.recharge - 1), (j) => 1 / j.mod.recharge],
  ['zone', () => U.bonus.zone, 'Zone', (j) => signe(j.mod.zone - 1), (j) => j.mod.zone],
  ['duree', () => U.bonus.duree, 'Durée et portée', (j) => signe(j.mod.duree - 1), (j) => j.mod.duree],
  ['projectiles', () => U.bonus.multiplicite, 'Projectiles', (j) => `+${j.mod.projectiles}`, (j) => j.mod.projectiles],
  ['vitesse', () => U.bonus.vitesse, 'Vitesse', (j) => signe(j.mod.vitesse - 1), (j) => j.mod.vitesse],
  ['armure', () => U.bonus.armure, 'Armure', (j) => (j.mod.armure > 0 ? `−${pct(j.mod.armure)}` : '—'), (j) => j.mod.armure],
  ['regen', () => U.bonus.regeneration, 'Régénération', (j) => (j.mod.regen > 0 ? `${j.mod.regen.toFixed(2).replace('.', ',')} PV/s` : '—'), (j) => j.mod.regen],
  ['aimant', () => U.bonus.aimant, 'Ramassage', (j) => signe(j.mod.aimant / 70 - 1), (j) => j.mod.aimant],
  ['chance', () => U.bonus.chance, 'Chance', (j) => pct(j.mod.chance), (j) => j.mod.chance],
  ['xp', () => U.bonus.croissance, 'Expérience', (j) => signe(j.mod.xp - 1), (j) => j.mod.xp],
  ['or', () => U.boutique.avidite, 'Or', (j) => signe(j.mod.or - 1), (j) => j.mod.or],
];

// Le joueur tel qu'il serait après le choix `c`, sans toucher au vrai : on
// applique le choix (la même règle que le jeu) à une copie.
export function apresChoix(j, c) {
  if (!c || c.type === 'soin') return null;
  const copie = {
    ...j,
    valeurs: { ...j.valeurs },
    bonus: { ...j.bonus },
    legendaires: { ...j.legendaires },
    extra: { ...j.extra },
    armes: j.armes.map((a) => ({ ...a, gains: { ...a.gains } })),
    mod: { ...j.mod },
  };
  const faux = { joueur: copie, temps: 0, or: 0, stats: { chronologie: [], legendaires: 0, or: 0 } };
  appliquerChoix(faux, c);
  return copie;
}

// `apres` (facultatif) : le joueur après le choix, pour l'aperçu.
export function statsPerso(j, apres = null) {
  const lignes = STATS.map(([cle, u, nom, texte, brut]) => {
    const avant = brut(j);
    const ensuite = apres ? brut(apres) : avant;
    const change = Math.abs(ensuite - avant) > 1e-9;
    const sens = change ? (ensuite > avant ? 'monte' : 'baisse') : '';
    const valeur = change ? `<span class="stat-avant">${texte(j)}</span><span class="stat-fleche">›</span>${texte(apres)}` : texte(j);
    return `<div class="stat-${cle}${sens ? ` ${sens}` : ''}"><dt><span class="stat-ico">${ico(u())}</span>${nom}</dt><dd>${valeur}</dd></div>`;
  });
  return `<dl class="da-stats">${lignes.join('')}</dl>`;
}
