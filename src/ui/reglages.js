// Écran Paramètres : son, affichage, jeu, sauvegarde.
import { disposition } from '../parametres.js';
import { UNIVERS as U } from '../univers/actif.js';
import { boutonRetour, gabarit, touche, icone, ui } from './outils.js';
import { assetUrl } from '../assets.js';

const CLAVIERS = ['auto', 'azerty', 'qwerty'];
const NOMS_CLAVIER = { auto: 'Automatique', azerty: 'AZERTY', qwerty: 'QWERTY' };
const COULEURS = U.joueur.couleurs || {};
const ARMURES = Object.keys(COULEURS);

export function creerReglages({ ecrans, son }) {
  // actions : { changer(cle, valeur), pleinEcran() → bool, exporter() → texte,
  //             importer(texte) → bool, effacer() }
  function afficherParametres(p, actions, retour) {
    const interrupteur = (oui) => `<span class="interrupteur${oui ? ' oui' : ''}">${ui(oui ? 'inter-oui-or' : 'inter-non', 'inter')}<b>${oui ? 'Oui' : 'Non'}</b></span>`;
    const ligne = (cle, nom, valeur, aide = '') => `<div class="reglage nav" data-cle="${cle}"><span class="r-nom">${nom}${aide ? `<small>${aide}</small>` : ''}</span><span class="r-valeur">${valeur}</span></div>`;
    const curseur = (v) => `<span class="curseur"><span class="r-pas" data-pas="-1">${ui('ico-moins', 'ico-pas')}</span><span class="barre-ui piste"><span class="barre-plein barre-cuivre" style="--p:${v * 100}%"></span></span><span class="r-pas" data-pas="1">${ui('ico-plus', 'ico-pas')}</span><b>${Math.round(v * 100)} %</b></span>`;
    const choix = (v) => `<span class="choix">‹ <b>${NOMS_CLAVIER[v]}${v === 'auto' ? ` (${disposition(p).toUpperCase()})` : ''}</b> ›</span>`;
    const rendus = {
      volume: () => curseur(p.volume),
      muet: () => interrupteur(p.muet),
      pleinEcran: () => interrupteur(!!document.fullscreenElement),
      secousses: () => interrupteur(p.secousses),
      nombres: () => interrupteur(p.nombres),
      lumieres: () => interrupteur(p.lumieres),
      relief: () => interrupteur(p.relief),
      effets: () => interrupteur(p.effets),
      fps: () => interrupteur(p.fps),
      pauseAuto: () => interrupteur(p.pauseAuto),
      clavier: () => choix(p.clavier),
      // Couleur du chevalier : son image de repos, puis le nom
      armure: () => {
        const c = COULEURS[p.armure] || COULEURS[ARMURES[0]];
        return `<span class="choix choix-armure">‹ <img class="apercu-armure" src="${assetUrl(`${c.dossier}/repos/frame_000.png`)}" alt=""><b>${c.nom}</b> ›</span>`;
      },
    };

    const el = ecrans.ouvrir(
      gabarit({
        titre: 'Paramètres',
        sorte: 'pierre',
        classe: 'menu-moyen',
        corps: `<div class="reglages">
          <h3 class="intertitre">${icone('son')} Son</h3>
          ${ligne('volume', 'Volume', rendus.volume())}
          ${ligne('muet', 'Couper le son', rendus.muet(), `touche ${touche('M')} en jeu`)}
          <h3 class="intertitre">${icone('affichage')} Affichage</h3>
          ${ligne('pleinEcran', 'Plein écran', rendus.pleinEcran())}
          ${ligne('secousses', 'Secousses de l’écran', rendus.secousses(), 'sur les coups forts et les explosions')}
          ${ligne('nombres', 'Chiffres de dégâts', rendus.nombres())}
          ${ligne('lumieres', 'Nuit et lumières', rendus.lumieres(), 'la nuit tombe pendant la partie')}
          ${ligne('relief', 'Relief des sprites', rendus.relief(), 'ombres portées, contours et reflets')}
          ${ligne('effets', 'Effets visuels', rendus.effets(), 'lueurs, couleurs et vignette')}
          ${ligne('fps', 'Images par seconde', rendus.fps(), 'en bas de l’écran')}
          ${ARMURES.length > 1 ? ligne('armure', 'Couleur du chevalier', rendus.armure(), 'celle qui se voit le mieux pour toi') : ''}
          <h3 class="intertitre">${icone('manette')} Jeu</h3>
          ${ligne('pauseAuto', 'Pause automatique', rendus.pauseAuto(), 'quand tu quittes la fenêtre')}
          ${ligne('clavier', 'Clavier', rendus.clavier(), 'pour les touches affichées')}
          <h3 class="intertitre">${icone('disquette')} Sauvegarde</h3>
          <p class="aide-sauvegarde">Ta progression est rangée dans ce navigateur. Pour la passer dans un autre, copie-la ici puis colle-la là-bas.</p>
          <div class="rang-boutons gauche">
            <button class="btn nav" data-cle="copier">${icone('copier')} Copier</button>
            <button class="btn nav" data-cle="coller">${icone('coller')} Coller</button>
            <button class="btn btn-sang nav" data-cle="effacer">${icone('effacer')} Tout effacer</button>
          </div>
          <p class="message-sauvegarde" hidden></p>
        </div>`,
        pied: boutonRetour(),
      }),
      { retour },
    );

    const maj = (cle) => {
      const r = el.querySelector(`.reglage[data-cle="${cle}"] .r-valeur`);
      if (r) r.innerHTML = rendus[cle]();
    };
    const changer = (cle, v) => {
      p[cle] = v;
      actions.changer(cle, v);
      maj(cle);
      son.survol();
    };
    const basculer = (cle) => () => changer(cle, !p[cle]);
    const reglerVolume = (pas) => changer('volume', Math.round(Math.max(0, Math.min(1, p.volume + pas * 0.1)) * 10) / 10);
    const regleurs = {
      volume: reglerVolume,
      muet: basculer('muet'),
      secousses: basculer('secousses'),
      nombres: basculer('nombres'),
      lumieres: basculer('lumieres'),
      relief: basculer('relief'),
      effets: basculer('effets'),
      fps: basculer('fps'),
      pauseAuto: basculer('pauseAuto'),
      armure: (pas = 1) => changer('armure', ARMURES[(ARMURES.indexOf(p.armure) + (pas > 0 ? 1 : ARMURES.length - 1)) % ARMURES.length]),
      clavier: (pas = 1) => changer('clavier', CLAVIERS[(CLAVIERS.indexOf(p.clavier) + (pas > 0 ? 1 : CLAVIERS.length - 1)) % CLAVIERS.length]),
      pleinEcran: async () => {
        await actions.pleinEcran();
        setTimeout(() => maj('pleinEcran'), 150);
      },
    };
    el.querySelectorAll('.reglage').forEach((r) => {
      const fn = regleurs[r.dataset.cle];
      // Gauche / droite au clavier
      r._regler = (pas) => fn(pas);
      r.addEventListener('click', (e) => {
        if (r.dataset.cle !== 'volume') return fn(1);
        // Volume : les boutons − / +, ou un clic sur la piste
        const pas = e.target.closest('[data-pas]');
        if (pas) return reglerVolume(Number(pas.dataset.pas));
        const piste = e.target.closest('.piste');
        if (piste) {
          const b = piste.getBoundingClientRect();
          changer('volume', Math.round(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * 10) / 10);
        }
      });
    });

    const message = (t) => {
      const m = el.querySelector('.message-sauvegarde');
      m.hidden = false;
      m.textContent = t;
    };
    el.querySelector('[data-cle=copier]').addEventListener('click', async () => {
      const texte = actions.exporter();
      try {
        await navigator.clipboard.writeText(texte);
        son.action();
        message('Sauvegarde copiée. Colle-la dans l’autre navigateur (Paramètres › Coller).');
      } catch {
        // Presse-papiers refusé : on montre le texte à copier à la main
        ouvrirTexte('Copier la sauvegarde', 'Sélectionne tout le texte et copie-le (⌘C).', texte, null);
      }
    });
    el.querySelector('[data-cle=coller]').addEventListener('click', () => {
      ouvrirTexte('Coller une sauvegarde', 'Colle ici le texte copié depuis l’autre navigateur. Il remplace la progression actuelle.', '', (texte) => {
        if (actions.importer(texte)) {
          son.achat();
          message('Sauvegarde chargée.');
          return true;
        }
        son.refus();
        return false;
      });
    });
    el.querySelector('[data-cle=effacer]').addEventListener('click', async () => {
      const ok = await ecrans.confirmer({
        titre: 'Tout effacer ?',
        texte: 'Pièces, achats, quêtes, records et carnet des parties : tout repart de zéro. Impossible de revenir en arrière.',
        oui: 'Tout effacer',
        danger: true,
      });
      if (ok) {
        actions.effacer();
        message('Progression effacée.');
      }
    });
    el.querySelector('.retour').addEventListener('click', retour);

    // Petite fenêtre avec une zone de texte (copier à la main, ou coller).
    function ouvrirTexte(titre, aide, texte, valider) {
      const m = ecrans.empiler(
        `<div class="panneau panneau-modale large">
          <h2 class="ruban ruban-pierre ruban-petit"><span>${titre}</span></h2>
          <p class="modale-texte">${aide}</p>
          <textarea class="zone-texte" spellcheck="false">${texte.replace(/</g, '&lt;')}</textarea>
          <p class="modale-erreur" hidden>Ce texte n’est pas une sauvegarde du jeu.</p>
          <div class="rang-boutons">
            <button class="btn nav" data-r="fermer">${valider ? 'Annuler' : 'Fermer'}</button>
            ${valider ? '<button class="btn btn-principal nav" data-r="ok">Charger</button>' : ''}
          </div>
        </div>`,
        { retour: () => ecrans.depiler(), focus: '[data-r=fermer]' },
      );
      const zone = m.querySelector('textarea');
      zone.focus();
      zone.select();
      m.querySelector('[data-r=fermer]').addEventListener('click', () => ecrans.depiler());
      m.querySelector('[data-r=ok]')?.addEventListener('click', () => {
        if (valider(zone.value)) ecrans.depiler();
        else m.querySelector('.modale-erreur').hidden = false;
      });
      ecrans.pret();
    }
    ecrans.pret();
  }

  return { afficherParametres };
}
