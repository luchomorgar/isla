'use strict';
/* Minijuego "Cucú al Segundo".
   En la relojería, un gran reloj cucú cuenta los segundos. Se ve un ratito y luego se cierran sus puertitas: cada quien sigue contando
   en su cabeza y aprieta su botón «¡Ya!» cuando cree que pasaron justo los segundos de la meta. Nadie ve cuándo aprietan los demás.
   Al final se abren las puertas y el reloj muestra el tiempo de cada uno, del más lejano al más cercano. Pasarse vale: gana quien
   quede más cerca. Tres rondas: 10 s, luego 7 s (y se tapa antes), y al final «reloj loco» (el tic-tac cambia de ritmo para
   despistar, pero el tiempo de verdad no cambia) que vale doble. Puntos por ronda: 3, 2, 1 y 0 (con 3 jugadores 3, 1, 0; con 2, 2 y 0),
   +1 si quedas a 0,05 s o menos. Empate: menos error sumado.
   En 2 contra 2 cuenta la suma de los errores del equipo; el equipo con menos error gana la ronda.
   Las máquinas cuentan como una persona: se equivocan más o menos según el nivel (y un poco más con el reloj loco). */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp } = MINI;
  const NOMBRE = 'Cucú al Segundo';
  const RONDAS = [
    { meta: 10, tapa: 3, loco: 0, x: 1, tit: '¡Para en 10 segundos!', sub: 'Mira el reloj… y cuando se tape, cuenta' },
    { meta: 6, tapa: 1.6, loco: 0, x: 1, tit: '¡Ahora en 6!', sub: 'Ojo: esta vez se tapa antes' },
    { meta: 8, tapa: 2.4, loco: 1, x: 2, tit: '¡Reloj loco en 8!', sub: 'El tic-tac te va a engañar · ¡vale doble!' }
  ];
  const VUELTA = 15, EXTRA = 3.5;                                   // segundos por vuelta de la aguja; cuánto se espera después de la meta
  const T_AN = 1.25, T_AND = .55, T_ALTO = .55, T_REV = .6, T_REVU = 1.45, T_PTS = 1.15, T_FIN = 2.1;
  const PTS = { 2: [2, 0], 3: [3, 1, 0], 4: [3, 2, 1, 0] };
  // Máquinas: cv = cuánto se equivocan (fracción de la meta, como una persona); sesgo = tendencia propia a adelantarse o atrasarse.
  // El nivel 3 no es de nadie: es la "persona buena" de las pruebas de equilibrio.
  const NIV = [{ cv: .13, sesgo: .05 }, { cv: .085, sesgo: .03 }, { cv: .05, sesgo: .018 }, { cv: .064, sesgo: .022 }];
  const EQC = (MINI.EQUIPOS || []).length === 2 ? MINI.EQUIPOS.map(e => e.col) : ['#2f7de1', '#e5484d'], EQN = ['azul', 'rojo'];
  const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += Math.random(); return (s - 2) * 1.73; };
  const sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const coma = (v, d = 2) => v.toFixed(d).replace('.', ',');
  const dif = e => (e > 0 ? '+' : e < 0 ? '−' : '±') + coma(Math.abs(e));
  const tonoE = e => Math.abs(e) <= .15 ? '#22a85a' : Math.abs(e) <= .5 ? '#e39a12' : '#e2501c';
  const tonoV = e => Math.abs(e) <= .15 ? '#5fe08e' : Math.abs(e) <= .5 ? '#ffc23d' : '#ff7a5a';

  /* ---------- lo que este juego le agrega a las pantallas ---------- */
  const CSS = `
.rj-raiz .mn-emb, .rj-raiz .mn-palo { display: none !important; }
.rj-top { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 9px; padding: 6px 7px 6px 14px; border-radius: 99px; background: var(--pan); box-shadow: 0 4px 0 var(--borde), 0 8px 20px rgba(40, 20, 10, .25); font: 600 17px/1 Fredoka, Nunito, sans-serif; color: var(--ink); white-space: nowrap; transition: opacity .25s; }
.rj-rd { display: flex; gap: 5px; } .rj-rd i { width: 11px; height: 11px; border-radius: 50%; background: #e6d6c4; } .rj-rd i.rj-on { background: #f2a516; box-shadow: 0 0 0 2px #ffe1a0; } .rj-rd i.rj-ok { background: #a8917f; }
.rj-meta { display: flex; align-items: center; gap: 6px; background: #2b1a24; color: #ffe9a6; border-radius: 99px; padding: 6px 13px 7px; font-size: 19px; }
.rj-meta small { font: 800 11px/1 Nunito, sans-serif; color: #d8c3a8; letter-spacing: .06em; text-transform: uppercase; }
.rj-x2 { background: #e2501c; color: #fff; border-radius: 99px; padding: 5px 9px 6px; font-size: 15px; }
.rj-j { position: absolute; left: 0; top: 0; display: grid; justify-items: center; gap: 3px; min-width: 74px; padding: 4px 9px 6px; border-radius: 14px; background: rgba(255, 251, 246, .96); border: 3px solid var(--c); box-shadow: 0 3px 0 rgba(50, 20, 20, .3), 0 6px 14px rgba(30, 10, 20, .25); white-space: nowrap; transition: box-shadow .2s; }
.rj-j b { display: flex; align-items: center; gap: 5px; font: 600 15px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.rj-j .rj-pt { font: 600 13px/1 Fredoka, Nunito, sans-serif; color: #fff; background: #f2a516; border-radius: 99px; padding: 2px 7px 3px; }
.rj-j .rj-st { display: flex; flex-direction: column; align-items: center; gap: 2px; font: 600 19px/1 Fredoka, Nunito, sans-serif; color: var(--dim); }
.rj-j .rj-st em { font: 700 13px/1 Nunito, sans-serif; font-style: normal; color: var(--dc, var(--dim)); }
.rj-j .rj-st.rj-zz { font-size: 14px; color: #8a776b; }
.rj-j.rj-va .rj-st { animation: rj-bum .45s cubic-bezier(.2, 1.6, .4, 1); color: var(--ink); }
.rj-j.rj-gana { box-shadow: 0 0 0 3px #ffd23f, 0 3px 0 rgba(50, 20, 20, .3), 0 6px 18px rgba(255, 200, 60, .6); }
.rj-j .rj-eq { position: absolute; top: -9px; left: 50%; transform: translateX(-50%); font: 800 10px/1 Nunito, sans-serif; color: #fff; background: var(--e); border-radius: 99px; padding: 2px 7px 3px; letter-spacing: .04em; text-transform: uppercase; }
.rj-ban { position: absolute; left: 0; top: 0; display: grid; justify-items: center; gap: 5px; padding: 10px 24px 13px; border-radius: 24px; background: rgba(255, 251, 246, .97); box-shadow: 0 5px 0 var(--borde), 0 14px 34px rgba(30, 10, 5, .4); text-align: center; font: 600 40px/1.02 Fredoka, Nunito, sans-serif; color: var(--c, #e2501c); white-space: nowrap; pointer-events: none; }
.rj-ban small { display: block; font: 700 16px/1.2 Nunito, sans-serif; color: var(--dim); }
.rj-ban.rj-pop { animation: rj-ban var(--d, 1.6s) cubic-bezier(.2, 1.4, .4, 1) both; }
.rj-pu { position: absolute; left: 0; top: 0; font: 600 22px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border: 3px solid #fff; border-radius: 99px; padding: 4px 12px 5px; box-shadow: 0 4px 10px rgba(30, 10, 20, .4); white-space: nowrap; pointer-events: none; opacity: 0; }
.rj-pu.rj-pop { animation: rj-pu 1.3s cubic-bezier(.2, 1.5, .4, 1) both; }
.rj-bts { position: absolute; inset: 0; pointer-events: none; transition: opacity .25s; }
.rj-bt { position: absolute; pointer-events: auto; display: grid; place-items: center; align-content: center; gap: 4px; width: 200px; height: 84px; border-radius: 24px; background: var(--c) !important; color: #fff !important; border: 4px solid #fff !important; box-shadow: 0 6px 0 rgba(40, 18, 30, .5), 0 10px 24px rgba(20, 8, 20, .35); font: 600 34px/1 Fredoka, Nunito, sans-serif !important; touch-action: none; transition: transform .07s, box-shadow .07s, filter .2s, opacity .2s, background .2s; text-shadow: 0 2px 0 rgba(0, 0, 0, .18); }
.rj-bt small { font: 800 14px/1 Nunito, sans-serif; opacity: .95; text-shadow: none; }
.rj-bt.rj-ap { transform: translateY(4px); box-shadow: 0 2px 0 rgba(40, 18, 30, .5), 0 6px 14px rgba(20, 8, 20, .3); }
.rj-bt.rj-off { filter: saturate(.35) brightness(1.05); opacity: .62; }
.rj-bt.rj-hecho { background: #fff !important; color: var(--c) !important; border-color: var(--c) !important; text-shadow: none; }
.rj-bt.rj-no { animation: rj-no .3s; }
.rj-tec { position: absolute; left: 50%; bottom: max(12px, env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; gap: 10px; transition: opacity .25s; }
.rj-te { display: flex; align-items: center; gap: 6px; background: rgba(255, 251, 246, .93); border-radius: 99px; padding: 5px 13px 5px 6px; box-shadow: 0 3px 0 rgba(0, 0, 0, .22); font: 700 14px/1 Nunito, sans-serif; color: var(--ink); white-space: nowrap; transition: background .2s; }
.rj-te i { width: 14px; height: 14px; border-radius: 50%; background: var(--c); }
.rj-te kbd { display: inline-grid; place-items: center; min-width: 26px; height: 26px; padding: 0 7px; border-radius: 8px; background: #fff; border: 1.5px solid #e2cfbf; box-shadow: 0 2px 0 #e2cfbf; font: 600 14px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.rj-te.rj-hecho { background: #fff; box-shadow: 0 0 0 2.5px var(--c), 0 3px 0 rgba(0, 0, 0, .22); }
.rj-te.rj-no { animation: rj-no .3s; }
.mn.rj-podio .rj-bts, .mn.rj-podio .rj-tec, .mn.rj-podio .rj-j, .mn.rj-podio .rj-top, .mn.rj-podio .rj-ban { display: none; }
.mn.rj-fin .rj-bts, .mn.rj-fin .rj-tec { opacity: 0; pointer-events: none; } .mn.rj-fin .rj-bt { pointer-events: none; }
@keyframes rj-bum { 0% { transform: scale(1.25); } 100% { transform: scale(1); } }
@keyframes rj-ban { 0% { opacity: 0; transform: scale(.3) rotate(-6deg); } 14% { opacity: 1; transform: scale(1.1) rotate(2deg); } 24% { transform: scale(1) rotate(-1deg); } 82% { opacity: 1; } 100% { opacity: 0; transform: scale(.94) translateY(-10px); } }
@keyframes rj-pu { 0% { opacity: 0; transform: scale(.3); } 15% { opacity: 1; transform: scale(1.15); } 25% { transform: scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translateY(-22px); } }
@keyframes rj-no { 25% { transform: translateX(-6px); } 50% { transform: translateX(6px); } 75% { transform: translateX(-3px); } }
@media (max-height: 520px) {
  .rj-top { font-size: 14px; padding: 4px 5px 4px 11px; gap: 7px; top: max(6px, env(safe-area-inset-top, 0px)); } .rj-meta { font-size: 16px; padding: 4px 10px 5px; } .rj-x2 { font-size: 13px; padding: 4px 7px 5px; }
  .rj-j { padding: 3px 7px 4px; border-width: 2.5px; border-radius: 12px; min-width: 64px; gap: 2px; } .rj-j b { font-size: 13px; } .rj-j .rj-st { font-size: 16px; } .rj-j .rj-pt { font-size: 12px; }
  .rj-ban { font-size: 30px; padding: 7px 18px 9px; border-radius: 18px; gap: 3px; } .rj-ban small { font-size: 13.5px; }
  .rj-bt { width: 160px; height: 70px; font-size: 28px !important; border-radius: 20px; } .rj-bt small { font-size: 12.5px; }
}
.rj-ver .rj-ban { font-size: clamp(28px, 8.6vw, 38px); white-space: normal; max-width: calc(100vw - 24px); padding: 9px 16px 11px; } .rj-ver .rj-ban small { font-size: 14.5px; }
.rj-ver .rj-j { min-width: 0; padding: 3px 6px 5px; } .rj-ver .rj-j b { font-size: 13.5px; gap: 3px; } .rj-ver .rj-j .rj-st { font-size: 17px; gap: 1px; } .rj-ver .rj-j .rj-st em { font-size: 12.5px; }
@media (prefers-reduced-motion: reduce) { .rj-ban, .rj-pu { animation-duration: .01s; } }`;
  let hojas = 0, hoja = null;
  function estilo(k) {
    hojas += k;
    if (hojas > 0 && !hoja) { hoja = document.createElement('style'); hoja.textContent = CSS; document.head.appendChild(hoja); }
    else if (hojas <= 0 && hoja) { hoja.remove(); hoja = null; hojas = 0; }
  }

  MINI.registra({ id: 'reloj', n: NOMBRE, d: 'Mira el reloj y, cuando se tape, aprieta justo a los 10 segundos. ¡Gana quien quede más cerca!', formatos: ['libre', '2v2'], palanca: false, crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, demo = X.demo, prac = !!X.practica;
    const fmt = X.formato === '2v2' && n === 4 ? '2v2' : 'libre';
    const eqs = fmt === '2v2' ? jug.map((j, i) => X.equipo && X.equipo[i] != null ? X.equipo[i] : i < 2 ? 0 : 1) : jug.map(() => -1);
    const NR = prac ? 1 : RONDAS.length;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(38, 16 / 9, .3, 200);
    const P = jug.map((j, i) => ({ j, i, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 3), eq: eqs[i], pts: 0, errT: 0, ya: false, tY: 0, err: 0, plan: 0, sesgo: 0, gan: 0, clav: false, zz: false, des: Math.random(), hist: [] }));
    P.forEach(p => { p.sesgo = gauss() * NIV[p.niv].sesgo; });
    let fase = 'intro', t = 0, tf = 0, tc = 0, r = -1, R = null, tapado = false, ordR = [], kR = -1, sumas = [0, 0], gEq = -1, orden = null, hecho = false, finOk, V = null, tTick = 0, podioYa = false;
    const fin = new Promise(ok => { finOk = ok; });

    /* ---------- reglas ---------- */
    function planea(p) {
      const L = NIV[p.niv], cv = L.cv * (R.loco ? 1.2 : 1) * (R.tapa < 2.5 ? 1.08 : 1);
      return clamp(R.meta * (1 + p.sesgo + gauss() * cv), Math.max(R.tapa + .5, R.meta * .55), R.meta + EXTRA - .05);
    }
    function nuevaRonda() {
      r++; R = RONDAS[r]; tc = 0; tapado = false; kR = -1; gEq = -1; fase = 'anuncio'; tf = 0;
      for (const p of P) { p.ya = false; p.tY = 0; p.err = 0; p.gan = 0; p.clav = false; p.zz = false; p.plan = p.hum ? 0 : planea(p); }
      if (V) V.ronda();
    }
    function aprieta(p, cuando) {
      if (fase !== 'corre' || p.ya) return false;
      p.ya = true; p.tY = clamp(cuando, 0, R.meta + EXTRA); return true;
    }
    function puntua() {
      for (const p of P) { p.err = Math.round((p.tY - R.meta) * 100) / 100; p.clav = Math.abs(p.err) <= .05 && !p.zz; p.errT += Math.abs(p.err); p.hist.push(p.err); }
      if (fmt === '2v2') {
        sumas = [0, 0]; for (const p of P) sumas[p.eq] += Math.abs(p.err);
        const a = Math.round(sumas[0] * 100), b = Math.round(sumas[1] * 100); gEq = a === b ? -1 : a < b ? 0 : 1;
        for (const p of P) p.gan = (p.eq === gEq ? 2 * R.x : 0) + (p.clav ? 1 : 0);
      } else {
        const tab = PTS[n] || PTS[4];
        for (const p of P) { const e = Math.abs(p.err), rk = P.filter(q => Math.abs(q.err) < e).length; p.gan = (tab[rk] || 0) * R.x + (p.clav ? 1 : 0); }
      }
      // se revela del más lejano al más cercano (el que gana la ronda, al último)
      ordR = P.slice().sort((a, b) => Math.abs(b.err) - Math.abs(a.err) || Math.random() - .5);
    }
    function alto() {
      for (const p of P) if (!p.ya) { p.ya = true; p.tY = R.meta + EXTRA; p.zz = true; }
      puntua(); fase = 'alto'; tf = 0; if (V) V.alto();
    }
    function ordenFinal() {
      if (fmt === '2v2') {
        const pts = P.map(p => p.pts * 1000 - p.errT), eq = P.map(p => p.eq);
        try { if (MINI.ordenEquipos) { const o = MINI.ordenEquipos(pts, eq); if (Array.isArray(o) && o.length === n && new Set(o).size === n) return o; } } catch (e) { /* sigue abajo */ }
        const tot = [0, 1].map(k => P.filter(p => p.eq === k).reduce((s, p) => s + pts[p.i], 0)), mejor = k => Math.max(...P.filter(p => p.eq === k).map(p => pts[p.i]));
        const ks = [0, 1].sort((a, b) => tot[b] - tot[a] || mejor(b) - mejor(a) || Math.random() - .5);
        return ks.flatMap(k => P.filter(p => p.eq === k).sort((a, b) => pts[b.i] - pts[a.i] || a.des - b.des).map(p => p.i));
      }
      return P.slice().sort((a, b) => b.pts - a.pts || a.errT - b.errT || a.des - b.des).map(p => p.i);
    }
    function cierraJuego() {
      orden = ordenFinal();
      if (pr) { hecho = true; finOk(orden); return; }
      if (prac) { hecho = true; finOk(orden); return; }
      fase = 'final'; tf = 0; if (V) V.final(orden);
    }
    function paso(dt) {
      t += dt; tf += dt;
      if (fase === 'anuncio') { if (tf >= (demo ? T_AND : T_AN)) { fase = 'corre'; tf = 0; tc = 0; if (V) V.arranca(); } }
      else if (fase === 'corre') {
        tc += dt;
        if (!tapado && tc >= R.tapa) { tapado = true; if (V) V.tapa(); }
        for (const p of P) if (!p.hum && !p.ya && tc >= p.plan) aprieta(p, p.plan);
        if (P.every(p => p.ya) || tc >= R.meta + EXTRA) alto();
      } else if (fase === 'alto') { if (tf >= T_ALTO) { fase = 'revela'; tf = 0; kR = 0; if (V) V.revela(ordR[0], 0, ordR.length === 1); } }
      else if (fase === 'revela') {
        const ult = kR === ordR.length - 1;
        if (tf >= (ult ? T_REVU : T_REV)) {
          if (!ult) { kR++; tf = 0; if (V) V.revela(ordR[kR], kR, kR === ordR.length - 1); }
          else { fase = 'puntos'; tf = 0; for (const p of P) p.pts += p.gan; if (V) V.puntos(); }
        }
      } else if (fase === 'puntos') { if (tf >= T_PTS) { if (r < NR - 1) nuevaRonda(); else cierraJuego(); } }
      else if (fase === 'final') {
        if (tf >= T_FIN && !podioYa) {
          podioYa = true;
          if (demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho || !V) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: (i) => { const p = P[i]; return (fmt === '2v2' ? 'Equipo ' + EQN[p.eq] + ' · ' : p.pts + (p.pts === 1 ? ' punto' : ' puntos') + ' · ') + 'error ' + coma(p.errT) + ' s'; } }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
    }
    function toca(p, extra = 0) {
      if (fase === 'corre') { if (aprieta(p, tc + extra) && V) V.listo(p); else if (V) V.noPuede(p, true); }
      else if (V && fase !== 'intro' && fase !== 'podio' && fase !== 'final') V.noPuede(p);
    }
    function tick(dt) {
      dt = Math.max(0, dt || 0); tTick = performance.now();
      for (const p of P) if (p.hum) { const e = X.ent.leer(p.i); if (e.ap) toca(p); }
      if (fase !== 'intro' && fase !== 'cuenta' && fase !== 'podio' && !hecho) paso(Math.min(dt, .25));
      if (V) V.cuadro(Math.min(dt, .05));
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const son = X.son, conDom = !demo, ch = MINI.chispas(esc, 420);
      const d = new T.Object3D(), col = new T.Color(), propios = [], quita = [];
      let W = 1280, H = 720, ver = false, sac = 0, tv = 0, corte = true, baseT = 0, base = null;
      if (conDom) { estilo(1); X.dom.classList.add('rj-raiz'); }
      esc.background = new T.Color('#3a2419'); esc.fog = new T.Fog('#3a2419', 24, 60); esc.environment = X.env;
      const hemi = new T.HemisphereLight('#fff1dc', '#5a3a28', 1.35), sol = new T.DirectionalLight('#fff3e0', 1.75);
      sol.position.set(3, 9, 8); sol.target.position.set(0, 1.5, 0); esc.add(hemi, sol, sol.target);

      /* ---------- piezas fundidas en una sola malla, con el color en los vértices ---------- */
      const pz = (g, c, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix(); return { g, c, m: d.matrix.clone() }; };
      function funde(ps) {
        let nv = 0; const gs = ps.map(q => { const g = q.g.index ? q.g.toNonIndexed() : q.g.clone(); g.applyMatrix4(q.m); nv += g.attributes.position.count; return g; });
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), co = new Float32Array(nv * 3); let o = 0;
        ps.forEach((q, u) => { const a = gs[u].attributes, kk = a.position.count; pos.set(a.position.array, o * 3); nor.set(a.normal.array, o * 3); col.set(q.c); for (let i = 0; i < kk; i++) { co[(o + i) * 3] = col.r; co[(o + i) * 3 + 1] = col.g; co[(o + i) * 3 + 2] = col.b; } o += kk; gs[u].dispose(); });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(co, 3)); propios.push(g); return g;
      }
      const mLam = new T.MeshLambertMaterial({ vertexColors: true }), mStd = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: 0, envMapIntensity: .7 });
      const mMet = new T.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .85, envMapIntensity: 1.3 });
      propios.push(mLam, mStd, mMet);
      const malla = (ps, m, padre = esc) => { const o = new T.Mesh(funde(ps), m); padre.add(o); return o; };
      const geos = [], G = g => { geos.push(g); return g; };
      const gCa = G(new T.BoxGeometry(1, 1, 1)), gRc = G(KIT.rboxGeo(1, 1, 1, .12, 3)), gCi = G(new T.CylinderGeometry(1, 1, 1, 20)), gCi6 = G(new T.CylinderGeometry(1, 1, 1, 6));
      const gBo = G(new T.SphereGeometry(1, 16, 12)), gCo = G(new T.ConeGeometry(1, 1, 14)), gTo = G(new T.TorusGeometry(1, .09, 10, 48));
      const cilZ = (c, x, y, z, r, h) => pz(gCi, c, x, y, z, PI / 2, 0, 0, r, h, r);

      /* ---------- sombras redondas ---------- */
      const cvS = document.createElement('canvas'); cvS.width = cvS.height = 64; { const c = cvS.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.55, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
      const txS = new T.CanvasTexture(cvS), gSom = G(new T.PlaneGeometry(1, 1).rotateX(-PI / 2)), mSom = new T.MeshBasicMaterial({ map: txS, color: '#1c0d08', transparent: true, opacity: .5, depthWrite: false }); propios.push(txS, mSom);
      const sombra = (padre, x, y, z, rx, rz = rx) => { const m = new T.Mesh(gSom, mSom); m.position.set(x, y + .012, z); m.scale.set(rx * 2, 1, rz * 2); m.renderOrder = 1; padre.add(m); return m; };

      /* ---------- la relojería: piso, pared, repisas con relojitos ---------- */
      const ZW = -3.1, PZ = 1.0;
      {
        const l = [];
        for (let i = -10; i < 10; i++) l.push(pz(gCa, i % 2 ? '#b27b4b' : '#a56f43', i + .5, -.1, 1.2, 0, 0, 0, .98, .2, 9.4));
        l.push(pz(gRc, '#b8433a', 0, .015, PZ + .1, 0, 0, 0, 9.4, .03, 2.7), pz(gRc, '#e7b04a', 0, .02, PZ + .1, 0, 0, 0, 9.0, .03, 2.3), pz(gRc, '#c9503f', 0, .028, PZ + .1, 0, 0, 0, 8.7, .03, 2.05));
        l.push(pz(gCa, '#e8c597', 0, 4.6, ZW, 0, 0, 0, 24, 9.6, .3), pz(gCa, '#8a5432', 0, .85, ZW + .2, 0, 0, 0, 24, 1.7, .2), pz(gCa, '#6d3f22', 0, 1.74, ZW + .3, 0, 0, 0, 24, .12, .22), pz(gCa, '#6d3f22', 0, .06, ZW + .32, 0, 0, 0, 24, .12, .2));
        for (let i = -9; i <= 9; i++) l.push(pz(gCa, '#dfb889', i * 1.3, 5.4, ZW + .16, 0, 0, 0, .42, 7.2, .02));
        // repisas con relojitos a los dos lados
        const reloj = (x, y, s, c1, c2) => {
          l.push(pz(gRc, c1, x, y + .45 * s, ZW + .45, 0, 0, 0, .72 * s, .9 * s, .4 * s), pz(gCi6, c2, x, y + 1.02 * s, ZW + .45, 0, PI / 6, 0, .52 * s, .3 * s, .3 * s));
          l.push(cilZ('#fff6e4', x, y + .52 * s, ZW + .66, .25 * s, .04), cilZ('#43342c', x, y + .52 * s, ZW + .69, .035 * s, .02), pz(gCa, '#43342c', x, y + .6 * s, ZW + .69, 0, 0, 0, .025 * s, .16 * s, .01), pz(gCa, '#43342c', x + .05 * s, y + .52 * s, ZW + .69, 0, 0, 0, .12 * s, .025 * s, .01));
          l.push(pz(gCa, '#c9a24a', x, y - .2 * s, ZW + .5, 0, 0, 0, .02, .4 * s, .02), pz(gBo, '#d9ac4e', x, y - .42 * s, ZW + .5, 0, 0, 0, .09 * s, .09 * s, .03));
        };
        for (const sx of [-1, 1]) {
          for (const y of [2.4, 4.3]) l.push(pz(gRc, '#7a4628', sx * 4.6, y, ZW + .4, 0, 0, 0, 2.6, .14, .6));
          reloj(sx * 3.9, 2.47, .9, sx < 0 ? '#c45b3b' : '#3f7fa8', '#5b3a24'); reloj(sx * 5.2, 2.47, .75, sx < 0 ? '#4f9a62' : '#d99b2b', '#6d3f22');
          reloj(sx * 4.4, 4.37, .8, sx < 0 ? '#e0a23a' : '#b5485a', '#5b3a24'); reloj(sx * 5.4, 4.37, .62, sx < 0 ? '#6c6fb5' : '#3f9e8f', '#6d3f22');
        }
        malla(l, mLam);
      }
      // engranajes de bronce que giran en la pared
      function engranaje(r, nd) {
        const l = [cilZ('#c79a3e', 0, 0, 0, r * .86, .14), cilZ('#a97f2c', 0, 0, .02, r * .32, .18), cilZ('#e2bd62', 0, 0, .03, r * .12, .2)];
        for (let i = 0; i < nd; i++) { const a = i / nd * TAU; l.push(pz(gCa, '#c79a3e', Math.cos(a) * r * .93, Math.sin(a) * r * .93, 0, 0, 0, a, r * .22, r * .2, .14)); }
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; l.push(pz(gCa, '#b08532', Math.cos(a) * r * .55, Math.sin(a) * r * .55, .03, 0, 0, a, r * .5, r * .12, .1)); }
        const m = new T.Mesh(funde(l), mMet); esc.add(m); return m;
      }
      const GEAR = [[-3.5, 6.3, 1.25, 16, .25], [3.4, 6.6, 1.0, 13, -.32], [-2.2, 7.6, .62, 9, .52], [2.3, 7.7, .55, 8, -.6]].map(([x, y, rr, nd, w]) => { const m = engranaje(rr, nd); m.position.set(x, y, ZW + .3); return { m, w }; });

      /* ---------- el gran reloj cucú ---------- */
      const reloj = new T.Group(); esc.add(reloj); reloj.position.set(0, 0, -1.75);
      const FY = 3.6, FR = 1.25, FZ = .58;             // centro y radio de la esfera (en el grupo del reloj)
      {
        const l = [], m = [];
        // caja de abajo con su ventana y la de arriba con la esfera
        l.push(pz(gRc, '#7b4526', 0, 1.1, 0, 0, 0, 0, 2.4, 2.2, .9), pz(gRc, '#8e5530', 0, .12, 0, 0, 0, 0, 2.7, .24, 1.05), pz(gCa, '#2b1710', 0, 1.15, .45, 0, 0, 0, 1.7, 1.55, .04));
        l.push(pz(gRc, '#a0603a', 0, 3.6, 0, 0, 0, 0, 3.5, 2.9, 1.1), pz(gRc, '#7b4526', 0, 2.2, .05, 0, 0, 0, 3.0, .18, 1.1), pz(gRc, '#7b4526', 0, 5.0, .05, 0, 0, 0, 3.7, .18, 1.2));
        // techo de dos aguas con su frontón y la puertita del cucú
        { const sh = new T.Shape(); sh.moveTo(-1.85, 0); sh.lineTo(1.85, 0); sh.lineTo(0, 1.15); sh.closePath(); const g = G(new T.ExtrudeGeometry(sh, { depth: .9, bevelEnabled: false })); l.push(pz(g, '#b46b40', 0, 5.08, -.45)); }
        for (const s of [-1, 1]) l.push(pz(gRc, '#5c2f1a', s * 1.03, 5.72, .05, 0, 0, -s * .555, 2.45, .16, 1.3), pz(gBo, '#3f7a3a', s * 1.6, 5.0, .62, 0, 0, 0, .2, .16, .08), pz(gBo, '#5aa04f', s * 1.45, 5.08, .64, 0, 0, 0, .14, .11, .06));
        l.push(pz(gRc, '#5c2f1a', 0, 5.22, .55, 0, 0, 0, .7, .08, .3), cilZ('#2b1710', 0, 5.55, .46, .25, .04), pz(gBo, '#3f7a3a', 0, 6.42, .1, 0, 0, 0, .22, .22, .2));
        // hojas talladas a los lados de la esfera
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) l.push(pz(gBo, i % 2 ? '#4f8d47' : '#3f7a3a', s * 1.58, 2.5 + i * .72, .55, 0, 0, s * .4, .16, .3, .08));
        // marcos dorados, pesas de piña y cadenas
        m.push(pz(gTo, '#e0b04a', 0, FY, FZ, 0, 0, 0, FR + .04, FR + .04, 1.4), pz(gTo, '#c79a3e', 0, 1.15, .47, 0, 0, 0, .95, .86, .8));
        for (const s of [-1, 1]) { m.push(pz(gCa, '#c9a24a', s * .55, 1.6, .44, 0, 0, 0, .025, .8, .025)); l.push(pz(gBo, '#5b3518', s * .55, 1.05, .45, 0, 0, 0, .13, .26, .13), pz(gCo, '#43250f', s * .55, 1.33, .45, PI, 0, 0, .11, .14, .11)); }
        malla(l, mStd, reloj); malla(m, mMet, reloj);
        sombra(esc, 0, 0, -1.6, 1.7, .8);
      }
      // péndulo
      const pend = new T.Group(); pend.position.set(0, 1.95, .5); reloj.add(pend);
      malla([pz(gCa, '#c9a24a', 0, -.55, 0, 0, 0, 0, .05, 1.1, .03), cilZ('#e0b04a', 0, -1.2, 0, .27, .05), cilZ('#fff2c4', 0, -1.2, .03, .14, .02)], mMet, pend);
      // la esfera: se pinta en un lienzo (números, meta, marcas de cada jugador y el visor digital)
      const cvF = document.createElement('canvas'); cvF.width = cvF.height = 512; const cf = cvF.getContext('2d');
      const txF = new T.CanvasTexture(cvF); txF.colorSpace = T.SRGBColorSpace; txF.anisotropy = 4; propios.push(txF);
      const mFace = new T.MeshBasicMaterial({ map: txF, toneMapped: false }); propios.push(mFace);
      const cara = new T.Mesh(G(new T.CircleGeometry(FR, 64)), mFace); cara.position.set(0, FY, FZ + .01); reloj.add(cara);
      const FUENTE = 'Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
      const ang = s => -PI / 2 + s / VUELTA * TAU;
      const CA = { s: 0, h: 0, txt: '', col: '#ffe9a6', eti: 'SEGUNDOS', dif: '', difC: '#fff', pins: [], meta: 10, nada: false };
      let caraK = '';
      function pintaCara() {
        const key = [CA.txt, CA.nada ? '-' : CA.s.toFixed(2), CA.h.toFixed(3), CA.col, CA.eti, CA.dif, CA.meta, CA.pins.map(q => q.s + q.c + (q.g ? 1 : 0)).join()].join('|'); if (key === caraK) return; caraK = key;
        const c = cf; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 512, 512); c.textAlign = 'center'; c.textBaseline = 'middle';
        let g = c.createRadialGradient(256, 210, 30, 256, 256, 256); g.addColorStop(0, '#fffdf6'); g.addColorStop(.85, '#f6ead3'); g.addColorStop(1, '#e8d3b0'); c.fillStyle = g; c.beginPath(); c.arc(256, 256, 256, 0, TAU); c.fill();
        // la meta: una franja dorada y su número encerrado
        c.strokeStyle = '#f5b82e'; c.lineWidth = 30; c.beginPath(); c.arc(256, 256, 226, ang(CA.meta - .42), ang(CA.meta + .42)); c.stroke();
        for (let i = 0; i < VUELTA * 5; i++) { const a = ang(i / 5), big = i % 5 === 0, r0 = big ? 210 : 228; c.strokeStyle = big ? '#43342c' : '#a8917c'; c.lineWidth = big ? 6 : 2.5; c.beginPath(); c.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0); c.lineTo(256 + Math.cos(a) * 244, 256 + Math.sin(a) * 244); c.stroke(); }
        for (let s = 0; s < VUELTA; s++) {
          const a = ang(s), x = 256 + Math.cos(a) * 178, y = 256 + Math.sin(a) * 178, es = s === CA.meta;
          if (es) { c.fillStyle = '#f5b82e'; c.beginPath(); c.arc(x, y, 27, 0, TAU); c.fill(); c.lineWidth = 4; c.strokeStyle = '#b77700'; c.stroke(); }
          c.font = '600 ' + (es ? 36 : 31) + 'px ' + FUENTE; c.fillStyle = es ? '#fff' : '#43342c'; c.fillText(String(s), x, y + 2);
        }
        // las marcas de cada jugador en el borde
        for (const q of CA.pins) { const a = ang(Math.min(q.s, VUELTA - .05)), x = 256 + Math.cos(a) * 226, y = 256 + Math.sin(a) * 226; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, q.g ? 19 : 15, 0, TAU); c.fill(); c.fillStyle = q.c; c.beginPath(); c.arc(x, y, q.g ? 14 : 11, 0, TAU); c.fill(); }
        // nombre (arriba), aguja, y el visor digital encima de la aguja (así nunca se tapa el número)
        c.font = '800 26px Nunito, sans-serif'; c.fillStyle = '#7b6553'; c.fillText(CA.eti, 256, 198);
        { const a = ang(Math.min(CA.h, VUELTA)); c.save(); c.translate(256, 256); c.rotate(a + PI / 2);
          c.fillStyle = 'rgba(40, 20, 10, .18)'; c.fillRect(-3, -200, 10, 250); c.fillStyle = '#2b1a24'; c.beginPath(); c.moveTo(-5, 52); c.lineTo(5, 52); c.lineTo(3.5, -186); c.lineTo(-3.5, -186); c.closePath(); c.fill();
          c.fillStyle = '#d8452f'; c.beginPath(); c.moveTo(0, -214); c.lineTo(10, -182); c.lineTo(-10, -182); c.closePath(); c.fill(); c.restore();
          c.fillStyle = '#e0b04a'; c.beginPath(); c.arc(256, 256, 15, 0, TAU); c.fill(); c.lineWidth = 3; c.strokeStyle = '#a8791f'; c.stroke(); }
        const vh = CA.dif ? 108 : 86;
        c.fillStyle = '#2b1a24'; c.beginPath(); c.roundRect(160, 278, 192, vh, 24); c.fill(); c.lineWidth = 5; c.strokeStyle = '#c79a3e'; c.stroke();
        c.font = '600 ' + (CA.txt ? 50 : 68) + 'px ' + FUENTE; c.fillStyle = CA.col; c.fillText(CA.txt || (CA.nada ? '–,––' : coma(Math.min(99.99, CA.s))), 256, 322);
        if (CA.dif) { c.font = '600 30px ' + FUENTE; c.fillStyle = CA.difC; c.fillText(CA.dif, 256, 364); }
        txF.needsUpdate = true;
      }
      // las puertitas que tapan la esfera
      const cvP = document.createElement('canvas'); cvP.width = 256; cvP.height = 512; {
        const c = cvP.getContext('2d'); c.fillStyle = '#9a5a34'; c.fillRect(0, 0, 256, 512);
        for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#a5643b' : '#8f522f'; c.fillRect(i * 51, 0, 51, 512); }
        c.lineWidth = 12; c.strokeStyle = '#6b3a20'; c.strokeRect(14, 14, 228, 484); c.lineWidth = 5; c.strokeStyle = '#e0b04a'; c.strokeRect(30, 30, 196, 452);
        c.fillStyle = '#f3e3c3'; c.beginPath(); c.arc(128, 220, 74, 0, TAU); c.fill(); c.lineWidth = 6; c.strokeStyle = '#6b3a20'; c.stroke();
        c.font = '600 120px ' + FUENTE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#c0392b'; c.fillText('?', 128, 228);
        c.fillStyle = '#e0b04a'; c.beginPath(); c.arc(128, 410, 16, 0, TAU); c.fill();
      }
      const cvR = document.createElement('canvas'); cvR.width = 128; cvR.height = 256; {
        const c = cvR.getContext('2d'); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#a5643b' : '#9a5a34'; c.fillRect(i * 32, 0, 32, 256); }
        c.lineWidth = 7; c.strokeStyle = '#6b3a20'; c.strokeRect(6, 6, 116, 244); c.lineWidth = 3; c.strokeStyle = '#e0b04a'; c.strokeRect(16, 16, 96, 224);
        c.fillStyle = '#3f7a3a'; for (const y of [70, 128, 186]) { c.beginPath(); c.ellipse(64, y, 18, 9, .5, 0, TAU); c.fill(); }
      }
      const txP = new T.CanvasTexture(cvP), txR = new T.CanvasTexture(cvR); txP.colorSpace = txR.colorSpace = T.SRGBColorSpace; propios.push(txP, txR);
      const mPu = new T.MeshLambertMaterial({ map: txP }), mPr = new T.MeshLambertMaterial({ map: txR }), mPb = new T.MeshLambertMaterial({ color: '#6b3a20' }); propios.push(mPu, mPr, mPb);
      const DW = 1.36, DH = 2.72, gP = G(new T.BoxGeometry(DW, DH, .07)), PUERTAS = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * DW, FY, FZ + .16); const m = new T.Mesh(gP, [mPb, mPb, mPb, mPb, mPu, mPr]); m.position.x = -s * DW / 2; g.add(m); reloj.add(g); return { g, s }; });
      let pK = 0, pObj = 0, pV = 0;                       // 0 abiertas, 1 cerradas (con resorte)
      // el pajarito cucú y su puertita
      const cucu = new T.Group(); reloj.add(cucu);
      malla([pz(gBo, '#ffcf3d', 0, 0, 0, 0, 0, 0, .2, .17, .22), pz(gBo, '#ffd95e', 0, .16, .12, 0, 0, 0, .14), pz(gCo, '#f07a1e', 0, .15, .3, PI / 2, 0, 0, .05, .12, .05), pz(gBo, '#2b1a24', .065, .2, .23, 0, 0, 0, .028), pz(gBo, '#2b1a24', -.065, .2, .23, 0, 0, 0, .028), pz(gBo, '#ff9db8', .09, .13, .22, 0, 0, 0, .03, .02, .01), pz(gBo, '#ff9db8', -.09, .13, .22, 0, 0, 0, .03, .02, .01), pz(gCo, '#e0a020', 0, .03, -.24, -PI / 2.4, 0, 0, .1, .18, .05)], mStd, cucu);
      const alas = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .17, .02, 0); malla([pz(gBo, '#f2b52a', s * .06, -.02, 0, 0, 0, 0, .1, .05, .14)], mStd, a); cucu.add(a); return a; });
      const pCu = new T.Group(); pCu.position.set(-.25, 5.55, .5); reloj.add(pCu); malla([cilZ('#c45b3b', .25, 0, 0, .24, .04), cilZ('#e07a52', .25, 0, .02, .17, .02), pz(gBo, '#e0b04a', .41, 0, .035, 0, 0, 0, .03)], mStd, pCu);
      malla([pz(gTo, '#e0b04a', 0, 5.55, .49, 0, 0, 0, .27, .27, .6)], mMet, reloj);
      let cuT = -1, cuDur = 1.2;
      const saleCucu = (dur = 1.2) => { cuT = 0; cuDur = dur; };

      /* ---------- los jugadores ---------- */
      const mats = P.map(p => { const m = new T.MeshStandardMaterial({ color: p.j.col, roughness: .45, metalness: .1, emissive: p.j.col, emissiveIntensity: 0 }); propios.push(m); return m; });
      const PS = P.map((p, i) => {
        const fig = X.figura(p.j); esc.add(fig); const F = fig.fig, base = new T.Mesh(gCi, mats[i]); base.scale.set(.5, .1, .5); esc.add(base);
        const so = sombra(esc, 0, 0, PZ, .62);
        return { fig, F, A: F.arms || [], base, so, x: 0, Hf: fig.H || 1.7, mood: 'mira', tMood: Math.random() * 1.5, reac: '', tReac: 0, ges: '', salto: 0, ph: Math.random() * 9 };
      });
      function dispone() {
        const k = MINI.forma(W, H), sp = MINI.mezcla(1.22, 1.85, k);
        PS.forEach((o, i) => { o.x = (i - (n - 1) / 2) * sp; o.base.position.set(o.x, .05, PZ); o.so.position.x = o.x; o.fig.position.set(o.x, .1, PZ); o.fig.rotation.set(0, -o.x * .06, 0); });
      }
      const gesto = (o, g) => { if (o.ges !== g) { o.ges = g; try { o.fig.gesto(g); } catch (e) { /* sin gesto */ } } };

      /* ---------- pantallas propias ---------- */
      const el = MINI.el, tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, PER = P.filter(p => p.hum);
      let topE = null, rdE = [], metaE = null, x2E = null, banE = null, bts = null, tecE = null; const cards = [], puE = [], btns = [], tecs = [];
      let modoBts = tactil, muestraUI = false, banT = 0, botTop = 0, ladoI = 0, ladoD = 0;
      if (conDom) {
        topE = el('div', 'rj-top', null, X.dom); topE.hidden = true;
        const rd = el('span', 'rj-rd', null, topE); for (let i = 0; i < NR; i++) rdE.push(el('i', null, null, rd));
        metaE = el('span', 'rj-meta', null, topE); x2E = el('span', 'rj-x2', '×2', topE); x2E.hidden = true;
        P.forEach(p => {
          const c = el('div', 'rj-j', null, X.dom); c.style.setProperty('--c', p.j.col); const b = el('b', null, p.j.n, c), pt = el('span', 'rj-pt', '0', b), st = el('span', 'rj-st', '…', c); c.hidden = true;
          if (p.eq >= 0) { const e = el('span', 'rj-eq', EQN[p.eq], c); e.style.setProperty('--e', EQC[p.eq]); }
          cards.push({ c, pt, st, v: 0 });
          const u = el('div', 'rj-pu', null, X.dom); u.style.setProperty('--c', p.j.col); puE.push(u);
        });
        banE = el('div', 'rj-ban', null, X.dom); banE.hidden = true;
        if (PER.length) {
          bts = el('div', 'rj-bts', null, X.dom); bts.hidden = true;
          PER.forEach(p => {
            const b = el('button', 'rj-bt rj-off', null, bts); b.type = 'button'; b.style.setProperty('--c', p.j.col); b.setAttribute('aria-label', p.j.n + ': ¡Ya!');
            const t1 = el('span', null, '¡Ya!', b), t2 = el('small', null, PER.length > 1 ? p.j.n : 'Espera…', b);
            const pulsa = e => { e.preventDefault(); e.stopPropagation(); b.classList.add('rj-ap'); setTimeout(() => b.classList.remove('rj-ap'), 110); toca(p, clamp((performance.now() - tTick) / 1000, 0, .05)); };
            b.addEventListener('pointerdown', pulsa); btns[p.i] = { b, t1, t2, p, k: '' };
          });
          tecE = el('div', 'rj-tec', null, X.dom); tecE.hidden = true;
          PER.forEach(p => { const tt = X.ent.textos(p.i), q = tt.esq[0]; if (!q) return; const e = el('div', 'rj-te', null, tecE); e.style.setProperty('--c', p.j.col); el('i', null, null, e); el('kbd', null, q.acc, e); if (tt.esq[1]) el('kbd', null, tt.esq[1].acc, e); const s = el('span', null, PER.length > 1 ? p.j.n + ': ¡Ya!' : '¡Ya!', e); tecs[p.i] = { e, s }; });
          if (!tactil) { const f = () => { modoBts = true; acomoda(); window.removeEventListener('touchstart', f, true); }; window.addEventListener('touchstart', f, true); quita.push(() => window.removeEventListener('touchstart', f, true)); }
        }
      }
      function cartel(txt, sub, ms = 1600, c = '#e2501c') {
        if (!conDom) return; banE.style.setProperty('--c', c); banE.textContent = ''; banE.appendChild(document.createTextNode(txt)); if (sub) el('small', null, sub, banE);
        banE.hidden = false; banE._t = null; banE.style.setProperty('--d', (ms / 1000) + 's'); banE.classList.remove('rj-pop'); void banE.offsetWidth; banE.classList.add('rj-pop'); banT = ms / 1000;
      }
      function ponTop() {
        if (!conDom || !R) return;
        rdE.forEach((e, i) => { e.className = i < r ? 'rj-ok' : i === r ? 'rj-on' : ''; });
        metaE.innerHTML = ''; el('small', null, 'Meta', metaE); metaE.appendChild(document.createTextNode(coma(R.meta) + ' s')); x2E.hidden = R.x < 2;
      }
      function ponCard(i, txt, e, zz) {
        if (!conDom) return; const c = cards[i]; c.st.textContent = ''; c.st.classList.toggle('rj-zz', !!zz);
        if (e == null) { c.st.textContent = txt; c.c.classList.remove('rj-va'); c.c._t = null; return; }
        c.st.appendChild(document.createTextNode(txt)); const m = el('em', null, zz ? '' : dif(e), c.st); m.style.setProperty('--dc', tonoE(e));
        c.c.classList.remove('rj-va'); void c.c.offsetWidth; c.c.classList.add('rj-va'); c.c._t = null;
      }
      function ponPts(pop) { if (!conDom) return; P.forEach((p, i) => { const c = cards[i]; if (c.v !== p.pts) { c.v = p.pts; c.pt.textContent = String(p.pts); if (pop && p.gan) { const u = puE[i]; u.textContent = '+' + p.gan; u._t = null; u.classList.remove('rj-pop'); void u.offsetWidth; u.classList.add('rj-pop'); u.t = 1.3; } } }); }
      function ponBotones() {
        if (!bts) return;
        for (const bb of btns) {
          if (!bb) continue; const p = bb.p; let kk, t2;
          if (fase === 'corre' && !p.ya) { kk = 'on'; t2 = 'a los ' + R.meta + ' s'; }
          else if (fase === 'corre' && p.ya) { kk = 'hecho'; t2 = '✓ ¡Listo!'; }
          else { kk = 'off'; t2 = fase === 'anuncio' ? 'Espera…' : PER.length > 1 ? p.j.n : ' '; }
          const clave = kk + t2; if (bb.k === clave) continue; bb.k = clave;
          bb.b.classList.toggle('rj-off', kk === 'off'); bb.b.classList.toggle('rj-hecho', kk === 'hecho'); bb.t1.textContent = kk === 'hecho' ? '✓' : '¡Ya!'; bb.t2.textContent = kk === 'hecho' ? '¡Listo!' : t2;
        }
        for (const q of tecs) if (q) { const p = P[tecs.indexOf(q)], h = fase === 'corre' && p.ya; if (q.h !== h) { q.h = h; q.e.classList.toggle('rj-hecho', h); q.s.textContent = h ? (PER.length > 1 ? p.j.n + ': ' : '') + '✓ ¡Listo!' : (PER.length > 1 ? p.j.n + ': ¡Ya!' : '¡Ya!'); } }
      }
      let sa = { arr: 8, aba: 8, izq: 6, der: 6 };
      function acomoda() {
        if (!conDom) return;
        if (topE) topE.hidden = !muestraUI;
        if (bts) {
          bts.hidden = !(modoBts && muestraUI); if (tecE) tecE.hidden = modoBts || !muestraUI;
          const bs = btns.filter(Boolean), m = bs.length, sb = Math.max(12, sa.aba), chico = H <= 520;
          botTop = H; ladoI = ladoD = 0;
          if (ver || m > 2) {
            const hh = ver ? (m > 2 ? 76 : 88) : 66, gap = 10, ww = m === 1 ? Math.min(340, W * .86) : Math.min(ver ? 999 : 190, (W - 24 - gap * (m - 1)) / m), x0 = (W - (ww * m + gap * (m - 1))) / 2;
            bs.forEach((bb, i) => { const s = bb.b.style; s.width = ww + 'px'; s.height = hh + 'px'; s.left = (x0 + i * (ww + gap)) + 'px'; s.top = (H - sb - 10 - hh) + 'px'; s.fontSize = m > 2 ? '26px' : ''; });
            botTop = H - sb - 10 - hh;
          } else {
            const hh = chico ? 70 : 84, ww = chico ? 160 : 200;
            bs.forEach((bb, i) => { const izq = m === 2 && i === 0, s = bb.b.style; s.width = ww + 'px'; s.height = hh + 'px'; s.fontSize = ''; s.top = (H - sb - hh) + 'px'; const li = Math.max(16, sa.izq + 6), ld = Math.max(16, sa.der + 6); s.left = izq ? li + 'px' : (W - ld - ww) + 'px'; if (izq) ladoI = li + ww; else ladoD = ld + ww; });
          }
        }
      }

      /* ---------- sonidos (todo sintetizado) ---------- */
      const S = {
        tic(a) { son.tono(a ? 2350 : 1720, a ? 2150 : 1580, .03, 'square', .028); son.ruido(.025, 3400, 2600, .045, 4); },
        latido() { son.tono(70, 44, .14, 'sine', .22); son.tono(64, 40, .12, 'sine', .14, .17); },
        puerta() { son.ruido(.16, 1200, 260, .17, .7); son.tono(150, 80, .18, 'triangle', .15); son.tono(300, 200, .06, 'square', .03, .05); },
        abre() { son.ruido(.3, 400, 2600, .08, 1); son.tono(260, 620, .18, 'triangle', .06); },
        cucu() { son.tono(784, 770, .17, 'sine', .17); son.tono(1568, 1540, .17, 'sine', .025); son.tono(622, 610, .28, 'sine', .17, .22); son.tono(1244, 1220, .28, 'sine', .025, .22); },
        ya() { son.tono(880, 1320, .07, 'triangle', .11); son.ruido(.03, 3000, 2000, .05, 2); },
        no() { son.tono(220, 180, .08, 'square', .03); },
        rueda(u) { son.tono(1300 + u * 900, 1250 + u * 900, .018, 'square', .022); },
        para(e) { const a = Math.abs(e); if (a <= .05) son.notas([784, 988, 1175, 1568], .07, 'triangle', .11); else if (a <= .2) son.notas([784, 988, 1175], .07, 'triangle', .1); else if (a <= .6) { son.tono(660, 660, .12, 'triangle', .1); son.tono(523, 523, .2, 'triangle', .08, .1); } else { son.tono(196, 150, .32, 'sawtooth', .07); son.tono(185, 140, .32, 'square', .03); } },
        redoble(dur) { for (let i = 0; i < dur / .05; i++) son.ruido(.045, 280, 200, .045 + i * .003, .9, i * .05); },
        fanfarria() { son.notas([523, 659, 784, 1047], .11, 'square', .06); son.notas([262, 330, 392, 523], .11, 'triangle', .07); },
        punto() { son.notas([880, 1320], .07, 'triangle', .07); }
      };

      /* ---------- estado de la vista ---------- */
      const co = { x: 0, y: 4, z: 14, lx: 0, ly: 2.4, lz: 0, fov: 38 }, cm = Object.assign({}, co);
      let rv = null, pend0 = 0, pendW = 1, pendObj = 1, pendT = 0, sigTic = 0, sigLat = 0, loco = 0, tGol = 0, pod = null, festejo = -1;

      function ronda() {
        CA.s = 0; CA.h = 0; CA.nada = false; CA.col = '#ffe9a6'; CA.eti = 'SEGUNDOS'; CA.dif = ''; CA.pins = []; CA.meta = R.meta; pintaCara();
        pObj = 0; rv = null; festejo = -1; loco = 0; pendObj = TAU / (1.05 + Math.random() * .45); sigTic = 0;
        PS.forEach(o => { o.reac = ''; o.mood = 'mira'; o.tMood = .8 + Math.random(); });
        P.forEach((p, i) => { ponCard(i, '…'); if (conDom) cards[i].c.classList.remove('rj-gana'); });
        ponTop(); cartel(R.tit, (NR > 1 ? 'Ronda ' + (r + 1) + ' de ' + NR + ' · ' : '') + R.sub, 1450, R.loco ? '#7a52d6' : '#e2501c');
        if (conDom) X.dom.classList.remove('rj-fin');
      }
      function arranca() { saleCucu(.9); S.cucu(); sac = Math.max(sac, .12); }
      function tapa() { pObj = 1; S.puerta(); sac = Math.max(sac, .35); cartel('¡Se tapó!', 'Sigue contando en tu cabeza…', 1300, '#8a5432'); if (R.loco) loco = 1; sigLat = .3; }
      function alto() {
        pObj = 0; S.abre(); setTimeout(() => { if (V) S.cucu(); }, 120); saleCucu(1.1); CA.nada = true; CA.eti = '¡ALTO!'; CA.h = 0; pintaCara(); loco = 0;
        cartel('¡Alto!', null, 900, '#d8452f'); if (conDom) X.dom.classList.add('rj-fin');
        PS.forEach(o => { o.mood = 'espera'; o.tMood = 9; });
      }
      function revela(p, k, ult) {
        rv = { p, k, ult, t: 0, pre: ult ? .3 : 0, dur: ult ? .85 : .38, listo: false, sig: 0 };
        CA.nada = false; CA.s = 0; CA.col = p.j.col; CA.eti = p.j.n.toUpperCase(); CA.dif = ''; pintaCara();
        if (ult) S.redoble(rv.pre + rv.dur);
        PS[p.i].base.scale.set(.62, .1, .62);
      }
      function paraRev() {
        const p = rv.p, o = PS[p.i], e = p.err; rv.listo = true; CA.s = p.zz ? p.tY : p.tY; CA.dif = p.zz ? '¡Se durmió!' : dif(e) + ' s'; CA.difC = p.zz ? '#d8c3a8' : tonoV(e); CA.h = p.tY; CA.pins.push({ s: p.tY, c: p.j.col, g: rv.ult }); pintaCara();
        S.para(p.zz ? 9 : e); ponCard(p.i, p.zz ? '¡Se durmió!' : coma(p.tY) + ' s', p.zz ? 0 : e, p.zz);
        const a = Math.abs(e);
        o.reac = p.zz ? 'zz' : a <= .2 ? 'festeja' : a <= .6 ? 'wow' : 'triste'; o.tReac = rv.ult ? 3 : 1.8; o.salto = a <= .2 ? .5 : 0;
        if (a <= .2) ch.emite(o.x, 1.9, PZ, { n: 16, col: [p.j.col, '#ffe08a', '#ffffff'], vel: 2.4, arriba: 3, tam: .07, vida: .7 });
        if (a > .6) sac = Math.max(sac, .2);
        if (p.clav) cartel('¡Clavado!', p.j.n + ': ' + dif(e) + ' s · +1 punto', 1200, p.j.col);
      }
      function puntos() {
        ponPts(true); S.punto();
        const tops = fmt === '2v2' ? P.filter(p => p.eq === gEq) : P.filter(p => Math.abs(p.err) === Math.min(...P.map(q => Math.abs(q.err))));
        const g = ordR[ordR.length - 1];
        if (fmt === '2v2') cartel(gEq < 0 ? '¡Empate!' : '¡Gana el equipo ' + EQN[gEq] + '!', 'Error sumado · azul ' + coma(sumas[0]) + ' s · rojo ' + coma(sumas[1]) + ' s', 1400, gEq < 0 ? '#e2501c' : EQC[gEq]);
        else if (tops.length > 1) cartel('¡Empate!', tops.map(p => p.j.n).join(' y ') + ' a ' + coma(Math.abs(g.err)) + ' s', 1400);
        else cartel('¡' + g.j.n + ' gana la ronda!', 'a solo ' + coma(Math.abs(g.err)) + ' s de la meta', 1400, g.j.col);
        festejo = 1; tops.forEach(p => { PS[p.i].reac = 'festeja'; PS[p.i].tReac = 2.2; if (conDom) cards[p.i].c.classList.add('rj-gana'); });
        P.forEach((p, i) => { if (!tops.includes(p)) { PS[i].reac = 'aplaude'; PS[i].tReac = 1.8; } });
        S.fanfarria(); saleCucu(1.3); setTimeout(() => { if (V) S.cucu(); }, 200);
        for (let i = 0; i < 3; i++) ch.emite(0, FY + 1.3, -1.1, { n: 22, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 3, arriba: 3.5, tam: .07, vida: 1.6, g: 6, plano: true });
      }
      function finalV(ord) {
        const g = P[ord[0]]; cartel(fmt === '2v2' ? '¡Gana el equipo ' + EQN[g.eq] + '!' : '¡' + g.j.n + ' gana!', fmt === '2v2' ? null : g.pts + ' puntos', 2100, fmt === '2v2' ? EQC[g.eq] : g.j.col); S.fanfarria();
        PS.forEach((o, i) => { o.reac = fmt === '2v2' ? (P[i].eq === g.eq ? 'festeja' : 'triste') : i === ord[0] ? 'festeja' : 'aplaude'; o.tReac = 3; });
        if (conDom) X.dom.classList.add('rj-fin');
      }
      function listo(p) { S.ya(); const bb = btns[p.i]; if (bb) bb.k = ''; }
      function noPuede(p, ya) { const bb = btns[p.i]; if (bb) { bb.b.classList.remove('rj-no'); void bb.b.offsetWidth; bb.b.classList.add('rj-no'); } const q = tecs[p.i]; if (q) { q.e.classList.remove('rj-no'); void q.e.offsetWidth; q.e.classList.add('rj-no'); } if (!ya) S.no(); }

      /* ---------- podio ---------- */
      function podio(ord) {
        if (conDom) X.dom.classList.add('rj-podio');
        pod = new T.Group(); esc.add(pod); pod.position.set(0, 0, PZ + .1);
        const xs = [[-.85, .85], [0, -1.7, 1.7], [-.85, -2.55, .85, 2.55]][ord.length - 2] || [0], hs = fmt === '2v2' ? [.85, .85, .34, .34] : [1.0, .68, .46, .3];
        const l = [], cvN = document.createElement('canvas'); cvN.width = 512; cvN.height = 128; const cn = cvN.getContext('2d'); cn.textAlign = 'center'; cn.textBaseline = 'middle';
        ord.forEach((pi, kk) => { const x = xs[kk], h = hs[Math.min(kk, 3)], kc = fmt === '2v2' ? (kk < 2 ? 0 : 2) : kk; l.push(pz(gRc, ['#ffc93d', '#dfe4ea', '#eda06a', '#d9c2ad'][kc], x, h / 2, 0, 0, 0, 0, 1.3, h, 1.1), pz(gRc, '#fff8ea', x, h + .02, 0, 0, 0, 0, 1.34, .05, 1.14)); });
        malla(l, mStd, pod);
        ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'].forEach((c, i) => { const ox = i * 128 + 64; cn.fillStyle = c; cn.beginPath(); cn.arc(ox, 64, 56, 0, TAU); cn.fill(); cn.fillStyle = '#fff'; cn.beginPath(); cn.arc(ox, 64, 44, 0, TAU); cn.fill(); cn.fillStyle = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'][i]; cn.font = '600 64px ' + FUENTE; cn.fillText(String(i + 1), ox, 68); });
        const txN = new T.CanvasTexture(cvN); txN.colorSpace = T.SRGBColorSpace; const mN = new T.MeshBasicMaterial({ map: txN, transparent: true, toneMapped: false }); propios.push(txN, mN);
        ord.forEach((pi, kk) => { const o = PS[pi], x = xs[kk], h = hs[Math.min(kk, 3)], nk = fmt === '2v2' ? (kk < 2 ? 0 : 2) : kk; o.x = x; o.podY = h; o.fig.position.set(x, h, 0); o.fig.rotation.set(0, 0, 0); pod.add(o.fig); o.base.visible = false; o.so.visible = false; o.kk = kk;
          const q = Math.min(.44, h * .82), g = new T.PlaneGeometry(q, q), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, (nk + u.getX(i)) / 4); geos.push(g); const m = new T.Mesh(g, mN); m.position.set(x, h * .5, .565); pod.add(m); sombra(pod, x, 0, .05, .85); });
        pObj = 0; corte = true; S.fanfarria();
        const g = P[ord[0]]; CA.eti = fmt === '2v2' ? 'EQUIPO ' + EQN[g.eq].toUpperCase() : '¡' + g.j.n.toUpperCase() + '!'; CA.txt = fmt === '2v2' ? '¡Ganan!' : g.pts + ' pts'; CA.col = fmt === '2v2' ? EQC[g.eq] : g.j.col; CA.dif = ''; CA.h = 0; CA.pins = []; pintaCara();
      }

      /* ---------- cámara ---------- */
      function puntosBase() {
        // en la ventanita (demo) y en pantallas bajitas se deja afuera la punta del techo: así el reloj y los muñecos se ven más grandes
        const bajo = demo || (H <= 520 && W > H), l = [[-1.9, 0, -1.2], [1.9, 0, -1.2], [-2.05, bajo ? 4.6 : 5.0, -1.1], [2.05, bajo ? 4.6 : 5.0, -1.1], [0, demo ? 4.9 : bajo ? 5.85 : 6.45, -1.6], [-1.85, 3.6, -1.1], [1.85, 3.6, -1.1]];
        for (const o of PS) l.push([o.x - .5, demo ? .3 : 0, PZ + .55], [o.x + .5, demo ? .3 : 0, PZ + .55], [o.x, o.Hf + .2, PZ]);
        return l;
      }
      function encuadra(pts, el2, fov, mg, yM) {
        const q = MINI.encuadre(cam, pts, { az: 0, el: el2, W, H, fov, y: yM, margen: mg }), ce = Math.cos(el2);
        return { x: q.x, y: q.y + Math.sin(el2) * q.d, z: q.z + ce * q.d, lx: q.x, ly: q.y, lz: q.z, fov };
      }
      function margen(extraAba) {
        const m = { arr: sa.arr + 4, aba: sa.aba + 4, izq: sa.izq + 4, der: sa.der + 4 };
        if (conDom) {
          if (topE && !topE.hidden) m.arr = Math.max(m.arr, (topE.offsetTop || 10) + (topE.offsetHeight || 40) + 8);
          if (bts && !bts.hidden) { if (botTop < H) m.aba = Math.max(m.aba, H - botTop + 8); if (ladoI) m.izq = Math.max(m.izq, ladoI + 8); if (ladoD) m.der = Math.max(m.der, ladoD + 8); }
          else if (tecE && !tecE.hidden) m.aba = Math.max(m.aba, 56);
          m.aba += extraAba;
        }
        return m;
      }
      function camara(dt) {
        const k = MINI.forma(W, H);
        if (fase === 'podio' && pod) {
          const m = margen(0); const re = X.dom.querySelector('.mn-res');
          if (re) { const b = re.getBoundingClientRect(), b0 = X.dom.getBoundingClientRect(); if (ver || b.left - b0.left < W * .45) m.aba = Math.max(m.aba, H - (b.top - b0.top) + 10); else m.der = Math.max(m.der, W - (b.left - b0.left) + 14); }
          const l = [[-2.0, 2.3, -1.1], [2.0, 2.3, -1.1], [0, 5.6, -1.2], [-3.6, 0, PZ + .9], [3.6, 0, PZ + .9]]; for (const o of PS) l.push([o.x - .7, 0, PZ + .7], [o.x + .7, 0, PZ + .7], [o.x, o.podY + o.Hf + .15, PZ + .1]);
          Object.assign(cm, encuadra(l, MINI.mezcla(.36, .26, k), MINI.mezcla(44, 34, k), m, 1.8));
        } else {
          baseT -= dt; if (!base || baseT <= 0) { if (conDom) { const m = MINI.margenes(X.dom, { hud: '.rj-nada' }); if (m.aba !== sa.aba || m.arr !== sa.arr || m.izq !== sa.izq || m.der !== sa.der) { sa = m; acomoda(); } } base = encuadra(puntosBase(), MINI.mezcla(.3, .17, k), MINI.mezcla(46, 34, k), margen(H <= 520 ? 46 : 56), 2.4); baseT = .5; }
          Object.assign(cm, base);
          if (fase === 'intro' || fase === 'cuenta') { const a = fase === 'intro' ? .16 * Math.sin(tv * .35) : 0, dx = cm.x - cm.lx, dz = cm.z - cm.lz, c = Math.cos(a), s = Math.sin(a); cm.x = cm.lx + dx * c + dz * s; cm.z = cm.lz - dx * s + dz * c; }
          if (fase === 'corre' && tapado) { const u = clamp(tc / (R.meta + 2), 0, 1); cm.fov *= 1 - .05 * u; }
          if (fase === 'revela' && rv && rv.ult) cm.fov *= .97;
        }
        const kk = corte ? 1 : 1 - Math.exp(-dt * 3); corte = false;
        for (const c of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov']) co[c] += (cm[c] - co[c]) * kk;
        cam.fov = co.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
        cam.position.set(co.x, co.y, co.z); if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .2; cam.position.y += (Math.random() - .5) * sac * .2; }
        cam.lookAt(co.lx, co.ly, co.lz); cam.updateMatrixWorld();
      }

      /* ---------- cada cuadro ---------- */
      const ojo = (x, y, z) => MINI.aPantalla(x, y, z, cam, W, H);
      const tamDe = e => { if (e._t == null || tv - e._t > .4 || tv < e._t) { e._w = e.offsetWidth; e._h = e.offsetHeight; e._t = tv; } return e; };
      function pon(e, px, py) { if (e._px != null && Math.abs(e._px - px) < .5 && Math.abs(e._py - py) < .5) return; e._px = px; e._py = py; e.style.translate = px.toFixed(1) + 'px ' + py.toFixed(1) + 'px'; }
      function ancla(e, x, y, z, ax, ay, dx = 0, dy = 0) {
        const s = ojo(x, y, z); if (!s[2]) { if (e.style.visibility !== 'hidden') e.style.visibility = 'hidden'; return; } if (e.style.visibility) e.style.visibility = '';
        tamDe(e); const w = e._w, h = e._h; let px = s[0] - w * ax + dx, py = s[1] - h * ay + dy; px = clamp(px, 6, W - w - 6); py = clamp(py, 6, H - h - 6); pon(e, px, py); return [px, py, w, h];
      }
      function cuadro(dt) {
        tv += dt; sac = Math.max(0, sac - dt * 2.2);
        // reloj: aguja y visor mientras se ve
        if (fase === 'corre' || fase === 'anuncio') {
          const s = fase === 'corre' ? tc : 0;
          if (!tapado) { CA.s = s; CA.h = s; pintaCara(); }
        }
        // la revelación: la aguja corre hasta el tiempo de cada uno
        if (rv && fase === 'revela') {
          rv.t += dt; const u = clamp((rv.t - rv.pre) / rv.dur, 0, 1), e2 = rv.ult ? 1 - Math.pow(1 - u, 3) : 1 - Math.pow(1 - u, 2.2), s = rv.p.tY * e2;
          if (!rv.listo) {
            if (rv.t >= rv.pre) { CA.s = s; CA.h = s; pintaCara(); rv.sig -= dt; if (rv.sig <= 0) { rv.sig = rv.ult ? .06 + u * .08 : .045; S.rueda(u); } }
            if (u >= 1) paraRev();
          }
        }
        // puertas con resorte
        { const ac = (pObj - pK) * 150 - pV * 15; pV += ac * dt; pK += pV * dt; const a = 2.62 * (1 - clamp(pK, -.08, 1.06)); PUERTAS.forEach(q => { q.g.rotation.y = q.s * a; }); }
        // péndulo y tic-tac (en el reloj loco cambia de ritmo para despistar)
        if (loco) { pendT -= dt; if (pendT <= 0) { pendT = .45 + Math.random() * .9; pendObj = TAU / (Math.random() < .5 ? .45 + Math.random() * .4 : 1.4 + Math.random() * .9); } }
        pendW += (pendObj - pendW) * Math.min(1, dt * (loco ? 4 : 1.5)); const fa = pend0; pend0 += dt * pendW;
        pend.rotation.z = Math.sin(pend0) * .32;
        if (fase === 'corre' && Math.floor(fa / PI) !== Math.floor(pend0 / PI)) { sigTic ^= 1; S.tic(sigTic); }
        if (fase === 'corre' && tapado) { sigLat -= dt; if (sigLat <= 0) { sigLat = .72 + Math.random() * .4; S.latido(); } }
        reloj.rotation.z = loco ? Math.sin(tv * 7.3) * .025 + Math.sin(tv * 2.1) * .015 : reloj.rotation.z * .9;
        reloj.scale.y = loco ? 1 + Math.sin(pend0 * 2) * .012 : 1;
        GEAR.forEach(q => { q.m.rotation.z += dt * q.w * (pendW / 4.8) * (loco ? 1.6 : 1); });
        // cucú
        if (cuT >= 0) {
          cuT += dt; const u = cuT / cuDur, sal = u < .18 ? sm(u / .18) : u > .78 ? 1 - sm((u - .78) / .22) : 1, rebote = Math.sin(cuT * 22) * Math.exp(-cuT * 6) * .08;
          cucu.position.set(0, 5.5, .2 + sal * .55 + rebote); cucu.visible = sal > .02; pCu.rotation.y = -sal * 1.9; alas.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * (.3 + Math.abs(Math.sin(cuT * 26)) * .9 * sal); });
          cucu.rotation.x = -.25 * Math.sin(cuT * 16) * sal; if (cuT >= cuDur) { cuT = -1; cucu.visible = false; pCu.rotation.y = 0; }
        } else cucu.visible = false;
        // jugadores
        PS.forEach((o, i) => {
          const p = P[i], A = o.A, F = o.F; o.salto = Math.max(0, o.salto - dt); o.tReac -= dt; o.tMood -= dt;
          if (fase === 'podio') return;
          if (o.tReac <= 0 && o.reac) o.reac = '';
          let modo = false, g = 'normal';
          if (o.reac === 'festeja') { modo = 'festeja'; g = 'risa'; }
          else if (o.reac === 'triste') { modo = 'triste'; g = 'triste'; }
          else if (o.reac === 'wow') g = 'wow';
          else if (o.reac === 'zz') { modo = 'triste'; g = 'enojo'; }
          else if (o.reac === 'aplaude') g = 'feliz';
          else if (fase === 'corre' && tapado) {
            if (o.tMood <= 0) { o.mood = ['mira', 'nervio', 'cuenta', 'muerde', 'nervio', 'mira'][Math.floor(Math.random() * 6)]; o.tMood = .9 + Math.random() * 1.6; }
            g = o.mood === 'nervio' ? 'wow' : o.mood === 'muerde' ? 'enojo' : 'normal';
          } else g = fase === 'corre' || fase === 'anuncio' ? 'wow' : 'feliz';
          o.fig.anim(tv + o.ph, modo);
          const hop = o.salto > 0 ? Math.sin(o.salto / .5 * PI) * .25 : 0;
          o.fig.position.y = .1 + hop + (o.reac === 'festeja' ? 0 : 0);
          if (!modo && A.length > 1 && F.head) {
            const mira = () => { F.head.rotation.x = -.42; F.head.rotation.y = clamp(-o.x * .22, -.5, .5); };
            if (o.reac === 'aplaude') { A[0].rotation.x = A[1].rotation.x = -1.3; A[0].rotation.z = .2 + .3 * Math.abs(Math.sin(tv * 14 + i)); A[1].rotation.z = -A[0].rotation.z; }
            else if (o.reac === 'wow') { A[0].rotation.x = A[1].rotation.x = -2.5; A[0].rotation.z = .45; A[1].rotation.z = -.45; }
            else if (fase === 'corre' && tapado) {
              const b = Math.sin(tv * 9 + o.ph) * .04;
              if (o.mood === 'mira') mira();
              else if (o.mood === 'nervio') { A[0].rotation.x = A[1].rotation.x = -.95 + b; A[0].rotation.z = -.25; A[1].rotation.z = .25; o.fig.position.y += Math.abs(Math.sin(tv * 10 + o.ph)) * .025; }
              else if (o.mood === 'cuenta') { A[1].rotation.x = -1.7 + Math.abs(Math.sin(tv * 5.3 + o.ph)) * .25; A[1].rotation.z = -.15; F.head.rotation.z = Math.sin(tv * 5.3 + o.ph) * .08; }
              else if (o.mood === 'muerde') { A[0].rotation.x = -2.35; A[0].rotation.z = .55; F.head.rotation.x = .1; }
            } else if (fase === 'corre' || fase === 'anuncio' || fase === 'alto' || fase === 'revela') mira();
          }
          gesto(o, g);
          o.base.scale.x += (.5 - o.base.scale.x) * Math.min(1, dt * 4); o.base.scale.z = o.base.scale.x;
          mats[i].emissiveIntensity = rv && rv.p === p && fase === 'revela' ? .35 + .25 * Math.sin(tv * 12) : 0;
        });
        if (fase === 'podio' && pod) PS.forEach((o, i) => {
          const kk = o.kk, gan = fmt === '2v2' ? P[i].eq === P[orden[0]].eq : kk === 0;
          o.fig.anim(tv + o.ph, gan ? 'festeja' : kk === n - 1 && n > 2 ? 'triste' : false); gesto(o, gan ? 'risa' : kk === n - 1 && n > 2 ? 'triste' : 'feliz');
          if (!gan && !(kk === n - 1 && n > 2) && o.A.length > 1) { o.A[0].rotation.x = o.A[1].rotation.x = -1.3; o.A[0].rotation.z = .2 + .3 * Math.abs(Math.sin(tv * 14 + kk)); o.A[1].rotation.z = -o.A[0].rotation.z; }
        });
        // confeti del final
        if (fase === 'final' || fase === 'podio' || (fase === 'puntos' && festejo > 0)) { tGol -= dt; if (tGol <= 0) { tGol = .07; ch.emite((Math.random() - .5) * 8, 7, PZ - 1 + (Math.random() - .5) * 3, { n: 2, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 1, arriba: 0, tam: .065, vida: 4, g: 3.5, plano: true }); } }
        camara(dt);
        // pantallas que siguen a la escena
        if (conDom) {
          const vivo = muestraUI && fase !== 'podio';
          P.forEach((p, i) => { const c = cards[i].c; if (!vivo) { if (!c.hidden) c.hidden = true; return; } if (c.hidden) c.hidden = false; ancla(c, PS[i].x, 0, PZ + .5, .5, 0, 0, 2); const u = puE[i]; if (u.t > 0) { u.t -= dt; ancla(u, PS[i].x, PS[i].Hf + .45, PZ, .5, 1); } });
          if (banT > 0) { banT -= dt; if (banT <= 0) banE.hidden = true; else ancla(banE, 0, FY + .2, -1.1, .5, .5); }
          ponBotones();
        }
        ch.tick(dt);
      }

      // primera pintura y cámara
      dispone(); CA.meta = RONDAS[0].meta; pintaCara(); pK = pObj = 0; cucu.visible = false;
      camara(0); corte = true;
      try { X.renderer.compile(esc, cam); } catch (e) { /* sin compilar antes */ }
      return {
        cuadro, ronda, arranca, tapa, alto, revela, puntos, final: finalV, listo, noPuede, podio,
        tam(w, h) { W = w; H = h; ver = w / h < 1; if (fase !== 'podio') dispone(); if (conDom) { sa = MINI.margenes(X.dom, { hud: '.rj-nada' }); X.dom.classList.toggle('rj-ver', ver); } acomoda(); base = null; corte = true; },
        muestra() { muestraUI = true; acomoda(); ponTop(); base = null; },
        retocaIntro() {
          if (!conDom) return; const cj = X.dom.querySelector('.mn-caja'); if (!cj) return;
          cj.querySelectorAll('.mn-ctrl').forEach(f => {
            const fs = f.querySelectorAll('.mn-fila'); if (fs[0]) fs[0].remove(); f.querySelectorAll('.mn-que').forEach(e => { e.textContent = 'parar tu reloj'; });
            const no = f.querySelector('.mn-nota'); if (no) { if (f.classList.contains('mn-tac')) no.textContent = 'Con el dedo: toca tu botón «¡Ya!»'; else no.textContent = no.textContent.replace('palanca y botón A', 'botón A').replace(' · o con el dedo: arrastra y toca el botón', '').replace('o con el dedo: arrastra y toca el botón', ''); }
          });
        },
        cierra() {
          ch.cierra(); MINI.suelta(esc); propios.forEach(x => x.dispose()); geos.forEach(g => g.dispose()); quita.forEach(f => f());
          if (conDom) { X.dom.classList.remove('rj-raiz', 'rj-podio', 'rj-ver', 'rj-fin'); estilo(-1); }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (demo) nuevaRonda();
      else {
        X.ui.intro({ titulo: NOMBRE, regla: 'El reloj cucú cuenta los segundos… y de pronto se tapa. Sigue contando en tu cabeza y aprieta «¡Ya!» justo en la meta. Pasarse vale: gana quien quede más cerca.', accion: '¡Ya!', pista: fmt === '2v2' ? 'En equipos se suman los errores de los dos. Tres rondas: 10 s, 6 s y el reloj loco en 8 s (vale doble).' : 'Tres rondas: 10 s, 6 s y el reloj loco en 8 s (vale doble). Nadie ve cuándo aprietan los demás.', espera: 4200 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestra(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); nuevaRonda(); });
        V.retocaIntro();
      }
    } else nuevaRonda();

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, RONDAS, NIV, get fase() { return fase; }, get t() { return t; }, get tc() { return tc; }, get r() { return r; }, get orden() { return orden; }, get hecho() { return hecho; }, fmt,
        aprieta(i) { return toca(P[i]); },
        // pone a una persona en piloto (para probar): cuenta como la "persona buena"
        piloto(i, si = true) { const p = P[i]; if (!p) return false; p.hum = !si && p.j.humano; if (si) { p.niv = 3; p.sesgo = gauss() * NIV[3].sesgo; if (R && fase !== 'puntos' && !p.ya) p.plan = planea(p); } return !p.hum; }
      }
    };
  }
})();
