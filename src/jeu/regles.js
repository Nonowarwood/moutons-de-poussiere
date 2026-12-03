// Réglages généraux du jeu. Tout ce qui touche à l'équilibrage passe par ici,
// par les tables d'armes (armes.js), de bonus (bonus.js) et d'ennemis (ennemis.js).

// Taille de la zone de monde visible (en unités du jeu). Le rendu zoome pour
// que l'écran n'en montre jamais plus : la difficulté ne dépend pas de la fenêtre.
export const VUE = { largeur: 1280, hauteur: 720 };

// Dézoom (leçon de Vampire Survivors) : plus la partie avance, plus l'écran
// montre de monde, jusqu'à ×max (en largeur et en hauteur) à `duree` secondes.
// Très progressif (≈ 1 % par minute) : on ne le remarque pas sur le moment.
export const DEZOOM = { max: 1.25, duree: 1800 };
export const echelleVue = (temps) => 1 + (DEZOOM.max - 1) * Math.min(1, Math.max(0, temps) / DEZOOM.duree);

// Les ennemis apparaissent juste hors de l'écran (qui s'agrandit avec le dézoom).
export const rayonApparition = (temps) => (Math.hypot(VUE.largeur, VUE.hauteur) / 2) * echelleVue(temps) + 60;
// Un ennemi semé trop loin est replacé devant le joueur.
export const rayonRecyclage = (temps) => rayonApparition(temps) + 420;

// Emplacements (sa demande : le joueur était trop fort avec 6 armes et 6 bonus).
// Le bonus « emplacement » (un seul niveau) donne une arme de plus.
export const MAX_ARMES = 4;
export const MAX_BONUS = 5;
// Objets : le Pacte d'os (maudit) donne une arme de plus, le Cœur de rubis un bonus de plus.
export const maxArmes = (j) => MAX_ARMES + (j.bonus.emplacement ? 1 : 0) + (j.legendaires?.pacte ? 1 : 0);
export const maxBonus = (j) => MAX_BONUS + (j?.legendaires?.coeurRubis ? 1 : 0);
// Niveaux max (leçon de Vampire Survivors) : le build est complet vers 20 min,
// après quoi monter de niveau ne donne plus que du soin ou de l'or, pendant
// que les ennemis, eux, continuent de grandir.
export const NIVEAU_MAX = 10; // armes
export const NIVEAU_MAX_BONUS = 8; // bonus passifs
export const NIVEAU_COMBO = NIVEAU_MAX; // un combo demande l'arme à son niveau max
export const niveauCombo = (j) => (j?.legendaires?.grimoire ? 7 : NIVEAU_COMBO); // le Grimoire autorise l'avance
export const FLASH_COUP = 0.12; // durée du flash blanc d'un ennemi touché (le rendu en fait un « hit flash »)
export const DUREE_PARTIE = 1800; // le boss arrive à 30:00, puis mode sans fin
export const MAX_ENNEMIS = 700;
// Difficulté : la pression des ennemis, réglée en un seul endroit.
//   degats, degatsParMinute : tout ce que le joueur encaisse (contact, tirs,
//     coups des gardiens et du boss), en plus de la montée propre à chaque
//     ennemi (ennemis.js) ;
//   pv, pvParMinute, pvTardif : PV de tous les ennemis, chefs compris ;
//   nombre : ennemis maintenus en jeu, et leur débit d'arrivée.
//   chefs : PV des gardiens, du boss et des élites selon le niveau du joueur
//     comparé au niveau attendu à cette minute (leçon des « PV × niveau » de
//     Vampire Survivors) : un joueur en avance trouve des chefs plus solides.
// Les dégâts ne montent plus d'eux-mêmes avec les minutes (au-delà de la
// montée propre à chaque ennemi) : la pression vient du nombre, des vagues
// et du peu de soins.
export const DIFFICULTE = { degats: 1.3, degatsParMinute: 0, pv: 1.15, pvParMinute: 0.05, pvTardif: 0.005, nombre: 1.3, chefs: { min: 0.8, max: 2.5 } };
export const degatsEnnemis = (temps) => DIFFICULTE.degats * (1 + (DIFFICULTE.degatsParMinute * temps) / 60);
// pvTardif : passé 15 min, quand le build du joueur se complète, les PV montent
// de plus en plus vite (× (minutes au-delà de 15)²).
export const pvEnnemis = (temps) => DIFFICULTE.pv * (1 + (DIFFICULTE.pvParMinute * temps) / 60 + DIFFICULTE.pvTardif * Math.max(0, temps / 60 - 15) ** 2);
// Niveau du joueur attendu à une minute donnée (mesuré au simulateur, puis un
// peu au-dessus : un joueur ramasse mieux que le robot). Refait le 3 déc. 2026
// avec la courbe d'expérience plus raide : ~30 à 10:00, ~55 à 18:00, ~90 à 30:00.
export const niveauAttendu = (min) => 2 + 2.9 * min;
export const forceChefs = (niveau, min) => Math.min(DIFFICULTE.chefs.max, Math.max(DIFFICULTE.chefs.min, niveau / niveauAttendu(min)));
// Vagues irrégulières (leçon des vagues de Vampire Survivors) : sur chaque
// bloc de 5 minutes, le nombre d'ennemis visé respire. Peu d'ennemis quand le
// gardien arrive (minute 0 du bloc), un pic juste avant le suivant.
export const POULS = [0.6, 1, 1.25, 0.85, 1.5];
export const pouls = (temps) => (temps < 180 ? 1 : POULS[Math.floor(temps / 60) % 5]);
// Mode Cauchemar : débloqué en battant le boss une première fois. Tout est
// plus dur, et l'or rapporte plus.
export const CAUCHEMAR = { pv: 1.6, nombre: 1.25, vitesse: 1.12, degats: 1.3, or: 1.5 };
export const MAX_GEMMES = 320;

