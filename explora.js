'use strict';
/* Explorar la isla (opción de desarrollador): recorrer todo el mapa sin jugar.
   La cámara gira alrededor de un punto del suelo que se mueve a gusto (modo 'vuelo' de camara.js).
     ratón: arrastrar gira · clic derecho (o Mayús) y arrastrar mueve · rueda acerca · doble clic va a ese punto
     teclado: WASD o flechas mueven · Q E giran · R F suben y bajan la mirada · Z X acercan y alejan · Mayús va más rápido
     mando: palanca izquierda mueve, la derecha gira, gatillos acercan y alejan, LB RB cambian de lugar
   La lista de lugares sale de lo que apunta cada zona con ctx.lugar(clave, { x, z, d, az, el, dy, n, zona }).
   EXPLORA.abre({ alSalir }) la abre; EXPLORA.cierra() la cierra. */
const EXPLORA = (() => {
  const $ = HUD.$, T = THREE, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // nombre y zona de los lugares que no los traen puestos
  const NOM = {
    playa: ['Toda la playa', 'La Playa'], salida: ['La salida', 'La Playa'], arco: ['El Arco', 'La Playa'], faro: ['El faro', 'La Playa'],
    odisea: ['Toda la Odisea', 'Isla de la Odisea'], caballo: ['El caballo de Troya', 'Isla de la Odisea'], ciclope: ['La cueva de Polifemo', 'Isla de la Odisea'],
    pradera: ['Toda la pradera', 'La Pradera'], cascada: ['La cascada', 'La Pradera'],
    valle: ['Todo el valle', 'El Valle'], laguna: ['La laguna', 'El Valle'], plaza: ['La plaza', 'El Valle'], cristo: ['El Cristo', 'El Valle'],
    altura: ['Toda La Altura', 'La Altura'], oficinas: ['Las oficinas', 'La Altura'], teleferico: ['El teleférico', 'La Altura'], illimani: ['El nevado', 'La Altura'],
    volcan: ['Todo el volcán', 'El Volcán'], aranas: ['La quebrada de las arañas', 'El Volcán'], crater: ['El cráter', 'El Volcán'], cima: ['La cima', 'El Volcán']
  };
  const ORDEN = ['La Playa', 'Isla de la Odisea', 'La Pradera', 'El Valle', 'La Altura', 'El Volcán'];
  const TODA = { x: -2, z: -2, dy: 0, d: 290, az: .32, el: .8 };
  const CAMPOS = ['x', 'z', 'dy', 'az', 'el', 'd'];

  let abierto = false, alSalir = null, W = null, v = null, meta = null, m0 = null, mt = 0, md = 1, lista = [], idx = -1, etq = false, tour = false, tourT = 0, oculto = false;
  let libre0 = true, hud0 = true, infoT = 0, cN = 0, cT = 0, mapT = 0, enganchado = false, gpAnt = [];
  const teclas = new Set(), v3 = new T.Vector3(), ray = new T.Raycaster(), spans = [], view = $('#view');

  function ir(o, dur = 1.3) {
    m0 = Object.assign({}, v); meta = { x: o.x, z: o.z, dy: o.dy || 0, az: v.az + CAMARA.angdif(o.az == null ? v.az : o.az, v.az), el: clamp(o.el == null ? v.el : o.el, .06, 1.5), d: o.d || v.d }; mt = 0; md = dur;
  }
  function elige(i, dur) {
    idx = (i + lista.length) % lista.length; ir(lista[idx].o, dur);
    [...$('#exLug').querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === idx));
    const b = $('#exLug').querySelector('button[aria-pressed=true]'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' });
  }
  function pintaLista() {
    lista = [{ n: 'Toda la isla', zona: '', o: TODA }];
    const porZona = {}; Object.entries(W.lugares || {}).forEach(([k, o]) => { const m = NOM[k] || [], zona = o.zona || m[1] || 'Otros lugares'; (porZona[zona] = porZona[zona] || []).push({ n: o.n || m[0] || k[0].toUpperCase() + k.slice(1), zona, o }); });
    const zonas = [...ORDEN.filter(z => porZona[z]), ...Object.keys(porZona).filter(z => !ORDEN.includes(z))];
    let h = `<button type="button" class="toda" data-i="0">Toda la isla</button>`;
    zonas.forEach(z => { h += `<h4>${z}</h4>`; porZona[z].forEach(l => { h += `<button type="button" data-i="${lista.length}">${l.n}</button>`; lista.push(l); }); });
    $('#exLug').innerHTML = h;
  }
  // punto del suelo (o del mar) que queda bajo un punto de la pantalla
  function suelo(cx, cy) {
    const r = view.getBoundingClientRect(); ray.setFromCamera({ x: (cx - r.left) / r.width * 2 - 1, y: -((cy - r.top) / r.height) * 2 + 1 }, JG.cam);
    const o = ray.ray.origin, d = ray.ray.direction; let t = 0;
    for (let i = 0; i < 500 && t < 1200; i++) {
      const x = o.x + d.x * t, z = o.z + d.z * t, falta = o.y + d.y * t - Math.max(0, W.alto(x, z));
      if (falta <= .05) return [x, z]; t += Math.max(.3, falta * .5);
    }
    return null;
  }
  const mando = () => { const l = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of l) if (g && g.connected) return g; return null; };
  const eje = a => Math.abs(a || 0) < .18 ? 0 : a;
  const tiene = (...c) => c.some(k => teclas.has(k));

  function cuadro(t, dt) {
    if (!abierto) return;
    if (meta) { mt = Math.min(1, mt + dt / md); const k = mt * mt * (3 - 2 * mt); for (const c of CAMPOS) v[c] = m0[c] + (meta[c] - m0[c]) * k; if (mt >= 1) meta = null; }
    let mx = 0, mz = 0, gi = 0, inc = 0, zo = 0, rap = tiene('ShiftLeft', 'ShiftRight') ? 2.6 : 1;
    if (tiene('KeyW', 'ArrowUp')) mz += 1; if (tiene('KeyS', 'ArrowDown')) mz -= 1; if (tiene('KeyD', 'ArrowRight')) mx += 1; if (tiene('KeyA', 'ArrowLeft')) mx -= 1;
    if (tiene('KeyQ')) gi -= 1; if (tiene('KeyE')) gi += 1; if (tiene('KeyR')) inc += 1; if (tiene('KeyF')) inc -= 1;
    if (tiene('KeyZ', 'Equal', 'NumpadAdd')) zo -= 1; if (tiene('KeyX', 'Minus', 'NumpadSubtract')) zo += 1;
    const g = mando();
    if (g) {
      mx += eje(g.axes[0]); mz -= eje(g.axes[1]); gi += eje(g.axes[2]); inc -= eje(g.axes[3]);
      const b = i => g.buttons[i] ? g.buttons[i].value || +g.buttons[i].pressed : 0, pulso = i => { const p = b(i) > .5, a = gpAnt[i]; gpAnt[i] = p; return p && !a; };
      zo += b(6) - b(7); if (b(10) > .5) rap = 2.6;
      if (pulso(5) || pulso(0)) elige(idx + 1); if (pulso(4)) elige(idx - 1); if (pulso(3)) casillas(); if (pulso(2)) ocultar(); if (pulso(1)) { cierra(); return; }
    }
    if (mx || mz || gi || inc || zo) {
      meta = null; if (tour) recorrido(false);
      const vel = Math.max(7, v.d * .85) * rap * dt, fx = -Math.sin(v.az), fz = -Math.cos(v.az);
      v.x += (fx * mz - fz * mx) * vel; v.z += (fz * mz + fx * mx) * vel;
      v.az += gi * 1.5 * dt; v.el = clamp(v.el + inc * dt, .06, 1.5); v.d = clamp(v.d * Math.exp(zo * 1.5 * dt), 4, 340);
    }
    if (tour) { tourT -= dt; if (!meta) v.az += dt * .06; if (tourT <= 0) { elige(idx + 1, 2.2); tourT = 8; } }
    // datos: cuadros por segundo, calidad y dónde está el punto
    cN++; cT += dt; infoT -= dt;
    if (infoT <= 0) { infoT = .5; $('#exInfo').textContent = `${Math.round(cN / Math.max(.001, cT))} cuadros/s · calidad ${JG.nivelNombre ? JG.nivelNombre() : JG.nivel} · x ${Math.round(v.x)}, z ${Math.round(v.z)}`; cN = cT = 0; }
    if (t - mapT > .12) { mapT = t; HUD.mapaPinta([{ x: v.x, z: v.z, col: '#3d2f28', letra: '', act: true }]); }
    etiquetas();
  }
  // rótulos de las casillas que se ven: número, tipo y, si tiene, su trampa o premio
  function etiquetas() {
    const caja = $('#exEt'); if (!etq || oculto) { if (!caja.hidden) caja.hidden = true; return; } caja.hidden = false;
    const cam = JG.cam, N = W.nodos, lim = v.d * 1.5 + 30, w = JG.S.ancho, h = JG.S.alto; let k = 0;
    for (let i = 0; i < N.length && k < 90; i++) {
      const n = N[i]; if (cam.position.distanceTo(v3.set(n.x, n.y + 1.1, n.z)) > lim) continue;
      v3.project(cam); if (v3.z > 1 || Math.abs(v3.x) > 1.02 || Math.abs(v3.y) > 1.02) continue;
      let s = spans[k]; if (!s) { s = spans[k] = document.createElement('span'); caja.appendChild(s); } k++;
      if (s.dataset.n !== String(n.id)) { s.dataset.n = n.id; const tp = TABLERO.TIPOS[n.tipo] || {}; s.textContent = n.id + ' · ' + (n.sub ? TABLERO.SUBS[n.sub] || n.sub : tp.n || n.tipo) + (n.pide ? ' ' + n.pide + '★' : ''); s.style.setProperty('--c', tp.c || '#fff'); s.classList.toggle('osc', n.tipo === 'trampa' || n.tipo === 'robo'); }
      s.style.transform = `translate(${((v3.x * .5 + .5) * w).toFixed(1)}px,${((-v3.y * .5 + .5) * h).toFixed(1)}px) translate(-50%,-100%)`; if (s.hidden) s.hidden = false;
    }
    for (; k < spans.length; k++) if (!spans[k].hidden) spans[k].hidden = true;
  }
  function casillas(x) { etq = x == null ? !etq : x; $('#exEtq').setAttribute('aria-pressed', etq); }
  function recorrido(x) { tour = x == null ? !tour : x; tourT = 0; $('#exTour').setAttribute('aria-pressed', tour); }
  function ocultar(x) { oculto = x == null ? !oculto : x; $('#explora').classList.toggle('limpio', oculto); $('#hud').classList.toggle('fuera', oculto); }

  function engancha() {
    if (enganchado) return; enganchado = true; JG.cadaCuadro(cuadro);
    addEventListener('keydown', e => {
      if (!abierto) return; e.stopImmediatePropagation();
      if (e.code === 'Escape') { e.preventDefault(); cierra(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return; teclas.add(e.code); if (e.repeat) return;
      if (e.code === 'KeyC') casillas(); else if (e.code === 'KeyP') recorrido(); else if (e.code === 'KeyH') ocultar();
      else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'PageDown') { e.preventDefault(); elige(idx + 1); } else if (e.code === 'Backspace' || e.code === 'PageUp') { e.preventDefault(); elige(idx - 1); }
      else if (e.code === 'Digit0' || e.code === 'KeyT') elige(0);
      if (/^(Arrow|Space|Page)/.test(e.code)) e.preventDefault();
    }, true);
    addEventListener('keyup', e => { teclas.delete(e.code); }, true);
    addEventListener('blur', () => teclas.clear());
    view.addEventListener('dblclick', e => { if (!abierto) return; const p = suelo(e.clientX, e.clientY); if (p) { if (tour) recorrido(false); ir({ x: p[0], z: p[1], d: Math.max(9, v.d * .55) }, .8); } });
    view.addEventListener('pointerdown', () => { if (abierto) { meta = null; if (tour) recorrido(false); } });
    // en el celular, tocar dos veces seguidas en el mismo sitio lleva la vista ahí (como el doble clic)
    let toque = null;
    view.addEventListener('pointerup', e => {
      if (!abierto || e.pointerType !== 'touch') return; const t = performance.now();
      if (toque && t - toque.t < 320 && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 28) { toque = null; const p = suelo(e.clientX, e.clientY); if (p) { if (tour) recorrido(false); ir({ x: p[0], z: p[1], d: Math.max(9, v.d * .55) }, .8); } }
      else toque = { t, x: e.clientX, y: e.clientY };
    });
    $('#explora .ex-mini').addEventListener('click', () => ocultar(false));   // en el celular no hay tecla H: se toca el aviso
    view.addEventListener('wheel', () => { if (abierto) meta = null; }, { passive: true });
    $('#mapa').addEventListener('click', e => {
      if (!abierto) return; e.stopImmediatePropagation(); const r = e.currentTarget.getBoundingClientRect(), p = HUD.mapaMundo((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      if (tour) recorrido(false); ir({ x: p[0], z: p[1], d: Math.min(v.d, 70) }, .9);
    }, true);
    $('#exLug').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (tour) recorrido(false); elige(+b.dataset.i); HUD.E.son('tic'); });
    $('#exEtq').onclick = () => casillas(); $('#exTour').onclick = () => recorrido(); $('#exOc').onclick = () => ocultar(); $('#exSalir').onclick = () => cierra();
    $('#exCal').onclick = () => { const o = JG.calidades, i = o.indexOf(JG.modoCalidad); JG.calidad(o[(i + 1) % o.length]); pintaCal(); if (JG.alCambiarCalidad) JG.alCambiarCalidad(JG.modoCalidad); };
  }
  const pintaCal = () => { $('#exCal').textContent = 'Calidad: ' + (JG.nombreCalidad ? JG.nombreCalidad(JG.modoCalidad) : JG.modoCalidad); };

  function abre(o = {}) {
    if (abierto) return; W = JG.W; v = JG.CAM.G.v; alSalir = o.alSalir || null; engancha(); pintaLista(); pintaCal();
    abierto = true; libre0 = JG.CAM.G.libre; JG.CAM.G.libre = true; hud0 = $('#hud').hidden; $('#hud').hidden = false; $('#hud').classList.add('solo-mapa');
    const c = JG.cam.position; Object.assign(v, { x: JG.CAM.L.x, z: JG.CAM.L.z, dy: 0, d: clamp(c.distanceTo(JG.CAM.L), 8, 300), az: Math.atan2(c.x - JG.CAM.L.x, c.z - JG.CAM.L.z), el: .35 });
    JG.explora(true); casillas(false); recorrido(false); ocultar(false); $('#explora').hidden = false; elige(0, 1.8);
  }
  function cierra() {
    if (!abierto) return; abierto = false; teclas.clear(); meta = null; ocultar(false); $('#explora').hidden = true; $('#exEt').hidden = true;
    $('#hud').classList.remove('solo-mapa'); $('#hud').hidden = hud0; JG.CAM.G.libre = libre0; JG.explora(false); HUD.mapaPinta([]);
    const f = alSalir; alSalir = null; if (f) f();
  }
  return { abre, cierra, ir, get abierto() { return abierto; } };
})();
