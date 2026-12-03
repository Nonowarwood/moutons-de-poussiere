// L'interface : affichage en jeu (HUD) et tous les écrans (menus).
import { creerCollection } from './collection.js';
import { creerEcrans } from './ecrans.js';
import { creerHud } from './hud.js';
import { creerMarchand } from './marchand.js';
import { creerTransition, prechargerCiels } from './transition.js';
import { creerPartie } from './partie.js';
import { creerChoixPersonnage } from './personnages.js';
import { creerProgression } from './progression.js';
import { creerReglages } from './reglages.js';
import { creerTirages } from './tirages.js';
import { creerTitre } from './titre.js';
import { UNIVERS as U } from '../univers/actif.js';
import { assetUrl } from '../assets.js';

export function creerInterface({ son }) {
  const ecrans = creerEcrans(document.getElementById('ecran'), son);
  const hud = creerHud();
  // Toutes les icônes d'avance (les rouleaux du coffre les font défiler vite)
  for (const groupe of [U.armes, U.bonus, U.legendaires, U.boutique, U.extras]) for (const u of Object.values(groupe)) if (u.image) new Image().src = assetUrl(u.image);
  prechargerCiels();
  const contexte = { ecrans, son };
  return {
    montrerHud: hud.montrer,
    majHud: hud.majHud,
    majBas: hud.majBas,
    annoncer: hud.annoncer,
    mainJouee: hud.mainJouee,
    annoncerObjet: hud.annoncerObjet,
    annoncerQuete: hud.annoncerQuete,
    ...creerTirages(contexte),
    ...creerMarchand(contexte),
    ...creerTransition(),
    ...creerTitre(contexte),
    ...creerPartie(contexte),
    ...creerProgression(contexte),
    ...creerCollection(contexte),
    ...creerChoixPersonnage(contexte),
    ...creerReglages(contexte),
    cacherEcran: () => ecrans.fermer(),
    ouvert: () => ecrans.ouvert(),
    touche: (code, ev) => ecrans.touche(code, ev),
  };
}
