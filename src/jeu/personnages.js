// Personnages jouables (leçon de Vampire Survivors) : chacun part avec sa
// propre arme et quelques différences. Mécanique seulement : noms, textes et
// images sont dans l'univers (src/univers/).
// pv : PV max en plus ou en moins ; mod : multiplicateurs ajoutés aux autres
// (vitesse +0,12 = 12 % plus rapide ; armure 0,1 = 10 % de dégâts reçus en
// moins ; tiret −0,25 = dash rechargé 25 % plus vite).
export const PERSONNAGES = {
  acier: { arme: 'poing', pv: 0, mod: {} },
  ecarlate: { arme: 'orbes', pv: 30, mod: { armure: 0.1, vitesse: -0.08 } },
  meow: { arme: 'boomerang', pv: -20, mod: { vitesse: 0.12, tiret: -0.25 } },
};
export const PERSONNAGE_DEFAUT = 'acier';
