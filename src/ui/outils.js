import { familleDe } from '../jeu/familles.js';
// Petits outils partagés par tous les écrans : formats, icônes, jauges, textes.
import { ARMES, racine } from '../jeu/armes.js';
import { BONUS } from '../jeu/bonus.js';
import { LEGENDAIRES, rareteObjet } from '../jeu/legendaires.js';
import { RARETES } from '../jeu/raretes.js';
import { NIVEAU_MAX } from '../jeu/regles.js';
import { UNIVERS as U } from '../univers/actif.js';
import { assetUrl } from '../assets.js';

export const chrono = (s) => {
  const t = Math.floor(s);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
export const duree = (s) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
};
export const pct = (x) => `${Math.round(x * 100)} %`;
export const nombre = (n) => Math.floor(n).toLocaleString('fr-FR');
// Nombre court pour le HUD (doit tenir dans la largeur du chrono) :
// 999, puis 1,2K … 9,9K, 10K … 999K, puis 1,2M.
export const compact = (n) => {
  n = Math.floor(n);
  if (n < 1000) return String(n);
  const [d, l] = n < 1e6 ? [1e3, 'K'] : [1e6, 'M'];
  const v = n / d;
  return (v < 10 ? (Math.floor(v * 10) / 10).toLocaleString('fr-FR') : String(Math.floor(v))) + l;
};
export const pluriel = (n, un, plusieurs = un + 's') => `${nombre(n)} ${n > 1 ? plusieurs : un}`;

// Infos d'affichage de n'importe quelle source de dégâts ou d'objet.
const SOURCES = {
  megaTiret: { nom: 'Méga-dash', icone: '✦', couleur: '#ff4060' },
};
export const infoSource = (id) => SOURCES[id] || U.armes[id] || U.legendaires[id] || U.consommables?.[id] || U.familles?.[id] || U.bonus[id] || { nom: id, icone: '•', couleur: '#ddd' };
// Étiquette de la famille d'un objet (arme ou bonus), ou rien
export const etiquetteFamille = (id) => {
  const f = familleDe(id);
  const u = f && U.familles?.[f];
  return u ? `<span class="famille" style="--f:${u.couleur}">${ico(u)}${u.nom}</span>` : '';
};

// Icône d'un objet : l'image pixel de l'univers, sinon son symbole.
export const ico = (u) => (u.image ? `<img class="ico" src="${assetUrl(u.image)}" alt="">` : `<span class="glyphe">${u.icone}</span>`);
// Pièce d'interface (public/ui/), à 2 pixels d'écran par pixel.
export const ui = (nom, classe = '') => `<img class="ui ${classe}" src="${assetUrl(`/ui/${nom}.png`)}" alt="">`;
export const piece = '<i class="ico-piece"></i>';
// Icône de menu (pack « Lucid », CC0 : public/ui/lucid/), 14 px affichés à ×2.
export const icone = (nom) => `<img class="lucid" src="${assetUrl(`/ui/lucid/${nom}.png`)}" alt="">`;
export const pastille = (info, classe = '') => `<span class="pastille ${classe}" style="--c:${info.couleur || '#ddd'}">${ico(info)}</span>`;
export const jauge = (niveau, max, couleur) => `<div class="jauge" style="--c:${couleur}"><span style="width:${Math.min(100, (niveau / max) * 100)}%"></span><b>${niveau}/${max}</b></div>`;
// Jauge segmentée du pack (cuivre, verte, orange, argent), remplie à `part` (0 à 1).
export const barre = (part, sorte = 'cuivre', classe = '') => `<span class="barre-ui ${classe}"><span class="barre-plein barre-${sorte}" style="--p:${(Math.max(0, Math.min(1, part || 0)) * 100).toFixed(1)}%"></span></span>`;
// Touche à afficher
export const touche = (t) => `<kbd>${t}</kbd>`;
// Ruban de titre (sang, or ou pierre)
export const ruban = (texte, sorte = 'sang', classe = '') => `<h2 class="ruban ruban-${sorte} ${classe}"><span>${texte}</span></h2>`;
export const etoiles = (n, max) => Array.from({ length: max }, (_, i) => ui(i < n ? 'etoile' : 'etoile-vide', 'etoile')).join('');

export function texteGain(id, g) {
  const lib = racine(id).libelles || {};
  const p = pct(g.valeur);
  switch (g.stat) {
    case 'degats':
      return `+${p} de dégâts`;
    case 'recharge':
      return `${lib.recharge || 'Frappe plus souvent'} (+${p})`;
    case 'taille':
      return `${lib.taille || 'Plus grand'} (+${p})`;
    case 'duree':
      return `${lib.duree || 'Dure plus longtemps'} (+${p})`;
    case 'vitesse':
      return `${lib.vitesse || 'Plus rapide'} (+${p})`;
    case 'nombre': {
      const [un, plusieurs] = lib.nombre || ['projectile', 'projectiles'];
      return `+${g.valeur} ${g.valeur > 1 ? plusieurs : un}`;
    }
    case 'perce':
      return `Traverse ${g.valeur} ennemi${g.valeur > 1 ? 's' : ''} de plus`;
    case 'rebonds':
      return `+${g.valeur} rebond${g.valeur > 1 ? 's' : ''}`;
    default:
      return '';
  }
}

