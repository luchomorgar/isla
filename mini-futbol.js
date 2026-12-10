'use strict';
/* Minijuego "Golazo Gigante".
   Fútbol de 2 contra 2 con una pelota enorme (más alta que los muñecos), en una cancha inflable en medio de un parque: paredes de
   tubos inflables (la pelota nunca se sale y rebota en ellas), una tribuna de juguete con su porra y dos arcos inflables con red.
   Controles: la palanca o las teclas mueven; el botón da una carrerita corta que patea fuerte la pelota y empuja a los rivales.
   La pelota pesa: caminando la empujas; con la carrerita sale disparada hacia donde miras.
   Gana el equipo con más goles en 55 segundos (50 si son menos de 4). Si empatan, gol de oro (20 segundos como mucho); si nadie mete, gana el equipo
   que tocó más la pelota. Cada gol trae confeti, la porra, la repetición en cámara lenta (solo los primeros goles,
   para que no se alargue) y saque desde el centro (saca quien recibió el gol).
   Equipos: X.equipo (0 azul, defiende el arco de la izquierda; 1 rojo, el de la derecha). En "libre": con 4 jugadores 0 y 1 contra 2 y 3,
   con 2 es uno contra uno y con 3 es 2 contra 1 (el que va solo corre un poco más, recarga antes y patea más fuerte).
   Las máquinas juegan en equipo: una va por la pelota y la otra se queda atrás cuidando el arco; se pasan la pelota a veces.
   Si la pelota se atora contra una pared, el tubo inflable la escupe hacia el centro; si se queda quieta mucho rato, da un brinco. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const sst = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  /* ---------- la cancha (x a lo largo, de arco a arco; z a lo ancho) ---------- */
  const XL = 9.6, ZW = 6, RC = 3;              // media cancha hasta la línea de gol, media anchura, radio de las esquinas redondas
  const GW = 2.5, GD = 2.75, HB = 3.1, RP = .3; // media boca del arco, fondo del arco, alto del travesaño, grosor del poste
  /* ---------- la pelota ---------- */
  const RB = 1.15, MB = 2.4;                   // radio (es más alta que los muñecos) y peso comparado con un muñeco
  const B_FR = .34, B_DEC = .5, B_VMAX = 17, B_G = 24, E_PAR = .8, E_PAL = .7, E_JB = .28;   // roce, frenado, tope, gravedad, rebotes
  /* ---------- los jugadores ---------- */
  const RJ = .45, VMAX = 5.3, KC = 10, AMAX = 32;
  const DASH_V = 11.5, DASH_T = .2, DASH_CD = 1.05, M_DASH = 2.8;     // carrerita: velocidad, cuánto dura, recarga, cuánto pesa
  const KICK = 11.8, KICK_Y = 4.2, SHOVE = 7.5, STUN = .55;          // patada, brinco de la pelota, empujón y cuánto te atonta
  const SOLO = { vel: 1.3, cd: .48, pat: 1.3 };                      // ayuda del que juega solo contra dos
  /* ---------- tiempos ---------- */
  const T_JUEGO = 55, T_JUEGO2 = 50, T_ORO = 20, T_GOL = 4.5, T_GOL2 = 2.3;   // reloj (con 4 y con menos: con menos hay más goles), gol de oro como mucho, lo que tarda cada gol (con repetición y sin ella)
  const PASO = 1 / 120;
  // Máquinas: fácil, normal, difícil y "persona buena" (solo para medir el balance).
  //   reac = cada cuánto deciden · ruido = qué tan chueco apuntan · dash = ganas de patear con la carrerita · alcance = desde qué tan lejos patean
  //   rodea = se toman su tiempo para acomodarse detrás de la pelota (si no, la empujan de frente, que es más rápido) · disc = respetan su puesto · pase = ganas de pasarla
  //   empuja = ganas de empujar al rival que lleva la pelota · pred = se adelantan a donde va la pelota
  const NIV = [
    { vel: .84, reac: .36, ruido: .55, dash: .35, alcance: 1.1, rodea: .9, disc: .45, pase: .04, empuja: .1, pred: .25 },
    { vel: .94, reac: .22, ruido: .24, dash: .72, alcance: 1.55, rodea: .6, disc: .8, pase: .22, empuja: .28, pred: .6 },
    { vel: 1, reac: .13, ruido: .1, dash: .95, alcance: 1.85, rodea: .3, disc: .95, pase: .32, empuja: .42, pred: .9 },
    { vel: 1, reac: .17, ruido: .12, dash: .92, alcance: 1.75, rodea: .35, disc: .92, pase: .25, empuja: .35, pred: .85 }
  ];
  const EQC = MINI.EQUIPOS ? MINI.EQUIPOS.map(e => e.col) : ['#2f7de1', '#e5484d'], EQC2 = ['#1b4c9c', '#a3262a'], EQN = ['Azul', 'Rojo'];

  /* ---------- los bordes: una línea quebrada alrededor (la de la pelota rodea los arcos; la de los muñecos cierra en la línea de gol) ---------- */
  function contorno(conArco) {
    const pts = [], arco = (cx, cz, a0, a1) => { for (let k = 1; k <= 8; k++) { const a = a0 + (a1 - a0) * k / 8; pts.push([cx + RC * Math.cos(a), cz + RC * Math.sin(a)]); } };
    pts.push([XL, GW]); if (conArco) pts.push([XL + GD, GW], [XL + GD, -GW]); pts.push([XL, -GW], [XL, -(ZW - RC)]);
    arco(XL - RC, -(ZW - RC), 0, -PI / 2); pts.push([-(XL - RC), -ZW]); arco(-(XL - RC), -(ZW - RC), -PI / 2, -PI); pts.push([-XL, -GW]);
    if (conArco) pts.push([-XL - GD, -GW], [-XL - GD, GW]); pts.push([-XL, GW], [-XL, ZW - RC]);
    arco(-(XL - RC), ZW - RC, PI, PI / 2); pts.push([XL - RC, ZW]); arco(XL - RC, ZW - RC, PI / 2, 0);
    const segs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez); if (l < 1e-6) continue;
      let nx = -ez / l, nz = ex / l; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (nx * -mx + nz * -mz < 0) { nx = -nx; nz = -nz; }
      segs.push([a[0], a[1], b[0], b[1], nx, nz, i]);
    }
    return { pts, segs };
  }
  const CB = contorno(true), CJ = contorno(false), POSTES = [[XL, GW], [XL, -GW], [-XL, GW], [-XL, -GW]];
  // distancia con signo al rectángulo redondeado de la cancha (negativa adentro)
  function sdRR(x, z) { const qx = Math.abs(x) - (XL - RC), qz = Math.abs(z) - (ZW - RC); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - RC; }
  const GR = { x: 0, z: 0 };
  function grad(x, z) { const e = .02, gx = sdRR(x + e, z) - sdRR(x - e, z), gz = sdRR(x, z + e) - sdRR(x, z - e), l = Math.hypot(gx, gz) || 1; GR.x = gx / l; GR.z = gz / l; return GR; }
  // choca un círculo (o = { x, z, vx, vz }) contra los bordes; cb(golpe, x, z, nx, nz, poste)
  function pared(o, r, segs, e, cb) {
    for (const s of segs) {
      const ex = s[2] - s[0], ez = s[3] - s[1], l2 = ex * ex + ez * ez; let k = ((o.x - s[0]) * ex + (o.z - s[1]) * ez) / l2; k = k < 0 ? 0 : k > 1 ? 1 : k;
      const cx = s[0] + ex * k, cz = s[1] + ez * k, vx = o.x - cx, vz = o.z - cz, d = Math.hypot(vx, vz);
      let nx, nz, pen;
      if (k > 0 && k < 1 && vx * s[4] + vz * s[5] < 0) { nx = s[4]; nz = s[5]; pen = r + d; }
      else { if (d >= r) continue; if (d < 1e-6) { nx = s[4]; nz = s[5]; } else { nx = vx / d; nz = vz / d; } pen = r - d; }
      o.x += nx * pen; o.z += nz * pen;
      const vn = o.vx * nx + o.vz * nz; if (vn < 0) { o.vx -= (1 + e) * vn * nx; o.vz -= (1 + e) * vn * nz; if (cb) cb(-vn, cx, cz, nx, nz, false); }
    }
  }

  const SVG = {
    pelota: '<svg viewBox="0 0 48 40"><circle cx="24" cy="20" r="17" fill="#fbfbf7" stroke="#283245" stroke-width="2.4"/><path d="M24 12.5l6.6 4.8-2.5 7.8h-8.2l-2.5-7.8z" fill="#283245"/><path d="M24 12.5V3.2M30.6 17.3l8.6-3.4M28.1 25.1l5.6 7.4M19.9 25.1l-5.6 7.4M17.4 17.3l-8.6-3.4" stroke="#283245" stroke-width="2" fill="none"/></svg>',
    rayo: '<svg viewBox="0 0 48 40"><path d="M5 14h11M3 21h12M6 28h9" stroke="#ffb020" stroke-width="3.4" stroke-linecap="round"/><circle cx="31" cy="20" r="12" fill="#ffd23f" stroke="#a86d00" stroke-width="2.4"/><path d="M33 11l-6 10h5l-3 9 8-12h-5l3-7z" fill="#fff" stroke="#a86d00" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    arco: '<svg viewBox="0 0 48 40"><path d="M7 35V9h34v26" fill="none" stroke="#ef4438" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 13h26M11 19h26M11 25h26M11 31h26M16 12v22M24 12v22M32 12v22" stroke="#9aa3b2" stroke-width="1.4"/><path d="M3 37h42" stroke="#39a85a" stroke-width="3" stroke-linecap="round"/></svg>',
    oro: '<svg viewBox="0 0 48 40"><path d="M16 5h16v6a8 8 0 0 1-16 0z" fill="#ffd23f" stroke="#a86d00" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 7c-6 0-7 7 0 9M32 7c6 0 7 7 0 9" fill="none" stroke="#a86d00" stroke-width="2.4"/><path d="M24 19v8M17 34h14l-2-7H19z" fill="#ffd23f" stroke="#a86d00" stroke-width="2.4" stroke-linejoin="round"/></svg>'
  };
  const CSS = `
.fb-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 8px; animation: fb-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; pointer-events: none; }
.fb-eq { display: flex; align-items: center; gap: 7px; background: var(--e); color: #fff; border-radius: 99px; padding: 5px 7px 5px 12px; box-shadow: 0 3px 0 var(--e2), 0 8px 18px rgba(20, 40, 30, .28); }
.fb-e1 { flex-direction: row-reverse; padding: 5px 12px 5px 7px; }
.fb-nom { font: 600 16px/1 Fredoka, Nunito, sans-serif; letter-spacing: .02em; }
.fb-pts { display: flex; gap: 3px; }
.fb-pts i { display: block; width: 15px; height: 15px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 2px #fff, inset 0 -2px 0 rgba(0, 0, 0, .18); }
.fb-gol { display: grid; place-items: center; min-width: 38px; height: 34px; border-radius: 99px; background: #fff; color: #2a2a35; font: 600 25px/1 Fredoka, Nunito, sans-serif; box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .1); }
.fb-gol.fb-sube { animation: fb-late .6s cubic-bezier(.2, 1.6, .4, 1); }
.fb-reloj { display: grid; place-items: center; min-width: 64px; height: 38px; padding: 0 10px; border-radius: 99px; background: var(--pan, #fffaf2); color: #43342c; font: 600 21px/1 Fredoka, Nunito, sans-serif; box-shadow: 0 3px 0 var(--borde, #e2cfbf), 0 8px 18px rgba(20, 40, 30, .22); font-variant-numeric: tabular-nums; }
.fb-reloj.fb-poco { color: #e2361c; animation: fb-late .5s ease-in-out infinite; }
.fb-reloj.fb-oro { background: #ffd23f; color: #6b4600; box-shadow: 0 3px 0 #b88a00, 0 8px 18px rgba(120, 80, 0, .35); font-size: 15px; line-height: 1.05; text-align: center; padding: 0 12px; }
.fb-cartel { position: absolute; left: 50%; top: 30%; transform: translate(-50%, -50%); text-align: center; white-space: nowrap; animation: fb-cartel 2.3s both; pointer-events: none; }
.fb-cartel b { display: block; font: 600 clamp(48px, 13vh, 120px)/1 Fredoka, Nunito, sans-serif; color: var(--c, #ffd23f); -webkit-text-stroke: 11px var(--c2, #1d2b3a); paint-order: stroke fill; text-shadow: 0 9px 0 rgba(10, 20, 30, .28); letter-spacing: .02em; }
.fb-cartel span { display: inline-block; margin-top: 10px; font: 600 clamp(17px, 3.8vh, 28px)/1.1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c2, #1d2b3a); border-radius: 99px; padding: 7px 18px 9px; box-shadow: 0 4px 0 rgba(0, 0, 0, .25); }
.fb-repe { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .25s; }
.fb-repe.fb-on { opacity: 1; }
.fb-repe::before, .fb-repe::after { content: ''; position: absolute; left: 0; right: 0; height: 9%; background: #11161d; transition: transform .35s cubic-bezier(.3, .9, .3, 1); }
.fb-repe::before { top: 0; transform: translateY(-100%); } .fb-repe::after { bottom: 0; transform: translateY(100%); }
.fb-repe.fb-on::before, .fb-repe.fb-on::after { transform: none; }
.fb-repe b { position: absolute; left: max(14px, env(safe-area-inset-left, 0px)); top: max(calc(4.5% - 15px), env(safe-area-inset-top, 0px)); display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 14px 0 10px; border-radius: 99px; background: #fff; color: #11161d; font: 600 16px/1 Fredoka, Nunito, sans-serif; letter-spacing: .06em; }
.fb-repe b::before { content: ''; width: 11px; height: 11px; border-radius: 50%; background: #ef4438; animation: fb-parpa 1s steps(2) infinite; }
.fb-repe em { position: absolute; right: max(14px, env(safe-area-inset-right, 0px)); bottom: max(calc(4.5% - 11px), env(safe-area-inset-bottom, 0px)); font: 600 14px/22px Fredoka, Nunito, sans-serif; font-style: normal; color: rgba(255, 255, 255, .8); }
.fb-ley { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 640px; }
.fb-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px; box-shadow: 0 3px 0 var(--borde); }
.fb-ley svg { display: block; width: 46px; height: 38px; }
.fb-eqs { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 10px; margin: 0 auto 10px; }
.fb-eqs span { color: #fff; font-weight: 800; font-size: 15px; border-radius: 999px; padding: 4px 14px; box-shadow: 0 3px 0 rgba(0,0,0,.18); }
.fb-ley b { font-size: 15.5px; line-height: 1.15; }
.fb-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.fb-raiz .mn-aviso { top: max(70px, calc(env(safe-area-inset-top, 0px) + 62px)); }
.fb-raiz .mn-emb::before { content: 'Patea'; position: absolute; left: 50%; bottom: calc(100% + 22px); transform: translateX(-50%); font: 600 15px/1 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 4px rgba(20, 50, 30, .85); paint-order: stroke fill; white-space: nowrap; }
.fb-raiz .mn-emb::after { content: 'y empuja'; position: absolute; left: 50%; bottom: calc(100% + 5px); transform: translateX(-50%); font: 600 12.5px/1 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 3.5px rgba(20, 50, 30, .85); paint-order: stroke fill; white-space: nowrap; }
@keyframes fb-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes fb-late { 0%, 100% { transform: scale(1); } 40% { transform: scale(1.3); } }
@keyframes fb-parpa { 50% { opacity: .15; } }
@keyframes fb-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-8deg); animation-timing-function: cubic-bezier(.2, 1.5, .4, 1); } 14% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(3deg); } 22% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 72% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); animation-timing-function: ease-in; } 100% { opacity: 0; transform: translate(-50%, -50%) scale(1.25) rotate(-1deg); } }
@media (max-width: 900px) { .fb-nom { display: none; } .fb-eq { padding: 4px 5px 4px 8px; gap: 6px; } .fb-e1 { padding: 4px 8px 4px 5px; } }
@media (max-height: 520px) { .fb-hud { top: max(6px, env(safe-area-inset-top, 0px)); } .fb-gol { height: 28px; min-width: 32px; font-size: 21px; } .fb-reloj { height: 32px; min-width: 56px; font-size: 18px; } .fb-pts i { width: 13px; height: 13px; }
  .fb-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .fb-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .fb-ley svg { width: 32px; height: 27px; grid-row: 1 / 3; } .fb-ley b { font-size: 13.5px; } .fb-ley span { font-size: 11.5px; } .fb-raiz .mn-aviso { top: 50px; }
  .fb-cartel { top: 34%; } .fb-cartel b { font-size: clamp(40px, 15vh, 76px); -webkit-text-stroke-width: 8px; } .fb-cartel span { margin-top: 5px; font-size: 16px; padding: 5px 14px 7px; } .fb-repe b { height: 24px; font-size: 13px; top: max(4px, env(safe-area-inset-top, 0px)); } .fb-repe::before, .fb-repe::after { height: 11%; } }
@media (max-aspect-ratio: 5/4) { .fb-ley { grid-template-columns: repeat(2, 1fr); } .fb-cartel { top: 27%; } .fb-cartel b { font-size: clamp(44px, 15vw, 80px); } .fb-raiz .mn-aviso { top: max(66px, calc(env(safe-area-inset-top, 0px) + 58px)); } .fb-repe::before, .fb-repe::after { height: 6%; } .fb-repe b { top: max(calc(3% - 15px), env(safe-area-inset-top, 0px)); } }
@media (prefers-reduced-motion: reduce) { .fb-hud, .fb-reloj.fb-poco, .fb-gol.fb-sube { animation: none; } }
`;
  let hoja = null, usos = 0, lienzoBola = null;

  MINI.registra({ id: 'futbol', n: 'Golazo Gigante', d: 'Fútbol 2 contra 2 con una pelota gigante: empújala, patéala con tu carrerita y métela en el arco del otro equipo.', formatos: ['2v2'], crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, demo = X.demo, prac = !!X.practica;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(36, 16 / 9, .3, 900);

    /* ---------- equipos ---------- */
    let EQ = null;
    if (Array.isArray(X.equipo) && X.equipo.length === n && X.equipo.every(e => e === 0 || e === 1) && X.equipo.includes(0) && X.equipo.includes(1)) EQ = X.equipo.slice();
    else if (n >= 4) EQ = jug.map((j, i) => i < n / 2 ? 0 : 1);
    else if (n === 3) { const so = X.solo != null && X.solo >= 0 && X.solo < 3 ? X.solo : Math.floor(Math.random() * 3); EQ = jug.map((j, i) => i === so ? 0 : 1); }
    else EQ = [0, 1];
    const MIE = [0, 1].map(e => EQ.map((q, i) => q === e ? i : -1).filter(i => i >= 0)), SG = [1, -1];   // el azul ataca hacia +x
    const solo = MIE[0].length !== MIE[1].length ? (MIE[0].length < MIE[1].length ? 0 : 1) : -1;

    /* ---------- estado ---------- */
    const B = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ult: null, tUlt: -9, pegada: 0, quieto: 0, ue: [null, null], te: [-9, -9] };
    const P = jug.map((j, i) => ({
      j, i, e: EQ[i], s: SG[EQ[i]], x: 0, z: 0, vx: 0, vz: 0, mira: 0, cd: .3, emb: 0, atur: 0, patea: false, toques: 0, goles: 0, tToque: -9, toca: false, patadas: 0,
      hum: j.humano, auto: false, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), bo: EQ[i] === solo ? SOLO : { vel: 1, cd: 1, pat: 1 },
      ctl: { x: 0, z: 0, a: false, ap: false }, ia: { t: Math.random() * .2, rol: 'ata', ax: 0, az: 0, err: 0, rodea: true, dash: true, obj: null, tObj: 0, atasco: 0, desvio: 0, tDesvio: 0 }
    }));
    const marc = [0, 0], goles = [];
    const TJ = n >= 4 ? T_JUEGO : T_JUEGO2, N_REPE = n >= 4 ? 3 : 2;   // solo los primeros goles traen repetición: así la partida no se alarga
    let fase = pr || demo ? 'juego' : 'intro', t = 0, tv = 0, tTot = 0, acum = 0, lento = 1, alto = 0, tFase = 0, reloj = TJ, oro = false, tOro = T_ORO, hecho = false, orden = null, ganE = -1, motivo = '', finOk, V = null, podioYa = false, azCam = 0, ultGol = null;
    const fin = new Promise(r => { finOk = r; }), stats = { palos: 0, boings: 0, saltos: 0, pases: 0, autogoles: 0 };

    /* ---------- saque: la pelota al centro y cada quien a su lado (el que recibió el gol queda un poquito más cerca) ---------- */
    const spots = [];
    function colocar(saca) {
      B.x = 0; B.z = 0; B.y = 0; B.vx = B.vz = B.vy = 0; B.ult = null; B.tUlt = -9; B.pegada = 0; B.quieto = 0; B.ue = [null, null]; B.te = [-9, -9];
      spots.length = 0;
      for (const e of [0, 1]) {
        const m = MIE[e].slice().sort(() => Math.random() - .5);
        m.forEach((i, k) => {
          const p = P[i], ata = k === 0, xs = ata ? (e === saca ? -2.1 : -3) : -6.6, zs = ata ? 0 : (Math.random() < .5 ? -1.6 : 1.6);
          spots[i] = [xs * p.s, zs];
          p.ia.rol = ata ? 'ata' : 'def'; p.vx = p.vz = 0; p.emb = 0; p.atur = 0; p.patea = false; p.cd = .25; p.mira = p.s > 0 ? PI / 2 : -PI / 2; p.ia.t = Math.random() * .15; p.ia.obj = null;
        });
      }
    }
    function aSpots() { for (const p of P) { p.x = spots[p.i][0]; p.z = spots[p.i][1]; } }
    colocar(-1); aSpots();

    /* ---------- máquinas ---------- */
    const rnd = (a, b) => a + (b - a) * Math.random();
    // qué tan bien parado está q para ir por la pelota (menos es mejor)
    function costo(q) {
      const gx = q.s, rx = q.x - B.x, rz = q.z - B.z, al = rx * gx, d = Math.hypot(rx, rz);
      return d + (al > -RB * .3 ? 2.2 : 0) + (q.atur > 0 ? 2 : 0);
    }
    function rol(p, L) {
      const mates = MIE[p.e].filter(i => i !== p.i);
      if (!mates.length) return 'ata';
      const q = P[mates[0]], humQ = q.hum && !q.auto;
      const cp = costo(p) - (p.ia.rol === 'ata' ? 1.2 : 0), cq = costo(q) - (humQ ? 2.6 : q.ia.rol === 'ata' ? 1.2 : 0);
      let r = cp <= cq ? 'ata' : 'def';
      if (r === 'def' && Math.random() > L.disc && !humQ) r = 'ata';
      return r;
    }
    // ¿hay un rival en el camino de la pelota hacia (ax, az)?
    function tapado(p, ax, az, ancho) {
      const dx = ax - B.x, dz = az - B.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
      for (const q of P) { if (q.e === p.e) continue; const rx = q.x - B.x, rz = q.z - B.z, a = rx * ux + rz * uz, l = Math.abs(rx * -uz + rz * ux); if (a > 0 && a < Math.min(L, 6) && l < ancho) return true; }
      return false;
    }
    function decide(p, L) {
      const a = p.ia; a.t = L.reac * (.7 + .6 * Math.random());
      a.rol = rol(p, L); a.err = (Math.random() * 2 - 1) * L.ruido * .35; a.rodea = Math.random() < L.rodea; a.dash = Math.random() < L.dash;
      // a dónde patear: al arco, del lado contrario al que lo cuida (con un poco de error)
      const gx = p.s * (XL + 1.4); let kz = 0, kd = 1e9;
      for (const q of P) if (q.e !== p.e) { const d = Math.abs(q.x - p.s * XL); if (d < kd) { kd = d; kz = q.z; } }
      const lado = kd < 3.5 ? -Math.sign(kz || (Math.random() - .5)) : (Math.random() < .5 ? -1 : 1);
      a.ax = gx; a.az = clamp(lado * rnd(.4, 1.3) + (Math.random() * 2 - 1) * L.ruido * 2.2, -GW + .5, GW - .5);
      // pase: si un rival tapa el tiro y el compañero está libre (y no muy atrás de su propio arco)
      const mate = MIE[p.e].filter(i => i !== p.i).map(i => P[i])[0];
      if (mate && a.rol === 'ata' && Math.random() < L.pase) {
        const mx = mate.x + mate.vx * .4, mz = mate.z + mate.vz * .4, dm = Math.hypot(mx - B.x, mz - B.z);
        if (dm > 3 && dm < 11 && mx * p.s > -XL + 3.5 && !tapado(p, mx, mz, RB + RJ + .2) && (tapado(p, a.ax, a.az, RB + RJ + .3) || mx * p.s > B.x * p.s + 2.5)) { a.ax = mx; a.az = mz; a.pase = true; }
        else a.pase = false;
      } else a.pase = false;
      // empujón: al rival que está por pegarle a la pelota, si estoy cerca
      if (p.cd <= 0 && Math.random() < L.empuja) {
        let best = null, bd = 2.4;
        for (const q of P) if (q.e !== p.e && q.atur <= 0) { const d = Math.hypot(q.x - p.x, q.z - p.z), db = Math.hypot(q.x - B.x, q.z - B.z) - RB - RJ; if (d < bd && db < .9 && db < Math.hypot(p.x - B.x, p.z - B.z) - RB - RJ + .3) { bd = d; best = q; } }
        if (best) { a.obj = best; a.tObj = .55; }
      }
    }
    function dentro(x, z, m) { return sdRR(x, z) < -m; }
    function haciaAdentro(o, m) { const s = sdRR(o[0], o[1]); if (s > -m) { const g = grad(o[0], o[1]); o[0] -= g.x * (s + m); o[1] -= g.z * (s + m); } return o; }
    const TG = [0, 0];
    function ia(p, h) {
      const L = NIV[p.niv], a = p.ia, c = p.ctl;
      a.t -= h; if (a.t <= 0) decide(p, L);
      let tx, tz, dash = false;
      const dB = Math.hypot(p.x - B.x, p.z - B.z);
      if (a.obj && (a.tObj -= h) > 0 && a.obj.atur <= 0) {   // voy a empujar a alguien
        const q = a.obj; tx = q.x + q.vx * .15; tz = q.z + q.vz * .15;
        if (Math.hypot(tx - p.x, tz - p.z) < 1.55 && p.cd <= 0) { dash = true; a.obj = null; }
      } else if (a.rol === 'ata') {
        a.obj = null;
        const k = Math.min(.6, dB / VMAX) * L.pred, bx = B.x + B.vx * k, bz = B.z + B.vz * k;
        let ux = a.ax - bx, uz = a.az - bz; { const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; }
        // pegada a la pared: se patea a lo largo de la pared (hacia el arco) y un poco hacia adentro
        const sb = sdRR(bx, bz), boca = Math.abs(bz) < GW && Math.abs(bx) > XL - 2.5, lim = RB + 2 * RJ + .25;
        if (!boca && sb > -lim) {
          const g = grad(bx, bz), ix = -g.x, iz = -g.z; let gx = -iz, gz = ix; if (gx * ux + gz * uz < 0) { gx = -gx; gz = -gz; }
          const w = clamp((sb + lim) / (2 * RJ + .25), 0, 1); ux = ux * (1 - w) + (gx + ix * .35) * w; uz = uz * (1 - w) + (gz + iz * .35) * w; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
        }
        const R0 = RB + RJ + .08, rx = p.x - bx, rz = p.z - bz, al = rx * ux + rz * uz, lat = rx * -uz + rz * ux;
        if (!a.rodea) { tx = bx; tz = bz; if (dB - RB - RJ < L.alcance * .7 && p.cd <= 0 && a.dash && Math.random() < h * 3) dash = true; }
        else if (al > -R0 * .55) {   // estoy delante o al lado: la rodeo
          let sg = lat >= 0 ? 1 : -1; const W = RB + RJ + .8;
          TG[0] = bx - uz * sg * W - ux * R0 * .5; TG[1] = bz + ux * sg * W - uz * R0 * .5;
          if (!dentro(TG[0], TG[1], RJ + .1)) { sg = -sg; TG[0] = bx - uz * sg * W - ux * R0 * .5; TG[1] = bz + ux * sg * W - uz * R0 * .5; }
          haciaAdentro(TG, RJ + .1); tx = TG[0]; tz = TG[1];
        } else if (Math.abs(lat) < .6) {   // bien parado detrás: adelante, y si estoy cerca, ¡patada!
          tx = bx + ux * 1.5; tz = bz + uz * 1.5;
          const dx = bx - p.x, dz = bz - p.z, dl = Math.hypot(dx, dz) || 1;
          if (a.dash && p.cd <= 0 && dB - RB - RJ < L.alcance && (dx * ux + dz * uz) / dl > .86) dash = true;
        } else { TG[0] = bx - ux * R0; TG[1] = bz - uz * R0; haciaAdentro(TG, RJ + .05); tx = TG[0]; tz = TG[1]; }
      } else {   // me quedo atrás: cuido el arco o espero el pase
        a.obj = null;
        const s = p.s, bxs = B.x * s, amenaza = B.vx * s < -3 && bxs < 0;
        let xs, z;
        if (bxs < -XL * .4 || amenaza) {
          xs = -XL + 1.3; z = clamp(B.z * .6, -GW + .5, GW - .5);
          if (amenaza) { const tt = (xs - bxs) / (B.vx * s); if (tt > 0 && tt < 2.2) z = clamp(B.z + B.vz * tt, -GW + .3, GW - .3); }
        } else {
          xs = clamp(bxs - 6.2, -XL + 1.6, 1);
          const mate = MIE[p.e].filter(i => i !== p.i).map(i => P[i])[0], side = mate ? (mate.z > B.z ? -1 : 1) : 1;
          z = clamp(B.z * .45 + side * 1.7, -ZW + 1.5, ZW - 1.5);
        }
        tx = xs * s; tz = z;
        // que no se estorben: si el compañero está encima de mi lugar, me hago a un lado
        for (const i of MIE[p.e]) { if (i === p.i) continue; const q = P[i], d = Math.hypot(q.x - tx, q.z - tz); if (d < 1.6) { tz += (tz >= q.z ? 1 : -1) * (1.6 - d); } }
      }
      // si llevo rato sin avanzar (atorado), me hago a un lado un momento
      const dx0 = tx - p.x, dz0 = tz - p.z, d0 = Math.hypot(dx0, dz0);
      if (d0 > 1 && Math.hypot(p.vx, p.vz) < .6 && p.atur <= 0) { a.atasco += h; if (a.atasco > .9) { a.atasco = 0; a.desvio = Math.random() < .5 ? -1 : 1; a.tDesvio = .55; } } else a.atasco = Math.max(0, a.atasco - h);
      if (a.tDesvio > 0) { a.tDesvio -= h; tx += -dz0 / (d0 || 1) * a.desvio * 2.2; tz += dx0 / (d0 || 1) * a.desvio * 2.2; }
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      if (d < .2 && !dash) { c.x = c.z = 0; }
      else { const an = Math.atan2(dx, dz) + a.err * (dash ? 1.4 : .6), sp = dash ? 1 : Math.min(1, d * 1.6); c.x = Math.sin(an) * sp; c.z = Math.cos(an) * sp; }
      if (dash) c.ap = true;
    }

    /* ---------- física ---------- */
    function toque(p) {
      if (!p.toca) { if (t - p.tToque > .35 && fase === 'juego') p.toques++; p.tToque = t; }
      p.toca = true; B.ult = p; B.tUlt = t; B.ue[p.e] = p; B.te[p.e] = t;
    }
    function paso(h) {
      t += h; tTot += h;
      const jg = fase === 'juego';
      if (jg) {
        if (!oro) { reloj -= h; if (reloj <= 0) { reloj = 0; finTiempo(); if (fase !== 'juego') return; } }
        else { tOro -= h; if (tOro <= 0) { tOro = 0; termina('toques'); return; } }
      }
      for (const p of P) {
        const c = p.ctl;
        p.cd = Math.max(0, p.cd - h); p.atur = Math.max(0, p.atur - h);
        if (jg && (!p.hum || p.auto)) ia(p, h);
        if (!jg) { c.x = c.z = 0; c.ap = false; }
        const m = Math.hypot(c.x, c.z);
        if (m > .2 && p.atur <= 0 && p.emb <= 0) p.mira = Math.atan2(c.x, c.z);
        if (c.ap) {
          c.ap = false;
          if (p.cd <= 0 && p.atur <= 0) {
            const dx = m > .2 ? c.x / m : Math.sin(p.mira), dz = m > .2 ? c.z / m : Math.cos(p.mira), v = DASH_V * p.bo.vel;
            p.mira = Math.atan2(dx, dz); p.vx = dx * v; p.vz = dz * v; p.emb = DASH_T; p.cd = DASH_CD * p.bo.cd; p.patea = true; if (V) V.carrerita(p);
          }
        }
        if (p.emb > 0) { p.emb -= h; if (p.emb <= 0) { p.emb = 0; p.patea = false; p.vx *= .45; p.vz *= .45; } }
        else if (p.atur > 0) { const f = Math.exp(-4.5 * h); p.vx *= f; p.vz *= f; }
        else {
          const vm = VMAX * p.bo.vel * (p.hum && !p.auto ? 1 : NIV[p.niv].vel); let ax = (c.x * vm - p.vx) * KC, az = (c.z * vm - p.vz) * KC; const al = Math.hypot(ax, az); if (al > AMAX) { ax *= AMAX / al; az *= AMAX / al; }
          p.vx += ax * h; p.vz += az * h;
        }
        p.x += p.vx * h; p.z += p.vz * h;
      }
      // la pelota: rueda, frena poco a poco y brinca
      {
        const sp = Math.hypot(B.vx, B.vz);
        if (sp > 1e-4) { let ns = sp * Math.exp(-B_FR * h) - B_DEC * h; if (ns < 0) ns = 0; if (ns > B_VMAX) ns = B_VMAX; B.vx *= ns / sp; B.vz *= ns / sp; }
        B.x += B.vx * h; B.z += B.vz * h;
        B.vy -= B_G * h; B.y += B.vy * h;
        if (B.y < 0) { B.y = 0; if (B.vy < -2.2) { const v = -B.vy; B.vy = v * .5; if (V) V.bote(v); } else B.vy = 0; }
      }
      choques();
      pared(B, RB, CB.segs, E_PAR, (vn, cx, cz, nx, nz) => { if (V) V.pared(vn, cx, cz, nx, nz); });
      for (const q of POSTES) {   // los postes del arco
        const dx = B.x - q[0], dz = B.z - q[1], d = Math.hypot(dx, dz), r = RB + RP;
        if (d < r && d > 1e-6) { const nx = dx / d, nz = dz / d; B.x += nx * (r - d); B.z += nz * (r - d); const vn = B.vx * nx + B.vz * nz; if (vn < 0) { B.vx -= (1 + E_PAL) * vn * nx; B.vz -= (1 + E_PAL) * vn * nz; if (-vn > 5 && jg && Math.abs(B.x) < XL + .2) { stats.palos++; if (V) V.palo(-vn, q); } } }
      }
      for (const p of P) pared(p, RJ, CJ.segs, .2);
      if (!jg) return;
      // ¿gol? (la pelota entera pasó la línea)
      if (Math.abs(B.z) < GW && Math.abs(B.x) > XL + RB * .9) { gol(B.x > 0 ? 0 : 1); return; }
      // ¿atorada contra la pared? el tubo inflable la escupe. ¿quieta mucho rato? da un brinco
      const sp = Math.hypot(B.vx, B.vz), sb = sdRR(B.x, B.z), boca = Math.abs(B.z) < GW + .5 && Math.abs(B.x) > XL - RB * 2;
      if (!boca && sb > -(RB + .7) && sp < 2.2) B.pegada += h; else B.pegada = Math.max(0, B.pegada - h * 2);
      if (B.pegada > 2) {
        const g = grad(B.x, B.z), tg = Math.random() < .5 ? 1 : -1; B.vx = -g.x * 6.5 + -g.z * tg * 1.8; B.vz = -g.z * 6.5 + g.x * tg * 1.8; B.vy = 5.5; B.pegada = 0; B.quieto = 0; stats.boings++;
        if (V) V.boing(B.x + g.x * RB, B.z + g.z * RB, g.x, g.z);
      }
      if (sp < 1) B.quieto += h; else B.quieto = 0;
      if (B.quieto > 3.2) { const a = Math.random() * TAU; B.vx = Math.sin(a) * 3.5; B.vz = Math.cos(a) * 3.5; B.vy = 6.5; B.quieto = 0; stats.saltos++; if (V) V.salto(); }
    }
    function choques() {
      const jg = fase === 'juego';
      for (let a = 0; a < n; a++) {
        const A = P[a];
        for (let b = a + 1; b < n; b++) {
          const Bq = P[b], dx = Bq.x - A.x, dz = Bq.z - A.z, d = Math.hypot(dx, dz); if (d >= RJ * 2 || d < 1e-6) continue;
          const nx = dx / d, nz = dz / d, pen = RJ * 2 - d;
          A.x -= nx * pen / 2; A.z -= nz * pen / 2; Bq.x += nx * pen / 2; Bq.z += nz * pen / 2;
          const ra = jg && A.patea && A.e !== Bq.e, rb = jg && Bq.patea && A.e !== Bq.e;
          if (ra && rb) { for (const [q, sg] of [[A, -1], [Bq, 1]]) { q.vx = nx * sg * SHOVE * .6; q.vz = nz * sg * SHOVE * .6; q.atur = STUN * .5; q.emb = 0; q.patea = false; } if (V) V.empujon(A, Bq, true); continue; }
          if (ra || rb) {
            const E = ra ? A : Bq, Q = ra ? Bq : A, sg = ra ? 1 : -1;
            Q.vx = nx * sg * SHOVE + E.vx * .2; Q.vz = nz * sg * SHOVE + E.vz * .2; Q.atur = STUN; Q.emb = 0; Q.patea = false;
            E.patea = false; E.vx *= .3; E.vz *= .3; E.emb = Math.min(E.emb, .04);
            if (V) V.empujon(E, Q, false); continue;
          }
          const vn = (Bq.vx - A.vx) * nx + (Bq.vz - A.vz) * nz;
          if (vn < 0) { const j = -(1 + .2) * vn / 2; A.vx -= nx * j; A.vz -= nz * j; Bq.vx += nx * j; Bq.vz += nz * j; }
        }
      }
      // muñecos contra la pelota
      for (const p of P) {
        const dx = B.x - p.x, dz = B.z - p.z, d = Math.hypot(dx, dz);
        if (d >= RB + RJ || d < 1e-6) { p.toca = false; continue; }
        const nx = dx / d, nz = dz / d, mp = p.emb > 0 ? M_DASH : 1, ip = 1 / mp, ib = 1 / MB, pen = RB + RJ - d;
        p.x -= nx * pen * ip / (ip + ib); p.z -= nz * pen * ip / (ip + ib); B.x += nx * pen * ib / (ip + ib); B.z += nz * pen * ib / (ip + ib);
        if (p.patea && p.emb > 0 && jg) {   // ¡patada!
          const fx = Math.sin(p.mira), fz = Math.cos(p.mira); let ux = nx * .5 + fx * .5, uz = nz * .5 + fz * .5; let l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
          if (ux * nx + uz * nz < .3) { ux = nx + fx * .3; uz = nz + fz * .3; l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; }
          if (p.hum && !p.auto) {   // una ayudita al apuntar: si casi va al arco, se endereza un poco
            const gx = p.s * (XL + 1) - B.x, gz = -B.z * .6, gl = Math.hypot(gx, gz) || 1;
            if ((ux * gx + uz * gz) / gl > .8) { ux = ux * .7 + gx / gl * .3; uz = uz * .7 + gz / gl * .3; l = Math.hypot(ux, uz); ux /= l; uz /= l; }
          }
          const pw = KICK * p.bo.pat + Math.max(0, p.vx * ux + p.vz * uz) * .15;
          if (p.ia.pase && p.ia.rol === 'ata' && (!p.hum || p.auto)) stats.pases++;
          B.vx = B.vx * .15 + ux * pw; B.vz = B.vz * .15 + uz * pw; B.vy = KICK_Y; p.patea = false; p.emb = Math.min(p.emb, .03); p.vx *= .25; p.vz *= .25; p.patadas++;
          toque(p); if (V) V.patada(p, pw, B.x - nx * RB, B.z - nz * RB, ux, uz);
          continue;
        }
        const vn = (B.vx - p.vx) * nx + (B.vz - p.vz) * nz;
        if (vn < 0) { const j = -(1 + E_JB) * vn / (ip + ib); p.vx -= nx * j * ip; p.vz -= nz * j * ip; B.vx += nx * j * ib; B.vz += nz * j * ib; if (V && -vn > 2.5) V.golpecito(p, -vn); }
        if (jg) toque(p);
      }
    }
    function gol(e) {
      marc[e]++;
      // el gol es de quien del equipo la tocó por última vez (aunque un rival la haya rozado después); autogol si el equipo no la tocó en 5 s
      const autor = B.ue[e] && t - B.te[e] < 5 ? B.ue[e] : null, auto = !autor && B.ult && B.ult.e !== e;
      if (auto) stats.autogoles++;
      // el gol cuenta para alguien del equipo que lo metió (si fue autogol, para el que más tocó la pelota)
      const quien = autor || MIE[e].map(i => P[i]).sort((a, b) => b.toques - a.toques || Math.random() - .5)[0];
      quien.goles++;
      ultGol = { t, tReal: tv, e, autor, auto, quien, x: B.x, z: B.z, lado: Math.sign(B.x) };
      goles.push({ t: +t.toFixed(1), e, autor: autor ? autor.i : -1, auto: !!auto });
      if (oro) { if (V) V.gol(ultGol, true); termina('oro'); return; }
      if (pr) { tTot += goles.length > N_REPE ? T_GOL2 : T_GOL; colocar(1 - e); aSpots(); return; }
      fase = 'gol'; tFase = 0; lento = .3; if (V) V.gol(ultGol);
    }
    function finTiempo() {
      if (marc[0] !== marc[1]) { termina('tiempo'); return; }
      oro = true; tOro = T_ORO;
      if (pr) { colocar(-1); aSpots(); return; }
      fase = 'aviso'; tFase = 0; if (V) V.oro();
    }
    function termina(m) {
      motivo = m;
      const tq = [0, 1].map(e => MIE[e].reduce((s, i) => s + P[i].toques, 0));
      // puntos por persona: goles primero, luego toques (así la suma del equipo dice quién ganó, y el desempate es por toques)
      const pts = P.map(p => p.goles * 1000 + p.toques), eq = P.map(p => p.e);
      orden = MINI.ordenEquipos ? MINI.ordenEquipos(pts, eq) : ordenLocal(pts, eq);
      ganE = P[orden[0]].e;
      if (marc[0] === marc[1] && tq[0] === tq[1]) motivo = 'suerte';
      if (pr) { hecho = true; finOk(orden); return; }
      fase = 'remate'; tFase = 0; lento = .35; if (V) V.final(ganE, motivo, tq);
    }
    function ordenLocal(pts, eq) {
      const tot = [0, 0], mej = [-1, -1]; pts.forEach((v, i) => { tot[eq[i]] += v; mej[eq[i]] = Math.max(mej[eq[i]], v); });
      const w = tot[0] !== tot[1] ? (tot[0] > tot[1] ? 0 : 1) : mej[0] !== mej[1] ? (mej[0] > mej[1] ? 0 : 1) : (Math.random() < .5 ? 0 : 1);
      const s = (a, b) => pts[b] - pts[a] || Math.random() - .5, ix = pts.map((v, i) => i);
      return [...ix.filter(i => eq[i] === w).sort(s), ...ix.filter(i => eq[i] !== w).sort(s)];
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego') for (const p of P) if (p.hum && !p.auto) {
        const e = X.ent.leer(p.i), g = MINI.gira(e.x, e.y, azCam); p.ctl.x = g[0]; p.ctl.z = g[1]; p.ctl.a = e.a; if (e.ap) p.ctl.ap = true;
      }
      if (fase === 'repe' && P.some(p => p.hum && !p.auto && X.ent.leer(p.i).ap) && tFase > .5) { tFase = 99; }
      tFase += dt;
      if (alto > 0) alto -= dt;   // golpe seco: la acción se congela un instante
      else if (fase === 'juego' || fase === 'gol' || fase === 'remate') { acum += dt * lento; let k = 0; while (acum >= PASO && k++ < 14) { paso(PASO); acum -= PASO; } }
      if (!pr) {
        if (fase === 'gol') { if (tFase > .55) lento = Math.min(1, lento + dt * 2); if (goles.length > N_REPE) { if (tFase > 1.4) { fase = 'saque'; tFase = 0; lento = 1; colocar(1 - ultGol.e); B.y = 5; if (V) V.saque(); } }
          else if (tFase > 1.05) { fase = 'repe'; tFase = 0; lento = 1; if (V) V.repe(true); } }
        else if (fase === 'repe') { if (tFase > (V ? V.largoRepe() : 0)) { fase = 'saque'; tFase = 0; colocar(ultGol ? 1 - ultGol.e : -1); B.y = 5; if (V) { V.repe(false); V.saque(); } } }
        else if (fase === 'saque') {
          const k = sst(0, .75, tFase);
          B.vy -= B_G * dt; B.y += B.vy * dt;   // la pelota cae del cielo al centro
          if (B.y < 0) { B.y = 0; if (B.vy < -2.2) { const v = -B.vy; B.vy = v * .45; if (V) V.bote(v); } else B.vy = 0; } for (const p of P) { p.x += (spots[p.i][0] - p.x) * Math.min(1, k * .35 + dt * 9 * k); p.z += (spots[p.i][1] - p.z) * Math.min(1, k * .35 + dt * 9 * k); } if (tFase > .9) { aSpots(); fase = 'juego'; X.ent.limpia(); if (V) V.silbato(1); } }
        else if (fase === 'aviso') { if (tFase > 1.6) { fase = 'saque'; tFase = 0; colocar(-1); B.y = 5; if (V) V.saque(); } }
        else if (fase === 'remate') {
          if (tFase > 1.2) lento = 1;
          if (tFase > 3.6 && !podioYa) {
            podioYa = true;
            if (demo) { hecho = true; finOk(orden); }
            else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: i => { const p = P[i], g = p.goles; return (g === 1 ? '1 gol' : g ? g + ' goles' : 'sin goles') + ' · ' + p.toques + ' toques'; } }); }).then(() => { hecho = true; finOk(orden); });
          }
        }
      }
      if (V) V.cuadro(dt, alto > 0 ? 0 : dt * lento);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, conDom = !demo, pon = ui.etiquetas(), ch = MINI.chispas(esc, demo ? 160 : 420), hayHum = P.some(p => p.hum);
      const propios = [], tmp = [], v3 = new T.Vector3(), v4 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), ARR = new T.Vector3(0, 1, 0), col = new T.Color(), ob = new T.Object3D();
      let nCu = 0, Wd = 1280, Hh = 720, sac = 0, pod = null, tConf = 0, nSon = 0, comp = 0, tComp = 0, tPub = 1, tCart = 0, cartelE = null, repeE = null, tPoco = -1;
      let sem = 20261210; const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, ra = (a, b) => a + (b - a) * rs();
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 12) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 12) => pz(new T.SphereGeometry(r, k, Math.max(6, Math.round(k * .7))), c);
      const cono = (r, h, c, k = 12) => pz(new T.ConeGeometry(r, h, k), c);
      const G = (...l) => { const g = new T.Group(); l.forEach(o => g.add(o)); return g; };
      const barra = (a, b, r, c, k = 8) => { const d = v3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), m = cil(r, r, L, c, k); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(v4.set(0, 1, 0), d.normalize()); return m; };
      function fundeGeo(g) {
        g.updateMatrixWorld(true);
        const pos = [], nor = [], cl = [], nm = new T.Matrix3(), c = new T.Color(), w = new T.Vector3();
        g.traverse(m => {
          if (!m.isMesh) return;
          const ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = ge.attributes.position, nr = ge.attributes.normal;
          c.set(m.userData.c || '#ffffff'); nm.getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < p.count; i++) {
            w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(w.x, w.y, w.z);
            w.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); nor.push(w.x, w.y, w.z); cl.push(c.r, c.g, c.b);
          }
          if (ge !== m.geometry) ge.dispose();
        });
        tmp.forEach(q => q.dispose()); tmp.length = 0;
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); propios.push(o); return o;
      }
      const mJ = new T.MeshStandardMaterial({ vertexColors: true, roughness: .38, envMapIntensity: .7 });   // plástico de juguete
      const mMate = new T.MeshLambertMaterial({ vertexColors: true });
      propios.push(mJ, mMate);
      const malla = (g, mat = mJ, sombra = true) => { const m = new T.Mesh(fundeGeo(g), mat); m.castShadow = sombra; m.receiveShadow = true; return m; };
      const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
      const textura = (cv, rep) => { const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = X.renderer && X.renderer.capabilities ? Math.min(8, X.renderer.capabilities.getMaxAnisotropy()) : 1; if (rep) { tx.wrapS = tx.wrapT = T.RepeatWrapping; } propios.push(tx); return tx; };

      /* ---------- cielo, luz y pasto ---------- */
      esc.background = new T.Color('#cfe9f7'); esc.environment = X.env; esc.fog = new T.Fog('#cfe9f7', 70, 300);
      const domo = MINI.cielo('#4aa6ec', '#fff0d8', '#9fd27a', 600); esc.add(domo);
      const hemi = new T.HemisphereLight('#fff8ec', '#8ac46a', 1.05), sol = new T.DirectionalLight('#fff3df', 2.5);
      sol.position.set(-6, 24, 13); sol.target.position.set(0, 0, 0); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0006; sol.shadow.normalBias = .03; sol.shadow.autoUpdate = false;
      { const sc = sol.shadow.camera; sc.left = -15.5; sc.right = 15.5; sc.top = 11.5; sc.bottom = -11.5; sc.near = 8; sc.far = 52; }
      esc.add(hemi, sol, sol.target);
      const suelo = new T.Mesh(new T.CircleGeometry(260, 48).rotateX(-PI / 2), new T.MeshLambertMaterial({ color: '#93c965' })); suelo.position.y = -.02; suelo.receiveShadow = true; esc.add(suelo); propios.push(suelo.geometry, suelo.material);

      // la cancha: franjas de pasto y rayas blancas, pintadas una vez en un lienzo
      const LX = XL + GD + .2, LZ = ZW + .2;
      {
        const W = 1024, H = 512, cv = lienzo(W, H), g = cv.getContext('2d'), sx = W / (2 * LX), sz = H / (2 * LZ), X0 = x => (x + LX) * sx, Z0 = z => (z + LZ) * sz;
        g.fillStyle = '#93c965'; g.fillRect(0, 0, W, H);
        const rr = (x0, z0, x1, z1, r) => { g.beginPath(); g.moveTo(X0(x0 + r), Z0(z0)); g.arcTo(X0(x1), Z0(z0), X0(x1), Z0(z1), r * sx); g.arcTo(X0(x1), Z0(z1), X0(x0), Z0(z1), r * sx); g.arcTo(X0(x0), Z0(z1), X0(x0), Z0(z0), r * sx); g.arcTo(X0(x0), Z0(z0), X0(x1), Z0(z0), r * sx); g.closePath(); };
        g.save(); rr(-XL - .1, -ZW - .1, XL + .1, ZW + .1, RC); g.rect(X0(XL - .5), Z0(-GW - .1), (GD + .7) * sx, (2 * GW + .2) * sz); g.rect(X0(-XL - GD - .2), Z0(-GW - .1), (GD + .7) * sx, (2 * GW + .2) * sz); g.clip();
        const fr = 2 * XL / 12; for (let k = -7; k < 7; k++) { g.fillStyle = k & 1 ? '#5fb84a' : '#6cc455'; g.fillRect(X0(k * fr), 0, fr * sx + 1, H); }
        // un tinte suave de cada equipo en su mitad
        g.fillStyle = 'rgba(47, 124, 246, .07)'; g.fillRect(0, 0, X0(0), H); g.fillStyle = 'rgba(239, 68, 56, .07)'; g.fillRect(X0(0), 0, W - X0(0), H);
        g.fillStyle = 'rgba(30, 60, 20, .16)'; g.fillRect(X0(XL), Z0(-GW), GD * sx, 2 * GW * sz); g.fillRect(X0(-XL - GD), Z0(-GW), GD * sx, 2 * GW * sz);
        g.restore();
        g.strokeStyle = 'rgba(255, 255, 255, .92)'; g.lineWidth = .14 * sx; g.lineJoin = 'round';
        rr(-XL + .35, -ZW + .35, XL - .35, ZW - .35, RC - .35); g.stroke();
        g.beginPath(); g.moveTo(X0(0), Z0(-ZW + .35)); g.lineTo(X0(0), Z0(ZW - .35)); g.stroke();
        g.beginPath(); g.ellipse(X0(0), Z0(0), 2.4 * sx, 2.4 * sz, 0, 0, TAU); g.stroke();
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(X0(0), Z0(0), .22 * sx, .22 * sz, 0, 0, TAU); g.fill();
        for (const s of [1, -1]) {
          g.beginPath(); g.moveTo(X0(s * (XL - .35)), Z0(-GW - 1.4)); g.lineTo(X0(s * (XL - 3.4)), Z0(-GW - 1.4)); g.lineTo(X0(s * (XL - 3.4)), Z0(GW + 1.4)); g.lineTo(X0(s * (XL - .35)), Z0(GW + 1.4)); g.stroke();
          g.beginPath(); g.ellipse(X0(s * (XL - 3.4)), Z0(0), 1.3 * sx, 1.3 * sz, 0, s > 0 ? PI / 2 : -PI / 2, s > 0 ? PI * 1.5 : PI / 2); g.stroke();
          g.beginPath(); g.ellipse(X0(s * (XL - 2.3)), Z0(0), .16 * sx, .16 * sz, 0, 0, TAU); g.fill();
          g.lineWidth = .2 * sx; g.beginPath(); g.moveTo(X0(s * XL), Z0(-GW)); g.lineTo(X0(s * XL), Z0(GW)); g.stroke(); g.lineWidth = .14 * sx;
        }
        const m = new T.Mesh(new T.PlaneGeometry(2 * LX, 2 * LZ).rotateX(-PI / 2), new T.MeshLambertMaterial({ map: textura(cv) })); m.receiveShadow = true; esc.add(m); propios.push(m.geometry, m.material);
      }

      /* ---------- las paredes: tubos inflables (cada tramo se infla cuando la pelota le pega) ---------- */
      const tramos = [];
      {
        const segs = CJ.segs.filter(s => !(Math.abs(Math.abs(s[0]) - XL) < .01 && Math.abs(Math.abs(s[2]) - XL) < .01 && Math.abs(s[1]) <= GW + .01 && Math.abs(s[3]) <= GW + .01));
        for (const s of segs) {
          const L = Math.hypot(s[2] - s[0], s[3] - s[1]), k = Math.max(1, Math.round(L / .95));
          for (let q = 0; q < k; q++) { const u = (q + .5) / k; tramos.push({ x: s[0] + (s[2] - s[0]) * u, z: s[1] + (s[3] - s[1]) * u, tx: (s[2] - s[0]) / L, tz: (s[3] - s[1]) / L, nx: -s[4], nz: -s[5], l: L / k, p: 0 }); }
        }
      }
      const NT = tramos.length, gTubo = new T.CapsuleGeometry(1, 1, 3, 10), mTubo = new T.MeshStandardMaterial({ roughness: .3, envMapIntensity: .8 }); propios.push(gTubo, mTubo);
      const tubos = [new T.InstancedMesh(gTubo, mTubo, NT), new T.InstancedMesh(gTubo, mTubo, NT)];
      const pintaTubos = () => {
        tramos.forEach((s, i) => {
          for (let f = 0; f < 2; f++) {
            const r = (pod && s.z > .5 ? 0 : 1) * (f ? .4 : .5), y = f ? 1.32 : .5, out = f ? .42 : .45, pu = 1 + s.p * (f ? .32 : .22);
            ob.position.set(s.x + s.nx * out * (1 + s.p * .3), y + s.p * .08, s.z + s.nz * out * (1 + s.p * .3)); ob.quaternion.setFromUnitVectors(ARR, v3.set(s.tx, 0, s.tz)); ob.scale.set(r * pu, (s.l * .52) * (1 + s.p * .1) / 1, r * pu); ob.updateMatrix(); tubos[f].setMatrixAt(i, ob.matrix);
          }
        });
        tubos.forEach(m => { m.instanceMatrix.needsUpdate = true; });
      };
      tramos.forEach((s, i) => { tubos[0].setColorAt(i, col.set(i % 2 ? '#fff8ec' : '#ffe9a8')); tubos[1].setColorAt(i, col.set(s.x < -.2 ? EQC[0] : s.x > .2 ? EQC[1] : '#ffd23f')); });
      tubos.forEach(m => { m.castShadow = true; m.receiveShadow = false; m.instanceColor.needsUpdate = true; esc.add(m); });
      pintaTubos();

      /* ---------- arcos inflables con su red ---------- */
      const redes = [];
      {
        const mRed = new T.MeshLambertMaterial({ map: null, transparent: true, side: T.DoubleSide, depthWrite: false, alphaTest: .05 });
        const cv = lienzo(128, 128), g = cv.getContext('2d'); g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255, 255, 255, .95)'; g.lineWidth = 5; for (let k = 0; k <= 128; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 128); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(128, k); g.stroke(); }
        const tx = textura(cv, true); mRed.map = tx; propios.push(mRed);
        for (const s of [1, -1]) {
          const ce = s > 0 ? EQC[1] : EQC[0], gr = new T.Group();
          // postes y travesaño: tubos de colores con franjas blancas
          const tramo = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), k = Math.max(2, Math.round(L / .5)); for (let q = 0; q < k; q++) { const u0 = q / k, u1 = (q + 1) / k, p0 = a.map((v, j) => v + (b[j] - v) * u0), p1 = a.map((v, j) => v + (b[j] - v) * u1); gr.add(barra(p0, p1, RP, q % 2 ? '#ffffff' : ce, 12)); } };
          const x = s * XL;
          tramo([x, 0, -GW], [x, HB, -GW]); tramo([x, HB, -GW], [x, HB, GW]); tramo([x, HB, GW], [x, 0, GW]);
          gr.add(at(bola(RP * 1.05, ce, 14), x, HB, -GW), at(bola(RP * 1.05, ce, 14), x, HB, GW));
          // el armazón de atrás (delgado) y unas estacas
          const xb = s * (XL + GD);
          gr.add(barra([x, HB, -GW], [xb, 1.2, -GW], .07, '#e8ecf2'), barra([x, HB, GW], [xb, 1.2, GW], .07, '#e8ecf2'), barra([xb, 0, -GW], [xb, 1.2, -GW], .07, '#e8ecf2'), barra([xb, 0, GW], [xb, 1.2, GW], .07, '#e8ecf2'), barra([xb, 1.2, -GW], [xb, 1.2, GW], .07, '#e8ecf2'));
          esc.add(malla(gr));
          // la red: fondo (se infla con el gol), costados y techo
          const fondo = new T.Mesh(new T.PlaneGeometry(2 * GW, 1.2, 10, 5), mRed); fondo.rotation.y = s > 0 ? -PI / 2 : PI / 2; fondo.position.set(xb, .6, 0); propios.push(fondo.geometry);
          fondo.geometry.attributes.uv.array.forEach((v, k, a) => { a[k] = k % 2 ? v * 1.2 / 1 : v * 2 * GW / 1; }); fondo.geometry.attributes.uv.needsUpdate = true;
          const base = fondo.geometry.attributes.position.array.slice();
          const techo = new T.Mesh(new T.BufferGeometry(), mRed); propios.push(techo.geometry);
          { const p = [x, HB, -GW, xb, 1.2, -GW, xb, 1.2, GW, x, HB, -GW, xb, 1.2, GW, x, HB, GW], L = Math.hypot(GD, HB - 1.2), uv = [0, 0, L, 0, L, 2 * GW, 0, 0, L, 2 * GW, 0, 2 * GW]; techo.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); techo.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); techo.geometry.computeVertexNormals(); }
          const lados = new T.Mesh(new T.BufferGeometry(), mRed); propios.push(lados.geometry);
          { const p = [], uv = []; for (const z of [-GW, GW]) { p.push(x, 0, z, xb, 0, z, xb, 1.2, z, x, 0, z, xb, 1.2, z, x, HB, z); uv.push(0, 0, GD, 0, GD, 1.2, 0, 0, GD, 1.2, 0, HB); } lados.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); lados.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); lados.geometry.computeVertexNormals(); }
          [fondo, techo, lados].forEach(m => { m.renderOrder = 2; esc.add(m); });
          redes.push({ s, fondo, base, k: 0, z: 0, y: .6 });
        }
      }

      /* ---------- tribuna con su porra, banderines, globos, árboles y cañones de confeti ---------- */
      const NF = 60, fans = [];
      const tribZ = -ZW - 1.25;
      {
        const g = new T.Group();
        for (let k = 0; k < 3; k++) { const z = tribZ - .55 - k * 1.05, h = .45 + k * .5; g.add(at(caja(2 * XL - 1, h, 1.1, k % 2 ? '#f4ead8' : '#fff7ea', .12), 0, h / 2, z)); g.add(at(caja(2 * XL - 1.1, .08, .3, k % 2 ? '#ffd23f' : '#ff9f43', .3), 0, h + .02, z + .38)); }
        g.add(at(caja(2 * XL - .6, 2.1, .25, '#e4d6c0', .2), 0, 1.05, tribZ - 3.35));
        for (const s of [1, -1]) {   // postes con banderines a los lados de la tribuna
          const x = s * (XL - .2); g.add(at(cil(.07, .09, 4.4, '#f4f4f4', 8), x, 2.2, tribZ - 1.6), at(bola(.16, '#ffd23f', 10), x, 4.45, tribZ - 1.6));
        }
        // banderines entre los postes
        for (let k = 0; k < 26; k++) { const u = k / 25, x = -(XL - .2) + u * 2 * (XL - .2), y = 4.15 - Math.sin(u * PI) * .9; const f = cono(.2, .42, ['#ef4438', '#ffd23f', '#2f7cf6', '#2fbf6b', '#ff7ac0'][k % 5], 3); f.rotation.set(PI, 0, 0); f.position.set(x, y - .22, tribZ - 1.6); g.add(f); }
        const gL = new T.Group();   // lo de lejos (globos y árboles) no hace sombra: así la sombra se pinta más rápido
        // globos en las cuatro esquinas de afuera
        for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const bx = sx * (XL + 1.6), bz = sz * (ZW + 1.4);
          [['#ef4438', 0, 0], ['#2f7cf6', .55, .25], ['#ffd23f', -.4, .4], ['#2fbf6b', .2, -.45], ['#ff7ac0', -.25, -.2]].forEach(([c, dx, dz], k) => {
            const y = 3.6 + k * .35 + (k % 2) * .4; const b = bola(.42, c, 12); b.scale.set(1, 1.18, 1); b.position.set(bx + dx, y, bz + dz); gL.add(b); gL.add(barra([bx, .1, bz], [bx + dx, y - .5, bz + dz], .015, '#ffffff', 4));
          });
          gL.add(at(cil(.18, .24, .22, '#c98f55', 10), bx, .11, bz));
        }
        // cañones de confeti detrás de cada arco
        for (const s of [1, -1]) for (const z of [-1, 1]) { const x = s * (XL + GD + .9), zz = z * (GW + .9); g.add(at(cil(.32, .32, .25, '#43342c', 12), x, .12, zz)); const c = cil(.22, .3, .9, '#ffd23f', 12); c.position.set(x, .62, zz); c.rotation.set(z * .35, 0, -s * .35); g.add(c); }
        // árboles de juguete alrededor
        for (let k = 0; k < 22; k++) {
          const a = k / 22 * TAU + ra(-.1, .1), r = ra(22, 34), x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * .8 - 4;
          const h = ra(1.6, 2.6), tr = cil(.18, .24, h, '#a0703f', 8); tr.position.set(x, h / 2, z); gL.add(tr);
          if (k % 3) { const c = bola(ra(1.3, 1.9), ['#4fae4a', '#5fbf55', '#3f9a45'][k % 3], 12); c.position.set(x, h + 1, z); gL.add(c); }
          else { const c = cono(ra(1.2, 1.6), ra(3, 4), '#3e9a4e', 10); c.position.set(x, h + 1.4, z); gL.add(c); }
        }
        esc.add(malla(g)); esc.add(malla(gL, mJ, false));
        // la porra: cuerpos y cabezas (dos mallas para todos)
        const gc = new T.CapsuleGeometry(.24, .34, 3, 8), gh = new T.SphereGeometry(.22, 10, 8), mc = new T.MeshStandardMaterial({ roughness: .5, envMapIntensity: .5 });
        propios.push(gc, gh, mc);
        const cuerpos = new T.InstancedMesh(gc, mc, NF), cabezas = new T.InstancedMesh(gh, mc, NF);
        const PIEL = ['#f2c7a5', '#e0a982', '#c98d62', '#8d5a3b', '#f6d8bf'];
        for (let i = 0; i < NF; i++) {
          const fila = i % 3, k = Math.floor(i / 3), x = -XL + 1.1 + k * ((2 * XL - 2.2) / (NF / 3 - 1)) + ra(-.15, .15), z = tribZ - .55 - fila * 1.05, y = .45 + fila * .5;
          const e = x < -1.5 ? 0 : x > 1.5 ? 1 : (rs() < .5 ? 0 : 1), cs = e ? ['#ef4438', '#ff6b5e', '#d8312a', '#ffffff'] : ['#2f7cf6', '#5b9bff', '#1e63d6', '#ffffff'];
          fans.push({ x, y, z, e, f: rs() * TAU, salto: 0, vy: 0, yy: 0 });
          cuerpos.setColorAt(i, col.set(cs[Math.floor(rs() * cs.length)])); cabezas.setColorAt(i, col.set(PIEL[Math.floor(rs() * PIEL.length)]));
        }
        cuerpos.instanceColor.needsUpdate = true; cabezas.instanceColor.needsUpdate = true;
        esc.add(cuerpos, cabezas); fans.c = cuerpos; fans.h = cabezas;
      }
      for (const [x, y, z, s] of [[-40, 30, -90, 5], [35, 36, -110, 6], [80, 28, -60, 4], [-90, 34, -40, 5]]) { const nb = MINI.nube(X.K, s); nb.position.set(x, y, z); esc.add(nb); }

      /* ---------- la pelota: blanca con pentágonos oscuros (pintada una sola vez) ---------- */
      const pelota = new T.Group(), aplasta = new T.Group();
      {
        const W = 512, H = 256, cv = lienzoBola || lienzo(W, H), g = cv.getContext('2d'), im = lienzoBola ? null : g.createImageData(W, H), d = im && im.data, f = (1 + Math.sqrt(5)) / 2;
        const nrm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
        const PEN = [[0, 1, f], [0, 1, -f], [0, -1, f], [0, -1, -f], [1, f, 0], [1, -f, 0], [-1, f, 0], [-1, -f, 0], [f, 0, 1], [f, 0, -1], [-f, 0, 1], [-f, 0, -1]].map(nrm);
        const HEX = []; for (const a of [1, -1]) for (const b of [1, -1]) for (const c of [1, -1]) HEX.push(nrm([a, b, c]));
        for (const a of [1, -1]) for (const b of [1, -1]) { HEX.push(nrm([0, a / f, b * f]), nrm([a / f, b * f, 0]), nrm([a * f, 0, b / f])); }
        if (!lienzoBola) for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
          const ph = (px + .5) / W * TAU, th = (py + .5) / H * PI, x = -Math.cos(ph) * Math.sin(th), y = Math.cos(th), z = Math.sin(ph) * Math.sin(th);
          let p1 = -2; for (const v of PEN) { const q = v[0] * x + v[1] * y + v[2] * z; if (q > p1) p1 = q; }
          let h1 = -2, h2 = -2; for (const v of HEX) { const q = v[0] * x + v[1] * y + v[2] * z; if (q > h1) { h2 = h1; h1 = q; } else if (q > h2) h2 = q; }
          const ap = Math.acos(Math.min(1, p1)) / .9, ah = Math.acos(Math.min(1, h1)), ah2 = Math.acos(Math.min(1, h2));
          const pen = ap < ah, borde = pen ? ah - ap : Math.min(ap - ah, ah2 - ah);
          let r, gg, b; if (pen) { r = 40; gg = 50; b = 69; } else { r = 251; gg = 251; b = 246; }
          const k = sst(.012, .03, borde); if (!pen) { r = 150 + (r - 150) * k; gg = 158 + (gg - 158) * k; b = 172 + (b - 172) * k; }
          const o = (py * W + px) * 4; d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255;
        }
        if (!lienzoBola) { g.putImageData(im, 0, 0); lienzoBola = cv; }
        const m = new T.Mesh(new T.SphereGeometry(RB, 40, 28), new T.MeshStandardMaterial({ map: textura(cv), roughness: .32, envMapIntensity: .75 }));
        m.castShadow = true; m.receiveShadow = true; propios.push(m.geometry, m.material);
        aplasta.add(m); pelota.add(aplasta); esc.add(pelota); pelota.userData.m = m;
      }
      const bolaQ = new T.Quaternion(); let bSq = 0, bSqN = [1, 0];

      /* ---------- jugadores: muñeco, pechera del equipo y aro en el piso ---------- */
      const ray = new T.Raycaster(), PV = P.map(p => {
        const g = new T.Group(), gy = new T.Group(), porta = new T.Group(), fig = X.figura(p.j); porta.add(fig); gy.add(porta); g.add(gy); esc.add(g); fig.ix = p.i;
        const F = fig.fig || {};
        // pechera: un tubo que sigue el torso (se mide con rayos a tres alturas)
        if (F.body) {
          fig.updateMatrixWorld(true); const hs = [.5, .66, .82], ms = []; F.body.traverse(o => { if (o.isMesh) ms.push(o); });
          const rad = (y, dx, dz) => { ray.set(v3.set(dx * 3, y, dz * 3), v4.set(-dx, 0, -dz)); ray.far = 4; const h = ray.intersectObjects(ms, false)[0]; return h ? 3 - h.distance : (dx ? .34 : .24); };
          const pos = [], cl = [], idx = [], NS = 22, c0 = new T.Color(EQC[p.e]), cb = new T.Color('#ffffff');
          hs.forEach((y, r) => { const rx = rad(y, 1, 0) + .035, rf = rad(y, 0, 1) + .035, rb = rad(y, 0, -1) + .035; for (let k = 0; k <= NS; k++) { const a = k / NS * TAU, cz = Math.cos(a); pos.push(Math.sin(a) * rx, y, cz * (cz > 0 ? rf : rb)); const cc = r === 0 || r === 2 ? cb : c0; cl.push(cc.r, cc.g, cc.b); } });
          // la franja blanca de arriba y de abajo: anillos extra muy juntos
          const geo = new T.BufferGeometry(), P2 = [], C2 = [], filas = [[0, 0], [0, .06], [1, 0], [2, -.06], [2, 0]];
          filas.forEach(([r, dy], fi) => { for (let k = 0; k <= NS; k++) { const o = (r * (NS + 1) + k) * 3; P2.push(pos[o], pos[o + 1] + dy, pos[o + 2] * (1 + Math.abs(dy) * .2)); const w = fi === 0 || fi === 4; const cc = w ? cb : c0; C2.push(cc.r, cc.g, cc.b); } });
          for (let r = 0; r < filas.length - 1; r++) for (let k = 0; k < NS; k++) { const a = r * (NS + 1) + k, b = a + NS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
          geo.setAttribute('position', new T.Float32BufferAttribute(P2, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(C2, 3)); geo.setIndex(idx); geo.computeVertexNormals(); propios.push(geo);
          const mb = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide, envMapIntensity: .5 }); propios.push(mb);
          const peto = new T.Mesh(geo, mb); peto.castShadow = true; F.body.worldToLocal(v3.set(0, 0, 0)); peto.position.copy(v3); F.body.add(peto);
        }
        // aro: el de afuera es del color del equipo, el de adentro el tuyo; la rayita blanca = la carrerita cargándose
        const ua = { c: { value: new T.Color(EQC[p.e]) }, c2: { value: new T.Color(p.j.col) }, a: { value: .95 }, k: { value: 1 }, h: { value: p.hum ? 1 : 0 }, mira: { value: 0 } };
        const aro = new T.Mesh(new T.PlaneGeometry(1.9, 1.9).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: ua, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
          vertexShader: 'varying vec2 vU; void main(){ vU = position.xz / .95; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `uniform vec3 c, c2; uniform float a, k, h, mira; varying vec2 vU;
            void main(){ float r = length(vU), an = fract(atan(vU.x, vU.y) / 6.2832 - mira / 6.2832 + .5);
              float eq = smoothstep(.56, .6, r) * (1. - smoothstep(.73, .77, r));
              float yo = smoothstep(.44, .47, r) * (1. - smoothstep(.53, .56, r));
              float fz = yo * step(an, k) * step(k, .995);
              vec2 d = vec2(sin(mira), cos(mira)); float al = dot(vU, d), lt = abs(vU.x * d.y - vU.y * d.x);
              float fl = h * step(.8, al) * (1. - smoothstep(.0, .02, lt - (.98 - al) * .9)) * (1. - step(.98, al));
              vec3 cc = mix(c, c2, max(yo, fl)); cc = mix(cc, vec3(1.), fz * .85);
              gl_FragColor = vec4(cc, (eq + yo * .95 + fl) * a); }` }));
        aro.renderOrder = 5; esc.add(aro); propios.push(aro.geometry, aro.material);
        return { g, gy, porta, fig, F, H: fig.H || 1.8, arms: F.arms || [], aro, ua, yaw: p.mira, ges: '', sq: 0, x: p.x, z: p.z, modo: false, festeja: 0, triste: 0 };
      });
      const gesto = (o, k) => { if (o.ges !== k) { o.ges = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      const MODOS = [false, true, 'corre', 'empuja', 'cae', 'festeja', 'triste'], GES = ['feliz', 'risa', 'wow', 'enojo', 'triste', 'normal'];

      /* ---------- ondas de las patadas (aros en el piso que se abren) ---------- */
      const ondas = [];
      { const g = new T.RingGeometry(.8, 1, 40).rotateX(-PI / 2); propios.push(g); for (let k = 0; k < 4; k++) { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); propios.push(m.material); m.visible = false; m.renderOrder = 4; esc.add(m); ondas.push({ m, t: 9 }); } }
      let kOnda = 0; const onda = (x, z, s, c) => { const o = ondas[kOnda++ % ondas.length]; o.t = 0; o.s = s; o.m.position.set(x, .04, z); o.m.material.color.set(c || '#ffffff'); o.m.visible = true; };

      /* ---------- marcador ---------- */
      let hud = null, relE = null; const golE = [];
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('fb-raiz');
        hud = MINI.el('div', 'fb-hud', null, X.dom); hud.hidden = true;
        for (const e of [0, 1]) {
          const d = MINI.el('div', 'fb-eq fb-e' + e, null, e ? null : hud); d.style.setProperty('--e', EQC[e]); d.style.setProperty('--e2', EQC2[e]);
          const pts = MINI.el('span', 'fb-pts', null, d); MIE[e].forEach(i => { const q = MINI.el('i', null, null, pts); q.style.setProperty('--c', P[i].j.col); q.title = P[i].j.n; });
          MINI.el('b', 'fb-nom', MIE[e].length === 1 ? P[MIE[e][0]].j.n : EQN[e], d); golE[e] = MINI.el('b', 'fb-gol', '0', d);
          if (e === 0) relE = MINI.el('div', 'fb-reloj', '', hud); else hud.appendChild(d);
        }
        repeE = MINI.el('div', 'fb-repe', null, X.dom); MINI.el('b', null, 'REPETICIÓN', repeE); if (hayHum) MINI.el('em', null, 'botón: saltar', repeE);
      }
      const nomEq = e => MIE[e].length === 1 ? P[MIE[e][0]].j.n : 'equipo ' + EQN[e];
      function cartel(txt, sub, c, c2) { if (!conDom) return; tCart = 2.2; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'fb-cartel', null, X.dom); if (c) cartelE.style.setProperty('--c', c); if (c2) cartelE.style.setProperty('--c2', c2); MINI.el('b', null, txt, cartelE); if (sub) MINI.el('span', null, sub, cartelE); }
      const avisa = (txt, c, ms) => { if (!conDom || tCart > .3) return; ui.aviso(txt, c, ms); };
      let relTxt = '';
      function pintaReloj() {
        if (!relE) return; let s;
        if (oro) { s = 'GOL DE ORO\n' + Math.ceil(tOro) + ' s'; } else { const r = Math.ceil(reloj); s = Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0'); }
        if (s !== relTxt) { relTxt = s; relE.textContent = s; relE.style.whiteSpace = oro ? 'pre' : ''; relE.classList.toggle('fb-oro', oro); relE.classList.toggle('fb-poco', !oro && reloj <= 10 && fase === 'juego'); }
      }

      /* ---------- cámara ---------- */
      const cm = { az: 0, el: .9, d: 30, x: 0, y: 0, z: 0 }, co = Object.assign({}, cm), JG = Object.assign({}, cm);
      let tMg = 0;
      const PTS = [];
      for (let i = 0; i < CB.pts.length; i++) { const q = CB.pts[i], dentroArco = Math.abs(q[0]) > XL + .1; PTS.push([q[0], 0, q[1]], [q[0], dentroArco ? 1.3 : 1.75, q[1]]); }
      for (const s of [1, -1]) PTS.push([s * XL, HB + .3, GW], [s * XL, HB + .3, -GW]);
      function encuadra() {
        const k = MINI.forma(Wd, Hh), hum0 = P.find(p => p.hum), vert = k < .5;
        const az = vert ? (hum0 && hum0.e === 0 ? -PI / 2 : PI / 2) : 0, el = vert ? MINI.mezcla(1.2, 1.02, k * 2) : MINI.mezcla(1.02, .9, (k - .5) * 2);
        azCam = az;
        const mg = MINI.margenes(X.dom, { hud: '.fb-hud', tactil: X.ent.humanos });
        Object.assign(JG, MINI.encuadre(cam, PTS, { az, el, W: Wd, H: Hh, margen: mg }));
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .4; cam.position.y += (Math.random() - .5) * sac * .4; cam.position.z += (Math.random() - .5) * sac * .3; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      function camara(dt, vb) {
        if (fase === 'podio') return;
        tMg -= dt; if (tMg <= 0 && fase !== 'intro') { tMg = .5; encuadra(); }
        let vel = 2.4;
        if (fase === 'intro') { const an = Math.min(1, cam.aspect / 1.4); cm.az = .35 + Math.sin(tv * .12) * .35; cm.el = .55; cm.d = 30 / Math.max(.5, an); cm.x = 0; cm.y = 0; cm.z = 0; vel = 5; }
        else if (fase === 'gol' && ultGol) { const k = .62; cm.az = JG.az + (azCam ? 0 : ultGol.lado * .22); cm.el = JG.el - .12; cm.d = JG.d * k; cm.x = ultGol.lado * (XL - 1.5) * .8; cm.y = .8; cm.z = 0; vel = 2.6; }
        else if (fase === 'repe' && vb) { cm.az = JG.az + (azCam ? .45 : .5 * -Math.sign(vb.x || 1)); cm.el = Math.max(.45, JG.el - .38); cm.d = Math.max(9, JG.d * .42); cm.x = vb.x * .85; cm.y = 1.1; cm.z = vb.z * .85; vel = 3.2; }
        else if (fase === 'remate' && ganE >= 0 && tFase > .9) {
          let x = 0, z = 0; MIE[ganE].forEach(i => { x += PV[i].g.position.x; z += PV[i].g.position.z; }); x /= MIE[ganE].length; z /= MIE[ganE].length;
          cm.x = x; cm.z = z; cm.y = 1; cm.d = Math.max(10, 8 / Math.min(1, cam.aspect)); cm.el = .5; cm.az = JG.az + .25; vel = 2;
        } else { Object.assign(cm, JG); cm.x += B.x * .03; cm.z += B.z * .02; if (fase === 'saque' || fase === 'cuenta') vel = 2.2; }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (cm.el - co.el) * k; co.d += (cm.d - co.d) * k; co.x += (cm.x - co.x) * k; co.y += (cm.y - co.y) * k; co.z += (cm.z - co.z) * k; co.az += angdif(co.az, cm.az) * k;
        pose();
      }

      /* ---------- sonidos ---------- */
      function silbato(nv = 1, largo = .3) {
        for (let k = 0; k < nv; k++) { const t0 = k * (largo + .1), l = k === nv - 1 && nv > 1 ? largo * 2 : largo; son.tono(2650, 2700, l, 'sine', .06, t0); son.tono(2950, 2900, l, 'triangle', .02, t0); for (let j = 0; j < l / .045; j++) son.ruido(.04, 2800, 3100, .025, 5, t0 + j * .045); }
      }
      const porra = (vol, dur = 2.6) => { son.ruido(dur, 650, 1050, vol, .45); son.ruido(dur * .8, 1400, 2300, vol * .4, .7, .1); son.ruido(dur * .6, 380, 300, vol * .5, .6, .05); };
      // música de fondo: batucada suave (bombo, caja y un agogó), propia
      const AGO = [0, 0, 1, 0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 2, 0, 0];
      function musica(dt) {
        if (!hayHum || (fase !== 'juego' && fase !== 'cuenta' && fase !== 'saque')) return; tComp -= dt; if (tComp > 0) return; if (tComp < -.4) tComp = 0;
        const apura = !oro && reloj < 10 && fase === 'juego';
        tComp += apura ? .118 : .135; const k = comp++, e = k % 16;
        if (e === 0 || e === 8) son.tono(72, 46, .22, 'sine', .11);
        if (e === 6 || e === 14) son.tono(64, 44, .18, 'sine', .07);
        if (e % 2 === 0) son.ruido(.05, 5200, 4200, e % 4 ? .012 : .022, 1.4);
        if (e === 4 || e === 12) son.ruido(.09, 1900, 1200, .03, .9);
        if (AGO[e]) son.tono(AGO[e] === 1 ? 784 : 587, AGO[e] === 1 ? 780 : 584, .1, 'triangle', .022);
        if (oro && e % 4 === 0) son.tono(1568, 1568, .06, 'sine', .015);
      }

      /* ---------- repetición: se guardan los últimos segundos (30 cuadros por segundo) ---------- */
      const RN = 120, RL = 9 + n * 6, REC = Array.from({ length: RN }, () => new Float32Array(RL)); let recK = 0, recN = 0, recA = 0;
      const R0 = 1.2, R1 = .3, RV = .65;   // desde cuánto antes del gol, hasta cuánto después y a qué velocidad
      let repT = 0; const vb = { x: 0, y: 0, z: 0 };
      function graba(dj) {
        recA += dj; if (recA < 1 / 30) return; recA = 0;
        const f = REC[recK]; recK = (recK + 1) % RN; recN = Math.min(RN, recN + 1);
        f[0] = t; f[1] = B.x; f[2] = B.y; f[3] = B.z; f[4] = bolaQ.x; f[5] = bolaQ.y; f[6] = bolaQ.z; f[7] = bolaQ.w; f[8] = bSq;
        PV.forEach((o, i) => { const b = 9 + i * 6; f[b] = o.g.position.x; f[b + 1] = o.g.position.z; f[b + 2] = o.yaw; f[b + 3] = MODOS.indexOf(o.modo); f[b + 4] = GES.indexOf(o.ges); f[b + 5] = o.sq; });
      }
      function cuadroRepe(dt) {
        repT += dt * RV; const tg = ultGol.t - R0 + repT;
        // los dos cuadros guardados alrededor de tg
        let a = null, b = null;
        for (let k = 0; k < recN; k++) { const f = REC[(recK - recN + k + RN) % RN]; if (f[0] <= tg) a = f; else { b = f; break; } }
        if (!a) a = b; if (!b) b = a; if (!a) return;
        const u = b[0] > a[0] ? clamp((tg - a[0]) / (b[0] - a[0]), 0, 1) : 0;
        vb.x = a[1] + (b[1] - a[1]) * u; vb.y = a[2] + (b[2] - a[2]) * u; vb.z = a[3] + (b[3] - a[3]) * u;
        q1.set(a[4], a[5], a[6], a[7]); q2.set(b[4], b[5], b[6], b[7]); q1.slerp(q2, u);
        pelota.position.set(vb.x, RB + vb.y, vb.z); aplasta.quaternion.identity(); aplasta.scale.set(1, 1, 1); pelota.userData.m.quaternion.copy(q1);
        PV.forEach((o, i) => {
          const k = 9 + i * 6, x = a[k] + (b[k] - a[k]) * u, z = a[k + 1] + (b[k + 1] - a[k + 1]) * u, y = a[k + 2] + angdif(a[k + 2], b[k + 2]) * u, m = (u < .5 ? a : b)[k + 3], gs = (u < .5 ? a : b)[k + 4];
          o.g.position.set(x, 0, z); o.gy.rotation.y = y; o.fig.anim(ultGol.t + repT, MODOS[m] === undefined ? false : MODOS[m]); gesto(o, GES[gs] || 'feliz');
          o.porta.scale.set(1 + a[k + 5] * .12, 1 - a[k + 5] * .16, 1 + a[k + 5] * .12);
          o.aro.position.set(x, .03, z); pon(i, 0, 0, false);
        });
        // al cruzar la línea en la repetición, la red se infla otra vez
        if (tg >= ultGol.t && tg - dt * RV < ultGol.t) { const r = redes.find(q => q.s === ultGol.lado); if (r) { r.k = 1; r.z = ultGol.z; } son.ruido(.5, 900, 400, .08, .7); }
      }

      /* ---------- cada cuadro ---------- */
      function cuadro(dt, dj) {
        if ((nCu++ & 1) === 0 || fase === 'podio' || fase === 'remate') sol.shadow.needsUpdate = true;
        sac = Math.max(0, sac - dt * 2.6); nSon = 0; if (tCart > 0) tCart -= dt;
        // tubos inflados que se desinflan
        let algo = false; for (const s of tramos) if (s.p > 0) { s.p = Math.max(0, s.p - dt * 2.6); algo = true; s.pp = true; } else if (s.pp) { s.pp = false; algo = true; }
        if (algo) pintaTubos();
        // redes
        for (const r of redes) {
          if (r.k <= 0 && !r.vivo) continue; r.k = Math.max(0, r.k - dt * 1.6); r.vivo = r.k > 0;
          const p = r.fondo.geometry.attributes.position, a = p.array, e = Math.sin((1 - r.k) * 14) * r.k;
          for (let i = 0; i < p.count; i++) { const lx = r.base[i * 3], ly = r.base[i * 3 + 1], wz = r.s > 0 ? -lx : lx, d2 = (wz - r.z) ** 2 + (ly + .6 - 1) ** 2; a[i * 3 + 2] = r.base[i * 3 + 2] + Math.exp(-d2 * .7) * e * .9; }
          p.needsUpdate = true;
        }
        // ondas
        for (const o of ondas) { if (o.t > .45) { if (o.m.visible) o.m.visible = false; continue; } o.t += dt; const k = o.t / .45; o.m.scale.setScalar(o.s * (.5 + k * 1.6)); o.m.material.opacity = (1 - k) * .8; }
        // la porra
        {
          const ex = fase === 'gol' || fase === 'repe' || fase === 'remate' || fase === 'podio';
          for (let i = 0; i < fans.length; i++) {
            const f = fans[i]; f.vy -= 18 * dt; f.yy = Math.max(0, f.yy + f.vy * dt); if (f.yy === 0) { f.vy = 0; if (f.salto > 0) { f.salto--; f.vy = 3 + Math.random() * 1.6; } else if (ex && Math.random() < dt * 1.5) f.vy = 1.5; }
            const y = f.y + f.yy + .04 * Math.sin(tv * 2.2 + f.f);
            ob.position.set(f.x, y + .45, f.z); ob.quaternion.identity(); ob.scale.set(1, 1, 1); ob.rotation.z = .08 * Math.sin(tv * 1.7 + f.f); ob.updateMatrix(); fans.c.setMatrixAt(i, ob.matrix);
            ob.position.set(f.x, y + 1.02, f.z); ob.updateMatrix(); fans.h.setMatrixAt(i, ob.matrix);
          }
          fans.c.instanceMatrix.needsUpdate = true; fans.h.instanceMatrix.needsUpdate = true;
        }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        musica(dt); pintaReloj();
        if (hayHum && fase === 'juego') { tPub -= dt; if (tPub <= 0) { tPub = 1.8 + Math.random(); son.ruido(2.2, 700, 620, .014, .5); } }
        if (fase === 'repe' && ultGol) { cuadroRepe(dt); ch.tick(dt); camara(dt, vb); return; }
        // pelota: rueda según lo que avanzó, y se aplasta contra las paredes
        {
          const sp = Math.hypot(B.vx, B.vz);
          if (sp > .01 && dj > 0) { v4.set(B.vz, 0, -B.vx).normalize(); q1.setFromAxisAngle(v4, sp * dj / RB); bolaQ.premultiply(q1); }
          bSq = Math.max(0, bSq - dt * 3.2);
          pelota.position.set(B.x, RB * (1 - bSq * .5) + B.y, B.z);
          const sq = bSq * Math.sin(Math.min(1, (.25 - bSq) * 30)) * 0 + bSq;
          aplasta.quaternion.setFromUnitVectors(v3.set(1, 0, 0), v4.set(bSqN[0], 0, bSqN[1])); aplasta.scale.set(1 - sq, 1 + sq * .45, 1 + sq * .45);
          q2.copy(aplasta.quaternion).invert(); pelota.userData.m.quaternion.copy(q2).multiply(bolaQ);
          if (sp > 9 && dj > 0 && Math.random() < .5) ch.emite(B.x - B.vx / sp * RB * .8, .1, B.z - B.vz / sp * RB * .8, { n: 1, col: ['#e8f5d8', '#b7e08f'], vel: .5, arriba: 1, tam: .14, vida: .35, g: 6 });
        }
        if (dj > 0 && (fase === 'juego' || fase === 'gol')) graba(dj);
        // muñecos
        P.forEach((p, i) => muneco(p, PV[i], i, dt, dj)); ponNombres(dt);
        if (fase === 'remate' && tFase > .9) {
          tConf -= dt; if (tConf <= 0 && ganE >= 0) { tConf = .07; const o = PV[MIE[ganE][Math.floor(Math.random() * MIE[ganE].length)]]; ch.emite(o.g.position.x, 5.2, o.g.position.z, { n: 4, col: [EQC[ganE], '#ffffff', '#ffd23f', EQC[ganE]], vel: 2.2, arriba: 1, tam: .12, vida: 2.2, g: 5, plano: true, rx: 4 }); }
        }
        ch.tick(dt); camara(dt);
      }
      function muneco(p, o, i, dt, dj) {
        o.g.position.set(p.x, 0, p.z);
        const sp = Math.hypot(p.vx, p.vz), im = Math.hypot(p.ctl.x, p.ctl.z);
        const obj = p.emb > 0 || im > .25 ? p.mira : sp > 1 ? Math.atan2(p.vx, p.vz) : o.yaw;
        o.yaw += angdif(o.yaw, obj) * Math.min(1, dt * 14); o.gy.rotation.y = o.yaw;
        o.sq = Math.max(0, o.sq - dt * 4);
        let modo = false, ges = 'feliz';
        const gano = (fase === 'gol' && ultGol && ultGol.e === p.e) || (fase === 'remate' && p.e === ganE), perdio = (fase === 'gol' && ultGol && ultGol.e !== p.e) || (fase === 'remate' && p.e !== ganE);
        if (gano) { modo = 'festeja'; ges = 'risa'; if (fase === 'remate' && tFase > .9) o.yaw += angdif(o.yaw, azCam + (azCam ? 0 : 0)) * Math.min(1, dt * 5); }
        else if (perdio) { modo = 'triste'; ges = 'triste'; }
        else if (p.atur > 0) { modo = 'cae'; ges = 'wow'; }
        else if (p.emb > 0) { modo = 'empuja'; ges = 'enojo'; }
        else if (fase === 'saque') { modo = 'corre'; }
        else if (sp > 4.2) modo = 'corre';
        else if (sp > .5) modo = true;
        o.modo = modo; o.fig.anim(tv, modo); gesto(o, ges);
        o.porta.position.y = gano && fase === 'remate' ? Math.abs(Math.sin(tv * 5 + i)) * .3 : 0;
        o.porta.rotation.z = p.atur > 0 ? Math.sin(tv * 30) * .12 : 0; o.porta.rotation.x += ((p.emb > 0 ? .32 : 0) - o.porta.rotation.x) * Math.min(1, dt * 16);
        o.porta.scale.set(1 + o.sq * .12, 1 - o.sq * .16, 1 + o.sq * .12);
        // aro
        const enC = fase !== 'intro' && fase !== 'podio';
        o.aro.visible = enC && fase !== 'remate'; o.aro.position.set(p.x, .03, p.z); o.ua.k.value = 1 - p.cd / (DASH_CD * p.bo.cd); o.ua.mira.value = o.yaw;
        o.aro.scale.setScalar(p.cd <= 0 ? 1 + .04 * Math.sin(tv * 7 + i) : .92);
        if (p.emb > 0 && dj > 0 && Math.random() < .7) ch.emite(p.x, .2, p.z, { n: 1, col: ['#ffffff', '#e8f5d8', p.j.col], vel: .8, arriba: 1.2, tam: .14, vida: .3, g: 4 });
        else if (sp > 4.5 && dj > 0 && Math.random() < dt * 10) ch.emite(p.x, .05, p.z, { n: 1, col: ['#dff0c8', '#b7e08f'], vel: .5, arriba: .8, tam: .09, vida: .3, g: 5 });
        // nombre arriba de la cabeza
        const s = MINI.aPantalla(p.x, o.H + .55, p.z, cam, Wd, Hh), e = etq[i]; e.x = s[0]; e.y = s[1]; e.v = enC && s[2] && fase !== 'remate' && fase !== 'gol';
      }
      // los nombres no se enciman: el de más arriba en la pantalla sube lo que haga falta
      const etq = P.map(() => ({ x: 0, y: 0, v: false, w: 60, h: 26 })), orEt = P.map((p, i) => i); let tEt = 0;
      function ponNombres(dt) {
        tEt -= dt; if (tEt <= 0 && conDom) { tEt = 1; const ls = X.dom.querySelectorAll('.mn-nom'); ls.forEach((l, i) => { if (etq[i] && l.offsetWidth > 0) { etq[i].w = l.offsetWidth; etq[i].h = l.offsetHeight; } }); }
        orEt.sort((a, b) => etq[b].y - etq[a].y);
        for (let k = 0; k < orEt.length; k++) {
          const a = etq[orEt[k]]; if (!a.v) continue; a.x = clamp(a.x, a.w / 2 + 4, Wd - a.w / 2 - 4);
          for (let r = 0; r < 3; r++) { let mov = false; for (let j = 0; j < k; j++) { const b = etq[orEt[j]]; if (!b.v) continue; if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 2 && a.y > b.y - b.h - 2) { a.y = b.y - b.h - 2; mov = true; } } if (!mov) break; }
        }
        P.forEach((p, i) => pon(i, etq[i].x, etq[i].y, etq[i].v));
      }

      /* ---------- podio: en medio de la cancha, el equipo ganador arriba ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g);
        if (hud) hud.hidden = true; if (cartelE) { cartelE.remove(); cartelE = null; } if (repeE) repeE.classList.remove('fb-on');
        P.forEach((p, i) => { pon(i, 0, 0, false); PV[i].aro.visible = false; });
        const gan = ord.filter(i => P[i].e === ganE), per = ord.filter(i => P[i].e !== ganE), sp = cam.aspect < 1 ? 1.15 : 1.35;
        const bloque = (lista, x0, h, c, c2) => {
          const w = lista.length * sp + .5, g = G(at(caja(w, h, 1.7, c, .12), 0, h / 2, 0), at(caja(w + .08, .1, 1.78, c2, .3), 0, h - .04, 0)); const m = malla(g); m.position.x = x0; pod.g.add(m);
          lista.forEach((pi, k) => { const o = PV[pi], x = x0 + (k - (lista.length - 1) / 2) * sp; o.g.position.set(x, h, 0); o.yaw = 0; o.gy.rotation.y = 0; o.porta.rotation.set(0, 0, 0); o.porta.position.y = 0; o.porta.scale.set(1, 1, 1); pod.items.push({ o, gan: c === '#ffd23f', k, h, x }); });
          return w;
        };
        const wg = gan.length * sp + .5, wp = per.length * sp + .5, x0 = -(wg + wp + .3) / 2;
        bloque(gan, x0 + wg / 2, 1.1, '#ffd23f', '#ffffff'); bloque(per, x0 + wg + .3 + wp / 2, .45, '#dfe4ea', '#ffffff');
        pod.ancho = (wg + wp + .3) / 2 + .5; pintaTubos();
        // la copa junto a los ganadores
        { const c = G(at(cil(.22, .3, .18, '#c98f55', 14), 0, .09, 0), at(cil(.05, .08, .35, '#ffc93d', 10), 0, .35, 0), at(cil(.36, .14, .5, '#ffc93d', 18), 0, .75, 0), rt(at(pz(new T.TorusGeometry(.16, .045, 8, 16, PI), '#ffc93d'), -.36, .78, 0), 0, 0, PI / 2), rt(at(pz(new T.TorusGeometry(.16, .045, 8, 16, PI), '#ffc93d'), .36, .78, 0), 0, 0, -PI / 2)); const m = malla(c); m.position.set(x0 + wg / 2, 1.1, .55); m.scale.setScalar(1.05); pod.g.add(m); pod.copa = m; }
        // la pelota descansa a un lado
        B.x = x0 - 1.7; B.z = -1.2; B.y = 0; B.vx = B.vz = 0; pelota.position.set(B.x, RB, B.z);
        for (const f of fans) f.salto = 5;
        son.notas([523, 659, 784, 1047], .13); porra(.12, 2.4);
        sac = 0; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360); pod.g.getWorldPosition(v3);
        co.az = 0; co.el = .2;
        if (asp <= 1.25) { const fr = Math.min(.5, (pod.items.length * 48 + 190) / Hh); co.d = Math.max(9, (pod.ancho + 1) / (tf * asp)); co.x = v3.x; co.z = v3.z; co.y = v3.y + 1.3 - fr * co.d * tf * .2; pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, Wd * .38) : Math.min(360, Wd * .4), f = Math.min(1, Math.max(.45, 1 - (pw + Wd * .035 + 16) / Wd));
        co.d = Math.max(9, (pod.ancho + 1.4) / (tf * asp * f)); const off = (1 - f) * co.d * tf * asp; co.x = v3.x + off; co.z = v3.z; co.y = v3.y + 1.25; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite(ra(-4, 4), 7, ra(-3, 3), { n: 3, col: [EQC[ganE], '#ffd23f', '#ffffff', EQC[ganE], '#ff7ac0'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        if (pod.copa) pod.copa.rotation.y += dt * .8;
        for (const it of pod.items) {
          const o = it.o;
          if (it.gan) { o.fig.anim(tv + it.k * .4, 'festeja'); gesto(o, 'risa'); o.g.position.y = it.h + Math.abs(Math.sin(tv * 5 + it.k * 1.3)) * .25; }
          else { o.fig.anim(tv + it.k, it.k ? false : 'triste'); gesto(o, it.k ? 'feliz' : 'triste'); if (it.k && o.arms.length) o.arms[0].rotation.z = 2.3 + .25 * Math.sin(tv * 9); }
        }
        encPodio();
      }

      return {
        cuadro, podio, silbato,
        tam(w, h) { Wd = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase === 'intro') { camara(0); Object.assign(co, cm); pose(); } else if (fase === 'podio' && pod) encPodio(); else { Object.assign(co, JG); pose(); } },
        muestraHud() { if (hud) hud.hidden = false; tMg = 0; },
        largoRepe: () => (R0 + R1) / RV,
        carrerita(p) { if (nSon++ < 4) son.ruido(.16, 500, 2200, p.hum ? .08 : .04, .8); PV[p.i].sq = .3; ch.emite(p.x, .1, p.z, { n: 5, col: ['#ffffff', '#dff0c8'], vel: 1.6, arriba: 1, tam: .14, vida: .35, g: 5 }); },
        patada(p, pw, x, z, ux, uz) {
          const k = clamp(pw / 14, 0, 1.3);
          son.tono(150, 48, .22, 'sine', .22 + k * .1); son.ruido(.09, 1400, 300, .16, .8); son.tono(420, 180, .07, 'triangle', .05);
          ch.emite(x, RB * .9, z, { n: 10 + Math.round(k * 8), col: ['#ffffff', '#ffe27a', p.j.col, EQC[p.e]], vel: 3 + k * 3, arriba: 2.5, tam: .14, vida: .45 });
          onda(B.x, B.z, 1.5 + k, '#ffffff'); bSq = Math.max(bSq, .18); bSqN = [ux, uz]; PV[p.i].sq = .5;
          sac = Math.max(sac, p.hum ? .28 : .14); if (p.hum || pw > 12.5) alto = Math.max(alto, .045);
          if (fans.length) for (const f of fans) if (Math.random() < .15) f.salto = 1;
        },
        golpecito(p, vn) { if (nSon++ < 3) son.tono(120, 70, .1, 'sine', clamp(vn * .02, .02, .08)); },
        bote(v) { if (nSon++ < 3) son.tono(110, 60, .12, 'sine', clamp(v * .02, .03, .12)); if (v > 3) ch.emite(B.x, .05, B.z, { n: 6, col: ['#dff0c8', '#b7e08f', '#ffffff'], vel: 2, arriba: 1.2, tam: .12, vida: .35 }); },
        pared(vn, cx, cz, nx, nz) {
          if (vn < 1) return; const k = clamp(vn / 12, 0, 1);
          for (const s of tramos) { const d = Math.hypot(s.x - cx, s.z - cz); if (d < 2.2) s.p = Math.max(s.p, k * (1 - d / 2.2) * 1.4); }
          bSq = Math.max(bSq, k * .22); bSqN = [nx, nz];
          if (nSon++ < 4) { son.tono(170 + vn * 8, 320 + vn * 16, .2, 'triangle', .04 + k * .1); son.tono(95, 70, .18, 'sine', .05 + k * .08); }
          if (vn > 4) { ch.emite(cx, 1, cz, { n: 4 + Math.round(k * 8), col: ['#ffffff', '#ffe9a8'], vel: 2 + k * 2, arriba: 2, tam: .12, vida: .4 }); sac = Math.max(sac, k * .25); }
        },
        palo(vn, q) { son.tono(1250, 1240, .7, 'sine', .07); son.tono(1830, 1820, .5, 'sine', .04); son.tono(2410, 2400, .35, 'sine', .025); son.tono(300, 220, .9, 'sine', .05, .15); son.ruido(1, 520, 340, .06, .6, .1); avisa('¡Al palo!', '#8a776b', 1100); sac = Math.max(sac, .3); ch.emite(q[0], 1.4, q[1], { n: 10, col: ['#ffffff', '#ffe27a'], vel: 3, arriba: 3, tam: .12, vida: .45 }); },
        boing(x, z, gx, gz) { son.tono(160, 520, .32, 'triangle', .1); son.tono(80, 260, .3, 'sine', .06); for (const s of tramos) { const d = Math.hypot(s.x - x, s.z - z); if (d < 3) s.p = Math.max(s.p, 1.6 * (1 - d / 3)); } ch.emite(x, 1, z, { n: 10, col: ['#ffffff', '#ffe9a8'], vel: 3, arriba: 3, tam: .14, vida: .5 }); avisa('¡Boing!', '#e0920a', 800); },
        salto() { son.tono(200, 640, .3, 'triangle', .08); ch.emite(B.x, .1, B.z, { n: 10, col: ['#dff0c8', '#ffffff'], vel: 2.5, arriba: 2, tam: .14, vida: .45 }); },
        empujon(E, Q, ambos) {
          if (nSon++ < 4) { son.tono(240, 90, .16, 'sine', .14); son.ruido(.1, 1800, 600, .09, 1.1); son.tono(620, 380, .1, 'square', .025, .05); }
          ch.emite((E.x + Q.x) / 2, 1, (E.z + Q.z) / 2, { n: 12, col: ['#ffffff', '#ffe27a', E.j.col, Q.j.col], vel: 3.5, arriba: 3, tam: .13, vida: .45 });
          PV[E.i].sq = .6; PV[Q.i].sq = .7; sac = Math.max(sac, (E.hum || Q.hum) ? .3 : .12); if (E.hum || Q.hum) alto = Math.max(alto, .05);
          if (Q.hum && !ambos) avisa('¡' + E.j.n + ' te empujó!', E.j.col, 900);
        },
        gol(g, sinCartel) {
          const c = EQC[g.e], r = redes.find(q => q.s === g.lado); if (r) { r.k = 1; r.z = g.z; }
          sac = .75; alto = .09;
          son.tono(90, 40, .6, 'sine', .25); son.ruido(.4, 1200, 300, .2, .7); porra(.2, 3);
          son.notas([523, 659, 784, 1047, 1319], .09, 'square', .045); son.tono(233, 233, .55, 'square', .05, .5); son.tono(294, 294, .55, 'square', .05, .5); son.tono(349, 349, .9, 'square', .05, 1.05);
          // cañones de confeti detrás del arco
          for (const z of [-1, 1]) { const x = g.lado * (XL + GD + .9), zz = z * (GW + .9); for (let k = 0; k < 3; k++) ch.emite(x, 1.1, zz, { n: 30, col: [c, c, '#ffffff', '#ffd23f', EQC2[g.e]], vel: 2.2, arriba: 9 + k * 2, tam: .13, vida: 2.6, g: 6, plano: true, dx: -g.lado * 2.4, dz: -z * .8 }); }
          ch.emite(g.x, 1.2, g.z, { n: 26, col: ['#ffffff', '#ffe27a', c], vel: 5, arriba: 4, tam: .16, vida: .6 });
          for (const f of fans) f.salto = f.e === g.e ? 5 : 0;
          const sc = marc[0] + ' a ' + marc[1];
          if (golE[g.e]) { golE[g.e].textContent = marc[g.e]; golE[g.e].classList.remove('fb-sube'); void golE[g.e].offsetWidth; golE[g.e].classList.add('fb-sube'); }
          if (sinCartel) return;
          if (g.auto) cartel('¡Autogol!', 'Punto para ' + nomEq(g.e) + ' · ' + sc, '#ffffff', EQC2[g.e]);
          else cartel('¡GOOOL!', (g.autor ? g.autor.j.n + ' · ' : '') + EQN[0] + ' ' + marc[0] + ' – ' + marc[1] + ' ' + EQN[1], c === EQC[0] ? '#9cc8ff' : '#ffb3a8', EQC2[g.e]);
        },
        repe(on) {
          repT = 0;
          if (on) { if (cartelE) { cartelE.remove(); cartelE = null; tCart = 0; } if (repeE) repeE.classList.add('fb-on'); if (hud) hud.style.visibility = 'hidden'; son.ruido(.5, 300, 2200, .05, .7); son.tono(880, 440, .4, 'sine', .03); }
          else { if (repeE) repeE.classList.remove('fb-on'); if (hud) hud.style.visibility = ''; }
        },
        saque() { son.ruido(.35, 2200, 400, .04, .8); },
        oro() { silbato(2, .22); cartel('¡Gol de oro!', 'Empate: el próximo gol gana', '#ffd23f', '#8a5a00'); porra(.1, 2); pintaReloj(); },
        final(e, m, tq) {
          silbato(3, .26); porra(.2, 3.2);
          for (const f of fans) f.salto = f.e === e ? 6 : 0;
          const quienes = MIE[e].map(i => P[i].j.n).join(' y ');
          if (m === 'oro') cartel('¡Gol de oro!', 'Gana ' + nomEq(e) + ' · ' + marc[0] + ' a ' + marc[1], '#ffd23f', EQC2[e]);
          else if (m === 'toques' || m === 'suerte') cartel('¡Empate!', m === 'toques' ? 'Gana ' + nomEq(e) + ': más toques (' + tq[e] + ' a ' + tq[1 - e] + ')' : 'Gana ' + nomEq(e) + ' por sorteo', '#ffffff', EQC2[e]);
          else cartel(MIE[e].length === 1 ? '¡Gana ' + quienes + '!' : '¡Gana ' + EQN[e] + '!', MIE[e].length === 1 ? marc[0] + ' a ' + marc[1] : quienes + ' · ' + marc[0] + ' a ' + marc[1], EQC[e] === EQC[0] ? '#9cc8ff' : '#ffb3a8', EQC2[e]);
          son.notas([523, 659, 784, 1047], .12, 'triangle', .1);
        },
        cierra() {
          ch.cierra(); propios.forEach(x => x.dispose()); tubos.forEach(m => m.dispose()); if (fans.c) { fans.c.dispose(); fans.h.dispose(); } MINI.suelta(esc);
          if (conDom) { [hud, cartelE, repeE].forEach(e => e && e.remove()); X.dom.classList.remove('fb-raiz'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (demo) { V.muestraHud(); }
      else {
        X.ui.intro({ titulo: 'Golazo Gigante', regla: solo >= 0 ? 'Fútbol de 2 contra 1 con una pelota enorme: métela en el arco del otro equipo. Quien juega solo corre un poco más y patea más fuerte. ¡Gana quien meta más goles en ' + TJ + ' segundos!' : MIE[0].length === 1 ? 'Fútbol de uno contra uno con una pelota enorme: métela en el arco del otro. ¡Gana quien meta más goles en ' + TJ + ' segundos!' : 'Fútbol de 2 contra 2 con una pelota enorme: empújala o patéala hasta el arco del otro equipo. ¡Gana el equipo con más goles en ' + TJ + ' segundos!', accion: 'patear', pista: 'Aprieta el botón para dar una carrerita: patea fuerte hacia donde miras y empuja a los rivales. Si terminan empatados, ¡gol de oro!', espera: 3600 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; V.silbato(1); });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (rg) {
          const ley = MINI.el('div', 'fb-ley'); rg.after(ley);
          // en «todos contra todos» la tarjeta no dice quién va con quién: aquí sí
          if (X.formato !== '2v2') { const eqs = MINI.el('div', 'fb-eqs'); rg.after(eqs); [0, 1].forEach(e => { const nm = MIE[e].map(i => jug[i].n || '?'); const b = MINI.el('span', null, EQN[e] + ': ' + (nm.length > 1 ? nm.slice(0, -1).join(', ') + ' y ' + nm[nm.length - 1] : nm[0]), eqs); b.style.background = EQC[e]; }); }
          [['pelota', 'Pelotota', 'pesa: empújala o patéala'], ['rayo', 'Carrerita', 'patea fuerte y empuja'], ['arco', 'Arco rival', 'el del otro color'], ['oro', 'Empate', 'gol de oro']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
        X.dom.querySelectorAll('.mn-tac .mn-nota').forEach(nd => { nd.textContent = 'Con el dedo: arrastra para correr; toca el botón para patear fuerte y empujar'; });
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, B, marc, goles, stats, EQ, MIE, NIV, get fase() { return fase; }, get t() { return tTot; }, get tJuego() { return t; }, get reloj() { return reloj; }, get oro() { return oro; }, get orden() { return orden; }, get hecho() { return hecho; }, get motivo() { return motivo; }, get ganE() { return ganE; },
        salta(s) { reloj = Math.max(0, s); }, auto(i, niv = 3) { P[i].auto = true; P[i].niv = niv; }
      }
    };
  }
})();
