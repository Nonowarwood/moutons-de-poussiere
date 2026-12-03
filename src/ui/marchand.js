// Conversation avec le marchand (src/jeu/marchand.js), ouverte d'un E dans sa
// clairière. D'abord il parle (son portrait, sa réplique écrite lettre à
// lettre) ; on continue et son étal apparaît : trois objets légendaires posés
// en arc, celui du milieu un peu plus haut, chacun dans sa vitrine (contour
// doré animé, rayons dorés derrière). Il décrit celui qu'on regarde, et on
// l'achète avec l'or de la partie.
import { UNIVERS as U } from '../univers/actif.js';
import { assetUrl } from '../assets.js';
import { paletteRarete, creerPluie } from './pluie.js';
import { ico, infoChoix, nombre, touche } from './outils.js';
import { dessinerRayon } from './rayons.js';

const VITESSE = { parole: 38, objet: 110 }; // lettres par seconde
const RAYONS = { couleur: '#f4c45a', force: 0.3, choisi: 0.6 }; // rayons dorés derrière les vitrines
const DECOMPTE = 0.6; // secondes pour que la bourse descende jusqu'à l'or restant
// La pile de pièces de Noah (public/icones/32x32/pile-de-pieces-detouree.png, ui.css)
const pieceOr = (classe) => `<i class="piece-or ${classe}"></i>`;

