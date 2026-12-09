'use strict';
/* La cámara del tablero. Tiene varios modos y pasa de uno a otro con suavidad:
     'sigue'   tercera persona: detrás y un poco arriba del muñeco G.foco, mirando hacia donde camina
     'frente'  de frente al muñeco (festejos, compras)
     'evento'  de lado a una casilla G.nodo (trampas y premios)
     'lugar'   un punto fijo G.lugar = { x, z, d, az, el, dy, giro } (paseos por la isla)
     'isla'    toda la isla desde arriba (mapa)
     'vuelo'   vista libre para explorar: gira alrededor de un punto del suelo G.v = { x, z, dy, az, el, d } que se mueve a gusto
     'dado'    la tirada: de frente al muñeco y a los dados G.dado = { x, y, z, az, el, d } (busca sola un ángulo sin estorbos)
   Mirar alrededor (G.ojo): en cualquier modo del juego, arrastrar (un dedo o el ratón), pellizcar o la rueda giran y acercan la cámara alrededor
   del muñeco o de lo que se está viendo. Se queda así mientras se mira y vuelve sola, con suavidad, cuando el muñeco echa a andar,
   cuando le toca a otro o tras unos segundos sin tocar. Las cartas con botones no estorban: se puede arrastrar por fuera de la carta.
   La cámara nunca se mete bajo el terreno.
   CAMARA.crea(S, W, view) devuelve { G, tick(dt, ya), corta(), foco, P, L }. */
