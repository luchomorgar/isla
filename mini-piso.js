'use strict';
/* Minijuego "Piso Frágil".
   Dentro del volcán cuelgan cuatro pisos de losas hexagonales, uno sobre otro, y abajo de todo está la lava. La losa que
   pisas se prende, tiembla y al segundo se cae: no puedes quedarte quieto. Correr gasta mucho piso; saltar de losa en losa
   gasta menos (solo cuenta la losa donde caes). Cuando te quedas sin piso caes al de abajo, y debajo del cuarto ya solo hay
   lava. Gana quien aguante más. Para que no se alargue, a su hora el volcán agrieta cada piso: rachas cortas de losas que
   parpadean en rojo un rato antes de caerse (primero la orilla, al final el centro).
   Ritmo: cada vez que alguien cae a la lava, la lava se enfría un momento: bajo los que quedan en el piso más bajo vuelve a salir
   piso (roca oscura, ya fría) y el volcán deja de agrietar unos segundos (RESPIRO, menos hacia el final). Así las salidas se reparten (antes llegaban casi todas juntas en los
   últimos 5 segundos) y después de cada una hay un respiro antes de que vuelva a apretar.
   Cámara: con una sola persona la sigue de cerca y baja con ella cuando cae (sin perderla de vista); con dos o más, una vista
   general que las muestra a todas; sin personas (fondo del menú), una vista general que se mece. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const NF = 4;                                              // pisos
  const S = 1.8, RC = S / Math.sqrt(3), RI = S / 2;          // distancia entre centros de losas, radio a la punta y radio al canto
  const RB = 12.2, NQ = 9, NG = NQ * 2 + 1, NN = NG * NG;     // radio del piso (163 losas) y la rejilla donde caben
  const Y = [0, -10, -20, -30], LAVA = -36.5, GRUESO = .5;   // altura de cada piso, de la lava y grosor de una losa
  const VEL = 4.6, AG = 16, AA = 6;                          // velocidad al correr y qué tan pronto se alcanza (en el piso y en el aire)
  const VJ = 8.6, GS = 27, GB = 36, VCAE = 19;               // salto: impulso, gravedad al subir, gravedad al bajar y tope de caída
  const T_AIRE = VJ / GS + VJ / Math.sqrt(GS * GB), SALTO = VEL * T_AIRE;   // lo que dura un salto y lo que avanza
  const DUR = [1.05, 1.02, .98, .95], AVISO = 2.4, GRACIA = 1.6;   // segundos que aguanta una losa pisada (por piso), la de la grieta que avisa y el respiro de la salida
  const GA = [6, 11, 16, 21], GZ = [31, 40, 49, 60], GP = 1.6, GO = .35;   // grietas: de cuándo a cuándo se agrieta cada piso, cómo se acelera y cuánto antes cae la orilla
  const RESPIRO = [5, 3], RFRIA = 3.4;                      // al caer alguien a la lava: segundos sin grietas (antes y después del segundo 50) y radio del piso que vuelve bajo los de más abajo
  const RJ = .36, MARGEN = .2, BAR = .42;                    // radio de un jugador, cuánto sostiene el canto de una losa vecina y distancia al barandal
  const BUF = .15, COY = .1, ATUR = .22;                     // salto adelantado, salto tardío y tropiezo al caer de piso
  const PASO = 1 / 120, FIGS = 1.2;
  const ELF = .8, DF = 10.6, ELG = 1.02, FOVG = 40;          // cámara: inclinación y distancia al seguir a una persona; inclinación y lente de la vista general
  // Máquinas: fácil, normal y difícil.
  //   react = cada cuánto deciden · ruido = qué tan chueco caminan · vista = hasta dónde miran su camino · reloj = saben cuánto le queda a una losa prendida
  //   salto = atinan a saltar un hueco · brinca = van a saltitos para gastar menos piso · aire = qué tan bien escogen dónde caer
  //   corta = le cortan el paso a otro · lejos = se apartan de los demás · despiste = a veces no ven por dónde van
  //   espera = aguantan en su losa hasta el último momento y saltan a la de junto · sabe = saben que la orilla se cae primero
  //   ultimo = sin salida, saltan en el último instante para durar un poco más
  const NIV = [
    { react: .2, ruido: .2, vista: 4.4, reloj: 0, ojo: .5, calma: .06, salto: .82, brinca: .22, aire: .7, corta: 0, lejos: 0, despiste: .095, espera: 0, sabe: .2, ultimo: 0 },   // (un poco más torpe que antes: con el respiro de la lava, una principiante casi no les ganaba)
    { react: .17, ruido: .15, vista: 4.9, reloj: 1, ojo: 0, calma: .1, salto: .93, brinca: .5, aire: .86, corta: .2, lejos: .5, despiste: .04, espera: .3, sabe: .6, ultimo: .3 },
    { react: .1, ruido: .06, vista: 5.9, reloj: 1, ojo: 0, calma: .13, salto: 1, brinca: .8, aire: 1, corta: .5, lejos: 1, despiste: 0, espera: 1, sabe: 1, ultimo: 1 }
  ];
  const PES = { val: 1.25, med: .9 };
  // colores de cada piso: tapa, canto, ranura, barandal y migas; el último lleva lava en las juntas
  const PAL = [
    { p: '#4fd8c6', r: '#16a092', g: '#0b4f49', b: '#0f7d72', m: ['#8ff0e2', '#16a092', '#ffffff'] },
    { p: '#b49af6', r: '#7655cf', g: '#33236b', b: '#563aa6', m: ['#d4c4ff', '#7655cf', '#ffffff'] },
    { p: '#fbecc9', r: '#d6ae74', g: '#74532c', b: '#a87d43', m: ['#fff3d6', '#d6ae74', '#ffffff'] },
    { p: '#5f4d7c', r: '#3a2c50', g: '#1b1226', b: '#2a1f3c', m: ['#5f4d7c', '#2b2238', '#ff8a3a'], gl: [1.35, .38, .08] }
  ];
  const ROCA = ['#5b4046', '#4a333b', '#6b4d4e', '#3e2a33'];

  /* ---------- la rejilla de hexágonos (se calcula una sola vez) ----------
     Losas de punta a los lados (canto plano arriba y abajo). Casilla (q, r) → índice q + NQ + (r + NQ) * NG. */
  const KQ = 2 / (3 * RC), KQ2 = 1 / (3 * RC), KR = 1 / S;
  function celda(x, z) {
    const qf = x * KQ, rf = z * KR - x * KQ2, sf = -qf - rf;
    let q = Math.round(qf), r = Math.round(rf); const s = Math.round(sf), dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
    if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
    if (q < -NQ || q > NQ || r < -NQ || r > NQ) return -1;
    return q + NQ + (r + NQ) * NG;
  }
  // distancia "hexagonal" desde el centro de una losa: vale RI justo en el canto
  const hexd = (dx, dz) => { const ax = Math.abs(dx), az = Math.abs(dz); return Math.max(ax * .8660254 + az * .5, az); };
  let LY = null;
  function rejilla() {
    if (LY) return LY;
    const CX = new Float32Array(NN), CZ = new Float32Array(NN), CD = new Float32Array(NN), LAY = new Uint8Array(NN), CEL = [], N1 = [], N2 = [], D1 = [], D2 = [];
    for (let dr = -2; dr <= 2; dr++) for (let dq = -2; dq <= 2; dq++) { const h = (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; if (h === 1) D1.push([dq, dr]); else if (h === 2) D2.push([dq, dr]); }
    for (let r = -NQ; r <= NQ; r++) for (let q = -NQ; q <= NQ; q++) {
      const k = q + NQ + (r + NQ) * NG, x = 1.5 * RC * q, z = S * (r + q / 2);
      CX[k] = x; CZ[k] = z; CD[k] = Math.hypot(x, z); if (CD[k] <= RB) { LAY[k] = 1; CEL.push(k); }
    }
    const vec = (k, D) => { const q = k % NG - NQ, r = ((k / NG) | 0) - NQ, l = []; for (const [dq, dr] of D) { const q2 = q + dq, r2 = r + dr; if (q2 >= -NQ && q2 <= NQ && r2 >= -NQ && r2 <= NQ && LAY[q2 + NQ + (r2 + NQ) * NG]) l.push(q2 + NQ + (r2 + NQ) * NG); } return Int16Array.from(l); };
    for (let k = 0; k < NN; k++) { N1.push(vec(k, D1)); N2.push(vec(k, D2)); }
    // por dónde puede andar el centro de un jugador: dentro del piso y a BAR del barandal (una tabla fina, para no calcularlo a cada paso)
    const FR = .1, XM = RB + 2, FN = Math.round(XM * 2 / FR) + 1, FOOT = new Uint8Array(FN * FN), en = (x, z) => { const k = celda(x, z); return k >= 0 && LAY[k] === 1; };
    for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
      const x = -XM + i * FR, z = -XM + j * FR; let ok = en(x, z);
      for (let a = 0; a < 12 && ok; a++) ok = en(x + Math.cos(a * PI / 6) * BAR, z + Math.sin(a * PI / 6) * BAR);
      FOOT[i + j * FN] = ok ? 1 : 0;
    }
    LY = { CX, CZ, CD, LAY, CEL, N1, N2, D1, FOOT, FR, XM, FN };
    return LY;
  }

  // Lo que este juego le agrega a las pantallas comunes: en la ficha de cada quien, en qué piso va.
  const CSS = `
.pf-chip { padding-bottom: 7px !important; }
.pf-chip .mn-bar { display: none; }
.pf-pisos { display: grid; gap: 2px; margin-left: 2px; }
.pf-pisos i { display: block; width: 15px; height: 4px; border-radius: 3px; background: #e6d5c6; transition: background .2s, transform .25s cubic-bezier(.2, 1.6, .4, 1), opacity .2s; }
.pf-pisos i.pf-on { background: var(--c); transform: scaleX(1.3); box-shadow: 0 0 0 1.5px #fff, 0 1px 5px var(--c); }
.pf-pisos i.pf-ya { opacity: .3; }
.pf-txt { font: 600 13.5px/1 Fredoka, Nunito, sans-serif; color: #8a776b; min-width: 46px; white-space: nowrap; }
.pf-chip.pf-lava .pf-txt { color: #e2501c; }
.pf-chip.pf-baja { animation: pf-baja .5s cubic-bezier(.2, 1.5, .4, 1); }
.mn-chip.mn-out .pf-pisos, .mn-chip.mn-out .pf-txt { display: none; }
.mn.pf-podio .mn-emb, .mn.pf-podio .mn-palo { opacity: 0 !important; pointer-events: none !important; transition: opacity .25s; }   /* en el podio los botones táctiles no tapan la tabla */
@keyframes pf-baja { 0% { transform: translateY(0); } 35% { transform: translateY(9px) scale(.95); } 100% { transform: translateY(0); } }
@media (max-height: 520px) { .pf-txt { font-size: 11.5px; min-width: 38px; } .pf-pisos { gap: 1.5px; } .pf-pisos i { width: 12px; height: 3px; } .pf-chip { padding-bottom: 4px !important; } }
@media (max-aspect-ratio: 5/4) and (max-width: 480px) { .pf-pisos { display: none; } .pf-txt { min-width: 0; font-size: 13px; } }   /* celular parado: las cuatro fichas en una fila */
@media (prefers-reduced-motion: reduce) { .pf-chip.pf-baja { animation: none; } }`;
  let hojas = 0, hoja = null;
  function estilo(k) {
    hojas += k;
    if (hojas > 0 && !hoja) { hoja = document.createElement('style'); hoja.textContent = CSS; document.head.appendChild(hoja); }
    else if (hojas <= 0 && hoja) { hoja.remove(); hoja = null; hojas = 0; }
  }

  // Una losa hexagonal de juguete: esquinas redondas, canto biselado y una tapa en medio un poco más alta, con una ranura alrededor.
  // Cada vértice lleva una marca (tag) de qué parte es: 0 tapa, 1 ranura, 2 borde, 3 costado, 4 costado de abajo, 5 panza.
  function hexGeo(a, h) {
    const ns = 2, np = 6 * (ns + 1), pos = [], tag = [], idx = [];
    const anillo = (dd, r, y, tg) => {
      const k0 = pos.length / 3, cr = (a - dd - r) / Math.cos(PI / 6);
      for (let c = 0; c < 6; c++) { const th = c * PI / 3, cx = Math.cos(th) * cr, cz = Math.sin(th) * cr; for (let s = 0; s <= ns; s++) { const ph = th - PI / 6 + s / ns * PI / 3; pos.push(cx + Math.cos(ph) * r, y, cz + Math.sin(ph) * r); tag.push(tg); } }
      return k0;
    };
    const punto = (y, tg) => { pos.push(0, y, 0); tag.push(tg); return pos.length / 3 - 1; };
    const une = (A, B) => { for (let k = 0; k < np; k++) { const a0 = A + k, a1 = A + (k + 1) % np, b0 = B + k, b1 = B + (k + 1) % np; idx.push(a0, a1, b0, a1, b1, b0); } };
    const hp = .055, c0 = punto(hp, 0);
    const rs = [anillo(a * .38, .1, hp, 0), anillo(a * .32, .12, hp - .03, 0), anillo(a * .295, .12, -.012, 1), anillo(a * .27, .12, -.032, 1), anillo(a * .245, .13, -.004, 2),
      anillo(.085, .15, 0, 2), anillo(.022, .16, -.032, 2), anillo(0, .17, -.09, 3), anillo(0, .17, -h + .07, 4), anillo(.07, .12, -h, 5)];
    for (let k = 0; k < np; k++) idx.push(c0, rs[0] + (k + 1) % np, rs[0] + k);
    for (let j = 0; j < rs.length - 1; j++) une(rs[j], rs[j + 1]);
    const c1 = punto(-h, 5), b = rs[rs.length - 1]; for (let k = 0; k < np; k++) idx.push(c1, b + k, b + (k + 1) % np);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('tag', new T.Float32BufferAttribute(tag, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // Varias piezas en una sola malla, con el color en los vértices. Cada pieza: { g (geometría), m (matriz), c (color) o cf(color, x, y, z) }
  // y, si es de un piso, fl (el piso): así el barandal de un piso se puede desvanecer junto con sus losas.
  function funde(ps) {
    let nv = 0; const gs = ps.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); g.applyMatrix4(p.m); nv += g.attributes.position.count; return g; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), co = new Float32Array(nv * 3), c = new T.Color(), fl = ps.some(p => p.fl != null) ? new Float32Array(nv).fill(-1) : null; let o = 0;
    ps.forEach((p, u) => {
      const a = gs[u].attributes, k = a.position.count; pos.set(a.position.array, o * 3); nor.set(a.normal.array, o * 3); if (fl && p.fl != null) fl.fill(p.fl, o, o + k);
      if (p.c != null) c.set(p.c);
      for (let i = 0; i < k; i++) { if (p.cf) p.cf(c, a.position.getX(i), a.position.getY(i), a.position.getZ(i)); co[(o + i) * 3] = c.r; co[(o + i) * 3 + 1] = c.g; co[(o + i) * 3 + 2] = c.b; }
      o += k; gs[u].dispose();
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(co, 3)); if (fl) g.setAttribute('aF', new T.BufferAttribute(fl, 1)); return g;
  }
  // Ruido suave que se repite sin costura, horneado en una textura (dos campos distintos, en rojo y en verde). Con él se
  // pintan la lava, las cascadas y el velo de calor: leer una textura cuesta mucho menos que calcular el ruido en cada pixel.
  function ruidoTex(N, B) {
    const d = new Uint8Array(N * N * 4), v = new Float32Array(N * N);
    for (let c = 0; c < 2; c++) {
      v.fill(0);
      for (let o = 0; o < 3; o++) {
        const F = B << o, amp = .5 / (1 << o), L = new Float32Array(F * F); let sm = 1 + c * 977 + o * 131;
        for (let k = 0; k < L.length; k++) { sm = sm * 16807 % 2147483647; L[k] = sm / 2147483647; }
        for (let y = 0; y < N; y++) {
          const fy = y / N * F, j = Math.floor(fy), j1 = (j + 1) % F; let ty = fy - j; ty = ty * ty * (3 - 2 * ty);
          for (let x = 0; x < N; x++) { const fx = x / N * F, i = Math.floor(fx), i1 = (i + 1) % F; let tx = fx - i; tx = tx * tx * (3 - 2 * tx); const a = L[i + j * F], b = L[i1 + j * F]; v[x + y * N] += amp * (a + (b - a) * tx + (L[i + j1 * F] + (L[i1 + j1 * F] - L[i + j1 * F]) * tx - a - (b - a) * tx) * ty); }
        }
      }
      for (let k = 0; k < N * N; k++) d[k * 4 + c] = Math.round(v[k] * 255);
    }
    for (let k = 0; k < N * N; k++) d[k * 4 + 3] = 255;
    const tx = new T.DataTexture(d, N, N, T.RGBAFormat); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true; return tx;
  }

  MINI.registra({ id: 'piso', n: 'Piso Frágil', d: 'Las losas se caen donde pisas y vas bajando de piso en piso. Debajo del último está la lava: gana quien aguante más.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, G = rejilla(), { CX, CZ, CD, LAY, CEL, N1, N2, FOOT, FR, XM, FN } = G;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(50, 16 / 9, .4, 420);
    const dentro = (x, z) => { const i = Math.round((x + XM) / FR), j = Math.round((z + XM) / FR); return i >= 0 && i < FN && j >= 0 && j < FN && FOOT[i + j * FN] === 1; };

    /* ---------- los cuatro pisos ---------- */
    // EST: 0 = firme, 1 = prendida (se va a caer), 2 = no hay. TC: cuándo se cae la que está prendida. LO: la losa de cada casilla.
    const EST = [], TC = [], LO = [], pisos = [], ver = new Int32Array(NF), act = [], derr = new Uint8Array(NF), temb = new Uint8Array(NF);
    for (let f = 0; f < NF; f++) {
      EST.push(new Uint8Array(NN).fill(2)); TC.push(new Float32Array(NN)); LO.push(new Array(NN).fill(null)); pisos.push([]);
      CEL.forEach((k, ni) => { const q = { f, k, n: ni, x: CX[k], z: CZ[k], d: CD[k], e: 0, t0: 0, dur: 0, auto: false, tAv: 0, tem: Math.random() * 9, y: 0, vy: 0, rx: 0, rz: 0, wx: 0, wz: 0, tc: 0, s: 1, col: null }; EST[f][k] = 0; LO[f][k] = q; pisos[f].push(q); });
    }
    // El volcán agrieta cada piso a su hora, como si por él corrieran muchos más: grietas cortas (rachas de 3 a 6 losas vecinas)
    // que parpadean en rojo y al rato se caen, cada vez más seguido; más pronto cerca de la orilla y al final el centro.
    const cola = [];
    for (let f = 0; f < NF; f++) {
      const l = pisos[f].slice(), libre = new Uint8Array(NN), rachas = [];
      for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; }
      for (const q of l) libre[q.k] = 1;
      for (const q0 of l) {
        if (!libre[q0.k]) continue; const r = [q0], largo = 3 + Math.floor(Math.random() * 4); libre[q0.k] = 0; let q = q0, sd = q0.d;
        while (r.length < largo) { const vs = N1[q.k]; let c = 0, e = -1; for (let u = 0; u < vs.length; u++) if (libre[vs[u]] && Math.random() * ++c < 1) e = vs[u]; if (e < 0) break; q = LO[f][e]; libre[e] = 0; r.push(q); sd += q.d; }
        r.o = Math.random() * (1 - GO) + (1 - sd / r.length / RB) * GO; rachas.push(r);
      }
      rachas.sort((a, b) => a.o - b.o);
      rachas.forEach((r, i) => { const h = GA[f] + (GZ[f] - GA[f]) * Math.pow((i + .5) / rachas.length, 1 / GP); r.forEach((q, j) => { q.tAv = h + j * .13; cola.push(q); }); });
    }
    cola.sort((a, b) => a.tAv - b.tAv);

    /* ---------- jugadores ---------- */
    const a0 = Math.random() * TAU, r0 = 6.3;
    const P = jug.map((j, i) => {
      const a = a0 + i / n * TAU;
      return { j, i, x: Math.sin(a) * r0, z: Math.cos(a) * r0, y: 0, vx: 0, vz: 0, vy: 0, f: 0, fSal: 0, suelo: true, vivo: true, oro: false, tF: 0, mira: a + PI, buf: 0, coy: 0, atur: 0, caidas: 0, saltos: 0, enSalto: false, err: [0, 0, 0],
        hum: j.humano, per: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), ctl: { x: 0, z: 0, salta: false },
        ia: { t: Math.random() * .25, tm: 0, mx: 0, mz: 0, hayM: false, ang: a + PI, dSal: -1, corte: null, tCor: 0, losa: null, aguanta: false, lx: 0, lz: 0, tl: -1, fin: null, finOk: false } };
    });
    const PER = P.filter(p => p.per);

    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, sig = 0, lento = 1, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, apuro = false, nb = 0;
    const fin = new Promise(r => { finOk = r; }), fuera = [], bajas = [];

    /* ---------- el piso ---------- */
    function desgasta(q, dur, pisada) {
      if (q.e !== 0) return; q.e = 1; q.auto = !pisada; EST[q.f][q.k] = 1; q.t0 = t; q.dur = dur; TC[q.f][q.k] = t + dur; act.push(q); ver[q.f]++;
      if (V) V.gasta(q, pisada);
    }
    // ¿Qué losa sostiene a quien está en (x, z) del piso f? El canto de una losa vecina también cuenta. Con `gasta`, lo que pisa se prende.
    function apoyo(f, x, z, gasta) {
      const k = celda(x, z); if (k < 0) return null;
      const E = EST[f], dur = DUR[f] + (t < GRACIA ? GRACIA - t : 0);   // recién dado el «¡Ya!», la losa aguanta un poco más
      if (E[k] < 2) { const q = LO[f][k]; if (gasta && q.e === 0) desgasta(q, dur, true); return q; }
      const vs = N1[k]; let r = null, md = RI + MARGEN;
      for (let u = 0; u < vs.length; u++) { const k2 = vs[u]; if (E[k2] > 1) continue; const h = hexd(x - CX[k2], z - CZ[k2]); if (h < md) { md = h; r = LO[f][k2]; } }
      if (r && gasta && r.e === 0) desgasta(r, dur, true);
      return r;
    }

    /* ---------- máquinas ---------- */
    // Qué tan buena es cada losa para estar ahí: cuánto piso firme tiene alrededor y qué tan grande es el pedazo al que pertenece
    // (contando lo que se alcanza de un salto).
    const VAL = [], verC = new Int32Array(NF).fill(-1), tCam = new Float32Array(NF).fill(-9), fila = new Int16Array(NN), reg = new Int16Array(NN), tamR = new Int16Array(NN);
    for (let f = 0; f < NF; f++) VAL.push(new Float32Array(NN));
    function campo(f) {
      const Vv = VAL[f]; if (verC[f] === ver[f] || t - tCam[f] < .18) return Vv; verC[f] = ver[f]; tCam[f] = t;
      const E = EST[f]; reg.fill(-1); let nr = 0;
      for (let c = 0; c < CEL.length; c++) {
        const k0 = CEL[c]; if (E[k0] !== 0 || reg[k0] >= 0) continue;
        let a = 0, b = 0, cnt = 0; fila[b++] = k0; reg[k0] = nr;
        while (a < b) {
          const k = fila[a++], v1 = N1[k], v2 = N2[k]; cnt++;
          for (let u = 0; u < v1.length; u++) { const k2 = v1[u]; if (E[k2] === 0 && reg[k2] < 0) { reg[k2] = nr; fila[b++] = k2; } }
          for (let u = 0; u < v2.length; u++) { const k2 = v2[u]; if (E[k2] === 0 && reg[k2] < 0) { reg[k2] = nr; fila[b++] = k2; } }
        }
        tamR[nr++] = cnt;
      }
      for (let c = 0; c < CEL.length; c++) {
        const k = CEL[c]; if (E[k] !== 0) { Vv[k] = 0; continue; }
        const v1 = N1[k], v2 = N2[k]; let s = 0;
        for (let u = 0; u < v1.length; u++) if (E[v1[u]] === 0) s++;
        for (let u = 0; u < v2.length; u++) if (E[v2[u]] === 0) s += .7;
        Vv[k] = s / 14.4 * .6 + Math.min(1, tamR[reg[k]] / 36) * .4;
      }
      return Vv;
    }
    const valor = (f, x, z) => { const k = celda(x, z); return k < 0 ? 0 : campo(f)[k]; };
    // ¿La losa k aguanta todavía dentro de `ta` segundos? (las máquinas fáciles no llevan la cuenta)
    function firme(f, k, ta, L) {
      if (k < 0) return false; const e = EST[f][k];
      return e === 0 || (e === 1 && TC[f][k] - t > (L.reloj ? ta + L.calma : L.ojo));
    }
    const cae = (f, x, z, ta, L) => dentro(x, z) && firme(f, celda(x, z), ta, L);
    // Qué tan al centro está una losa: una vez que el piso se agrieta, la orilla cae antes (eso lo ve cualquiera; dónde saldrá la próxima grieta, no).
    const tarde = (f, k) => t > GA[f] - 3 ? 1 - CD[k] / RB : 0;
    // Camina en línea recta desde p: hasta dónde llega con piso (saltando huecos si puede) y qué tan bueno es el lugar al que llega.
    const RU = { seg: 0, sal: -1, x: 0, z: 0, val: 0, med: 0 };
    function ruta(p, ang, largo, L, puede) {
      const sx = Math.sin(ang), sz = Math.cos(ang), f = p.f, ds = .32, Vv = campo(f); let s = 0, saltos = puede ? 0 : 9, ck = celda(p.x, p.z), sv = 0, nv = 0;
      RU.sal = -1;
      while (s < largo) {
        const s1 = s + ds, x = p.x + sx * s1, z = p.z + sz * s1; if (!dentro(x, z)) break;
        const k = celda(x, z);
        if (k !== ck) {
          if (firme(f, k, s1 / VEL, L)) { ck = k; sv += Vv[k]; nv++; }
          else {   // un hueco: ¿lo brinco?
            let jd = 0;
            if (saltos < 2) { if (cae(f, p.x + sx * (s + SALTO), p.z + sz * (s + SALTO), (s + SALTO) / VEL, L)) jd = SALTO; else if (cae(f, p.x + sx * (s + SALTO * .72), p.z + sz * (s + SALTO * .72), (s + SALTO) / VEL, L)) jd = SALTO * .72; }
            if (!jd) break;
            if (!saltos) RU.sal = s; saltos++; s += jd; ck = celda(p.x + sx * s, p.z + sz * s); if (ck >= 0) { sv += Vv[ck]; nv++; } continue;
          }
        }
        s = s1;
      }
      RU.seg = s; RU.x = p.x + sx * s; RU.z = p.z + sz * s; RU.val = valor(f, RU.x, RU.z); RU.med = nv ? sv / nv : 0;
    }
    function nuevaMeta(p, L) {
      const ia = p.ia, f = p.f, Vv = campo(f); let mejor = -1e9, bk = -1;
      for (let c = 0; c < CEL.length; c++) {
        const k = CEL[c], v = Vv[k]; if (v <= 0) continue; const x = CX[k], z = CZ[k];
        let s = v - Math.hypot(x - p.x, z - p.z) * .022 + Math.random() * (.05 + L.ruido * .3) + L.sabe * .3 * tarde(f, k);
        if (L.lejos) for (let u = 0; u < n; u++) { const q = P[u]; if (q !== p && q.vivo && q.f === f) { const e = Math.hypot(x - q.x, z - q.z); if (e < 4.8) s -= L.lejos * .12 * (1 - e / 4.8); } }
        if (s > mejor) { mejor = s; bk = k; }
      }
      ia.hayM = bk >= 0; if (ia.hayM) { ia.mx = CX[bk]; ia.mz = CZ[bk]; }
    }
    // En el aire: escoge en qué losa caer y se acomoda para llegar justo a ella.
    function vuela(p, L) {
      const c = p.ctl, f = p.f, ia = p.ia;
      if (f >= NF) { const a = t * 9 + p.i * 2; c.x = Math.sin(a) * .5; c.z = Math.cos(a) * .5; return; }   // ya no hay piso abajo: solo queda manotear
      const dy = Math.max(0, p.y - Y[f]), vy = p.vy, tau = vy > 0 ? vy / GS + Math.sqrt((2 * dy + vy * vy / GS) / GB) : (vy + Math.sqrt(vy * vy + 2 * GB * dy)) / GB;
      const alc = .4 + tau * VEL * .7 * L.aire, px = p.x + p.vx * tau, pz = p.z + p.vz * tau, Vv = campo(f);   // cuánto puede corregir de aquí a que llegue
      let k0 = celda(px, pz); if (k0 < 0) k0 = celda(p.x, p.z); if (k0 < 0) return;
      let mejor = -1e9, bx = 0, bz = 0, ok = false;
      for (let u = -1; u < N1[k0].length + N2[k0].length; u++) {
        const k = u < 0 ? k0 : u < N1[k0].length ? N1[k0][u] : N2[k0][u - N1[k0].length];
        if (!LAY[k] || !firme(f, k, tau, L)) continue;
        const x = CX[k], z = CZ[k], dp = Math.hypot(x - px, z - pz); if (dp > alc || Math.hypot(x - p.x, z - p.z) > tau * VEL + .5) continue;
        const s = Vv[k] * 1.4 + (EST[f][k] === 0 ? .5 : 0) - dp * .2 + Math.random() * L.ruido * .5 + L.sabe * .25 * tarde(f, k) + (ia.tl > t && Math.abs(x - ia.lx) < .1 && Math.abs(z - ia.lz) < .1 ? .8 : 0);
        if (s > mejor) { mejor = s; bx = x; bz = z; ok = true; }
      }
      if (!ok) return;
      const kk = 1 / (Math.max(tau, .1) * VEL); let ux = (bx - p.x) * kk, uz = (bz - p.z) * kk; const m = Math.hypot(ux, uz); if (m > 1) { ux /= m; uz /= m; }
      c.x = ux; c.z = uz;
    }
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl, L = NIV[p.niv];
      if (ia.dSal >= 0) { if (!p.suelo) ia.dSal = -1; else { ia.dSal -= Math.hypot(p.vx, p.vz) * h; if (ia.dSal <= 0) { ia.dSal = -1; c.salta = true; } } }   // el salto que tenía planeado
      ia.t -= h; if (ia.t > 0) return;
      const dtI = L.react * (.7 + Math.random() * .6); ia.t = dtI;
      if (Math.random() < L.despiste) return;   // se distrajo: sigue como iba
      if (!p.suelo) { vuela(p, L); return; }
      const f = p.f, Vv = campo(f), puede = p.atur <= 0, k0 = celda(p.x, p.z), q0 = k0 >= 0 && EST[f][k0] < 2 ? LO[f][k0] : null;
      let aqui = 0; if (k0 >= 0) { const v1 = N1[k0]; for (let u = 0; u < v1.length; u++) if (Vv[v1[u]] > aqui) aqui = Vv[v1[u]]; }   // qué tan bien está lo que me rodea
      // 0) aguantar en mi losa hasta que esté por caerse y entonces brincar a la de junto: así el piso dura mucho más
      if (L.espera && puede && q0 && q0.e === 1 && !q0.auto) {
        if (ia.losa !== q0) { ia.losa = q0; ia.aguanta = !ia.corte && Math.random() < L.espera * (.3 + .7 * clamp((.85 - aqui) / .4, 0, 1)); }
        if (ia.aguanta) {
          if (TC[f][q0.k] - t > L.react * 1.3 + .2) { c.x = clamp((q0.x - p.x) * 1.5, -.6, .6); c.z = clamp((q0.z - p.z) * 1.5, -.6, .6); ia.dSal = -1; return; }
          let mej = -1e9, bx = 0, bz = 0; const v1 = N1[k0];
          for (let u = 0; u < v1.length; u++) {
            const k2 = v1[u]; if (EST[f][k2] !== 0) continue; const x = CX[k2], z = CZ[k2];
            let s = Vv[k2] + Math.random() * .1 + L.sabe * .3 * tarde(f, k2);
            for (let kk = 0; kk < n; kk++) { const r = P[kk]; if (r !== p && r.vivo && r.f === f && Math.hypot(r.x - x, r.z - z) < 2) s -= .4; }
            if (s > mej) { mej = s; bx = x; bz = z; }
          }
          if (mej > -1e8) { const a = Math.atan2(bx - p.x, bz - p.z); ia.ang = a; c.x = Math.sin(a); c.z = Math.cos(a); c.salta = true; ia.lx = bx; ia.lz = bz; ia.tl = t + 1; ia.dSal = -1; return; }
          ia.aguanta = false;   // no hay a dónde brincar: a correr
        }
      }
      // 1) hacia dónde hay más piso
      ia.tm -= dtI; if (ia.tm <= 0) { ia.tm = .5 + Math.random() * .5 + (2 - p.niv) * .3; nuevaMeta(p, L); }
      const dm = ia.hayM ? Math.hypot(ia.mx - p.x, ia.mz - p.z) : 0, am = Math.atan2(ia.mx - p.x, ia.mz - p.z);
      // 2) el rival más cercano en mi piso
      let riv = null, dr = 1e9;
      for (let k = 0; k < n; k++) { const q = P[k]; if (q === p || !q.vivo || q.f !== f) continue; const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < dr) { dr = e; riv = q; } }
      // 3) cortarle el paso: cruzar corriendo por delante de él para dejarle una zanja
      let hc = false, ac = 0;
      if (ia.corte) {
        const q = ia.corte; ia.tCor -= dtI;
        if (!q.vivo || q.f !== f || ia.tCor <= 0 || aqui < .3) ia.corte = null;
        else { const qs = Math.hypot(q.vx, q.vz), cx = q.x + (qs > .5 ? q.vx / qs * 3.6 : 0) - p.x, cz = q.z + (qs > .5 ? q.vz / qs * 3.6 : 0) - p.z; if (Math.hypot(cx, cz) < 1.3) ia.corte = null; else { hc = true; ac = Math.atan2(cx, cz); } }
      } else if (L.corta && riv && dr > 2.2 && dr < 9.5 && aqui > .5 && Math.random() < L.corta * dtI * 1.6) { ia.corte = riv; ia.tCor = 1.8; }
      // 4) se prueban varias direcciones y se queda con la mejor
      const nd = p.niv ? 16 : 12; let mejor = -1e9, bAng = ia.ang, bSal = -1, bHop = false, sMax = 0;
      for (let k = 0; k < nd; k++) {
        const ang = ia.ang + k / nd * TAU, sx = Math.sin(ang), sz = Math.cos(ang); ruta(p, ang, L.vista, L, puede); if (RU.seg > sMax) sMax = RU.seg;
        let s = 1.8 * Math.min(1, RU.seg / L.vista) + PES.val * RU.val + PES.med * RU.med + .28 * Math.cos(ang - ia.ang) + (dm > 2 ? .5 * Math.cos(ang - am) : 0);
        if (riv && L.lejos) { const e = Math.hypot(RU.x - riv.x, RU.z - riv.z); if (e < 3.6) s -= L.lejos * .5 * (1 - e / 3.6); }
        if (hc) s += Math.cos(ang - ac);
        if (L.sabe) { const ke = celda(RU.x, RU.z); if (ke >= 0 && LAY[ke]) s += L.sabe * .35 * tarde(f, ke); }
        if (RU.seg < .9 && f < NF - 1 && p.niv) s += .7 * valor(f + 1, RU.x + sx * 1.1, RU.z + sz * 1.1);   // sin salida: al menos caer donde abajo haya piso
        let hop = false;
        if (puede && RU.sal < 0 && L.brinca && !hc) { const lx = p.x + sx * SALTO, lz = p.z + sz * SALTO, kl = celda(lx, lz); hop = kl >= 0 && dentro(lx, lz) && EST[f][kl] === 0; if (hop) s += .3 * L.brinca; }
        s += (Math.random() - .5) * L.ruido * .9;
        if (s > mejor) { mejor = s; bAng = ang; bSal = RU.sal; bHop = hop; }
      }
      // sin salida: quedarse hasta el final y saltar justo antes de que se caiga la losa
      if (sMax < .6 && puede && q0 && q0.e === 1) {
        if (ia.fin !== q0) { ia.fin = q0; ia.finOk = Math.random() < L.ultimo; }
        if (ia.finOk) { c.x = clamp((q0.x - p.x) * 1.5, -.6, .6); c.z = clamp((q0.z - p.z) * 1.5, -.6, .6); ia.dSal = -1; if (TC[f][q0.k] - t < L.react * 1.3 + .05) c.salta = true; return; }
      }
      ia.ang = bAng; const an = bAng + (Math.random() - .5) * L.ruido;
      c.x = Math.sin(an); c.z = Math.cos(an); ia.dSal = -1;
      if (bSal >= 0) { if (Math.random() < L.salto) ia.dSal = bSal; }
      else if (bHop && Math.random() < L.brinca) c.salta = true;
    }

    /* ---------- un paso de física ---------- */
    function brinca(p) { p.enSalto = true; p.vy = VJ; p.suelo = false; p.coy = 0; p.buf = 0; p.fSal = p.f; p.saltos++; if (V) V.salta(p); }
    function aterriza(p, deOro) {
      const cayo = p.fSal !== p.f; p.y = Y[Math.min(p.f, NF - 1)]; p.vy = 0; p.suelo = true; p.coy = 0;
      if (cayo) { p.atur = ATUR; p.vx *= .35; p.vz *= .35; p.caidas++; }
      if (deOro) p.oro = true;
      p.fSal = p.f; p.ia.t = Math.min(p.ia.t, cayo ? .12 : .04); if (V) V.aterriza(p, cayo);
    }
    function mueve(p, h) {
      const c = p.ctl, juego = fase === 'juego'; let ix = c.x, iz = c.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
      if (m > .2) p.mira = Math.atan2(ix, iz);
      if (p.atur > 0) p.atur -= h;
      const k = p.atur > 0 ? .35 : 1, a = 1 - Math.exp(-(p.suelo ? AG : AA) * h);
      p.vx += (ix * VEL * k - p.vx) * a; p.vz += (iz * VEL * k - p.vz) * a;
      let nx = p.x + p.vx * h, nz = p.z + p.vz * h;
      if (!dentro(nx, nz)) { if (dentro(nx, p.z)) { nz = p.z; p.vz = 0; } else if (dentro(p.x, nz)) { nx = p.x; p.vx = 0; } else { nx = p.x; nz = p.z; p.vx = p.vz = 0; } }
      p.x = nx; p.z = nz;
      if (c.salta) { c.salta = false; p.buf = BUF; } else if (p.buf > 0) p.buf -= h;
      if (p.suelo) {
        if (!juego) return;   // quien ya ganó no se cae
        if (apoyo(p.f, p.x, p.z, true)) { if (p.buf > 0 && p.atur <= 0) brinca(p); }
        else { p.suelo = false; p.enSalto = false; p.coy = COY; p.vy = 0; p.fSal = p.f; const k2 = celda(p.x, p.z), q = k2 >= 0 ? LO[p.f][k2] : null; p.err[q && q.e > 1 && t - q.t0 - q.dur < .12 ? 0 : 1]++; }
        return;
      }
      if (p.coy > 0) {   // un instante de gracia en el borde: todavía puede saltar o alcanzar otra losa
        p.coy -= h;
        if (apoyo(p.f, p.x, p.z, juego)) { p.suelo = true; p.coy = 0; return; }
        if (p.buf > 0 && p.atur <= 0 && juego) brinca(p); else if (p.coy > 0) return;
      }
      p.vy -= (p.vy > 0 ? GS : GB) * h; if (p.vy < -VCAE) p.vy = -VCAE;
      const y1 = p.y + p.vy * h;
      if (p.vy < 0 && p.f < NF && y1 <= Y[p.f]) {   // llegó a la altura de un piso: ¿hay losa?
        if (apoyo(p.f, p.x, p.z, juego)) { aterriza(p, false); return; }
        if (!juego) { aterriza(p, true); return; }
        if (p.enSalto) p.err[2]++;
        p.f++; if (V) V.pasa(p);
      }
      p.y = y1;
      if (juego && p.y < LAVA + .1) { p.vivo = false; p.tF = t; bajas[nb++] = p; }
    }
    function choques() {
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], B = P[b]; if (!A.vivo || !B.vivo || Math.abs(A.y - B.y) > 1.2) continue;
        const dx = B.x - A.x, dz = B.z - A.z, dd = Math.hypot(dx, dz); if (dd >= RJ * 2 || dd < 1e-5) continue;
        const nx = dx / dd, nz = dz / dd, s = (RJ * 2 - dd) / 2;
        if (dentro(A.x - nx * s, A.z - nz * s)) { A.x -= nx * s; A.z -= nz * s; }
        if (dentro(B.x + nx * s, B.z + nz * s)) { B.x += nx * s; B.z += nz * s; }
        const vn = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
        if (vn < -1.5) { const g = Math.min(2.8, -vn * .55); A.vx -= nx * g; A.vz -= nz * g; B.vx += nx * g; B.vz += nz * g; if (V) V.choque(A, B, -vn); }
      }
    }
    function paso(h) {
      t += h; const juego = fase === 'juego';
      if (juego) {
        while (sig < cola.length && cola[sig].tAv <= t) { const q = cola[sig++]; if (q.e === 0) { if (!temb[q.f]) { temb[q.f] = 1; if (V) V.tiembla(q.f); } desgasta(q, AVISO, false); } }
        // un piso que ya quedó arriba de todos se viene abajo
        let fm = NF; for (let i = 0; i < n; i++) if (P[i].vivo && P[i].f < fm) fm = P[i].f;
        for (let f = 0; f < fm && f < NF; f++) if (!derr[f]) { derr[f] = 1; let k = 0; for (const q of pisos[f]) if (q.e === 0) { desgasta(q, .25 + q.d / RB * 1.1 + Math.random() * .3, false); k++; } if (V) V.derrumbe(f, k); }
        for (let k = act.length - 1; k >= 0; k--) { const q = act[k]; if (t >= q.t0 + q.dur) { act[k] = act[act.length - 1]; act.pop(); q.e = 2; EST[q.f][q.k] = 2; ver[q.f]++; if (V) V.sueltaLosa(q); } }
      }
      nb = 0;
      for (let i = 0; i < n; i++) {
        const p = P[i]; if (!p.vivo) continue;
        if (!juego) { if (p.suelo) p.ctl.x = p.ctl.z = 0; p.ctl.salta = false; p.buf = 0; } else if (!p.hum) piensa(p, h);   // quien va en el aire termina su salto
        mueve(p, h);
      }
      choques();
      if (!juego) return;
      if (nb > 1) for (let a = 1; a < nb; a++) { const p = bajas[a]; let b = a - 1; while (b >= 0 && (bajas[b].y > p.y || (bajas[b].y === p.y && Math.random() < .5))) { bajas[b + 1] = bajas[b]; b--; } bajas[b + 1] = p; }   // si caen a la vez, sale primero quien iba más abajo
      for (let a = 0; a < nb; a++) { const p = bajas[a]; fuera.push(p); if (V) V.baja(p, n - fuera.length + 1); }
      if (nb) enfria();
      let v = 0, u = null; for (let i = 0; i < n; i++) if (P[i].vivo) { v++; u = P[i]; }
      if (v <= 1) remata(u);
      else if (t > 150) {   // por si acaso: nunca debería pasar, la orilla se termina de caer mucho antes
        const vs = P.filter(p => p.vivo).sort((a, b) => b.y - a.y); for (let k = vs.length - 1; k > 0; k--) { vs[k].vivo = false; vs[k].tF = t; fuera.push(vs[k]); }
        remata(vs[0]);
      }
    }
    // La lava se enfría: el volcán deja de agrietar un rato y bajo los que quedan en el piso más bajo vuelve a salir piso (las losas que ya se habían caído).
    function enfria() {
      const r = RESPIRO[t < 50 ? 0 : 1]; for (let k = sig; k < cola.length; k++) cola[k].tAv += r;
      let fb = -1; for (const p of P) if (p.vivo && p.f < NF && p.f > fb) fb = p.f;
      const l = [];
      for (const p of P) if (p.vivo && p.f === fb) for (const q of pisos[fb]) if (q.e >= 2 && Math.hypot(q.x - p.x, q.z - p.z) < RFRIA) { q.e = 0; q.auto = false; EST[q.f][q.k] = 0; ver[q.f]++; l.push(q); }
      if (V) V.enfria(l);
    }
    function remata(g) {
      fase = 'remate'; tRem = 0; if (!g) g = fuera[fuera.length - 1];
      ganador = g; orden = [g.i, ...fuera.filter(p => p !== g).reverse().map(p => p.i)];
      if (pr) { hecho = true; finOk(orden); return; }
      for (const q of act) { q.e = 0; q.auto = false; EST[q.f][q.k] = 0; V.toca(q); } act.length = 0;   // lo que estaba por caerse ya no se cae
      if (g.suelo) g.ctl.x = g.ctl.z = 0; g.ctl.salta = false; g.buf = 0;
      if (g.vivo && !g.suelo && g.f >= NF) { g.f = NF - 1; g.suelo = true; g.vy = 0; g.coy = 0; g.oro = true; V.aterriza(g, true); }   // iba directo a la lava: lo salva una losa de oro
      lento = .25; V.gana(g);
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') for (const p of P) if (p.hum && p.vivo) { const e = X.ent.leer(p.i); p.ctl.x = e.x; p.ctl.z = e.y; if (e.ap) p.ctl.salta = true; }
        const prisa = fase === 'juego' && !pr && !X.demo && PER.length && !PER.some(p => p.vivo) ? 2 : 1;
        if (prisa > 1 && !apuro) { apuro = true; X.ui.aviso('Avance rápido', '#6b7a8c', 1800); }
        acum += dt * lento * prisa; let k = 0; while (acum >= PASO && k++ < 16 && !hecho) { paso(PASO); acum -= PASO; }
      }
      if (fase === 'remate' && !pr) {
        tRem += dt; if (tRem > .95) lento = 1;
        if (tRem > 3.4 && !podioYa) { podioYa = true; if (X.demo) { hecho = true; finOk(orden); } else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: (i, k) => k ? 'Aguantó ' + Math.round(P[i].tF) + ' s' : P[i].oro ? 'Se salvó de milagro' : P[i].caidas >= NF - 1 ? 'Se salvó en el último piso' : 'No tocó la lava' }); }).then(() => { hecho = true; finOk(orden); }); }
      }
      if (V) V.cuadro(dt, dt * lento);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const K = X.K, ui = X.ui, son = X.son, hud = ui.hud(), pon = ui.etiquetas(), ch = MINI.chispas(esc, 600);
      const d = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), vd = new T.Vector3(), v2 = new T.Vector2(1, 1), ejeY = new T.Vector3(0, 1, 0), propios = [], sucias = [], caen = [], tmp = [];
      const ROJO = new T.Color('#ff3b1e'), BLANCO = new T.Color('#ffffff'), ENFRIA = new T.Color(.55, .5, .52), FRIA = new T.Color(.46, .41, .44);   // FRIA = la roca que vuelve cuando la lava se enfría
      let W = 1280, Hh = 720, nc = 0, sac = 0, pod = null, tConf = 0, tBra = 0, tBur = 0, tPis = -1, tSue = -1, tFlu = 0, luz = 1, oro = null, tHud = 0;
      const hudR = [0, 0, -1];   // el rectángulo de las fichas de arriba (los nombres no se le enciman)
      let sem = 9; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
      estilo(1);
      esc.background = new T.Color('#1a0b0b'); esc.environment = X.env; esc.fog = new T.Fog('#521e10', 50, 190);
      const domo = MINI.cielo('#f0984c', '#ffd9a8', '#2c1512'); esc.add(domo);
      const hemi = new T.HemisphereLight('#fff2e4', '#ff5a1e', 1.05), sol = new T.DirectionalLight('#fff1dc', 2.15);
      sol.position.set(-9, 40, 13); sol.target.position.set(0, -15, 0); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0006; sol.shadow.normalBias = .045; sol.shadow.autoUpdate = false;   // la sombra se rehace un cuadro sí y uno no
      { const sc = sol.shadow.camera; sc.left = sc.bottom = -14.5; sc.right = sc.top = 14.5; sc.near = 14; sc.far = 96; }
      esc.add(hemi, sol, sol.target);

      /* texturas pintadas aquí mismo (solo las grietas: lo demás es color de vértice) */
      const lienzo = (tam, pinta) => { const cv = document.createElement('canvas'); cv.width = cv.height = tam; pinta(cv.getContext('2d'), tam); const tx = new T.CanvasTexture(cv); propios.push(tx); return tx; };
      // grietas: cada canal de color es una etapa del desgaste; la orilla de cada raya vale la mitad y el corazón todo
      function pintaGrietas(c, m) {
        c.fillStyle = '#000000'; c.fillRect(0, 0, m, m); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round'; sem = 41;
        const raya = (canal, ancho, pts, amp) => {
          const l = pts.map((p, k) => { const e = k && k < pts.length - 1 ? amp * m : 0; return [p[0] * m + rr(-e, e), p[1] * m + rr(-e, e)]; });
          c.strokeStyle = ['#800000', '#008000', '#000080'][canal];
          for (const w of [1, .36]) { c.lineWidth = m * ancho * w; c.beginPath(); l.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke(); }
        };
        raya(0, .06, [[.12, .34], [.3, .42], [.5, .5], [.7, .56], [.9, .64]], .03);
        raya(1, .055, [[.5, .5], [.55, .3], [.6, .1]], .03); raya(1, .055, [[.3, .42], [.24, .66], [.3, .88]], .03);
        raya(2, .05, [[.7, .56], [.74, .76], [.8, .92]], .03); raya(2, .05, [[.55, .3], [.36, .18], [.3, .08]], .03); raya(2, .045, [[.24, .66], [.08, .62]], 0); raya(2, .05, [[.6, .2], [.78, .26], [.92, .38]], .03); raya(2, .05, [[.5, .5], [.48, .74], [.52, .94]], .03);
        c.globalCompositeOperation = 'source-over';
      }

      /* ---------- losas: una sola malla por piso ---------- */
      // El material de cada piso sabe varias cosas de más: prender y agrietar cada losa según su desgaste (aD), hacer brillar la
      // ranura (aG), desvanecer el piso entero (uFade: cuando la cámara baja a un piso de abajo) y abrir una "ventana" redonda
      // alrededor de quien anda en un piso de abajo en la vista general (ahí solo se dibuja el contorno de las losas).
      const tGr = lienzo(256, pintaGrietas), uT = { value: 0 };
      const uni = PAL.map(pl => ({ uV: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, uC: { value: [0, 1, 2, 3].map(k => new T.Color(jug[k] ? jug[k].col : '#ffffff')) }, uS: { value: 1 }, uFade: { value: 0 }, uKeep: { value: 9 }, uGl: { value: pl.gl ? new T.Color(pl.gl[0], pl.gl[1], pl.gl[2]) : new T.Color(0, 0, 0) } }));
      const TROZO = `#include <color_fragment>
        {
          vec2 la = abs(vL); float hd = max(la.x * .8660254 + la.y * .5, la.y) * ${(1 / RI).toFixed(5)};
          #ifdef PF_DESC
          if (uFade > .002 && hd < uKeep && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < uFade) discard;
          for (int k = 0; k < 4; k++) {
            if (uV[k].z > .5) {
              float dd = distance(gl_FragCoord.xy, uV[k].xy) / uV[k].z;
              if (dd < 1.) {
                if (dd < .94 && hd < .86) discard;
                float ar = smoothstep(.9, .94, dd);
                diffuseColor.rgb = mix(diffuseColor.rgb, uC[k], ar * .9); totalEmissiveRadiance += uC[k] * ar * .35;
              }
            }
          }
          #endif
          float au = step(1.5, vD), u = vD - au * 2., on = step(.001, u);
          vec3 gr = texture2D(tGr, vL * ${(1 / (2 * RC)).toFixed(5)} + .5).rgb;
          float g = min(1., gr.r * smoothstep(.0, .05, u) + gr.g * smoothstep(.3, .37, u) + gr.b * smoothstep(.63, .7, u)) * on;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1., .66, .3), vec3(1., .3, .1), u), on * (.32 + .45 * u));   // se pone al rojo
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .03, .02), smoothstep(.08, .4, g) * .94) * uS;   // la grieta: oscura, con la brasa en el corazón
          float pul = .7 + .3 * sin(uT * (9. + 26. * u) + vL.x * 2.);
          totalEmissiveRadiance += vec3(1., .34, .06) * (smoothstep(.62, .92, g) * (.5 + 2.2 * u) + vG * on * (1. + 2.6 * u) * pul + on * u * u * .3 * pul);
          totalEmissiveRadiance += vec3(1., .84, .55) * on * (1. - smoothstep(0., .14, u)) * .6;   // destello al pisarla
          totalEmissiveRadiance += uGl * vG * uS;
          totalEmissiveRadiance += vec3(1., .1, .04) * au * (vG * 1.7 + .22) * (.55 + .45 * sin(uT * 15.));   // la orilla que se va a caer parpadea en rojo
        }`;
      // La sombra se lee con 4 muestras en vez de las 16 de fábrica: en una gráfica chica, las losas llenan la pantalla y eso es lo que más pesa.
      const SOMBRA = T.ShaderChunk.shadowmap_pars_fragment.replace('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 pfT = vec2( 1.0 ) / shadowMapSize, pfU = shadowCoord.xy * shadowMapSize - .5, pfF = fract( pfU ); pfU = ( floor( pfU ) + .5 ) * pfT;
			shadow = mix( mix( texture2DCompare( shadowMap, pfU, shadowCoord.z ), texture2DCompare( shadowMap, pfU + vec2( pfT.x, 0. ), shadowCoord.z ), pfF.x ), mix( texture2DCompare( shadowMap, pfU + vec2( 0., pfT.y ), shadowCoord.z ), texture2DCompare( shadowMap, pfU + pfT, shadowCoord.z ), pfF.x ), pfF.y );
		#elif defined( PF_NO )`)
        // y solo cuenta la sombra de lo que está a menos de 4.5 m encima: quien anda en el piso de arriba no ensombrece a los de abajo
        .replace('return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );', 'float pfD = unpackRGBAToDepth( texture2D( depths, uv ) ); return step( compare, pfD ) + step( .055, compare - pfD );');
      // Dos materiales por piso: el de siempre, sin «discard» (así la gráfica descarta antes lo que queda tapado), y otro que sí puede
      // desvanecerse o abrir ventanas, que se usa solo mientras hace falta.
      function matLosa(f, desc) {
        const m = new T.MeshPhongMaterial({ vertexColors: true, shininess: f === 3 ? 90 : 44, specular: new T.Color(f === 3 ? '#5c5274' : '#3a3836') });
        if (desc) m.defines = { PF_DESC: '' };
        m.onBeforeCompile = sh => {
          const u = uni[f]; Object.assign(sh.uniforms, { tGr: { value: tGr }, uT, uV: u.uV, uC: u.uC, uS: u.uS, uFade: u.uFade, uKeep: u.uKeep, uGl: u.uGl });
          sh.vertexShader = 'attribute float aD;\nattribute float aG;\nvarying float vD;\nvarying float vG;\nvarying vec2 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvD = aD; vG = aG; vL = position.xz;');
          sh.fragmentShader = 'uniform sampler2D tGr;\nuniform vec4 uV[4];\nuniform vec3 uC[4];\nuniform vec3 uGl;\nuniform float uS, uFade, uKeep, uT;\nvarying float vD;\nvarying float vG;\nvarying vec2 vL;\n' + sh.fragmentShader.replace('#include <color_fragment>', TROZO).replace('#include <shadowmap_pars_fragment>', SOMBRA);
        };
        propios.push(m); return m;
      }
      const mats = PAL.map((pl, f) => matLosa(f, false)), matsD = PAL.map((pl, f) => matLosa(f, true));
      // una geometría por piso, con los colores del piso en los vértices
      const gBase = hexGeo(RI - .05, GRUESO), gF = PAL.map(pl => {
        const g = gBase.clone(), tg = g.attributes.tag, cs = new Float32Array(tg.count * 3), gs = new Float32Array(tg.count), cP = new T.Color(pl.p), cR = new T.Color(pl.r), cG = new T.Color(pl.g), MUL = [1, 1, 1, .8, .5, .34];
        for (let i = 0; i < tg.count; i++) { const k = tg.getX(i), c = k === 0 ? cP : k === 1 ? cG : cR, m = MUL[k]; cs[i * 3] = c.r * m; cs[i * 3 + 1] = c.g * m; cs[i * 3 + 2] = c.b * m; gs[i] = k === 1 ? 1 : 0; }
        g.setAttribute('color', new T.BufferAttribute(cs, 3)); g.setAttribute('aG', new T.BufferAttribute(gs, 1)); g.deleteAttribute('tag'); propios.push(g); return g;
      });
      gBase.dispose();
      const aD = [], sucio = new Uint8Array(NF); sem = 77;
      const mallas = pisos.map((l, f) => {
        const g = gF[f].clone(), at = new T.InstancedBufferAttribute(new Float32Array(l.length), 1); at.setUsage(T.DynamicDrawUsage); g.setAttribute('aD', at); aD.push(at);
        const im = new T.InstancedMesh(g, mats[f], l.length); im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false; im.renderOrder = f - 10; im.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(im);   // de arriba abajo, antes que todo lo demás
        for (const q of l) { const b = rr(.94, 1.04); q.col = new T.Color(b, b, b * rr(.98, 1.02)); }
        return im;
      });
      // al pisarla se hunde un poquito de golpe (como un botón) y luego se va hundiendo
      const hunde = q => { const u = clamp((t - q.t0) / q.dur, 0, 1); return q.auto ? .02 + u * .07 : .05 * Math.min(1, u * 14) + u * .06; };
      function ponLosa(q) {
        let x = q.x, y = Y[q.f], z = q.z, rx = 0, rz = 0, s = 1, dn = 0; col.copy(q.col);
        if (q.e === 1) {
          const u = clamp((t - q.t0) / q.dur, 0, .999), am = (q.auto ? .004 : .008) + u * u * (q.auto ? .045 : .07);
          y -= hunde(q); x += Math.sin(tv * 53 + q.tem) * am; z += Math.cos(tv * 47 + q.tem * 2) * am;
          if (u > .5) { const w = (u - .5) * 2; rx = Math.sin(tv * 31 + q.tem) * .07 * w; rz = Math.cos(tv * 27 + q.tem) * .07 * w; }
          dn = (q.auto ? 2 : 0) + .02 + u * .98;
        } else if (q.e === 2) { y += q.y; rx = q.rx; rz = q.rz; s = q.s; dn = q.auto ? 3 : 1; col.lerp(ENFRIA, clamp(q.tc * 2, 0, .6)); }
        else if (q.e === 3) s = 0;
        d.position.set(x, y, z); d.rotation.set(rx, 0, rz); d.scale.setScalar(s > 1e-3 ? s : 1e-4); d.updateMatrix();
        const m = mallas[q.f]; m.setMatrixAt(q.n, d.matrix); m.setColorAt(q.n, col); aD[q.f].array[q.n] = dn; sucio[q.f] = 1;
      }
      pisos.forEach(l => l.forEach(ponLosa));

      /* ---------- lava: costra oscura con grietas que brillan ---------- */
      const tRu = ruidoTex(256, 16); propios.push(tRu);
      const lm = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, tN: { value: tRu }, c0: { value: new T.Color('#3d0e08') }, c1: { value: new T.Color('#ff5212') }, c2: { value: new T.Color('#ffd65a') } },
        vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform sampler2D tN; uniform float t; uniform vec3 c0, c1, c2; varying vec2 vP;
          void main(){
            float r = length(vP), a = t * .025; vec2 p = mat2(cos(a), -sin(a), sin(a), cos(a)) * vP * .0095;
            vec2 q = vec2(texture2D(tN, p + vec2(0., t * .00375)).r, texture2D(tN, p + vec2(.256, .61 - t * .0031)).g);
            float f = texture2D(tN, p * 1.6 + q * .11875).r, g = abs(f - .5) * 2.;
            float cal = smoothstep(11., 24., r);   // junto a la pared hierve; debajo de la torre hay más costra, para que las losas resalten
            vec3 c = mix(c1, c0 * (.7 + .6 * texture2D(tN, p * 3.3).g), smoothstep(.04, mix(.24, .44, cal), g));
            c = mix(c, c2 * 1.25, smoothstep(mix(.065, .13, cal), .0, g) * (.75 + .25 * sin(t * 1.7 + f * 24.)));
            c += c1 * .22 * smoothstep(16., 26., r);
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      const lava = new T.Mesh(new T.CircleGeometry(30.5, 72).rotateX(-PI / 2), lm); lava.position.y = LAVA; esc.add(lava);

      /* ---------- el cráter por dentro ---------- */
      const PERF = [[LAVA - 3, 27.5], [LAVA + 1.2, 28.2], [-24, 29.6], [-12, 30.2], [0, 29.6], [6, 27.6], [11, 23.6], [16, 19.2]];
      const radio = y => { for (let k = 1; k < PERF.length; k++) if (y <= PERF[k][0]) { const a = PERF[k - 1], b = PERF[k]; return a[1] + (b[1] - a[1]) * clamp((y - a[0]) / (b[0] - a[0]), 0, 1); } return PERF[PERF.length - 1][1]; };
      const BRASA = new T.Color(2.7, .62, .14), FRIO = new T.Color('#8d7a8c'), cA = new T.Color();
      const piedra = (c, x, y, z, base) => {   // color de roca según la altura: al rojo cerca de la lava, fría hacia la boca
        const k = clamp((y - LAVA) / 8, 0, 1), nz = KIT.noise(x * .16, y * .38, z * .16);
        c.set(base || ROCA[(Math.floor(y * .42 + nz * 1.6) % 4 + 4) % 4]); c.lerp(FRIO, clamp((y - 2) / 14, 0, 1) * .75);
        if (y < 6 && Math.abs(KIT.noise(x * .12 + 7, y * .09, z * .12)) < .035) c.lerp(BRASA, .55 * (1 - k * .5));   // vetas de lava en la pared
        const kb = 1 - clamp((y - LAVA) / 4, 0, 1); c.lerp(BRASA, kb * kb * kb * .6);
      };
      {
        const pts = []; for (let k = 0; k <= 30; k++) { const y = LAVA - 3 + k / 30 * (16 - LAVA + 3); pts.push(new T.Vector2(radio(y), y)); }
        const g = KIT.wobble(new T.LatheGeometry(pts, 96), .95, .11, 3); g.computeVertexNormals();
        const p = g.attributes.position, cs = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) { piedra(cA, p.getX(i), p.getY(i), p.getZ(i)); cs[i * 3] = cA.r; cs[i * 3 + 1] = cA.g; cs[i * 3 + 2] = cA.b; }
        g.setAttribute('color', new T.BufferAttribute(cs, 3));
        const pm = new T.MeshLambertMaterial({ vertexColors: true, side: T.BackSide }); propios.push(pm);
        esc.add(new T.Mesh(g, pm));
      }
      const pz = (g, c, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix(); return { g, c, m: d.matrix.clone() }; };
      const geo = g => { tmp.push(g); return g; };
      const mRoca = new T.MeshLambertMaterial({ vertexColors: true }); propios.push(mRoca);
      {
        const bola = geo(new T.SphereGeometry(1, 11, 8)), l = []; sem = 5;
        const roca = (x, y, z, s) => { const e = pz(bola, null, x, y, z, rr(-.4, .4), rr(0, 3), rr(-.4, .4), s * rr(.9, 1.35), s * rr(.65, 1.1), s * rr(.9, 1.35)), base = ROCA[Math.floor(rr(0, 4))]; e.cf = (c, px, py, pzz) => piedra(c, px, py, pzz, base); l.push(e); };
        for (let i = 0; i < 52; i++) { const a = i / 52 * TAU + rr(-.05, .05), r = rr(26.2, 28.6); roca(Math.sin(a) * r, LAVA + rr(-.3, 1), Math.cos(a) * r, rr(1.5, 3.2)); }          // la orilla de la lava
        for (let i = 0; i < 40; i++) { const a = rr(0, TAU), y = rr(-33, 12), r = radio(y) + rr(-.3, .7); roca(Math.sin(a) * r, y, Math.cos(a) * r, rr(1.6, 3.1)); }                       // salientes de la pared
        for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + rr(-.25, .25), r = rr(17.5, 23.5); roca(Math.sin(a) * r, LAVA + rr(-.5, .1), Math.cos(a) * r, rr(.9, 1.9)); }             // islotes
        esc.add(new T.Mesh(funde(l), mRoca));
      }
      // cascadas de lava que escurren por la pared
      const cm = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, tN: { value: tRu } },
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform sampler2D tN; uniform float t; varying vec2 vU;
          void main(){
            float e = 1. - abs(vU.x - .5) * 2., f = texture2D(tN, vec2(vU.x * .25, vU.y * .56 - t * .094)).r * .7 + texture2D(tN, vec2(vU.x * .56 + .3, vU.y * 1.3 - t * .18)).g * .46;
            vec3 c = mix(vec3(.62, .08, .01), vec3(1., .36, .05), smoothstep(.15, .6, f + e * .35));
            c = mix(c, vec3(1., .76, .3), smoothstep(.5, .85, f * e + e * .38));
            gl_FragColor = vec4(c * 1.12, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      const CASC = [PI - 1.05, PI - .3, PI + .55, PI + 1.3, 1.2, -1.6, .25];
      {
        const pos = [], uvs = [], idx = []; sem = 13;
        for (const a of CASC) {
          const y0 = rr(-4, 7), m = 18, k0 = pos.length / 3, w0 = rr(.7, 1.1), sx = Math.sin(a), sz = Math.cos(a);
          for (let k = 0; k <= m; k++) { const u = k / m, y = y0 + (LAVA - .2 - y0) * u, r = radio(y) - 1.3 - .6 * Math.sin(u * PI), w = w0 * (1 + u * .9) + Math.sin(u * 9 + a) * .1; for (const s of [-1, 1]) { pos.push(sx * r + sz * s * w, y, sz * r - sx * s * w); uvs.push((s + 1) / 2, u * (y0 - LAVA) / 9); } if (k) { const q = k0 + k * 2; idx.push(q - 2, q, q - 1, q - 1, q, q + 1); } }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
        const m = new T.Mesh(g, cm); m.material.side = T.DoubleSide; esc.add(m);
      }
      // resplandor: un aro sobre la lava junto a la pared y un velo de calor que sube
      const gm = new T.MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending, fog: false });
      { const r = new T.Mesh(new T.RingGeometry(22, 28.8, 72).rotateX(-PI / 2), gm); r.position.y = LAVA + .04; esc.add(r); }
      const vm = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide, uniforms: { t: { value: 0 }, tN: { value: tRu } },
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform sampler2D tN; uniform float t; varying vec2 vU;
          void main(){ float f = texture2D(tN, vec2(vU.x * 2., vU.y * .19 - t * .022)).r * texture2D(tN, vec2(vU.x + .2, vU.y * .125 - t * .0125)).g * 1.3, k = (1. - vU.y) * (1. - vU.y); gl_FragColor = vec4(vec3(1., .42, .1) * (k * .34 + f * k * .8), 1.); }`
      });
      { const v = new T.Mesh(new T.CylinderGeometry(28.4, 27.8, 16, 48, 1, true), vm); v.position.y = LAVA + 8; esc.add(v); }
      // humo en la boca del volcán
      const humo = new T.Group(); esc.add(humo);
      {
        const bola = geo(new T.SphereGeometry(1, 9, 7)), l = []; sem = 3;
        for (let i = 0; i < 15; i++) { const a = PI + rr(-1.4, 1.4), r = rr(9, 19), x = Math.sin(a) * r, y = rr(22, 31), z = Math.cos(a) * r, s = rr(2, 4), c = ['#6f5560', '#8b6f72', '#5a444f'][i % 3]; for (const [dx, dy, dz, k] of [[0, 0, 0, 1], [1.1, -.15, .1, .76], [-1.05, -.1, -.1, .72], [.4, .36, -.25, .66], [-.5, .3, .25, .6]]) l.push(pz(bola, c, x + dx * s, y + dy * s, z + dz * s, 0, 0, 0, k * s * 1.15, k * s * .8, k * s)); }
        const hm = new T.MeshLambertMaterial({ vertexColors: true, fog: false }); propios.push(hm); humo.add(new T.Mesh(funde(l), hm));
      }

      /* ---------- la torre: barandales en zigzag, aros, columnas y las cadenas que la sostienen ---------- */
      const RCOL = RB + 1.25, uCerca = { value: 6.5 }, uFr = { value: [0, 0, 0, 0] }, uMira = { value: new T.Vector3() }, uRad = { value: 0 }, pzf = (f, ...a) => Object.assign(pz(...a), { fl: f });
      {
        const rail = geo(KIT.rboxGeo(RC + .1, .5, .2, .4, 3)), cil = geo(new T.CylinderGeometry(1, 1, 1, 16)), bola = geo(new T.SphereGeometry(1, 10, 7)), bolita = geo(new T.SphereGeometry(1, 8, 6)), esl = geo(new T.TorusGeometry(.5, .14, 5, 10)), aroG = geo(new T.TorusGeometry(RCOL, .15, 5, 96).rotateX(PI / 2)), l = [];
        for (let f = 0; f < NF; f++) {
          const vis = new Set();
          for (const k of CEL) for (const [dq, dr] of G.D1) {
            const q = k % NG - NQ + dq, r = ((k / NG) | 0) - NQ + dr; if (q >= -NQ && q <= NQ && r >= -NQ && r <= NQ && LAY[q + NQ + (r + NQ) * NG]) continue;
            let nx = 1.5 * RC * dq, nz = S * (dr + dq / 2); const m = Math.hypot(nx, nz); nx /= m; nz /= m;
            l.push(pzf(f, rail, PAL[f].b, CX[k] + nx * (RI + .05), Y[f] + .08, CZ[k] + nz * (RI + .05), 0, Math.atan2(-nx, -nz), 0));
            for (const s of [-1, 1]) { const a = Math.atan2(nz, nx) + s * PI / 6, vx = CX[k] + Math.cos(a) * (RC + .04), vz = CZ[k] + Math.sin(a) * (RC + .04), key = Math.round(vx * 10) + ',' + Math.round(vz * 10); if (vis.has(key)) continue; vis.add(key); l.push(pzf(f, bolita, '#e8b84a', vx, Y[f] + .36, vz, 0, 0, 0, .15)); }
          }
          l.push(pzf(f, aroG, '#4c4353', 0, Y[f] - .16, 0));
        }
        const yA = 3.3, yB = Y[NF - 1] - 3.5;
        for (let c = 0; c < 6; c++) {
          const a = c * PI / 3, x = Math.cos(a) * RCOL, z = Math.sin(a) * RCOL;
          l.push(pz(cil, '#4c4353', x, (yA + yB) / 2, z, 0, 0, 0, .38, yA - yB, .38), pz(bola, '#e8b84a', x, yA + .15, z, 0, 0, 0, .55), pz(bola, '#e8b84a', x, yB - .05, z, 0, 0, 0, .5, .75, .5));
          for (let f = 0; f < NF; f++) l.push(pz(cil, '#e8b84a', x, Y[f] + .02, z, 0, 0, 0, .56, .5, .56), pz(cil, '#3a3240', x, Y[f] - .6, z, 0, 0, 0, .48, .16, .48));
          // la cadena sube hacia la pared
          const ax = x, ay = yA + .55, az = z, bx = Math.cos(a) * 22.5, by = 15, bz = Math.sin(a) * 22.5, largo = Math.hypot(bx - ax, by - ay, bz - az), m = Math.floor(largo / .74);
          vd.set(bx - ax, by - ay, bz - az).normalize();
          for (let k = 0; k < m; k++) { const u = (k + .5) / m; d.position.set(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u); d.quaternion.setFromUnitVectors(ejeY, vd); d.rotateY(k % 2 ? PI / 2 : 0); d.scale.set(1, 1.2, 1); d.updateMatrix(); l.push({ g: esl, c: k % 2 ? '#5d5564' : '#6c6473', m: d.matrix.clone() }); }
          d.quaternion.identity(); d.rotation.set(0, 0, 0);
        }
        const tm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .15, envMapIntensity: .5 }); propios.push(tm);
        // lo que queda pegado a la cámara (una columna, un barandal) se desvanece en vez de tapar la pantalla
        tm.onBeforeCompile = sh => {
          sh.uniforms.uCerca = uCerca; sh.uniforms.uFr = uFr; sh.uniforms.uMira = uMira; sh.uniforms.uRad = uRad;
          sh.vertexShader = 'attribute float aF;\nvarying float vF;\nvarying vec3 vPm;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tvPm = (modelMatrix * vec4(transformed, 1.)).xyz; vF = aF;');
          sh.fragmentShader = 'uniform float uCerca, uRad;\nuniform vec3 uMira;\nuniform float uFr[4];\nvarying float vF;\nvarying vec3 vPm;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            {
              float dc = distance(vPm, cameraPosition), ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
              if (dc < uCerca && ign > smoothstep(uCerca * .37, uCerca, dc)) discard;
              if (vF > -.5 && ign < uFr[int(vF + .5)]) discard;   // el barandal de un piso que se desvanece
              else if (vF < -.5 && uRad > 0.) {   // una columna o una cadena entre la cámara y lo que se mira, se abre
                vec3 cm = uMira - cameraPosition, pc = vPm - cameraPosition; float sl = dot(pc, cm) / dot(cm, cm);
                if (sl > .02 && sl < .95 && ign < smoothstep(uRad, uRad * .45, length(pc - cm * sl)) * smoothstep(.95, .78, sl)) discard;
              }
            }`);
        };
        esc.add(new T.Mesh(funde(l), tm));
      }
      tmp.forEach(g => g.dispose()); tmp.length = 0;

      /* ---------- jugadores ---------- */
      const gAro = new T.RingGeometry(.44, .62, 36).rotateX(-PI / 2), gSom = new T.CircleGeometry(.42, 24).rotateX(-PI / 2), gLen = new T.RingGeometry(.945, 1, 64);
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), porta = new T.Group(), fig = X.figura(p.j);
        fig.scale.setScalar(FIGS); porta.add(fig); giro.add(porta); giro.rotation.y = p.mira; g.add(giro); g.position.set(p.x, p.y, p.z); esc.add(g);
        const am = new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: .92, depthWrite: false, fog: false }), aro = new T.Mesh(gAro, am); aro.renderOrder = 2; esc.add(aro);
        const sm = new T.MeshBasicMaterial({ color: '#190a06', transparent: true, opacity: .3, depthWrite: false }), som = new T.Mesh(gSom, sm); som.renderOrder = 1; som.visible = false; esc.add(som);
        const lmt = new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }), len = new T.Mesh(gLen, lmt); len.renderOrder = 6; len.visible = false; esc.add(len);
        const F = fig.fig || {};
        return { g, giro, porta, fig, aro, am, som, sm, len, lmt, oc: 0, cj: new T.Color(p.j.col), arms: F.arms || [], legs: F.legs || [], yaw: p.mira, gesto: '', sq: 0, vsq: 0, kj: 0, tum: 0, pol: 0, iris: new Float32Array(NF), fin: null, fh: -2 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      // fichas de arriba: se les agrega en qué piso va cada quien
      const fichas = [...X.dom.querySelectorAll('.mn-hud .mn-chip')].map(c => { c.classList.add('pf-chip'); const pp = MINI.el('span', 'pf-pisos', null, c), is = PAL.map(() => MINI.el('i', null, null, pp)); return { c, is, tx: MINI.el('span', 'pf-txt', '', c) }; });
      function hudPiso(i, f) {
        const o = PV[i], h = fichas[i]; if (o.fh === f) return; const antes = o.fh; o.fh = f; if (!h) return;
        h.is.forEach((e, k) => { e.className = k === f ? 'pf-on' : k < f ? 'pf-ya' : ''; }); h.tx.textContent = f >= NF ? '¡Lava!' : 'Piso ' + (f + 1); h.c.classList.toggle('pf-lava', f >= NF);
        if (antes >= 0 && f > antes) { h.c.classList.remove('pf-baja'); void h.c.offsetWidth; h.c.classList.add('pf-baja'); }
      }
      { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = true; }

      /* ---------- a dónde va a caer alguien que está en el aire ---------- */
      const LL = { f: 0, x: 0, z: 0 };
      function llegada(p) {
        LL.x = p.x; LL.z = p.z; if (p.f >= NF) { LL.f = NF; return LL; }
        for (let f = p.f; f < NF; f++) {
          const dy = Math.max(0, p.y - Y[f]), vy = p.vy, tau = vy > 0 ? vy / GS + Math.sqrt((2 * dy + vy * vy / GS) / GB) : (vy + Math.sqrt(vy * vy + 2 * GB * dy)) / GB;
          let x = p.x + p.vx * tau, z = p.z + p.vz * tau; if (!dentro(x, z)) { x = p.x; z = p.z; }
          LL.x = x; LL.z = z; if (apoyo(f, x, z, false)) { LL.f = f; return LL; }
        }
        LL.f = NF; return LL;
      }
      const destino = p => !p.vivo ? NF : p.suelo ? Math.min(p.f, NF - 1) : llegada(p).f;

      /* ---------- cámara ----------
         intro: grúa que sube junto a la torre. Una persona: la sigue desde atrás y arriba, siempre entre su piso y el de arriba
         (lo de arriba nunca se ve), y cuando cae se adelanta al piso donde va a caer; el piso que deja se desvanece. Si esa
         persona queda fuera, pasa a la vista general. Dos o más personas (o ninguna): vista general desde arriba que encuadra a
         las personas vivas (o a todos); los pisos de arriba de todas ellas se vuelven transparentes (solo el contorno de las losas)
         y a quien va en un piso de abajo se le abre una ventana. */
      const co = { az: .6, el: .24, d: 23, x: 0, y: -24, z: 0, fov: 56 }, cm0 = Object.assign({}, co), fadeT = new Float32Array(NF), keepT = new Float32Array(NF).fill(9), dimT = new Float32Array(NF).fill(1);
      const PXs = new Float32Array(NF * 4 + 4), PUs = new Float32Array(NF * 4 + 4), PBs = new Float32Array(NF * 4 + 4);
      let modo = 'intro', lx = 0, lz = 0, rY = 3, fFoco = 0, fpS = 0;
      const fovSigue = () => cam.aspect >= 1.3 ? 50 : clamp(2 * Math.atan(Math.tan(25 * PI / 180) * 1.3 / cam.aspect) * 180 / PI, 50, 78);
      // vista general: busca la distancia y el punto de mira para que quepan todos los de F (con margen para ver su alrededor)
      function encuadra(F, az) {
        const tf = Math.tan(FOVG * PI / 360), se = Math.sin(ELG), ce = Math.cos(ELG), A = RB + .8, ca = Math.cos(az), sa = Math.sin(az);
        const tT = tf * (Hh < 560 ? .64 : .76), tB = tf * .9, tX = tf * cam.aspect * .93; let np = 0, dX = 0, dY = 0, lo = -30, hi = 30;
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, f0 = NF - 1, f1 = 0, k = 0;
        for (const p of F) { const f = Math.min(p.f, NF - 1), x = p.x * ca - p.z * sa, z = p.x * sa + p.z * ca; if (f < f0) f0 = f; if (f > f1) f1 = f; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; k++; }
        if (!k) { x0 = z0 = -A; x1 = z1 = A; f0 = 0; f1 = NF - 1; }
        let cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = Math.max((x1 - x0) / 2 + 5.6, 8.8), hz = Math.max((z1 - z0) / 2 + 5, 7.2);
        if (hx >= A) { cx = 0; hx = A; } else cx = clamp(cx, hx - A, A - hx);
        if (hz >= A) { cz = 0; hz = A; } else cz = clamp(cz, hz - A, A - hz);
        const ym = (Y[f0] + Y[f1]) / 2, pt = (x, y, z) => { PXs[np] = x; PUs[np] = (y - ym) * ce - z * se; PBs[np++] = (y - ym) * se + z * ce; };
        for (let f = f0; f <= f1; f++) { pt(-hx, Y[f], -hz); pt(hx, Y[f], -hz); pt(-hx, Y[f], hz); pt(hx, Y[f], hz); }
        pt(-hx, Y[f0] + 2.9, -hz); pt(hx, Y[f0] + 2.9, -hz);
        for (let i = 0; i < np; i++) dX = Math.max(dX, PBs[i] + Math.abs(PXs[i]) / tX);
        for (let it = 0; it < 20; it++) { const s = (lo + hi) / 2; let a = -1e9, b = -1e9; for (let i = 0; i < np; i++) { a = Math.max(a, PBs[i] + (PUs[i] - s) / tT); b = Math.max(b, PBs[i] + (s - PUs[i]) / tB); } dY = Math.max(a, b); if (a > b) lo = s; else hi = s; }
        const s = (lo + hi) / 2, mz = cz - s * se;
        cm0.d = Math.max(dX, dY); cm0.x = cx * ca + mz * sa; cm0.z = -cx * sa + mz * ca; cm0.y = ym + s * ce; cm0.az = az; cm0.el = ELG; cm0.fov = FOVG;
        return f0;
      }
      function camIntro() {   // grúa: sube desde la lava hasta el piso de arriba, junto a la torre
        const k = clamp(tv / 8, 0, 1), e = k * k * (3 - 2 * k);
        cm0.az = .62 + .3 * Math.sin(tv * .13); cm0.x = cm0.z = 0; cm0.y = -27 + 24 * e + .8 * Math.sin(tv * .3); cm0.el = .14 + .2 * e; cm0.d = 24; cm0.fov = clamp(2 * Math.atan(1 / cam.aspect) * 180 / PI, 56, 84);
      }
      const FOC = [];
      function camara(dt) {
        if (fase === 'podio') return;
        let vel = 1.8, velY = 1.8, velD = 1.8, foco = null;
        fadeT.fill(0); keepT.fill(9); dimT.fill(1); fpS = 0;
        if (fase === 'intro') { modo = 'intro'; camIntro(); vel = velY = velD = 5; }
        else {
          if (fase === 'remate' && tRem > .95 && ganador && ganador.vivo) { modo = 'gana'; foco = ganador; }
          else if (PER.length === 1 && (PER[0].vivo || t - PER[0].tF < 1.5)) { modo = 'sigue'; foco = PER[0]; }
          else modo = 'general';
          if (foco) {
            // en altura mira al piso donde va a caer; mientras cae, al muñeco mismo (un poco adelantado) para no perderlo de vista
            const fd = destino(foco), fp = Math.min(foco.f, NF); fpS = fp; const cerca = modo === 'gana' ? .78 : 1, cayendo = foco.vivo && !foco.suelo && foco.y < Y[Math.min(foco.fSal, NF - 1)] - .2;
            let yT = fd < NF ? Y[fd] : LAVA + 2.2; if (cayendo) yT = Math.max(yT, foco.y + Math.min(0, foco.vy) * .16 - .6);
            const kl = 1 - Math.exp(-dt * 2.4); lx += (clamp(foco.vx * .42, -2.4, 2.4) - lx) * kl; lz += (clamp(foco.vz * .42, -2.4, 2.4) - lz) * kl;   // mira un poco hacia donde va
            cm0.x = foco.x + lx; cm0.z = foco.z + lz - .6; cm0.y = yT + .9; cm0.az = 0; cm0.el = ELF - (cerca < 1 ? .12 : 0); cm0.d = DF * cerca; cm0.fov = fovSigue();
            const baja = fd !== fFoco; fFoco = fd; if (baja) rY = 6.5; else rY += (3 - rY) * Math.min(1, dt * 1.5);
            vel = 4.5; velY = cayendo ? Math.max(rY, 7) : rY; velD = 3;
            // se desvanece solo lo que ya quedó arriba del muñeco (no lo que se cree que va a pasar: en el aire todavía puede corregir)
            for (let f = 0; f < NF; f++) { fadeT[f] = f < fp ? 1 : 0; dimT[f] = f > fp ? Math.max(.55, 1 - (f - fp) * .2) : 1; }
            if (fase === 'cuenta') { vel = velY = 2.6; velD = 2.2; }
          } else {
            FOC.length = 0; for (const p of PER) if (p.vivo) FOC.push(p); if (!FOC.length) for (const p of P) if (p.vivo) FOC.push(p);
            const f0 = encuadra(FOC, PER.length ? 0 : .32 * Math.sin(tv * .09));
            for (let f = 0; f < NF; f++) {
              let hay = false; for (const p of FOC) if (Math.min(p.f, NF - 1) === f) hay = true;
              if (f < f0 && !hay) { fadeT[f] = 1; keepT[f] = .86; }   // piso que ya no importa: solo su contorno
              dimT[f] = f > f0 ? Math.max(.6, 1 - (f - f0) * .16) : 1;
            }
            if (fase === 'cuenta') { vel = velY = 2.4; velD = 2; }
          }
        }
        const k = 1 - Math.exp(-dt * vel), ky = 1 - Math.exp(-dt * velY), kd = 1 - Math.exp(-dt * velD);
        co.el += (cm0.el - co.el) * kd; co.fov += (cm0.fov - co.fov) * kd; co.az += angdif(co.az, cm0.az) * kd;
        co.d += (cm0.d - co.d) * kd; co.x += (cm0.x - co.x) * k; co.y += (cm0.y - co.y) * ky; co.z += (cm0.z - co.z) * k;
        uRad.value = fase === 'intro' ? 0 : clamp(co.d * .22, 2.5, 8);
        const kf = Math.min(1, dt * 12);   // rápido y sin dejar puntitos: al llegar, el piso se apaga del todo (y ni se dibuja)
        for (let f = 0; f < NF; f++) {
          const u = uni[f]; let fv = u.uFade.value + (fadeT[f] - u.uFade.value) * kf; if (Math.abs(fadeT[f] - fv) < .025) fv = fadeT[f]; u.uFade.value = fv;
          if (fadeT[f] > 0 || fv < .004) u.uKeep.value = keepT[f]; mallas[f].visible = fv < 1 || u.uKeep.value < 8; uFr.value[f] = fv; u.uS.value += (dimT[f] - u.uS.value) * Math.min(1, dt * 4);
        }
        pose();
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        if (Math.abs(cam.fov - co.fov) > .01) { cam.fov = co.fov; cam.updateProjectionMatrix(); }
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .5; cam.position.y += (Math.random() - .5) * sac * .5; }
        cam.lookAt(co.x, co.y, co.z); cam.updateMatrixWorld(); uMira.value.set(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      if (fase === 'intro') camIntro(); else { FOC.length = 0; for (const p of P) FOC.push(p); encuadra(FOC, 0); }
      Object.assign(co, cm0); pose();
      // los dos materiales de las losas se preparan desde ya, para que no haya un tirón la primera vez que uno se desvanece
      try { mallas.forEach((m, f) => { m.material = matsD[f]; }); X.renderer.compile(esc, cam); mallas.forEach((m, f) => { m.material = mats[f]; }); X.renderer.compile(esc, cam); } catch (e) { mallas.forEach((m, f) => { m.material = mats[f]; }); }

      /* quien toca la lava pega un brinco echando humo y se hunde */
      function quemando(o, p, dt, dj) {
        const q = o.fin; q.t += dj; q.vy -= 30 * dj; q.y += q.vy * dj; o.g.position.set(p.x, q.y, p.z); o.giro.rotation.y += dj * 13; o.porta.rotation.x = Math.sin(q.t * 9) * .4;
        o.fig.anim(tv, 'cae'); gesto(o, 'wow'); o.sq += (0 - o.sq) * Math.min(1, dt * 10); o.porta.scale.set(1 - o.sq * .5, 1 + o.sq, 1 - o.sq * .5);
        q.h -= dj; if (q.h <= 0) { q.h = .035; ch.emite(p.x, q.y + .3, p.z, { n: 2, col: ['#4a3b3f', '#7a6a6c', '#ff8a2a', '#ffd95a'], vel: .7, arriba: .6, tam: .2, vida: .55, g: -2 }); }
        if (q.vy < 0 && q.y < LAVA - .5) { o.fin = null; o.g.visible = false; ch.emite(p.x, LAVA + .2, p.z, { n: 12, col: ['#ffd95a', '#ff7a1f', '#ff5a14'], vel: 2.4, arriba: 5, tam: .24, vida: .8 }); son.ruido(.25, 900, 200, .1, .7); }
      }

      function cuadro(dt, dj) {
        lm.uniforms.t.value = cm.uniforms.t.value = vm.uniforms.t.value = uT.value = tv; sac = Math.max(0, sac - dt * 2.8); if ((nc++ & 1) === 0) sol.shadow.needsUpdate = true;
        // la lava no alumbra parejo
        tFlu -= dt; if (tFlu <= 0) { tFlu = .07 + Math.random() * .1; luz = .9 + Math.random() * .2; }
        hemi.intensity += (1.05 * luz - hemi.intensity) * Math.min(1, dt * 9); gm.opacity = .22 + .1 * luz + .04 * Math.sin(tv * 2.3);
        humo.position.y = Math.sin(tv * .3) * .4;
        // losas que tiemblan y losas que caen
        for (let k = 0; k < act.length; k++) ponLosa(act[k]);
        for (let k = caen.length - 1; k >= 0; k--) {
          const q = caen[k]; q.tc += dj; q.vy -= 30 * dj; q.y += q.vy * dj; q.rx += q.wx * dj; q.rz += q.wz * dj;
          if (q.f < NF - 1) { const u = clamp((q.tc - .12) / .55, 0, 1); q.s = 1 - u * u; if (u >= 1) q.e = 3; }
          else if (Y[q.f] + q.y < LAVA + .1) { q.e = 3; ch.emite(q.x, LAVA + .15, q.z, { n: 4, col: ['#ffd95a', '#ff7a1f', '#ff5a14'], vel: 1.6, arriba: 4, tam: .2, vida: .6 }); }
          ponLosa(q); if (q.e === 3) { caen[k] = caen[caen.length - 1]; caen.pop(); }
        }
        if (sucias.length) { for (const q of sucias) ponLosa(q); sucias.length = 0; }
        for (let f = 0; f < NF; f++) if (sucio[f]) { sucio[f] = 0; const m = mallas[f]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; aD[f].needsUpdate = true; }
        // brasas que suben y burbujas que revientan
        tBra -= dt; if (tBra <= 0) { tBra = .06; const a = Math.random() * TAU, r = 2 + Math.random() * 25; ch.emite(Math.sin(a) * r, LAVA + .2, Math.cos(a) * r, { n: 1, col: ['#ffd95a', '#ff9a3a', '#ff6a1c'], vel: .5, arriba: 2.6, tam: .1, vida: 3.4, g: -1.3 }); }
        tBur -= dt; if (tBur <= 0) { tBur = .22 + Math.random() * .2; const a = Math.random() * TAU, r = 12 + Math.random() * 14; ch.emite(Math.sin(a) * r, LAVA + .1, Math.cos(a) * r, { n: 4, col: ['#ffd95a', '#ff8a2a', '#ffb347'], vel: 1, arriba: 3.2, tam: .2, vida: .7, g: 9 }); if (Math.random() < .3) { const c = CASC[Math.floor(Math.random() * CASC.length)], rc = radio(LAVA) - 1.8; ch.emite(Math.sin(c) * rc, LAVA + .2, Math.cos(c) * rc, { n: 6, col: ['#ffe08a', '#ff8a2a'], vel: 1.8, arriba: 4, tam: .22, vida: .7, rx: 1.4 }); } }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        camara(dt);
        tHud -= dt; if (tHud <= 0) { tHud = .5; const h = X.dom.querySelector('.mn-hud'); hudR[2] = -1; if (h && !h.hidden) { const r = h.getBoundingClientRect(), r0 = X.dom.getBoundingClientRect(); hudR[0] = r.left - r0.left - 34; hudR[1] = r.right - r0.left + 34; hudR[2] = r.bottom - r0.top + 24; } }
        X.renderer.getDrawingBufferSize(v2); cam.getWorldDirection(vd);
        const tf = Math.tan(cam.fov * PI / 360), seVe = fase === 'juego' || fase === 'remate' || fase === 'cuenta', general = modo === 'general';
        for (let i = 0; i < n; i++) {
          const p = P[i], o = PV[i]; let yv = p.y;
          if (o.fin) { quemando(o, p, dt, dj); yv = o.fin ? o.fin.y : LAVA; }
          else if (o.g.visible) {
            const sp = Math.hypot(p.vx, p.vz), im = Math.hypot(p.ctl.x, p.ctl.z), gana = fase === 'remate' && p === ganador && tRem > .95 && p.suelo;
            if (p.suelo && p.f < NF && !p.oro) { const k = celda(p.x, p.z), q = k >= 0 ? LO[p.f][k] : null; if (q && q.e === 1) yv -= hunde(q); }   // si su losa se hunde, se hunde con ella
            o.g.position.set(p.x, yv, p.z);
            // siguiendo a una persona, quien se quedó en un piso de arriba (ya invisible) tampoco se dibuja: taparía la cámara
            const oculto = modo === 'sigue' && p !== PER[0] && Math.min(p.f, NF) < fpS; o.giro.visible = !oculto;
            o.vsq += (-o.sq * 210 - o.vsq * 15) * dt; o.sq = clamp(o.sq + o.vsq * dt, -.45, .4); o.porta.scale.set(1 - o.sq * .55, 1 + o.sq, 1 - o.sq * .55);   // muelle de aplastarse y estirarse
            o.yaw += angdif(o.yaw, gana ? 0 : im > .2 ? p.mira : sp > .8 ? Math.atan2(p.vx, p.vz) : o.yaw) * Math.min(1, dt * (gana ? 6 : 14)); o.giro.rotation.y = o.yaw;
            const cayendo = !p.suelo && p.coy <= 0 && p.f !== p.fSal, salto = !p.suelo && !cayendo;
            o.fig.anim(tv, gana ? 'festeja' : cayendo ? 'cae' : p.suelo && p.atur <= 0 && sp > 1 ? 'corre' : false);
            o.kj += ((salto ? 1 : 0) - o.kj) * Math.min(1, dt * 16);
            if (o.kj > .02) {   // pose de salto: brazos arriba y una pierna adelante
              const kz = p.vy < 0 ? 2 : 1.25; for (let s = 0; s < o.arms.length; s++) { const a = o.arms[s]; a.rotation.z += ((s ? -kz : kz) - a.rotation.z) * o.kj; a.rotation.x *= 1 - o.kj; }
              if (o.legs.length > 1) { o.legs[0].rotation.x += (-.75 - o.legs[0].rotation.x) * o.kj; o.legs[1].rotation.x += (.5 - o.legs[1].rotation.x) * o.kj; }
            }
            let rx = 0, rz = 0; if (cayendo) { o.tum += dt * 6; rx = Math.sin(o.tum) * .32; rz = Math.cos(o.tum * .8) * .25; } else if (salto) rx = -.1; else if (p.atur > 0) { const u = p.atur / ATUR; rz = Math.sin(tv * 26) * .24 * u; rx = .2 * u; }
            o.porta.rotation.x += (rx - o.porta.rotation.x) * Math.min(1, dt * 12); o.porta.rotation.z += (rz - o.porta.rotation.z) * Math.min(1, dt * 14);
            gesto(o, gana ? 'risa' : cayendo || p.atur > 0 ? 'wow' : 'feliz');
            if (p.suelo && sp > 2.6 && fase === 'juego' && !oculto) { o.pol -= dt; if (o.pol <= 0) { o.pol = .15; ch.emite(p.x - Math.sin(o.yaw) * .25, yv + .08, p.z - Math.cos(o.yaw) * .25, { n: 1, col: PAL[Math.min(p.f, NF - 1)].m, vel: .5, arriba: .9, tam: .1, vida: .32, g: 3 }); } }
            // el aro de color: bajo los pies o, en el aire, donde va a caer (rojo si abajo solo hay lava); la sombra, justo debajo
            if (p.suelo) { o.aro.position.set(p.x, yv + .04, p.z); o.aro.scale.setScalar(1 + .04 * Math.sin(tv * 6 + i)); o.am.color.copy(o.cj); o.am.opacity = .92; o.som.visible = false; }
            else {
              const Lg = llegada(p), enLava = Lg.f >= NF, fy = enLava ? LAVA + .07 : Y[Lg.f] + .06;
              o.aro.position.set(Lg.x, fy, Lg.z);
              if (enLava) { o.aro.scale.setScalar(1.7 + .3 * Math.sin(tv * 18)); o.am.color.copy(Math.sin(tv * 22) > 0 ? ROJO : BLANCO); o.am.opacity = .95; } else { o.aro.scale.setScalar(.86 + .1 * Math.sin(tv * 15)); o.am.color.copy(o.cj); o.am.opacity = .95; }
              let sy = LAVA + .06, hay = false; for (let f = Math.min(p.f, NF); f < NF; f++) if (Y[f] < yv + .05 && apoyo(f, p.x, p.z, false)) { sy = Y[f] + .05; hay = true; break; }
              o.som.visible = hay && !oculto; o.som.position.set(p.x, sy, p.z); const al = clamp((yv - sy) / 5, 0, 1); o.som.scale.setScalar(1.25 - al * .5); o.sm.opacity = .34 - al * .14;
            }
            o.aro.visible = seVe && !oculto;
            const s = MINI.aPantalla(p.x, yv + 2.5, p.z, cam, W, Hh); pon(i, s[0], s[1], seVe && !oculto && s[2] && (yv < cam.position.y - .8) && !(s[1] < hudR[2] && s[0] > hudR[0] && s[0] < hudR[1]));
            hudPiso(i, p.f);
          }
          // ventanas (solo en la vista general): los pisos de arriba se abren alrededor de quien anda abajo
          const visible = general && o.g.visible && seVe && !o.fin; v3.set(p.x, yv + 1, p.z); const dist = Math.max(1, (v3.x - cam.position.x) * vd.x + (v3.y - cam.position.y) * vd.y + (v3.z - cam.position.z) * vd.z), ppu = v2.y / (2 * tf * dist); v3.project(cam);
          let tapa = 0, imx = 0; const RV = p.per ? 4.2 : 2.5;
          for (let f = 0; f < NF; f++) {
            const abajo = visible && yv < Y[f] - .7 && uni[f].uFade.value < .5;
            if (abajo && !tapa) {   // ¿de veras hay losas de ese piso entre la cámara y el jugador?
              const cp = cam.position, s = (Y[f] - cp.y) / (yv + 1 - cp.y), kc = celda(cp.x + (p.x - cp.x) * s, cp.z + (p.z - cp.z) * s);
              if (kc >= 0) { if (EST[f][kc] < 2) tapa = 1; else { const vs = N1[kc]; for (let u = 0; u < vs.length; u++) if (EST[f][vs[u]] < 2) { tapa = 1; break; } } }
            }
            o.iris[f] += ((abajo ? 1 : 0) - o.iris[f]) * Math.min(1, dt * 9); if (o.iris[f] > imx) imx = o.iris[f];
            uni[f].uV.value[i].set((v3.x * .5 + .5) * v2.x, (v3.y * .5 + .5) * v2.y, o.iris[f] > .04 ? RV * ppu * o.iris[f] : 0, 0);
          }
          o.oc += (tapa - o.oc) * Math.min(1, dt * 10);
          if (o.oc > .03 && imx > .04) { o.len.visible = true; o.len.position.set(p.x, yv + 1, p.z); o.len.quaternion.copy(cam.quaternion); o.len.scale.setScalar(RV * imx); o.lmt.opacity = o.oc * .95; } else o.len.visible = false;
        }
        // cada piso usa el material que puede desvanecerse o abrir ventanas solo mientras le hace falta
        for (let f = 0; f < NF; f++) { const u = uni[f]; let dd = u.uFade.value > 0; for (let k = 0; k < 4; k++) if (u.uV.value[k].z > 0) dd = true; const m = dd ? matsD[f] : mats[f]; if (mallas[f].material !== m) mallas[f].material = m; }
        if (oro) { oro.scale.setScalar(Math.min(1.25, oro.scale.x + dt * 9)); oro.rotation.y += dt * .8; }
        if (fase === 'remate' && tRem > .95 && ganador && ganador.vivo) { tConf -= dt; if (tConf <= 0) { tConf = .08; ch.emite(ganador.x, ganador.y + 5.4, ganador.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.2, arriba: 1.5, tam: .11, vida: 2, g: 5, plano: true, rx: 3.4 }); } }
        ch.tick(dt);
      }

      /* ---------- podio: en lo alto de la torre, sobre montones de losas ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g);
        hud.quita(); X.dom.classList.add('pf-podio'); for (let i = 0; i < n; i++) { pon(i, 0, 0, false); const o = PV[i]; o.aro.visible = o.som.visible = o.len.visible = o.g.visible = false; o.fin = null; }
        for (const u of uni) { u.uS.value = 1; u.uFade.value = 0; u.uKeep.value = 9; for (const w of u.uV.value) w.z = 0; }
        mallas.forEach((m, f) => { m.visible = f > 0; uFr.value[f] = 0; }); if (oro) oro.visible = false; uCerca.value = 0; uRad.value = 0;
        const base = K.cyl(5.6, 5.9, .5, '#77717f', { raw: true }); base.position.y = -.27; base.receiveShadow = true; const filo = K.torus(5.62, .11, '#ffc93d'); filo.rotation.x = PI / 2; filo.position.y = -.02; pod.g.add(base, filo);
        for (let k = 0; k < 4; k++) { const b = K.cyl(.15, .15, 7.6, '#4c4353', { raw: true }); b.rotation.set(PI / 2, 0, 0); const g = new T.Group(); g.rotation.y = PI / 4 + k * PI / 2; b.position.set(0, -.3, 9.4); g.add(b); pod.g.add(g); }
        const kx = cam.aspect <= 1.25 ? .72 : 1, xs = ([[-1.6, 1.6], [0, -3.2, 3.2], [-1.6, -4.8, 1.6, 4.8]][ord.length - 2] || [0]).map(x => x * kx), SC = 1.75, hL = GRUESO * SC, monton = [[3, 2, 1], [3, 2], [3], []], pc = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'], tc = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.7;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], l = monton[Math.min(k, 3)]; let h = 0;
          l.forEach((f, u) => { const m = new T.Mesh(gF[f], mats[f]); m.scale.setScalar(SC); h += hL; m.position.set(x, h, 0); m.rotation.y = (u % 2) * PI / 6; m.castShadow = m.receiveShadow = true; pod.g.add(m); });
          if (!l.length) { const m = new T.Mesh(gF[0], mats[0]); m.scale.setScalar(SC); m.position.set(x, hL * .62, 0); m.rotation.set(.09, .3, -.11); m.castShadow = m.receiveShadow = true; pod.g.add(m); h = hL * .58; }
          const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d'); c2.fillStyle = pc[Math.min(k, 3)]; c2.beginPath(); c2.arc(64, 64, 62, 0, TAU); c2.fill(); c2.fillStyle = '#ffffff'; c2.beginPath(); c2.arc(64, 64, 50, 0, TAU); c2.fill(); c2.fillStyle = tc[Math.min(k, 3)]; c2.font = '600 78px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(k + 1), 64, 70);
          const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; propios.push(tx);
          const pl = new T.Mesh(new T.CircleGeometry(.27, 28), new T.MeshBasicMaterial({ map: tx })); pl.position.set(x, Math.max(h - hL / 2, .3), (RI - .05) * SC + .03); if (!l.length) pl.position.set(x, .3, (RI - .05) * SC + .25); pod.g.add(pl);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.1); o.fig.position.set(x, h + .05, .12); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; co.el = cam.aspect <= 1.25 ? .3 : .1; co.z = 0; co.fov = cam.aspect <= 1.25 ? 58 : FOVG; sac = 0; encPodio();
      }
      /* el podio se centra en lo que deja libre el panel de resultados (a la derecha; abajo si la pantalla es alta) */
      let libre = .58, tLib = .5;
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(co.fov * PI / 360);
        if (asp <= 1.25) { co.x = 0; co.d = Math.max(11, (pod.ancho + .5) / (tf * asp), 2.9 / (tf * libre)); co.y = 2.1 - (1 - libre) * tf * co.d; pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(11, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 2.6; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 14, 8, (Math.random() - .5) * 3 - .5, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        for (const it of pod.items) {
          const o = it.o, F = o.fig.fig;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else if (it.k === 1) { o.fig.anim(tv + it.k, false); gesto(o, 'feliz'); o.arms.forEach(a => { a.rotation.x = -1.15 + .22 * Math.sin(tv * 15); }); }
          else { o.fig.anim(tv + it.k, false); gesto(o, 'normal'); if (F && F.head) F.head.rotation.y = .25 * Math.sin(tv * 1.3); }
        }
        tLib -= dt; if (tLib <= 0) { tLib = .4; const r = cam.aspect <= 1.25 && X.dom.querySelector('.mn-res'); if (r && Hh > 0) libre = clamp((r.getBoundingClientRect().top - X.dom.getBoundingClientRect().top) / Hh, .3, 1); }
        encPodio();
      }

      // ¿Le toca a una persona? (los avisos y la mayoría de los sonidos son para lo que pasa cerca de las personas)
      const veo = f => uni[Math.min(f, NF - 1)].uFade.value < .5;   // ¿ese piso se está viendo? (si no, sus migas tampoco)
      const cercaPer = f => PER.some(p => p.vivo && Math.min(p.f, NF - 1) === f) || (!PER.length && !X.demo);
      const pisa = f => { if (tv - tPis < .05) return; tPis = tv; if (f === 0) son.tono(1250 + Math.random() * 150, 900, .06, 'sine', .045); else if (f === 1) son.tono(520 + Math.random() * 60, 330, .07, 'triangle', .05); else if (f === 2) son.ruido(.05, 2300, 900, .05, 1.4); else son.tono(1700 + Math.random() * 300, 1150, .07, 'sine', .04); };
      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); },
        toca(q) { sucias.push(q); },
        // las losas que vuelven salen como roca oscura recién enfriada, con un poco de vapor
        enfria(l) {
          for (const q of l) { const k = caen.indexOf(q); if (k >= 0) { caen[k] = caen[caen.length - 1]; caen.pop(); } q.y = 0; q.vy = 0; q.rx = q.rz = 0; q.s = 1; q.col.copy(FRIA).multiplyScalar(.9 + Math.random() * .2); sucias.push(q); }
          for (let i = 0; i < l.length; i += 3) { const q = l[i]; if (veo(q.f)) ch.emite(q.x, Y[q.f] + .2, q.z, { n: 3, col: ['#ffffff', '#d8d0d6', '#ffb070'], vel: .8, arriba: 2.4, tam: .2, vida: .9, g: -1 }); }
          if (PER.some(p => p.vivo)) ui.aviso('¡La lava se enfría! Un respiro', '#3d6890', 2000);
          son.ruido(.9, 2600, 900, .1, .6); son.tono(520, 780, .25, 'sine', .05);
        },
        gasta(q, pisada) { if (pisada) { pisa(q.f); if (veo(q.f)) ch.emite(q.x, Y[q.f] + .1, q.z, { n: 2, col: PAL[q.f].m, vel: 1.3, arriba: 2, tam: .09, vida: .4 }); } },
        sueltaLosa(q) {
          q.y = -hunde(q); q.vy = -1; q.tc = 0; q.rx = q.rz = 0; q.wx = (Math.random() - .5) * 8; q.wz = (Math.random() - .5) * 8; q.s = 1; caen.push(q);
          if (veo(q.f)) ch.emite(q.x, Y[q.f] - .15, q.z, { n: 3, col: PAL[q.f].m, vel: 1.6, arriba: 1.5, tam: .13, vida: .5 });
          if (tv - tSue > .07 && cercaPer(q.f)) { tSue = tv; son.tono(170 - q.f * 22, 60, .2, 'sine', .06); son.ruido(.09, 600, 200, .035, .9); }
        },
        tiembla(f) { if (!cercaPer(f)) return; ui.aviso('¡El piso se agrieta!', '#e2501c', 1800); son.ruido(.9, 120, 60, .22, .5); son.tono(70, 45, .8, 'sawtooth', .06); sac = Math.max(sac, .4); },
        derrumbe(f, k) { if (k > 6 && modo !== 'sigue') { son.ruido(1.1, 300, 70, .14, .5); sac = Math.max(sac, .25); } },
        salta(p) { const o = PV[p.i]; o.vsq += 5.5; son.tono(360, 640, .13, 'sine', p.per ? .07 : .035); if (o.giro.visible) ch.emite(p.x, p.y + .1, p.z, { n: 4, col: ['#ffffff', p.j.col], vel: 1.4, arriba: .8, tam: .1, vida: .3, g: 4 }); },
        aterriza(p, fuerte) {
          const o = PV[p.i]; o.vsq -= fuerte ? 9.5 : 5; o.tum = 0;
          if (p.oro && !oro) { oro = new T.Mesh(gF[0], K.mat('#ffc93d', { gloss: 1 })); oro.position.set(p.x, p.y - .005, p.z); oro.scale.setScalar(.05); oro.castShadow = oro.receiveShadow = true; esc.add(oro); ch.emite(p.x, p.y + .2, p.z, { n: 18, col: ['#ffc93d', '#fff3c9', '#ffffff'], vel: 3, arriba: 3.4, tam: .13, vida: .7 }); son.notas([784, 1047, 1319], .07, 'triangle', .1); }
          if (fuerte) { son.tono(150, 70, .22, 'sine', p.per ? .16 : .08); son.ruido(.12, 900, 250, .1, .8); son.tono(300, 520, .16, 'triangle', .07, .08); if (o.giro.visible) ch.emite(p.x, p.y + .15, p.z, { n: 12, col: ['#ffffff', PAL[Math.min(p.f, NF - 1)].p, p.j.col], vel: 2.8, arriba: 1.8, tam: .13, vida: .45, g: 6 }); if (p.per) sac = Math.max(sac, .22); }
          else { son.tono(190, 110, .08, 'sine', .06); if (o.giro.visible) ch.emite(p.x, p.y + .1, p.z, { n: 3, col: PAL[Math.min(p.f, NF - 1)].m, vel: 1.2, arriba: .9, tam: .09, vida: .3, g: 5 }); }
        },
        pasa(p) { if (p.f >= NF) son.tono(1100, 240, .7, 'sine', .12); else son.tono(860, 360, .5, 'sine', p.per ? .1 : .05); },
        choque(A, B) { son.tono(240, 150, .07, 'triangle', .06); PV[A.i].vsq -= 2.5; PV[B.i].vsq -= 2.5; if (PV[A.i].giro.visible) ch.emite((A.x + B.x) / 2, A.y + 1, (A.z + B.z) / 2, { n: 4, col: ['#ffffff', A.j.col, B.j.col], vel: 1.8, arriba: 1.6, tam: .09, vida: .35 }); },
        baja(p, lugar) {
          const o = PV[p.i]; o.fin = { t: 0, y: LAVA + .15, vy: 12.5, h: 0 }; o.aro.visible = o.som.visible = false; pon(p.i, 0, 0, false); hud.fuera(p.i, lugar); hudPiso(p.i, NF);
          if (fuera.length < n - 1) ui.aviso('¡' + p.j.n + ' cayó a la lava!', p.j.col, 1500);
          // con la cámara encima (siguiendo a esa persona) la salpicadura se hace más chica para no tapar la pantalla
          const kc = clamp(Math.hypot(cam.position.x - p.x, cam.position.y - LAVA, cam.position.z - p.z) / 18, .5, 1);
          ch.emite(p.x, LAVA + .2, p.z, { n: 34, col: ['#ffd95a', '#ff7a1f', '#ff5a14', '#ffb347'], vel: 4.4 * (.6 + .4 * kc), arriba: 10 * (.55 + .45 * kc), tam: .34 * kc, vida: 1.1 });
          ch.emite(p.x, LAVA + .5, p.z, { n: 16, col: ['#fff3e6', '#e9d8cf', '#cdbdb8'], vel: 1.5, arriba: 3.2 * (.6 + .4 * kc), tam: .32 * kc, vida: 1.4, g: -1.2, rx: .5 });
          son.ruido(.5, 1300, 140, .22, .6); son.ruido(.7, 5200, 2600, .08, 1.2, .08); son.tono(210, 55, .45, 'sine', .16); son.tono(520, 880, .16, 'square', .04, .1); sac = Math.max(sac, p.per || modo === 'general' ? .8 : .3);
        },
        gana(g) { son.notas([523, 659, 784], .1, 'triangle', .13); ui.aviso('¡' + g.j.n + ' aguantó hasta el final!', g.j.col, 2600); },
        muestraHud() { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = false; },
        cierra() { ch.cierra(); MINI.suelta(esc); propios.forEach(x => x.dispose()); gAro.dispose(); gSom.dispose(); gLen.dispose(); estilo(-1); }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) X.ui.intro({ titulo: 'Piso Frágil', regla: 'La losa que pisas se cae al segundo: ¡no te quedes quieto! Sin piso caes al de abajo, y debajo del último está la lava. Cada vez que alguien cae, la lava se enfría y da un respiro. Gana quien aguante más.', accion: 'saltar', pista: 'Saltar gasta menos piso que correr: solo cuenta la losa donde caes. En el aire puedes corregir; tu aro marca dónde vas a caer.' })
        .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
        .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: { P, EST, pisos, act, NIV, PES, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get fuera() { return fuera.map(p => ({ i: p.i, t: p.tF })); },
        gasta(f, k, dur) { const q = LO[f][k]; if (q) desgasta(q, dur || DUR[f], false); },
        piloto(i, si = true) { if (P[i]) P[i].hum = !si && P[i].per; return P[i] && !P[i].hum; } }   // prueba: una máquina maneja a la persona i (la cámara la sigue igual)
    };
  }
})();
