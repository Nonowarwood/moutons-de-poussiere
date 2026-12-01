// Boutique permanente (leçon de Vampire Survivors et Megabonk) : l'or gagné
// pendant les parties achète de petites améliorations qui restent.
export const BOUTIQUE = {
  puissance: { max: 10, prix: 150, effet: '+5 % de dégâts' },
  vitalite: { max: 10, prix: 120, effet: '+10 PV max' },
  armure: { max: 5, prix: 250, effet: 'Encaisse un peu mieux les coups' },
  recuperation: { max: 10, prix: 150, effet: '+0,1 PV par seconde' },
  vitesse: { max: 5, prix: 250, effet: '+4 % de vitesse' },
  aimant: { max: 5, prix: 120, effet: 'Ramasse 15 % plus loin' },
  chance: { max: 5, prix: 300, effet: '+3 % de critiques, raretés plus hautes' },
  croissance: { max: 10, prix: 200, effet: '+3 % d’expérience' },
  avidite: { max: 10, prix: 150, effet: '+10 % d’or ramassé' },
  tiret: { max: 5, prix: 300, effet: 'Dash rechargé 10 % plus vite' },
  relance: { max: 5, prix: 400, effet: '+1 relance par partie' },
  bannissement: { max: 3, prix: 500, effet: '+1 bannissement par partie' },
};

// Le prix monte avec le niveau de l'amélioration et avec le total déjà acheté.
export function prix(id, achats) {
  const niv = achats[id] || 0;
  const total = Object.values(achats).reduce((a, b) => a + b, 0);
  return Math.round(BOUTIQUE[id].prix * 1.3 ** niv * (1 + 0.02 * total));
}
