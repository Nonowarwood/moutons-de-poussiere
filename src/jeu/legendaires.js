// Objets (« reliques ») : des effets passifs sans emplacement, qu'on cumule.
// Le fichier et le type de carte gardent leur ancien nom (« légendaires ») :
// les ids sont dans les sauvegardes et les quêtes. Depuis le 3 déc. 2026, un
// objet a une rareté (0 commune, 1 rare, 2 épique, 3 légendaire), comme les
// objets de Megabonk ; les maudits (`maudit`) ont un gros gain et un vrai prix.
// Où on les trouve (ameliorations.js) : coffres légendaires (légendaires
// seulement), coffres d'élite (un objet d'office), petits coffres (parfois
// un objet), marchand (toutes raretés, et des maudits).
// `max` : exemplaires au plus ; `prix` : prix de base chez le marchand ;
// `prendre(j, n)` : ce qui se passe au moment où on le prend (n = exemplaires) ;
// `condition(j)` : ne sort que si elle est vraie.
// Les effets eux-mêmes : bonus.js (recalculerMod), combat.js, simulation.js,
// reliques.js. Noms, icônes et couleurs dans l'univers.
const pct = (x) => `${Math.round(x * 100)} %`;
const pv = (j, x) => {
  j.pvMax = Math.max(1, j.pvMax + x);
  j.pv = Math.max(1, Math.min(j.pvMax, j.pv + x));
};
const poker = (j) => (j.legendaires.joker || 0) > 0;
const INF = Infinity;
const C = 0;
const R = 1;
const E = 2;
const L = 3;

export const RARETE_OBJET = ['commune', 'rare', 'epique', 'legendaire'];
export const PRIX_RARETE = [20, 40, 70, 110];

