'use strict';
/* Minijuego "Lluvia de Monedas".
   Una plaza chica de La Altura, la ciudad alta de la isla. Las cabinas del teleférico pasan por arriba y van soltando cosas:
   monedas (valen 1), bolsas (valen 5) y macetas (te marean y se te caen 3 monedas). Las macetas son pocas (unas 45 por partida, antes
   eran casi 100): caen sueltas, en ráfagas, en filas con huecos que barren la plaza o en cerco alrededor de una bolsa, y cada una
   avisa con su marca roja en el piso casi dos segundos antes de caer.
   Tres veces por partida una cabina se detiene y baja una piñata mexicana de siete picos colgada de una cuerda: se columpia
   bajito sobre la plaza y se le pega con el botón. Cada tantos golpes se le cae un pico (con una moneda) y al último revienta en
   monedas y dulces; quien da el golpe final se lleva 3 monedas más.
   Un solo botón: cerca de la piñata le pegas; lejos, es un empujón: si le das a alguien, le robas una moneda y se le caen dos.
   Dura 45 segundos y los últimos 10 son la "lluvia dorada". Gana quien junte más; si hay empate, quien llegó primero a esa cantidad. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const AX = 8.4, AZ = 4.4, RC = 2.3;                   // hasta dónde llega el centro de un jugador (media plaza) y el radio de las esquinas
  const BX = AX + .95, BZ = AZ + .95, RB = RC + .95;    // el piso de la plaza, un poco más grande
  const RP = .46, VEL = 6.3, AGIL = 13;                 // radio de un jugador, su velocidad y qué tan pronto la alcanza
  const EMB_V = 15, EMB_T = .2, EMB_CD = 1.8, EMB_R = 1.2;   // empujón: velocidad, cuánto dura, cuánto tarda en recargar y a qué distancia pega
  const TROPIEZO = .75, MAREO = 1.3;                    // segundos sin control tras un empujón y tras un macetazo
  const ROBA = 1, TIRA_EMP = 2, TIRA_MAC = 3;           // empujón: le robas 1 y se le caen 2; macetazo: se te caen 3
  const DUR = 45, ORO = 10;                             // segundos de partida; los últimos ORO son la lluvia dorada
  const PASO = 1 / 120;
  const MONEDA = 0, BOLSA = 1, MACETA = 2;
  const CAE = [{ T: 1.85, g: 6 }, { T: 1.4, g: 10 }, { T: 1.7, g: 7 }];   // cuánto tarda en caer cada cosa (lo que dura su marca) y con qué gravedad
  const HA = 1.75, RA = .82;                            // una moneda se atrapa en el aire cuando baja de HA y estás a menos de RA
  const RG = .78;                                       // a esta distancia se recoge lo que está en el suelo
  const HM = 1.95, RM = .74;                            // lo mismo para el golpe de una maceta
  const VIDA = [5, 4];                                  // segundos que aguantan en el suelo una moneda y una bolsa
  const XP = BX + 2.05, XW = 26, NCAB = 8;              // dónde están los pilones, hasta dónde llega el recorrido y cuántas cabinas lleva cada cable
  const LIN = [{ z: -4.55, y: 7.6, s: 1, v: 2.2 }, { z: -.7, y: 8.6, s: -1, v: 2.6 }];   // los dos cables: dónde pasan, a qué altura, hacia dónde y qué tan rápido
  const FN = [0, 0, .66, .84, 1];                       // con menos jugadores cae menos
  // La piñata cuelga de una cabina del cable de adelante (PL). BAJA = segundos que tarda en bajar; PIN_Y = altura de su centro;
  // ALC = a qué distancia (en el piso) se le alcanza a pegar; ALC2 = de un poco más lejos, el golpe da un pasito hacia ella;
  // GOL_CD = cada cuánto se puede pegar; IMP = cuánto la mueve un golpe; BONO = premio del golpe final; PIN_MAX = si nadie la rompe, revienta sola.
  const PL = 1, BAJA = 1.1, PIN_Y = 3.7, PIN_R = .5, ALC = 1.5, ALC2 = 1, GOL_CD = .45, GOL_T = .3, IMP = 2.3, BONO = 3, PIN_MAX = 16;
  const PIN_G = [0, 0, 14, 19, 24], PIN_M = [0, 0, 10, 12, 14];   // golpes que aguanta y monedas que suelta al reventar, según cuántos juegan
  // Máquinas: fácil, normal y difícil. react = cada cuánto deciden; punt = cuánto fallan el punto al que van; var = qué tan mal comparan lo que hay;
  // torpe = a veces van por cualquier cosa; pausa = a veces se quedan pensando; calc = saben si llegan a tiempo; mira = toman en cuenta a los rivales;
  // ojo = cuántas macetas ven; antes = con cuánta anticipación las toman en cuenta; emb = ganas de empujar a quien trae monedas; calma = segundos entre un
  // empujón y otro; botin = monedas que debe traer el rival; desvia = empujan a quien les va a ganar una bolsa; salto = usan el empujón para llegar antes;
  // pinV = ganas de ir a la piñata; ritmo = cada cuánto le pegan; alc = qué tan lejos creen que la alcanzan.
  const NIV = [
    { react: .3, punt: .5, var: .7, torpe: .1, pausa: .07, calc: 1, mira: .3, ojo: .68, antes: .8, emb: .15, calma: 7, botin: 3, desvia: 0, salto: 0, pinV: .8, ritmo: .8, alc: .35 },
    { react: .24, punt: .3, var: .35, torpe: .05, pausa: .03, calc: 1, mira: .6, ojo: .82, antes: 1.05, emb: .25, calma: 5.5, botin: 4, desvia: .18, salto: .3, pinV: 1, ritmo: .62, alc: 0 },
    { react: .2, punt: .16, var: .18, torpe: 0, pausa: 0, calc: 1, mira: .8, ojo: .93, antes: 1.3, emb: .4, calma: 4.5, botin: 3, desvia: .35, salto: .6, pinV: 1.1, ritmo: .52, alc: -.05 }
  ];
  const yCable = (L, x) => { const a = Math.abs(x); return a <= XP ? L.y - .42 * (1 - a * a / (XP * XP)) : L.y - (a - XP) * .16; };

  // el dibujito de la piñata para la tarjeta de inicio: estrella de siete picos con sus borlas
  const svgPin = (() => {
    const cs = ['#ff4fa3', '#ffd23f', '#3b9cf2', '#36c46b', '#ff8a2e', '#9b5de5', '#3b9cf2'], f = v => v.toFixed(1);
    let s = '<svg viewBox="0 0 40 40"><path d="M20 .5V9" stroke="#a07a52" stroke-width="1.8" stroke-linecap="round"/>';
    for (let i = 0; i < 7; i++) {
      const a = PI + i * TAU / 7, tip = [20 + Math.sin(a) * 17.5, 21.5 - Math.cos(a) * 17.5], b1 = [20 + Math.sin(a - .42) * 6, 21.5 - Math.cos(a - .42) * 6], b2 = [20 + Math.sin(a + .42) * 6, 21.5 - Math.cos(a + .42) * 6];
      s += `<path d="M${f(b1[0])} ${f(b1[1])}L${f(tip[0])} ${f(tip[1])}L${f(b2[0])} ${f(b2[1])}z" fill="${cs[i]}" stroke="#43342c" stroke-width="1.3" stroke-linejoin="round"/>`;
      s += `<circle cx="${f(tip[0])}" cy="${f(tip[1])}" r="1.9" fill="${cs[(i + 3) % 7]}" stroke="#43342c" stroke-width="1"/>`;
    }
    return s + '<circle cx="20" cy="21.5" r="7.6" fill="#ff4fa3" stroke="#43342c" stroke-width="1.3"/><path d="M13.3 19.2h13.4M12.6 23.6h14.8" stroke="#ffd23f" stroke-width="2.4"/></svg>';
  })();
  const SVG = {
    moneda: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#ffc93d" stroke="#b77700" stroke-width="3"/><circle cx="20" cy="20" r="9.5" fill="none" stroke="#fff3b0" stroke-width="2.6"/></svg>',
    bolsa: '<svg viewBox="0 0 40 40"><path d="M14 8l3 6h6l3-6c-4 2-8 2-12 0z" fill="#e0b074" stroke="#8a5a2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M13 15c-6 6-8 12-6 17 1 3 4 4 13 4s12-1 13-4c2-5 0-11-6-17z" fill="#e0b074" stroke="#8a5a2b" stroke-width="2.5"/><rect x="12.5" y="12.5" width="15" height="4.5" rx="2.2" fill="#d94a3a"/><circle cx="20" cy="26.5" r="5.6" fill="#ffc93d" stroke="#b77700" stroke-width="2"/></svg>',
    maceta: '<svg viewBox="0 0 40 40"><path d="M20 17V9" stroke="#2f9159" stroke-width="3" stroke-linecap="round"/><ellipse cx="14.5" cy="12.5" rx="4.4" ry="2.4" fill="#3fae5a" transform="rotate(25 14.5 12.5)"/><ellipse cx="25.5" cy="12.5" rx="4.4" ry="2.4" fill="#3fae5a" transform="rotate(-25 25.5 12.5)"/><circle cx="20" cy="7" r="4.6" fill="#ff6fa5"/><path d="M11.5 21h17l-2.6 14.5H14.1z" fill="#d2693c" stroke="#8f3f1f" stroke-width="2.5" stroke-linejoin="round"/><rect x="9" y="16.5" width="22" height="6" rx="2.5" fill="#e58555" stroke="#8f3f1f" stroke-width="2.5"/></svg>',
    pinata: svgPin,
    corona: '<svg viewBox="0 0 26 20"><path d="M3 17L1.6 5.5l6.4 4.6L13 2l5 8.1 6.4-4.6L23 17z" fill="#ffc93d" stroke="#b77700" stroke-width="2" stroke-linejoin="round"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 9.3v4.2l2.8 1.8M9.4 2.6h5.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const CSS = `
.ll-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 9px; animation: ll-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.ll-lado { display: flex; gap: 9px; }
.ll-j { position: relative; display: flex; align-items: center; gap: 7px; background: var(--pan); border-radius: 99px; padding: 6px 15px 11px 10px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(110, 60, 30, .18); transition: background .25s, box-shadow .25s; }
.ll-j > b { font-size: 16.5px; white-space: nowrap; max-width: 96px; overflow: hidden; text-overflow: ellipsis; }
.ll-pto { flex: none; display: block; width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.ll-mon { display: flex; align-items: center; gap: 4px; margin-left: 4px; }
.ll-mon svg { display: block; width: 23px; height: 23px; }
.ll-num { font: 600 27px/1 Fredoka, Nunito, sans-serif; min-width: 1.22em; text-align: right; font-variant-numeric: tabular-nums; }
.ll-cd { position: absolute; left: 36px; right: 16px; bottom: 5px; height: 4px; border-radius: 4px; background: #eadbcd; overflow: hidden; }
.ll-cd i { display: block; height: 100%; background: var(--c); transform-origin: left; transition: transform .08s linear; }
.ll-cor { position: absolute; left: 3px; top: -13px; width: 27px; height: 21px; transform: rotate(-16deg) scale(0); transition: transform .28s cubic-bezier(.2, 1.7, .4, 1); }
.ll-cor svg { display: block; width: 100%; height: 100%; filter: drop-shadow(0 2px 0 rgba(120, 70, 0, .35)); }
.ll-j.ll-lider { background: #fff3c9; box-shadow: 0 3px 0 #f0d98a, 0 8px 18px rgba(110, 60, 30, .18); }
.ll-j.ll-lider .ll-cor { transform: rotate(-16deg) scale(1); }
.ll-j.ll-mas .ll-num { animation: ll-mas .3s cubic-bezier(.2, 1.6, .4, 1); }
.ll-j.ll-menos .ll-num { animation: ll-menos .42s; }
.ll-reloj { display: flex; align-items: center; justify-content: center; gap: 6px; min-width: 98px; background: #43342c; color: #fff; border-radius: 99px; padding: 7px 18px 9px 13px; box-shadow: 0 3px 0 #1f1713, 0 8px 18px rgba(60, 30, 10, .25); font: 600 30px/1 Fredoka, Nunito, sans-serif; font-variant-numeric: tabular-nums; }
.ll-reloj svg { display: block; width: 24px; height: 24px; }
.ll-reloj.ll-oro { background: linear-gradient(#ffdc64, #ffb52e); color: #43342c; box-shadow: 0 3px 0 #c98300, 0 8px 22px rgba(255, 170, 0, .5); animation: ll-late .5s ease-in-out infinite; }
.ll-reloj.ll-ult { background: linear-gradient(#ff7a5c, #e2412f); color: #fff; box-shadow: 0 3px 0 #a02416, 0 8px 22px rgba(226, 65, 47, .5); animation-duration: .34s; }
.ll-brillo { position: absolute; inset: 0; box-shadow: inset 0 0 110px 30px rgba(255, 190, 40, .5); opacity: 0; transition: opacity .9s; }
.ll-brillo.ll-on { opacity: 1; animation: ll-brilla .8s ease-in-out infinite alternate; }
.ll-cartel { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); font: 600 min(clamp(52px, 14vh, 124px), 13vw)/1 Fredoka, Nunito, sans-serif; color: #ffd23f; -webkit-text-stroke: 10px #43342c; paint-order: stroke fill; text-shadow: 0 9px 0 rgba(67, 52, 44, .3); white-space: nowrap; animation: ll-cartel 1.9s cubic-bezier(.2, 1.4, .4, 1) both; }
@media (max-aspect-ratio: 3/4) { .ll-cartel { white-space: normal; width: 94vw; text-align: center; text-wrap: balance; } }
.ll-cartel.ll-blanco { color: #fff; }
.ll-dale { position: absolute; left: 50%; top: max(122px, 16%); transform: translateX(-50%); display: flex; gap: .3em; font: 600 clamp(34px, 7.2vh, 62px)/1 Fredoka, Nunito, sans-serif; white-space: nowrap; pointer-events: none; animation: ll-dale .5s cubic-bezier(.2, 1.6, .4, 1) both; }
.ll-pinon .mn-nom:not(.ll-yo) { opacity: .5; }
.ll-dale b { display: block; -webkit-text-stroke: 8px #43342c; paint-order: stroke fill; text-shadow: 0 6px 0 rgba(67, 52, 44, .3); animation: ll-brinca .76s ease-in-out infinite; }
.ll-dale b:nth-child(1) { color: #ff4fa3; }
.ll-dale b:nth-child(2) { color: #ffd23f; animation-delay: .13s; }
.ll-dale b:nth-child(3) { color: #43c1ff; animation-delay: .26s; }
.ll-dale.ll-pum { animation: ll-pum .24s cubic-bezier(.2, 1.6, .4, 1); }
.ll-dale.ll-fuera { animation: ll-fuera .32s ease-in forwards; }
.ll-ley { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 640px; }
.ll-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px 8px; box-shadow: 0 3px 0 var(--borde); }
.ll-ley svg { display: block; width: 42px; height: 42px; }
.ll-ley b { font-size: 15.5px; line-height: 1.15; }
.ll-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.ll-raiz .mn-aviso { top: max(78px, calc(env(safe-area-inset-top, 0px) + 68px)); }
@keyframes ll-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes ll-mas { 0% { transform: scale(1); } 40% { transform: scale(1.38); color: #c98300; } 100% { transform: scale(1); } }
@keyframes ll-menos { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-4px); color: #e2412f; } 45% { transform: translateX(4px); color: #e2412f; } 70% { transform: translateX(-3px); color: #e2412f; } }
@keyframes ll-late { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.09); } }
@keyframes ll-brilla { from { box-shadow: inset 0 0 90px 20px rgba(255, 190, 40, .4); } to { box-shadow: inset 0 0 130px 40px rgba(255, 200, 60, .6); } }
@keyframes ll-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); } 16% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 26% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 78% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -64%) scale(.92); } }
@keyframes ll-dale { from { opacity: 0; transform: translateX(-50%) scale(.35) rotate(-7deg); } }
@keyframes ll-pum { 0% { transform: translateX(-50%) scale(1.17) rotate(-2.5deg); } 100% { transform: translateX(-50%) scale(1); } }
@keyframes ll-brinca { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-7px) rotate(3deg); } }
@keyframes ll-fuera { to { opacity: 0; transform: translateX(-50%) scale(1.3); } }
@media (max-width: 900px) { .ll-j > b { display: none; } .ll-j { padding-right: 13px; } .ll-hud, .ll-lado { gap: 6px; } .ll-cd { left: 14px; right: 14px; } }
@media (max-width: 620px) { .ll-num { font-size: 22px; } .ll-mon svg { width: 19px; height: 19px; } .ll-reloj { font-size: 24px; min-width: 80px; padding: 6px 13px 8px 10px; } .ll-reloj svg { width: 20px; height: 20px; } .ll-pto { width: 15px; height: 15px; } .ll-j { padding: 5px 10px 10px 8px; gap: 5px; } }
@media (max-height: 520px) { .ll-hud { top: max(6px, env(safe-area-inset-top, 0px)); } .ll-j { padding: 4px 12px 9px 8px; } .ll-j > b { font-size: 14px; } .ll-num { font-size: 22px; } .ll-mon svg { width: 19px; height: 19px; } .ll-pto { width: 14px; height: 14px; } .ll-cd { left: 30px; bottom: 4px; height: 3px; } .ll-reloj { font-size: 24px; min-width: 82px; padding: 5px 14px 7px 10px; } .ll-reloj svg { width: 20px; height: 20px; } .ll-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .ll-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .ll-ley svg { width: 28px; height: 28px; grid-row: 1 / 3; } .ll-ley b { font-size: 13.5px; } .ll-ley span { font-size: 11.5px; } .ll-raiz .mn-aviso { top: 56px; } .ll-dale { top: auto; bottom: max(12px, env(safe-area-inset-bottom, 0px)); font-size: 30px; } .ll-dale b { -webkit-text-stroke: 6px #43342c; text-shadow: 0 4px 0 rgba(67, 52, 44, .3); } }
@media (max-aspect-ratio: 5/4) { .ll-hud { flex-wrap: wrap; justify-content: center; width: calc(100% - 16px); row-gap: 7px; } .ll-reloj { order: -1; } .ll-lado { flex: 1 1 40%; justify-content: center; } .ll-lado:first-child { order: 1; justify-content: flex-end; } .ll-lado:last-child { order: 2; justify-content: flex-start; } .ll-reloj { margin: 0 30%; } .ll-ley { grid-template-columns: repeat(2, 1fr); } .ll-raiz .mn-aviso { top: 118px; } .ll-dale { top: 170px; font-size: 30px; } }
@media (max-aspect-ratio: 5/4) and (max-width: 480px) { .ll-lado { flex: 0 0 auto; } .ll-hud, .ll-lado { gap: 5px; } .ll-j { padding: 4px 8px 9px 6px; gap: 3px; } .ll-pto { width: 12px; height: 12px; } .ll-mon { margin-left: 1px; gap: 2px; } .ll-mon svg { width: 16px; height: 16px; } .ll-num { font-size: 20px; } .ll-cd { left: 10px; right: 10px; bottom: 4px; height: 3px; } .ll-cor { left: -4px; top: -12px; width: 23px; height: 18px; } .ll-raiz .mn-aviso { top: 100px; } }
@media (prefers-reduced-motion: reduce) { .ll-hud, .ll-reloj.ll-oro, .ll-brillo.ll-on, .ll-dale, .ll-dale b { animation: none; } }
`;
  let hoja = null, usos = 0;   // la hoja de estilos es una sola aunque se abra el juego varias veces

  MINI.registra({ id: 'lluvia', n: 'Lluvia de Monedas', d: 'Las cabinas del teleférico sueltan monedas y una piñata. Atrapa más que nadie, pégale a la piñata y esquiva las macetas.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, nk = clamp(n, 2, 4), fN = FN[nk];
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(38, 16 / 9, .5, 640), Q = { x: 0, z: 0 };
    let azCam = 0;   // hacia dónde mira la cámara (en celular parado, de costado): la palanca se gira igual

    /* ---------- la plaza: un rectángulo de esquinas redondas ---------- */
    // Mete un punto dentro (con un margen) y lo deja en Q.
    function mete(x, z, m = 0) {
      const r = RC - m, cx = clamp(x, RC - AX, AX - RC), cz = clamp(z, RC - AZ, AZ - RC), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d > r) { Q.x = cx + dx / d * r; Q.z = cz + dz / d * r; } else { Q.x = x; Q.z = z; }
      return Q;
    }
    // media anchura de la plaza a la altura z (en las esquinas se angosta)
    const mediaX = (z, m = 0) => { const dz = Math.abs(z) - (AZ - RC); return dz <= 0 ? AX - m : AX - RC + Math.sqrt(Math.max(0, (RC - m) * (RC - m) - dz * dz)); };

    /* ---------- jugadores: cada quien empieza en un lugar al azar, para que ningún asiento salga favorecido ---------- */
    const SL = n === 2 ? [[-3.3, .5], [3.3, .5]] : n === 3 ? [[-4, 1.4], [4, 1.4], [0, -1.7]] : [[-4.6, -1.4], [4.6, -1.4], [-1.9, 1.9], [1.9, 1.9]];
    const turno = jug.map((_, i) => i); for (let i = n - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)), a = turno[i]; turno[i] = turno[k]; turno[k] = a; }
    const P = jug.map((j, i) => {
      const s = SL[turno[i]] || [Math.sin(i / n * TAU) * 4, Math.cos(i / n * TAU) * 2];
      return {
        j, i, x: s[0], z: s[1], vx: 0, vz: 0, mira: 0, mon: 0, tMon: 0, des: Math.random(), cd: 0, emb: 0, ex: 0, ez: 1, obj: null, atur: 0, tAt: 0, inv: 0, racha: 0, tRacha: 0,
        cdG: 0, gol: 0, lun: 0, lx: 0, lz: 0, golP: false,
        hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), ctl: { x: 0, z: 0, emb: false, pide: 0, ex: 0, ez: 0 },
        ia: { t: Math.random() * .3, oid: 0, px: s[0], pz: s[1], ex: 0, ez: 0, quieto: 0, cx: s[0], cz: s[1], tCasa: 0, tEmb: 2 + Math.random() * 3, tGol: 0, pin: false },
        e: { aire: 0, suelo: 0, mac: 0, emp: 0, rec: 0, per: 0, emb: 0, rob: 0, gol: 0, fin: 0 }     // cuentas para las pruebas
      };
    });

    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, oro = false, pausa = false;
    let tSig = 1, tMac = 3, nid = 0, rot = 0, kPin = 0, kPat = 0;
    const rec = [Math.random() * 40, Math.random() * 40], vl = [1, 1];     // cuánto ha avanzado cada cable y a qué velocidad va (1 = normal)
    const fin = new Promise(r => { finOk = r; }), IT = [], libres = [], pend = [], ra = (a, b) => a + (b - a) * Math.random();
    // el guion de la partida: cuándo baja cada piñata y cuándo viene cada racha de macetas (si toca con piñata, espera a que reviente)
    const PINT = [ra(7.4, 8.6), ra(17.4, 18.8), ra(27, 28.2)];      // la última revienta antes de la lluvia dorada
    const PAT = [[ra(3.8, 4.8), 'fila'], [ra(13.4, 14.6), 'rafaga'], [ra(23.4, 24.8), 'cerco'], [ra(33.4, 34.6), 'fila'], [ra(40.2, 41.4), Math.random() < .5 ? 'cerco' : 'rafaga']];
    const pin = { est: 0, cab: null, x: 0, y: PIN_Y, z: LIN[PL].z, ox: 0, oz: 0, vx: 0, vz: 0, L: 2, t: 0, gol: 0, nec: PIN_G[nk], picos: 0, ult: -1, num: 0, roto: false };
    const pinViva = () => pin.est === 1 || pin.est === 2;

    /* ---------- cabinas ---------- */
    const CAB = [];
    LIN.forEach((L, l) => { for (let k = 0; k < NCAB; k++) CAB.push({ l, u0: k * (XW * 2 / NCAB) + l * 2.9, x: 0, y: 0, cd: 0, gol: 0, col: (k * 3 + l * 2) % 7 }); });
    function cabinas(h) {
      for (let l = 0; l < 2; l++) {
        let m = oro && fase === 'juego' ? 1.65 : 1;
        if (l === PL && pinViva()) m = Math.abs(pin.cab.x) > AX - 1.8 ? 0 : .12;   // la cabina de la piñata casi se detiene sobre la plaza
        vl[l] += (m - vl[l]) * Math.min(1, h * 2.2); rec[l] += vl[l] * h;
      }
      for (const c of CAB) { const L = LIN[c.l], u = (c.u0 + L.s * L.v * rec[c.l]) % (XW * 2); c.x = (u < 0 ? u + XW * 2 : u) - XW; c.y = yCable(L, c.x); if (c.cd > 0) c.cd -= h; }
    }
    cabinas(0);
    // la cabina que mejor le queda a un punto de la plaza
    function cabina(tx, tz) {
      let m = null, mc = 1e9;
      for (const c of CAB) { if (Math.abs(c.x) > XP - 1 || c.cd > 9) continue; const k = Math.abs(c.x - tx) + Math.abs(LIN[c.l].z - tz) * .7 + (c.cd > 0 ? 4 : 0); if (k < mc) { mc = k; m = c; } }
      return m || CAB[0];
    }

    /* ---------- las cosas que caen ---------- */
    // est: 0 = cayendo de una cabina, 1 = regada por un golpe o una piñata (va volando, todavía no se puede agarrar), 2 = en el suelo
    function nuevo(tipo, est) {
      const it = libres.pop() || {};
      it.id = ++nid; it.tipo = tipo; it.est = est; it.s = 0; it.vida = 0; it.vida0 = 0; it.de = -1; it.tNo = 0; it.ve = 0; it.giro = Math.random() * TAU; it.cx = 0; it.cz = 0;
      IT.push(it); return it;
    }
    function quita(k) { const it = IT[k], u = IT.pop(); if (u !== it) IT[k] = u; libres.push(it); }
    function suelta(tipo, tx, tz, dur) {
      const it = nuevo(tipo, 0), c = CAE[tipo], cb = cabina(tx, tz);
      it.x = tx; it.z = tz; it.T = dur || c.T; it.g = c.g; it.x0 = cb.x; it.y0 = cb.y - 2.3; it.z0 = LIN[cb.l].z; it.v0 = (.5 * it.g * it.T * it.T - it.y0) / it.T;
      if (tipo === MACETA) for (const p of P) if (!p.hum && Math.random() < NIV[p.niv].ojo) it.ve |= 1 << p.i;
      cb.cd = .2; cb.gol = 1; if (V) V.sale(it, cb);
      return it;
    }
    // Monedas que salen volando de un punto y se quedan en el suelo. dx, dz = hacia dónde (0, 0 = para todos lados).
    function riega(k, x, y, z, dx, dz, r0, r1, de) {
      const a0 = dx || dz ? Math.atan2(dx, dz) : Math.random() * TAU, ab = dx || dz ? 1.9 : TAU;
      for (let i = 0; i < k; i++) {
        const it = nuevo(MONEDA, 1), a = a0 + ((i + .5) / k - .5) * ab + (Math.random() - .5) * .5, r = r0 + Math.random() * (r1 - r0);
        mete(x + Math.sin(a) * r, z + Math.cos(a) * r, .3);
        it.x = Q.x; it.z = Q.z; it.x0 = x; it.y0 = y; it.z0 = z; it.T = .5 + Math.random() * .16 + (r1 > 3 ? r / 14 : 0); it.g = 22; it.v0 = (.5 * it.g * it.T * it.T - y) / it.T; it.de = de; it.tNo = de < 0 ? 0 : .9;
      }
    }
    // Un punto al azar de la plaza, lejos de lo que ya viene cayendo. Queda en Q.
    function punto(m = .5) {
      for (let k = 0; k < 7; k++) {
        const x = (Math.random() * 2 - 1) * (AX - m), z = (Math.random() * 2 - 1) * (AZ - m); mete(x, z, m);
        if (Q.x !== x || Q.z !== z) continue;
        let ok = true; for (let i = 0; i < IT.length && ok; i++) { const it = IT[i]; if (it.est === 0 && Math.hypot(it.x - x, it.z - z) < 1.25) ok = false; }
        if (ok) break;
      }
      return Q;
    }
    // Una moneda o una bolsa a la que le va a caer una maceta encima: hay que agarrarla antes o esperar a que la maceta se rompa. Deja el punto en Q.
    function trampa() {
      let m = null, c = 0;
      for (let k = 0; k < IT.length; k++) {
        const it = IT[k]; if (it.tipo > BOLSA || it.est === 1 || (it.est === 0 ? it.T - it.s < .3 : it.vida < 2.5)) continue;
        let libre = true; for (let j = 0; j < IT.length && libre; j++) { const o = IT[j]; if (o.tipo === MACETA && Math.hypot(o.x - it.x, o.z - it.z) < 1.5) libre = false; }
        if (libre && Math.random() * ++c < 1) m = it;
      }
      if (!m) return false;
      const a = Math.random() * TAU, rr = Math.random() * .3; mete(m.x + Math.sin(a) * rr, m.z + Math.cos(a) * rr, .2); return true;
    }
    // monedas y bolsas
    function evento() {
      const r = Math.random(), pb = oro ? .15 : .12, pf = oro ? .18 : .15;
      if (r < pb) {   // en la lluvia dorada, la mitad de las bolsas caen cerca de quien va último: así siempre se puede remontar
        const q = oro && Math.random() < .5 ? colero() : null;
        if (q) { const a = Math.random() * TAU, rr = 1.5 + Math.random() * 1.5; mete(q.x + Math.sin(a) * rr, q.z + Math.cos(a) * rr, .7); } else punto(.7);
        suelta(BOLSA, Q.x, Q.z);
      }
      else if (r < pb + pf) {   // una fila de monedas, como si la cabina las fuera dejando caer al pasar
        punto(1); const x0 = clamp(Q.x, -AX + 2.4, AX - 2.4), z0 = clamp(Q.z, -AZ + 1.1, AZ - 1.1), s = Math.random() < .5 ? 1 : -1;
        for (let i = 0; i < 3; i++) pend.push({ tt: t + i * .17, tipo: MONEDA, x: x0 + (i - 1) * 1.15 * s, z: z0 + (Math.random() - .5) * .3, T: 0 });
      } else { punto(.5); suelta(MONEDA, Q.x, Q.z); }
    }
    // quien va ganando (si hay empate, uno de ellos al azar: así ningún lugar sale perjudicado)
    function colero() { let m = null, c = 0; for (const q of P) { if (!m || q.mon < m.mon) { m = q; c = 1; } else if (q.mon === m.mon && Math.random() * ++c < 1) m = q; } return m; }
    function puntero() { let m = null, c = 0; for (const q of P) { if (!m || q.mon > m.mon) { m = q; c = 1; } else if (q.mon === m.mon && Math.random() * ++c < 1) m = q; } return m; }
    // una maceta suelta: a donde va alguien (a quien va ganando le tocan más), sobre una moneda o a cualquier lado
    function maceta() {
      const k = Math.random();
      if (k < .28 && trampa()) { /* ya quedó el punto */ }
      else if (k < .86) {
        let q = P[Math.floor(Math.random() * n)];
        if (Math.random() < .3) q = puntero();
        if (q.inv > .3) punto(.4); else { const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * .85, kk = CAE[MACETA].T * .42; mete(q.x + q.vx * kk + Math.sin(a) * rr, q.z + q.vz * kk + Math.cos(a) * rr, .2); }
      } else punto(.4);
      suelta(MACETA, Q.x, Q.z);
    }
    // Rachas de macetas. fila: una hilera que cruza la plaza (van cayendo una tras otra, como si la cabina las fuera soltando al pasar);
    // (entre maceta y maceta de la fila queda un hueco donde cabe uno); rafaga: varias juntas donde está la bola; cerco: una bolsa con macetas alrededor y una en medio que cae al último.
    function fila(z0, dir, desde, T0) {
      const hw = mediaX(z0, .35), k = Math.max(4, Math.round(hw * 2 / 2.3) + 1), pa = hw * 2 / (k - 1);
      for (let i = 0; i < k; i++) pend.push({ tt: t + desde + i * .1, tipo: MACETA, x: dir * (-hw + i * pa), z: z0 + (Math.random() - .5) * .16, T: T0 });
    }
    function patron(tipo) {
      const s = Math.random() < .5 ? 1 : -1;
      if (tipo === 'fila') {
        // la hilera pasa cerca de alguien, para que de veras haya que moverse
        const q = P[Math.floor(Math.random() * n)], z1 = clamp(q.z + (Math.random() - .5) * 1.4, -AZ + .9, AZ - .9);
        fila(z1, s, 0, 1.8);
      } else if (tipo === 'rafaga') {
        // donde hay más gente (o sobre quien va ganando)
        let cx = 0, cz = 0; const lid = puntero(); for (const p of P) { cx += p.x / n; cz += p.z / n; }
        if (Math.random() < .5) { cx = lid.x; cz = lid.z; }
        const pts = [];
        for (let k = 0; k < 40 && pts.length < 5; k++) {
          const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 2.7; mete(cx + Math.sin(a) * r, cz + Math.cos(a) * r, .3);
          if (pts.every(q => Math.hypot(q[0] - Q.x, q[1] - Q.z) > 1.3)) pts.push([Q.x, Q.z]);
        }
        pts.forEach((q, i) => pend.push({ tt: t + i * .15, tipo: MACETA, x: q[0], z: q[1], T: 1.65 }));
      } else if (tipo === 'cerco') {
        punto(2.3); const bx = clamp(Q.x, -AX + 2.3, AX - 2.3), bz = clamp(Q.z, -AZ + 2, AZ - 2), a0 = Math.random() * TAU;
        suelta(BOLSA, bx, bz);
        for (let i = 0; i < 5; i++) { const a = a0 + i / 5 * TAU; pend.push({ tt: t + .45 + i * .05, tipo: MACETA, x: bx + Math.sin(a) * 1.35, z: bz + Math.cos(a) * 1.35, T: 1.7 }); }
        pend.push({ tt: t + 1.1, tipo: MACETA, x: bx, z: bz, T: 1.75 });
      }
      if (V) V.patron(tipo);
    }
    function lluvia(h) {
      const viva = pinViva();
      if (kPin < PINT.length && !pin.est && t >= PINT[kPin]) { kPin++; armaPin(); }
      if (kPat < PAT.length && t >= PAT[kPat][0]) {
        if (viva || pin.est === 3) PAT[kPat][0] = t + .7;    // con la piñata, las rachas esperan
        else { patron(PAT[kPat][1]); kPat++; if (kPat < PAT.length) PAT[kPat][0] = Math.max(PAT[kPat][0], t + 2.6); }
      }
      for (let k = pend.length - 1; k >= 0; k--) if (t >= pend[k].tt) { const q = pend[k]; pend.splice(k, 1); mete(q.x, q.z, .1); suelta(q.tipo, Q.x, Q.z, q.T); }
      tSig -= h * (viva ? .6 : 1);
      while (tSig <= 0) { evento(); tSig += (oro ? .21 : .55 - .12 * Math.min(1, t / 12)) / fN * (.72 + Math.random() * .56); }
      // las sueltas: pocas (una cada 2.5 a 3 segundos con 4 jugadores) y menos cuando hay piñata
      if (t > 1.5) { tMac -= h * (viva ? .5 : 1); while (tMac <= 0) { maceta(); tMac += (t < 7 ? 3.2 : oro ? 2.4 : 2.8) / fN * (.75 + Math.random() * .5); } }
    }

    // el jugador más cercano que puede agarrar algo en ese punto
    function quien(x, z, r, menos) {
      let m = null, md = r;
      for (const p of P) { if (p.atur > 0 || p.i === menos) continue; const dd = Math.hypot(p.x - x, p.z - z); if (dd < md) { md = dd; m = p; } }
      return m;
    }
    function cobra(p, it, aire) {
      const v = it.tipo === BOLSA ? 5 : 1; p.mon += v; p.tMon = t; p.racha = p.tRacha > 0 ? p.racha + 1 : 1; p.tRacha = 1.5; p.e[aire ? 'aire' : 'suelo'] += v;
      if (V) V.cobra(p, it, v, aire);
    }
    function tira(p, k, r0, r1) {
      k = Math.min(k, p.mon); if (!k) return 0;
      p.mon -= k; p.tMon = t; p.e.per += k; riega(k, p.x, 1.3, p.z, 0, 0, r0, r1, p.i); return k;
    }
    function macetazo(p, it) {
      p.atur = MAREO; p.tAt = 2; p.inv = MAREO + .9; p.vx = p.vz = 0; p.emb = 0; p.lun = 0; p.racha = 0; p.e.mac++;
      const k = tira(p, TIRA_MAC, 1, 2.3); if (V) V.macetazo(p, it, k);
    }
    // A empuja a B: B tropieza, A le roba una moneda y a B se le caen otras dos cerca (las puede agarrar cualquiera menos B)
    function empujon(A, B, nx, nz) {
      B.atur = TROPIEZO; B.tAt = 1; B.inv = TROPIEZO + 1; B.vx = nx * 9; B.vz = nz * 9; B.emb = 0; B.lun = 0; B.racha = 0; A.emb = 0; if (A.atur <= 0) { A.vx *= .25; A.vz *= .25; } A.e.emp++; B.e.rec++;
      const rob = Math.min(ROBA, B.mon); if (rob) { B.mon -= rob; B.e.per += rob; B.tMon = t; A.mon += rob; A.tMon = t; A.e.rob += rob; }
      const k = tira(B, TIRA_EMP, .9, 1.9); if (V) V.empujon(A, B, k, rob, nx, nz);
    }

    /* ---------- la piñata ---------- */
    function armaPin() {
      const L = LIN[PL], xo = clamp(ra(-2.6, 2.6) - L.s * .6, -AX + 2.4, AX - 2.4); let m = null, md = 1e9;
      for (const c of CAB) if (c.l === PL) { const d = Math.abs(c.x + L.s * 1.1 - xo); if (d < md) { md = d; m = c; } }
      pin.est = 1; pin.cab = m; pin.t = 0; pin.gol = 0; pin.picos = 0; pin.ult = -1; pin.num++; pin.roto = false; m.cd = 99;
      pin.L = Math.max(1.5, yCable(L, m.x) - 2.3 - PIN_Y - PIN_R);
      const a = Math.random() * TAU; pin.ox = pin.oz = 0; pin.vx = Math.sin(a) * 1.3; pin.vz = Math.cos(a) * 1.3; pin.x = m.x; pin.z = L.z; pin.y = PIN_Y;
      if (V) V.pinSale();
    }
    // se columpia como un péndulo colgado de su cabina
    function pinata(h, jg) {
      pin.t += h; const c = pin.cab;
      if (pin.est === 3) { if (pin.t > 1.5) { pin.est = 0; c.cd = 0; } return; }
      if (pin.est === 1 && pin.t >= BAJA) { pin.est = 2; pin.t = 0; if (V) V.pinLista(); }
      const w2 = 9.8 / pin.L, f = Math.exp(-.3 * h);
      pin.vx = (pin.vx - w2 * pin.ox * h) * f; pin.vz = (pin.vz - w2 * pin.oz * h) * f; pin.ox += pin.vx * h; pin.oz += pin.vz * h;
      const r = Math.hypot(pin.ox, pin.oz), rm = .6 * pin.L;
      if (r > rm) { pin.ox *= rm / r; pin.oz *= rm / r; const vr = (pin.vx * pin.ox + pin.vz * pin.oz) / rm; if (vr > 0) { pin.vx -= vr * pin.ox / rm; pin.vz -= vr * pin.oz / rm; } }
      pin.x = c.x + pin.ox; pin.z = LIN[PL].z + pin.oz;
      pin.y = c.y - 2.3 - Math.sqrt(Math.max(.05, pin.L * pin.L - pin.ox * pin.ox - pin.oz * pin.oz)) - PIN_R;
      if (pin.est === 2 && jg && pin.t > PIN_MAX) revientaPin(null);
    }
    // el botón cerca de la piñata: un palazo (si está un poquito lejos, da un pasito hacia ella)
    function golpe(p, d) {
      let dx = pin.x - p.x, dz = pin.z - p.z; const l = Math.hypot(dx, dz);
      if (l > .05) { dx /= l; dz /= l; } else { dx = Math.sin(p.mira); dz = Math.cos(p.mira); }
      p.mira = Math.atan2(dx, dz); p.cdG = GOL_CD; p.gol = GOL_T;
      if (V) V.swing(p);
      if (d <= ALC) golpea(p); else { p.lun = .13; p.lx = dx; p.lz = dz; p.golP = true; }
    }
    function golpea(p) {
      if (pin.est !== 2) return;
      pin.gol++; pin.ult = p.i; p.e.gol++;
      let dx = pin.x - p.x, dz = pin.z - p.z; const l = Math.hypot(dx, dz);
      if (l > .1) { dx /= l; dz /= l; } else { dx = Math.sin(p.mira); dz = Math.cos(p.mira); }
      pin.vx += dx * IMP + (Math.random() - .5) * .7; pin.vz += dz * IMP + (Math.random() - .5) * .7;
      if (pin.gol >= pin.nec) { revientaPin(p); return; }
      let pico = false;
      while (pin.picos < Math.min(7, Math.floor(pin.gol * 8 / pin.nec))) { pin.picos++; pico = true; riega(1, pin.x, pin.y - .2, pin.z, 0, 0, .8, 1.9, -1); if (V) V.pico(dx, dz); }
      if (V) V.golpea(p, pico);
    }
    function revientaPin(p) {
      pin.est = 3; pin.t = 0; pin.roto = true;
      riega(PIN_M[nk], pin.x, pin.y, pin.z, 0, 0, 1.1, 3.5, -1);
      if (p) { p.mon += BONO; p.tMon = t; p.e.fin++; }
      if (V) V.revienta(p);
    }

    function cosas(h) {
      for (let k = IT.length - 1; k >= 0; k--) {
        const it = IT[k];
        if (it.est === 2) {
          it.vida -= h; if (it.tNo > 0) it.tNo -= h;
          if (it.vida <= 0) { quita(k); continue; }
          const p = quien(it.x, it.z, RG, it.tNo > 0 ? it.de : -1); if (p) { it.cx = it.x; it.cz = it.z; cobra(p, it, false); quita(k); }
          continue;
        }
        it.s += h; const u = it.s / it.T;
        if (it.est === 1) { if (u >= 1) { it.est = 2; it.vida = it.vida0 = VIDA[0] * (.8 + Math.random() * .35); if (V) V.aterriza(it); } continue; }
        const y = it.y0 + it.v0 * it.s - .5 * it.g * it.s * it.s, e = 1 - (1 - u) * (1 - u), cx = it.cx = it.x0 + (it.x - it.x0) * e, cz = it.cz = it.z0 + (it.z - it.z0) * e;
        if (it.tipo === MACETA) {
          if (y <= HM) { let m = null, md = RM; for (const p of P) { if (p.inv > 0) continue; const dd = Math.hypot(p.x - cx, p.z - cz); if (dd < md) { md = dd; m = p; } } if (m) { macetazo(m, it); quita(k); continue; } }
          if (u >= 1) { if (V) V.rompe(it); quita(k); }
        } else {
          if (y <= HA) { const p = quien(cx, cz, RA, -1); if (p) { cobra(p, it, true); quita(k); continue; } }
          if (u >= 1) { it.est = 2; it.vida = it.vida0 = VIDA[it.tipo]; if (V) V.aterriza(it); }
        }
      }
    }

    /* ---------- máquinas ---------- */
    // Qué tan peligroso es ir en línea recta hasta (tx, tz): las macetas que la máquina vio y que caen dentro de su horizonte.
    function riesgo(p, L, tx, tz) {
      const dx = tx - p.x, dz = tz - p.z, D = Math.hypot(dx, dz), R = RM + .42; let r = 0;
      for (let k = 0; k < IT.length; k++) {
        const it = IT[k]; if (it.tipo !== MACETA || it.est || !(it.ve >> p.i & 1)) continue;
        const q = it.T - it.s; if (q > L.antes) continue;
        const f = D > .01 ? Math.min(1, Math.max(0, q - .1) * VEL / D) : 0, d = Math.hypot(p.x + dx * f - it.x, p.z + dz * f - it.z);
        if (d < R) r += 1 + (R - d);
      }
      return r;
    }
    function decide(p, L) {
      const ia = p.ia, c = p.ctl; let mejor = null, ms = 0, mv = 0, md = 0, me = 9, mcomp = false, lider = null;
      lider = puntero();
      for (let k = 0; k < IT.length; k++) {
        const it = IT[k]; if (it.tipo === MACETA) continue;
        let ta, te;                                   // cuánto falta para poder agarrarla y cuánto para que se vaya
        if (it.est === 2) { ta = it.de === p.i ? Math.max(0, it.tNo) : 0; te = it.vida; } else { ta = Math.max(0, it.T - it.s - .08) + (it.de === p.i ? it.tNo : 0); te = ta + VIDA[it.tipo === BOLSA ? 1 : 0]; }
        const d = Math.hypot(it.x - p.x, it.z - p.z), tr = Math.max(0, d - .5) / VEL;
        if (L.calc && tr > te - .1) continue;       // no llego
        const esp = Math.max(tr, ta), val = it.tipo === BOLSA ? 5 : 1;
        let s = val / (esp + .45), comp = false;
        if (L.mira) for (const q of P) if (q !== p) {
          const dq = Math.hypot(it.x - q.x, it.z - q.z), lq = Math.max(Math.max(0, dq - .5) / VEL + q.atur, ta);
          if (lq < esp - .06) s *= 1 - L.mira * .92 * clamp((esp - lq) / .4, 0, 1);      // alguien llega antes
          else if (lq < esp + .35) { comp = true; if (dq < d - .3) s *= 1 - L.mira * .45; }   // llegamos casi juntos y el otro está mejor puesto
        }
        if (it.id === ia.oid) s *= 1.25;             // no cambiar de idea a cada rato
        s *= 1 + (Math.random() - .5) * L.var;
        if (s > ms) { ms = s; mejor = it; mv = val; md = d; me = esp; mcomp = comp; }
      }
      if (L.torpe && IT.length && Math.random() < L.torpe) { const it = IT[Math.floor(Math.random() * IT.length)]; if (it.tipo !== MACETA) { mejor = it; mv = 1; me = 9; mcomp = false; } }
      // la piñata: vale más mientras más golpes lleva
      let vaPin = false, ax = 0, az = 0;
      if (pinViva()) {
        ax = pin.x + pin.vx * .3; az = pin.z + pin.vz * .3;
        const d = Math.hypot(ax - p.x, az - p.z), ta = pin.est === 1 ? Math.max(0, BAJA - pin.t) : 0, esp = Math.max(ta, Math.max(0, d - ALC * .6) / VEL);
        const s = L.pinV * (5 + 5 * pin.gol / pin.nec) / (esp + .5) * (1 + (Math.random() - .5) * L.var);
        if (s > ms) { vaPin = true; mejor = null; }
      }
      ia.pin = vaPin;
      if (vaPin) {
        if (ia.oid !== -1) { ia.oid = -1; const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * L.punt * .6; ia.ex = Math.sin(a) * r; ia.ez = Math.cos(a) * r; }
        const dx = p.x - ax, dz = p.z - az, d = Math.hypot(dx, dz) || 1, st = Math.min(d, .6);
        ia.px = ax + dx / d * st + ia.ex; ia.pz = az + dz / d * st + ia.ez;
      } else if (mejor) {
        if (mejor.id !== ia.oid) { ia.oid = mejor.id; const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * L.punt; ia.ex = Math.sin(a) * r; ia.ez = Math.cos(a) * r; }
        ia.px = mejor.x + ia.ex; ia.pz = mejor.z + ia.ez;
      } else {
        ia.oid = 0; ia.tCasa -= L.react; if (ia.tCasa <= 0) { ia.tCasa = 2 + Math.random() * 2; ia.cx = (Math.random() * 2 - 1) * AX * .55; ia.cz = (Math.random() * 2 - 1) * AZ * .5; }
        ia.px = ia.cx; ia.pz = ia.cz;
      }
      // macetas: si el camino pasa por donde va a caer una, buscar el lugar seguro más cerca de lo que quería
      let huye = false;
      if (riesgo(p, L, ia.px, ia.pz) > 0) {
        let bx = p.x, bz = p.z, bk = riesgo(p, L, p.x, p.z) * 10 + Math.hypot(p.x - ia.px, p.z - ia.pz) * .15;
        const g0 = Math.random() * TAU;
        for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) {
          const a = g0 + i / 16 * TAU, r = 1.2 + j * 1.1; mete(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, .1);
          const x = Q.x, z = Q.z, k = riesgo(p, L, x, z) * 10 + Math.hypot(x - ia.px, z - ia.pz) * .15 + r * .04;
          if (k < bk) { bk = k; bx = x; bz = z; }
        }
        ia.px = bx; ia.pz = bz; huye = true;
      }
      mete(ia.px, ia.pz, .05); ia.px = Q.x; ia.pz = Q.z;
      // el empujón: contra un rival que trae monedas, contra quien me va a ganar una bolsa o para llegar antes a una bolsa
      const dPin = pin.est === 2 ? Math.hypot(pin.x - p.x, pin.z - p.z) : 99;
      if (p.cd <= 0 && !huye && dPin > ALC + ALC2 + .3) {
        let v = null;
        if (ia.tEmb <= 0 && Math.random() < L.emb) {
          let pv = 0;
          for (const q of P) if (q !== p && q.inv <= 0 && q.atur <= 0 && q.mon >= L.botin) {
            const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 2.3 || d < .55) continue;
            const peso = Math.min(q.mon, 25) * .08 + (q === lider ? 1.2 : 0) + Math.random(); if (peso > pv) { pv = peso; v = q; }
          }
        }
        if (!v && ia.tEmb <= 0 && mejor && mejor.tipo === BOLSA && L.desvia && Math.random() < L.desvia) {
          const db = Math.hypot(mejor.x - p.x, mejor.z - p.z);
          let cv = 0;    // (si hay varios, uno al azar: recorrerlos en orden perjudicaría siempre al mismo lugar)
          for (const q of P) if (q !== p && q.inv <= 0 && q.atur <= 0) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < .55 || d > 2.2) continue; if (Math.hypot(q.x - mejor.x, q.z - mejor.z) < db + .3 && Math.random() * ++cv < 1) v = q; }
        }
        if (v) {
          const k = Math.hypot(v.x - p.x, v.z - p.z) / EMB_V, a = Math.atan2(v.x + v.vx * k - p.x, v.z + v.vz * k - p.z) + (Math.random() - .5) * L.punt * 1.1;
          c.emb = true; c.ex = Math.sin(a); c.ez = Math.cos(a); ia.tEmb = L.calma * (.6 + Math.random() * .8);
        } else if (mejor && mv >= 5 && mcomp && md > 2 && md < 4.8 && Math.random() < L.salto) { c.emb = true; c.ex = (ia.px - p.x) / md; c.ez = (ia.pz - p.z) / md; }
      }
    }
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl, L = NIV[p.niv];
      ia.t -= h; ia.tEmb -= h; ia.tGol -= h;
      if (ia.t <= 0) { ia.t = L.react * (.7 + Math.random() * .6); if (L.pausa && Math.random() < L.pausa) ia.quieto = .25 + Math.random() * .45; decide(p, L); }
      // a la piñata le pegan a su ritmo, cuando creen que la alcanzan
      if (pin.est === 2 && p.cdG <= 0 && ia.tGol <= 0 && p.atur <= 0 && p.emb <= 0) {
        const d = Math.hypot(pin.x - p.x, pin.z - p.z);
        if (d <= ALC - .06 + L.alc && (ia.pin || d < ALC * .8)) { c.emb = true; ia.tGol = L.ritmo * (.75 + Math.random() * .5); }
      }
      if (ia.quieto > 0) { ia.quieto -= h; c.x = c.z = 0; return; }
      const dx = ia.px - p.x, dz = ia.pz - p.z, d = Math.hypot(dx, dz);
      if (d < .1) c.x = c.z = 0; else { const k = Math.min(1, d / .45) / d; c.x = dx * k; c.z = dz * k; }
    }

    /* ---------- un paso del juego ---------- */
    function paso(h) {
      cabinas(h);
      const jg = fase === 'juego'; rot = (rot + 1) % n;   // cada paso empieza por un asiento distinto: así el orden no favorece a nadie
      if (jg) { t += h; if (!oro && t >= DUR - ORO) { oro = true; if (V) V.oro(); } lluvia(h); }
      if (pin.est) pinata(h, jg);
      for (let q = 0; q < n; q++) {
        const p = P[(q + rot) % n], c = p.ctl;
        if (jg) { if (!p.hum) piensa(p, h); } else { c.x = c.z = 0; c.emb = false; c.pide = 0; }
        p.cd = Math.max(0, p.cd - h); p.cdG = Math.max(0, p.cdG - h); p.gol = Math.max(0, p.gol - h); p.inv = Math.max(0, p.inv - h); if (p.tRacha > 0) { p.tRacha -= h; if (p.tRacha <= 0) p.racha = 0; }
        if (p.atur > 0) { p.atur -= h; const f = Math.exp(-(p.tAt === 1 ? 4.5 : 9) * h); p.vx *= f; p.vz *= f; c.emb = false; c.pide = 0; p.lun = 0; p.golP = false; }
        else {
          let ix = c.x, iz = c.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
          if (c.emb) { c.emb = false; c.pide = .16; }
          if (c.pide > 0) {
            c.pide -= h;
            const dp = pin.est === 2 && jg ? Math.hypot(pin.x - p.x, pin.z - p.z) : 99;
            if (dp <= ALC + ALC2) { if (p.cdG <= 0 && p.emb <= 0 && p.lun <= 0) { c.pide = 0; golpe(p, dp); } }     // cerca de la piñata, el botón le pega
            else if (p.cd <= 0 && p.lun <= 0) {
              c.pide = 0; const el = Math.hypot(c.ex, c.ez);
              if (el > .1) { p.ex = c.ex / el; p.ez = c.ez / el; } else if (m > .3) { p.ex = c.x / m; p.ez = c.z / m; } else { p.ex = Math.sin(p.mira); p.ez = Math.cos(p.mira); }
              p.mira = Math.atan2(p.ex, p.ez); p.emb = EMB_T; p.cd = EMB_CD; p.e.emb++; if (V) V.embiste(p);
            }
            if (c.pide <= 0) c.ex = c.ez = 0;
          }
          if (p.emb > 0) { p.emb -= h; p.vx = p.ex * EMB_V; p.vz = p.ez * EMB_V; if (p.emb <= 0) { p.vx *= .42; p.vz *= .42; } }
          else if (p.lun > 0) {
            p.lun -= h; p.vx = p.lx * 8.5; p.vz = p.lz * 8.5;
            if (p.golP && pin.est === 2 && Math.hypot(pin.x - p.x, pin.z - p.z) <= ALC) { p.golP = false; golpea(p); p.lun = 0; }
            if (p.lun <= 0) { p.lun = 0; p.vx *= .35; p.vz *= .35; if (p.golP) { p.golP = false; if (V) V.falla(p); } }
          }
          else { const k = 1 - Math.exp(-AGIL * h); p.vx += (ix * VEL - p.vx) * k; p.vz += (iz * VEL - p.vz) * k; if (m > .3) p.mira = Math.atan2(ix, iz); }
        }
        mete(p.x + p.vx * h, p.z + p.vz * h); p.x = Q.x; p.z = Q.z;
      }
      // empujones: cada quien le pega al rival que tiene más cerca por delante; primero se ve a quién le toca y luego se resuelven todos
      for (let a = 0; a < n; a++) {
        const A = P[a]; A.obj = null; if (A.emb <= 0) continue; let md = EMB_R;
        for (let b = 0; b < n; b++) {
          const B = P[b]; if (b === a) continue; const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
          if (d >= md || d < 1e-5 || A.ex * dx + A.ez * dz <= .15 * d) continue;
          if (B.inv > 0 && !(B.emb > 0 && B.ex * dx + B.ez * dz < -.15 * d)) continue;   // a alguien que no se puede empujar solo cuenta si viene de frente empujando
          md = d; A.obj = B;
        }
      }
      for (let q = 0; q < n; q++) {
        const A = P[(q + rot) % n], B = A.obj; if (!B) continue;
        const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
        if (B.obj === A) {   // los dos venían empujando de frente: rebotan y nadie suelta nada
          B.obj = null; A.emb = B.emb = 0; A.vx = -nx * 6.5; A.vz = -nz * 6.5; B.vx = nx * 6.5; B.vz = nz * 6.5; A.atur = B.atur = .3; A.tAt = B.tAt = 1; A.inv = Math.max(A.inv, .3); B.inv = Math.max(B.inv, .3); if (V) V.choque(A, B);
        } else if (B.inv <= 0) { const l = Math.hypot(A.ex + nx, A.ez + nz) || 1; empujon(A, B, (A.ex + nx) / l, (A.ez + nz) / l); }
      }
      // que no se encimen
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], B = P[b], dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz); if (d >= RP * 2 || d < 1e-5) continue;
        const nx = dx / d, nz = dz / d, s = (RP * 2 - d) / 2; mete(A.x - nx * s, A.z - nz * s); A.x = Q.x; A.z = Q.z; mete(B.x + nx * s, B.z + nz * s); B.x = Q.x; B.z = Q.z;
      }
      if (jg) { cosas(h); if (t >= DUR) termina(); }
    }
    function termina() {
      t = DUR; fase = 'remate'; tRem = 0;
      if (pinViva()) { pin.est = 3; pin.t = 0; pin.roto = false; }    // si quedó una piñata, la cabina se la lleva
      const l = P.slice().sort((a, b) => b.mon - a.mon || a.tMon - b.tMon || a.des - b.des);
      orden = l.map(p => p.i); ganador = l[0];
      if (pr) { hecho = true; finOk(orden); return; }
      V.tiempo(); IT.length = 0; pend.length = 0;
    }

    function tick(dt) {
      if (pausa) return;
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') for (const p of P) if (p.hum) { const e = X.ent.leer(p.i), g = MINI.gira(e.x, e.y, azCam); p.ctl.x = g[0]; p.ctl.z = g[1]; if (e.ap) p.ctl.emb = true; }
        acum += dt; let k = 0; while (acum >= PASO && k++ < 14) { paso(PASO); acum -= PASO; }
      } else cabinas(dt);
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.3 && !podioYa) { podioYa = true; if (X.demo) { hecho = true; finOk(orden); } else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: i => P[i].mon + (P[i].mon === 1 ? ' moneda' : ' monedas') }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } }); }
      }
      if (V) V.cuadro(dt);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, pon = ui.etiquetas(), ch = MINI.chispas(esc, 460), conDom = !X.demo;
      if (conDom && X.dom) { const ns = X.dom.querySelectorAll('.mn-nom'); P.forEach((p, i) => { if (p.hum && ns[i]) ns[i].classList.add('ll-yo'); }); }   // el nombre de las personas no se aclara con la piñata
      const ob = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), propios = [], tmp = [], EL = .68, FS = 1.2;
      let W = 1280, Hh = 720, sac = 0, sem = 20261207, pod = null, kOro = 0, kOro0 = -1, tConf = 0, tTic = 0, nSon = 0, comp = 0, tComp = 0, ultSeg = -1, lider = null, dijo = true;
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
      const mMate = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, envMapIntensity: .3 });
      const mLiso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, envMapIntensity: .55 });
      const mOro = new T.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .27, envMapIntensity: 1.25, emissive: '#a35c00', emissiveIntensity: .42 });
      propios.push(mMate, mLiso, mOro);

      /* cielo y luz */
      esc.background = new T.Color('#bfe0f7'); esc.environment = X.env; esc.fog = new T.Fog('#d9e9f6', 90, 420);
      const domo = MINI.cielo('#2a7fe0', '#dcedfb', '#e6d6c4', 560); esc.add(domo);
      const cHem0 = new T.Color('#f2f6ff'), cHem1 = new T.Color('#fff0c2'), cSol0 = new T.Color('#fff3df'), cSol1 = new T.Color('#ffd98a');
      const hemi = new T.HemisphereLight(cHem0, '#d2a184', 1.02), sol = new T.DirectionalLight(cSol0, 2.35);
      sol.position.set(-10, 21, 12); sol.target.position.set(0, 0, -1); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = -17; sc.right = 17; sc.top = 13; sc.bottom = -13; sc.near = 2; sc.far = 62; }
      esc.add(hemi, sol, sol.target);

      /* contornos: el de la plaza y la herradura de las terrazas que la rodean (abierta hacia la cámara) */
      function contorno(hx, hz, r, na = 10, cada = 1.2) {
        const l = [], ix = hx - r, iz = hz - r;
        const recta = (x0, z0, x1, z1, nx, nz) => { const k = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / cada)); for (let i = 0; i < k; i++) l.push([x0 + (x1 - x0) * i / k, z0 + (z1 - z0) * i / k, nx, nz]); };
        const arco = (cx, cz, a0) => { for (let i = 0; i < na; i++) { const a = a0 + i / na * PI / 2, s = Math.sin(a), c = Math.cos(a); l.push([cx + s * r, cz - c * r, s, -c]); } };
        recta(-ix, -hz, ix, -hz, 0, -1); arco(ix, -iz, 0); recta(hx, -iz, hx, iz, 1, 0); arco(ix, iz, PI / 2); recta(ix, hz, -ix, hz, 0, 1); arco(-ix, iz, PI); recta(-hx, iz, -hx, -iz, -1, 0); arco(-ix, -iz, PI * 1.5);
        return l;
      }
      function herradura(o, ZS = 24) {
        const hx = BX + o, hz = BZ + o, r = RB + o, ix = hx - r, iz = hz - r, l = [], NA = 9, NR = 14;
        const recta = (x0, z0, x1, z1, nx, nz) => { for (let i = 0; i < NR; i++) l.push([x0 + (x1 - x0) * i / NR, z0 + (z1 - z0) * i / NR, nx, nz]); };
        recta(hx, ZS, hx, -iz, 1, 0);
        for (let i = 0; i < NA; i++) { const a = PI / 2 - i / NA * PI / 2; l.push([ix + Math.sin(a) * r, -iz - Math.cos(a) * r, Math.sin(a), -Math.cos(a)]); }
        recta(ix, -hz, -ix, -hz, 0, -1);
        for (let i = 0; i < NA; i++) { const a = -i / NA * PI / 2; l.push([-ix + Math.sin(a) * r, -iz - Math.cos(a) * r, Math.sin(a), -Math.cos(a)]); }
        recta(-hx, -iz, -hx, ZS, -1, 0); l.push([-hx, ZS, -1, 0]);
        return l;
      }
      // recorre un contorno y llama a f cada tanto: f(x, z, nx, nz)
      function camina(l, cada, f) {
        let falta = cada * .5;
        for (let i = 0; i < l.length - 1; i++) {
          const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = falta;
          while (s <= L) { const u = s / L; f(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u); s += cada; }
          falta = s - L;
        }
      }
      const forma = l => { const s = new T.Shape(); l.forEach((q, i) => s[i ? 'lineTo' : 'moveTo'](q[0], -q[1])); s.closePath(); return s; };

      /* el piso de la plaza: losas en rombo, una cenefa y un sol escalonado en el centro (nada amarillo: las monedas tienen que resaltar) */
      function texPiso() {
        const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * BZ / BX); const c = cv.getContext('2d'), s = cv.width / (BX * 2);
        const rr2 = (x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }, disco = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
        c.translate(cv.width / 2, cv.height / 2); c.scale(s, s);
        c.fillStyle = '#7573a6'; c.fillRect(-BX, -BZ, BX * 2, BZ * 2);
        c.save(); c.rotate(PI / 4); const L = 1.02, tonos = ['#9c9ac8', '#a6a4d0', '#9492c0', '#a09eca', '#aaa8d4'];
        for (let i = -13; i <= 13; i++) for (let j = -13; j <= 13; j++) { c.fillStyle = tonos[(((i * 7 + j * 13 + i * j) % 5) + 5) % 5]; rr2(i * L + .035, j * L + .035, L - .07, L - .07, .08); c.fill(); }
        c.restore();
        // cenefa
        c.lineJoin = 'round'; rr2(-BX + .62, -BZ + .62, (BX - .62) * 2, (BZ - .62) * 2, RB - .62); c.strokeStyle = '#f3e8d6'; c.lineWidth = .92; c.stroke(); c.strokeStyle = '#d9754a'; c.lineWidth = .74; c.stroke();
        let k = 0; camina(contorno(BX - .62, BZ - .62, RB - .62, 12, .5).concat([[-(BX - RB), -(BZ - .62), 0, -1]]), .935, (x, z, nx, nz) => { c.save(); c.translate(x, z); c.rotate(Math.atan2(nz, nx) + PI / 4); c.fillStyle = k++ & 1 ? '#f3e8d6' : '#2f9a95'; c.fillRect(-.16, -.16, .32, .32); c.restore(); });
        // sol del centro (un poco más chico: la plaza también lo es)
        c.scale(.86, .86); c.fillStyle = '#f3e8d6'; disco(0, 0, 3.1); c.fillStyle = '#5c5a90'; disco(0, 0, 2.88); c.fillStyle = '#8684b6'; disco(0, 0, 2.7);
        for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * PI / 4); c.fillStyle = i & 1 ? '#2f9a95' : '#d9754a'; for (let e = 0; e < 3; e++) { const w = .44 - e * .135; c.fillRect(-w, -(1.2 + (e + 1) * .42), w * 2, .44); } c.restore(); }
        c.fillStyle = '#f3e8d6'; disco(0, 0, 1.2); c.fillStyle = '#d9754a'; for (const [w, h] of [[.82, .3], [.56, .56], [.3, .82]]) c.fillRect(-w, -h, w * 2, h * 2); c.fillStyle = '#f3e8d6'; c.fillRect(-.26, -.26, .52, .52); c.fillStyle = '#2f9a95'; c.save(); c.rotate(PI / 4); c.fillRect(-.14, -.14, .28, .28); c.restore();
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = Math.min(8, X.renderer.capabilities.getMaxAnisotropy()); return tx;
      }
      function texCalle() {
        const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), tn = ['#cdbca8', '#d5c5b1', '#c5b39f', '#dacbb8'];
        c.fillStyle = '#b09c88'; c.fillRect(0, 0, 256, 256);
        for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { const x = i * 32 + (j & 1 ? 16 : 0) - 32 + ra(-1.5, 1.5), y = j * 32 + ra(-1.5, 1.5), w = 27 + ra(-2, 2), h = 26 + ra(-2, 2); c.fillStyle = elige(tn); c.beginPath(); if (c.roundRect) c.roundRect(x + 2.5, y + 3, w, h, 8); else c.rect(x + 2.5, y + 3, w, h); c.fill(); }
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(120, 120); tx.anisotropy = Math.min(4, X.renderer.capabilities.getMaxAnisotropy()); return tx;
      }
      {
        const g = new T.ShapeGeometry(forma(contorno(BX, BZ, RB, 14, 30))), uv = g.attributes.uv, p = g.attributes.position;
        for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + BX) / (BX * 2), (p.getY(i) + BZ) / (BZ * 2));
        g.rotateX(-PI / 2); const piso = new T.Mesh(g, new T.MeshStandardMaterial({ map: texPiso(), roughness: .6, envMapIntensity: .35 })); piso.receiveShadow = true; esc.add(piso);
        const calle = new T.Mesh(new T.PlaneGeometry(320, 320).rotateX(-PI / 2), new T.MeshStandardMaterial({ map: texCalle(), roughness: .9, envMapIntensity: .2 })); calle.position.y = -.03; calle.receiveShadow = true; esc.add(calle);
        // el bordillo
        const sh = forma(contorno(BX + .55, BZ + .55, RB + .55, 14, 30)); sh.holes.push(new T.Path(contorno(BX - .02, BZ - .02, RB - .02, 14, 30).reverse().map(q => new T.Vector2(q[0], -q[1]))));
        const gb = new T.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 2 }).rotateX(-PI / 2); gb.translate(0, .02, 0);
        const bord = new T.Mesh(gb, new T.MeshStandardMaterial({ color: '#efe4d2', roughness: .7, envMapIntensity: .3 })); bord.receiveShadow = true; bord.castShadow = true; esc.add(bord);
      }

      /* ---------- adornos de la calle que rodea la plaza ---------- */
      const cerca = new T.Group(), jard = new T.Group(), fondo = new T.Group(), luces = new T.Group(), cuerdas = [], BAND = [];   // jard: las jardineras de enfrente (se quitan en el podio, que tapan)
      // los adornos se pensaron para la plaza grande de antes: lo que está afuera se recorre hacia adentro y lo de en medio se encoge
      const BX0 = 11.35, BZ0 = 6.35, mx = x => Math.abs(x) <= BX0 ? x * BX / BX0 : x - Math.sign(x) * (BX0 - BX), mz = z => Math.abs(z) <= BZ0 ? z * BZ / BZ0 : z - Math.sign(z) * (BZ0 - BZ);
      function puesto(c1, c2, tema) {
        const g = new T.Group(), MAD = '#b9814f', MAD2 = '#d9a36a';
        g.add(at(caja(2.1, .82, .92, MAD, .1), 0, .41, 0), at(caja(2.24, .1, 1.04, MAD2, .3), 0, .87, 0), at(caja(2.12, .46, .05, c1), 0, .56, .47), at(caja(2.12, .1, .06, c2), 0, .37, .475));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(cil(.045, .05, sz < 0 ? 2.76 : 2.3, '#8a5a36', 6), sx * 1.02, sz < 0 ? 1.38 : 1.15, sz * .44));
        const tol = new T.Group(); for (let i = 0; i < 6; i++) tol.add(at(caja(.405, .07, 1.55, i & 1 ? c2 : c1, .3), -1.0125 + i * .405, 0, 0));
        tol.position.set(0, 2.56, .08); tol.rotation.x = .29; g.add(tol);
        for (let i = 0; i < 6; i++) g.add(at(rt(cil(.2, .2, .05, i & 1 ? c2 : c1, 10), PI / 2, 0, 0), -1.0125 + i * .405, 2.31, .84));
        if (tema === 0) {   // fruta
          [['#ff8a2e', -.68], ['#e2463c', 0], ['#8fce3a', .68]].forEach(([c, x]) => { g.add(at(caja(.6, .2, .62, '#c99a63'), x, 1.02, .05)); for (let i = 0; i < 6; i++) g.add(at(bola(.115, c, 8), x - .17 + (i % 3) * .17, 1.18 + (i > 2 ? .02 : 0), -.08 + Math.floor(i / 3) * .24)); g.add(at(bola(.115, c, 8), x, 1.33, .04)); });
        } else if (tema === 1) {   // flores
          [['#ff6fa5', -.7], ['#ffffff', -.23], ['#b07cf0', .23], ['#ff7a5c', .7]].forEach(([c, x], q) => { g.add(at(cil(.17, .13, .34, q & 1 ? '#3f9be8' : '#e9eef3', 10), x, 1.09, 0)); for (let i = 0; i < 5; i++) g.add(at(bola(.1, i === 4 ? '#4fb56c' : c, 7), x + Math.sin(i * 1.6) * .11, 1.36 + (i % 2) * .08, Math.cos(i * 1.6) * .11)); });
        } else if (tema === 2) {   // telas
          ['#e9578e', '#19a79e', '#ff8a2e', '#8a5cd6', '#e2463c'].forEach((c, i) => g.add(at(rt(cil(.13, .13, .82, c, 10), 0, 0, PI / 2), -.52 + (i % 2) * .08, 1.05 + Math.floor(i / 2) * .23, -.18 + (i % 2) * .34)));
          ['#19a79e', '#fff6ea', '#e9578e', '#ff8a2e', '#8a5cd6'].forEach((c, i) => g.add(at(caja(.2, .7, .05, c), .28 + i * .2, 1.74, -.4)));
          g.add(at(caja(.62, .14, .5, '#e2463c', .3), .66, .99, .1), at(caja(.56, .12, .46, '#fff6ea', .3), .66, 1.12, .1), at(caja(.5, .12, .42, '#8a5cd6', .3), .66, 1.24, .1));
        } else if (tema === 3) {   // pan
          for (const x of [-.62, .1]) { g.add(at(cil(.3, .24, .2, '#c08a4c', 12), x, 1.02, .04)); for (let i = 0; i < 5; i++) g.add(at(elip(.13, .1, .1, i & 1 ? '#e6b672' : '#d99d55', 8), x + Math.sin(i * 1.3) * .14, 1.17 + (i === 4 ? .08 : 0), .04 + Math.cos(i * 1.3) * .14)); }
          g.add(at(cil(.13, .13, .36, '#f3e8d6', 10), .76, 1.1, -.1), at(cil(.14, .14, .05, '#e2463c', 10), .76, 1.3, -.1), at(cil(.1, .1, .28, '#f3e8d6', 10), .78, 1.06, .26), at(cil(.11, .11, .05, '#19a79e', 10), .78, 1.22, .26));
        } else {   // jugos
          ['#ff8a2e', '#e2463c', '#8fce3a', '#e9578e', '#ff8a2e'].forEach((c, i) => g.add(at(cil(.085, .07, .3, c, 8), -.8 + i * .26, 1.07, .22), at(cil(.09, .09, .03, '#ffffff', 8), -.8 + i * .26, 1.235, .22)));
          g.add(at(cil(.2, .17, .46, '#ffb054', 12), .62, 1.15, -.05), at(cil(.21, .21, .05, '#ffffff', 12), .62, 1.4, -.05), at(bola(.12, '#ff8a2e', 8), -.5, 1.04, -.2), at(bola(.12, '#ff8a2e', 8), -.27, 1.04, -.22), at(bola(.12, '#ff8a2e', 8), -.38, 1.2, -.2));
        }
        return g;
      }
      function farol(x, z, ry) {
        const H = '#3a4658', g = G(at(cil(.17, .22, .3, H, 8), 0, .15, 0), at(cil(.06, .085, 3, H, 6), 0, 1.8, 0), at(bola(.1, H, 6), 0, 3.33, 0), at(caja(1.1, .07, .07, H), 0, 3.12, 0));
        for (const s of [-1, 1]) { g.add(at(cil(.03, .03, .2, H, 5), s * .5, 3, 0), at(cil(.14, .09, .1, H, 8), s * .5, 2.9, 0)); luces.add(at(bola(.16, '#ffffff', 10), x + Math.cos(ry) * s * .5, 2.74, z - Math.sin(ry) * s * .5)); }
        g.position.set(x, 0, z); g.rotation.y = ry; cerca.add(g);
      }
      function arbol(x, z, s) {
        const g = G(at(caja(1, .5, 1, '#efe3d0', .2), 0, .25, 0), at(caja(.82, .08, .82, '#6b4a35'), 0, .5, 0), at(cil(.11, .15, 1.5, '#8a5a36', 7), 0, 1.2, 0),
          at(elip(.85, .78, .85, '#3fa565'), 0, 2.5, 0), at(elip(.6, .55, .6, '#56b878'), .45, 2.9, .2), at(elip(.55, .5, .55, '#2f9159'), -.45, 2.25, -.25), at(elip(.5, .46, .5, '#56b878'), -.2, 3.05, .3));
        g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = ra(0, TAU); cerca.add(g);
      }
      function jardinera(x, z, l) {
        const g = G(at(caja(l, .42, .56, '#e9d8c2', .25), 0, .21, 0), at(caja(l - .14, .06, .42, '#6b4a35'), 0, .43, 0)), fl = ['#ff6fa5', '#ffffff', '#b07cf0', '#ff7a5c'];
        for (let u = -l / 2 + .26, k = 0; u < l / 2 - .2; u += .29, k++) g.add(at(bola(.13, k % 3 === 1 ? '#4fb56c' : fl[k % 4], 7), u, .53 + (k % 2) * .05, k % 2 ? .08 : -.08));
        g.position.set(x, 0, z); jard.add(g);
      }
      // la fuente con su llama de juguete
      {
        const g = new T.Group(), LA = '#f7f0e3', OS = '#3a2a22';
        g.add(at(cil(1.24, 1.34, .42, '#e6dccb', 22), 0, .21, 0), at(cil(1.08, 1.08, .06, '#5cc6ea', 22), 0, .42, 0), at(cil(.5, .6, .78, '#e6dccb', 14), 0, .6, 0), at(cil(.6, .5, .12, '#f3e8d6', 14), 0, 1.02, 0));
        for (let i = 0; i < 6; i++) g.add(at(bola(.08, '#ffffff', 6), Math.sin(i * 1.05) * .82, .49, Math.cos(i * 1.05) * .82));
        const ll = new T.Group();
        ll.add(at(elip(.3, .27, .46, LA), 0, .66, 0), at(rt(cil(.12, .15, .62, LA, 8), .16, 0, 0), 0, 1.08, .34), at(elip(.15, .14, .2, LA), 0, 1.42, .46), at(elip(.085, .07, .1, '#efe2cf'), 0, 1.38, .63), at(bola(.028, OS, 5), 0, 1.4, .72), at(elip(.09, .11, .09, LA), 0, .78, -.46));
        for (const s of [-1, 1]) { ll.add(at(rt(cono(.045, .17, LA, 6), 0, 0, -s * .25), s * .09, 1.6, .42), at(bola(.026, OS, 5), s * .1, 1.46, .6), at(bola(.045, '#e2463c', 6), s * .12, 1.53, .4)); for (const z of [-.26, .26]) ll.add(at(cil(.062, .055, .46, LA, 6), s * .15, .26, z), at(cil(.066, .066, .07, OS, 6), s * .15, .035, z)); }
        ll.add(at(caja(.66, .1, .56, '#e9578e', .4), 0, .9, -.02)); ['#19a79e', '#ff8a2e', '#fff6ea', '#8a5cd6'].forEach((c, i) => ll.add(at(caja(.672, .104, .07, c), 0, .9, -.2 + i * .12)));
        for (const s of [-1, 1]) ll.add(at(caja(.05, .22, .5, '#e9578e'), s * .31, .76, -.02), at(bola(.04, '#ffffff', 5), s * .32, .63, -.2), at(bola(.04, '#ffffff', 5), s * .32, .63, .16));
        ll.position.y = 1.08; ll.scale.setScalar(1.15); g.add(ll); g.position.set(0, 0, mz(-8.5)); cerca.add(g);
      }
      [[-9.3, -8.75, 0, '#e2463c', 0], [-4.75, -8.9, 0, '#19a79e', 2], [4.75, -8.9, 0, '#ff8a2e', 1], [9.3, -8.75, 0, '#8a5cd6', 4], [-13.7, 1.3, PI / 2, '#3f9be8', 3], [13.7, 1.3, -PI / 2, '#e9578e', 0]]
        .forEach(([x, z, ry, c, tema]) => { const g = puesto(c, '#fff6ea', tema); g.position.set(mx(x), 0, mz(z)); g.rotation.y = ry; cerca.add(g); });
      const FAR = [[-12.1, -7.1, .5], [-3.4, -7.25, 0], [3.4, -7.25, 0], [12.1, -7.1, -.5], [-12.45, .1, PI / 2], [12.45, .1, PI / 2]].map(q => [mx(q[0]), mz(q[1]), q[2]]); FAR.forEach(q => farol(q[0], q[1], q[2]));
      [[-11.2, -8.5, 1], [11.2, -8.5, 1.05], [-2.7, -9.25, .8], [2.7, -9.25, .84], [-13.9, 6.6, 1], [13.9, 6.6, 1.04], [-13.9, -5, .9], [13.9, -5, .92]].forEach(q => arbol(mx(q[0]), mz(q[1]), q[2]));
      for (const x of [-8.4, -4.2, 0, 4.2, 8.4]) jardinera(mx(x), BZ + 1.15, 2.6);
      for (const s of [-1, 1]) cerca.add(at(cil(.06, .08, 3.1, '#3a4658', 6), s * mx(12.4), 1.55, mz(6.6)), at(bola(.11, '#ffc93d', 6), s * mx(12.4), 3.15, mz(6.6)), at(cil(.17, .22, .3, '#3a4658', 8), s * mx(12.4), .15, mz(6.6)));
      // banderines: de farol a farol
      [[FAR[0], FAR[1]], [FAR[1], FAR[2]], [FAR[2], FAR[3]], [FAR[0], FAR[4]], [FAR[3], FAR[5]], [FAR[4], [mx(-12.4), mz(6.6)]], [FAR[5], [mx(12.4), mz(6.6)]]].forEach(([a, b]) => {
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nb = Math.floor(L / .47), ry = Math.atan2(-dz, dx), pts = [];
        for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new T.Vector3(a[0] + dx * u, 3.22 - 2.2 * u * (1 - u), a[1] + dz * u)); }
        cuerdas.push(pts);
        for (let i = 0; i < nb; i++) { const u = (i + .5) / nb; BAND.push({ x: a[0] + dx * u, y: 3.2 - 2.2 * u * (1 - u), z: a[1] + dz * u, ry, f: rs() * TAU }); }
      });
      cuerdas.forEach(pts => fondo.add(pz(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 10, .018, 4), '#fff6ea')));
      // los dos pilones del teleférico y sus cables
      for (const s of [-1, 1]) {
        const g = new T.Group(), BL = '#eef1f5', TE = '#19a79e', OS = '#2e3440', yT = Math.max(LIN[0].y, LIN[1].y) + .55, zc = (LIN[0].z + LIN[1].z) / 2;
        g.add(at(cil(.75, .95, .5, '#d9d2c7', 12), 0, .25, zc), at(cil(.3, .44, yT - .5, BL, 12), 0, .5 + (yT - .5) / 2, zc), at(caja(.46, .34, Math.abs(LIN[0].z - LIN[1].z) + 1.6, TE, .3), 0, yT + .1, zc), at(bola(.17, '#ff4d4d', 8), 0, yT + .46, zc));
        for (let i = 1; i < 4; i++) g.add(at(cil(.43, .46, .34, TE, 12), 0, yT * i / 4.2, zc));
        for (const L of LIN) { g.add(at(caja(1.5, .2, .34, OS, .3), 0, L.y + .22, L.z), at(caja(.14, yT - L.y - .2, .14, OS), 0, (yT + L.y + .2) / 2, L.z)); for (const q of [-1, 1]) g.add(at(rt(cil(.2, .2, .1, '#ffc93d', 10), PI / 2, 0, 0), q * .5, L.y + .18, L.z)); }
        g.position.x = s * XP; cerca.add(g);
      }
      for (const L of LIN) { const pts = []; for (let x = -54; x <= 54; x += 2) pts.push(new T.Vector3(x, yCable(L, x) + .02, L.z)); fondo.add(pz(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 108, .04, 5), '#2e3440')); }

      /* ---------- las terrazas del cerro, con sus escalinatas y el mural ---------- */
      const NT = 5, O0 = 3.7, DT = 3, HT = 1.7, XE = mx(7.05), ZE = mz(4);   // XE, ZE = dónde suben las escalinatas
      {
        const pos = [], cl = [], c0 = new T.Color('#b48a70'), c1 = new T.Color('#d2ad90'), ct = new T.Color('#dcc7a8'), ct2 = new T.Color('#cdb695'), cb = new T.Color('#efe2cf');
        const tri = (a, b, c, ca, cbb, cc) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); cl.push(ca.r, ca.g, ca.b, cbb.r, cbb.g, cbb.b, cc.r, cc.g, cc.b); };
        for (let k = 0; k < NT; k++) {
          const A = herradura(O0 + k * DT), B = herradura(O0 + (k + 1) * DT + (k === NT - 1 ? 30 : 0)), y0 = k * HT, y1 = y0 + HT;
          for (let i = 0; i < A.length - 1; i++) {
            const a = A[i], b = A[i + 1], e = B[i], f = B[i + 1], tp = (i + k) & 1 ? ct : ct2;
            tri([a[0], y0, a[1]], [b[0], y1 - .16, b[1]], [b[0], y0, b[1]], c0, c1, c0); tri([a[0], y0, a[1]], [a[0], y1 - .16, a[1]], [b[0], y1 - .16, b[1]], c0, c1, c1);
            tri([a[0], y1 - .16, a[1]], [b[0], y1, b[1]], [b[0], y1 - .16, b[1]], cb, cb, cb); tri([a[0], y1 - .16, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], cb, cb, cb);
            tri([a[0], y1, a[1]], [f[0], y1, f[1]], [b[0], y1, b[1]], tp, tp, tp); tri([a[0], y1, a[1]], [e[0], y1, e[1]], [f[0], y1, f[1]], tp, tp, tp);
          }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.computeVertexNormals();
        const mt = mMate.clone(); mt.side = T.DoubleSide; esc.add(new T.Mesh(g, mt));
      }
      function escalera() {
        const g = new T.Group(), len = Math.hypot(1.7, HT), an = Math.atan2(HT, 1.7);
        for (let j = 0; j < 5; j++) g.add(at(caja(1.3, (j + 1) * HT / 5, .34, '#eadfcd'), 0, (j + 1) * HT / 10, 1.53 - j * .34));
        for (const s of [-1, 1]) g.add(at(rt(caja(.07, .07, len, '#ffc93d'), an, 0, 0), s * .72, HT / 2 + .75, .85), at(caja(.07, .8, .07, '#ffc93d'), s * .72, .4, 1.66), at(caja(.07, .8, .07, '#ffc93d'), s * .72, HT + .4, .04));
        return g;
      }
      for (let k = 0; k < NT; k++) {
        const o = O0 + k * DT;
        for (const x of [-XE, XE]) fondo.add(at(escalera(), x, k * HT, -(BZ + o)));
        for (const s of [-1, 1]) fondo.add(rt(at(escalera(), s * (BX + o), k * HT, ZE), 0, -s * PI / 2, 0));
      }
      {
        const cs = ['#e9578e', '#ff8a2e', '#19a79e', '#8a5cd6', '#e2463c', '#3f9be8'], zc = -(BZ + O0) + .05; let k = 0;
        for (let x = -(BX - .95); x <= BX - .94; x += 1.2, k++) { if (Math.abs(Math.abs(x) - XE) < 1) continue; fondo.add(at(caja(1.08, 1.06, .08, cs[k % 6]), x, .86, zc), at(rt(caja(.4, .4, .1, '#fff6ea'), 0, 0, PI / 4), x, .86, zc + .02), at(rt(caja(.17, .17, .12, cs[(k + 3) % 6]), 0, 0, PI / 4), x, .86, zc + .03)); }
      }
      // casas de ladrillo: seis modelos repetidos muchas veces
      function casa(pisos, o) {
        const h = 1.2 * pisos + .15, g = new T.Group(), LAD = '#d9703f', VEN = '#2f4a66';
        g.add(at(caja(2.3, h, 2.2, LAD), 0, h / 2, 0), at(caja(2.5, .14, 2.4, '#dfe2e6'), 0, h + .07, 0), at(caja(.5, .86, .06, o.puerta || '#3b6f8f'), -.58, .43, 1.11));
        if (o.fach) g.add(at(caja(2.34, h - .1, .08, o.fach), 0, h / 2 + .03, 1.07), at(caja(.5, .86, .06, '#fff6ea'), -.58, .43, 1.12));
        for (let k = 0; k < pisos; k++) { g.add(at(caja(.56, .5, .06, VEN), .52, .74 + k * 1.2, 1.12)); if (k) g.add(at(caja(.56, .5, .06, VEN), -.55, .74 + k * 1.2, 1.12)); for (const s of [-1, 1]) g.add(at(caja(.06, .5, .56, VEN), s * 1.15, .74 + k * 1.2, .2)); }
        if (o.tanque) g.add(at(cil(.3, .3, .55, o.tanque, 8), .62, h + .42, -.5));
        if (o.fierros) for (const s of [-1, 1]) for (const z of [-1, 1]) g.add(at(caja(.07, .55, .07, '#8a93a3'), s * 1.02, h + .4, z * .95));
        if (o.lamina) g.add(at(rt(caja(2.56, .08, 2.5, o.lamina), .16, 0, 0), 0, h + .34, 0));
        if (o.ropa) { for (const s of [-1, 1]) g.add(at(caja(.06, .7, .06, '#8a93a3'), s * .95, h + .48, .3)); ['#e9578e', '#fff6ea', '#3f9be8', '#19a79e'].forEach((c, i) => g.add(at(caja(.32, .4, .04, c), -.6 + i * .4, h + .56, .3))); }
        if (o.balcon) { g.add(at(caja(1.2, .32, .34, '#fff6ea'), .2, 1.42, 1.26)); for (const x of [-.2, .2, .6]) g.add(at(caja(.2, .16, .2, '#c9603a'), x, 1.66, 1.28), at(caja(.26, .2, .26, x === .2 ? '#ff6fa5' : '#4fb56c'), x, 1.82, 1.28)); }
        return fundeGeo(g);
      }
      {
        const tipos = [casa(1, { tanque: '#3b6fd6', puerta: '#2f8f83' }), casa(2, { fach: '#3cc0b0', tanque: '#2b2530', fierros: 1 }), casa(3, { fach: '#f7b2c4', ropa: 1 }), casa(2, { fach: '#f6e2b3', lamina: '#b4513a' }), casa(3, { fierros: 1, tanque: '#3b6fd6', balcon: 1 }), casa(2, { fach: '#9cbcf2', balcon: 1 })];
        const listas = tipos.map(() => []), tintes = ['#ffffff', '#ffe9dc', '#f3d9cc', '#fff3e0', '#ecd0c0'];
        for (let k = 0; k < NT; k++) camina(herradura(O0 + k * DT + 1.5), 2.8, (x, z, nx, nz) => {
          if (z > 18 || rs() < .05) return;
          if (nz < -.9 && Math.abs(Math.abs(x) - XE) < 1.55) return; if (Math.abs(nx) > .9 && Math.abs(z - ZE) < 1.55) return;
          listas[Math.floor(rs() * tipos.length)].push([x + ra(-.2, .2), (k + 1) * HT, z + ra(-.2, .2), Math.atan2(-nx, -nz) + ra(-.12, .12), ra(.92, 1.12), ra(.9, 1.2), elige(tintes)]);
        });
        tipos.forEach((g, i) => {
          const l = listas[i]; if (!l.length) { g.dispose(); return; }
          const im = new T.InstancedMesh(g, mMate, l.length); im.frustumCulled = false; im.receiveShadow = false;
          l.forEach((q, k) => { ob.position.set(q[0], q[1], q[2]); ob.rotation.set(0, q[3], 0); ob.scale.set(q[4], q[5], q[4]); ob.updateMatrix(); im.setMatrixAt(k, ob.matrix); im.setColorAt(k, col.set(q[6])); });
          esc.add(im);
        });
      }
      // cerros lejanos, la montaña nevada y las nubes
      for (let i = 0; i < 16; i++) { const a = PI / 2 + .5 + (i + .5) / 16 * (TAU - 1), r = ra(105, 150), s = ra(26, 44); fondo.add(at(elip(s * ra(1.3, 1.9), s * ra(.5, .8), s * ra(1, 1.5), elige(['#c9a36e', '#b98f63', '#a9927f', '#b7a271', '#c4ad86']), 14), Math.cos(a) * r, -3, Math.sin(a) * r)); }
      {
        const NXm = 60, NZm = 24, Wm = 400, Dm = 150, pos = [], cl = [], idx = [], pie = new T.Color('#b9a9c4'), roca = new T.Color('#8f8cc0'), roca2 = new T.Color('#a9a9d6'), nieve = new T.Color('#ffffff'), c = new T.Color();
        const picos = [[-.56, 62, .17], [-.2, 84, .2], [.1, 104, .22], [.4, 76, .19], [.7, 50, .16], [-.86, 40, .14]];
        const alt = (u, w) => { let y = 0; for (const [cx, H, an] of picos) { const dx = (u - cx) / an; y = Math.max(y, H * Math.exp(-dx * dx * 1.15)); } const cres = Math.max(0, 1 - Math.pow(Math.abs(w - .5) / .5, 1.5)); return Math.max(0, y * cres * (1 + .13 * KIT.noise(u * 9, w * 6, 3)) + 5 * KIT.noise(u * 24, w * 12, 7) * cres); };
        for (let j = 0; j <= NZm; j++) for (let i = 0; i <= NXm; i++) {
          const u = i / NXm * 2 - 1, w = j / NZm, y = alt(u, w); pos.push(u * Wm / 2, y, (.5 - w) * Dm);
          c.copy(pie).lerp(roca, clamp(y / 26, 0, 1)).lerp(roca2, clamp((y - 22) / 30, 0, 1) * .7).lerp(nieve, clamp((y - 43 - 9 * KIT.noise(u * 15, w * 9, 11)) / 8, 0, 1)); cl.push(c.r, c.g, c.b);
        }
        for (let j = 0; j < NZm; j++) for (let i = 0; i < NXm; i++) { const a = j * (NXm + 1) + i, b = a + 1, e = a + NXm + 1, f = e + 1; idx.push(a, b, e, b, f, e); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
        const mm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, envMapIntensity: .25, fog: false }), m = new T.Mesh(g, mm); m.position.set(6, -6, -250); esc.add(m);
      }
      const nubes = [], mNube = new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#b9cfee', emissiveIntensity: .5, roughness: 1, envMapIntensity: .2, fog: false });
      for (let i = 0; i < 9; i++) {
        const g = new T.Group(); for (const [x, y, z, r] of [[0, 0, 0, 1], [1.05, -.12, .1, .78], [-1.05, -.1, -.1, .74], [.45, .34, -.25, .7], [-.5, .28, .25, .62], [1.8, -.3, 0, .46], [-1.75, -.28, .05, .44]]) g.add(at(elip(r * 1.15, r * .82, r, '#ffffff', 12), x, y, z));
        const s = ra(7, 15), m = new T.Mesh(fundeGeo(g), mNube); m.scale.setScalar(s); m.position.set(-170 + i * 42 + ra(-10, 10), ra(34, 72), ra(-190, -140)); esc.add(m); nubes.push(m);
      }
      const mJard = new T.Mesh(fundeGeo(jard), mMate); mJard.castShadow = mJard.receiveShadow = true; esc.add(mJard);
      {
        const mc = new T.Mesh(fundeGeo(cerca), mMate); mc.castShadow = mc.receiveShadow = true; esc.add(mc);
        esc.add(new T.Mesh(fundeGeo(fondo), mMate));
        const ml = new T.Mesh(fundeGeo(luces), new T.MeshStandardMaterial({ color: '#fff4cf', emissive: '#ffd98a', emissiveIntensity: .9, roughness: .4 })); esc.add(ml);
      }
      // banderines que se mecen
      const gBan = new T.BufferGeometry(); gBan.setAttribute('position', new T.Float32BufferAttribute([-.17, 0, 0, .17, 0, 0, 0, -.4, 0], 3)); gBan.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      const band = new T.InstancedMesh(gBan, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .7, envMapIntensity: .3 }), BAND.length); band.frustumCulled = false; band.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(band);
      { const cs = ['#e2463c', '#fff6ea', '#19a79e', '#e9578e', '#3f9be8', '#ff8a2e', '#8a5cd6', '#4fb56c']; BAND.forEach((q, i) => band.setColorAt(i, col.set(cs[i % 8]))); ob.rotation.order = 'YXZ'; }
      function banderines() { for (let i = 0; i < BAND.length; i++) { const q = BAND[i]; ob.position.set(q.x, q.y, q.z); ob.rotation.set(Math.sin(tv * 2.3 + q.f) * .3 + .12, q.ry, 0); ob.scale.setScalar(1); ob.updateMatrix(); band.setMatrixAt(i, ob.matrix); } band.instanceMatrix.needsUpdate = true; ob.rotation.set(0, 0, 0); }

      /* ---------- cabinas ---------- */
      const cabC = new T.InstancedMesh(fundeGeo(G(at(caja(1.5, 1.3, 1.24, '#ffffff', .26), 0, -1.6, 0), at(caja(1.56, .3, 1.3, '#eeeeee', .4), 0, -2.02, 0))), mLiso, CAB.length);
      const cabT = new T.InstancedMesh(fundeGeo(G(at(caja(1.52, .5, .86, '#274560'), 0, -1.42, 0), at(caja(1.04, .5, 1.26, '#274560'), 0, -1.42, 0), at(caja(1.34, .12, 1.08, '#ffffff', .3), 0, -.92, 0), at(cil(.055, .055, .86, '#2e3440', 6), 0, -.45, 0), at(caja(.56, .16, .3, '#2e3440', .3), 0, 0, 0), at(cil(.32, .32, .05, '#2e3440', 10), 0, -2.26, 0))), mLiso, CAB.length);
      { const cs = ['#f0564f', '#ffc93d', '#39c06f', '#3b9cf2', '#ff8a3c', '#a66bf0', '#19b8b0']; for (const m of [cabC, cabT]) { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(m); } CAB.forEach((c, i) => cabC.setColorAt(i, col.set(cs[c.col]))); }

      /* ---------- monedas, bolsas, macetas y la piñata ---------- */
      const NM = 230, NB = 16, NMA = 52, ND = 320;
      const gMon = (() => {
        const g = new T.LatheGeometry([[0, .06], [.24, .06], [.27, .085], [.345, .085], [.372, .055], [.372, -.055], [.345, -.085], [.27, -.085], [.24, -.06], [0, -.06]].map(q => new T.Vector2(q[0], q[1])), 16).rotateX(PI / 2);
        const p = g.attributes.position, cl = [], a = new T.Color('#f9a81a'), b = new T.Color('#ffd95e');
        for (let i = 0; i < p.count; i++) { const c = Math.hypot(p.getX(i), p.getY(i)) < .26 ? a : b; cl.push(c.r, c.g, c.b); }
        g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); return g;
      })();
      const mon = new T.InstancedMesh(gMon, mOro, NM);
      const bol = new T.InstancedMesh(fundeGeo(G(torno([[0, 0], [.34, 0], [.47, .12], [.51, .34], [.45, .58], [.27, .74], [.2, .81], [.3, .94], [.35, 1.02], [.2, .98], [0, .96]], '#e2b377', 14), at(rt(pz(new T.TorusGeometry(.22, .055, 6, 14), '#d94a3a'), PI / 2, 0, 0), 0, .8, 0), at(bola(.07, '#d94a3a', 6), 0, .78, .25),
        at(rt(cil(.18, .18, .05, '#ffcf3a', 14), PI / 2, 0, 0), 0, .38, .485), at(rt(cil(.11, .11, .06, '#f9a81a', 14), PI / 2, 0, 0), 0, .38, .49), at(rt(cil(.18, .18, .05, '#ffcf3a', 14), PI / 2, 0, 0), 0, .38, -.485), at(rt(cil(.11, .11, .06, '#f9a81a', 14), PI / 2, 0, 0), 0, .38, -.49))), mLiso, NB);
      const mac = new T.InstancedMesh(fundeGeo(at(G(torno([[0, 0], [.27, 0], [.31, .04], [.4, .5], [.47, .5], [.48, .63], [.4, .64], [.37, .57], [0, .57]], '#d2693c', 14), at(cil(.37, .37, .03, '#5a3b2a', 12), 0, .58, 0), at(cil(.03, .03, .44, '#2f9159', 5), 0, .8, 0),
        at(rt(elip(.22, .07, .12, '#3fae5a', 8), 0, 0, .5), .2, .78, 0), at(rt(elip(.22, .07, .12, '#58c06d', 8), 0, 0, -.5), -.2, .78, 0), at(rt(elip(.12, .07, .2, '#3fae5a', 8), .5, 0, 0), 0, .74, -.18), at(rt(elip(.12, .07, .2, '#58c06d', 8), -.5, 0, 0), 0, .74, .18),
        at(bola(.17, '#ff5c8a', 9), 0, 1.07, 0), at(bola(.08, '#ffffff', 6), 0, 1.2, .06)), 0, -.45, 0)), mLiso, NMA);
      for (const m of [mon, bol, mac]) { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; esc.add(m); }
      const estrella = (R, r, prof, bisel) => { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = i & 1 ? r : R; sh[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: prof, bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 2 }); g.translate(0, 0, -prof / 2); return g; };
      /* ---------- la piñata mexicana: bola con siete picos de papel de china, flecos en las orillas y borlas en las puntas ---------- */
      const PAL = ['#ff4fa3', '#ffd23f', '#3b9cf2', '#36c46b', '#ff8a2e', '#9b5de5'];
      const mPapel = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, envMapIntensity: .45 }); propios.push(mPapel);
      // un tramo de papel: un anillo cuya orilla de abajo sale un poco y va en piquitos, como fleco
      function tramo(r0, r1, y0, y1, c, k, fl) {
        const g = new T.LatheGeometry([[r0 + fl, y0 - .012], [r0 + fl * .35, y0 + .014], [r1, y1]].map(q => new T.Vector2(Math.max(.001, q[0]), q[1])), k), p = g.attributes.position;
        if (fl > 0) for (let i = 0; i <= k; i += 2) { const v = i * 3; p.setXYZ(v, p.getX(v) * 1.2, p.getY(v) - .03, p.getZ(v) * 1.2); }
        g.computeVertexNormals(); return pz(g, c);
      }
      // la borla de la punta: tiras de papel abiertas como pompón
      function borla(g, y, cs) { g.add(at(bola(.05, cs[0], 7), 0, y, 0)); for (let i = 0; i < 7; i++) { const s = new T.Group(); s.add(at(caja(.036, .27, .012, cs[i % cs.length]), 0, .13, 0)); s.rotation.set(.6 + (i & 1) * .32, i / 7 * TAU, 0, 'YXZ'); s.position.y = y; g.add(s); } }
      // un pico: a lo largo de +Y, con la base en y = 0
      function pico(cs) {
        const g = new T.Group(), H = .64, R0 = .25, NB = 4, rad = y => R0 * (1 - y / H) + .012;
        for (let b = 0; b < NB; b++) { const y0 = b * H / NB, y1 = (b + 1) * H / NB; g.add(tramo(rad(y0), rad(y1), y0, y1, cs[b & 1], 12, b ? .045 : .02)); }
        borla(g, H, [cs[1], PAL[(PAL.indexOf(cs[0]) + 2) % 6], '#ffffff', cs[0], PAL[(PAL.indexOf(cs[1]) + 3) % 6]]);
        return g;
      }
      const VP = (() => {
        const g = new T.Group(), giro = new T.Group(); g.add(giro);
        const gb = new T.Group(), cb = ['#9b5de5', '#3b9cf2', '#36c46b', '#ffd23f', '#ff8a2e', '#ff4fa3'], NB = 6;
        for (let b = 0; b < NB; b++) { const a0 = -PI / 2 + b / NB * PI, a1 = a0 + PI / NB; gb.add(tramo(Math.cos(a0) * PIN_R, Math.cos(a1) * PIN_R, Math.sin(a0) * PIN_R, Math.sin(a1) * PIN_R, cb[b], 18, b ? .05 : 0)); }
        gb.add(at(pz(new T.TorusGeometry(.075, .024, 6, 12), '#e9d9b8'), 0, PIN_R + .06, 0));
        const bo = new T.Mesh(fundeGeo(gb), mPapel); giro.add(bo);
        // siete picos alrededor (uno para abajo; arriba queda libre para la cuerda), unos hacia adelante y otros hacia atrás
        const CP = [['#ff4fa3', '#ffd23f'], ['#ffd23f', '#ff8a2e'], ['#3b9cf2', '#ff4fa3'], ['#36c46b', '#ffd23f'], ['#ff8a2e', '#9b5de5'], ['#9b5de5', '#36c46b'], ['#3b9cf2', '#ffd23f']];
        const picos = [], arriba = new T.Vector3(0, 1, 0);
        for (let i = 0; i < 7; i++) {
          const a = PI + i * TAU / 7, tl = i ? (i % 2 ? .42 : -.34) : 0, d = new T.Vector3(Math.sin(a) * Math.cos(tl), Math.cos(a) * Math.cos(tl), Math.sin(tl)).normalize();
          const m = new T.Mesh(fundeGeo(pico(CP[i])), mPapel); m.quaternion.setFromUnitVectors(arriba, d); m.position.copy(d).multiplyScalar(PIN_R * .8); giro.add(m);
          picos.push({ m, p0: m.position.clone(), q0: m.quaternion.clone(), v: new T.Vector3(), w: new T.Vector3(), t: 0, suelto: false });
        }
        const cuerda = new T.Mesh(new T.CylinderGeometry(.036, .036, 1, 6).translate(0, -.5, 0), new T.MeshStandardMaterial({ color: '#e6d2ac', roughness: .9, envMapIntensity: .3 }));
        propios.push(cuerda.geometry, cuerda.material); g.visible = cuerda.visible = false; esc.add(g, cuerda);
        return { g, giro, bola: bo, picos, cuerda, sac: 0, spin: 0, spinV: 0 };
      })();
      // dulces que salen al reventar (de adorno: no cuentan)
      const ND2 = 40, DUL = [];
      const dul = new T.InstancedMesh(fundeGeo(G(elip(.12, .085, .085, '#ffffff', 10), at(rt(cono(.07, .11, '#f4f0ff', 7), 0, 0, PI / 2), .16, 0, 0), at(rt(cono(.07, .11, '#f4f0ff', 7), 0, 0, -PI / 2), -.16, 0, 0))), mLiso, ND2);
      dul.frustumCulled = false; dul.instanceMatrix.setUsage(T.DynamicDrawUsage); dul.count = 0; esc.add(dul);
      ob.position.set(0, -50, 0); ob.scale.setScalar(.001); ob.updateMatrix(); ob.position.set(0, 0, 0); ob.scale.setScalar(1);
      for (let i = 0; i < ND2; i++) { DUL.push({ v: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, w: 0, s: 0 }); dul.setMatrixAt(i, ob.matrix); dul.setColorAt(i, col.set(i % 7 === 6 ? '#ffffff' : PAL[i % 6])); }
      ob.updateMatrix();
      // el palo de cada quien: sale cuando baja la piñata
      const gPalo = fundeGeo((() => {
        const g = G(at(cil(.03, .036, 1.02, '#c98d55', 7), 0, .36, 0)); [-.08, .12, .32, .52, .72].forEach((y, i) => g.add(at(cil(.042, .042, .075, PAL[(i * 2) % 6], 8), 0, y, 0)));
        g.add(at(bola(.055, '#ff4fa3', 7), 0, .88, 0)); for (let i = 0; i < 5; i++) { const s = new T.Group(); s.add(at(caja(.026, .2, .01, PAL[(i + 1) % 6]), 0, .1, 0)); s.rotation.set(.75, i / 5 * TAU, 0, 'YXZ'); s.position.y = .9; g.add(s); }
        return g;
      })());
      propios.push(gPalo);

      /* ---------- marcas en el piso: una sola malla para avisos, sombras, aros de los jugadores y ondas ---------- */
      const gDec = new T.PlaneGeometry(2, 2).rotateX(-PI / 2), aD = new T.InstancedBufferAttribute(new Float32Array(ND * 4), 4), aC = new T.InstancedBufferAttribute(new Float32Array(ND * 3), 3);
      aD.setUsage(T.DynamicDrawUsage); aC.setUsage(T.DynamicDrawUsage); gDec.setAttribute('aD', aD); gDec.setAttribute('aC', aC);
      const mDec = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
        vertexShader: 'attribute vec4 aD; attribute vec3 aC; varying vec2 vU; varying vec4 vD; varying vec3 vC; void main(){ vU = uv * 2. - 1.; vD = aD; vC = aC; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float t; varying vec2 vU; varying vec4 vD; varying vec3 vC;
          float aro(float r, float c, float w){ return smoothstep(w + .035, w, abs(r - c)); }
          void main(){
            float r = length(vU), an = atan(vU.y, vU.x), k = vD.x, tp = vD.y, a = 0.; vec3 c = vC, som = vec3(.07, .045, .16);
            if (tp < .5) { float di = smoothstep(.03, -.03, r - (.2 + .58 * k)), ar = aro(r, .88, .07) * (.62 + .38 * k); a = max(ar, di * .4); c = mix(som, vC, ar / max(a, .001)); }
            else if (tp < 1.5) { float di = smoothstep(.03, -.03, r - (.2 + .58 * k)), ar = max(aro(r, .87, .09), aro(r, .64, .035) * .85) * (.7 + .3 * k); a = max(ar, di * .42); c = mix(som, vC, ar / max(a, .001)); }
            else if (tp < 2.5) {
              float di = smoothstep(.03, -.03, r - (.22 + .6 * k)), ar = aro(r, .89, .085) * step(.34, fract(an * 1.5915 + t * 1.3));
              float eq = smoothstep(.1, .05, abs(abs(vU.x) - abs(vU.y)) * .7071) * step(r, .46 * (.5 + .5 * k)) ;
              float lu = max(ar, eq); a = max(lu, di * (.34 + .22 * k * (.6 + .4 * sin(t * 18.)))); c = mix(vec3(.5, .03, .05), vC, lu / max(a, .001));
            }
            else if (tp < 3.5) {
              float sh = smoothstep(.6, .0, r) * vD.w, u = fract(an * .159155 + .25 + t * .05) * 7., id = floor(u), fr = fract(u);
              float ar = smoothstep(.075, .035, abs(r - .86)) * smoothstep(.0, .1, fr) * smoothstep(1., .9, fr), vivo = step(id + .5, k * 7.);
              vec3 cc = clamp(abs(mod(id / 7. * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.) * .8 + .2;
              float aa = ar * mix(.3, .96, vivo); a = max(sh, aa); c = mix(som, mix(vec3(1.), cc, vivo), aa / max(a, .001));
            }
            else if (tp < 4.5) { a = smoothstep(1., .15, r) * .36; c = som; }
            else if (tp < 5.5) { float ar = smoothstep(.025, -.025, abs(r - .84) - .11), f = fract(an * .15915 + .25), lleno = step(f, k); a = ar * mix(.34, .96, lleno) + smoothstep(.74, .2, r) * .2 * (1. - ar); c = mix(som, mix(vC, vec3(1.), .55 * step(1., k) * (.5 + .5 * sin(t * 9.))), ar); }
            else { a = aro(r, .1 + .82 * k, .05 + .07 * (1. - k)) * (1. - k); }
            a *= vD.z; if (a < .004) discard;
            gl_FragColor = vec4(c, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      const dec = new T.InstancedMesh(gDec, mDec, ND); dec.frustumCulled = false; dec.instanceMatrix.setUsage(T.DynamicDrawUsage); dec.count = 0; dec.renderOrder = 2; esc.add(dec);
      let nd = 0;
      const CM = [new T.Color('#fff2b0'), new T.Color('#ffc233'), new T.Color('#ff4a3a'), new T.Color('#ffb61c')], CN = new T.Color('#000000');
      function marca(x, z, s, tipo, k, alfa, c, y, w) {
        if (nd >= ND) return;
        ob.position.set(x, y || .035, z); ob.rotation.set(0, 0, 0); ob.scale.set(s, 1, s); ob.updateMatrix(); dec.setMatrixAt(nd, ob.matrix);
        aD.setXYZW(nd, k, tipo, alfa, w || 0); aC.setXYZ(nd, c.r, c.g, c.b); nd++;
      }
      const ondas = []; for (let i = 0; i < 26; i++) ondas.push({ v: 0, d: 1, x: 0, z: 0, s: 1, c: new T.Color() });
      let io = 0;
      function onda(x, z, s, c, d = .45) { const o = ondas[io]; io = (io + 1) % ondas.length; o.v = o.d = d; o.x = x; o.z = z; o.s = s; o.c.set(c); }

      /* ---------- letreros que suben: +1, +5, -3 ---------- */
      const texs = new Map();
      function texto(s) {
        let tx = texs.get(s); if (tx) return tx;
        const cv = document.createElement('canvas'); cv.width = 192; cv.height = 112; const c = cv.getContext('2d');
        c.font = '600 84px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 17; c.strokeStyle = '#3b2414'; c.strokeText(s, 96, 60); c.fillStyle = '#ffffff'; c.fillText(s, 96, 60);
        tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; texs.set(s, tx); return tx;
      }
      const flot = []; for (let i = 0; i < 18; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: texto('+1'), transparent: true, depthTest: false, depthWrite: false })); sp.visible = false; sp.renderOrder = 5; esc.add(sp); flot.push({ sp, v: 0, x: 0, y: 0, z: 0, val: 0, de: -1, s: 1 }); }
      ['+2', '+3', '+4', '+5', '+6', '-1', '-2', '-3'].forEach(texto);
      let ifl = 0;
      function flota(p, val) {
        let f = null;
        if (val > 0) for (const q of flot) if (q.de === p.i && q.val > 0 && q.v > .62) f = q;      // si acaba de salir uno, se le suma
        if (f) f.val += val; else { f = flot[ifl]; ifl = (ifl + 1) % flot.length; f.val = val; f.de = p.i; f.x = p.x + (val > 0 ? .62 : -.62) + (Math.random() - .5) * .16; f.z = p.z; f.y = 1.55;
          for (let r = 0; r < 2; r++) for (const q of flot) if (q !== f && q.sp.visible && q.v > .4 && Math.abs(q.x - f.x) < .8 && Math.abs(q.z - f.z) < .7 && Math.abs(q.y - f.y) < .4) f.y = q.y + .44; }   // que no se encimen
        f.v = .85; f.s = Math.abs(f.val) >= 5 ? 1.45 : 1; f.sp.material.map = texto((f.val > 0 ? '+' : '') + f.val); f.sp.material.color.set(f.val > 0 ? '#ffd84a' : '#ff6a55'); f.sp.visible = true;
      }

      /* ---------- muñecos ---------- */
      const gEstr = estrella(.15, .07, .05, 0), mEstr = new T.MeshBasicMaterial({ color: '#ffe14a' }), gCor = fundeGeo((() => { const g = G(cil(.25, .22, .13, '#ffd23f', 12)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(at(cono(.07, .17, '#ffd23f', 6), Math.sin(a) * .2, .14, Math.cos(a) * .2), at(bola(.035, i & 1 ? '#e2463c' : '#19a79e', 5), Math.sin(a) * .2, .25, Math.cos(a) * .2)); } return g; })());
      propios.push(gEstr, mEstr, gCor);
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), porta = new T.Group(), fig = X.figura(p.j), mar = new T.Group();
        fig.scale.setScalar(FS); porta.add(fig); giro.add(porta); g.add(giro, mar); g.position.set(p.x, 0, p.z); esc.add(g);
        for (let i = 0; i < 3; i++) { const e = new T.Mesh(gEstr, mEstr), a = i / 3 * TAU; e.position.set(Math.sin(a) * .5, 0, Math.cos(a) * .5); mar.add(e); }
        mar.position.y = (fig.H || 1.8) * FS + .28; mar.visible = false;
        const cor = new T.Mesh(gCor, mOro), f = fig.fig; cor.visible = false; cor.castShadow = true;
        if (f && f.head) { cor.position.set(0, (fig.H || 1.8) - (f.headY || 1.3) - .05, -.02); cor.rotation.x = -.1; f.head.add(cor); }
        // el palo para la piñata va en la mano derecha: se busca dónde termina el brazo
        let palo = null;
        if (f && f.arms && f.arms[1]) try {
          const A = f.arms[1], inv = new T.Matrix4(), bb = new T.Box3(); let ym = 0; g.updateMatrixWorld(true); inv.copy(A.matrixWorld).invert();
          A.traverse(q => { if (!q.isMesh || !q.geometry) return; if (!q.geometry.boundingBox) q.geometry.computeBoundingBox(); bb.copy(q.geometry.boundingBox).applyMatrix4(q.matrixWorld).applyMatrix4(inv); ym = Math.min(ym, bb.min.y); });
          palo = new T.Mesh(gPalo, mMate); palo.position.set(0, ym + .1, .03); palo.rotation.x = 2.79; palo.visible = false; A.add(palo);
        } catch (e) { palo = null; }
        return { g, giro, porta, fig, mar, cor, palo, paloK: 0, listo: 0, yaw: 0, s: 0, vs: 0, y: 0, vy: 0, arr: 0, gesto: '', tp: Math.random(), cc: new T.Color(p.j.col), alto: (fig.H || 1.8) * FS };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };

      /* ---------- marcador, reloj y letreros (no hay en la demostración del menú) ---------- */
      let hud = null, reloj = null, relojN = null, brillo = null, cartelE = null, daleE = null; const fichas = [];
      if (conDom) {
        if (!usos++) { hoja = MINI.el('style', null, CSS, document.head); }
        X.dom.classList.add('ll-raiz');
        brillo = MINI.el('div', 'll-brillo', null, X.dom);
        hud = MINI.el('div', 'll-hud', null, X.dom); hud.hidden = true;
        const lados = [MINI.el('div', 'll-lado', null, hud)]; reloj = MINI.el('div', 'll-reloj', null, hud); reloj.innerHTML = SVG.reloj; relojN = MINI.el('b', null, String(DUR), reloj); lados.push(MINI.el('div', 'll-lado', null, hud));
        jug.forEach((j, i) => {
          const c = MINI.el('div', 'll-j', null, lados[i < Math.ceil(n / 2) ? 0 : 1]); c.style.setProperty('--c', j.col);
          const cor = MINI.el('i', 'll-cor', null, c); cor.innerHTML = SVG.corona; MINI.el('i', 'll-pto', null, c); MINI.el('b', null, j.n, c);
          const m = MINI.el('span', 'll-mon', null, c); m.innerHTML = SVG.moneda; const num = MINI.el('b', 'll-num', '0', m), cd = MINI.el('span', 'll-cd', null, c), rel = MINI.el('i', null, null, cd);
          fichas.push({ c, num, rel, v: 0, k: -1 });
        });
      }
      function cartel(txt, clase) { if (!conDom) return; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'll-cartel' + (clase ? ' ' + clase : ''), txt, X.dom); }
      function marcador() {
        let l = null, m = 0, emp = false; for (const p of P) { if (p.mon > m) { m = p.mon; l = p; emp = false; } else if (p.mon === m) emp = true; }
        lider = emp ? null : l;
        P.forEach((p, i) => {
          PV[i].cor.visible = p === lider && fase !== 'podio';
          const f = fichas[i]; if (!f) return; f.c.classList.toggle('ll-lider', p === lider);
          if (f.v !== p.mon) { const sube = p.mon > f.v; f.v = p.mon; f.num.textContent = p.mon; f.c.classList.remove('ll-mas', 'll-menos'); void f.num.offsetWidth; f.c.classList.add(sube ? 'll-mas' : 'll-menos'); }
        });
      }

      /* ---------- cámara ---------- */
      const m = { az: 0, el: .05, d: 40, x: 0, y: 5.2, z: -7 }, co = Object.assign({}, m), JG = { d: 28, x: 0, y: 0, z: 0, az: 0, el: EL };
      let tEnc = 0, mg = { arr: 8, aba: 8, izq: 6, der: 6 };
      // Lo más cerca posible con toda la plaza y las cabinas en la zona libre (debajo del marcador, fuera de los botones).
      // En celular parado (angosto) no cabe todo el ancho de cerca: se ve una franja de la plaza más desde arriba y la cámara
      // sigue de lado a lado a quien juega (los cables quedan atravesados arriba, como en la pantalla ancha).
      let anch = 99;
      function encuadra() {
        const par = MINI.forma(W, Hh) < .45 && P.some(p => p.hum), pts = [], ya = Hh < 520 ? -1.05 : .25;
        anch = par ? 4.8 : BX + .7;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push([sx * anch, 0, sz * (BZ + (sz > 0 ? 1.2 : .3))], [sx * Math.min(AX, anch - .6), 2.7, sz * AZ]);
        for (const L of LIN) pts.push([-Math.min(XP - 1.9, anch), L.y + ya, L.z], [Math.min(XP - 1.9, anch), L.y + ya, L.z]);
        if (conDom) mg = MINI.margenes(X.dom, { hud: '.ll-hud', tactil: X.ent.humanos });
        if (par && conDom) mg = Object.assign({}, mg, { aba: MINI.margenes(X.dom, { hud: '.ll-hud' }).aba + 30 });   // parado: la plaza baja hasta abajo (el botón solo tapa una esquina)
        Object.assign(JG, MINI.encuadre(cam, pts, { az: 0, el: par ? 1.18 : EL, W, H: Hh, margen: mg })); azCam = JG.az;
      }
      // en la franja angosta: hacia dónde correrse para seguir a las personas (sin salirse de la plaza)
      function sigueX() { if (anch > BX) return 0; let sx = 0, k = 0; for (const p of P) if (p.hum) { sx += p.x; k++; } const lim = BX + .7 - anch; return clamp(k ? sx / k * .85 : 0, -lim, lim); }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .5; cam.position.y += (Math.random() - .5) * sac * .5; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      let kCam = 0;
      const pAc = [];
      // con la piñata la cámara se arrima a ella y a la gente, sin dejar a nadie fuera ni acercarse demasiado
      function acerca(k) {
        pAc.length = 0; for (const p of P) pAc.push([p.x, 0, p.z], [p.x, 2.5, p.z]); pAc.push([pin.x, 0, pin.z], [pin.x, pin.y + 1.4, pin.z]);
        const E = MINI.encuadre(cam, pAc, { az: JG.az, el: JG.el, W, H: Hh, margen: mg }), d = Math.max(E.d, JG.d * .74);
        const x0 = JG.x + sigueX(); m.x = x0 + (E.x - x0) * k; m.z = JG.z + (E.z - JG.z) * k; m.d = Math.min(JG.d, JG.d + (d - JG.d) * k);
      }
      function camara(dt) {
        if (fase === 'podio') return;
        let vel = 2.6;
        tEnc -= dt; if (tEnc <= 0) { tEnc = .5; encuadra(); }
        if (fase === 'intro') { const an = Math.min(1, cam.aspect / 1.6); m.az = Math.sin(tv * .2 - .6) * .34; m.el = .045; m.d = Math.min(41 / an, JG.d * 1.25); m.x = 0; m.y = 5.4; m.z = -7; vel = 5; }
        else {
          m.az = JG.az; m.el = JG.el; m.d = JG.d; m.x = JG.x + sigueX(); m.y = JG.y; m.z = JG.z;
          // con la piñata la cámara se arrima a ella, pero sin dejar a nadie fuera
          const quiere = fase === 'juego' && (pin.est === 2 || (pin.est === 1 && pin.t > .4) || (pin.est === 3 && pin.t < 1));
          kCam += ((quiere ? 1 : 0) - kCam) * (1 - Math.exp(-dt * (quiere ? 1.6 : 1.1)));
          if (kCam > .01) acerca(kCam);
          if (fase === 'remate' && tRem > 1.2 && ganador) { m.x = JG.x + (ganador.x - JG.x) * .62 + Math.sin(JG.az) * .4; m.z = JG.z + (ganador.z - JG.z) * .5 + Math.cos(JG.az) * .4; m.y = .8; m.d = Math.max(12, JG.d * .5); m.el = .54; vel = 2.2; }
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (m.el - co.el) * k; co.d += (m.d - co.d) * k; co.x += (m.x - co.x) * k; co.y += (m.y - co.y) * k; co.z += (m.z - co.z) * k; co.az += angdif(co.az, m.az) * k;
        pose();
      }

      /* ---------- música: un pulso suave que se acelera en la lluvia dorada ---------- */
      const BAJO = [110, 110, 164.8, 110, 130.8, 130.8, 196, 130.8, 146.8, 146.8, 220, 146.8, 164.8, 164.8, 196, 164.8], PENTA = [440, 523.3, 587.3, 659.3, 784, 880, 1046.5], ESC = [1, 1.125, 1.25, 1.5, 1.6667, 2, 2.25, 2.5, 3];
      function musica(dt) {
        if (fase !== 'juego') return; tComp -= dt; if (tComp > 0) return; if (tComp < -.5) tComp = 0;
        const fiesta = pin.est === 2;   // con la piñata, más rápido y con palmas
        tComp += oro ? .2 : fiesta ? .22 : .29; const k = comp++;
        if (k % 2 === 0) { const f = BAJO[(k >> 1) % 16] * (oro ? 1.5 : fiesta ? 1.335 : 1); son.tono(f, f, .2, 'triangle', .05); }
        if (fiesta && !oro) { if (k % 2) son.ruido(.05, 2600, 1900, .032, 1.4); if (k % 4 === 1) { const f = PENTA[(k * 3 >> 1) % 7] * 1.5; son.tono(f, f, .08, 'triangle', .022); } }
        else if (oro) { son.ruido(.03, 7000, 5000, .013, 2); if (k % 2) { const f = PENTA[(k * 3) % 7]; son.tono(f, f, .09, 'triangle', .026); } }
        else if (k % 4 === 3) { const f = PENTA[(k * 5 >> 2) % 7]; son.tono(f, f, .12, 'triangle', .02); }
      }

      /* ---------- la piñata cada cuadro: baja de su cabina, se columpia, se sacude con los golpes y pierde los picos ---------- */
      const vA = new T.Vector3(), vB = new T.Vector3(), ABAJO = new T.Vector3(0, -1, 0), VPS = 1.55;   // VPS: la piñata se dibuja más grande que su bola de choque, para que se luzca
      let pinOn = false;
      function cuadroPin(dt, ex) {
        const Vp = VP, c = pin.cab, on = pin.est === 2 && fase === 'juego';
        if (on !== pinOn) { pinOn = on; if (conDom && X.dom) X.dom.classList.toggle('ll-pinon', on); }   // los nombres se aclaran para que se vea la piñata
        // los picos que se cayeron y los dulces siguen aunque ya no haya piñata
        for (const q of Vp.picos) if (q.suelto) {
          const m = q.m; q.t += dt; q.v.y -= 15 * dt; m.position.addScaledVector(q.v, dt);
          if (m.position.y < .16) { m.position.y = .16; if (q.v.y < 0) { q.v.y *= -.3; q.v.x *= .5; q.v.z *= .5; q.w.multiplyScalar(.45); } }
          m.rotation.x += q.w.x * dt; m.rotation.y += q.w.y * dt; m.rotation.z += q.w.z * dt;
          const e = q.t > 2.3 ? Math.max(.001, 1 - (q.t - 2.3) / .35) : 1; m.scale.setScalar(e); if (q.t > 2.65) { m.visible = false; q.suelto = false; }
        }
        let vivos = 0;
        for (let i = 0; i < ND2; i++) {
          const d = DUL[i]; if (d.v <= 0) { if (d.s) { d.s = 0; ob.position.set(0, -50, 0); ob.rotation.set(0, 0, 0); ob.scale.setScalar(.001); ob.updateMatrix(); dul.setMatrixAt(i, ob.matrix); vivos++; } continue; }
          vivos++; d.v -= dt; d.vy -= 15 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.r += d.w * dt;
          if (d.y < .09) { d.y = .09; if (d.vy < 0) { d.vy *= -.35; d.vx *= .55; d.vz *= .55; d.w *= .5; } }
          ob.position.set(d.x, d.y, d.z); ob.rotation.set(d.r * .6, d.r, 0); ob.scale.setScalar(Math.max(.001, Math.min(1, d.v / .3))); ob.updateMatrix(); dul.setMatrixAt(i, ob.matrix);
        }
        dul.count = vivos ? ND2 : 0; if (vivos) dul.instanceMatrix.needsUpdate = true; ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
        if (!pin.est || !c) { if (Vp.g.visible || Vp.cuerda.visible) Vp.g.visible = Vp.cuerda.visible = false; return; }
        // de dónde cuelga y qué tanto ha bajado (k = 1: colgando completa)
        const L = LIN[PL], px = c.x + L.s * L.v * vl[PL] * ex, py = c.y - 2.3 - c.gol * c.gol * .14, pzz = L.z, bx = pin.x + pin.vx * ex, bz = pin.z + pin.vz * ex;
        let k = 1, s = 1;
        if (pin.est === 1) { const u = clamp((pin.t + ex) / BAJA, 0, 1) - 1; k = 1 + 2.4 * u * u * u + 1.4 * u * u; s = .45 + .55 * Math.min(1, k); }
        else if (pin.est === 3) { const u = clamp(pin.t / (pin.roto ? .5 : .9), 0, 1); k = 1 - u * u; if (!pin.roto) s = Math.max(.001, k); }
        const tx = px + (bx - px) * k, ty = py + (pin.y + PIN_R - py) * k, tz = pzz + (bz - pzz) * k;
        Vp.cuerda.visible = k > .03; Vp.g.visible = !(pin.est === 3 && pin.roto);
        vA.set(tx - px, ty - py, tz - pzz); const lc = vA.length();
        if (lc > .01) { Vp.cuerda.position.set(px, py, pzz); Vp.cuerda.quaternion.setFromUnitVectors(ABAJO, vA.multiplyScalar(1 / lc)); Vp.cuerda.scale.set(1, lc, 1); }
        if (!Vp.g.visible) return;
        // cuelga de la cuerda, gira despacio y se sacude cuando le pegan
        Vp.sac = Math.max(0, Vp.sac - dt * 2.6); Vp.spinV *= Math.exp(-2.4 * dt); Vp.spin += Vp.spinV * dt; Vp.spin *= Math.exp(-.7 * dt);
        const sh = Vp.sac * Vp.sac, lr = Math.max(.5, pin.L), sq = 1 + sh * .2 * Math.sin(tv * 40);
        Vp.g.position.set(tx + Math.sin(tv * 47) * sh * .18, ty - PIN_R * VPS * s + Math.sin(tv * 39) * sh * .1, tz + Math.cos(tv * 43) * sh * .14);
        Vp.g.rotation.set(-Math.atan2(pin.oz, lr) * k, 0, Math.atan2(pin.ox, lr) * k);
        Vp.giro.rotation.set(Math.sin(tv * 1.3) * .06 + sh * Math.sin(tv * 31) * .3, Math.sin(tv * .8) * .45 + Vp.spin, Math.sin(tv * 1.7) * .05 + sh * Math.sin(tv * 27) * .25);
        Vp.g.scale.set(VPS * s * sq, VPS * s / sq, VPS * s * sq);
        if (pin.est < 3) marca(bx, bz, ALC / .86, 3, (7 - pin.picos) / 7, pin.est === 1 ? clamp(k, 0, 1) : 1, CM[3], .045, .42);
        if (pin.est === 2 && Math.random() < dt * 5) ch.emite(tx + (Math.random() - .5) * 1.4, ty - .6, tz + (Math.random() - .5) * .8, { n: 1, col: PAL, vel: .3, arriba: .2, tam: .09, vida: 1.4, g: 3, plano: true });
      }

      /* ---------- cada cuadro ---------- */
      function cuadro(dt) {
        const jg = fase === 'juego', ex = jg ? acum : 0, enCancha = jg || fase === 'remate' || fase === 'cuenta';
        mDec.uniforms.t.value = tv; sac = Math.max(0, sac - dt * 3); nSon = 0; nd = 0;
        kOro += ((oro && fase !== 'podio' ? 1 : 0) - kOro) * (1 - Math.exp(-dt * 1.6));
        if (Math.abs(kOro - kOro0) > .004) { kOro0 = kOro; sol.color.copy(cSol0).lerp(cSol1, kOro); hemi.color.copy(cHem0).lerp(cHem1, kOro); sol.intensity = 2.35 + .3 * kOro; }
        // cabinas, banderines y nubes
        for (let i = 0; i < CAB.length; i++) {
          const c = CAB[i], L = LIN[c.l]; c.gol = Math.max(0, c.gol - dt * 3.2);
          ob.position.set(c.x + L.s * L.v * vl[c.l] * ex, c.y - c.gol * c.gol * .14, L.z); ob.rotation.set(Math.sin(c.gol * 14) * c.gol * .12, 0, Math.sin(tv * 1.7 + c.u0) * (.04 + .03 * kOro)); ob.scale.setScalar(1 + c.gol * .05); ob.updateMatrix();
          cabC.setMatrixAt(i, ob.matrix); cabT.setMatrixAt(i, ob.matrix);
        }
        cabC.instanceMatrix.needsUpdate = cabT.instanceMatrix.needsUpdate = true; ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
        banderines();
        for (let i = 0; i < nubes.length; i++) { const nb = nubes[i]; nb.position.x += dt * (.5 + (i % 3) * .2); if (nb.position.x > 210) nb.position.x = -210; }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); for (const f of flot) if (f.sp.visible) { f.sp.visible = false; f.v = 0; } return; }

        // lo que cae y lo que está en el suelo
        let nm = 0, nb = 0, nma = 0;
        for (let k = 0; k < IT.length; k++) {
          const it = IT[k], s = it.s + (it.est < 2 ? ex : 0), u = it.est < 2 ? Math.min(1, s / it.T) : 1; let x = it.x, z = it.z, y = 0;
          if (it.est === 0) { const e = 1 - (1 - u) * (1 - u); x = it.x0 + (it.x - it.x0) * e; z = it.z0 + (it.z - it.z0) * e; y = Math.max(0, it.y0 + it.v0 * s - .5 * it.g * s * s); }
          else if (it.est === 1) { x = it.x0 + (it.x - it.x0) * u; z = it.z0 + (it.z - it.z0) * u; y = Math.max(0, it.y0 + it.v0 * s - .5 * it.g * s * s); }
          const tS = it.est === 2 ? it.vida0 - it.vida : 0, parp = it.est === 2 && it.vida < 1.3 && (it.vida * 8 % 1) > .58, sal = Math.min(1, s * 7);
          if (it.tipo === MONEDA) {
            if (nm < NM) {
              const bote = it.est === 2 ? .36 * Math.abs(Math.sin(tS * 10)) * Math.exp(-tS * 5.5) : 0, e = parp ? 0 : (it.est === 0 ? .25 + .75 * sal : 1);
              ob.position.set(x, y + .43 + bote + (it.est === 2 ? Math.sin(tv * 3 + it.giro) * .04 : 0), z); ob.rotation.set(it.est === 1 ? s * 13 : it.est === 0 ? .25 : 0, it.giro + (it.est === 2 ? tv * 4.2 : s * 8), 0); ob.scale.setScalar(e); ob.updateMatrix(); mon.setMatrixAt(nm++, ob.matrix);
            }
            if (it.est === 0) marca(it.x, it.z, .64, 0, u, sal, CM[0]); else marca(it.x, it.z, .44, 4, 0, parp ? 0 : it.est === 1 ? u * .7 : 1, CN, .03);
          } else if (it.tipo === BOLSA) {
            if (nb < NB) {
              const ap = it.est === 2 ? Math.exp(-tS * 7) * Math.cos(tS * 16) * .3 : 0, e = parp ? 0 : .3 + .7 * sal;
              ob.position.set(x, y, z); ob.rotation.set(it.est === 0 ? Math.sin(s * 6) * .22 : 0, it.giro + (it.est === 2 ? tv * 1.6 : s * 3), it.est === 0 ? Math.cos(s * 5) * .18 : 0); ob.scale.set(e * (1 + ap * .5), e * (1 - ap), e * (1 + ap * .5)); ob.updateMatrix(); bol.setMatrixAt(nb++, ob.matrix);
            }
            if (it.est === 0) marca(it.x, it.z, .82, 1, u, sal, CM[1]); else marca(it.x, it.z, .62, 4, 0, parp ? 0 : 1, CN, .03);
          } else if (it.tipo === MACETA) {
            if (nma < NMA) { ob.position.set(x, y + .45, z); ob.rotation.set(s * 3.4 * (1 - u * .4), it.giro, s * 2.6); ob.scale.setScalar(.35 + .65 * sal); ob.updateMatrix(); mac.setMatrixAt(nma++, ob.matrix); }
            marca(it.x, it.z, RM + .16, 2, u, sal, CM[2]);
          }
        }
        ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
        mon.count = nm; bol.count = nb; mac.count = nma; mon.instanceMatrix.needsUpdate = bol.instanceMatrix.needsUpdate = mac.instanceMatrix.needsUpdate = true;
        cuadroPin(dt, ex);

        // muñecos
        for (let i = 0; i < n; i++) {
          const p = P[i], o = PV[i], x = p.x + p.vx * ex, z = p.z + p.vz * ex, sp = Math.hypot(p.vx, p.vz), mareo = p.atur > 0 && p.tAt === 2;
          o.vy -= 26 * dt; o.y = Math.max(0, o.y + o.vy * dt); if (o.y === 0) o.vy = 0;
          o.g.position.set(x, o.y, z);
          const cercaPin = jg && pin.est === 2 && Math.hypot(pin.x - p.x, pin.z - p.z) < ALC + 1, hacia = p.atur > 0 ? o.yaw : p.emb > 0 || p.gol > 0 ? p.mira : sp > .9 ? Math.atan2(p.vx, p.vz) : cercaPin ? Math.atan2(pin.x - p.x, pin.z - p.z) : jg ? o.yaw : 0;
          o.yaw += angdif(o.yaw, hacia) * Math.min(1, dt * (p.emb > 0 || p.gol > 0 ? 30 : 13)); o.giro.rotation.y = o.yaw + (mareo ? Math.sin(tv * 3.1) * .5 : 0);
          o.vs += (-210 * o.s - 15 * o.vs) * dt; o.s = clamp(o.s + o.vs * dt, -.42, .42); const sy = 1 + o.s; o.porta.scale.set(1 - o.s * .55, sy, 1 - o.s * .55);
          let modo = false, cara = 'feliz', inc = 0, lad = 0;
          if (mareo) { modo = 'triste'; cara = p.atur > MAREO - .4 ? 'wow' : 'triste'; lad = Math.sin(tv * 7.3) * .17; inc = Math.sin(tv * 5.1) * .1; }
          else if (p.atur > 0) { modo = 'cae'; cara = 'wow'; inc = -.2; }
          else if (p.emb > 0) { modo = 'empuja'; cara = 'enojo'; inc = .2; }
          else if (p.gol > 0) { modo = false; cara = 'risa'; inc = -.06; }
          else if (fase === 'remate') { if (tRem > .5) { modo = p === ganador ? 'festeja' : orden && orden[n - 1] === p.i && n > 2 ? 'triste' : false; cara = p === ganador ? 'risa' : modo === 'triste' ? 'triste' : 'normal'; } }
          else if (sp > 3.4) { modo = 'corre'; cara = p.racha > 3 ? 'risa' : 'feliz'; } else if (sp > .5) modo = true;
          o.fig.anim(tv + i * .37, modo); gesto(o, cara);
          o.porta.rotation.x += (inc - o.porta.rotation.x) * Math.min(1, dt * 14); o.porta.rotation.z = lad;
          if (o.arr > 0) { o.arr -= dt; const f = o.fig.fig; if (f && f.arms) { const q = Math.min(1, o.arr / .12); f.arms[0].rotation.z += (2.7 - f.arms[0].rotation.z) * q; f.arms[1].rotation.z += (-2.7 - f.arms[1].rotation.z) * q; } }
          // el palazo: el brazo derecho va para atrás y luego para arriba, hacia la piñata
          // (junto a la piñata, el palo se queda listo: medio levantado)
          o.listo += ((cercaPin && p.atur <= 0 && p.emb <= 0 ? 1 : 0) - o.listo) * Math.min(1, dt * 8);
          if ((p.gol > 0 || o.listo > .01) && o.fig.fig && o.fig.fig.arms) {
            const A = o.fig.fig.arms[1]; let b = A.rotation.x; b += (-1.75 - b) * o.listo;
            if (p.gol > 0) { const u = 1 - p.gol / GOL_T; let r = u < .3 ? b + (.5 - b) * (u / .3) : u < .55 ? .5 - 3.05 * ((u - .3) / .25) : -2.55; if (u > .82) r += (b - r) * ((u - .82) / .18); A.rotation.x = r; } else A.rotation.x = b;
          }
          if (o.palo) { const quiere = jg && (pinViva() || (pin.est === 3 && pin.t < .7)); o.paloK += ((quiere ? 1 : 0) - o.paloK) * Math.min(1, dt * 9); o.palo.visible = o.paloK > .03; if (o.palo.visible) o.palo.scale.setScalar(.72 * o.paloK); }
          o.mar.visible = mareo; if (mareo) { o.mar.rotation.y = tv * 6.5; o.mar.children.forEach((e, q) => { e.rotation.y = -tv * 6.5; e.position.y = Math.sin(tv * 8 + q * 2) * .06; }); }
          o.g.visible = !(p.inv > 0 && p.atur <= 0 && jg) || Math.sin(tv * 42) > -.25;
          if (p.emb > 0 && Math.random() < .8) ch.emite(x, .15, z, { n: 1, col: ['#ffffff', '#efe6dc'], vel: .9, arriba: 1.1, tam: .17, vida: .34, g: 3 });
          else if (jg && sp > 5 && p.atur <= 0) { o.tp -= dt; if (o.tp <= 0) { o.tp = .16; ch.emite(x - p.vx * .05, .08, z - p.vz * .05, { n: 1, col: ['#f3ece4', '#e3dad0'], vel: .5, arriba: .8, tam: .1, vida: .3, g: 2.5 }); } }
          if (enCancha) marca(x, z, .8, 5, jg ? 1 - p.cd / EMB_CD : 1, 1, o.cc, .025);
          const f = fichas[i]; if (f) { const k = Math.round((1 - p.cd / EMB_CD) * 25) / 25; if (f.k !== k) { f.k = k; f.rel.style.transform = 'scaleX(' + k + ')'; } }
          const q = MINI.aPantalla(x, o.y + o.alto + .42 + (o.cor.visible ? .22 : 0), z, cam, W, Hh); pon(i, q[0], q[1], enCancha && q[2]);
        }
        // ondas y letreros
        for (const o of ondas) if (o.v > 0) { o.v -= dt; if (o.v > 0) marca(o.x, o.z, o.s, 6, 1 - o.v / o.d, 1, o.c, .045); }
        dec.count = nd; dec.instanceMatrix.needsUpdate = true; aD.needsUpdate = true; aC.needsUpdate = true;
        for (const f of flot) if (f.v > 0) {
          f.v -= dt; if (f.v <= 0) { f.sp.visible = false; continue; }
          const k = 1 - f.v / .85, e = (k < .16 ? .4 + k / .16 * .85 : 1.25 - Math.min(1, (k - .16) / .2) * .25) * f.s;
          f.sp.position.set(f.x, f.y + k * (2 - k) * 1.05, f.z); f.sp.scale.set(1.5 * e, .875 * e, 1); f.sp.material.opacity = Math.min(1, f.v * 5);
        }
        // confeti de la lluvia dorada, sobre todo por las orillas
        if (jg && oro) { tConf -= dt; if (tConf <= 0) { tConf = .06; const lado = Math.random(); ch.emite(lado < .6 ? (Math.random() * 2 - 1) * 14 : (lado < .8 ? -1 : 1) * (11.5 + Math.random() * 3), 8.5 + Math.random() * 2, lado < .6 ? -6 - Math.random() * 5 : (Math.random() * 2 - 1) * 6, { n: 2, col: ['#ffd23f', '#ffb52e', '#fff6c2', '#ff8a2e', '#ffffff', '#e9578e'], vel: 1.3, arriba: 0, tam: .13, vida: 3.4, g: 4, plano: true, rx: 2 }); } }
        if (fase === 'remate' && tRem > 1.2 && ganador) { if (!dijo) { dijo = true; ui.aviso('¡' + ganador.j.n + ' juntó más monedas!', ganador.j.col, 2400); son.notas([523, 659, 784], .1, 'triangle', .13); } tConf -= dt; if (tConf <= 0) { tConf = .08; ch.emite(ganador.x, 5.4, ganador.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.2, arriba: 1.4, tam: .12, vida: 2, g: 5, plano: true, rx: 3.6 }); } }
        // reloj
        if (jg && relojN) { const s = Math.max(0, Math.ceil(DUR - t)); if (s !== ultSeg) { ultSeg = s; relojN.textContent = s; if (s <= 3 && s > 0) { reloj.classList.add('ll-ult'); son.tono(880, 880, .11, 'square', .06); } } }
        musica(dt); ch.tick(dt); camara(dt);
      }

      /* ---------- el final: cada quien sobre su pila de monedas ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); pod.g.position.set(0, 0, 1.4);
        if (hud) hud.hidden = true; if (brillo) brillo.classList.remove('ll-on'); if (cartelE) { cartelE.remove(); cartelE = null; }
        P.forEach((p, i) => { pon(i, 0, 0, false); PV[i].g.visible = false; PV[i].cor.visible = false; PV[i].mar.visible = false; });
        bol.count = mac.count = 0; dec.count = 0; mJard.visible = false; if (X.dom) X.dom.classList.remove('ll-pinon'); VP.g.visible = VP.cuerda.visible = false; for (const q of VP.picos) q.m.visible = false; for (const d of DUL) d.v = 0; dul.count = 0;
        PV.forEach(o => { if (o.palo) o.palo.visible = false; }); if (daleE) { daleE.remove(); daleE = null; }
        const xs = [[-1.35, 1.35], [0, -2.6, 2.6], [-1.3, -3.9, 1.3, 3.9]][ord.length - 2] || [0], nm = [8, 5, 3, 2], cs = ['#ffc531', '#d9dfe7', '#e39a5c', '#f3e3cf'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.4;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = nm[k] * .2, pf = [[0, 0], [1.06, 0]]; for (let j = 0; j < nm[k]; j++) pf.push([1.1, j * .2 + .04], [1.1, j * .2 + .16], [1.04, j * .2 + .2]); pf.push([.86, h], [.84, h - .03], [0, h - .03]);
          const pila = new T.Mesh(new T.LatheGeometry(pf.map(q => new T.Vector2(q[0], q[1])), 30), new T.MeshStandardMaterial({ color: cs[k], metalness: k < 3 ? .7 : 0, roughness: k < 3 ? .3 : .6, envMapIntensity: 1.1, emissive: k ? '#000000' : '#8a4e00', emissiveIntensity: .35 }));
          pila.position.set(x, 0, 0); pila.castShadow = pila.receiveShadow = true; pod.g.add(pila);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.18); o.fig.position.set(x, h - .03, .1); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; co.el = -.03; co.z = 1.4; co.y = 2.75; sac = 0; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) { const fr = Math.min(.46, (pod.items.length * 48 + 174) / Hh); co.x = 0; co.d = Math.max(10.5, (pod.ancho + .5) / (tf * asp)); co.y = Math.max(.5, co.d * tf * (.9 - 2 * fr)); co.el = Math.asin(clamp((2.5 - co.y) / co.d, -.2, .4)); pose(); return; }   // pantalla angosta: los resultados van abajo y el podio sube
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(10.5, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 2.75; co.el = -.03; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 15, 8.5, 1 + (Math.random() - .5) * 4, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        // monedas que siguen cayendo detrás, de adorno
        for (let i = 0; i < 36; i++) { const u = (tv * .34 + i * .277) % 1, x = Math.sin(i * 12.9898) * 11, z = -2.2 - (i * 7 % 5) * 1.1; ob.position.set(x, 9.5 - u * 9.1, z); ob.rotation.set(0, tv * 6 + i, 0); ob.scale.setScalar(u > .96 ? (1 - u) * 25 : 1); ob.updateMatrix(); mon.setMatrixAt(i, ob.matrix); }
        mon.count = 36; mon.instanceMatrix.needsUpdate = true; ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
        for (const it of pod.items) {
          const o = it.o;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else { o.fig.anim(tv + it.k, false); gesto(o, it.k === 1 ? 'feliz' : 'normal'); const f = o.fig.fig; if (it.k === 1 && f && f.arms) f.arms[0].rotation.z = 2.4 + .2 * Math.sin(tv * 9); }
        }
        encPodio();
      }

      const sonMon = (p, v) => {
        if (nSon++ > 2) return; const vol = p.hum ? 1 : .55;
        if (v >= 5) { son.notas([660, 880, 1320], .055, 'triangle', .11 * vol); son.ruido(.14, 6000, 9000, .045 * vol, 3); return; }
        const f = 880 * ESC[Math.min(8, p.racha - 1)]; son.tono(f, f, .06, 'square', .035 * vol); son.tono(f * 1.5, f * 1.5, .17, 'triangle', .085 * vol, .05);
      };
      const monedas = () => { for (let i = 0; i < 3; i++) { const f = 1400 + Math.random() * 900; son.tono(f, f * .9, .07, 'triangle', .04, i * .05); } };

      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase !== 'intro' && fase !== 'podio') { Object.assign(co, { az: JG.az, el: JG.el, d: JG.d, x: JG.x, y: JG.y, z: JG.z }); pose(); } else if (fase === 'intro') { camara(0); Object.assign(co, m); pose(); } },
        muestraHud() { if (hud) hud.hidden = false; },
        sale(it, cb) {
          if (tv - tTic > .07) { tTic = tv; const f = it.tipo === MACETA ? 300 : it.tipo === BOLSA ? 620 : 980; son.tono(f, f * (it.tipo === MACETA ? .7 : 1.25), .06, it.tipo === MACETA ? 'square' : 'sine', it.tipo === MACETA ? .028 : .022); }
          ch.emite(it.x0, it.y0 + .1, it.z0, { n: 3, col: it.tipo === MACETA ? ['#ff8a7a', '#ffffff'] : ['#fff6c2', '#ffd23f'], vel: .9, arriba: .2, tam: .1, vida: .3, g: 4 });
        },
        cobra(p, it, v, aire) {
          const o = PV[p.i], y = aire ? HA : .5;
          ch.emite(it.cx, y, it.cz, { n: v >= 5 ? 18 : 7, col: ['#fff6c2', '#ffd23f', '#ffffff', '#ffb52e'], vel: v >= 5 ? 3.6 : 2.4, arriba: v >= 5 ? 3.6 : 2.6, tam: v >= 5 ? .14 : .11, vida: .42 });
          onda(it.cx, it.cz, v >= 5 ? 1.5 : 1, v >= 5 ? '#ffc233' : '#fff2b0', .36); flota(p, v); sonMon(p, v);
          o.vs += 3.4 + (v >= 5 ? 2 : 0); if (aire) o.arr = .26; marcador();
        },
        aterriza(it) { if (it.tipo === BOLSA) { son.tono(170, 90, .12, 'sine', .08); ch.emite(it.x, .1, it.z, { n: 6, col: ['#f3ece4', '#e3dad0'], vel: 1.6, arriba: 1, tam: .13, vida: .35, g: 3 }); onda(it.x, it.z, 1.1, '#ffffff', .32); } else if (tv - tTic > .06) { tTic = tv; son.tono(1650, 1250, .035, 'sine', .016); } },
        rompe(it) {
          ch.emite(it.x, .25, it.z, { n: 12, col: ['#d2693c', '#b9552c', '#e58555', '#5a3b2a'], vel: 3.2, arriba: 3, tam: .14, vida: .55 }); ch.emite(it.x, .3, it.z, { n: 5, col: ['#3fae5a', '#ff5c8a'], vel: 2, arriba: 3.4, tam: .12, vida: .6 });
          onda(it.x, it.z, 1.25, '#ff6a55', .4); son.ruido(.16, 2600, 600, .09, .9); son.tono(200, 80, .12, 'sine', .07);
        },
        macetazo(p, it, k) {
          const o = PV[p.i]; o.s = -.36; o.vs = 0; o.vy = 5.5; sac = Math.max(sac, .6);
          ch.emite(p.x, o.alto, p.z, { n: 16, col: ['#d2693c', '#b9552c', '#e58555', '#5a3b2a', '#3fae5a'], vel: 3.6, arriba: 3.6, tam: .15, vida: .6 }); ch.emite(p.x, o.alto + .2, p.z, { n: 8, col: ['#ffe14a', '#ffffff'], vel: 3, arriba: 2.4, tam: .1, vida: .4 });
          onda(p.x, p.z, 1.7, '#ff4a3a', .5); son.ruido(.2, 2400, 500, .15, .9); son.tono(520, 150, .24, 'square', .07); son.tono(880, 420, .55, 'sine', .05, .12);
          if (k) { flota(p, -k); monedas(); } marcador();
          if (p.hum) ui.aviso('¡Macetazo!', '#e2412f', 1100);
        },
        embiste(p) { const o = PV[p.i]; o.vs -= 3.2; son.ruido(.2, 700, 2800, p.hum ? .1 : .055, .7); ch.emite(p.x, .3, p.z, { n: 7, col: ['#ffffff', p.j.col], vel: 2.4, arriba: 1.5, tam: .16, vida: .38, g: 4 }); onda(p.x, p.z, 1.3, p.j.col, .34); },
        empujon(A, B, k, rob, nx, nz) {
          const o = PV[B.i]; o.s = -.26; o.vy = 3.2; sac = Math.max(sac, .4);
          ch.emite((A.x + B.x) / 2, 1.1, (A.z + B.z) / 2, { n: 12, col: ['#ffffff', '#ffe27a', A.j.col, B.j.col], vel: 3.6, arriba: 2.8, tam: .13, vida: .42 });
          son.tono(240, 90, .14, 'sine', .17); son.ruido(.08, 2000, 800, .09, 1.2);
          if (k + rob) { flota(B, -(k + rob)); monedas(); }
          if (rob) { flota(A, rob); PV[A.i].vs += 2.5; son.notas([988, 1319], .05, 'square', A.hum ? .05 : .03); ch.emite(A.x, 1.7, A.z, { n: 6, col: ['#fff6c2', '#ffd23f'], vel: 2, arriba: 2.4, tam: .1, vida: .4 }); }
          marcador();
        },
        choque(A, B) { ch.emite((A.x + B.x) / 2, 1.1, (A.z + B.z) / 2, { n: 14, col: ['#ffffff', '#ffe27a'], vel: 4, arriba: 3, tam: .12, vida: .4 }); son.tono(320, 320, .07, 'square', .07); son.ruido(.1, 3000, 1200, .1, 1.5); sac = Math.max(sac, .45); PV[A.i].s = PV[B.i].s = -.2; },
        // rachas de macetas: un "¡ojo!" de dos notas para que se note que viene algo
        patron() { son.tono(660, 560, .1, 'square', .04); son.tono(560, 420, .16, 'square', .04, .11); },
        pinSale() {
          const Vp = VP; Vp.bola.visible = true; Vp.sac = 0; Vp.spin = 0; Vp.spinV = 0;
          for (const q of Vp.picos) { if (q.m.parent !== Vp.giro) Vp.giro.add(q.m); q.m.position.copy(q.p0); q.m.quaternion.copy(q.q0); q.m.scale.setScalar(1); q.m.visible = true; q.suelto = false; q.t = 0; }
          const c = pin.cab; if (c) { c.gol = 1; ch.emite(c.x, c.y - 2.4, LIN[PL].z, { n: 16, col: PAL, vel: 2.2, arriba: .6, tam: .12, vida: 1.6, g: 3, plano: true }); }
          son.notas([523, 659, 784, 1047], .07, 'triangle', .1); son.ruido(.6, 450, 1500, .05, 1.2);
        },
        pinLista() {
          son.notas([784, 988, 1175], .06, 'triangle', .08);
          if (!conDom) return; if (daleE) daleE.remove();
          daleE = MINI.el('div', 'll-dale', null, X.dom); ['¡Dale,', 'dale,', 'dale!'].forEach(s => MINI.el('b', null, s, daleE));
        },
        swing(p) { const o = PV[p.i]; o.vy = Math.max(o.vy, 3.4); o.vs -= 1.4; if (p.hum || tv - tTic > .05) son.ruido(.12, 600, 2400, p.hum ? .07 : .03, .8); },
        falla() { /* ya sonó el silbido del palo */ },
        golpea(p) {
          const Vp = VP, k = pin.gol / pin.nec; Vp.sac = 1; Vp.spinV += (Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 2.5); sac = Math.max(sac, .14); PV[p.i].vs += 2;
          ch.emite(pin.x, pin.y, pin.z, { n: 9, col: PAL, vel: 3.2, arriba: 2.2, tam: .12, vida: 1.1, g: 6, plano: true });
          ch.emite(pin.x, pin.y - .2, pin.z, { n: 5, col: ['#ffffff', '#fff3b0'], vel: 4, arriba: 1.5, tam: .1, vida: .25, g: 2 });
          son.tono(150 + 90 * k, 70, .14, 'sine', p.hum ? .22 : .15); son.ruido(.1, 1700 + 900 * k, 450, p.hum ? .13 : .09, 1.1);
          if (daleE) { daleE.classList.remove('ll-pum'); void daleE.offsetWidth; daleE.classList.add('ll-pum'); }
        },
        // se le cae un pico: sale volando para afuera y rebota en el piso
        pico(dx, dz) {
          const Vp = VP; let q = null, c = 0;
          for (const o of Vp.picos) if (!o.suelto && o.m.parent === Vp.giro && Math.random() * ++c < 1) q = o;
          if (!q) return;
          esc.attach(q.m); q.suelto = true; q.t = 0; vB.set(0, 1, 0).applyQuaternion(q.m.quaternion);
          q.v.set(vB.x * 3 + dx * 1.5, Math.max(1.6, vB.y * 3 + 2.4), vB.z * 3 + dz * 1.5); q.w.set(ra(-9, 9), ra(-9, 9), ra(-9, 9));
          son.ruido(.2, 3400, 900, .1, .7); son.tono(760, 520, .08, 'triangle', .07);
          ch.emite(q.m.position.x, q.m.position.y, q.m.position.z, { n: 10, col: PAL, vel: 2.5, arriba: 2, tam: .13, vida: 1.3, g: 5, plano: true });
        },
        // revienta: los picos que quedan salen volando, llueven dulces y papelitos (las monedas ya las regó el juego)
        revienta(p) {
          const Vp = VP, x = pin.x, y = pin.y, z = pin.z;
          for (const q of Vp.picos) if (!q.suelto && q.m.parent === Vp.giro) { esc.attach(q.m); q.suelto = true; q.t = .3; vB.set(0, 1, 0).applyQuaternion(q.m.quaternion); q.v.set(vB.x * 5, vB.y * 4 + 3, vB.z * 5); q.w.set(ra(-12, 12), ra(-12, 12), ra(-12, 12)); }
          Vp.bola.visible = false;
          let k = 0; for (let i = 0; i < ND2 && k < 28; i++) { const d = DUL[i]; if (d.v > 0) continue; k++; const a = Math.random() * TAU, v = 1.5 + Math.random() * 3.6; d.v = 2.1 + Math.random() * .8; d.s = 1; d.x = x; d.y = y; d.z = z; d.vx = Math.sin(a) * v; d.vz = Math.cos(a) * v; d.vy = 2 + Math.random() * 4.5; d.r = Math.random() * TAU; d.w = ra(-10, 10); }
          ch.emite(x, y, z, { n: 44, col: PAL.concat(['#ffffff']), vel: 6, arriba: 5, tam: .16, vida: 2.4, g: 5, plano: true });
          ch.emite(x, y, z, { n: 26, col: ['#ffd23f', '#fff6c2', '#ffffff'], vel: 6.5, arriba: 4, tam: .15, vida: .7 });
          onda(x, z, 4.6, '#ffd23f', .6); onda(x, z, 2.8, '#ff4fa3', .45); sac = Math.max(sac, .9);
          son.ruido(.35, 700, 4600, .22, .5); son.tono(210, 55, .36, 'sine', .22); son.notas([784, 988, 1175, 1568, 1976], .055, 'triangle', .11); monedas();
          if (daleE) { const e = daleE; daleE = null; e.classList.remove('ll-pum'); e.classList.add('ll-fuera'); setTimeout(() => e.remove(), 340); }
          if (p) { flota(p, BONO); PV[p.i].arr = .5; PV[p.i].vs += 3; ui.aviso('¡' + p.j.n + ' la rompió! +' + BONO, p.j.col, 1700); marcador(); }
        },
        oro() { cartel('¡Lluvia dorada!'); if (reloj) reloj.classList.add('ll-oro'); if (brillo) brillo.classList.add('ll-on'); son.notas([523, 659, 784, 1047, 1319], .075, 'triangle', .13); },
        tiempo() {
          cartel('¡Tiempo!', 'll-blanco'); if (daleE) { daleE.remove(); daleE = null; } if (reloj) { reloj.classList.remove('ll-oro', 'll-ult'); relojN.textContent = '0'; } if (brillo) brillo.classList.remove('ll-on');
          son.tono(1500, 1500, .55, 'square', .06); son.tono(1130, 1130, .55, 'square', .05); son.ruido(.5, 3200, 3000, .05, 6);
          for (const it of IT) if (it.est < 2 || it.tipo !== MONEDA) ch.emite(it.est === 2 ? it.x : it.cx || it.x, it.est === 2 ? .4 : 2.5, it.est === 2 ? it.z : it.cz || it.z, { n: 4, col: ['#ffffff', '#fff6c2'], vel: 1.4, arriba: 1.2, tam: .12, vida: .4, g: 3 });
          marcador(); dijo = false;
        },
        cierra() {
          ch.cierra(); texs.forEach(x => x.dispose()); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose()); esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc);
          if (conDom) { [hud, brillo, cartelE, daleE].forEach(e => e && e.remove()); X.dom.classList.remove('ll-raiz', 'll-pinon'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) {
        X.ui.intro({ titulo: 'Lluvia de Monedas', regla: 'Las cabinas del teleférico sueltan monedas: atrapa todas las que puedas en 45 segundos. Cuando baje la piñata, ¡pégale hasta que reviente!', accion: 'pegar y empujar', pista: 'Cerca de la piñata, el botón le pega; lejos, empuja y le robas una moneda a quien le des. Las marcas rojas avisan dónde caen las macetas.', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (rg) {
          const ley = MINI.el('div', 'll-ley'); rg.after(ley);
          [['moneda', 'Moneda', 'vale 1'], ['bolsa', 'Bolsa', 'vale 5'], ['maceta', 'Maceta', 'te marea y se te caen 3'], ['pinata', 'Piñata', 'pégale hasta que reviente']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) V.cierra(); },
      dev: {
        P, IT, CAB, cam, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get oro() { return oro; },
        get pausa() { return pausa; }, set pausa(v) { pausa = !!v; }, get marca() { return P.map(p => p.mon); },
        suelta(tipo, x, z, dur) { return suelta(tipo, x, z, dur); }, salta(s) { t = clamp(s, 0, DUR - .05); },
        pin, PINT, PAT, NIV, pinata() { if (!pin.est) armaPin(); return pin.est; }, patron(tipo) { patron(tipo); }
      }
    };
  }
})();
