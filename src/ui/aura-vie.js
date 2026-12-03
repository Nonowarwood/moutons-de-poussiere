// Aura de dash sur la barre de vie : le même code couleur que les particules
// aux pieds du chevalier (COULEURS_DASH), mais lisible d'un coup d'œil dans le
// HUD quand l'écran est plein d'ennemis.
//   · dash prêt : un liseré d'un pixel épouse le cadre, et une comète (deux
//     pour le méga-dash) en fait le tour, en semant des braises derrière elle ;
//   · une charge de plus : « allumage » — le liseré se trace depuis le bout
//     gauche, par le haut et par le bas, jusqu'au bout droit, puis une onde
//     d'un pixel s'écarte du cadre et quelques étincelles en croix scintillent.
// Couleurs : pâle à une charge, violet à deux, rouge pour le méga-dash.
// Petite toile posée sur la barre, à 2 pixels d'écran par pixel comme le cadre
// (un pixel de la toile = un pixel du pack). Le temps suit etat.temps (plus
// etat.tempsClairiere chez le marchand) : tout se fige quand la partie est en pause.
import { COULEURS_DASH, etatDash } from '../jeu/regles.js';

// Marges de la toile autour de la barre, en pixels de toile (×2 à l'écran).
const MARGE = { g: 8, d: 8, h: 20, b: 6 };
// Silhouette du cadre (public/ui/pack3/barre-gris.png, 11 lignes) : premier
// pixel plein à gauche et retrait à droite, ligne par ligne.
const BORD_G = [5, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0];
const BORD_D = [0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5];
const HAUT = 11;
const ONDE = 4; // anneaux précalculés : distance 1 (liseré) à ONDE (onde)
const MAX = 170;

// Réglages par état : tour de la comète (s), longueur de sa traîne (pixels),
// nombre de comètes, braises semées par seconde, opacité du liseré au repos.
const ETATS = {
  pale: { tour: 2.8, traine: 22, cometes: 1, braises: 14, lisere: 0.32 },
  violet: { tour: 2.1, traine: 28, cometes: 1, braises: 22, lisere: 0.4 },
  rouge: { tour: 1.4, traine: 30, cometes: 2, braises: 40, lisere: 0.5 },
};
const ALLUMAGE = 0.26; // le liseré se trace (s)
const ONDE_DUREE = 0.3; // l'onde s'écarte (s)
const FONDU = 0.35; // puis le liseré retombe à son opacité de repos (s)

const palette = (charges, mega) =>
  mega
    ? { c: COULEURS_DASH.rouge, coeur: COULEURS_DASH.rougeCoeur, r: ETATS.rouge }
    : charges >= 2
      ? { c: COULEURS_DASH.violet, coeur: COULEURS_DASH.violetCoeur, r: ETATS.violet }
      : { c: COULEURS_DASH.pale, coeur: COULEURS_DASH.paleCoeur, r: ETATS.pale };

