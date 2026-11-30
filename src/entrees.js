// Clavier. Le déplacement lit la position physique des touches (event.code) :
// KeyW/KeyA/KeyS/KeyD tombent sur Z/Q/S/D en AZERTY et sur W/A/S/D en QWERTY.
export function creerEntrees(surTouche) {
  const enfoncees = new Set();
  const BLOQUER = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  window.addEventListener('keydown', (e) => {
    // Dans une zone de texte (coller une sauvegarde), on laisse taper ; seul Échap ressort.
    if (e.target.closest?.('textarea, input')) {
      if (e.code === 'Escape' && !e.repeat) surTouche(e.code, e);
      return;
    }
    if (BLOQUER.has(e.code)) e.preventDefault();
    enfoncees.add(e.code);
    if (!e.repeat) surTouche(e.code, e);
  });
  window.addEventListener('keyup', (e) => enfoncees.delete(e.code));
  window.addEventListener('blur', () => enfoncees.clear());
  const une = (a, b) => enfoncees.has(a) || enfoncees.has(b);
  return {
    x: () => (une('KeyD', 'ArrowRight') ? 1 : 0) - (une('KeyA', 'ArrowLeft') ? 1 : 0),
    y: () => (une('KeyS', 'ArrowDown') ? 1 : 0) - (une('KeyW', 'ArrowUp') ? 1 : 0),
    vider: () => enfoncees.clear(),
  };
}
