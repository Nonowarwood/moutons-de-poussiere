import { UNIVERS } from './univers/actif.js';
// Polices pixel (libres, SIL OFL) : Jacquard pour les titres gothiques, Jersey pour le texte.
import '@fontsource/jacquard-24';
import '@fontsource/jacquard-12';
import '@fontsource/jersey-10';
import { continuerSansFin, nouvellePartie, pas } from './jeu/simulation.js';
import { appliquerChoix, bannir, ouvrirCoffre, ouvrirCoffreLegendaire, passer, proposerChoix, relancer } from './jeu/ameliorations.js';
import { tuer } from './jeu/combat.js';
import { appelerGardien } from './jeu/ennemis.js';
import { creerArme, racine } from './jeu/armes.js';
import { recalculerMod } from './jeu/bonus.js';
import { BOUTIQUE, prix } from './jeu/boutique.js';
import { acheterAuMarchand, voyager } from './jeu/marchand.js';
import { QUETES, cumuler, debloquesDepuis, mesurePartie } from './jeu/quetes.js';
import { creerRendu } from './rendu/dessin.js';
import { creerSol } from './rendu/sol.js';
import { sansTerreClairiere } from './jeu/regles.js';
import { creerInterface } from './ui/index.js';
import { creerSon } from './son.js';
import { creerEntrees } from './entrees.js';
import { charger, enregistrer } from './sauvegarde.js';
import { chargerParametres, devinerClavier, enregistrerParametres } from './parametres.js';
import { assetUrl } from './assets.js';

const debug = new URLSearchParams(location.search).has('debug');
// Teinte des menus (pièces « Dark Ages UI ») : ?teinte=original|pierre|brume
// dans l'adresse (pour comparer), gardée pour les fois suivantes.
{
  const TEINTES = ['original', 'pierre', 'brume'];
  let t = new URLSearchParams(location.search).get('teinte');
  try {
    if (TEINTES.includes(t)) localStorage.setItem('moutons-teinte', t);
    else t = localStorage.getItem('moutons-teinte');
  } catch {}
  document.documentElement.dataset.teinte = TEINTES.includes(t) ? t : 'brume';
}
// Pointeur : au clic, la flèche s'enfonce et lance des éclats (4 images, pointe en (16, 12)).
{
  const style = document.documentElement.style;
  const image = (n) => `image-set(url('${assetUrl(`/ui/curseur/${n}-2.png`)}') 1x, url('${assetUrl(`/ui/curseur/${n}-4.png`)}') 2x) 16 12, auto`;
  let minuterie = null;
  addEventListener('mousedown', () => {
    clearTimeout(minuterie);
    let i = 1;
    const suite = () => {
      if (i > 4) return style.removeProperty('--curseur');
      style.setProperty('--curseur', image(`clic-${i++}`));
      minuterie = setTimeout(suite, 55);
    };
    suite();
  });
}
// choix du héros avant la partie (écran et personnages gardés, mais mis de
// côté pour l'instant : on joue Dong Man). Passer à true pour le remettre.
const CHOIX_HEROS = false;
const heros = () => (CHOIX_HEROS ? sauvegarde.personnage : 'acier');
const params = chargerParametres();
const toileMonde = document.getElementById('monde');
const solMonde = UNIVERS.sol?.tuiles ? creerSol(UNIVERS.sol, (x, y) => sansTerreClairiere(x * UNIVERS.pixel, y * UNIVERS.pixel)) : null;
const rendu = creerRendu(toileMonde);
// Mort du chevalier (UNIVERS.agonie) : ralenti et monde qui se désature, puis l'écran de fin.
let agonie = null;
function finAgonie() {
  agonie = null;
  toileMonde.style.filter = '';
  toileMonde.style.transform = '';
}
const son = creerSon(params);
const ui = creerInterface({ son });
const entrees = creerEntrees(surTouche);
const sauvegarde = charger();
// Les quêtes ont changé : on ne garde que celles qui existent encore.
sauvegarde.quetes = sauvegarde.quetes.filter((id) => QUETES.some((q) => q.id === id));
if (sauvegarde.depense === null) sauvegarde.depense = estimerDepense(sauvegarde.achats);
enregistrer(sauvegarde);

