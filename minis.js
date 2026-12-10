'use strict';
/* Minijuegos de la isla: lo que comparten todos (registro, controles, sonido, pantallas y efectos).

   Quien abre un minijuego (el tablero o mini.html) hace:
     const ctl = MINI.abre('cima', { renderer, jugadores, capa, mudo, nivel });
       jugadores = [{ who, look, n, tipo: 'persona' | 'maquina', col }]   capa = un div encima del lienzo
     en cada cuadro:  ctl.tick(dt);  renderer.render(ctl.escena, ctl.camara);
     al cambiar de tamaño:  ctl.tam(ancho, alto);
     ctl.fin.then(orden => { ctl.cierra(); ... });     // orden = índices de jugadores, del 1.º al último

   Un minijuego nuevo se apunta con MINI.registra({ id, n, d, crea(X) }) y su crea(X) devuelve
   { escena, camara, tam(w, h), tick(dt), fin (promesa), cierra() }. X trae jugadores, controles, sonido y pantallas ya listos.

   Encuadre (para que la cancha se vea cerca y grande en celular parado, acostado y en la PC). Todas las cámaras de los
   minijuegos se ponen igual: mira a (x, y, z) desde  (x, y, z) + (sin az·cos el, sin el, cos az·cos el)·d.
     MINI.encuadre(cam, pts, o) → { x, y, z, d, az, el }   lo más cerca posible con todos los puntos pts ([[x, y, z], ...]:
         esquinas del piso, cabezas con su etiqueta, lo alto que deba verse) dentro de la zona libre, centrados en ella.
         o = { az, el (radianes; por defecto 0 y .9), W, H (px de la capa; por defecto la ventana), fov (por defecto cam.fov),
               margen: { arr, aba, izq, der } (px que tapa el marcador, los botones o la muesca), y (alto del punto que se mira; por defecto 0)
               o z (en vez de y: la profundidad del punto que se mira, para cámaras casi de frente) }
     MINI.margenes(dom, o) → { arr, aba, izq, der }   px a dejar libres: muesca y barra de inicio (safe-area) + lo que ocupa el
         marcador de arriba (o.hud = selector, por defecto '.mn-hud'; se mide su borde de abajo) + el botón redondo táctil
         (o.tactil = cuántas personas juegan con el dedo; abajo en celular parado, a los lados en acostado) + o.extra { arr, aba, izq, der }.
     MINI.forma(w, h) → 0 celular parado (alto ≥ 1.9 × ancho) … 1 pantalla ancha (ancho ≥ 1.5 × alto).  MINI.mezcla(a, b, k) = a + (b − a)·k.
     MINI.gira(x, y, az) → [x, z]   pasa la palanca (x a la derecha, y hacia abajo de la pantalla) al piso cuando la cámara está girada az.
   Uso típico en tam(w, h) y cada medio segundo (por si el marcador cambió de alto):
     const k = MINI.forma(w, h), az = k < .5 ? PI / 2 : 0, mg = MINI.margenes(X.dom, { hud: '.xx-hud', tactil: X.ent.humanos });
     Object.assign(JG, MINI.encuadre(cam, PUNTOS, { az, el: MINI.mezcla(1.1, .86, k), W: w, H: h, margen: mg }));
   y la palanca de la persona:  [p.ctl.x, p.ctl.z] = MINI.gira(e.x, e.y, co.az). */
