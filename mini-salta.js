'use strict';
/* Minijuego "Salta la Barra".
   Una feria de pueblo en El Valle, de noche. En medio de una alberca de pelotas hay una plataforma redonda y, en el centro,
   un poste que hace girar una barra acolchada a ras del piso: hay que saltarla cada vez que pasa. Si te pega sales volando,
   y si caes a las pelotas quedas fuera. Gana el último que queda arriba (el orden es al revés de como fueron cayendo).
   Para que suba la tensión: la barra acelera, a veces cambia de sentido (avisa con una bocina y un destello), a los 18 s sale
   una segunda barra a la altura de la cabeza (esa no se salta: si saltas cuando pasa, te pega) y después se caen pedazos de la orilla.
   Dónde pararse importa: cerca del poste la barra va lenta y tarda en pasar por debajo de ti (hay que saltar más justo), pero un golpe
   casi no te mueve; en la orilla pasa volando (es fácil saltarla), pero si te pega te manda a las pelotas.
   Controles: la palanca o las flechas te mueven por la plataforma; un solo botón: saltar. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const R0 = 5.6, R1 = 3.9, R2 = 2.45, RH = 1.15;        // orilla de la plataforma, donde empieza el aro de afuera, el de en medio y la base del poste
  const NA = 10, NB = 8, SAa = TAU / NA, SBa = TAU / NB, OFB = SBa / 2;   // pedazos de cada aro (los de en medio van corridos medio pedazo)
  const RP = .34, RPB = .21;                            // radio de un jugador (para chocar con otros) y de sus pies (para la barra)
  const YB = .34, RB = .19, YA = 2.4, HB = 1.64;        // barra baja: altura y grosor; barra alta: altura; hasta dónde le pega la alta a un muñeco (medido desde los pies)
  const LB = R0 + .65;                                  // largo de las barras desde el centro
  const VEL = 4.1, AG = 15, AA = 5, AAH = 2.4;          // caminar: velocidad y qué tan pronto se alcanza (en el piso y en el aire); lo poco que te puedes mover si vas volando por un golpe
  const VJ = 8.4, GS = 25, GB = 30, GH = 21, VCAE = 16; // salto: impulso, gravedad al subir y al bajar; gravedad cuando vas volando por un golpe; tope de caída
  const BUF = .13, COY = .08, PAUSA = .06;              // salto adelantado, salto en la orilla y descanso al aterrizar
  const KB0 = 1.8, KB1 = .4, KBY = 5.2, INV = .75, ATUR = .34, EMP = .9;   // golpe: empuje base, empuje según qué tan rápido va la barra donde estás, brinco del golpe, segundos sin que te vuelva a pegar, tropiezo al caer; empujoncito entre jugadores
  // vueltas de la barra (radianes por segundo) y cuándo sube cada vez; desde el final (TFIN) sube cada DFIN segundos
  const VBAR = [1.5, 1.85, 2.2, 2.55, 2.9, 3.25, 3.6, 3.95, 4.3, 4.65, 5, 5.35, 5.7], TVB = [12, 21, 30, 38], DFIN = 2.1;
  const AV = 1.15, GIRO = .45, AVO = 1.5, TALTA = 16, TFIN = 44, AFIN = 1.8, BAJA2 = 1;   // aviso antes de cambiar de sentido; lo que tarda en dar la vuelta; aviso antes de que se caiga un pedazo; cuándo sale la barra alta; cuándo baja la barra alta al piso (el final), con cuánto aviso y en cuánto tiempo
  const PASO = 1 / 120, FUERA = -.45, YPIS = -1.45, FS = 1;   // abajo de FUERA ya no te salvas; YPIS = la superficie de las pelotas
  // el salto, visto desde la barra: cuándo los pies pasan por encima de ella (TA a TB) y cuánto dura todo el salto
  const HC = YB + RB + .02, TUP = VJ / GS, APEX = VJ * VJ / (2 * GS);
  const TA = (VJ - Math.sqrt(VJ * VJ - 2 * GS * HC)) / GS, TB = TUP + Math.sqrt(2 * (APEX - HC) / GB), TAIRE = TUP + Math.sqrt(2 * APEX / GB), TMED = (TA + TB) / 2;
  const md = a => ((a % TAU) + TAU) % TAU;
  const secA = f => Math.floor(md(f) / SAa) % NA, secB = f => Math.floor(md(f - OFB) / SBa) % NB;
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.732;
  // Máquinas: fácil, normal y difícil.
  //   reac = lo que tardan en darse cuenta de un cambio · sig = qué tan chueco calculan el salto · mal = a veces saltan muy antes o muy tarde
  //   atento = oyen la bocina del cambio de sentido · alta = confunden la barra alta con la baja y la saltan · loco = saltos porque sí
  //   ojo = ven que se va a caer un pedazo · r = dónde les gusta pararse · mov = cada cuánto se cambian de lugar · giro = qué tanto se mueven alrededor
  //   evita = se apartan de los demás · aire = cuando vuelan por un golpe, jalan hacia el centro
  //   pres = cuánto se equivocan según qué tan rápido va la barra (una por cada subida de velocidad): las fáciles casi no fallan con la barra lenta
  //          y se ponen nerviosas cuando acelera, así la partida no se acaba antes de tiempo (antes una partida de fáciles duraba 38 s, y de dos, 28 s)
  const NIV = [
    { reac: .34, sig: .06, mal: .05, atento: .2, alta: .045, loco: .05, planta: .75, ojo: .8, r: [2.6, 4.5], mov: [1.1, 2.2], giro: 2.6, evita: 0, aire: .3, pres: [.45, .6, .8, 1.05, 1.4, 2, 2.6, 3.2] },
    { reac: .24, sig: .045, mal: .03, atento: .5, alta: .035, loco: 0, planta: .9, ojo: .85, r: [2.3, 4.4], mov: [1.5, 2.4], giro: 1.8, evita: .6, aire: .55, pres: [.4, .5, .6, .75, .95, 1.25, 1.6, 1.9] },
    { reac: .16, sig: .03, mal: .012, atento: .85, alta: .012, loco: 0, planta: 1, ojo: 1, r: [2.2, 3.6], mov: [1.8, 2.6], giro: 1.4, evita: 1, aire: 1, pres: [.75, .8, .9, 1, 1.1, 1.25, 1.45, 1.7] }
  ];

  const SVG = {
    baja: '<svg viewBox="0 0 48 40"><rect x="2" y="27" width="44" height="10" rx="5" fill="#ff5a4f"/><rect x="11" y="27" width="7" height="10" fill="#ffd23f"/><rect x="25" y="27" width="7" height="10" fill="#3b9cf2"/><rect x="38" y="27" width="5" height="10" fill="#39c06f"/><path d="M24 21V5m-7.5 7.5L24 5l7.5 7.5" fill="none" stroke="#43342c" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    alta: '<svg viewBox="0 0 48 40"><rect x="2" y="3" width="44" height="10" rx="5" fill="#8a5cf0"/><rect x="12" y="3" width="7" height="10" fill="#fff"/><rect x="27" y="3" width="7" height="10" fill="#fff"/><circle cx="24" cy="27" r="10" fill="#fff" stroke="#e2412f" stroke-width="3.6"/><path d="M24 33V21m-4.5 4.5L24 21l4.5 4.5" fill="none" stroke="#43342c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M17 20l14 14" stroke="#e2412f" stroke-width="3.6" stroke-linecap="round"/></svg>',
    giro: '<svg viewBox="0 0 48 40"><path d="M10 19a14 14 0 0 1 24-9.5" fill="none" stroke="#ff8a2e" stroke-width="4.4" stroke-linecap="round"/><path d="M36 3.5v7.5h-7.5" fill="none" stroke="#ff8a2e" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M38 21a14 14 0 0 1-24 9.5" fill="none" stroke="#3b9cf2" stroke-width="4.4" stroke-linecap="round"/><path d="M12 36.5V29h7.5" fill="none" stroke="#3b9cf2" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    orilla: '<svg viewBox="0 0 48 40"><path d="M3 33A21 21 0 0 1 45 33H35A11 11 0 0 0 13 33Z" fill="#ff5a4f" stroke="#a8281e" stroke-width="2.4" stroke-linejoin="round"/><path d="M22 13l3 6-4 4 3 6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M33 17l-2 5 3 3" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    flecha: '<svg viewBox="0 0 24 24"><path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M19.6 3.2v5.2h-5.2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const CSS = `
.sa-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 9px; animation: sa-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.sa-lado { display: flex; gap: 9px; }
.sa-j { position: relative; display: flex; align-items: center; gap: 7px; background: var(--pan); border-radius: 99px; padding: 7px 15px 7px 10px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(20, 10, 50, .35); transition: opacity .35s, filter .35s, transform .35s; }
.sa-j > b { font-size: 16.5px; white-space: nowrap; max-width: 96px; overflow: hidden; text-overflow: ellipsis; }
.sa-pto { flex: none; display: block; width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.sa-lug { font: 600 16px Fredoka, Nunito, sans-serif; color: var(--dim); }
.sa-lug:empty { display: none; }
.sa-j.sa-out { opacity: .62; filter: grayscale(.9); transform: scale(.93); }
.sa-j.sa-out .sa-pto { background: #b9aca2; }
.sa-j.sa-pega { animation: sa-tiembla .45s; }
.sa-giro { display: flex; align-items: center; gap: 8px; background: #2a2150; color: #fff; border-radius: 99px; padding: 6px 14px 6px 8px; box-shadow: 0 3px 0 #15102e, 0 8px 18px rgba(10, 5, 30, .4); }
.sa-giro svg { display: block; width: 28px; height: 28px; color: #ffd23f; }
.sa-pips { display: grid; grid-template-columns: repeat(10, 6px); gap: 3px; }
.sa-pips i { display: block; width: 6px; height: 12px; border-radius: 3px; background: rgba(255, 255, 255, .22); transition: background .3s, transform .3s; }
.sa-pips i.sa-on { background: #ffd23f; }
.sa-pips i.sa-on:nth-child(n+5) { background: #ff9a3c; }
.sa-pips i.sa-on:nth-child(n+8) { background: #ff5a4f; }
.sa-giro.sa-alerta { background: #ff5a4f; box-shadow: 0 3px 0 #a8281e, 0 8px 22px rgba(255, 70, 60, .55); animation: sa-late .25s ease-in-out infinite; }
.sa-giro.sa-alerta svg { color: #fff; }
.sa-flash { position: absolute; inset: 0; opacity: 0; box-shadow: inset 0 0 120px 34px var(--c, rgba(255, 140, 40, .75)); transition: opacity .12s; }
.sa-flash.sa-on { animation: sa-destello .3s ease-in-out 4; }
.sa-cartel { position: absolute; left: 50%; top: 31%; transform: translate(-50%, -50%); text-align: center; white-space: nowrap; animation: sa-cartel 2.5s both; }
.sa-cartel b { display: block; font: 600 clamp(40px, 10.5vh, 100px)/1 Fredoka, Nunito, sans-serif; color: var(--c, #ffd23f); -webkit-text-stroke: 10px #2a2150; paint-order: stroke fill; text-shadow: 0 8px 0 rgba(20, 10, 50, .35); }
.sa-cartel span { display: inline-block; margin-top: 10px; font: 600 clamp(18px, 4.2vh, 30px)/1 Fredoka, Nunito, sans-serif; color: #fff; background: #2a2150; border-radius: 99px; padding: 7px 18px 9px; box-shadow: 0 4px 0 #15102e; }
.sa-ley { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 620px; }
.sa-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px 8px; box-shadow: 0 3px 0 var(--borde); }
.sa-ley svg { display: block; width: 46px; height: 38px; }
.sa-ley b { font-size: 15.5px; line-height: 1.15; }
.sa-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.sa-raiz .mn-aviso { top: max(78px, calc(env(safe-area-inset-top, 0px) + 68px)); }
@keyframes sa-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes sa-late { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); } }
@keyframes sa-tiembla { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-4px) rotate(-3deg); } 60% { transform: translateX(4px) rotate(3deg); } }
@keyframes sa-destello { 0%, 100% { opacity: 0; } 50% { opacity: 1; } }
/* el cartel aparece grande al centro y, al ratito, se achica y sube para no tapar a los jugadores */
@keyframes sa-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); animation-timing-function: cubic-bezier(.2, 1.4, .4, 1); } 12% { opacity: 1; transform: translate(-50%, -50%) scale(1.08) rotate(2deg); } 20% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 38% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); animation-timing-function: cubic-bezier(.5, 0, .3, 1); } 52% { opacity: 1; transform: translate(-50%, calc(-50% - var(--sube, 17vh))) scale(.58) rotate(0deg); } 88% { opacity: 1; transform: translate(-50%, calc(-50% - var(--sube, 17vh))) scale(.58); } 100% { opacity: 0; transform: translate(-50%, calc(-50% - var(--sube, 17vh) - 12px)) scale(.55); } }
@media (max-width: 900px) { .sa-hud:not(.sa-pocos) .sa-j > b { display: none; } .sa-hud:not(.sa-pocos) .sa-j { padding-right: 11px; } .sa-hud, .sa-lado { gap: 6px; } }
@media (max-height: 520px) { .sa-hud { top: max(6px, env(safe-area-inset-top, 0px)); } .sa-j { padding: 5px 11px 5px 8px; } .sa-j > b { font-size: 14px; } .sa-pto { width: 15px; height: 15px; } .sa-giro { padding: 4px 11px 4px 6px; } .sa-giro svg { width: 23px; height: 23px; } .sa-pips i { height: 10px; width: 5px; } .sa-pips { grid-template-columns: repeat(10, 5px); gap: 2px; }
  .sa-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .sa-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .sa-ley svg { width: 32px; height: 27px; grid-row: 1 / 3; } .sa-ley b { font-size: 13.5px; } .sa-ley span { font-size: 11.5px; } .sa-raiz .mn-aviso { top: 54px; } .sa-cartel { top: 36%; --sube: 17vh; } .sa-cartel b { font-size: clamp(32px, 9.5vh, 60px); -webkit-text-stroke-width: 8px; } .sa-cartel span { margin-top: 5px; font-size: 16px; padding: 5px 14px 7px; } }
