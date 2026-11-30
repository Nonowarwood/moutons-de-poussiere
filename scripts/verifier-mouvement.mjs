import assert from 'node:assert/strict';
import { nouvellePartie, pas } from '../src/jeu/simulation.js';
import { blesserJoueur } from '../src/jeu/combat.js';
import { MOUVEMENT } from '../src/jeu/regles.js';

const dt = 1 / 60;
const avancer = (etat, images) => {
  for (let i = 0; i < images; i++) {
    pas(etat, dt);
    etat.evenements.length = 0;
  }
};

const deplacement = nouvellePartie({ graine: 1 });
deplacement.entree.x = 1;
pas(deplacement, dt);
const vitessePremiereImage = Math.hypot(deplacement.joueur.vx, deplacement.joueur.vy);
avancer(deplacement, 19);
const vitesseCourse = Math.hypot(deplacement.joueur.vx, deplacement.joueur.vy);
assert.ok(vitessePremiereImage > 0 && vitessePremiereImage < vitesseCourse, 'le mouvement accélère au lieu de changer instantanément de vitesse');
assert.ok(vitesseCourse > MOUVEMENT.vitesse * 0.9, 'le joueur rejoint sa vitesse de course');
deplacement.entree.x = 0;
deplacement.entree.y = 0;
const vitesseAvantFreinage = Math.hypot(deplacement.joueur.vx, deplacement.joueur.vy);
pas(deplacement, dt);
const vitesseApresFreinage = Math.hypot(deplacement.joueur.vx, deplacement.joueur.vy);
assert.ok(vitesseApresFreinage > 0 && vitesseApresFreinage < vitesseAvantFreinage, 'le joueur ralentit avec une courte glissade');

const dash = nouvellePartie({ graine: 2 });
dash.entree.x = 1;
dash.entree.tiret = true;
pas(dash, dt);
assert.equal(dash.joueur.tiretCharges, 1, 'un dash consomme une charge');
assert.ok(dash.joueur.tiretActif > 0, 'le dash devient actif');
assert.ok(dash.joueur.x > MOUVEMENT.tiret.vitesse * dt * 0.9, 'le dash propulse immédiatement le joueur');
assert.ok(dash.joueur.intouchable > 0.25, 'le dash protège réellement des dégâts');
const pvAvantDash = dash.joueur.pv;
blesserJoueur(dash, 10);
assert.equal(dash.joueur.pv, pvAvantDash, 'les dégâts sont ignorés pendant l’invulnérabilité du dash');
assert.ok(dash.evenements.some((ev) => ev.type === 'tiret'), 'le démarrage du dash émet son événement');
dash.evenements.length = 0;
avancer(dash, Math.ceil(MOUVEMENT.tiret.duree / dt));

dash.entree.tiret = true;
pas(dash, dt);
assert.equal(dash.joueur.tiretCharges, 0, 'la seconde charge permet un deuxième dash');
dash.evenements.length = 0;
avancer(dash, Math.ceil(MOUVEMENT.tiret.duree / dt));

let images = 0;
while (dash.joueur.tiretCharges === 0 && images++ < 180) avancer(dash, 1);
assert.equal(dash.joueur.tiretCharges, 1, 'la première charge revient après son délai');
assert.ok(dash.joueur.tiretRecharge > 0, 'la seconde charge a son propre délai de recharge');
images = 0;
while (dash.joueur.tiretCharges < MOUVEMENT.tiret.charges && images++ < 180) avancer(dash, 1);
assert.equal(dash.joueur.tiretCharges, MOUVEMENT.tiret.charges, 'les deux charges se rechargent successivement');

const mega = nouvellePartie({ graine: 3 });
mega.entree.x = 1;
mega.ennemis.push({ id: 1, type: 'base', x: 12, y: 0, r: 10, pv: 200, pvMax: 200, recul: 1, vitesse: 0, dps: 0, vx: 0, vy: 0, lent: 0, gele: 0, mort: false, flash: 0 });
mega.entree.megaTiret = true;
pas(mega, dt);
assert.equal(mega.joueur.tiretCharges, 0, 'le méga-dash consomme les deux charges');
assert.equal(mega.joueur.tiretMega, true, 'le méga-dash devient actif');
assert.ok(mega.joueur.intouchable > MOUVEMENT.tiret.intouchable, 'le méga-dash est invulnérable plus longtemps');
assert.ok(mega.ennemis[0].pv < 200, 'le méga-dash blesse les ennemis sur son trajet');
assert.ok(mega.stats.degats.megaTiret > 0, 'les dégâts du méga-dash sont comptabilisés');
assert.ok(mega.evenements.some((ev) => ev.type === 'tiret' && ev.mega), 'le méga-dash émet son événement de rendu');
const degatsPremierPassage = mega.stats.degats.megaTiret;
avancer(mega, 20);
assert.equal(mega.stats.degats.megaTiret, degatsPremierPassage, 'un ennemi ne reçoit qu’un impact par méga-dash');

const megaIncomplet = nouvellePartie({ graine: 4 });
megaIncomplet.joueur.tiretCharges = 1;
megaIncomplet.joueur.tiretRecharge = 1;
megaIncomplet.entree.megaTiret = true;
pas(megaIncomplet, dt);
assert.equal(megaIncomplet.joueur.tiretCharges, 1, 'un méga-dash ne part pas sans ses deux charges');
assert.equal(megaIncomplet.joueur.tiretActif, 0, 'un méga-dash incomplet ne déclenche pas de dash normal');

dash.joueur.tiretCharges = 0;
dash.joueur.tiretRecharge = dt * 2;
dash.entree.tiret = true;
pas(dash, dt);
dash.entree.tiret = false;
pas(dash, dt);
assert.equal(dash.joueur.tiretCharges, 0, 'un dash mémorisé consomme la charge dès sa recharge');
assert.ok(dash.joueur.tiretActif > 0, 'la mémoire d’appui déclenche le dash à la recharge');

console.log('Mouvement validé : accélération, freinage, deux charges, recharge, mémoire d’appui, méga-dash et invulnérabilité.');
