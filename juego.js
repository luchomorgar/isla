'use strict';
/* El juego: escena, cámara, turnos, reglas y pantallas.
   Esta primera etapa trae la isla, el dado y las casillas. Los minijuegos, los objetos y la tienda llegan después. */
(() => {
  const T = THREE, PI = Math.PI, $ = s => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), azar = n => Math.floor(Math.random() * n), elige = a => a[azar(a.length)];
  const QUIEN = ['lucho', 'yorka', 'toro', 'oso'], DEF = FIG.DEF, ZONAS = MUNDO.ZONAS;
  const LARGO = {
    corta: { n: 'Corta', rondas: 18, estrella: 10 },
    media: { n: 'Media', rondas: 24, estrella: 20 },
    larga: { n: 'Larga', rondas: 30, estrella: 32 }
  };
  const CLAVE = 'isla.partida.v1', CONF = 'isla.conf.v1', PY = .155;   // PY: qué tan alto queda el muñeco sobre la casilla
  const leer = k => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const conf = Object.assign({ e: { lucho: 'persona', yorka: 'persona', toro: 'maquina', oso: 'maquina' }, largo: 'corta', mudo: false }, leer(CONF));

  /* ---------- escena ---------- */
  const view = $('#view'), renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  let pr = Math.min(devicePixelRatio || 1, 2), ancho = 1, altoP = 1;
  renderer.setPixelRatio(pr); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; view.appendChild(renderer.domElement);
  const BG = '#f7e7dc', scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 1, 700);
  scene.background = new T.Color(BG); scene.environment = KIT.envTex(renderer); scene.fog = new T.Fog(BG, 120, 300);
  const sun = new T.DirectionalLight('#ffffff', 2.0), hemi = new T.HemisphereLight('#ffffff', '#f0d8c8', .7), SD = new T.Vector3(8, 14, 9).normalize(); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04;
  const KW = KIT.make(MUNDO.estilo(16)), KF = KIT.make(MUNDO.estilo(26));
  let W = null, N = null, dado = null, cubo = null;
  const figs = {}, RET = {};

  /* ---------- cámara ---------- */
  const C = { az: .3, el: .62, d: 70, x: 0, y: 2.2, z: -3 }, G = { az: .3, el: .62, zoom: 1, modo: 'isla', foco: null, gira: true };
  let sh = 0;
  function meta() {
    const tv = Math.tan(16 * PI / 180), th = tv * ancho / altoP;
    if (G.modo === 'isla' || !G.foco) return { d: Math.max(25 / th, 19.5 / tv) * clamp(G.zoom, .45, 1.3), x: 0, y: 2.2, z: -3 };
    const f = G.foco, d = Math.max(19, 7.5 / th) * G.zoom, s = (G.lado || 0) * d * th;   // lado: corre la vista para dejar libre un costado
    return { d, x: f.position.x + Math.cos(C.az) * s, y: (f.base ?? f.position.y) + 1.0, z: f.position.z - Math.sin(C.az) * s };
  }
  function camara(dt, ya) {
    const k = ya ? 1 : 1 - Math.exp(-dt * 4), k2 = ya ? 1 : Math.min(1, k * 2.5), m = meta();
    if (G.gira) G.az += dt * .05;
    C.az += (G.az - C.az) * k2; C.el += (G.el - C.el) * k2; C.d += (m.d - C.d) * k; C.x += (m.x - C.x) * k; C.y += (m.y - C.y) * k; C.z += (m.z - C.z) * k;
    const ce = Math.cos(C.el); cam.position.set(C.x + Math.sin(C.az) * ce * C.d, C.y + Math.sin(C.el) * C.d, C.z + Math.cos(C.az) * ce * C.d); cam.lookAt(C.x, C.y, C.z);
    scene.fog.near = C.d + 70; scene.fog.far = C.d + 240;
    const h = clamp(C.d * .9, 18, 36);   // la sombra sigue a la cámara
    if (Math.abs(h - sh) > sh * .06) { sh = h; Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 1, far: 220 }); sun.shadow.camera.updateProjectionMatrix(); }
    const sx = Math.round(C.x), sz = Math.round(C.z); sun.target.position.set(sx, 0, sz); sun.position.set(sx + SD.x * 100, SD.y * 100, sz + SD.z * 100);
  }
  function medida() { ancho = view.clientWidth || 1; altoP = view.clientHeight || 1; renderer.setSize(ancho, altoP, false); cam.aspect = ancho / altoP; cam.updateProjectionMatrix(); }
  new ResizeObserver(medida).observe(view);

  // girar con un dedo, acercar con dos (o con la rueda)
  const pts = new Map(); let pinch = 0;
  view.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); try { view.setPointerCapture(e.pointerId); } catch (er) { } G.gira = false; });
  view.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 1) { G.az -= (e.clientX - p[0]) * .006; G.el = clamp(G.el + (e.clientY - p[1]) * .004, .25, 1.25); }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) G.zoom = clamp(G.zoom * pinch / d, .45, 2.2); pinch = d; }
  });
  const suelta = e => { pts.delete(e.pointerId); pinch = 0; };
  view.addEventListener('pointerup', suelta); view.addEventListener('pointercancel', suelta);
  view.addEventListener('wheel', e => { e.preventDefault(); G.zoom = clamp(G.zoom * Math.exp(e.deltaY * .001), .45, 2.2); }, { passive: false });

  /* ---------- animaciones con promesas ---------- */
  let turbo = false, vel = 1, tiempo = 0, prev = performance.now();   // vel: acelerador para pruebas
  const tweens = [];
  const tw = (dur, fn) => new Promise(res => { if (turbo) { fn(1, 0); return res(); } tweens.push({ t: 0, dur, fn, res }); });
  const espera = ms => turbo ? Promise.resolve() : new Promise(r => setTimeout(r, ms / vel));
  const angdif = (a, b) => { let d = (a - b) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; };

  /* ---------- sonido ---------- */
  let ac = null;
  function snd(k) {
    if (conf.mudo || turbo) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return; }
    const t = ac.currentTime, nota = (f, t0, d, tipo = 'sine', v = .12, f2) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t + t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + t0 + d);
      g.gain.setValueAtTime(.0001, t + t0); g.gain.linearRampToValueAtTime(v, t + t0 + .012); g.gain.exponentialRampToValueAtTime(.0001, t + t0 + d); o.connect(g); g.connect(ac.destination); o.start(t + t0); o.stop(t + t0 + d + .03);
    };
    const S = {
      paso: () => nota(520, 0, .09, 'triangle', .1, 720), toc: () => nota(660, 0, .08, 'sine', .1),
      dado: () => { for (let i = 0; i < 7; i++) nota(300 + Math.random() * 500, i * .1, .05, 'square', .035); },
      moneda: () => { nota(988, 0, .08, 'square', .05); nota(1319, .07, .22, 'square', .05); },
      malo: () => nota(240, 0, .38, 'sawtooth', .06, 110),
      estrella: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * .09, .28, 'triangle', .12)),
      puerta: () => [392, 523, 659, 784].forEach((f, i) => nota(f, i * .07, .45, 'triangle', .1)),
      carta: () => { nota(440, 0, .1, 'triangle', .09); nota(660, .09, .16, 'triangle', .09); },
      viaje: () => nota(300, 0, .8, 'sine', .08, 900),
      gana: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => nota(f, i * .15, .32, 'triangle', .13))
    };
    if (S[k]) S[k]();
  }

  /* ---------- dado ---------- */
  const CARA = { 5: [0, 0, 0], 1: [PI, 0, 0], 3: [-PI / 2, 0, 0], 6: [PI / 2, 0, 0], 2: [0, 0, PI / 2], 4: [0, 0, -PI / 2] };
  function hazDado() {
    const g = new T.Group(), c = cubo = new T.Group(), s = .74, h = s / 2 + .002, d = .19; g.add(c);
    c.add(KF.box(s, s, s, '#fffdf6', { r: .24 }));
    const pip = (x, y, z, ax) => { const p = KF.E(.07, .07, .07, '#2b2530', { raw: true }); p.scale.setComponent(ax, .3); p.position.set(x, y, z); c.add(p); };
    [[0, 0], [d, d], [-d, -d], [d, -d], [-d, d]].forEach(([a, b]) => pip(a, h, b, 1)); pip(0, -h, 0, 1);
    [[0, 0], [d, d], [-d, -d]].forEach(([a, b]) => pip(a, b, h, 2));
    [[d, d], [-d, -d]].forEach(([a, b]) => pip(h, a, b, 0));
    [[d, d], [-d, -d], [d, -d], [-d, d]].forEach(([a, b]) => pip(-h, a, b, 0));
    [[d, d], [d, 0], [d, -d], [-d, d], [-d, 0], [-d, -d]].forEach(([a, b]) => pip(a, b, -h, 2));
    g.visible = false; return g;
  }
  async function animaDado(f, n) {
    if (turbo) return;
    snd('dado'); dado.visible = true; cubo.quaternion.random();
    const y0 = f.position.y + 2.55, eje = new T.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), qT = new T.Quaternion().setFromEuler(new T.Euler(...CARA[n]));
    const pon = (dy, s) => { dado.position.set(f.position.x, y0 + dy, f.position.z); dado.rotation.set(.62, C.az, 0, 'YXZ'); dado.scale.setScalar(s); };
    await tw(.8, (k, dt) => { cubo.rotateOnAxis(eje, dt * 17 * (1.25 - k)); pon(Math.sin(k * PI) * .9, .5 + .5 * Math.min(1, k * 4)); });
    const q0 = cubo.quaternion.clone(); await tw(.2, k => { cubo.quaternion.slerpQuaternions(q0, qT, k * (2 - k)); pon(0, 1); });
    numero(n); snd('toc'); await tw(.3, k => pon(0, 1 + .28 * Math.sin(k * PI)));
    await espera(420); dado.visible = false;
  }

  /* ---------- avisos en pantalla ---------- */
  const flotas = [], v3 = new T.Vector3();
  const pantalla = (o, dy) => { v3.copy(o.position); v3.y += dy; v3.project(cam); return [(v3.x * .5 + .5) * ancho, (-v3.y * .5 + .5) * altoP]; };
  function flota(f, txt, cls) { if (turbo) return; const el = document.createElement('span'); el.textContent = txt; el.className = cls || ''; $('#flota').appendChild(el); flotas.push({ el, f, t: 0 }); }
  function numero(n) { const el = $('#numero'); el.hidden = true; el.textContent = n; void el.offsetWidth; el.hidden = false; clearTimeout(numero.t); numero.t = setTimeout(() => { el.hidden = true; }, 900); }
  function pasos(k) { const el = $('#pasos'); el.hidden = !(k > 0) || turbo; el.textContent = k; }
  let avT = 0;
  function aviso(txt, ms = 1300) {
    if (turbo) return Promise.resolve();
    const el = $('#aviso'); el.hidden = true; el.textContent = txt; void el.offsetWidth; el.hidden = false; clearTimeout(avT); avT = setTimeout(() => { el.hidden = true; }, ms + 500);
    return espera(ms);
  }
  const hayPersonas = () => J && J.jug.some(p => p.tipo === 'persona');
  // Carta con botones. Si es turno de la máquina (o no hay personas), se cierra sola.
  function carta(o) {
    if (turbo) return Promise.resolve(o.auto || 0);
    return new Promise(res => {
      const sola = o.p ? o.p.tipo === 'maquina' : !hayPersonas(), el = $('#carta'), bot = $('#cBot'); let t = 0;
      $('#cImg').src = o.who ? RET[o.who] : MUNDO.icono(o.tipo || 'sorpresa', o.pide).toDataURL(); $('#cTit').textContent = o.titulo; $('#cTxt').textContent = o.texto; bot.innerHTML = '';
      const fin = i => { clearTimeout(t); el.hidden = true; el.onclick = null; res(i); };
      el.classList.toggle('sola', sola);
      if (sola) { t = setTimeout(() => fin(o.auto || 0), (o.ms || 2100) / vel); el.querySelector('.caja').onclick = () => fin(o.auto || 0); }
      else { el.querySelector('.caja').onclick = null; (o.bot || ['Seguir']).forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (i ? '' : ' pri'); b.textContent = s; b.onclick = () => fin(i); bot.appendChild(b); }); }
      el.hidden = false; snd('carta');
    });
  }
  let sueltaBoton = null;
  function boton() {
    if (turbo) return Promise.resolve();
    return new Promise(res => { const b = $('#bDado'); b.hidden = false; sueltaBoton = () => { sueltaBoton = null; b.hidden = true; res(); }; });
  }
  $('#bDado').onclick = () => { if (sueltaBoton) sueltaBoton(); };
  addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && sueltaBoton && $('#carta').hidden && $('#menu').hidden) { e.preventDefault(); sueltaBoton(); } });

  /* ---------- partida ---------- */
  let J = null, L = LARGO.corta, truco = [];
  const nuevaJ = (largo, lista) => ({ largo, ronda: 1, turno: 0, fin: null, jug: lista.map(([who, tipo]) => ({ who, tipo, n: DEF[who].name, monedas: 5, estrellas: 0, nodo: W.inicio, pierde: 0 })) });
  function guardar() {
    if (turbo || !J || J.fin) return;
    escribir(CLAVE, { v: 1, largo: J.largo, ronda: J.ronda, turno: J.turno, jug: J.jug.map(p => ({ who: p.who, tipo: p.tipo, monedas: p.monedas, estrellas: p.estrellas, nodo: p.nodo, pierde: p.pierde || 0 })) });
  }
  function pinta(cambio) {
    if (turbo || !J) return;
    $('#ronda').textContent = `Ronda ${J.ronda} de ${L.rondas}`;
    $('#jug').innerHTML = J.jug.map((p, i) => `<div class="pj${i === J.turno ? ' act' : ''}${p.pierde ? ' zz' : ''}${p === cambio ? ' pum' : ''}" style="--c:${DEF[p.who].col}"><img src="${RET[p.who]}" alt=""><div><b>${p.n}</b><span class="es">${'<u>★</u>'.repeat(p.estrellas)}${'★'.repeat(3 - p.estrellas)}</span></div><div class="mo">${p.monedas}</div></div>`).join('');
  }
  const cara = (p, g, ms = 1400) => { if (turbo) return; const f = figs[p.who]; f.gesto(g); clearTimeout(f.gt); f.gt = setTimeout(() => f.gesto('feliz'), ms); };
  function paga(p, n, callado) {
    const antes = p.monedas; p.monedas = Math.max(0, p.monedas + n); const d = p.monedas - antes;
    if (d) { flota(figs[p.who], (d > 0 ? '+' : '−') + Math.abs(d), d > 0 ? 'mas' : 'menos'); if (!callado) snd(d > 0 ? 'moneda' : 'malo'); cara(p, d > 0 ? 'feliz' : 'triste'); }
    pinta(p); return d;
  }
  const todos = n => J.jug.forEach((p, i) => paga(p, n, i > 0));
  const ultimo = () => [...J.jug].sort((a, b) => N[a.nodo].rango - N[b.nodo].rango || a.estrellas - b.estrellas || a.monedas - b.monedas)[0];

  /* mover muñecos */
  const HUECOS = [[[0, 0]], [[-.3, 0], [.3, 0]], [[-.32, .2], [.32, .2], [0, -.3]], [[-.32, .28], [.32, .28], [-.32, -.28], [.32, -.28]]];
  function salto(f, x, y, z, dur, h) {
    const x0 = f.position.x, y0 = f.position.y, z0 = f.position.z; if (Math.hypot(x - x0, z - z0) > .05) f.mira = Math.atan2(x - x0, z - z0); f.anda = true;
    return tw(dur, k => { const s = Math.sin(k * PI); f.position.set(x0 + (x - x0) * k, y0 + (y - y0) * k + s * h, z0 + (z - z0) * k); f.fig.scale.set(1 - s * .06, 1 + s * .12, 1 - s * .06); if (k >= 1) f.anda = false; });
  }
  function acomoda(id, salvo) {
    const n = N[id], ps = J.jug.filter(p => p.nodo === id && p !== salvo);
    ps.forEach((p, i) => {
      const f = figs[p.who], h = HUECOS[ps.length - 1][i], x = n.x + h[0] * n.r, z = n.z + h[1] * n.r, x0 = f.position.x, z0 = f.position.z;
      if (Math.hypot(x0 - x, z0 - z) > .02) tw(.18, k => { f.position.x = x0 + (x - x0) * k; f.position.z = z0 + (z - z0) * k; f.position.y = n.y + PY; });
    });
  }
  async function paso(p, to) {
    const a = N[p.nodo], b = N[to], f = figs[p.who], v = W.via[a.id + '>' + b.id], d = Math.hypot(b.x - a.x, b.z - a.z);
    f.base = b.y;
    if (v) { await salto(f, v[0], v[1] + .1, v[2], .25, .45); snd('paso'); }
    await salto(f, b.x, b.y + PY, b.z, v ? .25 : .19 + d * .045, .5); snd('paso');
    p.nodo = to;
  }
  async function viaje(p, to, h = 3.4, dur = .95) {
    const a = p.nodo, b = N[to], f = figs[p.who]; f.base = b.y; snd('viaje'); acomoda(a, p);
    await salto(f, b.x, b.y + PY, b.z, dur, h); p.nodo = to; f.mira = null; acomoda(to);
  }
  // cuántas casillas hay de a hasta b, sin cruzar puertas
  function dist(a, b) {
    const q = [[a, 0]], vis = new Set([a]);
    while (q.length) { const [id, d] = q.shift(); if (id === b) return d; for (const nx of N[id].next) if (!vis.has(nx) && N[nx].tipo !== 'puerta') { vis.add(nx); q.push([nx, d + 1]); } }
    return 1e9;
  }
  // ¿le conviene a la máquina brincar a `dest`? (le acerca a la estrella que le falta, o a la puerta)
  function conviene(p, dest) {
    const z = N[p.nodo].zona, g = N[W.puertas[z]]; if (!g) return false;
    const falta = p.estrellas < g.pide, obj = falta ? N.find(n => n.zona === z && n.tipo === 'estrella') : N.find(n => n.next.includes(g.id));
    return obj && dist(dest, obj.id) < dist(p.nodo, obj.id);
  }

  /* lo que pasa en las casillas */
  async function ofreceEstrella(p) {
    const c = L.estrella, f = figs[p.who];
    if (p.estrellas >= 3) return;
    if (p.monedas < c) { if (p.tipo === 'persona') await aviso(`La estrella cuesta ${c} monedas. A ${p.n} le faltan ${c - p.monedas}.`, 1500); return; }
    if (p.tipo === 'persona' && await carta({ p, tipo: 'estrella', titulo: 'Poste de estrella', texto: `¿Compras una estrella por ${c} monedas? Tienes ${p.monedas}.`, bot: ['Comprar', 'No, gracias'] })) return;
    paga(p, -c, true); p.estrellas++; snd('estrella'); cara(p, 'wow', 1600); flota(f, '★', 'mas'); pinta(p);
    await aviso(`${p.n} compró su estrella número ${p.estrellas}.`, 1500);
  }
  async function ofreceViaje(p, tele) {
    const n = N[p.nodo], cuesta = tele ? 3 : 0;
    if (n.otro == null || p.monedas < cuesta) { if (tele && p.tipo === 'persona') await aviso('El teleférico cuesta 3 monedas y no te alcanza.', 1400); return false; }
    let si;
    if (p.tipo === 'maquina') si = conviene(p, n.otro) && (!tele || p.monedas >= 3 + (p.estrellas < 3 ? L.estrella : 0));
    else si = !(await carta(tele ? { p, tipo: 'teleferico', titulo: 'Estación del teleférico', texto: 'Por 3 monedas cruzas la ciudad por el aire hasta la otra estación. ¿Te subes?', bot: ['Subir', 'No'] }
      : { p, tipo: 'trufi', titulo: 'Parada de trufi', texto: 'El trufi te lleva gratis a la otra parada del valle. ¿Te subes?', bot: ['Subir', 'No'] }));
    if (!si) return false;
    if (cuesta) paga(p, -cuesta, true);
    aviso(tele ? `${p.n} cruza en teleférico.` : `${p.n} se sube al trufi.`, 1200);
    await viaje(p, n.otro, tele ? 3.2 : 2.2, tele ? 1.2 : 1.0); return true;
  }
  async function atras(p, k) {
    acomoda(p.nodo, p);
    for (let i = 0; i < k; i++) { const pv = N[p.nodo].prev; if (pv < 0) break; const b = N[pv], f = figs[p.who]; f.base = b.y; await salto(f, b.x, b.y + PY, b.z, .26, .45); snd('paso'); p.nodo = pv; }
    figs[p.who].mira = null; acomoda(p.nodo);
  }
  const CARTAS = [
    { t: '¡Cayó la quincena!', x: 'Depósito recibido. Ganas 8 monedas.', f: p => paga(p, 8) },
    { t: 'Videollamada sorpresa', x: 'Te metieron a una reunión de último momento. Pierdes tu siguiente turno.', f: p => { p.pierde = 1; cara(p, 'triste'); snd('malo'); pinta(); } },
    { t: 'Mercado alcista', x: 'Hoy todo sube. Todos ganan 3 monedas.', f: () => todos(3) },
    { t: 'Mercado bajista', x: 'Hoy todo baja. Todos pierden 3 monedas.', f: () => todos(-3) },
    { t: 'Auditoría', x: 'Encontraron algo raro en tus gastos. Pierdes 5 monedas.', f: p => paga(p, -5) },
    { t: 'Bono de productividad', x: 'Alguien sí trabajó este mes. Ganas 5 monedas.', f: p => paga(p, 5) },
    { t: 'Racha ganadora', x: 'Estás en racha. Tiras el dado otra vez.', f: p => { p.otra = 1; cara(p, 'wow'); } },
    { t: 'Se cayó el sistema', x: 'Hay que repetir el trámite. Retrocedes 3 casillas.', f: p => atras(p, 3) },
    { t: 'Dividendos', x: 'Tus estrellas pagan: 2 monedas por cada estrella que tengas.', f: p => { if (p.estrellas) paga(p, 2 * p.estrellas); else aviso(`${p.n} no tiene estrellas. No hay dividendos.`, 1300); } },
    { t: 'Aguinaldo adelantado', x: 'Quien va más atrás recibe 6 monedas.', f: () => paga(ultimo(), 6) }
  ];
  async function robar(p) {
    const riv = J.jug.filter(q => q !== p && q.monedas > 0).sort((a, b) => b.monedas - a.monedas);
    if (!riv.length) return aviso('Nadie tiene monedas. No hay nada que robar.', 1400);
    let v = riv[0];
    if (p.tipo === 'persona' && riv.length > 1) v = riv[await carta({ p, tipo: 'robo', titulo: 'Casilla de robo', texto: '¿A quién le quitas 4 monedas?', bot: riv.map(q => `${q.n} (${q.monedas})`) })];
    const n = Math.min(4, v.monedas); paga(v, -n, true); paga(p, n); cara(v, 'triste');
    await aviso(elige([`${p.n} le quita ${n} monedas a ${v.n}.`, `${p.n} le quita ${n} monedas a ${v.n}. Sin rencores.`, `${v.n} pierde ${n} monedas. Se las llevó ${p.n}.`]), 1500);
  }
  async function caer(p) {
    const n = N[p.nodo], t = n.tipo;
    if (t === 'azul') { paga(p, 3); await espera(650); }
    else if (t === 'roja') { paga(p, -3); await espera(650); }
    else if (t === 'sorpresa') { const c = elige(CARTAS); await carta({ p, tipo: 'sorpresa', titulo: c.t, texto: c.x, bot: ['Seguir'] }); await c.f(p); await espera(700); }
    else if (t === 'robo') await robar(p);
    else if (t === 'trufi') await ofreceViaje(p, false);
    else if (t === 'teleferico') await ofreceViaje(p, true);
    else if (t === 'lava') { cara(p, 'triste', 2200); snd('malo'); await aviso(`¡Lava! ${p.n} se quema y regresa a la entrada del volcán.`, 1500); await viaje(p, W.g3, 2.6, .9); }
  }
  async function avanzar(p, n) {
    let k = n; const f = figs[p.who]; pasos(k); acomoda(p.nodo, p);
    while (k > 0) {
      const a = N[p.nodo], gid = a.next.find(id => N[id].tipo === 'puerta'); let to = a.next[0];
      if (gid != null) {
        const g = N[gid];
        if (p.estrellas >= g.pide) { if (p.tipo === 'maquina' || !(await carta({ p, tipo: 'puerta', pide: g.pide, titulo: `Puerta a ${ZONAS[g.zona]}`, texto: `Ya tienes ${g.pide === 1 ? 'la estrella' : 'las ' + g.pide + ' estrellas'} que pide. ¿Subes?`, bot: ['Subir', 'Quedarme aquí'] }))) to = gid; }
        else aviso(`La puerta a ${ZONAS[g.zona]} pide ${g.pide} ★. ${p.n} tiene ${p.estrellas}.`, 1100);
      }
      await paso(p, to); k--; pasos(k);
      const b = N[to];
      if (b.tipo === 'cima') { J.fin = 'cima'; p.gano = 1; break; }
      if (b.tipo === 'puerta') { snd('puerta'); cara(p, 'wow'); aviso(`¡${p.n} sube a ${ZONAS[b.zona]}!`, 1300); }
      if (b.tipo === 'estrella') await ofreceEstrella(p);
      if (b.tipo === 'teleferico' && k > 0 && await ofreceViaje(p, true)) { k = 0; p.viajo = 1; }
    }
    pasos(0); f.mira = null; acomoda(p.nodo);
  }
  async function tirar(p) {
    if (p.tipo === 'persona') await boton(); else await espera(600);
    const n = truco.length ? truco.shift() : 1 + azar(6); await animaDado(figs[p.who], n); return n;
  }
  async function turno(p) {
    const f = figs[p.who]; G.foco = f; f.base = N[p.nodo].y; pinta(); QUIEN.forEach(q => { figs[q].flecha.visible = q === p.who && !turbo; });
    if (p.pierde) { p.pierde = 0; cara(p, 'triste', 2200); await carta({ p, tipo: 'sorpresa', titulo: 'Sigue en la videollamada', texto: `${p.n} no puede salirse de la reunión y pierde este turno.`, bot: ['Ni modo'] }); pinta(); return; }
    await aviso(`Turno de ${p.n}`, 850);
    let tiros = 0;
    do {
      p.otra = 0; p.viajo = 0; tiros++;
      const n = await tirar(p);
      await avanzar(p, n);
      if (J.fin) return;
      if (!p.viajo) await caer(p);
    } while (p.otra && tiros < 3);
  }
  async function finRonda() {
    if (J.ronda >= L.rondas) { J.fin = 'rondas'; return; }
    await carta({ tipo: 'estrella', titulo: `Fin de la ronda ${J.ronda}`, texto: 'Aquí irá un minijuego. Mientras lo construimos, todos reciben 5 monedas.', bot: ['Seguir'], ms: 1700 });
    todos(5); J.ronda++; pinta(); await espera(600);
  }
  async function corre() {
    while (!J.fin) {
      guardar();
      await turno(J.jug[J.turno]);
      if (J.fin) break;
      if (++J.turno >= J.jug.length) { J.turno = 0; await finRonda(); }
    }
  }
  const orden = () => [...J.jug].sort((a, b) => (b.gano | 0) - (a.gano | 0) || N[b.nodo].rango - N[a.nodo].rango || b.estrellas - a.estrellas || b.monedas - a.monedas);
  function final() {
    try { localStorage.removeItem(CLAVE); } catch (e) { }
    const r = orden(), g = r[0];
    $('#hud').hidden = true; G.modo = 'sigue'; G.foco = figs[g.who]; G.zoom = .75; G.gira = true; G.lado = ancho > altoP ? .5 : 0;
    QUIEN.forEach(q => { figs[q].flecha.visible = false; }); J.jug.forEach(p => { clearTimeout(figs[p.who].gt); figs[p.who].gesto(p === g ? 'feliz' : 'triste'); }); figs[g.who].festeja = true;
    $('#fTit').textContent = J.fin === 'cima' ? `¡${g.n} conquistó el volcán!` : `¡Gana ${g.n}!`;
    $('#fSub').textContent = J.fin === 'cima' ? `Llegó a la cima en la ronda ${J.ronda}.` : 'Se acabaron las rondas y era quien iba más arriba.';
    $('#fLista').innerHTML = r.map((p, i) => `<li style="--c:${DEF[p.who].col}"><img src="${RET[p.who]}" alt=""><b>${i + 1}. ${p.n}</b><span>${p.gano ? 'La cima' : ZONAS[N[p.nodo].zona]} · ${'★'.repeat(p.estrellas) || 'sin ★'} · ${p.monedas} monedas</span></li>`).join('');
    $('#confeti').innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ffc93d', '#3b9cf2', '#ec5f8f', '#2fbf6b', '#a66bf0', '#ff7a59'][i % 6]};animation-duration:${2.4 + Math.random() * 2.4}s;animation-delay:${-Math.random() * 4}s"></i>`).join('');
    $('#fin').hidden = false; snd('gana');
  }
  function empieza() {
    L = LARGO[J.largo]; $('#inicio').hidden = true; $('#hud').hidden = false; G.modo = 'sigue'; G.gira = false; G.zoom = 1; G.az = C.az = angdif(C.az, 0); G.az = .25; G.el = .62; $('#bIsla').setAttribute('aria-pressed', 'false');
    QUIEN.forEach(q => { figs[q].visible = false; });
    J.jug.forEach(p => { const f = figs[p.who], n = N[p.nodo]; f.visible = true; f.position.set(n.x, n.y + PY, n.z); f.mira = null; f.gesto('feliz'); });
    new Set(J.jug.map(p => p.nodo)).forEach(id => acomoda(id));
    G.foco = figs[J.jug[J.turno].who]; pinta(); corre().then(final);
  }

  /* ---------- pantalla de inicio y menús ---------- */
  const ESTADOS = ['persona', 'maquina', 'no'], ETIQ = { persona: 'Persona', maquina: 'Máquina', no: 'No juega' };
  function pintaInicio() {
    const act = QUIEN.filter(q => conf.e[q] !== 'no'), n0 = N[W.inicio];
    $('#slots').innerHTML = QUIEN.map(q => `<button type="button" class="slot" data-q="${q}" data-e="${conf.e[q]}" style="--c:${DEF[q].col}" aria-label="${DEF[q].name}: ${ETIQ[conf.e[q]]}. Toca para cambiar."><img src="${RET[q]}" alt=""><b>${DEF[q].name}</b><i>${ETIQ[conf.e[q]]}</i></button>`).join('');
    $('#largos').innerHTML = Object.keys(LARGO).map(k => `<button type="button" data-k="${k}" aria-pressed="${k === conf.largo}">${LARGO[k].n}</button>`).join('');
    const l = LARGO[conf.largo]; $('#largoTxt').textContent = `${l.rondas} rondas como máximo · cada estrella cuesta ${l.estrella} monedas`;
    const b = $('#bJugar'); b.disabled = act.length < 2; b.textContent = act.length < 2 ? 'Faltan jugadores' : '¡A jugar!'; b.style.opacity = act.length < 2 ? .5 : 1;
    QUIEN.forEach(q => { figs[q].visible = false; });
    act.forEach((q, i) => { const f = figs[q], h = HUECOS[act.length - 1][i]; f.visible = true; f.position.set(n0.x + h[0] * 2.6, n0.y + PY, n0.z + h[1] * 2.6 - .2); f.mira = null; });
    escribir(CONF, conf);
  }
  $('#slots').onclick = e => { const b = e.target.closest('.slot'); if (!b) return; const q = b.dataset.q; conf.e[q] = ESTADOS[(ESTADOS.indexOf(conf.e[q]) + 1) % 3]; snd('toc'); pintaInicio(); };
  $('#largos').onclick = e => { const b = e.target.closest('button'); if (!b) return; conf.largo = b.dataset.k; snd('toc'); pintaInicio(); };
  $('#bJugar').onclick = () => { const l = QUIEN.filter(q => conf.e[q] !== 'no').map(q => [q, conf.e[q]]); if (l.length < 2) return; J = nuevaJ(conf.largo, l); snd('puerta'); empieza(); };
  $('#bCont').onclick = () => {
    const s = leer(CLAVE); if (!s) return;
    J = { largo: s.largo, ronda: s.ronda, turno: s.turno, fin: null, jug: s.jug.map(p => Object.assign({ n: DEF[p.who].name }, p)) }; snd('puerta'); empieza();
  };
  const abreAyuda = () => { $('#ayuda').hidden = false; };
  $('#bComo').onclick = abreAyuda; $('#mAyuda').onclick = () => { $('#menu').hidden = true; abreAyuda(); }; $('#aCerrar').onclick = () => { $('#ayuda').hidden = true; };
  $('#bMenu').onclick = () => { $('#mSon').textContent = 'Sonido: ' + (conf.mudo ? 'no' : 'sí'); $('#menu').hidden = false; };
  $('#mSeguir').onclick = () => { $('#menu').hidden = true; };
  $('#mSon').onclick = () => { conf.mudo = !conf.mudo; escribir(CONF, conf); $('#mSon').textContent = 'Sonido: ' + (conf.mudo ? 'no' : 'sí'); snd('toc'); };
  $('#mSalir').onclick = () => location.reload();
  $('#fOtra').onclick = () => location.reload();
  $('#bIsla').onclick = () => { const v = G.modo !== 'isla'; G.modo = v ? 'isla' : 'sigue'; G.zoom = 1; $('#bIsla').setAttribute('aria-pressed', v); $('#bIsla').textContent = v ? 'Volver' : 'Ver isla'; };

  // foto de cada muñeco para las tarjetas
  function retratos() {
    const s = 144, sc = new T.Scene(), c = new T.PerspectiveCamera(26, 1, .1, 20), l = new T.DirectionalLight('#ffffff', 1.8); sc.environment = scene.environment; l.position.set(2, 3, 4); sc.add(new T.HemisphereLight('#ffffff', '#f0d8c8', .9), l);
    renderer.setPixelRatio(1); renderer.setSize(s, s, false);
    QUIEN.forEach(q => {
      const f = figs[q]; sc.add(f); f.visible = true; f.position.set(0, 0, 0); f.rotation.y = .25; f.scale.setScalar(1); f.flecha.visible = false;
      sc.background = new T.Color(KIT.mix(DEF[q].col, '#ffffff', .6));
      const hy = f.fig.head.position.y; c.position.set(.55, hy + .14, 3.05); c.lookAt(0, hy - .02, 0); renderer.render(sc, c);
      const cv = document.createElement('canvas'); cv.width = cv.height = s; cv.getContext('2d').drawImage(renderer.domElement, 0, 0, s, s); RET[q] = cv.toDataURL('image/jpeg', .9);
      scene.add(f); f.visible = false; f.rotation.y = 0; f.scale.setScalar(.9);
    });
    renderer.setPixelRatio(pr); medida();
  }

  /* ---------- cada cuadro ---------- */
  let qT = 0, qN = 0, qL = 0;
  function calidad(dt) {   // si el celular va lento, baja un poco la nitidez
    if (document.hidden || tiempo < 5 || fija) return; qT += dt; qN++; if (qT < 3) return;
    const fps = qN / qT; qT = qN = 0;
    if (fps < 36 && qL < 3) { qL++; pr = Math.max(1, pr - .34); renderer.setPixelRatio(pr); medida(); if (qL === 2) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }
  }
  const fija = /calidad=fija/.test(location.search);
  function cuadro(now) {
    const dt = Math.min(.05, (now - prev) / 1000); prev = now; tiempo += dt;
    for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt * vel; const k = Math.min(1, w.t / w.dur); w.fn(k, dt); if (k >= 1) { tweens.splice(i, 1); w.res(); } }
    W.anim.forEach(f => f(tiempo));
    QUIEN.forEach(q => {
      const f = figs[q]; if (!f.visible) return;
      f.anim(tiempo, f.anda); f.rotation.y += angdif(f.mira ?? C.az, f.rotation.y) * (1 - Math.exp(-dt * 10));
      if (f.flecha.visible) { f.flecha.position.y = f.H + .34 + .08 * Math.sin(tiempo * 5); f.flecha.rotation.y = tiempo * 2; }
      if (f.festeja) { const j = Math.abs(Math.sin(tiempo * 5)); f.fig.position.y = j * .35; f.fig.arms.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * (2.4 + .3 * Math.sin(tiempo * 10)); }); }
    });
    camara(dt);
    if (G.foco && !$('#pasos').hidden) { const p = pantalla(G.foco, 2.45); $('#pasos').style.transform = `translate(${p[0]}px,${p[1]}px)`; }
    for (let i = flotas.length - 1; i >= 0; i--) { const o = flotas[i]; o.t += dt; const p = pantalla(o.f, 2.1 + o.t * 1.1); o.el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) scale(${Math.min(1, o.t * 6)})`; o.el.style.opacity = clamp(2.6 - o.t * 2, 0, 1); if (o.t > 1.3) { o.el.remove(); flotas.splice(i, 1); } }
    renderer.render(scene, cam); calidad(dt); requestAnimationFrame(cuadro);
  }

  /* ---------- arranque ---------- */
  async function arranca() {
    try { await Promise.race([document.fonts.load('600 80px Fredoka'), new Promise(r => setTimeout(r, 1800))]); } catch (e) { }
    W = MUNDO.build(KW); N = W.nodos; scene.add(W.g);
    QUIEN.forEach((q, i) => {
      const f = figs[q] = FIG.make(KF, q); f.ix = i; f.scale.setScalar(.9); f.visible = false;
      const fl = f.flecha = KF.cone(.17, .32, DEF[q].col, { raw: true }); fl.rotation.x = PI; fl.visible = false; f.add(fl); scene.add(f);
    });
    dado = hazDado(); scene.add(dado);
    medida(); retratos();
    $('#lista').innerHTML = Object.keys(MUNDO.TIPOS).map(k => `<li><img src="${MUNDO.icono(k, 1).toDataURL()}" alt=""><span><b>${MUNDO.TIPOS[k].n}.</b> ${MUNDO.TIPOS[k].d}</span></li>`).join('');
    $('#bCont').hidden = !leer(CLAVE);
    pintaInicio(); camara(0, true); $('#inicio').hidden = false; $('#carga').hidden = true;
    requestAnimationFrame(t => { prev = t; cuadro(t); });
  }

  // para pruebas desde la consola
  window.ISLA = {
    get J() { return J; }, get N() { return N; }, get W() { return W; }, G, C, figs, renderer, scene, LARGO,
    turbo: v => { turbo = v; }, vel: v => { vel = v; }, truco: a => { truco = a; },
    pon(i, nodo, monedas, estrellas) { const p = J.jug[i], f = figs[p.who]; if (nodo != null) { p.nodo = nodo; f.position.set(N[nodo].x, N[nodo].y + PY, N[nodo].z); f.base = N[nodo].y; } if (monedas != null) p.monedas = monedas; if (estrellas != null) p.estrellas = estrellas; pinta(); },
    ver(o) { Object.assign(G, o); G.gira = false; camara(0, true); renderer.render(scene, cam); },
    foto(nombre, w = 1280, h = 720) {   // guarda una captura con el servidor de pruebas
      const pr0 = renderer.getPixelRatio(), a0 = ancho, h0 = altoP; renderer.setPixelRatio(1); renderer.setSize(w, h, false); ancho = w; altoP = h; cam.aspect = w / h; cam.updateProjectionMatrix(); camara(0, true); W.anim.forEach(f => f(tiempo)); renderer.render(scene, cam);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(renderer.domElement, 0, 0); renderer.setPixelRatio(pr0); ancho = a0; altoP = h0; medida();
      return fetch('/save?name=' + nombre, { method: 'POST', body: c.toDataURL('image/jpeg', .9) }).then(r => r.text());
    },
    async sim(veces = 30, largo = 'corta', nj = 4) {   // juega partidas completas entre máquinas, sin animación, para afinar reglas
      const res = []; turbo = true;
      for (let i = 0; i < veces; i++) { J = nuevaJ(largo, QUIEN.slice(0, nj).map(q => [q, 'maquina'])); L = LARGO[largo]; await corre(); const g = orden()[0]; res.push({ fin: J.fin, ronda: J.ronda, gana: g.who, estrellas: J.jug.map(p => p.estrellas).join(''), zonas: J.jug.map(p => N[p.nodo].zona).join('') }); }
      turbo = false; J = null;
      const c = res.filter(r => r.fin === 'cima'), rs = c.map(r => r.ronda).sort((a, b) => a - b);
      return { veces, cima: c.length, rondasMin: rs[0], rondasMed: rs[rs.length >> 1], rondasMax: rs[rs.length - 1], gana: QUIEN.map(q => q + ':' + res.filter(r => r.gana === q).length).join(' '), muestra: res.slice(0, 6) };
    }
  };
  arranca();
})();
