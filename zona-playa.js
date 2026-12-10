'use strict';
/* La Playa (zona 'playa'): el club de playa de la salida, el paseo de palmeras, el muelle, el faro,
   El Arco en la punta oeste, las cabañas, el barco encallado y la vida del mar.
   Solo decora: el tablero, los caminos y el terreno los arma mundo.js.
   Para que pese poco: piezas de pocas caras, lo chico no da sombra, lo que se ve de lejos va en mallas grandes
   (así no desaparece en la vista general) y cada cosa que se mueve es una sola malla. */
MUNDO.zona('playa', ctx => {
  const { T, K, P, C, M, at, alto, lado, libre, ocupa, anim, rnd, rr, pick, PI, mix, tab, vivo, raiz } = ctx;
  const G = P.G, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, noise = KIT.noise, V = (x, y, z) => new T.Vector3(x, y, z);
  const f1 = v => Math.round(v * 10) / 10, ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ---------- piezas baratas ---------- */
  const geos = {}, geo = (k, f) => geos[k] || (geos[k] = f());
  const cil = (rt, rb, h, c, s = 8, o) => M(geo(['c', rt, rb, h, s].join(), () => new T.CylinderGeometry(rt, rb, h, s)), c, o);
  const tubo = (rt, rb, h, c, s = 7) => M(geo(['u', rt, rb, h, s].join(), () => new T.CylinderGeometry(rt, rb, h, s, 1, true)), c);   // sin tapas
  const cono = (r, h, c, s = 10, o) => M(geo(['k', r, h, s].join(), () => new T.ConeGeometry(r, h, s)), c, o);
  const caja = (w, h, d, c, o) => M(geo(['x', w, h, d].join(), () => new T.BoxGeometry(w, h, d)), c, o);
  const esfG = [new T.SphereGeometry(1, 5, 3), new T.SphereGeometry(1, 8, 6), new T.SphereGeometry(1, 12, 8)];   // 20, 80 y 168 caras
  const elip = (rx, ry, rz, c, o, q = 1) => { const m = M(esfG[q], c, o); m.scale.set(rx, ry, rz); return m; };
  const bola = (r, c, o, q = 1) => elip(r, r, r, c, o, q);
  const cascoG = new T.SphereGeometry(1, 12, 5, 0, PI * 2, PI / 2, PI / 2);                                      // media esfera de abajo: casco de barco
  const casco = (rx, ry, rz, c) => { const m = M(cascoG, c); m.scale.set(rx, ry, rz); return m; };
  const toro = (R, r, c, arc = PI * 2, o) => M(geo(['t', R, r, arc].join(), () => new T.TorusGeometry(R, r, 6, Math.max(3, Math.round(16 * arc / (PI * 2))), arc)), c, o);
  const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
  // cuerda o varilla entre dos puntos (cuatro lados, sin tapas)
  const barra = (p, q, r, c) => { const a = V(...p), b = V(...q), L = f1(a.distanceTo(b)) || .1, m = M(geo(['b', r, L].join(), () => new T.CylinderGeometry(r, r, L, 4, 1, true)), c); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()); return m; };
  const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(s, s, s));
  const m4s = (x, y, z, sx, sy, sz) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion(), V(sx, sy, sz));
  // junta varias geometrías [geo, matriz] en una sola (posición y normal)
  const junta = lista => {
    const pos = [], nor = [], idx = [], v = V(), nm = new T.Matrix3(); let b = 0;
    for (const [g, mt] of lista) {
      const p = g.attributes.position, n = g.attributes.normal; if (mt) nm.getNormalMatrix(mt);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (mt) v.applyMatrix4(mt); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); if (mt) v.applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(b + i);
      b += p.count;
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setIndex(idx); return o;
  };
  // la misma geometría vista por los dos lados (lonas de sombrilla)
  const dosCaras = g => {
    const p = Array.from(g.attributes.position.array), n = Array.from(g.attributes.normal.array), m = p.length / 3, idx = Array.from(g.index.array);
    for (let i = 0, L = idx.length; i < L; i += 3) idx.push(idx[i] + m, idx[i + 2] + m, idx[i + 1] + m);
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p.concat(p), 3)); o.setAttribute('normal', new T.Float32BufferAttribute(n.concat(n.map(v => -v)), 3)); o.setIndex(idx); return o;
  };
  // triángulo plano que se ve por los dos lados (velas, banderines)
  const triGeo = (a, b, c) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...b, ...c], 3)); g.setIndex([0, 1, 2, 3, 5, 4]); g.computeVertexNormals(); return g; };
  const banderin = c => M(geo('band', () => triGeo([0, 0, 0], [0, .7, 0], [1.2, .35, 0])), c);
  // sombras: solo las piezas medianas y grandes (así las chicas de cada cuadro del mapa quedan en una sola malla)
  const esLuz = mt => mt.transparent || mt.map || (mt.emissiveIntensity > 0 && mt.emissive && mt.emissive.getHex() > 0);
  const sombras = o => { o.updateMatrixWorld(true); o.traverse(m => { if (!m.isMesh) return; const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); m.castShadow = !esLuz(m.material) && g.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis() >= .7; }); return o; };
  const sinS = o => { o.traverse(m => { m.castShadow = false; }); return o; };
  const pon = (o, x, z, r, op) => ctx.pon(sombras(o), x, z, r, op), fijo = o => ctx.est.add(sombras(o));
  const funde = g => MUNDO.fusionar(sinS(g));                                  // piezas que se mueven: una sola malla, sin sombra
  const AMA = '#ffe9a8', NAR = '#ff9a3c', LUZ = { glow: 1.3, noShadow: 1 };

  /* ---------- distancia a los caminos (lo alto va a 5 o más) ---------- */
  const cam = []; for (const e of Object.values(tab.E)) for (const p of e.pts) if (p.z > 22 && p.x < 66) cam.push(p.x, p.z);
  const dCam = (x, z) => { let d = 1e9; for (let i = 0; i < cam.length; i += 2) { const q = hyp(x - cam[i], z - cam[i + 1]); if (q < d) d = q; } return d; };
  const alta = (o, x, z, r, op) => { if (dCam(x, z) < 5) { console.warn('playa: pieza alta a menos de 5 del camino', f1(x), f1(z)); return null; } return pon(o, x, z, r, op); };
  const nP = tab.P, nB = nP, n0 = nP[0];
  // casillas por dónde estaban antes de que el tablero tuviera más casillas (para la carreta de helados y las cercas)
  const VIEJO = { 2: [-5.7, 64.4], 3: [-11.5, 64.4], 13: [-8.8, 39.1], 14: [-3, 38.9], 15: [2.9, 39.1], 16: [8.8, 39.4], 26: [17.7, 63.1], 27: [11.9, 63] };
  const nodo = id => { const q = VIEJO[id]; return q ? nP.reduce((a, b) => hyp(b.x - q[0], b.z - q[1]) < hyp(a.x - q[0], a.z - q[1]) ? b : a) : nP[id]; };
  // nEstrella: la casilla de la plaza de la estrella (ahí se puede posar la estrella viajera de la Playa)
  const nTienda = nB.find(n => n.tipo === 'tienda'), nRobo = nB.find(n => n.tipo === 'robo'), nEstrella = nB.find(n => n.plaza), nOlas = nB.filter(n => n.sub === 'ola');
  const vida = []; anim((t, dt) => { for (const f of vida) f(t, dt); });

  /* ---------- rocas con vetas: color por vértice; se juntan aparte en dos mallas (las grandes dan sombra) ---------- */
  const rocasG = new T.Group(), col = c => new T.Color(c);
  const PAL = { arena: ['#f8e2b6', '#e9ab6e', '#c9764a', '#8f6f5c', '#a4d672'].map(col), gris: ['#e6dfd4', '#cbbfb2', '#a99c90', '#8a827b', '#a4d672'].map(col) };
  const rGeoDe = (det, amp) => s => { const g = KIT.weld(new T.IcosahedronGeometry(1, det)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * noise(x * 1.4 + s * 9, y * 1.4, z * 1.4) + .08 * noise(x * 3.3, y * 3.3 + s * 5, z * 3.3); p.setXYZ(i, x * k, Math.max(y * k, -.6), z * k); } g.computeVertexNormals(); return g; };
  const rGeo = [0, 1, 2, 3].map(rGeoDe(2, .2)), rGeoCh = [0, 1, 2].map(rGeoDe(1, .22));
  // o: { y (base), sube (cuánto asoma), pal, gr (grande: más caras y da sombra), r (radio que ocupa; 0 = nada), musgo (altura desde la que lleva pasto) }
  function roca(x, z, rx, ry, rz, o = {}) {
    const m = new T.Mesh(o.gr ? pick(rGeo) : pick(rGeoCh)); m.scale.set(rx, ry, rz); m.rotation.y = o.ry ?? rr(0, 6.28); m.position.set(x, (o.y ?? alto(x, z)) + ry * (o.sube ?? .3), z);
    m.userData.pal = o.pal || 'arena'; m.userData.musgo = o.musgo ?? 99; m.userData.gr = !!o.gr; rocasG.add(m); if (o.r !== 0) ocupa(x, z, o.r || Math.max(rx, rz) * .85); return m;
  }
  function fundeRocas() {
    rocasG.updateMatrixWorld(true); const v = V(), n = V(), nm = new T.Matrix3(), c = new T.Color();
    for (const gr of [true, false]) {
      const pos = [], nor = [], cols = [], idx = []; let b = 0;
      for (const m of rocasG.children) {
        if (m.userData.gr !== gr) continue; const g = m.geometry, p = g.attributes.position, q = g.attributes.normal, pal = PAL[m.userData.pal]; nm.getNormalMatrix(m.matrixWorld);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
          const r1 = noise(v.x * .22, v.y * .22, v.z * .22), e = v.y * .8 + r1 * 1.3 + 40, k = Math.floor(e) % 3, f = ss(.72, 1, e - Math.floor(e));   // capas: crema, naranja, óxido
          c.copy(pal[k]).lerp(pal[(k + 1) % 3], f).lerp(pal[3], ss(.9, .1, v.y) * .8);
          if (n.y > .7 && v.y > m.userData.musgo) c.lerp(pal[4], .85 * ss(.7, .9, n.y));
          const s = 1 + .07 * noise(v.x * 1.7, v.y * 1.7, v.z * 1.7); cols.push(c.r * s, c.g * s, c.b * s);
        }
        for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); b += p.count;
      }
      if (!b) continue;
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); g.setIndex(idx);
      const me = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); me.castShadow = gr; me.receiveShadow = true; me.name = 'playa-rocas'; raiz.add(me);
    }
  }

  /* ---------- plantas propias (la palma común pesa demasiado para poner cuarenta) ---------- */
  const hojaGeo = (() => {
    const n = 4, L = 3.5, pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = .2 + L * t * (1 - .12 * t), y = .6 * t - 1.8 * t * t, w = .62 * Math.pow(sin(PI * (t * .9 + .1)), .6) + .02; pos.push(x, y, -w, x, y + .2 * (1 - t), 0, x, y, w); }
    for (let i = 0; i < n; i++) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
    const m = pos.length / 3, idx2 = idx.slice(); for (let i = 0; i < idx.length; i += 3) idx2.push(idx[i] + m, idx[i + 2] + m, idx[i + 1] + m);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos.concat(pos), 3)); g.setIndex(idx2); g.computeVertexNormals(); return g;
  })();
  // tronco en dos mallas (anillos alternos) y copa en dos mallas: quedan como piezas grandes
  function palma(al = rr(5.2, 7.6), lean = rr(.12, .5)) {
    const p = new T.Group(), n = 4, L = al / n, tr = [[], []], hj = [[], []]; let x = 0, y = 0;
    for (let i = 0; i < n; i++) { const a = lean * (i + .5) / n * 1.4; tr[i % 2].push([new T.CylinderGeometry(.28 - i * .035, .36 - i * .035, L * 1.16, 7, 1, true), mat4(x + sin(a) * L / 2, y + cos(a) * L / 2, 0, 0, 0, -a)]); x += sin(a) * L; y += cos(a) * L; }
    for (let i = 0; i < 7; i++) hj[i % 2].push([hojaGeo, mat4(x, y, 0, 0, i / 7 * PI * 2 + rr(-.2, .2), rr(-.08, .3), rr(.9, 1.15))]);
    p.add(M(junta(tr[0]), C.trunk2), M(junta(tr[1]), C.trunk), M(junta(hj[0]), C.leaf2), M(junta(hj[1]), C.leaf));
    p.add(at(bola(.24, C.nut, null, 0), x + .26, y - .3, .18), at(bola(.24, C.nut, null, 0), x - .2, y - .34, -.2));
    p.rotation.y = rr(0, 6.28); return p;
  }
  const copaG = junta([[esfG[2], m4s(0, 2.9, 0, 1.6, 1.5, 1.6)], [esfG[1], m4s(.95, 3.7, .35, 1.15, 1.1, 1.15)], [esfG[1], m4s(-.9, 3.5, -.35, 1.0, .95, 1.0)], [esfG[1], m4s(.1, 4.3, -.2, .9, .9, .9)]]);
  function arbol(s = 1, c1 = C.leaf, c2 = C.leaf2) {
    const p = G(at(tubo(.24, .34, 1.9, C.trunk), 0, .95, 0), M(copaG, c1), at(elip(.8, .7, .8, c2), .7, 4.25, .75), at(elip(.7, .6, .7, c2), -1.0, 3.9, .5));
    p.scale.setScalar(s); p.rotation.y = rr(0, 6.28); return p;
  }
  const arbusto = (r = .8, c = C.leaf2) => G(at(elip(r * 1.3, r, r * 1.1, c), 0, r * .55, 0), at(bola(f1(r * .62), mix(c, '#ffffff', .12), null, 0), r * .7, r * .7, r * .2));
  const flores = (c = '#ff8fb1') => { const g = arbusto(.55, C.leaf); for (let i = 0; i < 5; i++) g.add(at(bola(.13, c, null, 0), rr(-.6, .6), rr(.45, .75), rr(-.5, .5))); return g; };

  /* ---------- mobiliario de playa ---------- */
  const SOL = ['#ffc93d', '#ff7a59', '#19b8a6', '#3b9cf2', '#f06595', '#a66bf0'];
  const gajo = dosCaras(new T.ConeGeometry(2.1, .8, 1, 1, true, 0, PI / 4)), lonaG = [0, 1].map(k => junta([0, 1, 2, 3].map(i => [gajo, mat4(0, 0, 0, 0, (i * 2 + k) * PI / 4)])));
  function sombrilla(c = '#ffc93d') { return G(at(cil(.06, .06, 3.2, '#fffaf0', 5), 0, 1.6, 0), at(bola(.13, '#fffaf0', null, 0), 0, 3.88, 0), at(M(lonaG[0], c), 0, 3.4, 0), at(M(lonaG[1], '#fffaf0'), 0, 3.4, 0)); }
  // lámpara: la bola lleva un alma fina escondida en el poste; así cuenta como pieza mediana y se junta con las demás de su cuadro grande
  const lampara = (r, L) => M(geo(['lamp', r, L].join(), () => junta([[esfG[1], m4s(0, 0, 0, r, r, r)], [new T.CylinderGeometry(.03, .03, L, 3), mat4(0, -r - L / 2 + .05, 0)]])), AMA, LUZ);
  function farol(c = '#3d4658') { return G(at(cil(.2, .26, .2, c, 6), 0, .1, 0), at(cil(.07, .09, 3.2, c, 5), 0, 1.7, 0), at(lampara(.3, 2.6), 0, 3.6, 0), at(cono(.36, .26, c, 6), 0, 4.0, 0)); }
  function tumbona(c = '#3b9cf2') {
    const g = G(at(caja(.8, .1, 1.5, '#fffaf0'), 0, .38, .15), at(rot(caja(.8, .1, .85, '#fffaf0'), -.75, 0, 0), 0, .68, -.88), at(caja(.7, .08, 1.4, c), 0, .46, .15), at(rot(caja(.7, .08, .8, c), -.75, 0, 0), 0, .75, -.84));
    for (const sz of [.7, -.45]) g.add(at(caja(.76, .36, .08, C.madera2), 0, .18, sz)); return g;
  }
  function toalla(c = '#ff7a59') { return G(at(caja(1.1, .05, 2.0, c), 0, .03, 0), at(caja(1.12, .055, .22, '#ffffff'), 0, .03, .55), at(caja(1.12, .055, .22, '#ffffff'), 0, .03, -.55)); }
  function pelota(c = '#f0564f', r = .36) { return G(at(bola(r, '#ffffff'), 0, r, 0), at(elip(r * 1.03, r * .34, r * 1.03, c), 0, r, 0), at(elip(r * .5, r * .2, r * .5, pick(SOL), null, 0), 0, r * 1.86, 0)); }
  function tabla(c1 = '#19b8a6', c2 = '#ffffff') { return G(at(elip(.36, 1.3, .07, c1), 0, 1.3, 0), at(elip(.1, 1.26, .085, c2, null, 0), 0, 1.3, 0)); }
  function antorcha() { return G(at(cil(.06, .08, 2.1, C.madera2, 5), 0, 1.05, 0), at(cil(.2, .1, .26, C.madera, 6), 0, 2.2, 0), at(cono(.16, .5, NAR, 6), 0, 2.54, 0), at(cono(.08, .3, '#ffd43b', 5), 0, 2.5, 0)); }
  function cubeta(c = '#f0564f') { return G(at(cil(.24, .18, .36, c, 7), 0, .18, 0), at(rot(caja(.1, .03, .5, '#ffd43b'), 0, .5, .12), .45, .05, .1)); }
  function castillo(s = 1) {
    const a = '#f2cf8a', b = '#e6b96e', g = G(at(cil(.95, 1.1, .5, a, 8), 0, .25, 0), at(cil(.6, .7, .55, b, 8), 0, .75, 0), at(cono(.5, .5, a, 6), 0, 1.25, 0));
    for (let i = 0; i < 4; i++) { const an = i * PI / 2 + .6; g.add(at(cil(.2, .24, .8, b, 6), cos(an) * .95, .4, sin(an) * .95), at(cono(.24, .32, a, 6), cos(an) * .95, .96, sin(an) * .95)); }
    g.add(at(caja(.03, .5, .03, '#ffffff'), 0, 1.7, 0), at(caja(.26, .16, .03, pick(SOL)), .14, 1.85, 0)); g.scale.setScalar(s); return g;
  }
  const CW = 2.4, CH = 2.5, CD = 2.3, rayasG = junta([0, 2, 4].map(i => [new T.BoxGeometry(CW / 5, CH + .02, CD + .06), mat4((-CW / 2 + CW / 5 * (i + .5)) * 1.03)]));
  function cabana(c) {
    const g = new T.Group(), y0 = .35 + CH / 2, osc = mix(c, '#000000', .2);
    g.add(at(caja(CW, CH, CD, '#fffaf0'), 0, y0, 0), at(M(rayasG, c), 0, y0, 0), at(M(geo('tcab', () => new T.ConeGeometry(CW * .88, 1.15, 4).rotateY(PI / 4)), mix(c, '#000000', .12)), 0, .35 + CH + .57, 0), at(bola(.16, '#ffffff', null, 0), 0, .35 + CH + 1.2, 0));
    g.add(at(caja(.85, 1.55, .08, osc), 0, 1.13, CD / 2 + .06), at(rot(cil(.2, .2, .06, '#3d4658', 6), PI / 2, 0, 0), 0, 2.35, CD / 2 + .06), at(caja(CW + .2, .35, CD + .2, C.madera2), 0, .18, 0), at(caja(1.1, .16, .5, C.madera), 0, .08, CD / 2 + .34));
    return g;
  }
  function bote(c = '#f27b5c') { return G(at(casco(.85, .58, 2.0, c), 0, .62, 0), at(elip(.87, .07, 2.02, mix(c, '#000000', .15)), 0, .62, 0), at(elip(.7, .09, 1.8, '#fff7ea'), 0, .63, 0), at(caja(1.2, .08, .3, C.madera), 0, .72, .2), at(caja(1.0, .08, .3, C.madera), 0, .72, -.7)); }
  function redPesca() { const g = G(at(cil(.08, .1, 2.2, C.madera2, 5), -1.6, 1.1, 0), at(cil(.08, .1, 2.2, C.madera2, 5), 1.6, 1.1, 0), at(caja(3.2, .08, .08, C.madera2), 0, 2.1, 0), at(caja(3.2, .05, .05, C.madera2), 0, .82, 0)); for (let i = 0; i < 4; i++) g.add(at(caja(3.1, .03, .03, '#9fe3f5'), 0, 1.08 + i * .26, 0)); for (let i = 0; i < 11; i++) g.add(at(caja(.03, 1.26, .03, '#9fe3f5'), -1.45 + i * .29, 1.46, 0)); for (let i = 0; i < 5; i++) g.add(at(bola(.13, i % 2 ? '#f0564f' : '#ffc93d', null, 0), -1.3 + i * .65, .74, .04)); return g; }
  function cangrejo(c = '#f0564f', s = 1, arriba = 0) {
    const g = G(at(elip(.44, .27, .34, c), 0, .34, 0)), c2 = mix(c, '#000000', .12);
    for (const sx of [1, -1]) {
      g.add(at(cil(.035, .04, .26, c, 4), sx * .15, .68, .16), at(bola(.09, '#ffffff', null, 0), sx * .15, .84, .16), at(bola(.045, '#2a2a30', null, 0), sx * .15, .85, .23));
      const pz = G(at(elip(.19, .15, .13, c, null, 0), 0, 0, 0), at(elip(.12, .06, .09, c2, null, 0), .04, .15, 0).rotateZ(.5)); pz.rotation.z = sx * (arriba ? 1.0 : .2);
      g.add(at(pz, sx * .62, arriba ? .78 : .42, .22), at(rot(cil(.05, .05, .36, c, 4), 0, 0, sx * (arriba ? -.5 : -1.2)), sx * .46, arriba ? .58 : .38, .16));
      for (let i = 0; i < 3; i++) g.add(at(rot(cil(.035, .03, .34, c, 4), 0, 0, sx * -1.0), sx * .52, .16, -.2 + i * .16));
    }
    g.scale.setScalar(s); return g;
  }
  function valla(pts, c = C.madera, h = .85) {   // postes con cuerda a lo largo de puntos [x, z]
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i], y = alto(x, z); pon(G(at(cil(.09, .11, h, c, 5), 0, h / 2, 0), at(bola(.12, '#ffffff', null, 0), 0, h + .04, 0)), x, z, .3);
      if (i) { const [x0, z0] = pts[i - 1]; fijo(barra([x0, alto(x0, z0) + h * .82, z0], [x, y + h * .82, z], .035, '#fffaf0')); }
    }
  }
  // tinto de verano: jarra y copa con su rodaja de naranja (el vino se ve por el vidrio)
  const VINO = '#a3153a', VIDRIO = '#e8f7ff', NARANJA = '#ff9a3c';
  function jarraTinto() {
    return G(at(cil(.2, .17, .5, VINO, 10), 0, .25, 0), at(tubo(.21, .205, .14, VIDRIO, 10), 0, .57, 0), at(cil(.195, .195, .02, '#c22a52', 10), 0, .51, 0), at(rot(toro(.13, .03, VIDRIO, PI), 0, 0, -PI / 2), .21, .34, 0),
      at(rot(cil(.1, .1, .03, NARANJA, 9), PI / 2, 0, .2), -.04, .6, .18), at(rot(cil(.08, .08, .025, NARANJA, 8), .3, 0, 0), .06, .53, -.06), at(caja(.08, .08, .08, VIDRIO), -.08, .54, -.05), at(caja(.07, .07, .07, VIDRIO), .1, .54, .07));
  }
  function copaTinto(s = 1) {
    const g = G(at(cil(.09, .1, .02, VIDRIO, 8), 0, .01, 0), at(cil(.016, .016, .2, VIDRIO, 4), 0, .11, 0), at(cil(.1, .045, .15, VINO, 8), 0, .27, 0), at(tubo(.106, .1, .05, VIDRIO, 8), 0, .37, 0), at(rot(cil(.07, .07, .02, NARANJA, 8), PI / 2, 0, 0), .02, .38, .1));
    g.scale.setScalar(s); return g;
  }
  const camPt = (e, k) => { const a = e.pts[k], b = e.pts[k + 1]; return { x: a.x, y: a.y, z: a.z, ang: Math.atan2(b.x - a.x, b.z - a.z) }; };
  const tramo = (a, b, k) => { const o = []; for (let i = 0; i <= k; i++) o.push([a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k]); return o; };

  /* ====================== EL ARCO y la punta oeste ====================== */
  const AX = -79, AZ = 83.4, ARY = -1.38, aW = (u, w = 0) => [AX + u * cos(ARY) + w * sin(ARY), AZ - u * sin(ARY) + w * cos(ARY)];
  {
    const cv = new T.CatmullRomCurve3([[-7.4, -3.5], [-6.9, 1.2], [-5.9, 6.2], [-3.4, 10.4], [.3, 12.1], [3.9, 10.6], [5.9, 6.6], [6.6, 1.4], [7.0, -3.5]].map(p => V(p[0], p[1], 0)), false, 'centripetal');
    const NA = 48, NR = 16, pos = [], idx = [], c = V(), tg = V();
    for (let i = 0; i <= NA; i++) {
      const t = i / NA; cv.getPoint(t, c); cv.getTangent(t, tg); const nx = tg.y, ny = -tg.x, pie = Math.pow(1 - sin(PI * t), 1.6), r = 2.05 + 1.7 * pie * (t > .5 ? 1.3 : 1);
      for (let j = 0; j < NR; j++) {
        const a = j / NR * PI * 2, ca = cos(a), sa = sin(a), x = c.x + nx * ca * r, y = c.y + ny * ca * r, z = sa * r * 1.3;
        const q1 = noise(x * .3 + 3, y * .3, z * .3), q2 = noise(x * .9, y * .9 + 5, z * .9), d = .7 * q1 + .25 * q2 + .16 * sin(y * 2.5 + q1 * 3);
        pos.push(x + nx * ca * d, y + ny * ca * d * .6, z + sa * d * 1.3);
      }
    }
    for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * NR + j, b = i * NR + (j + 1) % NR, e = a + NR, f = b + NR; idx.push(a, e, b, b, e, f); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g); m.position.set(AX, 0, AZ); m.rotation.y = ARY; m.userData.pal = 'arena'; m.userData.musgo = 11.6; m.userData.gr = true; rocasG.add(m); ocupa(AX, AZ, 9);
    // pies del arco, el lomo de roca que baja a la punta y los farallones
    const pie = (u, w, rx, ry, rz) => { const [x, z] = aW(u, w); roca(x, z, rx, ry, rz, { y: -.8, sube: .35, r: 0, gr: 1 }); };
    pie(-8.6, 1.6, 2.8, 3.0, 2.4); pie(-6.6, -2.6, 2.2, 2.2, 2.2); pie(8.4, -1.4, 3.0, 3.6, 2.6); pie(6.2, 2.9, 2.2, 2.0, 2.2); pie(10.2, 1.2, 1.6, 1.3, 1.6);
    roca(-81.2, 69.4, 2.0, 1.5, 1.8, { gr: 1 }); roca(-79.4, 71.6, 2.7, 2.5, 2.3, { musgo: 2.6, gr: 1 }); roca(-82.2, 73.4, 3.0, 3.6, 2.6, { musgo: 3.6, gr: 1 }); roca(-78.2, 74.4, 2.4, 2.3, 2.3, { y: .2, gr: 1 }); roca(-84.6, 71.2, 1.6, 1.1, 1.7); roca(-76.4, 71.4, 1.3, .9, 1.4);
    // farallón: tres rocas apiladas que se van afinando
    const fx = -70.4, fz = 97.6; roca(fx, fz, 3.1, 3.4, 2.9, { y: -1.4, sube: .4, r: 3.2, gr: 1 }); roca(fx + .5, fz - .4, 2.2, 3.4, 2.1, { y: 2.4, sube: .5, r: 0, gr: 1 }); roca(fx + .2, fz + .3, 1.35, 3.0, 1.3, { y: 5.4, sube: .5, r: 0, gr: 1, musgo: 8.8 });
    roca(fx - 3.3, fz + 1.7, 1.8, 3.0, 1.7, { y: -1.2, sube: .45, r: 0, gr: 1 }); roca(fx - 3.0, fz + 1.4, 1.05, 2.3, 1.0, { y: 2.3, sube: .5, r: 0, gr: 1 });
    roca(-66.4, 101.4, 1.8, 2.4, 1.7, { y: -1.2, sube: .4, r: 2 }); roca(-74, 100.6, 1.3, 1.6, 1.4, { y: -1, sube: .4, r: 1.5 }); roca(-90.5, 88, 2.3, 2.9, 2.1, { y: -1.2, sube: .4, r: 2.5, gr: 1 }); roca(-90, 87.6, 1.3, 2.0, 1.2, { y: 1.6, sube: .5, r: 0 }); roca(-93.5, 79, 1.5, 1.6, 1.5, { y: -1, sube: .4, r: 1.5 });
    // arriba del arco: matas y pelícanos posados (la palmera se quitó: el arco es de piedra).
    // Se gastan los mismos 22 números al azar que gastaba la palmera, para que todo lo demás de la playa quede donde estaba.
    for (let i = 0; i < 22; i++) rnd();
    const [tx, tz] = aW(.3, 0); pon(arbusto(.9), tx + .3, tz + 1.6, 0, { y: 13.5 }); pon(arbusto(.7, C.leaf), tx - .4, tz - 1.7, 0, { y: 13.4 });
    {
      // la altura de la roca justo debajo de cada pelícano (un rayo contra el arco)
      rocasG.updateMatrixWorld(true); m.material.side = T.DoubleSide; const ray = new T.Raycaster(), abajo = V(0, -1, 0);
      const cima = (x, z) => { ray.set(V(x, 30, z), abajo); const h = ray.intersectObject(m, false); return h.length ? h[0].point.y : null; };
      // pelícano pardo de juguete: cuerpo gris, cuello blanco, coronilla amarilla y pico largo con su bolsa. pose 0 descansa, 1 seca las alas, 2 mira al mar
      const pelicano = pose => {
        const GR = '#a39586', OS = '#6f6259', B = '#fffaf0', g = new T.Group(), pico = pose === 2 ? .25 : 1.05, hy = pose === 2 ? 1.28 : 1.18, hz = pose === 2 ? .42 : .34;
        g.add(at(elip(.36, .33, .58, GR), 0, .62, 0), at(rot(elip(.2, .1, .3, OS, null, 0), .35, 0, 0), 0, .55, -.62));
        if (pose === 1) for (const s of [1, -1]) g.add(at(rot(elip(.85, .07, .34, OS), 0, s * .15, s * -.42), s * .78, 1.0, -.08), at(rot(elip(.34, .05, .18, '#4d433d', null, 0), 0, s * .15, s * -.42), s * 1.4, 1.27, -.12));
        else for (const s of [1, -1]) g.add(at(rot(elip(.12, .3, .56, OS), .15, 0, 0), s * .3, .7, -.05));
        g.add(at(rot(elip(.14, .32, .14, B, null, 0), -.35, 0, 0), 0, .98, .3), at(bola(.18, B), 0, hy, hz), at(elip(.13, .07, .14, '#ffd76a', null, 0), 0, hy + .14, hz - .02));
        for (const s of [1, -1]) g.add(at(bola(.035, '#2a2a30', null, 0), s * .12, hy + .03, hz + .12));
        // el pico (inclinado hacia abajo cuando descansa) y la bolsa colgando debajo
        const L = .42, dy = -sin(pico), dz = cos(pico), cy = hy - .05 + dy * L * .85, cz = hz + .1 + dz * L * .85;
        g.add(at(rot(elip(.065, .05, L, '#e9a65a', null, 0), pico, 0, 0), 0, cy, cz), at(rot(elip(.07, .09, L * .6, '#b5734b', null, 0), pico, 0, 0), 0, cy - dy * L * .25 - .08 * dz, cz - dz * L * .25 + .08 * dy));
        for (const s of [1, -1]) g.add(at(cil(.035, .035, .3, '#4a4a50', 4), s * .14, .18, .05), at(elip(.11, .03, .15, '#4a4a50', null, 0), s * .14, .03, .14));
        return g;
      };
      // [u a lo largo del arco, w de lado, pose, hacia dónde mira, tamaño]; los dos arbustos quedan en u ≈ -1.4 y u ≈ 1.9
      [[-3.1, .2, 0, PI / 2 + .3, 1.15], [.25, -.35, 1, PI / 2 - .15, 1.2], [3.8, .2, 2, PI / 2 + .8, 1.05], [-4.7, -.3, 0, -PI / 2 + .5, .95]].forEach(([u, w, pose, ry, s]) => {
        const [x, z] = aW(u, w), y = cima(x, z); if (y == null) return;
        const p = pelicano(pose); p.scale.setScalar(s); pon(p, x, z, 0, { y: y - .08, ry });
      });
    }
    // mirador de madera con catalejo
    const mx = -71.5, mz = 67.6, mir = new T.Group(); mir.add(at(cil(2.7, 2.7, .3, C.madera, 12), 0, .15, 0), at(cil(2.9, 2.9, .12, C.madera2, 12), 0, .02, 0));
    for (let i = 0; i < 7; i++) { const a = PI * .15 + i / 6 * PI * 1.1; mir.add(at(cil(.08, .1, 1.0, '#fffaf0', 5), cos(a) * 2.5, .8, sin(a) * 2.5)); if (i) { const b = PI * .15 + (i - 1) / 6 * PI * 1.1; mir.add(barra([cos(b) * 2.5, 1.25, sin(b) * 2.5], [cos(a) * 2.5, 1.25, sin(a) * 2.5], .05, '#fffaf0')); } }
    mir.add(at(cil(.09, .12, 1.2, '#3d4658', 5), -.9, .9, 1.5), at(rot(cil(.2, .26, .7, '#3b9cf2', 7), 1.2, 0, .5), -.9, 1.6, 1.55), at(bola(.14, C.oro, null, 0), -.9, 1.55, 1.5));
    pon(mir, mx, mz, 3.2, { ry: -.45 }); pon(P.letrero('EL ARCO'), mx + 3.2, mz - 1.6, .6, { ry: .9 }); pon(P.banca(), mx + 1.0, mz - 1.2, 0, { y: alto(mx, mz) + .3, ry: 2.6 });
    // pozas de marea
    for (const [x, z, r] of [[-84.2, 67.2, 1.2], [-76.2, 70.2, .9], [-87, 63.4, 1.0], [-66.5, 69.4, .8]]) { pon(cil(r, r, .05, '#7fd9f2', 10), x, z, r + .2, { y: alto(x, z) + .03 }); for (let i = 0; i < 3; i++) { const a = rr(0, 6.28); roca(x + cos(a) * (r + .2), z + sin(a) * (r + .2), rr(.3, .5), rr(.2, .35), rr(.3, .5), { r: 0 }); } }
  }

  /* ====================== el barco encallado ====================== */
  {
    const g = new T.Group(), osc = '#8c5a3c', cl = '#c99564', med = '#a8724a', disco = (rx, h, rz, c) => { const m = cil(1, 1, h, c, 14); m.scale.set(rx, 1, rz); return m; };
    g.add(at(casco(1.85, 2.1, 5.6, osc), 0, 1.72, 0), at(disco(1.97, .34, 5.72, '#6f452e'), 0, 1.7, 0), at(disco(1.72, .1, 5.4, cl), 0, 1.9, 0), at(elip(.25, .7, .9, '#3d2a20'), 1.6, .9, 1.5));
    g.add(at(K.box(2.4, 1.5, 2.6, med, { r: .08 }), 0, 2.65, -3.0), at(caja(2.7, .2, 2.9, cl), 0, 3.5, -3.0), at(caja(1.0, 1.1, .08, '#6f452e'), 0, 2.5, -1.68));
    for (let i = 0; i < 2; i++) g.add(at(caja(.4, .4, .08, '#3d4658'), (i - .5) * 1.7, 2.9, -1.68));
    g.add(at(rot(cil(.1, .14, 3.4, med, 5), 1.25, 0, 0), 0, 2.5, 6.0));
    const palo = G(at(cil(.2, .28, 7.6, med, 7), 0, 3.8, 0), at(cil(.6, .5, .5, osc, 8), 0, 6.3, 0), at(rot(cil(.09, .09, 4.4, med, 5), 0, 0, PI / 2), 0, 5.2, 0), at(rot(caja(3.4, 2.3, .06, '#f3ead8'), .1, 0, .05), -.2, 3.95, .1), at(rot(caja(1.2, .9, .06, '#f3ead8'), .2, 0, -.2), 1.3, 2.6, .12), at(banderin('#f0564f'), .1, 7.3, 0));
    palo.rotation.set(.1, 0, -.2); g.add(at(palo, 0, 1.9, .9));
    g.rotation.set(0, 0, .26); g.scale.setScalar(1.3); pon(G(g), -75.5, 59.6, 7.5, { ry: .65, hunde: .35 });
    roca(-70.4, 62.8, 1.3, .9, 1.2); roca(-80.6, 57.2, 1.0, .8, 1.1); pon(P.barril(), -71.8, 57.2, .6, { hunde: .2 }); pon(rot(P.barril(), 1.4, 0, .3), -78.2, 63.6, .6, { y: alto(-78.2, 63.6) + .35 }); pon(P.cofre(), -72.6, 60.6, .8, { ry: 1.2 });
  }

  /* ====================== el arco de salida y el club de playa ====================== */
  {
    const q = camPt(tab.E[n0.id + '>' + n0.next[0]], 5), g = new T.Group(), W = 3.5, V1 = '#2fbf6b', pz = [[], []];
    const gSeg = new T.TorusGeometry(W, .56, 8, 3, PI / 10), gAn = new T.CylinderGeometry(.56, .56, .72, 10);
    for (let k = 0; k < 10; k++) pz[k % 2].push([gSeg, mat4(0, 2.88, 0, 0, 0, k * PI / 10)]);
    for (const s of [1, -1]) { for (let k = 0; k < 4; k++) pz[(k + (s > 0 ? 0 : 1)) % 2].push([gAn, mat4(s * W, .36 + k * .72, 0)]); g.add(at(cil(.82, .92, .3, C.oro, 10), s * W, .15, 0)); }
    g.add(M(junta(pz[0]), V1), M(junta(pz[1]), '#ffffff'));
    const r1 = P.rotulo('SALIDA', 3.9, 1.05, V1, '#ffffff'), r2 = r1.clone(); r2.rotation.y = PI;
    g.add(at(K.box(4.2, 1.3, .3, '#ffffff', { r: .3 }), 0, 4.72, 0), at(r1, 0, 4.72, .17), at(r2, 0, 4.72, -.17));
    for (const s of [1, -1]) { g.add(at(M(ctx.estrellaGeo(.5, .16), C.oro), s * 2.5, 6.25, 0)); [[.5, 4.6, .6, '#f0564f'], [-.3, 5.1, .7, '#3b9cf2'], [.2, 5.55, .2, '#ffc93d']].forEach(([dx, y, dz, c]) => g.add(at(bola(.4, c), s * (W + 1.0) + dx, y, dz), barra([s * (W + .5), 2.9, 0], [s * (W + 1.0) + dx, y - .4, dz], .02, '#ffffff'))); }
    g.add(at(M(ctx.estrellaGeo(.7, .2), C.oro), 0, 7.2, 0));
    pon(g, q.x, q.z, 0, { y: q.y, ry: q.ang }); for (const s of [1, -1]) ocupa(q.x + cos(q.ang) * s * W, q.z - sin(q.ang) * s * W, 1.3);
  }
  // palapa con barra de jugos
  const PX = 14.5, PZ = 51.5;
  {
    const g = new T.Group(), paja = '#e8c36a', paja2 = '#d4a94c';
    g.add(at(cil(5.6, 5.8, .22, C.madera, 18), 0, .11, 0), at(cil(4.9, 4.9, .05, C.madera2, 18), 0, .235, 0), at(cil(2.3, 2.3, 1.05, '#ff7a59', 14), 0, .74, 0), at(cil(2.6, 2.6, .14, C.madera2, 14), 0, 1.33, 0), at(cil(.9, .9, 1.9, '#fffaf0', 8), 0, 1.2, 0), at(cil(.24, .24, 4.6, C.madera2, 6), 0, 2.5, 0));
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; g.add(at(caja(.5, .9, .06, i % 2 ? '#fffaf0' : '#ffc93d'), cos(a) * 2.32, .74, sin(a) * 2.32).rotateY(PI / 2 - a)); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .3; g.add(at(cil(.09, .09, 2.1, C.madera, 5), cos(a) * 2.35, 2.4, sin(a) * 2.35)); }
    g.add(at(cil(2.3, 3.95, 1.0, paja2, 14), 0, 3.75, 0), at(cono(3.1, 2.0, paja, 14), 0, 5.2, 0), at(bola(.3, paja2, null, 0), 0, 6.25, 0));
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, c = SOL[i]; g.add(at(cil(.36, .36, .14, c, 8), cos(a) * 3.5, 1.02, sin(a) * 3.5), at(cil(.07, .07, .78, '#fffaf0', 5), cos(a) * 3.5, .62, sin(a) * 3.5), at(cil(.26, .3, .08, '#3d4658', 6), cos(a) * 3.5, .27, sin(a) * 3.5)); }
    // vasos, cocos y piñas en la barra
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + .2, x = cos(a) * 2.25, z = sin(a) * 2.25, k = i % 3; if (k === 0) g.add(at(cil(.11, .08, .3, pick(SOL), 5), x, 1.55, z)); else if (k === 1) g.add(at(bola(.17, C.nut, null, 0), x, 1.56, z), at(rot(caja(.02, .28, .02, '#f06595'), 0, 0, -.3), x, 1.78, z)); else g.add(at(elip(.16, .22, .16, '#ffc93d', null, 0), x, 1.62, z), at(cono(.12, .26, C.leaf, 4), x, 1.94, z)); }
    for (let i = 0; i < 5; i++) g.add(at(cil(.08, .1, .42, SOL[i], 5), cos(i * 1.26) * .55, 2.36, sin(i * 1.26) * .55));
    // tinto de verano en la barra, del lado que da a la playa
    g.add(at(jarraTinto(), cos(1.25) * 2.3, 1.4, sin(1.25) * 2.3), at(copaTinto(1.3), cos(1.93) * 2.3, 1.4, sin(1.93) * 2.3), at(copaTinto(1.3), cos(2.08) * 2.42, 1.4, sin(2.08) * 2.42));
    // un loro en el techo
    const loro = G(at(elip(.22, .3, .2, '#f0564f'), 0, .3, 0), at(bola(.17, '#f0564f', null, 0), 0, .62, .06), at(cono(.07, .18, '#ffc93d', 4), 0, .58, .24).rotateX(PI / 2 + .5), at(elip(.07, .22, .14, '#3b9cf2', null, 0), .2, .3, -.02), at(elip(.07, .22, .14, '#3b9cf2', null, 0), -.2, .3, -.02), at(elip(.07, .3, .05, '#ffc93d', null, 0), 0, .05, -.22).rotateX(-.6));
    g.add(at(loro, 1.7, 4.55, 1.7).rotateY(.8));
    g.add(at(caja(2.1, .76, .1, '#fffaf0'), 0, 3.0, 3.72), at(P.rotulo('JUGOS', 1.9, .6, '#ff7a59', '#ffffff'), 0, 3.0, 3.78), at(cil(.04, .04, .5, C.madera2, 4), .8, 3.5, 3.6), at(cil(.04, .04, .5, C.madera2, 4), -.8, 3.5, 3.6));
    alta(g, PX, PZ, 6, { ry: .35 });
    // focos de colores colgados entre la palapa y cuatro postes
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + i * PI / 2, x = PX + cos(a) * 7.4, z = PZ + sin(a) * 6.4, y1 = alto(x, z) + 3.55; alta(G(at(cil(.09, .12, 3.6, '#fffaf0', 5), 0, 1.8, 0), at(bola(.16, C.oro, null, 0), 0, 3.65, 0)), x, z, .5);
      const y0 = alto(PX, PZ) + 3.5, ax = PX + cos(a) * 3.9, az = PZ + sin(a) * 3.9, cur = u => [ax + (x - ax) * u, y0 + (y1 - y0) * u - 1.5 * u * (1 - u), az + (z - az) * u];
      for (let k = 1; k < 6; k++) { const p = cur(k / 6); fijo(at(bola(.16, k % 2 ? AMA : SOL[(k + i) % 6], null, 0), p[0], p[1] - .15, p[2])); }
      for (let k = 0; k < 3; k++) fijo(barra(cur(k / 3), cur((k + 1) / 3), .02, '#3d4658'));
    }
    // mesas con pufs
    for (const [x, z] of [[8.2, 46.6], [21.4, 46.2], [7.6, 57.2]]) { const m = G(at(cil(.9, .9, .12, '#fffaf0', 10), 0, .92, 0), at(cil(.1, .14, .9, C.madera2, 5), 0, .45, 0), at(elip(.14, .2, .14, '#ffc93d', null, 0), .2, 1.16, .1), at(cil(.1, .08, .26, '#19b8a6', 5), -.25, 1.11, -.1)); for (let i = 0; i < 3; i++) { const a = i * 2.1 + rr(0, 1); m.add(at(elip(.42, .3, .42, SOL[(i * 2 + Math.abs(Math.round(x))) % 6]), cos(a) * 1.5, .28, sin(a) * 1.5)); } m.add(at(copaTinto(1.2), -.2, .98, .4), at(copaTinto(1.2), .45, .98, -.35)); pon(m, x, z, 2); }
  }
  // tumbonas con sombrilla, de cara al mar
  for (const [x, z, k] of [[-1.6, 56.6, 0], [2.6, 56.9, 1], [-1.2, 50.4, 2], [3.2, 50.0, 3], [-5.4, 46.2, 4]]) {
    alta(sombrilla(SOL[k]), x, z, 1.2, { ry: rr(0, 6) }); pon(tumbona(SOL[(k + 3) % 6]), x - 1.15, z + .5, .8, { ry: rr(-.2, .2) }); pon(tumbona(SOL[(k + 3) % 6]), x + 1.15, z + .5, .8, { ry: rr(-.2, .2) }); pon(toalla(SOL[(k + 1) % 6]), x + 2.6, z + .3, .6, { ry: rr(-.3, .3) });
  }
  // cancha de voleibol: dos equipos de cangrejos
  const VX = -10.6, VZ = 52;
  {
    const y = alto(VX, VZ), az = '#3b9cf2', g = new T.Group();
    g.add(at(caja(11, .04, .12, az), 0, .03, 2.9), at(caja(11, .04, .12, az), 0, .03, -2.9), at(caja(.12, .04, 5.9, az), 5.5, .03, 0), at(caja(.12, .04, 5.9, az), -5.5, .03, 0));
    g.add(at(cil(.1, .12, 2.7, '#fffaf0', 5), 0, 1.35, 3.3), at(cil(.1, .12, 2.7, '#fffaf0', 5), 0, 1.35, -3.3), at(bola(.14, '#f0564f', null, 0), 0, 2.74, 3.3), at(bola(.14, '#f0564f', null, 0), 0, 2.74, -3.3), at(caja(.08, .1, 6.5, '#ffffff'), 0, 2.55, 0), at(caja(.08, .06, 6.5, '#ffffff'), 0, 1.57, 0));
    for (let i = 1; i < 4; i++) g.add(at(caja(.03, .03, 6.5, '#9fe3f5'), 0, 1.57 + i * .245, 0)); for (let i = 0; i < 22; i++) g.add(at(caja(.03, .98, .03, '#9fe3f5'), 0, 2.06, -3.1 + i * .295));
    pon(g, VX, VZ, 6.2, { y });
    pon(cangrejo('#f0564f', 1.5, 1), VX - 3.1, VZ - .9, 0, { ry: PI / 2 }); pon(cangrejo('#ff8a3c', 1.3, 1), VX - 2.2, VZ + 1.4, 0, { ry: PI / 2 + .3 }); pon(cangrejo('#3b9cf2', 1.5, 1), VX + 3.0, VZ + .7, 0, { ry: -PI / 2 }); pon(cangrejo('#19b8a6', 1.3, 1), VX + 2.3, VZ - 1.5, 0, { ry: -PI / 2 - .3 });
    const b = sinS(bola(.34, '#ffd43b', null, 2)); vivo.add(b); vida.push(t => { const u = (t * .42) % 2, k = u < 1 ? u : 2 - u, e = k * k * (3 - 2 * k); b.position.set(VX - 2.9 + 5.8 * e, y + 1.5 + 2.7 * sin(PI * k), VZ + .4 * sin(t * .5)); b.rotation.x = t * 3; });
    pon(G(at(cil(.07, .09, 2.2, '#fffaf0', 5), 0, 1.1, 0), at(caja(.9, .6, .06, '#2a2a30'), 0, 2.1, 0), at(caja(.36, .46, .07, '#f0564f'), -.2, 2.1, .01), at(caja(.36, .46, .07, '#3b9cf2'), .2, 2.1, .01)), VX, VZ + 4.4, .4);
  }
  // el gran castillo de arena
  {
    const a = '#f2cf8a', b = '#e6b96e', g = new T.Group(), torre = (x, z, r, h) => { g.add(at(cil(r, r * 1.12, h, b, 8), x, h / 2, z), at(cil(r * 1.2, r * 1.2, .22, a, 8), x, h + .05, z), at(cono(r * 1.1, r * 1.5, '#ff7a59', 8), x, h + .16 + r * .75, z)); for (let i = 0; i < 6; i++) g.add(at(caja(r * .42, .2, r * .3, a), x + cos(i * 1.047) * r * 1.05, h + .25, z + sin(i * 1.047) * r * 1.05).rotateY(-i * 1.047)); };
    g.add(at(cil(3.3, 3.7, .7, a, 14), 0, .35, 0), at(cil(2.5, 2.7, .9, b, 14), 0, 1.1, 0), at(cil(1.5, 1.7, 1.1, a, 10), 0, 2.0, 0)); torre(0, 0, .8, 3.6);
    for (let i = 0; i < 4; i++) { const an = i * PI / 2 + PI / 4; torre(cos(an) * 2.5, sin(an) * 2.5, .58, 2.3); g.add(at(caja(2.6, .9, .34, a), cos(an + PI / 4) * 2.2, 1.5, sin(an + PI / 4) * 2.2).rotateY(-(an + PI / 4) + PI / 2)); }
    g.add(at(caja(.8, 1.0, .2, '#a8744a'), 0, 1.05, 2.62), at(rot(caja(.8, .08, 1.5, C.madera), .25, 0, 0), 0, .55, 3.3));
    for (const [x, z, h, c] of [[0, 0, 5.75, '#3b9cf2'], [1.77, 1.77, 3.5, '#f06595'], [-1.77, 1.77, 3.5, '#19b8a6'], [1.77, -1.77, 3.5, '#ffc93d'], [-1.77, -1.77, 3.5, '#a66bf0']]) g.add(at(caja(.04, .7, .04, '#ffffff'), x, h + .3, z), at(M(geo('band2', () => triGeo([0, 0, 0], [0, .36, 0], [.6, .18, 0])), c), x + .02, h + .28, z));
    g.add(at(rot(toro(4.5, .32, '#7fd9f2'), PI / 2, 0, 0), 0, -.12, 0));
    alta(g, -23.5, 51.4, 5, { ry: .5 }); pon(cubeta('#f0564f'), -18.6, 53.6, .4); pon(cubeta('#3b9cf2'), -19.6, 48.2, .4, { ry: 2 }); pon(castillo(.8), -18.2, 50.6, .8); pon(pelota('#19b8a6'), -27.2, 47.2, .4);
  }
  // fogata con troncos para sentarse y tres casetas
  let CASETA;
  {
    const x = 26.6, z = 50.4, y = alto(x, z), g = new T.Group();
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; g.add(at(elip(.3, .22, .26, i % 2 ? '#cfc6bd' : '#b8aea6', null, 0), cos(a) * .95, .12, sin(a) * .95)); }
    for (let i = 0; i < 3; i++) g.add(at(rot(cil(.12, .14, 1.4, C.trunk, 5), 1.15, i * 2.09, 0), cos(i * 2.09) * .2, .42, sin(i * 2.09) * .2));
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + .5; g.add(at(rot(cil(.34, .34, 1.8, C.trunk2, 7), PI / 2, 0, a), cos(a) * 2.5, .34, sin(a) * 2.5)); }
    pon(g, x, z, 3.2);
    const fu = funde(G(at(cono(.42, 1.1, NAR, 7, LUZ), 0, .55, 0), at(cono(.2, .6, NAR, 5, LUZ), .22, .3, .1), at(cono(.18, .5, NAR, 5, LUZ), -.2, .25, -.14))); vivo.add(fu);
    vida.push(t => { const k = 1 + .16 * sin(t * 9) + .09 * sin(t * 15.3); fu.scale.set(1 + .06 * sin(t * 11), k, 1); fu.position.set(x + .03 * sin(t * 7), y + .25, z); fu.rotation.y = t * 1.3; });
    pon(G(at(elip(.3, .08, .4, '#ff8a3c'), 0, .5, 0), at(caja(.1, .06, .8, C.madera2), 0, .5, .55)), x + 2.2, z - 1.8, 0, { ry: .6 });
    [[24.2, 57], [27.6, 56.3], [30.6, 54.2]].forEach(([cx, cz], i) => { const c = alta(cabana(['#3b9cf2', '#ff7a59', '#19b8a6'][i]), cx, cz, 2, { ry: -.9 - i * .35 + PI }); if (i === 1) CASETA = c; });   // a la de en medio le toca su placa (al final)
  }

  /* ====================== el muelle, la torre del salvavidas y la zona de nado ====================== */
  const MX = 20;
  {
    const g = new T.Group(), Y = 1.15, w1 = '#dba96c', w2 = '#cf9a5c';
    g.add(at(caja(2.7, .1, 23.6, '#b98a55'), 0, Y - .08, 79.3));
    for (let k = 0; k < 38; k++) g.add(at(caja(2.9, .14, .56, k % 2 ? w1 : w2), 0, Y, 67.6 + k * .62));
    for (let k = 0; k < 8; k++) g.add(at(caja(9.6, .14, .56, k % 2 ? w2 : w1), 0, Y, 91.1 + k * .62));
    g.add(at(caja(.2, .22, 23.6, C.madera2), 1.1, Y - .16, 79.2), at(caja(.2, .22, 23.6, C.madera2), -1.1, Y - .16, 79.2), at(caja(9.2, .22, .2, C.madera2), 0, Y - .16, 91.3), at(caja(9.2, .22, .2, C.madera2), 0, Y - .16, 95.2));
    const poste = (x, z, h = 3.4) => g.add(at(cil(.17, .2, h, C.madera2, 6), x, Y + .55 - h / 2, z), at(bola(.21, '#fffaf0', null, 0), x, Y + .6, z)), cu = (a, b) => g.add(barra([a[0], Y + .45, a[1]], [b[0], Y + .45, b[1]], .045, '#fffaf0'));
    const zs = [69.2, 72.7, 76.2, 79.7, 83.2, 86.7, 89.8];
    zs.forEach((z, i) => { for (const s of [1, -1]) { poste(s * 1.55, z); if (i) cu([s * 1.55, zs[i - 1]], [s * 1.55, z]); } });
    for (const [x, z] of [[4.9, 91], [-4.9, 91], [4.9, 95.6], [-4.9, 95.6], [0, 95.6], [2.4, 95.6], [-2.4, 95.6]]) poste(x, z);
    cu([4.9, 91], [4.9, 95.6]); cu([-4.9, 91], [-4.9, 95.6]); cu([-4.9, 95.6], [-2.4, 95.6]); cu([2.4, 95.6], [4.9, 95.6]); cu([1.55, 89.8], [4.9, 91]); cu([-1.55, 89.8], [-4.9, 91]);
    // caseta de helados, baliza, banca, salvavidas y trampolín
    const techo = [0, 1].map(k => junta([0, 1, 2, 3].map(i => [geo('gajo2', () => new T.ConeGeometry(1.9, 1.0, 1, 1, true, 0, PI / 4)), mat4(0, 0, 0, 0, (i * 2 + k) * PI / 4)])));
    const cs = G(at(cil(1.25, 1.25, 1.5, '#fffaf0', 8), 0, .75, 0), at(cil(1.45, 1.45, .12, '#f06595', 8), 0, 1.0, 0), at(M(techo[0], '#f06595'), 0, 2.0, 0), at(M(techo[1], '#fffaf0'), 0, 2.0, 0));
    cs.add(at(cono(.3, .7, '#e8b56a', 7), 0, 2.85, 0).rotateX(PI), at(bola(.34, '#ff8fb1'), 0, 3.3, 0), at(bola(.27, '#fff7ea'), .05, 3.72, .02), at(bola(.1, '#f0564f', null, 0), .06, 4.02, .03), at(caja(.9, .7, .06, '#3d4658'), 0, 1.5, 1.24));
    g.add(at(cs, -3.2, Y + .07, 93.3), at(G(at(cil(.3, .36, 1.6, '#f0564f', 7), 0, .8, 0), at(cil(.36, .36, .2, '#fffaf0', 7), 0, 1.0, 0), at(lampara(.26, 1.4), 0, 1.85, 0), at(cono(.3, .3, '#f0564f', 7), 0, 2.2, 0)), 4.2, Y + .07, 94.9));
    const ban = P.banca(); ban.rotation.y = PI; g.add(at(ban, 2.2, Y + .07, 92.1), at(rot(toro(.36, .1, '#f0564f'), 0, PI / 2, 0), 5.02, Y + .5, 93.2), at(caja(.6, .08, 2.6, '#3b9cf2'), 0, Y + .5, 95.9), at(caja(.5, .5, .5, C.madera2), 0, Y + .25, 95.3), at(rot(cil(.03, .03, 2.6, '#3d4658', 4), .9, 0, 0), -4.4, Y + 1.3, 92.4), at(cil(.2, .16, .3, '#3b9cf2', 6), -4.5, Y + .22, 91.6));
    g.position.x = MX; fijo(g); for (let z = 68; z < 97; z += 3) ocupa(MX, z, 2.6);
    pon(farol(), MX - 1.2, 78.6, 0, { y: Y + .07 }); pon(farol(), MX + 1.2, 86, 0, { y: Y + .07 });
    // botes amarrados que se mecen (los dos en una sola malla) y uno más, quieto
    const bs = funde(G(at(rot(bote('#f27b5c'), 0, .2, 0), -3.1, 0, -3.3), at(rot(bote('#3b9cf2'), 0, 3.3, 0), 3.2, 0, 3.3))); vivo.add(bs);
    vida.push(t => { bs.position.set(MX, -.14 + .07 * sin(t * 1.3), 80.5); bs.rotation.set(.012 * sin(t * 1.1), 0, .02 * sin(t * .9)); });
    pon(bote('#ffc93d'), MX - 3.2, 87.4, 0, { y: -.12, ry: -.2 });
  }
  {
    // torre del salvavidas (mira al mar)
    const g = new T.Group(), R = '#f0564f';
    for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(at(rot(cil(.12, .15, 3.1, '#fffaf0', 5), sz * -.12, 0, sx * .12), sx * 1.22, 1.5, sz * 1.22));
    g.add(at(caja(3.1, .16, 3.1, C.madera), 0, 3.0, 0), at(K.box(2.2, 1.7, 1.9, '#fffaf0', { r: .08 }), 0, 3.93, -.5), at(rot(caja(2.9, .14, 2.9, R), .16, 0, 0), 0, 4.95, -.3), at(caja(1.2, .7, .06, '#3d4658'), 0, 4.1, .46), at(caja(2.24, .3, 1.94, R), 0, 3.3, -.5));
    for (const sx of [1, -1]) g.add(at(cil(.06, .06, .9, '#fffaf0', 4), sx * 1.45, 3.5, 1.45), barra([sx * 1.45, 3.9, 1.45], [sx * 1.45, 3.9, -1.4], .04, '#fffaf0')); g.add(barra([-1.45, 3.9, 1.45], [1.45, 3.9, 1.45], .04, '#fffaf0'));
    g.add(at(rot(caja(.9, .1, 3.9, C.madera), -.87, 0, 0), 0, 1.5, -2.75), at(rot(toro(.4, .12, R), 0, PI / 2, 0), 1.12, 3.9, -.5), at(cil(.05, .05, 1.5, '#fffaf0', 4), -1.1, 5.7, -1.2), at(caja(.8, .5, .04, '#ffd43b'), -.68, 6.2, -1.2), at(caja(.8, .25, .045, R), -.68, 6.07, -1.2));
    const ro = P.rotulo('SALVAVIDAS', 2.0, .42, R, '#ffffff'); ro.rotation.y = PI; g.add(at(ro, 0, 4.45, -1.47));
    alta(g, -3, 69.3, 2.2);
    // boyas de la zona de nado
    for (let k = 0; k <= 16; k++) { const a = PI * (.1 + .8 * k / 16), x = cos(a) * 11.5, z = 71.4 + sin(a) * 10.4; if (alto(x, z) < -.2) fijo(at(bola(.24, k % 2 ? R : '#ffffff', null, 0), x, .07, z)); }   // las que caen en la península nueva no van
  }

  /* ====================== el faro del cuerno sureste ====================== */
  const FX = 45.2, FZ = 73.8;
  {
    const g = new T.Group(), R = '#f0564f', B = '#fffaf0', y0 = alto(FX, FZ), fr = [[], []];
    g.add(at(cil(2.7, 3.0, 1.4, '#cfc6bd', 14), 0, .5, 0), at(cil(2.9, 2.9, .16, '#b8aea6', 14), 0, 1.25, 0));
    let y = 1.3, r = 1.95; for (let k = 0; k < 5; k++) { const r2 = r - .14; fr[k % 2].push([new T.CylinderGeometry(r2, r, 2.1, 16, 1, true), mat4(0, y + 1.05, 0)]); y += 2.1; r = r2; }
    fr[0].push([new T.ConeGeometry(1.45, 1.3, 12), mat4(0, y + 2.58, 0)]);   // el techo rojo va con las franjas rojas: de lejos no se pierde
    const lampG = junta([[new T.CylinderGeometry(.95, 1.0, 1.5, 10), null], [new T.CylinderGeometry(.05, .05, 4.4, 3), mat4(0, -2.95, 0)]]);   // con un alma escondida en la torre para que cuente como pieza grande
    g.add(M(junta(fr[0]), R), M(junta(fr[1]), B), at(cil(2.1, 1.9, .3, '#3d4658', 14), 0, y + .15, 0), at(toro(1.95, .06, '#3d4658'), 0, y + 1.0, 0).rotateX(PI / 2), at(M(lampG, AMA, LUZ), 0, y + 1.05, 0), at(cil(1.3, 1.3, .14, '#3d4658', 10), 0, y + 1.86, 0), at(bola(.2, C.oro, null, 0), 0, y + 3.3, 0));
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; g.add(at(cil(.04, .04, .7, '#3d4658', 4), cos(a) * 1.95, y + .65, sin(a) * 1.95)); if (i % 2 === 0) g.add(at(caja(.07, 1.5, .07, '#3d4658'), cos(a) * .98, y + 1.05, sin(a) * .98)); }
    g.add(at(K.box(1.0, 1.8, .2, '#19b8a6', { r: .3 }), 0, 2.2, 1.9), at(caja(.5, .7, .1, '#3d4658'), 0, 5.6, 1.72), at(caja(.5, .7, .1, '#3d4658'), 0, 9.6, 1.5));
    pon(g, FX, FZ, 3.6, { ry: -2.2 }); const yl = y0 + y + 1.05;
    const haz = new T.Mesh(junta([[new T.ConeGeometry(2.3, 16, 10, 1, true).translate(0, -8, 0), mat4(0, 0, 0, 0, 0, PI / 2)], [new T.ConeGeometry(2.3, 16, 10, 1, true).translate(0, -8, 0), mat4(0, 0, 0, 0, 0, -PI / 2)]]), new T.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: .15, depthWrite: false, side: T.DoubleSide }));
    haz.position.set(FX, yl, FZ); vivo.add(haz); vida.push(t => { haz.rotation.y = t * .55; });
    // casa del farero, rocas y rompeolas
    pon(P.casa({ w: 4.2, d: 3.4, techo: R, muro: B }), 40.6, 67.4, 3, { ry: -PI / 2 - .3 });
    for (const [x, z, a, b] of [[48.8, 72.4, 1.5, 1.3], [42.2, 77, 1.7, 1.4], [47.4, 77.2, 1.9, 1.7], [41.4, 73.6, 1.0, .8]]) roca(x, z, a, b, a * .9, { pal: 'gris', y: alto(x, z) - .1, gr: 1 });
    for (let k = 0; k < 7; k++) roca(46.8 + k * .7 + rr(-.5, .5), 79.6 + k * 1.5, 1.6 - k * .1, 1.5 - k * .1, 1.5 - k * .1, { pal: 'gris', y: -.9, sube: .5, r: 1.4 });
    pon(bote('#19b8a6'), 37.6, 70.6, 1.6, { ry: .9, y: Math.max(alto(37.6, 70.6), 0) - .12 }); pon(P.caja(.8), 43.2, 64.4, .6); pon(P.caja(.6), 43.9, 63.7, .4, { ry: .5 }); pon(P.barril('#3b9cf2'), 44.4, 66.2, .6); pon(redPesca(), 37.2, 65.4, 1.8, { ry: .5 });
  }

  /* ====================== la Farmacia Simi (donde antes estaba la tienda de surf), el ladrón, la plaza de la estrella y avisos de ola ====================== */
  const ladoMar = (n, d) => { const a = lado(n, d, 1), b = lado(n, d, -1); return a.y < b.y ? a : b; }, ladoTierra = (n, d) => { const a = lado(n, d, 1), b = lado(n, d, -1); return a.z < b.z ? a : b; };
  let FARM;   // la farmacia: su letrero, la botarga y la bocina se le ponen al final (ver «la Farmacia Simi: letreros y el doctor que baila»)
  {
    // edificio blanco con franjas azules y detalles rojos; mira a la casilla de la tienda. Ocupa lo mismo que la tienda de surf de antes
    const L = ladoTierra(nTienda, 7.6), g = new T.Group(), AZ = '#1f5fbf', RJ = '#e5383b', BL = '#ffffff', FZ = 1.4;   // FZ: la fachada
    g.add(at(caja(5.9, 2.2, 4.1, '#cfc6bd'), 0, -.8, -.3), at(K.box(5.2, 2.75, 3.4, BL, { r: .06 }), 0, 1.66, -.3), at(caja(5.28, .34, 3.48, AZ), 0, .47, -.3));
    g.add(at(K.box(5.5, .95, 3.7, AZ, { r: .12 }), 0, 3.35, -.3), at(caja(5.32, .1, 3.52, RJ), 0, 2.86, -.3), at(caja(5.1, .16, 3.3, '#e6ecf3'), 0, 3.86, -.3), at(caja(5.56, .08, 3.76, BL), 0, 3.0, -.3));
    for (const s of [1, -1]) g.add(at(caja(.24, 2.5, .24, AZ), s * 2.56, 1.6, FZ - .02));   // esquinas azules
    // la vitrina: repisas con cajas de medicinas, frascos y una cápsula gigante, detrás de un vidrio
    const VX = -.85;
    g.add(at(caja(2.95, 1.7, .12, AZ), VX, 1.72, FZ + .02), at(caja(2.65, 1.4, .06, '#eaf4ff'), VX, 1.72, FZ + .07), at(caja(3.1, .14, .42, BL), VX, .82, FZ + .2));
    for (const y of [1.3, 1.78]) g.add(at(caja(2.55, .05, .26, BL), VX, y, FZ + .2));
    const MED = ['#ffffff', '#ffd23e', '#7fd9f2', '#ff8fb1', '#8fe070', '#ffffff', '#f0564f', '#c9a6ff'];
    for (let i = 0; i < 9; i++) { const x = VX - 1.1 + i * .275, c = MED[i % MED.length]; g.add(at(caja(.2, .28, .14, c), x, 1.47, FZ + .2)); if (i % 3 === 1) g.add(at(caja(.21, .06, .15, i % 2 ? RJ : AZ), x, 1.5, FZ + .21)); }
    for (let i = 0; i < 5; i++) g.add(at(cil(.07, .07, .26, i % 2 ? '#d9822b' : '#ffffff', 7), VX + .2 + i * .24, 1.94, FZ + .2), at(cil(.075, .075, .06, i % 2 ? BL : AZ, 7), VX + .2 + i * .24, 2.1, FZ + .2));
    g.add(at(rot(G(at(K.cap(.15, .36, RJ), 0, .2, 0), at(K.cap(.15, .36, BL), 0, -.2, 0)), 0, 0, 1.2), VX - .75, 2.0, FZ + .2), at(rot(caja(.26, .08, .08, '#8fe070'), 0, 0, .3), VX - .25, 1.86, FZ + .22));
    g.add(at(caja(2.62, 1.38, .03, '#cfefff', { op: .28 }), VX, 1.72, FZ + .38), at(rot(caja(.12, 1.2, .035, BL, { op: .45 }), 0, 0, .5), VX - .6, 1.75, FZ + .39), at(rot(caja(.06, .9, .035, BL, { op: .45 }), 0, 0, .5), VX - .35, 1.7, FZ + .39));
    for (const s of [1, -1]) g.add(at(caja(.1, 1.6, .42, AZ), VX + s * 1.38, 1.72, FZ + .2));
    // toldo azul y blanco sobre la vitrina, con su orilla roja
    for (let i = 0; i < 6; i++) g.add(at(rot(caja(.52, .08, 1.0, i % 2 ? BL : AZ), .42, 0, 0), VX - 1.3 + i * .52, 2.74, FZ + .45));
    for (let i = 0; i < 11; i++) g.add(at(rot(cil(.14, .14, .04, i % 2 ? BL : RJ, 8), PI / 2, 0, 0), VX - 1.43 + i * .286, 2.5, FZ + .9));
    // la puerta de vidrio con su cruz, el tirador rojo y el escalón
    const DX = 1.62;
    g.add(at(caja(1.12, 2.08, .1, AZ), DX, 1.33, FZ + .02), at(caja(.88, 1.86, .06, '#bfe3f7'), DX, 1.3, FZ + .07), at(caja(.05, 1.86, .07, AZ), DX, 1.3, FZ + .08), at(rot(cil(.04, .04, .5, RJ, 6), 0, 0, 0), DX - .12, 1.3, FZ + .14), at(rot(cil(.04, .04, .5, RJ, 6), 0, 0, 0), DX + .12, 1.3, FZ + .14));
    g.add(at(caja(.36, .12, .02, '#22b357'), DX, 1.9, FZ + .11), at(caja(.12, .36, .02, '#22b357'), DX, 1.9, FZ + .11), at(caja(1.5, .14, .62, '#d9d4cc'), DX, .23, FZ + .3));
    // la cruz de farmacia en el techo: verde con orilla blanca (su luz late; ver el final)
    const cruzMat = new T.MeshStandardMaterial({ color: '#2fd06a', roughness: .5, emissive: new T.Color('#1fbf5a'), emissiveIntensity: .7 });
    const cruz = G(at(caja(1.18, .46, .26, BL), 0, 0, 0), at(caja(.46, 1.18, .26, BL), 0, 0, 0), at(new T.Mesh(geo('cruzH', () => new T.BoxGeometry(1.0, .3, .34)), cruzMat), 0, 0, 0), at(new T.Mesh(geo('cruzV', () => new T.BoxGeometry(.3, 1.0, .34)), cruzMat), 0, 0, 0));
    g.add(at(cil(.07, .09, .7, '#3d4658', 5), 1.95, 4.2, -.9), at(cruz, 1.95, 4.95, -.9));
    alta(g, L.x, L.z, 3.6, { ry: L.ang, y: Math.max(alto(L.x, L.z), alto(L.x, L.z + 2)) });
    FARM = { g, x: L.x, z: L.z, ang: L.ang, y: Math.max(alto(L.x, L.z), alto(L.x, L.z + 2)), cruzMat };
    // estante de tablas
    const ex = L.x + 6.2, ez = L.z + 1.2, est = G(at(caja(3.6, .1, .1, C.madera2), 0, 1.2, 0), at(cil(.08, .1, 1.5, C.madera2, 5), -1.8, .75, 0), at(cil(.08, .1, 1.5, C.madera2, 5), 1.8, .75, 0)); SOL.slice(0, 5).forEach((a, i) => est.add(at(rot(tabla(a, '#ffffff'), -.12, 0, 0), -1.4 + i * .7, .05, .18)));
    alta(est, ex, ez, 2, { ry: L.ang - .25 });
  }
  {
    // la gaviota ladrona, con antifaz y su costal de monedas, sobre un montón de cajas
    const L = ladoTierra(nRobo, 4.5), g = new T.Group();
    g.add(at(P.caja(1.0), -.3, 0, 0), at(P.caja(.8, C.madera2), .75, 0, .25), at(P.caja(.7), -.2, 1.0, .05), at(P.barril(), -1.35, 0, .4));
    pon(g, L.x, L.z, 1.8, { ry: L.ang + .3 });
    const gv = new T.Group(), W = '#fffaf0', gr = '#b9c2cc', ny = '#ff9a3c';
    gv.add(at(elip(.42, .4, .55, W, null, 2), 0, .52, 0), at(bola(.27, W), 0, 1.05, .22), at(rot(cono(.09, .34, '#ffc93d', 5), PI / 2, 0, 0), 0, 1.0, .58), at(caja(.5, .13, .3, '#2a2a30'), 0, 1.1, .3), at(bola(.05, '#ffffff', null, 0), .12, 1.1, .46), at(bola(.05, '#ffffff', null, 0), -.12, 1.1, .46), at(elip(.1, .3, .44, gr), .4, .58, -.08), at(elip(.1, .3, .44, gr), -.4, .58, -.08), at(rot(elip(.2, .06, .3, gr, null, 0), .5, 0, 0), 0, .5, -.6), at(cil(.035, .035, .26, ny, 4), .14, .1, .02), at(cil(.035, .035, .26, ny, 4), -.14, .1, .02));
    gv.add(at(elip(.36, .4, .34, '#a8744a'), .62, .42, .34), at(cil(.1, .16, .16, '#8c5a3c', 5), .62, .84, .34), at(rot(cil(.14, .14, .04, C.oro, 7), PI / 2, 0, 0), .62, .46, .68), at(rot(cil(.11, .11, .04, C.oro, 7), 1.2, 0, .4), .52, .98, .36));
    const m = funde(gv), yb = alto(L.x, L.z) + 1.7, c0 = cos(L.ang + .3), s0 = sin(L.ang + .3), wx = L.x + (-.2) * c0 + .05 * s0, wz = L.z - (-.2) * s0 + .05 * c0; vivo.add(m);
    vida.push(t => { const h = Math.max(0, sin(t * 2.2)) ** 6; m.position.set(wx, yb + .16 * h, wz); m.rotation.set(0, L.ang + .5 * sin(t * .7), .12 * sin(t * 2.2)); });
    for (let i = 0; i < 6; i++) pon(rot(cil(.13, .13, .04, C.oro, 7), rr(-.3, .3), 0, rr(-.3, .3)), L.x + rr(-1.6, 1.6), L.z + rr(.6, 1.8), 0, { y: alto(L.x, L.z + 1.2) + .04 });
  }
  if (nEstrella) {
    // plaza redonda de la estrella
    const L = lado(nEstrella, 6.6, lado(nEstrella, 6, 1).x < lado(nEstrella, 6, -1).x ? 1 : -1), g = new T.Group(), pd = '#f3e3c6';
    g.add(at(cil(4.1, 4.3, .16, '#e6d3ae', 18), 0, .08, 0), at(cil(3.4, 3.4, .06, pd, 18), 0, .18, 0), at(cil(2.0, 2.0, .05, '#ffe2a0', 14), 0, .2, 0), at(rot(M(ctx.estrellaGeo(1.5, .05), C.oro), -PI / 2, 0, 0), 0, .24, 0));
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .52, x = cos(a) * 3.7, z = sin(a) * 3.7; g.add(at(cil(.5, .4, .6, '#e2674a', 8), x, .3, z), at(cil(.54, .54, .1, '#fffaf0', 8), x, .62, z), at(elip(.5, .42, .5, i % 2 ? C.leaf : C.leaf2), x, .9, z)); for (let k = 0; k < 4; k++) g.add(at(bola(.12, SOL[(i + k) % 6], null, 0), x + cos(k * 1.6) * .3, 1.2 + (k % 2) * .08, z + sin(k * 1.6) * .3)); }
    pon(g, L.x, L.z, 4.4, { y: alto(L.x, L.z) - .02 });
    for (const s of [1, -1]) { const bx = L.x + cos(L.ang) * s * 2.3 - sin(L.ang) * 1.4, bz = L.z - sin(L.ang) * s * 2.3 - cos(L.ang) * 1.4; pon(P.banca(), bx, bz, 0, { y: alto(L.x, L.z) + .2, ry: L.ang + s * .5 }); }
    for (const s of [1, -1]) { const tx = L.x - sin(L.ang) * 4.6 + cos(L.ang) * s * 2.6, tz = L.z - cos(L.ang) * 4.6 - sin(L.ang) * s * 2.6; pon(antorcha(), tx, tz, .3); }
  }
  // avisos de ola: bandera roja y un letrero amarillo
  nOlas.forEach(n => { const L = ladoMar(n, 3.3), g = G(at(cil(.06, .08, 2.7, '#fffaf0', 5), 0, 1.35, 0), at(caja(.85, .5, .05, '#f0564f'), .46, 2.4, 0), at(rot(caja(.62, .62, .06, '#ffd43b'), 0, 0, PI / 4), 0, 1.45, .06), at(toro(.16, .035, '#2b2530', PI), -.08, 1.42, .1), at(rot(toro(.16, .035, '#2b2530', PI), 0, 0, PI), .12, 1.48, .1)); pon(g, L.x, L.z, .5, { ry: L.ang }); });
  // carrito de helados en el paseo y un día de campo en el prado
  {
    const g = new T.Group();
    g.add(at(K.box(1.9, 1.0, 1.1, '#fffaf0', { r: .12 }), 0, .95, 0), at(caja(1.94, .26, 1.14, '#f06595'), 0, .62, 0), at(caja(2.0, .08, 1.2, '#7fd9f2'), 0, 1.48, 0));
    for (const sx of [1, -1]) g.add(at(rot(cil(.36, .36, .12, '#3d4658', 8), 0, 0, PI / 2), sx * .9, .36, -.1));
    g.add(at(cil(.04, .04, 1.1, '#fffaf0', 4), -.7, 1.95, -.3), at(cono(1.15, .45, '#ff7a59', 8), -.7, 2.62, -.3), at(rot(cono(.26, .7, '#e8b56a', 7), PI, 0, 0), .55, 1.85, 0), at(bola(.3, '#ff8fb1'), .55, 2.3, 0), at(bola(.23, '#c9a6ff'), .58, 2.66, .02), at(caja(.08, .5, .08, '#fffaf0'), -1.25, 1.2, .3), at(caja(.5, .06, .06, '#fffaf0'), -1.08, 1.42, .3));
    const L = ladoTierra(nodo(14), 5.2); pon(g, L.x, L.z, 1.6, { ry: L.ang, y: Math.max(alto(L.x, L.z), alto(L.x, L.z + .8)) - .05 });
    const px = 6.4, pz = 32.6, pic = new T.Group(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) pic.add(at(caja(.8, .04, .8, (i + j) % 2 ? '#f0564f' : '#fffaf0'), (i - 1) * .8, .03, (j - 1) * .8));
    pic.add(at(K.box(.7, .42, .5, '#c99564', { r: .15 }), -.5, .26, -.3), at(toro(.26, .035, '#a8744a', PI), -.5, .46, -.3), at(cil(.2, .2, .03, '#fffaf0', 7), .5, .07, .2), at(bola(.11, '#f0564f', null, 0), .5, .19, .2), at(cil(.2, .2, .03, '#fffaf0', 7), .1, .07, .7), at(elip(.2, .09, .12, '#ffc93d', null, 0), .1, .16, .7), at(cil(.09, .09, .4, '#19b8a6', 5), -.2, .25, .6));
    pon(pic, px, pz, 1.8, { ry: .4, y: alto(px, pz) + .02 });
  }

  /* ====================== la playa oeste: cabañas, palmar con hamaca, campamento de pesca, tortugas, cometas ====================== */
  {
    const cols = ['#f0564f', '#3b9cf2', '#ffc93d', '#19b8a6', '#f06595', '#a66bf0', '#ff8a3c'];
    cols.forEach((c, k) => { const x = -86 + k * 6, z = 41.6 + (k % 2) * .5; pon(cabana(c), x, z, 2, { ry: rr(-.08, .08) }); if (k % 2 === 0) { pon(sombrilla(SOL[(k + 2) % 6]), x + 1, z + 5.2, 1.2); pon(tumbona(SOL[k % 6]), x + 2.2, z + 5.8, .8); pon(tumbona(SOL[k % 6]), x - .2, z + 5.8, .8); } else { pon(toalla(SOL[k % 6]), x - .6, z + 4.6, .8, { ry: rr(-.4, .4) }); pon(pelota(SOL[(k + 1) % 6]), x + 1.2, z + 4.0, .4); } });
    // hamaca entre dos palmas
    const hx = -57.5, hz = 51.4; pon(palma(5.8, .16), hx - 2.3, hz, .6); pon(palma(6.3, .2), hx + 2.3, hz, .6);
    pon(G(at(elip(1.9, .22, .55, '#ff7a59', null, 2), 0, 1.15, 0), at(elip(1.5, .1, .5, '#fffaf0'), 0, 1.25, 0), barra([-1.8, 1.25, 0], [-2.2, 1.9, 0], .03, '#fffaf0'), barra([1.8, 1.25, 0], [2.2, 1.9, 0], .03, '#fffaf0'), at(elip(.3, .12, .3, '#ffc93d', null, 0), 1.2, 1.4, 0)), hx, hz, 0);
    // campamento de pesca junto a la caleta
    pon(bote('#3b9cf2'), -57.4, 66.2, 1.8, { ry: 2.4, y: alto(-57.4, 66.2) - .12 }); pon(bote('#ffc93d'), -55.8, 70.4, 1.8, { ry: 2.9, y: alto(-55.8, 70.4) - .12 });   // (se movieron: estorbaban al desvío del aeropuerto)
    pon(redPesca(), -55.6, 59.2, 1.8, { ry: -.5 }); pon(P.caja(.8), -50.2, 59.6, .6); pon(P.caja(.6, C.madera2), -49.4, 60.4, .4, { ry: .6 }); pon(P.barril('#f27b5c'), -57.6, 61.8, .6);
    const ancla = G(at(cil(.09, .09, 1.5, '#4a5061', 5), 0, .95, 0), at(toro(.2, .06, '#4a5061'), 0, 1.85, 0), at(caja(.9, .12, .12, '#4a5061'), 0, 1.5, 0), at(rot(toro(.6, .09, '#4a5061', PI), 0, 0, PI), 0, .7, 0)); pon(rot(ancla, 0, 0, .5), -48.8, 60.8, .8, { y: alto(-48.8, 60.8) + .1 });
    // tortugas rumbo al mar
    const tortuga = s => { const v = '#58bd55', g = G(at(elip(.55, .3, .65, '#3f9d6a'), 0, .3, 0), at(elip(.4, .2, .5, '#7fd08a', null, 0), 0, .44, 0), at(bola(.2, v, null, 0), 0, .28, .78)); for (const sx of [1, -1]) g.add(at(rot(elip(.34, .07, .17, v, null, 0), 0, sx * -.5, 0), sx * .62, .12, .36), at(rot(elip(.24, .06, .13, v, null, 0), 0, sx * .6, 0), sx * .5, .1, -.5), at(bola(.04, '#2a2a30', null, 0), sx * .1, .34, .93)); g.scale.setScalar(s); return g; };
    pon(tortuga(1.25), -86.6, 53.6, .8, { ry: -1.5 }); pon(tortuga(.8), -84.8, 55.8, .5, { ry: -1.3 }); pon(tortuga(.7), -85.6, 51.2, .5, { ry: -1.7 }); pon(tortuga(.75), -83.2, 52.9, .5, { ry: -1.45 });
    // cometas
    [[-69, 51, '#f0564f', '#ffc93d', 9, 13.5, -3], [-49.5, 56.6, '#3b9cf2', '#fffaf0', -7, 11.5, 4]].forEach(([x, z, c1, c2, dx, h, dz], i) => {
      const g = new T.Group(), k = new T.Group(); k.add(rot(caja(1.25, 1.25, .05, c1), 0, 0, PI / 4), caja(.12, 1.76, .06, c2), caja(1.76, .12, .06, c2)); k.scale.y = 1.25;
      for (let j = 1; j <= 4; j++) k.add(at(rot(caja(.34, .16, .04, j % 2 ? c2 : c1), 0, 0, .5 * (j % 2 ? 1 : -1)), .12 * sin(j * 1.3), -.9 - j * .42, 0));
      k.position.set(dx, h, dz); k.lookAt(0, h * .4, 0); g.add(k, barra([0, .3, 0], [dx, h - .2, dz], .022, '#fffaf0'), at(cil(.07, .09, .5, C.madera2, 5), 0, .25, 0));
      g.position.set(x, alto(x, z), z); g.rotation.set(.05 * (i ? 1 : -1), 0, .06); fijo(g);
    });
  }

  /* ====================== etapa 3: la subida a El Valle, el desvío del aeropuerto y los gustos de Lucho y Yorka ====================== */
  const dCas = (x, z) => { let d = 1e9; for (const n of ctx.N) { const q = hyp(x - n.x, z - n.z); if (q < d) d = q; } return d; };
  // de las coordenadas de una pieza (en x0, z0, girada ry) al mundo
  const aMundo = (x0, z0, ry, lx, lz) => [x0 + lx * cos(ry) + lz * sin(ry), z0 - lx * sin(ry) + lz * cos(ry)];
  // texto pintado en un lienzo chico; con `borde`, letras con contorno
  const texto = (txt, w, h, bg, fg, o = {}) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.max(32, Math.round(512 * h / w)); const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const fu = s => `700 ${s}px Fredoka, "Arial Rounded MT Bold", "Segoe UI Symbol", sans-serif`; let sz = c.height * (o.k || .66); x.font = fu(sz);
    while (x.measureText(txt).width > c.width * .9 && sz > 10) { sz -= 2; x.font = fu(sz); }
    if (o.borde) { x.lineWidth = sz * .16; x.strokeStyle = o.borde; x.strokeText(txt, c.width / 2, c.height * .55); }
    x.fillStyle = fg; x.fillText(txt, c.width / 2, c.height * .55);
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tx, roughness: .6 })); m.receiveShadow = true; return m;
  };
  // el mismo texto por las dos caras de un tablero de grosor e (comparten material: se dibujan juntas)
  const dosTextos = (txt, w, h, bg, fg, e, o) => { const a = texto(txt, w, h, bg, fg, o), b = new T.Mesh(a.geometry, a.material); b.rotation.y = PI; a.position.z = e / 2 + .012; b.position.z = -e / 2 - .012; return G(a, b); };
  // aparta el paso de la gente para que luego no le caigan rocas, troncos ni toallas encima
  const aparta = (pts, dmin) => { const den = []; pts.forEach((q, i) => { if (i) den.push([(q[0] + pts[i - 1][0]) / 2, (q[1] + pts[i - 1][1]) / 2]); den.push(q.slice()); });
    return den.map(([x, z]) => { for (let k = 0; k < 30; k++) { let bi = 0, bd = 1e9; for (let i = 0; i < cam.length; i += 2) { const q = hyp(x - cam[i], z - cam[i + 1]); if (q < bd) { bd = q; bi = i; } } if (bd >= dmin) break; x += (x - cam[bi]) / (bd || 1) * (dmin - bd + .05); z += (z - cam[bi + 1]) / (bd || 1) * (dmin - bd + .05); } return [x, z]; }); };
  const reserva = (pts, r = .9) => { const f = ctx.ruta(pts); for (let d = 0; d <= f.largo; d += 1.2) { const q = f(d); ocupa(q.x, q.z, r); } };
  // gente quieta: la misma figurita que ctx.peaton pero con piezas sueltas, para que se funda (con sus colores) con lo demás de la zona
  const PIEL = ['#f2c9a0', '#e3ad80', '#c98d62', '#9a6544', '#f7d9bc'], PELO = ['#2b2118', '#4a2f1d', '#15151a', '#7a4a22', '#d9b25f'], ROPA = ['#e8554e', '#2f7fd6', '#ffd23e', '#39b97a', '#b06be0', '#ff8a3c', '#3dc1c9'];
  function muneco(op = {}) {
    const piel = op.piel || pick(PIEL), pelo = op.pelo || pick(PELO), ropa = op.ropa || pick(ROPA), pant = op.pant || '#27323f', largo = op.largo ?? rnd() < .45, p = new T.Group();
    p.add(at(K.box(.6, .66, .4, ropa, { r: .16 }), 0, 1.02, 0), at(K.box(.56, .2, .38, pant, { r: .08 }), 0, .7, 0), at(K.ball(.33, piel), 0, 1.62, 0));
    const cap = K.ball(.345, pelo); cap.scale.set(1, .72, 1.02); p.add(at(cap, 0, 1.72, -.04)); if (largo) p.add(at(K.box(.56, .5, .2, pelo, { r: .09 }), 0, 1.45, -.24));
    if (op.gorro) p.add(at(K.cyl(.36, .37, .16, op.gorro), 0, 1.9, 0), at(K.cyl(.5, .5, .04, op.gorro), 0, 1.83, .1));
    for (const s of [1, -1]) p.add(at(K.ball(.045, '#2a2228'), s * .12, 1.64, .3));
    const miembro = (x, y, r, h, c, pie) => { const q = new T.Group(); q.add(at(K.cyl(r, r * .92, h, c), 0, -h / 2, 0)); q.add(pie ? at(K.box(r * 2.2, .12, r * 3.1, pie, { r: .05 }), 0, -h - .02, .06) : at(K.ball(r * 1.15, piel), 0, -h, 0)); q.position.set(x, y, 0); p.add(q); return q; };
    p.piernas = [miembro(.15, .66, .115, .56, pant, '#3b3340'), miembro(-.15, .66, .115, .56, pant, '#3b3340')]; p.brazos = [miembro(.39, 1.26, .085, .46, ropa), miembro(-.39, 1.26, .085, .46, ropa)];
    if (op.s) p.scale.setScalar(op.s); return p;
  }
  // Devuelve un grupo (g.p es la figurita); pose 'sentado', 'acostado' o de pie
  const persona = (o = {}, pose, dy = 0) => {
    const p = muneco(o), s = o.s || 1, g = G(p); g.p = p;
    if (pose === 'sentado') { p.piernas.forEach(l => { l.rotation.x = -PI / 2; }); p.brazos.forEach(a => { a.rotation.x = -.3; }); p.position.y = -.55 * s + dy; }
    else if (pose === 'acostado') { p.rotation.x = -PI / 2 + .12; p.position.set(0, .22 * s + dy, .95 * s); p.brazos.forEach((a, i) => { a.rotation.z = i ? -.25 : .25; }); }
    else p.position.y = dy;
    return g;
  };

  /* ---------- el letrero «Sube de Nivel» al pie de la escalera de El Valle ---------- */
  let SUBE;
  {
    const cands = [[-20.6, 34.4], [-20.2, 34.9], [-19.6, 34.4], [-19, 35]];   // al este de la puerta: visto desde la playa no tapa la subida
    const [x, z] = cands.find(([x, z]) => dCas(x, z) >= 4.9 && libre(x, z, 2.2)) || cands[0];
    const ry = .04, TQ = '#19b8a6', PX2 = 3.05, g = new T.Group(), y = Math.min(...[-1, 0, 1].map(s => alto(x + s * PX2 * cos(ry), z - s * PX2 * sin(ry)))) - .04;
    for (const s of [1, -1]) {
      g.add(at(cil(.6, .68, .3, C.oro, 10), s * PX2, .15, 0));
      for (let k = 0; k < 5; k++) g.add(at(cil(.24, .24, .63, k % 2 ? '#ffffff' : TQ, 10), s * PX2, .6 + k * .63, 0));   // postes a rayas, como la puerta
      g.add(at(bola(.34, '#ffffff'), s * PX2, 3.7, 0), at(M(ctx.estrellaGeo(.4, .13), C.oro), s * PX2, 4.3, 0));
    }
    g.add(at(K.box(6.5, 1.8, .34, '#ffffff', { r: .35 }), 0, 2.6, 0), at(dosTextos('Sube de Nivel', 6.0, 1.36, TQ, '#ffffff', .34, { borde: '#0b7268' }), 0, 2.6, 0));
    pon(g, x, z, 3.4, { y, ry });
    // la flecha grande que sube y baja encima del letrero (una sola pieza)
    const sh = new T.Shape(); sh.moveTo(-.42, 0); sh.lineTo(.42, 0); sh.lineTo(.42, .95); sh.lineTo(1.0, .95); sh.lineTo(0, 2.0); sh.lineTo(-1.0, .95); sh.lineTo(-.42, .95); sh.closePath();
    const fg = new T.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 2, curveSegments: 2 }); fg.translate(0, 0, -.15);
    const fb = fg.clone(); fb.scale(1.2, 1.12, .75); fb.translate(0, -.12, 0);
    const fl = funde(G(M(fg, '#ffc93d'), M(fb, '#ffffff'))); vivo.add(fl);
    vida.push(t => { fl.position.set(x, y + 3.75 + .3 * Math.abs(sin(t * 2.1)), z); fl.rotation.y = ry + .3 * sin(t * .8); });
    ocupa(x + sin(ry) * 4.2, z + cos(ry) * 4.2, 2.4);   // que ninguna palmera le quede delante…
    for (const k of [8, 11, 14]) ocupa(x + .22 * k, z + .98 * k, 2);   // …ni entre el letrero y la vista de toda la playa
    SUBE = { x, z, ry };
  }

  /* ---------- gimnasio al aire libre, dentro del desvío del aeropuerto ---------- */
  const GX = -31.6, GZ = 69.6, GR = .12;
  {
    const g = new T.Group(), AM = '#ffd43b', RJ = '#f0564f', MET = '#c9cfd6', NEG = '#2f3640', y0 = .14;
    g.add(at(K.box(9.4, .14, 6.2, '#3b9cf2', { r: .25 }), 0, .07, 0), at(caja(.1, .012, 5.6, '#ffffff'), -1.0, .145, 0), at(caja(8.6, .012, .1, '#ffffff'), 0, .145, -.2));
    for (const s of [1, -1]) g.add(at(caja(9.9, .22, .24, C.madera2), 0, .11, s * 3.2), at(caja(.24, .22, 6.64, C.madera2), s * 4.83, .11, 0));
    // barra de dominadas
    const BX = -2.9, BZ = -1.5, BH = 2.5;
    for (const s of [1, -1]) g.add(at(cil(.11, .13, BH + .1, AM, 8), BX + s * 1.15, y0 + BH / 2, BZ), at(bola(.16, RJ, null, 0), BX + s * 1.15, y0 + BH + .12, BZ), at(cil(.24, .28, .12, NEG, 8), BX + s * 1.15, y0 + .06, BZ));
    g.add(at(rot(cil(.05, .05, 2.4, MET, 6), 0, 0, PI / 2), BX, y0 + BH - .05, BZ));
    // paralelas
    for (const sz of [1, -1]) { for (const sx of [1, -1]) g.add(at(cil(.07, .08, 1.2, AM, 6), .9 + sx * 1.0, y0 + .6, -1.8 + sz * .34)); g.add(at(rot(cil(.045, .045, 2.3, MET, 6), 0, 0, PI / 2), .9, y0 + 1.2, -1.8 + sz * .34)); }
    // banca con su barra de pesas en el soporte
    const KX = 3.2, KZ = .7;
    g.add(at(K.box(.56, .16, 1.5, RJ, { r: .4 }), KX, y0 + .5, KZ), at(caja(.14, .42, .44, NEG), KX, y0 + .21, KZ + .5), at(caja(.14, .42, .44, NEG), KX, y0 + .21, KZ - .5));
    for (const s of [1, -1]) g.add(at(cil(.045, .045, 1.25, NEG, 5), KX + s * .45, y0 + .62, KZ - .8), at(caja(.12, .05, .14, NEG), KX + s * .45, y0 + 1.2, KZ - .77));
    g.add(at(rot(cil(.03, .03, 2.0, MET, 5), 0, 0, PI / 2), KX, y0 + 1.27, KZ - .8));
    for (const s of [1, -1]) g.add(at(rot(cil(.34, .34, .1, NEG, 12), 0, 0, PI / 2), KX + s * .78, y0 + 1.27, KZ - .8), at(rot(cil(.24, .24, .1, RJ, 10), 0, 0, PI / 2), KX + s * .66, y0 + 1.27, KZ - .8));
    // estante de mancuernas
    const RX = -.2, RZ = 2.1;
    g.add(at(caja(2.5, .1, .56, NEG), RX, y0 + .52, RZ), at(caja(2.5, .08, .56, NEG), RX, y0 + .2, RZ)); for (const s of [1, -1]) g.add(at(caja(.1, .56, .56, NEG), RX + s * 1.2, y0 + .28, RZ));
    ['#f0564f', '#3b9cf2', '#ffd43b', '#19b8a6', '#a66bf0'].forEach((c, i) => { const m = G(at(rot(cil(.03, .03, .42, MET, 5), PI / 2, 0, 0), 0, 0, 0), at(rot(cil(.1, .1, .11, c, 6), PI / 2, 0, 0), 0, 0, .2), at(rot(cil(.1, .1, .11, c, 6), PI / 2, 0, 0), 0, 0, -.2)); m.scale.setScalar(1.1 - i * .07); g.add(at(m, RX - .96 + i * .48, y0 + .67, RZ)); });
    // pesas rusas, llanta, balón y una toalla
    for (const [x, z, c] of [[-4.0, 2.2, NEG], [-3.3, 2.5, RJ]]) g.add(at(bola(.22, c), x, y0 + .2, z), at(toro(.13, .04, c), x, y0 + .44, z));
    g.add(at(rot(toro(.62, .24, NEG), PI / 2, 0, 0), 3.1, y0 + .24, -1.9), at(bola(.3, AM), 1.9, y0 + .3, 2.4), at(caja(.5, .04, .9, '#fffaf0'), KX, y0 + .6, KZ + .1), at(cil(.07, .07, .26, '#3b9cf2', 6), KX + .3, y0 + .71, KZ + .55));
    // letrero de dos caras
    g.add(at(G(at(cil(.08, .1, 2.0, C.madera2, 5), -1.35, 1.0, 0), at(cil(.08, .1, 2.0, C.madera2, 5), 1.35, 1.0, 0), at(K.box(3.1, .95, .2, '#ffffff', { r: .3 }), 0, 1.95, 0), at(dosTextos('Gimnasio', 2.8, .72, AM, RJ, .2, { borde: '#ffffff' }), 0, 1.95, 0)), -1.4, 0, 3.75));
    // una que descansa en la banca, con su botella
    const des = persona({ ropa: '#ff8fb1', pant: '#27323f', largo: true, pelo: '#4a2f1d' }, 'sentado', y0 + .62); des.p.piernas.forEach(l => { l.rotation.x = -.55; }); des.p.brazos[0].rotation.x = -2.3;
    des.p.brazos[0].add(at(cil(.06, .06, .24, '#19b8a6', 6), 0, -.5, .05)); g.add(at(des, KX, 0, KZ + .55));
    pon(g, GX, GZ, 5.6, { ry: GR });
    // el que hace dominadas: las manos quedan en la barra y el cuerpo sube y baja
    const a1 = ctx.peaton({ ropa: RJ, pant: '#27323f', piel: '#c98d62', pelo: '#15151a', largo: false }); vivo.add(a1); a1.rotation.y = GR;
    const [bx, bz] = aMundo(GX, GZ, GR, BX, BZ), by = alto(GX, GZ) + y0 + BH - .05, fx = sin(GR), fz = cos(GR);
    vida.push(t => {
      const c = Math.min(1, Math.max(0, .5 - .62 * cos(t * 2.2))), u = c * c * (3 - 2 * c), D = .47 - .36 * u, th = -Math.acos(-D / .5), hz = -sin(th) * .5;
      a1.position.set(bx - fx * hz, by - D - 1.26, bz - fz * hz); a1.brazos[0].rotation.x = a1.brazos[1].rotation.x = th; a1.piernas[0].rotation.x = .15 + .3 * u; a1.piernas[1].rotation.x = .25 + .3 * u;
    });
  }

  /* ---------- la taquería, con su trompo de pastor ---------- */
  const TX = -48.6, TZ = 51.4, TR = 1.0;
  {
    const g = new T.Group(), RJ = '#f0564f', B = '#fffaf0', TOR = '#f3dca0', NEG = '#3d4658', y0 = .26;
    g.add(at(K.box(6.8, .26, 4.4, C.madera, { r: .15 }), 0, .13, .1));                                                                  // tarima
    g.add(at(caja(4.8, 2.9, .2, '#ffc93d'), 0, y0 + 1.45, -1.55), at(caja(4.6, 1.0, .6, B), 0, y0 + .5, -1.15));                     // pared y mesa de atrás
    for (const s of [1, -1]) g.add(at(caja(.16, 1.25, 2.7, '#ffc93d'), s * 2.42, y0 + .62, -.2), at(cil(.1, .1, 3.0, C.madera2, 6), s * 2.42, y0 + 1.5, 1.12));
    g.add(at(K.box(4.7, 1.0, 1.0, '#19b8a6', { r: .15 }), 0, y0 + .5, .6), at(K.box(4.9, .14, 1.3, B, { r: .3 }), 0, y0 + 1.07, .6));   // mostrador
    for (let i = 0; i < 6; i++) g.add(at(caja(.5, .5, .04, i % 2 ? '#ffc93d' : '#ff8fb1'), -1.9 + i * .76, y0 + .5, 1.11));          // azulejos
    // toldo a rayas con orilla de picos
    for (let i = 0; i < 9; i++) g.add(at(rot(caja(.56, .1, 3.3, i % 2 ? B : RJ), .3, 0, 0), -2.24 + i * .56, y0 + 3.0, -.05));
    for (let i = 0; i < 9; i++) g.add(at(rot(cil(.2, .2, .05, i % 2 ? B : RJ, 8, null), PI / 2, 0, 0), -2.24 + i * .56, y0 + 2.5, 1.56));
    // letrero «Tacos» con dos chiles
    g.add(at(K.box(3.3, 1.05, .22, RJ, { r: .3 }), 0, y0 + 3.85, -1.45), at(dosTextos('Tacos', 2.9, .8, '#ffd43b', RJ, .22, { borde: B, k: .78 }), 0, y0 + 3.85, -1.45));
    for (const s of [1, -1]) g.add(at(rot(elip(.13, .42, .13, '#e8332b', null, 0), 0, 0, s * .5), s * 1.95, y0 + 3.9, -1.45), at(cono(.07, .16, '#2fbf6b', 5), s * 2.12, y0 + 4.3, -1.45));
    // papel picado
    g.add(barra([-2.4, y0 + 2.7, 1.25], [2.4, y0 + 2.7, 1.25], .015, '#ffffff')); for (let i = 0; i < 9; i++) g.add(at(caja(.34, .4, .012, SOL[i % 6]), -2.0 + i * .5, y0 + 2.48, 1.26));
    // en el mostrador: tortillas, comal, tacos servidos, salsas y limones
    for (let i = 0; i < 6; i++) g.add(at(cil(.26, .26, .025, TOR, 10), -1.55, y0 + 1.16 + i * .03, .55));
    g.add(at(cil(.45, .45, .05, NEG, 10), -.55, y0 + 1.17, .45), at(cil(.23, .23, .02, TOR, 10), -.65, y0 + 1.21, .4), at(cil(.23, .23, .02, TOR, 10), -.4, y0 + 1.22, .55));
    const taco = () => G(at(rot(M(geo('taco', () => dosCaras(new T.CylinderGeometry(.14, .14, .36, 8, 1, true, PI, PI))), TOR), 0, 0, PI / 2), 0, .14, 0), at(elip(.09, .07, .16, '#b5502a', null, 0).rotateY(PI / 2), 0, .12, 0), at(bola(.04, '#2fbf6b', null, 0), .05, .19, .03), at(bola(.035, '#ffffff', null, 0), -.06, .19, -.02));
    g.add(at(cil(.32, .32, .03, B, 10), .72, y0 + 1.16, .5)); for (let i = 0; i < 2; i++) g.add(at(taco(), .72, y0 + 1.16, .38 + i * .24));
    [['#d62828', -.35], ['#2fbf6b', -.05], ['#ff8a3c', .25]].forEach(([c, x]) => g.add(at(cil(.14, .1, .1, B, 8), x, y0 + 1.19, 1.0), at(cil(.12, .12, .02, c, 8), x, y0 + 1.24, 1.0)));
    for (const [c, x] of [['#d62828', -2.15], ['#2fbf6b', -1.95]]) g.add(at(cil(.07, .08, .3, c, 6), x, y0 + 1.29, .95), at(cono(.03, .12, c, 5), x, y0 + 1.5, .95));
    g.add(at(cil(.16, .12, .1, '#e9dcc0', 8), .75, y0 + 1.19, 1.0)); for (let i = 0; i < 4; i++) g.add(at(bola(.065, '#8fd14f', null, 0), .75 + cos(i * 1.6) * .07, y0 + 1.27, 1.0 + sin(i * 1.6) * .07));
    // la plancha encendida detrás del trompo
    g.add(at(caja(.62, 1.15, .1, '#ff7a3c', LUZ), 1.75, y0 + 1.78, .02), at(caja(.72, .1, .2, NEG), 1.75, y0 + 2.4, .02), at(caja(.72, 1.2, .06, NEG), 1.75, y0 + 1.78, -.05), at(cil(.3, .3, .05, NEG, 10), 1.75, y0 + 1.17, .45));
    // el taquero y dos clientes; mesas altas a los lados
    const tq = persona({ ropa: B, pant: '#27323f', gorro: '#ffffff', largo: false }); tq.p.brazos.forEach(a => { a.rotation.x = -.7; }); g.add(at(tq, -.6, y0, -.42));
    const c1 = persona({ ropa: '#3b9cf2', largo: false }); c1.rotation.y = PI; g.add(at(c1, -1.3, y0, 1.75));
    const mesa = (x, z) => { g.add(at(cil(.07, .09, 1.05, NEG, 6), x, .52, z), at(cil(.3, .34, .05, NEG, 8), x, .03, z), at(cil(.5, .5, .06, B, 12), x, 1.08, z), at(cil(.22, .22, .02, B, 10), x - .1, 1.12, z), at(taco(), x - .1, 1.13, z), at(cil(.08, .08, .24, '#e8332b', 8), x + .22, 1.23, z + .1)); for (const s of [1, -1]) g.add(at(cil(.04, .04, .66, NEG, 5), x + s * .75, .33, z + .2), at(cil(.22, .22, .08, RJ, 8), x + s * .75, .7, z + .2)); };
    mesa(4.0, 1.3); mesa(-4.1, 1.5);
    const c2 = persona({ ropa: '#ffd23e', largo: true }); c2.p.brazos[0].rotation.x = -1.5; c2.p.brazos[0].add(at(rot(taco(), 0, PI / 2, 0), 0, -.55, .05)); c2.rotation.y = -PI / 2; g.add(at(c2, 4.95, 0, 1.1));
    pon(g, TX, TZ, 4.8, { ry: TR });
    // el trompo que gira: carne en capas, vetas doradas y la piña arriba
    const tr = new T.Group(), rs = [.22, .26, .29, .31, .33, .34, .32];
    tr.add(at(cil(.03, .03, 1.6, '#c9cfd6', 5), 0, .8, 0));
    for (let k = 0; k < 6; k++) tr.add(at(cil(rs[k + 1], rs[k], .18, k % 2 ? '#c8642e' : '#a9431d', 10), 0, .14 + .18 * k + .09, 0));
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; tr.add(at(rot(caja(.07, .62, .05, '#e8913f'), 0, PI / 2 - a, 0), cos(a) * .3, .78, sin(a) * .3)); }
    tr.add(at(elip(.16, .2, .16, '#ffc93d', null, 0), 0, 1.38, 0), at(cono(.11, .28, C.leaf, 5), 0, 1.68, 0), at(bola(.12, '#fffaf0', null, 0), 0, .09, 0));
    tr.scale.setScalar(.82); const tro = funde(G(tr)), [tx, tz] = aMundo(TX, TZ, TR, 1.75, .45), ty = alto(TX, TZ) + y0 + 1.19; vivo.add(tro);
    vida.push(t => { tro.position.set(tx, ty, tz); tro.rotation.y = t * 1.1; });
  }

  /* ---------- tinto de verano junto a la palapa ---------- */
  {
    const x = 16.4, z = 58.2, g = new T.Group(), NEG = '#3d4658';
    g.add(at(cil(.07, .09, 1.05, NEG, 6), 0, .52, 0), at(cil(.36, .4, .06, NEG, 8), 0, .03, 0), at(cil(.62, .62, .07, '#fffaf0', 12), 0, 1.08, 0));
    g.add(at(jarraTinto(), -.15, 1.115, -.12), at(copaTinto(1.25), .3, 1.115, .22), at(copaTinto(1.25), -.32, 1.115, .3), at(cil(.17, .12, .09, '#e9dcc0', 8), .3, 1.16, -.3));
    for (let i = 0; i < 3; i++) g.add(at(bola(.08, NARANJA, null, 0), .3 + cos(i * 2.1) * .06, 1.24, -.3 + sin(i * 2.1) * .06));
    // la pizarra
    const pz = G(at(K.box(2.7, 1.0, .1, C.madera, { r: .3 }), 0, 1.55, 0), at(dosTextos('Tinto de verano', 2.45, .78, '#7a1631', '#ffffff', .1), 0, 1.55, 0), at(cil(.06, .07, 2.05, C.madera2, 5), -1.2, 1.02, -.07), at(cil(.06, .07, 2.05, C.madera2, 5), 1.2, 1.02, -.07), at(copaTinto(1.6), .95, 2.05, 0), at(copaTinto(1.6), -.95, 2.05, 0));
    g.add(at(pz, 2.0, 0, .35).rotateY(-.3));
    // dos que brindan
    for (const s of [1, -1]) {
      const p = persona(s > 0 ? { ropa: '#3dc1c9', pant: '#e9dcc0', largo: false } : { ropa: '#ff8fb1', pant: '#3b5b8c', largo: true }); p.p.brazos[s > 0 ? 1 : 0].rotation.x = -1.55; p.p.brazos[s > 0 ? 1 : 0].add(at(copaTinto(1.1), 0, -.55, -.15).rotateX(PI / 2));
      p.rotation.y = s > 0 ? -PI / 2 : PI / 2; g.add(at(p, s * .95, 0, -.05));
    }
    pon(g, x, z, 1.7, { ry: .2 });
  }

  /* ---------- el carrito de Cola junto a la cancha ---------- */
  {
    const g = new T.Group(), R = '#e8332b', B = '#ffffff', lata = () => G(at(cil(.09, .09, .26, R, 8), 0, .13, 0), at(cil(.085, .085, .02, '#d9dde2', 8), 0, .27, 0), at(caja(.12, .05, .01, B), 0, .14, .09));
    g.add(at(K.box(1.7, .95, 1.0, R, { r: .25 }), 0, .8, 0), at(caja(1.72, .12, 1.02, B), 0, .42, 0), at(dosTextos('Cola', 1.25, .5, R, B, 1.0, { k: .8 }), 0, .86, 0));
    for (const s of [1, -1]) g.add(at(rot(cil(.3, .3, .12, '#3d4658', 10), 0, 0, PI / 2), s * .92, .3, -.1), at(rot(cil(.12, .12, .14, '#d9dde2', 8), 0, 0, PI / 2), s * .93, .3, -.1));
    g.add(at(K.box(1.5, .12, .8, '#e8f7ff', { r: .4 }), 0, 1.29, 0), at(rot(K.box(1.7, .1, 1.0, R, { r: .3 }), -1.15, 0, 0), 0, 1.72, -.72), barra([-.85, 1.1, .3], [-1.35, 1.3, .3], .03, '#d9dde2'), barra([-.85, 1.1, -.3], [-1.35, 1.3, -.3], .03, '#d9dde2'), barra([-1.35, 1.3, -.32], [-1.35, 1.3, .32], .04, '#3d4658'));
    for (let i = 0; i < 6; i++) g.add(at(rot(lata(), rr(-.25, .25), 0, rr(-.25, .25)), -.5 + (i % 3) * .5, 1.22, -.2 + Math.floor(i / 3) * .4));
    const so = sombrilla(R); so.scale.setScalar(.85); g.add(at(so, .45, 0, -.3));
    g.add(at(P.caja(.6), 1.5, 0, .25)); [[0, 0], [.2, 0], [-.2, 0], [.1, .27], [-.1, .27], [0, .54]].forEach(([dx, dy]) => g.add(at(lata(), 1.5 + dx, .6 + dy, .25)));
    const p = persona({ ropa: '#fffaf0', pant: '#3b5b8c', largo: false, gorro: '#19b8a6' }); p.p.brazos[0].rotation.x = -2.5; p.p.brazos[0].add(at(lata(), 0, -.52, .08).rotateX(PI)); p.rotation.y = -.5; g.add(at(p, 1.1, 0, 1.6));
    pon(g, -17.4, 57.9, 1.9, { ry: .3 });
  }

  /* ---------- viajes: poste de flechas, bienvenida, turistas con maletas y carrito de maletas ---------- */
  {
    const x = -8.4, z = 68.6, g = G(at(cil(.13, .16, 4.5, C.madera2, 6), 0, 2.25, 0), at(bola(.22, '#ffc93d', null, 0), 0, 4.56, 0), at(cil(.38, .44, .22, '#cfc6bd', 8), 0, .11, 0));
    [['Aeropuerto ✈', -35, 95, '#3b9cf2'], ['El Arco', -79, 83.4, '#ff7a59'], ['Isla de la Odisea', 75, 46, '#19b8a6'], ['El Valle ▲', -26, 36, '#2fbf6b']].forEach(([txt, tx, tz, c], i) => {
      const w = 2.9, h = .56, sh = new T.Shape(); sh.moveTo(0, -h / 2); sh.lineTo(w - .42, -h / 2); sh.lineTo(w, 0); sh.lineTo(w - .42, h / 2); sh.lineTo(0, h / 2); sh.closePath();
      const eg = new T.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 1 }); eg.translate(0, 0, -.05);
      const fl = G(M(eg, c), at(dosTextos(txt, w - .62, h - .1, c, '#ffffff', .16), (w - .42) / 2 + .02, 0, 0));
      fl.position.set(0, 4.15 - i * .62, 0); fl.rotation.y = Math.atan2(-(tz - z), tx - x); g.add(fl);
    });
    pon(g, x, z, 1.7);
    // maletas sueltas junto al poste
    pon(G(at(K.box(.5, .66, .28, '#a66bf0', { r: .3 }), 0, .4, 0), at(rot(toro(.1, .025, '#3d4658', PI), 0, 0, 0), 0, .73, 0), at(K.box(.42, .52, .26, '#ffc93d', { r: .3 }), .55, .33, .12)), x + .9, z - 1.0, .6, { ry: .4 });
  }
  {
    const x = -38.6, z = 53.6, ry = -.2, g = new T.Group();
    for (const s of [1, -1]) { for (let k = 0; k < 6; k++) g.add(at(cil(.2 - k * .008, .24 - k * .008, .62, k % 2 ? C.trunk : C.trunk2, 7), s * 3.35, .31 + k * .6, 0)); g.add(at(arbusto(.55, C.leaf), s * 3.35, 3.5, 0)); }
    g.add(at(K.box(7.1, 1.65, .3, '#ffffff', { r: .35 }), 0, 2.55, 0), at(dosTextos('Bienvenidos a la Playa', 6.6, 1.25, '#3b9cf2', '#ffffff', .3, { borde: '#1f5fa8' }), 0, 2.55, 0));
    g.add(at(bola(.5, '#ffc93d'), 0, 3.95, 0)); for (let i = 0; i < 9; i++) { const a = i / 8 * PI; g.add(at(rot(cono(.11, .36, '#ffb020', 4), 0, 0, a - PI / 2), cos(a) * .78, 3.95 + sin(a) * .78, 0)); }
    for (const s of [1, -1]) for (const f of [1, -1]) g.add(at(M(ctx.estrellaGeo(.26, .08), '#ff8a3c'), s * 3.0, 1.95, f * .18));
    pon(g, x, z, 3.6, { ry });
  }
  {
    // carrito de maletas a un lado del camino del aeropuerto, con una turista que mira el mapa
    const g = new T.Group(), MET = '#c9cfd6';
    g.add(at(caja(1.5, .08, .9, MET), 0, .3, 0), at(cil(.035, .035, 1.15, MET, 5), -.72, .88, -.38), at(cil(.035, .035, 1.15, MET, 5), -.72, .88, .38), at(rot(cil(.045, .045, .9, '#3d4658', 5), PI / 2, 0, 0), -.72, 1.45, 0));
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(at(rot(cil(.12, .12, .06, '#3d4658', 8), PI / 2, 0, 0), sx * .6, .13, sz * .4));
    g.add(at(K.box(1.15, .42, .74, '#f0564f', { r: .3 }), .05, .55, 0), at(rot(K.box(.9, .38, .6, '#3b9cf2', { r: .3 }), 0, .2, 0), 0, .95, 0), at(K.box(.62, .52, .34, '#ffd43b', { r: .3 }), -.1, 1.4, 0), at(toro(.1, .025, '#3d4658', PI), -.1, 1.68, 0));
    const p = persona({ ropa: '#19b8a6', pant: '#e9dcc0', largo: true, gorro: '#fffaf0' }); p.p.brazos.forEach(a => { a.rotation.x = -1.15; }); p.p.add(at(rot(caja(.7, .5, .02, '#fffaf0'), -.5, 0, 0), 0, 1.12, .56), at(rot(caja(.3, .3, .025, '#7fd9f2'), -.5, 0, 0), -.1, 1.14, .575));
    g.add(at(p, 1.3, 0, .9).rotateY(-2.2));
    pon(g, -13.4, 77.6, 1.6, { ry: .6 });
  }
  // turistas que van y vienen del aeropuerto, al lado del camino (no encima), jalando su maleta
  {
    const pts = aparta([[-10.4, 67.2], [-11.8, 70.6], [-15.6, 74.7], [-20.5, 78.7], [-25.8, 81.3]], 2.6).filter(q => q[1] < 81.6); reserva(pts, .8);
    const MAL = ['#a66bf0', '#ffc93d', '#f0564f'];
    ctx.gente(pts, { n: 2, vel: .9, pausa: 2, hacer: i => {
      const p = ctx.peaton({ ropa: ['#ff8a3c', '#fffaf0'][i], pant: ['#3b5b8c', '#e9dcc0'][i], gorro: i ? '#ffd23e' : null, largo: !!i }), c = MAL[i];
      p.add(funde(G(at(rot(K.box(.42, .6, .24, c, { r: .3 }), .5, 0, 0), .42, .38, -.78), barra([.42, .62, -.64], [.4, .82, -.22], .025, '#3d4658'), at(rot(cil(.06, .06, .3, '#3d4658', 6), 0, 0, PI / 2), .42, .06, -.93))));
      const ps = p.paso; p.paso = (f, k) => { ps(f, k); p.brazos[0].rotation.x = .45; }; return p;
    } });
  }

  /* ---------- vida en la arena y en el agua ---------- */
  {
    // por la orilla
    const orilla = [[.8, 68.7], [6, 68.6], [11, 68.7], [16.2, 68.6]]; reserva(orilla, .7); ctx.gente(orilla, { n: 2, vel: .8, pausa: 3 });
    // vendedor de cocos con su hielera entre las sombrillas
    const ven = aparta([[-8.4, 60.4], [-4.6, 60.3], [-1.2, 60.1], [3.4, 60.4]], 2.6); reserva(ven, .7);
    ctx.gente(ven, { n: 1, vel: .6, pausa: 4, hacer: () => {
      const p = ctx.peaton({ ropa: '#fffaf0', pant: '#6b4a32', gorro: '#e8c36a', largo: false });
      p.add(funde(G(at(K.box(.34, .4, .56, '#3b9cf2', { r: .3 }), .64, .74, 0), at(K.box(.36, .08, .58, '#ffffff', { r: .3 }), .64, .97, 0), barra([.3, 1.36, .12], [.62, 1.0, 0], .02, '#3d4658'), at(bola(.14, C.nut, null, 0), .62, 1.08, .1))));
      const ps = p.paso; p.paso = (f, k) => { ps(f, k); p.brazos[0].rotation.x = -.15; }; return p;
    } });
    // un niño que hace su castillo (sentado; la mano da palmaditas)
    const kx = -17.0, kz = 52.5, s = .78, kid = ctx.peaton({ s, ropa: '#ffd23e', pant: '#3dc1c9', largo: false }); vivo.add(kid);
    kid.piernas.forEach(l => { l.rotation.x = -PI / 2; }); kid.rotation.y = Math.atan2(-18.2 - kx, 50.6 - kz); kid.position.set(kx, alto(kx, kz) - .43 * s, kz); ocupa(kx, kz, .7);
    vida.push(t => { kid.brazos[0].rotation.x = -1.0 + .35 * sin(t * 5.5); kid.brazos[1].rotation.x = -.6 - .25 * sin(t * 2.7); kid.cuerpo.rotation.x = .12 + .05 * sin(t * 5.5); });
    pon(cubeta('#3b9cf2'), kx + .9, kz + .3, 0, { ry: 1.2 });
    // bañistas con flotador (los dos en una sola pieza)
    const nad = (piel, pelo, aro, ry) => { const g = G(at(bola(.3, piel), 0, .34, 0), at(elip(.31, .2, .32, pelo), 0, .44, -.03), at(elip(.44, .2, .3, piel), 0, -.02, 0), at(rot(toro(.52, .17, aro), PI / 2, 0, 0), 0, -.04, 0), at(bola(.045, '#2a2228', null, 0), .1, .36, .27), at(bola(.045, '#2a2228', null, 0), -.1, .36, .27), at(rot(elip(.09, .08, .28, piel), 0, .4, 0), .46, .1, .16), at(rot(elip(.09, .08, .28, piel), 0, -.4, 0), -.46, .1, .16)); g.rotation.y = ry; return g; };
    const bx = 1.4, bz = 75.6, ban = funde(G(at(nad('#f2c9a0', '#7a4a22', '#ff8fb1', .4), 1.3, 0, -1.5), at(nad('#c98d62', '#15151a', '#ffd43b', 2.6), -1.6, 0, 1.6))); vivo.add(ban);
    vida.push(t => { ban.position.set(bx, -.12 + .07 * sin(t * 1.5), bz); ban.rotation.set(.03 * sin(t * 1.1), .12 * sin(t * .25), .03 * sin(t * 1.3)); });
    // dos que toman el sol en las tumbonas de la izquierda
    [[-2.75, 57.1, '#ff8a3c'], [-6.55, 46.7, '#2f7fd6']].forEach(([x, z, c], i) => { const p = persona({ ropa: c, pant: '#27323f', largo: !!i }, 'acostado', .42); pon(p, x, z + .3, 0, { ry: 0 }); });
    // un cangrejo más, que corre de lado en la orilla de la bahía
    const cg = funde(cangrejo('#ff8a3c', .8, 0)), cx = -55.0, cz = 71.6; vivo.add(cg);
    vida.push(t => { const u = sin(t * .6 + 1) * 1.8; cg.position.set(cx + u, Math.max(alto(cx + u, cz), 0) + .02 + .03 * Math.abs(sin(t * 9)), cz); cg.rotation.y = 1.2 + .2 * sin(t * .4); });
  }

  /* ---------- lugares nuevos para «Explorar la isla» ---------- */
  ctx.lugar('subenivel', { x: SUBE.x, z: SUBE.z, d: 21, az: SUBE.ry, el: .26, dy: 2.4, n: 'Sube de Nivel', zona: 'La Playa' });
  ctx.lugar('gimnasio', { x: GX, z: GZ, d: 17, az: GR + .3, el: .42, n: 'El gimnasio de la playa', zona: 'La Playa' });
  ctx.lugar('taqueria', { x: TX, z: TZ, d: 15, az: TR, el: .3, dy: 1.2, n: 'La taquería', zona: 'La Playa' });
  ctx.lugar('tinto', { x: 16.4, z: 58.2, d: 9, az: .25, el: .3, dy: .9, n: 'Tinto de verano', zona: 'La Playa' });
  ctx.lugar('cola', { x: -17.4, z: 57.9, d: 9, az: .3, el: .3, dy: .9, n: 'El carrito de Cola', zona: 'La Playa' });
  ctx.lugar('bienvenidos', { x: -38.6, z: 53.6, d: 20, az: -.2, el: .3, dy: 2, n: 'Bienvenidos a la Playa', zona: 'La Playa' });

  /* ====================== palmas, árboles, rocas, cercas y cosas sueltas ====================== */
  // paseo de palmas y faroles al norte del camino
  nB.filter(n => n.z < 46 && n.id % 2 === 1).forEach((n, i) => { const L = ladoTierra(n, 5.6); if (!libre(L.x, L.z, 1) || dCam(L.x, L.z) < 5) return; if (i % 2) pon(farol(), L.x, L.z, .5); else pon(palma(rr(6, 7.4), rr(.1, .3)), L.x, L.z, .7); });
  const palmar = (n, cj, o = {}) => ctx.siembra(n, cj, .9, (x, z) => dCam(x, z) > 5.4 ? sombras(palma()) : null, Object.assign({ y0: 1.05, y1: 5.5, pend: .16 }, o));
  palmar(8, [-30, 32, 44, 59]); palmar(9, [-67, -44, 45, 58]); palmar(4, [-90, -70, 46, 56]); palmar(3, [-88, -66, 60, 70]); palmar(4, [34, 46, 60, 71]); palmar(3, [36, 47, 30.5, 44], { bio: [0, 1] }); palmar(4, [-24, 34, 30.5, 34.5], { bio: [0, 1] }); palmar(4, [-94, -46, 32, 37.5], { bio: [0, 1] });
  // prado: árboles, arbustos y macizos de flores
  ctx.siembra(13, [-94, 46, 30.3, 36.6], 1.6, (x, z) => dCam(x, z) > 5.6 ? sombras(arbol(rr(.9, 1.25), pick([C.leaf, '#5fc65a', '#49a85f']), pick([C.leaf2, '#8fe070']))) : null, { bio: [1], pend: .3, y0: 1.4, y1: 5.8 });
  ctx.siembra(24, [-94, 46, 30.3, 37.6], .9, () => sombras(rnd() < .5 ? arbusto(rr(.6, 1.0), pick([C.leaf2, C.leaf, '#8fe070'])) : flores(pick(['#ff8fb1', '#ffd23e', '#ffffff', '#c9a6ff', '#ff7a59']))), { bio: [1], pend: .34, y0: 1.3, y1: 5.8 });
  // cercas con cuerda: entre el paseo y el prado, y dos tramos junto a la orilla
  { const tr = [13, 14, 15, 16].map(id => { const L = ladoTierra(nodo(id), 3.15); return [L.x, L.z]; }); let pts = [tr[0]]; for (let i = 1; i < tr.length; i++) pts = pts.concat(tramo(tr[i - 1], tr[i], 3).slice(1)); valla(pts); }
  for (const [a, b] of [[26, 27], [2, 3]]) { const tr = [a, b].map(id => { const L = ladoMar(nodo(id), 3.15); return [L.x, L.z]; }); valla(tramo(tr[0], tr[1], 3), '#fffaf0'); }
  // antorchas alrededor del club
  for (const [x, z] of [[-3.6, 59.2], [8.6, 59], [-16.4, 44.6], [-4.4, 44.2], [20.6, 58.6], [31.6, 49.2], [2.2, 44]]) if (libre(x, z, .4) && dCam(x, z) > 3.2) pon(antorcha(), x, z, .3);
  // franja junto al mar: toallas, castillos, pelotas, cubetas y tablas tiradas
  [[-9.6, 67.6], [-12.2, 68.2], [9.4, 66.9], [12.6, 66.7], [-25.4, 66.6], [25.2, 66.4], [33.2, 65.6], [-1.6, 67.2]].forEach(([x, z], i) => { if (libre(x, z, .9)) pon(toalla(SOL[i % 6]), x, z, 1, { ry: rr(-.5, .5) }); });
  [[-7.2, 68.4, .9], [14.5, 66.1, 1.1], [-22.2, 67.4, .8], [27.8, 65.9, .9], [6.4, 66.5, .7]].forEach(([x, z, s]) => { if (libre(x, z, .9)) pon(castillo(s), x, z, .9, { ry: rr(0, 6) }); });
  [[-14.2, 67.2], [10.8, 65.9], [0.4, 58.6], [-29.6, 63.4], [22.4, 66.9], [-44.2, 46.6], [-61.2, 47.8], [36.2, 63.4]].forEach(([x, z], i) => { if (libre(x, z, .5)) pon(pelota(SOL[(i * 5 + 1) % 6]), x, z, .5); });
  [[-10.8, 69.2, '#f0564f'], [16.6, 67.0, '#ffc93d'], [-20.2, 68.6, '#19b8a6'], [31.2, 67.2, '#3b9cf2']].forEach(([x, z, c]) => { if (libre(x, z, .4)) pon(cubeta(c), x, z, .4, { ry: rr(0, 6) }); });
  [[-27.2, 65.4, 1.2], [18.2, 66.6, 2.6], [-52.6, 64.4, .4], [-63, 58, 2], [40.6, 63.2, .8]].forEach(([x, z, ry], i) => { if (libre(x, z, 1)) pon(G(rot(tabla(SOL[(i + 2) % 6], '#ffffff'), -PI / 2 + .06, 0, 0)), x, z, 1, { ry, y: alto(x, z) + .12 }); });
  // rocas de playa, troncos que trajo el mar y cocos caídos
  for (let i = 0, k = 0; i < 900 && k < 28; i++) { const x = rr(-92, 47), z = rr(38, 77), y = alto(x, z); if (y < .25 || y > 2.2 || !libre(x, z, 1.2) || dCam(x, z) < 3.6) continue; const s = rr(.45, 1.15); roca(x, z, s * rr(1, 1.4), s * rr(.6, .9), s, { pal: rnd() < .6 ? 'arena' : 'gris' }); k++; }
  for (let i = 0, k = 0; i < 600 && k < 13; i++) { const x = rr(-88, 46), z = rr(60, 76), y = alto(x, z); if (y < .2 || y > .95 || !libre(x, z, 1.2) || dCam(x, z) < 3.4) continue; const L = rr(1.4, 2.6); pon(G(at(rot(cil(.16, .2, f1(L), '#c9b79c', 5), PI / 2, 0, 0), 0, .16, 0), at(rot(cil(.07, .09, .6, '#c9b79c', 4), 1.0, 0, .6), .12, .32, L * .2)), x, z, 1.1, { ry: rr(0, 6.28) }); k++; }
  for (let i = 0, k = 0; i < 300 && k < 16; i++) { const x = rr(-88, 46), z = rr(40, 70); if (alto(x, z) < 1 || alto(x, z) > 2.5 || !libre(x, z, .4)) continue; pon(bola(.24, C.nut, null, 0), x, z, 0, { y: alto(x, z) + .2 }); k++; }

  /* ====================== conchas, estrellas de mar y pasto de duna ====================== */
  {
    // piezas quietas y chicas: se funden con las demás de su cuadro, así no cuestan dibujos aparte
    const concha = new T.SphereGeometry(.15, 6, 2, 0, PI * 2, 0, PI / 2); concha.scale(1, .75, 1.3);
    const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 + PI / 2, q = i % 2 ? .13 : .3; sh[i ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q); } sh.closePath();
    const estrella = new T.ShapeGeometry(sh, 1).rotateX(-PI / 2).translate(0, .04, 0);
    const mata = junta([[new T.ConeGeometry(.06, .6, 3, 1, true).translate(0, .3, 0), mat4(0, 0, 0, 0, 0, .28)], [new T.ConeGeometry(.06, .7, 3, 1, true).translate(0, .35, 0), mat4(.05, 0, .05, .2, 1, -.1)], [new T.ConeGeometry(.06, .5, 3, 1, true).translate(0, .25, 0), mat4(-.05, 0, 0, -.25, 2, -.3)]]);
    const riega = (n, cj, g, cs, es, o) => ctx.siembra(n, cj, 0, () => { const m = M(g, pick(cs)), s = rr(es[0], es[1]); m.castShadow = false; m.scale.set(s, s * rr(.85, 1.15), s); m.rotation.y = rr(0, 6.28); return m; }, o);
    const todo = [-92, 47.5, 37, 78];
    riega(280, todo, concha, ['#ffd9e2', '#fffaf0', '#ffc9a8', '#f7b6c6', '#e9dcc0'], [.6, 1.4], { bio: [0], y0: .35, y1: 2.2, pend: .2 });
    riega(70, todo, estrella, ['#ff8a3c', '#f0564f', '#ff8fb1', '#ffc93d'], [.8, 1.5], { bio: [0], y0: .2, y1: 1.15, pend: .2 });
    riega(340, [-94, 47.5, 35.5, 76], mata, ['#c6d67a', '#a9cf6e', '#d9d48a', '#8fcf6a'], [.8, 1.4], { bio: [0], y0: 1.0, y1: 3, pend: .3, si: (x, z) => z < 40.5 + 2.5 * noise(x * .2, 0, 3) || noise(x * .13, 7, z * .13) > .32 });
  }


  /* ====================== vida en el mar y en el cielo ====================== */
  function velero(c, cv) {
    const g = G(at(casco(1.05, .8, 3.1, c), 0, .7, 0), at(elip(1.07, .08, 3.12, mix(c, '#000000', .15)), 0, .7, 0), at(elip(.92, .12, 2.8, '#fff7ea'), 0, .72, 0), at(caja(.95, .5, 1.3, '#fffaf0'), 0, 1.05, -.5), at(cil(.07, .09, 6.0, '#fffaf0', 5), 0, 3.7, .4));
    g.add(at(M(geo('vela1', () => triGeo([0, 0, 0], [0, 5.2, 0], [0, .1, -2.7])), '#ffffff'), 0, 1.3, .3).rotateY(.22), at(M(geo('vela2', () => triGeo([0, 0, 0], [0, 4.4, -.1], [0, 0, 2.5])), cv), 0, 1.2, .55).rotateY(.22), at(banderin(cv), 0, 6.3, .4).rotateY(PI / 2), at(caja(.05, .05, 2.8, '#fffaf0'), 0, 1.3, -1.0).rotateY(.22));
    return funde(g);
  }
  // rutas: elipses [cx, cz, rx, rz, segundos por vuelta, fase]. Los tres veleros del sur y del arco se quitaron en la etapa 3:
  // la península del aeropuerto les quedó encima y esa bahía ahora es del yate (el mar lo decora zona-horizonte.js)
  [['#19b8a6', '#f06595', 68, 88, 13, 8, 80, 3]].forEach(([c, cv, cx, cz, rx, rz, T0, f], i) => {
    const b = velero(c, cv); vivo.add(b);
    vida.push(t => { const a = f + t / T0 * PI * 2; b.position.set(cx + cos(a) * rx, .02 + .08 * sin(t * 1.2 + i), cz + sin(a) * rz); b.rotation.set(.03 * sin(t * 1.1 + i), Math.atan2(-sin(a) * rx, cos(a) * rz), .07 + .04 * sin(t * .8 + i * 2)); });
  });
  {
    // lancha que jala una banana con tres cangrejos
    const g = new T.Group(), W = '#fffaf0';
    g.add(at(casco(.95, .62, 2.3, W), 0, .6, 0), at(elip(.97, .09, 2.32, '#f0564f'), 0, .6, 0), at(elip(.8, .1, 2.0, W), 0, .64, -.1), at(rot(caja(1.1, .5, .08, '#3d4658'), -.5, 0, 0), 0, .98, .5), at(caja(.5, .6, .4, '#3d4658'), 0, .68, -2.1), at(rot(elip(.3, .1, 1.5, '#ffffff', null, 0), 0, .3, 0), .8, .0, -3.0), at(rot(elip(.3, .1, 1.5, '#ffffff', null, 0), 0, -.3, 0), -.8, .0, -3.0));
    g.add(barra([0, .6, -2.2], [0, .45, -6.2], .03, W), at(elip(.5, .46, 2.3, '#ffd43b', null, 2), 0, .3, -8.4), at(rot(elip(.4, .38, .9, '#ffd43b'), -.35, 0, 0), 0, .5, -6.5), at(rot(elip(.4, .38, .9, '#ffd43b'), .35, 0, 0), 0, .5, -10.3), at(elip(.26, .22, 1.9, '#ff8a3c', null, 0), .6, .12, -8.4), at(elip(.26, .22, 1.9, '#ff8a3c', null, 0), -.6, .12, -8.4));
    [['#f0564f', -7.5], ['#3b9cf2', -8.5], ['#a66bf0', -9.5]].forEach(([c, z]) => g.add(at(cangrejo(c, .95, 1), 0, .62, z)));
    const m = funde(g), cx = 40, cz = 101, R = 9; vivo.add(m);
    vida.push(t => { const a = t * .22; m.position.set(cx + cos(a) * R, .02 + .06 * sin(t * 5), cz + sin(a) * R * .8); m.rotation.set(-.06 + .02 * sin(t * 5), Math.atan2(-sin(a) * R, cos(a) * R * .8), -.12); });
  }
  {
    // balsa, flamenco inflable y boyas
    const b = new T.Group(); for (let i = 0; i < 6; i++) b.add(at(caja(3.2, .14, .5, i % 2 ? '#dba96c' : '#cf9a5c'), 0, .5, -1.3 + i * .53)); for (const sx of [1, -1]) b.add(at(rot(cil(.4, .4, 3.0, '#3b9cf2', 8), PI / 2, 0, 0), sx * 1.2, .2, 0)); b.add(at(cil(.05, .05, 1.8, '#fffaf0', 4), 1.3, 1.4, 1.2), at(banderin('#f0564f'), 1.3, 1.6, 1.2), at(pelota('#f06595', .32), -.6, .57, .3), at(caja(.5, .06, 1.0, '#fffaf0'), -1.0, .3, 1.9), at(cangrejo('#ff8a3c', 1.0, 0), .6, .56, -.6));
    b.position.set(4.2, -.1, 80.4); b.rotation.set(.02, .3, -.02); fijo(b);
    const f = new T.Group(), R = '#ff8fb1'; f.add(at(rot(toro(.95, .36, R), PI / 2, 0, 0), 0, .25, 0), at(rot(cil(.2, .26, 1.1, R, 7), .25, 0, 0), 0, .9, .85), at(rot(cil(.17, .2, .9, R, 7), -.5, 0, 0), 0, 1.75, .78), at(bola(.3, R), 0, 2.15, .52), at(rot(cono(.14, .5, '#2a2a30', 5), PI / 2 + .5, 0, 0), 0, 2.0, .88), at(bola(.05, '#2a2a30', null, 0), .2, 2.25, .68), at(bola(.05, '#2a2a30', null, 0), -.2, 2.25, .68), at(elip(.2, .4, .6, '#ffb3c9', null, 0), .95, .55, -.1), at(elip(.2, .4, .6, '#ffb3c9', null, 0), -.95, .55, -.1), at(rot(cono(.3, .6, R, 5), -1.0, 0, 0), 0, .5, -1.1));
    const fl = funde(f); vivo.add(fl); vida.push(t => { const a = t * .12; fl.position.set(6.4 + cos(a) * 1.6, -.02 + .05 * sin(t * 1.4), 75.6 + sin(a) * 1.2); fl.rotation.set(.04 * sin(t), a * 1.5, .04 * sin(t * 1.3)); });
    [[-68.5, 79.5, '#f0564f'], [32.5, 75.4, '#19b8a6'], [-88.5, 72.8, '#f0564f'], [9, 91, '#ffc93d']].forEach(([x, z, c], i) => {
      if (alto(x, z) > -.3) return;
      const m = G(at(cil(.5, .66, .55, c, 8), 0, .12, 0), at(cil(.52, .52, .14, '#fffaf0', 8), 0, .42, 0), at(cono(.44, 1.0, c, 7), 0, .98, 0), at(cil(.04, .04, .7, '#3d4658', 4), 0, 1.7, 0), at(bola(.15, '#ffe9a8', null, 0), 0, 2.1, 0));
      m.position.set(x, .02, z); m.rotation.set(.1 * sin(i * 2.3), 0, .1 * cos(i * 1.7)); fijo(m);
    });
  }
  {
    // delfines que saltan y una ballena que resopla
    const delfin = () => { const a = '#5d8fc4'; return funde(G(at(elip(.36, .38, 1.2, a, null, 2), 0, 0, 0), at(elip(.3, .28, 1.0, '#dfeaf5'), 0, -.12, .05), at(rot(cono(.16, .6, a, 5), PI / 2, 0, 0), 0, -.02, 1.3), at(rot(cono(.16, .5, a, 4), -.5, 0, 0), 0, .45, -.1), at(elip(.5, .06, .22, a, null, 0), 0, 0, -1.25), at(rot(elip(.3, .05, .14, a, null, 0), 0, .5, -.5), .4, -.2, .4), at(rot(elip(.3, .05, .14, a, null, 0), 0, -.5, .5), -.4, -.2, .4), at(bola(.045, '#2a2a30', null, 0), .26, .08, .85), at(bola(.045, '#2a2a30', null, 0), -.26, .08, .85))); };
    [[9, 104, .5, 0], [12.5, 106.5, .9, 2.1]].forEach(([x, z, h, f]) => {
      const d = delfin(); d.rotation.order = 'YXZ'; d.scale.setScalar(1.25); vivo.add(d);
      vida.push(t => { const u = ((t + f) % 6.5) / 1.5; if (u > 1) { d.visible = false; return; } d.visible = true; const p = u * PI, R = 2.9; d.position.set(x - sin(h) * cos(p) * R, sin(p) * R - 1.1, z - cos(h) * cos(p) * R); d.rotation.y = h; d.rotation.x = p - PI / 2; });
    });
    const lomo = sinS(elip(3.4, 1.2, 1.7, '#4a6fa5', null, 2)), chorro = cono(.5, 2.2, '#ffffff', 7, { op: .8, noShadow: 1 }); chorro.rotation.x = PI; vivo.add(lomo, chorro);
    vida.push(t => { const u = (t % 16) / 16, s = sin(Math.min(1, u * 2.2) * PI), c = sin(ss(.1, .34, u) * PI); lomo.position.set(64, -1.25 + .95 * s, 109); chorro.visible = c > .02; chorro.position.set(62.4, .2 + 1.1 * c, 109); chorro.scale.set(.5 + c * .6, Math.max(.02, c), .5 + c * .6); });
  }
  {
    // gaviotas que planean en círculos y un cangrejo que corre de lado por la orilla
    const gaviota = () => funde(G(at(elip(.2, .18, .5, '#fffaf0'), 0, 0, 0), at(bola(.15, '#fffaf0', null, 0), 0, .08, .46), at(rot(cono(.05, .2, '#ffc93d', 4), PI / 2, 0, 0), 0, .06, .7), at(elip(.16, .03, .22, '#b9c2cc', null, 0), 0, .02, -.6), at(rot(caja(1.2, .05, .36, '#fffaf0'), 0, .25, .22), .66, .1, 0), at(rot(caja(1.2, .05, .36, '#fffaf0'), 0, -.25, -.22), -.66, .1, 0), at(rot(caja(.5, .05, .3, '#b9c2cc'), 0, .5, .1), 1.4, .2, -.16), at(rot(caja(.5, .05, .3, '#b9c2cc'), 0, -.5, -.1), -1.4, .2, -.16)));
    [[MX, 82, 9, 11, .5], [AX, 84, 13, 18, .4], [0, 58, 15, 13, -.35], [FX, FZ, 6.5, 17.5, .6]].forEach(([cx, cz, R, h, w], i) => {
      const g = gaviota(); g.scale.setScalar(1.3); g.rotation.order = 'YXZ'; vivo.add(g);
      vida.push(t => { const a = t * w + i * 1.7; g.position.set(cx + cos(a) * R, h + .8 * sin(t * .5 + i), cz + sin(a) * R); g.rotation.y = -a + (w > 0 ? 0 : PI); g.rotation.z = (w > 0 ? .32 : -.32) + .08 * sin(t * 1.7 + i); g.rotation.x = .06 * sin(t * 1.1 + i); });
    });
    const cg = funde(cangrejo('#f0564f', .9, 0)), cx = -9, cz = 68.9; vivo.add(cg); vida.push(t => { const u = sin(t * .5) * 3.2; cg.position.set(cx + u, alto(cx + u, cz) + .02 + .03 * Math.abs(sin(t * 9)), cz); cg.rotation.y = .2 * sin(t * .3); });
    pon(cangrejo('#ff8a3c', .9, 0), 35.5, 68.2, .5, { ry: .6 }); pon(cangrejo('#f0564f', .8, 1), -51, 60.4, .5, { ry: -.8 });
  }

  /* ====================== trampa: la ola gigante ====================== */
  {
    const sh = new T.Shape(); sh.moveTo(-3.0, 0); sh.bezierCurveTo(-1.6, .3, -.9, 2.9, .5, 3.2); sh.bezierCurveTo(1.4, 3.35, 2.0, 2.8, 2.05, 2.2); sh.bezierCurveTo(1.6, 2.6, 1.0, 2.5, .8, 1.7); sh.bezierCurveTo(.7, 1.0, 1.1, .4, 1.9, 0); sh.closePath();
    const gw = new T.ExtrudeGeometry(sh, { depth: 7.4, bevelEnabled: true, bevelThickness: .28, bevelSize: .22, bevelSegments: 1, curveSegments: 6 }); gw.translate(0, 0, -3.7); gw.rotateY(-PI / 2);
    const g = new T.Group(); g.add(M(gw, '#35a6ee'));
    for (let i = 0; i < 8; i++) g.add(at(elip(.62, .42, .55, '#ffffff'), -3.5 + i * 1.0, 3.05 - .12 * (i % 2), 1.55 + .12 * (i % 3)));
    for (let i = 0; i < 7; i++) g.add(at(elip(.5, .3, .5, '#ffffff', null, 0), -3.2 + i * 1.07, .16, 2.05 + .15 * (i % 2)));
    for (let i = 0; i < 5; i++) g.add(at(bola(.2, '#dff6fd', null, 0), -3 + i * 1.5, 3.7 + .3 * (i % 2), 1.2));
    // lomo de la ola: vetas claras y espuma en la base
    for (const [x, y, z, L] of [[-1.6, 1.62, -1.3, 1.5], [1.7, .66, -2.05, 1.2], [.9, 2.56, -.52, 1.3], [-2.3, .9, -1.8, .8], [2.6, 1.9, -1.05, .7]]) g.add(at(rot(elip(L, .2, .3, '#8fd6fb', null, 0), -.75, 0, 0), x, y + .14, z - .2));
    for (let i = 0; i < 6; i++) g.add(at(elip(.5, .22, .42, '#ffffff', null, 0), -3.2 + i * 1.28, .1, -2.95 + .12 * (i % 2)));
    const ola = funde(g); ola.visible = false; vivo.add(ola);
    let ahora = 0, st = null; const DUR = 2.6;
    const haciaMar = n => { let b = 0, hb = 1e9; for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2, h = alto(n.x + sin(a) * 9, n.z + cos(a) * 9); if (h < hb) { hb = h; b = a; } } return b; };
    vida.push(t => {
      ahora = t; if (!st) return; const u = (t - st.t0) / DUR; if (u >= 1) { ola.visible = false; st = null; return; }
      const e = u * u * (3 - 2 * u), d = 6.5 - 11 * e, x = st.n.x + sin(st.a) * d, z = st.n.z + cos(st.a) * d, sube = Math.min(1, sin(Math.min(1, u * 1.9) * PI / 2)) * (1 - ss(.7, 1, u));
      ola.visible = true; ola.position.set(x, Math.max(alto(x, z), -.1) - 3.3 * (1 - sube) - .15, z); ola.rotation.y = st.a + PI; ola.scale.set(1, .3 + .7 * sube, 1);
    });
    ctx.efecto('ola', n => { st = { n, a: haciaMar(n), t0: ahora }; return DUR; });
  }

  /* ====================== ronda 4: cactus de La Paz, el Hongo de Balandra, snorkel junto a El Arco, la Farmacia Simi y una placa ======================
     Todo lo nuevo va aquí, al final: lo que ya estaba repartido al azar se queda exactamente donde estaba. */
  // junta geometrías [geo, matriz, color] en una sola con color por vértice (si la geometría ya trae color, se multiplica)
  const juntaC = lista => {
    const pos = [], nor = [], col = [], idx = [], v = V(), nm = new T.Matrix3(), c = new T.Color(); let b = 0;
    for (const [g, mt, hex] of lista) {
      const p = g.attributes.position, n = g.attributes.normal, ca = g.attributes.color; c.set(hex || '#ffffff'); if (mt) nm.getNormalMatrix(mt);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); if (mt) v.applyMatrix4(mt); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); if (mt) v.applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        if (ca) col.push(c.r * ca.getX(i), c.g * ca.getY(i), c.b * ca.getZ(i)); else col.push(c.r, c.g, c.b);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(b + i);
      b += p.count;
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); o.setIndex(idx); return o;
  };
  // el mismo plástico de siempre, pero con el color en los vértices (se funde con lo demás de su cuadro)
  const MVC = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .58, envMapIntensity: .32, vertexColors: true });
  const pieza = lista => { const m = new T.Mesh(juntaC(lista), MVC); m.receiveShadow = true; return m; };
  const conColor = (g, hex) => { const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
  // varilla redonda entre dos puntos (brazos, tallos)
  const vara = (p, q, r, c, s = 8) => { const a = V(...p), b = V(...q), L = a.distanceTo(b), m = M(new T.CylinderGeometry(r, r, L, s), c); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()); return m; };
  // agua clarita: un disco transparente de orilla suave que deja ver lo que nada justo debajo (el mar del juego es opaco)
  const aguaClara = (x, z, R, c = '#d8fff6', a0 = .5) => {
    const pos = [0, 0, 0], col = [], cc = new T.Color(c), idx = [], N = 28; col.push(cc.r, cc.g, cc.b, a0);
    for (const [k, al] of [[.55, a0 * .85], [1, 0]]) for (let i = 0; i < N; i++) { const an = i / N * PI * 2, r = R * k * (1 + .08 * sin(an * 3 + x) + .05 * sin(an * 5 + z)); pos.push(cos(an) * r, 0, sin(an) * r); col.push(cc.r, cc.g, cc.b, al); }
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(0, 1 + j, 1 + i, 1 + i, 1 + j, 1 + N + i, 1 + j, 1 + N + j, 1 + N + i); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 4)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })); m.position.set(x, .045, z); m.renderOrder = 1; m.name = 'playa-agua'; m.userData.zona = 'playa'; raiz.add(m); return m;
  };

  /* ---------- cactus como los de La Paz (Baja California Sur): cardones, biznagas y pitayas en grupos ---------- */
  {
    // costillas: el radio sube y baja nr veces por vuelta, y el surco va más oscuro que el lomo
    const costillas = (g, nr, amp, cA, cB) => {
      const p = g.attributes.position, n = p.count, cl = new Float32Array(n * 3), a = new T.Color(cA), b = new T.Color(cB), c = new T.Color();
      for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i), k = cos(nr * Math.atan2(z, x)); p.setXYZ(i, x * (1 + amp * k), p.getY(i), z * (1 + amp * k)); c.copy(b).lerp(a, .5 + .5 * k); cl[i * 3] = c.r; cl[i * 3 + 1] = c.g; cl[i * 3 + 2] = c.b; }
      g.setAttribute('color', new T.BufferAttribute(cl, 3)); g.computeVertexNormals(); return g;
    };
    const CARD = ['#8cc874', '#4c8c55'], BIZ = ['#a6d47a', '#5f9c52'], PIT = ['#7fbf78', '#467f52'];
    // columna con costillas y su punta redonda (de 0 a h)
    const colGeo = (r, h, cs = CARD) => geo(['col', r, h, cs[0]].join(), () => juntaC([[costillas(new T.CylinderGeometry(r * .93, r, h, 32, 2, true).translate(0, h / 2, 0), 8, .1, ...cs)], [costillas(new T.SphereGeometry(r * .93, 32, 5, 0, PI * 2, 0, PI / 2).scale(1, .8, 1).translate(0, h, 0), 8, .1, ...cs)]]));
    // codo: un cuarto de dona que sale de lado y sube
    const codoGeo = (R, r, c) => geo(['codo', R, r, c].join(), () => conColor(new T.TorusGeometry(R, r, 10, 6, PI / 2).rotateZ(-PI / 2).translate(0, R, 0), c));
    const florG = new T.ConeGeometry(.09, .16, 5).translate(0, .08, 0);
    // cardón: tronco alto y brazos que suben; los que florean llevan flores blancas en las puntas
    function cardon(h, r, brazos, flor) {
      const L = [[colGeo(r, h)]], tip = (mt, y) => { if (!flor) return; for (let k = 0; k < 4; k++) { const a = k / 4 * PI * 2 + .4; L.push([esfG[0], mt.clone().multiply(mat4(cos(a) * r * .35, y + .06, sin(a) * r * .35, 0, 0, 0, .11)), k % 2 ? '#fff6dc' : '#ffffff']); } L.push([esfG[0], mt.clone().multiply(mat4(0, y + .12, 0, 0, 0, 0, .07)), '#ffd23e']); };
      tip(new T.Matrix4(), h + r * .8);
      for (const [a, fy, R, la, rb] of brazos) {
        const base = mat4(0, 0, 0, 0, a).multiply(mat4(r * .55, h * fy, 0)), arr = base.clone().multiply(mat4(R, R, 0));
        L.push([codoGeo(R, rb, '#6aaa63'), base], [colGeo(rb, la), arr]); if (flor) tip(arr, la + rb * .8);
      }
      return pieza(L);
    }
    // biznaga: barril redondo con costillas y su corona de flores
    function biznaga(r, cf) {
      const L = [[geo('biz' + r, () => { const g = new T.SphereGeometry(r, 32, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -r * .4) p.setY(i, -r * .4); g.translate(0, r * .4, 0).scale(1, 1.12, 1); return costillas(g, 8, .09, ...BIZ); })]];
      const top = r * 1.4 * 1.12 * .97;
      for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; L.push([florG, mat4(cos(a) * r * .3, top - .03, sin(a) * r * .3, sin(a) * .5, 0, -cos(a) * .5, r * 1.4 + .3), k % 2 ? cf : '#ffd23e']); }
      return pieza(L);
    }
    // pitaya (pitahaya agria): ramas delgadas que se abren desde el suelo, con sus frutas rojas y alguna flor
    function pitaya(n) {
      const L = [];
      for (let i = 0; i < n; i++) {
        const a = i / n * PI * 2 + rr(-.3, .3), tl = rr(.3, .75), len = f1(rr(1.1, 1.9)), rb = .16, mt = mat4(cos(a) * .15, 0, sin(a) * .15, 0, -a, -tl);
        L.push([colGeo(rb, len, PIT), mt]);
        if (i % 2 === 0) { const q = mt.clone().multiply(mat4(0, len + .1, 0)); L.push([esfG[1], q.clone().multiply(mat4(.12, 0, 0, 0, 0, 0, .14)), '#e0344d'], [esfG[0], q.clone().multiply(mat4(.12, .13, 0, 0, 0, 0, .05)), '#8fe070']); }
        else if (i % 3 === 1) L.push([florG, mt.clone().multiply(mat4(0, len + .05, 0, 0, 0, 0, 1.6)), '#ff8fb1']);
      }
      return pieza(L);
    }
    // ¿hay agua cerca? (los cactus van en lo seco, no en la arena junto al mar)
    const mojado = (x, z, R) => { for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; if (alto(x + cos(a) * R, z + sin(a) * R) < .45) return true; } return false; };
    const sitio = (cx, cz, R, r, tall) => {
      for (let k = 0; k < 50; k++) {
        const a = rr(0, 6.28), d = Math.sqrt(rnd()) * R, x = cx + cos(a) * d, z = cz + sin(a) * d, y = alto(x, z);
        if (y < 1.0 || ctx.ter.pend(x, z) > .45 || !libre(x, z, r) || dCam(x, z) < (tall ? 5.6 : 3.4) || dCas(x, z) < (tall ? 6.5 : 4.2) || mojado(x, z, 4.5)) continue;
        return [x, z, y];
      }
      return null;
    };
    const brazos = (n, h, r) => Array.from({ length: n }, (_, i) => [i / n * PI * 2 + rr(-.4, .4), rr(.32, .55), f1(rr(.38, .55)), f1(h * rr(.32, .5)), f1(r * rr(.62, .78))]);
    const HACER = {
      G: () => { const h = f1(rr(4.4, 5.6)), r = f1(rr(.44, .52)); return cardon(h, r, brazos(rnd() < .5 ? 3 : 4, h, r), rnd() < .5); },
      M: () => { const h = f1(rr(2.8, 3.7)), r = f1(rr(.36, .42)); return cardon(h, r, brazos(rnd() < .5 ? 1 : 2, h, r), rnd() < .35); },
      S: () => { const h = f1(rr(1.1, 1.9)); return cardon(h, f1(rr(.26, .32)), [], false); },
      B: () => biznaga(f1(rr(.32, .62)), pick(['#ff6b5e', '#ff9a3c', '#ff6fae'])),
      P: () => pitaya(5 + Math.floor(rnd() * 3))
    };
    const RADIO = { G: 1.3, M: 1.0, S: .6, B: .7, P: 1.2 };
    // primero los cactus (los grandes primero, que son los que más espacio piden) y luego unas piedras rojizas entre ellos
    const grupo = (cx, cz, R, lista, rocas = 2) => {
      for (const t of lista) { const s = sitio(cx, cz, R, RADIO[t], t === 'G' || t === 'M'); if (s) pon(HACER[t](), s[0], s[1], RADIO[t], { ry: rr(0, 6.28), y: s[2] - .06 }); }
      for (let i = 0; i < rocas; i++) { const s = sitio(cx, cz, R * .9, 1.4, false); if (!s) continue; const k = rr(.8, 1.4); roca(s[0], s[1], k * rr(1.1, 1.5), k * rr(.7, 1.0), k, { pal: rnd() < .6 ? 'roja' : 'arena', gr: k > 1.15 ? 1 : 0, y: s[2] - .1 }); }
    };
    // detrás de las cabañas (la parte seca, donde empieza el monte), junto a la taquería, la punta de El Arco, junto al barco y en la loma del faro
    grupo(-83.5, 37.8, 4.2, ['P', 'G', 'S', 'B', 'B'], 3);
    grupo(-71.5, 38.3, 4.0, ['G', 'M', 'B', 'S']);
    grupo(-45.2, 40.6, 3.8, ['G', 'P', 'B', 'S', 'B'], 2);
    grupo(-85.2, 60.6, 2.8, ['M', 'B', 'S'], 1);
    grupo(-63.6, 61.4, 3.8, ['G', 'P', 'M', 'B', 'S', 'B'], 2);
    grupo(44.8, 63.6, 3.6, ['P', 'M', 'B', 'B'], 2);
    grupo(33.4, 66.2, 3.0, ['S', 'B', 'B'], 1);
    PAL.roja = ['#dc8d63', '#c16b47', '#a5553c', '#6d3b2f', '#a4d672'].map(col);   // (la usan las rocas de arriba al fundirse, igual que el Hongo)
  }

  /* ---------- el Hongo de Balandra, en el agua bajita de la caleta junto a El Arco ---------- */
  const HX = -64.3, HZ = 75.4;
  {
    // base de piedras que apenas asoman, el tallo con su cintura y el sombrero ancho, un poco ladeado
    roca(HX + .5, HZ + .4, 1.6, .8, 1.35, { pal: 'roja', y: -.8, sube: .5, r: 2.4, gr: 1, ry: .4 });
    roca(HX - 1.4, HZ - .5, 1.0, .6, .9, { pal: 'roja', y: -.6, sube: .5, r: 0, ry: 1.1 }); roca(HX + 1.7, HZ - .9, .7, .5, .6, { pal: 'roja', y: -.45, sube: .5, r: 0 });
    roca(HX, HZ, .82, 1.2, .74, { pal: 'roja', y: -.4, sube: .5, r: 0, gr: 1, ry: .2 });
    roca(HX + .08, HZ - .04, .5, 1.05, .46, { pal: 'roja', y: .95, sube: .5, r: 0, gr: 1, ry: 2.1 });
    const s1 = roca(HX + .25, HZ - .1, 2.55, .9, 2.15, { pal: 'roja', y: 2.62, sube: .2, r: 0, gr: 1, ry: .7 }); s1.rotation.x = -.06; s1.rotation.z = .09;
    roca(HX + .5, HZ + .15, 1.45, .55, 1.25, { pal: 'roja', y: 3.3, sube: .3, r: 0, gr: 1, ry: 2.6 });
    // espuma alrededor del pie y el agua clarita y turquesa de la caleta
    fijo(at(rot(toro(1.75, .12, '#ffffff'), PI / 2, 0, 0), HX + .3, .02, HZ + .2)); fijo(at(rot(toro(1.0, .09, '#ffffff'), PI / 2, 0, 0), HX - 1.4, .02, HZ - .5));
    aguaClara(HX, HZ, 6.5, '#4fd8cc', .5);
    // el letrero de la playa, en la arena de la caleta
    const cands = [[-60.4, 69.6], [-61.0, 70.2], [-59.8, 69.3], [-58.8, 71.0], [-62.4, 69.6]], [lx, lz] = cands.find(([x, z]) => libre(x, z, 1.1)) || cands[0];
    const g = G(at(cil(.09, .11, 1.9, C.madera2, 6), -1.25, .95, 0), at(cil(.09, .11, 1.9, C.madera2, 6), 1.25, .95, 0), at(K.box(3.0, .92, .16, C.madera, { r: .25 }), 0, 1.75, 0), at(dosTextos('Playa Balandra', 2.75, .72, '#fff3dc', '#a5553c', .16, { k: .66 }), 0, 1.75, 0));
    g.add(at(rot(caja(.5, .08, .08, C.madera2), 0, 0, .5), -1.5, 2.35, 0), at(bola(.12, '#ff9a3c', null, 0), 1.25, 1.97, 0), at(bola(.12, '#ff9a3c', null, 0), -1.25, 1.97, 0));
    pon(g, lx, lz, 1.2, { ry: 1.2, y: alto(lx, lz) - .05 });   // de frente a las casillas del desvío del aeropuerto, desde donde se ve la caleta
    // dos kayaks en la orilla de la caleta
    [[-67.2, 71.6, 2.2, '#ffd23e'], [-68.7, 70.9, 2.5, '#ff7a59']].forEach(([x, z, ry, c]) => { if (!libre(x, z, .8)) return; pon(G(at(elip(.42, .2, 1.45, c, null, 2), 0, .18, 0), at(elip(.26, .08, .45, '#2a2a30', null, 0), 0, .32, .1), at(rot(caja(.06, .06, 2.2, '#3d4658'), 0, .5, 0), .3, .36, 0), at(rot(caja(.18, .03, .4, c), 0, .5, 0), .85, .36, .9)), x, z, .9, { ry, y: Math.max(alto(x, z), 0) }); });
  }

  /* ---------- snorkel junto a El Arco: dos que nadan boca abajo y uno que asoma con su visor, boya de buceo y peces de colores ---------- */
  const SX = -68.6, SZ = 86.4;
  {
    const sn = new T.Group(); sn.position.set(SX, 0, SZ); vivo.add(sn);
    aguaClara(SX, SZ, 5.4, '#7debe2', .4);
    // la figurita que flota boca abajo (cabeza hacia +z): lo que asoma es la espalda, el pelo, la correa del visor y el tubo
    const PIELES = ['#f2c9a0', '#c98d62', '#e3ad80'];
    const nadador = (piel, pelo, traje, tubo) => {
      const espuma = rot(toro(.62, .035, '#ffffff'), PI / 2, 0, 0); espuma.scale.set(1, 1.85, 1);   // un óvalo de espuma alrededor
      return G(at(elip(.36, .2, .52, traje), 0, -.05, 0), at(elip(.3, .16, .3, traje), 0, -.1, -.5), at(elip(.11, .1, .42, piel, null, 0), .14, -.16, -.95), at(elip(.11, .1, .42, piel, null, 0), -.14, -.16, -.95),
        at(elip(.09, .08, .36, piel, null, 0), .4, -.1, .3), at(elip(.09, .08, .36, piel, null, 0), -.4, -.1, .3), at(bola(.25, piel), 0, -.03, .74), at(elip(.26, .15, .24, pelo), 0, .06, .7),
        at(rot(toro(.25, .035, '#2a2a30'), PI / 2, 0, 0), 0, .0, .76), at(elip(.21, .09, .1, tubo, null, 0), 0, -.12, .95), at(cil(.04, .04, .62, tubo, 6), .22, .27, .72), at(cil(.055, .055, .1, '#2a2a30', 6), .22, .6, .72), at(espuma, 0, .01, -.12));
    };
    const n1 = funde(nadador(PIELES[0], '#4a2f1d', '#f0564f', '#ffd23e')), n2 = funde(nadador(PIELES[1], '#15151a', '#3b9cf2', '#ff8a3c'));
    sn.add(n1, n2);
    // la que asoma de pie (pedalea en el agua) con el visor puesto, el tubo y la mano en alto
    const pie = new T.Group(), pl = PIELES[2];
    pie.add(at(elip(.34, .45, .26, '#19b8a6'), 0, -.28, 0), at(bola(.27, pl), 0, .42, 0), at(elip(.29, .2, .29, '#7a4a22'), 0, .56, -.05), at(K.box(.56, .28, .3, '#7a4a22', { r: .3 }), 0, .3, -.2));
    pie.add(at(K.box(.48, .25, .09, '#ffd23e', { r: .4 }), 0, .46, .21), at(K.box(.38, .17, .06, '#2b5f9e', { r: .4, gloss: 1 }), 0, .46, .26), at(rot(toro(.27, .03, '#2a2a30'), PI / 2, 0, 0), 0, .47, 0));
    pie.add(at(cil(.035, .035, .55, '#ff8fb1', 6), -.26, .66, .06), at(cil(.05, .05, .09, '#2a2a30', 6), -.26, .96, .06), vara([-.26, .4, .1], [-.05, .27, .25], .03, '#ff8fb1', 5));
    pie.add(vara([.3, .06, 0], [.58, .55, .08], .085, pl), at(bola(.11, pl), .62, .64, .09), at(rot(toro(.48, .05, '#ffffff'), PI / 2, 0, 0), 0, .0, 0));
    const pe = funde(pie); pe.position.set(.5, 0, 2.7); pe.rotation.y = 2.5; sn.add(pe);
    // aletas que patalean: una malla repetida (cuatro aletas, una sola llamada de dibujo)
    const aG = juntaC([[new T.BoxGeometry(.3, .035, .62).translate(0, 0, -.38)], [new T.BoxGeometry(.18, .12, .24).translate(0, .02, -.08), null, '#dddddd']]);
    const al = new T.InstancedMesh(aG, new T.MeshStandardMaterial({ color: '#ffffff', roughness: .5, envMapIntensity: .32, vertexColors: true }), 4), cl = new T.Color();
    ['#ffd23e', '#ffd23e', '#ff8fb1', '#ff8fb1'].forEach((c, i) => al.setColorAt(i, cl.set(c))); al.frustumCulled = false; sn.add(al);
    // peces de colores que nadan en círculos bajo el agua clarita: otra malla repetida
    const pG = juntaC([[esfG[1], m4s(0, 0, 0, .13, .1, .26)], [triGeo([0, 0, -.2], [0, .16, -.42], [0, -.16, -.42])], [triGeo([0, .08, -.05], [0, .2, -.12], [0, .08, .12])], [esfG[0], m4s(.08, .03, .15, .03, .03, .03), '#222222'], [esfG[0], m4s(-.08, .03, .15, .03, .03, .03), '#222222']]);
    const NP = 9, pec = new T.InstancedMesh(pG, new T.MeshStandardMaterial({ color: '#ffffff', roughness: .45, envMapIntensity: .32, vertexColors: true, side: T.DoubleSide }), NP);
    const PC = ['#ffb020', '#ff6b5e', '#3dc1c9', '#ffd23e', '#b06be0', '#ff8fb1', '#ffb020', '#2f7fd6', '#ffd23e'], PR = [];
    for (let i = 0; i < NP; i++) { pec.setColorAt(i, cl.set(PC[i])); PR.push([rr(1.2, 3.6), rr(.25, .5) * (i % 3 ? 1 : -1), rr(0, 6.28), rr(.8, 1.3)]); }
    pec.frustumCulled = false; sn.add(pec);
    // cómo nadan los dos de boca abajo: óvalos lentos, cada uno por su lado
    const NA = [[n1, -2.3, .8, 1.25, .85, .14, 0], [n2, 1.9, -1.4, 1.0, 1.35, -.12, 2.6]], o = new T.Object3D(), mA = new T.Matrix4(), mK = new T.Matrix4(), mR = new T.Matrix4();
    vida.push(t => {
      NA.forEach(([n, cx, cz, rx, rz, w, f], i) => {
        const a = f + t * w, x = cx + cos(a) * rx, z = cz + sin(a) * rz, dx = -sin(a) * rx * w, dz = cos(a) * rz * w;
        n.position.set(x, .02 * sin(t * 1.3 + i * 2), z); n.rotation.set(.03 * sin(t * 1.1 + i), Math.atan2(dx, dz), .05 * sin(t * .9 + i)); n.updateMatrix();
        for (let s = 0; s < 2; s++) { mA.makeTranslation(s ? -.14 : .14, -.12, -1.2); mK.makeRotationX(.1 + .42 * sin(t * 5.5 + s * PI + i)); mR.multiplyMatrices(n.matrix, mA).multiply(mK); al.setMatrixAt(i * 2 + s, mR); }
      });
      al.instanceMatrix.needsUpdate = true;
      pe.position.y = .05 * sin(t * 1.4); pe.rotation.z = .04 * sin(t * 1.1);
      for (let i = 0; i < NP; i++) { const [r, w, f, s] = PR[i], a = f + t * w; o.position.set(cos(a) * r, .012, sin(a) * r * .8); o.rotation.set(0, Math.atan2(-sin(a) * w, cos(a) * w * .8) + .25 * sin(t * 6 + i), 0); o.scale.setScalar(s); o.updateMatrix(); pec.setMatrixAt(i, o.matrix); }
      pec.instanceMatrix.needsUpdate = true;
    });
    // la boya con la bandera de buceo (roja con su franja blanca)
    const by = G(at(cil(.42, .48, .4, '#ff7a3c', 10), 0, .05, 0), at(cil(.44, .44, .1, '#ffffff', 10), 0, .2, 0), at(cil(.04, .04, 1.5, '#3d4658', 5), 0, .95, 0), at(caja(.74, .5, .03, '#e5383b'), .4, 1.42, 0), at(rot(caja(.9, .1, .045, '#ffffff'), 0, 0, -.6), .4, 1.42, 0), at(bola(.07, '#ffd23e', null, 0), 0, 1.72, 0));
    pon(by, SX - 3.4, SZ - 2.3, 0, { y: 0, ry: 2.1 });
  }

  /* ---------- la Farmacia Simi: letrero, el doctor que baila en la puerta, su bocina y la cruz que late ---------- */
  if (FARM) {
    const { g, x: fx, z: fz, ang } = FARM, AZ = '#1f5fbf', RJ = '#e5383b';
    // letrero grande en el techo (azul con letras blancas, marco rojo), de dos caras
    g.add(at(cil(.08, .1, 1.0, '#3d4658', 5), -2.0, 4.35, .3), at(cil(.08, .1, 1.0, '#3d4658', 5), .95, 4.35, .3), at(K.box(4.15, 1.3, .26, RJ, { r: .3 }), -.52, 4.86, .3), at(dosTextos('Farmacia Simi', 3.85, 1.0, AZ, '#ffffff', .26, { borde: '#0d2f6e', k: .64 }), -.52, 4.86, .3));
    vida.push(t => { FARM.cruzMat.emissiveIntensity = .45 + .55 * Math.pow(.5 + .5 * sin(t * 3.2), 2); });
    // dónde baila: a la derecha de la puerta, entre la farmacia y el estante de tablas
    const cands = [[3.35, 2.55], [3.2, 2.2], [3.0, 2.9], [2.95, 2.55]].map(([lx, lz]) => aMundo(fx, fz, ang, lx, lz)), [bx, bz] = cands.find(([x, z]) => libre(x, z, .75) && dCas(x, z) > 4.6) || cands[0], byy = alto(bx, bz);
    ocupa(bx, bz, .8);
    const raizB = new T.Group(); raizB.position.set(bx, byy, bz); raizB.rotation.y = ang + .15; vivo.add(raizB);
    const BATA = '#fbfbf8', CEL = '#9fd3f2', PANT = '#2c3b66', PIEL = '#f6c9a8', CANA = '#f4f4f0', HY = 1.6;
    // el doctor de botarga: viejito gordito, canoso, con bigote blanco, bata, camisa celeste, corbata y estetoscopio
    const cuerpo = new T.Group(), torso = new T.Group(); torso.position.y = .62; cuerpo.add(torso); raizB.add(cuerpo);
    const tr = G(at(cil(.56, .63, .5, BATA, 14), 0, .2, 0), at(elip(.63, .62, .53, BATA, null, 2), 0, .72, 0), at(elip(.52, .26, .4, BATA), 0, 1.2, -.05),
      at(elip(.3, .5, .2, CEL), 0, .8, .4), at(rot(caja(.11, .5, .06, BATA), 0, 0, .3), .2, .8, .56), at(rot(caja(.11, .5, .06, BATA), 0, 0, -.3), -.2, .8, .56), at(caja(.1, .44, .05, '#23408e'), 0, .84, .6), at(caja(.14, .1, .07, '#23408e'), 0, 1.09, .57),
      at(caja(.22, .2, .04, '#eef2f6'), -.32, .98, .41), at(cil(.025, .025, .14, '#3b9cf2', 5), -.36, 1.08, .42), at(cil(.025, .025, .14, '#e5383b', 5), -.28, 1.08, .42),
      at(rot(toro(.24, .028, '#4a5061', PI), 0, 0, PI), 0, 1.17, .47), at(rot(cil(.075, .075, .04, '#c9cfd6', 10), PI / 2, 0, 0), .2, .95, .55), at(bola(.06, '#c9cfd6', null, 0), 0, .4, .6), at(bola(.06, '#c9cfd6', null, 0), 0, .62, .62),
      // la cabeza grande de botarga
      at(bola(.46, PIEL, null, 2), 0, HY, .02), at(elip(.48, .3, .47, CANA), 0, HY + .17, -.07), at(rot(elip(.27, .1, .22, CANA), 0, 0, .2), -.12, HY + .41, .1), at(elip(.16, .21, .19, CANA), .42, HY - .02, -.1), at(elip(.16, .21, .19, CANA), -.42, HY - .02, -.1),
      at(bola(.1, PIEL), .47, HY - .02, 0), at(bola(.1, PIEL), -.47, HY - .02, 0),
      at(elip(.055, .085, .04, '#2a2228', null, 0), .15, HY + .08, .43), at(elip(.055, .085, .04, '#2a2228', null, 0), -.15, HY + .08, .43), at(bola(.022, '#ffffff', null, 0), .17, HY + .11, .465), at(bola(.022, '#ffffff', null, 0), -.13, HY + .11, .465),
      // cejas blancas en arco (cara alegre) y la nariz redonda
      at(rot(toro(.1, .034, CANA, PI * .64), 0, 0, PI * .18), .155, HY + .13, .4), at(rot(toro(.1, .034, CANA, PI * .64), 0, 0, PI * .18), -.155, HY + .13, .4),
      at(bola(.12, '#f3a98a'), 0, HY - .01, .47), at(elip(.11, .075, .05, '#ff9aa8', null, 0), .28, HY - .08, .37), at(elip(.11, .075, .05, '#ff9aa8', null, 0), -.28, HY - .08, .37),
      // el bigotote blanco, ancho y esponjado, con las puntas hacia arriba
      at(elip(.17, .1, .12, CANA), 0, HY - .13, .45), at(rot(elip(.22, .11, .12, CANA), 0, -.3, .22), .17, HY - .15, .42), at(rot(elip(.22, .11, .12, CANA), 0, .3, -.22), -.17, HY - .15, .42), at(bola(.075, CANA), .36, HY - .07, .32), at(bola(.075, CANA), -.36, HY - .07, .32),
      // la sonrisa grande: boca abierta, dientes y lengua
      at(M(geo('boca', () => new T.CylinderGeometry(.17, .17, .08, 14, 1, false, -PI / 2, PI).rotateX(PI / 2)), '#7a1f2e'), 0, HY - .215, .4), at(caja(.26, .05, .02, '#ffffff'), 0, HY - .235, .445), at(elip(.085, .045, .02, '#ff7a8a', null, 0), 0, HY - .34, .44));
    const tm = funde(tr); tm.traverse(m => { if (m.isMesh) m.castShadow = true; }); torso.add(tm);
    const brazo = s => { const p = new T.Group(); p.add(funde(G(at(cil(.15, .13, .56, BATA, 10), 0, -.27, 0), at(cil(.13, .13, .08, CEL, 10), 0, -.56, 0), at(bola(.15, PIEL), 0, -.69, 0)))); p.position.set(s * .63, 1.2, 0); torso.add(p); return p; };
    const pierna = s => { const p = new T.Group(); p.add(funde(G(at(cil(.16, .15, .52, PANT, 10), 0, -.27, 0), at(K.box(.32, .17, .48, '#26262c', { r: .4 }), 0, -.53, .08)))); p.position.set(s * .22, .62, 0); cuerpo.add(p); return p; };
    const BR = [brazo(1), brazo(-1)], PI2 = [pierna(1), pierna(-1)];
    // la bocina con su música (tres notas que suben, en una sola malla repetida)
    // (va pegada a la pared de la farmacia: el círculo que aparta la farmacia es redondo y aquí sí cabe, entre la pared y el estante de tablas)
    const bl = aMundo(fx, fz, ang, 3.5, .55), bo =G(at(K.box(.62, .95, .5, '#2a2a30', { r: .2 }), 0, .48, 0), at(rot(cil(.2, .2, .04, '#5a6270', 14), PI / 2, 0, 0), 0, .38, .26), at(rot(cil(.09, .09, .04, '#5a6270', 10), PI / 2, 0, 0), 0, .74, .26), at(rot(toro(.21, .025, '#3dc1c9'), 0, 0, 0), 0, .38, .27), at(caja(.4, .06, .1, '#5a6270'), 0, 1.0, 0));
    pon(bo, bl[0], bl[1], .5, { ry: ang - .5 });
    const nG = juntaC([[esfG[1], m4s(0, 0, 0, .13, .1, .08)], [new T.CylinderGeometry(.025, .025, .42, 5).translate(.11, .21, 0)], [new T.BoxGeometry(.2, .07, .04).translate(.2, .38, 0)]]);
    const notas = new T.InstancedMesh(nG, new T.MeshStandardMaterial({ color: '#ffffff', roughness: .4, envMapIntensity: .32, vertexColors: true }), 3);
    ['#1f5fbf', '#e5383b', '#22b357'].forEach((c, i) => notas.setColorAt(i, new T.Color(c))); notas.frustumCulled = false; raizB.add(notas);
    const nl = V(bl[0] - bx, alto(bl[0], bl[1]) - byy, bl[1] - bz).applyAxisAngle(V(0, 1, 0), -(ang + .15)), on = new T.Object3D();
    // el baile: tres pasos que se van turnando cada cuatro segundos (brazos arriba, el remo y la cadera)
    const paso = (t, k) => { const c = ((t / 4) % 3 + 3) % 3; let w = Math.max(0, 1 - Math.abs(((c - k + 4.5) % 3) - 1.5)); return ss(0, .35, w); };
    vida.push(t => {
      const ph = t * PI * 2.1, u = sin(ph), w0 = paso(t, 0), w1 = paso(t, 1), w2 = paso(t, 2), W = w0 + w1 + w2 || 1;
      cuerpo.position.y = .09 * Math.abs(sin(ph)); cuerpo.rotation.y = (.32 * sin(ph / 2) * w1 + .12 * u * w0) / W;
      torso.rotation.z = (.1 * u * w0 + .05 * u * w1 + .2 * u * w2) / W; torso.rotation.x = .06 * Math.abs(u);
      BR.forEach((b, i) => {
        const s = i ? -1 : 1, alt = sin(ph + (i ? PI : 0));
        b.rotation.z = (s * (2.55 + .3 * u) * w0 + s * .45 * w1 + s * (.75 + .15 * u) * w2) / W;
        b.rotation.x = (0 * w0 + (-1.5 - .9 * alt) * w1 + .45 * w2) / W;
      });
      PI2.forEach((l, i) => { l.rotation.x = -.42 * Math.max(0, sin(ph + (i ? PI : 0))); l.rotation.z = (i ? -1 : 1) * .05 * Math.abs(u); });
      for (let i = 0; i < 3; i++) { const k = (t * .42 + i / 3) % 1; on.position.set(nl.x + sin(k * 5 + i * 2) * .3, nl.y + 1.05 + k * 1.7, nl.z); on.rotation.set(0, -.15, .35 * sin(t * 3 + i)); on.scale.setScalar(Math.max(.001, sin(k * PI) * 1.1)); on.updateMatrix(); notas.setMatrixAt(i, on.matrix); }
      notas.instanceMatrix.needsUpdate = true;
    });
    FARM.bx = bx; FARM.bz = bz;
  }

  /* ---------- una placa de cuarto de hotel en la puerta de la caseta naranja ---------- */
  if (CASETA) CASETA.add(at(G(at(K.box(.56, .26, .05, C.oro, { r: .3 }), 0, 0, 0), at(texto('1159', .46, .19, '#f3d27a', '#4a3020', { k: .84 }), 0, 0, .03)), 0, 1.66, CD / 2 + .125));

  fundeRocas();

  /* ====================== lugares para la cámara ====================== */
  ctx.lugar('playa', { x: -4, z: 55, d: 92, az: .22, el: .5 });
  ctx.lugar('salida', { x: 5, z: 61, d: 26, az: 1.05, el: .3 });
  ctx.lugar('arco', { x: -78, z: 82, d: 40, az: -.45, el: .2, dy: 3 });   // desde el mar: el hueco del arco, los pelícanos y los lobos marinos (desde el este ya lo tapa el aeropuerto)
  ctx.lugar('faro', { x: FX, z: FZ - 2, d: 36, az: -2.3, el: .3 });
  if (FARM) ctx.lugar('farmacia', { x: (FARM.x + FARM.bx) / 2, z: (FARM.z + FARM.bz) / 2, d: 13, az: FARM.ang + .45, el: .24, dy: 1.7, n: 'La Farmacia Simi', zona: 'La Playa' });
  ctx.lugar('balandra', { x: HX + 1.7, z: HZ - 1.2, d: 19, az: 1.65, el: .22, dy: 1.8, n: 'Playa Balandra', zona: 'La Playa' });
  ctx.lugar('snorkel', { x: SX, z: SZ, d: 12, az: 2.3, el: .42, dy: .3, n: 'Snorkel en El Arco', zona: 'La Playa' });
});
