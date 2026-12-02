// Petits sons synthétisés (aucun fichier audio) : de quoi sentir les coups,
// les gemmes et les niveaux. Volume et son coupé : écran Paramètres (M coupe aussi).
const GAIN = 0.22; // volume général à 100 %

export function creerSon({ volume = 0.8, muet: muetDepart = false } = {}) {
  let ctx = null;
  let maitre = null;
  let muet = muetDepart;
  let niveau = volume;
  const derniers = {};
  let serie = 0;
  let derniereGemme = 0;

  function activer() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      maitre = ctx.createGain();
      maitre.gain.value = GAIN * niveau;
      maitre.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function bip({ f = 440, f2 = f, duree = 0.08, type = 'sine', volume = 0.3, delai = 0 }) {
    if (muet || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + delai;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + duree);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g).connect(maitre);
    o.start(t);
    o.stop(t + duree + 0.03);
  }

  const libre = (nom, ms) => {
    const n = performance.now();
    if (derniers[nom] && n - derniers[nom] < ms) return false;
    derniers[nom] = n;
    return true;
  };

  function evenements(liste) {
    for (const ev of liste) {
      switch (ev.type) {
        case 'degat':
          if (ev.fatal && libre('fatal', 90)) bip({ f: 160, f2: 60, duree: 0.18, type: 'square', volume: 0.12 });
          else if (libre('degat', 45)) bip({ f: 240 + Math.random() * 90, f2: 130, duree: 0.05, type: 'triangle', volume: ev.crit ? 0.2 : 0.1 });
          break;
        case 'explosion':
          if (libre('explosion', 80)) bip({ f: 140, f2: 50, duree: 0.22, type: 'sawtooth', volume: 0.07 });
          break;
        case 'bouclier':
          bip({ f: 1800, f2: 1200, duree: 0.25, volume: 0.1 });
          break;
        case 'bloque': // tir arrêté par le Bouclier : un « clang »
          if (libre('bloque', 70)) {
            bip({ f: 900, f2: 700, duree: 0.07, type: 'square', volume: 0.06 });
            bip({ f: 2100, duree: 0.05, type: 'triangle', volume: 0.05, delai: 0.01 });
          }
          break;
        case 'carte': // carte ramassée : petit claquement, plus aigu à chaque carte
          bip({ f: 700 + 140 * ev.n, f2: 1000 + 140 * ev.n, duree: 0.06, type: 'triangle', volume: 0.09 });
          break;
        case 'poker': { // main jouée : un arpège d'autant plus long que le coup est fort
          const rang = ['carte', 'paire', 'doublePaire', 'brelan', 'quinte', 'couleur', 'full', 'carre', 'quinteFlush', 'quinteRoyale'].indexOf(ev.id);
          const notes = [523, 659, 784, 1047, 1319, 1568, 2093];
          for (let k = 0; k < Math.min(notes.length, 2 + rang); k++) bip({ f: notes[k], duree: 0.12, type: 'square', volume: 0.06, delai: k * 0.06 });
          break;
        }
        case 'renaissance':
          [392, 523, 659, 784, 1047].forEach((f, i) => bip({ f, duree: 0.3, type: 'triangle', volume: 0.16, delai: i * 0.08 }));
          break;
        case 'mort':
          if (libre('mort', 55)) bip({ f: 520 + Math.random() * 140, f2: 280, duree: 0.07, volume: 0.1 });
          break;
        case 'ramasse': {
          const n = performance.now();
          serie = n - derniereGemme < 450 ? Math.min(serie + 1, 36) : 0;
          derniereGemme = n;
          if (libre('gemme', 28)) bip({ f: 660 * 2 ** (serie / 24), duree: 0.06, volume: 0.09 });
          break;
        }
        case 'niveau':
          [523, 659, 784, 1047].forEach((f, i) => bip({ f, duree: 0.16, type: 'triangle', volume: 0.16, delai: i * 0.07 }));
          break;
        case 'blesse':
          if (libre('blesse', 230)) bip({ f: 150, f2: 70, duree: 0.13, type: 'square', volume: 0.06 });
          break;
        case 'tir':
          if (libre('tir', 90)) bip({ f: 880, f2: 560, duree: 0.03, type: 'square', volume: 0.02 });
          break;
        case 'fusil':
          // Détonation : un coup grave et sale
          bip({ f: 170, f2: 45, duree: 0.2, type: 'sawtooth', volume: 0.15 });
          bip({ f: 95, f2: 40, duree: 0.28, type: 'square', volume: 0.08 });
          break;
        case 'poing':
          // Un « whoosh » grave et court
          if (libre('poing', 70)) bip({ f: 210, f2: 70, duree: 0.09, type: 'triangle', volume: 0.09 });
          break;
        case 'eclair':
          if (libre('eclair', 120)) bip({ f: 1400, f2: 180, duree: 0.14, type: 'sawtooth', volume: 0.04 });
          break;
        case 'rayon':
          // Coup de lance : un « fft » court et plus aigu que le poing
          if (libre('rayon', 120)) bip({ f: 520, f2: 160, duree: 0.07, type: 'triangle', volume: 0.08 });
          break;
        case 'hache':
          // Une hache qui part en l'air : un « vouf » qui monte
          if (libre('hache', 140)) bip({ f: 140, f2: 320, duree: 0.12, type: 'triangle', volume: 0.08 });
          break;
        case 'eclats':
          if (libre('eclats', 70)) bip({ f: 1800, f2: 1100, duree: 0.035, type: 'triangle', volume: 0.025 });
          break;
        case 'grenade':
          if (libre('grenade', 160)) bip({ f: 400, f2: 700, duree: 0.08, type: 'square', volume: 0.03 });
          break;
        case 'baguette':
          if (libre('baguette', 150)) bip({ f: 1200, f2: 2000, duree: 0.09, type: 'sine', volume: 0.05 });
          break;
        case 'soin':
          [660, 880].forEach((f, i) => bip({ f, duree: 0.12, volume: 0.12, delai: i * 0.06 }));
          break;
        case 'aimant':
          bip({ f: 300, f2: 1200, duree: 0.35, type: 'triangle', volume: 0.1 });
          break;
        case 'coffre':
        case 'combo':
          [392, 523, 659, 784, 1047, 1319].forEach((f, i) => bip({ f, duree: 0.2, type: 'triangle', volume: 0.15, delai: i * 0.06 }));
          break;
        case 'annonce':
          if (ev.fort) bip({ f: 110, f2: 82, duree: 0.7, type: 'sawtooth', volume: 0.09 });
          else bip({ f: 330, f2: 440, duree: 0.22, type: 'triangle', volume: 0.1 });
          break;
        case 'ruee': // un couloir de rats s'allume : grondement qui monte
          bip({ f: 70, f2: 140, duree: 0.6, type: 'sawtooth', volume: 0.08 });
          break;
        case 'tiret':
          bip({ f: 260, f2: 900, duree: 0.12, type: 'triangle', volume: 0.09 });
          break;
        case 'casse':
          bip({ f: 520, f2: 200, duree: 0.09, type: 'square', volume: 0.06 });
          break;
        case 'piece':
          if (libre('piece', 40)) {
            bip({ f: 1320, duree: 0.05, volume: 0.07 });
            bip({ f: 1760, duree: 0.08, volume: 0.07, delai: 0.05 });
          }
          break;
        case 'sac':
          [1320, 1568, 1760, 2093].forEach((f, i) => bip({ f, duree: 0.07, volume: 0.08, delai: i * 0.04 }));
          break;
        case 'bombe':
          bip({ f: 120, f2: 35, duree: 0.7, type: 'sawtooth', volume: 0.16 });
          bip({ f: 60, f2: 30, duree: 0.9, type: 'square', volume: 0.1 });
          break;
        case 'gel':
          [2093, 2637, 3136].forEach((f, i) => bip({ f, duree: 0.5, volume: 0.06, delai: i * 0.05 }));
          break;
        case 'charge':
          bip({ f: 440 * 2 ** (ev.palier / 6), duree: 0.12, type: 'triangle', volume: 0.1 });
          break;
        case 'sanctuaire':
          [659, 880, 1109, 1319].forEach((f, i) => bip({ f, duree: 0.25, type: 'triangle', volume: 0.14, delai: i * 0.06 }));
          break;
        case 'quete':
          [784, 988, 1175, 1568].forEach((f, i) => bip({ f, duree: 0.22, type: 'triangle', volume: 0.15, delai: 0.1 + i * 0.09 }));
          break;
        case 'fin':
          if (ev.victoire) [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => bip({ f, duree: 0.3, type: 'triangle', volume: 0.16, delai: i * 0.09 }));
          else [392, 330, 262, 196].forEach((f, i) => bip({ f, duree: 0.28, type: 'triangle', volume: 0.14, delai: i * 0.14 }));
          break;
      }
    }
  }

  return {
    activer,
    evenements,
    // Sons de l'interface
    tic: (hauteur = 1) => bip({ f: 1500 * hauteur, duree: 0.02, type: 'square', volume: 0.03 }),
    action: () => bip({ f: 600, f2: 900, duree: 0.1, type: 'triangle', volume: 0.1 }),
    achat: () => [988, 1319].forEach((f, i) => bip({ f, duree: 0.12, volume: 0.12, delai: i * 0.07 })),
    // Interface : déplacement dans un menu, retour, erreur
    survol: () => bip({ f: 1180, duree: 0.025, type: 'square', volume: 0.025 }),
    retour: () => bip({ f: 700, f2: 420, duree: 0.08, type: 'triangle', volume: 0.08 }),
    refus: () => bip({ f: 180, f2: 140, duree: 0.12, type: 'square', volume: 0.05 }),
    revele: (rarete) => {
      const notes = [[659], [659, 988], [659, 988, 1319], [659, 988, 1319, 1760]][rarete] || [659];
      notes.forEach((f, i) => bip({ f, duree: 0.2, type: 'triangle', volume: 0.14, delai: i * 0.07 }));
    },
    basculer() {
      muet = !muet;
      return muet;
    },
    regler({ volume: v, muet: m }) {
      if (v !== undefined) {
        niveau = v;
        if (maitre) maitre.gain.value = GAIN * niveau;
      }
      if (m !== undefined) muet = m;
    },
  };
}
