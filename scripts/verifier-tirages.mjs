// Vérifie qu’aucune carte proposée n’améliore une arme, un bonus ou un légendaire déjà au maximum (ou plafonné).
//   node scripts/verifier-tirages.mjs
import { nouvellePartie, pas } from '../src/jeu/simulation.js';
import { proposerChoix, appliquerChoix, ouvrirCoffre, ouvrirCoffreLegendaire, relancer, bannir } from '../src/jeu/ameliorations.js';
import { BONUS, bonusAFond } from '../src/jeu/bonus.js';
import { LEGENDAIRES } from '../src/jeu/legendaires.js';
import { NIVEAU_MAX } from '../src/jeu/regles.js';
let pb = 0, vues = 0;
function verifier(etat, choix, ou) {
  const j = etat.joueur;
  for (const c of choix) {
    vues++;
    let actuel, max;
    if (c.type === 'arme') { const a = j.armes.find((x) => x.id === c.id); actuel = a?.niveau || 0; max = NIVEAU_MAX; }
    else if (c.type === 'bonus') { actuel = j.bonus[c.id] || 0; max = BONUS[c.id].max; if (actuel > 0 && bonusAFond(j, c.id)) { pb++; console.log(ou, 'bonus plafonné', c.id, actuel); } }
    else if (c.type === 'legendaire') { actuel = j.legendaires[c.id] || 0; max = LEGENDAIRES[c.id].max; }
    else continue;
    if (actuel >= max || c.niveau !== actuel + 1) { pb++; if (pb < 15) console.log(ou, c.type, c.id, 'actuel', actuel, 'max', max, 'carte niv', c.niveau, 't', Math.round(etat.temps)); }
  }
}
for (let partie = 0; partie < 6; partie++) {
  const etat = nouvellePartie({ graine: 1000 + partie });
  etat.joueur.invincible = true;
  let t = 0;
  while (etat.temps < 1800 && !etat.fin) {
    const a = (t++ * 0.01) % (Math.PI * 2);
    etat.entree.x = Math.cos(a); etat.entree.y = Math.sin(a);
    pas(etat, 1 / 30);
    if (t % 15 === 0) etat.niveauxEnAttente++;
    if (t % 300 === 0) etat.coffresEnAttente.push(t % 1500 === 0 ? 'legendaire' : 'normal');
    if (t % 600 === 0) etat.sanctuairesEnAttente.push(2);
    while (etat.coffresEnAttente.length) {
      const s = etat.coffresEnAttente.shift();
      if (s === 'legendaire') { const r = ouvrirCoffreLegendaire(etat); verifier(etat, r.choix, 'coffreL'); if (r.choix[0]) appliquerChoix(etat, r.choix[0]); }
      else { const avant = JSON.stringify({ a: etat.joueur.armes.map((x) => [x.id, x.niveau]), b: etat.joueur.bonus }); const r = ouvrirCoffre(etat, s);
        if (r.obtenus) for (const c of r.obtenus) { if ((c.type === 'arme' || c.type === 'bonus') && c.niveau === 1) { pb++; console.log('coffre : nouvel objet imposé', c.type, c.id); } if (c.type === 'arme' && c.niveau > NIVEAU_MAX) { pb++; console.log('coffre arme > max', c.id, c.niveau); } if (c.type === 'bonus' && c.niveau > BONUS[c.id].max) { pb++; console.log('coffre bonus > max', c.id, c.niveau); } } }
    }
    while (etat.sanctuairesEnAttente.length) { const m = etat.sanctuairesEnAttente.shift(); const ch = proposerChoix(etat, { rareteMin: m, chance: 0.2 }); verifier(etat, ch, 'sanct'); appliquerChoix(etat, ch[0]); }
    while (etat.niveauxEnAttente > 0) {
      etat.niveauxEnAttente--;
      let ch = proposerChoix(etat); verifier(etat, ch, 'niveau');
      const r = relancer(etat, ch); if (r) { verifier(etat, r, 'relance'); ch = r; }
      const b = bannir(etat, ch, 0); if (b) { verifier(etat, b, 'bannir'); ch = b; }
      appliquerChoix(etat, ch[etat.hasard.entier(ch.length)]);
    }
  }
  console.log('bonus', JSON.stringify(etat.joueur.bonus), 'joker à fond', bonusAFond(etat.joueur, 'joker'));
  console.log('partie', partie, 'temps', Math.round(etat.temps), 'niveau', etat.joueur.niveau, etat.joueur.armes.map((a) => a.id + a.niveau).join(' '));
}
console.log('cartes vues', vues, 'problèmes', pb);
