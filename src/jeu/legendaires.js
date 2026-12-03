// Objets légendaires : des effets spéciaux qui changent la partie.
// On les trouve dans les coffres légendaires (gardiens, autels de défi).
// Ils se cumulent : chaque exemplaire renforce l'effet (jusqu'à `max`).
// `prix` : prix de base chez le marchand, en pièces (src/jeu/marchand.js) ;
// certains sont bien moins chers que d'autres.
// Noms, icônes et couleurs dans l'univers.
const pct = (x) => `${Math.round(x * 100)} %`;

export const LEGENDAIRES = {
  renaissance: { max: 3, prix: 110, effet: (n) => `Revient une fois de la mort avec la moitié de ses PV, et le temps se fige 3 s (${n} charge${n > 1 ? 's' : ''})` },
  coupFatal: { max: 5, prix: 70, effet: (n) => `Chaque coup a ${pct(0.03 * n)} de chance d’infliger 900 % de dégâts` },
  detonateur: { max: 5, prix: 70, effet: (n) => `Chaque coup a ${pct(0.04 * n)} de chance de faire exploser la cible` },
  fievre: { max: 3, prix: 55, effet: (n) => `Après un dash, +${pct(0.6 * n)} de dégâts pendant 3 s` },
  tresor: { max: 3, prix: 50, effet: (n) => `+${pct(0.5 * n)} d’or, et les pots lâchent deux objets` },
  bouclier: { max: 3, prix: 80, effet: (n) => `Bloque un coup toutes les ${Math.round(12 / (1 + 0.35 * (n - 1)))} s` },
  givre: { max: 5, prix: 45, effet: (n) => `Chaque coup a ${pct(0.06 * n)} de chance de geler l’ennemi 2 s` },
  couronne: { max: 1, prix: 130, effet: () => 'Une 4ᵉ carte à chaque tirage' },
  chaine: { max: 5, prix: 65, effet: (n) => `Chaque coup a ${pct(0.05 * n)} de chance de lancer un arc sur 3 ennemis proches` },
  vampire: { max: 5, prix: 45, effet: (n) => `Chaque ennemi battu a ${pct(0.04 * n)} de chance de soigner 3 PV` },
  trefle: { max: 3, prix: 70, effet: (n) => `+${pct(0.12 * n)} de chance (critiques et raretés)` },
  pendule: { max: 3, prix: 90, effet: (n) => `Toutes les ${60 - 15 * (n - 1)} s, tout se fige pendant 3 s` },
};

// Disponibles dès la première partie ; les autres se débloquent par les quêtes.
export const LEGENDAIRES_DEPART = ['renaissance', 'coupFatal', 'detonateur', 'fievre'];

export const periodeBouclier = (n) => 12 / (1 + 0.35 * (n - 1));
export const periodePendule = (n) => 60 - 15 * (n - 1);
