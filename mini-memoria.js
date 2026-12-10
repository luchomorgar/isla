'use strict';
/* Minijuego "Pisa la Fruta".
   Un piso de 6 × 5 cuadros flota sobre una ponchera gigante de jugo de frutilla. Al empezar cada ronda los cuadros se dan vuelta y
   muestran frutas unos segundos (¡memoriza!); luego se voltean y el cartel pide una fruta. Hay que correr y pararse en un cuadro
   con esa fruta antes de que se acabe el tiempo: los demás cuadros se caen al jugo con quien esté encima.
   Quien cae no queda fuera: su cuadro vuelve a subir con él a bordo para la siguiente ronda, pero esa ronda no suma.
   Con el botón se empuja (un empujón corto que saca a otro de su cuadro, pero si fallas te puedes salir tú).
   Siete rondas, cada vez más difíciles: menos tiempo para mirar, más clases de fruta y menos cuadros buenos. En la cuarta el cartel
   pide dos frutas (cualquiera sirve), en la quinta es una trampa (¡todas MENOS esa!) y la última vale el triple.
   Gana quien junte más puntos; si empatan, quien llegó más rápido a sus cuadros buenos.
   Las máquinas memorizan como una persona: se fijan sobre todo en lo que tienen cerca, recuerdan pocos cuadros (fácil) o muchos
   (difícil), a veces confunden un cuadro con el de al lado y, si no saben, adivinan o siguen a quien corre seguro. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const NX = 6, NZ = 5, NT = NX * NZ, PASO = 2.3, LADO = 2.06, ALTO = .34;       // cuadros: columnas (x), filas (z), separación, lado y grosor
  const HX = NX * PASO / 2, HZ = NZ * PASO / 2, BX = HX - .3, BZ = HZ - .3;        // medio piso y hasta dónde puede ir el centro de un jugador
  const JY = -2.6, HUNDE = JY - 1.05;                                             // nivel del jugo y alto al que queda un cuadro hundido
  const VEL = 5.1, AG = 15, RJ = .37, H = 1 / 60, FS = 1.02;                      // correr, aceleración, radio de un jugador, paso de física, tamaño del muñeco
  const EMP = { vel: 10.5, dur: .15, fuerza: 8.4, atur: .42, enfr: 1.05 };        // empujón: velocidad, duración, golpe, aturdido y espera
  const T_VOLTEA = .55, T_REVELA = .45, T_CAE = 1.1, T_VUELVE = .9;
  // Las frutas: nombre, artículo y el color de fondo del cuadro (cada una con el suyo, para que se distingan de lejos).
  const FRUTAS = [
    { id: 'fresa', n: 'fresa', art: 'la', bg: '#ffd3dc' },
    { id: 'platano', n: 'plátano', art: 'el', bg: '#fff0a6' },
    { id: 'uvas', n: 'uvas', art: 'las', bg: '#e4d7ff' },
    { id: 'sandia', n: 'sandía', art: 'la', bg: '#cdf3c4' },
    { id: 'naranja', n: 'naranja', art: 'la', bg: '#ffd9b0' },
    { id: 'arandanos', n: 'arándanos', art: 'los', bg: '#cfe4ff' },
    { id: 'coco', n: 'coco', art: 'el', bg: '#eadccb' },
    { id: 'pina', n: 'piña', art: 'la', bg: '#c4efe9' }
  ];
  // Rondas: clases de fruta, copias de la buena (en «menos», copias de la prohibida), segundos para mirar y para buscar, puntos.
  const RONDAS = [
    { tipos: 3, copias: 7, mira: 3.4, busca: 3.5, val: 1 },
    { tipos: 4, copias: 5, mira: 3.1, busca: 3.3, val: 1 },
    { tipos: 5, copias: 3, mira: 2.9, busca: 3.1, val: 1 },
    { tipos: 6, copias: 2, dos: 1, mira: 2.9, busca: 3.1, val: 2 },
    { tipos: 6, copias: 9, menos: 1, mira: 2.6, busca: 2.9, val: 2 },
    { tipos: 7, copias: 2, mira: 2.5, busca: 2.8, val: 2 },
    { tipos: 8, copias: 2, mira: 2.6, busca: 2.9, val: 3, final: 1 }
  ];
  // Máquinas: cap = cuántos cuadros alcanzan a recordar · ok = qué tan seguido los recuerdan bien · rt = tardan en reaccionar (mínimo y azar)
  //   sigue = si no saben, siguen a quien corre seguro · trampa = caen en la trampa de «todas menos» · emp = ganas de empujar · ruido = qué tan chueco escogen
  const NIV = [
    { cap: 4.5, ok: .74, rt: [.62, .4], sigue: .55, trampa: .4, emp: 0, ruido: .7, vel: .86, centro: 0 },
    { cap: 8, ok: .86, rt: [.45, .3], sigue: .35, trampa: .12, emp: .45, ruido: .35, vel: .93, centro: .6 },
    { cap: 15, ok: .95, rt: [.3, .18], sigue: .15, trampa: 0, emp: 1, ruido: .15, vel: .98, centro: 1 },
    { cap: 12, ok: .9, rt: [.4, .25], sigue: .2, trampa: .06, emp: .6, ruido: .25, vel: 1, centro: 1 }      // "persona buena": solo para las pruebas de equilibrio
  ];
  const TINTA = '#43342c';

  /* ---------- los dibujos: un atlas de 4 × 4 (8 frutas y 2 reversos), pintado aquí mismo ---------- */
  function caja(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const traza = (c, lw = 9) => { c.lineWidth = lw; c.strokeStyle = TINTA; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
  const luz = (c, x, y, rx, ry, a = -.5, al = .55) => { c.fillStyle = 'rgba(255,255,255,' + al + ')'; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); };
  const bola = (c, x, y, r, col, lw = 8) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); traza(c, lw); };
  const linea = (c, pts, w, col) => { c.beginPath(); pts.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0], p[1])); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = TINTA; c.lineWidth = w + 8; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  const PINTA = {
    fresa(c) {
      linea(c, [[0, -60], [4, -96]], 9, '#3d9a4a');
      c.beginPath(); c.moveTo(0, 84); c.bezierCurveTo(-46, 64, -86, 14, -80, -24); c.bezierCurveTo(-74, -60, -34, -64, 0, -50); c.bezierCurveTo(34, -64, 74, -60, 80, -24); c.bezierCurveTo(86, 14, 46, 64, 0, 84); c.closePath();
      c.fillStyle = '#ef3e52'; c.fill(); traza(c);
      luz(c, -42, -16, 11, 24, .35, .5);
      c.fillStyle = '#ffe48a'; for (const [x, y] of [[-26, -8], [6, -18], [36, -6], [-52, -30], [54, -32], [-12, 22], [22, 22], [0, 52], [-40, 20], [44, 20]]) { c.beginPath(); c.ellipse(x, y, 4.5, 7.5, 0, 0, TAU); c.fill(); }
      c.beginPath(); [[-56, -42], [-28, -54], [-38, -78], [-10, -64], [0, -88], [10, -64], [38, -78], [28, -54], [56, -42], [22, -40], [0, -34], [-22, -40]].forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath();
      c.fillStyle = '#4cb85a'; c.fill(); traza(c, 7);
    },
    platano(c) {
      c.rotate(-.32);
      linea(c, [[84, -44], [100, -72]], 9, '#8a6a3a');
      c.beginPath(); c.moveTo(-94, -20); c.quadraticCurveTo(-8, 100, 90, -34); c.lineTo(82, -52); c.quadraticCurveTo(-4, 46, -82, -38); c.closePath();
      c.fillStyle = '#ffd94a'; c.fill(); traza(c);
      c.beginPath(); c.moveTo(-76, -24); c.quadraticCurveTo(-4, 62, 80, -40); c.strokeStyle = '#e9ae25'; c.lineWidth = 5; c.stroke();
      luz(c, -40, -4, 18, 5, .62, .55);
      bola(c, -90, -27, 7, '#5a3d24', 5);
    },
    uvas(c) {
      linea(c, [[0, -56], [8, -92]], 9, '#7a5a34');
      c.beginPath(); c.ellipse(36, -76, 28, 14, -.35, 0, TAU); c.fillStyle = '#4cb85a'; c.fill(); traza(c, 7);
      for (const [x, y] of [[-51, -38], [-17, -42], [17, -42], [51, -38], [-34, -4], [0, -6], [34, -4], [-17, 30], [17, 30], [0, 63]]) { bola(c, x, y, 22, '#9361dc', 7); luz(c, x - 8, y - 8, 5, 8, .6, .6); }
    },
    sandia(c) {
      c.rotate(-.12); c.translate(0, -20);
      c.beginPath(); c.moveTo(-98, 0); c.arc(0, 0, 98, PI, 0, true); c.closePath(); c.fillStyle = '#3fa84a'; c.fill(); traza(c);
      c.beginPath(); c.moveTo(-84, 0); c.arc(0, 0, 84, PI, 0, true); c.closePath(); c.fillStyle = '#eafbd9'; c.fill();
      c.beginPath(); c.moveTo(-75, 0); c.arc(0, 0, 75, PI, 0, true); c.closePath(); c.fillStyle = '#ff4b5c'; c.fill();
      c.beginPath(); c.moveTo(-98, 0); c.lineTo(98, 0); traza(c);
      luz(c, -36, 16, 22, 7, 0, .35);
      c.fillStyle = '#3b2a23'; for (const [x, y, a] of [[-44, 22, .5], [0, 44, 0], [44, 22, -.5], [-20, 54, .25], [22, 56, -.25], [-62, 12, .8], [62, 12, -.8], [0, 18, 0]]) { c.beginPath(); c.ellipse(x, y, 4.5, 8, a, 0, TAU); c.fill(); }
    },
    naranja(c) {
      c.translate(0, 10);
      bola(c, 0, 0, 78, '#ff9b2f', 9);
      c.fillStyle = '#f2801a'; for (const [x, y] of [[30, 20], [-20, 40], [44, -20], [6, 54], [-46, 14], [20, -40], [-10, 10], [50, 34], [-34, -30]]) { c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); }
      luz(c, -32, -30, 15, 26, .7, .55);
      c.beginPath(); c.ellipse(26, -82, 26, 12, -.42, 0, TAU); c.fillStyle = '#4cb85a'; c.fill(); traza(c, 6);
      bola(c, 0, -77, 7, '#6b4a2a', 5);
    },
    arandanos(c) {
      for (const [x, y] of [[0, -38], [-44, 26], [44, 26]]) {
        bola(c, x, y, 47, '#4f72e3', 8); luz(c, x - 16, y - 16, 9, 15, .7, .5);
        c.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - PI / 2, r = k % 2 ? 5 : 13; c[k ? 'lineTo' : 'moveTo'](x + 4 + Math.cos(a) * r, y - 6 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#2c3d8f'; c.fill();
      }
    },
    coco(c) {
      linea(c, [[8, -40], [56, -104]], 11, '#ffffff');
      c.save(); c.setLineDash([11, 12]); c.lineDashOffset = 4; c.beginPath(); c.moveTo(8, -40); c.lineTo(56, -104); c.strokeStyle = '#ff5d8f'; c.lineWidth = 11; c.lineCap = 'butt'; c.stroke(); c.restore();
      bola(c, 0, 20, 76, '#8b5a36', 9);
      c.strokeStyle = '#6a4024'; c.lineWidth = 4; for (const a of [-.9, -.3, .3, .9]) { c.beginPath(); c.arc(0, 20, 60, PI / 2 + a - .35, PI / 2 + a + .35); c.stroke(); }
      c.beginPath(); c.ellipse(0, -36, 56, 19, 0, 0, TAU); c.fillStyle = '#fffaf0'; c.fill(); traza(c, 7);
      c.beginPath(); c.ellipse(0, -36, 44, 12, 0, 0, TAU); c.strokeStyle = '#e8d8bf'; c.lineWidth = 4; c.stroke();
      luz(c, -40, 30, 10, 20, .4, .3);
    },
    pina(c) {
      for (const a of [-.75, -.38, .38, .75, 0]) {
        c.save(); c.translate(0, -36); c.rotate(a); c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(-12, -48, 0, -74); c.quadraticCurveTo(12, -48, 15, 0); c.closePath(); c.fillStyle = a ? '#3fa64e' : '#4cb85a'; c.fill(); traza(c, 7); c.restore();
      }
      c.beginPath(); c.ellipse(0, 30, 58, 70, 0, 0, TAU); c.fillStyle = '#f7b733'; c.fill();
      c.save(); c.clip(); c.strokeStyle = '#d98a1c'; c.lineWidth = 4; for (let k = -6; k <= 6; k++) { c.beginPath(); c.moveTo(-80, 30 + k * 24 - 80); c.lineTo(80, 30 + k * 24 + 80); c.stroke(); c.beginPath(); c.moveTo(-80, 30 + k * 24 + 80); c.lineTo(80, 30 + k * 24 - 80); c.stroke(); } c.restore();
      c.beginPath(); c.ellipse(0, 30, 58, 70, 0, 0, TAU); traza(c);
      luz(c, -26, 6, 9, 22, .3, .45);
    }
  };
  // celda (cx, cy) del atlas; 0-7 frutas, 8 y 9 reversos
  function pintaAtlas() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d');
    const fondo = (x0, y0, col, borde) => { c.fillStyle = '#fff6e6'; c.fillRect(x0, y0, 256, 256); caja(c, x0 + 6, y0 + 6, 244, 244, 40); c.fillStyle = col; c.fill(); caja(c, x0 + 20, y0 + 20, 216, 216, 28); c.strokeStyle = borde; c.lineWidth = 7; c.stroke(); };
    FRUTAS.forEach((f, k) => {
      const x0 = (k % 4) * 256, y0 = Math.floor(k / 4) * 256; fondo(x0, y0, f.bg, 'rgba(255,255,255,.7)');
      c.save(); c.translate(x0 + 128, y0 + 132); c.scale(.9, .9); PINTA[f.id](c); c.restore();
    });
    ['#3fbfae', '#34ab9d'].forEach((col, v) => {
      const k = 8 + v, x0 = (k % 4) * 256, y0 = Math.floor(k / 4) * 256; fondo(x0, y0, col, 'rgba(255,255,255,.35)');
      c.save(); c.font = '600 150px Fredoka, Nunito, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = 'rgba(30,70,64,.55)'; c.strokeText('?', x0 + 128, y0 + 140); c.fillStyle = '#ffffff'; c.fillText('?', x0 + 128, y0 + 136); c.restore();
    });
    return cv;
  }
  const OFF = k => [(k % 4) * .25, (3 - Math.floor(k / 4)) * .25];

  const SVG = {
    ojo: '<svg viewBox="0 0 40 40"><path d="M3 20c5-8 11-12 17-12s12 4 17 12c-5 8-11 12-17 12S8 28 3 20z" fill="#fff" stroke="#43342c" stroke-width="2.6" stroke-linejoin="round"/><circle cx="20" cy="20" r="7.5" fill="#3b82f6" stroke="#43342c" stroke-width="2.4"/><circle cx="17.4" cy="17.4" r="2.3" fill="#fff"/></svg>',
    gira: '<svg viewBox="0 0 40 40"><rect x="5" y="9" width="14" height="22" rx="3.5" fill="#ffd3dc" stroke="#43342c" stroke-width="2.4"/><rect x="22" y="9" width="14" height="22" rx="3.5" fill="#3fbfae" stroke="#43342c" stroke-width="2.4"/><path d="M27 16.5c0-2 3.6-2 3.6.2 0 1.8-1.8 1.8-1.8 3.4M28.8 24v.3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="19" r="4" fill="#ef3e52" stroke="#43342c" stroke-width="1.8"/></svg>',
    copa: '<svg viewBox="0 0 40 40"><path d="M11 6h18v7c0 6-4 10-9 10s-9-4-9-10z" fill="#ffc93d" stroke="#43342c" stroke-width="2.4" stroke-linejoin="round"/><path d="M11 9H6c0 5 2 8 6 8M29 9h5c0 5-2 8-6 8" fill="none" stroke="#43342c" stroke-width="2.4"/><path d="M17 23h6v5h-6zM12 34c0-3 3-6 8-6s8 3 8 6z" fill="#ffc93d" stroke="#43342c" stroke-width="2.4" stroke-linejoin="round"/><path d="M15 10v5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
    pie: '<svg viewBox="0 0 40 40"><path d="M5 27l15-8 15 8-15 8z" fill="#fff0a6" stroke="#43342c" stroke-width="2.4" stroke-linejoin="round"/><path d="M20 4v13M14.5 12l5.5 5.5 5.5-5.5" fill="none" stroke="#ec5f8f" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const CSS = `
.mf-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; justify-content: center; gap: 9px; pointer-events: none; animation: mf-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.mf-lado { display: flex; gap: 8px; align-items: center; }
.mf-j { position: relative; display: flex; align-items: center; gap: 7px; background: var(--pan); border-radius: 99px; padding: 6px 13px 6px 9px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(110, 60, 30, .18); transition: background .25s, opacity .25s; }
.mf-j > b { font-size: 16px; white-space: nowrap; }
.mf-pto { flex: none; display: block; width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.mf-num { font: 600 25px/1 Fredoka, Nunito, sans-serif; min-width: 1.1em; text-align: right; font-variant-numeric: tabular-nums; }
.mf-j.mf-mas .mf-num { animation: mf-mas .5s cubic-bezier(.2, 1.6, .4, 1); }
.mf-j.mf-moja { animation: mf-moja .5s ease-out; }
.mf-j.mf-lider { background: #fff3c9; box-shadow: 0 3px 0 #f0d98a, 0 8px 18px rgba(110, 60, 30, .18); }
.mf-eq { font: 600 19px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border-radius: 99px; padding: 6px 11px 7px; box-shadow: 0 3px 0 rgba(0, 0, 0, .18); min-width: 1.4em; text-align: center; }
.mf-cartel { position: relative; overflow: hidden; display: flex; align-items: center; gap: 10px; height: 76px; box-sizing: border-box; min-width: 210px; max-width: 380px; padding: 6px 18px 9px 8px; border-radius: 22px; background: #43342c; color: #fff; box-shadow: 0 3px 0 #1f1713, 0 8px 18px rgba(60, 30, 10, .25); transition: background .25s, color .25s; }
.mf-icos { display: flex; flex: none; }
.mf-ico { position: relative; width: 60px; height: 60px; border-radius: 14px; background: #fff center / 100% 100% no-repeat; box-shadow: 0 2px 0 rgba(0, 0, 0, .2); }
.mf-ico + .mf-ico { margin-left: 6px; }
.mf-ico svg { display: block; width: 100%; height: 100%; }
.mf-ico.mf-svg { background: rgba(255, 255, 255, .92); padding: 7px; box-sizing: border-box; }
.mf-ico.mf-tacha::after { content: ''; position: absolute; inset: 4px; border-radius: 50%; border: 5px solid #e2412f; background: linear-gradient(45deg, transparent calc(50% - 2.5px), #e2412f calc(50% - 2.5px), #e2412f calc(50% + 2.5px), transparent calc(50% + 2.5px)); box-shadow: 0 0 0 2px #fff, inset 0 0 0 2px #fff; }
.mf-txt { display: flex; flex-direction: column; min-width: 0; }
.mf-txt b { font: 600 22px/1.05 Fredoka, Nunito, sans-serif; text-wrap: balance; }
.mf-txt span { font: 800 13px/1.2 Nunito, sans-serif; opacity: .88; white-space: nowrap; }
.mf-barra { position: absolute; left: 0; bottom: 0; height: 6px; width: 100%; background: rgba(255, 255, 255, .85); transform-origin: left; transform: scaleX(0); }
.mf-cartel.mf-mira { background: linear-gradient(#5ec3ff, #3b82f6); box-shadow: 0 3px 0 #2557b0, 0 8px 22px rgba(59, 130, 246, .35); }
.mf-cartel.mf-busca { background: linear-gradient(#ffe174, #ffb52e); color: #43342c; box-shadow: 0 3px 0 #c98300, 0 8px 22px rgba(255, 170, 0, .45); animation: mf-late .6s ease-in-out infinite; }
.mf-cartel.mf-busca .mf-barra { background: #43342c; }
.mf-cartel.mf-urge { background: linear-gradient(#ff7a5c, #e2412f); color: #fff; box-shadow: 0 3px 0 #a02416, 0 8px 22px rgba(226, 65, 47, .5); animation-duration: .3s; }
.mf-cartel.mf-urge .mf-barra { background: #fff; }
.mf-cartel.mf-trampa:not(.mf-urge) { background: linear-gradient(#ff8fc2, #e0458e); color: #fff; box-shadow: 0 3px 0 #9c2160, 0 8px 22px rgba(224, 69, 142, .45); }
.mf-cartel.mf-trampa .mf-barra { background: #fff; }
.mf-cartel.mf-final:not(.mf-busca):not(.mf-mira) { background: linear-gradient(#ff5fa2, #c23a8a); }
.mf-flota { position: absolute; left: 0; top: 0; font: 600 30px/1 Fredoka, Nunito, sans-serif; color: var(--c); -webkit-text-stroke: 7px #43342c; paint-order: stroke fill; pointer-events: none; white-space: nowrap; animation: mf-flota 1.15s cubic-bezier(.2, 1.4, .4, 1) both; }
.mf-raiz .mn-aviso { top: max(104px, calc(env(safe-area-inset-top, 0px) + 96px)); }
.mf-raiz.mf-podio .mn-emb, .mf-raiz.mf-podio .mn-palo { opacity: 0 !important; pointer-events: none !important; }
.mf-ley { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 600px; }
.mf-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px 8px; box-shadow: 0 3px 0 var(--borde); }
.mf-ley svg { display: block; width: 40px; height: 40px; }
.mf-ley b { font-size: 15.5px; line-height: 1.15; }
.mf-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
@keyframes mf-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes mf-mas { 0% { transform: scale(1); } 40% { transform: scale(1.55); color: #1f9d55; } 100% { transform: scale(1); } }
@keyframes mf-moja { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@keyframes mf-late { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.04); } }
@keyframes mf-flota { 0% { opacity: 0; transform: translate(var(--x), var(--y)) translate(-50%, -30%) scale(.4); } 18% { opacity: 1; transform: translate(var(--x), var(--y)) translate(-50%, -90%) scale(1.12); } 75% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), var(--y)) translate(-50%, -190%) scale(1); } }
@media (max-width: 900px) { .mf-j > b { display: none; } .mf-j { padding-right: 11px; } .mf-hud, .mf-lado { gap: 6px; } }
@media (max-height: 520px) { .mf-hud { top: max(6px, env(safe-area-inset-top, 0px)); } .mf-j { padding: 4px 10px 4px 7px; } .mf-num { font-size: 20px; } .mf-pto { width: 14px; height: 14px; } .mf-eq { font-size: 16px; padding: 4px 9px 5px; }
  .mf-cartel { height: 58px; min-width: 170px; padding: 4px 13px 7px 6px; border-radius: 17px; gap: 8px; } .mf-ico { width: 46px; height: 46px; border-radius: 11px; } .mf-txt b { font-size: 18px; } .mf-txt span { font-size: 11px; }
  .mf-raiz .mn-aviso { top: 70px; } .mf-flota { font-size: 24px; -webkit-text-stroke-width: 6px; }
  .mf-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .mf-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .mf-ley svg { width: 28px; height: 28px; grid-row: 1 / 3; } .mf-ley b { font-size: 13.5px; } .mf-ley span { font-size: 11.5px; } }
@media (max-aspect-ratio: 5/4) { .mf-hud { flex-wrap: wrap; width: calc(100% - 16px); row-gap: 8px; } .mf-cartel { order: 2; flex: 1 1 100%; max-width: 360px; height: 84px; } .mf-ico { width: 68px; height: 68px; } .mf-txt b { font-size: 21px; }
  .mf-raiz .mn-aviso { top: max(184px, calc(env(safe-area-inset-top, 0px) + 176px)); }
  .mf-ley { grid-template-columns: 1fr; } .mf-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 10px; text-align: left; padding: 6px 10px; } .mf-ley svg { grid-row: 1 / 3; width: 32px; height: 32px; } }
@media (min-width: 1100px) and (min-height: 700px) { .mf-hud { gap: 12px; top: max(14px, env(safe-area-inset-top, 0px)); } .mf-lado { gap: 10px; } .mf-j { padding: 8px 17px 8px 11px; gap: 9px; } .mf-j > b { font-size: 19px; } .mf-num { font-size: 30px; } .mf-pto { width: 21px; height: 21px; }
  .mf-cartel { height: 98px; min-width: 300px; max-width: 470px; padding: 8px 24px 12px 10px; border-radius: 26px; gap: 14px; } .mf-ico { width: 78px; height: 78px; border-radius: 17px; } .mf-txt b { font-size: 29px; } .mf-txt span { font-size: 15px; } .mf-barra { height: 7px; } .mf-eq { font-size: 23px; padding: 7px 13px 8px; }
  .mf-raiz .mn-aviso { top: 130px; } .mf-flota { font-size: 36px; } }
@media (prefers-reduced-motion: reduce) { .mf-hud, .mf-cartel.mf-busca, .mf-flota { animation: none; } }
`;
  let hoja = null, usos = 0;

  MINI.registra({ id: 'memoria', n: 'Pisa la Fruta', d: 'Memoriza las frutas del piso. Cuando se volteen, párate en la que pide el cartel antes de que lo demás se caiga al jugo.', formatos: ['libre', '2v2'], crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, demo = X.demo, prac = !!X.practica;
    const EQ = X.formato && X.formato !== 'libre' && Array.isArray(X.equipo) ? X.equipo : null, amigo = (a, b) => !!EQ && EQ[a.i] === EQ[b.i];
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(36, 16 / 9, .5, 700);
    const ra = (a, b) => a + (b - a) * Math.random(), azar = k => Math.floor(Math.random() * k);
    const baraja = l => { for (let i = l.length - 1; i > 0; i--) { const k = azar(i + 1), a = l[i]; l[i] = l[k]; l[k] = a; } return l; };

    /* ---------- el piso ---------- */
    const TX = new Float32Array(NT), TZ = new Float32Array(NT), FR = new Int8Array(NT).fill(-1);
    for (let k = 0; k < NT; k++) { TX[k] = (k % NX - (NX - 1) / 2) * PASO; TZ[k] = (Math.floor(k / NX) - (NZ - 1) / 2) * PASO; }
    const celda = (x, z) => clamp(Math.round(x / PASO + (NX - 1) / 2), 0, NX - 1) + clamp(Math.round(z / PASO + (NZ - 1) / 2), 0, NZ - 1) * NX;
    let D = RONDAS[0], obj = [0], tipos = [];
    const buena = k => D.menos ? FR[k] !== obj[0] : obj.includes(FR[k]);
    // Reparte las frutas de una ronda: las buenas (o la prohibida) bien separadas entre sí y el resto parejo.
    function asigna() {
      tipos = baraja([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, D.tipos); obj = D.dos ? [tipos[0], tipos[1]] : [tipos[0]];
      FR.fill(-1); const libres = baraja([...Array(NT).keys()]), puestas = [];
      const pon = (f, c, separa) => {
        for (let u = 0; u < c; u++) {
          let mej = -1, md = -1;
          for (let s = 0; s < (separa ? 7 : 1); s++) { const k = libres[azar(libres.length)]; let e = 1e9; for (const q of puestas) e = Math.min(e, Math.hypot(TX[k] - TX[q], TZ[k] - TZ[q])); e += Math.random() * .8; if (e > md) { md = e; mej = k; } }
          FR[mej] = f; libres.splice(libres.indexOf(mej), 1); if (separa) puestas.push(mej);
        }
      };
      for (const f of obj) pon(f, D.copias, !D.menos);
      const resto = tipos.filter(f => !obj.includes(f)); let r = azar(resto.length);
      for (const k of baraja(libres.slice())) { FR[k] = resto[r % resto.length]; r++; }
    }

    /* ---------- jugadores ---------- */
    const a0 = Math.random() * TAU, lugar = baraja([...Array(n).keys()]);
    const P = jug.map((j, i) => {
      const a = a0 + lugar[i] / n * TAU, r = 2.5 + Math.random() * .7;
      return { j, i, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, pr ? 3 : 2), x: Math.sin(a) * r * 1.1, z: Math.cos(a) * r * .85, vx: 0, vz: 0, mira: a + PI,
        ctl: { x: 0, z: 0, emp: false }, pts: 0, sob: 0, tAc: 0, solo: 0, des: Math.random(), cd: 0, dash: 0, atur: 0, golpeo: false, cayo: false, ok: false, kF: -1, kT: -1, tLlega: 0, gana: 0,
        empujes: 0, tumbos: 0, cree: new Int8Array(NT).fill(-1),
        ia: { t: Math.random() * .4, hx: 0, hz: 0, rt: 0, dec: false, gk: -1, gx: 0, gz: 0, seguro: false, re: 0, ox: 0, oz: 0, tE: 0, quiere: null } };
    });
    const HUM = P.filter(p => p.hum);
    let TURNO = P.slice();   // orden en que piensan y se mueven; se baraja cada ronda para que nadie decida siempre de último
    let fase = pr || demo ? 'juego' : 'intro', etapa = '', te = 0, t = 0, tv = 0, ronda = -1, acum = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, sigSeg = 9;
    const fin = new Promise(r => { finOk = r; });
    const rondaD = k => RONDAS[k % RONDAS.length];
    const ultima = () => !prac && ronda >= RONDAS.length - 1;

    /* ---------- máquinas ---------- */
    // Lo que recuerda una máquina al voltearse el piso: sobre todo lo que tiene cerca; a veces confunde un cuadro con el de al lado.
    function memoriza(p) {
      const L = NIV[p.niv]; p.cree.fill(-1);
      let cap = L.cap * Math.sqrt(D.mira / 3) * Math.pow(4 / D.tipos, .3) * ra(.8, 1.2); const nk = Math.floor(cap) + (Math.random() < cap % 1 ? 1 : 0);
      const ord = [...Array(NT).keys()].map(k => [k, Math.hypot(TX[k] - p.x, TZ[k] - p.z) + Math.random() * 5]).sort((a, b) => a[1] - b[1]);
      for (let u = 0; u < Math.min(nk, NT); u++) {
        const k = ord[u][0]; let f = FR[k];
        if (Math.random() > L.ok) { const ix = k % NX, iz = Math.floor(k / NX), vs = []; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = ix + dx, z = iz + dz; if (x >= 0 && x < NX && z >= 0 && z < NZ) vs.push(x + z * NX); } f = Math.random() < .65 && vs.length ? FR[vs[azar(vs.length)]] : tipos[azar(tipos.length)]; }
        p.cree[k] = f;
      }
    }
    const ocupa = (k, yo) => { let c = 0; for (const q of P) if (q !== yo && !q.cayo && !amigo(q, yo) && ((!q.hum && q.ia.gk === k) || celda(q.x, q.z) === k)) c++; return c; };
    // A dónde ir cuando aparece el cartel.
    function decide(p) {
      const L = NIV[p.niv], ia = p.ia, rem = D.busca - te, k0 = celda(p.x, p.z); let mej = -1, ms = 1e9, cree = p.cree;
      const trampa = D.menos && Math.random() < L.trampa;   // no leyó bien el cartel: corre a la fruta prohibida
      const sirve = f => f >= 0 && (D.menos && !trampa ? f !== obj[0] : obj.includes(f));
      for (let k = 0; k < NT; k++) {
        if (!sirve(cree[k])) continue; const tt = Math.hypot(TX[k] - p.x, TZ[k] - p.z) / (VEL * L.vel);
        if (tt > rem - .1) continue;
        const s = tt + ocupa(k, p) * .45 + Math.random() * L.ruido * .6 - (k === k0 ? .25 : 0);
        if (s < ms) { ms = s; mej = k; }
      }
      ia.seguro = mej >= 0;
      if (mej < 0) {
        if (D.menos && !trampa) { mej = cree[k0] === obj[0] ? -1 : k0; if (mej < 0) { let md = 1e9; for (let k = 0; k < NT; k++) if (cree[k] !== obj[0]) { const d = Math.hypot(TX[k] - p.x, TZ[k] - p.z); if (d < md) { md = d; mej = k; } } } }
        else {
          // ¿alguien corre seguro? a veces lo sigue
          let guia = null;
          if (Math.random() < L.sigue) { let mv = 2.6; for (const q of P) { if (q === p || q.cayo) continue; const v = Math.hypot(q.vx, q.vz) + (amigo(q, p) ? 1 : 0); if (v > mv) { mv = v; guia = q; } } }
          if (guia) mej = guia.hum ? celda(guia.x + guia.vx * .45, guia.z + guia.vz * .45) : guia.ia.gk >= 0 ? guia.ia.gk : celda(guia.x, guia.z);
          else { let ws = 0; const c = []; for (let k = 0; k < NT; k++) { if (cree[k] >= 0 && !sirve(cree[k])) continue; const d = Math.hypot(TX[k] - p.x, TZ[k] - p.z); if (d / VEL > rem - .2) continue; const w = 1 / (1 + d * d * .15); c.push([k, w]); ws += w; } let u = Math.random() * ws; for (const [k, w] of c) { u -= w; if (u <= 0) { mej = k; break; } } if (mej < 0) mej = k0; }
        }
      }
      if (mej !== ia.gk) { ia.ox = ra(-.42, .42); ia.oz = ra(-.42, .42); }
      ia.gk = mej; ia.dec = true; ia.re = ia.seguro ? 9 : ra(.5, .9);
    }
    // Moverse hacia un punto, frenando al llegar y apartándose de los demás.
    function guia(p, gx, gz, vmax, h, aparta = 1) {
      const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); let ux = 0, uz = 0;
      if (d > .1) { const s = Math.min(1, d / .9) * vmax; ux = dx / d * s; uz = dz / d * s; }
      if (aparta) for (const q of P) { if (q === p || q.cayo) continue; const ex = p.x - q.x, ez = p.z - q.z, e = Math.hypot(ex, ez); if (e < 1.05 && e > 1e-4) { const w = (1.05 - e) / 1.05 * .8 * aparta; ux += ex / e * w; uz += ez / e * w; } }
      const m = Math.hypot(ux, uz); if (m > 1) { ux /= m; uz /= m; }
      const k = Math.min(1, h * 8); p.ctl.x += (ux - p.ctl.x) * k; p.ctl.z += (uz - p.ctl.z) * k;
    }
    function piensa(p, h) {
      const ia = p.ia, L = NIV[p.niv];
      if (p.atur > 0) { p.ctl.x = p.ctl.z = 0; return; }
      if (etapa === 'busca') {
        if (te < ia.rt) { guia(p, p.x, p.z, 0, h); return; }
        if (!ia.dec) decide(p); else if ((ia.re -= h) <= 0) decide(p);
        if (ia.gk < 0) { guia(p, p.x, p.z, 0, h); return; }
        ia.gx = clamp(TX[ia.gk] + ia.ox, -BX, BX); ia.gz = clamp(TZ[ia.gk] + ia.oz, -BZ, BZ);
        const k0 = celda(p.x, p.z), rem = D.busca - te;
        // ya en su cuadro y queda poco: empujar a un rival que esté en el mismo cuadro
        if (ia.seguro && L.emp && k0 === ia.gk && rem < 1.4 && p.cd <= 0) {
          let riv = null, rd = 1.7;
          for (const q of P) { if (q === p || q.cayo || amigo(q, p) || celda(q.x, q.z) !== k0) continue; const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < rd) { rd = e; riv = q; } }
          if (riv && Math.random() < L.emp * h * 2.2) { p.mira = Math.atan2(riv.x - p.x, riv.z - p.z); p.ctl.x = Math.sin(p.mira) * .2; p.ctl.z = Math.cos(p.mira) * .2; p.ctl.emp = true; return; }
        }
        guia(p, ia.gx, ia.gz, L.vel, h, k0 === ia.gk ? .6 : 1);
        return;
      }
      // mientras miran: se acomodan cerca del centro (las buenas) o pasean (las fáciles), sin amontonarse
      ia.t -= h;
      if (ia.t <= 0) {
        ia.t = ra(.9, 1.8); let mej = -1e9;
        for (let s = 0; s < 6; s++) {
          const x = ra(-BX, BX) * (1 - L.centro * .55), z = ra(-BZ, BZ) * (1 - L.centro * .55); let sc = -Math.hypot(x, z) * L.centro * .4 - Math.hypot(x - p.x, z - p.z) * .15 + Math.random();
          for (const q of P) if (q !== p) { const e = Math.hypot(q.x - x, q.z - z); if (e < 2.6) sc -= (2.6 - e) * .5; }
          if (sc > mej) { mej = sc; ia.hx = x; ia.hz = z; }
        }
      }
      guia(p, ia.hx, ia.hz, .42, h);
    }

    /* ---------- un paso de física ---------- */
    function empuja(p) {
      if (p.cd > 0 || p.atur > 0 || p.dash > 0) return;
      const m = Math.hypot(p.ctl.x, p.ctl.z), a = m > .3 ? Math.atan2(p.ctl.x, p.ctl.z) : p.mira;
      p.mira = a; p.vx = Math.sin(a) * EMP.vel; p.vz = Math.cos(a) * EMP.vel; p.dash = EMP.dur; p.cd = EMP.enfr; p.golpeo = false; p.empujes++;
      if (V) V.empuja(p);
    }
    function mueve(p, h, libre) {
      if (p.atur > 0) p.atur -= h; if (p.cd > 0) p.cd -= h;
      let ix = p.ctl.x, iz = p.ctl.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
      if (p.ctl.emp) { p.ctl.emp = false; if (libre) empuja(p); }
      if (!libre) ix = iz = 0;
      if (p.dash > 0) p.dash -= h;
      else { const k = p.atur > 0 ? 0 : 1, a = 1 - Math.exp(-(p.atur > 0 ? 4.6 : libre ? AG : 10) * h); p.vx += (ix * VEL * k - p.vx) * a; p.vz += (iz * VEL * k - p.vz) * a; if (m > .2 && p.atur <= 0) p.mira = Math.atan2(ix, iz); }
      p.x += p.vx * h; p.z += p.vz * h;
      if (p.x < -BX) { p.x = -BX; if (p.vx < 0) p.vx = 0; } else if (p.x > BX) { p.x = BX; if (p.vx > 0) p.vx = 0; }
      if (p.z < -BZ) { p.z = -BZ; if (p.vz < 0) p.vz = 0; } else if (p.z > BZ) { p.z = BZ; if (p.vz > 0) p.vz = 0; }
    }
    function golpe(A, B) {
      const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
      B.vx = nx * EMP.fuerza + A.vx * .15; B.vz = nz * EMP.fuerza + A.vz * .15; B.atur = EMP.atur; B.dash = 0; B.tumbos++;
      A.dash = 0; A.vx *= .12; A.vz *= .12; A.golpeo = true;
      if (B.hum === false) B.ia.re = Math.min(B.ia.re, .25);
      if (V) V.golpe(A, B);
    }
    function choques() {
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = TURNO[a], B = TURNO[b]; if (A.cayo || B.cayo) continue;
        const dx = B.x - A.x, dz = B.z - A.z, dd = Math.hypot(dx, dz);
        if (!amigo(A, B)) { if (A.dash > 0 && !A.golpeo && dd < RJ * 2 + .22) { golpe(A, B); continue; } if (B.dash > 0 && !B.golpeo && dd < RJ * 2 + .22) { golpe(B, A); continue; } }
        if (dd >= RJ * 2 || dd < 1e-5) continue;
        const nx = dx / dd, nz = dz / dd, s = (RJ * 2 - dd) / 2;
        A.x = clamp(A.x - nx * s, -BX, BX); A.z = clamp(A.z - nz * s, -BZ, BZ); B.x = clamp(B.x + nx * s, -BX, BX); B.z = clamp(B.z + nz * s, -BZ, BZ);
      }
    }

    /* ---------- las rondas ---------- */
    function empiezaRonda() {
      ronda++; D = rondaD(ronda); asigna(); etapa = 'mira'; te = 0; sigSeg = 9; TURNO = baraja(P.slice());
      for (const p of P) { p.cayo = false; p.ok = false; p.ia.dec = false; p.ia.gk = -1; p.ia.t = Math.random() * .3; }
      if (V) V.mira();
    }
    function juzga() {
      const vivos = [];
      for (const p of P) {
        const k = celda(p.x, p.z); p.kF = k; p.ok = buena(k); p.gana = 0; p.dash = 0;
        if (p.ok) { p.gana = D.val; p.sob++; p.tAc += p.tLlega; vivos.push(p); } else { p.cayo = true; }
      }
      if (n >= 3 && vivos.length === 1) { vivos[0].gana++; vivos[0].solo++; }
      for (const p of P) p.pts += p.gana;
      if (V) V.juzga(vivos);
    }
    function termina() {
      fase = 'remate'; tRem = 0; etapa = '';
      const cmp = (a, b) => b.pts - a.pts || a.tAc - b.tAc || a.des - b.des;
      if (EQ) {
        const ptsI = P.map(p => p.pts - p.tAc * 1e-4 + p.des * 1e-7);
        if (typeof MINI.ordenEquipos === 'function') orden = MINI.ordenEquipos(ptsI, EQ);
        else { const sum = [0, 1].map(e => P.reduce((s, p) => s + (EQ[p.i] === e ? ptsI[p.i] : 0), 0)), eg = sum[0] === sum[1] ? (Math.random() < .5 ? 0 : 1) : sum[0] > sum[1] ? 0 : 1; orden = P.slice().sort((a, b) => (EQ[a.i] === eg ? 0 : 1) - (EQ[b.i] === eg ? 0 : 1) || cmp(a, b)).map(p => p.i); }
      } else orden = P.slice().sort(cmp).map(p => p.i);
      ganador = P[orden[0]];
      if (pr) { hecho = true; finOk(orden); return; }
      V.remate(ganador);
    }
    function paso(h) {
      te += h; t += h;
      const libre = etapa === 'mira' || etapa === 'voltea' || etapa === 'busca' || (etapa === 'vuelve' && te > T_VUELVE * .55);
      if (etapa === 'mira') { if (te >= D.mira) { etapa = 'voltea'; te = 0; for (const p of P) if (!p.hum) memoriza(p); if (V) V.voltea(); } }
      else if (etapa === 'voltea') { if (te >= T_VOLTEA) { etapa = 'busca'; te = 0; for (const p of P) { p.kT = celda(p.x, p.z); p.tLlega = 0; const L = NIV[p.niv]; p.ia.rt = L.rt[0] + Math.random() * L.rt[1]; p.ia.dec = false; } if (V) V.busca(); } }
      else if (etapa === 'busca') {
        for (const p of P) { const k = celda(p.x, p.z); if (k !== p.kT) { p.kT = k; p.tLlega = te; } }
        if (V) { const s = Math.ceil(D.busca - te); if (s < sigSeg) { sigSeg = s; V.segundo(s); } }
        if (te >= D.busca) { etapa = 'revela'; te = 0; juzga(); }
      }
      else if (etapa === 'revela') { if (te >= T_REVELA) { etapa = 'cae'; te = 0; if (V) V.cae(); } }
      else if (etapa === 'cae') { if (te >= T_CAE) { etapa = 'vuelve'; te = 0; if (V) V.vuelve(ultima() ? null : rondaD(ronda + 1), ronda + 1); } }
      else if (etapa === 'vuelve') { if (te >= T_VUELVE) { for (const p of P) p.cayo = false; if (ultima()) termina(); else empiezaRonda(); } }
      if (fase !== 'juego') return;
      for (const p of TURNO) { if (!p.hum && !p.cayo) { if (libre) piensa(p, h); else p.ctl.x = p.ctl.z = 0; } }
      // quien se salvó solo se mueve dentro de su cuadro hasta que el piso vuelva
      for (const p of TURNO) {
        if (p.cayo) { p.vx = p.vz = 0; p.dash = 0; continue; }
        mueve(p, h, libre);
        if (etapa === 'vuelve' && p.kF >= 0) { const L2 = LADO / 2 - .3; p.x = clamp(p.x, TX[p.kF] - L2, TX[p.kF] + L2); p.z = clamp(p.z, TZ[p.kF] - L2, TZ[p.kF] + L2); }
      }
      if (libre) choques();
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      for (const p of HUM) {
        const e = X.ent.leer(p.i); if (!p.hum) continue;
        if (fase !== 'juego') { p.ctl.x = p.ctl.z = 0; continue; }
        const az = V ? V.az() : 0, [gx, gz] = MINI.gira(e.x, e.y, az); p.ctl.x = gx; p.ctl.z = gz; if (e.ap) p.ctl.emp = true;
      }
      if (fase === 'juego') { if (ronda < 0) empiezaRonda(); acum += dt; let k = 0; while (acum >= H && k++ < 6 && fase === 'juego') { paso(H); acum -= H; } if (acum > H * 6) acum = 0; }
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.3 && !podioYa) {
          podioYa = true;
          if (demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: i => nota(i) }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt);
    }
    const nota = i => { const p = P[i]; return p.pts + (p.pts === 1 ? ' punto' : ' puntos') + ' · ' + p.sob + ' de ' + RONDAS.length; };

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, K = X.K, conDom = !demo, ch = MINI.chispas(esc, 460), pon = conDom ? ui.etiquetas() : () => {};
      const ob = new T.Object3D(), v3 = new T.Vector3(), col = new T.Color(), eu = new T.Euler(0, 0, 0, 'YXZ'), propios = [], tmp = [];
      let W = 1280, Hh = 720, AZ = 0, sac = 0, tEnc = 0, pod = null, nc = 0, tBur = 0;
      const ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
      const atras = u => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };

      esc.background = new T.Color('#ffd7cc'); esc.environment = X.env; esc.fog = new T.Fog('#ffcfc4', 70, 190);
      const domo = MINI.cielo('#8fd8ff', '#ffe6d2', '#ff9fb1'); esc.add(domo);
      const hemi = new T.HemisphereLight('#ffffff', '#ffb0a6', 1.05), sol = new T.DirectionalLight('#fff3e2', 2.1);
      sol.position.set(-7, 22, 11); sol.target.position.set(0, -1, 0); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0005; sol.shadow.normalBias = .03; sol.shadow.autoUpdate = false;
      { const sc = sol.shadow.camera; sc.left = sc.bottom = -10.5; sc.right = sc.top = 10.5; sc.near = 8; sc.far = 52; }
      esc.add(hemi, sol, sol.target);

      /* ---------- el atlas de frutas y los dibujos del cartel ---------- */
      const atlas = pintaAtlas(), tA = new T.CanvasTexture(atlas); tA.colorSpace = T.SRGBColorSpace; tA.anisotropy = 4; propios.push(tA);
      const ICO = conDom ? FRUTAS.map((f, k) => { const cv = document.createElement('canvas'); cv.width = cv.height = 160; cv.getContext('2d').drawImage(atlas, (k % 4) * 256, Math.floor(k / 4) * 256, 256, 256, 0, 0, 160, 160); return cv.toDataURL('image/png'); }) : [];

      /* ---------- los cuadros: cuerpo, cara (fruta) y reverso, tres mallas con una copia por cuadro ---------- */
      const gCuerpo = KIT.rboxGeo(LADO, ALTO, LADO, .12, 3); {
        const nm = gCuerpo.attributes.normal, cs = new Float32Array(nm.count * 3), cT = new T.Color('#fff6e6'), cL = new T.Color('#ffc38f');
        for (let i = 0; i < nm.count; i++) { const c = Math.abs(nm.getY(i)) > .72 ? cT : cL; cs[i * 3] = c.r; cs[i * 3 + 1] = c.g; cs[i * 3 + 2] = c.b; }
        gCuerpo.setAttribute('color', new T.BufferAttribute(cs, 3));
      }
      const cara = (arriba) => {
        const g = new T.PlaneGeometry(LADO * .92, LADO * .92); g.rotateX(arriba ? -PI / 2 : PI / 2); g.translate(0, (arriba ? 1 : -1) * (ALTO / 2 + .006), 0);
        const at = new T.InstancedBufferAttribute(new Float32Array(NT * 2), 2); at.setUsage(T.DynamicDrawUsage); g.setAttribute('aOff', at); return g;
      };
      const gCara = cara(true), gRev = cara(false);
      const mCuerpo = new T.MeshLambertMaterial({ vertexColors: true }), mCara = new T.MeshLambertMaterial({ map: tA });
      mCara.onBeforeCompile = sh => {
        sh.vertexShader = 'attribute vec2 aOff;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvMapUv = uv * .2422 + aOff + .0039;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * .34;');
      };
      propios.push(mCuerpo, mCara);
      const mk = (g, m) => { const im = new T.InstancedMesh(g, m, NT); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; im.receiveShadow = true; esc.add(im); for (let k = 0; k < NT; k++) im.setColorAt(k, col.set('#ffffff')); return im; };
      const cuerpos = mk(gCuerpo, mCuerpo), caras = mk(gCara, mCara), revs = mk(gRev, mCara); cuerpos.castShadow = true;
      const TV = []; for (let k = 0; k < NT; k++) TV.push({ a: PI, a0: PI, a1: PI, ta: -9, da: .4, alza: 0, y: 0, vy: 0, modo: 0, tr: 0, ti: 0, wt: 0, tDel: 0, brilla: 0, mal: 0, chap: false });
      const offR = OFF(8), offR2 = OFF(9);
      for (let k = 0; k < NT; k++) { const o = (k % NX + Math.floor(k / NX)) % 2 ? offR2 : offR; gRev.attributes.aOff.setXY(k, o[0], o[1]); }
      gRev.attributes.aOff.needsUpdate = true;
      function ponCaras() { for (let k = 0; k < NT; k++) { const o = OFF(Math.max(0, FR[k])); gCara.attributes.aOff.setXY(k, o[0], o[1]); } gCara.attributes.aOff.needsUpdate = true; }
      const voltea = (k, a1, dur, ret, alza = .4) => { const q = TV[k]; q.a0 = q.a; q.a1 = a1; q.ta = tv + ret; q.da = dur; q.alza = alza; };
      function ponCuadros(dt) {
        const cB = col;
        for (let k = 0; k < NT; k++) {
          const q = TV[k]; let hop = 0;
          if (q.a !== q.a1 || tv < q.ta + q.da) { if (tv >= q.ta) { const u = clamp((tv - q.ta) / q.da, 0, 1), e = u * u * (3 - 2 * u); q.a = q.a0 + (q.a1 - q.a0) * e; hop = Math.sin(PI * u) * q.alza; if (u >= 1) q.a = q.a1; } }
          if (q.modo === 4 && tv >= q.tDel) { q.modo = 1; q.vy = -1; }
          if (q.modo === 1) { q.vy -= 30 * dt; q.y += q.vy * dt; q.ti += q.wt * dt; if (!q.chap && q.y < JY + .1) { q.chap = true; chapotea(k); } if (q.y <= HUNDE) { q.y = HUNDE; q.modo = 3; q.vy = 0; } }
          else if (q.modo === 3) { q.y = HUNDE + Math.sin(tv * 2.4 + k) * .05; }
          else if (q.modo === 2) { const u = clamp((tv - q.tr) / (T_VUELVE * .62), 0, 1); q.y = HUNDE + (0 - HUNDE) * atras(u); q.ti *= Math.max(0, 1 - dt * 8); if (u >= 1) { q.modo = 0; q.y = 0; q.ti = 0; } }
          let sx = 0, sz = 0; if (q.modo === 4) { sx = Math.sin(tv * 61 + k) * .04; sz = Math.cos(tv * 53 + k * 2) * .04; }
          eu.set(q.a, AZ, q.ti); ob.quaternion.setFromEuler(eu); ob.position.set(TX[k] + sx, q.y + hop - ALTO / 2, TZ[k] + sz); ob.scale.setScalar(1); ob.updateMatrix();
          cuerpos.setMatrixAt(k, ob.matrix); caras.setMatrixAt(k, ob.matrix); revs.setMatrixAt(k, ob.matrix);
          // brillo: dorado los buenos al revelarse, rojizo los que se van a caer
          const g = q.brilla, m = q.mal;
          if (g > 0) { const pu = .5 + .5 * Math.sin(tv * 10); cB.setRGB(1 + .5 * g * pu, 1 + .25 * g * pu, 1 - .55 * g); }
          else if (m > 0) cB.setRGB(1, 1 - .35 * m, 1 - .4 * m); else cB.setRGB(1, 1, 1);
          cuerpos.setColorAt(k, cB); caras.setColorAt(k, g > 0 ? cB.setRGB(1 + .2 * g, 1 + .15 * g, 1) : m > 0 ? cB.setRGB(1, 1 - .2 * m, 1 - .2 * m) : cB.setRGB(1, 1, 1));
        }
        for (const im of [cuerpos, caras, revs]) im.instanceMatrix.needsUpdate = true;
        cuerpos.instanceColor.needsUpdate = caras.instanceColor.needsUpdate = true;
      }
      const tilY = k => TV[k].y;   // alto de la tapa del cuadro k
      let tChap = -1;
      function chapotea(k) {
        const x = TX[k], z = TZ[k], con = P.filter(p => p.cayo && p.kF === k);
        ch.emite(x, JY + .1, z, con.length ? { n: 18, col: ['#ff7a9a', '#ffb3c6', '#ffffff'], vel: 3.2, arriba: 6, tam: .2, vida: .8, rx: 1.2 } : { n: 2, col: ['#ff8fab', '#ffc2d1'], vel: 1.4, arriba: 2.4, tam: .13, vida: .5, rx: 1.6 });
        if (con.length) { onda(x, z, 1.3); S.chap(con.some(p => p.hum) || !HUM.length); for (const p of con) { PV[p.i].moja = 2.5; } sac = Math.max(sac, con.some(p => p.hum) ? .5 : .2); }
        else if (tv - tChap > .06) { tChap = tv; S.chap(false); }
      }

      /* ---------- el jugo: una ponchera gigante ---------- */
      function ruidoTex(N, B) {
        const d = new Uint8Array(N * N * 4), v = new Float32Array(N * N);
        for (let c = 0; c < 2; c++) {
          v.fill(0);
          for (let o = 0; o < 3; o++) {
            const F = B << o, amp = .5 / (1 << o), L = new Float32Array(F * F); let sm = 7 + c * 977 + o * 131;
            for (let k = 0; k < L.length; k++) { sm = sm * 16807 % 2147483647; L[k] = sm / 2147483647; }
            for (let y = 0; y < N; y++) { const fy = y / N * F, j = Math.floor(fy), j1 = (j + 1) % F; let ty = fy - j; ty = ty * ty * (3 - 2 * ty); for (let x = 0; x < N; x++) { const fx = x / N * F, i = Math.floor(fx), i1 = (i + 1) % F; let tx = fx - i; tx = tx * tx * (3 - 2 * tx); const a = L[i + j * F], b = L[i1 + j * F], a2 = L[i + j1 * F], b2 = L[i1 + j1 * F]; v[x + y * N] += amp * ((a + (b - a) * tx) * (1 - ty) + (a2 + (b2 - a2) * tx) * ty); } }
          }
          for (let k = 0; k < N * N; k++) d[k * 4 + c] = Math.round(clamp(v[k], 0, 1) * 255);
        }
        for (let k = 0; k < N * N; k++) d[k * 4 + 3] = 255;
        const tx = new T.DataTexture(d, N, N, T.RGBAFormat); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true; return tx;
      }
      const tRu = ruidoTex(128, 8); propios.push(tRu);
      const mJugo = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, tN: { value: tRu }, c0: { value: new T.Color('#ff5d84') }, c1: { value: new T.Color('#ff8a6e') }, c2: { value: new T.Color('#ffe3dc') }, c3: { value: new T.Color('#e9456f') } },
        vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform sampler2D tN; uniform float t; uniform vec3 c0, c1, c2, c3; varying vec2 vP;
          void main(){
            vec2 p = vP * .03;
            float a = texture2D(tN, p + vec2(t * .012, t * .007)).r, b = texture2D(tN, p * 1.9 - vec2(t * .009, -t * .013)).g, f = a * .62 + b * .48;
            vec3 c = mix(c0, c1, smoothstep(.35, .75, f));
            float g = texture2D(tN, p * 3.1 + vec2(t * .02, -t * .015)).r;
            c = mix(c, c2, smoothstep(.6, .82, f * .7 + g * .45) * .42);
            float r = length(vP * vec2(1., 1.15));
            c = mix(c, c3, smoothstep(9., 4.5, r) * .35);
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      propios.push(mJugo);
      { const j = new T.Mesh(new T.CircleGeometry(30, 72).rotateX(-PI / 2), mJugo); j.position.y = JY; esc.add(j); }
      // sombra suave del piso sobre el jugo
      {
        const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 20, 64, 64, 64);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.6, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
        const tx = new T.CanvasTexture(cv); propios.push(tx);
        const m = new T.MeshBasicMaterial({ color: '#a0284e', alphaMap: tx, transparent: true, opacity: .32, depthWrite: false }); propios.push(m);
        const s = new T.Mesh(new T.PlaneGeometry(HX * 2 + 4, HZ * 2 + 4).rotateX(-PI / 2), m); s.position.set(1.4, JY + .02, 1.1); s.renderOrder = 1; esc.add(s);
      }
      // ondas en el jugo cuando alguien cae
      const gOnda = new T.RingGeometry(.82, 1, 40).rotateX(-PI / 2); propios.push(gOnda);
      const ONDAS = []; for (let i = 0; i < 6; i++) { const m = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }); propios.push(m); const o = new T.Mesh(gOnda, m); o.visible = false; o.position.y = JY + .03; esc.add(o); ONDAS.push({ o, m, t: 9 }); }
      let kOnda = 0; const onda = (x, z, s = 1) => { const w = ONDAS[kOnda++ % ONDAS.length]; w.o.position.x = x; w.o.position.z = z; w.t = 0; w.s = s; w.o.visible = true; };

      /* ---------- la ponchera: borde de vidrio, rodajas, hielos, popotes y sombrillas (todo en una malla) ---------- */
      let deco = null;
      {
        const g = new T.Group(), MD = new T.MeshBasicMaterial(), pz = (ge, c) => { const m = new T.Mesh(ge, MD); m.userData.c = c; tmp.push(ge); return m; };
        let sem = 20261210; const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rs();
        const borde = pz(new T.TorusGeometry(27, 1.4, 10, 90), '#eaf8ff'); borde.rotation.x = PI / 2; borde.position.y = JY + .55; g.add(borde);
        const borde2 = pz(new T.TorusGeometry(25.6, .45, 6, 90), '#bfe6f6'); borde2.rotation.x = PI / 2; borde2.position.y = JY + .25; g.add(borde2);
        const fuera = (x, z) => Math.abs(x) > HX + 2.2 || Math.abs(z) > HZ + 2.2;
        const sitio = (r0, r1) => { for (let s = 0; s < 40; s++) { const a = rr(0, TAU), r = rr(r0, r1), x = Math.sin(a) * r, z = Math.cos(a) * r; if (fuera(x, z)) return [x, z]; } return [r1, 0]; };
        const rodaja = (x, z, r, c1, c2) => {
          const gg = new T.Group(); gg.position.set(x, JY + .06, z); gg.rotation.set(rr(-.12, .12), rr(0, TAU), rr(-.12, .12));
          const a = pz(new T.CylinderGeometry(r, r, .26, 28), c1); const b = pz(new T.CylinderGeometry(r * .86, r * .86, .28, 28), c2); const m = pz(new T.CylinderGeometry(r * .16, r * .16, .3, 10), '#fff8e6');
          gg.add(a, b, m); for (let s = 0; s < 8; s++) { const l = pz(new T.BoxGeometry(.07, .3, r * .74), '#fff8e6'); l.rotation.y = s / 8 * PI; gg.add(l); } g.add(gg); return gg;
        };
        for (let i = 0; i < 6; i++) { const [x, z] = sitio(10.5, 22); rodaja(x, z, rr(1.3, 1.8), '#ff9b2f', '#ffc56a'); }
        const limones = []; for (let i = 0; i < 4; i++) { const [x, z] = sitio(11, 22); limones.push(rodaja(x, z, rr(1.1, 1.4), '#ffd93a', '#fff3a0')); }
        for (let i = 0; i < 10; i++) { const [x, z] = sitio(9.5, 23); const c = pz(KIT.rboxGeo(1.25, 1.25, 1.25, .28, 3), i % 3 ? '#f2fbff' : '#dff3ff'); c.position.set(x, JY + .25, z); c.rotation.set(rr(-.5, .5), rr(0, TAU), rr(-.5, .5)); g.add(c); }
        for (let i = 0; i < 7; i++) { const [x, z] = sitio(10, 22); const h = pz(new T.SphereGeometry(1, 12, 8), i % 2 ? '#4cc46a' : '#3fb35e'); h.scale.set(1.1, .12, .55); h.position.set(x, JY + .05, z); h.rotation.y = rr(0, TAU); g.add(h); }
        for (let i = 0; i < 3; i++) { const [x, z] = sitio(11, 21); for (const s of [-1, 1]) { const b = pz(new T.SphereGeometry(.55, 14, 10), '#d81f3c'); b.position.set(x + s * .5, JY + .3, z + s * .2); g.add(b); } const tl = pz(new T.CylinderGeometry(.05, .05, 1.6, 5), '#4f8a3a'); tl.position.set(x, JY + 1, z + .05); tl.rotation.z = .1; g.add(tl); }
        // popotes de rayas
        for (const [x, z, rz, rx] of [[-15.5, -12.5, .28, .1], [-19, -3, .22, -.2], [16, -14, -.25, .15]]) {
          const gg = new T.Group(); gg.position.set(x, JY, z); gg.rotation.set(rx, 0, rz);
          for (let s = 0; s < 14; s++) { const c = pz(new T.CylinderGeometry(.42, .42, .72, 14, 1, true), s % 2 ? '#ff5d8f' : '#ffffff'); c.position.y = s * .72 + .36; gg.add(c); }
          g.add(gg);
        }
        // sombrillas de coctel sobre los limones
        limones.slice(0, 2).forEach((l, i) => {
          const gg = new T.Group(); gg.position.copy(l.position); gg.position.y += .1; gg.rotation.set(rr(-.25, .25), 0, rr(-.25, .25));
          const palo = pz(new T.CylinderGeometry(.05, .05, 2.4, 5), '#d9b98a'); palo.position.y = 1.2; gg.add(palo);
          const tela = pz(new T.ConeGeometry(1.25, .6, 12, 1, true), i ? '#3b82f6' : '#ffc93d'); tela.position.y = 2.45; gg.add(tela);
          const punta = pz(new T.SphereGeometry(.09, 6, 4), '#ffffff'); punta.position.y = 2.78; gg.add(punta); g.add(gg);
        });
        g.updateMatrixWorld(true);
        const pos = [], nor = [], cl = [], nm = new T.Matrix3(), c = new T.Color();
        g.traverse(m => {
          if (!m.isMesh) return; const ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = ge.attributes.position, nr = ge.attributes.normal;
          c.set(m.userData.c || '#ffffff'); nm.getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); nor.push(v3.x, v3.y, v3.z); cl.push(c.r, c.g, c.b); }
          if (ge !== m.geometry) ge.dispose();
        });
        const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); gg.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
        const md = new T.MeshLambertMaterial({ vertexColors: true }); propios.push(md, MD);
        deco = new T.Mesh(gg, md); esc.add(deco);
        tmp.forEach(x => x.dispose()); tmp.length = 0;
      }

      /* ---------- jugadores ---------- */
      const gAro = new T.RingGeometry(.4, .56, 32).rotateX(-PI / 2), gFle = new T.ConeGeometry(.2, .42, 12).rotateX(PI); propios.push(gAro, gFle);
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), porta = new T.Group(), fig = X.figura(p.j); fig.scale.setScalar(FS); porta.add(fig); giro.add(porta); g.add(giro); esc.add(g);
        const am = new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: .9, depthWrite: false }), aro = new T.Mesh(gAro, am); aro.renderOrder = 2; esc.add(aro); propios.push(am);
        let fle = null; if (p.hum && n > 1) { const fm = new T.MeshLambertMaterial({ color: p.j.col, emissive: p.j.col, emissiveIntensity: .35 }); propios.push(fm); fle = new T.Mesh(gFle, fm); esc.add(fle); }
        const F = fig.fig || {};
        return { g, giro, porta, fig, aro, am, fle, arms: F.arms || [], alto: (fig.H || 1.75) * FS, yaw: p.mira, gesto: '', sq: 0, vsq: 0, y: 0, vy: 0, emp: 0, moja: 0, fest: 0, ay: 0 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* ese gesto no existe */ } } };

      /* ---------- pantallas propias: marcador con el cartel en medio ---------- */
      let hud = null, cartel = null, icos = null, tB = null, tS = null, barra = null, eqN = [];
      const fichas = [], colEq = e => (MINI.EQUIPOS && MINI.EQUIPOS[e] && MINI.EQUIPOS[e].col) || ['#3b82f6', '#e2412f'][e];
      if (conDom) {
        X.dom.classList.add('mf-raiz');
        if (!usos++) { hoja = document.createElement('style'); hoja.textContent = CSS; document.head.appendChild(hoja); }
        hud = MINI.el('div', 'mf-hud', null, X.dom); hud.hidden = true;
        const izq = MINI.el('div', 'mf-lado', null, hud); cartel = MINI.el('div', 'mf-cartel', null, hud); const der = MINI.el('div', 'mf-lado', null, hud);
        icos = MINI.el('div', 'mf-icos', null, cartel); const tx = MINI.el('div', 'mf-txt', null, cartel); tB = MINI.el('b', null, 'Pisa la Fruta', tx); tS = MINI.el('span', null, prac ? 'Práctica' : 'Ronda 1 de ' + RONDAS.length, tx); barra = MINI.el('i', 'mf-barra', null, cartel);
        const lados = EQ ? [P.filter(p => EQ[p.i] === 0), P.filter(p => EQ[p.i] === 1)] : [P.slice(0, Math.ceil(n / 2)), P.slice(Math.ceil(n / 2))];
        lados.forEach((l, s) => {
          const caja = s ? der : izq;
          if (EQ && !s) { const e = MINI.el('span', 'mf-eq', '0', caja); e.style.setProperty('--c', colEq(0)); eqN[0] = e; }
          for (const p of l) { const c = MINI.el('div', 'mf-j', null, caja); c.style.setProperty('--c', p.j.col); MINI.el('i', 'mf-pto', null, c); MINI.el('b', null, p.j.n, c); const nn = MINI.el('span', 'mf-num', prac ? '·' : '0', c); fichas[p.i] = { c, nn }; }
          if (EQ && s) { const e = MINI.el('span', 'mf-eq', '0', caja); e.style.setProperty('--c', colEq(1)); eqN[1] = e; }
        });
        icono([], SVG.ojo);
      }
      function icono(frutas, svg, tacha) {
        if (!icos) return; icos.textContent = '';
        if (svg) { const d = MINI.el('div', 'mf-ico mf-svg', null, icos); d.innerHTML = svg; return; }
        for (const f of frutas) { const d = MINI.el('div', 'mf-ico' + (tacha ? ' mf-tacha' : ''), null, icos); d.style.backgroundImage = 'url(' + ICO[f] + ')'; }
      }
      const texto = (b, s) => { if (tB) { tB.textContent = b; tS.textContent = s; } };
      const estado = (...cl) => { if (!cartel) return; cartel.className = 'mf-cartel' + cl.filter(Boolean).map(c => ' ' + c).join(''); };
      let barraK = -1; const pBarra = k => { if (!barra) return; k = Math.round(clamp(k, 0, 1) * 60) / 60; if (k !== barraK) { barraK = k; barra.style.transform = 'scaleX(' + k + ')'; } };
      function marcador() {
        if (!conDom) return; let mx = -1; for (const p of P) mx = Math.max(mx, p.pts);
        for (const p of P) { const f = fichas[p.i]; if (!f) continue; if (!prac) f.nn.textContent = p.pts; f.c.classList.toggle('mf-lider', !prac && mx > 0 && p.pts === mx); }
        if (EQ && !prac) [0, 1].forEach(e => { if (eqN[e]) eqN[e].textContent = P.reduce((s, p) => s + (EQ[p.i] === e ? p.pts : 0), 0); });
      }
      function flota(p, txt) {
        if (!conDom) return; const o = PV[p.i], r = MINI.aPantalla(p.x, o.alto + .7, p.z, cam, W, Hh); if (!r[2]) return;
        const e = MINI.el('div', 'mf-flota', txt, X.dom); e.style.setProperty('--c', p.j.col); e.style.setProperty('--x', r[0].toFixed(0) + 'px'); e.style.setProperty('--y', r[1].toFixed(0) + 'px'); setTimeout(() => e.remove(), 1200);
      }
      const nomF = f => FRUTAS[f].n, cap = s => s.charAt(0).toUpperCase() + s.slice(1);

      /* ---------- sonidos ---------- */
      const S = {
        pop: k => son.tono(520 + k * 45, 700 + k * 45, .06, 'sine', .035),
        voltea: () => { son.ruido(.35, 2800, 700, .07, .9); son.tono(900, 480, .14, 'triangle', .04); },
        pide: () => son.notas([784, 1047, 1319], .075, 'triangle', .1),
        trampa: () => { son.notas([659, 622, 587], .09, 'square', .045); },
        tic: s => son.tono(s <= 1 ? 1500 : 1150, s <= 1 ? 1500 : 1150, .05, 'square', s <= 1 ? .05 : .035),
        tiempo: () => { son.tono(1560, 1320, .1, 'square', .05); son.tono(1560, 1320, .16, 'square', .05, .14); },
        cae: () => { son.ruido(.8, 420, 70, .13, .6); son.tono(170, 48, .7, 'sine', .1); },
        chap: fuerte => { son.ruido(.45, 1900, 220, fuerte ? .17 : .06, .7); son.tono(420, 90, .32, 'sine', fuerte ? .13 : .05); },
        salva: k => son.notas([1047, 1319, 1568], .07, 'triangle', k ? .09 : .05),
        sube: () => { son.tono(200, 640, .4, 'sine', .07); son.ruido(.4, 600, 2400, .05, .8); },
        empuja: hum => { son.ruido(.12, 900, 2600, hum ? .07 : .035, 1); },
        golpe: () => { son.tono(190, 560, .16, 'sine', .11); son.tono(130, 90, .1, 'triangle', .07); son.ruido(.07, 1800, 600, .07, 1); },
        gana: () => son.notas([523, 659, 784, 1047, 1319], .1, 'triangle', .13)
      };

      /* ---------- cámara ---------- */
      const co = { x: 0, y: 0, z: 0, d: 30, az: 0, el: 1.1 }, JG = { x: 0, y: 0, z: 0, d: 30, az: 0, el: 1.1 }, m = { x: 0, y: 0, z: 0, d: 30, az: 0, el: 1.1 };
      const PTS = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) PTS.push([sx * HX, 0, sz * HZ], [sx * (HX - .5), 1.95, sz * (HZ - .5)]);
      function encuadra() {
        const k = MINI.forma(W, Hh); AZ = k < .5 ? PI / 2 : 0;
        const el = MINI.mezcla(1.1, .98, k), mg = conDom ? MINI.margenes(X.dom, { hud: '.mf-hud', tactil: X.ent.humanos, extra: { aba: 8 } }) : { arr: Hh * .05, aba: Hh * .13, izq: W * .05, der: W * .05 };   // en la ventanita: aire alrededor y sitio para su letrero de abajo
        if (conDom && hud && hud.hidden) mg.arr = Math.max(mg.arr, W < Hh ? 190 : Hh < 520 ? 72 : 96);
        Object.assign(JG, MINI.encuadre(cam, PTS, { az: AZ, el, W, H: Hh, margen: mg }));
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .35; cam.position.y += (Math.random() - .5) * sac * .35; cam.position.z += (Math.random() - .5) * sac * .35; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      function camara(dt) {
        if (fase === 'podio') return;
        Object.assign(m, JG); let vel = 3;
        if (fase === 'intro' || fase === 'cuenta') { m.az = JG.az + Math.sin(tv * .3) * .18; m.d = JG.d * 1.1; m.el = JG.el - .1; vel = 2; }
        else if (fase === 'remate' && ganador) { const k = ss(.2, 1.2, tRem); m.x = JG.x + (ganador.x - JG.x) * k; m.z = JG.z + (ganador.z - JG.z) * k; m.y = JG.y + (1 - JG.y) * k; m.d = JG.d * (1 - .45 * k); m.el = JG.el - .22 * k; vel = 2.4; }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (m.el - co.el) * k; co.d += (m.d - co.d) * k; co.x += (m.x - co.x) * k; co.y += (m.y - co.y) * k; co.z += (m.z - co.z) * k; co.az += angdif(co.az, m.az) * k;
        pose();
      }

      /* ---------- un cuadro ---------- */
      function cuadro(dt) {
        mJugo.uniforms.t.value = tv; if ((nc++ & 1) === 0) sol.shadow.needsUpdate = true;
        if (sac > 0) sac = Math.max(0, sac - dt * 2.6);
        if ((tEnc -= dt) <= 0) { tEnc = .5; encuadra(); }
        deco.position.y = Math.sin(tv * .8) * .06;
        for (const w of ONDAS) if (w.t < 1.2) { w.t += dt; const u = w.t / 1.2; w.o.scale.setScalar((1 + u * 5) * w.s); w.m.opacity = .7 * (1 - u); if (u >= 1) w.o.visible = false; }
        tBur -= dt; if (tBur <= 0) { tBur = .12; const a = Math.random() * TAU, r = 9 + Math.random() * 16; ch.emite(Math.sin(a) * r, JY + .05, Math.cos(a) * r, { n: 1, col: ['#ffffff', '#ffe3ea'], vel: .2, arriba: 1.2, tam: .13, vida: .9, g: -.5 }); }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        camara(dt);
        ponCuadros(dt);
        // el cartel: la barra de tiempo
        if (fase === 'juego') {
          if (etapa === 'mira') pBarra(1 - te / D.mira); else if (etapa === 'busca') { pBarra(1 - te / D.busca); } else if (etapa === 'voltea') pBarra(0);
        }
        const jg = fase === 'juego' || fase === 'remate';
        for (const p of P) {
          const o = PV[p.i], sp = Math.hypot(p.vx, p.vz);
          // alto: sobre su cuadro si se cayó; si no, en el piso
          let y = 0; if (p.cayo && p.kF >= 0 && (etapa === 'cae' || etapa === 'vuelve' || etapa === 'revela')) y = tilY(p.kF);
          o.vy -= 22 * dt; o.y += o.vy * dt; if (o.y < 0) { if (o.vy < -3) o.vsq -= Math.min(6, -o.vy * .8); o.y = 0; o.vy = 0; }
          o.g.position.set(p.x, y + o.y, p.z);
          o.yaw += angdif(o.yaw, p.mira) * Math.min(1, dt * 14); o.giro.rotation.y = o.yaw;
          o.vsq += (-o.sq * 160 - o.vsq * 13) * dt; o.sq += o.vsq * dt; o.sq = clamp(o.sq, -.3, .3); o.porta.scale.set(1 - o.sq * .5, 1 + o.sq, 1 - o.sq * .5);
          o.emp = Math.max(0, o.emp - dt); o.moja = Math.max(0, o.moja - dt); o.fest = Math.max(0, o.fest - dt); o.ay = Math.max(0, o.ay - dt);
          const hundido = y < JY + .2;
          if (fase === 'remate' && p === ganador) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (fase === 'remate') { o.fig.anim(tv + p.i, false); gesto(o, 'normal'); o.yaw += angdif(o.yaw, Math.atan2(ganador.x - p.x, ganador.z - p.z)) * Math.min(1, dt * 4); }
          else if (hundido || (p.cayo && etapa === 'cae')) { o.fig.anim(tv * 1.3 + p.i, 'cae'); gesto(o, 'wow'); }
          else if (o.emp > 0) { o.fig.anim(tv, 'empuja'); gesto(o, 'enojo'); }
          else if (p.atur > 0 || o.ay > 0) { o.fig.anim(tv + p.i, 'cae'); gesto(o, 'wow'); }
          else if (o.fest > 0) { o.fig.anim(tv + p.i, 'festeja'); gesto(o, 'risa'); }
          else if (sp > 2.6) { o.fig.anim(tv, 'corre'); gesto(o, etapa === 'busca' ? 'wow' : 'feliz'); }
          else if (sp > .35) { o.fig.anim(tv, true); gesto(o, 'feliz'); }
          else { o.fig.anim(tv + p.i * 1.7, false); gesto(o, etapa === 'busca' ? 'normal' : 'feliz'); }
          if (o.moja > 0 && Math.random() < dt * 14) ch.emite(p.x + ra(-.3, .3), y + o.alto * .7, p.z + ra(-.3, .3), { n: 1, col: ['#ff7a9a', '#ffb3c6'], vel: .3, arriba: .2, tam: .08, vida: .5 });
          o.aro.visible = jg && !hundido; o.aro.position.set(p.x, y + .012, p.z); o.am.opacity = p.atur > 0 ? .45 : .9;
          if (o.fle) { o.fle.visible = jg && fase !== 'remate'; o.fle.position.set(p.x, y + o.y + o.alto + .55 + Math.sin(tv * 5 + p.i) * .08, p.z); o.fle.rotation.y = tv * 2; }
          if (conDom) { const r = MINI.aPantalla(p.x, y + o.y + o.alto + .3, p.z, cam, W, Hh); pon(p.i, r[0], r[1], (fase === 'cuenta' || (fase === 'juego' && ronda === 0 && etapa === 'mira' && te < 1.6)) && r[2]); }
        }
        if (fase === 'remate' && ganador && Math.random() < dt * 16) ch.emite(ganador.x + ra(-2, 2), 6, ganador.z + ra(-2, 2), { n: 2, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 1, arriba: 0, tam: .12, vida: 2.4, g: 4, plano: true });
        ch.tick(dt);
      }

      /* ---------- el final: el podio, sobre cuadros apilados ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); X.dom.classList.add('mf-podio');
        if (hud) hud.hidden = true; for (const im of [cuerpos, caras, revs]) im.visible = false;
        P.forEach((p, i) => { pon(i, 0, 0, false); const o = PV[i]; o.aro.visible = false; if (o.fle) o.fle.visible = false; o.g.visible = false; });
        const xs = [[-.9, .9], [0, -1.8, 1.8], [-.9, -2.7, .9, 2.7]][ord.length - 2] || [0], pila = [3, 2, 1, 0], pc = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'], tc = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + .95;
        const mP = new T.MeshLambertMaterial({ vertexColors: true }); propios.push(mP);
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], l = pila[Math.min(k, 3)]; let h = 0;
          for (let u = 0; u < l; u++) { const c = new T.Mesh(gCuerpo, mP); c.scale.set(.76, 1, .76); c.position.set(x, h + ALTO / 2, 0); c.rotation.y = (u % 2) * .12 - .06; c.castShadow = c.receiveShadow = true; pod.g.add(c); h += ALTO; }
          const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d'); c2.fillStyle = pc[Math.min(k, 3)]; c2.beginPath(); c2.arc(64, 64, 62, 0, TAU); c2.fill(); c2.fillStyle = '#ffffff'; c2.beginPath(); c2.arc(64, 64, 50, 0, TAU); c2.fill(); c2.fillStyle = tc[Math.min(k, 3)]; c2.font = '600 78px Fredoka, "Arial Rounded MT Bold", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(k + 1), 64, 70);
          const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; propios.push(tx); const mm = new T.MeshBasicMaterial({ map: tx }); propios.push(mm); const gC = new T.CircleGeometry(.3, 28); propios.push(gC);
          const pl = new T.Mesh(gC, mm); pl.position.set(x, l ? Math.max(.24, h / 2) : .24, LADO * .38 + .02); if (!l) pl.position.z += .2; pod.g.add(pl);
          o.g.visible = true; o.g.position.set(x, h, 0); o.yaw = 0; o.giro.rotation.y = 0; o.y = 0; o.vy = 0;
          pod.items.push({ o, k, ult: k === ord.length - 1 && ord.length > 2 });
        });
        { const b = new T.Mesh(gCuerpo, mP); b.scale.set(pod.ancho * 2 / LADO + .4, 1, 1.6); b.position.set(0, -ALTO / 2, 0); b.receiveShadow = true; pod.g.add(b); }
        S.gana(); co.az = 0; encPodio();
      }
      let libre = .58, tLib = 0;
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360); co.az = 0; co.z = 0;
        if (asp <= 1.25) { co.x = 0; co.el = .14; co.d = Math.max(9, (pod.ancho + .5) / (tf * asp), 2.9 / (tf * libre)); co.y = 1.9 - (1 - libre) * tf * co.d; pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.el = .12; co.d = Math.max(9, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 1.9; pose();
      }
      function cuadroPodio(dt) {
        if (Math.random() < dt * 14) ch.emite((Math.random() - .5) * 12, 7, (Math.random() - .5) * 3, { n: 2, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 3.5, g: 4, plano: true });
        for (const it of pod.items) {
          const o = it.o;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else if (it.k === 1) { o.fig.anim(tv + it.k, false); gesto(o, 'feliz'); o.arms.forEach(a => { a.rotation.x = -1.15 + .22 * Math.sin(tv * 15); }); }
          else { o.fig.anim(tv + it.k, false); gesto(o, 'normal'); }
        }
        tLib -= dt; if (tLib <= 0) { tLib = .4; const r = cam.aspect <= 1.25 && X.dom.querySelector('.mn-res'); if (r && Hh > 0) libre = clamp((r.getBoundingClientRect().top - X.dom.getBoundingClientRect().top) / Hh, .3, 1); }
        encPodio();
      }

      // Lo que pasa en cada momento de la ronda.
      return {
        cuadro, podio, az: () => co.az,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase === 'podio') encPodio(); else { Object.assign(co, JG); if (fase === 'intro' || fase === 'cuenta') { co.d *= 1.1; co.el -= .1; } pose(); } },
        muestraHud() { if (hud) { hud.hidden = false; tEnc = 0; } },
        mira() {
          ponCaras(); const cx = (NX - 1) / 2, cz = (NZ - 1) / 2;
          for (let k = 0; k < NT; k++) { const q = TV[k]; q.brilla = 0; q.mal = 0; const d = Math.hypot(k % NX - cx, Math.floor(k / NX) - cz); voltea(k, 0, .34, d * .045, .45); }
          for (let s = 0; s < 5; s++) setTimeout(() => { if (!hecho) S.pop(s); }, s * 60);
          icono([], SVG.ojo); estado('mf-mira', D.final && 'mf-final'); texto(D.final ? '¡Ronda final! Memoriza' : '¡Memoriza!', prac ? 'Práctica' : 'Ronda ' + (ronda + 1) + ' de ' + RONDAS.length + (D.val > 1 ? ' · vale ' + D.val : ''));
        },
        voltea() {
          for (let k = 0; k < NT; k++) { const ix = k % NX, iz = Math.floor(k / NX); voltea(k, PI, .3, (AZ ? (NX - 1 - ix) : iz) * .05, .35); }
          S.voltea(); icono([], SVG.gira); estado('mf-mira'); texto('¡Se voltean!', 'atento al cartel…');
        },
        busca() {
          if (D.menos) { icono(obj, null, true); estado('mf-busca', 'mf-trampa'); texto('¡Todas menos ' + FRUTAS[obj[0]].art + ' ' + nomF(obj[0]) + '!', 'párate en otra fruta'); S.trampa(); }
          else if (D.dos) { icono(obj); estado('mf-busca'); texto('¡' + cap(nomF(obj[0])) + ' o ' + nomF(obj[1]) + '!', 'cualquiera de las dos sirve'); S.pide(); }
          else { icono(obj); estado('mf-busca', D.final && 'mf-final'); texto('¡Busca ' + FRUTAS[obj[0]].art + ' ' + nomF(obj[0]) + '!', 'párate encima'); S.pide(); }
          sac = Math.max(sac, .12);
        },
        segundo(s) { if (s >= 1 && s <= 3) S.tic(s); if (s === 1 && cartel) cartel.classList.add('mf-urge'); },
        juzga(vivos) {
          S.tiempo(); pBarra(0);
          for (let k = 0; k < NT; k++) { voltea(k, 0, .26, Math.random() * .06, .2); TV[k].chap = false; }
          setTimeout(() => {
            if (hecho) return;
            for (let k = 0; k < NT; k++) { if (buena(k)) TV[k].brilla = 1; else TV[k].mal = 1; }
            for (const p of vivos) { PV[p.i].fest = 2.2; PV[p.i].vy = 4.2; flota(p, '+' + p.gana); if (fichas[p.i]) { fichas[p.i].c.classList.remove('mf-mas'); void fichas[p.i].c.offsetWidth; fichas[p.i].c.classList.add('mf-mas'); } ch.emite(p.x, .3, p.z, { n: 14, col: ['#ffd23f', '#fff6c2', '#ffffff', p.j.col], vel: 2.6, arriba: 3.6, tam: .11, vida: .7 }); }
            S.salva(vivos.some(p => p.hum)); marcador();
            const nv = vivos.length;
            if (nv === 0) texto('¡Nadie se salvó!', 'todos al jugo'); else if (nv === 1 && n >= 3) texto('¡Solo ' + vivos[0].j.n + '!', '+1 extra por ser el único'); else if (nv === n) texto('¡Todos se salvaron!', '¡qué memoria!'); else texto(nv === 1 ? '¡Se salvó uno!' : '¡Se salvaron ' + nv + '!', 'los demás, al jugo');
            estado('mf-mira');
          }, 260);
        },
        cae() {
          let hay = false;
          for (let k = 0; k < NT; k++) { const q = TV[k]; if (!buena(k)) { q.modo = 4; q.tDel = tv + .12 + Math.random() * .14; q.wt = ra(-.8, .8); q.chap = false; } }
          for (const p of P) if (p.cayo) { hay = true; const o = PV[p.i]; o.ay = .6; o.vy = 2.5; gesto(o, 'wow'); if (fichas[p.i]) { fichas[p.i].c.classList.remove('mf-moja'); void fichas[p.i].c.offsetWidth; fichas[p.i].c.classList.add('mf-moja'); } }
          S.cae(); sac = Math.max(sac, hay ? .45 : .25);
          for (const p of P) if (!p.cayo && p.kF >= 0) { const L2 = LADO / 2 - .3; p.x = clamp(p.x, TX[p.kF] - L2, TX[p.kF] + L2); p.z = clamp(p.z, TZ[p.kF] - L2, TZ[p.kF] + L2); }
        },
        vuelve(Dn, kn) {
          for (let k = 0; k < NT; k++) { const q = TV[k]; if (q.modo === 3 || q.modo === 1 || q.modo === 4) { q.modo = 2; q.tr = tv; voltea(k, PI, .5, .1, 0); } else voltea(k, PI, .32, .05 + Math.random() * .1, .3); q.brilla = 0; q.mal = 0; }
          S.sube();
          for (const p of P) if (p.cayo) { const o = PV[p.i]; o.moja = 1.8; ch.emite(p.x, JY + .1, p.z, { n: 10, col: ['#ff7a9a', '#ffb3c6', '#ffffff'], vel: 2, arriba: 4, tam: .16, vida: .7 }); }
          if (Dn) { estado(Dn.final ? 'mf-final' : ''); icono([], SVG.ojo); texto(Dn.final ? '¡Ronda final!' : prac ? 'Otra ronda' : 'Ronda ' + (kn + 1), Dn.final ? 'vale ' + Dn.val + ' puntos' : Dn.dos ? 'el cartel pedirá dos frutas' : Dn.menos ? '¡ojo: viene una trampa!' : 'vale ' + Dn.val + (Dn.val === 1 ? ' punto' : ' puntos')); pBarra(0); }
          else { estado(''); texto('¡Fin!', ''); }
        },
        empuja(p) { const o = PV[p.i]; o.emp = .26; S.empuja(p.hum); ch.emite(p.x - Math.sin(p.mira) * .3, .15, p.z - Math.cos(p.mira) * .3, { n: 4, col: ['#ffffff', '#fff0e0'], vel: 1.2, arriba: .6, tam: .1, vida: .3, g: 4 }); },
        golpe(A, B) {
          const o = PV[B.i]; o.vsq -= 4; o.vy = 2.4; S.golpe(); sac = Math.max(sac, A.hum || B.hum ? .3 : .15);
          ch.emite((A.x + B.x) / 2, 1, (A.z + B.z) / 2, { n: 10, col: ['#ffffff', '#ffd23f', A.j.col, B.j.col], vel: 3, arriba: 2, tam: .11, vida: .4 });
        },
        remate(g) {
          if (hud) { marcador(); estado('mf-final'); icono([], SVG.copa); texto('¡' + g.j.n + ' gana!', EQ ? 'gana su equipo' : g.pts + (g.pts === 1 ? ' punto' : ' puntos')); pBarra(0); }
          const kg = celda(g.x, g.z), cx = TX[kg], cz = TZ[kg];
          for (let k = 0; k < NT; k++) { TV[k].brilla = k === kg ? 1 : 0; TV[k].mal = 0; voltea(k, 0, .34, .2 + Math.hypot(TX[k] - cx, TZ[k] - cz) * .03, .45); }
          setTimeout(() => { if (hecho) return; S.gana(); if (conDom) ui.aviso(EQ ? '¡Gana el equipo de ' + P.filter(p => EQ[p.i] === EQ[g.i]).map(p => p.j.n).join(' y ') + '!' : '¡' + g.j.n + ' tiene la mejor memoria!', g.j.col, 2400); PV[g.i].vy = 5; ch.emite(g.x, 1, g.z, { n: 40, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 4, arriba: 6, tam: .13, vida: 1.6, g: 6, plano: true }); }, 450);
        },
        cierra() {
          ch.cierra(); MINI.suelta(esc); propios.forEach(x => x.dispose()); [cuerpos, caras, revs].forEach(im => im.dispose());
          if (conDom) { if (hud) hud.remove(); X.dom.querySelectorAll('.mf-flota').forEach(e => e.remove()); X.dom.classList.remove('mf-raiz', 'mf-podio'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }
    if (!pr) {
      V = vista();
      if (!demo) {
        X.ui.intro({ titulo: 'Pisa la Fruta', regla: 'El piso muestra frutas unos segundos y luego se voltean. El cartel pide una fruta: corre y párate en un cuadro que la tenga antes de que acabe el tiempo. Los demás cuadros se caen al jugo.', accion: 'empujar', pista: 'Empuja para sacar a otros de su cuadro. Quien cae vuelve en la siguiente ronda, pero no suma. ¡Ojo con las trampas del cartel!', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (rg) {
          const ley = MINI.el('div', 'mf-ley'); rg.after(ley);
          [['ojo', 'Memoriza', 'dónde está cada fruta'], ['gira', 'Se voltean', 'y el cartel pide una'], ['pie', '¡Párate encima!', 'lo demás se cae al jugo']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, RONDAS, NIV, FR, get fase() { return fase; }, get etapa() { return etapa; }, get ronda() { return ronda; }, get t() { return t; }, get te() { return te; }, get orden() { return orden; }, get hecho() { return hecho; },
        get obj() { return obj; }, get marca() { return P.map(p => p.pts); }, buena, celda, TX, TZ,
        piloto(i, si = true) { if (P[i]) P[i].hum = !si && P[i].j.humano; return P[i] && !P[i].hum; }
      }
    };
  }
})();