// Ce qu'une carte d'amélioration affiche.
export function infoChoix(c) {
  const rid = c.type === 'legendaire' ? rareteObjet(c.id) : (RARETES[c.rarete || 0]?.id || 'commune');
  const estLegendaire = c.type === 'legendaire' && LEGENDAIRES[c.id]?.rarete === 3 && !LEGENDAIRES[c.id].maudit;
  const estMaudit = c.type === 'legendaire' && LEGENDAIRES[c.id]?.maudit;
  let etiquette;
  if (c.type === 'legendaire') {
    if (estMaudit) etiquette = 'Objet maudit';
    else if (estLegendaire) etiquette = 'Objet légendaire';
    else {
      const nomsRarete = { commune: 'Objet commun', rare: 'Objet rare', epique: 'Objet épique', legendaire: 'Objet légendaire', maudite: 'Objet maudit' };
      etiquette = nomsRarete[rid] || 'Objet';
    }
    if (c.niveau > 1) etiquette += ` · ${c.niveau}ᵉ exemplaire`;
  }
  if (c.type === 'arme') {
    const lignes = (c.gains || []).map((g) => texteGain(c.id, g));
    if (c.niveau === 1) lignes.unshift(ARMES[c.id].desc);
    return { u: U.armes[c.id], etiquette: c.niveau === 1 ? 'Nouvelle arme' : 'Arme', neuf: c.niveau === 1, lignes, niveau: c.niveau, max: NIVEAU_MAX, rid };
  }
  if (c.type === 'bonus') {
    const def = BONUS[c.id];
    const mult = def.sansRarete ? 1 : RARETES[c.rarete || 0].mult;
    return { u: U.bonus[c.id], etiquette: c.niveau === 1 ? 'Nouveau bonus' : 'Bonus', neuf: c.niveau === 1, lignes: [def.effet(mult, c.niveau)], niveau: c.niveau, max: def.max, rid };
  }
  if (c.type === 'legendaire') {
    const lignes = [LEGENDAIRES[c.id].effet(c.niveau)];
    if (c.or) lignes.push('+50 pièces');
    return {
      u: U.legendaires[c.id],
      etiquette,
      neuf: c.niveau === 1,
      lignes,
      rid,
      legendaire: estLegendaire,
    };
  }
  if (c.type === 'extra') return { u: U.extras[c.id], etiquette: U.categories.extra, lignes: [U.extras[c.id].texte], rid };
  return { u: U.soin, etiquette: 'Soin', lignes: ['Récupère 40 PV.'], rid };
}

// Récompense d'une quête, en une ligne.
export function recompenseTexte(r) {
  if (r.type === 'arme') return `${pastille(U.armes[r.id], 'petite')} ${U.armes[r.id].nom}`;
  if (r.type === 'bonus') return `${pastille(U.bonus[r.id], 'petite')} ${U.bonus[r.id].nom}`;
  if (r.type === 'legendaire') return `${pastille(U.legendaires[r.id], 'petite')} ${U.legendaires[r.id].nom}`;
  return `${pastille(U.piece, 'petite')} ${nombre(r.valeur)} pièces`;
}

// Équipement du joueur en petites cases (armes puis bonus, avec leur niveau).
export function cases(j, { MAX_ARMES, MAX_BONUS }) {
  let a = '';
  for (let i = 0; i < MAX_ARMES; i++) {
    const arme = j.armes[i];
    if (!arme) a += '<span class="case-equip vide"></span>';
    else {
      const u = U.armes[arme.id];
      a += `<span class="case-equip${ARMES[arme.id].evolution ? ' evolue' : ''}" title="${u.nom}">${ico(u)}<b>${arme.niveau}</b></span>`;
    }
  }
  let b = '';
  const ids = Object.keys(j.bonus);
  for (let i = 0; i < MAX_BONUS; i++) {
    const id = ids[i];
    if (!id) b += '<span class="case-equip vide petite"></span>';
    else b += `<span class="case-equip petite" title="${U.bonus[id].nom}">${ico(U.bonus[id])}<b>${j.bonus[id]}</b></span>`;
  }
  return `<div class="equipement"><div class="rangee">${a}</div><div class="rangee">${b}</div></div>`;
}

// Gabarit des menus : ruban de titre, coin droit (or…), panneau, boutons du bas.
export const gabarit = ({ titre, sorte = 'sang', droite = '', corps, pied = '', classe = '' }) => `
  <div class="ecran-menu ${classe}">
    <header class="menu-tete">${ruban(titre, sorte, 'ruban-grand')}${droite ? `<div class="menu-tete-droite">${droite}</div>` : ''}</header>
    <div class="panneau menu-corps">${corps}</div>
    <footer class="menu-pied">${pied}</footer>
  </div>`;
export const boutonRetour = (texte = 'Retour') => `<button class="btn nav retour" data-cle="retour">${icone('retour')} ${texte} ${touche('Échap')}</button>`;
export const compteurOr = (or) => `<span class="compteur-or"><i class="ico-piece grande"></i><b>${nombre(or)}</b></span>`;
