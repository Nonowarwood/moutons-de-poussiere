// Collection : armes, évolutions, bonus, objets légendaires et bestiaire.
import { ARMES } from '../jeu/armes.js';
import { BONUS } from '../jeu/bonus.js';
import { EVENEMENTS, PHASES, TYPES } from '../jeu/ennemis.js';
import { LEGENDAIRES, rareteObjet } from '../jeu/legendaires.js';
import { DEPART, QUETES, chapitreDe, debloquesDepuis } from '../jeu/quetes.js';
import { NIVEAU_COMBO } from '../jeu/regles.js';
import { UNIVERS as U } from '../univers/actif.js';
import { boutonRetour, chrono, gabarit, ico, nombre, pastille, ui } from './outils.js';
import { assetUrl } from '../assets.js';

const ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

// Objets : étiquette de la fiche et endroits où on les trouve, selon la rareté
// (ameliorations.js, BUTIN_OBJETS ; marchand.js ; Boîte de Pandore).
const ETIQUETTE_RARETE = { commune: 'Objet commun', rare: 'Objet rare', epique: 'Objet épique', legendaire: 'Objet légendaire', maudite: 'Objet maudit' };
const OU_TROUVER = {
  commune: 'On le trouve dans les coffres payants, les petits coffres, les coffres et chez le marchand.',
  rare: 'On le trouve dans les coffres payants, les petits coffres, les coffres et chez le marchand.',
  epique: 'On le trouve dans les coffres, chez le marchand et, rarement, dans les coffres payants.',
  legendaire: 'On le trouve dans les coffres légendaires, très rarement dans les coffres, et chez le marchand.',
  maudite: 'On le trouve chez le marchand, ou grâce à la Boîte de Pandore.',
};
// Pastille de rareté dans le coin d'une case d'objet
const pastilleRarete = (id) => {
  const r = rareteObjet(id);
  return `<i class="rarete-coin" style="--r:${U.raretes[r].couleur}" aria-hidden="true"></i>`;
};

// Slime en pixels (petite toile), pour le bestiaire.
const boules = new Map();
function boule(u, r) {
  const cle = u.couleur + r;
  if (boules.has(cle)) return boules.get(cle);
  const c = document.createElement('canvas');
  c.width = c.height = r * 2 + 3;
  const g = c.getContext('2d');
  const o = r + 1;
  const disque = (cx, cy, R, couleur) => {
    g.fillStyle = couleur;
    for (let dy = -R; dy <= R; dy++) {
      const w = Math.floor((R + 0.5) * Math.sqrt(Math.max(0, 1 - (dy / (R + 0.5)) ** 2)));
      g.fillRect(cx - w, cy + dy, 2 * w + 1, 1);
    }
  };
  disque(o, o, r, u.contour);
  disque(o, o, r - 1, '#00000055');
  disque(o - 1, o - 1, r - 2, u.couleur);
  g.fillStyle = '#ffffff99';
  // Reflet en haut à droite, yeux décalés vers la gauche : il regarde à
  // gauche, comme tout le bestiaire.
  g.fillRect(o + Math.ceil(r * 0.5) - 1, o - Math.ceil(r * 0.55), 2, 1);
  g.fillStyle = U.encre;
  const e = Math.max(1, Math.round(r * 0.32));
  const regard = Math.max(1, Math.round(r * 0.2));
  g.fillRect(o - e - 1 - regard, o - 1, 2, 3);
  g.fillRect(o + e - regard, o - 1, 2, 3);
  const url = c.toDataURL();
  boules.set(cle, url);
  return url;
}

// Image d'un ennemi pour le bestiaire : tous animés et tournés du même côté
// (vers la gauche). Ceux en images jouent leur marche, cadrée sur le corps
// (agrandie ×2 pour les petits, ×1 pour les gardiens ; le double dans la
// fiche) ; les slimes sautillent.
function visuelEnnemi(type, grand = false) {
  const u = U.ennemis[type];
  const sp = u.sprite;
  if (sp) {
    const b = sp.bestiaire;
    const k = b?.echelle ?? 1; // planche réduite exprès pour le bestiaire
    const [L, H] = (Array.isArray(sp.taille) ? sp.taille : [sp.taille, sp.taille]).map((v) => v * k);
    const m = b ? { ...sp.animations.marche, fichier: b.fichier } : sp.animations.marche;
    const ancre = sp.ancre.map((v) => v * k);
    const hauteur = sp.hauteur * k;
    const W = grand ? 160 : 88; // dans la grille du bestiaire (cases agrandies)
    const z = (grand ? 2 : 1) * (sp.hauteur > 40 ? 1 : 2);
    const bx = W / 2 - ancre[0] * z;
    const by = W / 2 - (ancre[1] - hauteur / 2) * z;
    const style = `--planche:url(${assetUrl(`${sp.dossier}/${m.fichier}`)});--n:${m.images};--pas:${L * z}px;--bx:${bx}px;--by:${by}px;--l:${m.images * L * z}px;--h:${H * z}px;--duree:${(m.images / m.fps).toFixed(2)}s;--w:${W}px`;
    return `<span class="sprite-ennemi${sp.regard === 'droite' ? ' retourne' : ''}" style="${style}"></span>`;
  }
  const r = grand ? Math.max(12, Math.min(30, Math.round(TYPES[type].r * 0.75))) : Math.max(8, Math.min(14, Math.round(TYPES[type].r * 0.5)));
  return `<img class="boule${grand ? ' grande' : ''}" src="${boule(u, r)}" alt="">`;
}

