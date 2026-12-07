'use strict';
/* La isla: terreno, adornos y tablero.
   MUNDO.build(K) arma todo y devuelve { g, nodos, via, anim, inicio, cima, g3 }.
   El tablero es una lista de casillas (nodos) con sus caminos: nodo.next = a qué casillas se puede seguir. */
const MUNDO = (() => {
  const T = THREE, PI = Math.PI, { mix, rad } = KIT;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd(), pick = a => a[Math.floor(rnd() * a.length)];
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const gy = (o, a) => { o.rotation.y = a; return o; };

  const C = {
    sand: '#f6d389', tierra: '#cfa672', grass: '#7dd45c', grass2: '#58bd55', altl: '#c98f5e', alt: '#ecc98f', vl: ['#6e5650', '#5f4947', '#523d3e'], vt: ['#8d746a', '#7b625c', '#6b5350'], lava: '#ff5416',
    water: '#3db3ec', water2: '#93e0f7', foam: '#ffffff', floor: '#f3dccd', leaf: '#4fb56c', leaf2: '#7fd08a', trunk: '#a0694a', nut: '#7a4f2e', rock: '#bdb4ae', arco: '#e6c59a', monte: '#938eb0', nieve: '#ffffff',
    pad: '#fffaf0', piedrita: '#fff6e0', madera: '#dba96c', madera2: '#b97f4c', teja: '#e2674a', muro: '#fff7ea', oro: '#ffc93d', vidrio: '#3c4a5c', nube: '#ffffff', camino: '#ddd5cd'
  };
  const TIPOS = {
    salida: { c: '#2fbf6b', n: 'Salida', d: 'Aquí empiezan todos.' },
    azul: { c: '#3b9cf2', n: 'Azul', d: 'Ganas 3 monedas.' },
    roja: { c: '#f0564f', n: 'Roja', d: 'Pierdes 3 monedas.' },
    sorpresa: { c: '#a66bf0', n: 'Sorpresa', d: 'Sale una carta. Puede ser buena o mala.' },
    robo: { c: '#39404f', n: 'Robo', d: 'Le quitas 4 monedas a un rival.' },
    estrella: { c: '#ffab0f', n: 'Estrella', d: 'Al pasar por aquí puedes comprar una estrella.' },
    trufi: { c: '#ff8a3c', n: 'Trufi', d: 'Si caes aquí, el trufi te lleva gratis a la otra parada.' },
    teleferico: { c: '#19b8a6', n: 'Teleférico', d: 'Al pasar o caer aquí puedes pagar 3 monedas y cruzar la ciudad.' },
    puerta: { c: '#ffffff', n: 'Puerta', d: 'Solo pasas si tienes las estrellas que pide.' },
    lava: { c: '#ff5a1f', n: 'Lava', d: 'Te quemas y regresas a la entrada del volcán.' },
    cima: { c: '#ffc93d', n: 'La cima', d: 'El primero en llegar gana la partida.' }
  };
  const ZONAS = ['La Playa', 'El Valle', 'La Altura', 'El Volcán'];

  /* ---------- forma del terreno ---------- */
  const SANDS = [{ x: 0, z: -2.5, R: 20.5, k: 1.3, w: .6 }, { x: 11.2, z: -14.6, R: 7.4, k: 4.1, w: .5 }, { x: -13.6, z: 12.4, R: 4.4, k: 2.6, w: .6 }], SY = .32;
  const VAL = { x: -4.4, z: -1.0, R: 8.4, k: .4, w: .5, y: 1.05 };
  const ALT = { x: 7.4, z: -6.6, R: 6.6, k: 2.2, w: .3, y: 2.3 };
  const VOL = { x: -3.6, z: -12.8, w: .2, R: [6.0, 4.3, 2.7], k: [1.7, 2.7, 3.7], y: [3.4, 4.4, 5.4] };
  const LP = [0, 11.8, 7.4, 2.6], LV = [-4.8, -.4, 4.4, 4.7], LA = [7.4, -6.6, 4.3, 4.0];   // lazos del tablero: centro y radios
  const dentro = (B, x, z, R = B.R, k = B.k) => Math.hypot(x - B.x, z - B.z) < rad(Math.atan2(z - B.z, x - B.x), R, k, B.w);
  function alto(x, z) {
    for (let i = 2; i >= 0; i--) if (dentro(VOL, x, z, VOL.R[i], VOL.k[i])) return VOL.y[i];
    if (dentro(ALT, x, z)) return ALT.y; if (dentro(VAL, x, z)) return VAL.y;
    for (const B of SANDS) if (dentro(B, x, z)) return SY;
    return .1;
  }
  const borde = (B, a, d = 0) => { const r = rad(a, B.R, B.k, B.w) + d; return [B.x + Math.cos(a) * r, B.z + Math.sin(a) * r]; };

  /* ---------- tablero ---------- */
  function elipse(cx, cz, rx, rz, n, a0, dir) {
    const N = 720, pts = [], L = [0], out = [];
    for (let i = 0; i <= N; i++) { const a = a0 + dir * i / N * PI * 2; pts.push([cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]); if (i) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    for (let i = 0, j = 0; i < n; i++) { const d = L[N] * i / n; while (L[j + 1] < d) j++; out.push(pts[j]); }
    return out;
  }
  function tablero() {
    const N = [];
    const add = (x, z, tipo, zona, ex) => { const n = Object.assign({ id: N.length, x, z, y: alto(x, z), tipo, zona, next: [], prev: -1, rango: zona * 100 }, ex); N.push(n); return n; };
    const lazo = (c, n, a0, dir, tipos, zona) => { const ns = elipse(c[0], c[1], c[2], c[3], n, a0, dir).map((p, i) => add(p[0], p[1], tipos[i], zona, { cx: c[0], cz: c[1] })); ns.forEach((q, i) => { const m = ns[(i + 1) % n]; q.next.push(m.id); m.prev = q.id; }); return ns; };
    const cerca = (ns, x, z) => ns.reduce((a, b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a);
    // sube de f hacia `to`: la puerta queda arriba, pegada al borde
    const sube = (f, to, d, pide, zona) => {
      const dx = to.x - f.x, dz = to.z - f.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; let t = .5;
      while (t < L && alto(f.x + ux * t, f.z + uz * t) < to.y - .01) t += .02;
      const G = add(f.x + ux * (t + d), f.z + uz * (t + d), 'puerta', zona, { pide }); f.next.push(G.id); G.next.push(to.id); return G;
    };
    const P = lazo(LP, 16, PI / 2, -1, ['salida', 'azul', 'azul', 'sorpresa', 'roja', 'estrella', 'azul', 'robo', 'azul', 'sorpresa', 'azul', 'roja', 'azul', 'sorpresa', 'azul', 'roja'], 0);
    const V = lazo(LV, 15, PI / 2, 1, ['azul', 'roja', 'azul', 'trufi', 'sorpresa', 'azul', 'estrella', 'robo', 'azul', 'trufi', 'azul', 'sorpresa', 'roja', 'azul', 'sorpresa'], 1);
    const A = lazo(LA, 13, 2.69, -1, ['azul', 'sorpresa', 'teleferico', 'roja', 'azul', 'estrella', 'robo', 'azul', 'sorpresa', 'roja', 'teleferico', 'azul', 'sorpresa'], 2);
    V[3].otro = V[9].id; V[9].otro = V[3].id; A[2].otro = A[10].id; A[10].otro = A[2].id;
    const F1 = cerca(P, -4.4, 9.7), G1 = sube(F1, V[0], .78, 1, 1), F2 = cerca(V, -.9, -2.7), G2 = sube(F2, A[0], .72, 2, 2), F3 = cerca(A, 3.65, -8.55);
    const th0 = Math.atan2(F3.z - VOL.z, F3.x - VOL.x), vp = (r, a) => [VOL.x + Math.cos(a) * r, VOL.z + Math.sin(a) * r];
    const G3 = add(...vp(5.2, th0), 'puerta', 3, { pide: 3 }); F3.next.push(G3.id);
    let last = G3, k = 0; const sig = (r, a, tipo) => { const n = add(...vp(r, a), tipo, 3, { rango: 300 + (++k) }); last.next.push(n.id); n.prev = last.id; last = n; return n; };
    const da = 1.92 / 5.2, db = 1.92 / 3.5, tb = th0 + da * 4 + .3;
    ['azul', 'roja', 'sorpresa', 'azul'].forEach((t, i) => sig(5.2, th0 + da * (i + 1), t));
    ['robo', 'lava', 'azul'].forEach((t, i) => sig(3.5, tb - db * i, t));
    const cima = sig(1.45, tb - db * 2 - .3, 'cima');
    return { N, P, V, A, G: [G1, G2, G3], F: [F1, F2, F3], cima, sub: [[F1, G1], [F2, G2], [F3, G3], [N[G3.id + 4], N[G3.id + 5]], [N[G3.id + 7], cima]] };
  }

  /* ---------- dibujos de las casillas ---------- */
  const icos = {};
  function icono(tipo, pide) {
    const key = tipo + (pide || ''); if (icos[key]) return icos[key];
    const c = icos[key] = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), W = '#ffffff', bg = TIPOS[tipo].c;
    x.fillStyle = bg; x.fillRect(0, 0, 256, 256); x.fillStyle = W; x.strokeStyle = W; x.lineCap = x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const txt = (s, sz, px = 128, py = 136, f = W) => { x.fillStyle = f; x.font = `600 ${sz}px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; x.fillText(s, px, py); };
    const star = (cx, cy, R, f) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 - PI / 2, q = i % 2 ? R * .47 : R; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); };
    const rb = (px, py, w, h, r, f) => { x.fillStyle = f; x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); x.fill(); };
    const dot = (cx, cy, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(cx, cy, r, 0, PI * 2); x.fill(); };
    if (tipo === 'azul') txt('+3', 150);
    else if (tipo === 'roja') txt('−3', 150);
    else if (tipo === 'sorpresa') txt('?', 190, 128, 140);
    else if (tipo === 'estrella') star(128, 134, 96, W);
    else if (tipo === 'puerta') { star(88, 132, 66, '#ffab0f'); txt(String(pide), 130, 192, 138, '#4a3b32'); }
    else if (tipo === 'robo') { x.beginPath(); x.ellipse(128, 128, 94, 48, 0, 0, PI * 2); x.fill(); for (const s of [1, -1]) { x.fillStyle = bg; x.beginPath(); x.ellipse(128 + s * 42, 128, 24, 17, -s * .2, 0, PI * 2); x.fill(); } }
    else if (tipo === 'trufi') { rb(44, 74, 168, 92, 26, W); rb(60, 88, 38, 32, 7, bg); rb(108, 88, 38, 32, 7, bg); rb(156, 88, 40, 32, 7, bg); for (const px of [88, 170]) { dot(px, 168, 26, bg); dot(px, 168, 17, W); } }
    else if (tipo === 'teleferico') { x.lineWidth = 12; x.beginPath(); x.moveTo(36, 74); x.lineTo(220, 46); x.stroke(); x.lineWidth = 10; x.beginPath(); x.moveTo(128, 60); x.lineTo(128, 104); x.stroke(); rb(76, 100, 104, 100, 24, W); rb(92, 118, 72, 38, 8, bg); }
    else if (tipo === 'lava') {
      x.beginPath(); x.moveTo(128, 28); x.bezierCurveTo(150, 80, 208, 110, 208, 164); x.bezierCurveTo(208, 210, 172, 234, 128, 234); x.bezierCurveTo(84, 234, 48, 210, 48, 164); x.bezierCurveTo(48, 130, 76, 118, 84, 84); x.bezierCurveTo(100, 100, 108, 110, 112, 124); x.bezierCurveTo(124, 100, 130, 66, 128, 28); x.fill();
      x.fillStyle = '#ffd23e'; x.beginPath(); x.ellipse(128, 186, 34, 40, 0, 0, PI * 2); x.fill();
    }
    else if (tipo === 'salida') { x.lineWidth = 15; x.beginPath(); x.moveTo(86, 54); x.lineTo(86, 208); x.stroke(); x.beginPath(); x.moveTo(98, 54); x.lineTo(198, 94); x.lineTo(98, 134); x.closePath(); x.fill(); }
    else if (tipo === 'cima') { x.fillStyle = '#8a5412'; x.beginPath(); [[56, 172], [46, 86], [94, 126], [128, 60], [162, 126], [210, 86], [200, 172]].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fill(); rb(56, 182, 144, 22, 8, '#8a5412'); }
    return c;
  }

  /* ---------- geometrías sueltas ---------- */
  function estrellaGeo(R, d) {
    const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 + PI / 2, q = i % 2 ? R * .5 : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: d * .5, bevelSize: R * .1, bevelSegments: 3, curveSegments: 4 }); g.translate(0, 0, -d / 2); return g;
  }
  // Junta muchas piezas quietas en pocas mallas (una por material) para que el celular no trabaje de más.
  function fusionar(root) {
    root.updateMatrixWorld(true);
    const sets = new Map(), v = new T.Vector3(), nm = new T.Matrix3(), inv = new T.Matrix4().copy(root.matrixWorld).invert(), mm = new T.Matrix4(), out = new T.Group();
    root.traverse(m => {
      if (!m.isMesh) return;
      const key = m.material.uuid + (m.castShadow ? 'c' : '') + (m.receiveShadow ? 'r' : '');
      let s = sets.get(key); if (!s) sets.set(key, s = { mat: m.material, cast: m.castShadow, rec: m.receiveShadow, pos: [], nor: [], uv: [], idx: [], hasUv: !!m.material.map });
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, base = s.pos.length / 3;
      mm.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(mm);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(mm); s.pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); s.nor.push(v.x, v.y, v.z);
        if (s.hasUv) s.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) s.idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) s.idx.push(base + i);
    });
    sets.forEach(s => {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(s.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(s.nor, 3)); if (s.hasUv) g.setAttribute('uv', new T.Float32BufferAttribute(s.uv, 2)); g.setIndex(s.idx);
      const m = new T.Mesh(g, s.mat); m.castShadow = s.cast; m.receiveShadow = s.rec; out.add(m);
    });
    return out;
  }

  // Material del estilo "juguete de colección": plástico con una capa de barniz.
  const estilo = seg => ({
    kind: 'smooth', seg, round: .24, bev: .16,
    mat: (c, o) => {
      const m = new T.MeshPhysicalMaterial({ color: c, roughness: o.gloss ? .12 : .42, clearcoat: .6, clearcoatRoughness: .3, envMapIntensity: .45 });
      if (o.op) { m.transparent = true; m.opacity = o.op; }
      if (o.glow) { m.emissive = new T.Color(c); m.emissiveIntensity = o.glow; }
      return m;
    }
  });

  /* ---------- la isla ---------- */
  function build(K) {
    seed = 7;
    const g = new T.Group(), suelo = new T.Group(), fijo = new T.Group(), vivo = new T.Group(), anim = [], via = {}, E = K.E, M = K.M;
    const B = tablero(), N = B.N;
    const capa = (Bl, R, k, y0, y1, c, bev = .12, o) => at(M(KIT.layerGeo(R, k, y0, y1, bev, 96, Bl.w), c, o), Bl.x, 0, Bl.z);
    const tapa = (Bl, R, k, y0, y1, cl, ct) => { suelo.add(capa(Bl, R, k, y0, y1 - .16, cl, .05), capa(Bl, R + .07, k, y1 - .2, y1, ct, .1)); };

    /* terreno y agua */
    SANDS.forEach(S => suelo.add(capa(S, S.R, S.k, -.7, SY, C.sand, .2)));
    tapa(VAL, VAL.R, VAL.k, .1, VAL.y, C.tierra, C.grass);
    suelo.add(capa(ALT, ALT.R + .3, ALT.k, .1, 1.25, mix(C.altl, '#000000', .06), .1));
    tapa(ALT, ALT.R, ALT.k, .1, ALT.y, C.altl, C.alt);
    VOL.R.forEach((R, i) => tapa(VOL, R, VOL.k[i], i ? VOL.y[i - 1] - .1 : .1, VOL.y[i], C.vl[i], C.vt[i]));
    suelo.add(at(K.layer(33, 0, -.5, .1, C.water, 0, { gloss: 1 }), 0, 0, -2.5));
    const piso = new T.Mesh(new T.CircleGeometry(160, 48).rotateX(-PI / 2), K.mat(C.floor)); piso.position.y = -.52; piso.receiveShadow = true; suelo.add(piso);
    SANDS.forEach((S, i) => {
      suelo.add(at(K.ring(S.R, S.k, S.w, -1, 1.7, C.water2), S.x, .112 + i * .001, S.z), at(K.ring(S.R, S.k, S.w, -.3, .28, C.foam), S.x, .124, S.z));
      const f = at(K.ring(S.R, S.k, S.w, .7, .86, C.foam, { op: .7 }), S.x, .118, S.z); vivo.add(f); anim.push(t => { const s = 1 + .006 * Math.sin(t * 1.3 + i); f.scale.set(s, 1, s); });
    });

    /* casillas */
    const padGeo = new T.CylinderGeometry(.58, .62, .1, 40), topGeo = new T.CylinderGeometry(.47, .47, .06, 40), icoGeo = new T.CircleGeometry(.455, 40).rotateX(-PI / 2), icoMats = {};
    const icoMat = n => { const key = n.tipo + (n.pide || ''); if (!icoMats[key]) { const tx = new T.CanvasTexture(icono(n.tipo, n.pide)); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; icoMats[key] = new T.MeshPhysicalMaterial({ map: tx, roughness: .4, clearcoat: .6, clearcoatRoughness: .3, envMapIntensity: .45 }); } return icoMats[key]; };
    N.forEach(n => {
      n.r = n.tipo === 'cima' ? 1.5 : n.tipo === 'salida' || n.tipo === 'puerta' ? 1.14 : 1;
      const p = new T.Group(), ic = new T.Mesh(icoGeo, icoMat(n)); ic.receiveShadow = true;
      p.add(at(M(padGeo, C.pad), 0, .05, 0), at(M(topGeo, TIPOS[n.tipo].c), 0, .12, 0), at(ic, 0, .152, 0)); p.scale.set(n.r, 1, n.r); fijo.add(at(p, n.x, n.y, n.z));
    });

    /* escaleras, puertas y piedritas del camino */
    function escalera(a, b) {
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; let t = .5;
      while (t < L && alto(a.x + ux * t, a.z + uz * t) < b.y - .01) t += .02;
      const rise = b.y - a.y, run = Math.max(.42, Math.min(rise * 1.25, t - .72)), t0 = t - run, n = Math.max(3, Math.round(rise / .17)), s = new T.Group();
      for (let i = 0; i < n; i++) s.add(at(K.box(1.0, .1, +(run / n + .1).toFixed(2), C.madera, { r: .3 }), 0, a.y + rise * (i + 1) / n - .05, t0 + run * (i + .5) / n));
      for (const sd of [1, -1]) { const b2 = K.box(.1, .17, +(Math.hypot(run, rise) + .3).toFixed(2), C.madera2, { r: .4 }); b2.rotation.x = -Math.atan2(rise, run); s.add(at(b2, sd * .56, a.y + rise / 2 - .04, t0 + run / 2)); }
      s.position.set(a.x, 0, a.z); s.rotation.y = Math.atan2(ux, uz); fijo.add(s);
      via[a.id + '>' + b.id] = [a.x + ux * (t0 + run * .5), a.y + rise * .5, a.z + uz * (t0 + run * .5)];
      return { x: a.x + ux * t, z: a.z + uz * t, ang: Math.atan2(ux, uz) };
    }
    const sGeo = estrellaGeo(.2, .07), sGeoG = estrellaGeo(.5, .16);
    function arco(e, y, pide) {
      const p = new T.Group(), col = ['#19b8a6', '#ff7a59', '#a66bf0'][pide - 1];
      for (const s of [1, -1]) p.add(at(K.cyl(.15, .19, 3.0, C.pad), s * 1.12, 1.5, 0), at(K.ball(.24, col), s * 1.12, 3.1, 0), at(K.cyl(.26, .3, .16, col), s * 1.12, .08, 0));
      p.add(at(K.box(2.5, .62, .16, col, { r: .4 }), 0, 2.72, 0));
      for (let i = 0; i < pide; i++) for (const f of [1, -1]) p.add(at(M(sGeo, C.oro, { gloss: 1 }), (i - (pide - 1) / 2) * .56, 2.72, f * .11));
      p.rotation.y = e.ang; fijo.add(at(p, e.x + Math.sin(e.ang) * .12, y, e.z + Math.cos(e.ang) * .12));
    }
    B.sub.forEach(([a, b], i) => { const e = escalera(a, b); if (i < 3) arco(e, b.y, b.pide); });
    const pGeo = new T.CylinderGeometry(.11, .12, .05, 14);
    N.forEach(a => a.next.forEach(id => {
      const b = N[id]; if (via[a.id + '>' + id]) return;
      const L = Math.hypot(b.x - a.x, b.z - a.z), n = L > 1.8 ? 2 : 1;
      for (let i = 1; i <= n; i++) { const t = (a.r * .62 + (L - a.r * .62 - b.r * .62) * i / (n + 1)) / L, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; fijo.add(at(M(pGeo, C.piedrita), x, alto(x, z) + .025, z)); }
    }));

    /* dónde ya hay algo, para no encimar adornos */
    const ocup = [];
    N.forEach(n => ocup.push([n.x, n.z, .78 * n.r]));
    Object.values(via).forEach(v => ocup.push([v[0], v[2], 1.0]));
    N.forEach(a => a.next.forEach(id => { const b = N[id]; ocup.push([(a.x + b.x) / 2, (a.z + b.z) / 2, .5]); }));
    const libre = (x, z, r) => { for (const o of ocup) if (Math.hypot(x - o[0], z - o[1]) < r + o[2]) return false; return true; };
    const plano = (x, z, r, y) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(d => Math.abs(alto(x + d[0], z + d[1]) - y) < .01);
    const pon = (o, x, z, r, y = alto(x, z)) => { ocup.push([x, z, r]); fijo.add(at(o, x, y, z)); return o; };
    function siembra(n, y, caja, r, fn) {
      for (let i = 0, ok = 0; i < n * 40 && ok < n; i++) { const x = rr(caja[0], caja[1]), z = rr(caja[2], caja[3]); if (!plano(x, z, r + .3, y) || !libre(x, z, r)) continue; pon(fn(), x, z, r, y); ok++; }
    }

    /* piezas */
    function palma(h, lean) {
      const p = new T.Group(), n = 5; let x = 0, y = 0;
      for (let i = 0; i < n; i++) { const L = h / n, a = lean * (i + .5) / n * 1.4, s = K.cyl(.1 - i * .008, .125 - i * .008, +(L * 1.12).toFixed(2), C.trunk); s.rotation.z = -a; p.add(at(s, x + Math.sin(a) * L / 2, y + Math.cos(a) * L / 2, 0)); x += Math.sin(a) * L; y += Math.cos(a) * L; }
      const top = new T.Group(); top.position.set(x, y, 0); p.add(top);
      for (let i = 0; i < 7; i++) { const q = new T.Group(), f = E(.66, .05, .21, i % 2 ? C.leaf : C.leaf2); f.position.x = .58; q.add(f); q.rotation.y = i / 7 * PI * 2 + .3; q.rotation.z = -.42 - (i % 2) * .16; top.add(q); }
      top.add(at(K.ball(.1, C.nut), .1, -.1, .08), at(K.ball(.1, C.nut), -.08, -.12, -.06));
      p.rotation.y = rr(0, 6.28); return p;
    }
    function arbol(s = 1, c1 = C.leaf, c2 = C.leaf2) {
      const p = new T.Group(); p.add(at(K.cyl(.09, .12, .6, C.trunk), 0, .3, 0), at(K.ball(.56, c1), 0, 1.0, 0), at(K.ball(.4, c2), .32, 1.3, .12), at(K.ball(.34, c2), -.3, 1.22, -.12));
      p.scale.setScalar(s); p.rotation.y = rr(0, 6.28); return p;
    }
    const arbusto = (r, c = C.leaf2) => at(E(r * 1.3, r, r * 1.1, c), 0, r * .5, 0);
    const roca = (r, c = C.rock) => { const o = E(r * 1.2, r * .8, r, c); o.position.y = r * .3; o.rotation.y = rr(0, 3); const p = new T.Group(); p.add(o); return p; };
    function sombrilla(c) {
      const p = new T.Group(); p.add(at(K.cyl(.035, .035, 1.5, '#ffffff'), 0, .75, 0), at(K.cone(.95, .4, c), 0, 1.62, 0), at(K.ball(.06, '#ffffff'), 0, 1.84, 0));
      const tw = K.box(.6, .05, 1.15, mix(c, '#ffffff', .35), { r: .4 }); tw.rotation.y = .3; p.add(at(tw, .75, .03, .2)); return p;
    }
    function casaValle() {
      const p = new T.Group(), w = rr(.85, 1.1), d = rr(.8, 1.0), h = rr(.6, .78);
      p.add(at(K.box(+w.toFixed(1), +h.toFixed(1), +d.toFixed(1), C.muro, { r: .12 }), 0, h / 2, 0));
      const rf = M(new T.ConeGeometry(Math.max(w, d) * .82, .5, 4), C.teja); rf.rotation.y = PI / 4; p.add(at(rf, 0, h + .23, 0));
      p.add(at(K.box(.22, .36, .05, C.trunk, { sharp: 1, raw: 1 }), 0, .18, d / 2), at(K.box(.2, .2, .05, C.water2, { sharp: 1, raw: 1 }), w * .3, h * .6, d / 2), at(K.box(.2, .2, .05, C.water2, { sharp: 1, raw: 1 }), -w * .3, h * .6, d / 2));
      p.rotation.y = rr(-.6, .6); return p;
    }
    function casaAltura() {
      const p = new T.Group(), w = pick([.7, .8, .9]), d = pick([.7, .8]), h = pick([.6, .8, 1.0, 1.3]), c = pick(['#cf6f48', '#d9825a', '#c4603d', '#e09468']);
      p.add(at(K.box(w, h, d, c, { r: .08 }), 0, h / 2, 0), at(K.box(w + .1, .07, d + .1, pick(['#9fb3c4', '#b9c4cc', '#b5532f', '#a94a2b', '#8fa6b8']), { sharp: 1 }), 0, h + .035, 0));
      for (let fy = .35; fy < h - .1; fy += .42) for (const fx of [-.2, .2]) p.add(at(K.box(.15, .18, .04, pick([C.vidrio, '#ffe9a8']), { sharp: 1, raw: 1 }), fx * w / .8, fy, d / 2 + .005));
      p.rotation.y = rr(-.5, .5); return p;
    }
    function edificio() {
      const p = new T.Group(), h = pick([1.9, 2.4, 2.9]), c = pick(['#f3e3c6', '#e8d2bd', '#d9e3ea']);
      p.add(at(K.box(1.0, h, .9, c, { r: .08 }), 0, h / 2, 0), at(K.box(1.08, .08, .98, '#b9c4cc', { sharp: 1 }), 0, h + .04, 0));
      for (let fy = .4; fy < h - .15; fy += .4) for (const fx of [-.3, 0, .3]) p.add(at(K.box(.16, .2, .04, C.vidrio, { sharp: 1, raw: 1 }), fx, fy, .455));
      p.rotation.y = rr(-.4, .4); return p;
    }
    function trufi(c) {   // minibús; mira hacia +z
      const t = new T.Group(), gl = { r: .2, raw: 1, gloss: 1 };
      t.add(at(K.box(.74, .62, 1.5, '#fdfbf5', { r: .3 }), 0, .5, 0), at(K.box(.76, .13, 1.52, c, { r: .2 }), 0, .36, 0), at(K.box(.77, .2, 1.0, C.vidrio, gl), 0, .62, -.12), at(K.box(.6, .22, .06, C.vidrio, gl), 0, .6, .74));
      for (const sx of [1, -1]) for (const sz of [.45, -.45]) { const w = K.cyl(.16, .16, .1, '#2a2a30'); w.rotation.z = PI / 2; t.add(at(w, sx * .36, .16, sz)); }
      t.add(at(K.box(.34, .1, .2, C.oro, { r: .3 }), 0, .86, .45), at(K.ball(.05, '#fff3b0', { raw: 1 }), .24, .36, .76), at(K.ball(.05, '#fff3b0', { raw: 1 }), -.24, .36, .76));
      return t;
    }
    function nube() { const p = new T.Group(), c = C.nube; p.add(E(.8, .42, .5, c), at(E(.55, .36, .42, c), .7, -.06, .05), at(E(.5, .32, .4, c), -.68, -.08, -.04), at(E(.45, .34, .36, c), .15, .22, 0)); p.traverse(m => { m.castShadow = false; }); return p; }
    const barra = (p, q, r, c) => { const a = new T.Vector3(...p), b = new T.Vector3(...q), m = M(new T.CylinderGeometry(r, r, a.distanceTo(b), 6), c, { noShadow: 1 }); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); return m; };
    const fuera = (n, d) => { const dx = n.x - n.cx, dz = n.z - n.cz, L = Math.hypot(dx, dz); return [n.x + dx / L * d, n.z + dz / L * d, Math.atan2(dx, dz)]; };

    /* PLAYA (Los Cabos): el Arco, palapas, sombrillas, muelle, ballena */
    {
      const S = SANDS[0], u = [Math.cos(2.21), Math.sin(2.21)], cA = [SANDS[2].x, SANDS[2].z], A = (d, o) => fijo.add(at(o, cA[0] + u[0] * d, 0, cA[1] + u[1] * d)), ar = C.arco;
      const r1 = new T.Group(); r1.add(at(E(1.7, 1.25, 1.4, ar), 0, .5, 0), at(E(1.1, .8, 1.0, mix(ar, '#ffffff', .12)), 1.3, .4, .7)); A(-.6, r1); ocup.push([cA[0] - u[0] * .6, cA[1] - u[1] * .6, 2.2]);
      A(2.2, at(E(1.5, 1.9, 1.3, mix(ar, '#000000', .04)), 0, .9, 0));
      const arc = new T.Group(), aro = M(new T.TorusGeometry(1.3, .62, 12, 28, PI), ar); aro.scale.set(1, 1.2, 1.25);
      arc.add(at(aro, 0, .1, 0), at(E(1.25, 2.5, 1.25, mix(ar, '#000000', .03)), -2.0, .9, 0), at(E(1.5, .75, 1.0, mix(ar, '#ffffff', .06)), -.9, 2.15, 0), at(E(.8, 1.15, .85, mix(ar, '#ffffff', .1)), 1.45, .5, 0)); arc.rotation.y = .95; A(5.9, arc);
      A(9.4, at(E(.6, 1.2, .6, ar), 0, .5, 0)); A(10.7, at(E(.4, .5, .4, mix(ar, '#000000', .05)), .3, .2, .2));
      // dentro del lazo de la playa
      const toalla = (c, x, z, r) => { const t = K.box(.62, .05, 1.2, c, { r: .4 }); t.rotation.y = r; pon(t, x, z, .6).position.y += .03; fijo.add(at(K.ball(.2, mix(c, '#ffffff', .55)), x + .6, SY + .2, z + .35)); };
      toalla('#f0564f', 3.1, 11.9, .3); toalla('#3b9cf2', -3.4, 11.7, -.4); toalla('#ffc93d', 1.3, 12.2, 1.2);
      const cs = new T.Group(), ca = '#eec57a'; cs.add(at(K.cyl(.52, .6, .3, ca), 0, .15, 0), at(K.cyl(.2, .24, .5, ca), 0, .5, 0), at(K.cone(.26, .3, '#f0564f'), 0, .9, 0)); for (const [dx, dz] of [[.36, .36], [-.36, .36], [.36, -.36], [-.36, -.36]]) cs.add(at(K.cyl(.11, .13, .3, ca), dx, .4, dz), at(K.cone(.14, .18, ca), dx, .64, dz)); pon(cs, -.4, 11.75, .8);
      [[-1.9, 11.2, .5], [5.2, 11.7, 2.1], [-5.4, 11.9, 4]].forEach(([x, z, r]) => { const e = M(sGeo, '#ff8f6b'); e.rotation.set(-PI / 2, 0, r); e.scale.setScalar(1.5); pon(e, x, z, .35).position.y += .04; });
      // bandera de salida
      const b = new T.Group(); b.add(at(K.cyl(.045, .045, 2.2, '#ffffff'), 0, 1.1, 0), at(K.box(.7, .42, .05, TIPOS.salida.c, { r: .2 }), .38, 1.92, 0), at(K.ball(.07, C.oro), 0, 2.24, 0)); pon(b, B.P[0].x - 1.25, B.P[0].z - 1.0, .3);
      // muelle y bote
      const a = .62, e = borde(S, a, .2), mu = new T.Group();
      mu.add(at(K.box(1.3, .12, 6.2, C.madera, { r: .2 }), 0, .55, 0)); for (const z of [-2.4, -.4, 1.6, 2.9]) for (const x of [-.55, .55]) mu.add(at(K.cyl(.08, .08, 1.1, C.madera2), x, .1, z));
      mu.rotation.y = PI / 2 - a; fijo.add(at(mu, e[0] + Math.cos(a) * 1.2, 0, e[1] + Math.sin(a) * 1.2)); ocup.push([e[0] - Math.cos(a) * 1.2, e[1] - Math.sin(a) * 1.2, 1.3]);
      const bo = new T.Group(); bo.add(at(E(.9, .26, .4, '#f27b5c'), 0, .14, 0), at(K.cyl(.035, .035, 1.4, C.trunk), 0, .9, 0)); const sl = K.cone(.5, 1.05, '#ffffff'); sl.scale.z = .12; bo.add(at(sl, .24, 1.0, 0));
      bo.rotation.y = .5; vivo.add(at(bo, e[0] + Math.cos(a) * 3.2 + 1.6, .1, e[1] + Math.sin(a) * 3.2 + 1.2)); anim.push(t => { bo.rotation.z = .06 * Math.sin(t * 1.4); bo.position.y = .1 + .03 * Math.sin(t * 1.1); });
      // cola de ballena
      const wh = new T.Group(), wc = '#4b6a8f'; wh.add(at(K.cyl(.16, .34, 1.1, wc), 0, .3, 0)); for (const s of [1, -1]) { const f = E(.6, .12, .3, wc); f.rotation.z = s * .5; wh.add(at(f, s * .5, 1.0, 0)); }
      const wp = borde(S, 1.2, 5.5); wh.rotation.y = .6; vivo.add(at(wh, wp[0], 0, wp[1])); anim.push(t => { const k = (t * .12) % 1, up = Math.sin(Math.min(1, k * 2.2) * PI); wh.position.y = -1.6 + 1.5 * up; wh.rotation.x = .5 - up * .5; });
      siembra(4, SY, [-17, -9, 4, 15.5], .9, () => palma(rr(1.8, 2.7), rr(.2, .5)));
      siembra(4, SY, [9, 17, 4, 15.5], .9, () => palma(rr(1.8, 2.7), rr(.2, .5)));
      siembra(3, SY, [-8, 8, 4, 8.2], 1.3, () => palma(rr(1.8, 2.7), rr(.2, .5)));
      siembra(7, SY, [-19, 19, -12, 6], .55, () => palma(rr(1.8, 2.6), rr(.2, .5)));
      siembra(9, SY, [-18, 18, -6, 16.5], .4, () => roca(rr(.2, .38)));
      siembra(6, SY, [-19, -8, -19, -6], .55, () => palma(rr(1.8, 2.6), rr(.2, .5)));
      siembra(5, SY, [8, 20, -4, 8], .55, () => palma(rr(1.8, 2.6), rr(.2, .5)));
      const fa = new T.Group(), fp = borde(S, -.12, -2.2); fa.add(at(E(1.6, .7, 1.4, C.rock), 0, .1, 0), at(K.cyl(.42, .6, 2.6, '#ffffff'), 0, 1.9, 0), at(K.cyl(.5, .56, .5, '#f0564f'), 0, 1.5, 0), at(K.cyl(.44, .48, .5, '#f0564f'), 0, 2.6, 0), at(K.cyl(.56, .56, .1, '#39404f'), 0, 3.25, 0), at(K.cyl(.34, .34, .5, '#fff3b0', { glow: .5 }), 0, 3.55, 0), at(K.cone(.5, .45, '#f0564f'), 0, 4.02, 0)); pon(fa, fp[0], fp[1], 1.8, SY);
      siembra(4, SY, [-15, 15, 3.5, 8], 1.25, () => sombrilla(pick(['#ffc93d', '#19b8a6', '#f0564f', '#a66bf0'])));
    }

    /* VALLE (Cochabamba): el Cristo, los trufis, casitas de teja, laguna */
    {
      const cx = LV[0], cz = LV[1], y = VAL.y;
      const cam = new T.Mesh(new T.RingGeometry(2.0, 2.75, 64).rotateX(-PI / 2), K.mat(C.camino)); cam.receiveShadow = true; fijo.add(at(cam, cx, y + .012, cz));
      const lin = new T.Mesh(new T.RingGeometry(2.35, 2.4, 64).rotateX(-PI / 2), K.mat('#ffffff')); lin.receiveShadow = true; fijo.add(at(lin, cx, y + .018, cz));
      ocup.push([cx, cz, 2.95]);
      const fu = new T.Group(); fu.add(at(K.cyl(.8, .85, .22, C.pad), 0, .11, 0), at(K.cyl(.68, .68, .06, C.water, { gloss: 1 }), 0, .22, 0), at(K.cyl(.1, .14, .6, C.pad), 0, .5, 0), at(K.ball(.16, C.water2, { gloss: 1 }), 0, .86, 0)); fijo.add(at(fu, cx, y, cz));
      [[1.3, .4], [-1.2, .7], [-.2, -1.4]].forEach(([dx, dz], i) => fijo.add(at(arbol(.72, i % 2 ? C.leaf : C.grass2), cx + dx, y, cz + dz)));
      [['#2fbf6b', 0, 2.38], ['#3b9cf2', PI, 2.38]].forEach(([c, a0, R]) => { const t = trufi(c); t.scale.setScalar(.82); vivo.add(t); anim.push(tm => { const a = a0 - tm * .32; t.position.set(cx + Math.cos(a) * R, y + .01, cz + Math.sin(a) * R); t.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a)); }); });
      // paradas de trufi
      [B.V[3], B.V[9]].forEach((n, i) => {
        const f = fuera(n, 1.3), p = new T.Group();
        for (const s of [1, -1]) p.add(at(K.cyl(.05, .05, 1.3, '#ffffff'), s * .55, .65, 0)); p.add(at(K.box(1.5, .1, .8, TIPOS.trufi.c, { r: .3 }), 0, 1.34, .1), at(K.box(1.1, .1, .3, C.madera, { r: .3 }), 0, .34, 0));
        p.rotation.y = f[2] + PI; pon(p, f[0], f[1], .8);
        if (!i) { const t = trufi('#ff8a3c'); t.scale.setScalar(.82); t.rotation.y = f[2] + PI / 2; const q = fuera(n, 2.5); pon(t, q[0], q[1], .9); }
      });
      // el Cristo en su cerro
      const hx = -11.3, hz = -5.3, ce = new T.Group(), Wc = '#f8f5ee';
      ce.add(at(E(2.7, 2.3, 2.5, C.grass2), 0, .5, 0), at(E(1.5, 1.0, 1.4, C.grass), .3, 1.9, .2));
      const cr = new T.Group(); cr.add(at(K.box(.9, .4, .9, '#e9e1d2', { r: .2 }), 0, .2, 0), at(K.cyl(.2, .44, 1.75, Wc), 0, 1.27, 0), at(K.ball(.21, Wc), 0, 2.38, 0), at(E(.34, .2, .24, Wc), 0, 2.02, 0));
      const br = K.cap(.115, 1.7, Wc); br.rotation.z = PI / 2; cr.add(at(br, 0, 2.0, 0)); for (const s of [1, -1]) cr.add(at(E(.17, .36, .15, Wc), s * .78, 1.78, 0));
      cr.scale.setScalar(1.2); cr.rotation.y = .9; ce.add(at(cr, .3, 2.75, .2));
      [[1.9, .9, 1.2], [-1.6, 1.0, 1.4], [.4, .6, 2.3], [2.2, .7, -.8]].forEach(([dx, dy, dz]) => ce.add(at(arbol(.6), dx, dy, dz)));
      fijo.add(at(ce, hx, .4, hz)); ocup.push([hx, hz, 3.0]);
      // laguna
      if (plano(-9.4, 4.3, 1.2, y)) { const lg = new T.Mesh(new T.CircleGeometry(1.05, 32).rotateX(-PI / 2), K.mat(C.water, { gloss: 1 })); lg.scale.set(1.2, 1, .85); lg.receiveShadow = true; fijo.add(at(lg, -9.4, y + .014, 4.3)); ocup.push([-9.4, 4.3, 1.35]); }
      siembra(8, y, [-13, 4, -9, 7], .85, casaValle);
      siembra(20, y, [-13, 4, -9, 7], .6, () => arbol(rr(.75, 1.05), rnd() < .5 ? C.leaf : C.grass2));
      siembra(12, y, [-13, 4, -9, 7], .32, () => arbusto(rr(.2, .3)));
      siembra(26, y, [-13, 4, -9, 7], .1, () => at(K.ball(.07, pick(['#ff8fb1', '#ffffff', '#ffd23e', '#ff7a59']), { raw: 1 }), 0, .05, 0));
    }

    /* ALTURA (La Paz): casas de ladrillo, teleférico, el Illimani */
    {
      const y = ALT.y, a = B.A[2], b = B.A[10], den = (n, d) => { const f = fuera(n, -d); return [f[0], f[1]]; }, s1 = den(a, 1.5), s2 = den(b, 1.5), H = 2.55, HT = 3.0;
      const dx = s2[0] - s1[0], dz = s2[1] - s1[1], L = Math.hypot(dx, dz), px = -dz / L * .3, pz = dx / L * .3, mid = [(s1[0] + s2[0]) / 2, (s1[1] + s2[1]) / 2], ang = Math.atan2(dx, dz);
      [s1, s2].forEach(s => {
        const e = new T.Group(); e.add(at(K.box(1.15, .8, 1.15, '#fdfbf5', { r: .15 }), 0, .4, 0), at(K.box(1.36, .14, 1.36, TIPOS.teleferico.c, { r: .3 }), 0, .87, 0), at(K.cyl(.07, .09, H - .9, '#cfd4dc'), 0, .9 + (H - .9) / 2, 0), at(K.cyl(.34, .34, .07, '#cfd4dc'), 0, H, 0));
        e.rotation.y = ang; pon(e, s[0], s[1], .9, y);
      });
      const tw = new T.Group(); tw.add(at(K.cyl(.08, .13, HT + .1, '#cfd4dc'), 0, (HT + .1) / 2, 0), at(K.box(.95, .1, .12, '#cfd4dc', { sharp: 1 }), 0, HT, 0)); tw.rotation.y = ang; pon(tw, mid[0], mid[1], .35, y);
      const lado = s => [[s1[0] + px * s, y + H, s1[1] + pz * s], [mid[0] + px * s, y + HT, mid[1] + pz * s], [s2[0] + px * s, y + H, s2[1] + pz * s]];
      for (const s of [1, -1]) { const q = lado(s); fijo.add(barra(q[0], q[1], .018, '#555a66'), barra(q[1], q[2], .018, '#555a66')); }
      for (let i = 0; i < 4; i++) {
        const c = i % 2 ? '#ffc93d' : '#f0564f', cb = new T.Group(); cb.add(at(K.box(.4, .44, .4, c, { r: .3 }), 0, -.62, 0), at(K.box(.42, .16, .42, C.vidrio, { r: .2, raw: 1, gloss: 1 }), 0, -.56, 0), at(K.cyl(.016, .016, .4, '#555a66'), 0, -.2, 0)); cb.rotation.y = ang; vivo.add(cb);
        anim.push(t => { const u = (t * .045 + i / 4) % 1, s = u < .5 ? 1 : -1, v = u < .5 ? u * 2 : 2 - u * 2, q = lado(s), k = v < .5 ? v * 2 : v * 2 - 1, p0 = v < .5 ? q[0] : q[1], p1 = v < .5 ? q[1] : q[2]; cb.position.set(p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k, p0[2] + (p1[2] - p0[2]) * k); });
      }
      for (let i = 1; i < 6; i++) if (i !== 3) ocup.push([s1[0] + dx * i / 6, s1[1] + dz * i / 6, .1]);
      siembra(3, y, [2, 13, -12, -1], .75, edificio);
      siembra(30, y, [1, 14, -13, 0], .56, casaAltura);
      siembra(5, y, [1, 14, -13, 0], .4, () => arbol(.55, '#8fbf6a', '#a9cf7c'));
      // Illimani
      const il = new T.Group(), pk = (x, z, r, h) => { il.add(at(K.cone(r, h, C.monte), x, h / 2, z)); const sn = K.cone(+(r * .52).toFixed(2), +(h * .52).toFixed(2), C.nieve); sn.scale.set(1.05, 1.02, 1.05); il.add(at(sn, x, h - h * .26 + .04, z)); };
      pk(0, 0, 4.4, 10.6); pk(-3.3, -.4, 3.4, 8.0); pk(3.0, 1.6, 3.1, 7.0); il.add(at(E(2.6, 1.3, 2.2, mix(C.monte, '#000000', .08)), -1.4, .3, 3.3), at(E(2.0, 1.0, 1.8, mix(C.monte, '#000000', .08)), 2.4, .3, 4.0));
      fijo.add(at(il, 11.9, SY - .1, -15.4)); ocup.push([11.9, -15.4, 6]);
    }

    /* VOLCÁN: cráter con lava, humo y la bandera de la cima */
    {
      const yt = VOL.y[2], kx = VOL.x - .6, kz = VOL.z - .8, lava = K.mat(C.lava, { glow: .5 });
      const rim = M(new T.TorusGeometry(1.05, .32, 10, 28), C.vl[2]); rim.rotation.x = PI / 2; fijo.add(at(rim, kx, yt + .12, kz));
      const lv = new T.Mesh(new T.CircleGeometry(1.05, 28).rotateX(-PI / 2), lava); vivo.add(at(lv, kx, yt + .22, kz)); anim.push(t => { lava.emissiveIntensity = .5 + .25 * Math.sin(t * 2.3); });
      [[2.4, .5], [-2.2, .45], [-4.0, .4]].forEach(([a, w], i) => { const d = new T.Mesh(new T.SphereGeometry(1, 12, 10), lava), R = VOL.R[2 - i]; d.scale.set(w, 1.0 + i * .3, w * .6); d.rotation.y = -a + PI / 2; fijo.add(at(d, VOL.x + Math.cos(a) * R * .98, VOL.y[2 - i] - .9, VOL.z + Math.sin(a) * R * .98)); });
      for (let i = 0; i < 5; i++) { const s = K.ball(.5, '#f4efec', { op: .85 }); s.castShadow = false; vivo.add(s); anim.push(t => { const k = (t * .11 + i / 5) % 1; s.position.set(kx + Math.sin(k * 5 + i) * .5 + k * 1.2, yt + .5 + k * 5.5, kz + Math.cos(k * 4 + i) * .4); s.scale.setScalar(.35 + k * 1.5 - Math.max(0, k - .8) * 9); }); }
      const c = B.cima, fl = new T.Group(); fl.add(at(K.cyl(.05, .05, 2.6, '#ffffff'), 0, 1.3, 0), at(K.box(.9, .52, .05, C.oro, { r: .2 }), .5, 2.28, 0), at(K.ball(.08, C.oro, { gloss: 1 }), 0, 2.66, 0)); fl.rotation.y = -.5; pon(fl, c.x + 1.05, c.z - .2, .2);
      siembra(7, VOL.y[0], [-10, 3, -19, -6], .35, () => roca(rr(.2, .34), C.vl[1]));
      siembra(4, VOL.y[1], [-8, 1, -17, -8], .3, () => roca(rr(.18, .28), C.vl[2]));
    }

    /* postes de estrella (giran) y nubes */
    B.N.filter(n => n.tipo === 'estrella').forEach((n, i) => {
      const f = fuera(n, 1.3), p = new T.Group(); p.add(at(K.cyl(.3, .34, .14, C.pad), 0, .07, 0), at(K.cyl(.06, .08, 1.7, '#ffffff'), 0, .9, 0)); pon(p, f[0], f[1], .45);
      const s = M(sGeoG, C.oro, { gloss: 1 }); vivo.add(s); anim.push(t => { s.position.set(f[0], n.y + 2.2 + .08 * Math.sin(t * 2 + i), f[1]); s.rotation.y = t * 1.4 + i; });
    });
    [[13, 9.2, -13, 1.6], [7.5, 8.2, -18, 1.2], [-9, 9.5, -17, 1.4], [-15, 7.5, -6, 1.1], [16, 7, 2, 1.0], [0, 11.5, -22, 1.7]].forEach(([x, y, z, s], i) => { const cl = nube(); cl.scale.setScalar(s); vivo.add(at(cl, x, y, z)); anim.push(t => { cl.position.x = x + .9 * Math.sin(t * .13 + i * 2); }); });

    const junto = fusionar(fijo); g.add(suelo, junto, vivo);
    return { g, nodos: N, via, anim, inicio: B.P[0].id, cima: B.cima.id, g3: B.G[2].id, puertas: B.G.map(n => n.id), tab: B };
  }
  return { build, estilo, icono, alto, estrellaGeo, TIPOS, ZONAS, C };
})();
