import { ARMES, ARMES_DE_BASE, creerArme, tirerGains } from './armes.js';
import { BONUS, PV_VITALITE, bonusAFond, recalculerMod } from './bonus.js';
import { LEGENDAIRES, periodePendule } from './legendaires.js';
import { CAUCHEMAR, NIVEAU_MAX, maxArmes, maxBonus, niveauCombo, prixCoffrePayant } from './regles.js';
import { RARETES, tirerRarete } from './raretes.js';

const cleChoix = (c) => `${c.type}:${c.id}`;
const disponible = (etat, id) => !etat.debloques || etat.debloques.has(id);

function candidatsArmes(etat) {
  const j = etat.joueur;
  const liste = [];
  for (const a of j.armes) if (a.niveau < NIVEAU_MAX) liste.push({ type: 'arme', id: a.id, niveau: a.niveau + 1, poids: 3 });
  if (j.armes.length < maxArmes(j)) {
    for (const id of ARMES_DE_BASE) {
      if (!disponible(etat, id) || j.armes.some((a) => a.id === id || ARMES[a.id].de === id)) continue;
      liste.push({ type: 'arme', id, niveau: 1, poids: 2.4 });
    }
  }
  return liste;
}

function candidatsBonus(etat) {
  const j = etat.joueur;
  const liste = [];
  const nb = Object.keys(j.bonus).length;
  for (const id of Object.keys(BONUS)) {
    const niv = j.bonus[id] || 0;
    if (niv > 0 && niv < BONUS[id].max && !bonusAFond(j, id)) liste.push({ type: 'bonus', id, niveau: niv + 1, poids: 2 });
    else if (niv === 0 && nb < maxBonus(j) && disponible(etat, id)) liste.push({ type: 'bonus', id, niveau: 1, poids: 1.2 });
  }
  return liste;
}

// Objets (legendaires.js). opts.rareteObjet : une seule rareté (3 pour les
// coffres légendaires) ; opts.maudits : true = seulement les maudits, sinon
// jamais de maudit.
function candidatsLegendaires(etat, opts = {}) {
  const j = etat.joueur;
  const liste = [];
  for (const id of Object.keys(LEGENDAIRES)) {
    const d = LEGENDAIRES[id];
    const n = j.legendaires[id] || 0;
    if (!disponible(etat, id) || n >= d.max || !!d.maudit !== !!opts.maudits) continue;
    if (opts.rareteObjet !== undefined && d.rarete !== opts.rareteObjet) continue;
    if (d.condition && !d.condition(j)) continue;
    liste.push({ type: 'legendaire', id, niveau: n + 1, poids: n ? 0.7 : 1 });
  }
  return liste;
}

const CANDIDATS = { arme: candidatsArmes, bonus: candidatsBonus, legendaire: candidatsLegendaires };

export function candidats(etat, categorie, opts) {
  return CANDIDATS[categorie](etat, opts).filter((c) => !etat.bannis.has(cleChoix(c)));
}

// Un objet tiré par rareté : `table` = poids de chaque rareté (commune, rare,
// épique, légendaire) ; la Chance pousse vers les hautes, comme pour les cartes.
// Si la rareté tirée n'a plus rien à donner, on prend la plus proche.
export const BUTIN_OBJETS = {
  petit: [85, 15, 0, 0],
  elite: [60, 30, 9, 1],
  marchand: [40, 35, 20, 5],
  payant: [75, 22, 3, 0],
};