// ---------- Réglages ----------

function appliquerParametres() {
  son.regler({ volume: params.volume, muet: params.muet });
  rendu.regler({ secousses: params.secousses, nombres: params.nombres, lumieres: params.lumieres, relief: params.relief, effets: params.effets, armure: params.armure });
}
appliquerParametres();
devinerClavier();

function changerParametre(cle, valeur) {
  params[cle] = valeur;
  enregistrerParametres(params);
  appliquerParametres();
}

// ---------- Record et carnet ----------

const CLE_RECORD = 'moutons-record';
const CLE_PARTIES = 'moutons-parties';
function lireRecord() {
  try {
    return Number(localStorage.getItem(CLE_RECORD)) || 0;
  } catch {
    return 0;
  }
}
function lireParties() {
  try {
    return JSON.parse(localStorage.getItem(CLE_PARTIES) || '[]');
  } catch {
    return [];
  }
}

let etat = null;
let mode = 'titre'; // titre | jeu | choix | coffre | transition | marchand | pause | fin | menu
const PAS = 1 / 60;

// ---------- Progression entre les parties ----------

// Verse dans la sauvegarde ce que la partie a rapporté depuis la dernière fois
// (on peut encaisser à la victoire, puis encore à la fin du mode sans fin).
function encaisser() {
  if (!etat) return 0;
  const r = mesurePartie(etat);
  const instantane = { ...r, combos: [...r.combos] };
  sauvegarde.totaux = cumuler(sauvegarde.totaux, instantane, etat.dejaCompte);
  etat.dejaCompte = instantane;
  const or = Math.floor(etat.or) - (etat.orCompte || 0);
  etat.orCompte = Math.floor(etat.or);
  sauvegarde.or += or;
  enregistrer(sauvegarde);
  return or;
}

// Carnet des parties (les 30 dernières), pour pouvoir les analyser ensuite
// (python3 -I scripts/lire-sauvegarde.py).
function archiver() {
  if (!etat || etat.archive || etat.temps < 20) return;
  etat.archive = true;
  const j = etat.joueur;
  const arrondi = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));
  const resume = {
    date: new Date().toISOString(),
    fin: etat.fin || 'abandon',
    personnage: j.personnage,
    sansFin: etat.sansFin,
    temps: Math.round(etat.temps),
    niveau: j.niveau,
    battus: etat.stats.battus,
    or: Math.floor(etat.or),
    sanctuaires: etat.stats.sanctuaires,
    degats: arrondi(etat.stats.degats),
    parMinute: etat.stats.parMinute.map(arrondi),
    chronologie: etat.stats.chronologie,
    armes: j.armes.map((a) => ({ id: a.id, niveau: a.niveau, gains: arrondi(Object.fromEntries(Object.entries(a.gains).map(([k, v]) => [k, v * 100]))) })),
    bonus: { ...j.bonus },
    legendaires: { ...j.legendaires },
    achats: { ...j.meta },
    quetes: etat.quetesReussies,
  };
  try {
    const liste = lireParties();
    liste.push(resume);
    localStorage.setItem(CLE_PARTIES, JSON.stringify(liste.slice(-30)));
  } catch {
    /* pas de carnet, ce n'est pas grave */
  }
}

function terminerPartie() {
  if (!etat || etat.archive) return;
  if (etat.temps >= 20) encaisser();
  archiver();
}

function quetesReussie(id) {
  if (sauvegarde.quetes.includes(id)) return;
  sauvegarde.quetes.push(id);
  const q = QUETES.find((x) => x.id === id);
  if (q?.recompense.type === 'or') sauvegarde.or += q.recompense.valeur;
  enregistrer(sauvegarde);
  ui.annoncerQuete(id);
}

