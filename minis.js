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

   Equipos (2 contra 2 y 1 contra 3):
     MINI.registra({ ..., formatos: ['libre', '2v2', '1v3'] })   qué formatos acepta (por defecto ['libre']).
     MINI.formatos(id) → esa lista;  MINI.lista[k] = { id, n, d, formatos }.
     MINI.abre(id, { ..., formato: 'libre' | '2v2' | '1v3', equipo: [0, 1, 1, 0], solo })
         equipo = 0 o 1 por jugador. En 2v2 van dos y dos (si falta o no cuadra: [0, 0, 1, 1]). En 1v3 el que va solo es el único
         del equipo 0 (sale de `solo`, o del que quedó solo en `equipo`; si no, el jugador 0). Los equipos piden 4 jugadores y
         que el minijuego acepte ese formato; si no, se juega libre (y se avisa en la consola). ctl.formato, ctl.equipo y
         ctl.solo dicen lo que se juega de verdad.
     Dentro de crea(X):  X.formato ('libre' | '2v2' | '1v3'),  X.equipo[i] (0 o 1; en libre cada quien es su propio equipo:
         [0, 1, 2, 3]),  X.solo (índice del que va solo en 1v3; si no, null),  X.jug[i].eq (= X.equipo[i]).
     fin sigue dando el orden completo, del 1.º al último: en equipos, primero todos los del equipo ganador (del mejor al peor).
     El tablero lee al ganador como el equipo de orden[0].  MINI.ordenEquipos(puntos, equipo) arma ese orden: gana la suma
     del equipo; si empatan, el equipo con el mejor jugador; si no, al azar.
     Colores y nombres de los equipos (para que sean los mismos del tablero): MINI.abre(id, { ..., equipos: [{ n, col }, { n, col }] })
         equipos[e] es el equipo e de `equipo` (col = '#rrggbb'; n opcional: si no viene, «Equipo» + el color: «Equipo verde»…, y en 1 contra 3
         «Va solo»/«Los tres»). Sin equipos: azul y rojo. En 1 contra 3 el que va solo pasa a ser el equipo 0: si en `equipo` venía
         como 1, sus colores se dan vuelta con él (no hay que hacer nada). ctl.equipos y X.equipos = [{ n, col, suave, borde }] ya
         arreglados; MINI.EQUIPOS[e] también los trae mientras el juego está abierto (al cerrar vuelve al azul y rojo).
         En CSS, la capa del minijuego trae --e0 / --e1 (color), --e0s (fondo suave), --e0b (borde), --e0r ("r, g, b") y --e0o (oscuro).
     La tarjeta de inicio, el marcador compartido (ui.hud) y el resultado ya muestran los equipos.

   Práctica y vista previa (las hace este archivo; el tablero no se entera: abre una vez, dibuja ctl.escena/ctl.camara en cada
   cuadro, que pueden cambiar por dentro, y recibe un solo orden en ctl.fin):
     X.practica === true  es una práctica: juega normal; nada de lo que pase cuenta. La tarjeta de inicio tiene «Practicar»
         (tecla P, botón Y o Back del mando). La práctica no tiene tarjeta (ui.intro se cumple de una), su ui.cuenta es solo
         «¡Ya!», su ui.resultado no se muestra, y lleva una píldora «PRÁCTICA · ¡Ya entendí!» (tecla P, Start o Back del mando)
         arriba al centro, justo debajo de lo que el minijuego tenga arriba (MINI.margenes la cuenta en .arr; los avisos bajan). Termina con ese botón, a los ~20 s
         o cuando su fin se cumple, y empieza el juego de verdad con un crea(X) nuevo (sin tarjeta, directo a la cuenta).
         ctl.practica dice si está en práctica. Hay que aguantar crear, cerrar y volver a crear sin dejar nada (DOM, estilos,
         memoria de la tarjeta gráfica).
     X.demo === true  (sin personas, sin pantallas, sin sonido) es también lo que corre en la ventanita de la tarjeta de inicio:
         otro lienzo chico (16:10, ~40 % de la tarjeta; arriba del texto en celular parado), a ~30 cuadros por segundo y con
         pocos puntos; con el mismo formato y equipos, y todos como máquinas. Tiene que verse bien chico, mostrar acción antes
         de ~1 s y durar al menos ~15 s (cuando su fin se cumple, vuelve a empezar). Ahí MINI.margenes da casi 0: no hay marcador.
         Si su crea o su tick revientan, la ventanita se esconde y la tarjeta queda como antes.
     registra({ ..., practica: false }) quita «Practicar»; registra({ ..., vista: false }) quita la ventanita.
     MINI.abre(id, { ..., sinPractica: true, sinVista: true }) hace lo mismo desde quien abre.
     X.ent.atajo(f, botones) llama f una vez con la tecla P o esos botones del mando (lo usan la tarjeta y la práctica).
     Tarjeta de inicio: .mn-caja > .mn-cuerpo (se desliza: cabecera con ventanita, leyendas, controles, pista) + .mn-botones
     (siempre fuera del cuerpo: nada queda debajo de ellos; si sobra contenido, el borde de abajo del cuerpo se desvanece).
     Lo que un minijuego pegue después de .mn-regla pasa a ir debajo de la cabecera; las filas .mn-ctrl siguen en el orden
     de los jugadores.

   Palanca táctil: el aro que sale al arrastrar el dedo aparece solo si el minijuego lee x o y de X.ent.leer(i). Para decirlo
     de antemano: registra({ ..., palanca: false }) (solo botones) o X.ent.palanca(false | true | null = adivinar).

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

  const FORMATOS = ['libre', '2v2', '1v3'];
  // Equipos: el 0 azulado y el 1 rojizo (cada jugador sigue con su propio color). En 1 contra 3 el 0 es el que va solo.
  const EQ0 = [{ n: 'Equipo azul', col: '#2f7de1', suave: '#e6f0ff', borde: '#b9d3f7' }, { n: 'Equipo rojo', col: '#e5484d', suave: '#ffe9e7', borde: '#f6c2bd' }];
  const EQUIPOS = EQ0.map(e => Object.assign({}, e));   // mientras hay un minijuego abierto trae los colores de ese juego
  // Colores y nombres de los equipos (o.equipos = [{ n, col }, { n, col }]; lo que falte, el azul y el rojo de siempre).
  // suave (fondo) y borde salen del color si no vienen. n: null = el nombre de siempre («Equipo azul» o, en 1 contra 3, «Va solo»/«Los tres»).
  const rgbDe = c => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || '').trim()); if (!m) return null; let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); return [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16)); };
  const hex = v => '#' + v.map(x => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')).join('');
  const conBlanco = (v, k) => hex(v.map(x => x + (255 - x) * k));
  // nombre del color (para «Equipo verde» si el tablero manda el color sin nombre)
  function nombreColor([r, g, b]) {
    const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m;
    if (d < 30) return M > 200 ? 'blanco' : M < 70 ? 'negro' : 'gris';
    let h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
    return h < 15 || h >= 345 ? (r > 200 && b > 110 ? 'rosado' : 'rojo') : h < 35 ? 'naranja' : h < 70 ? 'amarillo' : h < 165 ? 'verde' : h < 200 ? 'celeste' : h < 250 ? 'azul' : h < 290 ? 'morado' : 'rosado';
  }
  function equiposDe(q) {
    return [0, 1].map(e => {
      const d = EQ0[e], a = Array.isArray(q) && q[e] && typeof q[e] === 'object' ? q[e] : {}, v = rgbDe(a.col);
      const col = v ? hex(v) : d.col, w = v || rgbDe(d.col);
      return { nP: typeof a.n === 'string' && a.n.trim() ? a.n.trim() : null, n: typeof a.n === 'string' && a.n.trim() ? a.n.trim() : v ? 'Equipo ' + nombreColor(v) : null, col, suave: v ? conBlanco(w, .88) : d.suave, borde: v ? conBlanco(w, .62) : d.borde, fondo: conBlanco(w, .93), rgb: w.join(', '), osc: hex(w.map(x => x * .45)) };
    });
  }
  // las variables CSS de los equipos van en la capa del minijuego (tarjeta, marcador y resultado las usan)
  const pintaEquipos = (dom, EQ) => EQ.forEach((q, e) => { const st = dom.style; st.setProperty('--e' + e, q.col); st.setProperty('--e' + e + 's', q.suave); st.setProperty('--e' + e + 'b', q.borde); st.setProperty('--e' + e + 'f', q.fondo); st.setProperty('--e' + e + 'r', q.rgb); st.setProperty('--e' + e + 'o', q.osc); });
  const formatosDe = def => { const f = (Array.isArray(def.formatos) ? def.formatos : []).filter(x => FORMATOS.includes(x)); return f.length ? f : ['libre']; };
  function registra(def) {
    const fs = formatosDe(def), e = lista.find(x => x.id === def.id);
    if (e) Object.assign(e, { n: def.n, d: def.d, formatos: fs }); else lista.push({ id: def.id, n: def.n, d: def.d, formatos: fs });
    reg[def.id] = def;
  }
  const formatos = id => reg[id] ? formatosDe(reg[id]).slice() : [];
  // Qué formato se juega de verdad y quién va con quién. Los equipos necesitan 4 jugadores y que el minijuego los acepte;
  // si no, se juega libre. En libre cada quien es su propio equipo (0, 1, 2, 3), así «mismo equipo» = «es él mismo».
  function arreglaFormato(def, o, n) {
    let f = FORMATOS.includes(o.formato) ? o.formato : 'libre';
    if (f !== 'libre' && (n !== 4 || !formatosDe(def).includes(f))) { console.warn('MINI: "' + def.id + '" no se juega en ' + f + ' con ' + n + ' jugadores; va libre'); f = 'libre'; }
    if (f === 'libre') return { formato: f, equipo: Array.from({ length: n }, (_, i) => i), solo: null };
    let eq = Array.isArray(o.equipo) && o.equipo.length === n && o.equipo.every(x => x === 0 || x === 1) ? o.equipo.slice() : null;
    if (f === '2v2') { if (!eq || eq.filter(x => x === 0).length !== 2) eq = [0, 0, 1, 1]; return { formato: f, equipo: eq, solo: null }; }
    let solo = Number.isInteger(o.solo) && o.solo >= 0 && o.solo < n ? o.solo : -1;
    if (solo < 0 && eq) { const c0 = eq.filter(x => x === 0).length; if (c0 === 1) solo = eq.indexOf(0); else if (c0 === 3) solo = eq.indexOf(1); }
    if (solo < 0) solo = 0;
    // el que va solo es siempre el equipo 0; si venía como equipo 1, sus colores (o.equipos) se dan vuelta con él
    return { formato: f, equipo: Array.from({ length: n }, (_, i) => i === solo ? 0 : 1), solo, voltea: !!eq && eq[solo] === 1 };
  }
  // Orden final en juegos por equipos: gana el equipo que suma más puntos (empate: el que tenga al mejor jugador; si no, al azar);
  // primero van todos los del equipo ganador, del mejor al peor, y después los otros. Sirve también en libre (cada quien su equipo).
  function ordenEquipos(pts, eq) {
    const n = pts.length, az = pts.map(() => Math.random()), tot = new Map(), mej = new Map(), azE = new Map();
    for (let i = 0; i < n; i++) { const e = eq ? eq[i] : i, p = +pts[i] || 0; tot.set(e, (tot.get(e) || 0) + p); mej.set(e, Math.max(mej.has(e) ? mej.get(e) : -Infinity, p)); if (!azE.has(e)) azE.set(e, Math.random()); }
    const ids = [...tot.keys()].sort((a, b) => (tot.get(b) - tot.get(a)) || (mej.get(b) - mej.get(a)) || (azE.get(a) - azE.get(b)));
    const res = [];
    for (const e of ids) for (const i of [...pts.keys()].filter(i => (eq ? eq[i] : i) === e).sort((a, b) => ((+pts[b] || 0) - (+pts[a] || 0)) || (az[a] - az[b]))) res.push(i);
    return res;
  }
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
  function entrada(jug, dom, def) {
    const hum = jug.filter(j => j.humano), down = new Set(), est = jug.map(() => ({ ap: false, tx: 0, ty: 0, ta: false, px: 0, py: 0, pa: false, pad: false })), quita = [], esq = jug.map(() => []), antes = [], antesC = [], antesA = [];
    // ¿se muestra el aro de la palanca al arrastrar? null = se adivina: solo si el minijuego alguna vez leyó x o y
    let pal = def && def.palanca != null ? !!def.palanca : null, leyoXY = false, atajo = null;
    const conPalo = () => pal != null ? pal : leyoXY;
    const on = (t, ev, f, op) => { t.addEventListener(ev, f, op); quita.push(() => t.removeEventListener(ev, f, op)); };
    // con una sola persona valen WASD y también las flechas
    hum.forEach((j, h) => { esq[j.i] = hum.length === 1 ? [ESQ[0], ESQ[1]] : [ESQ[h]]; });
    const mias = new Set(['Space', 'Enter', 'NumpadEnter']); esq.forEach(l => l.forEach(q => [...q.k, ...q.acc].forEach(c => mias.add(c))));
    let conf = null, confT = 0, tac = false;
    const confirmar = () => { if (conf && performance.now() >= confT) { const f = conf; conf = null; f(); } };
    on(window, 'keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyP' && atajo) { e.preventDefault(); if (!e.repeat) { const f = atajo.f; atajo = null; f(); } return; }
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
        const a = B(0) || B(1) || B(2) || B(3), ac = B(0) || B(1) || B(2) || (B(3) && !(atajo && atajo.bs.includes(3))), at = !!atajo && atajo.bs.some(B);
        if (a && !antes[h]) s.ap = true;
        if (at && !antesA[h]) { const f = atajo.f; atajo = null; f(); } else if (ac && !antesC[h]) confirmar();
        antes[h] = a; antesC[h] = ac; antesA[h] = at; s.px = x; s.py = y; s.pa = a;
      });
    }
    // Lo que quiere hacer el jugador i: x, y entre -1 y 1 (y hacia abajo de la pantalla), a = botón apretado, ap = lo acaba de apretar.
    function leer(i) {
      const j = jug[i], s = est[i]; if (!j.humano) return NADA;
      let x = s.tx + s.px, y = s.ty + s.py, a = s.ta || s.pa;
      for (const q of esq[i]) { if (down.has(q.k[0])) y -= 1; if (down.has(q.k[1])) y += 1; if (down.has(q.k[2])) x -= 1; if (down.has(q.k[3])) x += 1; if (q.acc.some(c => down.has(c))) a = true; }
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      const ap = s.ap; s.ap = false; return { a, ap, get x() { leyoXY = true; return x; }, get y() { leyoXY = true; return y; } };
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
        const p = palos[h]; if (p) { p.hidden = !conPalo(); p.style.left = (t.clientX - r.left) + 'px'; p.style.top = (t.clientY - r.top) + 'px'; p.firstChild.style.transform = 'translate(0px, 0px)'; }
      }
    }, { passive: true });
    on(window, 'touchmove', e => {
      for (const t of e.changedTouches) {
        const q = toques.get(t.identifier); if (!q) continue;
        let x = (t.clientX - q.x0) / 46, y = (t.clientY - q.y0) / 46; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
        est[q.j.i].tx = x; est[q.j.i].ty = y; const p = palos[q.h]; if (p && p.hidden && conPalo()) p.hidden = false; if (p) p.firstChild.style.transform = `translate(${(x * 26).toFixed(1)}px, ${(y * 26).toFixed(1)}px)`;
      }
    }, { passive: true });
    const suelta = e => { for (const t of e.changedTouches) { const q = toques.get(t.identifier); if (!q) continue; toques.delete(t.identifier); est[q.j.i].tx = est[q.j.i].ty = 0; if (palos[q.h]) palos[q.h].hidden = true; } };
    on(window, 'touchend', suelta); on(window, 'touchcancel', suelta);

    return {
      leer, pulso, humanos: hum.length,
      // f se llama una sola vez cuando alguien confirma (Enter, Espacio o botón del mando); `tras` = milisegundos de espera para no confirmar sin querer
      confirma(f, tras = 0) { conf = f; confT = performance.now() + tras; },
      // f se llama una vez con la tecla P o con esos botones del mando (por defecto Back y Start); null lo quita
      atajo(f, bs = [8, 9]) { atajo = f ? { f, bs } : null; },
      // ¿aro de palanca al arrastrar el dedo? true, false o null (adivinar)
      palanca(v) { pal = v == null ? null : !!v; if (pal === false) palos.forEach(p => { if (p) p.hidden = true; }); },
      limpia() { est.forEach(s => { s.ap = false; }); },
      textos(i) { return { esq: esq[i].map(q => ({ mov: q.mov, acc: q.accN, nota: q.nota })), pad: est[i].pad || pads().length > jug.filter(j => j.humano).indexOf(jug[i]), tactil: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && jug.filter(j => j.humano).indexOf(jug[i]) < 2 }; },
      cierra() { quita.forEach(f => f()); down.clear(); toques.clear(); conf = null; atajo = null; }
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
  // M = { modo: 'real' | 'directo' | 'practica' | 'demo', F (formato), vista(caja) → { tick, cierra } | null, practicar() | null }
  //   real = con tarjeta de inicio;  directo = el de verdad que sigue a una práctica (sin tarjeta);  practica = sin tarjeta ni resultado.
  const tactilYa = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  // en 1 contra 3 se dice «Va solo» / «Los tres» salvo que el tablero mande un nombre propio
  const nomEq = (F, e) => (F.formato === '1v3' ? F.eqs[e].nP : F.eqs[e].n) || (F.formato === '1v3' ? (e ? 'Los tres' : 'Va solo') : EQ0[e].n);
  function pantallas(dom, jug, ent, son, prueba, M = {}) {
    const hayHum = jug.some(j => j.humano), u = {}, F = M.F || { formato: 'libre', equipo: jug.map((_, i) => i), solo: null }, eqs = F.formato !== 'libre';
    let vis = null;
    if (prueba) { const ya = () => Promise.resolve(); return { intro: ya, cuenta: ya, resultado: ya, flash: ya, aviso() {}, hud: () => ({ fuera() {}, carga() {}, quita() {} }), etiquetas: () => () => {}, tick() {}, cierra() {} }; }

    // «2 contra 2» con los números del color de cada equipo
    const formatoTxt = padre => { const f = el('span', 'mn-fmt', null, padre), [a, b] = F.formato === '1v3' ? ['1', '3'] : ['2', '2']; el('i', 'mn-e0', a, f); f.appendChild(document.createTextNode(' contra ')); el('i', 'mn-e1', b, f); return f; };

    // o = { titulo, regla, accion (qué hace el botón, en una palabra), pista }
    u.intro = o => new Promise(ok => {
      if (M.modo === 'directo' || M.modo === 'practica') { ok(); return; }
      const conVista = !!(M.vista && hayHum), conPrac = !!(M.practicar && hayHum);
      const v = el('div', 'mn-velo', null, dom), c = el('div', 'mn-caja' + (conVista ? ' mn-con-vista' : '') + (eqs ? ' mn-con-eq' : ''), null, v); let hecho = false;
      const cu = el('div', 'mn-cuerpo', null, c), cab = el('div', 'mn-cab', null, cu), caja = conVista ? el('div', 'mn-vista', null, cab) : null, txt = el('div', 'mn-txt', null, cab);
      const tags = el('div', 'mn-tags', null, txt); el('span', 'mn-tag', 'Minijuego', tags); if (eqs) formatoTxt(tags);
      el('h2', 'mn-tit', o.titulo, txt); el('p', 'mn-regla', o.regla, txt);
      // lo que el minijuego pegue después de la regla (sus leyendas con dibujos) va a lo ancho, debajo de la cabecera
      if (typeof MutationObserver === 'function') { const mo = new MutationObserver(() => { let n = txt.lastElementChild; const mueve = []; while (n && !n.classList.contains('mn-regla')) { mueve.unshift(n); n = n.previousElementSibling; } mueve.forEach(e => cab.after(e)); }); mo.observe(txt, { childList: true }); u._mo = mo; }
      const l = el('div', 'mn-ctrls' + (jug.length > 2 ? ' mn-dos' : '') + (eqs ? ' mn-eqs mn-f' + F.formato : ''), null, cu);
      if (eqs) {
        // dos columnas con fondo de su color y «contra» al medio; las filas quedan en el orden de los jugadores (hay minijuegos que las buscan por índice)
        const n0 = F.equipo.filter(e => e === 0).length, n1 = jug.length - n0, filas = Math.max(n0, n1);
        l.style.gridTemplateRows = 'auto repeat(' + filas + ', auto)';
        [0, 1].forEach(e => { const fo = el('div', 'mn-eqfondo mn-e' + e, null, l); fo.style.setProperty('--col', e ? 3 : 1); const h = el('div', 'mn-eqcab mn-e' + e, nomEq(F, e), l); h.style.setProperty('--col', e ? 3 : 1); h.style.setProperty('--fila', '1'); h.style.setProperty('--ord', e ? 20 : 0); });
        const vs = el('div', 'mn-vs', null, l); el('b', null, 'contra', vs);
      }
      const cuenta = [0, 0];
      jug.forEach(j => {
        const f = el('div', 'mn-ctrl', null, l); f.style.setProperty('--c', j.col); el('b', 'mn-quien', j.n, f);
        if (eqs) { const e = F.equipo[j.i], k = cuenta[e]++; f.classList.add('mn-e' + e); f.style.setProperty('--col', e ? 3 : 1); f.style.setProperty('--fila', F.formato === '1v3' && e === 0 ? '2 / -1' : String(k + 2)); f.style.setProperty('--ord', e * 20 + 1 + k); }
        const d = el('div', 'mn-teclas', null, f);
        if (!j.humano) { el('span', 'mn-maq', 'Máquina', d); return; }
        const t = ent.textos(j.i), fila = () => el('div', 'mn-fila', null, d); if (t.tactil) f.classList.add('mn-tac');
        let r = fila(); el('span', 'mn-dedo', 'arrastra el dedo', r); t.esq.forEach((q, k) => { if (k) el('span', 'mn-o', 'o', r); const gk = el('span', 'mn-grupo', null, r); q.mov.forEach(m => el('kbd', 'mn-k', m, gk)); }); el('span', 'mn-que', 'moverte', r);
        r = fila(); el('span', 'mn-dedo mn-dbot', 'toca el botón', r); t.esq.forEach((q, k) => { if (k) el('span', 'mn-o', 'o', r); el('kbd', 'mn-k mn-kl', q.acc, r); }); el('span', 'mn-que', o.accion || 'acción', r);
        const notas = []; if (t.esq[0].nota) notas.push(t.esq[0].nota); if (t.pad) notas.push('o tu mando: palanca y botón A'); if (t.tactil) notas.push('o con el dedo: arrastra y toca el botón');
        // cada nota va en su pedacito (el texto entero queda igual); la del dedo (mn-nt) se esconde en el celular porque ahí ya la dicen las filas
        if (notas.length) { const nd = el('div', 'mn-nota', null, d); notas.forEach((x, k) => el('span', t.tactil && k === notas.length - 1 ? 'mn-nt' : null, (k ? ' · ' : '') + x, nd)); }
      });
      if (o.pista) el('p', 'mn-pista', o.pista, cu);
      // si el cuerpo no cabe, su borde de abajo se desvanece mientras quede algo por ver (y los botones siguen aparte)
      const borde = () => cu.classList.toggle('mn-mas', cu.scrollHeight - cu.clientHeight - cu.scrollTop > 4);
      cu.addEventListener('scroll', borde, { passive: true }); requestAnimationFrame(borde); setTimeout(borde, 500);
      // si el minijuego reescribió la nota del dedo, en el celular esa nota queda sola: que no empiece con «o con el dedo»
      if (tactilYa()) requestAnimationFrame(() => c.querySelectorAll('.mn-tac .mn-nota').forEach(n => { if (!n.querySelector('.mn-nt')) n.textContent = n.textContent.replace(/(^|· )o con el dedo: /, '$1Con el dedo: '); }));
      const bs = el('div', 'mn-botones', null, c), tecla = (b, t) => { if (!tactilYa()) el('kbd', 'mn-bk', t, b); };
      let bp = null; if (conPrac) { bp = el('button', 'mn-btn mn-bprac', null, bs); bp.type = 'button'; el('span', null, 'Practicar', bp); tecla(bp, 'P'); }
      const b = el('button', 'mn-btn mn-bya', hayHum ? '¡Listos!' : 'Empezando…', bs); b.type = 'button';
      const cierraCarta = () => { if (vis) { vis.cierra(); vis = null; } if (u._mo) { u._mo.disconnect(); u._mo = null; } };
      const fin = () => { if (hecho) return; hecho = true; ent.atajo(null); cierraCarta(); son.tono(520, 780, .12, 'triangle', .12); v.classList.add('mn-sale'); setTimeout(() => v.remove(), 280); ok(); };
      if (bp) { const prac = () => { if (hecho) return; hecho = true; ent.confirma(null); ent.atajo(null); son.tono(440, 660, .12, 'triangle', .12); bp.classList.add('mn-pulsado'); M.practicar(); }; bp.onclick = prac; ent.atajo(prac, [3, 8]); }
      if (!hayHum) { b.disabled = true; setTimeout(fin, o.espera || 2400); } else { b.onclick = fin; ent.confirma(fin, 500); }
      // la ventanita arranca cuando la tarjeta ya terminó de entrar (armar la escena chica cuesta un poco y no debe trabar la animación)
      if (caja) {
        el('span', 'mn-vtag', 'Así se juega', caja);
        setTimeout(() => { if (hecho || !caja.isConnected) return; vis = M.vista(caja, () => { vis = null; c.classList.remove('mn-con-vista'); caja.remove(); }); }, 450);
      }
    });

    u.cuenta = () => new Promise(ok => {
      // en la práctica no hay 3, 2, 1: solo «¡Ya!»
      const n = el('div', 'mn-num', null, dom), pasos = ['3', '2', '1', '¡Ya!']; let k = M.modo === 'practica' ? 3 : 0;
      const sig = () => {
        if (k === 4) { n.remove(); return; }
        n.textContent = pasos[k]; n.classList.remove('mn-pop'); void n.offsetWidth; n.classList.add('mn-pop'); n.classList.toggle('mn-ya', k === 3);
        if (k < 3) son.tono(440, 440, .16, 'triangle', .14); else { son.tono(660, 990, .32, 'triangle', .18); ok(); }
        k++; setTimeout(sig, k === 4 ? 650 : 760);
      };
      sig();
    });

    // Marcador de arriba: una ficha por jugador con su barra de carga. En equipos, las fichas se juntan por equipo (con el borde
    // del color del equipo) y «vs» al medio; en el DOM siguen en el orden de los jugadores.
    u.hud = () => {
      const h = el('div', 'mn-hud' + (eqs ? ' mn-eqs' : ''), null, dom), cs = jug.map(j => {
        const c = el('div', 'mn-chip', null, h); c.style.setProperty('--c', j.col); el('i', 'mn-pto', null, c); el('b', null, j.n, c);
        if (eqs) { const e = F.equipo[j.i]; c.classList.add('mn-e' + e); c.style.order = e ? 3 : 1; }
        const lug = el('span', 'mn-lug', '', c), bar = el('span', 'mn-bar', null, c), rel = el('i', null, null, bar); return { c, lug, rel, k: -1 };
      });
      if (eqs) { const vs = el('span', 'mn-hvs', 'vs', h); vs.style.order = 2; }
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

    // orden = índices del 1.º al último. o.nota(i, puesto) puede dar un texto corto por jugador. En la práctica no se muestra.
    u.resultado = (orden, o = {}) => new Promise(ok => {
      if (M.modo === 'practica') { ok(); return; }
      const r = el('div', 'mn-res' + (eqs ? ' mn-eqs' : ''), null, dom), g = jug[orden[0]]; let hecho = false;
      if (eqs) {
        const e = F.equipo[orden[0]], gan = orden.filter(i => F.equipo[i] === e), ec = F.eqs[e].col, ns = gan.map(i => jug[i].n);
        const cab = el('div', 'mn-eqgana mn-e' + e, null, r); cab.style.setProperty('--ce', ec); formatoTxt(cab); el('span', 'mn-eqn', nomEq(F, e), cab);
        const tx = F.formato === '1v3' ? (e === 0 ? '¡' + ns[0] + ' les gana a los tres!' : '¡Los tres le ganan a ' + jug[F.solo].n + '!') : '¡Ganan ' + ns.join(' y ') + '!';
        const t = el('h2', 'mn-gana', tx, r); t.style.setProperty('--c', ec);
      } else { const t = el('h2', 'mn-gana', '¡' + g.n + ' gana!', r); t.style.setProperty('--c', g.col); }
      const ol = el('ol', 'mn-lista', null, r), e0 = F.equipo[orden[0]];
      orden.forEach((i, k) => {
        const gana = eqs ? F.equipo[i] === e0 : k === 0, li = el('li', gana ? 'mn-1' : null, null, ol); li.style.setProperty('--c', jug[i].col);
        if (eqs) li.classList.add('mn-e' + F.equipo[i]);
        el('span', 'mn-pos', (k + 1) + '.º', li); el('i', 'mn-pto', null, li); el('b', null, jug[i].n, li); if (o.nota) el('em', null, o.nota(i, k), li);
      });
      const b = el('button', 'mn-btn', 'Continuar', r); b.type = 'button';
      const fin = () => { if (hecho) return; hecho = true; ok(); };
      b.onclick = fin; ent.confirma(fin, 900); if (!hayHum) setTimeout(fin, o.espera || 4200);
    });
    u.tick = dt => { if (vis) vis.tick(dt); };
    u.cierra = () => { if (vis) { vis.cierra(); vis = null; } if (u._mo) { u._mo.disconnect(); u._mo = null; } clearTimeout(avT); };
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
    // la menor distancia a la que todo cabe. Siempre termina: b empieza en positivo y cada búsqueda tiene tope de vueltas
    // (si algo viene raro, como puntos con NaN, queda una distancia prudente y se mira al centro de los puntos)
    const dMin = (k, lo, hi, t) => {
      // (a puede ser negativa si todo queda detrás del origen: b crece sumándole a «a», nunca multiplicando)
      const a0 = Number.isFinite(cMax) ? cMax + .3 : .3; let a = a0, p = 10, b = a0 + p, n = 0;
      while (!rango(b, k, lo, hi, t)) { if (++n > 60 || p > 1e5) return null; p *= 2; b = a0 + p; }
      for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (rango(m, k, lo, hi, t)) b = m; else a = m; }
      return b;
    };
    const dx = dMin(0, x0, x1, tX), dy = dMin(1, y0, y1, tY);
    let d = dx == null || dy == null ? Math.max(20, Number.isFinite(cMax) ? cMax + 20 : 20) : Math.max(dx, dy);
    const rx = rango(d, 0, x0, x1, tX), ry = rango(d, 1, y0, y1, tY), med = k => { let v = 0, c = 0; for (const q of A) if (Number.isFinite(q[k])) { v += q[k]; c++; } return c ? v / c : 0; };
    const ox = rx ? (rx[0] + rx[1]) / 2 : med(0), oy = ry ? (ry[0] + ry[1]) / 2 : med(1);
    let x = R[0] * ox + U[0] * oy, y = R[1] * ox + U[1] * oy, z = R[2] * ox + U[2] * oy;
    // se corre el punto que se mira a lo largo de la vista hasta el alto pedido (la imagen no cambia)
    // (o.z en vez de o.y: hasta esa profundidad, para cámaras casi de frente)
    if (o.z != null && Math.abs(D[2]) > .05) { const t = (z - o.z) / D[2]; if (d + t > 1) { x -= D[0] * t; y -= D[1] * t; z -= D[2] * t; d += t; } }
    else { const yM = o.y == null ? 0 : o.y; if (se > .05) { const t = (y - yM) / se; if (d + t > 1) { x -= D[0] * t; y -= D[1] * t; z -= D[2] * t; d += t; } } }
    // red de seguridad: si no salió una distancia positiva (sin puntos, puntos raros o todo detrás), se mira al centro de los
    // puntos desde lo bastante lejos para que quepan
    if (!(d > .5) || ![x, y, z].every(Number.isFinite)) {
      const ok = pts.filter(p => p && p.length >= 3 && p.every(Number.isFinite)), c = [0, 1, 2].map(k => ok.length ? ok.reduce((v, p) => v + p[k], 0) / ok.length : 0);
      let r = 1; for (const p of ok) r = Math.max(r, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]));
      [x, y, z] = c; d = Math.max(5, r / Math.min(tX, tY) * 1.15 + r);
    }
    return { x, y, z, d, az, el };
  }
  let sonda = null;
  function margenes(dom, o = {}) {
    if (typeof document === 'undefined') return { arr: 0, aba: 0, izq: 0, der: 0 };
    // en la ventanita de la tarjeta de inicio no hay muesca, marcador ni botones: casi todo es cancha
    if (dom && dom.closest && dom.closest('.mn-vcapa')) return { arr: 3, aba: 3, izq: 3, der: 3 };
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
    // la píldora de la práctica (arriba al centro)
    const pb = dom && dom.querySelector ? dom.querySelector('.mn-prac') : null;
    if (pb && pb.offsetParent) {
      const b = pb.getBoundingClientRect();
      if (b.height > 0) m.arr = Math.max(m.arr, b.bottom - r.top + 6);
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
@media (pointer: coarse) and (max-height: 520px) { .mn-tac:has(.mn-nt) .mn-dedo { height: 24px; font-size: 12.5px; padding: 0 9px 0 6px; } .mn-dedo::before { width: 14px; height: 14px; } }
.mn-palo { width: 84px; height: 84px; margin: -42px 0 0 -42px; border-width: 3px; border-color: rgba(255, 255, 255, .5); background: rgba(255, 255, 255, .08); }
.mn-palo i { width: 36px; height: 36px; margin: -18px 0 0 -18px; border-width: 2.5px; opacity: .72; }`;
  function hojaTac() { if (typeof document === 'undefined' || document.getElementById('mn-tac-css')) return; const h = document.createElement('style'); h.id = 'mn-tac-css'; h.textContent = CSS_TAC; document.head.appendChild(h); }

  /* ---------- abrir un minijuego ----------
     Por fuera es uno solo (escena, cámara, fin...), pero por dentro puede cambiar de «vuelta»: la de verdad con su tarjeta,
     la práctica, y otra vez la de verdad (nueva, sin tarjeta). La ventanita de la tarjeta es otra vuelta más, en modo demo,
     con su propio lienzo chico. */
  const PRAC_S = 20; let VACIA = null;   // segundos que dura la práctica si nadie dice «¡Ya entendí!»
  function abre(id, o) {
    hojaTac();
    const def = reg[id]; if (!def) throw new Error('No existe el minijuego "' + id + '"');
    const jug = gente(o.jugadores), F = arreglaFormato(def, o, jug.length), nivel = o.nivel == null ? 1 : clamp(o.nivel | 0, 0, 2);
    F.eqs = equiposDe(o.equipos); if (F.voltea) F.eqs.reverse();
    const eqX = () => F.eqs.map((q, e) => ({ n: nomEq(F, e), col: q.col, suave: q.suave, borde: q.borde }));
    eqX().forEach((q, e) => Object.assign(EQUIPOS[e], q));   // MINI.EQUIPOS = los de este juego mientras esté abierto
    const sinPant = !!(o.prueba || o.demo), hayHum = jug.some(j => j.humano);
    const puedePrac = !sinPant && hayHum && def.practica !== false && !o.sinPractica, puedeVista = !sinPant && hayHum && def.vista !== false && !o.sinVista;
    let act = null, cerrado = false, cambiando = false, W0 = 0, H0 = 0, tPr = 0, barra = null, okF, koF;
    const fin = new Promise((a, b) => { okF = a; koF = b; });

    // Una vuelta del minijuego. modo: 'real' | 'directo' | 'practica' | 'demo' (q.renderer y q.capa para la ventanita)
    function vuelta(modo, q = {}) {
      const demo = modo === 'demo' || !!o.demo, ren = q.renderer || o.renderer;
      const js = gente(modo === 'demo' && !o.demo ? o.jugadores.map(j => Object.assign({}, j, { tipo: 'maquina' })) : o.jugadores); js.forEach(j => { j.eq = F.equipo[j.i]; });
      const dom = el('div', 'mn' + (modo === 'practica' ? ' mn-practica' : ''), null, q.capa || o.capa), K = KIT.make(KIT.estilo(22)); pintaEquipos(dom, F.eqs);
      const son = audio(o.mudo || o.prueba || demo), ent = entrada(js, dom, def);
      const M = { modo, F, vista: modo === 'real' && puedeVista ? creaVista : null, practicar: modo === 'real' && puedePrac ? practicar : null };
      const ui = pantallas(dom, js, ent, son, !!o.prueba || demo, M);
      const X = { T, renderer: ren, jug: js, K, env: ren ? env(ren) : null, dom, ui, ent, son, nivel, prueba: !!o.prueba, demo, practica: modo === 'practica', formato: F.formato, equipo: F.equipo.slice(), solo: F.solo, equipos: eqX(), figura: j => figura(K, j) };   // prueba = sin dibujar nada (para simular); demo = se ve pero sin pantallas ni sonido
      const limpia = () => { ui.cierra(); ent.cierra(); son.cierra(); K.dispose(); dom.remove(); };
      let g; try { g = def.crea(X); } catch (e) { limpia(); throw e; }
      let c = false;
      return { modo, g, X, ui, ent, dom, cierra() { if (c) return; c = true; try { g.cierra(); } finally { limpia(); } } };
    }
    function pon(v) {
      act = v; if (W0 > 0) v.g.tam(W0, H0);
      if (v.modo === 'real' || v.modo === 'directo') v.g.fin.then(r => { if (act === v && !cerrado) okF(r); }, e => { if (act === v && !cerrado) koF(e); });
      else if (v.modo === 'practica') v.g.fin.then(() => { if (act === v) terminaPractica(); }, () => { if (act === v) terminaPractica(); });
    }
    // Cortina blanca para cambiar de vuelta: medio() corre con la pantalla en blanco.
    function cortina(txt, medio) {
      cambiando = true;
      const capa = el('div', 'mn mn-cortina', null, o.capa), f = el('div', 'mn-flash', null, capa); if (txt) el('b', 'mn-ctxt', txt, f);
      requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('mn-on')));
      setTimeout(() => {
        if (cerrado) { capa.remove(); return; }
        try { medio(); } catch (e) { console.error('MINI', e); cerrado = true; koF(e); }
        cambiando = false; setTimeout(() => { f.classList.remove('mn-on'); setTimeout(() => capa.remove(), 480); }, 220);
      }, 420);
    }
    function practicar() {
      if (cambiando || cerrado || !act || act.modo !== 'real') return;
      cortina('¡A practicar!', () => {
        act.cierra(); tPr = 0;
        // si la práctica no arranca, se va directo al de verdad
        try { pon(vuelta('practica')); barra = barraPractica(act, terminaPractica); } catch (e) { console.error('MINI: sin práctica', e); if (act.modo === 'practica') act.cierra(); barra = null; pon(vuelta('directo')); }
      });
    }
    function terminaPractica() {
      if (cambiando || cerrado || !act || act.modo !== 'practica') return;
      if (barra) barra.pulsado();
      cortina('¡Ahora va en serio!', () => { barra = null; act.cierra(); pon(vuelta('directo')); });
    }

    // La ventanita de la tarjeta: el mismo minijuego en modo demo, solo máquinas, en un lienzo chico aparte (a ~30 cuadros por
    // segundo y con pocos puntos). Si algo falla, se esconde y listo. Vuelve a empezar cuando su partida termina.
    function creaVista(caja, alFallar) {
      let r = null, V = null, acc = 0, listo = false, muerto = false, ro = null, tEsp = 0;
      const cv = el('canvas', 'mn-vcv', null, caja), capa = el('div', 'mn-vcapa', null, caja);
      const falla = e => { if (muerto) return; console.warn('MINI: sin vista previa de "' + id + '"', e); cierra(); if (alFallar) alFallar(); };
      const mide = () => { const w = caja.clientWidth, h = caja.clientHeight; if (r && w > 0 && h > 0) { r.setSize(w, h, false); if (V) V.g.tam(w, h); } };
      function arma() {
        listo = false; acc = 1;
        const v = V = vuelta('demo', { renderer: r, capa }); mide();
        v.g.fin.then(() => { if (V === v && !muerto) otra(); }, () => {});
        // se compilan los sombreadores sin dibujar y se espera a que estén (con KHR_parallel_shader_compile no traba la página);
        // no se usa compileAsync porque si la tarjeta se cierra a medias su reloj interno revienta
        tEsp = 0; try { r.compile(v.g.escena, v.g.camara); } catch (e) { /* se compila al dibujar */ }
      }
      function otra() {
        cv.classList.remove('mn-von');
        setTimeout(() => { if (muerto) return; try { if (V) V.cierra(); V = null; arma(); } catch (e) { falla(e); } }, 380);
      }
      function cierra() {
        if (muerto) return; muerto = true; if (ro) ro.disconnect();
        try { if (V) V.cierra(); } catch (e) { /* ya se cerró */ } V = null;
        if (r) { try { r.dispose(); r.forceContextLoss(); } catch (e) { /* da igual */ } r = null; }
        cv.remove(); capa.remove();
      }
      try {
        r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
        r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
        r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
        cv.addEventListener('webglcontextlost', e => { e.preventDefault(); falla('se perdió el lienzo'); });
        arma();
        if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(mide); ro.observe(caja); }
      } catch (e) { falla(e); }
      return {
        tick(dt) {
          if (muerto || !V) return; acc += dt; if (acc < 1 / 30 - .003) return; const d = Math.min(acc, .05); acc = 0;
          if (!listo) { tEsp += d; try { listo = tEsp > 3 || r.info.programs.every(p => !p.isReady || p.isReady()); } catch (e) { listo = true; } }
          try { V.g.tick(d); if (listo) { r.render(V.g.escena, V.g.camara); if (!cv.classList.contains('mn-von')) cv.classList.add('mn-von'); } } catch (e) { falla(e); }
        },
        cierra
      };
    }

    try { pon(vuelta('real')); } catch (e) { cerrado = true; throw e; }   // con o.demo o o.prueba, 'real' va sin pantallas
    const ctl = {
      id, fin, formato: F.formato, equipo: F.equipo.slice(), solo: F.solo, equipos: eqX(),
      // ya cerrado, una escena vacía: si quien abrió sigue dibujando un cuadro más, no vuelve a subir lo que se soltó
      get escena() { return cerrado ? (VACIA || (VACIA = new T.Scene())) : act.g.escena; }, get camara() { return act.g.camara; }, get dev() { return act.g.dev; },
      get practica() { return act.modo === 'practica'; },
      tam(w, h) { if (w > 0 && h > 0) { W0 = w; H0 = h; act.g.tam(w, h); } },
      tick(dt) {
        if (cerrado) return; act.ent.pulso(); act.g.tick(dt); act.ui.tick(dt);
        if (barra && act.modo === 'practica' && !cambiando) { tPr += dt; barra.pon(tPr / PRAC_S, dt); if (tPr >= PRAC_S) terminaPractica(); }
      },
      cierra() { if (cerrado) return; cerrado = true; try { act.cierra(); } finally { EQ0.forEach((q, e) => Object.assign(EQUIPOS[e], q)); } }
    };
    const r = o.capa.getBoundingClientRect(); ctl.tam(r.width || innerWidth, r.height || innerHeight);
    return ctl;
  }
  // «PRÁCTICA» con su barrita de tiempo y el botón «¡Ya entendí!», en una píldora chica arriba al centro. Cada minijuego tiene
  // sus propios marcadores y botones, así que cada ~0,4 s se baja hasta quedar debajo de todo lo que haya arriba (nunca encima
  // de un control). Los avisos compartidos (.mn-aviso) bajan con ella y MINI.margenes la cuenta como parte de arriba.
  function barraPractica(v, listo) {
    const b = el('div', 'mn-prac', null, v.dom), t = el('div', 'mn-prtag', null, b); el('b', null, 'Práctica', t);
    const bar = el('i', 'mn-prbar', null, t), rel = el('i', null, null, bar);
    const bt = el('button', 'mn-btn mn-bentendi', null, b); bt.type = 'button'; el('span', null, '¡Ya entendí!', bt); if (!tactilYa()) el('kbd', 'mn-bk', 'P', bt);
    bt.onclick = () => listo(); v.ent.atajo(() => listo(), [8, 9]);
    let k0 = -1, tM = 0, y0 = -1;
    const ignora = e => b.contains(e) || !!e.closest('.mn-nom, .mn-palo, .mn-aviso, .mn-num, .mn-flash');
    function acomoda() {
      const r0 = v.dom.getBoundingClientRect(), A = r0.width * r0.height; if (!A) return;
      const obs = [];
      for (const e of v.dom.querySelectorAll('*')) { if (ignora(e)) continue; const q = e.getBoundingClientRect(); if (q.width >= 2 && q.height >= 2 && q.width * q.height < A * .3 && q.top - r0.top < r0.height * .5) obs.push(q); }
      const w = b.offsetWidth, h = b.offsetHeight, x0 = r0.left + (r0.width - w) / 2, x1 = x0 + w;
      let y = Math.max(10, margenes(null).arr + 2);   // al menos debajo de la muesca
      // se baja por debajo de cada cosa que choque con su franja, hasta que no choque con nada
      for (let k = 0; k < 12; k++) { let baja = -1; for (const o of obs) if (o.right > x0 - 6 && o.left < x1 + 6 && o.bottom > r0.top + y - 6 && o.top < r0.top + y + h + 6) baja = Math.max(baja, o.bottom - r0.top + 8); if (baja < 0) break; y = baja; }
      y = Math.min(y, r0.height * .5);
      if (Math.abs(y - y0) > 1) { y0 = y; b.style.top = y.toFixed(0) + 'px'; v.dom.style.setProperty('--prac-y', (y + h + 8).toFixed(0) + 'px'); }
    }
    acomoda(); requestAnimationFrame(acomoda);
    return {
      pon(k, dt) { k = Math.round(clamp(1 - k, 0, 1) * 200) / 200; if (k !== k0) { k0 = k; rel.style.transform = 'scaleX(' + k + ')'; } tM -= dt; if (tM <= 0) { tM = .4; acomoda(); } },
      pulsado() { bt.classList.add('mn-pulsado'); bt.disabled = true; }
    };
  }

  return { lista, registra, formatos, ordenEquipos, EQUIPOS, abre, env, chispas, cielo, nube, aPantalla, suelta, clamp, angdif, el, encuadre, margenes, forma, mezcla, gira };
})();
