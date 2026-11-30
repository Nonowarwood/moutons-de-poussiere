// L'UNIVERS : tout ce qui se voit et se nomme, séparé de la mécanique.
// Pour changer de thème (décor, personnage, ennemis, armes), on écrit un autre
// fichier comme celui-ci et on change l'import dans src/univers/actif.js.
// Ici : le prototype en 16 bits, ambiance donjon gothique.
// Icônes : packs CC0 (7Soul1, Fleurman : public/icones/LICENCE.txt), 34 × 34 pixels.

const ico = (nom) => `/icones/${nom}.png`;

export const UNIVERS = {
  nom: 'High Horse Dungeon',
  sousTitre: 'prototype · donjon 16 bits',
  but: 'Tiens 30 minutes, bats le boss, puis va le plus loin possible.',

  // Le sol : « TopDownFantasy-Forest » repeint en automne (herbe ocre en aplat,
  // terre brun gris) par scripts/sol-automne-teinte.py → public/sprites/sol/
  // foret-automne.png (tuiles de 16 px ; l'original vert : foret.png, mêmes
  // coordonnées), posé par src/rendu/sol.js. Herbe, terre battue là où un bruit
  // doux dépasse `seuil` (taches et chemins d'environ `echelle` tuiles), bordée
  // par les tuiles d'herbe du pack (bloc 3 × 3 `bords`, coins rentrants `creux`),
  // et quelques taches d'herbe sombre (bloc 3 × 3) loin de la terre.
  // Les tuiles à tirer : [colonne, ligne, poids].
  // Essai écarté le 30 nov. (trop chargé) : herbe Mana Seed, sprites/sol/automne.png
  // (scripts/extraire-sol-automne.py ; pleine [0,3], herbes ligne 3-4, terre ligne 5,
  // creux [3,0], `diagonales: false`, pas de taches).
  // Sans `tuiles`, le rendu dessine des dalles de pierre (ancien donjon :
  // { dalle, variantes: [...], joint, reflet, ombre }).
  fond: '#0f0c12',
  sol: {
    tuiles: '/sprites/sol/foret-automne.png',
    taille: 16,
    couleur: '#a88038', // en attendant l'image
    herbe: {
      pleine: [1, 1],
      tuiles: [[1, 1, 40], [5, 0, 1.2], [5, 1, 0.5], [5, 2, 1]], // pleine, petite pousse, touffe, herbe foncée
      bords: [0, 0],
      creux: [3, 0],
    },
    terre: {
      tuiles: [[6, 0, 12], [7, 0, 1.2], [6, 1, 1], [7, 1, 0.5], [6, 2, 1], [7, 2, 1.2]], // nue, cailloux, fissures
      // ~10 % de terre ; `nettoyages` : passes qui changent en terre l'herbe que le pack ne sait pas border
      chemins: { echelle: 9, seuil: 0.76, detail: { poids: 0.15, echelle: 5 }, nettoyages: 10 },
    },
    taches: { bloc: [0, 3], cellule: 12, chance: 0.4, min: 3, max: 5 },
    // Mares (placées et rendues solides par src/jeu/monde.js) : dessinées sur le
    // sol avec les étangs du pack, alignées sur ses tuiles. `bords` : coin haut-
    // gauche du bloc 3 × 3 de berge, en herbe, ou en terre quand il y a de la
    // terre tout près ; `eau` : tuiles du milieu [colonne, ligne, poids] (eau,
    // rides, nénuphar fleuri, feuille) ; `berge` : pixels de berge autour de la
    // partie infranchissable.
    mares: {
      bords: { herbe: [0, 10], terre: [3, 10] },
      eau: [[1, 11, 24], [6, 13, 3], [6, 14, 3], [7, 13, 1.2], [7, 14, 2]],
      berge: 5,
    },
    // Vent dans l'herbe (src/rendu/vent.js) : les touffes du pack ne sont plus
    // figées dans le sol, elles plient à chaque image. `touffes` : [colonne,
    // ligne, poids] des tuiles à brins ; `semis` : chance qu'une case d'herbe
    // pleine reçoive en plus une touffe (légèrement décalée). Forces en pixels.
    vent: {
      touffes: [[5, 0, 1.2], [5, 1, 1]],
      semis: 0.16,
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
  flashCoup: { couleur: '#ffffff', plein: 0.07, reste: 0.5, ecrase: [1.16, 0.86], mort: 0.08, eclat: 0.12, joueur: 0.07, lumiere: { echelle: 2.4, force: 0.9 } },

  // Enchantement du chevalier : plus il tue d'ennemis dans la partie, plus il
  // brille. `paliers` : ennemis battus pour chaque palier (1 à 5), la force
  // monte en douceur entre deux paliers. Dès le 1er : reflet qui glisse en
  // diagonale sur l'armure ; dès le 2e : liseré autour de la silhouette ; dès
  // le 4e : liseré épais et étincelles ; au 5e : le reflet vire à l'or.
  // (Pas de lumière en plus la nuit : la lueur du chevalier reste telle quelle.)
  enchantement: { paliers: [1000, 2500, 5000, 10000, 20000], couleur: '#b77dff', clair: '#e6ccff', or: '#ffd36e' },

  // Feuilles d'automne qui tombent des chênes et des buissons et volent avec
  // les rafales (par seconde et par arbre visible ; plus pendant une rafale).
  feuilles: { parSeconde: 0.6, couleurs: ['#e0802e', '#c8442c', '#f0b440', '#a8452a'], max: 70, sources: { chene: [22, 26, 52], buisson: [14, 8, 20] } }, // [demi-largeur, hauteur min, max] en pixels

  // Mort du chevalier : le monde continue au ralenti (`ralenti`) et se
  // désature pendant `duree` secondes, puis l'écran de fin s'ouvre.
  agonie: { duree: 1.5, ralenti: 0.2, zoom: 0.08 },

  // Gel d'impact : le jeu se fige un instant sur les gros coups (secondes).
  // `repos` : pas de nouveau gel juste après un autre (sinon ça saccade).
  gelImpact: { fatal: 0.06, elite: 0.06, chef: 0.12, coupChef: 0.06, bombe: 0.08, blesse: 0.04, repos: 0.3 },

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
    // Brume au sol, la nuit : nappes de brouillard qui glissent (shader).
    brume: { force: 0.2, couleur: [0.5, 0.58, 0.8], echelle: 130, vitesse: [9, 3.5] },
    // Lucioles, la nuit : points qui dérivent dans l'herbe et s'allument doucement.
    lucioles: { nombre: 3, couleur: '#e6ff9a', lumiere: [0.75, 1, 0.45], rayon: 20, force: 0.8 },
    tir: { rayon: 46, force: 0.7 },
    orbe: { rayon: 52, force: 0.6 },
    zone: { echelle: 1.3, force: 0.45 },
    coup: { rayon: 90, force: 0.5 },
    eclair: { rayon: 170, couleur: [0.65, 0.85, 1], force: 1.8, flash: 0.35 },
    explosion: { echelle: 2.2, couleur: [1, 0.62, 0.3], force: 1.4 },
    gemme: { rayon: 22, couleur: [0.45, 0.9, 1], force: 0.55 },
    sanctuaire: { rayon: 130, force: 0.9 },
    coffre: { rayon: 80, couleur: [1, 0.82, 0.4], force: 0.8 },
  },

  // Décor posé par la mécanique (src/jeu/monde.js : sorte, stade 1 à 3, variante)
  // et dessiné ici : « Seedgrown » de Kestrelworks, en automne
  // (public/sprites/decor/, préparé par scripts/extraire-decor.py). Planches de
  // 3 lignes (stades) × 10 colonnes (variantes), cases de `case` px ; `ancre` =
  // le pied dans la case ; l'ombre est posée au sol à part. `estompe` : devient
  // transparent quand le joueur passe derrière.
  decor: {
    // `vent` : de combien de pixels le haut du feuillage peut pencher (rafales de U.sol.vent)
    chene: { planche: '/sprites/decor/chene-64.png', ombre: '/sprites/decor/chene-64-ombre.png', case: 64, ancre: [32, 61], estompe: true, vent: 2 },
    pin: { planche: '/sprites/decor/pin-64.png', ombre: '/sprites/decor/pin-64-ombre.png', case: 64, ancre: [32, 61], estompe: true, vent: 2 },
    buisson: { planche: '/sprites/decor/buisson-64.png', ombre: '/sprites/decor/buisson-64-ombre.png', case: 64, ancre: [32, 61], vent: 1 },
    rocher: { planche: '/sprites/decor/rocher-64.png', ombre: '/sprites/decor/rocher-64-ombre.png', case: 64, ancre: [32, 61], estompe: true },
    caillou: { planche: '/sprites/decor/rocher-32.png', ombre: '/sprites/decor/rocher-32-ombre.png', case: 32, ancre: [16, 30] },
    buissonnet: { planche: '/sprites/decor/buisson-32.png', ombre: '/sprites/decor/buisson-32-ombre.png', case: 32, ancre: [16, 30], vent: 1 },
  },
  encre: '#120e16',
  texte: '#f1e6cf',

  // Le monde est dessiné en basse résolution : un pixel d'image (héros,
  // ennemis, objets) = un pixel du jeu, qui mesure `pixel` unités du jeu.
  // Valeur héritée du premier chevalier (26 px de haut pour 44 unités) : la
  // changer agrandit ou rétrécit tous les sprites par rapport au monde.
  pixel: 44 / 26,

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
      nom: 'Chevalier d’acier',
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
      desc: 'Des dizaines de rats qui traversent l’écran en ligne droite.',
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
    acier: { nom: 'Acier', couleur: '#c9d3e0', image: ico('A_Armour02') },
    foudre: { nom: 'Foudre', couleur: '#7fdcec', image: ico('S_Thunder01') },
    eau: { nom: 'Eau', couleur: '#5aa7f5', image: ico('S_Water03') },
    braise: { nom: 'Braise', couleur: '#f2814a', image: ico('S_Fire04') },
  },

  armes: {
    poing: { nom: 'Coup de poing', icone: '✊', image: ico('W_Fist004'), couleur: '#ffffff' },
    fracas: { nom: 'Fracas', icone: '✊', image: ico('W_Fist003'), couleur: '#ffb347' },
    tir: { nom: 'Tir', icone: '●', image: ico('tir-orbe'), couleur: '#ff8fab' },
    rafale: { nom: 'Rafale', icone: '≡', image: ico('rafale-orbe'), couleur: '#ff5d87' },
    orbes: { nom: 'Orbes', icone: '◎', image: ico('S_Water07'), couleur: '#86bdf7' },
    anneau: { nom: 'Anneau', icone: '❂', image: ico('S_Magic02'), couleur: '#4f98f0' },
    aura: { nom: 'Aura', icone: '◌', image: ico('S_Light02'), couleur: '#ffd36e' },
    halo: { nom: 'Halo', icone: '☼', image: ico('S_Holy08'), couleur: '#ffbe2e' },
    rayon: { nom: 'Lance', icone: '↗', image: ico('W_Spear001'), couleur: '#dcecff' },
    faisceau: { nom: 'Lances croisées', icone: '✚', image: ico('W_Gold_Spear'), couleur: '#8fe0ff' },
    boomerang: { nom: 'Boomerang', icone: '↺', image: ico('v2/boomerang'), couleur: '#f7a479' },
    tourbillon: { nom: 'Tourbillon', icone: '✺', image: ico('S_Fire04'), couleur: '#f2814a' },
    eclair: { nom: 'Éclair', icone: 'ϟ', image: ico('S_Thunder01'), couleur: '#7fdcec' },
    orage: { nom: 'Orage', icone: '☈', image: ico('S_Thunder02'), couleur: '#3fc6e0' },
    // Bouclier : sprite de « weapons_and_tools » (Beast Pixels, CC BY 4.0), scripts/extraire-poker-bouclier.py
    pavois: { nom: 'Bouclier', icone: '⛨', image: ico('bouclier'), sprite: '/sprites/objets/bouclier.png', couleur: '#9fc3ee' },
    egide: { nom: 'Égide', icone: '⛨', image: ico('egide'), sprite: '/sprites/objets/egide.png', couleur: '#c9b8ff' },
    flaque: { nom: 'Flaque', icone: '◍', image: ico('v2/flaque'), couleur: '#6fb8f0' },
    maree: { nom: 'Marée', icone: '≈', image: ico('S_Water03'), couleur: '#4a90e0' },
  },

  bonus: {
    puissance: { nom: 'Puissance', icone: '✦', image: ico('S_Sword10'), couleur: '#e0606e' },
    cadence: { nom: 'Cadence', icone: '»', image: ico('W_Book06'), couleur: '#e09a50' },
    zone: { nom: 'Zone', icone: '◯', image: ico('S_Light01'), couleur: '#f0d070' },
    duree: { nom: 'Durée', icone: '◔', image: ico('I_Clock'), couleur: '#d8c9a0' },
    multiplicite: { nom: 'Multiplicité', icone: '⁂', image: ico('S_Bow08'), couleur: '#c0a0e8' },
    emplacement: { nom: 'Râtelier', icone: '⚔', image: ico('S_Sword05'), couleur: '#b8a2d8' },
    vitesse: { nom: 'Vitesse', icone: '➜', image: ico('A_Shoes05'), couleur: '#a8c8e8' },
    vitalite: { nom: 'Vitalité', icone: '♥', image: ico('S_Holy01'), couleur: '#ff9ab8' },
    regeneration: { nom: 'Régénération', icone: '✚', image: ico('v2/regeneration'), couleur: '#7fd37f' },
    aimant: { nom: 'Aimant', icone: '∪', image: ico('aimant'), couleur: '#ff6a7e' },
    armure: { nom: 'Armure', icone: '◆', image: ico('A_Armour02'), couleur: '#c8c8d8' },
    chance: { nom: 'Chance', icone: '★', image: ico('v2/chance'), couleur: '#7fd37f' },
    croissance: { nom: 'Croissance', icone: '↑', image: ico('v2/croissance'), couleur: '#d8e0f0' },
    joker: { nom: 'Joker', icone: '🃏', image: ico('joker'), couleur: '#f0c050' },
    malediction: { nom: 'Malédiction', icone: '☠', image: ico('v2/malediction'), couleur: '#9070c0' },
  },

  // Objets légendaires (effets spéciaux)
  legendaires: {
    renaissance: { nom: 'Seconde vie', icone: '❀', image: ico('S_Holy06'), couleur: '#ffd1dc' },
    coupFatal: { nom: 'Coup fatal', icone: '✸', image: ico('S_Sword07'), couleur: '#ff9aa2' },
    detonateur: { nom: 'Détonateur', icone: '✺', image: ico('I_IronBall'), couleur: '#ffb38a' },
    fievre: { nom: 'Fièvre', icone: '♨', image: ico('S_Fire03'), couleur: '#ff8f8f' },
    tresor: { nom: 'Trésor', icone: '◈', image: ico('I_Chest02'), couleur: '#ffe08a' },
    bouclier: { nom: 'Bouclier', icone: '⬡', image: ico('E_Gold01'), couleur: '#bfe3ff' },
    givre: { nom: 'Givre', icone: '❄', image: ico('S_Ice02'), couleur: '#cdeeff' },
    couronne: { nom: 'Couronne', icone: '♛', image: ico('Ac_Medal01'), couleur: '#ffe7a3' },
    chaine: { nom: 'Arc électrique', icone: '↯', image: ico('S_Thunder05'), couleur: '#b9f0ff' },
    vampire: { nom: 'Vampire', icone: '❣', image: ico('I_BatWing'), couleur: '#f7a1b5' },
    trefle: { nom: 'Trèfle d’or', icone: '♣', image: ico('trefle-dore'), couleur: '#f4d58d' },
    pendule: { nom: 'Pendule', icone: '◷', image: ico('Ac_Necklace03'), couleur: '#e0d4ff' },
  },

  categories: { arme: 'Tirage d’armes', bonus: 'Tirage de bonus', legendaire: 'Objets légendaires', extra: 'Au-delà du maximum' },

  raretes: {
    commune: { nom: 'Commune', couleur: '#a89cb0' },
    rare: { nom: 'Rare', couleur: '#4f8cf0' },
    epique: { nom: 'Épique', couleur: '#b070f0' },
    legendaire: { nom: 'Légendaire', couleur: '#f0a020' },
  },

  // Améliorations au-delà du maximum
  extras: {
    degats: { nom: 'Toujours plus fort', icone: '✦', image: ico('S_Sword10'), couleur: '#e0606e', texte: '+4 % de dégâts, sans limite' },
    pv: { nom: 'Toujours plus solide', icone: '♥', image: ico('S_Holy01'), couleur: '#ff9ab8', texte: '+10 PV max, sans limite' },
    or: { nom: 'Petite fortune', icone: '◉', image: ico('I_GoldCoin'), couleur: '#f2c14e', texte: '+25 pièces' },
  },
  soin: { nom: 'Reprendre des forces', icone: '♥', image: ico('P_Red07'), couleur: '#e0405e' },
  piece: { icone: '◉', image: ico('I_GoldCoin'), couleur: '#f2c14e' },

  boutique: {
    puissance: { nom: 'Puissance', icone: '✦', image: ico('S_Sword10') },
    vitalite: { nom: 'Vitalité', icone: '♥', image: ico('S_Holy01') },
    armure: { nom: 'Armure', icone: '◆', image: ico('A_Armour02') },
    recuperation: { nom: 'Récupération', icone: '✚', image: ico('P_Green05') },
    vitesse: { nom: 'Vitesse', icone: '➜', image: ico('A_Shoes05') },
    aimant: { nom: 'Aimant', icone: '∪', image: ico('aimant') },
    chance: { nom: 'Chance', icone: '★', image: ico('v2/chance') },
    croissance: { nom: 'Croissance', icone: '↑', image: ico('v2/croissance') },
    avidite: { nom: 'Avidité', icone: '◉', image: ico('I_GoldCoin') },
    tiret: { nom: 'Dash', icone: '»', image: ico('S_Wind07') },
    relance: { nom: 'Relances', icone: '↻', image: ico('S_Wind03') },
    bannissement: { nom: 'Bannissements', icone: '⊘', image: ico('S_Shadow13') },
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
    charge: { icone: '✦', image: ico('S_Holy02'), couleur: '#4fc4a8', contour: '#123b33' },
    dore: { icone: '★', image: ico('S_Light02'), couleur: '#f0c050', contour: '#4a3208' },
    defi: { icone: '☠', image: ico('E_Bones03'), couleur: '#e0506e', contour: '#3d0d1c' },
  },

  gemmes: [
    { couleur: '#4fd1a5', contour: '#0b2e24', reflet: '#c4f7e4' },
    { couleur: '#5b8cf0', contour: '#0f1c44', reflet: '#c6d6ff' },
    { couleur: '#e0507a', contour: '#3d0b1d', reflet: '#ffc0d2' },
  ],
  objets: {
    coeur: '#e0405e',
    aimant: '#d8344c',
    coffre: '#c9913a',
    coffreContour: '#1a0f06',
    coffreLegendaire: '#a77be0',
    coffreLegendaireContour: '#1a0d33',
    piece: '#f2c14e',
    pieceContour: '#3d2808',
    bombe: '#3a3446',
    sablier: '#9fd3f0',
    coffreObjet: '#5ce1e6', // coffre à objet (à usage limité) : turquoise, « d'une autre dimension »
    coffreObjetContour: '#06201f',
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
    nuee: 'Une nuée de rats arrive !',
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
    renaissance: 'Seconde vie !',
    sansFin: 'Mode sans fin : jusqu’où iras-tu ?',
  },
};

// Le chevalier d'acier est le personnage du joueur décrit plus haut.
UNIVERS.personnages.acier.sprite = UNIVERS.joueur.sprite;