function acheter(id) {
  const p = prix(id, sauvegarde.achats);
  const niv = sauvegarde.achats[id] || 0;
  if (niv >= BOUTIQUE[id].max || sauvegarde.or < p) return false;
  sauvegarde.or -= p;
  sauvegarde.depense += p;
  sauvegarde.achats[id] = niv + 1;
  enregistrer(sauvegarde);
  return true;
}

// Pour les sauvegardes d'avant le remboursement : ce que les achats ont dû coûter.
function estimerDepense(achats) {
  const refait = {};
  let total = 0;
  for (const [id, n] of Object.entries(achats)) {
    for (let k = 0; k < n && BOUTIQUE[id]; k++) {
      total += prix(id, refait);
      refait[id] = (refait[id] || 0) + 1;
    }
  }
  return total;
}

function rembourser() {
  const rendues = sauvegarde.depense;
  sauvegarde.or += rendues;
  sauvegarde.depense = 0;
  sauvegarde.achats = {};
  enregistrer(sauvegarde);
  return rendues;
}

// ---------- Sauvegarde : copier, coller, effacer ----------

function exporter() {
  return JSON.stringify({ jeu: 'moutons-de-poussiere', version: 1, sauvegarde, record: lireRecord(), parties: lireParties(), parametres: params });
}

function remplacerSauvegarde(nouvelle) {
  for (const k of Object.keys(sauvegarde)) delete sauvegarde[k];
  Object.assign(sauvegarde, nouvelle);
  if (sauvegarde.depense === null) sauvegarde.depense = estimerDepense(sauvegarde.achats);
  enregistrer(sauvegarde);
}

function importer(texte) {
  let d;
  try {
    d = JSON.parse(texte.trim());
  } catch {
    return false;
  }
  if (d?.jeu !== 'moutons-de-poussiere' || !d.sauvegarde) return false;
  try {
    localStorage.setItem('moutons-sauvegarde', JSON.stringify(d.sauvegarde));
    localStorage.setItem(CLE_RECORD, String(Number(d.record) || 0));
    localStorage.setItem(CLE_PARTIES, JSON.stringify(Array.isArray(d.parties) ? d.parties.slice(-30) : []));
  } catch {
    return false;
  }
  remplacerSauvegarde(charger());
  return true;
}

function effacer() {
  try {
    for (const k of ['moutons-sauvegarde', CLE_RECORD, CLE_PARTIES]) localStorage.removeItem(k);
  } catch {
    /* rien */
  }
  remplacerSauvegarde(charger());
}

async function basculerPleinEcran() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    /* refusé par le navigateur */
  }
}

// ---------- Écrans hors partie ----------

function titre() {
  finAgonie();
  terminerPartie();
  mode = 'menu';
  ui.montrerHud(false);
  etat = null;
  ui.afficherTitre({
    actions: {
      jouer: CHOIX_HEROS ? choisirHeros : () => lancer({ cauchemar: false }),
      ...(cauchemarDebloque() ? { cauchemar: () => lancer({ cauchemar: true }) } : {}),
      boutique: () => boutique(titre),
      quetes: () => quetes(titre),
      collection: () => ui.afficherCollection(sauvegarde, titre),
      statistiques: () => ui.afficherStatistiques(sauvegarde, lireParties(), lireRecord(), titre),
      parametres: () => parametres(titre),
      credits: () => ui.afficherCredits(titre),
    },
    sauvegarde,
    parametres: params,
    record: lireRecord(),
  });
}

function boutique(retour) {
  mode = 'menu';
  ui.montrerHud(false);
  ui.afficherBoutique(sauvegarde, { acheter, rembourser, depense: () => sauvegarde.depense }, retour);
}