const CAMARA = (() => {
  const T = THREE, PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angdif = (a, b) => { let d = (a - b) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; };
  const esf = (o, az, el, d) => o.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);

  function crea(S, W, view) {
    const cam = S.cam, P = new T.Vector3(40, 150, 220), L = new T.Vector3(-2, 10, -16), Pd = new T.Vector3(), Ld = new T.Vector3(), q = new T.Vector3();
    const G = {
      modo: 'isla', foco: null, nodo: null, lugar: null,
      d: 11.5, el: .3, yaw: 0, zoom: 1,            // tercera persona
      az: .5, elIsla: .6, zoomIsla: 1, gira: .035,  // vista de toda la isla
      evAz: 2.25, evD: 13, evEl: .3,               // vista de evento
      v: { x: -2, z: -16, dy: 0, az: .5, el: .6, d: 170 },   // vista libre
      mano: false, libre: true,                    // mano: el jugador está arrastrando; libre: se le deja mover la cámara
      ojo: null, dado: null                        // ojo: el jugador está mirando alrededor { az, el, d, … }; dado: a dónde mira la tirada
    };
    const TAB = { sigue: 1, frente: 1, evento: 1, lugar: 1, dado: 1 }, ESPERA = 5, S0 = new T.Vector3();
    function abreOjo() {
      if (G.ojo) return G.ojo;
      const dx = P.x - L.x, dy = P.y - L.y, dz = P.z - L.z, d = Math.hypot(dx, dy, dz) || 10;
      return G.ojo = { az: Math.atan2(dx, dz), el: clamp(Math.asin(clamp(dy / d, -1, 1)), .12, 1.45), d: clamp(d, 3.5, 70), quieto: 0, parado: G.foco && G.foco.anda ? 0 : 1, foco: G.foco, modo: G.modo, cx: L.x, cy: L.y, cz: L.z };
    }
    const sueltaOjo = () => { if (G.ojo) { G.ojo = null; ritmo = Math.min(ritmo, 1.4); } };
    const CEN = [-2, 10, 4];
    let rum = 0, foco = 200, ritmo = 2.2, modoAnt = '', deriva = 0, selDa = null, dadoAnt = null;

    // sube la cámara lo necesario para que el terreno no tape lo que mira
    // cuánto habría que subir la cámara `b` para que el terreno no tape la línea que va de `a` a `b`
    function falta(a, b, margen = .6) {
      let sube = 0;
      for (let i = 1; i <= 7; i++) {
        const s = i / 7; q.lerpVectors(a, b, s);
        const h = W.alto(q.x, q.z) + (i === 7 ? 1.5 : margen);
        if (q.y < h) sube = Math.max(sube, (h - q.y) / s);
      }
      return sube;
    }
    function libra(margen = .6) { Pd.y += falta(Ld, Pd, margen); }
    /* que nada tape al muñeco: rayos contra las piezas grandes del mundo (edificios, columnas, árboles) */
    const ray = new T.Raycaster(), ro = new T.Vector3(), rd = new T.Vector3(), q2 = new T.Vector3(), tapan = W.tapan || [], toques = [];
    // distancia hasta lo primero que estorba entre dos puntos (Infinity si no hay nada)
    function despejado(desde, hasta) {
      rd.subVectors(hasta, desde); const L = rd.length(); if (L < .01 || !tapan.length) return Infinity;
      ray.set(desde, rd.multiplyScalar(1 / L)); ray.near = .45; ray.far = L; toques.length = 0; ray.intersectObjects(tapan, false, toques);
      return toques.length ? toques[0].distance : Infinity;
    }
    // lo mismo con cinco rayos abiertos en abanico hacia la cámara: ve también lo que quedaría pegado al lente
    function despejado5(desde, hasta) {
      let lx = hasta.z - desde.z, lz = -(hasta.x - desde.x); const L = Math.hypot(lx, lz) || 1; lx /= L; lz /= L; let mn = Infinity;
      for (const k of [0, -1, 1, -.5, .5]) { q2.set(hasta.x + lx * k * 1.7, hasta.y + (k ? 0 : .5), hasta.z + lz * k * 1.7); mn = Math.min(mn, despejado(desde, q2)); if (mn < 3) break; }
      return mn;
    }
    // busca alrededor de `o` el ángulo más parecido a `base` desde el que se ve sin estorbos
    function elige(o, base, el0, d0, pasos = 12, paso = PI / 6) {
      let mejor = null;
      for (const el of [el0, el0 + .22]) for (let i = 0; i < pasos; i++) {
        const az = base + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * paso; esf(q, az, el, d0).add(o);
        let pen = Math.ceil(i / 2) * 1.1 + (el > el0 ? 1.6 : 0), cerro = 0;
        for (let j = 1; j <= 5; j++) { const t = j / 5, h = W.alto(o.x + (q.x - o.x) * t, o.z + (q.z - o.z) * t) + .5 - (o.y + (q.y - o.y) * t); if (h > 0) cerro += h * 1.6; }   // un cerro en medio
        const lib = despejado5(o, q), punt = (lib === Infinity ? d0 + 6 : lib) - pen - cerro;
        if (!mejor || punt > mejor.p) mejor = { p: punt, az, el, d: lib === Infinity ? d0 : clamp(lib - .9, 3.6, d0) };
        if (lib === Infinity && !cerro) return mejor;   // van de la más parecida a la menos: la primera despejada es la buena
      }
      return mejor;
    }
    const eF = new T.Vector3(), eR = new T.Vector3(), eU = new T.Vector3(), ARR = new T.Vector3(0, 1, 0), REJA = [[.55, 0], [-.55, 0], [0, .5], [0, -.5], [.55, .5], [-.55, .5], [.55, -.5], [-.55, -.5]];
    const libs = [Infinity, Infinity, Infinity], q3 = new T.Vector3(), q4 = new T.Vector3(), CAND = [0, .6, -.6, 1.2, -1.2, 1.85, -1.85, 2.6, -2.6]; let evI = -1, evMejor = 0, evCosto = 1e9;
    // cuántas cosas grandes quedarían cerca del lente y fuera del centro (un poste con su estrella, una roca, un cerro al lado): no tapan al muñeco pero ensucian la imagen
    function estorbos(desde, D) {
      let fx = ro.x - desde.x, fz = ro.z - desde.z; const L = Math.hypot(fx, fz) || 1; fx /= L; fz /= L; const lx = fz, lz = -fx; let n = 0;
      // ocho rayos cortos repartidos por la pantalla, como la vería el jugador desde ahí
      eF.subVectors(ro, desde).normalize(); eR.crossVectors(eF, ARR).normalize(); eU.crossVectors(eR, eF);
      const tv = Math.tan(cam.fov * PI / 360), th = tv * cam.aspect;
      for (const [x, y] of REJA) { q4.copy(eF).addScaledVector(eR, x * th).addScaledVector(eU, y * tv).normalize(); ray.set(desde, q4); ray.near = 1.8; ray.far = Math.min(4.6, D * .45); toques.length = 0; ray.intersectObjects(tapan, false, toques); if (toques.length) n++; }
      for (const s of [-1, 1]) if (W.alto(desde.x + fx * 2.2 + lx * s * 2.6, desde.z + fz * 2.2 + lz * s * 2.6) > desde.y - .5) n++;
      return n;
    }
    let yawAuto = 0, yawObj = 0, quieto = 0, evX = 1e9, evZ = 0, evR = 0, iRay = 0, par = 0, acerca = 1, focoAnt = null, selEv = null, nodoEv = null, selFr = null;

    function meta(dt) {
      const m = G.modo, f = G.foco;
      if (m !== modoAnt || f !== focoAnt) { if (m !== modoAnt) { ritmo = 1.9; deriva = 0; } modoAnt = m; focoAnt = f; libs.fill(Infinity); nodoEv = null; selFr = null; selDa = null; evX = 1e9; evI = -1; }
      if (G.dado !== dadoAnt) { dadoAnt = G.dado; selDa = null; }
      let obj = 2.4;
      if (m === 'sigue' && f) {
        const F = f.position, base = f.base ?? F.y;
        rum += angdif(f.rumbo ?? f.rotation.y, rum) * (1 - Math.exp(-dt * 2.4));
        if (f.anda && !G.mano) G.yaw += (0 - G.yaw) * (1 - Math.exp(-dt * 1.5));   // al caminar, la cámara vuelve a ponerse detrás
        // parado junto a una pared (una esquina del cañón, el cráter): la cámara busca sola el lado despejado más cercano a "detrás"
        if (f.anda) { quieto = 0; yawObj = 0; evX = 1e9; evI = -1; }
        else if ((quieto += dt) > .22 || dt === 0) {
          const h = f.rumbo ?? f.rotation.y;
          if (evI < 0 && (Math.abs(F.x - evX) + Math.abs(F.z - evZ) > .3 || Math.abs(angdif(h, evR)) > .15)) { evX = F.x; evZ = F.z; evR = h; evI = 0; evMejor = 0; evCosto = 1e9; }
          // se prueba un ángulo por cuadro (son varios rayos cada uno) para que no se note ningún tirón
          while (evI >= 0) {
            const c = CAND[evI++]; ro.set(F.x, base + 1.45, F.z);
            esf(q2, evR + PI + c, G.el, G.d * G.zoom).add(ro); q3.copy(q2);
            let co = falta(ro, q3) * 1.4 + Math.abs(c) * .9; if (co < evCosto && despejado5(ro, q3) < Infinity) co += 4;
            if (co < evCosto) co += estorbos(q3, ro.distanceTo(q3)) * 1.1;
            if (co < evCosto) { evCosto = co; evMejor = c; }
            if (co < .95 || evI >= CAND.length) { evI = -1; yawObj = evMejor; }
            if (dt !== 0) break;
          }
        }
        yawAuto += (yawObj - yawAuto) * (1 - Math.exp(-dt * 2.4)); if (dt === 0) yawAuto = yawObj;
        const yaw = G.yaw + yawAuto, k = Math.max(0, Math.cos(yaw)) * clamp(1.3 - G.el, .15, 1);
        Ld.set(F.x + Math.sin(rum) * 2.2 * k, base + 1.3, F.z + Math.cos(rum) * 2.2 * k);
        esf(Pd, rum + PI + yaw, G.el, G.d * G.zoom).add(Ld); Pd.y += .25;
        // si una pared o un edificio queda entre la cámara y el muñeco, la cámara se acerca hasta librarlo (un rayo cada dos cuadros; lo delgado, como un tronco, no cuenta)
        ro.set(F.x, base + 1.45, F.z);
        if ((par ^= 1) || dt === 0) { let lx = Pd.z - ro.z, lz = -(Pd.x - ro.x); const L = Math.hypot(lx, lz) || 1; q2.set(Pd.x + lx / L * (iRay - 1) * .8, Pd.y, Pd.z + lz / L * (iRay - 1) * .8); libs[iRay] = despejado(ro, q2); iRay = (iRay + 1) % 3; }
        const D = ro.distanceTo(Pd); let nb = 0, mn = D; for (const l of libs) if (l < D - .3) { nb++; mn = Math.min(mn, l); }
        let va = nb >= 2 ? clamp((mn - .8) / D, .3, 1) : 1;
        // entre paredes (el cañón, el cráter) la cámara tendría que subir tanto que vería al muñeco desde arriba: mejor se acerca
        { let kt = 1; for (let i = 0; i < 7; i++) { q2.subVectors(Pd, ro).multiplyScalar(kt).add(ro); if (falta(Ld, q2) <= 2.4) break; kt *= .84; } va = Math.min(va, Math.max(.32, kt)); }
        acerca += (va - acerca) * (1 - Math.exp(-dt * (va < acerca ? 7 : 1.3)));
        if (acerca < .995) { Pd.sub(ro).multiplyScalar(acerca).add(ro); Pd.y += (1 - acerca) * 1.1; }
        libra(); obj = 5.5;
      } else if (m === 'frente' && f) {
        const F = f.position; Ld.set(F.x, (f.base ?? F.y) + 1.15, F.z);
        if (!selFr) selFr = elige(Ld, (f.mira ?? f.rotation.y) + .42, .13, 5.6 * G.zoom, 9, PI / 4.5);
        esf(Pd, selFr.az, selFr.el, selFr.d).add(Ld); libra(.3); obj = 3.2;
      } else if (m === 'evento' && G.nodo) {
        const n = G.nodo; Ld.set(n.x, n.y + 1.3, n.z);
        if (nodoEv !== n) { nodoEv = n; selEv = elige(Ld, n.dir + PI + G.evAz, G.evEl, G.evD); }
        esf(Pd, selEv.az, selEv.el, selEv.d).add(Ld); libra(); obj = 3;
      } else if (m === 'lugar' && G.lugar) {
        const o = G.lugar; deriva += dt * (o.vaiven ? .22 : (o.giro ?? .035)); const az = o.vaiven ? o.az + Math.sin(deriva) * o.vaiven : o.az + deriva;
        Ld.set(o.x, Math.max(0, W.alto(o.x, o.z)) + (o.dy || 0), o.z);
        esf(Pd, az, o.el, o.d).add(Ld); libra(); obj = o.ritmo || 1.6;
      } else if (m === 'dado' && G.dado) {
        const o = G.dado; Ld.set(o.x, o.y, o.z);
        if (!selDa) selDa = elige(Ld, o.az, o.el, o.d, 9, PI / 5);
        esf(Pd, selDa.az, selDa.el, selDa.d).add(Ld); libra(.4); obj = o.ritmo || 3;
      } else if (m === 'vuelo') {
        const o = G.v; o.x = clamp(o.x, -126, 126); o.z = clamp(o.z, -114, 124);
        Ld.set(o.x, Math.max(0, W.alto(o.x, o.z)) + (o.dy || 0) + 1, o.z); esf(Pd, o.az, o.el, o.d).add(Ld); libra(.5); obj = 7.5;
      } else {
        if (!G.mano) G.az += dt * G.gira;
        const tv = Math.tan(cam.fov * PI / 360), th = tv * cam.aspect, d = Math.max(124 / th, 124 / tv) * G.zoomIsla;
        Ld.set(CEN[0], CEN[1], CEN[2]); esf(Pd, G.az, G.elIsla, d).add(Ld); obj = 2.2;
      }
      // mirar alrededor: la cámara orbita alrededor del muñeco (o de lo que mira el modo) con los ángulos que dejó el jugador
      const o = G.ojo;
      if (o) {
        // el juego cambia de vista (tirada, evento, otro jugador): vuelve sola, salvo si el dedo sigue puesto
        if (!TAB[m]) sueltaOjo();
        else if (o.foco !== G.foco || o.modo !== m) { if (G.mano) { o.foco = G.foco; o.modo = m; } else sueltaOjo(); }
      }
      if (G.ojo) {
        if ((m === 'sigue' || m === 'frente') && f) S0.set(f.position.x, (f.base ?? f.position.y) + 1.15, f.position.z); else S0.copy(Ld);
        const kc = dt ? 1 - Math.exp(-dt * (f && f.anda ? 10 : 5)) : 1; o.cx += (S0.x - o.cx) * kc; o.cy += (S0.y - o.cy) * kc; o.cz += (S0.z - o.cz) * kc;
        Ld.set(o.cx, o.cy, o.cz); esf(Pd, o.az, o.el, o.d).add(Ld);
        // si algo grande tapa al muñeco desde ahí, la cámara se acerca (un rayo cada dos cuadros)
        if ((par ^= 1) || dt === 0) o.lib = despejado(Ld, Pd);
        const D = Ld.distanceTo(Pd), va = o.lib < D - .3 ? clamp((o.lib - .6) / D, .2, 1) : 1; o.ac = (o.ac ?? 1) + (va - (o.ac ?? 1)) * (1 - Math.exp(-dt * (va < (o.ac ?? 1) ? 7 : 1.3)));
        if (o.ac < .995) Pd.sub(Ld).multiplyScalar(o.ac).add(Ld);
        libra(.5); obj = G.mano ? 12 : 7;
        if (!G.mano) o.quieto += dt;
        const anda = !!(f && f.anda && (m === 'sigue' || m === 'frente'));
        if (anda) { if (o.parado > .45 && !G.mano) sueltaOjo(); o.parado = 0; } else o.parado += dt;
        if (o.quieto > ESPERA) sueltaOjo();
      }
      ritmo += (obj - ritmo) * Math.min(1, dt * 1.6);
    }
    function tick(dt, ya) {
      meta(dt);
      const k = ya ? 1 : 1 - Math.exp(-dt * ritmo);
      P.lerp(Pd, k); L.lerp(Ld, k);
      const h = W.alto(P.x, P.z) + 1.3; if (P.y < h) P.y = h;
      cam.position.copy(P); cam.lookAt(L);
      const dist = P.distanceTo(L), r = clamp(dist * 2.8, 34, 150) * (S.niv >= 3 ? 1.6 : 1);   // en ultra las sombras llegan más lejos (su mapa es el doble de fino)
      // lo que queda pegado al lente (un poste, una rama) no se dibuja: así nada chico puede tapar media pantalla
      const cerca = clamp(dist * .22, .5, 2); if (Math.abs(cam.near - cerca) > .03) { cam.near = cerca; cam.updateProjectionMatrix(); }
      q.subVectors(L, P).setY(0).normalize();
      S.scene.fog.near = dist * .6 + 95; S.scene.fog.far = dist + 580;
      S.sombra(L.x + q.x * r * .4, L.z + q.z * r * .4, r);
      foco = G.modo === 'lugar' && G.lugar && G.lugar.foco ? G.lugar.foco : G.modo === 'isla' || G.modo === 'vuelo' ? dist : G.modo === 'sigue' ? dist * 2.1 : dist * 1.5;
    }
    const corta = () => { ritmo = 2; tick(0, true); };

    /* ratón: arrastrar gira, la rueda acerca */
    let ult = null, boton = 0;
    // mueve el punto de la vista libre según lo que se arrastró en pantalla (dx, dy en puntos)
    function arrastra(dx, dy) {
      const o = G.v, s = 2 * o.d * Math.tan(cam.fov * PI / 360) / (view.clientHeight || 800), fx = -Math.sin(o.az), fz = -Math.cos(o.az), k = 1 / Math.max(.3, Math.sin(o.el));
      o.x += (-fz * -dx + fx * dy * k) * s; o.z += (fx * -dx + fz * dy * k) * s;
    }
    view.addEventListener('contextmenu', e => e.preventDefault());
    // acercar o alejar (k > 1 aleja): la rueda del ratón y el pellizco con dos dedos
    const zum = k => { if (G.modo === 'isla') G.zoomIsla = clamp(G.zoomIsla * k, .35, 1.35); else if (G.modo === 'vuelo') G.v.d = clamp(G.v.d * k, 4, 340); else if (TAB[G.modo]) { const o = abreOjo(); o.d = clamp(o.d * k, 3.5, 70); o.quieto = 0; } else G.zoom = clamp(G.zoom * k, .55, 2.8); };
    // en el celular: un dedo gira; dos dedos pellizcan para acercar y, en la vista libre, mueven la vista
    const dedos = new Map(); let pin = null;
    const mide2 = () => { const [a, b] = [...dedos.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; };
    const baja = (e, el) => {
      if (!G.libre) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); G.mano = true; try { el.setPointerCapture(e.pointerId); } catch (er) { }
      if (dedos.size === 2) { ult = null; pin = mide2(); } else if (dedos.size === 1) { ult = [e.clientX, e.clientY]; boton = e.shiftKey ? 2 : e.button; pin = null; }
    };
    view.addEventListener('pointerdown', e => baja(e, view));
    const mueve = e => {
      if (dedos.has(e.pointerId)) dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (pin && dedos.size >= 2) { const m = mide2(); zum(pin.d / m.d); if (G.modo === 'vuelo') arrastra(m.mx - pin.mx, m.my - pin.my); pin = m; return; }
      if (!ult) return; const dx = e.clientX - ult[0], dy = e.clientY - ult[1]; ult = [e.clientX, e.clientY];
      if (G.modo === 'isla') { G.az -= dx * .005; G.elIsla = clamp(G.elIsla + dy * .004, .2, 1.35); }
      else if (TAB[G.modo]) { if (Math.abs(dx) + Math.abs(dy) < .5 && !G.ojo) return; const o = abreOjo(); o.az -= dx * .006; o.el = clamp(o.el + dy * .004, .12, 1.45); o.quieto = 0; }
      else if (G.modo === 'vuelo') { if (boton) arrastra(dx, dy); else { G.v.az -= dx * .005; G.v.el = clamp(G.v.el + dy * .004, .06, 1.5); } }
    };
    const suelta = e => {
      dedos.delete(e.pointerId);
      if (dedos.size === 1) { pin = null; ult = [...dedos.values()][0].slice(); boton = 0; }   // queda un dedo: sigue girando sin saltos
      else if (!dedos.size) { ult = null; pin = null; G.mano = false; }
    };
    view.addEventListener('pointermove', mueve); view.addEventListener('pointerup', suelta); view.addEventListener('pointercancel', suelta);
    // las cartas con botones oscurecen la pantalla: arrastrar por fuera de la carta también mira alrededor
    const velo = document.getElementById('carta');
    if (velo) { velo.addEventListener('pointerdown', e => { if (e.target === velo) baja(e, velo); }); velo.addEventListener('pointermove', e => { if (dedos.has(e.pointerId)) mueve(e); }); velo.addEventListener('pointerup', suelta); velo.addEventListener('pointercancel', suelta); velo.addEventListener('wheel', e => { if (e.target === velo) { e.preventDefault(); zum(Math.exp(e.deltaY * .001)); } }, { passive: false }); }
    view.addEventListener('wheel', e => { e.preventDefault(); zum(Math.exp(e.deltaY * .001)); }, { passive: false });

    return {
      G, tick, corta, P, L, despejado, elige, arrastra, sueltaOjo, get acerca() { return acerca; }, get yawAuto() { return yawAuto; }, get foco() { return foco; }, get rumbo() { return rum; }, get mirando() { return !!G.ojo; },
      gira(d) { if (G.modo === 'isla') G.az += d; else if (G.modo === 'vuelo') G.v.az += d; else if (TAB[G.modo]) { const o = abreOjo(); o.az += d; o.quieto = 0; } else G.yaw += d; }
    };
  }
  return { crea, angdif };
})();
