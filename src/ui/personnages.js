// Choix du personnage, avant chaque partie lancée depuis le titre.
import { ARMES } from '../jeu/armes.js';
import { PERSONNAGES } from '../jeu/personnages.js';
import { UNIVERS as U } from '../univers/actif.js';
import { boutonRetour, pastille, pct, ruban, touche } from './outils.js';
import { assetUrl } from '../assets.js';

// Ce qui distingue un personnage, en clair.
export function differences(id) {
  const d = PERSONNAGES[id];
  const l = [];
  if (d.pv) l.push([d.pv > 0, `${d.pv > 0 ? '+' : '−'}${Math.abs(d.pv)} PV max`]);
  const m = d.mod;
  if (m.vitesse) l.push([m.vitesse > 0, `${m.vitesse > 0 ? '+' : '−'}${pct(Math.abs(m.vitesse))} de vitesse`]);
  if (m.armure) l.push([true, `−${pct(m.armure)} de dégâts reçus`]);
  if (m.tiret) l.push([m.tiret < 0, `Dash rechargé ${pct(Math.abs(m.tiret))} plus ${m.tiret < 0 ? 'vite' : 'lentement'}`]);
  return l;
}

// Images d'une animation d'un personnage (pour les aperçus dans les menus).
export function imagesPerso(id, anim) {
  const sp = U.personnages[id].sprite;
  const a = sp.animations[anim] || sp.animations.repos;
  return { fps: a.fps || 8, urls: Array.from({ length: a.images }, (_, k) => assetUrl(`${sp.dossier}/${a.dossier}/frame_${String(k).padStart(3, '0')}.png`)) };
}

export function creerChoixPersonnage({ ecrans, son }) {
  function afficherPersonnages(choisi, { choisir, retour }) {
    const ids = Object.keys(PERSONNAGES).filter((id) => U.personnages[id]);
    // Toutes les images d'avance, pour que l'animation ne clignote pas
    for (const id of ids) for (const a of ['repos', 'marche']) for (const url of imagesPerso(id, a).urls) new Image().src = url;
    const cartes = ids
      .map((id) => {
        const u = U.personnages[id];
        const arme = U.armes[PERSONNAGES[id].arme];
        const diff = differences(id);
        return `<button class="carte-perso nav" data-cle="${id}">
          <span class="perso-scene"><img class="perso-apercu" style="zoom:${u.apercu}" src="${imagesPerso(id, 'repos').urls[0]}" alt=""></span>
          <span class="perso-nom">${u.nom}</span>
          <span class="perso-desc">${u.desc}</span>
          <span class="perso-arme">${pastille(arme, 'petite')}<span>Commence avec <b>${arme.nom}</b><small>${ARMES[PERSONNAGES[id].arme].desc}</small></span></span>
          <ul class="perso-diff">${diff.length ? diff.map(([bon, t]) => `<li class="${bon ? 'bon' : 'mauvais'}">${t}</li>`).join('') : '<li class="neutre">Aucune différence : le plus simple pour débuter.</li>'}</ul>
        </button>`;
      })
      .join('');
    const el = ecrans.ouvrir(
      `<div class="ecran-menu ecran-persos">
        <header class="menu-tete">${ruban('Choisis ton héros', 'sang', 'ruban-grand')}</header>
        <div class="cartes-persos">${cartes}</div>
        <footer class="menu-pied">${boutonRetour()}<span class="aide-persos">${touche('Entrée')} jouer avec ce héros</span></footer>
      </div>`,
      { retour, focus: `[data-cle="${ids.includes(choisi) ? choisi : ids[0]}"]` },
    );
    // Animation : le héros sélectionné marche, les autres respirent.
    const etat = {};
    for (const b of el.querySelectorAll('.carte-perso')) etat[b.dataset.cle] = { img: b.querySelector('.perso-apercu'), k: 0, t: 0 };
    let avant = performance.now();
    ecrans.minuterie(
      setInterval(() => {
        const n = performance.now();
        const dt = (n - avant) / 1000;
        avant = n;
        const sel = ecrans.selection()?.dataset.cle;
        for (const [id, e] of Object.entries(etat)) {
          const { fps, urls } = imagesPerso(id, id === sel ? 'marche' : 'repos');
          e.t += dt;
          const k = Math.floor(e.t * fps) % urls.length;
          if (e.img.dataset.src !== urls[k]) {
            e.img.dataset.src = urls[k];
            e.img.src = urls[k];
          }
        }
      }, 40),
    );
    el.querySelectorAll('.carte-perso').forEach((b) =>
      b.addEventListener('click', () => {
        son.action();
        choisir(b.dataset.cle);
      }),
    );
    el.querySelector('.retour').addEventListener('click', retour);
    ecrans.pret();
  }

  return { afficherPersonnages };
}