function quetes(retour) {
  mode = 'menu';
  ui.afficherQuetes(sauvegarde, retour);
}

// Depuis le titre ou la pause (la partie reste en pause pendant ce temps).
function parametres(retour) {
  ui.afficherParametres(params, { changer: changerParametre, pleinEcran: basculerPleinEcran, exporter, importer, effacer }, retour);
}

// ---------- Partie ----------

// Choix du héros, puis la partie ; le choix est gardé pour « Rejouer ».
function choisirHeros() {
  mode = 'menu';
  ui.afficherPersonnages(sauvegarde.personnage, {
    choisir: (id) => {
      sauvegarde.personnage = id;
      enregistrer(sauvegarde);
      lancer();
    },
    retour: titre,
  });
}

// Mode Cauchemar (regles.js, CAUCHEMAR) : proposé au titre une fois le boss
// battu ; « Rejouer » relance dans le même mode.
const cauchemarDebloque = () => (sauvegarde.totaux?.boss || 0) > 0;
let enCauchemar = false;

function lancer(opts = {}) {
  if (opts.cauchemar !== undefined) enCauchemar = opts.cauchemar && cauchemarDebloque();
  finAgonie();
  terminerPartie();
  etat = nouvellePartie({
    meta: sauvegarde.achats,
    debloques: debloquesDepuis(sauvegarde.quetes),
    quetesFaites: sauvegarde.quetes,
    totaux: sauvegarde.totaux,
    personnage: heros(),
    cauchemar: enCauchemar,
  });
  // Où est la terre battue (le décor y pousse moins) : tuile du sol sous (x, y).
  if (solMonde) etat.monde.terre = (x, y) => solMonde.terreBrute(Math.floor(x / (UNIVERS.pixel ?? 1) / UNIVERS.sol.taille), Math.floor(y / (UNIVERS.pixel ?? 1) / UNIVERS.sol.taille));
  rendu.choisirPersonnage(etat.joueur.personnage);
  rendu.reinitialiser();
  ui.cacherEcran();
  ui.montrerHud(true);
  mode = 'jeu';
}

function vider() {
  rendu.evenements(etat.evenements);
  son.evenements(etat.evenements);
  for (const ev of etat.evenements) {
    if (ev.type === 'annonce') ui.annoncer(ev.cle, ev.fort);
    else if (ev.type === 'poker') ui.mainJouee(ev);
    else if (ev.type === 'quete') quetesReussie(ev.id);
  }
  etat.evenements.length = 0;
}

function afficherChoix(choix, opts, titreEcran, sous) {
  mode = 'choix';
  ui.afficherChoix(
    etat,
    choix,
    (c) => {
      if (c) appliquerChoix(etat, c);
      vider();
      reprendre();
    },
    {
      titre: titreEcran,
      sous,
      actions: {
        relancer: (liste) => relancer(etat, liste, opts),
        bannir: (liste, i) => bannir(etat, liste, i, opts),
        passer: () => passer(etat),
      },
    },
  );
}

