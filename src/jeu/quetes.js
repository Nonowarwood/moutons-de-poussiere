// Quêtes (leçon de Vampire Survivors et Megabonk) : des objectifs longs, la
// plupart cumulés sur toutes les parties. Chacune débloque une arme, un bonus,
// un objet légendaire, ou rapporte de l'or. Visé : la moitié en 3 à 4 heures
// de jeu, tout en une dizaine d'heures.
import { LEGENDAIRES_DEPART } from './legendaires.js';
import { NIVEAU_MAX } from './regles.js';

// Ce qui est disponible dès la première partie.
export const DEPART = [
  'poing', 'tir', 'orbes', 'aura', 'boomerang', // 'pavois' (Bouclier) : mis de côté, rendu à revoir
  'puissance', 'cadence', 'zone', 'vitalite', 'vitesse', 'aimant', 'armure', 'regeneration', 'emplacement',
  ...LEGENDAIRES_DEPART,
];

// Une mesure reçoit r (la partie en cours, ou null hors partie) et t (les
// cumuls des parties terminées).
const somme = (kt, kr = kt) => (r, t) => (t[kt] || 0) + (r?.[kr] || 0);
const record = (kt, kr) => (r, t) => Math.max(t[kt] || 0, r?.[kr] || 0);
const combos = (r, t) => new Set([...(t.combos || []), ...(r?.combos || [])]).size;
const parties = (r, t) => (t.parties || 0) + (r ? 1 : 0);
const temps = record('meilleurTemps', 'temps');

