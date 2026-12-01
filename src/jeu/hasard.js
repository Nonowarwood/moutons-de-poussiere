// Hasard à graine (mulberry32) : une même graine rejoue la même partie,
// ce qui permet de simuler des parties sans affichage.
export function creerHasard(graine) {
  let a = graine >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.entre = (min, max) => min + r() * (max - min);
  r.entier = (n) => Math.floor(r() * n);
  return r;
}
