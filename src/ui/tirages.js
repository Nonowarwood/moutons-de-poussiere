// Tirages d'améliorations (niveau, sanctuaire, coffre légendaire) et coffres.
import { ARMES } from '../jeu/armes.js';
import { MAX_BONUS, NIVEAU_COMBO, maxArmes } from '../jeu/regles.js';
import { UNIVERS as U } from '../univers/actif.js';
import { paletteRarete, creerPluie } from './pluie.js';
import { apresChoix, statsPerso } from './stats-perso.js';
import { cases, etiquetteFamille, infoChoix, jauge, pastille, ruban, texteGain, touche, ui } from './outils.js';

const LUEURS = { epique: 'violet', legendaire: 'orange' };

export function creerTirages({ ecrans, son }) {
  const pluie = creerPluie({ ecrans });
  function combo(c, etat) {
    const j = etat.joueur;
    if (c.type === 'arme') {
      const cb = ARMES[c.id].combo;
      if (!cb) return '';
      const pret = (j.bonus[cb.bonus] || 0) > 0;
      return `<div class="combo${pret ? ' pret' : ''}">${ui('losange-or', 'mini')}<span>Combo au niv. ${NIVEAU_COMBO} avec ${U.bonus[cb.bonus].nom} : ${U.armes[cb.devient].nom}${pret ? ' (prêt)' : ''}</span></div>`;
    }
    if (c.type === 'bonus') {
      const id = Object.keys(ARMES).find((k) => ARMES[k].combo?.bonus === c.id);
      if (!id) return '';
      const possede = j.armes.some((a) => a.id === id);
      return `<div class="combo${possede ? ' pret' : ''}">${ui('losange-or', 'mini')}<span>Combo avec ${U.armes[id].nom}${possede ? ' (tu l’as)' : ''}</span></div>`;
    }
    return '';
  }

  function carte(c, i, etat) {
    const info = infoChoix(c);
    const r = U.raretes[info.rid];
    const lueur = LUEURS[info.rid];
    return `<button class="carte nav rarete-${info.rid}${info.legendaire ? ' carte-legendaire' : ''}" data-i="${i}" data-cle="${i}" style="--r:${r.couleur}">
      ${lueur ? `<span class="lueur lueur-${lueur}"></span>` : ''}
      <span class="carte-num">${touche(i + 1)}</span>
      ${c.rarete && !info.legendaire ? `<span class="badge-rarete">${r.nom}</span>` : ''}
      <div class="carte-tete">${pastille(info.u, 'grande')}<div><div class="etiquette${info.neuf ? ' neuf' : ''}">${info.etiquette}</div><div class="nom">${info.u.nom}</div>${info.legendaire ? '' : etiquetteFamille(c.id)}</div></div>
      ${info.max ? jauge(info.niveau, info.max, info.u.couleur) : ''}
      <ul class="lignes">${info.lignes.map((l) => `<li>${l}</li>`).join('')}</ul>
      ${combo(c, etat)}
    </button>`;
  }

  // actions : { relancer(choix) → choix | null, bannir(choix, i) → choix | null, passer() → bool }
  function afficherChoix(etat, choix, choisir, { titre, sous, actions } = {}) {
    const j = etat.joueur;
    let liste = choix;
    let fait = false;
    let modeBannir = false;
    const sousTitre = sous || 'Choisis une amélioration';

    const valider = (i) => {
      if (fait || !liste[i]) return;
      if (modeBannir) {
        const n = actions.bannir(liste, i);
        modeBannir = false;
        if (n) {
          liste = n;
          son.action();
        }
        return rendre(i);
      }
      fait = true;
      son.action();
      choisir(liste[i]);
    };
    const relancer = () => {
      const n = actions?.relancer(liste);
      if (!n) return son.refus();
      liste = n;
      modeBannir = false;
      son.action();
      rendre(0);
    };
    const basculerBannir = () => {
      if (!actions || j.bannissements <= 0) return son.refus();
      modeBannir = !modeBannir;
      son.action();
      rendre(ecrans.selection()?.dataset.cle);
    };
    const passer = () => {
      if (fait || !actions?.passer()) return son.refus();
      fait = true;
      son.action();
      choisir(null);
    };

    // Panneau du personnage : avec l'aperçu de la carte choisie
    const montrerStats = (carteEl) => {
      const panneau = ecrans.calque?.querySelector('.tirage-stats-liste');
      if (!panneau) return;
      const c = carteEl?.classList.contains('carte') && !modeBannir ? liste[Number(carteEl.dataset.i)] : null;
      panneau.innerHTML = statsPerso(j, apresChoix(j, c));
    };

    function rendre(garder) {
      const el = ecrans.calque;
      const zone = el.querySelector('.cartes');
      zone.innerHTML = liste.map((c, i) => carte(c, i, etat)).join('');
      zone.classList.toggle('bannir', modeBannir);
      el.querySelector('.categorie').textContent = U.categories[liste.categorie] || '';
      el.querySelector('.categorie').hidden = !U.categories[liste.categorie];
      el.querySelector('.sous-texte').textContent = modeBannir ? 'Quelle carte bannir pour toute la partie ? (B pour annuler)' : sousTitre;
      zone.querySelectorAll('.carte').forEach((c, k) => c.addEventListener('click', () => valider(k)));
      const barre = el.querySelector('.actions');
      if (barre) {
        barre.innerHTML = `
          <button class="action nav${j.relances ? '' : ' inactif'}" data-cle="relancer">Relancer ${touche('R')}<b>${j.relances}</b></button>
          <button class="action nav${modeBannir ? ' actif' : ''}${j.bannissements ? '' : ' inactif'}" data-cle="bannir">Bannir ${touche('B')}<b>${j.bannissements}</b></button>
          <button class="action nav${j.passes ? '' : ' inactif'}" data-cle="passer">Passer ${touche('E')}<b>${j.passes}</b></button>`;
        barre.querySelector('[data-cle=relancer]:not(.inactif)')?.addEventListener('click', relancer);
        barre.querySelector('[data-cle=bannir]:not(.inactif)')?.addEventListener('click', basculerBannir);
        barre.querySelector('[data-cle=passer]:not(.inactif)')?.addEventListener('click', passer);
      }
      ecrans.reselectionner(garder);
      montrerStats(ecrans.selection());
    }

    ecrans.ouvrir(
      `<div class="ecran-tirage">
        <div class="tirage-tete">
          ${ruban(titre || `Niveau ${j.niveau} !`, 'or', 'ruban-grand')}
          <p class="sous"><span class="categorie"></span><span class="sous-texte"></span></p>
        </div>
        <div class="tirage-corps">
          <div class="tirage-gauche"><div class="da-panneau tirage-stats"><h3 class="da-inter">Personnage</h3><div class="tirage-stats-liste"></div></div></div>
          <div class="cartes"></div>
        </div>
        ${actions ? '<div class="actions"></div>' : ''}
        <div class="tirage-pied">${cases(j, { MAX_ARMES: maxArmes(j), MAX_BONUS })}</div>
      </div>`,
      {
        classe: 'voile-leger',
        surSelection: montrerStats,
        touches: (code, ev) => {
          const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 }[code];
          if (n !== undefined) {
            valider(n);
            return true;
          }
          const l = ev.key?.length === 1 ? ev.key.toLowerCase() : '';
          if (l === 'r') relancer();
          else if (l === 'b') basculerBannir();
          else if (l === 'e') passer();
          else return false;
          return true;
        },
      },
    );
    rendre(0);
    ecrans.pret();
    // Pluie derrière le menu : une averse pour un objet légendaire, une
    // petite pluie pour un niveau ou un sanctuaire.
    // Puis elle continue tant que le menu est ouvert.
    if (choix.categorie === 'legendaire') pluie.verser({ pieces: 110, gemmes: 50, palettes: [paletteRarete('legendaire'), paletteRarete('epique')], duree: 1.6, continu: { pieces: 32, gemmes: 14 } });
    else pluie.verser({ pieces: 34, gemmes: 14, duree: 0.9, continu: { pieces: 16, gemmes: 6 } });
  }

  // ---------- Coffre : une machine à sous (leçon de Vampire Survivors) ----------
  // Chaque rouleau fait défiler une bande d'icônes qui ralentit et s'arrête sur
  // la récompense ; pendant ce temps son cadre passe d'une rareté à l'autre et
  // les pièces se comptent. Derrière, des rayons en gros pixels (petite toile
  // agrandie sans lissage, qui tourne par à-coups) à la couleur de la rareté.

  const ROUE = ['commune', 'rare', 'epique', 'legendaire'];

  function afficherCoffre(res, suite) {
    const orTexte = res.or ? `<p class="gain-or"><i class="ico-piece"></i><span>+<span class="pieces-comptees">0</span> pièces</span></p>` : '';
    let fini = res.type !== 'ameliorations';
    let fait = false;
    let corps;
    let bandes = [];
    if (res.type === 'combo') {
      const de = U.armes[res.de];
      const en = U.armes[res.en];
      corps = `${ruban('Combo !', 'or', 'ruban-grand')}
        <div class="combo-grand">${pastille(de)} ${de.nom} <b>+</b> ${pastille(U.bonus[res.bonus])} ${U.bonus[res.bonus].nom} ${ui('fleche', 'fleche-combo')} ${pastille(en, 'grande dore')} <span class="nom">${en.nom}</span></div>
        <p class="sous">${ARMES[res.en].desc} Elle garde son niveau et ses améliorations.</p>`;
    } else if (res.type === 'ameliorations') {
      const quoi = res.categorie === 'arme' ? 'Coffre d’armes !' : res.categorie === 'bonus' ? 'Coffre de bonus !' : 'Coffre !';
      const tout = res.categorie === 'arme' ? Object.values(U.armes) : res.categorie === 'bonus' ? Object.values(U.bonus) : [...Object.values(U.armes), ...Object.values(U.bonus)];
      // Une bande d'icônes au hasard (plus longue pour chaque rouleau suivant) qui finit sur la récompense
      bandes = res.obtenus.map((c, i) => {
        const l = [];
        for (let k = 0; k < 24 + i * 10; k++) l.push(tout[Math.floor(Math.random() * tout.length)]);
        l.push(infoChoix(c).u);
        return l;
      });
      corps = `${ruban(quoi, 'or', 'ruban-grand')}${res.obtenus.length > 1 ? '<p class="sous">Jackpot : trois améliorations !</p>' : ''}
        <div class="rouleaux">${bandes
          .map(
            (l, i) => `<div class="rouleau-place" data-i="${i}"><canvas class="rayons" width="80" height="80"></canvas>
              <div class="rouleau rarete-commune" data-i="${i}"><div class="fenetre"><div class="bande">${l.map((u) => pastille(u, 'grande')).join('')}</div></div><span class="rouleau-nom">…</span><span class="rouleau-gains"></span></div></div>`,
          )
          .join('')}</div>`;
    } else corps = ruban('Coffre !', 'or', 'ruban-grand');

    const el = ecrans.ouvrir(`<div class="ecran-coffre">${corps}${orTexte}<button class="btn btn-principal nav continuer${fini ? '' : ' attente'}">Continuer ${touche('Espace')}</button></div>`, { classe: 'voile-leger' });
    // Grosse pluie à l'ouverture du coffre (puis une rafale par rouleau révélé)
    pluie.verser({ pieces: res.type === 'combo' ? 120 : 80, gemmes: 24, duree: 1.4, continu: { pieces: 26, gemmes: 8 } });

    // Couleur et force des rayons de chaque rouleau
    const rayons = [...el.querySelectorAll('.rouleau-place')].map((place) => ({ place, toile: place.querySelector('.rayons'), couleur: U.raretes.commune.couleur, force: 0.22, angle: 0 }));
    const mettreRarete = (i, rid) => {
      const r = el.querySelector(`.rouleau[data-i="${i}"]`);
      for (const x of ROUE) r.classList.remove(`rarete-${x}`);
      r.classList.add(`rarete-${rid}`);
      r.style.setProperty('--r', U.raretes[rid].couleur);
      rayons[i].couleur = U.raretes[rid].couleur;
    };

    const reveler = (i) => {
      const r = el.querySelector(`.rouleau[data-i="${i}"]`);
      if (!r || r.classList.contains('revele')) return;
      const c = res.obtenus[i];
      const info = infoChoix(c);
      const rar = U.raretes[info.rid];
      const bande = r.querySelector('.bande');
      bande.style.transform = `translateY(-${(bande.children.length - 1) * bande.firstElementChild.offsetHeight}px)`;
      mettreRarete(i, info.rid);
      rayons[i].force = 0.5;
      r.classList.add('revele');
      if (LUEURS[info.rid]) r.insertAdjacentHTML('afterbegin', `<span class="lueur lueur-${LUEURS[info.rid]}"></span>`);
      const details = [c.niveau ? `niv. ${c.niveau}` : '', c.rarete ? rar.nom : ''].filter(Boolean).join(' · ');
      r.querySelector('.rouleau-nom').innerHTML = `${info.u.nom}${details ? `<small>${details}</small>` : ''}`;
      r.querySelector('.rouleau-gains').textContent = c.type === 'arme' && c.gains?.length ? c.gains.map((g) => texteGain(c.id, g)).join(' · ') : info.lignes[0];
      son.revele(c.rarete || 0);
      // Rafale à la couleur de la rareté : plus fournie pour les belles trouvailles
      const r2 = c.rarete || 0;
      pluie.verser({ pieces: 12 + 14 * r2, gemmes: 10 + 18 * r2, palettes: [paletteRarete(info.rid)], duree: 0.5 });
      if (el.querySelectorAll('.rouleau.revele').length === res.obtenus.length) {
        fini = true;
        el.querySelector('.continuer').classList.remove('attente');
      }
    };

    // Rayons en gros pixels : 12 i/s, rotation par crans, alpha en 3 niveaux
    const dessinerRayons = () => {
      for (const ry of rayons) {
        const g = ry.toile.getContext('2d');
        const W = ry.toile.width;
        const c = W / 2;
        ry.angle += 0.09;
        g.clearRect(0, 0, W, W);
        g.globalCompositeOperation = 'source-over';
        g.fillStyle = ry.couleur;
        g.beginPath();
        for (let k = 0; k < 12; k++) {
          const a = ry.angle + (k / 12) * Math.PI * 2;
          g.moveTo(c, c);
          g.lineTo(c + Math.cos(a - 0.11) * c, c + Math.sin(a - 0.11) * c);
          g.lineTo(c + Math.cos(a + 0.11) * c, c + Math.sin(a + 0.11) * c);
        }
        g.fill();
        g.globalCompositeOperation = 'destination-in';
        const fondu = g.createRadialGradient(c, c, c * 0.15, c, c, c);
        fondu.addColorStop(0, 'rgba(0,0,0,1)');
        fondu.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = fondu;
        g.fillRect(0, 0, W, W);
        // Alpha en paliers nets : pas de dégradé lisse
        const im = g.getImageData(0, 0, W, W);
        const d = im.data;
        for (let k = 3; k < d.length; k += 4) d[k] = d[k] > 150 ? 255 * ry.force : d[k] > 60 ? 150 * ry.force : d[k] > 15 ? 70 * ry.force : 0;
        g.putImageData(im, 0, 0);
      }
    };
    const lancerRayons = () => rayons.length && ecrans.minuterie(setInterval(dessinerRayons, 83));

    // Les pièces se comptent
    const compteur = el.querySelector('.pieces-comptees');
    if (compteur) {
      let n = 0;
      const pas = Math.max(1, Math.ceil(res.or / 24));
      const t = ecrans.minuterie(
        setInterval(() => {
          n = Math.min(res.or, n + pas);
          compteur.textContent = n;
          if (n >= res.or) clearInterval(t);
        }, 40),
      );
    }

    const toutReveler = () => {
      ecrans.arreterMinuteries();
      res.obtenus.forEach((_, i) => reveler(i));
      if (compteur) compteur.textContent = res.or;
      lancerRayons();
    };
    el.querySelector('.continuer').addEventListener('click', () => {
      if (!fini) return toutReveler();
      if (fait) return;
      fait = true;
      son.action();
      suite();
    });
    ecrans.pret();
    lancerRayons();
    dessinerRayons();

    if (res.type === 'ameliorations') {
      // Chaque bande défile puis ralentit (fin en douceur), l'une après l'autre ;
      // à chaque icône qui passe : un tic, et le cadre change de rareté.
      el.querySelectorAll('.rouleau').forEach((r, i) => {
        const bande = r.querySelector('.bande');
        const H = bande.firstElementChild.offsetHeight;
        // La fenêtre montre exactement une icône (cadre compris)
        const fen = r.querySelector('.fenetre');
        fen.style.width = `${bande.firstElementChild.offsetWidth}px`;
        fen.style.height = `${H}px`;
        const total = (bande.children.length - 1) * H;
        const duree = 1500 + i * 750;
        const debut = performance.now();
        let dernier = -1;
        const tour = ecrans.minuterie(
          setInterval(() => {
            const p = Math.min(1, (performance.now() - debut) / duree);
            const y = Math.round((1 - (1 - p) ** 4) * total);
            bande.style.transform = `translateY(-${y}px)`;
            const idx = Math.floor((y + H / 2) / H);
            if (idx !== dernier) {
              dernier = idx;
              son.tic(1 + i * 0.12 + p * 0.3);
              mettreRarete(i, ROUE[idx % ROUE.length]);
            }
            if (p >= 1) {
              clearInterval(tour);
              reveler(i);
            }
          }, 16),
        );
      });
    }
  }

  return { afficherChoix, afficherCoffre };
}