// Ouvre l'écran qui attend (fin, portail, coffre, marchand, sanctuaire, niveau). Renvoie true si le jeu s'arrête.
function ouvrirSuivant() {
  if (!etat) return false;
  if (etat.fin) {
    if (etat.fin === 'mort' && UNIVERS.agonie && !agonie?.fini) {
      if (!agonie) {
        agonie = { t: 0 };
        mode = 'agonie';
      }
      return true;
    }
    mode = 'fin';
    const victoire = etat.fin === 'victoire';
    encaisser();
    if (!victoire) archiver();
    const ancien = lireRecord();
    const nouveau = etat.temps > ancien;
    if (nouveau) {
      try {
        localStorage.setItem(CLE_RECORD, String(etat.temps));
      } catch {
        /* pas de record */
      }
    }
    ui.afficherFin(etat, {
      rejouer: lancer,
      menu: titre,
      boutique: () => boutique(titre),
      continuer: () => {
        continuerSansFin(etat);
        finAgonie();
        ui.cacherEcran();
        ui.annoncer('sansFin', true);
        mode = 'jeu';
      },
      orGagne: Math.floor(etat.or),
      quetes: etat.quetesReussies,
      record: { ancien, nouveau },
    });
    return true;
  }
  if (etat.teleportEnAttente) {
    // Passage d'un portail : le ciel de l'heure couvre l'écran, le voyage se fait dessous.
    mode = 'transition';
    entrees.vider();
    const vers = etat.teleportEnAttente;
    ui.jouerTransition({
      temps: etat.temps,
      titre: UNIVERS.transition.titres[vers],
      milieu: () => {
        voyager(etat);
        vider();
      },
      fin: () => {
        if (mode !== 'transition') return; // (partie quittée entre-temps)
        mode = 'jeu';
        ouvrirSuivant();
      },
    });
    return true;
  }
  if (etat.coffresEnAttente.length) {
    const sorte = etat.coffresEnAttente.shift();
    if (sorte === 'legendaire') {
      const res = ouvrirCoffreLegendaire(etat);
      vider();
      const choisirObjet = () => afficherChoix(res.choix, { categorie: 'legendaire', n: 3 }, 'Coffre légendaire !', 'Choisis un objet légendaire');
      if (res.combo) {
        mode = 'coffre';
        ui.afficherCoffre({ ...res.combo, or: res.or }, choisirObjet);
      } else choisirObjet();
    } else {
      const res = ouvrirCoffre(etat, sorte);
      vider();
      mode = 'coffre';
      ui.afficherCoffre(res, reprendre);
    }
    return true;
  }
  if (etat.marchandEnAttente) {
    etat.marchandEnAttente = false;
    if (!etat.zone) return false;
    mode = 'marchand';
    etat.zone.pres = false; // plus d'invite « E Parler » pendant la conversation
    ui.afficherMarchand(etat, etat.zone.etal, {
      acheter: (offre) => {
        const ok = acheterAuMarchand(etat, offre);
        vider();
        return ok;
      },
      partir: reprendre,
    });
    return true;
  }
  if (etat.sanctuairesEnAttente.length) {
    const rareteMin = etat.sanctuairesEnAttente.shift();
    const opts = { rareteMin, chance: 0.2 };
    afficherChoix(proposerChoix(etat, opts), opts, rareteMin >= 2 ? 'Sanctuaire doré !' : 'Sanctuaire !', rareteMin >= 2 ? 'Au moins Épique, au choix' : 'Une amélioration au choix');
    return true;
  }
  if (etat.niveauxEnAttente > 0) {
    etat.niveauxEnAttente--;
    afficherChoix(proposerChoix(etat), {});
    return true;
  }
  return false;
}

function reprendre() {
  ui.cacherEcran();
  mode = 'jeu';
  ouvrirSuivant();
}

function montrerPause() {
  mode = 'pause';
  ui.afficherPause(etat, { reprendre, parametres: () => parametres(montrerPause), recommencer: lancer, quitter: titre });
}

function pauser() {
  if (mode !== 'jeu') return;
  entrees.vider();
  montrerPause();
}

