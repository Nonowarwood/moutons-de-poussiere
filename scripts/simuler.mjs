// Simule des parties sans affichage, avec un joueur automatique, pour l'équilibrage.
//   node scripts/simuler.mjs [n] [--debut] [--humain] [--sans-tiret]
//   node scripts/simuler.mjs --campagne [n] [--humain]
// --debut : rien de débloqué, rien acheté (sinon tout est débloqué, sans achats).
// --humain : réagit 5 fois par seconde, avec un peu d'imprécision.
// --campagne : enchaîne n parties comme un vrai joueur (boutique, quêtes, déblocages).
import { nouvellePartie, pas, continuerSansFin } from '../src/jeu/simulation.js';
import { proposerChoix, appliquerChoix, ouvrirCoffre, ouvrirCoffreLegendaire } from '../src/jeu/ameliorations.js';
import { ARMES } from '../src/jeu/armes.js';
import { BOUTIQUE, prix } from '../src/jeu/boutique.js';
import { acheterAuMarchand, quitterClairiere, voyager } from '../src/jeu/marchand.js';
import { DEPART, QUETES, cumuler, debloquesDepuis, mesurePartie } from '../src/jeu/quetes.js';
import { prixCoffrePayant, NIVEAU_MAX, NIVEAU_MAX_BONUS, maxArmes, maxBonus } from '../src/jeu/regles.js';

const args = process.argv.slice(2);
const SANS_TIRET = args.includes('--sans-tiret');
const HUMAIN = args.includes('--humain');
const CAMPAGNE = args.includes('--campagne');
const DEBUT = args.includes('--debut');
const CAUCHEMAR = args.includes('--cauchemar'); // mode Cauchemar (regles.js)
const INVINCIBLE = args.includes('--invincible'); // pour mesurer la progression seule
const n = Number(args.find((a) => /^\d+$/.test(a)) || 3);
// --seul=K : ne joue que la partie K (même graine que dans la série)
const SEUL = Number(args.find((a) => a.startsWith('--seul='))?.slice(7) || 0);
// --limite=55 : durée maximale simulée (en minutes)
const LIMITE = Number(args.find((a) => a.startsWith('--limite='))?.split('=')[1] || 45);

const PRIORITE_BONUS = ['puissance', 'cadence', 'multiplicite', 'vitalite', 'zone', 'armure', 'duree', 'chance', 'vitesse', 'regeneration', 'aimant', 'croissance', 'malediction'];
const PRIORITE_LEG = ['renaissance', 'coupFatal', 'detonateur', 'chaine', 'bouclier', 'couronne', 'givre', 'fievre', 'trefle', 'vampire', 'pendule', 'tresor'];

function noter(etat, c) {
  const j = etat.joueur;
  const r = (c.rarete || 0) * 1.5;
  if (c.type === 'arme') return r + (c.niveau > 1 ? 10 : j.armes.length < 5 ? 9 : 3);
  if (c.type === 'bonus') {
    const combo = j.armes.some((a) => ARMES[a.id].combo?.bonus === c.id);
    return r + (combo ? 6 : 0) + (13 - PRIORITE_BONUS.indexOf(c.id)) * 0.4;
  }
  if (c.type === 'legendaire') return 20 - PRIORITE_LEG.indexOf(c.id);
  return 1;
}
const meilleur = (etat, choix) => [...choix].sort((a, b) => noter(etat, b) - noter(etat, a))[0];

function vers(j, cible, force) {
  const d = Math.hypot(cible.x - j.x, cible.y - j.y) || 1;
  return { x: ((cible.x - j.x) / d) * force, y: ((cible.y - j.y) / d) * force };
}

