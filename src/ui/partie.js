// Pendant et après une partie : pause, fin.
import { ARMES } from '../jeu/armes.js';
import { FAMILLES, PALIERS } from '../jeu/familles.js';
import { QUETES } from '../jeu/quetes.js';
import { UNIVERS as U } from '../univers/actif.js';
import { barre, chrono, ico, infoSource, nombre, pastille, pct, pluriel, recompenseTexte, ruban, touche, icone, ui } from './outils.js';

const signe = (x) => `${x >= 0 ? '+' : '−'}${pct(Math.abs(x))}`;

// Ce que vaut le personnage en ce moment (bonus, boutique, objets).
function statsPerso(j) {
  const m = j.mod;
  const lignes = [
    ['PV max', nombre(j.pvMax)],
    ['Dégâts', signe(m.degats - 1)],
    ['Cadence', signe(1 / m.recharge - 1)],
    ['Zone', signe(m.zone - 1)],
    ['Durée et portée', signe(m.duree - 1)],
    ['Projectiles', `+${m.projectiles}`],
    ['Vitesse', signe(m.vitesse - 1)],
    ['Armure', m.armure > 0 ? `−${pct(m.armure)}` : '—'],
    ['Régénération', m.regen > 0 ? `${m.regen.toFixed(2).replace('.', ',')} PV/s` : '—'],
    ['Ramassage', signe(m.aimant / 70 - 1)],
    ['Chance', pct(m.chance)],
    ['Expérience', signe(m.xp - 1)],
    ['Or', signe(m.or - 1)],
  ];
  return `<dl class="da-stats">${lignes.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

// Armes (avec leur part des dégâts), bonus et objets légendaires du joueur.
function equipement(etat) {
  const j = etat.joueur;
  const total = Object.values(etat.stats.degats).reduce((s, v) => s + v, 0) || 1;
  // Part des dégâts de chaque arme (en pourcentage : plus lisible qu'une barre).
  const part = (d) => (d <= 0 ? '0 %' : d / total < 0.005 ? '< 1 %' : `${Math.round((d / total) * 100)} %`);
  const armes = j.armes
    .map((a) => {
      const u = U.armes[a.id];
      return `<li class="${ARMES[a.id].evolution ? 'evolue' : ''}"><span class="da-case">${ico(u)}</span><span class="da-nom">${u.nom}<small>niv. ${a.niveau}</small></span><span class="da-val">${part(etat.stats.degats[a.id] || 0)}</span></li>`;
    })
    .join('');
  const bonus = Object.entries(j.bonus)
    .map(([id, n]) => `<span class="da-case" title="${U.bonus[id].nom}">${ico(U.bonus[id])}<b>${n}</b></span>`)
    .join('');
  const leg = Object.entries(j.legendaires)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `<span class="da-case legendaire" title="${U.legendaires[id].nom}">${ico(U.legendaires[id])}${n > 1 ? `<b>${n}</b>` : ''}</span>`)
    .join('');
  // Familles commencées, en petites cases sur deux colonnes : emblème, paliers
  // (losanges) et effet en bref ; l'effet complet au survol.
  const familles = Object.entries(j.famillesN || {})
    .filter(([, n]) => n > 0)
    .map(([id, n]) => {
      const u = U.familles[id];
      const f = FAMILLES[id];
      const p = j.familles[id];
      const pips = PALIERS.map((s) => `<i class="${n >= s ? 'plein' : ''}"></i>`).join('');
      const bref = p ? f.court(p, f) : `${n} / ${PALIERS[0]}`;
      const complet = p ? f.effet(p, f) : `À ${PALIERS[0]} : ${f.effet(1, f)}`;
      return `<div class="fam${p ? ' active' : ''}" style="--f:${u.couleur}" title="${u.nom} : ${complet}"><span class="fam-embleme">${ico(u)}</span><span class="fam-texte"><span class="fam-nom">${u.nom}<span class="pips">${pips}</span></span><small>${bref}</small></span></div>`;
    })
    .join('');
  return `
    <h3 class="da-inter">Armes</h3><ul class="da-armes">${armes}</ul>
    ${familles ? `<h3 class="da-inter">Familles</h3><div class="da-familles">${familles}</div>` : ''}
    <h3 class="da-inter">Bonus</h3><div class="da-cases">${bonus || '<span class="da-vide">Aucun pour l’instant</span>'}</div>
    ${leg ? `<h3 class="da-inter">Objets légendaires</h3><div class="da-cases">${leg}</div>` : ''}`;
}

// Écran de fin : tout l'équipement de la partie sur une rangée de cases
function equipementFin(j) {
  const armes = j.armes.map((a) => `<span class="da-case${ARMES[a.id].evolution ? ' evolue' : ''}" title="${U.armes[a.id].nom}">${ico(U.armes[a.id])}<b>${a.niveau}</b></span>`).join('');
  const bonus = Object.entries(j.bonus).map(([id, n]) => `<span class="da-case" title="${U.bonus[id].nom}">${ico(U.bonus[id])}<b>${n}</b></span>`).join('');
  const leg = Object.entries(j.legendaires)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `<span class="da-case legendaire" title="${U.legendaires[id].nom}">${ico(U.legendaires[id])}${n > 1 ? `<b>${n}</b>` : ''}</span>`)
    .join('');
  return [armes, bonus, leg].filter(Boolean).join('<span class="fin-sep"></span>');
}

export function creerPartie({ ecrans, son }) {
  // Pause (pièces « Dark Ages UI ») : grand cadre doré ; à gauche les actions
  // et la partie en chiffres, au milieu l'équipement, à droite le personnage.
  // actions : { reprendre, parametres, recommencer, quitter }
  function afficherPause(etat, actions) {
    const j = etat.joueur;
    const or = Math.floor(etat.or);
    const compte = etat.temps >= 20;
    const garde = compte ? `Tu gardes les ${pluriel(or, 'pièce')} ramassées et ce que la partie a fait avancer dans les quêtes.` : 'La partie est trop courte pour compter (moins de 20 secondes).';
    const vie = Math.max(0, j.pv) / j.pvMax;
    const el = ecrans.ouvrir(
      `<div class="da-fenetre pause-da">
        <h2 class="da-titre">Pause</h2>
        <div class="pause-da-corps">
          <div class="pause-da-gauche">
            <nav class="da-menu">
              <button class="da-btn nav" data-cle="reprendre">${icone('jouer')} Reprendre ${touche('Échap')}</button>
              <button class="da-btn nav" data-cle="parametres">${icone('reglages')} Paramètres</button>
              <button class="da-btn nav" data-cle="recommencer">${icone('recommencer')} Recommencer</button>
              <button class="da-btn da-btn-sang nav" data-cle="quitter">${icone('quitter')} Abandonner</button>
            </nav>
            <div class="da-panneau">
              <div class="da-chiffres">
                <div><b>${chrono(etat.temps)}</b>temps</div>
                <div><b>${j.niveau}</b>niveau</div>
                <div><b>${nombre(etat.stats.battus)}</b>battus</div>
                <div><b>${nombre(or)}</b>pièces</div>
              </div>
              <div class="da-vie"><span class="da-jauge"><span style="width:${Math.round(vie * 82) * 2}px"></span></span><span>${nombre(Math.max(0, j.pv))} / ${nombre(j.pvMax)}</span></div>
              <div class="da-reserves"><span>Relances <b>${j.relances}</b></span><span>Bannissements <b>${j.bannissements}</b></span><span>Passes <b>${j.passes}</b></span></div>
            </div>
          </div>
          <div class="da-panneau pause-da-equip">${equipement(etat)}</div>
          <div class="da-panneau pause-da-perso"><h3 class="da-inter">Personnage</h3>${statsPerso(j)}</div>
        </div>
      </div>`,
      { retour: actions.reprendre, focus: '[data-cle=reprendre]' },
    );
    const on = (cle, fn) => el.querySelector(`[data-cle=${cle}]`).addEventListener('click', fn);
    on('reprendre', () => {
      son.action();
      actions.reprendre();
    });
    on('parametres', () => {
      son.action();
      actions.parametres();
    });
    on('recommencer', async () => {
      if (await ecrans.confirmer({ titre: 'Recommencer ?', texte: `Une nouvelle partie commence tout de suite. ${garde}`, oui: 'Recommencer' })) actions.recommencer();
    });
    on('quitter', async () => {
      if (await ecrans.confirmer({ titre: 'Abandonner ?', texte: `Retour au menu principal. ${garde}`, oui: 'Abandonner', danger: true })) actions.quitter();
    });
    ecrans.pret();
  }

  // actions : { rejouer, menu, boutique, continuer } ; continuer : après la victoire (mode sans fin)
  function afficherFin(etat, { rejouer, menu, boutique, continuer, orGagne, quetes, record }) {
    const victoire = etat.fin === 'victoire';
    const j = etat.joueur;
    const { ancien, nouveau } = record;
    const degats = Object.entries(etat.stats.degats).sort((a, b) => b[1] - a[1]);
    const max = degats[0]?.[1] || 1;
    const total = degats.reduce((s, d) => s + d[1], 0) || 1;
    // Depuis quand chaque arme est là (pour ses dégâts par seconde)
    const depuis = {};
    for (const c of etat.stats.chronologie) if (depuis[c.id] === undefined) depuis[c.id] = c.t;
    const lignes = degats
      .map(([id, v]) => {
        const u = infoSource(id);
        const arme = j.armes.find((a) => a.id === id);
        const t = Math.max(1, etat.temps - (depuis[id] ?? 0));
        return `<tr>
          <td>${pastille(u)}</td>
          <td class="t-nom">${u.nom}${arme ? `<small>niv. ${arme.niveau}</small>` : ''}</td>
          <td class="t-barre">${barre(v / max, 'cuivre')}</td>
          <td class="t-num">${nombre(v)}</td>
          <td class="t-num">${Math.round((v / total) * 100)} %</td>
          <td class="t-num">${nombre(v / t)}/s</td>
        </tr>`;
      })
      .join('');
    const reussies = quetes
      .map((id) => QUETES.find((x) => x.id === id))
      .filter(Boolean)
      .map((qd) => `<li>${ui('ico-coche', 'coche')}<span class="q-texte">${qd.texte(U)}</span><span class="q-rec">${recompenseTexte(qd.recompense)}</span></li>`)
      .join('');
    const titre = victoire ? 'Victoire !' : etat.sansFin ? `Tombé à ${chrono(etat.temps)}` : `Tu as tenu ${chrono(etat.temps)}`;
    const sous = victoire ? `${U.ennemis.boss.nom} est tombé. Tu peux continuer : les ennemis ne s’arrêteront plus.` : nouveau ? 'Nouveau record !' : ancien ? `Record : ${chrono(ancien)}` : '';
    const boutons = victoire
      ? `<button class="btn btn-principal nav" data-cle="continuer">${icone('suite')} Continuer sans fin ${touche('Espace')}</button>
         <button class="btn nav" data-cle="menu">${icone('maison')} Terminer</button>`
      : `<button class="btn btn-principal nav" data-cle="rejouer">${icone('recommencer')} Rejouer</button>
         <button class="btn nav" data-cle="boutique">${icone('boutique')} Boutique ${touche('B')}</button>
         <button class="btn nav" data-cle="menu">${icone('maison')} Menu principal ${touche('Échap')}</button>`;
    let fait = false;
    const go = (fn) => {
      if (fait) return;
      fait = true;
      son.action();
      fn();
    };
    const el = ecrans.ouvrir(
      `<div class="ecran-fin ${victoire ? 'victoire' : 'defaite'}">
        ${victoire ? ui('blason-bleu', 'blason') : ''}
        ${ruban(titre, victoire ? 'or' : 'sang', 'ruban-grand')}
        ${sous ? `<p class="sous${nouveau ? ' record' : ''}">${nouveau ? ui('grande-etoile', 'mini') : ''}${sous}</p>` : ''}
        <div class="panneau fin-corps">
          <div class="fiche-chiffres en-ligne">
            ${victoire ? `<div class="chiffre"><b>${chrono(etat.temps)}</b>temps</div>` : ''}
            <div class="chiffre"><b>${j.niveau}</b>niveau</div>
            <div class="chiffre"><b>${nombre(etat.stats.battus)}</b>battus</div>
            <div class="chiffre chiffre-or"><b><i class="ico-piece"></i>+${nombre(orGagne)}</b>pièces</div>
            <div class="chiffre"><b>${etat.stats.combos}</b>combo${etat.stats.combos > 1 ? 's' : ''}</div>
          </div>
          <div class="fin-equipement">${equipementFin(j)}</div>
          ${reussies ? `<h3 class="intertitre">Quêtes réussies</h3><ul class="quetes-reussies">${reussies}</ul>` : ''}
          <h3 class="intertitre">Dégâts infligés</h3>
          <table class="table-degats"><thead><tr><th></th><th>Source</th><th></th><th class="t-num">Total</th><th class="t-num">Part</th><th class="t-num">Par seconde</th></tr></thead><tbody>${lignes || '<tr><td colspan="6" class="vide">Aucun dégât infligé.</td></tr>'}</tbody></table>
        </div>
        <div class="rang-boutons">${boutons}</div>
      </div>`,
      {
        retour: () => go(menu),
        focus: victoire ? '[data-cle=continuer]' : '[data-cle=rejouer]',
        touches: (code, ev) => {
          if (!victoire && ev.key?.toLowerCase() === 'b') {
            go(boutique);
            return true;
          }
          return false;
        },
      },
    );
    const on = (cle, fn) => el.querySelector(`[data-cle=${cle}]`)?.addEventListener('click', () => go(fn));
    on('continuer', continuer);
    on('rejouer', rejouer);
    on('boutique', boutique);
    on('menu', menu);
    ecrans.pret();
  }

  return { afficherPause, afficherFin };
}
