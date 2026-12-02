// Réglages du joueur (écran Paramètres), gardés dans ce navigateur.
const CLE = 'moutons-parametres';

export const DEFAUT = {
  volume: 0.8, // 0 à 1
  muet: false,
  secousses: true, // l'écran tremble sur les coups forts
  nombres: true, // chiffres de dégâts
  lumieres: true, // nuit et lumières (WebGL)
  relief: true, // ombres portées, contours teintés et reflets sur les sprites
  effets: true, // bloom, étalonnage des couleurs et vignette (WebGL)
  fps: false, // images par seconde en bas de l'écran
  pauseAuto: true, // pause quand on quitte la fenêtre
  clavier: 'auto', // auto | azerty | qwerty : seulement pour les touches affichées
  armure: 'acier', // couleur du chevalier : une clé de U.joueur.couleurs
};

export function chargerParametres() {
  let p = {};
  try {
    p = JSON.parse(localStorage.getItem(CLE) || '{}') || {};
    // Ancien réglage du son (touche M), avant l'écran Paramètres
    if (p.muet === undefined && localStorage.getItem('moutons-muet') === '1') p.muet = true;
  } catch {
    /* réglages par défaut */
  }
  const r = { ...DEFAUT };
  for (const k of Object.keys(DEFAUT)) if (typeof p[k] === typeof DEFAUT[k]) r[k] = p[k];
  return r;
}

export function enregistrerParametres(p) {
  try {
    localStorage.setItem(CLE, JSON.stringify(p));
  } catch {
    /* pas de stockage : les réglages valent pour cette session */
  }
}

// Disposition du clavier, pour afficher Z Q S D ou W A S D. Le déplacement,
// lui, marche partout (il lit la position physique des touches).
let devinee = null;
export async function devinerClavier() {
  try {
    const carte = await navigator.keyboard?.getLayoutMap?.();
    if (carte) devinee = carte.get('KeyW') === 'z' ? 'azerty' : 'qwerty';
  } catch {
    /* inconnu */
  }
  if (!devinee) devinee = /^fr/i.test(navigator.language || '') ? 'azerty' : 'qwerty';
  return devinee;
}
export const disposition = (p) => (p.clavier === 'auto' ? devinee || 'azerty' : p.clavier);
export const touchesDeplacement = (p) => (disposition(p) === 'azerty' ? ['Z', 'Q', 'S', 'D'] : ['W', 'A', 'S', 'D']);
