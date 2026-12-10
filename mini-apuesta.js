'use strict';
/* Minijuego "Carrera de Cuerda".
   En el cuarto de juegos corren cinco juguetes de cuerda: Rana, Pingüino, Pato, Ratón y Chanchito. Antes de cada carrera
   cada jugador apuesta en secreto por uno. Cada juguete corre mejor en su terreno (la Rana en el cerro de libros, el Pingüino
   en el tobogán, el Pato en el charco, el Ratón en el túnel y el Chanchito en el lodo) y la pista cambia de orden en cada
   carrera: hay que mirarla antes de apostar. Durante la carrera cada uno tiene UNA «¡Cuerda!» para darle un empujón a su
   juguete: rinde más en el cerro o en la recta final (y ahí da +1 punto). También hay un turbo sorpresa, un tropezón y,
   si llegan pegados, foto final. Puntos según cómo llega tu juguete: 5, 3, 2, 1 y 0. Tres carreras; la última vale doble.
   Es justo: los cinco juguetes tienen la misma ventaja en su terreno y el orden de la pista se sortea en cada carrera. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp } = MINI;
  const NOMBRE = 'Carrera de Cuerda';
  const CORR = [
    { id: 'rana', n: 'Rana', col: '#45b85a', ter: 'cerro' },
    { id: 'pingu', n: 'Pingüino', col: '#3d5a99', ter: 'tobogan' },
    { id: 'pato', n: 'Pato', col: '#f5c124', ter: 'charco' },
    { id: 'raton', n: 'Ratón', col: '#8f95a8', ter: 'tunel' },
    { id: 'chancho', n: 'Chanchito', col: '#f27fae', ter: 'lodo' }
  ];
  // g = lo que rinde cualquiera en ese terreno; el dueño del terreno rinde s = 1/(1/g − VENT): todos ganan el mismo tiempo en el suyo
  const TER = {
    cerro: { n: 'Cerro', col: '#8c6bd6', g: .74 },
    tobogan: { n: 'Tobogán', col: '#e5484d', g: 1.08 },
    charco: { n: 'Charco', col: '#3ea2e6', g: .74 },
    tunel: { n: 'Túnel', col: '#e39a2e', g: .86 },
    lodo: { n: 'Lodo', col: '#7a4a2a', g: .74 }
  };
  const VENT = .22;
  for (const k in TER) TER[k].s = 1 / (1 / TER[k].g - VENT);
  const CARRERAS = [{ x: 1, tit: '¿Quién llega primero?' }, { x: 1, tit: '¡Segunda carrera!' }, { x: 2, tit: '¡Gran final!', sub: 'Vale doble' }];
  const L = 34, X0 = 1.5, SEG = (L - 4) / 5, ZK = k => (k - 2) * 1.08, V0 = 4.2;
  const PTS = [5, 3, 2, 1, 0];
  const T_AP = 6.5, T_AP2 = 5, T_APM = 1.2, T_APD = .45, T_REV = 1.35, T_LL = 2.9, T_FIN = 2.1;
  // máquinas: lee = qué tan seguido apuesta por el que la pista favorece; zona = qué tan seguido guarda su cuerda para el mejor momento
  const NIV = [{ lee: .08, zona: .2 }, { lee: .24, zona: .5 }, { lee: .78, zona: .93 }, { lee: .7, zona: .9 }];
  const ZONA = .75;                                                  // desde aquí (fracción de la pista) es la recta final
  const sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const baraja = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- lo que este juego le agrega a las pantallas ---------- */
  const CSS = `
.ap-raiz .mn-emb, .ap-raiz .mn-palo { display: none !important; }
.ap-top { position: absolute; left: 50%; top: max(8px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; transition: opacity .25s; }
.ap-fila1 { display: flex; align-items: center; gap: 8px; padding: 5px 6px 5px 12px; border-radius: 99px; background: var(--pan); box-shadow: 0 4px 0 var(--borde), 0 8px 18px rgba(40, 20, 10, .22); font: 600 16px/1 Fredoka, Nunito, sans-serif; color: var(--ink); white-space: nowrap; }
.ap-rd { display: flex; gap: 5px; } .ap-rd i { width: 10px; height: 10px; border-radius: 50%; background: #e6d6c4; } .ap-rd i.ap-on { background: #f2a516; box-shadow: 0 0 0 2px #ffe1a0; } .ap-rd i.ap-ok { background: #a8917f; }
.ap-x2 { background: #e2501c; color: #fff; border-radius: 99px; padding: 4px 8px 5px; font-size: 14px; }
.ap-mar { display: flex; gap: 5px; }
.ap-mj { display: flex; align-items: center; gap: 4px; background: #fff; border: 2.5px solid var(--c); border-radius: 99px; padding: 2px 4px 2px 8px; font: 600 14px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.ap-mj b { font-weight: 600; color: #fff; background: #f2a516; border-radius: 99px; padding: 2px 6px 3px; min-width: 12px; text-align: center; }
.ap-mapa { position: relative; display: flex; align-items: stretch; height: 26px; width: min(520px, calc(100vw - 24px)); border-radius: 13px; background: #fff; box-shadow: 0 3px 0 rgba(40, 20, 10, .3), 0 6px 14px rgba(30, 10, 5, .2); padding: 3px; box-sizing: border-box; gap: 2px; }
.ap-mapa > span { display: grid; place-items: center; padding-bottom: 4px; font: 800 11px/1 Nunito, sans-serif; color: #fff; background: var(--c); letter-spacing: .02em; text-shadow: 0 1px 0 rgba(0, 0, 0, .25); overflow: hidden; }
.ap-mapa > span.ap-ext { background: #e7dccd; }
.ap-mapa > span:first-child { border-radius: 10px 0 0 10px; } .ap-mapa > span:last-child { border-radius: 0 10px 10px 0; background: repeating-conic-gradient(#2b1a24 0 25%, #fff 0 50%) 0 0 / 8px 8px; }
.ap-mapa .ap-pt { position: absolute; top: 100%; width: 14px; height: 14px; margin: -9px 0 0 -7px; border-radius: 50%; background: var(--c); border: 2.5px solid #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .45); left: 0; }
.ap-mapa .ap-pt.ap-mio { width: 18px; height: 18px; margin: -11px 0 0 -9px; box-shadow: 0 0 0 2.5px var(--m), 0 1px 3px rgba(0, 0, 0, .45); z-index: 2; }
.ap-avi { position: absolute; left: 50%; top: 0; transform: translateX(-50%); padding: 7px 16px 8px; border-radius: 99px; background: var(--c, #2b1a24); color: #fff; font: 600 20px/1 Fredoka, Nunito, sans-serif; white-space: nowrap; box-shadow: 0 4px 12px rgba(20, 8, 4, .35); pointer-events: none; }
.ap-avi.ap-pop { animation: ap-avi var(--d, 1.4s) cubic-bezier(.2, 1.4, .4, 1) both; }
.ap-ban { position: absolute; left: 0; top: 0; display: grid; justify-items: center; gap: 5px; padding: 10px 24px 13px; border-radius: 24px; background: rgba(255, 251, 246, .97); box-shadow: 0 5px 0 var(--borde), 0 14px 34px rgba(30, 10, 5, .4); text-align: center; font: 600 38px/1.02 Fredoka, Nunito, sans-serif; color: var(--c, #e2501c); white-space: nowrap; pointer-events: none; }
.ap-ban small { display: block; font: 700 16px/1.2 Nunito, sans-serif; color: var(--dim); }
.ap-ban.ap-pop { animation: ap-ban var(--d, 1.6s) cubic-bezier(.2, 1.4, .4, 1) both; }
.ap-et { position: absolute; left: 0; top: 0; display: flex; flex-direction: column-reverse; align-items: center; gap: 2px; pointer-events: none; }
.ap-et span { font: 600 13px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border: 2px solid #fff; border-radius: 99px; padding: 3px 7px 4px; box-shadow: 0 2px 6px rgba(0, 0, 0, .3); white-space: nowrap; }
.ap-et.ap-pop span { animation: ap-tk .5s cubic-bezier(.2, 1.6, .4, 1) both; }
.ap-pu { position: absolute; left: 0; top: 0; font: 600 21px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border: 3px solid #fff; border-radius: 99px; padding: 4px 11px 5px; box-shadow: 0 4px 10px rgba(30, 10, 20, .4); white-space: nowrap; pointer-events: none; opacity: 0; }
.ap-pu.ap-pop { animation: ap-pu 1.5s cubic-bezier(.2, 1.5, .4, 1) both; }
.ap-elige { position: absolute; left: 0; right: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: none; transition: opacity .2s; }
.ap-fa { pointer-events: auto; display: flex; align-items: center; gap: 6px; padding: 6px; border-radius: 22px; background: rgba(255, 251, 246, .95); box-shadow: 0 4px 0 rgba(40, 20, 10, .28), 0 8px 20px rgba(30, 10, 5, .22); border: 3px solid var(--c); }
.ap-fa > b { display: grid; justify-items: center; gap: 3px; min-width: 52px; font: 600 15px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.ap-fa > b small { font: 700 11px/1.1 Nunito, sans-serif; color: var(--dim); white-space: nowrap; }
.ap-fa > b small kbd { display: inline-grid; place-items: center; min-width: 16px; height: 16px; padding: 0 3px; border-radius: 5px; background: #fff; border: 1px solid #e2cfbf; font: 600 10.5px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.ap-c { position: relative; display: grid; justify-items: center; align-content: start; gap: 1px; width: 76px; padding: 3px 2px 5px; border-radius: 16px; background: #fff !important; border: 3px solid #eadccb !important; box-shadow: 0 3px 0 #e2cfbf; cursor: pointer; touch-action: manipulation; transition: transform .12s, border-color .12s, opacity .2s; font: 600 14px/1 Fredoka, Nunito, sans-serif !important; color: var(--ink) !important; }
.ap-c img { width: 62px; height: 62px; display: block; pointer-events: none; }
.ap-c em { font: 800 10.5px/1 Nunito, sans-serif; font-style: normal; color: #fff; background: var(--t); border-radius: 99px; padding: 2px 6px 3px; margin-top: 2px; }
.ap-c.ap-sel { border-color: var(--c) !important; transform: translateY(-4px) scale(1.05); box-shadow: 0 5px 0 var(--c); }
.ap-fa.ap-hecho .ap-c { display: none; }
.ap-fa .ap-ok { display: none; font: 600 18px/1 Fredoka, Nunito, sans-serif; color: var(--c); padding: 10px 14px; }
.ap-fa.ap-hecho .ap-ok { display: block; }
.ap-reloj { pointer-events: none; font: 700 14px/1 Nunito, sans-serif; color: #fff; background: rgba(43, 26, 36, .82); border-radius: 99px; padding: 5px 12px 6px; }
.ap-bts { position: absolute; inset: 0; pointer-events: none; transition: opacity .25s; }
.ap-bt { position: absolute; pointer-events: auto; display: grid; place-items: center; align-content: center; gap: 4px; width: 200px; height: 84px; border-radius: 24px; background: var(--c) !important; color: #fff !important; border: 4px solid #fff !important; box-shadow: 0 6px 0 rgba(40, 18, 30, .5), 0 10px 24px rgba(20, 8, 20, .35); font: 600 32px/1 Fredoka, Nunito, sans-serif !important; touch-action: none; transition: transform .07s, box-shadow .07s, filter .2s, opacity .2s, background .2s; text-shadow: 0 2px 0 rgba(0, 0, 0, .18); }
.ap-bt small { font: 800 14px/1 Nunito, sans-serif; opacity: .95; text-shadow: none; }
.ap-bt.ap-ap { transform: translateY(4px); box-shadow: 0 2px 0 rgba(40, 18, 30, .5), 0 6px 14px rgba(20, 8, 20, .3); }
.ap-bt.ap-off { filter: saturate(.35) brightness(1.05); opacity: .62; }
.ap-bt.ap-hecho { background: #fff !important; color: var(--c) !important; border-color: var(--c) !important; text-shadow: none; }
.ap-bt.ap-zona { animation: ap-late .55s ease-in-out infinite alternate; }
.ap-bt.ap-no, .ap-te.ap-no { animation: ap-no .3s; }
.ap-tec { position: absolute; left: 50%; bottom: max(12px, env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; gap: 10px; transition: opacity .25s; }
.ap-te { display: flex; align-items: center; gap: 6px; background: rgba(255, 251, 246, .93); border-radius: 99px; padding: 5px 13px 5px 6px; box-shadow: 0 3px 0 rgba(0, 0, 0, .22); font: 700 14px/1 Nunito, sans-serif; color: var(--ink); white-space: nowrap; transition: background .2s; }
.ap-te i { width: 14px; height: 14px; border-radius: 50%; background: var(--c); }
.ap-te kbd { display: inline-grid; place-items: center; min-width: 26px; height: 26px; padding: 0 7px; border-radius: 8px; background: #fff; border: 1.5px solid #e2cfbf; box-shadow: 0 2px 0 #e2cfbf; font: 600 14px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.ap-te.ap-hecho { background: #fff; box-shadow: 0 0 0 2.5px var(--c), 0 3px 0 rgba(0, 0, 0, .22); }
.ap-te.ap-zona { animation: ap-late .55s ease-in-out infinite alternate; }
.ap-lle { position: absolute; left: 0; top: 0; display: grid; gap: 4px; padding: 10px 12px 12px; border-radius: 22px; background: rgba(255, 251, 246, .97); box-shadow: 0 5px 0 var(--borde), 0 14px 30px rgba(30, 10, 5, .35); pointer-events: none; }
.ap-lle.ap-pop { animation: ap-lle .45s cubic-bezier(.2, 1.4, .4, 1) both; }
.ap-lle h3 { margin: 0 0 2px; text-align: center; font: 600 22px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.ap-lf { display: flex; flex-wrap: wrap; max-width: 380px; align-items: center; gap: 4px 7px; font: 600 16px/1 Fredoka, Nunito, sans-serif; color: var(--ink); white-space: nowrap; }
.ap-lf > i { font-style: normal; width: 24px; text-align: center; color: var(--dim); }
.ap-lf img { width: 30px; height: 30px; }
.ap-lf > span { min-width: 78px; }
.ap-lf u { text-decoration: none; font-size: 13px; color: #fff; background: var(--c); border-radius: 99px; padding: 3px 7px 4px; }
.ap-lf.ap-1 > i { color: #d99a00; }
.ap-flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
.ap-flash.ap-pop { animation: ap-flash .5s ease-out both; }
.mn.ap-podio .ap-bts, .mn.ap-podio .ap-tec, .mn.ap-podio .ap-top, .mn.ap-podio .ap-ban, .mn.ap-podio .ap-et, .mn.ap-podio .ap-lle, .mn.ap-podio .ap-avi, .mn.ap-podio .ap-elige { display: none; }
@keyframes ap-ban { 0% { opacity: 0; transform: scale(.3) rotate(-6deg); } 14% { opacity: 1; transform: scale(1.1) rotate(2deg); } 24% { transform: scale(1) rotate(-1deg); } 82% { opacity: 1; } 100% { opacity: 0; transform: scale(.94) translateY(-10px); } }
@keyframes ap-avi { 0% { opacity: 0; scale: .4; } 15% { opacity: 1; scale: 1.08; } 25% { scale: 1; } 80% { opacity: 1; } 100% { opacity: 0; } }
@keyframes ap-pu { 0% { opacity: 0; transform: scale(.3); } 15% { opacity: 1; transform: scale(1.15); } 25% { transform: scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translateY(-22px); } }
@keyframes ap-tk { 0% { transform: scale(.2); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes ap-lle { 0% { opacity: 0; transform: scale(.6); } 100% { opacity: 1; transform: scale(1); } }
@keyframes ap-late { 0% { filter: brightness(1); } 100% { filter: brightness(1.25); transform: scale(1.05); } }
@keyframes ap-no { 25% { transform: translateX(-6px); } 50% { transform: translateX(6px); } 75% { transform: translateX(-3px); } }
@keyframes ap-flash { 0% { opacity: .95; } 100% { opacity: 0; } }
@media (max-height: 520px) {
  .ap-fila1 { font-size: 14px; padding: 3px 4px 3px 10px; gap: 6px; } .ap-mj { font-size: 12.5px; border-width: 2px; } .ap-top { gap: 4px; top: max(5px, env(safe-area-inset-top, 0px)); }
  .ap-mapa { height: 22px; width: min(440px, 60vw); } .ap-mapa > span { font-size: 10px; }
  .ap-ban { font-size: 28px; padding: 7px 18px 9px; border-radius: 18px; gap: 3px; } .ap-ban small { font-size: 13.5px; }
  .ap-bt { width: 160px; height: 70px; font-size: 26px !important; border-radius: 20px; } .ap-bt small { font-size: 12.5px; }
  .ap-c { width: 64px; padding: 2px 2px 4px; } .ap-c img { width: 46px; height: 46px; } .ap-fa { padding: 4px; gap: 4px; border-radius: 18px; }
  .ap-lle { padding: 7px 10px 9px; gap: 2px; } .ap-lle h3 { font-size: 18px; } .ap-lf { font-size: 14px; } .ap-lf img { width: 24px; height: 24px; }
}
.ap-ver .ap-ban { font-size: clamp(26px, 8vw, 36px); white-space: normal; max-width: calc(100vw - 24px); padding: 9px 16px 11px; } .ap-ver .ap-ban small { font-size: 14.5px; }
.ap-mini .ap-c img { display: none; } .ap-mini .ap-c { padding: 6px 2px 6px; } .ap-mini .ap-fa > b small { display: none; }
.ap-ver .ap-fa { flex-wrap: wrap; justify-content: center; max-width: calc(100vw - 16px); } .ap-ver .ap-fa > b { width: 100%; flex-direction: row; display: flex; justify-content: center; gap: 8px; }
.ap-ver .ap-c { width: calc((100vw - 60px) / 5); max-width: 76px; } .ap-ver .ap-c img { width: 100%; height: auto; }
.ap-ver .ap-mar { flex-wrap: wrap; justify-content: center; }
.ap-ver .ap-fila1 { flex-wrap: wrap; justify-content: center; border-radius: 18px; max-width: calc(100vw - 20px); }
@media (prefers-reduced-motion: reduce) { .ap-ban, .ap-pu, .ap-avi { animation-duration: .01s; } }`;
  let hojas = 0, hoja = null;
  function estilo(k) {
    hojas += k;
    if (hojas > 0 && !hoja) { hoja = document.createElement('style'); hoja.textContent = CSS; document.head.appendChild(hoja); }
    else if (hojas <= 0 && hoja) { hoja.remove(); hoja = null; hojas = 0; }
  }

  MINI.registra({ id: 'apuesta', n: NOMBRE, d: 'Apuesta en secreto por un juguete de cuerda y dale tu empujón en el mejor momento.', formatos: ['libre'], palanca: false, crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, demo = X.demo, prac = !!X.practica;
    const NR = prac ? 1 : demo ? 2 : CARRERAS.length;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(40, 16 / 9, .3, 220);
    const P = jug.map((j, i) => ({ j, i, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 3), pts: 0, bon: 0, lugT: 0, ap: -1, sel: 2, ya: false, usada: false, bono: false, gan: 0, plan: null, tAp: 0, des: Math.random(), px: 0 }));
    const C = CORR.map((c, k) => ({ k, c, x: 0, v: 0, fin: -1, lug: -1, emp: [], turbo: 0, cae: 0, ph: 0, w1: 1, w2: 2, f1: 0, f2: 0, z: ZK(k) }));
    let fase = 'intro', t = 0, tf = 0, rt = 0, r = -1, R = null, orden = null, hecho = false, finOk, V = null, lleg = [], terr = [], tEnd = -1, ev = null, lider = -1, lent = 1, podioYa = false, rectaYa = false;
    const fin = new Promise(ok => { finOk = ok; });

    /* ---------- la pista ---------- */
    const terAt = x => { const u = (x - X0) / SEG; return u >= 0 && u < 5 ? terr[Math.floor(u)] : null; };
    const segDe = ter => terr.indexOf(ter);
    function alto(x) {
      const u0 = (x - X0) / SEG, s = Math.floor(u0); if (s < 0 || s > 4) return 0; const u = u0 - s;
      if (terr[s] === 'cerro') return u < .72 ? 1.05 * u / .72 : 1.05 * (1 - (u - .72) / .28);
      if (terr[s] === 'tobogan') return u < .2 ? 1.15 * Math.ceil(u / .2 * 4) / 4 : 1.15 * (1 - (u - .2) / .8);
      if (terr[s] === 'charco') return -.03;
      return 0;
    }
    const enZona = c => c.fin < 0 && (terAt(c.x) === 'cerro' || c.x >= L * ZONA);

    /* ---------- reglas ---------- */
    // lo que una máquina "lee" en la pista: el juguete cuyo terreno queda más cerca de la meta suele llegar mejor
    function favorito() { let m = -1, k = 0; C.forEach(c => { const s = segDe(c.c.ter) + Math.random() * .3; if (s > m) { m = s; k = c.k; } }); return k; }
    function apuestaMaquina(p) {
      const L2 = NIV[p.niv]; if (Math.random() < L2.lee) return favorito();
      // si no "lee" la pista, igual prefiere un poco los terrenos de la segunda mitad (menos el fácil)
      if (p.niv === 0) return Math.floor(Math.random() * 5);
      const w = C.map(c => 1 + segDe(c.c.ter) * .35), s = w.reduce((a, b) => a + b, 0); let u = Math.random() * s; for (let k = 0; k < 5; k++) { u -= w[k]; if (u <= 0) return k; } return 4;
    }
    function planCuerda(p) {
      const L2 = NIV[p.niv];
      if (Math.random() < L2.zona) return Math.random() < .25 && segDe('cerro') >= 0 ? { cerro: true, x: X0 + segDe('cerro') * SEG + SEG * (.1 + Math.random() * .45) } : { x: L * (ZONA + .01 + Math.random() * .1) };
      return { t: 1 + Math.random() * 7.5 };
    }
    function nuevaCarrera() {
      r++; R = CARRERAS[demo ? 0 : prac ? 0 : r] || CARRERAS[0]; if (demo && r === 1) R = CARRERAS[2];
      terr = baraja(Object.keys(TER)); rt = 0; tEnd = -1; lleg = []; lider = -1; lent = 1; rectaYa = false;
      C.forEach(c => { c.x = 0; c.v = 0; c.fin = -1; c.lug = -1; c.emp = []; c.turbo = 0; c.cae = 0; c.ph = Math.random() * TAU; c.w1 = .7 + Math.random() * .6; c.w2 = 1.9 + Math.random() * .9; c.f1 = Math.random() * TAU; c.f2 = Math.random() * TAU; });
      // un turbo sorpresa y un tropezón, a juguetes distintos
      const a = Math.floor(Math.random() * 5); let b = Math.floor(Math.random() * 4); if (b >= a) b++;
      ev = { turbo: { k: a, t: 2.6 + Math.random() * 4, ya: false }, cae: { k: b, t: 2.2 + Math.random() * 5, ya: false } };
      for (const p of P) { p.ap = -1; p.ya = false; p.usada = false; p.bono = false; p.gan = 0; p.plan = null; p.sel = 2; p.tAp = p.hum ? 0 : .25 + Math.random() * (demo ? .2 : .9); }
      fase = 'apuesta'; tf = 0; if (V) V.carrera();
    }
    function apuesta(p, k) {
      if (fase !== 'apuesta' || p.ya || k < 0 || k > 4) return false;
      p.ap = k; p.ya = true; if (V) V.aposto(p); return true;
    }
    function empuja(p) {
      if (fase !== 'carrera' || p.usada || p.ap < 0) return false;
      const c = C[p.ap]; if (c.fin >= 0) return false;
      const z = enZona(c); p.usada = true; p.bono = z; c.emp.push({ t: 1.4, f: z ? .45 : .25 });
      if (V) V.empujon(p, c, z); return true;
    }
    function pasoCarrera(dt) {
      rt += dt;
      let lx = 0; for (const c of C) if (c.fin < 0) lx = Math.max(lx, c.x);
      // sorpresas
      for (const q of ['turbo', 'cae']) { const e = ev[q]; if (!e.ya && rt >= e.t) { e.ya = true; const c = C[e.k]; if (c.fin < 0 && c.x < L - 1.5) { if (q === 'turbo') c.turbo = 1.15; else c.cae = .85; if (V) V.sorpresa(q, c); } } }
      for (const c of C) {
        if (c.fin >= 0) { c.v = Math.max(0, c.v - dt * 4.5); c.x = Math.min(c.x + c.v * dt, L + 1.9 - c.lug * .12); continue; }
        const te = terAt(c.x), f = te ? (c.c.ter === te ? TER[te].s : TER[te].g) : 1;
        let v = V0 * f * (1 + .16 * Math.sin(c.w1 * rt + c.f1) + .1 * Math.sin(c.w2 * rt + c.f2));
        v *= 1 + .05 * clamp((lx - c.x) / 3, 0, 1);                            // el que se queda atrás se apura un poco
        let e = 1; c.emp = c.emp.filter(q => (q.t -= dt) > 0); for (const q of c.emp) e *= 1 - q.f; v *= 2 - e;
        if (c.turbo > 0) { c.turbo -= dt; v *= 1.7; }
        if (c.cae > 0) { c.cae -= dt; v = 0; }
        v *= Math.min(1, .35 + rt * 1.3);                                      // arranque
        c.v = v; const x0 = c.x; c.x += v * dt;
        if (c.x >= L) { c.fin = rt - (c.x - L) / Math.max(.01, v); c.x = L; lleg.push(c.k); lleg.sort((a, b) => C[a].fin - C[b].fin); lleg.forEach((k, i) => { C[k].lug = i; }); if (V) V.cruza(c); }
        if (x0 < L * ZONA && c.x >= L * ZONA && !rectaYa) { rectaYa = true; if (V) V.recta(); }
      }
      // máquinas: dan su cuerda
      for (const p of P) {
        if (p.hum || p.usada || p.ap < 0) continue; const c = C[p.ap]; if (c.fin >= 0) continue; const pl = p.plan;
        if ((pl.t != null && rt >= pl.t) || (pl.x != null && c.x >= pl.x) || c.x > L - 1.2) empuja(p);
      }
      // ¿quién va adelante?
      let mk = -1, mx = -1; for (const c of C) { const xx = c.fin >= 0 ? L + 10 - c.fin : c.x; if (xx > mx) { mx = xx; mk = c.k; } }
      if (mk !== lider) { const ant = lider; lider = mk; if (ant >= 0 && V && rt > 1.6) V.punta(C[mk]); }
      // termina: cuando llegan todos o un rato después del primero
      if (lleg.length && tEnd < 0) tEnd = rt;
      if (lleg.length === 5 || (tEnd >= 0 && rt - tEnd > 1.7 && lleg.length >= 3)) termina();
    }
    function termina() {
      const resto = C.filter(c => c.fin < 0).sort((a, b) => b.x - a.x);
      for (const c of resto) { c.lug = lleg.length; lleg.push(c.k); }
      for (const p of P) { const c = C[p.ap]; p.gan = PTS[c.lug] * R.x + (p.bono ? 1 : 0); p.lugT += c.lug; if (p.bono) p.bon++; }
      fase = 'llegada'; tf = 0; if (V) V.llegada();
      for (const p of P) p.pts += p.gan;
    }
    function ordenFinal() { return P.slice().sort((a, b) => b.pts - a.pts || b.bon - a.bon || a.lugT - b.lugT || a.des - b.des).map(p => p.i); }
    function cierraJuego() {
      orden = ordenFinal();
      if (pr || prac) { hecho = true; finOk(orden); return; }
      fase = 'final'; tf = 0; if (V) V.final(orden);
    }
    function paso(dt) {
      t += dt; tf += dt;
      if (fase === 'apuesta') {
        for (const p of P) if (!p.hum && !p.ya && tf >= p.tAp) apuesta(p, apuestaMaquina(p));
        const hs = P.filter(p => p.hum), lim = demo ? T_APD : !hs.length ? T_APM : r === 0 ? T_AP : T_AP2;
        if (tf >= lim) for (const p of hs) if (!p.ya) apuesta(p, p.sel);
        if (P.every(p => p.ya) && (tf >= lim || (hs.length && tf >= T_APM))) { fase = 'revela'; tf = 0; for (const p of P) if (!p.hum) p.plan = planCuerda(p); if (V) V.revela(); }
      } else if (fase === 'revela') { if (tf >= (demo ? .9 : T_REV)) { fase = 'carrera'; tf = 0; if (V) V.largada(); } }
      else if (fase === 'carrera') pasoCarrera(dt);
      else if (fase === 'llegada') { if (tf >= (demo ? 2.2 : T_LL)) { if (r < NR - 1) nuevaCarrera(); else if (demo) { hecho = true; finOk(ordenFinal()); } else cierraJuego(); } }
      else if (fase === 'final') {
        if (tf >= T_FIN && !podioYa) {
          podioYa = true;
          X.ui.flash().then(() => { if (hecho || !V) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: i => { const p = P[i]; return p.pts + (p.pts === 1 ? ' punto' : ' puntos'); } }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
    }
    function mueve(p, d) { if (fase !== 'apuesta' || p.ya) return; p.sel = clamp(p.sel + d, 0, 4); if (V) V.mueve(p); }
    function toca(p) {
      if (fase === 'apuesta') { if (!apuesta(p, p.sel) && V) V.noPuede(p); }
      else if (fase === 'carrera') { if (!empuja(p) && V) V.noPuede(p); }
      else if (V && fase !== 'intro' && fase !== 'podio' && fase !== 'final') V.noPuede(p);
    }
    function tick(dt) {
      dt = Math.max(0, dt || 0);
      for (const p of P) if (p.hum) {
        const e = X.ent.leer(p.i), xx = Math.abs(e.x) > .5 ? Math.sign(e.x) : 0;
        if (xx && xx !== p.px) mueve(p, V && V.izqDer ? V.izqDer(xx) : xx); p.px = xx;
        if (e.ap) toca(p);
      }
      if (fase !== 'intro' && fase !== 'cuenta' && fase !== 'podio' && !hecho) { const d = Math.min(dt, .25); paso(fase === 'carrera' ? d * lent : d); }
      if (V) V.cuadro(Math.min(dt, .05));
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const son = X.son, conDom = !demo, ch = MINI.chispas(esc, 420);
      const d = new T.Object3D(), col = new T.Color(), propios = [], quita = [];
      let W = 1280, H = 720, ver = false, tv = 0, corte = true, sac = 0;
      if (conDom) { estilo(1); X.dom.classList.add('ap-raiz'); }
      esc.background = new T.Color('#bfe3f2'); esc.fog = new T.Fog('#bfe3f2', 34, 80); esc.environment = X.env;
      const hemi = new T.HemisphereLight('#ffffff', '#8a6a4a', 1.4), sol = new T.DirectionalLight('#fff4e2', 1.7);
      sol.position.set(8, 14, 10); sol.target.position.set(L / 2, 0, 0); esc.add(hemi, sol, sol.target);

      /* ---------- piezas fundidas en una sola malla, con el color en los vértices ---------- */
      const pz = (g, c, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix(); return { g, c, m: d.matrix.clone() }; };
      function funde(ps) {
        let nv = 0; const gs = ps.map(q => { const g = q.g.index ? q.g.toNonIndexed() : q.g.clone(); g.applyMatrix4(q.m); nv += g.attributes.position.count; return g; });
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), co = new Float32Array(nv * 3); let o = 0;
        ps.forEach((q, u) => { const a = gs[u].attributes, kk = a.position.count; pos.set(a.position.array, o * 3); nor.set(a.normal.array, o * 3); col.set(q.c); for (let i = 0; i < kk; i++) { co[(o + i) * 3] = col.r; co[(o + i) * 3 + 1] = col.g; co[(o + i) * 3 + 2] = col.b; } o += kk; gs[u].dispose(); });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(co, 3)); propios.push(g); return g;
      }
      const mLam = new T.MeshLambertMaterial({ vertexColors: true }), mStd = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: 0, envMapIntensity: .7 });
      const mMet = new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .85, envMapIntensity: 1.3 });
      propios.push(mLam, mStd, mMet);
      const malla = (ps, m, padre = esc) => { const o = new T.Mesh(funde(ps), m); padre.add(o); return o; };
      const geos = [], G = g => { geos.push(g); return g; };
      const gCa = G(new T.BoxGeometry(1, 1, 1)), gRc = G(KIT.rboxGeo(1, 1, 1, .12, 3)), gCi = G(new T.CylinderGeometry(1, 1, 1, 20)), gBo = G(new T.SphereGeometry(1, 16, 12)), gCo = G(new T.ConeGeometry(1, 1, 14));
      const gTo = G(new T.TorusGeometry(1, .14, 10, 36)), gArco = G(new T.TorusGeometry(1, .07, 8, 28, PI));
      const cilX = (c, x, y, z, r, h) => pz(gCi, c, x, y, z, 0, 0, PI / 2, r, h, r);
      // sombras redondas
      const cvS = document.createElement('canvas'); cvS.width = cvS.height = 64; { const c = cvS.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.55, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
      const txS = new T.CanvasTexture(cvS), gSom = G(new T.PlaneGeometry(1, 1).rotateX(-PI / 2)), mSom = new T.MeshBasicMaterial({ map: txS, color: '#2a1a10', transparent: true, opacity: .42, depthWrite: false }); propios.push(txS, mSom);
      const sombra = (padre, x, y, z, rx, rz = rx) => { const m = new T.Mesh(gSom, mSom); m.position.set(x, y + .015, z); m.scale.set(rx * 2, 1, rz * 2); m.renderOrder = 1; padre.add(m); return m; };
      const FUENTE = 'Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
      const lienzo = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h); const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; propios.push(tx); return tx; };

      /* ---------- el cuarto de juegos ---------- */
      const ZW = -9, XA = -26, XB = L + 13;
      {
        const l = [];
        for (let i = 0; i < 26; i++) l.push(pz(gCa, i % 2 ? '#d7a36c' : '#cd9862', (XA + XB) / 2, -.1, -12 + i * 1.0 + .5, 0, 0, 0, XB - XA, .2, .98));
        l.push(pz(gCa, '#f6e7c8', (XA + XB) / 2, 6, ZW, 0, 0, 0, XB - XA, 12.4, .3), pz(gCa, '#f6e7c8', XB, 6, 1, 0, 0, 0, .3, 12.4, 26));
        for (let x = XA + 1; x < XB; x += 2.2) l.push(pz(gCa, '#f0d9b0', x, 6.5, ZW + .17, 0, 0, 0, .9, 11.4, .02));
        for (let z = -8; z < 13; z += 2.2) l.push(pz(gCa, '#f0d9b0', XB - .17, 6.5, z, 0, 0, 0, .02, 11.4, .9));
        l.push(pz(gCa, '#e9b04f', (XA + XB) / 2, .45, ZW + .2, 0, 0, 0, XB - XA, .9, .1), pz(gCa, '#e9b04f', XB - .2, .45, 1, 0, 0, 0, .1, .9, 26));
        // la alfombra de la pista y sus carriles
        l.push(pz(gRc, '#3f9a63', L / 2, .02, 0, 0, 0, 0, L + 7, .05, 6.4), pz(gRc, '#f4efe1', L / 2, .015, 0, 0, 0, 0, L + 7.4, .04, 6.8));
        for (let i = 0; i < 4; i++) l.push(pz(gCa, '#e6f3e6', L / 2, .05, ZK(i) - .54, 0, 0, 0, L + 6, .012, .05));
        // bloques de colores a los dos lados
        const CB = ['#e5484d', '#2f7de1', '#f5c124', '#45b85a', '#f27fae', '#e39a2e'];
        for (let x = -2.5, i = 0; x < L + 3.4; x += 1.15, i++) for (const s of [-1, 1]) { const h = .34 + (i % 3) * .06; l.push(pz(gRc, CB[(i + (s > 0 ? 2 : 0)) % 6], x, h / 2, s * 3.45, 0, (i % 4) * .08, 0, .5, h, .5)); }
        // juguetes de adorno: bloques grandes, pelotas, crayones y aros apilados
        const bloque = (x, z, s, c, ry = 0) => l.push(pz(gRc, c, x, s / 2, z, 0, ry, 0, s, s, s), pz(gRc, '#fff8ea', x, s / 2, z + s * .51, 0, ry, 0, s * .6, s * .6, .02));
        bloque(-4, -5, 1.6, '#2f7de1', .2); bloque(-2.6, -6.2, 1.2, '#f5c124', -.3); bloque(-3.3, -5.6, 1.0, '#e5484d', .5); bloque(L * .45, -6.5, 1.8, '#45b85a', -.15); bloque(L * .45 + 1.6, -6.9, 1.1, '#f27fae', .3); bloque(L + 11.5, -6.5, 1.5, '#e39a2e', .25); bloque(L * .8, -6.7, 1.4, '#2f7de1', -.4); bloque(L * .08, -6.8, 1.3, '#e5484d', .1);
        const pelota = (x, z, r, a, b) => { l.push(pz(gBo, a, x, r, z, 0, 0, 0, r), pz(gBo, b, x, r, z, 0, .6, 0, r * 1.005, r * .35, r * 1.005)); };
        pelota(L * .2, -5.8, .9, '#e5484d', '#fff8ea'); pelota(L + 9.5, -6.8, .7, '#2f7de1', '#f5c124'); pelota(-6, -6, .8, '#45b85a', '#fff8ea'); pelota(L * .9, -5.6, .6, '#f27fae', '#fff8ea');
        const crayon = (x, z, ry, c) => { l.push(pz(gCi, c, x, .14, z, 0, ry, PI / 2, .14, 1.6, .14), pz(gCo, c, x + Math.cos(ry) * 1.0, .14, z - Math.sin(ry) * 1.0, 0, ry, -PI / 2, .14, .4, .14), pz(gCi, '#fff8ea', x, .14, z, 0, ry, PI / 2, .145, .5, .145)); };
        crayon(L * .3, 5.2, .4, '#2f7de1'); crayon(L * .33, 5.8, -.2, '#e5484d'); crayon(L * .85, -5.2, .8, '#45b85a'); crayon(-6, -2, 1.2, '#f5c124');
        const aros = (x, z) => { l.push(pz(gCi, '#c98b4f', x, .1, z, 0, 0, 0, .55, .2, .55), pz(gCi, '#c98b4f', x, .9, z, 0, 0, 0, .07, 1.6, .07)); ['#e5484d', '#e39a2e', '#f5c124', '#45b85a', '#2f7de1'].forEach((c, i) => l.push(pz(gTo, c, x, .3 + i * .26, z, PI / 2, 0, 0, .5 - i * .06, .5 - i * .06, 1.4))); };
        aros(L * .62, -5.4); aros(L * .3, -6.4);
        malla(l, mLam);                                                  // lo grande y quieto, con material liviano
      }
      // la salida y la meta
      const txCuad = lienzo(64, 64, (c) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#2b1a24' : '#ffffff'; c.fillRect(i * 16, j * 16, 16, 16); } });
      txCuad.wrapS = txCuad.wrapT = T.RepeatWrapping; txCuad.repeat.set(1, 10); txCuad.magFilter = T.NearestFilter;
      const mCuad = new T.MeshLambertMaterial({ map: txCuad }); propios.push(mCuad);
      for (const x of [0, L]) { const m = new T.Mesh(G(new T.PlaneGeometry(.55, 6.2).rotateX(-PI / 2)), mCuad); m.position.set(x, .06, 0); esc.add(m); }
      const cartelTx = (txt, c1, c2) => lienzo(512, 128, (c, w, h) => { c.fillStyle = c1; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 40); c.fill(); c.lineWidth = 8; c.strokeStyle = '#fff'; c.stroke(); c.font = '600 84px ' + FUENTE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = c2; c.fillText(txt, w / 2, h / 2 + 4); });
      const mMeta = new T.MeshBasicMaterial({ map: cartelTx('META', '#e5484d', '#fff'), toneMapped: false, side: T.DoubleSide }); propios.push(mMeta);
      function arco(x, m, cA, cB) {
        const l = []; for (const s of [-1, 1]) { l.push(pz(gCi, cA, x, 1.25, s * 3.35, 0, 0, 0, .13, 2.5, .13), pz(gBo, cB, x, 2.55, s * 3.35, 0, 0, 0, .2)); for (let i = 0; i < 5; i++) l.push(pz(gCi, i % 2 ? cB : cA, x, .25 + i * .5, s * 3.35, 0, 0, 0, .15, .08, .15)); }
        l.push(pz(gRc, cA, x, 2.35, 0, 0, 0, 0, .18, .16, 6.9)); malla(l, mLam);
        if (!m) return null; const b = new T.Mesh(G(new T.PlaneGeometry(3.2, .8)), m); b.position.set(x, 2.0, 0); b.rotation.y = PI / 2; esc.add(b); return b;
      }
      arco(0, null, '#2f7de1', '#f5c124'); const banMeta = arco(L, mMeta, '#e5484d', '#fff8ea'); banMeta.rotation.y = -PI / 2;

      /* ---------- terrenos (cambian en cada carrera) ---------- */
      let mTer = null, anillos = [];
      const gAn = G(new T.RingGeometry(.8, 1, 28).rotateX(-PI / 2)), mAn = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, depthWrite: false }); propios.push(mAn);
      function armaTerrenos() {
        if (mTer) { esc.remove(mTer); mTer.geometry.dispose(); propios.splice(propios.indexOf(mTer.geometry), 1); mTer = null; }
        anillos.forEach(a => esc.remove(a)); anillos = [];
        const l = [], LIB = ['#8c6bd6', '#2f9e8f', '#e5484d', '#f5c124', '#2f7de1', '#f27fae'];
        terr.forEach((te, s) => {
          const x0 = X0 + s * SEG, x1 = x0 + SEG, xm = (x0 + x1) / 2;
          // una franja de color en el borde lejano, para leer la pista
          l.push(pz(gCa, TER[te].col, xm, .055, -3.0, 0, 0, 0, SEG - .1, .02, .22), pz(gCa, TER[te].col, xm, .055, 3.0, 0, 0, 0, SEG - .1, .02, .22));
          if (te === 'cerro') {
            const xa = x0 + SEG * .72, sub = Math.atan2(1.05, SEG * .72), baj = Math.atan2(1.05, SEG * .28);
            l.push(pz(gCa, '#b89ae8', (x0 + xa) / 2, .48, 0, 0, 0, sub, Math.hypot(SEG * .72, 1.05), .09, 6.0), pz(gCa, '#b89ae8', (xa + x1) / 2, .48, 0, 0, 0, -baj, Math.hypot(SEG * .28, 1.05), .09, 6.0));
            // lomos de libros de colores sobre el cerro
            for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, xx = x0 + SEG * .72 * u; l.push(pz(gCa, LIB[i % 6], xx, alto(xx) + .006, 0, 0, 0, sub, .2, .012, 5.6)); }
            for (let i = 0; i < 3; i++) { const u = (i + .5) / 3, xx = xa + SEG * .28 * u; l.push(pz(gCa, LIB[(i + 3) % 6], xx, alto(xx) + .006, 0, 0, 0, -baj, .2, .012, 5.6)); }
            // libros apilados debajo, a los lados
            for (let x = x0 + .4, i = 0; x < x1 - .3; x += .55, i++) { const h = Math.max(.12, alto(x) - .06); let y = 0, j = 0; while (y < h - .02) { const hh = Math.min(.17, h - y); for (const zz of [-2.75, 2.75]) l.push(pz(gRc, LIB[(i + j) % 6], x, y + hh / 2, zz + ((j % 2) - .5) * .08, 0, (j % 3 - 1) * .05, 0, .52, hh, .55)); y += hh; j++; } }
          } else if (te === 'tobogan') {
            const xa = x0 + SEG * .2, inc = Math.atan2(1.15, SEG * .8);
            for (let i = 0; i < 4; i++) { const h = 1.15 * (i + 1) / 4; l.push(pz(gRc, i % 2 ? '#f5c124' : '#f0b20c', x0 + SEG * .2 * (i + .5) / 4, h / 2, 0, 0, 0, 0, SEG * .2 / 4 + .02, h, 6.0)); }
            l.push(pz(gCa, '#e5484d', (xa + x1) / 2, .525, 0, 0, 0, -inc, Math.hypot(SEG * .8, 1.15), .1, 6.0));
            for (const zz of [-1.62, 0, 1.62]) l.push(pz(gCa, '#ff8f8f', (xa + x1) / 2, .582, zz, 0, 0, -inc, Math.hypot(SEG * .8, 1.15), .012, .22));
            for (let i = 0; i < 5; i++) { const xx = xa + SEG * .8 * (i + .5) / 5; l.push(pz(gBo, '#fff3df', xx, alto(xx) + .01, (i % 2 ? 1 : -1) * .81, 0, 0, -inc, .2, .012, .2)); }
            for (const zz of [-3.0, 3.0]) { l.push(pz(gCa, '#f5c124', (xa + x1) / 2, .78, zz, 0, 0, -inc, Math.hypot(SEG * .8, 1.15), .3, .12)); l.push(pz(gCi, '#2f7de1', xa + .2, .58, zz, 0, 0, 0, .08, 1.16, .08)); }
          } else if (te === 'charco') {
            l.push(pz(gRc, '#7cc6f2', xm, .02, 0, 0, 0, 0, SEG - .2, .05, 6.05), pz(gRc, '#4aa8e8', xm, .03, 0, 0, 0, 0, SEG - .8, .05, 5.5));
            for (let i = 0; i < 3; i++) { const a = new T.Mesh(gAn, mAn); a.position.set(x0 + SEG * (.25 + i * .25), .07, (i - 1) * 1.6); a.userData.f = i * .33; esc.add(a); anillos.push(a); }
          } else if (te === 'tunel') {
            l.push(pz(gRc, '#e9c48d', xm, .02, 0, 0, 0, 0, SEG, .05, 6.05));
            for (let i = 0; i < 4; i++) { const x = x0 + SEG * (.12 + i * .25); l.push(pz(gArco, '#e39a2e', x, 0, 0, 0, PI / 2, 0, 3.05, 1.35, 3.6), pz(gArco, '#c97f1a', x + .15, 0, 0, 0, PI / 2, 0, 3.05, 1.35, 3.6)); }
          } else if (te === 'lodo') {
            l.push(pz(gRc, '#8a5a36', xm, .02, 0, 0, 0, 0, SEG - .2, .05, 6.05));
            for (let i = 0; i < 16; i++) l.push(pz(gBo, i % 2 ? '#6b4026' : '#7a4a2a', x0 + .5 + ((i * 2.3) % (SEG - 1)), .03, ((i * 1.7) % 5.2) - 2.6, 0, i, 0, .55 + (i % 3) * .2, .06, .4 + (i % 2) * .2));
          }
        });
        mTer = malla(l, mLam);
      }

      /* ---------- los juguetes de cuerda ---------- */
      const ojo = (l, x, y, z, r = .075) => l.push(pz(gBo, '#ffffff', x, y, z, 0, 0, 0, r), pz(gBo, '#1d1418', x + r * .55, y + r * .08, z, 0, 0, 0, r * .55), pz(gBo, '#ffffff', x + r * .9, y + r * .35, z + r * .2, 0, 0, 0, r * .18));
      const ojos = (l, x, y, dz, r) => { ojo(l, x, y, dz, r); ojo(l, x, y, -dz, r); };
      const cachete = (l, x, y, dz) => { l.push(pz(gBo, '#ff8fa8', x, y, dz, 0, 0, 0, .04, .025, .02), pz(gBo, '#ff8fa8', x, y, -dz, 0, 0, 0, .04, .025, .02)); };
      function modelo(id) {
        const l = [];
        if (id === 'rana') {
          l.push(pz(gBo, '#45b85a', 0, .25, 0, 0, 0, 0, .3, .21, .27), pz(gBo, '#c7ec8a', .1, .21, 0, 0, 0, 0, .2, .14, .2));
          for (const s of [-1, 1]) l.push(pz(gBo, '#3aa04d', -.1, .14, s * .22, 0, 0, 0, .17, .1, .1), pz(gBo, '#f2a516', .12, .03, s * .15, 0, 0, 0, .07, .03, .06), pz(gBo, '#f2a516', -.12, .03, s * .27, 0, 0, 0, .09, .03, .07));
          l.push(pz(gBo, '#45b85a', .14, .44, .12, 0, 0, 0, .1), pz(gBo, '#45b85a', .14, .44, -.12, 0, 0, 0, .1)); ojos(l, .2, .47, .12, .07);
          l.push(pz(gCa, '#2a5a2a', .29, .27, 0, 0, 0, 0, .02, .02, .14)); cachete(l, .26, .31, .17);
        } else if (id === 'pingu') {
          l.push(pz(gBo, '#2d3f6e', 0, .34, 0, 0, 0, 0, .22, .33, .22), pz(gBo, '#ffffff', .1, .3, 0, 0, 0, 0, .15, .25, .17), pz(gBo, '#2d3f6e', .02, .62, 0, 0, 0, 0, .17));
          l.push(pz(gBo, '#fff3df', .12, .64, 0, 0, 0, 0, .09, .1, .13), pz(gCo, '#f29a1e', .25, .6, 0, 0, 0, -PI / 2, .045, .12, .045)); ojos(l, .17, .68, .07, .05); cachete(l, .19, .6, .11);
          for (const s of [-1, 1]) l.push(pz(gBo, '#2d3f6e', 0, .36, s * .21, s * .3, 0, 0, .05, .18, .09), pz(gBo, '#f29a1e', .07, .02, s * .1, 0, 0, 0, .1, .03, .06));
          l.push(pz(gBo, '#e5484d', .03, .5, 0, 0, 0, 0, .19, .04, .19));
        } else if (id === 'pato') {
          l.push(pz(gBo, '#f5c124', 0, .23, 0, 0, 0, 0, .3, .2, .23), pz(gBo, '#f5c124', .17, .48, 0, 0, 0, 0, .15), pz(gCo, '#f5c124', -.28, .34, 0, 0, 0, PI / 2.6, .08, .18, .08));
          l.push(pz(gBo, '#f28a1e', .33, .45, 0, 0, 0, 0, .1, .035, .08)); ojos(l, .27, .53, .07, .045); cachete(l, .28, .46, .11);
          for (const s of [-1, 1]) l.push(pz(gBo, '#e8ad10', -.02, .26, s * .2, 0, 0, s * .3, .16, .09, .05), pz(gBo, '#f28a1e', .04, .02, s * .1, 0, 0, 0, .1, .025, .07));
        } else if (id === 'raton') {
          l.push(pz(gBo, '#a3a8ba', 0, .2, 0, 0, 0, 0, .3, .18, .2), pz(gCo, '#a3a8ba', .32, .23, 0, 0, 0, -PI / 2, .14, .26, .14), pz(gBo, '#ff8fa8', .46, .23, 0, 0, 0, 0, .04));
          for (const s of [-1, 1]) l.push(pz(gBo, '#a3a8ba', .2, .4, s * .12, 0, 0, 0, .04, .12, .12), pz(gBo, '#ffc2d0', .22, .4, s * .12, 0, 0, 0, .02, .09, .09), pz(gBo, '#8f95a8', .1, .03, s * .12, 0, 0, 0, .07, .03, .05), pz(gBo, '#8f95a8', -.15, .03, s * .13, 0, 0, 0, .07, .03, .05));
          ojos(l, .3, .3, .07, .045);
          for (let i = 0; i < 6; i++) l.push(pz(gCi, '#ff9db8', -.3 - i * .07, .12 + Math.sin(i * .9) * .05, 0, 0, 0, PI / 2 + Math.cos(i * .9) * .5, .015, .08, .015));
        } else {
          l.push(pz(gBo, '#f27fae', 0, .28, 0, 0, 0, 0, .3, .25, .26), pz(gCi, '#f7a3c4', .3, .28, 0, 0, 0, PI / 2, .1, .07, .1), pz(gBo, '#b04a74', .34, .3, .04, 0, 0, 0, .018), pz(gBo, '#b04a74', .34, .3, -.04, 0, 0, 0, .018));
          for (const s of [-1, 1]) l.push(pz(gCo, '#e8679a', .12, .53, s * .14, s * .4, 0, -.3, .07, .13, .04), pz(gCi, '#e8679a', .14, .05, s * .14, 0, 0, 0, .06, .1, .06), pz(gCi, '#e8679a', -.14, .05, s * .14, 0, 0, 0, .06, .1, .06));
          ojos(l, .24, .4, .1, .05); cachete(l, .25, .3, .17);
          l.push(pz(gTo, '#f27fae', -.31, .33, 0, 0, PI / 2, 0, .05, .05, .5));
        }
        return l;
      }
      const gLlave = funde([pz(gCi, '#d4a52e', -.07, 0, 0, 0, 0, PI / 2, .025, .14, .025), pz(gTo, '#e0b04a', -.18, .07, 0, 0, 0, 0, .065, .065, .7), pz(gTo, '#e0b04a', -.18, -.07, 0, 0, 0, 0, .065, .065, .7)]);
      const ESC_J = 1.3;
      const CS = C.map(c => {
        const g = new T.Group(), cu = new T.Group(); g.add(cu); cu.scale.setScalar(ESC_J); esc.add(g);
        const cuerpo = new T.Mesh(funde(modelo(c.c.id)), mStd); cu.add(cuerpo);
        const ll = new T.Mesh(gLlave, mMet); const xs = { rana: -.27, pingu: -.2, pato: -.26, raton: -.27, chancho: -.28 }[c.c.id], ys = { rana: .28, pingu: .36, pato: .27, raton: .22, chancho: .3 }[c.c.id];
        ll.position.set(xs, ys, 0); cu.add(ll);
        const so = sombra(esc, 0, 0, c.z, .38, .3);
        return { g, cu, ll, so, gir: 0, rol: 0, sal: 0, yaw: PI };
      });

      /* ---------- los jugadores, al fondo de la meta ---------- */
      const XT = L + 3.1;
      const mats = P.map(p => { const m = new T.MeshStandardMaterial({ color: p.j.col, roughness: .45, metalness: .1 }); propios.push(m); return m; });
      const PS = P.map((p, i) => {
        const fig = X.figura(p.j); esc.add(fig); const F = fig.fig, base = new T.Mesh(gCi, mats[i]); base.scale.set(.48, .1, .48); esc.add(base);
        const so = sombra(esc, 0, 0, 0, .6);
        return { fig, F, A: F.arms || [], base, so, x: XT, z: 0, Hf: fig.H || 1.7, reac: '', tReac: 0, ges: '', ph: Math.random() * 9, kk: 0, podY: 0 };
      });
      function dispone() {
        // celular parado: al fondo, después de la meta (de frente a los que llegan); acostado: detrás de la pista, junto a la meta
        PS.forEach((o, i) => { const u = i - (n - 1) / 2; if (ver) { o.x = XT + (i % 2) * .35; o.z = u * 1.35; } else { o.x = L + 3.4 + u * 1.35; o.z = -4.4; } o.base.position.set(o.x, .05, o.z); o.so.position.set(o.x, 0, o.z); o.fig.position.set(o.x, .1, o.z); o.fig.rotation.set(0, ver ? -PI / 2 : -.35, 0); });
      }
      const gesto = (o, g) => { if (o.ges !== g) { o.ges = g; try { o.fig.gesto(g); } catch (e) { /* sin gesto */ } } };

      /* ---------- retratos de los juguetes para las tarjetas ---------- */
      const RET = [];
      if (conDom) {
        try {
          const rd = X.renderer, rt0 = rd.getRenderTarget(), cc = new T.Color(), ca = rd.getClearAlpha(); rd.getClearColor(cc);
          const tgt = new T.WebGLRenderTarget(256, 256), e2 = new T.Scene(), c2 = new T.PerspectiveCamera(30, 1, .1, 20);
          e2.add(new T.HemisphereLight('#ffffff', '#8a6a4a', 1.6)); const s2 = new T.DirectionalLight('#ffffff', 1.6); s2.position.set(2, 3, 3); e2.add(s2); e2.environment = X.env;
          c2.position.set(1.55, .95, 1.25); c2.lookAt(0, .38, 0);
          const px = new Uint8Array(256 * 256 * 4), lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { const v = i / 255; lut[i] = Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055)); }
          const cv = document.createElement('canvas'); cv.width = cv.height = 256; const cx = cv.getContext('2d'), id = cx.createImageData(256, 256);
          const cv2 = document.createElement('canvas'); cv2.width = cv2.height = 128; const cx2 = cv2.getContext('2d');
          rd.setClearColor(0x000000, 0);
          CS.forEach((o, k) => {
            const cl = o.cu.clone(); cl.position.set(0, 0, 0); e2.add(cl);
            rd.setRenderTarget(tgt); rd.clear(); rd.render(e2, c2); rd.readRenderTargetPixels(tgt, 0, 0, 256, 256, px); e2.remove(cl);
            for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const a = (y * 256 + x) * 4, b = ((255 - y) * 256 + x) * 4; id.data[b] = lut[px[a]]; id.data[b + 1] = lut[px[a + 1]]; id.data[b + 2] = lut[px[a + 2]]; id.data[b + 3] = px[a + 3]; }
            cx.putImageData(id, 0, 0); cx2.clearRect(0, 0, 128, 128); cx2.drawImage(cv, 0, 0, 128, 128); RET[k] = cv2.toDataURL('image/png');
          });
          rd.setRenderTarget(rt0); rd.setClearColor(cc, ca); tgt.dispose();
        } catch (e) { /* sin retratos: quedan solo los nombres */ }
      }

      /* ---------- pantallas propias ---------- */
      const el = MINI.el, tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, PER = P.filter(p => p.hum);
      let topE = null, rdE = [], x2E = null, mapaE = null, avE = null, banE = null, elE = null, relE = null, bts = null, tecE = null, lleE = null, flE = null;
      const mjE = [], ptE = [], etE = [], puE = [], filas = [], btns = [], tecs = [];
      let modoBts = tactil, muestraUI = false, banT = 0, avT = 0, botTop = 0, ladoI = 0, ladoD = 0, lleT = 0, elH = 0;
      if (conDom) {
        topE = el('div', 'ap-top', null, X.dom); topE.hidden = true;
        const f1 = el('div', 'ap-fila1', null, topE), rd = el('span', 'ap-rd', null, f1); for (let i = 0; i < NR; i++) rdE.push(el('i', null, null, rd));
        x2E = el('span', 'ap-x2', '×2', f1); x2E.hidden = true;
        const mar = el('span', 'ap-mar', null, f1); P.forEach(p => { const e = el('span', 'ap-mj', null, mar); e.style.setProperty('--c', p.j.col); e.appendChild(document.createTextNode(p.j.n)); const b = el('b', null, '0', e); mjE.push({ e, b, v: 0 }); });
        mapaE = el('div', 'ap-mapa', null, topE);
        avE = el('div', 'ap-avi', null, X.dom); avE.hidden = true;
        C.forEach((c, k) => { const e = el('div', 'ap-et', null, X.dom); e.hidden = true; etE.push(e); });
        P.forEach(p => { const u = el('div', 'ap-pu', null, X.dom); u.style.setProperty('--c', p.j.col); puE.push(u); });
        banE = el('div', 'ap-ban', null, X.dom); banE.hidden = true;
        lleE = el('div', 'ap-lle', null, X.dom); lleE.hidden = true;
        flE = el('div', 'ap-flash', null, X.dom);
        if (PER.length) {
          elE = el('div', 'ap-elige', null, X.dom); elE.hidden = true;
          relE = el('div', 'ap-reloj', '', elE);
          PER.forEach(p => {
            const f = el('div', 'ap-fa', null, elE); f.style.setProperty('--c', p.j.col);
            const b = el('b', null, null, f); b.appendChild(document.createTextNode(p.j.n)); const tt = X.ent.textos(p.i), q = tt.esq[0];
            const sm2 = el('small', null, null, b); if (!tactil && q) { el('kbd', null, q.mov[1], sm2); el('kbd', null, q.mov[3], sm2); sm2.appendChild(document.createTextNode(' ')); el('kbd', null, q.acc, sm2); } else sm2.textContent = 'toca uno';
            const cs = CORR.map((cc, k) => {
              const c = el('button', 'ap-c', null, f); c.type = 'button'; c.setAttribute('aria-label', p.j.n + ' apuesta por ' + cc.n);
              if (RET[k]) { const im = el('img', null, null, c); im.src = RET[k]; im.alt = ''; } c.appendChild(document.createTextNode(cc.n)); const em = el('em', null, TER[cc.ter].n, c); em.style.setProperty('--t', TER[cc.ter].col);
              const pulsa = e => { e.preventDefault(); e.stopPropagation(); if (fase !== 'apuesta' || p.ya) return; p.sel = k; ponSel(p); if (!apuesta(p, k)) noPuede(p); };
              c.addEventListener('pointerdown', pulsa); return c;
            });
            el('span', 'ap-ok', '✓ ¡' + p.j.n + ' ya apostó!', f);
            filas[p.i] = { f, cs };
          });
          bts = el('div', 'ap-bts', null, X.dom); bts.hidden = true;
          PER.forEach(p => {
            const b = el('button', 'ap-bt ap-off', null, bts); b.type = 'button'; b.style.setProperty('--c', p.j.col); b.setAttribute('aria-label', p.j.n + ': ¡Cuerda!');
            const t1 = el('span', null, '¡Cuerda!', b), t2 = el('small', null, PER.length > 1 ? p.j.n : 'Espera…', b);
            const pulsa = e => { e.preventDefault(); e.stopPropagation(); b.classList.add('ap-ap'); setTimeout(() => b.classList.remove('ap-ap'), 110); toca(p); };
            b.addEventListener('pointerdown', pulsa); btns[p.i] = { b, t1, t2, p, k: '' };
          });
          tecE = el('div', 'ap-tec', null, X.dom); tecE.hidden = true;
          PER.forEach(p => { const tt = X.ent.textos(p.i), q = tt.esq[0]; if (!q) return; const e = el('div', 'ap-te', null, tecE); e.style.setProperty('--c', p.j.col); el('i', null, null, e); el('kbd', null, q.acc, e); if (tt.esq[1]) el('kbd', null, tt.esq[1].acc, e); const s = el('span', null, PER.length > 1 ? p.j.n + ': ¡Cuerda!' : '¡Cuerda!', e); tecs[p.i] = { e, s, k: '' }; });
          if (!tactil) { const f = () => { modoBts = true; acomoda(); window.removeEventListener('touchstart', f, true); }; window.addEventListener('touchstart', f, true); quita.push(() => window.removeEventListener('touchstart', f, true)); }
        }
      }
      function ponMapa() {
        if (!conDom) return; mapaE.textContent = ''; ptE.length = 0;
        el('span', 'ap-ext', null, mapaE).style.flex = String(X0);
        terr.forEach(te => { const s = el('span', null, TER[te].n, mapaE); s.style.flex = String(SEG); s.style.setProperty('--c', TER[te].col); });
        el('span', 'ap-ext', null, mapaE).style.flex = String(L - X0 - 5 * SEG); el('span', null, null, mapaE).style.flex = '1.2';
        C.forEach((c, k) => { const e = el('i', 'ap-pt', null, mapaE); e.style.setProperty('--c', c.c.col); ptE.push(e); });
      }
      function ponPuntosMapa() {
        if (!conDom || !ptE.length) return; const w = mapaE.clientWidth - 6;
        C.forEach((c, k) => { const e = ptE[k], x = 3 + w * clamp(c.x / (L + 1.2), 0, 1); if (e._x == null || Math.abs(e._x - x) > .4) { e._x = x; e.style.left = x.toFixed(1) + 'px'; } });
      }
      function cartel(txt, sub, ms = 1600, c = '#e2501c') {
        if (!conDom) return; banE.style.setProperty('--c', c); banE.textContent = ''; banE.appendChild(document.createTextNode(txt)); if (sub) el('small', null, sub, banE);
        banE.hidden = false; banE._t = null; banE.style.setProperty('--d', (ms / 1000) + 's'); banE.classList.remove('ap-pop'); void banE.offsetWidth; banE.classList.add('ap-pop'); banT = ms / 1000;
      }
      function aviso(txt, c = '#2b1a24', ms = 1400) {
        if (!conDom) return; avE.textContent = txt; avE.style.setProperty('--c', c); avE.style.setProperty('--d', (ms / 1000) + 's'); avE.hidden = false; avE.classList.remove('ap-pop'); void avE.offsetWidth; avE.classList.add('ap-pop'); avT = ms / 1000;
        avE.style.top = ((topE && !topE.hidden ? topE.offsetTop + topE.offsetHeight : 8) + 8) + 'px';
      }
      function ponTop() {
        if (!conDom || !R) return;
        rdE.forEach((e, i) => { e.className = i < r ? 'ap-ok' : i === r ? 'ap-on' : ''; }); x2E.hidden = R.x < 2;
        P.forEach((p, i) => { const m = mjE[i]; if (m.v !== p.pts) { m.v = p.pts; m.b.textContent = String(p.pts); } });
      }
      function ponSel(p) { const f = filas[p.i]; if (!f) return; f.cs.forEach((c, k) => c.classList.toggle('ap-sel', k === p.sel && !p.ya)); f.f.classList.toggle('ap-hecho', p.ya); }
      function ponBotones() {
        if (!bts) return;
        for (const bb of btns) {
          if (!bb) continue; const p = bb.p, c = p.ap >= 0 ? C[p.ap] : null; let kk, t2;
          if (fase === 'carrera' && !p.usada && c && c.fin < 0) { kk = enZona(c) ? 'zona' : 'on'; t2 = kk === 'zona' ? '¡Ahora rinde más!' : 'a tu ' + c.c.n; }
          else if (p.usada) { kk = 'hecho'; t2 = p.bono ? '¡Buen empujón!' : '¡Le diste cuerda!'; }
          else { kk = 'off'; t2 = fase === 'revela' ? 'Espera…' : PER.length > 1 ? p.j.n : ' '; }
          const clave = kk + t2; if (bb.k === clave) continue; bb.k = clave;
          bb.b.classList.toggle('ap-off', kk === 'off'); bb.b.classList.toggle('ap-hecho', kk === 'hecho'); bb.b.classList.toggle('ap-zona', kk === 'zona'); bb.t1.textContent = kk === 'hecho' ? '✓' : '¡Cuerda!'; bb.t2.textContent = t2;
        }
        tecs.forEach((q, i) => { if (!q) return; const p = P[i], c = p.ap >= 0 ? C[p.ap] : null, k = p.usada ? 'h' : fase === 'carrera' && c && enZona(c) ? 'z' : ''; if (q.k === k) return; q.k = k; q.e.classList.toggle('ap-hecho', k === 'h'); q.e.classList.toggle('ap-zona', k === 'z'); q.s.textContent = (PER.length > 1 ? p.j.n + ': ' : '') + (k === 'h' ? '✓ ¡Listo!' : '¡Cuerda!'); });
      }
      let sa = { arr: 8, aba: 8, izq: 6, der: 6 };
      function acomoda() {
        if (!conDom) return;
        if (topE) topE.hidden = !muestraUI;
        const enAp = fase === 'apuesta' && muestraUI;
        if (elE) {
          elE.hidden = !enAp;
          if (enAp) { elE.classList.toggle('ap-mini', !ver && H <= 520 && PER.length > 1); elE.style.bottom = Math.max(10, sa.aba + 4) + 'px'; elH = elE.offsetHeight; }
        }
        if (bts) {
          const enC = muestraUI && !enAp && fase !== 'podio';
          bts.hidden = !(modoBts && enC); if (tecE) tecE.hidden = modoBts || !enC;
          const bs = btns.filter(Boolean), m = bs.length, sb = Math.max(12, sa.aba), chico = H <= 520;
          botTop = H; ladoI = ladoD = 0;
          if (ver || m > 2) {
            const hh = ver ? (m > 2 ? 72 : 84) : 64, gap = 10, ww = m === 1 ? Math.min(340, W * .86) : Math.min(ver ? 999 : 190, (W - 24 - gap * (m - 1)) / m), x0 = (W - (ww * m + gap * (m - 1))) / 2;
            bs.forEach((bb, i) => { const s = bb.b.style; s.width = ww + 'px'; s.height = hh + 'px'; s.left = (x0 + i * (ww + gap)) + 'px'; s.top = (H - sb - 10 - hh) + 'px'; s.fontSize = m > 2 ? '24px' : ''; });
            botTop = H - sb - 10 - hh;
          } else {
            const hh = chico ? 70 : 84, ww = chico ? 160 : 200;
            bs.forEach((bb, i) => { const izq = m === 2 && i === 0, s = bb.b.style; s.width = ww + 'px'; s.height = hh + 'px'; s.fontSize = ''; s.top = (H - sb - hh) + 'px'; const li = Math.max(16, sa.izq + 6), ld = Math.max(16, sa.der + 6); s.left = izq ? li + 'px' : (W - ld - ww) + 'px'; if (izq) ladoI = li + ww; else ladoD = ld + ww; });
          }
        }
      }

      /* ---------- sonidos (todo sintetizado) ---------- */
      const S = {
        cuerda(n2 = 10, v = .035) { for (let i = 0; i < n2; i++) { son.tono(2500 + (i % 2) * 300, 2300, .014, 'square', v, i * .05); son.ruido(.02, 4200, 3000, v * .9, 3, i * .05); } },
        mueve() { son.tono(900, 900, .03, 'triangle', .05); },
        elige() { son.tono(620, 930, .09, 'triangle', .1); son.tono(930, 1240, .08, 'triangle', .06, .08); },
        pito() { son.tono(1850, 2050, .1, 'sine', .14); son.tono(1850, 2100, .3, 'sine', .14, .14); son.tono(3700, 4200, .3, 'sine', .02, .14); },
        paso(a) { son.tono(a ? 1500 : 1250, a ? 1400 : 1150, .015, 'square', .012); },
        empuje() { son.tono(260, 1300, .3, 'sawtooth', .05); son.tono(520, 1800, .3, 'triangle', .06); this.cuerda(5, .03); },
        turbo() { son.tono(180, 900, .16, 'triangle', .13); son.tono(900, 420, .22, 'sine', .07, .16); },
        cae() { son.tono(150, 55, .25, 'sine', .22); son.ruido(.14, 700, 200, .12, 1); son.tono(1400, 900, .1, 'triangle', .04, .2); son.tono(1600, 1000, .1, 'triangle', .04, .32); },
        agua() { son.ruido(.3, 2000, 500, .07, 1.2); },
        punta() { son.tono(780, 1040, .08, 'triangle', .07); },
        recta() { son.notas([523, 659, 784], .08, 'square', .045); },
        meta(k) { if (k === 0) { son.notas([784, 988, 1175, 1568], .08, 'triangle', .1); son.ruido(.6, 1800, 900, .05, .6); } else son.tono(660 - k * 60, 660 - k * 60, .1, 'triangle', .06); },
        foto() { son.ruido(.04, 5000, 4000, .16, 2); son.ruido(.09, 2600, 1400, .1, 2, .07); },
        redoble(dur) { for (let i = 0; i < dur / .05; i++) son.ruido(.045, 280, 200, .045 + i * .002, .9, i * .05); },
        fanfarria() { son.notas([523, 659, 784, 1047], .11, 'square', .06); son.notas([262, 330, 392, 523], .11, 'triangle', .07); },
        punto() { son.notas([880, 1320], .07, 'triangle', .07); },
        no() { son.tono(220, 180, .08, 'square', .03); }
      };

      /* ---------- estado de la vista ---------- */
      const co = { x: 0, y: 4, z: 14, lx: 0, ly: 1, lz: 0, fov: 40 }, cm = Object.assign({}, co);
      let pod = null, tGol = 0, sigPaso = 0, pasoA = 0, foto = 0, fotoYa = false, festejo = 0;
      const charcoVisto = new Set();

      function carrera() {
        armaTerrenos(); ponMapa(); corte = true; fotoYa = false; foto = 0; lent = 1; charcoVisto.clear();
        CS.forEach((o, k) => { o.rol = 0; o.sal = 0; o.gir = 0; o.g.visible = true; });
        PS.forEach(o => { o.reac = ''; o.tReac = 0; });
        P.forEach(p => { ponSel(p); });
        etE.forEach(e => { e.hidden = true; });
        if (lleE) lleE.hidden = true; lleT = 0;
        ponTop(); cartel(R.tit, (NR > 1 ? 'Carrera ' + (r + 1) + ' de ' + NR : 'Carrera de práctica') + ' · ' + (R.sub ? R.sub : PER.length ? '¡Apuesta por un juguete!' : 'Apuestan…'), 1500, R.x > 1 ? '#7a52d6' : '#e2501c');
        acomoda();
        S.cuerda(6, .02);
      }
      function aposto(p) { if (p.hum) { S.elige(); ponSel(p); } }
      function mueveV(p) { S.mueve(); ponSel(p); }
      function revela() {
        acomoda(); S.cuerda(16, .04);
        CORR.forEach((cc, k) => {
          const e = etE[k]; if (!e) return; e.textContent = ''; const ps = P.filter(p => p.ap === k); e.hidden = !ps.length; e._t = null;
          ps.forEach((p, u) => { const s = el('span', null, p.j.n, e); s.style.setProperty('--c', p.j.col); s.style.animationDelay = (u * .08) + 's'; });
          e.classList.remove('ap-pop'); void e.offsetWidth; e.classList.add('ap-pop');
        });
        if (ptE.length) PER.forEach(p => { const e = ptE[p.ap]; if (e) { e.classList.add('ap-mio'); e.style.setProperty('--m', p.j.col); } });
        cartel('¡A sus marcas!', 'Así apostaron · cada uno tiene una «¡Cuerda!»', 1400, '#2f7de1');
      }
      function largada() {
        S.pito(); aviso('¡Fuera!', '#45b85a', 900); acomoda();
        if (conDom && PER.length) CORR.forEach((cc, k) => { const e = etE[k]; [...e.children].forEach((s2, u) => { const p = P.filter(q => q.ap === k)[u]; if (p && !p.j.humano) s2.remove(); }); e.hidden = !e.children.length; e._t = null; });
      }
      function empujon(p, c, z) {
        S.empuje(); const o = CS[c.k]; o.gir = 1.6;
        ch.emite(c.x - .2, alto(c.x) + .5, c.z, { n: 14, col: [p.j.col, '#ffe08a', '#ffffff'], vel: 2, arriba: 2, tam: .06, vida: .6 });
        if (conDom) { const u = puE[p.i]; u.textContent = (z ? '¡Cuerda! +1' : '¡Cuerda!'); u._t = null; u.classList.remove('ap-pop'); void u.offsetWidth; u.classList.add('ap-pop'); u.t = 1.5; u.k = c.k; }
        const bb = btns[p.i]; if (bb) bb.k = '';
      }
      function sorpresa(q, c) {
        const o = CS[c.k];
        if (q === 'turbo') { S.turbo(); aviso('¡Turbo para ' + (c.c.n === 'Rana' ? 'la ' : 'el ') + c.c.n + '!', c.c.col, 1500); ch.emite(c.x - .3, alto(c.x) + .3, c.z, { n: 18, col: ['#ffd23f', '#ff8a3d', '#ffffff'], vel: 2.6, arriba: 1.5, tam: .07, vida: .5 }); o.gir = 2.5; }
        else { S.cae(); aviso('¡Se tropezó ' + (c.c.n === 'Rana' ? 'la ' : 'el ') + c.c.n + '!', '#2b1a24', 1500); o.rol = 1; }
      }
      function punta(c) { if (rt < 2 || avT > .25) return; S.punta(); aviso('¡' + (c.c.n === 'Rana' ? 'La ' : 'El ') + c.c.n + ' pasa adelante!', c.c.col, 1100); }
      function recta() { S.recta(); aviso('¡Recta final!', '#e2501c', 1200); }
      function cruza(c) {
        S.meta(c.lug);
        if (c.lug === 0) { ch.emite(L, 2.3, 0, { n: 40, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 3.2, arriba: 3, tam: .07, vida: 1.5, g: 6, plano: true }); sac = .25; }
        if (lent < 1 && c.lug >= 1) { lent = 1; }
      }
      function llegada() {
        lent = 1; S.fanfarria(); festejo = 1.5;
        PS.forEach((o, i) => { const p = P[i], lg = C[p.ap].lug; o.reac = lg === 0 ? 'festeja' : lg <= 1 ? 'feliz' : lg >= 3 ? 'triste' : 'aplaude'; o.tReac = T_LL; });
        if (conDom) {
          const g0 = CORR[lleg[0]];
          // en celular parado la tarjeta ya dice quién ganó (el cartel quedaría encima de ella)
          lleE.textContent = ''; el('h3', null, ver ? '¡Ganó ' + (g0.n === 'Rana' ? 'la ' : 'el ') + g0.n + '!' : 'Llegada', lleE);
          lleg.forEach((k, i) => { const f = el('div', 'ap-lf' + (i === 0 ? ' ap-1' : ''), null, lleE); el('i', null, (i + 1) + 'º', f); if (RET[k]) { const im = el('img', null, null, f); im.src = RET[k]; im.alt = ''; } el('span', null, CORR[k].n, f); P.filter(p => p.ap === k).forEach(p => { const u = el('u', null, p.j.n + ' +' + p.gan, f); u.style.setProperty('--c', p.j.col); }); });
          lleE.hidden = false; lleE._t = null; lleE.classList.remove('ap-pop'); void lleE.offsetWidth; lleE.classList.add('ap-pop'); lleT = T_LL;
          etE.forEach(e => { e.hidden = true; });
          setTimeout(() => { if (V) { ponTop(); S.punto(); } }, 400);
        }
        const g = CORR[lleg[0]], gs = P.filter(p => p.ap === lleg[0]);
        if (!ver) cartel('¡Ganó ' + (g.n === 'Rana' ? 'la ' : 'el ') + g.n + '!', gs.length ? (gs.map(p => p.j.n).join(' y ') + ' +' + gs[0].gan) : 'Nadie apostó por ' + (g.n === 'Rana' ? 'ella' : 'él'), 1500, g.col);
        acomoda();
      }
      function finalV(ord) {
        const g = P[ord[0]]; cartel('¡' + g.j.n + ' gana!', g.pts + ' puntos', 2100, g.j.col); S.fanfarria();
        PS.forEach((o, i) => { o.reac = i === ord[0] ? 'festeja' : 'aplaude'; o.tReac = 3; });
        if (lleE) lleE.hidden = true; lleT = 0;
      }
      function noPuede(p) { const bb = btns[p.i]; if (bb) { bb.b.classList.remove('ap-no'); void bb.b.offsetWidth; bb.b.classList.add('ap-no'); } const q = tecs[p.i]; if (q) { q.e.classList.remove('ap-no'); void q.e.offsetWidth; q.e.classList.add('ap-no'); } S.no(); }

      /* ---------- podio ---------- */
      const XP = L + 8.5;
      function podio(ord) {
        if (conDom) X.dom.classList.add('ap-podio');
        pod = new T.Group(); esc.add(pod); pod.position.set(XP, 0, 0);
        const xs = [[-.85, .85], [0, -1.7, 1.7], [-.85, -2.55, .85, 2.55]][ord.length - 2] || [0], hs = [1.0, .68, .46, .3];
        const l = [], cvN = document.createElement('canvas'); cvN.width = 512; cvN.height = 128; const cn = cvN.getContext('2d'); cn.textAlign = 'center'; cn.textBaseline = 'middle';
        ord.forEach((pi, kk) => { const x = xs[kk], h = hs[Math.min(kk, 3)]; l.push(pz(gRc, ['#ffc93d', '#dfe4ea', '#eda06a', '#d9c2ad'][kk], x, h / 2, 0, 0, 0, 0, 1.3, h, 1.1), pz(gRc, '#fff8ea', x, h + .02, 0, 0, 0, 0, 1.34, .05, 1.14)); });
        malla(l, mStd, pod);
        ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'].forEach((c, i) => { const ox = i * 128 + 64; cn.fillStyle = c; cn.beginPath(); cn.arc(ox, 64, 56, 0, TAU); cn.fill(); cn.fillStyle = '#fff'; cn.beginPath(); cn.arc(ox, 64, 44, 0, TAU); cn.fill(); cn.fillStyle = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'][i]; cn.font = '600 64px ' + FUENTE; cn.fillText(String(i + 1), ox, 68); });
        const txN = new T.CanvasTexture(cvN); txN.colorSpace = T.SRGBColorSpace; const mN = new T.MeshBasicMaterial({ map: txN, transparent: true, toneMapped: false }); propios.push(txN, mN);
        ord.forEach((pi, kk) => {
          const o = PS[pi], x = xs[kk], h = hs[Math.min(kk, 3)]; o.x = XP + x; o.z = 0; o.podY = h; o.fig.position.set(x, h, 0); o.fig.rotation.set(0, 0, 0); pod.add(o.fig); o.base.visible = false; o.so.visible = false; o.kk = kk;
          const q = Math.min(.44, h * .82), g = new T.PlaneGeometry(q, q), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, (kk + u.getX(i)) / 4); geos.push(g); const m = new T.Mesh(g, mN); m.position.set(x, h * .5, .565); pod.add(m); sombra(pod, x, 0, .05, .85);
        });
        CS.forEach(o => { o.g.visible = false; o.so.visible = false; });
        corte = true; S.fanfarria();
      }

      /* ---------- cámara ---------- */
      function margen() {
        const m = { arr: sa.arr + 4, aba: sa.aba + 4, izq: sa.izq + 4, der: sa.der + 4 };
        if (conDom) {
          if (topE && !topE.hidden) m.arr = Math.max(m.arr, (topE.offsetTop || 8) + (topE.offsetHeight || 60) + 6);
          if (elE && !elE.hidden) m.aba = Math.max(m.aba, (parseFloat(elE.style.bottom) || 10) + elH + 8);
          else if (bts && !bts.hidden) { if (botTop < H) m.aba = Math.max(m.aba, H - botTop + 8); if (ladoI) m.izq = Math.max(m.izq, ladoI + 8); if (ladoD) m.der = Math.max(m.der, ladoD + 8); }
          else if (tecE && !tecE.hidden) m.aba = Math.max(m.aba, 56);
        }
        return m;
      }
      function encuadra(pts, az, el2, fov, mg, yM) {
        // se encuadra con los puntos corridos al origen (MINI.encuadre se queda pensando para siempre si todos quedan muy lejos detrás de la vista)
        let ox = 0, oz = 0; for (const p of pts) { ox += p[0]; oz += p[2]; } ox /= pts.length; oz /= pts.length;
        const q = MINI.encuadre(cam, pts.map(p => [p[0] - ox, p[1], p[2] - oz]), { az, el: el2, W, H, fov, y: yM, margen: mg }), ce = Math.cos(el2);
        q.x += ox; q.z += oz;
        return { x: q.x + Math.sin(az) * ce * q.d, y: q.y + Math.sin(el2) * q.d, z: q.z + Math.cos(az) * ce * q.d, lx: q.x, ly: q.y, lz: q.z, fov };
      }
      let mgT = 0, MG = null;
      function camara(dt) {
        const k = MINI.forma(W, H);
        mgT -= dt; if (!MG || mgT <= 0) { if (conDom) { const m = MINI.margenes(X.dom, { hud: '.ap-nada' }); if (m.aba !== sa.aba || m.arr !== sa.arr || m.izq !== sa.izq || m.der !== sa.der) { sa = m; acomoda(); } } MG = margen(); mgT = .3; }
        const az = ver ? -PI / 2 : 0;
        if (fase === 'podio' && pod) {
          const m = Object.assign({}, MG); const re = X.dom.querySelector('.mn-res');
          if (re) { const b = re.getBoundingClientRect(), b0 = X.dom.getBoundingClientRect(); if (ver || b.left - b0.left < W * .45) m.aba = Math.max(m.aba, H - (b.top - b0.top) + 10); else m.der = Math.max(m.der, W - (b.left - b0.left) + 14); }
          const l = [[XP - 1.5, 0, .8], [XP + 1.5, 0, .8]]; for (const o of PS) l.push([o.x - .7, 0, .7], [o.x + .7, 0, .7], [o.x, o.podY + o.Hf + .15, 0]);
          Object.assign(cm, encuadra(l, 0, MINI.mezcla(.34, .24, k), MINI.mezcla(44, 34, k), m, 1.4));
        } else if (fase === 'apuesta' || fase === 'intro' || fase === 'cuenta' || (fase === 'revela' && !demo)) {
          // detrás de la salida, mirando la pista: se ven los cinco juguetes y el orden de los terrenos
          const l = []; for (const c of C) l.push([-.5, 0, c.z - .5], [-.5, 0, c.z + .5], [0, 1.05, c.z]); const xf = ver ? 15 : 12; l.push([xf, 0, -3.2], [xf, 0, 3.2]);
          Object.assign(cm, encuadra(l, -PI / 2 + (ver ? 0 : .5), ver ? .6 : .46, ver ? 34 : MINI.mezcla(42, 34, k), MG, .4));
          if (fase === 'intro') { const a = .12 * Math.sin(tv * .4), dx = cm.x - cm.lx, dz = cm.z - cm.lz, c = Math.cos(a), s = Math.sin(a); cm.x = cm.lx + dx * c + dz * s; cm.z = cm.lz - dx * s + dz * c; }
        } else if (fase === 'llegada' || fase === 'final') {
          const l = [[L - 1.2, 0, -3.3], [L - 1.2, 0, 3.3], [L + 2.2, 0, -3.3], [L + 2.2, 0, 3.3]]; for (const o of PS) l.push([o.x, 0, o.z], [o.x, o.Hf + .3, o.z]);
          const m = Object.assign({}, MG); if (lleE && !lleE.hidden) { if (ver) m.arr = Math.max(m.arr, lleE.offsetHeight + (topE ? topE.offsetTop + topE.offsetHeight : 0) + 18); else m.izq = Math.max(m.izq, lleE.offsetWidth + 24); }
          if (!ver && banE && !banE.hidden && banE._py != null) m.arr = Math.max(m.arr, banE._py + (banE._h || 0) + 8);   // que el cartel no tape a nadie
          Object.assign(cm, encuadra(l, az, ver ? .5 : MINI.mezcla(.4, .3, k), MINI.mezcla(46, 36, k), m, .8));
        } else {
          // la carrera: sigue al grupo
          let a = 1e9, b = -1e9; for (const c of C) { const x = Math.min(c.x, L + .6); a = Math.min(a, x); b = Math.max(b, x); }
          if (foto > 0) { const xs2 = C.filter(c => c.x > L - 4).map(c => c.x); if (xs2.length) { a = Math.min(...xs2); b = Math.max(...xs2); } }
          // en celular parado se ve poco detrás del último y bastante pista por delante
          if (ver) { a -= .9; b = Math.max(b + 1.5, a + 9); } else { const span = MINI.mezcla(9.5, 6.8, k); if (b - a < span) { const m2 = (a + b) / 2 + MINI.mezcla(1.6, 1.1, k); a = m2 - span / 2; b = m2 + span / 2; } }
          a = Math.max(a, -2.2); const l = [[a - .4, 0, -3.1], [a - .4, 0, 3.1], [b + 1, 0, -3.1], [b + 1, 0, 3.1], [(a + b) / 2, 1.5, 0]];
          Object.assign(cm, encuadra(l, az, ver ? .66 : MINI.mezcla(.6, .56, k), ver ? 30 : MINI.mezcla(46, 36, k), MG, .3));
          if (foto > 0) cm.fov *= .9;
        }
        const kk = corte ? 1 : 1 - Math.exp(-dt * (fase === 'carrera' ? 4 : 3)); corte = false;
        for (const c of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov']) co[c] += (cm[c] - co[c]) * kk;
        cam.fov = co.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
        cam.position.set(co.x, co.y, co.z); if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .2; cam.position.y += (Math.random() - .5) * sac * .2; }
        cam.lookAt(co.lx, co.ly, co.lz); cam.updateMatrixWorld();
      }

      /* ---------- cada cuadro ---------- */
      const aP = (x, y, z) => MINI.aPantalla(x, y, z, cam, W, H);
      const tamDe = e => { if (e._t == null || tv - e._t > .4 || tv < e._t) { e._w = e.offsetWidth; e._h = e.offsetHeight; e._t = tv; } return e; };
      function pon(e, px, py) { if (e._px != null && Math.abs(e._px - px) < .5 && Math.abs(e._py - py) < .5) return; e._px = px; e._py = py; e.style.translate = px.toFixed(1) + 'px ' + py.toFixed(1) + 'px'; }
      function ancla(e, x, y, z, ax, ay, dx = 0, dy = 0) {
        const s = aP(x, y, z); if (!s[2]) { if (e.style.visibility !== 'hidden') e.style.visibility = 'hidden'; return; } if (e.style.visibility) e.style.visibility = '';
        tamDe(e); const w = e._w, h = e._h; let px = s[0] - w * ax + dx, py = s[1] - h * ay + dy; px = clamp(px, 6, W - w - 6); py = clamp(py, 6, H - h - 6); pon(e, px, py); return [px, py, w, h];
      }
      function cuadro(dt) {
        tv += dt; sac = Math.max(0, sac - dt * 2.2);
        // foto final: cámara lenta cuando dos llegan pegados
        if (fase === 'carrera' && !fotoYa) {
          const xs2 = C.filter(c => c.fin < 0).map(c => c.x).sort((a, b) => b - a);
          if (xs2.length >= 2 && !lleg.length && xs2[0] > L - 1.6 && xs2[0] - xs2[1] < .45) { fotoYa = true; foto = 1; lent = .32; S.redoble(.9); aviso('¡Foto final!', '#2b1a24', 1400); }
        }
        if (foto > 0) { foto -= dt; if (lleg.length >= 2 || foto <= 0) { if (lent < 1) { lent = 1; S.foto(); if (conDom) { flE.classList.remove('ap-pop'); void flE.offsetWidth; flE.classList.add('ap-pop'); } } if (foto > .2) foto = .2; } }
        // juguetes
        const enPodio = fase === 'podio' && pod;
        C.forEach((c, k) => {
          const o = CS[k], id = c.c.id;
          if (enPodio) { o.cu.position.y = Math.abs(Math.sin(tv * 6 + k)) * .12; o.ll.rotation.x += dt * 6; return; }
          const h = alto(c.x), h2 = alto(c.x + .2), pend = Math.atan2(h2 - h, .2), te = terAt(c.x);
          const vv = fase === 'carrera' || fase === 'llegada' ? c.v : 0; c.ph += dt * vv * 5.2 * (id === 'raton' ? 1.4 : 1);
          o.yaw += ((fase === 'apuesta' ? PI : 0) - o.yaw) * Math.min(1, dt * 5);
          o.g.position.set(c.x, h, c.z); o.g.rotation.set(0, o.yaw + (fase === 'apuesta' ? Math.sin(tv * 1.3 + k) * .18 : 0), 0); o.so.position.set(c.x, h + .01, c.z);
          let y = 0, rx = 0, rz = pend;
          if (id === 'rana') { y = Math.abs(Math.sin(c.ph * .5)) * (vv > .1 ? .22 : 0); rz += vv > .1 ? -Math.cos(c.ph * .5) * .2 : 0; }
          else if (id === 'pingu') { rx = Math.sin(c.ph * .6) * (vv > .1 ? .2 : .05); if (te === 'tobogan' && pend < -.05) { rz = pend - 1.25; y = .18; rx = 0; } }
          else if (id === 'pato') { rx = Math.sin(c.ph * .6) * (vv > .1 ? .16 : .04); if (te === 'charco') y = -.06 + Math.sin(tv * 5) * .02; }
          else if (id === 'raton') { y = Math.abs(Math.sin(c.ph)) * .05 * (vv > .1 ? 1 : 0); }
          else { y = Math.abs(Math.sin(c.ph * .7)) * .07 * (vv > .1 ? 1 : 0); if (te === 'lodo') rx = Math.sin(tv * 9) * .12; }
          if (fase === 'apuesta' || fase === 'revela') y += Math.abs(Math.sin(tv * 3 + k * 1.3)) * .05;
          // tropezón: se cae de costado y se levanta
          if (o.rol > 0) { o.rol = Math.max(0, o.rol - dt / .95); const u = o.rol, a = u > .75 ? sm((1 - u) / .25) : u > .25 ? 1 : sm(u / .25); rx = a * 1.45; y = a * .12; }
          o.cu.position.y = y; o.cu.rotation.set(rx, 0, rz);
          o.gir = Math.max(0, o.gir - dt * .8); o.ll.rotation.x += dt * (2 + vv * 2.5 + o.gir * 14);
          if (fase === 'revela') o.ll.rotation.x += dt * 20;
          // agua y lodo salpican
          if (fase === 'carrera' && (te === 'charco' || te === 'lodo') && vv > .5 && Math.random() < dt * 9) ch.emite(c.x - .2, .1, c.z, { n: 2, col: te === 'charco' ? ['#bfe6ff', '#ffffff'] : ['#6b4026', '#8a5a36'], vel: 1.1, arriba: 1.6, tam: .05, vida: .4 });
          if (fase === 'carrera' && te === 'charco' && !charcoVisto.has(k)) { charcoVisto.add(k); if (k === lider) S.agua(); }
          if (o.gir > .6 && Math.random() < dt * 20) ch.emite(c.x - .35, h + .35, c.z, { n: 1, col: ['#ffe08a', '#ffffff'], vel: .6, arriba: .8, tam: .05, vida: .35 });
        });
        anillos.forEach(a => { const u = (tv * .5 + a.userData.f) % 1; a.scale.setScalar(.3 + u * 1.1); a.material.opacity = .45; });
        // tic-tac de las cuerdas durante la carrera
        if (fase === 'carrera') { sigPaso -= dt; if (sigPaso <= 0) { sigPaso = .085; pasoA ^= 1; S.paso(pasoA); } }
        // jugadores
        PS.forEach((o, i) => {
          const p = P[i], A = o.A, F = o.F; o.tReac -= dt;
          if (fase === 'podio') return;
          if (o.tReac <= 0 && o.reac) o.reac = '';
          const c = p.ap >= 0 ? C[p.ap] : null; let modo = false, g = 'normal';
          if (o.reac === 'festeja') { modo = 'festeja'; g = 'risa'; }
          else if (o.reac === 'triste') { modo = 'triste'; g = 'triste'; }
          else if (o.reac === 'feliz' || o.reac === 'aplaude') g = 'feliz';
          else if (fase === 'carrera' && c) { g = c.cae > 0 ? 'wow' : c.k === lider ? 'risa' : 'feliz'; if (c.k === lider && c.x > L * .6) modo = 'festeja'; }
          o.fig.anim(tv + o.ph, modo);
          o.fig.position.y = .1;
          if (!modo && A.length > 1 && F.head) {
            if (o.reac === 'aplaude' || o.reac === 'feliz') { A[0].rotation.x = A[1].rotation.x = -1.3; A[0].rotation.z = .2 + .3 * Math.abs(Math.sin(tv * 14 + i)); A[1].rotation.z = -A[0].rotation.z; }
            else if (fase === 'carrera' && c) { const w = Math.sin(tv * 8 + o.ph); A[0].rotation.x = -2.6 + w * .3; A[0].rotation.z = .3; A[1].rotation.x = -.4; F.head.rotation.x = .25; o.fig.position.y += Math.abs(w) * .04; if (c.cae > 0) { A[1].rotation.x = -2.4; A[1].rotation.z = -.5; } }
            else { F.head.rotation.x = .2; }
          }
          gesto(o, g);
        });
        if (fase === 'podio' && pod) PS.forEach((o, i) => {
          const kk = o.kk, gan = kk === 0, ult = kk === n - 1 && n > 2;
          o.fig.anim(tv + o.ph, gan ? 'festeja' : ult ? 'triste' : false); gesto(o, gan ? 'risa' : ult ? 'triste' : 'feliz');
          if (!gan && !ult && o.A.length > 1) { o.A[0].rotation.x = o.A[1].rotation.x = -1.3; o.A[0].rotation.z = .2 + .3 * Math.abs(Math.sin(tv * 14 + kk)); o.A[1].rotation.z = -o.A[0].rotation.z; }
        });
        // confeti
        festejo -= dt;
        if (fase === 'final' || fase === 'podio' || festejo > 0) { tGol -= dt; if (tGol <= 0) { tGol = .07; const cx = fase === 'podio' ? XP : L + 1; ch.emite(cx + (Math.random() - .5) * 7, 6, (Math.random() - .5) * 5, { n: 2, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 1, arriba: 0, tam: .065, vida: 4, g: 3.5, plano: true }); } }
        camara(dt);
        // pantallas que siguen a la escena
        if (conDom) {
          const vivo = muestraUI && fase !== 'podio';
          const rs = [];
          C.forEach((c, k) => { const e = etE[k]; if (e.hidden) return; if (!vivo || fase === 'llegada' || fase === 'final') { e.hidden = true; return; } const q = ancla(e, c.x, alto(c.x) + 1.2, c.z, .5, 1); if (q) rs.push({ e, q }); });
          // si dos etiquetas se tocan, la de más arriba en pantalla sube un poco
          rs.sort((a, b) => b.q[1] - a.q[1]);
          // tope: debajo del marcador y del aviso del medio (si está), para que ninguna etiqueta lo tape
          const tope = Math.max(topE && !topE.hidden ? topE.offsetTop + topE.offsetHeight + 4 : 6, avE && !avE.hidden ? avE.offsetTop + avE.offsetHeight + 4 : 0);
          for (let i = 0; i < rs.length; i++) for (let j = 0; j < i; j++) { const A = rs[j].q, Bq = rs[i].q; if (Bq[0] < A[0] + A[2] + 2 && A[0] < Bq[0] + Bq[2] + 2 && Bq[1] < A[1] + A[3] + 2 && A[1] < Bq[1] + Bq[3] + 2) { Bq[1] = A[1] - Bq[3] - 3; if (Bq[1] < tope) { Bq[1] = A[1]; Bq[0] = A[0] + A[2] + 4; } pon(rs[i].e, Bq[0], Bq[1]); } }
          // el «¡Cuerda!» sale encima de la etiqueta de quien apostó; si ahí tapa el aviso o el marcador, va a su lado
          P.forEach((p, i) => { const u = puE[i]; if (u.t > 0) { u.t -= dt; const c = C[u.k], e = etE[u.k];
            if (e && !e.hidden && e._px != null && e.style.visibility !== 'hidden') { tamDe(u); let px = e._px + (e._w - u._w) / 2, py = e._py - u._h - 6; if (py < tope) { py = e._py + (e._h - u._h) / 2; px = e._px + e._w + 8; if (px + u._w > W - 6) px = e._px - u._w - 8; } pon(u, clamp(px, 6, W - u._w - 6), clamp(py, 6, H - u._h - 6)); if (u.style.visibility) u.style.visibility = ''; }
            else ancla(u, c.x, alto(c.x) + 1.2, c.z, .5, 1); } });
          if (banT > 0) { banT -= dt; if (banT <= 0) banE.hidden = true; else { const top = topE && !topE.hidden ? topE.offsetTop + topE.offsetHeight + 10 : 12; tamDe(banE); pon(banE, (W - banE._w) / 2, Math.max(top, H * (fase === 'apuesta' ? .2 : .26) - banE._h / 2)); } }
          if (avT > 0) { avT -= dt; if (avT <= 0) avE.hidden = true; }
          if (lleT > 0) { lleT -= dt; tamDe(lleE); const top = topE && !topE.hidden ? topE.offsetTop + topE.offsetHeight + 10 : 12; if (ver) pon(lleE, (W - lleE._w) / 2, top); else pon(lleE, Math.max(14, sa.izq + 10), Math.max(top, (H - lleE._h) / 2)); if (lleT <= 0) lleE.hidden = true; }
          if (fase === 'apuesta' && relE) { const hs = P.filter(p => p.hum), lim = r === 0 ? T_AP : T_AP2, q = Math.max(0, Math.ceil(lim - tf)); const tx = hs.every(p => p.ya) ? '¡Listo! Ya arrancan…' : '¿Quién llega primero? · ' + q + ' s'; if (relE.textContent !== tx) relE.textContent = tx; }
          if (fase === 'carrera' || fase === 'revela' || fase === 'apuesta') ponPuntosMapa();
          ponBotones();
        }
        ch.tick(dt);
      }

      // primera pintura y cámara
      terr = Object.keys(TER); armaTerrenos(); dispone();
      C.forEach((c, k) => { CS[k].g.position.set(0, 0, c.z); });
      camara(0); corte = true;
      try { X.renderer.compile(esc, cam); } catch (e) { /* sin compilar antes */ }
      return {
        cuadro, carrera, aposto, mueve: mueveV, revela, largada, empujon, sorpresa, punta, recta, cruza, llegada, final: finalV, noPuede, podio,
        // con la cámara de frente a la salida, izquierda y derecha de la pantalla coinciden con el orden de las tarjetas
        izqDer: xx => xx,
        tam(w, h) { W = w; H = h; ver = w / h < 1; if (fase !== 'podio') dispone(); if (conDom) { sa = MINI.margenes(X.dom, { hud: '.ap-nada' }); X.dom.classList.toggle('ap-ver', ver); } acomoda(); MG = null; corte = true; },
        muestra() { muestraUI = true; acomoda(); ponTop(); MG = null; },
        acomoda() { acomoda(); MG = null; },
        retocaIntro() {
          if (!conDom) return; const cj = X.dom.querySelector('.mn-caja'); if (!cj) return;
          cj.querySelectorAll('.mn-ctrl').forEach(f => {
            const fs = f.querySelectorAll('.mn-que'); if (fs[0]) fs[0].textContent = 'elegir juguete'; if (fs[1]) fs[1].textContent = 'apostar y dar cuerda';
            const no = f.querySelector('.mn-nota'); if (no) { if (f.classList.contains('mn-tac')) no.textContent = 'Con el dedo: toca tu juguete y luego «¡Cuerda!»'; else no.textContent = no.textContent.replace(' · o con el dedo: arrastra y toca el botón', '').replace('o con el dedo: arrastra y toca el botón', ''); }
          });
        },
        cierra() {
          ch.cierra(); MINI.suelta(esc); propios.forEach(x => x.dispose()); geos.forEach(g => g.dispose()); quita.forEach(f => f());
          if (conDom) { X.dom.classList.remove('ap-raiz', 'ap-podio', 'ap-ver'); estilo(-1); }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (demo) nuevaCarrera();
      else {
        X.ui.intro({ titulo: NOMBRE, regla: 'Apuesta en secreto por un juguete de cuerda. En la carrera tienes una sola «¡Cuerda!» para empujarlo: rinde más en el cerro o en la recta final. Ganas puntos según cómo llegue tu juguete.', accion: '¡Cuerda!', pista: 'Cada juguete corre mejor en su terreno y la pista cambia en cada carrera: ¡mírala antes de apostar! Tres carreras; la última vale doble.', espera: 4200 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestra(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); nuevaCarrera(); V.acomoda(); });
        V.retocaIntro();
      }
    } else nuevaCarrera();

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, C, NIV, TER, get terr() { return terr; }, get fase() { return fase; }, get t() { return t; }, get rt() { return rt; }, get r() { return r; }, get orden() { return orden; }, get hecho() { return hecho; }, get lleg() { return lleg; },
        apuesta(i, k) { return apuesta(P[i], k); }, empuja(i) { return empuja(P[i]); }, toca(i) { return toca(P[i]); },
        // pone a una persona en piloto (para probar): juega como la "persona buena"
        piloto(i, si = true) { const p = P[i]; if (!p) return false; p.hum = !si && p.j.humano; if (si) { p.niv = 3; if (fase === 'apuesta' && !p.ya) p.tAp = tf + .2; if ((fase === 'revela' || fase === 'carrera') && !p.plan) p.plan = planCuerda(p); } return !p.hum; }
      }
    };
  }
})();