// Objets légendaires : rares. Chaque coffre a environ 2 % de chances d'être
// un coffre légendaire (un peu plus avec la Chance) ; les élites d'un autel de
// défi, qu'on affronte exprès, 10 %.
export const CHANCE_COFFRE_LEGENDAIRE = 0.02;
export const CHANCE_COFFRE_LEGENDAIRE_DEFI = 0.1;

// Objets « rares » lâchés au sol (cœur, aimant, bombe, sablier). Avant, chaque
// ennemi tué avait sa petite chance, sans limite : en fin de partie, avec des
// milliers de morts par minute, ça pleuvait (temps presque toujours figé, soin
// continu, aimant en boucle) et les objets s'entassaient au sol.
// Maintenant : chance par ennemi tué, PUIS un délai minimum (en s) depuis le
// dernier objet du même type, un nombre maximum au sol, et ils disparaissent
// au bout de DUREE_BUTIN_SOL secondes (en clignotant les 5 dernières).
// Coffres payants (leçon de Risk of Rain et de Megabonk) : posés sur la carte
// (monde.js, `chance` par bloc de 700 px, pas trop près du départ), on les
// ouvre en marchant dessus si on a l'or ; chacun donne un objet
// (ameliorations.js, payerCoffrePayant). Le prix monte avec le temps :
// 8 pièces au départ, 16 à 15:00, 24 à 30:00.
export const COFFRE_PAYANT = { chance: 0.2, distanceMin: 450 };
export const prixCoffrePayant = (temps) => Math.round(8 * (1 + temps / 900));

