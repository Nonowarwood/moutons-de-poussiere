// Écran titre et crédits.
import { ARMES } from '../jeu/armes.js';
import { BONUS } from '../jeu/bonus.js';
import { LEGENDAIRES } from '../jeu/legendaires.js';
import { QUETES, debloquesDepuis } from '../jeu/quetes.js';
import { UNIVERS as U } from '../univers/actif.js';
import { touchesDeplacement } from '../parametres.js';
import { boutonRetour, chrono, gabarit, nombre, piece, touche, icone, ui } from './outils.js';

const VERSION = 'v0.4';

// Ce que la collection contient, et ce qui est déjà débloqué.
export function compteCollection(sauvegarde) {
  const debloques = new Set(debloquesDepuis(sauvegarde.quetes));
  const combos = new Set(sauvegarde.totaux?.combos || []);
  const base = Object.keys(ARMES).filter((id) => !ARMES[id].evolution);
  const evolutions = Object.keys(ARMES).filter((id) => ARMES[id].evolution);
  const tous = [...base, ...Object.keys(BONUS), ...Object.keys(LEGENDAIRES)];
  const vus = tous.filter((id) => debloques.has(id)).length + evolutions.filter((id) => combos.has(id) || combos.has(ARMES[id].de)).length;
  return { vus, total: tous.length + evolutions.length };
}

// Forêt de l'écran titre (« Parallax Forest » d'Ansimuz, CC0) : trois calques
// de 272 × 160 agrandis d'un facteur entier pour couvrir l'écran.
const FORET = { l: 272, h: 160 };
const FEUILLES = ['#dc5116', '#913815', '#ea8d39', '#c9783e', '#8c2124'];

// Petits éléments animés, tirés au hasard une fois : feuilles qui tombent et
// grains de lumière qui montent dans le rayon de soleil.
function decor() {
  const r = (a, b) => a + Math.random() * (b - a);
  let feuilles = '';
  for (let i = 0; i < 18; i++) {
    feuilles += `<i class="feuille" style="left:${r(0, 100).toFixed(1)}%;--c:${FEUILLES[i % FEUILLES.length]};--t:${r(9, 16).toFixed(1)}s;--d:-${r(0, 16).toFixed(1)}s;--g:${r(-6, 6).toFixed(1)};--z:${i % 3 ? 1 : 2}"></i>`;
  }
  let grains = '';
  for (let i = 0; i < 14; i++) {
    grains += `<i class="grain" style="left:${r(36, 62).toFixed(1)}%;top:${r(30, 80).toFixed(1)}%;--t:${r(5, 9).toFixed(1)}s;--d:-${r(0, 9).toFixed(1)}s"></i>`;
  }
  return `<div class="foret" aria-hidden="true">
    <div class="calque-foret fond"></div>
    <div class="grains">${grains}</div>
    <div class="calque-foret milieu"></div>
    <div class="feuilles">${feuilles}</div>
    <div class="calque-foret devant"></div>
    <div class="ombre-foret"></div>
  </div>`;
}