// Coffre payant (regles.js, COFFRE_PAYANT) : s'il y a l'or, on paie en le
// touchant, puis il s'ouvre comme les autres coffres, avec sa loterie
// (ouvrirCoffre, sorte 'payant'). Renvoie true s'il a été payé.
export function payerCoffrePayant(etat) {
  const prix = prixCoffrePayant(etat.temps);
  if (etat.or < prix) return false;
  // plus rien à donner : il reste fermé
  if (!BUTIN_OBJETS.payant.some((p, k) => p > 0 && candidats(etat, 'legendaire', { rareteObjet: k }).length)) return false;
  etat.or -= prix;
  etat.stats.coffresPayants = (etat.stats.coffresPayants || 0) + 1;
  etat.coffresEnAttente.push('payant');
  return true;
}
export function tirerObjet(etat, table, exclus = new Set()) {
  const chance = etat.joueur.mod.chance;
  const poids = table.map((p, i) => p * (i === 0 ? 1 : 1 + chance * (4 + i * 4)));
  const total = poids.reduce((a, b) => a + b, 0);
  let x = etat.hasard() * total;
  let r = 0;
  for (; r < poids.length - 1; r++) {
    x -= poids[r];
    if (x <= 0) break;
  }
  const ordre = [r, r - 1, r + 1, r - 2, r + 2, r - 3, r + 3].filter((k) => k >= 0 && k < 4 && table[k] > 0);
  for (const k of ordre) {
    const pool = candidats(etat, 'legendaire', { rareteObjet: k }).filter((c) => !exclus.has(c.id));
    if (pool.length) return preparer(etat, tirerPondere(etat, pool));
  }
  return null;
}

// Un tirage ne contient que des armes ou que des bonus, jamais les deux.
export function tirerCategorie(etat) {
  const a = candidats(etat, 'arme').length;
  const b = candidats(etat, 'bonus').length;
  if (!a && !b) return 'extra';
  if (!a) return 'bonus';
  if (!b) return 'arme';
  // Un peu plus souvent des armes : ce sont elles qui portent la partie.
  return etat.hasard() < 0.58 ? 'arme' : 'bonus';
}

// Quand il n'y a plus rien à prendre (leçon de Vampire Survivors) : du soin
// ou de l'or, plus aucune puissance. Le build est complet, les ennemis
// continuent de grandir : c'est là que la partie se joue.
const EXTRAS = [{ type: 'soin', id: 'soin' }, { type: 'extra', id: 'or' }];

// Fixe la rareté de la carte et, pour une arme, ce que son niveau apporte.
function preparer(etat, c, chance = 0, rareteMin = 0) {
  const j = etat.joueur;
  if (c.type === 'legendaire') c.rarete = LEGENDAIRES[c.id].rarete;
  else if (c.type === 'extra' || (c.type === 'bonus' && BONUS[c.id].sansRarete)) c.rarete = 0;
  // Masque brisé (maudit) : cartes face cachée, mais toujours au moins Rares
  else c.rarete = tirerRarete(etat, j.mod.chance + chance, Math.max(rareteMin, j.legendaires.masqueBrise ? 1 : 0));
  if (c.type === 'arme') {
    const a = j.armes.find((x) => x.id === c.id);
    c.gains = c.niveau === 1 && c.rarete === 0 ? [] : tirerGains(etat, c.id, c.rarete, a?.gains, c.niveau);
  }
  return c;
}

function tirerPondere(etat, pool) {
  const total = pool.reduce((s, c) => s + c.poids, 0);
  let r = etat.hasard() * total;
  let k = 0;
  for (; k < pool.length - 1; k++) {
    r -= pool[k].poids;
    if (r <= 0) break;
  }
  return pool.splice(k, 1)[0];
}

// opts.categorie : 'arme' | 'bonus' | 'legendaire' (sinon tirée au sort) ;
// opts.rareteMin, opts.chance : pour les sanctuaires ; opts.exclus : clés à
// éviter ; opts.n : nombre de cartes (3, ou 4 avec la couronne).
export function proposerChoix(etat, opts = {}) {
  const j = etat.joueur;
  const n = opts.n ?? 3 + (j.legendaires.couronne ? 1 : 0);
  const categorie = opts.categorie || tirerCategorie(etat);
  const exclus = opts.exclus || new Set();
  const choix = [];
  if (categorie !== 'extra') {
    const pool = candidats(etat, categorie, opts).filter((c) => !exclus.has(cleChoix(c)));
    while (choix.length < n && pool.length) choix.push(preparer(etat, tirerPondere(etat, pool), opts.chance, opts.rareteMin));
  }
  if (!choix.length) for (const x of EXTRAS) if (choix.length < n && !exclus.has(cleChoix(x))) choix.push({ ...x, rarete: 0 });
  choix.categorie = choix[0]?.type === 'extra' ? 'extra' : categorie;
  return choix;
}