function surTouche(code, ev) {
  son.activer();
  const lettre = ev.key.length === 1 ? ev.key.toLowerCase() : '';
  if (lettre === 'm' && !ui.ouvert()) {
    changerParametre('muet', son.basculer());
    return;
  }
  if (ui.touche(code, ev)) return;
  if (mode !== 'jeu') return;
  if (code === 'Escape' || lettre === 'p') return pauser();
  if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
    etat.entree.tiret = true;
    return;
  }
  // Méga-dash sur E (R aussi, l'ancienne touche). Les objets à usage limité
  // (src/jeu/consommables.js) sont retirés pour l'instant : plus de touche pour eux.
  if ((code === 'KeyE' || code === 'KeyR') && !ev.ctrlKey && !ev.metaKey) {
    etat.entree.megaTiret = true;
    return;
  }
  if (!debug) return;
  // Raccourcis de test (?debug dans l'adresse)
  if (lettre === 'n') {
    etat.joueur.niveau++;
    etat.niveauxEnAttente++;
    ouvrirSuivant();
  } else if (lettre === 't') etat.temps += 60;
  else if (lettre === 'k') for (const e of etat.ennemis) tuer(etat, e);
  else if (lettre === 'i') etat.joueur.invincible = !etat.joueur.invincible;
  else if (lettre === 'c') {
    etat.coffresEnAttente.push('normal');
    ouvrirSuivant();
  } else if (lettre === 'l') {
    etat.coffresEnAttente.push('legendaire');
    ouvrirSuivant();
  } else if (lettre === 'g') etat.or += 500;
  else if (lettre === 'h') etat.monde.prochainSanctuaire = 0;
  else if (lettre === 'y') etat.monde.prochainPortail = 0; // un portail du marchand tout de suite
  else if (lettre === 'u') {
    if (!etat.zone) etat.teleportEnAttente = 'clairiere'; // droit dans la clairière du marchand
    ouvrirSuivant();
  }
  // (objets à usage limité retirés pour l'instant : plus de touche « o » pour lâcher un coffre à objet)
  else if (lettre === 'x') appelerGardien(etat); // gardien suivant (crapaud, golem…)
  else if (lettre === 'v') {
    // Armes du 2 déc. 2026 : 1er appui = les 4 de base, 2e = leurs évolutions, et ainsi de suite.
    const j = etat.joueur;
    const base = ['hache', 'eclats', 'grenade', 'baguette'];
    const evoluees = ['moisson', 'lames', 'poudriere', 'sceptre'];
    const ids = j.armes.length && j.armes.every((a, i) => a.id === base[i]) ? evoluees : base;
    j.armes = ids.map(creerArme);
    recalculerMod(j);
  }
  else if (lettre === 'j') {
    // Enchantement : passe au palier suivant (puis revient à zéro)
    const p = UNIVERS.enchantement?.paliers || [];
    const suivant = p.find((v) => v > etat.stats.battus);
    etat.stats.battus = suivant ?? 0;
  }
}

// Banc d'essai (mode debug) : une scène chargée, toujours la même, pour mesurer la fluidité.
function mettreEnScene() {
  const j = etat.joueur;
  j.invincible = true;
  j.xp = -1e15; // pas de montée de niveau pendant la mesure
  etat.temps = 1300;
  etat.directeur.faits = 999;
  etat.monde.prochainSanctuaire = 1e9;
  etat.monde.prochainPortail = 1e9;
  j.armes = ['orage', 'rafale', 'maree', 'faisceau', 'anneau', 'halo'].map((id) => {
    const a = creerArme(id);
    a.niveau = 20;
    for (const st of racine(id).gains) a.gains[st] = { degats: 2, recharge: 0.6, nombre: 2, perce: 2, rebonds: 2 }[st] ?? 0.4;
    return a;
  });
  for (const b of ['puissance', 'cadence', 'zone', 'duree', 'chance', 'vitalite']) {
    j.bonus[b] = 10;
    j.valeurs[b] = 10;
  }
  recalculerMod(j);
}

// En mode test, l'état est lisible depuis la console (window.jeu.etat).
let perf = null;
let fige = false; // mesure : on dessine toujours la même scène
if (debug) window.jeu = { get etat() { return etat; }, get perf() { return perf; }, get mode() { return mode; }, sauvegarde, mettreEnScene, figer: (v) => (fige = v), effets: (v) => rendu.regler({ effets: v }), regler: (o) => rendu.regler(o) };

