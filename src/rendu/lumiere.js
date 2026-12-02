// Lumière en WebGL : une passe sur la carte graphique, posée entre le dessin du
// monde et ce qui doit rester lisible (chiffres de dégâts, flèches, rougeur).
//
// Le monde est d'abord dessiné en Canvas 2D sur la petite toile (1 pixel = 1
// pixel du jeu). On envoie cette image au GPU, et un « fragment shader » calcule
// chaque pixel en deux temps :
//  1. la nuit est un étalonnage des couleurs (comme les tables de couleurs de
//     Graveyard Keeper) : plus sombre, moins saturée, bleutée, mais les ombres
//     ne tombent jamais dans le noir ;
//  2. les lumières sont des taches floues additionnées (chute douce, sans
//     anneaux) ; là où elles tombent, le pixel retrouve ses vraies couleurs,
//     un peu teintées, avec un léger halo près des sources.
//  3. les ombres : celles des nuages (un bruit qui glisse avec le vent) et
//     celles des objets (décor, personnages, objets : voir ombres.js, lues dans
//     l'alpha de la toile) ont exactement le même rendu.
// Un grain d'un demi-niveau de couleur évite les bandes dans les dégradés sombres.
//
// Sans WebGL (vieux navigateur, carte graphique refusée), `pret` vaut false et
// le jeu s'affiche comme avant.

export const MAX_LUMIERES = 64;

const SOMMETS = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const PIXELS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float; // la brume suit le monde : grandes coordonnées
#else
precision mediump float;
#endif
uniform sampler2D uMonde;
uniform vec2 uTaille;          // taille de la toile (pixels du jeu)
uniform vec3 uAmbiante;        // couleur du ciel (1, 1, 1 = plein jour)
uniform float uGris;           // désaturation de la nuit (0 à 1)
uniform float uNuit;           // 0 = jour, 1 = pleine nuit
uniform vec3 uFond;            // couleur que gardent les ombres la nuit
uniform float uTeinte;         // part de la couleur des lumières sur ce qu'elles éclairent
uniform float uHalo;           // halo additif près des sources
uniform float uFlash;          // éclair qui illumine tout l'écran
uniform vec2 uOrigine;         // où tombe l'origine du monde sur la toile
uniform float uTemps;
uniform float uBrume;          // force de la brume (0 = pas de brume)
uniform float uNuages;         // force des ombres de nuages (0 = aucune)
uniform float uOmbres;         // force des ombres des objets (0 = aucune)
uniform vec3 uTeinteOmbre;     // couleur par laquelle une ombre pleine multiplie
uniform float uNuagesEch;      // taille des nuages (pixels)
uniform vec2 uNuagesVit;       // vitesse des nuages (pixels par seconde)
uniform vec3 uBrumeCoul;
uniform float uBrumeEch;       // taille des nappes (pixels)
uniform vec2 uBrumeVit;        // vitesse des nappes (pixels par seconde)
uniform int uN;
uniform vec4 uLum[${MAX_LUMIERES}];  // x, y (origine en bas à gauche), rayon, intensité
uniform vec3 uCoul[${MAX_LUMIERES}];

