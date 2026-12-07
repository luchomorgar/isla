'use strict';
/* Vestidor: una ventana para elegir la ropa y los lentes de un muñeco mientras gira.

   VESTIDOR.abre({ who, look, alCerrar(look, aceptado) })
       Abre la ventana. "Listo" devuelve lo elegido (aceptado = true); Esc o la X devuelven el look con el que se abrió (aceptado = false).
   VESTIDOR.retrato(who, look, px, fondo)
       Foto de busto cuadrada como data URL (PNG). Sin "fondo" sale con fondo transparente. Devuelve '' si no hay WebGL.
   VESTIDOR.abierto()      true mientras la ventana está abierta
   VESTIDOR.cierra(ok)     la cierra desde fuera

   Necesita THREE, KIT y FIG. La ventana crea su propio renderer al abrir y lo destruye al cerrar; las fotos usan otro,
   escondido, que se destruye solo a los pocos segundos de no usarse. */
window.VESTIDOR = (() => {
  const T = THREE, PI = Math.PI, SEG = 26, FRENTE = .34;
  let actual = null;

  const quien = who => (FIG.DEF[who] ? who : 'lucho');
  const hay = (lista, id) => lista.some(x => x.id === id);
  function limpio(who, look) {
    const b = FIG.lookBase(who), l = look || {};
    return { ropa: hay(FIG.ROPA[who], l.ropa) ? l.ropa : b.ropa, lentes: hay(FIG.LENTES[who], l.lentes) ? l.lentes : b.lentes };
  }

  /* ---------- lo que comparten la ventana y las fotos ---------- */
  function nuevoRenderer(canvas) {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.setClearColor(0x000000, 0);
    return r;
  }
  // la misma luz del juego, para que el muñeco se vea igual que en la isla
  function luz(scene, renderer) {
    const sun = new T.DirectionalLight('#fff4e6', 2.0); sun.position.set(3.2, 6.5, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -1.4, near: .5, far: 20 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    const env = KIT.envTex(renderer); scene.environment = env; scene.add(sun, new T.HemisphereLight('#ffffff', '#f0d8c8', .7));
    return { sun, env };
  }
  function suelta(o) {
    if (FIG.libera) FIG.libera(o.K);
    o.K.dispose(); o.env.dispose(); o.sun.dispose(); o.r.dispose(); o.r.forceContextLoss();
  }

  /* ---------- fotos (retratos y miniaturas) ---------- */
  let OFF = null, offT = 0;
  const FOTOS = new Map();
  function taller() {
    clearTimeout(offT); offT = setTimeout(cierraTaller, 6000);
    if (OFF) return OFF;
    const r = nuevoRenderer(document.createElement('canvas')); r.setPixelRatio(1);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 60), L = luz(scene, r);
    OFF = { r, scene, cam, K: KIT.make(KIT.estilo(SEG)), sun: L.sun, env: L.env };
    return OFF;
  }
  function cierraTaller() { const o = OFF; clearTimeout(offT); if (!o) return; OFF = null; suelta(o); }

  // plano: 'busto' (cabeza y hombros), 'cara' (para ver los lentes) o 'cuerpo' (de pies a cabeza)
  function encuadra(cam, f, plano, asp) {
    const g = f.fig, ancho = (o, min) => { const b = new T.Box3().setFromObject(o), w = Math.max(-b.min.x, b.max.x); return [isFinite(w) ? Math.max(w, min) : min, isFinite(b.max.y) ? b.max.y : g.H]; };
    let y0, y1, mw;
    if (plano === 'cuerpo') { const b = ancho(g, .5); y0 = -.03; y1 = b[1] + .05; mw = b[0] + .05; }
    else if (plano === 'cara') { y0 = g.headY - g.hr * 1.1; y1 = g.headY + g.hr * 1.32; mw = g.hr * 1.22; }
    else { const b = ancho(g.head, g.hr * 1.3); y0 = g.headY - g.hr * 1.62; y1 = b[1] + .05; mw = b[0] + .04; }
    // de cerca, lo que queda del lado de la cámara se ve más grande: se deja más margen
    const cy = (y0 + y1) / 2, d = Math.max((y1 - y0) / 2, mw / asp) / Math.tan(cam.fov * PI / 360) * (plano === 'cuerpo' ? 1.06 : 1.16);
    cam.aspect = asp; cam.position.set(0, cy + d * .07, d); cam.lookAt(0, cy, 0); cam.updateProjectionMatrix();
  }
  const clave = (who, look, w, h, plano, fondo) => [who, look.ropa, look.lentes, w, h, plano, fondo || ''].join('|');
  function foto(who, look, w, h, plano, fondo) {
    const k = clave(who, look, w, h, plano, fondo); let url = FOTOS.get(k); if (url) return url;
    let f = null, o = null;
    try {
      o = taller(); f = FIG.make(o.K, who, look); f.children[0].visible = false; f.rotation.y = plano === 'cara' ? .26 : FRENTE; f.anim(1.2, false);
      o.scene.add(f); f.updateMatrixWorld(true); encuadra(o.cam, f, plano, w / h);
      o.r.setSize(w, h, false); o.r.setClearColor(fondo || 0x000000, fondo ? 1 : 0); o.r.render(o.scene, o.cam);
      url = o.r.domElement.toDataURL('image/png');
    } catch (e) { url = ''; }
    if (f) { if (o) o.scene.remove(f); f.dispose(); }
    if (url && url.length > 200) { if (FOTOS.size > 160) FOTOS.clear(); FOTOS.set(k, url); } else url = '';
    return url;
  }
  function retrato(who, look, px, fondo) {
    who = quien(who); px = Math.max(32, Math.min(1024, Math.round(px || 160)));
    return foto(who, limpio(who, look), px, px, 'busto', fondo);
  }

  /* ---------- la ventana ---------- */
  const HTML = `
<div class="vs-caja">
  <div class="vs-escena">
    <canvas></canvas>
    <div class="vs-nombre"><i></i><b></b></div>
    <div class="vs-pista">Arrastra para girar</div>
  </div>
  <div class="vs-lado">
    <header>
      <h2>Vestidor</h2>
      <button type="button" class="vs-x" aria-label="Salir sin cambiar" title="Salir sin cambiar (Esc)"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button>
    </header>
    <div class="vs-listas">
      <h3 id="vs-t1">Ropa</h3>
      <div class="vs-fila vs-ropa" role="group" aria-labelledby="vs-t1"></div>
      <h3 id="vs-t2">Lentes</h3>
      <div class="vs-fila vs-lentes" role="group" aria-labelledby="vs-t2"></div>
    </div>
    <footer>
      <button type="button" class="vs-btn vs-azar">Al azar</button>
      <button type="button" class="vs-btn pri vs-listo">Listo</button>
    </footer>
  </div>
</div>`;

  function abre(o) {
    o = o || {}; if (actual) actual.cierra(false);
    const who = quien(o.who), D = FIG.DEF[who], inicial = limpio(who, o.look), look = { ...inicial };
    const antes = document.activeElement, calma = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const el = document.createElement('div'); el.className = 'vs-velo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Vestidor de ' + D.name);
    el.style.setProperty('--c', D.col); el.innerHTML = HTML;
    const q = s => el.querySelector(s), escena = q('.vs-escena'), pista = q('.vs-pista');
    q('.vs-nombre b').textContent = D.name;
    document.body.appendChild(el);

    /* el muñeco en su pedestal */
    const st = { ang: FRENTE, vel: 0, drag: null, quieto: 0, espera: 0, meta: null, salto: 0, t: 0, ult: 0, w: 0, h: 0 };
    let R = null, fig = null, raf = 0, tg = 0, cerrado = false;
    try {
      const r = nuevoRenderer(q('canvas')); r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 60), L = luz(scene, r), K = KIT.make(KIT.estilo(SEG));
      const giro = new T.Group(), base = K.cyl(.76, .84, .12, '#fffaf3'); base.position.y = -.061; giro.add(base);
      const sombra = new T.Mesh(new T.CircleGeometry(2.8, 40), new T.ShadowMaterial({ opacity: .15 })); sombra.rotation.x = -PI / 2; sombra.position.y = -.122; sombra.receiveShadow = true;
      scene.add(giro, sombra);
      R = { r, scene, cam, K, sun: L.sun, env: L.env, giro, sombra };
    } catch (e) { R = null; escena.classList.add('sin3d'); pista.textContent = 'Aquí no se puede mostrar la vista previa'; }

    function viste() {
      if (!R) return;
      if (fig) { R.giro.remove(fig); fig.dispose(); }
      fig = FIG.make(R.K, who, look); R.giro.add(fig);
    }
    function mide() {
      const w = escena.clientWidth, h = escena.clientHeight; if (!w || !h || (w === st.w && h === st.h)) return;
      st.w = w; st.h = h; R.r.setSize(w, h, false);
      const asp = w / h, d = Math.max(1.16, 1.02 / asp) / Math.tan(R.cam.fov * PI / 360) * 1.03;
      R.cam.aspect = asp; R.cam.position.set(0, .95 + d * .1, d); R.cam.lookAt(0, .93, 0); R.cam.updateProjectionMatrix();
    }

    /* las opciones, con su foto */
    const cola = [], bots = { ropa: [], lentes: [] }, base = FIG.lookBase(who);
    function opcion(tipo, it) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'vs-op'; b.dataset.id = it.id;
      b.innerHTML = '<span class="vs-foto"><img alt="" draggable="false"></span><span class="vs-txt"></span>';
      b.querySelector('.vs-txt').textContent = it.n; b.addEventListener('click', () => elige(tipo, it.id));
      q(tipo === 'ropa' ? '.vs-ropa' : '.vs-lentes').appendChild(b); bots[tipo].push(b);
      cola.push(tipo === 'ropa' ? { img: b.querySelector('img'), look: { ropa: it.id, lentes: base.lentes }, w: 176, h: 220, plano: 'cuerpo' } : { img: b.querySelector('img'), look: { ropa: base.ropa, lentes: it.id }, w: 144, h: 144, plano: 'cara' });
    }
    FIG.ROPA[who].forEach(it => opcion('ropa', it)); FIG.LENTES[who].forEach(it => opcion('lentes', it));
    // las fotos se hacen de una en una (las que ya estaban hechas salen de golpe) para que la ventana abra sin trabarse
    function revela() {
      while (cola.length) {
        const j = cola.shift(), nueva = !FOTOS.has(clave(who, j.look, j.w, j.h, j.plano)), url = foto(who, j.look, j.w, j.h, j.plano);
        if (url) { j.img.src = url; j.img.classList.add('ok'); }
        if (nueva) break;
      }
    }
    function marca() { for (const t in bots) bots[t].forEach(b => b.setAttribute('aria-pressed', b.dataset.id === look[t] ? 'true' : 'false')); }
    function estrena() {
      viste(); marca();
      st.salto = calma ? 0 : 1; st.meta = FRENTE + 2 * PI * Math.round((st.ang - FRENTE) / (2 * PI)); st.quieto = 2.4;
      if (fig) fig.gesto('risa'); clearTimeout(tg); tg = setTimeout(() => { if (fig) fig.gesto('feliz'); }, 950);
    }
    function elige(tipo, id) { if (look[tipo] === id) return; look[tipo] = id; estrena(); }
    function azar() {
      const otro = (lista, ya) => { const r = lista.filter(x => x.id !== ya); return r.length ? r[Math.floor(Math.random() * r.length)].id : ya; };
      look.ropa = otro(FIG.ROPA[who], look.ropa); if (Math.random() < .6) look.lentes = otro(FIG.LENTES[who], look.lentes);
      estrena();
      const b = bots.ropa.find(x => x.dataset.id === look.ropa); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    /* cada cuadro */
    function cuadro(now) {
      raf = requestAnimationFrame(cuadro);
      const s = now / 1000, dt = Math.min(.05, st.ult ? Math.max(0, s - st.ult) : 0); st.ult = s; st.t += dt;
      mide();
      if (!st.drag) {
        if (st.meta !== null) { st.ang += (st.meta - st.ang) * (1 - Math.exp(-dt * 7)); st.quieto -= dt; if (st.quieto <= 0) { st.meta = null; st.vel = 0; } }
        else { st.espera -= dt; st.vel += ((calma || st.espera > 0 ? 0 : .5) - st.vel) * (1 - Math.exp(-dt * 2.4)); st.ang += st.vel * dt; }
      }
      R.giro.rotation.y = st.ang;
      if (fig) {
        fig.anim(st.t, false);
        let y = 0, e = 1;
        if (st.salto > 0) { st.salto = Math.max(0, st.salto - dt * 2.5); const u = 1 - st.salto; y = Math.sin(u * PI) * .15; e = 1 + .07 * Math.sin(u * PI * 2); }
        fig.position.y = y; fig.fig.scale.set(1 / Math.sqrt(e), e, 1 / Math.sqrt(e));
      }
      R.r.render(R.scene, R.cam);
      if (cola.length) revela();
    }

    /* girar con el dedo o el ratón */
    escena.addEventListener('pointerdown', e => {
      if (e.button || !R) return;
      st.drag = { x: e.clientX, t: performance.now(), v: 0 }; st.meta = null;
      try { escena.setPointerCapture(e.pointerId); } catch (x) { /* da igual */ }
      escena.classList.add('gira'); pista.classList.add('fuera');
    });
    escena.addEventListener('pointermove', e => {
      const d = st.drag; if (!d) return;
      const now = performance.now(), a = (e.clientX - d.x) * .011; st.ang += a;
      d.v = d.v * .5 + a / Math.max(.008, (now - d.t) / 1000) * .5; d.x = e.clientX; d.t = now;
    });
    const fin = () => {
      const d = st.drag; if (!d) return; st.drag = null; escena.classList.remove('gira');
      st.vel = performance.now() - d.t > 120 ? 0 : Math.max(-7, Math.min(7, d.v)); st.espera = 1.8;
    };
    escena.addEventListener('pointerup', fin); escena.addEventListener('pointercancel', fin); escena.addEventListener('lostpointercapture', fin);

    /* teclado: Esc sale, las flechas giran, Tab no se sale de la ventana; el juego de abajo no se entera */
    function tecla(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cierra(false); return; }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); st.meta = null; st.vel = e.key === 'ArrowLeft' ? -3.2 : 3.2; st.espera = 1.8; pista.classList.add('fuera'); }
      else if (e.key === 'Tab') {
        const f = [...el.querySelectorAll('button')], i = f.indexOf(document.activeElement);
        if (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      }
      e.stopPropagation();
    }
    window.addEventListener('keydown', tecla, true);

    function cierra(ok) {
      if (cerrado) return; cerrado = true; if (actual === api) actual = null;
      cancelAnimationFrame(raf); clearTimeout(tg); window.removeEventListener('keydown', tecla, true);
      if (R) {
        if (fig) { R.giro.remove(fig); fig.dispose(); fig = null; }
        R.sombra.geometry.dispose(); R.sombra.material.dispose(); suelta(R); R = null;
      }
      el.remove();
      if (antes && antes.focus && document.contains(antes)) { try { antes.focus({ preventScroll: true }); } catch (x) { /* da igual */ } }
      if (typeof o.alCerrar === 'function') o.alCerrar(ok ? { ...look } : { ...inicial }, !!ok);
    }
    q('.vs-listo').addEventListener('click', () => cierra(true));
    q('.vs-x').addEventListener('click', () => cierra(false));
    q('.vs-azar').addEventListener('click', azar);

    const api = { cierra, who };
    actual = api;
    viste(); marca();
    if (R) raf = requestAnimationFrame(cuadro); else revela();
    q('.vs-listo').focus({ preventScroll: true });
    return api;
  }

  return { abre, retrato, abierto: () => !!actual, cierra: ok => { if (actual) actual.cierra(!!ok); } };
})();
