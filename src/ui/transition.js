// Écran de transition au passage d'un portail : un ciel de nuages en calques
// (public/fonds/ciels/, U.transition) choisi selon l'heure de la partie, qui
// glisse en parallaxe. Il couvre l'écran, le voyage se fait dessous (milieu),
// puis il s'efface sur le nouvel endroit (fin).
import { UNIVERS as U } from '../univers/actif.js';
import { assetUrl } from '../assets.js';

// ?heure=20 dans l'adresse force l'heure (comme le rendu de la lumière).
const heureForcee = (() => {
  const h = new URLSearchParams(location.search).get('heure');
  return h === null ? null : Number(h) * 60;
})();

export function cielDeLHeure(temps) {
  const t = heureForcee ?? temps;
  let c = U.transition.ciels[0];
  for (const x of U.transition.ciels) if (t >= x.depuis) c = x;
  return c;
}

// Les calques d'avance, pour qu'ils soient là au premier passage.
export function prechargerCiels() {
  for (const c of U.transition.ciels) for (let i = 1; i <= c.calques; i++) new Image().src = assetUrl(`${U.transition.dossier}/${c.nom}/${i}.png`);
}

export function creerTransition() {
  const T = U.transition;
  let el = null;

  // { temps, titre, milieu(), fin() }
  function jouer({ temps, titre, milieu, fin }) {
    el?.remove();
    const c = cielDeLHeure(temps);
    const total = T.entree + T.tenue + T.sortie;
    el = document.createElement('div');
    el.className = 'transition-ciel';
    el.style.setProperty('--total', `${total}ms`);
    let couches = '';
    for (let i = 1; i <= c.calques; i++) {
      // Les calques proches glissent plus loin : la parallaxe.
      const glisse = Math.round((T.glisse * (i - 1)) / Math.max(1, c.calques - 1));
      couches += `<div class="transition-couche" style="background-image:url('${assetUrl(`${T.dossier}/${c.nom}/${i}.png`)}');--glisse:-${glisse}px"></div>`;
    }
    // Le titre (« La clairière »…) est retiré pour l'instant : Noah veut voir
    // l'écran sans. Pour le remettre : el.innerHTML = couches + le h2 .transition-titre du titre.
    void titre;
    el.innerHTML = couches;
    document.body.append(el);
    // Entrée, tenue, sortie (opacité par paliers : pas de fondu lisse)
    const paliers = 'steps(6, end)';
    const anim = el.animate(
      [
        { opacity: 0, easing: paliers },
        { opacity: 1, offset: T.entree / total },
        { opacity: 1, offset: (T.entree + T.tenue) / total, easing: paliers },
        { opacity: 0 },
      ],
      { duration: total, fill: 'forwards' },
    );
    const moi = el;
    setTimeout(() => moi === el && milieu?.(), T.entree + T.tenue / 2);
    anim.finished.then(() => {
      if (moi !== el) return;
      el.remove();
      el = null;
      fin?.();
    });
  }

  return { jouerTransition: jouer };
}
