'use strict';
/* Minijuego "Subasta Relámpago".
   En la carpa de la feria, Don Plumas (una paraba subastadora con sombrero de copa y mazo) remata seis cajas misteriosas.
   Todos empiezan con 20 fichas (solo valen aquí). Cada caja baja colgada de una balanza (el peso es la primera pista), Don Plumas
   la sacude (el ruido es la segunda) y espía por una rendija (lo que dice casi siempre es verdad, pero a veces exagera).
   Luego se puja a viva voz con un solo botón, «¡Mío!»: ofreces el precio que sigue y, si nadie ofrece más en un ratito
   («¡A la una… a las dos… vendida!»), pagas y te la llevas. Puede traer un tesoro, algo chico o una broma (un calcetín, una piedra).
   La última caja vale el doble. Gana quien junte más: lo que valen sus premios más las fichas que le sobran
   (empate: la mejor caja; luego, más fichas).
   Las máquinas tienen su manera (prudente, antojadiza, farolera, ahorradora) y, según el nivel, leen mejor o peor las pistas.
   Cámara: desde detrás de los postores, mirando el escenario; al abrir la caja se acerca, y luego se ve la cara de todos. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp } = MINI;
  const FICHAS = 20, NC = 6;
  // tiempos (s): pistas, puja y apertura de cada caja
  const T_BAJA = .48, T_PESO = .8, T_POSA = 1.05, T_SAC = 1.1, T_SON = 1.38, T_SAC1 = 1.9, T_ESP0 = 1.94, T_ESPIA = 2.25, T_PISTAS = 2.65, T_ANUNCIO = 1.8;
  const T_NADIE = 2.7, T_UNA = .55, T_DOS = 1.1, T_MART = 1.65, T_GOLPE = .55, T_ABRE = 2.4, T_LLEVA = .5, T_CUENTA = 2.6, T_REMATE = 2.4;
  const VERDAD = .7;                                          // qué tan seguido dice la verdad Don Plumas al espiar
  const sube = p => p < 3 ? 1 : p < 9 ? 2 : 3, sigP = p => p ? p + sube(p) : 1;
  // lo que puede traer una caja: v = valor; peso 0 ligera, 1 media, 2 pesada; son = ruido al sacudirla; c = B grande, M mediano, S chico, J broma
  const CAT = [
    { id: 'cofre', n: 'Cofre de monedas', v: 18, peso: 2, son: 'clin', c: 'B' },
    { id: 'corona', n: 'Corona de joyas', v: 20, peso: 0, son: 'clin', c: 'B' },
    { id: 'gallinaOro', n: '¡Gallina de oro!', v: 22, peso: 2, son: 'coc', c: 'B' },
    { id: 'trofeo', n: 'Trofeo de oro', v: 15, peso: 2, son: 'toc', c: 'B' },
    { id: 'mapa', n: 'Mapa del tesoro', v: 12, peso: 0, son: 'nada', c: 'B' },
    { id: 'bolsita', n: 'Bolsita de monedas', v: 8, peso: 1, son: 'clin', c: 'M' },
    { id: 'patineta', n: 'Patineta', v: 8, peso: 1, son: 'toc', c: 'M' },
    { id: 'llama', n: 'Llama de peluche', v: 6, peso: 0, son: 'fuf', c: 'M' },
    { id: 'charango', n: 'Charango', v: 10, peso: 1, son: 'tlan', c: 'M' },
    { id: 'lata', n: 'Lata de clavos', v: 1, peso: 2, son: 'clin', c: 'S' },
    { id: 'gallina', n: 'Gallina de verdad', v: 3, peso: 1, son: 'coc', c: 'S' },
    { id: 'coco', n: 'Un coco', v: 2, peso: 1, son: 'toc', c: 'S' },
    { id: 'saltenas', n: 'Salteñas', v: 4, peso: 1, son: 'fuf', c: 'S' },
    { id: 'guitarrita', n: 'Guitarrita de plástico', v: 1, peso: 0, son: 'tlan', c: 'S' },
    { id: 'cascabel', n: 'Un cascabel', v: 0, peso: 0, son: 'clin', c: 'J' },
    { id: 'pollo', n: 'Pollo de hule', v: 0, peso: 0, son: 'coc', c: 'J' },
    { id: 'piedra', n: 'Una piedra', v: 0, peso: 2, son: 'toc', c: 'J' },
    { id: 'calcetin', n: 'Un calcetín', v: 0, peso: 0, son: 'fuf', c: 'J' },
    { id: 'polilla', n: '¡Nada! (y una polilla)', v: 0, peso: 0, son: 'nada', c: 'J' }
  ];
  const PRIOR = { B: .36, M: .14, S: .14, J: .36 }, PRIORF = { B: .4, M: .2, S: .1, J: .3 };
  const NCAT = {}; for (const it of CAT) NCAT[it.c] = (NCAT[it.c] || 0) + 1;
  const TAMS = { B: [.15, .35, .5], M: [.3, .45, .25], S: [.45, .35, .2], J: [.34, .33, .33] };
  const DICE = { B: 'brilla', M: 'normal', S: 'normal', J: 'risa' };
  const PESO_N = ['Ligera', 'Media', 'Pesada'], PESO_C = ['#2fbf6b', '#f2a516', '#e2501c'];
  const SON_N = { clin: '¡Clin, clin!', toc: '¡Toc, toc!', fuf: '¡Fuf, fuf!', coc: '¡Coc, coc!', tlan: '¡Tlan, tlan!', nada: 'Ni un ruido…' };
  const SON_C = { clin: '#ffd23f', toc: '#d99a5b', fuf: '#b9a3ff', coc: '#ff9a3c', tlan: '#5fd0ff', nada: '#e6dccf' };
  const DICE_N = { brilla: '¡Brilla!', normal: 'Mmm… normalita', risa: '¡Jajaja!' };
  // Máquinas: vp, vs, ve = qué tan seguido notan el peso, el ruido y lo que dice Don Plumas; ex = descartan lo que ya salió;
  // tamB = cuánto se dejan llevar por el tamaño; sd = cuánto se equivocan al calcular; d0..d1 = cuánto tardan en pujar (s);
  // dis = qué tan seguido se distraen; mar = cuánto quieren ganarle a la caja. El nivel 3 no es de nadie: es la "persona atenta" de las pruebas.
  const NIV = [
    { vp: .45, vs: .9, ve: .35, ex: 0, tamB: 2.5, sd: .3, d0: .4, d1: 1.1, dis: .12, mar: 0 },
    { vp: .75, vs: 1, ve: .6, ex: 0, tamB: .8, sd: .2, d0: .28, d1: .85, dis: .05, mar: .5 },
    { vp: 1, vs: 1, ve: 1, ex: 1, tamB: 0, sd: .07, d0: .22, d1: .7, dis: .02, mar: .8, listo: 1 },
    { vp: 1, vs: 1, ve: 1, ex: 1, tamB: 0, sd: .04, d0: .45, d1: .95, dis: 0, mar: 1.5, persona: 1 }
  ];
  const PERS = {
    prudente: { f: () => .78, snipe: .1, dt: .12, h: 'prudente', m: 'prudente' },
    antojadizo: { f: E => E >= 10 ? 1.1 : .95, snipe: .05, dt: -.08, h: 'antojadizo', m: 'antojadiza' },
    farolero: { f: () => .92, snipe: .4, dt: 0, farol: .35, h: 'farolero', m: 'farolera' },
    ahorrador: { f: () => .9, snipe: .15, dt: .05, guarda: 6, h: 'ahorrador', m: 'ahorradora' }
  };
  const rr = (a, b) => a + (b - a) * Math.random();
  const baraja = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; } return l; };
  const sortea = w => { let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; } return w.length - 1; };
  const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += Math.random(); return (s - 2) * 1.73; };
  const sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b - a) * u;
  // Las seis cajas de una partida: al menos un tesoro y una broma entre las cinco primeras; la última, aparte (y vale doble).
  function sorteo() {
    const ks = ['B', 'M', 'S', 'J'], pool = {}; for (const c of ks) pool[c] = baraja(CAT.filter(x => x.c === c));
    const cs = ['B', 'J']; while (cs.length < NC - 1) cs.push(ks[sortea([.3, .2, .2, .3])]);
    const l = baraja(cs).map(c => pool[c].pop() || pool.S.pop() || pool.M.pop());
    l.push(pool[ks[sortea([.4, .2, .1, .3])]].pop() || pool.B.pop() || pool.J.pop() || pool.M.pop());
    return l;
  }

  /* ---------- lo que este juego le agrega a las pantallas ---------- */
  const CSS = `
.su-raiz .mn-emb, .su-raiz .mn-palo { display: none !important; }
.su-ficha { display: inline-block; flex: none; width: 14px; height: 14px; border-radius: 50%; background: radial-gradient(circle, #ffe9a6 0 30%, #f5b82e 32% 58%, #ffdd76 60%); box-shadow: inset 0 0 0 1.5px #c98a00, 0 1px 0 rgba(120, 70, 0, .35); vertical-align: -2px; }
.su-reg { position: relative; display: inline-block; flex: none; width: 14px; height: 12px; margin-top: 2px; border-radius: 3px; background: linear-gradient(90deg, transparent 40%, #ffd23f 40% 60%, transparent 60%), #ec5f8f; box-shadow: inset 0 -2px 0 rgba(0, 0, 0, .15); }
.su-reg::before { content: ''; position: absolute; left: -1px; right: -1px; top: -3px; height: 4px; border-radius: 2px; background: #f0749f; }
.su-j { position: absolute; left: 0; top: 0; display: grid; justify-items: center; gap: 2px; padding: 3px 10px 5px; border-radius: 14px; background: rgba(255, 251, 246, .96); border: 3px solid var(--c); box-shadow: 0 3px 0 rgba(50, 20, 20, .3), 0 6px 14px rgba(30, 10, 20, .28); white-space: nowrap; transition: box-shadow .2s, opacity .25s; }
.su-j b { font: 600 14px/1.05 Fredoka, Nunito, sans-serif; color: var(--ink); }
.su-j .su-ns { display: flex; align-items: center; gap: 4px; font: 600 16px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.su-j .su-ns span { margin-right: 3px; }
.su-j.su-va { box-shadow: 0 0 0 3px #ffd23f, 0 3px 0 rgba(50, 20, 20, .3), 0 6px 18px rgba(255, 200, 60, .6); }
.su-j.su-corona::before { content: ''; position: absolute; top: -15px; left: 50%; margin-left: -12px; width: 24px; height: 15px; background: #ffc93d; clip-path: polygon(0 100%, 0 25%, 25% 60%, 50% 0, 75% 60%, 100% 25%, 100% 100%); filter: drop-shadow(0 1px 0 #b77700); }
.su-j .su-bum { animation: su-bum .5s cubic-bezier(.2, 1.6, .4, 1); }
.su-j .su-baja { color: #e2501c; }
.su-pr { position: absolute; left: 0; top: 0; display: grid; justify-items: center; gap: 3px; min-width: 116px; padding: 7px 14px 9px; border-radius: 18px; background: #fff8e8; border: 3px solid #e7c98f; box-shadow: 0 5px 0 rgba(90, 50, 20, .35), 0 10px 22px rgba(30, 10, 20, .35); transition: opacity .2s; }
.su-pr::before { content: ''; position: absolute; top: -9px; left: 50%; margin-left: -7px; width: 14px; height: 14px; border-radius: 50%; background: #3a2230; box-shadow: 0 0 0 3px #e7c98f; }
.su-pr .su-cap { font: 800 11.5px/1 Nunito, sans-serif; color: var(--dim); letter-spacing: .06em; text-transform: uppercase; }
.su-pr .su-cap.su-x2 { color: #e2501c; }
.su-pr .su-val { display: flex; align-items: center; gap: 7px; font: 600 46px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.su-pr .su-val .su-ficha { width: 30px; height: 30px; box-shadow: inset 0 0 0 3px #c98a00, 0 2px 0 rgba(120, 70, 0, .35); }
.su-pr .su-q { font: 600 15px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c, #8a776b); border-radius: 99px; padding: 4px 12px 5px; max-width: 170px; overflow: hidden; text-overflow: ellipsis; }
.su-pr .su-m { display: flex; gap: 6px; height: 10px; }
.su-pr .su-m i { width: 10px; height: 10px; border-radius: 50%; background: #eadbc6; transition: background .15s, transform .15s; }
.su-pr .su-m i.su-on { background: #e2501c; transform: scale(1.25); }
.su-pr.su-pop .su-val { animation: su-bum .4s cubic-bezier(.2, 1.6, .4, 1); }
.su-pr.su-cerrada { opacity: .0; }
.su-pis { position: absolute; left: 0; top: 0; display: grid; gap: 6px; justify-items: end; }
.su-pi { display: flex; align-items: center; gap: 7px; padding: 5px 12px 6px 6px; border-radius: 99px; background: rgba(255, 251, 246, .95); box-shadow: 0 3px 0 rgba(50, 20, 20, .28), 0 6px 14px rgba(30, 10, 20, .25); font: 600 16px/1 Fredoka, Nunito, sans-serif; color: var(--ink); white-space: nowrap; animation: su-entra .4s cubic-bezier(.2, 1.5, .4, 1) both; }
.su-pi i { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--c); flex: none; }
.su-pi i svg { width: 17px; height: 17px; }
.su-pi small { font: 800 11px/1 Nunito, sans-serif; color: var(--dim); text-transform: uppercase; letter-spacing: .04em; }
.su-bu { position: absolute; left: 0; top: 0; padding: 8px 14px 10px; border-radius: 18px; background: #fff; color: var(--ink); font: 600 19px/1.1 Fredoka, Nunito, sans-serif; white-space: nowrap; box-shadow: 0 4px 0 rgba(50, 20, 20, .25), 0 8px 20px rgba(30, 10, 20, .3); transform-origin: 0 100%; }
.su-bu::after { content: ''; position: absolute; left: 16px; bottom: -11px; border: 8px solid transparent; border-top: 12px solid #fff; border-bottom: 0; }
.su-bu.su-izq::after { left: auto; right: 16px; }
.su-bu.su-grita { font-size: 23px; color: #c0392b; }
.su-bu.su-pop { animation: su-bur .35s cubic-bezier(.2, 1.6, .4, 1); }
.su-on { position: absolute; left: 0; top: 0; font: 600 40px/1 Fredoka, Nunito, sans-serif; color: var(--c); -webkit-text-stroke: 7px #2b1a24; paint-order: stroke fill; white-space: nowrap; text-shadow: 0 5px 0 rgba(20, 8, 20, .35); pointer-events: none; }
.su-on.su-pop { animation: su-on .9s cubic-bezier(.2, 1.4, .4, 1) both; }
.su-pu { z-index: 3; position: absolute; left: 0; top: 0; font: 600 22px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border: 3px solid #fff; border-radius: 99px; padding: 5px 13px 6px; box-shadow: 0 4px 10px rgba(30, 10, 20, .4); white-space: nowrap; pointer-events: none; opacity: 0; }
.su-pu.su-pop { animation: su-pu 1s cubic-bezier(.2, 1.5, .4, 1) both; }
.su-rv { position: absolute; left: 50%; top: max(12px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: grid; justify-items: center; gap: 5px; padding: 10px 22px 12px; border-radius: 24px; background: var(--pan); box-shadow: 0 5px 0 var(--borde), var(--sombra); text-align: center; white-space: nowrap; animation: su-rv .45s cubic-bezier(.2, 1.5, .4, 1) both; }
.su-rv h3 { margin: 0; font: 600 30px/1.05 Fredoka, Nunito, sans-serif; color: var(--ink); }
.su-rv .su-vale { display: flex; align-items: center; gap: 6px; font: 700 17px/1 Nunito, sans-serif; color: var(--dim); }
.su-rv .su-vale b { font: 600 26px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.su-rv .su-vale .su-ficha { width: 20px; height: 20px; }
.su-rv .su-ver { font: 600 18px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border-radius: 99px; padding: 6px 16px 7px; }
.su-ca { position: absolute; left: 50%; top: 20%; transform: translate(-50%, -50%); text-align: center; font: 600 min(clamp(44px, 11vh, 96px), 13vw)/1 Fredoka, Nunito, sans-serif; color: #ffd23f; -webkit-text-stroke: 9px #2b1a24; paint-order: stroke fill; text-shadow: 0 8px 0 rgba(20, 8, 20, .35); white-space: nowrap; animation: su-ca 1.9s cubic-bezier(.2, 1.4, .4, 1) both; pointer-events: none; }
@media (max-aspect-ratio: 3/4) { .su-ca { white-space: normal; width: 94vw; text-align: center; text-wrap: balance; } }
.su-ca small { display: block; font-size: .42em; margin-top: .18em; color: #fff; -webkit-text-stroke-width: 6px; }
.su-bts { position: absolute; inset: 0; pointer-events: none; transition: opacity .25s; }
.su-bt { position: absolute; pointer-events: auto; display: grid; place-items: center; align-content: center; gap: 3px; width: 200px; height: 82px; border-radius: 24px; background: var(--c) !important; color: #fff !important; border: 4px solid #fff !important; box-shadow: 0 6px 0 rgba(40, 18, 30, .5), 0 10px 24px rgba(20, 8, 20, .35); font: 600 31px/1 Fredoka, Nunito, sans-serif !important; touch-action: none; transition: transform .07s, box-shadow .07s, filter .2s, opacity .2s, background .2s; -webkit-text-stroke: 0; text-shadow: 0 2px 0 rgba(0, 0, 0, .18); }
.su-bt small { font: 800 14px/1 Nunito, sans-serif; opacity: .95; text-shadow: none; }
.su-bt.su-ap { transform: translateY(4px); box-shadow: 0 2px 0 rgba(40, 18, 30, .5), 0 6px 14px rgba(20, 8, 20, .3); }
.su-bt.su-off { filter: saturate(.35) brightness(1.05); opacity: .62; }
.su-bt.su-lid { background: #fff !important; color: var(--c) !important; border-color: var(--c) !important; text-shadow: none; }
.su-bt.su-no { animation: su-no .3s; }
.su-tec { position: absolute; left: 50%; bottom: max(12px, env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; gap: 12px; transition: opacity .25s; }
.su-te { display: flex; align-items: center; gap: 6px; background: rgba(255, 251, 246, .92); border-radius: 99px; padding: 5px 13px 5px 6px; box-shadow: 0 3px 0 rgba(0, 0, 0, .22); font: 700 14px/1 Nunito, sans-serif; color: var(--ink); white-space: nowrap; }
.su-te i { width: 14px; height: 14px; border-radius: 50%; background: var(--c); }
.su-te kbd { display: inline-grid; place-items: center; min-width: 26px; height: 26px; padding: 0 7px; border-radius: 8px; background: #fff; border: 1.5px solid #e2cfbf; box-shadow: 0 2px 0 #e2cfbf; font: 600 14px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.su-cu { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(460px, calc(100% - 24px)); display: grid; gap: 8px; padding: 16px 18px 18px; border-radius: 26px; background: var(--pan); box-shadow: var(--sombra); animation: su-cu .45s cubic-bezier(.2, 1.5, .4, 1) both; }
.su-cu h3 { margin: 0 0 2px; text-align: center; font: 600 26px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.su-fi { position: relative; display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 2px 10px; padding: 7px 12px 9px; border-radius: 16px; background: #fff; box-shadow: 0 3px 0 var(--borde); overflow: hidden; }
.su-fi .su-bar { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: var(--c); opacity: .18; }
.su-fi b { position: relative; font: 600 18px/1 Fredoka, Nunito, sans-serif; color: var(--ink); display: flex; align-items: center; gap: 7px; }
.su-fi b::before { content: ''; width: 14px; height: 14px; border-radius: 50%; background: var(--c); }
.su-fi em { position: relative; grid-column: 1; font: 700 13px/1 Nunito, sans-serif; font-style: normal; color: var(--dim); display: flex; align-items: center; gap: 4px; }
.su-fi strong { position: relative; grid-row: 1 / 3; grid-column: 2; font: 600 34px/1 Fredoka, Nunito, sans-serif; color: var(--ink); }
.su-fi.su-1 { box-shadow: 0 0 0 3px #ffc93d, 0 3px 0 var(--borde); animation: su-bum .5s cubic-bezier(.2, 1.6, .4, 1); }
.su-fi.su-1 b::after { content: '¡Gana!'; font: 600 13px/1 Fredoka, Nunito, sans-serif; color: #fff; background: #f2a516; border-radius: 99px; padding: 3px 9px 4px; }
.mn.su-podio .su-bts, .mn.su-podio .su-tec, .mn.su-podio .su-pr, .mn.su-podio .su-pis, .mn.su-podio .su-j, .mn.su-podio .su-bu { display: none; }
@keyframes su-bum { 0% { transform: scale(1.6); } 100% { transform: scale(1); } }
@keyframes su-entra { from { opacity: 0; transform: translateX(-14px) scale(.6); } }
@keyframes su-bur { from { transform: scale(.3); opacity: 0; } }
@keyframes su-on { 0% { opacity: 0; transform: scale(.3) rotate(-14deg); } 18% { opacity: 1; transform: scale(1.15) rotate(4deg); } 30% { transform: scale(1) rotate(-3deg); } 80% { opacity: 1; } 100% { opacity: 0; transform: scale(1.05) rotate(-3deg) translateY(-14px); } }
@keyframes su-pu { 0% { opacity: 0; transform: scale(.3); } 15% { opacity: 1; transform: scale(1.15); } 25% { transform: scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translateY(-18px); } }
@keyframes su-cu { from { opacity: 0; transform: translate(-50%, -50%) scale(.7); } }
@keyframes su-rv { from { opacity: 0; transform: translate(-50%, -16px) scale(.7); } }
@keyframes su-ca { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-5deg); } 15% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 25% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 82% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -60%) scale(.94); } }
@keyframes su-no { 25% { transform: translateX(-6px); } 50% { transform: translateX(6px); } 75% { transform: translateX(-3px); } }
@media (max-height: 520px) {
  .su-j { padding: 2px 8px 4px; border-width: 2.5px; border-radius: 12px; } .su-j b { font-size: 12.5px; } .su-j .su-ns { font-size: 14px; }
  .su-pr { min-width: 96px; padding: 5px 10px 7px; gap: 2px; } .su-pr .su-val { font-size: 34px; } .su-pr .su-val .su-ficha { width: 23px; height: 23px; } .su-pr .su-q { font-size: 13px; padding: 3px 10px 4px; }
  .su-pi { font-size: 13.5px; padding: 3px 10px 4px 4px; gap: 5px; } .su-pi i { width: 21px; height: 21px; } .su-pi i svg { width: 14px; height: 14px; } .su-pi small { display: none; } .su-pis { gap: 4px; }
  .su-bu { font-size: 15px; padding: 6px 11px 8px; } .su-bu.su-grita { font-size: 18px; }
  .su-on { font-size: 30px; -webkit-text-stroke-width: 6px; } .su-pu { font-size: 17px; padding: 3px 10px 4px; }
  .su-rv { padding: 6px 16px 8px; gap: 3px; top: 6px; } .su-rv h3 { font-size: 22px; } .su-rv .su-vale b { font-size: 20px; } .su-rv .su-ver { font-size: 15px; padding: 4px 12px 5px; }
  .su-bt { width: 168px; height: 70px; font-size: 26px !important; border-radius: 20px; } .su-bt small { font-size: 12.5px; }
  .su-cu { padding: 10px 14px 12px; gap: 5px; } .su-cu h3 { font-size: 20px; } .su-fi { padding: 4px 10px 6px; } .su-fi strong { font-size: 26px; } .su-fi b { font-size: 15px; }
}
.su-ver .su-pr { min-width: 104px; } .su-ver .su-pr .su-val { font-size: 40px; }
.su-ver .su-rv { width: calc(100% - 20px); white-space: normal; } .su-ver .su-rv h3 { font-size: 26px; }
.su-ver .su-bt { height: 80px; }
.su-ver .su-ca { font-size: clamp(36px, 12.5vw, 72px); white-space: normal; width: 94%; }
.su-ver .su-j { padding: 2px 6px 4px; gap: 1px; } .su-ver .su-j b { font-size: 13px; } .su-ver .su-j .su-ns { font-size: 15px; gap: 3px; } .su-ver .su-j .su-ns span { margin-right: 1px; }
.mn.su-fin .su-bts, .mn.su-fin .su-tec { opacity: 0; pointer-events: none; } .mn.su-fin .su-bt { pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .su-ca, .su-on, .su-pu, .su-pi, .su-rv { animation-duration: .01s; } }`;
  let hojas = 0, hoja = null;
  function estilo(k) {
    hojas += k;
    if (hojas > 0 && !hoja) { hoja = document.createElement('style'); hoja.textContent = CSS; document.head.appendChild(hoja); }
    else if (hojas <= 0 && hoja) { hoja.remove(); hoja = null; hojas = 0; }
  }
  // dibujitos de las pistas
  const ICO = {
    peso: '<svg viewBox="0 0 24 24"><path d="M7 9h10l3 11H4z" fill="#fff"/><circle cx="12" cy="6" r="2.6" fill="none" stroke="#fff" stroke-width="2.2"/></svg>',
    son: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 8.5c1.6 1.8 1.6 5.2 0 7M18.6 6c2.8 3.3 2.8 8.7 0 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    esp: '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="#fff"/><circle cx="12" cy="12" r="3.6" fill="#7a52d6"/><circle cx="13.2" cy="10.8" r="1.2" fill="#fff"/></svg>'
  };

  MINI.registra({ id: 'subasta', n: 'Subasta Relámpago', d: 'Puja por cajas misteriosas con un solo botón: «¡Mío!». Hay tesoros… y calcetines. Gana quien junte más.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(36, 16 / 9, .3, 220);
    const persL = baraja(Object.keys(PERS)); let km = 0;
    const P = jug.map((j, i) => ({ j, i, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 3), pers: j.humano ? null : persL[km++ % 4], fichas: FICHAS, premios: [], gasto: 0, des: Math.random(), arriba: false, ia: null }));
    const cajas = sorteo(), vistos = new Set(), mezcla = P.slice();
    let fase = 'intro', t = 0, tf = 0, tv = 0, k = -1, R = null, hecho = false, orden = null, finOk, V = null, podioYa = false;
    const fin = new Promise(r => { finOk = r; });
    const total = p => p.fichas + p.premios.reduce((a, b) => a + b.v, 0), mejor = p => p.premios.reduce((a, b) => Math.max(a, b.v), 0);

    /* ---------- cada caja ---------- */
    function nuevaCaja() {
      k++; const it = cajas[k], ult = k === NC - 1, ops = ['brilla', 'normal', 'risa'].filter(x => x !== DICE[it.c]);
      R = { k, it, fin: ult, tam: sortea(TAMS[it.c]), peso: it.peso, son: it.son, dice: Math.random() < VERDAD ? DICE[it.c] : ops[Math.floor(Math.random() * 2)], precio: 0, lider: -1, ver: 0, tP: 0, t0: 0, n: 0, comp: -1, v: it.v * (ult ? 2 : 1), vis: { peso: false, son: false, esp: false }, una: 0 };
      for (const p of P) p.ia = { ve: { peso: false, son: false, esp: false }, max: 0, farol: 0, ver: -1, cu: -1 };
      fase = ult ? 'anuncio' : 'pistas'; tf = 0;
      if (V) V.caja();
    }
    function pista(q) {
      R.vis[q] = true;
      for (const p of P) if (!p.hum) { const L = NIV[p.niv]; p.ia.ve[q] = Math.random() < (q === 'peso' ? L.vp : q === 'son' ? L.vs : L.ve); }
      if (V) V.pista(q);
    }
    // Lo que cree una máquina que vale la caja, con las pistas que notó (lo mismo que ve una persona).
    function estima(p) {
      const L = NIV[p.niv], ve = p.ia.ve; let sw = 0, sv = 0;
      for (const it of CAT) {
        if (L.ex && vistos.has(it.id)) continue;
        if (ve.peso && it.peso !== R.peso) continue;
        if (ve.son && it.son !== R.son) continue;
        let w = (R.fin ? PRIORF : PRIOR)[it.c] / NCAT[it.c];
        if (L.ex) w *= TAMS[it.c][R.tam];
        if (ve.esp) w *= DICE[it.c] === R.dice ? VERDAD : (1 - VERDAD) / 2;
        sw += w; sv += w * it.v;
      }
      const E = (sw ? sv / sw : 6) + (R.tam - 1) * L.tamB;
      return Math.max(0, E) * (R.fin ? 2 : 1);
    }
    function tope(p) {
      const L = NIV[p.niv], pe = L.persona || !p.pers ? null : PERS[p.pers], E = estima(p);
      let m = E * (pe ? pe.f(E) : 1) * (1 + gauss() * L.sd) - L.mar;
      if (pe && pe.guarda && !R.fin && E < 14) m = Math.min(m, p.fichas - pe.guarda);
      p.ia.farol = pe && pe.farol && E < 6 && Math.random() < pe.farol ? 1 + Math.floor(Math.random() * 3) : 0;
      if (L.listo && R.fin) { const yo = total(p), mx = Math.max(...P.filter(q => q !== p).map(total)); if (yo < mx) m += Math.min(5, (mx - yo) * .45); else m = Math.max(m, E - .5); }
      p.ia.E = E; return Math.min(p.fichas, Math.floor(m + 1e-6));
    }
    function abrePuja() {
      fase = 'puja'; tf = 0; R.tP = 0; R.t0 = 0;
      for (const p of P) if (!p.hum) p.ia.max = tope(p);
      if (V) V.puja0();
    }
    // Cuándo va a pujar una máquina por el precio que sigue (se vuelve a pensar cada vez que alguien puja).
    function planea(p) {
      const q = sigP(R.precio); p.ia.ver = R.ver; p.ia.cu = -1;
      if (R.lider === p.i || q > p.fichas || q > Math.max(p.ia.max, p.ia.farol)) return;
      const L = NIV[p.niv], pe = L.persona || !p.pers ? null : PERS[p.pers];
      if (Math.random() < L.dis) return;
      let dd = rr(L.d0, L.d1) + (pe ? pe.dt : 0);
      if (pe && R.precio > 0 && Math.random() < pe.snipe) dd = rr(T_DOS - .15, T_MART - .22);
      if (R.precio === 0) dd += rr(.1, .7);
      p.ia.cu = R.t0 + Math.max(.18, dd);
    }
    function pujar(p) {
      if (fase !== 'puja' || R.lider === p.i) return false;
      const q = sigP(R.precio); if (q > p.fichas) return false;
      R.precio = q; R.lider = p.i; R.ver++; R.t0 = R.tP; R.n++; R.una = 0;
      if (V) V.puja(p, q);
      return true;
    }
    function golpe() {
      fase = 'golpe'; tf = 0; R.comp = R.lider;
      if (R.comp >= 0) { const p = P[R.comp]; p.fichas -= R.precio; p.gasto += R.precio; }
      if (V) V.golpe();
    }
    function entrega() {
      if (R.comp >= 0) P[R.comp].premios.push({ it: R.it, v: R.v, precio: R.precio, fin: R.fin });
      if (k < NC - 1) return nuevaCaja();
      orden = P.slice().sort((a, b) => total(b) - total(a) || mejor(b) - mejor(a) || b.fichas - a.fichas || a.des - b.des).map(p => p.i);
      if (pr) { hecho = true; finOk(orden); return; }
      fase = 'cuentaFin'; tf = 0; if (V) V.cuentaFin(orden);
    }
    function paso(dt) {
      t += dt; const a = tf; tf += dt;
      if (fase === 'anuncio') { if (tf >= T_ANUNCIO) { fase = 'pistas'; tf = 0; if (V) V.pistas0(); } }
      else if (fase === 'pistas') {
        if (a < T_PESO && tf >= T_PESO) pista('peso'); if (a < T_SON && tf >= T_SON) pista('son'); if (a < T_ESPIA && tf >= T_ESPIA) pista('esp');
        if (tf >= T_PISTAS) abrePuja();
      } else if (fase === 'puja') {
        R.tP += dt;
        baraja(mezcla);   // en el mismo cuadro no gana siempre el mismo asiento
        for (const p of mezcla) if (!p.hum) { if (p.ia.ver !== R.ver) planea(p); if (p.ia.cu >= 0 && R.tP >= p.ia.cu) { p.ia.cu = -1; pujar(p); } }
        const tu = R.tP - R.t0;
        if (R.precio > 0) { const u = tu >= T_DOS ? 2 : tu >= T_UNA ? 1 : 0; if (u > R.una) { R.una = u; if (V) V.una(u); } }
        else if (R.tP >= T_NADIE - 1.1 && !R.una) { R.una = 1; if (V) V.nadie(); }
        if (R.precio === 0 ? R.tP >= T_NADIE : tu >= T_MART) golpe();
      } else if (fase === 'golpe') { if (tf >= T_GOLPE) { fase = 'abre'; tf = 0; vistos.add(R.it.id); if (V) V.abre(); } }
      else if (fase === 'abre') { if (tf >= T_ABRE) { fase = 'lleva'; tf = 0; if (V) V.lleva(); } }
      else if (fase === 'lleva') { if (tf >= T_LLEVA) entrega(); }
      else if (fase === 'cuentaFin') { if (tf >= T_CUENTA) { fase = 'remate'; tf = 0; if (V) V.remate(orden); } }
      else if (fase === 'remate') {
        if (tf >= T_REMATE && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: (i, kk) => { const p = P[i], pz = p.premios.reduce((s, b) => s + b.v, 0); return total(p) + ': premios ' + pz + ' + fichas ' + p.fichas; } }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      // personas: Espacio / Enter / O / 0, el botón del mando o la palanca hacia arriba = «¡Mío!»
      for (const p of baraja(mezcla)) if (p.hum) {
        const e = X.ent.leer(p.i), arr = e.y < -.6, quiere = e.ap || (arr && !p.arriba); p.arriba = arr;
        if (quiere) { if (fase === 'puja') { if (!pujar(p) && V) V.noPuede(p); } else if (V && (fase === 'pistas' || fase === 'anuncio')) V.noPuede(p, true); }
      }
      if (fase !== 'intro' && fase !== 'cuenta' && fase !== 'podio' && !hecho) paso(dt);
      if (V) V.cuadro(dt);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const K = X.K, ui = X.ui, son = X.son, conDom = !X.demo, ch = MINI.chispas(esc, 700);
      const d = new T.Object3D(), col = new T.Color(), c2 = new T.Color(), v3 = new T.Vector3(), propios = [], tmp = [], quita = [];
      let W = 1280, H = 720, ver = false, sac = 0, tConf = 0;
      let sem = 23; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647, ra = (a, b) => a + (b - a) * rnd();
      const geo = g => { tmp.push(g); return g; };
      if (conDom) { estilo(1); X.dom.classList.add('su-raiz'); }
      esc.background = new T.Color('#2a1823'); esc.fog = new T.Fog('#2a1823', 24, 62); esc.environment = X.env;
      const hemi = new T.HemisphereLight('#ffe9d6', '#4d2c38', 1.35), sol = new T.DirectionalLight('#fff0dc', 1.8);   // sin luz puntual: cuesta mucho en gráficas chicas
      sol.position.set(4, 12, 9); sol.target.position.set(0, .6, .6); sol.castShadow = false;   // sombras redondas en vez del mapa de sombras (en gráficas chicas cuesta mucho)
      sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0006; sol.shadow.normalBias = .03;
      { const s = sol.shadow.camera; s.left = -8; s.right = 8; s.top = 6.5; s.bottom = -6.5; s.near = 4; s.far = 30; }
      esc.add(hemi, sol, sol.target);

      /* ---------- piezas fundidas en una sola malla, con el color en los vértices ---------- */
      const pz = (g, c, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix(); return { g, c, m: d.matrix.clone() }; };
      function funde(ps) {
        let nv = 0; const gs = ps.map(q => { const g = q.g.index ? q.g.toNonIndexed() : q.g.clone(); g.applyMatrix4(q.m); nv += g.attributes.position.count; return g; });
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), co = new Float32Array(nv * 3), uv = gs.every(g => g.attributes.uv) ? new Float32Array(nv * 2) : null; let o = 0;
        ps.forEach((q, u) => {
          const a = gs[u].attributes, kk = a.position.count; pos.set(a.position.array, o * 3); nor.set(a.normal.array, o * 3); if (uv) uv.set(a.uv.array, o * 2);
          if (q.c != null) col.set(q.c);
          for (let i = 0; i < kk; i++) { if (q.cf) q.cf(col, a.position.getX(i), a.position.getY(i), a.position.getZ(i)); co[(o + i) * 3] = col.r; co[(o + i) * 3 + 1] = col.g; co[(o + i) * 3 + 2] = col.b; }
          o += kk; gs[u].dispose();
        });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(co, 3)); if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2)); propios.push(g); return g;
      }
      // colores por cara (tablas, rayas) o por vértice
      function pinta(g, f, porCara) {
        const p = g.attributes.position, nn = p.count, c = new Float32Array(nn * 3), s = porCara ? 3 : 1;
        for (let i = 0; i < nn; i += s) {
          let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          if (porCara) { x = (x + p.getX(i + 1) + p.getX(i + 2)) / 3; y = (y + p.getY(i + 1) + p.getY(i + 2)) / 3; z = (z + p.getZ(i + 1) + p.getZ(i + 2)) / 3; }
          f(col, x, y, z); for (let j = 0; j < s; j++) { c[(i + j) * 3] = col.r; c[(i + j) * 3 + 1] = col.g; c[(i + j) * 3 + 2] = col.b; }
        }
        g.setAttribute('color', new T.BufferAttribute(c, 3)); propios.push(g); return g;
      }
      const plano = (g) => { const ng = g.toNonIndexed(); g.dispose(); return ng; };
      const mLam = new T.MeshLambertMaterial({ vertexColors: true }), mLam2 = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      const mStd = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: 0, envMapIntensity: .75 }), mMet = new T.MeshStandardMaterial({ vertexColors: true, roughness: .24, metalness: .88, envMapIntensity: 1.35 });
      const mBas = new T.MeshBasicMaterial({ vertexColors: true });
      propios.push(mLam, mLam2, mStd, mMet, mBas);
      const malla = (g, m, gr = esc, s = 0) => { const o = new T.Mesh(g, m); o.matrixAutoUpdate = false; o.updateMatrix(); o.castShadow = !!(s & 1); o.receiveShadow = !!(s & 2); gr.add(o); return o; };
      const suelta = (g, m, s = 0) => { const o = new T.Mesh(g, m); o.castShadow = !!(s & 1); o.receiveShadow = !!(s & 2); return o; };
      const gBo = geo(new T.SphereGeometry(1, 16, 12)), gBo8 = geo(new T.SphereGeometry(1, 9, 7)), gCi = geo(new T.CylinderGeometry(1, 1, 1, 18)), gCi8 = geo(new T.CylinderGeometry(1, 1, 1, 8));
      const gCa = geo(new T.BoxGeometry(1, 1, 1)), gRc = geo(KIT.rboxGeo(1, 1, 1, .14, 3)), gCo = geo(new T.ConeGeometry(1, 1, 14)), gTo = geo(new T.TorusGeometry(1, .22, 8, 22)), gMed = geo(new T.SphereGeometry(1, 16, 8, 0, TAU, 0, PI / 2));

      /* ---------- texturas pintadas aquí: letrero, signo de pregunta, la esfera de la balanza, brillo, "x2", paletas y números ---------- */
      const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x2 = cv.getContext('2d');
      const FUENTE = 'Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
      const rayo = (cx, cy, s) => { x2.save(); x2.translate(cx, cy); x2.scale(s, s); x2.beginPath(); x2.moveTo(6, -40); x2.lineTo(-16, 6); x2.lineTo(-1, 6); x2.lineTo(-8, 40); x2.lineTo(16, -8); x2.lineTo(1, -8); x2.closePath(); x2.fillStyle = '#ffd23f'; x2.fill(); x2.lineWidth = 4; x2.strokeStyle = '#7a1424'; x2.stroke(); x2.restore(); };
      {
        x2.textAlign = 'center'; x2.textBaseline = 'middle';
        // letrero 512x160
        x2.fillStyle = '#8f1d2c'; x2.beginPath(); x2.roundRect(5, 5, 502, 150, 28); x2.fill(); x2.lineWidth = 9; x2.strokeStyle = '#f2b53a'; x2.stroke();
        x2.lineWidth = 2.5; x2.strokeStyle = '#ffd98a'; x2.beginPath(); x2.roundRect(17, 17, 478, 126, 20); x2.stroke();
        x2.font = '600 70px ' + FUENTE; x2.fillStyle = '#4a0c16'; x2.fillText('SUBASTA', 258, 61); x2.fillStyle = '#fff3d6'; x2.fillText('SUBASTA', 256, 57);
        x2.font = '600 42px ' + FUENTE; x2.fillStyle = '#4a0c16'; x2.fillText('RELÁMPAGO', 258, 119); x2.fillStyle = '#ffd23f'; x2.fillText('RELÁMPAGO', 256, 116);
        rayo(60, 82, 1.1); rayo(452, 82, 1.1);
        // signo de pregunta (0,160)-(128,288): etiqueta redonda crema con el signo rojo
        x2.fillStyle = '#f7e6c2'; x2.beginPath(); x2.arc(64, 224, 54, 0, TAU); x2.fill(); x2.lineWidth = 6; x2.strokeStyle = '#7a4a24'; x2.stroke();
        x2.font = '600 86px ' + FUENTE; x2.fillStyle = '#c0392b'; x2.fillText('?', 64, 230);
        // esfera de la balanza (128,160)-(256,288)
        const cx = 192, cy = 230; x2.fillStyle = '#fffaf0'; x2.beginPath(); x2.arc(cx, cy, 58, 0, TAU); x2.fill();
        const zona = (a0, a1, c) => { x2.beginPath(); x2.arc(cx, cy, 50, a0 - PI / 2, a1 - PI / 2); x2.arc(cx, cy, 30, a1 - PI / 2, a0 - PI / 2, true); x2.closePath(); x2.fillStyle = c; x2.fill(); };
        zona(-2.1, -.7, PESO_C[0]); zona(-.7, .7, PESO_C[1]); zona(.7, 2.1, PESO_C[2]);
        x2.strokeStyle = '#43342c'; x2.lineWidth = 3; for (let i = 0; i <= 12; i++) { const a = -2.1 + i * 4.2 / 12 - PI / 2; x2.beginPath(); x2.moveTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50); x2.lineTo(cx + Math.cos(a) * 57, cy + Math.sin(a) * 57); x2.stroke(); }
        x2.lineWidth = 5; x2.strokeStyle = '#c9a877'; x2.beginPath(); x2.arc(cx, cy, 60, 0, TAU); x2.stroke();
        // brillo redondo (256,160)-(384,288)
        const gr = x2.createRadialGradient(320, 224, 0, 320, 224, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x2.fillStyle = gr; x2.fillRect(256, 160, 128, 128);
        // "x2" (384,160)-(512,288): estrella roja
        x2.save(); x2.translate(448, 224); x2.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = i % 2 ? 46 : 60; x2.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x2.closePath(); x2.fillStyle = '#e2312f'; x2.fill(); x2.lineWidth = 5; x2.strokeStyle = '#fff3d6'; x2.stroke();
        x2.font = '600 50px ' + FUENTE; x2.fillStyle = '#fff'; x2.fillText('x2', 0, 4); x2.restore();
        // paletas (0,288)-(512,416): un disco por jugador con su inicial
        jug.forEach((j, i) => { const ox = i * 128 + 64, oy = 352; x2.fillStyle = '#ffffff'; x2.beginPath(); x2.arc(ox, oy, 62, 0, TAU); x2.fill(); x2.fillStyle = j.col; x2.beginPath(); x2.arc(ox, oy, 54, 0, TAU); x2.fill(); x2.font = '600 74px ' + FUENTE; x2.fillStyle = '#ffffff'; x2.fillText(j.n[0].toUpperCase(), ox, oy + 5); });
        // números del podio (0,416)-(512,512)
        const pc = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'], tc = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'];
        for (let i = 0; i < 4; i++) { const ox = i * 128 + 64, oy = 464; x2.fillStyle = pc[i]; x2.beginPath(); x2.arc(ox, oy, 44, 0, TAU); x2.fill(); x2.fillStyle = '#fff'; x2.beginPath(); x2.arc(ox, oy, 35, 0, TAU); x2.fill(); x2.fillStyle = tc[i]; x2.font = '600 52px ' + FUENTE; x2.fillText(String(i + 1), ox, oy + 4); }
      }
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; propios.push(tx);
      const parche = (w, h, u0, v0, u1, v1) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u0 + u.getX(i) * (u1 - u0)) / 512, 1 - (v1 - u.getY(i) * (v1 - v0)) / 512); return g; };
      // sombra redonda y suave (el brillo del atlas, teñido oscuro)
      const gSom = geo(parche(1, 1, 256, 160, 384, 288).rotateX(-PI / 2)), mSom = new T.MeshBasicMaterial({ map: tx, color: '#24100f', transparent: true, opacity: .55, depthWrite: false }); propios.push(mSom);
      const sombra = (padre, x, y, z, r, mat = mSom) => { const m = new T.Mesh(gSom, mat); m.position.set(x, y + .012, z); m.scale.set(r * 2, 1, r * 2); m.renderOrder = 1; padre.add(m); return m; };
      const mTex = new T.MeshLambertMaterial({ map: tx, alphaTest: .5 }), mTexB = new T.MeshBasicMaterial({ map: tx, alphaTest: .5, toneMapped: false });   // opacos con recorte: más baratos que transparentes
      const mBri = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#ffd98a', toneMapped: false });
      propios.push(mTex, mTexB, mBri);

      /* ---------- la carpa y el escenario ---------- */
      const YE = .45, ZE0 = -5.6, ZE1 = .7, XE = 7.2, MESA = 1.07, ZM = -1.0;
      const PLU = { x: 3.05, y: 1.42, z: -1.25 }, PILA = { x: -3.15, z: -1.35 };
      const lE = [], lE2 = [];
      // piso de tablas de la carpa
      { const g = plano(new T.PlaneGeometry(40, 30, 66, 15).rotateX(-PI / 2).translate(0, 0, 4)); pinta(g, (c, x, y, z) => { const kk = Math.floor((x + 40) / .6); c.set(['#7a4f3a', '#86583f', '#704733'][kk % 3]); c.multiplyScalar(.86 + .22 * KIT.noise(kk * 3.1, 0, Math.floor(z / 2.2) * 1.7)); c.multiplyScalar(clamp(1.3 - Math.hypot(x * .7, z - 2) / 15, .42, 1.1)); }, true); g.computeVertexNormals(); malla(g, mLam, esc, 2); }
      // la tarima: madera, falda roja con bordes dorados y medallones
      lE.push(pz(gCa, '#9e2236', 0, YE / 2, (ZE0 + ZE1) / 2, 0, 0, 0, XE * 2, YE, ZE1 - ZE0));
      { const g = plano(new T.PlaneGeometry(XE * 2, ZE1 - ZE0, 4, 24).rotateX(-PI / 2).translate(0, YE + .002, (ZE0 + ZE1) / 2)); pinta(g, (c, x, y, z) => { const kk = Math.floor((z + 10) / .27); c.set(kk % 2 ? '#c98d58' : '#bb7f4c'); c.multiplyScalar(.9 + .14 * KIT.noise(kk * 2.3, 1, x * .2)); }, true); g.computeVertexNormals(); malla(g, mLam, esc, 2); }
      lE.push(pz(gRc, '#f2b53a', 0, YE, ZE1 + .01, 0, 0, 0, XE * 2 + .12, .1, .14), pz(gRc, '#f2b53a', 0, .05, ZE1 + .01, 0, 0, 0, XE * 2 + .12, .1, .14));
      for (let i = -9; i <= 9; i++) { const x = i * .78; lE.push(pz(gCi, '#f2b53a', x, .25, ZE1 + .02, PI / 2, 0, 0, .1, .03, .1), pz(gBo8, '#ffd98a', x, .25, ZE1 + .04, 0, 0, 0, .05, .05, .02)); }
      // telón de fondo, con pliegues
      { const g = new T.PlaneGeometry(14.6, 7, 160, 2).translate(0, YE + 3.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -4.95 + Math.sin(p.getX(i) * TAU / .78) * .14); g.computeVertexNormals(); const ng = plano(g); pinta(ng, (c, x, y) => { const f = Math.sin(x * TAU / .78); c.set('#9b1d35').lerp(c2.set('#d94456'), .5 + .45 * f); c.multiplyScalar(.7 + .3 * clamp(y / 6, 0, 1)); }); malla(ng, mLam, esc, 0); }
      // cortinas de los lados, recogidas con un cordón dorado
      for (const s of [-1, 1]) {
        const g = new T.PlaneGeometry(1, 1, 20, 16), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getY(i) + .5, y = YE + v * 6.4, tie = 2.4, wv = y < tie ? lerp(1.35, .55, sm((y - YE) / (tie - YE))) : lerp(.5, 2.3, sm((y - tie) / 2.6)), x = s * (6.95 - u * wv); p.setXYZ(i, x, y, -3.72 + Math.sin(u * wv * TAU / .55) * .1 + (y < tie ? .05 : 0)); }
        g.computeVertexNormals(); const ng = plano(g); pinta(ng, (c, x, y, z) => { c.set('#a8213a').lerp(c2.set('#e0485a'), clamp((z + 3.72) * 4 + .5, 0, 1)); c.multiplyScalar(.75 + .25 * clamp(y / 6, 0, 1)); }); malla(ng, mLam2, esc, 0);
        lE.push(pz(gTo, '#f2b53a', s * 6.68, 2.4, -3.66, PI / 2, 0, 0, .34, .34, .5), pz(gBo, '#f2b53a', s * 6.4, 2.1, -3.6, 0, 0, 0, .1, .2, .1));
      }
      // columnas y arco con el letrero
      for (const s of [-1, 1]) {
        const x = s * 6.62; lE.push(pz(gCi, '#f3dcb2', x, YE + 2.9, -3.95, 0, 0, 0, .32, 5.8, .32), pz(gCi, '#f2b53a', x, YE + .14, -3.95, 0, 0, 0, .46, .28, .46), pz(gCi, '#f2b53a', x, YE + 5.72, -3.95, 0, 0, 0, .44, .24, .44));
        for (let i = 0; i < 7; i++) lE.push(pz(gTo, '#d94456', x, YE + .7 + i * .76, -3.95, PI / 2, 0, i * .3, .33, .33, .4));
      }
      lE.push(pz(gRc, '#7a1a2a', 0, 6.6, -3.95, 0, 0, 0, 13.8, 1.1, .55), pz(gRc, '#f2b53a', 0, 6.05, -3.66, 0, 0, 0, 13.8, .1, .12), pz(gRc, '#f2b53a', 0, 7.15, -3.66, 0, 0, 0, 13.8, .1, .12));
      lE.push(pz(gRc, '#5e1220', 0, 6.25, -3.64, 0, 0, 0, 7.4, 2.5, .16));
      const letrero = malla(geo(parche(7.1, 2.22, 0, 0, 512, 160)), mTexB); letrero.position.set(0, 6.25, -3.55); letrero.updateMatrix();
      // focos de marquesina alrededor del letrero (se prenden en cadena)
      const BULB = []; for (let i = 0; i < 22; i++) { const u = i / 21; BULB.push([-3.55 + u * 7.1, 7.5], [-3.55 + u * 7.1, 5.0]); } for (let i = 1; i < 6; i++) { BULB.push([-3.72, 5 + i * .42], [3.72, 5 + i * .42]); }
      const mBulb = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }); propios.push(mBulb);
      const bulbs = new T.InstancedMesh(geo(new T.SphereGeometry(.075, 8, 6)), mBulb, BULB.length); bulbs.frustumCulled = false;
      BULB.forEach(([x, y], i) => { d.position.set(x, y, -3.5); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); bulbs.setMatrixAt(i, d.matrix); bulbs.setColorAt(i, col.set('#ffd98a')); }); esc.add(bulbs);
      // banderines de colores bajo el arco
      { const l = [], cs = ['#ffd23f', '#2fbf6b', '#3b82f6', '#ec5f8f', '#f59e0b', '#ffffff', '#a66ee8']; let kk = 0;
        for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const u = (i + .5) / 12, x = s * (.6 + u * 5.8), y = 5.75 - Math.sin(u * PI) * .45; l.push(pz(gCo, cs[kk++ % cs.length], x, y - .19, -3.48, PI, 0, 0, .19, .38, .02)); l.push(pz(gCi8, '#f3dcb2', x, y + .01, -3.48, 0, 0, PI / 2, .012, .5, .012)); }
        malla(funde(l), mLam2); }
      // lámparas del arco y sus haces de luz hacia la mesa
      const mHaz = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .26, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); propios.push(mHaz);
      const gHaz = geo(new T.CylinderGeometry(.14, .95, 1, 18, 1, true).translate(0, -.5, 0)); { const p = gHaz.attributes.position, cc = []; for (let i = 0; i < p.count; i++) { const kk = clamp(-p.getY(i), 0, 1); cc.push(1 - kk * .92, .92 - kk * .85, .7 - kk * .66); } gHaz.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); }
      const hazes = [];
      for (const s of [-1, 1]) {
        const x = s * 3.3, y = 5.55, z = -3.35; lE.push(pz(gCi, '#3a2a30', x, y, z, .6, 0, 0, .24, .5, .24), pz(gTo, '#f2b53a', x, y - .2, z + .12, .6 + PI / 2, 0, 0, .24, .24, .3));
        const h = new T.Mesh(gHaz, mHaz); h.position.set(x, y - .1, z + .1); const L = Math.hypot(x, y - .1 - MESA - .3, z + .1 - ZM); h.lookAt(0, MESA + .3, ZM); h.rotateX(-PI / 2); h.scale.set(1, L, 1); h.renderOrder = 4; esc.add(h); hazes.push(h);
      }
      // la carpa: paredes a rayas y techo
      { const g = plano(new T.CylinderGeometry(24, 24, 11, 56, 1, true).translate(0, 5.5, 2)); pinta(g, (c, x, y, z) => { const a = Math.atan2(z - 2, x), kk = Math.floor((a + PI) / TAU * 56); c.set(kk % 2 ? '#e8cfac' : '#b8423f').multiplyScalar(.5 + .12 * clamp(y / 10, 0, 1)); }, true); malla(g, mLam2); }
      { const g = plano(new T.ConeGeometry(24, 8, 56, 1, true).translate(0, 15, 2)); pinta(g, (c, x, y, z) => { const a = Math.atan2(z - 2, x), kk = Math.floor((a + PI) / TAU * 56); c.set(kk % 2 ? '#e8cfac' : '#b8423f').multiplyScalar(.42); }, true); malla(g, mLam2); }
      // gradas de los lados y bancas detrás de los postores
      const MAD = '#8b5a3c', MAD2 = '#a8714a', MAD3 = '#6b4228';
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const h = .4 * (i + 1), x = s * (7.75 + i * 1.08); lE.push(pz(gRc, MAD, x, h / 2, 2.2, 0, 0, 0, 1.08, h, 7.6), pz(gRc, MAD2, x, h + .02, 2.2, 0, 0, 0, 1.1, .06, 7.7)); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const h = .26 * (i + 1), x = s * (5.3 + i * .66); lE.push(pz(gRc, MAD, x, YE + h / 2, -1.75, 0, 0, 0, .66, h, 3.5), pz(gRc, MAD2, x, YE + h + .02, -1.75, 0, 0, 0, .68, .06, 3.56)); }
      for (let i = 0; i < 2; i++) { const h = .38 * (i + 1), z = 7.3 + i * 1.15; lE.push(pz(gRc, MAD, 0, h / 2, z, 0, 0, 0, 13.4, h, 1.15), pz(gRc, MAD2, 0, h + .02, z, 0, 0, 0, 13.5, .06, 1.2)); }
      // la mesa de la caja: columna dorada y tapa de terciopelo
      lE2.push(pz(gCi, '#f2b53a', 0, YE + .06, ZM, 0, 0, 0, .5, .12, .5), pz(gCi, '#f3dcb2', 0, YE + .33, ZM, 0, 0, 0, .2, .46, .2), pz(gTo, '#f2b53a', 0, YE + .5, ZM, PI / 2, 0, 0, .21, .21, .3));
      lE2.push(pz(gCi, '#b8263d', 0, MESA - .06, ZM, 0, 0, 0, .74, .12, .74), pz(gTo, '#f2b53a', 0, MESA - .06, ZM, PI / 2, 0, 0, .74, .74, .28));
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; lE2.push(pz(gBo8, '#f2b53a', Math.cos(a) * .74, MESA - .2, ZM + Math.sin(a) * .74, 0, 0, 0, .045, .08, .045)); }
      // el pedestal de Don Plumas
      const lM = lE2.splice(0);
      lE2.push(pz(gCi, '#f2b53a', PLU.x, YE + .06, PLU.z, 0, 0, 0, .44, .12, .44), pz(gCi, '#f3dcb2', PLU.x, YE + .5, PLU.z, 0, 0, 0, .3, .8, .3), pz(gCi, '#f2b53a', PLU.x, PLU.y - .05, PLU.z, 0, 0, 0, .42, .1, .42));
      for (let i = 0; i < 3; i++) lE2.push(pz(gTo, '#d94456', PLU.x, YE + .3 + i * .22, PLU.z, PI / 2, 0, 0, .31, .31, .3));
      lE2.push(pz(gRc, '#8a5a34', PLU.x - .2, PLU.y + .05, PLU.z + .22, 0, .4, 0, .3, .1, .2));
      malla(funde(lE), mLam, esc, 0); const pedM = malla(funde(lE2), mStd, esc, 3), mesaM = malla(funde(lM), mStd, esc, 3);

      /* ---------- la caja misteriosa (cuerpo, tapa que se abre, signos) ---------- */
      const BOX = { w: 1, h: .86, d: .92 };
      function partesCaja(dorada) {
        const a = [], b = [];
        if (!dorada) {
          a.push(pz(gRc, '#c48a4e', 0, BOX.h / 2, 0, 0, 0, 0, BOX.w, BOX.h, BOX.d));
          for (const y of [.2, .43, .66]) for (const s of [-1, 1]) { a.push(pz(gCa, '#a66d3a', 0, y, s * (BOX.d / 2 + .004), 0, 0, 0, BOX.w - .08, .035, .01), pz(gCa, '#a66d3a', s * (BOX.w / 2 + .004), y, 0, 0, 0, 0, .01, .035, BOX.d - .08)); }
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.push(pz(gCa, '#5c6470', sx * (BOX.w / 2 - .02), BOX.h / 2, sz * (BOX.d / 2 - .02), 0, 0, 0, .1, BOX.h + .01, .1));
          b.push(pz(gRc, '#b77c44', 0, .07, BOX.d / 2 + .01, 0, 0, 0, BOX.w + .05, .14, BOX.d + .05), pz(gCa, '#93602f', 0, .145, BOX.d / 2 + .01, 0, 0, 0, BOX.w - .1, .01, .04), pz(gRc, '#5c6470', 0, .02, BOX.d + .03, 0, 0, 0, .16, .18, .05));
          b.push(pz(gTo, '#c9a877', 0, .2, BOX.d / 2 + .01, 0, 0, 0, .14, .14, .3));
        } else {
          a.push(pz(gRc, '#f2c23a', 0, BOX.h / 2, 0, 0, 0, 0, BOX.w, BOX.h, BOX.d));
          a.push(pz(gCa, '#d4213d', 0, BOX.h / 2, 0, 0, 0, 0, .2, BOX.h + .012, BOX.d + .012), pz(gCa, '#d4213d', 0, BOX.h / 2, 0, 0, 0, 0, BOX.w + .012, BOX.h + .012, .2));
          b.push(pz(gRc, '#ffd45a', 0, .07, BOX.d / 2 + .01, 0, 0, 0, BOX.w + .06, .14, BOX.d + .06), pz(gCa, '#d4213d', 0, .07, BOX.d / 2 + .01, 0, 0, 0, .2, .152, BOX.d + .07), pz(gCa, '#d4213d', 0, .07, BOX.d / 2 + .01, 0, 0, 0, BOX.w + .07, .152, .2));
          for (const s of [-1, 1]) b.push(pz(gTo, '#e0283f', s * .2, .3, BOX.d / 2 + .01, 0, 0, s * .5, .2, .16, .5));
          b.push(pz(gBo, '#e0283f', 0, .22, BOX.d / 2 + .01, 0, 0, 0, .09));
        }
        return { a, b };
      }
      const decalQ = (l, u0, v0, u1, v1, s) => { for (const [x, z, ry] of [[0, BOX.d / 2 + .012, 0], [0, -BOX.d / 2 - .012, PI], [BOX.w / 2 + .012, 0, PI / 2], [-BOX.w / 2 - .012, 0, -PI / 2]]) { const g = parche(s, s, u0, v0, u1, v1); d.position.set(x, BOX.h / 2, z); d.rotation.set(0, ry, 0); d.scale.setScalar(1); d.updateMatrix(); g.applyMatrix4(d.matrix); l.push(g); } };
      const juntaG = gs => { const g = funde(gs.map(q => ({ g: q, c: '#ffffff', m: new T.Matrix4() }))); gs.forEach(q => q.dispose()); return g; };
      const caja = new T.Group(), cajaN = new T.Group(), cajaD = new T.Group(); caja.add(cajaN, cajaD); esc.add(caja);
      const tapas = [];
      for (const [gr, dor] of [[cajaN, false], [cajaD, true]]) {
        const { a, b } = partesCaja(dor), cu = suelta(funde(a), dor ? mMet : mStd, 3); gr.add(cu);
        const dq = []; if (dor) decalQ(dq, 384, 160, 512, 288, .5); else decalQ(dq, 0, 160, 128, 288, .5); gr.add(suelta(juntaG(dq), mTex));
        const tp = new T.Group(); tp.position.set(0, BOX.h, -BOX.d / 2 - .01); tp.add(suelta(funde(b), dor ? mMet : mStd, 1)); gr.add(tp); tapas.push(tp);
      }
      cajaD.visible = false; caja.visible = false;
      // la pila de cajas que faltan (a la izquierda) y la dorada esperando en su cojín
      const gPila = (() => { const { a, b } = partesCaja(false); b.forEach(q => { q.m.premultiply(new T.Matrix4().makeTranslation(0, BOX.h, -BOX.d / 2 - .01)); }); return funde(a.concat(b)); })();
      const pila = new T.InstancedMesh(gPila, mStd, NC - 1); pila.castShadow = true; pila.receiveShadow = true; esc.add(pila);
      const gPilaQ = (() => { const dq = []; decalQ(dq, 0, 160, 128, 288, .5); return juntaG(dq); })(), pilaQ = new T.InstancedMesh(gPilaQ, mTex, NC - 1); esc.add(pilaQ);
      const PILAP = [[-.66, 0, 0, .1], [0, 0, .05, -.06], [.66, 0, -.04, .05], [-.33, .58, .02, -.12], [.33, .58, 0, .14]];
      let quedanPila = NC - 1;
      function ponPila(quedan) {
        quedanPila = quedan;
        for (let i = 0; i < NC - 1; i++) { const q = PILAP[i], ok = i < quedan; d.position.set(PILA.x + q[0], YE + q[1], PILA.z + q[2]); d.rotation.set(0, q[3], 0); d.scale.setScalar(ok ? .62 : 0); d.updateMatrix(); pila.setMatrixAt(i, d.matrix); pilaQ.setMatrixAt(i, d.matrix); }
        pila.instanceMatrix.needsUpdate = pilaQ.instanceMatrix.needsUpdate = true;
      }
      ponPila(NC - 1);
      const dorada = new T.Group(); { const { a, b } = partesCaja(true); const cu = suelta(funde(a.concat(b.map(q => { q.m.premultiply(new T.Matrix4().makeTranslation(0, BOX.h, -BOX.d / 2 - .01)); return q; }))), mMet, 1); const dq = []; decalQ(dq, 384, 160, 512, 288, .5); dorada.add(cu, suelta(juntaG(dq), mTex)); }
      dorada.scale.setScalar(.6); dorada.position.set(PILA.x + 1.2, YE + .14, PILA.z + .95); dorada.rotation.y = .35; esc.add(dorada);
      const cojM = malla(funde([pz(gCi, '#7a1a2a', PILA.x + 1.2, YE + .07, PILA.z + .95, 0, 0, 0, .5, .14, .5), pz(gTo, '#f2b53a', PILA.x + 1.2, YE + .1, PILA.z + .95, PI / 2, 0, 0, .5, .5, .25)]), mLam, esc, 2);

      /* ---------- la balanza colgante (romana) ---------- */
      const rom = new T.Group(); esc.add(rom);
      { const l = []; l.push(pz(gCi, '#f2b53a', 0, 0, -.02, PI / 2, 0, 0, .5, .12, .5), pz(gCi, '#3a2a30', 0, 0, -.06, PI / 2, 0, 0, .46, .1, .46), pz(gTo, '#f2b53a', 0, .58, 0, 0, 0, 0, .1, .1, .2), pz(gCi8, '#c9a877', 0, 6.6, 0, 0, 0, 0, .025, 12, .025));
        for (let i = 0; i < 7; i++) l.push(pz(gTo, '#9aa3b0', 0, -.56 - i * .065, 0, PI / 2, 0, 0, .11, .11, .25));
        rom.add(suelta(funde(l), mMet, 1)); }
      const esfera = new T.Mesh(geo(parche(.84, .84, 128, 160, 256, 288)), mTexB); esfera.position.set(0, 0, .045); rom.add(esfera);
      const aguja = new T.Group(); aguja.position.set(0, 0, .07); rom.add(aguja); aguja.add(suelta(funde([pz(gCa, '#43342c', 0, .17, 0, 0, 0, 0, .035, .34, .02), pz(gCi, '#c0392b', 0, 0, 0, PI / 2, 0, 0, .05, .03, .05)]), mBas));
      const gancho = new T.Group(); rom.add(gancho); gancho.add(suelta(funde([pz(gTo, '#9aa3b0', 0, -.14, 0, 0, 0, 0, .1, .1, .3), pz(gCi8, '#9aa3b0', 0, 0, 0, 0, 0, 0, .025, .2, .025)]), mMet));
      rom.visible = false;

      /* ---------- Don Plumas, la paraba subastadora ---------- */
      const VER = '#2bb24c', VER2 = '#79d66a', ROJ = '#e0342a', AZU = '#2f6fd6', PIC = '#2e2b33';
      const plu = new T.Group(), pCu = new T.Group(), pCab = new T.Group(), pPico = new T.Group(), pAlaI = new T.Group(), pAlaD = new T.Group(), pCata = new T.Group();
      plu.add(pCu); pCu.add(pCab); pCab.add(pPico); pCu.add(pAlaI, pAlaD);
      {
        const cu = [pz(gBo, VER, 0, .5, 0, 0, 0, 0, .33, .42, .3), pz(gBo, VER2, 0, .46, .19, 0, 0, 0, .24, .3, .13), pz(gBo, VER, 0, .82, .02, 0, 0, 0, .2, .17, .19)];
        for (const s of [-1, 1]) cu.push(pz(gCi8, '#8a8f99', s * .1, .1, .02, 0, 0, 0, .035, .18, .035), pz(gBo8, '#8a8f99', s * .1, .02, .08, 0, 0, 0, .06, .03, .1));
        cu.push(pz(gBo, ROJ, -.04, .2, -.32, -.7, 0, .1, .07, .32, .05), pz(gBo, AZU, .05, .18, -.3, -.6, 0, -.1, .06, .28, .045));
        // moñito rojo en el cuello
        cu.push(pz(gCo, '#e0283f', -.1, .86, .2, 0, 0, PI / 2, .07, .12, .04), pz(gCo, '#e0283f', .1, .86, .2, 0, 0, -PI / 2, .07, .12, .04), pz(gBo8, '#b81d33', 0, .86, .21, 0, 0, 0, .04));
        pCu.add(suelta(funde(cu), mStd, 1));
        pCab.position.set(0, .98, .03);
        const ca = [pz(gBo, VER, 0, 0, 0, 0, 0, 0, .25, .24, .24), pz(gBo, ROJ, 0, .1, .12, 0, 0, 0, .17, .1, .12)];
        for (const s of [-1, 1]) ca.push(pz(gBo, '#fffaf2', s * .14, -.02, .15, 0, s * .4, 0, .1, .12, .06), pz(gBo8, '#16121a', s * .15, .01, .2, 0, 0, 0, .045), pz(gBo8, '#ffffff', s * .16, .03, .235, 0, 0, 0, .014), pz(gCa, '#2b2630', s * .14, -.06, .2, 0, s * .4, .3, .06, .012, .01));
        ca.push(pz(gBo, PIC, 0, -.02, .25, 0, 0, 0, .1, .11, .11), pz(gCo, PIC, 0, -.12, .31, 2.6, 0, 0, .05, .14, .05));
        // sombrero de copa
        ca.push(pz(gCi, '#1d1a22', .03, .27, -.02, -.12, 0, -.15, .2, .03, .2), pz(gCi, '#1d1a22', .05, .41, -.04, -.12, 0, -.15, .13, .26, .13), pz(gCi, '#e0283f', .04, .32, -.03, -.12, 0, -.15, .135, .05, .135));
        pCab.add(suelta(funde(ca), mStd, 1));
        pPico.position.set(0, -.11, .2); pPico.add(suelta(funde([pz(gBo, '#3d3942', 0, -.02, .04, 0, 0, 0, .07, .045, .08)]), mStd));
        for (const [g, s] of [[pAlaI, -1], [pAlaD, 1]]) {
          g.position.set(s * .29, .72, -.01);
          g.add(suelta(funde([pz(gBo, VER, s * .04, -.2, 0, 0, 0, s * .12, .1, .27, .2), pz(gBo, ROJ, s * .05, -.04, .03, 0, 0, 0, .09, .1, .15), pz(gBo, AZU, s * .06, -.4, -.02, 0, 0, s * .2, .075, .14, .14)]), mStd, 1));
        }
        // el mazo, en la punta del ala derecha
        const mz = new T.Group(); mz.position.set(.07, -.44, .06); pAlaD.add(mz);
        mz.add(suelta(funde([pz(gCi8, '#8a5a34', 0, 0, .16, PI / 2, 0, 0, .025, .34, .025), pz(gCi, '#6b4228', 0, 0, .34, 0, 0, 0, .07, .2, .07), pz(gCi, '#f2b53a', 0, .06, .34, 0, 0, 0, .072, .025, .072), pz(gCi, '#f2b53a', 0, -.06, .34, 0, 0, 0, .072, .025, .072)]), mStd, 1));
        // catalejo para espiar
        pCata.position.set(-.06, -.36, .14); pAlaI.add(pCata); pCata.visible = false;
        pCata.add(suelta(funde([pz(gCi, '#f2b53a', 0, 0, .12, PI / 2, 0, 0, .04, .26, .04), pz(gCi, '#c9a877', 0, 0, .28, PI / 2, 0, 0, .05, .08, .05), pz(gCi, '#7cc4ff', 0, 0, .33, PI / 2, 0, 0, .042, .01, .042)]), mMet));
      }
      plu.position.set(PLU.x, PLU.y, PLU.z); plu.rotation.y = -.55; plu.scale.setScalar(1.25); esc.add(plu);
      const PL = { x: PLU.x, y: PLU.y, z: PLU.z, ry: -.55, habla: 0, mazo: 0, risa: 0, ojo: 0, salto: 0 };

      /* ---------- lo que puede salir de la caja ---------- */
      const ORO = '#f5c242';
      function gallinaP(l, cu, cola, cresta, pico, met) {
        l.push({ ...pz(gBo, cu, 0, .34, 0, 0, 0, 0, .3, .27, .36), met }, { ...pz(gBo, cu, 0, .64, .2, 0, 0, 0, .15), met });
        for (let i = 0; i < 3; i++) l.push({ ...pz(gBo, cola, (i - 1) * .08, .5 + i % 2 * .05, -.32, -.6 - (i - 1) * .1, 0, (i - 1) * .3, .07, .2, .12), met });
        for (const s of [-1, 1]) l.push({ ...pz(gBo, cu, s * .27, .36, 0, 0, 0, s * .2, .06, .16, .25), met }, { ...pz(gCi8, pico, s * .1, .05, .03, 0, 0, 0, .025, .14, .025), met }, pz(gBo8, '#16121a', s * .09, .68, .31, 0, 0, 0, .025));
        for (let i = 0; i < 3; i++) l.push(pz(gBo8, cresta, 0, .78 + (i === 1 ? .03 : 0), .15 + i * .06, 0, 0, 0, .05));
        l.push({ ...pz(gCo, pico, 0, .64, .36, PI / 2, 0, 0, .045, .1, .045), met }, pz(gBo8, cresta, 0, .55, .32, 0, 0, 0, .035, .05, .03));
      }
      function charangoP(l, cu, tapa, mango, s = 1) {
        l.push(pz(gBo, cu, 0, .3 * s, 0, 0, 0, 0, .19 * s, .26 * s, .08 * s), pz(gBo, tapa, 0, .3 * s, .03 * s, 0, 0, 0, .17 * s, .24 * s, .06 * s), pz(gCi, '#2b1a12', 0, .32 * s, .09 * s, PI / 2, 0, 0, .05 * s, .01, .05 * s));
        l.push(pz(gRc, mango, 0, .72 * s, .02 * s, 0, 0, 0, .07 * s, .5 * s, .04 * s), pz(gRc, mango, 0, 1.0 * s, .01 * s, 0, 0, 0, .12 * s, .15 * s, .04 * s));
        for (let i = 0; i < 4; i++) l.push(pz(gCa, '#f3f0e8', (i - 1.5) * .014 * s, .62 * s, .045 * s, 0, 0, 0, .004, .62 * s, .004), pz(gCi8, '#e8d9b0', (i % 2 ? 1 : -1) * .075 * s, (.96 + Math.floor(i / 2) * .07) * s, .02, 0, 0, PI / 2, .015, .05, .015));
      }
      function modelo(id) {
        const l = [];
        if (id === 'cofre') {
          l.push(pz(gRc, '#8a5a34', 0, .2, 0, 0, 0, 0, .78, .4, .5), pz(gRc, '#6b4228', 0, .02, 0, 0, 0, 0, .82, .05, .54));
          for (const s of [-1, 1]) l.push({ ...pz(gRc, ORO, s * .26, .2, 0, 0, 0, 0, .07, .42, .52), met: 1 });
          l.push({ ...pz(gMed, '#c99a3a', 0, .38, -.02, 0, 0, 0, .36, .13, .22), met: 1 });
          l.push(pz(gCi, '#8a5a34', 0, .5, -.3, 0, 0, PI / 2 + .0, .26, .78, .1), { ...pz(gCi, ORO, 0, .5, -.3, 0, 0, PI / 2, .265, .07, .11), met: 1 });
          for (let i = 0; i < 9; i++) l.push({ ...pz(gCi, ORO, ra(-.3, .3), .44 + ra(0, .08), ra(-.12, .14), ra(-.5, .5), 0, ra(-.5, .5), .075, .02, .075), met: 1 });
          l.push(pz(gBo8, '#e0283f', -.12, .5, .05, 0, 0, 0, .05), pz(gBo8, '#2f8fe0', .14, .49, .02, 0, 0, 0, .045), pz(gBo8, '#2fbf6b', .02, .52, -.08, 0, 0, 0, .045), { ...pz(gRc, ORO, 0, .3, .26, 0, 0, 0, .12, .14, .04), met: 1 });
        } else if (id === 'corona') {
          l.push(pz(gMed, '#b8263d', 0, .14, 0, 0, 0, 0, .25, .3, .25), { ...pz(geo(new T.CylinderGeometry(.27, .25, .22, 24, 1, true)), ORO, 0, .15, 0), met: 1 }, { ...pz(gTo, ORO, 0, .04, 0, PI / 2, 0, 0, .26, .26, .3), met: 1 });
          for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; l.push({ ...pz(gCo, ORO, Math.cos(a) * .25, .33, Math.sin(a) * .25, 0, 0, 0, .06, .16, .06), met: 1 }, { ...pz(gBo8, ORO, Math.cos(a) * .25, .42, Math.sin(a) * .25, 0, 0, 0, .03), met: 1 }, pz(gBo8, ['#e0283f', '#2f8fe0', '#2fbf6b', '#a66ee8'][i % 4], Math.cos(a + .4) * .27, .15, Math.sin(a + .4) * .27, 0, 0, 0, .04)); }
          l.push({ ...pz(gBo8, ORO, 0, .46, 0, 0, 0, 0, .05), met: 1 }, { ...pz(gCa, ORO, 0, .55, 0, 0, 0, 0, .03, .12, .03), met: 1 }, { ...pz(gCa, ORO, 0, .56, 0, 0, 0, 0, .09, .03, .03), met: 1 });
        } else if (id === 'gallinaOro') gallinaP(l, ORO, ORO, '#e0283f', ORO, 1);
        else if (id === 'gallina') gallinaP(l, '#fffaf2', '#8a5a34', '#e0283f', '#f2b53a', 0);
        else if (id === 'pollo') {
          l.push(pz(gBo, '#ffd23a', 0, .22, 0, 0, 0, 0, .14, .13, .3), pz(gCi, '#ffd23a', 0, .45, .2, -.5, 0, 0, .045, .45, .045), pz(gBo, '#ffd23a', 0, .66, .32, 0, 0, 0, .08, .08, .09));
          l.push(pz(gCo, '#ff8a2a', 0, .7, .43, PI / 2 - .35, 0, 0, .04, .12, .03), pz(gCo, '#ff8a2a', 0, .63, .43, PI / 2 + .35, 0, 0, .035, .1, .03));
          for (let i = 0; i < 3; i++) l.push(pz(gBo8, '#e0283f', 0, .75 + (i % 2) * .02, .26 + i * .04, 0, 0, 0, .035));
          for (const s of [-1, 1]) l.push(pz(gCi8, '#ff8a2a', s * .06, .06, -.05, .4, 0, 0, .02, .2, .02), pz(gBo8, '#16121a', s * .05, .69, .37, 0, 0, 0, .018), pz(gBo, '#f5c22a', s * .13, .25, 0, 0, 0, s * .3, .03, .07, .14));
        } else if (id === 'trofeo') {
          l.push(pz(gRc, '#3b3340', 0, .06, 0, 0, 0, 0, .34, .12, .34), { ...pz(gCi, ORO, 0, .16, 0, 0, 0, 0, .12, .08, .12), met: 1 }, { ...pz(gCi, ORO, 0, .27, 0, 0, 0, 0, .04, .16, .04), met: 1 });
          l.push({ ...pz(geo(new T.LatheGeometry([[0, 0], [.08, .01], [.2, .1], [.25, .26], [.26, .36], [.24, .37], [0, .2]].map(p => new T.Vector2(p[0], p[1])), 20)), ORO, 0, .33, 0), met: 1 });
          for (const s of [-1, 1]) l.push({ ...pz(gTo, ORO, s * .27, .56, 0, 0, 0, s * .3, .09, .09, .5), met: 1 });
          l.push({ ...pz(gCo, ORO, 0, .78, 0, 0, 0, 0, .05, .1, .05), met: 1 }, pz(gRc, '#fffaf0', 0, .07, .175, 0, 0, 0, .16, .05, .01));
        } else if (id === 'mapa') {
          l.push(pz(gRc, '#f0dcaa', 0, .3, 0, -.25, 0, 0, .56, .5, .02), pz(gCi, '#e6cc94', 0, .56, -.06, 0, 0, PI / 2, .05, .62, .05), pz(gCi, '#e6cc94', 0, .04, .06, 0, 0, PI / 2, .05, .62, .05));
          l.push(pz(gBo, '#5cbf6a', -.06, .32, .02, -.25, 0, .3, .16, .1, .012), pz(gBo, '#5cbf6a', .12, .22, .04, -.25, 0, -.2, .08, .06, .012));
          for (const s of [-1, 1]) l.push(pz(gCa, '#d4213d', .12, .38, .015, -.25, 0, s * .7, .1, .022, .01));
          for (let i = 0; i < 5; i++) l.push(pz(gCa, '#6b4228', -.2 + i * .06, .14 + i * .045, .05, -.25, 0, .5, .025, .012, .01));
          l.push(pz(gTo, '#d4213d', 0, .56, -.06, 0, PI / 2, 0, .07, .07, .3));
        } else if (id === 'bolsita') {
          l.push(pz(gBo, '#c9a26b', 0, .26, 0, 0, 0, 0, .24, .26, .24), pz(gCi, '#c9a26b', 0, .5, 0, 0, 0, 0, .1, .12, .1), pz(gCo, '#d8b47a', 0, .6, 0, PI, 0, 0, .14, .12, .14), pz(gTo, '#7a4a24', 0, .52, 0, PI / 2, 0, 0, .11, .11, .25));
          for (let i = 0; i < 5; i++) l.push({ ...pz(gCi, ORO, Math.cos(i * 1.3) * .3, .02 + (i === 4 ? .06 : 0), Math.sin(i * 1.3) * .22 + .05, ra(-.3, .3), 0, ra(-.3, .3), .07, .018, .07), met: 1 });
          l.push({ ...pz(gCi, ORO, .05, .66, .02, .3, 0, .4, .07, .018, .07), met: 1 });
        } else if (id === 'patineta') {
          l.push(pz(gRc, '#33b5e5', 0, .2, 0, .5, 0, 0, .26, .04, .78), pz(gCa, '#ffd23f', 0, .222, 0, .5, 0, 0, .06, .01, .74));
          for (const z of [-.26, .26]) { const y = .2 + Math.sin(-.5) * z - .06, zz = z * Math.cos(.5); l.push(pz(gCa, '#9aa3b0', 0, y, zz, .5, 0, 0, .2, .04, .05)); for (const s of [-1, 1]) l.push(pz(gCi, '#ff6fa8', s * .11, y - .04, zz, 0, 0, PI / 2, .05, .045, .05)); }
        } else if (id === 'llama') {
          l.push(pz(gBo, '#fff4f6', 0, .24, 0, 0, 0, 0, .2, .17, .25), pz(gCi, '#fff4f6', 0, .44, .12, -.2, 0, 0, .08, .3, .08), pz(gBo, '#fff4f6', 0, .62, .17, 0, 0, 0, .11, .1, .14), pz(gBo, '#ffc9d6', 0, .6, .29, 0, 0, 0, .06, .05, .06));
          for (const s of [-1, 1]) l.push(pz(gBo, '#fff4f6', s * .06, .74, .13, 0, 0, s * .2, .03, .08, .025), pz(gBo8, ['#ff4f8a', '#ffd23f'][s > 0 ? 1 : 0], s * .07, .82, .13, 0, 0, 0, .035), pz(gBo8, '#16121a', s * .06, .65, .27, 0, 0, 0, .018), pz(gBo, '#fff4f6', s * .1, .08, .12, 0, 0, 0, .05, .08, .05), pz(gBo, '#fff4f6', s * .1, .08, -.12, 0, 0, 0, .05, .08, .05));
          l.push(pz(gBo, '#ff7aa8', 0, .41, .21, 0, 0, 0, .05, .04, .02), pz(gBo, '#fff4f6', 0, .3, -.24, 0, 0, 0, .05, .06, .05));
        } else if (id === 'charango') charangoP(l, '#b5773b', '#e8b878', '#5a3420', 1);
        else if (id === 'guitarrita') charangoP(l, '#ff7fb0', '#ffd0e2', '#ffd23f', .75);
        else if (id === 'lata') {
          l.push({ ...pz(gCi, '#aeb6bf', 0, .17, 0, 0, 0, 0, .16, .34, .16), met: 1 }, pz(gCi, '#e2edf5', 0, .17, 0, 0, 0, 0, .162, .16, .162), pz(gCi, '#c0392b', 0, .17, 0, 0, 0, 0, .163, .04, .163));
          for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = i ? .08 : 0; l.push({ ...pz(gCi8, '#8a8f99', Math.cos(a) * r, .38, Math.sin(a) * r, ra(-.3, .3), 0, ra(-.3, .3), .012, .22, .012), met: 1 }, { ...pz(gCi8, '#8a8f99', Math.cos(a) * r, .49, Math.sin(a) * r, 0, 0, 0, .03, .01, .03), met: 1 }); }
        } else if (id === 'coco') {
          l.push({ ...pz(gBo, null, 0, .2, 0, 0, 0, 0, .2, .21, .2), cf: (c, x, y, z) => c.set('#6b4426').multiplyScalar(.7 + .5 * Math.abs(KIT.noise(x * 40, y * 40, z * 40))) });
          for (const [x, y] of [[-.05, .34], [.05, .34], [0, .28]]) l.push(pz(gBo8, '#2a1a10', x, y, .16, 0, 0, 0, .025));
        } else if (id === 'saltenas') {
          l.push(pz(gCi, '#ffffff', 0, .02, 0, 0, 0, 0, .34, .03, .34), pz(gCi, '#e3ecf5', 0, .04, 0, 0, 0, 0, .28, .01, .28));
          for (const [x, z, r] of [[-.12, .02, .3], [.13, -.03, -.2]]) { l.push(pz(gBo, '#e39a3b', x, .14, z, 0, r, 0, .11, .12, .17)); for (let i = 0; i < 7; i++) { const u = (i - 3) / 3; l.push(pz(gBo8, '#c97a2a', x + Math.sin(r) * u * .14, .25 - Math.abs(u) * .04, z + Math.cos(r) * u * .14, 0, 0, 0, .035)); } }
        } else if (id === 'cascabel') {
          l.push({ ...pz(gBo, '#d9dde3', 0, .12, 0, 0, 0, 0, .1), met: 1 }, pz(gCa, '#2a2630', 0, .08, .085, 0, 0, 0, .12, .015, .03), pz(gBo8, '#2a2630', 0, .06, .09, 0, 0, 0, .02), { ...pz(gTo, '#d9dde3', 0, .24, 0, 0, 0, 0, .03, .03, .3), met: 1 });
          for (const s of [-1, 1]) l.push(pz(gCo, '#e0283f', s * .07, .27, 0, 0, 0, s * PI / 2, .04, .09, .02)); l.push(pz(gBo8, '#e0283f', 0, .27, 0, 0, 0, 0, .025));
        } else if (id === 'piedra') {
          const gp = geo(KIT.wobble(KIT.weld(new T.IcosahedronGeometry(1, 2)), .12, 1.6, 3)); l.push(pz(gp, '#8d8a86', 0, .2, 0, 0, 0, 0, .28, .21, .24));
          for (const s of [-1, 1]) l.push(pz(gBo8, '#ffffff', s * .08, .3, .19, 0, 0, 0, .06), pz(gBo8, '#16121a', s * .08 + .01, .29, .24, 0, 0, 0, .028));
        } else if (id === 'calcetin') {
          const rayas = (c, x, y) => c.set(Math.floor(y * 14) % 2 ? '#ffffff' : '#3fb6e8');
          l.push({ ...pz(gCi, null, 0, .4, 0, 0, 0, 0, .09, .4, .09), cf: rayas }, pz(gBo, '#ffffff', 0, .18, .05, 0, 0, 0, .1, .1, .12), pz(gBo, '#ffffff', 0, .14, .18, PI / 2, 0, 0, .09, .14, .08), pz(gTo, '#3fb6e8', 0, .6, 0, PI / 2, 0, 0, .09, .09, .25), pz(gBo8, '#2a2630', .085, .16, .17, 0, 0, 0, .02, .025, .02));
        } else {   // la polilla
          l.push(pz(gBo, '#8a7a6a', 0, .2, 0, 0, 0, 0, .04, .04, .12));
          for (const s of [-1, 1]) l.push(pz(gBo, '#d9c9a8', s * .1, .22, 0, 0, 0, s * .2, .1, .01, .08), pz(gCi8, '#5a4a3a', s * .02, .26, .12, -.6, 0, s * .4, .005, .1, .005));
        }
        const a = l.filter(q => !q.met), b = l.filter(q => q.met), g = new T.Group();
        if (a.length) g.add(suelta(funde(a), mStd, 1)); if (b.length) g.add(suelta(funde(b), mMet, 1));
        return g;
      }

      /* ---------- postores ---------- */
      const XS = { 2: [-1.75, 1.75], 3: [-2.9, 0, 2.9], 4: [-3.9, -1.3, 1.3, 3.9] }[n] || [-3.9, -1.3, 1.3, 3.9], ZP = 3.15, MES = .95;
      const mPal = new T.MeshLambertMaterial({ map: tx, alphaTest: .5 }); propios.push(mPal);
      const PS = P.map((p, i) => {
        const x = XS[i], g = new T.Group(); g.position.set(x, 0, ZP); esc.add(g);
        const tam = malla(funde([pz(gCi, p.j.col, 0, .13, 0, 0, 0, 0, .52, .26, .52), pz(gCi, '#eee4d6', 0, .2, 0, 0, 0, 0, .525, .04, .525), pz(gTo, '#f2b53a', 0, .26, 0, PI / 2, 0, 0, .52, .52, .2)]), mStd, g, 3);
        // la mesita para los premios
        const mesaG = new T.Group(); mesaG.position.set(MES, 0, .1); g.add(mesaG);
        malla(funde([pz(gRc, '#a8714a', 0, .6, 0, 0, 0, 0, .86, .06, .66), pz(gCi8, MAD3, -.34, .3, -.24, 0, 0, 0, .03, .6, .03), pz(gCi8, MAD3, .34, .3, -.24, 0, 0, 0, .03, .6, .03), pz(gCi8, MAD3, -.34, .3, .24, 0, 0, 0, .03, .6, .03), pz(gCi8, MAD3, .34, .3, .24, 0, 0, 0, .03, .6, .03)]), mStd, mesaG, 3);
        const fig = X.figura(p.j); fig.position.y = .26; fig.rotation.y = PI; g.add(fig);
        fig.traverse(m => { if (m.isMesh) m.castShadow = true; });
        const F = fig.fig || {}, A = F.arms || [];
        // la paleta, en la mano del brazo A[0]
        let pal = null;
        if (A[0]) {
          let mano = null; for (const c of A[0].children) if (!mano || c.position.y < mano.position.y) mano = c; const ho = mano ? mano.position.clone() : new T.Vector3(0, -.5, 0);
          pal = new T.Group(); pal.position.copy(ho); A[0].add(pal);
          pal.add(suelta(funde([pz(gCi8, '#8a5a34', 0, -.2, 0, 0, 0, 0, .025, .42, .025), pz(gCi, '#ffffff', 0, -.52, 0, PI / 2, 0, 0, .24, .03, .24)]), mStd, 1));
          for (const s of [1, -1]) { const m = new T.Mesh(geo(parche(.44, .44, i * 128, 288, i * 128 + 128, 416)), mPal); m.position.set(0, -.52, s * .018); m.rotation.y = s > 0 ? 0 : PI; pal.add(m); }
        }
        sombra(g, 0, 0, 0, .7); sombra(g, 0, .265, 0, .3); sombra(mesaG, 0, 0, 0, .58);
        return { g, fig, F, A, pal, x, mesaG, mx: MES, alza: 0, tAlza: 9, gesto: '', mood: '', tMood: 0, salto: 0, premios: [], cab: 0 };
      });
      const XSV = { 2: [-1.05, 1.05], 3: [-1.55, 0, 1.55], 4: [-2.16, -.72, .72, 2.16] }[n] || XS;
      let dispV = null;
      function dispone(v) {
        if (dispV === v) return; dispV = v;
        PS.forEach((o, i) => { o.x = (v ? XSV : XS)[i]; o.g.position.x = o.x; o.mx = v ? .46 : MES; o.mesaG.position.set(o.mx, 0, v ? .62 : .1); o.mesaG.scale.setScalar(v ? .62 : 1); });
        PLU.x = v ? 2.2 : 3.05; pedM.position.x = PLU.x - 3.05; pedM.updateMatrix(); somPed.position.x = PLU.x;
        PILA.x = v ? -2.35 : -3.15; cojM.position.x = PILA.x + 3.15; cojM.updateMatrix(); somPila.position.x = PILA.x; dorada.position.x = PILA.x + 1.2; ponPila(quedanPila);
        PERRAS[0].g.position.x = v ? -1.8 : -1.45; PERRAS[1].g.position.x = v ? 1.1 : 1.45;
      }
      const gesto = (o, kk) => { if (o.gesto !== kk) { o.gesto = kk; try { o.fig.gesto(kk); } catch (e) { /* gesto que no existe */ } } };

      /* ---------- el público: llamitas de peluche en las gradas ---------- */
      const lanaL = [], detL = [];
      lanaL.push(pz(gBo8, '#ffffff', 0, .32, -.05, 0, 0, 0, .36, .3, .42), pz(gCi8, '#ffffff', 0, .7, .17, -.15, 0, 0, .12, .5, .12), pz(gBo8, '#ffffff', 0, 1.0, .24, 0, 0, 0, .16, .15, .2), pz(gBo8, '#ffffff', 0, .5, .14, 0, 0, 0, .2, .2, .18));
      for (const s of [-1, 1]) lanaL.push(pz(gBo8, '#ffffff', s * .09, 1.17, .2, 0, 0, s * .25, .045, .12, .035), pz(gBo8, '#ffffff', s * .16, .1, .28, 0, 0, 0, .08, .1, .12));
      detL.push(pz(gBo8, '#f2e4d4', 0, .96, .41, 0, 0, 0, .085, .07, .07), pz(gBo8, '#3a2a2a', 0, .98, .48, 0, 0, 0, .025, .015, .015));
      for (const s of [-1, 1]) detL.push(pz(gBo8, '#16121a', s * .085, 1.04, .37, 0, 0, 0, .028), pz(gBo8, '#ffffff', s * .088, 1.05, .395, 0, 0, 0, .009), pz(gBo8, s > 0 ? '#ff4f8a' : '#2fbf6b', s * .1, 1.29, .2, 0, 0, 0, .045), pz(gBo8, '#ffd23f', s * .1, 1.23, .22, 0, 0, 0, .03));
      const gLana = funde(lanaL), gDet = funde(detL);
      const LANAS = ['#fffaf2', '#efe2cf', '#d9b48f', '#a9764f', '#6e5040', '#cfcac4', '#f6e2d4', '#e8d3b0'];
      const LL = [];
      const ponLlama = (x, y, z, s, mz = -.5) => { const ry = Math.atan2(0 - x, mz - z); LL.push({ x, y, z, ry, s: s * ra(.9, 1.06), f: ra(0, 9), c: LANAS[Math.floor(rnd() * LANAS.length)], dl: ra(0, .25) }); };
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) ponLlama(s * (5.3 + i * .66) + ra(-.06, .06), YE + .26 * (i + 1) + .05, -3.05 + j * .86 + (i % 2) * .3 + ra(-.06, .06), .62, 2.2);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 9; j++) { const x = -5.8 + j * 1.45 + (i % 2) * .7 + ra(-.1, .1); if (Math.abs(x) < .5 && i === 0) continue; ponLlama(x, .38 * (i + 1) + .04, 7.3 + i * 1.15 + ra(-.05, .05), .95); }
      const llamas = new T.InstancedMesh(gLana, mLam, LL.length), llamasD = new T.InstancedMesh(gDet, mLam, LL.length);
      llamas.frustumCulled = llamasD.frustumCulled = false; llamas.instanceMatrix.setUsage(T.DynamicDrawUsage); llamasD.instanceMatrix.setUsage(T.DynamicDrawUsage);
      LL.forEach((q, i) => llamas.setColorAt(i, col.set(q.c))); esc.add(llamas, llamasD);
      const PUB = { modo: 'calma', t: 9, f: 0 };
      function publico(modo, f = 1) { PUB.modo = modo; PUB.t = 0; PUB.f = f; }

      /* ---------- Frida (beagle) y Baileys (blanca y peluda) en el borde del escenario ---------- */
      function perra(tipo) {
        const g = new T.Group(), cu = [], ca = [], co = [];
        if (tipo === 'frida') {
          const CA = '#c98042', BL = '#fffaf0', NE = '#2a2326', OR = '#8a4a22';
          cu.push(pz(gBo, CA, 0, .34, -.04, 0, 0, 0, .24, .27, .22), pz(gBo, NE, 0, .42, -.12, 0, 0, 0, .2, .2, .16), pz(gBo, BL, 0, .33, .13, 0, 0, 0, .17, .22, .1));
          for (const s of [-1, 1]) cu.push(pz(gCi, BL, s * .1, .15, .1, 0, 0, 0, .055, .3, .05), pz(gBo, BL, s * .1, .02, .14, 0, 0, 0, .065, .045, .085), pz(gBo, CA, s * .17, .12, -.08, 0, 0, 0, .1, .09, .16), pz(gBo, BL, s * .18, .03, .04, 0, 0, 0, .06, .04, .1));
          ca.push(pz(gBo, CA, 0, 0, 0, 0, 0, 0, .19, .18, .19), pz(gBo, BL, 0, -.05, .15, 0, 0, 0, .1, .09, .14), pz(gBo, BL, 0, .07, .13, 0, 0, 0, .04, .14, .05), pz(gBo8, NE, 0, -.02, .29, 0, 0, 0, .045), pz(gBo8, NE, .08, .05, .15, 0, 0, 0, .032), pz(gBo8, NE, -.08, .05, .15, 0, 0, 0, .032));
          for (const s of [-1, 1]) ca.push(pz(gBo, OR, s * .18, -.06, 0, 0, 0, s * .16, .05, .19, .11));
          co.push(pz(gCi, CA, 0, .15, 0, 0, 0, 0, .03, .3, .045), pz(gBo, BL, 0, .32, 0, 0, 0, 0, .045, .07, .045));
        } else {
          const b = '#f3eee6', b2 = '#e6ded2', NE = '#22202a';
          cu.push(pz(gBo, b, 0, .36, -.03, 0, 0, 0, .26, .26, .31), pz(gBo, b, 0, .4, .14, 0, 0, 0, .2, .21, .17), pz(gBo, b2, 0, .3, .2, 0, 0, 0, .15, .17, .12));
          for (const s of [-1, 1]) cu.push(pz(gCi, b, s * .11, .12, .15, 0, 0, 0, .07, .24, .07), pz(gBo, b2, s * .11, .03, .18, 0, 0, 0, .085, .06, .1), pz(gBo, b, s * .15, .18, -.19, 0, 0, 0, .12, .15, .14), pz(gBo, b2, s * .15, .04, -.16, 0, 0, 0, .085, .06, .1), pz(gBo, b2, s * .2, .42, -.02, 0, 0, 0, .1, .12, .14));
          ca.push(pz(gBo, b, 0, 0, 0, 0, 0, 0, .23, .21, .22), pz(gBo, b, 0, .14, -.03, 0, 0, 0, .15, .11, .14), pz(gBo, b2, 0, -.07, .15, 0, 0, 0, .12, .085, .1), pz(gBo8, NE, 0, -.04, .25, 0, 0, 0, .048, .04, .04), pz(gBo8, NE, .09, .04, .18, 0, 0, 0, .042), pz(gBo8, NE, -.09, .04, .18, 0, 0, 0, .042), pz(gBo8, '#ff9db8', 0, -.13, .2, 0, 0, 0, .035, .02, .03));
          for (const s of [-1, 1]) ca.push(pz(gBo, b2, s * .2, -.05, -.02, 0, 0, s * .2, .085, .16, .1), pz(gCo, '#ff8fb1', s * .085, .2, -.02, 0, 0, s * PI / 2, .07, .1, .06));
          ca.push(pz(gBo8, '#ff6f9c', 0, .2, -.02, 0, 0, 0, .04));
          co.push(pz(gBo, b, 0, .05, -.04, 0, 0, 0, .11), pz(gBo, b2, 0, .13, -.08, 0, 0, 0, .085));
        }
        const cab = new T.Group(), cola = new T.Group(); g.add(suelta(funde(cu), mStd, 1)); cab.add(suelta(funde(ca), mStd, 1)); cola.add(suelta(funde(co), mStd));
        cab.position.set(0, tipo === 'frida' ? .66 : .72, .06); cola.position.set(0, .22, -.26); cola.rotation.x = -.6; g.add(cab, cola); g.scale.setScalar(1.15); esc.add(g); sombra(g, 0, 0, .02, .34);
        return { g, cab, cola, salta: 0, triste: 0, ry: 0 };
      }
      const PERRAS = [perra('frida'), perra('baileys')];
      const mSomC = mSom.clone(), mSomP = mSom.clone(); propios.push(mSomC, mSomP);
      const somC = sombra(esc, 0, MESA, ZM, .62, mSomC), somP = sombra(esc, PLU.x, PLU.y, PLU.z, .3, mSomP), somM = sombra(esc, 0, YE, ZM, .82), somPed = sombra(esc, PLU.x, YE, PLU.z, .55), somPila = sombra(esc, PILA.x, YE, PILA.z, 1.15);
      PERRAS[0].g.position.set(-1.45, YE, .25); PERRAS[0].ry = .5; PERRAS[1].g.position.set(1.45, YE, .25); PERRAS[1].ry = -.5;
      PERRAS.forEach(q => { q.g.rotation.y = q.ry; });

      /* ---------- pantallas propias ---------- */
      const el = MINI.el, tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
      const PER = P.filter(p => p.hum);
      let precioE = null, prVal = null, prQ = null, prCap = null, prM = [], pisE = null, buE = null, onE = null, rvE = null, bts = null, tecE = null, cuE = null, caE = null; const cards = [], puE = [], btns = [];
      let modoBts = tactil, buT = 0, rvVis = false, muestraUI = false;
      if (conDom) {
        P.forEach(p => { const c = el('div', 'su-j', null, X.dom); c.style.setProperty('--c', p.j.col); el('b', null, p.j.n, c); const ns = el('div', 'su-ns', null, c); el('i', 'su-ficha', null, ns); const f = el('span', null, String(p.fichas), ns); el('i', 'su-reg', null, ns); const r = el('span', null, '0', ns); c.hidden = true; cards.push({ c, f, r, vf: p.fichas, vr: 0 }); });
        P.forEach(p => { const e = el('div', 'su-pu', null, X.dom); e.style.setProperty('--c', p.j.col); puE.push(e); });
        precioE = el('div', 'su-pr su-cerrada', null, X.dom); prCap = el('span', 'su-cap', 'Caja 1 de ' + NC, precioE); prVal = el('b', 'su-val', null, precioE); el('i', 'su-ficha', null, prVal); const vs = el('span', null, '—', prVal); prVal.vs = vs;
        prQ = el('span', 'su-q', 'Pistas…', precioE); const mm = el('span', 'su-m', null, precioE); for (let i = 0; i < 3; i++) prM.push(el('i', null, null, mm)); precioE.hidden = true;
        pisE = el('div', 'su-pis', null, X.dom);
        buE = el('div', 'su-bu', null, X.dom); buE.hidden = true; onE = el('div', 'su-on', null, X.dom); onE.hidden = true;
        if (PER.length) {
          bts = el('div', 'su-bts', null, X.dom); bts.hidden = true;
          PER.forEach(p => {
            const b = el('button', 'su-bt su-off', null, bts); b.type = 'button'; b.style.setProperty('--c', p.j.col); b.setAttribute('aria-label', p.j.n + ': ¡Mío!');
            const t1 = el('span', null, '¡Mío!', b), t2 = el('small', null, PER.length > 1 ? p.j.n : 'Espera…', b);
            const toca = e => { e.preventDefault(); e.stopPropagation(); b.classList.add('su-ap'); setTimeout(() => b.classList.remove('su-ap'), 110); if (fase === 'puja') { if (!pujar(p)) V2.noPuede(p); } else if (fase === 'pistas' || fase === 'anuncio') V2.noPuede(p, true); };
            b.addEventListener('pointerdown', toca); b.addEventListener('touchstart', toca, { passive: false });
            btns[p.i] = { b, t1, t2, p, k: '' };
          });
          tecE = el('div', 'su-tec', null, X.dom); tecE.hidden = true;
          PER.forEach(p => { const tt = X.ent.textos(p.i), q = tt.esq[0]; if (!q) return; const e = el('div', 'su-te', null, tecE); e.style.setProperty('--c', p.j.col); el('i', null, null, e); el('kbd', null, q.acc, e); if (tt.esq[1]) el('kbd', null, tt.esq[1].acc, e); el('span', null, '¡Mío!', e); });
          if (!tactil) { const f = () => { modoBts = true; acomoda(); window.removeEventListener('touchstart', f, true); }; window.addEventListener('touchstart', f, true); quita.push(() => window.removeEventListener('touchstart', f, true)); }
        }
      }
      const V2 = { noPuede(p, temprano) { const bb = btns[p.i]; if (bb) { bb.b.classList.remove('su-no'); void bb.b.offsetWidth; bb.b.classList.add('su-no'); } son.tono(220, 180, .08, 'square', .03); if (temprano && conDom && (!buT || buT < .5)) habla('¡Espera! Primero las pistas', 1100); } };
      function pis(tipo, txt, c, sub) { if (!conDom) return; pisE._t = null; const e = el('div', 'su-pi', null, pisE); e.style.setProperty('--c', c); el('i', null, null, e).innerHTML = ICO[tipo]; const w = el('div', null, null, e); if (sub) { el('small', null, sub, w); w.appendChild(document.createElement('br')); } w.appendChild(document.createTextNode(txt)); }
      function habla(txt, ms = 1300, grita) { if (!conDom) return; buE.textContent = txt; buE.hidden = false; buE._t = null; buE.classList.toggle('su-grita', !!grita); buE.classList.remove('su-pop'); void buE.offsetWidth; buE.classList.add('su-pop'); buT = ms / 1000; PL.habla = Math.min(1.2, ms / 1000 * .7); if (voz && !X.demo) voz.loro(Math.min(7, 2 + txt.length / 5)); }
      function ono(txt, c) { if (!conDom) return; onE.textContent = txt; onE._t = null; onE.style.setProperty('--c', c); onE.hidden = false; onE.classList.remove('su-pop'); void onE.offsetWidth; onE.classList.add('su-pop'); onE.t = .95; }
      function cartel(txt, sub, ms = 1900) { if (!conDom) return; if (caE) caE.remove(); const e = caE = el('div', 'su-ca', null, X.dom); e.appendChild(document.createTextNode(txt)); if (sub) el('small', null, sub, e); setTimeout(() => { if (caE === e) { e.remove(); caE = null; } }, ms); }
      function ponCards() {
        if (!conDom) return; const tot = P.map(total), mx = Math.max(...tot), unico = tot.filter(v => v === mx).length === 1;
        P.forEach((p, i) => {
          const c = cards[i], rr2 = p.premios.reduce((a, b) => a + b.v, 0);
          if (c.vf !== p.fichas) { c.f.textContent = String(p.fichas); c.f.classList.remove('su-bum'); void c.f.offsetWidth; c.f.classList.add('su-bum'); c.f.classList.toggle('su-baja', p.fichas < c.vf); c.vf = p.fichas; }
          if (c.vr !== rr2) { c.r.textContent = String(rr2); c.r.classList.remove('su-bum'); void c.r.offsetWidth; c.r.classList.add('su-bum'); c.vr = rr2; }
          c.c.classList.toggle('su-corona', unico && tot[i] === mx && k > 0);
        });
      }
      function ponPrecio(pop) {
        if (!conDom || !R) return; precioE._t = null;
        prCap.textContent = R.fin ? '¡Última caja! Vale doble' : 'Caja ' + (R.k + 1) + ' de ' + NC; prCap.classList.toggle('su-x2', R.fin);
        const abierta = fase === 'puja' || fase === 'golpe';
        prVal.vs.textContent = R.precio ? String(R.precio) : abierta ? '1' : '—';
        if (R.lider >= 0) { prQ.textContent = P[R.lider].j.n; prQ.style.setProperty('--c', P[R.lider].j.col); }
        else { prQ.textContent = fase === 'puja' ? '¿Quién da 1?' : fase === 'golpe' ? 'Sin ofertas' : 'Pistas…'; prQ.style.removeProperty('--c'); }
        prM.forEach((m, i) => m.classList.toggle('su-on', fase === 'puja' && R.precio > 0 && i < R.una || (fase === 'golpe' && R.comp >= 0)));
        if (pop) { precioE.classList.remove('su-pop'); void precioE.offsetWidth; precioE.classList.add('su-pop'); }
      }
      function ponBotones() {
        if (!bts) return;
        for (const bb of btns) {
          if (!bb) continue; const p = bb.p, q = R ? sigP(R.precio) : 1; let kk, t2;
          if (fase !== 'puja') { kk = 'off'; t2 = fase === 'pistas' || fase === 'anuncio' ? 'Mira las pistas…' : PER.length > 1 ? p.j.n : ' '; }
          else if (R.lider === p.i) { kk = 'lid'; t2 = '¡Vas ganando!'; }
          else if (q > p.fichas) { kk = 'off'; t2 = 'Sin fichas'; }
          else { kk = 'on'; t2 = 'por ' + q + (q === 1 ? ' ficha' : ' fichas'); }
          const clave = kk + t2; if (bb.k === clave) continue; bb.k = clave;
          bb.b.classList.toggle('su-off', kk === 'off'); bb.b.classList.toggle('su-lid', kk === 'lid'); bb.t2.textContent = t2;
        }
      }

      /* ---------- sonido propio: la paraba, el público, el mazo y las cajas ---------- */
      const voz = (() => {
        if (son.mudo || X.demo) return null;
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        let ac; try { ac = new C(); } catch (e) { return null; }
        const despierta = () => { if (ac.state === 'suspended') ac.resume().catch(() => {}); }, evs = ['pointerdown', 'touchend', 'keydown', 'click'];
        evs.forEach(e => window.addEventListener(e, despierta, true)); despierta();
        const sal = ac.createGain(); sal.gain.value = .85; sal.connect(ac.destination);
        const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), dd = nb.getChannelData(0); for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1;
        const env = (g, a, at, vol, dur) => { g.gain.setValueAtTime(.0001, a); g.gain.linearRampToValueAtTime(vol, a + at); g.gain.exponentialRampToValueAtTime(.0005, a + dur); };
        function ru(t0, dur, tipo, f0, f1, q, vol, at = .01) { const a = ac.currentTime + t0, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f0, a); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), a + dur); env(g, a, at, vol, dur); s.connect(f); f.connect(g); g.connect(sal); s.start(a, Math.random()); s.stop(a + dur + .05); }
        function os(t0, dur, tipo, f0, f1, vol, at = .006) { const a = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, a); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), a + dur); env(g, a, at, vol, dur); o.connect(g); g.connect(sal); o.start(a); o.stop(a + dur + .05); }
        // una sílaba de voz: diente de sierra con dos filtros (como una vocal) que sube o baja
        function sil(t0, dur, f0, f1, fa, fb, vol) { const a = ac.currentTime + t0, o = ac.createOscillator(), b1 = ac.createBiquadFilter(), b2 = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, a); o.frequency.exponentialRampToValueAtTime(f1, a + dur); b1.type = b2.type = 'bandpass'; b1.frequency.value = fa; b2.frequency.value = fb; b1.Q.value = 6; b2.Q.value = 7; o.connect(b1); o.connect(b2); b1.connect(g); b2.connect(g); env(g, a, .012, vol, dur); g.connect(sal); o.start(a); o.stop(a + dur + .05); }
        const VOZ = { lucho: 230, santi: 215, yorka: 360, rubi: 390 };
        return {
          loro(nn) { for (let i = 0; i < nn; i++) { const f = 700 + Math.random() * 500; sil(i * .075, .07, f, f * (Math.random() < .5 ? 1.25 : .8), 1300 + Math.random() * 600, 2600, .05); } },
          golpeCaja(pe) { os(0, .3 + pe * .12, 'sine', [150, 100, 70][pe], [70, 50, 36][pe], .2 + pe * .1); ru(0, .18 + pe * .1, 'lowpass', 900, 120, .7, .1 + pe * .08); },
          resorte(pe) { const a = ac.currentTime, o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(), f = [520, 380, 260][pe]; o.type = 'triangle'; o.frequency.value = f; l.frequency.value = [16, 11, 7][pe]; lg.gain.value = f * .25; l.connect(lg); lg.connect(o.frequency); env(g, a, .01, .07, .5); o.connect(g); g.connect(sal); [o, l].forEach(x => { x.start(a); x.stop(a + .55); }); },
          sacude(tipo) {
            if (tipo === 'clin') for (let i = 0; i < 9; i++) os(Math.random() * .5, .22, 'sine', 2200 + Math.random() * 2600, 2100 + Math.random() * 2400, .05);
            else if (tipo === 'toc') for (let i = 0; i < 5; i++) { const tt = i * .11 + Math.random() * .03; os(tt, .07, 'triangle', 330 + Math.random() * 120, 260, .14); ru(tt, .04, 'bandpass', 1400, 900, 2, .06); }
            else if (tipo === 'fuf') for (let i = 0; i < 3; i++) ru(i * .17, .16, 'bandpass', 600, 380, .6, .09, .05);
            else if (tipo === 'coc') for (let i = 0; i < 3; i++) sil(i * .15, .1, 420, 300, 900, 1600, .14);
            else if (tipo === 'tlan') [330, 415, 494, 659].forEach((f, i) => { os(i * .07, .7, 'triangle', f, f, .08); os(i * .07, .5, 'sine', f * 2, f * 2, .03); });
            else for (let i = 0; i < 3; i++) os(.45 + i * .12, .05, 'sine', 4600, 4400, .03);
          },
          catalejo() { os(0, .25, 'sine', 600, 1500, .05); },
          brilla() { [1568, 2093, 2637, 3136].forEach((f, i) => os(i * .06, .4, 'sine', f, f, .05)); },
          risa() { for (let i = 0; i < 5; i++) sil(i * .1, .08, 760 - i * 30, 620 - i * 30, 1100, 2300, .09); },
          hmm() { sil(0, .45, 320, 280, 500, 1000, .08); },
          puja(who, q) { const f = VOZ[who] || 280; sil(0, .16, f * 1.1, f * 1.5, 750, 1700, .11); os(0, .1, 'triangle', 600 + q * 30, 900 + q * 35, .06); ru(0, .05, 'highpass', 2500, 2000, .7, .04); },
          tic(u) { os(0, .06, 'square', u > 1 ? 1100 : 880, u > 1 ? 1100 : 880, .04); ru(0, .04, 'bandpass', 2600, 2000, 3, .05); },
          mazo() { ru(0, .12, 'lowpass', 1200, 200, .8, .3); os(0, .22, 'sine', 140, 55, .32); os(0, .03, 'square', 2200, 1800, .03); },
          tapa() { ru(0, .12, 'highpass', 1500, 3500, .7, .1); os(0, .16, 'sine', 500, 1300, .09); },
          whoosh() { ru(0, .4, 'bandpass', 400, 2400, 1.2, .08, .15); },
          fanfarria() { [523, 659, 784, 1047].forEach((f, i) => { os(i * .1, i === 3 ? .6 : .14, 'square', f, f, .045); os(i * .1, i === 3 ? .6 : .14, 'triangle', f / 2, f / 2, .06); }); },
          bien() { [659, 784, 988].forEach((f, i) => os(i * .08, .2, 'triangle', f, f, .08)); },
          chillido() { for (let i = 0; i < 2; i++) { const a = ac.currentTime + i * .28, o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(); o.type = 'square'; o.frequency.setValueAtTime(900, a); o.frequency.exponentialRampToValueAtTime(1900, a + .22); l.frequency.value = 22; lg.gain.value = 120; l.connect(lg); lg.connect(o.frequency); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1600; f.Q.value = 2; env(g, a, .01, .08, .26); o.connect(f); f.connect(g); g.connect(sal); [o, l].forEach(x => { x.start(a); x.stop(a + .3); }); } },
          triste() { [392, 370, 349, 294].forEach((f, i) => { const a = ac.currentTime + i * .32, o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, a); if (i === 3) o.frequency.linearRampToValueAtTime(f * .94, a + .8); fl.type = 'lowpass'; fl.frequency.setValueAtTime(500, a); fl.frequency.linearRampToValueAtTime(1300, a + .12); fl.frequency.linearRampToValueAtTime(500, a + .28); env(g, a, .03, .07, i === 3 ? .9 : .3); o.connect(fl); fl.connect(g); g.connect(sal); o.start(a); o.stop(a + 1); }); },
          gente(modo) {
            if (modo === 'vitorea') { ru(0, 1.4, 'bandpass', 900, 1500, .6, .16, .15); for (let i = 0; i < 4; i++) os(.1 + Math.random() * .6, .3, 'sine', 1700 + Math.random() * 600, 2600 + Math.random() * 500, .03); for (let i = 0; i < 26; i++) ru(Math.random() * 1.2, .03, 'highpass', 1800, 1600, .7, .05, .002); }
            else if (modo === 'risa') { for (let v = 0; v < 3; v++) for (let i = 0; i < 6; i++) sil(v * .05 + i * .12, .09, 300 + v * 90 - i * 6, 260 + v * 80, 800 + v * 200, 1800, .045); }
            else if (modo === 'ooh') { for (let v = 0; v < 3; v++) sil(v * .04, .9, 170 + v * 45, 135 + v * 35, 380, 800, .06); }
            else if (modo === 'aplauso') { for (let i = 0; i < 34; i++) ru(Math.random() * 1, .03, 'highpass', 1700, 1500, .7, .05, .002); }
          },
          tambor(dur) { const a = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = 300; f.Q.value = .8; l.frequency.value = 18; lg.gain.value = .07; l.connect(lg); lg.connect(g.gain); g.gain.setValueAtTime(.0001, a); g.gain.linearRampToValueAtTime(.08, a + .2); g.gain.linearRampToValueAtTime(.16, a + dur); g.gain.linearRampToValueAtTime(.0001, a + dur + .05); s.connect(f); f.connect(g); g.connect(sal); s.start(a); l.start(a); s.stop(a + dur + .1); l.stop(a + dur + .1); },
          cierra() { evs.forEach(e => window.removeEventListener(e, despierta, true)); try { ac.close(); } catch (e) { /* ya estaba cerrado */ } }
        };
      })();

      /* ---------- cámara: encuadre que llena la pantalla según su forma ---------- */
      // usa el encuadre compartido (MINI.encuadre) y devuelve dónde va la cámara y a dónde mira
      function encuadra(pois, el2, yaw, fov, r, yM = 1) {
        const q = MINI.encuadre(cam, pois, { az: yaw, el: el2, W, H, fov, y: yM, margen: { izq: r.x0, der: W - r.x1, arr: r.y0, aba: H - r.y1 } }), ce = Math.cos(el2);
        return { x: q.x + Math.sin(yaw) * ce * q.d, y: q.y + Math.sin(el2) * q.d, z: q.z + Math.cos(yaw) * ce * q.d, lx: q.x, ly: q.y, lz: q.z, fov };
      }
      let sa = { arr: 8, aba: 8, izq: 6, der: 6 };
      let topBand = 0, cardH = 42;
      function zona(extra) {
        const r = { x0: sa.izq + 4, x1: W - sa.der - 4, y0: sa.arr + 4, y1: H - sa.aba - 4 }, sb = 0;
        cardH = H <= 520 ? 36 : 44;
        if (ver) { r.y0 = Math.max(r.y0, topBand + 8); } else if (H <= 520 && precioE) r.y0 = Math.max(r.y0, (precioE.offsetHeight || 92) * .7);
        if (bts && !bts.hidden) {
          if (ver || PER.length > 2 && false) r.y1 = Math.min(r.y1, botTop - 8);
          else { if (ladoI) r.x0 = Math.max(r.x0, ladoI + 10); if (ladoD) r.x1 = Math.min(r.x1, W - ladoD - 10); }
        } else if (tecE && !tecE.hidden) r.y1 = Math.min(r.y1, H - 52);
        r.y1 -= cardH + sb;
        if (extra === 'rev' && rvE) r.y0 = Math.max(r.y0, rvAbajo + 8);
        if (r.y1 - r.y0 < H * .3) r.y0 = r.y1 - H * .3;
        return r;
      }
      let botTop = 0, ladoI = 0, ladoD = 0, rvAbajo = 0;
      // dónde va cada botón: en vertical, en fila abajo; acostado, en las esquinas de abajo (o en columnas a los lados)
      function acomoda() {
        if (!conDom) return;
        if (bts) {
          bts.hidden = !(modoBts && muestraUI); if (tecE) tecE.hidden = modoBts || !muestraUI;
          const bs = btns.filter(Boolean), m = bs.length, sb = Math.max(12, sa.aba), chico = H <= 520;
          botTop = H; ladoI = ladoD = 0;
          if (ver) {
            const hh = m > 2 ? 74 : 84, gap = 10, ww = m === 1 ? Math.min(340, W * .86) : (W - 24 - gap * (m - 1)) / m;
            bs.forEach((bb, i) => { const s = bb.b.style; s.width = ww + 'px'; s.height = hh + 'px'; s.left = ((W - (ww * m + gap * (m - 1))) / 2 + i * (ww + gap)) + 'px'; s.top = (H - sb - 14 - hh) + 'px'; s.fontSize = m > 2 ? '23px' : ''; });
            botTop = H - sb - 14 - hh;
          } else {
            const hh = chico ? 68 : 82, ww = chico ? 158 : 196, gap = 10;
            bs.forEach((bb, i) => {
              const izq = m === 1 ? false : m === 2 ? i === 0 : i < Math.ceil(m / 2), fila = m <= 2 ? 0 : izq ? i : i - Math.ceil(m / 2), s = bb.b.style;
              s.width = ww + 'px'; s.height = hh + 'px'; s.fontSize = ''; s.top = (H - sb - hh - fila * (hh + gap)) + 'px'; const li = Math.max(16, sa.izq + 6), ld = Math.max(16, sa.der + 6); s.left = izq ? li + 'px' : (W - ld - ww) + 'px';
              if (izq) ladoI = li + ww; else ladoD = ld + ww;
            });
          }
        }
        if (precioE) {
          // en vertical, precio y pistas van arriba; acostado, junto a la caja
          if (ver) { const top = Math.max(12, sa.arr), hp = precioE.offsetHeight || 110; topBand = top + Math.max(hp, pisE.offsetHeight || 0, 104); } else topBand = 0;
        }
      }

      /* ---------- estado de la vista ---------- */
      const co = { x: 0, y: 6, z: 14, lx: 0, ly: 1.5, lz: 0, fov: 36 }, cm = Object.assign({}, co);
      let corte = true, base = null, baseT = 0, rev = null, revT = -1;
      const IT = { g: null, id: '', t: 0, x: 0, y: 0, z: 0, s: 1, vuela: null };
      const rayos = new T.Mesh(geo((() => { const pos = [], cc = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, b = a + TAU / 28; pos.push(0, 0, 0, Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0, Math.cos(b) * 1.6, Math.sin(b) * 1.6, 0); cc.push(1, .9, .55, 0, 0, 0, 0, 0, 0); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); return g; })()), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
      propios.push(rayos.material); rayos.visible = false; rayos.renderOrder = 5; esc.add(rayos);
      const halo = new T.Mesh(geo(parche(1, 1, 256, 160, 384, 288)), mBri); halo.visible = false; halo.renderOrder = 6; esc.add(halo);
      const tamCaja = () => R ? [.72, .95, 1.22][R.tam] : .95;
      const pesoS = () => R ? R.peso : 1;

      function intro() { corte = true; }
      function cajaNueva() {
        caja.visible = false; rom.visible = false; cajaN.visible = !R.fin; cajaD.visible = R.fin; tapas.forEach(tp => { tp.rotation.x = 0; });
        if (IT.g) { esc.remove(IT.g); IT.g = null; }
        IT.g = modelo(R.it.id); IT.id = R.it.id; IT.g.visible = false; esc.add(IT.g); IT.vuela = null;
        if (!R.fin) ponPila(NC - 2 - R.k); else ponPila(0);
        if (conDom) { pisE.textContent = ''; ponPrecio(); precioE.hidden = false; precioE.classList.add('su-cerrada'); if (rvE) { rvE.remove(); rvE = null; } }
        PL.ojo = 0; pCata.visible = false; ponCards();
        for (const o of PS) { o.mood = ''; }
        ponBotones();
        if (R.fin) { cartel('¡Última caja!', '¡Vale el doble!', 1900); habla('¡La caja dorada! ¡Todo vale doble!', 1700, true); if (voz) voz.tambor(1.6); publico('ooh', .7); if (voz) voz.gente('ooh'); }
        else if (R.k === 0) habla('¡Caja número uno!', 1000);
        else habla(['¡Otra caja!', '¡Siguiente caja!', '¡Y ahora esta!', '¡Miren esta!'][R.k % 4], 900);
      }
      function pista(q) {
        if (q === 'peso') { if (voz) voz.resorte(R.peso); pis('peso', PESO_N[R.peso], PESO_C[R.peso], 'Peso'); }
        else if (q === 'son') { if (voz) voz.sacude(R.son); ono(SON_N[R.son], SON_C[R.son]); pis('son', SON_N[R.son], '#3b82f6', 'Ruido'); }
        else {
          pis('esp', '«' + DICE_N[R.dice] + '»', '#7a52d6', 'Don Plumas');
          habla(R.dice === 'brilla' ? '¡Ooh! ¡Brilla!' : R.dice === 'risa' ? '¡Jajaja! ¡Jajaja!' : 'Mmm… normalita', 1200, R.dice !== 'normal');
          if (R.dice === 'brilla') { if (voz) voz.brilla(); ch.emite(.25, MESA + .9 * tamCaja(), ZM + .3, { n: 14, col: ['#ffe08a', '#ffffff', '#ffd23f'], vel: 1.4, arriba: 1.4, tam: .06, vida: .8, g: 2 }); }
          else if (R.dice === 'risa') { PL.risa = 1.1; if (voz) voz.risa(); } else if (voz) voz.hmm();
        }
        if (conDom) setTimeout(acomoda, 30);
      }
      function puja0() {
        if (conDom) { precioE.classList.remove('su-cerrada'); ponPrecio(true); }
        habla('¿Quién da 1 ficha?', 1300); ponBotones(); son.tono(520, 780, .1, 'triangle', .06);
      }
      function pujaV(p, q) {
        const o = PS[p.i]; o.tAlza = 0; o.salto = .25;
        if (conDom) { const e = puE[p.i]; e.textContent = '¡' + q + '!'; e._t = null; e.classList.remove('su-pop'); void e.offsetWidth; e.classList.add('su-pop'); }
        if (voz) voz.puja(p.j.who, q); else son.tono(600 + q * 25, 900 + q * 25, .08, 'triangle', .06);
        habla(q + (q === 1 ? ' ficha, ' : ' fichas, ') + p.j.n + '!', 900);
        if (conDom) buE.textContent = '¡' + buE.textContent;
        ponPrecio(true); ponBotones(); sac = Math.max(sac, .08);
        for (const o2 of PS) if (o2 !== o && P[PS.indexOf(o2)].hum === false) o2.cab = (Math.random() - .5) * .6;
        if (R.n >= 3) publico('ooh', .35);
      }
      function una(u) { habla(u === 1 ? '¡A la una…!' : '¡A las dos…!', 650, u === 2); ponPrecio(); if (voz) voz.tic(u); PL.mazo = u === 2 ? .35 : PL.mazo; }
      function nadie() { habla('¿Nadie? ¿Nadie da 1?', 1000); }
      function golpeV() {
        PL.mazo = 1; sac = .35; if (voz) voz.mazo(); else son.ruido(.12, 900, 200, .2, .8);
        if (R.comp >= 0) { const p = P[R.comp]; habla('¡Vendida a ' + p.j.n + ' por ' + R.precio + '!', 1300, true); PS[R.comp].tAlza = 0; }
        else { habla('¡Nadie! Bueno… ¡la abro igual!', 1300); if (voz) voz.gente('ooh'); }
        ponPrecio(); ponCards(); ponBotones();
        ch.emite(PLU.x - .2, PLU.y + .15, PLU.z + .2, { n: 10, col: ['#ffe08a', '#ffffff'], vel: 2.2, arriba: 1.6, tam: .06, vida: .4 });
      }
      function abreV() {
        if (voz) voz.whoosh();
        const v = R.v, comp = R.comp, ganga = comp >= 0 && v > R.precio, caro = comp >= 0 && v < R.precio, gran = R.it.v >= 12, broma = R.it.v === 0;
        setTimeout(() => { if (!V) return; if (voz) voz.tapa(); ch.emite(0, MESA + .9 * tamCaja(), ZM, { n: 16, col: ['#f3e3c8', '#d9c4a0', '#ffffff'], vel: 2.4, arriba: 2.2, tam: .12, vida: .6 }); }, 380);
        setTimeout(() => {
          if (!V) return;
          if (gran) { if (voz) voz.fanfarria(); ch.emite(0, MESA + 2, ZM, { n: 50, col: ['#ffc93d', '#ffffff', '#ffe08a', '#ec5f8f', '#3b82f6'], vel: 4, arriba: 4, tam: .1, vida: 1.6, g: 6, plano: true }); }
          else if (broma) { if (voz) { if (R.it.id === 'pollo') voz.chillido(); voz.triste(); } }
          else if (voz) voz.bien();
          if (R.it.id === 'calcetin') ch.emite(0, MESA + 1.4, ZM, { n: 14, col: ['#9be36a', '#c7f08a'], vel: .6, arriba: 1.2, tam: .09, vida: 1.4, g: -.5 });
          if (R.it.id === 'saltenas') ch.emite(0, MESA + 1.4, ZM, { n: 12, col: ['#ffffff', '#f3ede6'], vel: .3, arriba: 1.2, tam: .12, vida: 1.4, g: -.6 });
          // la gente
          if (comp >= 0) { if (broma) { publico('risa'); if (voz) voz.gente('risa'); } else if (gran || ganga) { publico('vitorea'); if (voz) voz.gente('vitorea'); } else { publico('aplauso', .6); if (voz) voz.gente('aplauso'); } }
          else { if (gran) { publico('ooh'); if (voz) voz.gente('ooh'); } else { publico('risa', .6); if (voz) voz.gente('risa'); } }
          PERRAS.forEach(q => { if (broma && comp >= 0) q.triste = 0; q.salta = gran || ganga ? 1.4 : 0; });
          // cada quien pone su cara
          P.forEach((p, i) => {
            const o = PS[i]; o.tMood = 0;
            if (i === comp) o.mood = broma ? 'llora' : ganga ? 'festeja' : caro ? 'enojo' : 'feliz';
            else if (comp >= 0) o.mood = broma ? 'risa' : gran || ganga ? 'envidia' : 'normal';
            else o.mood = gran ? 'wow' : 'risa';
          });
          if (conDom) {
            if (rvE) rvE.remove(); rvE = el('div', 'su-rv', null, X.dom); el('h3', null, R.it.n, rvE);
            const vv = el('div', 'su-vale', null, rvE); el('span', null, R.fin && v ? 'vale (x2)' : 'vale', vv); el('i', 'su-ficha', null, vv); el('b', null, String(v), vv);
            let txt, cc;
            if (comp < 0) { txt = gran ? '¡Nadie se la llevó!' : '¡Uf, nadie la compró!'; cc = '#6b7a8c'; }
            else { const pp = P[comp], dif = v - R.precio; txt = pp.j.n + (broma ? ': ¡una broma! ' : dif > 0 ? ': ¡ganga! ' : dif < 0 ? ': ¡qué caro! ' : ': justo ') + (dif > 0 ? '+' : dif < 0 ? '−' : '±') + Math.abs(dif); cc = dif > 0 ? '#2fbf6b' : dif < 0 ? '#e2501c' : '#8a776b'; }
            const ve2 = el('span', 'su-ver', txt, vv.parentNode); ve2.style.setProperty('--c', cc);
            requestAnimationFrame(() => { if (rvE) rvAbajo = rvE.getBoundingClientRect().bottom - X.dom.getBoundingClientRect().top; });
          }
          vistaRev();
        }, 450);
        IT.t = 0; rev = null; revT = -1;
      }
      // a quién mirar después de abrir: a quien compró (o a Don Plumas si nadie)
      function vistaRev() { revT = 1.15; }
      function llevaV() {
        if (rvE) { const e = rvE; e.style.transition = 'opacity .3s'; e.style.opacity = 0; setTimeout(() => e.remove(), 320); rvE = null; }
        const comp = R.comp; revT = -1; corte = true;
        if (comp >= 0 && IT.g) {
          const o = PS[comp], nq = o.premios.length, sl = [[-.2, -.12], [.2, -.12], [0, .16], [-.22, .2], [.22, .2], [0, -.02]][Math.min(nq, 5)];
          o.g.updateMatrixWorld(true); const dw = o.mesaG.localToWorld(new T.Vector3(sl[0], .64 + (nq > 5 ? .2 : 0), sl[1]));
          IT.vuela = { t: 0, x0: IT.g.position.x, y0: IT.g.position.y, z0: IT.g.position.z, x1: dw.x, y1: dw.y, z1: dw.z, s0: IT.g.scale.x, s1: .42 * o.mesaG.scale.x, o };
        } else if (IT.g) IT.vuela = { t: 0, x0: IT.g.position.x, y0: IT.g.position.y, z0: IT.g.position.z, x1: 0, y1: MESA + .2, z1: ZM, s0: IT.g.scale.x, s1: .01, o: null };
        if (voz) voz.whoosh();
      }
      function cuentaFinV(ord) {
        ponCards(); if (conDom) X.dom.classList.add('su-fin');
        if (!conDom) return; if (voz) voz.tambor(2.2);
        cuE = el('div', 'su-cu', null, X.dom); el('h3', null, '¡Cuenta final!', cuE);
        const filas = ord.map(i => { const p = P[i], f = el('div', 'su-fi', null, cuE); f.style.setProperty('--c', p.j.col); const bar = el('i', 'su-bar', null, f); el('b', null, p.j.n, f); const em = el('em', null, null, f); const st = el('strong', null, '0', f); return { p, f, bar, em, st, pz: p.premios.reduce((a, b) => a + b.v, 0) }; });
        const mx = Math.max(1, ...filas.map(q => q.pz + q.p.fichas));
        filas.forEach(q => { q.em.innerHTML = ''; el('i', 'su-reg', null, q.em); el('span', null, q.pz + ' en premios  +', q.em); el('i', 'su-ficha', null, q.em); el('span', null, q.p.fichas + (q.p.fichas === 1 ? ' ficha' : ' fichas'), q.em); });
        cuE.filas = filas; cuE.mx = mx; cuE.t = 0;
      }
      function remateV(ord) {
        if (cuE) { const e = cuE; e.style.transition = 'opacity .3s'; e.style.opacity = 0; setTimeout(() => e.remove(), 330); cuE = null; }
        const g = P[ord[0]]; cartel('¡' + g.j.n + ' gana!', null, 2400); habla('¡' + g.j.n + ' es la reina de la subasta!'.replace('la reina', FIG.DEF[g.j.who] && FIG.DEF[g.j.who].sexo === 'h' ? 'el rey' : 'la reina'), 2200, true);
        if (voz) { voz.fanfarria(); voz.gente('vitorea'); } publico('vitorea'); PERRAS.forEach(q => { q.salta = 2.5; });
        P.forEach((p, i) => { PS[i].mood = i === ord[0] ? 'festeja' : i === ord[ord.length - 1] && n > 2 ? 'llora' : 'aplaude'; PS[i].tMood = 0; });
        corte = true;
      }

      /* ---------- podio en el escenario ---------- */
      let pod = null;
      function podio(ord) {
        X.dom.classList.add('su-podio'); caja.visible = false; mesaM.visible = pedM.visible = cojM.visible = dorada.visible = somC.visible = somP.visible = somM.visible = somPed.visible = somPila.visible = false; ponPila(0); hazes.forEach(h => { h.visible = false; });
        PERRAS.forEach((q, kk) => { q.g.position.set(kk ? 3.25 : -3.25, YE, .1); q.ry = kk ? -.7 : .7; q.g.rotation.y = q.ry; }); rom.visible = false; if (IT.g) IT.g.visible = false; if (rvE) { rvE.remove(); rvE = null; }
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); pod.g.position.set(0, YE, ZM - .3);
        const xs = [[-.75, .75], [0, -1.55, 1.55], [-.8, -2.35, .8, 2.35]][ord.length - 2] || [0], hs = [1.05, .7, .42, .2];
        pod.ancho = Math.max(...xs.map(Math.abs)) + .8;
        ord.forEach((pi, kk) => {
          const o = PS[pi], x = xs[kk], h = hs[Math.min(kk, 3)], l = [pz(gRc, ['#ffc93d', '#dfe4ea', '#eda06a', '#d9c2ad'][kk], x, h / 2, 0, 0, 0, 0, 1.3, h, 1.1), pz(gRc, '#fff8ea', x, h + .02, 0, 0, 0, 0, 1.34, .05, 1.14)];
          const m = new T.Mesh(funde(l), mStd); m.castShadow = m.receiveShadow = true; pod.g.add(m);
          const pl = new T.Mesh(geo(parche(.5, .375, kk * 128, 416, kk * 128 + 128, 512)), mTex); pl.position.set(x, Math.max(h * .5, .2), .56); pod.g.add(pl);
          o.fig.removeFromParent(); o.fig.position.set(x, h, 0); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig); o.g.visible = false;
          sombra(pod.g, x, h + .03, 0, .34); sombra(pod.g, x, 0, .05, .85);
          pod.items.push({ o, kk, ult: kk === ord.length - 1 && ord.length > 2 });
        });
        PL.salto = 0; plu.position.set(0, YE + (ver ? 3.1 : 2.3), ZM - 1.3); plu.rotation.y = 0;
        if (voz) voz.fanfarria(); else son.notas([523, 659, 784, 1047], .13); corte = true;
      }

      /* ---------- cada cuadro ---------- */
      const ojo = (x, y, z) => MINI.aPantalla(x, y, z, cam, W, H);
      // las pantallas que siguen a la escena se mueven con la propiedad translate (no tocan el diseño de la página, y sus animaciones usan transform);
      // el tamaño se mide cada tanto, no en cada cuadro
      const tamDe = e => { if (e._t == null || tv - e._t > .4 || tv < e._t) { e._w = e.offsetWidth; e._h = e.offsetHeight; e._t = tv; } return e; };
      function pon(e, px, py) { if (e._px != null && Math.abs(e._px - px) < .5 && Math.abs(e._py - py) < .5) return; e._px = px; e._py = py; e.style.translate = px.toFixed(1) + 'px ' + py.toFixed(1) + 'px'; }
      function ancla(e, x, y, z, ax, ay, dx = 0, dy = 0) {
        const s = ojo(x, y, z); if (!s[2]) { if (e.style.visibility !== 'hidden') e.style.visibility = 'hidden'; return; } if (e.style.visibility) e.style.visibility = '';
        tamDe(e); const w = e._w, h = e._h; let px = s[0] - w * ax + dx, py = s[1] - h * ay + dy; px = clamp(px, 6, W - w - 6); py = clamp(py, 6, H - h - 6); pon(e, px, py); return [px, py, w, h];
      }
      function puntosBase() {
        const l = []; for (const o of PS) l.push([o.x - .6, 0, ZP + .45], [o.x - .62, 2.1, ZP], [o.x, 2.5, ZP], [o.x + o.mx + .45, .5, ZP + .3]);
        l.push([-.85, MESA, ZM], [.85, MESA, ZM], [0, MESA + 2.3, ZM], [0, 4.15, ZM], [PLU.x + .55, PLU.y + 1.95, PLU.z], [PLU.x - .5, YE, PLU.z], [PILA.x - .75, YE + 1.2, PILA.z]);
        return l;
      }
      function camara(dt) {
        if (fase === 'podio' && pod) {
          let r = zona(); const re = X.dom.querySelector('.mn-res'); if (re) { const b = re.getBoundingClientRect(), b0 = X.dom.getBoundingClientRect(); if (ver || b.left - b0.left < W * .45) r.y1 = Math.min(r.y1 + cardH, b.top - b0.top - 10); else r.x1 = Math.min(r.x1, b.left - b0.left - 14); r.y1 = Math.max(r.y1, r.y0 + 60); }
          const l = []; for (const it of pod.items) { const p = it.o.fig.position; l.push([p.x - .7, YE, ZM - .3], [p.x + .7, YE, ZM - .3], [p.x, YE + p.y + 2.2, ZM - .3]); } l.push([0, YE + 4.4, ZM - 1.3], [-3.6, YE, .3], [3.6, YE, .3]);
          Object.assign(cm, encuadra(l, ver ? .2 : .12, 0, 36, r, 1.2));
        } else if (fase === 'remate' || fase === 'abre' && revT >= 0 && IT.t >= revT && IT.t < 2.3 || (fase === 'cuentaFin' && false)) {
          const gi = fase === 'remate' ? orden[0] : R.comp, r = zona('rev');
          if (gi >= 0 && gi != null) { const o = PS[gi], sg = o.x >= 0 ? 1 : -1; Object.assign(cm, encuadra([[o.x - .75, .1, ZP], [o.x + o.mx + .5, .3, ZP], [o.x, 2.5, ZP], [o.x - .4, 2.3, ZP]], .14, PI - .45 * sg, 44, r, 1.2)); }
          else Object.assign(cm, encuadra([[PLU.x - .5, PLU.y, PLU.z], [PLU.x + .6, PLU.y + 2.1, PLU.z], [0, MESA, ZM]], .15, -.3, 40, r, 1.2));
        } else if (fase === 'abre' && IT.t < 1.15) {
          const s = tamCaja(); Object.assign(cm, encuadra([[-1.6, YE, ZM], [1.6, YE, ZM], [-1.2, MESA + s * BOX.h + 1.7, ZM], [1.2, MESA + s * BOX.h + 1.7, ZM]], .22, 0, 40, zona('rev'), MESA + .6));
        } else {
          baseT -= dt; if (!base || baseT <= 0) { base = encuadra(puntosBase(), ver ? .6 : .5, 0, ver ? 50 : 36, zona(), 1); baseT = .5; }
          Object.assign(cm, base);
          if (fase === 'intro' || fase === 'cuenta') { const a = fase === 'intro' ? .22 * Math.sin(tv * .3) : 0; const dx = cm.x - cm.lx, dz = cm.z - cm.lz, c = Math.cos(a), s = Math.sin(a); cm.x = cm.lx + dx * c + dz * s; cm.z = cm.lz - dx * s + dz * c; }
          if (fase === 'puja') { const k2 = clamp(R.tP / 6, 0, 1) * .035 + (R.una / 2) * .02; cm.fov *= 1 - k2; }
        }
        const kk = corte ? 1 : 1 - Math.exp(-dt * (fase === 'abre' ? 5 : 3)); corte = false;
        for (const c of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov']) co[c] += (cm[c] - co[c]) * kk;
        cam.fov = co.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
        cam.position.set(co.x, co.y, co.z); if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .25; cam.position.y += (Math.random() - .5) * sac * .25; }
        cam.lookAt(co.lx, co.ly, co.lz); cam.updateMatrixWorld();
      }
      let tBulb = 0, kBulb = 0;
      function cuadro(dt) {
        sac = Math.max(0, sac - dt * 2.5);
        const s = tamCaja(), pe = pesoS();
        // ---- la caja y la balanza ----
        if (R && fase !== 'podio') {
          let by = MESA, bx = 0, rz = 0, sq = 1, romY = 20, ag = -1.9, vis = true;
          const yCuelga = MESA + .8, romSobre = d2 => d2 + s * (BOX.h + .2) + .95;
          if (fase === 'anuncio') { vis = false; dorada.rotation.y += dt * 4; dorada.position.y = YE + .14 + Math.abs(Math.sin(tv * 7)) * .35; dorada.scale.setScalar(.6 + .1 * sm(tf / .4)); if (Math.random() < dt * 14) ch.emite(dorada.position.x + ra(-.4, .4), dorada.position.y + ra(.2, .7), dorada.position.z + ra(-.3, .3), { n: 1, col: ['#ffe08a', '#ffffff'], vel: .6, arriba: 1, tam: .05, vida: .5 }); }
          else if (R.fin && dorada.visible) dorada.visible = false;
          else if (fase === 'pistas') {
            const tt = tf, est = [.06, .17, .32][pe];
            if (tt < T_BAJA) { const u = sm(tt / T_BAJA); by = lerp(9, yCuelga, u); romY = romSobre(by) + est; ag = -1.9; }
            else if (tt < T_POSA - .22) { const tau = tt - T_BAJA, w = [15, 11, 8][pe], osc = Math.exp(-3.2 * tau) * Math.sin(w * tau); by = yCuelga - est * (1 + .9 * osc) * 1.2; romY = romSobre(yCuelga); ag = [-1.2, 0, 1.2][pe] + osc * .5; }
            else if (tt < T_POSA) { const u = sm((tt - (T_POSA - .22)) / .22); by = lerp(yCuelga - est * 1.2, MESA, u); romY = romSobre(lerp(yCuelga, MESA + est, u)); ag = [-1.2, 0, 1.2][pe]; }
            else { const u = (tt - T_POSA) / .5; romY = romSobre(MESA) + u * u * 9; ag = lerp([-1.2, 0, 1.2][pe], -1.9, clamp(u * 2, 0, 1)); const tau = tt - T_POSA; sq = 1 - Math.exp(-tau * 9) * Math.sin(tau * 30) * [.06, .1, .16][pe]; }
            // Don Plumas la sacude
            if (tt >= T_SAC && tt < T_SAC1) { const u = (tt - T_SAC) / (T_SAC1 - T_SAC), lev = [.85, .45, .1][pe], a = [.2, .13, .05][pe], up = sm(u / .2) * (1 - sm((u - .82) / .18)); by = MESA + lev * up; bx = Math.sin(tt * 38) * a * up; rz = Math.sin(tt * 31) * .22 * a * 4 * up; }
          } else if (fase === 'abre') {
            const tt = IT.t; if (tt < .4) { bx = Math.sin(tt * 60) * .03 * (tt / .4); rz = Math.sin(tt * 47) * .03; sq = 1 + .05 * Math.sin(tt * 50); }
            const ab = sm((tt - .36) / .12); tapas.forEach(tp => { tp.rotation.x = -ab * 2.1 - (tt > .48 ? Math.sin((tt - .48) * 14) * Math.exp(-(tt - .48) * 5) * .2 : 0); });
          } else if (fase === 'lleva' || fase === 'cuentaFin' || fase === 'remate') { const u = fase === 'lleva' ? tf / T_LLEVA : 1; sq = 1 - sm((u - .55) / .45); }
          caja.visible = vis && (fase !== 'intro' && fase !== 'cuenta') && sq > .01 && (fase !== 'pistas' || tf > 0);
          caja.position.set(bx, by, ZM); caja.rotation.set(0, .08, rz); caja.scale.set(s * (2 - sq) * (fase === 'lleva' ? sq : 1), s * sq, s * (2 - sq) * (fase === 'lleva' ? sq : 1));
          if (fase === 'lleva' && sq < .03) caja.visible = false;
          somC.visible = caja.visible; if (somC.visible) { const al = caja.position.y - MESA; somC.position.x = caja.position.x; somC.scale.set(1.3 * caja.scale.x * (1 + al * .25), 1, 1.2 * caja.scale.z * (1 + al * .25)); mSomC.opacity = .55 * clamp(1 - al / 3, .15, 1); }
          rom.visible = fase === 'pistas' && romY < 14; if (rom.visible) { rom.position.set(0, romY, ZM + .05); aguja.rotation.z = -ag; }
          if (fase === 'pistas' && tf - dt < T_POSA && tf >= T_POSA) { if (voz) voz.golpeCaja(pe); sac = Math.max(sac, [.1, .22, .45][pe]); ch.emite(0, MESA + .05, ZM, { n: 8 + pe * 8, col: ['#e8d6bd', '#cdb89a'], vel: 1.6 + pe, arriba: .8, tam: .1 + pe * .04, vida: .6 }); PERRAS.forEach(q => { q.salta = pe === 2 ? .5 : 0; }); }
          if (fase === 'pistas' && tf - dt < T_BAJA && tf >= T_BAJA) son.tono(300 - pe * 60, 200 - pe * 40, .12, 'sine', .07);
        }
        // ---- lo que sale de la caja ----
        if (IT.g && R) {
          const g = IT.g;
          if (fase === 'abre') {
            IT.t += dt; const tt = IT.t, u = sm((tt - .42) / .45), top = MESA + s * BOX.h;
            g.visible = tt > .42; g.position.set(0, lerp(top - .3, top + .45, u) + Math.sin(tt * 3) * .04, ZM + .05); g.rotation.set(0, tt * 1.6 + .4, 0); const sc = lerp(.4, 1.35, u) * (1 + .12 * Math.exp(-(tt - .87) * 8) * (tt > .87 ? 1 : 0)); g.scale.setScalar(sc);
            const vale = R.it.v >= 12; rayos.visible = halo.visible = vale && tt > .5;
            if (rayos.visible) { rayos.position.set(0, g.position.y + .35, ZM - .5); rayos.rotation.z = tt * .6; rayos.scale.setScalar(sm((tt - .5) / .4) * 1.3); rayos.quaternion.copy(cam.quaternion); rayos.rotateZ(tt * .6); halo.position.copy(rayos.position); halo.quaternion.copy(cam.quaternion); halo.scale.setScalar(2.6 * sm((tt - .5) / .3)); }
            if (R.it.id === 'polilla') { g.position.x = Math.sin(tt * 4) * .6 * u; g.position.y += u * .6 + Math.sin(tt * 13) * .05; g.rotation.y = Math.cos(tt * 4) * 1.2; g.children.forEach(m => { m.scale.x = .6 + .4 * Math.abs(Math.sin(tt * 30)); }); }
            if (R.it.id === 'gallina' && tt > 1.1) { g.position.x = (tt - 1.1) * 1.3; g.position.y = top + .3 + Math.abs(Math.sin(tt * 9)) * .3; g.rotation.y = PI / 2; }
          } else if (IT.vuela) {
            const q = IT.vuela; q.t += dt; const u = sm(q.t / (T_LLEVA * .9));
            g.position.set(lerp(q.x0, q.x1, u), lerp(q.y0, q.y1, u) + Math.sin(u * PI) * (q.o ? 1.6 : .2), lerp(q.z0, q.z1, u)); g.scale.setScalar(lerp(q.s0, q.s1, u)); g.rotation.y += dt * 4 * (1 - u);
            rayos.visible = halo.visible = false;
            if (q.t >= T_LLEVA * .9 && !q.ok) {
              q.ok = true;
              if (q.o) { q.o.premios.push(g); g.rotation.y = PI + ra(-.4, .4); q.o.mesaG.attach(g); ch.emite(q.x1, q.y1 + .1, q.z1, { n: 8, col: ['#ffe08a', '#ffffff'], vel: 1.4, arriba: 1.4, tam: .06, vida: .4 }); son.tono(900, 1300, .08, 'triangle', .05); IT.g = null; }
              else { esc.remove(g); IT.g = null; }
              ponCards();
            }
          } else if (fase !== 'cuentaFin' && fase !== 'remate') { rayos.visible = halo.visible = false; }
        }
        // ---- Don Plumas ----
        if (fase !== 'podio') {
          PL.habla = Math.max(0, PL.habla - dt); PL.mazo = Math.max(0, PL.mazo - dt * 2.4); PL.risa = Math.max(0, PL.risa - dt);
          let px = PLU.x, py = PLU.y, pzz = PLU.z, ry = -.55, lean = 0, aI = .25, aD = -.25, axI = 0, axD = 0, head = 0, hx = 0, bob = Math.abs(Math.sin(tv * 2.2)) * .03;
          const tt = tf;
          if (fase === 'pistas' && tt >= T_SAC - .05 && tt < T_ESP0 + .05) {
            const u = clamp((tt - T_SAC + .05) / (T_ESP0 - T_SAC + .1), 0, 1), ida = sm(u / .16), vuelta = sm((u - .84) / .16), arriba = MESA + s * (BOX.h + .1) + .1;
            const lev = [.85, .45, .1][pe], up = sm(((tt - T_SAC) / (T_SAC1 - T_SAC)) / .2) * (1 - sm(((tt - T_SAC) / (T_SAC1 - T_SAC) - .82) / .18));
            px = lerp(PLU.x, .1, ida * (1 - vuelta)); pzz = lerp(PLU.z, ZM - .15, ida * (1 - vuelta)); py = lerp(PLU.y, arriba + lev * up, ida * (1 - vuelta)) + Math.sin(u * PI) * .5 * (1 - (ida * (1 - vuelta)) * .7);
            ry = lerp(-.55, 0, ida * (1 - vuelta)); const fl = Math.sin(tv * (pe === 2 ? 40 : 30)) * (.9 + pe * .25); aI = 1.3 + fl; aD = -1.3 - fl; lean = .2;
            if (pe === 2 && up > .3 && Math.random() < dt * 12) ch.emite(px + .25, py + 1.3, pzz + .2, { n: 1, col: ['#7cc4ff', '#ffffff'], vel: .5, arriba: .6, tam: .05, vida: .5 });
          } else if (fase === 'pistas' && tt >= T_ESP0 && tt < T_PISTAS) { lean = .45 * sm((tt - T_ESP0) / .2); ry = -.9; pCata.visible = tt < T_PISTAS - .1; axI = -1.35; aI = .15; head = -.15; if (tt - dt < T_ESP0 + .05 && tt >= T_ESP0 + .05 && voz) voz.catalejo(); }
          else pCata.visible = false;
          if (PL.mazo > 0) { const m = PL.mazo; axD = m > .6 ? -2.4 * (1 - m) / .4 - .4 : -2.4 * m / .6 * 1.0; }
          if (PL.risa > 0) { hx = -.35; bob += Math.abs(Math.sin(tv * 22)) * .05; aI = .6; aD = -.6; }
          if (fase === 'cuentaFin' || fase === 'remate') { bob += Math.abs(Math.sin(tv * 7)) * .12; aI = 1.4 + Math.sin(tv * 14) * .4; aD = -aI; }
          plu.position.set(px, py + bob, pzz); plu.rotation.y = ry; pCu.rotation.x = lean;
          { const enPed = Math.hypot(px - PLU.x, pzz - PLU.z) < .45, enMesa = Math.hypot(px, pzz - ZM) < .8, piso = enPed ? PLU.y : enMesa ? (caja.visible ? MESA + tamCaja() * BOX.h : MESA) : YE; somP.position.set(px, piso + .012, pzz); mSomP.opacity = .55 * clamp(1 - (py - piso) / 2.5, .12, 1); somP.visible = true; }
          pAlaI.rotation.z = aI; pAlaD.rotation.z = aD; pAlaI.rotation.x = axI; pAlaD.rotation.x = axD;
          pCab.rotation.y = head + Math.sin(tv * 1.3) * .15; pCab.rotation.x = hx + (PL.habla > 0 ? Math.sin(tv * 9) * .05 : 0); pCab.rotation.z = Math.sin(tv * .9) * .06;
          pPico.rotation.x = PL.habla > 0 || PL.risa > 0 ? .35 * Math.abs(Math.sin(tv * 17)) : 0;
          if (PL.mazo > 0 && PL.mazo < .5 && !PL.golpeado) { PL.golpeado = true; } if (PL.mazo <= 0) PL.golpeado = false;
        } else {
          pCu.rotation.x = 0; plu.position.y = YE + 2.3 + Math.sin(tv * 2) * .15; pAlaI.rotation.z = 1.3 + Math.sin(tv * 16) * .8; pAlaD.rotation.z = -pAlaI.rotation.z; pPico.rotation.x = .3 * Math.abs(Math.sin(tv * 6));
        }
        // ---- postores ----
        P.forEach((p, i) => {
          const o = PS[i], F = o.F, A = o.A; o.tAlza += dt; o.tMood += dt; o.salto = Math.max(0, o.salto - dt);
          const lid = R && (fase === 'puja' || fase === 'golpe') && R.lider === i, alzar = lid || o.tAlza < .45;
          o.alza += ((alzar ? 1 : 0) - o.alza) * Math.min(1, dt * (alzar ? 16 : 6));
          let modo = false, g2 = 'feliz';
          if (fase === 'podio') { /* el podio se encarga */ }
          else if (o.mood && (fase === 'abre' || fase === 'lleva' || fase === 'remate' || fase === 'cuentaFin')) {
            const m = o.mood; modo = m === 'festeja' ? 'festeja' : m === 'llora' ? 'triste' : false; g2 = { festeja: 'risa', llora: 'triste', enojo: 'enojo', risa: 'risa', envidia: 'wow', wow: 'wow', normal: 'normal', feliz: 'feliz', aplaude: 'feliz' }[m] || 'feliz';
          } else if (fase === 'puja') g2 = lid ? 'risa' : R.lider >= 0 && o.tAlza < 3 ? 'enojo' : 'normal';
          else if (fase === 'pistas' && R && tf > T_ESPIA) g2 = R.dice === 'brilla' ? 'wow' : R.dice === 'risa' ? 'risa' : 'normal';
          if (fase !== 'podio') {
            o.fig.anim(tv + i * 1.3, modo);
            const sal = o.salto > 0 ? Math.sin(o.salto / .25 * PI) * .12 : 0; o.fig.position.y = .26 + sal;
            // como en un concurso de la tele: de tres cuartos hacia la cámara (se les ve la cara) con la cabeza vuelta al escenario; al pujar, de frente con la paleta arriba
            const sg = o.x >= 0 ? 1 : -1, vt = fase === 'puja' && o.tAlza < 1.15 ? 1 : 0; o.vue = (o.vue || 0) + (vt - (o.vue || 0)) * Math.min(1, dt * (vt ? 10 : 3.5));
            o.fig.rotation.y = lerp(PI + sg * 2.25, -sg * .3, sm(o.vue));
            if (!modo && A.length > 1) {
              const m = o.mood;
              if (m === 'risa' && (fase === 'abre' || fase === 'lleva')) { A[0].rotation.x = A[1].rotation.x = -.3; A[0].rotation.z = .9; A[1].rotation.z = -.9; o.fig.position.y += Math.abs(Math.sin(tv * 18)) * .03; }
              else if (m === 'aplaude') { A[0].rotation.x = A[1].rotation.x = -1.3; A[0].rotation.z = .2 + .3 * Math.abs(Math.sin(tv * 14)); A[1].rotation.z = -A[0].rotation.z; }
              else if ((m === 'enojo' || m === 'envidia') && (fase === 'abre' || fase === 'lleva')) { A[0].rotation.x = A[1].rotation.x = -2.3; A[0].rotation.z = .35; A[1].rotation.z = -.35; }
              else { A[0].rotation.x = lerp(-.55, -2.85, o.alza) + (o.alza > .5 ? Math.sin(tv * 10) * .05 : 0); A[0].rotation.z = lerp(.12, .25, o.alza); }
            }
            o.cab += (0 - o.cab) * Math.min(1, dt * 1.5);
            if (F.head && !modo) { const mira = Math.atan2(-o.x, ZP - ZM) * .9; F.head.rotation.y = (sg * .25 + o.cab) * (1 - o.vue); }
            gesto(o, g2);
          }
          for (let kq = 0; kq < o.premios.length; kq++) { const gq = o.premios[kq]; if (gq.userData.f == null) gq.userData.f = Math.random() * 6; }
        });
        // ---- el público ----
        PUB.t += dt;
        for (let i = 0; i < LL.length; i++) {
          const q = LL[i], tt = PUB.t - q.dl; let y = 0, rz = 0, rx = 0, sy = 1;
          const ola = Math.sin(tv * 1.6 + q.f) * .02;
          if (tt > 0 && tt < 2.4) {
            const f = PUB.f * Math.max(0, 1 - tt / 2.4);
            if (PUB.modo === 'vitorea') { y = Math.abs(Math.sin(tt * 9 + q.f)) * .35 * f; sy = 1 + .08 * Math.sin(tt * 18 + q.f) * f; }
            else if (PUB.modo === 'risa') { rz = Math.sin(tt * 26 + q.f) * .12 * f; rx = -.15 * f; }
            else if (PUB.modo === 'ooh') { rx = .25 * f; sy = 1 + .06 * f; }
            else if (PUB.modo === 'aplauso') { y = Math.abs(Math.sin(tt * 12 + q.f)) * .1 * f; }
          }
          d.position.set(q.x, q.y + y, q.z); d.rotation.set(rx + ola, q.ry, rz, 'YXZ'); d.scale.set(q.s, q.s * sy, q.s); d.updateMatrix(); llamas.setMatrixAt(i, d.matrix); llamasD.setMatrixAt(i, d.matrix);
        }
        llamas.instanceMatrix.needsUpdate = llamasD.instanceMatrix.needsUpdate = true;
        // ---- perritas ----
        PERRAS.forEach((q, kk) => { q.salta = Math.max(0, q.salta - dt); q.triste = Math.max(0, q.triste - dt); q.cola.rotation.z = Math.sin(tv * (q.triste > 0 ? 3 : 14) + kk) * (q.triste > 0 ? .15 : .6); q.g.position.y = YE + (q.salta > 0 ? Math.abs(Math.sin(q.salta * 9)) * .3 : 0); q.cab.rotation.x = q.triste > 0 ? .35 : -.1 + .08 * Math.sin(tv * 2 + kk); q.cab.rotation.y = Math.sin(tv * .7 + kk * 2) * .3; });
        // ---- focos de la marquesina ----
        tBulb -= dt; if (tBulb <= 0) { tBulb = fase === 'puja' ? .07 : .14; kBulb++; for (let i = 0; i < BULB.length; i++) bulbs.setColorAt(i, col.set((i + kBulb) % 3 === 0 ? '#fff6d0' : '#ffb347').multiplyScalar((i + kBulb) % 3 === 0 ? 1.4 : .75)); bulbs.instanceColor.needsUpdate = true; }
        hazes.forEach((h, kk) => { h.material.opacity = .22 + .04 * Math.sin(tv * 2 + kk); });
        // ---- confeti del final ----
        if (fase === 'remate' || fase === 'podio') { tConf -= dt; if (tConf <= 0) { tConf = .06; ch.emite((Math.random() - .5) * 9, 6.5, (fase === 'remate' ? ZP - 1 : ZM - 1) + (Math.random() - .5) * 3, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 1.2, arriba: 0, tam: .065, vida: 4, g: 4, plano: true }); } }
        if (fase === 'podio' && pod) {
          for (const it of pod.items) { const o = it.o; if (it.kk === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); } else if (it.ult) { o.fig.anim(tv + it.kk, 'triste'); gesto(o, 'triste'); } else { o.fig.anim(tv + it.kk, false); gesto(o, 'feliz'); if (o.A.length > 1) { o.A[0].rotation.x = o.A[1].rotation.x = -1.3; o.A[0].rotation.z = .2 + .3 * Math.abs(Math.sin(tv * 14 + it.kk)); o.A[1].rotation.z = -o.A[0].rotation.z; } } }
        }
        camara(dt);
        // ---- pantallas que siguen a la escena ----
        if (conDom) {
          const vivo = muestraUI && fase !== 'podio';
          // en el primer plano de quien compró, las tarjetas de los demás quedarían flotando sobre la escena: solo la suya
          const cerca = fase === 'remate' || fase === 'abre' && revT >= 0 && IT.t >= revT && IT.t < 2.3, foco = !cerca ? -1 : fase === 'remate' ? orden[0] : R ? R.comp : -1;
          P.forEach((p, i) => { const c = cards[i].c; if (!vivo || cerca && i !== foco) { if (!c.hidden) c.hidden = true; return; } if (c.hidden) c.hidden = false; ancla(c, PS[i].x + PS[i].mx * .35, 0, ZP + .55, .5, 0, 0, 4); const e = puE[i]; ancla(e, PS[i].x, 2.45, ZP, .5, 1); });
          if (buT > 0) { buT -= dt; if (buT <= 0) buE.hidden = true; }
          if (!buE.hidden) { const r = ancla(buE, plu.position.x, plu.position.y + 2.15 * plu.scale.y / 1.25, plu.position.z, .12, 1); if (r && r[0] + r[2] > W - 8) buE.classList.add('su-izq'); else buE.classList.remove('su-izq'); }
          if (onE.t > 0) { onE.t -= dt; if (onE.t <= 0) onE.hidden = true; else ancla(onE, 0, MESA + s * (BOX.h + .1) + .45 + (fase === 'pistas' && tf < T_SAC1 ? [.85, .45, .1][pe] : 0), ZM, .5, 1); }
          const vp = R && (fase === 'pistas' || fase === 'puja' || fase === 'golpe' || fase === 'anuncio') && muestraUI;
          if (precioE.hidden === vp) precioE.hidden = !vp; if (pisE.hidden === vp) pisE.hidden = !vp;
          if (vp) {
            if (ver) { tamDe(precioE); pon(precioE, W - precioE._w - Math.max(12, sa.der), Math.max(14, sa.arr + 4)); pon(pisE, Math.max(12, sa.izq), Math.max(12, sa.arr)); if (pisE.style.justifyItems !== 'start') pisE.style.justifyItems = 'start'; }
            else { if (H <= 520) { const q = ojo(0, MESA, ZM); tamDe(precioE); pon(precioE, clamp(q[0] - precioE._w / 2, 6, W - precioE._w - 6), Math.max(6, sa.arr)); } else ancla(precioE, .62 * s + .35, MESA + s * .5, ZM, 0, .5, 10, 0); ancla(pisE, -.62 * s - .35, MESA + s * .55, ZM, 1, .5, -10, 0); if (pisE.style.justifyItems !== 'end') pisE.style.justifyItems = 'end'; }
          }
          if (cuE) { cuE.t += dt; const u = sm((cuE.t - .3) / 1.6); cuE.filas.forEach((q, kk) => { const v = Math.round((q.pz + q.p.fichas) * u); if (q.st.textContent !== String(v)) q.st.textContent = String(v); q.bar.style.width = (100 * v / cuE.mx).toFixed(1) + '%'; if (kk === 0 && u >= 1 && !q.f.classList.contains('su-1')) { q.f.classList.add('su-1'); if (voz) voz.fanfarria(); } }); }
          ponBotones();
        }
        ch.tick(dt);
      }

      camara(0); corte = true;
      try { X.renderer.compile(esc, cam); } catch (e) { /* sin compilar antes */ }
      return {
        cuadro, podio, intro,
        tam(w, h) { W = w; H = h; ver = w / h < 1; if (fase !== 'podio') dispone(ver); if (conDom) sa = MINI.margenes(X.dom, { hud: '.su-nada' }); X.dom.classList.toggle('su-ver', ver); cam.aspect = w / h; cam.updateProjectionMatrix(); acomoda(); base = null; corte = true; },
        muestra() { muestraUI = true; acomoda(); ponCards(); base = null; },
        retocaIntro() {
          if (!conDom) return; const cj = X.dom.querySelector('.mn-caja'); if (!cj) return;
          cj.querySelectorAll('.mn-ctrl').forEach((f, i) => {
            const p = P[i]; if (!p) return; const mq = f.querySelector('.mn-maq'); if (mq) { const pe = PERS[p.pers]; mq.textContent = 'Máquina · ' + (FIG.DEF[p.j.who] && FIG.DEF[p.j.who].sexo === 'm' ? pe.m : pe.h); }
            const fs = f.querySelectorAll('.mn-fila'); if (fs[0]) fs[0].remove(); f.querySelectorAll('.mn-que').forEach(e => { e.textContent = 'pujar'; });
            const no = f.querySelector('.mn-nota'); if (no) { if (f.classList.contains('mn-tac')) no.textContent = 'Con el dedo: toca tu botón «¡Mío!»'; else no.textContent = no.textContent.replace('palanca y botón A', 'botón A').replace(' · o con el dedo: arrastra y toca el botón', '').replace('o con el dedo: arrastra y toca el botón', ''); }
          });
        },
        caja: cajaNueva, pista, puja0, puja: pujaV, una, nadie, golpe: golpeV, abre: abreV, lleva: llevaV, cuentaFin: cuentaFinV, remate: remateV,
        pistas0() { if (conDom) habla('¡Veamos qué tiene!', 800); },
        noPuede: V2.noPuede,
        cierra() {
          ch.cierra(); esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc); propios.forEach(x => x.dispose()); tmp.forEach(g => g.dispose()); quita.forEach(f => f()); if (voz) voz.cierra();
          if (conDom) { X.dom.classList.remove('su-raiz', 'su-podio', 'su-ver', 'su-fin'); estilo(-1); }
        }
      };
    }

    if (pr || X.demo) nuevaCaja();
    if (!pr) {
      V = vista();
      if (X.demo) V.caja();
      else {
        V.intro();
        X.ui.intro({ titulo: 'Subasta Relámpago', regla: 'Don Plumas remata cajas misteriosas. Toca «¡Mío!» para ofrecer el precio que sigue; si nadie ofrece más… ¡vendida! Gana quien junte más: premios + fichas que te sobren.', accion: '¡Mío!', pista: 'Tienes 20 fichas. Pistas: el peso en la balanza, el ruido al sacudirla y lo que ve Don Plumas por la rendija (a veces exagera). ¡La última caja vale doble!', espera: 4200 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestra(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); nuevaCaja(); });
        V.retocaIntro();
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, CAT, NIV, cajas, get R() { return R; }, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get k() { return k; },
        total, pujar(i) { return pujar(P[i]); },
        // pone a una persona en piloto (para probar): juega como la "persona atenta"
        piloto(i, si = true) { const p = P[i]; if (!p) return false; p.hum = !si && p.j.humano; if (si) { p.niv = 3; p.ia = p.ia || { ve: { peso: 1, son: 1, esp: 1 }, max: 0, farol: 0, ver: -1, cu: -1 }; p.ia.ve = { peso: true, son: true, esp: true }; if (fase === 'puja') p.ia.max = tope(p); } return !p.hum; }
      }
    };
  }
})();
