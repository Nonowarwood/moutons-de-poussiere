// Rayons en gros pixels derrière une récompense (coffre, étal du marchand) :
// une petite toile agrandie sans lissage, qui tourne par crans, avec un alpha
// en trois paliers nets. ry : { toile, couleur, force (0 à 1), angle }.
// À appeler une douzaine de fois par seconde.
export function dessinerRayon(ry) {
  const g = ry.toile.getContext('2d', { willReadFrequently: true }); // on relit ses pixels à chaque image
  const W = ry.toile.width;
  const c = W / 2;
  ry.angle += 0.09;
  g.clearRect(0, 0, W, W);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = ry.couleur;
  g.beginPath();
  for (let k = 0; k < 12; k++) {
    const a = ry.angle + (k / 12) * Math.PI * 2;
    g.moveTo(c, c);
    g.lineTo(c + Math.cos(a - 0.11) * c, c + Math.sin(a - 0.11) * c);
    g.lineTo(c + Math.cos(a + 0.11) * c, c + Math.sin(a + 0.11) * c);
  }
  g.fill();
  g.globalCompositeOperation = 'destination-in';
  const fondu = g.createRadialGradient(c, c, c * 0.15, c, c, c);
  fondu.addColorStop(0, 'rgba(0,0,0,1)');
  fondu.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fondu;
  g.fillRect(0, 0, W, W);
  // Alpha en paliers nets : pas de dégradé lisse
  const im = g.getImageData(0, 0, W, W);
  const d = im.data;
  for (let k = 3; k < d.length; k += 4) d[k] = d[k] > 150 ? 255 * ry.force : d[k] > 60 ? 150 * ry.force : d[k] > 15 ? 70 * ry.force : 0;
  g.putImageData(im, 0, 0);
}