export function creerAuraVie(barre) {
  const toile = document.createElement('canvas');
  toile.className = 'aura-vie';
  barre.parentElement.append(toile);
  const ctx = toile.getContext('2d');
  const parts = [];
  let largeur = 0; // largeur de la barre, en pixels de toile
  let anneaux = []; // anneaux[d] : pixels à la distance d du cadre (d ≥ 1)
  let tour = []; // anneaux[1] dans l'ordre du tour, avec l'angle de chaque pixel
  let tAvant = null;
  let chargesAvant = 0;
  let allumage = Infinity; // temps écoulé depuis l'allumage (∞ : aucun en cours)
  let presence = 0; // 0 → 1 : le liseré est là
  let phase = 0; // position des comètes sur le tour (0 à 1)
  let semis = 0;
  let pal = palette(1, false);

  const dedans = (x, y) => y >= 0 && y < HAUT && x >= BORD_G[y] && x < largeur - BORD_D[y];

  function dimensionner() {
    const l = Math.round(barre.offsetWidth / 2); // avec les bouts du cadre (bordures)
    if (l === largeur || l <= 0) return;
    largeur = l;
    toile.width = l + MARGE.g + MARGE.d;
    toile.height = HAUT + MARGE.h + MARGE.b;
    toile.style.width = `${toile.width * 2}px`;
    toile.style.height = `${toile.height * 2}px`;
    // Distance (en carrés) de chaque pixel autour du cadre : anneaux 1 à ONDE.
    anneaux = Array.from({ length: ONDE + 1 }, () => []);
    for (let y = -ONDE; y < HAUT + ONDE; y++) {
      for (let x = -ONDE; x < largeur + ONDE; x++) {
        if (dedans(x, y)) continue;
        for (let d = 1; d <= ONDE; d++) {
          let touche = false;
          for (let dy = -d; dy <= d && !touche; dy++) for (let dx = -d; dx <= d && !touche; dx++) touche = dedans(x + dx, y + dy);
          if (touche) {
            anneaux[d].push([x + MARGE.g, y + MARGE.h]);
            break;
          }
        }
      }
    }
    // Le cadre est convexe : trier le liseré par angle autour du centre donne le tour.
    const cx = MARGE.g + largeur / 2;
    const cy = MARGE.h + HAUT / 2;
    tour = anneaux[1].map(([x, y]) => ({ x, y, a: Math.atan2((y - cy) * (largeur / HAUT), x - cx) })).sort((p, q) => p.a - q.a);
  }

  function braise(x, y, vx, vy, vie) {
    if (parts.length >= MAX) return;
    parts.push({ x, y, vx, vy, vie, vieMax: vie, gros: Math.random() < 0.3, ph: Math.random() * 6.3, croix: false });
  }
  function etincelle(x, y) {
    if (parts.length >= MAX) return;
    const vie = 0.3 + Math.random() * 0.2;
    parts.push({ x, y, vx: 0, vy: -4, vie, vieMax: vie, gros: false, ph: 0, croix: true });
  }

  // Normale grossière vers l'extérieur du cadre, en un pixel du liseré.
  function normale(x, y) {
    if (y < MARGE.h) return [0, -1];
    if (y >= MARGE.h + HAUT) return [0, 1];
    return [x < MARGE.g + largeur / 2 ? -1 : 1, -0.3];
  }

  function point(c, alpha, x, y) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
  }

  function maj(etat) {
    dimensionner();
    if (!largeur) return;
    // Le temps de la partie, plus celui passé chez le marchand (où il est arrêté)
    const t = etat.temps + (etat.tempsClairiere || 0);
    if (tAvant !== null && t < tAvant) vider(); // nouvelle partie
    const dt = tAvant === null ? 0 : Math.max(0, Math.min(0.1, t - tAvant));
    tAvant = t;
    const { charges, pret, megaPret } = etatDash(etat.joueur);
    const chargesPretes = pret ? charges : 0;
    if (pret) pal = palette(charges, megaPret);
    if (chargesPretes > chargesAvant) allumage = 0; // une charge de plus : allumage
    chargesAvant = chargesPretes;
    if (allumage !== Infinity) allumage += dt;
    if (allumage > ALLUMAGE + ONDE_DUREE + FONDU) allumage = Infinity;
    presence = pret ? Math.min(1, presence + dt / FONDU) : Math.max(0, presence - dt * 5);
    const R = pal.r;
    const N = tour.length;
    ctx.clearRect(0, 0, toile.width, toile.height);

    // Allumage : deux têtes partent du bout gauche (angle ±π) et se rejoignent à droite (angle 0).
    const p = allumage === Infinity ? 1 : Math.min(1, allumage / ALLUMAGE);
    if (p < 1 && pret) {
      const seuil = Math.PI * (1 - p);
      for (const q of tour) {
        const ecart = Math.abs(q.a) - seuil;
        if (ecart < 0) continue;
        const tete = ecart < 0.06;
        point(tete ? pal.coeur : pal.c, tete ? 1 : 0.85, q.x, q.y);
        if (tete && Math.random() < dt * 30) {
          const [nx, ny] = normale(q.x, q.y);
          braise(q.x, q.y, nx * 14 + (Math.random() - 0.5) * 8, ny * 14 - 6, 0.25 + Math.random() * 0.15);
        }
      }
    } else if (presence > 0) {
      // Liseré : juste après l'allumage, il retombe de 0,85 à son opacité de repos.
      const apres = allumage === Infinity ? 1 : Math.min(1, (allumage - ALLUMAGE) / (ONDE_DUREE + FONDU));
      const base = (R.lisere + (0.85 - R.lisere) * (1 - apres)) * presence;
      for (const q of tour) point(pal.c, base, q.x, q.y);
      // Comètes : une tête claire et une traîne qui s'efface, qui sèment des braises.
      if (N && pret) {
        phase = (phase + dt / R.tour) % 1;
        for (let k = 0; k < R.cometes; k++) {
          const tete = Math.floor(((phase + k / R.cometes) % 1) * N);
          for (let i = 0; i < R.traine; i++) {
            const q = tour[(tete - i + N) % N];
            const f = 1 - i / R.traine;
            point(i < 3 ? pal.coeur : pal.c, Math.min(1, base + f * f * 0.9), q.x, q.y);
          }
          semis += dt * (R.braises / R.cometes);
          while (semis >= 1) {
            semis--;
            const q = tour[(tete - Math.floor(Math.random() * 6) + N) % N];
            const [nx, ny] = normale(q.x, q.y);
            braise(q.x, q.y, nx * (4 + Math.random() * 8) + (Math.random() - 0.5) * 6, ny * 5 - 6 - Math.random() * 8, 0.35 + Math.random() * 0.35);
          }
        }
      }
    }
    // Onde : à la fin de l'allumage, un pixel de contour s'écarte de 2 à ONDE.
    if (allumage !== Infinity && allumage >= ALLUMAGE && pret) {
      const k = (allumage - ALLUMAGE) / ONDE_DUREE;
      if (k < 1) {
        if (k - dt / ONDE_DUREE <= 0) {
          // Premier instant de l'onde : quelques étincelles en croix sur le cadre
          for (let i = 0; i < (R === ETATS.rouge ? 5 : 3); i++) {
            const q = tour[Math.floor(Math.random() * N)];
            if (q) etincelle(q.x, q.y);
          }
        }
        const d = Math.min(ONDE, 2 + Math.floor(k * (ONDE - 1)));
        for (const [x, y] of anneaux[d]) point(pal.coeur, (1 - k) * 0.7, x, y);
      }
    }

    // Braises : naissent claires, virent à la couleur du dash, ondulent en montant.
    let n = 0;
    for (const b of parts) {
      b.vie -= dt;
      if (b.vie <= 0) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= 1 - Math.min(1, dt * 4);
      b.vy = b.vy * (1 - Math.min(1, dt * 2)) - dt * 10;
      const k = b.vie / b.vieMax;
      const x = Math.round(b.x + Math.sin(t * 9 + b.ph) * 0.6);
      const y = Math.round(b.y);
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.fillStyle = k > 0.65 ? pal.coeur : pal.c;
      if (b.croix) {
        // Étincelle : un « + » qui s'allume puis se réduit à un point
        ctx.fillRect(x, y, 1, 1);
        if (k > 0.35) {
          ctx.fillRect(x - 1, y, 3, 1);
          ctx.fillRect(x, y - 1, 1, 3);
        }
        if (k > 0.7) {
          ctx.globalAlpha *= 0.6;
          ctx.fillRect(x - 2, y, 5, 1);
          ctx.fillRect(x, y - 2, 1, 5);
        }
      } else {
        const tl = b.gros && k > 0.4 ? 2 : 1;
        ctx.fillRect(x, y, tl, tl);
      }
      parts[n++] = b;
    }
    parts.length = n;
    ctx.globalAlpha = 1;
  }

  function vider() {
    parts.length = 0;
    tAvant = null;
    chargesAvant = 0;
    presence = 0;
    allumage = Infinity;
    semis = 0;
  }

  return { maj, vider };
}