export function creerTitre({ ecrans, son }) {
  // Taille d'un pixel de la forêt : le plus petit entier qui couvre l'écran
  // (avec une petite marge pour la parallaxe).
  function ajuster(foret) {
    const s = Math.max(1, Math.ceil(Math.max((window.innerWidth + 16) / FORET.l, (window.innerHeight + 16) / FORET.h)));
    foret.style.setProperty('--s', s);
  }
  window.addEventListener('resize', () => {
    const f = document.querySelector('#ecran .foret');
    if (f) ajuster(f);
  });

  // Parallaxe : les calques suivent un peu la souris, et se balancent tout seuls.
  function animerForet(el) {
    const foret = el.querySelector('.foret');
    ajuster(foret);
    const cible = { x: 0, y: 0 };
    const pos = { x: 0, y: 0 };
    el.addEventListener('mousemove', (e) => {
      cible.x = (e.clientX / window.innerWidth) * 2 - 1;
      cible.y = (e.clientY / window.innerHeight) * 2 - 1;
    });
    const t0 = performance.now();
    ecrans.minuterie(
      setInterval(() => {
        const t = (performance.now() - t0) / 1000;
        pos.x += (cible.x + Math.sin(t * 0.25) * 0.35 - pos.x) * 0.06;
        pos.y += (cible.y + Math.sin(t * 0.18) * 0.2 - pos.y) * 0.06;
        foret.style.setProperty('--mx', pos.x.toFixed(3));
        foret.style.setProperty('--my', pos.y.toFixed(3));
      }, 33),
    );
  }

  function afficherTitre({ actions, sauvegarde, parametres, record }) {
    const col = compteCollection(sauvegarde);
    const [h, g, b, d] = touchesDeplacement(parametres);
    const el = ecrans.ouvrir(
      `<div class="ecran-titre">
        ${decor()}
        <div class="titre-colonne">
          <div class="titre-logo">
            <h1 class="logo">High Horse<br>Dungeon</h1>
            <div class="sous-logo">${ui('losange-or', 'orne')}<h2 class="ruban ruban-sang ruban-petit"><span>Browser Edition</span></h2>${ui('losange-or', 'orne')}</div>
          </div>
          <nav class="menu-principal">
            <button class="btn btn-large btn-principal nav" data-cle="jouer">${icone('jouer')} Jouer</button>
            ${actions.cauchemar ? `<button class="btn nav btn-cauchemar" data-cle="cauchemar" title="Ennemis plus nombreux, plus rapides, plus solides, qui frappent plus fort ; +50 % d’or">${icone('jouer')} Cauchemar</button>` : ''}
            <button class="btn nav" data-cle="boutique">${icone('boutique')} Boutique<span class="compteur">${piece} ${nombre(sauvegarde.or)}</span></button>
            <button class="btn nav" data-cle="quetes">${icone('quetes')} Quêtes<span class="compteur">${sauvegarde.quetes.length}/${QUETES.length}</span></button>
            <button class="btn nav" data-cle="collection">${icone('collection')} Collection<span class="compteur">${col.vus}/${col.total}</span></button>
            <button class="btn nav" data-cle="statistiques">${icone('stats')} Statistiques</button>
            <button class="btn nav" data-cle="parametres">${icone('reglages')} Paramètres</button>
            <button class="btn nav" data-cle="credits">${icone('credits')} Crédits</button>
          </nav>
        </div>
        <div class="titre-pied">
          <span class="pied-record">${record ? `${ui('grande-etoile', 'mini')} Record ${chrono(record)}` : U.but}</span>
          <span class="controles">${touche(h)}${touche(g)}${touche(b)}${touche(d)} bouger · ${touche('Espace')} dash · ${touche('R')} méga-dash (2 charges) · ${touche('E')} objet · ${touche('Échap')} pause</span>
          <span class="version">${VERSION}</span>
        </div>
      </div>`,
      { classe: 'voile-titre', focus: '[data-cle=jouer]' },
    );
    for (const [cle, fn] of Object.entries(actions)) {
      el.querySelector(`[data-cle=${cle}]`)?.addEventListener('click', () => {
        son.action();
        fn();
      });
    }
    animerForet(el);
    ecrans.pret();
  }

  function afficherCredits(retour) {
    const ligne = (quoi, qui) => `<li><span>${quoi}</span><span>${qui}</span></li>`;
    const el = ecrans.ouvrir(
      gabarit({
        titre: 'Crédits',
        sorte: 'pierre',
        classe: 'menu-etroit',
        corps: `
          <p class="credits-intro">${U.nom} est un jeu fait par Noah, avec Claude.</p>
          <h3 class="intertitre">Images</h3>
          <ul class="credits">
            ${ligne('Chevalier', '« FreeKnight » (gratuit)')}
            ${ligne('Pots', '« Breakable Pots », Seliel the Shaper')}
            ${ligne('Coffres', '« Treasure Chests », Seliel the Shaper')}
            ${ligne('Effets des coups', '« Hit animations », Viktor Hahn (CC-BY 4.0)')}
            ${ligne('Explosions, éclaboussures', '« Explosion pack 1 » (CC0)')}
            ${ligne('Orbes d’eau', '« Water Effect 2 »')}
            ${ligne('Icônes (boomerang, flaque, soin, chance, croissance, malédiction)', '« Shikashi’s Fantasy Icons Pack », Matt Firth (CC BY 4.0), d’après game-icons.net')}
            ${ligne('Poussière et fumée', '« Smoke Effect 01 », « Smoke N Dust 03 »')}
            ${ligne('Fusil à pompe', '« Ranitayas Guns Pack »')}
            ${ligne('Nourriture', '« Pixel food », Ghostpixxells')}
            ${ligne('Sol, arbres, buissons, rochers, fleurs', '« Forgotten Memories »')}
            ${ligne('Interface en jeu', '« Stone UI »')}
            ${ligne('Zombie', '« Zombie Pack » (gratuit)')}
            ${ligne('Squelette', '« Skeleton Pack », Phewcumber')}
            ${ligne('Icônes des armes et bonus', '« 496 pixel art icons », 7Soul1 (CC0)')}
            ${ligne('Icône du boomerang', 'Fleurman (CC0)')}
            ${ligne('Menus : boutons, cadres, jauges', '« Pixel UI pack 3 »')}
            ${ligne('Menus : icônes', '« Tiny Wonder UI »')}
            ${ligne('Rubans des titres', '« Retro Pixel Ribbons, Banners and Frames 2 »')}
            ${ligne('Cadres, boutons et jauges des menus', '« Dark Ages UI », Hypnobius (recoloré)')}
            ${ligne('Icônes des menus', '« Lucid » (CC0)')}
            ${ligne('Pointeur', '« Complete UI Book Styles Pack », Crusenho (crusenho.itch.io)')}
            ${ligne('Forêt de l’écran titre', '« Parallax Forest », Ansimuz (CC0)')}
          </ul>
          <h3 class="intertitre">Polices</h3>
          <ul class="credits">
            ${ligne('Fibberish', 'Nathan Scott (CC BY 3.0), accents ajoutés')}
            ${ligne('Jersey 10 (chiffres de dégâts)', 'Google Fonts (SIL OFL)')}
          </ul>
          <h3 class="intertitre">Sons</h3>
          <ul class="credits">${ligne('Tous les sons', 'synthétisés dans le navigateur')}</ul>`,
        pied: boutonRetour(),
      }),
      { retour },
    );
    el.querySelector('.retour').addEventListener('click', retour);
    ecrans.pret();
  }

  return { afficherTitre, afficherCredits };
}