// Fuit les ennemis proches, tourne en rond ; au calme, va charger les
// sanctuaires, casser les caisses, ramasser gemmes et coffres.
function pilote(etat) {
  const j = etat.joueur;
  let fx = 0;
  let fy = 0;
  for (const e of etat.ennemis) {
    const dx = j.x - e.x;
    const dy = j.y - e.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 220 * 220) continue;
    const d = Math.sqrt(d2) || 1;
    const w = ((e.r + 26) * (e.r + 26)) / d2;
    fx += (dx / d) * w;
    fy += (dy / d) * w;
  }
  for (const b of etat.tirsEnnemis) {
    const dx = j.x - b.x;
    const dy = j.y - b.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 120 * 120) continue;
    const d = Math.sqrt(d2) || 1;
    fx += (dx / d) * (900 / d2);
    fy += (dy / d) * (900 / d2);
  }
  // Couloir d'une nuée de rats : en sortir par le côté le plus proche (comme
  // un joueur qui voit la bande rouge), et ne pas s'y attarder.
  let couloir = false;
  for (const r of etat.ruees) {
    if (!r.etape) continue;
    const lat = (j.x - r.x) * -r.dy + (j.y - r.y) * r.dx;
    const marge = 160 + 40 - Math.abs(lat);
    if (marge <= 0) continue;
    couloir = true;
    const s = lat >= 0 ? 1 : -1;
    fx += -r.dy * s * 6;
    fy += r.dx * s * 6;
  }
  const danger = couloir ? 2 : Math.hypot(fx, fy); // (dans un couloir : pas de détour pour ramasser)
  if (!SANS_TIRET && danger > 3 && j.tiretCharges > 0) etat.entree.tiret = true;
  const a = etat.temps * 0.3;
  fx += Math.cos(a) * 0.3;
  fy += Math.sin(a) * 0.3;
  if (danger < 1.6) {
    const s = etat.sanctuaires.find((x) => !x.fait && x.type !== 'defi' && Math.hypot(x.x - j.x, x.y - j.y) < 800);
    if (s && Math.hypot(s.x - j.x, s.y - j.y) > s.r * 0.5) {
      const v = vers(j, s, 1.4);
      fx += v.x;
      fy += v.y;
    } else if (s) {
      fx *= 0.3;
      fy *= 0.3;
    }
  }
  if (danger < 0.9) {
    let cible = null;
    let md = 400 * 400;
    const prix = prixCoffrePayant(etat.temps);
    for (const o of [...etat.objets, ...etat.cassables, ...etat.gemmes]) {
      if (o.type === 'coffrePayant' && etat.or < prix) continue; // pas de quoi payer
      const d = (o.x - j.x) ** 2 + (o.y - j.y) ** 2;
      if (d < md) {
        md = d;
        cible = o;
      }
    }
    if (cible) {
      const v = vers(j, cible, 0.7);
      fx += v.x;
      fy += v.y;
    }
  }
  return { x: fx, y: fy };
}