export function appliquerChoix(etat, c) {
  const j = etat.joueur;
  const mult = RARETES[c.rarete || 0].mult;
  const noter = (type) => etat.stats.chronologie.push({ t: Math.round(etat.temps), type, id: c.id });
  if (c.type === 'arme') {
    let a = j.armes.find((x) => x.id === c.id);
    if (a) a.niveau = c.niveau;
    else {
      j.armes.push((a = creerArme(c.id)));
      noter('arme');
    }
    for (const g of c.gains || []) a.gains[g.stat] += g.valeur;
  } else if (c.type === 'bonus') {
    if (!j.bonus[c.id]) noter('bonus');
    j.bonus[c.id] = c.niveau;
    j.valeurs[c.id] = (j.valeurs[c.id] || 0) + (BONUS[c.id].sansRarete ? 1 : mult);
    if (c.id === 'vitalite') {
      j.pvMax += Math.round(PV_VITALITE * mult);
      j.pv += Math.round(PV_VITALITE * mult);
    }
    recalculerMod(j);
  } else if (c.type === 'legendaire') {
    const n = (j.legendaires[c.id] || 0) + 1;
    const d = LEGENDAIRES[c.id];
    j.legendaires[c.id] = n;
    if (d.rarete >= 3 && !d.maudit) etat.stats.legendaires++; // (quête « 2 objets légendaires »)
    if (c.id === 'pendule') j.pendule = periodePendule(n);
    d.prendre?.(j, n);
    if (c.or) gagnerOr(etat, c.or); // Boîte de Pandore : l'objet maudit vient avec de l'or
    noter('legendaire');
    recalculerMod(j);
  } else if (c.type === 'extra') {
    if (c.id === 'degats') j.extra.degats++;
    else if (c.id === 'pv') {
      j.extra.pv++;
      j.pvMax += 10;
      j.pv += 10;
    } else gagnerOr(etat, 25);
    recalculerMod(j);
  } else if (c.type === 'soin') {
    j.pv = Math.min(j.pvMax, j.pv + 40);
  }
}

export function gagnerOr(etat, valeur) {
  const v = valeur * etat.joueur.mod.or * (etat.cauchemar ? CAUCHEMAR.or : 1);
  etat.or += v;
  etat.stats.or += v;
}

// Relancer / Bannir / Passer (leçon des deux jeux) : un peu de contrôle sur le hasard.
// Relancer garde la même catégorie (armes ou bonus).
export function relancer(etat, choix, opts = {}) {
  const j = etat.joueur;
  if (j.relances <= 0) return null;
  j.relances--;
  return proposerChoix(etat, { ...opts, categorie: choix.categorie === 'extra' ? undefined : choix.categorie });
}

export function bannir(etat, choix, i, opts = {}) {
  const j = etat.joueur;
  const c = choix[i];
  if (j.bannissements <= 0 || !c || c.type === 'extra' || c.type === 'soin') return null;
  j.bannissements--;
  etat.bannis.add(cleChoix(c));
  const exclus = new Set(choix.map(cleChoix));
  const [remplacant] = proposerChoix(etat, { ...opts, categorie: choix.categorie, n: 1, exclus });
  const nouveaux = [...choix];
  if (remplacant && remplacant.type !== 'extra') nouveaux[i] = remplacant;
  else nouveaux.splice(i, 1);
  nouveaux.categorie = choix.categorie;
  return nouveaux;
}

export function passer(etat) {
  const j = etat.joueur;
  if (j.passes <= 0) return false;
  j.passes--;
  gagnerOr(etat, 8);
  return true;
}

// Une arme de base à son niveau max (niveauCombo) dont on possède le bonus de combo.
export function comboPret(etat) {
  const j = etat.joueur;
  return j.armes.find((a) => {
    const d = ARMES[a.id];
    return !d.evolution && d.combo && a.niveau >= niveauCombo(j) && (j.bonus[d.combo.bonus] || 0) > 0;
  });
}

function evoluer(etat) {
  const pret = comboPret(etat);
  if (!pret) return null;
  const de = pret.id;
  const { bonus, devient } = ARMES[de].combo;
  pret.id = devient; // garde son niveau et ses améliorations
  pret.t = 0;
  pret.positions = [];
  etat.stats.combos++;
  etat.stats.combosIds.push(devient);
  etat.stats.chronologie.push({ t: Math.round(etat.temps), type: 'combo', id: devient });
  etat.evenements.push({ type: 'combo' });
  return { type: 'combo', de, en: devient, bonus };
}

