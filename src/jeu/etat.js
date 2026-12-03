import { creerHasard } from './hasard.js';
import { MOUVEMENT, PV_DEPART, VITESSE_JOUEUR } from './regles.js';

// Tout l'état d'une partie. Aucune dépendance au navigateur : la simulation
// tourne aussi bien dans la page que dans scripts/simuler.mjs.
export function creerEtat(graine) {
  return {
    graine,
    hasard: creerHasard(graine),
    temps: 0,
    joueur: {
      x: 0,
      y: 0,
      r: 14,
      pv: PV_DEPART,
      pvMax: PV_DEPART,
      vitesse: VITESSE_JOUEUR,
      dirX: 0, // au départ, le personnage regarde vers le bas (de face)
      dirY: 1,
      cote: 1, // regarde à droite (1) ou à gauche (−1) : le côté du coup de poing
      bouge: false,
      xp: 0,
      niveau: 1,
      blesse: 0,
      invincible: false,
      armes: [],
      bonus: {}, // id → niveau
      valeurs: {}, // id → somme des raretés prises
      legendaires: {}, // id → nombre d'exemplaires
      extra: { degats: 0, pv: 0 }, // améliorations au-delà du maximum
      meta: {}, // niveaux achetés en boutique
      mod: null,
      relances: 3,
      bannissements: 2,
      passes: 3,
      vx: 0, // vitesse réelle (elle rejoint la vitesse voulue en douceur)
      vy: 0,
      // Tiret : petite ruée qui rend intouchable un instant (charges : regles.js MOUVEMENT.tiret).
      tiretCharges: MOUVEMENT.tiret.charges,
      tiretRecharge: 0, // temps avant la prochaine charge
      tiretMax: MOUVEMENT.tiret.recharge,
      tiretActif: 0,
      tiretMemoire: 0, // appui gardé en mémoire un instant
      tiretMega: false,
      tiretMegaTouches: null,
      depuisTiret: 9, // temps depuis le dernier dash (animation de roulade)
      tiretX: 1,
      tiretY: 0,
      tiretVitesse: MOUVEMENT.tiret.vitesse,
      elan: 0, // surplus de vitesse après un dash (glissade), de 0 à MOUVEMENT.glissade.max
      intouchable: 0,
      bouclierPret: 0,
      pendule: 0,
      fievre: 0,
      objets: [], // objets à usage limité qui tournent autour de lui (src/jeu/consommables.js)
      orbite: 0, // angle de leur orbite
      boosts: [], // effets passagers de la nourriture : { saveur, id, fin, …effets }
    },
    entree: { x: 0, y: 0, tiret: false, megaTiret: false, utiliser: false },
    ennemis: [],
    projectiles: [],
    zones: [],
    tirsEnnemis: [],
    ruees: [], // couloirs des nuées de rats (src/jeu/ennemis.js, RUEE)
    gemmes: [],
    objets: [], // objets au sol (pièces, coffres, bombes, cartes…)
    derniersButins: {}, // type d'objet rare → etat.temps du dernier lâché (voir BUTIN_RARE)
    poker: { main: [] }, // bonus Joker : les cartes ramassées (src/jeu/poker.js)
    effets: [],
    cassables: [],
    sanctuaires: [],
    monde: { blocs: new Set(), dernierBloc: '', prochainSanctuaire: 30, nbSanctuaires: 0, prochainPortail: null, decor: new Map(), solides: new Map(), mares: new Map(), terre: null }, // terre : (x, y) => sol en terre battue ? (donné par main.js)
    // Ce qui s'est passé pendant le pas (pour le son, les particules, l'interface).
    evenements: [],
    prochainId: 1,
    niveauxEnAttente: 0,
    coffresEnAttente: [], // 'petit' | 'normal' | 'gardien' | 'legendaire' | 'payant'
    sanctuairesEnAttente: [], // rareté minimale de chaque sanctuaire chargé
    zone: null, // ailleurs que dans le monde de la partie : la clairière du marchand (src/jeu/marchand.js)
    teleportEnAttente: null, // 'clairiere' | 'monde' : un portail emporte le joueur (marchand.js, voyager)
    marchandEnAttente: false, // il a demandé à voir l'étal du marchand (E, dans la clairière)
    directeur: { budget: 0, faits: 0, sansFin: null },
    chef: null,
    fin: null,
    sansFin: false,
    grille: null,
    gel: 0,
    or: 0,
    bannis: new Set(),
    debloques: null, // null = tout est débloqué
    quetesRestantes: [],
    quetesReussies: [],
    totaux: {}, // cumuls de toutes les parties précédentes (pour les quêtes)
    prochaineVerif: 0,
    // chronologie : quand chaque arme, bonus, objet ou combo a été obtenu ;
    // parMinute : dégâts cumulés à chaque minute.
    stats: { battus: 0, degats: {}, ramasse: 0, gardiens: 0, boss: 0, combos: 0, combosIds: [], legendaires: 0, sanctuaires: 0, or: 0, chronologie: [], parMinute: [] },
  };
}