export const BUTIN_RARE = {
  coeur: { chance: 0.002, delai: 40, maxSol: 2 },
  aimant: { chance: 0.0012, delai: 90, maxSol: 1 },
  bombe: { chance: 0.001, delai: 45, maxSol: 1 },
  sablier: { chance: 0.0008, delai: 120, maxSol: 1 },
};
// Portail du marchand (idée de Noah, 2 déc. 2026) : un sanctuaire à part qui
// apparaît de temps en temps. On le charge en battant des ennemis autour
// (`portee`), puis il reste ouvert `ouvert` secondes : y entrer emmène chez le
// marchand (src/jeu/marchand.js), où le temps de la partie est suspendu.
// `premier` / `periode` ± `ecart` : quand il apparaît (en s de partie) ;
// ennemis à battre : `besoin` + `parMinute2` × minutes² (ils sont bien plus
// nombreux en fin de partie). `canal` : secondes à rester dans un portail
// ouvert avant d'être emporté (à l'aller comme au retour ; en sortir fait
// redescendre la jauge). `degage` : place libre autour de son arche quand il apparaît ;
// `barriere` : ouvert, aucun ennemi n'entre à moins de ça de son centre (ennemis.js).
export const PORTAIL = { premier: 330, periode: 300, ecart: 60, rayon: 58, portee: 300, besoin: 30, parMinute2: 0.5, ouvert: 30, canal: 1.5, degage: 110, barriere: 100 };
export const besoinPortail = (temps) => Math.round(PORTAIL.besoin + PORTAIL.parMinute2 * (temps / 60) ** 2);
// La clairière du marchand, où mène le portail : un endroit à part, très loin
// de tout (x, y), entouré d'une forêt épaisse. On y marche librement dans un
// cercle de `rayon` ; `marchand` / `sortie` : décalages depuis le centre (le
// portail du retour en haut, contre le mur : on en sort en descendant vers le
// marchand, Noah) ;
// `parler` : distance d'où l'on peut lui parler (touche E).
export const CLAIRIERE = { x: 0, y: 600000, rayon: 340, foret: [400, 1000], marchand: [0, 100], sortie: [0, -150], parler: 75, mur: -270 };
// Pas de terre battue dans le haut de la clairière (Noah) : seulement le
// chemin du portail, en bas. x, y en unités du monde.
export const sansTerreClairiere = (x, y) => y < CLAIRIERE.y + 60 && Math.hypot(x - CLAIRIERE.x, y - CLAIRIERE.y) < CLAIRIERE.foret[0] + 60;

export const DUREE_BUTIN_SOL = 40;
export const DUREE_GEL_SABLIER = 4; // secondes de temps figé (6 avant)
export const MAX_PIECES_SOL = 60; // au-delà, une nouvelle pièce grossit une pièce existante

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
    anticipation: 0.1, // avance de la caméra devant le héros : vitesse × ce temps (s)…
    anticipationMax: 45, // … plafonnée à cette distance (unités du monde)
    lissage: 0.07, // constante de temps du suivi (s) : plus petit = caméra plus collée
    lissageAnticipation: 0.15, // … et de l'avance prise dans le sens de la course
    pasMax: 0.05,
    chocTiret: 6,
    reponseChoc: 0.035,
    retourChoc: 0.1,
  },
  animation: { inclinaison: 0.12, accelerationMax: 4200, freinageMax: 6500, etirement: 0.14, poussiereVirage: 0.12, seuilVirage: 0.62 },
};
export const VITESSE_JOUEUR = MOUVEMENT.vitesse;
// Charges de dash : 2, plus celles de l'Échine.
export const chargesTiret = (j) => MOUVEMENT.tiret.charges + (j?.legendaires?.echine || 0);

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
// Plus raide depuis le 3 déc. 2026 (avant : 4 + 4n + 0,42n² + 0,004n³) : les
// armes étaient toutes au max vers 7 min et les bonus vers 10 min. Les premiers
// niveaux restent rapides, c’est le milieu de partie qui ralentit (×1,9 au niveau 10, ×2,3 au niveau 20).
export function xpPour(niveau) {
  return Math.round(5 + 3 * niveau + 1.2 * niveau * niveau + 0.014 * niveau ** 3);
}