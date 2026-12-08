'use strict';
/* Minijuego "Chile Caliente".
   Una plaza de mercado de juguete: kiosco al centro, macetones de nopal y agave, puestos alrededor y papel picado colgando.
   Uno de los jugadores trae un chile rojo enorme y encendido: brilla, echa humo y chispas, y su tic-tac se acelera.
   Se pasa tocando a otro; quien lo acaba de pasar no lo puede recibir de vuelta enseguida, y quien lo trae corre un poquito
   más rápido. Un solo botón: un arrancón corto, con recarga, para alcanzar o para escapar. El chile revienta a un tiempo
   secreto y al azar: quien lo tiene se enchila y sale volando de la plaza. Sigue otra ronda con los que quedan (el chile
   cae sobre uno al azar) y gana el último. Con dos jugadores es al mejor de tres rondas. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const AX = 8.8, AZ = 5, RC = 2.3;                  // hasta dónde llega el centro de un jugador (media plaza) y el radio de las esquinas
  const BX = AX + .9, BZ = AZ + .9, RB = RC + .9;    // el piso de la plaza, un poco más grande
  const RP = .45, VEL = 5.2, VELC = 5.85, AGIL = 12; // radio de un jugador, su velocidad, la de quien trae el chile y qué tan pronto se alcanza
  const ARR_V = 13.5, ARR_T = .19, ARR_CD = 1.7;     // arrancón: velocidad, cuánto dura y cuánto tarda en recargar
  const TOQUE = RP * 2 + .14;                        // a esta distancia se pasa el chile
  const INM = 1, LENTO = .3, PRONTO = .25;           // segundos sin poder recibirlo de vuelta, de "¡quema!" al recibirlo y lo mínimo que se trae antes de pasarlo
  const CAE = 1.05, PUM = 1.55;                      // lo que tarda el chile en caer al empezar cada ronda y la pausa tras una explosión
  const PASO = 1 / 120, FS = 1.22, PISO = .06, EL = .86;
  // Lo que estorba: el kiosco del centro y cuatro macetones (radio de lo que se ve; un jugador choca a r + RP)
  const OB = [{ x: 0, z: 0, r: 1.55 }, { x: -5.4, z: -2.6, r: .58 }, { x: 5.4, z: -2.6, r: .58 }, { x: -5.4, z: 2.6, r: .58 }, { x: 5.4, z: 2.6, r: .58 }];
  // Segundos que aguanta el chile (secretos y al azar): según cuántos quedan, y al mejor de tres
  const MECHA = [null, null, [7.5, 12.5], [9.5, 15], [10.5, 16.5]], MECHA3 = [7.5, 13];
  // Máquinas: fácil, normal y difícil.
  //   react = cada cuánto deciden · punt = qué tan chueco apuntan · pausa = a veces se quedan pensando · torpe = a veces huyen para cualquier lado
  //   lead = cuánto se adelantan a donde va el otro · rodea = saben rodear el kiosco y las macetas · dirs = cuántos caminos miran al huir (8 = solo se alejan)
  //   esconde = ganas de poner el kiosco de por medio · pared = miedo a las orillas y esquinas · escudo = les gusta que otro quede más cerca de quien lo trae
  //   alcC, dashC = de qué tan lejos y qué tan seguido dan el arrancón para alcanzar · alcH, dashH = lo mismo para escapar · esquiva = se quitan del arrancón del otro
  //   pega = se le pegan al que se los acaba de pasar · listo = solo dan el arrancón cuando conviene · lejos = a qué distancia se preocupan · var = qué tan mal comparan
  const NIV = [
    { react: .42, punt: .9, pausa: .12, torpe: .16, lead: 0, rodea: 0, dirs: 8, esconde: 0, pared: .3, escudo: 0, alcC: 2.1, dashC: .3, alcH: 1.25, dashH: .3, esquiva: 0, pega: 0, listo: 0, lejos: 5, var: 1.4 },
    { react: .24, punt: .38, pausa: .03, torpe: .03, lead: .22, rodea: 1, dirs: 12, esconde: .7, pared: 1, escudo: .25, alcC: 2.35, dashC: .55, alcH: 1.55, dashH: .7, esquiva: .35, pega: 0, listo: 0, lejos: 7, var: .55 },
    { react: .13, punt: .13, pausa: 0, torpe: 0, lead: .42, rodea: 1, dirs: 16, esconde: 1.3, pared: 1.3, escudo: .6, alcC: 2.6, dashC: .85, alcH: 1.75, dashH: .9, esquiva: .8, pega: 1, listo: 1, lejos: 9, var: .22 }
  ];

  const estrella = (k, R, r, cx, cy, g = 0) => { let s = ''; for (let i = 0; i < k * 2; i++) { const a = i / (k * 2) * TAU + g, q = i & 1 ? r : R; s += (i ? 'L' : 'M') + (cx + Math.sin(a) * q).toFixed(1) + ' ' + (cy - Math.cos(a) * q).toFixed(1); } return s + 'Z'; };
  const SVG = {
    chile: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="M28.6 12.2c3 2.4 3 7 .6 11.6-3.6 7-11 11.4-19 11.2-3.4-.1-5.4-1.4-5.6-2.8 6.4.2 11.8-3 15.2-8.4 2-3.2 2.8-6.6 2.6-10 2-1.8 4.4-2.4 6.2-1.6z" fill="#e63b22" stroke="#8c1b0d" stroke-width="2.4" stroke-linejoin="round"/><path d="M21.4 13.6c1-2.8 4-4.2 7.2-3l-1 2.4c1.8.2 3 1.2 3.4 2.8-2.6-.6-6-1-9.6-2.2z" fill="#43b05c" stroke="#1d6b33" stroke-width="2" stroke-linejoin="round"/><path d="M26.6 10.6c.2-3 1.6-5.4 3.8-6.8" fill="none" stroke="#1d6b33" stroke-width="2.6" stroke-linecap="round"/><path d="M20.4 19.4c.2 3.6-1.6 7-4.8 9.4" fill="none" stroke="#ffb3a3" stroke-width="2.2" stroke-linecap="round"/><circle cx="31.4" cy="3.6" r="2.6" fill="#ffd23f" stroke="#ff7a1f" stroke-width="1.2"/></svg>',
    pum: `<svg viewBox="0 0 40 40"><path d="${estrella(11, 18.6, 11.2, 20, 20, .1)}" fill="#ffd23f" stroke="#c2410c" stroke-width="2.2" stroke-linejoin="round"/><path d="${estrella(9, 10.5, 5.8, 20, 20.5, .3)}" fill="#ff6a2a"/></svg>`,
    arr: '<svg viewBox="0 0 40 40"><path d="M5 13h8M3 20h9M5 27h8" stroke="#8a776b" stroke-width="3" stroke-linecap="round"/><path d="M16 9l11 11-11 11" fill="none" stroke="#3b82f6" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 9l11 11-11 11" fill="none" stroke="#3b82f6" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/></svg>',
    corona: '<svg viewBox="0 0 40 40"><path d="M6 31L4 12l9.6 7L20 6l6.4 13L36 12l-2 19z" fill="#ffc93d" stroke="#b77700" stroke-width="2.6" stroke-linejoin="round"/><circle cx="20" cy="24" r="3" fill="#e2341d"/><path d="M7 34h26" stroke="#b77700" stroke-width="3" stroke-linecap="round"/></svg>'
  };
  const CSS = `
.ch-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 9px; animation: ch-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.ch-lado { display: flex; gap: 9px; }
.ch-j { position: relative; display: flex; align-items: center; gap: 7px; background: var(--pan); border-radius: 99px; padding: 6px 15px 11px 10px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(110, 60, 30, .18); transition: background .25s, box-shadow .25s, opacity .4s, filter .4s; }
.ch-j > b { font-size: 16.5px; white-space: nowrap; max-width: 96px; overflow: hidden; text-overflow: ellipsis; }
.ch-pto { flex: none; display: block; width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.ch-ico { flex: none; display: block; width: 0; height: 27px; margin-left: -7px; transform: scale(0) rotate(-30deg); transition: transform .3s cubic-bezier(.2, 1.7, .4, 1), width .25s, margin .25s; }
.ch-ico svg { display: block; width: 27px; height: 27px; }
.ch-j.ch-tiene { background: #ffe4d8; box-shadow: 0 3px 0 #f2a58f, 0 0 0 3px #ff5a2a, 0 8px 24px rgba(255, 70, 20, .5); }
.ch-j.ch-tiene .ch-ico { width: 27px; margin-left: 0; transform: scale(1) rotate(0); animation: ch-tiembla .5s ease-in-out infinite; }
.ch-j.ch-prisa .ch-ico { animation-duration: .14s; }
.ch-pips { display: flex; gap: 4px; margin-left: 2px; }
.ch-pips i { display: block; width: 15px; height: 15px; border-radius: 50%; background: #eadbcd; box-shadow: inset 0 2px 0 rgba(0, 0, 0, .1); transition: background .3s, transform .35s cubic-bezier(.2, 1.7, .4, 1); }
.ch-pips i.ch-ok { background: #ffc93d; box-shadow: inset 0 -2px 0 #c98300, 0 0 0 2px #fff, 0 2px 6px rgba(201, 131, 0, .5); transform: scale(1.18); }
.ch-lug { font: 600 16px Fredoka, Nunito, sans-serif; color: var(--dim); }
.ch-lug:empty { display: none; }
.ch-cd { position: absolute; left: 34px; right: 16px; bottom: 5px; height: 4px; border-radius: 4px; background: #eadbcd; overflow: hidden; }
.ch-cd i { display: block; height: 100%; background: var(--c); transform-origin: left; }
.ch-j.ch-out { opacity: .62; filter: grayscale(.85); padding-bottom: 6px; }
.ch-j.ch-out .ch-cd { display: none; }
.ch-j.ch-sale { animation: ch-sale .6s cubic-bezier(.2, 1.5, .4, 1); }
.ch-ronda { display: flex; align-items: center; gap: 6px; background: #43342c; color: #fff; border-radius: 99px; padding: 6px 17px 8px 10px; box-shadow: 0 3px 0 #1f1713, 0 8px 18px rgba(60, 30, 10, .25); font: 600 21px/1 Fredoka, Nunito, sans-serif; white-space: nowrap; }
.ch-ronda svg { display: block; width: 25px; height: 25px; }
.ch-ronda.ch-pop { animation: ch-pop .5s cubic-bezier(.2, 1.6, .4, 1); }
.ch-cartel { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); font: 600 clamp(48px, 13vh, 118px)/1 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 10px #43342c; paint-order: stroke fill; text-shadow: 0 9px 0 rgba(67, 52, 44, .3); white-space: nowrap; animation: ch-cartel 1.6s cubic-bezier(.2, 1.4, .4, 1) both; }
.ch-cartel.ch-rojo { color: #ffd23f; -webkit-text-stroke-color: #8c1b0d; }
.ch-pum { position: absolute; left: 0; top: 0; font: 600 clamp(52px, 15vh, 132px)/1 Fredoka, Nunito, sans-serif; color: #ffd23f; -webkit-text-stroke: 11px #8c1b0d; paint-order: stroke fill; text-shadow: 0 9px 0 rgba(122, 29, 14, .35); white-space: nowrap; animation: ch-pum 1.25s cubic-bezier(.2, 1.5, .4, 1) both; }
.ch-raiz .mn-nom.ch-lo { animation: ch-late .5s ease-out; }
.ch-raiz .mn-nom.ch-lo { background: #e2341d; padding-left: 28px; font-size: 15px; box-shadow: 0 3px 10px rgba(200, 40, 10, .55); }
.ch-raiz .mn-nom.ch-lo::before { content: ''; position: absolute; left: 4px; top: 50%; width: 21px; height: 21px; margin-top: -11px; background: url("data:image/svg+xml,${encodeURIComponent(SVG.chile)}") center / contain no-repeat; }
.ch-ley { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 620px; }
.ch-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px 8px; box-shadow: 0 3px 0 var(--borde); }
.ch-ley svg { display: block; width: 42px; height: 42px; }
.ch-ley b { font-size: 15.5px; line-height: 1.15; }
.ch-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.ch-raiz .mn-aviso { top: max(80px, calc(env(safe-area-inset-top, 0px) + 70px)); }
@keyframes ch-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes ch-tiembla { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(10deg) scale(1.08); } }
@keyframes ch-pop { 0% { transform: scale(1); } 40% { transform: scale(1.22); } 100% { transform: scale(1); } }
@keyframes ch-late { 0% { box-shadow: 0 0 0 0 rgba(255, 90, 30, .9), 0 3px 10px rgba(200, 40, 10, .55); } 100% { box-shadow: 0 0 0 16px rgba(255, 90, 30, 0), 0 3px 10px rgba(200, 40, 10, .55); } }
@keyframes ch-sale { 0% { transform: scale(1); } 30% { transform: scale(1.15) rotate(-4deg); background: #ffd4c4; } 100% { transform: scale(1); } }
@keyframes ch-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); } 18% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 28% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 78% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -64%) scale(.92); } }
@keyframes ch-pum { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.2) rotate(-14deg); } 14% { opacity: 1; transform: translate(-50%, -50%) scale(1.25) rotate(4deg); } 26% { transform: translate(-50%, -50%) scale(1) rotate(-3deg); } 70% { opacity: 1; transform: translate(-50%, -58%) scale(1) rotate(-3deg); } 100% { opacity: 0; transform: translate(-50%, -80%) scale(.9) rotate(-3deg); } }
@media (max-width: 900px) { .ch-j > b { display: none; } .ch-j { padding-right: 12px; } .ch-hud, .ch-lado { gap: 6px; } .ch-cd { left: 12px; right: 12px; } }
@media (max-height: 520px) { .ch-hud { top: max(6px, env(safe-area-inset-top, 0px)); } .ch-j { padding: 4px 12px 9px 8px; gap: 5px; } .ch-j > b { font-size: 14px; } .ch-pto { width: 15px; height: 15px; } .ch-ico, .ch-ico svg { height: 22px; } .ch-j.ch-tiene .ch-ico, .ch-ico svg { width: 22px; } .ch-pips i { width: 12px; height: 12px; } .ch-cd { bottom: 4px; height: 3px; } .ch-ronda { font-size: 17px; padding: 5px 13px 6px 8px; } .ch-ronda svg { width: 20px; height: 20px; } .ch-lug { font-size: 14px; } .ch-raiz .mn-aviso { top: 54px; } .ch-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .ch-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .ch-ley svg { width: 28px; height: 28px; grid-row: 1 / 3; } .ch-ley b { font-size: 13.5px; } .ch-ley span { font-size: 11.5px; } .ch-raiz .mn-nom.ch-lo { padding-left: 24px; font-size: 13px; } .ch-raiz .mn-nom.ch-lo::before { width: 18px; height: 18px; margin-top: -9px; } }
@media (max-aspect-ratio: 5/4) { .ch-hud { flex-wrap: wrap; justify-content: center; width: calc(100% - 16px); row-gap: 7px; } .ch-ronda { order: -1; margin: 0 30%; } .ch-lado { flex: 1 1 40%; justify-content: center; } .ch-lado:first-child { order: 1; justify-content: flex-end; } .ch-lado:last-child { order: 2; justify-content: flex-start; } .ch-ley { grid-template-columns: repeat(2, 1fr); } .ch-raiz .mn-aviso { top: 118px; } }
@media (prefers-reduced-motion: reduce) { .ch-hud, .ch-j.ch-tiene .ch-ico, .ch-pum, .ch-cartel { animation: none; } }
`;
  let hoja = null, usos = 0;   // la hoja de estilos es una sola aunque se abra el juego varias veces

  MINI.registra({ id: 'chile', n: 'Chile Caliente', d: 'Pásale el chile encendido a alguien antes de que reviente: quien lo tenga al final se enchila.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, bo3 = n === 2;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(38, 16 / 9, .5, 900), Q = { x: 0, z: 0 };
    const rnd = (a, b) => a + Math.random() * (b - a);

    /* ---------- la plaza: un rectángulo de esquinas redondas con cosas que estorban ---------- */
    function mete(x, z, m = 0) {   // mete un punto dentro (con un margen) y lo deja en Q
      const r = RC - m, cx = clamp(x, RC - AX, AX - RC), cz = clamp(z, RC - AZ, AZ - RC), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d > r) { Q.x = cx + dx / d * r; Q.z = cz + dz / d * r; } else { Q.x = x; Q.z = z; }
      return Q;
    }
    function orilla(x, z) {        // qué tan lejos está un punto de la orilla (dentro de la plaza)
      const dx = Math.abs(x) - (AX - RC), dz = Math.abs(z) - (AZ - RC);
      return dx <= 0 && dz <= 0 ? RC - Math.max(dx, dz) : RC - Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
    }
    function choca(p) {            // saca a un jugador del kiosco y de los macetones
      for (const o of OB) {
        const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), R = o.r + RP; if (d >= R) continue;
        const nx = d > 1e-5 ? dx / d : 1, nz = d > 1e-5 ? dz / d : 0, vn = p.vx * nx + p.vz * nz;
        p.x = o.x + nx * R; p.z = o.z + nz * R; if (vn < 0) { p.vx -= vn * nx; p.vz -= vn * nz; }
      }
    }
    const dentro = (x, z) => { for (const o of OB) if (Math.hypot(x - o.x, z - o.z) < o.r + RP + .05) return true; return false; };
    function seg(px, pz, ax, az, bx, bz) {   // distancia de un punto a un segmento
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz, u = L2 > 1e-6 ? clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1) : 0;
      return Math.hypot(ax + dx * u - px, az + dz * u - pz);
    }
    const tapa = (ax, az, bx, bz) => seg(OB[0].x, OB[0].z, ax, az, bx, bz) < OB[0].r + .3;           // el kiosco queda de por medio
    const libre = (ax, az, bx, bz) => { for (const o of OB) if (seg(o.x, o.z, ax, az, bx, bz) < o.r + RP * .7) return false; return true; };
    function largo(ax, az, bx, bz) {         // lo que se camina de A a B rodeando el kiosco
      const o = OB[0], R = o.r + RP, dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (seg(o.x, o.z, ax, az, bx, bz) >= R) return L;
      const da = Math.max(R + .01, Math.hypot(ax - o.x, az - o.z)), db = Math.max(R + .01, Math.hypot(bx - o.x, bz - o.z));
      const arco = Math.abs(angdif(Math.atan2(az - o.z, ax - o.x), Math.atan2(bz - o.z, bx - o.x))) - Math.acos(R / da) - Math.acos(R / db);
      return Math.sqrt(da * da - R * R) + Math.sqrt(db * db - R * R) + R * Math.max(0, arco);
    }
    function rumbo(x, z, tx, tz) {           // a dónde ir para llegar a (tx, tz) sin chocar: deja el punto en Q
      const dx = tx - x, dz = tz - z, L2 = dx * dx + dz * dz; let o = null, mu = 2;
      if (L2 > 1e-4) for (const b of OB) {
        const R = b.r + RP + .08, u = ((b.x - x) * dx + (b.z - z) * dz) / L2; if (u <= 0 || u >= mu) continue;
        const k = Math.min(u, 1), cx = x + dx * k - b.x, cz = z + dz * k - b.z; if (cx * cx + cz * cz < R * R) { mu = u; o = b; }
      }
      if (!o) { Q.x = tx; Q.z = tz; return; }
      const R = o.r + RP + .2, da = Math.hypot(x - o.x, z - o.z), th = Math.atan2(z - o.z, x - o.x), s = angdif(th, Math.atan2(tz - o.z, tx - o.x)) >= 0 ? 1 : -1;
      const a = th + s * ((da > R ? Math.acos(R / da) : 0) + .25); Q.x = o.x + Math.cos(a) * R * 1.02; Q.z = o.z + Math.sin(a) * R * 1.02;
    }

    /* ---------- jugadores: cada quien empieza en un lugar al azar, para que ningún asiento salga favorecido ---------- */
    const SL = n === 2 ? [[-6.3, .3], [6.3, .3]] : n === 3 ? [[-3.3, 3.5], [3.3, 3.5], [0, -3.6]] : [[-3.1, -3.5], [3.1, -3.5], [-3.1, 3.5], [3.1, 3.5]];
    const turno = jug.map((_, i) => i); for (let i = n - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)), a = turno[i]; turno[i] = turno[k]; turno[k] = a; }
    const P = jug.map((j, i) => {
      const s = SL[turno[i]] || [Math.sin(i / n * TAU) * 5, Math.cos(i / n * TAU) * 3];
      return {
        j, i, x: s[0], z: s[1], vx: 0, vz: 0, mira: Math.atan2(-s[0], -s[1]), hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2),
        vivo: true, cd: 0, arr: 0, ax: 0, az: 1, pide: 0, inm: 0, lento: 0, gana: 0, tFuera: 0, des: Math.random(),
        ctl: { x: 0, z: 0, arr: false, ax: 0, az: 0 },
        ia: { t: Math.random() * .3, px: s[0], pz: s[1], obj: -1, de: -1, tDe: 9, quieto: 0, rodeo: 0, atasco: 0, dir: Math.random() * TAU, giro: 0, tPasea: 0, ex: 0, ez: 0, oid: -1 },
        e: { pases: 0, recibe: 0, arr: 0, tiene: 0 }    // cuentas para las pruebas
      };
    });

    let fase = pr || X.demo ? 'juego' : 'intro', sub = '', t = 0, tv = 0, acum = 0, tSub = 0, ronda = 0, mecha = 0, tm = 0, tTiembla = 0, dueno = -1, elegido = -1, tPase = 9;
    let tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, pausa = false, rot = 0, victima = null, vivos = n, pasesR = 0;
    const fin = new Promise(r => { finOk = r; }), fuera = [], est = { rondas: [], pases: 0, arr: 0 };
    const calor = () => sub === 'vivo' ? clamp(tm / mecha, 0, 1) : 0;
    const prisa = () => sub === 'vivo' && tm > tTiembla;   // el chile ya tiembla: se ve y se oye (las máquinas también lo notan)

    /* ---------- rondas ---------- */
    function ronda0() {
      ronda++; sub = 'cae'; tSub = 0; dueno = -1; tm = 0; pasesR = 0;
      const l = P.filter(p => p.vivo);
      // al mejor de tres, en la segunda ronda el chile cae sobre quien ganó la primera (así el que va perdiendo arranca sin él)
      const g1 = bo3 && ronda === 2 ? l.find(p => p.gana === 1) : null;
      elegido = (g1 || l[Math.floor(Math.random() * l.length)]).i;
      for (const p of P) p.inm = 0;
      if (V) V.cae(P[elegido]);
    }
    function atrapa() {
      sub = 'vivo'; tSub = 0; dueno = elegido; tm = 0; tPase = 0;
      const r = bo3 ? MECHA3 : MECHA[clamp(vivos, 2, 4)]; mecha = rnd(r[0], r[1]); tTiembla = mecha - rnd(1.7, 3);
      if (V) V.atrapa(P[dueno]);
    }
    function pasa(A, B) {
      dueno = B.i; A.inm = INM; B.lento = LENTO; tPase = 0; pasesR++; est.pases++;
      A.e.pases++; B.e.recibe++; B.ia.de = A.i; B.ia.tDe = 0; B.ia.t = Math.min(B.ia.t, .05);
      if (V) V.pasa(A, B);
    }
    function revienta() {
      const p = P[dueno]; victima = p; sub = 'pum'; tSub = 0; est.rondas.push({ n: vivos, mecha: +mecha.toFixed(1), pases: pasesR, quien: p.i, empezo: elegido });
      let acaba = false;
      if (bo3) { const o = P.find(q => q !== p); o.gana++; if (o.gana >= 2) { acaba = true; ganador = o; orden = [o.i, p.i]; } }
      else {
        p.vivo = false; p.tFuera = t; fuera.push(p.i); vivos--;
        if (vivos <= 1) { acaba = true; ganador = P.find(q => q.vivo); orden = [ganador.i, ...fuera.slice().reverse()]; }
      }
      dueno = -1; for (const q of P) { q.arr = 0; q.pide = 0; q.ctl.arr = false; }
      if (V) V.revienta(p, acaba);
      if (acaba) { fase = 'remate'; tRem = 0; if (pr) { hecho = true; finOk(orden); } }
    }

    /* ---------- máquinas ---------- */
    function caza(p, L) {   // trae el chile (o le va a caer): a quién perseguir y cuándo dar el arrancón
      const ia = p.ia, c = p.ctl, ap = prisa(); let mejor = null, ms = -1e9, hayLibre = false;
      for (const q of P) if (q !== p && q.vivo && q.inm <= 0) hayLibre = true;
      for (const q of P) {
        if (q === p || !q.vivo) continue;
        const qx = q.x + q.vx * L.lead, qz = q.z + q.vz * L.lead;
        let s = -(L.rodea ? largo(p.x, p.z, qx, qz) : Math.hypot(qx - p.x, qz - p.z));
        if (q.inm > 0) { if (L.pega && q.i === ia.de && ia.tDe < 1.6) s -= q.inm; else if (hayLibre) s -= 3 + q.inm * 5; }
        s += L.pared * .6 * Math.max(0, 2.2 - orilla(q.x, q.z));
        if (L.listo && q.cd > .5) s += 1.2;       // ya gastó su arrancón (se ve en su aro)
        if (q.i === ia.obj) s += 1;
        s += (Math.random() - .5) * L.var * 2;
        if (s > ms) { ms = s; mejor = q; }
      }
      if (!mejor) return;
      const q = mejor, d = Math.hypot(q.x - p.x, q.z - p.z), lead = Math.min(L.lead, d / 7); ia.obj = q.i;
      if (ia.oid !== q.i) { ia.oid = q.i; const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * L.punt; ia.ex = Math.sin(a) * r; ia.ez = Math.cos(a) * r; }
      let tx = q.x + q.vx * lead, tz = q.z + q.vz * lead; const ruido = Math.min(1, d / 3.5);
      if (q.inm > .12) { const k = 1.35 / Math.max(d, .01); if (d > 1.35) { tx = q.x + (p.x - q.x) * k; tz = q.z + (p.z - q.z) * k; } else { tx = p.x; tz = p.z; } }   // se queda a su lado hasta que se lo pueda pasar
      ia.px = tx + ia.ex * ruido; ia.pz = tz + ia.ez * ruido;
      // arrancón
      if (p.cd <= 0 && sub === 'vivo' && q.inm <= .1 && d > .75 && d < L.alcC * (ap ? 1.1 : 1)) {
        const k = d / ARR_V * (L.lead ? 1 : 0), ax = q.x + q.vx * k - p.x, az = q.z + q.vz * k - p.z;
        let quiere = Math.random() < L.dashC * (ap ? 1.4 : 1);
        if (quiere && L.listo && !(q.cd > .25 || orilla(q.x, q.z) < 1.6 || ap || d < 1.6)) quiere = false;   // el difícil espera a que el otro no pueda escapar
        if (quiere && (libre(p.x, p.z, p.x + ax, p.z + az) || !L.rodea)) { const a = Math.atan2(ax, az) + (Math.random() - .5) * L.punt * .5; c.arr = true; c.ax = Math.sin(a); c.az = Math.cos(a); }
      }
    }
    function pasea(p, L) {   // nadie lo persigue: da vueltas tranquilo
      const ia = p.ia; ia.tPasea -= L.react;
      if (ia.tPasea <= 0) { ia.tPasea = 1.5 + Math.random() * 2; mete((Math.random() * 2 - 1) * (AX - 2), (Math.random() * 2 - 1) * (AZ - 1.5)); if (!dentro(Q.x, Q.z)) { ia.px = Q.x; ia.pz = Q.z; } }
    }
    function huye(p, L, H) {   // no lo trae: alejarse de quien lo trae
      const ia = p.ia, c = p.ctl, ap = prisa();
      mete(H.x + H.vx * L.lead, H.z + H.vz * L.lead); const hx = Q.x, hz = Q.z;
      const dH = Math.hypot(H.x - p.x, H.z - p.z), lejos = L.lejos * (ap ? 1.3 : 1), dP = L.rodea ? largo(hx, hz, p.x, p.z) : Math.hypot(hx - p.x, hz - p.z);
      if (L.dirs <= 8) {   // fácil: se aleja derecho, sin fijarse mucho
        if (dP < lejos) {
          let ux = p.x - hx, uz = p.z - hz; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
          if (Math.random() < L.torpe) { const a = Math.random() * TAU; ux = Math.cos(a); uz = Math.sin(a); }
          mete(p.x + ux * 3.2, p.z + uz * 3.2, .1); ia.px = Q.x; ia.pz = Q.z;
        } else pasea(p, L);
      } else {
        const calma = dP > lejos; let ms = -1e9, bx = p.x, bz = p.z, dir = ia.dir;
        for (let k = -1; k < L.dirs * 2; k++) {
          let cx = p.x, cz = p.z;
          if (k >= 0) { const r = k < L.dirs ? 2.6 : 4.8; if (r > 4 && L.dirs < 16) break; const a = (k % L.dirs) / L.dirs * TAU + ia.giro; mete(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, .25); cx = Q.x; cz = Q.z; if (dentro(cx, cz)) continue; }
          let s = L.rodea ? largo(hx, hz, cx, cz) : Math.hypot(hx - cx, hz - cz); if (s > 9) s = 9 + (s - 9) * .3;
          const o = orilla(cx, cz); if (o < 2.2) s -= L.pared * (2.2 - o) * 1.3;
          if (Math.abs(cx) > AX - 2.6 && Math.abs(cz) > AZ - 2.2) s -= L.pared * 1.1;   // las esquinas son trampas
          if (L.esconde && tapa(hx, hz, cx, cz)) s += L.esconde;
          if (k >= 0) { const sd = seg(hx, hz, p.x, p.z, cx, cz); if (sd < 1.8) s -= (1.8 - sd) * 2.4; }   // no pasar junto a quien lo trae
          if (L.escudo) { const dc = Math.hypot(cx - hx, cz - hz); for (const q of P) if (q !== p && q !== H && q.vivo && Math.hypot(q.x - hx, q.z - hz) < dc) s += L.escudo * .35; }
          if (k < 0) s += calma ? .9 : .25; else if (Math.abs(angdif(Math.atan2(cz - p.z, cx - p.x), ia.dir)) < .5) s += .35;
          s += (Math.random() - .5) * L.var;
          if (s > ms) { ms = s; bx = cx; bz = cz; dir = k < 0 ? ia.dir : Math.atan2(cz - p.z, cx - p.x); }
        }
        ia.dir = dir; ia.giro = Math.random() * TAU / L.dirs;
        ia.px = bx + (Math.random() - .5) * L.punt; ia.pz = bz + (Math.random() - .5) * L.punt;
      }
      // arrancón para escapar
      if (p.cd <= 0 && dH < 3.6 && sub === 'vivo') {
        const rx = p.x - H.x, rz = p.z - H.z, d = Math.max(dH, .01), cierra = ((H.vx - p.vx) * rx + (H.vz - p.vz) * rz) / d;
        let ir = 0;
        if (H.arr > 0 && cierra > 5 && Math.random() < L.esquiva) ir = 2;
        else if (dH < L.alcH * (ap ? 1.12 : 1) && (cierra > 1.2 || dH < 1.15) && Math.random() < L.dashH) ir = 1;
        if (ir) {
          let ux = ia.px - p.x, uz = ia.pz - p.z, l = Math.hypot(ux, uz);
          if (ir === 2 || l < .5) {   // de lado, para quitarse de en medio
            const hl = Math.hypot(H.vx, H.vz) || 1; let sx = -H.vz / hl, sz = H.vx / hl;
            if (sx * ux + sz * uz < 0 || (l < .5 && sx * rx + sz * rz < 0)) { sx = -sx; sz = -sz; }
            ux = sx + rx / d * .4; uz = sz + rz / d * .4; l = Math.hypot(ux, uz);
          }
          if (ux * rx + uz * rz < -.2 * l * d) { ux = rx; uz = rz; }   // nunca hacia quien lo trae
          const a = Math.atan2(ux, uz) + (Math.random() - .5) * L.punt * .6; c.arr = true; c.ax = Math.sin(a); c.az = Math.cos(a);
        }
      }
    }
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl, L = NIV[p.niv];
      ia.t -= h; ia.tDe += h;
      if (ia.t <= 0) {
        ia.t = L.react * (.7 + Math.random() * .6); if (L.pausa && Math.random() < L.pausa) ia.quieto = .25 + Math.random() * .4;
        const H = sub === 'cae' ? P[elegido] : sub === 'vivo' ? P[dueno] : null;
        if (H === p) caza(p, L); else if (H) huye(p, L, H); else pasea(p, L);
      }
      if (ia.quieto > 0) { ia.quieto -= h; c.x = c.z = 0; return; }
      // si se atora contra algo, aprende a rodearlo un rato
      const want = Math.hypot(c.x, c.z), sp = Math.hypot(p.vx, p.vz);
      if (want > .5 && sp < 1.2 && p.arr <= 0) { ia.atasco += h; if (ia.atasco > .45) { ia.rodeo = 1.5; ia.atasco = 0; } } else ia.atasco = Math.max(0, ia.atasco - h);
      if (ia.rodeo > 0) ia.rodeo -= h;
      let tx = ia.px, tz = ia.pz; if (L.rodea || ia.rodeo > 0) { rumbo(p.x, p.z, tx, tz); tx = Q.x; tz = Q.z; }
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      if (d < .12) c.x = c.z = 0; else { const k = Math.min(1, d / .4) / d; c.x = dx * k; c.z = dz * k; }
    }

    /* ---------- un paso del juego ---------- */
    function paso(h) {
      const jg = fase === 'juego';
      if (jg) {
        t += h; tSub += h;
        if (sub === 'cae') { if (tSub >= CAE) atrapa(); }
        else if (sub === 'vivo') { tm += h; tPase += h; P[dueno].e.tiene += h; }
        else if (sub === 'pum' && tSub >= PUM) ronda0();
      }
      const suelto = jg && sub !== 'pum'; rot = (rot + 1) % n;   // cada paso empieza por un asiento distinto: así el orden no favorece a nadie
      for (let q = 0; q < n; q++) {
        const p = P[(q + rot) % n], c = p.ctl; if (!p.vivo) continue;
        p.cd = Math.max(0, p.cd - h); p.inm = Math.max(0, p.inm - h); p.lento = Math.max(0, p.lento - h);
        if (!suelto) { const f = Math.exp(-10 * h); p.vx *= f; p.vz *= f; p.arr = 0; p.pide = 0; c.arr = false; }
        else {
          if (!p.hum) piensa(p, h);
          let ix = c.x, iz = c.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
          if (c.arr) { c.arr = false; p.pide = .15; }
          if (p.pide > 0) {
            p.pide -= h;
            if (p.cd <= 0 && p.arr <= 0) {
              p.pide = 0; const el = Math.hypot(c.ax, c.az);
              if (el > .1) { p.ax = c.ax / el; p.az = c.az / el; } else if (m > .25) { p.ax = ix / m; p.az = iz / m; } else { p.ax = Math.sin(p.mira); p.az = Math.cos(p.mira); }
              c.ax = c.az = 0; p.mira = Math.atan2(p.ax, p.az); p.arr = ARR_T; p.cd = ARR_CD; p.e.arr++; est.arr++; if (V) V.arranca(p);
            }
          }
          if (p.arr > 0) { p.arr -= h; p.vx = p.ax * ARR_V; p.vz = p.az * ARR_V; if (p.arr <= 0) { p.vx *= .45; p.vz *= .45; } }
          else {
            const vm = (p.i === dueno ? VELC : VEL) * (p.lento > 0 ? .5 : 1), k = 1 - Math.exp(-AGIL * h);
            p.vx += (ix * vm - p.vx) * k; p.vz += (iz * vm - p.vz) * k; if (m > .3) p.mira = Math.atan2(ix, iz);
          }
        }
        p.x += p.vx * h; p.z += p.vz * h; choca(p); mete(p.x, p.z); p.x = Q.x; p.z = Q.z;
      }
      // que no se encimen (y quien viene en arrancón empuja un poco)
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], B = P[b]; if (!A.vivo || !B.vivo) continue;
        const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz); if (d >= RP * 2 || d < 1e-5) continue;
        const nx = dx / d, nz = dz / d, s = (RP * 2 - d) / 2;
        mete(A.x - nx * s, A.z - nz * s); A.x = Q.x; A.z = Q.z; mete(B.x + nx * s, B.z + nz * s); B.x = Q.x; B.z = Q.z;
        if (A.arr > 0 && B.arr <= 0) { B.vx += nx * 4.5; B.vz += nz * 4.5; } else if (B.arr > 0 && A.arr <= 0) { A.vx -= nx * 4.5; A.vz -= nz * 4.5; }
      }
      // pasar el chile: basta con tocar a alguien que lo pueda recibir
      if (jg && sub === 'vivo') {
        if (tPase >= PRONTO) {
          const H = P[dueno]; let B = null, bd = TOQUE;
          for (const q of P) { if (q === H || !q.vivo || q.inm > 0) continue; const d = Math.hypot(q.x - H.x, q.z - H.z); if (d < bd) { bd = d; B = q; } }
          if (B) pasa(H, B);
        }
        if (tm >= mecha) revienta();
      }
    }

    function tick(dt) {
      if (pausa) return;
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') for (const p of P) if (p.hum && p.vivo) { const e = X.ent.leer(p.i); p.ctl.x = e.x; p.ctl.z = e.y; if (e.ap && sub !== 'pum') p.ctl.arr = true; }
        acum += dt; let k = 0; while (acum >= PASO && k++ < 14) { paso(PASO); acum -= PASO; }
      }
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.6 && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => {
            if (hecho) return; fase = 'podio'; V.podio(orden);
            return X.ui.resultado(orden, { nota: (i, k) => bo3 ? P[i].gana + (P[i].gana === 1 ? ' ronda' : ' rondas') : k === 0 ? 'No se enchiló' : 'Aguantó ' + Math.round(P[i].tFuera) + ' s' });
          }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, conDom = !X.demo, pon = ui.etiquetas(), ch = MINI.chispas(esc, 600);
      const noms = conDom ? [...X.dom.querySelectorAll('.mn-nom')].slice(-n) : [];
      const ob = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), propios = [], tmp = [];
      let W = 1280, Hh = 720, sac = 0, sem = 20261208, pod = null, kPum = 0, pumX = 0, pumZ = 0, tConf = 0, tTic = 0, kTic = 0, tHumo = 0, tChis = 0, tMus = 0, nMus = 0;
      let dijo = true, luzF = 0, tPal = 0, dueV = -2, prisaV = false, vuelaC = 0, deC = -1, techoK = 1, tSon = 0, cartelE = null, pumE = null, azRem = 0;
      const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, ra = (a, b) => a + (b - a) * rs(), elige = l => l[Math.floor(rs() * l.length)];
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      // Piezas de paso: con ellas se arman los adornos, se funden en una sola malla (con el color en los vértices) y se tiran.
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 10) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 10) => pz(new T.SphereGeometry(r, k, Math.max(5, Math.round(k * .7))), c);
      const elip = (rx, ry, rz, c, k = 12) => { const m = bola(1, c, k); m.scale.set(rx, ry, rz); return m; };
      const cono = (r, h, c, k = 10) => pz(new T.ConeGeometry(r, h, k), c);
      const torno = (pts, c, k = 14) => pz(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), k), c);
      const aro = (R, r, c, arc = TAU, k = 16) => pz(new T.TorusGeometry(R, r, 5, k, arc), c);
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
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); return o;
      }
      const mMate = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, envMapIntensity: .3 });
      const mLiso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .32, envMapIntensity: .55 });
      const mOro = new T.MeshStandardMaterial({ color: '#ffc93d', metalness: .75, roughness: .25, envMapIntensity: 1.3, emissive: '#a35c00', emissiveIntensity: .45 });
      propios.push(mMate, mLiso, mOro);

      /* ---------- cielo y luz: tarde soleada ---------- */
      esc.background = new T.Color('#bfe0f7'); esc.environment = X.env; esc.fog = new T.Fog('#e6eef5', 110, 520);
      const domo = MINI.cielo('#2f86e3', '#e4f0fb', '#e6d3bd', 640); esc.add(domo);
      const hemi = new T.HemisphereLight('#f4f7ff', '#d9a47e', 1.05), sol = new T.DirectionalLight('#fff1dc', 2.4), H0 = new T.Color('#f4f7ff'), HF = new T.Color('#ffb067');
      sol.position.set(-9, 22, 11); sol.target.position.set(0, 0, -1); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = -19; sc.right = 19; sc.top = 15; sc.bottom = -15; sc.near = 2; sc.far = 66; }
      esc.add(hemi, sol, sol.target);

      /* ---------- el piso de la plaza ---------- */
      function contorno(hx, hz, r, na = 10, cada = 1.2) {
        const l = [], ix = hx - r, iz = hz - r;
        const recta = (x0, z0, x1, z1) => { const k = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / cada)); for (let i = 0; i < k; i++) l.push([x0 + (x1 - x0) * i / k, z0 + (z1 - z0) * i / k]); };
        const arco = (cx, cz, a0) => { for (let i = 0; i < na; i++) { const a = a0 + i / na * PI / 2; l.push([cx + Math.sin(a) * r, cz - Math.cos(a) * r]); } };
        recta(-ix, -hz, ix, -hz); arco(ix, -iz, 0); recta(hx, -iz, hx, iz); arco(ix, iz, PI / 2); recta(ix, hz, -ix, hz); arco(-ix, iz, PI); recta(-hx, iz, -hx, -iz); arco(-ix, -iz, PI * 1.5);
        return l;
      }
      const forma = l => { const s = new T.Shape(); l.forEach((q, i) => s[i ? 'lineTo' : 'moveTo'](q[0], -q[1])); s.closePath(); return s; };
      function texEmpedrado() {
        const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), tn = ['#b9ab98', '#c3b5a2', '#ae9f8b', '#cabda9', '#b4a48f'];
        c.fillStyle = '#8f806e'; c.fillRect(0, 0, 256, 256);
        for (let j = 0; j < 9; j++) for (let i = 0; i < 10; i++) { const x = i * 28 + (j & 1 ? 14 : 0) - 28 + ra(-2, 2), y = j * 30 + ra(-2, 2), w = 24 + ra(-3, 3), h = 25 + ra(-3, 3); c.fillStyle = elige(tn); c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, ra(-.3, .3), 0, TAU); c.fill(); }
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(90, 90); tx.anisotropy = Math.min(4, X.renderer.capabilities.getMaxAnisotropy()); propios.push(tx); return tx;
      }
      {
        // la junta (lo de abajo) y la calle empedrada
        const g = new T.ShapeGeometry(forma(contorno(BX, BZ, RB, 14, 30))); g.rotateX(-PI / 2);
        const junta = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#cbb596', roughness: .9, envMapIntensity: .2 })); junta.receiveShadow = true; junta.renderOrder = 1; esc.add(junta);   // lo de abajo se dibuja al último: así no se pinta dos veces lo que tapan las losetas
        const calle = new T.Mesh(new T.PlaneGeometry(300, 300).rotateX(-PI / 2), new T.MeshStandardMaterial({ map: texEmpedrado(), roughness: .92, envMapIntensity: .2 })); calle.position.y = -.02; calle.receiveShadow = true; calle.renderOrder = 1; esc.add(calle);
        // el bordillo de cantera
        const sh = forma(contorno(BX + .55, BZ + .55, RB + .55, 14, 30)); sh.holes.push(new T.Path(contorno(BX - .02, BZ - .02, RB - .02, 14, 30).reverse().map(q => new T.Vector2(q[0], -q[1]))));
        const gb = new T.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 2 }).rotateX(-PI / 2); gb.translate(0, .02, 0);
        const bord = new T.Mesh(gb, new T.MeshStandardMaterial({ color: '#f1e3cc', roughness: .7, envMapIntensity: .3 })); bord.receiveShadow = true; bord.castShadow = true; esc.add(bord);
        // losetas de juguete: cantera clara, una cenefa de barro en la orilla y un anillo de talavera alrededor del kiosco
        const gL = KIT.rboxGeo(.9, .08, .9, .03, 2), lista = [];
        for (let i = -10; i <= 10; i++) for (let j = -6; j <= 6; j++) {
          const x = i * .98, z = j * .98, o = orilla(x, z) + (BZ - AZ) - .55, dk = Math.hypot(x, z), a = Math.atan2(z, x);
          if (o < 0 || dk < 1.6) continue;
          let c;
          if (o < .95) c = (i + j) & 1 ? '#d9784f' : '#e58f5e';
          else if (dk < 2.7) c = Math.floor((a + PI) / TAU * 16) & 1 ? '#2f6dbd' : '#f6f1e6';
          else if (dk < 3.6) c = '#e9c46a';
          else c = elige(['#ecdcc3', '#e6d4b8', '#f0e3cd', '#e9d8be']);
          lista.push([x, z, c]);
        }
        const im = new T.InstancedMesh(gL, new T.MeshStandardMaterial({ roughness: .55, envMapIntensity: .35 }), lista.length); im.receiveShadow = true; propios.push(im.material, gL);
        lista.forEach((q, k) => { ob.position.set(q[0], .02, q[1]); ob.rotation.set(0, (rs() - .5) * .04, 0); ob.updateMatrix(); im.setMatrixAt(k, ob.matrix); im.setColorAt(k, col.set(q[2])); });
        ob.rotation.set(0, 0, 0); esc.add(im);
      }

      /* ---------- el kiosco: base de cantera, columnas de herrería verde y techo de lámina a rayas ---------- */
      const cerca = new T.Group(), fondo = new T.Group(), brilla = new T.Group(), cuerdas = [], PAP = [];
      const KC = '#f3e7d2', KV = '#2e8b6e', KR = '#e2452f';
      {
        const g = new T.Group();
        g.add(rt(at(cil(1.62, 1.72, .5, KC, 8), 0, .25, 0), 0, PI / 8, 0), rt(at(cil(1.66, 1.66, .08, '#e3d2b6', 8), 0, .53, 0), 0, PI / 8, 0), rt(at(cil(1.675, 1.73, .13, '#2f6dbd', 8), 0, .3, 0), 0, PI / 8, 0));
        for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; g.add(rt(at(caja(.2, .13, .06, '#f6f1e6'), Math.cos(a) * 1.69, .3, Math.sin(a) * 1.69), 0, -a + PI / 2, 0)); }
        g.add(at(caja(1.2, .26, .5, KC, .2), 0, .13, 1.72));   // escalón de enfrente
        for (let k = 0; k < 8; k++) {
          const a = (k + .5) / 8 * TAU, x = Math.cos(a) * 1.38, z = Math.sin(a) * 1.38;
          g.add(at(cil(.065, .065, 1.9, KV, 8), x, 1.47, z), at(cil(.12, .12, .08, KV, 8), x, .6, z), at(caja(.18, .1, .18, KV), x, 2.4, z), at(bola(.075, '#ffc93d', 8), x, 2.15, z));
          const a2 = (k + 1.5) / 8 * TAU, x2 = Math.cos(a2) * 1.38, z2 = Math.sin(a2) * 1.38, mx = (x + x2) / 2, mz = (z + z2) / 2, L = Math.hypot(x2 - x, z2 - z), ry = -Math.atan2(z2 - z, x2 - x);
          if (k !== 1) {   // barandal (enfrente queda abierto: ahí se sientan Frida y Baileys)
            g.add(rt(at(caja(L, .05, .06, KV), mx, 1.08, mz), 0, ry, 0), rt(at(caja(L, .04, .05, KV), mx, .72, mz), 0, ry, 0));
            for (let b = 1; b < 5; b++) { const u = b / 5; g.add(at(cil(.018, .018, .36, KV, 5), x + (x2 - x) * u, .9, z + (z2 - z) * u)); }
          }
          g.add(rt(at(aro(.28, .025, KV, PI, 10), mx, 2.32, mz), 0, ry, PI));   // arquito entre columnas
        }
        cerca.add(g);
      }
      // el techo va aparte: se vuelve transparente cuando alguien corre detrás del kiosco
      const mTecho = new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, envMapIntensity: .45, transparent: true, opacity: 1 }); propios.push(mTecho);
      const techo = (() => {
        const pos = [], cl = [], N = 8, cA = new T.Color(KR), cB = new T.Color('#fff2dc'), cE = new T.Color('#f6efe2'), cS = new T.Color('#7a3326'), cO = new T.Color('#ffc93d');
        const anillo = [[1.98, 2.5], [1.98, 2.62], [1.5, 2.98], [1.0, 3.3], [.5, 3.56], [.34, 3.64]];
        const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) cl.push(k.r, k.g, k.b); };
        const pt = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r];
        for (let k = 0; k < N; k++) {
          const a0 = (k + .5) / N * TAU, a1 = (k + 1.5) / N * TAU;
          for (let j = 0; j < anillo.length - 1; j++) {
            const [r0, y0] = anillo[j], [r1, y1] = anillo[j + 1], c = j === 0 ? cE : (k & 1 ? cB : cA);
            tri(pt(r0, y0, a0), pt(r1, y1, a0), pt(r0, y0, a1), c); tri(pt(r0, y0, a1), pt(r1, y1, a0), pt(r1, y1, a1), c);
          }
          tri(pt(1.98, 2.5, a1), pt(0, 2.72, 0), pt(1.98, 2.5, a0), cS);   // por debajo
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.computeVertexNormals();
        const gr = new T.Group(); gr.add(pz(g, '#ffffff'));
        // linternilla, festón y veleta de chile dorado
        gr.add(rt(at(cil(.3, .34, .42, KC, 8), 0, 3.84, 0), 0, PI / 8, 0), rt(at(cono(.44, .5, KR, 8), 0, 4.29, 0), 0, PI / 8, 0), at(bola(.07, cO.getStyle(), 8), 0, 4.58, 0), at(cil(.02, .02, .4, '#3a3a3a', 5), 0, 4.75, 0));
        gr.add(rt(at(elip(.2, .06, .06, '#ffc93d', 8), 0, 4.96, 0), 0, 0, -.25), at(cono(.04, .1, '#3fae5a', 6), -.2, 5.02, 0));
        for (let k = 0; k < 16; k++) { const a = (k + .5) / 16 * TAU; gr.add(at(bola(.085, k & 1 ? '#ffffff' : KR, 6), Math.cos(a) * 1.98, 2.47, Math.sin(a) * 1.98)); }
        const m = new T.Mesh(fundeGeo(gr), mTecho); m.castShadow = true; esc.add(m); return m;
      })();

      /* ---------- macetones de talavera: nopal atrás y agave adelante ---------- */
      for (const o of OB.slice(1)) {
        const g = new T.Group(), AZU = '#2456a6';
        g.add(torno([[0, 0], [.4, 0], [.46, .06], [.5, .3], [.56, .56], [.6, .66], [.62, .74], [.54, .76], [.5, .7], [0, .7]], '#f6f1e6', 18));
        g.add(at(cil(.515, .5, .14, AZU, 18), 0, .36, 0), at(aro(.6, .035, AZU, TAU, 22), 0, .75, 0), at(cil(.44, .44, .03, '#6b4630', 14), 0, .7, 0));
        for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; g.add(at(bola(.045, '#ffc93d', 6), Math.cos(a) * .53, .36, Math.sin(a) * .53), at(rt(caja(.07, .07, .02, AZU), 0, -a + PI / 2, PI / 4), Math.cos(a + .35) * .56, .58, Math.sin(a + .35) * .56)); }
        if (o.z < 0) {   // nopal con sus tunas
          const V0 = '#4f9d3c', V1 = '#5fb24a';
          g.add(rt(at(elip(.28, .36, .07, V0), 0, 1.05, 0), 0, .3, 0), rt(at(elip(.22, .29, .06, V1), -.3, 1.55, .05), 0, .5, .45), rt(at(elip(.22, .29, .06, V1), .28, 1.5, -.05), 0, -.2, -.5), rt(at(elip(.17, .22, .05, V0), .04, 1.66, .12), 0, 1.2, .1));
          for (const [x, y, z] of [[-.42, 1.82, .1], [.44, 1.77, -.1], [.08, 1.9, .14]]) g.add(at(elip(.07, .09, .07, '#e0457b', 8), x, y, z));
        } else {          // agave
          for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + .2, inc = .55 + (k % 3) * .2, L = .8 - (k % 3) * .12; g.add(rt(at(cono(.085, L, k & 1 ? '#6aa79a' : '#7fb8a8', 6), Math.cos(a) * .17, .72 + L * .45 * Math.cos(inc), Math.sin(a) * .17), Math.sin(a) * inc, 0, -Math.cos(a) * inc)); }
        }
        g.position.set(o.x, 0, o.z); cerca.add(g);
      }

      /* ---------- faroles, puestos, bancas y árboles alrededor ---------- */
      const FAR = [[-10.75, -6.95], [10.75, -6.95], [-11.3, 0], [11.3, 0], [-10.75, 6.95], [10.75, 6.95]];
      for (const [x, z] of FAR) {
        const H = '#26332f', g = G(at(cil(.2, .27, .36, H, 8), 0, .18, 0), at(cil(.075, .1, 3.1, H, 8), 0, 1.9, 0), at(cil(.11, .11, .08, '#c9a23b', 8), 0, .9, 0), at(cil(.11, .11, .08, '#c9a23b', 8), 0, 3.0, 0), at(cono(.27, .2, H, 6), 0, 4.06, 0), at(bola(.06, '#c9a23b', 6), 0, 4.2, 0), at(cil(.2, .13, .1, H, 6), 0, 3.47, 0));
        g.position.set(x, 0, z); cerca.add(g); brilla.add(at(cil(.18, .14, .46, '#ffffff', 6), x, 3.72, z));
      }
      function puesto(c1, c2, tema) {
        const g = new T.Group(), MAD = '#b9814f', MAD2 = '#d9a36a';
        g.add(at(caja(2.1, .82, .92, MAD, .1), 0, .41, 0), at(caja(2.24, .1, 1.04, MAD2, .3), 0, .87, 0), at(caja(2.12, .46, .05, c1), 0, .56, .47), at(caja(2.12, .1, .06, c2), 0, .37, .475));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(cil(.045, .05, sz < 0 ? 2.76 : 2.3, '#8a5a36', 6), sx * 1.02, sz < 0 ? 1.38 : 1.15, sz * .44));
        const tol = new T.Group(); for (let i = 0; i < 6; i++) tol.add(at(caja(.405, .07, 1.55, i & 1 ? c2 : c1, .3), -1.0125 + i * .405, 0, 0));
        tol.position.set(0, 2.56, .08); tol.rotation.x = .29; g.add(tol);
        for (let i = 0; i < 6; i++) g.add(at(rt(cil(.2, .2, .05, i & 1 ? c2 : c1, 10), PI / 2, 0, 0), -1.0125 + i * .405, 2.31, .84));
        const fila = (l, y, z0, f) => l.forEach((c, i) => f(c, -.75 + i * (1.5 / Math.max(1, l.length - 1)), y, z0));
        if (tema === 'chiles') {
          fila(['#e2341d', '#2f9a3c', '#ffb02e', '#8c1b0d'], .98, .02, (c, x) => {
            g.add(at(cil(.26, .2, .2, '#c9944f', 12), x, 1.0, 0), at(aro(.26, .03, '#a8743a', TAU, 14), x, 1.1, 0));
            for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, r = k ? .14 : 0; g.add(rt(at(elip(.045, .045, .13, c, 7), x + Math.cos(a) * r, 1.15 + (k ? 0 : .05), Math.sin(a) * r), ra(-.4, .4), a, ra(-.3, .3))); }
          });
          for (const x of [-.7, 0, .7]) for (let k = 0; k < 7; k++) g.add(rt(at(cono(.045, .16, k & 1 ? '#9e1b10' : '#b8261a', 6), x + Math.sin(k * 1.7) * .04, 2.12 - k * .14, .72), PI, 0, Math.sin(k * 2.1) * .3));
        } else if (tema === 'frutas') {
          g.add(at(elip(.3, .23, .24, '#3d8b3d'), -.66, 1.13, 0), at(elip(.27, .21, .22, '#4fa04a'), -.3, 1.1, .12), rt(at(cil(.24, .24, .06, '#e2463c', 16), .08, 1.12, .18), -1.2, 0, 0), at(cil(.25, .25, .03, '#3d8b3d', 16), .08, 1.12, .2));
          for (const [x, z] of [[.42, -.12], [.68, .08]]) { g.add(at(elip(.13, .19, .13, '#d9a131'), x, 1.12, z)); for (let k = 0; k < 6; k++) g.add(rt(at(cono(.04, .22, '#3fae5a', 5), x, 1.38, z), Math.cos(k) * .45, 0, Math.sin(k) * .45)); }
          for (let k = 0; k < 6; k++) g.add(at(elip(.08, .1, .08, k & 1 ? '#ffb02e' : '#f26b38', 8), .2 + (k % 3) * .17, 1.0, .3 + Math.floor(k / 3) * .1));
          for (let k = 0; k < 5; k++) g.add(at(bola(.055, '#7cc142', 7), -.62 + k * .11, .98, .36));
        } else if (tema === 'aguas') {
          [['#b0123a', -.7], ['#f3ead8', -.23], ['#9a5a2c', .23], ['#9fd356', .7]].forEach(([c, x]) => g.add(at(cil(.18, .17, .5, c, 14), x, 1.17, 0), at(cil(.19, .19, .05, '#ffffff', 14), x, 1.43, 0), at(bola(.05, '#ffffff', 6), x, 1.48, 0)));
          for (let k = 0; k < 3; k++) g.add(at(cil(.07, .055, .16, '#ffffff', 8), -.5 + k * .5, .98, .36));
        } else if (tema === 'saltenas') {
          g.add(at(caja(1.7, .42, .66, '#dff3f7', .1), 0, 1.13, -.05), at(caja(1.72, .04, .68, '#b8e3ec'), 0, 1.35, -.05));
          for (let k = 0; k < 10; k++) g.add(rt(at(elip(.13, .08, .07, k & 1 ? '#d98b3a' : '#e09a48', 8), -.62 + (k % 5) * .31, 1.0, -.2 + Math.floor(k / 5) * .25), 0, .2, 0));
          for (let k = 0; k < 3; k++) g.add(at(caja(.05, .16, .5, ['#d52b1e', '#f9e300', '#007934'][k]), 1.06, 2.1 - k * .16, .2));   // banderita boliviana
        } else if (tema === 'tacos') {
          g.add(at(cil(.32, .32, .03, '#2b2b2b', 16), .45, .95, .05)); for (let k = 0; k < 3; k++) g.add(at(cil(.13, .13, .02, '#f5e6b8', 12), .3 + k * .14, .98 + k * .01, .05));
          for (const [x, c] of [[-.8, '#c8281c'], [-.55, '#3f9b3a'], [-.3, '#e0702a']]) g.add(at(cil(.1, .08, .1, '#f6f1e6', 10), x, .97, .3), at(cil(.085, .085, .02, c, 10), x, 1.02, .3));
          g.add(at(caja(.5, .9, .1, '#3a3532', .2), -.45, 1.35, -.42), at(cil(.04, .04, 1.1, '#8a8a8a', 6), -.45, 1.4, -.1));
          brilla.add(at(caja(.4, .7, .02, '#ff9a3a'), -.45 + 0, 1.35, -.36 + 0));
        } else if (tema === 'pinatas') {
          [[-.6, 1.95, '#e9578e'], [.05, 2.05, '#19a79e'], [.65, 1.9, '#ff8a2e']].forEach(([x, y, c], q) => {
            g.add(at(bola(.2, c, 10), x, y, .25), at(cil(.01, .01, .5, '#fff6ea', 4), x, y + .45, .25));
            for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; g.add(rt(at(cono(.07, .3, ['#ffd23f', '#8a5cd6', '#ffffff', '#3f9be8'][(k + q) % 4], 6), x + Math.cos(a) * .3, y + Math.sin(a) * .3, .25), 0, 0, a - PI / 2)); }
          });
          for (let k = 0; k < 4; k++) g.add(at(cil(.08, .02, .16, ['#e2463c', '#3f9be8', '#ffd23f', '#2fbf6b'][k], 8), -.6 + k * .4, 1.0, .1), at(bola(.05, '#8a5a36', 6), -.6 + k * .4, 1.1, .1));
        } else if (tema === 'flores') {
          [['#ff8a00', -.72], ['#ffb300', -.26], ['#e2341d', .2], ['#ffd23f', .66]].forEach(([c, x], q) => {
            g.add(at(cil(.18, .14, .32, q & 1 ? '#3f9be8' : '#e9eef3', 10), x, 1.08, 0));
            for (let k = 0; k < 6; k++) g.add(at(bola(q === 3 ? .08 : .1, c, 7), x + Math.sin(k * 1.4) * .12, 1.34 + (k % 2) * .09, Math.cos(k * 1.4) * .12));
            if (q === 3) for (let k = 0; k < 3; k++) g.add(at(bola(.045, '#6b3e1e', 6), x + Math.sin(k * 2.1) * .12, 1.42, Math.cos(k * 2.1) * .12 + .05));
          });
        }
        return g;
      }
      const PUESTOS = [[-11, -9, 0, '#3fae5a', 'frutas'], [-6.6, -9, 0, '#e2341d', 'chiles'], [-2.2, -9, 0, '#e9578e', 'aguas'], [2.2, -9, 0, '#d52b1e', 'saltenas'], [6.6, -9, 0, '#ff8a2e', 'tacos'], [11, -9, 0, '#8a5cd6', 'pinatas'], [-13.8, -2.6, PI / 2, '#ffb300', 'flores'], [13.8, -2.6, -PI / 2, '#19a79e', 'globos']];
      PUESTOS.forEach(([x, z, ry, c, tema]) => { if (tema === 'globos') return; const g = puesto(c, tema === 'saltenas' ? '#f9e300' : '#fff6ea', tema); g.position.set(x, 0, z); g.rotation.y = ry; cerca.add(g); });
      // el carrito de los globos (los globos van aparte porque se mecen)
      {
        const g = G(at(caja(1.2, .6, .7, '#19a79e', .2), 0, .62, 0), at(caja(1.24, .08, .74, '#fff6ea'), 0, .95, 0), at(cil(.04, .04, 1.4, '#8a5a36', 6), 0, 1.65, 0));
        for (const s of [-1, 1]) g.add(at(rt(cil(.28, .28, .07, '#3a3532', 14), 0, 0, PI / 2), s * .64, .3, 0), at(rt(cil(.08, .08, .09, '#c9a23b', 8), 0, 0, PI / 2), s * .66, .3, 0));
        g.position.set(13.6, 0, -2.6); g.rotation.y = -PI / 2; cerca.add(g);
      }
      const globos = (() => {
        const g = new T.Group(), cs = ['#e2341d', '#ffd23f', '#3f9be8', '#e9578e', '#2fbf6b', '#ff8a2e', '#8a5cd6', '#ffffff'];
        for (let k = 0; k < 13; k++) { const a = k * 2.4, r = .25 + (k % 3) * .2, y = 2.5 + (k % 4) * .28, x = Math.cos(a) * r, z = Math.sin(a) * r; g.add(at(elip(.2, .25, .2, cs[k % 8], 10), x, y, z), at(cono(.04, .06, cs[k % 8], 5), x, y - .27, z)); const L = Math.hypot(x, y - 2.35, z); g.add(rt(at(cil(.006, .006, L, '#fff6ea', 3), x / 2, (y - .3 + 2.35) / 2, z / 2), Math.atan2(z, y - 2.35) * .9, 0, -Math.atan2(x, y - 2.35) * .9)); }
        const m = new T.Mesh(fundeGeo(g), mLiso); m.position.set(13.6, 0, -2.6); m.castShadow = true; esc.add(m); return m;
      })();
      // el trompo de los tacos gira
      const trompo = (() => {
        const g = G(torno([[0, 0], [.2, 0], [.26, .2], [.27, .45], [.22, .68], [.12, .8], [0, .8]], '#c8502a', 12), at(elip(.13, .17, .13, '#e7b43a', 10), 0, .92, 0));
        for (let k = 0; k < 6; k++) g.add(rt(at(cono(.04, .22, '#3fae5a', 5), 0, 1.12, 0), Math.cos(k) * .4, 0, Math.sin(k) * .4));
        for (let k = 0; k < 4; k++) g.add(at(cil(.272 - k * .012, .272 - k * .012, .025, '#8c2e14', 12), 0, .15 + k * .17, 0));
        const m = new T.Mesh(fundeGeo(g), mLiso); m.position.set(6.6 - .45, .98, -9 - .1); m.castShadow = true; esc.add(m); return m;
      })();
      function banca(x, z, ry) { const H = '#26332f', g = G(at(caja(1.6, .07, .42, '#b9814f', .2), 0, .46, 0), at(caja(1.6, .3, .05, '#b9814f', .2), 0, .74, -.2)); for (const s of [-1, 1]) g.add(at(caja(.06, .46, .44, H), s * .7, .23, 0), at(caja(.06, .4, .05, H), s * .7, .66, -.21)); g.position.set(x, 0, z); g.rotation.y = ry; cerca.add(g); }
      banca(-12.1, 3.4, PI / 2); banca(12.1, 3.4, -PI / 2); banca(-6.4, 7.9, PI); banca(6.4, 7.9, PI);
      function laurel(x, z, s) { const g = G(at(cil(.5, .55, .5, '#efe2cf', 10), 0, .25, 0), at(cil(.12, .16, 1.2, '#8a5a36', 7), 0, 1.0, 0), at(elip(1, .85, 1, '#2f8a4c'), 0, 2.2, 0), at(elip(.7, .6, .7, '#3a9a58'), .35, 2.6, .25), at(elip(.65, .55, .65, '#277a42'), -.4, 2.05, -.3)); g.position.set(x, 0, z); g.scale.setScalar(s); cerca.add(g); }
      function jacaranda(x, z, s) { const g = G(at(cil(.16, .22, 2, '#7a5236', 7), 0, 1, 0)); for (let k = 0; k < 7; k++) { const a = k * 2.1; g.add(at(elip(.8, .6, .8, k % 3 ? '#9a74e0' : '#b293ef'), Math.cos(a) * .7, 2.3 + (k % 3) * .35, Math.sin(a) * .7)); } g.add(at(elip(.6, .4, .6, '#5aa05a'), 0, 1.95, 0)); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = ra(0, TAU); cerca.add(g); }
      laurel(-12.9, 5.6, 1); laurel(12.9, 5.6, 1.05); laurel(-16.2, 1.2, 1.1); laurel(16.2, 1.2, 1.1);
      jacaranda(-15.4, -10.6, 1.15); jacaranda(15.4, -10.6, 1.1); jacaranda(-17.2, -5.6, 1); jacaranda(17.2, -5.6, 1.05);
      for (const x of [-3.2, 0, 3.2]) { const g = G(at(cil(.38, .32, .42, '#e9d8c2', 12), 0, .21, 0), at(cil(.33, .33, .04, '#6b4630', 12), 0, .42, 0)); for (let k = 0; k < 7; k++) g.add(at(bola(.11, k % 3 === 2 ? '#4fb56c' : '#ff8a00', 7), Math.cos(k * .9) * .2, .5 + (k % 2) * .06, Math.sin(k * .9) * .2)); g.position.set(x, 0, 7.4); cerca.add(g); }

      /* ---------- edificios de portales, la iglesia y el volcán ---------- */
      function fachada(w, h, c, o = {}) {
        const g = new T.Group(), CN = '#f6efe2', OS = '#6b3f2a';
        g.add(at(caja(w, h, 2.2, c), 0, h / 2, 0), at(caja(w + .14, .22, 2.34, CN), 0, h + .04, 0), at(caja(w + .06, .16, 2.26, CN), 0, 1.9, 0));
        const na = Math.max(2, Math.round(w / 1.45)), pw = w / na;
        for (let k = 0; k < na; k++) {
          const x = -w / 2 + pw * (k + .5);
          g.add(at(caja(pw * .64, 1.15, .1, OS), x, .6, 1.08), at(rt(cil(pw * .32, pw * .32, .1, OS, 12), PI / 2, 0, 0), x, 1.18, 1.08), at(rt(aro(pw * .36, .05, CN, PI, 12), 0, 0, 0), x, 1.18, 1.12));
          for (let f = 0; f < Math.floor((h - 2.2) / 1.5); f++) {
            const y = 2.75 + f * 1.5;
            g.add(at(caja(.62, .9, .06, '#2d3e50'), x, y, 1.1), at(caja(.78, 1.06, .04, CN), x, y, 1.09));
            if (o.balcon && f === 0) g.add(at(caja(.95, .07, .34, '#2b2b2b'), x, y - .45, 1.25), at(caja(.95, .34, .02, '#2b2b2b'), x, y - .27, 1.41));
            if (o.flores && f === 0) g.add(at(caja(.7, .12, .16, '#a0522d'), x, y - .5, 1.2), at(bola(.07, '#e9578e', 6), x - .2, y - .4, 1.22), at(bola(.07, '#ff8a00', 6), x + .15, y - .4, 1.22));
          }
        }
        if (o.teja) g.add(rt(at(caja(w + .3, .12, 1.4, '#c0563a'), 0, h + .35, .45), .45, 0, 0));
        return g;
      }
      {
        const cs = ['#e9a23b', '#d8604c', '#4aa3df', '#f1a7c1', '#7cc48a', '#f4d06f', '#9b7fd6', '#ef7f45', '#5fc4c0'];
        let x = -30, k = 0;
        while (x < 30) { const w = ra(3.6, 5.6), h = ra(4.6, 7.4); const g = fachada(w, h, cs[k % cs.length], { balcon: k % 2 === 0, flores: k % 3 === 1, teja: k % 4 === 3 }); g.position.set(x + w / 2, 0, -15.6); fondo.add(g); x += w + .05; k++; }
        for (const s of [-1, 1]) { let z = -13.2; while (z < 12) { const w = ra(3.6, 5.2), h = ra(4.4, 6.8); const g = fachada(w, h, cs[(k += 2) % cs.length], { balcon: k % 3 === 0, flores: k % 2 === 1 }); g.position.set(s * 22.4, 0, z + w / 2); g.rotation.y = -s * PI / 2; fondo.add(g); z += w + .05; } }
        // la iglesia, al fondo
        const CA = '#ecb9a0', CB = '#f6e3d3', ig = new T.Group();
        ig.add(at(caja(10, 9, 6, CA), 0, 4.5, 0), rt(at(cil(.01, 5.4, 2.6, CA, 4), 0, 10.3, 0), 0, PI / 4, 0), at(caja(2.2, 3.6, .2, '#6b3f2a'), 0, 1.8, 3.02), at(rt(cil(1.1, 1.1, .2, '#6b3f2a', 14), PI / 2, 0, 0), 0, 3.6, 3.02), at(rt(cil(.7, .7, .2, '#4aa3df', 14), PI / 2, 0, 0), 0, 6.4, 3.02));
        for (const s of [-1, 1]) {
          ig.add(at(caja(3, 15, 3, CA), s * 5.6, 7.5, .6), at(caja(3.3, .4, 3.3, CB), s * 5.6, 9.6, .6), at(caja(2.6, 3, 2.6, CB), s * 5.6, 16.5, .6), at(cono(1.4, 2.4, '#f2c14e', 8), s * 5.6, 19.2, .6), at(bola(.18, '#ffc93d', 6), s * 5.6, 20.6, .6));
          for (const q of [-1, 1]) ig.add(at(caja(.9, 1.5, .1, '#3a2a22'), s * 5.6 + q * .01, 16.5, .6 + 1.32), at(caja(.1, 1.5, .9, '#3a2a22'), s * 5.6 + q * 1.32, 16.5, .6));
        }
        ig.add(at(cil(2.6, 2.8, 2, CB, 16), 0, 10.4, -1.5), at(pz(new T.SphereGeometry(2.6, 16, 8, 0, TAU, 0, PI / 2), '#f2c14e'), 0, 11.4, -1.5), at(cil(.4, .5, 1, CB, 8), 0, 14.4, -1.5));
        ig.position.set(0, 0, -36); fondo.add(ig);
        // cerros y un volcán con nieve
        fondo.add(at(cono(110, 78, '#a8a0c0', 20), 60, 30, -300), at(cono(32, 22, '#ffffff', 20), 60, 58, -300));
        for (let i = 0; i < 12; i++) { const a = PI / 2 + .55 + (i + .5) / 12 * (TAU - 1.1), r = ra(120, 170), s = ra(28, 46); fondo.add(at(elip(s * ra(1.3, 1.9), s * ra(.45, .7), s * ra(1, 1.5), elige(['#9fb07a', '#8fa36d', '#b3b48a', '#a6a77d']), 14), Math.cos(a) * r, -4, Math.sin(a) * r)); }
      }

      /* ---------- papel picado: de los faroles al kiosco y de farol a farol ---------- */
      {
        const fl = FAR.map(([x, z]) => [x, 3.55, z]);
        const tramos = [[fl[0], fl[1]], [fl[0], fl[2]], [fl[1], fl[3]], [fl[2], fl[4]], [fl[3], fl[5]]];   // solo por la orilla: así no tapan a nadie
        tramos.forEach(([a, b], q) => {
          const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dz), nb = Math.floor(L / .5), ry = Math.atan2(-dz, dx), cae = q ? 1.2 : .85, pts = [];
          for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(new T.Vector3(a[0] + dx * u, a[1] + dy * u - cae * 4 * u * (1 - u), a[2] + dz * u)); }
          cuerdas.push(pts);
          for (let i = 0; i < nb; i++) { const u = (i + .5) / nb; PAP.push({ x: a[0] + dx * u, y: a[1] + dy * u - cae * 4 * u * (1 - u) - .02, z: a[2] + dz * u, ry, f: rs() * TAU }); }
        });
        cuerdas.forEach(pts => fondo.add(pz(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, .014, 4), '#fff6ea')));
      }
      function texPicado() {
        const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const c = cv.getContext('2d');
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, 128, 160); c.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(i * 16, 161); c.lineTo(i * 16 + 8, 147); c.lineTo(i * 16 + 16, 161); c.fill(); }
        const flor = (x, y, r) => { for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; c.beginPath(); c.ellipse(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .42, r * .2, a, 0, TAU); c.fill(); } c.beginPath(); c.arc(x, y, r * .16, 0, TAU); c.fill(); };
        flor(64, 70, 34);
        for (const [x, y] of [[20, 22], [108, 22], [20, 118], [108, 118]]) { c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 7, y); c.lineTo(x, y + 9); c.lineTo(x - 7, y); c.fill(); }
        for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(16 + i * 16, 136, 3.2, 0, TAU); c.fill(); }
        for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(24 + i * 16, 8, 2.6, 0, TAU); c.fill(); }
        c.globalCompositeOperation = 'source-over';
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = Math.min(4, X.renderer.capabilities.getMaxAnisotropy()); propios.push(tx); return tx;
      }
      const gPap = new T.PlaneGeometry(.36, .45); gPap.translate(0, -.225, 0); propios.push(gPap);
      const pap = new T.InstancedMesh(gPap, new T.MeshStandardMaterial({ map: texPicado(), alphaTest: .5, side: T.DoubleSide, roughness: .7, envMapIntensity: .3 }), PAP.length); propios.push(pap.material);
      pap.frustumCulled = false; pap.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(pap);
      { const cs = ['#e4007c', '#ff8a00', '#ffd23f', '#2fbf6b', '#1fa8e0', '#8a5cd6', '#e2341d', '#ffffff']; PAP.forEach((q, i) => pap.setColorAt(i, col.set(cs[i % 8]))); }
      function picado() { ob.rotation.order = 'YXZ'; for (let i = 0; i < PAP.length; i++) { const q = PAP[i]; ob.position.set(q.x, q.y, q.z); ob.rotation.set(Math.sin(tv * 2.2 + q.f) * .32 + .08, q.ry, 0); ob.scale.setScalar(1); ob.updateMatrix(); pap.setMatrixAt(i, ob.matrix); } pap.instanceMatrix.needsUpdate = true; ob.rotation.set(0, 0, 0); ob.rotation.order = 'XYZ'; }

      /* ---------- letreros de los puestos: una sola textura para todos ---------- */
      {
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const c = cv.getContext('2d');
        const L = [['Frutas', '#3fae5a'], ['Chiles', '#e2341d'], ['Aguas frescas', '#e9578e'], ['Salteñas', '#d52b1e'], ['Tacos', '#ff8a2e'], ['Piñatas', '#8a5cd6'], ['Flores', '#ff8a00'], ['Globos', '#19a79e']];
        L.forEach(([s, k], i) => {
          const x = (i % 2) * 256, y = Math.floor(i / 2) * 128;
          c.fillStyle = k; c.beginPath(); if (c.roundRect) c.roundRect(x + 6, y + 10, 244, 108, 26); else c.rect(x + 6, y + 10, 244, 108); c.fill();
          c.fillStyle = '#fff8ec'; c.beginPath(); if (c.roundRect) c.roundRect(x + 16, y + 20, 224, 88, 18); else c.rect(x + 16, y + 20, 224, 88); c.fill();
          c.font = `600 ${s.length > 8 ? 40 : 52}px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = '#ffffff'; c.strokeText(s, x + 128, y + 66); c.fillStyle = k; c.fillText(s, x + 128, y + 66);
        });
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = Math.min(4, X.renderer.capabilities.getMaxAnisotropy()); propios.push(tx);
        const pos = [], nor = [], uv = [], m4 = new T.Matrix4(), q4 = new T.Quaternion(), e = new T.Euler(), s3 = new T.Vector3(1, 1, 1), nv = new T.Vector3();
        const ORD = { frutas: 0, chiles: 1, aguas: 2, saltenas: 3, tacos: 4, pinatas: 5, flores: 6, globos: 7 };
        PUESTOS.forEach(([x, z, ry, , tema]) => {
          const i = ORD[tema], u0 = (i % 2) * .5, v1 = 1 - Math.floor(i / 2) * .25, v0 = v1 - .25, w = 1.5, h = .75;
          const lx = 0, ly = tema === 'globos' ? 3.55 : 3.05, lz = tema === 'globos' ? 0 : .6;
          e.set(-.55, ry, 0, 'YXZ'); q4.setFromEuler(e); m4.compose(v3.set(x + Math.sin(ry) * lz + Math.cos(ry) * lx, ly, z + Math.cos(ry) * lz - Math.sin(ry) * lx), q4, s3);
          const P4 = [[-w / 2, -h / 2, u0, v0], [w / 2, -h / 2, u0 + .5, v0], [w / 2, h / 2, u0 + .5, v1], [-w / 2, -h / 2, u0, v0], [w / 2, h / 2, u0 + .5, v1], [-w / 2, h / 2, u0, v1]];
          nv.set(0, 0, 1).applyQuaternion(q4);
          for (const [px, py, uu, vv] of P4) { v3.set(px, py, 0).applyMatrix4(m4); pos.push(v3.x, v3.y, v3.z); nor.push(nv.x, nv.y, nv.z); uv.push(uu, vv); }
        });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        esc.add(new T.Mesh(g, new T.MeshStandardMaterial({ map: tx, roughness: .6, envMapIntensity: .3 })));
        // postes de los letreros
        PUESTOS.forEach(([x, z, ry, , tema]) => { if (tema === 'globos') return; for (const s of [-.55, .55]) cerca.add(rt(at(cil(.025, .025, .6, '#8a5a36', 5), x + Math.sin(ry) * .45 + Math.cos(ry) * s, 2.78, z + Math.cos(ry) * .45 - Math.sin(ry) * s), 0, ry, 0)); });
      }

      // nubes
      const nubes = [], mNube = new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#c4d6f0', emissiveIntensity: .5, roughness: 1, envMapIntensity: .2, fog: false }); propios.push(mNube);
      for (let i = 0; i < 7; i++) {
        const g = new T.Group(); for (const [x, y, z, r] of [[0, 0, 0, 1], [1.05, -.12, .1, .78], [-1.05, -.1, -.1, .74], [.45, .34, -.25, .7], [-.5, .28, .25, .62], [1.8, -.3, 0, .46], [-1.75, -.28, .05, .44]]) g.add(at(elip(r * 1.15, r * .82, r, '#ffffff', 12), x, y, z));
        const s = ra(7, 14), m = new T.Mesh(fundeGeo(g), mNube); m.scale.setScalar(s); m.position.set(-170 + i * 50 + ra(-10, 10), ra(38, 74), ra(-210, -150)); esc.add(m); nubes.push(m);
      }
      {
        const mc = new T.Mesh(fundeGeo(cerca), mMate); mc.castShadow = mc.receiveShadow = true; esc.add(mc);
        esc.add(new T.Mesh(fundeGeo(fondo), mMate));
        const mb = new T.MeshStandardMaterial({ vertexColors: true, color: '#fff4cf', emissive: '#ffcf7a', emissiveIntensity: .8, roughness: .4 }); propios.push(mb); esc.add(new T.Mesh(fundeGeo(brilla), mb));
      }
      tmp.forEach(q => q.dispose()); tmp.length = 0;

      /* ---------- Frida y Baileys miran el juego desde el kiosco ---------- */
      const perros = (() => {
        const l = [];
        // Frida: beagle tricolor
        {
          const cu = G(at(elip(.2, .2, .26, '#f6f1e6'), 0, .2, 0), at(elip(.18, .14, .2, '#2a2522'), 0, .3, -.06), at(elip(.19, .16, .18, '#c8843f'), 0, .22, -.14), at(cil(.045, .04, .16, '#f6f1e6', 6), -.09, .08, .14), at(cil(.045, .04, .16, '#f6f1e6', 6), .09, .08, .14), at(elip(.07, .06, .1, '#f6f1e6'), -.12, .05, -.1), at(elip(.07, .06, .1, '#f6f1e6'), .12, .05, -.1), rt(at(cil(.03, .02, .24, '#c8843f', 6), 0, .38, -.3), -.5, 0, 0), at(bola(.035, '#ffffff', 6), 0, .49, -.36));
          const ca = G(at(elip(.14, .13, .15, '#c8843f'), 0, 0, 0), at(elip(.08, .07, .11, '#f6f1e6'), 0, -.04, .11), at(bola(.035, '#1d1a18', 6), 0, -.01, .21), at(elip(.03, .1, .07, '#8f5a2a'), -.14, -.06, 0), at(elip(.03, .1, .07, '#8f5a2a'), .14, -.06, 0), at(bola(.022, '#1d1a18', 6), -.06, .04, .12), at(bola(.022, '#1d1a18', 6), .06, .04, .12), at(elip(.035, .07, .02, '#f6f1e6'), 0, .06, .12));
          l.push({ cu, ca, x: -.3, z: 1.38, cy: .48, cz: .1, y: 0, vy: 0, mira: 0 });
        }
        // Baileys: perrita blanca peluda
        {
          const B = '#fbf8f3', cu = G(at(elip(.19, .19, .22, B), 0, .19, 0), at(elip(.12, .1, .1, B), 0, .32, .06)); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; cu.add(at(bola(.075, k & 1 ? '#f3eee6' : B, 7), Math.cos(a) * .17, .2 + (k % 2) * .08, Math.sin(a) * .19)); }
          cu.add(at(bola(.07, B, 7), -.08, .05, .14), at(bola(.07, B, 7), .08, .05, .14), at(bola(.08, B, 7), 0, .3, -.24));
          const ca = G(at(bola(.14, B, 10), 0, 0, 0), at(bola(.08, '#f3eee6', 8), 0, -.04, .1), at(bola(.03, '#1d1a18', 6), 0, -.02, .18), at(bola(.024, '#1d1a18', 6), -.06, .03, .12), at(bola(.024, '#1d1a18', 6), .06, .03, .12), at(bola(.06, B, 7), -.12, .02, -.02), at(bola(.06, B, 7), .12, .02, -.02));
          for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; ca.add(at(bola(.055, B, 6), Math.cos(a) * .11, .08, Math.sin(a) * .1 - .02)); }
          l.push({ cu, ca, x: .32, z: 1.38, cy: .45, cz: .08, y: 0, vy: 0, mira: 0 });
        }
        return l.map(d => {
          const g = new T.Group(), mc = new T.Mesh(fundeGeo(d.cu), mLiso), ma = new T.Mesh(fundeGeo(d.ca), mLiso);
          mc.castShadow = ma.castShadow = true; ma.position.set(0, d.cy, d.cz); g.add(mc, ma); g.position.set(d.x, .54, d.z); g.scale.setScalar(1.25); esc.add(g); d.g = g; d.ma = ma; return d;
        });
      })();
      tmp.forEach(q => q.dispose()); tmp.length = 0;

      /* ---------- palomas que se espantan ---------- */
      const PAL = [], NPAL = 8;
      const gPal = fundeGeo(G(at(elip(.13, .1, .19, '#9aa3b0'), 0, .13, 0), at(bola(.075, '#7b8594', 8), 0, .24, .14), at(cono(.025, .07, '#e9a23b', 5), 0, .23, .23), at(elip(.07, .03, .1, '#5d6673'), 0, .14, -.2)));
      const gAla = fundeGeo(G(at(elip(.22, .02, .09, '#b4bcc7'), -.16, 0, 0), at(elip(.22, .02, .09, '#b4bcc7'), .16, 0, 0)));
      tmp.forEach(q => q.dispose()); tmp.length = 0;
      const palC = new T.InstancedMesh(gPal, mMate, NPAL), palA = new T.InstancedMesh(gAla, mMate, NPAL);
      for (const m of [palC, palA]) { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = true; esc.add(m); }
      propios.push(gPal, gAla);
      const sitio = q => { const l = contorno(BX + .28, BZ + .28, RB + .28, 10, .5), s = l[Math.floor(Math.random() * l.length)]; q.hx = s[0]; q.hz = s[1]; q.yaw = Math.random() * TAU; };
      for (let i = 0; i < NPAL; i++) { const q = { e: 0, x: 0, y: .2, z: 0, vx: 0, vy: 0, vz: 0, t: Math.random() * 5, yaw: 0, hx: 0, hz: 0, f: Math.random() * 9 }; sitio(q); q.x = q.hx; q.z = q.hz; PAL.push(q); }
      function espanta(q, fx, fz) { if (q.e) return; q.e = 1; q.t = 4 + Math.random() * 5; let dx = q.x - fx, dz = q.z - fz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; q.vx = dx * 4.5; q.vz = dz * 4.5; q.vy = 4.5; q.yaw = Math.atan2(q.vx, q.vz); }
      function palomas(dt) {
        for (let i = 0; i < NPAL; i++) {
          const q = PAL[i];
          if (q.e === 0) {   // picotea
            for (const p of P) if (p.vivo && Math.hypot(p.x - q.x, p.z - q.z) < 1.9 && Math.hypot(p.vx, p.vz) > 2) { espanta(q, p.x, p.z); break; }
            const pic = Math.max(0, Math.sin(tv * 5 + q.f * 3)) ** 6; ob.position.set(q.x, .2, q.z); ob.rotation.set(pic * .6, q.yaw, 0); ob.scale.setScalar(1); ob.updateMatrix(); palC.setMatrixAt(i, ob.matrix);
            ob.position.y = .34; ob.scale.set(.35, 1, 1); ob.updateMatrix(); palA.setMatrixAt(i, ob.matrix);
          } else if (q.e === 1) {   // vuela lejos
            q.t -= dt; q.vy -= .6 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
            if (q.t <= 0) { q.e = 2; sitio(q); q.x = q.hx + Math.sin(q.yaw) * 14; q.z = q.hz + Math.cos(q.yaw) * 14 - 6; q.y = 9; }
            ob.position.set(q.x, q.y, q.z); ob.rotation.set(-.3, q.yaw, 0); ob.scale.setScalar(1); ob.updateMatrix(); palC.setMatrixAt(i, ob.matrix);
            ob.position.y += .3; ob.scale.set(.5 + .5 * Math.abs(Math.sin(tv * 22 + q.f)), 1, 1); ob.updateMatrix(); palA.setMatrixAt(i, ob.matrix);
          } else {   // regresa a otro lugar de la orilla
            const dx = q.hx - q.x, dy = .2 - q.y, dz = q.hz - q.z, d = Math.hypot(dx, dy, dz);
            if (d < .2) { q.e = 0; q.x = q.hx; q.y = .2; q.z = q.hz; continue; }
            const v = Math.min(d, 6 * dt) / d; q.x += dx * v; q.y += dy * v; q.z += dz * v;
            ob.position.set(q.x, q.y, q.z); ob.rotation.set(.2, Math.atan2(dx, dz), 0); ob.scale.setScalar(1); ob.updateMatrix(); palC.setMatrixAt(i, ob.matrix);
            ob.position.y += .3; ob.scale.set(.5 + .5 * Math.abs(Math.sin(tv * 18 + q.f)), 1, 1); ob.updateMatrix(); palA.setMatrixAt(i, ob.matrix);
          }
        }
        palC.instanceMatrix.needsUpdate = palA.instanceMatrix.needsUpdate = true; ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
      }

      /* ---------- el chile ---------- */
      function geoChile() {
        const pts = [new T.Vector3(-.62, .02, 0), new T.Vector3(-.3, .1, 0), new T.Vector3(.1, .08, 0), new T.Vector3(.42, -.04, 0), new T.Vector3(.64, -.24, 0)];
        const cur = new T.CatmullRomCurve3(pts), NS = 30, NR = 16, fr = cur.computeFrenetFrames(NS, false), pos = [], idx = [];
        const rad = u => u < .13 ? .27 * Math.sqrt(Math.max(.002, 1 - Math.pow(1 - u / .13, 2))) : .27 * (1 - Math.pow((u - .13) / .87, 1.6)) + .014;
        for (let i = 0; i <= NS; i++) {
          const u = i / NS, c = cur.getPointAt(u), N = fr.normals[i], B = fr.binormals[i], r = rad(u);
          for (let j = 0; j <= NR; j++) { const a = j / NR * TAU, cs = Math.cos(a), sn = Math.sin(a); pos.push(c.x + r * (cs * N.x + sn * B.x), c.y + r * (cs * N.y + sn * B.y), c.z + r * (cs * N.z + sn * B.z)); }
        }
        for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      }
      const gChile = geoChile(), gTallo = (() => {
        const g = G(rt(at(cono(.25, .13, '#ffffff', 10), -.6, .03, 0), 0, 0, PI / 2), rt(at(cil(.04, .05, .2, '#ffffff', 6), -.72, .1, 0), 0, 0, .9), rt(at(cil(.035, .04, .16, '#ffffff', 6), -.83, .22, 0), 0, 0, .3));
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.add(rt(at(elip(.035, .13, .07, '#ffffff', 6), -.52, .03 + Math.cos(a) * .17, Math.sin(a) * .17), a, 0, 0)); }
        const o = fundeGeo(g); tmp.forEach(q => q.dispose()); tmp.length = 0; return o;
      })();
      const mChile = new T.MeshPhysicalMaterial({ color: '#e0281a', roughness: .2, clearcoat: 1, clearcoatRoughness: .12, emissive: '#ff2a00', emissiveIntensity: .2, envMapIntensity: .8 });
      const mTallo = new T.MeshStandardMaterial({ color: '#3aa64e', roughness: .4, envMapIntensity: .5 });
      propios.push(gChile, gTallo, mChile, mTallo);
      const chile = new T.Group(), cuerpo = new T.Mesh(gChile, mChile), tallo = new T.Mesh(gTallo, mTallo), fusible = new T.Mesh(new T.SphereGeometry(.07, 8, 6), new T.MeshBasicMaterial({ color: '#ffe27a' }));
      propios.push(fusible.geometry, fusible.material);
      cuerpo.castShadow = tallo.castShadow = true; fusible.position.set(-.86, .31, 0); chile.add(cuerpo, tallo, fusible); chile.visible = false; esc.add(chile);
      const gBrillo = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,210,120,1)'); gr.addColorStop(.35, 'rgba(255,120,40,.55)'); gr.addColorStop(1, 'rgba(255,60,10,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; propios.push(tx); return tx; })();
      const halo = new T.Sprite(new T.SpriteMaterial({ map: gBrillo, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 })); halo.renderOrder = 4; esc.add(halo); halo.visible = false; propios.push(halo.material);
      // el trofeo: un chile de oro sobre una copita, también de oro
      const trofeo = new T.Group(), chOro = new T.Group(); chOro.add(new T.Mesh(gChile, mOro), new T.Mesh(gTallo, mTallo)); chOro.position.y = .62; trofeo.add(chOro);
      { const gp = new T.LatheGeometry([[0, 0], [.24, 0], [.25, .04], [.17, .08], [.07, .14], [.06, .3], [.15, .38], [.2, .42], [0, .42]].map(q => new T.Vector2(q[0], q[1])), 20); propios.push(gp); trofeo.add(new T.Mesh(gp, mOro)); }
      trofeo.visible = false; esc.add(trofeo);

      /* ---------- marcas en el piso: una sola malla para aros, resplandor, sombra, ondas y tizne ---------- */
      const ND = 72, gDec = new T.PlaneGeometry(2, 2).rotateX(-PI / 2), aD = new T.InstancedBufferAttribute(new Float32Array(ND * 4), 4), aC = new T.InstancedBufferAttribute(new Float32Array(ND * 3), 3);
      aD.setUsage(T.DynamicDrawUsage); aC.setUsage(T.DynamicDrawUsage); gDec.setAttribute('aD', aD); gDec.setAttribute('aC', aC); propios.push(gDec);
      const mDec = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
        vertexShader: 'attribute vec4 aD; attribute vec3 aC; varying vec2 vU; varying vec4 vD; varying vec3 vC; void main(){ vU = uv * 2. - 1.; vD = aD; vC = aC; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float t; varying vec2 vU; varying vec4 vD; varying vec3 vC;
          float aro(float r, float c, float w){ return smoothstep(w + .035, w, abs(r - c)); }
          void main(){
            float r = length(vU), an = atan(vU.y, vU.x), k = vD.x, tp = vD.y, a = 0.; vec3 c = vC, som = vec3(.12, .06, .03);
            if (tp < .5) { float ar = smoothstep(.025, -.025, abs(r - .84) - .1), f = fract(an * .15915 + .25), lleno = step(f, k); a = ar * mix(.32, .96, lleno) + smoothstep(.74, .2, r) * .2 * (1. - ar); c = mix(som, mix(vC, vec3(1.), .5 * step(1., k) * (.5 + .5 * sin(t * 9.))), ar); }
            else if (tp < 1.5) { float pul = .5 + .5 * sin(t * (6. + 16. * k)); float di = smoothstep(1., .15, r), ar = aro(r, .9 - .07 * pul, .05), ra = step(.55, fract(an * 1.9099 + t * .5)) * smoothstep(.98, .6, r) * smoothstep(.3, .62, r);
              a = di * (.32 + .3 * k) * (.75 + .25 * pul) + ar * .9 + ra * (.18 + .3 * k); c = mix(vec3(1., .28, .05), vec3(1., .86, .35), clamp(ar * .7 + ra * .5 + (1. - r) * .3, 0., 1.)); }
            else if (tp < 2.5) { float rr = .95 - .55 * k, ar = aro(r, rr, .06), cr = smoothstep(.06, .025, min(abs(vU.x), abs(vU.y))) * step(r, rr * .55) * step(.08, r), di = smoothstep(.03, -.03, r - rr);
              float lu = max(ar, cr); a = max(lu, di * .26) * (.7 + .3 * sin(t * 16.)); c = mix(som, vC, lu / max(a, .001)); }
            else if (tp < 3.5) { a = smoothstep(1., .1, r) * .4 * k; c = som; }
            else if (tp < 4.5) { a = aro(r, .1 + .82 * k, .05 + .07 * (1. - k)) * (1. - k); }
            else if (tp < 5.5) { float b = .6 + .07 * sin(an * 7. + vD.w * 6.) + .05 * sin(an * 13. + vD.w * 3.); a = smoothstep(b, b - .3, r) * .5 * k; c = mix(vec3(.07, .045, .035), vec3(.3, .14, .07), smoothstep(.0, b, r)); }
            else { a = aro(r, .86, .055) * step(.42, fract(an * 1.9099 - t * 2.2)) * k; c = vec3(.5, .86, 1.); }
            a *= vD.z; if (a < .004) discard;
            gl_FragColor = vec4(c, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      propios.push(mDec);
      const dec = new T.InstancedMesh(gDec, mDec, ND); dec.frustumCulled = false; dec.instanceMatrix.setUsage(T.DynamicDrawUsage); dec.count = 0; dec.renderOrder = 2; esc.add(dec);
      let nd = 0;
      const CN = new T.Color('#000000'), CR = new T.Color('#ff3a1a'), CB = new T.Color('#ffffff'), CO = new T.Color('#ffb23a');
      function marca(x, z, s, tipo, k, alfa, c, y, w = 0) {
        if (nd >= ND) return;
        ob.position.set(x, y || .085, z); ob.rotation.set(0, 0, 0); ob.scale.set(s, 1, s); ob.updateMatrix(); dec.setMatrixAt(nd, ob.matrix);
        aD.setXYZW(nd, k, tipo, alfa, w); aC.setXYZ(nd, c.r, c.g, c.b); nd++;
      }
      const ondas = []; for (let i = 0; i < 20; i++) ondas.push({ v: 0, d: 1, x: 0, z: 0, s: 1, c: new T.Color() });
      let io = 0;
      function onda(x, z, s, c, d = .45) { const o = ondas[io]; io = (io + 1) % ondas.length; o.v = o.d = d; o.x = x; o.z = z; o.s = s; o.c.set(c); }
      const tiznes = []; for (let i = 0; i < 4; i++) tiznes.push({ v: 0, x: 0, z: 0, w: 0 });
      let it = 0;

      /* ---------- muñecos ---------- */
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), porta = new T.Group(), fig = X.figura(p.j);
        fig.scale.setScalar(FS); porta.add(fig); giro.add(porta); g.add(giro); g.position.set(p.x, PISO, p.z); esc.add(g);
        const F = fig.fig, cab = F && F.head ? F.head.children.filter(m => m.isMesh) : [];
        return { g, giro, porta, fig, F, cab, rojos: null, orig: null, yaw: p.mira, s: 0, vs: 0, y: 0, vy: 0, alto: (fig.H || 1.9) * FS, gesto: '', tp: Math.random(), rojo: 0, fuego: 0, orejas: 0, tOre: 0, vuelo: null, susto: 0, cc: new T.Color(p.j.col), triste: 0 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      // se enchila: la cabeza se pone roja (se tiñe una copia del material, sin tocar el de los demás)
      function enchila(o) {
        if (!o.rojos) { o.orig = o.cab.map(m => m.material); o.rojos = o.cab.map(m => { const c = m.material.clone(); c.emissive = new T.Color('#ff2a0a'); c.emissiveIntensity = 0; propios.push(c); return c; }); }
        o.cab.forEach((m, k) => { m.material = o.rojos[k]; }); o.rojo = 1;
      }
      function tiñe(o) { const k = o.rojo; for (const c of o.rojos) { c.color.setRGB(1, 1 - .86 * k, 1 - .9 * k); c.emissiveIntensity = .1 * k * (.6 + .4 * Math.sin(tv * 9)); } if (k <= 0) { o.cab.forEach((m, j) => { m.material = o.orig[j]; }); } }
      const boca = o => { const F = o.F; if (F && F.head) F.head.getWorldPosition(v3); else v3.copy(o.g.position).setY(o.g.position.y + o.alto * .8); return v3; };

      /* ---------- marcador y letreros (no hay en la demostración del menú) ---------- */
      let hud = null, rondaE = null; const fichas = [];
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('ch-raiz');
        hud = MINI.el('div', 'ch-hud', null, X.dom); hud.hidden = true;
        const lados = [MINI.el('div', 'ch-lado', null, hud)]; rondaE = MINI.el('div', 'ch-ronda', null, hud); rondaE.innerHTML = SVG.chile; const rn = MINI.el('b', null, 'Ronda 1', rondaE); rondaE.rn = rn; lados.push(MINI.el('div', 'ch-lado', null, hud));
        jug.forEach((j, i) => {
          const c = MINI.el('div', 'ch-j', null, lados[i < Math.ceil(n / 2) ? 0 : 1]); c.style.setProperty('--c', j.col);
          MINI.el('i', 'ch-pto', null, c); MINI.el('b', null, j.n, c); const ico = MINI.el('i', 'ch-ico', null, c); ico.innerHTML = SVG.chile;
          let pips = null; if (bo3) { const pp = MINI.el('span', 'ch-pips', null, c); pips = [MINI.el('i', null, null, pp), MINI.el('i', null, null, pp)]; }
          const lug = MINI.el('span', 'ch-lug', '', c), cd = MINI.el('span', 'ch-cd', null, c), rel = MINI.el('i', null, null, cd);
          fichas.push({ c, lug, rel, pips, k: -1 });
        });
      }
      function cartel(txt, clase) { if (!conDom) return; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'ch-cartel' + (clase ? ' ' + clase : ''), txt, X.dom); }
      function marcador() {
        P.forEach((p, i) => {
          const f = fichas[i]; if (!f) return;
          f.c.classList.toggle('ch-tiene', i === dueno); f.c.classList.toggle('ch-prisa', i === dueno && prisa());
          if (f.pips) f.pips.forEach((e, k) => e.classList.toggle('ch-ok', p.gana > k));
        });
        noms.forEach((e, i) => e.classList.toggle('ch-lo', i === dueno));
      }

      /* ---------- cámara ---------- */
      const m = { az: 0, el: .4, d: 34, x: 0, y: 1.2, z: -1 }, co = Object.assign({}, m), JG = { d: 28, z: 0 }, camP = new T.PerspectiveCamera();
      // Busca desde dónde se ve toda la plaza (con el kiosco y la gente de la orilla de atrás), para cualquier forma de pantalla.
      // En pantallas chicas o táctiles, las esquinas de enfrente no deben quedar debajo de los botones de las esquinas.
      function encuadra() {
        camP.fov = cam.fov; camP.aspect = cam.aspect; camP.updateProjectionMatrix();
        const tope = 1 - 2 * Math.min(.17, (Hh < 520 ? 50 : 74) / Hh), base = -.95, lado = .965, s = Math.sin(EL), c = Math.cos(EL);
        const toca = Hh <= 520 || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches), bx = 1 - 2 * 124 / W, by = -1 + 2 * 124 / Hh;
        const suelo = [[-BX - .3, 0, BZ + .7], [BX + .3, 0, BZ + .7], [-BX - .3, 0, -BZ], [BX + .3, 0, -BZ]], altos = [[-AX, 2.7, -AZ], [AX, 2.7, -AZ], [0, 4.7, 0], [0, 2.6, -AZ]];
        const esq = [[AX + RP, .3, AZ - RC + .3], [AX - .67 + RP * .7, .3, AZ - .67 + RP * .7], [AX - RC + .4, .3, AZ + RP]];
        const mide = (D, zt) => {
          camP.position.set(0, s * D, zt + c * D); camP.lookAt(0, 0, zt); camP.updateMatrixWorld(true);
          let ab = 9, ar = -9, la = 0, mal = false;
          for (const q of suelo) { v3.set(q[0], q[1], q[2]).project(camP); ab = Math.min(ab, v3.y); la = Math.max(la, Math.abs(v3.x)); }
          for (const q of altos) { v3.set(q[0], q[1], q[2]).project(camP); ar = Math.max(ar, v3.y); la = Math.max(la, Math.abs(v3.x)); }
          if (toca) for (const q of esq) { v3.set(q[0], q[1], q[2]).project(camP); if (Math.abs(v3.x) > bx && v3.y < by) mal = true; }
          return [ab, ar, la, mal];
        };
        const zDe = (D, que, meta) => { let a = -40, b = 40; for (let i = 0; i < 26; i++) { const z = (a + b) / 2; if (mide(D, z)[que] < meta) a = z; else b = z; } return (a + b) / 2; };
        let d0 = 10, d1 = 160;
        for (let i = 0; i < 26; i++) { const D = (d0 + d1) / 2, r = mide(D, zDe(D, 0, base)); if (r[1] <= tope && r[2] <= lado && !r[3]) d1 = D; else d0 = D; }
        JG.d = d1; JG.z = zDe(d1, 0, base);
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .55; cam.position.y += (Math.random() - .5) * sac * .55; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      function camara(dt) {
        if (fase === 'podio') return;
        let vel = 2.6;
        if (fase === 'intro') { const an = Math.min(1, cam.aspect / 1.6); m.az = Math.sin(tv * .17 - .5) * .5; m.el = .36; m.d = 27 / an; m.x = 0; m.y = 1.4; m.z = -1.2; vel = 5; }
        else {
          m.az = 0; m.el = EL; m.d = JG.d; m.x = 0; m.y = 0; m.z = JG.z;
          if (kPum > 0) { m.x = pumX * .22 * kPum; m.z = JG.z + (pumZ - JG.z) * .18 * kPum; m.d = JG.d * (1 - .13 * kPum); vel = 3.2; }
          if (fase === 'remate' && tRem > 1.4 && ganador) { m.az = azRem; m.x = ganador.x; m.z = ganador.z; m.y = 1; m.d = Math.max(10, JG.d * .42); m.el = .5; vel = 2.2; }
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (m.el - co.el) * k; co.d += (m.d - co.d) * k; co.x += (m.x - co.x) * k; co.y += (m.y - co.y) * k; co.z += (m.z - co.z) * k; co.az += angdif(co.az, m.az) * k;
        pose();
      }

      // Para el remate: desde qué lado ver al ganador sin que lo tape el kiosco, un macetón o el otro jugador.
      function libreDe(g, otro) {
        for (const a of [0, .45, -.45, .85, -.85, 1.2, -1.2]) {
          const bx = g.x + Math.sin(a) * 9, bz = g.z + Math.cos(a) * 9; let ok = seg(0, 0, g.x, g.z, bx, bz) > 2.1 || Math.hypot(g.x, g.z) < 2.1;
          for (let i = 1; i < OB.length && ok; i++) if (seg(OB[i].x, OB[i].z, g.x + Math.sin(a) * .8, g.z + Math.cos(a) * .8, bx, bz) < .9) ok = false;
          if (ok && otro && seg(otro.x, otro.z, g.x + Math.sin(a) * .5, g.z + Math.cos(a) * .5, bx, bz) < 1) ok = false;
          if (ok) return a;
        }
        return 0;
      }

      /* ---------- música: un oom-pa-pa de feria que se acelera con el chile ---------- */
      const BAJO = [146.8, 110, 110, 146.8, 146.8, 98, 110, 146.8];
      const ACO = [[293.7, 370, 440], [277.2, 329.6, 440], [277.2, 329.6, 440], [293.7, 370, 440], [293.7, 370, 440], [293.7, 392, 493.9], [277.2, 329.6, 440], [293.7, 370, 440]];
      const TROM = [587.3, 659.3, 740, 880, 740, 659.3, 587.3, 554.4];
      function musica(dt) {
        if (fase !== 'juego' || sub === 'pum') { tMus = 0; return; }
        tMus -= dt; if (tMus > 0) return; if (tMus < -.5) tMus = 0;
        const k = calor(); tMus += .21 - .065 * k; const b = nMus++, bar = Math.floor(b / 3) % 8, beat = b % 3;
        if (beat === 0) { const f = BAJO[bar]; son.tono(f, f, .24, 'triangle', .06); if (bar % 2 === 1 && b % 48 > 23) { const f2 = TROM[(b >> 2) % 8]; son.tono(f2, f2, .16, 'square', .012, .1); } }
        else for (const f of ACO[bar]) son.tono(f, f, .07, 'triangle', .014);
      }

      /* ---------- cada cuadro ---------- */
      function cuadro(dt) {
        const jg = fase === 'juego', ex = jg && sub !== 'pum' ? acum : 0, enCancha = jg || fase === 'remate' || fase === 'cuenta', k = calor(), ap = prisa();
        mDec.uniforms.t.value = tv; sac = Math.max(0, sac - dt * 2.6); kPum = Math.max(0, kPum - dt * .75); nd = 0;
        picado(); palomas(dt); trompo.rotation.y += dt * 1.6; globos.rotation.set(Math.sin(tv * 1.3) * .03, Math.sin(tv * .5) * .1, Math.sin(tv * 1.1 + 1) * .035);
        for (let i = 0; i < nubes.length; i++) { const nb = nubes[i]; nb.position.x += dt * (.6 + (i % 3) * .2); if (nb.position.x > 220) nb.position.x = -220; }
        if (dueV !== dueno || prisaV !== ap) { dueV = dueno; prisaV = ap; marcador(); }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }

        // el chile: cae del cielo, va sobre la cabeza de quien lo trae o vuela de uno a otro
        let cx = 0, cy = -9, cz = 0, verChile = false;
        if (jg && sub === 'cae' && elegido >= 0) {
          const p = P[elegido], o = PV[elegido], u = Math.min(1, (tSub + ex) / CAE), hx = p.x + p.vx * ex, hz = p.z + p.vz * ex, yh = PISO + o.alto + .26;
          cx = hx; cz = hz; cy = yh + 8.5 * (1 - u * u); verChile = true;
          chile.rotation.set(0, tv * 9, Math.sin(tv * 7) * .4);
          marca(hx, hz, 1.55, 2, u, Math.min(1, u * 4), CR, .09); marca(hx, hz, .5 + u * .4, 3, u, 1, CN, .08);
        } else if (jg && sub === 'vivo' && dueno >= 0) {
          const p = P[dueno], o = PV[dueno], hx = p.x + p.vx * ex, hz = p.z + p.vz * ex, yh = PISO + o.y + o.alto + .55;
          cx = hx; cz = hz; cy = yh + Math.sin(tv * 7) * .04; verChile = true;
          if (vuelaC > 0 && deC >= 0) {   // de mano en mano
            vuelaC = Math.max(0, vuelaC - dt); const a = P[deC], u = 1 - vuelaC / .17, ax = a.x, az = a.z, ay = PISO + PV[deC].alto + .55;
            cx = ax + (hx - ax) * u; cz = az + (hz - az) * u; cy = ay + (yh - ay) * u + Math.sin(u * PI) * .9;
          }
          const tb = ap ? .05 + .09 * clamp((tm - tTiembla) / Math.max(.5, mecha - tTiembla), 0, 1) : .012 + .02 * k;
          cx += (Math.random() - .5) * tb; cy += (Math.random() - .5) * tb; cz += (Math.random() - .5) * tb;
          chile.rotation.set(Math.sin(tv * 11) * .12 * (1 + 2 * k), Math.sin(tv * 1.7) * .35, Math.sin(tv * 6.3) * .1);   // siempre de lado a la cámara: así se ve que es un chile
          // humo, chispas, tic-tac y resplandor
          tHumo -= dt; if (tHumo <= 0) { tHumo = .3 - .23 * k; OH.vel = .3 + .4 * k; OH.tam = .16 + .14 * k; ch.emite(cx + (Math.random() - .5) * .5, cy + .25, cz, OH); }
          tChis -= dt; if (tChis <= 0) { tChis = .06 - .03 * k; fusible.getWorldPosition(v3); OC.n = ap ? 2 : 1; ch.emite(v3.x, v3.y, v3.z, OC); }
          tTic -= dt; if (tTic <= 0) { tTic = .52 - .38 * Math.pow(k, 1.2); kTic ^= 1; son.tono(kTic ? 1320 : 990, kTic ? 1320 : 990, .035, 'square', .025 + .035 * k); if (ap) son.ruido(.05, 5200, 4200, .03, 3); }
          marca(hx, hz, 1.25 + .2 * k, 1, k, 1, CR, .082);
        }
        if (luzF > 0) luzF = Math.max(0, luzF - dt * 3.2);
        if (verChile) {
          chile.visible = true; chile.position.set(cx, cy, cz); const s = 1.42 + .1 * k * Math.sin(tv * (8 + 20 * k));
          chile.scale.setScalar(s); mChile.emissiveIntensity = .22 + 1.05 * k * (.65 + .35 * Math.sin(tv * (6 + 18 * k)));
          fusible.scale.setScalar(.8 + .5 * Math.random()); halo.visible = true; v3.set(cx - cam.position.x, cy - cam.position.y, cz - cam.position.z).normalize(); halo.position.set(cx + v3.x * .8, cy + v3.y * .8, cz + v3.z * .8); halo.scale.setScalar(1.5 + 1.5 * k + .12 * Math.sin(tv * 13)); halo.material.opacity = .32 + .38 * k;
          hemi.intensity = 1.05 + 1.3 * luzF; hemi.color.copy(H0).lerp(HF, luzF);
        } else { chile.visible = halo.visible = false; hemi.intensity = 1.05 + 1.3 * luzF; hemi.color.copy(H0).lerp(HF, luzF); }

        // muñecos
        const vic = victima && sub === 'pum' ? victima : null;
        for (let i = 0; i < n; i++) {
          const p = P[i], o = PV[i];
          if (o.rojos && (o.rojo > 0 || o.rojos[0].emissiveIntensity > 0)) { if (p.vivo && !o.vuelo && jg && sub === 'vivo') o.rojo = Math.max(0, o.rojo - dt * .5); tiñe(o); }
          if (o.vuelo) { vuela(o, p, dt); const q = MINI.aPantalla(o.g.position.x, o.g.position.y + o.alto + .5, o.g.position.z, cam, W, Hh); pon(i, q[0], q[1], q[2] && o.g.visible); continue; }
          if (!p.vivo) { if (o.g.visible) o.g.visible = false; pon(i, 0, 0, false); continue; }
          const x = p.x + p.vx * ex, z = p.z + p.vz * ex, sp = Math.hypot(p.vx, p.vz), tiene = jg && sub === 'vivo' && dueno === i;
          o.vy -= 26 * dt; o.y = Math.max(0, o.y + o.vy * dt); if (o.y === 0) o.vy = 0;
          o.g.position.set(x, PISO + o.y, z); o.g.visible = true; o.susto = Math.max(0, o.susto - dt); o.triste = Math.max(0, o.triste - dt);
          let hacia = o.yaw;
          if (fase === 'remate' && tRem > .8 && p === ganador) hacia = azRem;
          else if (vic && vic !== p) { const vq = PV[vic.i].vuelo; hacia = Math.atan2((vq ? vq.x : vic.x) - p.x, (vq ? vq.z : vic.z) - p.z); }
          else if (p.arr > 0) hacia = p.mira; else if (sp > .8) hacia = Math.atan2(p.vx, p.vz);
          o.yaw += angdif(o.yaw, hacia) * Math.min(1, dt * (p.arr > 0 ? 30 : 13)); o.giro.rotation.y = o.yaw;
          o.vs += (-210 * o.s - 15 * o.vs) * dt; o.s = clamp(o.s + o.vs * dt, -.42, .42); o.porta.scale.set(1 - o.s * .55, 1 + o.s, 1 - o.s * .55);
          let modo = false, cara = 'feliz', inc = 0;
          const H = jg && sub === 'vivo' && dueno >= 0 ? P[dueno] : null, dH = H && H !== p ? Math.hypot(H.x - p.x, H.z - p.z) : 99;
          if (p.arr > 0) { modo = 'corre'; inc = .32; } else if (sp > 3.2) modo = 'corre'; else if (sp > .5) modo = true;
          if (tiene) cara = ap ? 'wow' : 'enojo'; else if (dH < 2.4) cara = 'wow';
          if (o.susto > 0 || vic) cara = 'wow';
          if (o.triste > 0) { cara = 'triste'; modo = 'triste'; }
          if (fase === 'remate' && tRem > .8) { if (p === ganador) { modo = 'festeja'; cara = 'risa'; } else { modo = 'triste'; cara = 'triste'; } }
          o.fig.anim(tv + i * .37, modo); gesto(o, cara);
          if (tiene && o.F && o.F.arms) { const A = o.F.arms, w = Math.sin(tv * 23) * (ap ? .14 : .05); A[0].rotation.z = 2.72 + w; A[1].rotation.z = -2.72 + w; A[0].rotation.x = A[1].rotation.x = -.15; }   // el chile, en alto
          o.porta.rotation.x += (inc - o.porta.rotation.x) * Math.min(1, dt * 14);
          if (p.arr > 0 && Math.random() < .8) { OP.vel = .9; OP.arriba = 1.1; OP.tam = .16; OP.vida = .34; ch.emite(x, .15, z, OP); }
          else if (jg && sp > 4.6) { o.tp -= dt; if (o.tp <= 0) { o.tp = .16; OP.vel = .5; OP.arriba = .8; OP.tam = .1; OP.vida = .3; ch.emite(x - p.vx * .05, .1, z - p.vz * .05, OP); } }
          if (o.orejas > 0) humea(o, dt);
          if (enCancha) { marca(x, z, .82, 0, jg && sub !== 'pum' ? 1 - p.cd / ARR_CD : 1, 1, o.cc, .088); if (p.inm > 0) marca(x, z, .98, 6, Math.min(1, p.inm / .3), 1, CB, .09); }
          const f = fichas[i]; if (f) { const kk = Math.round((1 - p.cd / ARR_CD) * 25) / 25; if (f.k !== kk) { f.k = kk; f.rel.style.transform = 'scaleX(' + kk + ')'; } }
          const q = MINI.aPantalla(x, PISO + o.y + o.alto + (tiene ? 1.55 : .45), z, cam, W, Hh); pon(i, q[0], q[1], enCancha && q[2]);
        }
        // el kiosco se vuelve transparente si alguien corre detrás
        let tras = false; if (fase !== 'remate' || tRem < 1.4) for (const p of P) if (p.vivo && p.z < -.4 && p.z > -4.6 && Math.abs(p.x) < 2.6) tras = true;
        if (chile.visible && cz < -.4 && cz > -4.6 && Math.abs(cx) < 2.6) tras = true;
        techoK += ((tras ? .3 : 1) - techoK) * Math.min(1, dt * 8); mTecho.opacity = techoK; mTecho.depthWrite = techoK > .97;
        // ondas, tizne y perros
        for (const o of ondas) if (o.v > 0) { o.v -= dt; if (o.v > 0) marca(o.x, o.z, o.s, 4, 1 - o.v / o.d, 1, o.c, .095); }
        for (const q of tiznes) if (q.v > 0) { q.v -= dt * .08; marca(q.x, q.z, 1.5, 5, Math.min(1, q.v * 2), 1, CN, .084, q.w); }
        for (const d of perros) {
          d.vy -= 20 * dt; d.y = Math.max(0, d.y + d.vy * dt); if (d.y === 0) d.vy = 0; d.g.position.y = .54 + d.y;
          const mx = chile.visible ? cx : fase === 'remate' && ganador ? ganador.x : 0, mz = chile.visible ? cz : fase === 'remate' && ganador ? ganador.z : 6;
          const want = clamp(angdif(0, Math.atan2(mx - d.x, mz - d.z)), -1.3, 1.3); d.mira += (want - d.mira) * Math.min(1, dt * 5); d.ma.rotation.set(-.15 + Math.sin(tv * 2 + d.x) * .05, d.mira, Math.sin(tv * 1.3 + d.x * 3) * .08);
        }
        dec.count = nd; dec.instanceMatrix.needsUpdate = true; aD.needsUpdate = true; aC.needsUpdate = true;
        if (fase === 'remate' && tRem > 1.4 && ganador) {
          if (!dijo) { dijo = true; ui.aviso(bo3 ? '¡' + ganador.j.n + ' gana dos rondas!' : '¡' + ganador.j.n + ' aguantó hasta el final!', ganador.j.col, 2600); son.notas([523, 659, 784, 1047], .1, 'triangle', .13); }
          tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite(ganador.x + (Math.random() - .5) * 3, 5.6, ganador.z + (Math.random() - .5) * 2, OCONF); }
        }
        musica(dt); ch.tick(dt); camara(dt);
      }
      const OH = { n: 1, col: ['#a39a95', '#b9b1ac', '#8f8681', '#cfc8c3'], vel: .35, arriba: .9, tam: .2, vida: 1.1, g: -1.6 };
      const OC = { n: 1, col: ['#ffe27a', '#ffb02e', '#fff6c2', '#ff7a1f'], vel: 1.5, arriba: 2.2, tam: .065, vida: .45, g: 7 };
      const OP = { n: 1, col: ['#efe3cf', '#e2d3bb', '#ffffff'], vel: .5, arriba: .8, tam: .1, vida: .3, g: 2.5 };
      const OF = { n: 2, col: ['#ff3b1f', '#ff8a1f', '#ffd23f', '#fff3b0'], vel: .8, arriba: .5, tam: .14, vida: .4, g: -2, disp: .5, dx: 0, dz: 0 };
      const OV = { n: 1, col: ['#ffffff', '#f2ece6', '#e3dbd4'], vel: .5, arriba: 1.6, tam: .15, vida: .7, g: -1.5, dx: 0, dz: 0 };
      const OT = { n: 1, col: ['#f4efe9', '#ddd5ce', '#c4bbb4'], vel: .3, arriba: .6, tam: .2, vida: .9, g: -1.2 };
      const OCONF = { n: 3, col: ['#e4007c', '#ff8a00', '#ffd23f', '#2fbf6b', '#1fa8e0', '#ffffff'], vel: 2.2, arriba: 1.2, tam: .13, vida: 2.4, g: 4.5, plano: true, rx: 2.4 };
      const OPOD = { n: 3, col: ['#e4007c', '#ff8a00', '#ffd23f', '#2fbf6b', '#1fa8e0', '#ffffff', '#8a5cd6'], vel: 1.2, arriba: 0, tam: .13, vida: 4, g: 4, plano: true }, OBRI = { n: 1, col: ['#fff6c2', '#ffd23f', '#ffffff'], vel: .4, arriba: .5, tam: .08, vida: .5, g: 1 };
      // vapor por las orejas y fuego por la boca de quien se enchiló
      function humea(o, dt) {
        o.orejas = Math.max(0, o.orejas - dt); o.tOre -= dt; const b = boca(o);
        if (o.tOre <= 0) { o.tOre = .09; const s = Math.random() < .5 ? 1 : -1, yw = o.giro.rotation.y; OV.dx = Math.cos(yw) * s * 1.2; OV.dz = -Math.sin(yw) * s * 1.2; ch.emite(b.x + Math.cos(yw) * s * .5, b.y + .05, b.z - Math.sin(yw) * s * .5, OV); }
        if (o.fuego > 0) { o.fuego -= dt; const yw = o.giro.rotation.y; OF.dx = Math.sin(yw) * 5; OF.dz = Math.cos(yw) * 5; ch.emite(b.x + Math.sin(yw) * .45, b.y - .22, b.z + Math.cos(yw) * .45, OF); }
      }
      // sale volando: de lado y por encima de los puestos (o, al mejor de tres, sube y vuelve a caer en la plaza)
      function vuela(o, p, dt) {
        const q = o.vuelo; q.t += dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        o.g.position.set(q.x, PISO + Math.max(q.y, q.vuelta ? 0 : -9), q.z); o.g.visible = true;
        o.giro.rotation.y += q.spin * dt; o.porta.rotation.x = q.vuelta ? Math.sin(q.t * 10) * .35 : q.t * 7.5; o.porta.rotation.z = Math.sin(q.t * 6) * .3;
        o.fig.anim(tv, 'cae'); gesto(o, 'wow'); humea(o, dt);
        q.h -= dt; if (q.h <= 0) { q.h = .045; ch.emite(q.x, PISO + q.y + o.alto * .5, q.z, OT); }
        if (q.vuelta) {
          if (q.vy < 0 && q.y <= 0) {   // aterriza de sentón
            o.vuelo = null; o.porta.rotation.set(0, 0, 0); o.y = 0; o.vy = 3.4; o.s = -.4; o.vs = 0; o.triste = 1.2; sac = Math.max(sac, .45);
            ch.emite(q.x, .15, q.z, { n: 14, col: ['#efe3cf', '#e2d3bb', '#ffffff'], vel: 2.6, arriba: 1.6, tam: .16, vida: .5, g: 4 }); onda(q.x, q.z, 1.6, '#ffffff', .4);
            son.tono(150, 60, .24, 'sine', .2); son.ruido(.14, 900, 200, .12, .8); son.tono(500, 260, .2, 'triangle', .06, .1);
          }
        } else if (q.t > q.T) {   // cayó detrás de los puestos
          o.vuelo = null; o.g.visible = false; o.porta.rotation.set(0, 0, 0);
          ch.emite(q.x, 1.4, q.z, { n: 16, col: ['#efe3cf', '#e2d3bb', '#ffffff', '#c9b79f'], vel: 2.4, arriba: 2.6, tam: .3, vida: .8, g: 2 });
          son.ruido(.25, 1400, 300, .1, .7); son.tono(260, 90, .2, 'square', .04); son.notas([1568, 2093, 2637], .06, 'triangle', .05);
        }
      }

      /* ---------- el final: cada quien sobre sus huacales de chiles ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); pod.g.position.set(0, PISO, 3.2);
        if (hud) hud.hidden = true; if (cartelE) { cartelE.remove(); cartelE = null; } if (pumE) { pumE.remove(); pumE = null; }
        P.forEach((p, i) => { pon(i, 0, 0, false); PV[i].g.visible = false; PV[i].vuelo = null; });
        chile.visible = halo.visible = false; dec.count = 0; techoK = 1; mTecho.opacity = 1; mTecho.depthWrite = true;
        const gHua = fundeGeo((() => { const g = new T.Group(), MD1 = '#d6a46a', MD2 = '#b98450'; g.add(at(caja(1.5, .06, 1.1, MD2), 0, .03, 0)); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) g.add(at(caja(1.5, .12, .05, MD1), 0, .12 + k * .19, s * .53), at(caja(.05, .12, 1.1, MD1), s * .73, .12 + k * .19, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(caja(.08, .6, .08, MD2), sx * .71, .3, sz * .51)); return g; })());
        const gRell = fundeGeo((() => { const g = new T.Group(); for (let k = 0; k < 16; k++) g.add(rt(at(elip(.07, .07, .2, k % 4 ? '#e2341d' : '#2f9a3c', 7), -.55 + (k % 4) * .37 + Math.sin(k) * .05, .62, -.38 + Math.floor(k / 4) * .25), ra(-.3, .3), ra(0, PI), ra(-.3, .3))); return g; })());
        tmp.forEach(q => q.dispose()); tmp.length = 0; propios.push(gHua, gRell);
        const xs = [[-1.4, 1.4], [0, -2.8, 2.8], [-1.4, -4.2, 1.4, 4.2]][ord.length - 2] || [0], pila = [3, 2, 1, 0], pc = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'], tc = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.4;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], np = pila[Math.min(k, 3)]; let h = 0;
          for (let j = 0; j < np; j++) { const m = new T.Mesh(gHua, mMate); m.position.set(x + (j & 1 ? .04 : -.03), h, 0); m.rotation.y = (j & 1 ? .06 : -.04); m.castShadow = m.receiveShadow = true; pod.g.add(m); h += .6; }
          if (np) { const m = new T.Mesh(gRell, mLiso); m.position.set(x, h - .6, 0); pod.g.add(m); }
          const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d'); c2.fillStyle = pc[Math.min(k, 3)]; c2.beginPath(); c2.arc(64, 64, 62, 0, TAU); c2.fill(); c2.fillStyle = '#ffffff'; c2.beginPath(); c2.arc(64, 64, 50, 0, TAU); c2.fill(); c2.fillStyle = tc[Math.min(k, 3)]; c2.font = '600 78px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(k + 1), 64, 70);
          const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const gp = new T.CircleGeometry(.24, 28), mp = new T.MeshBasicMaterial({ map: tx }); propios.push(tx, gp, mp);
          const pl = new T.Mesh(gp, mp); pl.position.set(x, np ? Math.max(.3, h - .3) : .3, np ? .59 : .75); pod.g.add(pl);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.15); o.fig.position.set(x, h, .05); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          if (o.rojos && k > 0) { o.rojo = 1; enchila(o); tiñe(o); o.orejas = 99; }
          if (k === 0 && o.rojos) { o.rojo = 0; tiñe(o); }
          pod.items.push({ o, k, h, x, ult: k === ord.length - 1 && ord.length > 2 });
        });
        trofeo.visible = true; trofeo.scale.setScalar(.9);
        son.notas([523, 659, 784, 1047, 1319], .12, 'triangle', .13);
        co.az = 0; co.el = -.03; co.z = 3.2; co.y = 2.8; sac = 0; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) { const fr = Math.min(.46, (pod.items.length * 48 + 174) / Hh); co.x = 0; co.d = Math.max(10.5, (pod.ancho + .5) / (tf * asp)); co.y = Math.max(.6, co.d * tf * (.9 - 2 * fr)); co.el = Math.asin(clamp((2.5 - co.y) / co.d, -.2, .4)); pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(10.5, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 2.6; co.el = -.03; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .06; ch.emite((Math.random() - .5) * 15, 8.5, 3.2 + (Math.random() - .5) * 4, OPOD); }
        for (const it2 of pod.items) {
          const o = it2.o, F = o.fig.fig;
          if (it2.k === 0) {
            o.fig.anim(tv, false); gesto(o, 'risa');
            if (F && F.arms) { F.arms[0].rotation.z = 2.75 + .12 * Math.sin(tv * 7); F.arms[1].rotation.z = -2.75 + .12 * Math.sin(tv * 7); F.arms[0].rotation.x = F.arms[1].rotation.x = -.1; }
            o.fig.position.y = it2.h + Math.abs(Math.sin(tv * 4.2)) * .22;
            trofeo.position.set(it2.x, PISO + o.fig.position.y + o.alto / FS * 1.15 + .12, 3.2 + .1); trofeo.rotation.y = Math.sin(tv * 1.5) * .3; chOro.rotation.set(0, PI, -.3 + Math.sin(tv * 3) * .06);   // como el dibujo: el rabito arriba y la punta abajo
            if (Math.random() < dt * 8) ch.emite(it2.x + (Math.random() - .5) * 1.2, trofeo.position.y + (Math.random() - .5) * .4, 3.25, OBRI);
          } else if (it2.ult) { o.fig.anim(tv + it2.k, 'triste'); gesto(o, 'triste'); }
          else if (it2.k === 1) { o.fig.anim(tv + it2.k, false); gesto(o, 'feliz'); if (F && F.arms) F.arms[0].rotation.z = 2.4 + .2 * Math.sin(tv * 9); }
          else { o.fig.anim(tv + it2.k, false); gesto(o, 'normal'); }
          if (o.rojos && o.rojo > 0) { tiñe(o); o.tOre -= dt; if (o.tOre <= 0) { o.tOre = .22; o.fig.fig.head.getWorldPosition(v3); const s = Math.random() < .5 ? 1 : -1; OV.dx = s * 1.1; OV.dz = 0; ch.emite(v3.x + s * .5, v3.y, v3.z, OV); } }
        }
        for (const d of perros) { d.vy -= 20 * dt; d.y = Math.max(0, d.y + d.vy * dt); if (d.y === 0) { d.vy = Math.random() < dt * 1.5 ? 3 : 0; } d.g.position.y = .54 + d.y; d.ma.rotation.set(-.1, Math.sin(tv * .8 + d.x) * .5, 0); }
        picado(); encPodio();
      }

      return {
        cuadro, podio, PV,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase === 'podio') { if (pod) encPodio(); } else if (fase !== 'intro') { Object.assign(co, { az: 0, el: EL, d: JG.d, x: 0, y: 0, z: JG.z }); pose(); } else { camara(0); Object.assign(co, m); pose(); } },
        muestraHud() { if (hud) hud.hidden = false; marcador(); },
        cae(p) {
          if (rondaE) { rondaE.rn.textContent = bo3 && ronda === 3 ? 'Ronda final' : 'Ronda ' + ronda; rondaE.classList.remove('ch-pop'); void rondaE.offsetWidth; rondaE.classList.add('ch-pop'); }
          if (ronda > 1) cartel(bo3 && ronda === 3 ? '¡Ronda final!' : '¡Ronda ' + ronda + '!');
          ui.aviso('¡El chile va para ' + p.j.n + '!', p.j.col, 1300);
          son.tono(1400, 500, .9, 'sine', .05); son.notas([392, 523, 659], .08, 'triangle', .08);
          for (const o of PV) if (o.rojo > 0) o.triste = 0;
        },
        atrapa(p) {
          const o = PV[p.i]; o.s = -.3; o.vs = 0; o.susto = .4;
          ch.emite(p.x, PISO + o.alto + .3, p.z, { n: 14, col: ['#ffe27a', '#ffb02e', '#ff5a2a', '#ffffff'], vel: 3, arriba: 2.6, tam: .1, vida: .45 }); onda(p.x, p.z, 1.4, '#ff6a3a', .4);
          son.tono(220, 520, .14, 'triangle', .12); son.ruido(.3, 6000, 3000, .05, 2, .05);
          if (p.hum) ui.aviso('¡Tienes el chile!', '#e2341d', 1000);
          marcador();
        },
        pasa(A, B) {
          const o = PV[B.i]; o.vy = 4; o.s = -.3; o.susto = .5; vuelaC = .17; deC = A.i;
          ch.emite((A.x + B.x) / 2, PISO + o.alto + .4, (A.z + B.z) / 2, { n: 10, col: ['#ffe27a', '#ffb02e', '#ff5a2a', '#ffffff'], vel: 2.6, arriba: 2.2, tam: .09, vida: .4 }); onda(B.x, B.z, 1.2, '#ffffff', .3);
          if (tv - tSon > .06) { tSon = tv; son.ruido(.12, 1200, 4200, .08, 1.2); son.tono(660, 1320, .1, 'triangle', .07); son.ruido(.22, 6500, 3500, .04, 2, .06); }
          if (B.hum) ui.aviso('¡Te lo pasaron!', '#e2341d', 900); else if (A.hum) ui.aviso('¡Pásalo!', A.j.col, 600);
          marcador();
        },
        arranca(p) { const o = PV[p.i]; o.vs -= 3; son.ruido(.18, 600, 2800, p.hum ? .1 : .05, .8); ch.emite(p.x, .25, p.z, { n: 7, col: ['#ffffff', p.j.col], vel: 2.2, arriba: 1.3, tam: .15, vida: .36, g: 4 }); onda(p.x, p.z, 1.2, p.j.col, .3); },
        revienta(p, acaba) {
          const o = PV[p.i], x = p.x, z = p.z, y = PISO + o.alto + .25;
          kPum = 1; pumX = x; pumZ = z; if (acaba) azRem = libreDe(ganador, bo3 ? p : null); sac = Math.max(sac, 1.25); luzF = 1; vuelaC = 0;
          ch.emite(x, y, z, { n: 44, col: ['#ff3b1f', '#ff8a1f', '#ffd23f', '#fff3b0'], vel: 7, arriba: 5.5, tam: .22, vida: .7 });
          ch.emite(x, y, z, { n: 26, col: ['#ece6e0', '#d3cbc4', '#b8afa8', '#9d948e'], vel: 2.4, arriba: 2.4, tam: .3, vida: 1.6, g: -1.4 });
          ch.emite(x, y, z, { n: 18, col: ['#d8231a', '#b81810', '#e63b22', '#2f9a3c'], vel: 6, arriba: 7, tam: .15, vida: 1.1, g: 14 });
          ch.emite(x, y, z, { n: 16, col: ['#fff1c9', '#ffe08a'], vel: 3.5, arriba: 4, tam: .1, vida: 1.6, g: 6, plano: true });
          onda(x, z, 5.2, '#ffb23a', .6); onda(x, z, 3, '#ffffff', .4); const q = tiznes[it]; it = (it + 1) % tiznes.length; q.v = 1; q.x = x; q.z = z; q.w = Math.random() * 9;
          son.ruido(.75, 1800, 80, .34, .7); son.tono(140, 36, .65, 'sine', .32); son.ruido(.25, 5200, 1500, .13, 1.2, .04);
          for (let i = 0; i < 6; i++) son.ruido(.05, 2600 + Math.random() * 3000, 1400, .06, 3, .12 + i * .07);
          son.tono(380, 1500, .5, 'sine', .07, .35); if (!acaba && bo3) son.tono(1500, 320, .55, 'sine', .06, .9);
          enchila(o); o.fuego = 1.3; o.orejas = bo3 && !acaba ? 3.2 : 9;
          const lado = x === 0 ? (Math.random() < .5 ? -1 : 1) : Math.sign(x);
          if (bo3 && !acaba) o.vuelo = { t: 0, x, y: 0, z, vx: 0, vy: 9.5, vz: 0, g: 15, spin: 11, vuelta: true, h: 0 };
          else o.vuelo = { t: 0, x, y: 0, z, vx: (lado * 15.8 - x) / 1.75, vy: 8.6, vz: -rnd(.6, 1.8), g: 11, spin: lado * 9, vuelta: false, h: 0, T: 1.75 };
          for (const q2 of PAL) espanta(q2, x, z);
          for (const d of perros) d.vy = 4 + Math.random();
          for (const o2 of PV) if (o2 !== o) { o2.s = -.25; o2.vs = 0; }
          if (conDom) {
            if (pumE) pumE.remove(); const s = MINI.aPantalla(x, y + .4, z, cam, W, Hh); pumE = MINI.el('div', 'ch-pum', '¡PUM!', X.dom);
            pumE.style.left = clamp(s[0], W * .18, W * .82) + 'px'; pumE.style.top = clamp(s[1], Hh * .28, Hh * .7) + 'px';
            const f = fichas[p.i]; if (f) { if (!bo3) { f.c.classList.add('ch-out'); f.lug.textContent = (vivos + 1) + '.º'; } f.c.classList.remove('ch-sale'); void f.c.offsetWidth; f.c.classList.add('ch-sale'); }
          }
          ui.aviso('¡' + p.j.n + ' se enchiló!', p.j.col, 1700);
          dijo = !acaba; marcador();
        },
        cierra() {
          ch.cierra(); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose()); esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc);
          if (conDom) { [hud, cartelE, pumE].forEach(e => e && e.remove()); X.dom.classList.remove('ch-raiz'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) {
        const regla = bo3 ? 'Pásale el chile a tu rival tocándolo antes de que reviente, al mejor de tres rondas.' : 'Pásale el chile a alguien tocándolo antes de que reviente: ¡gana el último que no se enchile!';
        X.ui.intro({ titulo: 'Chile Caliente', regla, accion: 'arrancón', pista: 'Quien trae el chile corre un poquito más rápido, y quien te lo pasa no lo puede recibir de vuelta enseguida. Usa el kiosco y los macetones para escapar.', espera: 3600 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; ronda0(); });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (rg) {
          const ley = MINI.el('div', 'ch-ley'); rg.after(ley);
          [['chile', 'El chile', 'tócale a alguien para pasárselo'], ['pum', '¡Revienta!', 'cuando menos lo esperas'], ['arr', 'Arrancón', 'para alcanzar o escapar'], ['corona', 'Gana', bo3 ? 'quien gane 2 de 3 rondas' : 'el último sin enchilarse']]
            .forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
      }
    }
    if (fase === 'juego') ronda0();   // la demostración y la simulación empiezan ya

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, OB, NIV, est, get fase() { return fase; }, get sub() { return sub; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; },
        get dueno() { return dueno; }, get ronda() { return ronda; }, get mecha() { return mecha; }, get tm() { return tm; }, get calor() { return calor(); },
        get pausa() { return pausa; }, set pausa(v) { pausa = !!v; }, get V() { return V; },
        boom() { if (sub === 'vivo') tm = mecha; }, falta(s) { if (sub === 'vivo') { tm = Math.max(0, mecha - s); tTiembla = Math.min(tTiembla, mecha - .2); } }, dale(i) { if (sub === 'vivo' && P[i] && P[i].vivo) dueno = i; }
      }
    };
  }
})();