const MINI = (() => {
  const T = THREE, PI = Math.PI;
  const reg = {}, lista = [], COL = ['#3b82f6', '#ec5f8f', '#2fbf6b', '#f59e0b'], envs = new WeakMap();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angdif = (a, b) => { let d = (b - a) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; };
  const el = (tag, cls, txt, padre) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (padre) padre.appendChild(e); return e; };

  function registra(def) { if (!reg[def.id]) lista.push({ id: def.id, n: def.n, d: def.d }); reg[def.id] = def; }
  function env(renderer) { let t = envs.get(renderer); if (!t) envs.set(renderer, t = KIT.envTex(renderer)); return t; }

  // Deja a los jugadores con todo lo que hace falta, venga lo que venga.
  function gente(l) {
    const ids = Object.keys(FIG.DEF);
    return l.map((j, i) => {
      const who = FIG.DEF[j.who] ? j.who : ids[i % ids.length], D = FIG.DEF[who] || {};
      return { i, who, look: j.look, n: j.n || D.name || D.n || who, tipo: j.tipo === 'persona' ? 'persona' : 'maquina', humano: j.tipo === 'persona', col: j.col || D.col || COL[i % 4], niv: j.nivel };
    });
  }
  // El muñeco de un jugador, sin su anillo de base.
  function figura(K, j) {
    let f; try { f = FIG.make(K, j.who, j.look); } catch (e) { f = FIG.make(K, j.who); }
    const a = f.children[0]; if (a && a.isMesh) a.visible = false;
    try { f.ix = j.i; } catch (e) { /* da igual */ }
    return f;
  }

  /* ---------- controles: teclado, mando y dedos ---------- */
  const ESQ = [
    { mov: ['W', 'A', 'S', 'D'], k: ['KeyW', 'KeyS', 'KeyA', 'KeyD'], acc: ['Space'], accN: 'Espacio' },
    { mov: ['↑', '←', '↓', '→'], k: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], acc: ['Enter', 'ShiftRight'], accN: 'Enter' },
    { mov: ['I', 'J', 'K', 'L'], k: ['KeyI', 'KeyK', 'KeyJ', 'KeyL'], acc: ['KeyO'], accN: 'O' },
    { mov: ['8', '4', '5', '6'], k: ['Numpad8', 'Numpad5', 'Numpad4', 'Numpad6'], acc: ['Numpad0'], accN: '0', nota: 'teclado numérico' }
  ];
  const NADA = { x: 0, y: 0, a: false, ap: false };
  function entrada(jug, dom) {
    const hum = jug.filter(j => j.humano), down = new Set(), est = jug.map(() => ({ ap: false, tx: 0, ty: 0, ta: false, px: 0, py: 0, pa: false, pad: false })), quita = [], esq = jug.map(() => []), antes = [];
    const on = (t, ev, f, op) => { t.addEventListener(ev, f, op); quita.push(() => t.removeEventListener(ev, f, op)); };
    // con una sola persona valen WASD y también las flechas
    hum.forEach((j, h) => { esq[j.i] = hum.length === 1 ? [ESQ[0], ESQ[1]] : [ESQ[h]]; });
    const mias = new Set(['Space', 'Enter', 'NumpadEnter']); esq.forEach(l => l.forEach(q => [...q.k, ...q.acc].forEach(c => mias.add(c))));
    let conf = null, confT = 0, tac = false;
    const confirmar = () => { if (conf && performance.now() >= confT) { const f = conf; conf = null; f(); } };
    on(window, 'keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (mias.has(e.code)) e.preventDefault();
      if (e.repeat) return; down.add(e.code);
      jug.forEach(j => { if (esq[j.i].some(q => q.acc.includes(e.code))) est[j.i].ap = true; });
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') confirmar();
    });
    on(window, 'keyup', e => down.delete(e.code));
    on(window, 'blur', () => down.clear());

    const pads = () => { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected); } catch (e) { return []; } };
    // Se llama en cada cuadro: lee los mandos (el primero es de la primera persona, y así).
    function pulso() {
      if (!hum.length) return; const l = pads();
      hum.forEach((j, h) => {
        const p = l[h], s = est[j.i]; s.pad = !!p; if (!p) { s.px = s.py = 0; s.pa = false; antes[h] = false; return; }
        let x = p.axes[0] || 0, y = p.axes[1] || 0; if (Math.hypot(x, y) < .25) x = y = 0;
        const B = k => !!(p.buttons[k] && p.buttons[k].pressed);
        if (B(14)) x -= 1; if (B(15)) x += 1; if (B(12)) y -= 1; if (B(13)) y += 1;
        const a = B(0) || B(1) || B(2) || B(3); if (a && !antes[h]) { s.ap = true; confirmar(); } antes[h] = a; s.px = x; s.py = y; s.pa = a;
      });
    }
    // Lo que quiere hacer el jugador i: x, y entre -1 y 1 (y hacia abajo de la pantalla), a = botón apretado, ap = lo acaba de apretar.
    function leer(i) {
      const j = jug[i], s = est[i]; if (!j.humano) return NADA;
      let x = s.tx + s.px, y = s.ty + s.py, a = s.ta || s.pa;
      for (const q of esq[i]) { if (down.has(q.k[0])) y -= 1; if (down.has(q.k[1])) y += 1; if (down.has(q.k[2])) x -= 1; if (down.has(q.k[3])) x += 1; if (q.acc.some(c => down.has(c))) a = true; }
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      const ap = s.ap; s.ap = false; return { x, y, a, ap };
    }

    // Dedos: arrastrar en tu mitad de la pantalla mueve; el botón redondo es la acción. Solo para 1 o 2 personas.
    const toques = new Map(), palos = [];
    function armaTactil() {
      if (tac) return; tac = true;
      hum.slice(0, 2).forEach((j, h) => {
        const p = el('div', 'mn-palo', null, dom); el('i', null, null, p); p.hidden = true; p.style.setProperty('--c', j.col); palos[h] = p;
        const b = el('button', 'mn-emb mn-emb' + (hum.length === 1 ? 1 : h), null, dom); b.type = 'button'; b.style.setProperty('--c', j.col); b.setAttribute('aria-label', 'Acción de ' + j.n); el('i', null, null, b);
        on(b, 'touchstart', e => { e.preventDefault(); e.stopPropagation(); est[j.i].ap = true; est[j.i].ta = true; }, { passive: false });
        on(b, 'touchend', e => { e.preventDefault(); e.stopPropagation(); est[j.i].ta = false; }, { passive: false });
      });
    }
    on(window, 'touchstart', e => {
      if (!hum.length) return; armaTactil();
      const r = dom.getBoundingClientRect();
      for (const t of e.changedTouches) {
        if (t.target && t.target.closest && t.target.closest('button, .mn-caja, .mn-res')) continue;
        const h = hum.length > 1 && (t.clientX - r.left) / r.width > .5 ? 1 : 0, j = hum[h]; if (!j || h > 1) continue;
        if ([...toques.values()].some(q => q.h === h)) continue;
        toques.set(t.identifier, { h, j, x0: t.clientX, y0: t.clientY });
        const p = palos[h]; if (p) { p.hidden = false; p.style.left = (t.clientX - r.left) + 'px'; p.style.top = (t.clientY - r.top) + 'px'; p.firstChild.style.transform = 'translate(0px, 0px)'; }
      }
    }, { passive: true });
    on(window, 'touchmove', e => {
      for (const t of e.changedTouches) {
        const q = toques.get(t.identifier); if (!q) continue;
        let x = (t.clientX - q.x0) / 46, y = (t.clientY - q.y0) / 46; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
        est[q.j.i].tx = x; est[q.j.i].ty = y; const p = palos[q.h]; if (p) p.firstChild.style.transform = `translate(${(x * 26).toFixed(1)}px, ${(y * 26).toFixed(1)}px)`;
      }
    }, { passive: true });
    const suelta = e => { for (const t of e.changedTouches) { const q = toques.get(t.identifier); if (!q) continue; toques.delete(t.identifier); est[q.j.i].tx = est[q.j.i].ty = 0; if (palos[q.h]) palos[q.h].hidden = true; } };
    on(window, 'touchend', suelta); on(window, 'touchcancel', suelta);

    return {
      leer, pulso, humanos: hum.length,
      // f se llama una sola vez cuando alguien confirma (Enter, Espacio o botón del mando); `tras` = milisegundos de espera para no confirmar sin querer
      confirma(f, tras = 0) { conf = f; confT = performance.now() + tras; },
      limpia() { est.forEach(s => { s.ap = false; }); },
      textos(i) { return { esq: esq[i].map(q => ({ mov: q.mov, acc: q.accN, nota: q.nota })), pad: est[i].pad || pads().length > jug.filter(j => j.humano).indexOf(jug[i]), tactil: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && jug.filter(j => j.humano).indexOf(jug[i]) < 2 }; },
      cierra() { quita.forEach(f => f()); down.clear(); toques.clear(); conf = null; }
    };
  }

  /* ---------- sonido: todo se fabrica aquí, sin archivos ---------- */
  let AC = null, RU = null;
  function audio(mudo) {
    const o = { mudo: !!mudo };
    const ctx = () => {
      if (o.mudo) return null; const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      if (!AC) { try { AC = new C(); } catch (e) { return null; } }
      if (AC.state === 'suspended') AC.resume().catch(() => {});
      return AC;
    };
    // Un tono que va de f0 a f1 hertz.
    o.tono = (f0, f1, dur, tipo = 'sine', vol = .16, t0 = 0) => {
      const a = ctx(); if (!a) return; const t = a.currentTime + t0, os = a.createOscillator(), g = a.createGain();
      os.type = tipo; os.frequency.setValueAtTime(f0, t); if (f1 !== f0) os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
      os.connect(g); g.connect(a.destination); os.start(t); os.stop(t + dur + .04);
    };
    // Un soplido o golpe de ruido; el filtro va de f0 a f1 hertz.
    o.ruido = (dur, f0, f1, vol = .16, q = .8, t0 = 0) => {
      const a = ctx(); if (!a) return;
      if (!RU || RU.sampleRate !== a.sampleRate) { RU = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = RU.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const t = a.currentTime + t0, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = RU; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
      s.connect(f); f.connect(g); g.connect(a.destination); s.start(t, Math.random() * .5); s.stop(t + dur + .04);
    };
    o.notas = (fs, paso = .12, tipo = 'triangle', vol = .15) => fs.forEach((f, i) => o.tono(f, f, i === fs.length - 1 ? paso * 3 : paso * 1.3, tipo, vol, i * paso));
    o.cierra = () => {};
    return o;
  }

  /* ---------- pantallas: tarjeta de inicio, cuenta, marcador, avisos y resultado ---------- */
  function pantallas(dom, jug, ent, son, prueba) {
    const hayHum = jug.some(j => j.humano), u = {};
    if (prueba) { const ya = () => Promise.resolve(); return { intro: ya, cuenta: ya, resultado: ya, flash: ya, aviso() {}, hud: () => ({ fuera() {}, carga() {}, quita() {} }), etiquetas: () => () => {} }; }

    // o = { titulo, regla, accion (qué hace el botón, en una palabra), pista }
    u.intro = o => new Promise(ok => {
      const v = el('div', 'mn-velo', null, dom), c = el('div', 'mn-caja', null, v); let hecho = false;
      el('span', 'mn-tag', 'Minijuego', c); el('h2', 'mn-tit', o.titulo, c); el('p', 'mn-regla', o.regla, c);
      const l = el('div', 'mn-ctrls' + (jug.length > 2 ? ' mn-dos' : ''), null, c);
      jug.forEach(j => {
        const f = el('div', 'mn-ctrl', null, l); f.style.setProperty('--c', j.col); el('b', 'mn-quien', j.n, f);
        const d = el('div', 'mn-teclas', null, f);
        if (!j.humano) { el('span', 'mn-maq', 'Máquina', d); return; }
        const t = ent.textos(j.i), fila = () => el('div', 'mn-fila', null, d); if (t.tactil) f.classList.add('mn-tac');
        let r = fila(); el('span', 'mn-dedo', 'arrastra el dedo', r); t.esq.forEach((q, k) => { if (k) el('span', 'mn-o', 'o', r); const gk = el('span', 'mn-grupo', null, r); q.mov.forEach(m => el('kbd', 'mn-k', m, gk)); }); el('span', 'mn-que', 'moverte', r);
        r = fila(); el('span', 'mn-dedo mn-dbot', 'toca el botón', r); t.esq.forEach((q, k) => { if (k) el('span', 'mn-o', 'o', r); el('kbd', 'mn-k mn-kl', q.acc, r); }); el('span', 'mn-que', o.accion || 'acción', r);
        const notas = []; if (t.esq[0].nota) notas.push(t.esq[0].nota); if (t.pad) notas.push('o tu mando: palanca y botón A'); if (t.tactil) notas.push('o con el dedo: arrastra y toca el botón');
        // cada nota va en su pedacito (el texto entero queda igual); la del dedo (mn-nt) se esconde en el celular porque ahí ya la dicen las filas
        if (notas.length) { const nd = el('div', 'mn-nota', null, d); notas.forEach((x, k) => el('span', t.tactil && k === notas.length - 1 ? 'mn-nt' : null, (k ? ' · ' : '') + x, nd)); }
      });
      if (o.pista) el('p', 'mn-pista', o.pista, c);
      // si el minijuego reescribió la nota del dedo, en el celular esa nota queda sola: que no empiece con «o con el dedo»
      if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) requestAnimationFrame(() => c.querySelectorAll('.mn-tac .mn-nota').forEach(n => { if (!n.querySelector('.mn-nt')) n.textContent = n.textContent.replace(/(^|· )o con el dedo: /, '$1Con el dedo: '); }));
      const b = el('button', 'mn-btn', hayHum ? '¡Listos!' : 'Empezando…', c); b.type = 'button';
      const fin = () => { if (hecho) return; hecho = true; son.tono(520, 780, .12, 'triangle', .12); v.classList.add('mn-sale'); setTimeout(() => v.remove(), 280); ok(); };
      if (!hayHum) { b.disabled = true; setTimeout(fin, o.espera || 2400); } else { b.onclick = fin; ent.confirma(fin, 500); }
    });

    u.cuenta = () => new Promise(ok => {
      const n = el('div', 'mn-num', null, dom), pasos = ['3', '2', '1', '¡Ya!']; let k = 0;
      const sig = () => {
        if (k === 4) { n.remove(); return; }
        n.textContent = pasos[k]; n.classList.remove('mn-pop'); void n.offsetWidth; n.classList.add('mn-pop'); n.classList.toggle('mn-ya', k === 3);
        if (k < 3) son.tono(440, 440, .16, 'triangle', .14); else { son.tono(660, 990, .32, 'triangle', .18); ok(); }
        k++; setTimeout(sig, k === 4 ? 650 : 760);
      };
      sig();
    });

    // Marcador de arriba: una ficha por jugador con su barra de carga.
    u.hud = () => {
      const h = el('div', 'mn-hud', null, dom), cs = jug.map(j => {
        const c = el('div', 'mn-chip', null, h); c.style.setProperty('--c', j.col); el('i', 'mn-pto', null, c); el('b', null, j.n, c);
        const lug = el('span', 'mn-lug', '', c), bar = el('span', 'mn-bar', null, c), rel = el('i', null, null, bar); return { c, lug, rel, k: -1 };
      });
      return {
        fuera(i, lugar) { cs[i].c.classList.add('mn-out'); cs[i].lug.textContent = lugar + '.º'; },
        carga(i, k) { k = Math.round(clamp(k, 0, 1) * 25) / 25; const c = cs[i]; if (c.k !== k) { c.k = k; c.rel.style.transform = 'scaleX(' + k + ')'; c.c.classList.toggle('mn-cargada', k >= 1); } },
        quita() { h.remove(); }
      };
    };
    // Nombres que siguen a cada muñeco: pon(i, x, y, visible) con x, y en pixeles de la capa.
    u.etiquetas = () => {
      const ls = jug.map(j => { const e = el('div', 'mn-nom', j.n, dom); e.style.setProperty('--c', j.col); e.hidden = true; return e; });
      return (i, x, y, vis) => { const e = ls[i]; if (!vis) { if (!e.hidden) e.hidden = true; return; } if (e.hidden) e.hidden = false; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; };
    };
    let av = null, avT = 0;
    u.aviso = (txt, col, ms = 1500) => {
      if (!av) av = el('div', 'mn-aviso', null, dom);
      av.textContent = txt; av.style.setProperty('--c', col || '#43342c'); av.hidden = false; av.classList.remove('mn-pop'); void av.offsetWidth; av.classList.add('mn-pop');
      clearTimeout(avT); avT = setTimeout(() => { av.hidden = true; }, ms);
    };
    // Destello blanco para cambiar de escena: la promesa se cumple cuando la pantalla está en blanco.
    u.flash = () => new Promise(ok => { const f = el('div', 'mn-flash', null, dom); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('mn-on'))); setTimeout(() => { ok(); f.classList.remove('mn-on'); setTimeout(() => f.remove(), 480); }, 400); });

    // orden = índices del 1.º al último. o.nota(i, puesto) puede dar un texto corto por jugador.
    u.resultado = (orden, o = {}) => new Promise(ok => {
      const r = el('div', 'mn-res', null, dom), g = jug[orden[0]]; let hecho = false;
      const t = el('h2', 'mn-gana', '¡' + g.n + ' gana!', r); t.style.setProperty('--c', g.col);
      const ol = el('ol', 'mn-lista', null, r);
      orden.forEach((i, k) => { const li = el('li', k === 0 ? 'mn-1' : null, null, ol); li.style.setProperty('--c', jug[i].col); el('span', 'mn-pos', (k + 1) + '.º', li); el('i', 'mn-pto', null, li); el('b', null, jug[i].n, li); if (o.nota) el('em', null, o.nota(i, k), li); });
      const b = el('button', 'mn-btn', 'Continuar', r); b.type = 'button';
      const fin = () => { if (hecho) return; hecho = true; ok(); };
      b.onclick = fin; ent.confirma(fin, 900); if (!hayHum) setTimeout(fin, o.espera || 4200);
    });
    return u;
  }

  /* ---------- efectos y piezas de escenario que sirven a cualquier minijuego ---------- */
  // Bolitas de colores que saltan y se apagan (chispas, salpicaduras, confeti). Una sola malla para todas.
  function chispas(esc, n = 220) {
    const geo = new T.SphereGeometry(1, 8, 6), mat = new T.MeshBasicMaterial({ color: '#ffffff' }), im = new T.InstancedMesh(geo, mat, n), d = new T.Object3D(), c = new T.Color(), ps = [];
    im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); d.scale.setScalar(0); d.updateMatrix();
    for (let i = 0; i < n; i++) { ps.push({ v: 0 }); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.set('#ffffff')); }
    esc.add(im); let k = 0, vivas = 0;
    // o = { n, col (color o lista), vel, arriba, disp (qué tan abiertas salen, 0..1), tam, vida, g, plano (confeti) }
    function emite(x, y, z, o) {
      const cols = Array.isArray(o.col) ? o.col : [o.col || '#ffffff'];
      for (let i = 0; i < (o.n || 8); i++) {
        const p = ps[k], a = Math.random() * PI * 2, v = (o.vel || 3) * (.45 + Math.random() * .75), dsp = o.disp == null ? 1 : o.disp;
        p.x = x + (o.rx || 0) * (Math.random() - .5); p.y = y; p.z = z + (o.rx || 0) * (Math.random() - .5);
        p.vx = Math.cos(a) * v * dsp + (o.dx || 0); p.vz = Math.sin(a) * v * dsp + (o.dz || 0); p.vy = (o.arriba == null ? 3 : o.arriba) * (.6 + Math.random() * .7);
        p.g = o.g == null ? 14 : o.g; p.tam = (o.tam || .12) * (.6 + Math.random() * .8); p.vida = p.v = (o.vida || .7) * (.7 + Math.random() * .6); p.plano = !!o.plano; p.giro = Math.random() * 6;
        im.setColorAt(k, c.set(cols[Math.floor(Math.random() * cols.length)])); k = (k + 1) % n;
      }
      im.instanceColor.needsUpdate = true;
    }
    function tick(dt) {
      let algo = false;
      for (let i = 0; i < n; i++) {
        const p = ps[i]; if (p.v <= 0) continue; algo = true; p.v -= dt;
        if (p.v <= 0) { d.scale.setScalar(0); d.position.set(0, -999, 0); d.rotation.set(0, 0, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); continue; }
        p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.plano) { const f = Math.exp(-1.6 * dt); p.vx *= f; p.vz *= f; if (p.vy < -2.2) p.vy = -2.2; }
        const s = p.tam * Math.min(1, p.v / p.vida * 2.5);
        d.position.set(p.x, p.y, p.z); if (p.plano) { d.scale.set(s, s * .25, s * 1.5); d.rotation.set(p.giro + p.v * 7, p.giro, p.v * 5); } else { d.scale.setScalar(s); d.rotation.set(0, 0, 0); }
        d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      }
      if (algo || vivas) im.instanceMatrix.needsUpdate = true; vivas = algo;
    }
    return { emite, tick, im, cierra() { geo.dispose(); mat.dispose(); im.dispose(); } };
  }
  // Cielo: una bola enorme pintada por dentro. Va del color de arriba al del horizonte y, hacia abajo, al del fondo
  // (por si la cámara mira desde lo alto). Hay que moverla con la cámara.
  function cielo(arriba, horizonte, abajo, R = 420) {
    const g = new T.SphereGeometry(R, 32, 24), p = g.attributes.position, cs = [], a = new T.Color(arriba), h = new T.Color(horizonte), b = new T.Color(abajo || horizonte), q = new T.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / R; q.copy(h).lerp(y >= 0 ? a : b, Math.pow(Math.min(1, Math.abs(y) * (y >= 0 ? 1 : 1.6)), .55)); cs.push(q.r, q.g, q.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false })); m.renderOrder = -10; m.frustumCulled = false; return m;
  }
  // Nube de juguete: varias bolas blancas juntas.
  function nube(K, s = 1, c = '#ffffff') {
    const g = new T.Group(), o = { raw: true, mate: 1 };
    for (const [x, y, z, r] of [[0, 0, 0, 1], [1.05, -.12, .1, .78], [-1.05, -.1, -.1, .74], [.45, .34, -.25, .7], [-.5, .28, .25, .62], [1.8, -.3, 0, .46], [-1.75, -.28, .05, .44]]) { const b = K.E(r * 1.15, r * .82, r, c, o); b.position.set(x, y, z); b.receiveShadow = false; g.add(b); }
    g.scale.setScalar(s); return g;
  }
  // De un punto del mundo a pixeles de la capa. Devuelve [x, y, se ve].
  const v3 = new T.Vector3();
  function aPantalla(x, y, z, cam, w, h) { v3.set(x, y, z).project(cam); return [(v3.x * .5 + .5) * w, (-v3.y * .5 + .5) * h, v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1]; }
  // Suelta de la tarjeta gráfica todo lo que cuelga de un objeto.
  /* ---------- encuadre (ver arriba, en la cabecera) ---------- */
  function encuadre(cam, pts, o = {}) {
    const az = o.az || 0, el = o.el == null ? .9 : o.el, W = o.W || innerWidth || 1, H = o.H || innerHeight || 1, mg = o.margen || {};
    const fov = o.fov || cam.fov, tY = Math.tan(fov * PI / 360), tX = tY * W / H;
    const ce = Math.cos(el), se = Math.sin(el), D = [Math.sin(az) * ce, se, Math.cos(az) * ce], R = [Math.cos(az), 0, -Math.sin(az)];
    const U = [D[1] * R[2] - D[2] * R[1], D[2] * R[0] - D[0] * R[2], D[0] * R[1] - D[1] * R[0]];
    // zona libre en coordenadas de pantalla (-1..1); si los márgenes se comen casi todo, se deja al menos un 40 %
    let x0 = -1 + 2 * (mg.izq || 0) / W, x1 = 1 - 2 * (mg.der || 0) / W, y0 = -1 + 2 * (mg.aba || 0) / H, y1 = 1 - 2 * (mg.arr || 0) / H;
    if (x1 - x0 < .8) { const c = (x0 + x1) / 2; x0 = c - .4; x1 = c + .4; } if (y1 - y0 < .8) { const c = (y0 + y1) / 2; y0 = c - .4; y1 = c + .4; }
    const A = pts.map(p => [p[0] * R[0] + p[1] * R[1] + p[2] * R[2], p[0] * U[0] + p[1] * U[1] + p[2] * U[2], p[0] * D[0] + p[1] * D[1] + p[2] * D[2]]);
    let cMax = -1e9; for (const a of A) cMax = Math.max(cMax, a[2]);
    // para una distancia d: el corrimiento lateral (k = 0) o vertical (k = 1) que deja todo adentro, o null si no cabe
    const rango = (d, k, lo, hi, t) => { let a = -1e9, b = 1e9; for (const q of A) { const z = (d - q[2]) * t; a = Math.max(a, q[k] - hi * z); b = Math.min(b, q[k] - lo * z); } return a <= b ? [a, b] : null; };
    const dMin = (k, lo, hi, t) => { let a = cMax + .3, b = a + 10; while (!rango(b, k, lo, hi, t) && b < 1e5) b *= 2; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (rango(m, k, lo, hi, t)) b = m; else a = m; } return b; };
    let d = Math.max(dMin(0, x0, x1, tX), dMin(1, y0, y1, tY));
    const rx = rango(d, 0, x0, x1, tX), ry = rango(d, 1, y0, y1, tY), ox = (rx[0] + rx[1]) / 2, oy = (ry[0] + ry[1]) / 2;
    let x = R[0] * ox + U[0] * oy, y = R[1] * ox + U[1] * oy, z = R[2] * ox + U[2] * oy;
    // se corre el punto que se mira a lo largo de la vista hasta el alto pedido (la imagen no cambia)
    // (o.z en vez de o.y: hasta esa profundidad, para cámaras casi de frente)
    if (o.z != null && Math.abs(D[2]) > .05) { const t = (z - o.z) / D[2]; if (d + t > 1) { x -= D[0] * t; y -= D[1] * t; z -= D[2] * t; d += t; } }
    else { const yM = o.y == null ? 0 : o.y; if (se > .05) { const t = (y - yM) / se; if (d + t > 1) { x -= D[0] * t; y -= D[1] * t; z -= D[2] * t; d += t; } } }
    return { x, y, z, d, az, el };
  }
  let sonda = null;
  function margenes(dom, o = {}) {
    if (typeof document === 'undefined') return { arr: 0, aba: 0, izq: 0, der: 0 };
    if (!sonda) { sonda = document.createElement('div'); sonda.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; }
    if (!sonda.isConnected) document.body.appendChild(sonda);
    const cs = getComputedStyle(sonda), px = v => parseFloat(v) || 0, ex = o.extra || {};
    const m = { arr: Math.max(8, px(cs.paddingTop)), aba: Math.max(8, px(cs.paddingBottom)), izq: Math.max(6, px(cs.paddingLeft)), der: Math.max(6, px(cs.paddingRight)) };
    const r = dom && dom.getBoundingClientRect ? dom.getBoundingClientRect() : { top: 0, left: 0, width: innerWidth, height: innerHeight };
    const W = r.width || innerWidth, H = r.height || innerHeight;
    if (dom && dom.querySelectorAll) for (const e of dom.querySelectorAll(o.hud || '.mn-hud')) { if (e.hidden || !e.offsetParent) continue; const b = e.getBoundingClientRect(); if (b.height > 0 && b.top - r.top < H * .4) m.arr = Math.max(m.arr, b.bottom - r.top + 6); }
    const tac = o.tactil == null ? 0 : +o.tactil;
    if (tac > 0 && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) {
      const bot = 84 + Math.max(18, px(cs.paddingBottom)) + 8;   // .mn-emb: 84 px y su separación del borde
      if (W < H * 1.05) m.aba = Math.max(m.aba, bot); else { m.der = Math.max(m.der, 84 + 22 + 8); if (tac > 1) m.izq = Math.max(m.izq, 84 + 22 + 8); }
    }
    for (const k of ['arr', 'aba', 'izq', 'der']) m[k] += ex[k] || 0;
    return m;
  }
  const forma = (w, h) => clamp((w / h - 1 / 1.9) / (1.5 - 1 / 1.9), 0, 1);
  const mezcla = (a, b, k) => a + (b - a) * k;
  const gira = (x, y, az) => { const c = Math.cos(az), s = Math.sin(az); return [x * c + y * s, -x * s + y * c]; };

  /* libera lo que una escena dejó en la tarjeta gráfica (también el mapa de sombras de cada luz, que es lo más pesado) */
  function suelta(o) { o.traverse(m => { if (m.isLight && m.dispose) m.dispose(); if (m.geometry) m.geometry.dispose(); const ms = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; ms.forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); }); }

  // Lo del celular en la presentación y la perilla del dedo. Va aquí (y no en minis.css) para que llegue junto con este archivo.
  // En pantalla táctil (pointer: coarse, como .solo-tactil del tablero) las filas muestran «arrastra el dedo» y «toca el botón» en vez de
  // las teclas. Si el minijuego reescribió la nota para explicar su propio control táctil (ya no tiene .mn-nt), se esconden las filas y
  // la nota pasa al frente. Si el navegador no entiende :has, se queda todo como antes (con teclas).
  const CSS_TAC = `
.mn-dedo { display: none; }
@media (pointer: coarse) {
  .mn-tac:has(.mn-nt) .mn-fila > .mn-k, .mn-tac:has(.mn-nt) .mn-fila > .mn-grupo, .mn-tac:has(.mn-nt) .mn-fila > .mn-o, .mn-tac:has(.mn-nt) .mn-nt, .mn-tac:not(:has(.mn-nt)) .mn-fila { display: none; }
  .mn-tac:has(.mn-nt) .mn-dedo { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 11px 0 7px; border-radius: 99px; background: #fff8ef; border: 1.5px solid #e2cfbf; box-shadow: 0 2px 0 #e2cfbf; font-size: 13.5px; font-weight: 700; color: var(--ink); white-space: nowrap; }
  .mn-dedo::before { content: ''; width: 16px; height: 16px; box-sizing: border-box; border-radius: 50%; border: 2.5px solid var(--c); background: radial-gradient(circle, var(--c) 0 2.5px, transparent 3px); }
  .mn-dbot::before { background: var(--c); border-color: #fff; box-shadow: 0 0 0 1.5px var(--c); }
  .mn-tac:not(:has(.mn-nt)) .mn-nota { font-size: 14px; font-weight: 700; color: var(--ink); }
}
.mn-palo { width: 84px; height: 84px; margin: -42px 0 0 -42px; border-width: 3px; border-color: rgba(255, 255, 255, .5); background: rgba(255, 255, 255, .08); }
.mn-palo i { width: 36px; height: 36px; margin: -18px 0 0 -18px; border-width: 2.5px; opacity: .72; }`;
  function hojaTac() { if (typeof document === 'undefined' || document.getElementById('mn-tac-css')) return; const h = document.createElement('style'); h.id = 'mn-tac-css'; h.textContent = CSS_TAC; document.head.appendChild(h); }

  function abre(id, o) {
    hojaTac();
    const def = reg[id]; if (!def) throw new Error('No existe el minijuego "' + id + '"');
    const jug = gente(o.jugadores), dom = el('div', 'mn', null, o.capa), K = KIT.make(KIT.estilo(22)), son = audio(o.mudo || o.prueba || o.demo), ent = entrada(jug, dom), ui = pantallas(dom, jug, ent, son, !!(o.prueba || o.demo));
    const X = { T, renderer: o.renderer, jug, K, env: o.renderer ? env(o.renderer) : null, dom, ui, ent, son, nivel: o.nivel == null ? 1 : clamp(o.nivel | 0, 0, 2), prueba: !!o.prueba, demo: !!o.demo, figura: j => figura(K, j) };   // prueba = sin dibujar nada (para simular); demo = se ve pero sin pantallas ni sonido
    const g = def.crea(X); let cerrado = false;
    const ctl = {
      id, escena: g.escena, camara: g.camara, fin: g.fin, dev: g.dev,
      tam(w, h) { if (w > 0 && h > 0) g.tam(w, h); },
      tick(dt) { if (cerrado) return; ent.pulso(); g.tick(dt); },
      cierra() { if (cerrado) return; cerrado = true; g.cierra(); ent.cierra(); son.cierra(); K.dispose(); dom.remove(); }
    };
    const r = o.capa.getBoundingClientRect(); ctl.tam(r.width || innerWidth, r.height || innerHeight);
    return ctl;
  }

  return { lista, registra, abre, env, chispas, cielo, nube, aPantalla, suelta, clamp, angdif, el, encuadre, margenes, forma, mezcla, gira };
})();
