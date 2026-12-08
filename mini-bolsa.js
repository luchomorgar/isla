'use strict';
/* Minijuego "Compra Barato, Vende Caro".
   Un piso de bolsa de juguete. Cada quien está detrás de su escritorio con un botón gigante y, al fondo, una pantalla enorme
   muestra la gráfica del precio en vivo (velas), la cinta de cotizaciones y las noticias.
   Todos empiezan con 100 monedas. Un solo botón: si estás fuera, compras con todo; si estás dentro, vendes todo
   (cada operación cuesta 1 moneda y hay que esperar un instante entre una y otra).
   El precio se mueve con rachas, ruido y noticias que salen un momento antes de moverlo; a veces es un rumor (puede ser falso)
   y a veces hay un desplome relámpago. Son 3 sesiones de 15 segundos con productos distintos; al cerrar cada una se vende lo que quede.
   Gana quien termine con más monedas; si empatan, quien hizo la mejor operación. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp } = MINI;
  const NS = 3, DS = 15, ENTRE = 2.8, PASO = 1 / 60, VELA = .5, NVE = Math.round(DS / VELA), NH = Math.ceil(DS / PASO) + 16;
  const AVISO = 1.5, ESPERA = .7, COMI = 1, INI = 100;     // la noticia sale AVISO segundos antes de mover el precio; espera y comisión de cada operación
  const TR = .075, SIG = .17, KR = 3.2, REV = .025;          // fuerza de las rachas, ruido, qué tan pronto se calma el ruido y regreso suave al precio de apertura
  const ACT = {
    plata: { n: 'PLATA', p0: 24 },
    tacos: { n: 'TACOS', p0: 12 },
    coquita: { n: 'COQUITA', p0: 8 },
    charque: { n: 'CHARQUE', p0: 30 },
    tiramisu: { n: 'TIRAMISÚ', p0: 45 }
  };
  // Noticias: [texto, hacia dónde mueve el precio]. Las de "todos" sirven para cualquier producto.
  const NOT = {
    plata: [['¡Encuentran una veta nueva en la mina!', 1], ['Las joyerías quieren más plata', 1], ['Piden plata para las medallas del campeonato', 1], ['Se inundó un túnel de la mina', -1], ['La plata pasó de moda', -1], ['Sobra plata en las bodegas', -1]],
    tacos: [['Martes de tacos: ¡filas enormes!', 1], ['Un crítico dice que son los mejores', 1], ['Llegó un bus lleno de turistas con hambre', 1], ['Se acabaron las tortillas', -1], ['El limón está carísimo', -1], ['Abrieron una pizzería enfrente', -1]],
    coquita: [['¡Hace un calor tremendo!', 1], ['Hay partido: todos quieren coquita', 1], ['Salen botellas de edición especial', 1], ['Empezó a granizar', -1], ['Se quedaron sin tapitas', -1], ['El doctor dice: menos azúcar', -1]],
    charque: [['Feria de comida en la plaza', 1], ['El charque ganó un premio', 1], ['Todos quieren charque para el viaje', 1], ['Frida se comió el charque de la tienda', -1], ['Hoy todos están a dieta', -1], ['Llueve y nadie sale a comer', -1]],
    tiramisu: [['Yorka pidió tiramisú para toda la oficina', 1], ['Baileys aprobó el tiramisú', 1], ['Hoy es el día de los postres', 1], ['Se acabó el café', -1], ['Se cortó la luz en la pastelería', -1], ['El queso subió de precio', -1]],
    todos: [['¡Llegó la quincena!', 1], ['Seminario de Lucho y Yorka: ¡todos a invertir!', 1], ['¡Llegó el aguinaldo!', 1], ['Feriado largo: todos salen a pasear', 1], ['Se cayó el internet en la oficina', -1], ['Paro de trufis: nadie llega a comprar', -1], ['Fin de mes: a nadie le queda plata', -1], ['Llueve a cántaros: nadie sale de su casa', -1]]
  };
  const RUM = {
    plata: [['¿Hay un tesoro escondido en el cerro?', 1], ['¿Encontraron plata falsa?', -1]],
    tacos: [['¿La salsa pica demasiado?', -1], ['¿Un famoso viene a comer tacos?', 1]],
    coquita: [['¿Van a cambiar la receta?', -1], ['¿Sale una coquita de sabor nuevo?', 1]],
    charque: [['¿Van a vender charque en otros países?', 1], ['¿El charque viene muy salado?', -1]],
    tiramisu: [['¿Descubren que no engorda?', 1], ['¿El chef se fue de vacaciones?', -1]],
    todos: [['¿Lo va a comprar un millonario?', 1], ['¿Cierran por remodelación?', -1], ['¿Se viene un feriado?', 1]]
  };
  const LUCHO = ['Lucho dice que es buen momento', 1], YORKA = NOT.tiramisu[0];
  /* Máquinas: fácil, normal y difícil. cada = cada cuánto deciden; lee = cuánto tardan en leer una noticia [media, ±]; ignora = a veces ni la leen;
     mal = la entienden al revés; rumor = cuántas veces le creen a un rumor; crash = ganas de vender en pánico en un desplome;
     fomo = compran cuando ya subió y venden en pánico; tf, tl, um = siguen la tendencia (promedios corto y largo y cuánto deben separarse);
     stop = venden si pierden tanto; tp = venden si se cae tanto desde lo más alto; dip = ganas de comprar después de un desplome;
     loco = a veces aprietan sin razón; tarde = ya no compran tan cerca del cierre; motor = lo que tarda el dedo [mínimo, extra]. */
  const NIV = [
    { cada: .5, lee: [2.5, .8], ignora: .42, mal: .24, rumor: 1, crash: .9, fomo: 1, tf: 0, tl: 0, um: 0, stop: 0, tp: 0, dip: 0, loco: .03, tarde: 0, motor: [.22, .4] },
    { cada: .32, lee: [1.7, .45], ignora: .14, mal: .1, rumor: .85, crash: .5, fomo: 0, tf: .9, tl: 2.8, um: .03, stop: .13, tp: 0, dip: .25, loco: .012, tarde: .6, motor: [.12, .25] },
    { cada: .25, lee: [1.3, .4], ignora: .12, mal: .1, rumor: .7, crash: .35, fomo: 0, tf: .9, tl: 2.8, um: .03, stop: .11, tp: 0, dip: .25, loco: .012, tarde: .9, motor: [.09, .16] }
  ];
  const suave = u => u * u * (3 - 2 * u);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());
  const baraja = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)), q = a[i]; a[i] = a[k]; a[k] = q; } return a; };

  const SVG = {
    moneda: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#ffc93d" stroke="#b77700" stroke-width="3"/><circle cx="20" cy="20" r="9.5" fill="none" stroke="#fff3b0" stroke-width="2.6"/></svg>',
    corona: '<svg viewBox="0 0 26 20"><path d="M3 17L1.6 5.5l6.4 4.6L13 2l5 8.1 6.4-4.6L23 17z" fill="#ffc93d" stroke="#b77700" stroke-width="2" stroke-linejoin="round"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 9.3v4.2l2.8 1.8M9.4 2.6h5.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sube: '<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="8" fill="#1d2a44"/><path d="M9 29l8-8 5 4 9-11" fill="none" stroke="#2ee08a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 13h8v8" fill="none" stroke="#2ee08a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    baja: '<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="8" fill="#1d2a44"/><path d="M9 12l8 8 5-4 9 11" fill="none" stroke="#ff4f63" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 28h8v-8" fill="none" stroke="#ff4f63" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    noticia: '<svg viewBox="0 0 40 40"><rect x="5" y="8" width="26" height="25" rx="4" fill="#fffaf2" stroke="#43342c" stroke-width="2.6"/><path d="M31 15h4v14a4 4 0 0 1-4 4" fill="#fffaf2" stroke="#43342c" stroke-width="2.6" stroke-linejoin="round"/><rect x="9" y="12.5" width="18" height="5" rx="1.5" fill="#e2412f"/><path d="M9 22h18M9 27h12" stroke="#8a776b" stroke-width="2.6" stroke-linecap="round"/></svg>',
    rumor: '<svg viewBox="0 0 40 40"><path d="M20 5c8.8 0 15 5.4 15 12.5S28.8 30 20 30c-1.5 0-3-.2-4.4-.5L8 34l1.6-7C6.8 24.8 5 21.4 5 17.5 5 10.4 11.2 5 20 5z" fill="#ffb21e" stroke="#9a6300" stroke-width="2.6" stroke-linejoin="round"/><path d="M16.2 13.6c.5-2.4 2.3-3.6 4.3-3.6 2.4 0 4.2 1.5 4.2 3.7 0 3.2-4.2 3-4.2 6.2" fill="none" stroke="#43342c" stroke-width="2.8" stroke-linecap="round"/><circle cx="20.5" cy="24.2" r="1.9" fill="#43342c"/></svg>'
  };
  const CSS = `
.bo-reloj { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 12px; background: #2b3445; color: #fff; border-radius: 99px; padding: 7px 18px 8px 14px; box-shadow: 0 3px 0 #161c27, 0 8px 18px rgba(20, 25, 40, .3); font: 600 28px/1 Fredoka, Nunito, sans-serif; white-space: nowrap; animation: bo-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.bo-ses { display: flex; gap: 5px; }
.bo-ses i { display: block; width: 11px; height: 11px; border-radius: 50%; background: rgba(255, 255, 255, .22); transition: background .3s, box-shadow .3s; }
.bo-ses i.bo-ya { background: rgba(255, 255, 255, .8); }
.bo-ses i.bo-on { background: #ffc93d; box-shadow: 0 0 0 3px rgba(255, 201, 61, .3); }
.bo-act { font-size: 19px; letter-spacing: .07em; color: #ffd98a; }
.bo-seg { display: flex; align-items: center; justify-content: flex-end; gap: 5px; min-width: 2.2em; font-variant-numeric: tabular-nums; }
.bo-seg svg { display: block; width: 22px; height: 22px; }
.bo-reloj.bo-ult { background: linear-gradient(#ff7a5c, #e2412f); box-shadow: 0 3px 0 #a02416, 0 8px 22px rgba(226, 65, 47, .5); animation: bo-late .34s ease-in-out infinite; }
.bo-reloj.bo-ult .bo-act { color: #fff; }
.bo-nw { position: absolute; left: 50%; top: 0; width: 0; height: 0; }
.bo-noti { position: absolute; left: 0; top: 0; display: flex; align-items: stretch; max-width: calc(100vw - 24px); border-radius: 14px; overflow: hidden; transform: translate(-50%, -50%); box-shadow: 0 4px 0 rgba(20, 25, 40, .35), 0 12px 28px rgba(20, 25, 40, .35); }
.bo-noti .bo-tag { flex: none; display: flex; align-items: center; background: #e2412f; color: #fff; padding: 0 14px; font: 600 15px/1 Fredoka, Nunito, sans-serif; letter-spacing: .1em; text-transform: uppercase; }
.bo-noti .bo-txt { background: #fffaf2; color: #2b2220; padding: 9px 20px 11px; font: 600 27px/1.1 Fredoka, Nunito, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bo-noti.bo-rum .bo-tag { background: #ffb21e; color: #3b2a00; }
.bo-noti.bo-rum .bo-txt { background: #fff5d9; }
.bo-noti.bo-conf .bo-tag { background: #1fae64; }
.bo-noti.bo-falso .bo-tag { background: #8a5cd6; }
.bo-noti.bo-crash .bo-txt { background: #ffe1dc; color: #a3201a; }
.bo-noti.bo-entra { animation: bo-noti .5s cubic-bezier(.2, 1.3, .4, 1) both; }
.bo-noti.bo-sale { animation: bo-notiSale .35s ease-in both; }
.bo-precio { position: absolute; left: 0; top: 0; padding: 5px 11px 6px; border-radius: 10px; font: 600 21px/1 Fredoka, Nunito, sans-serif; color: #fff; background: #1fae64; box-shadow: 0 3px 0 rgba(0, 0, 0, .25); white-space: nowrap; font-variant-numeric: tabular-nums; will-change: transform; }
.bo-precio::before { content: ''; position: absolute; left: -7px; top: 50%; margin-top: -7px; border: 7px solid transparent; border-left: 0; border-right-color: #1fae64; }
.bo-precio.bo-rojo { background: #e8414f; }
.bo-precio.bo-rojo::before { border-right-color: #e8414f; }
.bo-placa { position: absolute; left: 0; top: 0; display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 8px; row-gap: 1px; min-width: 152px; padding: 6px 12px 9px 7px; background: #fffaf3; color: #43342c; border-radius: 17px; border: 3px solid var(--c); box-shadow: 0 4px 0 rgba(40, 25, 10, .22), 0 9px 18px rgba(40, 25, 10, .2); transition: background .2s, color .2s, box-shadow .25s; will-change: transform; pointer-events: none; }
.bo-placa.bo-hum { pointer-events: auto; cursor: pointer; }
.bo-pos { grid-row: 1 / 3; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--c); color: #fff; font: 600 16px/1 Fredoka, Nunito, sans-serif; transition: background .2s, color .2s; }
.bo-l1 { display: flex; align-items: center; gap: 6px; font: 600 16px/1.1 Fredoka, Nunito, sans-serif; white-space: nowrap; }
.bo-est { margin-left: auto; font: 600 11.5px/1 Fredoka, Nunito, sans-serif; letter-spacing: .08em; padding: 3px 7px; border-radius: 99px; background: #ece3d8; color: #8a776b; }
.bo-l2 { display: flex; align-items: center; gap: 5px; white-space: nowrap; }
.bo-l2 svg { display: block; width: 20px; height: 20px; flex: none; }
.bo-val { font: 600 26px/1 Fredoka, Nunito, sans-serif; font-variant-numeric: tabular-nums; min-width: 1.6em; }
.bo-gp { margin-left: 2px; font: 600 15px/1 Fredoka, Nunito, sans-serif; padding: 3px 7px 4px; border-radius: 99px; background: #fff; font-variant-numeric: tabular-nums; }
.bo-gp:empty { display: none; }
.bo-gp.bo-sube { color: #12924f; } .bo-gp.bo-baja { color: #d8342a; }
.bo-tecla { grid-column: 1 / 3; display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 4px; font: 600 13px/1 Fredoka, Nunito, sans-serif; color: #8a776b; }
.bo-tecla kbd { font: 600 12px/1 Fredoka, Nunito, sans-serif; padding: 3px 7px 4px; border-radius: 7px; background: #fff; border: 1.5px solid #e2cfbf; box-shadow: 0 2px 0 #e2cfbf; color: #43342c; }
.bo-tecla b { font-weight: 600; color: #12924f; text-transform: uppercase; letter-spacing: .05em; }
.bo-placa.bo-in .bo-tecla b { color: #fff; }
.bo-placa.bo-in .bo-tecla { color: rgba(255, 255, 255, .85); }
.bo-placa.bo-in { background: var(--c); color: #fff; }
.bo-placa.bo-in .bo-pos { background: #fff; color: var(--c); }
.bo-placa.bo-in .bo-est { background: #fff; color: var(--c); }
.bo-cd { position: absolute; left: 14px; right: 14px; bottom: 3px; height: 3px; border-radius: 3px; overflow: hidden; background: rgba(0, 0, 0, .1); }
.bo-cd i { display: block; height: 100%; background: var(--c); transform-origin: left; }
.bo-placa.bo-in .bo-cd i { background: #fff; }
.bo-cor { position: absolute; left: -9px; top: -17px; width: 29px; height: 22px; transform: rotate(-18deg) scale(0); transition: transform .28s cubic-bezier(.2, 1.7, .4, 1); }
.bo-cor svg { display: block; width: 100%; height: 100%; filter: drop-shadow(0 2px 0 rgba(120, 70, 0, .35)); }
.bo-placa.bo-lider .bo-cor { transform: rotate(-18deg) scale(1); }
.bo-placa.bo-gana { animation: bo-gana .5s cubic-bezier(.2, 1.6, .4, 1); }
.bo-placa.bo-pierde { animation: bo-tiembla .45s; }
.bo-placa.bo-no { animation: bo-no .3s; }
.bo-flo { position: absolute; left: 0; top: 0; pointer-events: none; }
.bo-flo span { display: block; transform: translate(-50%, -50%); font: 600 34px/1 Fredoka, Nunito, sans-serif; color: #ffd84a; -webkit-text-stroke: 8px #3b2414; paint-order: stroke fill; white-space: nowrap; opacity: 0; }
.bo-flo.bo-va span { animation: bo-flo 1.25s cubic-bezier(.2, 1.3, .4, 1) both; }
.bo-flo.bo-chico span { font-size: 24px; -webkit-text-stroke-width: 7px; }
.bo-cartel { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); text-align: center; font: 600 clamp(50px, 13vh, 118px)/1 Fredoka, Nunito, sans-serif; color: #ffd23f; -webkit-text-stroke: 10px #2b2220; paint-order: stroke fill; text-shadow: 0 9px 0 rgba(43, 34, 32, .3); white-space: nowrap; animation: bo-cartel 1.9s cubic-bezier(.2, 1.4, .4, 1) both; pointer-events: none; }
.bo-cartel small { display: block; font-size: .42em; margin-bottom: .12em; color: #fff; -webkit-text-stroke-width: 7px; letter-spacing: .04em; }
.bo-cartel.bo-verde { color: #3be08a; } .bo-cartel.bo-rojo { color: #ff6a55; } .bo-cartel.bo-blanco { color: #fff; }
.bo-velo { position: absolute; inset: 0; opacity: 0; pointer-events: none; }
.bo-velo.bo-verde { box-shadow: inset 0 0 120px 30px rgba(46, 224, 138, .55); animation: bo-velo 1.1s ease-out both; }
.bo-velo.bo-rojo { box-shadow: inset 0 0 120px 30px rgba(255, 79, 99, .6); animation: bo-velo 1.1s ease-out both; }
.bo-ley { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 620px; }
.bo-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px; box-shadow: 0 3px 0 var(--borde); }
.bo-ley svg { display: block; width: 42px; height: 42px; }
.bo-ley b { font-size: 15.5px; line-height: 1.15; }
.bo-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.bo-raiz .mn-emb[data-t] i { display: none; }
.bo-raiz .mn-emb[data-t]::after { content: attr(data-t); position: absolute; inset: 0; display: grid; place-items: center; font: 600 15px/1 Fredoka, Nunito, sans-serif; color: #fff; letter-spacing: .02em; text-shadow: 0 2px 0 rgba(0, 0, 0, .25); }
.bo-raiz .mn-emb[data-op=espera] { opacity: .5; }
.bo-raiz .mn-aviso { top: max(70px, calc(env(safe-area-inset-top, 0px) + 60px)); }
@keyframes bo-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes bo-late { 0%, 100% { transform: translateX(-50%) scale(1); } 50% { transform: translateX(-50%) scale(1.08); } }
@keyframes bo-noti { from { opacity: 0; transform: translate(-50%, -50%) scale(.6) rotate(-2deg); } to { opacity: 1; transform: translate(-50%, -50%) scale(1); } }
@keyframes bo-notiSale { to { opacity: 0; transform: translate(-50%, -80%) scale(.9); } }
@keyframes bo-gana { 0% { transform: var(--tr) scale(1); } 40% { transform: var(--tr) scale(1.16); } 100% { transform: var(--tr) scale(1); } }
@keyframes bo-tiembla { 0%, 100% { transform: var(--tr) translateX(0); } 20% { transform: var(--tr) translateX(-6px); } 45% { transform: var(--tr) translateX(6px); } 70% { transform: var(--tr) translateX(-4px); } }
@keyframes bo-no { 0%, 100% { transform: var(--tr) translateX(0); } 33% { transform: var(--tr) translateX(-4px); } 66% { transform: var(--tr) translateX(4px); } }
@keyframes bo-flo { 0% { opacity: 0; transform: translate(-50%, -20%) scale(.4); } 14% { opacity: 1; transform: translate(-50%, -60%) scale(1.15); } 26% { transform: translate(-50%, -70%) scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -190%) scale(.95); } }
@keyframes bo-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); } 16% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 26% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 78% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -64%) scale(.92); } }
@keyframes bo-velo { 0% { opacity: 0; } 20% { opacity: 1; } 100% { opacity: 0; } }
@media (max-width: 900px) { .bo-placa { min-width: 128px; } .bo-l1 { font-size: 14px; } }
.bo-placa, .bo-precio, .bo-noti, .bo-reloj, .bo-flo span { zoom: var(--bo-z, 1); }
@media (max-height: 520px) {
  .bo-reloj { top: max(6px, env(safe-area-inset-top, 0px)); font-size: 21px; gap: 9px; padding: 5px 14px 6px 11px; }
  .bo-act { font-size: 14px; } .bo-seg svg { width: 17px; height: 17px; } .bo-ses i { width: 9px; height: 9px; }
  .bo-noti { border-radius: 11px; } .bo-noti .bo-tag { font-size: 11.5px; padding: 0 10px; } .bo-noti .bo-txt { font-size: 18px; padding: 6px 13px 7px; }
  .bo-precio { font-size: 15px; padding: 4px 8px 5px; border-radius: 8px; }
  .bo-placa { min-width: 0; padding: 3px 9px 6px 5px; column-gap: 5px; border-radius: 13px; border-width: 2.5px; }
  .bo-pos { width: 24px; height: 24px; font-size: 12.5px; }
  .bo-l1 { font-size: 12px; } .bo-est { font-size: 9px; padding: 2px 5px; } .bo-val { font-size: 19px; } .bo-l2 svg { width: 15px; height: 15px; } .bo-gp { font-size: 12px; padding: 2px 5px 3px; }
  .bo-tecla { font-size: 11px; margin-top: 2px; } .bo-tecla kbd { font-size: 10px; padding: 2px 5px 3px; }
  .bo-cd { left: 10px; right: 10px; bottom: 2px; }
  .bo-flo span { font-size: 25px; -webkit-text-stroke-width: 6px; } .bo-flo.bo-chico span { font-size: 18px; -webkit-text-stroke-width: 5px; }
  .bo-cartel small { -webkit-text-stroke-width: 5px; }
  .bo-cartel { -webkit-text-stroke-width: 7px; }
  .bo-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .bo-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .bo-ley svg { width: 28px; height: 28px; grid-row: 1 / 3; } .bo-ley b { font-size: 13.5px; } .bo-ley span { font-size: 11.5px; }
  .bo-raiz .mn-emb[data-t]::after { font-size: 13px; }
  .bo-raiz .mn-aviso { top: 46px; }
}
/* cuando los letreros no caben uno al lado del otro: sin la etiqueta FUERA/DENTRO (lo dice el color) y la ganancia como globito */
.bo-apre .bo-placa { min-width: 0; padding-right: 8px; }
.bo-apre .bo-est { display: none; }
.bo-apre .bo-gp { position: absolute; right: -8px; top: -11px; margin: 0; box-shadow: 0 2px 0 rgba(40, 25, 10, .25); }
.bo-apre .bo-placa.bo-tac .bo-tecla { display: none; }
@media (max-aspect-ratio: 5/4) { .bo-ley { grid-template-columns: repeat(2, 1fr); } }
@media (prefers-reduced-motion: reduce) { .bo-reloj, .bo-reloj.bo-ult { animation: none; } }
`;
  let hoja = null, usos = 0;   // la hoja de estilos es una sola aunque se abra el juego varias veces

  MINI.registra({ id: 'bolsa', n: 'Compra Barato, Vende Caro', d: 'Lee las noticias, compra antes de que suba y vende antes de que baje: gana quien junte más monedas.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(34, 16 / 9, .5, 500);
    // los tres productos de esta partida, en qué sesión puede haber un desplome y en cuál habla Lucho
    const SEL = baraja(Object.keys(ACT)).slice(0, NS), SCR = Math.random() < .7 ? 1 + Math.floor(Math.random() * (NS - 1)) : -1, SLU = Math.floor(Math.random() * NS);

    /* ---------- jugadores ---------- */
    const P = jug.map((j, i) => ({
      j, i, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2),
      cash: INI, sh: 0, dentro: false, costo: 0, pE: 0, tE: 0, kE: 0, pico: 0, cd: 0, pide: false, toque: false, ops: 0, mejor: 0, des: Math.random(),
      ia: { t: Math.random() * .3, pAt: 0, pD: 0, act: 0, actAt: 0, hold: 0, veto: 0, ef: 0, es: 0, dip: false },
      e: { gan: 0, per: 0 }
    }));
    const valor = p => p.dentro ? p.sh * M.p : p.cash;

    /* ---------- el mercado ---------- */
    const M = { x: 0, x0: 0, p: 1, mu: 0, muObj: 0, tReg: 0, vn: 0, vol: 1, a: SEL[0] };
    const IMP = []; for (let i = 0; i < 12; i++) IMP.push({ on: false, t0: 0, dur: 1, mag: 0 });
    const VE = { o: new Float32Array(NVE), h: new Float32Array(NVE), l: new Float32Array(NVE), c: new Float32Array(NVE), n: 0 };
    const HX = new Float32Array(NH), EV = [], usadas = new Set(), S = { d12: 0, caida: false, fondo: 0, tc: 0, ban: -9 };
    let ni = 0;
    let fase = pr || X.demo ? 'juego' : 'intro', sub = 'antes', ses = -1, ts = 0, tc = 0, t = 0, tv = 0, acum = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, pausa = false;
    const fin = new Promise(r => { finOk = r; });
    const hace = s => HX[Math.max(0, ni - 1 - Math.round(s / PASO))];

    function regimen() { const r = Math.random(); M.muObj = (r < .4 ? 1 : r < .7 ? -1 : 0) * TR * M.vol * (.7 + Math.random() * .6); M.tReg = 1.4 + Math.random() * 2.2; }
    function mercado(s) {
      const A = ACT[SEL[s]]; M.a = SEL[s]; M.x0 = M.x = Math.log(A.p0); M.p = A.p0; M.mu = M.muObj = 0; M.vn = 0; M.tReg = .5 + Math.random() * .8; M.vol = s === NS - 1 ? 1.22 : 1;
      for (const q of IMP) q.on = false;
      VE.n = 0; ni = 0; HX[ni++] = M.x; S.caida = false; S.ban = -9; S.d12 = 0;
    }
    mercado(0);
    function impulso(t0, dur, mag) { for (const q of IMP) if (!q.on) { q.on = true; q.t0 = t0; q.dur = dur; q.mag = mag; return; } }
    function mueve(h) {
      M.tReg -= h; if (M.tReg <= 0) regimen();
      M.mu += (M.muObj - M.mu) * (1 - Math.exp(-3 * h));
      M.vn += -M.vn * KR * h + SIG * M.vol * Math.sqrt(h) * gauss();
      let dx = (M.mu + M.vn) * h + (M.x0 - M.x) * REV * h;
      for (const q of IMP) {
        if (!q.on) continue;
        const u0 = clamp((ts - h - q.t0) / q.dur, 0, 1), u1 = clamp((ts - q.t0) / q.dur, 0, 1);
        dx += q.mag * (suave(u1) - suave(u0)); if (u1 >= 1) q.on = false;
      }
      M.x = clamp(M.x + dx, M.x0 - 1.3, M.x0 + 1.5); M.p = Math.exp(M.x);
    }
    function velas() {
      const k = Math.min(NVE - 1, Math.floor(ts / VELA));
      while (VE.n <= k) { const o = VE.n ? VE.c[VE.n - 1] : M.p; VE.o[VE.n] = VE.h[VE.n] = VE.l[VE.n] = VE.c[VE.n] = o; VE.n++; }
      VE.c[k] = M.p; if (M.p > VE.h[k]) VE.h[k] = M.p; if (M.p < VE.l[k]) VE.l[k] = M.p;
      if (ni < NH) HX[ni++] = M.x;
    }

    /* ---------- noticias ---------- */
    function escoge(tab, a, d) {
      const ok = q => (!d || q[1] === d) && !usadas.has(q[0]);
      const l = tab[a].filter(ok), g = tab.todos.filter(ok);
      let src = l.length && (!g.length || Math.random() < .62) ? l : g.length ? g : tab[a].concat(tab.todos).filter(q => !d || q[1] === d);
      if (!src.length) src = tab[a].concat(tab.todos);
      const q = src[Math.floor(Math.random() * src.length)]; usadas.add(q[0]); return q;
    }
    function agenda(s) {
      EV.length = 0;
      const slots = s === NS - 1 ? [1.7, 5.1, 8.5, 11.9] : [2.1, 6.5, 10.9], k = slots.length, a = SEL[s], dirs = [];
      for (let i = 0; i < k; i++) dirs.push(Math.random() < .6 ? 1 : -1);
      if (dirs.every(d => d < 0)) dirs[Math.floor(Math.random() * k)] = 1;
      const crash = s === SCR ? 1 + Math.floor(Math.random() * (k - 2)) : -1;
      const rum = Math.random() < .6 ? Math.floor(Math.random() * (k - 1)) : -1;
      let caras = (a === 'tiramisu' && !usadas.has(YORKA[0]) ? [YORKA] : []).concat(s === SLU ? [LUCHO] : []);
      for (let i = 0; i < k; i++) {
        const e = { t: slots[i] + (Math.random() * 2 - 1) * (k === 4 ? .35 : .6), tipo: 'not', d: 0, txt: '', falso: false, hecho: false };
        if (i === crash) { e.tipo = 'crash'; e.d = -1; e.txt = '¡Alguien vendió todo de golpe!'; }
        else if (i === rum) { const q = escoge(RUM, a, 0); e.tipo = 'rum'; e.txt = q[0]; e.d = q[1]; e.falso = Math.random() < .5; }
        else if (dirs[i] > 0 && caras.length) { const q = caras.shift(); e.txt = q[0]; e.d = 1; usadas.add(q[0]); }
        else { const q = escoge(NOT, a, dirs[i]); e.txt = q[0]; e.d = q[1]; }
        EV.push(e);
      }
    }
    function sigue(tt, tipo, txt, d) { EV.push({ t: tt, tipo, d, txt, falso: false, hecho: false }); }
    function dispara(e) {
      const A = (.15 + Math.random() * .09) * M.vol;
      if (e.tipo === 'crash') { impulso(ts, .45, -.3 * M.vol); impulso(ts + 1, 2.4, .17 + Math.random() * .15); }
      else if (e.tipo === 'not') { impulso(ts + AVISO, 1.3 + Math.random() * .6, e.d * A); impulso(ts + AVISO + 2.6, 2.6, -e.d * A * (.15 + Math.random() * .25)); }
      else if (e.tipo === 'rum') {
        if (!e.falso) { impulso(ts + AVISO, 1.5, e.d * A * .9); sigue(ts + AVISO + .75, 'conf', '¡Confirmado! El rumor era cierto', e.d); }
        else { impulso(ts + AVISO, .9, e.d * (.06 + Math.random() * .03)); sigue(ts + AVISO + 1.25, 'falso', '¡Era falso! Nadie sabe quién lo inventó', -e.d); }
      } else if (e.tipo === 'falso') impulso(ts + .3, 1.2, e.d * (.17 + Math.random() * .07));
      lee(e);
      if (V) V.noticia(e);
    }
    // Cada máquina decide si lee el titular y cuándo (como una persona: tarda un poco y a veces lo entiende mal).
    function lee(e) {
      for (const p of P) {
        if (p.hum) continue; const L = NIV[p.niv], ia = p.ia;
        if (e.tipo === 'crash') { if (Math.random() < L.crash) { ia.pAt = ts + .25 + Math.random() * L.lee[0] * .5; ia.pD = -1; } continue; }
        if (Math.random() < L.ignora) continue;
        if (e.tipo === 'rum' && Math.random() > L.rumor) continue;
        ia.pAt = ts + Math.max(.3, L.lee[0] + (Math.random() * 2 - 1) * L.lee[1]); ia.pD = e.d * (Math.random() < L.mal ? -1 : 1);
      }
    }

    /* ---------- comprar y vender ---------- */
    function compra(p) {
      const c = p.cash; p.sh = (c - COMI) / M.p; p.costo = c; p.cash = 0; p.dentro = true; p.pE = M.p; p.tE = ts; p.kE = Math.min(NVE - 1, Math.floor(ts / VELA)); p.pico = M.p; p.cd = ESPERA; p.ops++;
      if (V) V.compra(p);
    }
    function vende(p, auto) {
      const v = Math.max(0, p.sh * M.p - (auto ? 0 : COMI)), g = v - p.costo;
      p.cash = v; p.sh = 0; p.dentro = false; if (!auto) { p.cd = ESPERA; p.ops++; }
      if (g > p.mejor) p.mejor = g; if (g >= 0) p.e.gan += g; else p.e.per -= g;
      if (V) V.vende(p, g, auto);
    }
    function opera(p) {
      if (fase !== 'juego' || sub !== 'abierta' || p.cd > 0) return false;
      if (p.dentro) vende(p, false); else if (p.cash > COMI + .5) compra(p); else return false;
      return true;
    }
    // Una persona apretó su botón: si todavía está esperando, solo se guarda si ya casi termina la espera.
    function pide(p) {
      if (fase !== 'juego' || sub !== 'abierta' || p.cd > .14) { if (V) V.espera(p); return; }
      p.pide = true;
    }

    /* ---------- máquinas ---------- */
    function piensa(p, h) {
      const ia = p.ia, L = NIV[p.niv];
      if (L.tf) { ia.ef += (M.x - ia.ef) * (1 - Math.exp(-h / L.tf)); ia.es += (M.x - ia.es) * (1 - Math.exp(-h / L.tl)); }
      if (ia.act && ts >= ia.actAt) { if ((ia.act > 0) !== p.dentro) opera(p); ia.act = 0; }
      ia.t -= h; if (ia.t > 0 || ia.act) return;
      ia.t = L.cada * (.7 + Math.random() * .6);
      let q = 0;
      if (ia.pAt && ts >= ia.pAt) { q = ia.pD; ia.pAt = 0; if (q > 0) ia.hold = ts + 2.4; else ia.veto = ts + 2.4; }
      else {
        if (L.fomo) {   // compra cuando ya subió mucho y vende asustada en cuanto baja
          if (!p.dentro && S.d12 > .09 && Math.random() < .5) q = 1;
          else if (p.dentro && M.p < p.pico * .94 && Math.random() < .65) q = -1;
        }
        if (L.tf) {     // sigue la tendencia con un poco de retraso
          const df = ia.ef - ia.es;
          if (!p.dentro && df > L.um && ts > ia.veto) q = 1;
          else if (p.dentro && df < -L.um && ts > ia.hold) q = -1;
        }
        if (p.dentro && ts > ia.hold) {
          if (L.stop && M.p < p.pE * (1 - L.stop)) q = -1;
          if (L.tp && p.pico > p.pE * 1.08 && M.p < p.pico * (1 - L.tp)) q = -1;
        }
        if (L.dip && !p.dentro && S.caida && !ia.dip && M.x > S.fondo + .04) { ia.dip = true; if (Math.random() < L.dip) { q = 1; ia.hold = ts + 1.6; } }
        if (L.loco && Math.random() < L.loco) q = p.dentro ? -1 : 1;
      }
      if (q > 0 && ts > DS - L.tarde) q = 0;
      if (q && (q > 0) !== p.dentro) { ia.act = q; ia.actAt = ts + L.motor[0] + Math.random() * L.motor[1]; }
    }

    /* ---------- sesiones ---------- */
    function abre(s) {
      ses = s; ts = 0; sub = 'abierta'; if (s > 0) mercado(s);
      agenda(s);
      for (const p of P) { const ia = p.ia; ia.pAt = 0; ia.act = 0; ia.hold = ia.veto = 0; ia.ef = ia.es = M.x; ia.dip = false; ia.t = Math.random() * .3; p.pide = false; }
      if (V) V.abre(s);
    }
    function cierra() {
      ts = DS; sub = 'cierre'; tc = 0;
      for (const p of P) { if (p.dentro) vende(p, true); p.ia.act = 0; p.ia.pAt = 0; p.pide = false; }
      if (V) V.cierra(ses);
      if (ses >= NS - 1) termina();
    }
    function termina() {
      fase = 'remate'; tRem = 0;
      const l = P.slice().sort((a, b) => b.cash - a.cash || b.mejor - a.mejor || a.des - b.des);
      orden = l.map(p => p.i); ganador = l[0];
      if (pr) { hecho = true; finOk(orden); return; }
      V.final();
    }

    /* ---------- un paso del juego ---------- */
    function paso(h) {
      if (fase !== 'juego') return;
      if (ses < 0) abre(0);
      t += h;
      for (const p of P) if (p.cd > 0) p.cd = Math.max(0, p.cd - h);
      if (sub === 'cierre') { tc += h; if (tc >= ENTRE) abre(ses + 1); return; }
      ts += h;
      for (let k = 0; k < EV.length; k++) { const e = EV[k]; if (!e.hecho && ts >= e.t) { e.hecho = true; dispara(e); } }
      mueve(h); velas();
      // señales que cualquiera puede ver en la gráfica
      S.d12 = M.x - hace(1.2);
      const d15 = M.x - hace(1.5);
      if (d15 < -.15 && !S.caida) { S.caida = true; S.fondo = M.x; S.tc = ts; }
      if (S.caida) { if (M.x < S.fondo) S.fondo = M.x; if (ts - S.tc > 4.5) S.caida = false; }
      if (V && ts - S.ban > 4 && Math.abs(S.d12) > .17) { S.ban = ts; V.racha(S.d12 > 0 ? 1 : -1); }
      for (const p of P) {
        if (p.dentro && M.p > p.pico) p.pico = M.p;
        if (p.hum) { if (p.pide && p.cd <= 0) { p.pide = false; opera(p); } }
        else piensa(p, h);
      }
      if (ts >= DS) cierra();
    }

    function tick(dt) {
      if (pausa) return;
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego') {
        for (const p of P) if (p.hum) { const e = X.ent.leer(p.i); if (e.ap || p.toque) pide(p); p.toque = false; }
        acum += dt; let k = 0; while (acum >= PASO && k++ < 14) { paso(PASO); acum -= PASO; }
      } else for (const p of P) p.toque = false;
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.6 && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: i => Math.round(P[i].cash) + ' monedas' }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, conDom = !X.demo, ch = MINI.chispas(esc, 420);
      const ob = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), propios = [], texs = [];
      let W = 1280, Hh = 720, UIZ = 1, sac = 0, sem = 20261208, nSon = 0, kBlip = -1, tComp = 0, comp = 0, ultSeg = -1, tConf = 0, dijo = true, icoV = 0;
      const GOLPE = .42;
      const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, ra = (a, b) => a + (b - a) * rs();
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      // Piezas de paso: se arman los adornos con ellas, se funden en una sola malla (con el color en los vértices) y se tiran.
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 14) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 14) => pz(new T.SphereGeometry(r, k, Math.max(6, Math.round(k * .7))), c);
      const elip = (rx, ry, rz, c, k = 16) => { const m = bola(1, c, k); m.scale.set(rx, ry, rz); return m; };
      const cono = (r, h, c, k = 12) => pz(new T.ConeGeometry(r, h, k), c);
      const torno = (pts, c, k = 20) => pz(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), k), c);
      const dona = (R, r, c, arc = TAU) => pz(new T.TorusGeometry(R, r, 8, 22, arc), c);
      const G = (...l) => { const g = new T.Group(); l.forEach(o => g.add(o)); return g; };
      function fundeGeo(g) {
        g.updateMatrixWorld(true);
        const pos = [], nor = [], cl = [], nm = new T.Matrix3(), c = new T.Color(), viejas = new Set();
        g.traverse(m => {
          if (!m.isMesh) return;
          const ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = ge.attributes.position, nr = ge.attributes.normal;
          c.set(m.userData.c || '#ffffff'); nm.getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < p.count; i++) {
            v3.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v3.x, v3.y, v3.z);
            v3.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); nor.push(v3.x, v3.y, v3.z); cl.push(c.r, c.g, c.b);
          }
          if (ge !== m.geometry) ge.dispose(); viejas.add(m.geometry);
        });
        viejas.forEach(q => q.dispose());
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); return o;
      }
      const lienzo = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
      const textura = (cv, rep) => { const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = Math.min(8, X.renderer.capabilities.getMaxAnisotropy()); if (rep) { tx.wrapS = tx.wrapT = T.RepeatWrapping; } texs.push(tx); return tx; };
      const FUENTE = 'Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
      const mMate = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, envMapIntensity: .35 });
      const mLiso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .32, envMapIntensity: .6 });
      const mLiso2 = mLiso.clone(); mLiso2.side = T.DoubleSide;
      const mPlata = new T.MeshStandardMaterial({ vertexColors: true, metalness: .8, roughness: .24, envMapIntensity: 1.3 });
      const mOro = new T.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .27, envMapIntensity: 1.25, emissive: '#7a4300', emissiveIntensity: .32 });
      propios.push(mMate, mLiso, mLiso2, mPlata, mOro);

      /* ---------- medidas del salón ---------- */
      const ZS = -4.3, SY = 5.15, SW = 12.4, SH = 5.4, BZ = .42;                  // la pantalla: profundidad, altura del centro, ancho, alto y marco
      const X0 = -SW / 2 + .5, X1 = SW / 2 - 1.75, Y0 = -SH / 2 + .82, Y1 = SH / 2 - .86;   // el área de la gráfica, dentro de la pantalla
      const DX = n === 2 ? 4.2 : n === 3 ? 3.3 : 3, ZF = -.85, FS = 1.3, ALT = .1;        // separación de escritorios, dónde se paran los muñecos y su tamaño
      // asientos de izquierda a derecha: la primera persona a la izquierda y la segunda a la derecha (como sus botones en el celular)
      const hum = P.filter(p => p.hum), maq = P.filter(p => !p.hum);
      const fila = hum.length === 1 ? maq.concat(hum) : hum.length >= 2 ? [hum[0]].concat(hum.slice(2), maq, [hum[1]]) : P.slice();
      const XD = []; fila.forEach((p, k) => { XD[p.i] = (k - (n - 1) / 2) * DX; });
      const rowHalf = (n - 1) / 2 * DX + 1.2;

      /* cielo, luz y sombras */
      esc.background = new T.Color('#f3e2cc'); esc.environment = X.env; esc.fog = new T.Fog('#f3e2cc', 70, 160);
      const hemi = new T.HemisphereLight('#fff6ec', '#c49a7c', 1.05), sol = new T.DirectionalLight('#fff1de', 2.15), rel = new T.DirectionalLight('#dbe8ff', .55);
      sol.position.set(-7, 15, 13); sol.target.position.set(0, 1, -1); sol.castShadow = true; sol.shadow.mapSize.set(1536, 1536); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = -13; sc.right = 13; sc.top = 10; sc.bottom = -7; sc.near = 4; sc.far = 50; }
      rel.position.set(9, 6, 10); esc.add(hemi, sol, sol.target, rel);

      /* ---------- el salón: piso, alfombra, pared y adornos ---------- */
      function texPiso() {
        const cv = lienzo(256, 256), c = cv.getContext('2d'), tn = ['#d39a63', '#c98f5a', '#dca66f', '#cf9560', '#c58a54'];
        for (let j = 0; j < 8; j++) for (let i = -1; i < 3; i++) { const x = i * 128 + (j & 1 ? 64 : 0); c.fillStyle = tn[(i * 3 + j * 7 + 20) % 5]; c.fillRect(x + 1, j * 32 + 1, 126, 30); }
        c.fillStyle = 'rgba(90, 50, 20, .25)'; for (let j = 0; j < 8; j++) c.fillRect(0, j * 32, 256, 1.5);
        const tx = textura(cv, true); tx.repeat.set(26, 16); return tx;
      }
      function texAlfombra() {
        const cv = lienzo(512, 192), c = cv.getContext('2d');
        c.fillStyle = '#28406b'; c.fillRect(0, 0, 512, 192);
        c.strokeStyle = '#f2c14e'; c.lineWidth = 9; c.strokeRect(14, 14, 484, 164); c.lineWidth = 3; c.strokeRect(28, 28, 456, 136);
        c.fillStyle = '#31508a'; for (let i = 0; i < 13; i++) for (let j = 0; j < 4; j++) { const x = 46 + i * 35, y = 46 + j * 33; c.save(); c.translate(x, y); c.rotate(PI / 4); c.fillRect(-7, -7, 14, 14); c.restore(); }
        return textura(cv);
      }
      {
        const piso = new T.Mesh(new T.PlaneGeometry(80, 50).rotateX(-PI / 2), new T.MeshStandardMaterial({ map: texPiso(), roughness: .5, envMapIntensity: .4 })); piso.position.z = 8; piso.receiveShadow = true; piso.renderOrder = 1; esc.add(piso);   // pared y piso al final: lo que tapan los muebles no se pinta
        const ancho = rowHalf * 2 + 1.6, alf = new T.Mesh(new T.PlaneGeometry(ancho, 4.4).rotateX(-PI / 2), new T.MeshStandardMaterial({ map: texAlfombra(), roughness: .9, envMapIntensity: .2 })); alf.position.set(0, .012, -.35); alf.receiveShadow = true; esc.add(alf);
      }
      const fijo = new T.Group(), fijoS = new T.Group(), pared = new T.Group();   // lo que no se mueve (sin sombra y con sombra)
      {
        const CR = '#f4e6d2', CR2 = '#e8d4ba', AZ = '#3d6890', OR = '#f2c14e';
        pared.add(at(caja(70, 18, .5, CR), 0, 9, ZS - .75));
        pared.add(at(caja(70, 1.7, .16, AZ), 0, .85, ZS - .45), at(caja(70, .16, .2, OR), 0, 1.74, ZS - .44), at(caja(70, .28, .24, CR2), 0, .14, ZS - .42));
        for (const x of [-11.2, -15.5, 11.2, 15.5]) fijo.add(at(caja(.9, 14, .36, CR2, .2), x, 7, ZS - .45), at(caja(1.2, .32, .5, OR, .3), x, 2.1, ZS - .4), at(caja(1.2, .32, .5, '#ffffff', .3), x, 11, ZS - .4));
        // marco de la pantalla
        const MAR = '#26324a';
        fijo.add(at(caja(SW + BZ * 2, SH + BZ * 2, .5, MAR, .16), 0, SY, ZS - .27));
        fijo.add(at(caja(SW + BZ * 2 + .16, .16, .56, OR, .4), 0, SY + SH / 2 + BZ, ZS - .27), at(caja(SW + BZ * 2 + .16, .16, .56, OR, .4), 0, SY - SH / 2 - BZ, ZS - .27));
        for (const s of [-1, 1]) { fijo.add(at(caja(.5, SY - SH / 2 - BZ, .5, MAR, .2), s * (SW / 2 - 1.6), (SY - SH / 2 - BZ) / 2, ZS - .4)); for (let i = 0; i < 4; i++) fijo.add(at(bola(.07, i & 1 ? '#2ee08a' : '#ff4f63', 8), s * (SW / 2 + BZ * .5), SY + SH / 2 - .4 - i * .3, ZS + .02)); }
        // pedestales del toro y del oso
        for (const s of [-1, 1]) {
          const cb = s < 0 ? '#2fbf6b' : '#e8414f';
          fijoS.add(at(cil(.95, 1.05, .22, CR2, 24), s * 8.3, .11, ZS + 1.3), at(cil(.82, .82, 1.15, '#fff7ec', 24), s * 8.3, .8, ZS + 1.3), at(cil(.84, .84, .2, cb, 24), s * 8.3, 1.02, ZS + 1.3), at(cil(.95, .88, .16, CR2, 24), s * 8.3, 1.45, ZS + 1.3));
        }
        // la campana colgada de su soporte (a la izquierda) y los relojes de tres ciudades (a la derecha)
        fijo.add(at(caja(.22, .22, 1.1, '#7a4f2e', .3), -8.3, 7.6, ZS - .05), at(caja(.3, .9, .12, '#7a4f2e', .2), -8.3, 7.6, ZS - .5), at(cil(.035, .035, .5, '#3a3d45', 6), -8.3, 7.35, ZS + .45));
        for (let i = 0; i < 3; i++) { const y = 7.55 - i * 1.35; fijo.add(at(rt(cil(.5, .5, .12, '#2b3445', 28), PI / 2, 0, 0), 8.3, y, ZS - .38), at(rt(cil(.43, .43, .13, '#fffaf2', 28), PI / 2, 0, 0), 8.3, y, ZS - .37)); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; fijo.add(at(caja(.03, k % 3 ? .05 : .1, .02, '#2b3445'), 8.3 + Math.sin(a) * .35, y + Math.cos(a) * .35, ZS - .3)); } }
        // plantas en macetas
        for (const s of [-1, 1]) {
          const x = s * 10.6, z = ZS + 1.1;
          fijoS.add(at(cil(.5, .38, .8, '#e46b4b', 18), x, .4, z), at(cil(.52, .52, .1, '#c9553a', 18), x, .82, z), at(cil(.46, .46, .05, '#5a3b2a', 18), x, .84, z));
          for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + s, r = .18 + (i % 3) * .08; fijoS.add(at(rt(elip(.18, .55 + (i % 3) * .12, .07, i % 2 ? '#3fae5a' : '#2f9159', 10), Math.cos(a) * .45, a, Math.sin(a) * .45), x + Math.sin(a) * r, 1.35 + (i % 3) * .14, z + Math.cos(a) * r)); }
        }
        // lámparas del techo (se ven arriba, de adorno)
        for (const x of [-6, 0, 6]) fijo.add(at(cil(.02, .02, 3, '#3a3d45', 5), x, 12.6, -1), at(torno([[0, 0], [.55, 0], [.5, .1], [.25, .4], [.08, .5], [0, .5]], '#2b3445', 18), x, 10.8, -1), at(bola(.2, '#fff3cf', 10), x, 10.82, -1));
      }

      /* ---------- la pantalla gigante ---------- */
      const pan = new T.Group(); pan.position.set(0, SY, ZS + .01); esc.add(pan);
      {
        // fondo con un degradado oscuro
        const g = new T.PlaneGeometry(SW, SH, 1, 8), p = g.attributes.position, cl = [], a = new T.Color('#162845'), b = new T.Color('#0d1830');
        for (let i = 0; i < p.count; i++) { col.copy(b).lerp(a, (p.getY(i) / SH + .5)); cl.push(col.r, col.g, col.b); }
        g.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
        const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); pan.add(m);
        // cuadrícula
        const rej = new T.Group();
        for (let i = 0; i <= 6; i++) rej.add(at(caja(.025, Y1 - Y0, .01, '#233a63'), X0 + (X1 - X0) * i / 6, (Y0 + Y1) / 2, .01));
        for (let i = 0; i <= 4; i++) rej.add(at(caja(X1 - X0, .025, .01, '#233a63'), (X0 + X1) / 2, Y0 + (Y1 - Y0) * i / 4, .01));
        const mr = new T.Mesh(fundeGeo(rej), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); pan.add(mr);
      }
      // encabezado: el nombre del producto y la sesión
      const cvEnc = lienzo(512, 40), txEnc = textura(cvEnc), EW = SW - .5;
      const enc = new T.Mesh(new T.PlaneGeometry(EW, EW * 40 / 512), new T.MeshBasicMaterial({ map: txEnc, transparent: true, toneMapped: false })); enc.position.set(0, SH / 2 - .44, .02); pan.add(enc);
      function pintaEnc(s) {
        const c = cvEnc.getContext('2d'); c.clearRect(0, 0, 512, 40);
        c.textBaseline = 'middle'; c.font = `600 27px ${FUENTE}`; c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.fillText(ACT[SEL[s]].n, 30, 22);
        c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(14, 21, 7, 0, TAU); c.fill();
        c.font = `600 16px ${FUENTE}`; c.textAlign = 'right'; c.fillStyle = '#8fb3ff'; c.fillText('SESIÓN ' + (s + 1) + ' DE ' + NS, 504, 22);
        txEnc.needsUpdate = true;
      }
      // cinta de cotizaciones de abajo
      const cvCin = lienzo(512, 48), txCin = textura(cvCin, true); txCin.wrapT = T.ClampToEdgeWrapping;
      const cin = new T.Mesh(new T.PlaneGeometry(SW, .52), new T.MeshBasicMaterial({ map: txCin, toneMapped: false })); cin.position.set(0, -SH / 2 + .28, .02); pan.add(cin);
      txCin.repeat.set(SW / .52 / (512 / 48), 1);
      function pintaCinta(s) {
        const c = cvCin.getContext('2d'); c.fillStyle = '#0a1224'; c.fillRect(0, 0, 512, 48);
        c.textBaseline = 'middle'; c.font = `600 22px ${FUENTE}`; let x = 10;
        const l = Object.keys(ACT).filter(k => k !== SEL[s]);
        for (const k of l.slice(0, 2)) {
          const sube = rs() < .55; c.fillStyle = '#ffffff'; c.fillText(ACT[k].n, x, 25); x += c.measureText(ACT[k].n).width + 7;
          c.fillStyle = sube ? '#2ee08a' : '#ff4f63'; const tx = (sube ? '▲ ' : '▼ ') + (ACT[k].p0 * (1 + (rs() - .45) * .3)).toFixed(1); c.fillText(tx, x, 25); x += c.measureText(tx).width + 22;
        }
        // la marca va al final, y el hueco que sobra se reparte para que la cinta dé la vuelta sin saltos
        const mk = '★ BOLSA DE LA ISLA ★', wm = c.measureText(mk).width;
        if (x + wm < 500) { c.fillStyle = '#ffd23f'; c.fillText(mk, x + (500 - x - wm) / 2, 25); }
        txCin.needsUpdate = true;
      }

      // velas: cuerpo y mecha, una sola malla para cada cosa
      const CV = [new T.Color('#2ee08a'), new T.Color('#ff4f63'), new T.Color('#c9d6ee')];
      const mVela = new T.MeshStandardMaterial({ roughness: .35, envMapIntensity: .5, emissive: '#ffffff', emissiveIntensity: .18 });
      const vCu = new T.InstancedMesh(KIT.rboxGeo(1, 1, 1, .22, 3), mVela, NVE), vMe = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ toneMapped: false }), NVE);
      for (const m of [vCu, vMe]) { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; pan.add(m); for (let i = 0; i < NVE; i++) m.setColorAt(i, CV[2]); }
      // líneas: la de apertura (punteada), la del precio y la de entrada de cada jugador
      const NDA = 30, ILN = NDA, IEN = NDA + 1;
      const lin = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: .92 }), NDA + 1 + n); lin.frustumCulled = false; lin.instanceMatrix.setUsage(T.DynamicDrawUsage); pan.add(lin);
      const pun = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), new T.MeshBasicMaterial({ toneMapped: false }), 1 + n); pun.frustumCulled = false; pun.instanceMatrix.setUsage(T.DynamicDrawUsage); pan.add(pun);
      for (let i = 0; i < NDA; i++) lin.setColorAt(i, col.set('#5c79ad')); lin.setColorAt(ILN, col.set('#ffffff'));
      pun.setColorAt(0, col.set('#ffffff'));
      P.forEach(p => { lin.setColorAt(IEN + p.i, col.set(p.j.col)); pun.setColorAt(1 + p.i, col.set(p.j.col)); });
      // escala de la gráfica (en logaritmo del precio), se acomoda suave
      const R = { lo: 0, hi: 1, lo0: 0, hi0: 1 };
      const xV = k => X0 + (k + .5) * (X1 - X0) / NVE, yP = x => Y0 + (x - R.lo) / (R.hi - R.lo) * (Y1 - Y0);
      function rango(inst) {
        let lo = M.x, hi = M.x;
        for (let k = 0; k < VE.n; k++) { const a = Math.log(VE.l[k]), b = Math.log(VE.h[k]); if (a < lo) lo = a; if (b > hi) hi = b; }
        for (const p of P) if (p.dentro) { const a = Math.log(p.pE); if (a < lo) lo = a; if (a > hi) hi = a; }
        const mid = (lo + hi) / 2, sp = Math.max(hi - lo, .34) * 1.16;
        R.lo0 = mid - sp / 2; R.hi0 = mid + sp / 2;
        if (inst) { R.lo = R.lo0; R.hi = R.hi0; }
      }

      /* ---------- los íconos de cada producto (en la pantalla y en los escritorios) ---------- */
      function icono(a) {
        const g = new T.Group();
        if (a === 'plata') {
          const L = (x, y, z, ry) => g.add(rt(at(G(caja(.62, .2, .3, '#cfd6df', .35), at(caja(.5, .06, .22, '#e9eef4', .4), 0, .11, 0)), x, y, z), 0, ry, 0));
          L(-.17, .1, 0, .1); L(.2, .1, .05, -.08); L(.02, .33, .02, .3);
          for (let i = 0; i < 3; i++) g.add(at(rt(cil(.11, .11, .035, '#ffd23f', 16), 0, 0, 0), -.42 + i * .02, .02 + i * .04, .24));
        } else if (a === 'tacos') {
          for (const [x, ry] of [[-.2, .25], [.22, -.2]]) {
            const tq = new T.Group(), sh = pz(new T.SphereGeometry(.34, 18, 10, 0, TAU, PI / 2, PI / 2), '#f2c062'); sh.scale.set(1, 1, .5); tq.add(sh);
            tq.add(at(elip(.28, .08, .12, '#7a3f1f', 10), 0, -.02, 0));
            for (let i = 0; i < 5; i++) tq.add(at(bola(.07, i % 2 ? '#5cc35a' : '#3fae4a', 8), -.22 + i * .11, .03 + (i % 2) * .03, (i % 2 ? .04 : -.04)));
            for (let i = 0; i < 3; i++) tq.add(at(bola(.045, '#e2463c', 7), -.14 + i * .14, .08, .02), at(bola(.035, '#ffffff', 6), -.08 + i * .13, .1, -.03));
            tq.position.set(x, .36, 0); tq.rotation.set(0, ry, 0); g.add(tq);
          }
          g.add(at(cil(.5, .44, .05, '#ffffff', 22), 0, .025, 0));
        } else if (a === 'coquita') {
          g.add(torno([[0, 0], [.17, 0], [.19, .04], [.19, .38], [.15, .5], [.08, .66], [.075, .78], [.085, .8], [0, .8]], '#4a1f12', 22));
          g.add(at(cil(.195, .195, .16, '#fff6ea', 22), 0, .24, 0), at(cil(.197, .197, .05, '#e2412f', 22), 0, .24, 0), at(cil(.09, .09, .06, '#e2412f', 14), 0, .82, 0));
          g.add(at(rt(cil(.016, .016, .55, '#ff6fa5', 6), 0, 0, -.25), .07, .98, 0));
        } else if (a === 'charque') {
          g.add(at(cil(.5, .44, .05, '#ffffff', 24), 0, .025, 0), at(cil(.42, .42, .052, '#f3ece0', 24), 0, .028, 0));
          for (let i = 0; i < 3; i++) g.add(rt(at(caja(.52, .05, .1, i % 2 ? '#8a4a2b' : '#7a3f22', .4), -.08, .09 + i * .045, -.14 + i * .1), 0, .3 - i * .35, .08 * (i - 1)));
          for (let i = 0; i < 9; i++) g.add(at(bola(.055, '#f6ecc6', 7), .18 + (i % 3) * .09, .08 + Math.floor(i / 3) * .03, -.05 + Math.floor(i / 3) * .08 - (i % 2) * .04));
          g.add(at(elip(.16, .025, .14, '#ffffff', 12), -.1, .18, .2), at(elip(.06, .04, .06, '#ffc21a', 10), -.1, .2, .2), at(caja(.12, .1, .12, '#fff3c4', .2), .3, .12, .2));
        } else {
          const cs = ['#a86b3f', '#f6ebd5', '#9b6036', '#f6ebd5'];
          for (let i = 0; i < 4; i++) g.add(at(caja(.62, .1, .62, cs[i], .12), 0, .07 + i * .1, 0));
          g.add(at(caja(.63, .04, .63, '#5e341f', .3), 0, .44, 0));
          for (let i = 0; i < 6; i++) g.add(at(bola(.03, '#3e2214', 6), -.2 + (i % 3) * .2, .47, -.12 + Math.floor(i / 3) * .24));
          g.add(at(rt(elip(.1, .025, .05, '#4fb56c', 8), 0, .5, 0), .14, .48, .1), at(bola(.05, '#d93a3a', 8), .06, .49, .05));
        }
        return fundeGeo(g);
      }
      const ICO = {}, matIco = a => a === 'plata' ? mPlata : a === 'tacos' ? mLiso2 : mLiso;
      for (const a of SEL) ICO[a] = icono(a);
      propios.push(...Object.values(ICO));
      // el ícono grande, encima del marco de la pantalla
      const icoG = new T.Mesh(ICO[SEL[0]], matIco(SEL[0])); icoG.position.set(-SW / 2 + .95, SY + SH / 2 + BZ + .12, ZS + .1); icoG.scale.setScalar(1.35); icoG.castShadow = true; esc.add(icoG);
      const icoBase = new T.Mesh(fundeGeo(G(at(cil(.62, .72, .2, '#f2c14e', 24), 0, .1, 0))), mOro); icoBase.position.set(-SW / 2 + .95, SY + SH / 2 + BZ, ZS + .1); esc.add(icoBase);

      /* ---------- el toro, el oso, la campana y los perros ---------- */
      function toro() {
        const g = new T.Group(), C = '#f2b33d', C2 = '#e39a22', N = '#3b2414';
        g.add(at(elip(.5, .42, .74, C), 0, .78, 0), at(elip(.42, .36, .4, C), 0, 1.02, .64), at(elip(.3, .22, .19, '#ffc9a8'), 0, .92, .95));
        for (const s of [-1, 1]) {
          g.add(at(bola(.04, N, 8), s * .09, .93, 1.13), at(bola(.065, N, 8), s * .19, 1.15, .92), at(bola(.022, '#ffffff', 6), s * .17, 1.18, .97));
          g.add(at(rt(cono(.075, .36, '#fff4dc', 10), 0, 0, -s * 1.05), s * .4, 1.28, .6), at(rt(elip(.13, .06, .09, C2, 10), 0, 0, s * .4), s * .43, 1.08, .55));
          for (const z of [-.42, .42]) g.add(at(cil(.12, .1, .5, C2, 12), s * .27, .25, z), at(cil(.12, .12, .07, N, 12), s * .27, .035, z));
        }
        g.add(at(rt(dona(.08, .02, '#ffd23f'), PI / 2, 0, 0), 0, .86, 1.1), at(rt(cil(.025, .025, .5, C2, 6), -.6, 0, 0), 0, .9, -.82), at(bola(.07, N, 8), 0, .7, -1.03));
        return g;
      }
      function oso() {
        const g = new T.Group(), C = '#b4bccb', C2 = '#9aa3b4', CL = '#e6e9ef', N = '#2b2f3a';
        g.add(at(elip(.56, .6, .48, C), 0, .72, 0), at(elip(.36, .4, .16, CL), 0, .68, .36), at(bola(.42, C), 0, 1.5, .08), at(elip(.2, .15, .14, CL), 0, 1.4, .44), at(elip(.08, .06, .05, N), 0, 1.47, .57));
        for (const s of [-1, 1]) {
          g.add(at(bola(.15, C), s * .3, 1.86, .02), at(bola(.08, '#f0b9c4', 8), s * .3, 1.86, .1), at(bola(.05, N, 8), s * .15, 1.6, .4), at(bola(.018, '#ffffff', 6), s * .14, 1.62, .44));
          g.add(at(rt(elip(.15, .3, .15, C2), .5, 0, s * .3), s * .48, .82, .24), at(elip(.2, .17, .28, C2), s * .3, .2, .34), at(elip(.12, .1, .05, CL), s * .3, .2, .6));
        }
        return g;
      }
      const toroM = new T.Mesh(fundeGeo(toro()), mOro), osoM = new T.Mesh(fundeGeo(oso()), mPlata);
      toroM.position.set(-8.3, 1.53, ZS + 1.3); toroM.rotation.y = .55; osoM.position.set(8.3, 1.53, ZS + 1.3); osoM.rotation.y = -.45;
      for (const m of [toroM, osoM]) { m.castShadow = true; esc.add(m); }
      const camp = new T.Group(), campM = new T.Mesh(fundeGeo(G(torno([[0, -.02], [.5, -.02], [.47, .06], [.36, .22], [.3, .52], [.27, .66], [.16, .74], [0, .76]], '#e8b84a', 22), at(dona(.07, .025, '#c99a2e'), 0, .8, 0), at(bola(.09, '#a8781f', 10), 0, .05, 0))), mOro);
      campM.position.y = -.8; camp.add(campM); camp.position.set(-8.3, 7.1, ZS + .45); esc.add(camp);
      function frida() {
        const g = new T.Group(), CA = '#c07a3c', B = '#fbf6ee', NE = '#3a2516';
        g.add(rt(at(elip(.3, .36, .26, CA), 0, .38, -.04), -.3, 0, 0), at(elip(.2, .28, .14, B), 0, .38, .14));
        g.add(at(bola(.25, CA), 0, .82, .08), at(elip(.12, .13, .15, B), 0, .74, .27), at(elip(.06, .045, .04, NE), 0, .79, .42), at(elip(.05, .12, .05, B), 0, .94, .25));
        for (const s of [-1, 1]) {
          g.add(at(rt(elip(.08, .2, .13, '#6d3d1f'), 0, 0, s * .2), s * .25, .72, .05), at(bola(.04, NE, 8), s * .1, .86, .27), at(bola(.014, '#ffffff', 5), s * .095, .875, .3));
          g.add(at(cil(.06, .055, .3, B, 10), s * .1, .15, .2), at(elip(.07, .04, .09, B), s * .1, .02, .25), at(elip(.12, .12, .17, CA), s * .2, .14, -.08));
        }
        g.add(at(elip(.16, .12, .03, NE), 0, .5, -.24));
        return g;
      }
      function baileys() {
        const g = new T.Group(), B = '#fdfbf7', B2 = '#f1ece4', NE = '#2b2220';
        for (const [x, y, z, r] of [[0, .38, -.04, .3], [-.14, .5, .04, .18], [.14, .5, .04, .18], [0, .25, .14, .2], [-.16, .3, -.1, .17], [.16, .3, -.1, .17]]) g.add(at(bola(r, x ? B2 : B), x, y, z));
        g.add(at(bola(.26, B), 0, .82, .06), at(bola(.13, B2), -.15, .74, .16), at(bola(.13, B2), .15, .74, .16), at(bola(.12, B), 0, .98, .04), at(elip(.05, .038, .035, NE), 0, .8, .32), at(elip(.035, .04, .02, '#f08aa0'), 0, .72, .3));
        for (const s of [-1, 1]) g.add(at(bola(.11, B2), s * .24, .86, -.02), at(bola(.035, NE, 8), s * .1, .87, .28), at(bola(.012, '#ffffff', 5), s * .095, .885, .305), at(bola(.09, B), s * .11, .06, .24));
        g.add(at(rt(dona(.12, .02, '#ec5f8f', PI), 0, 0, PI), 0, .66, .12));
        return g;
      }
      const PERRO = [new T.Mesh(fundeGeo(frida()), mMate), new T.Mesh(fundeGeo(baileys()), mMate)];
      const colaG = [fundeGeo(G(at(rt(cil(.035, .05, .3, '#c07a3c', 8), .9, 0, 0), 0, .12, -.08), at(bola(.05, '#fbf6ee', 8), 0, .24, -.2))), fundeGeo(G(at(bola(.1, '#fdfbf7', 10), 0, .1, -.08), at(bola(.08, '#f1ece4', 10), 0, .2, -.14)))];
      const COLA = colaG.map(g => new T.Mesh(g, mMate));
      const XP = rowHalf + .95;
      PERRO.forEach((m, k) => { const s = k ? 1 : -1; m.position.set(s * XP, 0, .65); m.rotation.y = -s * .35; m.scale.setScalar(1.1); m.castShadow = true; esc.add(m); COLA[k].position.set(0, .3, -.24); m.add(COLA[k]); });

      /* ---------- escritorios ---------- */
      const mesa = new T.Group();
      P.forEach(p => {
        const x = XD[p.i], c = p.j.col, g = new T.Group();
        g.add(at(caja(2.2, .78, .95, '#f6ecdc', .14), 0, .43, 0), at(caja(2.36, .1, 1.1, '#ffffff', .4), 0, .86, .02), at(caja(2.06, .1, .86, '#3a4458'), 0, .05, 0));
        g.add(at(caja(1.98, .52, .06, c, .3), 0, .45, .48), at(caja(2.0, .05, .07, '#f2c14e'), 0, .74, .49), at(caja(2.0, .05, .07, '#f2c14e'), 0, .16, .49));
        // monitor (de espaldas), teléfono, taza y papeles
        g.add(at(cil(.04, .06, .2, '#3a4458', 8), -.84, 1.01, -.28), at(caja(.34, .04, .22, '#3a4458', .3), -.84, .93, -.28), at(rt(caja(.66, .42, .07, '#2b3445', .3), -.08, .45, 0), -.84, 1.28, -.3), at(rt(caja(.56, .035, .02, '#8fd3ff'), -.08, .45, 0), -.84, 1.46, -.27));
        g.add(at(caja(.32, .07, .22, '#e2463c', .4), .78, .95, .3), at(rt(cil(.04, .04, .3, '#e2463c', 8), 0, 0, PI / 2), .78, 1.01, .3), at(caja(.12, .02, .1, '#fff6ea', .3), .78, .995, .3));
        g.add(at(cil(.075, .065, .15, '#ffffff', 12), .4, .985, -.3), at(cil(.066, .066, .01, '#5a3b2a', 12), .4, 1.06, -.3), at(rt(dona(.04, .012, '#ffffff', PI), 0, PI / 2, 0), .48, .99, -.3));
        g.add(at(rt(caja(.36, .015, .26, '#ffffff'), 0, .3, 0), .85, .915, -.18), at(rt(caja(.36, .015, .26, '#f3ece0'), 0, -.15, 0), .82, .93, -.16));
        g.add(at(cil(.27, .3, .07, '#2b3445', 22), .26, .945, .12), at(cil(.25, .25, .02, '#f2c14e', 22), .26, .985, .12), at(cil(.24, .26, .03, '#d9c6a3', 20), -.36, .925, .22));
        g.add(at(cil(.1, .12, .06, '#2b3445', 14), .95, .94, -.38));
        g.position.set(x, 0, 0); mesa.add(g);
      });
      const RLJ = [['LA PAZ', 1], ['NUEVA YORK', 0], ['TOKIO', 14]];
      const man = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), new T.MeshBasicMaterial({ color: '#2b3445' }), 6); man.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(man);
      const cvCiu = lienzo(256, 96), txCiu = textura(cvCiu);
      { const c = cvCiu.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 22px ${FUENTE}`; RLJ.forEach(([nm], i) => { c.fillStyle = '#2b3445'; c.beginPath(); c.roundRect(28, i * 32 + 3, 200, 26, 13); c.fill(); c.fillStyle = '#fff6e4'; c.fillText(nm, 128, i * 32 + 17); }); txCiu.needsUpdate = true; }
      const gCiu = new T.PlaneGeometry(1.25, 1.25 * 26 / 200); propios.push(gCiu);
      RLJ.forEach((r, i) => { const tx = txCiu.clone(); tx.repeat.set(200 / 256, 26 / 96); tx.offset.set(28 / 256, 1 - (i * 32 + 29) / 96); tx.needsUpdate = true; texs.push(tx); const m = new T.Mesh(gCiu, new T.MeshBasicMaterial({ map: tx, transparent: true })); m.position.set(8.3, 7.55 - i * 1.35 - .66, ZS - .3); esc.add(m); propios.push(m.material); });
      function relojes(u) {   // u: cuánto va del día de bolsa (de 9:30 a 16:00 en Nueva York)
        const h0 = 9.5 + 6.5 * clamp(u, 0, 1);
        RLJ.forEach((r, i) => {
          const h = (h0 + r[1]) % 12, y = 7.55 - i * 1.35;
          ob.position.set(8.3, y, ZS - .29); ob.rotation.set(0, 0, -h / 12 * TAU); ob.scale.set(.05, .21, .02); ob.updateMatrix(); man.setMatrixAt(i * 2, ob.matrix);
          ob.rotation.set(0, 0, -(h % 1) * TAU); ob.scale.set(.035, .32, .02); ob.position.z = ZS - .28; ob.updateMatrix(); man.setMatrixAt(i * 2 + 1, ob.matrix);
        });
        ob.rotation.set(0, 0, 0); ob.scale.setScalar(1); man.instanceMatrix.needsUpdate = true;
      }
      relojes(0);
      const mesaM = new T.Mesh(fundeGeo(mesa), mLiso); mesaM.castShadow = mesaM.receiveShadow = true; esc.add(mesaM);
      { const mf = new T.Mesh(fundeGeo(fijo), mMate); mf.receiveShadow = true; esc.add(mf); const mp = new T.Mesh(fundeGeo(pared), mMate); mp.receiveShadow = true; mp.renderOrder = 1; esc.add(mp); const ms = new T.Mesh(fundeGeo(fijoS), mMate); ms.castShadow = ms.receiveShadow = true; esc.add(ms); }
      // los botones gigantes (se hunden al apretar), las luces de "dentro" y su brillo
      const gDomo = new T.SphereGeometry(.24, 22, 12, 0, TAU, 0, PI / 2);
      const domo = new T.InstancedMesh(gDomo, new T.MeshPhysicalMaterial({ roughness: .18, clearcoat: .8, clearcoatRoughness: .2, envMapIntensity: .8 }), n); domo.instanceMatrix.setUsage(T.DynamicDrawUsage); domo.castShadow = true; esc.add(domo);
      const gLuz = new T.SphereGeometry(.13, 16, 10, 0, TAU, 0, PI * .6);
      const luz = new T.InstancedMesh(gLuz, new T.MeshBasicMaterial({ toneMapped: false }), n); luz.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(luz);
      const cvHalo = lienzo(64, 64); { const c = cvHalo.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }
      const halo = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: textura(cvHalo), transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }), n); halo.instanceMatrix.setUsage(T.DynamicDrawUsage); halo.renderOrder = 3; esc.add(halo);
      P.forEach(p => { domo.setColorAt(p.i, col.set(p.j.col)); luz.setColorAt(p.i, col.set('#59606e')); halo.setColorAt(p.i, col.set(p.j.col)); });
      // pilas de monedas (cuando estás fuera) y el producto (cuando estás dentro), que crece o se encoge con lo que vale
      const NMON = 14, mMon = new T.MeshStandardMaterial({ color: '#ffc93d', metalness: .7, roughness: .3, envMapIntensity: 1.2, emissive: '#7a4300', emissiveIntensity: .3 });
      const mon = new T.InstancedMesh(new T.CylinderGeometry(.13, .13, .045, 18), mMon, n * NMON * 2); mon.instanceMatrix.setUsage(T.DynamicDrawUsage); mon.castShadow = true; mon.frustumCulled = false; esc.add(mon); propios.push(mMon);
      const icoD = P.map(p => { const m = new T.Mesh(ICO[SEL[0]], matIco(SEL[0])); m.position.set(XD[p.i] - .36, .94, .22); m.scale.setScalar(.001); m.castShadow = true; esc.add(m); return m; });

      /* ---------- muñecos ---------- */
      const gCor = fundeGeo((() => { const g = G(cil(.25, .22, .13, '#ffd23f', 14)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(at(cono(.07, .17, '#ffd23f', 6), Math.sin(a) * .2, .14, Math.cos(a) * .2), at(bola(.035, i & 1 ? '#e2463c' : '#19a79e', 6), Math.sin(a) * .2, .25, Math.cos(a) * .2)); } return g; })());
      propios.push(gCor);
      const PV = P.map(p => {
        const g = new T.Group(), porta = new T.Group(), fig = X.figura(p.j);
        fig.scale.setScalar(FS); porta.add(fig); g.add(porta); g.position.set(XD[p.i], ALT, ZF); esc.add(g);
        const cor = new T.Mesh(gCor, mOro), f = fig.fig; cor.visible = false; cor.castShadow = true;
        if (f && f.head) { cor.position.set(0, (fig.H || 1.8) - (f.headY || 1.3) - .05, -.02); cor.rotation.x = -.1; f.head.add(cor); }
        return { g, porta, fig, cor, s: 0, vs: 0, y: 0, vy: 0, gesto: '', golpe: 0, cabeza: 0, fiesta: 0, susto: 0, dom: 0, val: INI, val0: INI, gp: null, alto: (fig.H || 1.8) * FS + ALT, lum: 0 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };

      /* ---------- marcador, noticias, precio y letreros (no hay en la demostración del menú) ---------- */
      let reloj = null, relojN = null, actN = null, puntos = [], nw = null, notiE = null, notiT = 0, notiV = 0, precioE = null, cartelE = null, velo = null;
      const placas = [], flos = []; let iflo = 0;
      const botones = []; let tBot = 0;
      if (conDom) {
        if (!usos++) { hoja = MINI.el('style', null, CSS, document.head); }
        X.dom.classList.add('bo-raiz');
        velo = MINI.el('div', 'bo-velo', null, X.dom);
        precioE = MINI.el('div', 'bo-precio', '', X.dom); precioE.hidden = true;
        nw = MINI.el('div', 'bo-nw', null, X.dom);
        reloj = MINI.el('div', 'bo-reloj', null, X.dom); reloj.hidden = true;
        const sp = MINI.el('div', 'bo-ses', null, reloj); for (let i = 0; i < NS; i++) puntos.push(MINI.el('i', null, null, sp));
        actN = MINI.el('span', 'bo-act', ACT[SEL[0]].n, reloj);
        const sg = MINI.el('span', 'bo-seg', null, reloj); sg.innerHTML = SVG.reloj; relojN = MINI.el('b', null, String(DS), sg);
        P.forEach(p => {
          const e = MINI.el(p.hum ? 'button' : 'div', 'bo-placa' + (p.hum ? ' bo-hum' : ''), null, X.dom); if (p.hum) { e.type = 'button'; e.setAttribute('aria-label', 'Comprar o vender: ' + p.j.n); }
          e.style.setProperty('--c', p.j.col); e.hidden = true;
          const cor = MINI.el('i', 'bo-cor', null, e); cor.innerHTML = SVG.corona;
          const pos = MINI.el('span', 'bo-pos', '1.º', e), l1 = MINI.el('div', 'bo-l1', null, e); MINI.el('b', null, p.j.n, l1); const est = MINI.el('span', 'bo-est', 'FUERA', l1);
          const l2 = MINI.el('div', 'bo-l2', null, e); const ic = MINI.el('i', null, null, l2); ic.innerHTML = SVG.moneda; const val = MINI.el('b', 'bo-val', String(INI), l2), gp = MINI.el('span', 'bo-gp', '', l2);
          let tec = null, tecB = null;
          if (p.hum) {
            const tx = X.ent.textos(p.i); tec = MINI.el('div', 'bo-tecla', null, e);
            if (!tx.tactil) { MINI.el('kbd', null, tx.esq[0].acc, tec); } else { MINI.el('span', null, 'toca:', tec); e.classList.add('bo-tac'); }
            tecB = MINI.el('b', null, 'comprar', tec);
            const toca = ev => { ev.preventDefault(); ev.stopPropagation(); p.toque = true; };
            e.addEventListener('pointerdown', toca);
          }
          const cd = MINI.el('span', 'bo-cd', null, e), cdI = MINI.el('i', null, null, cd);
          placas.push({ h: 0, e, pos, est, val, gp, tecB, cdI, x: -1e4, y: -1e4, k: -1, v: -1, g: null, dentro: null, rk: -1, lider: false, op: '' });
        });
        for (let i = 0; i < 10; i++) { const f = MINI.el('div', 'bo-flo', null, X.dom), s = MINI.el('span', null, '', f); flos.push({ f, s }); }
      }
      function flota(x, y, z, txt, color, chico) {
        if (!conDom) return; const q = MINI.aPantalla(x, y, z, cam, W, Hh); if (!q[2]) return;
        const f = flos[iflo]; iflo = (iflo + 1) % flos.length;
        f.s.textContent = txt; f.s.style.color = color; f.f.className = 'bo-flo' + (chico ? ' bo-chico' : ''); f.f.style.transform = `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px)`; void f.f.offsetWidth; f.f.classList.add('bo-va');
      }
      function cartel(txt, clase, sub) { if (!conDom) return; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'bo-cartel' + (clase ? ' ' + clase : ''), null, X.dom); if (sub) MINI.el('small', null, sub, cartelE); cartelE.appendChild(document.createTextNode(txt)); }
      function destello(clase) { if (!velo) return; velo.className = 'bo-velo'; void velo.offsetWidth; velo.className = 'bo-velo ' + clase; }
      function noticia(tag, txt, clase, dura) {
        if (!conDom) return;
        if (notiE) { const v = notiE; v.classList.remove('bo-entra'); v.classList.add('bo-sale'); setTimeout(() => v.remove(), 360); }
        notiE = MINI.el('div', 'bo-noti bo-entra ' + clase, null, nw); MINI.el('span', 'bo-tag', tag, notiE); MINI.el('span', 'bo-txt', txt, notiE);
        notiT = dura;
      }

      /* ---------- cámara ---------- */
      const JG = { d: 24, y: 3.6, z: -1.6 }, EL = .1, camP = new T.PerspectiveCamera();
      const co = { az: 0, el: EL, d: 30, x: 0, y: 4, z: -1.6 }, m = Object.assign({}, co);
      // Busca desde dónde se ve la pantalla entera arriba (debajo del reloj) y los escritorios abajo, para cualquier forma de pantalla.
      function encuadra() {
        camP.fov = cam.fov; camP.aspect = cam.aspect; camP.updateProjectionMatrix();
        const tope = 1 - 2 * Math.min(.2, (Hh < 520 ? 44 : 66 * UIZ) / Hh), base = -1 + 2 * Math.min(.06, (Hh < 520 ? 8 : 14) / Hh), lado = .985, s = Math.sin(EL), c = Math.cos(EL);
        const abajo = [[-rowHalf, 0, .56], [rowHalf, 0, .56], [0, 0, .56]], arriba = [[-SW / 2 - BZ, SY + SH / 2 + BZ + .1, ZS], [SW / 2 + BZ, SY + SH / 2 + BZ + .1, ZS], [-SW / 2 + .95, SY + SH / 2 + BZ + 1.15, ZS]], lados = [[-SW / 2 - BZ - .3, SY, ZS], [SW / 2 + BZ + .3, SY, ZS], [-rowHalf - .3, 1, .5], [rowHalf + .3, 1, .5]];
        const mide = (D, yt) => {
          camP.position.set(0, yt + s * D, JG.z + c * D); camP.lookAt(0, yt, JG.z); camP.updateMatrixWorld(true);
          let ab = 9, ar = -9, la = 0;
          for (const q of abajo) { v3.set(q[0], q[1], q[2]).project(camP); ab = Math.min(ab, v3.y); }
          for (const q of arriba) { v3.set(q[0], q[1], q[2]).project(camP); ar = Math.max(ar, v3.y); }
          for (const q of lados) { v3.set(q[0], q[1], q[2]).project(camP); la = Math.max(la, Math.abs(v3.x)); }
          return [ab, ar, la];
        };
        const yDe = D => { let a = -10, b = 20; for (let i = 0; i < 30; i++) { const y = (a + b) / 2; if (mide(D, y)[0] < base) b = y; else a = y; } return (a + b) / 2; };
        let d0 = 8, d1 = 120;
        for (let i = 0; i < 30; i++) { const D = (d0 + d1) / 2, r = mide(D, yDe(D)); if (r[1] <= tope && r[2] <= lado) d1 = D; else d0 = D; }
        JG.d = d1; JG.y = yDe(d1);
        // si sobra espacio arriba (pantalla angosta), se sube todo un poco para que quede centrado
        const r = mide(JG.d, JG.y), sobra = tope - r[1];
        if (sobra > .02) { const meta = r[1] + sobra * .5; let a = JG.y - 8, b = JG.y; for (let i = 0; i < 26; i++) { const y = (a + b) / 2; if (mide(JG.d, y)[1] > meta) a = y; else b = y; } JG.y = (a + b) / 2; }
        // ¿caben los letreros uno al lado del otro? si no, se usan los compactos
        if (conDom && n > 1) { mide(JG.d, JG.y); v3.set(0, .46, .55).project(camP); const a0 = v3.x; v3.set(DX, .46, .55).project(camP); X.dom.classList.toggle('bo-apre', (v3.x - a0) / 2 * W < (Hh < 520 ? 128 : 186 * UIZ)); }
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .35; cam.position.y += (Math.random() - .5) * sac * .35; }
        cam.lookAt(co.x, co.y, co.z);
      }
      function camara(dt) {
        if (fase === 'podio') return;
        let vel = 2.4;
        if (fase === 'intro') { m.az = Math.sin(tv * .22 - .5) * .28; m.el = .16; m.d = JG.d * 1.12; m.x = 0; m.y = JG.y + .6; m.z = JG.z; vel = 4; }
        else if (fase === 'remate' && tRem > 1.4 && ganador) { const x = XD[ganador.i]; m.az = x * .012; m.el = .16; m.d = Math.max(8.5, JG.d * .42); m.x = x; m.y = 1.75; m.z = -.4; vel = 2; }
        else { m.az = 0; m.el = EL; m.d = JG.d; m.x = 0; m.y = JG.y; m.z = JG.z; }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (m.el - co.el) * k; co.d += (m.d - co.d) * k; co.x += (m.x - co.x) * k; co.y += (m.y - co.y) * k; co.z += (m.z - co.z) * k; co.az += MINI.angdif(co.az, m.az) * k;
        pose();
      }

      /* ---------- música: un pulso suave que se apura en la última sesión ---------- */
      const BAJO = [110, 110, 146.8, 110, 130.8, 130.8, 164.8, 130.8, 98, 98, 146.8, 98, 123.5, 123.5, 164.8, 146.8];
      const PENTA = [392, 440, 523.3, 587.3, 659.3, 784, 880, 1046.5];
      function musica(dt) {
        if (fase !== 'juego' || sub !== 'abierta') return; tComp -= dt; if (tComp > 0) return; if (tComp < -.5) tComp = 0;
        const ult = ses === NS - 1; tComp += ult ? .22 : .28; const k = comp++;
        if (k % 2 === 0) { const f = BAJO[(k >> 1) % 16] * (ult ? 1.122 : 1); son.tono(f, f, .2, 'triangle', .05); }
        if (k % 4 === 2) son.ruido(.03, 7000, 5000, ult ? .016 : .01, 2);
      }

      /* ---------- cada cuadro ---------- */
      const PRESS = { n: 10, col: ['#ffd23f', '#fff6c2', '#ffffff'], vel: 2.2, arriba: 2.4, tam: .09, vida: .45 };
      const GANA = { n: 22, col: ['#ffc93d', '#ffd23f', '#fff6c2', '#ffb52e'], vel: 3.2, arriba: 4.2, tam: .13, vida: .8 };
      const PIERDE = { n: 8, col: ['#ff6a55', '#ffffff'], vel: 1.6, arriba: 1.6, tam: .09, vida: .45 };
      const PAPEL = { n: 2, col: ['#fffaf0', '#f4e9d2', '#dff0e6', '#e3ecfb', '#fff0b8'], vel: 1.2, arriba: 0, tam: .1, vida: 3.6, g: 3.2, plano: true, rx: 1.6 };
      const CONF = { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.2, arriba: 1.4, tam: .12, vida: 2.2, g: 5, plano: true, rx: 2.5 };
      let tPapel = 0, papeles = 0, todoAncho = false, rk = P.map(p => p.i), toroS = 0, osoS = 0, campS = 0, perroS = 0;
      function cuadro(dt) {
        const jg = fase === 'juego', abierta = jg && sub === 'abierta';
        sac = Math.max(0, sac - dt * 2.6); nSon = 0;
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        // escala de la gráfica
        rango(false); const k = 1 - Math.exp(-dt * 3.2); R.lo += (R.lo0 - R.lo) * k; R.hi += (R.hi0 - R.hi) * k;
        // velas
        const sw = (X1 - X0) / NVE, salir = sub === 'cierre' ? clamp((tc - 1.2) / .7, 0, 1) : 0;
        for (let i = 0; i < VE.n; i++) {
          const o = Math.log(VE.o[i]), c = Math.log(VE.c[i]), hi = Math.log(VE.h[i]), lo = Math.log(VE.l[i]), up = c >= o, viva = i === VE.n - 1 && abierta;
          const yo = yP(o), yc = yP(c), hb = Math.max(.045, Math.abs(yc - yo)), e = 1 - suave(clamp(salir * 1.6 - i / NVE * .6, 0, 1));
          ob.position.set(xV(i), (yo + yc) / 2, .1); ob.scale.set(sw * .66 * e, hb * e, .16 * e + .001); ob.updateMatrix(); vCu.setMatrixAt(i, ob.matrix);
          ob.position.set(xV(i), (yP(hi) + yP(lo)) / 2, .06); ob.scale.set(.045 * e, Math.max(.02, yP(hi) - yP(lo)) * e, .04); ob.updateMatrix(); vMe.setMatrixAt(i, ob.matrix);
          const cc = Math.abs(c - o) < .002 ? CV[2] : up ? CV[0] : CV[1]; vCu.setColorAt(i, viva ? col.copy(cc).lerp(CV[2], .18 + .18 * Math.sin(tv * 10)) : cc); vMe.setColorAt(i, cc);
        }
        vCu.count = vMe.count = VE.n; vCu.instanceMatrix.needsUpdate = vMe.instanceMatrix.needsUpdate = true; if (vCu.instanceColor) vCu.instanceColor.needsUpdate = true; if (vMe.instanceColor) vMe.instanceColor.needsUpdate = true;
        // línea de apertura punteada, línea del precio y entradas
        const ya = yP(M.x0), yn = yP(M.x), dl = (X1 - X0) / NDA, vis = VE.n > 0 && salir < 1 ? 1 : 0;
        for (let i = 0; i < NDA; i++) { ob.position.set(X0 + (i + .5) * dl, ya, .03); ob.scale.set(dl * .5 * vis, .03, .01); ob.updateMatrix(); lin.setMatrixAt(i, ob.matrix); }
        const xn = VE.n ? xV(VE.n - 1) : X0;
        ob.position.set((X0 + X1 + .3) / 2, yn, .04); ob.scale.set((X1 - X0 + .3) * vis, .022, .01); ob.updateMatrix(); lin.setMatrixAt(ILN, ob.matrix);
        ob.position.set(xn + sw * .5, yn, .2); ob.scale.setScalar(.085 * (1 + .2 * Math.sin(tv * 8)) * vis); ob.updateMatrix(); pun.setMatrixAt(0, ob.matrix);
        P.forEach((p, q) => {
          const d = p.dentro && vis, ye = yP(Math.log(p.pE || 1)) + (q - (n - 1) / 2) * .02, xe = xV(p.kE);
          ob.position.set((xe + X1 + .25) / 2, ye, .05 + q * .002); ob.scale.set(d ? Math.max(.01, X1 + .25 - xe) : 0, .05, .01); ob.updateMatrix(); lin.setMatrixAt(IEN + p.i, ob.matrix);
          ob.position.set(xe, ye, .24); ob.scale.setScalar(d ? .13 : 0); ob.updateMatrix(); pun.setMatrixAt(1 + p.i, ob.matrix);
        });
        lin.instanceMatrix.needsUpdate = pun.instanceMatrix.needsUpdate = true;
        txCin.offset.x = (txCin.offset.x + dt * .09) % 1;
        if (abierta) relojes((ses + Math.min(1, ts / DS)) / NS);
        // escritorios: botones, luces, monedas y producto
        let nm = 0;
        for (const p of P) {
          const o = PV[p.i], x = XD[p.i];
          o.dom = Math.max(0, o.dom - dt * 4); const hund = o.dom > 0 ? Math.sin(o.dom * PI) : 0;
          ob.position.set(x + .26, .98 - hund * .06, .12); ob.scale.set(1, .72 - hund * .42, 1); ob.updateMatrix(); domo.setMatrixAt(p.i, ob.matrix);
          o.lum += ((p.dentro ? 1 : 0) - o.lum) * (1 - Math.exp(-dt * 10));
          const pul = p.dentro ? .85 + .15 * Math.sin(tv * 9 + p.i) : 0;
          ob.position.set(x + .95, .97, -.38); ob.scale.setScalar(1 + .08 * pul); ob.updateMatrix(); luz.setMatrixAt(p.i, ob.matrix); luz.setColorAt(p.i, col.copy(GRIS).lerp(PVc[p.i], o.lum));
          ob.position.set(x + .95, 1.02, -.3); ob.scale.setScalar((.95 + .35 * pul) * o.lum + .0001); ob.updateMatrix(); halo.setMatrixAt(p.i, ob.matrix);
          // valor que se muestra (se acerca suave)
          const v = valor(p); o.val += (v - o.val) * (1 - Math.exp(-dt * 12));
          if (!p.dentro) {
            const pila = Math.max(1, Math.min(NMON * 2, Math.round(o.val / 16)));
            for (let i = 0; i < pila; i++) { const sx = i < NMON ? 0 : .27, k2 = i % NMON; ob.position.set(x - .36 + sx - .13 * (i >= NMON), .955 + k2 * .046, .22 + (i >= NMON ? -.12 : 0)); ob.rotation.set(0, i * .7, (k2 % 3 - 1) * .02); ob.scale.setScalar(1); ob.updateMatrix(); mon.setMatrixAt(nm++, ob.matrix); }
            icoD[p.i].scale.setScalar(Math.max(.001, icoD[p.i].scale.x - dt * 4));
          } else {
            const s = .52 * Math.pow(clamp(v / Math.max(1, p.costo), .25, 3), 1.25), a = icoD[p.i].scale.x; icoD[p.i].scale.setScalar(a + (s - a) * (1 - Math.exp(-dt * 9)));
            icoD[p.i].rotation.y = Math.sin(tv * 1.3 + p.i) * .25;
          }
        }
        ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
        mon.count = nm; mon.instanceMatrix.needsUpdate = domo.instanceMatrix.needsUpdate = luz.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true; if (luz.instanceColor) luz.instanceColor.needsUpdate = true;
        // ranking en vivo
        for (let i = 1; i < n; i++) { const a = rk[i]; let j = i - 1; while (j >= 0 && valor(P[rk[j]]) < valor(P[a])) { rk[j + 1] = rk[j]; j--; } rk[j + 1] = a; }
        const lid = n > 1 && valor(P[rk[0]]) > valor(P[rk[1]]) + .5 && (jg || fase === 'remate') && (ses > 0 || ts > 1 || fase === 'remate') ? P[rk[0]] : null;
        // muñecos
        for (const p of P) {
          const o = PV[p.i], gp = p.dentro ? valor(p) - p.costo : 0, rel = p.dentro ? gp / Math.max(1, p.costo) : 0;
          o.vy -= 22 * dt; o.y = Math.max(0, o.y + o.vy * dt); if (o.y === 0) o.vy = 0; o.g.position.y = ALT + o.y;
          o.vs += (-200 * o.s - 14 * o.vs) * dt; o.s = clamp(o.s + o.vs * dt, -.35, .35); o.porta.scale.set(1 - o.s * .5, 1 + o.s, 1 - o.s * .5);
          o.golpe = Math.max(0, o.golpe - dt); o.fiesta = Math.max(0, o.fiesta - dt); o.cabeza = Math.max(0, o.cabeza - dt); o.susto = Math.max(0, o.susto - dt);
          let modo = false, cara = 'normal', mira = 0;
          if (fase === 'remate') { if (tRem > .5) { const ult = orden && orden[n - 1] === p.i && n > 2; modo = p === ganador ? 'festeja' : ult ? 'triste' : false; cara = p === ganador ? 'risa' : ult ? 'triste' : 'feliz'; if (ult && !o.cabeza) o.cabeza = 9; } }
          else if (o.fiesta > 0) { modo = 'festeja'; cara = 'risa'; }
          else if (o.susto > 0) { modo = 'cae'; cara = 'wow'; }
          else if (p.dentro) { cara = rel > .12 ? 'risa' : rel > .02 ? 'feliz' : rel < -.1 ? 'triste' : rel < -.02 ? 'wow' : 'normal'; modo = rel > .18 ? 'festeja' : false; mira = .25; }
          else { cara = sub === 'cierre' ? 'feliz' : 'normal'; mira = .3; }
          o.fig.anim(tv + p.i * .37, modo); gesto(o, cara);
          const f = o.fig.fig;
          if (f && f.head && !modo) { f.head.rotation.x += mira * .5; f.head.rotation.y += Math.sin(tv * .7 + p.i * 2) * .12; }
          if (f && f.arms) {
            if (o.cabeza > 0) { const q = Math.min(1, o.cabeza / .2); for (let s = 0; s < 2; s++) { const a = f.arms[s], sg = s ? -1 : 1; a.rotation.z += (sg * 2.75 - a.rotation.z) * q; a.rotation.x += (-.55 - a.rotation.x) * q; } if (f.head) f.head.rotation.x += .25 * q; }
            else if (o.golpe > 0) {   // levanta el brazo y le da al botón
              const u = 1 - o.golpe / GOLPE, w = Math.min(1, o.golpe / .1), a = f.arms[0];
              const ax = u < .38 ? -2.4 * suave(u / .38) : -2.4 + 1.3 * suave(clamp((u - .38) / .2, 0, 1));
              a.rotation.x += (ax - a.rotation.x) * w; a.rotation.z += (.08 - a.rotation.z) * w;
            }
          }
          o.cor.visible = p === lid && fase !== 'podio';
        }
        // el ícono grande del producto: salta al aparecer y se mece
        { const s = icoG.scale.x; icoV += (1.35 - s) * 90 * dt - icoV * 9 * dt; icoG.scale.setScalar(Math.max(.01, s + icoV * dt)); icoG.rotation.y = Math.sin(tv * .9) * .35; }
        // toro, oso, campana y perros
        toroS = Math.max(0, toroS - dt); osoS = Math.max(0, osoS - dt); campS = Math.max(0, campS - dt); perroS = Math.max(0, perroS - dt);
        toroM.position.y = 1.53 + Math.abs(Math.sin(toroS * 12)) * .32 * Math.min(1, toroS); toroM.rotation.z = Math.sin(toroS * 18) * .08 * Math.min(1, toroS);
        osoM.position.y = 1.53 + Math.abs(Math.sin(osoS * 10)) * .28 * Math.min(1, osoS); osoM.rotation.z = Math.sin(osoS * 15) * .08 * Math.min(1, osoS);
        camp.rotation.z = Math.sin(campS * 13) * .4 * Math.min(1, campS / 1.2);
        PERRO.forEach((m, q) => { m.position.y = Math.abs(Math.sin((perroS + q * .1) * 11)) * .4 * Math.min(1, perroS); m.scale.y = 1.1 * (1 + .02 * Math.sin(tv * 3 + q)); COLA[q].rotation.y = Math.sin(tv * (perroS > 0 ? 22 : 9) + q) * .7; });
        // papelitos que vuelan
        if (papeles > 0) { papeles -= dt; tPapel -= dt; if (tPapel <= 0) { tPapel = .05; const lado = Math.random() < .5 ? -1 : 1; ch.emite(todoAncho ? (Math.random() * 2 - 1) * 9 : lado * (7.4 + Math.random() * 2.6), 8.5, -2 + (Math.random() - .5) * 2.4, PAPEL); } }
        if (fase === 'remate' && tRem > 1.4 && ganador) {
          if (!dijo) { dijo = true; ui.aviso('¡' + ganador.j.n + ' terminó con ' + Math.round(ganador.cash) + ' monedas!', ganador.j.col, 2400); son.notas([523, 659, 784, 1047], .1, 'triangle', .12); }
          tConf -= dt; if (tConf <= 0) { tConf = .08; ch.emite(XD[ganador.i], 4.5, ZF, CONF); }
        }
        // marcador
        if (conDom) {
          if (jg && relojN) {
            const sg = sub === 'abierta' ? Math.max(0, Math.ceil(DS - ts)) : 0;
            if (sg !== ultSeg) { ultSeg = sg; relojN.textContent = sg; const u = sub === 'abierta' && sg <= 3 && sg > 0; reloj.classList.toggle('bo-ult', u); if (u) son.tono(880, 880, .11, 'square', .06); }
          }
          P.forEach((p, q) => {
            const pl = placas[q], o = PV[p.i], qq = MINI.aPantalla(XD[p.i], .46, .55, cam, W, Hh);
            if (!pl.h && !pl.e.hidden) pl.h = pl.e.getBoundingClientRect().height;
            qq[1] = Math.min(qq[1], Hh - pl.h / 2 - 5);
            if (Math.abs(qq[0] - pl.x) > .4 || Math.abs(qq[1] - pl.y) > .4) { pl.x = qq[0]; pl.y = qq[1]; const tr = `translate(${(qq[0] / UIZ).toFixed(1)}px, ${(qq[1] / UIZ).toFixed(1)}px) translate(-50%, -50%)`; pl.e.style.transform = tr; pl.e.style.setProperty('--tr', tr); }
            const vv = Math.round(o.val); if (vv !== pl.v) { pl.v = vv; pl.val.textContent = vv; }
            if (pl.dentro !== p.dentro) { pl.dentro = p.dentro; pl.e.classList.toggle('bo-in', p.dentro); pl.est.textContent = p.dentro ? 'DENTRO' : 'FUERA'; if (pl.tecB) pl.tecB.textContent = p.dentro ? 'vender' : 'comprar'; }
            const g = p.dentro ? Math.round(valor(p) - p.costo) : null;
            if (g !== pl.g) { pl.g = g; pl.gp.textContent = g === null ? '' : (g > 0 ? '+' : g < 0 ? '−' : '±') + Math.abs(g); pl.gp.className = 'bo-gp' + (g === null ? '' : g >= 0 ? ' bo-sube' : ' bo-baja'); }
            let r = 0; const vp = Math.round(o.val); for (const q2 of P) if (Math.round(PV[q2.i].val) > vp) r++; if (r !== pl.rk) { pl.rk = r; pl.pos.textContent = (r + 1) + '.º'; }
            const li = p === lid; if (li !== pl.lider) { pl.lider = li; pl.e.classList.toggle('bo-lider', li); }
            const kk = Math.round((1 - p.cd / ESPERA) * 20) / 20; if (kk !== pl.k) { pl.k = kk; pl.cdI.style.transform = 'scaleX(' + kk + ')'; }
          });
          // precio junto a la gráfica
          if (precioE) {
            const vis2 = VE.n > 0 && (jg || fase === 'remate') && salir < .5;
            if (vis2) { pan.updateMatrixWorld(); v3.set(X1 + .3, yn, .1); pan.localToWorld(v3); const q = MINI.aPantalla(v3.x, v3.y, v3.z, cam, W, Hh); precioE.style.transform = `translate(${(q[0] / UIZ).toFixed(1)}px, ${(q[1] / UIZ).toFixed(1)}px) translate(0, -50%)`; const txt = M.p.toFixed(1); if (precioE.textContent !== txt) precioE.textContent = txt; precioE.classList.toggle('bo-rojo', M.x < M.x0 - .002); }
            if (precioE.hidden === vis2) precioE.hidden = !vis2;
          }
          // la noticia vive un rato debajo del encabezado
          if (nw) { pan.updateMatrixWorld(); v3.set(0, SH / 2 - .45, .1); pan.localToWorld(v3); const q = MINI.aPantalla(v3.x, v3.y, v3.z, cam, W, Hh); if (Math.abs(q[1] - notiV) > .5) { notiV = q[1]; nw.style.top = q[1].toFixed(1) + 'px'; } }
          if (notiE && notiT > 0) { notiT -= dt; if (notiT <= 0) { const v = notiE; notiE = null; v.classList.remove('bo-entra'); v.classList.add('bo-sale'); setTimeout(() => v.remove(), 360); } }
          // los botones redondos del celular dicen qué hacen
          tBot -= dt;
          if (tBot <= 0 && botones.length < Math.min(2, hum.length)) { tBot = .4; const l = X.dom.querySelectorAll('.mn-emb'); for (let i = botones.length; i < l.length && i < hum.length; i++) botones.push({ b: l[i], p: hum[i], op: '' }); }
          for (const bt of botones) { const op = !abierta ? 'espera' : bt.p.dentro ? 'vende' : 'compra'; if (op !== bt.op) { bt.op = op; bt.b.dataset.op = op; bt.b.dataset.t = op === 'espera' ? '…' : op === 'vende' ? 'VENDER' : 'COMPRAR'; } }
        }
        // sonido del mercado: una nota por vela, más aguda cuanto más alto está el precio
        if (abierta && VE.n - 1 !== kBlip) {
          kBlip = VE.n - 1;
          if (kBlip > 0) { const u = clamp((M.x - R.lo) / (R.hi - R.lo), 0, 1), f = PENTA[Math.round(u * (PENTA.length - 1))], up = VE.c[kBlip - 1] >= VE.o[kBlip - 1]; son.tono(f, f * (up ? 1.02 : .98), .09, 'sine', .028); }
        }
        musica(dt); ch.tick(dt); camara(dt);
      }

      /* ---------- el final: cada quien sobre la barra de lo que juntó ---------- */
      let pod = null;
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); pod.g.position.set(0, 0, 1.6);
        if (reloj) reloj.hidden = true; if (precioE) precioE.hidden = true; placas.forEach(pl => { pl.e.hidden = true; }); if (cartelE) { cartelE.remove(); cartelE = null; } if (notiE) { notiE.remove(); notiE = null; }
        P.forEach(p => { PV[p.i].g.visible = false; PV[p.i].cor.visible = false; icoD[p.i].visible = false; });
        mon.count = 0; mesaM.visible = false; domo.visible = luz.visible = halo.visible = false; PERRO.forEach(m => { m.visible = false; });
        const xs = [[-1.4, 1.4], [0, -2.7, 2.7], [-1.35, -4.05, 1.35, 4.05]][ord.length - 2] || [0], mx = Math.max(...ord.map(i => P[i].cash));
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.5;
        ord.forEach((pi, k) => {
          const p = P[pi], o = PV[pi], x = xs[k], h = .45 + 2.5 * Math.pow(Math.max(0, p.cash) / Math.max(1, mx), 2), up = p.cash >= INI;
          const bar = new T.Mesh(KIT.rboxGeo(1.7, h, 1.3, .12, 3), new T.MeshStandardMaterial({ color: up ? '#2ee08a' : '#ff4f63', roughness: .3, envMapIntensity: .7, emissive: up ? '#0a5a2c' : '#5a0a14', emissiveIntensity: .25 }));
          bar.position.set(x, h / 2, 0); bar.castShadow = bar.receiveShadow = true; pod.g.add(bar);
          const tapa = new T.Mesh(KIT.rboxGeo(1.84, .14, 1.44, .3, 3), new T.MeshStandardMaterial({ color: k === 0 ? '#ffc531' : '#fff7ec', metalness: k === 0 ? .7 : 0, roughness: .3, envMapIntensity: 1.1, emissive: k === 0 ? '#8a4e00' : '#000000', emissiveIntensity: .3 }));
          tapa.position.set(x, h + .07, 0); tapa.castShadow = true; pod.g.add(tapa);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.15); o.fig.position.set(x, h + .14, .1); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; co.el = -.02; co.z = 1.6; co.y = 2.6; sac = 0; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) { const fr = Math.min(.46, (pod.items.length * 48 + 174) / Hh); co.x = 0; co.d = Math.max(10.5, (pod.ancho + .5) / (tf * asp)); co.y = Math.max(.5, co.d * tf * (.9 - 2 * fr)); co.el = Math.asin(clamp((2.5 - co.y) / co.d, -.2, .4)); pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(10.5, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 2.6; co.el = -.02; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 15, 8.5, 1 + (Math.random() - .5) * 4, CONF); }
        for (const it of pod.items) {
          const o = it.o;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else { o.fig.anim(tv + it.k, false); gesto(o, it.k === 1 ? 'feliz' : 'normal'); const f = o.fig.fig; if (it.k === 1 && f && f.arms) f.arms[0].rotation.z = 2.4 + .2 * Math.sin(tv * 9); }
        }
        encPodio();
      }

      const PVc = P.map(p => new T.Color(p.j.col)), GRIS = new T.Color('#59606e');
      function campana() { campS = 1.6; son.tono(1046.5, 1046.5, 1.3, 'sine', .11); son.tono(2093, 2093, .7, 'sine', .04); son.tono(1568, 1568, 1, 'triangle', .04); son.tono(1046.5, 1046.5, 1.1, 'sine', .09, .32); son.tono(2093, 2093, .6, 'sine', .035, .32); }

      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; placas.forEach(pl => { pl.h = 0; pl.x = -1e4; }); UIZ = clamp(Math.min(w / 1366, h / 768), 1, 1.35); if (conDom) X.dom.style.setProperty('--bo-z', UIZ.toFixed(3)); cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase !== 'intro' && fase !== 'podio') { Object.assign(co, { az: 0, el: EL, d: JG.d, x: 0, y: JG.y, z: JG.z }); pose(); } else if (fase === 'intro') { camara(0); Object.assign(co, m); pose(); } else if (pod) encPodio(); },
        muestra() { if (reloj) reloj.hidden = false; placas.forEach(pl => { pl.e.hidden = false; }); },
        prepara(s) { pintaEnc(s); pintaCinta(s); rango(true); },
        abre(s) {
          pintaEnc(s); pintaCinta(s); rango(true); kBlip = -1;
          icoG.geometry = ICO[SEL[s]]; icoG.material = matIco(SEL[s]); icoG.scale.setScalar(.01); PV.forEach((o, i) => { icoD[i].geometry = ICO[SEL[s]]; icoD[i].material = matIco(SEL[s]); });
          if (actN) actN.textContent = ACT[SEL[s]].n;
          puntos.forEach((e, i) => { e.className = i < s ? 'bo-ya' : i === s ? 'bo-on' : ''; });
          campana(); papeles = Math.max(papeles, .6);
          if (s > 0) cartel(ACT[SEL[s]].n, 'bo-blanco', s === NS - 1 ? '¡Última sesión!' : 'Sesión ' + (s + 1));
        },
        cierra(s) {
          campana(); papeles = 1.2;
          if (s < NS - 1) cartel('¡Cierre!', 'bo-blanco', 'Se vende todo');
        },
        final() { cartel('¡Cierra la bolsa!', 'bo-blanco'); papeles = 3; todoAncho = true; dijo = false; if (reloj) { reloj.classList.remove('bo-ult'); relojN.textContent = '0'; } son.notas([784, 659, 523, 784, 1047], .1, 'triangle', .08); },
        noticia(e) {
          const tag = e.tipo === 'rum' ? 'Rumor' : e.tipo === 'conf' ? 'Confirmado' : e.tipo === 'falso' ? 'Falso' : e.tipo === 'crash' ? '¡Desplome!' : 'Noticia', cl = e.tipo === 'not' ? '' : 'bo-' + e.tipo;
          noticia(tag, e.txt, cl, e.tipo === 'rum' ? 3 : 3.6);
          for (let i = 0; i < 3; i++) son.tono(1500, 1500, .045, 'square', .028, i * .075);
          if (e.tipo === 'crash') { sac = Math.max(sac, 1); destello('bo-rojo'); osoS = 2.4; perroS = 1.2; papeles = 2; son.tono(600, 80, .8, 'sawtooth', .07); son.ruido(.7, 1400, 200, .12, .7); }
        },
        racha(d) {
          if (d > 0) { cartel('¡Rally!', 'bo-verde'); destello('bo-verde'); toroS = 2.2; perroS = 1; son.notas([523, 659, 784, 1047], .06, 'triangle', .1); }
          else { cartel('¡Desplome!', 'bo-rojo'); destello('bo-rojo'); osoS = 2.2; sac = Math.max(sac, .6); papeles = Math.max(papeles, 1.4); son.tono(500, 110, .6, 'sawtooth', .06); son.ruido(.5, 1200, 300, .08, .7); }
        },
        compra(p) {
          const o = PV[p.i]; o.dom = 1; o.golpe = GOLPE; o.vs -= 2.2; o.cabeza = 0;
          ch.emite(XD[p.i] + .26, 1.05, .12, PRESS); flota(XD[p.i], o.alto + .45, ZF, '¡Compra!', p.j.col, true);
          if (nSon++ < 2) { const v = p.hum ? 1 : .5; son.notas([523, 784], .055, 'triangle', .09 * v); son.ruido(.05, 3200, 2200, .05 * v, 2); }
        },
        vende(p, g, auto) {
          const o = PV[p.i], x = XD[p.i]; if (!auto) { o.dom = 1; o.golpe = GOLPE; } o.vs += 2.6;
          const r = Math.round(g), txt = (r > 0 ? '+' : r < 0 ? '−' : '±') + Math.abs(r);
          flota(x, o.alto + .45, ZF, txt, g >= 0 ? '#ffd84a' : '#ff6a55');
          const pl = placas[p.i]; if (pl) { pl.e.classList.remove('bo-gana', 'bo-pierde'); void pl.e.offsetWidth; pl.e.classList.add(g >= 0 ? 'bo-gana' : 'bo-pierde'); }
          if (g >= 0) { o.fiesta = g > p.costo * .08 ? 1.4 : .7; o.cabeza = 0; o.vy = 3.4; ch.emite(x - .36, 1.2, .22, GANA); if (nSon++ < 2) { const v = p.hum ? 1 : .55; son.ruido(.09, 5200, 8000, .06 * v, 3); son.notas([1318.5, 1760, 2093], .05, 'triangle', .09 * v); } }
          else { o.cabeza = g < -p.costo * .06 ? 1.5 : .9; o.fiesta = 0; ch.emite(x - .36, 1.2, .22, PIERDE); if (nSon++ < 2) { const v = p.hum ? 1 : .55; son.tono(392, 185, .45, 'triangle', .1 * v); } }
        },
        espera(p) { const pl = placas[p.i]; if (pl) { pl.e.classList.remove('bo-no'); void pl.e.offsetWidth; pl.e.classList.add('bo-no'); } son.tono(170, 150, .08, 'square', .03); },
        cierraTodo() {
          ch.cierra(); texs.forEach(x => x.dispose()); propios.forEach(x => x.dispose()); esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc);
          if (conDom) { [reloj, precioE, nw, cartelE, velo].forEach(e => e && e.remove()); placas.forEach(pl => pl.e.remove()); flos.forEach(f => f.f.remove()); X.dom.classList.remove('bo-raiz', 'bo-apre'); X.dom.style.removeProperty('--bo-z'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista(); V.prepara(0);
      if (!X.demo) {
        X.ui.intro({ titulo: 'Compra Barato, Vende Caro', regla: 'Empiezas con 100 monedas. Toca tu botón para comprar y otra vez para vender: gana quien termine con más.', accion: 'comprar / vender', pista: 'Las noticias salen justo antes de que el precio se mueva. Ojo: los rumores pueden ser falsos. Cada operación cuesta 1 moneda.', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestra(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (rg) {
          const ley = MINI.el('div', 'bo-ley'); rg.after(ley);
          [['sube', 'Si sube', 'y estás dentro, ganas'], ['baja', 'Si baja', 'mejor estar fuera'], ['noticia', 'Noticias', 'avisan antes del cambio'], ['rumor', 'Rumores', 'a veces son falsos']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
          // aquí no hay que moverse: se quita la fila de "moverte" y se ajusta lo del dedo y el mando
          cj.querySelectorAll('.mn-teclas').forEach(d => { const f = d.querySelector('.mn-fila'); if (f && d.querySelectorAll('.mn-fila').length > 1) f.remove(); });
          cj.querySelectorAll('.mn-nota').forEach(nt => { nt.textContent = nt.textContent.replace('palanca y botón A', 'botón A').replace('arrastra y toca el botón', 'toca el botón redondo'); });
        }
      } else V.muestra();
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) V.cierraTodo(); },
      dev: {
        P, M, EV, VE, SEL, NIV, cam, get fase() { return fase; }, get t() { return t; }, get ts() { return ts; }, get ses() { return ses; }, get sub() { return sub; }, get orden() { return orden; }, get hecho() { return hecho; },
        get pausa() { return pausa; }, set pausa(v) { pausa = !!v; }, get marca() { return P.map(p => Math.round(valor(p))); },
        opera(i) { return opera(P[i]); }, salta(s) { ts = clamp(s, 0, DS - .05); }
      }
    };
  }
})();
