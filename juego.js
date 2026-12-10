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

  /* ---------- dados ----------
     Mientras la persona decide, el dado flota y da vueltas despacio sobre la cabeza del muñeco (dadoEspera). Al tirar: el muñeco se agacha,
     brinca y lo avienta hacia adelante; el dado rebota dos veces dando vueltas, rueda, se para de canto un instante (en cámara lenta),
     cae, su cara de arriba brilla y el número sale grande sobre la cabeza. Con 2 o 3 dados, cada uno muestra lo suyo y luego la suma.
     Mientras gira suena un redoble que crece; con 6 hay fanfarria y con 1 un «oh, no». La cámara se pone de frente durante la tirada. */
  const CARA = { 5: [0, 0, 0], 1: [PI, 0, 0], 3: [-PI / 2, 0, 0], 6: [PI / 2, 0, 0], 2: [0, 0, PI / 2], 4: [0, 0, -PI / 2] }, dados = [], LADO = .64;
  let texBrillo = null;
  function brilloTex() {
    if (texBrillo) return texBrillo; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,236,170,.75)'); g.addColorStop(1, 'rgba(255,200,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return texBrillo = new T.CanvasTexture(c);
  }
  function hazDado(color) {
    const g = new T.Group(), c = new T.Group(), s = LADO, h = s / 2 + .002, d = .2 * LADO / .78; g.add(c); g.cubo = c;
    c.add(KF.box(s, s, s, color || '#fffdf6', { r: .24 }));
    const pip = (x, y, z, ax, col) => { const p = KF.E(.075 * LADO / .78, .075 * LADO / .78, .075 * LADO / .78, col || '#2b2530', { raw: true }); p.scale.setComponent(ax, .3); p.position.set(x, y, z); c.add(p); };
    [[0, 0], [d, d], [-d, -d], [d, -d], [-d, d]].forEach(([a, b]) => pip(a, h, b, 1)); pip(0, -h, 0, 1, '#e2483f'); c.children[c.children.length - 1].scale.set(1.5, .3, 1.5);
    [[0, 0], [d, d], [-d, -d]].forEach(([a, b]) => pip(a, b, h, 2));
    [[d, d], [-d, -d]].forEach(([a, b]) => pip(h, a, b, 0));
    [[d, d], [-d, -d], [d, -d], [-d, d]].forEach(([a, b]) => pip(-h, a, b, 0));
    [[d, d], [d, 0], [d, -d], [-d, d], [-d, 0], [-d, -d]].forEach(([a, b]) => pip(a, b, -h, 2));
    c.traverse(m => { m.castShadow = true; m.receiveShadow = false; });
    // el brillo de la cara de arriba al caer
    const br = new T.Mesh(new T.PlaneGeometry(s * 2.1, s * 2.1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: brilloTex(), color: new T.Color(2.4, 1.95, .95), transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    br.position.y = s / 2 + .02; br.visible = false; br.renderOrder = 4; g.add(br); g.brillo = br;
    g.visible = false; g.estado = 'oculto'; scene.add(g); return g;
  }
  const COLDADO = [null, '#fff1c9', '#e8f4ff'];
  // los dados de premio de los minijuegos: de color y con números en vez de puntos (oro 4 a 9, plata 3 a 8, bronce 2 a 7).
  // La partida pone E.tiposDado = ['oro', null…] antes de tirar: ese lugar lo ocupa el dado de premio.
  const DADOP = { oro: { c: '#ffc93d', t: '#7a4a00', base: 4 }, plata: { c: '#dfe7f0', t: '#3d4a5c', base: 3 }, bronce: { c: '#dd9455', t: '#5a2e0c', base: 2 } }, PREM = {};
  function hazDadoP(k) {
    const o = DADOP[k], g = new T.Group(), c = new T.Group(), s = LADO, h = s / 2 + .004; g.add(c); g.cubo = c; g.base = o.base;
    c.add(KF.box(s, s, s, o.c, { r: .24, gloss: 1 }));
    // cara j (la de j puntos en el dado normal) lleva el número base + j - 1
    const pone = (j, rot, pos) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = o.t; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 96px Fredoka, Nunito, sans-serif'; x.fillText(String(o.base + j - 1), 64, 70);
      if (o.base + j - 1 === 6 || o.base + j - 1 === 9) { x.fillRect(40, 112, 48, 8); }
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(s * .8, s * .8), new T.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false }));
      m.rotation.set(...rot); m.position.set(...pos); c.add(m);
    };
    pone(5, [-PI / 2, 0, 0], [0, h, 0]); pone(1, [PI / 2, 0, 0], [0, -h, 0]); pone(3, [0, 0, 0], [0, 0, h]); pone(6, [0, PI, 0], [0, 0, -h]); pone(2, [0, PI / 2, 0], [h, 0, 0]); pone(4, [0, -PI / 2, 0], [-h, 0, 0]);
    c.traverse(m => { m.castShadow = !!m.geometry && !m.geometry.parameters?.width; m.receiveShadow = false; });
    const br = new T.Mesh(new T.PlaneGeometry(s * 2.4, s * 2.4).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: brilloTex(), color: new T.Color(2.6, 2.1, .9), transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    br.position.y = s / 2 + .02; br.visible = false; br.renderOrder = 4; g.add(br); g.brillo = br;
    g.visible = false; g.estado = 'oculto'; scene.add(g); return g;
  }
  const premioDado = k => PREM[k] || (PREM[k] = hazDadoP(k));
  const todos = () => [...dados, ...Object.values(PREM)];
  const dado = i => { const k = E.tiposDado && E.tiposDado[i]; if (k && DADOP[k]) return premioDado(k); while (dados.length <= i) dados.push(hazDado(COLDADO[dados.length])); return dados[i]; };
  // dónde quedan los dados que flotan sobre la cabeza (de lado a lado según la cámara)
  function sobreCabeza(f, i, n, t, out) {
    const yaw = Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z), off = (i - (n - 1) / 2) * .95;
    return out.set(f.position.x + Math.cos(yaw) * off, f.position.y + (f.H || 1.8) * .9 + .95 + .07 * Math.sin(t * 2.4 + i * 1.3), f.position.z - Math.sin(yaw) * off);
  }
  // el dado que espera sobre la cabeza mientras la persona decide (o mientras la máquina se prepara)
  let flotaF = null, flotaN = 0, flotaT = 0;
  function dadoEspera(f, n = 1) {
    if (E.turbo) return;
    if (!f) { if (flotaF) flotaF.dadoArriba = false; flotaF = null; todos().forEach(d => { if (d.estado === 'flota') { d.visible = false; d.estado = 'oculto'; } }); return; }
    if (flotaF && flotaF !== f) flotaF.dadoArriba = false;
    flotaF = f; f.dadoArriba = true; flotaN = n; flotaT = 0;
    { const usa = new Set(Array.from({ length: n }, (_, i) => dado(i))); todos().forEach(d => { if (!usa.has(d) && d.estado === 'flota') { d.visible = false; d.estado = 'oculto'; } }); }
    for (let i = 0; i < n; i++) { const d = dado(i); if (d.estado !== 'flota') { d.estado = 'flota'; d.visible = true; d.brillo.visible = false; d.cubo.quaternion.random(); d.eje = new T.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); d.nace = tiempo; } }
  }
  const rnd = (a, b) => a + Math.random() * (b - a), QD = new T.Quaternion();
  let calDados = 0;
  function flotan(t, dt) {
    if (calDados && --calDados === 0) todos().forEach(d => { if (d.estado === 'calienta') { d.visible = d.brillo.visible = false; d.estado = 'oculto'; } });
    if (!flotaF) return; if (!flotaF.visible || HUD.foco !== flotaF) { dadoEspera(null); return; }
    flotaT += dt;
    for (let i = 0; i < flotaN; i++) {
      const d = dado(i); if (!d || d.estado !== 'flota') continue;
      sobreCabeza(flotaF, i, flotaN, t, d.position); const k = Math.min(1, (t - d.nace) / .3); d.scale.setScalar(Math.max(.001, k * (1 + .25 * Math.sin(k * PI)))); d.rotation.set(0, 0, 0);
      d.cubo.quaternion.premultiply(QD.setFromAxisAngle(d.eje, dt * (1.7 + .6 * Math.sin(t * .9 + i))));
    }
  }
  // altura del piso donde caen los dados: el terreno, el camino o una casilla (lo más alto que haya ahí)
  function piso(x, z, n) {
    let y = Math.max(0, W.alto(x, z)); if (!n) return y;
    const cerca = [n, ...n.next.map(i => N[i]), N[n.prev]].filter(Boolean);
    for (const m of cerca) if (Math.hypot(x - m.x, z - m.z) < (m.r || 1.1) * 1.05) y = Math.max(y, m.y + PY - .02);
    for (const m of cerca) for (const k of m.next) {
      const e = W.E[m.id + '>' + k]; if (!e) continue;
      for (let i = 0; i < e.pts.length - 1; i++) { const a = e.pts[i], b = e.pts[i + 1], bx = b.x - a.x, bz = b.z - a.z, L2 = bx * bx + bz * bz || 1, u = clamp(((x - a.x) * bx + (z - a.z) * bz) / L2, 0, 1), px = a.x + bx * u, pz = a.z + bz * u; if (Math.hypot(x - px, z - pz) < 1.05) y = Math.max(y, a.y + (b.y - a.y) * u + YC - .02); }
    }
    return y;
  }
  // dónde caen los dados: sobre el camino hacia la casilla siguiente, lejos de los bordes de las dos casillas
  function caida(f, n0, sig, rum) {
    const e = n0 && sig && W.E[n0.id + '>' + sig.id];
    if (!e) { const dir = new T.Vector3(Math.sin(rum), 0, Math.cos(rum)); return { p: f.position.clone().addScaledVector(dir, 2.3), dir }; }
    const L = e.L, lo = n0.r + .6, hi = L - sig.r - .75, s = hi > lo ? clamp(n0.r + 1.35, lo, hi) : (n0.r + L - sig.r) / 2, p = new T.Vector3();
    const r = sobre(e, s / L, p); return { p, dir: new T.Vector3(Math.sin(r), 0, Math.cos(r)) };
  }
  // la casilla donde está parado: la última a la que llegó si sigue encima; si no, la de disco más cercano (en la salida, con los cuatro repartidos, gana el disco grande)
  const nodoDe = f => { const u = f.ultNodo, P = f.position; if (u && Math.hypot(u.x - P.x, u.z - P.z) < (u.r || 1) + .3) return u;
    let m = null, dm = 1e9; for (const n of N) { const d = Math.hypot(n.x - P.x, n.z - P.z) - (n.r || 0); if (d < dm) { dm = d; m = n; } } return m; };
  const QA = new T.Quaternion(), QB = new T.Quaternion(), QF = new T.Quaternion(), EJ = new T.Vector3(), EJ2 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  // tira uno o varios dados sobre el muñeco; vals = lo que debe salir en cada uno; texto = lo que se anuncia (la suma, o «4+3» con las botas)
  async function tiraDados(f, vals, texto) {
    if (E.turbo) { dadoEspera(null); return; }
    const n = vals.length, n0 = nodoDe(f), ya = flotaF === f ? flotaN : 0;
    if (ya) { f.nDados = Math.max(1, n - (E.usaObj === 'doble' ? 1 : 0)); E.usaObj = null; }   // cuántos dados flotarán la próxima vez
    // los que faltan aparecen sobre la cabeza (en el turno de una máquina, todos)
    dadoEspera(f, n); const nuevos = n > ya;
    if (nuevos) { E.son('atrapa'); await tw(.32, () => { }); }
    flotaF = null; f.dadoArriba = false;
    // hacia dónde: adelante, por el camino (hacia la casilla siguiente)
    const sig = n0 && N[n0.next[0]], rum = sig ? Math.atan2(sig.x - n0.x, sig.z - n0.z) : (f.rumbo ?? f.rotation.y);
    const base = f.position.y, cae = caida(f, n0, sig, rum), perp = new T.Vector3(cae.dir.z, 0, -cae.dir.x);
    f.mira = Math.atan2(cae.p.x - f.position.x, cae.p.z - f.position.z);
    vista('dado', { x: (f.position.x + cae.p.x) / 2, y: base + .95, z: (f.position.z + cae.p.z) / 2, az: f.mira + .55, el: .5, d: 7.2 + f.position.distanceTo(cae.p) * .45, ritmo: 3.2 });
    // cada dado con su camino: vuelo, dos rebotes, un giro rápido en el piso y el último giro en cámara lenta
    const ult = n - 1, rapido = E.vel > 1.5;
    const ds = vals.map((v, i) => {
      // cada dado cae en su sitio del camino (uno junto al otro); el vuelo y los rebotes se reparten lo que falta
      const d = dado(i), fin = cae.p.clone().addScaledVector(perp, (i - ult / 2) * .78 + rnd(-.06, .06)).addScaledVector(cae.dir, rnd(-.12, .12) + (i % 2) * .15);
      const di = new T.Vector3(fin.x - f.position.x, 0, fin.z - f.position.z), dist = di.length() || 1; di.multiplyScalar(1 / dist);
      const aire = Math.max(.9, dist - LADO * 2), D = [aire * .6, aire * .26, aire * .14], P = [f.position.clone()], p = f.position.clone();
      for (const x of D) { p.addScaledVector(di, x); P.push(p.clone()); }
      fin.copy(p).addScaledVector(di, LADO * 2); const gy = piso(fin.x, fin.z, n0); P.forEach((q, j) => { if (j) q.y = Math.max(gy, piso(q.x, q.z, n0)); });
      const tf = .44 + .04 * i, tb1 = .3, tb2 = .2, tq = .14, tfin = i === ult ? (rapido ? .5 : .66) : .34, tse = .12, ini = i * .03;
      const T0 = [ini, ini + tf, ini + tf + tb1, ini + tf + tb1 + tb2, ini + tf + tb1 + tb2 + tq, ini + tf + tb1 + tb2 + tq + tfin, ini + tf + tb1 + tb2 + tq + tfin + tse];
      const w0 = 16, w1 = 11, w2 = 8, th3 = PI, th2 = th3 + w2 * tb2, th1 = th2 + w1 * tb1, th0 = th1 + w0 * tf;
      const yawF = Math.atan2(di.x, di.z), qf = new T.Quaternion().setFromAxisAngle(UP, yawF).multiply(new T.Quaternion().setFromEuler(new T.Euler(...CARA[d.base ? Math.max(1, Math.min(6, v - d.base + 1)) : v])));
      return { d, v, di, eje: new T.Vector3().crossVectors(UP, di).normalize(), P, gy, T0, th: [th0, th1, th2, th3], fi0: rnd(2.2, 4.5) * (Math.random() < .5 ? -1 : 1), qf, q0: d.cubo.quaternion.clone(), s0: d.position.clone(), fin, listo: false, golpes: 0 };
    });
    const TT = Math.max(...ds.map(o => o.T0[6]));
    // 1) se agacha y avienta (la pose 'lanza' de gestos.js; GESTO.fase lleva el avance)
    f.modo = 'lanza'; GESTO.fase(f, 0); let solto = false;
    await tw(.56, (k, dt) => {
      GESTO.fase(f, k); if (k > .58 && !solto) { solto = true; E.son('lanza'); GESTO.brinco(f, .32, .42); }
      ds.forEach((o, i) => { sobreCabeza(f, i, n, tiempo, o.d.position); o.d.position.y -= .3 * Math.sin(Math.min(1, k / .6) * PI / 2) - (k > .6 ? (k - .6) * 1.2 : 0); o.d.position.x += Math.sin(tiempo * 40 + i) * .012 * (k < .6 ? k : 0); o.d.scale.setScalar(1); o.d.cubo.quaternion.premultiply(QD.setFromAxisAngle(o.d.eje || UP, dt * (2 + k * 9))); });
    });
    ds.forEach(o => { o.s0.copy(o.d.position); o.q0.copy(o.d.cubo.quaternion); o.d.estado = 'vuela'; });
    f.modo = null;
    // 2) vuela, rebota y rueda; el redoble crece; 3) en el último giro, cámara lenta
    let rr = 0, quedan = n;
    const golpe = v => E.son('golpe', { v });
    await tw(TT, (k, dt) => {
      const t = k * TT;
      rr += dt * (9 + 13 * Math.min(1, t / (TT - .4))); if (rr >= 1 && t < TT - .12) { rr = 0; SON.e('rr', { v: .15 + .8 * Math.min(1, t / TT) }); }
      for (const o of ds) {
        const { T0, P } = o; let th = 0, fi = 0, b = 0; const d = o.d, c = d.position;
        if (t < T0[0]) continue;
        if (t < T0[3]) {   // por el aire
          const seg = t < T0[1] ? 0 : t < T0[2] ? 1 : 2, u = (t - T0[seg]) / (T0[seg + 1] - T0[seg]), A = seg ? P[seg] : o.s0, B = P[seg + 1], h = [1.05, .5, .22][seg];
          const ya = seg ? A.y + LADO * .58 : A.y, yb = B.y + LADO * (seg === 2 ? .5 : .58);
          c.set(A.x + (B.x - A.x) * u, ya + (yb - ya) * u + 4 * h * u * (1 - u), A.z + (B.z - A.z) * u);
          th = o.th[seg] + (o.th[seg + 1] - o.th[seg]) * u; fi = o.fi0 * (1 - ss(T0[0], T0[3], t));
        } else {             // en el piso: un giro rápido y el último, con la pausa de canto
          const q = t < T0[4], u = q ? (t - T0[3]) / (T0[4] - T0[3]) : Math.min(1, (t - T0[4]) / (T0[5] - T0[4]));
          let be; if (q) be = PI / 2 * Math.pow(u, 1.3);
          else if (o === ds[ult] && !rapido) be = u < .3 ? 40 * (1 - (1 - u / .3) ** 2) : u < .74 ? 40 + 6.5 * (u - .3) / .44 + .8 * Math.sin(u * 40) : 46.5 + 43.5 * ((u - .74) / .26) ** 2;
          else be = u < .45 ? 44 * (1 - (1 - u / .45) ** 2) : 44 + 46 * ((u - .45) / .55) ** 2;
          if (!q) be *= PI / 180;
          const c0 = q ? P[3] : P[3].clone().addScaledVector(o.di, LADO), r = LADO / Math.SQRT2, an = PI / 4 + Math.min(PI / 2, be);
          c.set(c0.x + o.di.x * (LADO / 2 - r * Math.cos(an)), o.gy + r * Math.sin(an), c0.z + o.di.z * (LADO / 2 - r * Math.cos(an)));
          th = (q ? PI : PI / 2) - Math.min(PI / 2, be);
          if (t >= T0[5]) { const us = Math.min(1, (t - T0[5]) / (T0[6] - T0[5])); c.copy(o.fin); c.y = o.gy + LADO / 2 + .035 * Math.sin(us * PI); b = .07 * Math.sin(us * PI * 2) * (1 - us); th = 0; }
        }
        // giro: alrededor del eje de rodar (th) y un bamboleo de lado (fi) que se apaga antes de tocar el piso
        QF.setFromAxisAngle(o.eje, -th - b); QB.setFromAxisAngle(o.di, -fi); QA.copy(QF).multiply(QB).multiply(o.qf);
        const mez = ss(T0[0], T0[0] + .14, t); if (mez < 1) QA.slerp(o.q0, 1 - mez);   // del giro que traía al giro planeado, sin salto
        d.cubo.quaternion.copy(QA); d.scale.setScalar(1);
        // sonidos: cada vez que toca el piso
        const toca = t >= T0[1] ? (t >= T0[2] ? (t >= T0[3] ? (t >= T0[4] ? 4 : 3) : 2) : 1) : 0;
        while (o.golpes < toca) { o.golpes++; golpe([1, .7, .45, .32][o.golpes - 1]); if (o.golpes === 1) GESTO.polvo(c.clone().setY(o.gy), 4, '#f6ecdc', { sp: .9, s: .1, vy: .3 }); }
        if (!o.listo && t >= T0[5]) {   // ¡cayó! la cara de arriba brilla y su número sale encima
          o.listo = true; quedan--; E.son('tumba'); d.brillo.visible = true; d.brillo.scale.setScalar(.01); GESTO.chispas(c.clone().setY(o.gy + LADO + .05), 8, .25, .8);
          if (n > 1) o.et = HUD.marca(d, String(o.v), 'dado', LADO * .5 + .42);
        }
        if (o.listo) { const kb = Math.min(1, (t - T0[5]) / .25); d.brillo.scale.setScalar(Math.max(.01, kb * (1 + .3 * Math.sin(kb * PI)))); d.brillo.material.opacity = .95; }
      }
    });
    // 4) el número grande sobre la cabeza y la cara de cada quien
    const total = vals.reduce((a, b) => a + b, 0), extra = typeof texto === 'string' && texto.includes('+');
    const tono = n === 1 ? Math.min(6, vals[0]) : (total >= n * 5 ? 6 : vals.every(v => v === 1) ? 1 : 3);
    SON.e('sale', { n: tono }); HUD.numero(texto, tono === 6 ? 'seis' : tono === 1 ? 'uno' : '');
    if (tono === 6) { f.gesto('risa'); f.modo = 'brinca'; GESTO.brinco(f, .4, .45); GESTO.chispas(v3.copy(f.position).setY(f.position.y + 2.4), 14, .5, 1.1); }
    else if (tono === 1) { f.gesto('triste'); f.modo = 'encoge'; }
    else f.gesto('wow');
    await tw(extra ? .95 : .62, k => { ds.forEach(o => { o.d.brillo.material.opacity = .95 - .55 * k; }); });
    // 5) los dados se esfuman y la cámara vuelve detrás del muñeco para caminar
    ds.forEach(o => { GESTO.polvo(o.d.position.clone().setY(o.gy), 5, '#ffffff', { sp: .8, s: .14, vy: .6 }); if (o.et) HUD.desmarca(o.et); });
    vista('sigue', f); f.gesto('feliz'); f.modo = null;
    await tw(.18, k => { ds.forEach(o => { o.d.scale.setScalar(Math.max(.001, 1 - k)); }); });
    ds.forEach(o => { o.d.visible = false; o.d.estado = 'oculto'; o.d.brillo.visible = false; }); E.tiposDado = null;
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
      if (k >= 1) { f.anda = false; f.ultNodo = o.atras ? a : b; pasoHecho = o.atras ? null : f; }
    });
  }
  // al dar el último paso (el contador de pasos baja de 1 a 0 justo después de caminar) el muñeco «cae» en la casilla
  let pasoHecho = null;
  HUD.E.alPaso = (k, antes) => { const f = HUD.foco; if (k === 0 && antes === 1 && f && pasoHecho === f && !E.turbo) GESTO.reacciona(f, 'aterriza', { nodo: f.ultNodo }); pasoHecho = null; };
  // salto en arco hasta la casilla n
  function salta(f, n, dur = 1, h = 3) {
    const x0 = f.position.x, y0 = f.position.y, z0 = f.position.z, b0 = f.base ?? y0; if (Math.hypot(n.x - x0, n.z - z0) > .05) f.mira = f.rumbo = Math.atan2(n.x - x0, n.z - z0);
    f.anda = 'cae';
    return tw(dur, k => { const s = Math.sin(k * PI), e = k * k * (3 - 2 * k); f.position.set(x0 + (n.x - x0) * e, y0 + (n.y + PY - y0) * e + s * h, z0 + (n.z - z0) * e); f.base = b0 + (n.y - b0) * e + s * h * .6; if (k >= 1) { f.anda = false; f.rumbo = f.mira = n.dir; } });
  }
  /* ---------- el avión de la Playa: el muñeco sube al avión y baja en paracaídas sobre la casilla n ----------
     1) en la pista se agacha, brinca y se pierde en el cielo (el avión despega: lo pone la zona del aeropuerto); 2) la vista salta a El Alto;
     3) baja meciéndose con un paracaídas de gajos de colores; al tocar el piso el paracaídas se desinfla y se levanta polvo. */
  let para = null;
  function hazParacaidas() {
    const g = new T.Group(), tela = new T.Group(), R = 1.45, cols = ['#ff6b6b', '#fffdf6', '#ffc93d', '#fffdf6', '#3b9cf2', '#fffdf6', '#2fbf6b', '#fffdf6'];
    cols.forEach((c, i) => { const m = new T.Mesh(new T.SphereGeometry(R, 4, 7, i / 8 * PI * 2, PI / 4, 0, PI * .46), new T.MeshStandardMaterial({ color: c, roughness: .62, side: T.DoubleSide })); m.castShadow = true; tela.add(m); });
    const ojal = new T.Mesh(new T.CylinderGeometry(.16, .16, .05, 12), new T.MeshStandardMaterial({ color: '#fffdf6', roughness: .6 })); ojal.position.y = R + .01; tela.add(ojal);
    tela.scale.y = .58; g.add(tela);
    // cuerdas: de la orilla de la tela a los hombros
    const cu = new T.MeshBasicMaterial({ color: '#5a4636' }), y0 = R * Math.cos(PI * .46) * .58, rr = R * Math.sin(PI * .46), cuerdas = new T.Group();
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .3, p0 = new T.Vector3(Math.cos(a) * rr * .96, y0, Math.sin(a) * rr * .96), p1 = new T.Vector3(Math.cos(a) * .2, -1.05, Math.sin(a) * .16), L = p0.distanceTo(p1);
      const m = new T.Mesh(new T.CylinderGeometry(.018, .018, L, 4), cu); m.position.copy(p0).add(p1).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, p0.clone().sub(p1).normalize()); cuerdas.add(m); }
    g.add(cuerdas); g.tela = tela; g.cuerdas = cuerdas; g.visible = false; scene.add(g); return g;
  }
  async function paracaidas(f, desde, n, alSaltar) {
    if (E.turbo) return;
    const pa = para || (para = hazParacaidas()), H = (f.H || 1.8) * .9, x0 = f.position.x, y0 = f.position.y, z0 = f.position.z, s0 = f.scale.x, fl = f.flecha.visible, aro = f.aroEq && f.aroEq.visible;
    f.flecha.visible = false; if (f.aroEq) f.aroEq.visible = false;
    // 1) despega: se agacha y brinca en arco hacia la pista, por donde sube el avión (que despega detrás de la terminal), y se pierde en el cielo
    const ax = -4, az = 101, ay = 13;   // a dónde brinca: arriba de la pista, por donde pasa el avión
    vista('lugar', { x: (x0 + ax) / 2 - 2, z: (z0 + az) / 2, dy: 5, d: 34, az: PI + .5, el: .3, giro: .02, ritmo: 3, foco: 34 });
    f.modo = 'lanza'; GESTO.fase(f, 0); await tw(.45, k => GESTO.fase(f, k * .6)); f.modo = 'brinca'; E.son('boing');
    f.mira = f.rumbo = Math.atan2(ax - x0, az - z0);
    await tw(1.15, k => { const e = k * (2 - k); f.position.set(x0 + (ax - x0) * e, y0 + (ay - y0) * e + Math.sin(k * PI) * 6, z0 + (az - z0) * e); f.scale.setScalar(Math.max(.001, s0 * (1 - Math.max(0, k - .6) / .4))); });
    f.visible = false; f.scale.setScalar(s0); f.modo = null;
    await tw(.8, () => { });
    if (alSaltar) await alSaltar();
    // 2) la vista a El Alto: baja desde arriba con el paracaídas abierto; la cámara lo sigue de cerca mientras baja
    const yF = n.y + PY, alto0 = 20, r0 = n.dir || 0, dx = -Math.sin(r0) * 3.5, dz = -Math.cos(r0) * 3.5;
    f.position.set(n.x + dx, yF + alto0, n.z + dz); f.base = f.position.y - .4; f.visible = true; f.rumbo = f.mira = r0; f.modo = 'festeja'; f.gesto('risa');
    pa.visible = true; pa.scale.setScalar(.01); pa.tela.scale.y = .58; pa.position.set(f.position.x, f.position.y + H + 1.15, f.position.z);
    const el0 = CAM.G.el, d0 = CAM.G.d; CAM.G.el = .12; CAM.G.d = 12.5; vista('sigue', f); CAM.corta(); E.son('zas');
    await tw(3.1, (k, dt) => {
      const e = 1 - Math.pow(1 - k, 1.5), sw = Math.sin(k * PI * 3.2) * (1 - k) * .9;
      f.position.set(n.x + dx * (1 - e) + Math.cos(r0) * sw, yF + alto0 * (1 - e), n.z + dz * (1 - e) - Math.sin(r0) * sw); f.base = f.position.y - .4 * (1 - k);
      pa.position.set(f.position.x, f.position.y + H + 1.15, f.position.z); pa.rotation.z = -sw * .14; pa.rotation.x = Math.cos(k * PI * 3.2) * (1 - k) * .08;
      pa.scale.setScalar(Math.min(1, .01 + k * 7)); CAM.G.el = .12 + .2 * k;
    });
    CAM.G.el = el0; CAM.G.d = d0;
    f.position.set(n.x, yF, n.z); f.base = n.y; f.ultNodo = n; f.modo = null; f.flecha.visible = fl; if (f.aroEq && aro) f.aroEq.visible = true;
    GESTO.polvo(f.position.clone().setY(n.y + .3), 8, '#f6ecdc', { sp: 1.1, s: .14, vy: .5 }); E.son('pisa'); GESTO.brinco(f, .25, .3);
    // 3) el paracaídas se desinfla y cae a un lado
    await tw(.5, k => { pa.tela.scale.y = .58 * (1 - k * .85); pa.position.y = f.position.y + (H + 1.15) * (1 - k * .7); pa.rotation.z = k * .9; pa.scale.setScalar(Math.max(.01, 1 - k * .5)); });
    pa.visible = false; pa.rotation.set(0, 0, 0); vista('sigue', f);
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
    G.modo = modo; if (modo === 'evento') G.nodo = o; else if (modo === 'lugar') G.lugar = o; else if (modo === 'dado') G.dado = o; else if (o && o.isObject3D) G.foco = o;
  }
  function verMapa(v) { mapa = v ?? !mapa; if (fija) return mapa; if (mapa) CAM.G.modo = 'isla'; else { const [m, o] = vistaAct; vista(m, o); } return mapa; }
  // vista libre (explorar la isla): mientras dura, lo que pida el juego con vista() solo se apunta y se aplica al salir
  function explora(v) { fija = !!v; if (fija) CAM.G.modo = 'vuelo'; else if (mapa) CAM.G.modo = 'isla'; else { const [m, o] = vistaAct; vista(m, o); } }

  /* ---------- Mirar: pasear la vista por la isla en cualquier momento de la partida (botón Mirar, tecla V) ----------
     El juego se queda esperando (en pausa) y la cámara vuela libre como en «Explorar la isla»: arrastrar gira, clic derecho o dos dedos mueven,
     la rueda o el pellizco acercan, doble clic (o dos toques) lleva la vista ahí, el mapita también; W A S D, Q E, R F, Z X con el teclado.
     «Volver» (o V, Esc, Espacio) regresa al turno con la cámara de siempre. */
  let mirando = false, pausa0 = false, metaM = null;
  const teclasM = new Set(), rayo = new T.Raycaster();
  function mirar(v) {
    v = v == null ? !mirando : !!v; if (v === mirando || !W || mini || E.turbo) return mirando;
    if (v && ($('#hud').hidden || !$('#menu').hidden || !$('#ayuda').hidden || (!$('#carta').hidden && !$('#carta').classList.contains('sola')) || (typeof EXPLORA !== 'undefined' && EXPLORA.abierto))) return mirando;
    mirando = v;
    if (v) {
      pausa0 = E.pausa; HUD.pausa(true); CAM.sueltaOjo(); metaM = null;
      const c = cam.position, l = CAM.L, d = c.distanceTo(l) || 12;
      Object.assign(CAM.G.v, { x: l.x, z: l.z, dy: clamp(l.y - Math.max(0, W.alto(l.x, l.z)) - 1, 0, 6), d: clamp(d * 1.5, 12, 300), az: Math.atan2(c.x - l.x, c.z - l.z), el: clamp(Math.asin(clamp((c.y - l.y) / d, -1, 1)) + .3, .35, 1.2) });
      explora(true); $('#hud').classList.add('mirando'); $('#mirar').hidden = false; E.son('carta');
    } else {
      explora(false); $('#mirar').hidden = true; $('#hud').classList.remove('mirando'); teclasM.clear(); metaM = null; if (!pausa0) HUD.pausa(false); E.son('toc');
    }
    $('#bMirar').setAttribute('aria-pressed', v); return mirando;
  }
  // punto del suelo bajo un punto de la pantalla
  function sueloEn(cx, cy) {
    const r = view.getBoundingClientRect(); rayo.setFromCamera({ x: (cx - r.left) / r.width * 2 - 1, y: -((cy - r.top) / r.height) * 2 + 1 }, cam);
    const o = rayo.ray.origin, d = rayo.ray.direction; let t = 0;
    for (let i = 0; i < 500 && t < 1200; i++) { const x = o.x + d.x * t, z = o.z + d.z * t, falta = o.y + d.y * t - Math.max(0, W.alto(x, z)); if (falta <= .05) return [x, z]; t += Math.max(.3, falta * .5); }
    return null;
  }
  const irA = (x, z, d) => { const v = CAM.G.v; metaM = { x0: v.x, z0: v.z, d0: v.d, x, z, d: d ?? v.d, k: 0 }; };
  function mueveMirar(dt) {
    const v = CAM.G.v;
    if (metaM) { metaM.k = Math.min(1, metaM.k + dt / .8); const k = ss(0, 1, metaM.k); v.x = metaM.x0 + (metaM.x - metaM.x0) * k; v.z = metaM.z0 + (metaM.z - metaM.z0) * k; v.d = metaM.d0 + (metaM.d - metaM.d0) * k; if (metaM.k >= 1) metaM = null; }
    const t = c => teclasM.has(c); let mx = 0, mz = 0, gi = 0, inc = 0, zo = 0; const rap = t('ShiftLeft') || t('ShiftRight') ? 2.6 : 1;
    if (t('KeyW') || t('ArrowUp')) mz += 1; if (t('KeyS') || t('ArrowDown')) mz -= 1; if (t('KeyD') || t('ArrowRight')) mx += 1; if (t('KeyA') || t('ArrowLeft')) mx -= 1;
    if (t('KeyQ')) gi -= 1; if (t('KeyE')) gi += 1; if (t('KeyR')) inc += 1; if (t('KeyF')) inc -= 1; if (t('KeyZ') || t('Equal') || t('NumpadAdd')) zo -= 1; if (t('KeyX') || t('Minus') || t('NumpadSubtract')) zo += 1;
    if (mx || mz || gi || inc || zo) { metaM = null; const vel = Math.max(7, v.d * .85) * rap * dt, fx = -Math.sin(v.az), fz = -Math.cos(v.az); v.x += (fx * mz - fz * mx) * vel; v.z += (fz * mz + fx * mx) * vel; v.az += gi * 1.5 * dt; v.el = clamp(v.el + inc * dt, .06, 1.5); v.d = clamp(v.d * Math.exp(zo * 1.5 * dt), 4, 340); }
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '')) return;
    if (!mirando) { if (e.code === 'KeyV' && !e.repeat && W && !mini && !$('#hud').hidden) { e.preventDefault(); e.stopImmediatePropagation(); mirar(true); } return; }
    e.stopImmediatePropagation();
    const c = e.code || ({ Escape: 'Escape', m: 'KeyM', M: 'KeyM', ' ': 'Space', Enter: 'Enter' })[e.key] || '';   // el mando manda teclas sin código
    if (['Escape', 'KeyV', 'Space', 'Enter', 'KeyM'].includes(c)) { e.preventDefault(); if (!e.repeat) mirar(false); return; }
    teclasM.add(e.code); if (/^(Arrow|Page)/.test(e.code)) e.preventDefault();
  }, true);
  addEventListener('keyup', e => { teclasM.delete(e.code); }, true); addEventListener('blur', () => teclasM.clear());
  view.addEventListener('dblclick', e => { if (!mirando) return; const p = sueloEn(e.clientX, e.clientY); if (p) irA(p[0], p[1], Math.max(9, CAM.G.v.d * .55)); });
  view.addEventListener('pointerdown', () => { if (mirando) metaM = null; });
  { let toque = null; view.addEventListener('pointerup', e => { if (!mirando || e.pointerType !== 'touch') return; const t = performance.now(); if (toque && t - toque.t < 320 && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 28) { toque = null; const p = sueloEn(e.clientX, e.clientY); if (p) irA(p[0], p[1], Math.max(9, CAM.G.v.d * .55)); } else toque = { t, x: e.clientX, y: e.clientY }; }); }
  $('#mapa').addEventListener('click', e => { if (!mirando) return; e.stopImmediatePropagation(); const r = e.currentTarget.getBoundingClientRect(), p = HUD.mapaMundo((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); irA(p[0], p[1], Math.min(CAM.G.v.d, 60)); }, true);
  $('#bMirar').addEventListener('click', () => mirar(true)); $('#bVolver').addEventListener('click', () => mirar(false));
  // tocar el dado que flota también lo tira (un toque corto, sin arrastrar)
  { let pd = null; view.addEventListener('pointerdown', e => { pd = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    view.addEventListener('pointerup', e => { if (!pd || mirando || !flotaF || !HUD.tirando) return; const q = pd; pd = null; if (performance.now() - q.t > 400 || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 10) return;
      const r = view.getBoundingClientRect(); rayo.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, cam);
      const vis = todos().filter(d => d.estado === 'flota'); if (vis.some(d => rayo.ray.distanceSqToPoint(d.position) < .6)) HUD.tira(); }); }

  /* ---------- minijuegos ---------- */
  // abre el minijuego y devuelve el orden en que quedaron (índices de `jugadores`, del primero al último)
  // o = { formato: 'libre' | '2v2' | '1v3', equipo: [0 o 1 por jugador], solo (en 1v3, el índice del que va solo), foto (sacar la foto del final para el álbum) }
  let fotoMini = null;
  async function minijuego(id, jugadores, mudo, dif = 1, o = {}) {
    const capa = $('#mini'); capa.hidden = false; capa.innerHTML = ''; $('#hud').classList.add('fuera');
    let orden; fotoMini = null;
    try {
      const extra = o.formato && o.formato !== 'libre' && Array.isArray(o.equipo) ? { formato: o.formato, equipo: o.equipo.slice(), solo: o.formato === '1v3' ? o.solo : undefined, equipos: o.equipos || undefined } : { formato: 'libre' };
      mini = MINI.abre(id, Object.assign({ renderer: S.renderer, jugadores, capa, mudo, nivel: dif }, extra));   // nivel = qué tan listas son las máquinas (0 fáciles … 2 difíciles)
      mini.tam(S.ancho, S.alto);
      orden = await mini.fin;
      if (o.foto) fotoMini = await Promise.race([captura(), new Promise(r => setTimeout(() => r(null), 800))]);
    } catch (e) { console.error('minijuego', e); orden = jugadores.map((_, i) => i); }
    try { if (mini) mini.cierra(); } catch (e) { console.error(e); }
    mini = null; capa.hidden = true; capa.innerHTML = ''; $('#hud').classList.remove('fuera'); S.mide(); prev = performance.now();
    return orden;
  }

  /* ---------- fotos para el álbum del final ----------
     captura() devuelve (en el próximo cuadro, justo después de pintarlo) la imagen del juego recortada a 4:3 y chiquita, en JPEG. */
  const pedidas = [];
  // captura(w, q, who): con who, la foto se saca con una cámara aparte, de frente y un poco desde arriba de esa figura (que no la tape el cerro)
  // si esa figura no se ve (adentro del teleférico, en un minijuego…), se espera hasta 8 s a que aparezca; si no, no hay foto (nunca una de otro)
  function captura(w = 560, q = .74, who = null, enc = null) { if (E.turbo || document.hidden) return Promise.resolve(null); return new Promise(res => pedidas.push({ w, q, res, who, enc, hasta: performance.now() + 8000 })); }
  // el primer ángulo desde donde nada tapa a la figura (un rayo de la figura a la cámara: no cuentan los muñecos ni lo que no se ve)
  const rayoF = new T.Raycaster(), vF = new T.Vector3(), dF = new T.Vector3();
  function seVe(o) { for (let x = o; x; x = x.parent) { if (!x.visible) return false; if (x.userData && x.userData.esFig) return false; } return true; }
  function buenAngulo(f, y, d, ops) {
    QUIEN.forEach(q => { if (figs[q]) figs[q].userData.esFig = true; }); if (para) para.userData.esFig = true;
    for (const [az, el] of ops) {
      vF.set(f.position.x, y, f.position.z); dF.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      rayoF.set(vF, dF); rayoF.camera = cam; rayoF.near = .3; rayoF.far = d;
      const h = rayoF.intersectObjects(scene.children, true).find(x => seVe(x.object) && !(x.object.material && x.object.material.transparent && x.object.material.opacity < .6));
      if (!h) return [az, el];
    }
    return ops[ops.length - 2];   // todo tapado: desde bien arriba
  }
  function sacaFotos(tablero) {
    if (!pedidas.length) return; const cv = S.renderer.domElement, l = pedidas.splice(0);
    for (const o of l) {
      try {
        const f = o.who && figs[o.who];
        if (o.who && (!tablero || !f || !f.visible)) { if (performance.now() < o.hasta) pedidas.push(o); else o.res(null); continue; }
        if (f) {
          // con paracaídas se aleja un poco y mira más arriba, para que salga la tela; los otros muñecos que estén pegados se esconden un momento
          const e = o.enc || {}, p0 = cam.position.clone(), q0 = cam.quaternion.clone(), d = e.d || 6.8, y = f.position.y + (e.dy ?? 1.1), a0 = f.rotation.y;
          W.poda(f.position, lejos());
          const [az, el] = buenAngulo(f, y, d, [[a0 + .5, e.el ?? .6], [a0 - .6, e.el ?? .6], [a0 + 1.6, .75], [a0 - 1.7, .75], [a0 + .5, 1.15], [a0 + PI, .8]]);
          const tapan = QUIEN.map(q => figs[q]).filter(g => g && g !== f && g.visible && g.position.distanceTo(f.position) < 2.6); tapan.forEach(g => { g.visible = false; });
          cam.position.set(f.position.x + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, f.position.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(f.position.x, y, f.position.z); cam.updateMatrixWorld();
          W.poda(cam.position, lejos()); S.pinta(scene, cam, d, Object.assign({}, fxT, fx)); copia(o);
          tapan.forEach(g => { g.visible = true; });
          cam.position.copy(p0); cam.quaternion.copy(q0); cam.updateMatrixWorld(); W.poda(cam.position, lejos()); S.pinta(scene, cam, CAM.foco, Object.assign({}, fxT, fx)); continue;
        }
        copia(o);
      } catch (e) { o.res(null); }
    }
    function copia(o) {
      try {
        const W0 = cv.width, H0 = cv.height, ar = 4 / 3; let sw = W0, sh = W0 / ar; if (sh > H0) { sh = H0; sw = H0 * ar; }
        const c = document.createElement('canvas'); c.width = Math.round(Math.min(o.w, sw)); c.height = Math.round(c.width / ar);
        c.getContext('2d').drawImage(cv, (W0 - sw) / 2, (H0 - sh) / 2, sw, sh, 0, 0, c.width, c.height); o.res(c.toDataURL('image/jpeg', o.q));
      } catch (e) { o.res(null); }
    }
  }

  /* ---------- el aro del equipo de color (minijuegos 2 contra 2 y 1 contra 3): azul, rojo o ninguno ---------- */
  const AROEQ = { azul: '#2f7bf5', rojo: '#f03e3e' };
  function aroEquipo(who, c) {
    const f = figs[who]; if (!f) return; let a = f.aroEq;
    if (!c) { if (a) a.visible = false; return; }
    // el aro de color va encima de un borde blanco un poco más ancho (el borde queda abajo, para que no tape el color)
    if (!a) { a = f.aroEq = new T.Group(); const t = new T.Mesh(new T.TorusGeometry(.7, .09, 8, 48).rotateX(PI / 2), new T.MeshBasicMaterial({ color: '#fff' })), b = new T.Mesh(new T.TorusGeometry(.7, .13, 6, 48).rotateX(PI / 2), new T.MeshBasicMaterial({ color: '#ffffff' })); t.position.y = .05; b.position.y = -.06; b.scale.y = .5; a.add(b, t); a.tor = t; a.position.y = .05; f.add(a); }
    a.tor.material.color.set(AROEQ[c] || c); a.visible = true;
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

  /* ---------- las casillas que siguen: un aro que late para saber hacia dónde va el camino ---------- */
  const brillos = [];
  function brilla(ids, col) {
    brillos.forEach(m => { m.visible = false; }); if (E.turbo || !N) return;
    (ids || []).forEach((id, i) => {
      const n = N[id]; if (!n) return; let m = brillos[i];
      if (!m) { m = new T.Mesh(new T.TorusGeometry(1, .085, 8, 44).rotateX(PI / 2), new T.MeshBasicMaterial({ color: '#fff3b8', transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 5; m.userData.siempre = true; scene.add(m); brillos.push(m); }
      m.position.set(n.x, n.y + .42, n.z); m.userData.r = (n.r || 1.1) * 1.12; m.material.color.set(col || '#fff3b8'); m.visible = true;
    });
  }
  const latenBrillos = t => { for (const m of brillos) if (m.visible) { const k = (t * 1.3) % 1; m.scale.setScalar(m.userData.r * (1 + k * .45)); m.material.opacity = .95 * (1 - k); } };

  /* ---------- cada cuadro ---------- */
  function cuadro(now) {
    const crudo = (now - prev) / 1000, dt = Math.min(.05, crudo); prev = now; tiempo += dt;
    if (!E.pausa) for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt * E.vel; const k = Math.min(1, w.t / w.dur); w.fn(k, dt); if (k >= 1) { tweens.splice(i, 1); w.res(); } }
    if (mini) { S.renderer.shadowMap.autoUpdate = true; try { mini.tick(dt); S.pinta(mini.escena, mini.camara, 30, { dof: 0, vin: .16 }); sacaFotos(); } catch (e) { console.error(e); } requestAnimationFrame(cuadro); return; }
    for (const f of W.anim) f(tiempo, dt);
    for (const q of QUIEN) {
      const f = figs[q]; if (!f || !f.visible) continue;
      f.anim(tiempo, GESTO.modo(f));
      const obj = f.mira ?? Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z);
      f.rotation.y += angdif(obj, f.rotation.y) * (1 - Math.exp(-dt * 10));
      if (f.flecha.visible) { f.flecha.position.y = f.H + .42 + .09 * Math.sin(tiempo * 5); f.flecha.rotation.y = tiempo * 2; }
    }
    flotan(tiempo, dt); latenBrillos(tiempo); if (mirando) mueveMirar(dt);
    for (const f of alCuadro) f(tiempo, dt);
    if (tarde !== tardeM) ponTarde(Math.abs(tardeM - tarde) < .004 ? tardeM : tarde + (tardeM - tarde) * Math.min(1, dt * .9));
    CAM.tick(dt);
    W.poda(cam.position, lejos());
    HUD.tick(dt, cam, S.ancho, S.alto, v3);
    const sm = S.renderer.shadowMap, cada = SOMBRA_CADA[qL]; sm.autoUpdate = false; sm.needsUpdate = cada === 1 || ++nCuadro % cada === 0;
    fxT.t = tiempo; S.pinta(scene, cam, CAM.foco, Object.assign({}, fxT, fx)); sacaFotos(true); mideFluidez(crudo);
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
    HUD.mapaCrea(W); CAM.corta(); GESTO.arranca();
    // los dados se arman y se dibujan diminutos frente a la cámara unos cuadros: así se compilan antes de la primera tirada (sin tirón)
    for (let i = 0; i < 3; i++) dado(i);
    cam.getWorldDirection(v3); todos().forEach((d, i) => { d.position.copy(cam.position).addScaledVector(v3, 4 + i * .3); d.scale.setScalar(1e-3); d.visible = d.brillo.visible = true; d.estado = 'calienta'; }); calDados = 4;
    HUD.E.dadoEspera = (on, extra) => dadoEspera(on ? HUD.foco : null, ((HUD.foco && HUD.foco.nDados) || 1) + (extra || 0));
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
    for (const q of QUIEN) { const f = figs[q]; if (!f || !f.visible) continue; f.anim(tiempo, GESTO.modo(f)); const obj = f.mira ?? Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z); f.rotation.y += angdif(obj, f.rotation.y) * (1 - Math.exp(-dt * 10)); }
    flotan(tiempo, dt); for (const f of alCuadro) f(tiempo, dt);
    CAM.tick(dt);
  }

  return {
    S, scene, cam, figs, RET, QUIEN, DEF, PY, tw, arma, ponFig, retrato, tiraDados, dadoEspera, brilla, premioDado, camina, salta, coloca, acomoda, vista, verMapa, explora, mirar, minijuego, calidad, foto, avanza, paracaidas, captura, aroEquipo,
    get fotoMini() { return fotoMini; },
    get mirando() { return mirando; },
    cadaCuadro: f => alCuadro.push(f),
    calidades: ['auto', 'ultra', 'alta', 'media', 'baja'], nombreCalidad: m => NOMCAL[m] || m, nivelNombre: () => NOMNIV[qL],
    get modoCalidad() { return qModo; }, get gpu() { return GPU; }, get fuerte() { return fuerte; },
    get W() { return W; }, get N() { return N; }, get CAM() { return CAM; }, get tiempo() { return tiempo; }, get mini() { return mini; }, get mapa() { return mapa; }, get nivel() { return qL; }, get ritmo() { return ritmo; },
    set fx(o) { fx = o; }, get fx() { return fx; }
  };
})();