const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function partie(graine, { immobile = false, debloques = null, meta = {}, quetesFaites = [], totaux = {}, limite = LIMITE * 60 } = {}) {
  const etat = nouvellePartie({ graine, debloques, meta, quetesFaites, totaux, cauchemar: CAUCHEMAR });
  if (INVINCIBLE && !immobile) etat.joueur.invincible = true;
  const dt = 1 / 60;
  let rapport = 300;
  const lignes = [];
  let pvMin = Infinity;
  let v = { x: 0, y: 0 };
  let prochaine = 0;
  let pire = 0;
  const jalons = {}; // moments où les armes, puis les bonus, sont tous au max
  // Objets obtenus, en exemplaires, selon d'où ils viennent (pour l'équilibrage)
  const nObjets = () => Object.values(etat.joueur.legendaires).reduce((a, b) => a + b, 0);
  const sources = {};
  const niveauxTotaux = () => etat.joueur.armes.reduce((s, a) => s + a.niveau, 0) + Object.values(etat.joueur.bonus).reduce((s, x) => s + x, 0);
  const montees = {}; // niveaux d'armes et de bonus gagnés, par source
  const compter = (src, f) => {
    const avant = nObjets();
    const nAvant = niveauxTotaux();
    f();
    const d = nObjets() - avant;
    if (d > 0) sources[src] = (sources[src] || 0) + d;
    const m = niveauxTotaux() - nAvant;
    if (m > 0) montees[src.replace('coffre ', '')] = (montees[src.replace('coffre ', '')] || 0) + m;
  };
  etat.sourcesObjets = sources;
  etat.montees = montees;
  while (etat.temps < limite) {
    if (etat.fin === 'victoire') continuerSansFin(etat);
    if (etat.fin) break;
    if (!immobile && (!HUMAIN || etat.temps >= prochaine)) {
      v = pilote(etat);
      if (HUMAIN) {
        prochaine = etat.temps + 0.2;
        const ang = Math.atan2(v.y, v.x) + (Math.random() - 0.5) * 0.9;
        const l = Math.hypot(v.x, v.y);
        v = { x: Math.cos(ang) * l, y: Math.sin(ang) * l };
      }
    }
    etat.entree.x = v.x;
    etat.entree.y = v.y;
    const t0 = performance.now();
    pas(etat, dt);
    const duree = performance.now() - t0;
    if (duree > 500) console.log(`  pas lent : ${duree.toFixed(0)} ms à ${mmss(etat.temps)} (ennemis ${etat.ennemis.length}, objets ${etat.objets.length})`);
    pire = Math.max(pire, duree);
    pvMin = Math.min(pvMin, etat.joueur.pv / etat.joueur.pvMax);
    etat.evenements.length = 0;
    while (etat.coffresEnAttente.length) {
      const sorte = etat.coffresEnAttente.shift();
      compter(`coffre ${sorte}`, () => {
        if (sorte === 'legendaire') {
          const { choix } = ouvrirCoffreLegendaire(etat);
          appliquerChoix(etat, meilleur(etat, choix));
        } else ouvrirCoffre(etat, sorte);
      });
    }
    while (etat.sanctuairesEnAttente.length) compter('sanctuaire', () => appliquerChoix(etat, meilleur(etat, proposerChoix(etat, { rareteMin: etat.sanctuairesEnAttente.shift(), chance: 0.2 }))));
    if (etat.teleportEnAttente) voyager(etat); // passage d'un portail
    // Dans la clairière du marchand : achète ce qu'il peut, du plus utile au
    // moins utile, puis repasse aussitôt le portail.
    if (etat.zone) {
      const etal = [...etat.zone.etal].sort((a, b) => noter(etat, b) - noter(etat, a));
      let achats = [];
      compter('marchand', () => (achats = etal.filter((o) => acheterAuMarchand(etat, o)).map((o) => o.id)));
      lignes.push(`  ${mmss(etat.temps)}  marchand : ${Math.round(etat.or)} pièces restantes, étal ${etal.map((o) => `${o.id} ${o.prix}`).join(', ')}${achats.length ? ` → achète ${achats.join(', ')}` : ' → rien'}`);
      quitterClairiere(etat);
    }
    while (etat.niveauxEnAttente > 0) {
      etat.niveauxEnAttente--;
      compter('niveau', () => appliquerChoix(etat, meilleur(etat, proposerChoix(etat))));
    }
    {
      const j = etat.joueur;
      if (!jalons.armes && j.armes.length >= maxArmes(j) && j.armes.every((a) => a.niveau >= NIVEAU_MAX || ARMES[a.id].evolution)) jalons.armes = etat.temps;
      const b = Object.entries(j.bonus).filter(([k]) => k !== 'malediction' && k !== 'multiplicite' && k !== 'emplacement');
      if (!jalons.bonus && b.length >= maxBonus(j) && b.every(([, x]) => x >= NIVEAU_MAX_BONUS)) jalons.bonus = etat.temps;
      etat.jalons = jalons;
      if (etat.niveau10 === undefined && etat.temps >= 600) etat.niveau10 = j.niveau;
      if (etat.niveau18 === undefined && etat.temps >= 1080) etat.niveau18 = j.niveau;
    }
    if (etat.temps >= rapport) {
      const j = etat.joueur;
      lignes.push(
        `  ${mmss(etat.temps)}  niv ${String(j.niveau).padStart(3)}  pv ${String(Math.round(j.pv)).padStart(4)}/${j.pvMax}  ennemis ${String(etat.ennemis.length).padStart(3)}  battus ${String(etat.stats.battus).padStart(6)}  or ${String(Math.round(etat.or)).padStart(4)}  ${j.armes.map((a) => a.id + a.niveau).join(' ')} · ${Object.entries(j.bonus).map(([k, x]) => k.slice(0, 4) + x).join(' ')}`,
      );
      rapport += 300;
    }
  }
  return { etat, lignes, pvMin, pire };
}