float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float hasard(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
// Trame ordonnée (Bayer 4 × 4) : un seuil entre 0 et 1 par pixel, en motif régulier.
float trame2(vec2 a) { a = mod(a, 2.0); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float trame(vec2 a) { return trame2(floor(a * 0.5)) * 0.25 + trame2(a); }
float bruit(vec2 q) {
  vec2 i = floor(q);
  vec2 f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hasard(i), hasard(i + vec2(1.0, 0.0)), f.x), mix(hasard(i + vec2(0.0, 1.0)), hasard(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 p = floor(gl_FragCoord.xy) + 0.5;
  vec4 m = texture2D(uMonde, p / uTaille);
  vec3 c = m.rgb;

  // Taches de lumière floues : (1 - d²)², douce au centre comme au bord.
  vec3 teinte = vec3(0.0);
  float niveau = 0.0;
  float coeur = 0.0;
  for (int i = 0; i < ${MAX_LUMIERES}; i++) {
    if (i >= uN) break;
    vec4 s = uLum[i];
    vec2 e = (p - s.xy) / s.z;
    float d2 = dot(e, e);
    if (d2 >= 1.0) continue;
    float a = (1.0 - d2);
    a *= a;
    teinte += uCoul[i] * a * s.w;
    niveau += a * s.w;
    coeur += a * a * s.w;
  }
  teinte /= max(niveau, 0.0001);

  // Nuit étalonnée
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 nuit = mix(c, vec3(lum), uGris) * uAmbiante;
  nuit = max(nuit, uFond * (0.6 + lum));

  // Éclairé : les vraies couleurs, un peu teintées par la lumière
  vec3 jour = c * mix(vec3(1.0), teinte, uTeinte);
  float k = clamp(niveau, 0.0, 1.0);
  vec3 r = mix(nuit, jour, k);
  r += teinte * (coeur * uHalo * uNuit + max(niveau - 1.0, 0.0) * 0.25);

  // Ombres : celles des nuages (un bruit à grande échelle qui glisse avec le
  // vent) et celles des objets (alpha de la toile : 1 = rien, 0,5 = pleine).
  // Une ombre assombrit et refroidit un peu ; la nuit, plus légère près des
  // lumières. En pixel art : trois paliers (rien, demi-ombre, ombre), passés
  // de l'un à l'autre par une trame de Bayer 4 × 4 accrochée aux pixels du
  // monde. Nuage et objet ne s'additionnent pas : on garde la plus forte.
  vec2 wp = vec2(p.x - uOrigine.x, uTaille.y - p.y - uOrigine.y);
  float seuil = trame(floor(wp));
  float oc = 0.0;
  if (uNuages > 0.0) {
    vec2 wn = wp / uNuagesEch - uNuagesVit * uTemps / uNuagesEch;
    float n = bruit(wn) * 0.7 + bruit(wn * 2.3 + 5.7) * 0.3;
    oc = floor(smoothstep(0.47, 0.59, n) * 2.0 + seuil) / 2.0 * uNuages;
  }
  // (+ 0,02 : l'alpha arrive en 8 bits ; une ombre pleine doit rester pleine)
  float oo = clamp((1.0 - m.a) * 2.0 + 0.02, 0.0, 1.0);
  oo = floor(oo * 2.0 + seuil) / 2.0 * uOmbres;
  float o = max(oc, oo) * (1.0 - k * 0.5 * uNuit);
  r *= mix(vec3(1.0), uTeinteOmbre, o);

  // Brume : deux bruits doux qui glissent en sens contraires, accrochés au
  // monde (elle ne suit pas la caméra) ; plus légère dans la lumière.
  if (uBrume > 0.0) {
    vec2 w = vec2(p.x - uOrigine.x, uTaille.y - p.y - uOrigine.y) / uBrumeEch;
    vec2 v = uBrumeVit * uTemps / uBrumeEch;
    float b = bruit(w - v) * 0.6 + bruit(w * 2.3 + v * 1.6 + 7.3) * 0.4;
    b = smoothstep(0.42, 0.82, b) * uBrume * (1.0 - k * 0.6);
    r = mix(r, uBrumeCoul * uAmbiante, b);
  }

  // Éclair : tout l'écran blanchit un instant, en bleu froid
  r = mix(r, c * 1.25 + vec3(0.06, 0.08, 0.12), uFlash);

  r += (grain(p) - 0.5) / 255.0;
  gl_FragColor = vec4(r, 1.0);
}
`;

export function creerLumiere() {
  const toile = document.createElement('canvas');
  const gl = toile.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return { pret: false };

  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, SOMMETS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, PIXELS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) {
    console.warn('Lumière WebGL indisponible :', e);
    return { pret: false };
  }
  gl.useProgram(prog);

  // Un grand triangle qui couvre tout l'écran.
  const tampon = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); // le bas de l'image en y = 0, comme gl_FragCoord

  const u = {};
  for (const nom of ['uMonde', 'uTaille', 'uAmbiante', 'uGris', 'uNuit', 'uFond', 'uTeinte', 'uHalo', 'uFlash', 'uOrigine', 'uTemps', 'uBrume', 'uNuages', 'uOmbres', 'uTeinteOmbre', 'uNuagesEch', 'uNuagesVit', 'uBrumeCoul', 'uBrumeEch', 'uBrumeVit', 'uN', 'uLum', 'uCoul']) u[nom] = gl.getUniformLocation(prog, nom);
  gl.uniform1i(u.uMonde, 0);

  let tl = 0;
  let th = 0;

  // source : la petite toile du monde ; lum / coul : n lumières (x, y en pixels
  // de la toile, origine en haut à gauche) ; ciel : { ambiante, gris, nuit, fond, teinte, halo, flash,
  // nuages, ombres, teinteOmbre, … }. L'alpha de `source` porte les ombres des objets (ombres.js).
  function appliquer(source, lum, coul, n, ciel) {
    const w = source.width;
    const h = source.height;
    if (toile.width !== w || toile.height !== h) {
      toile.width = w;
      toile.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (w !== tl || h !== th) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      tl = w;
      th = h;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    }
    // y retourné : le shader compte depuis le bas.
    for (let i = 0; i < n; i++) lum[i * 4 + 1] = h - lum[i * 4 + 1];
    gl.uniform2f(u.uTaille, w, h);
    gl.uniform3fv(u.uAmbiante, ciel.ambiante);
    gl.uniform1f(u.uGris, ciel.gris);
    gl.uniform1f(u.uNuit, ciel.nuit);
    gl.uniform3fv(u.uFond, ciel.fond);
    gl.uniform1f(u.uTeinte, ciel.teinte);
    gl.uniform1f(u.uHalo, ciel.halo);
    gl.uniform1f(u.uFlash, ciel.flash);
    gl.uniform2f(u.uOrigine, ciel.origine[0], ciel.origine[1]);
    gl.uniform1f(u.uTemps, ciel.temps);
    gl.uniform1f(u.uBrume, ciel.brume);
    gl.uniform1f(u.uNuages, ciel.nuages);
    gl.uniform1f(u.uOmbres, ciel.ombres);
    gl.uniform3fv(u.uTeinteOmbre, ciel.teinteOmbre);
    if (ciel.nuages > 0) {
      gl.uniform1f(u.uNuagesEch, ciel.nuagesEch);
      gl.uniform2fv(u.uNuagesVit, ciel.nuagesVit);
    }
    if (ciel.brume > 0) {
      gl.uniform3fv(u.uBrumeCoul, ciel.brumeCoul);
      gl.uniform1f(u.uBrumeEch, ciel.brumeEch);
      gl.uniform2fv(u.uBrumeVit, ciel.brumeVit);
    }
    gl.uniform1i(u.uN, n);
    if (n) {
      gl.uniform4fv(u.uLum, lum.subarray(0, MAX_LUMIERES * 4));
      gl.uniform3fv(u.uCoul, coul.subarray(0, MAX_LUMIERES * 3));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return toile;
  }

  return { pret: true, appliquer };
}

// Ciel à l'instant t (secondes de partie), entre les étapes de `cycle` :
// [[t, [r, v, b], gris], …] (dernière étape gardée ensuite). Renvoie [r, v, b, gris].
export function cielA(cycle, t) {
  const val = (e) => [...e[1], e[2] ?? 0];
  if (t <= cycle[0][0]) return val(cycle[0]);
  for (let i = 1; i < cycle.length; i++) {
    if (t < cycle[i][0]) {
      const a = val(cycle[i - 1]);
      const b = val(cycle[i]);
      const k = (t - cycle[i - 1][0]) / (cycle[i][0] - cycle[i - 1][0]);
      const lisse = k * k * (3 - 2 * k);
      return a.map((v, j) => v + (b[j] - v) * lisse);
    }
  }
  return val(cycle[cycle.length - 1]);
}
