'use strict';
/* La pradera del este: la granja, los sembradíos de colores, el molino de viento, el molino de agua,
   los animales, el globo y el arcoíris de la cascada. No tiene casillas: es paisaje que se ve desde
   la altura, desde la playa y desde los puentes de la Odisea. */
MUNDO.zona('pradera', ctx => {
  const { T, K, P, C, M, at, pon, siembra, tapiz, alto, anim, rnd, rr, pick, PI, vivo, raiz, mix } = ctx, G = P.G, ter = ctx.ter, est = ctx.est;
  const esf = new T.SphereGeometry(1, 10, 7), esf2 = new T.SphereGeometry(1, 8, 5), esf3 = new T.SphereGeometry(1, 6, 4);
  // bolas: mientras más chicas, menos caras
  const B = (rx, ry, rz, c, o) => { const R = Math.max(rx, ry, rz), m = M(R < .3 ? esf3 : R < 1 ? esf2 : esf, c, o); m.scale.set(rx, ry, rz); return m; };
  const B3 = (rx, ry, rz, c, o) => { const m = M(esf3, c, o); m.scale.set(rx, ry, rz); return m; };
  const b = (r, c, o) => { const m = M(r < .17 ? esf3 : esf2, c, o); m.scale.setScalar(r); return m; };
  const caja = (w, h, d, c) => K.box(w, h, d, c, { sharp: 1 });
  const rot = (o, x, y, z) => { o.rotation.set(x || 0, y || 0, z || 0); return o; };
  const funde = g => MUNDO.fusionar(g), uno = g => funde(g).children[0];
  const sinSombra = g => { g.traverse(m => { m.castShadow = false; }); return g; };
  const ss = (a, c, x) => { const k = Math.max(0, Math.min(1, (x - a) / (c - a))); return k * k * (3 - 2 * k); };
  const une = gs => { const pos = [], col = [], nor = []; for (const g0 of gs) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, c = g.attributes.color, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); if (c) col.push(c.getX(i), c.getY(i), c.getZ(i)); else col.push(1, 1, 1); if (q) nor.push(q.getX(i), q.getY(i), q.getZ(i)); else nor.push(0, 1, 0); } } const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); r.setAttribute('color', new T.Float32BufferAttribute(col, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return r; };
  const ORO = '#ffc93d', ROJO = '#d9463e', BL = '#fffaf0', MAD = C.madera, MAD2 = C.madera2, OSC = '#3b3340', PIEDRA = '#d8cfc0';
  const tri = (pts, d) => { const s = new T.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); s.closePath(); const q = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); q.translate(0, 0, -d / 2); return q; };

  /* ---------- el río, para poner cosas en sus orillas ---------- */
  const RIO = ter.RIO, pr = [], NR = 60;
  for (let i = 0; i <= NR; i++) { const t = i / NR, f = t * (RIO.length - 1), k = Math.min(RIO.length - 2, Math.floor(f)), u = f - k, a = RIO[k], c = RIO[k + 1]; pr.push(new T.Vector3(a[0] + (c[0] - a[0]) * u, ter.RIOY[0] + (ter.RIOY[1] - ter.RIOY[0]) * t, a[1] + (c[1] - a[1]) * u)); }
  const rio = new T.CatmullRomCurve3(pr).getSpacedPoints(140);
  let kRio = 0; const dRio = (x, z) => { let d = 1e9; for (let i = 0; i < rio.length; i++) { const q = Math.hypot(x - rio[i].x, z - rio[i].z); if (q < d) { d = q; kRio = i; } } return d; };
  const enRio = (x, z) => { dRio(x, z); const i = kRio, p = rio[i], a = rio[Math.max(0, i - 1)], c = rio[Math.min(rio.length - 1, i + 1)], L = Math.hypot(c.x - a.x, c.z - a.z) || 1; return { x: p.x, y: p.y, z: p.z, tx: (c.x - a.x) / L, tz: (c.z - a.z) / L }; };
  const dPoza = (x, z) => Math.hypot((x - ter.POZA.x) / (ter.POZA.rx + 1.2), (z - ter.POZA.z) / (ter.POZA.rz + 1.2));
  const seco = (x, z, m = 3.4) => dRio(x, z) > m && dPoza(x, z) > 1;

  /* ---------- telas pegadas al suelo: parcelas y senderos en una sola malla ---------- */
  const tela = { pos: [], col: [], idx: [] };
  function parcela(cx, cz, w, d, ang, c1, c2) {
    const nx = Math.max(2, Math.round(w / .8) + 1), nz = Math.max(2, Math.round(d / .8) + 1), base = tela.pos.length / 3, ca = Math.cos(ang), sa = Math.sin(ang), k1 = new T.Color(c1), k2 = new T.Color(c2 || c1);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const u = -w / 2 + w * i / (nx - 1), v = -d / 2 + d * j / (nz - 1), x = cx + u * ca + v * sa, z = cz - u * sa + v * ca, c = j % 2 ? k2 : k1; tela.pos.push(x, alto(x, z) + .1, z); tela.col.push(c.r, c.g, c.b); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = base + j * nx + i, q = a + 1, c = a + nx, e = c + 1; tela.idx.push(a, c, q, q, c, e); }
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) { const u = -w / 2 + w * i / 6, v = -d / 2 + d * j / 4; ctx.ocupa(cx + u * ca + v * sa, cz - u * sa + v * ca, 1.3); }
  }
  function senda(ctrl, w = 1.7, color = '#ead7a8') {
    const cv = new T.CatmullRomCurve3(ctrl.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'), n = Math.max(2, Math.round(cv.getLength() / .8)), res = cv.getSpacedPoints(n), base = tela.pos.length / 3, c = new T.Color(color);
    res.forEach((p, i) => { const a = res[Math.max(0, i - 1)], q = res[Math.min(n, i + 1)], L = Math.hypot(q.x - a.x, q.z - a.z) || 1, nx = (q.z - a.z) / L, nz = -(q.x - a.x) / L; for (const s of [-1, 0, 1]) { const x = p.x + nx * s * w / 2, z = p.z + nz * s * w / 2; tela.pos.push(x, alto(x, z) + .07, z); tela.col.push(c.r, c.g, c.b); } if (i % 2 === 0) ctx.ocupa(p.x, p.z, 1.2); });
    for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) { const a = base + i * 3 + s, q = a + 1, k = a + 3, e = k + 1; tela.idx.push(a, k, q, q, k, e); }
  }
  // muchas copias de una pieza chica, todas cosidas en UNA sola malla de colores: lista de { x, z, y, ry, rx, s, sy, c }
  const o3 = new T.Object3D(), cl = new T.Color(), huerta = { pos: [], nor: [], col: [] }, n3 = new T.Matrix3(), v3 = new T.Vector3();
  function plantas(geo, lista) {
    const g = geo.index ? geo.toNonIndexed() : geo, p0 = g.attributes.position, n0 = g.attributes.normal, c0 = g.attributes.color;
    lista.forEach(p => {
      o3.position.set(p.x, p.y ?? alto(p.x, p.z), p.z); o3.rotation.set(p.rx || 0, p.ry || 0, 0); const s = p.s || 1; o3.scale.set(s, s * (p.sy || 1), s); o3.updateMatrix(); n3.getNormalMatrix(o3.matrix); cl.set(p.c || '#ffffff');
      for (let i = 0; i < p0.count; i++) { v3.fromBufferAttribute(p0, i).applyMatrix4(o3.matrix); huerta.pos.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(n0, i).applyMatrix3(n3).normalize(); huerta.nor.push(v3.x, v3.y, v3.z); if (c0) huerta.col.push(c0.getX(i) * cl.r, c0.getY(i) * cl.g, c0.getZ(i) * cl.b); else huerta.col.push(cl.r, cl.g, cl.b); }
    });
  }
  function hileras(cx, cz, w, d, ang, sep, paso, f) { const ca = Math.cos(ang), sa = Math.sin(ang), nf = Math.max(1, Math.floor(d / sep)), nc = Math.max(1, Math.floor(w / paso)); for (let j = 0; j < nf; j++) for (let i = 0; i < nc; i++) { const u = -w / 2 + (i + .5) * w / nc, v = -d / 2 + (j + .5) * d / nf; f(cx + u * ca + v * sa, cz - u * sa + v * ca, j, i); } }
  function valla(pts, c = '#ffffff', cerrada) {
    const L = cerrada ? pts.concat([pts[0]]) : pts;
    for (let i = 1; i < L.length; i++) {
      const a = L[i - 1], q = L[i], d = Math.hypot(q[0] - a[0], q[1] - a[1]), n = Math.max(1, Math.round(d / 2.3));
      for (let k = 0; k < n; k++) {
        const x0 = a[0] + (q[0] - a[0]) * k / n, z0 = a[1] + (q[1] - a[1]) * k / n, x1 = a[0] + (q[0] - a[0]) * (k + 1) / n, z1 = a[1] + (q[1] - a[1]) * (k + 1) / n, y0 = alto(x0, z0), y1 = alto(x1, z1);
        est.add(at(caja(.2, 1.05, .2, c), x0, y0 + .5, z0)); ctx.ocupa(x0, z0, .5);
        for (const h of [.45, .85]) est.add(P.barra([x0, y0 + h, z0], [x1, y1 + h, z1], .06, c, { noShadow: 0 }));
        if (!cerrada && i === L.length - 1 && k === n - 1) est.add(at(caja(.2, 1.05, .2, c), x1, y1 + .5, z1));
      }
    }
  }

  /* ---------- árboles y piezas de campo ---------- */
  const arbolito = (s = 1, c1 = '#5fb95a', c2 = '#84d06a') => { const g = G(at(K.cyl(.24, .34, 1.7, C.trunk), 0, .85, 0), at(B(1.5, 1.35, 1.5, c1), 0, 2.7, 0), at(B(1.05, .95, 1.05, c2), .85, 3.4, .35), at(B(.95, .85, .95, c2), -.8, 3.2, -.4), at(B(.8, .7, .8, c1), .1, 4.0, -.2)); g.scale.setScalar(s); g.rotation.y = rr(0, 6.28); return g; };
  const alamo = (h = 7) => G(at(K.cyl(.16, .22, 1.2, C.trunk), 0, .6, 0), at(B(.78, h / 2, .78, '#58b062'), 0, .9 + h / 2, 0), at(B(.52, h / 3, .52, '#7bcb74'), .12, .9 + h * .68, .08));
  const mata = (r = .7, c = '#6fc15a') => G(at(B(r * 1.2, r * .7, r, c), 0, r * .4, 0), at(B(r * .7, r * .5, r * .7, mix(c, '#ffffff', .14)), r * .7, r * .45, r * .25));
  const penya = (r = 1, c = '#cfc6b8') => { const g = G(at(B(r * 1.25, r * .8, r, c), 0, r * .25, 0)); if (r > .6) g.add(at(B(r * .62, r * .5, r * .6, mix(c, '#000000', .07)), r * .9, r * .1, r * .35)); g.rotation.y = rr(0, 6.28); return g; };
  const paca = () => { const g = G(at(rot(K.cyl(.8, .8, 1.15, '#e8c96a'), 0, 0, PI / 2), 0, .8, 0), at(rot(K.cyl(.5, .5, 1.19, '#d2ab45'), 0, 0, PI / 2), 0, .8, 0), at(rot(K.cyl(.2, .2, 1.22, '#e8c96a'), 0, 0, PI / 2), 0, .8, 0)); g.rotation.y = rr(0, 6.28); return g; };
  const techoDosAguas = (w, h, d, c, c2) => { const g = G(M(tri([[-w / 2, 0], [w / 2, 0], [0, h]], d), c2)), L = Math.hypot(w / 2, h) + .25, a = Math.atan2(h, w / 2); for (const s of [1, -1]) g.add(at(rot(caja(L, .16, d + .5, c), 0, 0, -s * a), s * (w / 4 + .06), h / 2 + .1, 0)); return g; };

  /* ---------- la granja ---------- */
  {
    // granero rojo de techo quebrado; mira hacia +z
    const g = new T.Group(), tej = '#6b5a66';
    g.add(at(caja(6.4, 3.4, 5.0, ROJO), 0, 1.7, 0), at(caja(6.7, .3, 5.3, PIEDRA), 0, .15, 0), at(M(tri([[-3.2, 0], [3.2, 0], [2.25, 1.4], [0, 2.4], [-2.25, 1.4]], 5.0), ROJO), 0, 3.4, 0));
    for (const s of [1, -1]) g.add(at(rot(caja(1.95, .18, 5.6, tej), 0, 0, -s * .95), s * 2.86, 4.14, 0), at(rot(caja(2.75, .18, 5.6, tej), 0, 0, -s * .41), s * 1.2, 5.38, 0), at(caja(.24, 3.4, .24, BL), s * 3.14, 1.7, 2.44), at(caja(.24, 3.4, .24, BL), s * 3.14, 1.7, -2.44));
    g.add(at(caja(6.5, .2, .16, BL), 0, 3.4, 2.5), at(caja(2.9, 2.7, .12, BL), 0, 1.35, 2.52), at(caja(1.0, 1.0, .14, BL), 0, 4.45, 2.52), at(caja(.7, .7, .16, OSC), 0, 4.45, 2.54), at(b(.2, ORO), 0, 6.0, 2.3));
    for (const s of [1, -1]) { g.add(at(caja(1.2, 2.3, .06, ROJO), s * .68, 1.3, 2.58)); for (const r of [.5, -.5]) g.add(at(rot(caja(.13, 2.5, .1, BL), 0, 0, r), s * .68, 1.3, 2.62)); }
    pon(g, 4.6, 10.6, 4.3, { ry: PI / 2 });
    // silo
    const si = G(at(K.cyl(1.5, 1.5, 6.4, '#e9edf0'), 0, 3.2, 0), at(B(1.5, 1.05, 1.5, ROJO), 0, 6.4, 0), at(b(.2, ORO), 0, 7.5, 0)); for (const y of [1.4, 3.2, 5.0]) si.add(at(K.cyl(1.54, 1.54, .16, '#b9c4cf'), 0, y, 0)); si.add(at(caja(.5, 5.6, .1, '#8a93a3'), 0, 3.0, 1.52));
    pon(si, 1.3, 6.4, 1.8);
    // casita
    const ca = P.casa({ w: 4.8, d: 4.2, muro: '#fff7ea', techo: '#e2674a' }); ca.add(at(caja(.7, 1.6, .7, '#c9652f'), 1.3, 3.6, -.8), at(caja(.86, .2, .86, BL), 1.3, 4.45, -.8), at(caja(2.2, .12, 1.3, MAD), 0, .16, 2.7), at(K.cyl(.09, .09, 2.2, BL), .95, 1.2, 3.2), at(K.cyl(.09, .09, 2.2, BL), -.95, 1.2, 3.2), at(rot(caja(2.4, .1, 1.4, '#e2674a'), .25), 0, 2.35, 2.75));
    pon(ca, 3.4, 2.4, 3.2, { ry: PI / 2 });
    // pozo, tractor, carreta, colmenas, tendedero
    const pz = G(at(K.cyl(.95, 1.0, .85, PIEDRA), 0, .42, 0), at(K.cyl(.75, .75, .1, '#3db3ec'), 0, .8, 0), at(caja(.14, 1.7, .14, MAD2), .85, 1.5, 0), at(caja(.14, 1.7, .14, MAD2), -.85, 1.5, 0), at(techoDosAguas(2.4, .8, 1.5, '#e2674a', MAD), 0, 2.3, 0), at(K.cyl(.2, .16, .3, MAD2), .2, 1.2, 0));
    pon(pz, 9.4, 5.6, 1.2, { ry: .4 });
    const tr = new T.Group();
    tr.add(at(K.box(1.2, .9, 2.3, ROJO, { r: .25 }), 0, 1.15, .35), at(K.box(1.26, 1.2, 1.15, ROJO, { r: .2 }), 0, 2.0, -.5), at(caja(1.3, .62, .95, '#3c4a5c'), 0, 2.15, -.5), at(caja(1.02, .62, 1.2, '#3c4a5c'), 0, 2.15, -.5), at(caja(1.45, .12, 1.3, BL), 0, 2.67, -.5), at(caja(1.0, .6, .08, BL), 0, 1.15, 1.52), at(K.cyl(.07, .07, 1.0, OSC), .38, 2.0, 1.0), at(b(.13, '#fff3b0'), .42, 1.45, 1.5), at(b(.13, '#fff3b0'), -.42, 1.45, 1.5));
    for (const s of [1, -1]) tr.add(at(rot(K.cyl(.88, .88, .46, '#2a2a30'), 0, 0, PI / 2), s * .86, .88, -.6), at(rot(K.cyl(.4, .4, .5, ORO), 0, 0, PI / 2), s * .88, .88, -.6), at(rot(K.cyl(.52, .52, .36, '#2a2a30'), 0, 0, PI / 2), s * .78, .52, 1.2), at(rot(K.cyl(.24, .24, .4, ORO), 0, 0, PI / 2), s * .8, .52, 1.2));
    pon(tr, 9.8, 12.4, 1.7, { ry: 2.3 });
    const cr = G(at(caja(1.6, .16, 2.4, MAD), 0, .85, 0), at(B(.8, .7, 1.15, '#e8c96a'), 0, 1.35, 0), at(rot(caja(.1, .1, 1.6, MAD2), -.25), .5, .65, 1.9), at(rot(caja(.1, .1, 1.6, MAD2), -.25), -.5, .65, 1.9)); for (const s of [1, -1]) cr.add(at(rot(K.cyl(.6, .6, .14, MAD2), 0, 0, PI / 2), s * .9, .6, -.2), at(caja(.1, .5, 2.4, MAD2), s * .78, 1.15, 0));
    pon(cr, 8.6, 9.0, 1.5, { ry: -.5 });
    for (const [x, z, c] of [[.9, 13.3, '#ffd43b'], [2.2, 13.9, BL], [.9, 14.7, '#7fc8e8']]) pon(G(at(caja(.7, .55, .7, c), 0, .55, 0), at(caja(.82, .12, .82, MAD2), 0, .88, 0), at(caja(.5, .3, .5, MAD2), 0, .15, 0)), x, z, .6);
    const te = G(at(K.cyl(.08, .1, 2.0, BL), -1.6, 1.0, 0), at(K.cyl(.08, .1, 2.0, BL), 1.6, 1.0, 0), P.barra([-1.6, 1.9, 0], [1.6, 1.9, 0], .03, BL, { noShadow: 0 })); ['#e8554e', '#ffd43b', '#2f7fd6', BL, '#ff8fb1'].forEach((c, i) => te.add(at(caja(.5, .6 + (i % 2) * .15, .04, c), -1.15 + i * .58, 1.56 - (i % 2) * .07, 0)));
    pon(te, 7.6, .4, 1.2, { ry: .2 });
    for (const [x, z, s] of [[2.7, 15.9, 1.1], [7.4, 15.4, 1.0], [12.6, 11.2, .95]]) if (seco(x, z)) pon(arbolito(s), x, z, 1.4);
    valla([[.4, 15.2], [6.2, 15.2]]); valla([[10.6, 14.6], [10.6, 10.8]]);
    for (let i = 0; i < 3; i++) pon(paca(), 6.6 + i * 1.5, 14.0 - (i % 2) * .5, .8);
  }

  /* ---------- senderos de tierra ---------- */
  const pu1 = enRio(17, 6.3), pu2 = enRio(34, 23.7), cruce = (p, d) => [p.x + p.tz * d, p.z - p.tx * d];   // d > 0: orilla este
  senda([[8.6, 12.6], [11.0, 15.6], [11.2, 20], [11.2, 23.8], [11.2, 29.6]]);
  senda([[.8, 23.8], [11.2, 23.8], [22.5, 24], cruce(pu2, -4.6)]);
  senda([[7.6, 8.4], [10.6, 8.6], cruce(pu1, -4.6)]);
  senda([cruce(pu1, 4.6), [24.5, 7.4], [30.2, 9.6], [37, 11.2], [43.2, 10.6]]);
  senda([cruce(pu2, 4.6), [42, 20.4], [48.2, 19.8], [48.8, 14.5], [46.6, 11.6]]);
  senda([[46.8, 9.2], [53, 11.4], [60.2, 13]]);

  /* ---------- sembradíos ---------- */
  {
    const bola5 = new T.SphereGeometry(1, 7, 5), bola4 = new T.SphereGeometry(1, 6, 4), octa = new T.OctahedronGeometry(1, 0), L = { trigo: [], quinua: [], col: [], tulipan: [], calabaza: [], hoja: [], lavanda: [], girasol: [] };
    // A: trigo
    parcela(5.6, 19.4, 8.8, 5.6, 0, '#e9cf8a', '#dfc078');
    hileras(5.6, 19.4, 8.4, 5.4, 0, .42, .4, (x, z) => { x += rr(-.1, .1); z += rr(-.1, .1); L.trigo.push({ x, z, y: alto(x, z) + .06, s: rr(.85, 1.2), sy: rr(.85, 1.3), ry: rr(0, 6), rx: rr(-.16, .16), c: pick(['#f2c84b', '#e9b93a', '#f7d766', '#eec04a']) }); });
    // B: quinua de colores
    parcela(17.2, 20.2, 9.6, 5.0, 0, '#b08a5e', '#9f7a50');
    hileras(17.2, 20.2, 9.2, 4.8, 0, .96, .7, (x, z, j) => L.quinua.push({ x, z, y: alto(x, z) + .62, s: rr(.85, 1.15), ry: rr(0, 6), c: ['#e83e8c', '#ff7a2e', '#ffd23e', '#d9463e', '#b84fd6'][j % 5] }));
    // C: coles
    parcela(5.6, 27.4, 8.8, 5.2, 0, '#9c7a52', '#8d6c47');
    hileras(5.6, 27.4, 8.4, 5.0, 0, 1.0, .95, (x, z) => L.col.push({ x, z, y: alto(x, z) + .28, s: rr(.85, 1.15), ry: rr(0, 6), c: pick(['#8fd46a', '#6fc15a', '#a5e07a', '#c9a6ff']) }));
    // D: tulipanes en franjas
    parcela(18, 27.4, 11, 5.2, 0, '#7fb85a', '#72aa50');
    hileras(18, 27.4, 10.6, 5.0, 0, .62, .5, (x, z, j) => L.tulipan.push({ x, z, y: alto(x, z) + .36, s: rr(.85, 1.15), ry: rr(0, 6), c: ['#e8554e', '#ffd23e', '#ff8fb1', '#ffffff', '#a66bf0', '#ff7a2e', '#e8554e', '#ffd23e'][j % 8] }));
    // E: calabazas
    parcela(42, 16.7, 9, 5.5, .06, '#8f6f4c', '#82633f');
    hileras(42, 16.7, 8.4, 5.0, .06, 1.25, 1.3, (x, z) => { x += rr(-.2, .2); z += rr(-.2, .2); L.calabaza.push({ x, z, y: alto(x, z) + .3, s: rr(.75, 1.25), ry: rr(0, 6), c: pick(['#ff8a1e', '#ff9f2e', '#f27b1c']) }); for (let k = 0; k < 2; k++) L.hoja.push({ x: x + rr(-.5, .5), z: z + rr(-.5, .5), y: alto(x, z) + .18, s: rr(.8, 1.2), ry: rr(0, 6), c: pick(['#5fae4f', '#6fc15a']) }); });
    // F: lavanda
    parcela(43.2, 23.2, 7.6, 4.4, .06, '#a08a6a', '#94805f');
    hileras(43.2, 23.2, 7.2, 4.2, .06, .88, .6, (x, z) => L.lavanda.push({ x, z, y: alto(x, z) + .3, s: rr(.9, 1.15), sy: rr(.9, 1.25), ry: rr(0, 6), c: pick(['#a66bf0', '#8f5fe0', '#b98af5']) }));
    // G: girasoles (miran al sur)
    parcela(20, -4.6, 8.6, 4.8, 0, '#a8845a', '#9a774f');
    hileras(20, -4.6, 8.2, 4.6, 0, 1.15, 1.0, (x, z) => L.girasol.push({ x, z, s: rr(.9, 1.2), ry: rr(-.3, .3) }));
    // H: rastrojo con pacas
    parcela(28.6, -4.6, 6.4, 4.8, 0, '#ecd98f', '#e2cc7c');
    for (const [x, z] of [[26.8, -5.6], [29.2, -3.4], [30.6, -6.0], [27.6, -3.0]]) est.add(at(paca(), x, alto(x, z), z));
    const tr = new T.ConeGeometry(.2, .95, 4); tr.translate(0, .47, 0); plantas(tr, L.trigo);
    const qu = bola4.clone(); qu.scale(.2, .55, .2); plantas(qu, L.quinua);
    const co = bola4.clone(); co.scale(.34, .25, .34); plantas(co, L.col);
    const tu = octa.clone(); tu.scale(.2, .3, .2); plantas(tu, L.tulipan);
    const cb = bola5.clone(); cb.scale(.42, .3, .42); plantas(cb, L.calabaza);
    const ho = octa.clone(); ho.scale(.32, .06, .22); plantas(ho, L.hoja);
    const la = bola4.clone(); la.scale(.44, .4, .4); plantas(la, L.lavanda);
    const gi = uno(G(at(M(new T.CylinderGeometry(.05, .07, 1.5, 5, 1, true), '#5fae4f'), 0, .75, 0), at(rot(M(new T.CylinderGeometry(.42, .42, .08, 10), '#ffd23e'), 1.1), 0, 1.55, .08), at(rot(M(new T.CylinderGeometry(.22, .22, .12, 8), '#7a4f2e'), 1.1), 0, 1.57, .12), at(B3(.26, .05, .14, '#5fae4f'), .2, .8, 0)));
    plantas(gi.geometry, L.girasol); huerta.mat = gi.material;
    // espantapájaros
    const es = G(at(caja(.12, 2.2, .12, MAD2), 0, 1.1, 0), at(caja(1.8, .12, .12, MAD2), 0, 1.7, 0), at(K.box(.8, .8, .45, '#e8554e', { r: .3 }), 0, 1.5, 0), at(b(.34, '#f1dca7'), 0, 2.3, 0), at(K.cone(.5, .5, '#d9b24f'), 0, 2.72, 0), at(K.cyl(.62, .62, .06, '#d9b24f'), 0, 2.5, 0), at(b(.06, OSC), .12, 2.34, .3), at(b(.06, OSC), -.12, 2.34, .3), at(B(.16, .14, .26, OSC), .8, 1.9, 0), at(caja(.3, .5, .1, '#2f7fd6'), .2, .85, .05), at(caja(.3, .5, .1, '#2f7fd6'), -.2, .85, .05));
    est.add(at(rot(es, 0, .4), 6.2, alto(6.2, 19.2), 19.2));
    valla([[.8, 16.2], [.8, 22.6]], MAD); valla([[12.2, 30.4], [23.8, 30.4]], MAD); valla([[1, 30.4], [10.2, 30.4]], MAD); valla([[37.2, 13.6], [46.8, 13.9]], MAD); valla([[24.8, -1.8], [15.6, -1.8]], MAD);
  }

  /* ---------- el huerto ---------- */
  {
    const frutas = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const x = 33.6 + i * 2.6 + (j % 2) * .3, z = -5.2 + j * 2.4; if (!seco(x, z)) continue;
      const c = pick(['#e8554e', '#ff9f2e', '#ffd23e']); pon(G(at(K.cyl(.16, .22, 1.2, C.trunk), 0, .6, 0), at(B(1.05, .95, 1.05, '#58b062'), 0, 1.95, 0), at(B(.7, .6, .7, '#7bcb74'), .35, 2.5, .2)), x, z, 1.0);
      for (let k = 0; k < 5; k++) { const a = rr(0, 6.28), h = rr(-.4, .5), r = Math.sqrt(Math.max(.1, 1 - h * h)); frutas.push({ x: x + Math.cos(a) * r * 1.05, z: z + Math.sin(a) * r * 1.05, y: alto(x, z) + 1.95 + h * .9, s: 1, c }); }
    }
    plantas(new T.SphereGeometry(.14, 6, 4), frutas);
    valla([[32.2, -6.6], [42.6, -6.6], [42.6, -.5], [32.2, -.5]], '#ffffff', true);
    for (const [x, z] of [[31, -2.2], [43.8, -3]]) pon(G(at(caja(.6, .5, .6, MAD), 0, .25, 0), at(b(.16, '#e8554e'), .1, .58, .1), at(b(.16, '#ffd23e'), -.12, .58, -.05), at(b(.16, '#e8554e'), .05, .6, -.15)), x, z, .6);
  }

  /* ---------- el molino de viento ---------- */
  {
    const MX = 44.6, MZ = 9.4, ry = .55, g = new T.Group();
    g.add(at(K.cyl(2.7, 2.9, .7, PIEDRA), 0, .35, 0), at(K.cyl(1.75, 2.45, 7.6, BL), 0, 4.5, 0), at(K.cyl(2.1, 2.1, .26, MAD2), 0, 5.3, 0), at(K.cone(2.15, 2.4, ROJO), 0, 9.5, 0), at(b(.24, ORO), 0, 10.8, 0), at(K.cyl(1.82, 1.82, .3, '#2f7fd6'), 0, 8.2, 0));
    g.add(at(K.box(1.1, 1.9, .4, MAD2, { r: .3 }), 0, 1.6, 2.26), at(K.box(.7, .85, .4, '#3c4a5c', { r: .3 }), 0, 4.1, 2.0), at(K.box(.6, .7, .4, '#3c4a5c', { r: .3 }), 1.55, 6.6, 1.0), at(K.box(.6, .7, .4, '#3c4a5c', { r: .3 }), -1.55, 3.0, 1.6), at(rot(K.cyl(.22, .22, 1.6, MAD2), PI / 2), 0, 8.0, 1.9));
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; g.add(at(caja(.1, .7, .1, BL), Math.sin(a) * 2.02, 5.75, Math.cos(a) * 2.02)); }
    pon(g, MX, MZ, 3.2, { ry });
    const as = new T.Group();
    for (let k = 0; k < 4; k++) { const p = new T.Group(); p.add(at(caja(.18, 5.2, .14, MAD2), 0, 2.7, 0), at(K.box(1.3, 3.9, .08, '#fff3d6', { r: .2 }), .68, 3.15, 0)); for (let j = 0; j < 4; j++) p.add(at(caja(1.3, .07, .12, MAD), .68, 1.6 + j * 1.05, 0)); p.rotation.z = k * PI / 2; as.add(p); }
    as.add(at(b(.4, ORO), 0, 0, .1));
    const aspas = funde(as), eje = new T.Group(), sost = new T.Group(); eje.position.set(0, 8.0, 2.75); eje.rotation.x = -.1; eje.add(aspas); sost.position.set(MX, alto(MX, MZ), MZ); sost.rotation.y = ry; sost.add(eje); vivo.add(sost);
    anim(t => { aspas.rotation.z = -t * .8; });
    for (let i = 0; i < 4; i++) { const a = 1.2 + i * 1.1, x = MX + Math.cos(a) * 4.6, z = MZ + Math.sin(a) * 4.4; if (ctx.libre(x, z, .8)) pon(i % 2 ? mata(.8) : G(at(K.cyl(.36, .4, .9, '#f1e3c8'), 0, .45, 0), at(K.cyl(.38, .38, .1, MAD2), 0, .9, 0)), x, z, .8); }
  }

  /* ---------- el molino de agua y los dos puentecitos ---------- */
  {
    const p = enRio(24.3, 15.7), nx = p.tz, nz = -p.tx, th = Math.atan2(-nz, nx), hx = p.x + nx * 5.0, hz = p.z + nz * 5.0, g = new T.Group();
    g.add(at(caja(4.4, 1.0, 3.8, PIEDRA), 0, .5, 0), at(caja(4.2, 2.6, 3.6, '#f3e3c6'), 0, 2.2, 0), at(techoDosAguas(4.7, 1.7, 3.6, '#c9652f', '#f3e3c6'), 0, 3.5, 0), at(caja(.12, 1.7, .9, MAD2), 2.12, 1.75, .6), at(caja(.12, .8, .8, '#3c4a5c'), 2.12, 2.4, -.9), at(caja(.9, .8, .12, '#3c4a5c'), 0, 2.4, 1.82), at(caja(.9, .8, .12, '#3c4a5c'), 0, 2.4, -1.82), at(rot(K.cyl(.16, .16, 1.9, MAD2), 0, 0, PI / 2), -2.9, .4, 0), at(caja(.6, 1.5, .6, '#c9652f'), -1.2, 4.6, .9));
    pon(g, hx, hz, 3, { ry: th, y: Math.min(alto(hx, hz), p.y + 1.6) });
    const ru = new T.Group(), aro = new T.TorusGeometry(2.0, .13, 5, 18);
    for (const s of [1, -1]) { ru.add(at(M(aro, MAD2), 0, 0, s * .42)); for (let k = 0; k < 4; k++) ru.add(at(rot(caja(3.9, .1, .1, MAD), 0, 0, k * PI / 4), 0, 0, s * .42)); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; ru.add(at(rot(caja(.55, .08, .95, MAD), 0, 0, a), Math.cos(a) * 1.95, Math.sin(a) * 1.95, 0)); }
    ru.add(at(rot(K.cyl(.16, .16, 1.5, MAD2), PI / 2), 0, 0, 0));
    const rueda = funde(ru), s1 = new T.Group(), s2 = new T.Group(); s2.rotation.y = PI / 2; s2.add(rueda); s1.position.set(p.x + nx * 2.1, p.y + 1.35, p.z + nz * 2.1); s1.rotation.y = th; s1.add(s2); vivo.add(s1);
    anim(t => { rueda.rotation.z = t * 1.1; });
    // puentecitos de arco
    const puentecito = (span = 7.6, sube = 1.2, w = 1.9) => {
      const q = new T.Group(), R = (span * span / 4 + sube * sube) / (2 * sube), a0 = Math.asin(span / 2 / R), n = 9, pt = i => { const a = -a0 + (i + .5) * 2 * a0 / n; return [Math.sin(a) * R, Math.cos(a) * R - (R - sube), a]; };
      for (let i = 0; i < n; i++) { const [x, y, a] = pt(i); q.add(at(rot(caja(2 * a0 * R / n + .05, .2, w, i % 2 ? MAD : MAD2), 0, 0, -a), x, y, 0)); if (i % 2 === 0) for (const s of [1, -1]) q.add(at(caja(.14, 1.0, .14, BL), x, y + .5, s * (w / 2 - .09))); }
      for (const s of [1, -1]) { for (let i = 0; i + 2 < n + 1 && i < n - 1; i += 2) { const a = pt(i), c = pt(i + 2); q.add(P.barra([a[0], a[1] + .98, s * (w / 2 - .09)], [c[0], c[1] + .98, s * (w / 2 - .09)], .06, BL, { noShadow: 0 }), P.barra([a[0], a[1] + .55, s * (w / 2 - .09)], [c[0], c[1] + .55, s * (w / 2 - .09)], .045, BL, { noShadow: 0 })); } q.add(at(K.box(1.1, 1.5, w + .3, '#e3d9c6', { r: .15 }), s * (span / 2 + .3), -.62, 0)); }
      return q;
    };
    for (const pu of [pu1, pu2]) { const a = cruce(pu, -3.8), c = cruce(pu, 3.8), y = Math.max(pu.y + .9, (alto(a[0], a[1]) + alto(c[0], c[1])) / 2 - .1), q = puentecito(); q.position.set(pu.x, y, pu.z); q.rotation.y = Math.atan2(pu.tx, pu.tz) + PI / 2; est.add(q); ctx.ocupa(a[0], a[1], 1.6); ctx.ocupa(c[0], c[1], 1.6); }
  }

  /* ---------- animales: cuerpos quietos y cabezas que pastan (dos mallas por especie) ---------- */
  function rebano(cuerpo, cabeza, piv, lista, mover) {
    if (!lista.length) return; const fh = uno(cabeza), n = lista.length, ih = new T.InstancedMesh(fh.geometry, fh.material, n), mh = new T.Matrix4(), mb = [];
    lista.forEach((a, i) => { const y = alto(a.x, a.z), c = cuerpo(a.c || '#ffffff'); c.position.set(a.x, y, a.z); c.rotation.y = a.ry; c.scale.setScalar(a.s || 1); est.add(c); o3.position.set(a.x, y, a.z); o3.rotation.set(0, a.ry, 0); o3.scale.setScalar(a.s || 1); o3.updateMatrix(); mb.push(o3.matrix.clone()); ih.setColorAt(i, cl.set(a.c || '#ffffff')); ctx.ocupa(a.x, a.z, 1); });
    const pone = t => { lista.forEach((a, i) => { const r = mover(t, i); o3.position.set(piv[0], piv[1], piv[2]); o3.rotation.set(r[0], r[1], 0); o3.scale.setScalar(1); o3.updateMatrix(); mh.multiplyMatrices(mb[i], o3.matrix); ih.setMatrixAt(i, mh); }); ih.instanceMatrix.needsUpdate = true; };
    pone(0); ih.castShadow = false; ih.receiveShadow = true; ih.computeBoundingSphere(); raiz.add(ih); anim(pone);
  }
  const reparte = (n, caja4, r, ok) => { const L = []; for (let i = 0; i < n * 60 && L.length < n; i++) { const x = rr(caja4[0], caja4[1]), z = rr(caja4[2], caja4[3]); if (!seco(x, z) || !ctx.libre(x, z, r) || (ok && !ok(x, z)) || L.some(q => Math.hypot(q.x - x, q.z - z) < r * 2.2)) continue; L.push({ x, z, ry: rr(0, 6.28), s: rr(.9, 1.12) }); } return L; };
  const pasta = (vel, fase) => (t, i) => { const g = .5 + .5 * Math.sin(t * vel + i * fase), abajo = ss(.35, .65, g); return [.08 + .8 * abajo + .05 * Math.sin(t * 7 + i) * abajo, .3 * Math.sin(t * .31 + i * 1.3) * (1 - abajo)]; };
  {
    // ovejas en la ladera
    const cu = () => { const q = G(at(B(.55, .5, .72, '#ffffff'), 0, .78, 0), at(b(.36, '#f6f1e6'), .2, 1.05, -.25), at(b(.34, '#f6f1e6'), -.22, 1.02, .2), at(b(.3, '#ffffff'), 0, .98, -.55), at(b(.14, '#ffffff'), 0, .85, -.82)); for (const sx of [1, -1]) for (const sz of [.4, -.4]) q.add(at(caja(.13, .46, .13, OSC), sx * .28, .23, sz)); return q; };
    const ca = G(at(B(.25, .28, .32, OSC), 0, .03, .2), at(b(.2, '#ffffff'), 0, .28, .04)); for (const s of [1, -1]) ca.add(at(B(.16, .07, .09, OSC), s * .3, .1, .12), at(caja(.07, .07, .05, '#ffffff'), s * .13, .12, .5));
    valla([[48.9, .7], [58.6, .6], [58.2, 6.8], [49.3, 7.8]], '#ffffff', true);
    pon(G(at(caja(2.2, .5, .7, MAD2), 0, .35, 0), at(caja(2.0, .1, .5, '#3db3ec'), 0, .58, 0)), 53.2, 6.7, .4, { ry: .1 });
    rebano(cu, ca, [0, .92, .6], reparte(8, [50, 57.5, 1.6, 5.7], .82), pasta(.45, 2.1));
    // vacas en su potrero
    const vc = () => { const q = G(at(K.box(1.0, .95, 1.7, '#ffffff', { r: .3 }), 0, 1.08, 0), at(B(.36, .3, .5, '#2f2a33'), .36, 1.36, .3), at(B(.34, .3, .44, '#2f2a33'), -.4, 1.1, -.4), at(B(.3, .2, .36, '#2f2a33'), .1, 1.5, -.5), at(B(.26, .18, .3, '#ffb3c1'), 0, .56, -.35), at(caja(.07, .7, .07, '#ffffff'), 0, 1.1, -.9), at(b(.1, '#2f2a33'), 0, .72, -.9)); for (const sx of [1, -1]) for (const sz of [.6, -.6]) q.add(at(caja(.2, .62, .2, '#ffffff'), sx * .32, .37, sz), at(caja(.22, .12, .22, '#2f2a33'), sx * .32, .06, sz)); return q; };
    const vh = G(at(K.box(.6, .6, .7, '#ffffff', { r: .3 }), 0, 0, .3), at(K.box(.5, .34, .3, '#ffb3c1', { r: .4 }), 0, -.12, .68), at(B(.2, .2, .1, '#2f2a33'), .2, .14, .6)); for (const s of [1, -1]) vh.add(at(rot(K.cone(.08, .26, '#f4e7c5'), 0, 0, -s * .5), s * .3, .38, .2), at(B(.16, .08, .1, '#2f2a33'), s * .42, .14, .15), at(caja(.1, .1, .06, '#2f2a33'), s * .2, .1, .68));
    valla([[26.6, .5], [39.4, .6], [39.8, 7.4], [30.4, 7.6]], '#ffffff', true);
    rebano(vc, vh, [0, 1.28, .85], reparte(4, [28.6, 38.6, 1.6, 6.5], 1.4), pasta(.3, 1.7));
    // llamas sueltas junto al molino
    const lc = c => { const q = G(at(B(.5, .52, .85, c), 0, 1.15, 0), at(b(.34, c), 0, 1.3, -.5), at(b(.16, c), 0, 1.25, -.95), at(K.box(1.04, .5, .66, '#e83e8c', { r: .3 }), 0, 1.22, 0), at(caja(1.06, .52, .14, '#ffd23e'), 0, 1.22, .12), at(caja(1.06, .52, .14, '#2fb8a6'), 0, 1.22, -.14)); for (const sx of [1, -1]) for (const sz of [.5, -.5]) q.add(at(caja(.15, .8, .15, c), sx * .25, .4, sz), at(caja(.17, .1, .17, OSC), sx * .25, .05, sz)); return q; };
    const lh = G(at(B(.22, .62, .22, '#ffffff'), 0, .5, .08), at(B(.22, .2, .32, '#ffffff'), 0, 1.12, .22), at(b(.12, '#e9d7b7'), 0, 1.06, .5)); for (const s of [1, -1]) lh.add(at(K.cone(.07, .26, '#ffffff'), s * .12, 1.38, .12), at(b(.07, '#e83e8c'), s * .12, 1.52, .12), at(caja(.07, .07, .05, OSC), s * .15, 1.16, .44));
    const ll = reparte(4, [40.4, 47.6, 1.2, 6.2], 1.3); ll.forEach((a, i) => { a.c = ['#ffffff', '#f1e3c8', '#e6cfa6', '#ffffff'][i]; });
    rebano(lc, lh, [0, 1.5, .6], ll, (t, i) => [.06 * Math.sin(t * .9 + i * 2) + .5 * ss(.8, 1, Math.sin(t * .23 + i * 1.9)), .55 * Math.sin(t * .4 + i * 2)]);
  }

  /* ---------- la cascada: rocas, nenúfares, piedras para cruzar, arcoíris y bruma ---------- */
  const PZ = ter.POZA;
  {
    for (const gr of [0, 22, 104, 128, 152, 180, 206, 232, 308, 334]) { const a = gr * PI / 180, r = rr(.7, 1.3), x = PZ.x + Math.cos(a) * (PZ.rx + .9), z = PZ.z + Math.sin(a) * (PZ.rz + .9); pon(penya(r, pick(['#cfc6b8', '#bdb3a6', '#dcd4c8'])), x, z, r * .9); }
    for (const [x, z, r] of [[6.2, -9.4, 1.2], [14.0, -9.6, 1.3], [4.4, -8.6, .9], [16.0, -8.8, 1.0]]) if (alto(x, z) < 4.2) pon(penya(r, '#c9a787'), x, z, r);
    const nen = []; for (let i = 0; i < 9; i++) { const a = rr(0, 6.28), r = rr(.25, .78), x = PZ.x + Math.cos(a) * PZ.rx * r, z = PZ.z + 1 + Math.sin(a) * (PZ.rz - 1) * r; nen.push({ x, z, y: PZ.y + .03, s: rr(.8, 1.3), ry: rr(0, 6), c: pick(['#58b062', '#6fc15a', '#4fa35a']) }); if (i % 2) est.add(at(b(.17, pick(['#ff8fb1', '#ffffff', '#ffd1e0'])), x, PZ.y + .14, z)); }
    plantas(new T.CylinderGeometry(.42, .42, .05, 8), nen);
    const pc = enRio(11.9, -2.6); for (let i = -2; i <= 2; i++) est.add(at(K.cyl(.55, .62, .34, '#dcd4c8'), pc.x + pc.tz * i * 1.05, pc.y - .02, pc.z - pc.tx * i * 1.05));
    // mirador de madera con banca y letrero
    const mi = G(at(caja(3.2, .18, 2.3, MAD), 0, .5, 0), at(P.banca(), 0, .58, -.6), at(caja(3.4, .1, .1, MAD2), 0, 1.35, 1.25), at(caja(.12, .9, .12, MAD2), 1.6, .95, 1.25), at(caja(.12, .9, .12, MAD2), -1.6, .95, 1.25), at(caja(.12, .9, .12, MAD2), 0, .95, 1.25)); for (const sx of [1.5, -1.5]) for (const sz of [1.1, -1.1]) mi.add(at(caja(.2, .5, .2, MAD2), sx, .25, sz));
    pon(mi, 3.4, -4.4, 2.2, { ry: 1.75 }); pon(P.letrero('CASCADA', MAD), 4.2, -.8, .6, { ry: .9 });
    // arcoíris
    const cols = ['#ff4d4d', '#ff9a3c', '#ffe14d', '#5bd66f', '#3fc3e8', '#4a7bf0', '#a66bf0'].map(c => new T.Color(c)), pos = [], col = [], idx = [], NS = 30;
    cols.forEach((c, k) => { const r0 = 6.9 - k * .24, r1 = r0 - .24, base = pos.length / 3; for (let i = 0; i <= NS; i++) { const a = i / NS * PI; pos.push(Math.cos(a) * r0, Math.sin(a) * r0, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0); col.push(c.r, c.g, c.b, c.r, c.g, c.b); if (i) { const q = base + i * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } } });
    const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ag.setAttribute('color', new T.Float32BufferAttribute(col, 3)); ag.setIndex(idx);
    const arco = new T.Mesh(ag, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .46, side: T.DoubleSide, depthWrite: false })); arco.position.set(PZ.x, PZ.y - .6, PZ.z + 1.6); arco.renderOrder = 3; raiz.add(arco);
    anim(t => { arco.material.opacity = .42 + .08 * Math.sin(t * .7); });
  }
  // bruma de la cascada y humo de las chimeneas: una sola malla
  {
    const NB = 16, im = new T.InstancedMesh(esf, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .3, depthWrite: false }), NB); im.castShadow = false; im.frustumCulled = false; im.renderOrder = 4; vivo.add(im);
    const hm = enRio(24.3, 15.7), chim = [[4.2, alto(3.4, 2.4) + 4.7, 1.1], [hm.x + hm.tz * 5.0 - hm.tx * .4, alto(hm.x + hm.tz * 5, hm.z - hm.tx * 5) + 5.6, hm.z - hm.tx * 5.0 - hm.tz * .4]];
    anim(t => {
      for (let i = 0; i < NB; i++) {
        if (i < 10) { const k = (t * .16 + i / 10) % 1, a = i * 2.4; o3.position.set(PZ.x + Math.sin(a) * (1.0 + k * 2.4), PZ.y + .2 + k * 3.0, PZ.z - 2.7 + Math.cos(a) * .8 + k * 2.0); o3.scale.setScalar((.45 + k * 1.2) * Math.sin(k * PI)); }
        else { const j = i - 10, c = chim[j % 2], k = (t * .13 + Math.floor(j / 2) / 3) % 1; o3.position.set(c[0] + k * 1.6 + Math.sin(t + j) * .15, c[1] + k * 3.6, c[2] + k * .6); o3.scale.setScalar((.28 + k * .7) * Math.sin(Math.min(1, k * 1.3) * PI)); }
        o3.rotation.set(0, 0, 0); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    });
  }

  /* ---------- el globo, la cometa, los patos y la bandada ---------- */
  {
    const eg = new T.SphereGeometry(1, 14, 10).toNonIndexed(), ep = eg.attributes.position, ec = new Float32Array(ep.count * 3), pal = ['#e8554e', '#ffb02e', '#ffe14d', '#fffaf0', '#2fb8a6', '#2f7fd6', '#8a5fe0'].map(c => new T.Color(c));
    for (let i = 0; i < ep.count; i += 3) { const cx = (ep.getX(i) + ep.getX(i + 1) + ep.getX(i + 2)) / 3, cy = (ep.getY(i) + ep.getY(i + 1) + ep.getY(i + 2)) / 3, cz = (ep.getZ(i) + ep.getZ(i + 1) + ep.getZ(i + 2)) / 3, gajo = Math.floor((Math.atan2(cz, cx) + PI) / (2 * PI) * 14 - 1e-4), c = pal[(cy > -.34 && cy < -.1 ? gajo + 3 : gajo) % 7]; for (let k = 0; k < 3; k++) { ec[(i + k) * 3] = c.r; ec[(i + k) * 3 + 1] = c.g; ec[(i + k) * 3 + 2] = c.b; } }
    eg.setAttribute('color', new T.BufferAttribute(ec, 3));
    eg.scale(5.4, 6.4, 5.4);
    const ba = G(at(M(new T.CylinderGeometry(3.3, 1.15, 3.4, 14, 1, true), ROJO), 0, -6.2, 0), at(K.cyl(1.2, 1.2, .2, ORO), 0, -7.95, 0), at(K.box(1.7, 1.3, 1.7, '#c9965a', { r: .2 }), 0, -10.6, 0), at(caja(1.86, .16, 1.86, '#8f5a2e'), 0, -9.98, 0), at(caja(1.8, .14, 1.8, '#8f5a2e'), 0, -10.7, 0), at(b(.3, '#ffb02e'), 0, -8.5, 0), at(B(.34, .3, .34, '#ffffff'), .3, -9.7, .25), at(B(.18, .2, .22, OSC), .3, -9.68, .52), at(b(.26, '#f1e3c8'), -.4, -9.72, -.1));
    for (const sx of [1, -1]) for (const sz of [1, -1]) ba.add(P.barra([sx * .8, -10, sz * .8], [sx * 1.0, -7.9, sz * 1.0], .04, '#8f5a2e', { noShadow: 0 }), at(B(.2, .26, .2, '#e9d7b7'), sx * .95, -10.5, sz * .95));
    const globo = new T.Mesh(une([eg, ...funde(ba).children.map(m => m.geometry)]), new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, envMapIntensity: .3 })); globo.castShadow = true; globo.scale.setScalar(.92); vivo.add(globo);
    anim(t => { globo.position.set(31 + 9 * Math.sin(t * .05), 31 + 1.6 * Math.sin(t * .21), 4 + 6 * Math.sin(t * .037 + 1)); globo.rotation.set(Math.sin(t * .4) * .03, t * .04, Math.sin(t * .33) * .03); });
    // cometa atada a la cerca
    const kp = [[0, 1.0], [.7, 0], [0, -1.3], [-.7, 0]], kpos = [], kcol = [], kc = ['#e8554e', '#ffd23e', '#2f7fd6', '#fffaf0'].map(c => new T.Color(c));
    for (let i = 0; i < 4; i++) { const a = kp[i], q = kp[(i + 1) % 4]; kpos.push(0, 0, 0, a[0], a[1], 0, q[0], q[1], 0); for (let k = 0; k < 3; k++) kcol.push(kc[i].r, kc[i].g, kc[i].b); }
    const kt = (pts, c) => { pts.forEach(p => kpos.push(p[0], p[1], 0)); for (let k = 0; k < pts.length; k++) kcol.push(c.r, c.g, c.b); };
    kt([[-.02, -1.3], [.02, -1.3], [.02, -3.2], [-.02, -1.3], [.02, -3.2], [-.02, -3.2]], kc[3]);
    [[-1.8, 0, 0], [-2.4, 1, .07], [-3.0, 2, -.05]].forEach(([y, k, x]) => kt([[x, y], [x - .24, y + .13], [x - .24, y - .13], [x, y], [x + .24, y - .13], [x + .24, y + .13]], kc[k]));
    const kg = new T.BufferGeometry(); kg.setAttribute('position', new T.Float32BufferAttribute(kpos, 3)); kg.setAttribute('color', new T.Float32BufferAttribute(kcol, 3)); kg.computeVertexNormals();
    const KV = new T.Vector3(-5.5, 11, 3.5), hg = new T.BoxGeometry(.045, 1, .045), ho = new T.Object3D(); kg.scale(1.3, 1.3, 1.3); kg.rotateY(.9); kg.rotateX(-.5); kg.translate(KV.x, KV.y, KV.z);
    ho.position.copy(KV).multiplyScalar(.5); ho.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), KV.clone().normalize()); ho.scale.set(1, KV.length(), 1); ho.updateMatrix(); hg.applyMatrix4(ho.matrix);
    const cometa = new T.Mesh(une([kg, hg]), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); cometa.position.set(10.6, alto(10.6, 14.6) + 1.05, 14.6); cometa.frustumCulled = false; vivo.add(cometa);
    anim(t => { cometa.rotation.set(.08 * Math.sin(t * .5), .14 * Math.sin(t * .37), .07 * Math.sin(t * .8 + 1)); });
    // patos en la poza y en la boca del río
    const pato = uno(G(at(B(.3, .22, .42, '#ffffff'), 0, .12, 0), at(B3(.17, .17, .17, '#ffffff'), 0, .42, .3), at(B3(.09, .05, .12, '#ff9f2e'), 0, .4, .5), at(caja(.05, .05, .04, OSC), .1, .47, .43), at(caja(.05, .05, .04, OSC), -.1, .47, .43), at(B3(.12, .1, .14, '#ffffff'), 0, .26, -.4))), ND = 6, ip = new T.InstancedMesh(pato.geometry, pato.material, ND); ip.castShadow = false; ip.frustumCulled = false; vivo.add(ip);
    const boca = rio[rio.length - 9], dk = [[PZ.x - 1.5, PZ.z + 1, PZ.y, 1.2], [PZ.x + 1.6, PZ.z + .6, PZ.y, .9], [PZ.x, PZ.z + 2, PZ.y, .7], [PZ.x - 2.4, PZ.z - .4, PZ.y, .6], [boca.x, boca.z, boca.y, .5], [boca.x + .8, boca.z + .9, boca.y, .4]];
    anim(t => { dk.forEach((d, i) => { const a = t * .25 * (i % 2 ? 1 : -1) + i * 1.7; o3.position.set(d[0] + Math.cos(a) * d[3], d[2] + Math.sin(t * 2 + i) * .02, d[1] + Math.sin(a) * d[3]); o3.rotation.set(0, -a + (i % 2 ? 0 : PI), 0); o3.scale.setScalar(i === 0 ? 1.15 : .9); o3.updateMatrix(); ip.setMatrixAt(i, o3.matrix); }); ip.instanceMatrix.needsUpdate = true; });
    // bandada en V
    const ave = uno(G(at(B3(.11, .1, .42, '#ffffff'), 0, 0, 0), at(rot(B3(.5, .025, .17, '#ffffff'), 0, 0, .32), .46, .14, .02), at(rot(B3(.5, .025, .17, '#ffffff'), 0, 0, -.32), -.46, .14, .02), at(rot(B3(.3, .02, .12, '#3b3340'), 0, .2, -.1), 1.12, .24, -.05), at(rot(B3(.3, .02, .12, '#3b3340'), 0, -.2, .1), -1.12, .24, -.05), at(rot(M(new T.ConeGeometry(.04, .3, 4), '#ff7a2e'), PI / 2), 0, 0, .55))), NA = 7, ia = new T.InstancedMesh(ave.geometry, ave.material, NA); ia.castShadow = false; ia.frustumCulled = false; vivo.add(ia);
    anim(t => { const a = t * .12, cx = 30 + Math.cos(a) * 34, cz = 6 + Math.sin(a) * 20, h = Math.atan2(-Math.sin(a) * 34, Math.cos(a) * 20); for (let i = 0; i < NA; i++) { const k = Math.ceil(i / 2), s = i % 2 ? 1 : -1; o3.position.set(cx - Math.sin(h) * k * 1.5 + Math.cos(h) * s * k * 1.3, 24 + Math.sin(t * 1.5 + i) * .25, cz - Math.cos(h) * k * 1.5 - Math.sin(h) * s * k * 1.3); o3.rotation.set(0, h, Math.sin(t * 5 + i) * .12); o3.scale.setScalar(1.25); o3.updateMatrix(); ia.setMatrixAt(i, o3.matrix); } ia.instanceMatrix.needsUpdate = true; });
  }

  /* ---------- el muelle de pescadores de la costa este ---------- */
  {
    const DX = 60.4, DZ = 13, g = new T.Group();
    for (let i = 0; i < 11; i++) g.add(at(caja(.78, .14, 1.9, i % 2 ? MAD : MAD2), i * .8, .95, 0));
    for (const x of [.4, 3.2, 6.0, 8.2]) for (const z of [-.85, .85]) g.add(at(K.cyl(.13, .15, 3.0, MAD2), x, -.2, z));
    g.add(at(K.cyl(.1, .1, 1.6, MAD2), 8.2, 1.9, .85), at(b(.2, '#ffe9a8', { glow: 1.6, noShadow: 1 }), 8.2, 2.8, .85), at(P.barril(), 2.0, 1.02, .5), at(P.caja(.6), 3.0, 1.02, -.5), at(caja(.6, .3, .5, '#7fc8e8'), 5.2, 1.17, .55));
    pon(g, DX, DZ, 0, { y: 0 }); ctx.ocupa(DX, DZ, 1.5);
    const ch = P.casa({ w: 3.4, d: 3.0, alto: 2.4, muro: '#7fc8e8', techo: '#fff7ea' }); ch.add(at(caja(.1, 1.2, 1.6, '#2fb8a6'), -1.76, 1.3, 0), at(b(.16, '#ff9f2e'), -1.84, 1.8, .6), at(b(.16, '#ff9f2e'), -1.84, 1.8, -.6)); pon(ch, 56.6, 9.6, 2.4, { ry: 1.2 });
    // secadero de redes y barca en la arena
    const red = G(at(caja(.12, 1.9, .12, MAD2), -1.5, .95, 0), at(caja(.12, 1.9, .12, MAD2), 1.5, .95, 0), at(caja(3.2, .1, .1, MAD2), 0, 1.85, 0), at(rot(caja(2.9, 1.6, .04, '#2fb8a6'), .35), 0, 1.1, .28)); for (let i = 0; i < 5; i++) red.add(at(b(.11, '#ff9f2e'), -1.2 + i * .6, .42, .56));
    pon(red, 57.4, 15.8, 1.5, { ry: -.5 });
    const bote = c => G(at(B(.95, .5, 2.0, c), 0, .1, 0), at(B(.8, .26, 1.8, BL), 0, .38, 0), at(caja(1.5, .1, .3, MAD), 0, .52, .4), at(caja(1.4, .1, .3, MAD), 0, .52, -.6));
    pon(rot(bote('#ff8a3c'), 0, 0, .25), 60.6, 17.2, 1.2, { ry: .7, y: alto(60.6, 17.2) + .25 });
    const h = new T.Group(); h.add(sinSombra(funde(bote(ROJO)))); h.position.set(66.2, 0, 14.9); vivo.add(h);
    anim(t => { h.position.y = -.05 + Math.sin(t * 1.4) * .06; h.rotation.set(Math.sin(t * 1.1) * .05, .2, Math.sin(t * 1.4 + 1) * .06); });
    // barca en reparación y banderines entre el cobertizo y el farito
    const taller = G(at(rot(bote('#2f7fd6'), PI), 0, 1.5, 0), at(caja(1.5, .1, .12, MAD2), 0, .9, .9), at(caja(1.5, .1, .12, MAD2), 0, .9, -.9), at(K.cyl(.16, .14, .3, ROJO), 1.3, .15, .4), at(P.caja(.6), -1.5, 0, -.6), at(P.caja(.5), -1.6, 0, .3));
    for (const sx of [.65, -.65]) for (const sz of [.9, -.9]) taller.add(at(rot(caja(.1, 1.0, .1, MAD2), 0, 0, sx > 0 ? -.2 : .2), sx, .45, sz));
    pon(taller, 52.6, 24.4, 2, { ry: .5 });
    const tira = (a, c, n = 8) => { const g = new T.Group(), cols = [ROJO, '#ffd23e', '#2f7fd6', BL, '#2fb8a6', '#ff8fb1'], th = Math.atan2(-(c[2] - a[2]), c[0] - a[0]); let p = a; for (let i = 1; i <= n; i++) { const k = i / n, q = [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k - Math.sin(k * PI) * .55, a[2] + (c[2] - a[2]) * k]; g.add(P.barra(p, q, .025, BL), at(rot(caja(.36, .36, .03, cols[i % 6]), 0, th, PI / 4), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - .22, (p[2] + q[2]) / 2)); p = q; } est.add(sinSombra(g)); };
    const poste = (x, z, h = 3.3) => { pon(G(at(K.cyl(.09, .12, h, BL), 0, h / 2, 0), at(b(.16, ROJO), 0, h + .1, 0)), x, z, .4); return [x, alto(x, z) + h, z]; };
    const p1 = poste(55.0, 13.4), p2 = poste(55.8, 18.0), yS = alto(56.6, 9.6) + 3.1, yF = alto(58.8, 20.6) + 4.75;
    tira([56.0, yS, 10.8], p1); tira(p1, p2, 9); tira(p2, [58.4, yF, 20.0], 7);
    siembra(11, [59, 70, .8, 23], .9, () => penya(rr(.6, 1.4), pick(['#cfc6b8', '#bdb3a6', '#a89f93'])), { y0: -.4, y1: .9, pend: .6 });
    for (const [x, z] of [[70.5, 9.5], [72, 17], [69, 3]]) est.add(at(G(B(.3, .3, .3, ROJO), at(B(.31, .1, .31, BL), 0, .05, 0), at(caja(.05, .7, .05, BL), 0, .5, 0)), x, .05, z));
  }

  /* ---------- el borde sur: el roble del columpio, el puesto de fruta, el picnic y el farito ---------- */
  {
    const RX = 28.2, RZ = 28.8, ro = G(at(K.cyl(.5, .78, 3.4, C.trunk), 0, 1.7, 0), at(B(2.9, 2.3, 2.9, '#4fa85a'), 0, 5.5, 0), at(B(2.0, 1.6, 2.0, '#6cc46a'), 1.9, 4.7, .8), at(B(1.9, 1.5, 1.9, '#5fb95a'), -1.8, 4.8, -.6), at(B(1.6, 1.3, 1.6, '#84d06a'), .2, 7.0, .3), at(B(1.5, 1.2, 1.5, '#6cc46a'), -.4, 4.6, 1.9), at(rot(K.cyl(.17, .24, 3.4, C.trunk), 0, 0, -PI / 2 + .1), 1.9, 3.3, 0));
    pon(ro, RX, RZ, 1.6);
    const col = funde(sinSombra(G(P.barra([-.36, 0, 0], [-.36, -2.35, 0], .05, MAD2), P.barra([.36, 0, 0], [.36, -2.35, 0], .05, MAD2), at(caja(1.0, .1, .46, ORO), 0, -2.35, 0)))), cp = new T.Group(); cp.add(col); cp.position.set(RX + 2.7, alto(RX, RZ) + 3.2, RZ); vivo.add(cp); ctx.ocupa(RX + 2.7, RZ, 1.2);
    anim(t => { cp.rotation.x = Math.sin(t * 1.7) * .38; });
    // puesto de fruta, de cara a la playa
    const pf = G(at(caja(3.0, .9, 1.2, MAD), 0, .45, 0), at(caja(3.3, .1, 1.5, MAD2), 0, .95, 0), at(caja(3.3, .1, .1, BL), 0, 2.05, .98));
    for (const sx of [-1.45, 1.45]) pf.add(at(caja(.12, 2.9, .12, BL), sx, 1.45, -.6), at(caja(.12, 2.1, .12, BL), sx, 1.05, .95));
    for (let i = 0; i < 6; i++) pf.add(at(rot(caja(.55, .08, 1.95, i % 2 ? BL : ROJO), .5), -1.375 + i * .55, 2.5, .15));
    [['#ff8a1e', -1.0], ['#e8554e', 0], ['#ffd23e', 1.0]].forEach(([c, x]) => { pf.add(at(rot(caja(.8, .26, .7, MAD2), .25), x, 1.15, .2)); for (const [dx, dy, dz] of [[-.24, 1.34, .42], [0, 1.34, .42], [.24, 1.34, .42], [-.12, 1.44, .14], [.12, 1.44, .14]]) pf.add(at(B3(.14, .14, .14, c), x + dx, dy, dz)); });
    pf.add(at(B(.42, .32, .42, '#ff8a1e'), 2.1, .3, .5), at(B(.3, .24, .3, '#ff9f2e'), 2.6, .22, .1), at(P.caja(.6), -2.2, 0, .3), at(B3(.2, .16, .2, '#8fd46a'), -2.2, .72, .3));
    pon(pf, 33.8, 30.2, 2.3); pon(P.letrero('FRUTA', MAD), 36.8, 30.9, .6, { ry: -.25 });
    // picnic
    const pic = G(at(caja(2.4, .05, 2.4, ROJO), 0, .04, 0));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) pic.add(at(caja(.8, .06, .8, BL), (i - 1) * .8, .045, (j - 1) * .8));
    pic.add(at(K.box(.7, .42, .5, '#c9965a', { r: .2 }), .5, .28, -.4), at(K.cyl(.22, .22, .04, BL), -.5, .1, .3), at(K.cyl(.22, .22, .04, BL), .3, .1, .6), at(B3(.11, .11, .11, '#e8554e'), -.5, .2, .3), at(B3(.1, .13, .1, '#ffd23e'), .3, .2, .6), at(K.cyl(.12, .1, .34, '#2fb8a6'), -.7, .22, -.6));
    pon(pic, 24.9, 28.2, 1.6, { ry: .4 });
    // farito de la costa
    const fa = G(at(K.cyl(1.3, 1.5, .6, PIEDRA), 0, .3, 0), at(K.cyl(.74, 1.0, 1.5, BL), 0, 1.35, 0), at(K.cyl(.62, .74, 1.3, ROJO), 0, 2.75, 0), at(K.cyl(.52, .62, 1.2, BL), 0, 4.0, 0), at(K.cyl(.82, .82, .14, OSC), 0, 4.67, 0), at(K.cyl(.34, .34, .7, '#ffe9a8', { glow: 1.6, noShadow: 1 }), 0, 5.08, 0), at(K.cone(.62, .7, ROJO), 0, 5.78, 0), at(b(.12, ORO), 0, 6.2, 0), at(caja(.5, .9, .1, MAD2), 0, 1.05, .93));
    pon(fa, 58.8, 20.6, 1.6);
  }

  /* ---------- árboles, álamos, matas, juncos y flores ---------- */
  for (let i = 0; i < 6; i++) { const p = cruce(pu1, 4.6), q = [43.2, 10.6], k = (i + .6) / 6.4, x = p[0] + (q[0] - p[0]) * k + 1.2, z = p[1] + (q[1] - p[1]) * k - 2.9 + Math.sin(k * 3.1) * 1.6; if (seco(x, z) && ctx.libre(x, z, 1)) pon(alamo(rr(5.5, 7.5)), x, z, .9); }
  for (const [x, z] of [[12.6, 31.4], [22.8, 31.6], [2, 31.4], [38.2, 30.4], [17.6, 31.8]]) if (seco(x, z) && ctx.libre(x, z, 1)) pon(alamo(rr(6, 7.5)), x, z, .9);
  siembra(8, [14, 32, -9.2, -7.4], 1.5, () => arbolito(rr(.95, 1.35), pick(['#5fb95a', '#4fa85a']), pick(['#84d06a', '#a5e07a'])), { bio: [1], y0: 1.6, y1: 5, pend: .35, si: (x, z) => seco(x, z) });
  siembra(11, [2, 58, -8, 30], 1.5, () => arbolito(rr(.85, 1.3), pick(['#5fb95a', '#4fa85a', '#6cc46a']), pick(['#84d06a', '#a5e07a'])), { bio: [1, 5], y0: 1.5, y1: 6, pend: .2, si: (x, z) => seco(x, z, 4.5) });
  siembra(24, [1.5, 60, -8.5, 30], .8, () => mata(rr(.5, .9), pick(['#5fb95a', '#58b062', '#6fc15a', '#4fa85a'])), { bio: [1, 5], y0: 1.55, y1: 6, pend: .3, si: (x, z) => seco(x, z, 2.6) });
  siembra(9, [1.5, 58, -8.5, 30], .8, () => penya(rr(.4, .9)), { bio: [1, 5], y0: 1.2, y1: 6, pend: .4, si: (x, z) => seco(x, z, 2.2) });
  {
    const junco = new T.ConeGeometry(.07, 1.5, 4); junco.translate(0, .75, 0);
    const orilla = () => { const i = Math.floor(rnd() * (rio.length - 34)), p = rio[i], q = rio[i + 1], L = Math.hypot(q.x - p.x, q.z - p.z) || 1, d = rr(2.0, 3.0) * (rnd() < .5 ? 1 : -1); return [p.x + (q.z - p.z) / L * d, p.z - (q.x - p.x) / L * d]; };
    const charca = () => { const a = rr(1.4, 5.6); return [PZ.x + Math.cos(a) * (PZ.rx + .55), PZ.z + Math.sin(a) * (PZ.rz + .55)]; };
    tapiz({ n: 340, caja: () => rnd() < .17 ? charca() : orilla(), geo: junco, colores: ['#5fae4f', '#6fc15a', '#8a9a3c', '#4f9c52'], pend: .9, y0: .2, y1: 5, escala: [.7, 1.4], camino: 2 });
  }

  // la tela de parcelas y senderos, ya con todo dentro
  {
    const gt = new T.BufferGeometry(); gt.setAttribute('position', new T.Float32BufferAttribute(tela.pos, 3)); gt.setAttribute('color', new T.Float32BufferAttribute(tela.col, 3)); gt.setIndex(tela.idx); gt.computeVertexNormals();
    const mt = new T.Mesh(gt, new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); mt.receiveShadow = true; raiz.add(mt);
    const gh = new T.BufferGeometry(); gh.setAttribute('position', new T.Float32BufferAttribute(huerta.pos, 3)); gh.setAttribute('normal', new T.Float32BufferAttribute(huerta.nor, 3)); gh.setAttribute('color', new T.Float32BufferAttribute(huerta.col, 3));
    const mh = new T.Mesh(gh, huerta.mat); mh.castShadow = false; mh.receiveShadow = true; raiz.add(mh);
  }

  ctx.lugar('cascada', { x: 10, z: -5.5, d: 25, az: .3, el: .3 });
  ctx.lugar('pradera', { x: 27, z: 9, d: 64, az: .5, el: .55 });
});