export const QUETES = [
  { id: 'tenir5', texte: () => 'Tenir 5 minutes', cible: 300, mesure: temps, format: 'temps', recompense: { type: 'arme', id: 'eclair' } },
  { id: 'gardien', texte: (U) => `Battre un ${U.ennemis.gardien.nom.toLowerCase()}`, cible: 1, mesure: somme('gardiens'), recompense: { type: 'arme', id: 'rayon' } },
  { id: 'sanct15', texte: () => 'Charger 15 sanctuaires (au total)', cible: 15, mesure: somme('sanctuaires'), recompense: { type: 'bonus', id: 'duree' } },
  { id: 'battus15k', texte: () => 'Battre 15 000 ennemis (au total)', cible: 15000, mesure: somme('battus'), recompense: { type: 'arme', id: 'flaque' } },
  { id: 'tenir10', texte: () => 'Tenir 10 minutes', cible: 600, mesure: temps, format: 'temps', recompense: { type: 'bonus', id: 'chance' } },
  { id: 'or1500', texte: () => 'Ramasser 1 500 pièces (au total)', cible: 1500, mesure: somme('or'), recompense: { type: 'legendaire', id: 'tresor' } },
  { id: 'combo1', texte: () => 'Réussir un combo', cible: 1, mesure: combos, recompense: { type: 'bonus', id: 'multiplicite' } },
  { id: 'niveau40', texte: () => 'Atteindre le niveau 40', cible: 40, mesure: record('meilleurNiveau', 'niveau'), recompense: { type: 'bonus', id: 'croissance' } },
  // Chapitre 3 (ajouté le 2 déc. 2026) : les armes du pack « 32x32 », assez tôt dans la progression.
  { id: 'armeHache', texte: () => 'Réussir 2 combos différents (au total)', cible: 2, mesure: combos, recompense: { type: 'arme', id: 'hache' } },
  { id: 'armeBaguette', texte: () => 'Charger 60 sanctuaires (au total)', cible: 60, mesure: somme('sanctuaires'), recompense: { type: 'arme', id: 'baguette' } },
  { id: 'armeEclats', texte: () => 'Atteindre le niveau 60', cible: 60, mesure: record('meilleurNiveau', 'niveau'), recompense: { type: 'arme', id: 'eclats' } },
  { id: 'armeGrenade', texte: () => 'Battre 40 000 ennemis (au total)', cible: 40000, mesure: somme('battus'), recompense: { type: 'arme', id: 'grenade' } },
  { id: 'tenir15', texte: () => 'Tenir 15 minutes', cible: 900, mesure: temps, format: 'temps', recompense: { type: 'legendaire', id: 'bouclier' } },
  { id: 'gardiens8', texte: (U) => `Battre 8 ${U.ennemis.gardien.nom.toLowerCase()}s (au total)`, cible: 8, mesure: somme('gardiens'), recompense: { type: 'legendaire', id: 'givre' } },
  { id: 'legendaires3', texte: () => 'Avoir 2 objets légendaires dans une partie', cible: 2, mesure: record('meilleursLegendaires', 'legendaires'), recompense: { type: 'legendaire', id: 'couronne' } },
  { id: 'battus75k', texte: () => 'Battre 150 000 ennemis (au total)', cible: 150000, mesure: somme('battus'), recompense: { type: 'legendaire', id: 'chaine' } },
  { id: 'parties10', texte: () => 'Jouer 10 parties', cible: 10, mesure: parties, recompense: { type: 'bonus', id: 'malediction' } },
  { id: 'tenir20', texte: () => 'Tenir 20 minutes', cible: 1200, mesure: temps, format: 'temps', recompense: { type: 'legendaire', id: 'vampire' } },
  { id: 'arme25', texte: () => `Monter une arme au niveau max (${NIVEAU_MAX})`, cible: NIVEAU_MAX, mesure: record('meilleureArme', 'armeMax'), recompense: { type: 'legendaire', id: 'trefle' } },
  { id: 'boss1', texte: (U) => `Battre ${U.ennemis.boss.nom}`, cible: 1, mesure: somme('boss'), recompense: { type: 'legendaire', id: 'pendule' } },
  { id: 'combos3', texte: () => 'Réussir 4 combos différents (au total)', cible: 4, mesure: combos, recompense: { type: 'or', valeur: 1500 } },
  { id: 'sanct120', texte: () => 'Charger 250 sanctuaires (au total)', cible: 250, mesure: somme('sanctuaires'), recompense: { type: 'or', valeur: 2000 } },
  { id: 'niveau80', texte: () => 'Atteindre le niveau 150', cible: 150, mesure: record('meilleurNiveau', 'niveau'), recompense: { type: 'or', valeur: 2000 } },
  { id: 'battus300k', texte: () => 'Battre 600 000 ennemis (au total)', cible: 600000, mesure: somme('battus'), recompense: { type: 'or', valeur: 3000 } },
  { id: 'tenir35', texte: () => 'Tenir 40 minutes (mode sans fin)', cible: 2400, mesure: temps, format: 'temps', recompense: { type: 'or', valeur: 3000 } },
  { id: 'or20k', texte: () => 'Ramasser 40 000 pièces (au total)', cible: 40000, mesure: somme('or'), recompense: { type: 'or', valeur: 2500 } },
  { id: 'combos7', texte: () => 'Réussir 8 combos différents (au total)', cible: 8, mesure: combos, recompense: { type: 'or', valeur: 5000 } },
  { id: 'boss5', texte: (U) => `Battre ${U.ennemis.boss.nom} 10 fois`, cible: 10, mesure: somme('boss'), recompense: { type: 'or', valeur: 4000 } },
  { id: 'maudit', texte: (U) => `Battre ${U.ennemis.boss.nom} avec la Malédiction au niveau 5`, cible: 1, mesure: record('bossMaudit', 'bossMaudit'), recompense: { type: 'or', valeur: 5000 } },
  { id: 'tenir45', texte: () => 'Tenir 50 minutes (mode sans fin)', cible: 3000, mesure: temps, format: 'temps', recompense: { type: 'or', valeur: 5000 } },
  { id: 'battus1M', texte: () => 'Battre 2 000 000 d’ennemis (au total)', cible: 2000000, mesure: somme('battus'), recompense: { type: 'or', valeur: 8000 } },
  { id: 'parties40', texte: () => 'Jouer 30 parties', cible: 30, mesure: parties, recompense: { type: 'or', valeur: 5000 } },
];

