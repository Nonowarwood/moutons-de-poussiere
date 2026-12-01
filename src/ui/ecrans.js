// Gestion des écrans (menus) : une pile de calques dans #ecran. Le calque du
// dessus reçoit le clavier. Dans chaque calque, les éléments `.nav` se
// parcourent aux flèches (ou Z Q S D / W A S D), Entrée ou Espace les active,
// Échap revient en arrière ; la souris sélectionne au survol.

const DIRECTIONS = {
  ArrowUp: 'haut',
  ArrowDown: 'bas',
  ArrowLeft: 'gauche',
  ArrowRight: 'droite',
  KeyW: 'haut',
  KeyS: 'bas',
  KeyA: 'gauche',
  KeyD: 'droite',
};
const ANTI_REBOND = 220; // ms : une touche tenue au moment où l'écran s'ouvre ne le valide pas

export function creerEcrans(conteneur, son) {
  const pile = [];
  let minuteries = [];

  const dessus = () => pile[pile.length - 1] || null;

  function arreterMinuteries() {
    for (const m of minuteries) {
      clearTimeout(m);
      clearInterval(m);
    }
    minuteries = [];
  }

  function navs(calque = dessus()) {
    if (!calque) return [];
    return [...calque.el.querySelectorAll('.nav')].filter((el) => el.offsetParent !== null && !el.closest('[hidden]'));
  }

  function selectionner(el, { bruit = true, defiler = true } = {}) {
    const c = dessus();
    if (!c || !el || c.sel === el) return;
    c.sel?.classList.remove('sel');
    c.sel = el;
    el.classList.add('sel');
    if (defiler) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (bruit) son.survol();
    c.opts.surSelection?.(el);
  }

  // L'élément le plus proche dans une direction (navigation « spatiale »).
  function voisin(depuis, dir) {
    const r0 = depuis.getBoundingClientRect();
    const x0 = r0.left + r0.width / 2;
    const y0 = r0.top + r0.height / 2;
    let meilleur = null;
    let score = Infinity;
    for (const el of navs()) {
      if (el === depuis) continue;
      const r = el.getBoundingClientRect();
      const horiz = dir === 'gauche' || dir === 'droite';
      // Distance dans la direction voulue (bord à bord), et décalage sur l'autre axe
      const avance = dir === 'droite' ? r.left - r0.right : dir === 'gauche' ? r0.left - r.right : dir === 'bas' ? r.top - r0.bottom : r0.top - r.bottom;
      const centre = dir === 'droite' ? r.left + r.width / 2 - x0 : dir === 'gauche' ? x0 - (r.left + r.width / 2) : dir === 'bas' ? r.top + r.height / 2 - y0 : y0 - (r.top + r.height / 2);
      if (centre <= 4) continue;
      const chevauche = horiz ? Math.min(r.bottom, r0.bottom) - Math.max(r.top, r0.top) : Math.min(r.right, r0.right) - Math.max(r.left, r0.left);
      const decalage = horiz ? Math.abs(r.top + r.height / 2 - y0) : Math.abs(r.left + r.width / 2 - x0);
      const s = Math.max(0, avance) + (chevauche > 0 ? 0 : decalage * 2.5 + 40);
      if (s < score) {
        score = s;
        meilleur = el;
      }
    }
    return meilleur;
  }

  function activer(el) {
    if (!el) return;
    if (el.classList.contains('inactif')) {
      son.refus();
      el.classList.remove('secoue');
      void el.offsetWidth;
      el.classList.add('secoue');
      return;
    }
    el.click();
  }

  function brancher(calque) {
    const { el } = calque;
    el.addEventListener('mousemove', (e) => {
      if (calque !== dessus()) return;
      const n = e.target.closest('.nav');
      if (n && el.contains(n)) selectionner(n, { defiler: false });
    });
    // Clic sur un élément inactif : petit refus (les actifs ont leur propre écouteur)
    el.addEventListener('click', (e) => {
      const n = e.target.closest('.nav.inactif');
      if (n) activer(n);
    });
  }

  function poser(html, opts, remplacer) {
    if (remplacer) {
      arreterMinuteries();
      pile.length = 0;
      conteneur.innerHTML = '';
    }
    const el = document.createElement('div');
    el.className = `calque ${opts.classe || ''}`;
    el.innerHTML = html;
    conteneur.append(el);
    conteneur.hidden = false;
    const calque = { el, opts, sel: null, ouvertA: performance.now() };
    pile.push(calque);
    brancher(calque);
    return calque;
  }

  // Après la mise en place des écouteurs par l'écran : première sélection.
  function selectionInitiale(calque) {
    const f = calque.opts.focus;
    const el = (typeof f === 'string' ? calque.el.querySelector(f) : f) || navs(calque)[0];
    if (el) selectionner(el, { bruit: false });
  }

  return {
    // Remplace tout ce qui est ouvert par un nouvel écran. opts : { retour,
    // touches(code, ev) → true si la touche est prise, focus, classe, surSelection }
    ouvrir(html, opts = {}) {
      const c = poser(html, opts, true);
      return c.el;
    },
    // Calque par-dessus l'écran actuel (fenêtre de confirmation…)
    empiler(html, opts = {}) {
      const c = poser(html, { classe: 'modale', ...opts }, false);
      return c.el;
    },
    depiler() {
      const c = pile.pop();
      c?.el.remove();
      if (!pile.length) conteneur.hidden = true;
    },
    // À appeler une fois les écouteurs posés (choisit l'élément sélectionné)
    pret() {
      const c = dessus();
      if (c && !c.sel) selectionInitiale(c);
    },
    fermer() {
      arreterMinuteries();
      pile.length = 0;
      conteneur.innerHTML = '';
      conteneur.hidden = true;
    },
    ouvert: () => pile.length > 0,
    get calque() {
      return dessus()?.el || null;
    },
    selection: () => dessus()?.sel || null,
    selectionner,
    // Re-sélectionne l'élément de même `data-cle` après un nouveau rendu.
    reselectionner(cle) {
      const c = dessus();
      if (!c) return;
      if (c.sel && !c.el.contains(c.sel)) c.sel = null;
      const el = cle != null ? c.el.querySelector(`.nav[data-cle="${CSS.escape(String(cle))}"]`) : null;
      if (el) {
        c.sel = null;
        selectionner(el, { bruit: false });
      } else if (!c.sel) selectionInitiale(c);
    },
    minuterie(m) {
      minuteries.push(m);
      return m;
    },
    arreterMinuteries,
    activer,
    // Fenêtre de confirmation. Renvoie une promesse : true si l'on confirme.
    confirmer({ titre, texte = '', oui = 'Confirmer', non = 'Annuler', danger = false }) {
      return new Promise((resoudre) => {
        let fini = false;
        const fin = (v) => {
          if (fini) return;
          fini = true;
          this.depiler();
          (v ? son.action : son.retour)();
          resoudre(v);
        };
        const el = this.empiler(
          `<div class="panneau panneau-modale">
            <h2 class="ruban ruban-${danger ? 'sang' : 'pierre'} ruban-petit"><span>${titre}</span></h2>
            ${texte ? `<p class="modale-texte">${texte}</p>` : ''}
            <div class="rang-boutons">
              <button class="btn nav" data-r="non">${non}</button>
              <button class="btn nav ${danger ? 'btn-sang' : 'btn-principal'}" data-r="oui">${oui}</button>
            </div>
          </div>`,
          { retour: () => fin(false), focus: '[data-r=non]' },
        );
        el.querySelector('[data-r=non]').addEventListener('click', () => fin(false));
        el.querySelector('[data-r=oui]').addEventListener('click', () => fin(true));
        this.pret();
      });
    },
    // Clavier. Renvoie true si un écran est ouvert (il garde alors la touche).
    touche(code, ev) {
      const c = dessus();
      if (!c) return false;
      const recent = performance.now() - c.ouvertA < ANTI_REBOND;
      if (code === 'Escape') {
        if (!recent && c.opts.retour) {
          son.retour();
          c.opts.retour();
        }
        return true;
      }
      if (recent) return true;
      if (c.opts.touches?.(code, ev)) return true;
      const dir = DIRECTIONS[code];
      if (dir) {
        const sel = c.sel && c.el.contains(c.sel) ? c.sel : null;
        // Curseurs de réglage : gauche / droite changent la valeur
        if (sel && (dir === 'gauche' || dir === 'droite') && sel._regler) {
          sel._regler(dir === 'droite' ? 1 : -1);
          return true;
        }
        if (!sel) {
          selectionInitiale(c);
          return true;
        }
        const v = voisin(sel, dir);
        if (v) selectionner(v);
        return true;
      }
      if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') activer(c.sel);
      return true;
    },
  };
}
