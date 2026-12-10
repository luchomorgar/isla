'use strict';
/* Minijuego "Carrera de Trufis".
   Un barrio de valle como los de Cochabamba, de calles empedradas: seis manzanas de casas de colores con techos de teja, una plaza con jacarandas, el
   mercado, la escuela y la laguna; desde su cerro mira el Cristo. Cada quien maneja un trufi (el minibús blanco, con la franja del color de su jugador
   y letrero amarillo) asomado por la escotilla del techo.
   En las cuatro paradas espera gente, y cada pasajero va vestido del color de la parada a la que quiere ir. Frenas dentro de una
   parada y primero se bajan los que iban ahí (cada uno paga su pasaje: una moneda que vuela al trufi) y después suben los que
   esperan (caben 4; su bulto va al techo, del color de su parada).
   Manejo: la palanca (o el dedo) dice hacia dónde quieres ir; el trufi sigue la calle solo y dobla en la próxima esquina que vaya
   para allá (en diagonal, sube en escalera). Soltar = frenar (cerca de una parada se arrima solo hasta el centro). El botón da un
   acelerón con bocina; si chocas a alguien con él, lo dejas dando vueltas.
   Estorban los baches (saltas y frenas), los perros que cruzan (frenas en seco; el perro siempre se salva de un brinco), el carrito
   del heladero que da vueltas a la plaza y los otros trufis (los choques rebotan).
   Dura 60 s. A media partida sale la escuela (se llena su parada) y los últimos 15 s son la hora pico: pasaje doble y mucha gente.
   Gana quien junte más monedas; si empatan, quien llegó primero a esa cantidad.
   Cámara: todo el barrio a la vista, desde arriba y un poco de frente (la palanca apunta igual que la pantalla). */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  /* ---------- el barrio: calles verticales (x), horizontales (z) y su ancho ---------- */
  const XS = [-19.5, -6.5, 6.5, 19.5], ZS = [-11, 0, 11], NX = 4, NZ = 3, AN = 5.2, MA = AN / 2;
  const XA = XS[0] - MA, XB = XS[NX - 1] + MA, ZA = ZS[0] - MA, ZB = ZS[NZ - 1] + MA;
  /* ---------- el trufi ----------
     RT, DT: radio de cada uno de sus dos círculos de choque y distancia del centro a cada uno · LMAX: hasta dónde se arrima a un lado
     VMAX, VTUR: velocidad normal y con acelerón · ACEL, FRENO: qué tan rápido la gana y la pierde · GIRO, GIRO0: giro (rad/s) andando y casi quieto */
  const RT = .75, DT = .9, LMAX = MA - .95;
  const VMAX = 8.4, VTUR = 12.8, ACEL = 14, FRENO = 21, GIRO = 4.8, GIRO0 = 2.4, TUR_T = .75, TUR_CD = 3;
  const VPARA = 1.5, CAP = 4, TRANS = .2, ZL = 2.7;           // por debajo de VPARA suben y bajan · asientos · segundos por pasajero · media parada
  const DUR = 60, PICO = 15, PASO = 1 / 120;
  const INT = [0, 0, 2.15, 1.65, 1.3];                        // cada cuánto llega un pasajero nuevo, según cuántos juegan
  const QMAX = 5, QPICO = 7;                                  // cuántos caben esperando en una parada (en la hora pico, más)
  const PAR = [
    { n: 'Plaza', c: '#a45ee6', ic: 'flor', x: 0, z: ZS[0], eje: 0, lado: -1 },
    { n: 'Mercado', c: '#ee4545', ic: 'fruta', x: 0, z: ZS[2], eje: 0, lado: -1 },
    { n: 'Escuela', c: '#ffbf1a', ic: 'lapiz', x: XS[0], z: (ZS[0] + ZS[1]) / 2, eje: 1, lado: 1 },
    { n: 'Laguna', c: '#15b0d6', ic: 'ola', x: XS[NX - 1], z: (ZS[1] + ZS[2]) / 2, eje: 1, lado: -1 }
  ], NP = PAR.length;
  // Máquinas: fácil, normal y difícil.
  //   react = cada cuánto deciden · ruido = qué tan mal comparan las paradas · margen = qué tan mal calculan dónde soltar para frenar
  //   ojo = cuántos baches, perros y estorbos ven · vista = hasta dónde miran · turbo = ganas de dar acelerones · mira = toman en cuenta a los rivales
  //   terco = se quedan con su plan · despiste = a veces van a cualquier parada · carril = qué tanto van por su derecha · fin = no suben a quien no alcanzan a llevar
  const NIV = [
    { react: .5, ruido: .9, margen: 2.6, ojo: .3, vista: 5, turbo: .04, mira: 0, terco: .2, despiste: .14, carril: .4, fin: 0, duda: .14 },
    { react: .3, ruido: .45, margen: 1.2, ojo: .68, vista: 8, turbo: .3, mira: .5, terco: .12, despiste: .04, carril: .9, fin: 1, duda: .03 },
    { react: .18, ruido: .16, margen: .45, ojo: .93, vista: 11, turbo: .75, mira: 1, terco: .06, despiste: 0, carril: 1, fin: 1, duda: 0 }
  ];
  // una persona que juega bien (solo para las pruebas de equilibrio)
  const BUENO = { react: .14, ruido: .08, margen: .3, ojo: 1, vista: 12, turbo: 1, mira: 1, terco: .06, despiste: 0, carril: 1, fin: 1, duda: 0 };

  /* ---------- las calles como red: esquinas (nodos) y tramos ---------- */
  const NN = NX * NZ, nx = k => XS[k % NX], nz = k => ZS[(k / NX) | 0];
  const VEC = [], D = new Float32Array(NN * NN).fill(1e9);
  for (let k = 0; k < NN; k++) { const i = k % NX, j = (k / NX) | 0, l = []; if (i > 0) l.push(k - 1); if (i < NX - 1) l.push(k + 1); if (j > 0) l.push(k - NX); if (j < NZ - 1) l.push(k + NX); VEC.push(l); }
  for (let k = 0; k < NN; k++) { D[k * NN + k] = 0; for (const k2 of VEC[k]) D[k * NN + k2] = Math.hypot(nx(k) - nx(k2), nz(k) - nz(k2)); }
  for (let m = 0; m < NN; m++) for (let a = 0; a < NN; a++) for (let b = 0; b < NN; b++) { const v = D[a * NN + m] + D[m * NN + b]; if (v < D[a * NN + b]) D[a * NN + b] = v; }
  const cerca = (l, v) => { let k = 0; for (let i = 1; i < l.length; i++) if (Math.abs(l[i] - v) < Math.abs(l[k] - v)) k = i; return k; };
  // cada parada está en un tramo: entre las esquinas a y b, a ta y tb metros de cada una
  PAR.forEach(s => {
    if (s.eje === 0) { const i = XS.findIndex((x, k) => k < NX - 1 && s.x > x && s.x < XS[k + 1]), j = ZS.indexOf(s.z); s.a = i + j * NX; s.b = s.a + 1; s.ta = s.x - XS[i]; s.tb = XS[i + 1] - s.x; }
    else { const i = XS.indexOf(s.x), j = ZS.findIndex((z, k) => k < NZ - 1 && s.z > z && s.z < ZS[k + 1]); s.a = i + j * NX; s.b = s.a + NX; s.ta = s.z - ZS[j]; s.tb = ZS[j + 1] - s.z; }
  });
  const enZona = (s, x, z) => s.eje === 0 ? Math.abs(z - s.z) < MA && Math.abs(x - s.x) < ZL : Math.abs(x - s.x) < MA && Math.abs(z - s.z) < ZL;
  // ¿dónde está un punto? en una esquina (n) o en un tramo (a, b) a ta y tb de sus puntas
  const U = { n: -1, a: 0, b: 0, ta: 0, tb: 0 };
  function ubica(x, z) {
    const i = cerca(XS, x), j = cerca(ZS, z), di = Math.abs(x - XS[i]), dj = Math.abs(z - ZS[j]);
    if (di <= MA && dj <= MA) { U.n = i + j * NX; return U; }
    U.n = -1;
    if (dj <= di) { const i0 = clamp(x < XS[i] ? i - 1 : i, 0, NX - 2); U.a = i0 + j * NX; U.b = U.a + 1; U.ta = x - XS[i0]; U.tb = XS[i0 + 1] - x; }
    else { const j0 = clamp(z < ZS[j] ? j - 1 : j, 0, NZ - 2); U.a = i + j0 * NX; U.b = U.a + NX; U.ta = z - ZS[j0]; U.tb = ZS[j0 + 1] - z; }
    return U;
  }
  // La calle por dentro: varios rectángulos; mete(x, z, r) deja en Q el punto más cercano donde cabe un círculo de radio r.
  const RECT = []; for (const z of ZS) RECT.push([XA, XB, z - MA, z + MA]); for (const x of XS) RECT.push([x - MA, x + MA, ZA, ZB]);
  const Q = { x: 0, z: 0 };
  function mete(x, z, r) {
    let bd = 1e9;
    for (const R of RECT) { const cx = clamp(x, R[0] + r, R[1] - r), cz = clamp(z, R[2] + r, R[3] - r), d = (cx - x) * (cx - x) + (cz - z) * (cz - z); if (d < bd) { bd = d; Q.x = cx; Q.z = cz; if (d === 0) break; } }
    return bd;
  }
  const CARD = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  /* ---------- dibujitos: los íconos de las paradas (en SVG para la tarjeta y en lienzo para el mundo) ---------- */
  const ICP = {
    fruta: ['M32 21c-5-5-18-4-18 11 0 11 8 18 13 18 3 0 3-1.6 5-1.6s2 1.6 5 1.6c5 0 13-7 13-18 0-15-13-16-18-11z', 'M32 21c0-5 3-8 9-10-1 5-4 8-9 10z'],
    lapiz: ['M15 49l3-10 22-22 7 7-22 22z', 'M42 15l4-4c1.5-1.5 3.5-1.5 5 0l2 2c1.5 1.5 1.5 3.5 0 5l-4 4z'],
    ola: [], flor: []
  };
  function pintaIcono(c, ic, x, y, s) {
    c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 64, s / 64); c.fillStyle = '#ffffff'; c.strokeStyle = '#ffffff'; c.lineCap = c.lineJoin = 'round';
    if (ic === 'flor') { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU - PI / 2; c.beginPath(); c.arc(32 + Math.cos(a) * 11, 32 + Math.sin(a) * 11, 9.5, 0, TAU); c.fill(); } c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(32, 32, 7, 0, TAU); c.fill(); }
    else if (ic === 'ola') { c.lineWidth = 6.5; for (const yy of [24, 38]) { c.beginPath(); c.moveTo(11, yy); c.bezierCurveTo(16, yy - 7, 21, yy - 7, 26.5, yy); c.bezierCurveTo(32, yy + 7, 37, yy + 7, 42.5, yy); c.bezierCurveTo(48, yy - 7, 52, yy - 6, 54, yy - 2); c.stroke(); } }
    else for (const d of ICP[ic]) c.fill(new Path2D(d));
    c.restore();
  }
  function svgIcono(s) {
    let b = `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="${s.c}" stroke="#ffffff" stroke-width="3"/>`;
    if (s.ic === 'flor') { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU - PI / 2; b += `<circle cx="${(32 + Math.cos(a) * 11).toFixed(1)}" cy="${(32 + Math.sin(a) * 11).toFixed(1)}" r="9.5" fill="#fff"/>`; } b += '<circle cx="32" cy="32" r="7" fill="#ffd23f"/>'; }
    else if (s.ic === 'ola') b += '<path d="M11 24c5-7 10-7 15.5 0s10.5 7 16 0 9.5-6 11.5-2M11 38c5-7 10-7 15.5 0s10.5 7 16 0 9.5-6 11.5-2" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/>';
    else for (const d of ICP[s.ic]) b += `<path d="${d}" fill="#fff"/>`;
    return b + '</svg>';
  }
  const SVG = {
    moneda: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#ffc93d" stroke="#b77700" stroke-width="3"/><circle cx="20" cy="20" r="9.5" fill="none" stroke="#fff3b0" stroke-width="2.6"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 9.3v4.2l2.8 1.8M9.4 2.6h5.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    corona: '<svg viewBox="0 0 26 20"><path d="M3 17L1.6 5.5l6.4 4.6L13 2l5 8.1 6.4-4.6L23 17z" fill="#ffc93d" stroke="#b77700" stroke-width="2" stroke-linejoin="round"/></svg>',
    bache: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="36" rx="27" ry="17" fill="#8d93a6"/><path d="M12 36c2-8 10-12 20-12s18 4 20 11c-1 8-10 12-20 12S13 44 12 36z" fill="#4a4f5c"/><path d="M18 36c3-5 9-7 14-7s11 2 14 6c-2 5-8 7-14 7s-12-2-14-6z" fill="#2b2e37"/><path d="M50 30l7-5M14 44l-6 4M30 24l-2-6" stroke="#4a4f5c" stroke-width="3" stroke-linecap="round"/></svg>',
    perro: '<svg viewBox="0 0 64 64"><path d="M14 30c0-5 4-8 10-8h16c4 0 7-3 9-6l4 2c-1 4-2 7-5 9v14h-5V32H23v9h-5V31z" fill="#c98a4b"/><circle cx="47" cy="19" r="9" fill="#c98a4b"/><path d="M52 16c4 0 7 2 7 5s-3 4-7 4z" fill="#a86a33"/><path d="M41 13c-2 4-1 9 2 11" fill="none" stroke="#7a4a22" stroke-width="5" stroke-linecap="round"/><circle cx="48.5" cy="18" r="1.8" fill="#2a1a10"/><path d="M14 30c-4-2-6-6-5-10" fill="none" stroke="#c98a4b" stroke-width="4" stroke-linecap="round"/><path d="M18 40v8M23 40v8M38 40v8M43 40v8" stroke="#a86a33" stroke-width="5" stroke-linecap="round"/></svg>',
    carrito: '<svg viewBox="0 0 64 64"><path d="M10 24C12 12 52 12 54 24z" fill="#ff7aa8"/><path d="M22 24c1-7 5-11 10-11s9 4 10 11z" fill="#ffe27a"/><path d="M32 24v10" stroke="#6b7a8c" stroke-width="3"/><rect x="13" y="33" width="34" height="17" rx="5" fill="#fffaf0" stroke="#e7d8c6" stroke-width="2"/><rect x="13" y="38" width="34" height="5" fill="#7fd3e8"/><circle cx="21" cy="53" r="5" fill="#3a3d45"/><circle cx="40" cy="53" r="5" fill="#3a3d45"/><path d="M47 36l9-6" stroke="#6b7a8c" stroke-width="3.5" stroke-linecap="round"/></svg>'
  };
  const CSS = `
.tf-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); width: max-content; display: flex; align-items: center; gap: 9px; animation: tf-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.tf-lado { display: flex; gap: 9px; }
.tf-eqs .tf-lado { align-items: center; padding: 5px; border-radius: 24px; background: rgba(47, 125, 225, .16); box-shadow: inset 0 0 0 2.5px #2f7de1; }
.tf-eqs .tf-lado.tf-eq1 { background: rgba(229, 72, 77, .16); box-shadow: inset 0 0 0 2.5px #e5484d; }
.tf-tot { display: flex; align-items: center; gap: 4px; padding: 6px 12px 7px 9px; border-radius: 99px; background: #2f7de1; color: #fff; font: 600 28px/1 Fredoka, Nunito, sans-serif; font-variant-numeric: tabular-nums; box-shadow: 0 3px 0 rgba(20, 50, 110, .35); transition: transform .25s cubic-bezier(.2, 1.7, .4, 1); }
.tf-eq1 .tf-tot { background: #e5484d; box-shadow: 0 3px 0 rgba(120, 20, 25, .35); }
.tf-tot svg { display: block; width: 24px; height: 24px; }
.tf-gana .tf-tot { transform: scale(1.1); }
.tf-j { position: relative; display: grid; grid-template-columns: auto auto auto; align-items: center; column-gap: 7px; row-gap: 2px; background: var(--pan); border-radius: 18px; padding: 5px 13px 10px 9px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(110, 60, 30, .18); transition: background .25s, box-shadow .25s; }
.tf-j > b { font-size: 16px; white-space: nowrap; max-width: 92px; overflow: hidden; text-overflow: ellipsis; }
.tf-pto { display: block; width: 17px; height: 17px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.tf-mon { display: flex; align-items: center; gap: 4px; margin-left: 3px; }
.tf-mon svg { display: block; width: 22px; height: 22px; }
.tf-num { font: 600 26px/1 Fredoka, Nunito, sans-serif; min-width: 1.2em; text-align: right; font-variant-numeric: tabular-nums; }
.tf-asi { grid-column: 1 / -1; display: flex; gap: 4px; justify-content: center; }
.tf-asi i { display: block; width: 15px; height: 9px; border-radius: 4px; background: #eadbcd; transition: background .15s, transform .25s cubic-bezier(.2, 1.7, .4, 1); }
.tf-asi i.tf-on { background: var(--d); transform: scale(1.15); box-shadow: 0 0 0 1.5px #fff, 0 1px 3px rgba(0, 0, 0, .25); }
.tf-cd { position: absolute; left: 16px; right: 16px; bottom: 4px; height: 3px; border-radius: 3px; background: #eadbcd; overflow: hidden; }
.tf-cd i { display: block; height: 100%; background: var(--c); transform-origin: left; }
.tf-cor { position: absolute; left: 2px; top: -13px; width: 26px; height: 20px; transform: rotate(-16deg) scale(0); transition: transform .28s cubic-bezier(.2, 1.7, .4, 1); }
.tf-cor svg { display: block; width: 100%; height: 100%; filter: drop-shadow(0 2px 0 rgba(120, 70, 0, .35)); }
.tf-j.tf-lider { background: #fff3c9; box-shadow: 0 3px 0 #f0d98a, 0 8px 18px rgba(110, 60, 30, .18); }
.tf-j.tf-lider .tf-cor { transform: rotate(-16deg) scale(1); }
.tf-j.tf-mas .tf-num { animation: tf-mas .32s cubic-bezier(.2, 1.6, .4, 1); }
.tf-reloj { display: flex; align-items: center; justify-content: center; gap: 6px; min-width: 96px; background: #43342c; color: #fff; border-radius: 99px; padding: 7px 18px 9px 13px; box-shadow: 0 3px 0 #1f1713, 0 8px 18px rgba(60, 30, 10, .25); font: 600 30px/1 Fredoka, Nunito, sans-serif; font-variant-numeric: tabular-nums; }
.tf-reloj svg { display: block; width: 24px; height: 24px; }
.tf-reloj.tf-pico { background: linear-gradient(#ff9a4a, #f0612e); box-shadow: 0 3px 0 #b8401a, 0 8px 22px rgba(240, 97, 46, .5); animation: tf-late .5s ease-in-out infinite; }
.tf-reloj.tf-ult { background: linear-gradient(#ff7a5c, #e2412f); box-shadow: 0 3px 0 #a02416, 0 8px 22px rgba(226, 65, 47, .5); animation-duration: .34s; }
.tf-brillo { position: absolute; inset: 0; box-shadow: inset 0 0 120px 30px rgba(255, 140, 50, .42); opacity: 0; transition: opacity 1.2s; }
.tf-brillo.tf-on { opacity: 1; animation: tf-brilla 1s ease-in-out infinite alternate; }
.tf-cartel { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); display: grid; justify-items: center; gap: 6px; white-space: nowrap; animation: tf-cartel 2.3s cubic-bezier(.2, 1.4, .4, 1) both; }
.tf-cartel b { font: 600 min(clamp(48px, 13vh, 116px), 13vw)/1 Fredoka, Nunito, sans-serif; color: #ffd23f; -webkit-text-stroke: 10px #43342c; paint-order: stroke fill; text-shadow: 0 9px 0 rgba(67, 52, 44, .3); }
@media (max-aspect-ratio: 3/4) { .tf-cartel { white-space: normal; width: 94vw; text-align: center; text-wrap: balance; } }
.tf-cartel span { font: 600 clamp(20px, 4.4vh, 34px)/1 Fredoka, Nunito, sans-serif; color: #fff; background: #43342c; border-radius: 99px; padding: 7px 20px 9px; }
.tf-cartel.tf-blanco b { color: #fff; }
.tf-cartel.tf-esc b { color: #ffbf1a; }
.tf-ley { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin: 0 auto 8px; max-width: 640px; }
.tf-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 15px; padding: 7px 4px 7px; box-shadow: 0 3px 0 var(--borde); }
.tf-ley svg { display: block; width: 38px; height: 38px; }
.tf-ley b { font-size: 15px; line-height: 1.15; }
.tf-ley span { font-size: 12px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.tf-ley2 { display: flex; justify-content: center; gap: 14px; margin: 0 auto 12px; font-size: 13.5px; color: var(--dim); flex-wrap: wrap; }
.tf-ley2 > span { display: flex; align-items: center; gap: 5px; }
.tf-ley2 svg { width: 28px; height: 28px; }
.tf-raiz .mn-aviso { top: max(84px, calc(env(safe-area-inset-top, 0px) + 74px)); }
.tf-raiz.tf-podio .mn-emb, .tf-raiz.tf-podio .mn-palo { opacity: 0 !important; pointer-events: none !important; }
@keyframes tf-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes tf-mas { 0% { transform: scale(1); } 40% { transform: scale(1.4); color: #c98300; } 100% { transform: scale(1); } }
@keyframes tf-late { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
@keyframes tf-brilla { from { box-shadow: inset 0 0 100px 20px rgba(255, 140, 50, .32); } to { box-shadow: inset 0 0 140px 40px rgba(255, 150, 60, .5); } }
@keyframes tf-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); } 14% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 24% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 80% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -62%) scale(.92); } }
@media (max-width: 900px) { .tf-j > b { display: none; } .tf-j { padding-right: 11px; } .tf-hud, .tf-lado { gap: 6px; } }
@media (max-height: 520px) { .tf-hud { top: max(5px, env(safe-area-inset-top, 0px)); } .tf-j { padding: 3px 10px 8px 7px; border-radius: 14px; } .tf-num { font-size: 21px; } .tf-mon svg { width: 18px; height: 18px; } .tf-pto { width: 13px; height: 13px; } .tf-asi i { width: 12px; height: 7px; } .tf-cd { left: 12px; right: 12px; bottom: 3px; } .tf-reloj { font-size: 23px; min-width: 78px; padding: 5px 13px 7px 10px; } .tf-reloj svg { width: 19px; height: 19px; } .tf-ley { gap: 5px; margin-bottom: 5px; max-width: none; } .tf-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 6px; padding: 3px 7px; border-radius: 11px; text-align: left; } .tf-ley svg { width: 26px; height: 26px; grid-row: 1 / 3; } .tf-ley b { font-size: 13px; } .tf-ley span { font-size: 11px; } .tf-ley2 { margin-bottom: 5px; font-size: 12px; gap: 10px; } .tf-ley2 svg { width: 22px; height: 22px; } .tf-raiz .mn-aviso { top: 58px; } .tf-cartel b { -webkit-text-stroke: 8px #43342c; } }
@media (max-aspect-ratio: 5/4) { .tf-hud { flex-wrap: wrap; justify-content: center; width: calc(100% - 16px); row-gap: 7px; } .tf-reloj { order: -1; margin: 0 30%; } .tf-lado { flex: 1 1 40%; justify-content: center; } .tf-lado:first-child { order: 1; justify-content: flex-end; } .tf-lado:last-child { order: 2; justify-content: flex-start; } .tf-ley { grid-template-columns: repeat(2, 1fr); } .tf-raiz .mn-aviso { top: 128px; } }
@media (max-aspect-ratio: 5/4) and (max-width: 480px) { .tf-lado { flex: 0 0 auto; } .tf-hud, .tf-lado { gap: 5px; } .tf-j { padding: 4px 8px 8px 6px; column-gap: 3px; border-radius: 14px; } .tf-pto { width: 12px; height: 12px; } .tf-mon { margin-left: 1px; gap: 2px; } .tf-mon svg { width: 16px; height: 16px; } .tf-num { font-size: 20px; } .tf-asi { gap: 3px; } .tf-asi i { width: 12px; height: 7px; } .tf-cd { left: 10px; right: 10px; bottom: 3px; } .tf-cor { left: -4px; top: -12px; width: 23px; height: 18px; } .tf-reloj { font-size: 24px; min-width: 80px; padding: 5px 13px 7px 10px; } .tf-reloj svg { width: 20px; height: 20px; } }
@media (prefers-reduced-motion: reduce) { .tf-hud, .tf-reloj.tf-pico, .tf-brillo.tf-on, .tf-cartel { animation: none; } }
`;
  let hoja = null, usos = 0;   // la hoja de estilos es una sola aunque se abra el juego varias veces

  MINI.registra({ id: 'trufis', n: 'Carrera de Trufis', d: 'Maneja tu trufi por el barrio: recoge pasajeros y déjalos en la parada de su color. Gana quien cobre más pasajes.', formatos: ['libre', '2v2'], crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, nk = clamp(n, 2, 4);
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(30, 16 / 9, .5, 900);
    let azCam = 0;   // hacia dónde mira la cámara (en celular parado, de costado): la palanca se gira igual
    const ra = (a, b) => a + (b - a) * Math.random(), azar = l => l[Math.floor(Math.random() * l.length)];
    const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.7;

    /* ---------- jugadores: cuatro puestos de salida en las calles de en medio, repartidos al azar ---------- */
    // [x, z, mira hacia abajo de la pantalla (+1) o hacia arriba (-1)]; van por su derecha
    const SAL = [[XS[1], -5.5, -1], [XS[2], 5.5, 1], [XS[2], -5.5, -1], [XS[1], 5.5, 1]];
    const turno = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)), a = turno[i]; turno[i] = turno[k]; turno[k] = a; }
    if (X.formato === '2v2' && n === 4 && X.equipo) { const pr0 = Math.random() < .5 ? [[0, 1], [2, 3]] : [[2, 3], [0, 1]], k = [0, 0]; if (Math.random() < .5) pr0.forEach(q => q.reverse()); jug.forEach((j, i) => { const e = X.equipo[i]; turno[i] = pr0[e][k[e]++]; }); }
    const P = jug.map((j, i) => {
      const s = SAL[turno[i]], ez = s[2];
      return {
        j, i, x: s[0] - ez * 1.15, z: s[1], h: ez > 0 ? 0 : PI, v: 0, ex: 0, ez, kx: 0, kz: 0, turbo: 0, cd: 0, giro: 0, gv: 0, atur: 0, bache: 0, tChoq: -9,
        par: -1, parado: false, lleno: false, tT: .14, as: [null, null, null, null], nAs: 0, mon: 0, ent: 0, tMon: 0, des: Math.random(),
        hum: j.humano, per: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), bueno: false, ctl: { x: 0, z: 0, lat: null, turbo: false },
        ia: { t: Math.random() * .3, obj: -1, err: 0, lado: 0, tLado: -9, freno: -9, tDuda: -9, quieto: 0, tF: -9, fx: 0, fz: 0 },
        e: { choq: 0, bache: 0, perro: 0, carro: 0, tur: 0, pared: 0, giros: 0 }     // cuentas para las pruebas
      };
    });
    const PER = P.filter(p => p.per);
    /* ---------- 2 contra 2: los pasajes de los dos se suman; los compañeros no se tumban con el acelerón y no se pelean la misma parada ---------- */
    const EQ = X.formato === '2v2' && n === 4 && X.equipo ? X.equipo.slice() : null, mate = (a, b) => EQ !== null && a !== b && EQ[a] === EQ[b];
    const monEq = e => { let s = 0; for (const p of P) if (EQ[p.i] === e) s += p.mon; return s; };
    const PQ = PAR.map(() => []);                               // quién espera en cada parada (en orden de llegada)
    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, pausa = false;
    let pico = false, cole = false, tNace = .6, tPerro = ra(4.5, 6.5), nid = 0;
    const T_COLE = ra(24, 28), fin = new Promise(r => { finOk = r; });

    /* ---------- pasajeros ---------- */
    // tipo: 0 cholita (pollera y sombrero), 1 señor, 2 joven con mochila, 3 escolar
    const tipoAzar = () => { const r = Math.random(); return r < .3 ? 0 : r < .55 ? 1 : r < .8 ? 2 : 3; };
    function nace(s, tipo, deCole) {
      let d = Math.floor(Math.random() * (NP - 1)); if (d >= s) d++;
      const q = { id: nid++, dest: d, de: s, tipo: tipo == null ? tipoAzar() : tipo, piel: Math.floor(Math.random() * 4), pelo: Math.floor(Math.random() * 4), cole: !!deCole };
      PQ[s].push(q); if (V) V.nace(q, s);
    }
    for (let s = 0; s < NP; s++) for (let k = 0; k < 2; k++) nace(s);

    /* ---------- baches: cinco, al azar en cada partida, en un carril ---------- */
    const BACHES = [];
    for (let it = 0; BACHES.length < 5 && it < 400; it++) {
      let x, z, eje;
      if (Math.random() < .58) { const j = Math.floor(Math.random() * NZ), i = Math.floor(Math.random() * (NX - 1)); x = ra(XS[i] + MA + 1.6, XS[i + 1] - MA - 1.6); z = ZS[j] + (Math.random() < .5 ? -1 : 1) * ra(.95, 1.3); eje = 0; }
      else { const i = Math.floor(Math.random() * NX), j = Math.floor(Math.random() * (NZ - 1)); z = ra(ZS[j] + MA + 1.4, ZS[j + 1] - MA - 1.4); x = XS[i] + (Math.random() < .5 ? -1 : 1) * ra(.95, 1.3); eje = 1; }
      if (PAR.some(s => Math.abs(s.x - x) < ZL + 2.6 && Math.abs(s.z - z) < ZL + 2.6)) continue;
      if (SAL.some(s => Math.abs(s[0] - x) < 3 && Math.abs(s[1] - z) < 4.5)) continue;
      if (BACHES.some(b => Math.hypot(b.x - x, b.z - z) < 8)) continue;
      BACHES.push({ x, z, eje, visto: [], k: BACHES.length });
    }

    /* ---------- perros que cruzan la calle ---------- */
    // est: 0 no está · 1 espera en la orilla (avisa) · 2 cruza · 3 se va por la vereda · 4 brinca del susto
    const PERROS = [0, 1].map(k => ({ k, est: 0, t: 0, x: 0, z: 0, dx: 0, dz: 0, cx: 0, cz: 0, eje: 0, sx: 0, sz: 0, x0: 0, z0: 0, x1: 0, z1: 0, visto: [] }));
    function soltaPerro() {
      const d = PERROS.find(q => q.est === 0); if (!d) return;
      for (let it = 0; it < 30; it++) {
        const hz = Math.random() < .58; let x, z;
        if (hz) { const j = Math.floor(Math.random() * NZ), i = Math.floor(Math.random() * (NX - 1)); x = ra(XS[i] + MA + 1.8, XS[i + 1] - MA - 1.8); z = ZS[j]; }
        else { const i = Math.floor(Math.random() * NX), j = Math.floor(Math.random() * (NZ - 1)); z = ra(ZS[j] + MA + 1.6, ZS[j + 1] - MA - 1.6); x = XS[i]; }
        if (PAR.some(s => Math.abs(s.x - x) < ZL + 2 && Math.abs(s.z - z) < ZL + 2)) continue;
        if (P.some(p => Math.hypot(p.x - x, p.z - z) < 3.5)) continue;      // no aparece encima de nadie
        if (PERROS.some(o => o !== d && o.est && Math.hypot(o.cx - x, o.cz - z) < 8)) continue;
        const lado = Math.random() < .5 ? -1 : 1;
        d.cx = x; d.cz = z; d.eje = hz ? 0 : 1;
        if (hz) { d.x = x; d.z = z + lado * (MA + .55); d.dx = 0; d.dz = -lado; } else { d.x = x + lado * (MA + .55); d.z = z; d.dx = -lado; d.dz = 0; }
        d.est = 1; d.t = 0; d.visto.length = 0; if (V) V.perro(d, 'sale'); return;
      }
    }
    function perros(h) {
      for (const d of PERROS) {
        if (!d.est) continue; d.t += h;
        if (d.est === 1) { if (d.t > .95) { d.est = 2; d.t = 0; } }
        else if (d.est === 2) {
          d.x += d.dx * 2.5 * h; d.z += d.dz * 2.5 * h;
          const o = d.eje === 0 ? (d.z - d.cz) * d.dz : (d.x - d.cx) * d.dx;
          if (o > MA + .55) { d.est = 3; d.t = 0; d.sx = Math.random() < .5 ? -1 : 1; }
        } else if (d.est === 4) {
          const u = Math.min(1, d.t / .5); d.x = d.x0 + (d.x1 - d.x0) * u; d.z = d.z0 + (d.z1 - d.z0) * u;
          if (u >= 1) { d.est = 3; d.t = 0; d.sx = Math.random() < .5 ? -1 : 1; }
        } else if (d.est === 3) {
          // se va por la vereda, a lo largo de la calle, y se mete a una casa
          if (d.eje === 0) d.x += d.sx * 2 * h; else d.z += d.sx * 2 * h;
          if (d.t > 1.7) d.est = 0;
        }
      }
    }
    function susto(p, d) {
      // brinca hacia la orilla más cercana en su sentido de cruce (si ya pasó la mitad, sigue; si no, se regresa)
      const o = d.eje === 0 ? (d.z - d.cz) * d.dz : (d.x - d.cx) * d.dx, s = o > 0 ? 1 : -1;
      d.x0 = d.x; d.z0 = d.z;
      if (d.eje === 0) { d.x1 = d.x; d.z1 = d.cz + d.dz * s * (MA + .6); } else { d.x1 = d.cx + d.dx * s * (MA + .6); d.z1 = d.z; }
      if (s < 0) { d.dx = -d.dx; d.dz = -d.dz; }
      d.est = 4; d.t = 0;
      p.v *= .12; p.atur = .5; p.e.perro++; if (V) V.susto(p, d);
    }

    /* ---------- el carrito del heladero: da vueltas a la plaza por el carril de junto a la vereda ---------- */
    const CX = XS[1] + MA - .9, CZ0 = ZS[0] + MA - .9, CZ1 = ZS[1] - MA + .9, VUELTA = 2 * (2 * Math.abs(CX) + (CZ1 - CZ0));
    // esquinas del recorrido (va en el sentido del reloj, siempre por su derecha)
    const RUTA_C = [[CX, CZ0], [-CX, CZ0], [-CX, CZ1], [CX, CZ1]];
    const CAR = { s: Math.random() * VUELTA, x: 0, z: 0, dx: 1, dz: 0, v: 1.1, quieto: 0, gol: -9, visto: [] };
    function ponCarro() {
      let s = ((CAR.s % VUELTA) + VUELTA) % VUELTA;
      for (let k = 0; k < 4; k++) {
        const a = RUTA_C[k], b = RUTA_C[(k + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (s <= l) { const u = s / l; CAR.x = a[0] + (b[0] - a[0]) * u; CAR.z = a[1] + (b[1] - a[1]) * u; CAR.dx = (b[0] - a[0]) / l; CAR.dz = (b[1] - a[1]) / l; return; }
        s -= l;
      }
    }
    ponCarro();
    function carrito(h) {
      // se detiene si tiene un trufi justo delante
      let tapa = false;
      for (const p of P) { const al = (p.x - CAR.x) * CAR.dx + (p.z - CAR.z) * CAR.dz, la = Math.abs((p.x - CAR.x) * CAR.dz - (p.z - CAR.z) * CAR.dx); if (al > 0 && al < 2.6 && la < 1.6) tapa = true; }
      CAR.quieto = tapa ? CAR.quieto + h : 0;
      if (!tapa) { CAR.s += CAR.v * h; ponCarro(); }
    }
    const RC = 1.0;   // radio de choque del carrito

    /* ---------- manejar ---------- */
    // ¿Puede ir en la dirección (cx, cz)? Por la calle por la que va, o doblando en la esquina que tiene delante.
    function abre(p, cx, cz) {
      const v = Math.abs(p.v), r = Math.max(.45, v / GIRO) + 1.0, fr = v * v / (2 * FRENO);
      if (cx) {
        const j = cerca(ZS, p.z);
        if (p.ex) { if (Math.abs(p.z - ZS[j]) > MA + .6) return false; return cx > 0 ? p.x < XS[NX - 1] - fr + .7 : p.x > XS[0] + fr - .7; }
        // va por una calle vertical: solo dobla en la ventana de la esquina
        const al = (ZS[j] - p.z) * p.ez; if (al < -.7 || al > r) return false;
        const i = cerca(XS, p.x); return cx > 0 ? i < NX - 1 : i > 0;
      }
      const i = cerca(XS, p.x);
      if (p.ez) { if (Math.abs(p.x - XS[i]) > MA + .6) return false; return cz > 0 ? p.z < ZS[NZ - 1] - fr + .7 : p.z > ZS[0] + fr - .7; }
      const al = (XS[i] - p.x) * p.ex; if (al < -.7 || al > r) return false;
      const j = cerca(ZS, p.z); return cz > 0 ? j < NZ - 1 : j > 0;
    }
    // Escoge la calle: la que mejor va hacia donde apunta la palanca. Si ninguna va para allá, sigue derecho hasta poder doblar.
    function elige(p, dx, dz, otra) {
      let mb = -9, bx = 0, bz = 0;
      for (const c of CARD) {
        const cx = c[0], cz = c[1]; if (!abre(p, cx, cz)) continue;
        let s = dx * cx + dz * cz; if (cx === -p.ex && cz === -p.ez) s -= .45; else if (cx === p.ex && cz === p.ez) s -= .03;
        if (s > mb) { mb = s; bx = cx; bz = cz; }
      }
      if (mb > -9 && dx * bx + dz * bz >= .3) { p.ex = bx; p.ez = bz; return true; }
      if (abre(p, p.ex, p.ez)) return true;
      // ¿la calle que cree está donde está? (un empujón en la esquina lo puede sacar): si no, mira en cuál está de verdad y vuelve a escoger
      const enH = Math.abs(p.z - ZS[cerca(ZS, p.z)]) <= MA + .5, enV = Math.abs(p.x - XS[cerca(XS, p.x)]) <= MA + .5;
      if (otra || (p.ex ? enH : enV)) return false;
      if (enH && (!enV || Math.abs(dx) >= Math.abs(dz))) { p.ex = (dx || Math.sin(p.h)) < 0 ? -1 : 1; p.ez = 0; }
      else if (enV) { p.ez = (dz || Math.cos(p.h)) < 0 ? -1 : 1; p.ex = 0; }
      else return false;
      return elige(p, dx, dz, true);
    }
    // Sin palanca frena; si tiene una parada delante (en su misma calle), se arrima suave hasta el centro de la parada.
    function iman(p) {
      if (p.v < 1) return FRENO;
      for (const s of PAR) {
        if (s.eje === 0 ? (!p.ex || Math.abs(p.z - s.z) > MA) : (!p.ez || Math.abs(p.x - s.x) > MA)) continue;
        const al = s.eje === 0 ? (s.x - p.x) * p.ex : (s.z - p.z) * p.ez;
        if (al < .25 || al > 6.5) continue;
        return clamp(p.v * p.v / (2 * al), FRENO * .3, FRENO * 1.3);
      }
      return FRENO;
    }
    function mueve(p, h) {
      const c = p.ctl;
      p.cd = Math.max(0, p.cd - h); p.atur = Math.max(0, p.atur - h); p.bache = Math.max(0, p.bache - h); p.turbo = Math.max(0, p.turbo - h);
      if (c.turbo) { c.turbo = false; if (p.cd <= 0 && p.giro <= 0 && fase === 'juego') { p.turbo = TUR_T; p.cd = TUR_CD; p.e.tur++; if (V) V.turbo(p); } }
      let vt = 0, hd = p.h, fr = FRENO;
      if (p.giro > 0) { p.giro -= h; p.h += p.gv * h; p.gv *= Math.exp(-2 * h); }
      else if (p.atur <= 0) {
        const m = Math.hypot(c.x, c.z);
        if (m > .2) {
          const dx = c.x / m, dz = c.z / m;
          if (elige(p, dx, dz)) {
            vt = (p.turbo > 0 ? VTUR : VMAX) * Math.min(1, .4 + m);
            const rx = -p.ez, rz = p.ex, lin = p.ex ? ZS[cerca(ZS, p.z)] : XS[cerca(XS, p.x)];
            const lat = p.ex ? (p.z - lin) * rz : (p.x - lin) * rx, li = dx * rx + dz * rz;
            let lt = lat + clamp(1.15 - lat, -.3, .3); if (c.lat != null) lt = c.lat; else if (Math.abs(li) > .3) lt = Math.sign(li) * LMAX;   // sin palanca de lado, se va arrimando a su derecha
            lt = clamp(lt, -LMAX, LMAX);
            const la = 2.4 + Math.abs(p.v) * .3;
            hd = Math.atan2(p.ex * la + rx * (lt - lat), p.ez * la + rz * (lt - lat));
          }
        } else fr = iman(p);
      }
      const err = Math.abs(angdif(p.h, hd));
      if (vt > 0) vt *= 1 - .5 * Math.min(1, err / (PI / 2));
      const a = vt > p.v ? ACEL * (p.turbo > 0 ? 1.7 : 1) : fr;
      p.v += clamp(vt - p.v, -a * h, a * h);
      if (p.giro <= 0 && (vt > 0 || Math.abs(p.v) > .4)) { const av = Math.abs(p.v), w = av >= 2 ? GIRO : GIRO0 + (GIRO - GIRO0) * av / 2; p.h += clamp(angdif(p.h, hd), -w * h, w * h); }
      const sx = Math.sin(p.h), sz = Math.cos(p.h);
      p.x += (sx * p.v + p.kx) * h; p.z += (sz * p.v + p.kz) * h;
      const kd = Math.exp(-6 * h); p.kx *= kd; p.kz *= kd;
      pared(p);
      if (fase !== 'juego') return;
      // baches
      if (p.bache <= 0) for (const b of BACHES) {
        if (Math.abs(b.x - p.x) > 2.2 || Math.abs(b.z - p.z) > 2.2) continue;
        if (Math.hypot(p.x + sx * DT - b.x, p.z + sz * DT - b.z) < .78 || Math.hypot(p.x - sx * DT - b.x, p.z - sz * DT - b.z) < .78) { p.bache = .75; p.v *= Math.abs(p.v) > 3 ? .45 : .8; p.e.bache++; if (V) V.bache(p, b); break; }
      }
      // perros que cruzan
      for (const d of PERROS) if (d.est === 2 && p.v > .6 && Math.hypot(p.x + sx * DT - d.x, p.z + sz * DT - d.z) < RT + .45) susto(p, d);
    }
    // Las paredes de la calle (las veredas): empuja al trufi para adentro y le quita lo que iba contra la pared.
    function pared(p) {
      let golpe = 0;
      for (let it = 0; it < 2; it++) for (let s = -1; s <= 1; s += 2) {
        const sx = Math.sin(p.h), sz = Math.cos(p.h), cx = p.x + sx * DT * s, cz = p.z + sz * DT * s, d2 = mete(cx, cz, RT);
        if (d2 < 1e-10) continue;
        const mx = Q.x - cx, mz = Q.z - cz, d = Math.sqrt(d2), nx = mx / d, nz = mz / d;
        p.x += mx; p.z += mz;
        const vx = sx * p.v + p.kx, vz = sz * p.v + p.kz, vin = -(vx * nx + vz * nz);
        if (vin > 0) { const wx = vx + nx * vin * 1.2, wz = vz + nz * vin * 1.2; p.v = wx * sx + wz * sz; p.kx = wx - sx * p.v; p.kz = wz - sz * p.v; if (vin > golpe) golpe = vin; }
      }
      if (golpe > 4.5) { p.e.pared++; if (V) V.pared(p, golpe); }
    }
    function empuja(p, ix, iz) { const sx = Math.sin(p.h), sz = Math.cos(p.h), vx = sx * p.v + p.kx + ix, vz = sz * p.v + p.kz + iz; p.v = vx * sx + vz * sz; p.kx = vx - sx * p.v; p.kz = vz - sz * p.v; }
    // Choques entre trufis (rebotan) y contra el carrito (que no se mueve).
    function choques() {
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], B = P[b]; if (Math.abs(A.x - B.x) > 4.6 || Math.abs(A.z - B.z) > 4.6) continue;
        let fuerte = 0, mx = 0, mz = 0, gx = 0, gz = 0;
        for (let sa = -1; sa <= 1; sa += 2) for (let sb = -1; sb <= 1; sb += 2) {
          const ax = A.x + Math.sin(A.h) * DT * sa, az = A.z + Math.cos(A.h) * DT * sa, bx = B.x + Math.sin(B.h) * DT * sb, bz = B.z + Math.cos(B.h) * DT * sb;
          const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); if (d >= RT * 2 || d < 1e-5) continue;
          const nx = dx / d, nz = dz / d, s = (RT * 2 - d) / 2;
          A.x -= nx * s; A.z -= nz * s; B.x += nx * s; B.z += nz * s;
          const vn = (Math.sin(B.h) * B.v + B.kx - Math.sin(A.h) * A.v - A.kx) * nx + (Math.cos(B.h) * B.v + B.kz - Math.cos(A.h) * A.v - A.kz) * nz;
          if (vn < 0) {
            const tA = A.turbo > 0, tB = B.turbo > 0, mA = tA && !tB ? .35 : tB && !tA ? 1.65 : 1, j = -1.5 * vn / 2;
            empuja(A, -nx * j * mA, -nz * j * mA); empuja(B, nx * j * (2 - mA), nz * j * (2 - mA));
            if (-vn > fuerte) { fuerte = -vn; mx = nx; mz = nz; gx = (ax + bx) / 2; gz = (az + bz) / 2; }
          }
        }
        if (fuerte > 2.4 && t - Math.max(A.tChoq, B.tChoq) > .3) {
          A.tChoq = B.tChoq = t; A.e.choq++; B.e.choq++;
          // con acelerón, al otro lo dejas dando vueltas
          let gira = null; if (fuerte > 4.5 && A.turbo > 0 && !(B.turbo > 0)) gira = B; else if (fuerte > 4.5 && B.turbo > 0 && !(A.turbo > 0)) gira = A;
          if (gira && mate(A.i, B.i)) gira = null;   // al compañero no se le hace girar
          if (gira && gira.giro <= 0) { gira.giro = .6; gira.gv = (Math.random() < .5 ? -1 : 1) * 11; gira.v *= .3; gira.e.giros++; }
          if (V) V.choque(A, B, fuerte, gx, gz, gira);
        }
      }
      for (const p of P) for (let s = -1; s <= 1; s += 2) {
        const sx = Math.sin(p.h), sz = Math.cos(p.h), cx = p.x + sx * DT * s, cz = p.z + sz * DT * s, dx = cx - CAR.x, dz = cz - CAR.z, d = Math.hypot(dx, dz);
        if (d >= RT + RC || d < 1e-5) continue;
        const nx = dx / d, nz = dz / d, o = RT + RC - d; p.x += nx * o; p.z += nz * o;
        const vin = -((sx * p.v + p.kx) * nx + (sz * p.v + p.kz) * nz);
        if (vin > 0) { empuja(p, nx * vin * 1.5, nz * vin * 1.5); if (vin > 2.2 && t - CAR.gol > .5 && fase === 'juego') { CAR.gol = t; p.atur = Math.max(p.atur, .35); p.e.carro++; if (V) V.carro(p, vin); } }
      }
    }

    /* ---------- subir y bajar ---------- */
    const tarifa = () => pico ? 2 : 1;
    function queHacer(p, s) { for (const q of p.as) if (q && q.dest === s) return true; return PQ[s].length > 0 && p.nAs < CAP; }
    function parada(p, h) {
      if (fase !== 'juego') { p.par = -1; return; }
      let s = -1; for (let k = 0; k < NP; k++) if (enZona(PAR[k], p.x, p.z)) { s = k; break; }
      if (s < 0 || Math.abs(p.v) >= VPARA || p.giro > 0) { p.par = s; p.tT = .14; p.parado = false; p.lleno = false; return; }
      p.par = s; if (!p.parado) { p.parado = true; if (V) V.frena(p, s); }
      p.tT -= h; if (p.tT > 0) return;
      for (let k = 0; k < CAP; k++) { const q = p.as[k]; if (q && q.dest === s) { p.as[k] = null; p.nAs--; const f = tarifa(); p.mon += f; p.ent++; p.tMon = t; p.tT = TRANS; if (V) V.baja(p, q, s, f, k); return; } }
      if (p.nAs < CAP && PQ[s].length) { const q = PQ[s].shift(), k = p.as.indexOf(null); p.as[k] = q; p.nAs++; p.tT = TRANS; if (V) V.sube(p, q, s, k); return; }
      if (PQ[s].length && p.nAs >= CAP && !p.lleno) { p.lleno = true; if (V) V.lleno(p); }
      p.tT = .05;
    }

    /* ---------- máquinas ---------- */
    // Por dónde ir de (x, z) a la parada s: distancia y el punto al que apuntar ahora (la próxima esquina, o la parada si ya está en su tramo).
    const R = { d: 0, wx: 0, wz: 0, fin: false };
    function ruta(x, z, ex, ez, v, s) {
      const u = ubica(x, z), rr = Math.max(.45, v / GIRO) + 1.35; R.fin = false;
      if (u.n < 0 && u.a === s.a && u.b === s.b) { R.d = Math.abs(s.eje ? s.z - z : s.x - x); R.wx = s.x; R.wz = s.z; R.fin = true; return R; }
      let mejor = 1e9, e0 = -1, f0 = -1;
      const prueba = (e, de) => {
        const dx = nx(e) - x, dz = nz(e) - z, l = Math.hypot(dx, dz) || 1, vuelta = de > .8 && (dx * ex + dz * ez) / l < -.3 && v > 1 ? 6 : 0;
        for (const f of [s.a, s.b]) { const c = de + vuelta + D[e * NN + f] + (f === s.a ? s.ta : s.tb); if (c < mejor) { mejor = c; e0 = e; f0 = f; } }
      };
      if (u.n >= 0) prueba(u.n, Math.hypot(nx(u.n) - x, nz(u.n) - z)); else { prueba(u.a, u.ta); prueba(u.b, u.tb); }
      R.d = mejor;
      if (Math.hypot(nx(e0) - x, nz(e0) - z) > rr) { R.wx = nx(e0); R.wz = nz(e0); return R; }
      if (e0 === f0) { R.wx = s.x; R.wz = s.z; R.fin = true; return R; }      // desde esta esquina sale el tramo de la parada
      let nb = -1, mb = 1e9; for (const k2 of VEC[e0]) { const c = D[e0 * NN + k2] + D[k2 * NN + f0]; if (c < mb - 1e-4) { mb = c; nb = k2; } }
      R.wx = nx(nb); R.wz = nz(nb); return R;
    }
    const DS = new Float32Array(NP);
    function decide(p, L) {
      const ia = p.ia, f = tarifa(), resta = DUR - t, enPar = p.par >= 0 && Math.abs(p.v) < VPARA;
      if (Math.random() < L.despiste) { const s = Math.floor(Math.random() * NP); if (s !== ia.obj) { ia.obj = s; ia.err = gauss() * L.margen; } return; }
      for (let s = 0; s < NP; s++) DS[s] = enPar && p.par === s ? 0 : ruta(p.x, p.z, p.ex, p.ez, Math.abs(p.v), PAR[s]).d;
      let mejor = -1, mv = 0, masGente = -1, mg = -1;
      for (let s = 0; s < NP; s++) {
        let baja = 0; for (const q of p.as) if (q && q.dest === s) baja++;
        const libre = CAP - p.nAs + baja, tt = DS[s] / VMAX + .45;
        let hay = PQ[s].length;
        if (L.mira > 0 && hay) for (const o of P) {
          if (o === p) continue; let ob = 0; for (const q of o.as) if (q && q.dest === s) ob++;
          const sitio = CAP - o.nAs + ob; if (sitio <= 0) continue;
          const ro = o.par === s && Math.abs(o.v) < VPARA ? 0 : ruta(o.x, o.z, o.ex, o.ez, Math.abs(o.v), PAR[s]).d;
          if (ro + 1.5 < DS[s] && ro < 9) hay -= sitio * (mate(p.i, o.i) ? 1 : L.mira);     // solo lo que se ve: quién está más cerca, con sitio en el techo
          else if (mate(p.i, o.i) && o.ia.obj === s && ro < DS[s] + 1) hay -= sitio;         // el compañero ya va para allá: que se los lleve él
        }
        const sube = clamp(hay, 0, libre);
        if (PQ[s].length > mg) { mg = PQ[s].length; masGente = s; }
        // lo que vale: pasajes que cobra ahí y, menos, los que sube (todavía hay que llevarlos)
        const val = baja * f * (L.fin && tt > resta + .2 ? 0 : 1) + sube * .55 * f * (L.fin && tt + 3.2 > resta ? 0 : 1);
        if (val <= 0) continue;
        let sc = val / (tt + 1.1 + TRANS * (baja + sube)) * (1 + L.ruido * (Math.random() * 2 - 1));
        if (s === ia.obj) sc *= 1 + L.terco;
        if (sc > mv) { mv = sc; mejor = s; }
      }
      if (mejor < 0) mejor = masGente >= 0 && mg > 0 ? masGente : (ia.obj >= 0 ? ia.obj : Math.floor(Math.random() * NP));
      if (mejor !== ia.obj) { ia.obj = mejor; ia.err = gauss() * L.margen; if (Math.random() < L.duda) ia.tDuda = t + ra(.3, .8); }
    }
    // El carril: por su derecha, y se hace a un lado de lo que tiene delante (baches, el carrito, un trufi parado o que viene de frente).
    function carril(p, L) {
      const ia = p.ia, ax = p.ex, az = p.ez, rx = -az, rz = ax, lin = ax ? ZS[cerca(ZS, p.z)] : XS[cerca(XS, p.x)];
      const latDe = (x, z) => ax ? (z - lin) * rz : (x - lin) * rx, alDe = (x, z) => (x - p.x) * ax + (z - p.z) * az, enCalle = (x, z) => ax ? Math.abs(z - lin) < MA + .2 : Math.abs(x - lin) < MA + .2;
      let lt = 1.15 * L.carril;
      if (t < ia.tLado) lt = ia.lado;
      const esquiva = (lb, ancho, ojo, k, tab) => {
        if (Math.abs(lb - lt) > ancho) return;
        if (tab) { if (tab[k] == null) tab[k] = Math.random() < ojo; if (!tab[k]) return; } else if (Math.random() > ojo) return;
        ia.lado = lb > 0 ? -1.3 : 1.3; ia.tLado = t + .7; lt = ia.lado;
      };
      for (const b of BACHES) { const al = alDe(b.x, b.z); if (al < -1) { b.visto[p.i] = null; continue; } if (al > L.vista || !enCalle(b.x, b.z)) continue; esquiva(latDe(b.x, b.z), 1.3, L.ojo, p.i, b.visto); }
      { const al = alDe(CAR.x, CAR.z); if (al < -1) CAR.visto[p.i] = null; else if (al < L.vista && enCalle(CAR.x, CAR.z)) esquiva(latDe(CAR.x, CAR.z), 1.9, L.ojo, p.i, CAR.visto); }
      for (const o of P) {
        if (o === p) continue; const al = alDe(o.x, o.z); if (al < 1.5 || al > 7.5 || !enCalle(o.x, o.z)) continue;
        const frente = o.ex === -ax && o.ez === -az && Math.abs(o.v) > 1, lento = Math.abs(o.v) < p.v - 2.5;
        if (frente || lento) esquiva(latDe(o.x, o.z), 1.6, Math.min(1, L.ojo + .2), 0, null);
      }
      return lt;
    }
    function piensa(p, h) {
      const L = p.bueno ? BUENO : NIV[p.niv], ia = p.ia, c = p.ctl;
      ia.t -= h; if (ia.t <= 0 || ia.obj < 0) { ia.t = L.react * ra(.8, 1.25); decide(p, L); }
      c.x = c.z = 0; c.lat = null;
      if (ia.obj < 0 || p.giro > 0 || t < ia.tDuda) return;
      const s = PAR[ia.obj];
      if (p.par === ia.obj) { if (Math.abs(p.v) >= VPARA || queHacer(p, ia.obj)) return; ia.t = 0; return; }     // ya está en su parada: suelta para frenar ahí y espera a que terminen
      const r = ruta(p.x, p.z, p.ex, p.ez, Math.abs(p.v), s);
      if (r.fin) {
        const fr = p.v * p.v / (2 * FRENO * .8) + ia.err;
        if (r.d < fr + .15 || (r.d < 1 && p.v < 1)) { if (Math.abs(p.v) < .5) ia.err = 0; return; }   // suelta para frenar (si se quedó corto, la próxima vez se arrima sin error)
      }
      // un perro que cruza (o está por cruzar) delante: frena
      for (const d of PERROS) {
        if (d.est !== 1 && d.est !== 2) continue;
        if (!((p.ex && d.eje === 0 && Math.abs(d.cz - p.z) < MA) || (p.ez && d.eje === 1 && Math.abs(d.cx - p.x) < MA))) continue;
        const cruce = p.ex ? (d.cx - p.x) * p.ex : (d.cz - p.z) * p.ez;
        if (cruce < .2 || cruce > p.v * p.v / (2 * FRENO) + 2.8) continue;
        if (d.visto[p.i] == null) d.visto[p.i] = Math.random() < L.ojo;
        if (!d.visto[p.i]) continue;
        // los que miran bien calculan si el perrito ya pasó su carril o si todavía no llega cuando ellos pasen
        if (L.mira >= .5) {
          const ud = (d.x - d.cx) * d.dx + (d.z - d.cz) * d.dz, up = (p.x - d.cx) * d.dx + (p.z - d.cz) * d.dz, ta = cruce / Math.max(p.v, 3), sale = d.est === 1 ? .95 - d.t : 0;
          const u0 = ud + 2.5 * Math.max(0, ta - .35 - sale), u1 = ud + 2.5 * Math.max(0, ta + .75 - sale);
          if (u0 > up + 1.45 || u1 < up - 1.45) continue;
        }
        return;
      }
      let dx = r.wx - p.x, dz = r.wz - p.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      // si se quedó trabado (quiere ir y no avanza), toma la calle abierta que más se acerque a donde va
      ia.quieto = Math.abs(p.v) < .4 ? ia.quieto + h : 0;
      if (ia.quieto > 1) { let mb = -9; for (const cd of CARD) if (abre(p, cd[0], cd[1])) { const sc = cd[0] * dx + cd[1] * dz; if (sc > mb) { mb = sc; ia.fx = cd[0]; ia.fz = cd[1]; } } ia.tF = t + .8; ia.quieto = 0; }
      if (t < ia.tF) { dx = ia.fx; dz = ia.fz; }
      c.x = dx; c.z = dz; c.lat = carril(p, L);
      if (L.turbo > 0 && p.cd <= 0 && p.v > 5 && l > 10 && (!r.fin || r.d > 14) && Math.random() < L.turbo * PASO * 3) {
        let libre = true; for (const o of P) if (o !== p && !mate(p.i, o.i)) { const al = (o.x - p.x) * p.ex + (o.z - p.z) * p.ez; if (al > 0 && al < 9 && Math.abs((o.x - p.x) * -p.ez + (o.z - p.z) * p.ex) < 2.2) libre = false; }
        if (libre) c.turbo = true;
      }
    }

    /* ---------- el paso de la simulación ---------- */
    function paso(h) {
      t += h; const juego = fase === 'juego';
      if (juego) {
        if (!cole && t >= T_COLE) { cole = true; for (let k = 0; k < 5; k++) nace(2, 3, true); if (V) V.cole(); }
        if (!pico && t >= DUR - PICO) { pico = true; if (V) V.pico(); }
        tNace -= h;
        if (tNace <= 0) { tNace = INT[nk] * (pico ? .5 : 1) * ra(.7, 1.3); const l = []; for (let s = 0; s < NP; s++) if (PQ[s].length < (pico ? QPICO : QMAX)) l.push(s); if (l.length) nace(azar(l)); }
        tPerro -= h; if (tPerro <= 0) { tPerro = ra(5, 8); soltaPerro(); }
      }
      perros(h); carrito(h);
      for (const p of P) {
        if (!juego) { p.ctl.x = p.ctl.z = 0; p.ctl.lat = null; p.ctl.turbo = false; } else if (!p.hum) piensa(p, h);
        mueve(p, h);
      }
      choques(); for (const p of P) pared(p);
      for (const p of P) parada(p, h);
      if (juego && t >= DUR) termina();
    }
    function termina() {
      t = DUR; fase = 'remate'; tRem = 0;
      const l = P.slice().sort((a, b) => b.mon - a.mon || a.tMon - b.tMon || b.ent - a.ent || a.des - b.des);
      if (EQ) {   // gana el equipo con más pasajes; si empatan, el que llegó antes a esa cantidad; dentro del equipo, el que cobró más
        const s0 = monEq(0), s1 = monEq(1), t0 = Math.max(...P.filter(p => EQ[p.i] === 0).map(p => p.tMon)), t1 = Math.max(...P.filter(p => EQ[p.i] === 1).map(p => p.tMon));
        const g = s0 !== s1 ? (s0 > s1 ? 0 : 1) : t0 !== t1 ? (t0 < t1 ? 0 : 1) : (Math.random() < .5 ? 0 : 1);
        l.sort((a, b) => (EQ[a.i] === g ? 0 : 1) - (EQ[b.i] === g ? 0 : 1) || b.mon - a.mon || a.tMon - b.tMon || a.des - b.des);
      }
      orden = l.map(p => p.i); ganador = l[0];
      if (pr) { hecho = true; finOk(orden); return; }
      if (V) V.tiempo();
    }
    function tick(dt) {
      if (pausa) return;
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') for (const p of P) if (p.hum) { const e = X.ent.leer(p.i), g = MINI.gira(e.x, e.y, azCam); p.ctl.x = g[0]; p.ctl.z = g[1]; p.ctl.lat = null; if (e.ap) p.ctl.turbo = true; }
        acum += dt; let k = 0; while (acum >= PASO && k++ < 14 && !hecho) { paso(PASO); acum -= PASO; }
      } else { carrito(dt); }
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.6 && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: (i, k) => (EQ && k % 2 === 0 ? 'equipo ' + monEq(EQ[i]) + ' · ' : '') + P[i].mon + (P[i].mon === 1 ? ' pasaje' : ' pasajes') }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt);
    }

    /* ======================================================================================================================
       todo lo que se ve y se oye
       ====================================================================================================================== */
    function vista() {
      const ui = X.ui, son = X.son, pon = ui.etiquetas(), ch = MINI.chispas(esc, 240), conDom = !X.demo;
      const ob = new T.Object3D(), col = new T.Color(), col2 = new T.Color(), v3 = new T.Vector3(), mt = new T.Matrix4(), mt2 = new T.Matrix4(), mq = new T.Matrix4(), mz = new T.Matrix4().makeScale(0, 0, 0), qa = new T.Quaternion(), EY = new T.Vector3(0, 1, 0), vS = new T.Vector3(), propios = [], tmp = [], texs = [];
      const EL = .98, RY = 1.92;           // EL: qué tan desde arriba mira la cámara · RY: alto del techo del trufi
      let W = 1280, Hh = 720, sac = 0, sem = 20261208, pod = null, tConf = 0, nSon = 0, comp = 0, tComp = 0, ultSeg = -1, lider = null, kPico = 0, kPico0 = -1, nCua = 0, cerrado = false;
      const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rs(), el1 = l => l[Math.floor(rs() * l.length)];
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; }, es = (o, x, y, z) => { o.scale.set(x, y, z); return o; };
      // Piezas de paso: se arman con ellas los adornos, se funden en una sola malla (con el color en los vértices) y se tiran.
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 2) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 10) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 10) => pz(new T.SphereGeometry(r, k, Math.max(5, Math.round(k * .7))), c);
      const cono = (r, h, c, k = 10) => pz(new T.ConeGeometry(r, h, k), c);
      const torno = (pts, c, k = 14) => pz(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), k), c);
      const losa = (x0, x1, z0, z1, y, c) => { const m = pz(new T.PlaneGeometry(x1 - x0, z1 - z0), c); m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); return m; };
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
      // La sombra se lee con 4 muestras en vez de 16: en una gráfica chica el suelo llena la pantalla y eso es lo que más pesa.
      const SOMBRA4 = T.ShaderChunk.shadowmap_pars_fragment.replace('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 pfT = vec2( 1.0 ) / shadowMapSize, pfU = shadowCoord.xy * shadowMapSize - .5, pfF = fract( pfU ); pfU = ( floor( pfU ) + .5 ) * pfT;
			shadow = mix( mix( texture2DCompare( shadowMap, pfU, shadowCoord.z ), texture2DCompare( shadowMap, pfU + vec2( pfT.x, 0. ), shadowCoord.z ), pfF.x ), mix( texture2DCompare( shadowMap, pfU + vec2( 0., pfT.y ), shadowCoord.z ), texture2DCompare( shadowMap, pfU + pfT, shadowCoord.z ), pfF.x ), pfF.y );
		#elif defined( TF_NO )`);
      const s4 = m => { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <shadowmap_pars_fragment>', SOMBRA4); }; m.customProgramCacheKey = () => 'tf-s4'; return m; };
      const mMate = s4(new T.MeshStandardMaterial({ vertexColors: true, roughness: .84, envMapIntensity: .32 }));
      const mSueloM = s4(new T.MeshLambertMaterial({ vertexColors: true }));
      const mLiso = s4(new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, envMapIntensity: .75 }));
      const mOro = new T.MeshStandardMaterial({ color: '#ffc93d', metalness: .7, roughness: .27, envMapIntensity: 1.2, emissive: '#a35c00', emissiveIntensity: .42 });
      const mAgua = new T.MeshStandardMaterial({ color: '#56c4e4', roughness: .1, metalness: .05, envMapIntensity: 1.2 });
      propios.push(mMate, mSueloM, mLiso, mOro, mAgua); s4(mAgua);
      const malla = (g, m, sombra) => { const ms = new T.Mesh(fundeGeo(g), m || mMate); ms.receiveShadow = true; ms.castShadow = !!sombra; esc.add(ms); return ms; };

      /* ---------- cielo y luz ---------- */
      esc.background = new T.Color('#bfe0f7'); esc.environment = X.env; esc.fog = new T.Fog('#e4edf5', 120, 360);
      const domo = MINI.cielo('#3a8ee6', '#e2effa', '#eadbc6', 560); esc.add(domo);
      const cHem0 = new T.Color('#f2f6ff'), cHem1 = new T.Color('#ffd9b0'), cSol0 = new T.Color('#fff3df'), cSol1 = new T.Color('#ffb070');
      const hemi = new T.HemisphereLight(cHem0, '#c9a07c', .9), sol = new T.DirectionalLight(cSol0, 2.75);
      sol.position.set(-15, 34, 21); sol.target.position.set(0, 0, 0); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .035;
      { const sc = sol.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 25; sc.bottom = -25; sc.near = 8; sc.far = 90; }
      sol.shadow.autoUpdate = false; sol.shadow.needsUpdate = true;
      esc.add(hemi, sol, sol.target);

      /* ---------- el letrero de todo: íconos, nombres de paradas y tiendas (un solo lienzo) ---------- */
      const ATL = document.createElement('canvas'); ATL.width = ATL.height = 512;
      const TIENDAS = [['Salteñas', '#fff3d6', '#d9482b'], ['Farmacia Simi', '#ffffff', '#1f8a4c'], ['Api y pastel', '#ffe7f0', '#b8326a'], ['ESCUELA', '#2f5fb8', '#ffffff']];
      function dibujaAtlas() {
        const c = ATL.getContext('2d'); c.clearRect(0, 0, 512, 512);
        const rrect = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
        PAR.forEach((s, k) => {
          const x = k * 128 + 64;
          c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, 64, 61, 0, TAU); c.fill(); c.fillStyle = s.c; c.beginPath(); c.arc(x, 64, 53, 0, TAU); c.fill();
          pintaIcono(c, s.ic, x, 64, 78);
          pintaIcono(c, s.ic, x, 192, 116);
          const bx = (k % 2) * 256, by = 256 + (k >> 1) * 64;
          c.fillStyle = s.c; rrect(bx + 4, by + 4, 248, 56, 18); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; rrect(bx + 10, by + 8, 236, 16, 8); c.fill();
          c.font = '600 40px Fredoka, Nunito, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.22)'; c.strokeText(s.n, bx + 128, by + 35); c.fillStyle = '#ffffff'; c.fillText(s.n, bx + 128, by + 35);
        });
        TIENDAS.forEach(([txt, fondo, letra], k) => {
          const bx = (k % 2) * 256, by = 384 + (k >> 1) * 64;
          c.fillStyle = fondo; rrect(bx + 4, by + 6, 248, 52, 10); c.fill(); c.strokeStyle = letra; c.lineWidth = 4; rrect(bx + 9, by + 11, 238, 42, 7); c.stroke();
          c.font = '600 ' + (txt.length > 11 ? 31 : 36) + 'px Fredoka, Nunito, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = letra; c.fillText(txt, bx + 128, by + 34);
        });
      }
      dibujaAtlas();
      const tAtl = new T.CanvasTexture(ATL); tAtl.colorSpace = T.SRGBColorSpace; tAtl.anisotropy = Math.min(8, X.renderer ? X.renderer.capabilities.getMaxAnisotropy() : 1); texs.push(tAtl);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (cerrado) return; dibujaAtlas(); tAtl.needsUpdate = true; });
      // rectángulos con un pedazo del lienzo: centro, eje del ancho (u) y del alto (v), y la celda [x0, y0, x1, y1] en pixeles
      const QP = [], QN = [], QU = [];
      function pega(cx, cy, cz, ux, uy, uz, vx, vy, vz, cel) {
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1, u0 = cel[0] / 512, u1 = cel[2] / 512, v0 = 1 - cel[3] / 512, v1 = 1 - cel[1] / 512;
        const pt = (a, b) => [cx + ux * a + vx * b, cy + uy * a + vy * b, cz + uz * a + vz * b];
        const A = pt(-.5, -.5), B = pt(.5, -.5), C = pt(.5, .5), D2 = pt(-.5, .5);
        for (const [q, u, v] of [[A, u0, v0], [B, u1, v0], [C, u1, v1], [A, u0, v0], [C, u1, v1], [D2, u0, v1]]) { QP.push(q[0], q[1], q[2]); QN.push(nx / nl, ny / nl, nz / nl); QU.push(u, v); }
      }

      /* ---------- el barrio ---------- */
      const ASF = '#7f879a', RAYA = '#f4efe2', VER = '#efe5d4', PATIO = '#e8d4ad', PASTO = '#a6d470';
      const MUROS = ['#ffe9a8', '#fffaf0', '#ffd9b8', '#ffc9a3', '#fff1c9', '#ffe1d6', '#d8eefc', '#e4f4cf'], TEJAS = ['#e2674a', '#d9603f', '#e8845c', '#cf5a3e'], PUERTAS = ['#3b9cf2', '#2fbf6b', '#a0694a', '#f0564f', '#19b8a6'];
      const MOR = ['#a77bf0', '#c3a1ff', '#9068e6', '#b48cf5'], VERDES = ['#62b04a', '#78c257', '#55a844'], FLORES = ['#ff6b8b', '#ffd23e', '#ffffff', '#ff8a3c', '#f0564f'];
      const gS = new T.Group(), gD = new T.Group(), gF = new T.Group(), gFr = new T.Group();      // suelo · adornos con sombra · lo lejano (cerro, montañas) · lo de adelante (se esconde en el podio)
      const AC = 1.0;    // ancho de la vereda
      // tierra, asfalto y veredas
      // las calles son empedradas, como en los barrios de Cochabamba: un lienzo de piedras que se repite
      const cvP = document.createElement('canvas'); cvP.width = cvP.height = 256;
      { const c = cvP.getContext('2d'); c.fillStyle = '#9a948e'; c.fillRect(0, 0, 256, 256); let sp = 7;
        const rn = () => (sp = sp * 16807 % 2147483647) / 2147483647;
        for (let fy = 0; fy < 8; fy++) { let x = fy % 2 ? -18 : 0; while (x < 256) { const w = 26 + rn() * 16, l = 160 + rn() * 22 | 0, y = fy * 32;
          for (const ox of [0, -256, 256]) { c.fillStyle = `rgb(${l + 4},${l + 2},${l})`; c.beginPath(); c.roundRect(x + ox + 2, y + 2, w - 4, 28, 9); c.fill(); c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.roundRect(x + ox + 5, y + 4, w - 12, 9, 5); c.fill(); }
          x += w; } } }
      const tPie = new T.CanvasTexture(cvP); tPie.colorSpace = T.SRGBColorSpace; tPie.wrapS = tPie.wrapT = T.RepeatWrapping; tPie.anisotropy = Math.min(8, X.renderer ? X.renderer.capabilities.getMaxAnisotropy() : 1); texs.push(tPie);
      { const pos = [], uv = [], nor = [], RP = 2.6;
        for (const R of RECT) for (const [x, z] of [[R[0], R[3]], [R[1], R[3]], [R[1], R[2]], [R[0], R[3]], [R[1], R[2]], [R[0], R[2]]]) { pos.push(x, 0, z); uv.push(x / RP, -z / RP); nor.push(0, 1, 0); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        const m = s4(new T.MeshLambertMaterial({ map: tPie, color: '#b9b8c4' })), cal = new T.Mesh(g, m); cal.receiveShadow = true; cal.renderOrder = 1; esc.add(cal); propios.push(g, m); }
      // veredas: cuatro tiras con su cordón y adentro el patio, todo en el suelo (el material barato); junto al cordón, la cuneta
      const tira = (a0, a1, b0, b1) => gS.add(at(caja(a1 - a0, .16, b1 - b0, VER), (a0 + a1) / 2, .08, (b0 + b1) / 2));
      const cuneta = (x0, x1, z0, z1) => { const c = '#a3a9b7', k = .28; gS.add(losa(x0 - k, x0, z0, z1, .008, c), losa(x1, x1 + k, z0, z1, .008, c), losa(x0 - k, x1 + k, z0 - k, z0, .008, c), losa(x0 - k, x1 + k, z1, z1 + k, .008, c)); };
      const vereda = (x0, x1, z0, z1, rel) => { tira(x0, x1, z0, z0 + AC); tira(x0, x1, z1 - AC, z1); tira(x0, x0 + AC, z0 + AC, z1 - AC); tira(x1 - AC, x1, z0 + AC, z1 - AC); if (rel) gS.add(losa(x0 + AC, x1 - AC, z0 + AC, z1 - AC, .16, rel)); cuneta(x0, x1, z0, z1); };
      const MZ = [];   // manzanas de adentro: [x0, x1, z0, z1]
      for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) MZ.push([XS[i] + MA, XS[i + 1] - MA, ZS[j] + MA, ZS[j + 1] - MA]);
      const TIPO_MZ = ['escuela', 'plaza', 'iglesia', 'casas', 'mercado', 'laguna'];
      MZ.forEach((m, k) => vereda(m[0], m[1], m[2], m[3], TIPO_MZ[k] === 'plaza' ? PASTO : TIPO_MZ[k] === 'laguna' ? '#b9df86' : TIPO_MZ[k] === 'mercado' ? '#eadcc4' : PATIO));
      // lo de afuera: una vereda alrededor de todo
      tira(XA - AC, XB + AC, ZA - AC, ZA); tira(XA - AC, XB + AC, ZB, ZB + AC); tira(XA - AC, XA, ZA, ZB); tira(XB, XB + AC, ZA, ZB);
      { const c = '#a3a9b7', k = .28; gS.add(losa(XA, XB, ZA, ZA + k, .008, c), losa(XA, XB, ZB - k, ZB, .008, c), losa(XA, XA + k, ZA, ZB, .008, c), losa(XB - k, XB, ZA, ZB, .008, c)); }
      gS.add(losa(XA - 60, XB + 60, ZB + AC, ZB + 40, .16, '#e9d7b2'), losa(XA - 60, XB + 60, ZA - 60, ZA - AC, .16, PATIO), losa(XA - 60, XA - AC, ZA - AC, ZB + AC, .16, PATIO), losa(XB + AC, XB + 60, ZA - AC, ZB + AC, .16, PATIO));
      // tapas de alcantarilla (de metal, claras: no son baches)
      for (const [x, z] of [[XS[1] + .4, ZS[1] - 1.2], [XS[2] - .6, ZS[2] + 1.3], [XS[0] - 1.1, ZS[1] + 7.5], [XS[3] + 1.1, ZS[0] + 4.6], [-9.5, ZS[0] + 1.2], [12, ZS[1] - 1.3]]) gS.add(at(cil(.42, .42, .02, '#aab0bd', 14), x, .01, z), at(cil(.32, .32, .02, '#8d94a3', 14), x, .02, z));
      // rayas del medio y cebras
      const enParada = (x, z, m) => PAR.some(s => Math.abs(s.x - x) < (s.eje === 0 ? ZL + m : MA) && Math.abs(s.z - z) < (s.eje === 1 ? ZL + m : MA));
      for (const z of ZS) for (let i = 0; i < NX - 1; i++) for (let x = XS[i] + MA + 1.1; x < XS[i + 1] - MA - 1; x += 1.9) if (!enParada(x + .5, z, .3)) gS.add(losa(x, x + 1.05, z - .07, z + .07, .012, RAYA));
      for (const x of XS) for (let j = 0; j < NZ - 1; j++) for (let z = ZS[j] + MA + 1.1; z < ZS[j + 1] - MA - 1; z += 1.9) if (!enParada(x, z + .5, .3)) gS.add(losa(x - .07, x + .07, z, z + 1.05, .012, RAYA));
      for (let i = 1; i <= 2; i++) for (let j = 0; j < NZ; j++) {
        const x = XS[i], z = ZS[j];
        for (const s of [-1, 1]) {
          for (let k = 0; k < 5; k++) gS.add(losa(x + s * (MA + .62) - .45, x + s * (MA + .62) + .45, z - MA + .38 + k * 1.1 - .24, z - MA + .38 + k * 1.1 + .24, .012, RAYA));
          if ((s < 0 && j > 0) || (s > 0 && j < NZ - 1)) for (let k = 0; k < 5; k++) gS.add(losa(x - MA + .38 + k * 1.1 - .24, x - MA + .38 + k * 1.1 + .24, z + s * (MA + .62) - .45, z + s * (MA + .62) + .45, .012, RAYA));
        }
      }
      // las paradas pintadas en la calle: el color, el borde y el ícono
      const zonas = PAR.map((s, k) => {
        const lx = s.eje === 0 ? ZL * 2 : AN, lz = s.eje === 0 ? AN : ZL * 2;
        const m = new T.Mesh(new T.PlaneGeometry(lx - .2, lz - .2), s4(new T.MeshLambertMaterial({ color: col.set(ASF).lerp(col2.set(s.c), .62), emissive: s.c, emissiveIntensity: 0 })));
        m.rotation.x = -PI / 2; m.position.set(s.x, .006, s.z); m.receiveShadow = true; esc.add(m);
        const b = .14, x0 = s.x - lx / 2, x1 = s.x + lx / 2, z0 = s.z - lz / 2, z1 = s.z + lz / 2;
        for (let u = 0; u < 1; u += .125) { gS.add(losa(x0 + (x1 - x0) * u, x0 + (x1 - x0) * (u + .07), z0, z0 + b, .013, '#ffffff')); gS.add(losa(x0 + (x1 - x0) * u, x0 + (x1 - x0) * (u + .07), z1 - b, z1, .013, '#ffffff')); gS.add(losa(x0, x0 + b, z0 + (z1 - z0) * u, z0 + (z1 - z0) * (u + .07), .013, '#ffffff')); gS.add(losa(x1 - b, x1, z0 + (z1 - z0) * u, z1 - (z1 - z0) * (1 - u - .07), .013, '#ffffff')); }
        pega(s.x, .02, s.z, 2.6, 0, 0, 0, 0, -2.6, [k * 128, 128, k * 128 + 128, 256]);
        return m;
      });
      propios.push(...zonas.map(z => z.material));
      // baches: un hoyo con su borde roto y un palito con trapo rojo de aviso
      for (const b of BACHES) {
        const g = new T.Group(); g.position.set(b.x, 0, b.z); g.rotation.y = rr(0, TAU);
        g.add(es(at(cil(.82, .82, .02, '#9097a6', 14), 0, .01, 0), 1, 1, .8), es(at(cil(.68, .68, .02, '#545a67', 12), 0, .02, 0), 1, 1, .78), es(at(cil(.46, .46, .02, '#363a44', 10), .05, .03, 0), 1, 1, .74));
        for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + rr(0, .8); g.add(rt(at(caja(.2, .06, .14, '#6b7282'), Math.cos(a) * .78, .03, Math.sin(a) * .62), 0, rr(0, 3), 0)); }
        gS.add(g);
        const pal = new T.Group(); pal.position.set(b.x + .35, 0, b.z - .2); pal.rotation.z = .25;
        pal.add(at(cil(.03, .035, 1.1, '#8a5a3c', 6), 0, .5, 0), rt(at(caja(.32, .2, .02, '#f0453a'), .16, .95, 0), 0, 0, -.2));
        gD.add(pal);
      }

      // Casa de juguete mirando hacia +z (se gira con ry): paredes, zócalo, techo de teja o plano con tanque de agua, puerta y ventanas.
      function casa(x, z, w, d, pisos, ry = 0, o = {}) {
        const g = new T.Group(), h = pisos * 1.3 + .25, mu = o.muro || el1(MUROS), pu = el1(PUERTAS), plano = o.plano != null ? o.plano : rs() < .3;
        g.position.set(x, .16, z); g.rotation.y = ry;
        g.add(at(caja(w, h, d, mu, .05), 0, h / 2, 0), at(caja(w + .05, .3, d + .05, o.zocalo || '#d9c6a8'), 0, .15, 0));
        if (plano) {
          g.add(at(caja(w + .12, .16, d + .12, '#ece2d2', .3), 0, h + .08, 0));
          if (rs() < .85) { const tx = rr(-w / 4, w / 4), tz = rr(-d / 5, d / 5); g.add(at(cil(.3, .3, .5, el1(['#3c4d66', '#2d3440', '#4a6fa5']), 12), tx, h + .41, tz), at(cil(.31, .31, .06, '#566478', 12), tx, h + .69, tz)); }
        } else {
          const te = o.teja || el1(TEJAS), tg = new T.Group(); tg.position.y = h; tg.scale.set(1, .5 + rs() * .12, 1);
          if (rs() < .55) { const r = cono(Math.SQRT1_2, 1, te, 4); r.rotation.y = PI / 4; r.position.y = .5; r.scale.set(w + .34, 1.6, d + .34); tg.add(r); }
          else { const s = (d + .36) / Math.SQRT2, r = caja(w + .34, s, s, te); r.rotation.x = PI / 4; tg.add(r); g.add(at(caja(w + .36, .08, .1, '#c65638'), 0, h + .02, d / 2 + .16)); }
          g.add(tg);
        }
        // puerta, ventanas y macetas del frente
        const fz = d / 2 + .02, nv = Math.max(1, Math.round(w / 1.2));
        const px = o.puertaX != null ? o.puertaX : (rs() < .5 ? -1 : 1) * Math.max(0, w / 2 - .55);
        g.add(at(caja(.6, .98, .06, pu), px, .52, fz), at(caja(.74, 1.08, .04, '#ffffff'), px, .55, fz - .01), at(bola(.035, '#ffd23f', 5), px + .18, .55, fz + .04));
        for (let f = 0; f < pisos; f++) for (let i = 0; i < nv; i++) {
          const wx = -w / 2 + (i + .5) * w / nv; if (f === 0 && Math.abs(wx - px) < .62) continue;
          const wy = .62 + f * 1.3;
          g.add(at(caja(.5, .54, .05, '#5c7394'), wx, wy, fz + .01), at(caja(.62, .66, .03, '#ffffff'), wx, wy, fz - .005), at(caja(.05, .54, .06, '#ffffff'), wx, wy, fz + .02));
          if (rs() < .55) { g.add(at(caja(.58, .12, .16, '#b56a45'), wx, wy - .34, fz + .08)); for (let q = 0; q < 3; q++) g.add(at(bola(.07, el1(FLORES), 5), wx - .18 + q * .18, wy - .24, fz + .1)); }
          else if (f > 0 && rs() < .5) { g.add(at(caja(.8, .06, .34, '#e9dfcf'), wx, wy - .36, fz + .17), at(caja(.8, .3, .03, '#6b7a8c'), wx, wy - .2, fz + .33)); }
        }
        if (o.letrero != null) pegaLetrero(g, o.letrero, 0, Math.min(h - .3, 1.55), fz + .06, Math.min(w - .2, 2.2));
        gD.add(g); return g;
      }
      // letrero de tienda pegado al frente de una casa (en coordenadas de la casa)
      const SIGN = [];
      function pegaLetrero(g, k, x, y, z, w) { SIGN.push({ g, k, x, y, z, w }); }
      function arbol(x, z, s = 1, tipo = 'jac', dest = gD) {
        const g = new T.Group(); g.position.set(x, .16, z); g.scale.setScalar(s);
        g.add(rt(at(cil(.11, .16, 1.5, '#8a5a3c', 7), 0, .75, 0), rr(-.08, .08), 0, rr(-.08, .08)));
        const cs = tipo === 'jac' ? MOR : VERDES;
        for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + rr(0, 1); g.add(at(bola(rr(.55, .75), el1(cs), 7), Math.cos(a) * .5, 1.75 + rr(0, .4), Math.sin(a) * .45)); }
        g.add(at(bola(.7, el1(cs), 8), 0, 2.25, 0));
        dest.add(g);
        if (tipo === 'jac') for (let k = 0; k < 7; k++) { const a = rr(0, TAU), r = rr(.3, 1.3); gS.add(at(cil(.07, .07, .01, el1(MOR), 6), x + Math.cos(a) * r * s, .172, z + Math.sin(a) * r * s)); }   // florcitas caídas
      }
      function farol(x, z) { gD.add(G(at(cil(.05, .07, 2.1, '#3d4656', 8), x, 1.2, z), at(bola(.16, '#fff6c8', 8), x, 2.32, z), at(cil(.2, .05, .12, '#3d4656', 8), x, 2.46, z))); }
      function banca(x, z, ry) { const g = new T.Group(); g.position.set(x, .16, z); g.rotation.y = ry; g.add(at(caja(1.1, .08, .36, '#b9774c'), 0, .4, 0), at(caja(1.1, .3, .06, '#b9774c'), 0, .62, -.16), at(caja(.08, .4, .32, '#3d4656'), -.45, .2, 0), at(caja(.08, .4, .32, '#3d4656'), .45, .2, 0)); gD.add(g); }

      // manzana por manzana (las cosas altas van adelante: la cámara mira desde +z y lo alto tapa hacia atrás)
      MZ.forEach((m, k) => {
        const [x0, x1, z0, z1] = m, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ti = TIPO_MZ[k];
        if (ti === 'plaza') {
          gS.add(losa(cx - .5, cx + .5, z0 + AC, z1 - AC, .17, '#f1e4cd'), losa(x0 + AC, x1 - AC, cz - .45, cz + .45, .17, '#f1e4cd'));
          gD.add(at(torno([[0, 0], [1.15, 0], [1.2, .32], [1.05, .36], [.98, .2], [.22, .2], [.18, .78], [.42, .85], [.44, .94], [.12, .98], [.1, 1.3], [.18, 1.36], [0, 1.4]], '#efe6d6', 18), cx, .16, cz));
          gS.add(at(cil(.97, .97, .02, '#7fd3ee', 18), cx, .37, cz));
          for (const [ax, az] of [[-2.5, .8], [2.5, .8], [-2.6, -1.1], [2.6, -1.1]]) arbol(cx + ax, cz + az, ax < 0 ? .95 : 1.02, 'jac');
          banca(cx - 1.9, cz + 1.95, 0); banca(cx + 1.9, cz + 1.95, 0); farol(x0 + .55, z1 - .55); farol(x1 - .55, z1 - .55);
          for (let q = 0; q < 14; q++) gD.add(at(bola(.09, el1(FLORES), 5), cx + rr(-3.2, 3.2), .26, z1 - AC - rr(.1, .35)));
        } else if (ti === 'escuela') {
          // la escuela: dos pisos, con su letrero, el patio con la bandera y el portón hacia la parada
          casa(cx + .5, z0 + AC + 1.0, 5.6, 2.0, 2, 0, { muro: '#fff4d6', plano: true, zocalo: '#2f5fb8', puertaX: -1.9, letrero: 3 });
          gD.add(at(caja(5.7, .12, .16, '#2f5fb8'), cx + .5, 1.6, z0 + AC + 2.06));
          // la cancha: cemento verde con sus líneas y dos arquitos
          const kx0 = x0 + AC + .25, kx1 = x1 - AC - .25, kz0 = z0 + AC + 2.25, kz1 = z1 - AC - .2, kc = (kx0 + kx1) / 2, kzc = (kz0 + kz1) / 2;
          gS.add(losa(kx0, kx1, kz0, kz1, .17, '#5aa874'), losa(kx0 + .12, kx1 - .12, kz0 + .1, kz0 + .16, .175, '#ffffff'), losa(kx0 + .12, kx1 - .12, kz1 - .16, kz1 - .1, .175, '#ffffff'), losa(kc - .03, kc + .03, kz0 + .1, kz1 - .1, .175, '#ffffff'), at(cil(.42, .42, .01, '#ffffff', 16), kc, .175, kzc), at(cil(.36, .36, .012, '#5aa874', 16), kc, .177, kzc));
          for (const sx of [-1, 1]) { const gx = sx < 0 ? kx0 + .1 : kx1 - .1; gD.add(at(cil(.03, .03, .6, '#ffffff', 5), gx, .46, kzc - .45), at(cil(.03, .03, .6, '#ffffff', 5), gx, .46, kzc + .45), rt(at(cil(.03, .03, .9, '#ffffff', 5), gx, .76, kzc), PI / 2, 0, 0)); }
          const fx = x1 - AC - .35, fz = z0 + AC + 2.0;
          gD.add(at(cil(.045, .05, 3.2, '#cfd4dc', 8), fx, 1.75, fz));
          [['#d52b1e', 3.06], ['#f9e300', 2.8], ['#007934', 2.54]].forEach(([c, y]) => gD.add(at(caja(.8, .26, .03, c), fx - .42, y, fz)));
        } else if (ti === 'iglesia') {
          // la iglesia blanca de la esquina, con su torre de campanario adelante
          const g = new T.Group(); g.position.set(cx + .3, .16, cz + .35);
          g.add(at(caja(4.4, 2.3, 2.4, '#fffaf0', .05), 0, 1.15, 0));
          const tj = new T.Group(); tj.position.y = 2.3; tj.scale.set(1, .5, 1); const r = caja(4.6, 1.8, 1.8, '#d9603f'); r.rotation.x = PI / 4; tj.add(r); g.add(tj);
          g.add(at(caja(1.2, 4.2, 1.2, '#fffaf0', .05), -2.6, 2.1, .6), at(caja(1.3, .14, 1.3, '#efe3cc'), -2.6, 4.25, .6), at(torno([[0, 0], [.55, 0], [.5, .3], [.32, .55], [0, .68]], '#e2674a', 12), -2.6, 4.32, .6), at(cil(.03, .03, .5, '#d2b46a', 5), -2.6, 5.2, .6), at(caja(.3, .05, .05, '#d2b46a'), -2.6, 5.3, .6));
          g.add(at(caja(.5, .8, .06, '#3b3f4d'), -2.6, 3.4, 1.21), at(bola(.13, '#e0b545', 8), -2.6, 3.25, 1.16));
          g.add(at(caja(.9, 1.4, .06, '#7a4a2c'), .2, .7, 1.21), at(cil(.45, .45, .06, '#7a4a2c', 12, 1), .2, 1.4, 1.21), at(caja(1.1, 1.6, .04, '#efe3cc'), .2, .8, 1.2));
          g.children[g.children.length - 2].rotation.x = PI / 2;
          for (const wx of [-1.2, 1.4]) g.add(at(caja(.42, .7, .05, '#5c7394'), wx, 1.35, 1.22), at(caja(.54, .82, .03, '#efe3cc'), wx, 1.35, 1.205));
          // zócalo ocre, cornisa y dos macetas grandes en la puerta
          g.add(at(caja(4.46, .34, 2.46, '#e0b25a'), 0, .17, 0), at(caja(1.26, .34, 1.26, '#e0b25a'), -2.6, .17, .6), at(caja(4.5, .1, 2.5, '#efe3cc'), 0, 2.28, 0));
          for (const px of [-.55, .95]) g.add(at(cil(.2, .15, .34, '#c8693c', 9), px, .17, 1.5), at(bola(.27, el1(VERDES), 8), px, .48, 1.5), at(bola(.09, '#ff6f91', 6), px + .1, .66, 1.58));
          gD.add(g);
          // el atrio de ladrillo delante de la iglesia
          gS.add(losa(cx - 2.1, cx + 2.6, cz + 1.55, z1 - .3, .172, '#d98a5f'));
          for (let q = 0; q < 6; q++) gS.add(losa(cx - 2.1 + q * .8 + .38, cx - 2.1 + q * .8 + .42, cz + 1.55, z1 - .3, .176, '#c27449'));
          gD.add(at(caja(1.3, .1, .36, '#a8683e'), cx + 1.75, .5, z1 - .75), at(caja(.08, .34, .3, '#6b4a33'), cx + 1.2, .33, z1 - .75), at(caja(.08, .34, .3, '#6b4a33'), cx + 2.3, .33, z1 - .75));
          arbol(x1 - .6, z1 - .55, .85, 'verde'); farol(x0 + .5, z1 - .5);
        } else if (ti === 'casas') {
          // casas en fila mirando a la calle de abajo, con tiendas
          const ws = [2.3, 2.0, 2.8], ps = [1, 2, 1]; let x = x0 + .45;
          ws.forEach((w, q) => { casa(x + w / 2, z1 - AC - 1.25 - (ps[q] > 1 ? 0 : .1), w, 2.3, ps[q], 0, { letrero: q === 0 ? 0 : q === 2 ? 1 : null, plano: q === 1 }); x += w + .05; });
          for (let q = 0; q < 3; q++) gD.add(at(caja(1.6, .45, .1, el1(['#e9d6b8', '#f3e6cf'])), x0 + 1.4 + q * 2.4, .38, z0 + AC + .9));
          arbol(x0 + 1.2, z0 + AC + .5, .55, 'verde'); arbol(x1 - 1.4, z0 + AC + .6, .6, 'jac');
        } else if (ti === 'mercado') {
          // el mercado: puestos con toldos de colores y montones de fruta
          const TOL = [['#ee4545', '#ffffff'], ['#2fbf6b', '#fff3c4'], ['#ffbf1a', '#ffffff'], ['#3b9cf2', '#ffffff'], ['#ff7aa8', '#fff3c4']], FR = ['#ff9f1c', '#e63946', '#ffd23e', '#7cc24f', '#9b4dca', '#ff6b35'];
          for (let q = 0; q < 4; q++) {
            const sx = x0 + 1.25 + q * 1.78, sz = z1 - AC - 1.15, [c1, c2] = TOL[q % TOL.length];
            gD.add(at(caja(1.5, .62, .95, '#c98d5a', .08), sx, .47, sz));
            for (let f = 0; f < 6; f++) gD.add(at(bola(.13, el1(FR), 7), sx - .55 + (f % 3) * .55 + rr(-.08, .08), .86, sz - .2 + (f >> 1 & 1) * .32));
            for (const ex of [-.68, .68]) gD.add(at(cil(.035, .035, 1.6, '#8a5a3c', 6), sx + ex, 1.0, sz - .42));
            for (let f = 0; f < 5; f++) gD.add(rt(at(caja(.32, .06, 1.25, f % 2 ? c2 : c1), sx - .64 + f * .32, 1.86, sz - .05), .32, 0, 0));
          }
          for (let q = 0; q < 3; q++) gD.add(at(caja(.5, .5, .5, '#c98d5a', .1), x0 + 1 + q * 2.6, .41, z0 + AC + .5), at(bola(.2, el1(FR), 7), x0 + 1 + q * 2.6, .76, z0 + AC + .5));
        } else if (ti === 'laguna') {
          // la laguna: agua, totoras, un muellecito, patos y un bote
          const lx0 = x0 + AC + .1, lx1 = x1 - AC - .95, lz0 = z0 + AC + .1, lz1 = z1 - AC - .1, lcx = (lx0 + lx1) / 2, lcz = (lz0 + lz1) / 2;
          gS.add(at(caja(lx1 - lx0 + .3, .1, lz1 - lz0 + .3, '#d9cdb5'), lcx, .17, lcz));
          const ag = new T.Mesh(new T.PlaneGeometry(lx1 - lx0 - .1, lz1 - lz0 - .1), mAgua); ag.rotation.x = -PI / 2; ag.position.set(lcx, .225, lcz); ag.receiveShadow = true; esc.add(ag);
          for (let q = 0; q < 7; q++) gS.add(at(cil(.18, .18, .01, '#6fbf5a', 9), lx0 + rr(.6, lx1 - lx0 - .6), .23, lz0 + rr(.4, lz1 - lz0 - .4)));
          for (let q = 0; q < 6; q++) { const tx = q < 3 ? lx0 + rr(.15, .5) : lx1 - rr(.15, .5), tz = rr(lz0 + .2, lz1 - .2); for (let r = 0; r < 4; r++) gD.add(rt(at(cil(.022, .03, rr(.6, .95), '#4f8f3c', 4), tx + rr(-.15, .15), .55, tz + rr(-.15, .15)), rr(-.25, .25), 0, rr(-.25, .25))); gD.add(at(cil(.05, .05, .2, '#8a5a3c', 5), tx, .95, tz)); }
          for (const [dx, dz, c] of [[.3, .2, '#ffffff'], [.8, .55, '#ffffff'], [1.15, .3, '#ffd23e'], [-1.2, -.3, '#ffffff']]) { const px = lcx + dx, pz2 = lcz + dz; gD.add(at(caja(.28, .16, .38, c, .45), px, .3, pz2), at(bola(.1, c, 7), px, .48, pz2 + .15), at(caja(.07, .05, .1, '#ff9a2e'), px, .47, pz2 + .27)); }
          gD.add(rt(at(caja(.62, .22, 1.2, '#e2412f', .4), lcx - .7, .3, lcz + .55), 0, .5, 0), rt(at(caja(.5, .05, 1.0, '#ffe7c4'), lcx - .7, .4, lcz + .55), 0, .5, 0));
          gD.add(at(caja(.8, .08, 1.5, '#b9774c'), lx1 - .5, .3, lz1 - .75));
          arbol(lx0 + .2, z0 + AC + .1, .7, 'verde');
        }
      });
      // la fila de casas de arriba (aquí espera la gente de la Plaza): pueden ser altas, detrás no hay calle
      { let x = XA - 7; let q = 0; while (x < XB + 7) { const w = rr(2.2, 3.4), ps = rs() < .45 ? 3 : 2; casa(x + w / 2, ZA - AC - 1.95 - rr(0, .25), w, 2.6, ps, 0, { letrero: Math.abs(x + w / 2 - 6) < 1.8 && q++ === 0 ? 2 : null }); x += w + rr(.05, .5); } }
      for (const ax of [-15, -9, 9.5, 15.5]) arbol(ax, ZA - AC - 3.4, 1.15, 'jac');
      // los lados: casas de un piso de perfil, y árboles
      for (let z = ZA - .2; z < ZB; z += rr(3, 3.8)) { casa(XA - AC - 1.4, z + 1.4, 2.4, 2.2, 1 + (rs() < .4 ? 1 : 0), PI / 2); casa(XB + AC + 1.4, z + 1.4, 2.4, 2.2, 1 + (rs() < .4 ? 1 : 0), -PI / 2); }
      // abajo: solo cosas bajitas (taparían la calle): una pared de adobe con macetas, quioscos y árboles lejos
      gFr.add(at(caja(XB - XA + 20, .5, .3, '#e8c9a0', .2), 0, .41, ZB + AC + .6));
      for (let x = XA - 8; x < XB + 8; x += 1.3) gFr.add(at(cil(.16, .12, .26, '#c8693c', 8), x, .79, ZB + AC + .6), at(bola(.17, el1(VERDES), 7), x, 1.0, ZB + AC + .6), at(bola(.07, el1(FLORES), 5), x + .06, 1.13, ZB + AC + .66));
      for (let x = XA - 6; x < XB + 8; x += rr(4, 6)) arbol(x, ZB + AC + rr(3.4, 5), rr(.9, 1.15), rs() < .5 ? 'jac' : 'verde', gFr);
      // las paradas: casita con techo de su color, banca y poste con el disco
      const BALIZA = [];
      PAR.forEach((s, k) => {
        const g = new T.Group(), o = MA + 1.15;   // o: distancia del centro de la calle al refugio (detrás de la gente, para que el techo no la tape)
        if (s.eje === 0) { g.position.set(s.x, .16, s.z + s.lado * o); g.rotation.y = s.lado < 0 ? 0 : PI; } else { g.position.set(s.x + s.lado * o, .16, s.z); g.rotation.y = s.lado < 0 ? PI / 2 : -PI / 2; }
        // en su sistema: mira hacia +z (la calle)
        for (const ex of [-1.2, 1.2]) g.add(at(cil(.05, .05, 1.9, '#5a6474', 7), ex, .95, -.16));
        g.add(at(caja(2.8, .12, .62, s.c, .3), 0, 1.92, .02), at(caja(2.6, 1.1, .04, '#cfe6f2'), 0, 1.0, -.2), at(caja(1.6, .07, .28, '#b9774c'), 0, .44, -.04), at(caja(.07, .42, .22, '#5a6474'), -.7, .22, -.04), at(caja(.07, .42, .22, '#5a6474'), .7, .22, -.04));
        g.add(at(cil(.045, .045, 2.7, '#5a6474', 7), 1.6, 1.35, .1));
        gD.add(g);
        g.updateMatrixWorld(true);
        // el nombre en el borde del techo (hacia la calle) y el disco flotando arriba del poste
        v3.set(0, 1.92, .34).applyMatrix4(g.matrixWorld); const nx = Math.round(Math.cos(g.rotation.y)), nz = -Math.round(Math.sin(g.rotation.y));
        const fx = Math.sin(g.rotation.y), fz = Math.cos(g.rotation.y);
        pega(v3.x + fx * .01, v3.y, v3.z + fz * .01, nx * 2.0, 0, nz * 2.0, 0, .5, 0, [(k % 2) * 256 + 4, 256 + (k >> 1) * 64 + 4, (k % 2) * 256 + 252, 256 + (k >> 1) * 64 + 60]);
        v3.set(1.6, 3.05, .1).applyMatrix4(g.matrixWorld);
        const tx = tAtl.clone(); tx.offset.set(k * .25, .75); tx.repeat.set(.25, .25); tx.needsUpdate = true; texs.push(tx);
        const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true })); sp.position.copy(v3); sp.scale.setScalar(1.25); sp.renderOrder = 2; esc.add(sp);
        BALIZA.push({ sp, y: v3.y, k: 0, onda: 0 });
      });
      // letreros de las tiendas
      for (const L of SIGN) { L.g.updateMatrixWorld(true); v3.set(L.x, L.y, L.z).applyMatrix4(L.g.matrixWorld); const ry = L.g.rotation.y, ux = Math.cos(ry), uz = -Math.sin(ry); pega(v3.x, v3.y, v3.z, ux * L.w, 0, uz * L.w, 0, L.w / 4, 0, [(L.k % 2) * 256 + 4, 384 + (L.k >> 1) * 64 + 6, (L.k % 2) * 256 + 252, 384 + (L.k >> 1) * 64 + 58]); }

      // lo lejano: el cerro con el Cristo, más casitas y la cordillera (solo se ve al empezar y en el podio)
      {
        const cerro = bola(1, '#9fbf6a', 24); cerro.scale.set(30, 17, 17); cerro.position.set(10, -1.5, -52); gF.add(cerro);
        const lomo = bola(1, '#b3c97a', 18); lomo.scale.set(22, 10, 13); lomo.position.set(-14, -1.5, -50); gF.add(lomo);
        for (let q = 0; q < 9; q++) gF.add(at(caja(1.6, .1, .35, '#e9dcc0'), 10 + (q % 2 ? 2.2 : -2.2) * (1 - q / 9), 2 + q * 1.5, -40 + q * -.6));
        const cr = new T.Group(); cr.position.set(10, 14.8, -52);
        cr.add(at(caja(2.2, 1.6, 2.2, '#ece2cc', .1), 0, .8, 0), at(caja(1.5, 1.4, 1.5, '#d8ccb1', .1), 0, 2.2, 0));
        cr.add(at(torno([[0, 0], [.85, 0], [.6, 2.8], [.42, 4.2], [0, 4.4]], '#fffaf0', 14), 0, 2.9, 0), at(caja(5.2, .5, .5, '#fffaf0', .3), 0, 6.6, 0), at(bola(.42, '#fffaf0', 12), 0, 7.4, 0));
        gF.add(cr);
        const CORD = ['#a3a9d8', '#98a1d1', '#aeb3de', '#8f99c9'];
        for (let q = 0; q < 14; q++) { const x = -210 + q * 32 + rr(-9, 9), h = rr(34, 58), r = rr(30, 44), z = -175 - rr(0, 35), m = cono(r, h, el1(CORD), 6); m.rotation.y = rr(0, 1); m.scale.z = .6; gF.add(at(m, x, h / 2 - 2, z)); if (h > 42) { const nv = cono(r * .3, h * .3, '#f7f9fd', 6); nv.rotation.y = m.rotation.y; nv.scale.z = .6; gF.add(at(nv, x, h - 2 - h * .15 + .3, z)); } }
        // más ciudad alrededor, sencilla
        for (let q = 0; q < 46; q++) {
          const x = rr(-70, 70), z = rr(-46, -20); if (Math.abs(x - 10) < 22 && z < -30) continue;
          const w = rr(2.5, 4.5), h = rr(2.5, 6), d = rr(2.5, 4);
          gF.add(at(caja(w, h, d, el1(MUROS)), x, h / 2, z)); const r = cono(Math.SQRT1_2, 1, el1(TEJAS), 4); r.rotation.y = PI / 4; r.scale.set(w + .3, 1.2, d + .3); r.position.set(x, h + .6, z); gF.add(r);
        }
        for (let q = 0; q < 26; q++) { const x = rr(-70, 70), z = rr(-48, -20); if (Math.abs(x - 10) < 22 && z < -30) continue; gF.add(at(bola(rr(1.4, 2.2), el1(rs() < .4 ? MOR : VERDES), 8), x, rr(2.4, 3.5), z)); }
      }
      gS.add(losa(-150, 150, -170, 70, -.03, '#e4d2ae'));
      const mSuelo = malla(gS, mSueloM, false), mDeco = malla(gD, mMate, true), mFondo = malla(gF, mMate, false), mFrente = malla(gFr, mMate, true);
      mSuelo.castShadow = false; mSuelo.renderOrder = 2; mFondo.receiveShadow = false;   // el suelo al final: lo que ya está tapado no se pinta
      const gQ = new T.BufferGeometry(); gQ.setAttribute('position', new T.Float32BufferAttribute(QP, 3)); gQ.setAttribute('normal', new T.Float32BufferAttribute(QN, 3)); gQ.setAttribute('uv', new T.Float32BufferAttribute(QU, 2));
      const mQ = new T.MeshStandardMaterial({ map: tAtl, transparent: true, alphaTest: .04, roughness: .7, envMapIntensity: .4, polygonOffset: true, polygonOffsetFactor: -2 }); propios.push(mQ);
      const letreros = new T.Mesh(gQ, mQ); letreros.receiveShadow = true; esc.add(letreros);
      const nubes = []; for (let q = 0; q < 5; q++) { const nb = MINI.nube(X.K, rr(3.2, 5)); nb.position.set(-110 + q * 52 + rr(-10, 10), rr(34, 46), -95 - rr(0, 30)); esc.add(nb); nubes.push(nb); }

      /* ---------- los trufis ---------- */
      function trufiGeo(cb, cl = '#ffc93d') {
        const g = new T.Group();
        g.add(at(caja(1.68, 1.42, 3.5, '#fdfbf5', .2), 0, 1.2, 0), at(caja(1.71, .44, 3.53, cb, .2), 0, .84, 0), at(caja(1.71, .07, 3.53, cb), 0, 1.2, 0));
        g.add(at(caja(1.72, .46, 2.3, '#3c4a5c', .3), 0, 1.5, -.3), at(caja(1.36, .5, .1, '#3c4a5c', .3), 0, 1.5, 1.73), at(caja(1.26, .4, .1, '#3c4a5c', .3), 0, 1.5, -1.73));
        g.add(at(caja(1.0, .08, .02, '#ffffff'), 0, 1.68, 1.79));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rt(at(cil(.37, .37, .3, '#2a2a30', 12), sx * .79, .37, sz * 1.08), 0, 0, PI / 2), rt(at(cil(.18, .18, .32, '#cfd4dc', 10), sx * .8, .37, sz * 1.08), 0, 0, PI / 2));
        g.add(at(caja(.84, .27, .5, cl, .35), 0, 2.04, .98));
        if (cl !== '#ffc93d') g.add(at(caja(.62, .06, .52, '#ffffff', .3), 0, 2.2, .98));
        g.add(at(caja(1.5, .18, .14, '#cfd4dc', .4), 0, .55, 1.77), at(caja(1.5, .18, .14, '#cfd4dc', .4), 0, .55, -1.77));
        for (const sx of [-1, 1]) g.add(at(caja(.32, .2, .06, '#fff3b0', .4), sx * .56, .86, 1.77), at(caja(.26, .16, .06, '#ff5a4a', .4), sx * .6, .86, -1.77), at(caja(.07, .17, .14, '#3c4a5c'), sx * .9, 1.32, 1.42));
        for (const sx of [-1, 1]) g.add(at(caja(.06, .08, 1.5, '#cfd4dc'), sx * .62, 1.98, -.8));
        for (const z of [-.12, -.8, -1.48]) g.add(at(caja(1.3, .05, .06, '#cfd4dc'), 0, 1.97, z));
        g.add(at(cil(.36, .36, .05, '#2b3442', 14), 0, 1.93, .3));
        return fundeGeo(g);
      }
      const gAnillo = (() => {
        const pos = [], N = 56; for (let i = 0; i <= N; i++) { const a = i / N * TAU, c = Math.cos(a), s = Math.sin(a), e = (x, z) => { const k = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), -.25); return [c * k * x, 0, s * k * z]; }; pos.push(...e(1.08, 2.02), ...e(1.3, 2.24)); }
        const idx = []; for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      })();
      const mAnillo = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .92, depthWrite: false, side: T.DoubleSide, toneMapped: false }); propios.push(gAnillo, mAnillo);
      const anillos = new T.InstancedMesh(gAnillo, mAnillo, n); anillos.renderOrder = 1; anillos.frustumCulled = false; esc.add(anillos);
      // los bultos del techo (aguayos del color de la parada a la que va cada pasajero)
      const gBulto = fundeGeo(G(at(caja(.5, .3, .44, '#ffffff', .3), 0, 0, 0), at(caja(.52, .07, .46, '#b7b7b7'), 0, .02, 0), at(caja(.07, .32, .46, '#d6d6d6'), 0, 0, 0)));
      const bultos = new T.InstancedMesh(gBulto, mLiso, n * CAP); bultos.castShadow = true; bultos.frustumCulled = false; propios.push(gBulto); esc.add(bultos);
      for (let i = 0; i < n * CAP; i++) { bultos.setMatrixAt(i, mz); bultos.setColorAt(i, col.set('#ffffff')); }
      const SLOT = [[-.32, -.48], [.32, -.48], [-.32, -1.12], [.32, -1.12]];
      const PV = P.map(p => {
        const g = new T.Group(), cu = new T.Group(), geo = trufiGeo(p.j.col, EQ ? (MINI.EQUIPOS ? MINI.EQUIPOS[EQ[p.i]].col : ['#2f7de1', '#e5484d'][EQ[p.i]]) : undefined), cuerpo = new T.Mesh(geo, mLiso), fig = X.figura(p.j), FS = .6;
        cuerpo.castShadow = true; cuerpo.receiveShadow = true; propios.push(geo);
        fig.scale.setScalar(FS); const alto = (fig.H || 1.8) * FS; fig.position.set(0, RY - alto * .5, .3); fig.traverse(o => { if (o.isMesh) o.castShadow = true; });
        cu.add(cuerpo, fig); g.add(cu); g.position.set(p.x, 0, p.z); g.rotation.y = p.h; esc.add(g);
        anillos.setColorAt(p.i, col.set(p.j.col));
        return { g, cu, fig, alto, y: 0, vy: 0, sq: 0, vsq: 0, pit: 0, rol: 0, vAnt: 0, hAnt: p.h, gesto: '', bul: [0, 0, 0, 0].map(() => ({ s: 0, t: 0, c: new T.Color(), on: false })), festeja: 0, humo: 0, tFr: 0 };
      });
      anillos.instanceColor.needsUpdate = true;
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };

      /* ---------- la gente: piezas en mallas compartidas (una llamada por pieza para todos) ---------- */
      const NG = 44, PIEL = ['#f2c7a5', '#d9a27c', '#b97c55', '#8f5a3a'], PELO = ['#2a1d17', '#3b2a22', '#5a3b28', '#1d1a1a'], PANT = ['#3e4a63', '#4a4f63', '#5b4636', '#2f3b52'];
      const pg = (g, x, y, z) => { g.translate(x, y, z); return g; };
      const gPier = pg(new T.BoxGeometry(.25, .34, .16), 0, .17, 0), gCuer = pg(KIT.rboxGeo(.4, .38, .27, .08, 1), 0, .52, 0), gCab = pg(new T.SphereGeometry(.175, 10, 7), 0, .87, 0);
      const gPelo = pg(new T.SphereGeometry(.19, 10, 4, 0, TAU, 0, PI * .56), 0, .885, -.012), gBraz = pg(new T.BoxGeometry(.1, .32, .1), 0, -.14, 0), gMoch = pg(KIT.rboxGeo(.36, .36, .2, .07, 1), 0, .58, -.22);
      const gFald = new T.LatheGeometry([[0, .06], [.35, .06], [.36, .1], [.34, .14], [.24, .42], [.19, .5], [0, .5]].map(q => new T.Vector2(q[0], q[1])), 10);
      const gBomb = new T.LatheGeometry([[0, 1.02], [.19, 1.025], [.19, 1.045], [.12, 1.05], [.11, 1.1], [.09, 1.17], [0, 1.18]].map(q => new T.Vector2(q[0], q[1])), 8);
      const gTren = (() => { const a = pg(new T.CylinderGeometry(.04, .03, .4, 6), -.11, .66, -.12), b = pg(new T.CylinderGeometry(.04, .03, .4, 6), .11, .66, -.12), g = new T.BufferGeometry(), pa = [...a.toNonIndexed().attributes.position.array, ...b.toNonIndexed().attributes.position.array]; g.setAttribute('position', new T.Float32BufferAttribute(pa, 3)); g.computeVertexNormals(); a.dispose(); b.dispose(); return g; })();
      const gGorr = (() => { const a = new T.SphereGeometry(.205, 10, 4, 0, TAU, 0, PI * .5); a.translate(0, .9, 0); const b = new T.BoxGeometry(.3, .03, .2); b.translate(0, .92, .17); const g = new T.BufferGeometry(), A = a.toNonIndexed(), B = b.toNonIndexed(); g.setAttribute('position', new T.Float32BufferAttribute([...A.attributes.position.array, ...B.attributes.position.array], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([...A.attributes.normal.array, ...B.attributes.normal.array], 3)); [a, b, A, B].forEach(q => q.dispose()); return g; })();
      const mGente = s4(new T.MeshStandardMaterial({ roughness: .62, envMapIntensity: .5 })), mBomb = s4(new T.MeshStandardMaterial({ color: '#3b2a22', roughness: .5, envMapIntensity: .5 }));
      propios.push(gPier, gCuer, gCab, gPelo, gBraz, gMoch, gFald, gBomb, gTren, gGorr, mGente, mBomb);
      const im = (g, m, k = 1, color = true) => { const x = new T.InstancedMesh(g, m, NG * k); x.castShadow = true; x.frustumCulled = false; for (let i = 0; i < NG * k; i++) { x.setMatrixAt(i, mz); if (color) x.setColorAt(i, col.set('#ffffff')); } esc.add(x); return x; };
      const IG = { pier: im(gPier, mGente), cuer: im(gCuer, mGente), cab: im(gCab, mGente), pelo: im(gPelo, mGente), braz: im(gBraz, mGente, 2), moch: im(gMoch, mGente), fald: im(gFald, mGente), bomb: im(gBomb, mBomb, 1, false), tren: im(gTren, mGente), gorr: im(gGorr, mGente) };
      const GV = []; for (let i = 0; i < NG; i++) GV.push({ i, on: false, id: -1, tipo: 0, est: '', x: 0, z: 0, y: 0, yaw: 0, s: 1, t: 0, tx: 0, tz: 0, vy: 0, dest: 0, ph: Math.random() * 9, mano: 0, p: null, s0: 0, fz: 0, fx: 0 });
      const porId = new Map();
      function pinta(g, q) {
        const i = g.i, d = PAR[q.dest].c;
        IG.cuer.setColorAt(i, col.set(d)); IG.braz.setColorAt(i * 2, col); IG.braz.setColorAt(i * 2 + 1, col);
        IG.fald.setColorAt(i, col.set(d).offsetHSL(0, 0, .06)); IG.cab.setColorAt(i, col.set(PIEL[q.piel])); IG.pelo.setColorAt(i, col.set(PELO[q.pelo])); IG.tren.setColorAt(i, col);
        IG.pier.setColorAt(i, col.set(q.tipo === 0 ? PIEL[q.piel] : PANT[q.pelo])); IG.gorr.setColorAt(i, col.set(d).offsetHSL(0, 0, -.04)); IG.moch.setColorAt(i, col.set(d).offsetHSL(0, .05, .1));
        for (const k in IG) if (IG[k].instanceColor) IG[k].instanceColor.needsUpdate = true;
      }
      function nueva(q, est, x, z) {
        let g = null; for (const o of GV) if (!o.on) { g = o; break; }
        if (!g) { let mx = -1; for (const o of GV) if (o.est === 'va' && o.t > mx) { mx = o.t; g = o; } if (!g) return null; porId.delete(g.id); }
        Object.assign(g, { on: true, cero: false, id: q.id, tipo: q.tipo, est, x, z, y: 0, t: 0, s: q.tipo === 3 ? 1.12 : 1.4, s0: 0, vy: 0, dest: q.dest, mano: 0, p: null, st: 0 });
        porId.set(q.id, g); pinta(g, q); return g;
      }
      // dónde espera cada uno: en la vereda de su parada, en fila
      const LG = [0, 0], lugar = (s, k, nq) => {
        const fila = k >= 7 ? 1 : 0, kk = fila ? k - 7 : k, m = fila ? nq - 7 : Math.min(nq, 7), off = (kk - (m - 1) / 2) * .74, dl = MA + .42 + fila * .6;
        if (s.eje === 0) { LG[0] = s.x + off; LG[1] = s.z + s.lado * dl; } else { LG[0] = s.x + s.lado * dl; LG[1] = s.z + off; } return LG;
      };
      const mira = s => s.eje === 0 ? (s.lado < 0 ? 0 : PI) : (s.lado < 0 ? PI / 2 : -PI / 2);
      // la puerta del trufi del lado de la vereda de la parada
      function puerta(p, s, out) {
        const ch2 = Math.cos(p.h), sh = Math.sin(p.h);
        let best = 0, bd = 1e9; for (const lx of [-.98, .98]) { const x = p.x + lx * ch2 + .35 * sh, z = p.z - lx * sh + .35 * ch2, d = s.eje === 0 ? Math.abs(z - (s.z + s.lado * 3)) : Math.abs(x - (s.x + s.lado * 3)); if (d < bd) { bd = d; best = lx; } }
        out[0] = p.x + best * ch2 + .35 * sh; out[1] = p.z - best * sh + .35 * ch2; return out;
      }
      const PU = [0, 0];
      for (let s = 0; s < NP; s++) PQ[s].forEach((q, k) => { const L = lugar(PAR[s], k, PQ[s].length), g = nueva(q, 'espera', L[0], L[1]); if (g) { g.s0 = 1; g.yaw = mira(PAR[s]); g.st = s; } });

      /* ---------- perros, el carrito, monedas y letreritos ---------- */
      const perroGeo = (c1, c2) => fundeGeo(G(at(caja(.34, .3, .72, c1, .35), 0, .5, 0), at(caja(.3, .3, .32, c1, .4), 0, .74, .42), at(caja(.18, .14, .18, c2, .4), 0, .7, .62), at(bola(.045, '#2a1d17', 6), 0, .74, .72), at(caja(.08, .2, .12, c2, .3), -.14, .86, .38), at(caja(.08, .2, .12, c2, .3), .14, .86, .38),
        at(caja(.09, .32, .09, c1), -.12, .16, .25), at(caja(.09, .32, .09, c1), .12, .16, .25), at(caja(.09, .32, .09, c1), -.12, .16, -.25), at(caja(.09, .32, .09, c1), .12, .16, -.25), rt(at(caja(.06, .06, .3, c1), 0, .7, -.44), .7, 0, 0), at(caja(.25, .18, .12, '#ffffff', .3), 0, .48, .32)));
      const PRV = PERROS.map((d, k) => { const gg = perroGeo(k ? '#3a3330' : '#c98a4b', k ? '#ffffff' : '#9a6232'); const m = new T.Mesh(gg, mLiso); m.castShadow = true; m.visible = false; m.rotation.order = 'YXZ'; esc.add(m); propios.push(gg); return { m, yaw: 0, y: 0 }; });
      const carGeo = fundeGeo(G(at(caja(1.05, .62, .72, '#fffaf0', .2), 0, .62, 0), at(caja(1.07, .14, .74, '#ff7aa8'), 0, .55, 0), at(caja(.98, .06, .66, '#cfd4dc', .4), 0, .96, 0),
        rt(at(cil(.2, .2, .1, '#3a3d45', 10), -.4, .2, .3), 0, 0, PI / 2), rt(at(cil(.2, .2, .1, '#3a3d45', 10), .4, .2, .3), 0, 0, PI / 2), rt(at(cil(.2, .2, .1, '#3a3d45', 10), 0, .2, -.32), 0, 0, PI / 2),
        at(cil(.025, .025, 1.25, '#6b7a8c', 6), 0, 1.5, 0), at(cono(.85, .38, '#ff7aa8', 8), 0, 2.15, 0), at(cono(.5, .24, '#ffe27a', 8), 0, 2.3, 0), at(bola(.07, '#ffffff', 6), 0, 2.43, 0),
        at(caja(.8, .05, .05, '#6b7a8c'), 0, .95, -.48),
        // el heladero (sombrero blanco, mandil) empujando desde atrás
        at(caja(.22, .38, .16, '#4a4f63'), 0, .19, -.78), at(caja(.34, .36, .24, '#ffffff', .25), 0, .55, -.78), at(bola(.17, '#d9a27c', 10), 0, .88, -.78), at(cil(.17, .17, .16, '#ffffff', 10), 0, 1.07, -.78),
        at(caja(.08, .08, .34, '#ffffff'), -.2, .62, -.6), at(caja(.08, .08, .34, '#ffffff'), .2, .62, -.6)));
      const carro = new T.Mesh(carGeo, mLiso); carro.castShadow = true; esc.add(carro); propios.push(carGeo);
      const gMon = new T.CylinderGeometry(.17, .17, .05, 16); gMon.rotateX(PI / 2); propios.push(gMon);
      const monM = new T.InstancedMesh(gMon, mOro, 24); monM.frustumCulled = false; monM.castShadow = true; esc.add(monM); for (let i = 0; i < 24; i++) monM.setMatrixAt(i, mz);
      const MON = []; for (let i = 0; i < 24; i++) MON.push({ on: false, t: 0, x0: 0, y0: 0, z0: 0, p: null, val: 0, d: .45 });
      const escribe = (cv, s, fg) => { const c = cv.getContext('2d'); c.clearRect(0, 0, 256, 112); c.font = '600 ' + (s.length > 3 ? 60 : 84) + 'px Fredoka, Nunito, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 17; c.strokeStyle = '#3b2414'; c.strokeText(s, 128, 60); c.fillStyle = fg; c.fillText(s, 128, 60); };
      function texto(s, fg = '#ffffff') {
        const k = s + fg; let tx = texs.find(q => q.userData.k === k); if (tx) return tx;
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 112; escribe(cv, s, fg);
        tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.userData = { k, s, fg }; texs.push(tx); return tx;
      }
      const flot = []; for (let i = 0; i < 14; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: texto('+1', '#ffd84a'), transparent: true, depthTest: false, depthWrite: false })); sp.visible = false; sp.renderOrder = 6; esc.add(sp); flot.push({ sp, v: 0, x: 0, y: 0, z: 0, s: 1, dur: 1 }); }
      [['+2', '#ffd84a'], ['+3', '#ffd84a'], ['+4', '#ffd84a'], ['+6', '#ffd84a'], ['+8', '#ffd84a'], ['¡Lleno!'], ['¡Guau!'], ['¡Bache!'], ['¡Uyyy!'], ['¡Ey!']].forEach(a => texto(a[0], a[1]));
      if (X.renderer && X.renderer.initTexture) texs.forEach(q => X.renderer.initTexture(q));
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (cerrado) return; for (const q of texs) if (q.userData && q.userData.s) { escribe(q.image, q.userData.s, q.userData.fg); q.needsUpdate = true; } });
      let ifl = 0;
      function flota(x, y, z, s, fg, esc2 = 1, dur = 1) { const f = flot[ifl]; ifl = (ifl + 1) % flot.length; f.sp.material.map = texto(s, fg); f.x = x; f.y = y; f.z = z; f.v = f.dur = dur; f.s = esc2; f.sp.visible = true; f.dueno = -1; return f; }
      const sumaF = [];   // por trufi: el "+N" que está subiendo, para ir sumando en vez de encimar otro
      // ondas en el suelo (al frenar en una parada, al cobrar)
      const ondas = []; for (let i = 0; i < 6; i++) { const m = new T.Mesh(new T.RingGeometry(.86, 1, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 1; esc.add(m); ondas.push({ m, v: 0, d: 1, r: 1 }); }
      let io = 0;
      function onda(x, z, r, c, d = .5) { const o = ondas[io]; io = (io + 1) % ondas.length; o.m.position.set(x, .05, z); o.m.material.color.set(c); o.v = o.d = d; o.r = r; o.m.visible = true; }

      /* ---------- marcador, reloj y letreros (no hay en la demostración del menú) ---------- */
      let hud = null, reloj = null, relojN = null, brillo = null, cartelE = null; const fichas = [], totE = [];
      if (conDom) {
        if (!usos++) { hoja = MINI.el('style', null, CSS, document.head); }
        X.dom.classList.add('tf-raiz');
        brillo = MINI.el('div', 'tf-brillo', null, X.dom);
        hud = MINI.el('div', 'tf-hud', null, X.dom); hud.hidden = true;
        const lados = [MINI.el('div', 'tf-lado', null, hud)]; reloj = MINI.el('div', 'tf-reloj', null, hud); reloj.innerHTML = SVG.reloj; relojN = MINI.el('b', null, String(DUR), reloj); lados.push(MINI.el('div', 'tf-lado', null, hud));
        if (EQ) { hud.classList.add('tf-eqs'); lados.forEach((l, e) => { l.classList.add('tf-eq' + e); const tt = MINI.el('span', 'tf-tot', null, l); tt.innerHTML = SVG.moneda; totE[e] = MINI.el('b', null, '0', tt); if (e) l.prepend(tt); }); }
        jug.forEach((j, i) => {
          const c = MINI.el('div', 'tf-j', null, lados[EQ ? EQ[i] : i < Math.ceil(n / 2) ? 0 : 1]); c.style.setProperty('--c', j.col); if (EQ && EQ[i] === 0) lados[0].insertBefore(c, totE[0].parentNode);
          const cor = MINI.el('i', 'tf-cor', null, c); cor.innerHTML = SVG.corona; MINI.el('i', 'tf-pto', null, c); MINI.el('b', null, j.n, c);
          const m = MINI.el('span', 'tf-mon', null, c); m.innerHTML = SVG.moneda; const num = MINI.el('b', 'tf-num', '0', m);
          const asi = MINI.el('span', 'tf-asi', null, c), as = []; for (let k = 0; k < CAP; k++) as.push(MINI.el('i', null, null, asi));
          const cd = MINI.el('span', 'tf-cd', null, c), rel = MINI.el('i', null, null, cd);
          fichas.push({ c, num, as, rel, v: 0, cod: -1, k: -1 });
        });
      }
      function cartel(txt, sub, clase) { if (!conDom) return; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'tf-cartel' + (clase ? ' ' + clase : ''), null, X.dom); MINI.el('b', null, txt, cartelE); if (sub) MINI.el('span', null, sub, cartelE); }
      function marcador() {
        let l = null, m = 0, emp = false; for (const p of P) { if (p.mon > m) { m = p.mon; l = p; emp = false; } else if (p.mon === m) emp = true; }
        lider = emp ? null : l;
        if (EQ) { const a = monEq(0), b = monEq(1); [a, b].forEach((v, e) => { if (totE[e] && totE[e].textContent !== String(v)) totE[e].textContent = v; }); lider = null; hud.querySelectorAll('.tf-lado').forEach((x, e) => x.classList.toggle('tf-gana', (e ? b > a : a > b))); }
        P.forEach((p, i) => {
          const f = fichas[i]; if (!f) return; f.c.classList.toggle('tf-lider', p === lider);
          if (f.v !== p.mon) { f.v = p.mon; f.num.textContent = p.mon; f.c.classList.remove('tf-mas'); void f.num.offsetWidth; f.c.classList.add('tf-mas'); }
        });
      }
      function asientos() {
        for (let i = 0; i < n; i++) {
          const f = fichas[i]; if (!f) continue; const p = P[i]; let cod = 0;
          for (let k = 0; k < CAP; k++) cod = cod * 5 + (p.as[k] ? p.as[k].dest + 1 : 0);
          if (cod !== f.cod) { f.cod = cod; for (let k = 0; k < CAP; k++) { const q = p.as[k], e = f.as[k]; e.classList.toggle('tf-on', !!q); e.style.setProperty('--d', q ? PAR[q.dest].c : ''); } }
          const k = Math.round((p.cd > 0 ? 1 - p.cd / TUR_CD : 1) * 20) / 20; if (k !== f.k) { f.k = k; f.rel.style.transform = 'scaleX(' + k + ')'; }
        }
      }

      /* ---------- cámara: todo el barrio a la vista ---------- */
      const JG = { d: 70, x: 0, y: 0, z: 0, az: 0, el: EL }, m = { az: 0, el: EL, d: 70, x: 0, y: 0, z: 0 }, co = Object.assign({}, m);
      let tEnc = 0;
      // Lo más cerca posible con todo el barrio en la zona libre (debajo del marcador y fuera de los botones). En el celular parado
      // el barrio es angosto para la pantalla: la cámara se pone de costado y casi desde arriba, y lo largo del barrio va hacia arriba.
      function encuadra() {
        const par = MINI.forma(W, Hh) < .4;
        cam.fov = par ? 34 : cam.aspect < 1.3 ? 38 : 30; cam.updateProjectionMatrix();
        const pts = [[XA - .5, 0, ZB + .9], [XB + .5, 0, ZB + .9], [XA - .5, 0, ZA - .4], [XB + .5, 0, ZA - .4], [XA - .3, 1.25, ZA - MA - .1], [XB + .3, 1.25, ZA - MA - .1], [XA - .3, 1.25, ZB], [XB + .3, 1.25, ZB]];
        const mg = conDom ? MINI.margenes(X.dom, { hud: '.tf-hud', tactil: X.ent.humanos }) : { arr: 8, aba: 8, izq: 6, der: 6 };
        if (par && conDom) mg.aba = MINI.margenes(X.dom, { hud: '.tf-hud' }).aba + 26;   // parado: el barrio baja hasta abajo (el botón solo tapa la esquina de una calle)
        Object.assign(JG, MINI.encuadre(cam, pts, { az: par ? PI / 2 : 0, el: par ? 1.2 : EL, W, H: Hh, margen: mg })); azCam = JG.az;
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .6; cam.position.y += (Math.random() - .5) * sac * .4; cam.position.z += (Math.random() - .5) * sac * .4; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      function camara(dt) {
        if (fase === 'podio') return;
        let vel = 2.2;
        tEnc -= dt; if (tEnc <= 0) { tEnc = .5; encuadra(); }
        if (fase === 'intro') { m.az = Math.sin(tv * .16 - .5) * .22; m.el = .2; m.d = JG.d * (JG.az ? 1.3 : 1.05); m.x = 0; m.y = 4; m.z = -16; vel = 4; }
        else {
          m.az = JG.az; m.el = JG.el; m.d = JG.d; m.x = JG.x; m.y = JG.y; m.z = JG.z; vel = fase === 'cuenta' ? 1.7 : 3;
          if (fase === 'remate' && tRem > 1.1 && ganador) { m.x = ganador.x * .75 + Math.sin(JG.az) * .6; m.z = ganador.z + Math.cos(JG.az) * .6; m.y = 1; m.d = Math.max(16, JG.d * .38); m.el = .82; vel = 2; }
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (m.el - co.el) * k; co.d += (m.d - co.d) * k; co.x += (m.x - co.x) * k; co.y += (m.y - co.y) * k; co.z += (m.z - co.z) * k; co.az += angdif(co.az, m.az) * k;
        pose();
      }

      /* ---------- música: un huayñito propio, de quena y bombo, que se apura en la hora pico ---------- */
      const BAJO = [110, 110, 146.8, 110, 130.8, 130.8, 98, 110], MEL = [880, 784, 659.3, 784, 880, 1046.5, 880, 784, 659.3, 587.3, 659.3, 784, 659.3, 587.3, 523.3, 440];
      function musica(dt) {
        if (fase !== 'juego') return; tComp -= dt; if (tComp > 0) return; if (tComp < -.5) tComp = 0;
        tComp += pico ? .155 : .2; const k = comp++;
        if (k % 2 === 0) { const f = BAJO[(k >> 1) % 8] * (pico ? 1.122 : 1); son.tono(f, f * .98, .18, 'triangle', .05); }
        if (k % 4 === 0) son.tono(95, 45, .12, 'sine', .07);
        if (k % 4 === 2) son.ruido(.05, 2600, 1800, .018, 1.2);
        if (k % 2 === 1 || pico) { const f = MEL[(k >> (pico ? 0 : 1)) % 16] * (pico ? 1.122 : 1); if (k % 8 !== 7) son.tono(f, f * 1.004, pico ? .12 : .16, 'sine', .018); }
      }

      /* ---------- podio: pilas de monedas en la calle de abajo, frente al mercado ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); pod.g.position.set(0, 0, ZS[2] + .9);
        if (hud) hud.hidden = true; if (brillo) brillo.classList.remove('tf-on'); if (cartelE) { cartelE.remove(); cartelE = null; }
        if (X.dom) X.dom.classList.add('tf-podio');
        P.forEach((p, i) => { pon(i, 0, 0, false); PV[i].g.visible = false; });
        anillos.visible = bultos.visible = monM.visible = carro.visible = mFrente.visible = false; PRV.forEach(o => o.m.visible = false); for (const k in IG) IG[k].visible = false; BALIZA.forEach(b => b.sp.visible = false); flot.forEach(f => { f.sp.visible = false; f.v = 0; });
        const xs = [[-1.35, 1.35], [0, -2.6, 2.6], [-1.3, -3.9, 1.3, 3.9]][ord.length - 2] || [0], nm = [8, 5, 3, 2], cs = ['#ffc531', '#d9dfe7', '#e39a5c', '#f3e3cf'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.4;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = nm[k] * .2, pf = [[0, 0], [1.06, 0]]; for (let j = 0; j < nm[k]; j++) pf.push([1.1, j * .2 + .04], [1.1, j * .2 + .16], [1.04, j * .2 + .2]); pf.push([.86, h], [.84, h - .03], [0, h - .03]);
          const g2 = new T.LatheGeometry(pf.map(q => new T.Vector2(q[0], q[1])), 30), m2 = new T.MeshStandardMaterial({ color: cs[k], metalness: k < 3 ? .7 : 0, roughness: k < 3 ? .3 : .6, envMapIntensity: 1.1, emissive: k ? '#000000' : '#8a4e00', emissiveIntensity: .35 });
          const pila = new T.Mesh(g2, m2); pila.position.set(x, 0, 0); pila.castShadow = pila.receiveShadow = true; pod.g.add(pila);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.18); o.fig.position.set(x, h - .03, .1); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        son.notas([523, 659, 784, 1047], .13); bocina(ord[0], 1);
        co.az = 0; co.el = -.03; co.z = pod.g.position.z; co.y = 2.75; sac = 0; sol.shadow.needsUpdate = true; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) { const fr = Math.min(.46, (pod.items.length * 48 + 174) / Hh); co.x = 0; co.d = Math.max(10.5, (pod.ancho + .5) / (tf * asp)); co.y = Math.max(.5, co.d * tf * (.9 - 2 * fr)); co.el = Math.asin(clamp((2.5 - co.y) / co.d, -.2, .4)); pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(10.5, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = Math.max(2.75, .68 * co.d * tf); co.el = -.03; pose();   // el pie de las pilas cerca del borde de abajo: menos suelo vacío
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 15, 8.5, pod.g.position.z + (Math.random() - .5) * 4, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#a45ee6'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        for (const it of pod.items) {
          const o = it.o;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else { o.fig.anim(tv + it.k, false); gesto(o, it.k === 1 ? 'feliz' : 'normal'); }
        }
        encPodio();
      }

      /* ---------- sonidos ---------- */
      const vol = p => p && p.hum ? 1 : .5;
      const TONO = [1, 1.19, .89, 1.33];
      function bocina(i, v = 1) { const f = 440 * TONO[i % 4]; son.tono(f, f, .13, 'square', .045 * v); son.tono(f * 1.26, f * 1.26, .13, 'square', .035 * v); son.tono(f, f, .22, 'square', .045 * v, .17); son.tono(f * 1.26, f * 1.26, .22, 'square', .035 * v, .17); }
      const tlin = (k, v, doble) => { const f = 988 * Math.pow(1.122, Math.min(k, 6)); son.tono(f, f, .06, 'square', .03 * v); son.tono(f * 1.5, f * 1.5, .2, 'triangle', .08 * v, .05); if (doble) son.tono(f * 2, f * 2, .22, 'triangle', .06 * v, .12); };

      /* ---------- cada cuadro ---------- */
      const DEST = new Uint8Array(NP);
      function cuadro(dt) {
        const jg = fase === 'juego';
        sac = Math.max(0, sac - dt * 2.6); nSon = 0; nCua++;
        kPico += ((pico && fase !== 'podio' ? 1 : 0) - kPico) * (1 - Math.exp(-dt * 1.2));
        if (Math.abs(kPico - kPico0) > .004) { kPico0 = kPico; sol.color.copy(cSol0).lerp(cSol1, kPico); hemi.color.copy(cHem0).lerp(cHem1, kPico); sol.intensity = 2.75 + .15 * kPico; }
        for (let i = 0; i < nubes.length; i++) { const nb = nubes[i]; nb.position.x += dt * (.6 + (i % 3) * .25); if (nb.position.x > 170) nb.position.x = -170; }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); if (nCua % 2 === 0) sol.shadow.needsUpdate = true; return; }
        musica(dt);
        // reloj
        if (reloj && (jg || fase === 'remate')) {
          const s = Math.max(0, Math.ceil(DUR - t)); if (s !== ultSeg) { ultSeg = s; relojN.textContent = s; reloj.classList.toggle('tf-ult', s <= 5 && jg); if (s <= 5 && s > 0 && jg) son.tono(s <= 3 ? 1320 : 990, s <= 3 ? 1320 : 990, .09, 'square', .045); }
        }
        // las paradas: el disco sube y baja; late fuerte si alguien que juega lleva pasajeros para ahí
        DEST.fill(0); for (const p of P) if (p.per) for (const q of p.as) if (q) DEST[q.dest] = 1;
        BALIZA.forEach((b, k) => {
          b.k += ((DEST[k] && jg ? 1 : 0) - b.k) * Math.min(1, dt * 6);
          const lat = b.k * (.5 + .5 * Math.sin(tv * 7));
          b.sp.position.y = b.y + Math.sin(tv * 2.2 + k) * .12 + b.k * .35; b.sp.scale.setScalar(1.25 + b.k * (.35 + lat * .25));
          zonas[k].material.emissiveIntensity = b.k * (.18 + .22 * lat) + (pico ? .06 : 0);
          if (b.k > .5 && jg) { b.onda -= dt; if (b.onda <= 0) { b.onda = .8; onda(PAR[k].x, PAR[k].z, 3.4, PAR[k].c, .7); } }
        });
        // trufis
        for (let i = 0; i < n; i++) {
          const p = P[i], o = PV[i], sx = Math.sin(p.h), sz = Math.cos(p.h);
          const acc = (p.v - o.vAnt) / Math.max(dt, 1e-3); o.vAnt = p.v;
          const gir = angdif(o.hAnt, p.h) / Math.max(dt, 1e-3); o.hAnt = p.h;
          o.vy -= 22 * dt; o.y = Math.max(0, o.y + o.vy * dt); if (o.y === 0 && o.vy < 0) { if (o.vy < -3) { o.vsq -= o.vy * .5; } o.vy = 0; }
          o.vsq += (-o.sq * 160 - o.vsq * 11) * dt; o.sq += o.vsq * dt;
          o.pit += (clamp(-acc * .011, -.09, .07) - o.pit) * Math.min(1, dt * 7);
          o.rol += (clamp(gir * p.v * -.0075, -.12, .12) - o.rol) * Math.min(1, dt * 8);
          o.g.position.set(p.x, o.y, p.z); o.g.rotation.y = p.h;
          const tur = p.turbo > 0 ? 1 : 0;
          o.cu.rotation.set(o.pit + (p.bache > .5 ? Math.sin(tv * 40) * .04 : 0), 0, o.rol);
          o.cu.scale.set(1 + o.sq * .6, 1 - o.sq, 1 + o.sq * .4 + tur * .05);
          // el anillo de su color
          ob.position.set(p.x, .035, p.z); ob.rotation.set(0, p.h, 0); ob.scale.setScalar(1 + (p.hum ? .04 * Math.sin(tv * 6) : 0)); ob.updateMatrix(); anillos.setMatrixAt(i, ob.matrix);
          // quien maneja: saluda al cobrar, festeja al ganar, se marea si lo hacen girar
          if (fase === 'remate' && ganador === p && tRem > .6) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (o.festeja > 0) { o.festeja -= dt; o.fig.anim(tv, 'festeja'); gesto(o, 'feliz'); }
          else if (p.giro > 0 || p.atur > 0) { o.fig.anim(tv, false); gesto(o, 'wow'); }
          else { o.fig.anim(tv * .6 + i, false); gesto(o, p.par >= 0 && p.parado ? 'feliz' : 'normal'); }
          // humo: del tubo al acelerar o con acelerón; polvo al frenar fuerte o al girar
          o.humo -= dt;
          if (o.humo <= 0 && (tur || (acc > 6 && p.v < 6))) { o.humo = tur ? .03 : .09; ch.emite(p.x - sx * 1.9 + Math.cos(p.h) * .5, .35, p.z - sz * 1.9 - Math.sin(p.h) * .5, { n: 1, col: tur ? ['#ffffff', '#ffe27a', '#ff9a4a'] : ['#e9e3dc', '#d6d0ca'], vel: .6, arriba: .9, tam: tur ? .22 : .17, vida: .45, g: -1.5 }); }
          if ((acc < -15 && p.v > 2.5) || p.giro > 0) { o.tFr -= dt; if (o.tFr <= 0) { o.tFr = .05; for (const sd of [-1, 1]) ch.emite(p.x - sx * 1.1 + Math.cos(p.h) * .8 * sd, .15, p.z - sz * 1.1 - Math.sin(p.h) * .8 * sd, { n: 1, col: ['#efe6d8', '#d9cfc0'], vel: .7, arriba: .7, tam: .2, vida: .4, g: -1 }); } }
          if (p.giro > 0 && nCua % 6 === 0) ch.emite(p.x, RY + .9, p.z, { n: 2, col: ['#ffe14a', '#ffffff'], vel: 1.6, arriba: .5, tam: .09, vida: .4, g: 0 });
          // los bultos del techo
          o.g.updateMatrixWorld(true); const M = o.cu.matrixWorld;
          for (let k = 0; k < CAP; k++) {
            const b = o.bul[k], q = p.as[k];
            if (q && !b.on) { b.on = true; b.t = -.22; b.c.set(PAR[q.dest].c); bultos.setColorAt(i * CAP + k, b.c); bultos.instanceColor.needsUpdate = true; }
            if (!q && b.on) { b.on = false; b.t = 0; }
            b.t += dt; let s;
            if (b.on) s = b.t < 0 ? 0 : b.t < .14 ? b.t / .14 * 1.3 : 1 + .3 * Math.exp(-(b.t - .14) * 9) * Math.cos((b.t - .14) * 26);
            else s = Math.max(0, 1 - b.t / .12) * (b.s > 0 ? 1 : 0);
            b.s = s;
            if (s <= .001) { bultos.setMatrixAt(i * CAP + k, mz); continue; }
            mq.makeTranslation(SLOT[k][0], RY + .2 + (b.on && b.t > 0 && b.t < .3 ? Math.sin(b.t / .3 * PI) * .3 : 0), SLOT[k][1]); mt.makeScale(s, s, s); mq.multiply(mt); mt.multiplyMatrices(M, mq); bultos.setMatrixAt(i * CAP + k, mt);
          }
          // nombre arriba
          if (conDom) { const r = MINI.aPantalla(p.x, o.y + 3.15, p.z, cam, W, Hh); pon(i, r[0], r[1], r[2] && fase !== 'intro'); }
        }
        anillos.instanceMatrix.needsUpdate = true; bultos.instanceMatrix.needsUpdate = true;
        // perros
        PERROS.forEach((d, k) => {
          const o = PRV[k]; o.m.visible = d.est > 0; if (!d.est) return;
          const quieto = d.est === 1, sal = d.est === 4, u = sal ? Math.min(1, d.t / .5) : 0;
          const hacia = d.est === 3 ? (d.eje === 0 ? Math.atan2(d.sx, 0) : Math.atan2(0, d.sx)) : Math.atan2(d.dx, d.dz);
          o.yaw += angdif(o.yaw, hacia) * Math.min(1, dt * 12);
          const y = sal ? Math.sin(u * PI) * 1.1 : quieto ? 0 : Math.abs(Math.sin(tv * 16)) * .08;
          o.m.position.set(d.x, y + .16 * (d.est === 3 ? 1 : 0), d.z); o.m.rotation.set(sal ? -u * TAU : 0, o.yaw, quieto ? Math.sin(tv * 9) * .06 : 0);
          o.m.scale.setScalar(d.est === 3 ? Math.max(.01, Math.min(1, (1.7 - d.t) / .3)) : Math.min(1, d.t * 6 + (d.est > 1 ? 1 : 0)));
        });
        // el carrito
        { const a = Math.atan2(CAR.dx, CAR.dz); carro.position.set(CAR.x, CAR.quieto > 0 ? 0 : Math.abs(Math.sin(tv * 7)) * .02, CAR.z); carro.rotation.set(0, a, CAR.gol > t - .4 ? Math.sin((t - CAR.gol) * 40) * .08 : 0); }
        // la gente
        gente(dt);
        // monedas que vuelan al trufi
        let algo = false;
        for (let k = 0; k < MON.length; k++) {
          const c = MON[k]; if (!c.on) continue; algo = true; c.t += dt;
          const p = c.p, u = Math.min(1, c.t / c.d), tx = p.x, tz = p.z, ty = RY + .5;
          if (u >= 1) {
            c.on = false; monM.setMatrixAt(k, mz);
            const o = PV[p.i]; o.vsq -= 2.2; o.festeja = Math.max(o.festeja, .7);
            ch.emite(tx, ty, tz, { n: c.val > 1 ? 14 : 8, col: ['#fff6c2', '#ffd23f', '#ffffff'], vel: 2.4, arriba: 2.4, tam: .11, vida: .45 });
            const sf = sumaF[p.i];
            if (sf && sf.f.dueno === p.i && sf.f.v > .3 && tv - sf.t < 1) { sf.n += c.val; sf.t = tv; const f = sf.f; f.sp.material.map = texto('+' + sf.n, '#ffd84a'); f.x = tx; f.y = ty + .7; f.z = tz; f.v = f.dur; f.s = Math.min(1.9, 1.1 + sf.n * .11); }
            else { const f = flota(tx, ty + .7, tz, '+' + c.val, '#ffd84a', c.val > 1 ? 1.35 : 1.1, 1.1); f.dueno = p.i; sumaF[p.i] = { f, n: c.val, t: tv }; }
            onda(tx, tz, 2.4, '#ffd23f', .4);
            if (nSon++ < 3) tlin(p.racha || 0, vol(p), c.val > 1);
            marcador(); continue;
          }
          const x = c.x0 + (tx - c.x0) * u, z = c.z0 + (tz - c.z0) * u, y = c.y0 + (ty - c.y0) * u + Math.sin(u * PI) * 1.4;
          ob.position.set(x, y, z); ob.rotation.set(0, c.t * 14, 0); ob.scale.setScalar(c.val > 1 ? 1.35 : 1.1); ob.updateMatrix(); monM.setMatrixAt(k, ob.matrix);
        }
        if (algo || nCua % 30 === 0) monM.instanceMatrix.needsUpdate = true;
        ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
        // letreritos y ondas
        for (const f of flot) { if (f.v <= 0) continue; f.v -= dt; if (f.v <= 0) { f.sp.visible = false; continue; } const u = 1 - f.v / f.dur, e = u < .15 ? u / .15 : 1; f.sp.position.set(f.x, f.y + u * 1.1, f.z); f.sp.scale.set(2.3 * f.s * e, 1.0 * f.s * e, 1); f.sp.material.opacity = Math.min(1, f.v / .25); }
        for (const o of ondas) { if (o.v <= 0) continue; o.v -= dt; if (o.v <= 0) { o.m.visible = false; continue; } const u = 1 - o.v / o.d; o.m.scale.setScalar(o.r * (.3 + .7 * u)); o.m.material.opacity = (1 - u) * .85; }
        ch.tick(dt);
        asientos();
        if (nCua % 2 === 0) sol.shadow.needsUpdate = true;
        camara(dt);
      }
      function gente(dt) {
        // los que esperan: a su lugar en la fila
        for (let s = 0; s < NP; s++) {
          const l = PQ[s], S = PAR[s]; let cer = 0;
          for (const p of P) if (Math.abs(p.x - S.x) < 9 && Math.abs(p.z - S.z) < 9 && p.nAs < CAP) cer = 1;
          for (let k = 0; k < l.length; k++) {
            const L = lugar(S, k, l.length); let g = porId.get(l[k].id); if (!g) { g = nueva(l[k], 'espera', L[0], L[1]); if (!g) continue; }
            g.tx = L[0]; g.tz = L[1]; g.st = s; g.mano = cer; if (g.est === 'llega' && Math.hypot(g.x - g.tx, g.z - g.tz) < .1) g.est = 'espera';
          }
        }
        for (const g of GV) {
          if (!g.on) continue; g.t += dt; let anda = false, sube = 0;
          if (g.est === 'espera' || g.est === 'llega') {
            const dx = g.tx - g.x, dz = g.tz - g.z, d = Math.hypot(dx, dz), v = g.est === 'llega' ? 2.4 : 2;
            if (d > .02) { const st = Math.min(d, v * dt); g.x += dx / d * st; g.z += dz / d * st; anda = d > .05; if (anda) g.yaw += angdif(g.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 12); }
            if (!anda) g.yaw += angdif(g.yaw, mira(PAR[g.st])) * Math.min(1, dt * 8);
            g.s0 = Math.min(1, g.s0 + dt * 4);
          } else if (g.est === 'sube') {
            const p = g.p, d0 = puerta(p, PAR[g.st], PU), dx = d0[0] - g.x, dz = d0[1] - g.z, d = Math.hypot(dx, dz), st = Math.min(d, 5 * dt);
            if (d > .01) { g.x += dx / d * st; g.z += dz / d * st; g.yaw = Math.atan2(dx, dz); }
            anda = true; sube = Math.sin(Math.min(1, g.t / .32) * PI) * .45;
            if (d < .12 || g.t > .6) { g.s0 = Math.max(0, g.s0 - dt * 9); if (g.s0 <= 0) { g.on = false; porId.delete(g.id); } }
          } else if (g.est === 'baja') {
            const u = Math.min(1, g.t / .42); g.x += (g.tx - g.x) * Math.min(1, dt * 9); g.z += (g.tz - g.z) * Math.min(1, dt * 9); sube = Math.sin(u * PI) * .55; g.s0 = Math.min(1, .3 + u * 1.4);
            if (u >= 1) { g.est = 'va'; g.t = 0; g.vy = 3.2; }
          } else if (g.est === 'va') {
            g.vy -= 14 * dt; g.y = Math.max(0, g.y + g.vy * dt); if (g.y === 0 && g.t < .9) g.vy = 2.6;
            if (g.t > .9) { g.x += g.fx * 1.6 * dt; g.z += g.fz * 1.6 * dt; g.yaw += angdif(g.yaw, Math.atan2(g.fx, g.fz)) * Math.min(1, dt * 8); anda = true; }
            if (g.t > 2.2) g.s0 = Math.max(0, g.s0 - dt * 3); if (g.s0 <= 0) { g.on = false; porId.delete(g.id); }
          }
          // a la matriz: base y piezas
          const sc = g.s * g.s0, bob = anda ? Math.abs(Math.sin(g.t * 13 + g.ph)) * .06 : Math.sin(tv * 2 + g.ph) * .01;
          v3.set(g.x, .16 + g.y + sube + bob, g.z); qa.setFromAxisAngle(EY, g.yaw + (anda ? Math.sin(g.t * 13 + g.ph) * .08 : 0)); vS.set(sc, sc * (1 + (g.est === 'va' && g.y === 0 ? -.12 : 0)), sc); mt.compose(v3, qa, vS);
          const i = g.i, tp = g.tipo;
          IG.cuer.setMatrixAt(i, mt); IG.cab.setMatrixAt(i, mt); IG.pelo.setMatrixAt(i, mt);
          IG.pier.setMatrixAt(i, tp === 0 ? mz : mt); IG.fald.setMatrixAt(i, tp === 0 ? mt : mz); IG.tren.setMatrixAt(i, tp === 0 ? mt : mz); IG.bomb.setMatrixAt(i, tp === 0 ? mt : mz);
          IG.gorr.setMatrixAt(i, tp === 1 ? mt : mz); IG.moch.setMatrixAt(i, tp !== 1 ? mt : mz);
          // brazos: saludan si viene un trufi, se balancean al caminar, arriba al festejar
          for (let b = 0; b < 2; b++) {
            const lado = b ? 1 : -1; let ax = 0, az = lado * .12;
            if (g.est === 'va' && g.t < 1) az = lado * 2.7 + Math.sin(g.t * 18) * .3;
            else if (anda) ax = Math.sin(g.t * 13 + g.ph + b * PI) * .7;
            else if (g.mano && b === 1) az = 2.5 + Math.sin(tv * 11 + g.ph) * .45;
            else if (g.mano && b === 0 && g.tipo === 3) az = -2.5 - Math.sin(tv * 11 + g.ph) * .45;
            mq.makeRotationFromEuler(ob.rotation.set(ax, 0, az)); mq.setPosition(lado * .245, .67, 0); mt2.multiplyMatrices(mt, mq); IG.braz.setMatrixAt(i * 2 + b, mt2);
          }
        }
        ob.rotation.set(0, 0, 0);
        for (const g of GV) if (!g.on && !g.cero) { g.cero = true; const i = g.i; for (const k in IG) { if (k === 'braz') { IG.braz.setMatrixAt(i * 2, mz); IG.braz.setMatrixAt(i * 2 + 1, mz); } else IG[k].setMatrixAt(i, mz); } }
        for (const k in IG) IG[k].instanceMatrix.needsUpdate = true;
      }

      const cartelPara = (p, txt, c, ms = 1100) => { if (p.hum && conDom) ui.aviso(txt, c, ms); };
      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase !== 'intro' && fase !== 'podio') { Object.assign(co, { az: JG.az, el: JG.el, d: JG.d, x: JG.x, y: JG.y, z: JG.z }); pose(); } else if (fase === 'intro') { camara(0); Object.assign(co, m); pose(); } else if (pod) encPodio(); },
        muestraHud() { if (hud) hud.hidden = false; },
        nace(q, s) {
          const S = PAR[s], L = lugar(S, PQ[s].length - 1, PQ[s].length);
          let x = L[0], z = L[1];
          if (q.cole) { x = XS[0] + MA + .8 + Math.random() * 1.5; z = ZS[0] + MA + 3.6 + Math.random() * 1.2; }
          else if (S.eje === 0) z += S.lado * 1.6; else x += S.lado * 1.6;
          const g = nueva(q, 'llega', x, z); if (g) { g.yaw = Math.atan2(L[0] - x, L[1] - z); g.s0 = q.cole ? 1 : 0; }
        },
        frena(p, s) {
          const S = PAR[s]; onda(p.x, p.z, 2.6, S.c, .45); p.racha = 0;
          if (queHacer(p, s)) { son.ruido(.12, 4200, 2600, .035 * vol(p), 3); son.ruido(.25, 900, 500, .03 * vol(p), 1); }
        },
        sube(p, q, s, k) {
          const g = porId.get(q.id); if (g) { g.est = 'sube'; g.t = 0; g.p = p; g.st = s; } void k;
          son.tono(520, 880, .08, 'sine', .07 * vol(p)); PV[p.i].vsq -= .9;
        },
        baja(p, q, s, f) {
          const S = PAR[s], d0 = puerta(p, S, [0, 0]), g = nueva(q, 'baja', d0[0], d0[1]);
          if (g) { const L = S.eje === 0 ? [d0[0], S.z + S.lado * (MA + .4)] : [S.x + S.lado * (MA + .4), d0[1]]; g.tx = L[0]; g.tz = L[1]; g.yaw = Math.atan2(L[0] - d0[0], L[1] - d0[1]); g.fx = S.eje === 0 ? (Math.random() < .5 ? -1 : 1) : S.lado; g.fz = S.eje === 0 ? S.lado : (Math.random() < .5 ? -1 : 1); }
          // la moneda vuela de la mano del pasajero al trufi
          const c = MON.find(o => !o.on); if (c) Object.assign(c, { on: true, t: 0, x0: d0[0], y0: 1.0, z0: d0[1], p, val: f, d: .42 });
          p.racha = (p.racha || 0) + 1; PV[p.i].tR = tv;
          son.tono(300, 420, .07, 'sine', .05 * vol(p));
        },
        lleno(p) { flota(p.x, RY + 1.4, p.z, '¡Lleno!', '#ffffff', 1.25, 1.1); son.tono(520, 520, .1, 'triangle', .05 * vol(p)); son.tono(390, 390, .16, 'triangle', .05 * vol(p), .12); },
        perro(d) { son.ruido(.06, 900, 700, .05, 2); son.tono(620, 430, .07, 'square', .03); son.tono(620, 430, .07, 'square', .03, .12); flota(d.x, 1.6, d.z, '¡Guau!', '#ffffff', .85, .9); },
        susto(p, d) {
          const o = PV[p.i]; o.vsq -= 1.4; sac = Math.max(sac, p.hum ? .35 : .12);
          son.ruido(.32, 5200, 3000, .07 * vol(p), 4); son.tono(700, 480, .08, 'square', .05); son.tono(700, 480, .08, 'square', .05, .13);
          ch.emite(d.x, .5, d.z, { n: 8, col: ['#ffffff', '#ffe27a'], vel: 2, arriba: 2.2, tam: .1, vida: .4 });
          cartelPara(p, '¡Cuidado con el perrito!', '#c98a4b', 1000);
        },
        turbo(p) {
          const o = PV[p.i]; o.vsq += 1.6; bocina(p.i, vol(p));
          ch.emite(p.x - Math.sin(p.h) * 2, .4, p.z - Math.cos(p.h) * 2, { n: 10, col: ['#ffffff', '#ffe27a', '#ff9a4a'], vel: 2, arriba: 1, tam: .2, vida: .45, g: 0 });
          son.ruido(.35, 500, 2200, .05 * vol(p), .8);
        },
        bache(p, b) {
          const o = PV[p.i]; o.vy = Math.max(o.vy, 3.6); o.vsq -= 1.5; sac = Math.max(sac, p.hum ? .3 : .1);
          son.tono(130, 55, .18, 'sine', .14 * vol(p)); son.ruido(.16, 1400, 500, .07 * vol(p), 1.2);
          ch.emite(b.x, .2, b.z, { n: 10, col: ['#9a8f80', '#c9bda9', '#6b7282'], vel: 2.2, arriba: 2.6, tam: .12, vida: .5 });
          if (p.hum) { flota(p.x, RY + 1.3, p.z, '¡Bache!', '#ffffff', .95, .9); }
        },
        pared(p, g) { if (g > 6) { son.tono(160, 90, .1, 'sine', .07 * vol(p)); PV[p.i].vsq -= .6; } },
        choque(A, B, f, gx, gz, gira) {
          const k = Math.min(1, f / 9); sac = Math.max(sac, (A.hum || B.hum ? .5 : .25) * (.5 + k));
          PV[A.i].vsq -= 1.2 + k * 2; PV[B.i].vsq -= 1.2 + k * 2;
          ch.emite(gx, 1.1, gz, { n: 8 + Math.round(k * 10), col: ['#ffffff', '#ffe27a', A.j.col, B.j.col], vel: 3 + k * 2, arriba: 2.6, tam: .13, vida: .42 });
          son.tono(170, 70, .14, 'sine', .14 * Math.max(vol(A), vol(B))); son.ruido(.12, 2600, 900, .09 * Math.max(vol(A), vol(B)), 1.4);
          if (gira) { son.tono(1200, 300, .5, 'sine', .06); flota(gira.x, RY + 1.3, gira.z, '¡Uyyy!', '#ffffff', 1, 1); cartelPara(gira, '¡Te hicieron girar!', '#e2412f', 1000); }
        },
        carro(p, v) {
          son.tono(1800, 1800, .08, 'sine', .05); son.tono(2250, 2250, .12, 'sine', .05, .09); son.tono(150, 80, .12, 'sine', .1 * vol(p));
          ch.emite(CAR.x, 1.2, CAR.z, { n: 12, col: ['#ff9ec2', '#fff3c4', '#8b5a3c', '#ffffff'], vel: 2.6, arriba: 3, tam: .14, vida: .55 });
          flota(CAR.x, 2.8, CAR.z, '¡Ey!', '#ffffff', 1, 1); sac = Math.max(sac, p.hum ? .3 : .1); PV[p.i].vsq -= .8; void v;
        },
        cole() {
          cartel('¡Salida del cole!', 'Muchos en la Escuela', 'tf-esc');
          for (let k = 0; k < 6; k++) { const f = k % 2 ? 1250 : 1050; son.tono(f, f, .08, 'square', .03, k * .1); }
          onda(PAR[2].x, PAR[2].z, 4, PAR[2].c, .9);
        },
        pico() {
          cartel('¡Hora pico!', 'Pasaje doble', '');
          if (reloj) reloj.classList.add('tf-pico'); if (brillo) brillo.classList.add('tf-on');
          for (let k = 0; k < 4; k++) setTimeout(() => { if (!cerrado) bocina(k, .6); }, k * 170);
          son.notas([523, 659, 784, 1047], .08, 'triangle', .1);
        },
        tiempo() {
          cartel('¡Tiempo!', null, 'tf-blanco'); if (reloj) { reloj.classList.remove('tf-pico', 'tf-ult'); relojN.textContent = '0'; } if (brillo) brillo.classList.remove('tf-on');
          son.tono(1500, 1500, .55, 'square', .06); son.tono(1130, 1130, .55, 'square', .05); son.ruido(.5, 3200, 3000, .05, 6);
          marcador(); if (ganador) { PV[ganador.i].vsq += 2; ch.emite(ganador.x, RY + 1, ganador.z, { n: 30, col: ['#ffc93d', '#ffffff', ganador.j.col], vel: 3, arriba: 5, tam: .14, vida: 1.4, g: 6, plano: true }); }
        },
        cierra() {
          cerrado = true;
          ch.cierra(); texs.forEach(x => x.dispose()); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose()); esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc);
          if (conDom) { [hud, brillo, cartelE].forEach(e => e && e.remove()); X.dom.classList.remove('tf-raiz', 'tf-podio'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) {
        const dedo = jug.some(j => j.humano) && window.matchMedia && matchMedia('(pointer: coarse)').matches;
        X.ui.intro({ titulo: 'Carrera de Trufis', regla: EQ ? 'Dos contra dos: recoge pasajeros y déjalos en la parada de su color. Los pasajes de tu equipo se suman y gana el equipo que junte más.' : 'Recoge pasajeros y déjalos en la parada de su color. Cada pasaje es una moneda: gana quien junte más.', accion: 'acelerón',
          pista: (dedo ? 'Arrastra el dedo hacia donde quieres ir; suéltalo para frenar.' : 'Mantén la dirección hacia donde quieres ir; suelta para frenar.') + ' Frena dentro de la parada para que suban y bajen.', espera: 4200 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (rg) {
          const ley = MINI.el('div', 'tf-ley'); rg.after(ley);
          PAR.forEach(S => { const d = MINI.el('div', null, null, ley); d.innerHTML = svgIcono(S); MINI.el('b', null, S.n, d); MINI.el('span', null, 'pasajeros de este color', d); });
          const l2 = MINI.el('div', 'tf-ley2'); ley.after(l2);
          [['bache', 'Bache: te frena'], ['perro', 'Perrito: frenas en seco'], ['carrito', 'Heladero: no lo choques']].forEach(([ic, tx]) => { const e = MINI.el('span', null, null, l2); e.innerHTML = SVG[ic]; MINI.el('span', null, tx, e); });
          const e = MINI.el('span', null, null, l2); e.innerHTML = SVG.moneda; MINI.el('span', null, 'Hora pico: pasaje doble', e);
        }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, PQ, PAR, BACHES, PERROS, CAR, NIV, BUENO, cam, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get pico() { return pico; },
        get pausa() { return pausa; }, set pausa(v) { pausa = !!v; }, get marca() { return P.map(p => p.mon); },
        salta(s) { t = clamp(s, 0, DUR - .05); }, bueno(i, si = true) { if (P[i]) { P[i].bueno = si; P[i].hum = false; } },
        piloto(i, si = true) { if (P[i]) P[i].hum = !si && P[i].per; return P[i] && !P[i].hum; }, perro() { soltaPerro(); },
        // lo que haría alguien que juega bien (para probar los controles con un robot de teclado)
        consejo(i) { const p = P[i], b = p.bueno, c = p.ctl; p.bueno = true; piensa(p, 1 / 30); p.bueno = b; const r = [c.x, c.z, c.turbo, c.lat, p.ex ? (p.z - ZS[cerca(ZS, p.z)]) * p.ex : (p.x - XS[cerca(XS, p.x)]) * -p.ez]; c.turbo = false; return r; }
      }
    };
  }
})();
