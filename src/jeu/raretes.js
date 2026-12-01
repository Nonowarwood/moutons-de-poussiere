// Raretés des améliorations (leçon de Megabonk) : une même carte peut sortir
// plus ou moins forte, et la chance pousse vers les raretés hautes.
// Noms et couleurs dans l'univers.
export const RARETES = [
  { id: 'commune', mult: 1, poids: 100 },
  { id: 'rare', mult: 1.4, poids: 22 },
  { id: 'epique', mult: 1.9, poids: 6 },
  { id: 'legendaire', mult: 2.6, poids: 1.5 },
];

// chance : 0 au départ, ~0,25 avec un bonus Chance au max.
// min : rareté minimale (1 = au moins Rare, pour les sanctuaires).
export function tirerRarete(etat, chance = 0, min = 0) {
  const poids = RARETES.map((r, i) => (i < min ? 0 : r.poids * (i === 0 ? 1 : 1 + chance * (4 + i * 4))));
  const total = poids.reduce((a, b) => a + b, 0);
  let x = etat.hasard() * total;
  for (let i = 0; i < poids.length; i++) {
    x -= poids[i];
    if (x <= 0) return i;
  }
  return poids.length - 1;
}

// Bonus de dégâts propre à une arme, gagné quand on l'améliore avec une carte rare.
export const affutage = (rarete) => (RARETES[rarete].mult - 1) * 0.3;