function resume(etat, pvMin, pire) {
  const total = Object.values(etat.stats.degats).reduce((a, b) => a + b, 0) || 1;
  const parts = Object.entries(etat.stats.degats).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, x]) => `${k} ${Math.round((x / total) * 100)} %`).join(', ');
  const combos = etat.stats.chronologie.filter((c) => c.type === 'combo').map((c) => `${c.id} ${mmss(c.t)}`).join(', ') || 'aucun';
  const leg = etat.stats.chronologie.filter((c) => c.type === 'legendaire').map((c) => c.id).join(', ') || 'aucun';
  const nb = Object.values(etat.joueur.legendaires).reduce((a, b) => a + b, 0);
  const srcs = Object.entries(etat.sourcesObjets || {}).map(([k, x]) => `${k} ${x}`).join(', ');
  return `${etat.fin === 'mort' ? 'mort' : 'en vie'} à ${mmss(etat.temps)}, niveau ${etat.joueur.niveau}, ${etat.stats.battus} battus, ${Math.round(etat.or)} pièces (${Math.round(etat.stats.or)} gagnées), ${etat.stats.sanctuaires} sanctuaires, PV au plus bas ${Math.round(pvMin * 100)} %, pas le plus lent ${pire.toFixed(1)} ms\n    armes au max ${etat.jalons?.armes ? mmss(etat.jalons.armes) : '—'}, bonus au max ${etat.jalons?.bonus ? mmss(etat.jalons.bonus) : '—'}, niveau à 10:00 ${etat.niveau10 ?? '—'}, à 18:00 ${etat.niveau18 ?? '—'} · montées : ${Object.entries(etat.montees || {}).map(([k, x]) => `${k} ${x}`).join(', ')}\n    dégâts : ${parts}\n    combos : ${combos} · objets : ${leg}
    objets : ${nb} exemplaires (${srcs || 'aucun'})`;
}

if (CAMPAGNE) {
  // Un joueur qui enchaîne les parties : il achète en boutique ce qui coûte le moins.
  const sauve = { or: 0, achats: {}, quetes: [], totaux: {} };
  let minutes = 0;
  for (let k = 1; k <= n; k++) {
    const { etat } = partie(k * 7919, { debloques: debloquesDepuis(sauve.quetes), meta: sauve.achats, quetesFaites: sauve.quetes, totaux: sauve.totaux });
    sauve.totaux = cumuler(sauve.totaux, mesurePartie(etat));
    for (const id of etat.quetesReussies) {
      sauve.quetes.push(id);
      const q = QUETES.find((x) => x.id === id);
      if (q.recompense.type === 'or') sauve.or += q.recompense.valeur;
    }
    sauve.or += Math.floor(etat.or);
    for (;;) {
      const options = Object.keys(BOUTIQUE).filter((id) => (sauve.achats[id] || 0) < BOUTIQUE[id].max).map((id) => [id, prix(id, sauve.achats)]).sort((a, b) => a[1] - b[1]);
      if (!options.length || options[0][1] > sauve.or) break;
      sauve.or -= options[0][1];
      sauve.achats[options[0][0]] = (sauve.achats[options[0][0]] || 0) + 1;
    }
    minutes += etat.temps / 60;
    console.log(`Partie ${String(k).padStart(2)} (${(minutes / 60).toFixed(1)} h) : ${etat.fin === 'mort' ? 'mort' : 'en vie'} à ${mmss(etat.temps)}, niv ${etat.joueur.niveau}, +${Math.floor(etat.or)} or · quêtes ${sauve.quetes.length}/${QUETES.length} (${etat.quetesReussies.join(', ') || '—'}) · achats ${Object.values(sauve.achats).reduce((a, b) => a + b, 0)}`);
  }
} else {
  const bilan = [];
  for (let g = SEUL || 1; g <= (SEUL || n); g++) {
    const t0 = performance.now();
    const { etat, lignes, pvMin, pire } = partie(g * 7919, { debloques: DEBUT ? DEPART : null });
    bilan.push(etat);
    console.log(`Partie ${g} (${((performance.now() - t0) / 1000).toFixed(1)} s de calcul) : ${resume(etat, pvMin, pire)}`);
    if (n <= 3) console.log(lignes.join('\n'));
  }
  const tenu = bilan.map((e) => e.temps / 60);
  console.log(`Bilan : boss battu ${bilan.filter((e) => e.stats.boss > 0).length}/${n}, durée moyenne ${(tenu.reduce((a, b) => a + b, 0) / n).toFixed(1)} min, or moyen ${Math.round(bilan.reduce((s, e) => s + e.or, 0) / n)}`);
  const immobile = partie(1, { immobile: true, debloques: DEBUT ? DEPART : null });
  console.log(`Sans bouger : mort à ${mmss(immobile.etat.temps)}, niveau ${immobile.etat.joueur.niveau}`);
}