// Première minute où un type d'ennemi apparaît (vagues ordinaires).
function apparition(type) {
  if (TYPES[type].gardien) return 'toutes les 5 minutes (un sur deux)';
  if (type === 'boss') return chrono(1800);
  if (type === 'nuee') return `par vagues, dès ${chrono(EVENEMENTS.find((e) => e.type === 'nuee').t)}`;
  let debut = 0;
  for (const p of PHASES) {
    if (p.types[type]) return `dès ${chrono(debut)}`;
    debut = p.a;
  }
  return '—';
}

export function creerCollection({ ecrans }) {
  function afficherCollection(sauvegarde, retour) {
    const debloques = new Set(debloquesDepuis(sauvegarde.quetes));
    const combos = new Set(sauvegarde.totaux?.combos || []);
    const queteDe = (id) => QUETES.find((q) => q.recompense.id === id);
    const verrou = (id) => {
      const q = queteDe(id);
      return q ? `Se débloque avec la quête « ${q.texte(U)} » (chapitre ${ROMAINS[chapitreDe(q) - 1]}).` : 'Se débloque plus tard.';
    };
    const armesBase = Object.keys(ARMES).filter((id) => !ARMES[id].evolution);
    const evolutions = Object.keys(ARMES).filter((id) => ARMES[id].evolution);

    // Chaque onglet : ses éléments (id, connu ?, icône) et la fiche détaillée.
    const ONGLETS = {
      armes: {
        nom: 'Armes',
        etiquette: 'Arme',
        ids: armesBase,
        connu: (id) => debloques.has(id),
        u: (id) => U.armes[id],
        fiche: (id, connu) => {
          const cb = ARMES[id].combo;
          return `<p>${ARMES[id].desc}</p>
            ${cb ? `<p class="fiche-combo">${ui('losange-or', 'mini')} Combo : au niveau ${NIVEAU_COMBO} (max), avec ${pastille(U.bonus[cb.bonus], 'petite')} ${U.bonus[cb.bonus].nom}, devient ${pastille(U.armes[cb.devient], 'petite')} ${U.armes[cb.devient].nom}.</p>` : ''}
            <p class="fiche-etat">${connu ? (DEPART.includes(id) ? 'Disponible dès le départ.' : 'Débloquée.') : verrou(id)}</p>`;
        },
      },
      evolutions: {
        nom: 'Évolutions',
        etiquette: 'Évolution',
        ids: evolutions,
        connu: (id) => combos.has(id),
        u: (id) => U.armes[id],
        fiche: (id, connu) => {
          const de = ARMES[id].de;
          const bonus = ARMES[de].combo.bonus;
          return `<p>${ARMES[id].desc}</p>
            <p class="fiche-combo">${ui('losange-or', 'mini')} Recette : ${pastille(U.armes[de], 'petite')} ${U.armes[de].nom} au niveau ${NIVEAU_COMBO} (max) + ${pastille(U.bonus[bonus], 'petite')} ${U.bonus[bonus].nom}, puis le coffre d’un gardien ou un coffre légendaire.</p>
            <p class="fiche-etat">${connu ? 'Combo déjà réussi.' : 'Pas encore réussi.'}</p>`;
        },
      },
      bonus: {
        nom: 'Bonus',
        etiquette: 'Bonus',
        ids: Object.keys(BONUS),
        connu: (id) => debloques.has(id),
        u: (id) => U.bonus[id],
        fiche: (id, connu) => {
          const d = BONUS[id];
          const arme = Object.keys(ARMES).find((k) => ARMES[k].combo?.bonus === id);
          return `<p>Par niveau (carte commune) : ${d.effet(1)}.</p><p>Niveau maximum : ${d.max}.</p>
            ${arme ? `<p class="fiche-combo">${ui('losange-or', 'mini')} Combo avec ${pastille(U.armes[arme], 'petite')} ${U.armes[arme].nom}.</p>` : ''}
            <p class="fiche-etat">${connu ? (DEPART.includes(id) ? 'Disponible dès le départ.' : 'Débloqué.') : verrou(id)}</p>`;
        },
      },
      legendaires: {
        nom: 'Objets',
        etiquette: (id) => `<span style="color:${U.raretes[rareteObjet(id)].couleur}">${ETIQUETTE_RARETE[rareteObjet(id)]}</span>`,
        ids: Object.keys(LEGENDAIRES),
        connu: (id) => debloques.has(id),
        u: (id) => U.legendaires[id],
        fiche: (id, connu) => {
          const d = LEGENDAIRES[id];
          const rarete = rareteObjet(id);
          const r = U.raretes[rarete];
          const cumul = d.max === Infinity ? 'Se cumule sans limite.' : d.max > 1 ? `Se cumule jusqu’à ${d.max} exemplaires.` : 'Un seul exemplaire.';
          return `<p>${d.effet(1)}.</p><p>${cumul}</p>
            <p>Rareté : <span style="color:${r.couleur}">${r.nom}</span>.</p>
            <p>${OU_TROUVER[rarete]}</p>
            <p class="fiche-etat">${connu ? (DEPART.includes(id) ? 'Disponible dès le départ.' : 'Débloqué.') : verrou(id)}</p>`;
        },
      },
      ennemis: {
        nom: 'Bestiaire',
        etiquette: 'Ennemi',
        ids: Object.keys(U.ennemis).filter((t) => TYPES[t]),
        connu: () => true,
        u: (t) => U.ennemis[t],
        fiche: (t) => {
          const d = TYPES[t];
          const pv = d.chef ? (t === 'boss' ? 2500 : 600) : d.pv;
          return `<p>${U.ennemis[t].desc || ''}</p>
            <dl class="stats-liste compacte">
              <div><dt>Apparaît</dt><dd>${apparition(t)}</dd></div>
              <div><dt>Points de vie</dt><dd>${nombre(pv)}${d.chef ? '' : ', puis plus'}</dd></div>
              <div><dt>Vitesse</dt><dd>${d.vitesse}</dd></div>
              ${d.pietine ? `<div><dt>Piétinement</dt><dd>${d.dps} par rat</dd></div>` : `<div><dt>Dégâts au contact</dt><dd>${d.dps}/s</dd></div>`}
              ${d.tir ? `<div><dt>Crachat</dt><dd>${d.tir.degats} toutes les ${d.tir.recharge} s</dd></div>` : ''}
            </dl>`;
        },
      },
    };

    let onglet = 'armes';
    const el = ecrans.ouvrir(
      gabarit({
        titre: 'Collection',
        droite: '<span class="compteur-quetes compte-collection"></span>',
        classe: 'menu-large',
        corps: `<div class="onglets">${Object.entries(ONGLETS)
          .map(([k, o]) => `<button class="onglet nav onglet-texte" data-cle="o-${k}" data-o="${k}">${o.nom}</button>`)
          .join('')}</div>
          <div class="collection"><div class="grille-collection"></div><div class="fiche panneau-creux"></div></div>`,
        pied: boutonRetour(),
      }),
      {
        retour,
        focus: '[data-o=armes]',
        surSelection: (n) => {
          if (n.dataset.o) montrerOnglet(n.dataset.o);
          else if (n.dataset.id) montrerFiche(n.dataset.id);
        },
      },
    );

    function montrerFiche(id) {
      const o = ONGLETS[onglet];
      const connu = o.connu(id);
      const u = o.u(id);
      const visuel = onglet === 'ennemis' ? visuelEnnemi(id, true) : `<span class="pastille geante${connu ? '' : ' inconnu'}">${ico(u)}</span>`;
      el.querySelector('.fiche').innerHTML = `
        <div class="fiche-tete">${visuel}<div><span class="etiquette">${typeof o.etiquette === 'function' ? o.etiquette(id) : o.etiquette}</span><h3 class="fiche-nom">${connu || onglet === 'evolutions' ? u.nom : '???'}</h3></div></div>
        <div class="fiche-texte">${o.fiche(id, connu)}</div>`;
    }

    function montrerOnglet(k) {
      if (k === onglet && el.querySelector('.grille-collection').children.length) return;
      onglet = k;
      const o = ONGLETS[k];
      el.querySelectorAll('.onglet').forEach((b) => b.classList.toggle('actif', b.dataset.o === k));
      const n = o.ids.filter((id) => o.connu(id)).length;
      el.querySelector('.compte-collection').textContent = k === 'ennemis' ? `${o.ids.length} ennemis` : `${n}/${o.ids.length}`;
      el.querySelector('.collection').classList.toggle('bestiaire', k === 'ennemis');
      el.querySelector('.grille-collection').classList.toggle('bestiaire', k === 'ennemis');
      el.querySelector('.grille-collection').innerHTML = o.ids
        .map((id) => {
          const connu = o.connu(id);
          const visuel = (k === 'ennemis' ? visuelEnnemi(id) : ico(o.u(id))) + (k === 'legendaires' ? pastilleRarete(id) : '');
          return `<button class="tuile nav${connu ? '' : ' inconnu'}${k === 'evolutions' ? ' evolution' : ''}" data-cle="${k}-${id}" data-id="${id}" title="${connu ? o.u(id).nom : '???'}">${visuel}</button>`;
        })
        .join('');
      el.querySelectorAll('.tuile').forEach((t) => t.addEventListener('click', () => montrerFiche(t.dataset.id)));
      montrerFiche(o.ids[0]);
    }
    el.querySelectorAll('.onglet').forEach((b) => b.addEventListener('click', () => montrerOnglet(b.dataset.o)));
    el.querySelector('.retour').addEventListener('click', retour);
    montrerOnglet('armes');
    ecrans.pret();
  }

  return { afficherCollection };
}
