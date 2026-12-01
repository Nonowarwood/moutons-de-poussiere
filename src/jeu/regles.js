// Réglages généraux du jeu. Tout ce qui touche à l'équilibrage passe par ici,
// par les tables d'armes (armes.js), de bonus (bonus.js) et d'ennemis (ennemis.js).

// Taille de la zone de monde visible (en unités du jeu). Le rendu zoome pour
// que l'écran n'en montre jamais plus : la difficulté ne dépend pas de la fenêtre.
export const VUE = { largeur: 1280, hauteur: 720 };

// Les ennemis apparaissent juste hors de l'écran.
export const RAYON_APPARITION = Math.hypot(VUE.largeur, VUE.hauteur) / 2 + 60;
// Un ennemi semé trop loin est replacé devant le joueur.
export const RAYON_RECYCLAGE = RAYON_APPARITION + 420;

// Emplacements (sa demande : le joueur était trop fort avec 6 armes et 6 bonus).
// Le bonus « emplacement » (un seul niveau) donne une arme de plus.
export const MAX_ARMES = 4;
export const MAX_BONUS = 5;
export const maxArmes = (j) => MAX_ARMES + (j.bonus.emplacement ? 1 : 0);
export const NIVEAU_MAX = 40; // armes et bonus
export const NIVEAU_COMBO = 12; // niveau d'arme requis pour un combo
export const FLASH_COUP = 0.12; // durée du flash blanc d'un ennemi touché (le rendu en fait un « hit flash »)
export const DUREE_PARTIE = 1800; // le boss arrive à 30:00, puis mode sans fin
export const MAX_ENNEMIS = 700;
export const MAX_GEMMES = 320;

// Objets légendaires : rares. Chaque coffre a environ 2 % de chances d'être
// un coffre légendaire (un peu plus avec la Chance) ; les élites d'un autel de
// défi, qu'on affronte exprès, 10 %.
export const CHANCE_COFFRE_LEGENDAIRE = 0.02;
export const CHANCE_COFFRE_LEGENDAIRE_DEFI = 0.1;

export const PV_DEPART = 100;
// Mouvement du joueur (refait le 30 nov. : plus vif, avec de l'élan, façon
// Celeste). Temps en secondes, vitesses en unités du monde par seconde.
export const MOUVEMENT = {
  vitesse: 205, // vitesse de course (avant les bonus)
  acceleration: 0.035, // constante de temps pour rejoindre la vitesse voulue (démarrage, virage)
  freinage: 0.055, // … et pour s'arrêter quand on lâche les touches (petite glissade)
  tiret: {
    vitesse: 760,
    duree: 0.17, // ≈ 130 unités parcourues
    charges: 2, // rechargées l'une après l'autre
    recharge: 2.2, // par charge (× le bonus de boutique)
    memoire: 0.12, // un appui un peu trop tôt part dès que possible
    intouchable: 0.3,
    enchaine: 0.3, // un dash lancé pendant la glissade va plus vite (+ élan × enchaine)
    mega: {
      vitesse: 960,
      duree: 0.24,
      charges: 2,
      degats: 28,
      rayon: 18,
      recul: 140,
      intouchable: 0.36,
      effet: 0.22,
    },
  },
  // Après un dash, on garde un surplus de vitesse qui retombe doucement, tant
  // qu'on continue à peu près dans la même direction.
  glissade: { bonus: 0.6, duree: 0.45, angle: 0.3, max: 1 },
  camera: {
    anticipation: 0.16,
    anticipationMax: 72,
    lissage: 0.2,
    pasMax: 0.05,
    chocTiret: 6,
    reponseChoc: 0.035,
    retourChoc: 0.1,
  },
  animation: { inclinaison: 0.12, accelerationMax: 4200, freinageMax: 6500, etirement: 0.14, poussiereVirage: 0.12, seuilVirage: 0.62 },
};
export const VITESSE_JOUEUR = MOUVEMENT.vitesse;

// Palette commune des indicateurs de dash (joueur et HUD).
export const COULEURS_DASH = Object.freeze({ pale: '#ead0ff', violet: '#c879f2', rouge: '#ed304b', paleCoeur: '#ffffff', violetCoeur: '#e6c0ff', rougeCoeur: '#ff8055' });

// Palette selon la progression : une charge, deux charges, puis méga-dash.
export const couleurDash = (charges, megaPret = false) =>
  megaPret ? COULEURS_DASH.rouge : charges >= 2 ? COULEURS_DASH.violet : charges === 1 ? COULEURS_DASH.pale : null;

// État commun aux indicateurs de dash (rendu du joueur et HUD).
export const etatDash = (j) => {
  const charges = Math.max(0, j.tiretCharges || 0);
  const pret = charges > 0 && j.tiretActif <= 0;
  // Dans le jeu, le méga-dash est prêt dès que ses deux charges le sont.
  const megaPret = pret && charges >= MOUVEMENT.tiret.mega.charges;
  return { charges, pret, megaPret, couleur: pret ? couleurDash(charges, megaPret) : null };
};

// Expérience à réunir pour passer du niveau n au niveau n + 1.
export function xpPour(niveau) {
  return Math.round(4 + 4 * niveau + 0.42 * niveau * niveau + 0.004 * niveau ** 3);
}