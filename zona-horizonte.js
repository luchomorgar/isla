'use strict';
/* El mar y el horizonte (zona 'horizonte'): el yate de Lucho y Yorka anclado junto a El Arco, el crucero que rodea el sur y el este,
   Ciudad de México a lo lejos, la vida del mar (ballena, delfines, lobos marinos, veleros, pesquero, moto de agua, boyas)
   y, en el cielo, la avioneta con su manta y las gaviotas lejanas.
   Solo decora el mar y el cielo: nada en tierra ni cerca de los caminos. Lo quieto va fundido en pocas mallas (y no se poda con la distancia,
   porque se mira de lejos); cada cosa que se mueve es una o dos mallas. */
MUNDO.zona('horizonte', ctx => {
  const { T, K, P, C, M, at, alto, anim, PI, mix, vivo, raiz } = ctx, nV0 = vivo.children.length, nR0 = raiz.children.length;
  const sin = Math.sin, cos = Math.cos, hyp = Math.hypot, V = (x, y, z) => new T.Vector3(x, y, z);
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, f1 = v => Math.round(v * 10) / 10;
  const enAgua = (x, z, quien) => { if (alto(x, z) > -1) console.warn('horizonte: ' + quien + ' no está en agua honda', f1(x), f1(z), f1(alto(x, z))); };

  /* ---------- piezas baratas ---------- */
  const geos = {}, geo = (k, f) => geos[k] || (geos[k] = f());
  const cil = (rt, rb, h, c, s = 8, o) => M(geo(['c', rt, rb, h, s].join(), () => new T.CylinderGeometry(rt, rb, h, s)), c, o);
  const cono = (r, h, c, s = 8, o) => M(geo(['k', r, h, s].join(), () => new T.ConeGeometry(r, h, s)), c, o);
  const caja = (w, h, d, c, o) => M(geo(['x', w, h, d].join(), () => new T.BoxGeometry(w, h, d)), c, o);
  const esfG = [new T.SphereGeometry(1, 6, 4), new T.SphereGeometry(1, 10, 7), new T.SphereGeometry(1, 16, 11)];
  const elip = (rx, ry, rz, c, o, q = 1) => { const m = M(esfG[q], c, o); m.scale.set(rx, ry, rz); return m; };
  const bola = (r, c, o, q = 1) => elip(r, r, r, c, o, q);
  const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
  const barra = (p, q, r, c, o) => { const a = V(...p), b = V(...q), L = f1(a.distanceTo(b)) || .1, m = M(geo(['b', r, L].join(), () => new T.CylinderGeometry(r, r, L, 5, 1, true)), c, o); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()); return m; };
  const torno = (pts, c, seg = 24, o) => M(new T.LatheGeometry(pts.map(p => new T.Vector2(Math.max(p[0], 1e-3), p[1])), seg), c, o);
  const mkGeo = (pos, idx, nor) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); if (!nor) g.computeVertexNormals(); return g; };
  // triángulo plano que se ve por los dos lados (velas)
  const triGeo = (a, b, c) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...b, ...c], 3)); g.setIndex([0, 1, 2, 3, 5, 4]); g.computeVertexNormals(); return g; };
  // tela ondulada de L × H, vista por los dos lados; solo el tramo u0..u1 (para franjas de color). Va en el plano z, colgando hacia +z
  const telaGeo = (L, H, amp, u0 = 0, u1 = 1, n = 6) => {
    const pos = [], idx = [];
    for (const cara of [1, -1]) { const b = pos.length / 3; for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n), x = amp * u * sin(u * 7.5) * cara / Math.abs(cara) * 1; pos.push(amp * u * sin(u * 7.5), -H / 2, u * L, amp * u * sin(u * 7.5 + .5), H / 2, u * L); if (i) { const k = b + i * 2; cara > 0 ? idx.push(k - 2, k, k - 1, k - 1, k, k + 1) : idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } } }
    return mkGeo(pos, idx);
  };
  const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
  // junta varias geometrías [geo, matriz] en una sola (posición y normal)
  const junta = lista => {
    const pos = [], nor = [], idx = [], v = V(), nm = new T.Matrix3(); let b = 0;
    for (const [g, mt] of lista) {
      const p = g.attributes.position, n = g.attributes.normal; if (mt) nm.getNormalMatrix(mt);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (mt) v.applyMatrix4(mt); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); if (mt) v.applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(b + i);
      b += p.count;
    }
    return mkGeo(pos, idx, nor);
  };
  // franja horizontal de una bandera (v0..v1 de abajo arriba), con la misma ondulación que telaGeo; cuelga hacia +z
  const telaV = (L, H, amp, v0, v1, n = 6, nv = 2) => {
    const pos = [], idx = [];
    for (const cara of [1, -1]) { const b = pos.length / 3; for (let i = 0; i <= n; i++) { const u = i / n; for (let j = 0; j <= nv; j++) { const v = lerp(v0, v1, j / nv); pos.push(amp * u * sin(u * 7.5 + .5 * v), -H / 2 + v * H, u * L); } if (i) for (let j = 0; j < nv; j++) { const A = b + (i - 1) * (nv + 1) + j, B = A + 1, D = A + nv + 1, E = D + 1; cara > 0 ? idx.push(A, D, B, B, D, E) : idx.push(A, B, D, B, E, D); } } }
    return mkGeo(pos, idx);
  };
  // la nieve de una montaña hecha con torno (perfil pf): un casquete de borde ondulado entre las alturas yA y yB
  const nieveGeo = (pf, yA, yB, seg = 24, off = .35) => {
    const rEn = y => { for (let i = 1; i < pf.length; i++) if (y <= pf[i][1]) { const a = pf[i - 1], q = pf[i]; return a[0] + (q[0] - a[0]) * (y - a[1]) / (q[1] - a[1]); } return pf[pf.length - 1][0]; };
    const H = pf[pf.length - 1][1], NR = 5, pos = [], idx = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * PI * 2, y0 = lerp(yA, yB, .5 + .5 * sin(a * 5 + sin(a * 2) * 1.3)); for (let r = 0; r <= NR; r++) { const y = lerp(y0, H + .15, r / NR), R = rEn(Math.min(y, H)) + off * (1 - r / NR * .6); pos.push(cos(a) * R, y, sin(a) * R); } }
    const c0 = pos.length / 3; pos.push(0, H + .4, 0);
    for (let i = 0; i < seg; i++) { for (let r = 0; r < NR; r++) { const A = i * (NR + 1) + r, B = A + 1, D = A + NR + 1, E = D + 1; idx.push(A, B, D, B, E, D); } idx.push(i * (NR + 1) + NR, c0, (i + 1) * (NR + 1) + NR); }
    return mkGeo(pos, idx);
  };
  /* "GBM" con letras propias, anchas, geométricas y gruesas (un aro abierto con su barra, dos panzas y una M de V corta).
     Una sola geometría de alto 1, centrada, que mira a +z y sobresale `d` hacia +z. */
  function letrasGBM(d) {
    const t = .21, pz = [], ext = sh => pz.push([new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 16 }), null]);
    const rect = (x0, y0, x1, y1) => { const s = new T.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath(); return s; };
    let x = 0;
    { const R = .5, r = R - t, cx = R, cy = .5, a0 = .64, s = new T.Shape(); s.moveTo(cx + cos(a0) * R, cy + sin(a0) * R); s.absarc(cx, cy, R, a0, PI * 2, false); s.lineTo(cx + r, cy); s.absarc(cx, cy, r, PI * 2, a0, true); s.closePath(); ext(s); ext(rect(cx + .03, cy - t, cx + R, cy)); x = 2 * R + .14; }
    { const x0 = x, h1 = .62, h2 = 1 + t - h1;
      const panza = (y0, h, W) => { const R = h / 2, xa = x0 + W - R, s = new T.Shape(), q = new T.Path(); s.moveTo(x0, y0); s.lineTo(xa, y0); s.absarc(xa, y0 + R, R, -PI / 2, PI / 2, false); s.lineTo(x0, y0 + h); s.closePath(); q.moveTo(x0 + t, y0 + t); q.lineTo(xa, y0 + t); q.absarc(xa, y0 + R, R - t, -PI / 2, PI / 2, false); q.lineTo(x0 + t, y0 + h - t); q.closePath(); s.holes.push(q); return s; };
      ext(panza(0, h1, .8)); ext(panza(1 - h2, h2, .74)); x += .8 + .14; }
    { const x0 = x, W = 1.22, yv = .2, h = .38, t2 = t * 1.55, sl = (1 - (yv + h)) / (t2 - W / 2), ya = Math.min(.97, yv + sl * (t - W / 2)), s = new T.Shape();
      [[0, 0], [t, 0], [t, ya], [W / 2, yv], [W - t, ya], [W - t, 0], [W, 0], [W, 1], [W - t2, 1], [W / 2, yv + h], [t2, 1], [0, 1]].forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](x0 + a, b)); s.closePath(); ext(s); x += W; }
    const ge = junta(pz); ge.translate(-x / 2, -.5, 0); ge.userData.ancho = x; return ge;
  }
  // mosaico (trencadís): pasa una geometría a teselas de colores al azar, una por cada par de triángulos
  const TESELAS = ['#ffffff', '#2f7fd6', '#ffd23e', '#39b97a', '#ff8a3c', '#e8554e', '#3dc1c9', '#f6efe0', '#b06be0', '#7fd36a'];
  function mosaico(ge, rnd, pal = TESELAS) {
    const g2 = ge.index ? ge.toNonIndexed() : ge.clone(), n = g2.attributes.position.count, col = new Float32Array(n * 3), c = new T.Color();
    for (let i = 0; i < n; i += 3) { if (i % 6 === 0) c.set(pal[Math.floor(rnd() * pal.length)]); for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3); }
    g2.setAttribute('color', new T.BufferAttribute(col, 3)); g2.computeVertexNormals(); return g2;
  }

  /* Funde un grupo en pocas mallas con el color en los vértices. A diferencia de ctx.fusionar, conserva el color de las piezas que
     ya lo traen en los vértices (las figuras, los peatones), así que sirve para fundir un muñeco junto con su barco. */
  const mVC = k => { const m = K.mat('#ffffff', k === 'g' ? { vc: 1, gloss: 1 } : { vc: 1 }); if (!m.vertexColors) { m.vertexColors = true; m.needsUpdate = true; } return m; };
  function funde(root, sombra = false, recibe = true) {
    root.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(root.matrixWorld).invert(), mm = new T.Matrix4(), nm = new T.Matrix3(), v = V(), sets = new Map(), out = new T.Group();
    root.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh) return; for (let q = m; q && q !== root.parent; q = q.parent) if (!q.visible) return;
      const mt = m.material, raro = !!(mt.map || mt.transparent || mt.isShaderMaterial || mt.side !== T.FrontSide || (mt.emissiveIntensity > 0 && mt.emissive && mt.emissive.getHex() > 0));
      const key = raro ? mt.uuid : mt.isMeshPhysicalMaterial ? 'g' : 'n'; let s = sets.get(key); if (!s) sets.set(key, s = { mat: raro ? mt : mVC(key), raro, pos: [], nor: [], col: [], idx: [] });
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, c = mt.vertexColors ? g.attributes.color : null, b = s.pos.length / 3, k = mt.color;
      mm.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(mm);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(mm); s.pos.push(v.x, v.y, v.z);
        if (n) { v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); s.nor.push(v.x, v.y, v.z); } else s.nor.push(0, 1, 0);
        if (!raro) { if (c) s.col.push(c.getX(i), c.getY(i), c.getZ(i)); else s.col.push(k.r, k.g, k.b); }
      }
      if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) s.idx.push(b + a[i]); } else for (let i = 0; i < p.count; i++) s.idx.push(b + i);
    });
    sets.forEach(s => { const g = mkGeo(s.pos, s.idx, s.nor); if (!s.raro) g.setAttribute('color', new T.Float32BufferAttribute(s.col, 3)); const m = new T.Mesh(g, s.mat); m.castShadow = sombra && !s.raro; m.receiveShadow = recibe; out.add(m); });
    return out;
  }

  /* Casco de barco: popa recta en z = L0, proa en punta en z = L1 (+ lanza arriba); manga B, quilla en yk, cubierta en yd (sube `arr` hacia la proa).
     Devuelve las geometrías del casco y la cubierta, y cómo sacar franjas pegadas al costado. */
  function barco(o) {
    const NS = o.ns || 14, NM = 8, m = o.m ?? .42, pop = o.pop ?? .1, fino = o.fino || 2.2, abre = o.abre ?? .18, lanza = o.lanza ?? .4, arr = o.arr ?? .3;
    const hb = u => o.B / 2 * (u < m ? 1 - pop + pop * ss(0, m, u) : Math.pow(Math.max(0, 1 - Math.pow((u - m) / (1 - m), fino)), .7));
    const top = u => o.yd + arr * u * u, keel = u => o.yk * (1 - .85 * ss(.5, 1, u));
    const pt = (u, s, sg, off = 0) => { const c = Math.sqrt(Math.max(0, 1 - s * s)), t = top(u), k = keel(u), h = hb(u); return [sg * (h * Math.pow(c, .55) * (1 - abre * s) + (h > .03 ? off : 0)), t - (t - k) * Math.pow(s, 1.25), o.L0 + (o.L1 - o.L0) * u + lanza * u * u * (1 - s)]; };
    const enY = (u, y, sg, off) => { const t = top(u), k = keel(u), p = pt(u, y >= t ? 0 : Math.min(1, Math.pow((t - y) / (t - k), .8)), sg, off); p[1] = Math.max(y, k + .02); return p; };
    const pos = [], idx = [];
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NM; j++) { const a = j / NM * PI; pos.push(...pt(i / NS, sin(a), cos(a) >= 0 ? 1 : -1)); }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NM; j++) { const A = i * (NM + 1) + j, B = A + 1, D = A + NM + 1, E = D + 1; idx.push(A, D, B, B, D, E); }
    const c0 = pos.length / 3; for (let j = 0; j <= NM; j++) { const a = j / NM * PI; pos.push(...pt(0, sin(a), cos(a) >= 0 ? 1 : -1)); } pos.push(0, top(0) - (top(0) - keel(0)) * .3, o.L0); for (let j = 0; j < NM; j++) idx.push(c0 + NM + 1, c0 + j, c0 + j + 1);
    const hull = mkGeo(pos, idx), dp = [], di = [];
    for (let i = 0; i <= NS; i++) { dp.push(...pt(i / NS, 0, 1), ...pt(i / NS, 0, -1)); if (i) { const k = i * 2; di.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    const deck = mkGeo(dp, di);
    // franja pegada al costado entre dos alturas (rel: medidas desde la borda)
    const franja = (y0, y1, off = .015, rel = false) => {
      const fp = [], fi = [];
      for (const sg of [1, -1]) { const b = fp.length / 3; for (let i = 0; i <= NS; i++) { const u = i / NS, t = rel ? top(u) : 0; fp.push(...enY(u, t + y1, sg, off), ...enY(u, t + y0, sg, off)); if (i) { const k = b + i * 2; sg > 0 ? fi.push(k - 2, k, k - 1, k - 1, k, k + 1) : fi.push(k - 2, k - 1, k, k, k - 1, k + 1); } } }
      return mkGeo(fp, fi);
    };
    const zc = u => o.L0 + (o.L1 - o.L0) * u + lanza * u * u, uDe = z => { let a = 0, b = 1; for (let i = 0; i < 18; i++) { const mid = (a + b) / 2; zc(mid) < z ? a = mid : b = mid; } return (a + b) / 2; };
    // punto de la borda a la altura z, metido `dentro` hacia el centro
    const borda = (z, sg, dentro = 0, sube = 0) => { const u = uDe(z); return [sg * Math.max(0, hb(u) - dentro), top(u) + sube, z]; };
    return { hull, deck, franja, hb, top, uDe, borda, enY, alto: z => top(uDe(z)), media: z => hb(uDe(z)) };
  }

  /* Estela: una cinta de espuma sobre el agua, de n tramos, que se va abriendo y borrando hacia atrás. */
  const matEstela = new T.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide });
  function estela(n, a0 = .6) {
    // tres puntos por tramo: los bordes transparentes y el centro blanco, para que la espuma no tenga orilla dura
    const pos = new Float32Array(n * 9), col = new Float32Array(n * 12), idx = [];
    for (let i = 0; i < n; i++) { const a = a0 * Math.pow(1 - i / (n - 1), 1.4) * Math.min(1, i / 2 + .3); col.set([1, 1, 1, 0, 1, 1, 1, a, 1, 1, 1, 0], i * 12); if (i) { const k = i * 3; idx.push(k - 3, k - 2, k, k, k - 2, k + 1, k - 2, k - 1, k + 1, k + 1, k - 1, k + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4)); g.setIndex(idx); g.boundingSphere = new T.Sphere(V(0, 0, 0), 1);
    const m = new T.Mesh(g, matEstela); m.userData.siempre = true; m.renderOrder = 1; m.castShadow = m.receiveShadow = false; vivo.add(m);
    // la cinta sigue la ruta `ru` por detrás del punto d
    return (ru, d, atras, paso, w0, w1) => {
      let cx = 0, cz = 0;
      for (let i = 0; i < n; i++) { const q = ru(d - atras - i * paso), w = lerp(w0, w1, Math.pow(i / (n - 1), .7)), nx = cos(q.ang) * w, nz = -sin(q.ang) * w, k = i * 9; pos[k] = q.x + nx; pos[k + 1] = .06; pos[k + 2] = q.z + nz; pos[k + 3] = q.x; pos[k + 4] = .07; pos[k + 5] = q.z; pos[k + 6] = q.x - nx; pos[k + 7] = .06; pos[k + 8] = q.z - nz; if (i === (n >> 1)) { cx = q.x; cz = q.z; } }
      g.attributes.position.needsUpdate = true; g.boundingSphere.center.set(cx, 0, cz); g.boundingSphere.radius = n * paso * .6 + w1 + 2;
    };
  }
  // por dónde va un barco de eslora 2·m sobre una ruta: el centro y el rumbo entre proa y popa (así gira suave)
  const R0 = { x: 0, z: 0, ang: 0 };
  const sobre = (ru, d, m) => { const a = ru(d + m), ax = a.x, az = a.z, b = ru(d - m); R0.x = (ax + b.x) / 2; R0.z = (az + b.z) / 2; R0.ang = Math.atan2(ax - b.x, az - b.z); return R0; };
  const ovalo = (cx, cz, rx, rz, n = 12, giro = 1) => { const p = []; for (let i = 0; i < n; i++) { const a = giro * i / n * PI * 2; p.push([cx + cos(a) * rx, cz + sin(a) * rz]); } return p; };

  const ESCUDO = '#a8763a', BL = '#ffffff', HUESO = '#f6efe0', ARENA = '#dcc097', MARINO = '#27456f', ACERO = '#d5dae2', VID = '#1f2c3d', NEGRO = '#262a33', LUZ = '#ffe9a8';

  /* ====================== EL YATE con Lucho y Yorka ======================
     Anclado al oeste de El Arco: desde la playa y desde el mirador se ve enmarcado por el arco. La proa mira al norte. */
  const YX = -102, YZ = 84, YA = PI - .15;
  {
    const TOLDO = '#f2b56b', TECA = '#c98f55';
    const b = barco({ L0: -4.7, L1: 4.6, B: 3.3, yk: -.55, yd: 1.02, arr: .32, lanza: .55 }), g = new T.Group(), dk = z => b.alto(z);
    g.add(M(b.hull, BL), M(b.deck, HUESO), M(b.franja(-.34, .16, .012), MARINO), M(b.franja(-.2, .03, .03, true), ARENA));
    // caseta baja de proa con su colchoneta, parabrisas y tablero
    g.add(at(K.box(2.0, .44, 1.3, BL, { r: .3 }), 0, dk(1.5) + .2, 1.5), at(K.box(1.5, .12, .95, ARENA, { r: .4 }), 0, dk(1.5) + .45, 1.55));
    g.add(at(rot(K.box(2.25, .66, .07, VID, { r: .2, gloss: 1 }), -.5), 0, dk(.7) + .78, .62), at(rot(K.box(2.36, .07, .1, BL, { r: .3 }), -.5), 0, dk(.7) + 1.09, .45));
    for (const s of [1, -1]) g.add(at(rot(K.box(.07, .5, 1.05, VID, { r: .2, gloss: 1 }), 0, s * .12, 0), s * 1.22, dk(0) + .78, .02), at(K.box(.16, .5, 3.7, BL, { r: .3 }), s * 1.47, dk(-1.3) + .24, -1.35));
    g.add(at(K.box(.8, .78, .46, BL, { r: .2 }), -.68, dk(.2) + .39, .2), at(rot(K.torus(.2, .035, NEGRO), .5), -.68, dk(.2) + .86, -.08), at(K.box(.62, .46, .5, ARENA, { r: .25 }), -.68, dk(-.6) + .23, -.62), at(K.box(.62, .5, .13, ARENA, { r: .3 }), -.68, dk(-.6) + .68, -.9));
    // sillón en U, mesa café con portavasos y una lata
    g.add(at(K.box(2.5, .4, .6, ARENA, { r: .3 }), 0, dk(-2.8) + .2, -2.72), at(K.box(2.5, .46, .14, ARENA, { r: .3 }), 0, dk(-2.8) + .6, -2.98), at(K.box(.6, .4, 1.5, ARENA, { r: .3 }), 1.0, dk(-1.8) + .2, -1.75), at(K.box(.14, .46, 1.5, ARENA, { r: .3 }), 1.27, dk(-1.8) + .6, -1.75));
    g.add(at(K.box(.95, .07, .72, '#7a3f2a', { r: .3, gloss: 1 }), .12, dk(-1.7) + .66, -1.72), at(cil(.07, .1, .64, ACERO, 6), .12, dk(-1.7) + .32, -1.72), at(cil(.05, .05, .15, '#e9c46a', 8), -.2, dk(-1.7) + .77, -1.5), at(cil(.051, .051, .05, BL, 8), -.2, dk(-1.7) + .83, -1.5));
    for (const [x, z] of [[-.25, -1.95], [.45, -1.95], [.45, -1.5]]) g.add(at(cil(.065, .065, .02, ACERO, 8), x, dk(-1.7) + .705, z));
    // arco de radar con antena y el toldo color arena
    for (const s of [1, -1]) g.add(at(rot(K.box(.22, 2.15, .5, BL, { r: .35 }), .17), s * 1.5, dk(-3.2) + 1.05, -3.22), barra([s * 1.38, dk(0) + 2.2, .4], [s * 1.42, dk(0) + .52, .5], .035, ACERO), barra([s * 1.42, dk(-1.2) + 2.2, -1.2], [s * 1.47, dk(-1.2) + .5, -1.2], .03, ACERO));
    g.add(at(K.box(3.2, .2, .62, BL, { r: .4 }), 0, dk(-3) + 2.1, -3.02), at(elip(.3, .15, .3, BL), 0, dk(-3) + 2.3, -3.02), at(rot(cil(.02, .03, 1.6, BL, 5), -.2), .95, dk(-3) + 2.95, -3.15), at(bola(.07, '#f0564f', null, 0), -1.1, dk(-3) + 2.26, -3.02), at(bola(.07, '#39b97a', null, 0), 1.1, dk(-3) + 2.26, -3.02));
    g.add(at(K.box(3.0, .1, 3.5, TOLDO, { r: .45 }), 0, dk(-1) + 2.24, -1.25), at(elip(1.42, .16, 1.68, TOLDO, null, 2), 0, dk(-1) + 2.28, -1.25), at(K.box(3.04, .16, .1, mix(TOLDO, '#000000', .1), { r: .3 }), 0, dk(-1) + 2.19, .48));
    // popa: asoleadero, plataforma de teca con escalera y dos motores fuera de borda
    g.add(at(K.box(2.6, .38, .95, BL, { r: .3 }), 0, dk(-4) + .19, -3.9), at(K.box(2.3, .12, .75, ARENA, { r: .4 }), 0, dk(-4) + .43, -3.9), at(K.box(2.7, .1, .95, TECA, { r: .3 }), 0, .4, -5.1), barra([-1.1, .45, -5.5], [-1.1, -.5, -5.6], .03, ACERO), barra([-.8, .45, -5.5], [-.8, -.5, -5.6], .03, ACERO));
    for (const s of [1, -1]) g.add(at(K.box(.42, .62, .56, NEGRO, { r: .3 }), s * .5, 1.0, -5.62), at(caja(.14, .95, .2, '#eef0f3'), s * .5, .3, -5.66), at(caja(.44, .07, .5, ACERO), s * .5, .92, -5.62));
    // banderita tricolor en la popa
    g.add(at(rot(cil(.025, .03, 1.15, ACERO, 5), -.25), 1.25, dk(-4.4) + .6, -4.5));
    ['#1f9d55', '#ffffff', '#e23b3b'].forEach((c, i) => g.add(at(M(geo('bandY' + i, () => telaGeo(.66, .4, .05, i / 3, (i + 1) / 3, 3)), c), 1.25, dk(-4.4) + .95, -4.62).rotateY(PI))); g.add(at(elip(.03, .07, .07, ESCUDO, null, 0), 1.25, dk(-4.4) + .95, -4.95));
    // barandal de proa
    {
      const zs = [.9, 1.8, 2.7, 3.5, 4.2, 4.75], H = .72;
      for (const s of [1, -1]) zs.forEach((z, i) => { const p = b.borda(z, s, .12); g.add(barra(p, [p[0], p[1] + H, p[2]], .03, ACERO)); if (i) { const q = b.borda(zs[i - 1], s, .12); g.add(barra([q[0], q[1] + H, q[2]], [p[0], p[1] + H, p[2]], .032, ACERO), barra([q[0], q[1] + H * .5, q[2]], [p[0], p[1] + H * .5, p[2]], .02, ACERO)); } });
      const pa = b.borda(4.75, 1, .12), pb = b.borda(4.75, -1, .12), pc = [0, dk(5.05), 5.05];
      g.add(barra(pc, [0, pc[1] + H, 5.05], .03, ACERO), barra([pa[0], pa[1] + H, pa[2]], [0, pc[1] + H, 5.05], .032, ACERO), barra([pb[0], pb[1] + H, pb[2]], [0, pc[1] + H, 5.05], .032, ACERO));
      g.add(at(K.box(.2, .12, .5, ACERO, { r: .3 }), 0, pc[1] + .05, 4.95), barra([0, pc[1] - .05, 5.2], [0, -1.6, 8.2], .03, '#8a93a3'));
    }
    // hielera, tabla amarilla de remo, defensas y ojos de buey
    g.add(at(K.box(.56, .34, .38, '#2f8fd6', { r: .15 }), 0, dk(4.15) + .17, 4.15), at(K.box(.6, .1, .42, BL, { r: .3 }), 0, dk(4.15) + .38, 4.15), at(caja(.3, .04, .05, ACERO), 0, dk(4.15) + .46, 4.15));
    { const t = new T.Group(); t.add(elip(.36, .05, 1.5, '#ffd23e', null, 2), at(elip(.26, .05, 1.3, '#fffdf2', null, 2), 0, .02, 0)); t.rotation.set(.04, .12, 1.2); g.add(at(t, b.media(2.3) - .2, dk(2.3) + .44, 2.3)); }
    for (const z of [-.9, 1.5]) { const p = b.borda(z, -1); g.add(at(K.cap(.13, .34, BL), p[0] - .15, p[1] - .5, z), at(cil(.135, .135, .08, MARINO, 8), p[0] - .15, p[1] - .5, z), barra([p[0] - .15, p[1] - .25, z], [p[0] + .02, p[1] + .02, z], .015, BL)); }
    for (const s of [1, -1]) for (const z of [1.0, 1.9, 2.8]) { const p = b.enY(b.uDe(z), dk(z) - .42, s, .0); g.add(at(elip(.05, .1, .2, VID, null, 0), p[0], p[1], p[2])); }
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    const fijo = funde(g, true);

    /* la pareja, vestida como en su paseo en yate: él, de yate (camisa de lino azul marino arremangada, short negro y sandalias), sombrero vaquero gris y lentes de aviador;
       ella, top negro, short de mezclilla clara, gorra crema y lentes oscuros */
    const trip = new T.Group(), lu = FIG.make(K, 'lucho', { ropa: 'yate', lentes: 'oscuros' }), yo = FIG.make(K, 'yorka', { ropa: 'falda', lentes: 'oscuros' });
    for (const f of [lu, yo]) f.remove(f.children[0]);   // sin el aro de color: aquí no son fichas
    lu.ix = 0; yo.ix = 1;
    // sombrero vaquero gris: copa con hundido, cinta y ala ancha que se levanta a los lados
    {
      const GR = '#474a54', s = new T.Group(), n = 22, NR = 3, pos = [], idx = [];
      for (const cara of [1, -1]) { const b0 = pos.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, ca = cos(a), sa = sin(a); for (let j = 0; j <= NR; j++) { const k = j / NR, r = .48 + .42 * k; pos.push(ca * r, .15 + .22 * k * k * ca * ca - .06 * k * sa * sa - (cara < 0 ? .03 : 0), sa * r * 1.1); } } for (let i = 0; i < n; i++) for (let j = 0; j < NR; j++) { const A = b0 + i * (NR + 1) + j, B = A + 1, D = A + NR + 1, E = D + 1; cara > 0 ? idx.push(A, D, B, B, D, E) : idx.push(A, B, D, B, E, D); } }
      // la copa: ancha para que quepa el copete, pellizcada al frente y con el hundido de arriba
      const copa = torno([[.5, .13], [.5, .33], [.487, .48], [.435, .6], [.31, .675], [.16, .66], [.001, .64]], GR, 22), p = copa.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const z = p.getZ(i); x *= 1 - .2 * ss(.42, .68, y) * ss(-.15, .45, z); y -= .075 * ss(.57, .66, y) * Math.exp(-((x / .15) ** 2)); p.setXYZ(i, x, y, z * 1.04); }
      copa.geometry.computeVertexNormals();
      s.add(copa, at(cil(.508, .512, .075, '#1d1e23', 22), 0, .2, 0), M(mkGeo(pos, idx), GR));
      const h = funde(s, true); h.rotation.x = -.07; h.position.set(0, .02, -.01); lu.fig.head.add(h);
    }
    // gorra crema de Yorka
    {
      const CR = '#f3ead6', s = new T.Group(), dm = K.dome(.5, 1.27, CR); dm.scale.set(1, .97, 1.02);
      s.add(dm, at(rot(elip(.33, .022, .36, CR, null, 2), .2), 0, .155, .42), at(bola(.035, CR, null, 0), 0, .49, 0)); { const cz = new T.Group(); for (const k of [1, -1]) cz.add(at(rot(elip(.04, .066, .016, '#e0457b', null, 1), 0, 0, k * -.6), k * .03, 0, 0)); cz.rotation.x = -.5; s.add(at(cz, 0, .3, .42)); }
      const h = funde(s, true); h.position.set(0, .0, -.015); yo.fig.head.add(h);
    }
    // short de mezclilla clara en vez de la falda
    {
      const DEN = '#a9c8ea', s = new T.Group(), cad = torno([[.001, .27], [.1, .282], [.165, .305], [.214, .342], [.243, .39], [.25, .448], [.24, .49], [.226, .525], [.217, .55], [.196, .556]], DEN, 20); cad.scale.z = .84;
      s.add(cad); for (const k of [1, -1]) s.add(at(cil(.1, .109, .16, DEN, 14), k * .106, .305, 0), at(cil(.113, .113, .028, '#e3eefa', 14), k * .106, .228, 0));
      const wb = cil(.221, .229, .04, '#bcd6f2', 20); wb.scale.z = .84; s.add(at(wb, 0, .54, 0), at(bola(.016, '#e8b84a', null, 0), 0, .54, .19));
      yo.fig.falda.visible = false; yo.fig.pos.add(funde(s, true));
    }
    at(yo, -.34, dk(2.72), 2.72); yo.rotation.y = -PI / 2 + .16; at(lu, -.3, dk(3.48), 3.48); lu.rotation.y = -PI / 2 - .14; trip.add(lu, yo);
    trip.traverse(m => { if (m.isMesh) { const p = m.geometry.attributes.position; m.castShadow = p.count > 260; } });
    lu.anim(0, false); yo.anim(0, false);
    const lejos = funde(trip); lejos.visible = false;   // de lejos, los dos en un par de mallas quietas

    const yate = new T.Group(); yate.add(fijo, trip, lejos); yate.userData.siempre = true; yate.rotation.order = 'YXZ'; yate.position.set(YX, 0, YZ); yate.rotation.y = YA; vivo.add(yate);
    enAgua(YX, YZ, 'el yate'); enAgua(YX + sin(YA) * 5, YZ + cos(YA) * 5, 'la proa del yate'); enAgua(YX - sin(YA) * 5.5, YZ - cos(YA) * 5.5, 'la popa del yate');
    let dCam = 1e9, gy = 'feliz'; fijo.children[0].onBeforeRender = (r, s, cam) => { dCam = cam.position.distanceTo(yate.position); };
    const ay = yo.fig.arms[1], al = lu.fig.arms[0];
    anim(t => {
      yate.position.y = .03 + .05 * sin(t * 1.1); yate.rotation.set(.016 * sin(t * .8 + 1), YA + .03 * sin(t * .23), .028 * sin(t * .95));
      const cerca = dCam < 85; if (trip.visible !== cerca) trip.visible = cerca; const lj = !cerca && dCam < 340; if (lejos.visible !== lj) lejos.visible = lj;
      if (!cerca) return;
      lu.anim(t, false); yo.anim(t, false);
      // saludan de vez en cuando: primero ella, luego él
      const c = t % 14, wy = ss(1.5, 2.1, c) * ss(5.6, 5, c), wl = ss(3.2, 3.8, c) * ss(7, 6.4, c);
      if (wy > 0) { ay.rotation.z = lerp(ay.rotation.z, -(2.5 + .34 * sin(t * 9)), wy); ay.rotation.x = lerp(ay.rotation.x, -.2, wy); }
      if (wl > 0) { al.rotation.z = lerp(al.rotation.z, 2.45 + .3 * sin(t * 8), wl); al.rotation.x = lerp(al.rotation.x, -.2, wl); }
      yo.fig.head.rotation.y = .22 * sin(t * .45) * (1 - wy); lu.fig.head.rotation.y = .2 * sin(t * .38 + 2) * (1 - wl);
      const g2 = wy > .3 ? 'risa' : 'feliz'; if (g2 !== gy) { gy = g2; yo.gesto(g2); }
    });
    ctx.lugar('yate', { x: YX + .4, z: YZ - 1, d: 14.5, az: 1.63, el: .17, dy: 1.3, n: 'El yate', zona: 'La Playa' });
  }

  /* ====================== LOBOS MARINOS en su roca, entre El Arco y la punta ====================== */
  {
    const LX = -96, LZ = 73.8, g = new T.Group(), sitio = new T.Group();
    // las rocas (en las medidas del grupo): [x, y, z, rx, ry, rz, color]; arriba son planas, para echarse
    const ROCAS = [[0, -.55, 0, 4.6, 1.9, 3.2, '#e2ad7c'], [-2.6, -.2, -.9, 2.5, 2.4, 2.1, '#d3945f'], [3.4, -.5, 1.2, 1.7, 1.2, 1.5, '#edcc9e'], [1.6, -.5, -2.9, 1.2, .9, 1.1, '#d3945f']];
    ROCAS.forEach(([x, y, z, rx, ry, rz, c], k) => { const ge = geo('pied' + k, () => { const q = KIT.weld(KIT.wobble(new T.IcosahedronGeometry(1, 2), .1, 1.3, k * 7.3 + 2)); const p = q.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > .5) p.setY(i, .5 + (p.getY(i) - .5) * .25); q.computeVertexNormals(); return q; }); const m = M(ge, c); m.scale.set(rx, ry, rz); g.add(at(m, x, y, z)); });
    g.updateMatrixWorld(true); const rayo = new T.Raycaster(), rocas = g.children.slice(), topo = (x, z) => { rayo.set(V(x, 9, z), V(0, -1, 0)); const h = rayo.intersectObjects(rocas, false)[0]; return (h ? h.point.y : 0) - .04; };
    // cuerpo liso a lo largo del lomo: puntos [alto, largo, radio]
    const lomoGeo = (pts, ancho = 1.12, seg = 10, N = 18) => {
      const cur = new T.CatmullRomCurve3(pts.map(p => V(0, p[0], p[1]))), pos = [], idx = [], nP = pts.length - 1;
      for (let i = 0; i <= N; i++) { const u = i / N, P0 = cur.getPoint(u), tg = cur.getTangent(u), f = u * nP, k = Math.min(nP - 1, Math.floor(f)), w = f - k, r = lerp(pts[k][2], pts[k + 1][2], w * w * (3 - 2 * w)); for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2 - PI / 2, c = cos(a) * r * ancho, s = sin(a) * r; pos.push(c, P0.y + s * tg.z, P0.z - s * tg.y); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < seg; j++) { const A = i * (seg + 1) + j, B = A + 1, D = A + seg + 1, E = D + 1; idx.push(A, B, D, B, E, D); }
      return mkGeo(pos, idx);
    };
    // lobo marino: `erg` 0 = echado, 1 = con el pecho y el cuello en alto; `gordo` engruesa el cuello (los machos)
    const lobo = (c, erg = .5, s = 1, gordo = 1) => {
      const l = new T.Group(), c2 = mix(c, '#000000', .22), L = (a, b) => a.map((v, i) => lerp(v, b[i], erg)), G = gordo;
      const P4 = L([.34, .45, .33], [.5, .42, .35 * G]), P5 = L([.33, .85, .26], [.86, .64, .28 * G]), P6 = L([.33, 1.12, .21], [1.16, .74, .22 * G]), P7 = L([.34, 1.31, .2], [1.38, .86, .205]), P8 = L([.31, 1.48, .12], [1.42, 1.05, .125]), P9 = L([.3, 1.57, .03], [1.42, 1.15, .03]);
      l.add(M(lomoGeo([[.1, -1.27, .03], [.17, -.98, .15], [.27, -.5, .28], [.33, 0, .35], P4, P5, P6, P7, P8, P9]), c));
      l.add(at(elip(.115, .095, .1, mix(c, '#ffffff', .28), null, 1), 0, P8[0] - .02, P8[1] + .02), at(bola(.045, NEGRO, null, 0), 0, P9[0] + .02, P9[1] - .01));
      for (const k of [1, -1]) l.add(at(bola(.034, NEGRO, null, 0), k * .157, P7[0] + .1, P7[1] + .1), at(elip(.03, .05, .03, c2, null, 0), k * .2, P7[0] + .06, P7[1] - .08),
        at(rot(elip(.15, .045, .42, c2, null, 1), .25 + .55 * erg, k * .55, k * -.4), k * .44, .1 + .14 * erg, P4[1] + .12), at(rot(elip(.13, .04, .3, c2, null, 0), 0, k * .6, 0), k * .17, .07, -1.42));
      l.scale.setScalar(s); return l;
    };
    const pon = (l, x, z, ry) => { l.position.set(x, topo(x, z), z); l.rotation.y = ry; return l; };
    g.add(pon(lobo('#7d5236', .1, 1.12), .9, .7, 1.95), pon(lobo('#a8744a', .85, .95), -.7, 1.55, .5), pon(lobo('#c59a6c', .35, .62), 2.2, -.7, -2.3), pon(lobo('#94633f', 0, .8), -1.1, -2.0, 1.2));
    const f = funde(g, true); sitio.add(f); sitio.position.set(LX, 0, LZ); sitio.rotation.y = .5; raiz.add(sitio); ctx.ocupa(LX, LZ, 5); enAgua(LX, LZ, 'la roca de los lobos marinos');
    // el macho grande, en lo alto, ladra hacia el yate
    const cu = funde(lobo('#5f3e2a', 1, 1.3, 1.25), true), macho = new T.Group(); macho.add(cu); macho.rotation.order = 'YXZ'; macho.rotation.y = -.55; macho.position.set(LX + (-2.6 * cos(.5) - .9 * sin(.5)), topo(-2.6, -.9), LZ + (2.6 * sin(.5) - .9 * cos(.5))); vivo.add(macho);
    anim(t => { const c = t % 9, k = ss(.5, 1, c) * ss(4.4, 3.8, c); cu.rotation.x = -.04 * sin(t * .9) - k * (.08 + .07 * Math.max(0, sin(t * 7))); cu.rotation.y = .28 * sin(t * .4) * (1 - k); });
    ctx.lugar('lobos', { x: LX, z: LZ, d: 13, az: 1.0, el: .24, dy: .6, n: 'Los lobos marinos', zona: 'La Playa' });
  }

  /* ====================== EL CRUCERO ======================
     Da vueltas despacio por una pista larga: va por dentro hacia el este y el norte, da la vuelta frente al volcán y regresa por fuera. */
  {
    const b = barco({ L0: -19, L1: 20, B: 7, yk: -1.2, yd: 3.3, arr: 1.0, lanza: 1.8, fino: 3, m: .5, pop: .05, abre: .1, ns: 22 }), g = new T.Group(), CH = '#f0564f', BORDE = '#dfe6ee', dk = 3.3, ESC = 1.3;
    g.add(M(b.hull, BL), M(b.deck, '#e9dcc0'), M(b.franja(-.6, .45, .02), MARINO), M(b.franja(.45, .62, .025), CH), M(b.franja(-1.0, -.72, .03, true), MARINO));
    // cuatro pisos de camarotes con su franja de ventanas, y el puente con sus alas
    let y = dk; [[30, 5.9, 1.5, -2.5], [27.5, 5.6, 1.4, -2.9], [24, 5.3, 1.3, -3.2], [18.5, 5.0, 1.2, -4.2]].forEach(([L, W, H, z]) => { g.add(at(K.box(W, H, L, BL, { r: .25 }), 0, y + H / 2, z), at(caja(W + .08, f1(H * .32), L - 1.6, '#2c4a6e'), 0, y + H * .56, z), at(caja(W + .3, .1, L + .1, BORDE), 0, y + H, z)); y += H; });
    const TOPE = y;
    g.add(at(K.box(6.5, 1.2, 2.8, BL, { r: .3 }), 0, dk + 4.8, 7.0), at(caja(6.6, .46, 2.2, VID), 0, dk + 4.92, 7.4), at(caja(6.8, .1, 3.0, BORDE), 0, dk + 5.4, 7.0));
    // chimenea de color, mástil y radar
    { const ch = new T.Group(); ch.add(cil(1.3, 1.55, 3.7, CH, 14), at(cil(1.36, 1.45, .6, BL, 14), 0, .7, 0), at(cil(1.22, 1.3, .4, NEGRO, 14), 0, 2.0, 0), at(cil(1.6, 1.7, .3, BORDE, 14), 0, -1.75, 0)); ch.scale.z = 1.5; ch.rotation.x = -.16; g.add(at(ch, 0, TOPE + 1.85, -10)); }
    g.add(at(cil(.12, .16, 3.4, BL, 6), 0, TOPE + 1.7, 4.1), at(caja(2.4, .1, .1, BL), 0, TOPE + 2.6, 4.1), at(rot(caja(1.5, .16, .3, BORDE), 0, .5, 0), 0, TOPE + 3.45, 4.1), at(elip(.5, .5, .5, BL), 0, TOPE + .45, 2.5));
    // alberca y tobogán en espiral, que baja de su torre a la alberca
    g.add(at(K.box(3.0, .16, 4.0, '#35c3ee', { r: .3 }), 0, TOPE + .1, -.9), at(K.box(3.5, .22, 4.5, HUESO, { r: .3 }), 0, TOPE + .02, -.9), at(K.box(1.3, 3.6, 1.3, '#fffaf0', { r: .15 }), 0, TOPE + 1.8, -5.6), at(cono(1.15, .8, '#ff5fa2', 8), 0, TOPE + 4.0, -5.6));
    {
      const pts = [], NP = 24; for (let i = 0; i <= NP; i++) { const k = i / NP, a = PI / 2 + k * PI * 3.5, r = 1.5 + .5 * k; pts.push(V(cos(a) * r, TOPE + 3.2 - 2.6 * k, -5.6 + sin(a) * r)); }
      pts.push(V(1.75, TOPE + .48, -4.1), V(.9, TOPE + .36, -3.0));
      g.add(M(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 44, .36, 7, false), '#ffd23e'), at(elip(.8, .12, .8, '#ffffff'), .6, TOPE + .22, -2.6));
    }
    for (let i = 0; i < 6; i++) g.add(at(caja(.42, .1, .9, ['#ff8fb1', '#ffd23e', '#3dc1c9', '#ff8a3c'][i % 4]), (i % 2 ? 1 : -1) * 2.1, TOPE + .1, .7 - (i >> 1) * 1.25));
    // botes salvavidas, banderita y la espuma de la proa
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) g.add(at(rot(K.cap(.42, 1.5, '#ff8a3c'), PI / 2), s * 3.3, dk + 1.95, -11.5 + i * 4.6), at(caja(.5, .1, 2.0, BL), s * 3.3, dk + 2.4, -11.5 + i * 4.6));
    g.add(at(cil(.05, .06, 1.8, BL, 5), 0, dk + .9, -18.2), at(caja(.05, .5, .8, CH), 0, dk + 1.5, -18.65));
    for (const s of [1, -1]) g.add(at(rot(elip(.5, .3, 2.6, '#ffffff', null, 0), 0, s * .22, 0), s * 1.5, .1, 17.6), at(rot(elip(.4, .2, 3.2, '#ffffff', null, 0), 0, s * .1, 0), s * 3.0, .06, 13.5), at(elip(.3, .12, 9, '#ffffff', null, 0), s * 3.55, .04, 2));
    // lucecitas: una guirnalda de proa a popa por encima del mástil y la chimenea, y las de las barandas
    {
      const ms = { glow: 1.7, noShadow: 1 }, hilo = [[0, dk + 1.4, 21], [0, TOPE + 3.5, 4.1], [0, TOPE + 4.3, -10.5], [0, dk + 1.6, -18.3]];
      for (let k = 1; k < hilo.length; k++) { const a = V(...hilo[k - 1]), q = V(...hilo[k]), n = Math.round(a.distanceTo(q) / 1.5); g.add(barra(hilo[k - 1], hilo[k], .025, '#3d4658')); for (let i = 1; i < n; i++) { const p = a.clone().lerp(q, i / n); g.add(at(bola(.19, LUZ, ms, 0), p.x, p.y - .14, p.z)); } }
      for (const s of [1, -1]) for (let i = 0; i < 12; i++) g.add(at(bola(.13, LUZ, ms, 0), s * 3.1, dk + 1.56, -16.5 + i * 2.5), at(bola(.12, LUZ, ms, 0), s * 2.95, dk + 2.96, -15.6 + i * 2.3));
    }
    const cu = funde(g), cr = new T.Group(); cu.scale.setScalar(ESC); cr.add(cu); cr.rotation.order = 'YXZ'; cr.userData.siempre = true; vivo.add(cr);
    const ru = ctx.ruta([[-90, 170], [-30, 168], [40, 170], [96, 166], [137, 141], [157, 100], [158, 40], [158, -30], [162, -70], [177, -98], [193, -78], [186, -40], [179, 10], [179, 70], [173, 112], [151, 162], [106, 191], [40, 197], [-30, 197], [-90, 197], [-113, 183]], true);
    const cola = estela(18, .55), VEL = 2.5, lug = { x: 0, z: 118, d: 24, az: PI, el: .12, dy: 6, n: 'El crucero', zona: 'Otros lugares' };
    anim(t => {
      const d = 250 + t * VEL, q = sobre(ru, d, 12); cr.position.set(q.x, -.05 + .07 * sin(t * .6), q.z); cr.rotation.set(.006 * sin(t * .5), q.ang, .012 * sin(t * .37)); cola(ru, d, 21, 4, 4.5, 13);
      // el lugar para la cámara lo sigue: mira desde la orilla de la isla hacia el barco
      lug.x = Math.max(-122, Math.min(122, q.x)); lug.z = Math.max(-110, Math.min(120, q.z)); lug.az = Math.atan2(lug.x - q.x, lug.z - q.z);
    });
    ctx.lugar('crucero', lug);
  }

  /* ====================== CIUDAD DE MÉXICO a lo lejos ======================
     Un islote al este: la columna del Ángel, la torre con antena, rascacielos de vidrio, el palacio blanco de cúpula dorada,
     la bandera y, detrás, los volcanes nevados. Todo quieto y en un par de mallas. Los ejes de la ciudad: z corre de norte a sur (de izquierda a derecha vista desde la isla). */
  const MX = 220, MZ = 38;
  {
    const g = new T.Group(), ORO = '#ffc93d', PIEDRA = '#efe6d2', claro = c => mix(c, '#ffffff', .5);
    // islote: playa, pasto y la plaza
    { const a = K.layer(10, 5, -1.4, .7, '#f3dfa6', .7); a.scale.set(3.5, 1, 5.6); const p = K.layer(10, 2, -1, 1.5, '#8fd46c', .6); p.scale.set(3.1, 1, 5.2); g.add(at(a, 6, 0, 0), at(p, 7, 0, 0), at(caja(15, .3, 58, '#e6dcc8'), -13, 1.45, 2)); }
    // rascacielos: cuerpo con franjas de piso más claras
    const torre = (x, z, w, d, h, c, paso = 3.4) => { g.add(at(K.box(w, h, d, c, { r: .05 }), x, 1.5 + h / 2, z)); for (let y = paso; y < h - 1; y += paso) g.add(at(caja(w + .12, .5, d + .12, claro(c)), x, 1.5 + y, z)); };
    // la torre alta y delgada con antena (norte)
    { const x = 0, z = -30, c = '#8fb9de'; torre(x, z, 9.5, 9.5, 19, c); torre(x, z, 7.4, 7.4, 31, c); torre(x, z, 5.4, 5.4, 39, c); g.add(at(K.box(3.6, 3, 3.6, '#f4f7fa', { r: .1 }), x, 1.5 + 40.5, z), at(cil(.5, .8, 8, '#e8edf2', 6), x, 1.5 + 46, z), at(cil(.14, .3, 6, '#f0564f', 5), x, 1.5 + 53, z), at(bola(.5, '#f0564f', null, 0), x, 1.5 + 56.2, z)); }
    // el palacio blanco con su cúpula naranja y dorada
    {
      const p = new T.Group();
      p.add(at(K.box(13, 8, 24, '#fffdf7', { r: .06 }), 0, 4, 0), at(K.box(10, 3, 15, '#fffdf7', { r: .1 }), .5, 9.5, 0), at(caja(14, .6, 25, PIEDRA), 0, .3, 0), at(caja(13.6, .5, 24.6, PIEDRA), 0, 8.1, 0));
      p.add(at(cil(5.6, 5.9, 2.2, '#fff6e6', 18), .5, 12, 0), at(M(new T.SphereGeometry(5.6, 20, 9, 0, PI * 2, 0, PI / 2).scale(1, 1.12, 1), '#f58a2a'), .5, 13.1, 0), at(M(new T.SphereGeometry(5.72, 20, 5, 0, PI * 2, 0, .72).scale(1, 1.12, 1), ORO), .5, 13.1, 0), at(cil(.5, .7, 1.4, ORO, 8), .5, 20, 0), at(bola(.8, ORO, null, 1), .5, 21.2, 0));
      for (const s of [1, -1]) p.add(at(cil(2.7, 2.9, 1, '#fff6e6', 12), .5, 11.4, s * 5), at(M(geo('cupch', () => new T.SphereGeometry(2.7, 12, 6, 0, PI * 2, 0, PI / 2)), '#f58a2a'), .5, 11.9, s * 5), at(K.box(5, 9.4, 5, '#fffdf7', { r: .08 }), -4.6, 4.7, s * 9.8));
      p.add(at(K.box(3, 9.6, 10, '#fffdf7', { r: .06 }), -6.4, 4.8, 0), at(caja(3.6, 1.4, 10.6, PIEDRA), -6.4, 10, 0)); for (let i = 0; i < 5; i++) p.add(at(cil(.5, .55, 7.4, '#fffdf7', 8), -8.4, 4.3, -4 + i * 2), at(caja(.5, 4.6, 1.1, '#3d5a7a'), -7.95, 4.6, -3 + Math.min(i, 3) * 2));
      for (const s of [1, -1]) for (let i = 0; i < 3; i++) p.add(at(caja(.3, 3.6, 1.3, '#3d5a7a'), -6.6, 4.6, s * (6.6 + i * 2.2)));
      g.add(at(p, -9, 1.5, -11));
    }
    // la columna con el ángel dorado
    {
      const a = new T.Group(), ms = { gloss: 1 };
      a.add(at(K.box(8.5, 1.4, 8.5, PIEDRA, { r: .1 }), 0, .7, 0), at(K.box(6.2, 1.2, 6.2, '#fff6e6', { r: .1 }), 0, 2, 0), at(K.box(4.2, 4.4, 4.2, '#fffaf0', { r: .08 }), 0, 4.8, 0), at(cil(1.3, 1.55, 21, '#fffaf0', 12), 0, 17.5, 0), at(K.box(3.6, 1.1, 3.6, '#fff6e6', { r: .15 }), 0, 28.5, 0), at(cil(1.2, 1.5, .9, ORO, 10, ms), 0, 29.5, 0));
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) a.add(at(bola(.75, '#b9c2cc', null, 1), sx * 2.6, 3.2, sz * 2.6));
      // el ángel: mira al oeste (hacia la isla), alas abiertas y una corona en alto
      a.add(at(cono(1.25, 3.6, ORO, 10, ms), 0, 31.7, 0), at(bola(.62, ORO, ms, 1), 0, 33.9, 0), at(rot(elip(.3, 1.0, .3, ORO, ms, 0), 0, 0, .7), -.8, 33.4, .5).rotateX(-.4), at(rot(K.torus(.5, .12, ORO, PI * 2, ms), PI / 2), -1.5, 34.5, .9));
      for (const s of [1, -1]) a.add(at(rot(elip(.22, 1.9, 1.0, ORO, ms, 1), s * -.5, 0, 0), .55, 33.4, s * 1.25), at(rot(elip(.2, 1.3, .7, ORO, ms, 1), s * -.95, 0, 0), .6, 32.5, s * 1.9));
      g.add(at(a, -13, 1.5, 6));
    }
    // rascacielos de vidrio de distintas alturas (centro-sur)
    torre(3, 15, 8, 8, 43, '#4a9fd4'); g.add(at(M(new T.ConeGeometry(5.66, 5, 4).rotateY(PI / 4), '#2f7fb8'), 3, 1.5 + 45.5, 15));
    { const c = '#56c2bb'; g.add(at(cil(4.4, 4.4, 35, c, 16), -5, 1.5 + 17.5, 24)); for (let y = 3.4; y < 34; y += 3.4) g.add(at(cil(4.48, 4.48, .5, claro(c), 16), -5, 1.5 + y, 24)); g.add(at(cil(3.2, 4.4, 2, claro(c), 16), -5, 1.5 + 36, 24), at(cil(.2, .3, 4, '#e8edf2', 5), -5, 1.5 + 39, 24)); }
    { const c = '#7fb2e3'; g.add(at(M(new T.CylinderGeometry(6, 6, 40, 3), c), 8, 1.5 + 20, 27), at(M(new T.CylinderGeometry(6.1, 6.1, .6, 3), '#f4f7fa'), 8, 1.5 + 40.2, 27)); for (let y = 4; y < 39; y += 4) g.add(at(M(geo('tri' + 1, () => new T.CylinderGeometry(6.08, 6.08, .5, 3)), claro(c)), 8, 1.5 + y, 27)); }
    torre(12, 6, 7, 7, 29, '#3b6ea8'); torre(12, 6, 5, 5, 35, '#3b6ea8'); torre(-2, 36, 5, 9, 26, '#35527f'); torre(9, 38, 11, 7, 17, '#6fb7e8'); torre(13, -14, 8, 8, 22, '#5aa9d6'); torre(10, -40, 9, 7, 14, '#79c2e6');
    /* GBM: torre de vidrio negro entre el palacio y la columna, con su corona negra y "GBM" enorme en blanco en las caras que miran a la isla
       (oeste, norte y sur), filos blancos y su vestíbulo. Negro y blanco, como su marca. */
    {
      const x = 3.8, z = -4.8, D = 10, W = 14, H = 41, NG = '#181a20', CO = '#0d0e12', BL2 = '#f4f6f8', y0 = 1.5;
      g.add(at(K.box(D + 1.4, 3.6, W + 1.4, '#2b313c', { r: .08 }), x, y0 + 1.8, z), at(caja(D + 1.9, .3, W + 1.9, BL2), x, y0 + 3.75, z));
      g.add(at(K.box(D, H, W, NG, { r: .03, gloss: 1 }), x, y0 + H / 2, z));
      for (let y = 6.9; y < H - 1; y += 3.3) g.add(at(caja(D + .12, .34, W + .12, '#323844'), x, y0 + y, z));
      for (const a of [1, -1]) for (const b of [1, -1]) g.add(at(caja(.3, H - 3.6, .3, BL2), x + a * D / 2, y0 + 3.6 + (H - 3.6) / 2, z + b * W / 2));
      // la corona con el nombre
      const yc = y0 + H + 3.9; g.add(at(K.box(D + .7, 7.6, W + .7, CO, { r: .04 }), x, yc, z), at(caja(D + 1.0, .36, W + 1.0, BL2), x, yc - 3.8, z), at(caja(D + 1.0, .36, W + 1.0, BL2), x, yc + 3.8, z));
      const lg = geo('gbm', () => letrasGBM(.1));
      const letrero = (s, px, pz, ry) => { const m = M(lg, '#ffffff'); m.scale.setScalar(s); m.rotation.y = ry; g.add(at(m, px, yc - .1, pz)); };
      letrero(3.55, x - (D + .7) / 2, z, -PI / 2); letrero(2.62, x, z - (W + .7) / 2, PI); letrero(2.62, x, z + (W + .7) / 2, 0);
      // en la azotea: cuarto de máquinas y antena
      g.add(at(K.box(4.4, 1.6, 5.4, '#2b313c', { r: .15 }), x + 1.2, yc + 4.8, z + 1.5), at(cil(.12, .2, 5, BL2, 5), x - 1.5, yc + 6.3, z - 3), at(bola(.3, '#f0564f', null, 0), x - 1.5, yc + 8.9, z - 3));
    }
    // la bandera tricolor (sur): verde junto al asta, blanco y rojo
    { const x = -14, z = 31, H = 31; g.add(at(K.box(4.6, 1.2, 4.6, PIEDRA, { r: .1 }), x, 2.1, z), at(cil(.42, .55, H, '#e8edf2', 8), x, 1.5 + H / 2, z), at(bola(.8, ORO, null, 1), x, 1.5 + H + .5, z)); ['#1f9d55', '#ffffff', '#e23b3b'].forEach((c, i) => g.add(at(M(telaGeo(16.5, 9.6, 1.3, i / 3, (i + 1) / 3, 5), c), x, 1.5 + H - 5.4, z + .4))); g.add(at(elip(.3, 1.55, 1.55, ESCUDO, null, 1), x - .45, 1.5 + H - 5.4, z + .4 + 8.25)); }
    // caserío de colores y árboles
    {
      const cs = ['#f6e2c0', '#f3b08f', '#ffd98a', '#f7c4d0', '#cfe3f2', '#e9dcc0', '#f2a07a'], rnd = ctx.rnd, lib = (x, z) => !([[0, -30, 8], [-9, -11, 16], [-13, 6, 7], [3, 15, 7], [-5, 24, 6.5], [8, 27, 8], [12, 6, 6], [-2, 36, 6.5], [9, 38, 8], [13, -14, 6.5], [10, -40, 7], [-14, 31, 4.5], [3.8, -4.8, 9.5]].some(q => hyp(x - q[0], z - q[1]) < q[2]));
      for (let i = 0, n = 0; i < 400 && n < 34; i++) { const x = -19 + rnd() * 40, z = -50 + rnd() * 98; if (!lib(x, z) || hyp((x - 7) / 31, z / 52) > .9) continue; const w = 3 + rnd() * 3, h = 3 + rnd() * (x > 0 ? 9 : 4.5), d = 3 + rnd() * 3; g.add(at(K.box(f1(w), f1(h), f1(d), cs[n % cs.length], { r: .08 }), x, 1.5 + h / 2, z), at(caja(f1(w + .2), .35, f1(d + .2), '#e2674a'), x, 1.5 + h, z)); n++; }
      for (let i = 0, n = 0; i < 300 && n < 18; i++) { const x = -22 + rnd() * 12, z = -46 + rnd() * 90; if (!lib(x, z) || Math.abs(x + 13) < 2.5) continue; const r = 1.5 + rnd() * 1.1; g.add(at(bola(f1(r), n % 2 ? '#4fb56c' : '#6cc56a', null, 1), x, 1.5 + r * 1.25, z), at(cil(.3, .36, 1.4, C.trunk, 5), x, 2.1, z)); n++; }
    }
    // los volcanes nevados, detrás: el de la derecha humea
    {
      const MONTE = '#8f8ab5', MONTE2 = '#7f7aa6', perf = (R, H) => [[R, -1], [R * .8, H * .07], [R * .56, H * .25], [R * .34, H * .5], [R * .18, H * .75], [R * .09, H * .92], [R * .045, H]];
      const monte = (x, z, R, H, c, yA, yB, sz = 1) => { const pf = perf(R, H), m = torno(pf, c, 24), n = M(nieveGeo(pf, yA, yB), '#ffffff'); m.scale.z = sz; n.scale.z = sz; g.add(at(m, x, 0, z), at(n, x, 0, z)); };
      monte(64, 16, 50, 56, MONTE, 27, 36); monte(52, -42, 30, 40, MONTE2, 21, 28, 1.25); monte(58, -62, 26, 33, MONTE, 19, 25, 1.2); monte(56, -22, 26, 35, MONTE2, 20, 26, 1.1);
      for (const [dx, dy, dz, r] of [[0, 2.5, 0, 2.6], [1.5, 6, 2.5, 3.4], [2, 10.5, 6, 4.3], [4, 14, 11, 3.6]]) g.add(at(bola(r, '#f4f4f6', null, 1), 64 + dx, 56 + dy, 16 + dz));
    }
    g.traverse(m => { if (m.isMesh) m.castShadow = false; });
    const f = funde(g, false, false); f.position.set(MX, 0, MZ); raiz.add(f);
    ctx.lugar('cdmx', { x: 124.5, z: 57, d: 48, az: -1.4, el: .08, dy: 13, n: 'Ciudad de México a lo lejos', zona: 'Otros lugares' });
    // la torre de GBM de cerca: Explorar no deja pasar el centro de la vista más allá de x = 126, así que la cámara se pone del otro lado de la torre
    // (al sureste), en la línea que va del centro de la vista a la torre, y la torre queda al frente con su cara sur y sus letras
    { const gx = MX + 3.8, gz = MZ - 4.8, F = { x: 126, z: -114 }, ux = gx - F.x, uz = gz - F.z, L = hyp(ux, uz), el = .19;
      ctx.lugar('gbm', { x: F.x, z: F.z, d: L + 60, az: Math.atan2(ux, uz), el, dy: 43.5 - 1 - L * sin(el), n: 'La torre de GBM', zona: 'Otros lugares' }); }
  }

  /* ====================== ESPAÑA a lo lejos: MADRID (y un poco de Barcelona) ======================
     Un islote al oeste, del otro lado de la isla respecto a Ciudad de México: ahí estudiaron los dos sus maestrías.
     Al frente (de sur a norte, de izquierda a derecha vista desde la isla): la graduación en la punta sur, la bandera, el Oso y el Madroño,
     la Cibeles con el Edificio Metrópolis detrás, la Puerta de Alcalá y el mosaico de colores de Barcelona; atrás, el Palacio Real,
     las torres inclinadas de Puerta de Europa con su obelisco dorado, las Cuatro Torres, la Sagrada Familia y la sierra nevada.
     Lo quieto va fundido y sin sombras (lo chico, aparte, solo de cerca); los graduados son seis mallas repetidas (cuatro cuerpos, brazos y birretes)
     que solo se mueven y dibujan de cerca, y las dos mantas son una sola malla.
     Ejes: +x mira a la isla (al este); z corre de norte a sur. */
  const EX = -218, EZ = -36;
  {
    const g = new T.Group(), rnd = ctx.rnd, Y0 = 1.5, PIEDRA = '#efe6d2', BLANCA = '#f8f4ea', CREMA = '#f1e6cf', GRANITO = '#cfcabf', PIZARRA = '#55606e', ORO = '#ffc93d', VENT = '#3d5a7a', GL = { gloss: 1 }, claro = c => mix(c, '#ffffff', .5);
    const conVC = ge => new T.Mesh(ge, mVC('n'));   // malla que ya trae sus colores en los vértices
    // islote: playa, pasto y el paseo de la orilla
    { const a = K.layer(10, 9, -1.4, .7, '#f3dfa6', .7); a.scale.set(4.0, 1, 6.6); const p = K.layer(10, 4, -1, Y0, '#8fd46c', .6); p.scale.set(3.6, 1, 6.2); const q = K.layer(10, 3, 1, Y0 + .12, '#e6dcc8', .35); q.scale.set(.85, 1, 4.6); g.add(at(a, -6, 0, 0), at(p, -7, 0, 0), at(q, 14, 0, -4)); }

    // la Puerta de Alcalá: tres arcos y dos puertas, columnas al frente, el ático con su frontón y sus estatuas; mira a la isla
    {
      const p = new T.Group(), H0 = 8.2, D = 3.0, sh = new T.Shape();
      const cuadra = (u0, u1, h) => { sh.lineTo(u0, 0); sh.lineTo(u0, h); sh.lineTo(u1, h); sh.lineTo(u1, 0); };
      const arco = (uc, r, h) => { sh.lineTo(uc - r, 0); sh.lineTo(uc - r, h); sh.absarc(uc, h, r, PI, 0, true); sh.lineTo(uc + r, 0); };
      sh.moveTo(-11, 0); cuadra(-9.7, -7.7, 3.8); arco(-4.6, 1.45, 3.6); arco(0, 1.75, 3.9); arco(4.6, 1.45, 3.6); cuadra(7.7, 9.7, 3.8); sh.lineTo(11, 0); sh.lineTo(11, H0); sh.lineTo(-11, H0); sh.closePath();
      const ge = new T.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 1, curveSegments: 10 }); ge.translate(0, 0, -D / 2); ge.rotateY(-PI / 2);
      p.add(M(ge, PIEDRA));
      // zócalos de granito, columnas pareadas al frente (pilastras en las orillas) y la clave de cada arco
      [[-10.35, 1.3], [-6.875, 1.65], [-2.425, 1.45], [2.425, 1.45], [6.875, 1.65], [10.35, 1.3]].forEach(([u, w], i) => {
        p.add(at(K.box(D + .5, 1.2, w + .3, GRANITO, { r: .1 }), 0, .6, u));
        if (i === 0 || i === 5) p.add(at(caja(.3, 6.4, w - .3, BLANCA), D / 2 + .15, 4.4, u));
        else for (const k of [-.42, .42]) p.add(at(cil(.27, .3, 6.2, BLANCA, 10), D / 2 + .45, 4.3, u + k), at(K.box(.75, .32, .75, BLANCA, { r: .2 }), D / 2 + .45, 7.55, u + k), at(K.box(.7, .3, .7, GRANITO, { r: .2 }), D / 2 + .45, 1.35, u + k));
      });
      for (const [u, h] of [[-4.6, 5.05], [0, 5.65], [4.6, 5.05]]) p.add(at(caja(D + .3, .7, .5, BLANCA), 0, h, u));
      // cornisa, ático, frontón, el escudo y las estatuas
      p.add(at(K.box(D + 1.9, .9, 22.6, CREMA, { r: .1 }), 0, 8.0, 0), at(K.box(D + 2.3, .4, 23.2, BLANCA, { r: .2 }), 0, 8.65, 0), at(K.box(2.6, 2.6, 8.4, PIEDRA, { r: .08 }), 0, 10.15, 0), at(caja(3.0, .3, 8.8, BLANCA), 0, 11.5, 0));
      { const s = new T.Shape(); s.moveTo(-4.7, 0); s.lineTo(4.7, 0); s.lineTo(0, 1.8); s.closePath(); const pg = new T.ExtrudeGeometry(s, { depth: 2.7, bevelEnabled: true, bevelThickness: .08, bevelSize: .1, bevelSegments: 1 }); pg.translate(0, 0, -1.35); pg.rotateY(-PI / 2); p.add(at(M(pg, BLANCA), 0, 11.65, 0)); }
      p.add(at(elip(.3, 1.0, .8, '#e3d2a8', null, 1), 1.3, 10.2, 0), at(bola(.3, ORO, GL, 0), 1.35, 11.25, 0)); for (const k of [1, -1]) p.add(at(rot(elip(.35, .4, .9, '#ebe1cd', null, 1), 0, 0, 0), 1.3, 9.75, k * 1.5));
      for (const u of [-10.2, -6.9, 6.9, 10.2]) p.add(at(K.box(1.0, .6, 1.0, PIEDRA, { r: .2 }), 0, 9.15, u), at(K.cap(.3, .7, '#e8dfcc'), 0, 9.95, u), at(bola(.25, '#e8dfcc', null, 0), 0, 10.7, u));
      // el jardín de la glorieta, con flores
      p.add(at(K.box(8, .24, 25.5, '#7fcf62', { r: .5 }), .3, .12, 0)); for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; p.add(at(bola(.2, ['#ff5a5a', '#ffd23e', '#ff8fb1', '#ffffff'][i % 4], null, 0), s * 3.4 + .3, .3, -12 + (i >> 1) * 1.85)); }
      g.add(at(p, 15, Y0, -20));
    }

    // la Cibeles: la diosa sentada en su carro, tirado por dos leones, en medio de su fuente
    {
      const c = new T.Group(), MAR = '#f2ebde', MAR2 = '#e1d6c0', AGUA = '#55c3ec';
      c.add(torno([[5.2, 0], [5.3, .45], [5.05, .9], [4.75, .95], [4.62, .5], [.001, .5]], PIEDRA, 28), at(cil(4.66, 4.66, .14, AGUA, 28), 0, .62, 0));
      c.add(torno([[3.3, .5], [3.1, 1.2], [2.8, 1.45], [.001, 1.5]], MAR2, 18));
      c.add(at(K.box(2.3, 1.2, 1.9, MAR, { r: .3 }), -.5, 2.05, 0), at(rot(elip(.5, .7, .9, MAR, null, 1), 0, 0, .4), .65, 2.3, 0));
      for (const s of [1, -1]) c.add(at(rot(cil(.85, .85, .22, MAR2, 14), PI / 2), -.5, 1.95, s * 1.05), at(rot(cil(.25, .25, .3, MAR, 8), PI / 2), -.5, 1.95, s * 1.12));
      c.add(at(elip(.62, .95, .6, MAR, null, 1), -.75, 3.35, 0), at(K.box(.9, .5, 1.0, MAR, { r: .4 }), -.3, 2.85, 0), at(bola(.34, MAR, null, 1), -.7, 4.5, 0), at(cil(.3, .34, .38, MAR2, 10), -.7, 4.92, 0));
      for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; c.add(at(caja(.12, .16, .12, MAR2), -.7 + cos(a) * .3, 5.15, sin(a) * .3)); }
      c.add(barra([-.25, 3.2, .55], [.2, 5.3, .7], .05, MAR2), at(bola(.1, MAR2, null, 0), .2, 5.35, .7));
      // los dos leones: melena más oscura, cabeza y hocico que salen de ella, orejas y la cola con su borla
      const MEL = '#d6c197';
      for (const s of [1, -1]) {
        const l = new T.Group(); l.add(at(elip(1.05, .5, .46, MAR, null, 1), 0, .95, 0), at(elip(.42, .64, .6, MEL, null, 1), .92, 1.4, 0), at(bola(.31, MAR, null, 1), 1.27, 1.46, 0), at(elip(.2, .15, .2, MAR, null, 0), 1.56, 1.36, 0), at(bola(.07, '#8a7a66', null, 0), 1.75, 1.42, 0));
        for (const k of [1, -1]) l.add(at(bola(.045, '#3a3530', null, 0), 1.5, 1.57, k * .13), at(bola(.1, MEL, null, 0), 1.12, 1.76, k * .21));
        for (const [dx, dz] of [[.6, .25], [.6, -.25], [-.6, .25], [-.6, -.25]]) l.add(at(cil(.16, .14, .8, MAR, 6), dx, .4, dz));
        l.add(barra([-1, 1.0, 0], [-1.45, 1.55, 0], .07, MAR), at(bola(.13, MEL, null, 0), -1.47, 1.58, 0)); c.add(at(l, 1.6, 1.5, s * .8));
      }
      // los chorros: arcos de agua que salen del borde y caen al estanque
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8, P = r => [cos(a) * r[0], r[1], sin(a) * r[0]], A = P([4.5, .95]), B = P([3.95, 1.85]), D = P([3.45, .7]); c.add(barra(A, B, .08, '#d2f2ff'), barra(B, D, .08, '#d2f2ff'), at(bola(.16, '#e8f9ff', null, 0), ...D)); }
      c.scale.setScalar(1.15); g.add(at(c, 18, Y0, 0));
    }

    // el Edificio Metrópolis: la rotonda con columnas, la cúpula negra con adornos dorados y la Victoria alada en la punta
    {
      const m = new T.Group(), FAC = '#f7f0e2', NEG = '#1f2128';
      for (const s of [1, -1]) {
        const w = new T.Group(); w.add(at(K.box(13, 11.2, 6, FAC, { r: .04 }), -6.5, 5.6, 0), at(K.box(13.2, 1.3, 6.2, PIZARRA, { r: .3 }), -6.5, 11.6, 0));
        for (let f = 0; f < 3; f++) for (let i = 0; i < 4; i++) w.add(at(caja(1.0, 1.6, 6.1, VENT), -4.2 - i * 2.4, 3.2 + f * 2.8, 0));
        w.rotation.y = s * .45; m.add(w);
      }
      m.add(at(cil(4, 4, 11.2, FAC, 20), 0, 5.6, 0), at(cil(4.35, 4.35, .3, CREMA, 20), 0, 7.4, 0), at(cil(4.45, 4.35, .5, CREMA, 20), 0, 11.1, 0));
      for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.6; m.add(at(cil(.22, .24, 3.4, BLANCA, 8), cos(a) * 4.15, 9.2, sin(a) * 4.15)); if (i < 8) m.add(at(caja(.2, 1.8, .85, VENT), cos(a + .16) * 3.98, 4.6, sin(a + .16) * 3.98).rotateY(-a - .16)); }
      m.add(at(cil(3.5, 3.6, 3.0, FAC, 20), 0, 12.85, 0), at(cil(3.8, 3.8, .35, CREMA, 20), 0, 14.45, 0));
      for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; m.add(at(cil(.16, .18, 2.6, BLANCA, 6), cos(a) * 3.62, 12.85, sin(a) * 3.62)); }
      const pf = [[3.55, 0], [3.5, 1.2], [3.15, 2.6], [2.45, 3.8], [1.5, 4.6], [.55, 5.0], [.001, 5.08]];
      m.add(at(torno(pf, NEG, 24, GL), 0, 14.6, 0));
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8, pts = pf.slice(0, 6).map(([r, y]) => V(cos(a) * (r + .05), 14.6 + y, sin(a) * (r + .05))); m.add(M(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 10, .09, 4), ORO, GL)); }
      m.add(at(rot(M(geo('metT1', () => new T.TorusGeometry(3.6, .13, 5, 32)), ORO, GL), PI / 2), 0, 14.7, 0), at(rot(M(geo('metT2', () => new T.TorusGeometry(3.2, .1, 5, 32)), ORO, GL), PI / 2), 0, 17.0, 0));
      m.add(at(cil(.75, .85, 1.3, NEG, 10, GL), 0, 20.25, 0), at(cil(.9, .9, .2, ORO, 10, GL), 0, 20.95, 0), at(cil(.45, .6, .6, ORO, 8, GL), 0, 21.35, 0));
      // la Victoria alada: de bronce oscuro, con las alas doradas abiertas y la corona de laurel en alto
      { const v = new T.Group(), BZ = '#4a3d30';
        v.add(at(cono(.5, 1.5, BZ, 10), 0, .75, 0), at(elip(.27, .42, .22, BZ, null, 1), 0, 1.55, 0), at(bola(.2, BZ, null, 1), 0, 2.12, 0));
        v.add(barra([.05, 1.75, .18], [.2, 2.85, .3], .07, BZ), barra([.05, 1.7, -.18], [.3, 1.2, -.35], .07, BZ), at(rot(K.torus(.24, .06, ORO, PI * 2, GL), PI / 2), .22, 3.0, .32));
        for (const s of [1, -1]) v.add(at(rot(elip(.08, 1.05, .45, ORO, GL, 1), s * .6, 0, -.3), -.28, 2.0, s * .55));
        m.add(at(v, 0, 21.65, 0)); }
      g.add(at(m, 5, Y0, 0));
    }

    // el Oso y el Madroño, en su pedestal
    {
      const o = new T.Group(), BR = '#6e4f34', BR2 = '#5a412b', HJ = '#4c8a4e';
      o.add(at(K.box(2.8, 1.6, 2.8, GRANITO, { r: .1 }), 0, .8, 0), at(K.box(3.2, .3, 3.2, PIEDRA, { r: .25 }), 0, 1.75, 0));
      o.add(at(cil(.2, .3, 3.2, BR2, 7), 0, 3.5, -.75), barra([0, 4.4, -.75], [.5, 5.3, -1.1], .12, BR2), barra([0, 4.6, -.75], [-.6, 5.4, -.9], .12, BR2));
      for (const [x, y, z, r] of [[0, 5.6, -.9, 1.0], [.75, 5.3, -1.3, .75], [-.8, 5.4, -1.1, .8], [.1, 6.35, -.85, .7], [.25, 5.15, -.25, .6]]) o.add(at(bola(r, HJ, null, 1), x, y, z));
      for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 4.95 + (i % 5) * .32; o.add(at(bola(.12, '#e23b3b', null, 0), cos(a) * (.85 + (i % 3) * .12), y + .25, -.9 + sin(a) * .75)); }
      // el oso, de pie, con las manos en el tronco y el hocico hacia los frutos
      o.add(at(rot(elip(.62, .95, .55, BR, null, 1), -.22), 0, 3.15, .45), at(bola(.42, BR, null, 1), 0, 4.22, .12), at(elip(.2, .16, .26, BR2, null, 1), 0, 4.16, -.24), at(bola(.065, '#1c1c21', null, 0), 0, 4.2, -.5));
      for (const k of [1, -1]) o.add(at(bola(.13, BR, null, 0), k * .29, 4.58, .2), at(bola(.04, '#1c1c21', null, 0), k * .15, 4.32, -.24), barra([k * .36, 3.75, .3], [k * .2, 4.25, -.5], .15, BR), at(bola(.17, BR2, null, 0), k * .2, 4.28, -.55), at(elip(.26, .5, .32, BR, null, 1), k * .3, 2.4, .5), at(elip(.18, .09, .3, BR2, null, 0), k * .3, 1.98, .38));
      o.rotation.y = .25; o.scale.setScalar(1.35); g.add(at(o, 20, Y0, 16));
    }

    // la bandera de España: roja, amarilla y roja, con su escudo cerca del asta
    {
      const x = 14, z = 36, H = 26, L = 13.5, HB = 9;
      g.add(at(K.box(4.2, 1.2, 4.2, PIEDRA, { r: .1 }), x, Y0 + .6, z), at(cil(.38, .5, H, '#e8edf2', 8), x, Y0 + H / 2, z), at(bola(.75, ORO, null, 1), x, Y0 + H + .5, z));
      const fl = new T.Group(); [['#c8102e', 0, .25], ['#f6c400', .25, .75], ['#c8102e', .75, 1]].forEach(([c, v0, v1], i) => fl.add(M(geo('bandE' + i, () => telaV(L, HB, 1.2, v0, v1, 6, 2)), c)));
      // el escudo (de juguete): cuartelado en rojo y blanco con marco dorado, la corona arriba y las dos columnas a los lados.
      // Sigue la ondulación de la tela (ola) y es un poco más grueso que ella, para verse igual por los dos lados
      const ola = u => { const n = 6, i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i, xa = q => 1.2 * q * sin(q * 7.5 + .25); return lerp(xa(i / n), xa((i + 1) / n), f); };
      const ue = HB / 2 / L, w = .9, xA = ola(ue - w / L), xB = ola(ue + w / L), xm = (xA + xB) / 2, th = Math.abs(ola(ue) - xm) * 2 + .3, ORE = '#e0ae2e';
      const es = new T.Group(); es.add(at(K.box(th, 2.2, 1.8, ORE, { r: .25 }), 0, 0, 0));
      [[.48, -.42, '#c8102e'], [.48, .42, '#f6f1e6'], [-.46, -.42, '#f6f1e6'], [-.46, .42, '#c8102e']].forEach(([y, z, c]) => es.add(at(caja(th + .1, .86, .74, c), 0, y, z)));
      es.add(at(elip(th / 2 + .1, .3, .24, '#2c55a8', null, 0), 0, 0, 0), at(K.box(th, .5, 1.5, ORE, { r: .2 }), 0, 1.38, 0), at(caja(th + .06, .14, 1.52, '#c8102e'), 0, 1.3, 0));
      for (const z of [-.55, 0, .55]) es.add(at(bola(.17, ORE, null, 0), 0, 1.76, z));
      es.rotation.y = Math.atan2(xB - xA, 2 * w); es.position.set(xm, -.1, ue * L); fl.add(es);
      for (const k of [1, -1]) { const z = ue * L + k * 1.35, xc = ola(z / L); fl.add(at(cil(.15, .15, 2.0, '#f3eee4', 8), xc, -.3, z), at(K.box(.44, .22, .44, ORE, { r: .3 }), xc, .78, z), at(K.box(.44, .22, .44, ORE, { r: .3 }), xc, -1.38, z), at(bola(.16, ORE, null, 0), xc, 1.0, z)); }
      fl.rotation.y = PI; g.add(at(fl, x, Y0 + H - 5.2, z - .4));
    }

    // el Palacio Real: basamento de granito, cuerpo blanco con pilastras y ventanas, balaustrada con estatuas; al centro, columnas, el reloj y la campana
    {
      const p = new T.Group(), L = 22, D = 13, PB = '#fbf8f0', fx = D / 2;
      p.add(at(K.box(D, 3.2, L, GRANITO, { r: .03 }), 0, 1.6, 0), at(K.box(D - .5, 7.0, L - .5, PB, { r: .03 }), 0, 6.7, 0), at(K.box(D + .3, .55, L + .3, CREMA, { r: .2 }), 0, 10.4, 0), at(K.box(D - .2, 1.0, L - .2, PB, { r: .1 }), 0, 11.15, 0), at(caja(D - 1, .3, L - 1, '#d9d3c7'), 0, 11.6, 0));
      for (const s of [1, -1]) p.add(at(K.box(D + .8, 11.6, 4.0, PB, { r: .03 }), 0, 5.8, s * (L / 2 - 2)), at(K.box(D + 1.0, .5, 4.2, CREMA, { r: .2 }), 0, 11.75, s * (L / 2 - 2)));
      const bahia = (z, xf) => { p.add(at(caja(.3, 1.7, 1.0, VENT), xf, 5.3, z), at(caja(.36, .25, 1.35, BLANCA), xf, 6.3, z), at(caja(.3, 1.4, .9, VENT), xf, 8.4, z), at(caja(.3, 1.6, 1.0, VENT), xf, 1.85, z), at(rot(cil(.5, .5, .3, VENT, 10), 0, 0, PI / 2), xf, 2.65, z)); };
      for (const z of [-6.2, -4.1, 4.1, 6.2]) bahia(z, fx - .2);
      for (const z of [-9, 9]) bahia(z, fx + .2);
      for (const z of [-7.15, -5.15, 5.15, 7.15]) p.add(at(caja(.3, 7.0, .4, '#f1eadb'), fx - .15, 6.7, z));
      // los otros tres lados también llevan sus ventanas (desde la graduación y desde arriba se ven)
      for (const z of [-6.2, -4.1, -2, 2, 4.1, 6.2]) bahia(z, -fx + .2);
      for (const z of [-9, 9]) bahia(z, -fx - .2);
      for (const sz of [1, -1]) for (const x of [-4.6, -1.55, 1.55, 4.6]) { const zf = sz * (L / 2 + .02); p.add(at(caja(1.0, 1.7, .3, VENT), x, 5.3, zf), at(caja(1.35, .25, .36, BLANCA), x, 6.3, zf), at(caja(.9, 1.4, .3, VENT), x, 8.4, zf), at(caja(1.0, 1.6, .3, VENT), x, 1.85, zf)); }
      // cuerpo central con columnas, el reloj y la campana
      p.add(at(K.box(1.6, 10.6, 7.6, PB, { r: .05 }), fx + .5, 5.3, 0), at(K.box(2.2, 2.0, 5.2, PB, { r: .1 }), fx - .2, 12.6, 0), at(K.box(2.6, .3, 5.6, CREMA, { r: .3 }), fx - .2, 13.7, 0));
      for (const z of [-2.7, -.9, .9, 2.7]) p.add(at(cil(.32, .34, 6.8, BLANCA, 10), fx + 1.65, 6.6, z), at(K.box(.8, .35, .8, BLANCA, { r: .2 }), fx + 1.65, 10.1, z));
      for (const z of [-1.8, 0, 1.8]) bahia(z, fx + 1.35);
      p.add(at(rot(cil(.72, .72, .15, '#ffffff', 18), 0, 0, PI / 2), fx + .95, 12.6, 0), at(rot(cil(.8, .8, .1, ORO, 18), 0, 0, PI / 2), fx + .9, 12.6, 0), at(caja(.06, .55, .08, '#2a2228'), fx + 1.05, 12.8, 0), at(rot(caja(.06, .42, .08, '#2a2228'), PI / 2.6), fx + 1.05, 12.55, .14));
      p.add(at(K.box(.5, 1.8, .4, PB, { r: .2 }), fx - .2, 14.75, -1), at(K.box(.5, 1.8, .4, PB, { r: .2 }), fx - .2, 14.75, 1), at(K.box(.6, .4, 2.6, PB, { r: .3 }), fx - .2, 15.8, 0), at(cono(.38, .6, ORO, 10, GL), fx - .2, 14.65, 0), at(bola(.12, ORO, null, 0), fx - .2, 16.15, 0));
      // estatuas en la balaustrada
      for (let i = 0; i < 11; i++) { const z = -L / 2 + 1 + i * (L - 2) / 10; p.add(at(K.cap(.2, .5, '#ece4d2'), fx - .25, 12.3, z), at(bola(.16, '#ece4d2', null, 0), fx - .25, 12.85, z)); }
      for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const x = -D / 2 + 1 + i * (D - 2) / 4; p.add(at(K.cap(.2, .5, '#ece4d2'), x, 12.3, s * (L / 2 - .3)), at(bola(.16, '#ece4d2', null, 0), x, 12.85, s * (L / 2 - .3))); }
      g.add(at(p, -1, Y0, 22));
    }

    // las torres inclinadas de Puerta de Europa (una hacia la otra) y el obelisco dorado que gira entre las dos
    {
      const kio = (z, s) => {
        const t = new T.Group(), H = 25, W = 7, D = 8;
        t.add(at(K.box(D, H, W, '#2f3b4c', { r: .02, gloss: 1 }), 0, H / 2, 0));
        for (let y = 3.1; y < H - .4; y += 3.1) t.add(at(caja(D + .1, .2, W + .1, '#c4ced9'), 0, y, 0));
        for (const a of [1, -1]) for (const b of [1, -1]) t.add(at(caja(.4, H, .4, '#e3e8ee'), a * D / 2, H / 2, b * W / 2));
        for (const k of [-1.75, 0, 1.75]) t.add(at(caja(.12, H, .12, '#8d99a8'), D / 2 + .03, H / 2, k));
        for (const b of [1, -1]) for (let i = 0; i < 4; i++) { const y = 1.2 + i * 6; t.add(barra([-D / 2 + .3, y, b * (W / 2 + .05)], [D / 2 - .3, y + 5.6, b * (W / 2 + .05)], .1, '#e3e8ee'), barra([D / 2 - .3, y, b * (W / 2 + .05)], [-D / 2 + .3, y + 5.6, b * (W / 2 + .05)], .1, '#e3e8ee')); }
        t.add(at(K.box(D - 1.4, 1.1, W - 1.4, '#e3e8ee', { r: .2 }), 0, H + .55, 0), at(caja(D + .3, .45, W + .3, '#e3e8ee'), 0, H + .1, 0));
        t.matrixAutoUpdate = false; t.matrix.makeShear(0, 0, 0, s * Math.tan(.26), 0, 0).setPosition(-15, Y0, z); g.add(t);
      };
      kio(-6, 1); kio(18, -1);
      g.add(at(K.box(3.2, 1.0, 3.2, GRANITO, { r: .15 }), -15, Y0 + .5, 6)); for (let i = 0; i < 16; i++) g.add(at(rot(K.box(1.5 - i * .05, 1.05, .55, '#e8b84a', { r: .2, gloss: 1 }), 0, i * .32, 0), -15, Y0 + 1.5 + i * 1.0, 6));
    }

    // las Cuatro Torres (de sur a norte): la de la lente, la de cristal con su jardín arriba, la de tres lóbulos y la del arco
    {
      const X = -31, bandas = (x, z, H, w, d, c) => { for (let y = 3.3; y < H - .5; y += 3.3) g.add(at(caja(w, .3, d, c), x, Y0 + y, z)); };
      // la del arco: vidrio entre dos núcleos blancos y el gran marco vacío arriba
      { const z = -34, W = 10, D = 6, H = 50, Hv = 40, BL2 = '#eef1f4', VD = '#6d93ba';
        for (const s of [1, -1]) g.add(at(K.box(D, H, 1.8, BL2, { r: .06 }), X, Y0 + H / 2, z + s * (W / 2 - .9)));
        g.add(at(K.box(D - .6, Hv, W - 3.5, VD, { r: .03, gloss: 1 }), X, Y0 + Hv / 2, z), at(K.box(D, 2.4, W, BL2, { r: .1 }), X, Y0 + H - 1.2, z), at(caja(D - .4, .5, W - 3.4, BL2), X, Y0 + Hv + .25, z));
        bandas(X, z, Hv, D - .45, W - 3.5, claro(VD)); }
      // la de tres lóbulos, de vidrio verdoso, con su corona
      { const z = -24, H = 46, c = '#6c9092';
        for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + PI / 6, x = X + cos(a) * 1.8, zz = z + sin(a) * 1.8; g.add(at(cil(3, 3, H, c, 16, GL), x, Y0 + H / 2, zz)); for (let y = 3.8; y < H - .5; y += 3.8) g.add(at(cil(3.07, 3.07, .32, '#b9cfd0', 16), x, Y0 + y, zz)); }
        g.add(at(cil(5.0, 4.4, 3.4, '#d7e2e2', 24), X, Y0 + H + 1.7, z), at(cil(4.4, 4.4, .2, '#55707a', 24), X, Y0 + H + 3.35, z)); }
      // la de cristal: prisma facetado azul claro y, arriba, su jardín
      { const z = -14, H = 52, c = '#9fd3ea';
        g.add(at(M(geo('cristal', () => { const q = new T.CylinderGeometry(4.0, 4.6, H, 8).toNonIndexed(); q.computeVertexNormals(); return q; }), c, GL), X, Y0 + H / 2, z));
        for (let y = 3.3; y < H - 3.6; y += 3.3) g.add(at(M(geo('crB' + y.toFixed(1), () => { const r = 4.6 - .6 * y / H + .06, q = new T.CylinderGeometry(r, r, .3, 8).toNonIndexed(); q.computeVertexNormals(); return q; }), '#d4eef8'), X, Y0 + y, z));
        g.add(at(cil(4.02, 4.04, 3.4, '#cdf3ff', 8, GL), X, Y0 + H + 1.7, z)); for (const [dx, dz] of [[1, 1], [-1.2, .5], [.3, -1.3]]) g.add(at(bola(1.0, '#5fb85a', null, 1), X + dx, Y0 + H + 3.4, z + dz)); }
      // la de la lente: cuadrada abajo y, al subir, dos caras curvas que se juntan en punta
      { const z = -4, H = 48, NA = 32, NY = 12, R = 6.11, cuad = a => 4.5 / Math.max(Math.abs(cos(a)), Math.abs(sin(a)));
        const len = a => { let lo = 0, hi = 6; for (let i = 0; i < 22; i++) { const r = (lo + hi) / 2, x = cos(a) * r, zz = sin(a) * r, w = Math.sqrt(Math.max(0, R * R - zz * zz)) - (R - 2.6); if (Math.abs(x) <= w && Math.abs(zz) < 5) lo = r; else hi = r; } return lo; };
        const rad = (a, k) => lerp(cuad(a), len(a), ss(0, 1, k)), pos = [], idx = [], bp = [], bi = [];
        for (let j = 0; j <= NY; j++) for (let i = 0; i < NA; i++) { const a = i / NA * PI * 2, r = rad(a, j / NY); pos.push(cos(a) * r, j / NY * H, sin(a) * r); }
        for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { const A = j * NA + i, B = j * NA + (i + 1) % NA; idx.push(A, A + NA, B, B, A + NA, B + NA); }
        const c0 = pos.length / 3; pos.push(0, H, 0); for (let i = 0; i < NA; i++) idx.push(NY * NA + i, c0, NY * NA + (i + 1) % NA);
        for (let y = 3.2; y < H - .5; y += 3.2) { const b = bp.length / 3; for (const yy of [y, y + .3]) for (let i = 0; i < NA; i++) { const a = i / NA * PI * 2, r = rad(a, yy / H) + .07; bp.push(cos(a) * r, yy, sin(a) * r); } for (let i = 0; i < NA; i++) { const A = b + i, B = b + (i + 1) % NA; bi.push(A, A + NA, B, B, A + NA, B + NA); } }
        g.add(at(M(mkGeo(pos, idx), '#5d86b5', GL), X, Y0, z), at(M(mkGeo(bp, bi), '#b6cbe0'), X, Y0, z), at(K.box(4, 1.2, 6, '#dfe6ee', { r: .3 }), X, Y0 + H + .4, z)); }
    }

    // la Sagrada Familia (Barcelona): la nave, las torres de las fachadas con sus remates de colores, las de los evangelistas, la de María con su estrella y la central con su cruz
    {
      const s = new T.Group(), AR = '#d8bf92', AR2 = '#c5a87b', OSC = '#6d5a45', COL = ['#e8434f', '#ffd23e', '#ff8a3c', '#39b97a', '#ffffff', '#3dc1c9', '#b06be0'];
      s.add(at(K.box(14, 9, 9, AR, { r: .05 }), 0, 4.5, 0), at(K.box(14.4, .6, 9.4, AR2, { r: .3 }), 0, 9.3, 0), at(K.box(10, 2.2, 5, AR, { r: .2 }), -1, 10.6, 0));
      for (let i = 0; i < 5; i++) for (const sz of [1, -1]) s.add(at(caja(1.1, 4.4, .2, OSC), -5 + i * 2.4, 5.2, sz * 4.52), at(rot(cil(.55, .55, .2, OSC, 10), PI / 2), -5 + i * 2.4, 7.4, sz * 4.52));
      // la fachada que mira a la isla: tres portales y su frontón puntiagudo
      for (const z of [-2.6, 0, 2.6]) s.add(at(caja(.2, z ? 3.6 : 4.4, 1.6, OSC), 7.02, z ? 1.8 : 2.2, z), at(rot(cil(.8, .8, .2, OSC, 10), 0, 0, PI / 2), 7.02, z ? 3.6 : 4.4, z));
      { const sh = new T.Shape(); sh.moveTo(-3.6, 0); sh.lineTo(3.6, 0); sh.lineTo(0, 5.5); sh.closePath(); const pg = new T.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); pg.rotateY(PI / 2); s.add(at(M(pg, AR2), 6.4, 9, 0)); }
      const cc = i => COL[(Math.round(i) % COL.length + COL.length) % COL.length];
      const remate = (x, y, z, r, k) => { s.add(at(bola(r * .5, cc(k), null, 1), x, y + r * .3, z), at(cono(r * .36, r * 1.1, cc(k + 1), 8), x, y + r * 1.1, z)); for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + k; s.add(at(bola(r * .2, cc(k + 2 + i), null, 0), x + cos(a) * r * .5, y + r * .55, z + sin(a) * r * .5)); } s.add(at(caja(r * .12, r * .7, r * .12, '#ffffff'), x, y + r * 1.95, z), at(caja(r * .45, r * .12, r * .12, '#ffffff'), x, y + r * 2.05, z)); };
      const aguja = (x, z, h, r, k) => { s.add(at(torno([[r, 0], [r * 1.02, h * .5], [r * .94, h * .66], [r * .76, h * .8], [r * .5, h * .9], [r * .24, h * .97], [.001, h]], AR, 10), x, 0, z)); for (let i = 0; i < 4; i++) s.add(at(caja(.2, .9, r * .5, OSC), x + r * .95, h * (.5 + i * .09), z)); remate(x, h - .2, z, r, k); };
      [[-4.4, 23.5], [-1.5, 26.5], [1.5, 26.5], [4.4, 23.5]].forEach(([z, h], i) => { aguja(6.2, z, h, 1.15, i); aguja(-6.2, z, h - 1.5, 1.1, i + 3); });
      [[2.4, 2.4], [2.4, -2.4], [-2.4, 2.4], [-2.4, -2.4]].forEach(([x, z], i) => aguja(x, z, 29, 1.25, 2 + i * 2));
      aguja(-4.6, 0, 31, 1.4, 5); s.add(at(M(geo('estrMaria', () => { const q = ctx.estrellaGeo(1.1, .3); q.rotateY(PI / 2); return q; }), '#fff3b0', GL), -4.6, 33.2, 0));
      s.add(at(torno([[1.9, 0], [1.95, 17], [1.8, 23], [1.45, 29], [.95, 34], [.45, 37], [.001, 38.4]], AR, 12), 0, 0, 0));
      s.add(at(caja(.42, 3.4, .42, '#ffffff'), 0, 39.6, 0), at(caja(2.4, .42, .42, '#ffffff'), 0, 40.1, 0), at(caja(.42, .42, 2.4, '#ffffff'), 0, 40.1, 0)); for (const [dx, dy, dz] of [[1.25, 0, 0], [-1.25, 0, 0], [0, 0, 1.25], [0, 0, -1.25], [0, 1.75, 0]]) s.add(at(bola(.32, ORO, GL, 0), dx, 40.1 + dy, dz));
      // pináculos con frutas de colores sobre la nave
      for (const sz of [1, -1]) for (let i = 0; i < 4; i++) { const x = -5 + i * 3; s.add(at(cil(.22, .3, 1.6, AR2, 6), x, 10.4, sz * 4.4)); for (let k = 0; k < 4; k++) s.add(at(bola(.3, COL[(i + k + (sz > 0 ? 0 : 3)) % COL.length], null, 0), x + cos(k * 1.6) * .25, 11.4 + (k === 3 ? .35 : 0), sz * 4.4 + sin(k * 1.6) * .25)); }
      s.traverse(m => { m.userData.lejos = 1; });   // sus remates de colores se ven aun desde muy lejos: no van con los detalles de cerca
      g.add(at(s, -2, Y0, -47));
    }

    // trencadís de Barcelona: la banca ondulada de mosaico y la salamandra de colores en su escalinata
    {
      const tes = [], base = [], N = 40, L = 13, perf = [[-.55, 0], [-.62, .72], [-.48, 1.15], [-.15, 1.32], [.18, 1.18], [.28, .82], [.3, .58], [.62, .54], [.66, .02]];
      const ruta = i => { const zz = -L / 2 + L * i / N, x = 1.1 * sin(zz * PI * 2 / 6.2), dx = 1.1 * cos(zz * PI * 2 / 6.2) * PI * 2 / 6.2, l = Math.hypot(dx, 1); return { x, z: zz, nx: 1 / l, nz: -dx / l }; };
      const pt = (i, j, enc = 0) => { const r = ruta(i), [u, v] = perf[j]; return [r.x + r.nx * (u + enc * Math.sign(u || 1)), v + enc, r.z + r.nz * (u + enc * Math.sign(u || 1))]; };
      const c = new T.Color();
      for (let i = 0; i < N; i++) for (let j = 0; j < perf.length - 1; j++) {
        const a = pt(i, j), b = pt(i + 1, j), d = pt(i, j + 1), e = pt(i + 1, j + 1); base.push(...a, ...b, ...d, ...d, ...b, ...e);
        // la tesela: el mismo cuadro un poco más chico y apenas por fuera, para que se vea la junta blanca
        const ce = [0, 1, 2].map(k => (a[k] + b[k] + d[k] + e[k]) / 4), en = q => q.map((v, k) => ce[k] + (v - ce[k]) * .8), A = en(pt(i, j, .015)), B = en(pt(i + 1, j, .015)), Dd = en(pt(i, j + 1, .015)), E = en(pt(i + 1, j + 1, .015));
        tes.push([...A, ...B, ...Dd, ...Dd, ...B, ...E]);
      }
      const gb = new T.BufferGeometry(); gb.setAttribute('position', new T.Float32BufferAttribute(base, 3)); gb.computeVertexNormals();
      const tp = [], tc = []; tes.forEach(q => { c.set(TESELAS[Math.floor(rnd() * TESELAS.length)]); tp.push(...q); for (let k = 0; k < 6; k++) tc.push(c.r, c.g, c.b); });
      const gt = new T.BufferGeometry(); gt.setAttribute('position', new T.Float32BufferAttribute(tp, 3)); gt.setAttribute('color', new T.Float32BufferAttribute(tc, 3)); gt.computeVertexNormals();
      const banca = new T.Group(); banca.add(M(gb, '#fbf7ee'), conVC(gt)); banca.rotation.y = .12; g.add(at(banca, 13, Y0 + .1, -41));
      // la salamandra
      const sa = new T.Group(), pz = (ge, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => { const m = conVC(mosaico(ge, rnd)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); sa.add(m); };
      const esf = new T.SphereGeometry(1, 12, 8);
      pz(esf, 0, .55, 0, 1.25, .5, .62); pz(esf, 1.25, .72, 0, .6, .42, .5, 0, 0, -.2); pz(new T.ConeGeometry(.45, 2.0, 8), -1.9, .55, 0, 1, 1, 1, 0, 0, PI / 2 - .15);
      for (const [x, s2] of [[.65, 1], [.65, -1], [-.6, 1], [-.6, -1]]) pz(esf, x, .25, s2 * .55, .22, .3, .22);
      for (const k of [1, -1]) sa.add(at(bola(.09, '#1c1c21', null, 0), 1.6, .92, k * .22));
      sa.scale.setScalar(1.3); sa.rotation.y = .3;
      const esc = new T.Group(); esc.add(at(K.box(4.6, .5, 3.6, PIEDRA, { r: .15 }), 0, .25, 0), at(K.box(3.6, .5, 2.8, PIEDRA, { r: .15 }), -.3, .75, 0), at(sa, -.2, 1.0, 0)); g.add(at(esc, 7.5, Y0, -33.5));
    }

    // la sierra nevada, detrás
    {
      const perfS = (R, H) => [[R, -1], [R * .82, H * .1], [R * .6, H * .32], [R * .4, H * .58], [R * .24, H * .8], [R * .12, H * .94], [R * .05, H]];
      const monte = (x, z, R, H, c, yA, yB, sz = 1) => { const pf = perfS(R, H), m = torno(pf, c, 24), n = M(nieveGeo(pf, yA, yB), '#ffffff'); m.scale.z = sz; n.scale.z = sz; g.add(at(m, x, 0, z), at(n, x, 0, z)); };
      monte(-76, -40, 40, 36, '#8d9bc6', 25, 30, 1.25); monte(-70, 6, 32, 28, '#8190bd', 19, 23, 1.3); monte(-80, 40, 34, 31, '#8d9bc6', 22, 26, 1.2); monte(-92, -8, 36, 40, '#8190bd', 28, 33, 1.1);
    }

    // el caserío de Madrid (fachadas color crema, ocre y teja; techos de pizarra o de teja, y alguna torre con su chapitel) y los árboles
    {
      const cs = ['#f3dcb0', '#ecc79a', '#f6ead2', '#e8a27a', '#fff3df', '#e9cfa6', '#f2b892', '#efe2c4'];
      const OC = [[15, -32, 5], [15, -20, 6.5], [15, -8, 5], [18, 0, 7], [5, 0, 9.5], [-3, 5.5, 6.5], [-3, -5.5, 6.5], [20, 16, 4.5], [14, 36, 3.5], [-1, 13, 8], [-1, 22, 8], [-1, 31, 8], [1, 46, 10], [-8, 49, 7.5],
        [-15, -6, 6.5], [-15, 6, 6], [-15, 18, 6.5], [-31, -34, 6.5], [-31, -24, 6], [-31, -14, 6], [-31, -4, 6.5], [-2, -47, 10.5], [12, -41, 7.5], [7.5, -33.5, 4], [-12, 47, 7], [-21, 51, 6]];
      const lib = (x, z, r = 0) => !OC.some(q => hyp(x - q[0], z - q[1]) < q[2] + r), dentro = (x, z, k) => ((x + 7) / 36) ** 2 + (z / 62) ** 2 < k;
      for (let i = 0, n = 0; i < 600 && n < 34; i++) {
        const x = -44 + rnd() * 52, z = -58 + rnd() * 116; if (!dentro(x, z, .8) || !lib(x, z, 1.5) || x > 7) continue;
        const w = 3 + rnd() * 3, h = 3 + rnd() * (x < -12 ? 9 : 4.5), d = 3 + rnd() * 3, c = cs[n % cs.length], piz = n % 3 !== 1;
        g.add(at(K.box(f1(w), f1(h), f1(d), c, { r: .08 }), x, Y0 + h / 2, z), piz ? at(K.box(f1(w + .2), .9, f1(d + .2), PIZARRA, { r: .4 }), x, Y0 + h + .3, z) : at(caja(f1(w + .2), .35, f1(d + .2), '#e2674a'), x, Y0 + h, z));
        if (n % 7 === 3) g.add(at(caja(1.6, 2.2, 1.6, c), x + w / 2 - .8, Y0 + h + 1.1, z + d / 2 - .8), at(rot(cono(1.3, 3.2, PIZARRA, 4), 0, PI / 4, 0), x + w / 2 - .8, Y0 + h + 3.8, z + d / 2 - .8), at(bola(.18, ORO, null, 0), x + w / 2 - .8, Y0 + h + 5.5, z + d / 2 - .8));
        OC.push([x, z, Math.max(w, d) * .6]); n++;
      }
      for (let i = 0, n = 0; i < 500 && n < 26; i++) { const x = -46 + rnd() * 74, z = -58 + rnd() * 116; if (!dentro(x, z, .86) || !lib(x, z, .8)) continue; const r = 1.3 + rnd() * 1.0; g.add(at(bola(f1(r), n % 2 ? '#4fb56c' : '#6cc56a', null, 1), x, Y0 + r * 1.25, z), at(cil(.3, .36, 1.4, C.trunk, 5), x, Y0 + .6, z)); OC.push([x, z, r * .8]); n++; }
    }

    /* ---------- la graduación, en la punta sur ----------
       Miran hacia el oeste-suroeste, que es donde se pone la cámara de Explorar para verla de cerca (desde ahí se ve la isla al fondo);
       las dos mantas, detrás de ellos, se leen por los dos lados. */
    const GLc = { x: 1, z: 46 }, GW = { x: EX + GLc.x, z: EZ + GLc.z }, FOC = { x: -126, z: GW.z - 22 }, gux = GW.x - FOC.x, guz = GW.z - FOC.z, gL = hyp(gux, guz), GA = Math.atan2(gux, guz), GY = Y0 + .3;
    const ALUM = [[-6.0, -1.3, 1], [-3.1, -1.4, 0], [-.2, -1.2, 3], [2.8, -1.4, 4], [5.8, -1.3, 5], [-6.9, 1.4, 0], [-4.5, 1.6, 2], [-1.6, 1.5, 1], [1.3, 1.6, 0], [4.3, 1.5, 3]];   // variante 4 y 5: ver «los graduados»
    {
      const s = new T.Group(); s.add(at(K.box(16.5, .3, 11.5, '#7fcf62', { r: .15 }), 0, Y0 + .15, 0), at(K.box(16.5, .7, .8, '#4fae5a', { r: .4 }), 0, Y0 + .5, -5.4));
      for (const x of [-8, 0, 8]) s.add(at(cil(.12, .14, 6.6, '#fffaf0', 8), x, GY + 3.3, -4.6), at(bola(.24, ORO, GL, 0), x, GY + 6.7, -4.6));
      for (const x of [-7.6, 7.6]) s.add(at(cil(.5, .38, .7, '#e2674a', 10), x, GY + .35, 4.6), at(bola(.55, '#ff8fb1', null, 1), x, GY + .95, 4.6));
      for (const [x, z] of ALUM) s.add(at(elip(.62, .02, .5, '#62b04e', null, 1), x, GY + .01, z));
      s.rotation.y = GA; g.add(at(s, GLc.x, 0, GLc.z));
    }

    // lo chico (flores, estatuas, frutos, remates, adornos) va fundido aparte y solo se dibuja de cerca: desde la isla mide un par de puntos
    g.updateMatrixWorld(true);
    const gd = new T.Group(), sv = new T.Vector3(), chicos = [], torcido = m => { for (let p = m.parent; p && p !== g; p = p.parent) if (!p.matrixAutoUpdate) return true; return false; };
    g.traverse(m => { if (!m.isMesh) return; m.castShadow = false; const ge = m.geometry; if (!ge.boundingSphere) ge.computeBoundingSphere(); m.matrixWorld.decompose(V(), new T.Quaternion(), sv); if (ge.boundingSphere.radius * Math.max(sv.x, sv.y, sv.z) < .8 && !m.userData.lejos && !torcido(m)) chicos.push(m); });
    for (const m of chicos) { m.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.parent.remove(m); gd.add(m); }
    const f = funde(g, false, false), fd = funde(gd, false, false); f.position.set(EX, 0, EZ); fd.position.set(EX, 0, EZ); raiz.add(f, fd);
    let dMad = 1e9; f.children[0].onBeforeRender = (r, s, cam) => { dMad = cam.position.distanceTo(f.position); };
    anim(() => { const v = dMad < 235; if (fd.visible !== v) fd.visible = v; });

    // las mantas "Summa Cum Laude" y "Magna Cum Laude": una tela de dos caras con el texto al derecho por los dos lados
    {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d'), tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
      const estrella = (cx, cy, R, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 - PI / 2, q = i % 2 ? R * .45 : R; x[i ? 'lineTo' : 'moveTo'](cx + cos(a) * q, cy + sin(a) * q); } x.closePath(); x.fill(); };
      const pinta = () => {
        [['Summa Cum Laude', '#8c1d32', 0], ['Magna Cum Laude', '#1f3566', 128]].forEach(([txt, fondo, y0]) => {
          x.fillStyle = fondo; x.fillRect(0, y0, 512, 128); x.strokeStyle = '#ffc93d'; x.lineWidth = 6; x.strokeRect(8, y0 + 8, 496, 112); x.lineWidth = 2; x.strokeRect(17, y0 + 17, 478, 94);
          let sz = 70; do { sz -= 2; x.font = `700 ${sz}px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; } while (x.measureText(txt).width > 392 && sz > 24);
          x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffe7a3'; x.fillText(txt, 256, y0 + 67); estrella(46, y0 + 64, 15, '#ffc93d'); estrella(466, y0 + 64, 15, '#ffc93d');
        });
        tx.needsUpdate = true;
      };
      pinta(); if (document.fonts && document.fonts.load) document.fonts.load('700 60px Fredoka').then(pinta).catch(() => { });
      const pos = [], uv = [], nor = [], idx = [], NB = 8, HB = 1.85, top = GY + 6.1;
      [[-7.75, -.25, .5], [.25, 7.75, 0]].forEach(([x0, x1, v0]) => {
        for (const cara of [1, -1]) {
          const b = pos.length / 3;
          for (let i = 0; i <= NB; i++) { const k = i / NB, xx = lerp(x0, x1, k), zz = -4.6 + .1 * sin(k * PI) + .06 * sin(k * PI * 3), u = cara > 0 ? k : 1 - k, cw = .03 * cara; pos.push(xx, top - HB, zz + cw, xx, top, zz + cw); uv.push(u, v0, u, v0 + .5); nor.push(0, 0, cara, 0, 0, cara); if (i) { const q = b + i * 2; cara > 0 ? idx.push(q - 2, q, q - 1, q - 1, q, q + 1) : idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }
        }
      });
      const gm = mkGeo(pos, idx, nor); gm.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      const manta = new T.Mesh(gm, new T.MeshStandardMaterial({ map: tx, roughness: .8, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: .22 }));
      manta.castShadow = manta.receiveShadow = false; manta.position.set(GW.x, 0, GW.z); manta.rotation.y = GA; raiz.add(manta);
    }

    // los graduados: toga negra, beca de color y birrete. Cada tanto levantan los brazos, brincan, lanzan los birretes al aire y los atrapan
    {
      const TOGA = '#1c1d24', S = 1.45;
      const toga = beca => {
        const s = new T.Group();
        s.add(torno([[.46, 0], [.44, .3], [.39, .75], [.34, 1.1], [.31, 1.28], [.14, 1.36], [.001, 1.38]], TOGA, 14), at(elip(.36, .2, .27, TOGA, null, 1), 0, 1.27, 0));
        for (const k of [1, -1]) s.add(at(rot(caja(.11, .62, .05, beca), 0, 0, -k * .3), k * .12, 1.06, .36), at(elip(.11, .07, .17, '#2a2228', null, 0), k * .15, .05, .2));
        s.add(at(rot(K.torus(.2, .04, '#f6efe0'), PI / 2), 0, 1.38, .02)); return s;
      };
      const cuerpo = (piel, pelo, largo, beca) => {
        const s = toga(beca);
        s.add(at(bola(.33, piel, null, 1), 0, 1.68, 0), at(elip(.345, .25, .35, pelo, null, 1), 0, 1.79, -.04));
        if (largo) s.add(at(K.box(.58, .62, .22, pelo, { r: .4 }), 0, 1.5, -.22));
        for (const k of [1, -1]) s.add(at(bola(.045, '#2a2228', null, 0), k * .12, 1.7, .3));
        s.add(at(rot(K.torus(.08, .022, '#a05a48', PI), 0, 0, PI), 0, 1.6, .325));
        return funde(s).children[0];
      };
      const VAR = [['#e3ad80', '#2b2118', false, '#ff8a3c'], ['#f2c9a0', '#4a2f1d', true, '#2f7fd6'], ['#c98d62', '#15151a', false, '#39b97a'], ['#f7d9bc', '#7a4a22', true, '#e8554e']];
      const brazo = (() => { const s = new T.Group(); s.add(at(cil(.12, .19, .56, TOGA, 8), 0, -.28, 0), at(bola(.1, '#e3ad80', null, 0), 0, -.62, 0)); return funde(s).children[0]; })();
      const gorro = (() => { const s = new T.Group(); s.add(at(cil(.3, .33, .2, TOGA, 12), 0, .1, 0), at(rot(caja(.8, .05, .8, TOGA), 0, PI / 4, 0), 0, .22, 0), at(bola(.045, ORO, null, 0), 0, .26, 0), barra([0, .25, 0], [.4, .25, .2], .02, ORO), at(cil(.025, .025, .28, ORO, 5), .4, .12, .2), at(bola(.05, ORO, null, 0), .4, -.03, .2)); return funde(s).children[0]; })();
      const gr = new T.Group(); gr.userData.siempre = true; vivo.add(gr);
      // dos de ellos son Lucho y Yorka, con la cara de su ficha: los lentes y el copete de él, el pelo largo y las argollas doradas de ella.
      // Van en la fila de atrás, sin nada que los distinga de lejos (es un secreto: no se anuncian en ninguna parte)
      const ellos = [['lucho', '#2f7fd6'], ['yorka', '#e8554e']].map(([quien, beca]) => {
        const f = FIG.make(K, quien); f.anim(0, false); const h = f.fig.head; h.removeFromParent(); h.position.set(0, 1.68, 0); h.rotation.set(0, 0, 0); h.scale.setScalar(.33 / .43);
        const s = toga(beca); s.add(h); const q = funde(s); q.matrixAutoUpdate = false; gr.add(q); return q;
      });
      const im = (m0, n) => { const q = new T.InstancedMesh(m0.geometry, m0.material, n); q.castShadow = q.receiveShadow = false; q.boundingSphere = new T.Sphere(V(GW.x, 6, GW.z), 13); q.boundingBox = new T.Box3(V(GW.x - 10, 0, GW.z - 10), V(GW.x + 10, 13, GW.z + 10)); gr.add(q); return q; };
      const cuerpos = VAR.map((v, k) => im(cuerpo(...v), ALUM.filter(a => a[2] === k).length)), brazos = im(brazo, ALUM.length * 2), gorros = im(gorro, ALUM.length);
      const marco = new T.Object3D(); marco.position.set(GW.x, 0, GW.z); marco.rotation.y = GA; marco.updateMatrix();
      const DAT = ALUM.map((a, i) => ({ x: a[0], z: a[1], v: a[2], ry: (rnd() - .5) * .5, fase: rnd() * .35, gx: rnd() < .5 ? 1 : -1, gz: rnd() < .3 ? (rnd() < .5 ? 1 : -1) : 0, dx: rnd() - .5, dz: rnd() - .5, alto: 3.2 + rnd() * .8 }));
      const o = new T.Object3D(), oa = new T.Object3D(), mb = new T.Matrix4(), mt = new T.Matrix4(), cnt = [0, 0, 0, 0], PER = 9, T0 = 5.4, VUELO = 1.9;
      const pone = t => {
        cnt.fill(0);
        DAT.forEach((q, i) => {
          const u = ((t + q.fase) % PER + PER) % PER, k = (u - T0) / VUELO, vuela = k > 0 && k < 1;
          const arriba = ss(T0 - .45, T0 - .05, u) * (1 - ss(T0 + VUELO + .2, T0 + VUELO + .8, u)), brinco = u > T0 && u < T0 + .62 ? sin((u - T0) / .62 * PI) * .3 : 0;
          o.position.set(q.x, GY + brinco, q.z); o.rotation.set(0, q.ry + .07 * sin(t * .8 + i * 1.7), 0); o.scale.setScalar(S); o.updateMatrix(); mb.multiplyMatrices(marco.matrix, o.matrix);
          if (q.v > 3) { const e = ellos[q.v - 4]; e.matrix.copy(mb); e.matrixWorldNeedsUpdate = true; } else cuerpos[q.v].setMatrixAt(cnt[q.v]++, mb);
          for (const sd of [1, -1]) { oa.position.set(sd * .38, 1.26, 0); oa.rotation.set(-.2 * arriba, 0, sd * (.12 + arriba * (2.5 + .14 * sin(t * 7 + i + sd)))); oa.scale.setScalar(1); oa.updateMatrix(); mt.multiplyMatrices(mb, oa.matrix); brazos.setMatrixAt(i * 2 + (sd > 0 ? 0 : 1), mt); }
          if (vuela) { const sk = sin(k * PI); oa.position.set(q.dx * .9 * sk, 1.84 + 4 * q.alto * k * (1 - k), q.dz * .9 * sk); oa.rotation.set(-.12 + q.gx * k * PI * 2, .3 + 1.4 * sk, q.gz * k * PI * 2); }
          else { oa.position.set(0, q.v === 4 ? 1.9 : 1.84, 0); oa.rotation.set(-.12, .3, 0); }   // a él el birrete le queda un poco más alto, por el copete
          oa.updateMatrix(); mt.multiplyMatrices(mb, oa.matrix); gorros.setMatrixAt(i, mt);
        });
        for (const q of [...cuerpos, brazos, gorros]) q.instanceMatrix.needsUpdate = true;
      };
      pone(0);
      anim(t => { const ve = dMad < 200; if (gr.visible !== ve) gr.visible = ve; if (ve) pone(t); });
    }

    ctx.lugar('madrid', { x: -126, z: EZ + 2, d: 60, az: 1.55, el: .2, dy: 28.5, n: 'Madrid a lo lejos', zona: 'Otros lugares' });
    { const D = gL + 18, el = .06; ctx.lugar('graduacion', { x: FOC.x, z: FOC.z, d: D, az: GA, el, dy: 5.6 - 1 - D * sin(el), n: 'La graduación', zona: 'Otros lugares' }); }
  }

  /* ====================== VIDA EN EL MAR ====================== */
  // la ballena jorobada: asoma el lomo, echa su chorro, y al sumergirse saca la cola
  {
    const g = new T.Group(), AZ = '#3f5f8a', AZ2 = '#34507a', PANZA = '#e9eef4';
    g.add(at(elip(1.5, 1.35, 4.3, AZ, null, 2), 0, 0, .6), at(elip(1.25, 1.0, 3.8, PANZA, null, 2), 0, -.55, .9), at(elip(1.1, .95, 2.4, AZ, null, 2), 0, .05, 3.4), at(elip(.9, .85, 2.9, AZ, null, 2), 0, .1, -3.1), at(elip(.45, .5, 1.6, AZ, null, 1), 0, .15, -5.4));
    g.add(at(rot(cono(.3, .7, AZ2, 5), -.5), 0, 1.35, -1.6), at(bola(.09, NEGRO, null, 0), 1.02, -.05, 3.9), at(bola(.09, NEGRO, null, 0), -1.02, -.05, 3.9));
    for (const s of [1, -1]) g.add(at(rot(elip(.5, .12, 2.1, PANZA, null, 1), .25, s * .5, s * -.5), s * 1.75, -.7, 1.6));
    { const sh = new T.Shape(); sh.moveTo(0, -.25); sh.bezierCurveTo(.6, .1, 1.6, .5, 2.9, 1.75); sh.bezierCurveTo(2.0, 1.45, 1.0, 1.0, 0, 1.15); sh.bezierCurveTo(-1.0, 1.0, -2.0, 1.45, -2.9, 1.75); sh.bezierCurveTo(-1.6, .5, -.6, .1, 0, -.25);
      const ge = new T.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: true, bevelThickness: .09, bevelSize: .09, bevelSegments: 2, curveSegments: 7 }); ge.rotateX(-PI / 2); g.add(at(M(ge, AZ2), 0, .1, -5.75)); }
    for (const [x, y, z] of [[.4, .95, 4.3], [-.5, .9, 3.9], [.1, 1.0, 3.3], [.7, .7, 4.9], [-.6, .75, 4.8]]) g.add(at(bola(.13, mix(AZ, '#ffffff', .25), null, 0), x, y, z));
    const w = funde(g), W = new T.Group(); w.rotation.order = 'YXZ'; W.add(w); vivo.add(W);
    // el chorro: un surtidor fino que se abre arriba en gotas
    const chorro = new T.Group(), mc = { op: .8, noShadow: 1 }; chorro.add(at(rot(cono(.34, 2.5, '#ffffff', 7, mc), PI), 0, 1.25, 0), at(bola(.4, '#ffffff', mc, 0), 0, 2.65, 0));
    for (let i = 0; i < 6; i++) { const a = i * 1.05; chorro.add(at(bola(.27, '#ffffff', mc, 0), cos(a) * .62, 2.42, sin(a) * .62), at(bola(.15, '#ffffff', mc, 0), cos(a + .5) * 1.05, 1.9 - (i % 2) * .35, sin(a + .5) * 1.05)); }
    const ch = funde(chorro); W.add(ch);
    const espuma = elip(3.4, .05, 3.4, '#ffffff', { op: .5, noShadow: 1 }, 1); espuma.castShadow = false; W.add(espuma);
    // sale en tres sitios del oeste, por turnos: asoma, echa dos chorros, nada un rato y se sumerge sacando la cola
    const SITIOS = [[-140, 66, 2.2], [-137, 108, .8], [-146, 44, 2.9]], CIC = 25, FUERA = 19; SITIOS.forEach(s => enAgua(s[0], s[1], 'la ballena'));
    const lug = { x: -122, z: 69, d: 24, az: 1.5, el: .18, dy: 1, n: 'La ballena', zona: 'Otros lugares' }; ctx.lugar('ballena', lug);
    const aLug = s => { lug.x = Math.max(-123, s[0] + 17 + sin(s[2]) * 6); lug.z = s[1] + 3 + cos(s[2]) * 6; }; aLug(SITIOS[0]);
    anim(t => {
      const k = Math.floor(t / CIC), u = t - k * CIC, s = SITIOS[k % 3], fuera = u < FUERA;
      if (W.visible !== fuera) W.visible = fuera; if (!fuera) { aLug(SITIOS[(k + 1) % 3]); return; }
      const sale = ss(0, 1.8, u), baja = ss(13, 17, u), av = u * .85 + baja * 3.5, h = s[2];
      W.position.set(s[0] + sin(h) * av, 0, s[1] + cos(h) * av); W.rotation.y = h;
      w.position.y = -2.7 + 2.15 * sale + .12 * sin(t * 1.4) - baja * 5.6; w.rotation.x = baja * 1.3 - .05 * sale * (1 - baja);
      const c = Math.max(sin(ss(1.3, 3.8, u) * PI), sin(ss(7.5, 10, u) * PI)); ch.visible = c > .02; ch.position.set(0, .15, 3.4); ch.scale.set(.65 + c * .5, Math.max(.02, c * 1.15), .65 + c * .5);
      const e = sale * ss(18.6, 16.8, u); espuma.position.set(0, .05, 1 - baja * 3); espuma.scale.set(3.4 * (.7 + .5 * baja), .05, 4.2 * (.9 - .3 * baja)); espuma.material.opacity = .45 * e;
    });
  }
  // un grupo de delfines que avanza saltando: todos en una sola malla repetida
  {
    const g = new T.Group(), a = '#5d8fc4';
    g.add(elip(.36, .38, 1.2, a, null, 2), at(elip(.3, .28, 1.0, '#dfeaf5', null, 1), 0, -.12, .05), at(rot(cono(.16, .6, a, 5), PI / 2), 0, -.02, 1.3), at(rot(cono(.16, .5, a, 4), -.5), 0, .45, -.1), at(elip(.5, .06, .22, a, null, 0), 0, 0, -1.25), at(rot(elip(.3, .05, .14, a, null, 0), 0, .5, -.5), .4, -.2, .4), at(rot(elip(.3, .05, .14, a, null, 0), 0, -.5, .5), -.4, -.2, .4), at(bola(.045, NEGRO, null, 0), .26, .08, .85), at(bola(.045, NEGRO, null, 0), -.26, .08, .85));
    const m0 = funde(g).children[0], N = 5, im = new T.InstancedMesh(m0.geometry, m0.material, N), pod = new T.Group(), o = new T.Object3D(); o.rotation.order = 'YXZ';
    im.castShadow = false; im.frustumCulled = false; im.boundingBox = new T.Box3(V(-7, -2, -7), V(7, 4, 7)); im.boundingSphere = new T.Sphere(V(0, 0, 0), 9); pod.add(im); vivo.add(pod);
    const PD = ovalo(-127, 93, 9, 15, 10), ru = ctx.ruta(PD, true), OF = [[0, 0, 0], [1.9, -1.6, .45], [-1.7, -2.2, .8], [.6, -4.2, 1.35], [-2.6, -5, 1.9]];
    const mueve = t => {
      const q = sobre(ru, t * 3.6, 2); pod.position.set(q.x, 0, q.z); pod.rotation.y = q.ang;
      for (let i = 0; i < N; i++) { const f = OF[i], u = ((t + f[2] * 1.3 + i * .21) % 4.2) / 1.35; if (u > 1) { o.position.set(0, -6, 0); o.scale.setScalar(.001); } else { const p = u * PI, R = 2.7; o.position.set(f[0], sin(p) * R * .92 - 1.0, f[1] - cos(p) * R); o.rotation.set(p - PI / 2, 0, 0); o.scale.setScalar(1.2); } o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
      im.instanceMatrix.needsUpdate = true;
    };
    mueve(0); anim(mueve); PD.forEach(p => enAgua(p[0], p[1], 'los delfines'));
  }
  // veleros de altura: casco fino, cabina, mayor blanca y foque de color
  function velero(c, cv) {
    const b = barco({ L0: -3.5, L1: 3.2, B: 2.4, yk: -.55, yd: .85, arr: .28, lanza: .55, ns: 10 }), g = new T.Group();
    g.add(M(b.hull, c), M(b.deck, '#fff7ea'), M(b.franja(-.16, .03, .03, true), BL), M(b.franja(-.3, .12, .012), mix(c, '#000000', .25)));
    g.add(at(K.box(1.35, .5, 2.0, '#fffaf0', { r: .3 }), 0, 1.12, -.5), at(caja(1.4, .16, 1.5, VID), 0, 1.17, -.5), at(cil(.07, .1, 8.6, '#fffaf0', 6), 0, 5.1, .55), at(rot(caja(.09, .09, 3.6, '#fffaf0'), 0, .2, 0), .35, 1.9, -1.2), at(K.torus(.34, .05, '#3d4658'), 0, 1.5, -2.6));
    g.add(at(M(geo('velM', () => triGeo([0, 0, 0], [0, 7.2, 0], [0, .1, -3.4])), '#ffffff'), 0, 2.0, .48).rotateY(-.2), at(M(geo('velF', () => triGeo([0, 0, 0], [0, 6.4, -2.75], [0, .45, -3.0])), cv), 0, 1.25, 3.5).rotateY(-.24), at(M(geo('velB', () => triGeo([0, 0, 0], [0, .6, 0], [0, .3, -1.1])), cv), 0, 9.0, .55));
    return funde(g);
  }
  const RUTAS = [];
  [['#f0564f', '#ffc93d', ovalo(80, 131, 36, 11, 12), 2.5], ['#3b9cf2', '#ff7a59', ovalo(-141, -22, 11, 44, 12, -1), 2.2], ['#19b8a6', '#f06595', ovalo(0, -140, 62, 9, 14), 2.8]].forEach(([c, cv, pts, vel], i) => {
    const v = velero(c, cv), ru = ctx.ruta(pts, true); pts.forEach(p => enAgua(p[0], p[1], 'un velero')); v.rotation.order = 'YXZ'; vivo.add(v);
    anim(t => { const q = sobre(ru, 40 * i + t * vel, 2.5); v.position.set(q.x, .02 + .07 * sin(t * 1.2 + i), q.z); v.rotation.set(.03 * sin(t * 1.1 + i), q.ang, .1 + .035 * sin(t * .8 + i * 2)); });
  });
  // el barquito de pesca, con su pescador, las redes y la pesca del día
  {
    const b = barco({ L0: -3.3, L1: 3.0, B: 2.7, yk: -.6, yd: 1.0, arr: .55, lanza: .5, ns: 10, pop: .14 }), g = new T.Group(), AZ = '#2f7fb8', RJ = '#e8554e';
    g.add(M(b.hull, AZ), M(b.deck, '#dba96c'), M(b.franja(-.22, .04, .03, true), BL), M(b.franja(-.3, .14, .012), RJ));
    g.add(at(K.box(1.5, 1.35, 1.4, '#fffaf0', { r: .12 }), 0, b.alto(1) + .68, 1.0), at(K.box(1.75, .14, 1.65, RJ, { r: .3 }), 0, b.alto(1) + 1.42, 1.0), at(caja(1.54, .42, 1.0, VID), 0, b.alto(1) + .95, 1.1), at(caja(1.0, .42, 1.44, VID), 0, b.alto(1) + .95, 1.0), at(bola(.12, LUZ, { glow: 1.4, noShadow: 1 }, 0), 0, b.alto(1) + 1.62, 1.0));
    g.add(at(cil(.07, .09, 3.6, '#fffaf0', 5), 0, 2.9, -.1), barra([0, 4.5, -.1], [2.9, 3.0, -.6], .04, '#fffaf0'), barra([0, 4.5, -.1], [-2.9, 3.0, -.6], .04, '#fffaf0'), barra([2.9, 3.0, -.6], [3.3, -.1, -1.4], .015, '#3d4658'), barra([-2.9, 3.0, -.6], [-3.3, -.1, -1.4], .015, '#3d4658'), barra([0, 4.6, -.1], [0, 1.2, -3.2], .015, '#3d4658'));
    // red con flotadores, cajas con pescado y una llanta de defensa
    g.add(at(elip(.8, .3, .7, '#3dc1c9', null, 1), .2, 1.2, -2.2)); for (let i = 0; i < 6; i++) g.add(at(bola(.11, i % 2 ? '#ff8a3c' : '#ffd23e', null, 0), .2 + cos(i * 1.05) * .7, 1.36, -2.2 + sin(i * 1.05) * .6));
    g.add(at(K.box(.7, .4, .5, '#dba96c', { r: .1 }), -.7, 1.25, -1.1)); for (let i = 0; i < 4; i++) g.add(at(rot(elip(.09, .06, .26, '#cfd4dc', null, 0), 0, i * .7, 0), -.85 + i * .1, 1.5, -1.1 + (i % 2) * .12));
    for (const s of [1, -1]) g.add(at(rot(K.torus(.24, .08, NEGRO), 0, PI / 2, 0), s * (b.media(-.4) + .06), .75, -.4));
    const pe = ctx.peaton({ piel: '#c98d62', pelo: '#2b2118', ropa: '#ffd23e', pant: '#ffb62e', largo: false, gorro: '#ffd23e', zapato: '#27323f' }); pe.brazos[0].rotation.x = -1.2; pe.brazos[1].rotation.x = -.9; pe.scale.setScalar(.82); pe.rotation.y = 2.6; g.add(at(pe, .65, b.alto(-1.6), -1.6));
    const m = funde(g), ru = ctx.ruta(ovalo(-48, 146, 30, 7, 12), true), cola = estela(8, .5); m.rotation.order = 'YXZ'; vivo.add(m); ovalo(-48, 146, 30, 7, 12).forEach(p => enAgua(p[0], p[1], 'el pesquero'));
    anim(t => { const d = 20 + t * 1.5, q = sobre(ru, d, 2); m.position.set(q.x, -.02 + .08 * sin(t * 1.3), q.z); m.rotation.set(.04 * sin(t * 1.2), q.ang, .05 * sin(t * .9)); cola(ru, d, 3, 1.6, 1.2, 3.4); });
  }
  // la moto de agua, con su piloto y su cola de espuma
  {
    const g = new T.Group(), RS = '#ff5fa2';
    g.add(at(elip(.62, .42, 1.6, RS, null, 2), 0, .22, 0), at(elip(.5, .2, 1.1, BL, null, 1), 0, .5, .3), at(elip(.3, .16, .7, NEGRO, null, 1), 0, .66, -.45), at(caja(.9, .07, .07, NEGRO), 0, .98, .5), at(rot(caja(.1, .4, .1, NEGRO), -.4), 0, .8, .6), at(elip(.5, .28, .6, '#ffffff', { op: .8, noShadow: 1 }, 0), 0, .2, -1.9), at(elip(.36, .3, .45, '#ffffff', { op: .8, noShadow: 1 }, 0), 0, .55, -2.4), at(elip(.22, .2, .3, '#ffffff', { op: .8, noShadow: 1 }, 0), 0, .8, -2.9), at(elip(.9, .12, .7, '#ffffff', null, 0), 0, .03, .9));
    const pe = ctx.peaton({ piel: '#e3ad80', pelo: '#4a2f1d', ropa: '#39b97a', pant: '#27323f', largo: false, gorro: '#fffaf0' }); pe.piernas[0].rotation.set(-1.25, 0, -.3); pe.piernas[1].rotation.set(-1.25, 0, .3); pe.brazos[0].rotation.x = -1.15; pe.brazos[1].rotation.x = -1.15; pe.rotation.x = .22; pe.scale.setScalar(.8); g.add(at(pe, 0, .2, -.42));
    const m = funde(g), PT = [[10, 125], [20, 132], [31, 125], [34, 135], [24, 142], [12, 137], [5, 131]], ru = ctx.ruta(PT, true), cola = estela(12, .7); m.rotation.order = 'YXZ'; vivo.add(m); PT.forEach(p => enAgua(p[0], p[1], 'la moto de agua'));
    let ant = 0, lad = 0;
    anim((t, dt) => { const d = t * 7.5, q = sobre(ru, d, 1); let da = q.ang - ant; ant = q.ang; if (da > PI) da -= PI * 2; if (da < -PI) da += PI * 2; lad += (Math.max(-.5, Math.min(.5, -da / Math.max(.008, dt || .016) * .45)) - lad) * .08; m.position.set(q.x, .05 + .07 * Math.abs(sin(t * 6)), q.z); m.rotation.set(-.08 + .04 * sin(t * 6), q.ang, lad); cola(ru, d, 1.8, 1.1, .5, 2.2); });
  }
  // boyas que se mecen: todas en una malla repetida
  {
    const gb = junta([[new T.CylinderGeometry(.5, .66, .6, 8), mat4(0, .1, 0)], [new T.ConeGeometry(.46, 1.1, 8), mat4(0, .95, 0)], [new T.CylinderGeometry(.05, .05, .7, 4), mat4(0, 1.75, 0)], [new T.SphereGeometry(.16, 6, 4), mat4(0, 2.15, 0)]]);
    const B = [[-96, 122, '#f0564f'], [-72, 131, '#39b97a'], [-28, 139, '#ffc93d'], [3, 124, '#f0564f'], [52, 121, '#39b97a'], [124, 98, '#f0564f'], [137, 28, '#39b97a'], [-129, 18, '#ffc93d'], [134, -52, '#f0564f']], im = new T.InstancedMesh(gb, K.mat('#ffffff'), B.length), o = new T.Object3D(), cl = new T.Color();
    B.forEach((q, i) => { enAgua(q[0], q[1], 'una boya'); im.setColorAt(i, cl.set(q[2])); }); im.castShadow = false; im.frustumCulled = false; im.userData.siempre = true; vivo.add(im);
    const mece = t => { B.forEach((q, i) => { o.position.set(q[0], -.05 + .1 * sin(t * 1.3 + i * 2.1), q[1]); o.rotation.set(.13 * sin(t * 1.1 + i * 1.7), 0, .13 * cos(t * .9 + i * 2.3)); o.scale.setScalar(1.25); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; };
    mece(0); anim(mece);
  }
  // bandadas de gaviotas lejanas, en formación
  {
    const ave = (x, y, z) => [[new T.SphereGeometry(1, 5, 3).scale(.16, .14, .42), mat4(x, y, z)], [new T.BoxGeometry(1.25, .05, .34), mat4(x + .62, y + .16, z, 0, 0, .28)], [new T.BoxGeometry(1.25, .05, .34), mat4(x - .62, y + .16, z, 0, 0, -.28)]];
    [[-118, 44, 34, 15, .16, 7], [118, 132, 30, 13, -.14, 6], [40, -138, 36, 17, .12, 5]].forEach(([cx, cz, R, h, w, n], k) => {
      const l = []; for (let i = 0; i < n; i++) { const f = Math.ceil(i / 2), s = i % 2 ? 1 : -1; l.push(...ave(s * f * 1.9, (i % 3) * .3, -f * 1.6)); }
      const m = M(junta(l), '#fffaf0', { noShadow: 1 }); m.rotation.order = 'YXZ'; vivo.add(m);
      anim(t => { const a = t * w + k * 2.1; m.position.set(cx + cos(a) * R, h + 1.2 * sin(t * .4 + k), cz + sin(a) * R); m.rotation.y = -a + (w > 0 ? 0 : PI); m.rotation.z = (w > 0 ? .2 : -.2); m.scale.y = 1 + .9 * sin(t * 5 + k); });
    });
  }

  /* ====================== EN EL CIELO: la avioneta con su manta ====================== */
  {
    const g = new T.Group(), RJ = '#e8554e', CR = '#fffaf0';
    g.add(elip(.78, .82, 3.0, RJ, null, 2), at(elip(.6, .5, 1.3, VID, null, 1), 0, .42, .75), at(rot(cil(.62, .72, .7, CR, 10), PI / 2), 0, -.02, 2.75), at(rot(cono(.3, .6, '#3d4658', 8), PI / 2), 0, -.02, 3.35), at(K.box(10.2, .17, 1.6, CR, { r: .4 }), 0, .92, .55), at(caja(1.4, .19, 1.62, RJ), 4.4, .92, .55), at(caja(1.4, .19, 1.62, RJ), -4.4, .92, .55));
    g.add(at(K.box(3.6, .12, 1.0, CR, { r: .4 }), 0, .25, -2.75), at(rot(K.box(.14, 1.5, 1.1, RJ, { r: .3 }), -.25), 0, .95, -2.8), at(caja(.8, .1, 3.2, CR), 0, -.05, .2).rotateZ(PI / 2));
    for (const s of [1, -1]) g.add(barra([s * .6, -.3, .9], [s * 2.3, .86, .7], .05, CR), barra([s * .4, -.5, .9], [s * .95, -1.25, 1.0], .06, CR), at(rot(cil(.3, .3, .2, NEGRO, 8), 0, 0, PI / 2), s * 1.0, -1.3, 1.0));
    g.add(at(rot(cil(1.35, 1.35, .03, '#dfe6ee', 14, { op: .32, noShadow: 1 }), PI / 2), 0, -.02, 3.5));
    const av = new T.Group(), cu = funde(g); cu.scale.setScalar(1.7); av.add(cu); av.rotation.order = 'YXZ'; av.userData.siempre = true; vivo.add(av);
    // la manta: una tela de dos caras con el texto al derecho por los dos lados, que ondea
    const LB = 38, HB = 7.1, NB = 14, cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const x = cv.getContext('2d'), tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
    const pinta = () => {
      x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#f0564f'; x.fillRect(0, 0, 512, 6); x.fillRect(0, 90, 512, 6); x.fillRect(0, 0, 6, 96); x.fillRect(506, 0, 6, 96);
      const a = 'Lucho', b = 'Yorka', hc = 52, esp = 15; let sz = 66, wa, wb; do { sz -= 2; x.font = `700 ${sz}px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; wa = x.measureText(a).width; wb = x.measureText(b).width; } while (wa + wb + hc + esp * 2 > 468 && sz > 24);
      const x0 = (512 - (wa + wb + hc + esp * 2)) / 2, cx = x0 + wa + esp + hc / 2, cy = 46, s = hc / 2; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = '#2563eb'; x.fillText(a, x0, 51); x.fillStyle = '#e0457b'; x.fillText(b, x0 + wa + hc + esp * 2, 51);
      x.fillStyle = '#f0364f'; x.beginPath(); x.moveTo(cx, cy + s * .92); x.bezierCurveTo(cx - s * 1.55, cy - s * .05, cx - s * .8, cy - s * 1.2, cx, cy - s * .38); x.bezierCurveTo(cx + s * .8, cy - s * 1.2, cx + s * 1.55, cy - s * .05, cx, cy + s * .92); x.fill(); tx.needsUpdate = true;
    };
    pinta(); if (document.fonts && document.fonts.load) document.fonts.load('700 60px Fredoka').then(pinta).catch(() => { });
    const pos = [], uv = [], nor = [], idx = [];
    for (const cara of [1, -1]) { const b0 = pos.length / 3; for (let i = 0; i <= NB; i++) { const z = LB / 2 - i * LB / NB, u = cara > 0 ? i / NB : 1 - i / NB; pos.push(0, -HB / 2, z, 0, HB / 2, z); uv.push(u, 0, u, 1); nor.push(cara, 0, 0, cara, 0, 0); if (i) { const k = b0 + i * 2; cara > 0 ? idx.push(k - 2, k, k - 1, k - 1, k, k + 1) : idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } } }
    const gm = mkGeo(pos, idx, nor); gm.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); gm.boundingSphere = new T.Sphere(V(0, 0, 0), LB * .6);
    const manta = new T.Mesh(gm, new T.MeshStandardMaterial({ map: tx, roughness: .8, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: .3 })), tiro = new T.Group(), mg = new T.Group();
    tiro.add(at(cil(.09, .09, HB + .5, '#3d4658', 5), 0, 0, LB / 2 + .05), barra([0, HB / 2, LB / 2], [0, 0, LB / 2 + 5], .035, '#3d4658'), barra([0, -HB / 2, LB / 2], [0, 0, LB / 2 + 5], .035, '#3d4658'), barra([0, 0, LB / 2 + 5], [0, .9, LB / 2 + 13.5], .035, '#3d4658'), at(bola(.3, RJ, null, 0), 0, -HB / 2 - .5, LB / 2));
    mg.add(manta, funde(tiro)); mg.rotation.order = 'YXZ'; mg.userData.siempre = true; vivo.add(mg);
    const CXA = 2, CZA = 6, RXA = 152, RZA = 146, YA2 = 58, W = PI * 2 / 88, pa = gm.attributes.position, lug = { x: 0, z: 0, d: 52, az: 0, el: .07, dy: 40, n: 'La avioneta', zona: 'Otros lugares' };
    const en = (a, o) => { o.position.set(CXA + cos(a) * RXA, YA2 + 2.5 * sin(a * 3), CZA + sin(a) * RZA); o.rotation.y = Math.atan2(-sin(a) * RXA, cos(a) * RZA); };
    anim(t => {
      const a = .6 + t * W; en(a, av); av.rotation.z = -.14; av.rotation.x = .03 * sin(t * .7);
      en(a - (LB / 2 + 18) / 150, mg); mg.position.y -= 1.4;
      for (let i = 0; i <= NB; i++) { const k = i / NB, dx = (.15 + 1.1 * k) * sin(t * 4.2 - i * .85), dy = -.9 * k * k + .25 * k * sin(t * 3 - i * .6); for (const b0 of [0, (NB + 1) * 2]) { const j = b0 + i * 2; pa.setX(j, dx); pa.setX(j + 1, dx * .8); pa.setY(j, -HB / 2 + dy); pa.setY(j + 1, HB / 2 + dy); } }
      pa.needsUpdate = true;
      lug.x = Math.max(-118, Math.min(118, av.position.x)); lug.z = Math.max(-106, Math.min(116, av.position.z)); lug.az = Math.atan2(CXA - av.position.x, CZA - av.position.z);
    });
    ctx.lugar('avioneta', lug);
  }
  // marca lo que puso esta zona (sirve para medir cuánto cuesta dibujarla)
  vivo.children.slice(nV0).concat(raiz.children.slice(nR0)).forEach(o => { o.userData.horizonte = 1; });
});