export const LEGENDAIRES = {
  // ---------- Communes : petits effets, cumul sans limite ----------
  mouton: { rarete: C, max: INF, effet: (n) => `Chaque dash laisse un nuage de poussière qui ralentit de 30 % les ennemis, pendant ${(1.5 + 0.5 * (n - 1)).toFixed(1).replace('.', ',')} s` },
  gland: { rarete: C, max: INF, effet: (n) => `+${8 * n} PV max`, prendre: (j) => pv(j, 8) },
  miel: { rarete: C, max: INF, effet: (n) => `Chaque gemme ramassée soigne ${(0.2 * n).toFixed(1).replace('.', ',')} PV (3 PV/s au plus)` },
  plumeAzur: { rarete: C, max: INF, effet: (n) => `Les charges de dash reviennent ${pct(1 - Math.max(0.5, 0.94 ** n))} plus vite` },
  ressort: { rarete: C, max: INF, effet: (n) => `Le dash va ${pct(Math.min(0.4, 0.06 * n))} plus loin` },
  fromage: { rarete: C, max: INF, effet: (n) => `Puanteur : ${3 * n} dégâts/s aux ennemis à moins de ${60 + 6 * (n - 1)} unités` },
  lingot: { rarete: C, max: INF, effet: (n) => `+${pct(0.05 * n)} d’or` },
  epeeGarde: { rarete: C, max: INF, effet: (n) => `+${pct(0.03 * n)} de dégâts` },
  premierSang: { rarete: C, max: INF, effet: (n) => `Le premier coup porté à un ennemi fait +${pct(0.25 * n)} de dégâts` },
  bandage: { rarete: C, max: INF, effet: (n) => `+${(0.1 * n).toFixed(1).replace('.', ',')} PV par seconde` },
  clous: { rarete: C, max: INF, effet: (n) => `Quand tu es touché, ${2 + 2 * n} clous partent en étoile (une fois par seconde au plus)` },
  galet: { rarete: C, max: INF, effet: (n) => `Encaisse ${pct(1 - 0.97 ** n)} de dégâts en moins` },
  amanite: { rarete: C, max: INF, effet: (n) => `+${pct(0.08 * n)} de taille des attaques, mais −${4 * n} PV max`, prendre: (j) => pv(j, -4) },
  boucle: { rarete: C, max: INF, effet: (n) => `Famille Acier active : +${pct(0.05 * n)} de dégâts en plus` },
  bobine: { rarete: C, max: INF, effet: (n) => `Famille Foudre active : +${pct(0.03 * n)} de chances d’arc électrique` },
  gourde: { rarete: C, max: INF, effet: (n) => `Famille Eau active : les coups ralentissent de ${pct(0.05 * n)} de plus` },
  brindilles: { rarete: C, max: INF, effet: (n) => `Famille Braise active : +${pct(0.05 * n)} de brûlure par seconde` },
  coquillage: { rarete: C, max: INF, effet: (n) => `+${pct(0.04 * n)} d’expérience` },
  parchemin: { rarete: C, max: INF, effet: () => '+1 relance', prendre: (j) => j.relances++ },
  lettre: { rarete: C, max: INF, effet: () => '+1 bannissement', prendre: (j) => j.bannissements++ },
  bouton: { rarete: C, max: INF, effet: (n) => `+${(1.5 * n).toFixed(1).replace('.', ',')} % de chance (critiques et raretés)` },
  toile: { rarete: C, max: INF, effet: (n) => `Quand tu es touché, les ennemis collés à toi sont ralentis de 50 % pendant ${(0.5 + 0.5 * n).toFixed(1).replace('.', ',')} s` },
  trefleCarte: { rarete: C, max: INF, condition: poker, effet: (n) => `Poker : ${pct(Math.min(1, 0.25 * n))} des cartes sont des ♣ ; une couleur ♣ gèle 2 s de plus` },
  carreauCarte: { rarete: C, max: INF, condition: poker, effet: (n) => `Poker : ${pct(Math.min(1, 0.25 * n))} des cartes sont des ♦ ; chaque ♦ ramassé donne 2 pièces` },
  piqueCarte: { rarete: C, max: INF, condition: poker, effet: (n) => `Poker : ${pct(Math.min(1, 0.25 * n))} des cartes sont des ♠ ; le boost de la couleur ♠ dure 4 s de plus` },
  coeurCarte: { rarete: C, max: INF, condition: poker, effet: (n) => `Poker : ${pct(Math.min(1, 0.25 * n))} des cartes sont des ♥ ; chaque ♥ ramassé soigne 2 PV` },

  // ---------- Rares : changent un peu la façon de jouer ----------
  collier: { rarete: R, max: INF, effet: (n) => `Chaque ennemi battu donne +0,5 % de dégâts pendant 5 s (${20 + 10 * (n - 1)} fois au plus)` },
  adrenaline: { rarete: R, max: INF, effet: (n) => `Sous 30 % de PV : +${pct(0.15 + 0.1 * n)} de cadence et +15 % de vitesse` },
  cleArgent: { rarete: R, max: INF, effet: (n) => `Les coffres d’élite ont ${pct(Math.min(1, 0.25 * n))} de chances de donner une amélioration de plus` },
  trousseau: { rarete: R, max: INF, effet: (n) => `Les pots ont ${pct(0.06 * n)} de chances de lâcher un petit coffre en plus` },
  anneauRubis: { rarete: R, max: INF, effet: (n) => `Les critiques font +${pct(0.3 * n)} de dégâts` },
  givreDash: { rarete: R, max: INF, effet: (n) => `Les ennemis que tu traverses en dash sont gelés ${(0.8 + 0.4 * (n - 1)).toFixed(1).replace('.', ',')} s` },
  rouage: { rarete: R, max: 2, effet: (n) => `Compte comme ${n > 1 ? 'deux objets' : 'un objet'} de la famille Acier` },
  amethyste: { rarete: R, max: 2, effet: (n) => `Compte comme ${n > 1 ? 'deux objets' : 'un objet'} de la famille Foudre` },
  saphirs: { rarete: R, max: 2, effet: (n) => `Compte comme ${n > 1 ? 'deux objets' : 'un objet'} de la famille Eau` },
  braiseRouge: { rarete: R, max: 2, effet: (n) => `Compte comme ${n > 1 ? 'deux objets' : 'un objet'} de la famille Braise` },
  loupe: { rarete: R, max: INF, effet: (n) => `Les élites, gardiens et boss prennent +${pct(0.2 * n)} de dégâts` },
  trophee: { rarete: R, max: INF, effet: (n) => `Battre un gardien donne +${5 * n} PV max et +${2 * n} % de dégâts pour la partie` },
  lanterne: { rarete: R, max: INF, effet: (n) => `Sanctuaires et portail du marchand se chargent ${pct(1 - 0.75 ** n)} plus vite` },
  longueVue: { rarete: R, max: INF, effet: (n) => `+${pct(0.1 * n)} de durée et de portée, +${pct(0.25 * n)} de rayon d’aimant` },
  corne: { rarete: R, max: INF, effet: (n) => `Toutes les ${Math.max(10, 30 - 5 * (n - 1))} s, un cri repousse les ennemis proches et les étourdit 1 s` },
  gong: { rarete: R, max: INF, effet: (n) => `Quand tu es touché, une onde repousse et blesse les ennemis autour (×${n}, toutes les 3 s au plus)` },
  gelee: { rarete: R, max: INF, effet: (n) => `Les tirs rebondissent ${n > 1 ? `${n} fois` : 'une fois'} sur un autre ennemi` },
  deux: { rarete: R, max: INF, effet: (n) => `Chaque arme a ${pct(Math.min(0.5, 0.08 * n))} de chances de frapper deux fois` },
  tarot: { rarete: R, max: 3, effet: (n) => `Chaque minute, ${n > 1 ? `${n} arcanes` : 'un arcane'} au hasard pour 60 s (Force, Chariot, Soleil, Roue, Ermite ou Étoile)` },
  trousse: { rarete: R, max: INF, effet: (n) => `Les cœurs au sol soignent ${pct(0.5 * n)} de plus et tombent plus souvent` },
  // Reclassés (3 déc. 2026) : effets de rare
  givre: { rarete: R, max: 5, effet: (n) => `Chaque coup a ${pct(0.06 * n)} de chance de geler l’ennemi 2 s` },
  tresor: { rarete: R, max: 3, effet: (n) => `+${pct(0.5 * n)} d’or, et les pots lâchent deux objets` },

  // ---------- Épiques : orientent une partie, 3 au plus ----------
  masques: { rarete: E, max: 3, effet: (n) => `Toutes les 15 s : Comédie (+${pct(0.3 * (1 + 0.5 * (n - 1)))} vitesse, +${pct(0.2 * (1 + 0.5 * (n - 1)))} cadence) puis Tragédie (+${pct(0.4 * (1 + 0.5 * (n - 1)))} dégâts, 20 % de dégâts reçus en plus)` },
  grimoire: { rarete: E, max: 1, effet: () => 'Les combos se débloquent au niveau 7 au lieu du niveau max (10)' },
  flechesFuyard: { rarete: E, max: 3, effet: (n) => `Chaque dash lâche ${5 + 3 * (n - 1)} pointes de flèche vers l’arrière` },
  prisme: { rarete: E, max: 3, effet: (n) => `Au premier ennemi touché, un tir se divise en ${n + 1} éclats (50 % des dégâts)` },
  comete: { rarete: E, max: 3, effet: (n) => `Toutes les ${8 - 2 * (n - 1)} s, une comète s’écrase sur l’ennemi le plus résistant` },
  rose: { rarete: E, max: 3, effet: (n) => `Sous 25 % de PV : une vague de feu part de toi et te soigne de 30 % (toutes les ${90 - 20 * (n - 1)} s)` },
  vampire: { rarete: E, max: 3, effet: (n) => `Vole ${(0.5 * n).toFixed(1).replace('.', ',')} % des dégâts en PV (${n} PV/s au plus) ; un ennemi battu a ${4 * n} % de chances de soigner 3 PV` },
  echine: { rarete: E, max: 2, effet: (n) => `+${n} charge${n > 1 ? 's' : ''} de dash` },
  diamant: { rarete: E, max: 3, effet: (n) => `Un critique a ${pct(0.25 + 0.15 * (n - 1))} de chances de frapper aussi un ennemi proche` },
  obsidienne: { rarete: E, max: 3, effet: (n) => `Chaque coup encaissé : +${3 + 3 * n} % de dégâts pendant 8 s (10 fois au plus)` },
  dix: { rarete: E, max: 3, effet: (n) => `Le ${12 - 2 * n}ᵉ coup de chaque arme est un critique à ×3` },
  cinq: { rarete: E, max: 3, effet: (n) => `Un dash sur ${6 - n} devient un méga-dash, sans charge en plus` },
  coeurRubis: { rarete: E, max: 1, effet: () => '+1 emplacement de bonus' },
  fanion: { rarete: E, max: 3, effet: (n) => `1 s sans bouger plante un fanion : +${pct(0.35 + 0.15 * (n - 1))} de dégâts et +${2 * n} PV/s dans son cercle` },
  globe: { rarete: E, max: 1, effet: () => 'Le portail du marchand revient 60 s plus tôt ; ses objets coûtent 20 % de moins' },
  lanterneAmes: { rarete: E, max: 3, effet: (n) => `Tous les ${100 - 20 * (n - 1)} ennemis battus, 8 feux follets foncent sur les ennemis (toutes les 4 s au plus)` },
  // Reclassés : effets d'épique
  fievre: { rarete: E, max: 3, effet: (n) => `Après un dash, +${pct(0.6 * n)} de dégâts pendant 3 s` },
  detonateur: { rarete: E, max: 3, effet: (n) => `Chaque coup a ${pct(0.04 * n)} de chance de faire exploser la cible` },
  chaine: { rarete: E, max: 3, effet: (n) => `Chaque coup a ${pct(0.05 * n)} de chance de lancer un arc sur 3 ennemis proches` },
  trefle: { rarete: E, max: 3, effet: (n) => `+${pct(0.12 * n)} de chance (critiques et raretés)` },

  // ---------- Légendaires : définissent un build ----------
  renaissance: { rarete: L, max: 3, prix: 110, effet: (n) => `Revient une fois de la mort avec la moitié de ses PV, et le temps se fige 3 s (${n} charge${n > 1 ? 's' : ''})` },
  coupFatal: { rarete: L, max: 5, prix: 90, effet: (n) => `Chaque coup a ${pct(0.03 * n)} de chance d’infliger 900 % de dégâts` },
  bouclier: { rarete: L, max: 3, prix: 100, effet: (n) => `Bloque un coup toutes les ${Math.round(12 / (1 + 0.35 * (n - 1)))} s` },
  couronne: { rarete: L, max: 1, prix: 130, effet: () => 'Une 4ᵉ carte à chaque tirage' },
  pendule: { rarete: L, max: 3, prix: 110, effet: (n) => `Toutes les ${60 - 15 * (n - 1)} s, tout se fige pendant 3 s` },
  // Le Poker (id « joker ») : ancien bonus, devenu objet légendaire.
  joker: { rarete: L, max: 5, prix: 100, effet: (n) => (n <= 1 ? `Les ennemis lâchent des cartes (${pct(chanceJoker(1))}) : 5 cartes ramassées = une main de poker jouée` : `Les ennemis lâchent plus de cartes (${pct(chanceJoker(n))})`) },
  cleTresorier: { rarete: L, max: 1, effet: () => 'Les pots donnent des coffres normaux au lieu des petits ; coffres légendaires trois fois plus fréquents' },
  bracelet: { rarete: L, max: 3, effet: (n) => `Esquive parfaite : un coup évité en dash fige le temps ${(1 + 0.5 * (n - 1)).toFixed(1).replace('.', ',')} s et rend une charge de dash` },
  supernova: { rarete: L, max: 3, effet: (n) => `Tous les ${150 - 30 * (n - 1)} ennemis battus, une explosion balaie l’écran (toutes les 15 s au plus)` },
  vortex: { rarete: L, max: 3, effet: (n) => `Toutes les ${20 - 4 * (n - 1)} s, un vortex aspire les ennemis 3 s puis explose` },
  pandore: { rarete: L, max: 1, effet: () => 'Chaque coffre d’élite propose un choix : un objet légendaire, ou un objet maudit et 50 pièces' },
  jouvence: { rarete: L, max: 3, effet: (n) => `Chaque niveau gagné soigne ${pct(0.25 + 0.15 * (n - 1))} des PV et rend intouchable 2 s` },
  rayonCeleste: { rarete: L, max: 3, effet: (n) => `Chaque arme évoluée tire un rayon de lumière toutes les ${4 - (n - 1)} s` },

  // ---------- Maudits : un gros gain, un vrai prix (marchand et Boîte de Pandore) ----------
  craneJumeau: { rarete: R, maudit: true, max: 1, prix: 30, effet: () => 'Dégâts ×2, mais dégâts reçus ×2' },
  pacte: { rarete: R, maudit: true, max: 1, prix: 30, effet: () => '+1 emplacement d’arme, mais −30 PV max', prendre: (j) => pv(j, -30) },
  masqueBrise: { rarete: R, maudit: true, max: 1, prix: 30, effet: () => 'Les cartes des tirages sont face cachée, mais toujours au moins Rares' },
  bandelettes: { rarete: R, maudit: true, max: 1, prix: 30, effet: () => 'Régénération ×3, mais les cœurs au sol ne soignent plus' },
  estomac: { rarete: R, maudit: true, max: 1, prix: 30, effet: () => 'Aimant ×2 et +20 % d’expérience, mais −15 % de vitesse' },
};

for (const d of Object.values(LEGENDAIRES)) d.prix ??= PRIX_RARETE[d.rarete];

// Poker : chance qu'un ennemi ordinaire lâche une carte, selon les exemplaires
// (plafonnée à 4,5 % comme avant, atteinte au 5ᵉ).
export const chanceJoker = (n) => Math.min(0.045, 0.015 + 0.006 * n);

// Débloqués par une quête (quetes.js) ; tous les autres sont là dès le départ.
const PAR_QUETE = ['tresor', 'bouclier', 'givre', 'couronne', 'chaine', 'vampire', 'trefle', 'pendule'];
export const LEGENDAIRES_DEPART = Object.keys(LEGENDAIRES).filter((id) => !PAR_QUETE.includes(id));

export const periodeBouclier = (n) => 12 / (1 + 0.35 * (n - 1));
export const periodePendule = (n) => 60 - 15 * (n - 1);
// Rareté affichée d'un objet (les maudits ont la leur)
export const rareteObjet = (id) => (LEGENDAIRES[id].maudit ? 'maudite' : RARETE_OBJET[LEGENDAIRES[id].rarete]);