export function creerMarchand({ ecrans, son }) {
  const pluie = creerPluie({ ecrans });
  const M = U.marchand;
  const au = (l) => l[Math.floor(Math.random() * l.length)];

  function objet(o, i) {
    const info = infoChoix(o);
    return `<button class="objet-etal nav" data-i="${i}" data-cle="${i}" style="--c:${info.u.couleur || '#ffe08a'};--d:${0.12 + i * 0.16}s">
      <span class="objet-vitrine">
        <canvas class="rayons" width="80" height="80"></canvas>
        <span class="objet-icone"><span class="lueur lueur-orange"></span>${ico(info.u)}</span>
      </span>
      <span class="objet-nom">${info.u.nom}</span>
      <span class="objet-prix"></span>
    </button>`;
  }

  // actions : { acheter(offre) → bool, partir() }
  function afficherMarchand(etat, etal, actions) {
    let parti = false;
    let phase = 'parole'; // puis 'etal'
    let frappe = null; // texte en cours d'écriture
    const el = ecrans.ouvrir(
      `<div class="ecran-marchand">
        <div class="marchand-etal" hidden>${etal.map(objet).join('')}</div>
        <div class="marchand-dialogue nav" data-cle="dialogue">
          <div class="marchand-portrait"><img src="${assetUrl(M.portrait)}" alt=""></div>
          <div class="marchand-parole">
            <div class="marchand-nom">${M.nom}</div>
            <p class="marchand-texte"></p>
            <div class="marchand-suite">${touche('Espace')}<span>▾</span></div>
          </div>
        </div>
        <div class="marchand-pied" hidden><span class="marchand-bourse">${pieceOr('grande')}<b></b></span><button class="btn nav" data-cle="partir">Au revoir ${touche('Échap')}</button></div>
      </div>`,
      {
        classe: 'voile-leger',
        retour: () => partir(),
        surSelection: (sel) => {
          if (phase !== 'etal') return;
          decrire(sel);
          majRayons();
        },
        touches: (code) => {
          const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[code];
          if (n === undefined || phase !== 'etal') return false;
          acheter(n);
          return true;
        },
      },
    );
    const dialogue = el.querySelector('.marchand-dialogue');
    const texte = el.querySelector('.marchand-texte');
    const etalEl = el.querySelector('.marchand-etal');
    const objets = [...el.querySelectorAll('.objet-etal')];
    const bourse = el.querySelector('.marchand-bourse');
    const bourseNb = bourse.querySelector('b');
    let affiche = Math.floor(etat.or); // ce que montre la bourse (elle décompte après un achat)
    let decompte = null;
    bourseNb.textContent = nombre(affiche);
    const rayons = objets.map((b, i) => ({ toile: b.querySelector('.rayons'), couleur: RAYONS.couleur, force: 0, angle: i * 0.7 }));
    // Plus forts derrière l'objet regardé ; plus rien derrière un objet vendu.
    function majRayons() {
      const sel = ecrans.selection();
      rayons.forEach((ry, i) => (ry.force = etal[i].vendu ? 0 : objets[i] === sel ? RAYONS.choisi : RAYONS.force));
    }

    // Écrit le texte lettre à lettre (un petit bruit toutes les 3 lettres en conversation).
    function dire(t, vitesse = VITESSE.objet) {
      if (frappe) clearInterval(frappe.minuterie);
      let n = 0;
      texte.textContent = '';
      dialogue.classList.remove('fini');
      frappe = {
        t,
        minuterie: ecrans.minuterie(
          setInterval(() => {
            n++;
            texte.textContent = t.slice(0, n);
            if (vitesse === VITESSE.parole && n % 3 === 0 && t[n - 1] !== ' ') son.tic(0.7);
            if (n >= t.length) finirPhrase();
          }, 1000 / vitesse),
        ),
      };
    }
    function finirPhrase() {
      if (!frappe) return;
      clearInterval(frappe.minuterie);
      texte.textContent = frappe.t;
      frappe = null;
      dialogue.classList.add('fini');
    }

    // La réplique finie, on continue : l'étal apparaît.
    function continuer() {
      if (phase !== 'parole') return;
      if (frappe) return finirPhrase();
      son.action();
      phase = 'etal';
      dialogue.classList.remove('nav', 'sel');
      dialogue.classList.add('etal-ouvert');
      etalEl.hidden = false;
      el.querySelector('.marchand-pied').hidden = false;
      majObjets();
      pluie.verser({ pieces: 26, gemmes: 18, palettes: [paletteRarete('legendaire'), paletteRarete('epique')], duree: 0.7 });
      const premier = etal.findIndex((o) => !o.vendu && Math.floor(etat.or) >= o.prix);
      ecrans.reselectionner(premier >= 0 ? premier : etal.length ? 0 : 'partir');
      if (etal.length) decrire(ecrans.selection());
      else dire(M.rien);
      majRayons();
      ecrans.minuterie(setInterval(() => rayons.forEach(dessinerRayon), 83));
    }

    // Ce que dit le marchand de l'objet regardé (ou du départ).
    function decrire(sel) {
      if (!sel) return;
      if (sel.dataset.cle === 'partir') return dire(M.depart);
      const o = etal[Number(sel.dataset.i)];
      if (!o) return;
      if (o.vendu) return dire(M.vendu);
      const info = infoChoix(o);
      const manque = o.prix - Math.floor(etat.or);
      dire(`${info.u.nom}. ${info.lignes[0]}. Pour toi : ${nombre(o.prix)} pièces${manque > 0 ? ` (il t’en manque ${nombre(manque)})` : ''}.`);
    }

    // Prix, objets vendus, trop chers ; et l'or qui reste.
    function majObjets() {
      decompter(Math.floor(etat.or));
      objets.forEach((b, i) => {
        const o = etal[i];
        b.classList.toggle('vendu', o.vendu);
        b.classList.toggle('cher', !o.vendu && Math.floor(etat.or) < o.prix);
        b.querySelector('.objet-prix').innerHTML = o.vendu ? 'Vendu' : `${pieceOr('petite')}${nombre(o.prix)}`;
      });
    }

    // La bourse descend par crans jusqu'à la somme restante, la pièce sautille.
    function decompter(cible) {
      if (cible === affiche) return;
      const depart = affiche;
      const debut = performance.now();
      relancer(bourse, 'depense');
      clearInterval(decompte);
      const m = (decompte = ecrans.minuterie(
        setInterval(() => {
          const t = Math.min(1, (performance.now() - debut) / 1000 / DECOMPTE);
          affiche = Math.round(depart + (cible - depart) * t);
          bourseNb.textContent = nombre(affiche);
          if (t >= 1) clearInterval(m);
        }, 50),
      ));
    }
    // Rejoue une animation CSS (classe retirée puis remise).
    function relancer(e, classe) {
      e.classList.remove(classe);
      void e.offsetWidth;
      e.classList.add(classe);
    }

    function acheter(i) {
      const o = etal[i];
      if (!o || parti || phase !== 'etal') return;
      const b = objets[i];
      ecrans.selectionner(b, { bruit: false });
      if (!actions.acheter(o)) {
        son.refus();
        if (!o.vendu) {
          dire(M.pasAssez);
          relancer(bourse, 'manque'); // la bourse rougit : c'est elle qui ne suffit pas
        }
        relancer(b, 'secoue');
        return;
      }
      son.achat();
      majObjets();
      majRayons();
      dire(M.merci);
      pluie.verser({ pieces: 60, gemmes: 30, palettes: [paletteRarete('legendaire'), paletteRarete('epique')], duree: 0.9 });
    }

    function partir() {
      if (parti) return;
      parti = true;
      son.action();
      actions.partir();
    }

    dialogue.addEventListener('click', continuer);
    objets.forEach((b, i) => b.addEventListener('click', () => acheter(i)));
    el.querySelector('[data-cle=partir]').addEventListener('click', partir);
    majObjets();
    ecrans.pret();
    dire(au(M.repliques), VITESSE.parole);
  }

  return { afficherMarchand };
}
