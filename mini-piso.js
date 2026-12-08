'use strict';
/* Minijuego "Piso Frágil".
   Dentro del volcán cuelgan tres pisos de losas, uno sobre otro, y debajo está la lava. Cada losa que pisas se agrieta,
   tiembla y se cae: no puedes quedarte quieto. Cuando te quedas sin piso bajas al siguiente, y debajo del tercero ya solo
   hay lava. Gana quien aguante más. Te mueves libre y tienes un solo botón: saltar (cruza huecos y gasta menos piso). */
(() => {
  const T = THREE, PI = Math.PI, { clamp, angdif } = MINI;
  const NG = 15, R = 7, NN = NG * NG, D = 1.3;     // losas por lado, índice de la del centro y distancia entre centros
  const LADO = 1.2, GRUESO = .36;                  // tamaño de una losa
  const Y = [0, -4, -8], LAVA = -11.4;             // altura de cada piso y de la lava
  const VEL = 4.3, AG = 15, AA = 5.5;              // velocidad al correr y qué tan pronto se alcanza (en el piso y en el aire)
  const VJ = 8, GS = 26, GB = 33, VCAE = 17;       // salto: impulso, gravedad al subir, gravedad al bajar y tope de caída
  const T_AIRE = VJ / GS + VJ / Math.sqrt(GS * GB), SALTO = VEL * T_AIRE;   // lo que dura un salto y lo que avanza
  const DUR = [.78, .7, .62], DUR_AUTO = 1.05;     // segundos que aguanta una losa pisada (por piso) y una que se gasta sola
  const AUTO = [[25, 41], [39, 55], [53, 69]];     // de cuándo a cuándo se deshace solo cada piso
  const RJ = .34, MARGEN = .17, BAR = .2;          // radio de un jugador, cuánto sostiene la orilla de una losa y distancia al barandal
  const BUF = .14, COY = .09, ATUR = .42;          // salto adelantado, salto tardío y tropiezo al caer de piso
  const PASO = 1 / 120, FIGS = 1.2, EL = .96, RVEN = 1.8;
  // Máquinas: fácil, normal y difícil.
  //   react = cada cuánto deciden · ruido = qué tan chueco caminan · vista = hasta dónde miran su camino · reloj = saben cuánto le queda a una losa agrietada
  //   salto = atinan a saltar un hueco · brinca = van a saltitos para gastar menos piso · aire = qué tan bien escogen dónde caer
  //   corta = le cortan el paso a otro · lejos = se apartan de los demás · despiste = a veces no ven por dónde van
  //   espera = aguantan en su losa hasta el último momento · sabe = conocen en qué orden se deshace el piso
  //   ultimo = sin salida, saltan en el último instante para durar un poco más
  const NIV = [
    { react: .18, ruido: .18, vista: 3.2, reloj: 0, ojo: .45, calma: .05, salto: .9, brinca: .3, aire: .75, corta: 0, lejos: 0, despiste: .08, espera: 0, sabe: 0, ultimo: 0 },
    { react: .19, ruido: .18, vista: 3.4, reloj: 1, ojo: 0, calma: .1, salto: .94, brinca: .5, aire: .87, corta: .2, lejos: .5, despiste: .05, espera: .25, sabe: 0, ultimo: 0 },
    { react: .09, ruido: .05, vista: 4.2, reloj: 1, ojo: 0, calma: .14, salto: 1, brinca: .8, aire: 1, corta: .55, lejos: 1, despiste: 0, espera: 1, sabe: 1, ultimo: 1 }
  ];
  const PES = { val: 1.25, med: .9 };
  const VX = [1, -1, 0, 0, 1, 1, -1, -1, 2, -2, 0, 0], VZ = [0, 0, 1, -1, 1, -1, 1, -1, 0, 0, 2, -2];
  const MIGA = [['#f1c27c', '#c98a45', '#fff0cf'], ['#d9d2cc', '#a79fa6', '#ffffff'], ['#5a4870', '#2b2238', '#ff8a3a']];
  const ROCA = ['#5b4046', '#4a333b', '#6b4d4e', '#3e2a33'];

  // ¿Hay losa en la casilla (i, j) del piso f? El de arriba está completo; los de abajo traen huecos de fábrica.
  function hay(f, i, j) {
    const a = Math.abs(i), b = Math.abs(j), m = Math.max(a, b), s = Math.min(a, b);
    if (m > R || a + b > 11) return false;
    if (f === 1) return !(a >= 4 && a <= 5 && b >= 4 && b <= 5) && a + b > 1 && !(m === R && s <= 1);
    if (f === 2) return !((m === 3 || m === 6) && s > 0);
    return true;
  }

  // Lo que este juego le agrega a las pantallas comunes: en la ficha de cada quien, en qué piso va.
  const CSS = `
.pf-chip { padding-bottom: 7px !important; }
.pf-chip .mn-bar { display: none; }
.pf-pisos { display: grid; gap: 2px; margin-left: 2px; }
.pf-pisos i { display: block; width: 15px; height: 5px; border-radius: 3px; background: #e6d5c6; transition: background .2s, transform .25s cubic-bezier(.2, 1.6, .4, 1), opacity .2s; }
.pf-pisos i.pf-on { background: var(--c); transform: scaleX(1.3); box-shadow: 0 0 0 1.5px #fff, 0 1px 5px var(--c); }
.pf-pisos i.pf-ya { opacity: .3; }
.pf-txt { font: 600 13.5px/1 Fredoka, Nunito, sans-serif; color: #8a776b; min-width: 46px; white-space: nowrap; }
.pf-chip.pf-lava .pf-txt { color: #e2501c; }
.pf-chip.pf-baja { animation: pf-baja .5s cubic-bezier(.2, 1.5, .4, 1); }
.mn-chip.mn-out .pf-pisos, .mn-chip.mn-out .pf-txt { display: none; }
@keyframes pf-baja { 0% { transform: translateY(0); } 35% { transform: translateY(9px) scale(.95); } 100% { transform: translateY(0); } }
@media (max-height: 520px) { .pf-txt { font-size: 11.5px; min-width: 38px; } .pf-pisos i { width: 12px; height: 4px; } .pf-chip { padding-bottom: 4px !important; } }
@media (prefers-reduced-motion: reduce) { .pf-chip.pf-baja { animation: none; } }`;
  let hojas = 0, hoja = null;
  function estilo(k) {
    hojas += k;
    if (hojas > 0 && !hoja) { hoja = document.createElement('style'); hoja.textContent = CSS; document.head.appendChild(hoja); }
    else if (hojas <= 0 && hoja) { hoja.remove(); hoja = null; hojas = 0; }
  }

  // Una losa: cuadrada, de esquinas redondas y con el canto de arriba matado, como una galleta. El color de los vértices oscurece los lados.
  function losaGeo(a, h, rc, bv, ns) {
    const np = 4 * (ns + 1), pos = [], uv = [], co = [], idx = [], SX = [1, -1, -1, 1], SZ = [1, 1, -1, -1];
    const anillo = (dd, y, c) => {
      const k0 = pos.length / 3, r = Math.max(rc - dd, .004);
      for (let k = 0; k < np; k++) { const q = Math.floor(k / (ns + 1)), an = (q + (k % (ns + 1)) / ns) * PI / 2, x = (a - dd - r) * SX[q] + Math.cos(an) * r, z = (a - dd - r) * SZ[q] + Math.sin(an) * r; pos.push(x, y, z); uv.push(x / (2 * a) + .5, z / (2 * a) + .5); co.push(c, c, c); }
      return k0;
    };
    const punto = (y, c) => { pos.push(0, y, 0); uv.push(.5, .5); co.push(c, c, c); return pos.length / 3 - 1; };
    const c0 = punto(0, 1), t0 = anillo(bv * 1.7, 0, 1);
    for (let k = 0; k < np; k++) idx.push(c0, t0 + (k + 1) % np, t0 + k);
    const rs = [anillo(bv * 1.7, 0, 1), anillo(bv * .5, -bv * .25, .96), anillo(0, -bv, .8), anillo(0, -h + bv * .7, .55), anillo(bv * .8, -h, .42)];
    for (let j = 0; j < rs.length - 1; j++) for (let k = 0; k < np; k++) { const A = rs[j] + k, B = rs[j] + (k + 1) % np, C = rs[j + 1] + k, E = rs[j + 1] + (k + 1) % np; idx.push(A, B, C, B, E, C); }
    const b0 = anillo(bv * .8, -h, .4), c1 = punto(-h, .36);
    for (let k = 0; k < np; k++) idx.push(c1, b0 + k, b0 + (k + 1) % np);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(co, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // Varias piezas en una sola malla, con el color en los vértices. Cada pieza: { g (geometría), m (matriz), c (color) o cf(color, x, y, z) }.
  function funde(ps) {
    let nv = 0; const gs = ps.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); g.applyMatrix4(p.m); nv += g.attributes.position.count; return g; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), co = new Float32Array(nv * 3), c = new T.Color(); let o = 0;
    ps.forEach((p, u) => {
      const a = gs[u].attributes, k = a.position.count; pos.set(a.position.array, o * 3); nor.set(a.normal.array, o * 3);
      if (p.c != null) c.set(p.c);
      for (let i = 0; i < k; i++) { if (p.cf) p.cf(c, a.position.getX(i), a.position.getY(i), a.position.getZ(i)); co[(o + i) * 3] = c.r; co[(o + i) * 3 + 1] = c.g; co[(o + i) * 3 + 2] = c.b; }
      o += k; gs[u].dispose();
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(co, 3)); return g;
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

  MINI.registra({ id: 'piso', n: 'Piso Frágil', d: 'El piso se rompe donde pisas y vas cayendo de piso en piso. Debajo del último está la lava: gana quien aguante más.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(38, 16 / 9, 1, 560);

    /* ---------- los tres pisos ---------- */
    // EST: 0 = firme, 1 = agrietándose, 2 = no hay. TC: cuándo se cae la que está agrietada. LO: la losa de cada casilla.
    const EST = [], TC = [], LO = [], pisos = [[], [], []], HUELLA = new Uint8Array(NN), ver = [0, 0, 0], act = [], derr = [false, false, false], temb = [false, false, false];
    for (let f = 0; f < 3; f++) {
      EST[f] = new Uint8Array(NN).fill(2); TC[f] = new Float32Array(NN); LO[f] = new Array(NN).fill(null);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const k = i + R + (j + R) * NG; if (!f && hay(0, i, j)) HUELLA[k] = 1; if (!hay(f, i, j)) continue;
        const q = { f, k, i, j, x: i * D, z: j * D, e: 0, t0: 0, dur: 0, tAv: 0, n: pisos[f].length, tem: Math.random() * 9, rot: ((i + j) & 1) * PI / 2, y: 0, vy: 0, rx: 0, rz: 0, wx: 0, wz: 0, tc: 0, s: 1, col: null };
        EST[f][k] = 0; LO[f][k] = q; pisos[f].push(q);
      }
    }
    // cada piso se deshace solo a su hora: dos frentes que le dan la vuelta, de la orilla hacia el centro
    const cola = [], aG = Math.random() * PI, sG = Math.random() < .5 ? 1 : -1;
    for (let f = 0; f < 3; f++) {
      const l = pisos[f].map(q => ({ q, o: -Math.max(Math.abs(q.i), Math.abs(q.j)) + (((Math.atan2(q.x, q.z) * sG - aG - f * .9) % PI + PI) % PI) / PI * .96 })).sort((a, b) => a.o - b.o);
      l.forEach((u, k) => { u.q.tAv = AUTO[f][0] + (AUTO[f][1] - AUTO[f][0]) * k / l.length; cola.push(u.q); });
    }
    cola.sort((a, b) => a.tAv - b.tAv);
    const enHuella = (x, z) => { const i = Math.round(x / D) + R, j = Math.round(z / D) + R; return i >= 0 && i < NG && j >= 0 && j < NG && HUELLA[i + j * NG] === 1; };
    // el barandal: nadie se sale por la orilla
    const dentro = (x, z) => enHuella(x - BAR, z - BAR) && enHuella(x + BAR, z - BAR) && enHuella(x - BAR, z + BAR) && enHuella(x + BAR, z + BAR);

    /* ---------- jugadores ---------- */
    const a0 = Math.random() * PI * 2, r0 = 5.6;
    const P = jug.map((j, i) => {
      const a = a0 + i / n * PI * 2;
      return { j, i, x: Math.sin(a) * r0, z: Math.cos(a) * r0, y: 0, vx: 0, vz: 0, vy: 0, f: 0, fSal: 0, suelo: true, vivo: true, oro: false, tF: 0, mira: a + PI, buf: 0, coy: 0, atur: 0, caidas: 0, saltos: 0, enSalto: false, err: [0, 0, 0],
        hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), ctl: { x: 0, z: 0, salta: false },
        ia: { t: Math.random() * .25, tm: 0, mx: 0, mz: 0, hayM: false, ang: a + PI, dSal: -1, corte: null, tCor: 0, losa: null, aguanta: false, lx: 0, lz: 0, tl: -1, fin: null, finOk: false } };
    });

    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, sig = 0, lento = 1, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, apuro = false, nb = 0;
    const fin = new Promise(r => { finOk = r; }), fuera = [], bajas = [];

    /* ---------- el piso ---------- */
    function desgasta(q, dur, pisada) {
      if (q.e !== 0) return; q.e = 1; EST[q.f][q.k] = 1; q.t0 = t; q.dur = dur; TC[q.f][q.k] = t + dur; act.push(q); ver[q.f]++;
      if (V) V.gasta(q, pisada);
    }
    function orilla(f, i, j, gasta) {
      if (i < 0 || i >= NG || j < 0 || j >= NG || EST[f][i + j * NG] > 1) return null;
      const q = LO[f][i + j * NG]; if (gasta && q.e === 0) desgasta(q, DUR[f], true); return q;
    }
    // ¿Qué losa sostiene a quien está en (x, z) del piso f? La orilla de una losa vecina también cuenta. Con `gasta`, lo que pisa empieza a romperse.
    function apoyo(f, x, z, gasta) {
      const fx = x / D + R, fz = z / D + R, i = Math.round(fx), j = Math.round(fz), q = orilla(f, i, j, gasta); if (q) return q;
      const dx = fx - i, dz = fz - j, mi = Math.abs(dx) > .5 - MARGEN / D ? (dx > 0 ? 1 : -1) : 0, mj = Math.abs(dz) > .5 - MARGEN / D ? (dz > 0 ? 1 : -1) : 0;
      let r = null;
      if (mi) r = orilla(f, i + mi, j, gasta);
      if (mj) r = orilla(f, i, j + mj, gasta) || r;
      if (mi && mj) r = orilla(f, i + mi, j + mj, gasta) || r;
      return r;
    }

    /* ---------- máquinas ---------- */
    // Qué tan buena es cada losa para estar ahí: cuánto piso firme tiene alrededor y qué tan grande es el pedazo al que pertenece.
    const VAL = [0, 1, 2].map(() => new Float32Array(NN)), verC = [-1, -1, -1], tCam = [-9, -9, -9], fila = new Int16Array(NN), reg = new Int16Array(NN), tamR = new Int16Array(NN);
    function campo(f) {
      const Vv = VAL[f]; if (verC[f] === ver[f] || t - tCam[f] < .18) return Vv; verC[f] = ver[f]; tCam[f] = t;
      const E = EST[f]; reg.fill(-1); let nr = 0;
      for (let k0 = 0; k0 < NN; k0++) if (E[k0] === 0 && reg[k0] < 0) {   // pedazos de piso unidos, contando lo que se alcanza de un salto
        let a = 0, b = 0, cnt = 0; fila[b++] = k0; reg[k0] = nr;
        while (a < b) {
          const k = fila[a++], i = k % NG, j = (k / NG) | 0; cnt++;
          for (let u = 0; u < 12; u++) { const i2 = i + VX[u], j2 = j + VZ[u]; if (i2 < 0 || i2 >= NG || j2 < 0 || j2 >= NG) continue; const k2 = i2 + j2 * NG; if (E[k2] === 0 && reg[k2] < 0) { reg[k2] = nr; fila[b++] = k2; } }
        }
        tamR[nr++] = cnt;
      }
      for (let k = 0; k < NN; k++) {
        if (E[k] !== 0) { Vv[k] = 0; continue; }
        const i = k % NG, j = (k / NG) | 0; let s = 0;
        for (let dj = -2; dj <= 2; dj++) { const j2 = j + dj; if (j2 < 0 || j2 >= NG) continue; for (let di = -2; di <= 2; di++) { const i2 = i + di; if (i2 >= 0 && i2 < NG && E[i2 + j2 * NG] === 0) s++; } }
        Vv[k] = s / 25 * .6 + Math.min(1, tamR[reg[k]] / 45) * .4;
      }
      return Vv;
    }
    const valor = (f, x, z) => { const i = Math.round(x / D) + R, j = Math.round(z / D) + R; return i < 0 || i >= NG || j < 0 || j >= NG ? 0 : campo(f)[i + j * NG]; };
    // ¿La losa (i, j) aguanta todavía dentro de `ta` segundos? (las máquinas fáciles no llevan la cuenta)
    function firme(f, i, j, ta, L) {
      if (i < 0 || i >= NG || j < 0 || j >= NG) return false; const k = i + j * NG, e = EST[f][k];
      return e === 0 || (e === 1 && TC[f][k] - t > (L.reloj ? ta + L.calma : L.ojo));
    }
    const cae = (f, x, z, ta, L) => dentro(x, z) && firme(f, Math.round(x / D) + R, Math.round(z / D) + R, ta, L);
    // Camina en línea recta desde p: hasta dónde llega con piso (saltando huecos si puede) y qué tan bueno es el lugar al que llega.
    const RU = { seg: 0, sal: -1, x: 0, z: 0, val: 0, med: 0 };
    function ruta(p, ang, largo, L, puede) {
      const sx = Math.sin(ang), sz = Math.cos(ang), f = p.f, ds = .34, Vv = campo(f); let s = 0, saltos = puede ? 0 : 9, ci = Math.round(p.x / D) + R, cj = Math.round(p.z / D) + R, sv = 0, nv = 0;
      RU.sal = -1;
      while (s < largo) {
        const s1 = s + ds, x = p.x + sx * s1, z = p.z + sz * s1; if (!dentro(x, z)) break;
        const i = Math.round(x / D) + R, j = Math.round(z / D) + R;
        if (i !== ci || j !== cj) {
          if (firme(f, i, j, s1 / VEL, L)) { ci = i; cj = j; sv += Vv[i + j * NG]; nv++; }
          else {   // un hueco: ¿lo brinco?
            let jd = 0;
            if (saltos < 2) { if (cae(f, p.x + sx * (s + SALTO), p.z + sz * (s + SALTO), (s + SALTO) / VEL, L)) jd = SALTO; else if (cae(f, p.x + sx * (s + SALTO * .7), p.z + sz * (s + SALTO * .7), (s + SALTO) / VEL, L)) jd = SALTO * .7; }
            if (!jd) break;
            if (!saltos) RU.sal = s; saltos++; s += jd; ci = Math.round((p.x + sx * s) / D) + R; cj = Math.round((p.z + sz * s) / D) + R; sv += Vv[ci + cj * NG]; nv++; continue;
          }
        }
        s = s1;
      }
      RU.seg = s; RU.x = p.x + sx * s; RU.z = p.z + sz * s; RU.val = valor(f, RU.x, RU.z); RU.med = nv ? sv / nv : 0;
    }
    function nuevaMeta(p, L) {
      const ia = p.ia, f = p.f, Vv = campo(f); let mejor = -1e9, bk = -1;
      for (let k = 0; k < NN; k++) {
        const v = Vv[k]; if (v <= 0) continue; const x = (k % NG - R) * D, z = (((k / NG) | 0) - R) * D;
        let s = v - Math.hypot(x - p.x, z - p.z) * .03 + Math.random() * (.05 + L.ruido * .3);
        if (L.lejos) for (let u = 0; u < n; u++) { const q = P[u]; if (q !== p && q.vivo && q.f === f) { const e = Math.hypot(x - q.x, z - q.z); if (e < 3.5) s -= L.lejos * .12 * (1 - e / 3.5); } }
        if (L.sabe && temb[f]) s += .3 * clamp((LO[f][k].tAv - t) / 8, 0, 1);
        if (s > mejor) { mejor = s; bk = k; }
      }
      ia.hayM = bk >= 0; if (ia.hayM) { ia.mx = (bk % NG - R) * D; ia.mz = (((bk / NG) | 0) - R) * D; }
    }
    // En el aire: escoge en qué losa caer y se acomoda para llegar justo a ella.
    function vuela(p, L) {
      const c = p.ctl, f = p.f, ia = p.ia;
      if (f > 2) { const a = t * 9 + p.i * 2; c.x = Math.sin(a) * .5; c.z = Math.cos(a) * .5; return; }   // ya no hay piso abajo: solo queda manotear
      const dy = Math.max(0, p.y - Y[f]), vy = p.vy, tau = vy > 0 ? vy / GS + Math.sqrt((2 * dy + vy * vy / GS) / GB) : (vy + Math.sqrt(vy * vy + 2 * GB * dy)) / GB;
      const alc = .35 + tau * VEL * .7 * L.aire, px = p.x + p.vx * tau, pz = p.z + p.vz * tau, ci = Math.round(px / D) + R, cj = Math.round(pz / D) + R, Vv = campo(f);   // cuánto puede corregir de aquí a que llegue
      let mejor = -1e9, bx = 0, bz = 0, ok = false;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
        const i = ci + di, j = cj + dj; if (!firme(f, i, j, tau, L)) continue;
        const x = (i - R) * D, z = (j - R) * D, dp = Math.hypot(x - px, z - pz); if (dp > alc || Math.hypot(x - p.x, z - p.z) > tau * VEL + .4) continue;
        const s = Vv[i + j * NG] * 1.4 + (EST[f][i + j * NG] === 0 ? .5 : 0) - dp * .25 + Math.random() * L.ruido * .5 + (ia.tl > t && Math.abs(x - ia.lx) < .1 && Math.abs(z - ia.lz) < .1 ? .8 : 0);
        if (s > mejor) { mejor = s; bx = x; bz = z; ok = true; }
      }
      if (!ok) return;
      const k = 1 / (Math.max(tau, .1) * VEL); let ux = (bx - p.x) * k, uz = (bz - p.z) * k; const m = Math.hypot(ux, uz); if (m > 1) { ux /= m; uz /= m; }
      c.x = ux; c.z = uz;
    }
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl, L = NIV[p.niv];
      if (ia.dSal >= 0) { if (!p.suelo) ia.dSal = -1; else { ia.dSal -= Math.hypot(p.vx, p.vz) * h; if (ia.dSal <= 0) { ia.dSal = -1; c.salta = true; } } }   // el salto que tenía planeado
      ia.t -= h; if (ia.t > 0) return;
      const dtI = L.react * (.7 + Math.random() * .6); ia.t = dtI;
      if (Math.random() < L.despiste) return;   // se distrajo: sigue como iba
      if (!p.suelo) { vuela(p, L); return; }
      const f = p.f, Vv = campo(f), puede = p.atur <= 0, i0 = Math.round(p.x / D) + R, j0 = Math.round(p.z / D) + R, q0 = i0 >= 0 && i0 < NG && j0 >= 0 && j0 < NG ? LO[f][i0 + j0 * NG] : null;
      let aqui = 0; for (let u = 0; u < 8; u++) { const i2 = i0 + VX[u], j2 = j0 + VZ[u]; if (i2 >= 0 && i2 < NG && j2 >= 0 && j2 < NG && Vv[i2 + j2 * NG] > aqui) aqui = Vv[i2 + j2 * NG]; }   // qué tan bien está lo que me rodea
      // 0) aguantar en mi losa hasta que esté por caerse y entonces brincar a la de junto: así el piso dura mucho más
      if (L.espera && puede && q0 && q0.e === 1) {
        if (ia.losa !== q0) { ia.losa = q0; ia.aguanta = !ia.corte && Math.random() < L.espera * (.3 + .7 * clamp((.85 - aqui) / .4, 0, 1)); }
        if (ia.aguanta) {
          if (TC[f][q0.k] - t > L.react * 1.3 + .17) { c.x = clamp((q0.x - p.x) * 2, -.6, .6); c.z = clamp((q0.z - p.z) * 2, -.6, .6); ia.dSal = -1; return; }
          let mej = -1e9, bx = 0, bz = 0;
          for (let u = 0; u < 8; u++) {
            const i2 = i0 + VX[u], j2 = j0 + VZ[u]; if (i2 < 0 || i2 >= NG || j2 < 0 || j2 >= NG || EST[f][i2 + j2 * NG] !== 0) continue;
            const x = (i2 - R) * D, z = (j2 - R) * D; let s = Vv[i2 + j2 * NG] + (u < 4 ? .3 : 0) + Math.random() * .1;
            if (L.sabe) s += .3 * clamp((LO[f][i2 + j2 * NG].tAv - t) / 6, 0, 1);
            for (let k = 0; k < n; k++) { const r = P[k]; if (r !== p && r.vivo && r.f === f && Math.hypot(r.x - x, r.z - z) < 1.5) s -= .4; }
            if (s > mej) { mej = s; bx = x; bz = z; }
          }
          if (mej > -1e8) { const a = Math.atan2(bx - p.x, bz - p.z); ia.ang = a; c.x = Math.sin(a); c.z = Math.cos(a); c.salta = true; ia.lx = bx; ia.lz = bz; ia.tl = t + .9; ia.dSal = -1; return; }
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
        else { const qs = Math.hypot(q.vx, q.vz), cx = q.x + (qs > .5 ? q.vx / qs * 2.6 : 0) - p.x, cz = q.z + (qs > .5 ? q.vz / qs * 2.6 : 0) - p.z; if (Math.hypot(cx, cz) < .9) ia.corte = null; else { hc = true; ac = Math.atan2(cx, cz); } }
      } else if (L.corta && riv && dr > 1.6 && dr < 7 && aqui > .5 && Math.random() < L.corta * dtI * 1.6) { ia.corte = riv; ia.tCor = 1.6; }
      // 4) se prueban varias direcciones y se queda con la mejor
      const nd = p.niv ? 16 : 12; let mejor = -1e9, bAng = ia.ang, bSal = -1, bHop = false, sMax = 0;
      for (let k = 0; k < nd; k++) {
        const ang = ia.ang + k / nd * PI * 2, sx = Math.sin(ang), sz = Math.cos(ang); ruta(p, ang, L.vista, L, puede); if (RU.seg > sMax) sMax = RU.seg;
        let s = 1.8 * Math.min(1, RU.seg / L.vista) + PES.val * RU.val + PES.med * RU.med + .28 * Math.cos(ang - ia.ang) + (dm > 1.5 ? .5 * Math.cos(ang - am) : 0);
        if (riv && L.lejos) { const e = Math.hypot(RU.x - riv.x, RU.z - riv.z); if (e < 2.6) s -= L.lejos * .5 * (1 - e / 2.6); }
        if (hc) s += Math.cos(ang - ac);
        if (L.sabe && temb[f]) { const ie = Math.round(RU.x / D) + R, je = Math.round(RU.z / D) + R, qe = ie >= 0 && ie < NG && je >= 0 && je < NG ? LO[f][ie + je * NG] : null; if (qe) s += .35 * clamp((qe.tAv - t) / 8, 0, 1); }
        if (RU.seg < .7 && f < 2 && p.niv) s += .7 * valor(f + 1, RU.x + sx * .8, RU.z + sz * .8);   // sin salida: al menos caer donde abajo haya piso
        let hop = false;
        if (puede && RU.sal < 0 && L.brinca && !hc) { const lx = p.x + sx * SALTO, lz = p.z + sz * SALTO; hop = dentro(lx, lz) && EST[f][Math.round(lx / D) + R + (Math.round(lz / D) + R) * NG] === 0; if (hop) s += .3 * L.brinca; }
        s += (Math.random() - .5) * L.ruido * .9;
        if (s > mejor) { mejor = s; bAng = ang; bSal = RU.sal; bHop = hop; }
      }
      // sin salida: quedarse hasta el final y saltar justo antes de que se caiga la losa
      if (sMax < .5 && puede && q0 && q0.e === 1) {
        if (ia.fin !== q0) { ia.fin = q0; ia.finOk = Math.random() < L.ultimo; }
        if (ia.finOk) { c.x = clamp((q0.x - p.x) * 2, -.6, .6); c.z = clamp((q0.z - p.z) * 2, -.6, .6); ia.dSal = -1; if (TC[f][q0.k] - t < L.react * 1.3 + .05) c.salta = true; return; }
      }
      ia.ang = bAng; const an = bAng + (Math.random() - .5) * L.ruido;
      c.x = Math.sin(an); c.z = Math.cos(an); ia.dSal = -1;
      if (bSal >= 0) { if (Math.random() < L.salto) ia.dSal = bSal; }
      else if (bHop && Math.random() < L.brinca) c.salta = true;
    }

    /* ---------- un paso de física ---------- */
    function brinca(p) { p.enSalto = true; p.vy = VJ; p.suelo = false; p.coy = 0; p.buf = 0; p.fSal = p.f; p.saltos++; if (V) V.salta(p); }
    function aterriza(p, deOro) {
      const cayo = p.fSal !== p.f; p.y = Y[p.f]; p.vy = 0; p.suelo = true; p.coy = 0;
      if (cayo) { p.atur = ATUR; p.vx *= .35; p.vz *= .35; p.caidas++; }
      if (deOro) p.oro = true;
      p.fSal = p.f; p.ia.t = Math.min(p.ia.t, cayo ? .12 : .04); if (V) V.aterriza(p, cayo);
    }
    function mueve(p, h) {
      const c = p.ctl, juego = fase === 'juego'; let ix = c.x, iz = c.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
      if (m > .2) p.mira = Math.atan2(ix, iz);
      if (p.atur > 0) p.atur -= h;
      const k = p.atur > 0 ? .3 : 1, a = 1 - Math.exp(-(p.suelo ? AG : AA) * h);
      p.vx += (ix * VEL * k - p.vx) * a; p.vz += (iz * VEL * k - p.vz) * a;
      let nx = p.x + p.vx * h, nz = p.z + p.vz * h;
      if (!dentro(nx, nz)) { if (dentro(nx, p.z)) { nz = p.z; p.vz = 0; } else if (dentro(p.x, nz)) { nx = p.x; p.vx = 0; } else { nx = p.x; nz = p.z; p.vx = p.vz = 0; } }
      p.x = nx; p.z = nz;
      if (c.salta) { c.salta = false; p.buf = BUF; } else if (p.buf > 0) p.buf -= h;
      if (p.suelo) {
        if (!juego) return;   // quien ya ganó no se cae
        if (apoyo(p.f, p.x, p.z, true)) { if (p.buf > 0 && p.atur <= 0) brinca(p); }
        else { p.suelo = false; p.enSalto = false; p.coy = COY; p.vy = 0; p.fSal = p.f; const q = LO[p.f][Math.round(p.x / D) + R + (Math.round(p.z / D) + R) * NG]; p.err[q && q.e > 1 && t - q.t0 - q.dur < .12 ? 0 : 1]++; }
        return;
      }
      if (p.coy > 0) {   // un instante de gracia en el borde: todavía puede saltar o alcanzar otra losa
        p.coy -= h;
        if (apoyo(p.f, p.x, p.z, juego)) { p.suelo = true; p.coy = 0; return; }
        if (p.buf > 0 && p.atur <= 0 && juego) brinca(p); else if (p.coy > 0) return;
      }
      p.vy -= (p.vy > 0 ? GS : GB) * h; if (p.vy < -VCAE) p.vy = -VCAE;
      const y1 = p.y + p.vy * h;
      if (p.vy < 0 && p.f < 3 && y1 <= Y[p.f]) {   // llegó a la altura de un piso: ¿hay losa?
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
        if (vn < -1.5) { const g = Math.min(2.6, -vn * .55); A.vx -= nx * g; A.vz -= nz * g; B.vx += nx * g; B.vz += nz * g; if (V) V.choque(A, B, -vn); }
      }
    }
    function paso(h) {
      t += h; const juego = fase === 'juego';
      if (juego) {
        while (sig < cola.length && cola[sig].tAv <= t) { const q = cola[sig++]; if (q.e === 0) { if (!temb[q.f]) { temb[q.f] = true; if (V) V.tiembla(q.f); } desgasta(q, DUR_AUTO, false); } }
        // un piso donde ya no queda nadie se viene abajo
        let fm = 3; for (let i = 0; i < n; i++) if (P[i].vivo && P[i].f < fm) fm = P[i].f;
        for (let f = 0; f < fm && f < 3; f++) if (!derr[f]) { derr[f] = true; let k = 0; for (const q of pisos[f]) if (q.e === 0) { desgasta(q, .2 + Math.random() * 1.1, false); k++; } if (V) V.derrumbe(f, k); }
        for (let k = act.length - 1; k >= 0; k--) { const q = act[k]; if (t >= q.t0 + q.dur) { act[k] = act[act.length - 1]; act.pop(); q.e = 2; EST[q.f][q.k] = 2; ver[q.f]++; if (V) V.sueltaLosa(q); } }
      }
      nb = 0;
      for (let i = 0; i < n; i++) {
        const p = P[i]; if (!p.vivo) continue;
        if (!juego) { p.ctl.x = p.ctl.z = 0; p.ctl.salta = false; p.buf = 0; } else if (!p.hum) piensa(p, h);
        mueve(p, h);
      }
      choques();
      if (!juego) return;
      if (nb > 1) for (let a = 1; a < nb; a++) { const p = bajas[a]; let b = a - 1; while (b >= 0 && (bajas[b].y > p.y || (bajas[b].y === p.y && Math.random() < .5))) { bajas[b + 1] = bajas[b]; b--; } bajas[b + 1] = p; }   // si caen a la vez, sale primero quien iba más abajo
      for (let a = 0; a < nb; a++) { const p = bajas[a]; fuera.push(p); if (V) V.baja(p, n - fuera.length + 1); }
      let v = 0, u = null; for (let i = 0; i < n; i++) if (P[i].vivo) { v++; u = P[i]; }
      if (v <= 1) remata(u);
    }
    function remata(g) {
      fase = 'remate'; tRem = 0; if (!g) g = fuera[fuera.length - 1];
      ganador = g; orden = [g.i, ...fuera.filter(p => p !== g).reverse().map(p => p.i)];
      if (pr) { hecho = true; finOk(orden); return; }
      for (const q of act) { q.e = 0; EST[q.f][q.k] = 0; V.toca(q); } act.length = 0;   // lo que estaba por caerse ya no se cae
      g.ctl.x = g.ctl.z = 0; g.ctl.salta = false; g.buf = 0;
      if (g.vivo && !g.suelo && g.f > 2) { g.suelo = true; g.vy = 0; g.coy = 0; g.oro = true; V.aterriza(g, true); }   // iba directo a la lava: lo salva una losa de oro
      lento = .25; V.gana(g);
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') for (const p of P) if (p.hum && p.vivo) { const e = X.ent.leer(p.i); p.ctl.x = e.x; p.ctl.z = e.y; if (e.ap) p.ctl.salta = true; }
        const prisa = fase === 'juego' && !pr && !X.demo && P.some(p => p.hum) && !P.some(p => p.hum && p.vivo) ? 2 : 1;
        if (prisa > 1 && !apuro) { apuro = true; X.ui.aviso('Avance rápido', '#6b7a8c', 1800); }
        acum += dt * lento * prisa; let k = 0; while (acum >= PASO && k++ < 16 && !hecho) { paso(PASO); acum -= PASO; }
      }
      if (fase === 'remate' && !pr) {
        tRem += dt; if (tRem > .95) lento = 1;
        if (tRem > 3.4 && !podioYa) { podioYa = true; if (X.demo) { hecho = true; finOk(orden); } else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: (i, k) => k ? 'Aguantó ' + Math.round(P[i].tF) + ' s' : P[i].caidas > 1 ? 'Se salvó en el último piso' : 'No tocó la lava' }); }).then(() => { hecho = true; finOk(orden); }); }
      }
      if (V) V.cuadro(dt, dt * lento);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const K = X.K, ui = X.ui, son = X.son, hud = ui.hud(), pon = ui.etiquetas(), ch = MINI.chispas(esc, 520);
      const d = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), vd = new T.Vector3(), v2 = new T.Vector2(1, 1), ejeY = new T.Vector3(0, 1, 0), propios = [], sucias = [], caen = [], tmp = [];
      const ROJO = new T.Color('#ff3b1e'), BLANCO = new T.Color('#ffffff'), CAL = [new T.Color(1.75, .5, .2), new T.Color(1.65, .5, .22), new T.Color(3, 1.1, .6)];
      let W = 1280, Hh = 720, nc = 0, sac = 0, pod = null, tConf = 0, tBra = 0, tBur = 0, tPis = -1, tSue = -1, tFlu = 0, luz = 1, oro = null;
      let sem = 9; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
      estilo(1);
      esc.background = new T.Color('#160b0c'); esc.environment = X.env; esc.fog = new T.Fog('#5a2010', 44, 190);
      const domo = MINI.cielo('#f0984c', '#ffd9a8', '#2c1512'); esc.add(domo);
      const hemi = new T.HemisphereLight('#ffeedd', '#ff5a1e', .95), sol = new T.DirectionalLight('#fff1dc', 2.1);
      sol.position.set(-8, 30, 11); sol.target.position.set(0, -4, 0); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0006; sol.shadow.normalBias = .045; sol.shadow.autoUpdate = false;   // la sombra se rehace un cuadro sí y uno no
      { const sc = sol.shadow.camera; sc.left = sc.bottom = -13.6; sc.right = sc.top = 13.6; sc.near = 8; sc.far = 62; }
      esc.add(hemi, sol, sol.target);

      /* texturas pintadas aquí mismo */
      const anis = Math.min(4, X.renderer.capabilities.getMaxAnisotropy());
      const lienzo = (tam, pinta, lineal) => { const cv = document.createElement('canvas'); cv.width = cv.height = tam; pinta(cv.getContext('2d'), tam); const tx = new T.CanvasTexture(cv); if (!lineal) tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = anis; propios.push(tx); return tx; };
      const sombraOrilla = (c, m, rgb, a) => { for (let k = 0; k < 9; k++) { c.strokeStyle = `rgba(${rgb},${(a * (1 - k / 9) ** 2).toFixed(3)})`; c.lineWidth = m * .015; const o = m * .015 * (k + .5); c.strokeRect(o, o, m - 2 * o, m - 2 * o); } };
      function pintaMadera(c, m) {
        const w = m / 3; c.fillStyle = '#e9b46a'; c.fillRect(0, 0, m, m);
        for (let b = 0; b < 3; b++) {
          c.fillStyle = ['#f0c07a', '#e3a85c', '#f3c787'][b]; c.fillRect(b * w, 0, w, m);
          for (let i = 0; i < 8; i++) { c.strokeStyle = i % 2 ? `rgba(146,88,38,${rr(.12, .3).toFixed(2)})` : `rgba(255,238,196,${rr(.12, .3).toFixed(2)})`; c.lineWidth = rr(1.2, 3.2) * m / 256; const x = b * w + rr(8, w - 8), a = rr(0, 6); c.beginPath(); for (let y = 0; y <= m; y += m / 16) c[y ? 'lineTo' : 'moveTo'](x + Math.sin(y * .035 * 256 / m + a) * 4, y); c.stroke(); }
          for (const y of [m * .12, m * .88]) { c.fillStyle = '#9c5c28'; c.beginPath(); c.arc(b * w + w / 2, y, m * .032, 0, 7); c.fill(); c.fillStyle = 'rgba(255,226,170,.7)'; c.beginPath(); c.arc(b * w + w / 2 - m * .008, y - m * .008, m * .012, 0, 7); c.fill(); }
        }
        c.fillStyle = 'rgba(104,58,22,.7)'; c.fillRect(w - 2, 0, 4, m); c.fillRect(2 * w - 2, 0, 4, m);
        sombraOrilla(c, m, '94,50,18', .55);
      }
      function pintaPiedra(c, m) {
        c.fillStyle = '#d5cdc9'; c.fillRect(0, 0, m, m);
        for (let i = 0; i < 280; i++) { c.fillStyle = i % 3 ? `rgba(108,96,104,${rr(.08, .22).toFixed(2)})` : `rgba(255,255,255,${rr(.15, .42).toFixed(2)})`; c.beginPath(); c.arc(rr(0, m), rr(0, m), rr(.7, 2.8) * m / 256, 0, 7); c.fill(); }
        const o = m * .17; c.lineJoin = 'round'; c.lineWidth = m * .024; c.strokeStyle = 'rgba(92,82,94,.55)'; c.strokeRect(o, o, m - 2 * o, m - 2 * o); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = m * .012; c.strokeRect(o + m * .018, o + m * .018, m - 2 * o - m * .036, m - 2 * o - m * .036);
        c.strokeStyle = 'rgba(92,82,94,.5)'; c.lineWidth = m * .022; c.beginPath(); c.moveTo(m / 2, m * .37); c.lineTo(m * .63, m / 2); c.lineTo(m / 2, m * .63); c.lineTo(m * .37, m / 2); c.closePath(); c.stroke();
        sombraOrilla(c, m, '70,60,76', .5);
      }
      const VETAS = [[[0, .3], [.2, .36], [.42, .28], [.63, .47], [.82, .43], [1, .58]], [[.62, 0], [.55, .2], [.63, .47], [.5, .68], [.38, .8], [.34, 1]], [[.2, .36], [.14, .62], [.2, .82], [.1, 1]]];
      function pintaObsidiana(c, m, brillo) {
        if (brillo) { c.fillStyle = '#000000'; c.fillRect(0, 0, m, m); }
        else {
          const g = c.createLinearGradient(0, 0, m, m); g.addColorStop(0, '#4d3f69'); g.addColorStop(1, '#2c2239'); c.fillStyle = g; c.fillRect(0, 0, m, m); sem = 23;
          for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? `rgba(190,170,255,${rr(.04, .12).toFixed(2)})` : `rgba(10,4,20,${rr(.1, .24).toFixed(2)})`; c.beginPath(); const x = rr(0, m), y = rr(0, m); c.moveTo(x, y); for (let k = 0; k < 3; k++) c.lineTo(x + rr(-.45, .45) * m, y + rr(-.45, .45) * m); c.closePath(); c.fill(); }
          c.strokeStyle = 'rgba(225,210,255,.3)'; c.lineWidth = m * .012; c.beginPath(); c.moveTo(m * .12, m * .2); c.lineTo(m * .34, m * .1); c.moveTo(m * .7, m * .86); c.lineTo(m * .9, m * .74); c.stroke();
          sombraOrilla(c, m, '8,2,16', .6);
        }
        c.lineCap = c.lineJoin = 'round';
        const traza = (ancho, color, luzC) => { c.strokeStyle = color; c.lineWidth = m * ancho; c.shadowColor = luzC || 'transparent'; c.shadowBlur = luzC ? m * .05 : 0; for (const v of VETAS) { c.beginPath(); v.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0] * m, p[1] * m)); c.stroke(); } };
        if (brillo) { traza(.05, '#ff5a14', '#ff5a14'); traza(.018, '#ffd27a'); } else { traza(.06, '#5c1508'); traza(.03, '#ff7a2a'); }
        c.shadowBlur = 0;
      }
      // grietas: cada canal de color es una etapa del desgaste; la orilla de cada raya vale la mitad y el corazón todo
      function pintaGrietas(c, m) {
        c.fillStyle = '#000000'; c.fillRect(0, 0, m, m); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round'; sem = 41;
        const raya = (canal, ancho, pts, amp) => {
          const l = pts.map((p, k) => { const e = k && k < pts.length - 1 ? amp * m : 0; return [p[0] * m + rr(-e, e), p[1] * m + rr(-e, e)]; });
          c.strokeStyle = ['#800000', '#008000', '#000080'][canal];
          for (const w of [1, .36]) { c.lineWidth = m * ancho * w; c.beginPath(); l.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke(); }
        };
        raya(0, .07, [[.04, .3], [.25, .4], [.48, .52], [.72, .56], [.97, .66]], .035);
        raya(1, .064, [[.48, .52], [.54, .3], [.62, .03]], .035); raya(1, .064, [[.25, .4], [.2, .66], [.24, .96]], .035);
        raya(2, .056, [[.72, .56], [.76, .78], [.86, .97]], .03); raya(2, .056, [[.54, .3], [.34, .16], [.3, .03]], .03); raya(2, .05, [[.2, .66], [.03, .74]], 0); raya(2, .056, [[.62, .2], [.8, .26], [.97, .2]], .03); raya(2, .056, [[.48, .52], [.5, .78], [.52, .97]], .03);
        c.globalCompositeOperation = 'source-over';
      }

      /* ---------- losas: una sola malla por piso ---------- */
      // El material de cada piso sabe dos cosas de más: pintar las grietas según el desgaste de cada losa (aD) y abrir una
      // "ventana" redonda alrededor de quien anda en un piso de abajo (ahí solo se dibuja el contorno de las losas).
      const tGr = lienzo(256, pintaGrietas, true);
      const uni = [0, 1, 2].map(() => ({ uV: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, uC: { value: [0, 1, 2, 3].map(k => new T.Color(jug[k] ? jug[k].col : '#ffffff')) }, uS: { value: 1 } }));
      const TROZO = `#include <color_fragment>
        {
          vec3 gr = texture2D(tGr, vMapUv).rgb;
          float g = min(1., gr.r * smoothstep(.0, .05, vD) + gr.g * smoothstep(.3, .37, vD) + gr.b * smoothstep(.63, .7, vD));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .028, .02), smoothstep(.08, .4, g) * .94) * uS;   // la grieta: oscura, con la brasa en el corazón
          float et = step(.001, vD) * .25 + step(.334, vD) * .3 + step(.667, vD) * .45;
          vec2 qb = abs(vMapUv - .5); float bd = max(qb.x, qb.y);
          totalEmissiveRadiance += vec3(1., .32, .05) * (smoothstep(.62, .92, g) * (.5 + 2.2 * vD) + et * uHot + smoothstep(.3, .5, bd) * smoothstep(.62, 1., vD) * .7);
          for (int k = 0; k < 4; k++) {
            if (uV[k].z > .5) {
              float dd = distance(gl_FragCoord.xy, uV[k].xy) / uV[k].z;
              if (dd < 1.) {
                if (dd < .94 && bd < .452) discard;
                float ar = smoothstep(.9, .94, dd);
                diffuseColor.rgb = mix(diffuseColor.rgb, uC[k], ar * .9); totalEmissiveRadiance += uC[k] * ar * .35;
              }
            }
          }
        }`;
      // La madera y la piedra son mates (material sencillo); solo la obsidiana lleva brillo. Y la sombra se lee con 4 muestras
      // en vez de las 16 de fábrica: en una gráfica chica, las losas llenan la pantalla y eso es lo que más pesa.
      const SOMBRA = T.ShaderChunk.shadowmap_pars_fragment.replace('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 pfT = vec2( 1.0 ) / shadowMapSize, pfU = shadowCoord.xy * shadowMapSize - .5, pfF = fract( pfU ); pfU = ( floor( pfU ) + .5 ) * pfT;
			shadow = mix( mix( texture2DCompare( shadowMap, pfU, shadowCoord.z ), texture2DCompare( shadowMap, pfU + vec2( pfT.x, 0. ), shadowCoord.z ), pfF.x ), mix( texture2DCompare( shadowMap, pfU + vec2( 0., pfT.y ), shadowCoord.z ), texture2DCompare( shadowMap, pfU + pfT, shadowCoord.z ), pfF.x ), pfF.y );
		#elif defined( PF_NO )`);
      function matLosa(f, Mat, o, hot) {
        const m = new Mat(Object.assign({ vertexColors: true }, o));
        m.onBeforeCompile = sh => {
          sh.uniforms.tGr = { value: tGr }; sh.uniforms.uV = uni[f].uV; sh.uniforms.uC = uni[f].uC; sh.uniforms.uS = uni[f].uS; sh.uniforms.uHot = { value: hot };
          sh.vertexShader = 'attribute float aD;\nvarying float vD;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvD = aD;');
          sh.fragmentShader = 'uniform sampler2D tGr;\nuniform vec4 uV[4];\nuniform vec3 uC[4];\nuniform float uHot, uS;\nvarying float vD;\n' + sh.fragmentShader.replace('#include <color_fragment>', TROZO).replace('#include <shadowmap_pars_fragment>', SOMBRA);
        };
        propios.push(m); return m;
      }
      const mats = [
        matLosa(0, T.MeshLambertMaterial, { map: lienzo(256, pintaMadera) }, .1),
        matLosa(1, T.MeshLambertMaterial, { map: lienzo(256, pintaPiedra) }, .14),
        matLosa(2, T.MeshStandardMaterial, { map: lienzo(256, c => pintaObsidiana(c, 256, false)), emissiveMap: lienzo(256, c => pintaObsidiana(c, 256, true)), emissive: new T.Color('#ffffff'), emissiveIntensity: 1.1, roughness: .2, metalness: .15, envMapIntensity: 1 }, .85)
      ];
      const gLosa = losaGeo(LADO / 2, GRUESO, .2, .075, 4), aD = [], sucio = [false, false, false]; sem = 77;
      const mallas = pisos.map((l, f) => {
        const g = gLosa.clone(), at = new T.InstancedBufferAttribute(new Float32Array(l.length), 1); at.setUsage(T.DynamicDrawUsage); g.setAttribute('aD', at); aD.push(at);
        const im = new T.InstancedMesh(g, mats[f], l.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(im);
        for (const q of l) { const b = ((q.i + q.j) & 1 ? .9 : 1) * rr(.95, 1.05) * (f === 2 ? 1.2 : 1); q.col = new T.Color(b * rr(.98, 1.02), b, b * rr(.97, 1.03)); }
        return im;
      });
      const HUN = [.045, .1, .165], TIN = [[.07, .2, .46], [.08, .22, .5], [.2, .45, .76]];   // cuánto se hunde y cuánto se pone al rojo en cada etapa
      const hunde = q => { const u = clamp((t - q.t0) / q.dur, 0, .999), et = u * 3 | 0; return HUN[et] - Math.max(0, 1 - (u * 3 - et) * 6) * .05; };   // baja de golpe al entrar en cada etapa
      function ponLosa(q) {
        let x = q.x, y = Y[q.f], z = q.z, rx = 0, rz = 0, s = 1, dn = 0; col.copy(q.col);
        if (q.e === 1) {
          const u = clamp((t - q.t0) / q.dur, 0, .999), et = u * 3 | 0, ue = u * 3 - et, am = .006 + et * .012 + (et === 2 ? ue * .03 : 0);
          y -= hunde(q); x += Math.sin(tv * 53 + q.tem) * am; z += Math.cos(tv * 47 + q.tem * 2) * am;
          if (et === 2) { rx = Math.sin(tv * 33 + q.tem) * .06 * ue; rz = Math.cos(tv * 29 + q.tem) * .06 * ue; }
          col.lerp(CAL[q.f], TIN[q.f][et] * (et === 2 ? .72 + .28 * Math.sin(tv * 30 + q.tem) : 1)); dn = .02 + u * .98;
        } else if (q.e === 2) { y += q.y; rx = q.rx; rz = q.rz; s = q.s; dn = 1; col.lerp(CAL[q.f], TIN[q.f][2]); }
        else if (q.e === 3) s = 0;
        d.position.set(x, y, z); d.rotation.set(rx, q.rot, rz); d.scale.setScalar(s > 1e-3 ? s : 1e-4); d.updateMatrix();
        const m = mallas[q.f]; m.setMatrixAt(q.n, d.matrix); m.setColorAt(q.n, col); aD[q.f].array[q.n] = dn; sucio[q.f] = true;
      }
      pisos.forEach(l => l.forEach(ponLosa));

      /* ---------- lava: costra oscura con grietas que brillan ---------- */
      const tRu = ruidoTex(256, 16); propios.push(tRu);
      const lm = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, tN: { value: tRu }, c0: { value: new T.Color('#3d0e08') }, c1: { value: new T.Color('#ff5212') }, c2: { value: new T.Color('#ffd65a') } },
        vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform sampler2D tN; uniform float t; uniform vec3 c0, c1, c2; varying vec2 vP;
          void main(){
            float r = length(vP), a = t * .025; vec2 p = mat2(cos(a), -sin(a), sin(a), cos(a)) * vP * .010625;
            vec2 q = vec2(texture2D(tN, p + vec2(0., t * .00375)).r, texture2D(tN, p + vec2(.256, .61 - t * .0031)).g);
            float f = texture2D(tN, p * 1.6 + q * .11875).r, g = abs(f - .5) * 2.;
            float cal = smoothstep(9., 20., r);   // junto a la pared hierve; debajo de la torre hay más costra, para que las losas resalten
            vec3 c = mix(c1, c0 * (.7 + .6 * texture2D(tN, p * 3.3).g), smoothstep(.04, mix(.24, .44, cal), g));
            c = mix(c, c2 * 1.25, smoothstep(mix(.065, .13, cal), .0, g) * (.75 + .25 * sin(t * 1.7 + f * 24.)));
            c += c1 * .22 * smoothstep(13., 21., r);
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      const lava = new T.Mesh(new T.CircleGeometry(25, 64).rotateX(-PI / 2), lm); lava.position.y = LAVA; esc.add(lava);

      /* ---------- el cráter por dentro ---------- */
      const PERF = [[LAVA - 2.5, 21.5], [LAVA + 1, 22], [-6, 23.2], [0, 24], [6, 23.4], [11, 21.2], [16, 17.6], [20.5, 13.5]];
      const radio = y => { for (let k = 1; k < PERF.length; k++) if (y <= PERF[k][0]) { const a = PERF[k - 1], b = PERF[k]; return a[1] + (b[1] - a[1]) * clamp((y - a[0]) / (b[0] - a[0]), 0, 1); } return PERF[PERF.length - 1][1]; };
      const BRASA = new T.Color(2.7, .62, .14), FRIO = new T.Color('#8d7a8c'), cA = new T.Color(), cB = new T.Color();
      const piedra = (c, x, y, z, base) => {   // color de roca según la altura: al rojo cerca de la lava, fría hacia la boca
        const k = clamp((y - LAVA) / 6.5, 0, 1), nz = KIT.noise(x * .21, y * .5, z * .21);
        c.set(base || ROCA[(Math.floor(y * .55 + nz * 1.6) % 4 + 4) % 4]); c.lerp(FRIO, clamp((y - 5) / 13, 0, 1) * .75);
        if (y < 7 && Math.abs(KIT.noise(x * .16 + 7, y * .12, z * .16)) < .035) c.lerp(BRASA, .55 * (1 - k * .5));   // vetas de lava en la pared
        const kb = 1 - clamp((y - LAVA) / 3.4, 0, 1); c.lerp(BRASA, kb * kb * kb * .6);
      };
      {
        const pts = []; for (let k = 0; k <= 24; k++) { const y = LAVA - 2.5 + k / 24 * (20.5 - LAVA + 2.5); pts.push(new T.Vector2(radio(y), y)); }
        const g = KIT.wobble(new T.LatheGeometry(pts, 84), .75, .15, 3); g.computeVertexNormals();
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
        for (let i = 0; i < 44; i++) { const a = i / 44 * PI * 2 + rr(-.05, .05), r = rr(19.6, 21.8); roca(Math.sin(a) * r, LAVA + rr(-.3, 1), Math.cos(a) * r, rr(1.3, 2.9)); }          // la orilla de la lava
        for (let i = 0; i < 30; i++) { const a = rr(0, PI * 2), y = rr(-8, 12), r = radio(y) + rr(-.3, .6); roca(Math.sin(a) * r, y, Math.cos(a) * r, rr(1.4, 2.7)); }                      // salientes de la pared
        for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + rr(-.25, .25), r = rr(14.5, 18.2); roca(Math.sin(a) * r, LAVA + rr(-.5, .1), Math.cos(a) * r, rr(.8, 1.7)); }             // islotes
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
      const CASC = [PI - .95, PI - .28, PI + .5, PI + 1.2, 1.15, -1.55];
      {
        const pos = [], uvs = [], idx = []; sem = 13;
        for (const a of CASC) {
          const y0 = rr(4.5, 9), m = 14, k0 = pos.length / 3, w0 = rr(.55, .9), sx = Math.sin(a), sz = Math.cos(a);
          for (let k = 0; k <= m; k++) { const u = k / m, y = y0 + (LAVA - .2 - y0) * u, r = radio(y) - 1.05 - .5 * Math.sin(u * PI), w = w0 * (1 + u * .9) + Math.sin(u * 9 + a) * .08; for (const s of [-1, 1]) { pos.push(sx * r + sz * s * w, y, sz * r - sx * s * w); uvs.push((s + 1) / 2, u * (y0 - LAVA) / 9); } if (k) { const q = k0 + k * 2; idx.push(q - 2, q, q - 1, q - 1, q, q + 1); } }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
        const m = new T.Mesh(g, cm); m.material.side = T.DoubleSide; esc.add(m);
      }
      // resplandor: un aro sobre la lava junto a la pared y un velo de calor que sube
      const gm = new T.MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending, fog: false });
      { const r = new T.Mesh(new T.RingGeometry(17.5, 22.5, 72).rotateX(-PI / 2), gm); r.position.y = LAVA + .04; esc.add(r); }
      const vm = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide, uniforms: { t: { value: 0 }, tN: { value: tRu } },
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform sampler2D tN; uniform float t; varying vec2 vU;
          void main(){ float f = texture2D(tN, vec2(vU.x * 2., vU.y * .19 - t * .022)).r * texture2D(tN, vec2(vU.x + .2, vU.y * .125 - t * .0125)).g * 1.3, k = (1. - vU.y) * (1. - vU.y); gl_FragColor = vec4(vec3(1., .42, .1) * (k * .34 + f * k * .8), 1.); }`
      });
      { const v = new T.Mesh(new T.CylinderGeometry(21.2, 20.6, 13, 48, 1, true), vm); v.position.y = LAVA + 6.5; esc.add(v); }
      // humo en la boca del volcán
      const humo = new T.Group(); esc.add(humo);
      {
        const bola = geo(new T.SphereGeometry(1, 9, 7)), l = []; sem = 3;
        for (let i = 0; i < 13; i++) { const a = PI + rr(-1.3, 1.3), r = rr(8, 16), x = Math.sin(a) * r, y = rr(22, 29), z = Math.cos(a) * r, s = rr(1.8, 3.6), c = ['#6f5560', '#8b6f72', '#5a444f'][i % 3]; for (const [dx, dy, dz, k] of [[0, 0, 0, 1], [1.1, -.15, .1, .76], [-1.05, -.1, -.1, .72], [.4, .36, -.25, .66], [-.5, .3, .25, .6]]) l.push(pz(bola, c, x + dx * s, y + dy * s, z + dz * s, 0, 0, 0, k * s * 1.15, k * s * .8, k * s)); }
        const hm = new T.MeshLambertMaterial({ vertexColors: true, fog: false }); propios.push(hm); humo.add(new T.Mesh(funde(l), hm));
      }

      /* ---------- la torre: barandales, postes y las cadenas que la sostienen ---------- */
      {
        const caja = geo(new T.BoxGeometry(1, 1, 1)), cil = geo(new T.CylinderGeometry(1, 1, 1, 16)), bola = geo(new T.SphereGeometry(1, 14, 10)), esl = geo(new T.TorusGeometry(.44, .12, 6, 12)), l = [];
        const BARC = ['#8b5a33', '#77717f', '#33283f'], TOPE = ['#a9713f', '#948e9c', '#4a3b5c'];
        for (let f = 0; f < 3; f++) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
          if (!hay(0, i, j)) continue;
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (hay(0, i + dx, j + dz)) continue;
            const x = i * D + dx * (D / 2 + .1), z = j * D + dz * (D / 2 + .1), e = pz(caja, null, x, Y[f] + .02, z, 0, 0, 0, dx ? .22 : D + .42, .4, dx ? D + .42 : .22);
            e.cf = (c, px, py) => c.set(py > Y[f] + .15 ? TOPE[f] : BARC[f]); l.push(e);
          }
        }
        const PP = 6.42 * D, yA = 2.3, yB = Y[2] - 1.5;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const x = sx * PP, z = sz * PP;
          l.push(pz(cil, '#4c4353', x, (yA + yB) / 2, z, 0, 0, 0, .4, yA - yB, .4), pz(bola, '#e8b84a', x, yA + .1, z, 0, 0, 0, .52), pz(bola, '#e8b84a', x, yB - .05, z, 0, 0, 0, .5, .7, .5));
          for (let f = 0; f < 3; f++) l.push(pz(cil, '#e8b84a', x, Y[f] + .02, z, 0, 0, 0, .54, .5, .54), pz(cil, '#3a3240', x, Y[f] - .55, z, 0, 0, 0, .47, .14, .47));
          // la cadena sube hacia la pared
          const ax = x, ay = yA + .5, az = z, bx = sx * 15.5, by = 21, bz = sz * 14.5, largo = Math.hypot(bx - ax, by - ay, bz - az), m = Math.floor(largo / .74);
          vd.set(bx - ax, by - ay, bz - az).normalize();
          for (let k = 0; k < m; k++) { const u = (k + .5) / m; d.position.set(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u); d.quaternion.setFromUnitVectors(ejeY, vd); d.rotateY(k % 2 ? PI / 2 : 0); d.scale.set(1, 1.2, 1); d.updateMatrix(); l.push({ g: esl, c: k % 2 ? '#5d5564' : '#6c6473', m: d.matrix.clone() }); }
          d.quaternion.identity(); d.rotation.set(0, 0, 0);
        }
        const tm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .15, envMapIntensity: .5 }); propios.push(tm);
        esc.add(new T.Mesh(funde(l), tm));
      }
      tmp.forEach(g => g.dispose()); tmp.length = 0;

      /* ---------- jugadores ---------- */
      const gAro = new T.RingGeometry(.4, .56, 36).rotateX(-PI / 2), gSom = new T.CircleGeometry(.4, 24).rotateX(-PI / 2), gLen = new T.RingGeometry(.945, 1, 64);
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), porta = new T.Group(), fig = X.figura(p.j);
        fig.scale.setScalar(FIGS); porta.add(fig); giro.add(porta); giro.rotation.y = p.mira; g.add(giro); g.position.set(p.x, p.y, p.z); esc.add(g);
        const am = new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: .92, depthWrite: false, fog: false }), aro = new T.Mesh(gAro, am); aro.renderOrder = 2; esc.add(aro);
        const sm = new T.MeshBasicMaterial({ color: '#190a06', transparent: true, opacity: .3, depthWrite: false }), som = new T.Mesh(gSom, sm); som.renderOrder = 1; som.visible = false; esc.add(som);
        const lmt = new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }), len = new T.Mesh(gLen, lmt); len.renderOrder = 6; len.visible = false; esc.add(len);
        const F = fig.fig || {};
        return { g, giro, porta, fig, aro, am, som, sm, len, lmt, oc: 0, cj: new T.Color(p.j.col), arms: F.arms || [], legs: F.legs || [], yaw: p.mira, gesto: '', sq: 0, vsq: 0, kj: 0, tum: 0, pol: 0, iris: [0, 0, 0], fin: null, fh: -2 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      // fichas de arriba: se les agrega en qué piso va cada quien
      const fichas = [...X.dom.querySelectorAll('.mn-hud .mn-chip')].map(c => { c.classList.add('pf-chip'); const pp = MINI.el('span', 'pf-pisos', null, c), is = [0, 1, 2].map(() => MINI.el('i', null, null, pp)); return { c, is, tx: MINI.el('span', 'pf-txt', '', c) }; });
      function hudPiso(i, f) {
        const o = PV[i], h = fichas[i]; if (o.fh === f) return; const antes = o.fh; o.fh = f; if (!h) return;
        h.is.forEach((e, k) => { e.className = k === f ? 'pf-on' : k < f ? 'pf-ya' : ''; }); h.tx.textContent = f > 2 ? '¡Lava!' : 'Piso ' + (3 - f); h.c.classList.toggle('pf-lava', f > 2);
        if (antes >= 0 && f > antes) { h.c.classList.remove('pf-baja'); void h.c.offsetWidth; h.c.classList.add('pf-baja'); }
      }
      { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = true; }

      /* ---------- cámara ---------- */
      // En la presentación mira la torre de lado, desde dentro del cráter; al jugar encuadra, desde arriba, a los que siguen vivos.
      const FOV = cam.fov, cm0 = { az: .7, el: 0, d: 18, x: 0, y: 0, z: 0, fov: FOV }, co = {}, PXs = new Float32Array(16), PUs = new Float32Array(16), PBs = new Float32Array(16);
      function encuadra() {
        const tf = Math.tan(FOV * PI / 360), se = Math.sin(EL), ce = Math.cos(EL), A = (R + .5) * D + .25;
        const tT = tf * (Hh < 560 ? .68 : .79), tB = tf * .93, tX = tf * cam.aspect * .95; let np = 0, dX = 0, dY = 0, lo = -14, hi = 14;
        // la caja que encierra a los vivos, con margen para ver por dónde seguir
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, f0 = 2, f1 = 0, k = 0;
        for (let i = 0; i < n; i++) { const p = P[i]; if (!p.vivo) continue; const f = Math.min(p.f, 2); if (f < f0) f0 = f; if (f > f1) f1 = f; if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.z < z0) z0 = p.z; if (p.z > z1) z1 = p.z; k++; }
        if (!k) { x0 = z0 = -A; x1 = z1 = A; f0 = f1 = 2; }
        let cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = Math.max((x1 - x0) / 2 + 4.7, 7), hz = Math.max((z1 - z0) / 2 + 4.3, 5.4);
        if (hx >= A) { cx = 0; hx = A; } else cx = clamp(cx, hx - A, A - hx);
        if (hz >= A) { cz = 0; hz = A; } else cz = clamp(cz, hz - A, A - hz);
        const ym = (Y[f0] + Y[f1]) / 2, pt = (x, y, z) => { PXs[np] = x; PUs[np] = (y - ym) * ce - z * se; PBs[np++] = (y - ym) * se + z * ce; };
        for (let f = f0; f <= f1; f++) { pt(-hx, Y[f], -hz); pt(hx, Y[f], -hz); pt(-hx, Y[f], hz); pt(hx, Y[f], hz); }
        pt(-hx, Y[f0] + 2.9, -hz); pt(hx, Y[f0] + 2.9, -hz);
        for (let i = 0; i < np; i++) dX = Math.max(dX, PBs[i] + Math.abs(PXs[i]) / tX);
        for (let it = 0; it < 18; it++) { const s = (lo + hi) / 2; let a = -1e9, b = -1e9; for (let i = 0; i < np; i++) { a = Math.max(a, PBs[i] + (PUs[i] - s) / tT); b = Math.max(b, PBs[i] + (s - PUs[i]) / tB); } dY = Math.max(a, b); if (a > b) lo = s; else hi = s; }
        const s = (lo + hi) / 2; cm0.d = Math.max(dX, dY); cm0.x = cx; cm0.y = ym + s * ce; cm0.z = cz - s * se; cm0.az = 0; cm0.el = EL; cm0.fov = FOV;
      }
      function camIntro() {
        const yc = 1.7 + .7 * Math.sin(tv * .31), yl = -3.5, rc = 17.5;   // se mece frente a una cara de la torre: se ven los tres pisos, uno sobre otro
        cm0.az = .46 * Math.sin(tv * .21 + .5); cm0.x = cm0.z = 0; cm0.y = yl; cm0.el = Math.atan2(yc - yl, rc); cm0.d = Math.hypot(yc - yl, rc); cm0.fov = clamp(2 * Math.atan(.84 / cam.aspect) * 180 / PI, 50, 84);
      }
      function camara(dt) {
        if (fase === 'podio') return; let vel = 1.9, velD = 1.9;
        if (fase === 'intro') { camIntro(); vel = velD = 6; }
        else if (fase === 'remate' && tRem > .95 && ganador && ganador.vivo) { cm0.az = 0; cm0.el = .62; cm0.fov = FOV; cm0.x = ganador.x; cm0.y = ganador.y + 1.2; cm0.z = ganador.z; cm0.d = Math.max(13, 9.5 / Math.min(cam.aspect, 1.4)); vel = velD = 3.2; }
        else { encuadra(); if (fase === 'cuenta') { vel = 4.4; velD = 2.1; } }
        const k = 1 - Math.exp(-dt * vel), kd = 1 - Math.exp(-dt * velD);
        co.el += (cm0.el - co.el) * k; co.fov += (cm0.fov - co.fov) * k; co.az += angdif(co.az, cm0.az) * k;
        co.d += (cm0.d - co.d) * kd; co.x += (cm0.x - co.x) * kd; co.y += (cm0.y - co.y) * kd; co.z += (cm0.z - co.z) * kd;
        pose();
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        if (Math.abs(cam.fov - co.fov) > .01) { cam.fov = co.fov; cam.updateProjectionMatrix(); }
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .5; cam.position.y += (Math.random() - .5) * sac * .5; }
        cam.lookAt(co.x, co.y, co.z); cam.updateMatrixWorld(); domo.position.copy(cam.position);
      }
      if (fase === 'intro') camIntro(); else encuadra();
      Object.assign(co, cm0); pose();

      /* quien toca la lava pega un brinco echando humo y se hunde */
      function quemando(o, p, dt, dj) {
        const q = o.fin; q.t += dj; q.vy -= 30 * dj; q.y += q.vy * dj; o.g.position.set(p.x, q.y, p.z); o.giro.rotation.y += dj * 13; o.porta.rotation.x = Math.sin(q.t * 9) * .4;
        o.fig.anim(tv, 'cae'); gesto(o, 'wow'); o.sq += (0 - o.sq) * Math.min(1, dt * 10); o.porta.scale.set(1 - o.sq * .5, 1 + o.sq, 1 - o.sq * .5);
        q.h -= dj; if (q.h <= 0) { q.h = .035; ch.emite(p.x, q.y + .3, p.z, { n: 2, col: ['#4a3b3f', '#7a6a6c', '#ff8a2a', '#ffd95a'], vel: .7, arriba: .6, tam: .2, vida: .55, g: -2 }); }
        if (q.vy < 0 && q.y < LAVA - .5) { o.fin = null; o.g.visible = false; ch.emite(p.x, LAVA + .2, p.z, { n: 12, col: ['#ffd95a', '#ff7a1f', '#ff5a14'], vel: 2.4, arriba: 5, tam: .24, vida: .8 }); son.ruido(.25, 900, 200, .1, .7); }
      }

      function cuadro(dt, dj) {
        lm.uniforms.t.value = cm.uniforms.t.value = vm.uniforms.t.value = tv; sac = Math.max(0, sac - dt * 2.8); if ((nc++ & 1) === 0) sol.shadow.needsUpdate = true;
        // la lava no alumbra parejo
        tFlu -= dt; if (tFlu <= 0) { tFlu = .07 + Math.random() * .1; luz = .9 + Math.random() * .2; }
        hemi.intensity += (.95 * luz - hemi.intensity) * Math.min(1, dt * 9); gm.opacity = .22 + .1 * luz + .04 * Math.sin(tv * 2.3); mats[2].emissiveIntensity = 1 + .35 * Math.sin(tv * 2.6) + (luz - 1);
        humo.position.y = Math.sin(tv * .3) * .4;
        // losas que tiemblan y losas que caen
        for (let k = 0; k < act.length; k++) ponLosa(act[k]);
        for (let k = caen.length - 1; k >= 0; k--) {
          const q = caen[k]; q.tc += dj; q.vy -= 28 * dj; q.y += q.vy * dj; q.rx += q.wx * dj; q.rz += q.wz * dj;
          if (q.f < 2) { const u = clamp((q.tc - .1) / .42, 0, 1); q.s = 1 - u * u; if (u >= 1) q.e = 3; }
          else if (Y[2] + q.y < LAVA + .1) { q.e = 3; ch.emite(q.x, LAVA + .15, q.z, { n: 4, col: ['#ffd95a', '#ff7a1f', '#ff5a14'], vel: 1.6, arriba: 4, tam: .18, vida: .6 }); }
          ponLosa(q); if (q.e === 3) { caen[k] = caen[caen.length - 1]; caen.pop(); }
        }
        if (sucias.length) { for (const q of sucias) ponLosa(q); sucias.length = 0; }
        for (let f = 0; f < 3; f++) if (sucio[f]) { sucio[f] = false; const m = mallas[f]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; aD[f].needsUpdate = true; }
        // brasas que suben y burbujas que revientan
        tBra -= dt; if (tBra <= 0) { tBra = .06; const a = Math.random() * PI * 2, r = 2 + Math.random() * 19; ch.emite(Math.sin(a) * r, LAVA + .2, Math.cos(a) * r, { n: 1, col: ['#ffd95a', '#ff9a3a', '#ff6a1c'], vel: .5, arriba: 2.4, tam: .085, vida: 3, g: -1.3 }); }
        tBur -= dt; if (tBur <= 0) { tBur = .22 + Math.random() * .2; const a = Math.random() * PI * 2, r = 10 + Math.random() * 10; ch.emite(Math.sin(a) * r, LAVA + .1, Math.cos(a) * r, { n: 4, col: ['#ffd95a', '#ff8a2a', '#ffb347'], vel: 1, arriba: 3.2, tam: .17, vida: .7, g: 9 }); if (Math.random() < .3) { const c = CASC[Math.floor(Math.random() * CASC.length)], rc = radio(LAVA) - 1.6; ch.emite(Math.sin(c) * rc, LAVA + .2, Math.cos(c) * rc, { n: 6, col: ['#ffe08a', '#ff8a2a'], vel: 1.8, arriba: 4, tam: .2, vida: .7, rx: 1.2 }); } }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        camara(dt);
        X.renderer.getDrawingBufferSize(v2); cam.getWorldDirection(vd);
        const tf = Math.tan(cam.fov * PI / 360), seVe = fase === 'juego' || fase === 'remate' || fase === 'cuenta';
        for (let i = 0; i < n; i++) {
          const p = P[i], o = PV[i]; let yv = p.y;
          if (o.fin) { quemando(o, p, dt, dj); yv = o.fin ? o.fin.y : LAVA; }
          else if (o.g.visible) {
            const sp = Math.hypot(p.vx, p.vz), im = Math.hypot(p.ctl.x, p.ctl.z), gana = fase === 'remate' && p === ganador && tRem > .95 && p.suelo;
            if (p.suelo && p.f < 3 && !p.oro) { const q = LO[p.f][Math.round(p.x / D) + R + (Math.round(p.z / D) + R) * NG]; if (q && q.e === 1) yv -= hunde(q); }   // si su losa se hunde, se hunde con ella
            o.g.position.set(p.x, yv, p.z);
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
            if (p.suelo && sp > 2.6 && fase === 'juego') { o.pol -= dt; if (o.pol <= 0) { o.pol = .15; ch.emite(p.x - Math.sin(o.yaw) * .25, yv + .08, p.z - Math.cos(o.yaw) * .25, { n: 1, col: MIGA[Math.min(p.f, 2)], vel: .5, arriba: .9, tam: .1, vida: .32, g: 3 }); } }
            // el aro de color: bajo los pies o, en el aire, donde va a caer (rojo si abajo solo hay lava)
            if (p.suelo) { o.aro.position.set(p.x, yv + .04, p.z); o.aro.scale.setScalar(1 + .04 * Math.sin(tv * 6 + i)); o.am.color.copy(o.cj); o.am.opacity = .92; o.som.visible = false; }
            else {
              let fy = LAVA + .07, enLava = true; for (let f = p.f; f < 3; f++) if (apoyo(f, p.x, p.z, false)) { fy = Y[f] + .05; enLava = false; break; }
              o.aro.position.set(p.x, fy, p.z); o.som.position.set(p.x, fy - .01, p.z); o.som.visible = !enLava; const al = clamp((yv - fy) / 4, 0, 1); o.som.scale.setScalar(1.25 - al * .5); o.sm.opacity = .34 - al * .14;
              if (enLava) { o.aro.scale.setScalar(1.7 + .3 * Math.sin(tv * 18)); o.am.color.copy(Math.sin(tv * 22) > 0 ? ROJO : BLANCO); o.am.opacity = .95; } else { o.aro.scale.setScalar(.84 + .1 * Math.sin(tv * 15)); o.am.color.copy(o.cj); o.am.opacity = .95; }
            }
            o.aro.visible = seVe;
            const s = MINI.aPantalla(p.x, yv + 2.5, p.z, cam, W, Hh); pon(i, s[0], s[1], seVe && s[2]);
            hudPiso(i, p.f);
          }
          // ventanas: los pisos de arriba se abren alrededor de quien anda abajo
          const visible = o.g.visible && seVe && !o.fin; v3.set(p.x, yv + 1, p.z); const dist = Math.max(1, (v3.x - cam.position.x) * vd.x + (v3.y - cam.position.y) * vd.y + (v3.z - cam.position.z) * vd.z), ppu = v2.y / (2 * tf * dist); v3.project(cam);
          let tapa = 0, im = 0;
          for (let f = 0; f < 3; f++) {
            const abajo = visible && yv < Y[f] - .7;
            if (abajo && !tapa) {   // ¿de veras hay losas de ese piso entre la cámara y el jugador?
              const cp = cam.position, s = (Y[f] - cp.y) / (yv + 1 - cp.y), ci = Math.round((cp.x + (p.x - cp.x) * s) / D) + R, cj = Math.round((cp.z + (p.z - cp.z) * s) / D) + R;
              for (let b = -1; b < 2 && !tapa; b++) for (let a = -1; a < 2; a++) { const i2 = ci + a, j2 = cj + b; if (i2 >= 0 && i2 < NG && j2 >= 0 && j2 < NG && EST[f][i2 + j2 * NG] < 2) { tapa = 1; break; } }
            }
            o.iris[f] += ((abajo ? 1 : 0) - o.iris[f]) * Math.min(1, dt * 9); if (o.iris[f] > im) im = o.iris[f];
            uni[f].uV.value[i].set((v3.x * .5 + .5) * v2.x, (v3.y * .5 + .5) * v2.y, o.iris[f] > .04 ? RVEN * ppu * o.iris[f] : 0, 0);
          }
          o.oc += (tapa - o.oc) * Math.min(1, dt * 10);
          if (o.oc > .03 && im > .04) { o.len.visible = true; o.len.position.set(p.x, yv + 1, p.z); o.len.quaternion.copy(cam.quaternion); o.len.scale.setScalar(RVEN * im); o.lmt.opacity = o.oc * .95; } else o.len.visible = false;
        }
        // los pisos de más abajo que el primero donde hay alguien se ven un poco apagados
        { let ft = 2; for (let i = 0; i < n; i++) if (P[i].vivo && P[i].f < ft) ft = P[i].f; for (let f = 0; f < 3; f++) uni[f].uS.value += ((f > ft ? .68 : 1) - uni[f].uS.value) * Math.min(1, dt * 4); }
        if (oro) { oro.scale.setScalar(Math.min(1.25, oro.scale.x + dt * 9)); oro.rotation.y += dt * .8; }
        if (fase === 'remate' && tRem > .95 && ganador && ganador.vivo) { tConf -= dt; if (tConf <= 0) { tConf = .08; ch.emite(ganador.x, ganador.y + 5.4, ganador.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.2, arriba: 1.5, tam: .11, vida: 2, g: 5, plano: true, rx: 3.4 }); } }
        ch.tick(dt);
      }

      /* ---------- podio: en lo alto de la torre, sobre montones de losas ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g);
        hud.quita(); for (let i = 0; i < n; i++) { pon(i, 0, 0, false); const o = PV[i]; o.aro.visible = o.som.visible = o.len.visible = o.g.visible = false; o.fin = null; }
        for (const u of uni) { u.uS.value = 1; for (const w of u.uV.value) w.z = 0; }
        mallas[0].visible = false; if (oro) oro.visible = false;
        const base = K.cyl(5.3, 5.6, .5, '#77717f', { raw: true }); base.position.y = -.27; base.receiveShadow = true; const filo = K.torus(5.32, .11, '#ffc93d'); filo.rotation.x = PI / 2; filo.position.y = -.02; pod.g.add(base, filo);
        for (let k = 0; k < 4; k++) { const b = K.cyl(.15, .15, 6.3, '#4c4353', { raw: true }); b.rotation.set(PI / 2, 0, 0); const g = new T.Group(); g.rotation.y = PI / 4 + k * PI / 2; b.position.set(0, -.3, 8.6); g.add(b); pod.g.add(g); }
        const gP = gLosa.clone(), xs = [[-1.35, 1.35], [0, -2.7, 2.7], [-1.35, -4.05, 1.35, 4.05]][ord.length - 2] || [0], S = 1.75, hL = GRUESO * S, monton = [[2, 1, 0], [2, 1], [2], []], pc = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'], tc = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.5;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], l = monton[Math.min(k, 3)]; let h = 0;
          l.forEach((f, u) => { const m = new T.Mesh(gP, mats[f]); m.scale.setScalar(S); h += hL; m.position.set(x, h, 0); m.rotation.y = (u % 2) * PI / 2; m.castShadow = m.receiveShadow = true; pod.g.add(m); });
          if (!l.length) { const m = new T.Mesh(gP, mats[0]); m.scale.setScalar(S); m.position.set(x, hL * .62, 0); m.rotation.set(.09, .3, -.11); m.castShadow = m.receiveShadow = true; pod.g.add(m); h = hL * .58; }
          const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d'); c2.fillStyle = pc[Math.min(k, 3)]; c2.beginPath(); c2.arc(64, 64, 62, 0, PI * 2); c2.fill(); c2.fillStyle = '#ffffff'; c2.beginPath(); c2.arc(64, 64, 50, 0, PI * 2); c2.fill(); c2.fillStyle = tc[Math.min(k, 3)]; c2.font = '600 78px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(k + 1), 64, 70);
          const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; propios.push(tx);
          const pl = new T.Mesh(new T.CircleGeometry(.25, 28), new T.MeshBasicMaterial({ map: tx })); pl.position.set(x, Math.max(h - hL / 2, .3), LADO * S / 2 + .03); if (!l.length) pl.position.set(x, .3, LADO * S / 2 + .25); pod.g.add(pl);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.1); o.fig.position.set(x, h, .12); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; co.el = .1; co.z = 0; co.fov = FOV; sac = 0; encPodio();
      }
      /* el podio se centra en lo que deja libre el panel de resultados (a la derecha; abajo si la pantalla es alta) */
      let libre = .58, tLib = .5;
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(FOV * PI / 360);
        if (asp <= 1.25) { co.x = 0; co.d = Math.max(11, (pod.ancho + .5) / (tf * asp), 2.7 / (tf * libre)); co.y = 2 - (1 - libre) * tf * co.d; pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(11, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 2.5; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 13, 8, (Math.random() - .5) * 3 - .5, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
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

      const pisa = f => { if (tv - tPis < .055) return; tPis = tv; if (f === 0) son.tono(430 + Math.random() * 60, 250, .06, 'triangle', .05); else if (f === 1) son.ruido(.05, 2300, 900, .05, 1.4); else son.tono(1500 + Math.random() * 300, 1050, .07, 'sine', .04); };
      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); },
        toca(q) { sucias.push(q); },
        gasta(q, pisada) { if (pisada) { pisa(q.f); ch.emite(q.x, Y[q.f] + .1, q.z, { n: 2, col: MIGA[q.f], vel: 1.3, arriba: 2, tam: .09, vida: .4 }); } },
        sueltaLosa(q) {
          q.y = -HUN[2]; q.vy = -.8; q.tc = 0; q.rx = q.rz = 0; q.wx = (Math.random() - .5) * 9; q.wz = (Math.random() - .5) * 9; q.s = 1; caen.push(q);
          ch.emite(q.x, Y[q.f] - .15, q.z, { n: 2, col: MIGA[q.f], vel: 1.5, arriba: 1.4, tam: .12, vida: .5 });
          if (tv - tSue > .07) { tSue = tv; son.tono(170 - q.f * 25, 60, .2, 'sine', .07); son.ruido(.09, 600, 200, .04, .9); }
        },
        tiembla(f) { let hayAlguien = false; for (const p of P) if (p.vivo && p.f === f) hayAlguien = true; if (!hayAlguien) return; ui.aviso('¡El volcán tiembla!', '#e2501c', 1700); son.ruido(.9, 120, 60, .22, .5); son.tono(70, 45, .8, 'sawtooth', .06); sac = Math.max(sac, .45); },
        derrumbe(f, k) { if (k > 6) { son.ruido(1.1, 300, 70, .16, .5); sac = Math.max(sac, .3); } },
        salta(p) { const o = PV[p.i]; o.vsq += 5.5; son.tono(360, 640, .13, 'sine', .07); ch.emite(p.x, p.y + .1, p.z, { n: 4, col: ['#ffffff', p.j.col], vel: 1.4, arriba: .8, tam: .1, vida: .3, g: 4 }); },
        aterriza(p, fuerte) {
          const o = PV[p.i]; o.vsq -= fuerte ? 9.5 : 5; o.tum = 0;
          if (p.oro && !oro) { oro = new T.Mesh(gLosa.clone(), K.mat('#ffc93d', { gloss: 1 })); oro.position.set(p.x, p.y - .005, p.z); oro.scale.setScalar(.05); oro.castShadow = oro.receiveShadow = true; esc.add(oro); ch.emite(p.x, p.y + .2, p.z, { n: 18, col: ['#ffc93d', '#fff3c9', '#ffffff'], vel: 3, arriba: 3.4, tam: .13, vida: .7 }); son.notas([784, 1047, 1319], .07, 'triangle', .1); }
          if (fuerte) { son.tono(150, 70, .22, 'sine', .16); son.ruido(.12, 900, 250, .1, .8); son.tono(300, 520, .16, 'triangle', .07, .08); ch.emite(p.x, p.y + .15, p.z, { n: 10, col: ['#ffffff', '#fff0cf', p.j.col], vel: 2.6, arriba: 1.8, tam: .12, vida: .45, g: 6 }); sac = Math.max(sac, .16); }
          else { son.tono(190, 110, .08, 'sine', .07); ch.emite(p.x, p.y + .1, p.z, { n: 3, col: MIGA[Math.min(p.f, 2)], vel: 1.2, arriba: .9, tam: .09, vida: .3, g: 5 }); }
        },
        pasa(p) { if (p.f > 2) son.tono(1100, 240, .7, 'sine', .12); else son.tono(820, 380, .42, 'sine', .09); },
        choque(A, B, fz) { son.tono(240, 150, .07, 'triangle', .06); PV[A.i].vsq -= 2.5; PV[B.i].vsq -= 2.5; ch.emite((A.x + B.x) / 2, A.y + 1, (A.z + B.z) / 2, { n: 4, col: ['#ffffff', A.j.col, B.j.col], vel: 1.8, arriba: 1.6, tam: .09, vida: .35 }); },
        baja(p, lugar) {
          const o = PV[p.i]; o.fin = { t: 0, y: LAVA + .15, vy: 12.5, h: 0 }; o.aro.visible = o.som.visible = false; pon(p.i, 0, 0, false); hud.fuera(p.i, lugar); hudPiso(p.i, 3);
          if (fuera.length < n - 1) ui.aviso('¡' + p.j.n + ' cayó a la lava!', p.j.col, 1500);
          ch.emite(p.x, LAVA + .2, p.z, { n: 34, col: ['#ffd95a', '#ff7a1f', '#ff5a14', '#ffb347'], vel: 4.4, arriba: 10, tam: .32, vida: 1.1 });
          ch.emite(p.x, LAVA + .5, p.z, { n: 16, col: ['#fff3e6', '#e9d8cf', '#cdbdb8'], vel: 1.5, arriba: 3.2, tam: .3, vida: 1.4, g: -1.2, rx: .5 });
          son.ruido(.5, 1300, 140, .22, .6); son.ruido(.7, 5200, 2600, .08, 1.2, .08); son.tono(210, 55, .45, 'sine', .16); son.tono(520, 880, .16, 'square', .04, .1); sac = Math.max(sac, .8);
        },
        gana(g) { son.notas([523, 659, 784], .1, 'triangle', .13); ui.aviso('¡' + g.j.n + ' aguantó hasta el final!', g.j.col, 2600); },
        muestraHud() { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = false; },
        cierra() { ch.cierra(); MINI.suelta(esc); propios.forEach(x => x.dispose()); gAro.dispose(); gSom.dispose(); gLen.dispose(); gLosa.dispose(); estilo(-1); }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) X.ui.intro({ titulo: 'Piso Frágil', regla: 'El piso se rompe donde pisas: ¡no te quedes quieto! Si te quedas sin piso caes al de abajo, y debajo del último está la lava. Gana quien aguante más.', accion: 'saltar', pista: 'Salta para cruzar los huecos y para gastar menos piso. Tu aro de color marca dónde vas a caer.' })
        .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
        .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: { P, EST, pisos, act, NIV, PES, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get fuera() { return fuera.map(p => ({ i: p.i, t: p.tF })); }, gasta(f, k, dur) { const q = LO[f][k]; if (q) desgasta(q, dur || DUR[f], false); } }
    };
  }
})();
