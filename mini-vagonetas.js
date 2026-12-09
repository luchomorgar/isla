'use strict';
/* Minijuego "Vagonetas de la Mina".
   Dentro de Minas Sinchi todos van en vagonetas, en fila, por un mismo riel. En cada cruce el riel se abre en tres túneles
   (izquierda, centro y derecha) y hay 5 segundos para elegir uno; se puede cambiar de idea hasta que se acaba el tiempo.
   Los túneles salen a tres puentes de madera sobre un pozo hondísimo, y a uno de los puentes le falta el riel: quien lo eligió
   se cae (desde el tercer cruce, si quedan tres o más, son dos los puentes rotos). Cada caída cuesta un casco y sin cascos
   quedas fuera; el orden en que quedan fuera da los lugares (si caen dos en el mismo cruce, sale antes quien llega antes al
   borde: la fila se sortea en cada cruce). Si en un cruce se fueran a quedar fuera todos los que siguen, las vagonetas frenan
   al borde, "¡Se salvaron todos!", y el cruce se repite. Gana quien siga rodando al final.
   Pistas: a veces la mina avisa (murciélagos que salen de un túnel, piedritas que caen, un farol que se apaga). Casi siempre
   es un túnel roto, pero no siempre. Las máquinas eligen al azar; las normales y las difíciles a veces ven las pistas.
   Cámara: en el cruce, desde atrás de la fila mirando las tres bocas; luego un corte al pozo, la luz va avanzando por los
   puentes junto con las vagonetas, y quien cae lo hace en cámara lenta, con la cámara bajando tras él. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp } = MINI;
  /* ---------- el recorrido (las vagonetas van hacia -z) ---------- */
  const D = 2.15;                                   // distancia entre vagonetas de la fila
  const XS = 4.4, XC = 6.2;                         // x de las bocas de los túneles y de los puentes
  const ZE = 25, ZCH = 5.2, ZB = -9, ZC = -16, ZF = -33, ZM = -41, ZS = -46, FONDO = -46;   // entrada, donde se elige, bocas, borde del pozo, otro lado, donde se juntan los rieles, salida y fondo del pozo
  const V_LLEGA = 7, V_CREEP = .42, V_VA = 9, V_OSC = 3, ACEL = 12, FRENO = 8, GRAV = 32;
  const T_ELIGE = 5, T_YA = .65, T_OSC = .7, T_ALIVIO = .8, T_SALE = .4, T_RESC = 2.3, RMAX = 8;
  const ADELANTE = 4.6;                             // la luz va por los puentes este tanto delante de la primera vagoneta
  const CASCOS = n => 2;                            // cascos de cada quien
  const ROTOS = (r, k) => k >= 4 || (k >= 3 && r >= 2) || r >= 6 ? 2 : 1;   // puentes sin riel en el cruce r, con k vagonetas
  const P_ROTO = .5, P_FALSA = .15;                 // qué tan seguido avisa un túnel roto y qué tan seguido uno bueno da una falsa alarma
  const TIPOS = ['murcielagos', 'piedras', 'farol'];
  // Máquinas: t0..t1 = cuándo eligen (s), ve = ven una pista, cambia = cambian de idea si la pista sale en su túnel después de elegir.
  // El nivel 3 no es de nadie: es la "persona atenta" que usan las pruebas (espera a ver si hay pistas y casi siempre las ve).
  const NIV = [
    { t0: .5, t1: 2.3, ve: 0, cambia: 0 },
    { t0: .8, t1: 2.9, ve: .35, cambia: .3 },
    { t0: 1.2, t1: 3.4, ve: .7, cambia: .6 },
    { t0: 3.1, t1: 3.5, ve: .9, cambia: 1 }
  ];
  const NOMB = ['izquierda', 'centro', 'derecha'];
  const sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  // x del riel del ramal b (-1, 0, 1) a la altura z
  function via(b, z) {
    if (z >= 0 || !b) return 0;
    if (z >= ZB) return b * XS * sm(z / ZB);
    if (z >= ZC) return b * (XS + (XC - XS) * sm((z - ZB) / (ZC - ZB)));
    if (z >= ZF) return b * XC;
    if (z >= ZM) return b * XC * (1 - sm((z - ZF) / (ZM - ZF)));
    return 0;
  }
  const rumbo = (b, z) => Math.atan2(via(b, z + .12) - via(b, z - .12), .24);   // giro de una vagoneta que va hacia -z
  const baraja = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; } return l; };
  const rr = (a, b) => a + (b - a) * Math.random();

  // Lo que este juego le agrega a las pantallas comunes.
  const CSS = `
.vg-raiz .mn-emb, .vg-raiz .mn-palo { display: none !important; }
.vg-chip { padding-bottom: 7px !important; } .vg-chip .mn-bar { display: none; }
.vg-cas { display: flex; gap: 3px; margin-left: 1px; }
.vg-cas i { position: relative; display: block; width: 17px; height: 11px; margin-top: 2px; border-radius: 9px 9px 2px 2px; background: #ffc93d; box-shadow: inset 0 -2px 0 #e3a100; transition: background .3s, transform .3s, opacity .3s; }
.vg-cas i::before { content: ''; position: absolute; left: -2px; right: -2px; bottom: -2px; height: 3px; border-radius: 2px; background: #e3a100; }
.vg-cas i::after { content: ''; position: absolute; left: 6px; top: 2px; width: 5px; height: 4px; border-radius: 50%; background: #fff6c8; }
.vg-cas i.vg-ido { background: #d8cbbf; box-shadow: none; opacity: .5; transform: scale(.85); }
.vg-cas i.vg-ido::before { background: #c9b9ab; } .vg-cas i.vg-ido::after { display: none; }
.vg-cas i.vg-pierde { animation: vg-pierde .6s cubic-bezier(.2, 1.5, .4, 1); }
.mn-chip.mn-out .vg-cas { display: none; }
.vg-reloj { position: absolute; left: 50%; top: max(66px, calc(env(safe-area-inset-top, 0px) + 56px)); transform: translateX(-50%); display: flex; align-items: center; gap: 12px; background: var(--pan); border-radius: 99px; padding: 6px 20px 6px 7px; box-shadow: 0 4px 0 var(--borde), var(--sombra); white-space: nowrap; transition: opacity .25s, transform .25s; }
.vg-reloj.vg-fuera { opacity: 0; transform: translate(-50%, -12px); }
.vg-anillo { position: relative; width: 50px; height: 50px; flex: none; }
.vg-anillo svg { position: absolute; inset: 0; transform: rotate(-90deg); }
.vg-anillo circle { fill: none; stroke-width: 6; }
.vg-anillo b { position: absolute; inset: 0; display: grid; place-items: center; font: 600 25px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.vg-reloj.vg-apura .vg-anillo b { color: #e2501c; animation: vg-late .5s ease-in-out infinite; }
.vg-txt { display: grid; gap: 1px; }
.vg-txt b { font: 600 20px/1.05 Fredoka, Nunito, sans-serif; }
.vg-txt span { font: 700 13.5px/1.1 Nunito, sans-serif; color: var(--dim); }
.vg-txt span.vg-peligro { color: #e2501c; }
.vg-boca { position: absolute; left: 0; top: 0; display: flex; gap: 3px; padding: 4px; min-width: 30px; min-height: 30px; justify-content: center; border-radius: 99px; background: rgba(255, 251, 246, .93); box-shadow: 0 3px 0 rgba(0, 0, 0, .18); will-change: transform; transition: opacity .2s; }
.vg-boca i { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--c); border: 2px solid #fff; font: 600 12px/1 Fredoka, Nunito, sans-serif; font-style: normal; color: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .3); animation: vg-pop .3s cubic-bezier(.2, 1.6, .4, 1); }
.vg-boca:empty { opacity: 0; }
.vg-nom { position: absolute; left: 0; top: 0; will-change: transform; font: 600 13.5px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border: 2.5px solid #fff; border-radius: 99px; padding: 4px 10px 5px; box-shadow: 0 3px 8px rgba(30, 10, 30, .4); white-space: nowrap; }
.vg-nom::after { content: ''; position: absolute; left: 50%; bottom: -8px; margin-left: -6px; border: 6px solid transparent; border-top: 7px solid #fff; border-bottom: 0; }
.vg-nom em { font-style: normal; margin-left: 5px; }
.vg-nom.vg-ld::after, .vg-nom.vg-li::after { top: 50%; bottom: auto; margin: -6px 0 0; border: 6px solid transparent; }
.vg-nom.vg-ld::after { left: -8px; border-right: 7px solid #fff; border-left: 0; }
.vg-nom.vg-li::after { left: auto; right: -8px; border-left: 7px solid #fff; border-right: 0; }
.vg-tac { position: absolute; left: 0; right: 0; bottom: max(10px, env(safe-area-inset-bottom, 0px)); display: flex; justify-content: center; gap: 26px; pointer-events: none; transition: opacity .25s, transform .25s; }
.vg-tac.vg-fuera { opacity: 0; transform: translateY(20px); }
.vg-gru { display: flex; gap: 9px; pointer-events: auto; }
.vg-bt { position: relative; display: grid; place-items: center; align-content: center; gap: 1px; width: 118px; height: 76px; border-radius: 22px; background: rgba(255, 251, 246, .94) !important; border: 3.5px solid var(--c) !important; box-shadow: 0 5px 0 rgba(40, 20, 40, .35); color: var(--ink) !important; font: 600 15px/1 Fredoka, Nunito, sans-serif !important; touch-action: none; transition: transform .08s, background .15s, box-shadow .08s; }
.vg-bt svg { width: 30px; height: 30px; }
.vg-bt.vg-si { background: var(--c) !important; color: #fff !important; transform: translateY(3px); box-shadow: 0 2px 0 rgba(40, 20, 40, .35); }
.vg-tac.vg-quieto .vg-bt { opacity: .55; }
.vg-tac.vg-dos .vg-bt { width: 86px; height: 66px; font-size: 13px !important; }
.vg-tac.vg-dos { justify-content: space-between; padding: 0 max(12px, env(safe-area-inset-left, 0px)); }
.vg-teclas { position: absolute; left: 50%; bottom: max(14px, env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; gap: 14px; transition: opacity .25s; }
.vg-teclas.vg-fuera { opacity: 0; }
.vg-tec { display: flex; align-items: center; gap: 5px; background: rgba(255, 251, 246, .9); border-radius: 99px; padding: 5px 12px 5px 6px; box-shadow: 0 3px 0 rgba(0, 0, 0, .2); font: 700 13px/1 Nunito, sans-serif; color: var(--dim); }
.vg-tec i { width: 14px; height: 14px; border-radius: 50%; background: var(--c); }
.vg-tec kbd { display: inline-grid; place-items: center; min-width: 24px; height: 24px; padding: 0 5px; border-radius: 7px; background: #fff; border: 1.5px solid #e2cfbf; box-shadow: 0 2px 0 #e2cfbf; font: 600 13px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.vg-negro { position: absolute; inset: 0; background: #07050a; opacity: 0; pointer-events: none; }
.vg-cartel { position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%); text-align: center; font: 600 clamp(40px, 11vh, 92px)/1 Fredoka, Nunito, sans-serif; color: #ffd23f; -webkit-text-stroke: 9px #2b1f2a; paint-order: stroke fill; text-shadow: 0 8px 0 rgba(20, 10, 20, .35); white-space: nowrap; animation: vg-cartel 1.9s cubic-bezier(.2, 1.4, .4, 1) both; pointer-events: none; }
.vg-cartel small { display: block; font-size: .4em; margin-bottom: .15em; color: #fff; -webkit-text-stroke-width: 6px; }
.vg-cartel.vg-verde { color: #4be08f; } .vg-cartel.vg-rojo { color: #ff6a55; }
.mn.vg-podio .vg-tac, .mn.vg-podio .vg-teclas, .mn.vg-podio .vg-reloj { display: none; }
@keyframes vg-pop { from { transform: scale(.2); } }
@keyframes vg-late { 50% { transform: scale(1.18); } }
@keyframes vg-pierde { 0% { transform: scale(1.6) rotate(-12deg); } 100% { transform: scale(.85); } }
@keyframes vg-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-5deg); } 15% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 25% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 80% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -62%) scale(.94); } }
@media (max-height: 520px) {
  .vg-cas i { width: 13px; height: 9px; } .vg-cas i::after { left: 4px; top: 1px; width: 4px; height: 3px; }
  .vg-reloj { top: 44px; gap: 8px; padding: 3px 14px 3px 4px; } .vg-anillo { width: 38px; height: 38px; } .vg-anillo b { font-size: 19px; }
  .vg-txt b { font-size: 15.5px; } .vg-txt span { font-size: 11.5px; }
  .vg-boca i { width: 18px; height: 18px; font-size: 10px; } .vg-boca { min-width: 24px; min-height: 24px; padding: 3px; }
  .vg-nom { font-size: 11.5px; padding: 3px 8px 4px; }
  .vg-bt { width: 104px; height: 64px; border-radius: 18px; font-size: 13px !important; } .vg-bt svg { width: 25px; height: 25px; }
  .vg-tac.vg-dos .vg-bt { width: 78px; height: 58px; font-size: 12px !important; }
  .vg-tec { font-size: 11.5px; padding: 3px 9px 3px 4px; } .vg-tec kbd { min-width: 20px; height: 20px; font-size: 11px; }
  .vg-cartel { -webkit-text-stroke-width: 7px; }
}
@media (prefers-reduced-motion: reduce) { .vg-cartel, .vg-boca i { animation: none; } }`;
  let hojas = 0, hoja = null;
  function estilo(k) {
    hojas += k;
    if (hojas > 0 && !hoja) { hoja = document.createElement('style'); hoja.textContent = CSS; document.head.appendChild(hoja); }
    else if (hojas <= 0 && hoja) { hoja.remove(); hoja = null; hojas = 0; }
  }
  const FLECHA = ['<svg viewBox="0 0 32 32"><path d="M20 6 9 16l11 10" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    '<svg viewBox="0 0 32 32"><path d="M6 21 16 10l10 11" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    '<svg viewBox="0 0 32 32"><path d="M12 6l11 10-11 10" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>'];
  const FL = ['◀', '▲', '▶'];

  MINI.registra({ id: 'vagonetas', n: 'Vagonetas de la Mina', d: 'En cada cruce elige un túnel: a uno le falta el riel y quien lo elige se cae al pozo. Gana quien siga rodando al final.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(50, 16 / 9, .3, 260);
    const CAS = CASCOS(n);
    const P = jug.map((j, i) => ({ j, i, hum: j.humano, per: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 3), cas: CAS, vivo: true, el: -1, tEl: -1, auto: false, fila: i, x: 0, z: ZE, cae: null, caidas: 0, tF: 0, rF: 0, ia: { tDec: 0, ve: [0, 0, 0], listo: false } }));
    const PER = P.filter(p => p.per);
    let fase = pr || X.demo ? 'llega' : 'intro', t = 0, tf = 0, tv = 0, ronda = 0, zL = 13, v = 0, lento = 1, tLento = 0, hecho = false, orden = null, finOk, V = null, ganador = null, tRem = 0, podioYa = false, trampa = null, prisa = false, nResc = 0, tope = false;
    const R = { roto: [0, 0, 0], zR: [-1e9, -1e9, -1e9], pista: [null, null, null], nb: 1, rescate: false, vivos: [], cayeron: [], tUlt: 99, tTodos: -1, zStop: 0, frena: false, ola: ZC + 3 };
    const fin = new Promise(r => { finOk = r; }), fuera = [];

    /* ---------- cada cruce ---------- */
    function nuevaRonda() {
      ronda++; tf = 0; if (ronda > 1) fase = 'llega';
      const vs = P.filter(p => p.vivo); R.vivos = vs; R.cayeron = []; R.rescate = false; R.frena = false; R.tUlt = 99; R.tTodos = -1; R.ola = ZC + 3;
      baraja(vs.slice()).forEach((p, k) => { p.fila = k; p.el = -1; p.tEl = -1; p.auto = false; p.cae = null; });
      R.nb = ROTOS(ronda, vs.length);
      const ks = baraja([0, 1, 2]); R.roto = [0, 0, 0]; for (let k = 0; k < R.nb; k++) R.roto[ks[k]] = 1;
      if (trampa) { R.roto = trampa.slice(); R.nb = R.roto.reduce((a, b) => a + b, 0); trampa = null; }
      for (let k = 0; k < 3; k++) R.zR[k] = R.roto[k] ? ZC - 5 - Math.random() * (ZC - ZF - 9.5) : -1e9;
      R.zMin = Math.min(...R.zR.filter(z => z > -1e8));
      let np = 0; R.pista = [null, null, null];
      for (const k of baraja([0, 1, 2])) if (np < 2 && Math.random() < (R.roto[k] ? P_ROTO : P_FALSA)) { R.pista[k] = { tipo: TIPOS[Math.floor(Math.random() * 3)], t: rr(.7, 3.1), ya: false }; np++; }
      for (const p of vs) if (!p.hum) { const L = NIV[p.niv]; p.ia.tDec = rr(L.t0, L.t1); p.ia.ve = [0, 0, 0]; p.ia.listo = false; }
      if (ronda > 1) { zL = 10; v = V_LLEGA; }
      for (const p of vs) { p.z = zL + p.fila * D; p.x = 0; }
      if (V) V.ronda();
    }
    function eligeTick() {
      for (let k = 0; k < 3; k++) { const q = R.pista[k]; if (q && !q.ya && tf >= q.t) { q.ya = true; if (V) V.pista(k, q.tipo); for (const p of R.vivos) if (!p.hum) iaVe(p, k); } }
      for (const p of R.vivos) if (!p.hum && !p.ia.listo && tf >= p.ia.tDec) { p.ia.listo = true; elige(p, iaElige(p)); }
      const todos = R.vivos.every(p => p.el >= 0);
      if (todos && R.tTodos < 0) R.tTodos = tf;
      if (tf >= T_ELIGE || (todos && tf - R.tTodos >= T_YA && tf >= 1.1)) cierra();
    }
    function iaVe(p, k) { const L = NIV[p.niv]; if (Math.random() < L.ve) { p.ia.ve[k] = 1; if (p.ia.listo && p.el === k && Math.random() < L.cambia) elige(p, iaElige(p)); } }
    function iaElige(p) { const l = [0, 1, 2].filter(k => !p.ia.ve[k]), o = l.length ? l : [0, 1, 2]; return o[Math.floor(Math.random() * o.length)]; }
    function elige(p, k) { if (fase !== 'elige' || !p.vivo || p.el === k) return; p.el = k; p.tEl = tf; if (V) V.elige(p, k); }
    function cierra() {
      for (const p of R.vivos) if (p.el < 0) { p.el = Math.floor(Math.random() * 3); p.auto = true; if (V) V.elige(p, p.el, true); }
      fase = 'entra'; tf = 0;
      const malos = R.vivos.filter(p => R.roto[p.el]);
      R.rescate = malos.length === R.vivos.length && malos.every(p => p.cas === 1);
      if (R.rescate) { nResc++; R.zStop = -1e9; for (const p of R.vivos) R.zStop = Math.max(R.zStop, R.zR[p.el] + .3 - p.fila * D); }
      if (V) V.entra();
    }
    function cae(p) {
      p.cae = { t: 0, x: p.x, y: 0, z: p.z, vz: -v * .85, vy: .6, rx: 0, wr: 1.3 + Math.random() * .8, rz: 0, wz: (Math.random() - .5) * 1.6, suelo: false, ts: 0 };
      p.caidas++; p.cas--; R.cayeron.push(p); R.tUlt = 0;
      let lugar = 0; if (p.cas <= 0) { p.vivo = false; p.tF = t; p.rF = ronda; fuera.push(p); lugar = n - fuera.length + 1; }
      if (R.cayeron.length === 1 || (p.per && R.cayeron.filter(q => q.per).length === 1)) tLento = R.cayeron.length === 1 ? 1.05 : .75;
      if (V) V.cae(p, lugar);
    }
    function remata(g) {
      fase = 'remate'; tRem = 0; ganador = g;
      const quedan = P.filter(p => p.vivo && p !== g).sort((a, b) => b.cas - a.cas || a.caidas - b.caidas || Math.random() - .5);
      orden = [g.i, ...quedan.map(p => p.i), ...fuera.slice().reverse().map(p => p.i)];
      if (pr) { hecho = true; finOk(orden); return; }
      // quien gana aparece (tras un fundido) llegando al otro lado, donde esperan Frida y Baileys
      g.cae = null; g.el = 1; g.fila = 0; zL = ZF - 1; v = 5.5; g.z = zL; g.x = 0; R.vivos = [g];
      if (V) V.gana(g, true);
    }
    function finRonda() {
      const vs = P.filter(p => p.vivo);
      if (vs.length <= 1) return remata(vs[0] || fuera[fuera.length - 1], true);
      if (ronda >= RMAX) { tope = true; vs.sort((a, b) => b.cas - a.cas || a.caidas - b.caidas || Math.random() - .5); return remata(vs[0], true); }
      nuevaRonda();
    }

    /* ---------- un paso ---------- */
    function paso(dt) {
      if (tLento > 0) { tLento -= dt; lento += (.24 - lento) * Math.min(1, dt * 14); } else lento += (1 - lento) * Math.min(1, dt * 3.5);
      const h = dt * lento; t += dt; tf += dt; R.tUlt += dt;
      let vT = 0;
      if (fase === 'llega') { vT = clamp(Math.sqrt(12 * Math.max(0, zL - ZCH)), V_CREEP, V_LLEGA); if (zL <= ZCH + .02) { fase = 'elige'; tf = 0; if (V) V.eligeYa(); } }
      else if (fase === 'elige') { vT = V_CREEP; eligeTick(); }
      else if (fase === 'entra') { vT = V_VA; if (zL <= ZB - .9) { fase = 'oscuro'; tf = 0; if (V) V.oscuro(); } }
      else if (fase === 'oscuro') { vT = V_OSC; if (tf >= T_OSC) { fase = 'revela'; tf = 0; if (V) V.revela(); } }
      else if (fase === 'revela') {
        vT = 7.5;
        // se acaba cuando ya cayeron (y tocaron fondo) todos los que iban por un puente roto y la primera pasó todas las roturas
        let listos = zL < R.zMin - 1.2 && tLento <= 0; for (const p of R.vivos) if (p.cae ? !p.cae.suelo || p.cae.ts < .7 : R.roto[p.el] || p.z > ZC - 1.2) listos = false;
        if (R.rescate) { if (v < .05 && zL - R.zStop < .08) { fase = 'rescate'; tf = 0; if (V) V.rescate(); } }
        else if (listos) { const vs = P.filter(p => p.vivo); if (vs.length <= 1) remata(vs[0] || fuera[fuera.length - 1]); else { fase = 'alivio'; tf = 0; if (V) V.alivio(); } }
      }
      else if (fase === 'rescate') { vT = 0; if (tf >= T_RESC) { fase = 'sale'; tf = 0; if (V) V.sale(); } }
      else if (fase === 'alivio') { vT = 4.5; if (tf >= T_ALIVIO) { fase = 'sale'; tf = 0; if (V) V.sale(); } }
      else if (fase === 'sale') { vT = V_VA; if (tf >= T_SALE) return finRonda(); }
      else if (fase === 'remate') vT = Math.max(0, 5.5 * (1 - tRem / 1.5));
      const a = vT > v ? ACEL : FRENO; v += clamp(vT - v, -a * h, a * h);
      if (R.rescate && fase === 'revela') { const qd = Math.max(0, zL - R.zStop); if (qd < 6) { R.frena = true; v = Math.min(v, Math.sqrt(2 * 11 * qd)); } }
      zL -= v * h;
      if (fase === 'revela' || fase === 'oscuro' || fase === 'alivio' || fase === 'sale' || fase === 'remate') R.ola = Math.min(R.ola, fase === 'oscuro' ? ZC + 3 : zL - ADELANTE);
      const caen = [];
      for (const p of R.vivos) {
        if (p.cae) {
          const c = p.cae; if (c.suelo) { c.ts += dt; continue; } c.t += h;
          c.vy -= GRAV * h; c.y += c.vy * h; c.z += c.vz * h; c.vz *= 1 - .35 * h; c.rx = Math.min(c.rx + c.wr * h * (1.4 + c.t * 2), 2.6); c.rz += c.wz * h;
          if (c.y <= FONDO + .7) { c.y = FONDO + .7; c.suelo = true; if (V) V.suelo(p); }
          continue;
        }
        p.z = zL + p.fila * D; p.x = via(p.el >= 0 ? p.el - 1 : 0, p.z);
        if (fase === 'revela' && !R.rescate && p.el >= 0 && R.roto[p.el] && p.z <= R.zR[p.el] + .55) caen.push(p);
      }
      if (caen.length) { caen.sort((a, b) => (a.z - R.zR[a.el]) - (b.z - R.zR[b.el]) || Math.random() - .5); caen.forEach(cae); }
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'elige') for (const p of P) if (p.hum && p.vivo) {
        const e = X.ent.leer(p.i);
        if (e.x < -.55) elige(p, 0); else if (e.x > .55) elige(p, 2); else if (e.y < -.55 || e.y > .55 || e.ap) elige(p, 1);
      } else if (!pr) for (const p of PER) X.ent.leer(p.i);
      if (fase !== 'intro' && fase !== 'cuenta' && fase !== 'podio' && !hecho) {
        const rap = !pr && !X.demo && PER.length && !PER.some(p => p.vivo) && fase !== 'remate' ? 2 : 1;
        if (rap > 1 && !prisa) { prisa = true; X.ui.aviso('Avance rápido', '#6b7a8c', 1600); }
        for (let k = 0; k < rap && !hecho && fase !== 'remate'; k++) paso(dt);
      }
      if (fase === 'remate' && !pr) {
        tRem += dt; paso(dt);
        if (tRem > 3.6 && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: (i, k) => { const p = P[i]; return k === 0 ? (p.caidas ? (p.cas === 1 ? 'Le quedó 1 casco' : 'Le quedaron ' + p.cas + ' cascos') : '¡Nunca se cayó!') : p.vivo ? 'Le quedó ' + p.cas + (p.cas === 1 ? ' casco' : ' cascos') : 'Fuera en el cruce ' + p.rF; } }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const K = X.K, ui = X.ui, son = X.son, conDom = !X.demo, hud = ui.hud(), ch = MINI.chispas(esc, 560);
      const d = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), propios = [], tmp = [], ejeY = new T.Vector3(0, 1, 0);
      const quita = []; let W = 1280, Hh = 720, sac = 0, pod = null, tConf = 0, tClac = 0, dClac = 0, tGota = 1, tCruj = 0;
      let sem = 11; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647, ra = (a, b) => a + (b - a) * rnd();
      const geo = g => { tmp.push(g); return g; };
      if (conDom) { estilo(1); X.dom.classList.add('vg-raiz'); }
      esc.background = new T.Color('#0b0810'); esc.fog = new T.Fog('#120c18', 24, 86); esc.environment = X.env;
      const hemi = new T.HemisphereLight('#ffe1bd', '#2c2040', 1.35), sol = new T.DirectionalLight('#ffe2bf', 1.5), luzT = new T.PointLight('#ffb35a', 26, 15, 1.4);
      sol.position.set(5, 14, 10); esc.add(hemi, sol, luzT);

      /* ---------- piezas fundidas en una sola malla, con el color (y la luz) en los vértices ---------- */
      const pz = (g, c, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix(); return { g, c, m: d.matrix.clone() }; };
      function funde(ps) {
        let nv = 0; const gs = ps.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); g.applyMatrix4(p.m); nv += g.attributes.position.count; return g; });
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), co = new Float32Array(nv * 3), uv = gs.every(g => g.attributes.uv) ? new Float32Array(nv * 2) : null; let o = 0;
        ps.forEach((p, u) => {
          const a = gs[u].attributes, k = a.position.count; pos.set(a.position.array, o * 3); nor.set(a.normal.array, o * 3); if (uv) uv.set(a.uv.array, o * 2);
          if (p.c != null) col.set(p.c);
          for (let i = 0; i < k; i++) { if (p.cf) p.cf(col, a.position.getX(i), a.position.getY(i), a.position.getZ(i)); co[(o + i) * 3] = col.r; co[(o + i) * 3 + 1] = col.g; co[(o + i) * 3 + 2] = col.b; }
          o += k; gs[u].dispose();
        });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(co, 3)); if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2)); propios.push(g); return g;
      }
      // luz horneada: faroles y cristales alumbran la roca una sola vez, al armar la escena
      const LUZ = [], cL = new T.Color(), lz = [0, 0, 0];
      const foco = (x, y, z, c, i, r) => { cL.set(c); LUZ.push({ x, y, z, r: cL.r, g: cL.g, b: cL.b, i, r2: r * r }); };
      function luzEn(x, y, z, nx, ny, nz) {
        const k = clamp(-y / 38, 0, 1), sube = ny * .5 + .5;
        let r = .13 - .07 * k + .05 * sube, g = .11 - .06 * k + .045 * sube, b = .18 - .08 * k + .05 * sube;
        for (const L of LUZ) {
          const dx = L.x - x, dy = L.y - y, dz = L.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > L.r2 * 16) continue;
          const dd = Math.sqrt(d2) || 1, lam = Math.max(0, (dx * nx + dy * ny + dz * nz) / dd) * .75 + .25, a = 1 + d2 / L.r2, q = L.i * lam / (a * a);
          r += L.r * q; g += L.g * q; b += L.b * q;
        }
        lz[0] = r; lz[1] = g; lz[2] = b; return lz;
      }
      function hornea(g, k = 1) {
        const p = g.attributes.position, nm = g.attributes.normal, c = g.attributes.color;
        for (let i = 0; i < p.count; i++) { const l = luzEn(p.getX(i), p.getY(i), p.getZ(i), nm.getX(i), nm.getY(i), nm.getZ(i)); c.setXYZ(i, c.getX(i) * (l[0] * k + (1 - k)), c.getY(i) * (l[1] * k + (1 - k)), c.getZ(i) * (l[2] * k + (1 - k))); }
        return g;
      }
      const mRoca = new T.MeshBasicMaterial({ vertexColors: true }), mBase = new T.MeshBasicMaterial({ vertexColors: true }), mTun = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
      const mPieza = new T.MeshLambertMaterial({ vertexColors: true });
      propios.push(mRoca, mBase, mTun, mPieza);
      const malla = (g, m, gr = esc) => { const o = new T.Mesh(g, m); o.matrixAutoUpdate = false; o.updateMatrix(); gr.add(o); return o; };
      // la sala del cruce (A) y la del pozo (B) nunca se ven juntas: se dibuja solo la que toca (los túneles, siempre)
      const grA = new T.Group(), grB = new T.Group(); esc.add(grA, grB); grB.visible = false;

      /* ---------- texturas pintadas aquí: el letrero de la mina, las flechas de los túneles y los números del podio ---------- */
      const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x2 = cv.getContext('2d');
      const FUENTE = 'Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
      {
        // el letrero: tabla oscura con marco y clavos, letras claras
        x2.fillStyle = '#3a2a1c'; x2.fillRect(0, 0, 512, 128); x2.fillStyle = '#4a3624'; for (let i = 0; i < 4; i++) x2.fillRect(0, 8 + i * 30, 512, 3);
        x2.strokeStyle = '#8a6a44'; x2.lineWidth = 5; x2.strokeRect(9, 9, 494, 110); x2.fillStyle = '#c9a877'; for (const [a, b] of [[20, 20], [492, 20], [20, 108], [492, 108]]) { x2.beginPath(); x2.arc(a, b, 5, 0, TAU); x2.fill(); }
        x2.font = '600 62px ' + FUENTE; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillStyle = '#20160e'; x2.fillText('MINAS SINCHI', 258, 71); x2.fillStyle = '#fff3d6'; x2.fillText('MINAS SINCHI', 256, 68);
        // flechas: tablita clara con la flecha pintada
        for (let k = 0; k < 3; k++) {
          const ox = k * 128, oy = 128; x2.fillStyle = '#e9cf9c'; x2.beginPath(); x2.roundRect(ox + 6, oy + 6, 116, 116, 22); x2.fill(); x2.strokeStyle = '#9a6a3c'; x2.lineWidth = 6; x2.stroke();
          x2.save(); x2.translate(ox + 64, oy + 64); x2.rotate([-PI / 2, 0, PI / 2][k]); x2.fillStyle = '#e2501c'; x2.beginPath(); x2.moveTo(0, -40); x2.lineTo(34, 2); x2.lineTo(14, 2); x2.lineTo(14, 38); x2.lineTo(-14, 38); x2.lineTo(-14, 2); x2.lineTo(-34, 2); x2.closePath(); x2.fill(); x2.restore();
        }
        // números del podio
        const pc = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'], tc = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'];
        for (let k = 0; k < 4; k++) { const ox = k * 128 + 64, oy = 256 + 64; x2.fillStyle = pc[k]; x2.beginPath(); x2.arc(ox, oy, 60, 0, TAU); x2.fill(); x2.fillStyle = '#ffffff'; x2.beginPath(); x2.arc(ox, oy, 48, 0, TAU); x2.fill(); x2.fillStyle = tc[k]; x2.font = '600 70px ' + FUENTE; x2.fillText(String(k + 1), ox, oy + 5); }
        // brillo redondo para faroles y cristales
        const gr = x2.createRadialGradient(64, 448, 0, 64, 448, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x2.fillStyle = gr; x2.fillRect(0, 384, 128, 128);
      }
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; propios.push(tx);
      const parche = (w, h, u0, v0, u1, v1) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u0 + u.getX(i) * (u1 - u0)) / 512, 1 - (v1 - u.getY(i) * (v1 - v0)) / 512); return g; };
      const mTex = new T.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: .05 }); propios.push(mTex);
      const mBri = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexColors: true, opacity: .34 }); propios.push(mBri);
      const gBri = geo(parche(1, 1, 2, 386, 126, 510));
      const brillos = []; const brillo = (x, y, z, s, c, ry = 0) => { brillos.push(pz(gBri, c, x, y, z, 0, ry, 0, s, s, 1)); };

      /* ---------- la roca ---------- */
      const ROC = ['#8f89a8', '#a59fbf', '#7d7896', '#9b8fae', '#857c9c'];
      const roca = (c, x, y, z) => { const nz = KIT.noise(x * .18, y * .32, z * .18), q = KIT.noise(x * .7 + 3, y * .7, z * .7); c.set(ROC[(Math.floor(y * .35 + nz * 2.2) % 5 + 5) % 5]); c.multiplyScalar(.82 + q * .35); };
      // una pared: una rejilla con relieve y, si hace falta, agujeros en arco (las bocas de los túneles)
      function pared(x0, x1, y0, y1, z, dir, paso, huecos, amp, cf) {
        const nx = Math.ceil((x1 - x0) / paso), ny = Math.ceil((y1 - y0) / paso), pos = [], idx = [], dentro = (x, y) => huecos.some(h => Math.abs(x - h.x) < h.w / 2 && y > h.y0 - .4 && (y < h.y0 + h.hs || Math.hypot(x - h.x, y - h.y0 - h.hs) < h.w / 2));
        const cerca = (x, y) => { let m = 9; for (const h of huecos) { const yy = clamp(y, h.y0, h.y0 + h.hs); m = Math.min(m, Math.max(0, Math.hypot(x - h.x, y - yy) - h.w / 2)); } return m; };
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, y = y0 + (y1 - y0) * j / ny, k = Math.min(1, cerca(x, y) / 1.6), r = (KIT.noise(x * .3, y * .3, z * .2) * .8 + KIT.noise(x * .9, y * .9, z) * .3) * amp * k; pos.push(x, y, z + dir * r); }
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1, cx = x0 + (x1 - x0) * (i + .5) / nx, cy = y0 + (y1 - y0) * (j + .5) / ny; if (dentro(cx, cy)) continue; if (dir > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        const ng = g.toNonIndexed(); g.dispose(); const p = ng.attributes.position, cs = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) { (cf || roca)(col, p.getX(i), p.getY(i), p.getZ(i)); cs[i * 3] = col.r; cs[i * 3 + 1] = col.g; cs[i * 3 + 2] = col.b; }
        ng.setAttribute('color', new T.BufferAttribute(cs, 3)); propios.push(ng); return ng;
      }
      // un túnel o una sala: un perfil (lista de [x, y]) estirado a lo largo de z, con relieve
      function concha(perfil, z0, z1, nz, amp) {
        const np = perfil.length, pos = [], idx = [];
        for (let i = 0; i <= nz; i++) { const z = z0 + (z1 - z0) * i / nz; for (const [x, y] of perfil) { const r = KIT.noise(x * .21, y * .21, z * .21) * amp + KIT.noise(x * .7, y * .7, z * .7) * amp * .35, m = Math.hypot(x, Math.max(0, y - 1)) || 1; pos.push(x + x / m * r * 1.6, y + (y > 1 ? Math.max(0, y - 1) / m * r * 1.6 : 0), z + r * .8); } }
        for (let i = 0; i < nz; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; idx.push(a, a + 1, b, a + 1, b + 1, b); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        // las caras (y sus normales) deben mirar hacia adentro, hacia el eje de la sala
        let s = 0; { const q = g.attributes.position, nn = g.attributes.normal; for (let i = 0; i < q.count; i += 7) s += -(q.getX(i) * nn.getX(i) + (q.getY(i) - 3) * nn.getY(i)); }
        if (s < 0) { for (let i = 0; i < idx.length; i += 3) { const x = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = x; } g.setIndex(idx); g.computeVertexNormals(); }
        const ng = g.toNonIndexed(); g.dispose(); const p = ng.attributes.position, cs = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) { roca(col, p.getX(i), p.getY(i), p.getZ(i)); cs[i * 3] = col.r; cs[i * 3 + 1] = col.g; cs[i * 3 + 2] = col.b; }
        ng.setAttribute('color', new T.BufferAttribute(cs, 3)); propios.push(ng); return ng;
      }
      const arco = (rx, ry, n, x0 = 0) => { const l = []; for (let i = 0; i <= n; i++) { const a = i / n * PI, c = Math.cos(a), s = Math.sin(a); l.push([x0 + Math.sign(c) * Math.pow(Math.abs(c), .5) * rx, Math.pow(s, .7) * ry - .4]); } return l; };

      /* ---------- piezas sueltas ---------- */
      const gCaja = geo(new T.BoxGeometry(1, 1, 1)), gRcaja = geo(KIT.rboxGeo(1, 1, 1, .14, 3)), gCil = geo(new T.CylinderGeometry(1, 1, 1, 10)), gCil6 = geo(new T.CylinderGeometry(1, 1, 1, 6)), gBola = geo(new T.SphereGeometry(1, 10, 7)), gBola6 = geo(new T.SphereGeometry(1, 7, 5));
      const gPunta = geo(new T.CylinderGeometry(0, 1, 1, 6)), gCono = geo(new T.ConeGeometry(1, 1, 8)), gToro = geo(new T.TorusGeometry(1, .18, 5, 10));
      const MAD = '#9a6a3c', MAD2 = '#6b4424', MAD3 = '#b98551', FIE = '#5c6470', FIE2 = '#3f4650', PLA = '#dfe6f0', PLA2 = '#c3ccd9';
      const tabla = (l, x, y, z, w, h, dd, c, rx = 0, ry = 0, rz = 0) => l.push(pz(gRcaja, c, x, y, z, rx, ry, rz, w, h, dd));
      // cristales: prismas de seis lados con punta, en racimo
      function cristales(l, x, y, z, s, c1, c2, nx, ny, nz) {
        const q = new T.Quaternion().setFromUnitVectors(ejeY, v3.set(nx, ny, nz).normalize()), e = new T.Euler(), m = new T.Matrix4(), mm = new T.Matrix4(), cnt = 4 + Math.floor(rnd() * 3);
        for (let i = 0; i < cnt; i++) {
          const a = rnd() * TAU, inc = i ? ra(.25, .7) : ra(0, .15), hh = s * (i ? ra(.5, .9) : ra(1, 1.25)), rw = s * (i ? ra(.11, .16) : ra(.17, .21));
          const qq = new T.Quaternion().setFromEuler(e.set(Math.cos(a) * inc, 0, Math.sin(a) * inc)); const qt = q.clone().multiply(qq);
          const base = new T.Vector3(Math.cos(a) * rw * .8, 0, Math.sin(a) * rw * .8).applyQuaternion(q).add(new T.Vector3(x, y, z));
          const dir = new T.Vector3(0, 1, 0).applyQuaternion(qt);
          m.compose(base.clone().addScaledVector(dir, hh * .4), qt, new T.Vector3(rw, hh * .8, rw)); l.push({ g: gCil6, c: c1, m: m.clone() });
          m.compose(base.clone().addScaledVector(dir, hh * .8 + rw * .7), qt, new T.Vector3(rw, rw * 1.4, rw)); l.push({ g: gPunta, c: c2, m: m.clone() });
        }
        mm.identity();
      }
      // farol de mina: gorrito, jaula y foco; el foco se pinta aparte (brilla)
      const farolL = [], focos = [];
      function farol(l, x, y, z, ry = 0, s = 1) {
        l.push(pz(gCono, FIE2, x, y + .25 * s, z, 0, 0, 0, .2 * s, .14 * s, .2 * s), pz(gCil, FIE2, x, y + .15 * s, z, 0, 0, 0, .17 * s, .05 * s, .17 * s), pz(gCil, FIE2, x, y - .2 * s, z, 0, 0, 0, .16 * s, .06 * s, .16 * s));
        for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4 + ry; l.push(pz(gCaja, FIE2, x + Math.cos(a) * .14 * s, y - .02 * s, z + Math.sin(a) * .14 * s, 0, 0, 0, .025 * s, .34 * s, .025 * s)); }
        l.push(pz(gToro, FIE2, x, y + .38 * s, z, 0, ry, 0, .07 * s));
        focos.push({ x, y: y - .02 * s, z, s }); foco(x, y, z, '#ffb35a', 2.4 * s, 4.2 * s); brillo(x, y - .02 * s, z + .05, 1.5 * s, '#ffb35a');
      }

      /* ---------- sala del cruce (de la entrada a las tres bocas) ---------- */
      const BOCAS = [-1, 0, 1].map(b => ({ x: b * XS, w: 2.7, y0: -.1, hs: 1.75 })), BOCAS2 = [-1, 0, 1].map(b => ({ x: b * XC, w: 2.7, y0: -.1, hs: 1.75 }));
      const l1 = [], l2 = [];   // l1: lo que se hornea con luz; l2: madera y fierros (Lambert, también horneada)
      // faroles de la sala (dan la luz horneada)
      for (const [x, z] of [[-7.4, 19], [7.4, 15], [-7.6, 9], [7.6, 3.5], [-7.4, -2.5], [7.2, -6]]) { tabla(l2, x - Math.sign(x) * .1, 1.7, z, .26, 3.4, .26, MAD); tabla(l2, x - Math.sign(x) * .35, 3.3, z, .7, .16, .16, MAD2); farol(l2, x - Math.sign(x) * .62, 2.92, z); }
      for (const b of BOCAS) { farol(l2, b.x + 1.62, 2.55, ZB + .55, 0, .9); }
      foco(0, 6, ZB + 2, '#ffcf8a', 2.4, 6);     // el letrero alumbrado
      foco(0, 3, 12, '#ffb35a', .9, 7);
      // cristales y vetas de plata en las paredes de la sala
      const CRI = [['#b892ff', '#efe2ff'], ['#6fe3ff', '#e2fbff'], ['#ff8fd0', '#ffe3f4'], ['#8dffb8', '#e6fff0']];
      const sala1 = [[-10.2, 1.2, 14, 1, .3, 0, 1.1, 0], [10, 2.5, 6, -1, .2, 0, 1, 1], [-9.6, 5.2, -2, .8, -.6, .2, .9, 2], [9.4, .6, 18, -1, .4, -.2, 1.2, 3], [-8.4, 6.8, 8, .6, -.9, 0, .8, 1], [7.6, 6.6, -5, -.5, -.8, .3, .9, 0], [-4.4, 4.6, ZB + .4, .2, .1, 1, .7, 2], [4.4, 4.7, ZB + .4, -.2, .1, 1, .65, 3], [-11, .4, 1, 1, .5, 0, 1.3, 1], [10.6, .6, 11, -1, .5, 0, 1.2, 2]];
      for (const [x, y, z, nx, ny, nz, s, c] of sala1) { cristales(l1, x, y, z, s, CRI[c][0], CRI[c][1], nx, ny, nz); foco(x + nx * .8, y + ny * .8 + .4, z + nz * .8, CRI[c][0], 1.5, 3.6); brillo(x + nx * .6, y + .5 * s, z + nz * .6 + .2, 1.9 * s, CRI[c][0]); }
      const vetas = [];
      const qV = new T.Quaternion(), eX = new T.Vector3(1, 0, 0), dV = new T.Vector3(), mV = new T.Matrix4(), sV = new T.Vector3(), pV = new T.Vector3();
      function veta(l, x0, y0, z0, x1, y1, z1, nx) {
        const m = 18, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz), f = rnd() * 9;
        const punto = u => pV.set(x0 + dx * u, y0 + dy * u + Math.sin(u * 7 + f) * L * .06, z0 + dz * u);
        for (let i = 0; i < m; i++) {
          const u = (i + .5) / m, a = punto(u).clone(), b = punto(u + .02); dV.subVectors(b, a).normalize(); qV.setFromUnitVectors(eX, dV);
          sV.set(L / m * .78, .045 + .035 * Math.abs(Math.sin(u * 13 + f)), .07); mV.compose(a, qV, sV); l.push({ g: gBola6, c: i % 4 ? '#a7b1c2' : PLA2, m: mV.clone() });
          if (i % 6 === 2) { l.push(pz(gBola6, PLA, a.x + nx * .05, a.y + ra(-.1, .1), a.z, rnd() * 3, rnd() * 3, 0, ra(.08, .13), ra(.06, .1), ra(.07, .12))); vetas.push([a.x + nx * .14, a.y, a.z]); }
        }
      }
      veta(l1, -10.6, 2.5, 22, -10.2, 4.4, 16.5, 1); veta(l1, 10.3, 3.4, 13, 10.4, 1.9, 7.5, -1); veta(l1, -10.4, 2.2, 4.5, -9.8, 3.9, -1.5, 1); veta(l1, 9.9, 4.8, 1, 9.2, 3.3, -5.5, -1); veta(l1, -2.6, 6.2, ZB + .3, 2.6, 6.8, ZB + .3, 0);

      // el cascarón de la sala, el piso, la pared del fondo con las tres bocas y la de la entrada
      const PERF1 = arco(11.4, 8.6, 26);
      const gS1 = concha(PERF1, ZB - .6, ZE + 1.2, 34, .5);
      const gPiso1 = (() => {
        const g = new T.PlaneGeometry(24, ZE - ZB + 2, 48, Math.round((ZE - ZB + 2) * 1.6)).rotateX(-PI / 2).translate(0, 0, (ZE + ZB) / 2), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), lejos = clamp((Math.abs(x) - 1.3) / 3, 0, 1); p.setY(i, (KIT.noise(x * .5, 0, z * .5) * .25 + KIT.noise(x * 1.6, 1, z * 1.6) * .06) * lejos + clamp((Math.abs(x) - 9.5) * .4, 0, 1.2)); }
        g.computeVertexNormals(); const ng = g.toNonIndexed(); g.dispose(); const q = ng.attributes.position, cs = new Float32Array(q.count * 3);
        for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), nz = KIT.noise(x * .4, 2, z * .4); col.set(nz > .1 ? '#6d5f6e' : '#5f5262'); col.multiplyScalar(.85 + KIT.noise(x * 1.3, 3, z * 1.3) * .3); if (Math.abs(x) < 1.1) col.multiplyScalar(.82); cs[i * 3] = col.r; cs[i * 3 + 1] = col.g; cs[i * 3 + 2] = col.b; }
        ng.setAttribute('color', new T.BufferAttribute(cs, 3)); propios.push(ng); return ng;
      })();
      const gFondo1 = pared(-12.5, 12.5, -.6, 10, ZB, 1, .45, BOCAS, .9);
      const gEntra = pared(-12.5, 12.5, -.6, 10, ZE, -1, .55, [{ x: 0, w: 2.7, y0: -.1, hs: 1.75 }], .9);
      // rocas sueltas al pie de las paredes
      for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, z = ra(ZB + .5, ZE - 1), x = s * ra(9.6, 10.8); l1.push({ g: gBola, c: null, cf: roca, m: pz(gBola, null, x, ra(-.1, .3), z, ra(0, 3), ra(0, 3), 0, ra(.6, 1.3), ra(.4, .8), ra(.6, 1.2)).m }); }
      for (const b of BOCAS) for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; l1.push({ g: gBola, cf: roca, m: pz(gBola, null, b.x + s * ra(1.7, 2.3), ra(.1, 3), ZB + ra(.2, .5), ra(0, 3), ra(0, 3), 0, ra(.45, .8), ra(.35, .6), ra(.3, .5)).m }); }

      // los marcos de madera de las bocas, sus flechas y el letrero de la mina
      const marco = (l, x, z, dir) => {
        for (const s of [-1, 1]) { tabla(l, x + s * 1.46, 1.5, z, .3, 3.1, .3, MAD, 0, 0, s * -.04); tabla(l, x + s * 1.2, 2.82, z + dir * .02, .5, .14, .2, MAD2, 0, 0, s * .75); }
        tabla(l, x, 3.12, z, 3.5, .34, .36, MAD2); for (let i = 0; i < 4; i++) tabla(l, x - 1.05 + i * .7, 3.34, z - dir * .1, .62, .1, .7, i % 2 ? MAD : MAD3);
      };
      for (const b of BOCAS) marco(l2, b.x, ZB + .3, 1);
      marco(l2, 0, ZE - .3, -1);
      const lTex = [];
      BOCAS.forEach((b, k) => { lTex.push(pz(geo(parche(.82, .82, k * 128 + 2, 130, k * 128 + 126, 254)), null, b.x, 3.75, ZB + .56)); tabla(l2, b.x, 3.75, ZB + .48, .9, .9, .1, MAD2); tabla(l2, b.x, 3.42, ZB + .5, .08, .3, .08, FIE2); });
      // letrero de la mina sobre la boca del centro, colgado de dos cadenas
      lTex.push(pz(geo(parche(4.6, 1.15, 0, 0, 512, 128)), null, 0, 5.35, ZB + .62));
      tabla(l2, 0, 5.35, ZB + .54, 4.8, 1.3, .14, '#3a2a1c');
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) l2.push(pz(gToro, FIE, s * 2.1, 6.14 + i * .24, ZB + .55, 0, i % 2 ? PI / 2 : 0, 0, .1, .14, .1));
      // rieles: dos barras de acero sobre durmientes de madera, por cada camino
      const rieles = (l, b, z0, z1, conD = true) => {
        const pasoR = .5; for (let z = z0; z > z1; z -= pasoR) {
          const za = z, zb = Math.max(z1, z - pasoR), xa = via(b, za), xb = via(b, zb), zm = (za + zb) / 2, xm = (xa + xb) / 2, an = Math.atan2(xa - xb, za - zb), L = Math.hypot(xa - xb, za - zb), nx = Math.cos(an), nz = -Math.sin(an);
          for (const s of [-1, 1]) l.push(pz(gCaja, '#9aa3b0', xm + nx * s * .38, .12, zm + nz * s * .38, 0, an, 0, .07, .09, L + .02));
          if (conD && Math.round(z / pasoR) % 2 === 0) l.push(pz(gRcaja, Math.round(z) % 3 ? MAD2 : '#7b5130', xm, .04, zm, 0, an, 0, 1.12, .08, .24));
        }
      };
      rieles(l2, 0, ZE + 6, 0);
      for (const b of [-1, 0, 1]) { rieles(l2, b, 0, ZC + .1); rieles(l2, b, ZF - .2, ZM - .1); }
      rieles(l2, 0, ZM, ZS - 8);
      // el cambio de vía: una caja con su palanca (la palanca se mueve aparte)
      tabla(l2, -1.85, .35, 1.3, .7, .6, .6, FIE2); tabla(l2, -1.85, .68, 1.3, .5, .1, .4, FIE);
      // utilería: cajones, barriles, una vagoneta llena de plata, un pico y una pala
      const cajon = (l, x, y, z, s, ry) => { tabla(l, x, y + .4 * s, z, .8 * s, .8 * s, .8 * s, MAD3, 0, ry); for (const e of [-1, 1]) tabla(l, x, y + .4 * s + e * .3 * s, z, .84 * s, .1 * s, .84 * s, MAD2, 0, ry); };
      cajon(l2, -8.6, 0, 16.4, 1, .3); cajon(l2, -8.2, 0, 15.3, .8, -.2); cajon(l2, -8.5, .8, 15.9, .7, .5); cajon(l2, 8.7, 0, 8.4, .9, .1); cajon(l2, 8.3, 0, -3.6, 1, -.3); cajon(l2, 8.9, .9, -3.4, .7, .2);
      const barril = (l, x, z) => { l.push(pz(gCil, MAD3, x, .45, z, 0, 0, 0, .34, .9, .34)); for (const y of [.18, .72]) l.push(pz(gCil, FIE2, x, y, z, 0, 0, 0, .355, .07, .355)); };
      barril(l2, 8.6, 17.6); barril(l2, 9.2, 16.9); barril(l2, -8.9, 4.6);
      { const x = -8.3, z = 10.4; tabla(l2, x, .75, z, 1.2, .64, 1.5, FIE, 0, .2); tabla(l2, x, .4, z, .95, .14, 1.3, FIE2, 0, .2); for (let i = 0; i < 8; i++) l1.push(pz(gBola6, i % 2 ? PLA : PLA2, x + ra(-.4, .4), 1.1 + ra(0, .2), z + ra(-.5, .5), 0, 0, 0, ra(.14, .24))); for (const s of [-1, 1]) for (const e of [-1, 1]) l2.push(pz(gCil, FIE2, x + s * .5, .2, z + e * .45, 0, 0, PI / 2, .18, .1, .18)); }
      { l2.push(pz(gCil, MAD, 9.6, .7, 12.2, 0, 0, .45, .04, 1.5, .04), pz(gCaja, '#8a93a3', 9.27, 1.34, 12.2, 0, 0, .45, .62, .07, .08)); l2.push(pz(gCil, MAD, 9.6, .7, 12.9, 0, 0, .35, .04, 1.4, .04), pz(gRcaja, '#8a93a3', 9.33, .07, 12.9, 0, 0, .35, .3, .05, .26)); }

      /* ---------- túneles: cajas oscuras entre las dos salas ---------- */
      const lT = [];
      [-1, 0, 1].forEach(b => {
        const xa = b * XS, xb = b * XC, an = Math.atan2(xb - xa, ZC - ZB), L = Math.hypot(xb - xa, ZC - ZB) + .6, xm = (xa + xb) / 2, zm = (ZB + ZC) / 2;
        for (const s of [-1, 1]) lT.push(pz(gCaja, '#140f18', xm + Math.cos(an) * s * 1.38, 1.4, zm - Math.sin(an) * s * 1.38, 0, an, 0, .1, 3.4, L));
        lT.push(pz(gCaja, '#0f0b12', xm, 3.1, zm, 0, an, 0, 2.9, .1, L), pz(gCaja, '#17121b', xm, -.03, zm, 0, an, 0, 2.9, .05, L));
      });
      const gTun = funde(lT); for (let i = 0, c = gTun.attributes.color, p = gTun.attributes.position; i < c.count; i++) { const z = p.getZ(i), k = Math.min(1, Math.min(Math.abs(z - ZB), Math.abs(z - ZC)) / 2.6); c.setXYZ(i, c.getX(i) * (1 - k * .7), c.getY(i) * (1 - k * .7), c.getZ(i) * (1 - k * .7)); }
      malla(gTun, mTun);
      { const g = funde([pz(gCaja, '#0d0a10', 0, 1.4, ZE + 6, 0, 0, 0, 2.9, 3.4, 12)]); malla(g, mTun, grA); }

      /* ---------- la sala del pozo ---------- */
      const XP = 13.2;
      const perf2 = []; { const a = []; for (let y = FONDO - 1; y < -.4; y += 3) a.push([XP, y]); const b = arco(XP, 15.5, 22); const c = []; for (let y = -3; y >= FONDO - 1; y -= 3) c.push([-XP, y]); perf2.push(...a, ...b, ...c); }
      const gS2 = concha(perf2, ZS - .6, ZC + .6, 26, .7);
      const gAcan = pared(-XP - .5, XP + .5, FONDO - 1, 15.5, ZC, -1, .6, BOCAS2, 1.1);
      const gLejos = pared(-XP - .5, XP + .5, FONDO - 1, .05, ZF, 1, .7, [], 1.2);
      const gSalida = pared(-XP - .5, XP + .5, -.2, 15, ZS, 1, .7, [{ x: 0, w: 2.7, y0: -.1, hs: 1.75 }], .9);
      const piso = (x0, x1, z0, z1, y, paso, cf) => {
        const g = new T.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / paso), Math.ceil((z1 - z0) / paso)).rotateX(-PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, y + KIT.noise(x * .45, y, z * .45) * .35 * clamp((Math.abs(x) - 1.5) / 3, .15, 1)); }
        g.computeVertexNormals(); const ng = g.toNonIndexed(); g.dispose(); const q = ng.attributes.position, cs = new Float32Array(q.count * 3);
        for (let i = 0; i < q.count; i++) { cf(col, q.getX(i), q.getY(i), q.getZ(i)); cs[i * 3] = col.r; cs[i * 3 + 1] = col.g; cs[i * 3 + 2] = col.b; }
        ng.setAttribute('color', new T.BufferAttribute(cs, 3)); propios.push(ng); return ng;
      };
      const tierra = (c, x, y, z) => { c.set(KIT.noise(x * .4, 2, z * .4) > .1 ? '#6d5f6e' : '#5f5262'); c.multiplyScalar(.85 + KIT.noise(x * 1.3, 3, z * 1.3) * .3); };
      const gPiso2 = piso(-XP, XP, ZS - .5, ZF, 0, .55, tierra), gHondo = piso(-XP, XP, ZF, ZC, FONDO, .8, (c, x, y, z) => { tierra(c, x, y, z); c.multiplyScalar(.8); });
      // faroles del otro lado y de la salida; cristales en las paredes del pozo (de lejos se ven bajar)
      for (const [x, z] of [[-4.6, ZF - 2], [4.6, ZF - 2], [-2.2, ZS + 1.5], [2.2, ZS + 1.5], [-9, ZF - 8], [9, ZF - 8]]) { tabla(l2, x, 1.25, z, .22, 2.5, .22, MAD); tabla(l2, x - Math.sign(x) * .22, 2.4, z, .6, .14, .14, MAD2); farol(l2, x - Math.sign(x) * .45, 2.05, z, 0, .9); }
      for (const b of BOCAS2) { farol(l2, b.x + 1.62, 2.55, ZC - .55, 0, .9); }
      marco(l2, 0, ZS + .3, 1); for (const b of BOCAS2) marco(l2, b.x, ZC - .3, -1);
      foco(0, 5, ZF - 6, '#ffb35a', 1.2, 8);
      const sala2 = [];
      for (let i = 0; i < 26; i++) { const lado = i % 4, y = ra(FONDO + 3, -2), q = rnd(); let x, z, nx = 0, nz = 0; if (lado === 0) { x = XP - .2; z = ra(ZF + 1, ZC - 1); nx = -1; } else if (lado === 1) { x = -XP + .2; z = ra(ZF + 1, ZC - 1); nx = 1; } else if (lado === 2) { x = ra(-XP + 1, XP - 1); z = ZF + .3; nz = 1; } else { x = ra(-XP + 1, XP - 1); z = ZC - .3; nz = -1; } sala2.push([x, y, z, nx, ra(-.3, .4), nz, ra(.7, 1.3), Math.floor(q * 4)]); }
      sala2.push([-11.6, 4, -24, 1, -.4, 0, 1.2, 0], [11.4, 6, -30, -1, -.3, 0, 1.1, 1], [-8, 9, ZS + .4, .3, -.5, 1, .9, 2], [8.4, 8, ZS + .4, -.3, -.5, 1, 1, 3]);
      for (const [x, y, z, nx, ny, nz, s, c] of sala2) { cristales(l1, x, y, z, s, CRI[c][0], CRI[c][1], nx, ny, nz); foco(x + nx, y + .5, z + nz, CRI[c][0], 1.7, 4.2); brillo(x + nx * .6, y + .5 * s, z + nz * .6 + (nz ? 0 : .1), 2.1 * s, CRI[c][0], nx ? PI / 2 * nx : nz < 0 ? PI : 0); }
      veta(l1, -XP + .3, -6, -20, -XP + .3, -9, -27, 1); veta(l1, XP - .3, -3, -26, XP - .3, -6, -19, -1); veta(l1, -5, -14, ZF + .4, 3, -12, ZF + .4, 0);
      // rocas y vagonetas viejas en el fondo del pozo
      for (let i = 0; i < 30; i++) l1.push({ g: gBola, cf: roca, m: pz(gBola, null, ra(-12, 12), FONDO + ra(-.2, .5), ra(ZF + 1, ZC - 1), ra(0, 3), ra(0, 3), 0, ra(.7, 1.8), ra(.4, 1), ra(.7, 1.6)).m });
      for (const [x, z, r] of [[-3, -22, .6], [5, -28, 2.2], [-8, -29, -1]]) { tabla(l1, x, FONDO + .55, z, 1.2, .6, 1.5, FIE, .4, r, .3); }
      // la jaula del ascensor: así sube la mina a quien se cayó (un cable, una polea, una jaula)
      { const x = 11.2, z = -20; l2.push(pz(gCil, '#8a8f99', x, -8, z, 0, 0, 0, .04, 44, .04), pz(gCil, FIE2, x, 13.6, z, PI / 2, 0, 0, .5, .14, .5)); tabla(l2, x, -7, z, 1.5, .12, 1.5, MAD2); tabla(l2, x, -5.2, z, 1.5, .12, 1.5, MAD2); for (const s of [-1, 1]) for (const e of [-1, 1]) tabla(l2, x + s * .7, -6.1, z + e * .7, .08, 1.9, .08, FIE); }

      /* ---------- los puentes sobre el pozo: tramos que se pueden ocultar más allá de la rotura ---------- */
      const NS = Math.ceil(ZC - ZF), NPo = Math.floor(NS / 3);
      const segL = []; segL.push(pz(gRcaja, MAD3, 0, .04, .26, 0, 0, 0, 1.3, .1, .22), pz(gRcaja, MAD, 0, .04, -.24, 0, 0, 0, 1.3, .1, .22));
      for (const s of [-1, 1]) segL.push(pz(gCaja, '#9aa3b0', s * .38, .14, 0, 0, 0, 0, .07, .09, 1.02), pz(gCaja, MAD2, s * .58, -.14, 0, 0, 0, 0, .14, .26, 1.02));
      const gSeg = funde(segL);
      const posL = []; for (const s of [-1, 1]) { posL.push(pz(gCaja, MAD2, s * .62, -9.2, 0, 0, 0, 0, .2, 18.4, .2)); for (let k = 0; k < 4; k++) posL.push(pz(gCaja, MAD, 0, -1.6 - k * 4.2, 0, 0, 0, s * .66, .1, 1.95, .08)); }
      for (let k = 0; k < 5; k++) posL.push(pz(gCaja, MAD, 0, -.35 - k * 4.2, 0, 0, 0, 0, 1.5, .12, .14));
      posL.push(pz(gCaja, MAD, .95, .55, .2, 0, 0, 0, .1, 1.2, .1), pz(gCaja, MAD2, .8, 1.13, .2, 0, 0, 0, .4, .08, .08));
      const gPos = funde(posL);
      // la punta rota: tablas sueltas, rieles doblados hacia abajo y una soga colgando
      const rotL = [];
      rotL.push(pz(gRcaja, MAD3, -.25, -.06, -.05, .35, .2, -.25, 1.0, .1, .22), pz(gRcaja, MAD, .3, -.38, .1, 1.1, -.3, .2, .8, .1, .22), pz(gRcaja, MAD3, -.4, -.9, -.15, 1.4, .5, .5, .6, .1, .2));
      for (const s of [-1, 1]) { rotL.push(pz(gCaja, '#9aa3b0', s * .38, -.05, -.32, -.5 - s * .1, 0, s * .1, .07, .09, .7), pz(gCaja, '#9aa3b0', s * .4, -.5, -.72, -1.25, 0, s * .2, .07, .09, .6)); rotL.push(pz(gCaja, MAD2, s * .58, -.22, -.1, .3, 0, 0, .14, .26, .5)); }
      rotL.push(pz(gCil, '#c9a877', .5, -1.3, -.3, 0, 0, .1, .03, 2.4, .03));
      const gRot = funde(rotL);
      // el material de los puentes: a oscuras hasta que la luz (la "ola") pasa por ahí
      const uOla = { value: new T.Vector3(ZC + 3, ZC + 3, ZC + 3) }, uOsc = { value: .1 };
      function matPuente(base) {
        base.onBeforeCompile = sh => {
          sh.uniforms.uOla = uOla; sh.uniforms.uOsc = uOsc;
          sh.vertexShader = 'varying vec3 vMu;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\n vMu = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;\n#else\n vMu = (modelMatrix * vec4(transformed, 1.)).xyz;\n#endif');
          sh.fragmentShader = 'uniform vec3 uOla;\nuniform float uOsc;\nvarying vec3 vMu;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            { float o = vMu.x < -${(XC / 2).toFixed(2)} ? uOla.x : vMu.x > ${(XC / 2).toFixed(2)} ? uOla.z : uOla.y;
              float lit = smoothstep(o - 2.2, o + 1.2, vMu.z) * smoothstep(-24., -6., vMu.y);
              diffuseColor.rgb *= mix(uOsc, 1.15, lit) + .5 * lit * exp(-pow(vMu.z - o - 1.3, 2.) * .8); }`);
        };
        propios.push(base); return base;
      }
      const mPuente = matPuente(new T.MeshLambertMaterial({ vertexColors: true }));
      const segs = new T.InstancedMesh(gSeg, mPuente, NS * 3), poss = new T.InstancedMesh(gPos, mPuente, (NPo + 1) * 3);
      segs.frustumCulled = poss.frustumCulled = false; grB.add(segs, poss);
      const rotas = [0, 1, 2].map(() => { const m = new T.Mesh(gRot, mPuente); m.visible = false; grB.add(m); return m; });
      // los focos de los puentes: se prenden cuando pasa la luz
      const FOC = []; for (let k = 0; k < 3; k++) for (let i = 0; i <= NPo; i++) FOC.push({ k, z: ZC - 1.2 - i * 3, x: (k - 1) * XC + .95, on: false, vis: true });
      const gBombi = geo(new T.SphereGeometry(.13, 8, 6)), mBombi = new T.MeshBasicMaterial({ color: '#ffffff' }); propios.push(mBombi);
      const bombis = new T.InstancedMesh(gBombi, mBombi, FOC.length), halos = new T.InstancedMesh(gBri, new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#ffbf66', side: T.DoubleSide }), FOC.length);
      propios.push(halos.material); bombis.frustumCulled = halos.frustumCulled = false; grB.add(bombis, halos);
      const APAG = new T.Color('#3a2a1c'), PREN = new T.Color('#fff1b8');
      function ponPuentes() {
        for (let k = 0; k < 3; k++) {
          const x = (k - 1) * XC, zr = R.zR[k];
          for (let i = 0; i < NS; i++) { const z = ZC - .5 - i, ok = z > zr + .45; d.position.set(x, 0, z); d.rotation.set(0, 0, 0); d.scale.setScalar(ok ? 1 : 0); d.updateMatrix(); segs.setMatrixAt(k * NS + i, d.matrix); }
          for (let i = 0; i <= NPo; i++) { const z = ZC - 1.2 - i * 3, ok = z > zr + .6; d.position.set(x, 0, z); d.scale.setScalar(ok ? 1 : 0); d.updateMatrix(); poss.setMatrixAt(k * (NPo + 1) + i, d.matrix); }
          const m = rotas[k]; m.visible = !!R.roto[k]; if (m.visible) m.position.set(x, 0, zr);
        }
        FOC.forEach((f, i) => { f.vis = f.z > R.zR[f.k] + .6; f.on = false; d.position.set(f.x, 1.05, f.z + .2); d.scale.setScalar(f.vis ? 1 : 0); d.updateMatrix(); bombis.setMatrixAt(i, d.matrix); bombis.setColorAt(i, APAG); d.scale.setScalar(0); d.updateMatrix(); halos.setMatrixAt(i, d.matrix); });
        segs.instanceMatrix.needsUpdate = poss.instanceMatrix.needsUpdate = bombis.instanceMatrix.needsUpdate = halos.instanceMatrix.needsUpdate = true; bombis.instanceColor.needsUpdate = true;
      }

      // todo lo horneado, junto
      for (const g of [gS1, gPiso1, gFondo1, gEntra]) malla(hornea(g), mRoca, grA);
      for (const g of [gS2, gAcan, gLejos, gSalida, gPiso2, gHondo]) malla(hornea(g), mRoca, grB);
      const enA = p => p.m.elements[14] > ZB - .6, enB = p => p.m.elements[14] < ZC + .6;
      for (const [fz, gr] of [[enA, grA], [enB, grB], [p => !enA(p) && !enB(p), esc]]) {
        const a = l1.filter(fz), b = l2.filter(fz), c = brillos.filter(fz);
        if (a.length) malla(hornea(funde(a)), mRoca, gr);
        if (b.length) malla(hornea(funde(b), .85), mBase, gr);
        if (c.length) malla(funde(c), mBri, gr).renderOrder = 3;
      }
      malla(funde(lTex.map(p => Object.assign(p, { c: '#ffffff' }))), new T.MeshBasicMaterial({ map: tx, vertexColors: true }), grA);
      // los focos de los faroles (una sola malla instanciada que titila)
      const mFoco = new T.MeshBasicMaterial({ color: '#ffd27a' }); propios.push(mFoco);
      const focosM = new T.InstancedMesh(geo(new T.SphereGeometry(.12, 8, 6)), mFoco, focos.length); focosM.frustumCulled = false;
      focos.forEach((f, i) => { d.position.set(f.x, f.y, f.z); d.scale.setScalar(f.s); d.updateMatrix(); focosM.setMatrixAt(i, d.matrix); }); esc.add(focosM);
      // la plata brilla: estrellitas que se prenden y se apagan sobre las vetas
      const gEst = geo(new T.PlaneGeometry(.5, .5)), mEst = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#e6f2ff', side: T.DoubleSide }); propios.push(mEst);
      { const u = gEst.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (2 + u.getX(i) * 124) / 512, 1 - (510 - u.getY(i) * 124) / 512); }
      const estrellas = new T.InstancedMesh(gEst, mEst, vetas.length); estrellas.frustumCulled = false; esc.add(estrellas);

      /* ---------- la palanca del cambio de vía ---------- */
      const palanca = new T.Group(); palanca.position.set(-1.85, .72, 1.3); grA.add(palanca);
      { const g = funde([pz(gCil, FIE, 0, .45, 0, 0, 0, 0, .05, .9, .05), pz(gBola, '#e03131', 0, .92, 0, 0, 0, 0, .12)]); const m = new T.Mesh(g, mPieza); palanca.add(m); }

      /* ---------- los faroles de las bocas (para la pista del farol que se apaga) ---------- */
      const FB = focos.slice(6, 9);   // los tres faroles de las bocas de la primera sala
      const gHalo = parche(1, 1, 2, 386, 126, 510); propios.push(gHalo);
      const halosB = BOCAS.map((b, k) => { const m = new T.Mesh(gHalo, new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#ffb35a' })); propios.push(m.material); m.position.set(FB[k].x, FB[k].y, FB[k].z + .15); m.scale.setScalar(1.7); grA.add(m); return m; });
      const pistaV = [0, 1, 2].map(() => ({ tipo: null, t: 0 }));

      /* ---------- murciélagos ---------- */
      const gMur = (() => {
        const l = [pz(gBola, '#2b2236', 0, 0, 0, 0, 0, 0, .1, .09, .14), pz(gBola, '#2b2236', 0, .05, .12, 0, 0, 0, .07)];
        const ala = new T.BufferGeometry(); ala.setAttribute('position', new T.Float32BufferAttribute([0, 0, .06, .42, .08, -.02, 0, 0, -.1, .42, .08, -.02, .3, -.05, -.14, 0, 0, -.1], 3)); ala.computeVertexNormals(); tmp.push(ala);
        l.push(pz(ala, '#3a2e48', .05, 0, 0), pz(ala, '#3a2e48', -.05, 0, 0, 0, 0, 0, -1, 1, 1));
        return funde(l);
      })();
      const mMur = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); propios.push(mMur);
      const NMUR = 14, murs = new T.InstancedMesh(gMur, mMur, NMUR); murs.frustumCulled = false; murs.visible = false; grA.add(murs);
      const MUR = []; for (let i = 0; i < NMUR; i++) MUR.push({ t: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, f: 0 });
      function sueltaMur(k) { const x0 = BOCAS[k].x; MUR.forEach((m, i) => { m.t = -i * .06; m.x = x0 + ra(-.6, .6); m.y = ra(1, 2.4); m.z = ZB - .6; m.vx = ra(-2.6, 2.6); m.vy = ra(1.2, 3.4); m.vz = ra(3.5, 6.5); m.f = ra(0, 6); }); murs.visible = true; }

      /* ---------- vagonetas y muñecos ---------- */
      const mVag = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .15, envMapIntensity: .6 }); propios.push(mVag);
      const gEje = (() => { const l = []; for (const s of [-1, 1]) { l.push(pz(gCil, '#2f343c', s * .52, 0, 0, 0, 0, PI / 2, .22, .1, .22), pz(gCil, '#aeb7c4', s * .58, 0, 0, 0, 0, PI / 2, .08, .04, .08)); for (const a of [0, PI / 2]) l.push(pz(gCaja, '#8a93a3', s * .575, 0, 0, a, 0, 0, .02, .36, .05)); } l.push(pz(gCil, '#2f343c', 0, 0, 0, 0, 0, PI / 2, .04, 1, .04)); return funde(l); })();
      const gHaz = (() => { const g = new T.ConeGeometry(1.5, 6, 18, 1, true).rotateX(PI / 2).translate(0, 0, -3), p = g.attributes.position, cs = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = clamp(1 + p.getZ(i) / 6, 0, 1); cs[i * 3] = k; cs[i * 3 + 1] = k * .78; cs[i * 3 + 2] = k * .45; } g.setAttribute('color', new T.BufferAttribute(cs, 3)); propios.push(g); return g; })();
      const mHaz = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .22, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }); propios.push(mHaz);
      const gSom = new T.CircleGeometry(1, 24).rotateX(-PI / 2), mSomB = { color: '#000000', transparent: true, opacity: .35, depthWrite: false }; propios.push(gSom);
      const gCasco = (() => { const l = [pz(geo(new T.SphereGeometry(1, 18, 9, 0, TAU, 0, PI / 2)), '#ffc93d', 0, 0, 0, 0, 0, 0, .47, .4, .5), pz(gCil, '#ffb81c', 0, .015, .05, 0, 0, 0, .53, .035, .6), pz(gCil, '#e3a100', 0, .37, 0, 0, 0, 0, .08, .08, .42), pz(gCil, FIE2, 0, .2, .45, PI / 2 - .3, 0, 0, .09, .08, .09)]; return funde(l); })();
      const mLente = new T.MeshBasicMaterial({ color: '#fff3c4' }), gLente = new T.CircleGeometry(.085, 14); propios.push(mLente, gLente);
      function vagoneta(p) {
        const c = p.j.col, g = new T.Group(), cuerpo = new T.Group(), l = [];
        const c2 = new T.Color(c).multiplyScalar(.78).getStyle();
        for (const s of [-1, 1]) { tabla(l, s * .62, .92, 0, .12, .78, 1.62, c); tabla(l, 0, .92, s * .78, 1.32, .78, .12, c); }
        tabla(l, 0, .56, 0, 1.24, .1, 1.5, c2);
        for (const s of [-1, 1]) { tabla(l, s * .68, 1.32, 0, .16, .1, 1.78, FIE2); tabla(l, 0, 1.32, s * .84, 1.5, .1, .16, FIE2); for (const e of [-1, 1]) { tabla(l, s * .69, .92, e * .44, .05, .8, .14, FIE2); l.push(pz(gBola6, PLA, s * .72, 1.12, e * .44, 0, 0, 0, .045), pz(gBola6, PLA, s * .72, .72, e * .44, 0, 0, 0, .045)); } }
        tabla(l, 0, .46, 0, .96, .14, 1.36, '#2f343c'); for (const e of [-1, 1]) l.push(pz(gCil, FIE2, 0, .5, e * .88, PI / 2, 0, 0, .1, .14, .1));
        tabla(l, 0, 1.02, -.86, .32, .26, .14, FIE2); l.push(pz(gBola6, '#ffffff', 0, .92, .85, 0, 0, 0, .13, .13, .03));
        const m = new T.Mesh(funde(l), mVag); cuerpo.add(m);
        const lente = new T.Mesh(gLente, mLente); lente.position.set(0, 1.02, -.94); lente.rotation.y = PI; cuerpo.add(lente);
        const haz = new T.Mesh(gHaz, mHaz); haz.position.set(0, 1.02, -.95); haz.rotation.x = -.1; haz.visible = false; cuerpo.add(haz);
        const ejes = [-.5, .5].map(z => { const e = new T.Mesh(gEje, mVag); e.position.set(0, .38, z); cuerpo.add(e); return e; });
        const fig = X.figura(p.j); fig.scale.setScalar(.9); fig.position.set(0, .58, .06); fig.rotation.y = PI; cuerpo.add(fig);
        const F = fig.fig || {};
        if (F.head) { const ca = new T.Mesh(gCasco, mVag); ca.position.set(0, .2, -.02); ca.rotation.x = -.12; F.head.add(ca); const le = new T.Mesh(gLente, mLente); le.scale.setScalar(.85); le.position.set(0, .45, .48); le.rotation.x = -.42; F.head.add(le); }
        const som = new T.Mesh(gSom, new T.MeshBasicMaterial(mSomB)); propios.push(som.material); som.scale.set(.95, 1, 1.15); som.position.y = .03; som.renderOrder = 1; g.add(som);
        g.add(cuerpo); esc.add(g);
        return { g, cuerpo, ejes, fig, F, arms: F.arms || [], haz, som, gesto: '', giro: 0, mira: 0, lean: 0, rueda: 0, sal: 0, vsal: 0, grito: false, polvo: false, mareo: 0, tz: 0 };
      }
      const PV = P.map(vagoneta);
      // polvo: nubecitas sombreadas que se inflan y se desvanecen
      const gNube = (() => { const l = []; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = i ? ra(.5, 1) : 0; l.push(pz(gBola, i % 3 ? '#e9e2ef' : '#cfc5da', Math.cos(a) * r, ra(0, .5) + (i ? 0 : .3), Math.sin(a) * r, 0, 0, 0, ra(.55, .85))); } return funde(l); })();
      const NUBES = [0, 1, 2, 3].map(() => { const m = new T.Mesh(gNube, new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false })); propios.push(m.material); m.visible = false; esc.add(m); return { m, t: 9, s: 1 }; });
      let nNube = 0;
      function polvo(x, y, z, s) { const q = NUBES[nNube++ % NUBES.length]; q.t = 0; q.s = s; q.m.position.set(x, y, z); q.m.rotation.y = Math.random() * TAU; q.m.visible = true; }
      function nubes(dt) { for (const q of NUBES) { if (!q.m.visible) continue; q.t += dt; const u = q.t / 1.9; if (u >= 1) { q.m.visible = false; continue; } const e = 1 - (1 - u) ** 3; q.m.scale.set(q.s * (.6 + 3 * e), q.s * (.5 + 2 * e), q.s * (.6 + 3 * e)); q.m.position.y += dt * .6; q.m.material.opacity = .95 * (1 - u) ** 1.4; } }
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      const NOM = conDom ? P.map(p => { const e = MINI.el('div', 'vg-nom', null, X.dom); e.style.setProperty('--c', p.j.col); MINI.el('span', null, p.j.n, e); const a = MINI.el('em', null, '', e); e.hidden = true; return { e, a, vis: false }; }) : [];
      // lado: 0 = encima; 1 = a la derecha; -1 = a la izquierda
      function ponNom(i, x, y, z, vis, lado = 0) {
        const q = NOM[i]; if (!q) return;
        if (vis) {
          const s = MINI.aPantalla(x, y, z, cam, W, Hh); vis = s[2] && s[1] > 30;
          if (vis) { q.e.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px) ` + (lado > 0 ? 'translate(12px, -50%)' : lado < 0 ? 'translate(calc(-100% - 12px), -50%)' : 'translate(-50%, -100%)'); if (q.lado !== lado) { q.lado = lado; q.e.classList.toggle('vg-ld', lado > 0); q.e.classList.toggle('vg-li', lado < 0); } }
        }
        if (vis !== q.vis) { q.vis = vis; q.e.hidden = !vis; }
      }

      /* ---------- perritas: Frida (beagle) y Baileys (blanca y peluda) esperan del otro lado ---------- */
      const mPerra = new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, metalness: 0, envMapIntensity: .8 }); propios.push(mPerra);
      function perra(tipo) {
        const g = new T.Group(), cu = [], ca = [], co = [];
        if (tipo === 'frida') {
          const CA = '#c98042', BL = '#fffaf0', NE = '#2a2326', OR = '#8a4a22';
          cu.push(pz(gBola, CA, 0, .34, -.04, 0, 0, 0, .24, .27, .22), pz(gBola, NE, 0, .42, -.12, 0, 0, 0, .2, .2, .16), pz(gBola, BL, 0, .33, .13, 0, 0, 0, .17, .22, .1));
          for (const s of [-1, 1]) cu.push(pz(gCil, BL, s * .1, .15, .1, 0, 0, 0, .055, .3, .05), pz(gBola, BL, s * .1, .02, .14, 0, 0, 0, .065, .045, .085), pz(gBola, CA, s * .17, .12, -.08, 0, 0, 0, .1, .09, .16), pz(gBola, BL, s * .18, .03, .04, 0, 0, 0, .06, .04, .1));
          ca.push(pz(gBola, CA, 0, 0, 0, 0, 0, 0, .19, .18, .19), pz(gBola, BL, 0, -.05, .15, 0, 0, 0, .1, .09, .14), pz(gBola, BL, 0, .07, .13, 0, 0, 0, .04, .14, .05), pz(gBola6, NE, 0, -.02, .29, 0, 0, 0, .045), pz(gBola6, NE, .08, .05, .15, 0, 0, 0, .032), pz(gBola6, NE, -.08, .05, .15, 0, 0, 0, .032));
          for (const s of [-1, 1]) ca.push(pz(gBola, OR, s * .18, -.06, 0, 0, 0, s * .16, .05, .19, .11));
          co.push(pz(gCil, CA, 0, .15, 0, 0, 0, 0, .03, .3, .045), pz(gBola, BL, 0, .32, 0, 0, 0, 0, .045, .07, .045));
        } else {
          const b = '#ffffff', b2 = '#f1ece2', NE = '#22202a';
          // Baileys: blanca, redondita y peluda, con su moño rosado
          cu.push(pz(gBola, b, 0, .36, -.03, 0, 0, 0, .26, .26, .31), pz(gBola, b, 0, .4, .14, 0, 0, 0, .2, .21, .17), pz(gBola, b2, 0, .3, .2, 0, 0, 0, .15, .17, .12));
          for (const s of [-1, 1]) cu.push(pz(gCil, b, s * .11, .12, .15, 0, 0, 0, .07, .24, .07), pz(gBola, b2, s * .11, .03, .18, 0, 0, 0, .085, .06, .1), pz(gBola, b, s * .15, .18, -.19, 0, 0, 0, .12, .15, .14), pz(gBola, b2, s * .15, .04, -.16, 0, 0, 0, .085, .06, .1), pz(gBola, b2, s * .2, .42, -.02, 0, 0, 0, .1, .12, .14));
          ca.push(pz(gBola, b, 0, 0, 0, 0, 0, 0, .23, .21, .22), pz(gBola, b, 0, .14, -.03, 0, 0, 0, .15, .11, .14), pz(gBola, b2, 0, -.07, .15, 0, 0, 0, .12, .085, .1), pz(gBola6, NE, 0, -.04, .25, 0, 0, 0, .048, .04, .04), pz(gBola6, NE, .09, .04, .18, 0, 0, 0, .042), pz(gBola6, NE, -.09, .04, .18, 0, 0, 0, .042), pz(gBola6, '#ff9db8', 0, -.13, .2, 0, 0, 0, .035, .02, .03));
          for (const s of [-1, 1]) ca.push(pz(gBola, b2, s * .2, -.05, -.02, 0, 0, s * .2, .085, .16, .1), pz(gCono, '#ff8fb1', s * .085, .2, -.02, 0, 0, s * PI / 2, .07, .1, .06));
          ca.push(pz(gBola6, '#ff6f9c', 0, .2, -.02, 0, 0, 0, .04));
          co.push(pz(gBola, b, 0, .05, -.04, 0, 0, 0, .11), pz(gBola, b2, 0, .13, -.08, 0, 0, 0, .085));
        }
        const mc = new T.Mesh(funde(cu), mPerra), cab = new T.Group(), cola = new T.Group(); cab.add(new T.Mesh(funde(ca), mPerra)); cola.add(new T.Mesh(funde(co), mPerra));
        cab.position.set(0, tipo === 'frida' ? .66 : .72, .06); cola.position.set(0, .22, -.26); cola.rotation.x = -.6; g.add(mc, cab, cola); g.scale.setScalar(1.25); grB.add(g);
        return { g, cab, cola, salta: 0, triste: 0 };
      }
      const PERRAS = [perra('frida'), perra('baileys')];
      PERRAS[0].g.position.set(-3, 0, ZF - 1.9); PERRAS[0].g.rotation.y = PI / 2 - .45; PERRAS[1].g.position.set(3.1, 0, ZF - 2.2); PERRAS[1].g.rotation.y = -PI / 2 + .45;

      /* ---------- pantallas propias: reloj, bocas, botones ---------- */
      let reloj = null, anillo = null, relN = null, relT = null, relS = null, negro = null, tac = null, teclas = null, cartelE = null; const bocasE = [], botones = [], fichas = [];
      if (conDom) {
        reloj = MINI.el('div', 'vg-reloj vg-fuera', null, X.dom);
        const an = MINI.el('div', 'vg-anillo', null, reloj); an.innerHTML = '<svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="21" stroke="#eadbcd"/><circle cx="25" cy="25" r="21" stroke="#ff7a3c" stroke-linecap="round" stroke-dasharray="131.9" stroke-dashoffset="0"/></svg>';
        anillo = an.querySelectorAll('circle')[1]; relN = MINI.el('b', null, '5', an);
        const tt = MINI.el('div', 'vg-txt', null, reloj); relT = MINI.el('b', null, 'Cruce 1', tt); relS = MINI.el('span', null, '', tt);
        for (let k = 0; k < 3; k++) { const e = MINI.el('div', 'vg-boca', null, X.dom); e.style.opacity = 0; bocasE.push(e); }
        negro = MINI.el('div', 'vg-negro', null, X.dom);
        // fichas de arriba: se les agregan los cascos
        [...X.dom.querySelectorAll('.mn-hud .mn-chip')].forEach((c, i) => { c.classList.add('vg-chip'); const w = MINI.el('span', 'vg-cas', null, c), is = []; for (let k = 0; k < CAS; k++) is.push(MINI.el('i', null, null, w)); fichas[i] = { c, is }; });
        const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = true;
        // botones para el dedo (uno por persona, hasta dos) y, con teclado, qué teclas usar
        const hum = PER.slice(0, 2), tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
        if (hum.length) {
          tac = MINI.el('div', 'vg-tac vg-fuera' + (hum.length > 1 ? ' vg-dos' : ''), null, X.dom); tac.hidden = !tactil;
          hum.forEach(p => {
            const gr = MINI.el('div', 'vg-gru', null, tac); const bs = [];
            for (let k = 0; k < 3; k++) {
              const b = MINI.el('button', 'vg-bt', null, gr); b.type = 'button'; b.style.setProperty('--c', p.j.col); b.setAttribute('aria-label', p.j.n + ': túnel de la ' + NOMB[k]); b.innerHTML = FLECHA[k]; MINI.el('span', null, ['Izquierda', 'Centro', 'Derecha'][k], b);
              const toca = e => { e.preventDefault(); e.stopPropagation(); elige(p, k); };
              b.addEventListener('pointerdown', toca); b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); elige(p, k); }, { passive: false });
              bs.push(b);
            }
            botones[p.i] = bs;
          });
          teclas = MINI.el('div', 'vg-teclas vg-fuera', null, X.dom); teclas.hidden = tactil;
          PER.forEach(p => { const tx2 = X.ent.textos(p.i), q = tx2.esq[0]; if (!q) return; const e = MINI.el('div', 'vg-tec', null, teclas); e.style.setProperty('--c', p.j.col); MINI.el('i', null, null, e); MINI.el('kbd', null, q.mov[1], e); MINI.el('kbd', null, q.mov[0], e); MINI.el('kbd', null, q.mov[3], e); });
          const muestraTac = () => { if (tac) tac.hidden = false; if (teclas) teclas.hidden = true; };
          if (!tactil) { const f = () => { muestraTac(); window.removeEventListener('touchstart', f, true); }; window.addEventListener('touchstart', f, true); quita.push(() => window.removeEventListener('touchstart', f, true)); }
        }
      }
      function cartel(txt, clase, sub, ms = 1900) { if (!conDom) return; if (cartelE) cartelE.remove(); const e = cartelE = MINI.el('div', 'vg-cartel' + (clase ? ' ' + clase : ''), null, X.dom); if (sub) MINI.el('small', null, sub, e); e.appendChild(document.createTextNode(txt)); setTimeout(() => { if (cartelE === e) { e.remove(); cartelE = null; } }, ms); }
      let negroV = 0, negroT = 0; const oscurece = (k, vel = 4) => { negroT = k; negroV = vel; };
      function casco(i) { const f = fichas[i]; if (!f) return; f.is.forEach((e, k) => { const ido = k >= P[i].cas; if (ido && !e.classList.contains('vg-ido')) { e.classList.add('vg-ido', 'vg-pierde'); } else if (!ido) e.classList.remove('vg-ido'); }); }
      function pintaBocas() {
        if (!conDom) return;
        for (let k = 0; k < 3; k++) {
          const e = bocasE[k], l = R.vivos.filter(p => p.el === k).sort((a, b) => a.i - b.i), clave = l.map(p => p.i).join();
          if (e.dataset.k !== clave) { e.dataset.k = clave; e.textContent = ''; for (const p of l) { const c = MINI.el('i', null, p.j.n[0], e); c.style.setProperty('--c', p.j.col); } }
        }
        for (const p of R.vivos) { const q = NOM[p.i]; if (q) q.a.textContent = p.el >= 0 ? FL[p.el] : ''; const bs = botones[p.i]; if (bs) bs.forEach((b, k) => b.classList.toggle('vg-si', p.el === k)); }
      }

      /* ---------- sonido propio: el retumbar de las ruedas, los gritos y los crujidos ---------- */
      const voz = (() => {
        if (son.mudo || X.demo) return null;
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        let ac; try { ac = new C(); } catch (e) { return null; }
        const despierta = () => { if (ac.state === 'suspended') ac.resume().catch(() => {}); }, evs = ['pointerdown', 'touchend', 'keydown', 'click'];
        evs.forEach(e => window.addEventListener(e, despierta, true)); despierta();
        const sal = ac.createGain(); sal.gain.value = .9; sal.connect(ac.destination);
        const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), dd = nb.getChannelData(0); let ult = 0; for (let i = 0; i < dd.length; i++) { const w = Math.random() * 2 - 1; ult = (ult + .02 * w) / 1.02; dd[i] = ult * 3.5; }
        const ru = ac.createBufferSource(); ru.buffer = nb; ru.loop = true; const rf = ac.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 180; const rg = ac.createGain(); rg.gain.value = 0; ru.connect(rf); rf.connect(rg); rg.connect(sal); ru.start();
        return {
          rodar(k) { const a = ac.currentTime; rg.gain.setTargetAtTime(.22 * k, a, .12); rf.frequency.setTargetAtTime(120 + 260 * k, a, .2); },
          // grito de caída: una vocecita (dos osciladores con vibrato y un filtro con forma de "a") que baja de tono y se aleja
          grito(f0, dur = 2.2, vol = .2) {
            const a = ac.currentTime + .02, o1 = ac.createOscillator(), o2 = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain(), m1 = ac.createGain(), m2 = ac.createGain();
            o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = 9; lfo.frequency.value = 6.5; lg.gain.value = f0 * .045;
            o1.frequency.setValueAtTime(f0 * 1.25, a); o1.frequency.linearRampToValueAtTime(f0 * 1.4, a + .18); o1.frequency.exponentialRampToValueAtTime(f0 * .52, a + dur);
            o2.frequency.setValueAtTime(f0 * 1.25, a); o2.frequency.linearRampToValueAtTime(f0 * 1.4, a + .18); o2.frequency.exponentialRampToValueAtTime(f0 * .52, a + dur);
            lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
            f1.type = 'bandpass'; f1.frequency.value = 850; f1.Q.value = 5; f2.type = 'bandpass'; f2.frequency.value = 1300; f2.Q.value = 6; m1.gain.value = 1; m2.gain.value = .55;
            o1.connect(f1); o2.connect(f1); o1.connect(f2); o2.connect(f2); f1.connect(m1); f2.connect(m2); m1.connect(g); m2.connect(g); g.connect(sal);
            g.gain.setValueAtTime(.0001, a); g.gain.linearRampToValueAtTime(vol, a + .06); g.gain.setValueAtTime(vol, a + dur * .45); g.gain.exponentialRampToValueAtTime(.0005, a + dur);
            [o1, o2, lfo].forEach(o => { o.start(a); o.stop(a + dur + .05); });
          },
          // crujido de madera: un rasguño grave con muchos golpecitos
          cruje(vol = .12, dur = .7) {
            const a = ac.currentTime + .01, o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), am = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain();
            o.type = 'sawtooth'; o.frequency.setValueAtTime(95 + Math.random() * 30, a); o.frequency.linearRampToValueAtTime(70 + Math.random() * 25, a + dur);
            lfo.type = 'square'; lfo.frequency.setValueAtTime(22 + Math.random() * 10, a); lfo.frequency.linearRampToValueAtTime(12, a + dur); lg.gain.value = .5; am.gain.value = .5;
            lfo.connect(lg); lg.connect(am.gain); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 2.2;
            o.connect(am); am.connect(f); f.connect(g); g.connect(sal); g.gain.setValueAtTime(.0001, a); g.gain.linearRampToValueAtTime(vol, a + .08); g.gain.exponentialRampToValueAtTime(.0005, a + dur);
            [o, lfo].forEach(x => { x.start(a); x.stop(a + dur + .05); });
          },
          cierra() { evs.forEach(e => window.removeEventListener(e, despierta, true)); try { rg.gain.value = 0; ru.stop(); ac.close(); } catch (e) { /* ya estaba cerrado */ } }
        };
      })();
      const GRITO = { lucho: 300, santi: 280, yorka: 470, rubi: 500 };

      /* ---------- cámara ---------- */
      const co = { x: 0, y: 6, z: 20, lx: 0, ly: 1, lz: 0, fov: 50 }, cm = Object.assign({}, co);
      let sigue = null, corte = false, fijo = false;
      const fovPara = (f, ancho) => cam.aspect >= ancho ? f : clamp(2 * Math.atan(Math.tan(f * PI / 360) * ancho / cam.aspect) * 180 / PI, f, 92);
      function camara(dt) {
        if (fase === 'podio') return;
        const zLast = zL + (R.vivos.length - 1) * D; let vel = 2.4;
        if (fase === 'intro' || fase === 'cuenta') {
          const k = fase === 'intro' ? .5 + .5 * Math.sin(tv * .22) : 1;
          cm.x = 5.5 * (1 - k) + 2.4 * k; cm.y = 5.6 - 1.2 * (1 - k); cm.z = zLast + 6.5 + 3 * (1 - k); cm.lx = -.6 * (1 - k); cm.ly = 1.6; cm.lz = ZB + 3 + 3 * (1 - k); cm.fov = fovPara(50, 1.75); vel = fase === 'intro' ? 1.5 : 2.2;
        } else if (fase === 'llega' || fase === 'elige') {
          const zc = fase === 'elige' ? ZCH : Math.max(ZCH, zL), k = fase === 'elige' ? clamp(tf / T_ELIGE, 0, 1) : 0;
          cm.x = 0; cm.y = 6.3 - k * .5; cm.z = zc + (R.vivos.length - 1) * D + 6.6 - k * 1.2; cm.lx = 0; cm.ly = 1.6; cm.lz = ZB + 2.5; cm.fov = fovPara(52, 1.75); vel = fase === 'elige' ? 2 : 3;
        } else if (fase === 'entra' || fase === 'oscuro') {
          cm.x = 0; cm.y = 4.6; cm.z = Math.max(zLast + 4.2, ZB + 6.5); cm.lx = 0; cm.ly = 1.2; cm.lz = ZB - 4; cm.fov = fovPara(52, 1.75); vel = 2.6;
        } else if ((fase === 'revela' || fase === 'rescate') && !sigue) {
          cm.x = 0; cm.y = 7.6; cm.z = ZC - .4; cm.lx = 0; cm.ly = -4; cm.lz = ZC - 12; cm.fov = fovPara(55, 1.6); vel = 1.6;
          if (fase === 'rescate') { const zs = R.zStop, xm = R.vivos.reduce((a, p) => a + p.x, 0) / R.vivos.length; cm.x = xm * .5; cm.y = 3; cm.z = zs - 7.5; cm.lx = xm; cm.lz = zs + 2; cm.ly = .5; vel = 2.2; }
        } else if (sigue && fase === 'revela') {
          const c = sigue.cae, xT = (sigue.el - 1) * XC, s = xT ? -Math.sign(xT) : (sigue.i % 2 ? 1 : -1), k = sm((c.t - .2) / 1.4);
          cm.x = xT + s * 4.4; cm.z = R.zR[sigue.el] - 3.4; cm.y = 1.8 - 7 * k; cm.lx = c.x; cm.ly = c.y + .4; cm.lz = c.z; cm.fov = fovPara(52, 1.6); vel = 3; fijo = true;
        } else if (fase === 'alivio' || fase === 'sale') {
          const sv = R.vivos.filter(p => !p.cae), zc = sv.length ? sv.reduce((a, p) => a + p.z, 0) / sv.length : zL; cm.x = 0; cm.y = 3.6; cm.z = zc - 9; cm.lx = 0; cm.ly = .8; cm.lz = zc + .5; cm.fov = fovPara(54, 1.75); vel = 2.4;
        } else if (fase === 'remate' && ganador) {
          const o = PV[ganador.i].g.position; cm.x = o.x + 2.6; cm.y = 2.6; cm.z = o.z - 5.2; cm.lx = o.x; cm.ly = 1.5; cm.lz = o.z; cm.fov = fovPara(46, 1.6); vel = 2.2;
        }
        if (corte) { corte = false; Object.assign(co, cm); }
        const k = 1 - Math.exp(-dt * vel);
        for (const c of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov']) co[c] += (cm[c] - co[c]) * k;
        if (fijo) { fijo = false; co.lx = cm.lx; co.ly = cm.ly; co.lz = cm.lz; }
        pose();
      }
      function pose() {
        if (Math.abs(cam.fov - co.fov) > .01) { cam.fov = co.fov; cam.updateProjectionMatrix(); }
        cam.position.set(co.x, co.y, co.z); if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .4; cam.position.y += (Math.random() - .5) * sac * .4; }
        cam.lookAt(co.lx, co.ly, co.lz); cam.updateMatrixWorld();
      }

      /* ---------- cada cuadro ---------- */
            function cuadro(dt) {
        sac = Math.max(0, sac - dt * 3);
        if (negro && negroV) { const o = +negro.style.opacity || 0; if (o !== negroT) negro.style.opacity = (o + clamp(negroT - o, -dt * negroV, dt * negroV)).toFixed(3); }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        const dj = dt * lento, enPozo = fase === 'revela' || fase === 'rescate' || fase === 'alivio' || fase === 'sale' || fase === 'remate';
        if (grB.visible !== enPozo) { grB.visible = enPozo; grA.visible = !enPozo; }
        // la luz de los puentes
        const ola = R.ola; uOla.value.set(ola, ola, ola);
        let cambio = false;
        FOC.forEach((f, i) => { const on = f.vis && f.z > ola - .2; if (on !== f.on) { f.on = on; cambio = true; bombis.setColorAt(i, on ? PREN : APAG); d.position.set(f.x, 1.05, f.z + .2); d.scale.setScalar(on ? 1.5 : 0); d.updateMatrix(); halos.setMatrixAt(i, d.matrix); if (on && (fase === 'revela')) { son.tono(1500 + f.k * 200, 1400, .03, 'square', .015); } } });
        if (cambio) { bombis.instanceColor.needsUpdate = true; halos.instanceMatrix.needsUpdate = true; }
        // la punta rota se ve cuando llega la luz: chispas y crujido
        for (let k = 0; k < 3; k++) if (R.roto[k] && !pistaV[k].visto && ola < R.zR[k] + 1 && fase === 'revela') { pistaV[k].visto = true; ch.emite((k - 1) * XC, .2, R.zR[k], { n: 14, col: ['#ffe08a', '#ffb35a', '#ffffff'], vel: 2.2, arriba: 2, tam: .07, vida: .6 }); if (voz) voz.cruje(.16, .8); sac = Math.max(sac, .25); }
        // faroles que titilan y estrellitas de la plata
        mFoco.color.setRGB(1, .82 + .06 * Math.sin(tv * 13), .48);
        for (let i = 0; i < vetas.length; i++) { const [x, y, z] = vetas[i], s = Math.max(0, Math.sin(tv * 1.7 + i * 2.3)) ** 6 * .9; d.position.set(x, y, z); d.rotation.set(0, 0, tv + i); d.scale.setScalar(s + .001); d.updateMatrix(); estrellas.setMatrixAt(i, d.matrix); }
        estrellas.instanceMatrix.needsUpdate = true;
        // pistas en las bocas
        for (let k = 0; k < 3; k++) {
          const q = pistaV[k], h = halosB[k]; let o = 1;
          if (q.tipo === 'farol') { q.t += dt; o = q.t < 1.6 ? (Math.sin(q.t * 47) * Math.sin(q.t * 23) > .1 ? 1 : .15) : 0; if (q.t > 1.6 && !q.off) { q.off = true; son.ruido(.25, 5000, 2500, .05, 2); } }
          else if (q.tipo === 'piedras') { q.t += dt; if (q.t < 1.5 && Math.random() < dt * 14) ch.emite(BOCAS[k].x + ra(-1.1, 1.1), 3.05, ZB + .35, { n: 2, col: ['#8f89a8', '#6e6888', '#b9b3cf'], vel: .3, arriba: -.4, tam: .09, vida: .9, g: 12 }); if (q.t < 1.5 && Math.random() < dt * 5) { ch.emite(BOCAS[k].x + ra(-.8, .8), 2.9, ZB + .45, { n: 3, col: ['#d8cfe0', '#bfb4c9'], vel: .5, arriba: .1, tam: .2, vida: 1.1, g: 1 }); son.ruido(.05, 3000, 1500, .03, 3); } }
          h.material.opacity = o * (.75 + .1 * Math.sin(tv * 9 + k)); h.visible = o > .01;
          if (q.tipo === 'farol' || q.foco) { const f = FB[k], e = o > .5 ? 1 : .001; if (q.foco !== e) { q.foco = e; d.position.set(f.x, f.y, f.z); d.rotation.set(0, 0, 0); d.scale.setScalar(f.s * e); d.updateMatrix(); focosM.setMatrixAt(6 + k, d.matrix); focosM.instanceMatrix.needsUpdate = true; } }
        }
        if (murs.visible) {
          let vivos = 0;
          MUR.forEach((m, i) => { m.t += dt; if (m.t < 0 || m.t > 2.6) { d.scale.setScalar(0); d.position.set(0, -99, 0); } else { vivos++; m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; m.vy += Math.sin(m.t * 5 + i) * dt * 4; m.vx += Math.cos(m.t * 4 + i * 2) * dt * 5; const fl = Math.abs(Math.sin(m.t * 26 + m.f)); d.position.set(m.x, m.y, m.z); d.rotation.set(-.3, Math.atan2(m.vx, m.vz), Math.sin(m.t * 26 + m.f) * .3); d.scale.set(1.6 * (.35 + fl * .65), 1.6, 1.6); } d.updateMatrix(); murs.setMatrixAt(i, d.matrix); });
          murs.instanceMatrix.needsUpdate = true; if (!vivos && MUR.every(m => m.t > 2.6)) murs.visible = false;
        }
        // vagonetas
        let rueda = 0;
        for (let i = 0; i < n; i++) {
          const p = P[i], o = PV[i], en = R.vivos.includes(p);
          o.g.visible = en || !!p.cae;
          if (!o.g.visible) { ponNom(i, 0, 0, 0, false); continue; }
          let x = p.x, y = 0, z = p.z, ry = rumbo(p.el >= 0 ? p.el - 1 : 0, p.z), rx = 0, rz = 0;
          if (p.cae) { const c = p.cae; x = c.x; y = c.y; z = c.z; rx = -c.rx; rz = c.rz; }
          else if (fase === 'rescate' && p.el >= 0 && R.zR[p.el] + .3 - p.fila * D === R.zStop) { rx = -.28 - .12 * Math.sin(tf * 9) * Math.exp(-tf * 1.2); if (tf < 1.3 && Math.random() < dt * 20) ch.emite(x, .2, z - .8, { n: 2, col: ['#ffe08a', '#ffb35a'], vel: 2, arriba: 1.5, tam: .06, vida: .35 }); }
          o.g.position.set(x, y, z); o.g.rotation.set(rx, ry, rz, 'YXZ');
          if (!p.cae) { o.rueda += v * dj / .22; o.ejes.forEach(e => { e.rotation.x = o.rueda; }); if (v > 1) rueda = Math.max(rueda, v); }
          // balanceo al rodar y al frenar
          const bal = !p.cae ? Math.sin(tv * 11 + i * 2) * .012 * clamp(v / 4, 0, 1) : 0; o.cuerpo.position.y = bal;
          const ilum = (fase === 'oscuro' || fase === 'revela' || fase === 'entra' || fase === 'rescate') && !p.cae; o.haz.visible = ilum; o.som.visible = !p.cae;
          // el muñeco
          const fig = o.fig, F = o.F;
          const gana = fase === 'remate' && p === ganador, cayendo = !!p.cae, miedo = fase === 'revela' && !p.cae && p.el >= 0 && R.roto[p.el] && R.zR[p.el] > ola - .5 && !R.rescate;
          fig.anim(tv + i, gana ? 'festeja' : cayendo ? 'cae' : (fase === 'alivio' && !p.cae) ? 'festeja' : false);
          if (!gana && !cayendo && fase !== 'alivio') {
            const A = o.arms; if (A.length > 1) {
              if (fase === 'elige' && p.el >= 0) { const k = p.el; o.sal = 0; A[0].rotation.x = k === 1 ? -2.4 : -1.1; A[0].rotation.z = k === 0 ? 1.5 : .15; A[1].rotation.x = k === 1 ? -1.1 : -1.1; A[1].rotation.z = k === 2 ? -1.5 : -.15; if (k === 0) A[1].rotation.x = -1.2; if (k === 2) A[0].rotation.x = -1.2; }
              else if (miedo || fase === 'rescate') { A[0].rotation.x = A[1].rotation.x = -2.6; A[0].rotation.z = .5; A[1].rotation.z = -.5; }
              else { A[0].rotation.x = A[1].rotation.x = -1.15 + .05 * Math.sin(tv * 9 + i); A[0].rotation.z = .12; A[1].rotation.z = -.12; }
            }
          }
          const mira = fase === 'elige' && p.el >= 0 ? (1 - p.el) * .55 : 0; o.mira += (mira - o.mira) * Math.min(1, dt * 8); if (F.head) F.head.rotation.y = o.mira;
          // al caer, el muñeco brinca un poco fuera de la vagoneta
          if (cayendo) { o.sal += (1 - o.sal) * Math.min(1, dt * 5); } else o.sal += (0 - o.sal) * Math.min(1, dt * 6);
          fig.position.y = .58 + o.sal * .55;
          gesto(o, gana ? 'risa' : cayendo || miedo || fase === 'rescate' ? 'wow' : fase === 'alivio' ? 'risa' : o.mareo > 0 ? 'triste' : 'feliz');
          if (o.mareo > 0) { o.mareo -= dt; if (Math.random() < dt * 6) ch.emite(x + Math.sin(tv * 5) * .4, 2.75, z + Math.cos(tv * 5) * .4, { n: 1, col: ['#ffe066', '#ffffff'], vel: .2, arriba: .3, tam: .09, vida: .5, g: 0 }); }
          // nombre (no mientras la cámara sigue la caída de otro)
          { const fila = fase === 'llega' || fase === 'elige' || fase === 'entra', lado = fila ? (p.fila % 2 ? 1 : -1) : 0, c = Math.cos(ry), sn = Math.sin(ry); ponNom(i, fila ? x + lado * .95 * c : x, fila ? y + 1.75 : y + 2.25, fila ? z - lado * .95 * sn : z, conDom && (fila || fase === 'revela' || fase === 'alivio' || (fase === 'rescate' && tf > T_RESC - .6)) && !sigue && !(p.cae && p.cae.t > .9), lado); }
        }
        // la luz que acompaña a la fila
        const lid = R.vivos.find(p => !p.cae && p.fila === 0) || R.vivos[0];
        if (lid) luzT.position.set(lid.x, 3.2, (fase === 'revela' || fase === 'oscuro') ? lid.z - 2 : lid.z + 1.5);
        if (voz) voz.rodar(fase === 'intro' || fase === 'podio' ? 0 : clamp(v / V_VA, 0, 1) * (fase === 'oscuro' ? .7 : 1));
        // traqueteo: dos golpecitos por cada junta del riel
        dClac += v * dj; if (dClac > 1.25 && v > .3) { dClac = 0; const vol = .025 + .035 * clamp(v / V_VA, 0, 1); son.ruido(.03, 2600, 1300, vol, 2.5); son.ruido(.03, 2300, 1100, vol * .8, 2.5, .07); }
        if (fase === 'oscuro') { tCruj -= dt; if (tCruj <= 0) { tCruj = .35 + Math.random() * .3; if (voz) voz.cruje(.09, .5); } tGota -= dt; if (tGota <= 0) { tGota = .5; son.tono(1700 + Math.random() * 500, 800, .09, 'sine', .04); } }
        // perritas
        PERRAS.forEach((q, k) => { q.salta = Math.max(0, q.salta - dt); q.triste = Math.max(0, q.triste - dt); q.cola.rotation.z = Math.sin(tv * (q.triste > 0 ? 3 : 14) + k) * (q.triste > 0 ? .15 : .6); const s = q.salta > 0 ? Math.abs(Math.sin(q.salta * 9)) * .25 : 0; q.g.position.y = s; q.cab.rotation.x = q.triste > 0 ? .35 : -.1 + .08 * Math.sin(tv * 2 + k); });
        if (fase === 'remate' && ganador && tRem > .6) { tConf -= dt; if (tConf <= 0) { tConf = .07; const o = PV[ganador.i].g.position; ch.emite(o.x, 5.2, o.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', PLA], vel: 2.4, arriba: 1.2, tam: .11, vida: 2.2, g: 4, plano: true, rx: 4 }); } }
        camara(dt);
        // la palanca se va moviendo hacia el ramal de la vagoneta que está por pasar
        { const prox = R.vivos.filter(p => !p.cae && p.z > -.4).sort((a, b) => a.z - b.z)[0], obj = prox && prox.el >= 0 && fase !== 'llega' && fase !== 'elige' ? (prox.el - 1) * .6 : 0; const r0 = palanca.rotation.z; palanca.rotation.z += (-obj - palanca.rotation.z) * Math.min(1, dt * 12); if (Math.abs(palanca.rotation.z - r0) > .05 && Math.abs(-obj - palanca.rotation.z) < .05) { son.ruido(.08, 2400, 900, .06, 3); son.tono(180, 120, .1, 'square', .03); } }
        // marcas de quién va por cada boca
        if (conDom) {
          const ver = fase === 'elige' || fase === 'entra';
          for (let k = 0; k < 3; k++) { const e = bocasE[k]; if (!ver) { if (e.style.opacity !== '0') e.style.opacity = 0; continue; } const s = MINI.aPantalla(BOCAS[k].x, 1.5, ZB + .2, cam, W, Hh); e.style.opacity = e.childElementCount ? 1 : 0; e.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px) translate(-50%, -50%)`; }
          if (fase === 'elige') { const r = Math.max(0, T_ELIGE - tf), s = Math.ceil(r - 1e-6); if (relN.textContent !== String(s)) { relN.textContent = String(s); if (s > 0 && s <= 5) son.tono(s <= 2 ? 990 : 760, s <= 2 ? 990 : 760, .06, 'square', .035); } anillo.setAttribute('stroke-dashoffset', (131.9 * (1 - r / T_ELIGE)).toFixed(1)); reloj.classList.toggle('vg-apura', r < 2); }
        }
        nubes(dt); ch.tick(dt);
      }

      /* ---------- podio: cajones de madera delante de las tres bocas ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); grA.visible = true; grB.visible = false; pod.g.position.set(0, 0, ZB + 4.2);
        hud.quita(); X.dom.classList.add('vg-podio'); NOM.forEach((q, i) => ponNom(i, 0, 0, 0, false)); bocasE.forEach(e => { e.style.opacity = 0; });
        luzT.position.set(0, 4, ZB + 7); luzT.intensity = 40; luzT.distance = 18;
        for (const o of PV) o.g.visible = false;
        const xs = [[-1.3, 1.3], [0, -2.6, 2.6], [-1.3, -3.9, 1.3, 3.9]][ord.length - 2] || [0], hs = [1.6, 1.05, .6, .15];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.3;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = hs[Math.min(k, 3)], l = [];
          if (h > .2) { tabla(l, x, h / 2, 0, 1.9, h, 1.6, MAD3); for (const e of [-1, 1]) tabla(l, x, h / 2 + e * (h / 2 - .06), 0, 1.96, .1, 1.66, MAD2); tabla(l, x, h / 2, .81, .1, h - .1, .02, MAD2, 0, 0, .9); }
          else { for (let i = 0; i < 6; i++) l.push(pz(gBola6, i % 2 ? PLA : PLA2, x + ra(-.7, .7), .1, ra(-.5, .5), 0, 0, 0, ra(.14, .22))); }
          const m = new T.Mesh(funde(l), mPieza); pod.g.add(m);
          const pl = new T.Mesh(geo(parche(.56, .56, k * 128 + 2, 258, k * 128 + 126, 382)), mTex); pl.position.set(x, Math.max(h - .42, .32), .84); if (h <= .2) pl.position.set(x, .45, .9); pod.g.add(pl);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.05); o.fig.position.set(x, h, .1); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        son.notas([523, 659, 784, 1047], .13); oscurece(0, 6);
        co.lx = 0; co.ly = 1.6; co.lz = ZB + 4.2; co.fov = 42; sac = 0; encPodio();
      }
      let libre = .58, tLib = .5;
      function encPodio() {
        const asp = cam.aspect, tf2 = Math.tan(42 * PI / 360), zc = ZB + 4.2;
        if (asp <= 1.25) { const dd = Math.max(8, (pod.ancho + .5) / (tf2 * asp), 2.6 / (tf2 * libre)); co.x = 0; co.z = zc + dd; co.y = 1.9 - (1 - libre) * tf2 * dd * .6; co.lx = 0; co.ly = co.y - .3; }
        else { const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W)), dd = Math.max(8, (pod.ancho + .9) / (tf2 * asp * f)); const sx = (1 - f) * dd * tf2 * asp; co.x = sx; co.lx = sx; co.z = zc + dd; co.y = 2.6; co.ly = 1.7; }
        co.fov = 42; co.lz = zc; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 10, 7, ZB + 4.2 + (Math.random() - .5) * 2, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', PLA], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        for (const it of pod.items) {
          const o = it.o, F = o.F;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else if (it.k === 1) { o.fig.anim(tv + it.k, false); gesto(o, 'feliz'); o.arms.forEach(a => { a.rotation.x = -1.15 + .22 * Math.sin(tv * 15); }); }
          else { o.fig.anim(tv + it.k, false); gesto(o, 'normal'); if (F && F.head) F.head.rotation.y = .25 * Math.sin(tv * 1.3); }
        }
        PERRAS.forEach((q, k) => { q.cola.rotation.z = Math.sin(tv * 14 + k) * .6; });
        tLib -= dt; if (tLib <= 0) { tLib = .4; const r = cam.aspect <= 1.25 && X.dom.querySelector('.mn-res'); if (r && Hh > 0) libre = clamp((r.getBoundingClientRect().top - X.dom.getBoundingClientRect().top) / Hh, .3, 1); }
        encPodio();
      }

      // primera pose de la cámara
      camara(0); Object.assign(co, cm); pose();
      for (const p of P) { p.z = zL + p.fila * D; }
      try { X.renderer.compile(esc, cam); } catch (e) { /* sin compilar antes */ }

      const enPersona = () => PER.length > 0;
      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); },
        muestraHud() { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = false; },
        ronda() {
          ponPuentes(); for (let k = 0; k < 3; k++) { pistaV[k] = { tipo: null, t: 0, off: false, visto: false }; const fb = FB[k]; d.position.set(fb.x, fb.y, fb.z); d.rotation.set(0, 0, 0); d.scale.setScalar(fb.s); d.updateMatrix(); focosM.setMatrixAt(6 + k, d.matrix); } focosM.instanceMatrix.needsUpdate = true; murs.visible = false; sigue = null;
          for (const p of P) { const o = PV[p.i]; o.sal = 0; o.fig.position.y = .58; }
          if (ronda > 1) { corte = true; oscurece(0, 2.2); for (const p of R.vivos) if (p.caidas && p.cae === null && PV[p.i].polvo) { PV[p.i].mareo = 2.5; PV[p.i].polvo = false; } }
          if (conDom) {
            relT.textContent = 'Cruce ' + ronda; relS.textContent = R.nb > 1 ? '¡Dos puentes sin riel!' : 'Un puente sin riel'; relS.classList.toggle('vg-peligro', R.nb > 1);
            relN.textContent = String(T_ELIGE); anillo.setAttribute('stroke-dashoffset', '0'); reloj.classList.remove('vg-apura');
            bocasE.forEach(e => { e.dataset.k = 'x'; }); pintaBocas();
            if (R.nb > 1 && !this.yaDos) { this.yaDos = true; setTimeout(() => { if (fase === 'llega' || fase === 'elige') cartel('¡Dos sin riel!', 'vg-rojo', 'La mina se pone peligrosa', 2000); }, 250); son.tono(220, 110, .5, 'sawtooth', .05); }
          }
        },
        eligeYa() {
          if (conDom) { reloj.classList.remove('vg-fuera'); if (tac) { tac.classList.remove('vg-fuera', 'vg-quieto'); } if (teclas) teclas.classList.remove('vg-fuera'); if (enPersona() && ronda === 1) ui.aviso('¡Elige tu túnel!', '#43342c', 1300); }
          son.tono(520, 780, .12, 'triangle', .1);
        },
        elige(p, k, auto) {
          pintaBocas(); const o = PV[p.i]; o.lean = 0;
          if (p.per) { son.tono(auto ? 400 : 660, auto ? 300 : 990, .09, 'triangle', .09); if (auto) ui.aviso(p.j.n + ': la mina eligió por ti', p.j.col, 1300); }
          else son.tono(560 + p.i * 40, 700, .05, 'sine', .035);
        },
        pista(k, tipo) {
          const q = pistaV[k]; q.tipo = tipo; q.t = 0;
          if (tipo === 'murcielagos') { sueltaMur(k); for (let i = 0; i < 7; i++) son.tono(4200 + Math.random() * 1800, 5200 + Math.random() * 1200, .04, 'sine', .022, i * .07 + Math.random() * .03); }
          else if (tipo === 'piedras') { if (voz) voz.cruje(.08, .6); son.ruido(.3, 1800, 600, .05, 1.2); }
          else son.ruido(.12, 6000, 3000, .035, 3);
        },
        entra() {
          pintaBocas();
          if (conDom) { reloj.classList.add('vg-fuera'); if (tac) tac.classList.add('vg-fuera'); if (teclas) teclas.classList.add('vg-fuera'); }
          son.tono(330, 660, .2, 'triangle', .08); son.ruido(.2, 900, 300, .06, .8);
        },
        oscuro() { oscurece(.97, 5); tCruj = .15; tGota = .3; son.tono(64, 46, .14, 'sine', .22); son.tono(64, 46, .14, 'sine', .18, .24); },
        revela() { corte = true; oscurece(0, 2.6); son.tono(64, 46, .14, 'sine', .2); if (voz) voz.cruje(.12, .9); },
        cae(p, lugar) {
          const o = PV[p.i]; o.polvo = true;
          if (!sigue || (p.per && !sigue.per)) { sigue = p; corte = true; }
          if (voz) voz.grito(GRITO[p.j.who] || 380, 2.4, p.per || sigue === p ? .22 : .12);
          son.ruido(.6, 900, 200, .07, .7); sac = Math.max(sac, .35);
          ch.emite(p.x, .1, p.z - .6, { n: 10, col: [MAD3, MAD, '#9aa3b0'], vel: 2.4, arriba: 2.2, tam: .1, vida: .9 });
          hud.fuera && lugar && hud.fuera(p.i, lugar); casco(p.i);
          if (conDom) ui.aviso(lugar ? '¡' + p.j.n + ' quedó fuera!' : '¡' + p.j.n + ' se cayó! Le ' + (p.cas === 1 ? 'queda 1 casco' : 'quedan ' + p.cas + ' cascos'), p.j.col, 1700);
          PERRAS.forEach(q => { q.triste = 2.2; });
          son.tono(900, 700, .12, 'square', .02, .25); son.tono(900, 700, .12, 'square', .02, .45);
        },
        suelo(p) {
          const c = p.cae; polvo(c.x, FONDO + .3, c.z, 1); ch.emite(c.x, FONDO + .8, c.z, { n: 12, col: ['#d8cfe0', '#bfb4c9', '#efe6f5'], vel: 3.6, arriba: 4, tam: .35, vida: 1.2, g: 3 });
          ch.emite(c.x, FONDO + .8, c.z, { n: 10, col: [MAD, MAD3, '#6e6888'], vel: 4, arriba: 5, tam: .14, vida: 1.1 });
          son.tono(90, 40, .5, 'sine', sigue === p ? .2 : .08, .05); son.ruido(.6, 500, 90, sigue === p ? .14 : .06, .7, .05);
        },
        rescate() {
          for (const p of R.vivos) if (p.per) { ui.aviso('¡Frenaron justo al borde!', '#43342c', 1300); break; }
          son.ruido(.9, 5200, 2600, .1, 4); son.tono(2100, 1500, .7, 'square', .025); setTimeout(() => { if (fase === 'rescate') { cartel('¡Se salvaron todos!', 'vg-verde', 'Uf… el cruce se repite', 1900); son.notas([523, 659, 784], .1, 'triangle', .12); } }, 700);
          sac = .5;
        },
        alivio() {
          sigue = null; corte = true;
          const salv = R.vivos.filter(p => !p.cae), malos = R.cayeron.length;
          if (!malos && conDom) cartel('¡Todos a salvo!', 'vg-verde', null, 1500);
          son.ruido(.45, 1400, 300, .06, .9); son.notas([659, 784, 988], .09, 'triangle', .1);
          PERRAS.forEach(q => { q.salta = 1.2; q.triste = 0; }); son.tono(700, 900, .08, 'square', .03, .2); son.tono(700, 900, .08, 'square', .03, .34);
          if (salv.length) for (const p of salv) ch.emite(p.x, 2.6, p.z, { n: 6, col: ['#ffffff', p.j.col, '#ffc93d'], vel: 1.6, arriba: 2.5, tam: .1, vida: .7 });
        },
        sale() { oscurece(1, 3.2); },
        gana(g, salta) { sigue = null; corte = true; if (salta && negro) negro.style.opacity = 1; oscurece(0, salta ? 2.2 : 3); son.notas([523, 659, 784, 1047], .1, 'triangle', .13); ui.aviso('¡' + g.j.n + ' sigue rodando!', g.j.col, 2600); PERRAS.forEach(q => { q.salta = 3; q.triste = 0; }); },
        cierra() {
          ch.cierra(); MINI.suelta(esc); propios.forEach(x => x.dispose()); tmp.forEach(g => g.dispose()); quita.forEach(f => f()); if (voz) voz.cierra();
          if (conDom) { X.dom.classList.remove('vg-raiz', 'vg-podio'); estilo(-1); }
        }
      };
    }

    nuevaRonda();
    if (!pr) {
      V = vista();
      V.ronda();
      if (!X.demo) {
        X.ui.intro({ titulo: 'Vagonetas de la Mina', regla: 'En cada cruce elige un túnel: izquierda, centro o derecha. A un puente le falta el riel… ¡y quien lo eligió se cae al pozo! Cada caída cuesta un casco. Gana quien siga rodando al final.', accion: 'centro', pista: 'Tienes ' + CAS + ' cascos. Fíjate bien: a veces la mina avisa qué túnel está roto (murciélagos, piedritas, un farol que se apaga)… pero no siempre acierta.', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'llega'; tf = 0; });
        const cj = X.dom.querySelector('.mn-caja');
        if (cj) { cj.querySelectorAll('.mn-que').forEach((e, k) => { if (k % 2 === 0) e.textContent = 'elegir túnel'; }); cj.querySelectorAll('.mn-nota').forEach(e => { e.textContent = e.textContent.replace('arrastra y toca el botón', 'toca Izquierda, Centro o Derecha').replace('palanca y botón A', 'palanca hacia un lado o arriba'); }); }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, R, NIV, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get ronda() { return ronda; }, get rescates() { return nResc; }, get tope() { return tope; }, get zL() { return zL; },
        trampa(l) { trampa = l; }, elige(i, k) { elige(P[i], k); },
        piloto(i, si = true) { if (P[i]) { P[i].hum = !si && P[i].per; const L = NIV[P[i].niv]; P[i].ia.tDec = rr(L.t0, L.t1); } return P[i] && !P[i].hum; }
      }
    };
  }
})();
