'use strict';
/* Minijuego "¡Avalancha!".
   Una ladera nevada larga. Todos suben a la vez mientras desde la punta ruedan, cuesta abajo, bolas de nieve (chicas, medianas
   y gigantes) y troncos. Al que le pegan lo empujan ladera abajo y queda mareado un momento (nadie queda fuera).
   Un solo botón: saltar. Las bolitas y los troncos se saltan; las bolas grandes hay que esquivarlas.
   Los muñecos de nieve cubren: la bola que les pega se deshace (y el muñeco también, hasta que se vuelve a armar).
   Libre: gana el primero en llegar a la cima; los demás quedan según lo alto que llegaron.
   1 contra 3: el que va solo está arriba y lanza las bolas (mantén el botón y la bola crece; suéltalo y rueda). Los otros tres
   suben: si llegan dos a la cima antes de que se acabe el tiempo, gana su equipo; si no, gana el de arriba.
   Coordenadas del juego: x = de lado (carriles), s = cuánto subiste por la ladera, h = alto del salto. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const TH = .2, SN = Math.sin(TH), CS = Math.cos(TH);   // inclinación de la ladera
  const NC = 5, AC = 2.3, XL = NC * AC / 2;              // carriles, ancho de cada uno y media anchura de la pista
  const L_LIB = 116, L_EQ = 50;                           // largo de la subida: libre y 1 contra 3
  const RP = .42, VSUB = 3.2, VBAJ = 3.4, VLAT = 4.7, ACE = 12;   // radio y velocidades de quien sube
  const VJ = 7.4, GJ = 22;                               // salto: sube a 1,24 y dura 0,67 s
  const MAREO = .85, INV = 1.05, KBK = 5;                // mareo, rato sin que te peguen y freno del empujón
  // r = radio, kb = cuánto te empuja cuesta abajo, salta = se puede saltar, rompe = se deshace al pegarte
  const TIP = { chica: { r: .5, kb: 3.2, salta: true, rompe: true }, media: { r: .85, kb: 4.4, rompe: true }, grande: { r: 1.35, kb: 5.6 }, tronco: { r: .36, kb: 3.6, salta: true } };
  const RM = .55, T_ARMA = 6.5;                          // muñeco de nieve: radio y cuánto tarda en volver a armarse
  const T_MAX = 100, PASO = 1 / 120, PX = 600;
  // 1 contra 3: tiempo, bolas del de arriba (crece de R0 a R1 en CARGA_T; las más grandes son más lentas)
  const G0 = 3.6, G1 = 2.3, T_EQ = 57, VROL = 6.2, KV_EQ = .78, KL_EQ = .8, KB_EQ = 2.1, CARGA_T = 1.05, R0 = .5, R1 = 1.35, R_SALTA = .62;
  const lx = c => (c - (NC - 1) / 2) * AC;
  const sst = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  // Máquinas que suben: fácil, normal, difícil y "persona buena" (solo para medir el balance).
  //   reac = cada cuánto deciden · hz = cuánto ven hacia adelante (s) · mg = margen de seguridad · ve = probabilidad de ver cada cosa
  //   salta = qué tan seguido saltan bien · err = qué tan a destiempo saltan · prisa = ganas de avanzar · anti = se fijan en la bola que se carga arriba
  const NIV = [
    { reac: .42, hz: 1.05, mg: 0, ve: .62, salta: .45, err: .14, prisa: .38, anti: 0, ruido: .9 },
    { reac: .28, hz: 1.3, mg: .1, ve: .78, salta: .72, err: .085, prisa: .48, anti: .4, ruido: .35 },
    { reac: .13, hz: 1.85, mg: .22, ve: .96, salta: .9, err: .045, prisa: .55, anti: .85, ruido: .1 },
    { reac: .2, hz: 1.7, mg: .18, ve: .93, salta: .86, err: .06, prisa: .55, anti: .7, ruido: .15 }
  ];
  // Máquina que lanza (1 contra 3): reac, pun = puntería (error de lado), lee = cuánto se adelanta a quien sube, lista = usa bien los tamaños
  const NIVR = [
    { reac: .5, pun: .95, lee: 0, lista: .2, cd: 1.05 },
    { reac: .3, pun: .5, lee: .35, lista: .6, cd: 1 },
    { reac: .14, pun: .15, lee: .8, lista: .95, cd: .78 },
    { reac: .26, pun: .35, lee: .5, lista: .8, cd: 1 }
  ];
  const SVG = {
    bolita: '<svg viewBox="0 0 48 40"><path d="M6 34h36" stroke="#9cc3e6" stroke-width="3" stroke-linecap="round"/><circle cx="31" cy="27" r="7" fill="#fff" stroke="#5b86b5" stroke-width="2.2"/><rect x="5" y="23" width="17" height="8" rx="4" fill="#b9814f" stroke="#6e4524" stroke-width="2"/><path d="M14 4q-6 6-2 13" fill="none" stroke="#ff7a3c" stroke-width="3.4" stroke-linecap="round"/><path d="M10 8l4-4 4 4" fill="none" stroke="#ff7a3c" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    grande: '<svg viewBox="0 0 48 40"><circle cx="24" cy="21" r="15.5" fill="#fff" stroke="#5b86b5" stroke-width="2.4"/><path d="M15 15q4-4 9-4" fill="none" stroke="#d6e7f7" stroke-width="3" stroke-linecap="round"/><path d="M3 21h5M40 21h5" stroke="#ff7a3c" stroke-width="3.2" stroke-linecap="round"/><path d="M5 17l-3 4 3 4M43 17l3 4-3 4" fill="none" stroke="#ff7a3c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    muneco: '<svg viewBox="0 0 48 40"><circle cx="24" cy="29" r="9" fill="#fff" stroke="#5b86b5" stroke-width="2.2"/><circle cx="24" cy="15" r="6.5" fill="#fff" stroke="#5b86b5" stroke-width="2.2"/><rect x="18" y="3" width="12" height="6" rx="1.5" fill="#3a3340"/><path d="M15 9h18" stroke="#3a3340" stroke-width="2.6" stroke-linecap="round"/><path d="M24 16l6 1.5-6 1.2z" fill="#ff8a2a"/><path d="M17 21.5q7 3 14 0" stroke="#e5484d" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
    cima: '<svg viewBox="0 0 48 40"><path d="M3 36L19 12l6 8 5-6 15 22z" fill="#cfe3f5" stroke="#5b86b5" stroke-width="2.2" stroke-linejoin="round"/><path d="M15 18l4-6 6 8 5-6 4 5-5-1-4 3-6-5z" fill="#fff"/><path d="M30 14V3" stroke="#6e4524" stroke-width="2.4" stroke-linecap="round"/><path d="M30 3.5h10l-3 3 3 3H30z" fill="#ffc93d" stroke="#a86d00" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    reloj: '<svg viewBox="0 0 48 40"><circle cx="24" cy="22" r="14" fill="#fff" stroke="#5b86b5" stroke-width="2.6"/><path d="M24 13v9l6 4" fill="none" stroke="#e5484d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 5h10" stroke="#5b86b5" stroke-width="3" stroke-linecap="round"/></svg>'
  };
  const CSS = `
.cu-ley { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 auto 12px; max-width: 640px; }
.cu-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 7px 6px; box-shadow: 0 3px 0 var(--borde); }
.cu-ley svg { display: block; width: 44px; height: 36px; }
.cu-ley b { font-size: 15px; line-height: 1.15; }
.cu-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
@media (max-width: 560px) { .cu-ley { gap: 5px; margin-bottom: 8px; } .cu-ley div { padding: 5px 2px 6px; border-radius: 12px; } .cu-ley svg { width: 34px; height: 28px; } .cu-ley b { font-size: 12px; line-height: 1.1; text-wrap: balance; } .cu-ley span { font-size: 11px; line-height: 1.1; } }
@media (max-height: 520px) { .cu-ley { gap: 5px; margin-bottom: 7px; } .cu-ley div { padding: 4px 4px; grid-template-columns: auto 1fr; justify-items: start; column-gap: 4px; align-items: center; } .cu-ley svg { width: 30px; height: 25px; grid-row: 1 / 3; } .cu-ley b { font-size: 13px; } .cu-ley span { font-size: 11px; } .cu-ley div > * { text-align: left; } }
.cu-meta { position: absolute; left: 50%; top: var(--cu-top, 64px); transform: translateX(-50%); display: flex; align-items: center; gap: 10px; background: #24496f; color: #fff; border-radius: 99px; padding: 5px 15px 6px 8px; box-shadow: 0 3px 0 #132c45, 0 8px 18px rgba(10, 30, 60, .3); font: 600 18px/1 Fredoka, Nunito, sans-serif; white-space: nowrap; animation: cu-baja .4s cubic-bezier(.2, 1.2, .4, 1) both; }
.cu-meta svg { width: 26px; height: 22px; display: block; }
.cu-meta i { font-style: normal; display: inline-block; min-width: 2.6em; text-align: right; font-variant-numeric: tabular-nums; }
.cu-meta em { font-style: normal; display: flex; gap: 4px; }
.cu-meta em u { display: block; width: 14px; height: 14px; border-radius: 50%; border: 2.5px solid #ffffff88; text-decoration: none; transition: background .3s, border-color .3s, transform .3s; }
.cu-meta em u.cu-on { background: #ffc93d; border-color: #ffc93d; transform: scale(1.15); }
.cu-meta.cu-apuro i { color: #ffd23f; animation: cu-late .5s ease-in-out infinite; }
.cu-raiz .mn-aviso { top: var(--cu-av, max(76px, calc(env(safe-area-inset-top, 0px) + 64px))); }
.cu-raiz .mn-emb::before { content: 'Salta'; position: absolute; left: 50%; bottom: calc(100% + 6px); transform: translateX(-50%); font: 600 15px/1 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 4px rgba(20, 52, 86, .85); paint-order: stroke fill; white-space: nowrap; }
.cu-raiz.cu-lz1 .mn-emb1::before, .cu-raiz.cu-lz0 .mn-emb0::before { content: 'Lanza (mantén)'; }
@keyframes cu-baja { from { opacity: 0; transform: translate(-50%, -18px); } }
@keyframes cu-late { 50% { transform: scale(1.12); } }`;
  let hoja = null, usos = 0;

  MINI.registra({ id: 'cuesta', n: '¡Avalancha!', d: 'Sube la montaña nevada esquivando las bolas de nieve que ruedan. ¡El primero en llegar a la cima gana!', formatos: ['libre', '1v3'], crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, demo = X.demo, prac = !!X.practica;
    const eqv = X.formato === '1v3' && n >= 2, solo = eqv ? (X.solo != null && X.solo >= 0 && X.solo < n ? X.solo : 0) : -1;
    const DENS = [1.1, 1, .88][X.nivel] || 1, L = eqv ? L_EQ : L_LIB, VS = eqv ? VSUB * KV_EQ : VSUB, VL = eqv ? VLAT * KL_EQ : VLAT, NEC = eqv ? Math.max(1, Math.round((n - 1) * 2 / 3)) : 1;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(36, 16 / 9, .5, 700);

    /* ---------- jugadores ---------- */
    const sube = jug.filter(j => j.i !== solo), nS = sube.length;
    const sit = nS === 1 ? [0] : nS === 2 ? [-1.15, 1.15] : nS === 3 ? [-2.3, 0, 2.3] : [-3.45, -1.15, 1.15, 3.45];
    for (let k = sit.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [sit[k], sit[r]] = [sit[r], sit[k]]; }
    const P = jug.map(j => {
      const es = j.i === solo, x = es ? 0 : sit[sube.indexOf(j)];
      return { j, i: j.i, solo: es, x, s: es ? L + 2.4 : demo && eqv ? L * .4 + Math.random() * 3 : .8, h: 0, vx: 0, vs: 0, vh: 0, est: 'ok', tEst: 0, inv: 0, golpes: 0, cima: false, tCima: 0, aciertos: 0, lanzadas: 0,
        hum: j.humano, auto: false, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), ctl: { ix: 0, iu: 0, salta: 0, a: false },
        ia: { t: Math.random() * .2, xc: x, u: eqv ? VSUB * KV_EQ : VSUB, sal: new Map(), ve: new Map() }, sq: 0, aire: 0 };
    });
    const pSolo = eqv ? P[solo] : null;
    // el de arriba: x, cuánto lleva cargada la bola, recarga
    const ROL = { x: 0, carga: 0, cargando: false, cd: 1.6, meta: 0, cargaMeta: 0, tPiensa: 0, cdMax: 1 };

    /* ---------- muñecos de nieve (escondites) ---------- */
    const M = [];
    {
      const filas = eqv ? [10, 19.5, 29, 38.5] : []; if (!eqv) for (let s = 9; s < L - 6; s += 8.6) filas.push(s + (Math.random() - .5) * 1.6);
      let ant = -9;
      filas.forEach((s, k) => {
        const cuantos = eqv ? 2 : (k % 3 === 2 ? 1 : 2), libres = [0, 1, 2, 3, 4].filter(c => c !== ant);
        for (let q = 0; q < cuantos && libres.length; q++) { const c = libres.splice(Math.floor(Math.random() * libres.length), 1)[0]; M.push({ x: lx(c) + (Math.random() - .5) * .5, s, vivo: true, tRe: 0, i: M.length, pop: 1 }); ant = c; }
      });
    }

    /* ---------- lo que rueda ---------- */
    const O = []; let idO = 0;
    function nuevo(tipo, x, s, v, o = {}) {
      const d = TIP[tipo], b = { id: ++idO, tipo, x, s, v, v0: v, r: o.r || d.r, kb: o.kb || d.kb, salta: o.salta != null ? o.salta : !!d.salta, rompe: o.rompe != null ? o.rompe : !!d.rompe, guia: o.guia || 0, vivo: true, rot: Math.random() * 6, nace: 0, quien: o.quien == null ? -1 : o.quien, acel: o.acel || 0, x0: x, x1: x };
      if (tipo === 'tronco') { b.x0 = x - o.lar / 2; b.x1 = x + o.lar / 2; }
      O.push(b); if (V) V.nace(b); return b;
    }
    // Olas de la montaña (libre): patrones fáciles de leer; siempre queda un hueco o algo que se puede saltar.
    const S_SP = L + 9;
    let tOla = 0, nOla = 0, ultPat = '';
    function ola(s0) {
      const k = clamp(tJuego / 52, 0, 1), r = Math.random, cs = [0, 1, 2, 3, 4], baraja = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const pats = [['pared', 3], ['grande', 2.2], ['zigzag', 2], ['escalera', 1.6], ['tronco', 2], ['lluvia', 1.4], ['dosGrandes', .4 + k * 2], ['troncoLargo', .3 + k * 1.8], ['pared1', .6 + k * 2.2]].filter(p => p[0] !== ultPat && p[1] > 0);
      let w = r() * pats.reduce((a, p) => a + p[1], 0), pat = pats[0][0]; for (const p of pats) { w -= p[1]; if (w <= 0) { pat = p[0]; break; } }
      ultPat = pat; nOla++;
      const v = .95 + .17 * k;
      if (pat === 'pared' || pat === 'pared1') {   // una fila de medianas con uno o dos huecos
        const hu = baraja(cs.slice()).slice(0, pat === 'pared1' ? 1 : 2), vv = (6.4 + r() * .8) * v;
        cs.forEach(c => { if (!hu.includes(c)) nuevo(r() < .2 ? 'chica' : 'media', lx(c), s0, vv); });
      } else if (pat === 'grande') {   // una gigante y bolitas por el otro lado
        const c = 1 + Math.floor(r() * 3), vv = (5.6 + r() * .6) * v; nuevo('grande', lx(c) + (r() - .5) * .8, s0, vv);
        const otros = cs.filter(q => Math.abs(q - c) >= 2); baraja(otros).slice(0, 1 + (k > .4 ? 1 : 0)).forEach(q => nuevo('chica', lx(q), s0 + 2 + r() * 2, vv * 1.15));
      } else if (pat === 'zigzag') {
        const vv = (8 + r()) * v, a = r() < .5; [0, 2, 4].forEach(c => nuevo('chica', lx(c), s0 + (a ? 0 : 3.6), vv)); [1, 3].forEach(c => nuevo('chica', lx(c), s0 + (a ? 3.6 : 0), vv));
      } else if (pat === 'escalera') {
        const vv = (8.2 + r() * .8) * v, inv = r() < .5; cs.forEach((c, q) => nuevo(q === 2 && k > .5 ? 'media' : 'chica', lx(inv ? 4 - c : c), s0 + q * 2.3, vv));
      } else if (pat === 'tronco') {   // un tronco de dos o tres carriles y una mediana lejos
        const nl = 2 + (r() < .45 ? 1 : 0), c0 = Math.floor(r() * (NC - nl + 1)), vv = (6 + r() * .7) * v;
        nuevo('tronco', (lx(c0) + lx(c0 + nl - 1)) / 2, s0, vv, { lar: nl * AC - .5 });
        const lejos = cs.filter(c => c < c0 - 1 || c > c0 + nl); if (lejos.length && r() < .75) nuevo('media', lx(lejos[Math.floor(r() * lejos.length)]), s0 + 1.5, vv);
      } else if (pat === 'troncoLargo') {   // de lado a lado menos una punta: sáltalo o corre a la punta
        const izq = r() < .5, vv = (5.8 + r() * .6) * v, a = izq ? lx(1) - AC / 2 + .2 : lx(0) - AC / 2 + .25, b = izq ? lx(4) + AC / 2 - .25 : lx(3) + AC / 2 - .2;
        nuevo('tronco', (a + b) / 2, s0, vv, { lar: b - a });
      } else if (pat === 'lluvia') {
        const vv = (8.6 + r()) * v; baraja(cs.slice()).slice(0, 3 + (k > .5 ? 1 : 0)).forEach((c, q) => nuevo('chica', lx(c) + (r() - .5) * .6, s0 + q * 1.9 + r(), vv));
      } else if (pat === 'dosGrandes') {
        const vv = (5.5 + r() * .5) * v, par = r() < .5 ? [0, 4] : r() < .5 ? [0, 3] : [1, 4]; par.forEach(c => nuevo('grande', lx(c) + (c === 0 ? -.25 : c === 4 ? .25 : 0), s0, vv));
      }
      return (1.5 - .6 * k) * DENS * (.9 + r() * .2);
    }

    let nPaso = 0, fase = pr || demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, lento = 1, tRem = 0, hecho = false, orden = null, ganador = null, gEq = -1, finOk, V = null, podioYa = false, tPausa = 0, tJuego = 0;
    const fin = new Promise(r => { finOk = r; });

    // al empezar ya vienen olas bajando (para que haya acción desde el primer segundo)
    function siembra(s0) {
      if (eqv) return;
      for (let s = s0, k = 0; s < S_SP && k < 60; k++) { const ds = ola(s) * 7.2; s += Math.max(1.5, ds || 0); }
      tOla = .6;
    }
    if (pr || demo) siembra(pr ? 17 : 11);

    /* ---------- máquinas que suben ---------- */
    // ¿choca con o si voy hacia xc con velocidad de subida u? (tiempo del choque, o -1)
    function choca(p, o, xc, u, N) {
      const mg = N.mg, ry = o.r + RP + mg, dx = xc - p.x, sg = Math.sign(dx), adx = Math.abs(dx), fin = o.fin == null ? -99 : o.fin;
      if (!o.guia && !(o.acel > 0 && o.acel < .5)) {   // rueda derecho y parejo: el choque se calcula de una
        const vr = o.v + u, d0 = o.s - p.s; let t1, t2;
        if (vr > .01) { t1 = (d0 - ry) / vr; t2 = (d0 + ry) / vr; } else { if (Math.abs(d0) > ry) return -1; t1 = 0; t2 = N.hz; }
        if (t2 < 0) return -1; t1 = Math.max(0, t1); t2 = Math.min(t2, N.hz, o.v > .01 ? (o.s - fin) / o.v : 1e9); if (t1 > t2) return -1;
        const vl = VL * .92, x1 = p.x + sg * Math.min(adx, vl * t1), x2 = p.x + sg * Math.min(adx, vl * t2), lo = Math.min(x1, x2), hi = Math.max(x1, x2);
        const a = o.tipo === 'tronco' ? o.x0 - RP - mg : o.x - o.r - RP - mg, b = o.tipo === 'tronco' ? o.x1 + RP + mg : o.x + o.r + RP + mg;
        if (hi < a || lo > b) return -1;
        if (lo >= a && lo <= b) return t1 === Math.min(t1, t2) && (x1 >= a && x1 <= b) ? t1 : t1 + (t2 - t1) * .5;
        return t1 + (t2 - t1) * .5;
      }
      for (let tt = 0; tt <= N.hz; tt += .08) {
        const os = o.s - o.v * tt * (o.acel > 0 ? clamp((o.acel + tt) / .5, .2, 1) : 1); if (os < fin) return -1;
        const ps = clamp(p.s + u * tt, 0, L); if (Math.abs(os - ps) > ry) { if (os < ps - ry) return -1; continue; }
        const px = p.x + sg * Math.min(adx, VL * .92 * tt), ox = o.guia ? o.x + clamp(ROL.x - o.x, -o.guia * tt, o.guia * tt) : o.x;
        if (o.guia) { if (Math.abs(ox - px) < o.r + RP + mg) return tt; continue; }
        if (o.tipo === 'tronco' ? (px > o.x0 - RP - mg && px < o.x1 + RP + mg) : Math.abs(o.x - px) < o.r + RP + mg) return tt;
      }
      return -1;
    }
    // hasta dónde llega cada cosa antes de deshacerse contra un muñeco
    function topes() {
      for (const o of O) {
        o.fin = null; if (!o.vivo || o.tipo === 'tronco') continue; let mejor = -99;
        for (const m of M) if (m.vivo && m.s < o.s && Math.abs(m.x - o.x) < o.r + RM * .8 && m.s > mejor) mejor = m.s;
        if (mejor > -99) o.fin = mejor + RM + o.r * .5;
      }
    }
    const XS = []; for (let k = 0; k < 13; k++) XS.push(-XL + RP + .05 + k * (2 * (XL - RP - .05)) / 12);
    const US = [VS, 0, -VBAJ * .75], vis = [];
    function piensa(p, h) {
      const ia = p.ia, N = NIV[p.niv]; ia.t -= h;
      saltoIA(p, N);
      if (ia.t > 0 || p.est !== 'ok') return; ia.t = N.reac * (.75 + Math.random() * .5);
      vis.length = 0;
      for (const o of O) {
        if (!o.vivo || o.s < p.s - 1.6) continue; const dv = o.s - p.s, vr = o.v + VSUB;
        if (dv > vr * N.hz + o.r + 1.5) continue;
        let ve = ia.ve.get(o.id); if (ve == null) { ve = Math.random() < N.ve; ia.ve.set(o.id, ve); }
        if (!ve && dv > vr * .45) continue;   // no la vio (hasta que ya la tiene encima)
        vis.push(o);
      }
      // la bola que se está cargando arriba (los listos se fijan hacia dónde apunta)
      if (eqv && ROL.cargando && Math.random() < N.anti) { const r = R0 + (R1 - R0) * ROL.carga; vis.push({ tipo: 'bola', x: ROL.x, s: L + 1.2 + (10.3 - 3.6 * ROL.carga) * .5, v: 10.3 - 3.6 * ROL.carga, r, salta: r < R_SALTA, acel: 0, fin: null }); }
      if (!vis.length && ia.u === VS && Math.abs(ia.xc - p.x) < .2 && Math.random() > .15) return;
      let mejor = 1e9, bx = p.x, bu = VS;
      const cand = XS.concat([p.x]);
      for (const u of US) for (const xc of cand) {
        let c = Math.abs(xc - p.x) * .1 + (VS - u) * N.prisa / VS * VSUB + (u < 0 ? .4 : 0);
        for (const o of vis) {
          const tt = choca(p, o, xc, u, N); if (tt < 0) continue;
          c += o.salta && N.salta > .3 ? .5 + (1 - N.salta) * 3 : 4 + (N.hz - tt) * 2.5;
        }
        // muñecos que estorban el paso y compañeros encima
        for (const m of M) if (m.vivo && Math.abs(xc - m.x) < RM + RP && m.s > p.s && m.s < p.s + Math.max(0, u) * .9 + RM + RP) c += .7;
        for (const q of P) if (q !== p && !q.solo && !q.cima && Math.abs(q.s - p.s) < 2.2 && Math.abs(q.x - xc) < 1) c += .25;
        if (Math.abs(xc) > XL - .7) c += .08;
        c += Math.random() * N.ruido * .6;
        if (c < mejor) { mejor = c; bx = xc; bu = u; }
      }
      ia.xc = bx; ia.u = bu;
    }
    // salto: cuando lo que se puede saltar está por llegar
    function saltoIA(p, N) {
      if (p.est !== 'ok' || p.h > 0 || p.vh > 0) return;
      for (const o of O) {
        if (!o.vivo || !o.salta || o.s < p.s) continue;
        const lat = o.tipo === 'tronco' ? (p.x > o.x0 - RP && p.x < o.x1 + RP) : Math.abs(o.x - p.x) < o.r + RP;
        if (!lat) continue;
        const tc = (o.s - p.s - (o.r + RP * .85)) / (o.v + Math.max(0, p.vs)); if (tc > .7) continue;
        let ld = p.ia.sal.get(o.id); if (ld == null) { ld = Math.random() < N.salta ? .24 + (Math.random() + Math.random() - 1) * N.err * 1.6 : -1; p.ia.sal.set(o.id, ld); }
        if (ld > 0 && tc <= ld) { p.ctl.salta = .1; return; }
      }
    }
    function guia(p) {   // de la decisión a la "palanca"
      const ia = p.ia; p.ctl.ix = clamp((ia.xc - p.x) * 3, -1, 1); p.ctl.iu = ia.u >= 0 ? ia.u / VS : ia.u / VBAJ;
    }

    /* ---------- máquina que lanza (1 contra 3) ---------- */
    const vBola = k => 10.3 - 3.6 * k;
    function piensaR(p, h) {
      const N = NIVR[p.niv], R = ROL;
      p.ctl.ix = clamp((R.meta - R.x) * 2.4, -1, 1);
      if (R.cargando) { p.ctl.a = R.carga < R.cargaMeta; return; }
      p.ctl.a = R.cd <= 0 && !!R.obj && Math.abs(R.x - R.meta) < .35 + R.cargaMeta * .45;
      R.tPiensa -= h; if (R.tPiensa > 0) return;
      R.tPiensa = N.reac * (.7 + Math.random() * .6);
      const vivos = P.filter(q => !q.solo && !q.cima);
      if (!vivos.length) { R.obj = null; p.ctl.a = false; return; }
      // a quién: al que va más arriba (si alguien ya llegó, todos son urgentes); los listos prefieren a dos juntos y no gastan bolas en quien no se puede golpear
      let obj = null, mv = -1e9;
      for (const q of vivos) {
        let v = q.s + (q === R.obj ? 3 : 0) + Math.random() * (1 - N.lista) * 14;
        for (const o of vivos) if (o !== q && Math.abs(o.s - q.s) < 4 && Math.abs(o.x - q.x) < 2.6) v += 3 * N.lista;
        if (q.est !== 'ok' || q.inv > .4) v -= 9 * N.lista;
        if (v > mv) { mv = v; obj = q; }
      }
      R.obj = obj;
      // tamaño: dos juntos = grande; cerca de la cima = chica y rápida; lejos = mediana o grande
      const junto = vivos.some(o => o !== obj && Math.abs(o.s - obj.s) < 4 && Math.abs(o.x - obj.x) < 2.6);
      let k = Math.random() < N.lista ? (junto ? 1 : obj.s > L - 12 ? 0 : obj.s < L * .45 ? .75 : .35) : Math.random();
      if (!R.cargando && R.cd > 0) k = R.cargaMeta;   // mientras recarga no cambia de idea con el tamaño
      const tt = (L + 1.2 - obj.s) / (vBola(k) + VS);
      R.meta = clamp(obj.x + obj.vx * Math.min(tt, 1) * N.lee + (Math.random() - .5) * 2 * N.pun, -XL + .4, XL - .4); R.cargaMeta = k;
    }
    function lanza(p) {
      if (V) V.suelta();
      const R = ROL, k = R.carga, r = R0 + (R1 - R0) * k, tipo = r < R_SALTA ? 'chica' : r < 1.02 ? 'media' : 'grande';
      nuevo(tipo, R.x, L + 1.2, vBola(k), { r, kb: (2.6 + 1.9 * k) * KB_EQ, salta: r < R_SALTA, rompe: r < 1.02, quien: p.i, acel: .0001, guia: G0 - (G0 - G1) * k });
      R.cargando = false; R.carga = 0; R.cdMax = R.cd = (.35 + .55 * k) * (p.hum ? 1 : NIVR[p.niv].cd); p.lanzadas++;
      if (V) V.lanza(p, r);
    }

    /* ---------- un paso de física ---------- */
    function golpea(p, o) {
      p.est = 'golpe'; p.vs = -o.kb * KBK; p.vx = (o.tipo === 'tronco' ? 0 : Math.sign(p.x - o.x || Math.random() - .5) * 1.6); p.golpes++; p.inv = 0;
      if (o.quien >= 0 && P[o.quien]) P[o.quien].aciertos++;
      if (o.rompe) o.vivo = false;
      if (V) V.golpe(p, o);
    }
    function paso(h) {
      t += h; const jugando = fase === 'juego';
      if (jugando) tJuego += h;
      // la montaña suelta olas (libre)
      if (!eqv && (jugando || fase === 'cuenta')) { tOla -= h; if (tOla <= 0) { tOla = ola(S_SP); if (V) V.rugido(); } }
      // el de arriba (1 contra 3)
      if (eqv && pSolo) {
        const R = ROL, p = pSolo;
        if (jugando) { if (!p.hum) piensaR(p, h); } else { p.ctl.ix = 0; p.ctl.a = false; }
        R.cd = Math.max(0, R.cd - h);
        R.x = clamp(R.x + p.ctl.ix * VROL * (R.cargando ? .55 : 1) * h, -XL + .35, XL - .35);
        if (jugando && p.ctl.a && !R.cargando && R.cd <= 0) { R.cargando = true; R.carga = 0; if (V) V.carga(p); }
        if (R.cargando) { R.carga = Math.min(1, R.carga + h / CARGA_T); if (!p.ctl.a || !jugando) { if (jugando) lanza(p); else { R.cargando = false; R.carga = 0; } } }
        p.vx = p.ctl.ix * VROL; p.x = R.x;
      }
      // quienes suben
      for (const p of P) {
        if (p.solo) continue;
        if (p.cima) { // ya arriba: se hace a un lado y festeja
          const k = 1 - Math.exp(-h * 3); p.x += (p.xFin - p.x) * k; p.s += (p.sFin - p.s) * k; p.h = Math.max(0, p.h + p.vh * h); p.vh -= GJ * h; if (p.h <= 0) { p.h = 0; p.vh = fase === 'juego' || fase === 'remate' ? 4.5 + Math.random() * 2 : 0; }
          continue;
        }
        const c = p.ctl;
        if (jugando && !p.hum) { piensa(p, h); guia(p); }
        if (!jugando) { c.ix = c.iu = 0; c.salta = 0; }
        p.inv = Math.max(0, p.inv - h); if (c.salta > 0) c.salta -= h;
        if (p.est === 'golpe') {
          const f = Math.exp(-KBK * h); p.vs *= f; p.vx *= f;
          if (Math.abs(p.vs) < .6) { p.est = 'mareo'; p.tEst = MAREO; if (V) V.mareo(p); }
        } else if (p.est === 'mareo') {
          p.vs *= Math.exp(-14 * h); p.vx *= Math.exp(-14 * h); p.tEst -= h; if (p.tEst <= 0) { p.est = 'ok'; p.inv = INV; }
        } else {
          let ix = c.ix, iu = c.iu; const m = Math.hypot(ix, iu); if (m > 1) { ix /= m; iu /= m; }
          const ax = ix * VL, as = iu >= 0 ? iu * VS : iu * VBAJ, k = 1 - Math.exp(-ACE * (p.h > 0 ? .45 : 1) * h);
          p.vx += (ax - p.vx) * k; p.vs += (as - p.vs) * k;
          if (c.salta > 0 && p.h <= 0 && p.vh <= 0 && jugando) { p.vh = VJ; c.salta = 0; p.aire = 1; if (V) V.salto(p); }
        }
        // salto
        if (p.h > 0 || p.vh > 0) { p.vh -= GJ * h; p.h += p.vh * h; if (p.h <= 0) { p.h = 0; p.vh = 0; if (p.aire) { p.aire = 0; if (V) V.aterriza(p); } } }
        p.x += p.vx * h; p.s += p.vs * h;
        if (p.x < -XL + RP) { p.x = -XL + RP; p.vx = Math.max(0, p.vx); } if (p.x > XL - RP) { p.x = XL - RP; p.vx = Math.min(0, p.vx); }
        if (p.s < 0) { p.s = 0; p.vs = Math.max(0, p.vs); }
        // muñecos: no se atraviesan
        for (const m of M) if (m.vivo) { const dx = p.x - m.x, ds = p.s - m.s, d = Math.hypot(dx, ds); if (d < RM + RP && d > 1e-4) { const e = (RM + RP - d) / d; p.x += dx * e; p.s += ds * e; } }
        if (!jugando && fase !== 'cuenta') continue;
        if (p.s >= L && jugando) llega(p);
      }
      // entre quienes suben: se empujan suave
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], B = P[b]; if (A.solo || B.solo || A.cima || B.cima) continue;
        const dx = B.x - A.x, ds = B.s - A.s, d = Math.hypot(dx, ds); if (d >= RP * 2 || d < 1e-5) continue;
        const e = (RP * 2 - d) / d * .5; A.x -= dx * e; A.s -= ds * e; B.x += dx * e; B.s += ds * e;
      }
      // lo que rueda
      for (let a = O.length - 1; a >= 0; a--) {
        const o = O[a];
        if (!o.vivo) { O.splice(a, 1); continue; }
        o.nace += h; let v = o.v; if (o.acel > 0) { o.acel += h; v *= clamp(o.acel / .5, .2, 1); }
        o.s -= v * h; o.rot += v * h / o.r;
        if (o.guia && fase === 'juego') { const dx = clamp(ROL.x - o.x, -o.guia * h, o.guia * h); o.x = clamp(o.x + dx, -XL + o.r * .5, XL - o.r * .5); o.x0 = o.x1 = o.x; }
        if (o.s < -9) { o.vivo = false; O.splice(a, 1); if (V) V.sale(o); continue; }
        // contra los muñecos
        for (const m of M) if (m.vivo && Math.abs(o.s - m.s) < o.r + RM * .7 && (o.tipo === 'tronco' ? m.x > o.x0 - RM && m.x < o.x1 + RM : Math.abs(o.x - m.x) < o.r + RM * .8)) {
          m.vivo = false; m.tRe = T_ARMA; if (V) V.rompe(m, o);
          if (o.tipo !== 'tronco') { o.vivo = false; if (V) V.deshace(o); break; }
        }
        if (!o.vivo) continue;
        // contra la gente
        if (fase === 'juego' || fase === 'cuenta') for (const p of P) {
          if (p.solo || p.cima || p.est !== 'ok' || p.inv > 0) continue;
          if (Math.abs(o.s - p.s) > o.r + RP * .85) continue;
          const lat = o.tipo === 'tronco' ? (p.x > o.x0 - RP * .8 && p.x < o.x1 + RP * .8) : Math.abs(o.x - p.x) < o.r + RP * .8;
          if (!lat || p.h >= o.r * 2 * .85) continue;
          if (fase === 'cuenta') { p.inv = .3; continue; }
          golpea(p, o); if (!o.vivo) break;
        }
      }
      // una más rápida no atraviesa a una más lenta del mismo carril: se queda detrás
      if ((++nPaso) % 3 === 0) for (let a = 0; a < O.length; a++) for (let b = 0; b < O.length; b++) {
        if (a === b) continue; const A = O[a], B = O[b]; if (A.s <= B.s || A.v <= B.v) continue;   // A arriba y más rápida
        const lat = A.tipo === 'tronco' || B.tipo === 'tronco' ? Math.min(A.x1 + A.r, B.x1 + B.r) > Math.max(A.x0 - A.r, B.x0 - B.r) : Math.abs(A.x - B.x) < A.r + B.r;
        if (lat && A.s - B.s < A.r + B.r + .1) A.v = B.v;
      }
      // muñecos que se vuelven a armar
      for (const m of M) if (!m.vivo) { m.tRe -= h; if (m.tRe <= 0 && !P.some(p => !p.solo && Math.hypot(p.x - m.x, p.s - m.s) < RM + RP + .2) && !O.some(o => Math.abs(o.s - m.s) < o.r + RM + 1 && Math.abs(o.x - m.x) < o.r + RM + (o.x1 - o.x0) / 2)) { m.vivo = true; if (V) V.arma(m); } }
      // 1 contra 3: el reloj
      if (eqv && jugando && tJuego >= T_EQ) {
        if (prac) reinicia(); else remata(0);
      }
      if (!eqv && jugando && tJuego >= T_MAX) remata(-1);
    }
    function llega(p) {
      p.cima = true; p.tCima = t; p.est = 'ok'; p.vs = p.vx = 0;
      const ya = P.filter(q => q.cima && !q.solo).length;
      p.xFin = (ya % 2 ? -1 : 1) * (XL - .9 - Math.floor((ya - 1) / 2) * 1.2); p.sFin = L + (eqv ? 1.2 : 2.2);
      if (V) V.llega(p, ya);
      if (!eqv) { if (prac) { setTimeout(() => { if (!hecho) { p.cima = false; p.s = .8; p.h = 0; p.vh = 0; } }, 1500); return; } remata(1, p); return; }
      if (ya >= NEC) { if (prac) reinicia(); else remata(1); }
    }
    function reinicia() {   // práctica de 1 contra 3: vuelta a empezar
      tJuego = 0; O.forEach(o => { o.vivo = false; if (V) V.sale(o); }); O.length = 0;
      P.forEach(p => { if (p.solo) return; p.cima = false; p.s = .8; p.h = p.vh = p.vs = p.vx = 0; p.est = 'ok'; p.inv = 0; });
      if (V) V.reinicia();
    }
    const altura = p => p.cima ? 1e6 - p.tCima : p.s;
    function remata(gana, p) {
      if (fase !== 'juego') return;
      fase = 'remate'; tRem = 0;
      const sub = P.filter(q => !q.solo).sort((a, b) => altura(b) - altura(a));
      if (!eqv) { ganador = p || sub[0]; orden = [ganador.i, ...sub.filter(q => q !== ganador).map(q => q.i)]; }
      else { gEq = gana; orden = gana === 1 ? [...sub.map(q => q.i), solo] : [solo, ...sub.map(q => q.i)]; ganador = gana === 1 ? sub[0] : pSolo; }
      if (ROL.cargando) { ROL.cargando = false; ROL.carga = 0; }
      if (pr) { hecho = true; finOk(orden); return; }
      lento = .25; V.gana(ganador, gana);
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego') for (const p of P) if (p.hum && !p.auto) {
        const e = X.ent.leer(p.i), [wx, wz] = MINI.gira(e.x, e.y, V ? V.az() : 0);
        if (p.solo) { p.ctl.ix = clamp(wx * 1.4, -1, 1); p.ctl.a = e.a; }
        else { p.ctl.ix = wx; p.ctl.iu = -wz; if (e.ap) p.ctl.salta = .14; }
      }
      if (fase === 'juego' || fase === 'remate' || fase === 'cuenta' || fase === 'intro') {
        if (tPausa > 0) { tPausa -= dt; }
        const k = tPausa > 0 ? .12 : lento;
        acum += dt * k; let q = 0; while (acum >= PASO && q++ < 14) { if (q % 3 === 1) topes(); paso(PASO); acum -= PASO; } if (acum > PASO * 3) acum = 0;
      }
      if (fase === 'remate' && !pr) {
        tRem += dt; if (tRem > 1.1) lento = 1;
        if (tRem > 3.3 && !podioYa) {
          podioYa = true;
          if (demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: nota }); }).then(() => { hecho = true; finOk(orden); });
        }
      }
      if (V) V.cuadro(dt, dt * (tPausa > 0 ? .12 : lento));
    }
    function nota(i) {
      const p = P[i];
      if (p.solo) return p.aciertos === 1 ? '1 bola acertada' : p.aciertos + ' bolas acertadas';
      if (p.cima) return eqv ? 'llegó a la cima' : '¡llegó a la cima!';
      const f = Math.max(1, Math.round(L - p.s)); return 'le faltaron ' + f + ' m';
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const K = X.K, ui = X.ui, son = X.son, conDom = !demo, hud = ui.hud(), pon = ui.etiquetas(), ch = MINI.chispas(esc, 380);
      const propios = [], d = new T.Object3D(), v3 = new T.Vector3(), v3b = new T.Vector3(), col2 = new T.Color(), q4 = new T.Quaternion(), q5 = new T.Quaternion(), EJX = new T.Vector3(1, 0, 0), col = new T.Color(), m4 = new T.Matrix4();
      const pinosCerca = []; let W = 1280, Hh = 720, sac = 0, tConf = 0, pod = null, nSon = 0, tComp = 0, comp = 0, tViento = 2, tMg = 0, mg = { arr: 8, aba: 8, izq: 6, der: 6 }, azCam = 0;
      // de la ladera al mundo
      const wp = (x, s, nn, out) => (out || v3).set(x, s * SN + nn * CS, -s * CS + nn * SN);
      esc.background = new T.Color('#cfe5f6'); esc.environment = X.env; esc.fog = new T.Fog('#e3eff8', 70, 260);
      const domo = MINI.cielo('#4f9fe6', '#eef6fc', '#e6f1fa'); esc.add(domo);
      const hemi = new T.HemisphereLight('#f2f8ff', '#a9bfd8', 1.05), sol = new T.DirectionalLight('#fff4e4', 2.35);
      sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0005; sol.shadow.normalBias = .035;
      { const sc = sol.shadow.camera; sc.left = sc.bottom = -21; sc.right = sc.top = 21; sc.near = 1; sc.far = 90; }
      esc.add(hemi, sol, sol.target);
      const mate = { mate: 1, raw: true };

      // juntar piezas en una sola geometría con color por vértice: [geometría, color, x, y, z, rx, ry, rz, sx, sy, sz]
      function funde(partes) {
        const pos = [], nor = [], cs = [], o = new T.Object3D();
        for (const [g0, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of partes) {
          const g = g0.index ? g0.toNonIndexed() : g0; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); g.applyMatrix4(o.matrix);
          col.set(c); const p = g.attributes.position, nm = g.attributes.normal;
          for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(nm.getX(i), nm.getY(i), nm.getZ(i)); cs.push(col.r, col.g, col.b); }
          g.dispose(); if (g !== g0) g0.dispose();
        }
        const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); r.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
        propios.push(r); return r;
      }
      const matV = (o = {}) => { const m = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .62, envMapIntensity: .4 }, o)); propios.push(m); return m; };
      const texto = (txt, w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); f(c, w, h, txt); const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; propios.push(tx); return tx; };

      /* --- la ladera: nieve con carriles marcados suave, bordes que suben como bancos de nieve --- */
      const S0 = -16, S1 = L + 24, XB = XL + 9;
      {
        const nx = 58, ns = Math.ceil((S1 - S0) / 1.25), g = new T.PlaneGeometry(1, 1, nx, ns), p = g.attributes.position, cs = [], cA = new T.Color('#eef5fc'), cB = new T.Color('#e5eff9'), cR = new T.Color('#cddff0'), cBan = new T.Color('#f9fcff'), cPie = new T.Color('#d3e3f3'), cCima = new T.Color('#f6faff');
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) + .5, w = p.getY(i) + .5, xr = -XB + u * 2 * XB, s = S0 + w * (S1 - S0), ax = Math.abs(xr);
          let x = xr, nn = 0;
          if (ax > XL) { const e = ax - XL; nn = sst(0, 1.8, e) * 1.15 + Math.max(0, e - 1.8) * .55 + Math.sin(s * .37 + xr) * .25 * sst(1.5, 4, e) + Math.sin(s * .13 - xr * .5) * .5 * sst(3, 8, e); }
          if (s > L + 10) nn += (s - L - 10) * .9 * (1 - .35 * sst(0, XL, ax));   // detrás de la cornisa la montaña sigue subiendo
          wp(x, s, nn); p.setXYZ(i, v3.x, v3.y, v3.z);
          if (ax > XL) col.copy(cPie).lerp(cBan, sst(.1, 1.4, ax - XL));
          else { const c = Math.floor((xr + XL) / AC), f = (xr + XL) / AC - c; col.copy(c % 2 ? cB : cA); const bd = Math.min(f, 1 - f) * AC; if (c > 0 && f < .5 || c < NC - 1 && f >= .5) col.lerp(cR, (1 - sst(.02, .16, bd)) * .55); }
          if (s > L - .2 && s < L + 10 && ax <= XL) col.lerp(cCima, .5);
          cs.push(col.r, col.g, col.b);
        }
        g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.computeVertexNormals(); propios.push(g);
        const lad = new T.Mesh(g, matV({ roughness: .9, envMapIntensity: .35 })); lad.receiveShadow = true; esc.add(lad);
        // falda de la montaña por debajo de la salida
        const fal = new T.Mesh(new T.CircleGeometry(260, 40).rotateX(-PI / 2), K.mat('#e6f0f9', mate)); fal.position.y = S0 * SN - 1.4; esc.add(fal); propios.push(fal.geometry);
      }
      // líneas de salida y de cima
      function franja(s, tx, ancho, alto = .02) {
        const g = new T.PlaneGeometry(2 * XL, ancho).rotateX(-PI / 2); const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tx, roughness: .7, envMapIntensity: .3, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = TH; wp(0, s, alto, m.position); m.receiveShadow = true; propios.push(g, m.material); esc.add(m); return m;
      }
      const txMeta = texto('', 512, 32, (c, w, h) => { const q = 16; for (let i = 0; i < w / q; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#2b3550' : '#ffffff'; c.fillRect(i * q, j * q, q, q); } });
      txMeta.magFilter = T.NearestFilter;
      franja(L, txMeta, .9);
      const txSal = texto('', 512, 16, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#3b9cf2' : '#ff7a3c'; c.fillRect(i * w / 16 + 3, 3, w / 16 - 6, h - 6); } });
      franja(0, txSal, .35);

      /* --- arco de la cima con su letrero --- */
      {
        const g = new T.Group(); wp(0, L, 0, g.position); esc.add(g);
        for (const sx of [-1, 1]) { const pa = K.cyl(.22, .26, 4.6, '#9a6337'); pa.position.set(sx * (XL + .55), 2.3, 0); g.add(pa); const tp = K.E(.36, .22, .36, '#ffffff', { raw: true }); tp.position.set(sx * (XL + .55), 4.62, 0); g.add(tp); }
        const tx = texto('¡CIMA!', 1024, 160, (c, w, h, s) => { c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 46); c.fill(); c.strokeStyle = '#e5484d'; c.lineWidth = 12; c.stroke(); c.fillStyle = '#e5484d'; c.font = '600 110px Fredoka, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, w / 2, h / 2 + 6); });
        const ban = new T.Mesh(new T.PlaneGeometry(6.2, .97), new T.MeshStandardMaterial({ map: tx, roughness: .6, side: T.DoubleSide })); ban.position.set(0, 4.1, 0); g.add(ban); propios.push(ban.geometry, ban.material);
        const vi = K.box(2 * XL + 1.6, .24, .3, '#b87a45', { r: .3 }); vi.position.y = 4.68; g.add(vi);
        for (let i = 0; i < 9; i++) { const b = K.cone(.18, .42, ['#ffc93d', '#3b9cf2', '#ec5f8f', '#2fbf6b'][i % 4], { raw: true }); b.rotation.x = PI; b.position.set(-XL - .2 + i * (2 * XL + .4) / 8, 4.38, .08); g.add(b); }
      }
      /* --- la cornisa de arriba (de ahí salen las bolas en libre) o la plataforma del que lanza (1 contra 3) --- */
      if (!eqv) {
        const cor = new T.Group(); esc.add(cor);
        for (let i = 0; i < 9; i++) { const b = K.E(1.9 + (i % 3) * .3, 1.15, 1.4, '#ffffff', mate); wp(-XL - 1 + i * (2 * XL + 2) / 8, L + 10.6, .3 + (i % 2) * .25, b.position); b.rotation.x = TH; cor.add(b); }
      } else {
        const pl = new T.Group(); wp(0, L + 2.3, 0, pl.position); esc.add(pl);
        const tab = K.box(2 * XL + 1.2, .5, 3.4, '#b07a4a', { r: .12 }); tab.position.y = .1; tab.rotation.x = -TH * 0; pl.add(tab);
        for (let i = 0; i < 5; i++) { const b = K.E(.55, .5, .55, '#ffffff', { raw: true }); b.position.set(-XL + .2 + i * .55, .7 + (i % 2) * .4, -1.1 - (i % 2) * .4); pl.add(b); }
        for (let i = 0; i < 5; i++) { const b = K.E(.55, .5, .55, '#ffffff', { raw: true }); b.position.set(XL - .2 - i * .55, .7 + (i % 2) * .4, -1.1 - (i % 2) * .4); pl.add(b); }
      }

      /* --- pinos, piedras y montañas a los lados --- */
      {
        const pc = [];
        pc.push([new T.CylinderGeometry(.16, .22, 1, 6), '#7a5236', 0, .5]);
        [[1.45, 1.7, 1.25], [1.12, 1.45, 2.2], [.8, 1.2, 3.05]].forEach(([r, h, y]) => { pc.push([new T.ConeGeometry(r, h, 9), '#2f7d5b', 0, y]); pc.push([new T.ConeGeometry(r * .72, h * .5, 9), '#f7fbff', 0, y + h * .3]); });
        const gp = funde(pc), pin = []; let sem = 7; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647;
        for (let s = S0 + 2; s < L + 20; s += 2.6) for (const sx of [-1, 1]) { if (rnd() < .2) continue; const x = sx * (XL + 2.2 + rnd() * 6.5), e = Math.abs(x) - XL; pin.push([x, s + rnd() * 2, sst(0, 1.8, e) * 1.15 + Math.max(0, e - 1.8) * .55 - .15, .75 + rnd() * .65]); }
        // los pinos van en tramos de 24 m por orilla, para que la cámara y la sombra dibujen solo los que se ven;
        // la orilla del lado de la cámara se esconde cuando se mira de costado
        const mp = matV({ roughness: .75 });
        for (const lado of [-1, 1]) for (let s0 = S0 - 30; s0 < L + 30; s0 += 24) {
          const ls = pin.filter(q => Math.sign(q[0]) === lado && q[1] >= s0 && q[1] < s0 + 24); if (!ls.length) continue;
          const im = new T.InstancedMesh(gp, mp, ls.length); im.castShadow = true; im.receiveShadow = false;
          ls.forEach(([x, s, nn, sc], i) => { wp(x, s, nn, d.position); d.rotation.set(0, rnd() * 6, 0); d.scale.setScalar(sc); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
          im.computeBoundingSphere(); esc.add(im); if (lado > 0) pinosCerca.push(im);
        }
        const gr = funde([[new T.IcosahedronGeometry(1, 0), '#8b8fa3'], [new T.SphereGeometry(.85, 10, 6, 0, TAU, 0, 1.1), '#ffffff', .05, .35, 0, 0, 0, 0, 1.05, .75, 1.05]]), roc = [];
        for (let k = 0; k < 26; k++) { const sx = k % 2 ? 1 : -1, x = sx * (XL + 1.4 + rnd() * 3), s = S0 + 4 + rnd() * (L + 16 - S0), e = Math.abs(x) - XL; roc.push([x, s, sst(0, 1.8, e) * 1.15 + Math.max(0, e - 1.8) * .55, .45 + rnd() * .5]); }
        const mr = matV({ roughness: .85, flatShading: true });
        for (let s0 = S0 - 30; s0 < L + 40; s0 += 30) {
          const ls = roc.filter(q => q[1] >= s0 && q[1] < s0 + 30); if (!ls.length) continue;
          const ir = new T.InstancedMesh(gr, mr, ls.length); ir.castShadow = false;
          ls.forEach(([x, s, nn, sc], i) => { wp(x, s, nn, d.position); d.rotation.set(rnd(), rnd() * 6, rnd() * .4); d.scale.set(sc * 1.2, sc * .8, sc); d.updateMatrix(); ir.setMatrixAt(i, d.matrix); });
          ir.computeBoundingSphere(); esc.add(ir);
        }
        // montañas de fondo
        for (const [x, s, r, hh] of [[-60, L + 70, 40, 62], [-5, L + 105, 52, 86], [55, L + 80, 44, 66], [-105, L + 30, 36, 46], [100, L + 35, 38, 50], [-130, -20, 40, 40], [130, -10, 40, 44]]) {
          const mo = K.cone(r, hh, '#8fa6c8', mate), nv = K.cone(r * .4, hh * .4, '#ffffff', mate); wp(x, s, 0, mo.position); mo.position.y += hh / 2 - 10; nv.position.copy(mo.position); nv.position.y += hh * .3 + .1; mo.castShadow = nv.castShadow = false; esc.add(mo, nv);
        }
        for (let i = 0; i < 10; i++) { const nb = MINI.nube(K, 4 + rnd() * 4); wp(-140 + rnd() * 280, L + 40 + rnd() * 120, 0, nb.position); nb.position.y += 30 + rnd() * 30; esc.add(nb); }
        // letreros de distancia (libre)
        if (!eqv) for (let s = 20; s < L - 5; s += 20) {
          const g = new T.Group(), x = -(XL + 1.35); wp(x, s, sst(0, 1.8, 1.35) * 1.15, g.position); esc.add(g);
          const pa = K.cyl(.08, .09, 1.5, '#8a5a34'); pa.position.y = .75; g.add(pa);
          const tx = texto(s + ' m', 256, 128, (c, w, h, txt) => { c.fillStyle = '#c8874f'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 26); c.fill(); c.strokeStyle = '#7a4a26'; c.lineWidth = 8; c.stroke(); c.fillStyle = '#ffffff'; c.font = '600 70px Fredoka, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h / 2 + 4); });
          const ta = new T.Mesh(new T.PlaneGeometry(1.3, .65), new T.MeshStandardMaterial({ map: tx, roughness: .7 })); ta.position.set(0, 1.55, .1); ta.rotation.y = .25; g.add(ta); propios.push(ta.geometry, ta.material);
        }
      }

      /* --- muñecos de nieve (una sola malla para todos) --- */
      const gM = funde([
        [new T.SphereGeometry(.58, 16, 12), '#ffffff', 0, .52, 0], [new T.SphereGeometry(.43, 16, 12), '#ffffff', 0, 1.18, 0], [new T.SphereGeometry(.31, 14, 10), '#ffffff', 0, 1.7, 0],
        [new T.ConeGeometry(.07, .36, 8), '#ff8a2a', 0, 1.69, .45, PI / 2], [new T.SphereGeometry(.045, 6, 4), '#2b2730', -.11, 1.79, .27], [new T.SphereGeometry(.045, 6, 4), '#2b2730', .11, 1.79, .27],
        [new T.CylinderGeometry(.2, .22, .3, 14), '#3a3340', 0, 2.08, 0], [new T.CylinderGeometry(.33, .33, .05, 16), '#3a3340', 0, 1.94, 0], [new T.CylinderGeometry(.205, .215, .07, 14), '#e5484d', 0, 1.99, 0],
        [new T.TorusGeometry(.34, .085, 8, 18), '#e5484d', 0, 1.43, 0, PI / 2], [new T.BoxGeometry(.15, .38, .07), '#e5484d', .17, 1.25, .33, -.25, 0, .25],
        [new T.CylinderGeometry(.03, .035, .7, 5), '#6e4524', -.62, 1.33, 0, 0, 0, 1.05], [new T.CylinderGeometry(.03, .035, .7, 5), '#6e4524', .62, 1.33, 0, 0, 0, -1.05],
        [new T.SphereGeometry(.04, 6, 4), '#2b2730', 0, 1.2, .42], [new T.SphereGeometry(.04, 6, 4), '#2b2730', 0, 1.02, .41]
      ]);
      const iM = new T.InstancedMesh(gM, matV({ roughness: .55 }), Math.max(1, M.length)); iM.castShadow = true; iM.receiveShadow = true; iM.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(iM);
      const gMo = funde([[new T.SphereGeometry(.75, 12, 6, 0, TAU, 0, PI / 2), '#ffffff', 0, 0, 0, 0, 0, 0, 1, .38, 1], [new T.CylinderGeometry(.2, .22, .3, 10), '#3a3340', .45, .12, .2, .3, 0, 1.2]]);
      const iMo = new T.InstancedMesh(gMo, matV({ roughness: .6 }), Math.max(1, M.length)); iMo.receiveShadow = true; iMo.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(iMo);
      function ponM(m) {
        const k = m.vivo ? m.pop : 0;
        wp(m.x, m.s, 0, d.position); d.rotation.set(0, m.x > 0 ? -.2 : .2, 0); d.scale.setScalar(Math.max(1e-4, k * .95)); d.updateMatrix(); iM.setMatrixAt(m.i, d.matrix);
        wp(m.x, m.s, 0, d.position); d.scale.setScalar(m.vivo ? 1e-4 : .95); d.updateMatrix(); iMo.setMatrixAt(m.i, d.matrix);
      }
      M.forEach(ponM); iM.instanceMatrix.needsUpdate = iMo.instanceMatrix.needsUpdate = true;
      // sombreros que salen volando
      const somb = []; for (let i = 0; i < 4; i++) { const s = K.cyl(.2, .22, .3, '#3a3340', { raw: true }); const al = K.cyl(.33, .33, .05, '#3a3340', { raw: true }); al.position.y = -.14; s.add(al); s.visible = false; esc.add(s); somb.push({ m: s, v: 0, vx: 0, vy: 0, vz: 0, t: 0 }); }

      /* --- bolas de nieve y troncos --- */
      const NB = 60;
      const gB = new T.SphereGeometry(1, 18, 13); { const p = gB.attributes.position, cs = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nz = KIT.noise(x * 2.2 + 3, y * 2.2, z * 2.2); col.set('#ffffff').lerp(col2.set('#c4dbf1'), sst(.52, .7, nz) * .8); if (Math.abs(x) < .09) col.lerp(col2.set('#d9e8f6'), .5); cs.push(col.r, col.g, col.b); } gB.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); propios.push(gB); }
      const iB = new T.InstancedMesh(gB, new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, envMapIntensity: .6 }), NB); propios.push(iB.material);
      iB.castShadow = true; iB.receiveShadow = true; iB.frustumCulled = false; iB.instanceMatrix.setUsage(T.DynamicDrawUsage); iB.count = 0; esc.add(iB);
      const gT = funde([[new T.CylinderGeometry(1, 1, 1, 14, 1, true), '#8a5733', 0, 0, 0, 0, 0, PI / 2], [new T.CircleGeometry(.98, 14), '#e8c48d', .5, 0, 0, 0, PI / 2], [new T.CircleGeometry(.98, 14), '#e8c48d', -.5, 0, 0, 0, -PI / 2], [new T.TorusGeometry(.6, .05, 4, 16), '#c89a63', .505, 0, 0, 0, PI / 2], [new T.TorusGeometry(.6, .05, 4, 16), '#c89a63', -.505, 0, 0, 0, PI / 2]]);
      { // vetas oscuras en la corteza
        const p = gT.attributes.position, c = gT.attributes.color; for (let i = 0; i < p.count; i++) { if (Math.abs(p.getX(i)) < .49) { const a = Math.atan2(p.getZ(i), p.getY(i)), k = .5 + .5 * Math.sin(a * 7); c.setXYZ(i, c.getX(i) * (.75 + .25 * k), c.getY(i) * (.75 + .25 * k), c.getZ(i) * (.75 + .25 * k)); } } }
      const iT = new T.InstancedMesh(gT, matV({ roughness: .7 }), 12); iT.castShadow = true; iT.frustumCulled = false; iT.instanceMatrix.setUsage(T.DynamicDrawUsage); iT.count = 0; esc.add(iT);
      // sombra redonda bajo cada bola (ayuda a ver dónde va a pasar)
      const gS = new T.CircleGeometry(1, 20).rotateX(-PI / 2), mS = new T.MeshBasicMaterial({ color: '#466d9a', transparent: true, opacity: .2, depthWrite: false }); propios.push(gS, mS);
      const iS = new T.InstancedMesh(gS, mS, NB); iS.frustumCulled = false; iS.instanceMatrix.setUsage(T.DynamicDrawUsage); iS.count = 0; iS.renderOrder = 2; esc.add(iS);

      /* --- el que lanza: la bola que crece y la línea de tiro --- */
      let bCarga = null, linea = null, uLin = null;
      if (eqv) {
        bCarga = new T.Mesh(gB, iB.material); bCarga.castShadow = true; bCarga.visible = false; esc.add(bCarga);
        uLin = { t: { value: 0 }, c: { value: new T.Color(pSolo.j.col) }, k: { value: 0 } };
        const lg = new T.PlaneGeometry(1, L + 2, 1, 1).rotateX(-PI / 2); lg.translate(0, 0, -(L + 2) / 2 + 1);
        linea = new T.Mesh(lg, new T.ShaderMaterial({ uniforms: uLin, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
          vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `uniform float t, k; uniform vec3 c; varying vec2 vU;
            void main(){ float y = vU.y * ${(L + 2).toFixed(1)}; float da = step(.5, fract((y - t * 7.) / 1.6)); float bo = smoothstep(.5, .32, abs(vU.x - .5));
              float a = mix(.16, .5, k) * bo * mix(.45, 1., da) * smoothstep(0., 3., y); gl_FragColor = vec4(mix(c, vec3(1.), .25), a);
              #include <colorspace_fragment>
            }` }));
        linea.rotation.x = TH; wp(0, 0, .04, linea.position); linea.renderOrder = 3; esc.add(linea); propios.push(lg, linea.material);
      }

      /* --- la gente --- */
      const ESC_F = .84;
      const gE = new T.ExtrudeGeometry((() => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, r = i % 2 ? .45 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return s; })(), { depth: .3, bevelEnabled: false }); gE.center(); propios.push(gE);
      const iE = new T.InstancedMesh(gE, K.mat('#ffd23f', { glow: .35 }), n * 3); iE.frustumCulled = false; iE.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(iE);
      const PV = P.map(p => {
        const g = new T.Group(), porta = new T.Group(), fig = X.figura(p.j); fig.scale.setScalar(ESC_F); porta.add(fig); g.add(porta); esc.add(g);
        const am = new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: .9, depthWrite: false }), aro = new T.Mesh(new T.RingGeometry(.44, .62, 36).rotateX(-PI / 2), am); aro.rotation.x = TH; aro.renderOrder = 4; esc.add(aro); propios.push(aro.geometry, am);
        const nieve = K.E(.36, .22, .36, '#ffffff', { raw: true }); nieve.position.y = fig.H * ESC_F + .02; nieve.visible = false; porta.add(nieve);
        const F = fig.fig || {};
        return { g, porta, fig, aro, am, nieve, F, arms: F.arms || [], arm0: (F.arms || []).map(a => a.rotation.z), yaw: PI, ges: '', sq: 0, tum: 0, pasos: 0 };
      });
      const gesto = (o, k) => { if (o.ges !== k) { o.ges = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      const brazos = (o, k) => o.arms.forEach((a, s) => { a.rotation.z = (s ? -1 : 1) * k; });

      /* --- copos que caen alrededor de la cámara --- */
      const NC0 = 380, gC = new T.BufferGeometry(), pC = new Float32Array(NC0 * 3), vC = [];
      for (let i = 0; i < NC0; i++) { pC[i * 3] = (Math.random() - .5) * 60; pC[i * 3 + 1] = Math.random() * 30; pC[i * 3 + 2] = (Math.random() - .5) * 60; vC.push(.8 + Math.random() * 1.2); }
      gC.setAttribute('position', new T.BufferAttribute(pC, 3)); propios.push(gC);
      const txC = texto('', 32, 32, c => { const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); });
      const mC = new T.PointsMaterial({ map: txC, size: .22, transparent: true, depthWrite: false, opacity: .9 }); propios.push(mC);
      const copos = new T.Points(gC, mC); copos.frustumCulled = false; esc.add(copos);

      /* --- marcador --- */
      let meta = null, metaT = null, metaU = [];
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('cu-raiz');
        if (eqv && pSolo.hum) { const hs = jug.filter(j => j.humano), h = hs.indexOf(pSolo.j); if (h >= 0 && h < 2) X.dom.classList.add(hs.length === 1 ? 'cu-lz1' : 'cu-lz' + h); }
        if (eqv) {
          meta = MINI.el('div', 'cu-meta', null, X.dom); meta.hidden = true; meta.innerHTML = SVG.reloj; metaT = MINI.el('i', null, '0:' + T_EQ, meta);
          const e = MINI.el('em', null, null, meta); for (let k = 0; k < NEC; k++) metaU.push(MINI.el('u', null, null, e));
          MINI.el('span', null, 'a la cima', meta);
        }
      }
      { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = true; }
      function ubicaMeta() {
        if (!meta || !conDom) return; const h = X.dom.querySelector('.mn-hud'), r = X.dom.getBoundingClientRect();
        const b = h && !h.hidden ? h.getBoundingClientRect().bottom - r.top : 10; X.dom.style.setProperty('--cu-top', Math.round(b + 7) + 'px');
        const mb = meta.hidden ? b : meta.getBoundingClientRect().bottom - r.top; X.dom.style.setProperty('--cu-av', Math.round(mb + 10) + 'px');
      }

      /* --- cámara --- */
      const cm = { az: 0, el: .7, d: 30, x: 0, y: 0, z: 0 }, co = Object.assign({}, cm), pts = [];
      for (let i = 0; i < 8; i++) pts.push([0, 0, 0]);
      let sLo = -1, sHi = 14;
      function encuadra(dt) {
        const k = MINI.forma(W, Hh), az = k < .5 ? 0 : PI / 2; azCam = az; for (const im of pinosCerca) im.visible = az === 0;
        let lo, hi;
        if (eqv) {
          const sub = P.filter(p => !p.solo && !p.cima); lo = sub.length ? Math.min(...sub.map(p => p.s)) - 2.6 : L - 8; hi = L + 3.4;
          if (fase === 'intro' || fase === 'cuenta') lo = -1.6; lo = clamp(lo, -1.6, L - 12);
        }
        else {
          const sub = P.filter(p => !p.solo), hum = demo ? [] : sub.filter(p => p.hum), base = hum.length ? hum : sub;
          let a = Math.min(...base.map(p => p.s)), b = Math.max(...base.map(p => p.s));
          const top = Math.max(...sub.map(p => p.s)), SPAN = demo ? 16 : k < .5 ? 26 : 30;
          lo = a - 2.4; hi = Math.max(b + 9.5, Math.min(top + 6, lo + SPAN)); if (hi - lo > SPAN + 6) lo = hi - SPAN - 6;
          if (fase === 'intro') { lo = -1.5; hi = 13; }
          lo = Math.max(-2.2, lo); hi = Math.min(L + 6.5, Math.max(hi, lo + 13));
        }
        const kk = dt == null ? 1 : 1 - Math.exp(-dt * 2.2); sLo += (lo - sLo) * kk; sHi += (hi - sHi) * kk;
        const el = az === 0 ? MINI.mezcla(eqv ? .66 : .56, .5, k * 2) : MINI.mezcla(.86, .78, (k - .5) * 2);
        // lo que sobra de pantalla (cuando manda el ancho de la pista) se usa para ver más cuesta arriba, no para ver nieve debajo de los pies
        let r = mide(sLo, sHi, az, el);
        const d0 = r.d * 1.004;
        if (!eqv) { let a = sHi, b = Math.min(L + 12, sHi + 30); if (mide(sLo, b, az, el).d <= d0) a = b; else for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (mide(sLo, m, az, el).d <= d0) a = m; else b = m; } if (a > sHi + .05) r = mide(sLo, a, az, el); }
        else { let a = sLo, b = Math.max(-3, sLo - 40); if (mide(b, sHi, az, el).d <= d0) a = b; else for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (mide(m, sHi, az, el).d <= d0) a = m; else b = m; } if (a < sLo - .05) r = mide(a, sHi, az, el); }
        Object.assign(cm, r);
      }
      // los puntos van relativos al centro del tramo: MINI.encuadre se queda dando vueltas si todo queda muy lejos del origen, detrás de la vista
      function mide(lo, hi, az, el) {
        const xe = XL + .5; wp(0, (lo + hi) / 2, 0); const cx = v3.x, cy = v3.y, cz = v3.z;
        [[-xe, lo, 0], [xe, lo, 0], [-xe, hi, 0], [xe, hi, 0], [-xe, lo, 2.1], [xe, lo, 2.1], [-xe * .8, hi, eqv ? 4.6 : 2.4], [xe * .8, hi, eqv ? 4.6 : 2.4]].forEach((q, i) => { wp(q[0], q[1], q[2]); pts[i][0] = v3.x - cx; pts[i][1] = v3.y - cy; pts[i][2] = v3.z - cz; });
        const r = MINI.encuadre(cam, pts, { az, el, W, H: Hh, margen: mg, y: (lo + hi) / 2 * SN - cy });
        if (!(isFinite(r.x) && isFinite(r.y) && isFinite(r.z) && isFinite(r.d))) return Object.assign({}, cm);   // nunca dejar la cámara en NaN
        r.x += cx; r.y += cy; r.z += cz; return r;
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .4; cam.position.y += (Math.random() - .5) * sac * .4; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
        sol.target.position.set(co.x, co.y, co.z); sol.position.set(co.x + 12, co.y + 30, co.z + 16);
      }
      function camara(dt) {
        if (fase === 'podio') return;
        tMg -= dt; if (tMg <= 0) { tMg = .5; if (conDom) { mg = MINI.margenes(X.dom, { hud: '.mn-hud, .cu-meta', tactil: X.ent.humanos }); ubicaMeta(); } else mg = { arr: 6, aba: 6, izq: 6, der: 6 }; }
        let vel = 2.6;
        encuadra(dt);
        if (fase === 'intro') {   // presentación: la ladera entera desde abajo, de lado, subiendo despacio
          const f = Math.min(1, tv / 7);
          wp(0, MINI.mezcla(L * .55, 6, sst(0, 1, f)), 0); cm.x = v3.x; cm.y = v3.y; cm.z = v3.z; cm.az = azCam + .6 * (1 - f) * (azCam ? -1 : 1); cm.el = .5 + .2 * f; cm.d = MINI.mezcla(eqv ? 52 : 74, 30, sst(0, 1, f)) / Math.min(1.2, Math.max(.6, cam.aspect)); vel = 3;
        }
        if (fase === 'remate' && tRem > 1 && ganador) {
          const g = ganador, vert = !azCam; wp(g.x * (vert ? .92 : .6), g.s - (vert ? .6 : 0), vert ? 1.25 : 1); cm.x = v3.x; cm.y = v3.y; cm.z = v3.z; cm.d = vert ? 12.5 : Math.max(10, 7.5 / Math.min(1.3, cam.aspect)); cm.el = vert ? .42 : .38; cm.az = azCam ? azCam - .5 : -g.x * .04; vel = 2.4;
          if (eqv && gEq === 1) { wp(0, L + 1, 1); cm.x = v3.x; cm.y = v3.y; cm.z = v3.z; cm.d = Math.max(13, 12 / Math.min(1.3, cam.aspect)); }
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (cm.el - co.el) * k; co.d += (cm.d - co.d) * k; co.x += (cm.x - co.x) * k; co.y += (cm.y - co.y) * k; co.z += (cm.z - co.z) * k; co.az += angdif(co.az, cm.az) * k;
        pose();
      }

      /* --- música: polka de cascabeles (propia), muy suave --- */
      const MEL = [784, 0, 659, 784, 880, 0, 784, 0, 659, 0, 587, 659, 523, 0, 0, 0, 587, 0, 659, 698, 784, 0, 880, 0, 784, 659, 587, 0, 523, 0, 0, 0];
      const BAJO = [131, 196, 165, 196];
      function musica(dt) {
        if (demo || !P.some(p => p.hum) || (fase !== 'juego' && fase !== 'cuenta')) return; tComp -= dt; if (tComp > 0) return; if (tComp < -.4) tComp = 0;
        const apuro = eqv ? tJuego > T_EQ - 10 : Math.max(...P.map(p => p.s)) > L - 15;
        tComp += apuro ? .15 : .18; const kk = comp++, e = kk % 32, f = MEL[e];
        if (f) { son.tono(f, f, .2, 'triangle', .035); son.tono(f * 2, f * 2, .07, 'sine', .012); }
        if (e % 4 === 0) { const b = BAJO[(kk >> 3) % 4]; son.tono(b, b, .2, 'triangle', .07); }
        if (e % 4 === 2) { const b = BAJO[(kk >> 3) % 4] * 1.5; son.tono(b, b, .12, 'triangle', .04); }
        if (e % 2 === 1) son.ruido(.05, 9000, 7000, .018, 3);   // cascabel
      }

      /* --- cada cuadro --- */
      const enJuego = () => fase === 'juego' || fase === 'remate' || fase === 'cuenta';
      function cuadro(dt, dj) {
        sac = Math.max(0, sac - dt * 3); nSon = 0;
        musica(dt);
        // viento de fondo
        tViento -= dt; if (tViento <= 0 && fase !== 'podio') { tViento = 3 + Math.random() * 3; if (!demo) son.ruido(2.2, 500, 260, .025, .5); }
        // copos alrededor de la cámara
        for (let i = 0; i < NC0; i++) { let y = pC[i * 3 + 1] - dt * vC[i]; pC[i * 3] += dt * (.35 + .25 * Math.sin(tv + i)); if (y < -2) y += 30; pC[i * 3 + 1] = y; }
        copos.position.set(co.x, co.y - 8, co.z); gC.attributes.position.needsUpdate = true;
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        // muñecos de nieve que se arman (salen de golpe con un rebote)
        let sucio = false; for (const m of M) if (m.vivo && m.pop < 1) { m.pop = Math.min(1, m.pop + dt * 3.2); const e = m.pop; m.popV = e < 1 ? 1 + Math.sin(e * PI) * .18 : 1; sucio = true; ponMk(m); } else if (m.pinta) { m.pinta = false; sucio = true; ponM(m); }
        if (sucio) { iM.instanceMatrix.needsUpdate = iMo.instanceMatrix.needsUpdate = true; }
        // bolas y troncos
        let nb = 0, nt = 0, ns = 0;
        for (const o of O) {
          if (!o.vivo) continue; const ap = o.quien >= 0 ? 1 : Math.min(1, o.nace / .35), es = ap < 1 ? 1 - Math.pow(1 - ap, 3) : 1;
          if (o.tipo === 'tronco') {
            wp(o.x, o.s, o.r, d.position); q4.setFromAxisAngle(EJX, o.rot); d.quaternion.copy(q4); d.scale.set(o.x1 - o.x0, o.r * es, o.r * es); d.updateMatrix(); iT.setMatrixAt(nt++, d.matrix);
          } else if (nb < NB) {
            if (o.quien >= 0 && o.nace < .22) { const f = 1 - o.nace / .22; wp(o.x, o.s + 1.2 * f, o.r + (1.9 + o.r * .9) * f * f); } else wp(o.x, o.s, o.r * es); q4.setFromAxisAngle(EJX, o.rot); q5.setFromAxisAngle(v3b.set(0, 1, 0), o.id * 1.7); q4.multiply(q5); d.position.copy(v3); d.quaternion.copy(q4); d.scale.setScalar(o.r * es); d.updateMatrix(); iB.setMatrixAt(nb++, d.matrix);
          }
          if (ns < NB) { const w = o.tipo === 'tronco' ? (o.x1 - o.x0) / 2 + .1 : o.r * .95; wp(o.x, o.s, .03, d.position); d.quaternion.setFromAxisAngle(EJX, TH); d.scale.set(w * es, 1, o.r * .9 * es); d.updateMatrix(); iS.setMatrixAt(ns++, d.matrix); }
          // nieve que levantan al rodar
          if (fase !== 'podio' && Math.random() < dt * (o.tipo === 'grande' ? 9 : o.tipo === 'tronco' ? 5 : 3) && Math.abs(o.s - (sLo + sHi) / 2) < 22) { wp(o.x + (Math.random() - .5) * (o.x1 - o.x0 + o.r), o.s + o.r * .6, .1); ch.emite(v3.x, v3.y, v3.z, { n: 1, col: ['#ffffff', '#e4f0fb'], vel: .6, arriba: 1.6 + o.v * .1, tam: .1 + o.r * .08, vida: .5, g: 6 }); }
        }
        iB.count = nb; iT.count = nt; iS.count = ns; iB.instanceMatrix.needsUpdate = iT.instanceMatrix.needsUpdate = iS.instanceMatrix.needsUpdate = true;
        // sombreros volando
        for (const s of somb) if (s.m.visible) { s.t += dt; s.vy -= 14 * dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt; s.m.rotation.x += dt * 7; s.m.rotation.z += dt * 5; if (s.t > 1.4) s.m.visible = false; }
        // la gente
        let ne = 0;
        P.forEach((p, i) => {
          const o = PV[i], sp = Math.hypot(p.vx, p.vs);
          wp(p.x, p.s, p.h, o.g.position); if (p.solo) { wp(p.x, p.s, 0, o.g.position); o.g.position.y += .35; }
          p.sq = Math.max(0, p.sq - dt * 5);
          let yaw = PI, modo = false;
          if (p.solo) {
            yaw = 0; modo = Math.abs(p.vx) > .5 ? true : false;
            o.porta.rotation.x = ROL.cargando ? -.08 - ROL.carga * .1 : 0;
            if (ROL.cargando) { gesto(o, 'enojo'); modo = false; }
            else if (fase === 'remate' && gEq === 0 && tRem > 1) { modo = 'festeja'; gesto(o, 'risa'); }
            else if (fase === 'remate' && gEq === 1) { modo = 'triste'; gesto(o, 'triste'); }
            else gesto(o, 'feliz');
          } else if (p.cima) {
            modo = fase === 'remate' && (eqv ? gEq === 0 : p !== ganador) ? false : 'festeja'; gesto(o, modo ? 'risa' : 'feliz'); yaw = azCam;
          } else if (p.est === 'golpe') { modo = 'cae'; gesto(o, 'wow'); o.tum += dt * 9; yaw = PI + Math.sin(o.tum) * .4; }
          else if (p.est === 'mareo') { modo = false; gesto(o, 'wow'); yaw = PI + Math.sin(tv * 9) * .5; }
          else {
            yaw = sp > .5 ? Math.atan2(p.vx, -p.vs) : o.yaw;
            modo = sp > 2.4 ? 'corre' : sp > .4 ? true : false;
            gesto(o, p.h > 0 ? 'wow' : 'feliz');
            if (fase === 'remate' && !eqv && p !== ganador) { modo = 'triste'; gesto(o, 'triste'); }
            if (fase === 'remate' && eqv && gEq === 0) { modo = 'triste'; gesto(o, 'triste'); }
          }
          // hacia dónde mira: subir = de espaldas a la cámara en vertical
          o.yaw += angdif(o.yaw, yaw) * Math.min(1, dt * 10); o.g.rotation.y = o.yaw;
          o.porta.rotation.z = p.est === 'mareo' ? Math.sin(tv * 11) * .14 : 0;
          if (!p.solo) o.porta.rotation.x = p.est === 'golpe' ? -.5 : p.h > 0 ? -.15 : 0;
          const sy = 1 - p.sq * .22; o.porta.scale.set(1 + p.sq * .15, sy, 1 + p.sq * .15);
          o.fig.anim(tv + i, modo);
          if (p.solo && ROL.cargando) o.arms.forEach((a, s2) => { a.rotation.x = 0; a.rotation.z = (s2 ? -1 : 1) * (2.75 - ROL.carga * .25); });
          o.nieve.visible = !p.solo && (p.est !== 'ok' || p.inv > INV - .35);
          // parpadeo mientras nadie le puede pegar
          o.g.visible = !(p.inv > 0 && p.est === 'ok' && !p.cima && Math.floor(tv * 12) % 2 === 0 && fase === 'juego');
          // aro de color en la nieve
          o.aro.visible = !p.solo && !p.cima && fase !== 'intro'; wp(p.x, p.s, .05, o.aro.position); o.aro.scale.setScalar(1 - Math.min(.4, p.h * .25)); o.am.opacity = p.est === 'ok' ? .9 : .45;
          // estrellitas del mareo
          if (p.est === 'mareo' || p.est === 'golpe') for (let k = 0; k < 3; k++) { const a = tv * 6 + k * TAU / 3; wp(p.x + Math.cos(a) * .42, p.s + Math.sin(a) * .42, p.h + 1.72, d.position); d.rotation.set(0, a, 0); d.scale.setScalar(.17); d.updateMatrix(); iE.setMatrixAt(ne++, d.matrix); }
          // etiqueta con el nombre
          const s = MINI.aPantalla(o.g.position.x, o.g.position.y + 2.05, o.g.position.z, cam, W, Hh);
          let vis = enJuego() && !(p.cima && fase === 'remate');
          if (vis && !s[2] && fase === 'juego') { s[0] = clamp(s[0], 40, W - 40); s[1] = clamp(s[1], mg.arr + 30, Hh - 14); }
          pon(i, s[0], s[1], vis);
          if (!p.solo) hud.carga(i, p.cima ? 1 : p.s / L); else hud.carga(i, ROL.cargando ? ROL.carga : 1 - ROL.cd / Math.max(.1, ROL.cdMax));
        });
        iE.count = ne; iE.instanceMatrix.needsUpdate = true;
        // la bola que crece y la línea de tiro
        if (eqv) {
          const R = ROL, r = R0 + (R1 - R0) * R.carga;
          bCarga.visible = R.cargando; if (R.cargando) { wp(R.x, L + 2.4, 0, bCarga.position); bCarga.position.y += .35 + 1.55 + r * .9; bCarga.scale.setScalar(r * (1 + .04 * Math.sin(tv * 20))); bCarga.rotation.x -= dt * 2; }
          linea.visible = fase === 'juego' && (R.cargando || R.cd <= 0); linea.position.x = R.x; linea.scale.x = 2 * (R.cargando ? r : R0); uLin.t.value = tv; uLin.k.value = R.cargando ? 1 : 0;
          if (R.cargando && R.carga > 0 && Math.random() < dt * 14) { wp(R.x + (Math.random() - .5) * r * 2, L + 2.4, 2 + r * 1.6); ch.emite(v3.x, v3.y, v3.z, { n: 1, col: ['#ffffff'], vel: 1, arriba: 2, tam: .1, vida: .4, g: 8 }); }
          if (meta && fase === 'juego') { const qd = Math.max(0, T_EQ - tJuego), sg = Math.ceil(qd); metaT.textContent = Math.floor(sg / 60) + ':' + String(sg % 60).padStart(2, '0'); meta.classList.toggle('cu-apuro', qd < 10); const ya = P.filter(q => q.cima && !q.solo).length; metaU.forEach((u, k) => u.classList.toggle('cu-on', k < ya)); if (qd < 10 && Math.ceil(qd) !== ubicaMeta.ult) { ubicaMeta.ult = Math.ceil(qd); if (qd > 0) son.tono(1100, 1100, .05, 'square', .03); } }
        }
        if (fase === 'remate' && tRem > 1.05 && ganador) { tConf -= dt; if (tConf <= 0) { tConf = .08; wp(ganador.x * .5, eqv ? L + 1 : ganador.s, 5.5); ch.emite(v3.x, v3.y, v3.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.4, arriba: 1.5, tam: .11, vida: 2, g: 5, plano: true, rx: 4 }); } }
        ch.tick(dt); camara(dt);
      }
      function ponMk(m) { const k = m.pop, s = k < 1 ? (k < .7 ? k / .7 * 1.12 : 1.12 - (k - .7) / .3 * .12) : 1; wp(m.x, m.s, 0, d.position); d.rotation.set(0, m.x > 0 ? -.2 : .2, 0); d.scale.setScalar(Math.max(1e-4, s * .95)); d.updateMatrix(); iM.setMatrixAt(m.i, d.matrix); wp(m.x, m.s, 0, d.position); d.scale.setScalar(1e-4); d.updateMatrix(); iMo.setMatrixAt(m.i, d.matrix); }

      /* --- podio, sobre un montón de nieve con nubes --- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; pod.g.position.set(PX, 0, 0); esc.add(pod.g);
        hud.quita(); if (meta) meta.hidden = true; P.forEach((p, i) => { pon(i, 0, 0, false); PV[i].aro.visible = false; PV[i].g.visible = false; }); iB.count = iT.count = iS.count = iE.count = 0;
        if (linea) linea.visible = false; if (bCarga) bCarga.visible = false;
        const base = MINI.nube(K, 1); base.scale.set(6.4, 2.7, 5.4); base.position.set(0, -2.95, -.4); pod.g.add(base);
        const esce = K.cyl(5.7, 6, .5, '#f4f9ff', { raw: true }); esce.position.y = -.25; esce.receiveShadow = true; const fil = K.torus(5.72, .1, '#3b9cf2'); fil.rotation.x = PI / 2; fil.position.y = -.02; pod.g.add(esce, fil);
        for (const [x, z, s] of [[-5.2, -2.6, 1], [5.3, -2.4, .85], [-3.6, -4.2, .7], [3.9, -4.1, .75]]) { const pi = new T.Mesh(gPin(), matPin); pi.position.set(x, -.05, z); pi.scale.setScalar(s); pi.castShadow = true; pod.g.add(pi); }
        for (let i = 0; i < 9; i++) { const nb = MINI.nube(K, 2.5 + (i % 3) * 1.4); nb.position.set(-34 + i * 8.5 + (i % 2) * 3, -4 + (i * 37 % 11), -22 - (i * 53 % 30)); pod.g.add(nb); pod.items.push({ nb }); }
        const xs = [[-1.3, 1.3], [0, -2.5, 2.5], [-1.25, -3.75, 1.25, 3.75]][ord.length - 2] || [0], alt = [1.7, 1.25, .95, .68], pc = ['#ffc93d', '#dfe4ea', '#eda06a', '#f4f9ff'], tc = ['#b77700', '#6b7684', '#9a5320', '#7a8ba0'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.3;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], hh = alt[k], caja = K.box(2.15, hh, 2, pc[k], { r: .1 }); caja.position.set(x, hh / 2, 0); pod.g.add(caja);
          const cap = K.E(1.05, .16, .98, '#ffffff', { raw: true }); cap.position.set(x, hh + .02, 0); pod.g.add(cap);
          const tx = texto(String(k + 1), 128, 128, (c, w, h, s) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 60, 0, PI * 2); c.fill(); c.fillStyle = tc[k]; c.font = '600 86px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 64, 71); });
          const sz = Math.min(.42, hh * .36), pl = new T.Mesh(new T.CircleGeometry(sz, 32), new T.MeshBasicMaterial({ map: tx })); pl.position.set(x, hh / 2, 1.012); pod.g.add(pl); propios.push(pl.geometry, pl.material);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.08); o.fig.position.set(x, hh + .1, .15); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig); o.arms.forEach((a, s2) => { a.rotation.z = o.arm0[s2]; a.rotation.x = 0; });
          if (o.nieve) o.nieve.visible = false;
          pod.items.push({ o, k, h: hh, ult: k === ord.length - 1 && ord.length > 2, eq: eqv ? (gEq === 1 ? !P[pi].solo : P[pi].solo) : k === 0 });
        });
        sol.target.position.set(PX, 0, 0); sol.position.set(PX + 8, 19, 11);
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; co.el = .07; co.z = 0; sac = 0; encPodio();
      }
      let gPinC = null; const matPin = matV({ roughness: .75 });
      function gPin() { if (!gPinC) { const pc = [[new T.CylinderGeometry(.16, .22, 1, 6), '#7a5236', 0, .5]]; [[1.45, 1.7, 1.25], [1.12, 1.45, 2.2], [.8, 1.2, 3.05]].forEach(([r, h, y]) => { pc.push([new T.ConeGeometry(r, h, 9), '#2f7d5b', 0, y]); pc.push([new T.ConeGeometry(r * .72, h * .5, 9), '#f7fbff', 0, y + h * .3]); }); gPinC = funde(pc); } return gPinC; }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) { co.x = PX; co.y = 3.1; co.d = Math.max(9.5, (pod.ancho + .5) / (tf * asp)); pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(9.5, (pod.ancho + .9) / (tf * asp * f)); co.x = PX + (1 - f) * co.d * tf * asp; co.y = 2.35; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite(PX + (Math.random() - .5) * 13, 7.5, (Math.random() - .5) * 3 - .5, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        for (const it of pod.items) {
          if (it.nb) { it.nb.position.x += dt * .3; continue; }
          const o = it.o, f = o.fig.fig; o.fig.anim(tv + it.k, false);
          if (it.k === 0 || (eqv && it.eq)) { o.fig.position.y = it.h + .1 + Math.abs(Math.sin(tv * 5.2 + it.k)) * .3; gesto(o, 'feliz'); brazos(o, 2.5 + .28 * Math.sin(tv * 10 + it.k)); }
          else if (it.ult) { gesto(o, 'triste'); if (f && f.head) f.head.rotation.x = .26; }
          else if (it.k === 1) { gesto(o, 'feliz'); o.arms.forEach(a => { a.rotation.x = -1.15 + .22 * Math.sin(tv * 15); }); }
          else gesto(o, 'normal');
        }
        encPodio();
      }

      // sonidos limitados por cuadro (para que nada sature)
      const sn = f => { if (nSon++ < 4) f(); };
      const cerca = (s) => s > sLo - 4 && s < sHi + 4;
      return {
        cuadro, podio, az: () => azCam,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); Object.assign(co, cm); if (fase === 'intro') { co.d *= 1.6; } pose(); },
        nace(o) {},
        sale(o) {},
        rugido() { if (!demo && fase === 'juego') sn(() => { son.ruido(.9, 240, 90, .07, .7); son.tono(70, 48, .7, 'sine', .07); }); },
        golpe(p, o) {
          wp(p.x, p.s + .3, 1); ch.emite(v3.x, v3.y, v3.z, { n: 18 + Math.round(o.r * 10), col: ['#ffffff', '#e3f0fb', '#cfe3f5', p.j.col], vel: 3 + o.r * 2, arriba: 4.5, tam: .16 + o.r * .05, vida: .7 });
          p.sq = 1; const fuerte = o.r > 1;
          sn(() => { son.ruido(.32, 1800, 300, .2, .7); son.tono(fuerte ? 150 : 220, 70, .3, 'sine', .16); son.tono(620, 260, .26, 'triangle', .07, .05); });
          if (p.hum && !demo) { tPausa = .085; sac = Math.max(sac, .55 + o.r * .3); }
          else if (cerca(p.s)) sac = Math.max(sac, .2);
          if (o.tipo === 'tronco') son.tono(110, 70, .2, 'square', .05);
        },
        deshace(o) { wp(o.x, o.s, o.r); ch.emite(v3.x, v3.y, v3.z, { n: 10 + Math.round(o.r * 10), col: ['#ffffff', '#e3f0fb'], vel: 2.5 + o.r * 1.5, arriba: 3.5, tam: .15 + o.r * .05, vida: .6, rx: o.r }); },
        rompe(m, o) {
          wp(m.x, m.s, 1.1); ch.emite(v3.x, v3.y, v3.z, { n: 26, col: ['#ffffff', '#ffffff', '#e3f0fb', '#ff8a2a', '#e5484d'], vel: 3.8, arriba: 5, tam: .2, vida: .85, rx: .6 });
          const sb = somb.find(s => !s.m.visible); if (sb) { sb.m.visible = true; wp(m.x, m.s, 2.05, sb.m.position); sb.vx = (Math.random() - .5) * 3; sb.vy = 6.5; sb.vz = 1.5; sb.t = 0; sb.m.rotation.set(0, 0, 0); }
          m.pinta = true; if (cerca(m.s)) { sn(() => { son.ruido(.4, 1400, 250, .14, .6); son.tono(330, 120, .25, 'triangle', .06); }); sac = Math.max(sac, .25); }
        },
        arma(m) { m.pop = 0; if (cerca(m.s) && !demo) sn(() => son.notas([523, 784], .07, 'sine', .05)); },
        mareo(p) { if (p.hum || cerca(p.s)) sn(() => son.notas([988, 880, 988, 880], .06, 'sine', .035)); },
        salto(p) { p.sq = .6; sn(() => son.tono(320, 640, .14, 'triangle', p.hum ? .08 : .035)); },
        aterriza(p) { p.sq = .5; wp(p.x, p.s, .05); if (cerca(p.s)) ch.emite(v3.x, v3.y, v3.z, { n: 4, col: ['#ffffff', '#e3f0fb'], vel: 1.2, arriba: 1.2, tam: .1, vida: .35 }); if (p.hum) sn(() => son.ruido(.08, 900, 400, .05, 1)); },
        carga(p) { sn(() => son.tono(180, 420, CARGA_T, 'sine', .04)); },
        suelta() { if (bCarga) bCarga.visible = false; },
        lanza(p, r) { sn(() => { son.ruido(.35, 400, 1600, .1, .7); son.tono(260 - r * 80, 120, .3, 'triangle', .1); }); wp(ROL.x, L + 1.2, r); ch.emite(v3.x, v3.y, v3.z, { n: 10, col: ['#ffffff', '#e3f0fb'], vel: 2.4, arriba: 2.5, tam: .14, vida: .5 }); sac = Math.max(sac, .15 + r * .2); },
        llega(p, ya) {
          wp(p.x, p.s, 1.5); ch.emite(v3.x, v3.y, v3.z, { n: 30, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', p.j.col], vel: 3.5, arriba: 6, tam: .14, vida: 1.4, plano: true });
          son.notas([659, 880, 1175], .08, 'triangle', .12);
          if (eqv && conDom) { if (ya < NEC) ui.aviso('¡' + p.j.n + ' llegó! Falta ' + (NEC - ya), p.j.col, 1600); }
          if (prac && !eqv) ui.aviso('¡Llegaste! Otra vez desde abajo', p.j.col, 1500);
        },
        reinicia() { if (conDom) ui.aviso('¡Otra vuelta!', '#24496f', 1400); son.notas([523, 659], .08); },
        gana(g, quien) {
          son.notas([523, 659, 784, 1047], .1, 'triangle', .13); if (bCarga) bCarga.visible = false;
          if (!eqv) ui.aviso('¡' + g.j.n + ' llegó a la cima!', g.j.col, 2600);
          else if (quien === 1) ui.aviso('¡Llegaron a la cima!', MINI.EQUIPOS ? MINI.EQUIPOS[1].col : '#e5484d', 2600);
          else { ui.aviso(T_EQ - tJuego < .5 ? '¡Se acabó el tiempo! ' + g.j.n + ' cuidó la cima' : '¡' + g.j.n + ' cuidó la cima!', g.j.col, 2600); son.tono(880, 880, .6, 'square', .05); }
        },
        muestraHud() { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = false; if (meta) { meta.hidden = false; tMg = 0; } },
        cierra() {
          ch.cierra(); propios.forEach(x => x.dispose()); MINI.suelta(esc);
          if (conDom) { if (meta) meta.remove(); X.dom.classList.remove('cu-raiz', 'cu-lz0', 'cu-lz1'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!demo) {
        const sj = pSolo ? pSolo.j.n : '';
        const regla = eqv ? sj + ' está en la cima y lanza bolas de nieve. Los otros tres suben: si llegan ' + (NEC === 2 ? 'dos' : NEC) + ' antes de que se acabe el tiempo, gana su equipo.' : 'Sube la montaña nevada esquivando lo que rueda cuesta abajo. ¡El primero en llegar a la cima gana!';
        const pista = eqv ? sj + ': mantén el botón y la bola crece; al soltarla, rueda y sigue hacia donde te muevas.' : 'Si te pegan, ruedas un poco hacia abajo y te mareas: ¡nadie queda fuera!';
        X.ui.intro({ titulo: '¡Avalancha!', regla, accion: 'saltar', pista, espera: 3600 })
          .then(() => { if (hecho) return; fase = 'cuenta'; siembra(25); V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        // la fila de controles de un jugador (la tarjeta puede ordenarlas por equipo)
        const filaDe = j => [...X.dom.querySelectorAll('.mn-ctrl')].find(f => { const q = f.querySelector('.mn-quien'); return q && q.textContent === j.n; }) || null;
        if (rg) {
          const ley = MINI.el('div', 'cu-ley'); rg.after(ley);
          [['bolita', 'Bolitas y troncos', '¡sáltalos!'], ['grande', 'Bolas grandes', 'esquívalas'], ['muneco', 'Muñecos de nieve', 'escóndete detrás'], eqv ? ['reloj', 'El reloj', 'hay que llegar antes de que acabe'] : ['cima', 'La cima', 'el primero en llegar gana']].forEach(([ic, a, b]) => { const dv = MINI.el('div', null, null, ley); dv.innerHTML = SVG[ic]; MINI.el('b', null, a, dv); MINI.el('span', null, b, dv); });
          if (eqv && pSolo.hum) { const f = filaDe(pSolo.j); if (f) { const q = f.querySelectorAll('.mn-que'); if (q[0]) q[0].textContent = 'moverte de lado'; if (q[1]) q[1].textContent = 'mantén y suelta: lanzar'; } }
        }
        X.dom.querySelectorAll('.mn-ctrl').forEach(f => { const nd = f.classList.contains('mn-tac') && f.querySelector('.mn-nota'); if (nd) nd.textContent = pSolo && f === filaDe(pSolo.j) ? 'Con el dedo: arrastra de lado para apuntar; mantén el botón y suelta para lanzar' : 'Con el dedo: arrastra para moverte y toca el botón para saltar'; });
      } else { V.muestraHud(); }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, O, M, ROL, L, NIV, NIVR, eqv, solo, NEC, get fase() { return fase; }, get t() { return t; }, get tJuego() { return tJuego; }, get orden() { return orden; }, get hecho() { return hecho; }, get gEq() { return gEq; },
        salta(s) { tJuego = s; },
        acerca(m = 9) { P.forEach((p, i) => { if (!p.solo) p.s = Math.max(p.s, L - m - i * 1.5); }); },
        auto(i, niv = 3) { P[i].auto = true; P[i].hum = false; P[i].niv = niv; },
        empieza() { if (fase === 'intro' || fase === 'cuenta') { fase = 'juego'; if (V) V.muestraHud(); } }
      }
    };
  }
})();
