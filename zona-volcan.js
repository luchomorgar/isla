'use strict';
/* El norte de la isla: la quebrada de las arañas (la meseta azul) y el volcán con la cima.
   Lo quieto se funde en pocas mallas (ctx.est); lo que se repite mucho va en mallas instanciadas (pone + listas);
   lo que se mueve vive en ctx.vivo. Las arañas son de juguete y de diseño propio. */
MUNDO.zona('volcan', ctx => {
  const { T, K, P, C, M, at, pon, alto, libre, ocupa, choca, anim, rnd, rr, pick, PI, N, ter, raiz, vivo, tab, siembra } = ctx;
  const est = ctx.est, VX = ter.VC[0], VZ = ter.VC[1], Y = new T.Vector3(0, 1, 0), ss = TERRENO.ss, clamp = TERRENO.clamp;
  const V3 = (x, y, z) => new T.Vector3(x, y, z), f1 = v => +v.toFixed(1);
  const G = (...xs) => { const g = new T.Group(); xs.forEach(x => x && g.add(x)); return g; };
  const dm = new T.Object3D(), col = new T.Color();

  /* ---------- colores ---------- */
  const TR = '#d83a4a', TR2 = '#b3243a', HOJA = ['#3d5fe0', '#4a48d6', '#6a45e0', '#2f4bc4'], HOJA2 = ['#7d93ff', '#9a84ff', '#6f8bf5'];
  const ROCA = ['#5f68b4', '#4d5499', '#7f89c2', '#6b74bd'], BAS = ['#4b3c40', '#5e4f52', '#3d3136', '#54454a'], HUESO = '#f4ecd8';
  const ROJO = '#e8364a', AZUL = '#3b5bdb', CREMA = '#fff5dc', FUEGO = '#ff7a1a';

  /* ---------- piezas de pocos triángulos ---------- */
  const geos = {}, geo = (k, f) => geos[k] || (geos[k] = f());
  const ICO = d => geo('i' + d, () => new T.IcosahedronGeometry(1, d));
  const elip = (rx, ry, rz, c, o, d = 1) => { const m = M(ICO(d), c, o); m.scale.set(rx, ry, rz); return m; };
  const bola = (r, c, o, d = 1) => elip(r, r, r, c, o, d);
  const BAJA = () => geo('baja', () => new T.SphereGeometry(1, 7, 5));   // bolita barata para lo que brilla
  // bloque de roca: una caja de esquinas comidas, muy barata (48 triángulos); mide 1 × 1 × 1
  const BLOQUE = () => geo('bloque', () => { const g = new T.BoxGeometry(1, 1, 1, 2, 2, 2), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z); w.copy(v).normalize(); if (k > 1.2) v.multiplyScalar(.8); else if (k < .7) v.multiplyScalar(1.07); p.setXYZ(i, v.x, v.y, v.z); v.fromBufferAttribute(n, i).addScaledVector(w, .9).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; });
  // tubo entre dos puntos, con radio r1 en a y r2 en b
  const tubo = (a, b, r1, r2, c, o, seg = 7, tapas = false) => {
    const d = b.clone().sub(a), L = d.length(), q = +(r2 / r1).toFixed(2), m = M(geo('t' + q + '|' + seg + tapas, () => new T.CylinderGeometry(q, 1, 1, seg, 1, !tapas)), c, o);
    m.scale.set(r1, L, r1); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(Y, d.normalize()); return m;
  };
  const normal = (x, z) => { const e = .7; return V3(alto(x - e, z) - alto(x + e, z), 2 * e, alto(x, z - e) - alto(x, z + e)).normalize(); };
  // gira un objeto para que su "arriba" sea `up` y mire hacia `fwd`
  const orienta = (o, up, fwd) => { const z = fwd.clone().addScaledVector(up, -fwd.dot(up)).normalize(), x = new T.Vector3().crossVectors(up, z); o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, up.clone().normalize(), z)); return o; };

  /* ---------- caminos de la zona ---------- */
  const EV = Object.values(tab.E), ptsCam = []; EV.forEach(e => e.pts.forEach(p => { if (p.z < -38 && p.x > 8) ptsCam.push(p); }));
  const dCam = (x, z) => { let m = 1e9; for (const p of ptsCam) { const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < m) m = d; } return Math.sqrt(m); };
  const arista = (a, b) => tab.E[a.id + '>' + b.id];
  const S0 = N[tab.entradaVolcan], CIMA = N[tab.cima], SP = tab.SP, PUERTA = N[tab.puertas[2]];
  const X1 = N[PUERTA.next[0]], QC0 = N[X1.next[0]], QL0 = N[X1.next[1]], QC1 = N[QC0.next[0]], X2 = N[QC1.next[0]], TELA2 = N[X2.next[0]];
  const TESORO = N.find(n => n.zona === 3 && n.sub === 'tesoro'), TIENDA = SP.find(n => n.tipo === 'tienda'), ROBO = SP.find(n => n.tipo === 'robo');
  // punto a un lado de un punto del camino: e = arista, i = índice, d = metros, s = lado (+1 / -1)
  const alLado = (e, i, d, s) => { const n = e.pts.length, a = e.pts[Math.max(0, i - 1)], b = e.pts[Math.min(n - 1, i + 1)], p = e.pts[i]; let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L; const x = p.x + tz * s * d, z = p.z - tx * s * d; return { x, z, y: alto(x, z), p, tx, tz, lx: tz * s, lz: -tx * s }; };
  // el mejor sitio a d metros de una casilla: parejo, lejos del camino
  function sitio(n, d, o = {}) {
    let best = null, bs = 1e9;
    for (let a = 0; a < 6.28; a += .2) { const x = n.x + Math.sin(a) * d, z = n.z + Math.cos(a) * d; if (dCam(x, z) < (o.cam ?? d - .4) || choca(x, z, o.r || 1)) continue; const y = alto(x, z), sc = Math.abs(y - n.y) + (o.pref ? o.pref(x, z, y) : 0); if (sc < bs) { bs = sc; best = { x, z, y, ang: Math.atan2(n.x - x, n.z - z) }; } }
    return best;
  }

  /* ---------- listas de piezas instanciadas ---------- */
  const L = {}, pone = (k, o) => { (L[k] || (L[k] = [])).push(o); return o; };
  function inst(g, mat, lista, o = {}) {
    if (!lista || !lista.length) return null;
    const im = new T.InstancedMesh(g, mat, lista.length);
    lista.forEach((p, i) => { dm.position.set(p.x, p.y, p.z); dm.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); dm.scale.set(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.sz ?? p.s ?? 1); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); if (o.color !== false) im.setColorAt(i, col.set(p.c || '#ffffff')); });
    im.castShadow = !!o.sombra; im.receiveShadow = o.recibe !== false; im.computeBoundingSphere(); (o.padre || raiz).add(im); return im;
  }
  const moldes = {};
  // piezas chicas y quietas que no tapan la cámara ni necesitan sombra: se funden aparte, en pocas mallas por región (quebrada / volcán)
  const fino = [new T.Group(), new T.Group()], F = (...os) => { for (const o of os) fino[o.position.x < 47 ? 0 : 1].add(o); return os[0]; };

  /* ---------- telarañas: tiras planas blancas, todas en una sola malla ---------- */
  const tela = { pos: [], nor: [], idx: [] }, velo = { pos: [], idx: [] }, tA = new T.Vector3(), tB = new T.Vector3();
  function tira(a, b, w, n, dst = tela) {
    const p = tA.subVectors(b, a).cross(n).normalize().multiplyScalar(w / 2), k = dst.pos.length / 3;
    dst.pos.push(a.x + p.x, a.y + p.y, a.z + p.z, a.x - p.x, a.y - p.y, a.z - p.z, b.x + p.x, b.y + p.y, b.z + p.z, b.x - p.x, b.y - p.y, b.z - p.z);
    for (let i = 0; i < 4; i++) dst.nor.push(n.x, n.y, n.z);
    dst.idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  // hilo suelto: dos tiras en cruz para que se vea desde cualquier lado
  function hilo(a, b, w = .07, dst = tela) { const d = tB.subVectors(b, a).normalize(), n1 = new T.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? V3(1, 0, 0) : Y).normalize(), n2 = new T.Vector3().crossVectors(d, n1).normalize(); tira(a, b, w, n1, dst); tira(a, b, w, n2, dst); }
  function cuelga(a, b, sag, w = .07, n = 5) { let prev = a; for (let i = 1; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * PI) * sag; hilo(prev, p, w); prev = p; } }
  // telaraña redonda en el plano (u, v) con centro c y radio R; anclas = puntos a los que salen hilos de amarre
  function telarana(c, u, v, R, o = {}) {
    const n = new T.Vector3().crossVectors(u, v).normalize(), ns = o.rayos || 10, na = o.aros || 5, w = o.w || clamp(R * .032, .07, .2), fase = rr(0, 6.28), dir = [], ext = [];
    for (let i = 0; i < ns; i++) { const a = fase + (i + rr(-.2, .2)) / ns * PI * 2; dir.push(u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a))); ext.push(c.clone().addScaledVector(dir[i], R * rr(.86, 1.1))); }
    for (let i = 0; i < ns; i++) tira(c, ext[i], w, n);
    for (let j = 1; j <= na; j++) { const f = Math.pow(j / (na + .3), .85); for (let i = 0; i < ns; i++) { const k = (i + 1) % ns, A = c.clone().lerp(ext[i], f), B = c.clone().lerp(ext[k], f), m = A.clone().add(B).multiplyScalar(.5).lerp(c, .1); tira(A, m, w * .8, n); tira(m, B, w * .8, n); } }
    if (o.velo !== false) { const k0 = velo.pos.length / 3; velo.pos.push(c.x, c.y, c.z); ext.forEach(p => velo.pos.push(p.x, p.y, p.z)); for (let i = 0; i < ns; i++) velo.idx.push(k0, k0 + 1 + i, k0 + 1 + (i + 1) % ns); }
    (o.anclas || []).forEach(p => { let b = 0, bd = -9; const d = p.clone().sub(c).normalize(); dir.forEach((q, i) => { const k = q.dot(d); if (k > bd) { bd = k; b = i; } }); hilo(ext[b], p, w * 1.3); });
    return { c, n, u, v, R, pt: (f, a) => c.clone().addScaledVector(u, Math.cos(a) * R * f).addScaledVector(v, Math.sin(a) * R * f) };
  }

  // puntos del terreno alrededor de p que quedan a su altura o más arriba (para amarrar hilos)
  function agarres(p, dMax = 10, paso = .52) { const fs = []; for (let a = 0; a < 6.28; a += paso) for (let d = 1.5; d < dMax; d += .5) { const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = alto(x, z); if (y > p.y - .4) { fs.push({ a, d, q: V3(x, Math.max(y, p.y), z) }); break; } } return fs.sort((u, w) => u.d - w.d); }
  // los n amarres más cercanos, bien repartidos alrededor
  function amarres(p, n, dMax) { const out = []; for (const f of agarres(p, dMax)) { if (out.every(o => Math.cos(o.a - f.a) < .55)) out.push(f); if (out.length >= n) break; } return out; }

  /* ---------- plantas y rocas de la quebrada ---------- */
  function arbol(s = 1, lejos = 0) {
    const g = new T.Group(), n = lejos ? 3 : 4, h = rr(3.2, 4.4), giro = rr(0, 6.28), amp = rr(.55, .95), c1 = pick(HOJA), c2 = pick(HOJA2), r0 = .52; let prev = V3(0, -.5, 0);
    for (let i = 1; i <= n; i++) {
      const t = i / n, a = giro + t * 2.8, q = Math.sin(t * PI) * amp, p = V3(Math.cos(a) * q, h * t, Math.sin(a) * q), r1 = r0 * (1 - .55 * (i - 1) / n), r2 = r0 * (1 - .55 * i / n);
      g.add(tubo(prev, p, r1, r2, i % 2 ? TR : TR2, null, lejos ? 6 : 8)); if (i < n) g.add(at(bola(r2 * 1.05, i % 2 ? TR2 : TR, null, 0), p.x, p.y, p.z)); prev = p;
    }
    if (!lejos) { const a = giro + 2, b0 = V3(Math.cos(giro + 1.4) * amp * .9, h * .5, Math.sin(giro + 1.4) * amp * .9), b1 = V3(b0.x + Math.cos(a) * 1.3, h * .5 + 1.0, b0.z + Math.sin(a) * 1.3); g.add(tubo(b0, b1, .2, .12, TR2, null, 6), at(elip(.95, .62, .95, c2), b1.x, b1.y + .35, b1.z)); }
    g.add(at(lejos ? elip(2.0, 1.15, 2.0, c1) : (() => { const m = M(geo('copa10', () => new T.SphereGeometry(1, 10, 7)), c1); m.scale.set(2.0, 1.15, 2.0); return m; })(), prev.x, prev.y + .45, prev.z));
    for (let k = 0; k < (lejos ? 2 : 3); k++) { const a = giro + k * 2.1 + .5, r = rr(1.2, 1.6), e = rr(1.0, 1.35); g.add(at(elip(e, e * .68, e, k % 2 ? c1 : c2), prev.x + Math.cos(a) * r, prev.y + rr(-.15, .45), prev.z + Math.sin(a) * r)); }
    g.add(at(elip(1.05, .62, 1.05, c2), prev.x + .25, prev.y + 1.3, prev.z - .15));
    g.scale.setScalar(s); return g;
  }
  // árbol sembrado: cerca del camino va entero en ctx.est (la cámara lo esquiva); lejos es una copia barata de un molde
  const unArbol = (x, z, s) => { if (dCam(x, z) < 12) return arbol(s); pone('arbol' + (rnd() < .5 ? 0 : 1), { x, y: alto(x, z) - .15, z, s, ry: rr(0, 6.28), c: pick(['#ffffff', '#ffffff', '#e6e2ff', '#ffe6ea']) }); return new T.Group(); };
  // pilar de roca azul apilada, con gorro de telaraña; devuelve la punta. Cerca del camino va en ctx.est; lejos, en bloques instanciados
  function ponPilar(x, z, h, w, gorro = true) {
    const yb = alto(x, z), g = dCam(x, z) < 10 ? new T.Group() : null; let y = -.8;
    while (y < h) {
      const hh = Math.min(h - y, rr(2.4, 3.6)) + .35, ww = w * (1 - .55 * Math.max(0, y) / h), sx = ww * rr(.9, 1.1), sz = ww * rr(.9, 1.1), ry = rr(0, 1.5), ox = rr(-.12, .12) * w, oz = rr(-.12, .12) * w, c = pick(ROCA);
      if (g) { const b = M(BLOQUE(), c); b.scale.set(sx, hh, sz); b.rotation.y = ry; g.add(at(b, ox, y + hh / 2, oz)); } else pone('bloque', { x: x + ox, y: yb + y + hh / 2, z: z + oz, sx, sy: hh, sz, ry, c });
      y += hh - .35;
    }
    if (g) est.add(at(g, x, yb, z));
    if (gorro) pone('blanco', { x, y: yb + h + .05, z, sx: w * .36, sy: .22, sz: w * .36 });
    return V3(x, yb + h, z);
  }
  const hongo = (x, z, s = 1) => pone('hongo', { x, y: alto(x, z) - .06 * s, z, s, ry: rr(0, 6.28), c: pick(['#ff3b52', '#ff5468', '#e8364a']) });
  const hongos = (x, z, n, r = .8, s0 = .8, s1 = 1.6) => { for (let i = 0; i < n; i++) { const a = rr(0, 6.28), d = rr(.1, r); hongo(x + Math.cos(a) * d, z + Math.sin(a) * d, rr(s0, s1)); } };
  // nido: cojín de tela con huevos que brillan
  const nido = (x, z, n = 6, s = 1, y) => { y = y ?? alto(x, z); pone('blanco', { x, y: y + .04, z, sx: (.55 + .12 * n) * s, sy: .2 * s, sz: (.55 + .12 * n) * s }); for (let i = 0; i < n; i++) { const a = i * 2.4, d = i ? .3 * s * Math.sqrt(i) : 0, r = rr(.2, .3) * s; pone('rosa', { x: x + Math.cos(a) * d, y: y + .1 + r * .85, z: z + Math.sin(a) * d, s: r }); } };
  // capullo colgado de un hilo
  const capullo = (p, largo = 1.2, s = 1) => { const q = p.clone(); q.y -= largo; hilo(p, q, .05); pone('blanco', { x: q.x, y: q.y - .5 * s, z: q.z, sx: .32 * s, sy: .62 * s, sz: .32 * s }); pone('blanco', { x: p.x, y: p.y, z: p.z, s: .12 }); };

  /* ---------- arañas de juguete ---------- */
  // tamaño 1 = unos 3 de ancho; mira hacia +z; devuelve { g, cuerpo, patas }
  function arana(o = {}) {
    const c1 = o.c || ROJO, c2 = o.c2 || AZUL, d = o.det ?? 0, g = new T.Group(), cu = new T.Group(), patas = [], gl = o.reina ? { gloss: 1 } : null;
    cu.add(at(elip(.62, .55, .72, c1, null, d + 1), 0, .72, -.5), at(bola(.45, c1, null, d + 1), 0, .64, .32));
    cu.add(at(elip(.3, .1, .36, c2, null, d ? 1 : 0), 0, 1.2, -.52), at(elip(.15, .08, .17, c2, null, d ? 1 : 0), .4, 1.03, -.3), at(elip(.15, .08, .17, c2, null, d ? 1 : 0), -.4, 1.03, -.3));
    if (d) cu.add(at(elip(.13, .07, .14, c2), .3, .99, -.93), at(elip(.13, .07, .14, c2), -.3, .99, -.93));
    for (const s of [1, -1]) {
      cu.add(at(bola(.2, '#ffffff'), s * .2, .8, .64), at(bola(.105, '#1b1b2b', gl, d ? 1 : 0), s * .215, .81, .79), at(bola(.085, '#ffffff', null, d ? 1 : 0), s * .43, .62, .52));
      if (d) cu.add(at(bola(.04, '#ffffff', null, 0), s * .25, .87, .865), at(bola(.045, '#1b1b2b', null, 0), s * .46, .625, .585), at(M(geo('colm', () => new T.ConeGeometry(.06, .16, 5).rotateX(PI)), '#ffffff'), s * .1, .4, .68), at(elip(.1, .06, .05, '#ff9db0', null, 0), s * .34, .5, .62));
    }
    if (o.reina) {   // corona
      const cr = new T.Group(); cr.add(M(geo('cor', () => new T.CylinderGeometry(.26, .21, .14, 10, 1, true)), C.oro, { gloss: 1 }));
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; cr.add(at(M(geo('pic', () => new T.ConeGeometry(.07, .2, 5)), C.oro, { gloss: 1 }), Math.cos(a) * .24, .16, Math.sin(a) * .24)); }
      cr.add(at(bola(.07, '#4dd4ff', { gloss: 1 }, 0), 0, .02, .25)); cr.position.set(0, 1.1, .3); cr.rotation.x = .18; cu.add(cr);
    }
    const AN = [1.0, .4, -.22, -.85];
    for (const s of [1, -1]) AN.forEach((a, i) => {
      const p = new T.Group(), dx = Math.cos(a) * s, dz = Math.sin(a), kn = V3(dx * .8, .52, dz * .8), ft = V3(dx * 1.25, -.64, dz * 1.25);
      p.add(tubo(V3(0, 0, 0), kn, .14, .115, c2, null, d ? 6 : 5), at(bola(.15, c1, null, d > 1 ? 1 : 0), kn.x, kn.y, kn.z), tubo(kn, ft, .115, .065, c2, null, d ? 6 : 5)); if (d) p.add(at(bola(.09, c1, null, d > 1 ? 1 : 0), ft.x, ft.y, ft.z));
      p.position.set(s * .3, .64, .14 - i * .2); g.add(p); patas.push(p);
    });
    g.add(cu); return { g, cuerpo: cu, patas };
  }
  // arañas chicas: todas van en dos mallas (roja de patas azules, y al revés). Las quietas se ponen una vez; las colgadas se mueven cada cuadro
  const ARA = [[], []], mA = new T.Matrix4(), CUELGA = new T.Matrix4().makeRotationX(PI / 2).setPosition(0, -1.2, -.72);
  // araña quieta: en p, con su arriba y su frente
  const ponArana = (p, s, up, fwd, o = {}) => { dm.position.copy(p); dm.scale.setScalar(s); orienta(dm, up, fwd); dm.updateMatrix(); ARA[o.c === AZUL ? 1 : 0].push(dm.matrix.clone()); };
  // araña que sube y baja colgada de su hilo
  const colg = [], hiloGeo = new T.CylinderGeometry(.045, .045, 1, 5).translate(0, -.5, 0), hiloMat = new T.MeshBasicMaterial({ color: '#ffffff' });
  function colgante(x, yTop, z, largo, s, o = {}) {
    const v = o.c === AZUL ? 1 : 0; ARA[v].push(new T.Matrix4());
    pone('blanco', { x, y: yTop, z, s: .3 });
    if (o.amarra) amarres(V3(x, yTop, z), 2, 12).forEach(a => hilo(V3(x, yTop, z), a.q, .06));
    colg.push({ v, i: ARA[v].length - 1, x, yTop, z, largo, s, amp: o.amp ?? 1.1, vel: rr(.5, .9), fase: rr(0, 6.28) });
  }

  /* ---------- lava, humo y fuego ---------- */
  const mLava = ctx.flujo({ a: '#ff4310', b: '#ffcf3a', espuma: '#5a1206', vel: 1.5, bandas: 1.7, brillo: 2.0, orilla: .22, doble: 1 });
  const lavaG = { pos: [], uv: [], idx: [] };
  // sigue la pendiente hacia abajo desde (x, z); se detiene en el mar, a `cam` metros de un camino o si choca con algo
  function baja(x, z, o = {}) {
    const pts = [], paso = .9;
    for (let k = 0; k < (o.max || 150); k++) {
      const y = alto(x, z); pts.push([x, z]); if (y < (o.yFin ?? .3)) break;
      if (k > 2 && ((o.cam && dCam(x, z) < o.cam) || choca(x, z, .8))) break;
      const e = .8, gx = alto(x + e, z) - alto(x - e, z), gz = alto(x, z + e) - alto(x, z - e), gl = Math.hypot(gx, gz); if (gl < .03) break;
      x -= gx / gl * paso; z -= gz / gl * paso;
    }
    for (let r = 0; r < 2; r++) for (let i = 1; i < pts.length - 1; i++) { pts[i][0] = (pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4; pts[i][1] = (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4; }
    return pts;
  }
  function lava(pts, w0, w1) {
    const k0 = lavaG.pos.length / 3, n = pts.length; let d = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i]; let tx = b[0] - a[0], tz = b[1] - a[1]; const Lg = Math.hypot(tx, tz) || 1; tx /= Lg; tz /= Lg;
      if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const w = (w0 + (w1 - w0) * i / Math.max(1, n - 1)) * (1 + .12 * Math.sin(i * .9)) * (i === 0 ? .6 : 1);
      for (const s of [-1, 0, 1]) { const x = p[0] + tz * s * w / 2, z = p[1] - tx * s * w / 2; lavaG.pos.push(x, Math.max(alto(x, z), -.05) + (s ? .16 : .32), z); lavaG.uv.push((s + 1) / 2, d * .22); }
      if (i) { const q = k0 + i * 3; lavaG.idx.push(q - 3, q, q - 2, q - 2, q, q + 1, q - 2, q + 1, q - 1, q - 1, q + 1, q + 2); }
      if (i % 2 === 0 && i > 0) for (const s of [-1, 1]) { const x = p[0] + tz * s * (w / 2 + .28), z = p[1] - tx * s * (w / 2 + .28); pone('roca', { x, y: alto(x, z) + .05, z, sx: rr(.4, .75), sy: rr(.3, .5), sz: rr(.4, .75), ry: rr(0, 3), c: pick(BAS) }); }
      if (i % 4 === 2) ocupa(p[0], p[1], w / 2 + .6);
    }
    return d;
  }
  // boca de roca por donde sale (o entra) la lava
  function boca(x, z, r = 1) { for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .3, px = x + Math.cos(a) * r * 1.05, pz = z + Math.sin(a) * r * 1.05; pone('basaltoL', { x: px, y: alto(px, pz) - 1.2, z: pz, sx: r * .5, sy: 1.2 + rr(.5, 1.3) * r, sz: r * .5, ry: rr(0, 1), c: pick(BAS) }); } pone('nar', { x, y: alto(x, z) + .1, z, sx: r * .75, sy: r * .4, sz: r * .75 }); }
  // humo y vapor: bolas que suben, crecen y se encogen (una sola malla para todas)
  const HUMO = [], emisor = (x, y, z, o) => { for (let i = 0; i < o.n; i++) HUMO.push({ x, y, z, o, f: i / o.n + rr(0, .05), k: rr(.8, 1.2) }); };
  // chispas que suben
  const ASCUAS = [], chispas = (x, y, z, n, r = 1.5, h = 6) => { for (let i = 0; i < n; i++) ASCUAS.push({ x, y, z, r: rr(.3, r), h: h * rr(.6, 1.1), vida: rr(2.6, 4.6), f: rr(0, 1), g: rr(0, 6.28) }); };
  const llama = (x, y, z, s = 1) => pone('llama', { x, y, z, s, f: rr(0, 6.28) });

  /* ---------- basalto y obsidiana ---------- */
  function columnas(x, z, n, hMax, r = .55, sombra = true) {
    const y0 = alto(x, z);
    for (let i = 0; i < n; i++) { const a = i * 2.4 + rr(0, .4), d = i ? r * 1.08 * Math.sqrt(i) : 0, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, yy = Math.min(alto(px, pz), y0) - 1.6, top = y0 + hMax * (1 - .62 * i / n) * rr(.75, 1.1); pone(dCam(x, z) < 14 ? 'basalto' : 'basaltoL', { x: px, y: yy, z: pz, sx: r * rr(.88, 1.08), sy: top - yy, sz: r * rr(.88, 1.08), ry: rr(0, 1), c: pick(BAS) }); }
    ocupa(x, z, r * 1.2 * Math.sqrt(n) + .3);
  }
  function espinas(x, z, n, h = 2.2) { for (let i = 0; i < n; i++) { const a = rr(0, 6.28), d = i ? rr(.3, .9) : 0, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, s = h * rr(.5, 1) * (i ? .7 : 1); pone('obs', { x: px, y: alto(px, pz) - .3, z: pz, sx: s * .2, sy: s, sz: s * .2, rx: rr(-.3, .3), rz: rr(-.3, .3), ry: rr(0, 6), c: pick(['#3a2d4a', '#2b2233', '#453358']) }); } }
  function piedraBrasa(x, z, s = 1) { const y = alto(x, z); pone('roca', { x, y: y + .25 * s, z, sx: .9 * s, sy: .62 * s, sz: .8 * s, ry: rr(0, 3), c: pick(BAS) }); pone('nar', { x, y: y + .42 * s, z, sx: .93 * s, sy: .07 * s, sz: .6 * s, ry: rr(0, 3), rz: rr(-.5, .5) }); }
  // terraza redonda de piedra para poner cosas en la ladera
  function terraza(x, z, r, yTop) {
    let ymin = yTop; for (let a = 0; a < 6.28; a += .5) ymin = Math.min(ymin, alto(x + Math.cos(a) * r, z + Math.sin(a) * r)); const h = f1(yTop - ymin + 1.4);
    est.add(at(K.cyl(r, f1(r * 1.14), h, '#5e4f52'), x, yTop - h / 2, z), at(K.cyl(f1(r + .16), f1(r + .16), .24, '#8a797a'), x, yTop - .06, z)); ocupa(x, z, r + .6);
    // contrafuertes de basalto del lado de la bajada
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + rr(0, .3), px = x + Math.cos(a) * (r + .3), pz = z + Math.sin(a) * (r + .3), yy = alto(px, pz); if (yy < yTop - 1.3) pone('basaltoL', { x: px, y: yy - 1, z: pz, sx: rr(.5, .8), sy: (yTop - yy) * rr(.45, .9) + 1, sz: rr(.5, .8), ry: rr(0, 1), c: pick(BAS) }); }
  }

  /* ================================================================== */
  /* LA QUEBRADA DE LAS ARAÑAS                                           */
  /* ================================================================== */

  /* --- la reina: sentada en su telaraña tendida en el barranco, pegada al puente (se ve al llegar al puente y al cruzarlo) --- */
  let reina = null;
  {
    const QY = 26.2, c = V3(24.2, QY - .05, -72), tw = telarana(c, V3(1, 0, 0), V3(0, 0, 1), 4.8, { rayos: 12, aros: 6, w: .15 });
    // telón de fondo: otra telaraña parada contra la pared del fondo, amarrada a dos pilares
    const pA = [17.4, -67.6], pB = [17.2, -76.6], hA = 9.5, hB = 7.5;
    const topA = ponPilar(pA[0], pA[1], hA, 3.0), topB = ponPilar(pB[0], pB[1], hB, 3.0); ocupa(pA[0], pA[1], 2); ocupa(pB[0], pB[1], 2);
    telarana(V3(20.3, 32.6, -72), V3(0, 0, 1), Y, 4.4, { rayos: 11, aros: 5, w: .13, anclas: [topA, topB, V3(21, QY - .9, -69.2), V3(21, QY - .9, -74.6)] });
    cuelga(topA, topB, 1.4, .1, 7);
    // la reina (unos 8 de ancho): el cuerpo en una pieza y las patas en dos juegos que se mueven alternados
    const A = arana({ det: 2, reina: 1 }), g = new T.Group(), juegos = [new T.Group(), new T.Group()];
    A.patas.forEach((p, i) => juegos[[0, 1, 0, 1, 1, 0, 1, 0][i]].add(p));
    g.add(MUNDO.fusionar(A.cuerpo)); const patas = juegos.map(j => { const f = MUNDO.fusionar(j); f.traverse(m => { m.castShadow = false; }); g.add(f); return f; });
    g.scale.setScalar(2.5); g.position.set(24.6, QY, -71.8); g.rotation.y = PI / 2; vivo.add(g); reina = { g, patas, p0: g.position.clone(), n: Y.clone() };
    // sus huevos, detrás de ella, y capullos colgando del borde
    nido(21.9, -71.8, 7, 1.3, QY); nido(22.4, -73.6, 4, 1.0, QY);
    capullo(tw.pt(.95, .42).setY(QY - .15), 1.6, 1.2); capullo(tw.pt(.95, -.42).setY(QY - .15), 2.2, 1); capullo(tw.pt(.5, 2.2).setY(QY - .15), 2.6, .9);
    ocupa(24, -72, 5.5);
  }

  /* --- la telaraña grande del borde norte, con su tejedora en el centro: se ve de lejos contra el cielo --- */
  {
    const a = [24.6, -83.6], b = [41.6, -84.6], ha = 20, hb = 15.5;
    ponPilar(a[0], a[1], ha, 4.2); ponPilar(b[0], b[1], hb, 3.8); ocupa(a[0], a[1], 2.6); ocupa(b[0], b[1], 2.4);
    const tA2 = V3(a[0], alto(a[0], a[1]) + ha, a[1]), tB2 = V3(b[0], alto(b[0], b[1]) + hb, b[1]), c = V3(33, 37.2, -84), u = V3(1, 0, -.06).normalize();
    const tw = telarana(c, u, Y, 7.2, { rayos: 13, aros: 7, w: .2, anclas: [tA2, tB2, V3(a[0] + .6, alto(a[0], a[1]) + 5, a[1]), V3(b[0] - .6, alto(b[0], b[1]) + 4, b[1]), V3(30, alto(30, -84), -84), V3(36.5, alto(36.5, -84.2), -84.2)] });
    cuelga(tA2, tB2, 1.2, .14, 8);
    const sur = V3(0, 0, 1);
    // la tejedora: una araña grande, cabeza abajo en el centro (es de las instanciadas: solo se ve de lejos)
    ponArana(tw.c.clone().addScaledVector(tw.n, .2).add(V3(0, -.5, 0)), 2.6, tw.n.clone(), V3(0, -1, 0), { c: AZUL, c2: ROJO });
    ponArana(tw.pt(.8, 2.45).addScaledVector(sur, .1), 1.1, sur, V3(.4, -1, 0), { c: AZUL, c2: ROJO });
    ponArana(tw.pt(.82, 5.6).addScaledVector(sur, .1), .9, sur, V3(-.6, .6, 0));
    capullo(tw.pt(.95, 3.6), 1.8, 1.3); capullo(tw.pt(.9, 5.9), 1.4, 1);
  }

  /* --- el árbol madre, sobre la roca del centro, con hilos y faroles hacia los bordes --- */
  {
    const x = 35.2, z = -67.6, y = alto(x, z), t = arbol(2.1); est.add(at(t, x, y, z)); ocupa(x, z, 2.2);
    const copa = V3(x, y + 9.2, z);
    [[24.6, -83.6, 14, 0], [41.6, -84.6, 11, 0], [17.4, -67.6, 8, 0], [43.8, -56.4, 6.5, 1], [22.5, -79.5, 5.5, 1]].forEach(([px, pz, h, nuevo]) => {
      if (nuevo) { ponPilar(px, pz, h, 2.2); ocupa(px, pz, 1.5); }
      const q = V3(px, alto(px, pz) + h, pz); cuelga(copa, q, 1.6, .09, 8);
      for (let k = 2; k <= 6; k += 2) { const p = copa.clone().lerp(q, k / 8); p.y -= Math.sin(k / 8 * PI) * 1.6 + .35; pone('rojo', { x: p.x, y: p.y, z: p.z, sx: .26, sy: .32, sz: .26 }); }
    });
    hongos(x + 1.6, z + .6, 4, .8, 1.2, 2.2); nido(x - 1.6, z - .5, 5);
    colgante(x + 2.6, y + 8.2, z + 1.4, 3.2, 1.0, { amp: 1.0, det: 1 });
    colgante(x - 2.2, y + 8.4, z - 2.0, 4.0, .8, { c: AZUL, c2: ROJO, amp: 1.3 });
  }

  /* --- entrada: letrero, pilares con telaraña y el poste de la bifurcación --- */
  {
    const s1 = sitio(PUERTA, 4.6, { cam: 3.3, pref: (x, z) => (z > PUERTA.z ? 3 : 0) + (x < PUERTA.x ? 2 : 0) });
    if (s1) { const l = P.letrero('Quebrada de las Arañas', '#5a3a3a', '#fff1f1'); l.rotation.y = s1.ang + .5; F(at(l, s1.x, s1.y, s1.z)); ocupa(s1.x, s1.z, 1); nido(s1.x + 1.1, s1.z - .6, 3, .8); }
    // poste con dos flechas en la bifurcación
    const fx = (QC0.x + QL0.x + X1.x) / 3, fz = (QC0.z + QL0.z + X1.z) / 3; let p = { x: fx, z: fz }, mejor = 1e9;
    for (let dx = -3; dx <= 3; dx += .5) for (let dz = -3; dz <= 3; dz += .5) { const x = fx + dx, z = fz + dz, d = Math.hypot(x - X1.x, z - X1.z); if (dCam(x, z) >= 2.9 && d < mejor) { mejor = d; p = { x, z }; } }
    const g = new T.Group(), mira = Math.atan2(X1.x - p.x, X1.z - p.z);
    g.add(at(K.cyl(.11, .14, 3.0, '#5a3a3a'), 0, 1.5, 0), at(bola(.2, ROJO, null, 1), 0, 3.1, 0));
    const flecha = (txt, y, s, bg, fg) => { const f = new T.Group(); f.add(K.box(2.3, .66, .14, bg, { r: .3 }), at(P.rotulo(txt, 2.0, .5, bg, fg), 0, 0, .08)); const pt = K.box(.5, .5, .13, bg, { r: .2 }); pt.rotation.z = PI / 4; f.add(at(pt, s * 1.2, 0, 0)); f.position.set(s * .75, y, .1); f.rotation.y = -s * .22; return f; };
    const izq = ((QC0.x - p.x) * Math.cos(mira) - (QC0.z - p.z) * Math.sin(mira)) > 0 ? 1 : -1;   // de qué lado queda el atajo visto desde la casilla
    g.add(flecha('ATAJO', 2.55, izq, '#e8364a', '#ffffff'), flecha('CAMINO LARGO', 1.8, -izq, '#3b5bdb', '#ffffff'));
    g.rotation.y = mira; F(at(g, p.x, alto(p.x, p.z) - .1, p.z)); ocupa(p.x, p.z, 1);
    // pilares de bienvenida con una telaraña entre los dos (por encima del camino, pasando la puerta)
    const e = arista(PUERTA, X1), iz = alLado(e, 6, 6.0, 1), de = alLado(e, 6, 6.0, -1), hP = 9.4;
    [iz, de].forEach(q => { ponPilar(q.x, q.z, hP, 2.4); ocupa(q.x, q.z, 1.6); });
    const py = e.pts[6].y, c = V3(e.pts[6].x, py + 8.7, e.pts[6].z);
    const twE = telarana(c, V3(iz.lx, 0, iz.lz), Y, 2.5, { rayos: 9, aros: 4, anclas: [V3(iz.x, iz.y + hP, iz.z), V3(de.x, de.y + hP, de.z), V3(iz.x, iz.y + 5.8, iz.z), V3(de.x, de.y + 5.8, de.z)] });
    ponArana(twE.pt(.45, 1.1).addScaledVector(twE.n, .08), .75, twE.n.clone(), V3(0, -1, 0)); ponArana(twE.pt(.5, 3.9).addScaledVector(twE.n, -.08), .6, twE.n.clone().negate(), V3(0, 1, 0), { c: AZUL, c2: ROJO });
  }

  /* --- el tesoro del camino largo: un cofre envuelto en telaraña, con su guardián dormido --- */
  if (TESORO) {
    const s = sitio(TESORO, 3.7, { cam: 3.1 });
    if (s) {
      const g = new T.Group(), cof = P.cofre(); cof.scale.setScalar(1.25); g.add(cof, at(elip(1.3, .18, 1.1, '#ffffff'), 0, .05, 0));
      for (let i = 0; i < 7; i++) { const a = i * 1.3, m = K.cyl(.17, .17, .06, C.oro, { gloss: 1 }); m.rotation.set(rr(-.4, .4), 0, rr(-.4, .4)); g.add(at(m, Math.cos(a) * rr(.9, 1.3), .1, Math.sin(a) * rr(.7, 1.1) + .3)); }
      g.rotation.y = s.ang; F(at(g, s.x, s.y, s.z)); ocupa(s.x, s.z, 1.6);
      ponArana(V3(s.x, s.y + 1.05, s.z), .5, Y, V3(Math.sin(s.ang + .5), 0, Math.cos(s.ang + .5)), { c: AZUL, c2: ROJO });
      telarana(V3(s.x - Math.sin(s.ang) * 1.3, s.y + 1.9, s.z - Math.cos(s.ang) * 1.3), V3(Math.cos(s.ang), 0, -Math.sin(s.ang)), Y, 1.9, { rayos: 8, aros: 4 });
      hongos(s.x + 1.6, s.z + .8, 3); pone('rojo', { x: s.x - Math.sin(s.ang) * .2 + 1.2, y: s.y + 1.1, z: s.z, sx: .2, sy: .26, sz: .2 });
    }
  }

  /* --- adornos a lo largo de los caminos de la quebrada --- */
  {
    const es = EV.filter(e => e.sup === 'canon'); es.push(arista(X2, TELA2), arista(TELA2, S0));
    let j = 0, ladoF = 1;
    for (const e of es) for (let i = 0; i < e.pts.length - 1; i++, j++) {
      const p = e.pts[i]; if (e.aire[i]) continue;
      // hongos que brillan
      if (j % 5 === 2) { const q = alLado(e, i, rr(2.8, 5.4), rnd() < .5 ? 1 : -1); if (dCam(q.x, q.z) > 2.6 && !choca(q.x, q.z, .4)) hongos(q.x, q.z, 2 + Math.floor(rnd() * 4), .7); }
      // faroles rojos de papel
      if (j % 9 === 4) { ladoF = -ladoF; for (const s of [ladoF, -ladoF]) { const q = alLado(e, i, 3.0, s); if (Math.abs(q.y - p.y) < 1.7 && dCam(q.x, q.z) > 2.7 && !choca(q.x, q.z, .5)) { const ry = Math.atan2(-q.lz, -q.lx) * -1; pone('farol', { x: q.x, y: q.y, z: q.z, ry }); const c = Math.cos(ry), sn = Math.sin(ry); pone('rojo', { x: q.x + c * .78, y: q.y + 1.82, z: q.z - sn * .78, sx: .3, sy: .37, sz: .3 }); ocupa(q.x, q.z, .5); break; } } }
      // telarañas chicas contra la pared
      if (j % 17 === 9) for (const s of [1, -1]) { let d = 0; for (let k = 2.9; k < 7.5; k += .4) { if (alLado(e, i, k, s).y > p.y + 2.5) { d = k; break; } } if (!d) continue; const q = alLado(e, i, d - .55, s), c = V3(q.x, p.y + 2.7, q.z), w = alLado(e, i, d + .5, s); telarana(c, V3(q.tx, 0, q.tz), Y, rr(1.5, 2.1), { rayos: 8, aros: 4, anclas: [V3(w.x, p.y + 4.6, w.z), V3(w.x + q.tx * 2, p.y + 2.2, w.z + q.tz * 2), V3(w.x - q.tx * 2, p.y + 2.2, w.z - q.tz * 2)] }); if (rnd() < .6) { ponArana(V3(q.x + q.lx * .08, p.y + 2.7 + rr(-.5, .5), q.z + q.lz * .08), rr(.45, .6), V3(-q.lx, 0, -q.lz), V3(0, rnd() < .5 ? 1 : -1, 0).add(V3(q.tx, 0, q.tz).multiplyScalar(rr(-.6, .6))), rnd() < .5 ? { c: AZUL, c2: ROJO } : {}); } break; }
      // telarañas atravesadas por encima del camino, de pared a pared
      if (j % 21 === 12) {
        const dd = [1, -1].map(s => { for (let k = 2.6; k < 9.5; k += .4) if (alLado(e, i, k, s).y > p.y + 5.2) return k; return 0; });
        if (dd[0] && dd[1]) {
          const q = alLado(e, i, 1, 1), off = (dd[0] - dd[1]) / 2, R = Math.min(3.0, (dd[0] + dd[1]) / 2 - .2), c = V3(p.x + q.lx * off, p.y + 5.0 + R, p.z + q.lz * off), a1 = alLado(e, i, dd[0] + .6, 1), a2 = alLado(e, i, dd[1] + .6, -1);
          const tw = telarana(c, V3(q.lx, 0, q.lz), Y, R, { rayos: 10, aros: 5, w: .1, anclas: [V3(a1.x, c.y, a1.z), V3(a2.x, c.y, a2.z), V3(a1.x, Math.max(a1.y, c.y + R + 1), a1.z), V3(a2.x, Math.max(a2.y, c.y + R + 1), a2.z)] });
          capullo(tw.pt(.8, PI * 1.5 + 1.0), .8, .9); if (rnd() < .7) ponArana(tw.pt(.45, rr(0, PI)).addScaledVector(tw.n, .08), rr(.55, .8), tw.n.clone(), V3(0, -1, 0).addScaledVector(V3(q.lx, 0, q.lz), rr(-.5, .5)));
        }
      }
      // nidos de huevos
      if (j % 23 === 16) { const q = alLado(e, i, rr(3.1, 4.4), rnd() < .5 ? 1 : -1); if (dCam(q.x, q.z) > 2.8 && ter.pend(q.x, q.z) < 1.2 && !choca(q.x, q.z, .8)) { nido(q.x, q.z, 4 + Math.floor(rnd() * 4)); ocupa(q.x, q.z, .8); } }
      // cerca de hilo donde el camino da al vacío
      if (j % 5 === 0) for (const s of [1, -1]) { const q = alLado(e, i, 2.75, s), lejos = alLado(e, i, 4.4, s); if (lejos.y < p.y - 2.6 && dCam(q.x, q.z) > 2.55) pone('poste', { x: q.x, y: p.y, z: q.z, c: '#f3f0ff', lado: s, e }); }
    }
    // arañas colgadas donde hay pared alta cerca del camino
    [[QC0, 5.7, .9], [QC1, 5.9, .8], [X2, 5.9, .85], [QL0, 5.9, .75]].forEach(([n, d, s], i) => {
      const q = sitio(n, d, { cam: 5.3, pref: (x, z, y) => -Math.min(4, y - n.y) }); if (!q) return;
      for (let h = 9.5; h >= 6.5; h -= .5) if (agarres(V3(q.x, n.y + h, q.z), 12).length) { colgante(q.x, n.y + h, q.z, 2.3, s, Object.assign({ amp: .8, amarra: 1 }, i % 2 ? { c: AZUL, c2: ROJO } : {})); break; }
    });
  }

  /* --- el puente de tela: capullos por debajo y abanicos en las puntas --- */
  {
    const e = arista(QC0, QC1); let i0 = -1, i1 = -1; e.aire.forEach((a, i) => { if (a) { if (i0 < 0) i0 = i; i1 = i; } });
    if (i0 >= 0) {
      for (let i = i0 + 1; i < i1; i += 2) { const s = i % 4 < 2 ? 1 : -1, q = alLado(e, i, .9, s); capullo(V3(q.x, e.pts[i].y - .25, q.z), rr(1.2, 3), rr(.8, 1.3)); }
      for (const [i, sg] of [[Math.max(0, i0 - 1), -1], [Math.min(e.pts.length - 1, i1 + 1), 1]]) for (const s of [1, -1]) {
        const q = alLado(e, i, 2.75, s), p = e.pts[i]; F(at(K.cyl(.2, .26, 2.6, '#f3f0ff'), q.x, p.y + .9, q.z), at(bola(.3, ROJO), q.x, p.y + 2.35, q.z));
        const c = V3(q.x + q.tx * sg * .2, p.y + 2.2, q.z + q.tz * sg * .2); telarana(c, V3(q.tx * sg, 0, q.tz * sg), V3(-q.lx * .5, .86, -q.lz * .5).normalize(), 1.5, { rayos: 7, aros: 3, velo: false });
      }
    }
  }

  /* --- la meseta de arriba: bosque azul, pilares, telarañas y el nido grande --- */
  {
    const caja = [-37, 23, -86, -66.5], arriba = { bio: [4], pend: .35, y0: 29 };
    // el nido grande: una cúpula de tela con huevos
    const nx = -7, nz = -78.6, ny = alto(nx, nz);
    F(at(elip(4.2, 2.3, 4.2, '#ffffff', null, 2), nx, ny - .2, nz)); ocupa(nx, nz, 5);
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + .2, r = 3.6 + (i % 2) * .5; nido(nx + Math.cos(a) * r * 1.25, nz + Math.sin(a) * r * 1.25, 4 + i % 3, 1.3); pone('rosa', { x: nx + Math.cos(a + .3) * 2.6, y: ny + 1.35 + (i % 3) * .2, z: nz + Math.sin(a + .3) * 2.6, s: .55 }); }
    pone('rosa', { x: nx, y: ny + 2.2, z: nz, s: .8 });
    const guard = [[-13.6, -75.4], [-.6, -74.8], [-12.4, -83.4], [-1, -83]].map(([x, z], i) => { const h = 7 + i % 2 * 2; ponPilar(x, z, h, 2.6); ocupa(x, z, 1.7); return V3(x, alto(x, z) + h, z); });
    guard.forEach((p, i) => { cuelga(p, V3(nx, ny + 2.2, nz), .8, .1, 6); cuelga(p, guard[(i + 1) % 4], 1.2, .08, 6); });
    ponArana(V3(nx + 1.2, ny + 2.0, nz + 1.4), 1.3, V3(.25, 1, .3).normalize(), V3(.3, 0, 1));
    // telarañas paradas en el borde sur de la meseta (se ven desde la ciudad)
    for (const [x, z, R] of [[-26, -70.8, 5], [-8, -70.6, 4.6], [9, -70.8, 5]]) {
      const a = [x - R - 1.2, z - .4], b = [x + R + 1.2, z + .3], ya = alto(a[0], a[1]), yb = alto(b[0], b[1]), h = R * 2 + 2.5;
      ponPilar(a[0], a[1], h, 2.8); ponPilar(b[0], b[1], h - 1.5, 2.6); ocupa(a[0], a[1], 1.8); ocupa(b[0], b[1], 1.8);
      const c = V3(x, Math.max(ya, yb) + R + 1.4, z), tw = telarana(c, V3(1, 0, .04).normalize(), Y, R, { rayos: 11, aros: 6, w: .16, anclas: [V3(a[0], ya + h, a[1]), V3(b[0], yb + h - 1.5, b[1]), V3(a[0], ya + 2.5, a[1]), V3(b[0], yb + 2.5, b[1])] });
      ponArana(tw.pt(.4, rr(0, 6)).add(V3(0, 0, .12)), 1.25, V3(0, 0, 1), V3(rr(-1, 1), rr(-1, 1), 0), rnd() < .5 ? { c: AZUL, c2: ROJO } : {});
      capullo(tw.pt(.9, 4.2), 1.5, 1.1);
    }
    siembra(27, caja, 2.4, (x, z) => unArbol(x, z, rr(1.0, 1.5)), arriba);
    siembra(9, caja, 1.6, (x, z) => { ponPilar(x, z, rr(3, 6.5), rr(1.8, 2.6)); return new T.Group(); }, arriba);
    for (let i = 0; i < 26; i++) { const x = rr(caja[0], caja[1]), z = rr(caja[2], caja[3]); if (alto(x, z) > 29 && ter.pend(x, z) < .5 && libre(x, z, .6)) { hongos(x, z, 3 + Math.floor(rnd() * 4), 1.1, .9, 2.4); if (i % 4 === 0) nido(x + 1, z + .6, 5); } }
    // ladera norte, hasta el mar
    siembra(20, [-40, 58, -99, -85], 2.2, (x, z) => unArbol(x, z, rr(.9, 1.4)), { bio: [4], pend: 2.4, y0: 3 });
    siembra(10, [-40, 58, -99, -85], 1.6, (x, z) => { ponPilar(x, z, rr(2.5, 5), rr(1.6, 2.4)); return new T.Group(); }, { bio: [4], pend: 2.4, y0: 2 });
    // repisa de la entrada, entre la ciudad y la quebrada
    siembra(4, [35, 46, -58.6, -50], 2.2, () => arbol(rr(1.0, 1.3)), { pend: .7, y0: 18, y1: 31, si: (x, z) => dCam(x, z) > 6.5 });
    siembra(3, [32.5, 46, -58.6, -50], 1.5, (x, z) => { ponPilar(x, z, rr(3, 5), 2); return new T.Group(); }, { pend: .8, y0: 18, y1: 31, si: (x, z) => dCam(x, z) > 5.6 });
    for (let i = 0; i < 10; i++) { const x = rr(32, 46), z = rr(-58, -50); if (dCam(x, z) > 2.8 && libre(x, z, .6) && alto(x, z) < 31) hongos(x, z, 3, .9, .9, 1.9); }
  }

  /* --- telarañas colgadas en la pared sur de la meseta --- */
  for (const x of [-20, -5, 11]) {
    let z = -62; for (; z > -70; z -= .3) if (alto(x, z) > 25) break;
    const n3 = normal(x, z), u = new T.Vector3().crossVectors(Y, n3).normalize(), v = new T.Vector3().crossVectors(n3, u).normalize(), c = V3(x, alto(x, z), z).addScaledVector(n3, 1.0);
    const tw = telarana(c, u, v, rr(4.2, 5.2), { rayos: 11, aros: 6, w: .15 });
    ponArana(tw.pt(.35, rr(0, 6)).addScaledVector(n3, .1), 1.3, n3, v.clone().multiplyScalar(rnd() < .5 ? 1 : -1).addScaledVector(u, rr(-.6, .6)), x === -5 ? { c: AZUL, c2: ROJO } : {});
  }

  /* --- la hoya escondida entre la ciudad y la meseta: árboles gigantes, hongos enormes y telarañas de lado a lado --- */
  {
    const hoya = { y0: 1.4, y1: 6, pend: .5 };
    siembra(8, [-38, 4, -64.5, -56.5], 3.2, (x, z) => unArbol(x, z, rr(2.3, 3.0)), hoya);
    for (let i = 0; i < 22; i++) { const x = rr(-39, 6), z = rr(-65, -56); if (alto(x, z) < 6 && alto(x, z) > 1.4 && libre(x, z, .8)) { hongo(x, z, rr(3, 6.5)); hongos(x, z, 3, 1.6, 1, 2.2); if (i % 3 === 0) nido(x + 1.6, z - 1, 6, 1.4); } }
    for (const x of [-30, -17, -4]) {
      let zs = -52, zn = -62; for (; zs > -60; zs -= .3) if (alto(x, zs) < 17.5) break; for (; zn > -70; zn -= .3) if (alto(x, zn) > 18.5) break;
      const c = V3(x, 18.4, (zs + zn) / 2), R = Math.min(5.2, (zs - zn) / 2 + .8), tw = telarana(c, V3(1, 0, 0), V3(0, .05, 1).normalize(), R, { rayos: 12, aros: 6, w: .17, anclas: amarres(c, 5, 16).map(a => a.q) });
      ponArana(tw.pt(.3, rr(0, 6)).add(V3(0, .1, 0)), 1.5, Y, V3(rr(-1, 1), 0, rr(-1, 1)), x === -17 ? { c: AZUL, c2: ROJO } : {});
      capullo(tw.pt(.6, 1), 2.5, 1.2); capullo(tw.pt(.7, 3.6), 3.4, 1);
    }
  }

  /* ================================================================== */
  /* EL VOLCÁN                                                           */
  /* ================================================================== */
  const afuera = (x, z) => Math.hypot(x - VX, z - VZ);
  const polar = (grados, r) => { const a = grados * PI / 180; return [VX + Math.cos(a) * r, VZ + Math.sin(a) * r]; };

  /* --- la tienda: una fragua con techo de palma, en una terraza --- */
  if (TIENDA) {
    const s = sitio(TIENDA, 8.4, { cam: 6.4, pref: (x, z) => afuera(x, z) < afuera(TIENDA.x, TIENDA.z) ? 50 : 0 });
    if (s) {
      terraza(s.x, s.z, 3.2, TIENDA.y + .05);
      const g = new T.Group(), gf = new T.Group(), fu = '#4b3c40', pa = '#d9a441';
      g.add(at(K.box(3.4, 1.0, 1.0, '#6a5a5d', { r: .15 }), 0, .5, 1.0), at(K.box(3.7, .14, 1.3, C.madera2, { r: .3 }), 0, 1.07, 1.0));
      g.add(at(K.box(2.2, 2.3, 1.3, fu, { r: .1 }), -.6, 1.15, -1.0), at(K.cyl(.36, .46, 2.4, '#3d3136'), -.6, 3.4, -1.0)); gf.add(at(K.cyl(.44, .44, .16, '#2b2226'), -.6, 4.55, -1.0));
      gf.add(at(K.cyl(.3, .34, .6, C.trunk), 1.5, .3, -.7), at(K.box(.95, .28, .42, '#2f2f38', { r: .2 }), 1.5, .76, -.7), at(K.box(.5, .2, .3, '#2f2f38', { r: .2 }), 1.5, .98, -.7));
      for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(at(K.cyl(.1, .1, 3.2, pa), sx * 2.0, 1.6, sz * 1.5));
      g.add(at(K.cone(3.3, 1.6, pa), 0, 3.95, 0), at(K.cone(3.6, .55, '#c48a2c'), 0, 3.3, 0)); gf.add(at(bola(.2, ROJO), 0, 4.85, 0));
      for (const sx of [1, -1]) { const c = sx > 0 ? '#12b886' : '#e8364a'; gf.add(at(elip(.32, .46, .16, c), sx * 2.0, 1.75, 1.6), at(bola(.08, '#ffe066', null, 0), sx * 2.0 - .12, 1.86, 1.74), at(bola(.08, '#ffe066', null, 0), sx * 2.0 + .12, 1.86, 1.74), at(K.box(.26, .08, .06, '#ffffff', { sharp: 1 }), sx * 2.0, 1.58, 1.75)); }
      // mercancía
      gf.add(at(K.box(.36, .36, .36, '#ffffff', { r: .25 }), -1.2, 1.32, 1.0), at(K.box(.3, .3, .3, '#ffd43b', { r: .25 }), -.75, 1.29, 1.15), at(bola(.2, '#4dd4ff', null, 1), -.1, 1.36, 1.0), at(K.cyl(.07, .1, .16, '#ffffff'), -.1, 1.58, 1.0), at(K.cyl(.34, .34, .08, AZUL), .7, 1.45, .9), at(bola(.1, C.oro, { gloss: 1 }, 0), .7, 1.45, .95), at(K.box(.22, .3, .4, ROJO, { r: .3 }), 1.3, 1.29, 1.05));
      gf.children[gf.children.length - 3].rotation.x = 1.1;
      // el fragüero: un golem de piedra chiquito
      gf.add(at(elip(.5, .56, .45, '#7a6a6c'), .55, 1.55, -.05), at(bola(.36, '#8a797a'), .55, 2.25, 0), at(bola(.07, '#ffe066', null, 0), .42, 2.3, .31), at(bola(.07, '#ffe066', null, 0), .68, 2.3, .31), at(elip(.2, .2, .2, '#7a6a6c'), 1.15, 1.5, .3), at(elip(.2, .2, .2, '#7a6a6c'), -.05, 1.5, .3));
      g.add(at(P.rotulo('TIENDA', 2.3, .62, '#3d3136', '#ffc93d'), 0, 2.72, 1.56), at(K.box(2.5, .8, .1, '#3d3136', { r: .3 }), 0, 2.72, 1.49));
      const kT = .9, co = Math.cos(s.ang), sn = Math.sin(s.ang), aW = (lx, ly, lz) => V3(s.x + (co * lx + sn * lz) * kT, TIENDA.y + .08 + ly * kT, s.z + (-sn * lx + co * lz) * kT);
      g.rotation.y = gf.rotation.y = s.ang; g.scale.setScalar(kT); gf.scale.setScalar(kT); est.add(at(g, s.x, TIENDA.y + .08, s.z)); F(at(gf, s.x, TIENDA.y + .08, s.z));
      { const p = aW(-.6, .95, -.3); pone('nar', { x: p.x, y: p.y, z: p.z, sx: .5 * kT, sy: .36 * kT, sz: .1, ry: s.ang }); }   // la boca de la fragua
      { const p = aW(-.6, 4.75, -1.0); emisor(p.x, p.y, p.z, { n: 3, alto: 4.5, dx: 1, dz: 0, tam: .5, vida: 3.6, c: '#e4dedf' }); }
      // puentecito de tablas del camino a la terraza, con barandas de cuerda
      const dT = Math.hypot(s.x - TIENDA.x, s.z - TIENDA.z), ux = (s.x - TIENDA.x) / dT, uz = (s.z - TIENDA.z) / dT, d0 = 1.5, d1 = dT - 3.0, yP = TIENDA.y + .06;
      { const tb = K.box(1.7, .14, f1(d1 - d0 + .5), C.madera, { r: .3 }); tb.rotation.y = s.ang; est.add(at(tb, TIENDA.x + ux * (d0 + d1) / 2, yP, TIENDA.z + uz * (d0 + d1) / 2)); }
      for (const sd of [1, -1]) { const a = V3(TIENDA.x + ux * (d0 + .3) - uz * sd * .8, yP, TIENDA.z + uz * (d0 + .3) + ux * sd * .8), b = V3(TIENDA.x + ux * d1 - uz * sd * .8, yP, TIENDA.z + uz * d1 + ux * sd * .8), m = a.clone().add(b).multiplyScalar(.5); m.y += .62; for (const p of [a, b]) F(tubo(p, p.clone().setY(yP + 1.0), .09, .08, '#a8744c', null, 6), at(bola(.12, '#a8744c', null, 0), p.x, yP + 1.05, p.z)); F(tubo(a.clone().setY(yP + .85), m, .04, .04, CREMA, null, 5), tubo(m, b.clone().setY(yP + .85), .04, .04, CREMA, null, 5)); }
    }
  }

  /* --- el diablillo de lava que roba monedas --- */
  let diablo = null;
  if (ROBO) {
    const s = sitio(ROBO, 4.3, { cam: 3.4, pref: (x, z) => afuera(x, z) < afuera(ROBO.x, ROBO.z) ? 50 : 0 });
    if (s) {
      terraza(s.x, s.z, 1.7, ROBO.y + .3);
      const g = new T.Group(), c1 = '#a32a1c', c2 = '#7d1f15', gw = { glow: 2, raw: 1 };
      g.add(at(elip(.42, .5, .4, c1, null, 2), 0, .66, 0), at(elip(.24, .27, .1, FUEGO, gw), 0, .6, .34), at(bola(.44, c1, null, 2), 0, 1.36, 0));
      for (const sx of [1, -1]) {
        const h = M(geo('cuerno', () => new T.ConeGeometry(.12, .42, 7)), CREMA); h.rotation.z = -sx * .5; g.add(at(h, sx * .3, 1.78, 0));
        g.add(at(bola(.115, FUEGO, gw, 1), sx * .17, 1.42, .37), at(bola(.05, '#3d1108', null, 0), sx * .17, 1.42, .47));
        const cj = K.box(.2, .05, .05, '#3d1108', { sharp: 1 }); cj.rotation.z = sx * .45; g.add(at(cj, sx * .17, 1.58, .4));
        g.add(tubo(V3(sx * .16, .28, 0), V3(sx * .2, 0, .05), .12, .1, c2, null, 6), at(elip(.16, .09, .22, c2), sx * .2, .06, .12));
        g.add(at(elip(.12, .16, .12, c1), sx * .5, 1.1, 0));
      }
      g.add(at(K.box(.34, .08, .05, '#ffffff', { sharp: 1 }), 0, 1.16, .41), tubo(V3(.4, .9, 0), V3(.62, .62, .25), .1, .09, c1, null, 6), tubo(V3(-.4, .95, 0), V3(-.7, 1.25, -.1), .1, .09, c1, null, 6));
      // el saco con monedas
      g.add(at(elip(.44, .5, .4, '#c9a26a', null, 2), -.78, .98, -.3), at(bola(.13, '#a57f4c'), -.72, 1.45, -.22), at(K.cyl(.17, .17, .05, C.oro), -.78, 1.0, .1));
      g.children[g.children.length - 1].rotation.x = PI / 2;
      // cola con llamita
      g.add(tubo(V3(0, .4, -.35), V3(.25, .5, -.75), .09, .07, c2, null, 6), tubo(V3(.25, .5, -.75), V3(.2, .95, -.95), .07, .05, c2, null, 6), at(elip(.13, .2, .13, FUEGO, gw), .2, 1.12, -.97));
      const f = MUNDO.fusionar(g); f.scale.setScalar(1.15); f.position.set(s.x, ROBO.y + .42, s.z); f.rotation.y = s.ang; vivo.add(f); diablo = { f, y: ROBO.y + .42, ang: s.ang };
      for (let i = 0; i < 4; i++) { const m = K.cyl(.17, .17, .05, C.oro, { gloss: 1 }); m.rotation.set(rr(-.3, .3), 0, rr(-.3, .3)); F(at(m, s.x + rr(-.9, .9), ROBO.y + .44, s.z + rr(-.9, .9))); }
    }
  }

  /* --- la cima: estrella dorada, braseros, banderines y el arco de entrada --- */
  let estrella = null;
  {
    const eC = arista(SP[SP.length - 1], CIMA), ang0 = Math.atan2(SP[SP.length - 1].z - VZ, SP[SP.length - 1].x - VX) * 180 / PI, aE = ang0 + 180;
    const [ex, ez] = polar(aE, 8.5), g = new T.Group(); let ey = alto(ex, ez); for (let a = 0; a < 6.28; a += .4) ey = Math.max(ey, alto(ex + Math.cos(a) * 1.9, ez + Math.sin(a) * 1.9));   // se apoya en lo más alto del borde
    g.add(at(K.cyl(2.0, 2.3, 1.2, CREMA), 0, .2, 0), at(K.cyl(1.35, 1.65, 1.2, CREMA), 0, 1.4, 0), at(K.cyl(2.3, 2.7, 5, '#5e4f52'), 0, -2.9, 0));   // con cimiento de piedra: el borde del cráter es angosto
    const gf = G(at(K.cyl(2.08, 2.08, .22, C.oro, { gloss: 1 }), 0, .86, 0), at(K.cyl(1.42, 1.42, .2, C.oro, { gloss: 1 }), 0, 2.02, 0), at(K.cyl(.5, .9, .8, C.oro, { gloss: 1 }), 0, 2.45, 0));
    est.add(at(g, ex, ey, ez)); F(at(gf, ex, ey, ez)); ocupa(ex, ez, 2.6);
    const st = M(ctx.estrellaGeo(2.25, .7), C.oro, { gloss: 1, glow: .35 }); st.castShadow = true; vivo.add(st); estrella = { st, x: ex, y: ey + 5.3, z: ez, vel: 1 };
    // braseros en el borde del cráter, con banderines entre uno y otro
    const br = [];
    for (const d of [-125, -82, -40, 40, 82, 125]) {
      const [x, z] = polar(aE + d, 8.3), y = alto(x, z);
      est.add(at(K.cyl(.36, .5, 3.0, '#6a5a5d'), x, y - .3, z), at(K.cyl(.68, .42, .45, '#3d3136'), x, y + 1.4, z)); pone('nar', { x, y: y + 1.6, z, sx: .5, sy: .14, sz: .5 }); llama(x, y + 1.55, z, .8); ocupa(x, z, .8); br.push(V3(x, y + 1.62, z));
      chispas(x, y + 1.8, z, 2, .5, 3);
    }
    const BAN = ['#e8364a', '#ffc93d', '#ffffff', '#3b5bdb'];
    for (let i = 0; i < br.length - 1; i++) {
      const a = br[i], b = br[i + 1]; if (i === 2) { cuerdaBanderas(a.clone().setY(a.y + .3), V3(ex, ey + 2.3, ez)); cuerdaBanderas(V3(ex, ey + 2.3, ez), b.clone().setY(b.y + .3)); continue; }
      cuerdaBanderas(a.clone().setY(a.y + .3), b.clone().setY(b.y + .3));
    }
    function cuerdaBanderas(a, b) {
      const n = 7; let prev = a;
      for (let i = 1; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * PI) * .7 - .0; F(tubo(prev, p, .035, .035, CREMA, null, 5)); if (i < n) { const f = M(geo('ban', () => new T.ConeGeometry(.24, .5, 3).rotateX(PI)), BAN[i % 4]); f.scale.z = .2; f.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + PI / 2; F(at(f, p.x, p.y - .27, p.z)); } prev = p; }
    }
    for (const sd of [1, -1]) { const [x, z] = polar(aE + sd * 21, 8.6), y = alto(x, z) - .2, b = G(at(K.cyl(.1, .12, 4.6, '#ffffff'), 0, 2.3, 0), at(K.box(1.8, 1.05, .08, sd > 0 ? ROJO : C.oro, { r: .2 }), 1.0, 3.9, 0)); b.rotation.y = (-aE + 90) * PI / 180; est.add(at(b, x, y, z)); F(at(bola(.17, C.oro, { gloss: 1 }), x, y + 4.72, z)); }
    // arco de "LA CIMA" donde empieza el puente del cráter
    const q = alLado(eC, 3, 2.85, 1), q2 = alLado(eC, 3, 2.85, -1), p = eC.pts[3], ar = new T.Group(), ry = Math.atan2(q.tx, q.tz);
    const arF = new T.Group();
    // alto, para que la cámara que sigue al muñeco lo vea por debajo del travesaño
    for (const s of [1, -1]) { ar.add(at(K.cyl(.34, .44, 8.4, CREMA), s * 2.85, 2.8, 0)); arF.add(at(K.cyl(.48, .48, .3, C.oro, { gloss: 1 }), s * 2.85, 5.7, 0), at(bola(.44, C.oro, { gloss: 1 }), s * 2.85, 7.35, 0)); }
    const rot = P.rotulo('LA CIMA', 3.8, .78, '#e8364a', '#fff3c4'), rot2 = rot.clone(); rot2.rotation.y = PI;
    ar.add(at(K.box(6.6, 1.15, .46, ROJO, { r: .35 }), 0, 6.45, 0), at(rot, 0, 6.45, .24), at(rot2, 0, 6.45, -.24));
    arF.add(at(M(ctx.estrellaGeo(.75, .24), C.oro, { gloss: 1 }), 0, 7.7, 0));
    ar.rotation.y = arF.rotation.y = ry; est.add(at(ar, p.x, p.y, p.z)); F(at(arF, p.x, p.y, p.z)); ocupa(q.x, q.z, .8); ocupa(q2.x, q2.z, .8);
  }

  /* --- lava: el foso del cráter, las vetas de arriba y los ríos que bajan al mar --- */
  {
    // foso alrededor de la casilla de la cima
    const n = 56, r0 = 3.0, r1 = 6.1, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) { const a = i / n * PI * 2; pos.push(Math.cos(a) * r0, 0, Math.sin(a) * r0, Math.cos(a) * r1, 0, Math.sin(a) * r1); uv.push(0, a * 1.9, 1, a * 1.9); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } }
    const gF = new T.BufferGeometry(); gF.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gF.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); gF.setIndex(idx);
    raiz.add(at(new T.Mesh(gF, ctx.flujo({ a: '#ff4310', b: '#ffd84a', espuma: '#7a1c08', vel: .5, bandas: 3, brillo: 2.3, orilla: .12, doble: 1 })), VX, 46.5, VZ));
    const ang0 = Math.atan2(SP[SP.length - 1].z - VZ, SP[SP.length - 1].x - VX) * 180 / PI;
    for (const d of [88, 272]) { const [x, z] = polar(ang0 + d, 4.5); emisor(x, 46.9, z, { n: 8, alto: 30, dx: 10, dz: -4, tam: 2.0, vida: 10, c: '#d6ccca', c2: '#b3a8a9', pulso: 1 }); chispas(x, 46.8, z, 7, 1.6, 9); }
    chispas(VX, 46.6, VZ, 6, 5, 7);
    // vetas: del borde del cráter hasta poco antes del camino
    const espR = g => { const t = ((213 - g) % 360 + 360) % 360 / 270; return t > 1 ? 0 : 23.9 - 14.3 * t; };
    for (const g of [190, 172, 148, 104, 70, 26]) {
      const [x, z] = polar(g, 8.9), pts = baja(x, z, { cam: 3.9, max: 30 }); if (pts.length < 4) continue;
      lava(pts, .7, 1.0); boca(x, z, .7); const f = pts[pts.length - 1]; boca(f[0], f[1], .8);
    }
    // ríos: nacen debajo del camino (o en el borde, del lado norte) y bajan hasta el mar
    const rios = [[104, 0, .3], [70, 0, .3], [26, 0, .3], [-8, 0, .3], [-36, 0, .3], [250, 9.6, .3], [281, 13, .3]];
    for (const [g, rIni, yFin] of rios) {
      const r = rIni || espR(g) + 4.6, [x, z] = polar(g, r), pts = baja(x, z, { cam: 3.4, yFin, max: 150 }); if (pts.length < 6) continue;
      lava(pts, 1.5, 3.0); boca(x, z, 1.15); chispas(x, alto(x, z) + .4, z, 2, .8, 4);
      const f = pts[pts.length - 1], fy = alto(f[0], f[1]);
      if (fy < 1) { emisor(f[0], .4, f[1], { n: 3, alto: 9, dx: 2, dz: -1, tam: 1.4, vida: 5, c: '#ffffff' }); for (let i = 0; i < 6; i++) { const a = rr(0, 6.28), d = rr(1, 3.4); pone('roca', { x: f[0] + Math.cos(a) * d, y: -.15, z: f[1] + Math.sin(a) * d, sx: rr(.8, 1.6), sy: rr(.4, .7), sz: rr(.8, 1.6), ry: rr(0, 3), c: pick(BAS) }); } }
      else { for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; pone('roca', { x: f[0] + Math.cos(a) * 2.2, y: fy + .1, z: f[1] + Math.sin(a) * 2.2, sx: rr(.8, 1.2), sy: rr(.5, .8), sz: rr(.8, 1.2), ry: rr(0, 3), c: pick(BAS) }); } pone('nar', { x: f[0], y: fy + .12, z: f[1], sx: 1.9, sy: .16, sz: 1.9 }); }
    }
  }

  /* --- la espiral: cerca de cuerda y antorchas del lado de afuera; basalto, tótems y fumarolas del lado del cráter --- */
  {
    const es = []; let ant = S0; SP.forEach(n => { es.push(arista(ant, n)); ant = n; });
    let j = 0, nPoste = 0;
    for (const e of es) for (let i = 0; i < e.pts.length - 1; i++, j++) {
      const p = e.pts[i], a1 = alLado(e, i, 3, 1), sOut = afuera(a1.x, a1.z) > afuera(p.x, p.z) ? 1 : -1;
      if (j % 5 === 0) { const q = alLado(e, i, 2.75, sOut); if (!choca(q.x, q.z, .3) && dCam(q.x, q.z) > 2.55) { nPoste++; if (nPoste % 4 === 2) { pone('antorcha', { x: q.x, y: p.y, z: q.z }); llama(q.x, p.y + 2.5, q.z, .62); chispas(q.x, p.y + 2.8, q.z, 1, .3, 2.2); } pone('poste', { x: q.x, y: p.y, z: q.z, c: '#a8744c', lado: sOut, e, cuerda: CREMA }); } }
      if (j % 14 === 6) { const q = alLado(e, i, rr(5.6, 7.6), -sOut); if (!choca(q.x, q.z, 1.6)) columnas(q.x, q.z, 6 + Math.floor(rnd() * 4), rr(2.6, 4.6), rr(.5, .68)); }
      if (j % 14 === 13) { const q = alLado(e, i, rr(4.3, 6), -sOut); if (!choca(q.x, q.z, 1)) { if (rnd() < .5) { espinas(q.x, q.z, 4, 2.4); ocupa(q.x, q.z, 1); } else { piedraBrasa(q.x, q.z, rr(1, 1.5)); ocupa(q.x, q.z, 1.2); } } }
      if (j % 22 === 10) { const q = alLado(e, i, 3.25, -sOut); if (!choca(q.x, q.z, .6) && dCam(q.x, q.z) > 2.9) { const ry = Math.atan2(p.x - q.x, p.z - q.z); pone('totem', { x: q.x, y: q.y - .5, z: q.z, ry }); for (const s of [1, -1]) pone('nar', { x: q.x + Math.sin(ry) * .5 + Math.cos(ry) * s * .2, y: q.y + 1.55, z: q.z + Math.cos(ry) * .5 - Math.sin(ry) * s * .2, s: .1 }); ocupa(q.x, q.z, .7); } }
      if (j % 30 === 20) { const q = alLado(e, i, 4.2, -sOut); if (!choca(q.x, q.z, .8)) { pone('basalto', { x: q.x, y: q.y - .8, z: q.z, sx: .55, sy: 1.5, sz: .55, c: BAS[2] }); pone('nar', { x: q.x, y: q.y + .7, z: q.z, sx: .32, sy: .1, sz: .32 }); emisor(q.x, q.y + .8, q.z, { n: 2, alto: 4.2, dx: .6, dz: .3, tam: .6, vida: 3, c: '#ffffff' }); ocupa(q.x, q.z, .8); } }
      if (j % 9 === 4) { const q = alLado(e, i, rr(3, 4.6), sOut); if (!choca(q.x, q.z, .6) && rnd() < .6) pone('roca', { x: q.x, y: q.y + .1, z: q.z, sx: rr(.5, .9), sy: rr(.35, .6), sz: rr(.5, .9), ry: rr(0, 3), c: pick(BAS) }); }
    }
    // dos tótems guardianes al empezar la subida (el de afuera, sobre un pedestal de basalto)
    { const e = es[0], i = Math.min(5, e.pts.length - 2), p = e.pts[i]; for (const s of [1, -1]) { const q = alLado(e, i, 3.35, s), ry = Math.atan2(e.pts[0].x - q.x, e.pts[0].z - q.z), yT = Math.max(q.y, p.y - .2) - .3; if (q.y < yT - .2) pone('basaltoL', { x: q.x, y: q.y - 1, z: q.z, sx: .85, sy: yT + .32 - (q.y - 1), sz: .85, ry: rr(0, 1), c: BAS[1] }); pone('totem', { x: q.x, y: yT, z: q.z, ry, s: 1.15 }); for (const d of [1, -1]) pone('nar', { x: q.x + Math.sin(ry) * .58 + Math.cos(ry) * d * .23, y: yT + 2.36, z: q.z + Math.cos(ry) * .58 - Math.sin(ry) * d * .23, s: .115 }); ocupa(q.x, q.z, .8); } }
  }

  /* --- las laderas: basalto, obsidiana, árboles quemados, piedras con brasa y un fósil --- */
  {
    const vol = (x, z) => ter.bio(x, z) === 5 && dCam(x, z) > 5.5, caja = [34, 112, -102, -10];
    for (let i = 0, ok = 0; i < 900 && ok < 46; i++) { const x = rr(caja[0], caja[1]), z = rr(caja[2], caja[3]); if (!vol(x, z) || alto(x, z) < 2 || !libre(x, z, 2)) continue; columnas(x, z, 5 + Math.floor(rnd() * 5), rr(1.6, 4.4), rr(.5, .75)); ok++; }
    for (let i = 0, ok = 0; i < 600 && ok < 34; i++) { const x = rr(caja[0], caja[1]), z = rr(caja[2], caja[3]); if (!vol(x, z) || alto(x, z) < 3 || !libre(x, z, 1.2)) continue; espinas(x, z, 3 + Math.floor(rnd() * 3), rr(1.8, 3.2)); ocupa(x, z, 1.1); ok++; }
    for (let i = 0, ok = 0; i < 600 && ok < 30; i++) { const x = rr(caja[0], caja[1]), z = rr(caja[2], caja[3]); if (!vol(x, z) || alto(x, z) < 3 || !libre(x, z, 1.3)) continue; piedraBrasa(x, z, rr(1, 1.9)); ocupa(x, z, 1.3); ok++; }
    for (let i = 0, ok = 0; i < 600 && ok < 26; i++) { const x = rr(caja[0], caja[1]), z = rr(caja[2], caja[3]), y = alto(x, z); if (!vol(x, z) || y < 4 || y > 36 || !libre(x, z, 1.2)) continue; pone('seco' + (ok % 2), { x, y: y - .3, z, ry: rr(0, 6.28), s: rr(.9, 1.5) }); if (ok % 3 === 0) pone('nar', { x, y: y + .1, z, sx: .5, sy: .08, sz: .5 }); ocupa(x, z, 1); ok++; }
    // columnas de basalto en el mar, al norte y al este
    for (const [g, r] of [[262, 47], [300, 45], [318, 44], [340, 43], [15, 41], [62, 40], [233, 50]]) { const [x, z] = polar(g, r); if (alto(x, z) < .2) columnas(x, z, 7, rr(3, 6.5), rr(.7, 1)); }
    // fósil: costillar y cráneo, junto a la entrada
    const fs = sitio(S0, 8.2, { cam: 6.2, pref: (x, z) => (z > S0.z ? 20 : 0) + (x < S0.x ? 10 : 0) });
    if (fs) {
      const g = new T.Group(), h2 = '#e3d8bd';
      for (let i = 0; i < 7; i++) { const z = -3 + i, y = 1.5 + .45 * Math.sin(i / 6 * PI); g.add(at(bola(.3, i % 2 ? HUESO : h2, null, 1), 0, y, z)); if (i > 0 && i < 6) for (const s of [1, -1]) { const k = 1 - Math.abs(i - 3) * .12, a = V3(0, y, z), b = V3(s * 1.0 * k, y + .3, z), c = V3(s * 1.55 * k, y - .55, z), d = V3(s * 1.25 * k, -.3, z + .1); g.add(tubo(a, b, .15, .13, HUESO, null, 6), tubo(b, c, .13, .11, HUESO, null, 6), tubo(c, d, .11, .07, HUESO, null, 6)); } }
      g.add(at(elip(.62, .52, .8, HUESO, null, 2), 0, 1.5, 4.0), at(elip(.42, .3, .6, HUESO, null, 1), 0, 1.3, 4.9), at(bola(.17, '#3d3136', null, 0), .36, 1.62, 4.25), at(bola(.17, '#3d3136', null, 0), -.36, 1.62, 4.25));
      for (const s of [1, -1]) { const hn = M(geo('cuerno', () => new T.ConeGeometry(.12, .42, 7)), h2); hn.scale.setScalar(1.8); hn.rotation.x = -.5; g.add(at(hn, s * .4, 2.1, 3.8)); }
      g.scale.setScalar(1.5); g.rotation.y = fs.ang + 1.2; F(at(g, fs.x, fs.y - .2, fs.z)); ocupa(fs.x, fs.z, 5);
    }
  }

  /* ================================================================== */
  /* ARMAR LAS MALLAS                                                    */
  /* ================================================================== */
  // moldes de piezas repetidas (una malla cada uno)
  moldes.farol = G(tubo(V3(0, -.7, 0), V3(0, 2.3, 0), .09, .07, '#5a3a3a', null, 6), tubo(V3(0, 2.25, 0), V3(.78, 2.42, 0), .05, .045, '#5a3a3a', null, 5), at(bola(.11, C.oro, null, 0), 0, 2.36, 0), at(M(geo('tapa', () => new T.CylinderGeometry(.17, .17, .07, 8)), C.oro), .78, 2.2, 0), at(M(geo('tapa', () => 0), C.oro), .78, 1.44, 0), tubo(V3(.78, 2.42, 0), V3(.78, 2.2, 0), .02, .02, '#5a3a3a', null, 4), at(M(geo('borla', () => new T.ConeGeometry(.06, .3, 5).rotateX(PI)), ROJO), .78, 1.26, 0));
  moldes.poste = G(tubo(V3(0, -1.7, 0), V3(0, 1.05, 0), .14, .12, '#ffffff', null, 7), at(M(BAJA(), '#ffffff'), 0, 1.12, 0)); moldes.poste.children[1].scale.setScalar(.19);
  moldes.antorcha = G(tubo(V3(0, 1.0, 0), V3(0, 2.3, 0), .09, .08, '#6b4a34', null, 6), at(M(geo('copa', () => new T.CylinderGeometry(.3, .16, .3, 8)), '#3d3136'), 0, 2.4, 0));
  moldes.totem = G(at(M(geo('tt1', () => new T.CylinderGeometry(.5, .56, 1.1, 9)), '#5e4f52'), 0, .55, 0), at(M(geo('tt2', () => new T.CylinderGeometry(.56, .5, 1.1, 9)), '#7a6a6c'), 0, 1.65, 0), at(K.box(1.0, .16, .3, '#4b3c40', { sharp: 1 }), 0, 1.98, .4), at(K.box(.6, .2, .12, '#3d3136', { sharp: 1 }), 0, 1.3, .5), at(K.box(.14, .12, .1, '#ffffff', { sharp: 1 }), -.15, 1.33, .54), at(K.box(.14, .12, .1, '#ffffff', { sharp: 1 }), .15, 1.33, .54), at(M(geo('tt3', () => new T.CylinderGeometry(.34, .5, .3, 9)), '#4b3c40'), 0, 2.33, 0), at(K.box(.22, .5, .26, '#6a5a5d', { sharp: 1 }), 0, 1.65, .5));
  for (let v = 0; v < 2; v++) { const g = new T.Group(), c = '#2f2529', top = V3(v ? .3 : -.2, 2.6, .1); g.add(tubo(V3(0, -.4, 0), V3(v ? .2 : -.15, 1.3, 0), .26, .19, c), tubo(V3(v ? .2 : -.15, 1.3, 0), top, .19, .12, c), tubo(top, V3(top.x + .9, 3.5, .3), .12, .05, c, null, 5), tubo(top, V3(top.x - .7, 3.7, -.3), .12, .05, c, null, 5), tubo(V3(v ? .2 : -.15, 1.3, 0), V3(-.9 + v * 1.9, 2.2, .4), .12, .05, c, null, 5)); moldes['seco' + v] = g; }
  for (const k in moldes) for (const p of L[k] || []) { const c = moldes[k].clone(); if (p.c) c.traverse(m => { if (m.isMesh) m.material = K.mat(p.c); }); c.rotation.y = p.ry || 0; if (p.s) c.scale.setScalar(p.s); F(at(c, p.x, p.y, p.z)); }
  // cuerdas entre postes seguidos de la misma arista
  { const ps = L.poste || []; for (let i = 1; i < ps.length; i++) { const a = ps[i - 1], b = ps[i]; if (a.e !== b.e && Math.hypot(a.x - b.x, a.z - b.z) > 3.4) continue; if (a.lado !== b.lado || Math.hypot(a.x - b.x, a.z - b.z) > 3.4) continue; const A = V3(a.x, a.y + .86, a.z), B = V3(b.x, b.y + .86, b.z), m = A.clone().add(B).multiplyScalar(.5); m.y -= .2; F(tubo(A, m, .05, .05, b.cuerda || '#ffffff', null, 5), tubo(m, B, .05, .05, b.cuerda || '#ffffff', null, 5)); } }

  const mate = K.mat('#ffffff', { mate: 1 }), brillo = (c, e, i) => new T.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: i, roughness: .5 });
  inst(ICO(0), mate, L.roca);
  inst(ICO(1), K.mat('#ffffff'), L.blanco, { color: false });
  inst(ICO(1), brillo('#ff6a5a', '#ff2a1a', 1.5), L.rojo, { color: false, recibe: false });
  inst(BAJA(), brillo('#ffd6e0', '#ff7a9c', 1.1), L.rosa, { color: false, recibe: false });
  inst(BAJA(), new T.MeshBasicMaterial({ color: new T.Color(2.6, .95, .2) }), L.nar, { color: false, recibe: false });
  const HEX = geo('hex', () => { const P6 = [], pos = []; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; P6.push([Math.cos(a), Math.sin(a)]); } const v = (i, y) => [P6[i % 6][0], y, P6[i % 6][1]], tri = (a, b, c) => pos.push(...a, ...b, ...c); for (let i = 0; i < 6; i++) { tri(v(i, 0), v(i, 1), v(i + 1, 1)); tri(v(i, 0), v(i + 1, 1), v(i + 1, 0)); } for (let i = 1; i < 5; i++) tri(v(0, 1), v(i + 1, 1), v(i, 1)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; });
  inst(HEX, mate, L.basalto, { sombra: true }); inst(HEX, mate, L.basaltoL);
  inst(BLOQUE(), K.mat('#ffffff'), L.bloque, { sombra: true });
  for (const v of [0, 1]) if (L['arbol' + v]) { const f = MUNDO.fusionar(arbol(1, 1)).children[0]; inst(f.geometry, f.material, L['arbol' + v]); }
  inst(geo('esp', () => { const g = new T.ConeGeometry(1, 1, 5).toNonIndexed(); g.translate(0, .5, 0); g.computeVertexNormals(); return g; }), K.mat('#ffffff', { gloss: 1 }), L.obs);
  inst(geo('tallo', () => new T.CylinderGeometry(.08, .13, .42, 5, 1, true).translate(0, .21, 0)), mate, L.hongo, { color: false });
  inst(geo('gorro', () => new T.SphereGeometry(.38, 8, 3, 0, PI * 2, 0, PI / 2).scale(1, .72, 1).translate(0, .36, 0)), brillo('#ffffff', '#ff1028', .75), L.hongo, { recibe: false });

  // telarañas
  if (tela.pos.length) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tela.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(tela.nor, 3)); g.setIndex(tela.idx);
    raiz.add(new T.Mesh(g, new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#a9b4ee', emissiveIntensity: .6, side: T.DoubleSide })));
    const gv = new T.BufferGeometry(); gv.setAttribute('position', new T.Float32BufferAttribute(velo.pos, 3)); gv.setIndex(velo.idx);
    const mv = new T.Mesh(gv, new T.MeshBasicMaterial({ color: '#e6ebff', transparent: true, opacity: .17, side: T.DoubleSide, depthWrite: false })); mv.renderOrder = 2; raiz.add(mv);
  }
  // lava
  if (lavaG.pos.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(lavaG.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(lavaG.uv, 2)); g.setIndex(lavaG.idx); raiz.add(new T.Mesh(g, mLava)); }

  // arañas chicas y sus hilos
  const mAra = ARA.map((lista, v) => { if (!lista.length) return null; const f = MUNDO.fusionar(arana(v ? { c: AZUL, c2: ROJO } : {}).g).children[0], im = new T.InstancedMesh(f.geometry, f.material, lista.length); lista.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = false; im.frustumCulled = false; raiz.add(im); return im; });
  const mHilos = colg.length ? new T.InstancedMesh(hiloGeo, hiloMat, colg.length) : null; if (mHilos) { mHilos.frustumCulled = false; raiz.add(mHilos); }
  function mueveColg(t) {
    if (!mHilos) return;
    colg.forEach((c, k) => { const Lh = c.largo + c.amp * Math.sin(t * c.vel + c.fase); dm.position.set(c.x, c.yTop - Lh, c.z); dm.rotation.set(0, Math.sin(t * .4 + c.fase) * 1.1, 0); dm.scale.setScalar(c.s); dm.updateMatrix(); mAra[c.v].setMatrixAt(c.i, mA.multiplyMatrices(dm.matrix, CUELGA)); dm.position.set(c.x, c.yTop, c.z); dm.rotation.set(0, 0, 0); dm.scale.set(1, Lh, 1); dm.updateMatrix(); mHilos.setMatrixAt(k, dm.matrix); });
    mAra.forEach(m => { if (m) m.instanceMatrix.needsUpdate = true; }); mHilos.instanceMatrix.needsUpdate = true;
  }
  mueveColg(0);
  // lo fino: una malla por región y clase de material, sin sombra; de lejos se deja de dibujar
  fino.forEach(g => { g.traverse(m => { if (m.isMesh) m.castShadow = false; }); const f = MUNDO.fusionar(g); f.children.forEach(m => { m.geometry.computeBoundingSphere(); m.userData.lim = 190; }); raiz.add(f); });

  /* ---------- lo que se mueve ---------- */
  // humo y vapor: copos de tres bolas, macizos como de juguete
  const copo = MUNDO.fusionar(G(bola(1, '#ffffff'), at(bola(.72, '#ffffff'), .8, .22, .12), at(bola(.62, '#ffffff'), -.62, .3, -.42))).children[0].geometry;
  const mHumo = HUMO.length ? new T.InstancedMesh(copo, new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#5c5560', emissiveIntensity: 1 }), HUMO.length) : null;
  if (mHumo) { HUMO.forEach((h, i) => mHumo.setColorAt(i, col.set(i % 2 && h.o.c2 ? h.o.c2 : h.o.c || '#ffffff'))); mHumo.frustumCulled = false; mHumo.userData.siempre = true; vivo.add(mHumo); }
  const mAsc = ASCUAS.length ? new T.InstancedMesh(ICO(0), new T.MeshBasicMaterial({ color: new T.Color(3.2, 1.3, .3) }), ASCUAS.length) : null;
  if (mAsc) { mAsc.frustumCulled = false; mAsc.userData.siempre = true; vivo.add(mAsc); }
  const LL = L.llama || [], mLlama = LL.length ? new T.InstancedMesh(geo('llama', () => new T.LatheGeometry([[0, 0], [.34, .18], [.42, .5], [.26, .95], [0, 1.5]].map(p => new T.Vector2(p[0], p[1])), 8)), new T.MeshBasicMaterial({ color: new T.Color(2.7, 1.1, .22) }), LL.length) : null;
  if (mLlama) { mLlama.frustumCulled = false; mLlama.userData.siempre = true; vivo.add(mLlama); }

  /* ---------- efectos de las casillas ---------- */
  let ahora = 0; const activos = [];
  const lanza = (dur, tick, fin) => { activos.push({ t0: ahora, dur, tick, fin }); return dur; };
  const sal = k => { const s = 1.70158; k -= 1; return k * k * ((s + 1) * k + s) + 1; };   // llega pasándose un poquito
  // telaraña: baja una araña por su hilo y cae una red sobre la casilla
  {
    const A = arana({ det: 1 }); A.g.rotation.x = PI / 2; A.g.position.set(0, -1.2, -.72);
    const sp = MUNDO.fusionar(G(A.g)), hl = new T.Mesh(hiloGeo, hiloMat), red = { pos: [], nor: [], idx: [] };
    const pt = (th, ph) => V3(Math.sin(ph) * Math.cos(th) * 1.75, Math.cos(ph) * 2.6, Math.sin(ph) * Math.sin(th) * 1.75);
    for (let i = 0; i < 8; i++) { const th = i / 8 * PI * 2; for (let k = 0; k < 5; k++) { const a = pt(th, k / 5 * PI / 2), b = pt(th, (k + 1) / 5 * PI / 2); tira(a, b, .09, V3(Math.cos(th), .3, Math.sin(th)).normalize(), red); } for (const ph of [.5, .95, 1.4, PI / 2]) { const a = pt(th, ph), b = pt(th + PI / 4, ph); tira(a, b, .08, a.clone().add(b).normalize(), red); } }
    const gr = new T.BufferGeometry(); gr.setAttribute('position', new T.Float32BufferAttribute(red.pos, 3)); gr.setAttribute('normal', new T.Float32BufferAttribute(red.nor, 3)); gr.setIndex(red.idx);
    const net = new T.Mesh(gr, new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#b9c2f5', emissiveIntensity: .7, side: T.DoubleSide }));
    [sp, hl, net].forEach(o => { o.visible = false; o.frustumCulled = false; o.userData.siempre = true; o.traverse(m => { m.castShadow = false; }); vivo.add(o); });
    ctx.efecto('telarana', n => {
      const y0 = n.y + .34, top = y0 + 12; [sp, hl, net].forEach(o => { o.visible = true; }); net.position.set(n.x, y0, n.z); net.scale.setScalar(.001); sp.scale.setScalar(1.05);
      return lanza(3.1, k => {
        const kb = ss(0, .75, k), sube = ss(2.35, 3.05, k), h = 12 - 8.6 * sal(Math.min(1, kb)) + 8.6 * sube * sube, y = y0 + h + Math.sin(k * 9) * .08 * (1 - sube);
        sp.position.set(n.x, y, n.z); sp.rotation.y = Math.sin(k * 5) * .5 + k * .6; hl.position.set(n.x, top, n.z); hl.scale.set(1, Math.max(.01, top - y), 1);
        const e = k < .55 ? 0 : k < 1.0 ? sal((k - .55) / .45) : k < 2.3 ? 1 + Math.sin(k * 11) * .03 : Math.max(0, 1 - (k - 2.3) / .45); net.scale.set(Math.max(.001, e), Math.max(.001, e * (k < 2.3 ? 1 : .6 + .4 * e)), Math.max(.001, e)); net.rotation.y = k * .35;
      }, () => { [sp, hl, net].forEach(o => { o.visible = false; }); });
    });
  }
  // lava: un géiser junto a la casilla
  {
    const NB = 14, colm = new T.Mesh(new T.CylinderGeometry(.42, .7, 1, 10, 4, true).translate(0, .5, 0), ctx.flujo({ a: '#ff4310', b: '#ffd84a', espuma: '#ff4310', vel: 9, bandas: 7, brillo: 2.3, orilla: .001, doble: 1 }));
    const blobs = new T.InstancedMesh(ICO(1), new T.MeshBasicMaterial({ color: new T.Color(3, 1.2, .25) }), NB), luz = new T.Mesh(new T.CircleGeometry(1, 20).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: new T.Color(2.6, .9, .15), transparent: true, opacity: .8, depthWrite: false }));
    const bs = []; for (let i = 0; i < NB; i++) bs.push({ a: rr(0, 6.28), v: rr(1.6, 3.6), up: rr(6, 9.5), t: i < NB / 2 ? .35 : 1.0 + rr(0, .25), s: rr(.16, .3) });
    [colm, blobs, luz].forEach(o => { o.visible = false; o.frustumCulled = false; o.userData.siempre = true; vivo.add(o); });
    ctx.efecto('lava', n => {
      const q = [1, -1].map(s => ctx.lado(n, 2.25, s)).sort((a, b) => afuera(a.x, a.z) - afuera(b.x, b.z))[0], y0 = n.y + .16;
      [colm, blobs, luz].forEach(o => { o.visible = true; }); colm.position.set(q.x, y0, q.z); luz.position.set(q.x, y0 + .04, q.z);
      return lanza(2.9, k => {
        const h = k < .3 ? 0 : k < .7 ? sal((k - .3) / .4) : k < 1.7 ? 1 + Math.sin(k * 14) * .06 : Math.max(0, 1 - (k - 1.7) / .7);
        colm.scale.set(.75 + .25 * h, Math.max(.01, h * 5.2), .75 + .25 * h); luz.scale.setScalar(.4 + 1.5 * Math.min(1, k / .35) * (k < 2.2 ? 1 : Math.max(0, 1 - (k - 2.2) / .6))); luz.material.opacity = .8 * (k < 2.2 ? 1 : Math.max(0, 1 - (k - 2.2) / .6));
        bs.forEach((b, i) => { const t = k - b.t, vivoB = t > 0 && t < 1.5, x = q.x + Math.cos(b.a) * b.v * t, z = q.z + Math.sin(b.a) * b.v * t, y = y0 + 1 + b.up * t - 7.5 * t * t; dm.position.set(x, Math.max(y0, y), z); dm.rotation.set(0, 0, 0); dm.scale.setScalar(vivoB && y > y0 - .2 ? b.s * (1 - t / 1.6) : .0001); dm.updateMatrix(); blobs.setMatrixAt(i, dm.matrix); }); blobs.instanceMatrix.needsUpdate = true;
      }, () => { [colm, blobs, luz].forEach(o => { o.visible = false; }); });
    });
  }
  // cima: fuegos artificiales y confeti dorado
  {
    const NF = 6, PF = 34, fu = new T.InstancedMesh(ICO(0), new T.MeshBasicMaterial({ color: '#ffffff' }), NF * PF), NC = 150, cf = new T.InstancedMesh(new T.PlaneGeometry(.26, .16), new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide }), NC);
    const CF = [[3, 2.2, .5], [3, .5, .5], [2.6, 2.6, 2.6], [.5, 2.2, 3], [3, .8, 2.2], [1, 3, 1.2]], dirs = [], cs = [];
    for (let i = 0; i < NF * PF; i++) { const u = rr(-1, 1), a = rr(0, 6.28), s = Math.sqrt(1 - u * u); dirs.push([s * Math.cos(a), u, s * Math.sin(a), rr(.75, 1.1)]); fu.setColorAt(i, col.setRGB(...CF[Math.floor(i / PF) % CF.length])); }
    for (let i = 0; i < NC; i++) { cs.push({ a: rr(0, 6.28), r: rr(.5, 6), h: rr(7, 12), v: rr(1.6, 2.6), g: rr(0, 6.28), w: rr(2, 5) }); cf.setColorAt(i, col.set(pick(['#ffc93d', '#ffe27a', '#ffffff', '#e8364a']))); }
    [fu, cf].forEach(o => { o.visible = false; o.frustumCulled = false; o.userData.siempre = true; vivo.add(o); });
    ctx.efecto('cima', n => {
      [fu, cf].forEach(o => { o.visible = true; }); if (estrella) estrella.vel = 6;
      const cen = []; for (let b = 0; b < NF; b++) { const a = b * 2.2 + .6, r = b % 2 ? 9 : 6.5; cen.push([n.x + Math.cos(a) * r, n.y + 9 + (b % 3) * 2.5, n.z + Math.sin(a) * r, b * .62]); }
      return lanza(5, k => {
        for (let i = 0; i < NF * PF; i++) { const c = cen[Math.floor(i / PF)], d = dirs[i], t = k - c[3], on = t > 0 && t < 1.7, e = on ? 1 - Math.pow(1 - Math.min(1, t / .9), 3) : 0, R = 5.6 * e * d[3]; dm.position.set(c[0] + d[0] * R, c[1] + d[1] * R - 1.6 * t * t * (on ? 1 : 0), c[2] + d[2] * R); dm.rotation.set(0, 0, 0); dm.scale.setScalar(on ? .4 * (1 - t / 1.7) + .05 : .0001); dm.updateMatrix(); fu.setMatrixAt(i, dm.matrix); } fu.instanceMatrix.needsUpdate = true;
        cs.forEach((c, i) => { const y = n.y + c.h - c.v * k, on = y > n.y + .2 && k < 4.8; dm.position.set(n.x + Math.cos(c.a) * c.r + Math.sin(k * 1.3 + c.g) * .5, y, n.z + Math.sin(c.a) * c.r + Math.cos(k * 1.1 + c.g) * .5); dm.rotation.set(k * c.w + c.g, k * c.w * .7, c.g); dm.scale.setScalar(on ? 1 : .0001); dm.updateMatrix(); cf.setMatrixAt(i, dm.matrix); }); cf.instanceMatrix.needsUpdate = true;
      }, () => { [fu, cf].forEach(o => { o.visible = false; }); if (estrella) estrella.vel = 1; });
    });
  }

  /* ---------- animación de cada cuadro ---------- */
  let giro = 0;
  anim((t, dt) => {
    ahora = t;
    for (let i = activos.length - 1; i >= 0; i--) { const e = activos[i], k = t - e.t0; if (k >= e.dur) { e.fin && e.fin(); activos.splice(i, 1); } else e.tick(k, dt); }
    if (reina) { reina.g.position.copy(reina.p0).addScaledVector(reina.n, Math.sin(t * 1.3) * .12); reina.patas.forEach((p, i) => { const s = i ? -1 : 1, w = Math.sin(t * 1.6) * s; p.rotation.y = w * .06; p.position.y = Math.max(0, w) * .05; }); }
    mueveColg(t);
    if (diablo) { const b = Math.abs(Math.sin(t * 2.6)); diablo.f.position.y = diablo.y + b * .16; diablo.f.rotation.y = diablo.ang + Math.sin(t * 1.3) * .35; diablo.f.rotation.z = Math.sin(t * 2.6) * .06; }
    if (estrella) { giro += dt * estrella.vel; estrella.st.position.set(estrella.x, estrella.y + Math.sin(t * 1.6) * .22, estrella.z); estrella.st.rotation.y = giro * .9; }
    if (mHumo) {
      const pulso = 1 + .35 * Math.pow(Math.max(0, Math.sin(t * .4)), 10);
      HUMO.forEach((h, i) => { const o = h.o, k = (t / o.vida + h.f) % 1, s = o.tam * h.k * (.4 + .75 * k) * Math.min(1, k * 8) * Math.min(1, (1 - k) * 2.6) * (o.pulso ? pulso : 1); dm.position.set(h.x + o.dx * k * k + Math.sin(t * .7 + i) * .35 * k, h.y + o.alto * k * (1.6 - .6 * k), h.z + o.dz * k * k + Math.cos(t * .6 + i * 2) * .35 * k); dm.rotation.set(0, i * 1.7 + t * .15, 0); dm.scale.setScalar(Math.max(.001, s)); dm.updateMatrix(); mHumo.setMatrixAt(i, dm.matrix); });
      mHumo.instanceMatrix.needsUpdate = true;
    }
    if (mAsc) { ASCUAS.forEach((a, i) => { const k = (t / a.vida + a.f) % 1, g = a.g + k * 5; dm.position.set(a.x + Math.cos(g) * a.r * (.4 + k), a.y + a.h * k, a.z + Math.sin(g) * a.r * (.4 + k)); dm.rotation.set(k * 9, k * 7, 0); dm.scale.setScalar(.11 * Math.min(1, k * 8) * (1 - k)); dm.updateMatrix(); mAsc.setMatrixAt(i, dm.matrix); }); mAsc.instanceMatrix.needsUpdate = true; }
    if (mLlama) { LL.forEach((f, i) => { dm.position.set(f.x, f.y, f.z); dm.rotation.set(Math.sin(t * 7 + f.f) * .1, f.f, Math.cos(t * 6 + f.f) * .1); dm.scale.set(f.s * (1 + .12 * Math.sin(t * 11 + f.f)), f.s * (1 + .22 * Math.sin(t * 9 + f.f * 2)), f.s * (1 + .12 * Math.cos(t * 10 + f.f))); dm.updateMatrix(); mLlama.setMatrixAt(i, dm.matrix); }); mLlama.instanceMatrix.needsUpdate = true; }
  });

  /* ---------- lugares para la cámara ---------- */
  ctx.lugar('volcan', { x: 58, z: -62, d: 118, az: 2.5, el: .5 });
  ctx.lugar('aranas', { x: 31, z: -74, d: 42, az: -.3, el: .45, dy: 4 });
  ctx.lugar('crater', { x: VX, z: VZ, d: 30, az: 2.3, el: .5, dy: 1 });
  ctx.lugar('cima', { x: VX, z: VZ, d: 21, az: Math.atan2(SP[SP.length - 1].x - VX, SP[SP.length - 1].z - VZ) + .55, el: .36, dy: 3.4 });
});