window.addEventListener('blur', () => params.pauseAuto && pauser());
document.addEventListener('visibilitychange', () => document.hidden && params.pauseAuto && pauser());
window.addEventListener('beforeunload', () => terminerPartie());

let avant = performance.now();
let reste = 0;
let fps = 60;
let mesure = { pas: 0, nbPas: 0, dessin: 0, images: 0, pire: 0 };
function boucle(t) {
  const dt = Math.min((t - avant) / 1000, 0.1);
  avant = t;
  fps += (1 / Math.max(dt, 0.001) - fps) * 0.05;
  mesure.pire = Math.max(mesure.pire, dt * 1000);
  // Mort : le monde continue au ralenti en perdant ses couleurs, puis l'écran de fin.
  if (etat && mode === 'agonie') {
    const A = UNIVERS.agonie;
    agonie.t += dt;
    const k = Math.min(1, agonie.t / A.duree);
    reste += dt * A.ralenti;
    while (reste >= PAS) {
      pas(etat, PAS);
      reste -= PAS;
      vider();
    }
    toileMonde.style.filter = `grayscale(${k.toFixed(3)}) brightness(${(1 - 0.35 * k).toFixed(3)}) contrast(${(1 + 0.12 * k).toFixed(3)})`;
    toileMonde.style.transform = `scale(${(1 + A.zoom * k * (2 - k)).toFixed(4)})`;
    if (agonie.t >= A.duree) {
      agonie.fini = true;
      reste = 0;
      ouvrirSuivant();
    }
  }
  // Gel d'impact : la partie s'arrête quelques images sur les gros coups.
  let gelImpact = etat && mode === 'jeu' && !fige && rendu.gele(dt);
  if (gelImpact) reste = 0;
  if (etat && mode === 'jeu' && !fige && !gelImpact) {
    etat.entree.x = entrees.x();
    etat.entree.y = entrees.y();
    reste += dt;
    let n = 0;
    while (reste >= PAS && n < 5) {
      const t0 = performance.now();
      pas(etat, PAS);
      mesure.pas += performance.now() - t0;
      mesure.nbPas++;
      reste -= PAS;
      n++;
      vider();
      if (ouvrirSuivant()) {
        reste = 0;
        break;
      }
      if (rendu.enGel()) {
        gelImpact = true;
        reste = 0;
        break;
      }
    }
    if (n >= 5) reste = 0;
  }
  const t1 = performance.now();
  rendu.dessiner(etat, mode === 'jeu' && !fige && !gelImpact ? dt : mode === 'agonie' ? dt * UNIVERS.agonie.ralenti : 0, t / 1000);
  mesure.dessin += performance.now() - t1;
  if (++mesure.images >= 120) {
    // Moyennes sur 120 images (mode debug) : calcul d'un pas, dessin d'une image, pire image.
    perf = { pas: mesure.pas / Math.max(1, mesure.nbPas), dessin: mesure.dessin / mesure.images, fps, pire: mesure.pire };
    mesure = { pas: 0, nbPas: 0, dessin: 0, images: 0, pire: 0 };
  }
  if (etat) {
    ui.majHud(etat, rendu.vueMonde());
    if (debug && perf) ui.majBas(`${Math.round(fps)} i/s · pire image ${perf.pire.toFixed(0)} ms · pas ${perf.pas.toFixed(2)} ms · dessin ${perf.dessin.toFixed(2)} ms · ${etat.ennemis.length} ennemis · ${etat.projectiles.length} projectiles${etat.joueur.invincible ? ' · invincible' : ''}`);
    else ui.majBas(params.fps && perf ? `${Math.round(fps)} i/s` : '');
  }
  requestAnimationFrame(boucle);
}

titre();
// La toile en a besoin tout de suite pour les chiffres de dégâts.
for (const p of ['10px "Jersey 10"', '24px "Jacquard 12"', '48px "Jacquard 24"']) document.fonts?.load(p).catch(() => {});
requestAnimationFrame(boucle);
