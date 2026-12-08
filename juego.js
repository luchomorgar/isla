'use strict';
/* El motor del tablero: arma la escena y la isla, pone los muñecos y sabe moverlos por los caminos,
   tira los dados, lleva la cámara, cuida que el juego vaya fluido y abre los minijuegos.
   Las reglas (turnos, casillas, objetos, tienda, pantallas) están en partida.js y usan lo que aquí se devuelve en JG. */
const JG = (() => {
  const T = THREE, PI = Math.PI, $ = HUD.$, E = HUD.E;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), angdif = CAMARA.angdif;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const DEF = FIG.DEF, QUIEN = Object.keys(DEF), PY = .335, YC = .13;   // PY: altura del muñeco sobre una casilla; YC: sobre el camino

  /* ---------- escena ---------- */
  const view = $('#view'), S = ESCENA.crea(view, { prMax: 1.5 }), scene = S.scene, cam = S.cam;
  const KW = KIT.make(KIT.estiloMundo(14)), KF = KIT.make(KIT.estilo(26));
  let W = null, N = null, CAM = null, tiempo = 0, prev = 0, mini = null, fx = {};
  const fxT = { t: 0, nubes: .17 };   // lo que el tablero le pide siempre a la imagen: la hora (para que las sombras de las nubes se muevan) y cuánto oscurecen
  const figs = {}, RET = {}, tweens = [], v3 = new T.Vector3(), alCuadro = [];
  const tw = (dur, fn) => new Promise(res => { if (E.turbo) { fn(1, 0); return res(); } tweens.push({ t: 0, dur, fn, res }); });

  /* ---------- muñecos ---------- */
  function ponFig(who, look) {
    const viejo = figs[who], f = FIG.make(KF, who, look); f.ix = QUIEN.indexOf(who); f.scale.setScalar(.9); f.visible = viejo ? viejo.visible : false;
    const fl = f.flecha = KF.cone(.2, .38, DEF[who].col, { raw: true }); fl.rotation.x = PI; fl.visible = false; fl.castShadow = false; f.add(fl);
    if (viejo) { f.position.copy(viejo.position); f.rotation.y = viejo.rotation.y; f.base = viejo.base; scene.remove(viejo); if (viejo.dispose) viejo.dispose(); }
    scene.add(f); figs[who] = f; retrato(who, look); return f;
  }
  function retrato(who, look) { let r = ''; try { r = VESTIDOR.retrato(who, look, 160, KIT.mix(DEF[who].col, '#ffffff', .62)); } catch (e) { } RET[who] = r || RET[who] || ''; }

  /* ---------- dados ---------- */
  const CARA = { 5: [0, 0, 0], 1: [PI, 0, 0], 3: [-PI / 2, 0, 0], 6: [PI / 2, 0, 0], 2: [0, 0, PI / 2], 4: [0, 0, -PI / 2] }, dados = [];
  function hazDado(color) {
    const g = new T.Group(), c = new T.Group(), s = .78, h = s / 2 + .002, d = .2; g.add(c); g.cubo = c;
    c.add(KF.box(s, s, s, color || '#fffdf6', { r: .24 }));
    const pip = (x, y, z, ax) => { const p = KF.E(.075, .075, .075, '#2b2530', { raw: true }); p.scale.setComponent(ax, .3); p.position.set(x, y, z); c.add(p); };
    [[0, 0], [d, d], [-d, -d], [d, -d], [-d, d]].forEach(([a, b]) => pip(a, h, b, 1)); pip(0, -h, 0, 1);
    [[0, 0], [d, d], [-d, -d]].forEach(([a, b]) => pip(a, b, h, 2));
    [[d, d], [-d, -d]].forEach(([a, b]) => pip(h, a, b, 0));
    [[d, d], [-d, -d], [d, -d], [-d, d]].forEach(([a, b]) => pip(-h, a, b, 0));
    [[d, d], [d, 0], [d, -d], [-d, d], [-d, 0], [-d, -d]].forEach(([a, b]) => pip(a, b, -h, 2));
    g.traverse(m => { m.castShadow = false; }); g.visible = false; scene.add(g); return g;
  }
  // tira uno o varios dados sobre el muñeco; vals = lo que debe salir en cada uno
  async function tiraDados(f, vals, texto) {
    if (E.turbo) return;
    E.son('dado');
    while (dados.length < vals.length) dados.push(hazDado(dados.length ? '#fff1c9' : null));
    const y0 = f.position.y + 2.75, n = vals.length;
    const ds = vals.map((v, i) => { const d = dados[i]; d.visible = true; d.cubo.quaternion.random(); return { d, eje: new T.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), qT: new T.Quaternion().setFromEuler(new T.Euler(...CARA[v])), off: (i - (n - 1) / 2) * 1.05 }; });
    const pon = (dy, s) => {
      const yaw = Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      ds.forEach((o, i) => { o.d.position.set(f.position.x + rx * o.off, y0 + dy * (1 + i * .15), f.position.z + rz * o.off); o.d.rotation.set(.62, yaw, 0, 'YXZ'); o.d.scale.setScalar(s); });
    };
    await tw(.8, (k, dt) => { ds.forEach(o => o.d.cubo.rotateOnAxis(o.eje, dt * 17 * (1.25 - k))); pon(Math.sin(k * PI) * .9, .5 + .5 * Math.min(1, k * 4)); });
    const q0 = ds.map(o => o.d.cubo.quaternion.clone()); await tw(.2, k => { ds.forEach((o, i) => o.d.cubo.quaternion.slerpQuaternions(q0[i], o.qT, k * (2 - k))); pon(0, 1); });
    HUD.numero(texto); E.son('toc'); await tw(.3, k => pon(0, 1 + .28 * Math.sin(k * PI)));
    await HUD.espera(480); ds.forEach(o => { o.d.visible = false; });
  }

  /* ---------- mover muñecos ---------- */
  const HUECOS = [[[0, 0]], [[-.4, 0], [.4, 0]], [[-.42, .26], [.42, .26], [0, -.4]], [[-.42, .38], [.42, .38], [-.42, -.38], [.42, -.38]]];
  function sobre(e, k, out) {   // punto a la fracción k del camino e; devuelve hacia dónde apunta
    const n = e.pts.length - 1, u = clamp(k, 0, 1) * n, i = Math.min(n - 1, Math.floor(u)), t = u - i, a = e.pts[i], b = e.pts[i + 1];
    out.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); return Math.atan2(b.x - a.x, b.z - a.z);
  }
  // camina por el camino de la casilla a a la b. o.atras: lo recorre de b hacia a sin darse la vuelta. o.modo: 'corre', 'cae'...
  function camina(f, a, b, o = {}) {
    const e = W.E[a.id + '>' + b.id]; if (!e) return salta(f, o.atras ? a : b, .3, .6);
    const L = e.L, dur = L / (o.vel || 10.5);
    f.anda = o.modo || 'corre';
    return tw(dur, k => {
      const kk = o.atras ? 1 - k : k, rum = sobre(e, kk, v3), pad = Math.max(ss(a.r + .25, a.r - .3, kk * L), ss(b.r + .25, b.r - .3, (1 - kk) * L));
      f.position.set(v3.x, v3.y + YC + (PY - YC) * pad, v3.z); f.base = v3.y; f.rumbo = rum; f.mira = rum;
      if (k >= 1) f.anda = false;
    });
  }
  // salto en arco hasta la casilla n
  function salta(f, n, dur = 1, h = 3) {
    const x0 = f.position.x, y0 = f.position.y, z0 = f.position.z, b0 = f.base ?? y0; if (Math.hypot(n.x - x0, n.z - z0) > .05) f.mira = f.rumbo = Math.atan2(n.x - x0, n.z - z0);
    f.anda = 'cae';
    return tw(dur, k => { const s = Math.sin(k * PI), e = k * k * (3 - 2 * k); f.position.set(x0 + (n.x - x0) * e, y0 + (n.y + PY - y0) * e + s * h, z0 + (n.z - z0) * e); f.base = b0 + (n.y - b0) * e + s * h * .6; if (k >= 1) { f.anda = false; f.rumbo = f.mira = n.dir; } });
  }
  function coloca(f, n, i = 0, de = 1) { const h = HUECOS[de - 1][i]; f.position.set(n.x + h[0] * n.r, n.y + PY, n.z + h[1] * n.r); f.base = n.y; f.rumbo = n.dir; f.mira = null; }
  // reparte en la casilla a los muñecos que están en ella
  function acomoda(n, fs) {
    fs.forEach((f, i) => {
      const h = HUECOS[Math.min(4, fs.length) - 1][i % 4], x = n.x + h[0] * n.r, z = n.z + h[1] * n.r, x0 = f.position.x, z0 = f.position.z;
      if (Math.hypot(x0 - x, z0 - z) > .02) tw(.2, k => { f.position.x = x0 + (x - x0) * k; f.position.z = z0 + (z - z0) * k; f.position.y = n.y + PY; });
    });
  }

  /* ---------- cámara ---------- */
  let mapa = false, fija = false, vistaAct = ['isla', null];
  function vista(modo, o) {
    vistaAct = [modo, o]; if (mapa || fija) return; const G = CAM.G;
    G.modo = modo; if (modo === 'evento') G.nodo = o; else if (modo === 'lugar') G.lugar = o; else if (o && o.isObject3D) G.foco = o;
  }
  function verMapa(v) { mapa = v ?? !mapa; if (fija) return mapa; if (mapa) CAM.G.modo = 'isla'; else { const [m, o] = vistaAct; vista(m, o); } return mapa; }
  // vista libre (explorar la isla): mientras dura, lo que pida el juego con vista() solo se apunta y se aplica al salir
  function explora(v) { fija = !!v; if (fija) CAM.G.modo = 'vuelo'; else if (mapa) CAM.G.modo = 'isla'; else { const [m, o] = vistaAct; vista(m, o); } }

  /* ---------- minijuegos ---------- */
  // abre el minijuego y devuelve el orden en que quedaron (índices de `jugadores`, del primero al último)
  async function minijuego(id, jugadores, mudo, dif = 1) {
    const capa = $('#mini'); capa.hidden = false; capa.innerHTML = ''; $('#hud').classList.add('fuera');
    let orden;
    try {
      mini = MINI.abre(id, { renderer: S.renderer, jugadores, capa, mudo, nivel: dif });   // nivel = qué tan listas son las máquinas (0 fáciles … 2 difíciles)
      mini.tam(S.ancho, S.alto);
      orden = await mini.fin;
    } catch (e) { console.error('minijuego', e); orden = jugadores.map((_, i) => i); }
    try { if (mini) mini.cierra(); } catch (e) { console.error(e); }
    mini = null; capa.hidden = true; capa.innerHTML = ''; $('#hud').classList.remove('fuera'); S.mide(); prev = performance.now();
    return orden;
  }

  /* ---------- que vaya fluido ---------- */
  // por nivel: escala de la imagen interna, efectos (2 todos, 1 sin desenfoque, 0 sin brillo), tamaño de las sombras y tope de puntos de la imagen interna
  // (medido en una gráfica integrada a 1920×1080: lo que más cuesta es la cantidad de puntos y el desenfoque; la cantidad de piezas casi no pesa)
  // El primer nivel es el ultra, pensado para una gráfica dedicada: la imagen se pinta más grande de lo que mide la pantalla (bordes limpios),
  // con penumbra en los rincones, sombras de nubes, sombras el doble de finas y lo chico dibujado desde más lejos.
  const NIV = [[1.5, 3, 4096, 5.6e6], [1, 2, 2048, 2.1e6], [.9, 2, 2048, 1.9e6], [.9, 1, 2048, 1.9e6], [.8, 1, 2048, 1.5e6], [.7, 1, 1024, 1.15e6], [.58, 0, 1024, .8e6]];
  const LEJOS = [1.6, 1, 1, 1, .92, .85, .75];   // en calidades bajas, lo chico se deja de dibujar un poco antes; en ultra, bastante después
  // en los niveles de gráfica chica las sombras se recalculan un cuadro sí y uno no (o uno de cada tres): es casi un tercio del trabajo de cada cuadro y a la vista no cambia
  const SOMBRA_CADA = [1, 1, 2, 2, 2, 3, 3]; let nCuadro = 0;
  const NOMNIV = ['ultra', 'alta', 'alta', 'media', 'media', 'baja', 'baja'], NOMCAL = { auto: 'automática', ultra: 'ultra', alta: 'alta', media: 'media', baja: 'baja' };
  // qué gráfica nos tocó: la automática solo prueba el ultra en una dedicada (en la del procesador no aguanta y solo haría un tirón al empezar)
  const GPU = (() => { try { const gl = S.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { return ''; } })();
  const fuerte = /nvidia|geforce|quadro|radeon rx|radeon pro|arc\(tm\) [ab]\d|apple m\d/i.test(GPU) && !/swiftshader|llvmpipe|basic render/i.test(GPU);
  const MEJOR = fuerte ? 0 : 1;
  let qT = 0, qN = 0, qL = 1, qModo = 'auto', qBien = 0, qTope = MEJOR, qSubio = -99;
  function aplicaNivel(l) {
    qL = clamp(l, 0, NIV.length - 1); const [esc, niv, sm, tope] = NIV[qL]; S.escala(esc, tope); S.nivel(niv); S.lienzo(qL ? 1.5 : 2, qL ? 3.7e6 : 8.3e6);
    if (S.sun.shadow.mapSize.x !== sm) { S.sun.shadow.mapSize.set(sm, sm); if (S.sun.shadow.map) { S.sun.shadow.map.dispose(); S.sun.shadow.map = null; } }
  }
  function calidad(modo) { qModo = modo; qT = qN = qBien = 0; qTope = MEJOR; qSubio = -99; aplicaNivel(modo === 'ultra' ? 0 : modo === 'alta' ? 1 : modo === 'media' ? 3 : modo === 'baja' ? 5 : fuerte ? 0 : Math.max(1, qL)); }
  function mideFluidez(crudo) {
    if (qModo !== 'auto' || document.hidden || tiempo < 4 || E.turbo) return;
    if (crudo > .12) { qT = qN = 0; return; }   // el navegador nos frenó (pestaña escondida): no cuenta
    qT += crudo; qN++; if (qT < 2.5) return;
    const fps = qN / qT, meta = Math.min(60, 1000 / ritmo); qT = qN = 0;
    if (tiempo - qSubio < 12 && fps < meta * .9) { qTope = qL + 1; qSubio = -99; qBien = 0; aplicaNivel(qL + 1); return; }   // se probó un nivel mejor y no aguantó: ese ya no se intenta
    if (fps < meta * .85) { qBien = 0; if (qL < NIV.length - 1) aplicaNivel(qL + 1); }
    else if (fps > meta * .965) { if (++qBien >= 8 && qL > qTope) { qBien = 0; qSubio = tiempo; aplicaNivel(qL - 1); } }   // unos 20 s seguidos fluido: se prueba un nivel mejor (por si la bajada fue por algo pasajero)
    else qBien = 0;
  }
  // cada cuánto deja pintar el navegador (hay pantallas y modos de ahorro que van a 30 por segundo): se mide antes de armar la isla
  let ritmo = 16.7;
  const mideRitmo = () => Promise.race([new Promise(res => { const ts = []; const f = t => { ts.push(t); if (ts.length < 16) requestAnimationFrame(f); else { let m = 1e9; for (let i = 1; i < ts.length; i++) m = Math.min(m, ts[i] - ts[i - 1]); res(m); } }; requestAnimationFrame(f); }), new Promise(res => setTimeout(() => res(16.7), 900))]);

  // hasta dónde se dibuja lo chico: más lejos cuando se mira la isla entera o se explora desde arriba
  const lejos = () => (CAM.G.modo === 'isla' ? 2.1 : CAM.G.modo === 'vuelo' ? clamp(.75 + CAM.G.v.d / 60, 1, 2.8) : 1) * LEJOS[qL];

  /* ---------- la hora del día ----------
     Al mediodía (lo de siempre) o con la luz dorada de la tarde, que se enciende en la recta final. Cambia de a poco: sol, luz del cielo, niebla, cielo y mar. */
  const DIA = { sol: new T.Color('#fff3dc'), cie: new T.Color('#e2f1ff'), sue: new T.Color('#f3dcc0'), nie: new T.Color('#dcf0f9') }, TAR = { sol: new T.Color('#ffd29c'), cie: new T.Color('#ffdcc0'), sue: new T.Color('#f0b98c'), nie: new T.Color('#f9e2c6') };
  let tarde = 0, tardeM = 0;
  function ponTarde(k) {
    tarde = k; S.sun.color.copy(DIA.sol).lerp(TAR.sol, k); S.sun.intensity = 2.35 + .25 * k; S.hemi.color.copy(DIA.cie).lerp(TAR.cie, k); S.hemi.groundColor.copy(DIA.sue).lerp(TAR.sue, k); scene.fog.color.copy(DIA.nie).lerp(TAR.nie, k);
    if (W && W.ter.tarde) W.ter.tarde(k);
  }

  /* ---------- cada cuadro ---------- */
  function cuadro(now) {
    const crudo = (now - prev) / 1000, dt = Math.min(.05, crudo); prev = now; tiempo += dt;
    if (!E.pausa) for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt * E.vel; const k = Math.min(1, w.t / w.dur); w.fn(k, dt); if (k >= 1) { tweens.splice(i, 1); w.res(); } }
    if (mini) { S.renderer.shadowMap.autoUpdate = true; try { mini.tick(dt); S.pinta(mini.escena, mini.camara, 30, { dof: 0, vin: .16 }); } catch (e) { console.error(e); } requestAnimationFrame(cuadro); return; }
    for (const f of W.anim) f(tiempo, dt);
    for (const q of QUIEN) {
      const f = figs[q]; if (!f || !f.visible) continue;
      f.anim(tiempo, f.anda || f.modo || false);
      const obj = f.mira ?? Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z);
      f.rotation.y += angdif(obj, f.rotation.y) * (1 - Math.exp(-dt * 10));
      if (f.flecha.visible) { f.flecha.position.y = f.H + .42 + .09 * Math.sin(tiempo * 5); f.flecha.rotation.y = tiempo * 2; }
    }
    for (const f of alCuadro) f(tiempo, dt);
    if (tarde !== tardeM) ponTarde(Math.abs(tardeM - tarde) < .004 ? tardeM : tarde + (tardeM - tarde) * Math.min(1, dt * .9));
    CAM.tick(dt);
    W.poda(cam.position, lejos());
    HUD.tick(dt, cam, S.ancho, S.alto, v3);
    const sm = S.renderer.shadowMap, cada = SOMBRA_CADA[qL]; sm.autoUpdate = false; sm.needsUpdate = cada === 1 || ++nCuadro % cada === 0;
    fxT.t = tiempo; S.pinta(scene, cam, CAM.foco, Object.assign({}, fxT, fx)); mideFluidez(crudo);
    requestAnimationFrame(cuadro);
  }

  /* ---------- arranque ---------- */
  async function arma(looks) {
    try { await Promise.race([document.fonts.load('600 80px Fredoka'), new Promise(r => setTimeout(r, 1800))]); } catch (e) { }
    ritmo = clamp(await mideRitmo(), 4, 50);
    W = MUNDO.build(KW); N = W.nodos; scene.add(W.g);
    CAM = CAMARA.crea(S, W, view);
    QUIEN.forEach(q => ponFig(q, looks[q]));
    new ResizeObserver(() => { S.mide(); if (mini) mini.tam(S.ancho, S.alto); }).observe(view); S.mide();
    HUD.mapaCrea(W); CAM.corta();
    W.alEstado('recta', v => { tardeM = v ? 1 : 0; if (E.turbo) ponTarde(tardeM); });
    requestAnimationFrame(t => { prev = t; cuadro(t); });
    return W;
  }
  // captura para pruebas (necesita el servidor de pruebas)
  function foto(nombre, w = 1280, h = 720) {
    S.mide(w, h, 1); CAM.tick(0, true); W.poda(cam.position, lejos()); W.anim.forEach(f => f(tiempo, 0)); S.renderer.shadowMap.needsUpdate = true; S.pinta(scene, cam, CAM.foco, Object.assign({}, fxT, fx));
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(S.renderer.domElement, 0, 0); S.mide();
    return fetch('/save?name=' + nombre, { method: 'POST', body: c.toDataURL('image/jpeg', .9) }).then(r => r.text());
  }
  // avanza el tiempo a mano (el navegador frena las pestañas escondidas); solo para pruebas
  function avanza(s = 1, paso = 1 / 30) { for (let k = 0; k < s / paso; k++) cuadroFalso(paso); }
  function cuadroFalso(dt) {
    tiempo += dt; for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt * E.vel; const k = Math.min(1, w.t / w.dur); w.fn(k, dt); if (k >= 1) { tweens.splice(i, 1); w.res(); } }
    if (mini) { mini.tick(dt); return; }
    for (const f of W.anim) f(tiempo, dt);
    for (const q of QUIEN) { const f = figs[q]; if (!f || !f.visible) continue; f.anim(tiempo, f.anda || f.modo || false); const obj = f.mira ?? Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z); f.rotation.y += angdif(obj, f.rotation.y) * (1 - Math.exp(-dt * 10)); }
    CAM.tick(dt);
  }

  return {
    S, scene, cam, figs, RET, QUIEN, DEF, PY, tw, arma, ponFig, retrato, tiraDados, camina, salta, coloca, acomoda, vista, verMapa, explora, minijuego, calidad, foto, avanza,
    cadaCuadro: f => alCuadro.push(f),
    calidades: ['auto', 'ultra', 'alta', 'media', 'baja'], nombreCalidad: m => NOMCAL[m] || m, nivelNombre: () => NOMNIV[qL],
    get modoCalidad() { return qModo; }, get gpu() { return GPU; }, get fuerte() { return fuerte; },
    get W() { return W; }, get N() { return N; }, get CAM() { return CAM; }, get tiempo() { return tiempo; }, get mini() { return mini; }, get mapa() { return mapa; }, get nivel() { return qL; }, get ritmo() { return ritmo; },
    set fx(o) { fx = o; }, get fx() { return fx; }
  };
})();
