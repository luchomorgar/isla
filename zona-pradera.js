'use strict';
/* La pradera del este: COROICO (la cabañita de los Yungas con su piscina infinita y los cerros verdes con nubes), el molino de viento,
   el molino de agua, el globo y el arcoíris de la cascada. Y, entre la cascada y la playa, QUERÉTARO: los arcos
   del acueducto, la plaza con su quiosco, el templo, las casonas y el Día de Muertos (casillas de tab.QR). */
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

  /* ---------- telas pegadas al suelo: los senderos en una sola malla ---------- */
  const tela = { pos: [], col: [], idx: [] };
  function senda(ctrl, w = 1.7, color = '#ead7a8') {
    const cv = new T.CatmullRomCurve3(ctrl.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'), n = Math.max(2, Math.round(cv.getLength() / .8)), res = cv.getSpacedPoints(n), base = tela.pos.length / 3, c = new T.Color(color);
    res.forEach((p, i) => { const a = res[Math.max(0, i - 1)], q = res[Math.min(n, i + 1)], L = Math.hypot(q.x - a.x, q.z - a.z) || 1, nx = (q.z - a.z) / L, nz = -(q.x - a.x) / L; for (const s of [-1, 0, 1]) { const x = p.x + nx * s * w / 2, z = p.z + nz * s * w / 2; tela.pos.push(x, alto(x, z) + .07, z); tela.col.push(c.r, c.g, c.b); } if (i % 2 === 0) ctx.ocupa(p.x, p.z, 1.2); });
    for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) { const a = base + i * 3 + s, q = a + 1, k = a + 3, e = k + 1; tela.idx.push(a, k, q, q, k, e); }
  }
  // muchas copias de una pieza chica, todas cosidas en UNA sola malla de colores: lista de { x, z, y, ry, rx, s, sy, c }
  const o3 = new T.Object3D(), cl = new T.Color(), huerta = { pos: [], nor: [], col: [], mat: K.mat('#ffffff').clone() }, n3 = new T.Matrix3(), v3 = new T.Vector3();
  huerta.mat.vertexColors = true;
  function plantas(geo, lista) {
    const g = geo.index ? geo.toNonIndexed() : geo, p0 = g.attributes.position, n0 = g.attributes.normal, c0 = g.attributes.color;
    lista.forEach(p => {
      o3.position.set(p.x, p.y ?? alto(p.x, p.z), p.z); o3.rotation.set(p.rx || 0, p.ry || 0, 0); const s = p.s || 1; o3.scale.set(s, s * (p.sy || 1), s); o3.updateMatrix(); n3.getNormalMatrix(o3.matrix); cl.set(p.c || '#ffffff');
      for (let i = 0; i < p0.count; i++) { v3.fromBufferAttribute(p0, i).applyMatrix4(o3.matrix); huerta.pos.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(n0, i).applyMatrix3(n3).normalize(); huerta.nor.push(v3.x, v3.y, v3.z); if (c0) huerta.col.push(c0.getX(i) * cl.r, c0.getY(i) * cl.g, c0.getZ(i) * cl.b); else huerta.col.push(cl.r, cl.g, cl.b); }
    });
  }

  /* ---------- árboles y piezas de campo ---------- */
  const arbolito = (s = 1, c1 = '#5fb95a', c2 = '#84d06a') => { const g = G(at(K.cyl(.24, .34, 1.7, C.trunk), 0, .85, 0), at(B(1.5, 1.35, 1.5, c1), 0, 2.7, 0), at(B(1.05, .95, 1.05, c2), .85, 3.4, .35), at(B(.95, .85, .95, c2), -.8, 3.2, -.4), at(B(.8, .7, .8, c1), .1, 4.0, -.2)); g.scale.setScalar(s); g.rotation.y = rr(0, 6.28); return g; };
  const alamo = (h = 7) => G(at(K.cyl(.16, .22, 1.2, C.trunk), 0, .6, 0), at(B(.78, h / 2, .78, '#58b062'), 0, .9 + h / 2, 0), at(B(.52, h / 3, .52, '#7bcb74'), .12, .9 + h * .68, .08));
  const mata = (r = .7, c = '#6fc15a') => G(at(B(r * 1.2, r * .7, r, c), 0, r * .4, 0), at(B(r * .7, r * .5, r * .7, mix(c, '#ffffff', .14)), r * .7, r * .45, r * .25));
  const penya = (r = 1, c = '#cfc6b8') => { const g = G(at(B(r * 1.25, r * .8, r, c), 0, r * .25, 0)); if (r > .6) g.add(at(B(r * .62, r * .5, r * .6, mix(c, '#000000', .07)), r * .9, r * .1, r * .35)); g.rotation.y = rr(0, 6.28); return g; };
  const techoDosAguas = (w, h, d, c, c2) => { const g = G(M(tri([[-w / 2, 0], [w / 2, 0], [0, h]], d), c2)), L = Math.hypot(w / 2, h) + .25, a = Math.atan2(h, w / 2); for (const s of [1, -1]) g.add(at(rot(caja(L, .16, d + .5, c), 0, 0, -s * a), s * (w / 4 + .06), h / 2 + .1, 0)); return g; };

  /* ---------- Coroico se arma más abajo (después de los molinos); aquí se aparta el lugar de su terraza ---------- */
  const Y0 = 3.55, yT = z => Y0 + 3.2 - (z - 1.95) / 6.3 * .65, CHIM = [25.85, Y0 + 3.2 - (5.5 - 1.95) / 6.3 * .65 + 1.3, 5.5];   // piso de la terraza, alto del techo (baja al sur) y boca de la chimenea
  for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) ctx.ocupa(26.25 + i * 1.55, -.25 + j * 1.5, .78);

  /* ---------- senderos de tierra ---------- */
  const pu1 = enRio(17, 6.3), pu2 = enRio(34, 23.7), cruce = (p, d) => [p.x + p.tz * d, p.z - p.tx * d];   // d > 0: orilla este
  senda([[8.5, 16.5], [8.4, 14.8], [8.5, 12.4], [8.9, 9.6], [10.6, 8.6], cruce(pu1, -4.6)]);
  senda([[27.7, 28.3], [29.6, 27.9], cruce(pu2, -4.6)]);
  senda([cruce(pu1, 4.6), [24.5, 7.4], [30.2, 9.6], [37, 11.2], [43.2, 10.6]]);
  senda([cruce(pu2, 4.6), [42, 20.4], [48.2, 19.8], [48.8, 14.5], [46.6, 11.6]]);
  senda([[46.8, 9.2], [53, 11.4], [60.2, 13]]);
  senda([[37.82, 9.5], [37.6, 10.9]], 1.3);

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

  /* ---------- COROICO: la cabañita de los Yungas, con su terraza de techo de calamina, la piscina infinita y los cerros verdes con nubes ----------
     (donde antes estaba la granja). Mira al norte: detrás de la piscina se levantan los cerros, al pie de La Altura, como los Yungas bajan de La Paz. */
  {
    // lo quieto de Coroico se arma en un grupo aparte y al final se junta en pocas mallas (ver «se junta», al final del bloque)
    const est = new T.Group(), est0 = ctx.est; ctx.est = est;
    const mJ = K.mat('#ffffff').clone(); mJ.vertexColors = true;
    // junta mallas (también las repetidas) en una sola geometría, con el color de cada una pegado en sus vértices (rel: el marco en que queda)
    const junta = (ms, rel) => {
      const veces = m => m.isInstancedMesh ? m.count : 1; let nv = 0, ni = 0; ms.forEach(m => { const g = m.geometry; nv += g.attributes.position.count * veces(m); ni += (g.index ? g.index.count : g.attributes.position.count) * veces(m); });
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni), mm = new T.Matrix4(), mi = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(), tc = new T.Color(), ti = new T.Color(); let b = 0, bi = 0;
      for (const m of ms) for (let q = 0; q < veces(m); q++) {
        const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, ca = m.material.vertexColors ? g.attributes.color : null;
        tc.copy(m.material.color); if (m.isInstancedMesh) { m.getMatrixAt(q, mi); mi.premultiply(m.matrixWorld); if (m.instanceColor) tc.multiply(ti.fromBufferAttribute(m.instanceColor, q)); } else mi.copy(m.matrixWorld);
        mm.multiplyMatrices(rel, mi); nm.getNormalMatrix(mm);
        for (let i = 0, j = b * 3; i < p.count; i++, j += 3) {
          v.fromBufferAttribute(p, i).applyMatrix4(mm); pos[j] = v.x; pos[j + 1] = v.y; pos[j + 2] = v.z;
          if (n) v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); else v.set(0, 1, 0); nor[j] = v.x; nor[j + 1] = v.y; nor[j + 2] = v.z;
          col[j] = ca ? tc.r * ca.getX(i) : tc.r; col[j + 1] = ca ? tc.g * ca.getY(i) : tc.g; col[j + 2] = ca ? tc.b * ca.getZ(i) : tc.b;
        }
        if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[bi + i] = b + a[i]; bi += a.length; } else { for (let i = 0; i < p.count; i++) idx[bi + i] = b + i; bi += p.count; }
        b += p.count;
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere(); return g;
    };
    const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
    // baldosas rojizas del piso, mosaico celeste de la piscina, ladrillo de la cabaña y piedra gris del borde
    const txPiso = lienzo(256, 256, (x, w) => { x.fillStyle = '#74392a'; x.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = pick(['#a5573b', '#9b4e35', '#ad5f41', '#964a32', '#a85a3e']); x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); x.fillStyle = 'rgba(255,225,200,.09)'; x.fillRect(i * 64 + 5, j * 64 + 5, 44, 7); } });
    const txMos = lienzo(256, 256, (x, w) => { x.fillStyle = '#d9f2fb'; x.fillRect(0, 0, w, w); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.fillStyle = pick(['#5cc3ea', '#48b2e2', '#7fd3f0', '#3b9fd8', '#69c9ee', '#2f8ccc', '#9fe0f5']); x.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); } });
    const txLad = lienzo(256, 256, (x, w) => { x.fillStyle = '#e3d5c2'; x.fillRect(0, 0, w, w); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { x.fillStyle = pick(['#c0603f', '#b5573a', '#c96b47', '#a94f35', '#bd5e3e', '#cf7550']); x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 3, 60, 26); } });
    const mt = (map, r = .7) => new T.MeshStandardMaterial({ map, roughness: r, envMapIntensity: .32 }), mPiso = mt(txPiso, .72), mMos = mt(txMos, .3), mLad = mt(txLad, .88);
    const mv = K.mat('#ffffff', { mate: 1 }).clone(); mv.vertexColors = true;   // para mallas que ya traen sus colores
    // coordenadas de textura del mundo, según hacia dónde mira cada cara
    const uvM = (g, k, ox = 0, oy = 0, oz = 0) => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i) + ox, y = p.getY(i) + oy, z = p.getZ(i) + oz; uv[i * 2] = (ay >= ax && ay >= az ? x : ax >= az ? z : x) * k; uv[i * 2 + 1] = (ay >= ax && ay >= az ? z : y) * k; } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g; };
    const conTex = (g, m, k, x, y, z) => { uvM(g, k, x, y, z); const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; est.add(o); return o; };
    // esquinas redondeadas (las de radio 0 quedan en punta) y paredes verticales a lo largo de un contorno [x, z]
    const redondo = (pts, rs, n = 5) => { const out = []; pts.forEach((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], c = pts[(i + 1) % pts.length], r = rs[i] || 0; if (!r) { out.push(p); return; } const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]), ra = Math.min(r, la / 2), rc = Math.min(r, lc / 2), p0 = [p[0] + (a[0] - p[0]) * ra / la, p[1] + (a[1] - p[1]) * ra / la], p1 = [p[0] + (c[0] - p[0]) * rc / lc, p[1] + (c[1] - p[1]) * rc / lc]; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * p[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * p[1] + t * t * p1[1]]); } }); return out; };
    const banda = (pts, y0, y1, adentro, k = 1) => { const pos = [], uv = [], idx = []; let d = 0; pts.forEach((p, i) => { if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); const yt = typeof y1 === 'function' ? y1(i) : y1; pos.push(p[0], y0, p[1], p[0], yt, p[1]); uv.push(d * k, y0 * k, d * k, yt * k); if (i) { const q = i * 2; if (adentro) idx.push(q - 2, q, q - 1, q - 1, q, q + 1); else idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const plano = (pts, y, k) => { const g = new T.ShapeGeometry(new T.Shape(pts.map(p => new T.Vector2(p[0], -p[1])))); g.rotateX(-PI / 2); g.translate(0, y, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k); return g; };
    const malla = (g, m, sombra = true) => { const o = new T.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = true; est.add(o); return o; };

    /* la plataforma: piso de baldosas a Y0, la piscina mordiendo el borde norte (por ahí se derrama) */
    const PO = redondo([[31.7, -1], [39.5, -1], [39.5, 4.2], [37.9, 4.2], [37.1, 2.2], [31.7, 2.2]], [0, 0, .9, .7, .9, .6], 6);
    const PL = [[25.5, -1], PO[0], ...PO.slice(2).reverse(), PO[1], [41, -1], [41, 8], [25.5, 8]];
    malla(plano(PL, Y0, .5), mPiso, false);
    const MURO = '#eadcc4', mMuro = K.mat(MURO, { mate: 1 });
    malla(banda([[39.5, -1], [41, -1], [41, 8], [25.5, 8], [25.5, -1], [31.7, -1]], 1.4, Y0), mMuro);
    malla(banda([[31.7, -1], [39.5, -1]], 1.4, Y0 - .07), mMuro);
    malla(banda([[39.5, -1.02], [41.02, -1.02], [41.02, 8.02], [25.48, 8.02], [25.48, -1.02], [31.7, -1.02]], Y0 - .14, Y0 + .02), K.mat('#8f4630', { mate: 1 }), false);   // canto de baldosa
    // la piscina por dentro: paredes y fondo de mosaico, la franja azul oscuro del fondo, el borde claro y el agua que brilla
    const PC = PO.concat([PO[0]]), NP = PO.length;
    malla(banda(PC, Y0 - .9, i => (i === 0 || i === 1 || i === NP) ? Y0 - .07 : Y0 + .01, true, 1 / 1.6), mMos, false);
    malla(plano(PO, Y0 - .9, 1 / 1.6), mMos, false);
    const franja = [[32.4, .55], [34.5, .55], [36.6, .55], [37.9, .7], [38.55, 1.5], [38.65, 2.6], [38.6, 3.5]].map(p => [p[0], Y0 - .885, p[1]]);
    malla(ctx.cintaGeo(new T.CatmullRomCurve3(franja.map(p => new T.Vector3(...p))).getSpacedPoints(30).map(p => [p.x, p.y, p.z]), .26), K.mat('#1f4c9c', { mate: 1 }), false);
    malla(ctx.cintaGeo(PO.slice(1).concat([PO[0]]).map(p => [p[0], Y0 + .03, p[1]]), .3), K.mat('#efe6d6', { mate: 1 }), false);
    const mAgua = new T.ShaderMaterial({
      fog: true, transparent: true, depthWrite: false,
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, cA: { value: new T.Color('#1f9ad8') }, cB: { value: new T.Color('#eafcff') } }]),
      vertexShader: `#include <common>
#include <fog_pars_vertex>
varying vec2 vP;
void main(){ vP = position.xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float t; uniform vec3 cA, cB; varying vec2 vP;
#include <common>
#include <fog_pars_fragment>
void main(){
  vec2 p = vP * 2.8; float a = sin(p.x * 1.9 + t * 1.2 + sin(p.y * 1.6 - t * .9)) + sin(p.y * 2.4 - t * 1.05 + sin(p.x * 1.2 + t * .7));
  float c = pow(1. - abs(a) * .5, 8.);
  gl_FragColor = vec4(mix(cA, cB, c * .5), .56 + c * .2);
#include <fog_fragment>
}` });
    const agua = new T.Mesh(plano(PO, Y0 - .06, 1), mAgua); agua.renderOrder = 2; raiz.add(agua); anim(t => { mAgua.uniforms.t.value = t; });
    // el agua que se derrama por el borde norte, y la canaleta de piedra que la recibe
    const yb = Math.min(alto(33, -1.4), alto(38, -1.4)) + .1;
    const cae = [[35.6, Y0 - .06, -.96], [35.6, Y0 - .1, -1.07], [35.6, Y0 - .45, -1.12], [35.6, yb + .32, -1.17]];
    const derrame = new T.Mesh(ctx.cintaGeo(new T.CatmullRomCurve3(cae.map(p => new T.Vector3(...p))).getSpacedPoints(10).map(p => [p.x, p.y, p.z]), 7.8, .6), ctx.flujo({ a: '#2fa6e4', b: '#a9e6fb', vel: 2.6, bandas: 7, orilla: .02, op: .8, doble: 1 })); derrame.renderOrder = 2; raiz.add(derrame);
    est.add(at(caja(8.4, .5, .7, PIEDRA), 35.6, yb + .1, -1.45), at(caja(8.0, .06, .42, '#62c4ea'), 35.6, yb + .34, -1.45));
    // el bloque de piedra gris en la esquina donde se derrama
    est.add(at(caja(1.3, .5, 1.4, '#8c9196'), 40.3, Y0 + .25, -.27));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) est.add(at(caja(.41, .06, .45, pick(['#a7abb0', '#9aa0a6', '#b4b7bb', '#8f959b'])), 40.3 + (i - 1) * .43, Y0 + .53, -.27 + (j - 1) * .47));
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) est.add(at(caja(.04, .21, .44, pick(['#a7abb0', '#9aa0a6', '#b4b7bb'])), 39.64, Y0 + .13 + i * .24, -.27 + (j - 1) * .47));

    /* la cabaña de ladrillo, con su puerta de madera y ventanas; el techo de calamina (amarilla y plomo) cubre la cabaña y la terraza */
    {
      const g = tri([[2.2, 0], [-2.2, 0], [-2.2, yT(7.7) - Y0 - .05], [2.2, yT(3.3) - Y0 - .05]], 4.7); g.rotateY(PI / 2);
      conTex(g, mLad, .5, 28.25, Y0, 5.5);
      const VID = '#3c5568', MARCO = BL, PUERTA = '#7a4a2e';
      const ventana = (w, h) => { const v = G(at(caja(w, h, .08, VID), 0, 0, 0), at(caja(w + .2, .12, .14, MARCO), 0, h / 2 + .04, 0), at(caja(w + .2, .12, .14, MARCO), 0, -h / 2 - .04, 0), at(caja(.12, h, .14, MARCO), w / 2 + .04, 0, 0), at(caja(.12, h, .14, MARCO), -w / 2 - .04, 0, 0), at(caja(.06, h, .1, MARCO), 0, 0, .02), at(caja(w + .3, .1, .3, MARCO), 0, -h / 2 - .1, .1)); return v; };
      est.add(at(rot(ventana(1.3, .95), 0, PI), 28.0, Y0 + 1.55, 3.27), at(ventana(1.1, .9), 27.6, Y0 + 1.5, 7.73), at(rot(ventana(.8, .8), 0, PI / 2), 30.63, Y0 + 1.6, 3.95));
      // puerta de tablero, mirando a la terraza
      const pu = G(at(caja(.08, 2.0, 1.0, PUERTA), 0, 1.0, 0), at(caja(.12, 2.12, .1, '#5b3a28'), 0, 1.06, .53), at(caja(.12, 2.12, .1, '#5b3a28'), 0, 1.06, -.53), at(caja(.12, .1, 1.16, '#5b3a28'), 0, 2.1, 0), at(b(.06, ORO), .08, 1.0, -.35));
      for (const y of [.55, 1.45]) for (const z of [-.22, .22]) pu.add(at(caja(.05, .62, .34, '#8f5a36'), .05, y, z));
      est.add(at(pu, 30.62, Y0, 5.6));
      // chimenea de ladrillo (de ahí sale el humito)
      conTex(new T.BoxGeometry(.7, yT(5.5) - Y0 + 1.1, .7), mLad, .5, 25.85, Y0 + (yT(5.5) - Y0 + 1.1) / 2, 5.5);
      est.add(at(caja(.86, .14, .86, '#8f4630'), 25.85, yT(5.5) + 1.12, 5.5));
      // el techo: planchas onduladas, una amarilla y una plomo; por debajo, liso y más oscuro
      const pos = [], col = [], idx = [], x0 = 25.55, x1 = 36.95, z0 = 1.95, z1 = 8.25, ns = 12, m = 12, w = (x1 - x0) / ns, cA = new T.Color('#f1c232'), cB = new T.Color('#aeb7bf');
      for (let s = 0; s < ns; s++) {
        const c = s % 2 ? cB : cA, b0 = pos.length / 3;
        for (let k = 0; k <= m; k++) { const x = x0 + s * w + k / m * w, dy = .05 * Math.sin(k / m * PI * 6); for (const z of [z0, z1]) { pos.push(x, yT(z) + dy + .02 * (s % 2), z); col.push(c.r, c.g, c.b); } }
        for (let k = 0; k < m; k++) { const a = b0 + k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        const d0 = pos.length / 3, cd = c.clone().multiplyScalar(.62);
        for (const x of [x0 + s * w, x0 + (s + 1) * w]) for (const z of [z0, z1]) { pos.push(x, yT(z) - .06, z); col.push(cd.r, cd.g, cd.b); }
        idx.push(d0, d0 + 2, d0 + 1, d0 + 1, d0 + 2, d0 + 3);
      }
      const gt = new T.BufferGeometry(); gt.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gt.setAttribute('color', new T.Float32BufferAttribute(col, 3)); gt.setIndex(idx); gt.computeVertexNormals();
      malla(gt, mv);
      // vigas oscuras, horcones y el canto del techo
      const VIGA = '#4e3324', ang = Math.atan2(.65, 6.3);
      for (const x of [31.3, 32.7, 34.1, 35.5, 36.85]) est.add(at(rot(caja(.13, .17, 6.4, VIGA), ang), x, (yT(z0) + yT(z1)) / 2 - .16, 5.1));
      for (const z of [2.3, 7.9]) { est.add(at(caja(6.4, .22, .18, VIGA), 33.75, yT(z) - .3, z)); for (const x of [33.75, 36.75]) est.add(at(caja(.2, yT(z) - Y0 - .3, .2, VIGA), x, Y0 + (yT(z) - Y0 - .3) / 2, z)); }
      est.add(at(caja(11.5, .16, .08, VIGA), 31.25, yT(z1) - .02, z1 + .04));
      ctx.ocupa(28.2, 5.5, 3.2); ctx.ocupa(34, 5.2, 3.2);
    }

    /* la baranda blanca de balaustres con pasamanos de madera */
    {
      const gb = new T.LatheGeometry([[.001, 0], [.075, 0], [.075, .07], [.05, .14], [.1, .38], [.05, .62], [.075, .72], [.001, .72]].map(p => new T.Vector2(p[0], p[1])), 6);
      const baranda = (a, c, fin = true) => {
        const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz), n = Math.round(L / .3), th = Math.atan2(-dz, dx), g = new T.Group();
        for (let i = 0; i < n; i++) g.add(at(M(gb, BL), (i + .5) * L / n - L / 2, .1, 0));
        g.add(at(caja(L, .1, .17, BL), 0, .06, 0), at(K.box(L + .12, .1, .24, '#8a5634', { r: .3 }), 0, .87, 0), at(caja(.2, .86, .2, BL), -L / 2, .43, 0));
        if (fin) g.add(at(caja(.2, .86, .2, BL), L / 2, .43, 0));
        g.rotation.y = th; est.add(at(g, (a[0] + c[0]) / 2, Y0, (a[1] + c[1]) / 2));
      };
      baranda([25.62, 3.2], [25.62, -.88]); baranda([25.62, -.88], [31.55, -.88]);
      baranda([40.88, .5], [40.88, 7.88]); baranda([40.88, 7.88], [38.75, 7.88]); baranda([33.6, 7.88], [30.75, 7.88], false);
    }
    // escalones al sur, hasta el caminito
    { const yS = alto(37.8, 9.7), n = 4, h = (Y0 - yS) / n; for (let k = 0; k < n; k++) est.add(at(caja(1.7, Y0 - h * (k + 1) - yS + .5, .38, k % 2 ? '#9b4e35' : '#a5573b'), 37.82, (Y0 - h * (k + 1) + yS - .5) / 2, 8.19 + k * .38)); }

    /* el futbolito viejo bajo el techo: amarillos con negro contra celestes */
    {
      const g = new T.Group(), MF = '#8b5a36', MF2 = '#6e4329', L = 1.75, W = .95, H = .92;
      for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(at(caja(.11, H - .2, .11, MF2), sx * (L / 2 - .12), (H - .2) / 2, sz * (W / 2 - .12)));
      g.add(at(caja(L, .1, W, MF2), 0, H - .26, 0), at(caja(L, .26, .07, MF), 0, H - .06, W / 2 - .035), at(caja(L, .26, .07, MF), 0, H - .06, -W / 2 + .035), at(caja(.07, .26, W, MF), L / 2 - .035, H - .06, 0), at(caja(.07, .26, W, MF), -L / 2 + .035, H - .06, 0));
      g.add(at(caja(L - .14, .02, W - .14, '#3f9a4a'), 0, H - .2, 0), at(caja(.025, .025, W - .16, '#f4f4ee'), 0, H - .185, 0), at(caja(.04, .1, .3, '#222222'), L / 2 - .07, H - .13, 0), at(caja(.04, .1, .3, '#222222'), -L / 2 + .07, H - .13, 0), at(b(.035, BL), .12, H - .16, .1));
      const REJ = [[1, 0], [2, 0], [3, 1], [5, 0], [5, 1], [3, 0], [2, 1], [1, 1]];   // jugadores por barra y equipo (0 amarillo, 1 celeste)
      REJ.forEach(([n, eq], i) => {
        const x = -L / 2 + .16 + i * (L - .32) / 7, lado = eq ? -1 : 1;
        g.add(at(rot(K.cyl(.014, .014, W + .34, '#c9ced4'), PI / 2), x, H - .02, lado * .1), at(rot(K.cyl(.035, .035, .16, '#1d1d1f'), PI / 2), x, H - .02, lado * (W / 2 + .26)));
        for (let j = 0; j < n; j++) { const z = (j - (n - 1) / 2) * (W - .2) / n; g.add(at(caja(.05, .1, .07, eq ? '#7cc8f0' : '#f5c518'), x, H - .07, z), at(caja(.052, .05, .072, eq ? '#ffffff' : '#1d1d1f'), x, H - .14, z), at(b(.03, eq ? '#7cc8f0' : '#f5c518'), x, H + .005, z)); }
      });
      pon(g, 34.3, 5.15, 0, { y: Y0, ry: .08 });
    }

    /* la hamaca de rayas, colgada entre los dos horcones del frente, meciéndose */
    {
      const A = [33.9, 7.5], C2 = [36.6, 7.5], yh = Y0 + 1.75, L = Math.hypot(C2[0] - A[0], C2[1] - A[1]), NL = 14, NW = 8, pos = [], col = [], idx = [], cols = ['#d9363e', '#f28a1e', '#f6c937', '#3fae5a', '#2f7fd6', '#e8558f', '#7a4fc9', '#f6c937'].map(c => new T.Color(c));
      for (let s = 0; s < NW; s++) {
        const b0 = pos.length / 3, c = cols[s];
        for (let i = 0; i <= NL; i++) { const u = i / NL, x = -L / 2 + .45 + u * (L - .9), anc = .12 + .88 * Math.pow(Math.sin(u * PI), .55); for (const v of [s / NW, (s + 1) / NW]) { const w = (v - .5) * .95 * anc; pos.push(x, -1.0 * Math.sin(u * PI) - .14 * (1 - 4 * (v - .5) * (v - .5)) * anc, w); col.push(c.r, c.g, c.b); } }
        for (let i = 0; i < NL; i++) { const a = b0 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const gh = new T.BufferGeometry(); gh.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gh.setAttribute('color', new T.Float32BufferAttribute(col, 3)); gh.setIndex(idx); gh.computeVertexNormals();
      const ham = new T.Group(), tela2 = new T.Mesh(gh, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .9, envMapIntensity: .25 })); tela2.castShadow = true; tela2.receiveShadow = true; ham.add(tela2);
      for (const s of [1, -1]) ham.add(P.barra([s * (L / 2 - .45), -.02, 0], [s * L / 2, .12, 0], .025, '#e9dcc0'));
      ham.updateMatrixWorld(true); { const ms = []; ham.traverse(m => { if (m.isMesh) ms.push(m); }); const t1 = new T.Mesh(junta(ms, new T.Matrix4()), tela2.material); ms.forEach(m => m.removeFromParent()); t1.castShadow = t1.receiveShadow = true; ham.add(t1); }   // tela y cuerdas en una sola malla
      ham.position.set((A[0] + C2[0]) / 2, yh, (A[1] + C2[1]) / 2); ham.rotation.order = 'YXZ'; ham.rotation.y = Math.atan2(-(C2[1] - A[1]), C2[0] - A[0]); vivo.add(ham);
      anim(t => { ham.rotation.x = .1 * Math.sin(t * 1.15); });
    }

    /* dos reposeras de madera mirando a la piscina y a los cerros; en ellas, Lucho y Yorka descansando */
    {
      const MR = '#c08a55', MR2 = '#9a6a3c', silla = () => {
        const g = new T.Group();
        for (const s of [1, -1]) g.add(P.barra([s * .3, 0, .8], [s * .3, 1.02, -.62], .035, MR2), P.barra([s * .3, 0, -.5], [s * .3, .44, .16], .035, MR2), P.barra([s * .3, .36, .62], [s * .3, .36, -.08], .03, MR2));
        for (let i = 0; i < 6; i++) { const k = i / 5; g.add(at(rot(caja(.62, .04, .12, MR), -.18), 0, .4 - k * .05, .6 - k * .68)); g.add(at(rot(caja(.62, .04, .12, MR), .95), 0, .46 + k * .5, -.14 - k * .4)); }
        return g;
      };
      // sentados: el cuerpo recostado y las piernas estiradas sobre la reposera (quietos, fundidos con la silla)
      const sienta = (quien, gira) => {
        const f = FIG.make(K, quien); f.remove(f.children[0]); f.anim(0, false); f.traverse(m => { if (m.isMesh) { m.castShadow = false; m.userData.fig = 1; } });
        const F = f.fig, rec = -.62; F.pos.rotation.x = rec; for (const l of F.legs) l.rotation.x = -1.5 - rec; F.arms[0].rotation.z = .3; F.arms[1].rotation.z = -.3; F.arms[0].rotation.x = F.arms[1].rotation.x = -.35; F.head.rotation.x = .3; F.head.rotation.y = gira;
        const hy = quien === 'yorka' ? .39 : .37; f.position.set(0, .46 - hy * Math.cos(rec), .1 - hy * Math.sin(rec)); return f;
      };
      const s1 = silla(), s2 = silla(); s1.add(sienta('lucho', -.22)); s2.add(sienta('yorka', .25));
      pon(s1, 38.4, 6.6, .7, { y: Y0, ry: PI + .12 }); pon(s2, 39.7, 6.5, .7, { y: Y0, ry: PI - .1 });
      est.add(at(G(at(K.cyl(.22, .22, .05, BL), 0, .5, 0), at(K.cyl(.04, .04, .5, BL), 0, .25, 0), at(K.cyl(.05, .04, .12, '#2fb8a6'), .06, .58, 0)), 40.55, Y0, 6.4));
    }

    // en el rincón del norte: mesita con dos sillas plegables y macetas con flores
    {
      const mesa = G(at(K.cyl(.42, .42, .05, MAD), 0, .72, 0), at(K.cyl(.05, .05, .7, MAD2), 0, .36, 0), at(K.cyl(.25, .25, .04, MAD2), 0, .02, 0), at(K.cyl(.06, .05, .16, '#f6c937'), .1, .82, -.05), at(K.cyl(.05, .05, .14, BL), -.12, .81, .1));
      const sp = () => G(at(caja(.42, .04, .4, MAD), 0, .44, 0), at(rot(caja(.42, .5, .04, MAD), -.12), 0, .72, -.2), P.barra([.2, 0, .2], [.2, .44, -.2], .025, MAD2), P.barra([-.2, 0, .2], [-.2, .44, -.2], .025, MAD2), P.barra([.2, 0, -.2], [.2, .44, .2], .025, MAD2), P.barra([-.2, 0, -.2], [-.2, .44, .2], .025, MAD2));
      pon(mesa, 28.2, .9, 0, { y: Y0 }); pon(sp(), 27.4, 1.1, 0, { y: Y0, ry: PI / 2 + .3 }); pon(sp(), 29.0, .7, 0, { y: Y0, ry: -PI / 2 + .2 });
      for (const [x, z, c] of [[26.0, -.4, '#e8554e'], [26.0, 2.7, '#ff8fb1'], [31.2, -.4, '#ffd23e'], [40.4, 7.4, '#e8554e']]) pon(G(at(K.cyl(.22, .17, .38, '#c9652f'), 0, .19, 0), at(B(.3, .26, .3, '#4f9e48'), 0, .5, 0), at(b(.08, c), .1, .66, .08), at(b(.07, c), -.12, .6, -.05)), x, z, 0, { y: Y0 });
    }

    /* plátanos (bananeros) y árboles de monte alrededor: una sola malla para todos los plátanos */
    {
      const pl = new T.Group();
      pl.add(at(K.cyl(.13, .2, 1.7, '#7f8f4a'), 0, .85, 0), at(K.cyl(.1, .13, .5, '#9aa65a'), 0, 1.9, 0));
      for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + (i % 2) * .3, h = 1.95 + (i % 3) * .14, c = i % 2 ? '#5db349' : '#74c55a'; const f = new T.Group(); f.add(at(rot(B3(.2, .03, .5, c), -.55), 0, .2, .42), at(rot(B3(.19, .03, .55, mix(c, '#2f6b34', .15)), .42), 0, .2, 1.22)); f.rotation.y = a; pl.add(at(f, 0, h, 0)); }
      pl.add(at(B(.17, .26, .17, '#a8c44e'), .16, 1.55, .05), at(B(.08, .14, .08, '#8e2b4b'), .2, 1.15, .07));
      const gp = uno(pl), L = [];
      // junto a la terraza se acercan más (solo esquivan caminos y lo ya puesto); en el campo, con su espacio
      const prueba = (x, z, cerca) => { if (!seco(x, z, 3) || ter.camino(x, z) > .5 || (cerca ? ctx.choca(x, z, .35) : !ctx.libre(x, z, .9))) return; L.push([x, z]); ctx.ocupa(x, z, .6); };
      for (const [x, z] of [[24.3, 8.4], [24.1, 6.6], [24.6, 1.6], [24.4, -.3], [23.2, 3.3], [42.1, 6.2], [42.3, 3.6], [42.0, 1.2], [42.4, -1.0], [40.4, 9.0], [29.0, -1.9], [25.2, -1.8]]) prueba(x, z, true);
      for (const [x, z] of [[2.2, 4.2], [3.4, 5.6], [1.0, 9.6], [5.6, 11.6], [12.4, 10.2], [6.6, 2.4], [-.8, 6.4], [13.0, 5.0], [7.4, 6.0], [48.6, 4.2], [50.2, 2.6], [52.4, 5.4], [47.4, 16.4], [53.8, 16.0], [44.6, 20.8], [38.6, 17.4]]) prueba(x, z, false);
      const ib = new T.InstancedMesh(gp.geometry, gp.material, L.length);
      L.forEach(([x, z], i) => { o3.position.set(x, alto(x, z) - .05, z); o3.rotation.set(rr(-.06, .06), rr(0, 6.28), rr(-.06, .06)); o3.scale.setScalar(rr(.95, 1.35)); o3.updateMatrix(); ib.setMatrixAt(i, o3.matrix); ib.setColorAt(i, cl.set(pick(['#ffffff', '#eef8e2', '#f6ffe6']))); });
      ib.castShadow = true; ib.receiveShadow = true; ib.computeBoundingSphere(); est.add(ib);
      // árboles de monte: mangos y paltos tupidos, un par de palmeras y tajibos rosados
      for (const [x, z, s, k] of [[22.4, -1.4, 1.2, 0], [22.6, 9.8, 1.0, 0], [44.2, .8, 1.15, 2], [2.6, 8.2, 1.1, 1], [-.6, 2.4, 1.0, 0], [9.6, 12.4, .95, 2], [5.2, 13.6, .9, 0], [50.8, 8.6, 1.1, 0], [55.2, 4.4, 1.0, 2], [49.4, 21.8, 1.0, 1], [39.6, 21.0, 1.0, 0], [45.8, 1.6, 1.0, 1]]) {
        if (!seco(x, z, 3.6) || !ctx.libre(x, z, 1.4)) continue;
        pon(k === 2 ? P.palma(rr(5.4, 6.6), rr(.2, .4)) : k === 1 ? arbolito(s, '#e985b4', '#f4a9cb') : arbolito(s, pick(['#3e8e46', '#2f7d3c']), pick(['#5aa84f', '#4f9e48'])), x, z, 1.4);
      }
    }

    /* los cerros de los Yungas: empinados, muy verdes, con crestas, monte tupido y nubes bajas.
       Van al pie de La Altura y más bajos que ella (por encima pasan el avión, las aves y el globo) */
    {
      const pos = [], col = [], idx = [], c1 = new T.Color('#2a7038'), c2 = new T.Color('#44a045'), c3 = new T.Color('#86cf62'), cq = new T.Color(), haze = new T.Color('#a8c9bb'), copas = [];
      const tono = (t, cr, lj, c) => c.copy(c1).lerp(c2, ss(0, .45, t)).lerp(c3, ss(.5, 1, t) * .7).multiplyScalar(.84 + cr * 1.1).lerp(haze, lj);
      const cerro = (cx, cz, H, R, fase, lejos) => {
        const NI = 24, NJ = 11, b0 = pos.length / 3, y0 = 1.0, RX = R * 1.1, RZ = R * .72, ix = Math.sin(fase * 1.7) * R * .22;   // la cima un poco corrida hacia un lado
        const crest = a => Math.cos(a * 3 + fase) * .16 + Math.cos(a * 5 + fase * 2.3) * .1 + Math.cos(a * 8 + fase * .7) * .05;
        const sup = (a, t) => { const cr = crest(a), r = Math.pow(1 - Math.pow(t, 1.25), .7) * (1 + cr * (1 - t * .4)); return [cx + ix * t + Math.cos(a) * r * RX, y0 + (H - y0) * t, cz + Math.sin(a) * r * RZ, cr]; };
        for (let j = 0; j <= NJ; j++) {
          const t = j / NJ;
          for (let i = 0; i <= NI; i++) {
            const a = i / NI * PI * 2, [x, y, z, cr] = sup(a, t);
            pos.push(x, y + (j && j < NJ ? Math.sin(a * 4 + fase * 3) * .22 * (1 - t) : 0), z);
            tono(t, cr, lejos, cq); col.push(cq.r, cq.g, cq.b);
          }
        }
        for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) { const k = b0 + j * (NI + 1) + i, u = k + NI + 1; idx.push(k, u, k + 1, k + 1, u, u + 1); }
        // el monte: matas de árboles medio hundidas en la ladera que da a la cabaña
        for (let n = Math.round(R * 3.8), k = 0; k < n; k++) { const a = rr(-.25, PI + .25), t = Math.pow(rnd(), 1.4) * .72, [x, y, z, cr] = sup(a, t), s = rr(.55, 1.05) * (1 - t * .35); copas.push([x + Math.cos(a) * .05, y - .12 * s, z + Math.sin(a) * .05, s, lejos, cr, t]); }
        for (let k = -2; k <= 2; k++) ctx.ocupa(cx + k * R * .38, cz, R * .62);
      };
      // [x, z, cima, radio, fase, bruma]: una fila de cerros grandes contra La Altura, otros más chicos delante, y dos lomas a los lados de la cabaña
      for (const c of [[21.6, -9.2, 13.6, 6.4, .4, .16], [29.6, -9.6, 15.8, 7.4, 1.3, .18], [37.8, -9.8, 16.4, 7.6, 2.2, .2], [45.6, -9.4, 14.8, 7.0, 3.1, .18], [53.0, -9.2, 15.6, 7.2, 5.2, .18], [59.8, -7.6, 11.4, 5.0, .9, .12],
        [25.4, -6.8, 10.6, 4.6, 3.9, .04], [33.8, -7.2, 11.6, 5.0, 4.6, .06], [49.4, -6.6, 10.4, 4.8, 2.9, .05], [18.4, -4.8, 8.0, 3.6, 2.6, 0], [54.4, -3.8, 8.2, 3.8, 4.4, 0]]) cerro(...c);
      const gc = new T.BufferGeometry(); gc.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gc.setAttribute('color', new T.Float32BufferAttribute(col, 3)); gc.setIndex(idx); gc.computeVertexNormals();
      // monte bajo en la quebrada, entre la piscina y los cerros
      for (let i = 0; i < 70; i++) { const x = rr(21, 46), z = rr(-3.8, -1.4); if (x > 30.6 && x < 40.8 && z > -2.3) continue; copas.push([x, alto(x, z) + .25, z, rr(.6, 1.0), 0]); }
      // el monte: copitas de árbol pegadas a las laderas
      const verdes = ['#2f7d3c', '#3e8e46', '#4f9e48', '#5aa84f', '#2a6f37', '#6cbf55'], ep = esf3.attributes.position, en = esf3.attributes.normal, ei = esf3.index.array, nor = Array.from(gc.attributes.normal.array);
      copas.forEach(([x, y, z, s, lj, cr = 0, t = 0]) => {
        o3.position.set(x, y, z); o3.rotation.set(0, rr(0, 6.28), 0); o3.scale.set(s, s * .8, s); o3.updateMatrix(); n3.getNormalMatrix(o3.matrix); tono(t, cr, lj, cl).lerp(cq.set(pick(verdes)), .25).multiplyScalar(rr(.9, 1.08));
        const b = pos.length / 3; for (let i = 0; i < ep.count; i++) { v3.fromBufferAttribute(ep, i).applyMatrix4(o3.matrix); pos.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(en, i).applyMatrix3(n3).normalize(); nor.push(v3.x, v3.y, v3.z); col.push(cl.r, cl.g, cl.b); }
        for (let i = 0; i < ei.length; i++) idx.push(b + ei[i]);
      });
      const gm = new T.BufferGeometry(); gm.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gm.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); gm.setAttribute('color', new T.Float32BufferAttribute(col, 3)); gm.setIndex(idx); malla(gm, mv, false);
      // nubes bajas que se arrastran despacio por las laderas: cada banda, más gorda al medio y flaquita en las puntas
      const BAN = [[24.5, 8.4, -5.0, 3.2, 7], [34.0, 10.6, -6.4, 4.6, 10], [45.5, 9.0, -5.8, 3.8, 8], [53.5, 11.2, -5.8, 3.0, 7], [39.5, 13.8, -8.4, 2.6, 6]];
      const pf = BAN.map(([, , , , n]) => Array.from({ length: n }, (_, k) => { const u = (k - (n - 1) / 2) / ((n - 1) / 2); return [u + rr(-.06, .06), rr(-.2, .25) + .35 * (1 - u * u), rr(-.45, .45), rr(.7, 1.15) * (1.15 - .45 * u * u)]; }));
      const nub = new T.InstancedMesh(esf, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, envMapIntensity: .4, emissive: new T.Color('#dfe8ee'), emissiveIntensity: .32 }), pf.reduce((s, b) => s + b.length, 0));
      nub.castShadow = false; nub.receiveShadow = false; nub.boundingSphere = new T.Sphere(new T.Vector3(39, 10.5, -6.5), 26); nub.userData.siempre = true; vivo.add(nub);
      // bruma suave en la quebrada (manchas de borde difuso que siempre miran a la cámara)
      const txB = lienzo(128, 128, (x, w) => { const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.45, 'rgba(250,253,255,.45)'); gr.addColorStop(1, 'rgba(250,253,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); });
      const mB = new T.MeshBasicMaterial({ map: txB, transparent: true, opacity: .55, depthWrite: false, fog: true }), BR = [[27, 4.7, -3.4, 9], [35.5, 5.0, -3.6, 10], [44, 4.7, -3.2, 9], [31, 7.2, -5.8, 8], [48.5, 6.8, -4.8, 8]], bruma = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mB, BR.length); let giro = 0;
      bruma.castShadow = false; bruma.boundingSphere = new T.Sphere(new T.Vector3(38, 5.8, -4.5), 19); bruma.renderOrder = 3; bruma.userData.siempre = true; vivo.add(bruma);
      bruma.onBeforeRender = (r, e, cam) => { giro = Math.atan2(cam.position.x - 37, cam.position.z + 4); };
      const mueve = t => {
        let n = 0;
        BAN.forEach(([x, y, z, L], b) => { const dx = Math.sin(t * .045 + b * 1.7) * 2.2; pf[b].forEach(([u, dy, dz, s], k) => { o3.position.set(x + dx + u * L + Math.sin(t * .3 + k) * .08, y + dy + Math.sin(t * .4 + k * 2 + b) * .06, z + dz); o3.rotation.set(0, 0, 0); o3.scale.set(s * 1.3, s * .66, s); o3.updateMatrix(); nub.setMatrixAt(n++, o3.matrix); }); });
        nub.instanceMatrix.needsUpdate = true;
        BR.forEach(([x, y, z, w], k) => { o3.position.set(x + Math.sin(t * .05 + k * 1.3) * 1.4, y, z); o3.rotation.set(0, giro, 0); o3.scale.set(w, w * .26, 1); o3.updateMatrix(); bruma.setMatrixAt(k, o3.matrix); });
        bruma.instanceMatrix.needsUpdate = true;
        mB.opacity = .5 + .08 * Math.sin(t * .25);
      };
      mueve(0); anim(mueve);
    }

    pon(P.letrero('Coroico', MAD), 35.2, 9.35, .6, { ry: -.2 });
    // la cometa sigue atada a su estaca, junto al camino de la cascada
    pon(G(at(caja(.2, 1.1, .2, MAD2), 0, .55, 0), at(caja(.26, .08, .26, MAD), 0, 1.1, 0)), 10.6, 10.8, .4);
    ctx.lugar('coroico', { x: 34, z: 3.5, d: 24, az: .15, el: .38, dy: 1.5, n: 'Coroico', zona: 'La Pradera' });
    // se junta: lo de Coroico sin textura ni transparencia queda en pocas mallas. Lo grande vuelve a la zona (se funde con el resto); lo mediano
    // y lo chico con sombra (con los plátanos) van en una malla que se deja de dibujar lejos; lo chico sin sombra en otra que se apaga antes, y Lucho y Yorka (muy detallados) en otra que se apaga más cerca todavía
    ctx.est = est0; est.updateMatrixWorld(true);
    {
      const grupos = new Map(), sueltos = [], I = new T.Matrix4();
      est.traverse(m => {
        if (!m.isMesh) return; for (let q = m; q; q = q.parent) if (!q.visible) return;
        const mt = m.material; if (m.isInstancedMesh && !m.castShadow || Array.isArray(mt) || mt.map || mt.transparent || mt.isShaderMaterial || mt.side !== T.FrontSide || (mt.emissiveIntensity > 0 && mt.emissive && mt.emissive.getHex() > 0) || (mt.vertexColors && !m.geometry.attributes.color)) { sueltos.push(m); return; }
        const gg = m.geometry; if (!gg.boundingSphere) gg.computeBoundingSphere(); const R = gg.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis(), cl = R < .7 ? 2 : R < 2 ? 1 : 0;
        const k = m.userData.fig ? 'f' : m.isInstancedMesh ? '1s' : cl ? (cl === 1 || m.castShadow ? '1s' : '2') : m.castShadow ? '0s' : mt.roughness > .7 ? '0m' : '0'; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(m);
      });
      sueltos.forEach(m => { m.matrixWorld.decompose(m.position, m.quaternion, m.scale); est0.add(m); });
      grupos.forEach((ms, k) => { const o = new T.Mesh(junta(ms, I), k.endsWith('m') ? mv : mJ); o.castShadow = k.includes('s'); o.receiveShadow = true; if (k[0] === '0') est0.add(o); else { o.userData.lim = k === 'f' ? 22 : k === '2' ? 78 : 190; raiz.add(o); } });
    }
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
    const hm = enRio(24.3, 15.7), chim = [CHIM, [hm.x + hm.tz * 5.0 - hm.tx * .4, alto(hm.x + hm.tz * 5, hm.z - hm.tx * 5) + 5.6, hm.z - hm.tx * 5.0 - hm.tz * .4]];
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
    const KV = new T.Vector3(-5.0, 11, -2.6), hg = new T.BoxGeometry(.045, 1, .045), ho = new T.Object3D(); kg.scale(1.3, 1.3, 1.3); kg.rotateY(.9); kg.rotateX(-.5); kg.translate(KV.x, KV.y, KV.z);
    ho.position.copy(KV).multiplyScalar(.5); ho.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), KV.clone().normalize()); ho.scale.set(1, KV.length(), 1); ho.updateMatrix(); hg.applyMatrix4(ho.matrix);
    const cometa = new T.Mesh(une([kg, hg]), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); cometa.position.set(10.6, alto(10.6, 10.8) + 1.05, 10.8); cometa.frustumCulled = false; vivo.add(cometa);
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
    const RX = 35.4, RZ = 34.0, ro = G(at(K.cyl(.5, .78, 3.4, C.trunk), 0, 1.7, 0), at(B(2.9, 2.3, 2.9, '#4fa85a'), 0, 5.5, 0), at(B(2.0, 1.6, 2.0, '#6cc46a'), 1.9, 4.7, .8), at(B(1.9, 1.5, 1.9, '#5fb95a'), -1.8, 4.8, -.6), at(B(1.6, 1.3, 1.6, '#84d06a'), .2, 7.0, .3), at(B(1.5, 1.2, 1.5, '#6cc46a'), -.4, 4.6, 1.9), at(rot(K.cyl(.17, .24, 3.4, C.trunk), 0, 0, -PI / 2 + .1), 1.9, 3.3, 0));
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
    pon(pic, 31.6, 33.6, 1.6, { ry: .4 });
    // farito de la costa
    const fa = G(at(K.cyl(1.3, 1.5, .6, PIEDRA), 0, .3, 0), at(K.cyl(.74, 1.0, 1.5, BL), 0, 1.35, 0), at(K.cyl(.62, .74, 1.3, ROJO), 0, 2.75, 0), at(K.cyl(.52, .62, 1.2, BL), 0, 4.0, 0), at(K.cyl(.82, .82, .14, OSC), 0, 4.67, 0), at(K.cyl(.34, .34, .7, '#ffe9a8', { glow: 1.6, noShadow: 1 }), 0, 5.08, 0), at(K.cone(.62, .7, ROJO), 0, 5.78, 0), at(b(.12, ORO), 0, 6.2, 0), at(caja(.5, .9, .1, MAD2), 0, 1.05, .93));
    pon(fa, 58.8, 20.6, 1.6);
  }

  /* =====================================================================================================
     QUERÉTARO, entre la granja y la playa: Los Arcos, la plaza del quiosco, el templo, las casonas,
     el mercado de artesanías y el Día de Muertos (la gran ofrenda está junto a la casilla «La ofrenda»).
     ===================================================================================================== */
  const QR = ctx.tab.QR || [], enQro = (x, z) => x > -11 && x < 31 && z > 14 && z < 38.4;
  if (QR.length) {
    const CX = 13, CZ = 24.8, PY = 2.5, TAU = PI * 2, nOf = QR.find(n => n.sub === 'ofrenda') || QR[Math.min(3, QR.length - 1)];
    const CAN = '#eba591', CAN2 = '#e2947f', CAN3 = '#c97a66', CANL = '#f8d2c1', HIER = '#2d3a44', VERDE = '#2f6f5e', BARRO = '#c9652f', CREMA = '#fff3dc', LUZ = '#ffe9a8', GLO = { glow: 1.6, raw: 1 };
    const PAPEL = ['#e83e8c', '#ff7a2e', '#ffd23e', '#39b97a', '#3b9cf2', '#a66bf0', '#e8554e', '#19b8a6'], NARS = ['#ff9a1f', '#ffab2e', '#ff8a12', '#ffb93d', '#ff7f0f'];
    const cil = (rt, rb, h, c, n = 8, o) => M(new T.CylinderGeometry(rt, rb, h, n), c, o);
    // piezas recortadas: `ext` de pie (el dibujo en x–y, gruesa en z) y `losa` acostada (el dibujo en x–z, alta en y)
    const ext = (sh, d, c, o, seg = 10) => { const q = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: seg }); q.translate(0, 0, -d / 2); return M(q, c, o); };
    const losa = (sh, h, c, o, seg = 14) => { const q = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: seg }); q.rotateX(PI / 2); q.translate(0, h, 0); return M(q, c, o); };
    // muro con n vanos de medio punto abiertos por abajo (paso entre ejes, a = ancho del vano, y0 = arranque del arco)
    const arqueria = (n, paso, H, a, y0 = 0, x0 = -n * paso / 2) => { const s = new T.Shape(); s.moveTo(x0, 0); for (let i = 0; i < n; i++) { const cx = x0 + (i + .5) * paso; s.lineTo(cx - a / 2, 0); if (y0 > 0) s.lineTo(cx - a / 2, y0); s.absarc(cx, y0, a / 2, PI, 0, true); if (y0 > 0) s.lineTo(cx + a / 2, 0); } s.lineTo(x0 + n * paso, 0); s.lineTo(x0 + n * paso, H); s.lineTo(x0, H); s.closePath(); return s; };
    const dovela = (a, g) => { const s = new T.Shape(); s.absarc(0, 0, a / 2 + g, 0, PI, false); s.absarc(0, 0, a / 2, PI, 0, true); s.closePath(); return s; };
    const vano = (a, h) => { const s = new T.Shape(); s.moveTo(-a / 2, 0); s.lineTo(a / 2, 0); s.lineTo(a / 2, h - a / 2); s.absarc(0, h - a / 2, a / 2, 0, PI, false); s.lineTo(-a / 2, 0); return s; };
    const sector = (r0, r1, a0, a1) => { const s = new T.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath(); return s; };
    const poli = pts => { const s = new T.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); s.closePath(); return s; };
    const gira = (cx, cz, ry) => { const co = Math.cos(ry), so = Math.sin(ry); return (lx, lz = 0) => [cx + lx * co + lz * so, cz - lx * so + lz * co]; };   // de la regla de una pieza girada al mundo
    const azar = i => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
    // flores de cempasúchil (van todas a la malla de la huerta), papel picado (una sola malla que se mece) y llamas de vela (otra)
    const FLO = [], PP = [], VEL = [];
    const flor = (x, z, y, s = 1, c) => FLO.push({ x, z, y, s, ry: rr(0, 6), c: c || pick(NARS) });
    const manojo = (x, z, y, n = 5, r = .2, s = 1, c) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + rr(0, .9), q = i ? r * rr(.65, 1) : 0; flor(x + Math.cos(a) * q, z + Math.sin(a) * q, y + (i ? rr(-.04, .02) : .06), s * rr(.85, 1.15), c); } };
    const maceta = (x, z, s = 1, y, c) => { const yy = y ?? alto(x, z); est.add(at(G(at(cil(.3, .2, .44, BARRO, 8), 0, .22, 0), at(cil(.33, .33, .08, '#b4552a', 8), 0, .44, 0), at(B3(.3, .2, .3, '#4f9c52'), 0, .5, 0)), x, yy, z)); est.children[est.children.length - 1].scale.setScalar(s); manojo(x, z, yy + .66 * s, 6, .2 * s, 1.25 * s, c); };
    const vela = (x, y, z, h = .3, r = .05, of = 0, c = '#fff6df') => { est.add(at(cil(r, r * 1.1, h, c, 6), x, y + h / 2, z)); VEL.push([x, y + h + .09 * r / .05, z, of, r / .05]); };
    const tira = (a, q, n, sag = .3, s = 1, k0 = 0) => {   // cordel de a hasta q con n banderitas de papel picado
      const th = Math.atan2(-(q[2] - a[2]), q[0] - a[0]), g = new T.Group(); let p = a;
      for (let i = 1; i <= n; i++) { const k = i / n, w = [a[0] + (q[0] - a[0]) * k, a[1] + (q[1] - a[1]) * k - Math.sin(k * PI) * sag, a[2] + (q[2] - a[2]) * k]; g.add(P.barra(p, w, .018, '#fffaf0', { noShadow: 1 })); PP.push({ x: (p[0] + w[0]) / 2, y: (p[1] + w[1]) / 2 - .015, z: (p[2] + w[2]) / 2, th, s, c: PAPEL[(i + k0) % PAPEL.length], f: rr(0, 6) }); p = w; }
      est.add(g);
    };
    const farola = (h = 3.4) => { const g = G(at(cil(.2, .27, .3, HIER, 8), 0, .15, 0), at(cil(.065, .09, h, HIER, 6), 0, h / 2, 0), at(cil(.13, .13, .1, HIER, 6), 0, h * .6, 0), at(caja(1.1, .06, .06, HIER), 0, h - .22, 0), at(b(.23, LUZ, GLO), 0, h + .2, 0), at(K.cone(.2, .2, HIER), 0, h + .5, 0)); for (const s of [1, -1]) g.add(at(caja(.06, .26, .06, HIER), s * .55, h - .1, 0), at(b(.18, LUZ, GLO), s * .55, h + .14, 0)); return g; };
    const laurel = (s = 1) => { const g = G(at(cil(.5, .58, .36, CAN2, 10), 0, .18, 0), at(cil(.44, .44, .06, '#6b4a32', 10), 0, .37, 0), at(K.cyl(.11, .15, 1.5, C.trunk), 0, 1.1, 0), at(B(1.0, .96, 1.0, '#3f9a55'), 0, 2.5, 0)); g.scale.setScalar(s); return g; };

    /* ---------- el piso de la plaza: adoquín dibujado, con su rosa de los vientos ---------- */
    {
      const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const q2 = cv.getContext('2d'), R = 9.3, k = S / 2 / R, c0 = S / 2;
      const anillo = (r0, r1, c) => { q2.fillStyle = c; q2.beginPath(); q2.arc(c0, c0, r1 * k, 0, TAU); q2.arc(c0, c0, r0 * k, TAU, 0, true); q2.fill(); };
      q2.fillStyle = '#cdae88'; q2.fillRect(0, 0, S, S);
      for (let r = .1; r < R; r += .46) { const n = Math.max(6, Math.round(TAU * (r + .23) / .74)), off = rr(0, 1), g = .32 / n; for (let i = 0; i < n; i++) { const a0 = (i + off) / n * TAU + g, a1 = (i + 1 + off) / n * TAU - g; q2.fillStyle = mix(pick(['#ecd6b6', '#e6cba6', '#f1dec2', '#e2c59e', '#ead1b0']), '#dda88c', rr(0, .22)); q2.beginPath(); q2.arc(c0, c0, (r + .42) * k, a0, a1); q2.arc(c0, c0, (r + .04) * k, a1, a0, true); q2.closePath(); q2.fill(); } }
      anillo(2.5, 2.78, '#d98660'); anillo(6.2, 6.42, '#d98660'); anillo(9.0, 9.3, '#c97a5a'); anillo(2.78, 2.84, '#fff1dc'); anillo(6.14, 6.2, '#fff1dc');
      // la rosa: cuatro puntas largas a los rumbos y cuatro cortas entre ellas, cada una partida en claro y oscuro
      for (let i = 0; i < 8; i++) { const a = i * PI / 4, L = (i % 2 ? 3.85 : 4.5) * k, r0 = 2.84 * k, w = .36; for (const s of [1, -1]) { q2.fillStyle = s > 0 ? '#d98660' : '#f6e3c6'; q2.beginPath(); q2.moveTo(c0 + Math.cos(a) * L, c0 + Math.sin(a) * L); q2.lineTo(c0 + Math.cos(a + s * w) * r0, c0 + Math.sin(a + s * w) * r0); q2.lineTo(c0 + Math.cos(a) * r0, c0 + Math.sin(a) * r0); q2.closePath(); q2.fill(); } }
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
      const piso = new T.Mesh(new T.CircleGeometry(R, 56).rotateX(-PI / 2), new T.MeshStandardMaterial({ map: tx, roughness: .84, envMapIntensity: .3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); piso.receiveShadow = true; raiz.add(at(piso, CX, PY + .035, CZ));
    }

    /* ---------- el quiosco, las farolas y los cordeles de papel picado ---------- */
    const KR = 2.2, KH = .75, KC = 2.5, yKi = PY + KH + .06;
    {
      const g = new T.Group(), TEJA = '#c8452f';
      g.add(at(cil(KR + .16, KR + .26, .22, CAN3), 0, .11, 0), at(cil(KR, KR, KH - .2, CANL), 0, .2 + (KH - .2) / 2, 0), at(cil(KR + .12, KR + .12, .12, CREMA), 0, KH - .04, 0), at(cil(KR - .1, KR - .1, .06, '#d98660'), 0, KH + .03, 0));
      for (let i = 0; i < 8; i++) {
        const a = i * PI / 4, a2 = a + PI / 4, r = KR - .3, x = Math.sin(a) * r, z = Math.cos(a) * r, x2 = Math.sin(a2) * r, z2 = Math.cos(a2) * r;
        g.add(at(cil(.07, .09, KC, VERDE, 6), x, KH + KC / 2, z), at(cil(.14, .12, .16, VERDE, 6), x, KH + .1, z), at(cil(.1, .16, .2, VERDE, 6), x, KH + KC - .1, z));
        // cenefa de hierro bajo el alero, en todos los lados
        g.add(P.barra([x, KH + KC - .32, z], [x2, KH + KC - .32, z2], .03, VERDE), at(b(.09, ORO), (x + x2) / 2, KH + KC - .42, (z + z2) / 2));
        if (i === 7) continue;   // el lado que mira al sur queda abierto: por ahí suben los músicos
        g.add(P.barra([x, KH + .85, z], [x2, KH + .85, z2], .04, VERDE), P.barra([x, KH + .22, z], [x2, KH + .22, z2], .03, VERDE));
        for (let j = 1; j < 5; j++) { const u = j / 5; g.add(at(cil(.022, .022, .63, VERDE, 4), x + (x2 - x) * u, KH + .53, z + (z2 - z) * u)); }
      }
      g.add(at(cil(KR - .22, KR - .22, .16, VERDE), 0, KH + KC + .02, 0), at(cil(KR + .42, KR + .46, .1, CREMA), 0, KH + KC + .14, 0), at(cil(.5, KR + .4, 1.3, TEJA), 0, KH + KC + .84, 0), at(cil(.42, .5, .4, CREMA), 0, KH + KC + 1.66, 0), at(cil(.04, .66, .52, TEJA), 0, KH + KC + 2.1, 0), at(b(.15, ORO), 0, KH + KC + 2.44, 0), at(cil(.02, .04, .4, ORO, 5), 0, KH + KC + 2.72, 0));
      for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.add(at(rot(caja(.09, .06, 1.9, '#a8382a'), Math.atan2(1.3, 2.1), a, 0), Math.sin(a) * 1.5, KH + KC + .86, Math.cos(a) * 1.5)); g.children[g.children.length - 1].rotation.order = 'YXZ'; }
      g.add(at(b(.2, LUZ, GLO), 0, KH + KC - .35, 0), at(cil(.015, .015, .5, HIER, 4), 0, KH + KC - .1, 0));
      const esc = new T.Group(); esc.rotation.y = -PI / 8; for (let i = 0; i < 3; i++) esc.add(at(K.box(1.7, .2, .36, i % 2 ? CANL : CAN, { r: .12 }), 0, KH - .29 - i * .19, KR * Math.cos(PI / 8) + .16 + i * .3)); g.add(esc);
      pon(g, CX, CZ, 0, { ry: PI / 8, y: PY }); ctx.ocupa(CX, CZ, KR + .6);
      // ocho farolas alrededor; del quiosco sale un cordel a cada una y otro las une en rueda
      const post = [];
      for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4, x = CX + Math.cos(a) * 5.3, z = CZ + Math.sin(a) * 5.3; pon(farola(), x, z, .4, { ry: -a, y: PY }); post.push([x, PY + 3.56, z]); tira([CX + Math.cos(a) * (KR + .4), PY + KH + KC + .2, CZ + Math.sin(a) * (KR + .4)], post[i], 5, .32, 1, i); }
      for (let i = 0; i < 8; i++) tira(post[i], post[(i + 1) % 8], 6, .4, 1, i * 3);
    }
    // jardineras en las cuatro esquinas del anillo, con cempasúchil; las del sur llevan su laurel de bola
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + i * PI / 2, sur = Math.sin(a) > 0, r0 = 4.62, r1 = sur ? 5.9 : 5.62, w = .31, g = new T.Group();
      g.add(losa(sector(r0, r1, a - w, a + w), .3, CANL), at(losa(sector(r0 + .13, r1 - .13, a - w + .028, a + w - .028), .1, '#6b4a32'), 0, .26, 0));
      est.add(at(g, CX, PY, CZ)); ctx.ocupa(CX + Math.cos(a) * 5.2, CZ + Math.sin(a) * 5.2, 1.4);
      for (let k = 0; k < (sur ? 46 : 38); k++) { const q = a + rr(-w + .06, w - .06), r = rr(r0 + .26, r1 - .26); if (sur && Math.hypot(r - 5.25, (q - a) * 5.25) < .6) continue; flor(CX + Math.cos(q) * r, CZ + Math.sin(q) * r, PY + rr(.42, .5), rr(.95, 1.3), k % 5 ? null : '#e83e8c'); }
      if (sur) est.add(at(laurel(1), CX + Math.cos(a) * 5.25, PY + .2, CZ + Math.sin(a) * 5.25));
    }
    for (const [x, z] of [[18.9, 29.4], [7.3, 29.6]]) pon(laurel(.95), x, z, 1.1, { y: PY });
    for (const [x, z, ry] of [[6.2, 27.3, 1.0], [6.3, 22.5, 2.1], [19.5, 27.7, -1.1]]) pon(P.banca(VERDE), x, z, 1.0, { ry, y: PY });
    // alfombra de pétalos de la escalera del quiosco hacia la playa
    senda([[CX, CZ + 3.3], [CX, CZ + 4.7], [CX, CZ + 6.0]], 1.0, '#ff9a1f');
    for (let i = 0; i < 26; i++) { const z = CZ + rr(3.2, 6.0), s = i % 2 ? 1 : -1; flor(CX + s * rr(.46, .62), z, PY + .14, rr(.8, 1.1)); }

    /* ---------- Los Arcos: el acueducto de cantera rosa, con su canal de agua arriba ---------- */
    const A0 = [-2.7, 15.4], A1 = [20.4, 14.2], NB = 7, LA = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]), PASO = LA / NB, thA = Math.atan2(-(A1[1] - A0[1]), A1[0] - A0[0]), VANO = PASO - .92, YS = PY + 6.2, HW = VANO / 2 + .72, yTop = YS + HW;
    const enArco = gira(A0[0], A0[1], thA);
    {
      const g = new T.Group();
      g.add(at(ext(arqueria(NB, PASO, HW, VANO, 0, 0), .92, CAN), 0, YS, 0), at(caja(LA + 1.3, .2, 1.24, CANL), LA / 2, yTop + .1, 0), at(caja(LA + 1.1, .14, 1.0, CAN2), LA / 2, yTop + .27, 0));
      for (const s of [1, -1]) g.add(at(caja(LA + 1.1, .44, .2, CAN), LA / 2, yTop + .46, s * .46), at(caja(.56, HW, .92, CAN), s > 0 ? LA + .27 : -.27, YS + HW / 2, 0));
      for (let i = 0; i < NB; i++) { const cx = (i + .5) * PASO; g.add(at(ext(dovela(VANO, .2), 1.0, CANL), cx, YS, 0), at(caja(.3, .44, 1.06, CAN3), cx, YS + VANO / 2 + .2, 0)); }
      for (let i = 0; i <= NB; i++) {
        const xl = i * PASO, [wx, wz] = enArco(xl), yg = Math.min(alto(wx, wz), alto(...enArco(xl, .6)), alto(...enArco(xl, -.6))), y0 = yg - .5, an = i === 0 || i === NB ? 1.12 : .92, hs = YS - y0;
        g.add(at(caja(an, hs, .92, i % 2 ? CAN : CAN2), xl, y0 + hs / 2, 0), at(caja(an + .34, .95, 1.26, CAN3), xl, yg, 0), at(caja(an + .2, .14, 1.12, CANL), xl, yg + .54, 0), at(caja(an + .26, .26, 1.14, CANL), xl, YS - .13, 0));
        for (let y = yg + 2.0; y < YS - 1; y += 1.5) g.add(at(caja(an + .07, .09, .99, CANL), xl, y, 0));
        ctx.ocupa(wx, wz, .95);
      }
      g.add(at(caja(.8, .3, .62, CAN3), LA + .95, yTop + .3, 0));   // el caño por donde sale el agua al río
      g.position.set(A0[0], 0, A0[1]); g.rotation.y = thA; est.add(g);
      const yA = yTop + .5, pa = enArco(-.45), pq = enArco(LA + 1.2), agua = new T.Mesh(ctx.cintaGeo([[pa[0], yA, pa[1]], [pq[0], yA, pq[1]]], .72, .2), ctx.flujo({ a: '#35b0e6', b: '#8ee2f6', vel: 2.4, bandas: 5, orilla: .16 })); raiz.add(agua);
      // el chorro que cae al río
      const fin = enArco(LA + 2.6), yR = enRio(fin[0], fin[1]).y + .06, pts = [], ws = [];
      for (let i = 0; i <= 12; i++) { const u = i / 12, w = enArco(LA + 1.15 + 1.5 * u); pts.push([w[0], yA - (yA - yR) * u * u, w[1]]); ws.push(.62 + .5 * u); }
      raiz.add(new T.Mesh(ctx.cintaGeo(pts, ws, .1), ctx.flujo({ a: '#6fd0f0', b: '#dff6fd', vel: 5, bandas: 4, orilla: .25, doble: 1 })));
      const es = enArco(LA + 2.65); for (const [dx, dz, r] of [[0, 0, .62], [.5, .3, .4], [-.4, .35, .36], [.1, -.5, .34]]) est.add(at(B(r, .16, r, '#ffffff'), es[0] + dx, yR, es[1] + dz));
    }

    /* ---------- las letras de colores ---------- */
    {
      const W = .92, H = 1.32, t = .27, D = .42, sep = 1.1, cols = ['#e8554e', '#ff8a1e', '#ffc61a', '#39b97a', '#19b8a6', '#3b9cf2', '#7b61e8', '#f06595', '#e8554e'], X0 = 13.2 - (8 * sep + W) / 2, ZL = 31.6, yL = PY + .74, g = new T.Group();
      const hueco = (s, f) => { const h = new T.Path(); f(h); s.holes.push(h); return s; };
      const O = () => { const s = new T.Shape(); s.absellipse(W / 2, H / 2, W / 2, H / 2, 0, TAU, false, 0); return hueco(s, h => h.absellipse(W / 2, H / 2, W / 2 - t, H / 2 - t, 0, TAU, true, 0)); };
      const U = () => { const s = new T.Shape(); s.moveTo(0, H); s.lineTo(0, W / 2); s.absarc(W / 2, W / 2, W / 2, PI, TAU, false); s.lineTo(W, H); s.lineTo(W - t, H); s.lineTo(W - t, W / 2); s.absarc(W / 2, W / 2, W / 2 - t, 0, -PI, true); s.lineTo(t, H); s.closePath(); return s; };
      const E = () => poli([[0, 0], [W * .96, 0], [W * .96, t], [t, t], [t, (H - t) / 2], [W * .8, (H - t) / 2], [W * .8, (H + t) / 2], [t, (H + t) / 2], [t, H - t], [W * .96, H - t], [W * .96, H], [0, H]]);
      const Tt = () => poli([[0, H], [W, H], [W, H - t], [(W + t) / 2, H - t], [(W + t) / 2, 0], [(W - t) / 2, 0], [(W - t) / 2, H - t], [0, H - t]]);
      const A = () => { const ta = .23, m = .4 * W / H, yb = .3 * H, s = poli([[0, 0], [ta, 0], [ta + m * yb, yb], [W - ta - m * yb, yb], [W - ta, 0], [W, 0], [.6 * W, H], [.4 * W, H]]), y1 = yb + .2, y2 = (W / 2 - ta) / m - .02; return hueco(s, h => { h.moveTo(ta + m * y1, y1); h.lineTo(W / 2, y2); h.lineTo(W - ta - m * y1, y1); h.closePath(); }); };
      const R = () => { const rb = H * .29, s = new T.Shape(); s.moveTo(0, 0); s.lineTo(0, H); s.lineTo(W - rb, H); s.absarc(W - rb, H - rb, rb, PI / 2, -PI / 2, true); s.lineTo(t, H - 2 * rb); s.lineTo(t, 0); s.closePath(); hueco(s, h => { h.moveTo(t, H - t); h.lineTo(W - rb, H - t); h.absarc(W - rb, H - rb, rb - t, PI / 2, -PI / 2, true); h.lineTo(t, H - 2 * rb + t); h.closePath(); }); return [s, poli([[W * .3, H - 2 * rb + .06], [W * .3 + t * 1.12, H - 2 * rb + .06], [W, 0], [W - t * 1.12, 0]])]; };
      [O, U, E, R, E, Tt, A, R, O].forEach((f, i) => {
        const m = ext(f(), D, cols[i], {}, 14); g.add(at(m, X0 + i * sep, yL, ZL));
        if (i === 0) g.add(at(rot(K.box(.24, .56, D, cols[i], { r: .2 }), 0, 0, .7), X0 + W * .8, yL + .13, ZL));          // la colita de la Q
        if (i === 4) g.add(at(rot(K.box(.17, .44, D * .8, cols[i], { r: .25 }), 0, 0, -.62), X0 + i * sep + W * .56, yL + H + .3, ZL));   // el acento de la É
      });
      const xm = X0 + (8 * sep + W) / 2; g.add(at(K.box(8 * sep + W + .7, .76, .86, CAN, { r: .06 }), xm, PY + .37, ZL), at(caja(8 * sep + W + .9, .1, 1.02, CAN3), xm, PY + .05, ZL), at(caja(8 * sep + W + .78, .08, .94, CANL), xm, PY + .72, ZL));
      est.add(g); for (let i = 0; i < 9; i++) ctx.ocupa(X0 + i * sep + W / 2, ZL, 1);
      maceta(X0 - .75, ZL, 1.05, PY); maceta(xm * 2 - X0 + .75, ZL, 1.05, PY);
    }
    const VID = '#3f5873', PUER = '#6b3f26', OSC2 = '#4a3038', AZU = '#2f7fd6', AMA = '#ffc61a', BLA = '#fff6e8';
    let reloj = 0; anim(t => { reloj = t; });

    /* ---------- casonas coloniales: muro de color, balcones de hierro, cornisa de cantera y, si lleva portal, arquería abajo (el frente mira a +z) ---------- */
    const casona = o => {
      const w = o.w, d = o.d, c = o.c, H1 = 2.9, H = o.uno ? H1 : H1 + 2.6, por = o.portal ? 1.45 : 0, g = new T.Group(), mol = o.mol || CANL, n = o.n || Math.max(2, Math.round(w / 1.5)), paso = w / n, zf = d / 2;
      g.add(at(caja(w + .24, 1.6, d + .24, CAN3), 0, -.62, 0));
      g.add(at(K.box(w, H1, d - por, c, { r: .03 }), 0, H1 / 2, -por / 2));
      if (!o.uno) g.add(at(K.box(w, H - H1, d, c, { r: .03 }), 0, (H + H1) / 2, 0), at(caja(w + .14, .16, d + .14, mol), 0, H1 + .02, 0));
      g.add(at(caja(w + .26, .24, d + .26, mol), 0, H + .1, 0), at(caja(w + .04, .42, d + .04, c), 0, H + .43, 0), at(caja(w + .16, .1, d + .16, mol), 0, H + .67, 0));
      for (const s of [1, -1]) g.add(at(caja(.3, H, .3, mol), s * (w / 2 - .02), H / 2, zf - .02));
      if (por) {
        g.add(at(ext(arqueria(n, paso, H1 - .03, paso - .46, 1.5, -w / 2), .44, mol), 0, 0, zf - .22), at(caja(w - .1, .08, por, '#ead8bd'), 0, .04, zf - por / 2));
        for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * paso; g.add(at(K.box(.78, 1.8, .1, i % 2 ? PUER : '#7d4a2c', { r: .08 }), x, .92, zf - por - .02), at(b(.11, LUZ, GLO), x, H1 - .45, zf - por / 2), at(caja(.03, .3, .03, HIER), x, H1 - .2, zf - por / 2)); }
      } else {
        for (let i = 0; i < n; i++) {
          const x = -w / 2 + (i + .5) * paso;
          if (i === (n >> 1)) g.add(at(caja(1.16, 2.3, .1, mol), x, 1.15, zf + .02), at(K.box(.9, 2.05, .12, PUER, { r: .08 }), x, 1.03, zf + .05), at(b(.06, ORO), x + .3, 1.05, zf + .12));
          else { g.add(at(caja(.92, 1.3, .1, mol), x, 1.55, zf + .02), at(caja(.68, 1.06, .1, VID), x, 1.55, zf + .05)); for (let k = -1; k <= 1; k++) g.add(at(caja(.04, 1.06, .04, HIER), x + k * .2, 1.55, zf + .12)); }
        }
        for (let i = 1; i < n; i++) { const x = -w / 2 + i * paso; g.add(at(caja(.05, .05, .36, HIER), x, H1 - .45, zf + .18), at(K.box(.2, .3, .2, HIER, { r: .2 }), x, H1 - .62, zf + .36), at(b(.1, LUZ, GLO), x, H1 - .62, zf + .36)); }
      }
      if (!o.uno) for (let i = 0; i < n; i++) {
        const x = -w / 2 + (i + .5) * paso, y = H1 + 1.25;
        g.add(at(caja(.96, 1.86, .1, mol), x, y, zf + .03), at(caja(.68, 1.6, .1, VID), x, y - .05, zf + .06), at(caja(1.14, .16, .22, mol), x, y + 1.0, zf + .08), at(caja(1.16, .1, .5, mol), x, H1 + .36, zf + .25));
        for (const h of [.42, .95]) g.add(P.barra([x - .55, H1 + .36 + h, zf + .48], [x + .55, H1 + .36 + h, zf + .48], .025, HIER));
        for (let k = 0; k < 6; k++) g.add(at(caja(.03, .55, .03, HIER), x - .5 + k * .2, H1 + .68, zf + .48));
        g.add(at(B3(.16, .12, .14, i % 2 ? '#e83e8c' : '#ff8a12'), x - .38, H1 + .5, zf + .36), at(B3(.14, .11, .13, '#ff9a1f'), x + .38, H1 + .5, zf + .36));
      }
      if (o.bug) for (let k = 0; k < 8; k++) g.add(at(B3(.44 - k * .025, .36, .3, k % 3 ? '#e64980' : '#d6336c'), (w / 2 - .3) * o.bug + rr(-.18, .18), .5 + k * (H - .4) / 8, zf + .22));
      return g;
    };
    // cúpula de azulejos: gajos de colores en tres hileras (amarillo, azul y blanco, como las de las iglesias del Bajío)
    const cupula = (r, n) => { const g = new T.Group(); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) g.add(M(new T.SphereGeometry(r, 2, 3, i / n * TAU, TAU / n, j * PI / 6, PI / 6), (i + j) % 2 ? AZU : j === 1 ? BLA : AMA)); g.add(at(cil(r + .06, r + .06, .14, BLA, 16), 0, .05, 0)); return g; };

    /* ---------- el templo barroco: nave con contrafuertes, fachada labrada, torre de dos cuerpos y cúpula de azulejos ---------- */
    {
      const TX = -5.4, TZ = 20.0, L = 7.0, W = 4.6, TY = alto(-2.0, TZ) - .05, g = new T.Group(), hw = (W + .6) / 2, f = L / 2 + .45;
      g.add(at(caja(W + .5, 1.8, L + .5, CAN3), 0, -.7, 0), at(K.box(W, 5.4, L, CAN, { r: .02 }), 0, 2.7, 0), at(caja(W + .3, .24, L + .3, CANL), 0, 5.45, 0));
      for (let k = 0; k < 5; k++) {
        const z = -L / 2 + .6 + k * (L - 1.2) / 4;
        for (const s of [1, -1]) { g.add(at(caja(.5, 4.6, .7, CAN2), s * (W / 2 + .22), 2.3, z), at(caja(.62, .2, .82, CANL), s * (W / 2 + .22), 4.7, z)); if (k < 4) g.add(at(rot(ext(vano(.6, 1.6), .1, OSC2), 0, PI / 2, 0), s * (W / 2 + .01), 2.9, z + (L - 1.2) / 8)); }
      }
      for (let z = -L / 2 + .3; z <= L / 2 - .2; z += 1.1) for (const s of [1, -1]) g.add(at(K.cone(.13, .42, CANL), s * (W / 2 + .05), 5.78, z));
      // fachada con remate de curvas
      const fa = new T.Shape(); fa.moveTo(-hw, 0); fa.lineTo(hw, 0); fa.lineTo(hw, 5.9); fa.bezierCurveTo(hw, 6.5, hw * .5, 6.1, hw * .42, 6.8); fa.bezierCurveTo(hw * .34, 7.5, .55, 7.5, 0, 8.1); fa.bezierCurveTo(-.55, 7.5, -hw * .34, 7.5, -hw * .42, 6.8); fa.bezierCurveTo(-hw * .5, 6.1, -hw, 6.5, -hw, 5.9); fa.closePath();
      g.add(at(ext(fa, .5, CAN2), 0, 0, L / 2 + .2));
      g.add(at(ext(vano(1.35, 2.6), .1, OSC2), 0, 0, f), at(K.box(.6, 1.9, .1, '#7a4a2a', { r: .06 }), -.31, .95, f + .04), at(K.box(.6, 1.9, .1, '#7a4a2a', { r: .06 }), .31, .95, f + .04));
      g.add(at(ext(dovela(1.35, .24), .2, CANL), 0, 1.925, f + .03));
      for (const s of [1, -1]) {
        g.add(at(caja(.24, 1.93, .2, CANL), s * .795, .96, f + .03), at(caja(.46, .36, .46, CAN3), s * 1.3, .18, f + .1), at(K.cyl(.12, .14, 2.8, CANL), s * 1.3, 1.75, f + .1), at(caja(.46, .2, .46, CANL), s * 1.3, 3.15, f + .1));
        for (let k = 0; k < 7; k++) g.add(at(b(.16, k % 2 ? CANL : CAN), s * 1.3 + Math.sin(k * 1.6) * .05, .55 + k * .38, f + .1));
        g.add(at(ext(vano(.5, 1.0), .1, OSC2), s * 1.3, 3.65, f), at(b(.2, CANL), s * 1.3, 4.75, f + .05), at(K.cone(.15, .55, CANL), s * (hw - .1), 6.2, f - .2), at(b(.11, CANL), s * (hw - .1), 6.55, f - .2), at(b(.2, CANL), s * hw * .42, 6.85, f - .15));
      }
      g.add(at(caja(3.3, .3, .36, CANL), 0, 3.32, f + .1), at(caja(W + .8, .22, .4, CANL), 0, 5.5, f - .05));
      g.add(at(K.torus(.48, .1, CANL), 0, 4.4, f + .02), at(rot(cil(.44, .44, .06, OSC2, 12), PI / 2, 0, 0), 0, 4.4, f - .02));
      g.add(at(ext(vano(.42, .8), .1, OSC2), 0, 6.45, f - .2), at(caja(.1, .7, .1, CANL), 0, 8.45, f - .2), at(caja(.42, .1, .1, CANL), 0, 8.58, f - .2));
      // la torre, al lado de la fachada que ve a la playa
      const tw = new T.Group(), TW = 2.1, c1 = 1.75, c2 = 1.3;
      tw.add(at(caja(TW + .3, 1.8, TW + .3, CAN3), 0, -.7, 0), at(K.box(TW, 6.6, TW, CAN, { r: .02 }), 0, 3.3, 0), at(caja(TW + .3, .26, TW + .3, CANL), 0, 6.7, 0));
      tw.add(at(K.box(c1, 2.3, c1, CAN2, { r: .02 }), 0, 7.98, 0), at(caja(c1 + .3, .22, c1 + .3, CANL), 0, 9.2, 0), at(K.cyl(.12, .36, .55, ORO), 0, 7.75, 0));
      tw.add(at(K.box(c2, 1.7, c2, CAN, { r: .02 }), 0, 10.16, 0), at(caja(c2 + .26, .2, c2 + .26, CANL), 0, 11.06, 0));
      for (let k = 0; k < 4; k++) {
        const a = k * PI / 2, sx = Math.sin(a), sz = Math.cos(a);
        tw.add(at(rot(ext(vano(.74, 1.55), .08, OSC2), 0, a, 0), sx * (c1 / 2 + .01), 7.1, sz * (c1 / 2 + .01)), at(rot(ext(vano(.5, 1.05), .08, OSC2), 0, a, 0), sx * (c2 / 2 + .01), 9.6, sz * (c2 / 2 + .01)));
        const ex = (k & 1 ? 1 : -1), ez = (k & 2 ? 1 : -1);
        tw.add(at(caja(.22, 2.3, .22, CANL), ex * c1 / 2, 7.98, ez * c1 / 2), at(K.cone(.13, .5, CANL), ex * (c1 / 2 + .08), 9.55, ez * (c1 / 2 + .08)), at(K.cone(.15, .55, CANL), ex * (TW / 2 + .05), 7.1, ez * (TW / 2 + .05)));
      }
      tw.add(at(cupula(.72, 12), 0, 11.16, 0), at(cil(.14, .14, .45, CANL, 8), 0, 12.05, 0), at(b(.14, CANL), 0, 12.36, 0), at(caja(.07, .55, .07, CANL), 0, 12.7, 0), at(caja(.32, .07, .07, CANL), 0, 12.8, 0));
      tw.position.set(-(W / 2 + 1.05), 0, L / 2 - .9); g.add(tw);
      // la cúpula sobre el crucero
      const dz = -L / 2 + 2.2;
      g.add(at(cil(1.55, 1.55, 1.3, CAN2, 8), 0, 6.2, dz), at(cil(1.72, 1.72, .2, CANL, 8), 0, 6.92, dz), at(cil(1.64, 1.64, .2, CANL, 8), 0, 5.62, dz));
      for (let k = 0; k < 8; k++) { const a = k * PI / 4 + PI / 8; g.add(at(rot(ext(vano(.4, .78), .06, OSC2), 0, a, 0), Math.sin(a) * 1.44, 5.82, dz + Math.cos(a) * 1.44)); }
      g.add(at(cupula(1.52, 16), 0, 7.02, dz), at(cil(.3, .3, .6, CANL, 8), 0, 8.75, dz), at(K.dome(.33, PI / 2, AMA), 0, 9.05, dz), at(caja(.08, .6, .08, CANL), 0, 9.6, dz), at(caja(.34, .08, .08, CANL), 0, 9.7, dz));
      // el atrio con su escalinata
      g.add(at(caja(W + .9, .2, 1.5, CANL), 0, .1, L / 2 + 1.15), at(caja(W - .2, .2, .9, CANL), 0, .3, L / 2 + .9));
      pon(g, TX, TZ, 0, { ry: PI / 2, y: TY }); ctx.ocupa(TX, TZ - 1.6, 3.0); ctx.ocupa(TX, TZ + 1.6, 3.0); ctx.ocupa(TX + L / 2 - .9, TZ + W / 2 + 1.05, 1.5);
      maceta(.3, 23.0, 1.1, TY);
    }

    /* ---------- las casonas del poniente y la del otro lado de los arcos ---------- */
    {
      const cs = { x: -3.3, z: 26.7, ry: PI / 2 }, g = casona({ w: 3.8, d: 3.2, c: '#f2a65a', portal: 1, n: 3, uno: 1, bug: 1 });
      pon(g, cs.x, cs.z, 0, { ry: cs.ry, y: alto(cs.x + 1.6, cs.z) - .05 }); ctx.ocupa(cs.x, cs.z, 2.4);
      const cg = gira(cs.x, cs.z, cs.ry); for (const lx of [-1.3, 0, 1.3]) { const [x, z] = cg(lx, 2.15); maceta(x, z, .85); }
      // en la orilla del río, entre el lazo y el agua, solo cabe algo bajo: macetas y cempasúchil
      for (const [x, z] of [[26.9, 21.0], [27.4, 22.6], [27.2, 24.2]]) if (!ctx.choca(x, z, .4)) { maceta(x, z, 1.1); for (let k = 0; k < 8; k++) { const fx = x + rr(-.9, .9), fz = z + rr(-.7, .7); flor(fx, fz, alto(fx, fz) + .08, rr(.9, 1.2)); } }
    }

    /* ---------- Gorditas de la Cruz: el puesto de gorditas al pie de la torre del templo, frente a la casona y mirando al camino ----------
       En la regla del puesto, x va a lo largo del mostrador (+x hacia el templo, al norte) y z hacia el camino (al este).
       La señora palmea la masa detrás del mostrador y de vez en cuando pone una gordita en el comal; dos clientes comen. */
    {
      const GX = .1, GZ = 26.75, RY = PI / 2, gp = gira(GX, GZ, RY), gy = alto(GX, GZ);
      const ya = (lx, lz) => { const [x, z] = gp(lx, lz); return alto(x, z); };
      const PU = new T.Group();   // todo lo quieto del puesto se funde aquí primero: así queda en pocas mallas grandes y no en muchas chiquitas
      const pone = (o, lx, lz, y, ry = 0) => { const [x, z] = gp(lx, lz); o.position.set(x, y, z); o.rotation.y = RY + ry; PU.add(o); return o; };
      const MASA = '#f3d79c', DORA = '#dcaa62', TOST = '#c9883f', ROSA = '#e83e8c', AMAR = '#ffd23e', TURQ = '#19b8a6', AZUL = '#2f6fd6', LOZA = '#fffaf0', ACERO = '#dfe3e8', BRASA = '#ff7a2e';
      const H = .92, LW = 2.3, LD = .7, TOP = H + .06;
      // gordita: masa gruesa, dorada por encima y con unas manchitas tostadas del comal
      const gordita = (s = 1) => { const q = G(at(cil(.088 * s, .092 * s, .05 * s, DORA, 12), 0, 0, 0), at(B3(.084 * s, .02 * s, .084 * s, MASA), 0, .025 * s, 0)); for (const [dx, dz, r] of [[.028, .018, .034], [-.03, -.022, .028]]) q.add(at(rot(B3(r * s, .005 * s, r * .7 * s, TOST), 0, dx * 20, 0), dx * s, .043 * s, dz * s)); return q; };

      /* el mostrador: de madera pintada de rosa, con una franja de azulejo azul y blanco al frente y cubierta de acero */
      const mo = new T.Group();
      mo.add(at(K.box(LW, H + .3, LD, ROSA, { r: .05 }), 0, (H - .3) / 2, 0), at(caja(LW + .08, .06, LD + .1, ACERO), 0, H + .03, .02), at(caja(LW + .02, .05, .04, AMAR), 0, H - .03, LD / 2 + .02));
      for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) mo.add(at(caja(.17, .17, .02, (i + j) % 2 ? AZUL : LOZA), -LW / 2 + .12 + i * .19, .5 + j * .19, LD / 2 + .01));
      mo.add(at(caja(LW - .1, .04, .03, AMAR), 0, .36, LD / 2 + .015), at(caja(LW - .1, .04, .03, AMAR), 0, .82, LD / 2 + .015));
      // el comal sobre su anafre, con las brasas asomando, y las gorditas cociéndose
      const CXl = .66;
      mo.add(at(cil(.47, .43, .11, '#3a3a40', 16), CXl, TOP + .055, -.02), at(cil(.45, .45, .04, BRASA, 16, GLO), CXl, TOP + .13, -.02), at(cil(.46, .46, .035, '#26262b', 22), CXl, TOP + .165, -.02));
      [[0, 0], [.25, .06], [-.22, .1], [.05, .25], [.12, -.24], [-.15, -.2]].forEach(([dx, dz]) => mo.add(at(gordita(), CXl + dx, TOP + .205, -.02 + dz)));
      // las cazuelitas de barro con los guisos: chicharrón en salsa, rajas con crema, papa con chorizo y frijoles
      const guisos = [['#8e3b1f', '#5e2412'], [CREMA, '#3f8f3a'], ['#d9682e', '#f2c45a'], ['#4a2c1e', '#6b4330']];
      [[-.3, -.14], [-.72, -.14], [-.3, .17], [-.72, .17]].forEach(([x, z], i) => {
        const [c1, c2] = guisos[i]; mo.add(at(cil(.17, .12, .13, BARRO, 14), x, TOP + .065, z), at(rot(K.torus(.165, .02, '#b4552a'), PI / 2, 0, 0), x, TOP + .13, z), at(cil(.155, .155, .02, c1, 14), x, TOP + .12, z));
        for (let k = 0; k < 5; k++) { const a = k * 1.3 + i, r = .03 + (k % 3) * .035; mo.add(at(i === 1 ? rot(caja(.08, .015, .02, c2), 0, a, 0) : B3(.022, .012, .022, c2), x + Math.cos(a) * r, TOP + .135, z + Math.sin(a) * r)); }
      });
      mo.add(at(rot(caja(.03, .02, .3, '#c9965a'), .5, .4, 0), -.3, TOP + .2, -.2));   // la cuchara de palo en el chicharrón
      // salsas en molcajete (roja y verde), un tortillero con su servilleta bordada y la pila de platos
      for (const [x, c] of [[-.05, '#c0392b'], [.11, '#4f9c3a']]) { mo.add(at(cil(.075, .058, .07, '#55555c', 10), x, TOP + .05, .24), at(cil(.066, .066, .015, c, 10), x, TOP + .085, .24)); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; mo.add(at(cil(.016, .011, .04, '#55555c', 5), x + Math.cos(a) * .045, TOP + .01, .24 + Math.sin(a) * .045)); } }
      mo.add(at(cil(.13, .1, .1, '#c9965a', 12), -1.0, TOP + .05, -.15), at(B3(.13, .05, .13, LOZA), -1.0, TOP + .11, -.15), at(rot(caja(.2, .012, .03, ROSA), 0, .5, 0), -1.0, TOP + .15, -.15), at(rot(caja(.2, .012, .03, TURQ), 0, -.4, 0), -1.0, TOP + .155, -.15));
      for (let k = 0; k < 5; k++) mo.add(at(cil(.12, .1, .018, k % 2 ? LOZA : '#f3f0e8', 14), -1.01, TOP + .012 + k * .02, .17));
      mo.add(at(cil(.125, .125, .006, AZUL, 14), -1.01, TOP + .1, .17));
      pone(mo, 0, 0, gy - .02);

      /* el toldo: lona de rayas de colores sobre cuatro palos, con su olán de picos al frente */
      const to = new T.Group(), RAYAS = [ROSA, AMAR, TURQ, BRASA, '#39b97a', '#a66bf0'], TW = 2.7, TD = 1.75, nR = RAYAS.length, wR = TW / nR, inc = Math.atan2(.22, TD);
      for (const [x, z, h] of [[-1.27, .52, 2.1], [1.27, .52, 2.1], [-1.27, -1.0, 2.29], [1.27, -1.0, 2.29]]) to.add(at(cil(.035, .04, h + .3, '#d9dde3', 6), x, (h - .3) / 2, z));
      const lona = new T.Group(); lona.position.set(0, 2.2, -.25); lona.rotation.x = inc;
      const olan = (w, c) => { const s = new T.Shape(), r = w / 6; s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -.04); for (let k = 0; k < 3; k++) s.absarc(w / 2 - r * (2 * k + 1), -.04, r, 0, PI, true); s.closePath(); return ext(s, .02, c); };
      RAYAS.forEach((c, i) => { const x = -TW / 2 + wR * (i + .5); lona.add(at(caja(wR + .005, .035, TD, c), x, 0, 0), at(olan(wR, RAYAS[(i + 3) % nR]), x, -.01, TD / 2)); });
      lona.add(at(caja(TW + .04, .05, .05, '#d9dde3'), 0, -.03, TD / 2 - .02), at(caja(TW + .04, .05, .05, '#d9dde3'), 0, -.03, -TD / 2 + .02));
      to.add(lona);
      // el letrero va arriba del frente del toldo, en su marco amarillo
      to.add(at(K.box(1.98, .41, .06, AMAR, { r: .2 }), 0, 2.27, .5), at(cil(.025, .025, .3, '#d9dde3', 5), -.7, 2.08, .48), at(cil(.025, .025, .3, '#d9dde3', 5), .7, 2.08, .48));   // el letrero no pasa de 2.5 de alto
      pone(to, 0, 0, gy - .02);

      /* la mesita de las aguas frescas, del lado del templo: un vitrolero de horchata y otro de jamaica */
      const me = new T.Group();
      me.add(at(K.box(.62, .06, .5, '#b77a45', { r: .2 }), 0, .7, 0)); for (const [x, z] of [[-.25, -.19], [.25, -.19], [-.25, .19], [.25, .19]]) me.add(at(cil(.025, .025, .9, '#8a5a32', 5), x, .3, z));
      for (const [x, c] of [[-.15, '#f5efe0'], [.15, '#b3123c']]) me.add(at(cil(.12, .11, .34, c, 12), x, .9, 0), at(cil(.125, .125, .03, LOZA, 12), x, 1.07, 0), at(cil(.06, .06, .05, '#d9dde3', 10), x, 1.11, 0), at(b(.03, '#d9dde3'), x, 1.15, 0));
      me.add(at(cil(.04, .035, .09, '#3fa9f5', 8), 0, .78, .14), at(cil(.04, .035, .09, '#ff8fb1', 8), .08, .78, .18));
      pone(me, 1.62, -.12, ya(1.62, -.12) - .02);

      /* los bancos de plástico: rojo, azul y amarillo; dos más apilados del lado sur */
      const banco = c => { const q = G(at(cil(.2, .19, .05, c, 14), 0, .375, 0), at(rot(K.torus(.15, .016, c), PI / 2, 0, 0), 0, .14, 0)); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4, l = cil(.026, .032, .4, c, 6); l.position.set(Math.cos(a) * .14, .19, Math.sin(a) * .14); l.rotation.set(-Math.sin(a) * .14, 0, Math.cos(a) * .14); q.add(l); } return q; };
      const BANCOS = [[1.0, .98, '#3f8fe0'], [.35, .92, '#e8443a'], [-.3, .98, AMAR]];
      for (const [x, z, c] of BANCOS) pone(banco(c), x, z, ya(x, z) - .02, rr(0, 1));
      pone(banco('#39b97a'), -1.55, .3, ya(-1.55, .3) - .02); pone(banco('#3f8fe0'), -1.55, .3, ya(-1.55, .3) + .06);

      /* la señora de las gorditas: blusa naranja, mandil blanco con olán rosa y dos trenzas con listón */
      const brazosQ = [];   // las partes que se mueven: [objeto, función de cada cuadro]
      {
        const s = .94, lx = .08, lz = -.62, y0 = ya(lx, lz) - .02, PIEL = '#c98d62', ROPA = BRASA;
        const p = ctx.peaton({ piel: PIEL, pelo: '#2b2118', ropa: ROPA, pant: '#3b5b8c', largo: false, s });
        for (const a of p.brazos) p.remove(a);
        const ex = new T.Group(); ex.add(at(K.box(.5, .56, .05, LOZA, { r: .2 }), 0, .92, .21), at(caja(.5, .06, .055, ROSA), 0, .66, .215), at(caja(.5, .03, .03, ROSA), 0, 1.22, .22));
        for (const sx of [1, -1]) ex.add(at(rot(K.cap(.065, .36, '#2b2118'), .15, 0, sx * .1), sx * .13, 1.32, -.27), at(b(.06, ROSA), sx * .15, 1.08, -.3));
        ex.add(at(b(.075, '#e83e8c'), .26, 1.86, -.02));   // una flor en el pelo
        p.add(ex); pone(p, lx, lz, y0);
        // los dos brazos en una sola pieza que gira en los hombros: palmean la masa y la llevan al comal
        const br = new T.Group(), S0 = [.39, 0, 0], hand = sx => [sx * .055, -.2, .4];
        for (const sx of [1, -1]) { const a = [sx * S0[0], 0, 0], h = hand(sx), m = [(a[0] + h[0]) / 2, (a[1] + h[1]) / 2 - .03, (a[2] + h[2]) / 2]; br.add(P.barra(a, m, .085, ROPA), P.barra(m, h, .07, PIEL), at(b(.08, PIEL), ...h)); }
        br.add(at(cil(.1, .1, .03, MASA, 12), 0, -.2, .41));
        const arms = uno(br); arms.castShadow = false;
        const piv = new T.Group(); piv.add(arms); piv.scale.setScalar(s);
        const [wx, wz] = gp(lx, lz); piv.position.set(wx, y0 + 1.26 * s, wz); piv.rotation.order = 'YXZ'; vivo.add(piv);
        // cada 6.5 s: palmea, voltea al comal (a su izquierda), deja la gordita y regresa
        brazosQ.push(t => {
          const c = t % 6.5, va = ss(4.4, 5.0, c) * ss(6.3, 5.7, c), pal = 1 - va;
          piv.rotation.set(.38 * va + .05 * Math.sin(t * 15) * pal, RY + .78 * va, .13 * Math.sin(t * 15) * pal);
          arms.position.y = .018 * Math.abs(Math.sin(t * 15)) * pal;
        });
      }
      // la gordita del comal que se infla y se voltea sola
      {
        const gg = uno(gordita(1.05)); gg.castShadow = false; const [x, z] = gp(CXl + .02, -.02 + .02), y = gy - .02 + TOP + .2;
        const q = new T.Group(); q.add(gg); q.position.set(x, y, z); vivo.add(q);
        brazosQ.push(t => { const c = (t + 1.2) % 3.4, u = ss(0, .5, c); q.position.y = y + .16 * Math.sin(Math.min(1, c / .5) * PI); q.rotation.x = PI * u + PI * Math.floor((t + 1.2) / 3.4); });
      }

      /* los clientes: una señora sentada en el banco rojo y un señor de pie, cada quien con su gordita */
      const come = (lx, lz, y0, s, op, sentado, fase) => {
        const p = ctx.peaton(Object.assign({ s, largo: false }, op)), [A0, A1] = p.brazos, piel = op.piel;
        if (sentado) for (const L of p.piernas) L.rotation.x = -1.12;
        // brazo izquierdo: sostiene su plato con otra gordita
        A0.rotation.set(-1.0, 0, -.12); A0.add(at(rot(G(at(cil(.15, .12, .02, LOZA, 14), 0, 0, 0), at(gordita(.9), 0, .03, 0)), 1.0, 0, 0), 0, -.5, .04));
        p.remove(A1); pone(p, lx, lz, y0, PI);
        // brazo derecho: lleva la gordita a la boca, da unas mordidas y la baja
        const arm = new T.Group(); arm.add(at(cil(.085, .078, .3, op.ropa, 6), 0, -.15, 0), at(cil(.075, .07, .17, piel, 6), 0, -.38, 0), at(b(.09, piel), 0, -.48, 0), at(rot(gordita(.95), PI / 2, 0, 0), 0, -.55, .06));
        const m = uno(arm); m.castShadow = false; const piv = new T.Group(); piv.add(m); piv.scale.setScalar(s);
        const [sx, sz] = gp(lx + .39 * s, lz), yy = y0 + 1.26 * s; piv.position.set(sx, yy, sz); piv.rotation.order = 'YXZ'; vivo.add(piv);
        brazosQ.push(t => {
          const c = (t + fase) % 5.2, sube = ss(0, .6, c) * ss(2.6, 2.0, c), bocado = c > .6 && c < 2.0 ? .12 * Math.abs(Math.sin((c - .6) * 7)) : 0;
          piv.rotation.set(-.55 - 1.95 * sube + bocado, RY + PI, .5 * sube);
        });
        return p;
      };
      come(.35, .92, ya(.35, .92) + .4 + .03 - .66 * .95, .95, { ropa: '#39b97a', pant: '#3b5b8c', pelo: '#4a2f1d', piel: '#e3ad80' }, true, 0);
      come(-1.02, .98, ya(-1.02, .98) - .02, 1, { ropa: '#2f7fd6', pant: '#e9dcc0', pelo: '#15151a', piel: '#9a6544', gorro: '#d9463e' }, false, 2.3);

      /* el vapor que sale del comal y de las cazuelas: bolitas blancas que suben y se desvanecen (una sola malla) */
      {
        const NV = 9, src = [], o3 = new T.Object3D();
        for (let i = 0; i < NV; i++) { const [lx, lz] = i < 5 ? [CXl + Math.cos(i * 1.3) * .2, -.02 + Math.sin(i * 1.3) * .2] : [[-.3, -.14], [-.72, -.14], [-.3, .17], [-.72, .17]][i - 5]; const [x, z] = gp(lx, lz); src.push([x, gy - .02 + TOP + (i < 5 ? .22 : .16), z, i * .41]); }
        const vap = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .2, depthWrite: false }), NV);
        vap.castShadow = vap.receiveShadow = false; vap.frustumCulled = false; vivo.add(vap);
        brazosQ.push(t => { for (let i = 0; i < NV; i++) { const [x, y, z, f] = src[i], u = ((t * .42 + f) % 1), s = (.025 + .06 * u) * Math.sin(u * PI); o3.position.set(x + Math.sin(t * 1.3 + i) * .06 * u, y + u * .5, z);   /* sube poco, para no pasar por la cara de la cocinera */ o3.scale.setScalar(s + .001); o3.updateMatrix(); vap.setMatrixAt(i, o3.matrix); } vap.instanceMatrix.needsUpdate = true; });
      }
      anim(t => { for (const f of brazosQ) f(t); });

      /* los letreros: el nombre del puesto, la pizarra del menú y el de las aguas, en una sola textura y una sola malla */
      {
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d'), F = s => `600 ${s}px Fredoka, "Arial Rounded MT Bold", sans-serif`;
        const caber = (txt, w, s) => { x.font = F(s); while (x.measureText(txt).width > w && s > 10) { s -= 2; x.font = F(s); } return s; };
        // nombre: rosa con orilla de picos amarillos y letras blancas
        x.fillStyle = AMAR; x.fillRect(0, 0, 512, 128); x.fillStyle = ROSA; x.beginPath(); x.roundRect(10, 10, 492, 108, 18); x.fill();
        x.fillStyle = AMAR; for (let i = 0; i < 25; i++) { x.beginPath(); x.arc(14 + i * 20.2, 10, 6, 0, TAU); x.fill(); x.beginPath(); x.arc(14 + i * 20.2, 118, 6, 0, TAU); x.fill(); }
        x.textAlign = 'center'; x.textBaseline = 'middle'; caber('Gorditas de la Cruz', 440, 64);
        x.fillStyle = 'rgba(90,20,50,.45)'; x.fillText('Gorditas de la Cruz', 259, 69); x.fillStyle = '#ffffff'; x.fillText('Gorditas de la Cruz', 256, 65);
        // pizarra del menú (verde oscuro con letras de gis)
        x.fillStyle = '#8a5a32'; x.fillRect(0, 128, 192, 128); x.fillStyle = '#2f4a3a'; x.fillRect(8, 136, 176, 112);
        x.fillStyle = '#fff6df'; caber('Hoy hay', 150, 24); x.fillText('Hoy hay', 96, 152);
        x.font = F(18); ['chicharrón', 'rajas', 'papa', 'frijol'].forEach((t, i) => { x.fillStyle = ['#ffb0c8', '#b8f0a0', '#ffd98a', '#fff6df'][i]; x.fillText('· ' + t + ' ·', 96, 178 + i * 19); });
        // aguas frescas (turquesa)
        x.fillStyle = '#ffffff'; x.fillRect(192, 128, 320, 128); x.fillStyle = TURQ; x.beginPath(); x.roundRect(200, 136, 304, 112, 16); x.fill();
        x.fillStyle = '#ffffff'; caber('Aguas frescas', 270, 44); x.fillText('Aguas frescas', 352, 193);
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
        // cada letrero es un rectángulo con su pedazo de la textura; los tres van juntos en una malla
        const pos = [], nor = [], uv = [], idx = [], v = new T.Vector3(), nm = new T.Matrix3();
        const plano = (w, h, u0, v0, u1, v1, mtx) => { const g = new T.PlaneGeometry(w, h), a = g.attributes.uv, o = pos.length / 3; for (let i = 0; i < a.count; i++) a.setXY(i, u0 + (u1 - u0) * a.getX(i), v0 + (v1 - v0) * a.getY(i)); g.applyMatrix4(mtx); for (let i = 0; i < g.attributes.position.count; i++) { pos.push(...v.fromBufferAttribute(g.attributes.position, i).toArray()); nor.push(...v.fromBufferAttribute(g.attributes.normal, i).toArray()); uv.push(a.getX(i), a.getY(i)); } for (let i = 0; i < g.index.count; i++) idx.push(o + g.index.getX(i)); };
        const mundoDe = (lx, ly, lz, ry = 0, rx = 0) => { const [x2, z2] = gp(lx, lz); return new T.Matrix4().compose(new T.Vector3(x2, ly, z2), new T.Quaternion().setFromEuler(new T.Euler(rx, RY + ry, 0, 'YXZ')), new T.Vector3(1, 1, 1)); };
        plano(1.71, .38, 0, .5, 1, 1, mundoDe(0, gy - .02 + 2.27, .535));
        // la pizarra de pie, del lado sur, mirando a quien llega por el camino
        const pz = [-1.72, .78], py = ya(...pz) - .02, giro = -.75;
        { const g2 = new T.Group(); g2.add(at(rot(K.box(.66, .56, .04, '#8a5a32', { r: .2 }), -.16, 0, 0), 0, .62, 0), at(rot(cil(.022, .022, .95, '#8a5a32', 5), -.16, 0, 0), -.3, .45, .03), at(rot(cil(.022, .022, .95, '#8a5a32', 5), -.16, 0, 0), .3, .45, .03), at(rot(cil(.022, .022, .9, '#8a5a32', 5), .35, 0, 0), 0, .43, -.18)); pone(g2, pz[0], pz[1], py, giro); }
        plano(.6, .4, 0, 0, .375, .5, mundoDe(pz[0], py + .62, pz[1], giro, -.16).multiply(new T.Matrix4().makeTranslation(0, 0, .025)));
        // el de las aguas, colgado al frente de la mesita
        plano(.6, .24, .375, 0, 1, .5, mundoDe(1.62, ya(1.62, -.12) - .02 + .56, -.12 + .275));
        const gl = new T.BufferGeometry(); gl.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gl.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); gl.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); gl.setIndex(idx);
        const ml = new T.Mesh(gl, new T.MeshStandardMaterial({ map: tx, roughness: .6 })); ml.receiveShadow = true; ml.castShadow = false; est.add(ml);
        // el cartoncito de las aguas, que cuelga de la mesita
        { const g3 = new T.Group(); g3.add(at(caja(.64, .28, .02, '#ffffff'), 0, .56, .25)); pone(g3, 1.62, -.12, ya(1.62, -.12) - .02); }
      }
      est.add(funde(PU));
      ctx.ocupa(GX - .15, GZ - .65, 1.15); ctx.ocupa(GX - .15, GZ + .65, 1.15); ctx.ocupa(GX - .12, GZ - 1.62, .5); ctx.ocupa(GX + .78, GZ + 1.72, .45);
      ctx.lugar('gorditas', { x: GX + .4, z: GZ + .2, d: 8, az: 1.42, el: .3, dy: .15, n: 'Gorditas de la Cruz', zona: 'La Pradera' });
    }

    /* ---------- el mercado de artesanías, bajo un arco del acueducto, junto a la casilla de la tienda ---------- */
    {
      const [mx, mz] = enArco(5.5 * PASO, .05), my = alto(mx, mz), g = new T.Group(), MAD3 = '#b77a45';
      g.add(at(K.box(2.2, .9, .9, MAD3, { r: .1 }), 0, .45, .15), at(caja(2.36, .1, 1.04, MAD2), 0, .95, .15), at(caja(2.0, .08, .7, '#e83e8c'), 0, 1.01, .15));
      for (const s of [1, -1]) g.add(at(cil(.05, .05, 2.4, BL, 6), s * 1.08, 1.2, .62), at(cil(.05, .05, 2.4, BL, 6), s * 1.08, 1.2, -.32));
      for (let i = 0; i < 6; i++) { const t = caja(.38, .07, 1.5, PAPEL[i * 3 % 8]); t.rotation.x = .25; g.add(at(t, -.95 + i * .38, 2.44, .2)); }
      g.add(at(K.box(1.9, .62, .06, MAD2, { r: .2 }), 0, 2.98, .72), at(P.rotulo('Artesanías', 1.72, .5, '#ffd23e', '#7a2e1a'), 0, 2.98, .76));
      // muñecas de trapo con listones, ollas de barro, un alebrije y sarapes colgados
      [[-.7, '#e83e8c'], [-.3, '#3b9cf2'], [.1, '#39b97a'], [.5, '#ff7a2e']].forEach(([x, c], i) => g.add(at(K.cone(.15, .42, c), x, 1.27, .32), at(b(.1, '#f2c9a0'), x, 1.55, .32), at(B3(.11, .06, .11, '#2b2118'), x, 1.62, .31), at(b(.04, PAPEL[(i * 2 + 1) % 8]), x + .08, 1.64, .34), at(b(.04, PAPEL[(i * 2 + 4) % 8]), x - .08, 1.64, .34), at(caja(.3, .05, .03, BL), x, 1.2, .46)));
      for (const [x, s] of [[.86, 1], [.95, .7]]) g.add(at(B(.17 * s, .15 * s, .17 * s, BARRO), x, 1.18 + (s < 1 ? .3 : 0), -.05), at(cil(.08 * s, .1 * s, .1 * s, BARRO, 8), x, 1.33 + (s < 1 ? .3 : 0), -.05));
      g.add(at(B3(.16, .1, .09, '#a66bf0'), -.8, 1.14, -.1), at(b(.08, '#ffd23e'), -.68, 1.2, -.1), at(B3(.04, .04, .1, '#19b8a6'), -.95, 1.2, -.1));
      for (let k = 0; k < 3; k++) for (let j = 0; j < 5; j++) g.add(at(caja(.5, .17, .03, PAPEL[(k * 3 + j * 2) % 8]), -.6 + k * .6, 2.2 - j * .17, -.3));
      pon(g, mx, mz, 1.3, { ry: thA, y: my });
    }

    /* ---------- la ofrenda grande, frente a un arco y junto a la casilla «La ofrenda» ---------- */
    const OF = { x: 1.4, z: 17.3, ry: .45 }, og = gira(OF.x, OF.z, OF.ry), oy = alto(OF.x, OF.z);
    {
      const g = new T.Group();
      [[2.8, 1.6, 0, '#a66bf0'], [2.2, 1.1, -.25, '#e83e8c'], [1.6, .65, -.48, '#ff7a2e']].forEach(([w, d, z, c], k) => {
        const y = .25 + k * .5; g.add(at(K.box(w, .5, d, BL, { r: .06 }), 0, y, z), at(caja(w + .04, .1, d + .04, c), 0, y + .2, z));
        for (let i = 0; i < Math.round(w / .32); i++) g.add(at(B3(.14, .1, .04, PAPEL[(i + k * 3) % 8]), -w / 2 + .16 + i * .32, y + .05, z + d / 2 + .02));
      });
      g.add(at(cil(.03, .03, .5, MAD2, 5), -1.42, 2.92, -.86), at(cil(.03, .03, .5, MAD2, 5), 1.42, 2.92, -.86), at(K.box(2.9, 2.7, .1, '#6a2c91', { r: .1 }), 0, 1.35, -.86), at(K.torus(1.32, .07, '#4f9c52', PI), 0, 1.5, -.72));
      // pan de muerto, fruta, calaveritas de azúcar y jarrones con flores
      for (const x of [-.85, .85]) g.add(at(B(.2, .11, .2, '#c98a3e'), x, .55, .3), at(rot(K.cap(.035, .26, '#b8772f'), 0, 0, PI / 2), x, .66, .3), at(rot(K.cap(.035, .26, '#b8772f'), PI / 2, 0, 0), x, .66, .3), at(b(.05, '#f3e3c0'), x, .7, .3));
      g.add(at(cil(.24, .18, .16, '#a86a3c', 10), 0, .58, .35)); for (let i = 0; i < 5; i++) g.add(at(b(.085, i % 2 ? '#ff8a1e' : '#ffb02e'), Math.cos(i * 1.3) * .1, .72 + (i > 2 ? .07 : 0), .35 + Math.sin(i * 1.3) * .1));
      g.add(at(rot(K.cap(.04, .22, '#ffd23e'), 0, 0, 1.2), .12, .78, .3));
      const cala = (s, c) => G(at(B(.13 * s, .12 * s, .125 * s, BL), 0, 0, 0), at(b(.042 * s, c), .05 * s, .02 * s, .1 * s), at(b(.042 * s, c), -.05 * s, .02 * s, .1 * s), at(b(.022 * s, OSC), 0, -.03 * s, .12 * s), at(caja(.08 * s, .02 * s, .02 * s, OSC), 0, -.07 * s, .105 * s), at(b(.03 * s, '#e83e8c'), 0, .085 * s, .1 * s), at(b(.022 * s, '#ffd23e'), .03 * s, .08 * s, .105 * s));
      [[-.42, 1.13, .1, '#2f7fd6'], [0, 1.13, .1, '#e83e8c'], [.42, 1.13, .1, '#39b97a'], [0, 1.66, -.42, '#ff7a2e']].forEach(([x, y, z, c], i) => g.add(at(cala(i === 3 ? 1.7 : 1, c), x, y, z)));
      for (const x of [-.85, .85]) g.add(at(cil(.09, .07, .3, BARRO, 8), x, 1.15, -.2));
      const big = cala(4.4, '#2f7fd6'); big.rotation.y = .5; g.add(at(big, -1.85, .5, .35));
      for (const s of [1, -1]) g.add(at(cil(.16, .2, .12, ORO, 8), s * 1.7, .06, .8));
      pon(g, OF.x, OF.z, 0, { ry: OF.ry, y: oy }); ctx.ocupa(OF.x, OF.z, 1.8); ctx.ocupa(...og(-1.85, .35), .7);
      for (const x of [-.85, .85]) { const [wx, wz] = og(x, -.2); manojo(wx, wz, oy + 1.36, 7, .12, 1.1); }
      for (let k = 0; k <= 26; k++) { const a = k / 26 * PI, [wx, wz] = og(Math.cos(a) * 1.32, -.66); flor(wx, wz, oy + 1.5 + Math.sin(a) * 1.32, 1.55, k % 6 ? null : '#e83e8c'); }
      const vl = (lx, ly, lz, h = .3, r = .055) => { const [x, z] = og(lx, lz); vela(x, oy + ly, z, h, r, 1); };
      for (const x of [-1.25, -.45, .45, 1.25]) vl(x, .5, .6);
      for (const x of [-.6, .6]) vl(x, 1.5, -.35, .36);
      for (const x of [-.45, .45]) vl(x, 1.0, .3, .26);
      for (const s of [1, -1]) vl(s * 1.7, .12, .8, .95, .1);
      for (let i = 0; i < 5; i++) vl(-1 + i * .5, 0, 1.25, .2, .05);
      for (let i = 0; i < 40; i++) { const [x, z] = og(rr(-1.6, 1.6), rr(1.0, 2.0)); flor(x, z, alto(x, z) + .06, rr(.7, 1)); }
      const [ax, az] = og(-1.42, -.86), [bx, bz] = og(1.42, -.86); tira([ax, oy + 3.15, az], [bx, oy + 3.15, bz], 5, .12, 1, 2);
    }

    /* ---------- las catrinas de juguete ---------- */
    const catrina = (cv, cs, cf) => {
      const g = new T.Group(), ol = mix(cv, '#ffffff', .35);
      g.add(at(cil(.17, .64, 1.35, cv, 14), 0, .68, 0), at(rot(K.torus(.6, .06, ol), PI / 2, 0, 0), 0, .1, 0), at(rot(K.torus(.45, .05, ol), PI / 2, 0, 0), 0, .55, 0));
      g.add(at(K.box(.44, .52, .3, cv, { r: .3 }), 0, 1.5, 0), at(cil(.21, .21, .08, ORO, 12), 0, 1.3, 0), at(rot(K.torus(.24, .08, cf), PI / 2, 0, 0), 0, 1.76, 0));
      g.add(at(cil(.06, .06, .18, BL, 8), 0, 1.86, 0), at(B(.24, .27, .24, BL), 0, 2.1, 0), at(B3(.07, .08, .04, '#2b2118'), .09, 2.12, .2), at(B3(.07, .08, .04, '#2b2118'), -.09, 2.12, .2));
      g.add(at(b(.035, cf), .1, 2.24, .2), at(b(.035, cf), -.1, 2.24, .2), at(B3(.025, .03, .02, '#2b2118'), 0, 2.03, .23), at(caja(.13, .025, .02, '#2b2118'), 0, 1.95, .21), at(b(.04, '#ff7a2e'), 0, 2.27, .21));
      g.add(at(rot(cil(.64, .64, .04, cs, 18), 0, 0, .1), 0, 2.36, 0), at(rot(cil(.21, .25, .24, cs, 12), 0, 0, .1), -.02, 2.5, 0), at(b(.1, '#ff7a2e'), .2, 2.44, .12), at(b(.09, '#e83e8c'), .05, 2.44, .22), at(b(.08, '#ffd23e'), .28, 2.45, -.05), at(rot(B3(.05, .36, .05, cf), 0, 0, -.5), .3, 2.72, 0));
      g.add(at(rot(cil(.055, .05, .55, cv, 6), 0, 0, .25), .3, 1.4, 0), at(b(.06, BL), .36, 1.15, 0), at(rot(cil(.055, .05, .5, cv, 6), -1.1, 0, -.3), -.27, 1.52, .16), at(b(.06, BL), -.24, 1.48, .36), at(rot(K.cone(.2, .05, cf), PI / 2, 0, 0), -.24, 1.6, .4));
      return g;
    };
    pon(catrina('#7b3fa0', '#2b2118', '#e83e8c'), .75, 19.75, .8, { ry: .85 });
    pon(catrina('#c92a4a', '#f6e3c6', '#a66bf0'), 20.6, 30.7, .8, { ry: -.3, y: alto(20.6, 30.7) });

    /* ---------- más Día de Muertos: la calaverita gigante, macetas, velas y cempasúchil ---------- */
    {
      const cs = 5.2, g = G(at(B(.13 * cs, .12 * cs, .125 * cs, BL), 0, 0, 0), at(b(.042 * cs, '#e83e8c'), .05 * cs, .02 * cs, .1 * cs), at(b(.042 * cs, '#e83e8c'), -.05 * cs, .02 * cs, .1 * cs), at(b(.022 * cs, OSC), 0, -.03 * cs, .12 * cs), at(caja(.08 * cs, .02 * cs, .02 * cs, OSC), 0, -.07 * cs, .105 * cs));
      for (let i = 0; i < 7; i++) { const a = -1.2 + i * .4; g.add(at(b(.035 * cs, PAPEL[i]), Math.sin(a) * .1 * cs, .08 * cs + Math.cos(a) * .02 * cs, .07 * cs + Math.cos(a) * .035 * cs)); }
      g.add(at(b(.03 * cs, '#ffd23e'), .075 * cs, .02 * cs, .118 * cs), at(b(.03 * cs, '#39b97a'), -.075 * cs, .02 * cs, .118 * cs));
      pon(G(at(cil(.75, .85, .3, CAN, 12), 0, .15, 0), at(g, 0, .3 + .12 * cs, 0)), 22.4, 29.4, 1.1, { ry: -.35 });
      for (const [x, z, s] of [[21.0, 28.4, .9], [23.6, 30.4, 1], [23.8, 28.6, .85], [21.4, 31.2, .9], [19.4, 32.0, .8], [24.4, 32.4, .9]]) maceta(x, z, s);
    }
    for (const z of [29.2, 29.9, 30.6]) for (const s of [1, -1]) vela(CX + s * .78, PY, z, .24, .055, 0);
    for (let i = 0; i < 8; i++) vela(8.34 + i * 1.1 + 1.01, PY + .76, 31.6 + .3, .2, .045, 0);
    for (let k = 0; k < 70; k++) { const a = rr(.9, 2.24), r = rr(8.75, 9.25), x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r; if (x > 7.6 && x < 18.8 && z < 32.9) continue; flor(x, z, PY + .12, rr(.95, 1.3)); }
    // papel picado bajo cada arco
    for (let i = 0; i < NB; i++) { const a = enArco(i * PASO + .56, .52), q = enArco((i + 1) * PASO - .56, .52), y = PY + (i === 5 ? 5.0 : 4.4); tira([a[0], y, a[1]], [q[0], y, q[1]], 5, .3, 1, i * 2); }

    /* ---------- las llamas de las velas (una sola malla) y el efecto de la ofrenda ---------- */
    const FX = { t: -1, n: null }, DUR = 2.6;
    {
      const gl = new T.OctahedronGeometry(.07, 0), pv = gl.attributes.position, cv = []; for (let i = 0; i < pv.count; i++) { const y = pv.getY(i), c = new T.Color(y > .01 ? '#fff3b0' : y < -.01 ? '#ff6a10' : '#ffb02e'); cv.push(c.r, c.g, c.b); } gl.setAttribute('color', new T.Float32BufferAttribute(cv, 3)); gl.scale(1, 2.1, 1); gl.translate(0, .1, 0);
      const il = new T.InstancedMesh(gl, new T.MeshBasicMaterial({ vertexColors: true }), VEL.length), ol = new T.Object3D(); il.frustumCulled = false; il.castShadow = false; il.userData.siempre = true; vivo.add(il);
      anim(t => {
        for (let i = 0; i < VEL.length; i++) {
          const v = VEL[i]; let k = 1;
          if (v[3] && FX.t >= 0) k = 1 + 1.0 * Math.max(0, Math.min(1, (FX.t - .08 - (i % 14) * .05) / .22)) * Math.max(0, Math.min(1, (DUR - FX.t) / .7));
          ol.position.set(v[0], v[1], v[2]); ol.rotation.set(0, 0, .08 * Math.sin(t * 7 + i)); ol.scale.set(v[4] * k, v[4] * k * (1 + .16 * Math.sin(t * 13 + i * 2.1) + .09 * Math.sin(t * 23 + i)), v[4] * k); ol.updateMatrix(); il.setMatrixAt(i, ol.matrix);
        }
        il.instanceMatrix.needsUpdate = true;
      });
    }
    {
      const NP = 42, NC = 12, gp = new T.IcosahedronGeometry(.1, 0); gp.scale(1, .32, .62);
      const gm = new T.CylinderGeometry(.2, .2, .05, 14); gm.rotateX(PI / 2);
      const pet = new T.InstancedMesh(gp, K.mat('#ffffff', {}), NP), mon = new T.InstancedMesh(gm, K.mat(ORO, { gloss: 1 }), NC), oe = new T.Object3D();
      for (let i = 0; i < NP; i++) pet.setColorAt(i, cl.set(NARS[i % NARS.length]));
      for (const m of [pet, mon]) { m.visible = false; m.frustumCulled = false; m.castShadow = false; m.userData.siempre = true; vivo.add(m); }
      const [ax, az] = og(0, -.7), AR = [ax, oy + 2.8, az];   // de lo alto del arco de flores salen los pétalos
      ctx.efecto('ofrenda', n => { FX.n = n; FX.t = 0; pet.visible = mon.visible = true; return DUR; });
      anim((t, dt) => {
        if (FX.t < 0) return; FX.t += Math.min(.1, dt || .016); const q = FX.t, n = FX.n, fin = Math.max(0, Math.min(1, (DUR - q) / .35));
        for (let i = 0; i < NP; i++) {
          const a = azar(i + 3), c2 = azar(i + 61), u = Math.max(0, Math.min(1, (q - a * .7) / 1.4)), e = u * u * (3 - 2 * u), ang = c2 * TAU + q * (2.6 + a * 1.5), r = (1.0 + c2 * 1.1) * (.35 + .65 * e);
          const tx = n.x + Math.cos(ang) * r, tz = n.z + Math.sin(ang) * r, ty = n.y + .5 + 2.4 * e * (.6 + .4 * a) + Math.sin(q * 5 + i) * .12;
          oe.position.set(AR[0] + (tx - AR[0]) * e, AR[1] + (ty - AR[1]) * e, AR[2] + (tz - AR[2]) * e);
          oe.rotation.set(q * (3 + a * 4), ang, q * (2 + c2 * 3)); oe.scale.setScalar((u > 0 ? 1.1 + a * .5 : 0) * fin + .001); oe.updateMatrix(); pet.setMatrixAt(i, oe.matrix);
        }
        for (let j = 0; j < NC; j++) {
          const v = q - .35 - j * .09, a = j * 2.4, d = .35 + azar(j + 7) * .5;
          if (v <= 0) { oe.position.set(n.x, n.y, n.z); oe.scale.setScalar(.001); }
          else { const k = Math.min(1, v * 2); oe.position.set(n.x + Math.cos(a) * d * k, n.y + .5 + v * 2.3 - .2 * v * v, n.z + Math.sin(a) * d * k); oe.rotation.set(0, v * 9 + a, 0); oe.scale.setScalar(Math.min(1, v * 5) * fin + .001); }
          oe.updateMatrix(); mon.setMatrixAt(j, oe.matrix);
        }
        pet.instanceMatrix.needsUpdate = mon.instanceMatrix.needsUpdate = true;
        if (q >= DUR) { FX.t = -1; pet.visible = mon.visible = false; }
      });
    }

    /* ---------- vida: paseantes, el trío del quiosco, el vendedor de globos, las palomas y un perrito ---------- */
    {
      const anillo = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; anillo.push([CX + Math.cos(a) * 3.8, CZ + Math.sin(a) * 3.8]); }
      const sombra = g => { g.traverse(m => { if (m.isMesh) m.castShadow = true; }); return g; };
      const paseante = () => { const p = ctx.peaton(), qu = new T.Group(); qu.add(p.cuerpo, ...p.brazos); const f = funde(sombra(qu)), L = p.piernas; p.add(f); p.paso = (fa, k = 1) => { const s = Math.sin(fa) * .62 * k; L[0].rotation.x = s; L[1].rotation.x = -s; f.position.y = Math.abs(Math.cos(fa)) * .05 * k; f.rotation.z = Math.sin(fa) * .03 * k; }; return p; };
      ctx.gente(anillo, { n: 3, vel: .8, cerrada: true, pausa: 3, y: PY + .04, hacer: paseante });
      const trio = new T.Group();
      // el trío: de negro con botonadura dorada y sombrero ancho
      const ins = [['#c98a3e', .3, .26], ['#a0522d', .19, .16], ['#8a4f2d', .4, .34]], mus = [];
      [-1, 0, 1].forEach((k, i) => {
        const p = ctx.peaton({ ropa: '#23232b', pant: '#23232b', gorro: '#23232b', largo: false }), [ci, rx, ry2] = ins[i], ex = new T.Group(), it = new T.Group();
        ex.add(at(cil(.64, .64, .04, '#23232b', 16), 0, 1.84, .02), at(cil(.66, .66, .02, ORO, 16), 0, 1.82, .02), at(cil(.38, .37, .05, ORO, 12), 0, 1.93, 0));
        for (const s of [1, -1]) for (let j = 0; j < 3; j++) ex.add(at(b(.035, ORO), s * .2, 1.1 + j * .15, .21));
        it.add(at(B(rx, ry2, .1, ci), 0, 0, 0), at(B(rx * .75, ry2 * .75, .1, ci), 0, ry2 * 1.25, 0), at(rot(cil(.06, .06, .02, '#3b2a20', 8), PI / 2, 0, 0), 0, ry2 * .45, .1), at(caja(.07, .7, .04, '#3b2a20'), 0, ry2 * 1.25 + .5, 0));
        it.rotation.z = i === 1 ? 1.25 : .95; it.position.set(.02, i === 1 ? 1.45 : 1.05, .36); ex.add(it);
        p.brazos[1].rotation.set(-1.1, 0, -.25); p.add(ex); const arm = p.brazos[0], h = new T.Group(); p.remove(arm); h.add(arm);   // lo quieto de los tres va en una sola malla; solo el brazo que rasguea se mueve
        for (const o of [p, h]) { o.position.set(CX + k * 1.0, yKi, CZ + .55 - Math.abs(k) * .3); o.rotation.y = -k * .3; o.scale.setScalar(.9); }
        trio.add(p); vivo.add(h); mus.push(arm);
      });
      vivo.add(funde(sombra(trio)));
      anim(t => mus.forEach((a, i) => { a.rotation.x = -.8 + .22 * Math.sin(t * (i === 1 ? 5 : 9) + i); }));
      // el vendedor de globos
      const v = ctx.peaton({ ropa: '#ffd23e', pant: '#3b5b8c', gorro: '#e8554e', largo: false }), glo = new T.Group(), gg = new T.Group();
      for (let i = 0; i < 8; i++) { const a = i / 7 * TAU, r = i ? .42 : 0, p = [Math.cos(a) * r, 2.0 + (i % 3) * .26 + (i ? 0 : .55), Math.sin(a) * r * .8]; gg.add(at(B(.25, .3, .25, PAPEL[i]), ...p), P.barra([0, 0, 0], [p[0], p[1] - .3, p[2]], .01, '#ffffff', { noShadow: 0 })); }
      glo.add(funde(gg)); glo.position.set(.45, .95, .15); v.add(glo); v.brazos[0].rotation.x = -.35; { const qu = new T.Group(); qu.add(v.cuerpo, ...v.piernas, ...v.brazos); v.add(funde(sombra(qu))); }
      v.position.set(16.4, PY, 30.5); v.rotation.y = -.35; vivo.add(v);
      anim(t => { glo.rotation.z = .08 * Math.sin(t * 1.3); glo.rotation.x = .06 * Math.sin(t * 1.1 + 1); });
      // el perrito callejero que va y viene por la orilla sur de la plaza
      const perro = () => {
        const p = new T.Group(), cu = new T.Group(), CO = '#c98a4b', CL = '#f3e0c4';
        cu.add(at(B(.2, .19, .38, CO), 0, .42, 0), at(B(.15, .12, .26, CL), 0, .36, .04), at(b(.17, CO), 0, .66, .36), at(B(.09, .08, .12, CL), 0, .6, .52), at(b(.04, '#2b2118'), 0, .63, .63), at(b(.03, '#2b2118'), .07, .7, .49), at(b(.03, '#2b2118'), -.07, .7, .49));
        cu.add(at(rot(B3(.06, .13, .04, '#8a5a32'), 0, 0, .5), .14, .74, .3), at(rot(B3(.06, .13, .04, '#8a5a32'), 0, 0, -.5), -.14, .74, .3), at(rot(cil(.12, .12, .06, '#e8554e', 10), -.3, 0, 0), 0, .56, .26));
        for (const [x, z] of [[.1, .22], [-.1, .22], [.1, -.22], [-.1, -.22]]) cu.add(at(cil(.05, .05, .3, CO, 6), x, .15, z));
        const c = funde(cu), cola = new T.Group(), cm = B3(.045, .045, .18, CO); cm.position.z = -.15; cola.add(cm); cola.position.set(0, .5, -.34); cola.rotation.x = -.6; p.add(c, cola);
        p.paso = (f, k) => { c.position.y = Math.abs(Math.sin(f)) * .04 * k; cola.rotation.y = Math.sin(reloj * 9) * .7; };
        return p;
      };
      ctx.gente([[9.6, 32.6], [13, 32.55], [16.6, 32.6]], { n: 1, vel: .9, pausa: 4, hacer: perro, y: PY + .03 });
      // palomas: picotean en la orilla sur y de vez en cuando dan una vuelta alrededor del quiosco
      const NPa = 10, casa = [];
      for (let i = 0; i < NPa * 30 && casa.length < NPa; i++) { const a = rr(.95, 2.2), r = rr(6.2, 7.6), x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r; if (Math.hypot(x - 16.4, z - 30.5) < 1 || Math.abs(x - CX) < 1.1 || (z > 30.8 && x > 7.4 && x < 19) || casa.some(c => Math.hypot(c.x - x, c.z - z) < .6)) continue; casa.push({ x, z, a, r, yaw: rr(0, 6.28) }); }
      const cuerpo = uno(G(at(B3(.13, .11, .2, '#8d96a8'), 0, .16, 0), at(b(.08, '#6f7a90'), 0, .3, .14), at(B3(.025, .02, .05, '#e9b77a'), 0, .29, .23), at(B3(.08, .03, .12, '#5d6678'), 0, .18, -.2), at(B3(.06, .05, .05, '#7fa08a'), 0, .24, .1), at(B3(.05, .05, .14, '#a4adbd'), .1, .18, -.02), at(B3(.05, .05, .14, '#a4adbd'), -.1, .18, -.02)));
      const ala = uno(G(at(B3(.17, .025, .09, '#7f889c'), .17, 0, 0)));
      const pc = new T.InstancedMesh(cuerpo.geometry, cuerpo.material, casa.length), pa = new T.InstancedMesh(ala.geometry, ala.material, casa.length * 2), op = new T.Object3D(); op.rotation.order = 'YXZ';
      for (const m of [pc, pa]) { m.frustumCulled = false; m.castShadow = false; m.userData.siempre = true; vivo.add(m); }
      anim(t => {
        const u = (t + 4) % 15;
        casa.forEach((c, i) => {
          const k = Math.max(0, Math.min(1, (u - 10 - i * .06) / 4.6)), e = Math.sin(k * PI), vuela = k > 0 && k < 1;
          let x = c.x, z = c.z, y = PY + .03, yaw = c.yaw + .4 * Math.sin(t * .3 + i), pit = .7 * Math.pow(Math.max(0, Math.sin(t * 3 + i * 1.7)), 4);
          if (vuela) { const ang = c.a + k * TAU, R = c.r + (8 - c.r) * e; x = CX + Math.cos(ang) * R; z = CZ + Math.sin(ang) * R; y = PY + .03 + 7 * Math.pow(e, .7); yaw = Math.atan2(-Math.sin(ang), Math.cos(ang)); pit = -.15; }
          op.position.set(x, y, z); op.rotation.set(pit, yaw, 0); op.scale.setScalar(1); op.updateMatrix(); pc.setMatrixAt(i, op.matrix);
          const fl = vuela ? Math.sin(t * 24 + i) * .8 : 0, sa = vuela ? 1 : .001;
          for (let s = 0; s < 2; s++) { op.position.set(x, y + .2, z); op.rotation.set(pit, yaw + s * PI, fl); op.scale.setScalar(sa); op.updateMatrix(); pa.setMatrixAt(i * 2 + s, op.matrix); }
        });
        pc.instanceMatrix.needsUpdate = pa.instanceMatrix.needsUpdate = true;
      });
    }
    ctx.lugar('templo', { x: -4.5, z: 25.4, d: 22, az: 1.35, el: .3, n: 'El templo', zona: 'La Pradera' });

    // todas las flores, el papel picado y las llamas, cada cosa en una sola malla
    {
      const gf = new T.IcosahedronGeometry(.115, 0); gf.scale(1, .72, 1); plantas(gf, FLO);
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const q2 = cv.getContext('2d'); q2.fillStyle = '#ffffff'; q2.fillRect(0, 0, 64, 56); for (let i = 0; i < 4; i++) { q2.beginPath(); q2.arc(8 + i * 16, 55, 8, 0, PI); q2.fill(); }
      q2.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; q2.beginPath(); q2.ellipse(32 + Math.cos(a) * 11, 29 + Math.sin(a) * 11, 5.5, 2.6, a, 0, TAU); q2.fill(); }
      q2.beginPath(); q2.arc(32, 29, 4, 0, TAU); q2.fill();
      for (const [px, py] of [[8, 8], [24, 6], [40, 6], [56, 8], [6, 29], [58, 29], [10, 47], [54, 47]]) { q2.save(); q2.translate(px, py); q2.rotate(PI / 4); q2.fillRect(-3, -3, 6, 6); q2.restore(); }
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
      const gp = new T.PlaneGeometry(.52, .46); gp.translate(0, -.23, 0);
      const im = new T.InstancedMesh(gp, new T.MeshBasicMaterial({ map: tx, alphaTest: .5, side: T.DoubleSide }), PP.length), op = new T.Object3D(); op.rotation.order = 'YXZ';
      const mece = t => { for (let i = 0; i < PP.length; i++) { const p = PP[i], v = Math.sin(t * 1.7 + p.f) * .3 + Math.sin(t * 2.9 + p.f * 1.7) * .12; op.position.set(p.x, p.y, p.z); op.rotation.set(p.pared ? .12 + Math.abs(v) * .5 : v, p.th, 0); op.scale.setScalar(p.s); op.updateMatrix(); im.setMatrixAt(i, op.matrix); } im.instanceMatrix.needsUpdate = true; };
      PP.forEach((p, i) => im.setColorAt(i, cl.set(p.c))); mece(0); im.castShadow = false; im.computeBoundingSphere(); vivo.add(im); anim(mece);
    }
    ctx.lugar('queretaro', { x: 13, z: 25.5, d: 44, az: .1, el: .5, n: 'Querétaro', zona: 'La Pradera' });
    ctx.lugar('arcos', { x: 9, z: 16.5, d: 30, az: .35, el: .3, n: 'Los Arcos', zona: 'La Pradera' });
    ctx.lugar('ofrenda', { x: 2.4, z: 17.4, d: 12.5, az: .5, el: .3, n: 'La ofrenda', zona: 'La Pradera' });
  }

  /* ---------- árboles, álamos, matas, juncos y flores ---------- */
  for (const [x, z] of [[38.2, 30.4]]) if (seco(x, z) && ctx.libre(x, z, 1)) pon(alamo(rr(6, 7.5)), x, z, .9);
  siembra(11, [2, 58, -8, 30], 1.5, () => arbolito(rr(.85, 1.3), pick(['#5fb95a', '#4fa85a', '#6cc46a']), pick(['#84d06a', '#a5e07a'])), { bio: [1, 5], y0: 1.5, y1: 6, pend: .2, si: (x, z) => seco(x, z, 4.5) && !enQro(x, z) && !(x > 21 && x < 47 && z > 7 && z < 19) });   // sin árboles grandes delante de Coroico
  siembra(24, [1.5, 60, -8.5, 30], .8, () => mata(rr(.5, .9), pick(['#5fb95a', '#58b062', '#6fc15a', '#4fa85a'])), { bio: [1, 5], y0: 1.55, y1: 6, pend: .3, si: (x, z) => seco(x, z, 2.6) && !enQro(x, z) });
  siembra(9, [1.5, 58, -8.5, 30], .8, () => penya(rr(.4, .9)), { bio: [1, 5], y0: 1.2, y1: 6, pend: .4, si: (x, z) => seco(x, z, 2.2) && !enQro(x, z) });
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
