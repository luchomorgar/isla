'use strict';
/* Minijuego "¿En Qué Barril Está?".
   En el muelle del mercado de La Playa, Pancho (un pulpo con gorro de lana) esconde una perla bajo uno de sus barriles y los revuelve
   con los tentáculos: cambia dos de lugar, los cruza por delante y por detrás, hace saltar uno por encima de otro, amaga, corre toda
   la fila, la gira entera y a veces deja asomar algo por una tapa (un brillo dorado si ahí está la perla; si no, un cangrejo).
   Cuando paran, todos eligen a la vez y en secreto un barril (hay pocos segundos). Después se levantan los barriles: primero los que
   nadie eligió y luego, con redoble de tambor, los elegidos uno por uno, hasta que aparece la perla.
   Seis rondas, cada una más difícil: 3, 3, 4, 4, 5 y 5 barriles, más rápido cada vez. Acertar vale 1, 1, 2, 2, 2 y 3 puntos; con 3 o
   más jugadores, si solo uno acierta se lleva 1 punto más. Empates: gana quien acertó más rápido (en promedio); luego, quien acertó
   la ronda más tardía.
   Las máquinas "miran" cada movimiento como una persona y a veces se confunden (más en fácil y con movimientos rápidos, cruces y saltos). */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const RB = .62, HB = 1.36, YA = -.9;                  // radio y alto de un barril; nivel del agua (el piso del muelle está en 0)
  // Las rondas: barriles, movimientos, segundos por movimiento, puntos, segundos para elegir, qué tanto se mueve el barril de la perla y qué movimientos hay.
  const RONDAS = [
    { nb: 3, mov: 4, dur: .6, val: 1, ver: 5, inv: .8, tipos: { swap: 1 } },
    { nb: 3, mov: 5, dur: .46, val: 1, ver: 4.5, inv: .72, tipos: { swap: 3, cruce: 1.5, amago: 1 } },
    { nb: 4, mov: 6, dur: .4, val: 2, ver: 4.5, inv: .68, tipos: { swap: 3, cruce: 2, salto: 1.2, amago: 1 } },
    { nb: 4, mov: 7, dur: .36, val: 2, ver: 4, inv: .66, asoma: 1, tipos: { swap: 2.5, cruce: 2, salto: 1.2, doble: 2, amago: 1 } },
    { nb: 5, mov: 7, dur: .33, val: 2, ver: 4, inv: .64, asoma: 1, tipos: { swap: 2.5, cruce: 2, salto: 1.2, doble: 2, amago: .8, ciclo: 1.2 } },
    { nb: 5, mov: 8, dur: .29, val: 3, ver: 4, inv: .68, asoma: 1, tipos: { swap: 2.5, cruce: 2, salto: 1.5, doble: 2, amago: .8, ciclo: 1, gira: 1.2 } }
  ];
  const BASE = { swap: .5, cruce: .75, salto: .8, doble: .9, amago: .6, ciclo: .85, gira: 1, asoma: 0 };          // qué tan difícil de seguir es cada movimiento
  const FDUR = { swap: 1, cruce: 1.15, salto: 1.3, doble: 1.12, amago: .9, ciclo: 1.35, gira: 1.9, asoma: 1.6 };    // cuánto dura, comparado con uno normal
  const T_NUEVO = 1.05;
  // Máquinas: pierde = se confunde cuando se mueve su barril; distrae = cree que se movió el suyo cuando no; amago = le creen al amago;
  // ojo = ven lo que asoma por la tapa; rt = segundos que tardan en elegir (mínimo y lo que se le suma al azar).
  const NIV = [
    { pierde: .55, distrae: .1, amago: .5, ojo: .45, rt: [.95, 1.2] },
    { pierde: .3, distrae: .05, amago: .3, ojo: .7, rt: [.75, .9] },
    { pierde: .14, distrae: .02, amago: .14, ojo: .9, rt: [.55, .6] },
    { pierde: .22, distrae: .035, amago: .22, ojo: .85, rt: [.65, .8] }          // "persona buena": solo para las pruebas de equilibrio
  ];
  const SVG = {
    perla: '<svg viewBox="0 0 40 40"><path d="M5 27c3-9 27-9 30 0-4 6-26 6-30 0z" fill="#ff9fb4" stroke="#43342c" stroke-width="2.2" stroke-linejoin="round"/><circle cx="20" cy="19" r="9.5" fill="#fff6f2" stroke="#43342c" stroke-width="2.2"/><circle cx="16.5" cy="15.5" r="3" fill="#fff"/><path d="M24 23.5a6 6 0 0 1-5 2" stroke="#e9c7d2" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    barril: '<svg viewBox="0 0 40 40"><path d="M10 6h20c3 9 3 19 0 28H10c-3-9-3-19 0-28z" fill="#c98a4b" stroke="#43342c" stroke-width="2.2" stroke-linejoin="round"/><path d="M16 6c-1.5 9-1.5 19 0 28M24 6c1.5 9 1.5 19 0 28" stroke="#9c6430" stroke-width="1.6" fill="none"/><path d="M8.4 12h23.2M8.4 28h23.2" stroke="#596273" stroke-width="3.2"/></svg>',
    rayo: '<svg viewBox="0 0 40 40"><circle cx="20" cy="21.5" r="14" fill="#fff" stroke="#43342c" stroke-width="2.4"/><path d="M20 12.5v9l6 3.6M16 4.5h8" stroke="#43342c" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M29 7l3.4 3" stroke="#43342c" stroke-width="2.6" stroke-linecap="round"/></svg>',
    si: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    no: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/></svg>'
  };
  const CSS = `
.eb-raiz .mn-palo, .eb-raiz .mn-emb { display: none !important; }
.eb-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 9px; animation: eb-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.eb-lado { display: flex; gap: 9px; }
.eb-j { position: relative; display: flex; align-items: center; gap: 7px; background: var(--pan); border-radius: 99px; padding: 6px 14px 6px 9px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(110, 60, 30, .18); transition: background .25s, box-shadow .25s; }
.eb-j > b { font-size: 16.5px; white-space: nowrap; }
.eb-pto { flex: none; display: block; width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.eb-num { font: 600 26px/1 Fredoka, Nunito, sans-serif; min-width: 1.1em; text-align: right; font-variant-numeric: tabular-nums; }
.eb-est { position: absolute; right: -7px; top: -9px; width: 25px; height: 25px; border-radius: 50%; display: grid; place-items: center; background: var(--c); border: 2.5px solid #fff; box-shadow: 0 2px 5px rgba(60, 30, 10, .3); transform: scale(0); transition: transform .24s cubic-bezier(.2, 1.7, .4, 1); }
.eb-est svg { display: block; width: 15px; height: 15px; }
.eb-est.eb-on { transform: scale(1); }
.eb-est.eb-bien { background: #2fbf6b; } .eb-est.eb-mal { background: #e2412f; }
.eb-est.eb-piensa::before { content: ''; width: 11px; height: 3px; border-radius: 2px; background: #fff; box-shadow: 0 0 0 0 #fff; animation: eb-puntos 1s steps(3) infinite; }
.eb-j.eb-mas .eb-num { animation: eb-mas .5s cubic-bezier(.2, 1.6, .4, 1); }
.eb-j.eb-lider { background: #fff3c9; box-shadow: 0 3px 0 #f0d98a, 0 8px 18px rgba(110, 60, 30, .18); }
.eb-ronda { position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; min-width: 108px; background: #43342c; color: #fff; border-radius: 20px; padding: 6px 16px 8px; box-shadow: 0 3px 0 #1f1713, 0 8px 18px rgba(60, 30, 10, .25); transition: background .25s; }
.eb-ronda b { font: 600 21px/1.05 Fredoka, Nunito, sans-serif; white-space: nowrap; }
.eb-ronda span { font: 800 12.5px/1.15 Nunito, sans-serif; opacity: .86; white-space: nowrap; }
.eb-ronda i { position: absolute; left: 0; bottom: 0; height: 4px; width: 100%; background: #43342c; transform-origin: left; transform: scaleX(0); }
.eb-ronda.eb-elige { background: linear-gradient(#ffdc64, #ffb52e); color: #43342c; box-shadow: 0 3px 0 #c98300, 0 8px 22px rgba(255, 170, 0, .45); animation: eb-late .6s ease-in-out infinite; }
.eb-ronda.eb-urge { background: linear-gradient(#ff7a5c, #e2412f); color: #fff; box-shadow: 0 3px 0 #a02416, 0 8px 22px rgba(226, 65, 47, .5); animation-duration: .34s; }
.eb-ronda.eb-urge i { background: #fff; }
.eb-ronda.eb-final:not(.eb-elige) { background: linear-gradient(#ff5fa2, #c23a8a); box-shadow: 0 3px 0 #8a1f5f, 0 8px 22px rgba(194, 58, 138, .4); }
.eb-cartel { position: absolute; left: 50%; top: 31%; transform: translate(-50%, -50%); text-align: center; font: 600 min(clamp(46px, 11vh, 104px), 13vw)/1 Fredoka, Nunito, sans-serif; color: #ffd23f; -webkit-text-stroke: 9px #43342c; paint-order: stroke fill; text-shadow: 0 8px 0 rgba(67, 52, 44, .3); white-space: nowrap; pointer-events: none; animation: eb-cartel 1.6s cubic-bezier(.2, 1.4, .4, 1) both; }
@media (max-aspect-ratio: 3/4) { .eb-cartel { white-space: normal; width: 94vw; text-align: center; text-wrap: balance; } }
.eb-cartel small { display: block; font-size: .38em; color: #fff; -webkit-text-stroke: 6px #43342c; margin-top: .14em; }
.eb-cartel.eb-blanco { color: #fff; }
.eb-cartel.eb-rosa { color: #ff7ab6; }
.eb-globo { position: absolute; left: 0; top: 0; max-width: 46vw; background: #fff; color: #43342c; font: 600 18px/1.15 Fredoka, Nunito, sans-serif; padding: 8px 15px 10px; border-radius: 18px; border: 2.5px solid #43342c; box-shadow: 0 4px 0 rgba(67, 52, 44, .25); text-align: center; text-wrap: balance; pointer-events: none; will-change: transform; }
.eb-globo::after { content: ''; position: absolute; left: 22px; bottom: -11px; width: 16px; height: 16px; background: #fff; border-right: 2.5px solid #43342c; border-bottom: 2.5px solid #43342c; transform: rotate(45deg) skew(8deg, 8deg); }
.eb-globo.eb-pop { animation: eb-globo .34s cubic-bezier(.2, 1.7, .4, 1) both; }
.eb-pista { position: absolute; left: 50%; bottom: max(12px, env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; gap: 6px 14px; flex-wrap: wrap; justify-content: center; width: max-content; max-width: calc(100% - 24px); background: rgba(67, 52, 44, .84); color: #fff; font: 700 15px/1.2 Nunito, sans-serif; padding: 8px 18px 9px; border-radius: 99px; pointer-events: none; animation: eb-sube .35s cubic-bezier(.2, 1.4, .4, 1) both; }
.eb-pista kbd { font: 600 13.5px Fredoka, Nunito, sans-serif; background: #fff; color: #43342c; border-radius: 6px; padding: 1px 6px; margin: 0 1px; }
.eb-pista b { color: var(--c); font-family: Fredoka, Nunito, sans-serif; }
.eb-tiras { position: absolute; left: max(10px, env(safe-area-inset-left, 0px)); right: max(10px, env(safe-area-inset-right, 0px)); bottom: max(10px, env(safe-area-inset-bottom, 0px)); display: flex; justify-content: space-between; gap: 10px; pointer-events: none; }
.eb-tira { position: relative; display: flex; align-items: center; gap: 6px; pointer-events: auto; background: rgba(255, 251, 246, .94); border-radius: 22px; padding: 6px 8px; border: 3px solid var(--c); box-shadow: 0 4px 0 rgba(67, 52, 44, .18), 0 8px 18px rgba(60, 30, 10, .2); transition: opacity .2s; }
.eb-tira > i { flex: none; width: 14px; height: 14px; border-radius: 50%; background: var(--c); margin: 0 2px 0 3px; }
.eb-tira button { width: 52px; height: 52px; border-radius: 16px; background: #fff; font: 600 25px/1 Fredoka, Nunito, sans-serif !important; color: #43342c; box-shadow: 0 3px 0 #e2cfbf; border: 2px solid #eadbcd !important; touch-action: manipulation; }
.eb-tira button:active { transform: translateY(2px); box-shadow: 0 1px 0 #e2cfbf; background: var(--c); color: #fff; }
.eb-tira em { display: none; font: 600 19px Fredoka, Nunito, sans-serif; font-style: normal; padding: 0 12px; color: var(--c); white-space: nowrap; }
.eb-tira.eb-ya button { display: none; } .eb-tira.eb-ya em { display: block; }
.eb-tira.eb-off { opacity: .45; } .eb-tira.eb-off button { pointer-events: none; }
.eb-ley { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 600px; }
.eb-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px 8px; box-shadow: 0 3px 0 var(--borde); }
.eb-ley svg { display: block; width: 40px; height: 40px; }
.eb-ley b { font-size: 15.5px; line-height: 1.15; }
.eb-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.eb-raiz .mn-aviso { top: max(80px, calc(env(safe-area-inset-top, 0px) + 70px)); }
@keyframes eb-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes eb-sube { from { opacity: 0; transform: translate(-50%, 16px); } }
@keyframes eb-mas { 0% { transform: scale(1); } 40% { transform: scale(1.5); color: #1f9d55; } 100% { transform: scale(1); } }
@keyframes eb-late { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.07); } }
@keyframes eb-puntos { from { box-shadow: -6px 0 0 -1px transparent; } }
@keyframes eb-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); } 16% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 26% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 80% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -62%) scale(.92); } }
@keyframes eb-globo { from { opacity: 0; scale: .4; } }
@media (max-width: 900px) { .eb-j > b { display: none; } .eb-j { padding-right: 12px; } .eb-hud, .eb-lado { gap: 6px; } }
@media (max-height: 520px) { .eb-hud { top: max(6px, env(safe-area-inset-top, 0px)); } .eb-j { padding: 4px 11px 4px 7px; } .eb-num { font-size: 21px; } .eb-pto { width: 14px; height: 14px; } .eb-est { width: 21px; height: 21px; top: -7px; right: -6px; } .eb-est svg { width: 12px; height: 12px; }
  .eb-ronda { min-width: 92px; padding: 4px 13px 6px; border-radius: 16px; } .eb-ronda b { font-size: 17px; } .eb-ronda span { font-size: 11px; }
  .eb-cartel { top: 34%; -webkit-text-stroke: 7px #43342c; } .eb-globo { font-size: 15px; padding: 6px 12px 8px; } .eb-pista { font-size: 13px; padding: 6px 14px 7px; }
  .eb-tira button { width: 46px; height: 46px; font-size: 22px !important; border-radius: 13px; } .eb-tira { padding: 4px 6px; border-radius: 18px; gap: 5px; }
  .eb-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .eb-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .eb-ley svg { width: 28px; height: 28px; grid-row: 1 / 3; } .eb-ley b { font-size: 13.5px; } .eb-ley span { font-size: 11.5px; }
  .eb-raiz .mn-aviso { top: 54px; } }
@media (max-aspect-ratio: 5/4) { .eb-hud { flex-wrap: wrap; justify-content: center; width: calc(100% - 16px); row-gap: 7px; } .eb-ronda { order: -1; flex-basis: 100%; max-width: 230px; margin: 0 calc(50% - 115px); flex-direction: row; justify-content: center; gap: 8px; align-items: baseline; }
  .eb-lado { flex: 0 1 auto; } .eb-cartel { top: 27%; font-size: clamp(40px, 12vw, 70px); } .eb-cartel small { font-size: .42em; }
  .eb-tiras { flex-direction: column; align-items: stretch; } .eb-tira { justify-content: space-between; } .eb-tira button { flex: 1; max-width: 64px; }
  .eb-ley { grid-template-columns: 1fr; } .eb-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 10px; text-align: left; padding: 6px 10px; } .eb-ley svg { grid-row: 1 / 3; width: 32px; height: 32px; }
  .eb-raiz .mn-aviso { top: 112px; } .eb-globo { max-width: 60vw; font-size: 16px; } }
@media (prefers-reduced-motion: reduce) { .eb-hud, .eb-ronda.eb-elige, .eb-cartel, .eb-globo.eb-pop { animation: none; } }
`;
  let hoja = null, usos = 0;

  MINI.registra({ id: 'barril', n: '¿En Qué Barril Está?', d: 'Pancho el pulpo esconde una perla bajo un barril y los revuelve. Síguela con la vista y elige el barril correcto.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(34, 16 / 9, .5, 900);
    const ra = (a, b) => a + (b - a) * Math.random(), azar = k => Math.floor(Math.random() * k);
    const mezcla = l => { for (let i = l.length - 1; i > 0; i--) { const k = azar(i + 1), a = l[i]; l[i] = l[k]; l[k] = a; } return l; };
    const P = jug.map((j, i) => ({
      j, i, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, pr ? 3 : 2), pts: 0, ac: 0, tAc: 0, ult: -1, solo: 0, des: Math.random(),
      lock: -1, tLock: 0, cur: 1, dir: 0, rep: 0, cree: 0, alt: -1, duda: 0, rt: 0, ok: false, gana: 0, hist: []
    }));
    let fase = pr || X.demo ? 'juego' : 'intro', etapa = '', te = 0, t = 0, tv = 0, ronda = -1, nb = 3, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, pausa = false;
    let perla = 0, perlaAntes = -1, nuevoB = -1, M = null, kMov = 0, PL = null, puntuado = false, tTodos = 0, dMuestra = 1.7, sP = 0;
    const pos = [0, 1, 2, 3, 4], fin = new Promise(r => { finOk = r; });
    const enSlot = s => { for (let b = 0; b < nb; b++) if (pos[b] === s) return b; return -1; };
    const prom = p => p.ac ? p.tAc / p.ac : 99;

    /* ---------- cómo revuelve Pancho ---------- */
    // un par de lugares (vecinos o lejos); quiere = que uno de los dos sea s (donde está la perla)
    function par(nbb, s, quiere, lejos) {
      const l = [], ok = d => lejos ? d >= 2 : d === 1;
      for (let a = 0; a < nbb; a++) for (let b = a + 1; b < nbb; b++) if (ok(b - a) && (a === s || b === s) === quiere) l.push([a, b]);
      if (!l.length) for (let a = 0; a < nbb; a++) for (let b = a + 1; b < nbb; b++) if (ok(b - a)) l.push([a, b]);
      const q = l[azar(l.length)]; return Math.random() < .5 ? q : [q[1], q[0]];
    }
    // La lista de movimientos de una ronda. Cada uno cambia los lugares (perm: de qué lugar a qué lugar) y trae las pistas que se dibujan.
    function genera(D, s0) {
      const nbb = D.nb, L = []; let tc = .3, s = s0; const ya = {};
      const kAs = D.asoma ? Math.max(2, Math.floor(D.mov * ra(.45, .8))) : -1;
      for (let k = 0; k < D.mov; k++) {
        let tipo = 'swap';
        if (k === kAs) tipo = 'asoma';
        else {
          let tot = 0; const op = [];
          for (const q in D.tipos) { if ((q === 'gira' || q === 'ciclo') && (ya[q] || k === 0 || k === D.mov - 1)) continue; if (q === 'amago' && (k === D.mov - 1 || ya.amago > 1)) continue; op.push(q); tot += D.tipos[q]; }
          let r = Math.random() * tot; for (const q of op) { r -= D.tipos[q]; if (r <= 0) { tipo = q; break; } }
        }
        ya[tipo] = (ya[tipo] || 0) + 1;
        const quiere = k === D.mov - 1 || Math.random() < D.inv, perm = [0, 1, 2, 3, 4], pis = [], m = { tipo, t0: tc, dur: D.dur * FDUR[tipo], perm, pis, s: -1, b: -1, hay: false, dif: 0, sono: false };
        if (tipo === 'swap' || tipo === 'cruce' || tipo === 'amago' || tipo === 'salto') {
          const lejos = tipo === 'cruce' ? true : tipo === 'swap' ? false : nbb > 2 && Math.random() < .4;
          const [a, b] = par(nbb, s, quiere, lejos), lado = Math.random() < .5 ? 1 : -1, dd = Math.abs(a - b), amp = dd > 1 ? 1.2 + .14 * dd : .92;
          if (tipo === 'amago') pis.push({ a, d: a, h: b, k: 'amago', lado, amp }, { a: b, d: b, h: a, k: 'amago', lado: -lado, amp });
          else {
            perm[a] = b; perm[b] = a;
            if (tipo === 'salto') pis.push({ a, d: b, k: 'salto', lado: 0, amp: 0 }, { a: b, d: a, k: 'liso', lado: 1, amp: .5 });
            else pis.push({ a, d: b, k: 'liso', lado, amp }, { a: b, d: a, k: 'liso', lado: -lado, amp });
          }
        } else if (tipo === 'doble') {
          const p1 = par(nbb, s, quiere, Math.random() < .3), resto = []; for (let a = 0; a < nbb; a++) if (a !== p1[0] && a !== p1[1]) resto.push(a);
          mezcla(resto); const p2 = [resto[0], resto[1]];
          for (const [a, b] of [p1, p2]) { perm[a] = b; perm[b] = a; const lado = Math.random() < .5 ? 1 : -1, amp = Math.abs(a - b) > 1 ? 1.32 : .9; pis.push({ a, d: b, k: 'liso', lado, amp }, { a: b, d: a, k: 'liso', lado: -lado, amp }); }
        } else if (tipo === 'ciclo') {
          const dir = Math.random() < .5 ? 1 : -1;
          for (let a = 0; a < nbb; a++) { const d = (a + dir + nbb) % nbb, vuelta = Math.abs(d - a) > 1; perm[a] = d; pis.push({ a, d, k: vuelta ? 'liso' : 'brinco', lado: vuelta ? -1 : 0, amp: vuelta ? 1.8 : 0 }); }
        } else if (tipo === 'gira') {
          const dir = Math.random() < .5 ? 1 : -1;
          for (let a = 0; a < nbb; a++) { perm[a] = nbb - 1 - a; pis.push({ a, d: nbb - 1 - a, k: 'gira', lado: dir, amp: 0 }); }
        } else m.s = Math.random() < .55 ? s : (s + 1 + azar(nbb - 1)) % nbb;      // asoma: la tapa de este lugar se levanta un poquito
        m.dif = Math.pow(BASE[tipo] * clamp(.36 / D.dur, .5, 1.3), 1.6);
        s = perm[s]; L.push(m); tc += m.dur + D.dur * (tipo === 'asoma' ? .25 : .12);
      }
      return { L, fin: tc + .12, s };
    }
    // Un movimiento empieza: se cambian los lugares y cada máquina decide qué vio.
    function aplica(m) {
      if (m.tipo === 'asoma') { m.b = enSlot(m.s); m.hay = m.b === perla; }
      else {
        for (const q of m.pis) q.b = enSlot(q.a);
        const nv = pos.slice(); for (let b = 0; b < nb; b++) nv[b] = m.perm[pos[b]]; for (let b = 0; b < nb; b++) pos[b] = nv[b];
      }
      for (const p of P) if (!p.hum) ia(p, m);
      if (V) V.mov(m);
    }
    // Lo que "ve" una máquina: sigue su barril y a veces se confunde con otro de los que se movieron.
    function ia(p, m) {
      const N = NIV[p.niv], c = p.cree, mov = m.pis.map(q => q.a);
      if (m.tipo === 'asoma') {
        if (Math.random() > N.ojo) return;
        if (m.hay) { if (c !== m.s) { p.alt = c; p.cree = m.s; } p.duda = Math.max(0, p.duda - 1); }
        else if (c === m.s) { const l = []; for (let s = 0; s < nb; s++) if (s !== c) l.push(s); p.cree = p.alt >= 0 && p.alt !== c && Math.random() < .7 ? p.alt : l[azar(l.length)]; p.alt = -1; p.duda++; }
        return;
      }
      const alt = p.alt >= 0 ? m.perm[p.alt] : -1; p.alt = alt;
      if (m.tipo === 'amago') { if (mov.includes(c) && Math.random() < N.amago * m.dif) { const q = m.pis.find(q => q.a === c); p.alt = c; p.cree = q.h; p.duda++; } return; }
      const dest = m.perm[c];
      if (mov.includes(c)) {
        if (Math.random() < N.pierde * m.dif) {
          let w;
          if (m.tipo === 'gira' || m.tipo === 'ciclo') { w = dest + (Math.random() < .5 ? 1 : -1); if (w < 0 || w >= nb) w = dest * 2 - w; }
          else { const otros = mov.filter(s => s !== c); w = m.perm[otros[azar(otros.length)]]; }
          p.alt = dest; p.cree = w; p.duda++;
        } else p.cree = dest;
      } else if (Math.random() < N.distrae * m.dif) { p.alt = c; p.cree = m.perm[mov[azar(mov.length)]]; p.duda++; }
    }

    /* ---------- las rondas ---------- */
    function empiezaRonda() {
      ronda++; const D = RONDAS[ronda];
      if (D.nb > nb) { nuevoB = nb; pos[nuevoB] = nuevoB; nb = D.nb; etapa = 'nuevo'; te = 0; if (V) V.nuevo(nuevoB); }
      else muestra();
    }
    function muestra() {
      const D = RONDAS[ronda]; etapa = 'muestra'; te = 0;
      sP = azar(nb); perlaAntes = ronda ? perla : -1; perla = enSlot(sP); dMuestra = ronda ? 1.32 : 2.05;
      // la perla termina en cualquier barril con la misma probabilidad (si no, el del medio saldría la mitad de las veces)
      const meta = azar(nb); M = genera(D, sP); for (let k = 0; k < 60 && M.s !== meta; k++) M = genera(D, sP);
      kMov = 0; PL = null; puntuado = false; tTodos = 0;
      for (const p of P) { p.lock = -1; p.tLock = 0; p.cur = Math.floor(nb / 2); p.cree = sP; p.alt = -1; p.duda = 0; p.ok = false; p.gana = 0; p.dir = 0; }
      if (V) V.muestra(D);
    }
    function elige0() {
      const D = RONDAS[ronda]; etapa = 'elige'; te = 0;
      for (const p of P) if (!p.hum) { const N = NIV[p.niv]; p.rt = clamp(ra(N.rt[0], N.rt[0] + N.rt[1]) + p.duda * ra(.15, .4) + (Math.random() < .12 ? ra(.3, .9) : 0), .45, D.ver - .25); }
      if (V) V.elige();
    }
    function fija(p, s, tt) { if (p.lock >= 0 || s < 0 || s >= nb) return; p.lock = s; p.cur = s; p.tLock = tt == null ? te : tt; if (V) V.fija(p); }
    // El orden en que se levantan los barriles: primero los que nadie eligió, luego (con redoble) los elegidos, hasta que sale la perla.
    function plan() {
      const ps = pos[perla], el = [...new Set(P.map(p => p.lock))].filter(s => s >= 0), vac = [], sube = [99, 99, 99, 99, 99];
      for (let s = 0; s < nb; s++) if (s !== ps && !el.includes(s)) vac.push(s);
      const quedan = mezcla(el.includes(ps) ? el.slice() : el.concat([ps]));
      let tt = .5; vac.forEach((s, k) => { sube[s] = tt + k * .1; }); if (vac.length) tt += .24 + vac.length * .1;
      const red = quedan.length > 1 ? tt : -1; if (red >= 0) tt += .72;
      let tP = tt;
      for (const s of quedan) { sube[s] = tt; if (s === ps) { tP = tt; tt += .42; break; } tt += .48; }
      for (let s = 0; s < nb; s++) if (sube[s] === 99) sube[s] = tt;
      return { ps, sube, red, tP, fin: tP + 1.15, quedan, vac };
    }
    function revela() { etapa = 'revela'; te = 0; PL = plan(); if (V) V.revela(PL); }
    function puntua() {
      puntuado = true; const D = RONDAS[ronda], ps = PL.ps, bien = P.filter(p => p.lock === ps);
      for (const p of P) { p.ok = p.lock === ps; p.gana = 0; if (p.ok) { p.gana = D.val; p.ac++; p.tAc += p.tLock; p.ult = ronda; } }
      if (n >= 3 && bien.length === 1) { bien[0].gana++; bien[0].solo++; }
      for (const p of P) { p.pts += p.gana; p.hist.push(p.ok ? 1 : 0); }
      if (V) V.puntua(bien);
    }
    function termina() {
      fase = 'remate'; tRem = 0; etapa = '';
      const l = P.slice().sort((a, b) => b.pts - a.pts || prom(a) - prom(b) || b.ult - a.ult || a.des - b.des);
      orden = l.map(p => p.i); ganador = l[0];
      if (pr) { hecho = true; finOk(orden); return; }
      V.remate(ganador);
    }
    // Lo que pide una persona con el ratón o el dedo: s = lugar; fijar = ya es su respuesta.
    function toca(i, s, fijar) { const p = P[i]; if (!p || fase !== 'juego' || etapa !== 'elige' || p.lock >= 0 || s < 0 || s >= nb) return; p.cur = s; if (fijar) fija(p, s); else if (V) V.cursor(p); }

    function paso(dt) {
      te += dt; t += dt; const D = RONDAS[ronda];
      if (etapa === 'nuevo') { if (te >= T_NUEVO) muestra(); }
      else if (etapa === 'muestra') { if (te >= dMuestra) { etapa = 'baraja'; te = 0; if (V) V.baraja(); } }
      else if (etapa === 'baraja') { while (kMov < M.L.length && te >= M.L[kMov].t0) aplica(M.L[kMov++]); if (te >= M.fin) elige0(); }
      else if (etapa === 'elige') {
        for (const p of P) if (!p.hum && p.lock < 0 && te >= p.rt) fija(p, p.cree);
        if (P.every(p => p.lock >= 0)) { tTodos += dt; if (tTodos > .3) revela(); }
        else if (te >= D.ver) { for (const p of P) fija(p, p.cur, D.ver); revela(); }
      } else if (etapa === 'revela') { if (!puntuado && te >= PL.tP + .12) puntua(); if (te >= PL.fin) { if (ronda + 1 < RONDAS.length) empiezaRonda(); else termina(); } }
    }

    function tick(dt) {
      if (pausa) return;
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      // las personas: con la palanca o las flechas se cambia de barril; con el botón se elige
      for (const p of P) {
        if (!p.hum) continue; const e = X.ent.leer(p.i);
        if (fase !== 'juego' || etapa !== 'elige' || p.lock >= 0) { p.dir = 0; continue; }
        const d = e.x > .5 ? 1 : e.x < -.5 ? -1 : 0;
        if (d && d !== p.dir) { p.cur = clamp(p.cur + d, 0, nb - 1); p.rep = .34; if (V) V.cursor(p); }
        else if (d && (p.rep -= dt) <= 0) { p.cur = clamp(p.cur + d, 0, nb - 1); p.rep = .17; if (V) V.cursor(p); }
        p.dir = d; if (e.ap) fija(p, p.cur);
      }
      if (fase === 'juego') { if (ronda < 0) empiezaRonda(); paso(dt); }
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.4 && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: i => nota(i) }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt);
    }
    // lo que se escribe junto a cada quien en los resultados (el tiempo solo si empató en puntos)
    function nota(i) {
      const p = P[i], emp = P.some(q => q !== p && q.pts === p.pts);
      return p.pts + (p.pts === 1 ? ' punto' : ' puntos') + (emp && p.ac ? ' · ' + prom(p).toFixed(1).replace('.', ',') + ' s' : '');
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, conDom = !X.demo, pon = ui.etiquetas(), ch = MINI.chispas(esc, 380);
      const ob = new T.Object3D(), v3 = new T.Vector3(), q4 = new T.Quaternion(), e3 = new T.Euler(), m4 = new T.Matrix4(), m5 = new T.Matrix4(), s3 = new T.Vector3(), propios = [], tmp = [], texs = [];
      const humanos = P.filter(p => p.hum), tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
      let W = 1280, Hh = 720, angosto = false, sac = 0, sem = 20261209;
      const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rs();
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      const ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 10) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 10) => pz(new T.SphereGeometry(r, k, Math.max(5, Math.round(k * .7))), c);
      const elip = (rx, ry, rz, c, k = 12) => { const m = bola(1, c, k); m.scale.set(rx, ry, rz); return m; };
      const cono = (r, h, c, k = 10) => pz(new T.ConeGeometry(r, h, k), c);
      const toro = (R, r, c, arc = TAU, k = 18) => pz(new T.TorusGeometry(R, r, 6, k, arc), c);
      const torno = (pts, c, k = 16) => pz(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), k), c);
      const G = (...l) => { const g = new T.Group(); l.forEach(o => g.add(o)); return g; };
      // Junta todas las piezas de un grupo en una sola geometría con el color en los vértices (una sola llamada de dibujo).
      function fundeGeo(g) {
        g.updateMatrixWorld(true);
        const pos = [], nor = [], cl = [], nm = new T.Matrix3(), c = new T.Color();
        g.traverse(m => {
          if (!m.isMesh) return;
          const ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = ge.attributes.position, nr = ge.attributes.normal, vc = ge.attributes.color;
          c.set(m.userData.c || '#ffffff'); nm.getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < p.count; i++) {
            v3.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v3.x, v3.y, v3.z);
            v3.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); nor.push(v3.x, v3.y, v3.z);
            if (vc) cl.push(vc.getX(i) * c.r, vc.getY(i) * c.g, vc.getZ(i) * c.b); else cl.push(c.r, c.g, c.b);
          }
          if (ge !== m.geometry) ge.dispose();
        });
        tmp.forEach(q => q.dispose()); tmp.length = 0;
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
        propios.push(o); return o;
      }
      const mMate = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, envMapIntensity: .3 });
      const mLiso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .36, envMapIntensity: .55 });
      const mBarril = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .04, envMapIntensity: .5 });
      propios.push(mMate, mLiso, mBarril);
      const malla = (g, m, som = true, rec = true) => { const o = new T.Mesh(g, m); o.castShadow = som; o.receiveShadow = rec; return o; };
      const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
      const textura = cv => { const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; texs.push(tx); return tx; };

      /* ---------- cielo, luz y mar ---------- */
      esc.background = new T.Color('#9fd6f2'); esc.environment = X.env; esc.fog = new T.Fog('#d3ebf7', 110, 520);
      const domo = MINI.cielo('#3a93e3', '#d6edf9', '#8fd0e6', 600); esc.add(domo);
      const hemi = new T.HemisphereLight('#f3f8ff', '#c9a27c', 1.02), sol = new T.DirectionalLight('#fff3df', 2.45);
      sol.position.set(-7, 17, 10); sol.target.position.set(0, 0, .5); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = -11; sc.right = 11; sc.top = 10; sc.bottom = -10; sc.near = 2; sc.far = 48; }
      esc.add(hemi, sol, sol.target);
      const mAgua = new T.ShaderMaterial({
        uniforms: { t: { value: 0 } },
        vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float t; varying vec3 vP;
          void main(){
            vec2 p = vP.xz; float d = length(p - vec2(0., 1.5));
            vec3 c = mix(vec3(.3, .8, .87), vec3(.11, .52, .78), smoothstep(5., 36., d));
            float o = sin(p.x * .95 + sin(p.y * .6 + t * .8) * 1.6 + t * 1.15) * .5 + .5, o2 = sin(p.y * 1.25 - t * 1.35 + sin(p.x * .5 - t) * 1.2) * .5 + .5;
            float esp = smoothstep(.84, .97, o * o2) * (1. - smoothstep(14., 46., d));
            float orilla = smoothstep(.5, 0., abs(max(abs(p.x) - 6.9, max(p.y - 6.75, -2.65 - p.y)))) * step(abs(p.x), 7.4) * step(-3.1, p.y) * step(p.y, 7.2);
            c = mix(c, vec3(.93, .98, 1.), max(esp * .5, orilla * (.35 + .25 * sin(t * 2.2 + p.x * 1.7 + p.y))));
            c = mix(c, vec3(.83, .92, .97), smoothstep(70., 300., d));
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      propios.push(mAgua);
      const agua = new T.Mesh(new T.PlaneGeometry(1400, 1400).rotateX(-PI / 2), mAgua); agua.position.y = YA; esc.add(agua); propios.push(agua.geometry);

      /* ---------- el muelle ---------- */
      const DX = 6.8, DZ0 = -2.55, DZ1 = 6.6, OZ = -3.55;
      {
        const g = G(), nT = 26, ws = DX * 2 / nT, cs = ['#cf9a62', '#c48b54', '#d8a56c', '#c99258', '#d39e66'];
        for (let i = 0; i < nT; i++) { const x = -DX + (i + .5) * ws, L = DZ1 - DZ0 - rr(0, .25); g.add(at(caja(ws - .045, .24, L, cs[i % 5], .3), x, -.12, DZ0 + L / 2 + rr(0, .12))); }
        g.add(at(caja(DX * 2 + .5, .3, .36, '#8f5f36', .3), 0, -.2, DZ0 - .1), at(caja(.36, .3, DZ1 - DZ0 + .4, '#8f5f36', .3), -DX - .12, -.2, (DZ0 + DZ1) / 2), at(caja(.36, .3, DZ1 - DZ0 + .4, '#8f5f36', .3), DX + .12, -.2, (DZ0 + DZ1) / 2));
        for (const x of [-DX - .1, -DX / 3, DX / 3, DX + .1]) for (const z of [DZ0 - .1, 1.9, DZ1]) { g.add(at(cil(.25, .27, 3, '#7b5131', 10), x, -1.35, z), at(toro(.27, .05, '#e8d49c', TAU, 14), x, -.62, z)); }
        // postes con cuerda a los lados y en las esquinas de atrás
        for (const sx of [-1, 1]) {
          for (let k = 0; k < 4; k++) { const z = DZ0 + .15 + k * (DZ1 - DZ0 - .3) / 3; g.add(at(cil(.13, .15, 1.25, '#8a5a34', 9), sx * (DX - .05), .55, z), at(bola(.16, '#9b6a3f', 9), sx * (DX - .05), 1.2, z)); }
          for (let k = 0; k < 3; k++) {
            const z0 = DZ0 + .15 + k * (DZ1 - DZ0 - .3) / 3, z1 = z0 + (DZ1 - DZ0 - .3) / 3;
            for (let i = 0; i < 8; i++) { const u0 = i / 8, u1 = (i + 1) / 8, y0 = 1.02 - Math.sin(u0 * PI) * .22, y1 = 1.02 - Math.sin(u1 * PI) * .22, a = new T.Vector3(sx * (DX - .05), y0, z0 + (z1 - z0) * u0), b = new T.Vector3(sx * (DX - .05), y1, z0 + (z1 - z0) * u1), L = a.distanceTo(b), m = cil(.035, .035, L + .02, '#e7d6a8', 5); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m); }
          }
          // bitas de amarre atrás y un salvavidas en un poste
          g.add(at(cil(.2, .24, .5, '#3d4250', 10), sx * 5.2, .25, DZ0 + .3), at(cil(.27, .27, .08, '#3d4250', 10), sx * 5.2, .52, DZ0 + .3));
        }
        g.add(at(rt(toro(.36, .1, '#ff5a4f', TAU, 16), 0, PI / 2, 0), -DX + .07, .9, 2.4), at(rt(toro(.36, .102, '#ffffff', PI / 2.2, 6), 0, PI / 2, .4), -DX + .05, .9, 2.4), at(rt(toro(.36, .102, '#ffffff', PI / 2.2, 6), 0, PI / 2, PI + .4), -DX + .05, .9, 2.4));
        // un puesto de pescado a la izquierda, atrás: mostrador, toldo de rayas y cajas
        const px = -5.3, pzz = -1.4;
        g.add(at(caja(1.9, .85, .9, '#4fa7c9', .2), px, .43, pzz), at(caja(2, .1, 1, '#f2efe6', .3), px, .9, pzz));
        for (let k = 0; k < 3; k++) g.add(at(rt(elip(.26, .1, .12, ['#8fb3d9', '#f29b6b', '#b9c4cf'][k], 8), 0, rr(-.4, .4), 0), px - .55 + k * .55, 1.0, pzz + rr(-.15, .15)));
        for (const sx of [-.9, .9]) g.add(at(cil(.05, .05, 1.9, '#f2efe6', 6), px + sx, 1.35, pzz - .4), at(cil(.05, .05, 1.6, '#f2efe6', 6), px + sx, 1.2, pzz + .45));
        for (let k = 0; k < 6; k++) g.add(at(rt(caja(.34, .06, 1.25, k % 2 ? '#ffffff' : '#e2463c'), -.35, 0, 0), px - .85 + k * .34, 2.18, pzz + .05));
        for (let k = 0; k < 6; k++) g.add(at(cono(.17, .22, k % 2 ? '#ffffff' : '#e2463c', 3), px - .85 + k * .34, 1.85, pzz + .62));
        g.add(at(caja(.7, .42, .55, '#b8865a', .15), px + 1.45, .21, pzz + .7), at(caja(.6, .36, .5, '#c99a6c', .15), px + 1.45, .6, pzz + .7), at(caja(.62, .1, .48, '#7ecbe6', .3), px + 1.45, .8, pzz + .7));
        // cajas y redes a la derecha, atrás
        g.add(at(caja(.8, .5, .6, '#b8865a', .15), 5.4, .25, -1.5), at(caja(.7, .46, .55, '#a97b50', .15), 5.5, .73, -1.45), at(rt(caja(.75, .5, .6, '#c99a6c', .15), 0, .3, 0), 4.6, .25, -1.9));
        for (let k = 0; k < 7; k++) g.add(at(rt(toro(.35 - k * .03, .045, '#e7d6a8', TAU, 14), PI / 2, 0, 0), 4.35, .04 + k * .05, -.6));
        // lejos: la isla con su volcán, el faro y nubes
        g.add(at(cil(46, 58, 6, '#6fbf6a', 20), -70, YA + 1, -230), at(cono(34, 40, '#8a6a52', 20), -70, YA + 22, -235), at(cil(9.5, 12, 6, '#5d4636', 16), -70, YA + 40, -235), at(elip(36, 5, 30, '#e8d4a8', 14), -70, YA + .2, -205));
        for (let k = 0; k < 4; k++) g.add(at(elip(7 + k * 2, 5 + k, 6 + k, '#f2f2f2', 9), -70 + k * 6, YA + 50 + k * 8, -238 - k * 3));
        g.add(at(elip(14, 4, 10, '#a69683', 10), 62, YA + .5, -140), at(cil(2.6, 3.2, 14, '#ffffff', 12), 62, YA + 9, -140));
        for (let k = 0; k < 3; k++) g.add(at(cil(2.75 - k * .2, 2.9 - k * .2, 2, '#e2463c', 12), 62, YA + 4 + k * 4.5, -140));
        g.add(at(cil(2, 2, 2, '#ffe27a', 10), 62, YA + 17, -140), at(cono(2.6, 2.4, '#e2463c', 12), 62, YA + 19.2, -140));
        for (const [x, y, z, s] of [[-140, 70, -320, 1.4], [30, 82, -360, 1.7], [160, 64, -300, 1.2], [-20, 58, -260, .9], [110, 96, -330, 1.1]]) for (const [a, b, c, r] of [[0, 0, 0, 9], [10, 2, 1, 7], [-10, 1, -1, 7.5], [4, 6, -2, 6.5], [-5, 5, 2, 6], [18, -1, 0, 4.8], [-17, -1, 0, 4.6]]) g.add(at(elip(r * 1.25 * s, r * .8 * s, r * s, '#ffffff', 10), x + a * s, y + b * s, z + c * s));
        const mu = malla(fundeGeo(g), mMate, false, false); esc.add(mu);
      }
      // un velero que se mece a lo lejos
      const velero = malla(fundeGeo(G(at(caja(4.2, .9, 1.4, '#ffffff', .4), 0, .3, 0), at(caja(3.6, .2, 1.2, '#3b82f6', .2), 0, .78, 0), at(cil(.08, .08, 5.4, '#8a5a34', 6), .2, 3.4, 0), at(rt(cono(1.7, 4.4, '#fff6e6', 3), 0, 0, 0), -.75, 3.4, 0), at(rt(cono(1, 2.6, '#ff7a5c', 3), 0, 0, 0), 1.05, 2.5, .05))), mMate, false, false);
      velero.position.set(26, YA, -48); velero.rotation.y = -.5; esc.add(velero);

      /* ---------- los lugares de los barriles: un círculo pintado y su número ---------- */
      const ATL = canvas(640, 128);
      { const c = ATL.getContext('2d');
        for (let k = 0; k < 5; k++) { const x = k * 128 + 64; c.fillStyle = '#fff6e3'; c.strokeStyle = '#7a5030'; c.lineWidth = 9; c.beginPath(); c.arc(x, 64, 50, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#5a3a24'; c.font = '600 72px Fredoka, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(k + 1), x, 70); } }
      const mNum = new T.MeshStandardMaterial({ map: textura(ATL), roughness: .6, transparent: true, alphaTest: .2 }); propios.push(mNum);
      const NUM = [0, 1, 2, 3, 4].map(k => { const g = new T.PlaneGeometry(.62, .62).rotateX(-PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / 5); propios.push(g); const m = new T.Mesh(g, mNum); m.receiveShadow = true; m.renderOrder = 1; esc.add(m); return m; });
      const gAro = new T.RingGeometry(RB + .1, RB + .2, 36).rotateX(-PI / 2), mAro = new T.MeshBasicMaterial({ color: '#fff6e3', transparent: true, opacity: .55, depthWrite: false }), aros = new T.InstancedMesh(gAro, mAro, 5);
      aros.renderOrder = 1; aros.frustumCulled = false; esc.add(aros); propios.push(gAro, mAro);

      /* ---------- los barriles (todos iguales, una sola malla para los cuerpos y otra para las tapas) ---------- */
      const R0 = y => RB * (.86 + .14 * Math.sin(PI * y / HB));
      const gBar = (() => {
        const pf = []; for (let i = 0; i <= 14; i++) pf.push(new T.Vector2(R0(i / 14 * HB), i / 14 * HB));
        const lat = new T.LatheGeometry(pf, 24).toNonIndexed(), p = lat.attributes.position, cs = [], c1 = new T.Color('#cf9150'), c2 = new T.Color('#bb7c3e'), c3 = new T.Color('#d99d5e'), cc = new T.Color();
        for (let i = 0; i < p.count; i += 3) {
          const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
          const st = Math.floor((Math.atan2(x, z) + PI) / TAU * 24 + .001) % 3; cc.copy(st === 0 ? c1 : st === 1 ? c2 : c3).multiplyScalar(.9 + .1 * Math.sin(PI * y / HB));
          for (let k = 0; k < 3; k++) cs.push(cc.r, cc.g, cc.b);
        }
        lat.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); tmp.push(lat);
        const fuera = new T.Mesh(lat, MD); fuera.userData.c = '#ffffff';
        const pin = []; for (let i = 14; i >= 0; i--) pin.push([R0(i / 14 * HB) * .88, i / 14 * HB]);
        const g = G(fuera, torno(pin, '#6e4326', 24), at(toro(R0(HB) - .03, .05, '#b37238', TAU, 24), 0, HB, 0), at(rt(toro(R0(0) - .02, .05, '#9b6232', TAU, 24), PI / 2, 0, 0), 0, .02, 0));
        g.children[2].rotation.x = PI / 2;
        for (const yy of [.17, .83]) g.add(at(rt(toro(R0(yy * HB) + .012, .052, '#5d6677', TAU, 24), PI / 2, 0, 0), 0, yy * HB, 0));
        return fundeGeo(g);
      })();
      const gTapa = fundeGeo(G(at(cil(R0(HB) - .05, R0(HB) - .05, .08, '#b97a3e', 22), 0, .04, 0), at(caja(.07, .015, (R0(HB) - .08) * 2, '#9b6232'), -.2, .085, 0), at(caja(.07, .015, (R0(HB) - .08) * 2, '#9b6232'), .2, .085, 0), at(rt(toro(.11, .03, '#5d6677', TAU, 12), 0, 0, 0), 0, .13, 0), at(cil(.05, .05, .05, '#5d6677', 8), -.11, .1, 0), at(cil(.05, .05, .05, '#5d6677', 8), .11, .1, 0)));
      const barriles = new T.InstancedMesh(gBar, mBarril, 5), tapas = new T.InstancedMesh(gTapa, mBarril, 5);
      for (const im of [barriles, tapas]) { im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.count = 0; esc.add(im); }
      // estado de cada barril para dibujarlo: dónde está, cuánto lo levantan, cuánto se inclina, si rebota...
      const BV = [0, 1, 2, 3, 4].map(b => ({ x: 0, z: 0, y: 0, alza: 0, tx: 0, tz: 0, tilt: 0, tiltZ: 0, sq: 0, vs: 0, giro: 0, flip: 0, tapa: 0, tapaR: 0, vis: b < 3, lx: 0, lz: 0, entra: 1 }));

      /* ---------- la perla ---------- */
      const mPerla = new T.MeshPhysicalMaterial({ color: '#f4e4da', roughness: .2, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 620], sheen: .6, sheenColor: new T.Color('#ffd7e6'), envMapIntensity: 1.5, emissive: '#4a3a36', emissiveIntensity: .14 });
      const gPerla = new T.SphereGeometry(.27, 28, 20), perlaM = new T.Mesh(gPerla, mPerla); perlaM.castShadow = true; esc.add(perlaM); propios.push(mPerla, gPerla);
      const brilloCv = canvas(128, 128); { const c = brilloCv.getContext('2d'), gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,246,214,1)'); gr.addColorStop(.25, 'rgba(255,226,140,.75)'); gr.addColorStop(1, 'rgba(255,210,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); }
      const mBrillo = new T.SpriteMaterial({ map: textura(brilloCv), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }), brillo = new T.Sprite(mBrillo); brillo.renderOrder = 4; esc.add(brillo); propios.push(mBrillo);
      const gRayo = new T.CylinderGeometry(.38, .12, 3.2, 18, 1, true).translate(0, 1.6, 0), mRayo = new T.MeshBasicMaterial({ color: '#ffe38a', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), rayo = new T.Mesh(gRayo, mRayo);
      rayo.renderOrder = 4; rayo.visible = false; esc.add(rayo); propios.push(gRayo, mRayo);
      const PE = { x: 0, y: 3.4, z: OZ + .9, s: 1, vis: true, rot: 0 };

      /* ---------- lo que hay debajo de los barriles vacíos ---------- */
      const cangrejo = (() => {
        const g = new T.Group(), C = '#ff5a3c', cu = malla(fundeGeo(G(at(elip(.26, .13, .2, C), 0, .16, 0), at(cil(.025, .025, .16, C, 5), .09, .3, .08), at(cil(.025, .025, .16, C, 5), -.09, .3, .08), at(bola(.05, '#ffffff', 7), .09, .39, .09), at(bola(.05, '#ffffff', 7), -.09, .39, .09), at(bola(.026, '#222222', 5), .09, .39, .135), at(bola(.026, '#222222', 5), -.09, .39, .135), ...[-1, 1].flatMap(sx => [0, 1, 2].map(k => at(rt(cil(.022, .018, .26, '#e8452a', 5), 0, 0, sx * 1.1), sx * .27, .1, -.08 + k * .09))))), mLiso);
        const pinza = fundeGeo(G(at(elip(.1, .075, .065, C), 0, 0, 0), at(rt(cono(.045, .13, C, 6), 0, 0, -.5), .06, .07, 0)));
        const pz1 = malla(pinza, mLiso), pz2 = malla(pinza, mLiso); pz2.scale.x = -1; pz1.position.set(.3, .25, .12); pz2.position.set(-.3, .25, .12); g.add(cu, pz1, pz2); g.visible = false; esc.add(g);
        return { g, pz: [pz1, pz2] };
      })();
      const COSAS = [
        malla(fundeGeo(G(at(elip(.3, .14, .08, '#4fb3e8'), 0, .15, 0), at(rt(cono(.13, .18, '#ffcf3d', 4), 0, 0, PI / 2), .36, .15, 0), at(bola(.04, '#222222', 6), -.2, .19, .06), at(rt(cono(.07, .12, '#ffcf3d', 4), 0, 0, 0), 0, .28, 0))), mLiso),
        malla(fundeGeo(G(at(caja(.22, .42, .26, '#7a6a4c', .3), 0, .25, -.06), at(caja(.24, .16, .46, '#6d5d41', .3), 0, .08, .05), at(caja(.25, .05, .48, '#3e3424', .3), 0, .02, .05), at(rt(cil(.02, .02, .35, '#5cb85c', 5), .2, 0, .3), .08, .45, -.06), at(rt(cil(.02, .02, .3, '#4aa04a', 5), -.25, 0, -.2), -.06, .44, -.08))), mMate),
        malla(fundeGeo((() => { const g = G(at(cil(.1, .1, .06, '#ff8a3d', 10), 0, .05, 0)); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, b = rt(cono(.08, .3, '#ff8a3d', 6), PI / 2, 0, 0); b.position.set(Math.sin(a) * .17, .05, Math.cos(a) * .17); b.rotation.set(PI / 2, 0, -a); b.scale.set(1, 1, .45); g.add(b); } g.add(at(bola(.03, '#ffd9a8', 5), 0, .09, 0)); return g; })()), mLiso),
        malla(fundeGeo(G(at(rt(cil(.09, .09, .4, '#ffffff', 10), PI / 2, 0, 0), 0, .1, -.08), at(rt(cil(.09, .09, .26, '#ffffff', 10), 0, 0, PI / 2), .1, .1, .14), at(rt(cil(.093, .093, .06, '#ff7ab6', 10), PI / 2, 0, 0), 0, .1, -.22), at(rt(cil(.093, .093, .06, '#ff7ab6', 10), PI / 2, 0, 0), 0, .1, -.1), at(bola(.095, '#ffffff', 10), .23, .1, .14))), mLiso)
      ];
      COSAS.forEach(m => { m.visible = false; esc.add(m); });
      const BAJO = [-1, -1, -1, -1, -1];          // qué cosa hay debajo de cada barril vacío (0..3 = COSAS, 4 = cangrejo)

      /* ---------- Pancho, el pulpo ---------- */
      const PC = '#f46f8b', PC2 = '#ffb3c2';
      const PU = (() => {
        const g = new T.Group(), cu = new T.Group(); g.position.set(0, 0, OZ); g.add(cu); esc.add(g);
        const manchas = []; for (const [a, b, s] of [[.5, .9, .16], [-.6, 1.1, .13], [1.2, .3, .11], [-1.3, .5, .14], [.2, 1.45, .1], [2.4, .7, .15], [-2.3, .9, .12], [2.8, .2, .1]]) { const nx = Math.sin(a) * Math.cos(b - .7), ny = Math.sin(b), nz = Math.cos(a) * Math.cos(b - .7), m = elip(s, s * .9, .03, PC2, 8); m.position.set(nx * 1.1, 1.55 + ny * 1.18, -.1 + nz * 1.0); m.lookAt(m.position.x * 2, (m.position.y - 1.55) * 2 + 1.55, (m.position.z + .1) * 2 - .1); manchas.push(m); }
        const gorro = G(at(torno([[0, 0], [.78, 0], [.8, .14], [.74, .42], [.55, .66], [.3, .8], [0, .84]], '#e2463c', 18), 0, 0, 0), at(rt(toro(.78, .14, '#c7352d', TAU, 20), PI / 2, 0, 0), 0, .08, 0), at(rt(toro(.66, .07, '#ffffff', TAU, 20), PI / 2, 0, 0), 0, .46, 0), at(bola(.22, '#ffffff', 10), 0, .92, 0));
        gorro.position.set(.12, 2.55, -.22); gorro.rotation.set(-.2, 0, -.2);
        const cuerpo = malla(fundeGeo(G(at(elip(1.14, 1.26, 1.03, PC, 20), 0, 1.55, -.1), at(elip(1.34, .52, 1.18, PC, 18), 0, .35, 0), ...manchas, gorro, at(elip(.2, .12, .06, '#ff8fa8', 10), .64, 1.2, .78), at(elip(.2, .12, .06, '#ff8fa8', 10), -.64, 1.2, .78), at(elip(.34, .4, .2, '#ffffff', 14), .38, 1.66, .84), at(elip(.34, .4, .2, '#ffffff', 14), -.38, 1.66, .84))), mLiso);
        cu.add(cuerpo);
        const gPup = fundeGeo(G(at(elip(.15, .17, .06, '#2b2230', 12), 0, 0, 0), at(bola(.045, '#ffffff', 6), .05, .06, .05)));
        const pup = [.38, -.38].map(x => { const m = malla(gPup, mLiso, false); m.position.set(x, 1.66, 1.03); cu.add(m); return m; });
        const gPar = fundeGeo(G(at(elip(.36, .42, .22, PC, 14), 0, 0, 0)));
        const par = [.38, -.38].map(x => { const m = malla(gPar, mLiso, false); m.position.set(x, 1.66, .85); m.scale.set(1.02, 1, 1.03); cu.add(m); return m; });
        const boca = malla(fundeGeo(G(at(rt(toro(.17, .045, '#7a2638', PI, 12), 0, 0, PI), 0, 0, 0))), mLiso, false); boca.position.set(0, 1.2, .97); boca.rotation.x = -.25; cu.add(boca);
        const bocaO = malla(fundeGeo(G(at(elip(.12, .14, .05, '#7a2638', 10), 0, 0, 0), at(elip(.08, .05, .02, '#ff7a8f', 8), 0, -.06, .03))), mLiso, false); bocaO.position.set(0, 1.12, .99); bocaO.visible = false; cu.add(bocaO);
        return { g, cu, pup, par, boca, bocaO, mira: [0, 0], parp: 0, tParp: 2, cara: 'feliz', tCara: 0, risa: 0, enojo: 0 };
      })();
      // los ocho tentáculos: cadenas de bolitas (una sola malla para todas)
      const NB = 13, NA = 8, gBol = new T.SphereGeometry(1, 12, 9), mTen = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .38, envMapIntensity: .55 });
      const tent = new T.InstancedMesh(gBol, mTen, NA * NB); tent.castShadow = true; tent.receiveShadow = true; tent.frustumCulled = false; tent.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(tent); propios.push(gBol, mTen);
      { const a = new T.Color(PC), b = new T.Color('#ffc4cf'), c = new T.Color(); for (let i = 0; i < NA; i++) for (let k = 0; k < NB; k++) tent.setColorAt(i * NB + k, c.copy(a).lerp(b, Math.pow(k / (NB - 1), 1.6) * .85)); tent.instanceColor.needsUpdate = true; }
      const ARM = [];
      for (let i = 0; i < NA; i++) {
        const tr = i < 6, a = tr ? -1.2 + i * .48 : (i === 6 ? -2.05 : 2.05), rx = Math.sin(a) * .95, rz = Math.cos(a) * .82 + .1;
        ARM.push({ i, a, tr, rx, rz, key: '', tx: rx * 1.6, ty: -.1, tz: OZ + rz * 1.5, px: rx * 1.6, py: -.1, pz: OZ + rz * 1.5, k: 0 });
      }
      const PEDIDOS = [];          // puntos que hay que sostener este cuadro: { key, x, y, z }
      const pide = (key, x, y, z) => { PEDIDOS.push({ key, x, y, z }); };
      const bz = new T.Vector3(), b1 = new T.Vector3(), b2 = new T.Vector3(), b3 = new T.Vector3();
      function brazos(dt) {
        // cada pedido se queda con el brazo que ya lo tenía; los nuevos toman el brazo libre más cercano
        for (const A of ARM) A.usado = false;
        for (const q of PEDIDOS) { const A = ARM.find(A => A.key === q.key && !A.usado); if (A) { A.usado = true; q.A = A; } else q.A = null; }
        for (const q of PEDIDOS) {
          if (q.A) continue; let m = null, md = 1e9;
          const dd = q.key[0] === 'd'; for (const A of ARM) { if (A.usado || (!A.tr && !dd)) continue; const d = Math.abs(A.rx * 3 - q.x) + (dd && A.tr ? 1.2 : 0); if (d < md) { md = d; m = A; } }
          if (m) { m.usado = true; m.key = q.key; q.A = m; }
        }
        for (const A of ARM) if (!A.usado) A.key = '';
        for (const q of PEDIDOS) if (q.A) { q.A.tx = q.x; q.A.ty = q.y; q.A.tz = q.z; }
        const ox = PU.g.position.x, oz = OZ;
        for (const A of ARM) {
          if (!A.usado) { const w = tv * 1.3 + A.i * 1.7; A.tx = ox + A.rx * 1.75 + Math.sin(w) * .18; A.ty = -.05 + .22 * Math.sin(w * 1.3) + (A.tr ? 0 : .5); A.tz = oz + A.rz * 1.35 + .35 + Math.cos(w * .8) * .12; }
          const k = 1 - Math.exp(-dt * (A.usado ? 26 : 6)); A.px += (A.tx - A.px) * k; A.py += (A.ty - A.py) * k; A.pz += (A.tz - A.pz) * k;
          // la curva: sale del pulpo hacia arriba y baja sobre lo que sostiene
          bz.set(ox + A.rx, .45, oz + A.rz); const dx = A.px - bz.x, dz = A.pz - bz.z, dist = Math.hypot(dx, dz) + .001, alto = .7 + .2 * dist;
          b1.set(bz.x + dx / dist * .5, bz.y + alto, bz.z + dz / dist * .5); b2.set(A.px - dx / dist * .15, A.py + .55 + .1 * dist, A.pz - dz / dist * .15); b3.set(A.px, A.py, A.pz);
          for (let s = 0; s < NB; s++) {
            const u = s / (NB - 1), iu = 1 - u, w0 = iu * iu * iu, w1 = 3 * iu * iu * u, w2 = 3 * iu * u * u, w3 = u * u * u, ond = Math.sin(tv * 5 + A.i * 2 + u * 7) * .07 * u * (1 - u) * 4;
            const x = bz.x * w0 + b1.x * w1 + b2.x * w2 + b3.x * w3 + ond * dz / dist, y = bz.y * w0 + b1.y * w1 + b2.y * w2 + b3.y * w3, z = bz.z * w0 + b1.z * w1 + b2.z * w2 + b3.z * w3 - ond * dx / dist;
            const r = .25 * (1 - u) + .075 * u;
            ob.position.set(x, y, z); ob.rotation.set(0, 0, 0); ob.scale.setScalar(r); ob.updateMatrix(); tent.setMatrixAt(A.i * NB + s, ob.matrix);
          }
        }
        tent.instanceMatrix.needsUpdate = true; PEDIDOS.length = 0;
      }
      // el tambor de Pancho, para el redoble
      const DRX = 3.05, DRZ = -1.95;
      const tambor = malla(fundeGeo(G(at(cil(.42, .36, .62, '#2f7fd1', 18), 0, .31, 0), at(cil(.43, .43, .05, '#f6efe0', 18), 0, .64, 0), at(rt(toro(.43, .04, '#ffd23f', TAU, 20), PI / 2, 0, 0), 0, .62, 0), at(rt(toro(.37, .04, '#ffd23f', TAU, 20), PI / 2, 0, 0), 0, .03, 0), ...[0, 1, 2, 3, 4, 5].map(k => at(rt(cil(.012, .012, .62, '#f6efe0', 4), .2 * Math.cos(k), 0, .2 * Math.sin(k)), Math.sin(k / 6 * TAU) * .4, .32, Math.cos(k / 6 * TAU) * .4)))), mLiso);
      tambor.position.set(DRX, 0, DRZ); esc.add(tambor);

      /* ---------- Frida y Baileys miran desde la orilla; dos gaviotas ---------- */
      function perro(tipo) {
        const g = new T.Group(), cu = new T.Group(), cab = new T.Group(), cola = new T.Group(); g.add(cu); cu.add(cab, cola);
        if (tipo === 'frida') {
          const CA = '#c98042', BL = '#fffaf0', NE = '#2a2326';
          cu.add(malla(fundeGeo(G(at(rt(elip(.2, .3, .22, CA), -.35, 0, 0), 0, .38, -.02), at(rt(elip(.17, .2, .14, NE), -.35, 0, 0), 0, .48, -.12), at(elip(.15, .2, .1, BL), 0, .36, .14), at(elip(.07, .05, .12, BL), .1, .04, .12), at(elip(.07, .05, .12, BL), -.1, .04, .12), at(elip(.09, .12, .14, CA), .14, .14, -.12), at(elip(.09, .12, .14, CA), -.14, .14, -.12), at(cil(.045, .04, .3, BL, 7), .08, .16, .1), at(cil(.045, .04, .3, BL, 7), -.08, .16, .1))), mMate));
          cab.add(malla(fundeGeo(G(at(elip(.16, .15, .16, CA), 0, 0, 0), at(elip(.085, .075, .12, BL), 0, -.06, .13), at(elip(.04, .1, .05, BL), 0, .08, .1), at(bola(.042, NE, 8), 0, -.04, .25), at(bola(.032, NE, 8), .075, .05, .12), at(bola(.032, NE, 8), -.075, .05, .12), at(rt(elip(.045, .16, .1, '#8a4a22'), 0, 0, .2), .16, -.06, -.01), at(rt(elip(.045, .16, .1, '#8a4a22'), 0, 0, -.2), -.16, -.06, -.01))), mMate));
          cab.position.set(0, .72, .06); cola.add(malla(fundeGeo(G(at(cil(.025, .04, .28, CA, 7), 0, .14, 0), at(elip(.04, .07, .04, BL, 7), 0, .3, 0))), mMate)); cola.position.set(0, .16, -.28); cola.rotation.x = -.7;
        } else {
          const BL = '#fbf8f2', B2 = '#efe8dc', NE = '#2a2326'; const bs = [];
          for (const [x, y, z, r] of [[0, .36, -.02, .22], [0, .5, -.06, .19], [.1, .3, .08, .14], [-.1, .3, .08, .14], [0, .16, .1, .13], [.12, .1, -.1, .12], [-.12, .1, -.1, .12], [.08, .06, .14, .08], [-.08, .06, .14, .08]]) bs.push(at(bola(r, BL, 9), x, y, z));
          cu.add(malla(fundeGeo(G(...bs)), mMate));
          cab.add(malla(fundeGeo(G(at(bola(.17, BL, 10), 0, 0, 0), at(bola(.1, BL, 8), .1, .08, -.02), at(bola(.1, BL, 8), -.1, .08, -.02), at(bola(.09, B2, 8), 0, -.06, .12), at(bola(.035, NE, 7), 0, -.04, .21), at(bola(.03, NE, 7), .07, .04, .13), at(bola(.03, NE, 7), -.07, .04, .13), at(elip(.07, .14, .08, B2, 8), .16, -.06, 0), at(elip(.07, .14, .08, B2, 8), -.16, -.06, 0))), mMate));
          cab.position.set(0, .7, .04); cola.add(malla(fundeGeo(G(at(bola(.1, BL, 8), 0, .08, 0), at(bola(.08, BL, 8), 0, .17, -.04))), mMate)); cola.position.set(0, .3, -.24);
        }
        esc.add(g); return { g, cu, cab, cola, vy: 0, y: 0, f: 0, ladra: 0, x: 0, z: 0 };
      }
      const PERROS = [perro('frida'), perro('baileys')];
      const gGav = fundeGeo(G(at(elip(.16, .13, .3, '#ffffff', 9), 0, 0, 0), at(bola(.11, '#ffffff', 8), 0, .1, .25), at(rt(cono(.04, .14, '#ffb02e', 5), PI / 2, 0, 0), 0, .08, .4), at(bola(.02, '#222222', 5), .06, .14, .3), at(bola(.02, '#222222', 5), -.06, .14, .3), at(rt(cono(.08, .2, '#c9d1dc', 4), -PI / 2, 0, 0), 0, .02, -.36)));
      const gAla = fundeGeo(G(at(elip(.36, .03, .14, '#d9dfe7', 8), .34, 0, 0), at(elip(.12, .03, .1, '#5d6677', 6), .66, 0, -.02)));
      const GAV = [0, 1].map(k => { const g = new T.Group(), cu = malla(gGav, mMate, false), a1 = malla(gAla, mMate, false), a2 = malla(gAla, mMate, false); a2.scale.x = -1; a1.position.set(.08, .05, 0); a2.position.set(-.08, .05, 0); g.add(cu, a1, a2); esc.add(g); return { g, a1, a2, k, t: k * 3 }; });

      /* ---------- banderitas para mostrar lo que eligió cada quien, y la flecha de cada persona ---------- */
      const BAN = P.map(p => {
        const c = new T.Color(p.j.col), g = fundeGeo(G(at(cil(.03, .03, 1.05, '#f6efe0', 6), 0, .52, 0), at(bola(.055, '#ffd23f', 7), 0, 1.07, 0), at(rt(pz(new T.ExtrudeGeometry((() => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.5, -.15); s.lineTo(0, -.32); s.closePath(); return s; })(), { depth: .03, bevelEnabled: false }), '#' + c.getHexString()), 0, 0, 0), .02, 1.0, -.015)));
        const m = malla(g, mLiso); m.visible = false; esc.add(m); return { m, s: 0, k: 0, m2: 1, slot: -1, vis: false };
      });
      const FLE = humanos.map(p => {
        const c = '#' + new T.Color(p.j.col).getHexString(), g = new T.Group(), fl = malla(fundeGeo(G(at(rt(cono(.26, .4, c, 14), PI, 0, 0), 0, .2, 0), at(cil(.11, .11, .42, c, 12), 0, .6, 0), at(rt(toro(.26, .04, '#ffffff', TAU, 18), PI / 2, 0, 0), 0, .41, 0))), mLiso, false);
        const aro = new T.Mesh(new T.RingGeometry(RB + .16, RB + .34, 40).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: .9, depthWrite: false })); propios.push(aro.geometry, aro.material); aro.renderOrder = 2;
        g.add(fl); esc.add(g, aro); g.visible = aro.visible = false; return { p, g, fl, aro, x: 0, z: 0, s: 0, pop: 0 };
      });

      /* ---------- muñecos ---------- */
      const FS = .95;
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), fig = X.figura(p.j); fig.scale.setScalar(FS); giro.add(fig); g.add(giro); esc.add(g);
        return { g, giro, fig, yaw: PI, y: 0, vy: 0, s: 0, vs: 0, gesto: '', alto: (fig.H || 1.8) * FS, x: 0, z: 0, mira: 0, festeja: 0, triste: 0, apunta: 0 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* ese gesto no existe */ } } };

      /* ---------- letreros que suben (+2, +1) ---------- */
      const tTex = new Map();
      function tx(s) {
        let q = tTex.get(s); if (q) return q;
        const cv = canvas(192, 112), c = cv.getContext('2d'); c.font = '600 84px Fredoka, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 17; c.strokeStyle = '#3b2414'; c.strokeText(s, 96, 60); c.fillStyle = '#ffffff'; c.fillText(s, 96, 60);
        q = textura(cv); tTex.set(s, q); return q;
      }
      const FLO = P.map(() => { const sp = new T.Sprite(new T.SpriteMaterial({ map: tx('+1'), transparent: true, depthTest: false, depthWrite: false })); propios.push(sp.material); sp.visible = false; sp.renderOrder = 6; esc.add(sp); return { sp, v: 0, x: 0, y: 0, z: 0 }; });
      function flota(i, txt, colr) { const f = FLO[i], o = PV[i]; f.sp.material.map = tx(txt); f.sp.material.color.set(colr || '#ffd84a'); f.v = 1.3; f.x = o.x; f.y = o.alto + .4; f.z = o.z; f.sp.visible = true; }

      /* ---------- pantalla: marcador, letreros, globo de Pancho, pistas y botones ---------- */
      let hud = null, rondaE = null, rondaB = null, rondaS = null, rondaI = null, cartelE = null, globo = null, globoT = 0, pista = null, tiras = null; const fichas = [], tirasP = [];
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('eb-raiz');
        hud = MINI.el('div', 'eb-hud', null, X.dom); hud.hidden = true;
        const lados = [MINI.el('div', 'eb-lado', null, hud)]; rondaE = MINI.el('div', 'eb-ronda', null, hud); rondaB = MINI.el('b', null, 'Ronda 1', rondaE); rondaS = MINI.el('span', null, 'vale 1 punto', rondaE); rondaI = MINI.el('i', null, null, rondaE); lados.push(MINI.el('div', 'eb-lado', null, hud));
        jug.forEach((j, i) => {
          const c = MINI.el('div', 'eb-j', null, lados[i < Math.ceil(n / 2) ? 0 : 1]); c.style.setProperty('--c', j.col);
          MINI.el('i', 'eb-pto', null, c); MINI.el('b', null, j.n, c); const num = MINI.el('span', 'eb-num', '0', c), est = MINI.el('span', 'eb-est', null, c);
          fichas.push({ c, num, est, v: 0, k: '' });
        });
        globo = MINI.el('div', 'eb-globo', null, X.dom); globo.hidden = true;
        // con dos personas en el teléfono, cada una tiene su fila de botones con los números de los barriles
        if (tactil && humanos.length > 1) {
          tiras = MINI.el('div', 'eb-tiras', null, X.dom); tiras.hidden = true;
          humanos.slice(0, 2).forEach(p => {
            const tr = MINI.el('div', 'eb-tira eb-off', null, tiras); tr.style.setProperty('--c', p.j.col); MINI.el('i', null, null, tr); const bs = [];
            for (let k = 0; k < 5; k++) {
              const b = MINI.el('button', null, String(k + 1), tr); b.type = 'button'; b.setAttribute('aria-label', p.j.n + ': barril ' + (k + 1));
              const f = e => { e.preventDefault(); e.stopPropagation(); toca(p.i, k, true); };
              b.addEventListener('touchstart', f, { passive: false }); b.addEventListener('mousedown', f); bs.push(b);
            }
            MINI.el('em', null, '¡Listo!', tr); tirasP.push({ p, tr, bs });
          });
        }
      }
      function cartel(txt, sub, clase, ms = 1600) {
        if (!conDom) return; if (cartelE) cartelE.remove(); const e = cartelE = MINI.el('div', 'eb-cartel' + (clase ? ' ' + clase : ''), null, X.dom);
        e.appendChild(document.createTextNode(txt)); if (sub) MINI.el('small', null, sub, e); e.style.animationDuration = ms + 'ms';
        setTimeout(() => { if (cartelE === e) { e.remove(); cartelE = null; } }, ms);
      }
      function dice(txt, ms = 1700) { PU.habla = .5; S.blub(Math.min(5, 2 + Math.floor(txt.length / 12))); if (!conDom) return; globo.textContent = txt; globo.hidden = false; globo.classList.remove('eb-pop'); void globo.offsetWidth; globo.classList.add('eb-pop'); globoT = ms / 1000; }
      function estado(i, k) {
        const f = fichas[i]; if (!f || f.k === k) return; f.k = k;
        f.est.className = 'eb-est' + (k ? ' eb-on eb-' + k : ''); f.est.innerHTML = k === 'listo' || k === 'bien' ? SVG.si : k === 'mal' ? SVG.no : '';
      }
      function marcador() {
        let m = 0, l = null, emp = false; for (const p of P) { if (p.pts > m) { m = p.pts; l = p; emp = false; } else if (p.pts === m) emp = true; }
        P.forEach((p, i) => { const f = fichas[i]; if (!f) return; f.c.classList.toggle('eb-lider', p === l && !emp && m > 0); if (f.v !== p.pts) { f.v = p.pts; f.num.textContent = p.pts; f.c.classList.remove('eb-mas'); void f.num.offsetWidth; f.c.classList.add('eb-mas'); } });
      }
      function pintaRonda() {
        if (!rondaE) return; const D = RONDAS[ronda], ult = ronda === RONDAS.length - 1;
        rondaE.classList.remove('eb-elige', 'eb-urge'); rondaE.classList.toggle('eb-final', ult); rondaI.style.transform = 'scaleX(0)';
        rondaB.textContent = ult ? '¡Ronda final!' : 'Ronda ' + (ronda + 1) + ' de ' + RONDAS.length; rondaS.textContent = 'vale ' + D.val + (D.val === 1 ? ' punto' : ' puntos');
      }
      function muestraPista() {
        if (!conDom || pista || ronda > 1 || !humanos.length) return;
        pista = MINI.el('div', 'eb-pista', null, X.dom);
        if (tactil && humanos.length === 1) pista.textContent = 'Toca el barril donde está la perla';
        else if (tactil) pista.textContent = 'Toca el número de tu barril';
        else humanos.forEach(p => { const q = X.ent.textos(p.i).esq[0], s = MINI.el('span', null, null, pista); if (humanos.length > 1) { const b = MINI.el('b', null, p.j.n + ': ', s); b.style.setProperty('--c', p.j.col); } else s.append('Mueve con '); MINI.el('kbd', null, q.mov[1], s); MINI.el('kbd', null, q.mov[3], s); s.append(humanos.length > 1 ? ' y ' : ' y elige con '); MINI.el('kbd', null, q.acc, s); if (humanos.length === 1) s.append(' (o haz clic)'); });
      }
      const quitaPista = () => { if (pista) { pista.remove(); pista = null; } };
      function pintaTiras() {
        if (!tiras) return; const on = fase === 'juego' && etapa === 'elige';
        tiras.hidden = !(fase === 'juego' && (etapa === 'elige' || etapa === 'baraja' || etapa === 'muestra' || etapa === 'revela'));
        for (const q of tirasP) { q.tr.classList.toggle('eb-off', !on || q.p.lock >= 0); q.tr.classList.toggle('eb-ya', on && q.p.lock >= 0); q.bs.forEach((b, k) => { b.hidden = k >= nb; }); }
      }

      /* ---------- sonidos ---------- */
      const S = {
        desliza(v = 1) { son.ruido(.2, 460, 230, .05 * v, .7); },
        golpe(v = 1) { son.tono(150, 85, .12, 'sine', .14 * v); son.ruido(.06, 1300, 500, .05 * v, 1); },
        salto() { son.tono(320, 780, .22, 'triangle', .06); son.ruido(.25, 800, 2400, .03, .8); },
        amago() { son.tono(520, 380, .1, 'square', .03); son.tono(380, 540, .1, 'square', .03, .13); },
        gira() { for (let k = 0; k < 9; k++) son.ruido(.03, 2600, 2000, .045, 3, k * .065); son.tono(220, 440, .55, 'triangle', .05); },
        brillo() { son.notas([1319, 1568, 2093, 2637], .05, 'sine', .07); },
        bu() { son.tono(700, 1100, .07, 'square', .045); son.tono(900, 1300, .07, 'square', .045, .1); },
        elige() { son.tono(660, 990, .16, 'triangle', .13); son.tono(990, 990, .2, 'triangle', .08, .14); },
        tic(f, v = .045) { son.tono(f, f, .05, 'square', v); },
        fija(h) { son.tono(520, 880, .09, 'triangle', h ? .13 : .045); },
        pop() { son.tono(420, 250, .08, 'triangle', .07); son.ruido(.05, 2500, 1200, .03, 1.5); },
        redoble(d) { const nn = Math.floor(d / .045); for (let k = 0; k < nn; k++) son.ruido(.05, 700 + k * 9, 420, .05 + .08 * k / nn, 1.1, k * .045); },
        perla() { son.ruido(.8, 5200, 9000, .1, .6); son.notas([523, 659, 784, 1047, 1319], .065, 'triangle', .13); },
        nadie() { son.tono(392, 370, .22, 'sawtooth', .035); son.tono(370, 349, .22, 'sawtooth', .035, .25); son.tono(349, 262, .55, 'sawtooth', .04, .5); },
        mal() { son.tono(300, 200, .25, 'triangle', .06); },
        blub(k = 3) { for (let i = 0; i < k; i++) { const f = 230 + Math.random() * 170; son.tono(f, f * 1.45, .07, 'sine', .07, i * .09); } },
        guau() { son.tono(640, 470, .07, 'square', .045); son.tono(600, 430, .08, 'square', .04, .14); },
        gaviota() { son.tono(1500, 950, .22, 'sawtooth', .01); son.tono(1400, 900, .18, 'sawtooth', .009, .26); },
        nota(f, v = .05) { son.tono(f, f, .16, 'triangle', v); }
      };
      const BAJOS = [110, 130.8, 146.8, 164.8, 146.8, 130.8, 123.5, 98];
      let kMus = 0, tMus = 0, tOla = 2, tGav = 5, ultSeg = -1, redYa = false, perlaYa = false;

      /* ---------- dónde va cada cosa (cambia con la forma de la pantalla) ---------- */
      const SL = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
      function lugares(k) {
        for (let s = 0; s < k; s++) {
          if (angosto) { SL[s][0] = (s - (k - 1) / 2) * 1.3; SL[s][1] = k === 3 ? (s === 1 ? -.75 : .75) : (s % 2 ? -.8 : .8); }
          else { SL[s][0] = (s - (k - 1) / 2) * (k === 5 ? 2.02 : 2.15); SL[s][1] = .06 * SL[s][0] * SL[s][0] * (k === 3 ? 0 : 1); }
        }
      }
      const zJug = () => angosto ? 3.3 : 2.85, xJug = k => (k - (n - 1) / 2) * (angosto ? 1.18 : 1.4);
      // el camino de un barril durante un movimiento (u de 0 a 1) → AQ = [x, y, z, inclinación, vuelta]
      const AQ = [0, 0, 0, 0, 0];
      function camino(q, u) {
        const A = SL[q.a], B = SL[q.d], e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        if (q.k === 'gira') {
          // toda la fila gira como en una tornamesa (aplastada para no chocar con nadie)
          let cx = 0, cz = 0; for (let s = 0; s < nb; s++) { cx += SL[s][0]; cz += SL[s][1]; } cx /= nb; cz /= nb;
          const an = PI * e * q.lado, c = Math.cos(an), sn = Math.sin(an), dx = A[0] - cx, dz = A[1] - cz;
          AQ[0] = cx + dx * c - dz * sn + (B[0] - (2 * cx - A[0])) * e; AQ[2] = cz + dx * sn * .45 + dz * c + (B[1] - (2 * cz - A[1])) * e;
          AQ[1] = Math.sin(PI * u) * .12; AQ[3] = .08 * Math.sin(PI * u) * q.lado; AQ[4] = an; return AQ;
        }
        let bx = B[0], bz2 = B[1], ee = e;
        if (q.k === 'amago') { const H = SL[q.h]; bx = H[0]; bz2 = H[1]; ee = Math.sin(PI * u) * .36; }
        const dx = bx - A[0], dz = bz2 - A[1], L = Math.hypot(dx, dz) || 1; let nx = -dz / L, nz = dx / L; if (nz < 0) { nx = -nx; nz = -nz; }
        const lat = q.amp * q.lado * Math.sin(PI * u);
        AQ[0] = A[0] + dx * ee + nx * lat; AQ[2] = A[1] + dz * ee + nz * lat;
        AQ[1] = q.k === 'salto' ? Math.sin(PI * u) * (1.9 + .25 * L) : q.k === 'brinco' ? Math.sin(PI * u) * .3 : 0;
        AQ[3] = q.k === 'salto' ? 0 : Math.sin(PI * u) * .16 * Math.sign(dx || 1); AQ[4] = q.k === 'salto' ? -TAU * e * Math.sign(dx || 1) : 0;
        return AQ;
      }

      /* ---------- cámara ---------- */
      const co = { x: 0, y: 0, z: 0, d: 30, az: 0, el: .8 }, JG = { x: 0, y: 0, z: 0, d: 30, az: 0, el: .8 }, m = { x: 0, y: 0, z: 0, d: 30, az: 0, el: .8 };
      const PTS = [];
      function puntos(k) {
        PTS.length = 0; lugares(k);
        for (let s = 0; s < k; s++) { const [x, z] = SL[s]; PTS.push([x - RB, 0, z], [x + RB, 0, z], [x, 0, z + RB + .55], [x, HB + .15, z - RB], [x - RB, HB, z], [x + RB, HB, z]); }
        PTS.push([0, 3.55, OZ - .2], [.15, 4.45, OZ - .4], [-1.3, 1.6, OZ], [1.3, 1.6, OZ]);   // el pompón del gorro también entra
        for (let i = 0; i < n; i++) { const x = xJug(i), z = zJug(); PTS.push([x - .4, 0, z + .4], [x + .4, 0, z + .4], [x, 2.35, z]); }
        return PTS;
      }
      function encuadra() {
        const k = MINI.forma ? MINI.forma(W, Hh) : clamp((W / Hh - .53) / .97, 0, 1), el = MINI.mezcla ? MINI.mezcla(1.08, .74, k) : 1.08 + (.74 - 1.08) * k;
        const mg = MINI.margenes ? MINI.margenes(X.dom, { hud: '.eb-hud', tactil: 0, extra: { aba: tiras && !tiras.hidden ? (tiras.getBoundingClientRect().height + 4) * (angosto ? 1 : .3) : 0 } }) : { arr: 70, aba: 10, izq: 6, der: 6 };
        if (conDom && hud && hud.hidden) mg.arr = Math.max(mg.arr, angosto ? 110 : Hh < 520 ? 50 : 66);
        if (angosto) { mg.izq = Math.max(mg.izq, 16); mg.der = Math.max(mg.der, 16); }   // parado: que los barriles de las orillas no rocen el borde
        if (typeof MINI.encuadre === 'function') Object.assign(JG, MINI.encuadre(cam, puntos(nb), { az: 0, el, W, H: Hh, margen: mg, y: .6 }));
        else { puntos(nb); JG.x = 0; JG.y = .6; JG.z = .4; JG.el = el; JG.az = 0; JG.d = 30 / Math.min(1, W / Hh); }
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .35; cam.position.y += (Math.random() - .5) * sac * .35; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      let tEnc = 0, pod = null;
      function camara(dt) {
        if (fase === 'podio') return;
        Object.assign(m, JG); let vel = 3;
        if (fase === 'intro' || fase === 'cuenta') { m.az = Math.sin(tv * .25) * .22; m.d = JG.d * 1.12; m.el = JG.el - .08; vel = 2; }
        else if (fase === 'juego' && etapa === 'revela' && PL) { const k = ss(PL.red >= 0 ? PL.red : .5, (PL.red >= 0 ? PL.red : .5) + .8, te) * (1 - ss(PL.fin - .5, PL.fin, te)); m.d = JG.d * (1 - .07 * k); m.x = JG.x + SL[PL.ps][0] * .12 * k; vel = 2.2; }
        else if (fase === 'remate' && ganador) { const o = PV[ganador.i]; m.x = o.x * .7; m.z = o.z - .3; m.y = 1.2; m.d = Math.max(7, JG.d * .45); m.el = Math.max(.42, JG.el - .3); vel = 1.8; }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (m.el - co.el) * k; co.d += (m.d - co.d) * k; co.x += (m.x - co.x) * k; co.y += (m.y - co.y) * k; co.z += (m.z - co.z) * k; co.az += angdif(co.az, m.az) * k;
        pose();
      }

      /* ---------- el dedo y el ratón: tocar un barril ---------- */
      const oyentes = [], oye = (ev, f, op) => { window.addEventListener(ev, f, op); oyentes.push(() => window.removeEventListener(ev, f, op)); };
      const fuera = tg => tg && tg.closest && tg.closest('button, .mn-caja, .mn-res, .eb-tiras');
      function bajo(cx, cy) {
        const r = X.dom.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; let mej = -1, md = 1e9;
        for (let b = 0; b < nb; b++) {
          const o = BV[b], c = MINI.aPantalla(o.x, HB * .5, o.z, cam, W, Hh), l = MINI.aPantalla(o.x + RB, HB * .5, o.z, cam, W, Hh), rad = Math.max(40, Math.abs(l[0] - c[0]) * 1.45), d = Math.hypot(x - c[0], (y - c[1]) * .8);
          if (d < rad && d < md) { md = d; mej = pos[b]; }
        }
        return mej;
      }
      if (conDom && humanos.length) {
        const h0 = humanos[0];
        oye('pointerdown', e => { if (fuera(e.target) || (e.pointerType === 'mouse' && e.button !== 0) || (e.pointerType !== 'mouse' && humanos.length > 1 && tactil)) return; const s = bajo(e.clientX, e.clientY); if (s >= 0) toca(h0.i, s, true); });
        oye('pointermove', e => { if (e.pointerType !== 'mouse' || etapa !== 'elige' || fuera(e.target)) return; const s = bajo(e.clientX, e.clientY); if (s >= 0 && s !== h0.cur) toca(h0.i, s, false); });
      }

      /* ---------- un cuadro ---------- */
      function cuadro(dt) {
        mAgua.uniforms.t.value = tv;
        if (sac > 0) sac = Math.max(0, sac - dt * 2.4);
        if ((tEnc -= dt) <= 0) { tEnc = .5; encuadra(); }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        lugares(nb);
        const jg = fase === 'juego', D = ronda >= 0 ? RONDAS[ronda] : RONDAS[0];
        // ---- barriles
        let act = null; if (jg && etapa === 'baraja' && kMov > 0) { const mm = M.L[kMov - 1]; if (te < mm.t0 + mm.dur + .02) act = mm; else if (!mm.sono) { mm.sono = true; finMov(mm); } }
        for (let b = 0; b < 5; b++) {
          const o = BV[b]; o.vis = b < nb; if (!o.vis) continue;
          const sl = SL[pos[b]]; let x = sl[0], z = sl[1], y = 0, tilt = 0, giro = 0, vuelta = 0, enPista = false;
          if (act) for (const q of act.pis) if (q.b === b) { const u = clamp((te - act.t0) / act.dur, 0, 1); camino(q, u); x = AQ[0]; z = AQ[2]; y = AQ[1]; tilt = AQ[3]; if (q.k === 'salto') vuelta = AQ[4]; else giro = AQ[4]; enPista = true; o.tx = x; o.tz = z; if (u > .02 && u < .98 && q.k !== 'salto') pide('b' + b, x, y + HB + .05, z); }
          if (enPista) { o.x = x; o.z = z; } else { const k = 1 - Math.exp(-dt * 9); o.x += (x - o.x) * k; o.z += (z - o.z) * k; }
          if (b === nuevoB && jg && etapa === 'nuevo') { const u = clamp(te / .8, 0, 1); o.x = sl[0] * u + 0 * (1 - u); o.z = sl[1] * u + (OZ + .6) * (1 - u); y = Math.sin(PI * u) * 3.2 + (1 - u) * .8; vuelta = -TAU * u; o.entra = u; if (u >= 1 && o.lz !== 1) { o.lz = 1; o.vs = -6; S.golpe(1.2); sac = Math.max(sac, .35); ch.emite(o.x, .1, o.z, { n: 12, col: ['#e8d4b0', '#ffffff'], vel: 2.4, arriba: 1.6, tam: .14, vida: .5 }); } }
          o.y = y; o.tilt += (tilt - o.tilt) * (1 - Math.exp(-dt * 16)); o.giro = giro; o.flip = vuelta;
          // alza: cuánto lo levanta un tentáculo
          let alza = 0;
          if (jg && etapa === 'muestra') alza = alzaMuestra(b);
          else if (jg && etapa === 'revela' && PL) { const s = pos[b]; alza = ss(PL.sube[s], PL.sube[s] + .26, te); }
          else if (jg && etapa === 'nuevo') alza = b === nuevoB ? 0 : b === perla ? 1 : 1 - ss(0, .3, te);
          else if (fase === 'remate') alza = 1 - ss(0, .5, tRem);
          if (alza > .01 && !(b === nuevoB && etapa === 'nuevo')) pide('b' + b, o.x, HB + .05 + alza * 1.6, o.z);
          if (o.alza > .3 && alza <= .3 && jg) { o.vs = -4.5; S.golpe(.7); ch.emite(o.x, .05, o.z, { n: 6, col: ['#e8d4b0', '#fff6e3'], vel: 1.6, arriba: 1, tam: .1, vida: .35 }); }
          o.alza = alza;
          o.vs += (-o.sq * 160 - o.vs * 11) * dt; o.sq += o.vs * dt;
          // tapa que se asoma
          let tapa = 0; if (act && act.tipo === 'asoma' && act.b === b) { const u = clamp((te - act.t0) / act.dur, 0, 1); tapa = ss(.08, .25, u) * (1 - ss(.75, .92, u)); }
          o.tapa = tapa;
        }
        // matrices de los barriles
        let ib = 0;
        for (let b = 0; b < nb; b++) {
          const o = BV[b], yy = o.y + o.alza * 1.6 + Math.max(0, o.alza - .2) * Math.sin(tv * 6 + b) * .05;
          s3.set(1 - o.sq * .5, 1 + o.sq, 1 - o.sq * .5);
          if (o.flip) { e3.set(0, 0, o.flip); q4.setFromEuler(e3); v3.set(0, -HB / 2, 0).applyQuaternion(q4); m4.compose(ob.position.set(o.x + v3.x, yy + HB / 2 + v3.y, o.z + v3.z), q4, s3); }   // da la vuelta en el aire sobre su centro
          else { e3.set(o.alza > .05 ? Math.sin(tv * 4 + b) * .03 * o.alza : 0, o.giro, -o.tilt + (o.alza > .05 ? Math.sin(tv * 5 + b) * .04 * o.alza : 0)); q4.setFromEuler(e3); m4.compose(ob.position.set(o.x, yy, o.z), q4, s3); }
          barriles.setMatrixAt(ib, m4);
          m5.makeRotationX(-o.tapa * .55); m5.setPosition(0, HB - .02 + o.tapa * .42, -o.tapa * .1); m5.premultiply(m4); tapas.setMatrixAt(ib, m5); ib++;
        }
        barriles.count = tapas.count = ib; barriles.instanceMatrix.needsUpdate = tapas.instanceMatrix.needsUpdate = true;
        // círculos y números en el piso
        for (let s = 0; s < 5; s++) { const on = s < nb && fase !== 'podio'; NUM[s].visible = on; if (!on) continue; const [x, z] = SL[s]; NUM[s].position.set(x, .012, z + RB + .48); ob.position.set(x, .008, z); ob.rotation.set(0, 0, 0); ob.scale.setScalar(1); ob.updateMatrix(); aros.setMatrixAt(s, ob.matrix); }
        aros.count = fase === 'podio' ? 0 : nb; aros.instanceMatrix.needsUpdate = true;

        // ---- la perla
        cuadroPerla(dt);
        // ---- lo que asoma por la tapa y lo que hay debajo
        cuadroCosas(dt, act);
        // ---- tentáculos que no tienen trabajo: el tambor durante el redoble, saludar en el remate
        if (jg && etapa === 'revela' && PL && PL.red >= 0 && te > PL.red - .1 && te < PL.red + .95) { const g2 = Math.floor(te / .07) % 2; pide('d0', DRX - .18, .72 + (g2 ? .35 : 0), DRZ); pide('d1', DRX + .18, .72 + (g2 ? 0 : .35), DRZ); }
        if (fase === 'remate') { pide('d0', -2.6, 2.6 + Math.sin(tv * 9) * .5, OZ + 1.2); pide('d1', 2.6, 2.6 + Math.sin(tv * 9 + 2) * .5, OZ + 1.2); }
        brazos(dt);
        cuadroPulpo(dt, act);
        cuadroGente(dt);
        cuadroPerros(dt);
        cuadroAves(dt);
        cuadroMarcas(dt);
        cuadroHud(dt);
        musica(dt);
        ch.tick(dt); camara(dt);
      }
      // cuánto está levantado el barril b mientras Pancho esconde la perla
      function alzaMuestra(b) {
        const f = ronda ? 1 : 1.45, u = te / f, tgt = perla === b, ant = perlaAntes === b;
        let a = ronda ? 1 - ss(0, .3, te) : 0; if (ant) a = 1 - ss(.3, .55, u); if (tgt) a = Math.max(a, ss(.55, .8, u) * (1 - ss(1.12, 1.32, u))); return a;
      }
      function cuadroPerla(dt) {
        const jg = fase === 'juego', o = BV[perla], f = ronda ? 1 : 1.45, u = te / f;
        let x = o.x, y = .27, z = o.z, vis = o.alza > .04, s = 1, held = false;
        if (jg && etapa === 'muestra') {
          // de donde estaba (o de la mano de Pancho) sube, se luce arriba y baja al barril nuevo
          const sx = perlaAntes >= 0 ? BV[perlaAntes].x : 0, sz = perlaAntes >= 0 ? BV[perlaAntes].z : OZ + 1.2, sy = perlaAntes >= 0 ? .27 : 3.3, hx = 0, hy = 3.3, hz = -.4;
          const k1 = ss(0, .35, u), k2 = ss(.62, .95, u), k3 = ss(.95, 1.12, u);
          x = sx + (hx - sx) * k1; y = sy + (hy - sy) * k1; z = sz + (hz - sz) * k1;
          x += (o.x - x) * k2; z += (o.z - z) * k2; y += (2.1 - y) * k2; y += (.27 - y) * k3;
          y += Math.sin(Math.min(1, u / .62) * PI) * .25; vis = true; held = u < 1.05; s = 1 + .25 * ss(.3, .45, u) * (1 - ss(.55, .65, u));
          if (u > .95 && u < 1.12 && !perlaYa) { perlaYa = true; }
        }
        if (fase === 'remate' && ganador) { const g = PV[ganador.i], k = ss(.4, 1.3, tRem); x = o.x + (g.x - o.x) * k; z = o.z + (g.z - o.z) * k; y = .27 + (g.alto + .55 - .27) * k + Math.sin(k * PI) * 1.6; vis = true; s = 1 + .15 * k; held = k < .05; }
        PE.x = x; PE.y = y; PE.z = z; perlaM.position.set(x, y, z); perlaM.visible = vis; perlaM.scale.setScalar(s); perlaM.rotation.y += dt * 1.5;
        if (held) pide('perla', x, y + .2, z);
        // el brillo: fuerte cuando se luce o cuando aparece al revelar
        let br = 0; if (jg && etapa === 'muestra') br = .55 + .45 * ss(.25, .4, u) * (1 - ss(.6, .8, u)); else if (jg && (etapa === 'revela' || etapa === 'puntos') && vis) br = .5 + .4 * Math.sin(tv * 6) * .5 + (etapa === 'revela' && PL ? .8 * (1 - ss(PL.tP + .2, PL.tP + 1, te)) * ss(PL.tP, PL.tP + .15, te) : 0); else if (fase === 'remate') br = .8; else if (vis) br = .35;
        mBrillo.opacity += ((vis ? br : 0) - mBrillo.opacity) * Math.min(1, dt * 12); brillo.position.set(x, y + .05, z - .3);   // el brillo va detrás de la perla brillo.scale.setScalar(1.6 + br * 1.2 + Math.sin(tv * 4) * .08); brillo.visible = mBrillo.opacity > .01;
      }
      function cuadroCosas(dt, act) {
        // asoma: un brillo dorado (si ahí está la perla) o un cangrejo que saluda
        const cg = cangrejo.g; let cgVis = false;
        rayo.visible = false;
        if (act && act.tipo === 'asoma' && act.b >= 0) {
          const o = BV[act.b], u = clamp((te - act.t0) / act.dur, 0, 1), k = ss(.1, .28, u) * (1 - ss(.72, .9, u));
          if (act.hay) { rayo.visible = k > .01; mRayo.opacity = .55 * k; rayo.position.set(o.x, HB + .05, o.z); rayo.scale.set(1, .4 + k, 1); }
          else { cgVis = k > .01; cg.position.set(o.x, HB - .35 + k * .55, o.z + .05); cg.rotation.set(0, Math.sin(tv * 3) * .3, 0); cg.scale.setScalar(.9 + .1 * k); for (let i = 0; i < 2; i++) cangrejo.pz[i].rotation.z = (i ? -1 : 1) * (.4 + Math.sin(tv * 16 + i) * .5); }
        }
        // debajo de los barriles vacíos, cuando se levantan
        const usados = [false, false, false, false];
        for (let b = 0; b < 5; b++) {
          const k = BAJO[b]; if (k < 0 || b >= nb || (b === perla && etapa === 'revela')) continue; const o = BV[b], vis = o.alza > .05 && (etapa === 'revela' || ((etapa === 'muestra' || etapa === 'nuevo') && te < .32));
          if (!vis) continue;
          const sh = ss(.05, .6, o.alza);
          if (k === 4) { if (cgVis) continue; cgVis = true; cg.position.set(o.x, 0, o.z); cg.rotation.set(0, Math.sin(tv * 2 + b) * .4, 0); cg.scale.setScalar(sh * 1.15); for (let i = 0; i < 2; i++) cangrejo.pz[i].rotation.z = (i ? -1 : 1) * (.4 + Math.sin(tv * 14 + i) * .5); cg.position.x += Math.sin(tv * 5 + b) * .1; }
          else { if (usados[k]) continue; usados[k] = true; const c = COSAS[k]; c.visible = true; c.position.set(o.x, k === 0 ? Math.abs(Math.sin(tv * 7 + b)) * .25 : 0, o.z); c.rotation.set(k === 0 ? Math.sin(tv * 14) * .4 : 0, b * 1.3 + (k === 2 ? tv * .5 : 0), k === 0 ? PI / 2 * .0 : 0); c.scale.setScalar(sh * 1.25); }
        }
        for (let k = 0; k < 4; k++) if (!usados[k]) COSAS[k].visible = false;
        cg.visible = cgVis;
      }
      function cuadroPulpo(dt, act) {
        const g = PU, jg = fase === 'juego';
        // mira lo que se mueve (o la perla cuando se luce)
        let mx = 0, my = .6; if (act && act.pis.length) { let sx = 0; for (const q of act.pis) sx += BV[q.b >= 0 ? q.b : 0].x; mx = sx / act.pis.length / 4; my = .2; } else if (jg && etapa === 'muestra') { mx = PE.x / 4; my = (PE.y - 1.6) / 3; } else if (jg && etapa === 'elige') { mx = Math.sin(tv * 1.7) * .6; my = .1; } else if (jg && etapa === 'revela' && PL) { mx = SL[PL.ps][0] / 4; my = -.2; }
        g.mira[0] += (clamp(mx, -1, 1) - g.mira[0]) * Math.min(1, dt * 10); g.mira[1] += (clamp(my, -1, 1) - g.mira[1]) * Math.min(1, dt * 10);
        g.pup.forEach((p, i) => { p.position.x = (i ? -.38 : .38) + g.mira[0] * .1; p.position.y = 1.64 + g.mira[1] * .08; });
        // parpadeo y caras
        g.tParp -= dt; if (g.tParp <= 0) { g.parp = .14; g.tParp = 2 + Math.random() * 2.5; } if (g.parp > 0) g.parp -= dt;
        const risa = g.risa > 0, enojo = g.enojo > 0; if (g.risa > 0) g.risa -= dt; if (g.enojo > 0) g.enojo -= dt;
        const ojo = g.parp > 0 ? .1 : risa ? .45 : 1; g.par.forEach(p => { p.scale.y += (ojo - p.scale.y) * Math.min(1, dt * 25); });
        g.pup.forEach(p => { p.scale.y = Math.max(.1, g.par[0].scale.y); p.visible = g.par[0].scale.y > .35; });
        const habla = (g.habla || 0) > 0; if (habla) g.habla -= dt;
        g.boca.visible = !enojo && !(habla && Math.sin(tv * 30) > 0); g.bocaO.visible = !g.boca.visible; g.boca.rotation.z = 0; g.boca.scale.set(1, risa ? 1.5 : 1, 1);
        // el cuerpo se mece, se estira cuando revuelve y brinca de risa
        const trab = act ? 1 : 0, sx = 1 + .03 * Math.sin(tv * 2.2) - (risa ? .04 * Math.sin(tv * 22) : 0), sy = 1 - .03 * Math.sin(tv * 2.2) + .04 * trab * Math.sin(tv * 14) + (risa ? .05 * Math.sin(tv * 22) : 0);
        g.cu.scale.set(sx, sy, sx); g.cu.rotation.z = g.mira[0] * -.12 + (enojo ? Math.sin(tv * 30) * .04 : 0); g.cu.rotation.x = -.05 + g.mira[1] * -.05; g.g.position.y = Math.sin(tv * 1.6) * .06 - .05;
        if (Math.random() < dt * 1.2) ch.emite(rr(-1.4, 1.4), YA + .05, OZ + rr(.6, 1.3), { n: 1, col: ['#e6f7ff', '#ffffff'], vel: .15, arriba: .8, tam: .07, vida: 1.2, g: -1.2 });
        // el globo de lo que dice
        if (globo && !globo.hidden) { globoT -= dt; if (globoT <= 0) globo.hidden = true; else { const [x, y] = MINI.aPantalla(1.15, 2.75, OZ, cam, W, Hh), gw = globo.offsetWidth, gh = globo.offsetHeight, techo = hud && !hud.hidden ? hud.offsetTop + hud.offsetHeight + 10 : 6; globo.style.transform = `translate(${clamp(x - 22, 8, W - gw - 8).toFixed(0)}px, ${clamp(y - gh - 4, techo, Hh - gh - 6).toFixed(0)}px)`; } }
      }
      function cuadroGente(dt) {
        const jg = fase === 'juego';
        P.forEach((p, i) => {
          const o = PV[i]; let x = xJug(i), z = zJug(), yaw = PI, modo = false, cara = 'normal';
          if (fase === 'remate' && p === ganador) { yaw = 0; modo = 'festeja'; cara = 'risa'; }
          else if (fase === 'remate') { yaw = 0; modo = P.indexOf(p) >= 0 && orden && orden.indexOf(i) === n - 1 && n > 2 ? 'triste' : false; cara = modo ? 'triste' : 'feliz'; }
          else if (jg && (etapa === 'revela' || etapa === 'puntos') && puntuado) { if (p.ok) { yaw = 0; modo = 'festeja'; cara = 'risa'; } else { modo = 'triste'; cara = 'triste'; yaw = PI - .5 * Math.sign(xJug(i) || 1); } }
          else if (jg && etapa === 'revela') { cara = 'wow'; }
          else if (jg && etapa === 'elige') { cara = p.lock >= 0 ? 'feliz' : 'normal'; }
          else if (jg && (etapa === 'baraja' || etapa === 'muestra')) cara = 'wow';
          else cara = 'feliz';
          o.x = x; o.z = z; o.yaw += angdif(o.yaw, yaw) * Math.min(1, dt * 7);
          if (o.vy !== 0 || o.y > 0) { o.vy -= 22 * dt; o.y += o.vy * dt; if (o.y <= 0) { o.y = 0; o.vy = 0; } }
          o.vs += (-o.s * 170 - o.vs * 12) * dt; o.s += o.vs * dt;
          o.g.position.set(x, o.y, z); o.giro.rotation.y = o.yaw; o.fig.scale.set(FS * (1 - o.s * .4), FS * (1 + o.s), FS * (1 - o.s * .4));
          o.fig.anim(tv + i * .7, modo); gesto(o, cara);
          const f = o.fig.fig;
          if (f && f.head && !modo) {
            // la cabeza sigue lo que pasa en los barriles
            let tx2 = 0; if (jg && etapa === 'baraja' && kMov > 0) { const mm = M.L[kMov - 1]; let sx = 0, c = 0; for (const q of mm.pis) if (q.b >= 0) { sx += BV[q.b].x; c++; } if (c) tx2 = sx / c; } else if (jg && etapa === 'muestra') tx2 = PE.x; else if (jg && etapa === 'elige') tx2 = p.hum && p.lock < 0 ? SL[p.cur][0] : 0;
            o.mira += (clamp(Math.atan2(tx2 - x, -(0 - z)) * -1, -.7, .7) - o.mira) * Math.min(1, dt * 6); f.head.rotation.y += o.mira; f.head.rotation.x += -.12;
          }
          // al revelar, cada quien apunta a su barril
          if (f && f.arms && jg && etapa === 'revela' && !puntuado && p.lock >= 0 && te > .25) { const k = ss(.25, .5, te), A = f.arms[1], dx = SL[p.lock][0] - x; A.rotation.x = -1.45 * k; A.rotation.z = -.16 - clamp(dx * -.12, -.6, .6) * k; }
          // pensando (mano en la barbilla) mientras elige
          if (f && f.arms && jg && etapa === 'elige' && p.lock < 0) { const A = f.arms[0]; A.rotation.x = -2.1; A.rotation.z = .55; }
          const top = MINI.aPantalla(x, o.alto + .42 + o.y, z, cam, W, Hh); pon(i, top[0], top[1], fase !== 'podio' && fase !== 'intro' && top[2]);
          const fl = FLO[i]; if (fl.v > 0) { fl.v -= dt; fl.y += dt * .9; fl.sp.position.set(fl.x, fl.y, fl.z); const e = Math.min(1, (1.3 - fl.v) * 8); fl.sp.scale.set(1.05 * e, .61 * e, 1); fl.sp.material.opacity = Math.min(1, fl.v * 3); if (fl.v <= 0) fl.sp.visible = false; }
        });
      }
      function cuadroPerros(dt) {
        const jg = fase === 'juego', xs = (n - 1) / 2 * (angosto ? 1.18 : 1.4) + (angosto ? .95 : 1.5);
        PERROS.forEach((d, k) => {
          const x = (k ? 1 : -1) * xs, z = zJug() + (angosto ? .55 : .3); d.x = x; d.z = z;
          if (d.ladra > 0) d.ladra -= dt; if (d.y > 0 || d.vy) { d.vy -= 20 * dt; d.y += d.vy * dt; if (d.y <= 0) { d.y = 0; d.vy = 0; } }
          d.g.position.set(x, d.y, z); d.g.rotation.y = (k ? -1 : 1) * 1.15;
          d.cola.rotation.z = Math.sin(tv * (d.ladra > 0 ? 22 : 9)) * (d.ladra > 0 ? .8 : .35);
          let mx = 0; if (jg && etapa === 'baraja' && kMov > 0) { const mm = M.L[kMov - 1]; if (mm.pis[0] && mm.pis[0].b >= 0) mx = BV[mm.pis[0].b].x; } else if (jg && etapa === 'muestra') mx = PE.x;
          d.cab.rotation.y = clamp(Math.atan2(mx - x, -z) - d.g.rotation.y, -.9, .9);
          d.cab.rotation.z = Math.sin(tv * .8 + k) * .12; d.cab.rotation.x = d.ladra > 0 ? -.3 : 0;
        });
      }
      const ladra = k => { const d = PERROS[k]; if (d.ladra > 0) return; d.ladra = .6; d.vy = 3; S.guau(); };
      function cuadroAves(dt) {
        GAV.forEach((a, k) => {
          a.t += dt; const r = 10 + k * 3, w = a.t * (.3 + k * .07) + k * 2.5, x = Math.sin(w) * r, z = -15 + Math.cos(w) * r * .35, y = 4.6 + k * 1.1 + Math.sin(a.t * .9) * .4;   // lejos, detrás del pulpo
          a.g.position.set(x, y, z); a.g.rotation.set(0, w + PI / 2, Math.sin(w) * .2); const fl = Math.sin(a.t * 9 + k) * .55; a.a1.rotation.z = fl; a.a2.rotation.z = -fl;
        });
        if ((tGav -= dt) <= 0) { tGav = 6 + Math.random() * 7; if (fase === 'juego' || fase === 'intro') S.gaviota(); }
        velero.position.y = YA + Math.sin(tv * .9) * .12; velero.rotation.z = Math.sin(tv * .7) * .05;
      }
      function cuadroMarcas(dt) {
        const jg = fase === 'juego';
        // la flecha de cada persona mientras elige
        FLE.forEach((f, k) => {
          const p = f.p, ve = jg && etapa === 'elige' && (p.lock < 0 || humanos.length === 1) && !tirasP.some(q => q.p === p);   // con botones numerados no hay flecha
          f.s += ((ve ? 1 : 0) - f.s) * Math.min(1, dt * 14); const vis = f.s > .02; f.g.visible = f.aro.visible = vis; if (!vis) return;
          const o = BV[enSlot(p.cur) >= 0 ? enSlot(p.cur) : 0], mismos = FLE.filter(g => g.s > .1 && g.p.cur === p.cur), j = mismos.indexOf(f), off = (j - (mismos.length - 1) / 2) * .48;
          f.x += (o.x + off - f.x) * Math.min(1, dt * 22); f.z += (o.z - f.z) * Math.min(1, dt * 22);
          if (f.pop > 0) f.pop -= dt;
          const fijo = p.lock >= 0, y = HB + .45 + (fijo ? 0 : Math.abs(Math.sin(tv * 5)) * .22), sc = f.s * (1 + (f.pop > 0 ? f.pop * 2 : 0)) * (fijo ? .8 : 1);
          f.g.position.set(f.x, y, f.z); f.g.scale.setScalar(sc); f.g.rotation.y = tv * 2;
          f.aro.position.set(o.x, .02 + j * .004, o.z); f.aro.scale.setScalar(f.s * (1 + j * .18)); f.aro.material.opacity = (fijo ? .55 : .9) * f.s;
        });
        // banderitas al revelar
        const cuenta = [0, 0, 0, 0, 0], tot = [0, 0, 0, 0, 0];
        if (jg && (etapa === 'revela' || etapa === 'puntos')) for (const p of P) if (p.lock >= 0) tot[p.lock]++;
        P.forEach((p, i) => {
          const B = BAN[i], ve = jg && (etapa === 'revela' || etapa === 'puntos') && p.lock >= 0 && te > (etapa === 'revela' ? .1 + i * .11 : 0) && !(etapa === 'puntos' && te > .5);
          if (ve && !B.vis) { B.vis = true; S.pop(); }
          if (!ve) B.vis = false; if (ve) { B.slot = p.lock; B.k = cuenta[p.lock]++; B.m2 = tot[p.lock]; }
          B.s += ((ve ? 1 : 0) - B.s) * Math.min(1, dt * (ve ? 18 : 10)); B.m.visible = B.s > .02 && B.slot >= 0 && B.slot < nb; if (!B.m.visible) return;
          const x = SL[B.slot][0], z = SL[B.slot][1], off = (B.k - (B.m2 - 1) / 2) * .34;
          let y = 0; if (puntuado && p.ok) y = Math.abs(Math.sin(tv * 8 + i)) * .25;
          B.m.position.set(x + off, y, z + RB + .18); B.m.scale.setScalar(B.s * (puntuado && !p.ok ? .85 : 1)); B.m.rotation.set(puntuado && !p.ok ? .35 : 0, Math.sin(tv * 3 + i) * .25, puntuado && !p.ok ? .3 * Math.sign(off || 1) : 0);
        });
      }
      function cuadroHud(dt) {
        if (!conDom || fase !== 'juego') return;
        if (etapa === 'elige' && rondaE) {
          const D = RONDAS[ronda], rest = Math.max(0, D.ver - te), sg = Math.ceil(rest);
          rondaI.style.transform = 'scaleX(' + (rest / D.ver).toFixed(3) + ')';
          if (sg !== ultSeg && P.some(p => p.hum && p.lock < 0)) { ultSeg = sg; rondaS.textContent = sg + (sg === 1 ? ' segundo' : ' segundos'); if (sg <= 3 && sg > 0) { rondaE.classList.add('eb-urge'); S.tic(sg === 1 ? 1180 : 980, .05); } }
          P.forEach((p, i) => estado(i, p.lock >= 0 ? 'listo' : 'piensa'));
        }
        pintaTiras();
      }
      function musica(dt) {
        if (fase !== 'juego') return;
        if (etapa === 'baraja' || etapa === 'muestra') {
          tMus -= dt; if (tMus > 0) return; const D = RONDAS[ronda]; tMus += etapa === 'baraja' ? D.dur / 2 : .3; if (tMus < -.3) tMus = 0; const k = kMus++;
          if (k % 2 === 0) S.nota(BAJOS[(k >> 1) % 8], etapa === 'baraja' ? .06 : .035); else son.ruido(.03, 6500, 5000, etapa === 'baraja' ? .02 : .01, 2);
        } else if (etapa === 'elige') { tMus -= dt; if (tMus > 0) return; tMus += .5; S.tic(1800, .018); }
        // el redoble y la perla al revelar
        if (etapa === 'revela' && PL) {
          if (PL.red >= 0 && te >= PL.red && !redYa) { redYa = true; S.redoble(.88); }
          if (te >= PL.tP && !perlaYa) { perlaYa = true; }
        }
      }
      // un movimiento terminó: golpe, polvo y rebote de los barriles
      function finMov(mm) {
        if (mm.tipo === 'asoma' || mm.tipo === 'amago') return;
        let k = 0; for (const q of mm.pis) if (q.b >= 0) { const o = BV[q.b]; o.vs = q.k === 'salto' ? -7 : -3.2; if (k++ < 3) ch.emite(o.x, .05, o.z, { n: q.k === 'salto' ? 10 : 4, col: ['#e8d4b0', '#fff6e3'], vel: q.k === 'salto' ? 2.6 : 1.4, arriba: 1, tam: .11, vida: .35 }); }
        S.golpe(mm.tipo === 'salto' ? 1.3 : .6); if (mm.tipo === 'salto') sac = Math.max(sac, .3);
      }

      /* ---------- el final: el podio sobre barriles ---------- */
      function podio(ord) {
        pod = { items: [], ancho: 0 }; if (hud) hud.hidden = true; if (cartelE) { cartelE.remove(); cartelE = null; } quitaPista(); if (tiras) tiras.hidden = true; if (globo) globo.hidden = true;
        P.forEach((p, i) => { pon(i, 0, 0, false); BAN[i].m.visible = false; }); FLE.forEach(f => { f.g.visible = f.aro.visible = false; }); COSAS.forEach(c => { c.visible = false; }); cangrejo.g.visible = false; rayo.visible = false; aros.count = 0; NUM.forEach(q => { q.visible = false; });
        const xs = [[-.85, .85], [0, -1.75, 1.75], [-.9, -2.65, .9, 2.65]][ord.length - 2] || [0], hs = [1.05, .72, .45, 0];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.2;
        ord.forEach((pi, k) => {
          const x = xs[k], h = hs[k] * HB, o = PV[pi]; o.g.position.set(x, h, 2.2); o.giro.rotation.y = 0; o.y = h; o.yaw = 0; o.vy = 0;
          if (k < 3) { m4.compose(ob.position.set(x, 0, 2.2), q4.identity(), s3.set(1.12, hs[k], 1.12)); barriles.setMatrixAt(k, m4); m5.makeTranslation(0, HB - .02, 0); m5.premultiply(m4); tapas.setMatrixAt(k, m5); }
          pod.items.push({ o, k, x, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        barriles.count = tapas.count = Math.min(3, ord.length); barriles.instanceMatrix.needsUpdate = tapas.instanceMatrix.needsUpdate = true;
        const g0 = PV[ord[0]]; perlaM.visible = true; brillo.visible = true; mBrillo.opacity = .8;
        PERROS.forEach((d, k) => { d.g.position.set((k ? 1 : -1) * (pod.ancho + .7), 0, 2.5); d.g.rotation.y = (k ? -1 : 1) * .4; });
        S.perla(); co.az = 0; encPodio(); pod.g0 = g0;
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) { const fr = Math.min(.5, (pod.items.length * 48 + 190) / Hh); co.x = 0; co.d = Math.max(9.5, (pod.ancho + .6) / (tf * asp)); co.el = .12; co.z = 2.2; co.y = 1.3 - co.d * tf * (.92 - 2 * fr) * .9; pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(9.5, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 1.6; co.z = 2.2; co.el = .1; pose();
      }
      function cuadroPodio(dt) {
        for (const it of pod.items) {
          const o = it.o; if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); } else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); } else { o.fig.anim(tv + it.k, false); gesto(o, it.k === 1 ? 'feliz' : 'normal'); }
          o.fig.scale.setScalar(FS * 1.05);
        }
        const g0 = pod.g0; perlaM.position.set(g0.g.position.x, g0.g.position.y + g0.alto * 1.05 + .55 + Math.sin(tv * 3) * .08, 2.2); perlaM.rotation.y += dt * 2; perlaM.scale.setScalar(1.5);
        brillo.position.copy(perlaM.position); brillo.position.z -= .4; brillo.scale.setScalar(2.2 + Math.sin(tv * 4) * .2);
        if (Math.random() < dt * 14) ch.emite((Math.random() - .5) * 12, 7, 1 + (Math.random() - .5) * 4, { n: 2, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 3.5, g: 4, plano: true });
        PERROS.forEach((d, k) => { d.vy -= 20 * dt; d.y += d.vy * dt; if (d.y <= 0) { d.y = 0; d.vy = 2.6 + k * .4; } d.g.position.y = d.y; d.cola.rotation.z = Math.sin(tv * 20) * .8; });
        pide('d0', -2.4, 3 + Math.sin(tv * 8) * .5, OZ + 1); pide('d1', 2.4, 3 + Math.sin(tv * 8 + 2) * .5, OZ + 1); brazos(dt); PU.risa = 1; cuadroPulpo(dt, null);
        cuadroAves(dt); mAgua.uniforms.t.value = tv; encPodio();
      }

      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); angosto = w / h < 1; encuadra(); if (fase === 'podio') encPodio(); else { camara(10); } },
        muestraHud() { if (hud) { hud.hidden = false; encuadra(); } },
        nuevo(b) { const o = BV[b]; o.lz = 0; o.vis = true; dice(['¡Uno más!', '¡Más barriles!', '¡Esto se pone difícil!'][azar(3)], 1300); S.salto(); pintaRonda(); tEnc = 0; },
        muestra(D) {
          perlaYa = false; redYa = false; pintaRonda(); P.forEach((p, i) => estado(i, ''));
          const ult = ronda === RONDAS.length - 1;
          if (ronda === 0) { dice('¡Miren bien dónde queda la perla!', 2400); }   // sin cartel: el «¡Ya!» de la cuenta está en pantalla y se tapaban
          else if (ult) { cartel('¡Ronda final!', 'vale 3 puntos', 'eb-rosa', 1700); dice('¡Ahora sí, a toda velocidad!', 1600); }
          else { cartel('Ronda ' + (ronda + 1), 'vale ' + D.val + (D.val === 1 ? ' punto' : ' puntos'), '', 1300); }
          son.notas([523, 659, 784], .09, 'triangle', .08); setTimeout(() => { if (!hecho) S.brillo(); }, ronda ? 450 : 650);
          tEnc = 0;
        },
        baraja() { dice(['¡Atentos!', '¡No le quiten el ojo!', '¡Ahí va!', '¿Podrán seguirme?', '¡Más rápido!'][Math.min(4, ronda === 0 ? 0 : 1 + azar(4))], 1100); tMus = 0; },
        mov(m) {
          if (m.tipo === 'asoma') { setTimeout(() => { if (hecho) return; if (m.hay) S.brillo(); else S.bu(); }, m.dur * 220); return; }
          if (m.tipo === 'salto') S.salto(); else if (m.tipo === 'gira') S.gira(); else if (m.tipo === 'amago') S.amago(); else S.desliza(m.tipo === 'doble' || m.tipo === 'ciclo' ? 1.4 : 1);
        },
        elige() {
          ultSeg = -1; tMus = 0; S.elige(); dice('¿Dónde quedó la perla?', 1500);
          if (rondaE) { rondaE.classList.add('eb-elige'); rondaB.textContent = '¡Elige!'; }
          muestraPista(); FLE.forEach(f => { f.x = BV[enSlot(f.p.cur)].x; f.z = BV[enSlot(f.p.cur)].z; });
        },
        cursor(p) { const f = FLE.find(f => f.p === p); if (f) f.pop = .12; S.tic(1300, p.hum ? .04 : 0); },
        fija(p) { const f = FLE.find(f => f.p === p); if (f) f.pop = .2; S.fija(p.hum); estado(p.i, 'listo'); const o = PV[p.i]; o.vy = 3.2; if (humanos.length === 1 && p.hum) quitaPista(); },
        revela(pl) {
          quitaPista(); pintaRonda(); P.forEach((p, i) => estado(i, ''));
          const tipos = mezcla([0, 1, 2, 3, 4]); let k = 0; BAJO.fill(-1); for (let b = 0; b < nb; b++) if (b !== perla) BAJO[b] = tipos[k++ % 5];
          if (pl.red >= 0) cartel('¿Dónde está?', null, 'eb-blanco', 1300);
        },
        puntua(bien) {
          const D = RONDAS[ronda]; S.perla(); sac = Math.max(sac, .4);
          const o = BV[perla]; ch.emite(o.x, .5, o.z, { n: 34, col: ['#ffd23f', '#fff6c2', '#ffffff', '#ffb3c2'], vel: 4.2, arriba: 4.5, tam: .13, vida: .9 }); ch.emite(o.x, 1.5, o.z, { n: 18, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b'], vel: 2.6, arriba: 3, tam: .12, vida: 1.6, g: 5, plano: true });
          P.forEach((p, i) => { estado(i, p.ok ? 'bien' : 'mal'); if (p.ok) { flota(i, '+' + p.gana, p.gana > D.val ? '#7dffb0' : '#ffd84a'); PV[i].vy = 5; PV[i].vs = 3; } else PV[i].vs = -2; });
          setTimeout(() => { if (!hecho && bien.length < n) S.mal(); }, 200);
          marcador();
          if (!bien.length) { PU.risa = 2; dice(['¡Jo, jo! ¡Nadie la vio!', '¡Los engañé a todos!', '¡Ja! ¡Estaba aquí!'][azar(3)], 1900); S.nadie(); }
          else if (bien.length === n && n > 1) { PU.enojo = 1.4; dice(['¡No puede ser! ¡Todos la vieron!', '¡Qué buen ojo tienen!'][azar(2)], 1800); ladra(0); ladra(1); }
          else if (bien.length === 1 && n > 2) { PU.enojo = 1; dice('¡Qué ojo, ' + bien[0].j.n + '! +1 extra', 1800); ladra(bien[0].j.who === 'yorka' ? 1 : 0); if (conDom) ui.aviso('¡Solo ' + bien[0].j.n + ' la vio!', bien[0].j.col, 1600); }
          else { dice(['¡Bien visto!', '¡Uy, casi!', '¡Nada mal!'][azar(3)], 1400); ladra(azar(2)); }
        },
        puntos() { ultSeg = -1; },
        pant(s) { const r = X.dom.getBoundingClientRect(), c = MINI.aPantalla(SL[s][0], HB * .5, SL[s][1], cam, W, Hh); return [r.left + c[0], r.top + c[1]]; },
        remate(g) {
          if (hud) { marcador(); P.forEach((p, i) => estado(i, '')); }
          cartel('¡Fin!', null, 'eb-blanco', 1300); PU.enojo = 0; PU.risa = 0;
          setTimeout(() => { if (hecho) return; PU.habla = .6; if (conDom) ui.aviso('¡' + g.j.n + ' gana con ' + g.pts + (g.pts === 1 ? ' punto' : ' puntos') + '!', g.j.col, 2400); son.notas([523, 659, 784, 1047], .1, 'triangle', .13); ladra(0); setTimeout(() => ladra(1), 250); }, 700);
          P.forEach((p, i) => estado(i, ''));
        },
        cierra() {
          oyentes.forEach(f => f()); ch.cierra(); texs.forEach(x => x.dispose()); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose());
          [barriles, tapas, tent, aros].forEach(im => im.dispose()); MINI.suelta(esc);
          if (conDom) { [hud, cartelE, globo, pista, tiras].forEach(e => e && e.remove()); X.dom.classList.remove('eb-raiz'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) {
        const hum = P.filter(p => p.hum), tac = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
        X.ui.intro({ titulo: '¿En Qué Barril Está?', regla: 'Pancho el pulpo esconde una perla bajo un barril y los revuelve. No le quites el ojo: cuando paren, elige el barril donde quedó.', accion: 'elegir', pista: 'Seis rondas, cada vez más rápidas. Si empatan, gana quien acertó más rápido.', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (cj) {
          cj.querySelectorAll('.mn-que').forEach((e, k) => { if (k % 2 === 0) e.textContent = 'cambiar de barril'; });
          cj.querySelectorAll('.mn-nota').forEach(e => { for (const q of e.children.length ? e.children : [e]) q.textContent = q.textContent.replace('arrastra y toca el botón', hum.length > 1 ? 'toca el número de tu barril' : 'toca el barril'); });
          if (tac) cj.querySelectorAll('.mn-tac .mn-nota').forEach(e => { e.textContent = hum.length > 1 ? 'Con el dedo: toca el número de tu barril en tus botones' : 'Con el dedo: toca el barril donde crees que está la perla'; });
        }
        if (rg) {
          const ley = MINI.el('div', 'eb-ley'); rg.after(ley);
          [['perla', 'Mira la perla', 'se esconde en un barril'], ['barril', 'Síguela', 'cruces, saltos y amagos'], ['rayo', 'Elige rápido', 'el más rápido desempata']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) V.cierra(); },
      dev: {
        P, RONDAS, NIV, pos, get fase() { return fase; }, get etapa() { return etapa; }, get ronda() { return ronda; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; },
        get pausa() { return pausa; }, set pausa(v) { pausa = !!v; }, get perla() { return perla; }, get nb() { return nb; }, get M() { return M; }, get te() { return te; }, get marca() { return P.map(p => p.pts); },
        toca(i, s, f) { toca(i, s, f); },
        pant(s) { return V && V.pant ? V.pant(s) : null; }
      }
    };
  }
})();
