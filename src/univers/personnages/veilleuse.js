// « La Veilleuse » : personnage en pixel art dessiné à la main, lettre par lettre.
// Vue de profil, tournée vers la droite (le jeu la retourne pour aller à gauche).
// Chaque lettre est une couleur de la palette, « . » est transparent.
// Le haut du corps (avec la lanterne) et les jambes sont séparés : on compose
// les images d'animation en les assemblant, le haut sautille d'un pixel.

export const VEILLEUSE = {
  largeur: 24,
  hauteur: 32,
  ancre: [12, 31], // point sous les pieds (milieu, bord bas)
  palette: {
    K: '#1b1424', // contour
    H: '#3e2a63', // capuche, ombre
    h: '#5a3f8c', // capuche
    l: '#7c5fb8', // capuche, reflet
    S: '#f3c9a3', // peau
    o: '#ef8f9a', // joues
    s: '#d79c7f', // peau, ombre
    E: '#1b1424', // yeux
    R: '#c7425a', // écharpe
    r: '#8f2b44', // écharpe, ombre
    T: '#2e6a86', // tunique
    t: '#20465c', // tunique, ombre
    C: '#2a1d45', // cape (intérieur)
    B: '#5a3b2b', // bottes
    b: '#80573f', // bottes, reflet
    P: '#3b3346', // pantalon
    M: '#9c8a6a', // lanterne (métal)
    Y: '#ffc94d', // flamme
    y: '#fff4c2', // flamme, cœur
  },
  haut: [
    '........................',
    '........................',
    '..........KKKKKK........',
    '........KKhhhhhhKK......',
    '.......KhhhhllllhhK.....',
    '......KHhhhhhllllhhK....',
    '.....KHHhhhhhhhhhhhK....',
    '....KHHHhhhKKKKKKKhK....',
    '....KHHHhhKSSSSSSSKK....',
    '...KHHHHhKSSSSSSSSSK....',
    '...KHHHHhKSSSESSSESK....',
    '...KHHHHhKSSSESSSESK....',
    '...KHHHHhKsSSSSSSoSK....',
    '....KHHHHKssSSSSSsK.....',
    '....KHHHKRRRRRRRRRK.....',
    '...KrrHKRRrrRRRRRRRK....',
    '..KrrKKTTKRRRRRRRKSSK...',
    '..KrKCKTTTTKKKKKKTSSK...',
    '...KKCKTTTTTTTTTTKMMK...',
    '....KCKtTTTTTTTTKMYYMK..',
    '....KCKtBBBBBBBBKMYyYMK.',
    '....KCKttTTTTTTTKMYYYMK.',
    '....KCKtTTTTTTTTKMYYYMK.',
    '.....KKttTTTTTTKKKMMMK..',
  ],
  jambes: {
    debout: [
      '......KPPPKKPPPK........',
      '......KPPPK.KPPK........',
      '......KPPK..KPPK........',
      '.....KBBBK..KBBBK.......',
      '.....KBbBBK.KBbBBK......',
      '.....KBBBBK.KBBBBK......',
      '......KKKK...KKKK.......',
      '........................',
    ],
    pas: [
      '......KPPPKKPPPK........',
      '.....KPPPK..KPPPK.......',
      '....KPPPK....KPPPK......',
      '...KBBBK......KBBBK.....',
      '...KBbBBK.....KBbBBK....',
      '...KBBBBK.....KBBBBK....',
      '....KKKK.......KKKK.....',
      '........................',
    ],
    passageA: [
      '......KPPPKKPPPK........',
      '......KPPPK.KPPK........',
      '......KPPK..KBBBK.......',
      '.....KBBBK..KBbBBK......',
      '.....KBbBBK.KBBBBK......',
      '.....KBBBBK..KKKK.......',
      '......KKKK..............',
      '........................',
    ],
    passageB: [
      '......KPPPKKPPPK........',
      '......KPPPK.KPPK........',
      '.....KBBBK..KPPK........',
      '.....KBbBBK.KBBBK.......',
      '.....KBBBBK.KBbBBK......',
      '......KKKK..KBBBBK......',
      '............KKKK........',
      '........................',
    ],
  },
  // Images d'animation : jambes + décalage vertical du haut (en pixels) + flamme vive ou non.
  animations: {
    arret: { fps: 2.5, images: [{ jambes: 'debout', dy: 0 }, { jambes: 'debout', dy: 1, flamme: true }] },
    marche: {
      fps: 9,
      images: [
        { jambes: 'pas', dy: 0 },
        { jambes: 'passageA', dy: 1, flamme: true },
        { jambes: 'pas', dy: 0 },
        { jambes: 'passageB', dy: 1, flamme: true },
      ],
    },
    tiret: { fps: 12, images: [{ jambes: 'pas', dy: 0, dx: 1 }] },
  },
};