// Chapitres : les quêtes sont rangées par 4, de la plus facile à la plus dure.
// Un chapitre s'ouvre quand 3 quêtes du précédent sont réussies — et seulement
// à la partie suivante : une partie, même exceptionnelle, ne fait avancer que
// d'un chapitre.
export const PAR_CHAPITRE = 4;
export const POUR_OUVRIR = 3;
export const chapitreDe = (q) => Math.floor(QUETES.indexOf(q) / PAR_CHAPITRE) + 1;
export const NB_CHAPITRES = Math.ceil(QUETES.length / PAR_CHAPITRE);

export function chapitreOuvert(quetesFaites) {
  let ouvert = 1;
  while (ouvert < NB_CHAPITRES) {
    const reussies = QUETES.filter((q) => chapitreDe(q) === ouvert && quetesFaites.includes(q.id)).length;
    if (reussies < POUR_OUVRIR) break;
    ouvert++;
  }
  return ouvert;
}

// Les quêtes qu'on peut réussir pendant la prochaine partie.
export function quetesActives(quetesFaites) {
  const ouvert = chapitreOuvert(quetesFaites);
  return QUETES.filter((q) => !quetesFaites.includes(q.id) && chapitreDe(q) <= ouvert);
}

export function debloquesDepuis(quetesFaites) {
  const s = new Set(DEPART);
  for (const q of QUETES) if (quetesFaites.includes(q.id) && q.recompense.id) s.add(q.recompense.id);
  return [...s];
}

// Ce que la partie en cours apporte aux quêtes.
export function mesurePartie(etat) {
  const j = etat.joueur;
  return {
    temps: etat.temps,
    niveau: j.niveau,
    battus: etat.stats.battus,
    or: etat.stats.or,
    gardiens: etat.stats.gardiens,
    boss: etat.stats.boss,
    sanctuaires: etat.stats.sanctuaires,
    combos: etat.stats.combosIds,
    legendaires: etat.stats.legendaires,
    armeMax: Math.max(0, ...j.armes.map((a) => a.niveau)),
    bossMaudit: etat.stats.boss > 0 && (j.bonus.malediction || 0) >= 5 ? 1 : 0,
  };
}

// Ajoute une partie aux cumuls. `deja` : ce qui avait déjà été compté de cette
// même partie (quand on continue en mode sans fin après le boss).
export function cumuler(t, r, deja = null) {
  const d = (k) => (r[k] || 0) - (deja?.[k] || 0);
  return {
    battus: (t.battus || 0) + d('battus'),
    or: (t.or || 0) + d('or'),
    gardiens: (t.gardiens || 0) + d('gardiens'),
    boss: (t.boss || 0) + d('boss'),
    sanctuaires: (t.sanctuaires || 0) + d('sanctuaires'),
    tempsTotal: (t.tempsTotal || 0) + d('temps'),
    parties: (t.parties || 0) + (deja ? 0 : 1),
    combos: [...new Set([...(t.combos || []), ...(r.combos || [])])],
    meilleurTemps: Math.max(t.meilleurTemps || 0, r.temps),
    meilleurNiveau: Math.max(t.meilleurNiveau || 0, r.niveau),
    meilleursLegendaires: Math.max(t.meilleursLegendaires || 0, r.legendaires),
    meilleureArme: Math.max(t.meilleureArme || 0, r.armeMax),
    bossMaudit: Math.max(t.bossMaudit || 0, r.bossMaudit),
  };
}

export function verifierQuetes(etat) {
  const r = mesurePartie(etat);
  const restantes = [];
  for (const q of etat.quetesRestantes) {
    if (q.mesure(r, etat.totaux) >= q.cible) {
      etat.quetesReussies.push(q.id);
      etat.evenements.push({ type: 'quete', id: q.id });
    } else restantes.push(q);
  }
  etat.quetesRestantes = restantes;
}