@media (max-aspect-ratio: 5/4) { .sa-hud { flex-wrap: wrap; justify-content: center; width: calc(100% - 16px); row-gap: 7px; } .sa-giro { order: -1; margin: 0 30%; } .sa-lado { flex: 1 1 40%; justify-content: center; } .sa-lado:first-child { order: 1; justify-content: flex-end; } .sa-lado:last-child { order: 2; justify-content: flex-start; } .sa-ley { grid-template-columns: repeat(2, 1fr); } .sa-raiz .mn-aviso { top: 118px; } }
@media (prefers-reduced-motion: reduce) { .sa-hud, .sa-giro.sa-alerta, .sa-flash.sa-on { animation: none; } }
`;
  let hoja = null, usos = 0;   // la hoja de estilos es una sola aunque se abra el juego varias veces

  MINI.registra({ id: 'salta', n: 'Salta la Barra', d: 'Una barra gira a ras del piso cada vez más rápido: sáltala a tiempo y sé el último que queda en la plataforma.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(38, 16 / 9, .5, 1200);

    /* ---------- la plataforma: un disco firme en medio, un aro de en medio y uno de afuera, cada uno en pedazos que se pueden caer ---------- */
    const SA = new Uint8Array(NA), SB = new Uint8Array(NB), tSA = new Float32Array(NA), tSB = new Float32Array(NB);   // 0 entero, 1 avisando, 2 ya se cayó
    // ¿hay piso debajo de este punto?
    function soporte(x, z) {
      const r = Math.hypot(x, z); if (r <= R2 + .08) return true;
      const f = Math.atan2(z, x); if (SB[secB(f)] === 2) return false; if (r <= R1 + .08) return true;
      return r <= R0 + .1 && SA[secA(f)] !== 2;
    }
    // hasta dónde llega el piso en el ángulo f
    const borde = f => SB[secB(f)] === 2 ? R2 : SA[secA(f)] === 2 ? R1 : R0;

    /* ---------- la barra ---------- */
    // th = ángulo de la barra baja (la alta va enfrente, a media vuelta); w = qué tan rápido gira (con signo); sg = hacia dónde quiere girar
    // alta = cuánto ha salido la barra alta (0 a 1); baja2 = cuánto ha bajado al piso en el final (0 = arriba, 1 = a ras del piso)
    // con menos jugadores la partida se acaba con la primera caída: por eso la barra alta, la orilla y el final llegan un poco después (2 jugadores: 5 s; 3: 2.5 s)
    // en nivel fácil la barra gira un poco más lento y todo llega 3 s después (así las máquinas fáciles pueden equivocarse más sin que se acabe en 30 s)
    const LEN0 = X.nivel === 0 ? 3 : 0, ATR = (n <= 2 ? 5 : n === 3 ? 2.5 : 0) + LEN0, TV = TVB.map(v => v > 12 ? v + ATR : v + LEN0 * .5), VB = VBAR.map(v => v * (X.nivel === 0 ? .92 : 1));
    const B = { th: 0, w: 0, sg: Math.random() < .5 ? 1 : -1, nv: 0, tSig: 8 + Math.random() * 3, tAv: -1, tGiro: 0, alta: 0, sale: false, tAlta: TALTA + ATR + Math.random() * 1.5, para: 0, tFin: TFIN + ATR + Math.random() * 1.5, fin: 0, baja2: 0 };
    const y2 = () => { const k = B.baja2; return YA + (YB - YA) * k * k * (3 - 2 * k); };   // altura de la segunda barra
    const L2 = () => RH + (LB - RH) * B.alta;   // largo de la segunda barra (va saliendo del poste)
    const HW = 96, hw = new Float32Array(HW); let ihw = 0;   // lo que ha girado en el último rato (las máquinas ven los cambios con retraso)
    // la barra cambia de velocidad poco a poco; al arrancar, despacito (para que dé tiempo de ver por dónde viene); al cambiar de sentido, de golpe
    const acerca = (w, obj, h) => { const d = obj - w, a = t < 2.5 && Math.abs(w) < VB[0] ? .8 : Math.abs(d) > .9 ? 2 * VB[B.nv] / GIRO : 1.1; return w + clamp(d, -a * h, a * h); };

    /* ---------- jugadores: repartidos parejo alrededor del poste ---------- */
    // la primera persona empieza adelante (cerca de la cámara); sin personas, donde caiga
    const h0 = jug.findIndex(j => j.humano), a0 = h0 >= 0 ? PI / 2 - h0 / n * TAU + (Math.random() - .5) * .5 : Math.random() * TAU, r0 = 3.1;
    const P = jug.map((j, i) => {
      const a = a0 + i / n * TAU, x = Math.cos(a) * r0, z = Math.sin(a) * r0;
      return {
        j, i, x, z, y: 0, vx: 0, vz: 0, vy: 0, mira: Math.atan2(-x, -z), suelo: true, vivo: true, cae: false, vuela: false, tv: 0, atur: 0, inv: 0, buf: 0, coy: 0, lock: 0, tF: 0, golpes: 0, saltos: 0, salvado: 0,
        hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), ctl: { x: 0, z: 0, salta: false },
        ia: { tm: .3 + Math.random() * .6, tx: x, tz: z, ps: [false, false], te: [0, 0], sj: [0, 0], er: [0, 0], cf: [false, false], n0: [0, 0], vAv: -1, sabe: false, tSabe: 0, lag: .85 + Math.random() * .3, ojoA: new Float32Array(NA).fill(1e9), ojoB: new Float32Array(NB).fill(1e9), tLoco: 2 + Math.random() * 4 }
      };
    });
    B.th = a0 + PI / n;   // la barra empieza a medio camino entre dos jugadores

    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, lento = 1, apuro = false, rot = 0, nb = 0;
    let tCae = 24 + ATR + Math.random() * 2, aro2 = 0;   // cuándo se empieza a caer la orilla; 0 = el aro de afuera, 1 = el de en medio, 2 = ya no queda qué tirar
    const fin = new Promise(r => { finOk = r; }), fuera = [], bajas = [], Q = { te: 0, ts: 0 };

    /* ---------- la orilla que se cae ---------- */
    function orilla() {
      if (aro2 < 2 && t >= tCae) {
        const S = aro2 ? SB : SA, N = aro2 ? NB : NA; let k = -1, c = 0;
        for (let i = 0; i < N; i++) if (S[i] === 0 && Math.random() * ++c < 1) k = i;
        if (k < 0) { aro2++; tCae = t + 1.6; }
        else {
          S[k] = 1; (aro2 ? tSB : tSA)[k] = t; tCae = t + (aro2 ? 1.7 : 1.5) * (.85 + Math.random() * .3);
          for (const p of P) if (!p.hum) { const L = NIV[p.niv]; (aro2 ? p.ia.ojoB : p.ia.ojoA)[k] = Math.random() < L.ojo ? t + L.reac + Math.random() * .45 : t + AVO; }
          if (V) V.agrieta(aro2, k, c === N || (aro2 === 1 && c === NB));
        }
      }
      for (let k = 0; k < NA; k++) if (SA[k] === 1 && t - tSA[k] >= AVO) { SA[k] = 2; if (V) V.derrumba(0, k); }
      for (let k = 0; k < NB; k++) if (SB[k] === 1 && t - tSB[k] >= AVO) { SB[k] = 2; if (V) V.derrumba(1, k); }
    }

    /* ---------- lo que va pasando: más velocidad, cambios de sentido, la barra alta ---------- */
    function eventos() {
      // más rápido: primero a tiempos fijos y, en el final, cada DFIN segundos (hasta que ya no se puede seguir el ritmo)
      const tv2 = B.nv < TV.length ? TV[B.nv] : B.fin ? B.tFin + 1.5 + (B.nv - TV.length) * DFIN : 1e9;
      if (B.nv < VBAR.length - 1 && t >= tv2) { B.nv++; if (V) V.rapido(B.nv); }
      if (B.tAv < 0 && t >= B.tSig) {
        if (Math.abs(t - B.tAlta) < 2.2) B.tSig = B.tAlta + 2.6;   // que no coincida con la salida de la barra alta
        else if (t > B.tFin - AFIN - 2 && t < B.tFin + BAJA2 + 1.2) B.tSig = B.tFin + BAJA2 + 1.4;   // ni con el final
        else { B.tAv = t; B.tGiro = t + AV; if (V) V.avisaGiro(); }
      } else if (B.tAv >= 0 && t >= B.tGiro) { B.sg = -B.sg; B.tAv = -1; B.tSig = t + (B.fin ? 3.4 + Math.random() * 2.6 : 4.4 + Math.random() * 3.6 - Math.min(1.4, t / 30)); if (V) V.gira(); }
      if (!B.sale && t >= B.tAlta) { B.sale = true; if (V) V.alta(); }
      // el final: la barra alta baja al piso y hay que saltar las dos
      if (!B.fin && t >= B.tFin - AFIN) { B.fin = 1; if (V) V.final(); }
      if (B.fin && t >= B.tFin) B.baja2 = Math.min(1, (t - B.tFin) / BAJA2);
      orilla();
    }

    /* ---------- máquinas ---------- */
    // Cuándo entra y cuándo sale la barra (el brazo que va desfasado `off`, de largo L) del lugar donde está p: deja Q.te y Q.ts, en segundos desde ahora.
    // w = la velocidad que se cree que lleva; si `sabe` que viene un cambio de sentido, lo toma en cuenta. Devuelve false si no llega antes de H segundos.
    function llega(p, off, w, sabe, H, L) {
      const r = Math.hypot(p.x, p.z); if (r < .05 || r > L + RPB) return false;
      const f = Math.atan2(p.z, p.x), al = Math.asin(Math.min(1, (RB + RPB) / r));
      const arranca = t < 2.6 && Math.abs(B.w) < VB[0] - .01;   // al arrancar va acelerando: se calcula a pasitos
      if (!arranca && (!sabe || B.tAv < 0)) {
        const aw = Math.abs(w); if (aw < .1) return false;
        const d = w > 0 ? md(f - B.th - off) : md(B.th + off - f);   // lo que le falta girar a la barra para llegar
        if (d >= TAU - al) { Q.te = 0; Q.ts = (al - (TAU - d)) / aw; }
        else if (d <= al) { Q.te = 0; Q.ts = (d + al) / aw; }
        else { Q.te = (d - al) / aw; Q.ts = (d + al) / aw; }
        return Q.te < H;
      }
      // sabe que va a cambiar de sentido: adelanta la barra a pasitos con lo que va a pasar
      let th = B.th + off, ww = B.w, s = B.sg, dentro = Math.abs(angdif(f, th)) < al; const dt = 1 / 60; Q.te = dentro ? 0 : -1;
      for (let k = 1; k * dt < H + .7; k++) {
        if (B.tAv >= 0 && t + k * dt >= B.tGiro && s === B.sg) s = -B.sg;
        ww = acerca(ww, s * VB[B.nv], dt); th += ww * dt;
        const ad = Math.abs(angdif(f, th)) < al;
        if (ad && !dentro) { Q.te = k * dt; dentro = true; if (Q.te > H) return false; }
        else if (!ad && dentro) { Q.ts = k * dt; return Q.te >= 0; }
      }
      return false;
    }
    // hasta dónde se atreve a pararse una máquina en el ángulo f (según lo que ha visto del piso)
    function rSeguro(p, f) {
      const ia = p.ia, a = secA(f), b = secB(f);
      if (SB[b] === 2 || (SB[b] === 1 && t >= ia.ojoB[b])) return R2 - .45;
      return SA[a] === 2 || (SA[a] === 1 && t >= ia.ojoA[a]) ? R1 - .5 : R0 - .6;
    }
    function meta(p, L) {
      const ia = p.ia, f0 = Math.atan2(p.z, p.x); let mejor = -1e9;
      for (let k = 0; k < 6; k++) {
        const f = f0 + (Math.random() - .5) * L.giro, rs = rSeguro(p, f), r = clamp(L.r[0] + Math.random() * (L.r[1] - L.r[0]), RH + RP + .2, Math.max(RH + RP + .2, rs));
        const x = Math.cos(f) * r, z = Math.sin(f) * r; let s = -Math.hypot(x - p.x, z - p.z) * .15 + Math.random() * (1.2 - L.evita);
        if (L.evita) for (const q of P) if (q !== p && q.vivo && !q.cae) { const dq = Math.hypot(q.x - x, q.z - z); s -= L.evita * 1.6 / (.3 + dq * dq); }
        if (s > mejor) { mejor = s; ia.tx = x; ia.tz = z; }
      }
      ia.tm = L.mov[0] + Math.random() * L.mov[1];
    }
    function moverse(p, h, L) {
      const ia = p.ia, c = p.ctl;
      if (p.vuela) { const r = Math.hypot(p.x, p.z) || 1; c.x = -p.x / r * L.aire; c.z = -p.z / r * L.aire; return; }   // volando por un golpe: las listas jalan hacia el centro
      ia.tm -= h;
      const rA = Math.hypot(p.x, p.z), fA = Math.atan2(p.z, p.x), rs = rSeguro(p, fA);
      if (rA > rs + .25) { const rr = Math.max(RH + RP + .2, rs - .3); ia.tx = Math.cos(fA) * rr; ia.tz = Math.sin(fA) * rr; ia.tm = .4; }   // está parado en algo que se va a caer: ¡hacia adentro!
      else if (ia.tm <= 0 || Math.hypot(ia.tx, ia.tz) > rSeguro(p, Math.atan2(ia.tz, ia.tx)) + .2) meta(p, L);
      const dx = ia.tx - p.x, dz = ia.tz - p.z, d = Math.hypot(dx, dz);
      if (d < .2) c.x = c.z = 0; else { const k = Math.min(1, d / .6) / d; c.x = dx * k; c.z = dz * k; }
    }
    // ¿le pegaría la segunda barra (si va alta o bajando) si salta ahora? Mientras sube, el muñeco está por encima de ~.57 entre los .07 y los .57 s del salto.
    function altaEstorba(p, L, wC, sabe) {
      if (B.alta < .3 || B.baja2 >= 1 || Math.random() < L.alta * .5) return false;
      return llega(p, PI, wC, sabe, TAIRE, L2()) && Q.te < (B.baja2 > 0 ? TAIRE : .58) && Q.ts > .06;
    }
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl, L = NIV[p.niv];
      if (B.tAv >= 0 && ia.vAv !== B.tAv) { ia.vAv = B.tAv; ia.sabe = Math.random() < L.atento; ia.tSabe = B.tAv + L.reac * (.6 + Math.random() * .8); }   // ¿oyó la bocina?
      const sabe = ia.sabe && B.tAv >= 0 && t >= ia.tSabe;
      const wl = hw[(ihw - Math.round(L.reac * ia.lag / PASO) + HW * 4) % HW], wC = wl * B.w > 0 ? B.w : wl;   // si cambió de sentido, tarda un ratito en darse cuenta
      moverse(p, h, L);
      if (p.vuela || p.atur > 0) return;
      if (!p.suelo && Math.random() < L.planta) c.x = c.z = 0;
      // en los primeros segundos casi no se equivocan (nadie se cae en la primera vuelta); y si ya solo quedan dos antes del final, se cuidan más
      let vv = 0; for (const q of P) if (q.vivo && !q.cae) vv++;
      const cal = (t < 14 ? .3 + t / 20 : 1) * L.pres[Math.min(B.nv, L.pres.length - 1)] * (vv <= 2 && !B.fin ? .6 : 1);
      const sig = L.sig * (.7 + .1 * Math.abs(B.w)) * (B.baja2 >= 1 ? 1.3 : 1) * cal;
      // cada barra: si va a ras del piso, saltar para que pase justo a la mitad del salto; si va alta, no saltar (a veces la confunden y saltan)
      for (let b = 0; b < 2; b++) {
        if (b && B.alta < .5) { ia.ps[1] = false; continue; }
        if (!llega(p, b ? PI : 0, wC, sabe, Math.min(1.25, PI / Math.max(.5, Math.abs(wC))), b ? L2() : LB)) { ia.ps[b] = false; continue; }
        const baja = !b || B.baja2 >= 1, tj = (Q.te + Q.ts) / 2 - TMED, te = Q.te, ts = Q.ts;
        if (!ia.ps[b] || te > ia.te[b] + .25) {   // una pasada nueva
          ia.ps[b] = true; ia.sj[b] = 0; ia.planta = Math.random() < L.planta; ia.cf[b] = !baja && B.baja2 <= 0 && Math.random() < L.alta * (t < B.tAlta + 8 ? 1.6 : .7) * Math.min(1, cal);   // al principio la barra alta confunde más
          ia.er[b] = gauss() * sig + (Math.random() < L.mal * cal ? (Math.random() < .5 ? -1 : 1) * (.16 + Math.random() * .16) : 0);
        }
        ia.te[b] = te;
        if ((baja || ia.cf[b]) && te < .8 && ia.planta) c.x = c.z = 0;   // se planta antes de saltar (si se mueve de lado, la barra le llega antes o después)
        if ((!baja && !ia.cf[b]) || ts < .05 || te > .7 || tj + ia.er[b] > 0) continue;
        if (ia.sj[b] === 0) { ia.sj[b] = baja && altaEstorba(p, L, wC, sabe) ? 2 : 1; ia.n0[b] = p.saltos; }
        if (ia.sj[b] === 1 && p.saltos === ia.n0[b]) c.salta = true;   // lo sigue intentando hasta que salta (si estaba en el aire, salta al caer)
      }
      if (L.loco) { ia.tLoco -= h; if (ia.tLoco <= 0) { ia.tLoco = (.5 + Math.random()) / L.loco; if (p.suelo && !llega(p, 0, B.w, false, 1.3, LB) && !(B.alta > .3 && llega(p, PI, B.w, false, 1, L2()))) c.salta = true; } }   // saltitos de nervios (cuando no viene nada)
    }
    // en la presentación todos saltan bien, para que se vea de qué se trata
    function muestra(p) { if (p.suelo && p.lock <= 0 && llega(p, 0, B.w, false, .6, LB) && (Q.te + Q.ts) / 2 - TMED <= 0) brinca(p); }

    /* ---------- moverse, saltar y caer ---------- */
    function brinca(p) { p.suelo = false; p.vy = VJ; p.buf = 0; p.coy = 0; p.saltos++; if (V) V.salta(p); }
    function aterriza(p) {
      const fuerte = p.vuela; p.y = 0; p.vy = 0; p.suelo = true; p.coy = 0;
      if (fuerte) { p.vuela = false; p.atur = ATUR; p.salvado++; p.tAt = t; } else p.lock = PAUSA;
      if (V) V.aterriza(p, fuerte);
    }
    function mueve(p, h, jg) {
      const c = p.ctl;
      if (p.cae) {   // se fue de la plataforma: ya nadie lo salva
        p.vy = Math.max(-VCAE, p.vy - GB * h); p.y += p.vy * h; p.x += p.vx * h; p.z += p.vz * h;
        const r = Math.hypot(p.x, p.z);
        if (p.y < -.02 && r > .01 && soporte(p.x, p.z)) { const rr = borde(Math.atan2(p.z, p.x)) + RP; p.x *= rr / r; p.z *= rr / r; }   // que no atraviese la plataforma por debajo
        if (p.vivo && p.y < FUERA && jg) { p.vivo = false; p.tF = t; bajas[nb++] = p; }
        if (r > 11) { p.x *= 11 / r; p.z *= 11 / r; }   // la pared inflable de la alberca
        if (p.y < YPIS - .25) { p.y = YPIS - .25; p.vy = p.vx = p.vz = 0; }   // ya está en las pelotas
        return;
      }
      let ix = c.x, iz = c.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
      if (m > .25 && !p.vuela) p.mira = Math.atan2(ix, iz);
      if (p.inv > 0) p.inv -= h;
      if (p.vuela) { p.tv += h; if (p.tv > .14) { p.vx += ix * AAH * VEL * h; p.vz += iz * AAH * VEL * h; } }
      else if (p.atur > 0) { p.atur -= h; const f = Math.exp(-10 * h); p.vx *= f; p.vz *= f; }
      else { const a = 1 - Math.exp(-(p.suelo ? AG : AA) * h); p.vx += (ix * VEL - p.vx) * a; p.vz += (iz * VEL - p.vz) * a; }
      p.x += p.vx * h; p.z += p.vz * h;
      { const r = Math.hypot(p.x, p.z), rm = RH + RP;   // el poste
        if (r < rm) { if (r < 1e-4) { p.x = rm; p.z = 0; } else { p.x *= rm / r; p.z *= rm / r; const vr = (p.vx * p.x + p.vz * p.z) / rm; if (vr < 0) { p.vx -= vr * p.x / rm; p.vz -= vr * p.z / rm; } } } }
      if (c.salta) { c.salta = false; if (jg && !p.vuela) p.buf = BUF; } else if (p.buf > 0) p.buf -= h;
      if (p.lock > 0) p.lock -= h;
      if (p.suelo) {
        if (!jg) return;
        if (!soporte(p.x, p.z)) { p.suelo = false; p.coy = COY; p.vy = 0; return; }   // se salió caminando (o se cayó el pedazo donde estaba)
        if (p.buf > 0 && p.lock <= 0 && p.atur <= 0) brinca(p);
        return;
      }
      if (p.coy > 0) {   // un instante en la orilla: todavía puede saltar o volver
        p.coy -= h;
        if (soporte(p.x, p.z)) { p.suelo = true; p.coy = 0; return; }
        if (p.buf > 0 && p.atur <= 0) brinca(p); else if (p.coy > 0) return;
      }
      p.vy -= (p.vuela ? GH : p.vy > 0 ? GS : GB) * h; if (p.vy < -VCAE) p.vy = -VCAE;
      const y1 = p.y + p.vy * h;
      if (p.vy < 0 && y1 <= 0 && p.y >= 0) {
        if (soporte(p.x, p.z)) { aterriza(p); return; }
        p.motivo = p.vuela ? p.causa : t - (p.tAt || -9) < .8 ? 'resbala' : t - (p.tEmp || -9) < .8 ? 'empujon' : Math.hypot(p.x, p.z) < R0 - .05 ? 'derrumbe' : 'camina'; p.cae = true; p.vuela = false; if (V) V.cae(p);
      }
      p.y = y1;
    }

    /* ---------- la barra le pega a alguien ---------- */
    const toca = (th, L, r, f) => { const d = f - th, al = r * Math.cos(d); return al > 0 && al < L + RPB && Math.abs(r * Math.sin(d)) < RB + RPB; };
    function barra() {
      const La = L2(), ya = y2();
      for (let q = 0; q < n; q++) {
        const p = P[(q + rot) % n]; if (!p.vivo || p.cae || p.inv > 0) continue;
        const r = Math.hypot(p.x, p.z); if (r < .05) continue; const f = Math.atan2(p.z, p.x);
        if (p.y < YB + RB - .02 && toca(B.th, LB, r, f)) { golpe(p, 0, r, f); continue; }
        if (B.alta > .08 && p.y < ya + RB - .02 && p.y + HB > ya - RB && toca(B.th + PI, La, r, f)) golpe(p, ya > 1 ? 1 : 0, r, f);
      }
    }
    function golpe(p, alta, r, f) {
      const s = B.w >= 0 ? 1 : -1, cx = Math.cos(f), cz = Math.sin(f);
      let dx = -cz * s + cx * .72, dz = cx * s + cz * .72; const l = Math.hypot(dx, dz); dx /= l; dz /= l;   // hacia donde va la barra y un poco hacia afuera
      const v = KB0 + KB1 * Math.abs(B.w) * r;
      p.vx = dx * v; p.vz = dz * v; p.vy = alta ? Math.max(p.vy, 2.4) : KBY; p.suelo = false; p.vuela = true; p.tv = 0; p.inv = INV; p.coy = 0; p.buf = 0; p.atur = 0; p.golpes++; p.causa = alta ? 'alta' : B.baja2 >= 1 && Math.abs(angdif(B.th + PI, f)) < PI / 2 ? 'baja2' : 'baja';
      if (V) V.golpe(p, alta, v);
    }
    // choques entre jugadores: un empujoncito
    function choques() {
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], C = P[b]; if (!A.vivo || !C.vivo || A.cae || C.cae || Math.abs(A.y - C.y) > 1.1) continue;
        const dx = C.x - A.x, dz = C.z - A.z, d = Math.hypot(dx, dz); if (d >= RP * 2 || d < 1e-5) continue;
        const nx = dx / d, nz = dz / d, s = (RP * 2 - d) / 2;
        A.x -= nx * s; A.z -= nz * s; C.x += nx * s; C.z += nz * s;
        const vn = (C.vx - A.vx) * nx + (C.vz - A.vz) * nz;
        if (vn < 0) {
          const k = -vn * .8 + EMP; A.tEmp = C.tEmp = t; A.vx -= nx * k; A.vz -= nz * k; C.vx += nx * k; C.vz += nz * k;
          if (-vn > 2.5) { if (A.suelo && !A.vuela) A.atur = Math.max(A.atur, .12); if (C.suelo && !C.vuela) C.atur = Math.max(C.atur, .12); }
          if (-vn > 1.6 && V) V.choque(A, C, -vn);
        }
      }
    }

    /* ---------- un paso del juego ---------- */
    function paso(h) {
      const jg = fase === 'juego';
      if (jg) { t += h; eventos(); }
      // la barra: quieta en la presentación (se mece despacito), se acomoda en la cuenta y en el juego gira; al final se detiene
      if (jg) B.w = acerca(B.w, B.sg * VB[B.nv], h);
      else if (fase === 'intro') B.w += (B.sg * .8 - B.w) * Math.min(1, h * 2);
      else if (fase === 'cuenta') { const obj = md(B.para - B.th + PI) - PI; B.w += (clamp(obj * 2.2, -1.2, 1.2) - B.w) * Math.min(1, h * 4); }
      else { const a = 1.6 * h; B.w = Math.abs(B.w) <= a ? 0 : B.w - Math.sign(B.w) * a; }
      B.th += B.w * h; ihw = (ihw + 1) % HW; hw[ihw] = B.w;
      if (B.sale) B.alta = Math.min(1, B.alta + h / 1.3);
      if (fase === 'podio') B.alta = Math.max(0, B.alta - h * 2);
      rot = (rot + 1) % n; nb = 0;
      for (let q = 0; q < n; q++) {
        const p = P[(q + rot) % n]; if (!p.vivo && !(p.cae && p.y > YPIS - .25)) continue;   // los que ya cayeron siguen cayendo hasta las pelotas
        if (!jg) { p.ctl.x = p.ctl.z = 0; p.ctl.salta = false; if (fase === 'intro' && !p.cae) muestra(p); }
        else if ((!p.hum || p.auto) && !p.cae) piensa(p, h);
        mueve(p, h, jg);
      }
      if (jg) barra();
      choques();
      if (!jg) return;
      if (nb > 1) for (let a = 1; a < nb; a++) { const p = bajas[a]; let b = a - 1; while (b >= 0 && (bajas[b].y > p.y || (bajas[b].y === p.y && Math.random() < .5))) { bajas[b + 1] = bajas[b]; b--; } bajas[b + 1] = p; }   // si caen a la vez, sale primero quien iba más abajo
      for (let a = 0; a < nb; a++) { const p = bajas[a]; fuera.push(p); if (V) V.baja(p, n - fuera.length + 1); }
      let v = 0, u = null; for (let i = 0; i < n; i++) if (P[i].vivo) { v++; u = P[i]; }
      if (v <= 1) remata(u); else if (t > 100) remata(null);
    }
    function remata(g) {
      if (!g && fuera.length < n) {   // se acabó el tiempo (casi nunca pasa): gana quien menos golpes llevó y estaba más adentro
        const l = P.filter(p => p.vivo).sort((a, b) => b.golpes - a.golpes || Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z));
        g = l.pop(); for (const p of l) { p.vivo = false; p.tF = t; fuera.push(p); }
      }
      if (!g) g = fuera[fuera.length - 1];
      fase = 'remate'; tRem = 0; ganador = g; orden = [g.i, ...fuera.filter(p => p !== g).reverse().map(p => p.i)];
      if (pr) { hecho = true; finOk(orden); return; }
      lento = .3; V.gana(g);
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego') for (const p of P) if (p.hum && !p.auto && p.vivo && !p.cae) { const e = X.ent.leer(p.i); p.ctl.x = e.x; p.ctl.z = e.y; if (e.ap) p.ctl.salta = true; }
      const prisa = fase === 'juego' && !pr && !X.demo && P.some(p => p.hum) && !P.some(p => p.hum && p.vivo) ? 2.2 : 1;
      if (prisa > 1 && !apuro) { apuro = true; if (V) V.avisa('Avance rápido', '#6b7a8c', 1800, true); else X.ui.aviso('Avance rápido', '#6b7a8c', 1800); }
      acum += dt * lento * prisa; let k = 0; while (acum >= PASO && k++ < 24 && !hecho) { paso(PASO); acum -= PASO; }
      if (fase === 'remate' && !pr) {
        tRem += dt; if (tRem > 1.1) lento = Math.min(1, lento + dt * 2);
        if (tRem > 3.8 && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: (i, k) => k ? 'Aguantó ' + Math.max(1, Math.round(P[i].tF)) + ' s' : 'Quedó en pie' }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt, fase === 'juego' ? acum : 0);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, pon = ui.etiquetas(), ch = MINI.chispas(esc, 700), conDom = !X.demo, hayHum = P.some(p => p.hum);
      const ob = new T.Object3D(), col = new T.Color(), col2 = new T.Color(), v3 = new T.Vector3(), propios = [], tmp = [];
      const m1 = new T.Matrix4(), m2 = new T.Matrix4(), m3 = new T.Matrix4();
      let Wd = 1280, Hh = 720, sac = 0, sem = 20261208, pod = null, tConf = 0, nSon = 0, comp = 0, tComp = 0, tCohete = 0, flashE = null, cartelE = null, vGiro = 0, tCart = 0, pend = null, tEsp = 0, ult = null, tUlt = -9;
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
      // pinta franjas en una geometría según el ángulo alrededor del eje y (o según lo que diga f)
      function franjas(g, cols, k, f) {
        const p = g.attributes.position, cl = [], c = new T.Color(), cs = cols.map(x => new T.Color(x));
        for (let i = 0; i < p.count; i++) { const u = f ? f(p.getX(i), p.getY(i), p.getZ(i)) : md(Math.atan2(p.getZ(i), p.getX(i))) / TAU; c.copy(cs[((Math.floor(u * k) % cs.length) + cs.length) % cs.length]); cl.push(c.r, c.g, c.b); }
        g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); return g;
      }
      const mMate = new T.MeshLambertMaterial({ vertexColors: true });   // lo de lejos: mate y barato
      const mLiso = new T.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: '#2a2a2a' });
      const mJuguete = new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, envMapIntensity: .7 });   // plástico de juguete (sin barniz extra: la gráfica integrada lo agradece)
      const mLuz = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      propios.push(mMate, mLiso, mJuguete, mLuz);

      /* ---------- noche, cielo y luces ---------- */
      esc.background = new T.Color('#10153a'); esc.environment = X.env; esc.fog = new T.Fog('#2a2155', 60, 260);
      const domo = MINI.cielo('#050a24', '#3c2c6c', '#161230', 600); esc.add(domo);
      const hemi = new T.HemisphereLight('#a6b0ff', '#3a2a44', 1.05), sol = new T.DirectionalLight('#fff0dc', 2.75), contra = new T.DirectionalLight('#8a96ff', 1.1);
      sol.position.set(7, 22, 13); sol.target.position.set(0, -.5, 0); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0005; sol.shadow.normalBias = .035; sol.shadow.autoUpdate = false;
      { const sc = sol.shadow.camera; sc.left = -8.5; sc.right = 8.5; sc.top = 8.5; sc.bottom = -8.5; sc.near = 8; sc.far = 42; }
      contra.position.set(-9, 10, -18);
      esc.add(hemi, sol, sol.target, contra);
      // estrellas
      {
        const pos = [], cl = [], c = new T.Color();
        for (let i = 0; i < 420; i++) { const a = rs() * TAU, y = .08 + Math.pow(rs(), .7) * .92, r = Math.sqrt(1 - y * y) * 520; pos.push(Math.cos(a) * r, y * 520, Math.sin(a) * r); c.set(elige(['#ffffff', '#fff3cf', '#d6e0ff', '#ffe2f0'])).multiplyScalar(.55 + rs() * .45); cl.push(c.r, c.g, c.b); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
        const st = new T.Points(g, new T.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, toneMapped: false })); st.renderOrder = -9; st.frustumCulled = false; esc.add(st); domo.add(st); st.position.set(0, 0, 0);
      }

      /* ---------- focos: halos que brillan, todos en una sola malla por grupo (el brillo lo pinta la tarjeta gráfica) ---------- */
      const gHalo = new T.PlaneGeometry(2, 2); propios.push(gHalo);
      const uLuz = { t: { value: 0 }, alarma: { value: 0 } };
      const mHalo = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: uLuz,
        vertexShader: `attribute vec3 aCol; attribute vec2 aFase; uniform float t, alarma; varying vec2 vU; varying vec3 vC; varying float vK;
          void main(){ vU = position.xy; float s = length(instanceMatrix[0].xyz); vec4 mv = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * s;
            gl_Position = projectionMatrix * mv; float k = .62 + .38 * sin(t * aFase.y + aFase.x); float bl = step(0., sin(t * 26.));
            vC = mix(aCol, mix(vec3(1., .18, .12), vec3(1.), bl), alarma * step(.5, aFase.y * 0. + 1.) * step(9., aFase.y)); vK = mix(k, bl, alarma * step(9., aFase.y)); }`,
        fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vK;
          void main(){ float r = length(vU); if (r > 1.) discard; float a = pow(1. - r, 2.2); vec3 c = mix(vC, vec3(1., .98, .9), 1. - smoothstep(0., .32, r)); gl_FragColor = vec4(c * (.45 + .75 * vK) * a * 1.6, 1.); }`
      });
      propios.push(mHalo);
      // l = [[x, y, z, tamaño, color, fase, rapidez]]; rapidez 9 o más = parpadea con la alarma
      function halos(l, padre) {
        const im = new T.InstancedMesh(gHalo, mHalo, l.length), aC = new Float32Array(l.length * 3), aF = new Float32Array(l.length * 2);
        l.forEach((q, i) => { ob.position.set(q[0], q[1], q[2]); ob.rotation.set(0, 0, 0); ob.scale.setScalar(q[3]); ob.updateMatrix(); im.setMatrixAt(i, ob.matrix); col.set(q[4]); aC[i * 3] = col.r; aC[i * 3 + 1] = col.g; aC[i * 3 + 2] = col.b; aF[i * 2] = q[5]; aF[i * 2 + 1] = q[6]; });
        const g = gHalo.clone(); g.setAttribute('aCol', new T.InstancedBufferAttribute(aC, 3)); g.setAttribute('aFase', new T.InstancedBufferAttribute(aF, 2)); propios.push(g);
        im.geometry = g; im.frustumCulled = false; im.renderOrder = 4; (padre || esc).add(im); return im;
      }
      const FOCOS = ['#ff5a4f', '#ffd23f', '#3fd0ff', '#5ae37c', '#ff7ac0', '#ffffff', '#ff9a3c', '#b98bff'];

      /* ---------- el piso de la feria, los cerros y el Cristo a lo lejos ---------- */
      const fondo = new T.Group(), cerca = new T.Group(), luces = [];
      {
        const g = new T.Group();
        g.add(at(rt(pz(new T.CircleGeometry(300, 48), '#1d3330'), -PI / 2, 0, 0), 0, -1.97, 0));
        g.add(at(rt(pz(new T.RingGeometry(12.9, 18.5, 64), '#4b3a33'), -PI / 2, 0, 0), 0, -1.955, 0));
        for (let i = 0; i < 60; i++) { const a = rs() * TAU, r = ra(20, 34); g.add(at(elip(ra(.5, 1.1), ra(.3, .6), ra(.5, 1.1), elige(['#24463a', '#2b5242', '#1f3d34']), 8), Math.cos(a) * r, -1.95, Math.sin(a) * r)); }   // matas
        // cerros
        for (let i = 0; i < 14; i++) { const a = PI + .1 + (i + .5) / 14 * (PI - .2), r = ra(120, 170), s = ra(30, 52); g.add(at(elip(s * ra(1.3, 1.9), s * ra(.45, .75), s * ra(.9, 1.3), elige(['#1b2a48', '#22305a', '#1e2c4e', '#263763']), 14), Math.cos(a) * r, -10, Math.sin(a) * r)); }
        for (let i = 0; i < 6; i++) { const a = (i / 6) * PI + .2, r = ra(150, 190), s = ra(34, 50); g.add(at(elip(s * 1.7, s * .55, s, '#1b2848', 12), Math.cos(a) * r, -12, Math.sin(a) * r)); }
        // el cerro del Cristo, con su estatua iluminada
        const cx = -62, cz = -96; g.add(at(elip(46, 30, 36, '#203057', 16), cx, -12, cz));
        const est = G(at(cil(1.6, 2, 2.2, '#cfd3e6', 8), 0, 1.1, 0), at(cil(.9, 1.25, 6.2, '#f4f1ff', 10), 0, 5.2, 0), at(caja(7.6, .9, .9, '#f4f1ff'), 0, 7.6, 0), at(bola(.75, '#f4f1ff', 10), 0, 8.9, 0));
        est.position.set(cx + 4, 16.5, cz + 10); est.rotation.y = .5; est.traverse(m => { if (m.isMesh) m.userData.c = '#f6f3ff'; }); luces.push(est);
        luces.push(at(caja(.01, .01, .01, '#000000'), 0, -50, 0));
        fondo.add(g);
        // pueblito: lucecitas en las faldas de los cerros
        const pueblo = [];
        for (let i = 0; i < 46; i++) { const a = PI + .25 + rs() * (PI - .5), r = ra(95, 135); pueblo.push([Math.cos(a) * r, ra(-6, 5), Math.sin(a) * r, ra(.5, .9), elige(['#ffcf7a', '#ffe3a8', '#ffb15c', '#fff2cf']), rs() * 6, ra(.3, 1.2)]); }
        pueblo.push([cx + 4, 22.5, cz + 10, 9, '#cfd6ff', 0, .4]);   // el brillo del Cristo
        pueblo.push([-150, 150, -380, 40, '#fff3cf', 0, .2]);   // la luna, con su halo
        halos(pueblo);
        const luna = new T.Mesh(new T.SphereGeometry(13, 24, 16), new T.MeshBasicMaterial({ color: '#fff6d8', fog: false, toneMapped: false })); luna.position.set(-150, 150, -380); propios.push(luna.geometry, luna.material); esc.add(luna);
      }

      /* ---------- la alberca de pelotas ---------- */
      {
        const c = new T.Group();
        c.add(at(rt(pz(new T.CircleGeometry(12.2, 48), '#2d2660'), -PI / 2, 0, 0), 0, -1.9, 0));
        const t1 = pz(franjas(new T.TorusGeometry(12.15, .74, 12, 112).rotateX(-PI / 2), ['#ff5a4f', '#fff6ea', '#ffc93d', '#fff6ea', '#3f9be8', '#fff6ea', '#3fc27a', '#fff6ea'], 48), '#ffffff'); t1.position.y = -1.22; c.add(t1);
        const t2 = pz(franjas(new T.TorusGeometry(12.15, .42, 10, 112).rotateX(-PI / 2), ['#fff6ea', '#ff7ac0', '#fff6ea', '#ff9a3c', '#fff6ea', '#8a5cf0'], 48), '#ffffff'); t2.position.y = -.22; c.add(t2);
        // la columna que sostiene la plataforma, como carpa de circo
        c.add(at(pz(franjas(new T.CylinderGeometry(2.2, 2.45, 1.55, 32, 1, true), ['#ff5a4f', '#fff1dc'], 16), '#ffffff'), 0, -1.2, 0));
        cerca.add(c);
      }
      const NBOL = (() => { let k = 0; for (let x = -11.6; x <= 11.6; x += .58) for (let z = -11.6; z <= 11.6; z += .58) { const r = Math.hypot(x, z); if (r > 2.3 && r < 11.55) k++; } return k; })();
      const bx = new Float32Array(NBOL), by = new Float32Array(NBOL), bz = new Float32Array(NBOL);
      const gBol = new T.SphereGeometry(.3, 8, 6); propios.push(gBol);   // las pelotas: muchas y baratas (Phong, sin recibir sombra)
      const bolas = new T.InstancedMesh(gBol, new T.MeshPhongMaterial({ shininess: 70, specular: '#3a3a3a' }), NBOL); propios.push(bolas.material);
      {
        const cs = ['#ff4d4d', '#ffd23f', '#3b9cf2', '#39c06f', '#ff7ac0', '#ff9a3c', '#b07cf0', '#ffffff', '#3fd6d0']; let k = 0;
        for (let x = -11.6; x <= 11.6; x += .58) for (let z = -11.6; z <= 11.6; z += .58) {
          const r = Math.hypot(x, z); if (r <= 2.3 || r >= 11.55) continue;
          bx[k] = x + ra(-.13, .13); bz[k] = z + ra(-.13, .13); by[k] = YPIS - .12 + ra(-.07, .1);
          ob.position.set(bx[k], by[k], bz[k]); ob.rotation.set(0, 0, 0); ob.scale.setScalar(1); ob.updateMatrix(); bolas.setMatrixAt(k, ob.matrix); bolas.setColorAt(k, col.set(elige(cs))); k++;
        }
        bolas.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(bolas);
      }
      const agit = [];   // pelotas que brincan por un chapuzón: { k, t, dx, dz }
      function chapuzon(x, z, fuerza) {
        for (let k = 0; k < NBOL; k++) { const d = Math.hypot(bx[k] - x, bz[k] - z); if (d < 1.9 * fuerza) { let q = null; for (const a of agit) if (a.k === k) q = a; if (!q) { q = { k, t: 0, dx: 0, dz: 0, v: 0 }; agit.push(q); } q.t = 0; q.v = (1 - d / (1.9 * fuerza)) * 2.2 * fuerza + .3; q.dx = (bx[k] - x) / (d || 1); q.dz = (bz[k] - z) / (d || 1); } }
      }
      function pelotas(dt) {
        if (!agit.length) return;
        for (let i = agit.length - 1; i >= 0; i--) {
          const a = agit[i], k = a.k; a.t += dt; const u = a.t, ya = Math.max(0, a.v * u - 4.5 * u * u) + Math.sin(u * 9) * .06 * Math.exp(-u * 3), s = Math.min(.4, a.v * .25) * Math.min(1, u * 4) * Math.exp(-u * 1.5);
          ob.position.set(bx[k] + a.dx * s, by[k] + ya, bz[k] + a.dz * s); ob.rotation.set(u * 4, 0, u * 3); ob.scale.setScalar(1); ob.updateMatrix(); bolas.setMatrixAt(k, ob.matrix);
          if (u > 1.6) { ob.position.set(bx[k], by[k], bz[k]); ob.rotation.set(0, 0, 0); ob.updateMatrix(); bolas.setMatrixAt(k, ob.matrix); agit[i] = agit[agit.length - 1]; agit.pop(); }
        }
        bolas.instanceMatrix.needsUpdate = true;
      }

      /* ---------- la plataforma ---------- */
      // Un pedazo de aro de r0 a r1, centrado en el ángulo 0 y de ancho `an`, con las orillas redondeadas como juguete. La cara de arriba queda en y = 0.
      function pedazo(r0, r1, an, alto, bv, sep) {
        const s = new T.Shape(), k = Math.max(6, Math.round(an * r1 * 3)), ri = r0 + bv + sep, re = r1 - bv - sep, ge = (bv + sep) / re, gi = (bv + sep) / ri;
        for (let i = 0; i <= k; i++) { const a = -an / 2 + ge + (an - 2 * ge) * i / k; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * re, -Math.sin(a) * re); }
        for (let i = 0; i <= k; i++) { const a = an / 2 - gi - (an - 2 * gi) * i / k; s.lineTo(Math.cos(a) * ri, -Math.sin(a) * ri); }
        s.closePath();
        const e = new T.ExtrudeGeometry(s, { depth: alto, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 3 }); e.rotateX(-PI / 2); e.translate(0, -(alto + bv), 0);
        const g = KIT.weld(e); e.dispose();
        const nr = g.attributes.normal, cl = []; for (let i = 0; i < nr.count; i++) { const u = nr.getY(i) > .6 ? 1 : nr.getY(i) < -.6 ? .5 : .8; cl.push(u, u, u); }
        g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); propios.push(g); return g;
      }
      // el disco firme de en medio, con su estrella pintada
      {
        const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'), s = 512 / (2 * R2);
        c.translate(256, 256); c.scale(s, s);
        c.fillStyle = '#fff1dc'; c.beginPath(); c.arc(0, 0, R2, 0, TAU); c.fill();
        c.fillStyle = '#7b6cf6'; c.beginPath(); c.arc(0, 0, R2 - .16, 0, TAU); c.fill();
        for (let i = 0; i < 16; i++) { c.fillStyle = i & 1 ? '#6a5ae8' : '#ffd23f'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R2 - .5, i / 16 * TAU, (i + 1) / 16 * TAU); c.closePath(); c.fill(); }
        c.fillStyle = '#fff1dc'; c.beginPath(); c.arc(0, 0, RH + .3, 0, TAU); c.fill(); c.fillStyle = '#ff7ac0'; c.beginPath(); c.arc(0, 0, RH + .18, 0, TAU); c.fill();
        for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * TAU; c.fillStyle = i & 1 ? '#ffffff' : '#ff5a4f'; c.beginPath(); c.arc(Math.cos(a) * (R2 - .33), Math.sin(a) * (R2 - .33), .085, 0, TAU); c.fill(); }
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = Math.min(8, X.renderer.capabilities.getMaxAnisotropy()); propios.push(tx);
        const s2 = new T.Shape(); s2.absarc(0, 0, R2 - .1 - .04, 0, TAU, false);
        const e = new T.ExtrudeGeometry(s2, { depth: .32, bevelEnabled: true, bevelThickness: .1, bevelSize: .1, bevelSegments: 3, curveSegments: 48 }); e.rotateX(-PI / 2); e.translate(0, -.42, 0);
        const g = KIT.weld(e); e.dispose(); const p = g.attributes.position, uv = [];
        for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / (2 * R2) + .5, .5 - p.getZ(i) / (2 * R2));
        g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); propios.push(g);
        const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tx, roughness: .3, envMapIntensity: .7 })); m.receiveShadow = true; m.castShadow = true; propios.push(m.material); esc.add(m);
      }
      const gA = pedazo(R1, R0, SAa, .34, .11, .02), gB = pedazo(R2, R1, SBa, .34, .11, .02);
      const pzA = new T.InstancedMesh(gA, mJuguete, NA), pzB = new T.InstancedMesh(gB, mJuguete, NB);
      const gRim = (() => { const arc = SAa - .06, g = new T.TorusGeometry(R0 - .1, .17, 8, 18, arc).rotateX(-PI / 2).rotateY(-arc / 2); g.translate(0, -.25, 0); franjas(g, ['#ff5a4f', '#ffffff'], 6, (x, y, z) => (Math.atan2(z, x) + arc / 2) / arc); propios.push(g); return g; })();
      const rim = new T.InstancedMesh(gRim, mJuguete, NA);
      const CA = [new T.Color('#2ec4b6'), new T.Color('#fff1dc')], CBc = [new T.Color('#ff8fab'), new T.Color('#fff1dc')], ROJO = new T.Color('#ff2a1a');
      for (const m of [pzA, pzB, rim]) { m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; esc.add(m); }
      // estado de cada pedazo para dibujarlo: y, vy, inclinación, ya se hundió
      const EA = [], EB = [];
      for (let k = 0; k < NA; k++) { EA.push({ y: 0, vy: 0, inc: 0, vi: 0, ido: false, toco: false }); pzA.setColorAt(k, CA[k & 1]); rim.setColorAt(k, col.set('#ffffff')); }
      for (let k = 0; k < NB; k++) { EB.push({ y: 0, vy: 0, inc: 0, vi: 0, ido: false, toco: false }); pzB.setColorAt(k, CBc[k & 1]); }
      function ponPedazo(m, k, ang, cx, e, tiembla) {
        if (e.ido) { m1.makeScale(0, 0, 0); m.setMatrixAt(k, m1); return; }
        const jx = tiembla ? (Math.random() - .5) * .06 : 0, jy = tiembla ? (Math.random() - .5) * .04 : 0;
        m1.makeRotationY(-ang); m2.makeTranslation(cx + e.inc * .5 + jx, e.y + jy, 0); m1.multiply(m2); m2.makeRotationZ(-e.inc + (tiembla ? (Math.random() - .5) * .05 : 0)); m1.multiply(m2); m2.makeTranslation(-cx, 0, 0); m1.multiply(m2);
        m.setMatrixAt(k, m1);
      }
      let pzAntes = true;   // las piezas quietas no se vuelven a subir a la gráfica en cada cuadro
      function piezas(dt) {
        const cA = (R1 + R0) / 2, cB = (R2 + R1) / 2; let vivo = false;
        for (let k = 0; k < NA; k++) {
          const e = EA[k], s = SA[k], ang = (k + .5) * SAa;
          if (s === 2 && !e.ido) { e.vy -= 20 * dt; e.y += e.vy * dt; e.vi += dt * 2.4; e.inc += e.vi * dt; if (e.y < YPIS + .3 && !e.toco) { e.toco = true; const x = Math.cos(ang) * (cA + 1), z = Math.sin(ang) * (cA + 1); chapuzon(x, z, 1.4); ch.emite(x, YPIS + .2, z, { n: 16, col: ['#ff4d4d', '#ffd23f', '#3b9cf2', '#39c06f', '#ff7ac0'], vel: 3.4, arriba: 5, tam: .22, vida: .9 }); son.ruido(.3, 2400, 900, .08, .8); } if (e.y < -3.6) e.ido = true; }
          const av = s === 1, kk = av ? .74 + .26 * Math.sin((t - tSA[k]) * (12 + (t - tSA[k]) * 10)) : s === 2 ? 1 : 0;
          ponPedazo(pzA, k, ang, cA, e, av); ponPedazo(rim, k, ang, cA, e, av);
          pzA.setColorAt(k, col.copy(CA[k & 1]).lerp(ROJO, kk * .92)); if (s === 1 || (s === 2 && !e.ido)) vivo = true;
        }
        for (let k = 0; k < NB; k++) {
          const e = EB[k], s = SB[k], ang = OFB + (k + .5) * SBa;
          if (s === 2 && !e.ido) { e.vy -= 20 * dt; e.y += e.vy * dt; e.vi += dt * 2; e.inc += e.vi * dt; if (e.y < YPIS + .3 && !e.toco) { e.toco = true; const x = Math.cos(ang) * (cB + 1.4), z = Math.sin(ang) * (cB + 1.4); chapuzon(x, z, 1.2); son.ruido(.3, 2400, 900, .08, .8); } if (e.y < -3.6) e.ido = true; }
          const av = s === 1, kk = av ? .74 + .26 * Math.sin((t - tSB[k]) * (12 + (t - tSB[k]) * 10)) : s === 2 ? 1 : 0;
          ponPedazo(pzB, k, ang, cB, e, av); pzB.setColorAt(k, col.copy(CBc[k & 1]).lerp(ROJO, kk * .92)); if (s === 1 || (s === 2 && !e.ido)) vivo = true;
        }
        if (vivo || pzAntes) { pzA.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = pzB.instanceMatrix.needsUpdate = true; pzA.instanceColor.needsUpdate = pzB.instanceColor.needsUpdate = true; }
        pzAntes = vivo;
      }

      /* ---------- el poste que gira, con su techito de carrusel y las dos barras ---------- */
      const giro = new T.Group(); esc.add(giro);
      {
        const g = new T.Group();
        g.add(at(pz(franjas(new T.CylinderGeometry(RH - .06, RH, .74, 32), ['#ffc93d', '#ff5a4f'], 12), '#ffffff'), 0, .35, 0));
        const top = pz(new T.TorusGeometry(RH - .12, .12, 8, 32).rotateX(-PI / 2), '#fff1dc'); top.position.y = .72; g.add(top);
        g.add(at(cil(RH - .2, RH - .2, .06, '#ff7ac0', 28), 0, .75, 0));
        // el palo, a rayas en espiral, con su copete de feria (bajito, para que no tape la plataforma)
        g.add(at(pz(franjas(new T.CylinderGeometry(.25, .28, 2.5, 20, 16), ['#ff5a4f', '#fff6ea'], 6, (x, y, z) => md(Math.atan2(z, x)) / TAU + y * .55), '#ffffff'), 0, 2, 0));
        g.add(at(cil(.46, .46, .44, '#8a5cf0', 18), 0, YA, 0), at(pz(new T.TorusGeometry(.46, .08, 6, 18).rotateX(-PI / 2), '#ffd23f'), 0, YA + .22, 0), at(pz(new T.TorusGeometry(.46, .08, 6, 18).rotateX(-PI / 2), '#ffd23f'), 0, YA - .22, 0));
        g.add(at(pz(franjas(new T.SphereGeometry(.56, 24, 10, 0, TAU, 0, PI / 2), ['#ff5a4f', '#fff6ea', '#3fc6e8', '#fff6ea'], 12), '#ffffff'), 0, 3.22, 0));
        g.add(at(pz(new T.TorusGeometry(.57, .075, 8, 28).rotateX(-PI / 2), '#ffd23f'), 0, 3.22, 0), at(bola(.13, '#ffd23f', 12), 0, 3.82, 0), at(cil(.025, .025, .55, '#fff6ea', 6), 0, 4.08, 0));
        const bd = pz(new T.ExtrudeGeometry(new T.Shape([new T.Vector2(0, 0), new T.Vector2(.42, -.11), new T.Vector2(0, -.24)]), { depth: .03, bevelEnabled: false }), '#ff5a4f'); bd.position.set(.02, 4.34, -.015); g.add(bd);
        const mg = new T.Mesh(fundeGeo(g), mJuguete); mg.castShadow = true; mg.receiveShadow = true; giro.add(mg);
        // focos: en la orilla del tambor y alrededor del copete (parpadean en rojo cuando va a cambiar de sentido)
        const glow = []; for (let i = 0; i < 18; i++) { const a = (i + .5) / 18 * TAU; glow.push([Math.cos(a) * (RH - .04), .8, Math.sin(a) * (RH - .04), .3, FOCOS[i % FOCOS.length], i * .8, 9.5]); }
        for (let i = 0; i < 10; i++) { const a = (i + .25) / 10 * TAU; glow.push([Math.cos(a) * .62, 3.24, Math.sin(a) * .62, .26, i & 1 ? '#ffd23f' : '#ffffff', i * 1.3, 9.2]); }
        halos(glow, giro);
      }
      // las barras: tubos acolchados a rayas, con una bola de hule en la punta
      function barraGeo(largo, cs, y0) {
        const g = new T.Group(), L = largo, nseg = Math.round(L / .42);
        for (let i = 0; i < nseg; i++) { const l = L / nseg, c = cs[i % cs.length]; g.add(at(rt(pz(new T.CapsuleGeometry(RB + .015, l - .1, 3, 14), c), 0, 0, PI / 2), (i + .5) * l, y0, 0)); g.add(at(rt(pz(new T.CylinderGeometry(RB - .02, RB - .02, .12, 14), '#fff6ea'), 0, 0, PI / 2), (i + 1) * l, y0, 0)); }
        g.add(at(bola(.31, cs[0], 16), L + .05, y0, 0), at(bola(.12, '#ffffff', 8), L + .17, y0 + .14, .1));
        return fundeGeo(g);
      }
      const gBaja = barraGeo(LB - RH + .15, ['#ff5a4f', '#ffd23f', '#3b9cf2', '#39c06f'], YB); gBaja.translate(RH - .15, 0, 0); propios.push(gBaja);
      const mBaja = new T.Mesh(gBaja, mJuguete); mBaja.castShadow = true; giro.add(mBaja);
      const gAlta = barraGeo(LB - .45, ['#8a5cf0', '#fff1dc', '#8a5cf0', '#ff7ac0'], 0); propios.push(gAlta);
      const altaG = new T.Group(); altaG.position.set(0, YA, 0); altaG.rotation.y = PI; giro.add(altaG);
      const mAlta = new T.Mesh(gAlta, mJuguete); mAlta.castShadow = true; mAlta.position.x = .45; mAlta.scale.set(.001, 1, 1); mAlta.visible = false; altaG.add(mAlta);

      /* ---------- la marca de la barra: una cuña de luz delante de cada barra, hacia donde va ---------- */
      const uCu = { t: { value: 0 }, ang: { value: .5 }, alta: { value: 0 }, on: { value: 1 }, b2: { value: 0 } };
      {
        const pos = [], aw = [], idx = []; const NRr = 8, NAa = 16, AM = 1.4;
        for (let tp = 0; tp < 2; tp++) {
          const base = pos.length / 3, r0 = tp ? .5 : RH - .05;
          for (let j = 0; j <= NRr; j++) for (let i = 0; i <= NAa; i++) { const r = r0 + (LB + .3 - r0) * j / NRr, a = AM * i / NAa, aa = tp ? PI - a : a; pos.push(Math.cos(aa) * r, .03 + tp * .005, Math.sin(aa) * r); aw.push(j / NRr, a, tp); }
          for (let j = 0; j < NRr; j++) for (let i = 0; i < NAa; i++) { const A = base + j * (NAa + 1) + i, B2 = A + 1, C = A + NAa + 1, D = C + 1; idx.push(A, C, B2, B2, C, D); }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(aw, 3)); g.setIndex(idx); propios.push(g);
        const m = new T.ShaderMaterial({
          transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: uCu,
          vertexShader: 'attribute vec3 aW; varying vec3 vW; void main(){ vW = aW; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `uniform float t, ang, alta, on, b2; varying vec3 vW;
            void main(){ float v = vW.y / ang; if (v > 1.) discard; float u = vW.x, fv = 1. - v * v, k = fv * clamp(u / .06, 0., 1.) * clamp((1. - u) / .1, 0., 1.);
              float ch = step(.5, fract(v * 3.5 - t * 2.6 + u * .6));
              vec3 cb = mix(vec3(.95, .1, .06), vec3(1., .62, .08), v), c = vW.z < .5 ? cb : mix(mix(vec3(.55, .32, 1.), vec3(.35, .75, 1.), v), cb, b2);
              float a = k * (.5 + .28 * ch) * on * (vW.z < .5 ? 1. : alta * mix(.7, 1., b2)); if (a < .01) discard;
              gl_FragColor = vec4(c, a);
              #include <colorspace_fragment>
            }`
        });
        propios.push(m);
        var cuna = new T.Mesh(g, m); cuna.renderOrder = 1; cuna.frustumCulled = false; giro.add(cuna);
      }

      /* ---------- marcas en el piso: aro de cada jugador, aviso de la barra que llega, ondas ---------- */
      const ND = 40, gDec = new T.PlaneGeometry(2, 2).rotateX(-PI / 2), aD = new T.InstancedBufferAttribute(new Float32Array(ND * 4), 4), aCd = new T.InstancedBufferAttribute(new Float32Array(ND * 3), 3);
      aD.setUsage(T.DynamicDrawUsage); aCd.setUsage(T.DynamicDrawUsage); gDec.setAttribute('aD', aD); gDec.setAttribute('aC', aCd); propios.push(gDec);
      const uDec = { t: { value: 0 } };
      const mDec = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: uDec,
        vertexShader: 'attribute vec4 aD; attribute vec3 aC; varying vec2 vU; varying vec4 vD; varying vec3 vC; void main(){ vU = uv * 2. - 1.; vD = aD; vC = aC; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float t; varying vec2 vU; varying vec4 vD; varying vec3 vC;
          float aro(float r, float c, float w){ return 1. - smoothstep(w, w + .035, abs(r - c)); }
          void main(){
            float r = length(vU), an = atan(vU.y, vU.x), k = vD.x, tp = vD.y, a = 0.; vec3 c = vC, som = vec3(.05, .03, .14);
            if (tp < .5) { float ar = aro(r, .8, .1); a = max(ar, (1. - smoothstep(.1, .85, r)) * .3); c = mix(som, vC, ar / max(a, .001)); }
            else if (tp < 1.5) { a = aro(r, .86, .06 + .05 * k); c = mix(vC, vec3(1.), .35 * k); }
            else if (tp < 2.5) { a = aro(r, .86, .085) * step(.42, fract(an * 1.9099 + t * 1.6)); }
            else if (tp < 3.5) { a = aro(r, .1 + .82 * k, .05 + .07 * (1. - k)) * (1. - k); }
            else { a = (1. - smoothstep(.15, 1., r)) * .42; c = som; }
            a *= vD.z; if (a < .004) discard;
            gl_FragColor = vec4(c, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      propios.push(mDec);
      const dec = new T.InstancedMesh(gDec, mDec, ND); dec.frustumCulled = false; dec.instanceMatrix.setUsage(T.DynamicDrawUsage); dec.count = 0; dec.renderOrder = 3; esc.add(dec);
      let nd = 0;
      function marca(x, y, z, s, tipo, k, alfa, c) {
        if (nd >= ND) return;
        ob.position.set(x, y, z); ob.rotation.set(0, 0, 0); ob.scale.set(s, 1, s); ob.updateMatrix(); dec.setMatrixAt(nd, ob.matrix);
        aD.setXYZW(nd, k, tipo, alfa, 0); aCd.setXYZ(nd, c.r, c.g, c.b); nd++;
      }
      const ondas = []; for (let i = 0; i < 12; i++) ondas.push({ v: 0, d: 1, x: 0, y: 0, z: 0, s: 1, c: new T.Color() });
      let io = 0;
      function onda(x, y, z, s, c, d = .45) { const o = ondas[io]; io = (io + 1) % ondas.length; o.v = o.d = d; o.x = x; o.y = y; o.z = z; o.s = s; o.c.set(c); }
      const C_AV = new T.Color('#ffd23f'), C_AV2 = new T.Color('#ff7a2e'), C_ALTA = new T.Color('#6fb6ff'), C_NEG = new T.Color('#000000');

      /* ---------- la feria: puestos, letreros, la rueda de la fortuna, focos y banderines ---------- */
      const LET = ['Salteñas', 'Api y buñuelos', 'Algodón', 'Tiro al blanco', 'Dulces', 'Feria de El Valle'];
      const texLet = (() => {
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384; const c = cv.getContext('2d'), fondos = ['#e2463c', '#8a5cd6', '#ff7ac0', '#19a79e', '#ff9a3c', '#2a2150'];
        LET.forEach((s, i) => {
          const y = i * 64; c.fillStyle = fondos[i]; c.beginPath(); if (c.roundRect) c.roundRect(4, y + 4, 504, 56, 22); else c.rect(4, y + 4, 504, 56); c.fill();
          c.strokeStyle = '#fff6ea'; c.lineWidth = 4; c.stroke();
          c.font = `600 ${i === 5 ? 40 : 38}px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = 'rgba(40, 20, 40, .55)'; c.strokeText(s, 256, y + 34); c.fillStyle = i === 5 ? '#ffd23f' : '#ffffff'; c.fillText(s, 256, y + 34);
        });
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; propios.push(tx); return tx;
      })();
      const letreros = [];   // [x, y, z, ry, ancho, fila]
      const STALL = [];
      function puesto(c1, c2, tema) {
        const g = new T.Group(), MAD = '#b9814f', MAD2 = '#d9a36a';
        g.add(at(caja(2.3, .9, 1, MAD, .1), 0, .45, 0), at(caja(2.44, .1, 1.12, MAD2, .3), 0, .95, 0), at(caja(2.32, .5, .05, c1), 0, .6, .51), at(caja(2.32, .1, .06, c2), 0, .38, .515));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(cil(.05, .055, sz < 0 ? 2.9 : 2.45, '#7a5236', 6), sx * 1.12, sz < 0 ? 1.45 : 1.22, sz * .48));
        const tol = new T.Group(); for (let i = 0; i < 6; i++) tol.add(at(caja(.44, .07, 1.7, i & 1 ? c2 : c1, .3), -1.1 + i * .44, 0, 0));
        tol.position.set(0, 2.72, .1); tol.rotation.x = .28; g.add(tol);
        for (let i = 0; i < 6; i++) g.add(at(rt(cil(.22, .22, .05, i & 1 ? c2 : c1, 10), PI / 2, 0, 0), -1.1 + i * .44, 2.45, .92));
        if (tema === 0) { for (let i = 0; i < 10; i++) g.add(at(elip(.17, .11, .12, i & 1 ? '#e0a050' : '#d48a3c', 8), -.9 + (i % 5) * .45, 1.08 + (i > 4 ? .1 : 0), -.15 + (i > 4 ? .28 : 0))); }   // salteñas
        else if (tema === 1) { for (let i = 0; i < 5; i++) g.add(at(cil(.1, .08, .26, '#f3e8d6', 8), -.9 + i * .22, 1.1, .2), at(cil(.09, .09, .03, '#8a3fa8', 8), -.9 + i * .22, 1.24, .2)); for (let i = 0; i < 4; i++) g.add(at(rt(pz(new T.TorusGeometry(.13, .06, 6, 12), '#e6b05a'), PI / 2, 0, 0), .4 + (i % 2) * .32, 1.04 + Math.floor(i / 2) * .1, -.05)); }   // api y buñuelos
        else if (tema === 2) { for (let i = 0; i < 6; i++) { g.add(at(cil(.02, .02, .7, '#fff6ea', 5), -.85 + i * .34, 1.3, -.15)); g.add(at(bola(.24, i % 3 === 0 ? '#ff9ccc' : i % 3 === 1 ? '#a8d8ff' : '#fff0a0', 9), -.85 + i * .34, 1.72, -.15)); } }   // algodón de azúcar
        else if (tema === 3) { for (let i = 0; i < 4; i++) { g.add(at(rt(cil(.24, .24, .05, '#ffffff', 14), PI / 2, 0, 0), -.75 + i * .5, 1.7, -.45), at(rt(cil(.16, .16, .06, '#e2463c', 14), PI / 2, 0, 0), -.75 + i * .5, 1.7, -.44), at(rt(cil(.07, .07, .07, '#ffffff', 10), PI / 2, 0, 0), -.75 + i * .5, 1.7, -.43)); } for (let i = 0; i < 3; i++) g.add(at(bola(.16, ['#ffd23f', '#3fc6e8', '#ff7ac0'][i], 9), -.6 + i * .6, 2.2, -.4), at(bola(.1, ['#ffd23f', '#3fc6e8', '#ff7ac0'][i], 7), -.6 + i * .6, 2.42, -.4)); }   // tiro al blanco con peluches
        else { ['#ff5a4f', '#ffd23f', '#5ae37c', '#ff7ac0', '#3fc6e8', '#b98bff'].forEach((c, i) => g.add(at(cil(.14, .14, .18, c, 10), -.85 + (i % 3) * .3, 1.1, -.1 + Math.floor(i / 3) * .3))); for (let i = 0; i < 3; i++) g.add(at(cil(.02, .02, .45, '#fff6ea', 5), .45 + i * .2, 1.22, .1), at(bola(.13, ['#ff5a4f', '#ffd23f', '#5ae37c'][i], 8), .45 + i * .2, 1.48, .1)); }   // dulces
        return g;
      }
      {
        const tCol = [['#e2463c', '#fff6ea'], ['#8a5cd6', '#fff6ea'], ['#ff7ac0', '#fff6ea'], ['#19a79e', '#fff6ea'], ['#ff9a3c', '#fff6ea']], angs = [1.17, 1.33, 1.5, 1.67, 1.83].map(k => k * PI), R = 19.2;
        angs.forEach((a, i) => {
          const x = Math.cos(a) * R, z = Math.sin(a) * R, ry = Math.atan2(-x, -z), g = puesto(tCol[i][0], tCol[i][1], i);
          g.position.set(x, -1.95, z); g.rotation.y = ry; fondo.add(g); STALL.push([x, z, ry]);
          letreros.push([x + Math.sin(ry) * .98, -1.95 + 2.98, z + Math.cos(ry) * .98, ry, 2.2, i]);
        });
        // el arco de la entrada, al fondo
        const ax = 0, az = -21.5, H = 6.2, A = 5.4;
        for (const s of [-1, 1]) { fondo.add(at(cil(.32, .4, H, '#2a2150', 10), ax + s * A, -1.95 + H / 2, az), at(bola(.42, '#ffd23f', 10), ax + s * A, -1.95 + H + .3, az)); }
        fondo.add(at(caja(A * 2 + 1, 1.2, .4, '#2a2150', .2), ax, -1.95 + H - .5, az));
        letreros.push([ax, -1.95 + H - .5, az + .22, 0, 8.6, 5]);
      }
      {
        const pos = [], uv = [], idx = [];
        letreros.forEach(([x, y, z, ry, w, f]) => {
          const h = w / 8, c = Math.cos(ry), s = Math.sin(ry), b = pos.length / 3, v0 = 1 - (f + 1) / 6, v1 = 1 - f / 6;
          for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + c * u * w / 2, y + v * h / 2, z - s * u * w / 2); uv.push((u + 1) / 2, v < 0 ? v0 + .004 : v1 - .004); }
          idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); propios.push(g);
        const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: texLet, toneMapped: false, side: T.DoubleSide })); propios.push(m.material); esc.add(m);
      }
      // la rueda de la fortuna
      const RUE = { x: 17.5, y: 8.6, z: -26, r: 7.2, ry: -.42 }, rueda = new T.Group(), NG = 10;
      {
        const g = new T.Group();
        for (const s of [-1, 1]) {
          g.add(at(pz(new T.TorusGeometry(RUE.r, .12, 6, 48), '#eef1f5'), 0, 0, s * .55), at(pz(new T.TorusGeometry(RUE.r * .62, .07, 6, 40), '#ff7ac0'), 0, 0, s * .55));
          for (let i = 0; i < NG * 2; i++) { const a = i / (NG * 2) * TAU, b = caja(.07, RUE.r, .07, '#eef1f5'); b.position.set(Math.cos(a) * RUE.r / 2, Math.sin(a) * RUE.r / 2, s * .55); b.rotation.z = a - PI / 2; g.add(b); }
        }
        g.add(at(rt(cil(.45, .45, 1.5, '#ffd23f', 14), PI / 2, 0, 0), 0, 0, 0));
        const mr = new T.Mesh(fundeGeo(g), mLiso); rueda.add(mr);
        const gl = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; gl.push([Math.cos(a) * RUE.r, Math.sin(a) * RUE.r, .7, .75, FOCOS[i % 6], i * .55, 5]); } for (let i = 0; i < NG; i++) { const a = (i + .5) / NG * TAU; gl.push([Math.cos(a) * RUE.r * .62, Math.sin(a) * RUE.r * .62, .7, .5, '#ffffff', i, 3]); }
        halos(gl, rueda);
        rueda.position.set(RUE.x, RUE.y, RUE.z); rueda.rotation.y = RUE.ry; esc.add(rueda);
        // las patas
        for (const s of [-1, 1]) for (const q of [-1, 1]) { const b = cil(.18, .24, 11.4, '#2e3a5a', 8); b.position.set(RUE.x + Math.cos(RUE.ry) * q * 2.6 - Math.sin(RUE.ry) * s * 1.1, RUE.y - 5.2, RUE.z - Math.sin(RUE.ry) * q * 2.6 - Math.cos(RUE.ry) * s * 1.1); b.lookAt(RUE.x - Math.sin(RUE.ry) * s * .7, RUE.y, RUE.z - Math.cos(RUE.ry) * s * .7); b.rotateX(PI / 2); fondo.add(b); }
        fondo.add(at(caja(7, .6, 3.4, '#3a4668', .2), RUE.x, -1.7, RUE.z));
      }
      const canG = new T.InstancedMesh(fundeGeo(G(at(caja(1.15, .7, .8, '#ffffff', .3), 0, -.75, 0), at(caja(1.25, .12, .9, '#fff6ea', .3), 0, -.36, 0), at(caja(1.2, .1, .85, '#ffffff', .3), 0, -1.12, 0), at(cil(.03, .03, .4, '#2e3440', 5), 0, -.17, 0))), mLiso, NG);
      { const cs = ['#f0564f', '#ffc93d', '#39c06f', '#3b9cf2', '#ff8a3c', '#a66bf0', '#19b8b0', '#ff7ac0', '#ffd23f', '#5ae37c']; for (let i = 0; i < NG; i++) canG.setColorAt(i, col.set(cs[i])); canG.instanceMatrix.setUsage(T.DynamicDrawUsage); canG.frustumCulled = false; esc.add(canG); propios.push(canG.geometry); }
      // postes con cadenas de focos alrededor (solo atrás y a los lados: adelante está la cámara)
      const cuerdas = [], BAND = [], fl = [];
      {
        const NM = 8, RM = 14.6, Hm = 4.6, angs = []; for (let i = 0; i < NM; i++) angs.push(PI * .93 + i / (NM - 1) * PI * 1.14);   // número par: ningún poste queda justo delante del letrero de la entrada
        const mast = angs.map(a => [Math.cos(a) * RM, Math.sin(a) * RM]);
        mast.forEach(([x, z]) => fondo.add(at(cil(.09, .12, Hm + 1.95, '#2e3a5a', 6), x, (Hm - 1.95) / 2, z), at(bola(.16, '#ffd23f', 6), x, Hm + .05, z)));
        for (let i = 0; i < NM - 1; i++) {
          const [x0, z0] = mast[i], [x1, z1] = mast[i + 1], pts = [];
          for (let k = 0; k <= 12; k++) { const u = k / 12; pts.push(new T.Vector3(x0 + (x1 - x0) * u, Hm - 1.3 * 4 * u * (1 - u), z0 + (z1 - z0) * u)); }
          cuerdas.push(pts);
          const L = Math.hypot(x1 - x0, z1 - z0), nf = Math.floor(L / .85);
          for (let k = 1; k < nf; k++) { const u = k / nf; fl.push([x0 + (x1 - x0) * u, Hm - 1.3 * 4 * u * (1 - u) - .14, z0 + (z1 - z0) * u, .52, FOCOS[(i * 3 + k) % FOCOS.length], (i * nf + k) * .9, 4]); }
          if (i % 2 === 0) { const ry = Math.atan2(-(z1 - z0), x1 - x0), nb2 = Math.floor(L / .5); for (let k = 0; k < nb2; k++) { const u = (k + .5) / nb2; BAND.push({ x: x0 + (x1 - x0) * u, y: Hm - .35 - 1.3 * 4 * u * (1 - u) - .25, z: z0 + (z1 - z0) * u, ry, f: rs() * TAU }); } }
        }
        // de los postes de los puestos también
        STALL.forEach(([x, z, ry]) => { for (let k = 0; k < 7; k++) { const u = (k - 3) * .37; fl.push([x + Math.cos(ry) * u + Math.sin(ry) * 1.1, -1.95 + 2.55, z - Math.sin(ry) * u + Math.cos(ry) * 1.1, .4, FOCOS[k % FOCOS.length], k * 1.7, 2.5]); } });
        for (let k = 0; k < 22; k++) { const u = (k / 21 - .5) * 10.6; fl.push([u, -1.95 + 6.2 + .22, -21.5 + .3, .48, FOCOS[k % FOCOS.length], k * .7, 6]); }
        halos(fl);
        cuerdas.forEach(pts => fondo.add(pz(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, .025, 4), '#20263a')));
      }
      // los perros de la casa, de público: Frida (beagle) y Baileys (blanca y peluda)
      const perros = [];
      {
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
        [[frida, colas[0], -9.6, -9.7, .55, 'Frida', [-.46, .74]], [bai, colas[1], -8.4, -10.6, .72, 'Baileys', [-.3, .55]]].forEach(([cuerpo, cola, x, z, ry, nom, pc]) => {
          const g = new T.Group(), mc = new T.Mesh(fundeGeo(cuerpo), mLiso), mt = new T.Mesh(fundeGeo(cola), mLiso), pc2 = new T.Group();
          mc.castShadow = true; pc2.position.set(pc[0], pc[1], 0); pc2.add(mt); g.add(mc, pc2); g.position.set(x, -1.95 + 1.1, z); g.rotation.y = ry; esc.add(g);
          perros.push({ g, cola: pc2, y0: g.position.y, x0: x, z0: z, ry, brinco: 0, vy: 0, yy: 0, nom });
        });
        fondo.add(at(caja(2.6, 1.1, 1.6, '#d9b25a', .25), -9, -1.95 + .55, -10.15), at(caja(2.62, .08, 1.62, '#b88a3a'), -9, -1.95 + .82, -10.15), at(caja(2.62, .08, 1.62, '#b88a3a'), -9, -1.95 + .3, -10.15));   // un fardo de paja de tarima
      }
      // se funden los adornos
      {
        const mf = new T.Mesh(fundeGeo(fondo), mMate); esc.add(mf);
        const mc = new T.Mesh(fundeGeo(cerca), mJuguete); mc.receiveShadow = true; esc.add(mc);
        const ml = new T.Mesh(fundeGeo(G(...luces)), mLuz); esc.add(ml);
      }
      // banderines que se mecen
      const gBan = new T.BufferGeometry(); gBan.setAttribute('position', new T.Float32BufferAttribute([-.17, 0, 0, .17, 0, 0, 0, -.4, 0], 3)); gBan.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); propios.push(gBan);
      const band = new T.InstancedMesh(gBan, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .7, envMapIntensity: .3 }), Math.max(1, BAND.length)); band.frustumCulled = false; band.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(band); propios.push(band.material);
      { const cs = ['#e2463c', '#fff6ea', '#19a79e', '#e9578e', '#3f9be8', '#ff8a2e', '#8a5cd6', '#ffd23f']; BAND.forEach((q, i) => band.setColorAt(i, col.set(cs[i % 8]))); }
      function banderines() { ob.rotation.order = 'YXZ'; for (let i = 0; i < BAND.length; i++) { const q = BAND[i]; ob.position.set(q.x, q.y, q.z); ob.rotation.set(Math.sin(tv * 2.1 + q.f) * .3 + .12, q.ry, 0); ob.scale.setScalar(1); ob.updateMatrix(); band.setMatrixAt(i, ob.matrix); } band.instanceMatrix.needsUpdate = true; ob.rotation.set(0, 0, 0); ob.rotation.order = 'XYZ'; }

      /* ---------- muñecos ---------- */
      const PV = P.map((p, i) => {
        const g = new T.Group(), gy = new T.Group(), porta = new T.Group(), fig = X.figura(p.j);
        fig.scale.setScalar(FS); porta.add(fig); gy.add(porta); g.add(gy); g.position.set(p.x, 0, p.z); esc.add(g);
        fig.traverse(m => { if (m.isMesh) m.castShadow = true; });
        const F = fig.fig || {};
        return { g, gy, porta, fig, F, arms: F.arms || [], legs: F.legs || [], yaw: p.mira, sq: 0, vsq: 0, kj: 0, vuelta: 0, eje: 0, ges: '', alto: (fig.H || 1.8) * FS, cc: new T.Color(p.j.col), pis: null, risa: 0, tp: 0, polvo: 0 };
      });
      const gesto = (o, k) => { if (o.ges !== k) { o.ges = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };

      /* ---------- marcador ---------- */
      let hud = null, giroE = null, flechaE = null; const fichas = [], pips = [];
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('sa-raiz');
        flashE = MINI.el('div', 'sa-flash', null, X.dom);
        hud = MINI.el('div', 'sa-hud' + (n <= 2 ? ' sa-pocos' : ''), null, X.dom); hud.hidden = true;
        const lados = [MINI.el('div', 'sa-lado', null, hud)]; giroE = MINI.el('div', 'sa-giro', null, hud); flechaE = MINI.el('span', null, null, giroE); flechaE.innerHTML = SVG.flecha;
        const pp = MINI.el('span', 'sa-pips', null, giroE); for (let k = 0; k < 10; k++) pips.push(MINI.el('i', k ? null : 'sa-on', null, pp));
        lados.push(MINI.el('div', 'sa-lado', null, hud));
        jug.forEach((j, i) => { const c = MINI.el('div', 'sa-j', null, lados[i < Math.ceil(n / 2) ? 0 : 1]); c.style.setProperty('--c', j.col); MINI.el('i', 'sa-pto', null, c); MINI.el('b', null, j.n, c); fichas.push({ c, lug: MINI.el('span', 'sa-lug', '', c) }); });
      }
      function cartel(txt, sub, c) { if (!conDom) return; tCart = 2.3; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'sa-cartel', null, X.dom); if (c) cartelE.style.setProperty('--c', c); MINI.el('b', null, txt, cartelE); if (sub) MINI.el('span', null, sub, cartelE); }
      // mientras está el cartel grande no se encima otro aviso: el importante espera a que termine y el de un instante se omite
      const yaFinal = () => fase === 'juego' && ((!B.fin && t > B.tFin - AFIN - 2) || (!B.sale && t > B.tAlta - 1.6));   // un cartel grande está por salir
      function avisa(txt, c, ms, guarda) { if (tCart > .2 || (guarda && (yaFinal() || tv < tEsp))) { if (guarda) pend = [txt, c, ms]; return; } ui.aviso(txt, c, ms); if (guarda) { ult = [txt, c, ms]; tUlt = tv; } }
      function destello(c) { if (!flashE) return; flashE.style.setProperty('--c', c); flashE.classList.remove('sa-on'); void flashE.offsetWidth; flashE.classList.add('sa-on'); }

      /* ---------- cámara ---------- */
      const cm = { az: 0, el: .8, d: 24, x: 0, y: 0, z: 0 }, co = Object.assign({}, cm), JG = { d: 24, z: 0, y: .3, el: .8 }, camP = new T.PerspectiveCamera();
      let rVer = R0, rVer0 = -1;
      // Busca desde dónde se ve toda la plataforma (y lo alto de un salto), para cualquier forma de pantalla.
      function encuadra() {
        camP.fov = cam.fov; camP.aspect = cam.aspect; camP.updateProjectionMatrix();
        // en pantallas muy anchas (celular acostado) la cámara baja un poco para que la plataforma llene más
        const EL = JG.el = clamp(.8 - (cam.aspect - 1.6) * .26, .64, .8);
        const tope = 1 - 2 * Math.min(.15, (Hh < 520 ? 46 : 74) / Hh), base = -.95, lado = .95, s = Math.sin(EL), c = Math.cos(EL), R = rVer + .45;
        const bajos = [[0, 0, R + .3], [R, 0, 0], [-R, 0, 0], [R * .7, 0, R * .7], [-R * .7, 0, R * .7]], altos = [[0, 2.7, -R + .4], [R * .7, 2.7, -R * .7], [-R * .7, 2.7, -R * .7], [R, 2.7, 0], [-R, 2.7, 0]];
        const mide = (D, zt) => {
          camP.position.set(0, JG.y + s * D, zt + c * D); camP.lookAt(0, JG.y, zt); camP.updateMatrixWorld(true);
          let ab = 9, ar = -9, la = 0;
          for (const q of bajos) { v3.set(q[0], q[1], q[2]).project(camP); ab = Math.min(ab, v3.y); la = Math.max(la, Math.abs(v3.x)); }
          for (const q of altos) { v3.set(q[0], q[1], q[2]).project(camP); ar = Math.max(ar, v3.y); la = Math.max(la, Math.abs(v3.x)); }
          return [ab, ar, la];
        };
        const zDe = (D, que, m) => { let a = -30, b = 30; for (let i = 0; i < 24; i++) { const z = (a + b) / 2; if (mide(D, z)[que] < m) a = z; else b = z; } return (a + b) / 2; };
        let d0 = 8, d1 = 120;
        for (let i = 0; i < 24; i++) { const D = (d0 + d1) / 2, r = mide(D, zDe(D, 0, base)); if (r[1] <= tope && r[2] <= lado) d1 = D; else d0 = D; }
        const z0 = zDe(d1, 0, base), z1 = zDe(d1, 1, tope);
        JG.d = d1; JG.z = z1 > z0 ? z0 + (z1 - z0) * .45 : z0;
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .5; cam.position.y += (Math.random() - .5) * sac * .5; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      function camara(dt) {
        if (fase === 'podio') return;
        // lo que queda de plataforma: la cámara se acerca cuando se cae la orilla
        let rv = R2; for (let k = 0; k < NA; k++) if (SA[k] !== 2) rv = R0; if (rv < R0) for (let k = 0; k < NB; k++) if (SB[k] !== 2) rv = R1;
        rVer += (rv + (rv < R0 ? .6 : 0) - rVer) * Math.min(1, dt * .8); if (Math.abs(rVer - rVer0) > .02) { rVer0 = rVer; encuadra(); }
        let vel = 2.4;
        if (fase === 'intro') { const an = Math.min(1, cam.aspect / 1.5); cm.az = Math.sin(tv * .16 - .4) * .55; cm.el = .4; cm.d = 21 / an; cm.x = 0; cm.y = 1.2; cm.z = 0; vel = 5; }
        else {
          cm.az = 0; cm.el = JG.el; cm.d = JG.d; cm.x = 0; cm.y = JG.y; cm.z = JG.z;
          if (fase === 'cuenta') vel = 2.2;
          if (fase === 'remate' && tRem > 1 && ganador) { const o = PV[ganador.i]; cm.x = o.g.position.x * .8; cm.z = o.g.position.z * .8 + .5; cm.y = Math.max(YPIS, o.g.position.y) + 1.1; cm.d = Math.max(9.5, JG.d * .5); cm.el = .55; vel = 2.4; }
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (cm.el - co.el) * k; co.d += (cm.d - co.d) * k; co.x += (cm.x - co.x) * k; co.y += (cm.y - co.y) * k; co.z += (cm.z - co.z) * k; co.az += angdif(co.az, cm.az) * k;
        pose();
      }

      /* ---------- sonido: música de feria, un zumbido que sube cuando la barra se acerca ---------- */
      // vals de feria (original): tres tiempos, bajo en el uno y acorde en el dos y el tres
      const MEL = [659, 784, 659, 1047, 784, 659, 587, 698, 988, 880, 784, 698, 587, 698, 587, 988, 880, 784, 659, 784, 1047, 1319, 0, 0, 659, 784, 659, 880, 1047, 880, 698, 880, 1047, 784, 659, 523, 587, 784, 988, 1175, 1047, 988, 1047, 784, 659, 1047, 0, 0];
      const ACO = [0, 0, 1, 1, 1, 1, 0, 0, 0, 2, 2, 0, 1, 1, 0, 0], BAJO = [131, 98, 87], PAH = [[330, 392], [349, 494], [349, 440]];
      function musica(dt) {
        if (fase !== 'juego') return; tComp -= dt; if (tComp > 0) return; if (tComp < -.5) tComp = 0;
        tComp += .36 / (1 + .075 * B.nv); const k = comp++, comps = (k / 3 | 0) % 16, tiempo = k % 3, a = ACO[comps];
        if (tiempo === 0) son.tono(BAJO[a], BAJO[a], .26, 'triangle', .085); else { son.tono(PAH[a][0], PAH[a][0], .09, 'square', .014); son.tono(PAH[a][1], PAH[a][1], .09, 'square', .012); }
        const f = MEL[k % 48]; if (f) son.tono(f, f, .2, 'triangle', .04);
      }
      // el zumbido: una vocecita propia (osciladores que suben de tono), aparte de los efectos de siempre
      const zum = (() => {
        if (X.son.mudo || X.demo || !jug.some(j => j.humano)) return null;
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        let ac; try { ac = new C(); } catch (e) { return null; }
        const o1 = ac.createOscillator(), o2 = ac.createOscillator(), fl2 = ac.createBiquadFilter(), g = ac.createGain();
        o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = 12; fl2.type = 'lowpass'; fl2.Q.value = 4; g.gain.value = 0;
        o1.connect(fl2); o2.connect(fl2); fl2.connect(g); g.connect(ac.destination); o1.frequency.value = o2.frequency.value = 60; o1.start(); o2.start();
        const despierta = () => { if (ac.state === 'suspended') ac.resume().catch(() => {}); }, evs = ['pointerdown', 'touchend', 'keydown', 'click'];
        evs.forEach(e => window.addEventListener(e, despierta, true)); despierta();
        return {
          pon(q, f0, vol) { const tt = ac.currentTime; o1.frequency.setTargetAtTime(f0 * (1 + 1.6 * q), tt, .05); o2.frequency.setTargetAtTime(f0 * (1 + 1.6 * q) * 1.5, tt, .05); fl2.frequency.setTargetAtTime(240 + 2200 * q * q, tt, .05); g.gain.setTargetAtTime(vol, tt, .06); },
          cierra() { evs.forEach(e => window.removeEventListener(e, despierta, true)); try { g.gain.value = 0; o1.stop(); o2.stop(); ac.close(); } catch (e) { /* ya estaba cerrado */ } }
        };
      })();
      const pasoBarra = new Float32Array(n);   // para el silbido cuando la barra pasa junto a una persona
      function zumbido() {
        if (!zum) return;
        if (fase !== 'juego') { zum.pon(0, 50, 0); return; }
        let q = 0, f0 = 52;
        for (const p of P) if (p.hum && p.vivo && !p.cae) {
          if (llega(p, 0, B.w, false, 1.4, LB)) { const k = clamp(1 - Q.te / 1.4, 0, 1); if (k > q) { q = k; f0 = 52; } if (Q.te < .05 && pasoBarra[p.i] <= 0) { pasoBarra[p.i] = .4; son.ruido(.22, 500, 2600, .06, .8); } }
          if (B.alta > .5 && llega(p, PI, B.w, false, 1.4, L2())) { const k = clamp(1 - Q.te / 1.4, 0, 1) * .9; if (k > q) { q = k; f0 = B.baja2 >= 1 ? 52 : 78; } }
        }
        zum.pon(q, f0, .012 + .07 * q * q);
      }

      /* ---------- cohetes ---------- */
      const cohetes = []; for (let i = 0; i < 6; i++) cohetes.push({ v: 0, x: 0, y: 0, z: 0, vy: 0, c: 0 });
      function cohete(x, z, c) { for (const q of cohetes) if (q.v <= 0) { q.v = .9 + Math.random() * .4; q.x = x; q.z = z; q.y = 2; q.vy = 22 + Math.random() * 6; q.c = c; son.tono(500, 1700, .6, 'sine', .018); return; } }
      const CHI = [['#ffd23f', '#fff6c2', '#ff9a3c'], ['#ff7ac0', '#ffffff', '#ff5a4f'], ['#3fd0ff', '#ffffff', '#8a5cf0'], ['#5ae37c', '#fff6c2', '#3fd0ff']];
      function fuegos(dt) {
        for (const q of cohetes) {
          if (q.v <= 0) continue; q.v -= dt; q.vy -= 14 * dt; q.y += q.vy * dt;
          if (Math.random() < dt * 40) ch.emite(q.x, q.y, q.z, { n: 1, col: ['#fff6c2', '#ffd23f'], vel: .3, arriba: -1, tam: .14, vida: .5, g: 2 });
          if (q.v <= 0) { const c = CHI[q.c % 4]; ch.emite(q.x, q.y, q.z, { n: 46, col: c, vel: 9, arriba: 0, disp: 1, tam: .28, vida: 1.4, g: 3 }); ch.emite(q.x, q.y, q.z, { n: 22, col: ['#ffffff'], vel: 5, arriba: 1, tam: .18, vida: .9, g: 2 }); son.ruido(.4, 1400, 300, .07, .6); son.tono(160, 60, .3, 'sine', .06); }
        }
      }

      /* ---------- cada cuadro ---------- */
      let nCu = 0;
      function cuadro(dt, ex) {
        const jg = fase === 'juego', enCancha = jg || fase === 'remate' || fase === 'cuenta';
        uLuz.t.value = tv; uDec.t.value = tv; uCu.t.value = tv; sac = Math.max(0, sac - dt * 3); nSon = 0; nd = 0;
        if (tCart > 0) tCart -= dt; if (pend && tCart <= 0 && tv >= tEsp && !yaFinal()) { ui.aviso(pend[0], pend[1], pend[2]); ult = pend; tUlt = tv; pend = null; }
        if ((nCu++ & 1) === 0 || fase === 'remate') sol.shadow.needsUpdate = true;
        // la barra y su marca
        const th = B.th + B.w * ex; giro.rotation.y = -th;
        uLuz.alarma.value = B.tAv >= 0 ? 1 : 0;
        mAlta.visible = B.alta > .003; mAlta.scale.x = Math.max(.001, B.alta); altaG.position.y = y2(); uCu.b2.value = B.baja2;
        const aw = Math.abs(B.w); uCu.ang.value = clamp(aw * .55, .05, 1.38); uCu.alta.value = B.alta; uCu.on.value += ((enCancha && aw > .2 && fase !== 'remate' ? 1 : 0) - uCu.on.value) * Math.min(1, dt * 6);
        cuna.scale.z += ((B.w >= 0 ? 1 : -1) - cuna.scale.z) * Math.min(1, dt * 14);
        piezas(dt); pelotas(dt);
        if (nCu & 1) banderines();   // los banderines y las canastillas de la rueda van lento: basta con moverlos un cuadro sí y otro no
        rueda.rotation.z = tv * .13;
        if (!(nCu & 1)) for (let i = 0; i < NG; i++) { const a = (i + .5) / NG * TAU + tv * .13, lx = Math.cos(a) * RUE.r, ly = Math.sin(a) * RUE.r; ob.position.set(RUE.x + Math.cos(RUE.ry) * lx, RUE.y + ly, RUE.z - Math.sin(RUE.ry) * lx); ob.rotation.set(0, RUE.ry, Math.sin(tv * 1.3 + i) * .05); ob.scale.setScalar(1); ob.updateMatrix(); canG.setMatrixAt(i, ob.matrix); }
        if (!(nCu & 1)) canG.instanceMatrix.needsUpdate = true; ob.rotation.set(0, 0, 0);
        // perros
        for (const d of perros) { d.cola.rotation.y = Math.sin(tv * (d.brinco > 0 ? 22 : 9) + d.x0) * .7; d.vy -= 20 * dt; d.yy = Math.max(0, d.yy + d.vy * dt); if (d.yy === 0) { d.vy = 0; if (d.brinco > 0) { d.brinco--; d.vy = 4.2; } } d.g.position.y = d.y0 + d.yy; d.g.scale.y = 1 + .025 * Math.sin(tv * 3 + d.x0); }
        if (fase === 'podio') { cuadroPodio(dt); fuegos(dt); ch.tick(dt); return; }

        // muñecos
        for (let i = 0; i < n; i++) {
          const p = P[i], o = PV[i];
          let x = p.x, z = p.z, y = p.y;
          if (p.vivo && !p.cae) { x += p.vx * ex; z += p.vz * ex; }
          // los que ya cayeron: se quedan en las pelotas, flotando y con cara de "ni modo"
          if ((!p.vivo || p.cae) && (o.pis || y < YPIS + .1)) {
            if (!o.pis) { o.pis = { x: p.x, z: p.z, y: YPIS + .1, vy: p.vy, t: 0, vx: p.vx * .3, vz: p.vz * .3 }; caePis(p, o); }
            const q = o.pis; q.t += dt; q.vy += ((YPIS - .78 + Math.sin(q.t * 2.2 + i) * .07 - q.y) * 30 - q.vy * 5) * dt; q.y += q.vy * dt;
            const r = Math.hypot(q.x, q.z) || 1, rt2 = clamp(r, 7.2, 10.2); q.vx += ((q.x / r) * (rt2 - r) * .6 - q.vx) * dt * 1.5; q.vz += ((q.z / r) * (rt2 - r) * .6 - q.vz) * dt * 1.5;
            for (let j = 0; j < n; j++) { const qq = PV[j].pis; if (j === i || !qq) continue; const dx = q.x - qq.x, dz = q.z - qq.z, dd = Math.hypot(dx, dz); if (dd < 1.1 && dd > 1e-3) { q.vx += dx / dd * dt * 3; q.vz += dz / dd * dt * 3; } }
            q.x += q.vx * dt; q.z += q.vz * dt;
            o.g.position.set(q.x, q.y, q.z); o.yaw += angdif(o.yaw, Math.atan2(-q.x, -q.z)) * Math.min(1, dt * 3); o.gy.rotation.y = o.yaw;
            o.porta.rotation.x += (Math.sin(q.t * 1.7 + i) * .08 - o.porta.rotation.x) * Math.min(1, dt * 5); o.porta.rotation.z = Math.sin(q.t * 1.3 + i * 2) * .1;
            o.vsq += (-o.sq * 210 - o.vsq * 15) * dt; o.sq = clamp(o.sq + o.vsq * dt, -.4, .4); o.porta.scale.set(1 - o.sq * .5, 1 + o.sq, 1 - o.sq * .5);
            const gana = p === ganador && fase === 'remate';
            if (o.risa > 0) o.risa -= dt;
            o.fig.anim(tv + i * .3, gana ? 'festeja' : q.t < 2.2 ? 'triste' : o.risa > 0 ? 'festeja' : false); gesto(o, gana || o.risa > 0 ? 'risa' : q.t < 2.2 ? 'wow' : 'triste');
            pon(i, 0, 0, false); continue;
          }
          o.g.position.set(x, y, z);
          const sp = Math.hypot(p.vx, p.vz), gana = fase === 'remate' && p === ganador && tRem > .9 && p.suelo;
          o.vsq += (-o.sq * 210 - o.vsq * 15) * dt; o.sq = clamp(o.sq + o.vsq * dt, -.45, .42); o.porta.scale.set(1 - o.sq * .55, 1 + o.sq, 1 - o.sq * .55);
          // hacia dónde mira: a donde camina; volando, hacia donde lo avientan
          const hacia = p.vuela ? Math.atan2(p.vx, p.vz) : gana ? Math.atan2(-co.x + cam.position.x - x, cam.position.z - z) : Math.hypot(p.ctl.x, p.ctl.z) > .2 && p.atur <= 0 ? p.mira : sp > .8 ? Math.atan2(p.vx, p.vz) : o.yaw;
          o.yaw += angdif(o.yaw, hacia) * Math.min(1, dt * (gana ? 5 : 13)); o.gy.rotation.y = o.yaw;
          const salto = !p.suelo && !p.vuela && !p.cae;
          let rx = 0, rz = 0;
          if (p.vuela || p.cae) { o.vuelta += dt * (p.cae ? 9 : 13); rx = -o.vuelta; }   // da maromas en el aire
          else { o.vuelta = 0; if (salto) rx = -.08; else if (p.atur > 0) { const u = p.atur / ATUR; rz = Math.sin(tv * 30) * .22 * u; rx = .25 * u; } }
          o.porta.rotation.x = p.vuela || p.cae ? rx : o.porta.rotation.x + (rx - o.porta.rotation.x) * Math.min(1, dt * 12); o.porta.rotation.z += (rz - o.porta.rotation.z) * Math.min(1, dt * 14);
          o.porta.position.y = p.vuela || p.cae ? o.alto * .45 * (1 - Math.cos(Math.min(1, o.vuelta) * PI)) * .5 : 0;
          o.fig.anim(tv + i * .37, gana ? 'festeja' : p.vuela || p.cae ? 'cae' : p.suelo && p.atur <= 0 && sp > 1 ? 'corre' : false);
          o.kj += ((salto ? 1 : 0) - o.kj) * Math.min(1, dt * 16);
          if (o.kj > .02) {   // pose de salto: brazos arriba y las piernas encogidas
            const kz = p.vy < 0 ? 2.1 : 1.3; for (let s = 0; s < o.arms.length; s++) { const a = o.arms[s]; a.rotation.z += ((s ? -kz : kz) - a.rotation.z) * o.kj; a.rotation.x *= 1 - o.kj; }
            if (o.legs.length > 1) { o.legs[0].rotation.x += (-.85 - o.legs[0].rotation.x) * o.kj; o.legs[1].rotation.x += (.55 - o.legs[1].rotation.x) * o.kj; }
          }
          gesto(o, gana ? 'risa' : p.vuela || p.cae ? 'wow' : p.atur > 0 ? 'triste' : salto ? 'feliz' : 'feliz');
          if (p.vuela && Math.random() < dt * 30) ch.emite(x, y + o.alto * .5, z, { n: 1, col: ['#fff6c2', '#ffd23f', '#ffffff'], vel: .4, arriba: .2, tam: .1, vida: .4, g: 0 });
          if (jg && p.suelo && sp > 2.5) { o.polvo -= dt; if (o.polvo <= 0) { o.polvo = .16; ch.emite(x - p.vx * .06, .06, z - p.vz * .06, { n: 1, col: ['#ffffff', '#efe6dc'], vel: .5, arriba: .8, tam: .09, vida: .3, g: 2.5 }); } }
          // el aro de color: bajo los pies o, en el aire, donde va a caer
          if (enCancha && p.vivo) {
            const sop = soporte(x, z), yy = sop ? .02 : YPIS + .05;
            marca(x, yy, z, .62, 0, 0, p.cae ? .3 : 1, o.cc);
            if (!sop && !p.cae) marca(x, YPIS + .06, z, .8, 4, 0, .7, C_NEG);
            // aviso de la barra que llega: un aro que se cierra (solo para las personas; en la demostración, para todos)
            if (jg && !p.cae && (p.hum || X.demo || !hayHum)) {
              let tj = 9;   // la barra a ras del piso que llegue primero (en el final son dos)
              if (llega(p, 0, B.w, false, 1.1, LB)) tj = (Q.te + Q.ts) / 2 - TMED;
              if (B.baja2 >= 1 && llega(p, PI, B.w, false, 1.1, LB)) { const t2 = (Q.te + Q.ts) / 2 - TMED; if (t2 > -.3 && (t2 < tj || tj < -.3)) tj = t2; }
              if (tj > -.3 && tj < 2) { const k = clamp(tj / .75, 0, 1); marca(x, yy + .005, z, .62 * (1 + 1.5 * k), 1, 1 - k, clamp((1 - k) * 2, 0, 1) * (tj < 0 ? .6 + .4 * Math.sin(tv * 40) : 1), tj < 0 ? C_AV2 : C_AV); }
              if (B.alta > .5 && B.baja2 < 1 && llega(p, PI, B.w, false, .8, L2())) marca(x, yy + .008, z, .75, 2, 0, clamp((.8 - Q.te) * 3, 0, 1), C_ALTA);
            }
          }
          const q = MINI.aPantalla(x, y + o.alto + .5, z, cam, Wd, Hh); pon(i, q[0], q[1], enCancha && p.vivo && !p.cae && q[2]);
        }
        for (const o of ondas) if (o.v > 0) { o.v -= dt; if (o.v > 0) marca(o.x, o.y, o.z, o.s, 3, 1 - o.v / o.d, 1, o.c); }
        dec.count = nd; dec.instanceMatrix.needsUpdate = true; aD.needsUpdate = true; aCd.needsUpdate = true;
        for (let i = 0; i < n; i++) if (pasoBarra[i] > 0) pasoBarra[i] -= dt;
        // marcador: la flechita gira como la barra
        if (flechaE) { vGiro += B.w * dt * 1.6; flechaE.style.transform = `rotate(${(-vGiro * 180 / PI).toFixed(1)}deg) scaleX(${B.sg > 0 ? -1 : 1})`; }
        if (fase === 'remate' && tRem > 1 && ganador) { tConf -= dt; if (tConf <= 0) { tConf = .09; const o = PV[ganador.i]; ch.emite(o.g.position.x, o.g.position.y + 5, o.g.position.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.2, arriba: 1.4, tam: .12, vida: 2, g: 5, plano: true, rx: 3.4 }); } tCohete -= dt; if (tCohete <= 0) { tCohete = .55; cohete((Math.random() - .5) * 30, -18 - Math.random() * 8, Math.floor(Math.random() * 4)); } }
        musica(dt); zumbido(); fuegos(dt); ch.tick(dt); camara(dt);
      }
      function caePis(p, o) {
        const x = o.pis.x, z = o.pis.z;
        chapuzon(x, z, 1);
        ch.emite(x, YPIS + .1, z, { n: 26, col: ['#ff4d4d', '#ffd23f', '#3b9cf2', '#39c06f', '#ff7ac0', '#ff9a3c', '#ffffff'], vel: 3.6, arriba: 6.5, tam: .24, vida: 1.1 });
        onda(x, YPIS + .25, z, 2.2, '#ffffff', .5); o.sq = -.3; o.porta.rotation.x = Math.atan2(Math.sin(o.porta.rotation.x), Math.cos(o.porta.rotation.x)); o.porta.position.y = 0;
        son.ruido(.32, 3200, 1400, .1, .7); for (let k = 0; k < 6; k++) son.tono(1600 + Math.random() * 1500, 1200, .05, 'triangle', .03, .04 + k * .05);
        for (let j = 0; j < n; j++) if (j !== p.i && PV[j].pis) PV[j].risa = 1.6;   // los que ya estaban en las pelotas se ríen
        for (const d of perros) d.brinco = 2;
        if (perros.length) { son.ruido(.07, 900, 700, .06, 2, .15); son.tono(560, 380, .08, 'square', .03, .15); }
      }

      /* ---------- el final: todos arriba de cojines de colores, con fuegos artificiales ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); pod.g.position.set(0, 0, 2.9);
        if (hud) hud.hidden = true; if (cartelE) { cartelE.remove(); cartelE = null; } if (zum) zum.pon(0, 50, 0);
        mBaja.visible = false; mAlta.visible = false; uCu.on.value = 0; dec.count = 0;
        P.forEach((p, i) => { pon(i, 0, 0, false); PV[i].g.visible = false; });
        // la plataforma vuelve a estar entera para la foto
        for (let k = 0; k < NA; k++) { SA[k] = 0; Object.assign(EA[k], { y: 0, vy: 0, inc: 0, vi: 0, ido: false, toco: false }); } for (let k = 0; k < NB; k++) { SB[k] = 0; Object.assign(EB[k], { y: 0, vy: 0, inc: 0, vi: 0, ido: false, toco: false }); } piezas(0);
        const xs = [[-.95, .95], [0, -1.9, 1.9], [-.95, -2.85, .95, 2.85]][ord.length - 2] || [0], hs = [1.15, .8, .52, .28], cs = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'], cs2 = ['#ff5a4f', '#3b9cf2', '#39c06f', '#ff7ac0'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.2;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = hs[Math.min(k, 3)];
          const gg = G(at(cil(.82, .86, h, cs[Math.min(k, 3)], 30), 0, h / 2, 0), at(pz(new T.TorusGeometry(.8, .09, 8, 30).rotateX(-PI / 2), cs2[k % 4]), 0, h, 0), at(pz(new T.TorusGeometry(.84, .07, 8, 30).rotateX(-PI / 2), '#ffffff'), 0, .08, 0));
          const m = new T.Mesh(fundeGeo(gg), mJuguete); m.position.x = x; m.castShadow = m.receiveShadow = true; pod.g.add(m); propios.push(m.geometry);
          const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d'); c2.fillStyle = cs2[k % 4]; c2.beginPath(); c2.arc(64, 64, 62, 0, TAU); c2.fill(); c2.fillStyle = '#ffffff'; c2.beginPath(); c2.arc(64, 64, 50, 0, TAU); c2.fill(); c2.fillStyle = '#43342c'; c2.font = '600 78px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(k + 1), 64, 70);
          const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; propios.push(tx);
          const pl = new T.Mesh(new T.CircleGeometry(.27, 28), new T.MeshBasicMaterial({ map: tx, toneMapped: false })); pl.position.set(x, Math.max(.3, h * .5), .87); propios.push(pl.geometry, pl.material); pod.g.add(pl);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.12); o.fig.position.set(x, h, 0); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        // Frida y Baileys bajan a festejar
        perros.forEach((d, i) => { d.g.position.set(i ? 3.2 + pod.ancho - 1.2 : -(3.2 + pod.ancho - 1.2), .02, 3.9); d.y0 = .02; d.g.rotation.y = i ? PI * .8 : PI * .2; d.brinco = 3; });
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; co.el = .1; co.z = 2.9; sac = 0; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) { const fr = Math.min(.46, (pod.items.length * 48 + 174) / Hh); co.x = 0; co.d = Math.max(10, (pod.ancho + 2.4) / (tf * asp)); co.y = Math.max(.5, co.d * tf * (.9 - 2 * fr)); co.el = Math.asin(clamp((2.6 - co.y) / co.d, -.2, .4)); pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, Wd * .38) : Math.min(360, Wd * .4), f = Math.min(1, Math.max(.45, 1 - (pw + Wd * .035 + 16) / Wd));
        co.d = Math.max(10, (pod.ancho + 2.6) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 2.2; co.el = .1; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 14, 8, 2.9 + (Math.random() - .5) * 4, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        tCohete -= dt; if (tCohete <= 0) { tCohete = .45 + Math.random() * .4; cohete((Math.random() - .5) * 34, -16 - Math.random() * 10, Math.floor(Math.random() * 4)); }
        for (const it of pod.items) {
          const o = it.o, F = o.fig.fig;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); o.fig.position.y = it.h + Math.abs(Math.sin(tv * 5)) * .25; }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else if (it.k === 1) { o.fig.anim(tv + it.k, false); gesto(o, 'feliz'); if (F && F.arms) F.arms[0].rotation.z = 2.4 + .2 * Math.sin(tv * 9); }
          else { o.fig.anim(tv + it.k, false); gesto(o, 'normal'); if (F && F.head) F.head.rotation.y = .25 * Math.sin(tv * 1.3); }
        }
        for (const d of perros) if (d.brinco <= 0 && Math.random() < dt * .5) d.brinco = 1;
        encPodio();
      }

      return {
        cuadro, podio, avisa,
        tam(w, h) { Wd = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase === 'juego' || fase === 'remate' || fase === 'cuenta') { Object.assign(co, { az: 0, el: JG.el, d: JG.d, x: 0, y: JG.y, z: JG.z }); pose(); } else if (fase === 'intro') { camara(0); Object.assign(co, cm); pose(); } else if (fase === 'podio' && pod) encPodio(); },
        muestraHud() { if (hud) hud.hidden = false; },
        salta(p) { const o = PV[p.i]; o.vsq += 5.5; if (nSon++ < 3) son.tono(380, 720, .12, 'sine', p.hum ? .07 : .025); ch.emite(p.x, .1, p.z, { n: 3, col: ['#ffffff', p.j.col], vel: 1.2, arriba: .6, tam: .09, vida: .28, g: 4 }); },
        aterriza(p, fuerte) {
          const o = PV[p.i]; o.vsq -= fuerte ? 9 : 4.5;
          if (fuerte) { son.tono(160, 70, .2, 'sine', .12); son.ruido(.12, 900, 250, .08, .8); ch.emite(p.x, .15, p.z, { n: 8, col: ['#ffffff', '#fff0cf', p.j.col], vel: 2.4, arriba: 1.6, tam: .12, vida: .45, g: 6 }); onda(p.x, .04, p.z, 1.3, '#ffffff', .4); if (p.hum) avisa('¡Uf, te salvaste!', p.j.col, 1000); }
          else if (nSon++ < 3) son.tono(200, 110, .07, 'sine', p.hum ? .06 : .025);
        },
        golpe(p, alta, v) {
          const o = PV[p.i]; o.sq = -.3; o.vsq = 0; o.vuelta = 0; sac = Math.max(sac, p.hum ? .7 : .35);
          ch.emite(p.x, alta ? p.y + 1.6 : .5, p.z, { n: 14, col: ['#ffffff', '#ffe27a', alta ? '#b98bff' : '#ff8a5c'], vel: 4, arriba: 3, tam: .14, vida: .45 });
          ch.emite(p.x, alta ? p.y + 1.6 : .5, p.z, { n: 6, col: ['#ffe14a'], vel: 2.5, arriba: 4, tam: .2, vida: .7, g: 6, plano: true });
          son.tono(330, 95, .16, 'square', .1); son.ruido(.1, 2200, 700, .12, 1.2); son.tono(1400, 320, .7, 'triangle', .05, .08);   // ¡pum! y silbato que baja
          if (fichas[p.i]) { const f = fichas[p.i].c; f.classList.remove('sa-pega'); void f.offsetWidth; f.classList.add('sa-pega'); }
          if (p.hum) avisa(alta ? '¡Te pegó la alta!' : '¡Te pegó!', '#e2412f', 1000);
        },
        cae(p) { if (nSon++ < 3) son.tono(900, 260, .55, 'triangle', p.hum ? .06 : .035); },
        baja(p, lugar) {
          if (fichas[p.i]) { fichas[p.i].c.classList.add('sa-out'); fichas[p.i].lug.textContent = lugar + '.º'; }
          if (fuera.length < n - 1) avisa('¡' + p.j.n + ' cayó a las pelotas!', p.j.col, 1600, true);
          son.tono(392, 370, .2, 'sawtooth', .035, .1); son.tono(349, 330, .45, 'sawtooth', .035, .32);
        },
        choque(A, C, f) { if (nSon++ < 3) son.tono(260, 150, .08, 'triangle', .07); ch.emite((A.x + C.x) / 2, .9, (A.z + C.z) / 2, { n: 5, col: ['#ffffff', A.j.col, C.j.col], vel: 2, arriba: 1.6, tam: .1, vida: .35 }); PV[A.i].vsq -= 2.6; PV[C.i].vsq -= 2.6; },
        avisaGiro() {
          destello('rgba(255, 140, 40, .8)'); if (giroE) giroE.classList.add('sa-alerta');
          if (tCart <= .2) { if (tv - tUlt < 1 && ult && !pend) pend = ult; tEsp = tv + 1.35; }   // el aviso de la bocina manda: el que estaba se repite después
          avisa('¡Va a cambiar de sentido!', '#ff7a2e', 1300);
          for (let k = 0; k < 3; k++) { son.tono(640, 640, .13, 'square', .06, k * .3); son.tono(480, 480, .13, 'square', .06, k * .3 + .15); }
        },
        gira() { if (giroE) giroE.classList.remove('sa-alerta'); son.ruido(.35, 300, 2400, .1, .8); son.tono(140, 90, .2, 'square', .06); sac = Math.max(sac, .25); },
        alta() { cartel('¡Barra alta!', 'Cuando pase, no saltes', '#b98bff'); destello('rgba(140, 90, 255, .75)'); son.tono(120, 520, 1.1, 'sawtooth', .04); son.notas([392, 523, 659, 784], .09, 'triangle', .09); },
        final() {
          cartel('¡Final!', 'Bajan las dos barras: ¡salta las dos!', '#ff7a2e'); destello('rgba(255, 90, 60, .8)');
          for (let k = 0; k < 10; k++) son.ruido(.06, 900, 500, .05 + k * .006, 2, k * .09);
          son.notas([392, 392, 523, 659, 784], .1, 'square', .06); son.tono(110, 55, 1.2, 'sawtooth', .05, .9); sac = Math.max(sac, .2);
        },
        rapido(k) { pips.forEach((e, i) => e.classList.toggle('sa-on', i <= k)); avisa('¡Más rápido!', '#e2412f', 1300, true); son.ruido(.6, 300, 3600, .06, .9); son.notas([523, 659, 784, 1047], .06, 'square', .04); cohete(-10 + Math.random() * 20, -20, k); },
        agrieta(a, k, primero) {
          const ang = a ? OFB + (k + .5) * SBa : (k + .5) * SAa, r = a ? (R2 + R1) / 2 : (R1 + R0) / 2;
          for (let i = 0; i < 4; i++) son.ruido(.05, 4000, 2500, .05, 3, i * .09);
          ch.emite(Math.cos(ang) * r, .1, Math.sin(ang) * r, { n: 8, col: ['#ffffff', '#ff8a7a'], vel: 1.6, arriba: 2, tam: .1, vida: .5 });
          if (primero) avisa(a ? '¡Se rompe más plataforma!' : '¡Se cae la orilla!', '#e2412f', 1600, true);
        },
        derrumba(a, k) { son.tono(120, 50, .4, 'sine', .1); son.ruido(.25, 700, 150, .08, .8); sac = Math.max(sac, .3); const e = a ? EB[k] : EA[k]; e.vy = .8; e.vi = .4; },
        gana(g) { pend = null; son.notas([523, 659, 784, 1047], .1, 'triangle', .13); ui.aviso('¡' + g.j.n + ' quedó en pie!', g.j.col, 2600); if (zum) zum.pon(0, 50, 0); tCohete = .2; },
        cierra() {
          if (zum) zum.cierra(); ch.cierra(); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose()); esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc);
          if (conDom) { [hud, flashE, cartelE].forEach(e => e && e.remove()); X.dom.classList.remove('sa-raiz'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) {
        X.ui.intro({ titulo: 'Salta la Barra', regla: 'La barra gira a ras del piso: ¡sáltala cada vez que pase! Si te pega sales volando, y si caes a las pelotas quedas fuera. Gana el último que quede arriba.', accion: 'saltar', pista: 'Junto al poste la barra va lenta y cuesta saltarla; en la orilla es fácil, pero un golpe te tira. Tu aro amarillo se cierra cuando hay que saltar.', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; B.para = md(a0 + PI / n + Math.round((B.th - a0 - PI / n) / (TAU / n)) * (TAU / n)); V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); for (const p of P) { p.y = 0; p.vy = 0; p.suelo = true; p.vx = p.vz = 0; } fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (rg) {
          const ley = MINI.el('div', 'sa-ley'); rg.after(ley);
          [['baja', 'Barra baja', '¡sáltala!'], ['alta', 'Barra alta', 'sale después: no saltes'], ['giro', 'Bocina', 'va a cambiar de sentido'], ['orilla', 'Orilla roja', 'se va a caer']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, B, SA, SB, NIV, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; },
        get fuera() { return fuera.map(p => ({ i: p.i, t: +p.tF.toFixed(1), golpes: p.golpes, motivo: p.motivo || '?', r: +Math.hypot(p.x, p.z).toFixed(1) })); }, salta(s) { t = s; },
        auto(i, niv = 2) { P[i].auto = true; P[i].niv = niv; }   // pruebas: una persona la maneja la máquina (sigue viéndose como persona)
      }
    };
  }
})();
