'use strict';
/* Minijuego "¡A Puertazos!".
   En la Fábrica de Dulces hay una pista larga con filas de puertas: de galleta, de gomita, de chocolate y de caramelo. En cada fila unas
   puertas son de verdad (se rompen en pedacitos cuando chocas) y las demás son de mentira (de gomita dura: te rebotan con un ¡boing!).
   Todas se ven iguales. Una puerta rota se queda abierta: los de atrás pasan sin riesgo, pero el de adelante tiene que adivinar. Cada
   puerta falsa que ya rebotó a alguien queda marcada con una estrellita del color de quien rebotó. Cuanto más adelante, menos puertas
   buenas. Entre sala y sala hay una cinta transportadora que te lleva de lado, y al final, la recta hasta la meta.
   Controles: la palanca para correr; el botón, una embestida corta (más rápida, rompe la puerta sin frenarte y empuja a los demás,
   pero si la puerta era falsa rebotas mucho más fuerte).
   Todos contra todos: gana quien llega primero. Cuando llega el primero, los demás tienen 10 segundos; el orden es el de llegada y
   después lo que avanzó cada quien.
   1 contra 3: el solitario es el Confitero y mueve una mano gigante de gomita sobre la fila que viene. Si aprieta el botón, la mano
   aplasta la puerta que tiene debajo y esa puerta se vuelve falsa (una vez por fila; si era buena, otra de la fila pasa a ser buena).
   Los tres corredores ganan si dos de ellos llegan a la meta antes de que se acabe el tiempo. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  /* ---------- la pista (x a la derecha, se corre hacia -z; la salida en z = 0) ---------- */
  const AN = 7.4, MA = AN / 2;                  // ancho de la pista y su mitad
  const DH = 2.3, GR = .24, PW = .3, BAJA = .62;            // alto de las puertas, grosor de la pared y ancho de los pilares
  const GAP = 6.3, GAPS = 9.6, Z0 = 1.1;        // entre filas de una sala, entre salas; dónde se para cada quien al salir
  const SALAS = [
    { nom: 'GALLETAS', filas: [[5, 3], [5, 3], [4, 2], [5, 3]] },
    { nom: 'GOMITAS', filas: [[5, 3], [4, 2], [5, 2], [4, 2]] },
    { nom: 'CHOCOLATE', filas: [[4, 2], [5, 2], [4, 1], [5, 2]] },
    { nom: 'CARAMELOS', filas: [[5, 2], [4, 1], [5, 1], [5, 1]] }
  ];
  /* ---------- quien corre ---------- */
  const RJ = .38, VMAX = 4.4, KC = 9;          // radio; velocidad y qué tan pronto la alcanzas
  const VEMB = 8.8, T_EMB = .3, CD_EMB = 1.35, M_EMB = 2.2;   // embestida: velocidad, cuánto dura, recarga y cuánto "pesa"
  const VGOLPE = .75, T_EMPUJA = .14, VB = 2.3; // qué tan rápido hay que llegar para probar una puerta; o cuánto rato empujándola; la cinta
  const T_CIERRE = 10, T_MAX = 110, T_LIMS = [45.8, 44.2, 44.2], META_N = 2, PASO = 1 / 120;
  // Máquinas: reac = cada cuánto deciden · ruido = qué tan chueco eligen y apuntan · ojo = ven las estrellitas de las puertas falsas
  //   espera = se frenan a ver qué puerta prueba otro · duda = titubean frente a la fila · emb = embisten por una puerta abierta
  //   loco = embisten una puerta sin saber · empuja = empujan a un rival · sigue = prefieren las puertas abiertas · vel = qué tan rápido
  //   mano = (1 contra 3) se fijan en la mano del Confitero y la esquivan
  const NIV = [
    { reac: .5, ruido: .6, ojo: .5, espera: .05, duda: .45, emb: .15, loco: .22, empuja: .06, sigue: .5, vel: .86, mano: .3, lat: .3 },
    { reac: .34, ruido: .38, ojo: .78, espera: .2, duda: .25, emb: .35, loco: .12, empuja: .18, sigue: .8, vel: .93, mano: .55, lat: .24 },
    { reac: .2, ruido: .16, ojo: .97, espera: .45, duda: .08, emb: .7, loco: .04, empuja: .32, sigue: 1, vel: .98, mano: .8, lat: .18 },
    { reac: .24, ruido: .18, ojo: .95, espera: .4, duda: .1, emb: .6, loco: .05, empuja: .25, sigue: 1, vel: 1, mano: .7, lat: .2 }   // "persona buena": solo para medir el balance
  ];
  // El Confitero cuando lo lleva la máquina: reac = cada cuánto mira · err = se equivoca de puerta · adel = cuánto antes de que lleguen aplasta · falla = deja pasar la fila
  const NIVM = [
    { reac: .5, err: .4, adel: [.12, .6], falla: .3 },
    { reac: .32, err: .22, adel: [.16, .42], falla: .14 },
    { reac: .2, err: .12, adel: [.2, .34], falla: .06 },
    { reac: .26, err: .16, adel: [.18, .38], falla: .1 }
  ];
  const ESTILO = [
    { base: '#e3a65a', panel: '#f2c483', borde: '#9c5c26', lado: '#b87736', pilar: '#c98a4b', pilar2: '#f6e2b8', viga: '#8a5226', piso: ['#fbe7c6', '#f1d09b'], trozos: ['#e3a65a', '#f2c483', '#5a3019', '#fff3d6'] },
    { base: '#ff7eb0', panel: '#ffa9cb', borde: '#c83f78', lado: '#e85d97', pilar: '#ff5f6d', pilar2: '#ffd23f', viga: '#2fbf8f', piso: ['#ffe0ee', '#d6f3e1'], trozos: ['#ff7eb0', '#ffd23f', '#2fbf8f', '#ff5f6d'] },
    { base: '#7a4527', panel: '#95593a', borde: '#4a2714', lado: '#5e341c', pilar: '#5a3019', pilar2: '#c98a5e', viga: '#3d1f0f', piso: ['#ecd3bb', '#dbb898'], trozos: ['#7a4527', '#95593a', '#4a2714', '#f6e2b8'] },
    { base: '#f6f2ff', panel: '#ffffff', borde: '#e2463c', lado: '#e2463c', pilar: '#e2463c', pilar2: '#ffffff', viga: '#7b5cff', piso: ['#e8e3ff', '#fff1d2'], trozos: ['#ffffff', '#e2463c', '#7b5cff', '#ffd23f'] }
  ];
  const SVG = {
    rompe: '<svg viewBox="0 0 40 40"><path d="M9 4h15l-2 9 5 5-3 7 4 11H9z" fill="#f2c483" stroke="#43342c" stroke-width="2.2" stroke-linejoin="round"/><path d="M28 6l4-1 1 4zM31 15l5 1-2 4zM30 26l5 2-3 3z" fill="#e3a65a" stroke="#43342c" stroke-width="1.8" stroke-linejoin="round"/><circle cx="13.5" cy="21" r="1.8" fill="#43342c"/></svg>',
    rebota: '<svg viewBox="0 0 40 40"><rect x="18" y="4" width="17" height="32" rx="3" fill="#ff7eb0" stroke="#43342c" stroke-width="2.2"/><path d="M14 13c-5 1-8 4-9 8M13 27c-4-1-7-3-8-6" stroke="#43342c" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M3 18l2 3 3-2" stroke="#43342c" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 13l1.6 3.4 3.6.4-2.7 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6L20.8 16.8l3.6-.4z" fill="#ffd23f" stroke="#43342c" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    embiste: '<svg viewBox="0 0 40 40"><path d="M4 13h10M2 20h12M4 27h10" stroke="#43342c" stroke-width="2.6" stroke-linecap="round"/><path d="M17 9l17 11-17 11z" fill="#ffc93d" stroke="#43342c" stroke-width="2.4" stroke-linejoin="round"/></svg>',
    mano: '<svg viewBox="0 0 40 40"><path d="M11 22V11a2.6 2.6 0 0 1 5.2 0v8V7.5a2.6 2.6 0 0 1 5.2 0V19V9a2.6 2.6 0 0 1 5.2 0v11v-6a2.6 2.6 0 0 1 5.2 0v10c0 7-5 12-11 12h-1c-5 0-8-3-10-7l-3.4-7a2.5 2.5 0 0 1 4.4-2.4z" fill="#ff8fb8" stroke="#43342c" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    reloj: '<svg viewBox="0 0 40 40"><circle cx="20" cy="21.5" r="14" fill="#fff" stroke="#43342c" stroke-width="2.4"/><path d="M20 12.5v9l6 3.6M16 4.5h8" stroke="#43342c" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    meta: '<svg viewBox="0 0 24 24"><path d="M5 21V3" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M6 4h12l-2.5 4L18 12H6z" fill="#fff"/></svg>'
  };
  const CSS = `
.pt-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 7px; pointer-events: none; animation: pt-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.pt-fichas { display: flex; gap: 8px; align-items: center; }
.pt-j { position: relative; display: flex; align-items: center; gap: 7px; background: var(--pan); border-radius: 99px; padding: 5px 12px 5px 8px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(110, 60, 30, .18); transition: background .25s, opacity .25s; }
.pt-j > b { font-size: 16px; white-space: nowrap; }
.pt-pto { flex: none; width: 17px; height: 17px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.pt-lug { font: 600 19px/1 Fredoka, Nunito, sans-serif; min-width: 1.6em; text-align: right; font-variant-numeric: tabular-nums; color: var(--dim); }
.pt-j.pt-ya { background: #fff3c9; box-shadow: 0 3px 0 #f0d98a, 0 8px 18px rgba(110, 60, 30, .18); }
.pt-j.pt-ya .pt-lug { color: #43342c; }
.pt-j.pt-ya .pt-lug::after { content: ''; display: inline-block; width: 15px; height: 15px; margin-left: 4px; vertical-align: -1px; border-radius: 50%; background: #2fbf6b url("data:image/svg+xml,${encodeURIComponent(SVG.meta)}") center / 11px no-repeat; }
.pt-j.pt-solo { background: linear-gradient(#fff, #ffeaf3); box-shadow: 0 3px 0 #f2c2d6, 0 8px 18px rgba(110, 60, 30, .18); }
.pt-j.pt-solo .pt-lug { font-size: 13px; font-family: Nunito, sans-serif; font-weight: 800; min-width: 0; }
.pt-ruta { position: relative; width: min(470px, calc(100vw - 40px)); height: 16px; border-radius: 99px; background: rgba(67, 52, 44, .62); box-shadow: 0 3px 0 rgba(67, 52, 44, .25); }
.pt-ruta > s { position: absolute; top: 4px; bottom: 4px; border-radius: 99px; opacity: .9; }
.pt-ruta > u { position: absolute; top: 2px; bottom: 2px; width: 2px; margin-left: -1px; background: rgba(255, 255, 255, .55); border-radius: 2px; }
.pt-ruta > em { position: absolute; right: -6px; top: 50%; width: 22px; height: 22px; margin-top: -11px; border-radius: 50%; background: #43342c url("data:image/svg+xml,${encodeURIComponent(SVG.meta)}") center / 13px no-repeat; border: 2px solid #fff; }
.pt-ruta > b { position: absolute; top: 50%; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; background: var(--c); border: 2.5px solid #fff; box-shadow: 0 2px 4px rgba(0, 0, 0, .3); will-change: transform; transition: transform .12s linear; }
.pt-ruta > b.pt-hum { width: 20px; height: 20px; margin: -10px 0 0 -10px; z-index: 2; }
.pt-ruta > i { position: absolute; top: 50%; width: 22px; height: 22px; margin: -24px 0 0 -11px; display: none; }
.pt-ruta > i svg { width: 100%; height: 100%; display: block; }
.pt-pill { display: flex; align-items: center; gap: 7px; background: #43342c; color: #fff; border-radius: 99px; padding: 5px 15px 6px 8px; box-shadow: 0 3px 0 #1f1713, 0 8px 18px rgba(60, 30, 10, .25); font: 600 18px/1 Fredoka, Nunito, sans-serif; white-space: nowrap; font-variant-numeric: tabular-nums; }
.pt-pill svg { width: 22px; height: 22px; display: block; }
.pt-pill span { font: 800 13.5px/1 Nunito, sans-serif; opacity: .85; }
.pt-pill.pt-urge { background: linear-gradient(#ff7a5c, #e2412f); box-shadow: 0 3px 0 #a02416, 0 8px 22px rgba(226, 65, 47, .5); animation: pt-late .5s ease-in-out infinite; }
.pt-cartel { position: absolute; left: 50%; top: 34%; transform: translate(-50%, -50%); text-align: center; font: 600 clamp(42px, 10vh, 96px)/1 Fredoka, Nunito, sans-serif; color: #ffd23f; -webkit-text-stroke: 9px #43342c; paint-order: stroke fill; text-shadow: 0 8px 0 rgba(67, 52, 44, .3); white-space: nowrap; pointer-events: none; animation: pt-cartel 1.6s cubic-bezier(.2, 1.4, .4, 1) both; }
.pt-cartel small { display: block; font-size: .4em; color: #fff; -webkit-text-stroke: 6px #43342c; margin-top: .14em; }
.pt-cartel.pt-blanco { color: #fff; }
.pt-pista { position: absolute; left: 50%; bottom: max(12px, env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; gap: 6px 14px; flex-wrap: wrap; justify-content: center; width: max-content; max-width: calc(100% - 24px); background: rgba(67, 52, 44, .84); color: #fff; font: 700 15px/1.25 Nunito, sans-serif; padding: 8px 18px 9px; border-radius: 99px; pointer-events: none; text-align: center; animation: pt-sube .35s cubic-bezier(.2, 1.4, .4, 1) both; }
.pt-pista kbd { font: 600 13.5px Fredoka, Nunito, sans-serif; background: #fff; color: #43342c; border-radius: 6px; padding: 1px 6px; margin: 0 1px; }
.pt-pista b { color: var(--c); font-family: Fredoka, Nunito, sans-serif; }
.pt-ley { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 600px; }
.pt-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px; box-shadow: 0 3px 0 var(--borde); }
.pt-ley svg { display: block; width: 40px; height: 40px; }
.pt-ley b { font-size: 15.5px; line-height: 1.15; }
.pt-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.pt-raiz .mn-aviso { top: max(96px, calc(env(safe-area-inset-top, 0px) + 86px)); }
@keyframes pt-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes pt-sube { from { opacity: 0; transform: translate(-50%, 16px); } }
@keyframes pt-late { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.07); } }
@keyframes pt-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); } 16% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 26% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 80% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -62%) scale(.92); } }
@media (max-width: 900px) { .pt-j > b { display: none; } .pt-j { padding: 5px 10px 5px 7px; gap: 5px; } .pt-fichas { gap: 6px; } }
@media (max-height: 520px) { .pt-hud { top: max(6px, env(safe-area-inset-top, 0px)); gap: 5px; } .pt-j { padding: 3px 9px 3px 6px; } .pt-lug { font-size: 16px; } .pt-pto { width: 14px; height: 14px; }
  .pt-ruta { height: 13px; width: min(380px, 50vw); } .pt-ruta > b { width: 13px; height: 13px; margin: -6.5px 0 0 -6.5px; } .pt-ruta > b.pt-hum { width: 16px; height: 16px; margin: -8px 0 0 -8px; } .pt-pill { font-size: 15px; padding: 3px 12px 4px 6px; } .pt-pill svg { width: 18px; height: 18px; }
  .pt-cartel { top: 38%; -webkit-text-stroke: 7px #43342c; } .pt-pista { font-size: 13px; padding: 6px 14px 7px; }
  .pt-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .pt-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .pt-ley svg { width: 28px; height: 28px; grid-row: 1 / 3; } .pt-ley b { font-size: 13.5px; } .pt-ley span { font-size: 11.5px; }
  .pt-raiz .mn-aviso { top: 74px; } }
@media (max-aspect-ratio: 5/4) { .pt-cartel { top: 30%; font-size: clamp(34px, 9.6vw, 60px); line-height: 1.06; white-space: normal; width: 92vw; } .pt-ley { grid-template-columns: 1fr; } .pt-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 10px; text-align: left; padding: 6px 10px; } .pt-ley svg { grid-row: 1 / 3; width: 32px; height: 32px; } }
@media (prefers-reduced-motion: reduce) { .pt-hud, .pt-pill.pt-urge, .pt-cartel { animation: none; } }
`;
  let hoja = null, usos = 0;

  MINI.registra({ id: 'puertas', n: '¡A Puertazos!', d: 'Corre por la Fábrica de Dulces y atraviesa filas de puertas. Unas se rompen; otras son de gomita y te rebotan. ¡Llega primero a la meta!', formatos: ['libre', '1v3'], crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, demo = X.demo, prac = !!X.practica;
    let fmt = X.formato || 'libre'; const solo = X.solo;
    if (fmt === '1v3' && !(solo >= 0 && solo < n && n >= 3)) fmt = 'libre';
    const uno = fmt === '1v3';
    const T_LIM = T_LIMS[clamp(X.nivel | 0, 0, 2)];   // 1 contra 3: el tiempo para que lleguen dos (las máquinas fáciles corren más lento)
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(40, 16 / 9, .3, 700);
    const ra = (a, b) => a + (b - a) * Math.random(), azar = k => Math.floor(Math.random() * k);
    const mezcla = l => { for (let i = l.length - 1; i > 0; i--) { const k = azar(i + 1), a = l[i]; l[i] = l[k]; l[k] = a; } return l; };

    /* ---------- la pista: salas, filas de puertas y cintas ---------- */
    const R = [], CINTAS = [], LETRAS = [];
    let ZG = 0;
    {
      let z = -6.6, dirC = Math.random() < .5 ? 1 : -1;
      SALAS.forEach((S, s) => {
        if (s) { const z0 = z; z -= GAPS; if (s === 1 || s === 3) { CINTAS.push({ z0: z0 - 2.5, z1: z + 2.7, dir: dirC }); dirC = -dirC; } }
        LETRAS.push({ k: s, z: z + (s ? 2.9 : 3.1) });
        S.filas.forEach(([nn, k], q) => {
          if (q) z -= GAP;
          const dw = (AN - (nn + 1) * PW) / nn, kk = uno ? Math.min(nn - 1, k + 1) : k, reales = mezcla([...Array(nn).keys()]).slice(0, kk);
          const f = { i: R.length, z, n: nn, k: kk, dw, sala: s, pz: [], pil: [] };
          for (let j = 0; j <= nn; j++) { const x0 = -MA + j * (dw + PW); f.pil.push([x0, x0 + PW]); }
          for (let j = 0; j < nn; j++) { const x0 = -MA + PW + j * (dw + PW); f.pz.push({ j, f, x: x0 + dw / 2, x0, x1: x0 + dw, real: reales.includes(j), open: false, tOpen: -9, mark: -1, tMark: -9, sello: false, wob: 0, flash: 0 }); }
          R.push(f);
        });
      });
      ZG = z - 13.5;
    }
    const abiertas = f => { let k = 0; for (const d of f.pz) if (d.open) k++; return k; };
    const progreso = z => clamp((Z0 - z) / (Z0 - ZG), 0, 1);

    /* ---------- los jugadores ---------- */
    const P = jug.map((j, i) => ({
      j, i, hum: j.humano, auto: false, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, pr ? 3 : 2), mano: uno && i === solo, des: Math.random(),
      x: 0, z: Z0, vx: 0, vz: 0, yaw: PI, est: 'corre', stun: 0, emb: 0, ex: 0, ez: -1, cd: .3, fila: 0, tMeta: 0, lugar: 0, empuja: 0, tToca: -9, reb: 0, rompe: 0,
      ctl: { x: 0, z: 0, a: false, ap: false }, ia: { t: Math.random() * .3, j: -1, fila: -1, espera: 0, duda: 0, aim: 0, ve: new Map(), quieto: 0, blanco: null, empT: 0, lx: 0, ya: {} }
    }));
    const RN = P.filter(p => !p.mano);
    {
      const m = RN.length, sp = Math.min(1.75, (AN - 1.4) / Math.max(1, m - 1)), lanes = mezcla([...Array(m).keys()]);
      RN.forEach((p, k) => { p.x = (lanes[k] - (m - 1) / 2) * sp; p.ia.lx = p.x; });
    }
    // la mano del Confitero (1 contra 3)
    const M = uno ? { p: P[solo], fila: 0, j: Math.floor(R[0].n / 2), usada: false, rep: 0, dir: 0, golpe: 0, ia: { t: 0, j: -1, lead: .3, q: null, salta: false } } : null;

    let fase = (pr || demo) ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, lento = 1, tLento = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, pausa = false;
    let nMeta = 0, tPrimero = -1, ganaCorr = false, apuro = false;
    const fin = new Promise(r => { finOk = r; });

    /* ---------- las máquinas que corren ---------- */
    const ve = (p, d) => { if (d.mark < 0) return false; let v = p.ia.ve.get(d); if (v === undefined) { v = d.mark === p.i || d.sello || Math.random() < NIV[p.niv].ojo; p.ia.ve.set(d, v); } return v; };
    function decide(p, f, L) {
      const ia = p.ia, c = p.ctl;
      if (!f) {   // la recta final: a correr (y embestir de vez en cuando)
        if (ia.fila !== -2) { ia.fila = -2; ia.lx = clamp(p.x + ra(-.8, .8), -MA + .8, MA - .8); }
        if (p.cd <= 0 && Math.random() < L.emb * .7) c.ap = true;
        return;
      }
      const dz = p.z - f.z;
      if (ia.fila !== f.i) { ia.fila = f.i; ia.j = -1; ia.aim = (Math.random() - .5) * L.ruido * .22; ia.ya = {}; }
      if (dz > 10) { if (ia.j < 0) { let m = 0, md = 99; f.pz.forEach((d, j) => { const q = Math.abs(d.x - p.x); if (q < md) { md = q; m = j; } }); ia.j = m; } return; }
      const nOpen = abiertas(f);
      // ¿me freno a ver qué puerta prueba el que va más cerca?
      if (!nOpen && dz < 3.8 && dz > 1.3 && !ia.ya.espera && Math.random() < L.espera) {
        ia.ya.espera = true;
        if (RN.some(q => q !== p && q.est === 'corre' && q.fila === f.i && q.z - f.z < dz - .4 && q.stun <= 0)) ia.espera = ra(.45, 1);
      }
      if (!nOpen && dz < 3.2 && dz > 1.5 && !ia.ya.duda && Math.random() < L.duda) { ia.ya.duda = true; ia.duda = ra(.25, .65); }
      // las puertas: abiertas (seguras), falsas que ya vi y las demás (hay que adivinar)
      const act = f.pz[ia.j], manoAqui = uno && M && M.fila === f.i && !M.usada;
      let comp = act && dz < 1.5 && dz > -.3 && !act.open && !ve(p, act);
      if (comp && manoAqui && M.j === ia.j && dz > .9 && Math.random() < L.mano * .5) comp = false;
      if (!comp) {
        let desc = 0; for (const d of f.pz) if (!d.open && !ve(p, d)) desc++;
        const pr2 = desc ? clamp((f.k - nOpen) / desc, 0, 1) : 0;
        let mej = -1, ms = -1e9;
        f.pz.forEach((d, j) => {
          let s;
          if (d.open) s = 2.3 * L.sigue; else if (ve(p, d)) s = -10; else s = pr2 * 2 - (1 - pr2) * 1.25;
          s -= Math.abs(d.x - p.x) * (L.lat + 1.1 / Math.max(1.2, dz));
          if (d.open) for (const q of RN) if (q !== p && q.est === 'corre' && q.fila === f.i && Math.abs(q.x - d.x) < .9 && q.z - f.z < 3) s -= .35;
          if (manoAqui && M.j === j && dz < 3.6 && Math.random() < L.mano) s -= 3;
          if (j === ia.j) s += .35;
          s += (Math.random() - .5) * L.ruido * 1.6;
          if (s > ms) { ms = s; mej = j; }
        });
        if (mej !== ia.j) ia.aim = (Math.random() - .5) * L.ruido * .22;
        ia.j = mej;
      }
      // embestidas
      const d = f.pz[ia.j], dx = Math.abs(d.x + ia.aim - p.x);
      if (p.cd <= 0 && p.stun <= 0 && dx < .24 && ia.espera <= 0 && ia.duda <= 0) {
        if (d.open && dz > 1 && dz < 4.6 && Math.random() < L.emb) c.ap = true;
        else if (!d.open && dz > .7 && dz < 2.3 && Math.random() < L.loco) c.ap = true;
      }
      if (!c.ap && !uno && p.cd <= 0 && Math.random() < L.empuja) {
        for (const q of RN) if (q !== p && q.est === 'corre' && q.stun <= 0) { const ex = q.x - p.x, ez = q.z - p.z, dd = Math.hypot(ex, ez); if (dd < 1.5 && ez < .3) { ia.blanco = q; ia.empT = .22; break; } }
      }
    }
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl, L = NIV[p.niv];
      if (p.stun > 0) { c.x = c.z = 0; ia.t = Math.min(ia.t, .06 + L.reac * .4); return; }
      ia.t -= h; if (ia.espera > 0) ia.espera -= h; if (ia.duda > 0) ia.duda -= h;
      const f = R[p.fila];
      if (f ? ia.fila !== f.i : ia.fila !== -2) ia.t = 0;   // fila nueva: se decide ya
      if (ia.t <= 0) { ia.t = L.reac * ra(.7, 1.3); decide(p, f, L); }
      if (f && !(ia.j >= 0 && ia.j < f.n)) ia.j = clamp(ia.j, 0, f.n - 1);
      let tx, tz, vel = L.vel;
      if (ia.empT > 0 && ia.blanco) { ia.empT -= h; tx = ia.blanco.x; tz = ia.blanco.z; if (ia.empT < .12 && p.cd <= 0) c.ap = true; }
      else if (!f) { tx = ia.lx; tz = ZG - 6; }
      else {
        const d = f.pz[Math.max(0, ia.j)], dz = p.z - f.z, gx = d.x + ia.aim, dx = gx - p.x;
        if (dz > 2.5) { tx = gx + Math.sin(tv * 1.3 + p.i * 2) * .25 * clamp((dz - 4) / 4, 0, 1); tz = f.z + 1.2; }
        else if (Math.abs(dx) > .18 && dz > .1) { tx = gx; tz = f.z + clamp(dz, .7, 1.1); }
        else { tx = gx; tz = f.z - 2.5; }
        if (ia.espera > 0) { vel *= dz < 1.9 ? 0 : .3; }
        if (ia.duda > 0) { c.x = Math.sin(tv * 7 + p.i) * .45; c.z = 0; return; }
      }
      const ex = tx - p.x, ez = tz - p.z, m = Math.hypot(ex, ez);
      if (m < .05 || vel <= 0) { c.x = c.z = 0; if (vel <= 0) { c.x = (tx - p.x) * 1.5; c.z = 0; } }
      else { const k = vel * Math.min(1, m * 1.6); c.x = ex / m * k; c.z = ez / m * k; }
      // atorado contra un pilar: elige otra puerta
      if (Math.hypot(p.vx, p.vz) < .3 && ia.espera <= 0 && ia.duda <= 0 && vel > 0) { ia.quieto += h; if (ia.quieto > .8 && f) { ia.quieto = 0; ia.j = clamp(ia.j + (Math.random() < .5 ? 1 : -1), 0, f.n - 1); } } else ia.quieto = 0;
    }

    /* ---------- el Confitero ---------- */
    function filaMano() { let m = 0; for (const p of RN) if (p.est === 'corre') m = Math.max(m, p.fila); else if (p.est === 'meta') m = R.length; return m; }
    function aplasta() {
      if (!M || M.usada) return; const f = R[M.fila]; if (!f) return; const d = f.pz[M.j];
      M.usada = true; M.golpe = .55;
      if (d.open || d.sello) { if (V) V.aplasta(d, false); return; }
      if (d.real) {
        const otras = f.pz.filter(e => e !== d && !e.open && !e.real && e.mark < 0);
        if (!otras.length) { if (V) V.aplasta(d, false); return; }
        otras[azar(otras.length)].real = true; d.real = false;
      }
      d.sello = true; d.mark = M.p.i; d.tMark = t; d.wob = 1;
      if (V) V.aplasta(d, true);
    }
    function piensaMano(h) {
      const L = NIVM[M.p.niv], ia = M.ia, f = R[M.fila]; if (!f || M.usada) return;
      let q = null, tq = 99;
      for (const p of RN) if (p.est === 'corre' && p.fila === f.i) { const dz = p.z - f.z, ta = dz / Math.max(1.6, -p.vz); if (ta < tq) { tq = ta; q = p; } }
      ia.t -= h;
      if (ia.t <= 0) {
        ia.t = L.reac * ra(.75, 1.25);
        if (q) { const xp = q.x + q.vx * Math.min(tq, .4) * .6; let j = 0, md = 99; f.pz.forEach((d, k) => { const e = Math.abs(d.x - xp); if (e < md) { md = e; j = k; } }); if (Math.random() < L.err) j = clamp(j + (Math.random() < .5 ? 1 : -1), 0, f.n - 1); ia.j = j; ia.q = q; }
      }
      if (ia.j >= 0 && ia.j !== M.j) { M.rep -= h; if (M.rep <= 0) { M.j += Math.sign(ia.j - M.j); M.rep = .1; if (V) V.manoMueve(); } }
      if (q && !ia.salta && tq < ia.lead && M.j === ia.j && !f.pz[M.j].open) aplasta();
    }
    function nuevaFilaMano() {
      const m = filaMano(); if (m <= M.fila) return;
      M.fila = m; M.usada = false; const f = R[m]; if (!f) return;
      M.j = clamp(M.j, 0, f.n - 1); M.ia.j = -1; M.ia.salta = Math.random() < NIVM[M.p.niv].falla; M.ia.lead = ra(NIVM[M.p.niv].adel[0], NIVM[M.p.niv].adel[1]);
      if (V) V.filaMano(f);
    }

    /* ---------- un paso de física ---------- */
    function golpea(p, d, vin) {
      p.empuja = 0;
      if (d.real) { d.open = true; d.tOpen = t; p.rompe++; const k = p.emb > 0 ? .94 : .58; p.vx *= k; p.vz *= k; if (V) V.rompe(d, p); return 'rompe'; }
      const fuerte = p.emb > 0;
      p.vz = clamp(2.6 + vin * .95, 4.2, 11) * (fuerte ? 1.15 : 1); p.vx *= .3; p.stun = fuerte ? .95 : .5; p.emb = 0; p.reb++;
      if (d.mark < 0) d.mark = p.i; d.tMark = t; d.wob = 1; d.flash = 1; p.ia.ve.set(d, true);
      if (V) V.rebota(d, p, fuerte);
      return 'rebota';
    }
    function caja(p, a, b, z0, z1, d, zf, h) {
      const cx = clamp(p.x, a, b), cz = clamp(p.z, z0, z1); let nx = p.x - cx, nz = p.z - cz, dd = Math.hypot(nx, nz);
      if (dd >= RJ) return;
      if (dd < 1e-5) { nx = 0; nz = p.z > zf ? 1 : -1; } else { nx /= dd; nz /= dd; }
      const vin = -(p.vx * nx + p.vz * nz);
      if (d && nz > .7) {
        p.tToca = t; if (vin > .05 && (p.ctl.z < -.3 || p.emb > 0)) p.empuja += h;
        if (vin > VGOLPE || p.emb > 0 || p.empuja > T_EMPUJA) { const r = golpea(p, d, Math.max(vin, 1.4)); if (r === 'rompe') return; p.x += nx * (RJ - dd); p.z += nz * (RJ - dd); return; }
      }
      p.x += nx * (RJ - dd); p.z += nz * (RJ - dd);
      if (vin > 0) { p.vx += nx * vin; p.vz += nz * vin; }
    }
    function choca(p, f, h) {
      const z0 = f.z - GR / 2, z1 = f.z + GR / 2;
      if (p.z - RJ > z1 || p.z + RJ < z0) return;
      for (const [a, b] of f.pil) if (p.x + RJ > a && p.x - RJ < b) caja(p, a, b, z0, z1, null, f.z, h);
      for (const d of f.pz) if (!d.open && p.x + RJ > d.x0 && p.x - RJ < d.x1) caja(p, d.x0, d.x1, z0, z1, d, f.z, h);
    }
    function mueve(p, h) {
      const c = p.ctl;
      if (p.cd > 0) p.cd -= h;
      if (c.ap) {
        c.ap = false;
        if (p.cd <= 0 && p.stun <= 0) {
          let dx = c.x, dz = c.z, m = Math.hypot(dx, dz); if (m < .3) { dx = Math.sin(p.yaw); dz = Math.cos(p.yaw); m = 1; }
          p.ex = dx / m; p.ez = dz / m; p.emb = T_EMB; p.cd = CD_EMB; if (V) V.emb(p);
        }
      }
      let tx = c.x * VMAX, tz = c.z * VMAX, k = KC;
      if (p.stun > 0) { p.stun -= h; tx *= .1; tz *= .1; k = 3.2; }
      if (p.emb > 0) { p.emb -= h; tx = p.ex * VEMB; tz = p.ez * VEMB; k = 30; }
      const a = 1 - Math.exp(-k * h); p.vx += (tx - p.vx) * a; p.vz += (tz - p.vz) * a;
      for (const C of CINTAS) if (p.z < C.z0 && p.z > C.z1) p.x += C.dir * VB * h;
      p.x += p.vx * h; p.z += p.vz * h;
      if (t - p.tToca > .06) p.empuja = 0;
      if (p.x > MA - RJ) { p.x = MA - RJ; if (p.vx > 0) p.vx = 0; } else if (p.x < -MA + RJ) { p.x = -MA + RJ; if (p.vx < 0) p.vx = 0; }
      if (p.z > Z0 + 1.2) { p.z = Z0 + 1.2; if (p.vz > 0) p.vz = 0; }
      for (let q = Math.max(0, p.fila - 1); q <= Math.min(R.length - 1, p.fila); q++) choca(p, R[q], h);
      while (p.fila < R.length && p.z < R[p.fila].z - GR / 2 - RJ * .5) p.fila++;
      while (p.fila > 0 && p.z > R[p.fila - 1].z + GR / 2 + RJ * .5) p.fila--;
      const sp = Math.hypot(p.vx, p.vz); if (sp > .6 && p.stun <= 0) p.yaw += angdif(p.yaw, Math.atan2(p.vx, p.vz)) * Math.min(1, h * 14);
      if (p.z < ZG) llega(p);
    }
    function choques() {
      for (let a = 0; a < RN.length; a++) for (let b = a + 1; b < RN.length; b++) {
        const A = RN[a], B = RN[b]; if (A.est !== 'corre' || B.est !== 'corre') continue;
        let nx = B.x - A.x, nz = B.z - A.z; const d = Math.hypot(nx, nz); if (d >= RJ * 2 || d < 1e-6) continue; nx /= d; nz /= d;
        const ma = A.emb > 0 ? M_EMB : A.stun > 0 ? .8 : 1, mb = B.emb > 0 ? M_EMB : B.stun > 0 ? .8 : 1, pen = RJ * 2 - d;
        A.x -= nx * pen * mb / (ma + mb); A.z -= nz * pen * mb / (ma + mb); B.x += nx * pen * ma / (ma + mb); B.z += nz * pen * ma / (ma + mb);
        const rel = (A.vx - B.vx) * nx + (A.vz - B.vz) * nz;
        if (rel > 0) {
          const im = 1.35 * rel / (1 / ma + 1 / mb); A.vx -= nx * im / ma; A.vz -= nz * im / ma; B.vx += nx * im / mb; B.vz += nz * im / mb;
          if (rel > 3.2 && (A.emb > 0) !== (B.emb > 0)) { const Q = A.emb > 0 ? B : A; Q.stun = Math.max(Q.stun, .32); }
          if (rel > 1.4 && V) V.choque(A, B, rel);
        }
      }
    }
    function llega(p) {
      p.est = 'meta'; p.tMeta = t; p.lugar = ++nMeta; p.vx = 0; p.vz = -2; p.emb = 0; p.stun = 0;
      if (nMeta === 1) { tPrimero = t; if (!uno) { lento = .3; tLento = .9; } }
      if (V) V.meta(p, nMeta);
    }
    function enMeta(p, h) {
      const k = p.lugar - 1, m = Math.max(1, RN.length), tx = (k - (m - 1) / 2) * 1.45, tz = ZG - 4.2 - (k % 2) * .5, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      const v = d > .08 ? Math.min(3.2, d * 3) : 0; p.vx = d > .08 ? dx / d * v : 0; p.vz = d > .08 ? dz / d * v : 0; p.x += p.vx * h; p.z += p.vz * h;
      p.yaw += angdif(p.yaw, d > .3 ? Math.atan2(dx, dz) : 0) * Math.min(1, h * 6);
    }
    function paso(h) {
      t += h;
      const jg = fase === 'juego';
      if (jg && M) {
        nuevaFilaMano();
        if (M.golpe > 0) M.golpe -= h;
        if (!M.p.hum || M.p.auto) piensaMano(h);
      }
      for (const p of RN) {
        if (p.est === 'meta') { enMeta(p, h); continue; }
        if (!jg) { const k = Math.exp(-6 * h); p.vx *= k; p.vz *= k; p.ctl.x = p.ctl.z = 0; p.ctl.ap = false; if (fase === 'remate') { p.x += p.vx * h; p.z += p.vz * h; } continue; }
        if (!p.hum || p.auto) piensa(p, h);
        mueve(p, h);
      }
      if (jg) choques();
      for (const f of R) for (const d of f.pz) { if (d.wob > 0) d.wob = Math.max(0, d.wob - h * 1.6); if (d.flash > 0) d.flash = Math.max(0, d.flash - h * 2.2); }
      if (!jg) return;
      if (uno) { if (nMeta >= Math.min(META_N, RN.length)) { ganaCorr = true; remata(); } else if (t >= T_LIM) remata(); }
      else if (nMeta >= RN.length || (tPrimero >= 0 && t - tPrimero >= T_CIERRE) || t >= T_MAX) remata();
    }
    const valor = p => p.est === 'meta' ? 1e6 - p.tMeta : -p.z;
    function remata() {
      fase = 'remate'; tRem = 0;
      const l = RN.slice().sort((a, b) => valor(b) - valor(a) || a.des - b.des).map(p => p.i);
      orden = uno ? (ganaCorr ? [...l, solo] : [solo, ...l]) : l; ganador = P[orden[0]];
      if (pr) { hecho = true; finOk(orden); return; }
      lento = 1; tLento = 0;
      V.remate(ganador);
    }

    function tick(dt) {
      if (pausa) return;
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego') for (const p of P) {
        if (!p.hum || p.auto) continue; const e = X.ent.leer(p.i);
        if (p.mano) {
          if (M.usada || !R[M.fila]) { M.dir = 0; continue; }
          const d = e.x > .5 ? 1 : e.x < -.5 ? -1 : 0, nn = R[M.fila].n;
          if (d && d !== M.dir) { M.j = clamp(M.j + d, 0, nn - 1); M.rep = .3; if (V) V.manoMueve(); }
          else if (d && (M.rep -= dt) <= 0) { M.j = clamp(M.j + d, 0, nn - 1); M.rep = .14; if (V) V.manoMueve(); }
          M.dir = d; if (e.ap) aplasta();
          continue;
        }
        if (p.est !== 'corre') continue;
        const g = MINI.gira ? MINI.gira(e.x, e.y, V ? V.az() : 0) : [e.x, e.y]; p.ctl.x = g[0]; p.ctl.z = g[1]; p.ctl.a = e.a; if (e.ap) p.ctl.ap = true;
      }
      const prisa = fase === 'juego' && !pr && !demo && P.some(p => p.hum && !p.mano) && !P.some(p => p.hum && !p.mano && p.est === 'corre') && !uno ? 2.5 : 1;
      if (prisa > 1 && !apuro) { apuro = true; if (V) X.ui.aviso('Avance rápido', '#6b7a8c', 1600); }
      if (tLento > 0) { tLento -= dt; if (tLento <= 0) lento = 1; }
      if (fase !== 'podio') { acum += dt * lento * prisa; let k = 0; while (acum >= PASO && k++ < 16) { paso(PASO); acum -= PASO; } }
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.2 && !podioYa) {
          podioYa = true;
          if (demo || prac) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: i => nota(i) }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt, dt * lento * prisa);
    }
    function nota(i) {
      const p = P[i];
      if (p.mano) return ganaCorr ? 'Confitero' : 'Confitero: ¡los detuvo!';
      if (p.est === 'meta') return (p.tMeta.toFixed(1).replace('.', ',')) + ' s';
      return 'llegó al ' + Math.round(progreso(p.z) * 100) + ' %';
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, conDom = !demo, pon = ui.etiquetas(), ch = MINI.chispas(esc, 320);
      const ob = new T.Object3D(), v3 = new T.Vector3(), col = new T.Color(), col2 = new T.Color(), BL = new T.Color('#ffffff'), propios = [], tmp = [], texs = [];
      const humanos = P.filter(p => p.hum), corrH = humanos.filter(p => !p.mano), tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
      let W = 1280, Hh = 720, sac = 0, sem = 20261210, azCam = 0;
      const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rs();
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      const ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja2 = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 10) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 10) => pz(new T.SphereGeometry(r, k, Math.max(5, Math.round(k * .7))), c);
      const elip = (rx, ry, rz, c, k = 12) => { const m = bola(1, c, k); m.scale.set(rx, ry, rz); return m; };
      const cono = (r, h, c, k = 10) => pz(new T.ConeGeometry(r, h, k), c);
      const toro = (R0, r, c, arc = TAU, k = 18) => pz(new T.TorusGeometry(R0, r, 7, k, arc), c);
      const G = (...l) => { const g = new T.Group(); l.forEach(o => g.add(o)); return g; };
      // Junta todas las piezas de un grupo en una sola geometría con el color en los vértices (una sola llamada de dibujo).
      function fundeGeo(g) {
        g.updateMatrixWorld(true);
        const pos = [], nor = [], cl = [], nm = new T.Matrix3(), c = new T.Color();
        g.traverse(m => {
          if (!m.isMesh) return;
          const ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = ge.attributes.position, nr = ge.attributes.normal;
          c.set(m.userData.c || '#ffffff'); nm.getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < p.count; i++) {
            v3.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v3.x, v3.y, v3.z);
            v3.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); nor.push(v3.x, v3.y, v3.z); cl.push(c.r, c.g, c.b);
          }
          if (ge !== m.geometry) ge.dispose();
        });
        tmp.forEach(q => q.dispose()); tmp.length = 0;
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
        propios.push(o); return o;
      }
      const mMate = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, envMapIntensity: .35 });
      const mLiso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, envMapIntensity: .6 });
      propios.push(mMate, mLiso);
      // lo largo de la pista se junta por tramos de 16 m: así la cámara deja de dibujar lo que no ve
      function enTrozos(g, mat, som, rec) {
        const B = new Map();
        for (const c of [...g.children]) {
          let k = Math.floor(c.position.z / 16);
          if (c.isMesh) { c.geometry.computeBoundingBox(); const bb = c.geometry.boundingBox; if ((bb.max.z - bb.min.z) * c.scale.z > 12) k = "L"; }
          if (!B.has(k)) B.set(k, G()); B.get(k).add(c);
        }
        for (const gg of B.values()) esc.add(malla(fundeGeo(gg), mat, som, rec));
      }
      const malla = (g, m, som = true, rec = true) => { const o = new T.Mesh(g, m); o.castShadow = som; o.receiveShadow = rec; return o; };
      const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
      const textura = cv => { const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; texs.push(tx); return tx; };
      const rrect = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };

      /* ---------- cielo y luz ---------- */
      esc.background = new T.Color('#bfe4fb'); esc.environment = X.env; esc.fog = new T.Fog('#fbe3ee', 70, 190);
      const domo = MINI.cielo('#62b6f2', '#ffe3ef', '#cdeccf', 500); esc.add(domo);
      const hemi = new T.HemisphereLight('#fff7fb', '#d7b08c', 1.05), sol = new T.DirectionalLight('#fff4e2', 2.35);
      sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0005; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = -11; sc.right = 11; sc.top = 15; sc.bottom = -15; sc.near = 1; sc.far = 60; }
      esc.add(hemi, sol, sol.target);
      const nubes = new T.Group(); esc.add(nubes);
      for (const [x, y, z, s] of [[-60, 40, -120, 6], [40, 52, -150, 7.5], [95, 36, -60, 5], [-95, 46, -30, 6.5], [10, 62, -230, 9], [-30, 30, 40, 5]]) { const nb = MINI.nube(X.K, s, '#ffffff'); nb.position.set(x, y, z); nubes.add(nb); }

      /* ---------- el piso, la pista, las barandas y lo de los lados ---------- */
      const zIni = Z0 + 3.5, zFin = ZG - 11;
      const primera = SALAS.map((S, s) => R.find(f => f.sala === s)), salaDe = z => { let s = 0; for (let k = 1; k < 4; k++) if (z < primera[k].z + GAPS * .5) s = k; return s; };
      {
        const g = G(), TL = AN / 4;
        g.add(at(caja2(AN + .5, .3, zIni - zFin, '#8f6a8c'), 0, -.16, (zIni + zFin) / 2));
        for (let z = zIni - TL / 2, k = 0; z > zFin; z -= TL, k++) {
          let c0 = '#ffffff', c1 = '#ffe7f0';
          if (z < ZG + .6) { c0 = '#ffe9a8'; c1 = '#ffd27a'; }
          else if (z < Z0 - 1.4) { const s = salaDe(z); c0 = ESTILO[s].piso[0]; c1 = ESTILO[s].piso[1]; }
          for (let q = 0; q < 4; q++) g.add(at(caja2(TL - .06, .06, TL - .06, (q + k) % 2 ? c1 : c0), -MA + TL * (q + .5), .0, z));
        }
        // línea de salida y de meta: cuadritos
        for (const [z, c0, c1] of [[Z0 - .5, '#ffffff', '#ff5f8f'], [ZG, '#ffffff', '#43342c']]) for (let q = 0; q < 16; q++) for (let r = 0; r < 2; r++) g.add(at(caja2(AN / 16 - .01, .07, .26, (q + r) % 2 ? c1 : c0), -MA + AN / 16 * (q + .5), .01, z + (r - .5) * .27));
        // barandas de bastón de caramelo
        for (const sx of [-1, 1]) {
          const x = sx * (MA + .18);
          for (let z = zIni; z > zFin; z -= .5) g.add(at(rt(cil(.07, .07, .5, Math.round(z * 2) % 2 ? '#ffffff' : '#ff4f6d', 7), PI / 2, 0, 0), x, .72, z - .25));
          for (let z = zIni - .3; z > zFin; z -= 2.2) { g.add(at(cil(.09, .1, .74, '#ffffff', 8), x, .37, z), at(cil(.095, .095, .12, '#ff4f6d', 8), x, .5, z), at(cil(.095, .095, .12, '#ff4f6d', 8), x, .2, z), at(bola(.13, '#ff4f6d', 8), x, .78, z)); }
          g.add(at(caja2(.32, .2, zIni - zFin, '#e7c9e6', .3), sx * (MA + .2), .02, (zIni + zFin) / 2));
        }
        // la pared de atrás de la salida
        g.add(at(caja2(AN + .4, 1, .3, '#ff8fb8', .25), 0, .5, Z0 + 1.85), at(caja2(AN + .6, .16, .4, '#ffffff', .4), 0, 1.04, Z0 + 1.85));
        enTrozos(g, mMate, false, true);
      }
      // el pasto de menta y lo de los lados
      {
        const piso = new T.Mesh(new T.PlaneGeometry(700, 700).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: '#bfeac0', roughness: .95, envMapIntensity: .2 })); piso.position.set(0, -.32, -60); piso.receiveShadow = true; esc.add(piso); propios.push(piso.geometry, piso.material);
        const g = G(), cs = ['#ff5f8f', '#ffd23f', '#3fb6ff', '#9b6bff', '#2fcf8f', '#ff8a3d'];
        const paleta = (x, z, s) => { const c1 = cs[Math.floor(rs() * 6)], c2 = cs[Math.floor(rs() * 6)]; g.add(at(cil(.07 * s, .07 * s, 2.6 * s, '#ffffff', 6), x, 1.3 * s - .3, z)); const d = G(at(rt(cil(.9 * s, .9 * s, .28 * s, c1, 20), PI / 2, 0, 0), 0, 0, 0), at(rt(toro(.62 * s, .12 * s, c2, TAU, 20), 0, 0, 0), 0, 0, .15 * s), at(rt(toro(.3 * s, .1 * s, c2, TAU, 16), 0, 0, 0), 0, 0, .15 * s)); d.position.set(x, 2.6 * s + .55 * s - .3, z); d.rotation.y = x > 0 ? -.5 : .5; g.add(d); };
        const baston = (x, z, s) => { for (let k = 0; k < 8; k++) g.add(at(cil(.16 * s, .16 * s, .4 * s, k % 2 ? '#ffffff' : '#e2463c', 9), x, -.3 + .2 * s + k * .4 * s, z)); g.add(at(rt(toro(.42 * s, .16 * s, '#e2463c', PI, 12), 0, x > 0 ? 0 : PI, 0), x + (x > 0 ? -.42 : .42) * s, 2.9 * s, z)); };
        const gomita = (x, z, s) => { const c = cs[Math.floor(rs() * 6)]; g.add(at(elip(.8 * s, .75 * s, .8 * s, c, 12), x, .2 * s - .3, z)); for (let k = 0; k < 5; k++) g.add(at(bola(.07 * s, '#ffffff', 5), x + rr(-.5, .5) * s, .7 * s - .3 + rr(-.1, .2) * s, z + rr(-.5, .5) * s)); };
        const pastel = (x, z, s) => { const c = cs[Math.floor(rs() * 6)]; g.add(at(cil(.8 * s, .62 * s, .9 * s, '#f3c38a', 14), x, .45 * s - .3, z), at(elip(.95 * s, .55 * s, .95 * s, c, 14), x, 1.05 * s - .3, z), at(bola(.22 * s, '#e2263c', 8), x, 1.62 * s - .3, z)); };
        const dona = (x, z, s) => { const c = cs[Math.floor(rs() * 6)]; const d = G(at(rt(toro(.75 * s, .38 * s, '#e9b06a', TAU, 18), 0, 0, 0), 0, 0, 0), at(rt(toro(.75 * s, .3 * s, c, PI, 14), 0, 0, 0), 0, .08 * s, .1 * s)); d.position.set(x, 1.1 * s - .3, z); d.rotation.y = x > 0 ? -1.2 : 1.2; g.add(d); };
        const helado = (x, z, s) => { const c = cs[Math.floor(rs() * 6)]; g.add(at(rt(cono(.55 * s, 1.8 * s, '#e3a65a', 12), PI, 0, 0), x, .6 * s - .3, z), at(bola(.62 * s, c, 12), x, 1.75 * s - .3, z), at(bola(.5 * s, '#fff3d6', 10), x, 2.45 * s - .3, z)); };
        const tipos = [paleta, baston, gomita, pastel, dona, helado, paleta, gomita];
        for (const sx of [-1, 1]) for (let z = zIni + 2; z > zFin + 6; z -= rr(2.6, 4)) {
          const x = sx * (MA + rr(1.3, 3.2)); tipos[Math.floor(rs() * tipos.length)](x, z, rr(.75, 1.1));
          if (rs() < .8) { const x2 = sx * (MA + rr(4.5, 11)); tipos[Math.floor(rs() * tipos.length)](x2, z + rr(-1, 1), rr(1.1, 1.8)); }
        }
        // la fábrica, al fondo de la meta
        const fz = zFin - 4;
        g.add(at(caja2(26, 8, 7, '#ff9ec4', .1), 0, 3.7, fz), at(caja2(27, .7, 7.6, '#ffffff', .3), 0, 7.9, fz), at(caja2(15, 4, 6, '#ffc0da', .1), 0, 10, fz - .4), at(caja2(15.6, .5, 6.4, '#ffffff', .3), 0, 12.1, fz - .4));
        for (let k = 0; k < 7; k++) { const x = -9.6 + k * 3.2; g.add(at(rt(cil(.85, .85, .2, '#ffffff', 16), PI / 2, 0, 0), x, 5.1, fz + 3.5), at(rt(cil(.68, .68, .22, '#7fd6ff', 16), PI / 2, 0, 0), x, 5.1, fz + 3.52)); }
        g.add(at(caja2(3.6, 4.4, .4, '#c8467d', .2), 0, 2.2, fz + 3.5), at(rt(toro(1.8, .3, '#ffffff', PI, 16), 0, 0, 0), 0, 4.4, fz + 3.55));
        for (const x of [-8, 8]) { g.add(at(cil(1.1, 1.3, 7, '#9b6bff', 14), x, 13, fz - 1), at(cil(1.35, 1.35, .5, '#ffffff', 14), x, 16.4, fz - 1)); for (let k = 0; k < 4; k++) g.add(at(bola(1 + k * .25, '#ffffff', 10), x + k * .9, 17.6 + k * 1.3, fz - 1 - k * .5)); }
        { const d = G(at(rt(cil(3, 3, .5, '#ff5f8f', 28), PI / 2, 0, 0), 0, 0, 0), at(rt(toro(2.1, .38, '#ffffff', TAU, 24), 0, 0, 0), 0, 0, .3), at(rt(toro(1, .32, '#ffffff', TAU, 20), 0, 0, 0), 0, 0, .3)); d.position.set(0, 15.6, fz + .5); g.add(d, at(cil(.25, .25, 3, '#ffffff', 8), 0, 12.8, fz + .4)); }
        enTrozos(g, mMate, false, false);
      }

      /* ---------- las filas: pilares y vigas (una sola malla) y las puertas (una malla por sala, todas iguales en su sala) ---------- */
      for (const f of R) {
        const g = G();
        {
          const E = ESTILO[f.sala];
          for (const [a, b] of f.pil) {
            const x = (a + b) / 2, h = DH + .02;
            if (f.sala === 0) g.add(at(caja2(PW, h, GR + .1, E.pilar, .25), x, h / 2, f.z), at(caja2(PW + .06, .1, GR + .16, E.pilar2, .4), x, .5, f.z), at(caja2(PW + .06, .1, GR + .16, E.pilar2, .4), x, 1.5, f.z));
            else if (f.sala === 1) for (let k = 0; k < 5; k++) g.add(at(cil(PW * .56, PW * .6, h / 5 - .02, ['#ff5f6d', '#ffd23f', '#2fbf8f', '#3fb6ff', '#ff8a3d'][(k + f.i) % 5], 12), x, (k + .5) * h / 5, f.z));
            else if (f.sala === 2) g.add(at(caja2(PW, h, GR + .1, E.pilar, .2), x, h / 2, f.z), at(caja2(PW * .5, h - .3, .04, E.pilar2, .3), x, h / 2, f.z + GR / 2 + .05));
            else for (let k = 0; k < 9; k++) g.add(at(cil(PW * .5, PW * .5, h / 9, k % 2 ? '#ffffff' : '#e2463c', 12), x, (k + .5) * h / 9, f.z));
          }
          // la viga de arriba con chispitas de colores
          g.add(at(caja2(AN + .2, .42, GR + .22, E.viga, .25), 0, DH + .2, f.z));
          for (let k = 0; k < 14; k++) g.add(at(rt(caja2(.2, .06, .06, ['#ffd23f', '#ffffff', '#3fb6ff', '#ff5f8f', '#2fcf8f'][k % 5]), 0, 0, rr(-1, 1)), -MA + .3 + k * (AN - .6) / 13, DH + rr(.08, .32), f.z + GR / 2 + .12));
        }
        f.baja = 0; f.mFr = malla(fundeGeo(g), mLiso, true, true); esc.add(f.mFr);   // una malla por fila: las filas que ya pasaron se hunden un poco para no tapar a nadie
      }
      const gPuerta = new T.BoxGeometry(1, DH - .04, GR * .62); propios.push(gPuerta);
      function artePuerta(s) {
        const cv = canvas(256, 512), c = cv.getContext('2d'), E = ESTILO[s];
        c.fillStyle = E.base; c.fillRect(0, 0, 256, 512);
        const panel = (x, y, w, h) => { rrect(c, x, y, w, h, 18); c.fillStyle = E.panel; c.fill(); c.lineWidth = 7; c.strokeStyle = E.borde; c.stroke(); };
        c.lineWidth = 16; c.strokeStyle = E.borde; rrect(c, 8, 8, 240, 496, 20); c.stroke();
        if (s === 2) {   // tableta de chocolate: cuadritos
          for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) { rrect(c, 30 + x * 102, 30 + y * 116, 94, 106, 12); c.fillStyle = E.panel; c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(38 + x * 102, 36 + y * 116, 78, 10); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(38 + x * 102, 122 + y * 116, 78, 8); }
          c.fillStyle = '#ffd23f'; c.fillRect(16, 222, 224, 60); c.fillStyle = '#e2463c'; c.fillRect(16, 234, 224, 36); c.fillStyle = '#fff'; c.font = '600 30px Fredoka, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CHOCO', 128, 253);
        } else {
          panel(34, 38, 188, 196); panel(34, 262, 188, 214);
          if (s === 0) { c.fillStyle = '#5a3019'; for (let k = 0; k < 16; k++) { c.beginPath(); c.ellipse(52 + Math.random() * 152, 56 + (k < 8 ? 0 : 226) + Math.random() * (k < 8 ? 158 : 176), 9, 7, Math.random() * 3, 0, TAU); c.fill(); } c.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 22; k++) c.fillRect(46 + Math.random() * 160, 50 + Math.random() * 410, 4, 4); }
          else if (s === 1) {
            c.fillStyle = '#ffd23f'; const oso = (x, y, k) => { c.beginPath(); c.arc(x - 22 * k, y - 34 * k, 12 * k, 0, TAU); c.arc(x + 22 * k, y - 34 * k, 12 * k, 0, TAU); c.fill(); c.beginPath(); c.arc(x, y - 18 * k, 26 * k, 0, TAU); c.fill(); c.beginPath(); c.ellipse(x, y + 30 * k, 32 * k, 38 * k, 0, 0, TAU); c.fill(); c.fillStyle = '#c98300'; c.beginPath(); c.arc(x - 9 * k, y - 22 * k, 4 * k, 0, TAU); c.arc(x + 9 * k, y - 22 * k, 4 * k, 0, TAU); c.fill(); c.fillStyle = '#ffd23f'; };
            oso(128, 130, 1.15); c.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 18; k++) { const x = 50 + Math.random() * 156, y = 280 + Math.random() * 180; c.fillRect(x, y, 6, 6); }
          } else {
            c.save(); rrect(c, 34, 262, 188, 214, 18); c.clip(); c.fillStyle = '#e2463c'; for (let k = -6; k < 14; k++) { c.beginPath(); c.moveTo(k * 34, 262); c.lineTo(k * 34 + 17, 262); c.lineTo(k * 34 + 17 + 214, 476); c.lineTo(k * 34 + 214, 476); c.fill(); } c.restore();
            c.lineWidth = 7; c.strokeStyle = E.borde; rrect(c, 34, 262, 188, 214, 18); c.stroke();
            c.save(); c.translate(128, 136); for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#ffffff' : '#7b5cff'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 70, k * PI / 3, (k + 1) * PI / 3); c.fill(); } c.lineWidth = 6; c.strokeStyle = '#43342c'; c.beginPath(); c.arc(0, 0, 70, 0, TAU); c.stroke(); c.restore();
          }
        }
        // la perilla
        c.fillStyle = '#ffd34d'; c.strokeStyle = '#7a4a12'; c.lineWidth = 5; c.beginPath(); c.arc(204, 252, 15, 0, TAU); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(199, 247, 5, 0, TAU); c.fill();
        return cv;
      }
      const PANEL = SALAS.map((S, s) => {
        const lista = []; for (const f of R) if (f.sala === s) for (const d of f.pz) lista.push(d);
        const mF = new T.MeshStandardMaterial({ map: textura(artePuerta(s)), roughness: s === 1 ? .28 : .5, envMapIntensity: s === 1 ? .9 : .5 }), mL = new T.MeshStandardMaterial({ color: ESTILO[s].lado, roughness: .5 });
        const im = new T.InstancedMesh(gPuerta, [mL, mL, mL, mL, mF, mL], Math.max(1, lista.length));
        im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage);
        lista.forEach((d, k) => { d.im = im; d.k = k; d.sucio = true; im.setColorAt(k, BL); });
        esc.add(im); propios.push(mF, mL); return { im, lista };
      });
      function ponPuerta(d) {
        const f = d.f;
        if (d.open) { ob.position.set(0, -50, 0); ob.scale.setScalar(.001); ob.rotation.set(0, 0, 0); }
        else {
          const k = d.wob, sh = Math.sin((1 - k) * 24) * k;
          const hb = 1 - BAJA * f.baja; ob.position.set(d.x, (DH - .04) / 2 * hb, f.z + sh * .04); ob.rotation.set(-sh * .07, 0, sh * .02); ob.scale.set((f.dw - .05) * (1 + sh * .05), (1 - Math.abs(sh) * .05) * hb, 1 + Math.abs(sh) * 1.4);
        }
        ob.updateMatrix(); d.im.setMatrixAt(d.k, ob.matrix);
        // color: destello rosado al rebotar; con la mano encima, del color del Confitero
        col.copy(BL); if (d.flash > 0) col.lerp(col2.set('#ff9ab8'), d.flash * .8);
        if (M && fase === 'juego' && M.fila === f.i && M.j === d.j && !M.usada) col.lerp(col2.set(M.p.j.col), .3 + .12 * Math.sin(tv * 10));
        d.im.setColorAt(d.k, col); d.im.instanceColor.needsUpdate = true; d.im.instanceMatrix.needsUpdate = true;
      }
      R.forEach(f => f.pz.forEach(ponPuerta));

      /* ---------- las cintas transportadoras ---------- */
      const CINTA = CINTAS.map(C => {
        const cv = canvas(128, 128), c = cv.getContext('2d'); c.fillStyle = '#6f5a86'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#5f4b75'; c.fillRect(0, 60, 128, 8);
        c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(34, 24); c.lineTo(70, 64); c.lineTo(34, 104); c.lineTo(58, 104); c.lineTo(94, 64); c.lineTo(58, 24); c.closePath(); c.fill();
        const tx = textura(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; const L = C.z0 - C.z1; tx.repeat.set(AN / 1.25, L / 1.25);
        const m = new T.Mesh(new T.PlaneGeometry(AN, L).rotateX(-PI / 2), new T.MeshStandardMaterial({ map: tx, roughness: .6 })); m.position.set(0, .045, (C.z0 + C.z1) / 2); if (C.dir < 0) m.rotation.y = PI; m.receiveShadow = true; esc.add(m); propios.push(m.geometry, m.material);
        const g = G(); for (const z of [C.z0, C.z1]) g.add(at(rt(cil(.16, .16, AN, '#c7c2d6', 14), 0, 0, PI / 2), 0, .02, z), at(caja2(.5, .5, .5, '#7b5cff', .3), -MA - .45, .15, z), at(caja2(.5, .5, .5, '#7b5cff', .3), MA + .45, .15, z));
        esc.add(malla(fundeGeo(g), mLiso, false, true));
        return { C, tx };
      });

      /* ---------- letreros pintados en el piso: el nombre de cada sala, SALIDA y META ---------- */
      {
        const nombres = [...SALAS.map(S => S.nom), 'SALIDA', 'META'], cv = canvas(1024, 128 * nombres.length), c = cv.getContext('2d');
        c.font = '600 92px Fredoka, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        nombres.forEach((s, k) => { c.lineWidth = 18; c.strokeStyle = 'rgba(67,52,44,.85)'; c.strokeText(s, 512, k * 128 + 68); c.fillStyle = '#ffffff'; c.fillText(s, 512, k * 128 + 68); });
        const mL = new T.MeshStandardMaterial({ map: textura(cv), transparent: true, roughness: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); propios.push(mL);
        const pone = (k, z, w) => { const g = new T.PlaneGeometry(w, w / 8).rotateX(-PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (nombres.length - 1 - k + uv.getY(i)) / nombres.length); propios.push(g); const m = new T.Mesh(g, mL); m.position.set(0, .04, z); m.renderOrder = 1; esc.add(m); };
        LETRAS.forEach(L => pone(L.k, L.z, AN * .86)); pone(5, ZG + 1.3, AN * .8);
      }

      /* ---------- el arco de la meta ---------- */
      let COLUMNAS = null;
      {
        const g = G(), gc = G();
        for (const sx of [-1, 1]) { for (let k = 0; k < 12; k++) gc.add(at(cil(.32, .32, .4, k % 2 ? '#ffffff' : '#ff4f8f', 14), sx * (MA + .45), .2 + k * .4, ZG)); gc.add(at(bola(.45, '#ffd23f', 12), sx * (MA + .45), 5, ZG)); }
        COLUMNAS = malla(fundeGeo(gc), mLiso, true, false); esc.add(COLUMNAS);   // en el podio se esconden (tapan la vista en pantallas anchas)
        g.add(at(caja2(AN + 1.6, 1.1, .4, '#ffffff', .3), 0, 4.55, ZG), at(caja2(AN + 1.3, .85, .44, '#43342c', .3), 0, 4.55, ZG));
        for (let q = 0; q < 14; q++) g.add(at(caja2((AN + 1.2) / 14 - .02, .2, .46, q % 2 ? '#ffffff' : '#43342c'), -(AN + 1.2) / 2 + (AN + 1.2) / 14 * (q + .5), 5.02, ZG));
        esc.add(malla(fundeGeo(g), mLiso, true, false));
        const cv = canvas(512, 96), c = cv.getContext('2d'); c.font = '600 72px Fredoka, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd23f'; c.fillText('META', 256, 52);
        const m = new T.Mesh(new T.PlaneGeometry(AN * .62, AN * .62 * 96 / 512), new T.MeshBasicMaterial({ map: textura(cv), transparent: true, toneMapped: false })); m.position.set(0, 4.5, ZG + .23); esc.add(m); propios.push(m.geometry, m.material);
      }
      // la cuerda de regaliz de la salida (se rompe con el «¡Ya!»)
      const cuerda = malla(fundeGeo(G(at(rt(cil(.07, .07, AN, '#e2263c', 8), 0, 0, PI / 2), 0, 0, 0), ...[-1, 1].map(s => at(bola(.13, '#ffd23f', 8), s * AN / 2, 0, 0)))), mLiso, false, false);
      cuerda.position.set(0, .85, Z0 - .55); cuerda.visible = fase !== 'juego'; esc.add(cuerda);

      /* ---------- osos de gomita que miran desde los lados ---------- */
      const gOso = fundeGeo(G(at(elip(.36, .42, .3, '#ffffff', 12), 0, .42, 0), at(bola(.27, '#ffffff', 12), 0, .98, 0), at(bola(.1, '#ffffff', 8), .2, 1.2, 0), at(bola(.1, '#ffffff', 8), -.2, 1.2, 0), at(elip(.12, .09, .08, '#ffffff', 8), 0, .92, .24), at(bola(.035, '#2a2326', 6), .1, 1.03, .24), at(bola(.035, '#2a2326', 6), -.1, 1.03, .24), at(elip(.1, .2, .1, '#ffffff', 8), .34, .55, .08), at(elip(.1, .2, .1, '#ffffff', 8), -.34, .55, .08), at(elip(.13, .1, .16, '#ffffff', 8), .16, .05, .06), at(elip(.13, .1, .16, '#ffffff', 8), -.16, .05, .06)));
      const mOso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .22, envMapIntensity: .9 }); propios.push(mOso);
      const OSOS = []; { const cs = ['#ff5f6d', '#ffd23f', '#2fcf8f', '#3fb6ff', '#ff8a3d', '#c77dff']; R.forEach((f, k) => { if (k % 2 && k !== R.length - 1) return; for (const sx of [-1, 1]) if (rs() < .8) OSOS.push({ x: sx * (MA + .95 + rr(0, .5)), z: f.z + rr(.8, 2.2), c: cs[OSOS.length % 6], s: rr(.85, 1.1), y: 0, vy: 0, fase: rs() * 6, sx }); }); for (let k = 0; k < 6; k++) OSOS.push({ x: (k % 2 ? 1 : -1) * (MA + 1.2 + Math.floor(k / 2) * .9), z: ZG - 1.5 - Math.floor(k / 2) * 1.2, c: cs[k], s: 1, y: 0, vy: 0, fase: k, sx: k % 2 ? 1 : -1 }); }
      const osos = new T.InstancedMesh(gOso, mOso, OSOS.length); osos.castShadow = true; osos.frustumCulled = false; osos.instanceMatrix.setUsage(T.DynamicDrawUsage); OSOS.forEach((o, k) => osos.setColorAt(k, col.set(o.c))); esc.add(osos);
      const saltaOsos = (z, r = 7) => { for (const o of OSOS) if (Math.abs(o.z - z) < r && o.y <= 0) o.vy = rr(3, 4.4); };

      /* ---------- pedacitos de puerta, estrellitas de las puertas falsas ---------- */
      const NT = 200, gTrozo = new T.BoxGeometry(.2, .2, .1), mTrozo = new T.MeshStandardMaterial({ roughness: .55, envMapIntensity: .5 }), trozos = new T.InstancedMesh(gTrozo, mTrozo, NT); propios.push(gTrozo, mTrozo);
      trozos.frustumCulled = false; trozos.castShadow = true; trozos.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(trozos);
      const TZ = []; for (let k = 0; k < NT; k++) { TZ.push({ v: 0 }); ob.position.set(0, -50, 0); ob.scale.setScalar(.001); ob.updateMatrix(); trozos.setMatrixAt(k, ob.matrix); trozos.setColorAt(k, BL); }
      let kT = 0;
      const gEst = (() => { const s = new T.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + PI / 2, r = k % 2 ? .1 : .23; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return new T.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelSegments: 1 }); })();
      const mEst = new T.MeshStandardMaterial({ roughness: .3, envMapIntensity: .7 }), NE = 70, estrellas = new T.InstancedMesh(gEst, mEst, NE); propios.push(gEst, mEst);
      estrellas.frustumCulled = false; estrellas.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(estrellas);
      const EST = []; for (let k = 0; k < NE; k++) { ob.position.set(0, -50, 0); ob.scale.setScalar(.001); ob.updateMatrix(); estrellas.setMatrixAt(k, ob.matrix); estrellas.setColorAt(k, BL); }
      function estrella(d, quien, grande) {
        if (d.est) return; const k = EST.length; if (k >= NE) return;
        d.est = { k, d, s: 0, rot: rr(-.5, .5), g: grande ? 1.6 : 1, x: d.x + rr(-.12, .12), y: grande ? 1.25 : 1.15 + rr(-.1, .2) };
        EST.push(d.est); estrellas.setColorAt(k, col.set(P[quien].j.col)); estrellas.instanceColor.needsUpdate = true;
      }
      function rompe(d, p) {
        const E = ESTILO[d.f.sala], z = d.f.z, w = d.f.dw, dir = p ? Math.sign(p.vz || -1) : -1;
        for (let k = 0; k < 15; k++) {
          const q = TZ[kT]; q.k = kT; kT = (kT + 1) % NT;
          q.x = d.x + rr(-w / 2, w / 2); q.y = rr(.2, DH - .2); q.z = z; q.vx = rr(-2, 2); q.vy = rr(1, 4.5); q.vz = dir * rr(2.5, 6.5) + (p ? p.vz * .3 : 0); q.rx = rr(0, 6); q.ry = rr(0, 6); q.wx = rr(-12, 12); q.wy = rr(-12, 12); q.v = rr(1.8, 2.6); q.s = rr(.7, 1.5); q.suelo = false;
          trozos.setColorAt(q.k, col.set(E.trozos[k % E.trozos.length]));
        }
        trozos.instanceColor.needsUpdate = true;
        ch.emite(d.x, 1.1, z, { n: 22, col: E.trozos, vel: 3.2, arriba: 3, tam: .09, vida: .7, rx: w * .8, dz: dir * 2.5 });
      }
      function cuadroTrozos(dt) {
        let algo = false;
        for (const q of TZ) {
          if (!(q.v > 0)) continue; algo = true; q.v -= dt;
          if (q.v <= 0) { ob.position.set(0, -50, 0); ob.scale.setScalar(.001); ob.rotation.set(0, 0, 0); ob.updateMatrix(); trozos.setMatrixAt(q.k, ob.matrix); continue; }
          if (!q.suelo) { q.vy -= 18 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rx += q.wx * dt; q.ry += q.wy * dt; if (q.y < .06) { q.y = .06; if (Math.abs(q.vy) < 1.5) { q.suelo = true; q.rx = Math.round(q.rx / PI) * PI; } else { q.vy *= -.35; q.vx *= .6; q.vz *= .6; q.wx *= .5; } } }
          const s = q.s * Math.min(1, q.v * 2.2);
          ob.position.set(q.x, q.y, q.z); ob.rotation.set(q.rx, q.ry, 0); ob.scale.set(s, s, s); ob.updateMatrix(); trozos.setMatrixAt(q.k, ob.matrix);
        }
        if (algo) trozos.instanceMatrix.needsUpdate = true;
      }

      /* ---------- la mano de gomita del Confitero ---------- */
      let MANO = null;
      if (M) {
        const c = '#' + new T.Color(M.p.j.col).getHexString(), c2 = '#' + new T.Color(M.p.j.col).lerp(new T.Color('#ffffff'), .35).getHexString();
        const g = G(at(elip(.62, .26, .7, c, 16), 0, 0, 0), at(elip(.2, .2, .25, c2, 10), .26, .08, .25));
        for (let k = 0; k < 4; k++) { const x = -.42 + k * .28; g.add(at(rt(cil(.12, .12, .55, c, 10), PI / 2 + .25, 0, 0), x, -.05, -.78 + Math.abs(k - 1.5) * .06), at(bola(.12, c, 10), x, -.12, -1.04 + Math.abs(k - 1.5) * .06)); }
        g.add(at(rt(cil(.13, .13, .45, c, 10), PI / 2, 0, -.9), .66, -.02, -.12), at(bola(.13, c, 10), .84, -.02, -.3));
        const m = malla(fundeGeo(g), new T.MeshStandardMaterial({ vertexColors: true, roughness: .2, metalness: 0, envMapIntensity: 1 }), true, false); propios.push(m.material);
        const sombra = new T.Mesh(new T.CircleGeometry(.55, 24).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#43342c', transparent: true, opacity: .25, depthWrite: false })); propios.push(sombra.geometry, sombra.material); sombra.renderOrder = 2;
        esc.add(m, sombra); MANO = { m, sombra, x: 0, y: 4, z: R[0].z, sq: 0 };
      }
      // el puesto del Confitero junto a la meta
      let PUESTO = null;
      if (M) {
        const g = G(at(cil(1.1, 1.2, .9, '#ff9ec4', 18), 0, .45, 0), at(cil(1.2, 1.2, .12, '#ffffff', 18), 0, .94, 0), at(caja2(1.2, .7, .45, '#7b5cff', .3), 0, 1.35, -.55), at(cil(.04, .04, .5, '#c7c2d6', 6), .35, 1.9, -.5), at(bola(.1, '#ff4f6d', 8), .35, 2.15, -.5), at(cil(.04, .04, .5, '#c7c2d6', 6), -.35, 1.9, -.5), at(bola(.1, '#ffd23f', 8), -.35, 2.15, -.5));
        const m = malla(fundeGeo(g), mLiso, true, true); m.position.set(MA + 2.6, 0, ZG + 2.5); m.rotation.y = -.6; esc.add(m); PUESTO = m;
      }

      /* ---------- muñecos ---------- */
      const FS = .92;
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), fig = X.figura(p.j); fig.scale.setScalar(FS); giro.add(fig); g.add(giro); esc.add(g);
        const aro = new T.Mesh(new T.RingGeometry(.4, .53, 32).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: .9, depthWrite: false })); aro.renderOrder = 2; aro.position.y = .045; g.add(aro); propios.push(aro.geometry, aro.material);
        if (p.mano) { g.position.set(MA + 2.6, .99, ZG + 2.5); giro.rotation.y = PI - .6; aro.visible = false; }
        return { g, giro, fig, aro, yaw: PI, sq: 0, ges: '', alto: (fig.H || 1.8) * FS, tPaso: 0 };
      });
      const gesto = (o, k) => { if (o.ges !== k) { o.ges = k; try { o.fig.gesto(k); } catch (e) { /* ese gesto no existe */ } } };

      /* ---------- pantalla: marcador, ruta, reloj, pistas ---------- */
      let hud = null, ruta = null, pill = null, pillT = null, pillS = null, cartelE = null, pista = null, manoIco = null; const fichas = [], puntos = [];
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('pt-raiz');
        hud = MINI.el('div', 'pt-hud', null, X.dom); hud.hidden = true;
        const fs = MINI.el('div', 'pt-fichas', null, hud);
        jug.forEach((j, i) => { const c = MINI.el('div', 'pt-j' + (P[i].mano ? ' pt-solo' : ''), null, fs); c.style.setProperty('--c', j.col); MINI.el('i', 'pt-pto', null, c); MINI.el('b', null, j.n, c); const l = MINI.el('span', 'pt-lug', P[i].mano ? 'Mano' : '', c); fichas.push({ c, l, k: '' }); });
        ruta = MINI.el('div', 'pt-ruta', null, hud);
        for (let s = 0; s < 4; s++) { const fs2 = R.filter(f => f.sala === s), a = progreso(fs2[0].z + 2.6), b = progreso(fs2[fs2.length - 1].z - 1); const e = MINI.el('s', null, null, ruta); e.style.left = (a * 100).toFixed(1) + '%'; e.style.width = ((b - a) * 100).toFixed(1) + '%'; e.style.background = ESTILO[s].base; }
        R.forEach(f => { const u = MINI.el('u', null, null, ruta); u.style.left = (progreso(f.z) * 100).toFixed(1) + '%'; });
        MINI.el('em', null, null, ruta);
        if (M) { manoIco = MINI.el('i', null, null, ruta); manoIco.innerHTML = SVG.mano; }
        RN.forEach(p => { const b = MINI.el('b', p.hum ? 'pt-hum' : null, null, ruta); b.style.setProperty('--c', p.j.col); puntos.push({ p, b, x: -1 }); });
        pill = MINI.el('div', 'pt-pill', null, hud); pill.innerHTML = SVG.reloj; pillT = MINI.el('b', null, '', pill); pillS = MINI.el('span', null, '', pill); pill.hidden = !uno;
      }
      function cartel(txt, sub, clase, ms = 1600) {
        if (!conDom) return; if (cartelE) cartelE.remove(); const e = cartelE = MINI.el('div', 'pt-cartel' + (clase ? ' ' + clase : ''), null, X.dom);
        e.appendChild(document.createTextNode(txt)); if (sub) MINI.el('small', null, sub, e); e.style.animationDuration = ms + 'ms';
        setTimeout(() => { if (cartelE === e) { e.remove(); cartelE = null; } }, ms);
      }
      function muestraPista() {
        if (!conDom || pista || !humanos.length) return;
        pista = MINI.el('div', 'pt-pista', null, X.dom);
        if (M && M.p.hum && !M.p.auto) {
          if (tactil) pista.textContent = 'Arrastra el dedo para mover la mano y toca el botón para aplastar';
          else { const q = X.ent.textos(M.p.i).esq[0], s = MINI.el('span', null, null, pista); s.append('Mueve la mano con '); MINI.el('kbd', null, q.mov[1], s); MINI.el('kbd', null, q.mov[3], s); s.append(' y aplasta con '); MINI.el('kbd', null, q.acc, s); }
        } else if (tactil) pista.textContent = 'Arrastra el dedo para correr y toca el botón para embestir';
        else corrH.forEach(p => { const q = X.ent.textos(p.i).esq[0], s = MINI.el('span', null, null, pista); if (corrH.length > 1) { const b = MINI.el('b', null, p.j.n + ': ', s); b.style.setProperty('--c', p.j.col); } else s.append('Corre con '); q.mov.forEach(m => MINI.el('kbd', null, m, s)); s.append(corrH.length > 1 ? ' y ' : ' y embiste con '); MINI.el('kbd', null, q.acc, s); });
        setTimeout(() => { if (pista) { pista.remove(); pista = null; } }, 6500);
      }

      /* ---------- sonidos ---------- */
      let nSon = 0;
      const S = {
        rompe(v = 1) { son.ruido(.22, 3200, 900, .13 * v, .9); son.ruido(.12, 1200, 400, .08 * v, 1.4, .03); son.tono(190, 90, .14, 'sine', .12 * v); for (let k = 0; k < 4; k++) son.tono(1400 + Math.random() * 1600, 900, .04, 'square', .012 * v, .04 + k * .04); },
        boing(v = 1) { son.tono(140, 70, .1, 'sine', .16 * v); son.tono(170, 560, .26, 'sine', .11 * v, .04); son.tono(560, 300, .2, 'triangle', .05 * v, .2); },
        emb(v = 1) { son.ruido(.22, 600, 2600, .06 * v, .8); },
        choque(k) { son.tono(200 + k * 40, 90, .12, 'sine', clamp(.04 + k * .03, .04, .16)); son.ruido(.06, 1800, 700, .05, 1.2); },
        aplasta() { son.tono(90, 45, .3, 'sine', .2); son.ruido(.25, 700, 200, .14, .7); son.tono(300, 600, .12, 'sine', .05, .08); },
        nada() { son.tono(420, 300, .12, 'square', .03); son.tono(300, 220, .14, 'square', .03, .13); },
        meta(p) { son.notas([523, 659, 784, 1047], .08, 'triangle', p ? .14 : .07); },
        tic(f = 1100) { son.tono(f, f, .06, 'square', .04); },
        paso(f) { son.tono(f, f * .8, .04, 'sine', .018); },
        cinta() { son.ruido(.5, 300, 260, .02, 3); }
      };
      // Música: polca de feria de dulces (propia). Sube de tempo en el apuro final.
      const MEL = [784, 0, 659, 784, 880, 0, 784, 0, 698, 0, 587, 698, 784, 0, 698, 0, 659, 0, 523, 659, 784, 0, 1047, 0, 988, 880, 784, 698, 659, 0, 587, 0];
      const BAJO = [131, 196, 147, 196, 131, 196, 175, 220];
      let tMus = 0, kMus = 0, tCinta = 0;
      function musica(dt) {
        if (!humanos.length || (fase !== 'juego' && fase !== 'cuenta')) return;
        tMus -= dt; if (tMus > 0) return; if (tMus < -.3) tMus = 0;
        const apuro = (tPrimero >= 0 && !uno) || (uno && T_LIM - t < 12);
        tMus += apuro ? .13 : .16; const k = kMus++, e = k % 32;
        const f = MEL[e]; if (f) son.tono(f, f, .12, 'triangle', .035);
        if (e % 2 === 0) { const b = BAJO[(e >> 2) % 8]; son.tono(b, b, .13, 'sine', .07); } else son.ruido(.03, 6800, 5600, .012, 2);
      }

      /* ---------- cámara ---------- */
      const co = { x: 0, y: 0, z: 0, d: 20, az: 0, el: .9 }, JG = { x: 0, y: 0, z: 0, d: 20, az: 0, el: .9 }, cm = {};
      const PTS = []; let mgC = null, tMg = 0;
      function foco() {
        let l = RN.filter(p => p.hum && p.est === 'corre');
        if (!l.length) { const vivos = RN.filter(p => p.est === 'corre'); if (vivos.length) { let zl = 1e9; for (const p of vivos) zl = Math.min(zl, p.z); l = vivos.filter(p => p.z - zl < 9); } else l = RN; }
        return l;
      }
      function puntosCam() {
        PTS.length = 0; const l = foco(); let zMin = 1e9, zMax = -1e9;
        for (const p of l) { zMin = Math.min(zMin, p.z); zMax = Math.max(zMax, p.z); }
        if (fase === 'intro' || fase === 'cuenta') { zMin = Z0; zMax = Z0; }
        if (M && M.p.hum && fase === 'juego' && R[M.fila]) zMin = Math.min(zMin, R[M.fila].z + 3.5);
        const k = MINI.forma ? MINI.forma(W, Hh) : clamp((W / Hh - .53) / .97, 0, 1), zF = Math.max(zMin - (W / Hh > 1.6 ? 6.2 : 7.6 - k * 1), ZG - 6), zB = zMax + 1.5;
        PTS.push([-MA - .2, 0, zB], [MA + .2, 0, zB], [-MA - .2, 0, zF], [MA + .2, 0, zF], [0, DH + .4, zF + 1]);
        for (const p of l) if (p.est === 'corre') PTS.push([p.x, 2.3, p.z]);
        return (zF + zB) / 2;
      }
      function encuadra() {
        const k = MINI.forma ? MINI.forma(W, Hh) : clamp((W / Hh - .53) / .97, 0, 1);
        azCam = 0; const el = MINI.mezcla ? MINI.mezcla(1.08, .88, k) : 1.08 - .2 * k;
        if (!mgC || tMg <= 0) { tMg = .5; mgC = MINI.margenes ? MINI.margenes(X.dom, { hud: '.pt-hud', tactil: X.ent.humanos }) : { arr: 80, aba: 10, izq: 6, der: 6 }; if (conDom && hud && hud.hidden) mgC.arr = Math.max(mgC.arr, Hh < 520 ? 60 : 96); }
        const mg = mgC;
        const zc = puntosCam();
        // se encuadra con los puntos movidos cerca del origen y luego se devuelve (lejos del origen, MINI.encuadre puede no terminar)
        if (!PTS.every(q => isFinite(q[0]) && isFinite(q[1]) && isFinite(q[2])) || !isFinite(zc)) return;   // nunca se encuadra con puntos rotos
        if (MINI.encuadre) { for (const q of PTS) q[2] -= zc; Object.assign(JG, MINI.encuadre(cam, PTS, { az: azCam, el, W, H: Hh, margen: mg, y: 0 })); JG.z += zc; }
        else Object.assign(JG, { x: 0, y: 0, z: zc, az: 0, el, d: 22 });
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .35; cam.position.y += (Math.random() - .5) * sac * .3; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
        sol.target.position.set(co.x, 0, co.z - 2); sol.position.set(co.x - 7, 18, co.z + 6);
      }
      let tEnc = 0, pod = null, tRemV = 0;
      function camara(dt) {
        if (fase === 'podio') return;
        tMg -= dt; if ((tEnc -= dt) <= 0) { tEnc = fase === 'juego' ? 0 : .3; encuadra(); }
        Object.assign(cm, JG); let vz = 4, vd = 2.4;
        if (fase === 'intro') { cm.az = Math.sin(tv * .3) * .25; cm.d = JG.d * 1.15; cm.el = JG.el - .12; vz = vd = 2; }
        else if (fase === 'remate' && ganador) {
          const o = PV[ganador.i]; o.g.getWorldPosition(v3); cm.x = v3.x * .6; cm.z = v3.z; cm.y = v3.y + 1; cm.d = Math.max(7.5, 6.5 / Math.min(1, cam.aspect)); cm.el = .5; cm.az = ganador.mano ? -.5 : .25; vz = vd = 2.2;
        }
        const kz = 1 - Math.exp(-dt * vz), kd = 1 - Math.exp(-dt * vd);
        co.x += (cm.x - co.x) * kz; co.y += (cm.y - co.y) * kz; co.z += (cm.z - co.z) * kz; co.d += (cm.d - co.d) * kd; co.el += (cm.el - co.el) * kd; co.az += angdif(co.az, cm.az) * kd;
        pose();
      }

      /* ---------- un cuadro ---------- */
      let tConf = 0, nCu = 0;
      function cuadro(dt, dj) {
        if ((nCu++ & 1) === 0 || fase === 'podio') sol.shadow.needsUpdate = true;
        sac = Math.max(0, sac - dt * 2.6); nSon = 0;
        nubes.position.x = Math.sin(tv * .02) * 10;
        for (const q of CINTA) q.tx.offset.x -= dj * VB / 1.25;
        if (fase === 'juego' && CINTA.length && humanos.length) { tCinta -= dt; if (tCinta <= 0) { tCinta = .5; const p = corrH.find(p => p.est === 'corre' && CINTAS.some(C => p.z < C.z0 + 1 && p.z > C.z1 - 1)); if (p) S.cinta(); } }
        // filas que ya pasó todo el grupo que se mira: se hunden (y vuelven a subir si alguien regresa)
        { let zr = -1e9; for (const p of foco()) if (p.est === 'corre') zr = Math.max(zr, p.z); if (fase !== 'juego' && fase !== 'remate') zr = 1e9;
          for (const f of R) { const obj = zr < f.z - .7 ? 1 : 0; if (f.baja !== obj) { f.baja = obj ? Math.min(1, f.baja + dt * 4) : Math.max(0, f.baja - dt * 4); f.mFr.scale.y = 1 - BAJA * f.baja; for (const d of f.pz) d.sucio = true; } } }
        // puertas que se mueven o cambian de color
        for (const f of R) for (const d of f.pz) {
          const sobre = M && M.fila === f.i && M.j === d.j;
          if (d.wob > 0 || d.flash > 0 || d.sucio || sobre || d.manoAntes) { ponPuerta(d); d.sucio = d.wob > 0 || d.flash > 0; d.manoAntes = sobre; }
        }
        // estrellitas
        if (EST.length) { for (const e of EST) { e.s += (1 - e.s) * Math.min(1, dt * 12); const pop = 1 + .5 * Math.max(0, 1 - e.s * 1.3) + (e.d.wob > 0 ? Math.sin(tv * 30) * .06 * e.d.wob : 0); ob.position.set(e.x, e.y * (1 - BAJA * e.d.f.baja), e.d.f.z + GR * .31 + .01); ob.rotation.set(0, 0, e.rot); ob.scale.setScalar(e.s * pop * e.g); ob.updateMatrix(); estrellas.setMatrixAt(e.k, ob.matrix); } estrellas.instanceMatrix.needsUpdate = true; }
        cuadroTrozos(dj);
        // osos
        OSOS.forEach((o, k) => {
          if (o.y > 0 || o.vy > 0) { o.vy -= 16 * dj; o.y += o.vy * dj; if (o.y <= 0) { o.y = 0; o.vy = 0; } }
          const b = Math.abs(Math.sin(tv * 3 + o.fase)) * .06;
          ob.position.set(o.x, o.y + b - .02, o.z); ob.rotation.set(0, o.sx > 0 ? -1.2 : 1.2, Math.sin(tv * 2 + o.fase) * .08); ob.scale.set(o.s, o.s * (1 + (o.vy > 0 ? .08 : -b)), o.s); ob.updateMatrix(); osos.setMatrixAt(k, ob.matrix);
        });
        osos.instanceMatrix.needsUpdate = true;
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        // la mano
        if (MANO) {
          const f = R[M.fila], vis = !!f && (fase === 'juego' || fase === 'cuenta' || fase === 'intro');
          MANO.m.visible = MANO.sombra.visible = vis;
          if (vis) {
            const d = f.pz[M.j], k = Math.max(0, M.golpe), golpe = k > 0 ? (k > .4 ? ss(.55, .42, k) : ss(0, .4, k)) : 0;
            MANO.x += (d.x - MANO.x) * Math.min(1, dt * 18); MANO.z += (f.z + .35 - MANO.z) * Math.min(1, dt * 10);
            const yy = (M.usada ? DH + 2.3 : DH + 1.35 + Math.sin(tv * 3) * .12) - golpe * 1.1;
            MANO.y += (yy - MANO.y) * Math.min(1, dt * (golpe > 0 ? 40 : 8));
            MANO.m.position.set(MANO.x, MANO.y, MANO.z); MANO.m.rotation.set(.25 + golpe * .3, Math.sin(tv * 1.7) * .08, Math.sin(tv * 2.3) * .06); const sq = golpe > .8 ? 1 - (golpe - .8) * 1.2 : 1; MANO.m.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
            MANO.sombra.position.set(MANO.x, .05, f.z + .7); MANO.sombra.material.opacity = M.usada ? .08 : .2 + .1 * Math.sin(tv * 5); MANO.sombra.scale.setScalar(Math.max(.5, f.dw * .62));
          }
        }
        if (cuerda.visible && fase === 'juego') { cuerda.visible = false; ch.emite(0, .85, Z0 - .55, { n: 26, col: ['#e2263c', '#ffd23f', '#ffffff'], vel: 3, arriba: 2.5, tam: .1, vida: .7, rx: AN }); }
        // muñecos
        const enJuego = fase === 'juego' || fase === 'remate';
        let ya = [];
        P.forEach((p, i) => {
          const o = PV[i];
          if (p.mano) {
            const gana = fase === 'remate' && ganador === p;
            o.fig.anim(tv + i, gana ? 'festeja' : fase === 'juego' ? 'empuja' : false); gesto(o, gana ? 'risa' : fase === 'remate' ? 'triste' : 'enojo');
            if (fase === 'juego' && o.fig.fig && o.fig.fig.arms) { const A = o.fig.fig.arms; A[0].rotation.x = -1.2 + (M.golpe > 0 ? -.8 : Math.sin(tv * 6) * .15); A[1].rotation.x = -1.1 - (M.dir ? .3 : 0); }
            pon(i, 0, 0, false); return;
          }
          o.g.position.set(p.x, 0, p.z); o.yaw += angdif(o.yaw, p.yaw) * Math.min(1, dt * 14); o.giro.rotation.y = o.yaw;
          const sp = Math.hypot(p.vx, p.vz); let modo = false, ges = 'feliz';
          if (p.est === 'meta') { modo = 'festeja'; ges = 'risa'; if (Math.hypot(p.vx, p.vz) > .5) modo = 'corre'; }
          else if (p.stun > 0) { modo = 'cae'; ges = 'wow'; }
          else if (p.emb > 0) { modo = 'empuja'; ges = 'enojo'; }
          else if (sp > 2.8) modo = 'corre';
          else if (sp > .4) modo = true;
          else if (fase === 'remate') { modo = ganador && ganador.mano ? 'triste' : false; ges = ganador && ganador.mano ? 'triste' : 'normal'; }
          else if (fase === 'juego' && !p.hum && (p.ia.espera > 0 || p.ia.duda > 0)) { ges = 'normal'; }
          o.fig.anim(tv + i * .7, modo); gesto(o, ges);
          const F = o.fig.fig;
          if (F && F.head && fase === 'juego' && p.est === 'corre' && !p.hum && (p.ia.espera > 0 || p.ia.duda > 0)) F.head.rotation.y += Math.sin(tv * 4 + i) * .55;
          o.sq = Math.max(0, o.sq - dt * 3.5);
          const sq = o.sq * Math.sin(tv * 30) * .5 + o.sq * .5; o.fig.scale.set(FS * (1 + sq * .25), FS * (1 - sq * .3), FS * (1 + sq * .25));
          if (p.stun > 0) o.giro.rotation.x = -Math.min(.35, p.stun * .5); else o.giro.rotation.x *= Math.max(0, 1 - dt * 10);
          o.aro.visible = enJuego && p.est === 'corre'; o.aro.material.opacity = p.cd <= 0 ? .95 : .45; o.aro.scale.setScalar(p.cd <= 0 ? 1 + .04 * Math.sin(tv * 8 + i) : .88);
          // pasitos
          if (p.hum && fase === 'juego' && sp > 2.5 && p.stun <= 0) { o.tPaso -= dt * sp / 4.7; if (o.tPaso <= 0) { o.tPaso = .28; if (nSon++ < 6) S.paso(260 + Math.random() * 80); if (Math.random() < .5) ch.emite(p.x, .05, p.z + .2, { n: 1, col: ['#ffffff', ESTILO[Math.max(0, R[Math.min(p.fila, R.length - 1)].sala)].piso[1]], vel: .5, arriba: .6, tam: .07, vida: .3 }); } }
          if (p.emb > 0 && Math.random() < .7) ch.emite(p.x, .45, p.z, { n: 1, col: ['#ffffff', p.j.col], vel: .7, arriba: .8, tam: .13, vida: .28, g: 3 });
          // nombres (solo de las personas, y sin encimarse)
          if (p.hum && enJuego && fase !== 'remate' && p.est === 'corre') {
            const s = MINI.aPantalla(p.x, o.alto + .5, p.z, cam, W, Hh); let y = s[1];
            for (const q of ya) if (Math.abs(q[0] - s[0]) < 70 && Math.abs(q[1] - y) < 26) y = q[1] - 28;
            ya.push([s[0], y]); pon(i, s[0], y, s[2]);
          } else pon(i, 0, 0, false);
        });
        if (fase === 'remate' && ganador) { tConf -= dt; if (tConf <= 0) { tConf = .08; const o = PV[ganador.i]; o.g.getWorldPosition(v3); ch.emite(v3.x, v3.y + 4.4, v3.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.2, arriba: 1.2, tam: .11, vida: 2, g: 5, plano: true, rx: 3.6 }); } }
        cuadroHud(dt);
        musica(dt);
        ch.tick(dj); camara(dt);
      }
      let tHud = 0, ultSeg = -1;
      function cuadroHud(dt) {
        if (!conDom || !hud || hud.hidden) return;
        if ((tHud -= dt) > 0) return; tHud = .1;
        // lugares en vivo: los que llegaron por orden de llegada, luego por lo que avanzaron
        const l = RN.slice().sort((a, b) => valor(b) - valor(a));
        l.forEach((p, k) => { const f = fichas[p.i], txt = (k + 1) + '.º'; if (f.k !== txt + p.est) { f.k = txt + p.est; f.l.textContent = txt; f.c.classList.toggle('pt-ya', p.est === 'meta'); } });
        for (const q of puntos) { const x = progreso(q.p.z); if (Math.abs(x - q.x) > .001) { q.x = x; q.b.style.left = (x * 100).toFixed(2) + '%'; } }
        if (manoIco) { const f = R[M.fila]; manoIco.style.display = f && fase === 'juego' ? 'block' : 'none'; if (f) manoIco.style.left = (progreso(f.z) * 100).toFixed(1) + '%'; }
        if (uno && fase === 'juego') {
          const rest = Math.max(0, T_LIM - t), sg = Math.ceil(rest); pillT.textContent = Math.floor(sg / 60) + ':' + String(sg % 60).padStart(2, '0'); pillS.textContent = 'en la meta ' + nMeta + ' de ' + META_N;
          pill.classList.toggle('pt-urge', rest < 10);
          if (sg !== ultSeg && sg <= 5 && sg > 0) { ultSeg = sg; S.tic(sg === 1 ? 1300 : 1050); }
        } else if (!uno && tPrimero >= 0 && fase === 'juego') {
          const rest = Math.max(0, T_CIERRE - (t - tPrimero)), sg = Math.ceil(rest); pill.hidden = false; pill.classList.add('pt-urge'); pillT.textContent = sg + ' s'; pillS.textContent = 'para llegar';
          if (sg !== ultSeg && sg <= 5 && sg > 0) { ultSeg = sg; S.tic(sg === 1 ? 1300 : 1050); }
        } else if (!uno && pill) pill.hidden = true;
      }

      /* ---------- el final: podio de pastelitos ---------- */
      function podio(ord) {
        if (COLUMNAS) COLUMNAS.visible = false;
        if (hud) hud.hidden = true; if (cartelE) { cartelE.remove(); cartelE = null; } if (pista) { pista.remove(); pista = null; }
        if (MANO) { MANO.m.visible = MANO.sombra.visible = false; }
        const PZ = ZG - 5.5; pod = { g: new T.Group(), items: [], ancho: 0, z: PZ }; esc.add(pod.g);
        P.forEach((p, i) => { pon(i, 0, 0, false); PV[i].aro.visible = false; PV[i].g.visible = false; });
        const sp = cam.aspect < 1 ? 1.4 : 1.8, xs = ([[-.5, .5], [0, -1, 1], [-.5, -1.5, .5, 1.5]][ord.length - 2] || [0]).map(x => x * sp), hs = [1.15, .8, .5, .25], cs = ['#ffd23f', '#dfe4ea', '#f0a868', '#ffe7f0'], cr = ['#ff5f8f', '#3fb6ff', '#2fcf8f', '#c77dff'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + .9;
        ord.forEach((pi, k) => {
          const x = xs[k], h = hs[Math.min(k, 3)], o = PV[pi];
          const g = G(at(cil(.62, .5, h, '#f3c38a', 20), 0, h / 2, 0), at(cil(.66, .66, .08, '#e3a65a', 20), 0, .04, 0), at(elip(.7, .28, .7, cs[k], 16), 0, h + .05, 0));
          for (let q = 0; q < 8; q++) { const a = q / 8 * TAU; g.add(at(caja2(.04, h * .9, .04, '#e3a65a'), Math.sin(a) * .58, h * .45, Math.cos(a) * .58)); }
          for (let q = 0; q < 6; q++) g.add(at(rt(caja2(.14, .04, .04, cr[q % 4]), 0, rr(0, 3), rr(-1, 1)), rr(-.4, .4), h + .25, rr(-.3, .35)));
          const m = malla(fundeGeo(g), mLiso, true, true); m.position.set(x, 0, 0); pod.g.add(m);
          const cv = canvas(128, 128), c2 = cv.getContext('2d'); c2.fillStyle = cr[k % 4]; c2.beginPath(); c2.arc(64, 64, 62, 0, TAU); c2.fill(); c2.fillStyle = '#ffffff'; c2.beginPath(); c2.arc(64, 64, 50, 0, TAU); c2.fill(); c2.fillStyle = '#43342c'; c2.font = '600 78px Fredoka, "Arial Rounded MT Bold", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(k + 1), 64, 70);
          const pl = new T.Mesh(new T.CircleGeometry(.22, 28), new T.MeshBasicMaterial({ map: textura(cv), toneMapped: false })); pl.position.set(x, Math.max(.25, h * .5), .64); propios.push(pl.geometry, pl.material); pod.g.add(pl);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.05); o.fig.position.set(x, h + .3, 0); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        pod.g.position.set(0, 0, PZ);
        for (const ob2 of OSOS) ob2.vy = 4;
        son.notas([523, 659, 784, 1047], .13); sac = 0; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360); co.az = 0; co.el = .16;
        if (asp <= 1.25) { const fr = Math.min(.6, (pod.items.length * 48 + (uno ? 300 : 190)) / Hh); co.d = Math.max(8.5, (pod.ancho + 1.1) / (tf * asp)); co.x = 0; co.z = pod.z; co.y = 1.3 - fr * co.d * tf * .2; pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(8.5, (pod.ancho + 1.6) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.z = pod.z; co.y = 1.3; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite(rr(-5, 5), 7, pod.z + rr(-3, 3), { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        for (const it of pod.items) {
          const o = it.o, F = o.fig.fig;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); o.fig.position.y = it.h + .3 + Math.abs(Math.sin(tv * 5)) * .25; }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else if (it.k === 1) { o.fig.anim(tv + it.k, false); gesto(o, 'feliz'); if (F && F.arms) F.arms[0].rotation.z = 2.4 + .2 * Math.sin(tv * 9); }
          else { o.fig.anim(tv + it.k, false); gesto(o, 'normal'); }
        }
        for (const o of OSOS) if (o.y <= 0 && Math.random() < dt * .6) o.vy = rr(2.5, 4);
        encPodio();
      }

      return {
        cuadro, podio, az: () => azCam,
        tam(w, h) { W = w; Hh = h; mgC = null; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase === 'podio' && pod) encPodio(); else { Object.assign(co, JG); if (fase === 'intro') { co.d = JG.d * 1.15; co.el = JG.el - .12; } pose(); } },
        muestraHud() { if (hud) hud.hidden = false; tEnc = 0; mgC = null; },
        arranca() { muestraPista(); S.meta(); },
        emb(p) { if (nSon++ < 5) S.emb(p.hum ? 1 : .5); PV[p.i].sq = .35; ch.emite(p.x, .3, p.z, { n: 6, col: ['#ffffff', p.j.col], vel: 2, arriba: 1, tam: .14, vida: .35, g: 4 }); },
        rompe(d, p) {
          rompe(d, p); const cerca = corrH.length ? Math.min(...corrH.map(q => Math.abs(q.z - d.f.z))) : 0, v = p.hum ? 1.2 : clamp(1.1 - cerca / 14, .25, 1);
          S.rompe(v); sac = Math.max(sac, p.hum ? .38 : .18 * v); PV[p.i].sq = .4; saltaOsos(d.f.z, 5);
        },
        rebota(d, p, fuerte) {
          const cerca = corrH.length ? Math.min(...corrH.map(q => Math.abs(q.z - d.f.z))) : 0, v = p.hum ? 1.2 : clamp(1.1 - cerca / 14, .25, 1);
          S.boing(v * (fuerte ? 1.25 : 1)); estrella(d, p.i, false); PV[p.i].sq = 1; sac = Math.max(sac, p.hum ? (fuerte ? .6 : .42) : .15 * v);
          ch.emite(d.x, 1.2, d.f.z + .25, { n: fuerte ? 14 : 8, col: ['#ffffff', '#ff9ab8', p.j.col], vel: 2.4, arriba: 2, tam: .12, vida: .45 });
          if (p.hum) { tLento = Math.max(tLento, .07); lento = .12; ui.aviso(fuerte ? '¡BOING! Era de gomita' : '¡Boing! Puerta falsa', p.j.col, 900); }
          saltaOsos(d.f.z, 6);
        },
        choque(A, B, rel) { if (nSon++ < 4) S.choque(clamp(rel / 6, 0, 1)); const k = clamp(rel / 8, 0, 1); PV[A.i].sq = Math.max(PV[A.i].sq, .2 + k * .5); PV[B.i].sq = Math.max(PV[B.i].sq, .2 + k * .5); ch.emite((A.x + B.x) / 2, .9, (A.z + B.z) / 2, { n: 2 + Math.round(k * 9), col: ['#ffffff', '#ffe27a', A.j.col, B.j.col], vel: 1.6 + k * 3.4, arriba: 2, tam: .1 + k * .06, vida: .4 }); if (rel > 4.5 && (A.hum || B.hum)) sac = Math.max(sac, .25); },
        meta(p, k) {
          S.meta(p.hum); ch.emite(p.x, 1.2, ZG, { n: 30, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 3.6, arriba: 5, tam: .13, vida: 1.6, g: 6, plano: true, rx: 1.5 });
          for (const sx of [-1, 1]) ch.emite(sx * (MA + .45), 5, ZG, { n: 18, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.5, arriba: 6, tam: .13, vida: 2.2, g: 5, plano: true, dx: -sx * 2 });
          saltaOsos(ZG, 8);
          if (k === 1 && !uno) { cartel('¡' + p.j.n + ' llegó primero!', T_CIERRE + ' segundos para los demás', '', 2200); sac = Math.max(sac, .4); son.notas([523, 659, 784, 1047, 1319], .09, 'triangle', .14); }
          else if (conDom && p.hum && !uno) ui.aviso('¡' + p.j.n + ' llegó ' + k + '.º!', p.j.col, 1400);
          else if (uno && conDom) ui.aviso('¡' + p.j.n + ' llegó a la meta! (' + Math.min(k, META_N) + ' de ' + META_N + ')', p.j.col, 1500);
        },
        aplasta(d, ok) {
          if (!ok) { S.nada(); if (conDom && M.p.hum) ui.aviso('Esa puerta ya no se puede', M.p.j.col, 900); MANO.sq = 1; return; }
          S.aplasta(); sac = Math.max(sac, .3); estrella(d, M.p.i, true); ch.emite(d.x, DH + .4, d.f.z + .3, { n: 16, col: [M.p.j.col, '#ffffff'], vel: 3, arriba: 2.5, tam: .13, vida: .55 });
        },
        manoMueve() { if (nSon++ < 3 && M.p.hum) S.tic(880); },
        filaMano() {},
        remate(g) {
          if (cartelE) { cartelE.remove(); cartelE = null; }
          if (uno) cartel(ganaCorr ? '¡Llegaron!' : '¡Se acabó el tiempo!', ganaCorr ? 'Ganan los corredores' : 'Gana ' + M.p.j.n + ', el Confitero', 'pt-blanco', 2400);
          else cartel('¡Fin!', null, 'pt-blanco', 1300);
          if (pill) pill.hidden = true;
          son.notas([523, 659, 784, 1047], .1, 'triangle', .13); tRemV = 0;
        },
        cierra() {
          ch.cierra(); texs.forEach(x => x.dispose()); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose());
          PANEL.forEach(q => q.im.dispose()); [trozos, estrellas, osos].forEach(im => im.dispose()); MINI.suelta(esc);
          if (conDom) { [hud, cartelE, pista].forEach(e => e && e.remove()); X.dom.classList.remove('pt-raiz'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!demo) {   // en la práctica y en el juego que sigue a la práctica, la tarjeta y la cuenta las acorta el marco
        const lone = uno ? P[solo] : null;
        X.ui.intro(uno
          ? { titulo: '¡A Puertazos!', regla: lone.j.n + ' es el Confitero: con su mano de gomita aplasta una puerta por fila y la vuelve falsa. Los otros tres corren: ganan si dos llegan a la meta antes de que se acabe el tiempo.', accion: 'embestir', pista: 'Las puertas rotas se quedan abiertas. Fíjate dónde está la mano antes de elegir puerta.', espera: 4200 }
          : { titulo: '¡A Puertazos!', regla: 'Corre por la Fábrica de Dulces y atraviesa las filas de puertas. Unas se rompen y otras son de gomita: ¡rebotas! Gana quien llega primero a la meta.', accion: 'embestir', pista: 'Las puertas rotas se quedan abiertas: el de adelante arriesga y los de atrás aprovechan. Cuanto más avanzas, menos puertas buenas hay.', espera: 4000 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; t = 0; acum = 0; V.arranca(); });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (cj) {
          // en 1 contra 3, lo que hace cada quien con los controles
          cj.querySelectorAll('.mn-ctrl').forEach((c, i) => { const p = P[i]; if (!p) return; const q = c.querySelectorAll('.mn-que'); if (q[0]) q[0].textContent = p.mano ? 'mover la mano' : 'correr'; if (q[1]) q[1].textContent = p.mano ? 'aplastar' : 'embestir'; });
          if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) cj.querySelectorAll('.mn-ctrl').forEach((c, i) => { const p = P[i], nd = c.querySelector('.mn-tac .mn-nota') || (c.classList.contains('mn-tac') ? c.querySelector('.mn-nota') : null); if (p && nd) nd.textContent = p.mano ? 'Con el dedo: arrastra a los lados para mover la mano; toca el botón para aplastar' : 'Con el dedo: arrastra para correr; toca el botón para embestir'; });
        }
        if (rg) {
          const ley = MINI.el('div', 'pt-ley'); rg.after(ley);
          (uno ? [['mano', 'La mano', 'aplasta una puerta y la vuelve falsa'], ['rompe', 'Puerta buena', 'se rompe y queda abierta'], ['reloj', 'El tiempo', 'que lleguen dos antes del final']]
            : [['rompe', 'Puerta buena', 'se rompe y queda abierta'], ['rebota', 'Puerta falsa', '¡boing! te manda para atrás'], ['embiste', 'Embestida', 'más rápido, pero rebotas más fuerte']])
            .forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, R, M, CINTAS, NIV, NIVM, get ZG() { return ZG; }, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get ganaCorr() { return ganaCorr; }, get formato() { return fmt; },
        get pausa() { return pausa; }, set pausa(v) { pausa = !!v; }, salta(s) { t = s; },
        auto(i, niv = 3) { P[i].auto = true; P[i].niv = niv; }
      }
    };
  }
})();