// Coffres « petit » (pots), « normal » (élites) et « gardien ». Un coffre ne
// contient que des armes ou que des bonus, toujours déjà possédés ; celui
// d'un gardien fait d'abord évoluer une arme si un combo est prêt (comme les
// coffres de boss de Vampire Survivors) : l'évolution devient un rendez-vous.
export function ouvrirCoffre(etat, sorte = 'normal') {
  const j = etat.joueur;
  // Coffre payant (déjà payé) : un objet, sans pièces
  if (sorte === 'payant') {
    const o = tirerObjet(etat, BUTIN_OBJETS.payant);
    if (o) appliquerChoix(etat, o);
    etat.evenements.push({ type: 'coffre' });
    return { type: 'ameliorations', categorie: 'objet', obtenus: o ? [o] : [], or: 0 };
  }
  const elite = sorte === 'normal' || sorte === 'gardien';
  const orBase = sorte === 'petit' ? 3 : sorte === 'gardien' ? 10 : 6;
  gagnerOr(etat, orBase);
  const or = Math.round(orBase * j.mod.or);
  if (sorte === 'gardien') {
    const combo = evoluer(etat);
    if (combo) return { ...combo, or };
  }
  // Le coffre s'applique d'office : il n'améliore que ce qu'on a déjà, jamais
  // une arme ou un bonus nouveau (on ne choisit pas, ça imposerait l'objet).
  const possedes = (cat) => candidats(etat, cat).filter((c) => c.niveau > 1);
  const a = possedes('arme').length;
  const b = possedes('bonus').length;
  const categorie = !a && !b ? 'extra' : !a ? 'bonus' : !b ? 'arme' : etat.hasard() < 0.58 ? 'arme' : 'bonus';
  let n = etat.hasard() < (sorte === 'petit' ? 0.08 : 0.15) + j.mod.chance / 2 ? 3 : 1;
  // Clé d'argent : une amélioration de plus, parfois, dans les coffres d'élite
  if (elite && etat.hasard() < 0.25 * (j.legendaires.cleArgent || 0)) n++;
  const obtenus = [];
  for (let k = 0; k < n; k++) {
    const pool = categorie === 'extra' ? [] : possedes(categorie);
    const c = pool.length ? preparer(etat, tirerPondere(etat, pool), 0.3) : { ...EXTRAS[etat.hasard.entier(EXTRAS.length)], rarete: 0 };
    appliquerChoix(etat, c);
    obtenus.push(c);
  }
  // Un objet en plus, dans chaque coffre (sauf un coffre d'élite avec la Boîte de
  // Pandore, qui propose son choix juste après).
  const pandore = elite && j.legendaires.pandore > 0;
  if (!pandore) {
    const o = tirerObjet(etat, BUTIN_OBJETS[elite ? 'elite' : 'petit']);
    if (o) {
      appliquerChoix(etat, o);
      obtenus.push(o);
    }
  }
  etat.evenements.push({ type: 'coffre' });
  return { type: 'ameliorations', categorie, obtenus, or, pandore };
}

// Boîte de Pandore : un objet légendaire, ou un objet maudit avec 50 pièces.
export function proposerPandore(etat) {
  const choix = [];
  const leg = candidats(etat, 'legendaire', { rareteObjet: 3 });
  if (leg.length) choix.push(preparer(etat, tirerPondere(etat, leg)));
  const maudits = candidats(etat, 'legendaire', { maudits: true });
  if (maudits.length) choix.push({ ...preparer(etat, tirerPondere(etat, maudits)), or: 50 });
  choix.categorie = 'legendaire';
  return choix;
}

// Coffre légendaire (rare : environ 2 % des coffres) : un combo si l'un est prêt,
// puis le choix d'un objet légendaire parmi trois.
export function ouvrirCoffreLegendaire(etat) {
  gagnerOr(etat, 15);
  const combo = evoluer(etat);
  const choix = proposerChoix(etat, { categorie: 'legendaire', n: 3, rareteObjet: 3 });
  etat.evenements.push({ type: 'coffre' });
  return { combo, choix, or: Math.round(15 * etat.joueur.mod.or) };
}
