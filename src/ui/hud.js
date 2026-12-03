import { familleDe } from '../jeu/familles.js';
// Affichage en jeu : expérience, chrono, emplacements, chef, annonces.
import { ARMES } from '../jeu/armes.js';
import { QUETES } from '../jeu/quetes.js';
import { CONSOMMABLES } from '../jeu/consommables.js';
import { MAX_BONUS, maxArmes, maxBonus, niveauCombo, sansTerreClairiere, xpPour } from '../jeu/regles.js';
import { UNIVERS as U } from '../univers/actif.js';
import { chrono, compact, ico, recompenseTexte } from './outils.js';
import { evaluer, TAILLE_MAIN } from '../jeu/poker.js';
import { rareteObjet } from '../jeu/legendaires.js';
import { decorDans } from '../jeu/monde.js';
import { creerSol } from '../rendu/sol.js';
import { assetUrl } from '../assets.js';
import { creerAuraVie } from './aura-vie.js';

export function creerHud() {
  const hud = document.getElementById('hud');
  const q = (s) => hud.querySelector(s);
  const dom = {
    xp: q('.xp-plein'),
    niveau: q('.niveau'),
    chrono: q('.chrono'),
    or: q('.c-or'),
    battus: q('.c-battus'),
    armes: q('.ligne-armes'),
    bonus: q('.ligne-bonus'),
    objets: q('.ligne-objets'),
    effets: q('.ligne-effets'),
    pv: q('.pv-plein'),
    vie: q('.vie-hud'),
    chef: q('.chef'),
    chefNom: q('.chef-nom'),
    chefPlein: q('.chef-plein'),
    annonces: q('.annonces'),
    debug: q('.debug'),
  };
  let signature = '';
  const auraVie = creerAuraVie(q('.barre3-pv'));

  // ---------- Main de poker (bonus Joker) ----------
  // Cinq places en bas de l'écran ; les cartes arrivent dans l'ordre où on les
  // ramasse. Une main jouée reste affichée un instant : les cartes du coup se
  // soulèvent, liserées d'or, et le nom du coup s'affiche au-dessus.
  const mainEl = document.createElement('div');
  mainEl.className = 'main-poker';
  mainEl.hidden = true;
  mainEl.innerHTML = `<div class="mp-nom"></div><div class="mp-cartes">${'<span class="mp-place"></span>'.repeat(TAILLE_MAIN)}</div><div class="mp-indice"></div>`;
  hud.append(mainEl);
  // Objets du joueur (emplacements() les remplit)
  const reliquesEl = document.createElement('div');
  reliquesEl.className = 'reliques';
  hud.append(reliquesEl);
  dom.legendaires = reliquesEl;
  const places = [...mainEl.querySelectorAll('.mp-place')];
  const imageCarte = (c) => assetUrl(`/sprites/cartes/${c.couleur * 13 + (c.rang === 14 ? 1 : c.rang)}.png`);
  let sigMain = '';
  let jouee = 0; // fin de l'affichage de la main jouée (ms)
  function poserCartes(cartes, gagnantes = null) {
    places.forEach((pl, i) => {
      const c = cartes[i];
      const avant = pl.dataset.c || '';
      const cle = c ? `${c.rang}-${c.couleur}` : '';
      if (avant !== cle) {
        pl.dataset.c = cle;
        pl.innerHTML = c ? `<img src="${imageCarte(c)}" alt="">` : '';
        pl.classList.toggle('arrive', !!c && !gagnantes);
      }
      pl.classList.toggle('pleine', !!c);
      pl.classList.toggle('gagnante', !!gagnantes && gagnantes.includes(i));
      pl.classList.toggle('perdante', !!gagnantes && !gagnantes.includes(i));
    });
  }
  function majMain(etat) {
    const avecJoker = !!etat.joueur.legendaires.joker;
    ecrire('joker', mainEl, avecJoker, (el, v) => (el.hidden = !v));
    if (!avecJoker || performance.now() < jouee) return;
    const main = etat.poker.main;
    const sig = main.map((c) => `${c.rang}-${c.couleur}`).join();
    if (sig === sigMain) return;
    sigMain = sig;
    mainEl.classList.remove('jouee');
    poserCartes(main);
    const e = main.length >= 2 ? evaluer(main) : null;
    mainEl.querySelector('.mp-indice').textContent = e && e.id !== 'carte' ? `${U.poker.noms[e.id]} en main…` : '';
  }
  function mainJouee(ev) {
    jouee = performance.now() + 1800;
    sigMain = '';
    places.forEach((pl) => (pl.dataset.c = ''));
    poserCartes(ev.cartes, ev.indices);
    const eff = U.poker.effets[ev.id];
    const nom = mainEl.querySelector('.mp-nom');
    nom.innerHTML = `${U.poker.noms[ev.id]}<small>${Array.isArray(eff) ? eff[ev.cartes[0].couleur] : eff}</small>`;
    mainEl.querySelector('.mp-indice').textContent = '';
    mainEl.classList.remove('jouee');
    void mainEl.offsetWidth;
    mainEl.classList.add('jouee', `rang-${ev.id}`);
    setTimeout(() => mainEl.classList.remove(`rang-${ev.id}`), 1800);
  }
  // Dernières valeurs écrites : on ne touche au DOM que si ça change.
  const vu = {};
  const ecrire = (cle, el, valeur, fn) => {
    if (vu[cle] === valeur) return;
    vu[cle] = valeur;
    fn(el, valeur);
  };
  const texte = (el, v) => {
    el.textContent = v;
  };
  // Barres du HUD : part remplie de 0 à 1 (le CSS en tire la largeur)
  const remplir = (el, v) => {
    el.style.setProperty('--p', v);
    el.style.visibility = Number(v) > 0.002 ? 'visible' : 'hidden';
  };

  // Cadre à la couleur de la famille de l'objet (s'il en a une)
  const classeFamille = (id) => (familleDe(id) ? ` fam-${familleDe(id)}` : '');

  function emplacements(etat) {
    const j = etat.joueur;
    let a = '';
    for (let i = 0; i < maxArmes(j); i++) {
      const arme = j.armes[i];
      if (!arme) a += '<span class="slot"></span>';
      else {
        const u = U.armes[arme.id];
        a += `<span class="slot plein${ARMES[arme.id].evolution ? ' evolue' : ''}${classeFamille(arme.id)}" style="--c:${u.couleur}" title="${u.nom}">${ico(u)}<span class="niv">${arme.niveau}</span></span>`;
      }
    }
    let b = '';
    const ids = Object.keys(j.bonus);
    for (let i = 0; i < maxBonus(j); i++) {
      const id = ids[i];
      if (!id) b += '<span class="slot petit"></span>';
      else b += `<span class="slot petit plein${classeFamille(id)}" style="--c:${U.bonus[id].couleur}" title="${U.bonus[id].nom}">${ico(U.bonus[id])}<span class="niv">${j.bonus[id]}</span></span>`;
    }
    // Objets, à la Risk of Rain : petits, sans case, l'icône détourée
    // (scripts/detourer-icones-objets.py) cernée de la couleur de sa rareté,
    // dans l'ordre où on les a eus ; en bas à gauche (style.css, .reliques).
    let l = '';
    for (const [id, n] of Object.entries(j.legendaires)) {
      if (!n) continue;
      const u = U.legendaires[id];
      const r = U.raretes[rareteObjet(id)];
      const img = u.image ? `<img src="${assetUrl(u.image)}" alt="">` : `<span class="glyphe">${u.icone}</span>`;
      l += `<span class="relique" style="--r:${r.couleur}" title="${u.nom} (${r.nom})">${img}${n > 1 ? `<b>${n}</b>` : ''}</span>`;
    }
    // Objets à usage limité : le premier (celui de la touche E) porte la touche, chacun ses charges.
    let ob = '';
    j.objets.forEach((o, k) => {
      const u = U.consommables[o.id];
      const charges = CONSOMMABLES[o.id].charges > 1 ? `<span class="niv">${o.charges}</span>` : ''; // usage unique : pas de « 1 »
      ob += `<span class="slot plein objet" title="${u.nom}">${ico(u)}${charges}${k === 0 ? '<span class="touche-objet">E</span>' : ''}</span>`;
    });
    dom.armes.innerHTML = a;
    dom.bonus.innerHTML = b;
    dom.legendaires.innerHTML = l;
    // Hauteur de la barre d'objets : la main de poker et la ligne de debug se posent au-dessus
    hud.style.setProperty('--reliques-h', l ? `${dom.legendaires.offsetHeight + 8}px` : '0px');
    dom.objets.innerHTML = ob;
    // Effets passagers (nourriture) : l'aliment mangé et les secondes qui restent.
    dom.effets.innerHTML = j.boosts
      .map((b) => {
        const u = U.consommables[b.id] || U.bonus[b.id] || U.legendaires[b.id];
        const s = U.saveurs[b.saveur] || U.poker?.saveurs?.[b.saveur] || { nom: u.nom, desc: '' };
        return `<span class="slot plein objet effet" title="${s.nom} : ${s.desc}">${ico(u)}<span class="niv">${Math.ceil(b.fin - etat.temps)}</span></span>`;
      })
      .join('');
  }

  function majHud(etat, vue) {
    const j = etat.joueur;
    ecrire('xp', dom.xp, Math.min(1, j.xp / xpPour(j.niveau)).toFixed(3), remplir);
    const pv = Math.max(0, j.pv);
    ecrire('pv', dom.pv, Math.min(1, pv / j.pvMax).toFixed(3), remplir);
    ecrire('pvBas', dom.vie, pv / j.pvMax < 0.3, (el, v) => el.classList.toggle('bas', v));
    auraVie.maj(etat);
    ecrire('niveau', dom.niveau, String(j.niveau), texte);
    ecrire('chrono', dom.chrono, chrono(etat.temps), texte);
    ecrire('or', dom.or, compact(etat.or), texte);
    ecrire('battus', dom.battus, compact(etat.stats.battus), texte);
    const sig = j.armes.map((a) => a.id + a.niveau).join() + '|' + Object.entries(j.bonus).join() + '|' + Object.entries(j.legendaires).join() + '|' + j.objets.map((o) => o.id + o.charges).join() + '|' + j.boosts.map((b) => b.id + Math.ceil(b.fin - etat.temps)).join();
    if (sig !== signature) {
      signature = sig;
      emplacements(etat);
    }
    majMain(etat);
    majMinimap(etat, vue);
    const c = etat.chef;
    const avecChef = !!(c && !c.mort);
    ecrire('chefVisible', dom.chef, avecChef, (el, v) => (el.hidden = !v));
    if (avecChef) {
      ecrire('chefNom', dom.chefNom, U.ennemis[c.type].nom, texte);
      ecrire('chefPv', dom.chefPlein, Math.max(0, c.pv / c.pvMax).toFixed(3), remplir);
    }
  }

  // ---------- Minimap (en bas à droite) ----------
  // Inspirée des minimaps de Terraria (le vrai terrain en miniature) : le sol
  // (herbe, terre battue au même endroit que dans le monde), les arbres en
  // petites couronnes à leur couleur d'automne, les rochers ; puis des repères
  // en petites icônes : sanctuaires (losange qui pulse), coffres, cœurs et
  // autres bonus au sol, élites (crâne rouge), gardien / boss (gros crâne qui
  // clignote). Le joueur : une flèche dans le sens où il va, et le cadre de ce
  // que montre l'écran. Ce qui est hors de la carte (sanctuaires, coffres,
  // gardien) reste au bord, du côté où il se trouve. Bords assombris.
  // `?minimap=parchemin` : la même carte à l'encre sur le parchemin du pack Dark Ages.
  const miniToile = q('.minimap-toile');
  const mg = miniToile.getContext('2d');
  const MINI = miniToile.width;
  const MINI_PORTEE = 900; // unités du monde du centre au bord
  const STYLE = new URLSearchParams(location.search).get('minimap') === 'parchemin' ? 'parchemin' : 'terrain';
  hud.querySelector('.minimap').classList.add(`minimap-${STYLE}`);
  let zSol = 1 / (U.pixel || 1.7); // l'échelle du sol de la dernière carte (majTerrain)
  const sol = U.sol?.tuiles ? creerSol(U.sol, (x, y) => sansTerreClairiere(x / zSol, y / zSol)) : null;
  const decorMini = [];
  const ENCRE = '#120e16';
  const PAL = STYLE === 'parchemin'
    ? { herbe: null, terre: 'rgba(110, 70, 35, 0.28)', chene: ['#8a4a22', '#a0602a', '#6e3a1c'], pin: '#4d5a3a', saule: '#6e6a2a', buisson: '#8a4a22', rocher: '#6d6660', vue: 'rgba(60, 35, 20, 0.55)', bord: 'rgba(80, 50, 25, 0.35)' }
    : { herbe: [118, 122, 68], terre: [146, 110, 72], chene: null, pin: '#4f7a52', saule: '#9a9430', buisson: '#d05a30', rocher: '#c8b890', vue: 'rgba(255, 244, 220, 0.5)', bord: 'rgba(20, 12, 10, 0.55)' };

  // Petites icônes en lettres (« # » = couleur, « o » = ombre de la couleur), contour d'encre autour.
  const GLYPHES = {
    crane: ['.###.', '#####', '#o#o#', '#####', '.#.#.'],
    grandCrane: ['..###..', '.#####.', '#######', '#oo#oo#', '#######', '.##.##.', '.#.#.#.'],
    coffre: ['.###.', '#####', '##o##', '#####'],
    coeur: ['##.##', '#####', '.###.', '..#..'],
    sanctuaire: ['..#..', '.###.', '##o##', '.###.', '..#..'],
    point: ['##', '##'],
  };
  const COURONNE = ['.##.', '####', '#oo#', '.oo.'];
  const PETITE_COURONNE = ['.#.', '###', '.o.'];
  const fonce = (hex, k = 0.55) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${Math.round(((n >> 16) & 255) * k)}, ${Math.round(((n >> 8) & 255) * k)}, ${Math.round((n & 255) * k)})`;
  };
  function glyphe(nom, cx, cy, couleur, contour = true) {
    const g = GLYPHES[nom];
    const x0 = cx - Math.floor(g[0].length / 2);
    const y0 = cy - Math.floor(g.length / 2);
    if (contour) {
      mg.fillStyle = ENCRE;
      g.forEach((l, y) => [...l].forEach((c, x) => c !== '.' && mg.fillRect(x0 + x - 1, y0 + y - 1, 3, 3)));
    }
    const ombre = fonce(couleur);
    g.forEach((l, y) => [...l].forEach((c, x) => {
      if (c === '.') return;
      mg.fillStyle = c === 'o' ? ombre : couleur;
      mg.fillRect(x0 + x, y0 + y, 1, 1);
    }));
  }

  // Le terrain (herbe / terre), refait quand le joueur change de case de carte.
  const terrain = document.createElement('canvas');
  terrain.width = terrain.height = MINI;
  const tg = terrain.getContext('2d');
  const terrainImg = tg.createImageData(MINI, MINI);
  let terrainCle = '';
  function majTerrain(cx, cy, k, z) {
    const cle = `${cx},${cy},${z.toFixed(4)}`;
    if (cle === terrainCle) return;
    terrainCle = cle;
    zSol = z;
    const d = terrainImg.data;
    const T = U.sol.taille;
    for (let py = 0; py < MINI; py++) {
      for (let px = 0; px < MINI; px++) {
        const wx = (cx + px - MINI / 2) / k;
        const wy = (cy + py - MINI / 2) / k;
        const terre = sol && sol.terreBrute(Math.floor((wx * z) / T), Math.floor((wy * z) / T));
        const o = (py * MINI + px) * 4;
        if (STYLE === 'parchemin') {
          d[o + 3] = terre ? 70 : 0;
          d[o] = 110;
          d[o + 1] = 70;
          d[o + 2] = 35;
        } else {
          // un léger grain fixé par la position, pour que l'herbe ne soit pas un aplat
          const grain = ((((cx + px) * 73856093) ^ ((cy + py) * 19349663)) >>> 0) % 7 === 0 ? 0.93 : 1;
          const c = terre ? PAL.terre : PAL.herbe;
          d[o] = c[0] * grain;
          d[o + 1] = c[1] * grain;
          d[o + 2] = c[2] * grain;
          d[o + 3] = 255;
        }
      }
    }
    tg.putImageData(terrainImg, 0, 0);
  }

  let parchemin = null;
  if (STYLE === 'parchemin') {
    parchemin = new Image();
    parchemin.src = assetUrl('/ui/da/pierre/parchemin.png');
  }

  const blocMinimap = hud.querySelector('.minimap');
  function majMinimap(etat, vue) {
    // Pas de carte chez le marchand (Noah) : elle montrait la forêt derrière le mur.
    blocMinimap.style.visibility = etat.zone ? 'hidden' : '';
    if (etat.zone) return;
    const j = etat.joueur;
    const k = MINI / 2 / MINI_PORTEE;
    const C = MINI / 2;
    const z = vue?.z || 1 / (U.pixel || 1.7);
    // Le centre de la carte suit le joueur au pixel de carte près (le terrain glisse par pas entiers).
    const cx = Math.round(j.x * k);
    const cy = Math.round(j.y * k);
    mg.clearRect(0, 0, MINI, MINI);
    if (STYLE === 'parchemin') {
      if (parchemin?.complete) mg.drawImage(parchemin, 0, 0, MINI, MINI);
      else {
        mg.fillStyle = '#d9c08c';
        mg.fillRect(0, 0, MINI, MINI);
      }
    }
    majTerrain(cx, cy, k, z);
    mg.drawImage(terrain, 0, 0);

    const pos = (x, y, bord, m = 3) => {
      let px = Math.round(x * k) - cx + C;
      let py = Math.round(y * k) - cy + C;
      if (px >= m && px < MINI - m && py >= m && py < MINI - m) return [px, py, false];
      if (!bord) return null;
      return [Math.max(m, Math.min(MINI - 1 - m, px)), Math.max(m, Math.min(MINI - 1 - m, py)), true];
    };

    // Décor : couronnes d'arbres, buissons, rochers (ombre portée d'un pixel)
    decorDans(etat, j.x - MINI_PORTEE - 40, j.y - MINI_PORTEE - 40, j.x + MINI_PORTEE + 40, j.y + MINI_PORTEE + 40, decorMini);
    decorMini.sort((a, b) => a.y - b.y);
    for (const o of decorMini) {
      const p = pos(o.x, o.y, false, 0);
      if (!p) continue;
      const [x, y] = p;
      if (o.sorte === 'chene' || o.sorte === 'pin' || o.sorte === 'saule') {
        // couronne ronde (4 × 4 ou 3 × 3 sans les coins), plus sombre en bas ;
        // les feuillus à la couleur de leur variante (U.decor.chene.carte)
        const carte = U.decor.chene.carte;
        const c = o.sorte !== 'chene' ? PAL[o.sorte] : PAL.chene ? PAL.chene[Math.floor(o.v * 3)] : carte[Math.min(9, Math.floor(o.v * 10))];
        const g = o.stade === 3 ? COURONNE : PETITE_COURONNE;
        const x0 = x - Math.floor(g[0].length / 2);
        const y0 = y - g.length;
        if (STYLE !== 'parchemin') {
          mg.fillStyle = 'rgba(40, 24, 12, 0.35)';
          mg.fillRect(x0 + 1, y, g[0].length, 1);
        }
        const ombre = fonce(c, 0.7);
        g.forEach((l, yy) => [...l].forEach((ch, xx) => {
          if (ch === '.') return;
          mg.fillStyle = ch === 'o' ? ombre : c;
          mg.fillRect(x0 + xx, y0 + yy, 1, 1);
        }));
      } else if (o.sorte === 'buisson' && o.stade >= 2) {
        mg.fillStyle = PAL.buisson;
        mg.fillRect(x - 1, y - 1, 2, 1);
      } else if (o.sorte === 'rocher') {
        mg.fillStyle = PAL.rocher;
        mg.fillRect(x - 1, y - 2, o.stade === 3 ? 3 : 2, 2);
      }
    }

    // Bords assombris (brume) : quatre dégradés en paliers de pixels
    mg.fillStyle = PAL.bord;
    for (let e = 0; e < 3; e++) {
      mg.globalAlpha = 1 - e * 0.33;
      mg.fillRect(e, e, MINI - 2 * e, 1);
      mg.fillRect(e, MINI - 1 - e, MINI - 2 * e, 1);
      mg.fillRect(e, e, 1, MINI - 2 * e);
      mg.fillRect(MINI - 1 - e, e, 1, MINI - 2 * e);
    }
    mg.globalAlpha = 1;

    // Ce que montre l'écran : un cadre en pointillés
    if (vue) {
      const l = Math.round(vue.l * k);
      const h = Math.round(vue.h * k);
      const x0 = C - Math.floor(l / 2);
      const y0 = C - Math.floor(h / 2);
      mg.fillStyle = PAL.vue;
      for (let i = 0; i < l; i += 2) {
        mg.fillRect(x0 + i, y0, 1, 1);
        mg.fillRect(x0 + i, y0 + h - 1, 1, 1);
      }
      for (let i = 0; i < h; i += 2) {
        mg.fillRect(x0, y0 + i, 1, 1);
        mg.fillRect(x0 + l - 1, y0 + i, 1, 1);
      }
    }

    // Repères
    const t = etat.temps;
    for (const o of etat.objets) {
      const c = PETITS[o.type];
      if (!c) continue;
      const p = pos(o.x, o.y, false);
      if (p) glyphe(o.type === 'coeur' ? 'coeur' : 'point', p[0], p[1], c);
    }
    for (const o of etat.objets) {
      const c = COFFRES[o.type];
      if (!c) continue;
      const p = pos(o.x, o.y, true, 4);
      if (p) glyphe('coffre', p[0], p[1], c);
    }
    for (const s of etat.sanctuaires) {
      if (s.fait) continue;
      const p = pos(s.x, s.y, true, 4);
      const u = U.sanctuaires[s.type];
      // halo qui grandit et s'efface, en anneau de pixels
      const ph = (t * 0.8 + s.x * 0.001) % 1;
      const r = 3 + Math.round(ph * 5);
      mg.globalAlpha = 0.7 * (1 - ph);
      mg.fillStyle = u.couleur;
      for (let a = 0; a < 16; a++) mg.fillRect(Math.round(p[0] + Math.cos((a / 16) * Math.PI * 2) * r), Math.round(p[1] + Math.sin((a / 16) * Math.PI * 2) * r), 1, 1);
      mg.globalAlpha = 1;
      glyphe('sanctuaire', p[0], p[1], u.couleur);
    }
    for (const e of etat.ennemis) {
      if (!e.elite || e.mort) continue;
      const p = pos(e.x, e.y, false);
      if (p) glyphe('crane', p[0], p[1], '#ff5a48');
    }
    const chef = etat.chef;
    if (chef && !chef.mort) {
      const p = pos(chef.x, chef.y, true, 5);
      glyphe('grandCrane', p[0], p[1], Math.floor(t * 3) % 2 ? '#ff3a52' : '#ffe0e4');
    }

    // Le joueur : un triangle blanc qui pointe dans la direction où il va. Deux
    // dessins (vers le bas, en diagonale bas-droite), tournés d'un quart de tour
    // autant de fois qu'il faut pour les 8 directions.
    const n = (Math.round(Math.atan2(j.dirY, j.dirX) / (Math.PI / 4)) + 8) % 8; // 0 = droite, 2 = bas
    let fleche = n % 2 ? FLECHE_DIAGONALE : FLECHE_BAS;
    for (let k = 0; k < (n % 2 ? (n - 1) / 2 : (n - 2 + 8) / 2 % 4); k++) fleche = fleche.map(([x, y]) => [-y, x]);
    mg.fillStyle = ENCRE;
    for (const [x, y] of fleche) mg.fillRect(C + x - 1, C + y - 1, 3, 3);
    mg.fillStyle = '#ffffff';
    for (const [x, y] of fleche) mg.fillRect(C + x, C + y, 1, 1);
  }
  const FLECHE_BAS = [[-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [-1, 0], [0, 0], [1, 0], [0, 1]];
  const FLECHE_DIAGONALE = [[1, -1], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const COFFRES = { coffre: U.objets.coffre, petitCoffre: U.objets.coffre, coffreLegendaire: U.objets.coffreLegendaire, coffreObjet: U.objets.coffreObjet };
  const PETITS = { coeur: '#ff5a7a', aimant: '#ff8a5c', bombe: '#b9b0cc', sablier: U.objets.sablier };

  function annoncer(cle, fort) {
    const d = document.createElement('div');
    d.className = `annonce${fort ? ' forte' : ''}`;
    d.textContent = U.textes[cle] || cle;
    dom.annonces.append(d);
    setTimeout(() => d.remove(), 2700);
  }

  // Objet reçu d'un coffre payant : son icône et son nom, à la couleur de sa rareté
  function annoncerObjet(id) {
    const u = U.legendaires[id];
    if (!u) return;
    const r = U.raretes[rareteObjet(id)];
    const d = document.createElement('div');
    d.className = 'annonce objet-obtenu';
    d.style.setProperty('--r', r.couleur);
    d.innerHTML = `${ico(u)}<span>${u.nom}</span>`;
    dom.annonces.append(d);
    setTimeout(() => d.remove(), 2700);
  }

  function annoncerQuete(id) {
    const qd = QUETES.find((x) => x.id === id);
    if (!qd) return;
    const d = document.createElement('div');
    d.className = 'annonce quete';
    d.innerHTML = `<small>Quête réussie : ${qd.texte(U)}</small><span>${qd.recompense.type === 'or' ? '' : 'Débloqué : '}${recompenseTexte(qd.recompense)}</span>`;
    dom.annonces.append(d);
    setTimeout(() => d.remove(), 4200);
  }

  return {
    mainJouee,
    montrer(v) {
      hud.hidden = !v;
      signature = '';
      sigMain = '';
      jouee = 0;
      for (const k in vu) delete vu[k];
    },
    majHud,
    annoncer,
    annoncerObjet,
    annoncerQuete,
    // Ligne du bas (images par seconde, mesures du mode debug) ; vide = cachée
    majBas(t) {
      dom.debug.hidden = !t;
      if (t) dom.debug.textContent = t;
    },
  };
}
