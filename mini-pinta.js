'use strict';
/* Minijuego "Pinta la Plaza".
   Una plaza colonial de colores (portales con arcos, la parroquia con su cúpula de azulejos, papel picado, una fuente en
   medio y, a lo lejos, los arcos del acueducto). El piso es de baldosas claras: cada quien pinta con su color las que pisa,
   también las de los demás. Un solo botón: el brochazo, un arrancón corto que pinta más ancho; si con él chocas a alguien,
   lo haces girar y se le cae la brocha un momento. De vez en cuando bajan globos con objetos: bomba de pintura (pinta un
   círculo grande), rodillo (unos segundos pintas el triple de ancho) y balde (una línea recta hasta la pared).
   Dura 45 segundos y los últimos 10 son de locura. Gana quien tenga más baldosas de su color; si hay empate, quien pintó
   más en toda la partida; si sigue, a la suerte. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const LB = .8, TH = .18, TY = .1;                          // de centro a centro de dos baldosas, su grueso y la altura de su centro
  const DIM = [0, 0, [18, 12], [20, 12], [22, 14]];          // baldosas a lo ancho y a lo largo, según cuántos juegan
  const HF = 1.6, RCF = .55;                                 // la fuente: media anchura del cuadro que ocupa (4 × 4 baldosas) y el redondeo de sus esquinas
  const RP = .42, VEL = 5.6, AGIL = 12;                      // radio de un jugador, su velocidad y qué tan pronto la alcanza
  const BR = [.7, 1.05, 1.75];                               // hasta dónde pinta la brocha: caminando, en el brochazo y con el rodillo
  const DASH_V = 14.5, DASH_T = .22, DASH_CD = 2, DASH_R = 1.05;   // brochazo: velocidad, cuánto dura, cuánto tarda en recargar y a qué distancia pega
  const GIRO = .85, SINB = 1.35, INV = 1.9, TROP = .45;      // si te dan un brochazo: segundos girando, sin brocha y sin que te puedan volver a tumbar; y el resbalón del balde
  const ROD_T = 4.5, BOMBA_R = 2.3, BALDE_R = .85, BALDE_V = 18;
  const DUR = 45, FIEBRE = 10, PASO = 1 / 120;
  const BOMBA = 0, RODILLO = 1, BALDE = 2, CAE = 1.3, RCOGE = .8, VALOR = [21, 24, 18];   // objetos: cuánto tardan en bajar, a qué distancia se agarran y cuánto valen para las máquinas (en baldosas)
  const OF3 = [-.45, 0, .45], OF5 = [-.9, -.45, 0, .45, .9], OF7 = [-1.4, -.93, -.47, 0, .47, .93, 1.4];
  // Máquinas: fácil, normal y difícil. react = cada cuánto deciden; var = qué tan mal comparan; ver = cuántos rumbos prueban (0 = deambulan);
  // largo = hasta dónde planean; lider = ganas de quitarle baldosas al que va primero; nuevo = gusto por las baldosas sin pintar; obj = interés en los objetos y objR = desde dónde los ven;
  // calc = se dan cuenta si un rival llega antes; emb = ganas de tumbar a alguien; pDash = usan el brochazo para pintar o para ganar un objeto;
  // pausa = a veces se quedan pensando; torpe = a veces se van a cualquier lado; apunta = qué tan chueco tiran el brochazo; balde = apuntan el balde.
  const NIV = [
    { react: .5, var: 1, ver: 0, largo: 0, lider: 0, obj: .55, objR: 4.5, calc: 0, emb: .06, pDash: .1, pausa: .16, torpe: .15, apunta: .7, balde: 0 },
    { react: .26, var: .5, ver: 10, largo: 5.2, lider: .35, nuevo: .1, obj: 1, objR: 8, calc: .6, emb: .22, pDash: .35, pausa: .04, torpe: .06, apunta: .3, balde: 0 },
    { react: .15, var: .2, ver: 18, largo: 8.4, lider: .5, nuevo: .2, obj: 1.2, objR: 14, calc: 1, emb: .42, pDash: .7, pausa: 0, torpe: 0, apunta: .1, balde: 1 }
  ];
  const COLOBJ = ['#9a6ae0', '#ffd23f', '#22b8b0'];          // el globo de cada objeto

  const SVG = {
    brocha: '<svg viewBox="0 0 40 40"><g transform="rotate(35 20 20)" stroke="#43342c" stroke-width="2.2" stroke-linejoin="round"><rect x="17" y="1.5" width="6" height="15" rx="3" fill="#d39457"/><rect x="12.5" y="15" width="15" height="6.5" rx="1.6" fill="#dfe3e8"/><path d="M12.5 21.5h15v7.5c0 3.4-3.2 7-7.5 7.8-4.3-.8-7.5-4.4-7.5-7.8z" fill="#ec5f8f"/></g></svg>',
    bomba: '<svg viewBox="0 0 40 40"><path d="M26 12.5l4.5-4.5" stroke="#43342c" stroke-width="2.6" stroke-linecap="round"/><circle cx="32" cy="6.5" r="3" fill="#ffc93d"/><circle cx="19" cy="23" r="13" fill="#fffaf2" stroke="#43342c" stroke-width="2.4"/><circle cx="14" cy="19.5" r="3.6" fill="#ec5f8f"/><circle cx="23.5" cy="27" r="4" fill="#3b82f6"/><circle cx="24" cy="17" r="2.7" fill="#2fbf6b"/><circle cx="13.5" cy="28.5" r="2.5" fill="#f59e0b"/></svg>',
    rodillo: '<svg viewBox="0 0 40 40"><g stroke="#43342c" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M33 12h3.5v9.5H20v5.5" fill="none"/><rect x="16.5" y="26" width="7" height="12" rx="3" fill="#ffc93d"/></g><rect x="5" y="7" width="7" height="10" fill="#3b82f6"/><rect x="12" y="7" width="7" height="10" fill="#ec5f8f"/><rect x="19" y="7" width="7" height="10" fill="#2fbf6b"/><rect x="26" y="7" width="7" height="10" fill="#f59e0b"/><rect x="4" y="6" width="29.5" height="12" rx="5" fill="none" stroke="#43342c" stroke-width="2.2"/></svg>',
    balde: '<svg viewBox="0 0 40 40"><g stroke="#43342c" stroke-width="2.2" stroke-linejoin="round"><path d="M9.5 13c0-8 21-8 21 0" fill="none"/><path d="M7.5 13h25l-3 21.5c-.3 2-1.6 3.5-3.4 3.5H13.9c-1.8 0-3.1-1.5-3.4-3.5z" fill="#fffaf2"/><path d="M7.5 13h25l-.7 5c-1.7 2.4-3.4-.4-4.9 2.2-1.4 2.6-3.2-.8-4.8 1.2-1.7 2.2-3.5-1.2-5 .6-1.6 2-3.6-.4-5-3z" fill="#22b8b0"/></g></svg>',
    corona: '<svg viewBox="0 0 26 20"><path d="M3 17L1.6 5.5l6.4 4.6L13 2l5 8.1 6.4-4.6L23 17z" fill="#ffc93d" stroke="#b77700" stroke-width="2" stroke-linejoin="round"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 9.3v4.2l2.8 1.8M9.4 2.6h5.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const CSS = `
.pn-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: grid; gap: 8px; animation: pn-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.pn-fila { display: flex; align-items: center; justify-content: center; gap: 9px; }
.pn-lado { display: flex; gap: 9px; }
.pn-j { position: relative; display: flex; align-items: center; gap: 7px; background: var(--pan); border-radius: 99px; padding: 6px 15px 11px 10px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(110, 60, 30, .18); transition: background .25s, box-shadow .25s; }
.pn-nom { font-size: 16.5px; white-space: nowrap; max-width: 96px; overflow: hidden; text-overflow: ellipsis; }
.pn-pto { flex: none; display: block; width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.pn-pct { font: 600 27px/1 Fredoka, Nunito, sans-serif; min-width: 1.75em; margin-left: 3px; text-align: right; font-variant-numeric: tabular-nums; }
.pn-pct small { font-size: .55em; margin-left: 1px; color: var(--dim); }
.pn-cd { position: absolute; left: 36px; right: 16px; bottom: 5px; height: 4px; border-radius: 4px; background: #eadbcd; overflow: hidden; }
.pn-cd i { display: block; height: 100%; background: var(--c); transform-origin: left; }
.pn-cor { position: absolute; left: 3px; top: -13px; width: 27px; height: 21px; transform: rotate(-16deg) scale(0); transition: transform .28s cubic-bezier(.2, 1.7, .4, 1); }
.pn-cor svg { display: block; width: 100%; height: 100%; filter: drop-shadow(0 2px 0 rgba(120, 70, 0, .35)); }
.pn-eq { padding-left: 8px; } .pn-eq .pn-pto { width: 15px; height: 15px; } .pn-eq .pn-pto + .pn-pto { margin-left: -9px; box-shadow: 0 0 0 2px var(--pan), inset 0 -3px 0 rgba(0, 0, 0, .16); }
.pn-eq .pn-nom { max-width: 150px; } .pn-eq .pn-pct { color: var(--c); } .pn-eq::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 3px var(--c); opacity: .55; pointer-events: none; }
.pn-barra .pn-nada { flex: 1; background: none; box-shadow: none; border: 0; } .pn-barra .pn-nada + i { border-left: 0; }
@media (max-aspect-ratio: 5/4) and (max-width: 480px) { .pn-eqs .pn-eq .pn-nom { display: none; } }
.pn-j.pn-lider { background: #fff3c9; box-shadow: 0 3px 0 #f0d98a, 0 8px 18px rgba(110, 60, 30, .18); }
.pn-j.pn-lider .pn-cor { transform: rotate(-16deg) scale(1); }
.pn-reloj { display: flex; align-items: center; justify-content: center; gap: 6px; min-width: 98px; background: #43342c; color: #fff; border-radius: 99px; padding: 7px 18px 9px 13px; box-shadow: 0 3px 0 #1f1713, 0 8px 18px rgba(60, 30, 10, .25); font: 600 30px/1 Fredoka, Nunito, sans-serif; font-variant-numeric: tabular-nums; }
.pn-reloj svg { display: block; width: 24px; height: 24px; }
.pn-reloj.pn-ult { background: linear-gradient(#ff7a8a, #e23a55); box-shadow: 0 3px 0 #a01a32, 0 8px 22px rgba(226, 58, 85, .5); animation: pn-late .5s ease-in-out infinite; }
.pn-barra { display: flex; height: 16px; border-radius: 99px; overflow: hidden; background: #efe5da; border: 3px solid #fff; box-shadow: 0 3px 0 var(--borde), 0 8px 16px rgba(110, 60, 30, .16); }
.pn-barra i { display: block; flex: none; height: 100%; width: 0; background: var(--c); transition: width .3s cubic-bezier(.3, 1.25, .5, 1); box-shadow: inset 0 3px 0 rgba(255, 255, 255, .32), inset 0 -3px 0 rgba(0, 0, 0, .1); }
.pn-barra i + i { border-left: 2px solid rgba(255, 255, 255, .85); }
.pn-brillo { position: absolute; inset: 0; box-shadow: inset 0 0 120px 28px rgba(255, 70, 120, .4); opacity: 0; transition: opacity .9s; }
.pn-brillo.pn-on { opacity: 1; animation: pn-brilla .6s ease-in-out infinite alternate; }
.pn-cartel { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); font: 600 min(clamp(44px, 12.5vh, 112px), 13vw)/1.02 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 10px #43342c; paint-order: stroke fill; text-shadow: 0 9px 0 rgba(67, 52, 44, .3); white-space: nowrap; text-align: center; animation: pn-cartel 2s cubic-bezier(.2, 1.4, .4, 1) both; }
@media (max-aspect-ratio: 3/4) { .pn-cartel { white-space: normal; width: 94vw; text-align: center; text-wrap: balance; } }
.pn-cartel span { display: block; }
.pn-cartel.pn-rosa { color: #ff6f8e; }
.pn-ley { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 620px; }
.pn-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px; box-shadow: 0 3px 0 var(--borde); }
.pn-ley svg { display: block; width: 42px; height: 42px; }
.pn-ley b { font-size: 15.5px; line-height: 1.15; }
.pn-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.pn-raiz .mn-aviso { top: max(104px, calc(env(safe-area-inset-top, 0px) + 94px)); }
@keyframes pn-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes pn-late { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.09); } }
@keyframes pn-brilla { from { box-shadow: inset 0 0 90px 18px rgba(255, 70, 120, .3); } to { box-shadow: inset 0 0 140px 40px rgba(255, 90, 140, .55); } }
@keyframes pn-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); } 16% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 26% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 80% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -64%) scale(.92); } }
@media (max-width: 900px) { .pn-nom { display: none; } .pn-j { padding-right: 13px; } .pn-fila, .pn-lado { gap: 6px; } .pn-cd { left: 14px; right: 14px; } }
@media (max-width: 620px) { .pn-pct { font-size: 22px; } .pn-reloj { font-size: 24px; min-width: 80px; padding: 6px 13px 8px 10px; } .pn-reloj svg { width: 20px; height: 20px; } .pn-pto { width: 15px; height: 15px; } .pn-j { padding: 5px 10px 10px 8px; gap: 5px; } }
@media (max-height: 520px) { .pn-hud { top: max(6px, env(safe-area-inset-top, 0px)); gap: 6px; } .pn-j { padding: 4px 12px 9px 8px; } .pn-nom { font-size: 14px; } .pn-pct { font-size: 21px; } .pn-pto { width: 14px; height: 14px; } .pn-cd { left: 30px; bottom: 4px; height: 3px; } .pn-reloj { font-size: 23px; min-width: 80px; padding: 5px 14px 7px 10px; } .pn-reloj svg { width: 20px; height: 20px; } .pn-barra { height: 13px; border-width: 2.5px; } .pn-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .pn-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 7px; padding: 4px 8px; border-radius: 12px; text-align: left; } .pn-ley svg { width: 28px; height: 28px; grid-row: 1 / 3; } .pn-ley b { font-size: 13.5px; } .pn-ley span { font-size: 11.5px; } .pn-raiz .mn-aviso { top: 74px; } }
@media (max-aspect-ratio: 5/4) { .pn-fila { flex-wrap: wrap; row-gap: 7px; width: calc(100vw - 16px); } .pn-reloj { order: -1; margin: 0 30%; } .pn-lado { flex: 1 1 40%; justify-content: center; } .pn-lado:first-child { order: 1; justify-content: flex-end; } .pn-lado:last-child { order: 2; justify-content: flex-start; } .pn-ley { grid-template-columns: repeat(2, 1fr); } .pn-raiz .mn-aviso { top: 150px; } }
@media (prefers-reduced-motion: reduce) { .pn-hud, .pn-reloj.pn-ult, .pn-brillo.pn-on { animation: none; } }
`;
  let hoja = null, usos = 0;   // la hoja de estilos es una sola aunque se abra el juego varias veces

  MINI.registra({ id: 'pinta', n: 'Pinta la Plaza', d: 'Pinta con tu color las baldosas que pisas; al final gana quien tenga más.', formatos: ['libre', '2v2'], crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, [NX, NZ] = DIM[clamp(n, 2, 4)], NT = NX * NZ, HX = NX * LB / 2, HZ = NZ * LB / 2, LX = HX - .34, LZ = HZ - .34;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(36, 16 / 9, .5, 900), Q = { x: 0, z: 0 };
    let azCam = 0;   // hacia dónde mira la cámara (en celular parado, de costado): la palanca se gira igual

    /* ---------- el piso: una cuadrícula de baldosas; own = de quién es cada una (-1 nadie, -2 la tapa la fuente) ---------- */
    const TXs = new Float32Array(NX), TZs = new Float32Array(NZ);
    for (let i = 0; i < NX; i++) TXs[i] = (i - (NX - 1) / 2) * LB;
    for (let j = 0; j < NZ; j++) TZs[j] = (j - (NZ - 1) / 2) * LB;
    /* ---------- 2 contra 2: cada equipo pinta con dos tonos del mismo color (azul o rojo) y nadie le pinta encima a su compañero ---------- */
    const EQ = X.formato === '2v2' && n === 4 && X.equipo ? X.equipo.slice() : null;
    const amigo = (o, yo) => o === yo || (EQ !== null && o >= 0 && EQ[o] === EQ[yo]), mate = (a, b) => EQ !== null && a !== b && EQ[a] === EQ[b];
    const TINTA = jug.map(j => j.col);
    if (EQ) { const EC = MINI.EQUIPOS || [{ col: '#2f7de1' }, { col: '#e5484d' }], TE = [[EC[0].col, '#62c4f5'], [EC[1].col, '#ff8a73']], k = [0, 0]; jug.forEach((j, i) => { TINTA[i] = TE[EQ[i]][k[EQ[i]]++ % 2]; }); }
    const ptsEq = e => { let s = 0; for (let i = 0; i < n; i++) if (EQ[i] === e) s += cnt[i]; return s; };
    const own = new Int8Array(NT).fill(-1), cnt = new Int32Array(n), sel = new Uint32Array(NT), CUM = new Float32Array(40); let sello = 0, NOK = 0;
    for (let k = 0; k < NT; k++) if (Math.abs(TXs[k % NX]) < HF && Math.abs(TZs[(k / NX) | 0]) < HF) own[k] = -2; else NOK++;
    const tile = (x, z) => { const i = Math.round(x / LB + (NX - 1) / 2), j = Math.round(z / LB + (NZ - 1) / 2); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; };
    // Distancia a la orilla de la fuente (un cuadrado de esquinas redondas); negativa adentro.
    function dFuente(x, z) { const h = HF - RCF, qx = Math.abs(x) - h, qz = Math.abs(z) - h; return (qx > 0 && qz > 0 ? Math.hypot(qx, qz) : Math.max(qx, qz)) - RCF; }
    // Deja un punto dentro de la plaza y fuera de la fuente (con el radio de un jugador). Queda en Q.
    function mete(x, z) {
      x = clamp(x, -LX, LX); z = clamp(z, -LZ, LZ);
      const h = HF - RCF, ax = Math.abs(x), az = Math.abs(z), qx = ax - h, qz = az - h; let d, gx, gz;
      if (qx > 0 && qz > 0) { const l = Math.hypot(qx, qz); d = l - RCF; gx = qx / l; gz = qz / l; } else if (qx > qz) { d = qx - RCF; gx = 1; gz = 0; } else { d = qz - RCF; gx = 0; gz = 1; }
      if (d < RP) { const e = RP - d; x += (x < 0 ? -gx : gx) * e; z += (z < 0 ? -gz : gz) * e; }
      Q.x = clamp(x, -LX, LX); Q.z = clamp(z, -LZ, LZ); return Q;
    }
    // Pinta las baldosas cuyo centro queda a menos de r del punto. dem = segundos de espera por unidad de distancia (para que se vea como una ola).
    function pinta(x, z, r, p, dem) {
      const i0 = Math.max(0, Math.ceil((x - r) / LB + (NX - 1) / 2)), i1 = Math.min(NX - 1, Math.floor((x + r) / LB + (NX - 1) / 2));
      const j0 = Math.max(0, Math.ceil((z - r) / LB + (NZ - 1) / 2)), j1 = Math.min(NZ - 1, Math.floor((z + r) / LB + (NZ - 1) / 2));
      let nv = 0; const r2 = r * r, yo = p.i;
      for (let j = j0; j <= j1; j++) {
        const dz = TZs[j] - z;
        for (let i = i0; i <= i1; i++) {
          const dx = TXs[i] - x, d2 = dx * dx + dz * dz; if (d2 > r2) continue;
          const k = j * NX + i, o = own[k]; if (o === -2 || amigo(o, yo)) continue;
          if (o >= 0) { cnt[o]--; p.e.robo++; } own[k] = yo; cnt[yo]++; nv++;
          if (V) V.pinta(k, dem ? Math.sqrt(d2) * dem : 0);
        }
      }
      p.e.pint += nv; return nv;
    }
    const ajeno = (x, z, r, yo) => { let c = 0; const r2 = r * r; for (let j = 0; j < NZ; j++) { const dz = TZs[j] - z; if (dz * dz > r2) continue; for (let i = 0; i < NX; i++) { const dx = TXs[i] - x, o = own[j * NX + i]; if (dx * dx + dz * dz <= r2 && o !== -2 && !amigo(o, yo)) c++; } } return c; };
    const deQuien = (x, z, r, q) => { let c = 0; const r2 = r * r; for (let j = 0; j < NZ; j++) { const dz = TZs[j] - z; if (dz * dz > r2) continue; for (let i = 0; i < NX; i++) { const dx = TXs[i] - x; if (dx * dx + dz * dz <= r2 && own[j * NX + i] === q) c++; } } return c; };
    // quién va primero (sin contar a `sin`); -1 si hay empate o nadie ha pintado
    function lider(sin) {
      if (EQ) { const a = ptsEq(0), b = ptsEq(1); let e = a > b ? 0 : b > a ? 1 : -1; if (sin >= 0) e = 1 - EQ[sin]; if (e < 0 || (sin < 0 && !a && !b)) return -1; let l = -1, m = -1; for (let i = 0; i < n; i++) if (EQ[i] === e && cnt[i] > m) { m = cnt[i]; l = i; } return l; }
      let l = -1, m = 0, emp = false; for (let i = 0; i < n; i++) { if (i === sin) continue; if (cnt[i] > m) { m = cnt[i]; l = i; emp = false; } else if (cnt[i] === m && m > 0) emp = true; } return emp ? -1 : l; }

    /* ---------- jugadores: cada quien empieza en una esquina al azar, para que ningún asiento salga favorecido ---------- */
    const SL = n === 2 ? [[-.56, 0], [.56, 0]] : n === 3 ? [[-.6, .5], [.6, .5], [0, -.64]] : [[-.6, -.5], [.6, -.5], [-.6, .5], [.6, .5]];
    const turno = jug.map((_, i) => i); for (let i = n - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)), a = turno[i]; turno[i] = turno[k]; turno[k] = a; }
    if (EQ) { const dg = Math.random() < .5 ? [[0, 3], [1, 2]] : [[1, 2], [0, 3]], k = [0, 0]; if (Math.random() < .5) dg.forEach(d => d.reverse()); jug.forEach((j, i) => { turno[i] = dg[EQ[i]][k[EQ[i]]++]; }); }
    const P = jug.map((j, i) => {
      const s = SL[turno[i]] || [0, 0], x = s[0] * HX, z = s[1] * HZ, a = Math.atan2(-x, -z);
      return {
        j, i, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), x, z, vx: 0, vz: 0, mira: a, cd: 0, dash: 0, dx: 0, dz: 1, obj: null,
        giro: 0, sinB: 0, inv: 0, trop: 0, rod: 0, des: Math.random(),
        ctl: { x: 0, z: 0, dash: false, pide: 0, ex: 0, ez: 0 },
        ia: { t: Math.random() * .3, px: x, pz: z, ang: a, modo: 0, oid: 0, quieto: 0, tw: 0, wx: x, wz: z, tc: .5, cx: x, cz: z, atasco: 0, ax: 0, az: 0 },
        e: { pint: 0, robo: 0, dash: 0, golpe: 0, recibe: 0, obj: 0 }      // cuentas para las pruebas
      };
    });
    const uno = P.filter(p => p.hum).length === 1 ? P.find(p => p.hum) : null;

    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, fiebre = false, pausa = false;
    let rot = 0, nid = 0, tSig = 3 + Math.random() * 1.4, ultTipo = -1, listo = false;
    const fin = new Promise(r => { finOk = r; }), IT = [], OLAS = [];

    // Al arrancar, cada quien suelta una mancha de su color donde está parado.
    function arranca() { if (listo) return; listo = true; for (const p of P) pinta(p.x, p.z, 1.3, p, .09); if (V) V.arranca(); }

    /* ---------- objetos: bajan colgados de un globo en lugares que obligan a pelear ---------- */
    function sitio() {
      const li = lider(); let bs = -1e9, bx = 0, bz = 0;
      for (let k = 0; k < 18; k++) {
        const x = (Math.random() * 2 - 1) * (LX - .9), z = (Math.random() * 2 - 1) * (LZ - .8); if (dFuente(x, z) < .9) continue;
        let d1 = 1e9, d2 = 1e9; for (const p of P) { const d = Math.hypot(p.x - x, p.z - z); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
        if (d1 < 2.2) continue;   // nadie encima
        let s = -Math.abs(d1 - d2) * 1.1 - Math.abs(d1 - 4.2) * .45 + Math.random() * 1.6;   // los dos más cercanos, más o menos igual de lejos
        for (const it of IT) s -= Math.max(0, 5.5 - Math.hypot(it.x - x, it.z - z)) * 1.5;
        if (li >= 0) s += deQuien(x, z, 2, li) * .1;   // de preferencia en terreno del que va ganando
        if (s > bs) { bs = s; bx = x; bz = z; }
      }
      if (bs < -1e8) { bx = (Math.random() * 2 - 1) * (LX - 1); bz = (Math.random() < .5 ? -1 : 1) * (HF + 1.3); }
      Q.x = bx; Q.z = bz; return Q;
    }
    function objetos(h) {
      tSig -= h;
      if (tSig <= 0) {
        tSig = (fiebre ? 2.7 : 5.4) * (.8 + Math.random() * .4);
        if (IT.length < (fiebre ? 3 : 2) && t < DUR - 1.8) {
          let tp = Math.random() < .38 ? BOMBA : Math.random() < .5 ? RODILLO : BALDE;
          if (tp === ultTipo && Math.random() < .6) tp = (tp + 1 + (Math.random() < .5 ? 1 : 0)) % 3;
          ultTipo = tp; sitio(); const it = { id: ++nid, tipo: tp, x: Q.x, z: Q.z, s: 0, vis: null }; IT.push(it); if (V) V.objSale(it);
        }
      }
      for (let k = IT.length - 1; k >= 0; k--) {
        const it = IT[k]; it.s += h; if (it.s < CAE - .12) continue;
        for (let q = 0; q < n; q++) {
          const p = P[(q + rot) % n]; if (p.giro > 0 || Math.hypot(p.x - it.x, p.z - it.z) > RCOGE) continue;
          IT.splice(k, 1); coge(p, it); break;
        }
      }
    }
    function coge(p, it) {
      p.e.obj++; if (V) V.objCoge(p, it);
      if (it.tipo === BOMBA) { const k = pinta(it.x, it.z, BOMBA_R, p, .075); if (V) V.bomba(p, it, k); }
      else if (it.tipo === RODILLO) { p.rod = ROD_T; if (V) V.rodillo(p); }
      else {   // el balde sale volando hacia donde ibas y la pintura corre en línea recta hasta la pared (o la fuente)
        const dx = Math.sin(p.mira), dz = Math.cos(p.mira); let L = 0;
        for (let s = .2; s < 40; s += .1) { const x = it.x + dx * s, z = it.z + dz * s; if (Math.abs(x) > HX - .15 || Math.abs(z) > HZ - .15 || dFuente(x, z) < .05) break; L = s; }
        const o = { p, x: it.x, z: it.z, dx, dz, s: 0, L, k: pinta(it.x, it.z, 1, p, .06), vis: null }; OLAS.push(o); if (V) V.balde(o);
      }
    }
    function olas(h) {
      for (let k = OLAS.length - 1; k >= 0; k--) {
        const o = OLAS[k], s1 = Math.min(o.L, o.s + BALDE_V * h);
        for (let u = o.s; u < s1; u += .2) o.k += pinta(o.x + o.dx * u, o.z + o.dz * u, BALDE_R, o.p, 0);
        o.s = s1; const fx = o.x + o.dx * s1, fz = o.z + o.dz * s1;
        for (const q of P) if (q !== o.p && !mate(q.i, o.p.i) && q.trop <= 0 && q.giro <= 0 && Math.hypot(q.x - fx, q.z - fz) < .8) { q.trop = TROP; q.vx = o.dx * 6; q.vz = o.dz * 6; q.dash = 0; if (V) V.salpica(q); }
        if (s1 >= o.L) { o.k += pinta(fx, fz, 1.15, o.p, .06); OLAS.splice(k, 1); if (V) V.olaFin(o); }
      }
    }
    function golpe(A, B, nx, nz) {
      B.giro = GIRO; B.sinB = SINB; B.inv = INV; B.vx = nx * 8.5; B.vz = nz * 8.5; B.dash = 0; B.trop = 0;
      A.dash = 0; A.vx *= .3; A.vz *= .3; A.e.golpe++; B.e.recibe++;
      const k = pinta(B.x, B.z, 1.15, A, .07); if (V) V.golpe(A, B, k, nx, nz);
    }

    /* ---------- máquinas ---------- */
    const vale = (k, yo, li, L) => { const o = own[k]; return o === -2 || amigo(o, yo) ? 0 : o < 0 ? 1 + (L.nuevo || 0) : o === li ? 1 + L.lider : 1; };
    // Recorre un rumbo y apunta en CUM lo que ganaría a cada paso de .4 (baldosas que no son suyas). Devuelve cuántos pasos se pueden dar.
    function rumbo(p, x0, z0, a, largo, li, L, offs) {
      const sx = Math.sin(a), sz = Math.cos(a); let g = 0, m = 0; sello++;
      for (let s = .4; s <= largo + 1e-4 && m < 40; s += .4) {
        const x = x0 + sx * s, z = z0 + sz * s;
        if (Math.abs(x) > LX + .05 || Math.abs(z) > LZ + .05 || dFuente(x, z) < RP - .05) break;
        for (let q = 0; q < offs.length; q++) { const o = offs[q], k = tile(x + sz * o, z - sx * o); if (k >= 0 && sel[k] !== sello) { sel[k] = sello; g += vale(k, p.i, li, L); } }
        CUM[m++] = g;
      }
      return m;
    }
    // Si el camino cruza la fuente, primero a un costado de ella. Deja el punto en Q.
    function desvia(x0, z0, x1, z1) {
      const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz; Q.x = x1; Q.z = z1; if (L2 < 1e-4) return Q;
      const u = clamp(-(x0 * dx + z0 * dz) / L2, 0, 1), cx = x0 + dx * u, cz = z0 + dz * u; if (dFuente(cx, cz) > RP + .2) return Q;
      let px = -dz, pz = dx; const l = Math.hypot(px, pz); px /= l; pz /= l; if (px * cx + pz * cz < 0) { px = -px; pz = -pz; }
      const r = HF + RP + .75; Q.x = clamp(px * r + dx / Math.sqrt(L2) * .6, -LX, LX); Q.z = clamp(pz * r + dz / Math.sqrt(L2) * .6, -LZ, LZ); return Q;
    }
    function decide(p, L) {
      const ia = p.ia, c = p.ctl, li0 = lider(), li = EQ || li0 === p.i ? lider(p.i) : li0, offs = p.rod > .8 ? OF7 : OF3;
      let best = 0, modo = 0, bx = p.x, bz = p.z, bA = ia.ang, bit = null, bd = 0, bta = 0, btq = 99;
      // los objetos: ¿llego antes que los demás?
      for (const it of IT) {
        const d = Math.hypot(it.x - p.x, it.z - p.z); if (d > L.objR) continue;
        const ta = Math.max(d / VEL, CAE - it.s); let tq = 99;
        let tm = 99; for (const q of P) if (q !== p) { const tt = Math.hypot(it.x - q.x, it.z - q.z) / VEL + q.giro + q.trop; if (mate(p.i, q.i)) tm = Math.min(tm, tt); else tq = Math.min(tq, tt); }
        if (tm < ta - .15) continue;   // que lo agarre el compañero
        const dado = ((it.id * 7 + p.i * 13) % 10 + .5) / 10;   // cada máquina decide una sola vez por objeto (si no, cambia de idea a cada rato)
        if (L.calc && tq < ta - .2 && dado < L.calc) continue;
        if (!L.ver && it.id !== ia.oid && dado > .7) continue;
        const m = rumbo(p, p.x, p.z, Math.atan2(it.x - p.x, it.z - p.z), d, li, L, offs);
        let v = (VALOR[it.tipo] * L.obj + (m ? CUM[m - 1] : 0)) / (ta + .35); if (it.id === ia.oid) v *= 1.2; v *= 1 + (Math.random() - .5) * L.var;
        if (v > best) { best = v; modo = 1; bit = it; bx = it.x; bz = it.z; bd = d; bta = ta; btq = tq; }
      }
      if (L.ver) {   // los rumbos: dónde hay más baldosas que no son mías (y más si son del que va ganando)
        for (let hh = 0; hh <= L.ver; hh++) {
          const a = hh === L.ver ? ia.ang : p.mira + hh / L.ver * TAU + (Math.random() - .5) * TAU / L.ver * .7, m = rumbo(p, p.x, p.z, a, L.largo, li, L, offs);
          const vuelta = Math.abs(angdif(p.mira, a)) / PI * .3, sigue = hh === L.ver && ia.modo === 2 ? 1.15 : 1;
          for (let q = 3; q < m; q++) {
            const s = .4 * (q + 1), sc = CUM[q] / (s / VEL + .3 + vuelta) * sigue * (1 + (Math.random() - .5) * L.var * .5);
            if (sc > best) { best = sc; modo = 2; bA = a; bx = p.x + Math.sin(a) * s; bz = p.z + Math.cos(a) * s; bit = null; }
          }
        }
      } else if (!bit) {   // deambula: de vez en cuando escoge otro lugar, a veces uno con algo que pintar
        ia.tw -= L.react;
        if (ia.tw <= 0 || Math.hypot(ia.wx - p.x, ia.wz - p.z) < .7) {
          ia.tw = 1.4 + Math.random() * 2.2; let bs = -1; const k = Math.random() < .5 ? 3 : 1;
          for (let q = 0; q < k; q++) {
            const a = p.mira + (Math.random() - .5) * 2.8, r = 3 + Math.random() * 4; mete(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r); const x = Q.x, z = Q.z;   // más o menos hacia adelante
            const v = (k > 1 ? ajeno(x, z, 1.6, p.i) : 0) + Math.random() * 3; if (v > bs) { bs = v; ia.wx = x; ia.wz = z; }
          }
        }
        bx = ia.wx; bz = ia.wz;
      }
      if (L.torpe && Math.random() < L.torpe * .3) { mete((Math.random() * 2 - 1) * LX, (Math.random() * 2 - 1) * LZ); bx = Q.x; bz = Q.z; modo = 3; bit = null; ia.wx = bx; ia.wz = bz; ia.tw = 1.2; }
      ia.modo = modo; ia.oid = bit ? bit.id : 0; if (modo === 2) ia.ang = bA;
      // el balde (difícil): entra por el lado que deja la mejor línea
      if (bit && bit.tipo === BALDE && L.balde && bd > 1.4) {
        let ma = 0, mg = -1; for (let q = 0; q < 12; q++) { const a = q / 12 * TAU, m = rumbo(p, bit.x, bit.z, a, 30, li, L, OF3), g = m ? CUM[m - 1] : 0; if (g > mg) { mg = g; ma = a; } }
        const wx = bit.x - Math.sin(ma) * 1.3, wz = bit.z - Math.cos(ma) * 1.3;
        if (Math.abs(angdif(Math.atan2(bit.x - p.x, bit.z - p.z), ma)) > .45 && Math.abs(wx) < LX && Math.abs(wz) < LZ && dFuente(wx, wz) > RP) { bx = wx; bz = wz; }
        else { bx = bit.x + Math.sin(ma) * .8; bz = bit.z + Math.cos(ma) * .8; }
      }
      desvia(p.x, p.z, bx, bz); ia.px = Q.x; ia.pz = Q.z;
      // el brochazo: para tumbar a alguien, para ganar un objeto o para pintar más rápido
      if (p.cd <= 0 && p.giro <= 0 && p.trop <= 0) {
        let v = null, pv = 0;
        for (const q of P) if (q !== p && !mate(p.i, q.i) && q.inv <= 0 && q.giro <= 0) {
          const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < .6 || d > 2.9) continue;
          if (Math.abs(angdif(p.mira, Math.atan2(dx, dz))) > (p.niv === 2 ? 2.2 : p.niv ? 1.1 : .7)) continue;
          const w = 1 + (q.i === li0 ? L.lider * 2 : 0) + (q.rod > 0 ? 1.2 : 0) + Math.random(); if (w > pv) { pv = w; v = q; }
        }
        if (v && Math.random() < L.emb) {
          const k = Math.hypot(v.x - p.x, v.z - p.z) / DASH_V, a = Math.atan2(v.x + v.vx * k - p.x, v.z + v.vz * k - p.z) + (Math.random() - .5) * L.apunta * 2;
          c.dash = true; c.ex = Math.sin(a); c.ez = Math.cos(a);
        } else if (bit && bd > 2 && bd < 4.8 && btq < bta + .6 && Q.x === bx && Q.z === bz && Math.random() < L.pDash) { c.dash = true; c.ex = (bx - p.x) / bd; c.ez = (bz - p.z) / bd; }
        else if (modo === 2 && Math.random() < L.pDash * .6) { const m = rumbo(p, p.x, p.z, bA, 3.2, li, L, OF5); if (m >= 7 && CUM[m - 1] >= 9) { c.dash = true; c.ex = Math.sin(bA); c.ez = Math.cos(bA); } }
        else if (!L.ver && Math.random() < L.pDash * .5) c.dash = true;
      }
    }
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl, L = NIV[p.niv];
      ia.t -= h; if (ia.t <= 0) { ia.t = L.react * (.75 + Math.random() * .5); if (L.pausa && Math.random() < L.pausa) ia.quieto = .2 + Math.random() * .4; decide(p, L); }
      // ¿se atoró contra alguien o contra la fuente? un rato a otro lado
      ia.tc -= h;
      if (ia.tc <= 0) {
        ia.tc = .5; const mv = Math.hypot(p.x - ia.cx, p.z - ia.cz); ia.cx = p.x; ia.cz = p.z;
        if (mv < .25 && ia.quieto < -.6 && p.giro <= 0 && p.trop <= 0 && Math.hypot(ia.px - p.x, ia.pz - p.z) > .8) { ia.atasco = .7; const a = Math.random() * TAU; mete(p.x + Math.sin(a) * 2.5, p.z + Math.cos(a) * 2.5); ia.ax = Q.x; ia.az = Q.z; }
      }
      ia.quieto -= h; if (ia.quieto > 0) { c.x = c.z = 0; return; }
      let tx = ia.px, tz = ia.pz; if (ia.atasco > 0) { ia.atasco -= h; tx = ia.ax; tz = ia.az; }
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      if (d < .6 && !ia.oid && ia.atasco <= 0) { ia.t = Math.min(ia.t, 0); if (!L.ver) ia.tw = 0; }   // llegó: a pensar otra vez de inmediato (si no, se pasa y regresa)
      if (d < .12) c.x = c.z = 0; else { const k = Math.min(1, d / .4) / d; c.x = dx * k; c.z = dz * k; }
    }

    /* ---------- un paso del juego ---------- */
    function paso(h) {
      const jg = fase === 'juego'; rot = (rot + 1) % n;   // cada paso empieza por un asiento distinto: así el orden no favorece a nadie
      if (jg) { t += h; if (!fiebre && t >= DUR - FIEBRE) { fiebre = true; if (V) V.fiebre(); } objetos(h); olas(h); }
      for (let q = 0; q < n; q++) {
        const p = P[(q + rot) % n], c = p.ctl;
        if (jg) { if (!p.hum) piensa(p, h); } else { c.x = c.z = 0; c.dash = false; c.pide = 0; }
        p.cd = Math.max(0, p.cd - h); p.inv = Math.max(0, p.inv - h); if (p.sinB > 0) p.sinB -= h; if (p.rod > 0) p.rod -= h;
        if (p.giro > 0 || p.trop > 0) {
          if (p.giro > 0) p.giro -= h; else p.trop -= h;
          const f = Math.exp(-4.5 * h); p.vx *= f; p.vz *= f; c.dash = false; c.pide = 0; p.dash = 0;
        } else {
          let ix = c.x, iz = c.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
          if (c.dash) { c.dash = false; c.pide = .16; }
          if (c.pide > 0) {
            c.pide -= h;
            if (p.cd <= 0) {
              c.pide = 0; const el = Math.hypot(c.ex, c.ez);
              if (el > .1) { p.dx = c.ex / el; p.dz = c.ez / el; } else if (m > .3) { const mm = Math.max(m, 1); p.dx = ix * mm / m; p.dz = iz * mm / m; const l = Math.hypot(p.dx, p.dz); p.dx /= l; p.dz /= l; } else { p.dx = Math.sin(p.mira); p.dz = Math.cos(p.mira); }
              p.mira = Math.atan2(p.dx, p.dz); p.dash = DASH_T; p.cd = DASH_CD; p.e.dash++; if (V) V.brochazo(p);
            }
            c.ex = c.ez = 0;
          }
          if (p.dash > 0) { p.dash -= h; p.vx = p.dx * DASH_V; p.vz = p.dz * DASH_V; if (p.dash <= 0) { p.vx *= .4; p.vz *= .4; } }
          else { const k = 1 - Math.exp(-AGIL * h); p.vx += (ix * VEL - p.vx) * k; p.vz += (iz * VEL - p.vz) * k; if (m > .3) p.mira = Math.atan2(ix, iz); }
        }
        mete(p.x + p.vx * h, p.z + p.vz * h); p.x = Q.x; p.z = Q.z;
        if (jg && p.sinB <= 0 && p.giro <= 0) {
          const r = p.dash > 0 ? BR[1] : p.rod > 0 ? BR[2] : BR[0], f = p.dash > 0 ? .4 : .28, nv = pinta(p.x + Math.sin(p.mira) * f, p.z + Math.cos(p.mira) * f, r, p, 0);
          if (nv && V) V.pintando(p, nv);
        }
      }
      // brochazos: cada quien le pega al rival que tiene más cerca por delante; primero se ve a quién le toca y luego se resuelven todos
      for (let a = 0; a < n; a++) {
        const A = P[a]; A.obj = null; if (A.dash <= 0) continue; let md = DASH_R;
        for (let b = 0; b < n; b++) {
          if (b === a || mate(a, b)) continue; const B = P[b], dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
          if (d >= md || d < 1e-5 || A.dx * dx + A.dz * dz <= .15 * d) continue;
          if ((B.inv > 0 || B.giro > 0) && !(B.dash > 0 && B.dx * dx + B.dz * dz < -.15 * d)) continue;   // a alguien que no se puede tumbar solo cuenta si viene de frente
          md = d; A.obj = B;
        }
      }
      for (let q = 0; q < n; q++) {
        const A = P[(q + rot) % n], B = A.obj; if (!B) continue;
        const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
        if (B.obj === A) {   // los dos venían de frente: rebotan y nadie suelta nada
          B.obj = null; A.dash = B.dash = 0; A.vx = -nx * 6.5; A.vz = -nz * 6.5; B.vx = nx * 6.5; B.vz = nz * 6.5; A.trop = B.trop = .3; A.inv = Math.max(A.inv, .3); B.inv = Math.max(B.inv, .3); if (V) V.choque(A, B);
        } else if (B.inv <= 0 && B.giro <= 0) { const l = Math.hypot(A.dx + nx, A.dz + nz) || 1; golpe(A, B, (A.dx + nx) / l, (A.dz + nz) / l); }
      }
      // que no se encimen
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], B = P[b], dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz); if (d >= RP * 2 || d < 1e-5) continue;
        const nx = dx / d, nz = dz / d, s = (RP * 2 - d) / 2; mete(A.x - nx * s, A.z - nz * s); A.x = Q.x; A.z = Q.z; mete(B.x + nx * s, B.z + nz * s); B.x = Q.x; B.z = Q.z;
      }
      if (jg && t >= DUR) termina();
    }
    function termina() {
      t = DUR; fase = 'remate'; tRem = 0;
      const l = P.slice().sort((a, b) => cnt[b.i] - cnt[a.i] || b.e.pint - a.e.pint || a.des - b.des);
      if (EQ) {   // gana el equipo con más baldosas (empate: el que pintó más en total; luego a la suerte); dentro del equipo, el que tiene más
        const s = [ptsEq(0), ptsEq(1)], pt = [0, 0]; P.forEach(p => { pt[EQ[p.i]] += p.e.pint; });
        const g = s[0] !== s[1] ? (s[0] > s[1] ? 0 : 1) : pt[0] !== pt[1] ? (pt[0] > pt[1] ? 0 : 1) : (Math.random() < .5 ? 0 : 1);
        l.sort((a, b) => (EQ[a.i] === g ? 0 : 1) - (EQ[b.i] === g ? 0 : 1) || cnt[b.i] - cnt[a.i] || b.e.pint - a.e.pint || a.des - b.des);
      }
      orden = l.map(p => p.i); ganador = l[0];
      if (pr) { hecho = true; finOk(orden); return; }
      V.tiempo(); IT.length = 0; OLAS.length = 0;
    }

    function tick(dt) {
      if (pausa) return;
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') { if (!listo) arranca(); for (const p of P) if (p.hum) { const e = X.ent.leer(p.i), g = MINI.gira(e.x, e.y, azCam); p.ctl.x = g[0]; p.ctl.z = g[1]; if (e.ap) p.ctl.dash = true; } }
        acum += dt; let k = 0; while (acum >= PASO && k++ < 14) { paso(PASO); acum -= PASO; }
      }
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.9 && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => {
            if (hecho) return; fase = 'podio'; V.podio(orden);
            const pc = P.map(p => Math.round(cnt[p.i] / NOK * 100)), dup = new Set(pc).size < n;
            if (EQ) { const pe = [0, 1].map(e => Math.round(ptsEq(e) / NOK * 100)); return X.ui.resultado(orden, { nota: (i, k) => (k % 2 ? '' : 'equipo ' + pe[EQ[i]] + ' % · ') + cnt[i] + (cnt[i] === 1 ? ' baldosa' : ' baldosas') }); }
            return X.ui.resultado(orden, { nota: i => dup ? cnt[i] + (cnt[i] === 1 ? ' baldosa' : ' baldosas') : pc[i] + ' %' });
          }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, pon = ui.etiquetas(), ch = MINI.chispas(esc, 360), conDom = !X.demo;
      const ob = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), propios = [], tmp = [], EL = .93, ER = .84, FS = 1.12, TOP = TY + TH / 2 + .025, BLANCO = new T.Color('#ffffff');
      ob.rotation.order = 'YXZ';
      let hudAb = 0, W = 1280, Hh = 720, sac = 0, sem = 20261208, pod = null, tConf = 0, tTic = 0, comp = 0, tComp = 0, ultSeg = -1, lid = -2, dijo = true, tAgua = 0;
      const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, ra = (a, b) => a + (b - a) * rs(), elige = l => l[Math.floor(rs() * l.length)];
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      // Piezas de paso: se arman con ellas los adornos, se funden en una sola malla (con el color en los vértices) y se tiran.
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 10) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 10) => pz(new T.SphereGeometry(r, k, Math.max(5, Math.round(k * .7))), c);
      const elip = (rx, ry, rz, c, k = 12) => { const m = bola(1, c, k); m.scale.set(rx, ry, rz); return m; };
      const cono = (r, h, c, k = 10) => pz(new T.ConeGeometry(r, h, k), c);
      const torno = (pts, c, k = 14) => pz(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), k), c);
      const ext = (sh, prof, c, bev = 0, cs = 10) => pz(new T.ExtrudeGeometry(sh, { depth: prof, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: cs }), c);
      const G = (...l) => { const g = new T.Group(); l.forEach(o => g.add(o)); return g; };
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
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); return o;
      }
      // Pinta los triángulos de una geometría según dónde quedan: f(x, y, z) devuelve un color.
      function tiñe(g, f) {
        const ge = g.index ? g.toNonIndexed() : g, p = ge.attributes.position, cl = [];
        for (let i = 0; i < p.count; i += 3) { const c = f((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3); for (let q = 0; q < 3; q++) cl.push(c.r, c.g, c.b); }
        ge.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); if (ge !== g) g.dispose(); return ge;
      }
      const mMate = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, envMapIntensity: .3 });
      const mLiso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, envMapIntensity: .55 });
      propios.push(mMate, mLiso);

      /* cielo y luz */
      esc.background = new T.Color('#bfe0f7'); esc.environment = X.env; esc.fog = new T.Fog('#e4eef6', 80, 330);
      const domo = MINI.cielo('#2f86e8', '#e2f0fb', '#eadbc8', 560); esc.add(domo);
      const hemi = new T.HemisphereLight('#f4f7ff', '#d9a88a', 1.0), sol = new T.DirectionalLight('#fff1dc', 2.45);
      sol.position.set(-9, 22, 12); sol.target.position.set(0, 0, -1); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = -HX - 3.2; sc.right = HX + 3.2; sc.top = HZ + 4; sc.bottom = -HZ - 4; sc.near = 2; sc.far = 64; }
      esc.add(hemi, sol, sol.target);

      /* ---------- el piso de cantera, la plancha de la cuadrícula y su bordillo ---------- */
      function texPiso() {
        const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), tn = ['#f0d6c0', '#ebcdb5', '#f4dfcc', '#e6c6ac', '#efd2ba'];
        c.fillStyle = '#cda98e'; c.fillRect(0, 0, 256, 256);
        const rr = (x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); };
        for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { c.fillStyle = elige(tn); const x = i * 128 + (j & 1 ? 64 : 0), y = j * 64; rr(x + 3, y + 3, 122, 58, 9); if (x < 0) rr(x + 259, y + 3, 122, 58, 9); }
        c.globalAlpha = .08; for (let i = 0; i < 260; i++) { c.fillStyle = rs() < .5 ? '#8a5a3c' : '#ffffff'; c.fillRect(rs() * 256, rs() * 256, 2, 2); } c.globalAlpha = 1;
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(125, 125); tx.anisotropy = Math.min(4, X.renderer.capabilities.getMaxAnisotropy()); return tx;
      }
      const suelo = new T.Mesh(new T.PlaneGeometry(300, 300).rotateX(-PI / 2), new T.MeshLambertMaterial({ map: texPiso() })); suelo.receiveShadow = true; esc.add(suelo);
      const plancha = new T.Mesh(new T.BoxGeometry(NX * LB + .08, .12, NZ * LB + .08), new T.MeshLambertMaterial({ color: '#b39a85' })); plancha.position.y = .05; plancha.receiveShadow = true; esc.add(plancha);
      function rrect(hx, hz, r, s) { s.moveTo(-hx + r, -hz); s.lineTo(hx - r, -hz); s.quadraticCurveTo(hx, -hz, hx, -hz + r); s.lineTo(hx, hz - r); s.quadraticCurveTo(hx, hz, hx - r, hz); s.lineTo(-hx + r, hz); s.quadraticCurveTo(-hx, hz, -hx, hz - r); s.lineTo(-hx, -hz + r); s.quadraticCurveTo(-hx, -hz, -hx + r, -hz); return s; }

      /* ---------- las baldosas: una sola malla con una copia por baldosa ---------- */
      const gBal = KIT.rboxGeo(LB * .92, TH, LB * .92, .07, 3), mBal = new T.MeshPhongMaterial({ shininess: 55, specular: '#2e2e2e' });
      const bal = new T.InstancedMesh(gBal, mBal, NT); bal.receiveShadow = true; bal.frustumCulled = false; bal.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(bal);
      const BASE = [new T.Color('#fffaf3'), new T.Color('#f6ecdf')], VAR = new Float32Array(NT), PC = TINTA.map(c => new T.Color(c)), aT0 = new Float32Array(NT), enAct = new Uint8Array(NT), act = new Int32Array(NT), giroB = new Float32Array(NT); let nAct = 0;
      for (let k = 0; k < NT; k++) {
        const i = k % NX, j = (k / NX) | 0, hs = Math.sin(k * 12.9898 + 4.1) * 43758.5453; VAR[k] = .9 + .14 * (hs - Math.floor(hs)); giroB[k] = (hs * 7.3) % TAU;
        ob.position.set(TXs[i], TY, TZs[j]); ob.rotation.set(0, 0, 0); ob.scale.setScalar(own[k] === -2 ? 0 : 1); ob.updateMatrix(); bal.setMatrixAt(k, ob.matrix); bal.setColorAt(k, col.copy(BASE[(i + j) & 1]).multiplyScalar(.985 + (VAR[k] - .97) * .2));
      }
      ob.scale.setScalar(1);
      // una baldosa que cambia de color da un saltito
      function baldosas() {
        if (!nAct) return; const AD = .34;
        for (let q = nAct - 1; q >= 0; q--) {
          const k = act[q], u = (tv - aT0[k]) / AD; if (u < 0) continue;
          const o = own[k], i = k % NX, j = (k / NX) | 0, fin = u >= 1, sn = fin ? 0 : Math.sin(u * PI);
          ob.position.set(TXs[i], TY + (o >= 0 ? .022 : 0) + sn * .26 * (1 - u * .35), TZs[j]);
          ob.rotation.set(Math.sin(giroB[k]) * sn * .16, 0, Math.cos(giroB[k]) * sn * .16); ob.scale.set(1 + sn * .1, 1 - sn * .2, 1 + sn * .1); ob.updateMatrix(); bal.setMatrixAt(k, ob.matrix);
          if (o >= 0) { col.copy(PC[o]).multiplyScalar(VAR[k]); if (u < .4) col.lerp(BLANCO, (1 - u / .4) * .55); } else col.copy(BASE[(i + j) & 1]);
          bal.setColorAt(k, col);
          if (fin) { enAct[k] = 0; act[q] = act[--nAct]; }
        }
        ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
        bal.instanceMatrix.needsUpdate = true; bal.instanceColor.needsUpdate = true;
      }

      /* ---------- la fuente del centro ---------- */
      const cerca = new T.Group(), casas = new T.Group(), fondo = new T.Group(), luces = new T.Group(), CANT = '#ecc6aa', CROSA = '#e2a68a';
      {
        const g = new T.Group(), AG = '#62c9ea';
        g.add(at(caja(HF * 2 + .04, .3, HF * 2 + .04, CANT, .12), 0, .15, 0));
        g.add(rt(torno([[1.2, .28], [1.42, .28], [1.48, .34], [1.48, .72], [1.42, .8], [1.25, .8], [1.2, .74], [1.2, .3]], CROSA, 8), 0, PI / 8, 0));
        g.add(rt(cil(1.22, 1.22, .05, AG, 8), 0, PI / 8, 0)); g.children[g.children.length - 1].position.y = .66;
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 8 + PI / 8, r = 1.43; g.add(rt(at(caja(.42, .22, .05, '#2d6cc0'), Math.sin(a) * r, .52, Math.cos(a) * r), 0, a, 0), rt(at(caja(.2, .1, .06, '#fff8ec'), Math.sin(a) * (r + .01), .52, Math.cos(a) * (r + .01)), 0, a, 0)); }
        g.add(torno([[0, .6], [.36, .6], [.3, .8], [.17, .98], [.15, 1.3], [.64, 1.36], [.68, 1.48], [.2, 1.52], [.13, 1.92], [.36, 1.98], [.38, 2.06], [.1, 2.1], [0, 2.1]], '#f2d6c0', 16));
        g.add(at(cil(.62, .62, .03, AG, 16), 0, 1.47, 0), at(cil(.34, .34, .03, AG, 14), 0, 2.05, 0), at(bola(.14, '#f2d6c0', 10), 0, 2.26, 0), at(cono(.06, .2, '#f2d6c0', 8), 0, 2.46, 0));
        cerca.add(g);
      }
      {   // el bordillo de la cuadrícula
        const sh = rrect(HX + .48, HZ + .48, .42, new T.Shape()); sh.holes.push(rrect(HX + .03, HZ + .03, .05, new T.Path()));
        const b = ext(sh, .26, CROSA, .05, 6); b.rotation.x = -PI / 2; b.position.y = .02; cerca.add(b);
      }

      /* ---------- las fachadas: portales con arcos abajo y balcones arriba ---------- */
      // Una pared con nA arcos que llegan al piso (un solo contorno, como un peine).
      function arcada(w, h, nA, c, prof = .42, pil = .36, cima = .4) {
        const s = new T.Shape(), aw = (w - pil * (nA + 1)) / nA, ar = aw / 2, hr = h - cima - ar; s.moveTo(-w / 2, 0);
        for (let i = 0; i < nA; i++) { const x0 = -w / 2 + pil + i * (aw + pil), x1 = x0 + aw; s.lineTo(x0, 0); s.lineTo(x0, hr); s.absarc(x0 + ar, hr, ar, PI, 0, true); s.lineTo(x1, 0); }
        s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
        return ext(s, prof, c, .03);
      }
      const FACH = ['#ee9b7d', '#f4c97a', '#a8d5c0', '#efa9bb', '#a7c3e8', '#f6e3c3', '#cdb1e3', '#f0b56f', '#9fd0d6'], FLOR = ['#e2463c', '#ff6fa5', '#ffffff', '#ff8a2e'];
      function casa(w, fc, o = {}) {
        const g = new T.Group(), h1 = 2.8, h2 = o.h2 || 2.5, H = h1 + h2, nA = Math.max(1, Math.round(w / 2.2)), osc = KIT.mix(fc, '#5a3b2a', .3), paso = w / nA;
        const ar = at(arcada(w, h1, nA, CANT), 0, 0, -.42); g.add(ar);
        for (let i = 0; i <= nA; i++) g.add(at(caja(.5, .12, .5, '#f6dcc6'), -w / 2 + .18 + i * (w - .36) / nA, h1 - .4 - ((w - .36 * (nA + 1)) / nA) / 2, -.21));
        g.add(at(caja(w - .1, h1, .2, osc), 0, h1 / 2, -1.9));
        for (let i = 0; i < nA; i++) { const x = -w / 2 + (i + .5) * paso; if ((i + (o.k || 0)) % 2 === 0) g.add(at(caja(.92, 2.05, .08, '#6b3f2a'), x, 1.02, -1.78), at(caja(1.1, .14, .1, CANT), x, 2.12, -1.77)); else g.add(at(caja(1.3, 1.15, .06, '#2b4766'), x, 1.3, -1.79), at(caja(1.46, 1.3, .04, CANT), x, 1.3, -1.8), at(caja(1.5, .2, .5, elige(['#e2463c', '#19a79e', '#ff8a2e', '#3f9be8'])), x, 2.2, -1.55)); }
        g.add(at(caja(w, h2 + .02, 3.1, fc), 0, h1 + h2 / 2, -1.55));
        g.add(at(caja(w + .12, .16, .34, CANT), 0, h1 + .02, .02), at(caja(w + .22, .26, .5, CANT), 0, H + .1, -.06), at(caja(w + .06, .34, .16, fc), 0, H + .4, -.03), at(caja(w + .1, .08, .2, CANT), 0, H + .6, -.03));
        for (let i = 0; i < nA; i++) {
          const x = -w / 2 + (i + .5) * paso, yv = h1 + 1.2;
          g.add(at(caja(1.02, 1.52, .1, CANT), x, yv, .03), at(caja(.7, 1.2, .08, '#2b4766'), x, yv - .04, .06), at(caja(.06, 1.2, .1, CANT), x, yv - .04, .07), at(caja(1.2, .14, .14, CANT), x, yv + .82, .08));
          if ((i + (o.k || 0)) % 3 !== 2) {
            g.add(at(caja(1.2, .08, .46, CANT), x, h1 + .44, .22), at(caja(1.16, .045, .045, '#2e3440'), x, h1 + .9, .43));
            for (let b = 0; b < 6; b++) g.add(at(caja(.03, .42, .03, '#2e3440'), x - .5 + b * .2, h1 + .68, .43));
            for (const s of [-1, 1]) g.add(at(caja(.03, .45, .42, '#2e3440'), x + s * .58, h1 + .68, .22));
            if (rs() < .7) for (const s of [-1, 1]) g.add(at(cil(.08, .06, .14, '#c9603a', 7), x + s * .38, h1 + .55, .32), at(bola(.1, rs() < .4 ? '#4fb56c' : elige(FLOR), 7), x + s * .38, h1 + .7, .32));
          } else g.add(at(caja(1.1, .1, .16, CANT), x, h1 + .42, .1));
        }
        for (let x = -w / 2 + .3; x <= w / 2 - .2; x += 1.3) g.add(at(cil(.07, .09, .3, CANT, 6), x, H + .76, -.03), at(bola(.09, CANT, 6), x, H + .97, -.03));
        // tinaco de juguete en el techo (celeste con tapa clara: de arriba no se ve como un hueco negro)
        if (o.tinaco) { const tx = ra(-w / 3, w / 3); g.add(at(cil(.34, .34, .7, '#6f9fcc', 12), tx, H + .55, -2.1), at(cil(.37, .37, .07, '#e9f1f8', 12), tx, H + .93, -2.1), at(bola(.12, '#e9f1f8', 8), tx, H + .98, -2.1)); }
        return g;
      }
      // una fila de casas de anchos y colores variados, de a a b (en x), con el frente en z = 0
      function fila(a, b, k0) {
        const g = new T.Group(); let x = a, k = k0;
        while (b - x > 2.4) { let w = Math.min(b - x, ra(3, 4.6)); if (b - x - w < 2.4) w = b - x; const c = casa(w, FACH[k % FACH.length], { h2: rs() < .25 ? 3.4 : 2.5, k, tinaco: rs() < .6 }); c.position.x = x + w / 2; g.add(c); x += w; k += 2; }
        return g;
      }
      const ZF = -(HZ + 2.7), XF = HX + 2.7;   // frente de las casas del fondo y de los lados
      { const g = fila(-XF - .3, -5.95, 0); g.position.z = ZF; casas.add(g); }
      { const g = fila(3.45, XF + .3, 5); g.position.z = ZF; casas.add(g); }
      for (const s of [-1, 1]) { const g = fila(-(HZ + 5.6), HZ + 3.2, s < 0 ? 3 : 7); g.rotation.y = s * PI / 2; g.position.x = -s * XF; casas.add(g); }

      /* ---------- la parroquia: portada de cantera, torre del campanario y cúpula de azulejos ---------- */
      function cupula(r, seg, c1, c2) {
        const A = new T.Color(c1), B = new T.Color(c2), Cw = new T.Color('#fff8ec');
        return pz(tiñe(new T.SphereGeometry(r, seg, Math.max(5, seg >> 1), 0, TAU, 0, PI / 2), (x, y, z) => y > r * .9 ? Cw : Math.floor((Math.atan2(z, x) + PI) / TAU * seg + 1e-3) % 2 ? A : B), '#ffffff');
      }
      {
        const g = new T.Group(), CL = '#f2cfb6', MAD = '#6b3f2a', VID = '#2b4766';
        g.add(at(caja(6.6, 7.2, 10, CROSA), 0, 3.6, -5), at(caja(5.4, 7.6, .3, CL), 0, 3.8, .15));
        g.add(at(caja(2.1, 4.2, .1, MAD), 0, 2.1, .3), at(arcada(2.8, 4.6, 1, CROSA, .25), 0, 0, .3));
        for (const x of [-1.95, -1.45, 1.45, 1.95]) g.add(at(caja(.42, .3, .42, CL), x, .15, .62), at(cil(.15, .17, 4.3, CL, 10), x, 2.45, .62), at(caja(.42, .2, .42, CL), x, 4.68, .62));
        g.add(at(caja(5, .36, .62, CL), 0, 4.96, .56), at(caja(5.3, .14, .7, CROSA), 0, 5.2, .56));
        g.add(at(rt(cil(.66, .66, .14, CL, 20), PI / 2, 0, 0), 0, 6.15, .36), at(rt(cil(.48, .48, .16, VID, 20), PI / 2, 0, 0), 0, 6.15, .38), at(rt(cil(.1, .1, .18, '#f2c14e', 8), PI / 2, 0, 0), 0, 6.15, .4));
        g.add(at(rt(pz(new T.CylinderGeometry(1.75, 1.75, .3, 22, 1, false, -PI / 2, PI), CL), -PI / 2, 0, 0), 0, 7.55, .15));
        for (const x of [-2.6, 2.6]) g.add(at(caja(.3, .5, .3, CL), x, 7.85, .15), at(bola(.16, CL, 8), x, 8.25, .15), at(cono(.06, .26, CL, 6), x, 8.48, .15));
        g.add(at(bola(.2, CL, 8), 0, 9.5, .15), at(cono(.07, .34, CL, 6), 0, 9.8, .15));
        // torre
        const tx = -4.5, tz = -.9;
        g.add(at(caja(2.5, 7.8, 2.5, CROSA), tx, 3.9, tz), at(caja(2.72, .26, 2.72, CL), tx, 3.3, tz), at(caja(2.8, .3, 2.8, CL), tx, 7.85, tz));
        for (let q = 0; q < 4; q++) { const a = q * PI / 2, w = at(arcada(2.36, 2.8, 1, CL, .24, .36, .36), tx + Math.sin(a) * 1.06, 8, tz + Math.cos(a) * 1.06); w.rotation.y = a; g.add(w); }
        g.add(at(caja(1.9, 2.6, 1.9, '#4a3328'), tx, 9.3, tz), at(torno([[0, 0], [.44, 0], [.38, .1], [.3, .48], [.2, .66], [0, .7]], '#d9a441', 12), tx, 8.6, tz + .4));
        g.add(at(caja(2.84, .3, 2.84, CL), tx, 10.9, tz), at(cil(1.0, 1.1, .9, CROSA, 8), tx, 11.5, tz), at(cupula(1.02, 8, '#f2c14e', '#2d6cc0'), tx, 11.95, tz), at(bola(.16, CL, 8), tx, 13.05, tz), at(cono(.06, .34, CL, 6), tx, 13.35, tz));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(bola(.14, CL, 6), tx + sx * 1.3, 11.2, tz + sz * 1.3));
        // cúpula
        g.add(at(cil(2.2, 2.2, 1.5, CROSA, 18), 0, 7.95, -5.6), at(cil(2.36, 2.36, .22, CL, 18), 0, 8.78, -5.6), at(cupula(2.25, 18, '#f2c14e', '#2d6cc0'), 0, 8.88, -5.6), at(cil(.42, .42, .9, CL, 8), 0, 11.4, -5.6), at(bola(.44, '#f2c14e', 10), 0, 11.85, -5.6), at(cono(.07, .4, CL, 6), 0, 12.45, -5.6));
        g.position.set(-.35, 0, ZF - 1); casas.add(g);
      }

      /* ---------- más allá: el pueblo, los arcos del acueducto y los cerros ---------- */
      {
        const ac = arcada(5.6 * 26, 13, 26, '#dfb196', 1.5, 1.3, 1.4); ac.position.set(-8, -.5, -96); ac.rotation.y = .1; fondo.add(ac);
        { const cr = at(caja(5.6 * 26, .4, 1.9, '#ebc2a6'), -8, 12.7, -95.25); cr.rotation.y = .1; fondo.add(cr); }
        for (let i = 0; i < 18; i++) { const a = PI / 2 + .45 + (i + .5) / 18 * (TAU - .9), r = ra(130, 170), s = ra(26, 46); fondo.add(at(elip(s * ra(1.3, 1.9), s * ra(.42, .7), s * ra(1, 1.5), elige(['#b9a77e', '#a89f72', '#9fae74', '#c3ae84', '#8fa86a']), 14), Math.cos(a) * r, -4, Math.sin(a) * r)); }
      }
      // casitas del pueblo: una sola malla con una copia por casa
      {
        const gC = fundeGeo(G(at(caja(1, 1, 1, '#ffffff'), 0, .5, 0), at(caja(1.04, .1, 1.04, '#e9e2d8'), 0, 1.04, 0))), l = [];
        for (let x = -64; x <= 64; x += 4.3) for (let z = -76; z <= 30; z += 4.5) {
          const xx = x + ra(-.8, .8), zz = z + ra(-.8, .8);
          if (Math.abs(xx) < XF + 6.5 && zz > ZF - 12) continue; if (zz > ZF - 12 && zz > -(HZ + 10) && Math.abs(xx) < XF + 6.5) continue;
          if (zz > HZ + 6 && Math.abs(xx) < 40) continue; if (rs() < .12) continue;
          l.push([xx, zz, ra(2.8, 4), ra(2.4, 6.5), ra(2.8, 4), elige(FACH)]);
        }
        const im = new T.InstancedMesh(gC, mMate, l.length); im.frustumCulled = false;
        l.forEach((q, k) => { ob.position.set(q[0], 0, q[1]); ob.rotation.set(0, (rs() * 4 | 0) * PI / 2, 0); ob.scale.set(q[2], q[3], q[4]); ob.updateMatrix(); im.setMatrixAt(k, ob.matrix); im.setColorAt(k, col.set(q[5])); });
        ob.rotation.set(0, 0, 0); ob.scale.setScalar(1); esc.add(im);
      }

      /* ---------- árboles, faroles, bancas, jardineras y el carrito de globos ---------- */
      function jacaranda(x, z, s) {
        const g = G(at(cil(.16, .24, 2.2, '#8a5a36', 7), 0, 1.1, 0), at(rt(cil(.08, .1, 1.2, '#8a5a36', 6), 0, 0, .7), .45, 2.2, 0), at(rt(cil(.08, .1, 1.1, '#8a5a36', 6), 0, 0, -.6), -.4, 2.1, .1));
        for (const [px, py, pz2, r, c] of [[0, 3, 0, 1.05, '#a77bd6'], [.9, 2.7, .2, .75, '#8f63c4'], [-.85, 2.6, -.1, .7, '#b994e6'], [.2, 3.6, -.3, .7, '#b994e6'], [-.3, 3.3, .6, .66, '#8f63c4'], [.5, 3.1, -.7, .6, '#a77bd6']]) g.add(at(elip(r, r * .82, r, c), px, py, pz2));
        g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = ra(0, TAU); cerca.add(g);
      }
      function laurel(x, z, s) {
        const g = G(at(caja(1.1, .5, 1.1, CANT, .2), 0, .25, 0), at(caja(.92, .06, .92, '#6b4a35'), 0, .5, 0), at(cil(.1, .14, 1.4, '#8a5a36', 7), 0, 1.2, 0), at(bola(.95, '#3fa565', 12), 0, 2.45, 0), at(bola(.5, '#56b878', 9), .45, 2.8, .35));
        g.position.set(x, 0, z); g.scale.setScalar(s); cerca.add(g);
      }
      function farol(x, z) {
        const H = '#2e3440', g = G(at(cil(.2, .26, .34, H, 8), 0, .17, 0), at(cil(.06, .08, 2.9, H, 6), 0, 1.75, 0), at(caja(.3, .08, .3, H), 0, 3.2, 0), at(caja(.42, .06, .42, H), 0, 3.85, 0), at(cono(.3, .3, H, 4), 0, 4.03, 0), at(bola(.06, H, 6), 0, 4.22, 0));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(caja(.03, .6, .03, H), sx * .17, 3.53, sz * .17));
        luces.add(at(caja(.28, .56, .28, '#ffffff'), x, 3.53, z));
        g.position.set(x, 0, z); cerca.add(g);
      }
      function banca(x, z, ry) {
        const g = new T.Group(), H = '#2f5d4a', M = '#c98a4e';
        for (let i = 0; i < 3; i++) g.add(at(caja(1.7, .05, .14, M), 0, .46, -.17 + i * .17));
        for (let i = 0; i < 2; i++) g.add(at(rt(caja(1.7, .14, .05, M), -.25, 0, 0), 0, .72 + i * .18, -.28 - i * .04));
        for (const s of [-1, 1]) g.add(at(caja(.06, .46, .5, H), s * .78, .23, -.02), at(caja(.06, .5, .06, H), s * .78, .74, -.3));
        g.position.set(x, 0, z); g.rotation.y = ry; cerca.add(g);
      }
      function jardinera(x, z, l) {
        const g = G(at(caja(l, .4, .6, CANT, .25), 0, .2, 0), at(caja(l - .14, .06, .46, '#6b4a35'), 0, .41, 0));
        for (let u = -l / 2 + .26, k = 0; u < l / 2 - .2; u += .28, k++) g.add(at(bola(.13, k % 3 === 1 ? '#4fb56c' : FLOR[k % 4], 7), u, .52 + (k % 2) * .05, k % 2 ? .1 : -.1));
        g.position.set(x, 0, z); cerca.add(g);
      }
      const FX = HX + 1.25, FZ = HZ + 1.2;
      for (const s of [-1, 1]) { jacaranda(s * (HX + 1.6), -(HZ + 1.55), 1.05); jacaranda(s * (HX + 1.9), HZ + 2.6, .95); laurel(s * (HX + 1.6), -1.6, .8); farol(s * FX, FZ); farol(s * FX, -FZ); farol(s * FX, HZ * .25); banca(s * (HX + 1.55), -HZ * .62 + .3, -s * PI / 2); }
      for (const x of [-4.2, 4.2]) farol(x, -FZ);
      { const l = HX * .62; jardinera(-HX * .5, HZ + 1.3, l); jardinera(HX * .5, HZ + 1.3, l); }
      // carrito de globos en la esquina de enfrente
      const globero = new T.Group();
      {
        const g = new T.Group();
        g.add(at(caja(1.1, .6, .7, '#fff6ea', .2), 0, .75, 0), at(caja(1.14, .16, .74, '#19a79e', .3), 0, 1.0, 0), at(caja(1.14, .12, .74, '#e9578e', .3), 0, .5, 0));
        for (const s of [-1, 1]) g.add(at(rt(cil(.26, .26, .08, '#2e3440', 12), PI / 2, 0, 0), s * .38, .26, .4), at(rt(cil(.26, .26, .08, '#2e3440', 12), PI / 2, 0, 0), s * .38, .26, -.4));
        g.add(at(cil(.03, .03, 1.2, '#2e3440', 5), .45, 1.6, 0));
        cerca.add(at(g, HX + 1.45, 0, HZ + 1.45)); g.rotation.y = -.5;
        const cs = ['#e2463c', '#ffd23f', '#3f9be8', '#ff6fa5', '#4fb56c', '#ff8a2e', '#9a6ae0', '#19b8b0', '#ffffff'], gg = new T.Group();
        cs.forEach((c, i) => { const a = i / cs.length * TAU, r = i === 8 ? 0 : .42, y = 3.1 + (i % 3) * .3, x = Math.cos(a) * r, z = Math.sin(a) * r; gg.add(at(elip(.26, .32, .26, c, 12), x, y, z)); const L = Math.hypot(x, y - 2.2, z), m = at(cil(.008, .008, L, '#ffffff', 4), x / 2, (y + 2.2) / 2 - .15, z / 2); m.lookAt(0, 2.2, 0); m.rotateX(PI / 2); gg.add(m); });
        globero.add(new T.Mesh(fundeGeo(gg), mLiso)); globero.position.set(HX + 1.45 + Math.cos(-.5) * .45, 0, HZ + 1.45 - Math.sin(-.5) * .45); globero.children[0].castShadow = true; esc.add(globero);
      }

      /* ---------- papel picado: tiras de colores entre las casas y los faroles, por las orillas ---------- */
      const tiras = [], PIC = [];
      {
        const yF = 5.55, xa = XF - .3, za = ZF + .3;
        const pt = (x, y, z) => [x, y, z];
        const ancla = [];
        for (const s of [-1, 1]) {
          ancla.push([pt(s * xa, yF, -(HZ + 1.6)), pt(s * FX, 4.1, -FZ)], [pt(s * xa, yF, -HZ * .2), pt(s * FX, 4.1, -FZ)], [pt(s * xa, yF, -HZ * .2), pt(s * FX, 4.1, HZ * .25)], [pt(s * xa, yF, HZ * .7), pt(s * FX, 4.1, HZ * .25)], [pt(s * xa, yF, HZ * .7), pt(s * FX, 4.1, FZ)]);
          ancla.push([pt(s * FX, 4.1, -FZ), pt(s * 4.2, 4.1, -FZ)], [pt(s * (HX - .5), yF, za), pt(s * 4.2, 4.1, -FZ)]);
        }
        ancla.push([pt(-4.2, 4.1, -FZ), pt(4.2, 4.1, -FZ)], [pt(-4.6, 7.9, ZF - 1.9), pt(-4.2, 4.1, -FZ)], [pt(-.35, 7.3, ZF - .8), pt(4.2, 4.1, -FZ)], [pt(-.35, 7.3, ZF - .8), pt(-4.2, 4.1, -FZ)], [pt(5, yF, za), pt(4.2, 4.1, -FZ)]);
        for (const [a, b] of ancla) {
          const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dz), nb = Math.floor(L / .5), ry = Math.atan2(-dz, dx), cae = .35 + L * .06, pts = [];
          for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new T.Vector3(a[0] + dx * u, a[1] + dy * u - cae * 4 * u * (1 - u), a[2] + dz * u)); }
          tiras.push(pts);
          for (let i = 0; i < nb; i++) { const u = (i + .5) / nb; PIC.push({ x: a[0] + dx * u, y: a[1] + dy * u - cae * 4 * u * (1 - u), z: a[2] + dz * u, ry, f: rs() * TAU }); }
        }
        tiras.forEach(pts => fondo.add(pz(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 12, .016, 4), '#fff6ea')));
      }
      function texPicado() {
        const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const c = cv.getContext('2d');
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, 128, 160); c.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(i * 16, 164, 9, 0, TAU); c.fill(); }
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.save(); c.translate(64 + Math.cos(a) * 22, 86 + Math.sin(a) * 22); c.rotate(a); c.beginPath(); c.ellipse(0, 0, 10, 5.5, 0, 0, TAU); c.fill(); c.restore(); }
        c.beginPath(); c.arc(64, 86, 5, 0, TAU); c.fill();
        for (const [x, y] of [[20, 44], [108, 44], [20, 128], [108, 128]]) { c.beginPath(); c.moveTo(x, y - 11); c.lineTo(x + 8, y); c.lineTo(x, y + 11); c.lineTo(x - 8, y); c.closePath(); c.fill(); }
        for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(16 + i * 16, 24, 3.4, 0, TAU); c.fill(); }
        for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(24 + i * 16, 146, 3, 0, TAU); c.fill(); }
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; return tx;
      }
      const gPic = new T.PlaneGeometry(.44, .56).translate(0, -.3, 0), mPic = new T.MeshStandardMaterial({ map: texPicado(), alphaTest: .5, side: T.DoubleSide, roughness: .75, envMapIntensity: .3 });
      const pic = new T.InstancedMesh(gPic, mPic, PIC.length); pic.frustumCulled = false; pic.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(pic);
      { const cs = ['#e2463c', '#ff6fa5', '#ffd23f', '#19b8b0', '#9a6ae0', '#ff8a2e', '#4fb56c', '#3f9be8']; PIC.forEach((q, i) => pic.setColorAt(i, col.set(cs[i % cs.length]))); }
      function picado() { for (let i = 0; i < PIC.length; i++) { const q = PIC[i]; ob.position.set(q.x, q.y, q.z); ob.rotation.set(Math.sin(tv * 2.1 + q.f) * .28 + .06, q.ry, 0); ob.updateMatrix(); pic.setMatrixAt(i, ob.matrix); } pic.instanceMatrix.needsUpdate = true; ob.rotation.set(0, 0, 0); }

      /* ---------- Frida y Baileys, viendo la partida desde la orilla ---------- */
      const perros = [];
      function perro(beagle, x, z, ry) {
        const g = new T.Group(), cab = new T.Group(), cola = new T.Group();
        let cuerpo, cabeza, rabo;
        if (beagle) {   // Frida: beagle café, blanca y con la silla negra
          const CA = '#cf8d4c', BL = '#fbf6ee', NE = '#2a221e', OR = '#6b4128';
          cuerpo = G(at(rt(elip(.21, .27, .22, CA), -.35, 0, 0), 0, .3, -.03), at(elip(.15, .19, .1, BL), 0, .3, .13), at(rt(elip(.15, .1, .17, NE), -.4, 0, 0), 0, .44, -.11),
            at(cil(.05, .05, .3, BL, 7), -.08, .15, .13), at(cil(.05, .05, .3, BL, 7), .08, .15, .13), at(elip(.09, .12, .16, CA), -.15, .13, -.07), at(elip(.09, .12, .16, CA), .15, .13, -.07),
            at(elip(.06, .04, .08, BL), -.08, .02, .18), at(elip(.06, .04, .08, BL), .08, .02, .18), at(elip(.06, .04, .09, BL), -.16, .02, .05), at(elip(.06, .04, .09, BL), .16, .02, .05));
          cabeza = G(at(bola(.155, CA, 12), 0, .1, .02), at(elip(.085, .075, .1, BL), 0, .05, .13), at(bola(.035, NE, 8), 0, .08, .23), at(elip(.03, .085, .03, BL), 0, .17, .12),
            at(bola(.026, NE, 6), -.06, .14, .12), at(bola(.026, NE, 6), .06, .14, .12), at(rt(elip(.05, .14, .09, OR), 0, 0, .18), -.15, .03, 0), at(rt(elip(.05, .14, .09, OR), 0, 0, -.18), .15, .03, 0));
          rabo = G(at(cil(.03, .022, .3, CA, 6), 0, .15, 0), at(bola(.038, BL, 7), 0, .31, 0));
          cab.position.set(0, .55, .07); cola.position.set(0, .22, -.2); cola.rotation.x = -.5;
        } else {   // Baileys: perrita blanca y peluda
          const BL = '#fbfaf6', B2 = '#f1ede6', NE = '#25201c';
          cuerpo = G(at(elip(.22, .24, .24, BL), 0, .28, -.02), at(bola(.14, B2, 10), -.12, .14, -.08), at(bola(.14, B2, 10), .12, .14, -.08), at(bola(.13, BL, 10), 0, .36, .1),
            at(cil(.055, .05, .24, BL, 7), -.08, .12, .12), at(cil(.055, .05, .24, BL, 7), .08, .12, .12), at(bola(.065, B2, 8), -.08, .03, .15), at(bola(.065, B2, 8), .08, .03, .15));
          cabeza = G(at(bola(.16, BL, 12), 0, .1, 0), at(bola(.09, B2, 9), -.1, .2, -.02), at(bola(.09, B2, 9), .1, .2, -.02), at(bola(.08, BL, 9), 0, .23, 0), at(rt(elip(.07, .12, .06, B2), 0, 0, .3), -.15, .04, -.01), at(rt(elip(.07, .12, .06, B2), 0, 0, -.3), .15, .04, -.01),
            at(elip(.075, .06, .07, BL), 0, .05, .13), at(bola(.03, NE, 8), 0, .08, .2), at(bola(.025, NE, 6), -.06, .13, .12), at(bola(.025, NE, 6), .06, .13, .12), at(elip(.025, .012, .035, '#ff7f96'), 0, .015, .17));
          rabo = G(at(bola(.09, BL, 9), 0, .07, 0));
          cab.position.set(0, .5, .06); cola.position.set(0, .3, -.23);
        }
        const mc = new T.Mesh(fundeGeo(cuerpo), mMate), mh = new T.Mesh(fundeGeo(cabeza), mMate), mt = new T.Mesh(fundeGeo(rabo), mMate);
        for (const m of [mc, mh, mt]) m.castShadow = true;
        cab.add(mh); cola.add(mt); g.add(mc, cab, cola); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(1.25); esc.add(g);
        perros.push({ g, cab, cola, x, z, ry, f: rs() * 6, yaw: 0, b: beagle });
      }
      perro(true, -(HX + 1.05), HZ * .55, PI / 2); perro(false, -(HX + 1.05), HZ * .55 + .9, PI / 2 - .25);
      function animaPerros(dt) {
        for (const d of perros) {
          let mx = 0, mz = -9, md = 1e9; if (fase !== 'podio') for (const p of P) { const dd = Math.hypot(p.x - d.x, p.z - d.z); if (dd < md) { md = dd; mx = p.x; mz = p.z; } }
          const fiesta = fase === 'remate' && tRem > 1.2 || fase === 'podio', a = fase === 'podio' ? 0 : clamp(angdif(d.g.rotation.y, Math.atan2(mx - d.g.position.x, mz - d.g.position.z)), -1.1, 1.1);
          d.yaw += (a - d.yaw) * Math.min(1, dt * 5); d.cab.rotation.y = d.yaw; d.cab.rotation.x = Math.sin(tv * 1.3 + d.f) * .06 - (fiesta ? .15 : 0);
          d.cola.rotation.z = Math.sin(tv * (fiesta ? 22 : 13) + d.f) * (fiesta ? .7 : .45);
          d.g.position.y = fiesta ? Math.abs(Math.sin(tv * 7 + d.f)) * .16 : 0;
        }
      }

      /* fundir los adornos */
      {
        const mc = new T.Mesh(fundeGeo(cerca), mMate); mc.castShadow = mc.receiveShadow = true; esc.add(mc);
        const mk = new T.Mesh(fundeGeo(casas), mMate); mk.castShadow = mk.receiveShadow = true; esc.add(mk);
        esc.add(new T.Mesh(fundeGeo(fondo), mMate));
        const ml = new T.Mesh(fundeGeo(luces), new T.MeshStandardMaterial({ color: '#fff4cf', emissive: '#ffd98a', emissiveIntensity: .85, roughness: .4 })); esc.add(ml);
      }

      /* ---------- objetos: la bomba, el rodillo y el balde, cada uno con su globo ---------- */
      const gObj = [
        (() => {   // bomba de pintura: morada con manchas de colores, su mecha y la chispa
          const cs = ['#ec5f8f', '#3b82f6', '#2fbf6b', '#f59e0b', '#fffaf2'].map(c => new T.Color(c)), mo = new T.Color('#7b52d6');
          const sp = pz(tiñe(new T.SphereGeometry(.36, 20, 14), (x, y, z) => KIT.noise(x * 6 + 3, y * 6, z * 6) > .2 ? cs[Math.floor((KIT.noise(x * 2.5, y * 2.5 + 9, z * 2.5) * .5 + .5) * 5) % 5] : mo), '#ffffff');
          return fundeGeo(G(sp, at(elip(.13, .09, .1, '#ffffff', 8), -.14, .2, .2), at(cil(.11, .13, .12, '#43342c', 10), 0, .37, 0), at(rt(cil(.025, .025, .24, '#8a6a4a', 5), 0, 0, -.5), .06, .5, 0), at(bola(.08, '#ffd23f', 8), .13, .62, 0), at(bola(.045, '#ffffff', 6), .13, .62, 0)));
        })(),
        (() => {   // rodillo de colores con mango dorado
          const g = new T.Group(); ['#3b82f6', '#ec5f8f', '#2fbf6b', '#f59e0b'].forEach((c, i) => g.add(at(rt(cil(.17, .17, .2, c, 14), 0, 0, PI / 2), -.3 + i * .2, 0, 0)));
          g.add(at(rt(cil(.18, .18, .04, '#fffaf2', 14), 0, 0, PI / 2), -.42, 0, 0), at(rt(cil(.18, .18, .04, '#fffaf2', 14), 0, 0, PI / 2), .42, 0, 0), at(caja(.04, .3, .04, '#cfd4dc'), .47, .15, 0), at(caja(.3, .04, .04, '#cfd4dc'), .34, .3, 0), at(rt(cil(.05, .06, .5, '#ffc93d', 8), 0, 0, -1.1), .02, .42, 0));
          return fundeGeo(g);
        })(),
        (() => {   // balde de pintura: turquesa, con pintura de colores revuelta y escurridos
          const cs = ['#ec5f8f', '#3b82f6', '#2fbf6b', '#f59e0b'].map(c => new T.Color(c)), wh = new T.Color('#fffaf2');
          const g = G(torno([[0, 0], [.24, 0], [.3, .5], [.32, .5], [.32, .54], [.28, .54], [.26, .5], [0, .5]], '#22b8b0', 16), at(cil(.305, .29, .12, '#fffaf2', 16), 0, .2, 0));
          g.add(at(pz(tiñe(new T.CylinderGeometry(.28, .28, .03, 20), (x, y, z) => { const a = Math.atan2(z, x) + Math.hypot(x, z) * 9; return Math.hypot(x, z) < .05 ? wh : cs[((Math.floor((a + PI) / TAU * 4 + 4)) % 4 + 4) % 4]; }), '#ffffff'), 0, .5, 0));
          [[0, '#ec5f8f', .2], [1.6, '#3b82f6', .16], [3.2, '#f59e0b', .24], [4.7, '#2fbf6b', .14]].forEach(([a, c, l]) => g.add(at(pz(new T.CapsuleGeometry(.035, l, 3, 6), c), Math.sin(a) * .305, .5 - l / 2, Math.cos(a) * .305)));
          g.add(rt(at(pz(new T.TorusGeometry(.3, .018, 5, 14, PI), '#8a93a3'), 0, .52, 0), 0, 0, 0));
          return fundeGeo(g);
        })()
      ];
      const gGlobo = COLOBJ.map(c => fundeGeo(G(at(torno([[0, -.42], [.09, -.4], [.27, -.27], [.37, -.05], [.37, .12], [.31, .29], [.18, .41], [0, .45]], c, 16), 0, 0, 0), at(cono(.06, .1, c, 8), 0, -.46, 0), at(cil(.008, .008, 1.25, '#fff6ea', 4), 0, -1.12, 0))));
      propios.push(...gObj, ...gGlobo);
      const POOL = [[], [], []];
      for (let tp = 0; tp < 3; tp++) for (let k = 0; k < 4; k++) {
        const g = new T.Group(), mo = new T.Mesh(gObj[tp], mLiso), mg = new T.Mesh(gGlobo[tp], mLiso); mo.castShadow = mg.castShadow = true; g.add(mo, mg); g.visible = false; esc.add(g);
        POOL[tp].push({ g, mo, mg, uso: 0, t: 0, it: null, llego: false, vx: 0, vz: 0 });
      }
      const libre = tp => POOL[tp].find(s => !s.uso) || POOL[tp][0];
      const CO = COLOBJ.map(c => new T.Color(c));
      const YO = [.47, .3, .02], MGY = [2.45, 2.45, 2.8];   // altura de cada objeto sobre el piso y de su globo

      /* ---------- la ola del balde y el balde que sale volando ---------- */
      const OV = [0, 1].map(() => { const m = new T.Mesh(new T.SphereGeometry(1, 16, 10), new T.MeshStandardMaterial({ roughness: .25, envMapIntensity: .6 })), b = new T.Mesh(gObj[BALDE], mLiso); m.visible = b.visible = false; b.castShadow = true; esc.add(m, b); return { m, b, uso: false, o: null, fin: 0, bx: 0, by: 0, bz: 0, vx: 0, vy: 0, vz: 0, giro: 0 }; });

      /* ---------- marcas en el piso: una sola malla para avisos, sombras, aros, ondas y manchas ---------- */
      const ND = 260, gDec = new T.PlaneGeometry(2, 2).rotateX(-PI / 2), aD = new T.InstancedBufferAttribute(new Float32Array(ND * 4), 4), aC = new T.InstancedBufferAttribute(new Float32Array(ND * 3), 3);
      aD.setUsage(T.DynamicDrawUsage); aC.setUsage(T.DynamicDrawUsage); gDec.setAttribute('aD', aD); gDec.setAttribute('aC', aC);
      const mDec = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
        vertexShader: 'attribute vec4 aD; attribute vec3 aC; varying vec2 vU; varying vec4 vD; varying vec3 vC; void main(){ vU = uv * 2. - 1.; vD = aD; vC = aC; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float t; varying vec2 vU; varying vec4 vD; varying vec3 vC;
          float aro(float r, float c, float w){ return smoothstep(w + .035, w, abs(r - c)); }
          void main(){
            float r = length(vU), an = atan(vU.y, vU.x), k = vD.x, tp = vD.y, a = 0.; vec3 c = vC, som = vec3(.09, .06, .14);
            if (tp < .5) { float di = smoothstep(.03, -.03, r - (.18 + .6 * k)), ar = aro(r, .86, .08) * step(.3, fract(an * 1.2732 + t * .9)); a = max(ar, di * .5); c = mix(vC, vec3(1.), di * .3); }
            else if (tp < 1.5) { float p = .5 + .5 * sin(t * 6. + vD.w), ar = aro(r, .76 + .12 * p, .07), gl = smoothstep(.95, .2, r) * .32; a = max(ar, gl); c = mix(vC, vec3(1.), .4 * ar * p); }
            else if (tp < 4.5) { a = smoothstep(1., .15, r) * .36 * k; c = som; }
            else if (tp < 5.5) {
              float ar = smoothstep(.025, -.025, abs(r - .82) - .1), f = fract(an * .15915 + .25), lleno = step(f, k), bo = aro(r, .97, .04), lis = step(.995, k);   // (no 1.: el valor llega interpolado y a veces vale 0.9999999)
              a = max(ar * mix(.45, 1., lleno), bo * .95) + smoothstep(.7, .2, r) * .18 * (1. - ar);
              c = mix(som, mix(vC, vec3(1.), .45 * lis * (.5 + .5 * sin(t * 9.))), ar); c = mix(c, vec3(1.), bo * (1. - ar));
            }
            else if (tp < 6.5) { a = aro(r, .1 + .82 * k, .05 + .07 * (1. - k)) * (1. - k); }
            else if (tp < 7.5) {
              float w = vD.w, g = min(1., k * 7.), rr = (.52 + .1 * sin(an * 5. + w * 6.) + .07 * sin(an * 9. + w * 13.) + .05 * sin(an * 3. - w * 4.)) * g, d = 0.;
              for (int q = 0; q < 6; q++) { float aq = float(q) * 1.0472 + w * 3.1; vec2 cc = vec2(cos(aq), sin(aq)) * (.74 + .16 * sin(w * 7. + float(q) * 2.3)) * g; d = max(d, smoothstep(.1, .065, length(vU - cc))); }
              a = max(smoothstep(.025, -.025, r - rr), d) * (1. - smoothstep(.3, 1., k)); c = vC;
            }
            else { float ar = smoothstep(.02, -.02, abs(r - .93) - .055), f = fract(an * .15915 + .25), lleno = step(f, k); a = ar * mix(.25, 1., lleno); c = vec3(1., .86, .3); }
            a *= vD.z; if (a < .004) discard;
            gl_FragColor = vec4(c, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      const dec = new T.InstancedMesh(gDec, mDec, ND); dec.frustumCulled = false; dec.instanceMatrix.setUsage(T.DynamicDrawUsage); dec.count = 0; dec.renderOrder = 2; esc.add(dec);
      let nd = 0; const CN = new T.Color('#000000'), YD = TOP + .07;   // por encima del aro de color que traen los muñecos
      function marca(x, z, s, tipo, k, alfa, c, y, w) {
        if (nd >= ND) return;
        ob.position.set(x, y || YD, z); ob.rotation.set(0, 0, 0); ob.scale.set(s, 1, s); ob.updateMatrix(); dec.setMatrixAt(nd, ob.matrix);
        aD.setXYZW(nd, k, tipo, alfa, w || 0); aC.setXYZ(nd, c.r, c.g, c.b); nd++;
      }
      const ondas = []; for (let i = 0; i < 24; i++) ondas.push({ v: 0, d: 1, x: 0, z: 0, s: 1, c: new T.Color() });
      const manchas = []; for (let i = 0; i < 40; i++) manchas.push({ v: 0, d: 1, x: 0, z: 0, s: 1, w: 0, c: new T.Color() });
      let io = 0, im2 = 0;
      function onda(x, z, s, c, d = .45) { const o = ondas[io]; io = (io + 1) % ondas.length; o.v = o.d = d; o.x = x; o.z = z; o.s = s; o.c.set(c); }
      function mancha(x, z, s, c, d = .7) { const o = manchas[im2]; im2 = (im2 + 1) % manchas.length; o.v = o.d = d; o.x = x; o.z = z; o.s = s; o.w = Math.random() * 6; o.c.copy(c); }

      /* ---------- letreros que suben: +24 ---------- */
      const texs = new Map();
      function texto(s) {
        let tx = texs.get(s); if (tx) return tx;
        const cv = document.createElement('canvas'); cv.width = 192; cv.height = 112; const c = cv.getContext('2d');
        c.font = '600 80px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 17; c.strokeStyle = '#3b2414'; c.strokeText(s, 96, 60); c.fillStyle = '#ffffff'; c.fillText(s, 96, 60);
        tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; texs.set(s, tx); return tx;
      }
      const flot = []; for (let i = 0; i < 10; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: texto('+1'), transparent: true, depthTest: false, depthWrite: false })); sp.visible = false; sp.renderOrder = 5; esc.add(sp); flot.push({ sp, v: 0, x: 0, y: 0, z: 0, s: 1 }); }
      let ifl = 0;
      function flota(p, val) {
        if (val <= 0) return; const f = flot[ifl]; ifl = (ifl + 1) % flot.length; const s = '+' + val; if (s.length > 4) return;
        f.x = p.x; f.z = p.z; f.y = 2.3; f.v = 1; f.s = val >= 15 ? 1.35 : 1; f.sp.material.map = texto(s); f.sp.material.color.copy(BLANCO); f.sp.visible = true;
      }

      /* ---------- muñecos, brochas y rodillos ---------- */
      const gEstr = (() => { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = i & 1 ? .07 : .15; sh[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false }); g.translate(0, 0, -.025); return g; })();
      const mEstr = new T.MeshBasicMaterial({ color: '#ffe14a' }), mOro = new T.MeshStandardMaterial({ vertexColors: true, metalness: .7, roughness: .28, envMapIntensity: 1.2, emissive: '#a35c00', emissiveIntensity: .4 });
      const gCor = fundeGeo((() => { const g = G(cil(.25, .22, .13, '#ffd23f', 12)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(at(cono(.07, .17, '#ffd23f', 6), Math.sin(a) * .2, .14, Math.cos(a) * .2), at(bola(.035, i & 1 ? '#e2463c' : '#19a79e', 5), Math.sin(a) * .2, .25, Math.cos(a) * .2)); } return g; })());
      propios.push(gEstr, mEstr, mOro, gCor);
      function gBrocha(c) {
        const os = KIT.mix(c, '#000000', .25);
        return fundeGeo(G(at(caja(.46, .24, .14, c, .35), 0, .13, 0), at(caja(.44, .06, .13, os, .3), 0, .03, 0), at(caja(.5, .13, .17, '#dfe3e8', .25), 0, .3, 0), at(caja(.34, .1, .12, '#b97a46', .3), 0, .41, 0),
          at(cil(.04, .046, 1.0, '#d39457', 8), 0, .95, 0), at(bola(.065, '#d39457', 8), 0, 1.47, 0), at(pz(new T.CapsuleGeometry(.03, .08, 3, 6), c), .12, .2, .075)));
      }
      const gMarco = fundeGeo(G(at(caja(.05, .32, .05, '#cfd4dc'), -1.2, .16, 0), at(caja(.05, .32, .05, '#cfd4dc'), 1.2, .16, 0), at(caja(2.45, .05, .05, '#cfd4dc'), 0, .32, 0), at(cil(.035, .035, .3, '#cfd4dc', 6), 0, .47, 0), at(cil(.045, .05, 1.05, '#ffc93d', 8), 0, 1.12, 0), at(bola(.07, '#ffc93d', 8), 0, 1.66, 0)));
      propios.push(gMarco);
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), porta = new T.Group(), fig = X.figura(p.j), mar = new T.Group();
        fig.scale.setScalar(FS); porta.add(fig); giro.add(porta); g.add(giro, mar); g.position.set(p.x, TOP, p.z); esc.add(g);
        for (let i = 0; i < 3; i++) { const e = new T.Mesh(gEstr, mEstr), a = i / 3 * TAU; e.position.set(Math.sin(a) * .5, 0, Math.cos(a) * .5); mar.add(e); }
        mar.position.y = (fig.H || 1.8) * FS + .28; mar.visible = false;
        const cor = new T.Mesh(gCor, mOro), f = fig.fig; cor.visible = false; cor.castShadow = true;
        if (f && f.head) { cor.position.set(0, (fig.H || 1.8) - (f.headY || 1.3) - .05, -.02); cor.rotation.x = -.1; f.head.add(cor); }
        const gb = gBrocha(TINTA[p.i]), br = new T.Mesh(gb, mLiso); br.rotation.order = 'YXZ'; br.castShadow = true; esc.add(br);
        const os = KIT.mix(TINTA[p.i], '#000000', .22), gr = fundeGeo(G(at(rt(cil(.2, .2, 2.3, TINTA[p.i], 16), 0, 0, PI / 2), 0, 0, 0), ...[0, 1, 2].map(q => at(caja(2.28, .035, .035, os), 0, Math.sin(q * 2.09) * .2, Math.cos(q * 2.09) * .2)), at(rt(cil(.21, .21, .05, '#fffaf2', 16), 0, 0, PI / 2), -1.16, 0, 0), at(rt(cil(.21, .21, .05, '#fffaf2', 16), 0, 0, PI / 2), 1.16, 0, 0)));
        const ro = new T.Mesh(gMarco, mLiso), rol = new T.Mesh(gr, mLiso); ro.rotation.order = 'YXZ'; ro.add(rol); ro.castShadow = rol.castShadow = true; ro.visible = false; esc.add(ro); propios.push(gb, gr);
        return { g, giro, porta, fig, mar, cor, br, ro, rol, yaw: p.mira, spin: 0, s: 0, vs: 0, y: 0, vy: 0, gesto: '', cc: PC[p.i], alto: (fig.H || 1.8) * FS, bEst: 0, bx: 0, by: 0, bz: 0, bvx: 0, bvy: 0, bvz: 0, brx: 0, bry: 0, bt: 0, hx: 0, hy: 0, hz: 0, hrx: 0, hry: 0, acum: 0, tS: 0, tp: 0, robo: 0 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      // dónde va la brocha (o el rodillo) cuando la traes en las manos; lo deja en o.hx… y o.hrx, o.hry
      function enManos(p, o, rod, x, z) {
        const yaw = o.yaw + o.spin, mov = Math.hypot(p.vx, p.vz) > .9, sw = p.dash > 0 || rod ? 0 : mov ? Math.sin(tv * 11 + p.i) * .17 : Math.sin(tv * 2 + p.i) * .04;
        const fz = p.dash > 0 ? .86 : rod ? .95 : .64, s = Math.sin(yaw), c = Math.cos(yaw);
        o.hx = x + s * fz + c * sw; o.hy = TOP + o.y + (rod ? .19 : .005); o.hz = z + c * fz - s * sw; o.hrx = p.dash > 0 ? -1.05 : rod ? -.62 : -.5; o.hry = yaw + sw * .6;
      }

      /* ---------- marcador, reloj y letreros (no hay en la demostración del menú) ---------- */
      let hud = null, reloj = null, relojN = null, brillo = null, cartelE = null; const fichas = [];
      if (conDom) {
        if (!usos++) { hoja = MINI.el('style', null, CSS, document.head); }
        X.dom.classList.add('pn-raiz');
        brillo = MINI.el('div', 'pn-brillo', null, X.dom);
        hud = MINI.el('div', 'pn-hud', null, X.dom); hud.hidden = true;
        const fl = MINI.el('div', 'pn-fila', null, hud), lados = [MINI.el('div', 'pn-lado', null, fl)]; reloj = MINI.el('div', 'pn-reloj', null, fl); reloj.innerHTML = SVG.reloj; relojN = MINI.el('b', null, String(DUR), reloj); lados.push(MINI.el('div', 'pn-lado', null, fl));
        const barra = MINI.el('div', 'pn-barra', null, hud);
        if (EQ) {   // 2 contra 2: una ficha por equipo (los dos puntos son los de cada quien) y en la barra cada equipo empuja desde su lado
          hud.classList.add('pn-eqs');
          [0, 1].forEach(e => {
            const m = P.filter(p => EQ[p.i] === e), c = MINI.el('div', 'pn-j pn-eq', null, lados[e]); c.style.setProperty('--c', TINTA[m[0].i]); c.style.setProperty('--c2', TINTA[m[1].i]);
            const cor = MINI.el('i', 'pn-cor', null, c); cor.innerHTML = SVG.corona; m.forEach(p => { const d = MINI.el('i', 'pn-pto', null, c); d.style.setProperty('--c', p.j.col); });
            MINI.el('b', 'pn-nom', m.map(p => p.j.n).join(' y '), c);
            const num = MINI.el('b', 'pn-pct', '0', c); MINI.el('small', null, '%', num); const cd = MINI.el('span', 'pn-cd', null, c), rel = MINI.el('i', null, null, cd);
            const hu = m.find(p => p.hum); if (!hu) cd.hidden = true; else cd.style.setProperty('--c', hu.j.col);
            fichas.push({ c, num, rel, m, hu, segs: m.map(() => null), v: -1, w: -1, k: -1 });
          });
          // la barra: los dos tonos del azul desde la izquierda, lo sin pintar en medio y los del rojo desde la derecha
          const sg = (p) => { const q = MINI.el('i', null, null, barra); q.style.setProperty('--c', TINTA[p.i]); return q; };
          fichas[0].segs = fichas[0].m.map(sg); MINI.el('i', 'pn-nada', null, barra); fichas[1].segs = fichas[1].m.slice().reverse().map(sg).reverse();
        } else jug.forEach((j, i) => {
          const c = MINI.el('div', 'pn-j', null, lados[i < Math.ceil(n / 2) ? 0 : 1]); c.style.setProperty('--c', j.col);
          const cor = MINI.el('i', 'pn-cor', null, c); cor.innerHTML = SVG.corona; MINI.el('i', 'pn-pto', null, c); MINI.el('b', 'pn-nom', j.n, c);
          const num = MINI.el('b', 'pn-pct', '0', c); MINI.el('small', null, '%', num); const cd = MINI.el('span', 'pn-cd', null, c), rel = MINI.el('i', null, null, cd);
          const seg = MINI.el('i', null, null, barra); seg.style.setProperty('--c', j.col);
          fichas.push({ c, num, rel, seg, v: -1, w: -1, k: -1 });
        });
      }
      function mideHud() { hudAb = hud && !hud.hidden ? hud.offsetTop + hud.offsetHeight : 0; }
      function cartel(txt, clase) { if (!conDom) return; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'pn-cartel' + (clase ? ' ' + clase : ''), null, X.dom); txt.split('|').forEach(s => MINI.el('span', null, s, cartelE)); }
      function marcador() {
        if (EQ) {
          const a = ptsEq(0), b = ptsEq(1), li = a > b ? 0 : b > a ? 1 : -1;
          if (li !== lid) { lid = li; fichas.forEach((f, e) => f.c.classList.toggle('pn-lider', e === li)); if (li >= 0 && P.some(p => p.hum && EQ[p.i] === li) && fase === 'juego') son.notas([784, 1047], .07, 'triangle', .06); }
          P.forEach((p, i) => { PV[i].cor.visible = EQ[i] === li && fase !== 'podio' && fase !== 'intro'; });
          fichas.forEach((f, e) => {
            const r = Math.round((e ? b : a) / NOK * 100); if (f.v !== r) { f.v = r; f.num.firstChild.nodeValue = r; }
            f.m.forEach((p, q) => { const w = Math.round(cnt[p.i] / NOK * 400) / 4; if (f.segs[q] && f.segs[q].w !== w) { f.segs[q].w = w; f.segs[q].style.width = w + '%'; } });
            if (f.hu) { const k = Math.round((1 - f.hu.cd / DASH_CD) * 20) / 20; if (f.k !== k) { f.k = k; f.rel.style.transform = 'scaleX(' + k + ')'; } }
          });
          return;
        }
        const li = lider();
        if (li !== lid) { lid = li; fichas.forEach((f, i) => f.c.classList.toggle('pn-lider', i === li)); if (li >= 0 && P[li].hum && fase === 'juego') son.notas([784, 1047], .07, 'triangle', .06); }   // un tintín cuando una persona pasa al primer lugar
        P.forEach((p, i) => { PV[i].cor.visible = i === li && fase !== 'podio' && fase !== 'intro'; });
        for (let i = 0; i < fichas.length; i++) {
          const f = fichas[i], pc = cnt[i] / NOK * 100, r = Math.round(pc), w = Math.round(pc * 4) / 4;
          if (f.v !== r) { f.v = r; f.num.firstChild.nodeValue = r; }
          if (f.w !== w) { f.w = w; f.seg.style.width = w + '%'; }
          const k = Math.round((1 - P[i].cd / DASH_CD) * 20) / 20; if (f.k !== k) { f.k = k; f.rel.style.transform = 'scaleX(' + k + ')'; }
        }
      }

      /* ---------- cámara ---------- */
      const m = { az: 0, el: .17, d: 30, x: 0, y: 2.6, z: -2.5 }, co = Object.assign({}, m), JG = { d: 26, x: 0, y: 0, z: 0, az: 0, el: EL }, JR = { d: 26, x: 0, y: 0, z: 0, az: 0, el: ER };
      let tEnc = 0;
      // Lo más cerca posible con toda la cuadrícula (y las etiquetas de la fila de atrás) en la zona libre: debajo del marcador y
      // fuera de los botones. En celular parado la cuadrícula se ve de costado y más desde arriba: lo largo va hacia arriba.
      function encuadra(el, out) {
        const par = MINI.forma(W, Hh) < .4, pts = [[0, 0, HZ + 1.2]];
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push([sx * (HX + .5), sz < 0 ? .35 : 0, sz * (HZ + .5)], [sx * (HX - .3), 2.6, sz * (HZ - .3)]);
        const mg = conDom ? MINI.margenes(X.dom, { hud: '.pn-hud', tactil: X.ent.humanos }) : { arr: 8, aba: 8, izq: 6, der: 6 };
        Object.assign(out, MINI.encuadre(cam, pts, { az: par ? PI / 2 : 0, el: par ? el + .17 : el, W, H: Hh, margen: mg })); azCam = JG.az;
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .5; cam.position.y += (Math.random() - .5) * sac * .5; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      function camara(dt) {
        if (fase === 'podio') return;
        let vel = 2.6;
        tEnc -= dt; if (tEnc <= 0) { tEnc = .5; encuadra(EL, JG); encuadra(ER, JR); }
        if (fase === 'intro') { const an = Math.min(1, cam.aspect / 1.6); m.az = JG.az + Math.sin(tv * .17 - .6) * .4; m.el = .2; m.d = Math.min((HX * 2.3 + 6) / an, JG.d * 1.15); m.x = 0; m.y = 2.4; m.z = -3; vel = 5; }
        else {
          m.az = JG.az; m.el = JG.el; m.d = JG.d; m.x = JG.x; m.y = JG.y; m.z = JG.z;
          if (uno && (fase === 'juego' || fase === 'cuenta')) { m.x = JG.x + uno.x * .1; m.z = JG.z + uno.z * .07; }
          if (fase === 'remate' && tRem > .5) { m.az = JR.az; m.el = JR.el; m.d = JR.d; m.x = JR.x; m.y = JR.y; m.z = JR.z; vel = 2; }
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (m.el - co.el) * k; co.d += (m.d - co.d) * k; co.x += (m.x - co.x) * k; co.y += (m.y - co.y) * k; co.z += (m.z - co.z) * k; co.az += angdif(co.az, m.az) * k;
        pose();
      }

      /* ---------- música: una cumbia sencilla que se acelera en los últimos 10 segundos ---------- */
      const ACO = [[261.6, 329.6, 392], [349.2, 440, 523.3], [392, 493.9, 587.3], [349.2, 440, 523.3]], BAJ = [130.8, 174.6, 196, 174.6], MEL = [523.3, 587.3, 659.3, 784, 880, 1046.5];
      function musica(dt) {
        if (fase !== 'juego') return; tComp -= dt; if (tComp > 0) return; if (tComp < -.5) tComp = 0;
        tComp += fiebre ? .128 : .17; const k = comp++, sub = k % 4, ac = (k >> 3) % 4, tr = fiebre ? 1.1225 : 1;
        if (sub === 0) son.tono(BAJ[ac] * tr, BAJ[ac] * tr, .17, 'triangle', .06);
        else if (sub === 2) son.tono(BAJ[ac] * 1.5 * tr, BAJ[ac] * 1.5 * tr, .12, 'triangle', .045);
        son.ruido(sub === 0 ? .11 : .035, 5600, 4200, sub === 0 ? .014 : .01, 3);
        if (sub === 1 || sub === 3) for (const f of ACO[ac]) son.tono(f * tr, f * tr, .07, 'triangle', .011);
        if (k % 8 === 6 || (fiebre && k % 4 === 2)) { const f = MEL[(k * 7 + (k >> 3)) % 6] * tr; son.tono(f, f, .1, 'square', .013); }
      }

      /* ---------- cada cuadro ---------- */
      const CONF1 = { n: 3, col: ['#ffffff', '#ffffff', '#ffd23f', '#ffffff'], vel: 1.4, arriba: 0, tam: .13, vida: 3.2, g: 4, plano: true, rx: 2 }, CONF2 = { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true };
      const GOTA = { n: 1, col: ['#bfe9f7', '#ffffff'], vel: .9, arriba: 2.4, tam: .07, vida: .7, g: 9 }, PINT = { n: 1, col: ['#ffffff'], vel: 1.4, arriba: 2, tam: .085, vida: .38, g: 10 }, POLVO = { n: 1, col: ['#ffffff'], vel: .9, arriba: 1.2, tam: .14, vida: .3, g: 3 };
      function cuadro(dt) {
        const jg = fase === 'juego', ex = jg ? acum : 0, enCancha = jg || fase === 'remate' || fase === 'cuenta';
        mDec.uniforms.t.value = tv; sac = Math.max(0, sac - dt * 3); nd = 0;
        picado(); animaPerros(dt); globero.rotation.z = Math.sin(tv * 1.1) * .03; globero.rotation.x = Math.sin(tv * .9) * .025;
        tAgua -= dt; if (tAgua <= 0 && fase !== 'podio') { tAgua = .045; const a = Math.random() * TAU; GOTA.dx = Math.sin(a) * .9; GOTA.dz = Math.cos(a) * .9; ch.emite(Math.sin(a) * .2, 2.2, Math.cos(a) * .2, GOTA); GOTA.dx = GOTA.dz = 0; }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        baldosas();

        // objetos y sus globos
        for (const it of IT) {
          const sl = it.vis; if (!sl) continue; const s = it.s + ex, u = Math.min(1, s / CAE), e = 1 - Math.pow(1 - u, 3);
          if (u >= 1 && !sl.llego) { sl.llego = true; son.tono(190, 110, .12, 'sine', .06); POLVO.col[0] = '#ffffff'; for (let q = 0; q < 6; q++) ch.emite(it.x, .25, it.z, POLVO); onda(it.x, it.z, 1.1, '#ffffff', .3); }
          const tl = s - CAE, bote = tl > 0 ? Math.exp(-tl * 6) * Math.sin(tl * 16) * .25 : 0, y = TOP + YO[it.tipo] + 9.5 * (1 - e) + Math.sin(tv * 3 + it.id) * .06 * u;
          sl.g.position.set(it.x, y, it.z); sl.mo.rotation.set(it.tipo === RODILLO ? .3 : 0, tv * 1.7 + it.id, 0); sl.mo.scale.set(1.3 * (1 + bote * .6), 1.3 * (1 - bote), 1.3 * (1 + bote * .6));
          sl.mg.position.set(Math.sin(tv * 1.3 + it.id) * .1, MGY[it.tipo] + Math.sin(tv * 2.1 + it.id) * .07, 0); sl.mg.rotation.z = Math.sin(tv * 1.6 + it.id) * .1;
          if (u < 1) { marca(it.x, it.z, .95, 0, u, Math.min(1, s * 4), CO[it.tipo]); marca(it.x, it.z, .5 + .4 * u, 4, u, 1, CN, TOP + .025); } else { marca(it.x, it.z, 1, 1, 0, 1, CO[it.tipo], YD, it.id); marca(it.x, it.z, .45, 4, 1, 1, CN, TOP + .025); }
        }
        for (const pl of POOL) for (const sl of pl) if (sl.uso === 2) {   // globos que ya soltaron su objeto: se van al cielo
          sl.t += dt; if (sl.t > 3.2) { sl.uso = 0; sl.g.visible = false; continue; }
          sl.g.position.y += (1.6 + sl.t * 2.4) * dt; sl.g.position.x += sl.vx * dt; sl.g.position.z += sl.vz * dt; sl.mg.rotation.z = Math.sin(tv * 3 + sl.t) * .2; sl.mg.scale.setScalar(sl.t > 2.6 ? Math.max(.01, (3.2 - sl.t) / .6) : 1);
        }

        // las olas del balde
        for (const sl of OV) {
          if (!sl.uso && sl.fin <= 0) continue;
          if (sl.uso) {
            const o = sl.o, s = Math.min(o.L, o.s + (jg ? BALDE_V * ex : 0)), x = o.x + o.dx * s, z = o.z + o.dz * s, ry = Math.atan2(o.dx, o.dz), pu = .5 + .5 * Math.sin(tv * 30);
            sl.m.position.set(x, TOP + .03, z); sl.m.rotation.set(0, ry, 0); sl.m.scale.set(.62 + pu * .08, .2 + pu * .05, .78);
            sl.bx = x + o.dx * .4; sl.by = 1.1 + Math.sin(s * 1.4) * .2; sl.bz = z + o.dz * .4; sl.giro += dt * 13; sl.b.position.set(sl.bx, sl.by, sl.bz); sl.b.rotation.set(sl.giro, ry, .3);
            PINT.col[0] = TINTA[o.p.i]; PINT.dx = o.dx * 2; PINT.dz = o.dz * 2; ch.emite(x, .35, z, PINT); ch.emite(sl.bx, sl.by, sl.bz, PINT); PINT.dx = PINT.dz = 0;
          } else {   // el balde rebota contra la pared y se cae
            sl.fin -= dt; sl.vy -= 22 * dt; sl.bx += sl.vx * dt; sl.by = Math.max(TOP, sl.by + sl.vy * dt); sl.bz += sl.vz * dt; sl.giro += dt * 9;
            sl.b.position.set(sl.bx, sl.by, sl.bz); sl.b.rotation.x = sl.giro; sl.b.scale.setScalar(Math.min(1, sl.fin / .25)); if (sl.fin <= 0) sl.b.visible = false;
          }
        }

        // muñecos
        for (let i = 0; i < n; i++) {
          const p = P[i], o = PV[i], x = p.x + p.vx * ex, z = p.z + p.vz * ex, sp = Math.hypot(p.vx, p.vz);
          o.vy -= 26 * dt; o.y = Math.max(0, o.y + o.vy * dt); if (o.y === 0) o.vy = 0;
          o.g.position.set(x, TOP + o.y, z);
          const hacia = p.giro > 0 ? o.yaw : p.dash > 0 ? p.mira : sp > .9 ? Math.atan2(p.vx, p.vz) : jg ? p.mira : o.yaw;
          o.yaw += angdif(o.yaw, hacia) * Math.min(1, dt * (p.dash > 0 ? 30 : 14));
          if (p.giro > 0) o.spin += dt * 19 * Math.min(1, p.giro / GIRO * 1.5); else o.spin += angdif(o.spin % TAU, 0) * Math.min(1, dt * 10);
          o.giro.rotation.y = o.yaw + o.spin;
          o.vs += (-210 * o.s - 15 * o.vs) * dt; o.s = clamp(o.s + o.vs * dt, -.42, .42); o.porta.scale.set(1 - o.s * .55, 1 + o.s, 1 - o.s * .55);
          let modo = false, cara = 'feliz', inc = 0;
          if (p.giro > 0) { modo = 'cae'; cara = 'wow'; }
          else if (p.trop > 0) { modo = 'cae'; cara = 'wow'; inc = -.2; }
          else if (p.dash > 0) { modo = 'empuja'; cara = 'enojo'; inc = .2; }
          else if (fase === 'remate') { if (tRem > .8) { modo = p === ganador ? 'festeja' : orden && orden[n - 1] === p.i && n > 2 ? 'triste' : false; cara = p === ganador ? 'risa' : modo === 'triste' ? 'triste' : 'normal'; } }
          else if (sp > 3.4) { modo = 'corre'; cara = p.rod > 0 || o.robo > 0 ? 'risa' : 'feliz'; } else if (sp > .5) modo = true;
          o.fig.anim(tv + i * .37, modo); gesto(o, cara);
          o.porta.rotation.x += (inc - o.porta.rotation.x) * Math.min(1, dt * 14);
          o.robo = Math.max(0, o.robo - dt);
          const conB = o.bEst === 0 && p.giro <= 0 && !(fase === 'remate' && p === ganador && tRem > .8), rod = p.rod > 0 && fase === 'juego';
          if (conB) { const f = o.fig.fig; if (f && f.arms) { const ax = p.dash > 0 ? -1.4 : -.95 + Math.sin(tv * 11 + i) * (sp > .9 ? .08 : 0); f.arms[0].rotation.x = ax; f.arms[1].rotation.x = ax; f.arms[0].rotation.z = -.2; f.arms[1].rotation.z = .2; } }
          o.mar.visible = p.giro > 0; if (o.mar.visible) { o.mar.rotation.y = tv * 6.5; o.mar.children.forEach((e, q) => { e.rotation.y = -tv * 6.5; e.position.y = Math.sin(tv * 8 + q * 2) * .06; }); }
          o.g.visible = !(p.inv > 0 && p.giro <= 0 && jg) || Math.sin(tv * 40) > -.3;
          // la brocha: en las manos, volando o tirada en el piso
          enManos(p, o, rod, x, z);
          const herr = rod && o.bEst === 0 ? o.ro : o.br; o.br.visible = herr === o.br && o.g.visible; o.ro.visible = herr === o.ro && o.g.visible;
          if (o.bEst === 0) { herr.position.set(o.hx, o.hy, o.hz); herr.rotation.set(o.hrx, o.hry, 0); if (herr === o.ro) o.rol.rotation.x += sp * dt / .2; }
          else if (o.bEst === 1) {
            o.br.visible = true;
            if (o.by > TOP + .05 || o.bvy > 0) { o.bvy -= 20 * dt; o.bx += o.bvx * dt; o.by = Math.max(TOP + .05, o.by + o.bvy * dt); o.bz += o.bvz * dt; o.brx += dt * 15; if (o.by <= TOP + .05 && o.bvy < 0) { o.bvy = 0; POLVO.col[0] = TINTA[p.i]; for (let q = 0; q < 4; q++) ch.emite(o.bx, .25, o.bz, POLVO); } }
            else o.brx += angdif(o.brx % TAU, -PI / 2 + .12) * Math.min(1, dt * 12);
            o.br.position.set(o.bx, o.by, o.bz); o.br.rotation.set(o.brx, o.bry, 0);
            if (p.sinB <= 0) { o.bEst = 2; o.bt = 0; }
          } else {
            o.br.visible = true; o.bt = Math.min(1, o.bt + dt / .2); const k = o.bt * o.bt * (3 - 2 * o.bt);
            o.br.position.set(o.bx + (o.hx - o.bx) * k, o.by + (o.hy - o.by) * k + Math.sin(k * PI) * 1.1, o.bz + (o.hz - o.bz) * k); o.br.rotation.set(o.brx + angdif(o.brx, o.hrx) * k, o.bry + angdif(o.bry, o.hry) * k, 0);
            if (o.bt >= 1) o.bEst = 0;
          }
          // chispas de pintura al correr y el sonidito de pintar
          if (p.dash > 0 && Math.random() < .9) { PINT.col[0] = TINTA[p.i]; ch.emite(o.hx, .3, o.hz, PINT); }
          if (o.acum > 0) {
            if (Math.random() < Math.min(.85, o.acum * .3)) { PINT.col[0] = TINTA[p.i]; ch.emite(o.hx, .26, o.hz, PINT); }
            o.tS -= dt; if (p.hum && o.tS <= 0) { o.tS = .13; const f = (o.robo > 0 ? 430 : 300) + Math.random() * 90; son.tono(f, f * .55, .06, 'sine', .035); son.ruido(.045, 1500, 700, .016, 1.2); }
            o.acum = 0;
          }
          if (enCancha) { marca(x, z, .82, 5, jg || fase === 'cuenta' ? 1 - p.cd / DASH_CD : 1, 1, o.cc, YD + .005); if (rod) marca(x, z, .98, 8, p.rod / ROD_T, 1, o.cc, YD + .008); marca(x, z, .55, 4, 1, 1, CN, TOP + .025); }
          const q = MINI.aPantalla(x, TOP + o.y + o.alto + .42 + (o.cor.visible ? .22 : 0), z, cam, W, Hh); pon(i, q[0], hudAb ? Math.max(q[1], hudAb + 28) : q[1], enCancha && q[2]);   // que el nombre no se esconda bajo el marcador
        }
        // ondas, manchas y letreros
        for (const o of ondas) if (o.v > 0) { o.v -= dt; if (o.v > 0) marca(o.x, o.z, o.s, 6, 1 - o.v / o.d, 1, o.c, YD + .01); }
        for (const o of manchas) if (o.v > 0) { o.v -= dt; if (o.v > 0) marca(o.x, o.z, o.s, 7, 1 - o.v / o.d, 1, o.c, YD + .003, o.w); }
        dec.count = nd; dec.instanceMatrix.needsUpdate = true; aD.needsUpdate = true; aC.needsUpdate = true;
        for (const f of flot) if (f.v > 0) {
          f.v -= dt; if (f.v <= 0) { f.sp.visible = false; continue; }
          const k = 1 - f.v, e = (k < .14 ? .4 + k / .14 * .85 : 1.25 - Math.min(1, (k - .14) / .2) * .25) * f.s;
          f.sp.position.set(f.x, f.y + k * (2 - k) * 1.1, f.z); f.sp.scale.set(1.5 * e, .875 * e, 1); f.sp.material.opacity = Math.min(1, f.v * 4);
        }
        if (conDom && fase !== 'intro') marcador();
        // el final: el color que ganó salta en una ola y llueve confeti
        if (fase === 'remate' && ganador) {
          if (!dijo && tRem > 1.3) {
            dijo = true; if (EQ) { const m = P.filter(p => EQ[p.i] === EQ[ganador.i]); ui.aviso('¡' + m.map(p => p.j.n).join(' y ') + ' pintaron más!', TINTA[ganador.i], 2600); } else ui.aviso('¡' + ganador.j.n + ' pintó más!', ganador.j.col, 2600); son.notas([523, 659, 784, 1047], .1, 'triangle', .13);
            for (let k = 0; k < NT; k++) if (own[k] >= 0 && amigo(own[k], ganador.i)) V.pinta(k, Math.hypot(TXs[k % NX] - ganador.x, TZs[(k / NX) | 0] - ganador.z) * .045);
          }
          if (tRem > 1.3) { tConf -= dt; if (tConf <= 0) { tConf = .07; CONF1.col[0] = CONF1.col[3] = TINTA[ganador.i]; ch.emite((Math.random() * 2 - 1) * HX, 7, (Math.random() * 2 - 1) * HZ, CONF1); } }
        }
        // reloj
        if (jg && relojN) { const s = Math.max(0, Math.ceil(DUR - t)); if (s !== ultSeg) { ultSeg = s; relojN.textContent = s; if (s <= 3 && s > 0) son.tono(880, 880, .11, 'square', .06); } }
        musica(dt); ch.tick(dt); camara(dt);
      }

      /* ---------- el final: cada quien sobre su bote de pintura ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); pod.g.position.set(0, 0, HZ + 2.3);
        if (hud) hud.hidden = true; hudAb = 0; if (brillo) brillo.classList.remove('pn-on'); if (cartelE) { cartelE.remove(); cartelE = null; }
        P.forEach((p, i) => { pon(i, 0, 0, false); const o = PV[i]; o.g.visible = false; o.cor.visible = false; o.mar.visible = false; o.br.visible = o.ro.visible = false; });
        for (const pl of POOL) for (const sl of pl) { sl.g.visible = false; sl.uso = 0; } for (const sl of OV) { sl.m.visible = sl.b.visible = false; sl.uso = false; sl.fin = 0; } dec.count = 0;
        for (const f of flot) { f.sp.visible = false; f.v = 0; }
        const xs = [[-1.4, 1.4], [0, -2.7, 2.7], [-1.35, -4.05, 1.35, 4.05]][ord.length - 2] || [0], hs = [1.5, 1.08, .78, .58];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.4;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = hs[k], c = jug[pi].col, pf = [[0, 0], [.9, 0], [.94, .04], [.94, h - .1], [.99, h - .06], [.99, h], [.86, h], [.86, h - .04], [0, h - .04]];
          const lata = new T.Mesh(new T.LatheGeometry(pf.map(q => new T.Vector2(q[0], q[1])), 30), new T.MeshStandardMaterial({ color: c, roughness: .32, envMapIntensity: .7 })); lata.position.set(x, 0, 0); lata.castShadow = lata.receiveShadow = true; pod.g.add(lata);
          const banda = new T.Mesh(new T.CylinderGeometry(.955, .955, h * .38, 30, 1, true), new T.MeshStandardMaterial({ color: k ? '#fffaf2' : '#ffd23f', roughness: .4, metalness: k ? 0 : .5, envMapIntensity: .9, emissive: k ? '#000000' : '#8a4e00', emissiveIntensity: .3 })); banda.position.set(x, h * .45, 0); pod.g.add(banda);
          for (let q = 0; q < 5; q++) { const a = q / 5 * TAU + k, l = .12 + (q * 37 % 5) * .05, d = new T.Mesh(new T.CapsuleGeometry(.05, l, 3, 6), lata.material); d.position.set(x + Math.sin(a) * .95, h - l / 2 - .04, Math.cos(a) * .95); pod.g.add(d); }
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.25); o.fig.position.set(x, h - .04, .05); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        perros.forEach((d, q) => { d.g.position.set((q ? 1 : -1) * (pod.ancho + .35), 0, HZ + 2.5); d.g.rotation.y = (q ? -1 : 1) * .5; });
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; co.el = -.03; co.z = HZ + 2.3; co.y = 2.75; sac = 0; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) { const fr = Math.min(.46, (pod.items.length * 48 + 174) / Hh); co.x = 0; co.d = Math.max(10.5, (pod.ancho + .5) / (tf * asp)); co.y = Math.max(.5, co.d * tf * (.9 - 2 * fr)); co.el = Math.asin(clamp((2.6 - co.y) / co.d, -.2, .4)); pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(10.5, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 2.75; co.el = -.03; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 15, 8.5, HZ + 2.3 + (Math.random() - .5) * 4, CONF2); }
        for (const it of pod.items) {
          const o = it.o;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else { o.fig.anim(tv + it.k, false); gesto(o, it.k === 1 ? 'feliz' : 'normal'); const f = o.fig.fig; if (it.k === 1 && f && f.arms) f.arms[0].rotation.z = 2.4 + .2 * Math.sin(tv * 9); }
        }
        encPodio();
      }

      const suelta = sl => { sl.uso = 2; sl.t = 0; sl.mo.visible = false; const a = Math.random() * TAU; sl.vx = Math.sin(a) * .6; sl.vz = Math.cos(a) * .6 - .3; };
      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); mideHud(); encuadra(EL, JG); encuadra(ER, JR); if (fase !== 'intro' && fase !== 'podio') { Object.assign(co, { az: JG.az, el: JG.el, d: JG.d, x: JG.x, y: JG.y, z: JG.z }); pose(); } else if (fase === 'intro') { camara(0); Object.assign(co, m); pose(); } else if (pod) encPodio(); },
        muestraHud() { if (hud) { hud.hidden = false; mideHud(); } },
        pinta(k, dem) { aT0[k] = tv + dem; if (!enAct[k]) { enAct[k] = 1; act[nAct++] = k; } },
        pintando(p, nv) { const o = PV[p.i]; o.acum += nv; if (p.e.robo !== o.rb) { o.rb = p.e.robo; o.robo = .25; } },
        arranca() { for (const p of P) { const o = PV[p.i]; mancha(p.x, p.z, 1.9, o.cc, .6); onda(p.x, p.z, 2, TINTA[p.i], .5); ch.emite(p.x, .4, p.z, { n: 14, col: [TINTA[p.i], '#ffffff'], vel: 3, arriba: 3, tam: .13, vida: .5 }); o.vs += 3; } son.ruido(.22, 1800, 500, .12, .9); son.tono(220, 90, .2, 'sine', .12); },
        objSale(it) {
          const sl = libre(it.tipo); sl.uso = 1; sl.it = it; sl.llego = false; sl.g.visible = true; sl.mo.visible = true; sl.mg.scale.setScalar(1); it.vis = sl;
          son.tono(1500, 760, .55, 'sine', .028); son.tono(1850, 930, .55, 'sine', .016, .03);
        },
        objCoge(p, it) {
          const sl = it.vis; if (sl) suelta(sl);
          ch.emite(it.x, .8, it.z, { n: 16, col: ['#ffffff', COLOBJ[it.tipo], '#fff6c2'], vel: 2.6, arriba: 3, tam: .12, vida: .45 });
          if (p.hum) ui.aviso(it.tipo === BOMBA ? '¡Bomba de pintura!' : it.tipo === RODILLO ? '¡Rodillo gigante!' : '¡Baldazo!', p.j.col, 1100);
        },
        bomba(p, it, k) {
          const c = PC[p.i]; sac = Math.max(sac, .8);
          ch.emite(it.x, .6, it.z, { n: 48, col: [TINTA[p.i], TINTA[p.i], '#ffffff'], vel: 6.5, arriba: 5, tam: .17, vida: .8 }); ch.emite(it.x, 1, it.z, { n: 18, col: [TINTA[p.i], '#ffffff'], vel: 2.6, arriba: 6, tam: .22, vida: .9 });
          mancha(it.x, it.z, BOMBA_R + .5, c, .9); for (let q = 0; q < 5; q++) { const a = q / 5 * TAU + Math.random(), r = 1.6 + Math.random() * 1.1; mancha(it.x + Math.sin(a) * r, it.z + Math.cos(a) * r, .6 + Math.random() * .4, c, .8); }
          onda(it.x, it.z, BOMBA_R + 1.6, TINTA[p.i], .55); onda(it.x, it.z, BOMBA_R + .4, '#ffffff', .4);
          son.ruido(.35, 700, 140, .24, .6); son.tono(150, 48, .38, 'sine', .25); son.ruido(.24, 2600, 700, .12, 1); flota(p, k);
        },
        rodillo(p) { const o = PV[p.i]; o.vs += 3.5; son.notas([523, 659, 784, 1047, 1319], .055, 'triangle', .1); ch.emite(p.x, 1, p.z, { n: 20, col: ['#ffd23f', '#ffffff', TINTA[p.i]], vel: 3, arriba: 3, tam: .12, vida: .55 }); onda(p.x, p.z, 2.4, '#ffd23f', .45); },
        balde(o) {
          const sl = OV.find(q => !q.uso && q.fin <= 0) || OV[0]; sl.uso = true; sl.o = o; sl.fin = 0; sl.m.material.color.copy(PC[o.p.i]); sl.m.visible = true; sl.b.visible = true; sl.b.scale.setScalar(1); sl.giro = 0; o.vis = sl;
          mancha(o.x, o.z, 1.5, PC[o.p.i], .6); son.ruido(.5, 500, 2600, .12, .5); son.tono(190, 95, .25, 'sine', .1);
        },
        olaFin(o) {
          const sl = o.vis; if (sl) { sl.uso = false; sl.m.visible = false; sl.fin = .9; sl.vx = -o.dx * 2.4; sl.vz = -o.dz * 2.4; sl.vy = 6; }
          const x = o.x + o.dx * o.L, z = o.z + o.dz * o.L; mancha(x, z, 2, PC[o.p.i], .8); onda(x, z, 2.3, TINTA[o.p.i], .45); sac = Math.max(sac, .35);
          ch.emite(x, .6, z, { n: 26, col: [TINTA[o.p.i], '#ffffff'], vel: 4, arriba: 4.5, tam: .15, vida: .6 });
          son.tono(560, 500, .12, 'square', .05); son.tono(840, 760, .22, 'triangle', .06, .02); son.ruido(.14, 3000, 1200, .08, 1.5); flota(o.p, o.k);
        },
        salpica(q) { const o = PV[q.i]; o.vy = 2.6; o.s = -.2; ch.emite(q.x, 1, q.z, { n: 12, col: ['#ffffff', '#bfe9f7'], vel: 2.4, arriba: 2.6, tam: .12, vida: .45 }); son.ruido(.16, 1900, 600, .1, 1); if (q.hum) ui.aviso('¡Te salpicaron!', q.j.col, 1000); },
        brochazo(p) {
          const o = PV[p.i]; o.vs -= 3; son.ruido(.2, 600, 3000, p.hum ? .1 : .05, .7); son.tono(260, 520, .12, 'triangle', p.hum ? .05 : .025);
          ch.emite(p.x, .35, p.z, { n: 8, col: [TINTA[p.i], '#ffffff'], vel: 2.4, arriba: 1.6, tam: .15, vida: .38, g: 6 }); onda(p.x, p.z, 1.4, TINTA[p.i], .32); mancha(p.x + p.dx * .8, p.z + p.dz * .8, 1.25, PC[p.i], .5);
        },
        golpe(A, B, k, nx, nz) {
          const o = PV[B.i]; o.s = -.3; o.vy = 3.6; sac = Math.max(sac, .45);
          o.bEst = 1; o.bx = o.hx; o.by = o.hy + .3; o.bz = o.hz; o.bvx = nx * 2.4 + (Math.random() - .5) * 1.5; o.bvy = 7; o.bvz = nz * 2.4 + (Math.random() - .5) * 1.5; o.brx = o.hrx; o.bry = o.hry;
          ch.emite((A.x + B.x) / 2, 1.1, (A.z + B.z) / 2, { n: 16, col: ['#ffffff', '#ffe27a', TINTA[A.i], TINTA[B.i]], vel: 3.8, arriba: 3, tam: .13, vida: .45 });
          mancha(B.x, B.z, 1.6, PC[A.i], .7); onda(B.x, B.z, 1.8, TINTA[A.i], .4);
          son.tono(250, 90, .15, 'sine', .17); son.ruido(.1, 2200, 700, .1, 1.2); son.tono(900, 280, .5, 'triangle', .045, .06);
          flota(A, k); if (B.hum) ui.aviso('¡Se te cayó la brocha!', B.j.col, 1200);
        },
        choque(A, B) { ch.emite((A.x + B.x) / 2, 1.1, (A.z + B.z) / 2, { n: 14, col: ['#ffffff', '#ffe27a'], vel: 4, arriba: 3, tam: .12, vida: .4 }); son.tono(320, 320, .07, 'square', .07); son.ruido(.1, 3000, 1200, .1, 1.5); sac = Math.max(sac, .45); PV[A.i].s = PV[B.i].s = -.2; },
        fiebre() { cartel('¡Últimos|10 segundos!', 'pn-rosa'); if (reloj) reloj.classList.add('pn-ult'); if (brillo) brillo.classList.add('pn-on'); son.notas([784, 988, 784, 988, 1175], .085, 'square', .05); },
        tiempo() {
          cartel('¡Tiempo!'); if (reloj) { reloj.classList.remove('pn-ult'); relojN.textContent = '0'; } if (brillo) brillo.classList.remove('pn-on');
          son.tono(1500, 1500, .55, 'square', .06); son.tono(1130, 1130, .55, 'square', .05); son.ruido(.5, 3200, 3000, .05, 6);
          for (const it of IT) if (it.vis) suelta(it.vis);
          for (const sl of OV) if (sl.uso) { sl.uso = false; sl.m.visible = false; sl.fin = .5; sl.vx = sl.vz = 0; sl.vy = 3; }
          dijo = false;
        },
        cierra() {
          ch.cierra(); texs.forEach(x => x.dispose()); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose()); esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc);
          if (conDom) { [hud, brillo, cartelE].forEach(e => e && e.remove()); X.dom.classList.remove('pn-raiz'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) {
        X.ui.intro({ titulo: 'Pinta la Plaza', regla: EQ ? 'Dos contra dos: tu equipo pinta de azul o de rojo. Pinta lo del otro equipo, no lo de tu compañero. Gana el equipo con más baldosas.' : 'Pinta con tu color las baldosas que pisas, también las de los demás. Al final gana quien tenga más.', accion: 'brochazo', pista: 'El brochazo te lanza y pinta más ancho; si chocas a alguien, gira y se le cae la brocha. Los globos traen objetos.', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (rg) {
          const ley = MINI.el('div', 'pn-ley'); rg.after(ley);
          [['brocha', 'Brochazo', 'pinta ancho y tumba'], ['bomba', 'Bomba', 'un círculo grande'], ['rodillo', 'Rodillo', 'el triple de ancho'], ['balde', 'Balde', 'una línea hasta la pared']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) V.cierra(); },
      dev: {
        P, IT, own, cnt, cam, NOK, NIV, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get fiebre() { return fiebre; },
        get pausa() { return pausa; }, set pausa(v) { pausa = !!v; }, get marca() { return P.map(p => cnt[p.i]); }, get pct() { return P.map(p => +(cnt[p.i] / NOK * 100).toFixed(1)); },
        objeto(tipo, x, z) { const it = { id: ++nid, tipo, x, z, s: 0, vis: null }; IT.push(it); if (V) V.objSale(it); return it; }, salta(s) { t = clamp(s, 0, DUR - .05); }
      }
    };
  }
})();
