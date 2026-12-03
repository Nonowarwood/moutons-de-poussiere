// L'UNIVERS : tout ce qui se voit et se nomme, séparé de la mécanique.
// Pour changer de thème (décor, personnage, ennemis, armes), on écrit un autre
// fichier comme celui-ci et on change l'import dans src/univers/actif.js.
// Ici : le prototype en 16 bits, ambiance donjon gothique.
// Icônes : dossier « 32x32 » (public/icones/32x32/SOURCES.txt), 32 × 32 bordées à 34 × 34 pixels.

const ico = (nom) => `/icones/32x32/${nom}.png`;

export const UNIVERS = {
  nom: 'High Horse Dungeon',
  sousTitre: 'prototype · donjon 16 bits',
  but: 'Tiens 30 minutes, bats le boss, puis va le plus loin possible.',

  // Le sol : pack « Forgotten Memories » (TileSet.png), rangé par
  // scripts/extraire-forgotten.py → public/sprites/sol/forgotten.png (tuiles de
  // 16 px), posé par src/rendu/sol.js. Le terrain est décidé par cases de
  // `case` × `case` tuiles (32 px, la grille des formes du pack) : terre battue
  // là où un bruit doux dépasse `seuil` (taches et chemins d'environ `echelle`
  // cases), herbe claire ailleurs, puis des taches d'herbe moyenne et, dedans,
  // d'herbe sombre (`taches` de chaque niveau). Chaque niveau : `gabarits` = coin
  // haut-gauche de ses bords (croix + carré troué, 20 × 10 tuiles), `pleine` =
  // tuile d'herbe unie, `touffes` = [colonne, ligne, nombre] de ses feuilles,
  // fleurs et brins (rangés par lignes de 16), semés sur l'herbe unie avec la
  // chance `semis` (et pliés par le vent). `densite` : la chance varie par zones
  // (bruit doux d'environ `echelle` tuiles), de `min` à `max` fois `semis`.
  // Anciens sols : sprites/sol/foret-automne.png (TopDownFantasy-Forest repeint)
  // et automne.png (Mana Seed) — scripts/sol-automne-teinte.py, extraire-sol-automne.py.
  // Sans `tuiles`, le rendu dessine des dalles de pierre (ancien donjon :
  // { dalle, variantes: [...], joint, reflet, ombre }).
  fond: '#0f0c12',
  sol: {
    tuiles: '/sprites/sol/forgotten.png',
    taille: 16,
    couleur: '#80844a', // en attendant l'image
    case: 2,
    terre: {
      texture: [20, 0, 16], // colonne, ligne, côté (en tuiles) de la texture qui se répète
      // ~10 % de terre (échelles en cases de 32 px)
      chemins: { echelle: 4.5, seuil: 0.74, detail: { poids: 0.15, echelle: 2.5 } },
    },
    densite: { echelle: 7, min: 0.15, max: 1.9 },
    nettoyages: 4, // passes qui effacent les damiers que le pack ne sait pas border
    niveaux: [
      { gabarits: [0, 0], pleine: [20, 16], touffes: [20, 17, 48], semis: 0.3 }, // herbe claire
      { gabarits: [0, 10], pleine: [21, 16], touffes: [20, 20, 48], semis: 0.3, taches: { echelle: 6, seuil: 0.66, sel: 41 } }, // moyenne
      { gabarits: [0, 20], pleine: [22, 16], touffes: [20, 23, 48], semis: 0.26, taches: { echelle: 4, seuil: 0.7, sel: 42 } }, // sombre
    ],
    // Mares : désactivées (src/jeu/monde.js, MARE.chance = 0) et pas encore
    // refaites avec ce pack (WaterTiles-6frames.png) : sans `mares`, rien n'est dessiné.
    // Vent dans l'herbe (src/rendu/vent.js) : les touffes des niveaux plient à
    // chaque image. Forces en pixels.
    vent: {
      pointes: [236, 204, 120], // couleur vers laquelle tirent les pointes au soleil
      direction: 0.35, // radians : vers la droite, un peu vers le bas
      biais: 0.35,
      balancement: { force: 0.9, vitesse: 1.6 },
      rafales: { ecart: 520, vitesse: 110, largeur: 0.22, force: 2.6, ondulation: 0.012, lumiere: 0.5 },
      ecarter: 3.6, // les personnages écartent l'herbe autour de leurs pieds
      penchee: 3, // penchée maximale (pixels)
    },
  },

  // Flash quand un coup porte (« hit flash ») : la silhouette devient blanche,
  // pleine pendant `plein` secondes, puis à moitié (`reste`) jusqu'à la fin du
  // flash décidé par la mécanique (FLASH_COUP = 0,12 s par coup, 0,2 s pour une
  // bombe). Pendant le blanc plein, l'ennemi s'écrase sous le coup (`ecrase` :
  // largeur, hauteur). À la mort : le cadavre démarre en blanc (`mort` s) ; les
  // slimes, sans cadavre, éclatent en une tache blanche qui gonfle.
  // Le joueur : blanc pendant `joueur` secondes, puis sa teinte de blessure.
  flashCoup: { couleur: '#ffffff', plein: 0.07, reste: 0.5, ecrase: [1.16, 0.86], mort: 0.08, eclat: 0.12, joueur: 0.07, lumiere: { echelle: 2.4, force: 0.6, max: 10 } },

  // Enchantement du chevalier : plus il tue d'ennemis dans la partie, plus il
  // brille. `paliers` : ennemis battus pour chaque palier (1 à 5), la force
  // monte en douceur entre deux paliers. Dès le 1er : reflet qui glisse en
  // diagonale sur l'armure ; dès le 2e : liseré autour de la silhouette ; dès
  // le 4e : liseré épais et étincelles ; au 5e : tout vire au rouge (`ultime`,
  // `ultimeClair` : les couleurs du méga-dash), comme la montée violet → rouge du dash.
  // (Pas de lumière en plus la nuit : la lueur du chevalier reste telle quelle.)
  enchantement: { paliers: [1000, 2500, 5000, 10000, 20000], couleur: '#b77dff', clair: '#e6ccff', ultime: '#ed304b', ultimeClair: '#ff8055' },

  // Feuilles d'automne qui tombent des chênes et des buissons et volent avec
  // les rafales (par seconde et par arbre visible ; plus pendant une rafale).
  feuilles: { parSeconde: 0.6, couleurs: ['#e0802e', '#c8442c', '#f0b440', '#a8452a'], max: 70, sources: { chene: [30, 40, 100], buisson: [18, 8, 30] } }, // [demi-largeur, hauteur min, max] en pixels

  // Mort du chevalier : le monde continue au ralenti (`ralenti`) et se
  // désature pendant `duree` secondes, puis l'écran de fin s'ouvre.
  agonie: { duree: 1.5, ralenti: 0.2, zoom: 0.08 },

  // Gel d'impact : le jeu se fige un instant sur les gros coups (secondes).
  // `repos` : pas de nouveau gel juste après un autre (sinon ça saccade).
  // `fatal` (chaque coup mortel) à 0 : en fin de partie, éclairs et orages tuent
  // en continu et le jeu passait son temps figé (~20 % du temps, ~30 i/s ressentis).
  // Élites, coups de chef et coups reçus aussi à 0 (3 déc. 2026) : en fin de partie,
  // surtout en Cauchemar, ils tombaient toutes les 1 à 2 s et le jeu semblait saccader.
  // Restent la mort d'un chef et la bombe, rares et voulus.
  gelImpact: { fatal: 0, elite: 0, chef: 0.12, coupChef: 0, bombe: 0.08, blesse: 0, repos: 1.2 },

  // Lumière (src/rendu/lumiere.js, WebGL) : la nuit tombe pendant la partie.
  // `cycle` : couleur du ciel selon le temps (secondes) ; plein jour au début,
  // heure dorée, crépuscule, nuit à 24:00 (le boss arrive à 30:00 en pleine nuit).
  // Les lumières proches comptent d'autant plus que le ciel est sombre.
  // Rayons en unités du monde ; couleurs en [r, v, b] de 0 à 1.
  lumiere: {
    // [temps, couleur du ciel, désaturation]
    cycle: [
      [0, [1, 1, 1], 0],
      [480, [1, 1, 1], 0],
      [840, [1.05, 0.93, 0.8], 0],
      [1140, [0.8, 0.66, 0.76], 0.2],
      [1440, [0.42, 0.47, 0.7], 0.45],
    ],
    fond: [0.05, 0.07, 0.14], // les ombres de la nuit gardent ce bleu (jamais de noir)
    teinte: 0.3, // part de la couleur d'une lumière sur ce qu'elle éclaire
    halo: 0.08, // lueur ajoutée près des sources, la nuit
    joueur: { rayon: 230, couleur: [1, 0.88, 0.7], force: 1 },
    // Ombres de nuages, le jour : grandes taches douces qui glissent dans le sens
    // du vent (shader). Plus légères la nuit. Échelle et vitesse en unités du monde.
    nuages: { force: 1, echelle: 520, vitesse: [18, 6.5] },
    // Ombres des objets (décor, personnages, ennemis, objets : src/rendu/ombres.js),
    // rendues comme celles des nuages. `teinte` : ce par quoi une ombre pleine
    // multiplie la couleur (nuages compris) ; `force` : de jour ; `nuit` : part
    // gardée en pleine nuit ; `frange` : pénombre tramée d'un pixel autour (0 à 1) ;
    // `secours` : couleur d'ombre unie quand WebGL manque.
    ombres: { teinte: [0.66, 0.71, 0.86], force: 1, nuit: 0.3, frange: 0.25, secours: '#2c2133' },
    // Brume au sol, la nuit : nappes de brouillard qui glissent (shader).
    brume: { force: 0.2, couleur: [0.5, 0.58, 0.8], echelle: 130, vitesse: [9, 3.5] },
    // Lucioles, la nuit : points qui dérivent dans l'herbe et s'allument doucement.
    lucioles: { nombre: 3, couleur: '#e6ff9a', lumiere: [0.75, 1, 0.45], rayon: 20, force: 0.8 },
    tir: { rayon: 46, force: 0.7 },
    // Armes qui éclairent (tirs, orbes) : les autres (os, boucliers, flaques…)
    // sont des objets, pas des sources de lumière. Éclairs et explosions à part.
    emetteurs: ['tir', 'rafale', 'fusil', 'orbes', 'anneau'],
    orbe: { rayon: 52, force: 0.6 },
    zone: { echelle: 1.3, force: 0.45 },
    coup: { rayon: 90, force: 0.5 },
    eclair: { rayon: 150, couleur: [0.65, 0.85, 1], force: 1.2, flash: 0.35 },
    explosion: { echelle: 1.5, couleur: [1, 0.62, 0.3], force: 1 },
    gemme: { rayon: 22, couleur: [0.45, 0.9, 1], force: 0.55 },
    sanctuaire: { rayon: 130, force: 0.9 },
    coffre: { rayon: 80, couleur: [1, 0.82, 0.4], force: 0.8 },
  },

  // Post-traitement (src/rendu/lumiere.js, WebGL), après la lumière. Réglage
  // « Effets visuels » dans les Paramètres ; ?post=0 dans l'adresse pour comparer.
  // `bloom` : ce qui brille déborde en lueur douce. `seuil` / `genou` : à partir
  // de quel canal le plus fort (0 à 1) ça brille, et sur quelle marge ;
  // `etalement` : largeur du flou (pixels de la demi-toile) ; `force` de jour,
  // `nuit` en pleine nuit (les lueurs comptent plus dans le noir).
  // `etalonnage` : `contraste` (courbe en S, 0 à 1), `vibrance` (saturation des
  // couleurs ternes ; `contrasteNuit` : part du contraste gardée la nuit), `ombres` / `lumieres` : [r, v, b] ajoutés aux tons sombres / clairs.
  // `vignette` : assombrissement des coins (0 à 1).
  post: {
    bloom: { seuil: 0.8, genou: 0.22, etalement: 1.6, passes: 2, force: 0.55, nuit: 0.95 },
    etalonnage: { contraste: 0.22, contrasteNuit: 0.5, vibrance: 0.18, ombres: [-0.012, 0.0, 0.035], lumieres: [0.035, 0.015, -0.025] },
    vignette: 0.28,
  },

  // Décor posé par la mécanique (src/jeu/monde.js : sorte, stade 1 à 3, variante)
  // et dessiné ici : pack « Forgotten Memories » (Props.png), préparé par
  // scripts/extraire-forgotten.py → public/sprites/decor/fm-*.png. Planches de
  // 3 lignes (stades) × 10 colonnes (variantes), cases de `case` px ; `ancre` =
  // le pied dans la case ; l'ombre est posée au sol à part. `estompe` : devient
  // transparent quand le joueur passe derrière (demi-largeur de la zone, en px). `carte` : couleur de chaque
  // colonne sur la minicarte (chene : orange, bouleau jaune, bleu-vert).
  // Ancien décor : « Seedgrown » de Kestrelworks (sprites/decor/chene-64.png…,
  // scripts/extraire-decor.py).
  decor: {
    // `vent` : de combien de pixels le haut du feuillage peut pencher (rafales de U.sol.vent)
    chene: { planche: '/sprites/decor/fm-chene.png', ombre: '/sprites/decor/fm-chene-ombre.png', case: 144, ancre: [72, 128], estompe: 40, vent: 2, carte: ['#c8542c', '#d8a030', '#c8542c', '#3aa0a8', '#d8a030', '#c8542c', '#d8a030', '#c8542c', '#3aa0a8', '#c8542c'] },
    pin: { planche: '/sprites/decor/fm-pin.png', ombre: '/sprites/decor/fm-pin-ombre.png', case: 144, ancre: [72, 126], estompe: 24, vent: 1 },
    saule: { planche: '/sprites/decor/fm-saule.png', ombre: '/sprites/decor/fm-saule-ombre.png', case: 240, ancre: [120, 198], estompe: 90, vent: 2 },
    buisson: { planche: '/sprites/decor/fm-buisson.png', ombre: '/sprites/decor/fm-buisson-ombre.png', case: 80, ancre: [40, 74], vent: 1 },
    rocher: { planche: '/sprites/decor/fm-rocher.png', ombre: '/sprites/decor/fm-rocher-ombre.png', case: 64, ancre: [32, 60], estompe: 20 },
    caillou: { planche: '/sprites/decor/fm-caillou.png', ombre: '/sprites/decor/fm-caillou-ombre.png', case: 32, ancre: [16, 28] },
    buissonnet: { planche: '/sprites/decor/fm-buissonnet.png', ombre: '/sprites/decor/fm-buissonnet-ombre.png', case: 48, ancre: [24, 45], vent: 1 },
    souche: { planche: '/sprites/decor/fm-souche.png', ombre: '/sprites/decor/fm-souche-ombre.png', case: 64, ancre: [32, 62] },
    // Le campement du marchand, dans sa clairière : pack « Basic Camp » de
    // Grajo, découpé par scripts/extraire-camp.py → public/sprites/camp/ (une
    // ligne, stade 1). `images` / `vitesse` : une animation, une image par
    // colonne (le feu). Le tapis a son pied en haut : on le foule.
    caisse: { planche: '/sprites/camp/caisse.png', ombre: '/sprites/camp/caisse-ombre.png', case: 48, ancre: [24, 39] },
    bivouac: { planche: '/sprites/camp/bivouac.png', ombre: '/sprites/camp/bivouac-ombre.png', case: 48, ancre: [24, 24] },
    charrette: { planche: '/sprites/camp/charrette.png', ombre: '/sprites/camp/charrette-ombre.png', case: 96, ancre: [48, 68] },
    tente: { planche: '/sprites/camp/tente.png', ombre: '/sprites/camp/tente-ombre.png', case: 96, ancre: [48, 75], estompe: 34 },
    tapis: { planche: '/sprites/camp/tapis.png', ombre: '/sprites/camp/tapis-ombre.png', case: 64, ancre: [32, 2] },
    feu: { planche: '/sprites/camp/feu.png', ombre: '/sprites/camp/feu-ombre.png', case: 64, ancre: [32, 60], images: 6, vitesse: 10 },
    // Le temple en ruine de la clairière : Props.png du pack « Resurrected RPG »
    // d'Immunity, découpé par scripts/extraire-temple.py → public/sprites/temple/.
    // L'estrade et les pierres du chemin sont à plat (pied en haut). `frise` :
    // [période, n] : la case se répète n fois de chaque côté, collée au pixel
    // près (le mur de la terrasse ; seule celle du milieu prend la variante,
    // les autres la colonne 0). `dessus` : une tuile répétée au-dessus de la
    // frise jusqu'en haut de l'écran (le sol de la terrasse).
    mur: { planche: '/sprites/temple/mur.png', ombre: '/sprites/temple/mur-ombre.png', case: 160, ancre: [80, 95], frise: [160, 5], dessus: '/sprites/temple/terrasse.png' },
    dallette: { planche: '/sprites/temple/dallette.png', ombre: '/sprites/temple/dallette-ombre.png', case: 48, ancre: [24, 2] },
    pierre: { planche: '/sprites/temple/pierre.png', ombre: '/sprites/temple/pierre-ombre.png', case: 48, ancre: [24, 28] },
    eboulis: { planche: '/sprites/temple/eboulis.png', ombre: '/sprites/temple/eboulis-ombre.png', case: 80, ancre: [40, 69], estompe: 20 },
    ruine: { planche: '/sprites/temple/ruine.png', ombre: '/sprites/temple/ruine-ombre.png', case: 128, ancre: [64, 111], estompe: 16 },
    dalle: { planche: '/sprites/temple/dalle.png', ombre: '/sprites/temple/dalle-ombre.png', case: 96, ancre: [48, 2] },
    paves: { planche: '/sprites/temple/paves.png', ombre: '/sprites/temple/paves-ombre.png', case: 128, ancre: [64, 2] },
  },
  encre: '#120e16',
  texte: '#f1e6cf',

  // Le monde est dessiné en basse résolution : un pixel d'image (héros,
  // ennemis, objets) = un pixel du jeu, qui mesure `pixel` unités du jeu.
  // Valeur héritée du premier chevalier (26 px de haut pour 44 unités) : la
  // changer agrandit ou rétrécit tous les sprites par rapport au monde.
  pixel: 44 / 26,

  // Contour des éléments « jouables » (ce qui bouge ou se ramasse : héros,
  // ennemis, pots, coffres, pièces, objets, sanctuaires) : celui du héros
  // (FreeKnight), 1 pixel. Le décor n'en a pas, il reste au fond. Les images
  // qui n'ont pas déjà un bord sombre le reçoivent au chargement (src/rendu/dessin.js, avecContour).
  contourJouable: '#1a0e13',

  joueur: {
    couleur: '#ffffff',
    contour: '#120e16',
    blesse: '#ff5a6e',
    trainee: '#c9a0ff',
    // Le héros, en vue de profil (images tournées vers la droite, retournées
    // pour aller à gauche). Sans `sprite`, le joueur redevient un rond. Autres
    // formats possibles : un personnage dessiné en lettres ({ modele: VEILLEUSE }
    // depuis ./personnages/veilleuse.js), ou un export PixelLab 8 directions (sans `profil`).
    sprite: {
      // « FreeKnight » (pack gratuit, Colour2 avec contour), découpé par
      // scripts/extraire-chevalier.py en images de 48 × 40 ; 38 px de haut, à
      // taille réelle (le réduire lui faisait perdre ses détails). Repos et
      // course au rythme d'origine du pack, roulade pendant le dash.
      // Anciennes versions gardées : /sprites/chevalier-acier (le chevalier
      // PixelLab, 32 × 32, ancre [15, 29]), /sprites/chevalier-bleu, /sprites/chevalier.
      dossier: '/sprites/freeknight',
      profil: true,
      sansArret: true, // à l'arrêt : l'animation de repos
      ancreArret: [16, 40], // sous les pieds, milieu du corps
      ancreAnimation: [16, 40],
      ombre: 11, // demi-largeur de l'ombre au sol, en pixels
      animations: {
        repos: { dossier: 'repos', images: 10, fps: 12.5 },
        marche: { dossier: 'marche', images: 10, fps: 17 },
        glissade: { dossier: 'glissade', images: 12, duree: 0.45 }, // roulade (dash de 0,16 s, puis il se relève)
      },
    },
    // Couleur de l'armure, au choix du joueur (Paramètres) : même sprite, autre
    // dossier (scripts/extraire-chevalier.py : Colour2 / Colour1 du pack).
    couleurs: {
      acier: { nom: 'Acier', dossier: '/sprites/freeknight' },
      bronze: { nom: 'Bronze', dossier: '/sprites/freeknight-bronze' },
    },
  },

  // Personnages jouables (leur mécanique : src/jeu/personnages.js). `sprite`
  // comme celui du joueur, plus `echelle` : 2 = pixels doublés (le Meow Knight
  // est tout petit), 0,8 = réduit sans flou (comme le zombie et le squelette).
  // Le monde garde la taille de pixel du chevalier d'acier (joueur.sprite).
  // `apercu` : agrandissement dans le menu de choix ; `repos` : animation montrée.
  personnages: {
    acier: {
      nom: 'Dong Man',
      desc: 'Équilibré, sans point fort ni point faible.',
      apercu: 4,
      sprite: null, // = joueur.sprite (voir plus bas)
    },
    ecarlate: {
      nom: 'Chevalier écarlate',
      desc: 'Solide derrière son bouclier, mais un peu lent.',
      apercu: 3,
      sprite: {
        dossier: '/sprites/ecarlate',
        profil: true,
        sansArret: true, // pas d'image d'arrêt : l'animation de repos suffit
        echelle: 0.8,
        hauteurFigure: 34,
        ancreArret: [21, 39],
        ancreAnimation: [21, 39],
        animations: {
          repos: { dossier: 'repos', images: 4, fps: 6 },
          marche: { dossier: 'marche', images: 8, fps: 12 },
        },
      },
    },
    meow: {
      nom: 'Meow Knight',
      desc: 'Petit, vif et insaisissable, mais fragile.',
      apercu: 6,
      sprite: {
        dossier: '/sprites/meow',
        profil: true,
        sansArret: true,
        echelle: 2,
        hauteurFigure: 15,
        ancreArret: [7, 22],
        ancreAnimation: [7, 22],
        animations: {
          repos: { dossier: 'repos', images: 6, fps: 8 },
          marche: { dossier: 'marche', images: 8, fps: 14 },
          glissade: { dossier: 'glissade', images: 8, duree: 0.4 }, // roulade pendant le dash
        },
      },
    },
  },

  // Corps des ennemis : couleur + contour ; le rendu en tire l'ombre et le reflet.
  // Avec `sprite`, l'ennemi est dessiné avec des planches d'images (une ligne de
  // N images carrées de `taille` px, personnage tourné vers la gauche) au lieu
  // d'une boule ; `couleur` sert alors aux éclats et aux flèches.
  ennemis: {
    base: { nom: 'Slime', desc: 'Avance vers toi sans jamais s’arrêter.', couleur: '#9d86c4', contour: '#1d1229' },
    rapide: { nom: 'Slime vif', desc: 'Petit, fragile et très rapide.', couleur: '#6cc0a3', contour: '#0f2a23' },
    costaud: { nom: 'Gros slime', desc: 'Lent, mais il encaisse beaucoup et frappe fort.', couleur: '#cf7f69', contour: '#2e130d' },
    nuee: {
      nom: 'Nuée de rats',
      desc: 'Une ruée : un couloir rouge s’allume sur toi, puis des dizaines de rats le traversent, plus vite que tu ne cours. Chaque rat qui te passe dessus te piétine : sors du couloir (ou traverse-les en dash).',
      couleur: '#8a4f45',
      contour: '#1f0e0c',
      sprite: {
        dossier: '/sprites/rat',
        taille: 64,
        echelle: 5 / 6, // comme le zombie et le squelette (même auteur, même échelle)
        ancre: [25, 48], // sous les pattes, au milieu du corps (la queue dépasse derrière)
        hauteur: 16,
        animations: {
          marche: { fichier: 'marche.png', images: 6, fps: 14 }, // la course
          mort: { fichier: 'mort.png', images: 6, fps: 12 },
        },
      },
    },
    // Le zombie crache de loin : il lève le bras juste avant le tir, et s'effondre en mourant.
    cracheur: {
      nom: 'Zombie',
      desc: 'Garde ses distances, tourne autour de toi et crache de loin.',
      couleur: '#45b08c',
      contour: '#0f2a23',
      sprite: {
        dossier: '/sprites/zombie',
        taille: 64,
        // Réduits d'un sixième au chargement (pixel art préservé) : à la taille du chevalier.
        echelle: 5 / 6,
        ancre: [31, 48], // sous les pieds
        hauteur: 31,
        animations: {
          marche: { fichier: 'marche.png', images: 6, fps: 7 },
          // `suite` : images jouées, dans l'ordre (on saute le coup de griffe blanc) ;
          // `lacher` : rang dans la suite où le crachat part (il se penche, bouche ouverte).
          tir: { fichier: 'attaque.png', images: 6, fps: 10, suite: [0, 1, 3, 4, 5], lacher: 2 },
          mort: { fichier: 'mort.png', images: 6, fps: 12 },
        },
      },
    },
    // Le squelette s'arrête, lève son épée pour viser, puis fonce en courant.
    bondisseur: {
      nom: 'Squelette',
      desc: 'S’arrête, lève son épée pour viser, puis fonce sur toi.',
      couleur: '#e6dfcf',
      contour: '#2a2420',
      sprite: {
        dossier: '/sprites/squelette',
        taille: 64,
        echelle: 5 / 6,
        ancre: [33, 48],
        hauteur: 30,
        animations: {
          marche: { fichier: 'marche.png', images: 6, fps: 8 },
          prepare: { fichier: 'attaque.png', images: 2 }, // épée levée, jouée sur la durée de la visée
          charge: { fichier: 'course.png', images: 6, fps: 16 },
        },
      },
    },
    colosse: { nom: 'Colosse', desc: 'Énorme et lent : un mur qui avance. Presque impossible à repousser.', couleur: '#7fa877', contour: '#142312' },
    // Le fantôme flotte à travers tout et s'efface par moments (intouchable).
    // Planches découpées par scripts/extraire-fantome.py (fantôme de 18 × 24 px,
    // tourné vers la gauche ; repos.png existe aussi, 4 images).
    // `spectre` : opacité la plus basse quand il est effacé (`min`) et durée
    // du fondu (`fondu`, s) ; le cycle lui-même est dans la mécanique.
    fantome: {
      nom: 'Fantôme',
      desc: 'Traverse arbres, rochers et monstres en ondulant. Par moments il s’efface : impossible à toucher, mais inoffensif, et il en profite pour filer.',
      couleur: '#cbdbfc',
      contour: '#2f2f4b',
      spectre: { min: 0.28, fondu: 0.25 },
      sprite: {
        dossier: '/sprites/fantome',
        taille: 32,
        ancre: [16, 30], // sous le drap, au milieu
        hauteur: 24,
        ombre: 7,
        animations: {
          marche: { fichier: 'marche.png', images: 6, fps: 12.5 },
        },
      },
    },
    // Nom commun des gardiens (quêtes, statistiques) ; les gardiens eux-mêmes
    // sont le crapaud et le golem, à tour de rôle toutes les 5 minutes.
    gardien: { nom: 'Gardien', couleur: '#d4607f', contour: '#2e0a18' },
    // Packs « Frogger » et « Gollux » (bureau de Noah) préparés par
    // scripts/extraire-bosses.py : cases de 384 × 128, tournés vers la droite,
    // pieds au milieu en bas. Les attaques défilent sur leur durée (mécanique).
    crapaud: {
      nom: 'Crapaud géant',
      desc: 'Gardien. Avance par bonds, fouette de sa langue ce qui est droit devant lui et crache de l’eau de loin. Battu, il laisse un coffre et un sac de pièces.',
      couleur: '#3f8f4f',
      contour: '#0d2412',
      sprite: {
        dossier: '/sprites/crapaud',
        taille: [384, 128],
        echelle: 5 / 6, // comme le zombie, le squelette et les rats
        regard: 'droite',
        ancre: [192, 127],
        hauteur: 60,
        ombre: 23,
        vignette: '/sprites/crapaud/vignette.png',
        // Bestiaire : ses bonds l'étirent beaucoup ; marche réduite aux 3/4 (extraire-bosses.py)
        bestiaire: { fichier: 'bestiaire.png', echelle: 0.75 },
        animations: {
          marche: { fichier: 'marche.png', images: 8, fps: 10.7 }, // un bond (le rythme suit la mécanique)
          langue: { fichier: 'langue.png', images: 8 },
          crachat: { fichier: 'crachat.png', images: 11 },
        },
      },
    },
    golem: {
      nom: 'Golem',
      desc: 'Gardien. Lent et lourd : il balaie ce qui l’approche et frappe le sol tout autour de lui (recule quand il lève les bras). Battu, il laisse un coffre et un sac de pièces.',
      couleur: '#7a4a52',
      contour: '#1e0e12',
      sprite: {
        dossier: '/sprites/golem',
        taille: [384, 128],
        echelle: 5 / 6,
        regard: 'droite',
        ancre: [192, 127],
        hauteur: 60,
        ombre: 21,
        vignette: '/sprites/golem/vignette.png',
        animations: {
          marche: { fichier: 'marche.png', images: 8, fps: 9 },
          balayage: { fichier: 'balayage.png', images: 17 },
          frappe: { fichier: 'frappe.png', images: 19 },
        },
      },
    },
    boss: { nom: 'Le Boss', desc: 'Arrive à 30:00. Il charge et appelle des renforts. Le battre ouvre le mode sans fin.', couleur: '#8a62c9', contour: '#170c2b' },
  },
  tirEnnemi: { couleur: '#ff5a6e', contour: '#2a0710' },

  // Poussière (« Smoke Effect 01 » et « Smoke N Dust 03 », packs gratuits :
  // public/sprites/poussiere/). Planches en une ligne : `l` × `h` px par image,
  // `images` utiles, `pied` = point de l'image posé au sol ; `oriente` : la
  // fumée file vers la droite dans la planche (retournée quand on va à gauche),
  // sinon retournée au hasard. Chaque moment tire une planche au hasard dans
  // sa liste, pour ne pas revoir toujours la même.
  poussiere: {
    planches: {
      elan: { image: '/sprites/poussiere/elan.png', l: 48, h: 32, images: 8, fps: 20, pied: [28, 31], oriente: true },
      nuage: { image: '/sprites/poussiere/nuage.png', l: 64, h: 64, images: 11, fps: 20, pied: [32, 53] },
      bouffee: { image: '/sprites/poussiere/bouffee.png', l: 32, h: 16, images: 7, fps: 16, pied: [16, 15] },
      derapage: { image: '/sprites/poussiere/derapage.png', l: 80, h: 64, images: 9, fps: 16, pied: [41, 49], oriente: true },
      giclee: { image: '/sprites/poussiere/giclee.png', l: 64, h: 64, images: 8, fps: 18, pied: [38, 47], oriente: true },
      gicleeCourte: { image: '/sprites/poussiere/giclee-courte.png', l: 64, h: 64, images: 7, fps: 18, pied: [39, 47], oriente: true },
      volute: { image: '/sprites/poussiere/volute.png', l: 64, h: 64, images: 7, fps: 16, pied: [33, 49] },
      petiteGiclee: { image: '/sprites/poussiere/petite-giclee.png', l: 32, h: 32, images: 6, fps: 18, pied: [19, 25], oriente: true },
    },
    // Roulade du chevalier : élan au départ, bouffées pendant qu'il roule, une à l'arrivée.
    roulade: { depart: ['elan', 'giclee', 'gicleeCourte', 'petiteGiclee'], trainee: ['bouffee', 'volute', 'petiteGiclee'], fin: ['bouffee', 'volute', 'petiteGiclee'] },
    // Charges : bondisseur (squelette) ; gardien et boss (chargeChef), plus gros.
    charge: { depart: ['elan', 'giclee', 'gicleeCourte', 'petiteGiclee'], trainee: ['bouffee', 'petiteGiclee'], fin: ['petiteGiclee', 'bouffee'] },
    chargeChef: { depart: ['nuage', 'derapage'], trainee: ['volute', 'giclee', 'gicleeCourte'], fin: ['derapage', 'nuage'] },
    // Bonds du crapaud : giclée au décollage, nuage à l'atterrissage
    bond: { depart: ['petiteGiclee', 'gicleeCourte'], fin: ['volute', 'derapage'] },
    // Coups des gardiens : frappe au sol du golem (nuage au centre, couronne
    // autour) ; balayage (giclée devant)
    frappe: { centre: ['nuage'], couronne: ['derapage', 'volute', 'giclee'] },
    balayage: { devant: ['giclee', 'gicleeCourte', 'derapage'] },
  },

  // Effets des coups (« Hit animations » de Viktor Hahn, CC-BY 4.0 :
  // public/sprites/effets/). Planches d'images blanches de `case` px ; le coup
  // est teinté de la couleur de l'arme s'il n'est pas blanc, et agrandi pour
  // que `portee` (en px, depuis `origine`) corresponde à la portée de l'arme.
  effets: {
    coup: { planche: '/sprites/effets/coup.png', case: 64, colonnes: 11, images: 11, origine: [22, 32], portee: 34 },
    impact: { planche: '/sprites/effets/impact.png', case: 64, colonnes: 5, images: 4 },
    // Coup de lance (hit01 couché dans trois orientations par
    // scripts/extraire-effets.py) : 10 images côte à côte (de haut en bas pour
    // la verticale) ; `depart` = d'où part le trait (le joueur) ; `echelle` =
    // agrandissement [x, y] par pixel de longueur voulue (le trait mesure 88 px
    // en diagonale, 62 px couché ; couché, il est aussi aminci de √2 pour
    // garder la même épaisseur).
    estoc: {
      images: 10,
      diagonale: { planche: '/sprites/effets/estoc-diagonale.png', l: 64, h: 64, depart: [63, 0], echelle: [1 / 88, 1 / 88] }, // vers le bas-gauche
      horizontale: { planche: '/sprites/effets/estoc-horizontale.png', l: 64, h: 15, depart: [63, 7], echelle: [1 / 62, 1 / 124] }, // vers la gauche
      verticale: { planche: '/sprites/effets/estoc-verticale.png', l: 15, h: 64, depart: [7, 63], echelle: [1 / 124, 1 / 62] }, // vers le haut
    },
    // Tir / Rafale : comète (blast02 du pack « Hit animations », blanche, teintée
    // à la couleur de l'arme), tête vers la droite ; `depart` : images du
    // lancer, `vol` : images jouées en boucle ; `tete` : point qui suit le tir.
    comete: { planche: '/sprites/effets/comete.png', l: 64, h: 32, colonnes: 2, depart: [0, 1, 2, 3], vol: [4, 5], tete: [41, 16], corps: 11 },
    // `corps` (comète, boule d'eau) : diamètre de la tête dans la planche, calé sur la taille de l'arme
    // Orbes / Anneau : boule d'eau (« Water Effect 2 »), vers la droite, traînée à gauche
    bouleEau: { planche: '/sprites/effets/boule-eau.png', case: 64, colonnes: 5, depart: 4, images: 21, fps: 14, centre: [38, 32], corps: 24 },
    // Explosions (Orage, détonateur, bombe) : pack d'explosions CC0 ; `largeur` :
    // diamètre de la boule de feu dans la planche, calé sur le rayon de l'explosion
    explosion: { planche: '/sprites/effets/explosion.png', case: 64, images: 8, fps: 18, largeur: 46 },
    explosionGrande: { planche: '/sprites/effets/explosion-grande.png', case: 128, images: 12, fps: 16, largeur: 56, des: 90 },
    // Aura / Halo : braises qui montent dans le cercle (par seconde, pour un rayon de 100)
    braises: { parSeconde: 22 },
  },

  // Bonus Joker (src/jeu/poker.js) : noms des combinaisons et ce qu'elles font.
  // Cartes : « Pixelated Deck », paquet sombre (public/sprites/cartes/).
  poker: {
    noms: { carte: 'Carte haute', paire: 'Paire', doublePaire: 'Double paire', brelan: 'Brelan', quinte: 'Quinte', couleur: 'Couleur', full: 'Full', carre: 'Carré', quinteFlush: 'Quinte flush', quinteRoyale: 'Quinte flush royale' },
    effets: {
      carte: 'Quelques pièces',
      paire: 'Dégâts ×2 pendant 3 s',
      doublePaire: 'Grande onde de choc',
      brelan: 'Trois éclairs',
      quinte: 'La foudre s’abat',
      couleur: ['Tout gèle', 'Soin', 'Dégâts doublés', 'Pluie d’or'], // ♣ ♥ ♠ ♦
      full: 'Gel et explosion',
      carre: 'Quatre explosions',
      quinteFlush: 'L’écran est nettoyé',
      quinteRoyale: 'Nettoyage et coffre légendaire',
    },
    saveurs: { pique: { nom: 'Couleur de pique', desc: 'Dégâts doublés' }, paire: { nom: 'Paire', desc: 'Dégâts doublés' } },
    // Petite carte au sol : couleur du symbole (♣ ♥ ♠ ♦), comme le paquet sombre
    symboles: ['#e8eef2', '#f0c050', '#e8eef2', '#f0c050'],
  },

  // Familles d'armes (src/jeu/familles.js) : nom, couleur, emblème. « foudre »
  // et « braise » sont aussi les sources des arcs et des brûlures (dégâts).
  familles: {
    acier: { nom: 'Acier', couleur: '#c9d3e0', image: ico('lingot-fer') },
    foudre: { nom: 'Foudre', couleur: '#7fdcec', image: ico('orbe-electrique') },
    eau: { nom: 'Eau', couleur: '#5aa7f5', image: ico('goutte-eau') },
    braise: { nom: 'Braise', couleur: '#f2814a', image: ico('feu-de-camp') },
  },

  armes: {
    poing: { nom: 'Coup de poing', icone: '✊', image: ico('poing'), couleur: '#ffffff' },
    fracas: { nom: 'Fracas', icone: '✊', image: ico('poing'), couleur: '#ffb347' },
    tir: { nom: 'Tir', icone: '●', image: ico('orbe-rouge'), couleur: '#ff8fab' },
    rafale: { nom: 'Rafale', icone: '≡', image: ico('orbe-rouge-eclats'), couleur: '#ff5d87' },
    orbes: { nom: 'Orbes', icone: '◎', image: ico('sphere-bleue'), couleur: '#86bdf7' },
    anneau: { nom: 'Anneau', icone: '❂', image: ico('sphere-bleue-etincelles'), couleur: '#4f98f0' },
    aura: { nom: 'Aura', icone: '◌', image: ico('astre-dore'), couleur: '#ffd36e' },
    halo: { nom: 'Halo', icone: '☼', image: ico('astre-dore'), couleur: '#ffbe2e' },
    rayon: { nom: 'Lance', icone: '↗', image: ico('lance'), couleur: '#dcecff' },
    faisceau: { nom: 'Lances croisées', icone: '✚', image: ico('lance'), couleur: '#8fe0ff' },
    boomerang: { nom: 'Os', icone: '↺', image: ico('os'), couleur: '#f7a479' },
    tourbillon: { nom: 'Tourbillon', icone: '✺', image: ico('os'), couleur: '#f2814a' },
    eclair: { nom: 'Éclair', icone: 'ϟ', image: ico('eclair'), couleur: '#7fdcec' },
    orage: { nom: 'Orage', icone: '☈', image: ico('orage'), couleur: '#3fc6e0' },
    // Bouclier : sprite de « weapons_and_tools » (Beast Pixels, CC BY 4.0), scripts/extraire-poker-bouclier.py
    pavois: { nom: 'Bouclier', icone: '⛨', image: ico('bouclier-rond'), sprite: '/sprites/objets/bouclier.png', couleur: '#9fc3ee' },
    egide: { nom: 'Égide', icone: '⛨', image: ico('egide-vitrail'), sprite: '/sprites/objets/egide.png', couleur: '#c9b8ff' },
    flaque: { nom: 'Flaque', icone: '◍', image: ico('flaque'), couleur: '#6fb8f0' },
    maree: { nom: 'Marée', icone: '≈', image: ico('maree'), couleur: '#4a90e0' },
    // Armes du 2 déc. 2026 : icônes et sprites du pack « 32x32 » (scripts/importer-icones-armes.py).
    // `projectile` : image dessinée pour chaque projectile (tournée dans le sens du vol).
    hache: { nom: 'Hache', icone: '⚒', image: ico('hache'), projectile: '/sprites/projectiles/hache.png', couleur: '#d9c7a8' },
    moisson: { nom: 'Moisson', icone: '⚒', image: ico('haches-croisees'), projectile: '/sprites/projectiles/hache.png', couleur: '#e0a860' },
    eclats: { nom: 'Éclats', icone: '✧', image: ico('eclat-cristal'), projectile: '/sprites/projectiles/eclat.png', couleur: '#8f9cff' },
    lames: { nom: 'Pluie d’éclats', icone: '✧', image: ico('eclat-cristal'), projectile: '/sprites/projectiles/eclat.png', couleur: '#b4a8ff' },
    grenade: { nom: 'Grenade', icone: '✹', image: ico('bombe-rouge'), projectile: '/sprites/projectiles/bombe.png', couleur: '#ff6a5a' },
    poudriere: { nom: 'Poudrière', icone: '✹', image: ico('caisse-explosifs'), projectile: '/sprites/projectiles/bombe.png', couleur: '#ff8a3d' },
    baguette: { nom: 'Baguette', icone: '✦', image: ico('baguette'), couleur: '#f5d96a' },
    sceptre: { nom: 'Sceptre', icone: '✦', image: ico('sceptre'), couleur: '#c6e85a' },
  },

  bonus: {
    puissance: { nom: 'Puissance', icone: '✦', image: ico('epee-ornee'), couleur: '#e0606e' },
    cadence: { nom: 'Cadence', icone: '»', image: ico('chronometre'), couleur: '#e09a50' },
    zone: { nom: 'Zone', icone: '◯', image: ico('cible'), couleur: '#f0d070' },
    duree: { nom: 'Durée', icone: '◔', image: ico('sablier'), couleur: '#d8c9a0' },
    multiplicite: { nom: 'Multiplicité', icone: '⁂', image: ico('tas-de-perles'), couleur: '#c0a0e8' },
    emplacement: { nom: 'Râtelier', icone: '⚔', image: ico('epees-croisees'), couleur: '#b8a2d8' },
    vitesse: { nom: 'Vitesse', icone: '➜', image: ico('botte'), couleur: '#a8c8e8' },
    vitalite: { nom: 'Vitalité', icone: '♥', image: ico('coeur-gros'), couleur: '#ff9ab8' },
    regeneration: { nom: 'Régénération', icone: '✚', image: ico('pansement'), couleur: '#7fd37f' },
    aimant: { nom: 'Aimant', icone: '∪', image: ico('aimant'), couleur: '#ff6a7e' },
    armure: { nom: 'Armure', icone: '◆', image: ico('armure-acier'), couleur: '#c8c8d8' },
    chance: { nom: 'Chance', icone: '★', image: ico('des'), couleur: '#7fd37f' },
    croissance: { nom: 'Croissance', icone: '↑', image: ico('pousse'), couleur: '#d8e0f0' },
    malediction: { nom: 'Malédiction', icone: '☠', image: ico('crane-maudit'), couleur: '#9070c0' },
  },

  // Objets (legendaires) : tous les ids de LEGENDAIRES (src/jeu/legendaires.js).
  legendaires: {
    // Communes
    mouton: { nom: 'Mouton de poussière', icone: '☁', image: ico('tas-de-poussiere'), couleur: '#a89cb0' },
    gland: { nom: 'Gland', icone: '🌰', image: ico('gland'), couleur: '#a89cb0' },
    miel: { nom: 'Pot de miel', icone: '🍯', image: ico('pot-de-miel'), couleur: '#a89cb0' },
    plumeAzur: { nom: 'Plume azur', icone: '🪶', image: ico('plume-azur'), couleur: '#a89cb0' },
    ressort: { nom: 'Ressort', icone: '🌀', image: ico('ressort'), couleur: '#a89cb0' },
    fromage: { nom: 'Fromage', icone: '🧀', image: ico('fromage'), couleur: '#a89cb0' },
    lingot: { nom: 'Lingot', icone: '🧱', image: ico('lingot-or'), couleur: '#a89cb0' },
    epeeGarde: { nom: 'Épée de garde', icone: '⚔', image: ico('epee-garde-1'), images: [ico('epee-garde-1'), ico('epee-garde-2'), ico('epee-garde-3'), ico('epee-garde-4')], couleur: '#a89cb0' },
    premierSang: { nom: 'Premier sang', icone: '1️⃣', image: ico('chiffre-1'), couleur: '#a89cb0' },
    bandage: { nom: 'Bandage', icone: '🩹', image: ico('bandage-croix'), couleur: '#a89cb0' },
    clous: { nom: 'Clous', icone: '🔩', image: ico('clous'), couleur: '#a89cb0' },
    galet: { nom: 'Galet', icone: '🪨', image: ico('galet'), couleur: '#a89cb0' },
    amanite: { nom: 'Amanite', icone: '🍄', image: ico('amanite'), couleur: '#a89cb0' },
    boucle: { nom: 'Boucle de ceinture', icone: '🔗', image: ico('boucle-ceinture'), couleur: '#a89cb0' },
    bobine: { nom: 'Bobine', icone: '🔌', image: ico('bobine'), couleur: '#a89cb0' },
    gourde: { nom: 'Gourde', icone: '💧', image: ico('gourde'), couleur: '#a89cb0' },
    brindilles: { nom: 'Brindilles', icone: '🪵', image: ico('brindilles'), couleur: '#a89cb0' },
    coquillage: { nom: 'Coquillage', icone: '🐚', image: ico('coquillage'), couleur: '#a89cb0' },
    parchemin: { nom: 'Parchemin', icone: '📜', image: ico('parchemin-vierge'), couleur: '#a89cb0' },
    lettre: { nom: 'Lettre', icone: '✉', image: ico('lettre'), couleur: '#a89cb0' },
    bouton: { nom: 'Bouton', icone: '🔘', image: ico('bouton'), couleur: '#a89cb0' },
    toile: { nom: 'Toile', icone: '🕸', image: ico('toile'), couleur: '#a89cb0' },
    trefleCarte: { nom: 'Carte de trèfle', icone: '♣', image: ico('carte-trefle'), couleur: '#a89cb0' },
    carreauCarte: { nom: 'Carte de carreau', icone: '♦', image: ico('carte-carreau'), couleur: '#a89cb0' },
    piqueCarte: { nom: 'Carte de pique', icone: '♠', image: ico('carte-pique'), couleur: '#a89cb0' },
    coeurCarte: { nom: 'Carte de cœur', icone: '♥', image: ico('coeur'), couleur: '#a89cb0' },

    // Rares
    collier: { nom: 'Collier de crocs', icone: '🦷', image: ico('collier-crocs'), couleur: '#4f8cf0' },
    adrenaline: { nom: 'Adrénaline', icone: '💉', image: ico('seringue'), couleur: '#4f8cf0' },
    cleArgent: { nom: 'Clé d\'argent', icone: '🔑', image: ico('cle-argent'), couleur: '#4f8cf0' },
    trousseau: { nom: 'Trousseau', icone: '🔑', image: ico('trousseau'), couleur: '#4f8cf0' },
    anneauRubis: { nom: 'Anneaux de rubis', icone: '💍', image: ico('anneau-rubis'), couleur: '#4f8cf0' },
    givreDash: { nom: 'Givre du dash', icone: '❄', image: ico('eclat-givre'), couleur: '#4f8cf0' },
    rouage: { nom: 'Rouage', icone: '⚙', image: ico('rouage'), couleur: '#4f8cf0' },
    amethyste: { nom: 'Améthyste', icone: '💜', image: ico('amulette-amethyste'), couleur: '#4f8cf0' },
    saphirs: { nom: 'Saphirs', icone: '💎', image: ico('saphirs'), couleur: '#4f8cf0' },
    braiseRouge: { nom: 'Braise rouge', icone: '🔥', image: ico('cristal-braise'), couleur: '#4f8cf0' },
    loupe: { nom: 'Loupe', icone: '🔍', image: ico('loupe'), couleur: '#4f8cf0' },
    trophee: { nom: 'Trophée', icone: '🏆', image: ico('trophee'), couleur: '#4f8cf0' },
    lanterne: { nom: 'Lanterne', icone: '🏮', image: ico('lanterne'), couleur: '#4f8cf0' },
    longueVue: { nom: 'Longue-vue', icone: '🔭', image: ico('longue-vue'), couleur: '#4f8cf0' },
    corne: { nom: 'Corne', icone: '📯', image: ico('corne'), couleur: '#4f8cf0' },
    gong: { nom: 'Gong', icone: '🔔', image: ico('gong'), couleur: '#4f8cf0' },
    gelee: { nom: 'Gelée', icone: '🟢', image: ico('gelee'), couleur: '#4f8cf0' },
    deux: { nom: 'Deux', icone: '2️⃣', image: ico('chiffre-2'), couleur: '#4f8cf0' },
    tarot: { nom: 'Tarot', icone: '🃏', image: ico('carte-tarot'), couleur: '#4f8cf0' },
    trousse: { nom: 'Trousse', icone: '⛑', image: ico('croix-medicale'), couleur: '#4f8cf0' },
    givre: { nom: 'Givre', icone: '❄', image: ico('flocon'), couleur: '#4f8cf0' },
    tresor: { nom: 'Trésor', icone: '◈', image: ico('coffre-tresor'), couleur: '#4f8cf0' },

    // Épiques
    masques: { nom: 'Masques', icone: '🎭', image: ico('masques'), couleur: '#b070f0' },
    grimoire: { nom: 'Grimoire', icone: '📖', image: ico('grimoire'), couleur: '#b070f0' },
    flechesFuyard: { nom: 'Flèches fuyard', icone: '🏹', image: ico('pointe-fleche'), couleur: '#b070f0' },
    prisme: { nom: 'Prisme', icone: '🔮', image: ico('prisme'), couleur: '#b070f0' },
    comete: { nom: 'Comète', icone: '☄', image: ico('comete'), couleur: '#b070f0' },
    rose: { nom: 'Rose', icone: '🌹', image: ico('rose'), couleur: '#b070f0' },
    vampire: { nom: 'Vampire', icone: '❣', image: ico('croc-sanglant'), couleur: '#b070f0' },
    echine: { nom: 'Échine', icone: '🦴', image: ico('echine'), couleur: '#b070f0' },
    diamant: { nom: 'Diamant', icone: '💠', image: ico('diamant'), couleur: '#b070f0' },
    obsidienne: { nom: 'Obsidienne', icone: '⬛', image: ico('obsidienne'), couleur: '#b070f0' },
    dix: { nom: 'Dix', icone: '1️⃣0️⃣', image: ico('chiffre-10'), couleur: '#b070f0' },
    cinq: { nom: 'Cinq', icone: '5️⃣', image: ico('chiffre-5'), couleur: '#b070f0' },
    coeurRubis: { nom: 'Cœur de rubis', icone: '❤', image: ico('coeur-rubis'), couleur: '#b070f0' },
    fanion: { nom: 'Fanion', icone: '🚩', image: ico('fanion'), couleur: '#b070f0' },
    globe: { nom: 'Globe', icone: '🌐', image: ico('globe'), couleur: '#b070f0' },
    lanterneAmes: { nom: 'Lanterne des âmes', icone: '🕯', image: ico('lanterne-ames'), couleur: '#b070f0' },
    fievre: { nom: 'Fièvre', icone: '♨', image: ico('oeil-fievreux'), couleur: '#b070f0' },
    detonateur: { nom: 'Détonateur', icone: '✺', image: ico('bombe'), couleur: '#b070f0' },
    chaine: { nom: 'Arc électrique', icone: '↯', image: ico('arc-electrique'), couleur: '#b070f0' },
    trefle: { nom: 'Trèfle d\'or', icone: '♣', image: ico('trefle-dore'), couleur: '#b070f0' },

    // Légendaires
    renaissance: { nom: 'Seconde vie', icone: '❀', image: ico('ankh'), couleur: '#f0a020' },
    coupFatal: { nom: 'Coup fatal', icone: '✸', image: ico('dague'), couleur: '#f0a020' },
    bouclier: { nom: 'Bouclier', icone: '⬡', image: ico('bouclier-dore'), couleur: '#f0a020' },
    couronne: { nom: 'Couronne', icone: '♛', image: ico('couronne'), couleur: '#f0a020' },
    pendule: { nom: 'Pendule', icone: '◷', image: ico('montre-gousset'), couleur: '#f0a020' },
    joker: { nom: 'Poker', icone: '🃏', image: ico('carte-coeur'), couleur: '#f0a020' },
    cleTresorier: { nom: 'Clé du trésorier', icone: '🔑', image: ico('cle-doree'), couleur: '#f0a020' },
    bracelet: { nom: 'Bracelet', icone: '⏱', image: ico('bracelet-temps'), couleur: '#f0a020' },
    supernova: { nom: 'Supernova', icone: '☀', image: ico('supernova'), couleur: '#f0a020' },
    vortex: { nom: 'Vortex', icone: '🌪', image: ico('vortex'), couleur: '#f0a020' },
    pandore: { nom: 'Boîte de Pandore', icone: '📦', image: ico('boite-pandore'), couleur: '#f0a020' },
    jouvence: { nom: 'Jouvence', icone: '💫', image: ico('jouvence'), couleur: '#f0a020' },
    rayonCeleste: { nom: 'Rayon céleste', icone: '☀', image: ico('rayon-celeste'), couleur: '#f0a020' },

    // Maudits
    craneJumeau: { nom: 'Crâne jumeau', icone: '💀', image: ico('amulette-maudite'), couleur: '#e0506e' },
    pacte: { nom: 'Pacte d\'os', icone: '☠', image: ico('crane-pacte'), couleur: '#e0506e' },
    masqueBrise: { nom: 'Masque brisé', icone: '🎭', image: ico('masque-brise'), couleur: '#e0506e' },
    bandelettes: { nom: 'Bandelettes', icone: '🩹', image: ico('bandelettes'), couleur: '#e0506e' },
    estomac: { nom: 'Estomac', icone: '🤢', image: ico('estomac'), couleur: '#e0506e' },
  },

  categories: { arme: 'Tirage d’armes', bonus: 'Tirage de bonus', legendaire: 'Objets légendaires', extra: 'Au-delà du maximum' },

  raretes: {
    commune: { nom: 'Commune', couleur: '#a89cb0' },
    rare: { nom: 'Rare', couleur: '#4f8cf0' },
    epique: { nom: 'Épique', couleur: '#b070f0' },
    legendaire: { nom: 'Légendaire', couleur: '#f0a020' },
    maudite: { nom: 'Maudit', couleur: '#e0506e' },
  },

  // Améliorations au-delà du maximum
  extras: {
    degats: { nom: 'Toujours plus fort', icone: '✦', image: ico('epee-ornee'), couleur: '#e0606e', texte: '+4 % de dégâts, sans limite' },
    pv: { nom: 'Toujours plus solide', icone: '♥', image: ico('coeur-gros'), couleur: '#ff9ab8', texte: '+10 PV max, sans limite' },
    or: { nom: 'Petite fortune', icone: '◉', image: ico('pile-de-pieces'), couleur: '#f2c14e', texte: '+25 pièces' },
  },
  soin: { nom: 'Reprendre des forces', icone: '♥', image: ico('potion-rouge'), couleur: '#e0405e' },
  piece: { icone: '◉', image: ico('pile-de-pieces'), couleur: '#f2c14e' },

  boutique: {
    puissance: { nom: 'Puissance', icone: '✦', image: ico('epee-ornee') },
    vitalite: { nom: 'Vitalité', icone: '♥', image: ico('coeur-gros') },
    armure: { nom: 'Armure', icone: '◆', image: ico('casque') },
    recuperation: { nom: 'Récupération', icone: '✚', image: ico('fiole-verte') },
    vitesse: { nom: 'Vitesse', icone: '➜', image: ico('botte') },
    aimant: { nom: 'Aimant', icone: '∪', image: ico('aimant') },
    chance: { nom: 'Chance', icone: '★', image: ico('des') },
    croissance: { nom: 'Croissance', icone: '↑', image: ico('pousse') },
    avidite: { nom: 'Avidité', icone: '◉', image: ico('bourse') },
    tiret: { nom: 'Dash', icone: '»', image: ico('plume') },
    relance: { nom: 'Relances', icone: '↻', image: ico('point-interrogation') },
    bannissement: { nom: 'Bannissements', icone: '⊘', image: ico('avis-de-recherche') },
  },

  // Pots à casser (« Breakable Pots » de Seliel the Shaper, public/sprites/pots/).
  // Chaque planche : 3 lignes de 32 px (petit pot, amphore, grand pot) de 4
  // images (pot entier, éclatement, éclats en l'air, débris au sol). Chaque pot
  // tire une forme et une couleur ; `couleur`/`clair` servent aux éclats.
  // Autres couleurs disponibles : blanc.png, gris.png (vert-de-gris).
  cassable: {
    nom: 'Pot',
    taille: 32,
    ancre: [16, 30], // milieu du pot, ligne de son ombre
    planches: [
      { image: '/sprites/pots/rouge.png', couleur: '#a85d5b', clair: '#dc867e' },
      { image: '/sprites/pots/ocre.png', couleur: '#9d7350', clair: '#cca76c' },
    ],
    debris: 2.5, // secondes au sol avant de s'effacer
  },
  sanctuaires: {
    charge: { icone: '✦', image: ico('sanctuaire-charge'), couleur: '#4fc4a8', contour: '#123b33' },
    dore: { icone: '★', image: ico('etoile-detouree'), couleur: '#f0c050', contour: '#4a3208' },
    defi: { icone: '☠', image: ico('crane-detoure'), couleur: '#e0506e', contour: '#3d0d1c' },
    // Portail du marchand (src/jeu/monde.js) : bats des ennemis autour pour l'ouvrir.
    portail: { icone: '◉', image: ico('bourse-detouree'), couleur: '#b98cff', contour: '#2a1650' },
  },
  // L'arche du portail (pack « Resurrected RPG », portal-Sheet.png, découpé par
  // scripts/extraire-temple.py) : 17 images de `l` × `h` px. `ancre` : le point
  // de l'image posé sur le centre du portail (au pied de l'anneau, sur les
  // marches : on « entre » dedans) ; `anneau` : le centre de l'anneau et
  // `interieur` le rayon de son ouverture (px de l'image). Images : `ouverture`
  // jouée une fois quand il s'ouvre (à l'envers en `fermeture` s quand il se
  // referme), puis `boucle` (× `accelere` en plus quand on canalise). `rune` :
  // la couleur des runes gravées sur l'anneau (dans l'image) ; elles s'allument
  // en `runeAllumee` pendant la charge, puis s'éteignent avec le temps qui reste.
  // `aspiration` : particules aspirées vers l'anneau, par seconde (en charge × la charge).
  portail: {
    planche: '/sprites/temple/portail.png',
    ombre: '/sprites/temple/portail-ombre.png',
    l: 192,
    h: 128,
    ancre: [96, 84],
    anneau: [96, 46.5],
    interieur: 26,
    ouverture: { images: [1, 2, 3, 4, 5, 6, 7], fps: 10 },
    boucle: { images: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], fps: 8, accelere: 2 },
    fermeture: 0.6,
    rune: [98, 85, 101],
    runeAllumee: '#d9bcff',
    runeVive: '#fff4dc',
    aspiration: { charge: 14, ouvert: 34, canal: 110, couleurs: ['#b98cff', '#d9bcff', '#fff4dc'] },
  },
  // Le marchand (« Old man » de CraftPix, public/sprites/marchand/) : planches
  // d'images de `case` px, regard vers la droite ; `ancre` : ses pieds. Il
  // attend dans sa clairière (src/jeu/marchand.js), tourné vers le joueur.
  marchand: {
    nom: 'Le vieux marchand',
    case: 48,
    ancre: [13, 46],
    repos: { image: '/sprites/marchand/repos.png', images: 4, vitesse: 4.5 },
    // Conversation (src/ui/marchand.js) : son portrait (32 px, affiché ×4).
    // Variante détourée, sans fond : '/sprites/marchand/tete.png'.
    portrait: '/sprites/marchand/portrait.png',
    invite: 'E  Parler',
    repliques: [
      'Ah, un client ! Approche, approche… Regarde donc ce que j’ai aujourd’hui.',
      'Ici, le temps attend. Prends le tien, et jette un œil à mes trésors.',
      'Tout se paie, mon garçon. Même la chance. Vois plutôt…',
      'Ces babioles valent bien quelques pièces, non ? Approche.',
    ],
    merci: 'Excellent choix. Il te servira bien.',
    pasAssez: 'Hé ! Il te manque quelques pièces…',
    vendu: 'Celui-là est à toi, maintenant. Prends-en soin.',
    depart: 'Déjà ? Le portail t’attend. Reviens me voir !',
    rien: 'Plus rien à te vendre, je le crains. Reviens une autre fois.',
  },

  // Écran de transition des portails (src/ui/transition.js) : un ciel de
  // nuages (public/fonds/ciels/<nom>/1.png … n.png, du fond au premier plan)
  // selon l'heure de la partie, calé sur lumiere.cycle (plein jour jusqu'à
  // 8:00, heure dorée vers 14:00, crépuscule vers 19:00, nuit à 24:00).
  // `depuis` : en secondes de partie. Durées en ms ; `glisse` : pixels
  // parcourus par le calque le plus proche (parallaxe).
  transition: {
    dossier: '/fonds/ciels',
    entree: 450,
    tenue: 950,
    sortie: 600,
    glisse: 90,
    ciels: [
      { depuis: 0, nom: 'grand-jour', calques: 4 },
      { depuis: 480, nom: 'jour-pale', calques: 5 },
      { depuis: 720, nom: 'rose', calques: 4 },
      { depuis: 840, nom: 'heure-doree', calques: 6 },
      { depuis: 990, nom: 'couchant', calques: 4 },
      { depuis: 1140, nom: 'violet', calques: 6 },
      { depuis: 1260, nom: 'crepuscule', calques: 4 },
      { depuis: 1380, nom: 'nuit', calques: 4 },
    ],
    titres: { clairiere: 'La clairière du marchand', monde: 'Retour au combat' },
  },

  // Gemmes d'expérience : petite, moyenne, grosse (selon leur valeur). Chacune
  // a sa couleur, son liseré sombre et son reflet, et toutes sont cernées d'un
  // contour noir (`contourGemmes` pixels de U.contourJouable) : comme tout
  // ce qu'on ramasse, elles se détachent du sol.
  gemmes: [
    { couleur: '#4fd1a5', contour: '#0b2e24', reflet: '#c4f7e4' },
    { couleur: '#5b8cf0', contour: '#0f1c44', reflet: '#c6d6ff' },
    { couleur: '#e0507a', contour: '#3d0b1d', reflet: '#ffc0d2' },
  ],
  contourGemmes: 1,
  // Grosse gemme rouge : elle garde l'expérience des gemmes en trop quand le
  // sol est plein (src/jeu/combat.js, deborder). Plus grosse, elle palpite.
  gemmeRouge: { couleur: '#e8242f', contour: '#4a0710', reflet: '#ffb3a8', lumiere: [1, 0.3, 0.25] },
  objets: {
    coeur: '#e0405e',
    aimant: '#d8344c',
    coffre: '#c9913a',
    coffreLegendaire: '#a77be0',
    piece: '#f2c14e',
    pieceContour: '#3d2808',
    bombe: '#3a3446',
    sablier: '#9fd3f0',
    coffreObjet: '#5ce1e6', // coffre à objet (à usage limité) : turquoise, « d'une autre dimension »
  },

  // Coffres au sol : « Treasure Chests » de Seliel the Shaper (public/sprites/
  // coffres/coffres.png, déjà cernés de leur contour). Cases de `case` px ;
  // `types` : [colonne, ligne] du coffre fermé, l'ouvert est sur la ligne
  // d'en dessous. Ramassé, il reste `ouvert` secondes au sol, ouvert, puis s'efface.
  // Autres coffres de la planche : bois cuivré [0, 4] ou argenté [0, 2], tête de
  // mort [3, 0 / 2 / 4], pierre [4, 0 / 2 / 4], bois gris [1, 2], bois blanc [1, 4].
  coffres: {
    planche: '/sprites/coffres/coffres.png',
    case: 32,
    // coffrePayant : le coffre de fer (regles.js, COFFRE_PAYANT)
    types: { petitCoffre: [1, 0], coffre: [0, 0], coffreObjet: [2, 2], coffreLegendaire: [2, 4], coffrePayant: [0, 2] },
    ouvert: 1.2,
  },

  // Objets à usage limité (mécanique : src/jeu/consommables.js), qui flottent
  // devant le joueur. `ancre` : le centre de l'image, autour duquel elle tourne
  // pour viser ; image tournée vers la droite (préparée par scripts/extraire-objets.py,
  // contour de la couleur de celui du chevalier).
  // `echelle` : réduite au chargement (sans flou) ; les plats du pack font 32 px.
  consommables: {
    fusil: { nom: 'Fusil à pompe', desc: '5 coups : une gerbe de plombs dans la direction où tu vas.', image: '/sprites/objets/fusil.png', ancre: [16, 4], couleur: '#ffd36e' },
    // Sucrés : soignent un peu, plus rapide et dash rechargé plus vite pendant 12 s.
    gaufre: { nom: 'Gaufre', image: '/sprites/objets/gaufre.png', ancre: [16, 16], echelle: 0.75, couleur: '#f2c14e' },
    chocolat: { nom: 'Chocolat', image: '/sprites/objets/chocolat.png', ancre: [16, 16], echelle: 0.75, couleur: '#a0603a' },
    confiture: { nom: 'Confiture', image: '/sprites/objets/confiture.png', ancre: [16, 16], echelle: 0.75, couleur: '#e05a7a' },
    brioche: { nom: 'Brioche', image: '/sprites/objets/brioche.png', ancre: [16, 16], echelle: 0.75, couleur: '#e8a860' },
    // Salés : soignent un peu plus, plus résistant et plus de dégâts pendant 12 s.
    raviolis: { nom: 'Raviolis', image: '/sprites/objets/raviolis.png', ancre: [16, 16], echelle: 0.75, couleur: '#f1e6cf' },
    oeuf: { nom: 'Œuf au plat', image: '/sprites/objets/oeuf.png', ancre: [16, 16], echelle: 0.75, couleur: '#ffd36e' },
    poulet: { nom: 'Poulet rôti', image: '/sprites/objets/poulet.png', ancre: [16, 16], echelle: 0.75, couleur: '#d9822b' },
    steak: { nom: 'Steak', image: '/sprites/objets/steak.png', ancre: [16, 16], echelle: 0.75, couleur: '#8a4f45' },
  },
  // Effets passagers de la nourriture, pour le HUD.
  saveurs: {
    sucre: { nom: 'Sucré', desc: 'Plus rapide, dash rechargé plus vite' },
    sale: { nom: 'Salé', desc: 'Plus résistant, plus de dégâts' },
  },

  textes: {
    nuee: 'Une nuée de rats ! Sors du couloir !',
    objet_fusil: 'Un fusil à pompe ! (E pour tirer)',
    objet_gaufre: 'Une gaufre ! (E pour la manger)',
    objet_chocolat: 'Du chocolat ! (E pour le manger)',
    objet_confiture: 'De la confiture ! (E pour la manger)',
    objet_brioche: 'Une brioche ! (E pour la manger)',
    objet_raviolis: 'Des raviolis ! (E pour les manger)',
    objet_oeuf: 'Un œuf au plat ! (E pour le manger)',
    objet_poulet: 'Un poulet rôti ! (E pour le manger)',
    objet_steak: 'Un steak ! (E pour le manger)',
    manger_sucre: 'Sucré : plus vif pendant 12 s !',
    manger_sale: 'Salé : plus fort pendant 12 s !',
    cercle: 'Encerclé !',
    gardien: 'Un gardien approche…',
    crapaud: 'Un crapaud géant approche…',
    golem: 'Le golem se réveille…',
    boss: 'Le boss arrive !',
    gel: 'Tout est figé !',
    sanctuaire: 'Un sanctuaire : reste dedans pour le charger',
    sanctuaireDefi: 'Un autel de défi : à tes risques…',
    defi: 'Défi ! Deux élites arrivent',
    sanctuaireDore: 'Un sanctuaire doré : au moins Épique',
    portail: 'Un portail ! Bats des ennemis autour pour l’ouvrir',
    portailOuvert: 'Le portail du marchand est ouvert : entre !',
    portailFerme: 'Le portail s’est refermé…',
    clairiere: 'La clairière du marchand : le temps s’y est arrêté',
    renaissance: 'Seconde vie !',
    sansFin: 'Mode sans fin : jusqu’où iras-tu ?',
  },
};

// Dong Man est le personnage du joueur décrit plus haut.
UNIVERS.personnages.acier.sprite = UNIVERS.joueur.sprite;
