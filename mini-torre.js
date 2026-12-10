'use strict';
/* Minijuego "Torre de Lasaña".
   Una cocina de juguete. Cada quien arma su torre de lasaña en su fuente: encima de la torre va y viene una capa (pasta, ragú,
   bechamel, salsa de tomate…) y hay que tocar para soltarla. Lo que sobresale de la capa de abajo se cae (y salpica), así que la
   torre se angosta si no eres preciso. Si la sueltas perfecta brilla y no se achica; con racha de perfectas hasta crece un poco.
   Si la capa no toca la torre se cae entera y, con el golpe, también las dos capas de arriba (nadie queda fuera: se sigue armando).
   La capa va más rápido mientras más alta es la torre. Todos juegan a la vez; cuando suena el horno gana la torre más alta
   (desempate: más perfectas y después quien llegó antes a esa altura).
   Pantalla: cada torre tiene su ventanita (su carril) con su propia "cámara" que sube con la torre; el de una persona es más grande
   que el de las máquinas, en el celular vertical, acostado y en la PC. Abajo, debajo de la mesa, Frida espera lo que se cae.
   Al final, un destello y la cocina entera con las torres lado a lado; la cámara sube hasta la más alta.
   La cámara es ortográfica: así los carriles calzan pixel a pixel con su marco en cualquier forma de pantalla. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp } = MINI;

  /* ---------- reglas ---------- */
  const W0 = 2, D0 = 1.3, TH = .28, YB = .32;            // ancho de la torre al empezar, fondo de cada capa, grosor de una capa y altura de la tapa de la capa que ya trae la fuente
  const R = 1.4, LW = 2 * R + W0 + .55, HMIN = 4.1;      // la capa va y viene entre -R y R (desde el centro del carril); ancho y alto mínimos de un carril (en capas de lasaña)
  const HUECO = .3;                                      // a qué altura sobre la torre pasa la capa que se mueve
  const DUR = 55, ULT = 10;                              // segundos de juego y desde cuándo es el tramo final
  const V0 = 2.3, VK = .045, VMAX = 4.6;                // velocidad de la capa: al empezar, lo que sube por cada capa de altura y el tope
  const PERF = .11, MINW = .1, CPERF = .06, CRECE = .2, RCRECE = 2, CAEN = 2;   // margen del perfecto, lo mínimo que se queda, cuánto crece con un perfecto y con racha, desde qué racha, capas que se caen al fallar
  const CAIDA = .1, ESPERA = .38, ATURDE = .8, LAT = .03;  // lo que tarda la capa en caer, la espera hasta la siguiente, el susto al fallar y la demora de un toque (pantalla y dedo)
  // Máquinas: sd = qué tan desparejo es su pulso (segundos), err = a veces se les va el dedo, duda = esperan a la segunda pasada
  // (afinadas con 2000 partidas simuladas por caso: una persona buena le gana a tres normales la mitad de las veces y a tres difíciles 1 de cada 6)
  const NIV = [{ sd: .078, err: .08, duda: .18 }, { sd: .046, err: .03, duda: .06 }, { sd: .041, err: .014, duda: .03 }];
  const TIPOS = ['pasta', 'carne', 'queso', 'salsa'];
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };

  /* ---------- cómo se ve ---------- */
  const PIT = .33, YAW = .2, FS = .8, PIE = .3, LL = 26, ZCAM = 500, DZ = 60, ZT = 80;   // inclinación de los carriles, tamaño de los cocineros, largo de la escalera, cámara y profundidades
  const FONDO = '#f3d6b4';
  // tapa, costado y detalle de cada capa
  const PALC = [['#f8d977', '#eab64a', '#fff2b8'], ['#9c4426', '#77301a', '#c8673c'], ['#fcf2d8', '#efdcb2', '#d99a43'], ['#e0402c', '#b72a1d', '#ff7a52']];
  const CONF = ['#ff5c8a', '#ffd23f', '#3fd8c6', '#7c8cff', '#ff9f43', '#ffffff'];

  const SVG = {
    reloj: '<svg viewBox="0 0 24 24"><rect x="9.3" y="1.2" width="5.4" height="3.2" rx="1.3" fill="#43342c"/><circle cx="12" cy="13.3" r="8.9" fill="#fff" stroke="#43342c" stroke-width="2.4"/><path d="M12 13.3V8.2M12 13.3l3.6 2.2" stroke="#e0402c" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>',
    corona: '<svg viewBox="0 0 24 18"><path d="M2 15.5 3.4 4.2l5 4.9L12 2l3.6 7.1 5-4.9 1.4 11.3Z" fill="#ffc531" stroke="#b97c00" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="11.6" r="1.7" fill="#ff5c8a"/></svg>',
    perfecto: '<svg viewBox="0 0 48 48"><rect x="8" y="27" width="32" height="7" rx="2" fill="#f8d977" stroke="#c98a2a" stroke-width="1.6"/><rect x="8" y="34" width="32" height="7" rx="2" fill="#e0402c" stroke="#9c2a1d" stroke-width="1.6"/><rect x="8" y="16" width="32" height="7" rx="2" fill="#fcf2d8" stroke="#c9a66a" stroke-width="1.6"/><path d="M24 2.5l2.1 5.2 5.4.6-4.1 3.5 1.2 5.3L24 14.3l-4.6 2.8 1.2-5.3-4.1-3.5 5.4-.6Z" fill="#ffc531" stroke="#b97c00" stroke-width="1.3" stroke-linejoin="round"/><path d="M5 20l3-2M43 20l-3-2M6 12l3 1M42 12l-3 1" stroke="#ffc531" stroke-width="2" stroke-linecap="round"/></svg>',
    corte: '<svg viewBox="0 0 48 48"><rect x="6" y="34" width="28" height="7" rx="2" fill="#e0402c" stroke="#9c2a1d" stroke-width="1.6"/><rect x="6" y="27" width="28" height="7" rx="2" fill="#f8d977" stroke="#c98a2a" stroke-width="1.6"/><rect x="12" y="15" width="22" height="7" rx="2" fill="#9c4426" stroke="#5e2412" stroke-width="1.6"/><rect x="35" y="19" width="10" height="7" rx="2" fill="#9c4426" stroke="#5e2412" stroke-width="1.6" transform="rotate(28 40 22)"/><path d="M38 33l2 4M43 31l1 3" stroke="#e0402c" stroke-width="2.4" stroke-linecap="round"/><path d="M34 6v8" stroke="#43342c" stroke-width="1.6" stroke-dasharray="2 2"/></svg>',
    fallo: '<svg viewBox="0 0 48 48"><rect x="10" y="34" width="22" height="7" rx="2" fill="#e0402c" stroke="#9c2a1d" stroke-width="1.6"/><rect x="21" y="20" width="16" height="7" rx="2" fill="#fcf2d8" stroke="#c9a66a" stroke-width="1.6" transform="rotate(24 29 23)"/><rect x="27" y="7" width="16" height="7" rx="2" fill="#f8d977" stroke="#c98a2a" stroke-width="1.6" transform="rotate(40 35 10)"/><text x="4" y="26" font-family="Fredoka, Nunito, sans-serif" font-weight="600" font-size="15" fill="#e0402c">−2</text></svg>',
    dedo: '<svg viewBox="0 0 40 40"><circle cx="20" cy="15" r="10" fill="none" stroke="#fff" stroke-width="2.4" opacity=".75"/><path d="M17.5 13.5c0-1.7 2.8-1.7 2.8 0V23l1-.5c1.4-.6 2.8.4 2.6 1.9l2.2-.4c1.4-.1 2.3 1 2 2.3l1.3.1c1.4.2 2 1.5 1.6 2.7L29 33.6c-.6 1.6-2.1 2.6-3.8 2.6h-5.4c-1.4 0-2.7-.7-3.4-1.9l-4.6-7.6c-.7-1.2.8-2.5 2-1.6l3.7 2.7Z" fill="#fff" stroke="#43342c" stroke-width="1.8" stroke-linejoin="round"/></svg>'
  };

  const CSS = `
.tz-raiz .mn-palo, .tz-raiz .mn-emb { display: none !important; }
.tz-raiz .mn-aviso { top: 50%; }
.tz-reloj { position: absolute; left: 50%; top: max(7px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 6px; height: 40px; padding: 0 16px 0 9px; border-radius: 99px; background: rgba(255, 251, 246, .97); box-shadow: 0 3px 0 #e2c6a8, 0 8px 18px rgba(110, 60, 30, .2); font: 600 25px/1 Fredoka, Nunito, sans-serif; color: #43342c; font-variant-numeric: tabular-nums; animation: tz-baja .45s cubic-bezier(.2, 1.3, .4, 1) both; }
.tz-reloj svg { display: block; width: 26px; height: 26px; }
.tz-reloj.tz-eqs { padding: 0 4px; gap: 8px; }
.tz-eq { min-width: 2.1em; height: 32px; padding: 0 10px; border-radius: 99px; display: grid; place-items: center; color: #fff; background: #2f7de1; box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16); font-variant-numeric: tabular-nums; transition: transform .25s cubic-bezier(.2, 1.7, .4, 1); }
.tz-eq1 { background: #e5484d; }
.tz-eq.tz-gana { transform: scale(1.12); }
.tz-reloj.tz-ult { color: #e0402c; box-shadow: 0 3px 0 #f0a08a, 0 8px 18px rgba(200, 50, 30, .3); animation: tz-late .5s ease-in-out infinite alternate; }
.tz-ficha { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: .34em; padding: .2em .62em .24em .3em; border-radius: 99px; background: rgba(255, 251, 246, .95); box-shadow: 0 2px 0 rgba(120, 70, 30, .22), 0 4px 10px rgba(110, 60, 30, .16); font: 600 var(--f, 15px)/1 Fredoka, Nunito, sans-serif; color: #43342c; white-space: nowrap; transition: background .25s; }
.tz-ficha .tz-pto { flex: none; width: .95em; height: .95em; border-radius: 50%; background: var(--c); box-shadow: inset 0 -2px 0 rgba(0, 0, 0, .18), inset 0 1.5px 0 rgba(255, 255, 255, .45); }
.tz-ficha .tz-n { font-size: 1.5em; color: var(--c); min-width: 1.15em; text-align: center; font-variant-numeric: tabular-nums; }
.tz-ficha .tz-cor { display: none; width: 1.3em; height: 1em; margin-left: -.1em; }
.tz-ficha .tz-cor svg { display: block; width: 100%; height: 100%; }
.tz-ficha.tz-lider { background: #fff3c9; }
.tz-ficha.tz-lider .tz-cor { display: block; animation: tz-cor .4s cubic-bezier(.2, 1.7, .4, 1); }
.tz-ficha.tz-sube .tz-n { animation: tz-sube .34s cubic-bezier(.2, 1.6, .4, 1); }
.tz-ficha.tz-cae .tz-n { animation: tz-cae .5s ease-out; }
.tz-racha { font-size: .78em; color: #fff; background: linear-gradient(#ffcf4a, #ff9f1c); border-radius: 99px; padding: .16em .45em .2em; }
.tz-racha:empty { display: none; }
.tz-pop { position: absolute; left: 0; top: 0; font: 600 var(--f, 22px)/1 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: .19em var(--c); paint-order: stroke fill; white-space: nowrap; pointer-events: none; text-shadow: 0 .12em 0 rgba(60, 30, 10, .25); animation: tz-pop .95s cubic-bezier(.2, 1.4, .4, 1) both; }
.tz-pop.tz-malo { color: #ffe1d8; }
.tz-dedo { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 6px; transform: translate(-50%, -50%); padding: 6px 14px 6px 6px; border-radius: 99px; background: rgba(67, 52, 44, .78); color: #fff; font: 600 16px/1 Fredoka, Nunito, sans-serif; white-space: nowrap; animation: tz-dedo .9s ease-in-out infinite alternate; transition: opacity .3s; }
.tz-dedo svg { width: 34px; height: 34px; }
.tz-dedo.tz-fuera { opacity: 0; }
.tz-alto { position: absolute; left: 0; top: 0; display: grid; justify-items: center; transform: translate(-50%, -100%); pointer-events: none; transition: opacity .3s; }
.tz-alto b { font: 600 var(--f, 24px)/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border: .12em solid #fff; border-radius: 99px; padding: .12em .5em .16em; box-shadow: 0 3px 8px rgba(60, 30, 10, .3); font-variant-numeric: tabular-nums; }
.tz-alto i { display: block; width: 1.6em; height: 1.2em; font-size: var(--f, 24px); margin-bottom: -.1em; }
.tz-alto i svg { display: block; width: 100%; height: 100%; }
.tz-alto.tz-gana b { background: linear-gradient(#ffd24a, #ffae1c); color: #5a3500; }
.tz-ley { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 600px; }
.tz-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px; box-shadow: 0 3px 0 var(--borde); }
.tz-ley svg { display: block; width: 46px; height: 46px; }
.tz-ley b { font-size: 15.5px; line-height: 1.15; }
.tz-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.tz-raiz.tz-podio .tz-ficha, .tz-raiz.tz-podio .tz-reloj { display: none; }
@keyframes tz-baja { from { opacity: 0; transform: translate(-50%, -20px); } }
@keyframes tz-late { from { transform: translateX(-50%) scale(1); } to { transform: translateX(-50%) scale(1.09); } }
@keyframes tz-sube { 0% { transform: scale(1); } 45% { transform: scale(1.35); } 100% { transform: scale(1); } }
@keyframes tz-cae { 0% { transform: translateY(0); color: #e0402c; } 30% { transform: translateY(.25em) scale(.85); color: #e0402c; } 100% { transform: translateY(0); } }
@keyframes tz-cor { from { transform: scale(0) rotate(-30deg); } }
@keyframes tz-pop { 0% { opacity: 0; transform: translate(-50%, -40%) scale(.4); } 18% { opacity: 1; transform: translate(-50%, -100%) scale(1.12); } 30% { transform: translate(-50%, -100%) scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -190%) scale(.95); } }
@keyframes tz-dedo { from { margin-top: 0; } to { margin-top: -7px; } }
@media (max-height: 520px) { .tz-reloj { height: 32px; font-size: 20px; top: max(5px, env(safe-area-inset-top, 0px)); } .tz-reloj svg { width: 21px; height: 21px; } .tz-dedo { font-size: 13px; } .tz-dedo svg { width: 26px; height: 26px; } .tz-raiz .mn-aviso { top: 44px; } }
@media (max-aspect-ratio: 5/4) { .tz-ley { grid-template-columns: 1fr; } .tz-ley div { grid-template-columns: 40px 1fr; justify-items: start; text-align: left; column-gap: 10px; } .tz-ley svg { grid-row: span 2; width: 40px; height: 40px; } }
@media (prefers-reduced-motion: reduce) { .tz-reloj.tz-ult, .tz-dedo { animation: none; } }`;
  let hoja = null, usos = 0;

  /* ---------- piezas (se arman una vez por partida) ---------- */
  // Una capa de lasaña de ancho 1 (x de -.5 a .5), fondo D0 y alto TH, con el origen abajo al centro: cada tipo con su relieve y sus colores
  // (la pasta con los bordes ondulados, el ragú y la salsa con grumos, la bechamel gratinada) y lo de arriba que chorrea por los costados.
  function capaGeo(k) {
    const g = new T.BoxGeometry(1, TH, D0, 16, 2, 7); g.translate(0, TH / 2, 0);
    const p = g.attributes.position, nr = g.attributes.normal, cs = new Float32Array(p.count * 3), c = new T.Color(), A = new T.Color(PALC[k][0]), B = new T.Color(PALC[k][1]), C = new T.Color(PALC[k][2]);
    const ns = (x, z, s) => Math.sin(x * 23.1 + s) * Math.cos(z * 17.3 - s * 1.7) * .5 + Math.sin(x * 51.7 + z * 39.1 + s * 3.1) * .5;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ny = nr.getY(i), arr = ny > .5, aba = ny < -.5, fy = y / TH;
      if (!arr && !aba) { const b = Math.sin(fy * PI) * .022; if (Math.abs(nr.getX(i)) > .5) x += Math.sign(x) * b * .4; if (Math.abs(nr.getZ(i)) > .5) z += Math.sign(z) * b * 1.4; }
      if (fy > .99) y += [.012 * ns(x, z, 1), .04 * (ns(x, z, 2) * .5 + .5), .014 * ns(x, z, 3), .03 * (ns(x, z, 4) * .5 + .4)][k];
      if (k === 0 && Math.abs(nr.getZ(i)) > .5 && fy > .3) z += Math.sin(x * 31) * .04 * fy;
      if (arr) c.copy(A).lerp(C, clamp(ns(x * 1.7, z * 1.3, 5 + k) * .9 - .15, 0, 1) * (k === 2 ? 1 : .6));
      else if (aba) c.copy(B).multiplyScalar(.75);
      else { const chorrea = fy > .64 - .34 * Math.max(0, ns(x * 2.1, z * 2.1, 7 + k)) * (k >= 2 ? 1 : .35); c.copy(chorrea ? A : B); if (!chorrea) c.multiplyScalar(.9 + .1 * fy); }
      cs[i * 3] = c.r; cs[i * 3 + 1] = c.g; cs[i * 3 + 2] = c.b; p.setXYZ(i, x, y, z);
    }
    g.setAttribute('color', new T.BufferAttribute(cs, 3)); g.computeVertexNormals(); return g;
  }
  // Pared de azulejos con una repisa de frascos y una barra con cucharones (se repite hacia arriba).
  function texPared(lisa) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1024; const g = cv.getContext('2d');
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.fillStyle = '#e8d2b6'; g.fillRect(0, 0, 256, 1024);
    let sm = 7; const rnd = () => (sm = sm * 16807 % 2147483647) / 2147483647;
    for (let r = 0; r < 64; r++) for (let c = -1; c < 9; c++) {
      const x = c * 32 + (r & 1) * 16, y = r * 16, l = 247 - rnd() * 7;
      g.fillStyle = `rgb(255,${l | 0},${(l - 16) | 0})`; rr(x + 1.5, y + 1.5, 29, 13, 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 4, y + 3, 18, 1.6);
    }
    // franja de azulejos de color
    for (const y0 of [480, 992]) for (let c = 0; c < 8; c++) { g.fillStyle = c & 1 ? '#7fcfc0' : '#f6a35c'; rr(c * 32 + 1.5, y0 + 1.5, 29, 13, 3); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(c * 32 + 4, y0 + 3, 18, 1.6); }
    if (lisa) { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }
    // repisa con frascos
    const yr = 270;
    g.fillStyle = 'rgba(80,40,20,.16)'; g.fillRect(14, yr + 10, 228, 10);
    const frasco = (x, w, h, cu, ta) => { g.fillStyle = 'rgba(80,40,20,.18)'; rr(x + 3, yr - h + 4, w, h, 6); g.fill(); g.fillStyle = cu; rr(x, yr - h, w, h, 6); g.fill(); g.fillStyle = ta; rr(x - 2, yr - h - 7, w + 4, 9, 3); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x + 4, yr - h + 5, 3, h - 12); };
    frasco(22, 26, 40, '#e8483a', '#9aa3ad'); g.fillStyle = '#fff3d6'; g.fillRect(22, 248, 26, 10);
    frasco(58, 22, 54, 'rgba(255,236,190,.95)', '#c98a2a'); g.strokeStyle = '#e9b84a'; g.lineWidth = 2; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(61 + k * 3, yr - 4); g.lineTo(63 + k * 3, yr - 48); g.stroke(); }
    g.fillStyle = '#c0703a'; rr(92, yr - 30, 34, 30, 5); g.fill(); g.fillStyle = '#4caf50'; for (const [x, y, r] of [[100, 232, 11], [114, 226, 12], [124, 236, 10], [106, 220, 9], [118, 214, 8]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.fillStyle = '#7ec96f'; for (const [x, y, r] of [[103, 229, 4], [117, 222, 4], [124, 233, 3]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    frasco(140, 18, 34, '#ffffff', '#d33'); frasco(166, 16, 46, '#6b3f26', '#3b2416');
    g.fillStyle = '#f5e6c8'; for (const [x, y] of [[198, 258], [212, 254], [206, 244], [222, 262], [192, 266]]) { g.beginPath(); g.ellipse(x, y, 8, 10, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#b8773e'; rr(12, yr, 232, 9, 3); g.fill(); g.fillStyle = '#9a5f2e'; g.fillRect(30, yr + 9, 8, 14); g.fillRect(218, yr + 9, 8, 14);
    // barra con cucharón, batidor y cuchara de palo
    const yb = 690; g.fillStyle = '#b9c0cb'; rr(20, yb, 216, 6, 3); g.fill();
    g.strokeStyle = '#8d96a3'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(60, yb + 6); g.lineTo(60, yb + 70); g.stroke(); g.fillStyle = '#a7b0bc'; g.beginPath(); g.arc(60, yb + 80, 13, 0, PI); g.fill();
    g.beginPath(); g.moveTo(128, yb + 6); g.lineTo(128, yb + 40); g.stroke(); g.lineWidth = 1.8; for (const a of [-1, -.4, .4, 1]) { g.beginPath(); g.ellipse(128, yb + 64, 10 * Math.abs(a), 24, 0, 0, TAU); g.stroke(); }
    g.strokeStyle = '#c78a4c'; g.lineWidth = 5; g.beginPath(); g.moveTo(194, yb + 6); g.lineTo(194, yb + 62); g.stroke(); g.fillStyle = '#c78a4c'; g.beginPath(); g.ellipse(194, yb + 76, 9, 15, 0, 0, TAU); g.fill();
    // un cuadrito con una lasaña dibujada
    g.fillStyle = 'rgba(80,40,20,.15)'; rr(84, 864, 92, 70, 6); g.fill(); g.fillStyle = '#c98a4c'; rr(80, 858, 92, 70, 6); g.fill(); g.fillStyle = '#fffaf0'; rr(88, 866, 76, 54, 3); g.fill();
    [['#f8d977', 902], ['#e0402c', 894], ['#fcf2d8', 886], ['#9c4426', 878]].forEach(([cc, y]) => { g.fillStyle = cc; rr(100, y, 52, 8, 2); g.fill(); });
    g.fillStyle = '#ff5c8a'; g.beginPath(); g.arc(126, 872, 4, 0, TAU); g.fill();
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  const TEXW = 5.26, TEXH = 21;       // lo que mide la textura de la pared, en capas de lasaña
  // Piso de baldosas.
  function texPiso() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = (i + j) & 1 ? '#d88a5a' : '#f6e7cf'; g.fillRect(i * 32, j * 32, 32, 32); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(i * 32 + 3, j * 32 + 3, 26, 3); }
    g.strokeStyle = 'rgba(90,50,30,.25)'; g.lineWidth = 2; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32, 128); g.moveTo(0, k * 32); g.lineTo(128, k * 32); g.stroke(); }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  // La vista por la ventana de la cocina: cielo, mar y un islote con una palmera.
  function texVentana() {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = cv.getContext('2d');
    let gr = g.createLinearGradient(0, 0, 0, 80); gr.addColorStop(0, '#6cc4f0'); gr.addColorStop(1, '#d8f2ff'); g.fillStyle = gr; g.fillRect(0, 0, 128, 82);
    gr = g.createLinearGradient(0, 80, 0, 128); gr.addColorStop(0, '#3ab6c8'); gr.addColorStop(1, '#1d86a8'); g.fillStyle = gr; g.fillRect(0, 80, 128, 48);
    g.fillStyle = '#fff'; for (const [x, y, r] of [[26, 30, 9], [36, 26, 11], [46, 31, 8], [92, 18, 7], [100, 15, 9], [108, 19, 6]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.fillStyle = '#f1d9a4'; g.beginPath(); g.ellipse(84, 84, 26, 7, 0, PI, TAU); g.fill(); g.fillStyle = '#5bb05a'; g.beginPath(); g.ellipse(80, 80, 14, 6, 0, PI, TAU); g.fill();
    g.strokeStyle = '#8a5a34'; g.lineWidth = 3; g.beginPath(); g.moveTo(88, 80); g.quadraticCurveTo(90, 66, 86, 56); g.stroke();
    g.fillStyle = '#3f9b4a'; for (const a of [-2.6, -1.9, -1.2, -.5, .2]) { g.beginPath(); g.ellipse(86 + Math.cos(a) * 9, 56 + Math.sin(a) * 4, 10, 3, a, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 9; k++) g.fillRect((k * 37) % 120, 92 + (k * 13) % 30, 8, 1.5);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
  }

  MINI.registra({ id: 'torre', n: 'Torre de Lasaña', d: 'Toca para soltar cada capa justo encima de tu torre: lo que sobresale se cae. Gana la torre más alta.', formatos: ['libre', '2v2'], crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.OrthographicCamera(-8, 8, 4.5, -4.5, 1, ZCAM * 2.6);
    const P = jug.map((j, i) => ({
      j, i, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2),
      capas: [{ c: 0, w: W0, tp: 0, t0: -9, perf: 0, br: 1 }], h: 0, perf: 0, racha: 0, maxR: 0, tAlt: 0, fallos: 0, cortes: 0, des: Math.random(),
      sl: null, prox: .15, lado: Math.random() < .5 ? 1 : -1, toques: [], ia: { tt: Infinity, pol: null }
    }));
    const HUM = P.filter(p => p.hum);
    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, ult = false;
    const fin = new Promise(r => { finOk = r; });

    /* ---------- reglas ---------- */
    const top = p => p.capas[p.capas.length - 1];
    const vel = p => Math.min(VMAX, V0 + VK * p.h);
    // dónde va la capa que se mueve en el tiempo tt: sale de un lado, cruza hasta el otro y regresa (siempre a la misma velocidad)
    function xEn(s, tt) { const L = 2 * R, u = Math.max(0, tt - s.t0) * s.v % (2 * L); return s.lado * (u < L ? R - u : u - L - R); }
    function nueva(p) {
      p.lado = -p.lado;
      p.sl = { t0: p.prox, lado: p.lado, v: vel(p), w: top(p).w, tp: p.capas.length % 4 };
      if (!p.hum || p.auto) planea(p);
    }
    // La máquina apunta a la pasada en que la capa queda justo encima (la primera, o a veces la segunda) con su pulso desparejo.
    function planea(p) {
      const s = p.sl, L = p.auto || p.ia.pol || NIV[p.niv], c = top(p).c;
      const u = Math.random() < L.duda ? 3 * R + s.lado * c : R - s.lado * c;
      let tt = s.t0 + u / s.v + gauss() * L.sd + (L.sesgo || 0);
      if (Math.random() < L.err) tt = s.t0 + (.05 + Math.random() * 1.9) * R / s.v;   // se le fue el dedo
      p.ia.tt = Math.max(s.t0 + .03, tt);
    }
    function suelta(p, tt) {
      const s = p.sl; if (!s) return; p.sl = null; p.ia.tt = Infinity;
      const x = xEn(s, tt), q = top(p), d = x - q.c, ad = Math.abs(d), h0 = p.h; let res;
      if (ad <= PERF) {
        p.racha++; p.perf++; if (p.racha > p.maxR) p.maxR = p.racha;
        const w = Math.min(W0, q.w + (p.racha >= RCRECE ? CRECE : CPERF));
        p.capas.push({ c: q.c, w, tp: s.tp, t0: tt, perf: 1, br: .93 + Math.random() * .12 }); res = { k: 'perf', crece: p.racha >= RCRECE && w > q.w + 1e-6 };
      } else if (ad < q.w - MINW) {
        p.racha = 0; p.cortes++;
        p.capas.push({ c: q.c + d / 2, w: q.w - ad, tp: s.tp, t0: tt, perf: 0, br: .93 + Math.random() * .12 });
        res = { k: 'corte', trozo: { c: q.c + Math.sign(d) * (q.w / 2 + ad / 2), w: ad }, lado: Math.sign(d) };
      } else {
        p.racha = 0; p.fallos++;
        const caen = []; for (let k = 0; k < CAEN && p.capas.length > 1; k++) caen.push(p.capas.pop());
        res = { k: 'fallo', caen, lado: Math.sign(d) || 1 };
      }
      p.h = p.capas.length - 1; if (p.h !== h0) p.tAlt = tt;
      p.prox = tt + CAIDA + (res.k === 'fallo' ? ATURDE : ESPERA);
      if (V) V.suelta(p, res, s, x, tt, h0);
    }
    // Las personas: teclado y mando (X.ent) y además el dedo o el ratón (los anota quien escucha, con su hora exacta).
    function persona(p, h) {
      const e = X.ent.leer(p.i);
      if (e.ap) p.toques.push(t - h * .5);
      if (!p.toques.length) return;
      const l = p.toques; p.toques = [];
      if (fase !== 'juego' || !p.sl) return;
      for (let tt of l) { tt -= LAT; if (tt >= p.sl.t0 && tt <= t + .001) { suelta(p, tt); if (V) V.toco(p); break; } }
    }
    // 2 contra 2: las capas de los dos se suman (gana el equipo más alto; si empatan, el de más perfectas)
    const EQ = X.formato === '2v2' && n === 4 && X.equipo ? X.equipo.slice() : null;
    const altEq = e => { let s = 0; for (const p of P) if (EQ[p.i] === e) s += p.h; return s; }, perfEq = e => { let s = 0; for (const p of P) if (EQ[p.i] === e) s += p.perf; return s; };
    function termina() {
      fase = 'remate'; tRem = 0;
      for (const p of P) { p.sl = null; p.ia.tt = Infinity; }
      const l = P.slice().sort((a, b) => b.h - a.h || b.perf - a.perf || a.tAlt - b.tAlt || a.des - b.des);
      if (EQ) { const a = altEq(0), b = altEq(1), pa = perfEq(0), pb = perfEq(1), g = a !== b ? (a > b ? 0 : 1) : pa !== pb ? (pa > pb ? 0 : 1) : (Math.random() < .5 ? 0 : 1); l.sort((x, y) => (EQ[x.i] === g ? 0 : 1) - (EQ[y.i] === g ? 0 : 1) || y.h - x.h || y.perf - x.perf || x.tAlt - y.tAlt); }
      orden = l.map(p => p.i); ganador = l[0];
      if (pr) { hecho = true; finOk(orden); return; }
      V.tiempo();
    }
    function remata() { if (hecho) return; hecho = true; finOk(orden); }

    // el dedo (su mitad de la pantalla si son dos) y el ratón con una sola persona
    const oyentes = [], oye = (ev, f, op) => { window.addEventListener(ev, f, op); oyentes.push(() => window.removeEventListener(ev, f, op)); };
    if (HUM.length && !pr && !X.demo) {
      const fuera = tg => tg && tg.closest && tg.closest('button, .mn-caja, .mn-res');
      const ahora = () => { const ms = performance.now(); return ms; };
      oye('touchstart', e => {
        const r = X.dom.getBoundingClientRect(), ms = ahora();
        for (const tc of e.changedTouches) {
          if (fuera(tc.target)) continue;
          const p = HUM.length > 1 && V ? V.quien(tc.clientX - r.left, tc.clientY - r.top) : HUM[0]; if (!p) continue;
          p.toques.push({ ms });
        }
      }, { passive: true });
      if (HUM.length === 1) oye('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0 || fuera(e.target)) return; HUM[0].toques.push({ ms: ahora() }); });
    }
    // los toques del dedo llegan con la hora del navegador: se pasan a la hora del juego
    function horaToques() {
      const ms = performance.now();
      for (const p of HUM) for (let k = 0; k < p.toques.length; k++) { const q = p.toques[k]; if (typeof q === 'object') p.toques[k] = t - Math.max(0, (ms - q.ms) / 1000); }
    }

    /* ---------- música: una tarantela chiquita en la menor (solo con personas y sonido) ---------- */
    const MUS = { sig: 0, k: 0, on: false };
    const ACO = [[220, 261.6, 329.6], [164.8, 207.7, 246.9], [220, 261.6, 329.6], [164.8, 207.7, 246.9], [146.8, 174.6, 220], [220, 261.6, 329.6], [164.8, 207.7, 246.9], [220, 261.6, 329.6]];
    const MELO = [0, 2, 1, 2, 0, 1, 0, 2, 1, 2, 0, 2];
    function musica() {
      if (!MUS.on || !X.son || X.son.mudo || X.demo) return;
      const paso = ult ? .158 : .19;
      if (MUS.sig < tv - .3) MUS.sig = tv;
      while (MUS.sig < tv + .12) {
        const d = Math.max(0, MUS.sig - tv), k = MUS.k, ac = ACO[Math.floor(k / 6) % 8], b = k % 6;
        if (b === 0 || b === 3) X.son.tono(ac[0] / 2, ac[0] / 2, .16, 'sine', .07, d);
        const f = ac[MELO[k % 12]] * 2 * (b === 5 && (k / 6 | 0) % 2 ? 1.122 : 1);
        X.son.tono(f, f, .09, 'triangle', b === 0 ? .045 : .03, d);
        if (b === 1 || b === 4) X.son.ruido(.03, 6000, 4000, .018, 1.4, d);
        MUS.sig += paso; MUS.k++;
      }
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego') {
        t += dt; horaToques();
        for (const p of P) {
          if (!p.sl && t >= p.prox && p.prox < DUR) nueva(p);
          if (p.hum && !p.auto) persona(p, dt);
          else if (p.sl && t >= p.ia.tt) suelta(p, p.ia.tt);
        }
        if (!ult && t >= DUR - ULT) { ult = true; if (V) V.ultimos(); }
        if (t >= DUR) termina();
        musica();
      } else if (fase === 'intro' || fase === 'cuenta') { for (const p of HUM) { X.ent.leer(p.i); p.toques.length = 0; } }
      else if (fase === 'remate') tRem += dt;
      if (V) V.cuadro(dt);
    }

    /* ---------- todo lo que se ve ---------- */
    function vista() {
      const ch = MINI.chispas(esc, 420), conDom = !X.demo, propios = [], tmp = [];
      const v3 = new T.Vector3(), ob = new T.Object3D(), col = new T.Color();
      let W = 1280, H = 720, U = 1 / 60, insT = 0, insB = 0, insL = 0, insR = 0, modo = 'juego', LAY = null, tCoc = 0, flashYa = false, resYa = false, festeYa = false, temb = 0, libre = null;
      let sem = 20261209; const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647;
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 14) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 12) => pz(new T.SphereGeometry(r, k, Math.max(5, Math.round(k * .7))), c);
      const elip = (rx, ry, rz, c, k = 12) => { const m = bola(1, c, k); m.scale.set(rx, ry, rz); return m; };
      const cono = (r, h, c, k = 10) => pz(new T.ConeGeometry(r, h, k), c);
      const toro = (Rr, r, c, k = 20) => pz(new T.TorusGeometry(Rr, r, 8, k), c);
      const G = (...l) => { const g = new T.Group(); l.forEach(o => g.add(o)); return g; };
      // junta muchas piezas en una sola malla con el color en los vértices
      function funde(g) {
        g.updateMatrixWorld(true);
        const pos = [], nor = [], cl = [], nm = new T.Matrix3(), c = new T.Color();
        g.traverse(m => {
          if (!m.isMesh) return;
          const ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = ge.attributes.position, nr = ge.attributes.normal;
          c.set(m.userData.c || '#ffffff'); nm.getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); nor.push(v3.x, v3.y, v3.z); cl.push(c.r, c.g, c.b); }
          if (ge !== m.geometry) ge.dispose();
        });
        tmp.forEach(q => q.dispose()); tmp.length = 0;
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); propios.push(o); return o;
      }
      const mMate = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, envMapIntensity: .3 });
      const mLiso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, envMapIntensity: .6 });
      const mLuz = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      const mFondo = new T.MeshBasicMaterial({ color: FONDO, toneMapped: false });
      propios.push(mMate, mLiso, mLuz, mFondo);
      const mCapa = [.66, .72, .5, .3].map(r => new T.MeshStandardMaterial({ vertexColors: true, roughness: r, envMapIntensity: .4 }));
      const gCapa = [0, 1, 2, 3].map(capaGeo); propios.push(...mCapa, ...gCapa);
      const texP = texPared(), texS = texPiso(); propios.push(texP, texS);

      /* ---------- luz ---------- */
      esc.background = new T.Color(FONDO); esc.environment = X.env;
      const hemi = new T.HemisphereLight('#fff7ec', '#e8c2a0', 1.05), sol = new T.DirectionalLight('#fff1dc', 2.25);
      sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .03;
      esc.add(hemi, sol, sol.target);
      const LUZ = new T.Vector3(-.42, 1, .62).normalize();
      // la luz viene de arriba a la izquierda y de adelante, vista desde el carril (que está inclinado)
      function luz(rot, cx, cy, cz, ext) {
        v3.copy(LUZ).applyEuler(rot); sol.position.set(cx + v3.x * 120, cy + v3.y * 120, cz + v3.z * 120); sol.target.position.set(cx, cy, cz);
        const sc = sol.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 400; sc.updateProjectionMatrix();
      }

      /* ---------- un carril por jugador ---------- */
      // mesada (se estira al ancho del carril), horno debajo, fuente, escalera, cocinero y las capas
      const geoMesa = funde(G(at(caja(1, .2, 2.1, '#f6ecdc', .3), 0, -.1, .02), at(caja(1, .07, .06, '#d9c6aa'), 0, -.03, 1.07), at(caja(1, 2.7, .12, '#e7b77f'), 0, -1.55, .98), at(caja(1, .05, .04, '#c99a63'), 0, -.32, 1.05)));
      const geoHorno = funde(G(
        at(caja(2.5, 2.35, .14, '#86cdbf', .3), 0, -1.55, 1.05), at(caja(2.1, .1, .1, '#dfe4ea', .5), 0, -.5, 1.18), at(cil(.05, .05, .14, '#dfe4ea', 8), -.9, -.5, 1.12), at(cil(.05, .05, .14, '#dfe4ea', 8), .9, -.5, 1.12),
        at(caja(2.05, 1.15, .05, '#2b2d36', .3), 0, -1.35, 1.12),
        ...[-.75, -.25, .25, .75].map(x => at(rt(cil(.075, .075, .08, '#f6f1e6', 12), PI / 2, 0, 0), x, -.17, 1.12))));
      const geoVidrio = funde(G(at(caja(1.8, .9, .02, '#ff9a3c'), 0, -1.35, 1.15), at(caja(1.5, .12, .025, '#ffd27a'), 0, -1.68, 1.16)));
      const geoEsc = (() => { const l = [at(caja(.08, LL, .08, '#d39a5f'), -.52, LL / 2, 0), at(caja(.08, LL, .08, '#d39a5f'), .52, LL / 2, 0)]; for (let y = .3; y < LL; y += .36) l.push(at(caja(1.04, .06, .07, '#e2b07a'), 0, y, 0)); return funde(G(...l)); })();
      const geoGorro = funde(G(at(cil(.37, .35, .2, '#ffffff', 18), 0, .1, 0), at(cil(.375, .375, .05, '#ffffff', 18), 0, .02, 0), at(bola(.27, '#ffffff', 14), 0, .37, 0),
        ...[0, 1, 2, 3, 4].map(k => at(bola(.19, '#fbf7ef', 12), Math.cos(k * TAU / 5) * .22, .33, Math.sin(k * TAU / 5) * .22))));
      const geoCorona = funde(G(at(cil(.2, .19, .1, '#ffc531', 16), 0, 0, 0), ...[0, 1, 2, 3, 4].map(k => at(cono(.06, .16, '#ffc531', 6), Math.cos(k * TAU / 5) * .17, .12, Math.sin(k * TAU / 5) * .17)), ...[0, 1, 2, 3, 4].map(k => at(bola(.03, '#ff5c8a', 6), Math.cos(k * TAU / 5 + .6) * .2, 0, Math.sin(k * TAU / 5 + .6) * .2))));
      // el aro blanco que se abre en un perfecto
      const geoAro = (() => { const l = [at(caja(1, .02, .07, '#ffffff'), 0, 0, D0 / 2), at(caja(1, .02, .07, '#ffffff'), 0, 0, -D0 / 2), at(caja(.07, .02, D0, '#ffffff'), .5, 0, 0), at(caja(.07, .02, D0, '#ffffff'), -.5, 0, 0)]; return funde(G(...l)); })();
      const mOro = new T.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .3, envMapIntensity: 1 }); propios.push(mOro);

      const C = P.map((p, i) => {
        const g = new T.Group(), ven = new T.Group(); esc.add(g, ven);
        const mesa = new T.Mesh(geoMesa, mMate); mesa.receiveShadow = true; g.add(mesa);
        const horno = new T.Mesh(geoHorno, mLiso); g.add(horno);
        const mV = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); propios.push(mV);
        const vidrio = new T.Mesh(geoVidrio, mV); g.add(vidrio);
        // la fuente de cerámica del color de cada quien
        const cf = p.j.col, fw = W0 + .26, fd = D0 + .26;
        const fuente = new T.Mesh(funde(G(at(caja(fw, .08, fd, cf, .3), 0, .04, 0), at(caja(fw, .32, .1, cf, .3), 0, .16, fd / 2 - .05), at(caja(fw, .32, .1, cf, .3), 0, .16, -fd / 2 + .05), at(caja(.1, .32, fd, cf, .3), fw / 2 - .05, .16, 0), at(caja(.1, .32, fd, cf, .3), -fw / 2 + .05, .16, 0),
          at(caja(fw + .05, .04, .13, '#ffffff', .3), 0, .33, fd / 2 - .05), at(caja(fw + .05, .04, .13, '#ffffff', .3), 0, .33, -fd / 2 + .05), at(caja(.26, .1, .5, cf, .3), fw / 2 + .1, .24, 0), at(caja(.26, .1, .5, cf, .3), -fw / 2 - .1, .24, 0))), mLiso);
        fuente.castShadow = fuente.receiveShadow = true; g.add(fuente);
        const escalera = new T.Mesh(geoEsc, mMate); escalera.castShadow = true; g.add(escalera);
        // las capas: una malla por tipo con todas las de esa torre (y la que se mueve y los pedazos que caen)
        const im = gCapa.map((ge, k) => { const m = new T.InstancedMesh(ge, mCapa[k], 48); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let q = 0; q < 48; q++) m.setColorAt(q, col.setRGB(1, 1, 1)); m.count = 0; g.add(m); return m; });
        const mA = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }); propios.push(mA);
        const aro = new T.Mesh(geoAro, mA); aro.visible = false; g.add(aro);
        // el cocinero, con su gorro (y una cinta de su color)
        const fig = X.figura(p.j), porta = new T.Group(); fig.scale.setScalar(FS); porta.add(fig); g.add(porta);
        const f = fig.fig;
        if (f && f.head) {
          const gorro = new T.Mesh(geoGorro, mLiso); gorro.position.set(0, .27, -.03); gorro.rotation.x = -.1; gorro.castShadow = true; f.head.add(gorro);
          const cinta = new T.Mesh(funde(G(at(cil(.378, .378, .06, cf, 18), 0, .07, 0))), mLiso); gorro.add(cinta);
        }
        const corona = new T.Mesh(geoCorona, mOro); corona.visible = false; if (f && f.head) { corona.position.set(0, 1.02, -.03); f.head.add(corona); } else g.add(corona);
        // la pared de atrás (se mueve con la torre) y el marco del color de cada quien
        const mP = new T.MeshLambertMaterial({ map: texP.clone(), color: new T.Color('#ffffff').lerp(new T.Color(cf), .1) }); mP.map.needsUpdate = true; propios.push(mP, mP.map);
        const pared = new T.Mesh(new T.PlaneGeometry(1, 1), mP); pared.receiveShadow = true; ven.add(pared); propios.push(pared.geometry);
        const mM = new T.MeshStandardMaterial({ color: cf, roughness: .32, metalness: 0, envMapIntensity: .7 }); propios.push(mM);
        const marco = new T.Mesh(new T.BufferGeometry(), mM); ven.add(marco);
        return { p, g, ven, mesa, horno, vidrio, mV, fuente, escalera, im, aro, mA, tAro: -9, fig, porta, corona, pared, mP, marco,
          ysb: -1, vTop: YB, cx: 0, temb: 0, caen: [], salpica: [], golpe: 0, festeja: 0, susto: 0, gesto: '', fase: rs() * 9, hito: 0, k: 1, L: null, fase0: i * .31 };
      });
      const gesto = (c, k) => { if (c.gesto !== k) { c.gesto = k; try { c.fig.gesto(k); } catch (e) { /* ese gesto no existe */ } } };

      /* ---------- la franja de abajo: debajo de la mesa, Frida ---------- */
      const tiraV = new T.Group(), tira = new T.Group(); esc.add(tiraV, tira);
      const mSombra = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); propios.push(mSombra);
      const geoDeg = (() => { const g = new T.PlaneGeometry(1, 1, 1, 6), p = g.attributes.position, c = [], a = new T.Color('#7a5038'), b = new T.Color('#3a241a'), q = new T.Color(); for (let i = 0; i < p.count; i++) { q.copy(b).lerp(a, p.getY(i) + .5); c.push(q.r, q.g, q.b); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); propios.push(g); return g; })();
      const bajo = new T.Mesh(geoDeg, mSombra); tiraV.add(bajo);
      const tabla = new T.Mesh(funde(G(at(caja(1, .74, .3, '#c98d55'), 0, .13, 0), at(caja(1, .24, .34, '#a96d3a'), 0, -.36, .02), at(caja(1, .05, .36, '#e3ad73'), 0, .5, .02))), mMate); tiraV.add(tabla);
      const mPiso = new T.MeshLambertMaterial({ map: texS }); propios.push(mPiso);
      const suelo = new T.Mesh(new T.PlaneGeometry(1, 3.4), mPiso); suelo.rotation.x = -PI / 2; suelo.position.z = .2; suelo.receiveShadow = true; tira.add(suelo); propios.push(suelo.geometry);
      // manchas de comida en el suelo
      const geoMancha = (() => { const g = new T.SphereGeometry(1, 14, 6, 0, TAU, 0, PI / 2); g.scale(1, .22, 1); propios.push(g); return g; })();
      const mMan = new T.MeshStandardMaterial({ roughness: .35, envMapIntensity: .4 }); propios.push(mMan);
      const manchas = new T.InstancedMesh(geoMancha, mMan, 14); manchas.frustumCulled = false; manchas.count = 0; for (let q = 0; q < 14; q++) manchas.setColorAt(q, col.setRGB(1, 1, 1)); tira.add(manchas);
      const MAN = [];
      // Frida, la beagle de Lucho
      function beagle() {
        const CA = '#c98042', BL = '#fffaf0', NE = '#2a2326', OR = '#8a4a22';
        const cuerpo = funde(G(at(elip(.2, .2, .36, CA), 0, .46, 0), at(elip(.17, .1, .27, NE), 0, .58, -.05), at(elip(.15, .15, .24, BL), 0, .39, .1), at(elip(.12, .14, .12, BL), 0, .5, .26)));
        const cab = new T.Group(), cola = new T.Group(), patas = [];
        cab.add(new T.Mesh(funde(G(at(elip(.17, .16, .19, CA), 0, 0, 0), at(elip(.1, .085, .13, BL), 0, -.05, .15), at(elip(.04, .12, .05, BL), 0, .06, .14), at(bola(.045, NE, 8), 0, -.02, .28), at(bola(.03, NE, 8), .08, .05, .15), at(bola(.03, NE, 8), -.08, .05, .15),
          at(rt(elip(.055, .18, .1, OR), 0, 0, .18), .17, -.07, -.01), at(rt(elip(.055, .18, .1, OR), 0, 0, -.18), -.17, -.07, -.01))), mMate));
        cab.position.set(0, .66, .34);
        cola.add(new T.Mesh(funde(G(at(rt(cil(.03, .045, .32, CA, 7), -.5, 0, 0), 0, .14, -.06), at(elip(.045, .07, .045, BL), 0, .28, -.14))), mMate)); cola.position.set(0, .56, -.32);
        const gp = funde(G(at(cil(.055, .05, .34, BL, 8), 0, -.17, 0), at(elip(.065, .04, .09, BL), 0, -.33, .03)));
        for (const [x, z] of [[.11, .22], [-.11, .22], [.11, -.2], [-.11, -.2]]) { const q = new T.Group(); q.add(new T.Mesh(gp, mMate)); q.position.set(x, .36, z); patas.push(q); }
        const g = G(new T.Mesh(cuerpo, mMate), cab, cola, ...patas); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
        return { g, cab, cola, patas };
      }
      const FR = Object.assign(beagle(), { x: 0, y0: 0, z0: .25, dir: 1, est: 'sienta', meta: -1, tc: 0, nam: 0, vx: 0, mira: 0, tMira: 0 });
      tira.add(FR.g);

      /* ---------- la cocina entera (solo al final) ---------- */
      const SP = 3.3, cocina = new T.Group(); cocina.visible = false; esc.add(cocina);
      const xsCoc = (() => { const l = []; for (let k = 0; k < n; k++) l.push((k - (n - 1) / 2) * SP); return l; })();
      {
        const xL = xsCoc[0] - 2.3, xR = xsCoc[n - 1] + 2.3, wM = xR - xL, cxM = (xL + xR) / 2;
        const l = [at(caja(wM, .22, 3.5, '#f6ecdc', .3), cxM, -.11, -.6), at(caja(wM, .07, .06, '#d9c6aa'), cxM, -.03, 1.1), at(caja(wM, 2.4, .12, '#e7b77f'), cxM, -1.5, 1.0), at(caja(wM, .2, .1, '#a7794a'), cxM, -2.6, .95)];
        for (let x = xL + .9; x < xR - .5; x += 1.8) l.push(at(caja(1.7, 2.05, .05, '#efc38c', .2), x, -1.45, 1.07), at(caja(.5, .06, .06, '#dfe4ea', .5), x, -.65, 1.12));
        // el horno grande con la cocina encima (a la derecha) y una olla que humea
        const xh = xR + 1.45;
        l.push(at(caja(2.8, 2.82, 3.4, '#86cdbf', .2), xh, -1.2, -.65), at(caja(2.9, .12, 3.5, '#2b2d36', .3), xh, .24, -.65), at(caja(2.2, .12, .1, '#dfe4ea', .5), xh, -.55, 1.12),
          at(caja(2.4, 1.3, .05, '#2b2d36', .3), xh, -1.45, 1.06), ...[-.9, -.3, .3, .9].map(x => at(rt(cil(.1, .1, .1, '#f6f1e6', 12), PI / 2, 0, 0), xh + x, -.15, 1.08)),
          at(cil(.55, .5, .7, '#dfe4ea', 20), xh - .35, .65, -.1), at(toro(.55, .05, '#c9ced6'), xh - .35, 1.0, -.1), at(cil(.6, .6, .06, '#c9ced6', 20), xh - .35, 1.05, -.1), at(bola(.08, '#2b2d36', 8), xh - .35, 1.12, -.1));
        // la refri a la izquierda
        const xf = xL - 1.35; l.push(at(caja(2.4, 6.4, 3.4, '#f7f1e6', .12), xf, .6, -.65), at(caja(2.42, .05, 3.42, '#d8d0c2'), xf, 1.6, -.65), at(caja(.12, 1.4, .14, '#c9ced6', .5), xf + .9, 2.6, 1.1), at(caja(.12, 1.8, .14, '#c9ced6', .5), xf + .9, .2, 1.1),
          at(bola(.12, '#ff5c8a', 10), xf - .5, 3.2, 1.08), at(bola(.1, '#3fd8c6', 10), xf - .1, 2.9, 1.08), at(caja(.4, .5, .04, '#ffffff'), xf - .3, 2.3, 1.07));
        // el piso y una repisa larga con frascos detrás de las torres
        l.push(at(caja(wM + 14, .1, 6, '#e9d4b8'), cxM + 1, -2.75, 1.8));
        l.push(at(caja(wM + 2, .12, .5, '#b8773e', .3), cxM, 2.4, -2.1));
        for (let x = xL + .4; x < xR; x += .95) { const cc = ['#e8483a', '#f8d977', '#4caf50', '#ffffff', '#c0703a'][Math.floor(rs() * 5)], h = .35 + rs() * .3; l.push(at(cil(.15, .15, h, cc, 10), x, 2.46 + h / 2, -2.05), at(cil(.16, .16, .07, '#9aa3ad', 10), x, 2.49 + h, -2.05)); }
        const mc = new T.Mesh(funde(G(...l)), mMate); mc.castShadow = mc.receiveShadow = true; cocina.add(mc);
        const mVen = new T.MeshBasicMaterial({ map: texVentana(), toneMapped: false }); propios.push(mVen, mVen.map);
        const ventana = new T.Mesh(new T.PlaneGeometry(5, 3.4), mVen); ventana.position.set(cxM, 5.6, -2.3); propios.push(ventana.geometry); cocina.add(ventana);
        const marcoV = new T.Mesh(funde(G(at(caja(5.4, .25, .2, '#ffffff', .3), cxM, 7.4, -2.26), at(caja(5.4, .25, .2, '#ffffff', .3), cxM, 3.8, -2.26), at(caja(.25, 3.8, .2, '#ffffff', .3), cxM - 2.6, 5.6, -2.26), at(caja(.25, 3.8, .2, '#ffffff', .3), cxM + 2.6, 5.6, -2.26), at(caja(.12, 3.4, .1, '#ffffff'), cxM, 5.6, -2.26), at(caja(5.6, .18, .5, '#ffffff', .3), cxM, 3.62, -2.1))), mLiso);
        cocina.add(marcoV);
        const mPc = new T.MeshLambertMaterial({ map: texPared(true) }); mPc.map.repeat.set((wM + 90) / TEXW, 90 / TEXH); propios.push(mPc, mPc.map);
        const pc = new T.Mesh(new T.PlaneGeometry(wM + 90, 90), mPc); pc.position.set(cxM + 1, 42, -2.36); pc.receiveShadow = true; propios.push(pc.geometry); cocina.add(pc);
        const vh = new T.Mesh(funde(G(at(caja(2.1, 1.0, .02, '#ff9a3c'), xh, -1.45, 1.1))), mLuz); cocina.add(vh);
        const pisoK = new T.Mesh(new T.PlaneGeometry(wM + 90, 14), new T.MeshLambertMaterial({ map: (() => { const t = texS.clone(); t.needsUpdate = true; t.repeat.set((wM + 90) / 2.2, 14 / 2.2); propios.push(t); return t; })() }));
        pisoK.rotation.x = -PI / 2; pisoK.position.set(cxM + 1, -2.69, 5.8); pisoK.receiveShadow = true; propios.push(pisoK.geometry, pisoK.material); cocina.add(pisoK);
      }
      const vapor = { t: 0 };

      /* ---------- textos encima ---------- */
      let reloj = null, relS = null, relN = -1; const fichas = [], pops = [], altos = [], totE = []; let dedos = [];
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('tz-raiz');
        reloj = MINI.el('div', 'tz-reloj', null, X.dom); reloj.innerHTML = SVG.reloj; relS = reloj.appendChild(document.createElement('span')); reloj.hidden = true;
        if (EQ) { reloj.classList.add('tz-eqs'); for (let e = 0; e < 2; e++) { const b = MINI.el('b', 'tz-eq tz-eq' + e, '0'); if (e) reloj.appendChild(b); else reloj.prepend(b); totE.push(b); } }
        P.forEach(p => {
          const f = MINI.el('div', 'tz-ficha', null, X.dom); f.style.setProperty('--c', p.j.col); f.hidden = true; if (EQ) f.style.boxShadow = '0 0 0 2.5px ' + (EQ[p.i] ? '#e5484d' : '#2f7de1') + ', 0 4px 10px rgba(110, 60, 30, .16)';
          const cor = MINI.el('i', 'tz-cor', null, f); cor.innerHTML = SVG.corona; MINI.el('i', 'tz-pto', null, f); MINI.el('b', null, p.j.n, f);
          const num = MINI.el('span', 'tz-n', '0', f), ra = MINI.el('span', 'tz-racha', '', f);
          fichas.push({ f, num, ra, h: 0, r: 0 });
          const a = MINI.el('div', 'tz-alto', null, X.dom); a.style.setProperty('--c', p.j.col); a.hidden = true; a.innerHTML = '<i></i><b>0</b>'; a.firstChild.innerHTML = SVG.corona; a.firstChild.style.visibility = 'hidden';
          altos.push({ a, b: a.lastChild, cor: a.firstChild, v: -1 });
        });
        const dedo = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
        // la pista de cada persona: su tecla (o su mitad de la pantalla en el celular)
        dedos = HUM.map((p, h) => { const d = MINI.el('div', 'tz-dedo', null, X.dom); d.innerHTML = SVG.dedo; MINI.el('span', null, dedo && h < 2 ? (HUM.length > 1 ? 'toca tu mitad' : 'toca para soltar') : HUM.length === 1 ? 'Espacio o clic para soltar' : ['Espacio', 'Enter', 'O', '0 (numérico)'][h] + ' para soltar', d); d.hidden = true; return { d, p }; });
      }
      function pop(c, txt, malo, gr) {
        if (!conDom || !c.L) return;
        const e = MINI.el('div', 'tz-pop' + (malo ? ' tz-malo' : ''), txt, X.dom); e.style.setProperty('--c', malo ? '#c0392b' : c.p.j.col);
        const L = c.L, f = clamp(L.w * (gr ? .1 : .085), 14, gr ? 40 : 32); e.style.setProperty('--f', f.toFixed(0) + 'px');
        v3.set(c.cx, c.vTop + .4, 0); c.g.localToWorld(v3); const [x, y] = aPx(v3);
        e.style.left = clamp(x, L.x + 40, L.x + L.w - 40).toFixed(0) + 'px'; e.style.top = clamp(y, L.y + 34, L.y + L.h).toFixed(0) + 'px';
        pops.forEach(q => { if (q.c === c) q.t = Math.min(q.t, .001); });
        pops.push({ e, t: 1, c });
      }
      const aPx = v => { const q = v.clone().project(cam); return [(q.x * .5 + .5) * W, (-q.y * .5 + .5) * H]; };

      /* ---------- dónde va cada cosa en la pantalla ---------- */
      // Orden de los carriles: la primera persona a la izquierda y la segunda a la derecha (así cada quien toca su mitad).
      const VIS = (() => {
        const h = HUM.map(p => p.i), m = P.filter(p => !p.hum).map(p => p.i);
        if (EQ) { const e0 = h.length ? EQ[h[0]] : 0, pri = i => (EQ[i] === e0 ? 0 : 2) + (P[i].hum ? (h.length === 2 && EQ[i] !== e0 ? 1 : 0) : (EQ[i] === e0 ? 1 : 0)); return P.map(p => p.i).sort((a, b) => pri(a) - pri(b)); }
        return h.length === 2 ? [h[0], ...m, h[1]] : [...h, ...m];
      })();
      function insets() {
        const pr0 = MINI.el('div', null, null, X.dom); pr0.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
        const s = getComputedStyle(pr0); insT = parseFloat(s.paddingTop) || 0; insR = parseFloat(s.paddingRight) || 0; insB = parseFloat(s.paddingBottom) || 0; insL = parseFloat(s.paddingLeft) || 0; pr0.remove();
      }
      function distribuye() {
        insets();
        const M = Math.round(clamp(Math.min(W, H) * .012, 4, 9)), gap = M, bajito = H < 520;
        const arriba = insT + (bajito ? 41 : 56), fh = Math.round(clamp(H * .115, 44, 104)), ft = fh + insB;
        const ax = insL + M, ay = arriba, aw = W - insL - insR - 2 * M, ah = H - arriba - ft - gap;
        const port = W / H < 1.05, nh = HUM.length;
        let filas;
        if (!port) {
          const pes = VIS.map(i => nh === 1 && n > 2 ? (P[i].hum ? (n === 3 ? .46 : .4) : (n === 3 ? .27 : .2)) : nh === 2 && n === 4 ? (P[i].hum ? .3 : .2) : 1);
          filas = [{ a: 1, c: VIS.map((i, k) => ({ i, w: pes[k] })) }];
        } else if (n === 2) filas = [{ a: nh === 1 ? .54 : .5, c: [{ i: VIS[0], w: 1 }] }, { a: nh === 1 ? .46 : .5, c: [{ i: VIS[1], w: 1 }] }];
        else if (nh === 1 || nh === 2) filas = [{ a: nh === 1 ? .56 : .58, c: VIS.slice(0, nh).map(i => ({ i, w: 1 })) }, { a: nh === 1 ? .44 : .42, c: VIS.slice(nh).map(i => ({ i, w: 1 })), igual: nh === 2 && n === 3 }];
        else filas = [{ a: .5, c: VIS.slice(0, 2).map(i => ({ i, w: 1 })) }, { a: .5, c: VIS.slice(2).map(i => ({ i, w: 1 })), igual: true }];
        const nf = filas.length, sa = filas.reduce((s, f) => s + f.a, 0), out = [];
        let y = ay;
        filas.forEach((f, r) => {
          const fhh = (ah - gap * (nf - 1)) * f.a / sa, sw = f.c.reduce((s, c) => s + c.w, 0);
          // una fila con menos carriles (y del mismo tamaño que los de arriba) va centrada
          const anc = f.igual ? (aw - gap) / 2 : null, tot = anc ? anc * f.c.length + gap * (f.c.length - 1) : aw;
          let x = ax + (aw - tot) / 2;
          f.c.forEach(c => {
            const w = anc || (aw - gap * (f.c.length - 1)) * c.w / sw;
            out[c.i] = { x, y, w, h: fhh, fila: r, z: -DZ * (nf - 1 - r) }; x += w + gap;
          });
          y += fhh + gap;
        });
        return { L: out, nf, fh, ft, gap, arriba, filas: filas.map((f, r) => out[f.c[0].i]) };
      }
      const px2x = x => (x - W / 2) * U, px2y = y => (H / 2 - y) * U;
      // un rectángulo redondeado (para el marco)
      function rrect(s, x, y, w, h, r) { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); }
      const cortinas = [];
      function arma() {
        LAY = distribuye();
        const bw = clamp(Math.min(W, H) * .011, 4, 8);
        C.forEach((c, i) => {
          const L = LAY.L[i]; c.L = L;
          L.s = Math.min(L.w / LW, L.h / HMIN); L.k = L.s * U; L.hl = L.h / L.s; L.wl = L.w / L.s;   // pixeles por unidad, mundo por unidad, alto y ancho visibles (en unidades del carril)
          L.cx = px2x(L.x + L.w / 2); L.yb = px2y(L.y + L.h);
          // la pared y el marco (el marco tapa lo que se asoma por los bordes)
          c.ven.position.set(L.cx, px2y(L.y + L.h / 2), L.z);
          c.pared.scale.set(L.w * U, L.h * U, 1); c.pared.position.set(0, 0, -2.6 * L.k);
          const m = c.mP.map; m.repeat.set(L.wl / TEXW, L.hl / TEXH); m.offset.x = .5 - m.repeat.x / 2;
          const b = bw * (c.p.hum ? 1.25 : 1) * U, r0 = 13 * U, w = L.w * U, h = L.h * U, s = new T.Shape(), hole = new T.Path();
          rrect(s, -w / 2 - b, -h / 2 - b, w + 2 * b, h + 2 * b, r0 + b); rrect(hole, -w / 2, -h / 2, w, h, r0); s.holes.push(hole);
          const ge = new T.ExtrudeGeometry(s, { depth: .4, bevelEnabled: true, bevelThickness: .12, bevelSize: b * .3, bevelSegments: 2, curveSegments: 5 });
          c.marco.geometry.dispose(); c.marco.geometry = ge; c.marco.position.z = 12 * L.k;
          c.mesa.scale.x = L.wl - .55; c.g.scale.setScalar(L.k); c.g.rotation.set(PIT, YAW, 0);
        });
        // cortinas: tapan, debajo de cada fila, lo que asoma de las torres de esa fila
        cortinas.forEach(q => { q.geometry.dispose(); esc.remove(q); }); cortinas.length = 0;
        LAY.filas.forEach(L => {
          const y0 = L.y + L.h + bw * 1.3, hh = H - y0; if (hh <= 0) return;
          const q = new T.Mesh(new T.PlaneGeometry(W * U * 1.02, hh * U), mFondo); q.position.set(0, px2y(y0 + hh / 2), L.z + DZ / 2); esc.add(q); cortinas.push(q);
        });
        // la franja de Frida
        const ss = LAY.fh / 1.6, ks = ss * U, yb = H - insB;
        LAY.ts = ss; LAY.tk = ks;
        tiraV.position.set(0, px2y(H - LAY.ft / 2), ZT - 8);
        bajo.scale.set(W * U * 1.02, LAY.ft * U, 1); bajo.position.z = 0;
        tabla.scale.set(W * U * 1.02, LAY.fh * .26 * U / .98, ks * 1.4); tabla.position.set(0, px2y(H - LAY.ft + LAY.fh * .13) - tiraV.position.y, 9);
        tira.scale.setScalar(ks); tira.rotation.set(.3, 0, 0); tira.position.set(0, px2y(yb) + .22 * ks, ZT);
        const wl = W / ss; suelo.scale.x = wl + 2; texS.repeat.set((wl + 2) / 2.2, 3.4 / 2.2);
        FR.xm = wl / 2 - .9; FR.g.scale.setScalar(1);
        // la luz y su sombra cubren toda la pantalla
        luz(new T.Euler(PIT, YAW, 0), 0, 0, -DZ * (LAY.nf - 1) / 2, Math.max(W, H) * U * .62 + 4);
      }

      /* ---------- cámara ---------- */
      const CK = { x: 0, y: 0, z: 0, hv: 6, pit: 0, yaw: 0 }, CM = Object.assign({}, CK);
      function pose(sx = 0, sy = 0) {
        cam.left = -CK.hv * W / H; cam.right = CK.hv * W / H; cam.top = CK.hv; cam.bottom = -CK.hv; cam.updateProjectionMatrix();
        const cp = Math.cos(CK.pit), sp = Math.sin(CK.pit);
        cam.position.set(CK.x + sx + Math.sin(CK.yaw) * cp * ZCAM, CK.y + sy + sp * ZCAM, CK.z + Math.cos(CK.yaw) * cp * ZCAM);
        cam.lookAt(CK.x + sx, CK.y + sy, CK.z); cam.updateMatrixWorld();
      }
      // en la cocina: el encuadre que mete la caja (x0..x1, y0..y1) en el rectángulo libre de la pantalla (en pixeles)
      function encuadre(x0, x1, y0, y1, rc) {
        const pit = .1, yaw = -.14, D = new T.Vector3(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)), Rt = new T.Vector3(0, 1, 0).cross(D).normalize(), Up = D.clone().cross(Rt).normalize();
        let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
        for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [-1.1, 1.2]) { v3.set(x, y, z); const a = v3.dot(Rt), b = v3.dot(Up); a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
        const hv = Math.max((b1 - b0) * H / (2 * rc.h), (a1 - a0) * H / (2 * rc.w)), upp = 2 * hv / H;
        const ca = (a0 + a1) / 2 - (rc.x + rc.w / 2 - W / 2) * upp, cb = (b0 + b1) / 2 + (rc.y + rc.h / 2 - H / 2) * upp;
        const c = Rt.clone().multiplyScalar(ca).add(Up.clone().multiplyScalar(cb));
        return { x: c.x, y: c.y, z: c.z, hv, pit, yaw };
      }
      function camJuego() { Object.assign(CK, { x: 0, y: 0, z: 0, hv: H / 2 * U, pit: 0, yaw: 0 }); pose(); }

      /* ---------- cada cuadro ---------- */
      const tSL = (c, p) => p.sl ? xEn(p.sl, t) : null;
      function capas(c, p, dt) {
        const cnt = [0, 0, 0, 0], ims = c.im, nC = p.capas.length;
        const pon = (tp, x, y, z, sx, sy, sz, rx, rz, br) => {
          const m = ims[tp], k = cnt[tp]; if (k >= 48) return; cnt[tp]++;
          ob.position.set(x, y, z); ob.rotation.set(rx, 0, rz); ob.scale.set(Math.max(.001, sx), Math.max(.001, sy), sz); ob.updateMatrix(); m.setMatrixAt(k, ob.matrix); m.setColorAt(k, col.setScalar(br));
        };
        for (let k = 0; k < nC; k++) {
          const q = p.capas[k], dq = t - q.t0; let y = YB + (k - 1) * TH, x = q.c, sx = 1, sy = 1, br = q.br;
          if (dq < CAIDA) y += (1 - dq / CAIDA) * HUECO;
          else if (dq < CAIDA + .24) { const a = Math.sin((dq - CAIDA) / .24 * PI); sy = 1 - .2 * a; sx = 1 + .05 * a; }
          if (c.temb > .002) { const dk = nC - 1 - k; if (dk < 8) x += Math.sin(tv * 24 + k * 1.1) * c.temb * (1 - dk / 8) * .22; }
          if (q.perf && dq < .7 && dq >= 0) br += (1 - dq / .7) * 1.4;
          pon(q.tp, x, y, 0, q.w * sx, sy, 1, 0, 0, br);
        }
        if (p.sl && fase === 'juego') {
          const s = p.sl, a = clamp((t - s.t0) / .12, 0, 1), e = a * (2 - a), x = xEn(s, t);
          pon(s.tp, x, YB + (nC - 1) * TH + HUECO + .025 * Math.sin(tv * 7), 0, s.w * e, e, 1, 0, 0, 1.05);
        }
        // pedazos que caen
        for (let k = c.caen.length - 1; k >= 0; k--) {
          const q = c.caen[k];
          if (t < q.hasta) { if (q.sigue) q.y = q.y0 + (1 - clamp((t - q.t0) / CAIDA, 0, 1)) * HUECO; }
          else {
            if (!q.suelto) { q.suelto = true; if (q.sal) salpica(c, q); }
            q.vy -= 26 * dt; q.y += q.vy * dt; q.x += q.vx * dt; q.rz += q.wz * dt; q.rx += q.wx * dt; q.z += q.vz * dt;
            const lim = c.L ? c.L.wl / 2 - q.w * .5 - .1 : 9; if (Math.abs(q.x) > lim) { q.x = Math.sign(q.x) * lim; q.vx = 0; }
          }
          const suelo0 = c.ysb / Math.cos(PIT) - 1.5;
          if (q.y < suelo0 - .4 || q.y < -40) { if (q.w > .14 && modo === 'juego') mancha(c, q); c.caen.splice(k, 1); continue; }
          pon(q.tp, q.x, q.y, q.z, q.w, 1, 1, q.rx, q.rz, q.br);
        }
        ims.forEach((m, k) => { m.count = cnt[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
      }
      function salpica(c, q) {
        // gotitas del color de la capa en el canto donde se cortó
        const tp = q.tp, cs = [PALC[tp][0], PALC[tp][2], PALC[tp][1]], k = c.L.k;
        v3.set(q.x - q.lado * q.w / 2, q.y0 + TH * .7, 0); c.g.localToWorld(v3);
        ch.emite(v3.x, v3.y, v3.z, { n: 7 + Math.round(q.w * 6), col: cs, vel: 2.4 * k, arriba: 2.6 * k, tam: .07 * k, vida: .5, g: 16 * k, dx: q.lado * 1.2 * k });
      }
      function mancha(c, q) {
        if (!c.L) return;
        let m = MAN.find(o => o.v <= 0); if (!m) { if (MAN.length < 14) MAN.push(m = { v: 0 }); else m = MAN.reduce((a, b) => (a.t0 < b.t0 ? a : b)); }
        const lx = (c.L.x + c.L.w / 2 + (q.x * c.L.s) - W / 2) / LAY.ts;
        Object.assign(m, { x: clamp(lx + (rs() - .5) * .6, -FR.xm, FR.xm), z: .3 + rs() * .7, tp: q.tp, s: clamp(.22 + q.w * .2, .22, .5), v: 1, t0: tv, com: 1, ap: 0 });
      }
      function pintaManchas(dt) {
        let k = 0;
        for (const m of MAN) {
          if (m.v <= 0) continue;
          m.ap = Math.min(1, m.ap + dt * 6);
          const s = m.s * (m.com > 0 ? .55 + .45 * m.com : m.v) * (m.ap < 1 ? m.ap * (1.3 - .3 * m.ap) : 1);
          if (m.com <= 0) { m.v -= dt * 2.5; }
          ob.position.set(m.x, .005, m.z); ob.rotation.set(0, m.t0 * 7, 0); ob.scale.set(s * 1.3, s, s); ob.updateMatrix(); manchas.setMatrixAt(k, ob.matrix); manchas.setColorAt(k, col.set(PALC[m.tp][m.tp === 2 ? 2 : 0])); k++;
        }
        manchas.count = k; manchas.instanceMatrix.needsUpdate = true; if (manchas.instanceColor) manchas.instanceColor.needsUpdate = true;
      }
      // Frida: corre a lo que cae, se lo come y se vuelve a sentar a esperar
      function frida(dt) {
        const F = FR; let obj = null, dmin = 1e9;
        for (const m of MAN) if (m.v > 0 && m.com > 0) { const d = Math.abs(m.x - F.x); if (d < dmin) { dmin = d; obj = m; } }
        let anda = 0, come = false;
        if (obj) {
          const d = obj.x - F.x;
          if (Math.abs(d) > .35) { const v = Math.sign(d) * Math.min(7.5, 2 + Math.abs(d) * 4); F.x += v * dt; F.dir = Math.sign(d); anda = Math.abs(v); }
          else { come = true; obj.com -= dt * 1.1; F.nam -= dt; if (F.nam <= 0) { F.nam = .32; if (HUM.length && !X.demo) X.son.tono(150 + rs() * 40, 110, .07, 'triangle', .05); } }
        }
        const g = F.g, ya = anda > 0 ? F.dir * PI / 2 : come ? F.dir * PI / 2.6 : 0;
        g.rotation.y += (ya - g.rotation.y) * Math.min(1, dt * 10);
        g.position.set(F.x, F.y0 + (anda ? Math.abs(Math.sin(tv * 17)) * .05 : 0), F.z0);
        const w = tv * (anda ? 17 : 0);
        F.patas.forEach((q, k) => { q.rotation.x = anda ? Math.sin(w + (k === 0 || k === 3 ? 0 : PI)) * .7 : 0; });
        F.cab.rotation.x = come ? .55 + Math.sin(tv * 16) * .18 : anda ? .1 : -.25 + Math.sin(tv * 1.3) * .05;
        F.tMira -= dt; if (F.tMira <= 0) { F.tMira = 1.2 + rs() * 2; F.mira = (rs() - .5) * 1.1; }
        F.cab.rotation.y += ((anda || come ? 0 : F.mira) - F.cab.rotation.y) * Math.min(1, dt * 4);
        F.cola.rotation.z = Math.sin(tv * (come ? 22 : 13)) * (come ? .7 : .45); F.cola.rotation.x = -.2;
      }
      function cocineros(dt) {
        C.forEach(c => {
          const p = c.p, f = c.fig.fig, x = tSL(c, p);
          c.golpe = Math.max(0, c.golpe - dt * 4.5); c.festeja = Math.max(0, c.festeja - dt); c.susto = Math.max(0, c.susto - dt);
          let modo0 = false;
          if (modo !== 'juego') { const k = orden ? orden.indexOf(p.i) : 0; modo0 = tRem < 1.2 ? false : k === 0 ? 'festeja' : k === n - 1 && n > 2 ? 'triste' : false; }
          else if (c.susto > 0) modo0 = 'cae'; else if (c.festeja > 0) modo0 = 'festeja';
          c.fig.anim(tv + c.fase0 * 3, modo0);
          if (f && f.arms && !modo0) {
            const a = c.golpe, b = fase === 'intro' ? Math.max(0, Math.sin(tv * 3 + c.fase0 * 5)) : 0;
            for (const s of [0, 1]) { const A = f.arms[s]; A.rotation.x = A.rotation.x * (1 - a) + (-1.25) * a - .35 * (x != null ? 1 : 0); }
            if (b) { f.arms[1].rotation.z = -1.6 - .4 * Math.sin(tv * 9); f.arms[1].rotation.x = -.3; }
          }
          if (f && f.head && x != null && modo === 'juego') f.head.rotation.y += clamp((x - c.cx) * .32, -.55, .55);
        });
      }
      function lider() {
        if (EQ) return null;   // en equipos la corona es del equipo (en el marcador de arriba)
        let m = -1, l = null, emp = false; for (const p of P) { if (p.h > m) { m = p.h; l = p; emp = false; } else if (p.h === m) emp = true; }
        return emp || m <= 0 ? null : l;
      }
      let lid = null;
      function marcador() {
        const l = lider();
        if (totE.length) { const v = [altEq(0), altEq(1)]; totE.forEach((b, e) => { if (b.textContent !== String(v[e])) b.textContent = v[e]; b.classList.toggle('tz-gana', v[e] > v[1 - e]); }); }
        C.forEach((c, i) => {
          const p = c.p, fi = fichas[i];
          c.corona.visible = l === p;
          if (!fi) return;
          fi.f.classList.toggle('tz-lider', l === p);
          if (fi.h !== p.h) { const sube = p.h > fi.h; fi.h = p.h; fi.num.textContent = p.h; fi.f.classList.remove('tz-sube', 'tz-cae'); void fi.f.offsetWidth; fi.f.classList.add(sube ? 'tz-sube' : 'tz-cae'); }
          const r = p.racha >= 2 ? '×' + p.racha : ''; if (fi.r !== r) { fi.r = r; fi.ra.textContent = r; }
        });
        if (l && l !== lid && lid !== undefined && fase === 'juego' && (l.hum || (lid && lid.hum))) X.son.notas([660, 880], .06, 'triangle', .07);
        lid = l;
      }
      function fichasPos() {
        if (!conDom) return;
        C.forEach((c, i) => {
          const L = c.L, fi = fichas[i]; if (!L || !fi) return;
          const f = clamp(L.w * .055, 12, 19); let x = L.x + 7;
          // que no quede debajo de un botón de salir del que prueba los minijuegos
          const bs = document.getElementById('bSalir'); if (bs && !bs.hidden) { const b = bs.getBoundingClientRect(); if (b.width && b.bottom > L.y && b.top < L.y + 50 && b.left < x + 40) x = Math.max(x, b.right + 6); }
          fi.f.style.setProperty('--f', f.toFixed(1) + 'px'); fi.f.style.transform = `translate(${x.toFixed(0)}px, ${(L.y + 7).toFixed(0)}px)`;
        });
        dedos.forEach(o => { const L = C[o.p.i].L; if (!L) return; o.d.style.left = (L.x + L.w / 2).toFixed(0) + 'px'; o.d.style.top = (L.y + L.h * .78).toFixed(0) + 'px'; });
      }
      // la "cámara" de cada carril: la torre queda a buena altura y la pared se mueve con ella
      function carriles(dt) {
        C.forEach(c => {
          const p = c.p, L = c.L; if (!L) return;
          const meta = YB + p.h * TH;
          c.vTop += (meta - c.vTop) * Math.min(1, dt * 10);
          c.temb = Math.max(0, c.temb - dt * 1.6);
          const q = top(p); c.cx += (q.c - c.cx) * Math.min(1, dt * 3);
          if (modo === 'juego') {
            const ys = c.vTop * Math.cos(PIT), hl = L.hl, fr = clamp(hl - 2.2, hl * .42, hl * .72);
            const yt = Math.max(-1.05, ys - fr);
            c.ysb += (yt - c.ysb) * Math.min(1, dt * 5);
            c.g.position.set(L.cx, L.yb - L.k * c.ysb, L.z - L.k * c.ysb * Math.tan(PIT));
            c.mP.map.offset.y = c.ysb / TEXH + c.fase0;
          }
          c.porta.position.set(c.cx, c.vTop - PIE - c.golpe * .04, -1.32);
          c.escalera.position.set(c.cx, c.vTop - PIE - LL, -1.42);
          // el aro del perfecto
          const a = (tv - c.tAro) / .45; c.aro.visible = a < 1 && a >= 0;
          if (c.aro.visible) { const q2 = top(p), s = 1 + a * .45; c.aro.position.set(q2.c, YB + (p.capas.length - 1) * TH + .02, 0); c.aro.scale.set(q2.w * s, 1, s); c.aro.material.opacity = (1 - a) * .95; }
          // el horno de abajo brilla un poquito
          const fl = .85 + .15 * Math.sin(tv * 5 + c.fase0 * 9) * Math.sin(tv * 3.1); c.mV.color.setScalar(fl);
          capas(c, p, dt);
        });
      }
      function cuadro(dt) {
        if (fase === 'intro' || fase === 'cuenta') { /* nada que mover */ }
        carriles(dt); cocineros(dt); pintaManchas(dt); frida(dt); ch.tick(dt);
        if (modo === 'juego') {
          temb = Math.max(0, temb - dt * 3); const s = temb * temb * .08; pose(Math.sin(tv * 47) * s, Math.cos(tv * 41) * s);
          if (reloj && fase === 'juego') { const r = Math.max(0, Math.ceil(DUR - t)); if (r !== relN) { relN = r; relS.textContent = r; if (r <= ULT && r > 0) X.son.tono(1500, 1500, .035, 'square', r <= 3 ? .06 : .035); } }
          marcador();
        }
        for (let k = pops.length - 1; k >= 0; k--) { pops[k].t -= dt; if (pops[k].t <= 0) { pops[k].e.remove(); pops.splice(k, 1); } }
        if (fase === 'remate') remate(dt);
      }

      /* ---------- el final ---------- */
      function remate(dt) {
        if (!flashYa && tRem > 1.35) {
          flashYa = true;
          X.ui.flash().then(() => { if (hecho) return; aCocina(); });
        }
        if (modo === 'cocina' || modo === 'podio') {
          tCoc += dt;
          const tops = P.map(p => YB + p.h * TH), alto = Math.max(...tops) + 2.2, bajo = clamp(Math.min(...tops) - 3.6, -2.8, alto - 9), x0 = xsCoc[0] - 1.6, x1 = xsCoc[n - 1] + 1.6;
          const tag = rc => ({ x: rc.x, y: rc.y + 50, w: rc.w, h: rc.h - 50 });   // arriba queda lugar para la etiqueta (y la corona) de la más alta
          let m;
          if (modo === 'podio' && libre) m = encuadre(x0, x1, bajo, alto, tag(libre));
          else {
            const a = clamp((tCoc - .3) / 2.4, 0, 1), e = a * a * (3 - 2 * a), full = { x: insL + 10, y: insT + 10, w: W - insL - insR - 20, h: H - insT - insB - 20 };
            const ini = encuadre(x0, x1, -2.8, 2.6, full), finE = encuadre(x0, x1, bajo, alto, tag(full));
            m = {}; for (const k in ini) m[k] = ini[k] + (finE[k] - ini[k]) * e;
            if (tCoc > 2.9 && !festeYa) festeYa = true;
          }
          const kk = 1 - Math.exp(-dt * (modo === 'podio' ? 4 : 30));
          for (const k in m) CK[k] += (m[k] - CK[k]) * kk;
          pose();
          altosPos();
          if (festeYa) fiesta(dt);
          if (!resYa && tCoc > 3.4) {
            resYa = true;
            if (X.demo) setTimeout(remata, 900);
            else X.ui.resultado(orden, { nota: (i, k) => (EQ && k % 2 === 0 ? 'equipo ' + altEq(EQ[i]) + ' · ' : '') + P[i].h + (P[i].h === 1 ? ' capa' : ' capas') }).then(remata);
            if (!X.demo) { modo = 'podio'; X.dom.classList.add('tz-podio'); requestAnimationFrame(() => mideLibre()); setTimeout(mideLibre, 700); }
          }
        }
      }
      // el rectángulo de la pantalla que deja libre la tarjeta del resultado
      function mideLibre() {
        const r = X.dom.querySelector('.mn-res'); if (!r) { libre = null; return; }
        const b = r.getBoundingClientRect(), d = X.dom.getBoundingClientRect(), x0 = b.left - d.left, y0 = b.top - d.top, x1 = x0 + b.width, y1 = y0 + b.height, m = 12;
        const cand = [{ x: insL + m, y: insT + m, w: x0 - insL - 2 * m, h: H - insT - insB - 2 * m }, { x: x1 + m, y: insT + m, w: W - insR - x1 - 2 * m, h: H - insT - insB - 2 * m },
          { x: insL + m, y: insT + m, w: W - insL - insR - 2 * m, h: y0 - insT - 2 * m }, { x: insL + m, y: y1 + m, w: W - insL - insR - 2 * m, h: H - insB - y1 - 2 * m }];
        let mejor = null, ms = 0;
        for (const q of cand) { if (q.w < 60 || q.h < 60) continue; const s = Math.min(q.w / 16, q.h / 12); if (s > ms) { ms = s; mejor = q; } }
        libre = mejor;
      }
      function aCocina() {
        modo = 'cocina'; tCoc = 0;
        cocina.visible = true; tira.visible = tiraV.visible = false; cortinas.forEach(q => { q.visible = false; });
        C.forEach((c, k) => {
          const x = xsCoc[VIS.indexOf(c.p.i)];
          c.ven.visible = false; c.mesa.visible = c.horno.visible = c.vidrio.visible = false;
          c.g.rotation.set(0, 0, 0); c.g.scale.setScalar(1); c.g.position.set(x, 0, 0); c.caen.length = 0; c.temb = 0; c.vTop = YB + c.p.h * TH;
        });
        MAN.forEach(m => { m.v = 0; }); manchas.count = 0;
        // Frida se sienta frente a la torre ganadora
        cocina.add(FR.g); FR.g.position.set(0, 0, 0); FR.g.rotation.set(0, 0, 0); FR.g.scale.setScalar(1);
        const xg = xsCoc[VIS.indexOf(ganador.i)]; FR.x = xg + 1.25; FR.y0 = -2.69; FR.z0 = 1.9;
        esc.background = new T.Color('#f6e2c8');
        { const al = Math.max(...P.map(p => YB + p.h * TH)); luz(new T.Euler(0, 0, 0), 0, al / 2, 0, Math.max(14, al * .62 + 6)); }
        if (reloj) reloj.hidden = true; fichas.forEach(f => { f.f.hidden = true; }); dedos.forEach(o => { o.d.hidden = true; });
        altos.forEach(a => { a.a.hidden = false; });
        if (!X.demo) { const g = P[ganador.i]; X.son.notas([523, 659, 784, 1046, 1318], .1, 'triangle', .14); if (g) X.son.tono(196, 392, .5, 'sine', .08, .45); }
      }
      function altosPos() {
        if (!conDom) return;
        const f = clamp(Math.min(W, H) * .04, 15, 30), cam0 = CK.y + CK.hv * .2;
        C.forEach((c, i) => {
          const a = altos[i]; if (!a) return;
          const x = xsCoc[VIS.indexOf(c.p.i)], yT = YB + c.p.h * TH;
          // el número va subiendo mientras la cámara sube por la torre
          const v = Math.max(0, Math.min(c.p.h, Math.round((cam0 - YB) / TH)));
          const val = modo === 'podio' || tCoc > 2.6 ? c.p.h : v; if (a.v !== val) { a.v = val; a.b.textContent = val; }
          v3.set(x, yT + 1.95, -1.32); const [px, py] = aPx(v3);
          a.a.style.setProperty('--f', f.toFixed(0) + 'px'); a.a.style.transform = `translate(${px.toFixed(0)}px, ${py.toFixed(0)}px) translate(-50%, -100%)`;
          const g = ganador && ganador.i === c.p.i && festeYa; a.a.classList.toggle('tz-gana', g); a.cor.style.visibility = g ? 'visible' : 'hidden';
        });
      }
      let tConf = 0;
      function fiesta(dt) {
        tConf -= dt; if (tConf > 0) return; tConf = .06;
        const x = xsCoc[VIS.indexOf(ganador.i)], y = YB + ganador.h * TH;
        ch.emite(x + (rs() - .5) * 3, y + 3.2, (rs() - .5) * 1.5, { n: 3, col: CONF, vel: 1, arriba: 0, tam: .09, vida: 3, g: 3, plano: true });
      }

      /* ---------- sucesos ---------- */
      return {
        cuadro,
        tam(w, h) {
          W = w; H = h;
          if (modo === 'juego') { arma(); camJuego(); C.forEach(c => { if (c.L) c.g.position.set(c.L.cx, c.L.yb - c.L.k * c.ysb, c.L.z - c.L.k * c.ysb * Math.tan(PIT)); }); fichasPos(); }
          else { if (modo === 'podio') mideLibre(); pose(); }
        },
        muestra() { if (reloj) { reloj.hidden = false; relS.textContent = DUR; } fichas.forEach(f => { f.f.hidden = false; }); dedos.forEach(o => { o.d.hidden = false; }); fichasPos(); },
        ya() { MUS.on = true; },
        toco(p) { const o = dedos.find(d => d.p === p); if (o) { o.d.classList.add('tz-fuera'); setTimeout(() => { o.d.hidden = true; }, 350); } },
        suelta(p, res, s, x, tt, h0) {
          const c = C[p.i], vol = p.hum ? 1 : .28, k = c.L ? c.L.k : 1, nC = p.capas.length;
          c.golpe = 1;
          X.son.tono(240, 150, .08, 'sine', .12 * vol);
          if (res.k === 'perf') {
            c.tAro = tv + CAIDA; const f = 660 * Math.pow(2, Math.min(p.racha - 1, 12) / 12);
            X.son.tono(f, f, .22, 'triangle', .13 * vol, CAIDA); X.son.tono(f * 2, f * 2.02, .18, 'sine', .05 * vol, CAIDA + .03);
            v3.set(top(p).c, YB + (nC - 1) * TH, 0); c.g.localToWorld(v3);
            ch.emite(v3.x, v3.y, v3.z, { n: 12, col: ['#fff6c8', '#ffd23f', '#ffffff', p.j.col], vel: 2.6 * k, arriba: 1.8 * k, tam: .06 * k, vida: .5, g: 6 * k, rx: top(p).w * k });
            if (p.racha >= 2 || res.crece) { if (p.hum || p.racha >= 5) pop(c, res.crece ? '¡Perfecto! ¡Crece!' : '¡Perfecto! ×' + p.racha, false, p.racha >= 5); }
            else if (p.hum) pop(c, '¡Perfecto!');
            if (res.crece) X.son.notas([f * 1.5, f * 2], .05, 'sine', .06 * vol);
            if (p.racha >= 5 && p.racha % 5 === 0) c.festeja = .8;
            gesto(c, p.racha >= 3 ? 'risa' : 'feliz');
          } else if (res.k === 'corte') {
            const q = res.trozo;
            c.caen.push({ tp: s.tp, x: q.c, y0: YB + (nC - 2) * TH, y: YB + (nC - 2) * TH + HUECO, z: 0, w: q.w, t0: tt, hasta: tt + CAIDA, vx: res.lado * (.5 + rs() * .5), vy: 1.2, vz: .2 + rs() * .3, rz: 0, wz: -res.lado * (2 + rs() * 3), rx: 0, wx: rs() * 2, br: .95, lado: res.lado, sal: true, sigue: true });
            X.son.ruido(.07, 3200, 1500, .1 * vol, 1, CAIDA); X.son.ruido(.16, 700, 200, .12 * vol, 1.2, CAIDA + .02);
            if (q.w > top(p).w * .6 && q.w > .35) { gesto(c, 'wow'); if (p.hum) pop(c, '¡Uy!', true); } else gesto(c, 'normal');
            c.temb = Math.min(1, c.temb + q.w * .5);
          } else {
            // se va entera, y con el golpe se caen las de arriba
            const yS = YB + (nC - 1 + res.caen.length) * TH + HUECO;
            c.caen.push({ tp: s.tp, x, y0: yS, y: yS, z: 0, w: s.w, t0: tt, hasta: tt, vx: res.lado * 1.2, vy: .5, vz: .4, rz: 0, wz: -res.lado * 4, rx: 0, wx: 1, br: 1, lado: res.lado, sal: false });
            res.caen.forEach((q, j) => { const y = YB + (nC - 1 + res.caen.length - j - 1) * TH; c.caen.push({ tp: q.tp, x: q.c, y0: y, y, z: 0, w: q.w, t0: tt + .05 * j, hasta: tt + .06 + .07 * j, vx: res.lado * (1.6 + j * .4), vy: 1.5, vz: .5, rz: 0, wz: -res.lado * (3 + rs() * 3), rx: 0, wx: rs() * 2, br: q.br, lado: res.lado, sal: false }); });
            c.temb = 1; c.susto = .75; gesto(c, 'triste'); if (p.hum) temb = Math.max(temb, .8);
            X.son.tono(420, 110, .45, 'sawtooth', .06 * vol); X.son.ruido(.4, 900, 120, .16 * vol, .9, .06);
            if (p.hum || res.caen.length) pop(c, res.caen.length ? '¡Se cayó! −' + res.caen.length : '¡Se cayó!', true);
          }
          if (p.h >= 10 && p.h % 10 === 0 && p.h > c.hito) { c.hito = p.h; c.festeja = Math.max(c.festeja, .9); if (p.hum) X.son.notas([784, 988, 1175, 1568], .07, 'triangle', .1); pop(c, '¡' + p.h + ' capas!', false, true); }
        },
        ultimos() { if (reloj) reloj.classList.add('tz-ult'); if (!X.demo) { X.ui.aviso('¡Últimos 10 segundos!', '#e0402c', 1700); X.son.notas([880, 1175], .08, 'square', .05); } },
        tiempo() {
          // ¡suena el horno!
          if (!X.demo) { X.ui.aviso('¡Tiempo!', '#43342c', 1300); X.son.tono(1318, 1318, 1.3, 'sine', .2); X.son.tono(1975, 1975, 1.1, 'sine', .08, .01); X.son.tono(1318, 1318, 1, 'sine', .12, .32); }
          MUS.on = false;
          C.forEach(c => { if (c.L) { v3.set(c.cx, c.vTop + HUECO, 0); c.g.localToWorld(v3); ch.emite(v3.x, v3.y, v3.z, { n: 8, col: ['#ffffff', '#fff3d6'], vel: 1.5 * c.L.k, arriba: 1 * c.L.k, tam: .08 * c.L.k, vida: .4, g: 2 }); } });
          C.forEach(c => { const k = orden.indexOf(c.p.i); gesto(c, k === 0 ? 'risa' : k === n - 1 && n > 2 ? 'triste' : 'feliz'); });
        },
        figs: () => C.map(c => c.fig),
        // con varias personas, el dedo es de quien tenga su carril más cerca (de las dos primeras)
        quien(x, y) { let m = null, dm = 1e9; for (const p of HUM.slice(0, 2)) { const L = C[p.i].L; if (!L) continue; const dx = Math.max(L.x - x, 0, x - L.x - L.w), dy = Math.max(L.y - y, 0, y - L.y - L.h), d = dx * dx + dy * dy; if (d < dm) { dm = d; m = p; } } return m || HUM[0]; },
        get modo() { return modo; },
        cierra() {
          ch.cierra(); propios.forEach(x => { try { x.dispose(); } catch (e) { /* ya */ } }); cortinas.forEach(q => q.geometry.dispose()); C.forEach(c => c.marco.geometry.dispose());
          esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc);
          if (conDom) { [reloj, ...fichas.map(f => f.f), ...altos.map(a => a.a), ...pops.map(q => q.e), ...dedos.map(o => o.d)].forEach(e => e && e.remove()); X.dom.classList.remove('tz-raiz', 'tz-podio'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) {
        X.ui.intro({ titulo: 'Torre de Lasaña', regla: EQ ? 'Dos contra dos: toca justo cuando la capa esté encima de tu torre. Las capas de tu torre y la de tu compañero se suman: ¡gana el equipo más alto!' : 'Toca justo cuando la capa esté encima de tu torre: lo que sobresale se cae. ¡Gana la torre más alta!', accion: 'soltar la capa', pista: 'La capa va más rápido mientras más alta es tu torre. Se acaba cuando suena el horno.', espera: 4200 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestra(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); for (const p of HUM) p.toques.length = 0; t = 0; fase = 'juego'; V.ya(); });
        const cj = X.dom.querySelector('.mn-caja');
        if (cj) {
          cj.querySelectorAll('.mn-teclas').forEach(d => { const f = d.querySelectorAll('.mn-fila'); if (f.length > 1) f[0].remove(); });
          cj.querySelectorAll('.mn-nota').forEach(e => { e.textContent = e.textContent.replace('o con el dedo: arrastra y toca el botón', HUM.length > 1 ? 'o con el dedo: toca tu mitad de la pantalla' : 'o con el dedo: toca la pantalla').replace('o tu mando: palanca y botón A', 'o tu mando: botón A'); });
          const rg = cj.querySelector('.mn-regla');
          if (rg) {
            const ley = MINI.el('div', 'tz-ley'); rg.after(ley);
            [['perfecto', '¡Perfecto!', 'tu torre no se achica: hasta crece'], ['corte', 'Lo que sobra', 'se cae y tu torre se angosta'], ['fallo', 'Si no le atinas', 'se te caen dos capas']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
          }
        }
      } else V.ya();
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); },
      cierra() { hecho = true; oyentes.forEach(f => f()); if (V) V.cierra(); },
      dev: {
        P, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get modo() { return V ? V.modo : null; },
        get alturas() { return P.map(p => p.h); }, get figs() { return V ? V.figs() : []; },
        // para probar: cambia cómo suelta una máquina ({ sd, err, duda, sesgo }) y salta en el tiempo
        pol(i, o) { P[i].ia.pol = o; },
        auto(i, o) { P[i].auto = o; if (P[i].sl) planea(P[i]); },
        salta(s) { t = clamp(s, 0, DUR - .05); for (const p of P) { if (p.prox < t) p.prox = t; if (p.sl) { p.sl.t0 = t; if (!p.hum) planea(p); } } }
      }
    };
  }
})();
