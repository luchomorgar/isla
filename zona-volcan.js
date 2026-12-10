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
  const S0 = N[tab.entradaVolcan], CIMA = N[tab.cima], SP = tab.SP, PUERTA = N[tab.puertas && tab.puertas[2] != null ? tab.puertas[2] : tab.cruces[2].n];   // la entrada de la quebrada (antes una puerta, ahora el cruce del atajo)
  const X1 = N[tab.X1 != null ? tab.X1 : PUERTA.next[0]], QC0 = N[X1.next[0]], QL0 = N[X1.next[1]] || (tab.C3 || [X1]).reduce((a, b) => Math.hypot(b.x - 42.5, b.z + 58) < Math.hypot(a.x - 42.5, a.z + 58) ? b : a), QC1 = N[QC0.next[0]], X2 = N[tab.X2 != null ? tab.X2 : QC1.next[0]], TELA2 = N[X2.next[0]];
  // los tramos de camino del fin de la quebrada al pie de la espiral (de X2 a S0)
  const Q2E = (() => { const l = []; for (let n = X2; n && n !== S0 && l.length < 6; n = N[n.next[0]]) { const a = tab.E[n.id + '>' + n.next[0]]; if (a) l.push(a); } return l; })();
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
    const tw = { c, n, u, v, R, pt: (f, a) => c.clone().addScaledVector(u, Math.cos(a) * R * f).addScaledVector(v, Math.sin(a) * R * f) };
    TELAS.push(tw); return tw;
  }
  const TELAS = [];   // todas las telarañas redondas (por ellas corretean las arañitas)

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
  // Con `tope` el pilar se queda en un tocón de esa altura (para los que tapaban al muñeco): gasta los mismos números al azar, así lo demás no se mueve
  function ponPilar(x, z, h, w, gorro = true, tope = 0) {
    const yb = alto(x, z), g = dCam(x, z) < 10 ? new T.Group() : null, hT = tope ? Math.min(h, tope) : h; let y = -.8;
    while (y < h) {
      const hh = Math.min(h - y, rr(2.4, 3.6)) + .35, ww = w * (1 - .55 * Math.max(0, y) / h), sx = ww * rr(.9, 1.1), sz = ww * rr(.9, 1.1), ry = rr(0, 1.5), ox = rr(-.12, .12) * w, oz = rr(-.12, .12) * w, c = pick(ROCA), h2 = tope ? Math.min(hh, tope - y) : hh;
      if (h2 > .3) { if (g) { const b = M(BLOQUE(), c); b.scale.set(sx, h2, sz); b.rotation.y = ry; g.add(at(b, ox, y + h2 / 2, oz)); } else pone('bloque', { x: x + ox, y: yb + y + h2 / 2, z: z + oz, sx, sy: h2, sz, ry, c }); }
      y += hh - .35;
    }
    if (g) est.add(at(g, x, yb, z));
    if (gorro) pone('blanco', { x, y: yb + hT + .05, z, sx: w * .36, sy: .22, sz: w * .36 });
    return V3(x, yb + hT, z);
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
  const mFoso = ctx.flujo({ a: '#ff4310', b: '#ffd84a', espuma: '#7a1c08', vel: .5, bandas: 3, brillo: 2.3, orilla: .12, doble: 1 });   // la lava del foso del cráter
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
      if (i > 1 && i < n - 1) LAVP.push([p[0], Math.max(alto(p[0], p[1]), -.05) + .32, p[1], w]);
    }
    return d;
  }
  const LAVP = [];   // puntos del centro de la lava (para las burbujas y las chispas)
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
    if (X1.next.length > 1) {   // (ya no: los postes de los cruces los pone mundo.js)
    const fx = (QC0.x + QL0.x + X1.x) / 3, fz = (QC0.z + QL0.z + X1.z) / 3; let p = { x: fx, z: fz }, mejor = 1e9;
    for (let dx = -3; dx <= 3; dx += .5) for (let dz = -3; dz <= 3; dz += .5) { const x = fx + dx, z = fz + dz, d = Math.hypot(x - X1.x, z - X1.z); if (dCam(x, z) >= 2.9 && d < mejor) { mejor = d; p = { x, z }; } }
    const g = new T.Group(), mira = Math.atan2(X1.x - p.x, X1.z - p.z);
    g.add(at(K.cyl(.11, .14, 3.0, '#5a3a3a'), 0, 1.5, 0), at(bola(.2, ROJO, null, 1), 0, 3.1, 0));
    const flecha = (txt, y, s, bg, fg) => { const f = new T.Group(); f.add(K.box(2.3, .66, .14, bg, { r: .3 }), at(P.rotulo(txt, 2.0, .5, bg, fg), 0, 0, .08)); const pt = K.box(.5, .5, .13, bg, { r: .2 }); pt.rotation.z = PI / 4; f.add(at(pt, s * 1.2, 0, 0)); f.position.set(s * .75, y, .1); f.rotation.y = -s * .22; return f; };
    const izq = ((QC0.x - p.x) * Math.cos(mira) - (QC0.z - p.z) * Math.sin(mira)) > 0 ? 1 : -1;   // de qué lado queda el atajo visto desde la casilla
    g.add(flecha('ATAJO', 2.55, izq, '#e8364a', '#ffffff'), flecha('CAMINO LARGO', 1.8, -izq, '#3b5bdb', '#ffffff'));
    g.rotation.y = mira; F(at(g, p.x, alto(p.x, p.z) - .1, p.z)); ocupa(p.x, p.z, 1); }
    // pilares de bienvenida. Antes sostenían una telaraña por encima del camino, pero el pilar de la derecha y la tela le tapaban el muñeco a la cámara
    // en las dos casillas de la bifurcación: ese pilar queda en un tocón bajo y la telaraña de bienvenida pasa a la pared de la cuña, detrás del poste
    // (se ve de frente al llegar y ya no se cruza con ninguna cámara)
    const e = arista(N[X1.prev], X1) || arista(PUERTA, X1), iz = alLado(e, 6, 6.0, 1), de = alLado(e, 6, 6.0, -1), hP = 9.4;
    [iz, de].forEach((q, k) => { ponPilar(q.x, q.z, hP, 2.4, true, k ? 2.1 : 0); ocupa(q.x, q.z, 1.6); });
    const c = V3(X1.x + 2.9, X1.y + 9.0, X1.z - 4.4), uW = V3(.9, 0, .43).normalize(), aW = amarres(c, 3, 9).map(a => a.q);
    const twE = telarana(c, uW, Y, 2.5, { rayos: 9, aros: 4, anclas: aW.concat([V3(c.x - 2.6, alto(c.x - 2.6, c.z - 1.25) + .1, c.z - 1.25), V3(c.x + 3.3, alto(c.x + 3.3, c.z + 1.4) + .1, c.z + 1.4)]) });
    ponArana(twE.pt(.45, 1.1).addScaledVector(twE.n, .08), .75, twE.n.clone(), V3(0, -1, 0)); ponArana(twE.pt(.5, 3.9).addScaledVector(twE.n, .08), .6, twE.n.clone(), V3(0, 1, 0), { c: AZUL, c2: ROJO });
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
    const es = EV.filter(e => e.sup === 'canon'); es.push(...Q2E);
    let j = 0, ladoF = 1;
    for (const e of es) for (let i = 0; i < e.pts.length - 1; i++, j++) {
      const p = e.pts[i]; if (e.aire[i]) continue;
      // hongos que brillan
      if (j % 5 === 2) { const q = alLado(e, i, rr(2.8, 5.4), rnd() < .5 ? 1 : -1); if (dCam(q.x, q.z) > 2.6 && !choca(q.x, q.z, .4)) hongos(q.x, q.z, 2 + Math.floor(rnd() * 4), .7); }
      // faroles rojos de papel
      // (el que quedaba pegado a la casilla de la bifurcación le tapaba el muñeco a la cámara: ese no se pone, pero su sitio sigue apartado)
      if (j % 9 === 4) { ladoF = -ladoF; for (const s of [ladoF, -ladoF]) { const q = alLado(e, i, 3.0, s); if (Math.abs(q.y - p.y) < 1.7 && dCam(q.x, q.z) > 2.7 && !choca(q.x, q.z, .5)) { const ry = Math.atan2(-q.lz, -q.lx) * -1; if (Math.hypot(q.x - X1.x, q.z - X1.z) > 4.4) { pone('farol', { x: q.x, y: q.y, z: q.z, ry }); const c = Math.cos(ry), sn = Math.sin(ry); pone('rojo', { x: q.x + c * .78, y: q.y + 1.82, z: q.z - sn * .78, sx: .3, sy: .37, sz: .3 }); } ocupa(q.x, q.z, .5); break; } } }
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
    const e = (() => { const l = []; for (let n = QC0; n && n !== X2 && l.length < 9; n = N[n.next[0]]) { const a = arista(n, N[n.next[0]]); if (a) l.push(a); } return l.find(a => a.aire.some(Boolean)) || arista(QC0, QC1); })(); let i0 = -1, i1 = -1;   // el tramo del camino corto que cruza el puente de tela e.aire.forEach((a, i) => { if (a) { if (i0 < 0) i0 = i; i1 = i; } });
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
    // (lo que queda cerca de la puerta y de la bifurcación va bajito: arbolitos jóvenes y tocones, para no tapar al muñeco desde el sur)
    const junto = (x, z) => [PUERTA, X1, QL0].some(n => Math.hypot(n.x - x, n.z - z) < 11);
    siembra(4, [35, 46, -58.6, -50], 2.2, (x, z) => { const a = arbol(rr(1.0, 1.3)); if (junto(x, z)) a.scale.multiplyScalar(.52); return a; }, { pend: .7, y0: 18, y1: 31, si: (x, z) => dCam(x, z) > 6.5 });
    siembra(3, [32.5, 46, -58.6, -50], 1.5, (x, z) => { ponPilar(x, z, rr(3, 5), 2, true, junto(x, z) ? 1.5 : 0); return new T.Group(); }, { pend: .8, y0: 18, y1: 31, si: (x, z) => dCam(x, z) > 5.6 });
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
    raiz.add(at(new T.Mesh(gF, mFoso), VX, 46.5, VZ));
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
  /* LO NUEVO: arañitas, el túnel del atajo y más vida en la lava        */
  /* (con números al azar propios, para no mover de sitio nada de lo de antes) */
  /* ================================================================== */
  let sem = 20261207;
  const azar = () => { sem = (sem + 0x6D2B79F5) | 0; let k = Math.imul(sem ^ (sem >>> 15), 1 | sem); k = (k + Math.imul(k ^ (k >>> 7), 61 | k)) ^ k; return ((k ^ (k >>> 14)) >>> 0) / 4294967296; }, ra = (a, b) => a + (b - a) * azar();
  const NAR = () => new T.Color(2.6, .95, .2);   // el naranja que brilla
  // un marco para armar algo girado: W(lx, ly, lz) pasa de sus medidas al mundo (su frente mira hacia +z)
  const marco = (x, y, z, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return { x, y, z, ang, c, s, W: (lx, ly, lz) => V3(x + c * lx + s * lz, y + ly, z - s * lx + c * lz) }; };
  const bq = (sx, sy, sz, c, x, y, z, ry = 0, rz = 0) => { const b = M(BLOQUE(), c); b.scale.set(sx, sy, sz); b.rotation.set(0, ry, rz); return at(b, x, y, z); };

  /* --- arañitas: muchas y chiquitas, correteando por las paredes, por el suelo junto al camino y por las telarañas --- */
  const MINIS = [];
  {
    // cada ruta es una vuelta cerrada de puntos con su "arriba"; va en arreglos planos para moverlas sin crear nada en cada cuadro
    const ruta = pts => {
      const n = pts.length, P3 = new Float32Array(n * 3 + 3), N3 = new Float32Array(n * 3 + 3), T3 = new Float32Array(n * 3 + 3), cum = new Float32Array(n + 1), d = new T.Vector3();
      for (let i = 0; i <= n; i++) { const q = pts[i % n]; q.p.toArray(P3, i * 3); q.n.toArray(N3, i * 3); d.subVectors(pts[(i + 1) % n].p, pts[(i - 1 + n) % n].p).normalize().toArray(T3, i * 3); if (i) cum[i] = cum[i - 1] + q.p.distanceTo(pts[i - 1].p); }
      return { n, P3, N3, T3, cum, L: cum[n] };
    };
    const suelta = (r, k, s0, s1, tope, paso) => { for (let i = 0; i < k && MINIS.length < tope; i++) MINIS.push({ r, u0: r.L * (i + ra(0, .6)) / k, s: ra(s0, s1), dir: azar() < .5 ? 1 : -1, w: ra(.3, .52), off: ra(0, 9), hop: ra(paso * .55, paso), rf: ra(.38, .62), f: ra(0, 6.28), v: MINIS.length % 2 }); };
    // por el suelo y las paredes, a los lados del camino (nunca a menos de 2.4 del centro del camino: no pisan camino ni casillas)
    const es = EV.filter(e => e.sup === 'canon'); for (const e of Q2E) if (e && !es.includes(e)) es.push(e);
    for (const e of es) for (let i = 2; i < e.pts.length - 2; i += 2) {
      if (e.aire[i]) continue;
      for (const s of [1, -1]) {
        if (azar() < .5) continue;
        const c = alLado(e, i, ra(3.5, 6.4), s), a = ra(1.0, 2.1), b = ra(.6, 1.3), g0 = ra(0, 6.28), pts = []; let ok = true;
        for (let k = 0; k < 14 && ok; k++) {
          const g = g0 + k / 14 * PI * 2, w = 1 + .18 * Math.sin(g * 3 + g0), x = c.x + (c.tx * Math.cos(g) * a + c.lx * Math.sin(g) * b) * w, z = c.z + (c.tz * Math.cos(g) * a + c.lz * Math.sin(g) * b) * w;
          if (dCam(x, z) < 2.4 || choca(x, z, .3) || alto(x, z) < 2) ok = false; else { const n3 = normal(x, z); pts.push({ p: V3(x, alto(x, z), z).addScaledVector(n3, .03), n: n3 }); }
        }
        if (ok) suelta(ruta(pts), 2 + (azar() < .4 ? 1 : 0), .3, .46, 68, 3.2);
      }
    }
    // por las telarañas de la quebrada: dan la vuelta por los aros
    for (const tw of TELAS) {
      const c = tw.c; if (c.x < 14 || c.x > 50 || c.z > -50 || tw.R < 1.4) continue;
      if (Math.abs(tw.n.y) > .5 && Math.hypot(c.x - 24.2, c.z + 72) < 1.5) continue;   // la tela de la reina: ella llena el centro
      if (N.some(n => Math.hypot(n.x - c.x, n.z - c.z) < 2.6)) continue;                // ninguna justo encima de una casilla
      const nn = tw.n.clone();   // de qué lado de la tela caminan: arriba si está tendida; si está parada, del lado del camino
      if (nn.y < -.3) nn.negate(); else if (Math.abs(nn.y) <= .3) { let m = null, md = 1e9; for (const p of ptsCam) { const d = (p.x - c.x) * (p.x - c.x) + (p.z - c.z) * (p.z - c.z); if (d < md) { md = d; m = p; } } if (m && nn.x * (m.x - c.x) + nn.z * (m.z - c.z) < 0) nn.negate(); }
      for (const f of tw.R >= 4 ? [.52, .84] : [.78]) { const pts = []; for (let k = 0; k < 16; k++) pts.push({ p: tw.pt(f, k / 16 * PI * 2).addScaledVector(nn, .05), n: nn }); suelta(ruta(pts), tw.R >= 4 ? 2 : 1 + (azar() < .35 ? 1 : 0), .26, .38, 94, 1.7); }
    }
  }

  /* --- el atajo: la puerta de piedra del túnel de lava (junto a la casilla del atajo) y, más arriba, la boca por donde se sale --- */
  const ATA = {};
  {
    // la entrada: metida en la ladera y medio escondida entre rocas, mirando a la casilla (queda del lado del cráter: no tapa a nadie)
    const ang = -1.31, gx = S0.x + 3.05, gz = S0.z + .25, gy = alto(gx + Math.sin(ang) * .9, gz + Math.cos(ang) * .9) + .02, mc = marco(gx, gy, gz, ang), g = new T.Group();
    for (const s of [1, -1]) g.add(bq(1.55, 2.2, 1.6, BAS[1], s * 1.88, .8, -.3, s * .12), bq(1.4, 1.75, 1.5, BAS[0], s * 1.82, 2.6, -.35, -s * .1));
    g.add(bq(5.3, 1.05, 1.65, BAS[3], 0, 3.85, -.3, .03), bq(2.3, .8, 1.3, BAS[2], .5, 4.6, -.55, .3), bq(1.2, .6, 1.0, BAS[0], -1.5, 4.5, -.6, -.2));
    g.add(at(K.box(2.3, 3.5, .2, '#120c0e', { sharp: 1 }), 0, 1.6, -.98), at(K.box(2.7, .3, 1.3, '#5e4f52', { r: .2 }), 0, .02, .75), at(elip(3.3, 2.5, 2.0, BAS[2]), 0, 2.2, -3.15));
    g.rotation.y = ang; est.add(at(g, gx, gy, gz)); ocupa(gx, gz, 2.7);
    for (const [lx, lz, s, k] of [[-3.2, .1, 1.3, 2], [4.4, -1.0, 1.6, 1], [-4.1, -.9, 1.5, 3], [-2.6, .5, .75, 0], [3.0, -1.6, 1.1, 0]]) { const p = mc.W(lx, 0, lz); if (dCam(p.x, p.z) < 2.9) continue; pone('roca', { x: p.x, y: alto(p.x, p.z) + .25 * s, z: p.z, sx: .95 * s, sy: .68 * s, sz: .85 * s, ry: ra(0, 3), c: BAS[k] }); }
    { const p = mc.W(-4.7, 0, .1); if (dCam(p.x, p.z) > 3.2 && !choca(p.x, p.z, .8)) { espinas(p.x, p.z, 4, 2.3); ocupa(p.x, p.z, 1); } }
    ATA.ent = mc;
    // la salida: una boca redonda de basalto que asoma de la ladera, con resplandor naranja adentro
    const n = N[S0.otro] || SP[4], dC = afuera(n.x, n.z), ux = (VX - n.x) / dC, uz = (VZ - n.z) / dC, mx = n.x + ux * 3.8, mz = n.z + uz * 3.8, a2 = Math.atan2(-ux, -uz), ms = marco(mx, alto(mx, mz) - .3, mz, a2), h = new T.Group(), R = 1.85;
    for (let k = 0; k < 9; k++) { const a = (-25 + k * 28.75) * PI / 180; h.add(bq(1.3, 1.1, 1.7, BAS[k % 4], Math.cos(a) * R, 1.05 + Math.sin(a) * R, -.1, 0, a - PI / 2)); }
    h.add(at(elip(3.0, 2.6, 2.2, BAS[2]), 0, 1.6, -2.6), at(K.box(2.6, .5, 1.5, '#4b3c40', { r: .2 }), 0, -.2, .1));
    h.rotation.y = a2; est.add(at(h, ms.x, ms.y, ms.z)); ocupa(mx, mz, 2.6);
    for (const [lx, lz, s, k] of [[2.6, .7, 1.0, 0], [-2.7, .6, 1.1, 2], [1.5, 1.3, .6, 1], [-1.4, 1.4, .55, 3], [3.4, -.3, 1.4, 1], [-3.5, -.4, 1.3, 0]]) { const p = ms.W(lx, 0, lz); if (dCam(p.x, p.z) < 2.8) continue; pone('roca', { x: p.x, y: alto(p.x, p.z) + .25 * s, z: p.z, sx: .95 * s, sy: .68 * s, sz: .85 * s, ry: ra(0, 3), c: BAS[k] }); }
    { const p = ms.W(0, .1, .35); pone('nar', { x: p.x, y: p.y, z: p.z, sx: .75, sy: .1, sz: .5, ry: a2 }); }
    { const p = ms.W(.3, 3.7, -.6), q = ms.W(0, .9, .2); emisor(p.x, p.y, p.z, { n: 2, alto: 3.6, dx: .7, dz: .2, tam: .45, vida: 3.4, c: '#e4dedf' }); chispas(q.x, q.y, q.z, 3, .6, 2.6); }
    ATA.sal = ms;
  }

  /* --- más chispas saltando de los ríos de lava (las burbujas se arman más abajo, con lo que se mueve) --- */
  { const ps = LAVP.filter(p => p[3] > 1.2 && p[1] > 3); for (let i = 0; i < 9 && ps.length; i++) { const p = ps[Math.floor(azar() * ps.length)]; chispas(p[0], p[1] + .2, p[2], 2, .7, 3.2); } }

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

  /* ================================================================== */
  /* LO NUEVO QUE SE MUEVE                                               */
  /* ================================================================== */
  const vivos = [];   // lo que se mueve en cada cuadro: f(t, dt)
  const nada = (im, i) => { dm.position.set(0, -60, 0); dm.rotation.set(0, 0, 0); dm.scale.setScalar(.0001); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); };
  const pon3 = (mc, lx, ly, lz) => dm.position.set(mc.x + mc.c * lx + mc.s * lz, mc.y + ly, mc.z - mc.s * lx + mc.c * lz);

  /* --- arañitas: el cuerpo y dos juegos de patas por color (6 mallas instanciadas para todas) --- */
  if (MINIS.length) {
    const hecha = (c1, c2) => {
      const cu = new T.Group(), pa = [new T.Group(), new T.Group()];
      cu.add(at(elip(.5, .45, .56, c1), 0, .56, -.36), at(bola(.4, c1), 0, .52, .3), at(elip(.25, .08, .28, c2, null, 0), 0, .97, -.38));
      for (const s of [1, -1]) {
        cu.add(at(bola(.2, '#ffffff', null, 0), s * .19, .64, .58), at(bola(.1, '#1b1b2b', null, 0), s * .2, .65, .75));
        [1.0, .4, -.22, -.85].forEach((a, i) => { const dx = Math.cos(a) * s, dz = Math.sin(a), h = V3(s * .26, .5, .12 - i * .17), kn = V3(h.x + dx * .5, .82, h.z + dz * .5), ft = V3(h.x + dx * .95, 0, h.z + dz * .95); pa[(i + (s > 0 ? 0 : 1)) % 2].add(tubo(h, kn, .085, .07, c2, null, 4), tubo(kn, ft, .07, .045, c2, null, 4)); });
      }
      return [cu, pa[0], pa[1]].map(g => { g.traverse(m => { m.castShadow = false; }); return MUNDO.fusionar(g).children[0]; });
    };
    const porV = [MINIS.filter(m => !m.v), MINIS.filter(m => m.v)], esf = new T.Sphere(), cj = new T.Box3(), v3 = new T.Vector3();
    MINIS.forEach(m => { for (let i = 0; i < m.r.n; i++) cj.expandByPoint(v3.fromArray(m.r.P3, i * 3)); }); cj.getBoundingSphere(esf);
    // de lejos no se dibujan ni se mueven (la poda de la isla les apaga `visible`)
    const IM = [hecha(ROJO, AZUL), hecha(AZUL, ROJO)].map((ps, v) => ps.map(f => { const im = new T.InstancedMesh(f.geometry, f.material, Math.max(1, porV[v].length)); im.count = porV[v].length; im.castShadow = false; im.boundingSphere = esf; im.userData.siempre = true; im.userData.lim = 55; vivo.add(im); return im; }));
    vivos.push(t => {
      for (let v = 0; v < 2; v++) {
        const mc = IM[v][0], ma = IM[v][1], mb = IM[v][2], lista = porV[v]; if (!mc.visible || !lista.length) continue;
        const ac = mc.instanceMatrix.array, aa = ma.instanceMatrix.array, ab = mb.instanceMatrix.array;
        for (let i = 0; i < lista.length; i++) {
          // corre un tramo, se queda quieta un rato y vuelve a correr
          const m = lista[i], r = m.r, tau = t * m.w + m.off, ci = Math.floor(tau), fr = tau - ci, run = fr < m.rf ? fr / m.rf : 1, cum = r.cum, P3 = r.P3, N3 = r.N3, T3 = r.T3, s = m.s;
          let u = (m.u0 + (ci + run * run * (3 - 2 * run)) * m.hop * m.dir) % r.L; if (u < 0) u += r.L;
          let k = 0; while (k < r.n - 1 && cum[k + 1] <= u) k++;
          const g = (u - cum[k]) / (cum[k + 1] - cum[k] || 1), a = k * 3;
          let nx = N3[a] + (N3[a + 3] - N3[a]) * g, ny = N3[a + 1] + (N3[a + 4] - N3[a + 1]) * g, nz = N3[a + 2] + (N3[a + 5] - N3[a + 2]) * g, q = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= q; ny *= q; nz *= q;
          let fx = (T3[a] + (T3[a + 3] - T3[a]) * g) * m.dir, fy = (T3[a + 1] + (T3[a + 4] - T3[a + 1]) * g) * m.dir, fz = (T3[a + 2] + (T3[a + 5] - T3[a + 2]) * g) * m.dir;
          q = fx * nx + fy * ny + fz * nz; fx -= nx * q; fy -= ny * q; fz -= nz * q; q = 1 / (Math.hypot(fx, fy, fz) || 1); fx *= q; fy *= q; fz *= q;
          const xx = ny * fz - nz * fy, xy = nz * fx - nx * fz, xz = nx * fy - ny * fx, anda = run < 1 ? Math.sin(run * PI) : 0, pas = Math.sin(t * 24 + m.f), bote = anda * Math.abs(Math.sin(t * 17 + m.f)) * .06 * s;
          const px = P3[a] + (P3[a + 3] - P3[a]) * g + nx * bote, py = P3[a + 1] + (P3[a + 4] - P3[a + 1]) * g + ny * bote, pz = P3[a + 2] + (P3[a + 5] - P3[a + 2]) * g + nz * bote, o = i * 16;
          ac[o] = xx * s; ac[o + 1] = xy * s; ac[o + 2] = xz * s; ac[o + 4] = nx * s; ac[o + 5] = ny * s; ac[o + 6] = nz * s; ac[o + 8] = fx * s; ac[o + 9] = fy * s; ac[o + 10] = fz * s; ac[o + 12] = px; ac[o + 13] = py; ac[o + 14] = pz; ac[o + 15] = 1;
          // las patas: un juego gira un poco hacia delante y el otro hacia atrás, y se levantan al dar el paso
          const w = pas * .34 * anda + Math.sin(t * 1.9 + m.f) * .05, cw = Math.cos(w) * s, sw = Math.sin(w) * s, l1 = Math.max(0, pas) * .06 * anda * s, l2 = Math.max(0, -pas) * .06 * anda * s;
          aa[o] = xx * cw - fx * sw; aa[o + 1] = xy * cw - fy * sw; aa[o + 2] = xz * cw - fz * sw; aa[o + 4] = nx * s; aa[o + 5] = ny * s; aa[o + 6] = nz * s; aa[o + 8] = xx * sw + fx * cw; aa[o + 9] = xy * sw + fy * cw; aa[o + 10] = xz * sw + fz * cw; aa[o + 12] = px + nx * l1; aa[o + 13] = py + ny * l1; aa[o + 14] = pz + nz * l1; aa[o + 15] = 1;
          ab[o] = xx * cw + fx * sw; ab[o + 1] = xy * cw + fy * sw; ab[o + 2] = xz * cw + fz * sw; ab[o + 4] = nx * s; ab[o + 5] = ny * s; ab[o + 6] = nz * s; ab[o + 8] = fx * cw - xx * sw; ab[o + 9] = fy * cw - xy * sw; ab[o + 10] = fz * cw - xz * sw; ab[o + 12] = px + nx * l2; ab[o + 13] = py + ny * l2; ab[o + 14] = pz + nz * l2; ab[o + 15] = 1;
        }
        mc.instanceMatrix.needsUpdate = ma.instanceMatrix.needsUpdate = mb.instanceMatrix.needsUpdate = true;
      }
    });
  }

  /* --- el atajo: las hojas de la puerta, las runas que brillan y los efectos de entrar ('atajo') y de salir ('atajoSale') --- */
  {
    const e = ATA.ent, x = ATA.sal, mRuna = new T.MeshBasicMaterial({ color: NAR() }), mNuc = new T.MeshBasicMaterial({ color: NAR() }), gP = new T.Group(), hojas = [], seg = new T.BoxGeometry(1, .08, .05);
    let runaK = 1, destello = 0;
    const trazo = (g, x0, y0, x1, y1, z) => { const b = new T.Mesh(seg, mRuna); b.scale.x = Math.hypot(x1 - x0, y1 - y0) + .08; b.rotation.z = Math.atan2(y1 - y0, x1 - x0); g.add(at(b, (x0 + x1) / 2, (y0 + y1) / 2, z)); };
    // seis runas inventadas, cada una en un cuadro de 1 × 1 (trazos: x0, y0, x1, y1)
    const RUNAS = [[[0, -.5, 0, .5], [0, .5, .35, .2], [0, .1, .35, -.2]], [[-.4, -.4, 0, .45], [0, .45, .4, -.4], [-.4, -.4, .4, -.4]], [[-.35, .45, .35, .15], [.35, .15, -.35, -.15], [-.35, -.15, .35, -.45]], [[0, -.5, 0, .5], [0, .5, -.3, .15], [0, .5, .3, .15]], [[-.35, -.45, -.35, .45], [-.35, .45, .35, .45], [.35, .45, .35, -.1], [.35, -.1, -.05, -.1]], [[-.4, 0, 0, .45], [0, .45, .4, 0], [.4, 0, 0, -.45], [0, -.45, -.4, 0]]];
    const runa = (g, i, cx, cy, s, z) => RUNAS[i % RUNAS.length].forEach(([a, b, c, d]) => trazo(g, cx + a * s, cy + b * s, cx + c * s, cy + d * s, z));
    const fundeR = g => { const f = MUNDO.fusionar(g).children[0]; f.material = mRuna; return f; };
    for (const s of [1, -1]) {
      const h = new T.Group(), losa = new T.Group(), rg = new T.Group();
      losa.add(at(K.box(1.07, 3.25, .3, '#7d6d70', { r: .1 }), 0, 1.68, 0), at(K.box(.9, .22, .36, '#5e4f52', { r: .2 }), 0, .45, 0), at(K.box(.9, .22, .36, '#5e4f52', { r: .2 }), 0, 2.95, 0));
      for (let k = 0; k < 3; k++) runa(rg, s > 0 ? k : k + 3, 0, .98 + k * .72, .46, .165);
      h.add(MUNDO.fusionar(losa), fundeR(rg)); h.position.set(s * .535, 0, -.1); h.userData.x0 = s * .535; gP.add(h); hojas.push(h);
    }
    { const rg = new T.Group(); for (let k = 0; k < 5; k++) runa(rg, k + 1, (k - 2) * .86, 3.86, .42, .61); gP.add(fundeR(rg)); }
    // la luz de adentro (solo se ve con la puerta abierta) y la que se derrama en el suelo
    const luzI = new T.Mesh(new T.PlaneGeometry(2.25, 3.3), new T.MeshBasicMaterial({ color: new T.Color(2.2, .7, .12), transparent: true, opacity: 0 })), nucI = new T.Mesh(new T.CircleGeometry(.8, 18), new T.MeshBasicMaterial({ color: new T.Color(3, 1.5, .45), transparent: true, opacity: 0 })), luzS = new T.Mesh(new T.CircleGeometry(1, 20).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: NAR(), transparent: true, opacity: 0, depthWrite: false }));
    nucI.scale.set(1, 1.6, 1); gP.add(at(luzI, 0, 1.66, -.86), at(nucI, 0, 1.35, -.84), at(luzS, 0, .2, 1.3)); luzI.visible = nucI.visible = luzS.visible = false;
    gP.rotation.y = e.ang; gP.position.set(e.x, e.y, e.z); vivo.add(gP);
    const ponPuerta = a => { hojas.forEach(h => { h.position.x = h.userData.x0 * (1 + 1.9 * a); }); luzI.visible = nucI.visible = luzS.visible = a > .004; luzI.material.opacity = Math.min(1, a * 1.6); nucI.material.opacity = a; luzS.material.opacity = .55 * a; luzS.scale.setScalar(1.2 + 1.3 * a); };
    // la boca de salida: fondo oscuro, resplandor y un núcleo que late
    const gS = new T.Group(), halo = new T.Mesh(new T.CircleGeometry(1.14, 20), new T.MeshBasicMaterial({ color: new T.Color(1.25, .36, .06) }));
    gS.add(at(new T.Mesh(new T.CircleGeometry(1.5, 20), new T.MeshBasicMaterial({ color: '#170c09' })), 0, 1.05, -.3), at(halo, 0, 1.0, -.28), at(new T.Mesh(new T.CircleGeometry(.7, 18), mNuc), 0, .9, -.26)); gS.rotation.y = x.ang; gS.position.set(x.x, x.y, x.z); raiz.add(gS);
    // humo y chispas de los dos efectos (escondidos hasta que hacen falta)
    const humo = n => new T.InstancedMesh(copo, new T.MeshLambertMaterial({ color: '#dcd4d2', emissive: '#5c5560', emissiveIntensity: .9 }), n), asc = n => new T.InstancedMesh(ICO(0), new T.MeshBasicMaterial({ color: new T.Color(3.2, 1.3, .3) }), n);
    const h1 = humo(9), c1 = asc(14), h2 = humo(4), c2 = asc(28), P1 = [], C1 = [], P2 = [], C2 = [];
    [h1, c1, h2, c2].forEach(o => { o.visible = false; o.frustumCulled = false; o.userData.siempre = true; o.castShadow = false; vivo.add(o); });
    for (let i = 0; i < 9; i++) P1.push({ t: .55 + i * .17, lx: ra(-.6, .6), v: ra(.8, 1.25), s: ra(.42, .72), g: ra(0, 6) });
    for (let i = 0; i < 14; i++) C1.push({ t: .6 + ra(0, 1.2), lx: ra(-.7, .7), vx: ra(-1.1, 1.1), vy: ra(2.6, 5.4), vz: ra(1.2, 3), s: ra(.1, .17) });
    for (let i = 0; i < 4; i++) P2.push({ t: .05 + i * .12, lx: ra(-.5, .5), s: ra(.4, .65), g: ra(0, 6) });
    for (let i = 0; i < 28; i++) C2.push({ t: ra(0, .28), lx: ra(-.5, .5), vx: ra(-2.2, 2.2), vy: ra(1.5, 6), vz: ra(1.2, 3.4), s: ra(.11, .2) });
    // entrar: las runas se encienden, la puerta tiembla y se abre en dos con resplandor y humo; dura 2.5 s para el juego y luego se cierra sola
    ctx.efecto('atajo', () => {
      h1.visible = c1.visible = true;
      lanza(4.5, k => {
        const a = ss(.5, 1.5, k) * (1 - ss(3.4, 4.3, k)), tb = k > .12 && k < .62 ? Math.sin(k * 80) * .014 : 0;
        ponPuerta(a); hojas[0].position.x += tb; hojas[1].position.x += tb; runaK = 1 + 2.3 * ss(0, .4, k) * (1 - ss(3.6, 4.4, k));
        P1.forEach((p, i) => { const u = (k - p.t) / 1.7; if (u <= 0 || u >= 1) return nada(h1, i); pon3(e, p.lx * (1 + u), .6 + (2.7 * u * u + .4 * u) * p.v, .4 + 2.3 * u * p.v); dm.rotation.set(0, p.g + k, 0); dm.scale.setScalar(p.s * (.5 + .9 * u) * Math.min(1, u * 7) * Math.min(1, (1 - u) * 3)); dm.updateMatrix(); h1.setMatrixAt(i, dm.matrix); }); h1.instanceMatrix.needsUpdate = true;
        C1.forEach((p, i) => { const u = k - p.t; if (u <= 0 || u >= 1.1) return nada(c1, i); pon3(e, p.lx + p.vx * u, Math.max(.1, 1.1 + p.vy * u - 5.5 * u * u), .3 + p.vz * u); dm.rotation.set(u * 9, u * 7, 0); dm.scale.setScalar(p.s * (1 - u / 1.1)); dm.updateMatrix(); c1.setMatrixAt(i, dm.matrix); }); c1.instanceMatrix.needsUpdate = true;
      }, () => { ponPuerta(0); runaK = 1; h1.visible = c1.visible = false; });
      return 2.5;
    });
    // salir: un fogonazo y una ráfaga de chispas en la boca de arriba
    ctx.efecto('atajoSale', () => {
      h2.visible = c2.visible = true;
      return lanza(1.5, k => {
        destello = Math.max(0, 1 - k / .55);
        C2.forEach((p, i) => { const u = k - p.t; if (u <= 0 || u >= 1.15) return nada(c2, i); pon3(x, p.lx + p.vx * u, Math.max(.05, .95 + p.vy * u - 6.5 * u * u), .2 + p.vz * u); dm.rotation.set(u * 9, u * 7, 0); dm.scale.setScalar(p.s * (1 - u / 1.15)); dm.updateMatrix(); c2.setMatrixAt(i, dm.matrix); }); c2.instanceMatrix.needsUpdate = true;
        P2.forEach((p, i) => { const u = (k - p.t) / 1.3; if (u <= 0 || u >= 1) return nada(h2, i); pon3(x, p.lx * (1 + u), 1.3 + 2.6 * u, .5 + 1.3 * u); dm.rotation.set(0, p.g + k, 0); dm.scale.setScalar(p.s * (.5 + .9 * u) * Math.min(1, u * 7) * Math.min(1, (1 - u) * 3)); dm.updateMatrix(); h2.setMatrixAt(i, dm.matrix); }); h2.instanceMatrix.needsUpdate = true;
      }, () => { destello = 0; h2.visible = c2.visible = false; });
    });
    vivos.push(t => { const kk = runaK * (.62 + .2 * Math.sin(t * 1.7)), q = (1 + .14 * Math.sin(t * 2.3)) * (1 + 1.6 * destello); mRuna.color.setRGB(2.6 * kk, .95 * kk, .2 * kk); mNuc.color.setRGB(2.6 * q, .95 * q, .2 * q); halo.scale.setScalar(1 + .25 * destello); });
  }

  /* --- burbujas en la lava: crecen y revientan (una sola malla). La erupción las apura --- */
  let furia = 0, tFuria = 0;
  {
    const ps = LAVP.filter(p => p[1] > 1.5), BU = [];
    for (let i = 0; i < 30 && ps.length; i++) { const p = ps[Math.floor(azar() * ps.length)], a = ra(0, 6.28), d = ra(0, p[3] * .28); BU.push({ x: p[0] + Math.cos(a) * d, y: p[1] - .05, z: p[2] + Math.sin(a) * d, r: ra(.16, .3) * (p[3] > 1.4 ? 1.25 : 1), p: ra(1.5, 3.2), f: ra(0, 1) }); }
    for (let i = 0; i < 10; i++) { const a = ra(0, 6.28), d = ra(3.5, 5.6); BU.push({ x: VX + Math.cos(a) * d, y: 46.5, z: VZ + Math.sin(a) * d, r: ra(.22, .4), p: ra(1.4, 2.8), f: ra(0, 1) }); }
    const im = new T.InstancedMesh(BAJA(), new T.MeshBasicMaterial({ color: new T.Color(2.9, 1.3, .3) }), BU.length); im.userData.siempre = true; im.userData.lim = 120; vivo.add(im);
    { const b3 = new T.Box3(); BU.forEach(b => b3.expandByPoint(V3(b.x, b.y, b.z))); im.boundingSphere = b3.getBoundingSphere(new T.Sphere()); im.boundingSphere.radius += 1.5; }
    vivos.push((t, dt) => {
      tFuria += dt * furia * 1.4; const tt = t + tFuria;
      for (let i = 0; i < BU.length; i++) { const b = BU[i], u = (tt / b.p + b.f) % 1, s = Math.max(.0001, b.r * (1 + .7 * furia) * (u < .78 ? Math.sin(u / .78 * PI / 2) : Math.max(0, 1 - (u - .78) / .06))); dm.position.set(b.x, b.y, b.z); dm.rotation.set(0, 0, 0); dm.scale.set(s, s * .8, s); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }
      im.instanceMatrix.needsUpdate = true;
    });
  }

  /* --- piedras que ruedan ladera abajo: se deshacen antes de llegar a un camino --- */
  {
    const espR = g => { const k = ((213 - g) % 360 + 360) % 360 / 270; return k > 1 ? 0 : 23.9 - 14.3 * k; }, RO = [];
    for (const [g, fuera] of [[150, 0], [262, 0], [58, 1], [118, 1], [172, 0], [236, 0], [20, 1], [84, 0]]) {
      if (RO.length >= 3) break;
      const [x, z] = polar(g, fuera ? espR(g) + 5.4 : 10.8), pts = baja(x, z, { cam: 4.8, max: 46, yFin: 1.2 }), n = pts.length; if (n < 10) continue;
      const P3 = new Float32Array(n * 3), cum = new Float32Array(n);
      pts.forEach((p, i) => { P3[i * 3] = p[0]; P3[i * 3 + 1] = alto(p[0], p[1]); P3[i * 3 + 2] = p[1]; if (i) cum[i] = cum[i - 1] + Math.hypot(p[0] - pts[i - 1][0], P3[i * 3 + 1] - P3[i * 3 - 2], p[1] - pts[i - 1][1]); });
      RO.push({ n, P3, cum, L: cum[n - 1], r: ra(.6, .85), dur: 1.2 + cum[n - 1] / 6.5, pausa: ra(5, 9), off: ra(0, 20) });
    }
    if (RO.length) {
      const im = new T.InstancedMesh(ICO(1), K.mat('#54454a', { mate: 1 }), RO.length), eje = new T.Vector3(); im.castShadow = true; im.frustumCulled = false; im.userData.siempre = true; vivo.add(im);
      vivos.push(t => {
        RO.forEach((o, i) => {
          const k = ((t + o.off) % (o.dur + o.pausa)) / o.dur; if (k >= 1) return nada(im, i);
          const d = o.L * Math.pow(k, 1.6); let j = 0; while (j < o.n - 2 && o.cum[j + 1] <= d) j++;
          const g = (d - o.cum[j]) / (o.cum[j + 1] - o.cum[j] || 1), a = j * 3, dx = o.P3[a + 3] - o.P3[a], dz = o.P3[a + 5] - o.P3[a + 2], s = o.r * Math.min(1, k * 8) * Math.min(1, (1 - k) * 7);
          dm.position.set(o.P3[a] + dx * g, o.P3[a + 1] + (o.P3[a + 4] - o.P3[a + 1]) * g + o.r * .8 + Math.abs(Math.sin(d * .9)) * .5 * Math.pow(k, .6), o.P3[a + 2] + dz * g);
          eje.set(dz, 0, -dx).normalize(); dm.quaternion.setFromAxisAngle(eje, d / o.r); dm.scale.set(s, s * .82, s * .9); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix);
        });
        im.instanceMatrix.needsUpdate = true;
      });
    }
  }

  /* --- murciélagos de juguete: dan vueltas sobre la quebrada y sobre el túnel (cuerpo y dos alas, todo instanciado) --- */
  {
    const cu = new T.Group(), c1 = '#3b2c63', BA = [];
    cu.add(elip(.2, .2, .3, c1), at(bola(.19, c1), 0, .07, .3), at(bola(.055, '#ffffff', null, 0), .085, .12, .45), at(bola(.055, '#ffffff', null, 0), -.085, .12, .45), at(bola(.03, '#ff9db0', null, 0), 0, .04, .485));
    for (const s of [1, -1]) { const o = M(geo('oreja', () => new T.ConeGeometry(.07, .22, 5)), c1); o.rotation.z = -s * .25; cu.add(at(o, s * .11, .28, .28)); }
    cu.traverse(m => { m.castShadow = false; }); const fc = MUNDO.fusionar(cu).children[0];
    const ala = s => { const g = new T.BufferGeometry(), Q = [[.08, .02, .14], [.08, 0, -.26], [.6, .1, .1], [1.12, .02, -.08], [.82, 0, -.34], [.45, 0, -.4]], pos = []; [[0, 2, 1], [2, 5, 1], [2, 4, 5], [2, 3, 4]].forEach(q => q.forEach(i => pos.push(Q[i][0] * s, Q[i][1], Q[i][2]))); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
    const mAla = new T.MeshLambertMaterial({ color: '#5a4590', side: T.DoubleSide, emissive: '#1d1535', emissiveIntensity: 1 });
    for (const [cx, cz, R, y0, n] of [[29.5, -77.5, 5.4, 38.5, 4], [S0.x + 5, S0.z + 2.5, 4.6, 0, 3]]) for (let i = 0; i < n; i++) {
      const r = R * ra(.75, 1.1); let y = y0; for (let a = 0; a < 6.28; a += .3) y = Math.max(y, alto(cx + Math.cos(a) * r * 1.25, cz + Math.sin(a) * r) + 5);
      BA.push({ cx, cz, r, y: y + ra(0, 2.2), w: ra(.5, .8) * (i % 2 ? -1 : 1), f: ra(0, 6.28), s: ra(.85, 1.15), al: ra(11, 15) });
    }
    const esf = new T.Sphere(V3(42, 41, -74), 26), ims = [new T.InstancedMesh(fc.geometry, fc.material, BA.length), new T.InstancedMesh(ala(1), mAla, BA.length), new T.InstancedMesh(ala(-1), mAla, BA.length)];
    ims.forEach(im => { im.castShadow = false; im.boundingSphere = esf; im.userData.siempre = true; im.userData.lim = 110; vivo.add(im); });
    const sitio2 = (b, th, o) => { o.x = b.cx + Math.cos(th) * b.r * (1 + .25 * Math.sin(2 * th + b.f)); o.z = b.cz + Math.sin(th) * b.r; o.y = b.y + Math.sin(th * 3 + b.f) * 1.1; }, A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 }, mW = new T.Matrix4(), mR = new T.Matrix4();
    vivos.push(t => {
      if (!ims[0].visible) return;
      BA.forEach((b, i) => {
        const th = t * b.w + b.f, bate = Math.sin(t * b.al + b.f), a = bate * .7 + .15; sitio2(b, th, A); sitio2(b, th + .05 * Math.sign(b.w), B);
        dm.position.set(A.x, A.y - bate * .08, A.z); dm.rotation.set(0, Math.atan2(B.x - A.x, B.z - A.z), -Math.sign(b.w) * .3); dm.scale.setScalar(b.s); dm.updateMatrix(); ims[0].setMatrixAt(i, dm.matrix);
        ims[1].setMatrixAt(i, mW.multiplyMatrices(dm.matrix, mR.makeRotationZ(a))); ims[2].setMatrixAt(i, mW.multiplyMatrices(dm.matrix, mR.makeRotationZ(-a)));
      });
      ims.forEach(im => { im.instanceMatrix.needsUpdate = true; });
    });
  }

  /* --- la erupción: ISLA.W.estado('erupcion', true) la enciende y con false todo vuelve a la calma. Apagada no cuesta nada --- */
  {
    const Y0 = 46.5, ER = { on: false, k: 0, t0: -99, bk: 0 }, gE = new T.Group(); gE.visible = false; gE.userData.siempre = true; vivo.add(gE);
    const aE = Math.atan2(SP[SP.length - 1].z - VZ, SP[SP.length - 1].x - VX) * 180 / PI + 180;   // el lado de la estrella, lejos del puente por donde se llega
    const mBrasa = new T.MeshBasicMaterial({ color: new T.Color(3, 1.2, .28) });
    // dos chorros de lava en el foso, uno a cada lado de la estrella
    const mJet = ctx.flujo({ a: '#ff3a0c', b: '#ffa526', espuma: '#ffe066', vel: 11, bandas: 14, brillo: 1.9, orilla: .001, doble: 1 }), gJet = new T.CylinderGeometry(.4, 1, 1, 12, 5, true).translate(0, .5, 0);
    const JET = [-62, 62].map((d, i) => { const [x, z] = polar(aE + d, 4.6), m = new T.Mesh(gJet, mJet), cab = new T.Mesh(ICO(1), mBrasa); m.frustumCulled = cab.frustumCulled = false; gE.add(at(m, x, Y0, z), cab); return { x, z, m, cab, h: 0, f: i * 2.1 }; });
    // salpicaduras, bombas de lava (con su estela) y el fogonazo donde caen: todo en una malla
    const NSP = 44, NBO = 12, NTR = 4, SPR = [], BOM = [], TAM = [1, .62, .45, .3];
    for (let i = 0; i < NSP; i++) SPR.push({ j: i % 2, a: ra(0, 6.28), v: ra(1.2, 4.2), up: ra(3, 7.5), p: ra(1.3, 2.2), f: ra(0, 1), s: ra(.22, .46) });
    // dónde caen: en las laderas del volcán, lejos de los caminos; se revisa la curva entera para que ninguna pase baja sobre un camino
    const cae = j => {
      for (let q = 0; q < 60; q++) {
        const a = ra(0, 6.28), d = ra(13, 38), x = VX + Math.cos(a) * d, z = VZ + Math.sin(a) * d, y = alto(x, z), H = ra(12, 20); if (y < 1.5 || dCam(x, z) < 5 || ter.bio(x, z) !== 5) continue;
        let ok = true; for (let k = .2; k < 1 && ok; k += .05) { const cx = JET[j].x + (x - JET[j].x) * k, cz = JET[j].z + (z - JET[j].z) * k, cy = Y0 + 8 + (y - Y0 - 8) * k + H * 4 * k * (1 - k); if (dCam(cx, cz) < 3.2 && cy - alto(cx, cz) < 6) ok = false; }
        if (ok) return [x, y, z, H];
      }
      return null;
    };
    for (let i = 0; i < NBO; i++) { const pts = [cae(i % 2), cae(i % 2), cae(i % 2)].filter(Boolean); if (pts.length) BOM.push({ j: i % 2, pts, P: ra(4.2, 7), off: ra(0, 7), F: ra(2.3, 3.1), s: ra(.7, 1.05) }); }
    const NB = NSP + (NBO + 1) * (NTR + 2), imB = new T.InstancedMesh(ICO(1), mBrasa, NB); imB.frustumCulled = false; gE.add(imB); for (let i = 0; i < NB; i++) nada(imB, i);
    // la columna de humo y ceniza, el vapor de la barrera y la humareda donde cae cada bomba
    const NA = 40, NV = 5, CEN = polar(aE, 2.6), ASH = [], imH = new T.InstancedMesh(copo, new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#2c2628', emissiveIntensity: 1 }), NA + NV + NBO); imH.frustumCulled = false; gE.add(imH);
    for (let i = 0; i < NA + NV + NBO; i++) { nada(imH, i); imH.setColorAt(i, col.set(i < NA ? ['#4a4347', '#5d5459', '#3b3539', '#6f6469'][i % 4] : i < NA + NV ? '#e2dad8' : '#8d8286')); }
    for (let i = 0; i < NA; i++) ASH.push({ a: ra(0, 6.28), d: ra(0, 3.6), f: i / NA + ra(0, .02), k: ra(.8, 1.25), g: ra(0, 6) });
    const VAP = []; for (let i = 0; i < NV; i++) VAP.push({ x: ra(-1.3, 1.3), z: ra(-.5, .5), f: i / NV, s: ra(.45, .8) });
    // el resplandor: las paredes del cráter encendidas por dentro y bolas de fuego suave sobre los chorros
    const gW = new T.BufferGeometry(); { const pos = [], cl = [], idx = [], na = 36, nr = 4; for (let i = 0; i <= na; i++) for (let j = 0; j <= nr; j++) { const a = i / na * PI * 2, r = 5.9 + j / nr * 5.2, x = VX + Math.cos(a) * r, z = VZ + Math.sin(a) * r, k = 1 - j / nr; pos.push(x, Math.max(alto(x, z), Y0) + .14, z); cl.push(1.5 * k, .46 * k, .08 * k); if (i && j) { const q = i * (nr + 1) + j; idx.push(q - nr - 2, q - 1, q - nr - 1, q - nr - 1, q - 1, q); } } gW.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gW.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); gW.setIndex(idx); }
    const pared = new T.Mesh(gW, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); pared.frustumCulled = false; gE.add(pared);
    const NG = 6, imG = new T.InstancedMesh(BAJA(), new T.MeshBasicMaterial({ color: new T.Color(1.0, .33, .06), transparent: true, opacity: .2, blending: T.AdditiveBlending, depthWrite: false }), NG); imG.frustumCulled = false; gE.add(imG);
    // la barrera que cierra el camino corto de la quebrada: rocas que humean, lava fresca y su letrero
    const eB = arista(X1, QC0), iB = Math.min(6, eB.pts.length - 2), pB = eB.pts[iB], pA = eB.pts[iB - 1], pC = eB.pts[iB + 1], yawB = Math.atan2(pA.x - pC.x, pA.z - pC.z), incl = Math.atan2(pC.y - pA.y, Math.hypot(pC.x - pA.x, pC.z - pA.z));
    const gB = new T.Group(), gR = new T.Group(), roc = new T.Group(), gri = new T.Group();
    for (const [x, y, z, rx, ry, rz, k] of [[0, .5, 0, 1.25, 1.0, 1.0, 2], [-1.3, .4, .1, .95, .78, .9, 0], [1.35, .38, -.1, 1.0, .72, .95, 1], [.35, 1.3, -.1, .55, .5, .55, 3], [-.55, .25, .8, .5, .42, .5, 1], [.85, .22, .75, .45, .38, .45, 0], [-.3, .3, -.85, .7, .5, .6, 3]]) { const m = elip(rx, ry, rz, BAS[k], null, 0); m.rotation.set(x * 2, y * 5, z * 3); roc.add(at(m, x, y, z)); }
    for (const [x, y, z, s] of [[-.66, .5, .42, .36], [.68, .44, .36, .34], [.05, .98, .5, .3], [-.1, .2, .95, .42], [1.0, .15, .6, .28]]) { const m = new T.Mesh(BAJA(), mBrasa); m.scale.set(s, s * .7, s); gri.add(at(m, x, y, z)); }
    const gL = new T.BufferGeometry(); { const pos = [], uv = [], idx = [], ws = [.95, .92, .82, .62, .26]; ws.forEach((w, j) => { const z = .5 + j * .32; for (const s of [-1, 0, 1]) { pos.push(s * w, s ? .08 : .17, z); uv.push((s + 1) / 2, z * .8); } if (j) { const q = j * 3; idx.push(q - 3, q, q - 2, q - 2, q, q + 1, q - 2, q + 1, q - 1, q - 1, q + 1, q + 2); } }); gL.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gL.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); gL.setIndex(idx); }
    gR.add(MUNDO.fusionar(roc), MUNDO.fusionar(gri), new T.Mesh(gL, ctx.flujo({ a: '#ff4310', b: '#ffcf3a', espuma: '#5a1206', vel: 1.3, bandas: 5, brillo: 2.1, orilla: .25, doble: 1 }))); gR.rotation.order = 'YXZ'; gR.rotation.set(incl, 0, 0);
    const car = new T.Group(), rb = K.box(.62, .62, .12, '#ffc93d', { r: .2 }); rb.rotation.z = PI / 4;
    car.add(at(K.cyl(.09, .11, 2.5, '#5a3a3a'), 0, 1.25, 0), at(K.box(2.7, .78, .14, '#e8364a', { r: .3 }), 0, 1.85, .02), at(P.rotulo('CAMINO CERRADO', 2.45, .56, '#e8364a', '#ffffff'), 0, 1.85, .1), at(rb, 0, 2.72, .02), at(P.rotulo('!', .4, .4, '#ffc93d', '#3d3136'), 0, 2.72, .09));
    { const lx = 1.8, lz = .45, c = Math.cos(yawB), s = Math.sin(yawB), wx = pB.x + c * lx + s * lz, wz = pB.z - s * lx + c * lz, f = MUNDO.fusionar(car); f.rotation.y = -.25; gB.add(gR, at(f, lx, alto(wx, wz) - pB.y - .1, lz)); }
    gB.rotation.y = yawB; gB.position.set(pB.x, pB.y + .02, pB.z); gB.visible = false; gB.traverse(m => { m.frustumCulled = false; }); gE.add(gB);
    ctx.estado('erupcion', v => {
      v = !!v; if (v === ER.on) return; ER.on = v; if (v) { gE.visible = true; ER.t0 = ahora; }
      mLava.uniforms.vel.value = v ? 3.3 : 1.5; mFoso.uniforms.vel.value = v ? 1.5 : .5;   // la lava corre más rápido
      if (mHumo) { HUMO.forEach((h, i) => { if (h.o.pulso) mHumo.setColorAt(i, col.set(v ? (i % 2 ? '#e39a6c' : '#f2b88c') : (i % 2 && h.o.c2 ? h.o.c2 : h.o.c || '#ffffff'))); }); mHumo.instanceColor.needsUpdate = true; }   // el humo del cráter se tiñe de fuego
    });
    const bomba = (base, J, E, k, s) => {   // una bomba y su estela a lo largo de la curva; k = 0 (sale) … 1 (cae)
      for (let q = 0; q < NTR; q++) { const kk = k - q * .035; if (kk <= 0 || kk >= 1) { nada(imB, base + q); continue; } dm.position.set(J.x + (E[0] - J.x) * kk, Y0 + 8 + (E[1] - Y0 - 8) * kk + E[3] * 4 * kk * (1 - kk), J.z + (E[2] - J.z) * kk); dm.rotation.set(kk * 9, kk * 6, 0); dm.scale.setScalar(s * TAM[q] * Math.min(1, kk * 10)); dm.updateMatrix(); imB.setMatrixAt(base + q, dm.matrix); }
    };
    const fogon = (i, E, v, s) => { if (v <= 0 || v >= 1.3) return nada(imB, i); const r = s * (1.2 + 2.2 * v) * (1 - v / 1.3); dm.position.set(E[0], E[1] + .2, E[2]); dm.rotation.set(0, 0, 0); dm.scale.set(r, r * .3, r); dm.updateMatrix(); imB.setMatrixAt(i, dm.matrix); };
    const EB = [pB.x, pB.y + .4, pB.z, 26];
    vivos.push((t, dt) => {
      if (!ER.on && ER.k <= 0) return;
      ER.k = clamp(ER.k + (ER.on ? dt / 1.4 : -dt / 1.8), 0, 1); const K1 = ER.k, tb = t - ER.t0;
      if (K1 <= 0) { gE.visible = false; furia = 0; mLava.uniforms.brillo.value = 2.0; mFoso.uniforms.brillo.value = 2.3; return; }
      furia = K1; mLava.uniforms.brillo.value = 2.0 + K1 * (.8 + .12 * Math.sin(t * 5)); mFoso.uniforms.brillo.value = 2.3 + K1;
      JET.forEach((j, i) => { j.h = K1 * (11.5 + 3 * Math.sin(t * 1.3 + j.f) + 1.4 * Math.sin(t * 3.7 + j.f * 2)); j.m.scale.set(1.45 + .2 * Math.sin(t * 6 + i), Math.max(.01, j.h), 1.45 + .2 * Math.cos(t * 5 + i)); j.cab.position.set(j.x, Y0 + j.h * .97, j.z); j.cab.scale.setScalar(Math.max(.01, K1 * (1.15 + .2 * Math.sin(t * 9 + i)))); });
      SPR.forEach((p, i) => { const J = JET[p.j], u = ((t / p.p + p.f) % 1) * p.p, y = Y0 + J.h * .93 + p.up * u - 6 * u * u; if (y < Y0) return nada(imB, i); dm.position.set(J.x + Math.cos(p.a) * p.v * u, y, J.z + Math.sin(p.a) * p.v * u); dm.rotation.set(0, 0, 0); dm.scale.setScalar(p.s * K1 * (1 - .5 * u / p.p)); dm.updateMatrix(); imB.setMatrixAt(i, dm.matrix); });
      BOM.forEach((b, i) => { const tau = (t + b.off) / b.P, ci = Math.floor(tau), u = (tau - ci) * b.P, E = b.pts[ci % b.pts.length], base = NSP + i * (NTR + 2); bomba(base, JET[b.j], E, u / b.F, b.s * K1); fogon(base + NTR, E, u - b.F, b.s * K1);
        const v = (u - b.F) / 1.9, ih = NA + NV + i; if (v <= 0 || v >= 1) nada(imH, ih); else { dm.position.set(E[0], E[1] + .6 + 3.6 * v, E[2]); dm.rotation.set(0, i + t * .3, 0); dm.scale.setScalar(K1 * (.7 + 1.5 * v) * Math.min(1, v * 6) * Math.min(1, (1 - v) * 2.5)); dm.updateMatrix(); imH.setMatrixAt(ih, dm.matrix); } });
      // la bomba que cae en el camino corto y lo deja cerrado
      { const base = NSP + NBO * (NTR + 2); bomba(base, JET[0], EB, ER.on ? tb / 2.4 : 2, .95); fogon(base + NTR, EB, ER.on ? tb - 2.4 : 9, 1.1); }
      ER.bk = ER.on ? Math.max(ER.bk, ss(2.3, 2.9, tb)) : Math.min(ER.bk, K1); gB.visible = ER.bk > .003; if (gB.visible) gB.scale.setScalar(Math.max(.001, sal(ER.bk)));
      ASH.forEach((h, i) => { const k = (t / 9.5 + h.f) % 1, s = (2.0 + 8 * k) * h.k * Math.min(1, k * 7) * Math.min(1, (1 - k) * 3) * K1; dm.position.set(CEN[0] + Math.cos(h.a) * h.d * (1 + 2 * k) + 18 * k * k + Math.sin(t * .5 + i) * .8 * k, Y0 + 9.5 + 64 * k * (1.5 - .5 * k), CEN[1] + Math.sin(h.a) * h.d * (1 + 2 * k) + 4 * k * k); dm.rotation.set(0, h.g + t * .12, 0); dm.scale.setScalar(Math.max(.001, s)); dm.updateMatrix(); imH.setMatrixAt(i, dm.matrix); });
      VAP.forEach((p, i) => { const k = (t / 3.2 + p.f) % 1, s = p.s * (.5 + .9 * k) * Math.min(1, k * 7) * Math.min(1, (1 - k) * 2.6) * ER.bk; dm.position.set(pB.x + p.x * Math.cos(yawB) + p.z * Math.sin(yawB) + .5 * k * k, pB.y + 1.0 + 4.6 * k, pB.z - p.x * Math.sin(yawB) + p.z * Math.cos(yawB)); dm.rotation.set(0, i * 1.7 + t * .2, 0); dm.scale.setScalar(Math.max(.001, s)); dm.updateMatrix(); imH.setMatrixAt(NA + i, dm.matrix); });
      imB.instanceMatrix.needsUpdate = imH.instanceMatrix.needsUpdate = true;
      pared.material.opacity = K1 * (.78 + .22 * Math.sin(t * 3.1));
      for (let i = 0; i < NG; i++) { const J = JET[i % 2], q = i >> 1, s = K1 * (2.6 + q * 1.1) * (1 + .12 * Math.sin(t * 4 + i * 2)); dm.position.set(J.x, Y0 + J.h * (.25 + q * .36), J.z); dm.rotation.set(0, 0, 0); dm.scale.setScalar(Math.max(.001, s)); dm.updateMatrix(); imG.setMatrixAt(i, dm.matrix); } imG.instanceMatrix.needsUpdate = true;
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
    for (let i = 0; i < vivos.length; i++) vivos[i](t, dt);   // lo nuevo: arañitas, puerta del túnel, burbujas, piedras, murciélagos y erupción
  });

  /* ---------- lugares para la cámara ---------- */
  ctx.lugar('volcan', { x: 58, z: -62, d: 118, az: 2.5, el: .5 });
  ctx.lugar('aranas', { x: 31, z: -74, d: 42, az: -.3, el: .45, dy: 4 });
  ctx.lugar('crater', { x: VX, z: VZ, d: 30, az: 2.3, el: .5, dy: 1 });
  ctx.lugar('cima', { x: VX, z: VZ, d: 21, az: Math.atan2(SP[SP.length - 1].x - VX, SP[SP.length - 1].z - VZ) + .55, el: .36, dy: 3.4 });
  ctx.lugar('atajo', { x: ATA.ent.x - .45, z: ATA.ent.z + .35, d: 8.5, az: ATA.ent.ang + .26, el: .28, dy: 1.6, n: 'El túnel de lava', zona: 'El Volcán' });
});
