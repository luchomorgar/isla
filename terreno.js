'use strict';
/* El terreno de la isla: la forma (alturas), los colores, el mar y el cielo.
   TERRENO.crea(tab) esculpe la isla alrededor de los caminos del tablero y devuelve
   { malla, agua, cielo, alto(x,z), bio(x,z), costa(x,z), camino(x,z), pend(x,z), rio, tiempo(t) }.
   Coordenadas: x crece al este, z al sur, y hacia arriba. El mar está en y = 0. */
const TERRENO = (() => {
  const T = THREE, { noise } = KIT, PI = Math.PI;
  const X0 = -128, Z0 = -116, D = .64, NX = 401, NZ = 377, X1 = X0 + (NX - 1) * D, Z1 = Z0 + (NZ - 1) * D;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mixn = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fbm = (x, z, o) => noise(x, o, z) * .6 + noise(x * 2.13, o + 7.3, z * 2.13) * .28 + noise(x * 4.41, o + 13.7, z * 4.41) * .12;

  /* ---------- formas (polígonos suaves) ---------- */
  function poli(ctrl, n) {
    const ps = new T.CatmullRomCurve3(ctrl.map(p => new T.Vector3(p[0], 0, p[1])), true, 'centripetal').getSpacedPoints(n), a = new Float32Array(n * 2), P = { a, n, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
    for (let i = 0; i < n; i++) { const x = ps[i].x, z = ps[i].z; a[i * 2] = x; a[i * 2 + 1] = z; if (x < P.x0) P.x0 = x; if (x > P.x1) P.x1 = x; if (z < P.z0) P.z0 = z; if (z > P.z1) P.z1 = z; }
    return P;
  }
  // distancia con signo al polígono: negativa adentro. Lejos del polígono devuelve `lim` sin calcular.
  function sd(P, x, z, lim) {
    if (x < P.x0 - lim || x > P.x1 + lim || z < P.z0 - lim || z > P.z1 + lim) return lim;
    const a = P.a, n = P.n; let dm = 1e18, dentro = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = a[j * 2], az = a[j * 2 + 1], bx = a[i * 2], bz = a[i * 2 + 1], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az;
      let t = (wx * ex + wz * ez) / (ex * ex + ez * ez); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = wx - ex * t, dz = wz - ez * t, d2 = dx * dx + dz * dz; if (d2 < dm) dm = d2;
      if ((az > z) !== (bz > z) && x < ax + (z - az) / (bz - az) * ex) dentro = !dentro;
    }
    const d = Math.sqrt(dm); return dentro ? -d : d;
  }
  const COSTA = poli([[-104, 6], [-100, -22], [-97, -48], [-93, -74], [-79, -96], [-50, -104], [-20, -101], [8, -99], [38, -101], [66, -101], [93, -91], [107, -68], [105, -44], [97, -27], [91, -13], [81, -1], [70, 8], [60, 18], [54, 30], [50, 45], [53, 60], [55, 72], [48, 78], [40, 74], [28, 70.5], [10, 70],
    // la península del aeropuerto
    [-2, 71], [-5, 80], [-4, 95], [-7, 106], [-17, 111.5], [-36, 112.5], [-54, 111.5], [-63, 104.5], [-65.5, 92], [-63.5, 80], [-61, 71.5],
    [-70, 74], [-84, 74], [-93, 62], [-89, 46], [-96, 30], [-102, 18]], 320);
  const ISLOTE = poli([[62, 40], [64, 31], [72, 26], [83, 25], [91, 31], [93, 41], [90, 50], [82, 55], [72, 56], [64, 50]], 90);
  const VALLE = poli([[-84, 24], [-66, 31], [-46, 32], [-28, 29.5], [-11, 23], [-5, 9], [-6, -6], [-12, -18], [-30, -23], [-50, -24], [-68, -22], [-82, -16], [-92, -2], [-92, 12]], 140);
  const ALTURA = poli([[-40, -22], [-22, -13], [0, -10], [22, -10.5], [38, -9.5], [52, -7.5], [66, -8], [77, -11.5], [79.5, -18], [72, -23.5], [59, -25], [50, -28], [46, -35], [45, -42], [36, -53], [18, -57], [-6, -57.5], [-26, -55], [-40, -46], [-44, -34]], 140);
  const MACIZO = poli([[-42, -26], [-60, -25], [-82, -21], [-97, -30], [-95, -60], [-89, -84], [-70, -98], [-44, -101], [-30, -92], [-36, -66], [-42, -48]], 140);
  const MESETA = poli([[-34, -64], [-10, -61], [12, -62], [34, -58], [50, -64], [56, -80], [50, -97], [20, -100], [-10, -100], [-36, -97], [-44, -80]], 140);
  const PICOS = [[-72, -86, 66, 46], [-58, -77, 59, 40], [-45, -86, 53, 36]];
  const VC = TABLERO.VC, CRISTO = [-88.5, 3], LAGUNA = { x: -47, z: 4.5, rx: 9.5, rz: 6.2, y: 8.72 }, POZA = { x: 10, z: -6.2, rx: 4.6, rz: 3.6, y: 2.25 };
  const RIO = [[10, -6.5], [14.5, 2], [21, 13], [32.5, 22.5], [44, 30.5], [54.5, 37.5]], RIOY = [2.25, .05];
  const BARRANCO = { x: 30.4, z: -71.6, rx: 11, rz: 3.2, y: 18.5 };
  // distancia al río y avance (0 nacimiento … 1 desembocadura)
  let rioT = 0;
  function dRio(x, z) {
    let dm = 1e9, acc = 0, tot = 0; const L = [];
    for (let i = 1; i < RIO.length; i++) { L.push(Math.hypot(RIO[i][0] - RIO[i - 1][0], RIO[i][1] - RIO[i - 1][1])); tot += L[i - 1]; }
    for (let i = 1; i < RIO.length; i++) {
      const ax = RIO[i - 1][0], az = RIO[i - 1][1], ex = RIO[i][0] - ax, ez = RIO[i][1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), d = Math.hypot(x - ax - ex * t, z - az - ez * t);
      if (d < dm) { dm = d; rioT = (acc + L[i - 1] * t) / tot; } acc += L[i - 1];
    }
    return dm;
  }

  /* ---------- escultura: altura y tipo de suelo de un punto, antes de abrir los caminos ---------- */
  // tipos de suelo: 0 arena, 1 pradera, 2 valle, 3 altura, 4 meseta (arañas), 5 volcán, 6 macizo (Illimani), 7 odisea
  let oh = 0, ob = 0, od = 0;
  function esculpe(x, z) {
    const n1 = fbm(x * .035, z * .035, 0), n2 = fbm(x * .09, z * .09, 40), n3 = noise(x * .31, 5, z * .31);
    const d = sd(COSTA, x, z, 34) + n1 * 3.2 + n2 * 1.1, dI = sd(ISLOTE, x, z, 30) + n2 * 1.8;
    const prof = q => q >= 0 ? -Math.min(7, q * .2 + q * q * .012) : 1.3 * (1 - Math.exp(q / 2.4));
    let h = prof(d), b = 0, dd = d;
    if (d < 0) {
      const playa = ss(33, 41, z + n1 * 2.5) * ss(-98, -86, x) * ss(60, 52, x - (z - 40) * .1);
      h += ss(-7, -24, d) * (1.05 + n2 * 1.0 + n3 * .22) * (1 - playa * .93) + playa * (.12 * n3 + .1 * n2);
      b = playa > .5 ? 0 : 1;
    }
    // islote de la Odisea
    if (dI < 12) {
      let hi = prof(dI);
      if (dI < 0) { hi += ss(-3, -10, dI) * .55 + 3.4 * ss(11, 2, Math.hypot(x - 80, z - 31)) + 6.5 * ss(6.5, 1.2, Math.hypot(x - 90, z - 33.5) * (1 + .2 * n3)) + .12 * n3; }
      if (hi > h) { h = hi; b = 7; dd = dI; }
    }
    let e = -99, eb = b;
    const sube = (y, m, bio, um = .45) => { if (m > 0) { const v = h + (y - h) * m; if (v > e) { e = v; if (m > um) eb = bio; } } };
    const masc = (P, bisel, ruido) => { const q = sd(P, x, z, 4); return q >= 4 ? 0 : ss(0, -bisel, q + ruido); };
    if (d < -1) {
      // valle y cerro del Cristo
      sube(9 + .4 * n2, masc(VALLE, 3.4, n1 * 2 + n2 * 1.2), 2);
      const dc = Math.hypot(x - CRISTO[0], z - CRISTO[1]); if (dc < 19) { const y = 1.6 + 16.6 * ss(18, 2.6, dc * (1 + .08 * n2)); if (y > e) { e = y; eb = 2; } }
      // macizo del Illimani: una falda alta con tres picos nevados
      const qm = sd(MACIZO, x, z, 4);
      if (qm < 4) {
        const m = ss(0, -7, qm + n1 * 2.5); let y = 12.5 + 15 * ss(0, -26, qm) + 1.6 * n1 + .6 * n2;
        for (const p of PICOS) { const c = p[2] * Math.pow(Math.max(0, 1 - Math.hypot(x - p[0], z - p[1]) * (1 + .2 * n2 + .08 * n3) / p[3]), 1.22); if (c > y) y = c; }
        sube(y, m, 6);
      }
      // altura: sube poco a poco hacia el noroeste
      const lengua = ss(33, 39, x) * ss(-29, -23, z);   // la lengua de El Alto, al este
      sube(18.2 + 3.8 * ss(34, -30, x) * Math.pow(ss(-24, -48, z), .8) + .3 * n2, masc(ALTURA, 3.6, (n1 * 1.6 + n2 * 1.3) * (1 - .6 * lengua)), 3, lengua > .5 ? .06 : .45);
      // meseta del norte (la quebrada de las arañas se abre al tallar el camino)
      sube(35 + 1.8 * n1 + .7 * n2, masc(MESETA, 9, n1 * 2.5 + n2 * 1.5), 4);
      // volcán
      const rv0 = Math.hypot(x - VC[0], z - VC[1]);
      if (rv0 < 76) {
        const r = rv0 * (1 + .05 * n2 + .02 * n3); let y = r < 7.6 ? 44.4 + 4.6 * ss(3.2, 7.6, r) : r < 28 ? 56.6 - r : 28.6 * Math.pow(Math.max(0, 1 - (r - 28) / 45.6), 1.6);
        y += ss(9, 15, r) * ss(58, 30, r) * .8 * Math.sin(Math.atan2(z - VC[1], x - VC[0]) * 11 + n1 * 4);
        if (lengua > 0) { const qa = sd(ALTURA, x, z, 12); if (qa < 11) y = mixn(y, Math.min(y, h + .3), lengua * ss(11, 3.5, qa)); }
        if (y > e && y > h + .5) { e = y; eb = 5; }
      }
    }
    if (e > h) { const k = ss(2, -(6.5 + Math.max(0, e - 7) * .62), dd); h += (e - h) * k; if (k > .1) b = eb; }
    // cortes: laguna del valle, poza y río, barranco de la quebrada
    let q = Math.hypot((x - LAGUNA.x) / LAGUNA.rx, (z - LAGUNA.z) / LAGUNA.rz) + .06 * n3; if (q < 1.2) h = mixn(h, LAGUNA.y - .85, ss(1.2, .72, q));
    q = Math.hypot((x - POZA.x) / POZA.rx, (z - POZA.z) / POZA.rz); if (q < 1.3 && h < 8) h = mixn(h, POZA.y - .9, ss(1.3, .7, q));
    if (h < 8 && d < 2) { const dr = dRio(x, z); if (dr < 4.2) { const cama = mixn(RIOY[0], RIOY[1], rioT) - .75; if (cama < h) h = mixn(h, cama, ss(4.2, 1.5, dr + .4 * n3)); } }
    q = Math.hypot((x - BARRANCO.x) / BARRANCO.rx, (z - BARRANCO.z) / BARRANCO.rz) + .08 * n3; if (q < 1.25 && h > BARRANCO.y) h = mixn(h, BARRANCO.y, ss(1.25, .6, q));
    oh = h; ob = b; od = dd;
  }

  /* ---------- colores ---------- */
  const lin = c => { const k = new T.Color(c); return [k.r, k.g, k.b]; };
  const PAL = {
    arena: lin('#f7d990'), arena2: lin('#f0c97c'), mojada: lin('#d7b877'), pradera: lin('#93dc6c'), pradera2: lin('#79cd5f'),
    valle: lin('#84d95f'), valle2: lin('#5fc65a'), altura: lin('#e3c489'), altura2: lin('#cfae72'), meseta: lin('#8195dc'), meseta2: lin('#6b7dc8'),
    volcan: lin('#5b4b4e'), volcan2: lin('#7d4d40'), puna: lin('#cdbd80'), monte: lin('#9d96bd'), monte2: lin('#8780aa'), nieve: lin('#ffffff'),
    odisea: lin('#c9d886'), odisea2: lin('#f1e7cb'),
    riscoA: lin('#e6bd8c'), riscoB: lin('#d3a373'), riscoAlt: lin('#d99468'), riscoAlt2: lin('#bf7751'), riscoMes: lin('#5f68b4'), riscoMes2: lin('#4d5499'),
    riscoVol: lin('#4b3c40'), riscoVol2: lin('#3d3136'), tierra: lin('#e3c696'), tierraOsc: lin('#7a6866'), tierraAzul: lin('#a3aee0')
  };
  const cc = [0, 0, 0];
  const m3 = (a, b, t) => { cc[0] = a[0] + (b[0] - a[0]) * t; cc[1] = a[1] + (b[1] - a[1]) * t; cc[2] = a[2] + (b[2] - a[2]) * t; };
  const a3 = (b, t) => { cc[0] += (b[0] - cc[0]) * t; cc[1] += (b[1] - cc[1]) * t; cc[2] += (b[2] - cc[2]) * t; };
  function pinta(x, z, h, s, b, wp) {
    const n1 = fbm(x * .06, z * .06, 80) * .5 + .5, n2 = noise(x * .45, 3, z * .45), P = PAL;
    let ra = P.riscoA, rb = P.riscoB, ti = P.tierra;
    if (b === 0) { m3(P.arena, P.arena2, n1); a3(P.pradera, ss(2.0, 2.7, h + n2 * .2) * .9); }
    else if (b === 1) { m3(P.pradera, P.pradera2, n1); a3(P.arena, ss(1.9, 1.45, h + n2 * .15)); }
    else if (b === 2) { m3(P.valle, P.valle2, n1); }
    else if (b === 3) { m3(P.altura, P.altura2, n1); ra = P.riscoAlt; rb = P.riscoAlt2; }
    else if (b === 4) { m3(P.meseta, P.meseta2, n1); ra = P.riscoMes; rb = P.riscoMes2; ti = P.tierraAzul; }
    else if (b === 5) { m3(P.volcan, P.volcan2, ss(34, 49, h + n2)); ra = P.riscoVol; rb = P.riscoVol2; ti = P.tierraOsc; if (h < 6) a3(P.pradera2, ss(6, 2.5, h) * .8); }
    else if (b === 6) { m3(P.puna, P.altura2, n1 * .6); a3(P.monte, ss(20, 30, h + n2 * 2)); a3(P.nieve, ss(41, 45, h + n2 * 2.2 + n1 * 3)); ra = P.monte; rb = P.monte2; }
    else { m3(P.arena, P.odisea2, n1 * .5); a3(P.odisea, ss(2.2, 3.2, h + n2 * .3) * .85); ra = P.odisea2; rb = P.riscoA; }
    if (!(b === 6 && h > 44)) { const k = ss(.2, .36, s + n2 * .03); if (k > 0) { const banda = .5 + .5 * Math.sin(h * 2.1 + n1 * 5); a3([ra[0] + (rb[0] - ra[0]) * banda, ra[1] + (rb[1] - ra[1]) * banda, ra[2] + (rb[2] - ra[2]) * banda], k); } }
    if (wp > 0 && b !== 0) a3(ti, wp * .55 * ss(.4, .2, s));
    if (h < .5) a3(P.mojada, ss(.5, .05, h) * .9);
    const v = 1 + .05 * n2; cc[0] *= v; cc[1] *= v; cc[2] *= v;
  }

  /* ---------- mar y cielo ---------- */
  const SOL = new T.Vector3(8, 14, 9).normalize();
  let _ruido = null;
  function ruidoTex() {
    if (_ruido) return _ruido;
    const d = new Uint8Array(256 * 256); let a = 1234567; for (let i = 0; i < d.length; i++) { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; d[i] = ((x ^ (x >>> 14)) >>> 0) & 255; }
    const tx = new T.DataTexture(d, 256, 256, T.RedFormat, T.UnsignedByteType); tx.minFilter = tx.magFilter = T.LinearFilter; tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.needsUpdate = true; return _ruido = tx;
  }
  function hazAgua(H) {
    const n = NX * NZ, px = new Uint8Array(n); for (let i = 0; i < n; i++) px[i] = Math.round(clamp((H[i] + 6) / 8, 0, 1) * 255);
    const tx = new T.DataTexture(px, NX, NZ, T.RedFormat, T.UnsignedByteType); tx.minFilter = tx.magFilter = T.LinearFilter; tx.wrapS = tx.wrapT = T.ClampToEdgeWrapping; tx.needsUpdate = true;
    const mat = new T.ShaderMaterial({
      fog: true,
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, tH: { value: null }, tN: { value: null }, caja: { value: new T.Vector4(X0, Z0, X1 - X0, Z1 - Z0) }, cBajo: { value: new T.Color('#7fe6dd') }, cMedio: { value: new T.Color('#34b5e4') }, cHondo: { value: new T.Color('#1c86d6') }, cRef: { value: new T.Color('#d3ecf8') }, sol: { value: SOL } }]),
      vertexShader: `#include <common>
#include <fog_pars_vertex>
varying vec3 vW;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float t; uniform sampler2D tH, tN; uniform vec4 caja; uniform vec3 cBajo, cMedio, cHondo, cRef, sol;
varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
// ruido suave sacado de una textura (más barato que calcularlo, y no se repite a la vista: da la vuelta cada mil y pico metros)
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return texture2D(tN, (i + f + .5) / 256.).r; }
void main(){
  vec2 p = vW.xz, uv = (p - caja.xy) / caja.zw;
  float fuera = step(uv.x, 0.) + step(1., uv.x) + step(uv.y, 0.) + step(1., uv.y);
  float h = fuera > 0. ? -6. : mix(-6., texture2D(tH, uv).r * 8. - 6., smoothstep(0., .045, min(min(uv.x, 1. - uv.x), min(uv.y, 1. - uv.y))));   // hacia el borde del mapa el fondo se va hundiendo, para que no se note dónde acaba
  float prof = clamp(-h / 5.2, 0., 1.);
  vec3 c = mix(cBajo, cMedio, smoothstep(0., .42, prof)); c = mix(c, cHondo, smoothstep(.35, 1., prof));
  float dc = distance(cameraPosition, vW), cerca = smoothstep(230., 45., dc), medio = smoothstep(950., 160., dc);
  // corrientes: manchas grandes de color que se mueven despacio, y mar más hondo lejos de la isla
  float g = vn(p * .012 + vec2(t * .008, t * .003)) * .6 + vn(p * .034 + vec2(-t * .006, t * .011)) * .4;
  c *= .9 + .2 * g;
  c = mix(c, cHondo * .78, smoothstep(170., 540., length(p - vec2(-2., 4.))) * .45);
  // ondas: dos capas de ruido que se cruzan y se empujan; sus crestas dibujan una red de luz que nunca se repite
  vec2 w = vec2(vn(p * .09 + t * .05), vn(p * .09 + 31.7 - t * .04)) - .5;
  float n1 = vn(p * .21 + w * 2.2 + vec2(t * .10, t * .04)), n2 = vn(p * .33 - w * 1.8 + vec2(-t * .07, t * .09));
  float red = smoothstep(.80, .98, 1. - abs(n1 * 2. - 1.)) * .65 + smoothstep(.86, .99, 1. - abs(n2 * 2. - 1.)) * .35;
  float N1 = vn(p * .045 + w + vec2(t * .03, -t * .02)), redL = smoothstep(.84, .98, 1. - abs(N1 * 2. - 1.));   // la misma red, grande, para cuando se mira la isla entera
  float somero = smoothstep(1., .15, prof);
  c += (red * cerca * (.09 + .17 * somero) + redL * (1. - cerca) * medio * .042) * mix(vec3(1.), cBajo, .35);
  c += (n1 - .5) * .04 * cerca;
  // espuma: la orilla y las olitas que llegan una tras otra, rotas por el ruido para que no parezcan rayas
  float orilla = smoothstep(.55, .0, -h) + smoothstep(.62, .92, sin(-h * 5.2 + t * 1.5 + (n2 * 2. - 1.) * 1.7) * .5 + .5 + (n1 - .5) * .32) * smoothstep(1.9, .25, -h) * .85;
  c = mix(c, vec3(1.), clamp(orilla, 0., 1.) * .92);
  // el sol que brilla en las crestas y el cielo que se refleja cuando se mira a ras
  vec3 v = normalize(cameraPosition - vW), nrm = normalize(vec3((n1 - .5) * .17 + (N1 - .5) * .09, 1., (n2 - .5) * .17 + (g - .5) * .09));
  float s = max(dot(reflect(-sol, nrm), v), 0.);
  c += (pow(s, 140.) * 1.5 + pow(s, 16.) * .05) * (.35 + .65 * medio);
  c = mix(c, cRef, pow(1. - max(v.y, 0.), 4.) * .45);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
    });
    mat.uniforms.tH.value = tx; mat.uniforms.tN.value = ruidoTex();
    const m = new T.Mesh(new T.PlaneGeometry(2400, 2400).rotateX(-PI / 2), mat); m.receiveShadow = false; m.frustumCulled = false; return m;
  }
  function hazCielo() {
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { cArriba: { value: new T.Color('#3f9fe8') }, cMedio: { value: new T.Color('#8fd0f5') }, cHor: { value: new T.Color('#e4f4fb') }, cSol: { value: new T.Color('#fff3d2') }, sol: { value: SOL }, t: { value: 0 }, velo: { value: .34 }, tN: { value: ruidoTex() } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = viewMatrix * vec4(position, 0.); gl_Position = projectionMatrix * vec4(p.xyz, 1.); gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 cArriba, cMedio, cHor, cSol, sol; uniform float t, velo; uniform sampler2D tN; varying vec3 vD;
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return texture2D(tN, (i + f + .5) / 256.).r; }
void main(){ vec3 d = normalize(vD); float y = d.y;
  vec3 c = mix(cHor, cMedio, smoothstep(-.02, .22, y)); c = mix(c, cArriba, smoothstep(.18, .8, y));
  // un velo de nubes altas, muy suave, que se va corriendo
  if (y > .03) { vec2 q = d.xz / (y + .14) * 1.5 + vec2(t * .0035, t * .0016); float n = vn(q * 1.9) * .5 + vn(q * 4.3 + 3.) * .32 + vn(q * 9.7 + 9.) * .18; c = mix(c, vec3(1.), smoothstep(.5, .8, n) * smoothstep(.03, .3, y) * velo); }
  float s = max(dot(d, sol), 0.); c += cSol * (pow(s, 6.) * .2 + pow(s, 60.) * .5 + smoothstep(.9992, .9996, s) * 3.);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
    });
    const m = new T.Mesh(new T.SphereGeometry(10, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
  }

  /* ---------- armar ---------- */
  function crea(tab) {
    const n = NX * NZ, H = new Float32Array(n), BIO = new Uint8Array(n), DC = new Float32Array(n), WP = new Float32Array(n), LL = new Uint8Array(n);
    for (let j = 0, i = 0; j < NZ; j++) { const z = Z0 + j * D; for (let ii = 0; ii < NX; ii++, i++) { esculpe(X0 + ii * D, z); H[i] = oh; BIO[i] = ob; DC[i] = od; } }

    // abrir los caminos: el terreno se aplana a la altura del camino y se funde con la ladera
    const S = [], CS = 10, GX = Math.ceil((X1 - X0) / CS) + 1, GZ = Math.ceil((Z1 - Z0) / CS) + 1, celdas = Array.from({ length: GX * GZ }, () => []);
    const cercaPuente = (x, z) => tab.PUENTES.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 5.5);
    const mete = (x, z, y, r, an) => { const k = S.length / 5; S.push(x, z, y, r, an); const cx = Math.floor((x - X0) / CS), cz = Math.floor((z - Z0) / CS); if (cx >= 0 && cz >= 0 && cx < GX && cz < GZ) celdas[cz * GX + cx].push(k); };
    for (const e of Object.values(tab.E)) e.pts.forEach((p, i) => { if (!e.aire[i]) mete(p.x, p.z, p.y, 1.9, cercaPuente(p.x, p.z) ? 1.5 : 7); });
    tab.N.forEach(q => mete(q.x, q.z, q.y, q.r + 1.25, cercaPuente(q.x, q.z) ? 1.5 : 7));
    for (const c of (tab.calles || [])) c.pts.forEach(p => mete(p.x, p.z, p.y, 1.9, 7));   // calles sin casillas
    for (let j = 0, i = 0; j < NZ; j++) {
      const z = Z0 + j * D, cz = Math.floor((z - Z0) / CS);
      for (let ii = 0; ii < NX; ii++, i++) {
        const x = X0 + ii * D, cx = Math.floor((x - X0) / CS); let dm = 1e9, kb = -1;
        for (let a = Math.max(0, cz - 1); a <= Math.min(GZ - 1, cz + 1); a++) for (let b = Math.max(0, cx - 1); b <= Math.min(GX - 1, cx + 1); b++) {
          const L = celdas[a * GX + b]; for (let q = 0; q < L.length; q++) { const k = L[q] * 5, dq = Math.hypot(x - S[k], z - S[k + 1]) - S[k + 3]; if (dq < dm) { dm = dq; kb = k; } }
        }
        if (kb < 0 || dm > S[kb + 4]) continue;
        // promedio de las muestras más cercanas, para que las rampas queden lisas
        let sy = 0, sw = 0;
        for (let a = Math.max(0, cz - 1); a <= Math.min(GZ - 1, cz + 1); a++) for (let b = Math.max(0, cx - 1); b <= Math.min(GX - 1, cx + 1); b++) {
          const L = celdas[a * GX + b]; for (let q = 0; q < L.length; q++) { const k = L[q] * 5, dq = Math.hypot(x - S[k], z - S[k + 1]) - S[k + 3] - dm; if (dq < .9) { const w = 1 / ((.06 + dq) * (.06 + dq)); sy += S[k + 2] * w; sw += w; } }
        }
        const y = sy / sw, ancho = clamp(Math.abs(H[i] - y) * .9, 1.6, S[kb + 4]), w = 1 - ss(0, ancho, dm);
        H[i] += (y - H[i]) * w; WP[i] = w;
      }
    }

    // explanadas: pistas, plataformas y plazas quedan planas a su altura
    for (const L of (tab.LLANOS || [])) {
      const m = L.m || 3, circ = L.r != null, x0 = (circ ? L.x - L.r : L.x0) - m, x1 = (circ ? L.x + L.r : L.x1) + m, z0 = (circ ? L.z - L.r : L.z0) - m, z1 = (circ ? L.z + L.r : L.z1) + m;
      for (let j = Math.max(0, Math.floor((z0 - Z0) / D)); j <= Math.min(NZ - 1, Math.ceil((z1 - Z0) / D)); j++) for (let ii = Math.max(0, Math.floor((x0 - X0) / D)); ii <= Math.min(NX - 1, Math.ceil((x1 - X0) / D)); ii++) {
        const x = X0 + ii * D, z = Z0 + j * D, i = j * NX + ii, fuera = circ ? Math.hypot(x - L.x, z - L.z) - L.r : Math.hypot(Math.max(L.x0 - x, 0, x - L.x1), Math.max(L.z0 - z, 0, z - L.z1));
        if (fuera >= m) continue; const w = 1 - ss(0, m, fuera); H[i] += (L.y - H[i]) * w; if (fuera <= 0) LL[i] = 1; if (L.bio != null && w > .4) BIO[i] = L.bio;
      }
    }

    // malla con normales y colores
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), PE = new Float32Array(n);
    for (let j = 0, i = 0; j < NZ; j++) for (let ii = 0; ii < NX; ii++, i++) {
      const x = X0 + ii * D, z = Z0 + j * D, h = H[i], hl = H[ii > 0 ? i - 1 : i], hr = H[ii < NX - 1 ? i + 1 : i], hu = H[j > 0 ? i - NX : i], hd = H[j < NZ - 1 ? i + NX : i];
      let nx = hl - hr, nz = hu - hd, ny = 2 * D; const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
      pos[i * 3] = x; pos[i * 3 + 1] = h; pos[i * 3 + 2] = z; nor[i * 3] = nx; nor[i * 3 + 1] = ny; nor[i * 3 + 2] = nz; PE[i] = 1 - ny;
      pinta(x, z, h, 1 - ny, BIO[i], WP[i]); col[i * 3] = cc[0]; col[i * 3 + 1] = cc[1]; col[i * 3 + 2] = cc[2];
    }
    {
      let bor = new Uint8Array(n);
      for (let j = 1, i = NX; j < NZ - 1; j++) { i = j * NX + 1; for (let ii = 1; ii < NX - 1; ii++, i++) { const b = BIO[i]; if (BIO[i - 1] !== b || BIO[i + 1] !== b || BIO[i - NX] !== b || BIO[i + NX] !== b) bor[i] = 1; } }
      for (let paso = 0; paso < 3; paso++) {
        const c0 = col.slice(), b2 = bor.slice();
        for (let j = 1; j < NZ - 1; j++) for (let ii = 1; ii < NX - 1; ii++) {
          const i = j * NX + ii; if (!bor[i] || H[i] < -1) continue;
          for (let k = 0; k < 3; k++) col[i * 3 + k] = (c0[i * 3 + k] * 2 + c0[(i - 1) * 3 + k] + c0[(i + 1) * 3 + k] + c0[(i - NX) * 3 + k] + c0[(i + NX) * 3 + k] + .5 * (c0[(i - NX - 1) * 3 + k] + c0[(i - NX + 1) * 3 + k] + c0[(i + NX - 1) * 3 + k] + c0[(i + NX + 1) * 3 + k])) / 8;
          b2[i - 1] = b2[i + 1] = b2[i - NX] = b2[i + NX] = 1;
        }
        bor = b2;
      }
    }
    const idx = [];
    for (let j = 0; j < NZ - 1; j++) for (let ii = 0; ii < NX - 1; ii++) {
      const a = j * NX + ii, b = a + 1, c = a + NX, d = c + 1;
      if (H[a] < -1.4 && H[b] < -1.4 && H[c] < -1.4 && H[d] < -1.4) continue;
      if (Math.abs(H[a] - H[d]) < Math.abs(H[b] - H[c])) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx); g.computeBoundingSphere();
    const malla = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); malla.receiveShadow = true; malla.castShadow = false;
    // sombra del terreno: una copia tosca (1 de cada 3 puntos) que solo se usa para proyectar sombra
    const SM = 3, sx = Math.floor((NX - 1) / SM) + 1, sz = Math.floor((NZ - 1) / SM) + 1, sp = new Float32Array(sx * sz * 3), si = [];
    for (let j = 0; j < sz; j++) for (let ii = 0; ii < sx; ii++) { const k = j * sx + ii, o = (j * SM) * NX + ii * SM; sp[k * 3] = pos[o * 3]; sp[k * 3 + 1] = pos[o * 3 + 1] - .25; sp[k * 3 + 2] = pos[o * 3 + 2]; }
    for (let j = 0; j < sz - 1; j++) for (let ii = 0; ii < sx - 1; ii++) { const a = j * sx + ii, b = a + 1, c = a + sx, d = c + 1; if (sp[a * 3 + 1] < 1 && sp[b * 3 + 1] < 1 && sp[c * 3 + 1] < 1 && sp[d * 3 + 1] < 1) continue; si.push(a, c, b, b, c, d); }
    const gs = new T.BufferGeometry(); gs.setAttribute('position', new T.BufferAttribute(sp, 3)); gs.setIndex(si);
    const sombra = new T.Mesh(gs, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); sombra.castShadow = true; sombra.frustumCulled = false; sombra.renderOrder = -5;

    // consultas
    const muestra = (A, x, z) => {
      const fx = clamp((x - X0) / D, 0, NX - 1.001), fz = clamp((z - Z0) / D, 0, NZ - 1.001), ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, i = iz * NX + ix;
      return (A[i] * (1 - u) + A[i + 1] * u) * (1 - v) + (A[i + NX] * (1 - u) + A[i + NX + 1] * u) * v;
    };
    const cerca = (A, x, z) => A[clamp(Math.round((z - Z0) / D), 0, NZ - 1) * NX + clamp(Math.round((x - X0) / D), 0, NX - 1)];
    const agua = hazAgua(H), cielo = hazCielo(), _c = new T.Color();
    return {
      malla, sombra, agua, cielo, SOL, H, NX, NZ, X0, Z0, X1, Z1, D, VC, CRISTO, LAGUNA, POZA, RIO, RIOY, BARRANCO, PICOS,
      LLANOS: tab.LLANOS || [], llano: (x, z) => cerca(LL, x, z) === 1,
      alto: (x, z) => muestra(H, x, z), bio: (x, z) => cerca(BIO, x, z), costa: (x, z) => muestra(DC, x, z), camino: (x, z) => muestra(WP, x, z), pend: (x, z) => muestra(PE, x, z),
      tiempo: t => { agua.material.uniforms.t.value = t; cielo.material.uniforms.t.value = t; },
      // k: 0 mediodía … 1 tarde dorada (la recta final). Cambia los colores del cielo y del mar; las luces las cambia quien pinta.
      tarde: k => {
        const ua = agua.material.uniforms, uc = cielo.material.uniforms, m = (u, a, b) => u.value.set(a).lerp(_c.set(b), k);
        m(uc.cArriba, '#3f9fe8', '#4b86d9'); m(uc.cMedio, '#8fd0f5', '#ffc48e'); m(uc.cHor, '#e4f4fb', '#ffe2b8'); m(uc.cSol, '#fff3d2', '#ffd9a0'); uc.velo.value = .34 + .3 * k;
        m(ua.cBajo, '#7fe6dd', '#8fe3cf'); m(ua.cMedio, '#34b5e4', '#3fb0d8'); m(ua.cHondo, '#1c86d6', '#2a7ec4'); m(ua.cRef, '#d3ecf8', '#ffd9ae');
      }
    };
  }
  return { crea, SOL, ss, fbm, clamp };
})();
