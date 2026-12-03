// Familles d'armes : chaque arme (et son évolution) et quelques bonus
// appartiennent à une famille. Plus on en cumule, plus la famille se renforce
// (paliers à 2, 4 et 6 objets), et son effet vaut pour tous les coups.
// Noms, couleurs et icônes dans l'univers (U.familles).

export const PALIERS = [2, 4, 6];

export const FAMILLES = {
  acier: {
    membres: ['poing', 'fracas', 'fouet', 'fouetSanglant', 'rayon', 'faisceau', 'pavois', 'egide', 'hache', 'moisson', 'puissance', 'armure'],
    degats: [0, 0.1, 0.2, 0.35],
    effet: (p, f) => `+${Math.round(f.degats[p] * 100)} % de dégâts`,
    court: (p, f) => `+${Math.round(f.degats[p] * 100)} % dégâts`,
  },
  foudre: {
    membres: ['eclair', 'orage', 'tir', 'rafale', 'eclats', 'lames', 'cadence', 'vitesse'],
    chance: [0, 0.08, 0.14, 0.22],
    cibles: [0, 1, 2, 3],
    part: 0.4, // dégâts de l'arc : part du coup
    court: (p, f) => `Arc ${Math.round(f.chance[p] * 100)} % · ${f.cibles[p]} cible${f.cibles[p] > 1 ? 's' : ''}`,
    effet: (p, f) => `${Math.round(f.chance[p] * 100)} % de chances qu'un coup lance un arc électrique sur ${f.cibles[p]} ennemi${f.cibles[p] > 1 ? 's' : ''}`,
  },
  eau: {
    membres: ['orbes', 'anneau', 'flaque', 'maree', 'baguette', 'sceptre', 'zone', 'duree'],
    ralenti: [0, 0.2, 0.3, 0.45],
    temps: 1.5,
    effet: (p, f) => `Les coups ralentissent de ${Math.round(f.ralenti[p] * 100)} %`,
    court: (p, f) => `Ralentit ${Math.round(f.ralenti[p] * 100)} %`,
  },
  braise: {
    membres: ['aura', 'halo', 'boomerang', 'tourbillon', 'grenade', 'poudriere', 'vitalite', 'regeneration'],
    brulure: [0, 0.15, 0.25, 0.4],
    temps: 3,
    court: (p, f) => `Brûle ${Math.round(f.brulure[p] * 100)} %/s`,
    effet: (p, f) => `Les coups brûlent : ${Math.round(f.brulure[p] * 100)} % des dégâts par seconde pendant ${f.temps} s`,
  },
};

const DE = {};
for (const [id, f] of Object.entries(FAMILLES)) for (const m of f.membres) DE[m] = id;
export const familleDe = (id) => DE[id] || null;
// Objets « jetons » de famille (legendaires.js)
const JETONS = { rouage: 'acier', amethyste: 'foudre', saphirs: 'eau', braiseRouge: 'braise' };

// Nombre d'objets et palier (0 à 3) de chaque famille pour ce joueur.
export function calculerFamilles(j) {
  const n = { acier: 0, foudre: 0, eau: 0, braise: 0 };
  for (const a of j.armes) if (DE[a.id]) n[DE[a.id]]++;
  for (const id of Object.keys(j.bonus)) if (DE[id] && j.bonus[id] > 0) n[DE[id]]++;
  // Objets qui comptent comme un objet de famille (jusqu'à deux exemplaires)
  for (const [id, f] of Object.entries(JETONS)) n[f] += Math.min(2, j.legendaires?.[id] || 0);
  const paliers = {};
  for (const f of Object.keys(n)) paliers[f] = PALIERS.filter((s) => n[f] >= s).length;
  return { n, paliers };
}
