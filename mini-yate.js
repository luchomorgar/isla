'use strict';
/* Minijuego "El Yate se Mueve".
   Todos van parados en la cubierta de un yate en alta mar (el mismo estilo que el yate de El Horizonte). Las olas lo mecen y la
   cubierta inclinada hace resbalar a todos hacia abajo. Cada ola avisa antes: suena la campana del timón, la ola grande se ve venir
   por el agua y unas flechas en el piso dicen hacia dónde vas a resbalar. Después de cada golpe el yate se regresa (se mece al otro lado).
   Un solo botón: muévete y apriétalo para dar un empujón corto; quieto y con el botón apretado te agarras del piso (casi no resbalas
   ni te mueven, pero se te cansan las manos: la rayita blanca de tu aro).
   Estorbos: una pelota de playa que rueda con la inclinación, dos tumbonas que se deslizan con las olas grandes y charcos donde el piso
   resbala (el primero, de una hielera volteada; los demás, de las olas que se meten por la borda).
   Dos vidas: la primera vez que caes al agua te avientan un salvavidas y vuelves a subir por la escalera de la popa; la segunda, te quedas
   flotando en tu salvavidas. Las olas crecen y al final llega la tormenta. Gana el último a bordo; el orden de las caídas da los lugares. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const sst = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  /* ---------- la cubierta (coordenadas del barco: x hacia la proa, z a estribor, la cubierta en y = 0) ---------- */
  const DY = 1.25;                              // altura de la cubierta sobre el mar, con el yate quieto
  const XS = -6.6, XB = 8.3, WM = 3.55, RQ = 1;  // popa, punta de la proa, media manga y radio de las esquinas de la popa
  const KX = 2.7, KR = .62;                     // el timón: un pedestal fijo en medio de la cubierta
  const CX0 = -.3;                              // el "centro" cómodo de la cubierta
  /* ---------- jugadores ---------- */
  const RJ = .4, VMAX = 4.2, KC = 9, AMAX = 9.5, GEF = 30, VTOPE = 10.5;   // radio; caminar: velocidad, qué tan pronto, fuerza de los pies; la inclinación empuja GEF·pendiente
  const EMB = 6.0, EMB_T = .26, EMB_CD = 1.45, M_EMB = 1.7, E_CH = .25;               // empujón: impulso, cuánto dura, recarga y cuánto "pesa" quien empuja
  const AGA_S = .25, AGA_G = .42, AGA_R = .21, AGA_MIN = .18, M_AGA = 3.4; // agarrarse: cuánto resbalas, gasto y recarga de fuerza por segundo, lo mínimo para volver a agarrarte, peso
  const PARA = RJ * .8, V_SAL = 3.6, P_TIP = 7.2, T_TIP = .2, T_BORDE = .3, SALVA_F = .3;   // la borda: te detiene si llegas despacio; te tira si llegas rápido o si la pendiente pasa de P_TIP
  const VIDAS = 2, T_RESP = 3.6, T_INV = 1.6;   // vidas, cuánto tardas en volver a subir, y cuánto rato no te pueden tirar al volver
  /* ---------- las olas ---------- */
  const T_OLA0 = 3.2, T_TORM = 46, T_MAX = 88;  // primer aviso, la tormenta, y el límite por si nadie se cae
  const WZ = 2.25, ZZ = .16, WXp = 2.9, ZXp = .22, KW = .005, SMAX = .56;   // bamboleo de lado y de proa a popa; peso de la gente en la cubierta
  const EZ = Math.exp(ZZ * PI / 2), EX = Math.exp(ZXp * PI / 2);
  /* ---------- estorbos ---------- */
  const RBo = .52, MBo = .5;                    // la pelota
  const SHL = .78, SR = .36, MS = 2.2, S_ARR = 4.6;   // tumbona: media largo, radio, peso, pendiente para que se suelte
  const PASO = 1 / 120;
  // Máquinas: fácil (torpe), normal, difícil (lista pero no perfecta) y "persona buena" (solo para medir el balance).
  //   reac = cada cuánto deciden · atento = ven venir la ola · prep = se acomodan del lado bueno · ruido = qué tan chueco apuntan
  //   emb = ganas de empujar · alcance = desde qué tan lejos empujan · cuida = no empujar hacia su propia orilla · aga = se agarran cuando hace falta
  //   agaT = qué tan a destiempo se agarran · salva = se agarran de la borda cuando se tambalean · moja = evitan los charcos · pasea = caminan sin sentido
  const NIV = [
    { reac: .42, atento: .45, prep: .45, ruido: .55, emb: .26, alcance: 1.5, cuida: .25, aga: .3, agaT: .45, salva: .08, moja: .2, pasea: .45, ve: .3 },
    { reac: .26, atento: .72, prep: .75, ruido: .25, emb: .62, alcance: 1.75, cuida: .65, aga: .55, agaT: .28, salva: .22, moja: .65, pasea: .08, ve: .7 },
    { reac: .16, atento: .95, prep: 1, ruido: .1, emb: .85, alcance: 1.95, cuida: 1, aga: .9, agaT: .13, salva: .58, moja: 1, pasea: 0, ve: 1 },
    { reac: .24, atento: .95, prep: .9, ruido: .14, emb: .8, alcance: 1.85, cuida: .9, aga: .88, agaT: .17, salva: .6, moja: .9, pasea: 0, ve: .9 }
  ];

  // el contorno de la cubierta: media manga en cada x
  const smP = x => WM - .1 * (x / XS) * (x / XS);
  function semi(x) {
    if (x < XS || x > XB) return 0;
    if (x < XS + RQ) { const u = XS + RQ - x; return smP(XS + RQ) - RQ + Math.sqrt(Math.max(0, RQ * RQ - u * u)); }
    if (x <= 0) return smP(x);
    return smP(0) * Math.pow(Math.max(0, 1 - Math.pow(x / XB, 2.3)), .6);
  }
  const NB = 40, BX = [], BZ = [];
  for (let i = 0; i <= NB; i++) { const x = XS + (XB - XS) * (1 - Math.cos(PI * i / NB)) / 2; BX.push(x); BZ.push(semi(x)); }
  const SEG = [[XS, 0, BX[0], BZ[0]]]; for (let i = 0; i < NB; i++) SEG.push([BX[i], BZ[i], BX[i + 1], BZ[i + 1]]);
  const dentro = (x, z) => x >= XS && x <= XB && Math.abs(z) <= semi(x);
  // la orilla más cercana: d (positivo adentro) y la normal hacia afuera
  const OR = { d: 0, nx: 0, nz: 0 };
  function orilla(x, z) {
    const sz = z < 0 ? -1 : 1, az = Math.abs(z); let best = 1e9, cx = 0, cz = 0;
    for (const s of SEG) {
      const ex = s[2] - s[0], ez = s[3] - s[1], l2 = ex * ex + ez * ez; let k = l2 > 1e-9 ? ((x - s[0]) * ex + (az - s[1]) * ez) / l2 : 0; k = k < 0 ? 0 : k > 1 ? 1 : k;
      const px = s[0] + ex * k, pz = s[1] + ez * k, d2 = (x - px) * (x - px) + (az - pz) * (az - pz); if (d2 < best) { best = d2; cx = px; cz = pz; }
    }
    const d = Math.sqrt(best), en = dentro(x, z); let nx = en ? cx - x : x - cx, nz = en ? cz - az : az - cz; const l = Math.hypot(nx, nz);
    if (l > 1e-6) { nx /= l; nz /= l; } else { nx = 0; nz = 1; }
    OR.d = en ? d : -d; OR.nx = nx; OR.nz = nz * sz; return OR;
  }
  // cuánto camino hay desde (x, z) hasta la orilla, yendo en la dirección (ux, uz)
  function rayo(x, z, ux, uz) { for (let s = .25; s < 15; s += .25) if (!dentro(x + ux * s, z + uz * s)) return s - .12; return 15; }

  const SVG = {
    campana: '<svg viewBox="0 0 48 40"><path d="M8 11q-3.5 5 0 10M40 11q3.5 5 0 10" fill="none" stroke="#ff7a2e" stroke-width="3" stroke-linecap="round"/><path d="M24 4.5c-6.6 0-9.6 5.4-9.6 12v6.6L10.5 28h27l-3.9-4.9v-6.6c0-6.6-3-12-9.6-12z" fill="#ffc93d" stroke="#a86d00" stroke-width="2.4" stroke-linejoin="round"/><circle cx="24" cy="32.5" r="3.6" fill="#a86d00"/><path d="M19 10q2-2.4 5-2.6" fill="none" stroke="#fff3c4" stroke-width="2.2" stroke-linecap="round"/></svg>',
    flechas: '<svg viewBox="0 0 48 40"><path d="M5 9l9 11-9 11M18 9l9 11-9 11M31 9l9 11-9 11" fill="none" stroke="#ff7a2e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pelota: '<svg viewBox="0 0 48 40"><circle cx="24" cy="20" r="16.5" fill="#fff"/><path d="M24 20V3.5A16.5 16.5 0 0 1 38.3 11.8z" fill="#ff5a4f"/><path d="M24 20l14.3 8.3A16.5 16.5 0 0 1 24 36.5z" fill="#3b9cf2"/><path d="M24 20H7.5A16.5 16.5 0 0 1 12.3 8.3z" fill="#ffd23f"/><path d="M24 20l-11.7 11.7A16.5 16.5 0 0 1 7.5 20z" fill="#39c06f"/><circle cx="24" cy="20" r="16.5" fill="none" stroke="#43342c" stroke-width="2.4"/><circle cx="24" cy="20" r="3.2" fill="#fff" stroke="#43342c" stroke-width="1.8"/></svg>',
    tumbona: '<svg viewBox="0 0 48 40"><path d="M6 27h25l9-13" fill="none" stroke="#27456f" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 23h22" stroke="#f2b56b" stroke-width="4" stroke-linecap="round"/><path d="M10 28v6M28 28v6" stroke="#8a93a3" stroke-width="3" stroke-linecap="round"/><path d="M3 37h7M38 37h7" stroke="#ff7a2e" stroke-width="2.6" stroke-linecap="round"/></svg>',
    charco: '<svg viewBox="0 0 48 40"><path d="M7 27c0-5 6-7 11-6.5 4-3.5 12-3 15 .5 5-.5 9 2 9 5.5 0 4.5-8 6.5-18 6.5S7 31.5 7 27z" fill="#9ad9f5" stroke="#3b9cf2" stroke-width="2.2"/><path d="M16 25.5q4-2 8-.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M24 4c3 5 5 7.5 5 10a5 5 0 0 1-10 0c0-2.5 2-5 5-10z" fill="#3b9cf2"/></svg>',
    ola: '<svg viewBox="0 0 48 40"><path d="M3 30c6 0 8-5 12-11s10-10 17-8c-5 1-7 6-4 9s9 2 11-1c1 7-4 13-12 13H3z" fill="#3b9cf2" stroke="#1d5f9e" stroke-width="2.2" stroke-linejoin="round"/><path d="M27 14c-3 1.5-4 5-1 7" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M3 35h42" stroke="#9ad9f5" stroke-width="3" stroke-linecap="round"/></svg>',
    boya: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.6" fill="none" stroke="#fff" stroke-width="4.6"/><circle cx="10" cy="10" r="6.6" fill="none" stroke="#ff5a4f" stroke-width="4.6" stroke-dasharray="5.18 5.18"/><circle cx="10" cy="10" r="8.9" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="1"/></svg>'
  };
  const CSS = `
.yt-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 9px; animation: yt-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.yt-lado { display: flex; gap: 9px; }
.yt-j { display: flex; align-items: center; gap: 7px; background: var(--pan); border-radius: 99px; padding: 6px 12px 6px 9px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(20, 50, 90, .25); transition: opacity .35s, filter .35s, transform .35s; }
.yt-j > b { font-size: 16.5px; white-space: nowrap; max-width: 96px; overflow: hidden; text-overflow: ellipsis; }
.yt-pto { flex: none; width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.yt-vid { display: flex; gap: 2px; }
.yt-vid svg { display: block; width: 19px; height: 19px; transition: filter .3s, opacity .3s, transform .3s; }
.yt-vid svg.yt-no { filter: grayscale(1); opacity: .35; transform: scale(.82); }
.yt-lug { font: 600 16px Fredoka, Nunito, sans-serif; color: var(--dim); }
.yt-lug:empty { display: none; }
.yt-j.yt-out { opacity: .6; filter: grayscale(.85); transform: scale(.93); }
.yt-j.yt-pega { animation: yt-tiembla .45s; }
.yt-mar { display: flex; align-items: center; gap: 7px; background: #1d4f7c; color: #fff; border-radius: 99px; padding: 5px 13px 5px 7px; box-shadow: 0 3px 0 #10314f, 0 8px 18px rgba(10, 30, 60, .35); transition: background .4s; }
.yt-mar svg { display: block; width: 30px; height: 25px; }
.yt-pips { display: grid; grid-template-columns: repeat(6, 6px); gap: 3px; }
.yt-pips i { display: block; width: 6px; height: 13px; border-radius: 3px; background: rgba(255, 255, 255, .22); transition: background .3s; }
.yt-pips i.yt-on { background: #7fdcff; } .yt-pips i.yt-on:nth-child(n+3) { background: #ffd23f; } .yt-pips i.yt-on:nth-child(n+5) { background: #ff6a4f; }
.yt-mar.yt-torm { background: #4a3a7c; box-shadow: 0 3px 0 #2a1f4f, 0 8px 22px rgba(60, 30, 120, .45); }
.yt-mar.yt-alerta { animation: yt-late .3s ease-in-out infinite; }
.yt-ola { position: absolute; left: 0; top: 0; width: 76px; height: 76px; margin: -38px 0 0 -38px; display: grid; place-items: center; border-radius: 50%; background: rgba(255, 251, 246, .94); box-shadow: 0 0 0 5px #ff7a2e, 0 10px 24px rgba(10, 30, 60, .35); animation: yt-late .35s ease-in-out infinite; will-change: transform; }
.yt-ola svg { width: 50px; height: 42px; }
.yt-ola b { position: absolute; bottom: -24px; left: 50%; transform: translateX(-50%); font: 600 17px/1 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 5px #b8441a; paint-order: stroke fill; white-space: nowrap; }
.yt-cartel { position: absolute; left: 50%; top: 31%; transform: translate(-50%, -50%); text-align: center; white-space: nowrap; animation: yt-cartel 2.6s both; }
.yt-cartel b { display: block; font: 600 min(clamp(40px, 10.5vh, 96px), 13vw)/1 Fredoka, Nunito, sans-serif; color: var(--c, #ffd23f); -webkit-text-stroke: 10px #173a5e; paint-order: stroke fill; text-shadow: 0 8px 0 rgba(10, 30, 60, .3); }
@media (max-aspect-ratio: 3/4) { .yt-cartel { white-space: normal; width: 94vw; text-align: center; text-wrap: balance; } }
.yt-cartel span { display: inline-block; margin-top: 10px; font: 600 clamp(17px, 4vh, 28px)/1.1 Fredoka, Nunito, sans-serif; color: #fff; background: #173a5e; border-radius: 99px; padding: 7px 18px 9px; box-shadow: 0 4px 0 #0c2238; }
.yt-rayo { position: absolute; inset: 0; background: #eef3ff; opacity: 0; pointer-events: none; }
.yt-rayo.yt-on { animation: yt-rayo .7s ease-out; }
.yt-ley { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 640px; }
.yt-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px; box-shadow: 0 3px 0 var(--borde); }
.yt-ley svg { display: block; width: 46px; height: 38px; }
.yt-ley b { font-size: 15.5px; line-height: 1.15; }
.yt-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.yt-raiz .mn-aviso { top: max(78px, calc(env(safe-area-inset-top, 0px) + 68px)); }
.yt-raiz .mn-emb::before { content: 'Empuja'; position: absolute; left: 50%; bottom: calc(100% + 22px); transform: translateX(-50%); font: 600 15px/1 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 4px rgba(16, 49, 79, .85); paint-order: stroke fill; white-space: nowrap; }
.yt-raiz .mn-emb::after { content: 'mantén: agárrate'; position: absolute; left: 50%; bottom: calc(100% + 5px); transform: translateX(-50%); font: 600 12.5px/1 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 3.5px rgba(16, 49, 79, .85); paint-order: stroke fill; white-space: nowrap; }
@keyframes yt-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes yt-late { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); } }
@keyframes yt-tiembla { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-4px) rotate(-3deg); } 60% { transform: translateX(4px) rotate(3deg); } }
@keyframes yt-rayo { 0% { opacity: 0; } 8% { opacity: .85; } 18% { opacity: .2; } 28% { opacity: .7; } 100% { opacity: 0; } }
@keyframes yt-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); animation-timing-function: cubic-bezier(.2, 1.4, .4, 1); } 12% { opacity: 1; transform: translate(-50%, -50%) scale(1.08) rotate(2deg); } 20% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 40% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); animation-timing-function: cubic-bezier(.5, 0, .3, 1); } 54% { opacity: 1; transform: translate(-50%, calc(-50% - var(--sube, 17vh))) scale(.58); } 88% { opacity: 1; transform: translate(-50%, calc(-50% - var(--sube, 17vh))) scale(.58); } 100% { opacity: 0; transform: translate(-50%, calc(-50% - var(--sube, 17vh) - 12px)) scale(.55); } }
@media (max-width: 900px) { .yt-hud:not(.yt-pocos) .yt-j > b { display: none; } .yt-hud, .yt-lado { gap: 6px; } }
@media (max-height: 520px) { .yt-hud { top: max(6px, env(safe-area-inset-top, 0px)); } .yt-j { padding: 4px 9px 4px 7px; } .yt-j > b { font-size: 14px; } .yt-pto { width: 15px; height: 15px; } .yt-vid svg { width: 16px; height: 16px; } .yt-mar { padding: 3px 10px 3px 5px; } .yt-mar svg { width: 24px; height: 20px; } .yt-pips i { height: 10px; width: 5px; } .yt-pips { grid-template-columns: repeat(6, 5px); gap: 2px; }
  .yt-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .yt-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .yt-ley svg { width: 32px; height: 27px; grid-row: 1 / 3; } .yt-ley b { font-size: 13.5px; } .yt-ley span { font-size: 11.5px; } .yt-raiz .mn-aviso { top: 52px; }
  .yt-cartel { top: 36%; } .yt-cartel b { font-size: clamp(32px, 9.5vh, 60px); -webkit-text-stroke-width: 8px; } .yt-cartel span { margin-top: 5px; font-size: 16px; padding: 5px 14px 7px; } .yt-ola { width: 60px; height: 60px; margin: -30px 0 0 -30px; } .yt-ola svg { width: 40px; height: 34px; } .yt-ola b { font-size: 14px; bottom: -19px; } }
@media (max-aspect-ratio: 5/4) { .yt-hud { flex-wrap: wrap; justify-content: center; width: calc(100% - 16px); row-gap: 7px; } .yt-mar { order: -1; margin: 0 30%; } .yt-lado { flex: 1 1 40%; justify-content: center; } .yt-lado:first-child { order: 1; justify-content: flex-end; } .yt-lado:last-child { order: 2; justify-content: flex-start; } .yt-ley { grid-template-columns: repeat(2, 1fr); } .yt-raiz .mn-aviso { top: 118px; } .yt-cartel { top: 34%; } .yt-cartel b { font-size: clamp(34px, 11vw, 64px); } }
@media (prefers-reduced-motion: reduce) { .yt-hud, .yt-ola, .yt-mar.yt-alerta { animation: none; } }
`;
  let hoja = null, usos = 0;

  MINI.registra({ id: 'yate', n: 'El Yate se Mueve', d: 'Las olas mecen el yate y todos resbalan: empuja a los demás al agua y agárrate cuando suene la campana. Gana el último a bordo.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(38, 16 / 9, .3, 900);

    /* ---------- estado del mar y del barco ---------- */
    const S = { x: 0, z: 0, vx: 0, vz: 0, hy: 0, vhy: 0 };   // pendiente de la cubierta (hacia dónde baja, en coordenadas del barco) y su velocidad; hy = sube y baja
    const olas = []; let sigOla = null, nOla = 0, ultOla = null, tGolpe = -9, torm = false, nivMar = 0;
    const charcos = [{ x: -1.3, z: -2.05, r: 1.45, vida: 1e9, max: 1e9, i: 0 }];   // el de la hielera volteada no se seca
    const pel = { x: -2.2, z: .2, vx: .35, vz: -.25, ult: null, tUlt: -9, gx: 0, gz: 0 };
    const sillas = [{ x: -4.3, z: -2.05, vx: 0, vz: 0, i: 0 }, { x: -4.3, z: 2.05, vx: 0, vz: 0, i: 1 }];

    /* ---------- jugadores ---------- */
    const asientos = n === 2 ? [[-1.7, -1.5], [-1.7, 1.5]] : [[-3.1, -1.45], [-3.1, 1.45], [.6, -1.6], [.6, 1.6]];
    const orden0 = asientos.map((_, k) => k).sort(() => Math.random() - .5);
    const P = jug.map((j, i) => {
      const [x, z] = asientos[orden0[i % asientos.length]];
      return { j, i, x, z, vx: 0, vz: 0, mira: z > 0 ? PI : 0, est: 'cub', vidas: VIDAS, cd: .6, emb: 0, atur: 0, inv: 0, aga: false, fuerza: 1, cansado: false, tip: 0, tB: 0, sal: { x: 0, z: 0 }, tc: 0, tF: 0, caidas: 0,
        ult: null, tUlt: -9, hum: j.humano, auto: false, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), ctl: { x: 0, z: 0, a: false, ap: false }, ia: { t: Math.random() * .3, obj: null, aga: -1, err: 0, salva: 1e9, hx: 0, hz: 0, tp: 0 }, dOut: 0 };
    });

    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, lento = 1, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, apuro = false, azCam = 0;
    const fin = new Promise(r => { finOk = r; }), fuera = [], bitacora = [];

    /* ---------- las olas: se avisan, pegan y el barco se mece ---------- */
    function programa(t0) {
      const k = clamp(t0 / T_TORM, 0, 1), tt = t0 >= T_TORM - .5;
      let A = tt ? Math.min(.56, .34 + .016 * (t0 - T_TORM)) : .11 + .21 * Math.pow(k, 1.15);
      const lead = tt ? 1.7 : 2.5 - .65 * k;
      let dx = 0, dz = 0; const r = Math.random(), lado = ultOla && ultOla.dz ? (Math.random() < .55 ? -Math.sign(ultOla.dz) : Math.sign(ultOla.dz)) : (Math.random() < .5 ? 1 : -1);
      if (r < .62) dz = lado; else if (r < .82) { dx = Math.random() < .5 ? 1 : -1; A = Math.min(.5, A * 1.3); } else { dx = Math.random() < .5 ? .7071 : -.7071; dz = lado * .7071; A *= 1.12; }
      const o = { id: nOla++, t0, tAv: t0 - lead, dx, dz, A, est: -1, ve: P.map(() => false) };
      olas.push(o); return o;
    }
    function olasPaso() {
      if (!sigOla) sigOla = programa(T_OLA0 + 2.5);
      for (const o of olas) {
        if (o.est === -1 && t >= o.tAv) { o.est = 0; avisaOla(o); }
        if (o.est === 0 && t >= o.t0) { o.est = 1; golpe(o); }
      }
      for (let k = olas.length - 1; k >= 0; k--) if (olas[k].est === 1 && t > olas[k].t0 + 3) olas.splice(k, 1);
      if (sigOla.est >= 1) {
        const k = clamp(t / T_TORM, 0, 1), gap = (torm ? 2.5 : 5.3 - 2 * k) * (.86 + Math.random() * .28), prev = sigOla;
        sigOla = programa(prev.t0 + gap);
        // de vez en cuando, ya avanzado el juego, una segunda ola del otro lado justo después
        if (t > 26 && Math.random() < (torm ? .3 : .22)) { const o2 = programa(prev.t0 + gap + 1.35); o2.dx = -sigOla.dx; o2.dz = -sigOla.dz; o2.A *= .8; o2.tAv = Math.max(o2.tAv, sigOla.tAv + .35); sigOla = o2; }
      }
      if (!torm && t >= T_TORM) { torm = true; if (V) V.tormenta(); }
      const nm = torm ? 6 : 1 + Math.min(4, Math.floor(t / (T_TORM / 5)));
      if (nm !== nivMar) { nivMar = nm; if (V) V.mar(nm); }
    }
    function avisaOla(o) {
      for (const p of P) { if (p.hum && !p.auto) continue; const L = NIV[p.niv]; o.ve[p.i] = Math.random() < L.atento; p.ia.aga = Math.random() < L.aga ? o.id : -1; p.ia.err = (Math.random() * 2 - 1) * L.agaT; }
      if (V) V.avisa(o);
    }
    function golpe(o) {
      S.vx += o.dx * o.A * WXp * EX; S.vz += o.dz * o.A * WZ * EZ; S.vhy += .9 + o.A * 2;
      ultOla = o; tGolpe = t;
      // las olas grandes se meten por la borda y dejan un charco del lado por donde entraron
      if (o.A > .19 && Math.random() < (torm ? .85 : .6)) {
        const vivos = charcos.filter(c => c.vida < 1e8);
        if (vivos.length >= 3) { vivos.sort((a, b) => a.vida - b.vida); charcos.splice(charcos.indexOf(vivos[0]), 1); }
        let cx = -o.dx * 4 + (Math.random() - .5) * 6, cz = -o.dz * 2;
        cx = clamp(cx, XS + 1.4, 5); const w = semi(cx); cz = clamp(-o.dz * (w - 1.3) + (o.dz ? 0 : (Math.random() - .5) * 3), -w + 1.2, w - 1.2);
        charcos.push({ x: cx, z: cz, r: 1.25 + Math.random() * .5 + (torm ? .3 : 0), vida: torm ? 12 : 10, max: torm ? 12 : 10, i: 1 + (nOla % 3) });
      }
      if (V) V.golpe(o);
    }
    function balanceo(h) {
      let sx = 0, sz = 0;
      for (const p of P) if (p.est === 'cub' || p.est === 'borde') { sx += p.x - CX0; sz += p.z; }
      const swx = .018 * Math.sin(t * 1.13 + 1) + .01 * Math.sin(t * .51), swz = .03 * Math.sin(t * .9) + .012 * Math.sin(t * 1.7 + 2);
      const calma = fase === 'remate' || fase === 'podio';
      const ex = calma ? 0 : swx + KW * .5 * sx, ez = calma ? 0 : swz + KW * sz, am = calma ? 3 : 1;
      S.vx += (-WXp * WXp * (S.x - ex) - 2 * ZXp * WXp * S.vx * am) * h; S.vz += (-WZ * WZ * (S.z - ez) - 2 * ZZ * WZ * S.vz * am) * h;
      S.x += S.vx * h; S.z += S.vz * h; const m = Math.hypot(S.x, S.z); if (m > SMAX) { S.x *= SMAX / m; S.z *= SMAX / m; }
      S.vhy += (-9 * S.hy - 3 * S.vhy) * h; S.hy += S.vhy * h;
    }
    // qué tan mojado está el piso en (x, z): 0 seco … 1 charco
    const lluviaM = () => torm ? Math.min(.6, .16 + .02 * (t - T_TORM)) : 0, agaS = () => torm ? Math.min(.75, AGA_S + .026 * (t - T_TORM)) : AGA_S;
    function mojado(x, z) {
      let m = lluviaM();
      for (const c of charcos) { const k = Math.min(1, c.vida / 3), r = c.r * (.55 + .45 * k), d = Math.hypot(x - c.x, z - c.z); if (d < r) m = Math.max(m, k * (1 - sst(r * .72, r, d))); }
      return m;
    }

    /* ---------- máquinas ---------- */
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl, L = NIV[p.niv];
      if (p.est === 'borde') { c.x = c.z = 0; if (t >= ia.salva) { c.a = true; c.ap = true; } return; }
      ia.t -= h; if (ia.t > 0) return; ia.t = L.reac * (.6 + Math.random() * .8);
      const gx = GEF * S.x, gz = GEF * S.z, gm = Math.hypot(gx, gz);
      let w = null; for (const o of olas) if (o.est === 0 && o.ve[p.i] && t >= o.tAv + L.reac && (!w || o.t0 < w.t0)) w = o;
      const ti = w ? w.t0 - t : 9, yo = orilla(p.x, p.z), yd = yo.d, ynx = yo.nx, ynz = yo.nz;
      // 1) agarrarse: si viene una ola que me puede tirar, si me acaba de pegar, o si la pendiente me lleva a la orilla
      let aga = false;
      if (!p.cansado && p.fuerza > .06) {
        if (w && ia.aga === w.id && ti < .13 + ia.err && rayo(p.x, p.z, w.dx, w.dz) < 1.4 + w.A * 9) aga = true;
        if (ultOla && ia.aga === ultOla.id && t - tGolpe < 1.05 && t - tGolpe > ia.err && rayo(p.x, p.z, ultOla.dx, ultOla.dz) < 1.4 + ultOla.A * 9) aga = true;
        if (gm > 6 && Math.random() < L.aga) { const r = rayo(p.x, p.z, gx / gm, gz / gm); if (r < .9 + gm * .2) aga = true; }
        if (gm > 4 && mojado(p.x, p.z) > .35 && Math.random() < L.aga * .8) aga = true;
        if (p.aga && p.fuerza > .15 && gm > 5 && Math.random() < L.aga) aga = true;   // ya agarrado: aguanto mientras dure lo fuerte
      }
      if (aga) { c.x = c.z = 0; c.a = true; c.ap = false; return; }
      c.a = false;
      // 2) dónde quiero estar: del lado de donde viene la ola (para resbalar hacia el centro) o cuesta arriba
      ia.tp -= ia.t; if (ia.tp <= 0) { ia.tp = 1.6 + Math.random() * 2; if (Math.random() < L.pasea) { ia.hx = XS + 1.5 + Math.random() * 10; ia.hz = (Math.random() - .5) * 4; } else { ia.hx = CX0 + (Math.random() - .5) * 2.4; ia.hz = (Math.random() - .5) * 1.6; } }
      let hx = ia.hx, hz = ia.hz;
      if (w) { const k = L.prep * clamp(w.A / .28, .55, 1.2); hx = CX0 - w.dx * k * 1.8; hz = -w.dz * k * 1.9; }
      else if (gm > 2.2 && Math.random() < L.ve) { hx -= gx / gm * 1.2; hz -= gz / gm * 1.5; }
      if (Math.random() < L.moja) for (const ch of charcos) { const dx = hx - ch.x, dz = hz - ch.z, d = Math.hypot(dx, dz) || 1; if (d < ch.r + .5) { hx = ch.x + dx / d * (ch.r + .6); hz = ch.z + dz / d * (ch.r + .6); } }
      if (!dentro(hx, hz) || orilla(hx, hz).d < 1.4) { hx = CX0 + (hx - CX0) * .5; hz *= .5; }
      // 3) a quién empujo: al que esté más cerca de su orilla (y mejor si la pendiente me ayuda)
      let obj = null, mejor = -1e9, nx = 0, nz = 0, od = 9, oay = 0;
      for (const q of P) if (q !== p && q.est === 'cub' && q.inv <= 0) {
        const o = orilla(q.x, q.z), dq = Math.hypot(q.x - p.x, q.z - p.z);
        const ayuda = (gx * o.nx + gz * o.nz) + (w && ti < 1.1 ? GEF * w.A * (w.dx * o.nx + w.dz * o.nz) : 0);
        const v = -o.d * 1.1 - dq * .45 + ayuda * .12 * L.cuida + (ia.obj === q ? .6 : 0) - (q.aga ? 1.5 * L.cuida : 0) + Math.random() * .2;
        if (v > mejor) { mejor = v; obj = q; nx = o.nx; nz = o.nz; od = o.d; oay = ayuda; }
      }
      ia.obj = obj;
      let dx = hx - p.x, dz = hz - p.z, emb = false, ex = 0, ez = 0;
      const peligro = w && ti < 1.3 && rayo(p.x, p.z, w.dx, w.dz) < 1.4 + w.A * 7;
      if (obj && !peligro && (mejor > -4.4 || Math.random() < .3 * (1 - L.cuida))) {
        const tx = obj.x - p.x, tz = obj.z - p.z, td = Math.hypot(tx, tz) || 1, al = (tx * nx + tz * nz) / td;
        if (al > .45 || td < RJ * 2 + .35) { dx = tx; dz = tz; }
        else {   // lo rodeo para quedar del lado de adentro
          const bx = obj.x - nx * (RJ * 2 + .45), bz = obj.z - nz * (RJ * 2 + .45); dx = bx - p.x; dz = bz - p.z;
          if (td < 1.7) { const px = -tz / td, pz2 = tx / td, sg = (px * nx + pz2 * nz) < 0 ? 1 : -1; dx += px * sg * 1.3; dz += pz2 * sg * 1.3; }
        }
        const vale = od < 1.3 + L.cuida * .7 || oay > 3 || Math.random() < (1 - L.cuida) * .45;
        if (p.cd <= 0 && al > .4 && td < L.alcance && vale && Math.random() < L.emb) {
          const lx = tx + obj.vx * .12, lz = tz + obj.vz * .12, ll = Math.hypot(lx, lz) || 1;
          if (Math.random() > L.cuida || rayo(p.x, p.z, lx / ll, lz / ll) > td + 1.5) { emb = true; ex = lx / ll; ez = lz / ll; }
        }
      }
      // las fáciles a veces empujan al aire
      if (!emb && p.cd <= 0 && L.pasea > .3 && Math.random() < .04) { emb = true; const a = Math.random() * TAU; ex = Math.sin(a); ez = Math.cos(a); }
      // 4) miedo a la orilla, y si voy resbalando hacia afuera, camino (o me lanzo) hacia adentro
      if (yd < 1.4) { const k = (1.4 - yd) * 2.6 * (.4 + .6 * L.cuida); dx -= ynx * k; dz -= ynz * k; }
      const vn = p.vx * ynx + p.vz * ynz;
      if (vn > 1.2 && yd < 2.2) { dx = -ynx * 2 + dx * .2; dz = -ynz * 2 + dz * .2; if (p.cd <= 0 && vn > 2 && Math.random() < L.salva) { emb = true; ex = -ynx; ez = -ynz; } }
      // 5) la pelota que viene derecho a mí
      if (L.cuida > .5) { const bx = p.x - pel.x, bz = p.z - pel.z, bd = Math.hypot(bx, bz) || 1, bs = Math.hypot(pel.vx, pel.vz); if (bd < 3 && bs > 2 && (pel.vx * bx + pel.vz * bz) / (bd * bs) > .8) { const sx = -pel.vz / bs, sz = pel.vx / bs; dx += sx * 2; dz += sz * 2; } }
      // 6) cuesta arriba: aunque esté donde quiero, me opongo a lo que me jala
      if (gm > 2) { dx -= gx / gm * .35 * L.prep; dz -= gz / gm * .35 * L.prep; }
      if (emb) { dx = ex; dz = ez; }
      const m = Math.hypot(dx, dz), an = Math.atan2(dx, dz) + (Math.random() - .5) * 2 * L.ruido * (emb ? 1 : .5);
      if (!emb && m < .3) c.x = c.z = 0; else { const k = emb ? 1 : Math.min(1, m * 1.2); c.x = Math.sin(an) * k; c.z = Math.cos(an) * k; }
      if (emb) c.ap = true;
    }

    /* ---------- un paso de física ---------- */
    const enCub = p => p.est === 'cub';
    function caer(p, vn) {
      p.est = 'cae'; p.tc = t; p.vidas--; p.caidas++; p.aga = false; p.tip = 0; const o = orilla(p.x, p.z); p.dOut = -o.d;
      p.sal.x = o.nx * Math.max(vn, 2.6); p.sal.z = o.nz * Math.max(vn, 2.6);
      const quien = p.ult && t - p.tUlt < 2.6 && p.ult !== p ? p.ult : null;
      bitacora.push({ i: p.i, t: +t.toFixed(1), quien: quien ? quien.i : -1, vn: +vn.toFixed(1), g: +(GEF * Math.hypot(S.x, S.z)).toFixed(1), moja: +mojado(p.x, p.z).toFixed(1), x: +p.x.toFixed(1), z: +p.z.toFixed(1), por: p.porque || '' });
      if (p.vidas <= 0) { p.tF = t; return true; }
      if (V) V.cae(p, quien, false);
      return false;
    }
    function paso(h) {
      t += h;
      const jg = fase === 'juego';
      if (jg) olasPaso();
      balanceo(h);
      const gx = GEF * S.x, gz = GEF * S.z;
      let cayeron = null;
      for (const p of P) {
        if (p.est === 'fuera') continue;
        if (p.est === 'cae') { if (p.vidas > 0 && t - p.tc >= T_RESP) reaparece(p); continue; }
        if (!jg) { p.ctl.x = p.ctl.z = 0; p.ctl.a = p.ctl.ap = false; p.vx *= .8; p.vz *= .8; continue; }
        if (!p.hum || p.auto) piensa(p, h);
        const c = p.ctl;
        p.cd = Math.max(0, p.cd - h); p.emb = Math.max(0, p.emb - h); p.atur = Math.max(0, p.atur - h); p.inv = Math.max(0, p.inv - h);
        if (p.est === 'borde') {   // tambaleándose en la orilla: o te agarras o te caes
          p.tB -= h;
          if ((c.ap || c.a) && !p.cansado && p.fuerza > .12) {
            c.ap = false; p.est = 'cub'; p.fuerza = Math.max(0, p.fuerza - SALVA_F); p.vx = -p.sal.x * .7; p.vz = -p.sal.z * .7; p.atur = .15; p.tip = 0; p.ia.salva = 1e9; p.ult = null;
            const o = orilla(p.x, p.z); p.x -= o.nx * (PARA - o.d); p.z -= o.nz * (PARA - o.d); if (V) V.salvado(p);
          } else if (p.tB <= 0) { if (caer(p, Math.hypot(p.sal.x, p.sal.z))) (cayeron || (cayeron = [])).push(p); }
          continue;
        }
        // botón: apretarlo moviéndote = empujón; mantenerlo quieto = agarrarte
        const m = Math.hypot(c.x, c.z);
        if (m > .25) p.mira = Math.atan2(c.x, c.z);
        if (c.ap) { c.ap = false; if (m > .3 && p.cd <= 0 && p.atur <= 0) { const sx = Math.sin(p.mira), sz = Math.cos(p.mira); p.vx = p.vx * .3 + sx * EMB; p.vz = p.vz * .3 + sz * EMB; p.emb = EMB_T; p.cd = EMB_CD; p.aga = false; if (V) V.empuja(p); } }
        const quiere = c.a && p.emb <= 0 && p.atur <= 0 && !p.cansado;
        if (quiere && !p.aga && p.fuerza >= AGA_MIN && V) V.agarra(p);
        p.aga = quiere && (p.aga ? p.fuerza > 0 : p.fuerza >= AGA_MIN);
        if (p.aga) { p.fuerza = Math.max(0, p.fuerza - AGA_G * h); if (p.fuerza <= 0) { p.aga = false; p.cansado = true; if (V) V.suelta(p); } }
        else { p.fuerza = Math.min(1, p.fuerza + AGA_R * (torm ? Math.max(.12, 1 - .05 * (t - T_TORM)) : 1) * h); if (p.cansado && p.fuerza >= .35) p.cansado = false; }
        const wet = mojado(p.x, p.z);
        let kc = KC, am = AMAX, vm = VMAX, ks = 1;
        if (p.aga) { kc = 14; am = 30; vm = .5; ks = agaS(); }
        if (wet > 0) { am *= 1 - .74 * wet; kc *= 1 - .62 * wet; }
        if (p.atur > 0) am *= .45;
        if (p.emb > 0) am *= .08;
        let ax = (c.x * vm - p.vx) * kc, az = (c.z * vm - p.vz) * kc; const al = Math.hypot(ax, az); if (al > am) { ax *= am / al; az *= am / al; }
        p.vx += (ax + gx * ks) * h; p.vz += (az + gz * ks) * h;
        if (p.emb <= 0 && p.cd > EMB_CD - EMB_T - .02) { p.vx *= .5; p.vz *= .5; p.cd = EMB_CD - EMB_T - .03; }   // al acabar el empujón se frena de golpe
        const sp = Math.hypot(p.vx, p.vz); if (sp > VTOPE) { p.vx *= VTOPE / sp; p.vz *= VTOPE / sp; }
        p.x += p.vx * h; p.z += p.vz * h;
        if (wet > .5 && sp > 1.6 && V) V.chapotea(p, sp);
      }
      if (jg) estorbos(h, gx, gz);
      choques();
      // la borda
      if (jg) for (const p of P) {
        if (!enCub(p)) continue;
        const o = orilla(p.x, p.z);
        if (o.d >= PARA) { p.tip = Math.max(0, p.tip - h * 2); continue; }
        const vn = p.vx * o.nx + p.vz * o.nz, sn = (gx * o.nx + gz * o.nz) * (p.aga ? agaS() : 1);
        const empujado = p.atur > 0 || t - p.tUlt < .9 || vn > VMAX + .45 || sn > 2.5 || mojado(p.x, p.z) > .3;
        if (p.inv <= 0 && ((vn > V_SAL && empujado) || (sn > P_TIP && (p.tip += h) > T_TIP))) {
          p.porque = vn > V_SAL ? 'vel' : 'pend';
          p.est = 'borde'; p.tB = T_BORDE; p.sal.x = o.nx * Math.max(vn, 1.5); p.sal.z = o.nz * Math.max(vn, 1.5); p.vx = p.vz = 0;
          p.x += o.nx * (o.d - RJ * .15); p.z += o.nz * (o.d - RJ * .15);   // queda con los pies en la orilla
          if (!p.hum || p.auto) p.ia.salva = Math.random() < NIV[p.niv].salva ? t + NIV[p.niv].reac * .45 * (.5 + Math.random()) : 1e9;
          if (V) V.tambalea(p);
        } else {
          p.x -= o.nx * (PARA - o.d); p.z -= o.nz * (PARA - o.d);
          if (vn > 0) { p.vx -= o.nx * vn * 1.2; p.vz -= o.nz * vn * 1.2; if (vn > 1.2 && V) V.borda(p, vn); }
          if (sn <= P_TIP) p.tip = Math.max(0, p.tip - h);
        }
      }
      if (cayeron) {
        cayeron.sort((a, b) => b.dOut - a.dOut);   // si caen a la vez, sale antes el que quedó más lejos del barco
        for (const p of cayeron) { p.est = 'fuera'; fuera.push(p); if (V) V.cae(p, p.ult && t - p.tUlt < 2.6 && p.ult !== p ? p.ult : null, true, n - fuera.length + 1); }
      }
      if (jg) {
        const v = P.filter(p => p.vidas > 0);
        if (v.length <= 1) remata(v[0] || null);
        else if (t >= T_MAX) {   // por si acaso: gana quien tenga más vidas y esté más adentro
          v.sort((a, b) => (a.vidas - b.vidas) || (orilla(a.x, a.z).d - orilla(b.x, b.z).d));
          for (let k = 0; k < v.length - 1; k++) { v[k].est = 'fuera'; v[k].tF = t; fuera.push(v[k]); }
          remata(v[v.length - 1]);
        }
      }
      for (const ch of charcos) if (ch.vida < 1e8) ch.vida -= h;
      for (let k = charcos.length - 1; k >= 0; k--) if (charcos[k].vida <= 0) charcos.splice(k, 1);
    }
    function reaparece(p) {
      const z = P.filter(q => q !== p && enCub(q) && q.x < XS + 2.5).reduce((s, q) => s + Math.sign(q.z), 0) > 0 ? -1 : 1;
      p.est = 'cub'; p.x = XS + .95; p.z = z * 1.05; p.vx = 1.2; p.vz = 0; p.mira = PI / 2; p.inv = T_INV; p.atur = 0; p.emb = 0; p.cd = .4; p.aga = false; p.fuerza = 1; p.cansado = false; p.ult = null; p.tip = 0;
      if (V) V.sube(p);
    }
    // la pelota y las tumbonas
    function estorbos(h, gx, gz) {
      pel.vx += gx * .72 * h; pel.vz += gz * .72 * h; const f = Math.exp(-.3 * h); pel.vx *= f; pel.vz *= f;
      pel.x += pel.vx * h; pel.z += pel.vz * h;
      { const o = orilla(pel.x, pel.z); if (o.d < RBo + .1) { pel.x -= o.nx * (RBo + .1 - o.d); pel.z -= o.nz * (RBo + .1 - o.d); const vn = pel.vx * o.nx + pel.vz * o.nz; if (vn > 0) { pel.vx -= o.nx * vn * 1.75; pel.vz -= o.nz * vn * 1.75; if (vn > 1 && V) V.pelota(vn, pel.x, pel.z); } } }
      for (const s of sillas) {
        const sp = Math.hypot(s.vx, s.vz), gm = Math.hypot(gx, gz);
        if (sp < .05 && gm < S_ARR) { s.vx = s.vz = 0; continue; }
        s.vx += gx * h; s.vz += gz * h;
        const fr = 2.6 * h, s2 = Math.hypot(s.vx, s.vz); if (s2 <= fr) { s.vx = s.vz = 0; } else { s.vx -= s.vx / s2 * fr; s.vz -= s.vz / s2 * fr; }
        s.x += s.vx * h; s.z += s.vz * h;
        for (const e of [-SHL, SHL]) {
          const o = orilla(s.x + e, s.z);
          if (o.d < SR) { s.x -= o.nx * (SR - o.d); s.z -= o.nz * (SR - o.d); const vn = s.vx * o.nx + s.vz * o.nz; if (vn > 0) { s.vx -= o.nx * vn * 1.3; s.vz -= o.nz * vn * 1.3; if (vn > .8 && V) V.silla(s, vn); } }
        }
        if (sp > .6 && V) V.arrastra(s, sp);
      }
    }
    // el punto más cercano de una tumbona (un segmento a lo largo de x) a (x, z)
    const cerca = (s, x) => clamp(x, s.x - SHL, s.x + SHL);
    function empuje(A, ma, B, mb, nx, nz, sol, e, quien) {
      const ia = 1 / ma, ib = 1 / mb, k = sol / (ia + ib); A.x -= nx * k * ia; A.z -= nz * k * ia; B.x += nx * k * ib; B.z += nz * k * ib;
      const vn = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz; if (vn >= 0) return 0;
      const j = -(1 + e) * vn / (ia + ib); A.vx -= nx * j * ia; A.vz -= nz * j * ia; B.vx += nx * j * ib; B.vz += nz * j * ib;
      return -vn;
    }
    const masa = p => p.emb > 0 ? M_EMB : p.aga ? M_AGA : 1;
    function choques() {
      const jg = fase === 'juego';
      for (let a = 0; a < n; a++) {
        const A = P[a]; if (!enCub(A) || A.inv > 0) continue;
        for (let b = a + 1; b < n; b++) {
          const B = P[b]; if (!enCub(B) || B.inv > 0) continue;
          const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz); if (d >= RJ * 2 || d < 1e-5) continue;
          const nx = dx / d, nz = dz / d, ma = masa(A), mb = masa(B), va = Math.hypot(A.vx, A.vz), vb = Math.hypot(B.vx, B.vz);
          const fz = empuje(A, ma, B, mb, nx, nz, RJ * 2 - d, E_CH);
          if (fz <= 0) continue;
          // quien empuja (pesa más) casi no rebota; al otro lo sacude
          const ga = fz * mb / (ma + mb), gb = fz * ma / (ma + mb);
          if (gb > 2 && !B.aga) { B.atur = Math.max(B.atur, clamp(gb * .05, .1, .3)); B.ult = A; B.tUlt = t; }
          if (ga > 2 && !A.aga) { A.atur = Math.max(A.atur, clamp(ga * .05, .1, .3)); A.ult = B; A.tUlt = t; }
          if (jg && V) V.choque(A, B, fz, va, vb);
        }
        // contra el timón
        { const dx = A.x - KX, dz = A.z, d = Math.hypot(dx, dz); if (d < KR + RJ && d > 1e-5) { const nx = dx / d, nz = dz / d; A.x += nx * (KR + RJ - d); A.z += nz * (KR + RJ - d); const vn = A.vx * nx + A.vz * nz; if (vn < 0) { A.vx -= nx * vn * 1.3; A.vz -= nz * vn * 1.3; } } }
        if (!jg) continue;
        // contra la pelota
        { const dx = pel.x - A.x, dz = pel.z - A.z, d = Math.hypot(dx, dz); if (d < RJ + RBo && d > 1e-5) { const fz = empuje(A, masa(A), pel, MBo, dx / d, dz / d, RJ + RBo - d, .85); if (fz > 0) { pel.ult = A; pel.tUlt = t; if (V) V.pelota(fz, pel.x, pel.z); } } }
        // contra las tumbonas
        for (const s of sillas) {
          const cx = cerca(s, A.x), dx = A.x - cx, dz = A.z - s.z, d = Math.hypot(dx, dz); if (d >= RJ + SR || d < 1e-5) continue;
          const vs = Math.hypot(s.vx, s.vz), fz = empuje(s, MS, A, masa(A), dx / d, dz / d, RJ + SR - d, .35);
          if (fz > 2.4 && vs > 1.5 && !A.aga) { A.atur = Math.max(A.atur, .3); if (V) V.silla(s, fz, A); }
        }
      }
      if (!jg) return;
      // la pelota le pega a alguien: lo sacude (y cuenta para quien la pateó)
      for (const A of P) if (enCub(A) && A.inv <= 0) { const dx = pel.x - A.x, dz = pel.z - A.z; if (dx * dx + dz * dz < (RJ + RBo + .05) ** 2 && Math.hypot(pel.vx, pel.vz) > 3.4 && pel.ult !== A && !A.aga) { A.atur = Math.max(A.atur, .2); if (pel.ult && t - pel.tUlt < 2) { A.ult = pel.ult; A.tUlt = t; } } }
      // la pelota contra las tumbonas y el timón; las tumbonas entre ellas y contra el timón
      for (const s of sillas) {
        { const cx = cerca(s, pel.x), dx = pel.x - cx, dz = pel.z - s.z, d = Math.hypot(dx, dz); if (d < RBo + SR && d > 1e-5) empuje(s, MS, pel, MBo, dx / d, dz / d, RBo + SR - d, .8); }
        { const cx = cerca(s, KX), dx = KX - cx, dz = -s.z, d = Math.hypot(dx, dz); if (d < KR + SR && d > 1e-5) { const nx = dx / d, nz = dz / d; s.x -= nx * (KR + SR - d); s.z -= nz * (KR + SR - d); const vn = s.vx * nx + s.vz * nz; if (vn > 0) { s.vx -= nx * vn * 1.3; s.vz -= nz * vn * 1.3; } } }
      }
      { const s = sillas[0], u = sillas[1], dz = u.z - s.z, dx = u.x - s.x; if (Math.abs(dx) < SHL * 2 + SR * 2 && Math.abs(dz) < SR * 2) { const pen = SR * 2 - Math.abs(dz), sg = dz >= 0 ? 1 : -1, pen2 = SHL * 2 + SR * 2 - Math.abs(dx); if (pen < pen2) empuje(s, MS, u, MS, 0, sg, pen, .3); else empuje(s, MS, u, MS, dx >= 0 ? 1 : -1, 0, pen2, .3); } }
      { const dx = pel.x - KX, dz = pel.z, d = Math.hypot(dx, dz); if (d < KR + RBo && d > 1e-5) { const nx = dx / d, nz = dz / d; pel.x += nx * (KR + RBo - d); pel.z += nz * (KR + RBo - d); const vn = pel.vx * nx + pel.vz * nz; if (vn < 0) { pel.vx -= nx * vn * 1.8; pel.vz -= nz * vn * 1.8; } } }
    }
    function remata(g) {
      fase = 'remate'; tRem = 0;
      if (!g) g = fuera[fuera.length - 1];
      ganador = g; orden = [g.i, ...fuera.filter(p => p !== g).reverse().map(p => p.i)];
      olas.length = 0;
      if (pr) { hecho = true; finOk(orden); return; }
      if (g.est !== 'cub') { g.est = 'cub'; g.x = CX0; g.z = 0; g.vx = g.vz = 0; g.inv = 0; if (V) V.sube(g, true); }
      lento = .25; V.gana(g);
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego') for (const p of P) if (p.hum && !p.auto && (enCub(p) || p.est === 'borde')) {
        const e = X.ent.leer(p.i), g = MINI.gira ? MINI.gira(e.x, e.y, azCam) : [e.x, e.y]; p.ctl.x = g[0]; p.ctl.z = g[1]; p.ctl.a = e.a; if (e.ap) p.ctl.ap = true;
      } else if (fase === 'juego' && p.hum && !p.auto) { const e = X.ent.leer(p.i); if (e.ap && V) V.salpica(p); }
      const prisa = fase === 'juego' && !pr && !X.demo && P.some(p => p.hum) && !P.some(p => p.hum && p.vidas > 0) ? 2 : 1;
      if (prisa > 1 && !apuro) { apuro = true; X.ui.aviso('Avance rápido', '#6b7a8c', 1800); }
      if (fase !== 'podio') { acum += dt * lento * prisa; let k = 0; while (acum >= PASO && k++ < 14) { paso(PASO); acum -= PASO; } }
      if (fase === 'remate' && !pr) {
        tRem += dt; if (tRem > 1.1) lento = 1;
        if (tRem > 3.4 && !podioYa) { podioYa = true; if (X.demo) { hecho = true; finOk(orden); } else X.ui.flash().then(() => { fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: (i) => { const c = P[i].caidas; return i === ganador.i && !c ? 'sin caerse' : c === 1 ? '1 caída' : c + ' caídas'; } }); }).then(() => { hecho = true; finOk(orden); }); }
      }
      if (V) V.cuadro(dt, dt * lento * prisa);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, conDom = !X.demo, pon = ui.etiquetas(), ch = MINI.chispas(esc, 700), hayHum = P.some(p => p.hum);
      const propios = [], tmp = [], v3 = new T.Vector3(), v4 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), ABJ = new T.Vector3(0, -1, 0), ARR = new T.Vector3(0, 1, 0), col = new T.Color();
      let nCu = 0, Wd = 1280, Hh = 720, sac = 0, pod = null, tConf = 0, nSon = 0, comp = 0, tComp = 0, tMar = 0, tCart = 0, cartelE = null, rayoE = null, tRayo = 9, tormK = 0, tLluvia = 0, tBocina = 0;
      let sem = 20261209; const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, ra = (a, b) => a + (b - a) * rs();
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 12) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 12) => pz(new T.SphereGeometry(r, k, Math.max(6, Math.round(k * .7))), c);
      const elip = (rx, ry, rz, c, k = 12) => { const m = bola(1, c, k); m.scale.set(rx, ry, rz); return m; };
      const toro = (R, r, c, k = 24, rr = 8) => pz(new T.TorusGeometry(R, r, rr, k), c);
      const cono = (r, h, c, k = 12) => pz(new T.ConeGeometry(r, h, k), c);
      const G = (...l) => { const g = new T.Group(); l.forEach(o => g.add(o)); return g; };
      const barra = (a, b, r, c) => { const d = v3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), m = cil(r, r, L, c, 6); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(v4.set(0, 1, 0), d.normalize()); return m; };
      function fundeGeo(g) {
        g.updateMatrixWorld(true);
        const pos = [], nor = [], cl = [], nm = new T.Matrix3(), c = new T.Color(), w = new T.Vector3();
        g.traverse(m => {
          if (!m.isMesh) return;
          const ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = ge.attributes.position, nr = ge.attributes.normal, vc = ge.attributes.color;
          c.set(m.userData.c || '#ffffff'); nm.getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < p.count; i++) {
            w.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(w.x, w.y, w.z);
            w.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); nor.push(w.x, w.y, w.z);
            if (vc) cl.push(vc.getX(i) * c.r, vc.getY(i) * c.g, vc.getZ(i) * c.b); else cl.push(c.r, c.g, c.b);
          }
          if (ge !== m.geometry) ge.dispose();
        });
        tmp.forEach(q => q.dispose()); tmp.length = 0;
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); propios.push(o); return o;
      }
      const mJ = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, envMapIntensity: .7 });   // plástico de juguete
      const mMate = new T.MeshLambertMaterial({ vertexColors: true });
      const mLuz = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      propios.push(mJ, mMate, mLuz);
      const malla = (g, mat = mJ, sombra = true) => { const m = new T.Mesh(fundeGeo(g), mat); m.castShadow = sombra; m.receiveShadow = true; return m; };
      const BL = '#ffffff', HUESO = '#f6efe0', MARINO = '#27456f', ARENA = '#dcc097', TOLDO = '#f2b56b', TECA = '#c98f55', ACERO = '#d5dae2', VID = '#1f2c3d', NEGRO = '#262a33', LATON = '#e9b949';

      /* ---------- cielo, luz y mar ---------- */
      const CIELO = new T.Color('#d8edf8'), CIELO_T = new T.Color('#7d86a6');
      esc.background = CIELO.clone(); esc.environment = X.env; esc.fog = new T.Fog('#d8edf8', 90, 380);
      const domo = MINI.cielo('#48a3ea', '#ffe7cf', '#6cc4ea', 600); esc.add(domo);
      const hemi = new T.HemisphereLight('#fff6ea', '#6fb8d8', 1.05), sol = new T.DirectionalLight('#fff1dc', 2.45);
      sol.position.set(7, 22, 11); sol.target.position.set(.5, 0, 0); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0005; sol.shadow.normalBias = .03; sol.shadow.autoUpdate = false;
      { const sc = sol.shadow.camera; sc.left = -10.5; sc.right = 10.5; sc.top = 10.5; sc.bottom = -10.5; sc.near = 6; sc.far = 46; }
      esc.add(hemi, sol, sol.target);
      const uMar = { t: { value: 0 }, torm: { value: 0 }, cam: { value: new T.Vector2() } };
      const mMar = new T.ShaderMaterial({
        uniforms: uMar,
        vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float t, torm; uniform vec2 cam; varying vec2 vP;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
          void main(){
            float d = length(vP);
            vec3 cerca = mix(vec3(.16, .72, .82), vec3(.2, .45, .58), torm), lejos = mix(vec3(.09, .45, .76), vec3(.16, .25, .42), torm), hor = mix(vec3(.82, .9, .95), vec3(.5, .53, .62), torm);
            vec3 c = mix(cerca, lejos, smoothstep(8., 70., d));
            vec2 p = vP * .32 + vec2(t * .09, t * .05);
            float a = n(p + vec2(sin(p.y * 1.7 + t * .3), cos(p.x * 1.3 - t * .2)) * .35);
            float l = abs(fract(a * 4.) - .5);
            c = mix(c, vec3(.78, .95, 1.), (1. - smoothstep(.03, .07, l)) * .2 * (1. - smoothstep(30., 90., d)));
            if (d < 40.) c += vec3(.9, 1., 1.) * smoothstep(.86, .97, n(vP * 1.7 + vec2(-t * .4, t * .3))) * (1. - smoothstep(12., 40., d)) * .35;
            c = mix(c, hor, smoothstep(70., 330., length(vP - cam)));
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      const mar = new T.Mesh(new T.PlaneGeometry(1100, 1100).rotateX(-PI / 2), mMar); esc.add(mar); propios.push(mar.geometry, mMar);

      /* ---------- el yate ---------- */
      const flota = new T.Group(); esc.add(flota);   // sube, baja y se inclina con el mar; todo lo de la cubierta cuelga de aquí
      flota.rotation.order = 'YXZ';
      const barco = new T.Group(); barco.position.y = DY; flota.add(barco);
      // casco: secciones de popa a proa; el perfil baja de la borda a la quilla
      {
        const NS = 46, PF = [[1, .18], [1.01, -.1], [1.005, -.4], [.985, -.75], [.94, -1.1], [.84, -1.45], [.66, -1.8], [.42, -2.06], [.18, -2.2], [0, -2.24]], NP = PF.length;
        const pos = [], cl = [], idx = [], c = new T.Color(), CB = new T.Color(BL), CM = new T.Color(MARINO), CO = new T.Color('#e8c25a'), CR = new T.Color('#e8554e'), CF = new T.Color('#1d3352'), CA = new T.Color(ARENA);
        const colorY = y => y > .12 ? CA : y > -.36 ? CB : y > -.66 ? CM : y > -.71 ? CO : y > -1.2 ? CB : y > -1.34 ? CR : CF;
        const prof = x => 1 - .82 * sst(XB - 4.6, XB + .3, x);
        for (let i = 0; i <= NS; i++) {
          const x = XS + (XB - XS) * (1 - Math.cos(PI * i / NS)) / 2, w = semi(x) + .06, pr = prof(x);
          for (const sg of [1, -1]) for (let j = 0; j < NP; j++) { const y = PF[j][1] * (j ? pr : 1), xx = x - (1 - pr) * (PF[j][1] < 0 ? -PF[j][1] * .9 : 0); pos.push(xx, y, sg * Math.max(w * PF[j][0], j === NP - 1 ? 0 : .02)); c.copy(colorY(y)); cl.push(c.r, c.g, c.b); }
        }
        const fila = NP * 2;
        for (let i = 0; i < NS; i++) for (let s = 0; s < 2; s++) for (let j = 0; j < NP - 1; j++) {
          const a = i * fila + s * NP + j, b = a + 1, d = a + fila, e = d + 1;
          s === 0 ? idx.push(a, b, d, b, e, d) : idx.push(a, d, b, b, d, e);
        }
        // espejo de popa: un abanico
        const c0 = pos.length / 3; pos.push(XS - .02, -.9, 0); c.copy(CB); cl.push(c.r, c.g, c.b);
        for (const s of [0, 1]) for (let j = 0; j < NP - 1; j++) { const a = s * NP + j, b = a + 1; s === 0 ? idx.push(c0, b, a) : idx.push(c0, a, b); }
        let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.setIndex(idx);
        g = g.toNonIndexed(); g.computeVertexNormals(); propios.push(g);
        const casco = new T.Mesh(g, mJ); casco.castShadow = true; casco.receiveShadow = true; barco.add(casco);
      }
      // la orilla de la cubierta como polígono (de popa a proa por estribor y de regreso por babor)
      const CONT = []; for (let i = 0; i <= NB; i++) CONT.push([BX[i], BZ[i]]); for (let i = NB - 1; i >= 0; i--) CONT.push([BX[i], -BZ[i]]);
      const normales = CONT.map((p, i) => { const a = CONT[(i - 1 + CONT.length) % CONT.length], b = CONT[(i + 1) % CONT.length]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (dentro(p[0] + nx * .05, p[1] + nz * .05)) { nx = -nx; nz = -nz; } return [nx, nz]; });
      // cubierta de teca: tablones a lo largo, con una orilla de madera clara
      {
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x = cv.getContext('2d');
        for (let k = 0; k < 8; k++) { const y = k * 32; col.set(TECA).offsetHSL(0, (rs() - .5) * .04, (rs() - .5) * .06); x.fillStyle = '#' + col.getHexString(); x.fillRect(0, y, 256, 32); x.fillStyle = 'rgba(255,240,215,.13)'; x.fillRect(0, y + 3, 256, 4); x.fillStyle = '#5b3a22'; x.fillRect(0, y + 29, 256, 3); const j = Math.floor(rs() * 220) + 18; x.fillRect(j, y, 3, 30); for (let s = 0; s < 6; s++) { x.fillStyle = 'rgba(110,65,30,.12)'; x.fillRect(rs() * 256, y + 6 + rs() * 20, 30 + rs() * 60, 1.4); } }
        const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; propios.push(tx);
        const sh = new T.Shape(); CONT.forEach((p, i) => { const q = [p[0] - normales[i][0] * .2, p[1] - normales[i][1] * .2]; i ? sh.lineTo(q[0], -q[1]) : sh.moveTo(q[0], -q[1]); }); sh.closePath();
        const g = new T.ShapeGeometry(sh, 2).rotateX(-PI / 2), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 4.2, p.getZ(i) / 1.9);
        const cub = new T.Mesh(g, new T.MeshStandardMaterial({ map: tx, roughness: .62, envMapIntensity: .5 })); cub.receiveShadow = true; cub.position.y = .002; barco.add(cub); propios.push(g, cub.material);
        // tira: la borda baja (pared por fuera, tapa de arena y pared por dentro) y la orilla clara de la cubierta
        const tira = (o0, o1, y0, y1, c) => { const ps = [], ix = []; CONT.forEach((q, i) => { const nn = normales[i]; ps.push(q[0] - nn[0] * o0, y0, q[1] - nn[1] * o0, q[0] - nn[0] * o1, y1, q[1] - nn[1] * o1); }); const L = CONT.length; for (let i = 0; i < L; i++) { const a = i * 2, b = ((i + 1) % L) * 2; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g2.setIndex(ix); const m = pz(g2.toNonIndexed(), c); m.geometry.computeVertexNormals(); return m; };
        const bord = G(tira(-.06, -.06, -.02, .2, BL), tira(-.06, .2, .2, .26, ARENA), tira(.2, .2, .26, 0, BL), tira(.2, .46, .006, .006, '#ecdcc0'));
        const mb = malla(bord); mb.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, envMapIntensity: .7, side: T.DoubleSide }); propios.push(mb.material); barco.add(mb);
      }
      // el timón, la campana, cornamusas, salvavidas de la borda, la colchoneta de proa, la plataforma de popa y la banderita
      const salvaB = [], campana = new T.Group(), bandera = new T.Group();
      {
        const g = new T.Group();
        g.add(at(caja(1.05, 1.0, 1.15, BL, .22), KX, .5, 0), at(rt(caja(.62, .08, 1.0, VID, .3), 0, 0, -.55), KX - .08, 1.06, 0), at(caja(.12, .14, 1.2, ARENA, .4), KX - .5, .95, 0));
        // rueda del timón con sus rayos y su eje
        { const r = new T.Group(); r.add(toro(.34, .04, '#8a5a33', 28)); for (let k = 0; k < 8; k++) { const a = k * PI / 4; r.add(at(rt(cil(.018, .018, .78, '#8a5a33', 5), 0, 0, a), 0, 0, 0)); r.add(at(rt(cil(.03, .02, .1, '#8a5a33', 6), 0, 0, a), Math.sin(-a) * .42, Math.cos(a) * .42, 0)); } r.add(bola(.07, LATON, 10)); r.rotation.set(0, PI / 2, 0); r.position.set(KX - .66, 1.05, 0); r.rotation.z = -.35; g.add(r, at(rt(cil(.035, .035, .2, ACERO, 6), 0, 0, PI / 2), KX - .57, 1.03, 0)); }
        g.add(at(elip(.13, .09, .13, '#e7f4ff', 12), KX - .02, 1.16, .32), at(cil(.14, .15, .04, NEGRO, 12), KX - .02, 1.12, .32));
        // el mástil corto con el radar y la antena; de su brazo cuelga la campana
        g.add(at(cil(.06, .08, 1.5, BL, 8), KX + .3, 1.75, 0), at(elip(.36, .16, .36, BL, 14), KX + .3, 2.55, 0), at(cil(.015, .02, .9, ACERO, 5), KX + .3, 3.05, 0), at(bola(.05, '#e8554e', 6), KX + .3, 3.5, 0), at(rt(cil(.03, .03, .62, ACERO, 6), 0, 0, PI / 2), KX, 2.1, 0));
        // cornamusas sobre la borda y la colchoneta de proa (se puede pisar)
        for (const x of [-5.2, -1.5, 2, 5.4]) for (const s of [1, -1]) { const w = semi(x); g.add(at(caja(.32, .07, .1, ACERO, .4), x, .29, s * (w - .02))); }
        { const cx = 5.5, cw = semi(cx + 1.1) - .8; g.add(at(caja(2.5, .05, cw * 2 + .12, MARINO, .5), cx, .03, 0)); for (const z of [-cw / 2, cw / 2]) g.add(at(caja(2.36, .16, cw - .05, ARENA, .45), cx, .12, z)); for (const z of [-cw / 2, cw / 2]) g.add(at(rt(caja(.42, .2, .62, z > 0 ? TOLDO : BL, .6), 0, 0, -.35), cx + 1.0, .3, z)); }
        // hielera volteada junto al primer charco, con hielos regados
        g.add(at(rt(caja(.62, .42, .42, '#2f8fd6', .2), 0, .3, PI / 2 - .2), -1.25, .2, -3.0), at(rt(caja(.64, .08, .44, BL, .3), 0, .3, PI / 2 - .2), -1.02, .2, -2.88));
        for (let k = 0; k < 7; k++) g.add(at(rt(caja(.1, .08, .1, '#e8f7ff', .3), rs(), rs(), rs()), -1.3 + ra(-.6, .6), .05, -2.3 + ra(-.5, .6)));
        // plataforma de nado en la popa, escalera y motores escondidos
        g.add(at(caja(1.0, .12, 3.4, TECA, .3), XS - .52, -.62, 0), at(caja(.6, .1, 1.5, TECA, .3), XS - .1, -.28, 0));
        for (const z of [-.3, .3]) g.add(barra([XS - .95, -.6, z], [XS - 1.05, -1.6, z], .03, ACERO)); for (const y of [-.9, -1.25]) g.add(barra([XS - .99, y, -.3], [XS - 1.01, y, .3], .025, ACERO));
        for (const s of [1, -1]) g.add(barra([XS + .05, .2, s * .9], [XS - .95, -.58, s * 1.5], .03, ACERO));
        g.add(at(rt(cil(.025, .03, 1.3, ACERO, 5), -.22, 0, 0), XS + .35, .85, -2.0));
                g.traverse(m => { if (m.isMesh) m.castShadow = true; });
        barco.add(malla(g));
        // campana de latón (se mece cuando avisa)
        { const b = G(at(cil(.03, .03, .1, LATON, 6), 0, -.05, 0), at(pz(new T.LatheGeometry([[0, 0], [.07, -.02], [.1, -.1], [.12, -.22], [.17, -.3], [.17, -.32], [0, -.32]].map(q => new T.Vector2(q[0], q[1])), 14), LATON), 0, -.08, 0), at(bola(.04, '#9a6b1a', 6), 0, -.38, 0));
          const m = new T.Mesh(fundeGeo(b), new T.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .28, envMapIntensity: 1.2 })); m.castShadow = true; propios.push(m.material); campana.add(m); campana.position.set(KX - .28, 2.06, 0); barco.add(campana); }
        // salvavidas en la borda (de ahí sale el que te avientan)
        for (const [x, s] of [[-3.6, 1], [-3.6, -1], [3.9, 1], [3.9, -1]]) {
          const w = semi(x), r = new T.Mesh(fundeGeo(G(rayado(toro(.26, .075, BL, 20, 8), '#ff5a4f', 4)))); r.material = mJ; r.position.set(x, .2, s * (w + .02)); r.rotation.set(0, 0, 0); r.castShadow = true; barco.add(r); salvaB.push({ m: r, x, z: s * (w + .02), s });
        }
        // banderita de popa (tela que ondea)
        { const gt = new T.PlaneGeometry(.66, .4, 6, 3); gt.translate(.33, 0, 0); const cs = []; const pp = gt.attributes.position; for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); const xx = pp.getX(i); col.set(Math.abs(y) < .07 ? '#ffd23f' : '#2b5fae'); void xx; cs.push(col.r, col.g, col.b); } gt.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); propios.push(gt);
          const tela = new T.Mesh(gt, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .7 })); propios.push(tela.material); tela.userData.base = Float32Array.from(pp.array); bandera.add(tela); bandera.position.set(XS + .48, 1.32, -2.0); bandera.rotation.y = PI; barco.add(bandera); }
      }
      // pinta franjas de color en un toro (para salvavidas)
      function rayado(m, c2, k) { const g = m.geometry, p = g.attributes.position, cs = [], a = new T.Color(m.userData.c), b = new T.Color(c2); for (let i = 0; i < p.count; i++) { const an = Math.atan2(p.getY(i), p.getX(i)); const u = Math.floor(((an / TAU) + 1) * k * 2) % 2; const q = u ? b : a; cs.push(q.r, q.g, q.b); } g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); m.userData.c = '#ffffff'; return m; }

      /* ---------- estorbos: la pelota, las tumbonas, los charcos ---------- */
      const pelM = (() => {
        const g = new T.SphereGeometry(RBo, 24, 16), p = g.attributes.position, cs = [], cols = ['#ff5a4f', '#ffffff', '#3b9cf2', '#ffd23f', '#ffffff', '#39c06f'].map(x => new T.Color(x)), bl = new T.Color('#ffffff');
        for (let i = 0; i < p.count; i++) { const y = p.getY(i) / RBo, a = Math.atan2(p.getZ(i), p.getX(i)); const q = Math.abs(y) > .9 ? bl : cols[Math.floor(((a / TAU) + 1) * 6) % 6]; cs.push(q.r, q.g, q.b); }
        g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); propios.push(g);
        const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .22, envMapIntensity: .8 })); propios.push(m.material); m.castShadow = true;
        const gr = new T.Group(); gr.add(m); barco.add(gr); return { gr, m };
      })();
      const sillaM = sillas.map((s, i) => {
        const g = new T.Group(), L = SHL * 2 + .25;
        g.add(at(caja(L, .1, .66, BL, .4), 0, .3, 0));
        for (const x of [-L / 2 + .15, L / 2 - .15]) for (const z of [-.26, .26]) g.add(at(cil(.03, .03, .3, ACERO, 5), x, .15, z));
        // colchón a rayas marinas y respaldo levantado
        const pie = caja(L * .62, .1, .6, i ? '#ffffff' : '#ffffff', .4); pie.position.set(-L * .17, .4, 0); g.add(pie);
        for (let k = 0; k < 5; k++) g.add(at(caja(.13, .105, .605, i ? MARINO : '#e8554e', .3), -L * .17 - L * .26 + k * L * .13, .401, 0));
        const resp = G(at(caja(.62, .1, .6, i ? MARINO : '#e8554e', .4), .31, 0, 0)); resp.position.set(L * .17, .42, 0); resp.rotation.z = .62; g.add(resp);
        g.add(at(rt(caja(.4, .05, .5, '#ffd23e', .4), 0, 0, .3), -.35, .47, .02));   // la toalla
        g.traverse(m => { if (m.isMesh) m.castShadow = true; });
        const gr = new T.Group(); gr.add(malla(g)); barco.add(gr); return gr;
      });
      const mCh = [], gCh = new T.ShapeGeometry(KIT.blobShape(1, 3.3, 1.1, 48)).rotateX(-PI / 2); propios.push(gCh);
      for (let k = 0; k < 5; k++) {
        const u = { t: { value: 0 }, a: { value: 0 }, f: { value: k * 1.7 } };
        const m = new T.Mesh(gCh, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
          vertexShader: 'varying vec2 vU; void main(){ vU = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `uniform float t, a, f; varying vec2 vU;
            void main(){ float r = length(vU); float o = .55 + .2 * sin(r * 14. - t * 3. + f); vec3 c = mix(vec3(.62, .86, .98), vec3(.93, .99, 1.), smoothstep(.55, .95, r) * .7 + .25 * smoothstep(.35, .6, o));
              float bri = smoothstep(.12, .02, abs(vU.x * .6 + vU.y * .8 + .25)) * .7 * step(r, .8); c += bri * .5;
              gl_FragColor = vec4(c, a * (.5 + .22 * smoothstep(.6, 1., r))); }` }));
        m.position.y = .014; m.visible = false; m.renderOrder = 2; barco.add(m); mCh.push({ m, u }); propios.push(m.material);
      }

      /* ---------- el aviso de la ola: flechas en el piso, la ola que se ve venir y el letrero en la orilla de la pantalla ---------- */
      const flechas = new T.Group(); flechas.position.set(CX0 - .5, .02, 0); barco.add(flechas); flechas.visible = false;
      const fMat = [];
      {
        const sh = new T.Shape([[-.5, .62], [.22, 0], [-.5, -.62], [-.16, -.62], [.56, 0], [-.16, .62]].map(q => new T.Vector2(q[0], q[1]))), g = new T.ShapeGeometry(sh).rotateX(-PI / 2), gb = new T.ShapeGeometry(sh).rotateX(-PI / 2); gb.scale(1.22, 1, 1.22); gb.translate(-.02, -.004, 0); propios.push(g, gb);
        for (let k = 0; k < 3; k++) {
          const mo = new T.MeshBasicMaterial({ color: '#ff7a2e', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), mb = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
          const a = new T.Mesh(g, mo), b = new T.Mesh(gb, mb); a.position.x = b.position.x = (k - 1) * 1.05; a.renderOrder = 4; b.renderOrder = 3; flechas.add(b, a); fMat.push(mo, mb); propios.push(mo, mb);
        }
      }
      // la ola grande: un lomo de agua largo con espuma arriba que viene hacia el barco
      const uOla = { cMar: { value: new T.Color('#1b8fbd') }, cEsp: { value: new T.Color('#f4fdff') }, a: { value: 1 } };
      const gOla = (() => {
        const NL = 36, NU = 18, ps = [], ks = [], ix = [];
        for (let i = 0; i <= NL; i++) for (let j = 0; j <= NU; j++) { const x = -26 + 52 * i / NL, u = -5 + 9 * j / NU, f = Math.exp(-Math.pow(u / (u > 0 ? 1.25 : 2.5), 2)), ta = sst(26, 14, Math.abs(x)), k = f * ta; ps.push(x, k, u); ks.push(k); }
        for (let i = 0; i < NL; i++) for (let j = 0; j < NU; j++) { const a = i * (NU + 1) + j, b = a + 1, d = a + NU + 1, e = d + 1; ix.push(a, b, d, b, e, d); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('k', new T.Float32BufferAttribute(ks, 1)); g.setIndex(ix); g.computeVertexNormals(); propios.push(g); return g;
      })();
      const mOla = new T.ShaderMaterial({ uniforms: uOla, transparent: true, depthWrite: false,
        vertexShader: 'attribute float k; varying float vK; varying vec3 vN; void main(){ vK = k; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform vec3 cMar, cEsp; uniform float a; varying float vK; varying vec3 vN;
          void main(){ vec3 c = mix(cMar * .92, cMar * 1.15, smoothstep(.1, .6, vK)); c = mix(c, cEsp, smoothstep(.84, .97, vK)); float l = .78 + .3 * max(dot(vN, normalize(vec3(.3, 1., .4))), 0.);
            gl_FragColor = vec4(c * l, a * smoothstep(.02, .22, vK));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` });
      propios.push(mOla);
      const mOlas = [0, 1, 2].map(() => { const m = new T.Mesh(gOla, mOla); m.visible = false; m.renderOrder = 1; esc.add(m); return { m, o: null }; });
      // espuma alrededor del casco, en el agua (no se inclina con el barco)
      const uEsp = { t: { value: 0 }, k: { value: 1 } };
      const espuma = (() => {
        const ps = [], al = [], ix = [], L = CONT.length;
        CONT.forEach((q, i) => { const nn = normales[i]; for (const [o, a] of [[-.3, 1], [.5, .9], [1.7, 0]]) { ps.push(q[0] + nn[0] * o, 0, q[1] + nn[1] * o); al.push(a); } });
        for (let i = 0; i < L; i++) { const a = i * 3, b = ((i + 1) % L) * 3; for (let r = 0; r < 2; r++) ix.push(a + r, b + r, a + r + 1, a + r + 1, b + r, b + r + 1); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('al', new T.Float32BufferAttribute(al, 1)); g.setIndex(ix); propios.push(g);
        const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: uEsp, transparent: true, depthWrite: false, side: T.DoubleSide,
          vertexShader: 'attribute float al; varying float vA; varying vec2 vP; void main(){ vA = al; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
          fragmentShader: `uniform float t, k; varying float vA; varying vec2 vP;
            float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
            void main(){ float m = n(vP * 2.2 + vec2(t * .7, -t * .4)) * .6 + n(vP * 5. - t) * .4; float a = smoothstep(.35, .55, m + vA * .55 - .35) * vA; gl_FragColor = vec4(vec3(.96, 1., 1.), a * .85 * k); }` }));
        m.position.y = .03; m.renderOrder = 1; propios.push(m.material); esc.add(m); return m;
      })();

      /* ---------- el horizonte: la isla con su volcán, El Arco, nubes, un velero y gaviotas ---------- */
      {
        const lejos = new T.Group();
        const isla = (x, z, s) => {
          const g = new T.Group();
          g.add(at(cil(18 * s, 22 * s, 2.4, '#ead4a4', 28), 0, .6, 0), at(cono(16 * s, 26 * s, '#5fae5c', 24), 0, 13 * s, 0), at(cono(8.4 * s, 9 * s, '#8a6a58', 20), 0, 24 * s, 0), at(cil(3.2 * s, 3.2 * s, .5, '#ff7a3c', 14), 0, 28.3 * s, 0));
          for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + .3, r = 17 * s; g.add(at(cil(.35, .5, 5, '#8a6a4a', 5), Math.cos(a) * r, 3.4, Math.sin(a) * r), at(elip(2.6, .9, 2.6, '#3fa45a', 8), Math.cos(a) * r, 6, Math.sin(a) * r)); }
          g.position.set(x, -.4, z); return g;
        };
        lejos.add(isla(-60, -190, 1.1));
        { const a = new T.Group(); a.add(at(cil(4, 5.5, 18, '#b99a7e', 10), -6, 8, 0), at(cil(4, 5.5, 18, '#b99a7e', 10), 6, 8, 0), at(rt(caja(18, 6, 7, '#c2a386', .4), 0, 0, 0), 0, 18, 0), at(elip(9, 3, 4, '#5fae5c', 10), 0, 21.5, 0)); a.position.set(95, -1, -170); a.rotation.y = -.4; lejos.add(a); }
        lejos.add(at(cono(34, 30, '#9aa6c4', 20), -170, 10, -260), at(cono(26, 22, '#a7b2cc', 18), 160, 6, -280), at(cono(30, 18, '#a3aec9', 18), 220, 5, 120), at(cono(24, 16, '#a3aec9', 18), -230, 4, 150));
        const ml = malla(lejos, mMate, false); ml.receiveShadow = false; esc.add(ml);
      }
      const nubes = (() => { const g = new T.Group(); for (let i = 0; i < 18; i++) { const a = ra(0, TAU), r = ra(140, 300), s = ra(7, 16), c = new T.Group(); for (const [x, y, z, q] of [[0, 0, 0, 1], [1.05, -.12, .1, .78], [-1.05, -.1, -.1, .74], [.45, .34, -.25, .7], [-.5, .28, .25, .62], [1.8, -.3, 0, .46], [-1.75, -.28, .05, .44]]) c.add(at(elip(q * 1.15, q * .82, q, '#ffffff', 10), x, y, z)); c.scale.setScalar(s); c.position.set(Math.sin(a) * r, ra(26, 70), Math.cos(a) * r); g.add(c); } const m = malla(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false }), false); m.receiveShadow = false; propios.push(m.material); esc.add(m); return m; })();
      const velero = (() => { const g = G(at(caja(4.4, .9, 1.4, BL, .4), 0, .3, 0), at(cil(.08, .08, 6, BL, 5), .3, 3.6, 0), at(pz(new T.ShapeGeometry(new T.Shape([[0, 0], [2.6, 0], [0, 5.2]].map(q => new T.Vector2(q[0], q[1])))), '#ffffff'), .4, 1.1, 0), at(pz(new T.ShapeGeometry(new T.Shape([[0, 0], [-2, 0], [0, 4.4]].map(q => new T.Vector2(q[0], q[1])))), '#ff7a3c'), .2, 1.1, .02)); const m = malla(g, mMate, false); m.material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); propios.push(m.material); m.position.set(-120, 0, -95); esc.add(m); return m; })();
      const gavs = [0, 1, 2].map(k => { const g = new T.Group(), ala = new T.BufferGeometry(); ala.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.12, 0, 0, .12, .9, 0, 0], 3)); ala.computeVertexNormals(); propios.push(ala); const mt = new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide }); propios.push(mt); const a = new T.Mesh(ala, mt), b = new T.Mesh(ala, mt); b.scale.x = -1; const cu = new T.Mesh(new T.SphereGeometry(.16, 8, 6), mt); cu.scale.set(1, .9, 2.2); propios.push(cu.geometry); g.add(a, b, cu); esc.add(g); g.scale.setScalar(.8); return { g, a, b, f: k * 2.1, r: 24 + k * 5, h: 15 + k * 2.5 }; });

      /* ---------- el bote con Frida y Baileys, amarrado atrás ---------- */
      const bote = new T.Group(), perros = [];
      {
        const g = new T.Group();
        g.add(at(rt(caja(2.6, .38, 1.5, '#ff7a3c', .5), 0, 0, 0), 0, .1, 0), at(caja(2.2, .1, 1.1, '#9aa3ad', .3), 0, .02, 0), at(caja(.4, .5, .3, NEGRO, .3), -1.4, .35, 0), at(caja(.12, .6, .2, '#4b525c', .3), -1.48, -.1, 0));
        for (const z of [-.6, .6]) g.add(at(rt(cil(.24, .24, 2.4, '#ff8a4c', 12), 0, 0, PI / 2), .05, .2, z));
        g.add(at(elip(.36, .26, .75, '#ff8a4c', 12), 1.25, .2, 0));
        g.traverse(m => { if (m.isMesh) m.castShadow = true; });
        bote.add(malla(g));
        const BLA = '#f6f1e8', CAF = '#c9853f', CAF2 = '#7a4a22', NEG = '#2b2420';
        const frida = G(at(elip(.42, .3, .26, CAF), 0, .62, 0), at(elip(.36, .16, .24, NEG), -.02, .8, 0), at(elip(.36, .2, .22, BLA), .02, .5, 0),
          ...[[-.26, -.13], [-.26, .13], [.26, -.13], [.26, .13]].map(([x, z]) => at(cil(.07, .06, .44, BLA, 7), x, .24, z)),
          at(bola(.25, CAF, 12), .44, .9, 0), at(elip(.16, .12, .14, BLA), .64, .83, 0), at(bola(.055, NEG, 8), .78, .87, 0), at(caja(.05, .17, .08, BLA), .58, 1.02, 0),
          at(bola(.04, NEG, 6), .6, .96, .1), at(bola(.04, NEG, 6), .6, .96, -.1), at(rt(elip(.07, .2, .12, CAF2), .25, 0, 0), .42, .8, .22), at(rt(elip(.07, .2, .12, CAF2), -.25, 0, 0), .42, .8, -.22));
        const bai = G(at(bola(.26, BLA, 10), 0, .45, 0), at(bola(.2, BLA, 9), .17, .5, .1), at(bola(.2, BLA, 9), -.15, .5, -.08), at(bola(.19, BLA, 9), .05, .62, -.1), at(bola(.18, BLA, 9), -.08, .58, .12),
          ...[[-.14, -.1], [-.14, .1], [.14, -.1], [.14, .1]].map(([x, z]) => at(bola(.1, BLA, 7), x, .15, z)),
          at(bola(.22, BLA, 10), .32, .78, 0), at(bola(.12, BLA, 8), .3, .97, .14), at(bola(.12, BLA, 8), .3, .97, -.14), at(bola(.14, '#fff8ee', 8), .44, .74, 0), at(bola(.045, NEG, 6), .55, .76, 0),
          at(bola(.035, NEG, 6), .47, .84, .09), at(bola(.035, NEG, 6), .47, .84, -.09), at(elip(.06, .025, .05, '#ff8fa8'), .52, .69, 0));
        const colas = [G(at(rt(cil(.04, .025, .38, CAF, 6), 0, 0, -.5), -.1, .16, 0), at(bola(.05, BLA, 6), -.2, .33, 0)), G(at(bola(.12, BLA, 8), -.08, .1, 0), at(bola(.09, BLA, 7), -.02, .2, 0))];
        [[frida, colas[0], .35, -.3, .3, [-.46, .74]], [bai, colas[1], -.45, .3, -.4, [-.3, .55]]].forEach(([cuerpo, cola, x, z, ry, pc]) => {
          const d = new T.Group(), mc = new T.Mesh(fundeGeo(cuerpo), mJ), mt = new T.Mesh(fundeGeo(cola), mJ), pc2 = new T.Group();
          mc.castShadow = true; pc2.position.set(pc[0], pc[1], 0); pc2.add(mt); d.add(mc, pc2); d.scale.setScalar(.72); d.position.set(x, .08, z); d.rotation.y = PI + ry; bote.add(d);
          perros.push({ g: d, cola: pc2, x0: x, brinco: 0, vy: 0, yy: 0 });
        });
        esc.add(bote);
      }
      const cuerda = new T.Mesh(new T.CylinderGeometry(.025, .025, 1, 5), new T.MeshLambertMaterial({ color: '#e9dcc0' })); propios.push(cuerda.geometry, cuerda.material); esc.add(cuerda);

      /* ---------- lluvia de la tormenta ---------- */
      const NLL = 180, lluvia = new T.InstancedMesh(new T.BoxGeometry(.025, .7, .025), new T.MeshBasicMaterial({ color: '#dfe9ff', transparent: true, opacity: .45, depthWrite: false }), NLL);
      lluvia.frustumCulled = false; lluvia.instanceMatrix.setUsage(T.DynamicDrawUsage); lluvia.visible = false; esc.add(lluvia); propios.push(lluvia.geometry, lluvia.material);
      const gotas = Array.from({ length: NLL }, () => ({ x: ra(-14, 14), y: ra(0, 16), z: ra(-10, 10) })), ob = new T.Object3D();

      /* ---------- muñecos ---------- */
      const recto = new T.Quaternion();
      const PV = P.map((p, i) => {
        const g = new T.Group(), er = new T.Group(), gy = new T.Group(), porta = new T.Group(), fig = X.figura(p.j);
        porta.add(fig); gy.add(porta); er.add(gy); g.add(er); g.position.set(p.x, 0, p.z); barco.add(g);
        fig.traverse(m => { if (m.isMesh) m.castShadow = true; });
        const F = fig.fig || {}, H = fig.H || 1.8;
        // su salvavidas (en su color, con franjas blancas), escondido hasta que cae al agua
        const boya = new T.Mesh(fundeGeo(G(rayado(toro(.42, .13, p.j.col, 26, 10), '#ffffff', 4)))); boya.material = mJ; boya.rotation.x = PI / 2; boya.visible = false; boya.castShadow = true; esc.add(boya);
        // aro en el piso: color = listo para empujar; la rayita blanca = la fuerza para agarrarse
        const ua = { c: { value: new T.Color(p.j.col) }, a: { value: .9 }, k: { value: 1 }, on: { value: 1 }, aga: { value: 0 } };
        const aro = new T.Mesh(new T.PlaneGeometry(1.5, 1.5).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: ua, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
          vertexShader: 'varying vec2 vU; void main(){ vU = position.xz / .75; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `uniform vec3 c; uniform float a, k, on, aga; varying vec2 vU;
            void main(){ float r = length(vU), an = atan(vU.x, -vU.y) / 6.2832 + .5;
              float aro = smoothstep(.62, .66, r) * (1. - smoothstep(.86, .9, r));
              float fz = smoothstep(.5, .53, r) * (1. - smoothstep(.6, .63, r)) * step(an, k) * step(k, .995);
              vec3 col = mix(c, vec3(1.), aga * .55);
              float al = aro * mix(.3, 1., on) + fz;
              gl_FragColor = vec4(mix(col, vec3(1.), fz), al * a); }` }));
        aro.position.set(p.x, .025, p.z); aro.renderOrder = 5; barco.add(aro); propios.push(aro.geometry, aro.material);
        return { g, er, gy, porta, fig, F, H, arms: F.arms || [], legs: F.legs || [], boya, aro, ua, yaw: p.mira, ges: '', sq: 0, tum: 0, w: new T.Vector3(), wv: new T.Vector3(), en: 'cub', tAgua: 0, sp: new T.Vector3(), lanza: null, risa: 0, tSal: 0, chap: 0 };
      });
      const gesto = (o, k) => { if (o.ges !== k) { o.ges = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };

      /* ---------- marcador ---------- */
      let hud = null, marE = null, olaE = null; const fichas = [], pips = [];
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('yt-raiz');
        rayoE = MINI.el('div', 'yt-rayo', null, X.dom);
        hud = MINI.el('div', 'yt-hud' + (n <= 2 ? ' yt-pocos' : ''), null, X.dom); hud.hidden = true;
        const lados = [MINI.el('div', 'yt-lado', null, hud)]; marE = MINI.el('div', 'yt-mar', null, hud); marE.innerHTML = SVG.ola; const pp = MINI.el('span', 'yt-pips', null, marE); for (let k = 0; k < 6; k++) pips.push(MINI.el('i', null, null, pp));
        lados.push(MINI.el('div', 'yt-lado', null, hud));
        jug.forEach((j, i) => { const c = MINI.el('div', 'yt-j', null, lados[i < Math.ceil(n / 2) ? 0 : 1]); c.style.setProperty('--c', j.col); MINI.el('i', 'yt-pto', null, c); MINI.el('b', null, j.n, c); const vd = MINI.el('span', 'yt-vid', null, c); vd.innerHTML = SVG.boya + SVG.boya; fichas.push({ c, vid: [...vd.children], lug: MINI.el('span', 'yt-lug', '', c) }); });
        olaE = MINI.el('div', 'yt-ola', null, X.dom); olaE.innerHTML = SVG.ola; MINI.el('b', null, '¡Ola!', olaE); olaE.hidden = true;
      }
      function cartel(txt, sub, c) { if (!conDom) return; tCart = 2.4; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'yt-cartel', null, X.dom); if (c) cartelE.style.setProperty('--c', c); MINI.el('b', null, txt, cartelE); if (sub) MINI.el('span', null, sub, cartelE); }
      const avisa = (txt, c, ms) => { if (tCart > .3) return; ui.aviso(txt, c, ms); };

      /* ---------- cámara ---------- */
      const cm = { az: 0, el: .9, d: 26, x: .8, y: DY, z: 0 }, co = Object.assign({}, cm), JG = Object.assign({}, cm);
      let tMg = 0;
      const PTS = [];
      { // la cubierta con un poco de mar alrededor, las cabezas y la espuma; y los que flotan junto a la proa y la popa
        for (let i = 0; i < CONT.length; i += 3) { const q = CONT[i], nn = normales[i]; PTS.push([q[0] + nn[0] * .9, DY - .3, q[1] + nn[1] * .9], [q[0] - nn[0] * .4, DY + 2.45, q[1] - nn[1] * .4]); }
        PTS.push([XS - 1.9, .9, 2.2], [XS - 1.9, .9, -2.2], [XB + 1.5, .9, 1.2], [XB + 1.5, .9, -1.2]);
      }
      function encuadra() {
        const k = MINI.forma ? MINI.forma(Wd, Hh) : clamp((Wd / Hh - .53) / .97, 0, 1), az = k < .5 ? -PI / 2 : 0, el = k < .5 ? .9 + (.5 - k) * .08 : .98 - .14 * k;
        azCam = az;
        if (MINI.encuadre) {
          const mg = MINI.margenes ? MINI.margenes(X.dom, { hud: '.yt-hud', tactil: X.ent.humanos }) : { arr: 70, aba: 10, izq: 10, der: 10 };
          Object.assign(JG, MINI.encuadre(cam, PTS, { az, el, W: Wd, H: Hh, margen: mg, y: DY }));
        } else { Object.assign(JG, { az, el, x: .8, y: DY, z: 0, d: 30 / Math.min(1, cam.aspect) }); }
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .45; cam.position.y += (Math.random() - .5) * sac * .45; cam.position.z += (Math.random() - .5) * sac * .3; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position); uMar.cam.value.set(cam.position.x, cam.position.z);
      }
      function camara(dt) {
        if (fase === 'podio') return;
        tMg -= dt; if (tMg <= 0 && fase !== 'intro') { tMg = .5; encuadra(); }
        let vel = 2.4;
        if (fase === 'intro') { const an = Math.min(1, cam.aspect / 1.4); cm.az = .55 + Math.sin(tv * .13) * .5; cm.el = .2; cm.d = 25 / Math.max(.45, an); cm.x = .8; cm.y = DY + .9; cm.z = 0; vel = 5; }
        else {
          Object.assign(cm, JG); if (fase === 'cuenta') vel = 2.2;
          if (fase === 'remate' && tRem > 1 && ganador) { const o = PV[ganador.i]; o.g.getWorldPosition(v3); cm.x = v3.x; cm.z = v3.z; cm.y = v3.y + 1.1; cm.d = Math.max(9, 7 / Math.min(1, cam.aspect)); cm.el = .42; cm.az = JG.az + .35; vel = 2.2; }
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (cm.el - co.el) * k; co.d += (cm.d - co.d) * k; co.x += (cm.x - co.x) * k; co.y += (cm.y - co.y) * k; co.z += (cm.z - co.z) * k; co.az += angdif(co.az, cm.az) * k;
        pose();
      }

      /* ---------- música: calipso de tambores de acero (propio), y el mar de fondo ---------- */
      const MEL = [659, 0, 784, 659, 0, 523, 587, 0, 698, 0, 880, 698, 0, 587, 659, 0, 784, 0, 988, 784, 0, 659, 587, 0, 523, 0, 659, 784, 1047, 0, 784, 0];
      const MEL2 = [440, 0, 523, 659, 0, 523, 587, 0, 698, 0, 659, 587, 0, 523, 494, 0, 440, 0, 523, 659, 0, 784, 659, 0, 587, 0, 523, 494, 440, 0, 330, 0];
      const BAJO = [131, 175, 196, 131], BAJO2 = [110, 147, 165, 110];
      function musica(dt) {
        if (!hayHum || (fase !== 'juego' && fase !== 'cuenta')) return; tComp -= dt; if (tComp > 0) return; if (tComp < -.4) tComp = 0;
        tComp += torm ? .158 : .19 - .02 * Math.min(1, t / T_TORM); const k = comp++, e = k % 32, bar = (k >> 3) % 4;
        const f = (torm ? MEL2 : MEL)[e]; if (f) { son.tono(f, f, .24, 'sine', .04); son.tono(f * 2, f * 2, .09, 'triangle', .01); }
        if (e % 8 === 0 || e % 8 === 3 || e % 8 === 6) { const b = (torm ? BAJO2 : BAJO)[bar]; son.tono(b, b, .22, 'triangle', .07); }
        if (e % 2 === 1) son.ruido(.04, 7000, 6000, .012, 2);
      }

      /* ---------- de coordenadas del barco al mundo ---------- */
      const mundo = (x, y, z, out) => { out = out || v3; return out.set(x, y, z).applyMatrix4(barco.matrixWorld); };
      const emite = (x, y, z, o) => { mundo(x, y, z); ch.emite(v3.x, v3.y, v3.z, o); };

      /* ---------- cada cuadro ---------- */
      function cuadro(dt, dj) {
        if ((nCu++ & 1) === 0 || fase === 'remate' || fase === 'podio') sol.shadow.needsUpdate = true;   // la sombra se recalcula un cuadro sí y uno no
        uMar.t.value = tv; uEsp.t.value = tv; mCh.forEach(c => { c.u.t.value = tv; });
        sac = Math.max(0, sac - dt * 2.8); nSon = 0; if (tCart > 0) tCart -= dt;
        // el barco: la pendiente decide cómo se inclina (sin girar)
        v4.set(S.x, -1, S.z).normalize(); q1.setFromUnitVectors(v4, ABJ); flota.quaternion.copy(q1); flota.position.y = S.hy * .12 + .04 * Math.sin(tv * 1.3);
        recto.copy(q1).invert(); recto.slerp(q2.identity(), .45);   // los muñecos se enderezan a medias: se ven inclinados hacia la cuesta
        flota.updateMatrixWorld(true);
        // tormenta: el cielo se oscurece poco a poco
        tormK += ((torm && fase !== 'podio' ? 1 : 0) - tormK) * Math.min(1, dt * .6); uMar.torm.value = tormK;
        esc.background.copy(CIELO).lerp(CIELO_T, tormK); esc.fog.color.copy(esc.background); domo.material.color.setRGB(1, 1, 1).lerp(col.set('#7b7f9c'), tormK); hemi.intensity = 1.05 - .35 * tormK; sol.intensity = (2.45 - 1.2 * tormK) * (tRayo < .18 ? 2.2 : 1);
        tRayo += dt; if (torm && fase === 'juego' && Math.random() < dt * .08) { tRayo = 0; if (rayoE) { rayoE.classList.remove('yt-on'); void rayoE.offsetWidth; rayoE.classList.add('yt-on'); } son.ruido(1.6, 220, 60, .16, .6, .25); son.tono(70, 40, 1.4, 'sawtooth', .04, .2); }
        lluvia.visible = tormK > .05 && fase !== 'podio';
        if (lluvia.visible) { lluvia.material.opacity = .45 * tormK; for (let i = 0; i < NLL; i++) { const g = gotas[i]; g.y -= dt * 22; g.x += dt * 4; if (g.y < 0) { g.y += 16; g.x = co.x + ra(-14, 14); g.z = co.z + ra(-10, 10); } ob.position.set(g.x, g.y, g.z); ob.rotation.z = -.18; ob.updateMatrix(); lluvia.setMatrixAt(i, ob.matrix); } lluvia.instanceMatrix.needsUpdate = true; }
        // nubes, velero, gaviotas, bote
        nubes.rotation.y += dt * .004;
        velero.position.x += dt * 1.4; if (velero.position.x > 160) velero.position.x = -160; velero.position.y = .15 * Math.sin(tv * .9);
        gavs.forEach(q => { const a = tv * .32 + q.f; q.g.position.set(1 + Math.cos(a) * q.r, q.h + Math.sin(tv * .7 + q.f), Math.sin(a) * q.r * .7 - 2); q.g.rotation.set(0, -a, Math.sin(a) * .25); const al = Math.sin(tv * 7 + q.f) * .5; q.a.rotation.z = al; q.b.rotation.z = -al; q.g.visible = tormK < .7; });
        { const bx = XS - 4.4, bz = .3 * Math.sin(tv * .4); bote.position.set(bx, .05 + .08 * Math.sin(tv * 1.6 + 1), bz); bote.rotation.set(.05 * Math.sin(tv * 1.3), .1 * Math.sin(tv * .37), .06 * Math.sin(tv * 1.1 + 2)); mundo(XS - .95, -.62, 0); v4.set(bx + 1.35, .25, bz); const d = v4.distanceTo(v3); cuerda.position.copy(v3).add(v4).multiplyScalar(.5); cuerda.scale.set(1, d, 1); cuerda.quaternion.setFromUnitVectors(ARR, v4.sub(v3).normalize()); }
        for (const d of perros) { d.cola.rotation.y = Math.sin(tv * (d.brinco > 0 ? 22 : 9) + d.x0) * .7; d.vy -= 20 * dt; d.yy = Math.max(0, d.yy + d.vy * dt); if (d.yy === 0) { d.vy = 0; if (d.brinco > 0) { d.brinco--; d.vy = 3.6; } } d.g.position.y = .08 + d.yy; }
        // banderita y campana
        { const tl = bandera.children[0], pp = tl.geometry.attributes.position, b = tl.userData.base; for (let i = 0; i < pp.count; i++) { const x = b[i * 3]; pp.setZ(i, Math.sin(x * 7 - tv * 8) * .07 * x * (1 + tormK)); } pp.needsUpdate = true; }
        campana.rotation.x += ((campana.userData.g || 0) * Math.sin(tv * 15) - campana.rotation.x) * Math.min(1, dt * 20); campana.userData.g = Math.max(0, (campana.userData.g || 0) - dt * .5);
        // estorbos
        pelM.gr.position.set(pel.x, RBo, pel.z);
        { const sp = Math.hypot(pel.vx, pel.vz); if (sp > .02) { v4.set(pel.vz, 0, -pel.vx).normalize(); pelM.m.rotateOnWorldAxis(v4, sp * dj / RBo); } }
        sillas.forEach((s, i) => { const m = sillaM[i], sp = Math.hypot(s.vx, s.vz); m.position.set(s.x, 0, s.z); m.rotation.z = Math.sin(tv * 30) * .012 * Math.min(1, sp); });
        // charcos (la hielera tiene el suyo siempre)
        mCh.forEach((c, k) => { const q = charcos[k]; if (!q || fase === 'podio') { c.m.visible = false; return; } const kk = Math.min(1, q.vida / 3), r = q.r * (.55 + .45 * kk); c.m.visible = true; c.m.position.set(q.x, .014, q.z); c.m.scale.set(r, 1, r * .86); c.m.rotation.y = q.i * 1.3; c.u.a.value += (kk * .8 - c.u.a.value) * Math.min(1, dt * 4); });
        // flechas del aviso
        flechas.visible = false; let prox = null; for (const o of olas) if (o.est === 0 && (!prox || o.t0 < prox.t0)) prox = o;
        if (prox && fase === 'juego') { const k = clamp((t - prox.tAv) / (prox.t0 - prox.tAv), 0, 1); flechas.visible = true; flechas.rotation.y = Math.atan2(-prox.dz, prox.dx); fMat.forEach((m, i) => { const j = i >> 1, on = k * 3 > j ? 1 : .25, pu = .75 + .25 * Math.sin(tv * 14 - j); m.opacity = (i & 1 ? .85 : .95) * on * pu * Math.min(1, (t - prox.tAv) * 4); }); }
        else if (t - tGolpe < .5 && ultOla && fase === 'juego') { flechas.visible = true; fMat.forEach((m, i) => { m.opacity = (1 - (t - tGolpe) / .5) * (i & 1 ? .85 : 1); }); }
        // la ola que viene
        mOlas.forEach(q => { q.m.visible = false; });
        let kO = 0;
        for (const o of olas) {
          if (kO >= mOlas.length) break; const q = mOlas[kO];
          const dur = o.t0 - o.tAv, u = (t - o.tAv) / dur; if (u < 0 || u > 1.5) continue; kO++;
          const dist = 26 * (1 - u), H = (.4 + o.A * 3.4) * sst(0, .35, u) * (u < 1 ? sst(2.5, 8, dist) : 0);
          q.m.visible = H > .02; q.m.position.set(.8 - o.dx * dist, -.05, -o.dz * dist); q.m.rotation.y = Math.atan2(o.dx, o.dz); q.m.scale.set(1, H, 1);
          if (u > .2 && u < 1 && Math.random() < dt * 30 * u) { v3.set(-o.dz, 0, o.dx); const s = ra(-18, 18); ch.emite(.8 - o.dx * (dist - .6) + v3.x * s, H * .95, -o.dz * (dist - .6) + v3.z * s, { n: 1, col: ['#ffffff', '#e8fbff'], vel: .6, arriba: 2, tam: .22, vida: .6, g: 6, dx: o.dx * 3, dz: o.dz * 3 }); }
        }
        uEsp.k.value = .75 + .25 * Math.sin(tv * 1.3);
        // letrero de la ola en la orilla de la pantalla
        if (olaE) {
          if (prox && fase === 'juego' && tCart <= .2) { const r = rayo(CX0, 0, -prox.dx, -prox.dz) + 1.9; mundo(CX0 - prox.dx * r, -DY, -prox.dz * r); v3.project(cam); let sx = v3.x, sy = v3.y; if (v3.z > 1) { sx = -sx; sy = -sy; } const m = Math.max(Math.abs(sx) / .82, Math.abs(sy) / .72, 1); sx /= m; sy /= m; olaE.hidden = false; const rb = Hh <= 520 ? 34 : 44; olaE.style.left = clamp((sx * .5 + .5) * Wd, rb + 4, Wd - rb - 4).toFixed(0) + 'px'; olaE.style.top = clamp((-sy * .5 + .5) * Hh, rb + 70, Hh - rb - 30).toFixed(0) + 'px'; }
          else if (!olaE.hidden) olaE.hidden = true;
        }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        musica(dt);
        tMar -= dt; if (tMar <= 0 && hayHum) { tMar = 2.3 + Math.random(); son.ruido(1.8, 420, 260, .022 + .02 * tormK, .5); }
        // muñecos
        const enCancha = fase === 'juego' || fase === 'remate' || fase === 'cuenta';
        P.forEach((p, i) => muneco(p, PV[i], i, dt, dj, enCancha));
        if (fase === 'remate' && tRem > 1.1) { tConf -= dt; if (tConf <= 0 && ganador) { tConf = .08; const o = PV[ganador.i]; o.g.getWorldPosition(v3); ch.emite(v3.x, v3.y + 4.6, v3.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.2, arriba: 1.2, tam: .11, vida: 2, g: 5, plano: true, rx: 3.6 }); } tBocina -= dt; if (tBocina <= 0 && tRem < 3) { tBocina = 1.2; son.tono(196, 196, .5, 'square', .05); son.tono(247, 247, .5, 'square', .04); } }
        ch.tick(dt); camara(dt);
      }
      function muneco(p, o, i, dt, dj, enCancha) {
        const enC = p.est === 'cub' || p.est === 'borde';
        if (enC) {
          if (o.en !== 'cub') { o.en = 'cub'; barco.attach(o.g); o.g.quaternion.identity(); o.boya.visible = false; o.porta.position.set(0, 0, 0); o.porta.rotation.set(0, 0, 0); o.fig.scale.setScalar(1); }
          o.g.position.set(p.x, 0, p.z); o.er.quaternion.copy(recto);
          const sp = Math.hypot(p.vx, p.vz), im = Math.hypot(p.ctl.x, p.ctl.z);
          const obj = p.est === 'borde' ? Math.atan2(-p.sal.x, -p.sal.z) : (im > .25 || p.emb > 0) ? p.mira : sp > 1.4 ? Math.atan2(p.vx, p.vz) : o.yaw;
          o.yaw += angdif(o.yaw, obj) * Math.min(1, dt * 12); o.gy.rotation.y = o.yaw;
          o.sq = Math.max(0, o.sq - dt * 4);
          const gana = fase === 'remate' && p === ganador && tRem > 1.1;
          let modo = false, ges = 'feliz', ag = p.aga ? 1 : 0;
          if (gana) { modo = 'festeja'; ges = 'risa'; o.yaw += angdif(o.yaw, azCam) * Math.min(1, dt * 5); }
          else if (p.est === 'borde') { modo = 'cae'; ges = 'wow'; }
          else if (p.emb > 0) { modo = 'empuja'; ges = 'enojo'; }
          else if (p.atur > 0) { modo = 'cae'; ges = 'wow'; }
          else if (p.aga) { modo = false; ges = 'enojo'; }
          else if (sp > 2.6 && im < .3) { modo = 'cae'; ges = 'wow'; }
          else if (im > .25) modo = sp > 3 ? 'corre' : true;
          else if (fase === 'remate') { modo = 'triste'; ges = 'triste'; }
          o.fig.anim(tv, modo); gesto(o, ges);
          if (ag && o.arms.length) { o.arms.forEach(a => { a.rotation.x = -1.1; }); }
          // agarrado: agachado; tambaleándose: se va de lado; empujón: estirado
          const bajo = ag ? .14 : 0, lado = p.est === 'borde' ? Math.sin(tv * 18) * .18 + .32 : 0;
          o.porta.position.y += (-bajo - o.porta.position.y) * Math.min(1, dt * 14); o.porta.rotation.x += ((ag ? .32 : p.emb > 0 ? .25 : 0) + lado - o.porta.rotation.x) * Math.min(1, dt * 14);
          o.porta.scale.set(1 + o.sq * .12, 1 - o.sq * .16 - ag * .1, 1 + o.sq * .12);
          o.porta.rotation.z = p.atur > 0 ? Math.sin(tv * 34) * .1 : 0;
          // al volver a subir, parpadea mientras no lo pueden tirar
          o.g.visible = !(p.inv > 0 && Math.floor(tv * 12) % 3 === 0);
          // aro
          o.aro.visible = enCancha && fase !== 'remate'; o.aro.position.set(p.x, .025, p.z); o.ua.on.value = p.cd <= 0 ? 1 : 0; o.ua.k.value = p.fuerza; o.ua.aga.value = ag; o.ua.a.value = p.inv > 0 ? .4 : 1;
          o.aro.scale.setScalar(p.cd <= 0 ? 1 + .05 * Math.sin(tv * 7 + i) : .86);
          if (p.aga && Math.random() < dt * 8) emite(p.x, .1, p.z, { n: 1, col: ['#ffffff', p.j.col], vel: .6, arriba: .6, tam: .08, vida: .3, g: 3 });
          if (p.emb > 0 && Math.random() < .6) emite(p.x, .4, p.z, { n: 1, col: ['#ffffff', p.j.col], vel: .7, arriba: 1, tam: .14, vida: .3, g: 3 });
          // el nombre solo si también se ve el cuerpo: con los pies fuera de la pantalla (o tapados por el borde de abajo) no se pone
          mundo(p.x, o.H * .35, p.z, v4); const sc0 = MINI.aPantalla(v4.x, v4.y, v4.z, cam, Wd, Hh), cuerpo = sc0[2] && sc0[1] < Hh - 6 && sc0[1] > 0 && sc0[0] > 0 && sc0[0] < Wd && o.g.visible !== false;
          mundo(p.x, o.H + .55, p.z, v4);
          const s = MINI.aPantalla(v4.x, v4.y, v4.z, cam, Wd, Hh); pon(i, s[0], s[1], enCancha && s[2] && (cuerpo || p.inv > 0) && fase !== 'remate');
          o.w.copy(v4);
          return;
        }
        pon(i, 0, 0, false); o.aro.visible = false;
        // al agua: vuela hacia afuera, chapuzón, le avientan el salvavidas; si le quedan vidas lo jalan a la popa y sube por la escalera
        if (o.en === 'cub') {
          o.en = 'vuela'; o.tAgua = 0; esc.attach(o.g); o.g.visible = true; mundo(p.x, 0, p.z, o.sp);
          v4.set(p.sal.x, 0, p.sal.z).applyQuaternion(flota.quaternion); o.wv.set(v4.x * .9, 4.2, v4.z * .9); o.tum = 0; o.lanza = null;
        }
        const tc = t - p.tc;
        if (o.en === 'vuela') {
          o.wv.y -= 20 * dt; o.g.position.addScaledVector(o.wv, dt); o.tum += dt * 7; o.porta.rotation.x = -o.tum * .6; o.gy.rotation.y += dt * 3;
          o.fig.anim(tv, 'cae'); gesto(o, 'wow');
          if (o.g.position.y < -.2) { o.en = 'agua'; o.tAgua = tc; chapuzon(o.g.position.x, o.g.position.z, p); o.porta.rotation.set(0, 0, 0); o.porta.position.y = -o.H * .5; o.g.position.y = 0; o.g.quaternion.identity(); o.er.quaternion.identity(); }
          return;
        }
        // flotando
        const yb = .06 * Math.sin(tv * 2.1 + i * 1.7);
        o.boya.position.set(o.g.position.x, .05 + yb, o.g.position.z); o.g.position.y = yb;
        if (!o.lanza) { o.lanza = { t: 0 }; const sb = salvaB.reduce((a, b) => { mundo(b.x, .2, b.z, v4); const d = v4.distanceTo(o.g.position); return !a || d < a.d ? { b, d } : a; }, null).b; mundo(sb.x, .3, sb.z, o.sp); o.lanza.o = o.sp.clone(); son.tono(1100, 1700, .25, 'sine', .05); }
        o.lanza.t += dt; const kl = clamp(o.lanza.t / .55, 0, 1);
        if (kl < 1) { o.boya.visible = true; o.boya.position.lerpVectors(o.lanza.o, o.g.position, kl); o.boya.position.y = o.lanza.o.y * (1 - kl) + 2.6 * Math.sin(kl * PI) + .05 * kl; o.boya.rotation.set(PI / 2 + kl * 6, 0, kl * 3); }
        else { o.boya.visible = true; o.boya.rotation.set(PI / 2, 0, 0); if (o.lanza.t < .6) { ch.emite(o.g.position.x, .1, o.g.position.z, { n: 8, col: ['#ffffff', '#cdf3ff'], vel: 1.6, arriba: 2.2, tam: .12, vida: .5 }); son.ruido(.12, 1500, 600, .04, 1); } }
        o.fig.anim(tv, kl < 1 ? 'cae' : false); o.porta.position.y = -o.H * .47;
        if (kl >= 1) { o.arms.forEach((a, s) => { a.rotation.z = (s ? -1 : 1) * 1.2; a.rotation.x = -.5; }); }
        if (p.est === 'fuera') {
          // se queda flotando cerca, a un lado de la proa o de la popa, y se ríe cuando cae otro
          const k = fuera.indexOf(p), sx = k % 2 ? XB + .9 : XS - 1.25, sz = (k < 2 ? 1 : -1) * (k % 2 ? 1 : 1.75);
          mundo(sx, 0, sz, v4); v4.y = 0; o.g.position.x += (v4.x - o.g.position.x) * Math.min(1, dt * .8); o.g.position.z += (v4.z - o.g.position.z) * Math.min(1, dt * .8);
          o.risa = Math.max(0, o.risa - dt); o.tSal = Math.max(0, o.tSal - dt);
          gesto(o, o.risa > 0 || o.tSal > 0 ? 'risa' : tc < 3 ? 'triste' : 'normal'); o.yaw += angdif(o.yaw, azCam) * Math.min(1, dt * 2); o.gy.rotation.y = o.yaw;
          if (o.tSal > 0) o.arms.forEach((a, s) => { a.rotation.z = (s ? -1 : 1) * (2 + Math.sin(tv * 20) * .4); });
          return;
        }
        // lo jalan a la popa y sube
        gesto(o, tc < 2 ? 'wow' : 'feliz');
        const kj = sst(1.5, 2.8, tc);
        if (tc < 2.8) { mundo(XS - 1.3, 0, 0, v4); o.g.position.x += (v4.x - o.g.position.x) * kj * Math.min(1, dt * 6); o.g.position.z += (v4.z - o.g.position.z) * kj * Math.min(1, dt * 6); o.yaw += angdif(o.yaw, Math.atan2(v4.x - o.g.position.x, v4.z - o.g.position.z)) * Math.min(1, dt * 4); o.gy.rotation.y = o.yaw; if (Math.random() < dt * 10 * kj) ch.emite(o.g.position.x, .05, o.g.position.z, { n: 1, col: ['#ffffff'], vel: .8, arriba: .8, tam: .12, vida: .4 }); }
        else {   // la escalera: del agua a la plataforma y a la cubierta
          if (o.en !== 'sube') { o.en = 'sube'; o.boya.visible = false; barco.attach(o.g); o.g.quaternion.identity(); o.porta.position.y = 0; o.porta.rotation.set(0, 0, 0); son.tono(500, 700, .1, 'triangle', .04); }
          const u = clamp((tc - 2.8) / (T_RESP - 2.8), 0, 1), y = u < .55 ? -DY + (u / .55) * (DY - .62) : -.62 + sst(.55, 1, u) * .62, x = XS - 1.05 + sst(0, 1, u) * 2;
          o.g.position.set(x, y + Math.abs(Math.sin(u * 14)) * .08, o.g.position.z * (1 - dt * 4)); o.yaw += angdif(o.yaw, PI / 2) * Math.min(1, dt * 8); o.gy.rotation.y = o.yaw; o.er.quaternion.copy(recto); o.fig.anim(tv, true);
        }
      }
      function chapuzon(x, z, p) {
        ch.emite(x, .1, z, { n: 34, col: ['#ffffff', '#cdf3ff', '#8fdcf2', '#ffffff'], vel: 3.6, arriba: 8.5, tam: .26, vida: 1.1 });
        ch.emite(x, .1, z, { n: 14, col: ['#ffffff'], vel: 5, arriba: 2, tam: .2, vida: .6, g: 8 });
        son.ruido(.6, 1600, 180, .2, .6); son.tono(260, 70, .4, 'sine', .12); for (let k = 0; k < 5; k++) son.tono(500 + Math.random() * 600, 900 + Math.random() * 500, .06, 'sine', .03, .25 + k * .07);
        sac = Math.max(sac, p.hum ? .6 : .35);
        for (const d of perros) d.brinco = 3;
        son.ruido(.07, 900, 700, .06, 2, .2); son.tono(560, 380, .08, 'square', .03, .2); son.tono(620, 420, .08, 'square', .03, .45);
        P.forEach((q, k) => { if (q !== p && q.est === 'fuera') PV[k].risa = 1.6; });
      }

      /* ---------- podio: en la cubierta, ya con el mar en calma ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; barco.add(pod.g); pod.g.position.set(CX0 - .9, 0, .2);
        if (hud) hud.hidden = true; if (cartelE) { cartelE.remove(); cartelE = null; } if (olaE) olaE.hidden = true;
        S.x = S.z = S.vx = S.vz = 0; olas.length = 0; charcos.length = 0; flechas.visible = false; lluvia.visible = false;
        pel.x = 4.7; pel.z = -1.4; pel.vx = pel.vz = 0; sillas.forEach((q, i) => { q.x = -4.6 + i * .2; q.z = i ? 2.3 : -2.3; q.vx = q.vz = 0; });
        P.forEach((p, i) => { pon(i, 0, 0, false); const o = PV[i]; o.aro.visible = false; o.boya.visible = false; o.g.visible = false; });
        // en pantalla parada van más juntitos
        const sp = cam.aspect < 1 ? 1.45 : 1.9, xs = ([[-.5, .5], [0, -1, 1], [-.5, -1.5, .5, 1.5]][ord.length - 2] || [0]).map(x => x * sp), hs = [1.0, .7, .45, .2], cs = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'], cs2 = ['#ff5a4f', '#3b9cf2', '#39c06f', '#ff7ac0'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + .9;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = hs[Math.min(k, 3)], ult = k === ord.length - 1 && ord.length > 2;
          // flotadores de alberca apilados como podio; el último, sentado en su salvavidas
          const gg = new T.Group(), nfl = Math.max(1, Math.round(h / .23));
          if (!ult) { for (let q = 0; q < nfl; q++) gg.add(at(rt(toro(.6, .14, q % 2 ? '#ffffff' : cs2[k % 4], 24, 10), PI / 2, 0, 0), 0, .14 + q * .23, 0)); gg.add(at(cil(.54, .54, .06, cs[k], 20), 0, nfl * .23 + .06, 0)); const m = malla(gg); m.position.set(x, 0, 0); pod.g.add(m); }
          const fy = ult ? -.62 : nfl * .23 + .09;
          const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d'); c2.fillStyle = cs2[k % 4]; c2.beginPath(); c2.arc(64, 64, 62, 0, TAU); c2.fill(); c2.fillStyle = '#ffffff'; c2.beginPath(); c2.arc(64, 64, 50, 0, TAU); c2.fill(); c2.fillStyle = '#43342c'; c2.font = '600 78px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(k + 1), 64, 70);
          const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; propios.push(tx);
          const pl = new T.Mesh(new T.CircleGeometry(.22, 28), new T.MeshBasicMaterial({ map: tx, toneMapped: false })); pl.position.set(x + (ult ? .55 : 0), ult ? .3 : Math.max(.26, fy * .48), ult ? .62 : .76); propios.push(pl.geometry, pl.material); pod.g.add(pl);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.08); o.fig.position.set(x, fy, 0); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          if (ult) { const b = o.boya; b.removeFromParent(); b.visible = true; b.position.set(x, .14, 0); b.rotation.set(PI / 2, 0, 0); pod.g.add(b); }
          pod.items.push({ o, k, h, fy, ult });
        });
        for (const d of perros) d.brinco = 4;
        son.notas([523, 659, 784, 1047], .13);
        sac = 0; encPodio();
      }
      /* el podio se ve desde estribor, con la isla al fondo, y se centra en lo que deja libre el panel de resultados */
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360); flota.updateMatrixWorld(true); pod.g.getWorldPosition(v3);
        co.az = .1; co.el = .14; const rx = Math.cos(co.az), rz = -Math.sin(co.az);
        if (asp <= 1.25) { const fr = Math.min(.5, (pod.items.length * 48 + 190) / Hh); co.d = Math.max(8.5, (pod.ancho + 1.1) / (tf * asp)); co.x = v3.x; co.z = v3.z; co.y = v3.y + 1.25 - fr * co.d * tf * .2; pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, Wd * .38) : Math.min(360, Wd * .4), f = Math.min(1, Math.max(.45, 1 - (pw + Wd * .035 + 16) / Wd));
        co.d = Math.max(8.5, (pod.ancho + 1.6) / (tf * asp * f)); const off = (1 - f) * co.d * tf * asp; co.x = v3.x + rx * off; co.z = v3.z + rz * off; co.y = v3.y + 1.15; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; pod.g.getWorldPosition(v3); ch.emite(v3.x + (Math.random() - .5) * 4, v3.y + 6, v3.z + (Math.random() - .5) * 9, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        for (const it of pod.items) {
          const o = it.o, F = o.fig.fig;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); o.fig.position.y = it.fy + Math.abs(Math.sin(tv * 5)) * .25; }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); o.arms.forEach((a, s) => { a.rotation.z = (s ? -1 : 1) * 1.15; }); }
          else if (it.k === 1) { o.fig.anim(tv + it.k, false); gesto(o, 'feliz'); if (F && F.arms) F.arms[0].rotation.z = 2.4 + .2 * Math.sin(tv * 9); }
          else { o.fig.anim(tv + it.k, false); gesto(o, 'normal'); if (F && F.head) F.head.rotation.y = .25 * Math.sin(tv * 1.3); }
        }
        for (const d of perros) if (d.brinco <= 0 && Math.random() < dt * .5) d.brinco = 1;
        encPodio();
      }

      return {
        cuadro, podio,
        tam(w, h) { Wd = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase === 'juego' || fase === 'remate' || fase === 'cuenta') { Object.assign(co, JG); pose(); } else if (fase === 'intro') { camara(0); Object.assign(co, cm); pose(); } else if (fase === 'podio' && pod) encPodio(); },
        muestraHud() { if (hud) hud.hidden = false; tMg = 0; },
        mar(k) { pips.forEach((e, i) => e.classList.toggle('yt-on', i < k)); },
        avisa(o) {
          campana.userData.g = .5 + o.A; const nd = o.A > .3 ? 3 : 2;
          for (let k = 0; k < nd; k++) { son.tono(1180, 1176, 1.1, 'sine', .07, k * .34); son.tono(3250, 3240, .5, 'sine', .02, k * .34); son.tono(2350, 2340, .7, 'triangle', .015, k * .34); }
          if (marE) { marE.classList.add('yt-alerta'); setTimeout(() => marE && marE.classList.remove('yt-alerta'), (o.t0 - o.tAv) * 1000); }
          if (o.id === 0) cartel('¡Viene una ola!', 'Mantén el botón para agarrarte', '#7fdcff');
          else if (o.A > .3 && !torm) avisa('¡Ola grande!', '#e2501c', 1300);
        },
        golpe(o) {
          sac = Math.max(sac, .35 + o.A * 2.2); campana.userData.g = .9;
          son.tono(95, 38, .7, 'sine', .14 + o.A * .2); son.ruido(.9, 1400, 220, .12 + o.A * .25, .55); son.tono(130, 95, .9, 'sawtooth', .015, .15);
          // espuma que revienta contra el costado y, si es grande, rocío por encima de la cubierta
          for (let k = 0; k < CONT.length; k += 3) { const nn = normales[k]; if (nn[0] * -o.dx + nn[1] * -o.dz < .35) continue; const q = CONT[k]; emite(q[0] + nn[0] * .3, -DY + .3, q[1] + nn[1] * .3, { n: 1 + Math.round(o.A * 4), col: ['#ffffff', '#e8fbff', '#bdeefa'], vel: 1.4, arriba: 4 + o.A * 12, tam: .12 + o.A * .14, vida: .9, dx: o.dx * 1.5, dz: o.dz * 1.5 }); }
          if (o.A > .19) for (let k = 0; k < 8; k++) emite(CX0 - o.dx * ra(2, 5) + ra(-4, 4) * Math.abs(o.dz), ra(1, 2.5), -o.dz * ra(1, 3) + ra(-2, 2) * Math.abs(o.dx), { n: 2, col: ['#ffffff', '#cdf3ff'], vel: .8, arriba: 1, tam: .14, vida: .8, g: 9, dx: o.dx * 5, dz: o.dz * 5 });
        },
        tormenta() { cartel('¡Tormenta!', 'Las olas vienen más seguido', '#c7b8ff'); son.ruido(2, 200, 80, .12, .5); son.notas([220, 262, 330, 440], .12, 'sawtooth', .05); },
        empuja(p) { if (nSon++ < 4) son.ruido(.2, 500, 2400, p.hum ? .1 : .05, .7); PV[p.i].sq = .45; emite(p.x, .3, p.z, { n: 6, col: ['#ffffff', p.j.col], vel: 2.2, arriba: 1.2, tam: .15, vida: .35, g: 4 }); },
        agarra(p) { if (nSon++ < 4) { son.tono(240, 170, .12, 'square', p.hum ? .05 : .02); son.ruido(.08, 3000, 1500, .03, 2); } },
        suelta(p) { if (p.hum) { avisa('¡Se te cansaron las manos!', '#8a776b', 1100); son.tono(300, 160, .3, 'triangle', .05); } },
        choque(A, B, fz) {
          if (fz < .8) return; const k = clamp(fz / 9, 0, 1); if (nSon++ < 4) { son.tono(190 + fz * 14, 85, .13, 'sine', .07 + k * .17); son.ruido(.07, 2200, 700, .04 + k * .08, 1.2); }
          emite((A.x + B.x) / 2, .9, (A.z + B.z) / 2, { n: 3 + Math.round(k * 11), col: ['#ffffff', '#ffe27a', A.j.col, B.j.col], vel: 1.8 + k * 4, arriba: 2 + k * 2.4, tam: .1 + k * .07, vida: .45 });
          PV[A.i].sq = Math.max(PV[A.i].sq, .3 + k * .6); PV[B.i].sq = Math.max(PV[B.i].sq, .3 + k * .6); if (fz > 4) sac = Math.max(sac, .2 + k * .5);
          for (const q of [A, B]) if (q.atur > .2 && fichas[q.i]) { const f = fichas[q.i].c; f.classList.remove('yt-pega'); void f.offsetWidth; f.classList.add('yt-pega'); }
        },
        pelota(fz, x, z) { if (fz < 1 || nSon++ > 4) return; son.tono(260 + fz * 30, 520 + fz * 40, .12, 'sine', clamp(fz * .018, .02, .1)); emite(x, RBo, z, { n: 3, col: ['#ffffff', '#ffd23f'], vel: 1.2, arriba: 1.5, tam: .09, vida: .3 }); },
        silla(s, fz, A) { if (nSon++ > 4) return; son.tono(150, 90, .15, 'square', clamp(fz * .012, .02, .07)); son.ruido(.12, 900, 400, .05, 1.5); if (A) { emite(A.x, .6, A.z, { n: 8, col: ['#ffffff', '#ffe27a'], vel: 2.5, arriba: 2, tam: .12, vida: .4 }); if (A.hum) avisa('¡Cuidado con la tumbona!', '#e2501c', 1100); } },
        arrastra(s, sp) { if (Math.random() < .06 && nSon++ < 4) son.ruido(.18, 700, 380, clamp(sp * .012, .01, .045), 3); if (Math.random() < .3) emite(s.x + (Math.random() - .5) * 1.4, .05, s.z, { n: 1, col: ['#e8d3b0'], vel: .5, arriba: .4, tam: .08, vida: .3 }); },
        chapotea(p, sp) { const o = PV[p.i]; o.chap -= 1 / 60; if (o.chap > 0) return; o.chap = .12; emite(p.x, .05, p.z, { n: 2, col: ['#ffffff', '#cdf3ff'], vel: 1.2, arriba: 1.2, tam: .09, vida: .3 }); if (nSon++ < 3 && Math.random() < .3) son.tono(1600, 2400, .06, 'sine', .02); },
        borda(p, vn) { if (nSon++ < 3) son.tono(160, 110, .08, 'sine', clamp(vn * .03, .02, .06)); },
        tambalea(p) { son.tono(500, 900, .18, 'triangle', p.hum ? .07 : .03); son.tono(900, 400, .35, 'triangle', p.hum ? .05 : .02, .18); if (p.hum) avisa('¡Agárrate!', '#e2501c', 900); },
        salvado(p) { son.notas([523, 784], .07, 'triangle', .07); emite(p.x, .4, p.z, { n: 10, col: ['#ffffff', p.j.col, '#ffe27a'], vel: 2, arriba: 2, tam: .12, vida: .4 }); if (p.hum) avisa('¡Uf, te salvaste!', p.j.col, 1000); },
        cae(p, quien, fuera2, lugar) {
          son.tono(880, 220, .6, 'triangle', p.hum ? .09 : .05);
          if (fichas[p.i]) { fichas[p.i].vid.forEach((e, k) => e.classList.toggle('yt-no', k >= p.vidas)); if (fuera2) { fichas[p.i].c.classList.add('yt-out'); fichas[p.i].lug.textContent = lugar + '.º'; } }
          const txt = quien ? '¡' + quien.j.n + ' tiró a ' + p.j.n + '!' : '¡' + p.j.n + ' se cayó al agua!';
          if (!fuera2 || fuera.length < n - 1) avisa(txt, (quien || p).j.col, 1700);
          if (fuera2 && fuera.length < n - 1) setTimeout(() => { if (!hecho && fase === 'juego') avisa(p.j.n + ' queda fuera', p.j.col, 1300); }, 1800);
        },
        sube(p, ya) { son.notas([392, 523, 659], .06, 'triangle', .05); if (ya) { const o = PV[p.i]; o.en = 'vuela'; } emite(p.x, .3, p.z, { n: 8, col: ['#ffffff', p.j.col], vel: 1.5, arriba: 2, tam: .12, vida: .4 }); },
        salpica(p) { const o = PV[p.i]; if (o.tSal > 0) return; o.tSal = .7; ch.emite(o.g.position.x, .15, o.g.position.z, { n: 12, col: ['#ffffff', '#cdf3ff', p.j.col], vel: 2.4, arriba: 4, tam: .14, vida: .6 }); son.ruido(.25, 1800, 700, .06, .8); },
        gana(g) { son.notas([523, 659, 784, 1047], .1, 'triangle', .13); ui.aviso('¡' + g.j.n + ' quedó a bordo!', g.j.col, 2600); for (const d of perros) d.brinco = 4; if (olaE) olaE.hidden = true; },
        cierra() {
          ch.cierra(); propios.forEach(x => x.dispose()); MINI.suelta(esc);
          if (conDom) { [hud, cartelE, olaE, rayoE].forEach(e => e && e.remove()); X.dom.classList.remove('yt-raiz'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) {
        X.ui.intro({ titulo: 'El Yate se Mueve', regla: 'Las olas mecen el yate y todos resbalan hacia abajo. ¡Empuja a los demás al agua! Gana el último que quede a bordo.', accion: 'empujar', pista: 'Muévete y aprieta el botón para empujar. Si lo mantienes apretado sin moverte, te agarras del piso: úsalo cuando suene la campana. Tienes dos vidas.', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (rg) {
          const ley = MINI.el('div', 'yt-ley'); rg.after(ley);
          [['campana', 'Campana', 'viene una ola: agárrate'], ['flechas', 'Flechas', 'hacia allá vas a resbalar'], ['pelota', 'Pelota y tumbonas', 'ruedan y te empujan'], ['charco', 'Charcos', 'el piso mojado resbala']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
        // en el celular: cómo se usa el botón
        X.dom.querySelectorAll('.mn-tac .mn-nota').forEach(nd => { nd.textContent = 'Con el dedo: arrastra para moverte; toca el botón para empujar y mantenlo para agarrarte'; });
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, S, olas, charcos, pel, sillas, NIV, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; },
        get fuera() { return fuera.map(p => ({ i: p.i, t: +p.tF.toFixed(1), caidas: p.caidas })); }, bitacora, salta(s) { t = s; },
        auto(i, niv = 3) { P[i].auto = true; P[i].niv = niv; }
      }
    };
  }
})();
