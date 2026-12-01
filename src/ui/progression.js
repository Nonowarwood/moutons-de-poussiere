// Progression entre les parties : boutique, quêtes, statistiques.
import { ARMES } from '../jeu/armes.js';
import { BOUTIQUE, prix } from '../jeu/boutique.js';
import { NB_CHAPITRES, PAR_CHAPITRE, POUR_OUVRIR, QUETES, chapitreDe, chapitreOuvert } from '../jeu/quetes.js';
import { UNIVERS as U } from '../univers/actif.js';
import { barre, boutonRetour, chrono, compteurOr, duree, etoiles, gabarit, ico, infoSource, nombre, recompenseTexte, icone, ui } from './outils.js';

const ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function creerProgression({ ecrans, son }) {
  // actions : { acheter(id) → bool, rembourser() → pièces rendues, depense() → total dépensé }
  function afficherBoutique(sauvegarde, actions, retour) {
    const el = ecrans.ouvrir(
      gabarit({
        titre: 'Boutique',
        droite: '<span class="or-boutique"></span>',
        classe: 'menu-large',
        corps: `<p class="intro">Les achats valent pour toutes les parties.</p><div class="boutique-grille"></div>`,
        pied: `${boutonRetour()}<button class="btn btn-sang nav" data-cle="rembourser">${icone('rembourser')} Tout rembourser</button>`,
      }),
      { retour },
    );
    const rendre = () => {
      const garder = ecrans.selection()?.dataset.cle;
      const a = sauvegarde.achats;
      el.querySelector('.or-boutique').innerHTML = compteurOr(sauvegarde.or);
      el.querySelector('.boutique-grille').innerHTML = Object.entries(BOUTIQUE)
        .map(([id, d]) => {
          const niv = a[id] || 0;
          const max = niv >= d.max;
          const p = prix(id, a);
          const ok = !max && sauvegarde.or >= p;
          return `<button class="article nav${max ? ' max' : ok ? '' : ' cher'}" data-cle="${id}">
            <span class="pastille grande">${ico(U.boutique[id])}</span>
            <span class="article-texte">
              <span class="nom">${U.boutique[id].nom}</span>
              <span class="effet">${d.effet}</span>
              <span class="article-niveau">${barre(niv / d.max, max ? 'orange' : 'cuivre')}<small>${niv}/${d.max}</small></span>
            </span>
            <span class="prix">${max ? 'Max' : `<i class="ico-piece"></i>${nombre(p)}`}</span>
          </button>`;
        })
        .join('');
      el.querySelectorAll('.article').forEach((b) =>
        b.addEventListener('click', () => {
          if (actions.acheter(b.dataset.cle)) {
            son.achat();
            rendre();
          } else son.refus();
        }),
      );
      el.querySelector('[data-cle=rembourser]').classList.toggle('inactif', actions.depense() <= 0);
      ecrans.reselectionner(garder);
    };
    el.querySelector('.retour').addEventListener('click', retour);
    el.querySelector('[data-cle=rembourser]').addEventListener('click', async () => {
      if (actions.depense() <= 0) return;
      const ok = await ecrans.confirmer({
        titre: 'Tout rembourser ?',
        texte: `Tous les achats sont annulés et tu récupères ${nombre(actions.depense())} pièces, pour les répartir autrement.`,
        oui: 'Rembourser',
        danger: true,
      });
      if (ok) {
        actions.rembourser();
        son.achat();
        rendre();
      }
    });
    rendre();
    ecrans.pret();
  }

  function afficherQuetes(sauvegarde, retour) {
    const faites = new Set(sauvegarde.quetes);
    const ouvert = chapitreOuvert(sauvegarde.quetes);
    const parChapitre = (c) => QUETES.filter((q) => chapitreDe(q) === c);
    const onglets = Array.from({ length: NB_CHAPITRES }, (_, i) => {
      const c = i + 1;
      const n = parChapitre(c).filter((q) => faites.has(q.id)).length;
      const ferme = c > ouvert;
      return `<button class="onglet nav${ferme ? ' ferme' : ''}${n === PAR_CHAPITRE ? ' complet' : ''}" data-cle="ch${c}" data-c="${c}">${ferme ? icone('cadenas') : ''}${ROMAINS[i]}</button>`;
    }).join('');

    const el = ecrans.ouvrir(
      gabarit({
        titre: 'Quêtes',
        droite: `<span class="compteur-quetes">${faites.size}/${QUETES.length}</span>`,
        classe: 'menu-moyen',
        corps: `<div class="onglets">${onglets}</div><div class="chapitre"></div>`,
        pied: boutonRetour(),
      }),
      {
        retour,
        focus: `[data-c="${Math.min(ouvert, NB_CHAPITRES)}"]`,
        // Choisir un onglet (flèches ou souris) affiche le chapitre
        surSelection: (n) => n.dataset.c && montrer(Number(n.dataset.c)),
      },
    );

    function montrer(c) {
      el.querySelectorAll('.onglet').forEach((o) => o.classList.toggle('actif', Number(o.dataset.c) === c));
      const ferme = c > ouvert;
      const liste = parChapitre(c);
      const n = liste.filter((q) => faites.has(q.id)).length;
      const lignes = liste
        .map((q) => {
          const ok = faites.has(q.id);
          const v = Math.min(q.cible, q.mesure(null, sauvegarde.totaux || {}));
          const progres = q.format === 'temps' ? `${chrono(v)} / ${chrono(q.cible)}` : `${nombre(v)} / ${nombre(q.cible)}`;
          return `<li class="quete${ok ? ' faite' : ''}${ferme ? ' verrouillee' : ''}">
            <span class="q-case">${ui(ok ? 'ico-coche' : ferme ? 'ico-interdit' : 'etoile-vide', 'q-ico')}</span>
            <span class="q-texte">${q.texte(U)}${ok ? '' : `<span class="q-progres">${barre(v / q.cible, 'verte')}<small>${progres}</small></span>`}</span>
            <span class="q-rec">${recompenseTexte(q.recompense)}</span>
          </li>`;
        })
        .join('');
      el.querySelector('.chapitre').innerHTML = `
        <div class="chapitre-tete">
          <span class="chapitre-nom">Chapitre ${ROMAINS[c - 1]}</span>
          <span class="chapitre-etoiles">${etoiles(n, PAR_CHAPITRE)}</span>
        </div>
        <p class="chapitre-aide">${ferme ? `S’ouvre quand ${POUR_OUVRIR} quêtes du chapitre ${ROMAINS[c - 2]} sont réussies.` : c < NB_CHAPITRES ? `${POUR_OUVRIR} quêtes réussies ouvrent le chapitre suivant, à la partie d’après.` : 'Le dernier chapitre.'}</p>
        <ul class="liste-quetes">${lignes}</ul>`;
    }
    el.querySelectorAll('.onglet').forEach((o) => o.addEventListener('click', () => montrer(Number(o.dataset.c))));
    el.querySelector('.retour').addEventListener('click', retour);
    montrer(Math.min(ouvert, NB_CHAPITRES));
    ecrans.pret();
  }

  // parties : carnet des dernières parties (localStorage « moutons-parties »)
  function afficherStatistiques(sauvegarde, parties, record, retour) {
    const t = sauvegarde.totaux || {};
    const combos = Object.keys(ARMES).filter((id) => ARMES[id].evolution).length;
    const ligne = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    const fins = { victoire: ['Victoire', 'or'], mort: ['Tombé', 'sang'], abandon: ['Abandon', 'pierre'] };
    const recentes = parties
      .slice(-10)
      .reverse()
      .map((p) => {
        const meilleure = Object.entries(p.degats || {}).sort((a, b) => b[1] - a[1])[0];
        const [fin, sorte] = fins[p.fin] || [p.fin, 'pierre'];
        const date = new Date(p.date);
        return `<tr>
          <td>${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} <small>${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small></td>
          <td><span class="etiquette-fin fin-${sorte}">${fin}${p.sansFin ? ' · sans fin' : ''}</span></td>
          <td class="t-num">${chrono(p.temps)}</td>
          <td class="t-num">${p.niveau}</td>
          <td class="t-num">${nombre(p.battus)}</td>
          <td class="t-num"><i class="ico-piece"></i>${nombre(p.or)}</td>
          <td>${meilleure ? `<span class="meilleure">${ico(infoSource(meilleure[0]))}${infoSource(meilleure[0]).nom}</span>` : ''}</td>
        </tr>`;
      })
      .join('');
    const el = ecrans.ouvrir(
      gabarit({
        titre: 'Statistiques',
        sorte: 'pierre',
        classe: 'menu-large',
        corps: `
          <div class="stats-colonnes">
            <div>
              <h3 class="intertitre">${ui('grande-etoile', 'mini')} Records</h3>
              <dl class="stats-liste">
                ${ligne('Meilleur temps', record ? chrono(record) : '—')}
                ${ligne('Meilleur niveau', nombre(t.meilleurNiveau || 0))}
                ${ligne('Arme la plus haute', `niv. ${t.meilleureArme || 0}`)}
                ${ligne('Objets légendaires (une partie)', nombre(t.meilleursLegendaires || 0))}
              </dl>
            </div>
            <div>
              <h3 class="intertitre">${ui('losange-or', 'mini')} Au total</h3>
              <dl class="stats-liste">
                ${ligne('Parties jouées', nombre(t.parties || 0))}
                ${ligne('Temps de jeu', duree(t.tempsTotal || 0))}
                ${ligne('Ennemis battus', nombre(t.battus || 0))}
                ${ligne('Pièces ramassées', nombre(t.or || 0))}
                ${ligne(`${U.ennemis.gardien.nom}s battus`, nombre(t.gardiens || 0))}
                ${ligne(`${U.ennemis.boss.nom} battu`, `${nombre(t.boss || 0)} fois`)}
                ${ligne('Sanctuaires chargés', nombre(t.sanctuaires || 0))}
                ${ligne('Combos découverts', `${(t.combos || []).length}/${combos}`)}
              </dl>
            </div>
          </div>
          <h3 class="intertitre">Dernières parties</h3>
          ${recentes ? `<table class="table-parties"><thead><tr><th>Date</th><th>Fin</th><th class="t-num">Temps</th><th class="t-num">Niv.</th><th class="t-num">Battus</th><th class="t-num">Or</th><th>Meilleure arme</th></tr></thead><tbody>${recentes}</tbody></table>` : '<p class="vide">Aucune partie terminée pour l’instant.</p>'}`,
        pied: boutonRetour(),
      }),
      { retour },
    );
    el.querySelector('.retour').addEventListener('click', retour);
    ecrans.pret();
  }

  return { afficherBoutique, afficherQuetes, afficherStatistiques };
}

