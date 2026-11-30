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

dash.joueur.tiretCharges = 0;
dash.joueur.tiretRecharge = dt * 2;
dash.entree.tiret = true;
pas(dash, dt);
dash.entree.tiret = false;
pas(dash, dt);
assert.equal(dash.joueur.tiretCharges, 0, 'un dash mémorisé consomme la charge dès sa recharge');
assert.ok(dash.joueur.tiretActif > 0, 'la mémoire d’appui déclenche le dash à la recharge');

console.log('Mouvement validé : accélération, freinage, deux charges, recharge, mémoire d’appui et invulnérabilité.');
