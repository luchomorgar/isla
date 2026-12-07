'use strict';
/* Piezas comunes de la galería de estilos: ruido, geometrías y el "kit" de cada estilo.
   Un kit sabe hacer bolas, cajas, cilindros... con la forma y el material de su estilo. */
const KIT = (() => {
  const T = THREE, PI = Math.PI;
  let seed = 11;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const reseed = n => { seed = n; };
  const col = c => new T.Color(c);
  const mix = (a, b, k) => '#' + col(a).lerp(col(b), k).getHexString();
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), L = (a, b, t) => a + (b - a) * t;
    return L(L(L(hash(X, Y, Z), hash(X + 1, Y, Z), u), L(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
      L(L(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), L(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
  }

  /* ---------- geometrías ---------- */
  // Une los vértices que están en el mismo punto y suaviza las normales.
  function weld(g) {
    const src = g.index ? g.toNonIndexed() : g, p = src.attributes.position, map = new Map(), pos = [], idx = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 2e3) + ',' + Math.round(y * 2e3) + ',' + Math.round(z * 2e3);
      let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(x, y, z); } idx.push(j);
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
  }
  // Mueve cada vértice según dónde está (los que comparten punto se mueven igual, así no se abre la malla).
  function wobble(g, amp, f, o) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      p.setXYZ(i, x + amp * (noise(x * f + o, y * f, z * f) + .35 * noise(x * f * 4, y * f * 4 + o, z * f * 4)),
        y + amp * (noise(x * f, y * f + o + 9, z * f) + .35 * noise(x * f * 4 + 5, y * f * 4, z * f * 4 + o)),
        z + amp * (noise(x * f, y * f, z * f + o + 17) + .35 * noise(x * f * 4 + o, y * f * 4 + 3, z * f * 4)));
    }
    return g;
  }
  // Caja con esquinas redondas.
  function rboxGeo(w, h, d, r, n = 8) {
    n = Math.max(3, n);
    r = Math.min(r, w / 2, h / 2, d / 2);
    const g = new T.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, nm = g.attributes.normal, t = 2 / n, v = new T.Vector3(), hf = [w / 2 - r, h / 2 - r, d / 2 - r];
    for (let i = 0; i < p.count; i++) {
      const c = [p.getX(i), p.getY(i), p.getZ(i)], s = c.map(a => Math.abs(a) < 1e-6 ? 0 : Math.sign(a));
      v.set(s[0] * Math.max(0, (Math.abs(c[0]) - t) / (1 - t)), s[1] * Math.max(0, (Math.abs(c[1]) - t) / (1 - t)), s[2] * Math.max(0, (Math.abs(c[2]) - t) / (1 - t))).normalize();
      p.setXYZ(i, v.x * r + s[0] * hf[0], v.y * r + s[1] * hf[1], v.z * r + s[2] * hf[2]); nm.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }
  // Contorno de una mancha: un círculo con ondas suaves.
  const rad = (a, R, k, wob = 1) => R * (1 + wob * (.07 * Math.sin(2 * a + k) + .05 * Math.sin(3 * a + 2.1 * k) + .03 * Math.sin(5 * a + 3.3 * k)));
  // Capa de terreno: una mancha con grosor y el borde de arriba redondeado.
  function layerGeo(R, k, y0, y1, bev, n, wob = 1) {
    const pr = bev > 0 ? [[-1, y1], [R * .5, y1], [bev * 1.5, y1], [bev * .45, y1 - bev * .18], [bev * .1, y1 - bev * .6], [0, y1 - bev], [0, y0]] : [[-1, y1], [R * .5, y1], [0, y1], [0, y0]];
    const pos = [], idx = [], uv = [], m = pr.length;
    for (let j = 0; j < m; j++) for (let i = 0; i <= n; i++) {
      const a = i / n * PI * 2, r = pr[j][0] < 0 ? 0 : rad(a, R, k, wob) - pr[j][0];
      pos.push(Math.cos(a) * r, pr[j][1], Math.sin(a) * r); uv.push(Math.cos(a) * r * .11 + pr[j][1] * .2, Math.sin(a) * r * .11);
    }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const A = j * (n + 1) + i, B = A + 1, C = A + n + 1, D = C + 1; idx.push(A, B, C, B, D, C); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // Anillo plano que sigue el contorno de una mancha (espuma, agua baja).
  function ringGeo(R, k, wob, d0, d1, n = 96) {
    const pos = [], nor = [], idx = [];
    for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, r = rad(a, R, k, wob), c = Math.cos(a), s = Math.sin(a); pos.push(c * (r + d0), 0, s * (r + d0), c * (r + d1), 0, s * (r + d1)); nor.push(0, 1, 0, 0, 1, 0); }
    for (let i = 0; i < n; i++) { const A = i * 2; idx.push(A, A + 2, A + 1, A + 2, A + 3, A + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  function blobShape(R, k, wob, n = 90) { const s = new T.Shape(); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, r = rad(a, R, k, wob); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r); } s.closePath(); return s; }
  // Recorte de papel: una figura plana con un poco de grosor.
  function cutGeo(shape, th = .04) { const g = new T.ExtrudeGeometry(shape, { depth: th, bevelEnabled: false, curveSegments: 18 }); g.translate(0, 0, -th / 2); return g; }

  /* ---------- texturas ---------- */
  function woodTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#f6f1ea'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const y = rnd() * 256, a = .04 + rnd() * .1; x.strokeStyle = `rgba(110,70,35,${a})`; x.lineWidth = .6 + rnd() * 2.2; x.beginPath();
      for (let px = 0; px <= 256; px += 16) x[px ? 'lineTo' : 'moveTo'](px, y + Math.sin(px * .03 + i) * 3 + Math.sin(px * .011 + i * 2) * 6);
      x.stroke();
    }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t;
  }
  function toonRamp() { const t = new T.DataTexture(new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1, T.RGBAFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; }
  function envTex(renderer) {
    const s = new T.Scene(), g = new T.SphereGeometry(30, 24, 16), c = [], p = g.attributes.position, a = col('#cfd9e6'), b = col('#8e9aa8'), d = col('#4f4841'), q = new T.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 30; q.copy(y > 0 ? b : d).lerp(y > 0 ? a : b, Math.abs(y) > .0 ? (y > 0 ? y : 1 + y) : 0); c.push(q.r, q.g, q.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    for (const [x, y, z, w] of [[10, 16, 8, 9], [-14, 9, -4, 7], [0, 20, -12, 8]]) { const m = new T.Mesh(new T.BoxGeometry(w, w, w), new T.MeshBasicMaterial({ color: col('#ffffff').multiplyScalar(3.2) })); m.position.set(x, y, z); s.add(m); }
    const pm = new T.PMREMGenerator(renderer), t = pm.fromScene(s, .05).texture; pm.dispose(); return t;
  }
  const outMat = (t, c) => new T.ShaderMaterial({
    side: T.BackSide, uniforms: { t: { value: t }, c: { value: col(c) } },
    vertexShader: 'uniform float t; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); mv.xyz += normalize(normalMatrix * normal) * t; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }'
  });

  /* ---------- el kit ---------- */
  function make(S) {
    const K = { S }, mats = new Map(), geos = new Map();
    const B = S.kind === 'voxel', LP = S.kind === 'lowpoly', PA = S.kind === 'paper', n = S.seg || 24;
    // con S.adapt (el mundo), las piezas chicas llevan menos lados: de lejos no se nota y la isla pesa bastante menos
    const ns = r => !S.adapt ? n : r < .1 ? 6 : r < .28 ? 8 : r < .7 ? 10 : n;
    K.mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); let m = mats.get(k); if (!m) mats.set(k, m = S.mat(c, o || {})); return m; };
    const proc = g => S.proc ? S.proc(g) : g;
    const geo = (k, f, raw) => { if (S.unique && !raw) return proc(f()); k += raw ? '!' : ''; let g = geos.get(k); if (!g) geos.set(k, g = raw ? f() : proc(f())); return g; };
    const M = K.M = (g, c, o) => {
      const m = new T.Mesh(g, Array.isArray(c) ? c : K.mat(c, o)); m.castShadow = !(o && (o.noShadow || o.raw)); m.receiveShadow = true;
      if (S.outline && !(o && (o.noOut || o.raw))) { const ol = new T.Mesh(g, S.outline); m.add(ol); }
      return m;
    };
    K.raw = (g, c, o) => M(g, c, o);
    K.ball = (r, c, o) => M(geo('b' + r, () => B ? new T.BoxGeometry(r * 1.62, r * 1.62, r * 1.62) : LP ? new T.IcosahedronGeometry(r, 1) : new T.SphereGeometry(r, ns(r), Math.round(ns(r) * .7)), o && o.raw), c, o);
    K.box = (w, h, d, c, o) => M(geo(['x', w, h, d, o && o.r, o && o.sharp ? 's' : ''].join(), () => B || LP || PA || (o && o.sharp) ? new T.BoxGeometry(w, h, d) : rboxGeo(w, h, d, ((o && o.r) ?? S.round ?? .2) * Math.min(w, h, d), S.caja || 8), o && o.raw), c, o);
    K.cyl = (rt, rb, h, c, o) => M(geo(['c', rt, rb, h].join(), () => B ? new T.BoxGeometry(Math.max(rt, rb) * 1.7, h, Math.max(rt, rb) * 1.7) : new T.CylinderGeometry(rt, rb, h, LP ? 6 : ns(Math.max(rt, rb))), o && o.raw), c, o);
    K.cone = (r, h, c, o) => {
      if (!B) return M(geo(['k', r, h].join(), () => new T.ConeGeometry(r, h, LP ? 7 : ns(r))), c, o);
      const g = new T.Group(); for (let i = 0; i < 3; i++) { const b = K.box(r * 1.7 * (1 - i * .3), h / 3, r * 1.7 * (1 - i * .3), c, o); b.position.y = -h / 2 + h / 6 + i * h / 3; g.add(b); } return g;
    };
    K.cap = (r, len, c, o) => M(geo(['p', r, len].join(), () => B ? new T.BoxGeometry(r * 1.8, len + r * 2, r * 1.8) : new T.CapsuleGeometry(r, len, LP ? 2 : S.adapt && r < .28 ? 3 : 6, LP ? 6 : ns(r)), o && o.raw), c, o);
    K.torus = (R, r, c, arc = PI * 2, o) => M(geo(['t', R, r, arc].join(), () => new T.TorusGeometry(R, r, LP ? 4 : S.adapt && r < .08 ? 5 : 8, LP ? 8 : Math.round(ns(R) * 1.4), arc), true), c, Object.assign({ noOut: true, noShadow: true }, o));
    K.dome = (r, th, c, o) => M(geo(['d', r, th].join(), () => new T.SphereGeometry(r, LP ? 7 : ns(r), LP ? 4 : Math.round(ns(r) / 2), 0, PI * 2, 0, th), o && o.raw), c, o);
    K.lathe = (pts, c, o) => M(geo('l' + pts.join(), () => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), LP ? 7 : n)), c, o);
    K.layer = (R, k, y0, y1, c, wob = 1, o) => {
      if (!PA) return M(geo(['y', R, k, y0, y1, wob].join(), () => layerGeo(R, k, y0, y1, S.bev ?? .1, LP ? 15 : 80, wob)), c, o);
      const g = new T.Group(), top = M(new T.ExtrudeGeometry(blobShape(R, k, wob), { depth: y1 - y0, bevelEnabled: false }).rotateX(-PI / 2).translate(0, y0, 0), [K.mat(c), K.mat('#ffffff')]);
      const rim = M(new T.ExtrudeGeometry(blobShape(R + .09, k, wob), { depth: .02, bevelEnabled: false }).rotateX(-PI / 2).translate(0, y1 - .05, 0), [K.mat('#ffffff'), K.mat('#ffffff')]);
      g.add(rim, top); return g;
    };
    K.ring = (R, k, wob, d0, d1, c, o) => { const m = new T.Mesh(ringGeo(R, k, wob, d0, d1, LP ? 15 : 96), K.mat(c, o)); m.receiveShadow = true; return m; };
    if (PA) {
      const pair = mk => { const g = new T.Group(), a = mk(), b = mk(); b.rotation.y = PI / 2; g.add(a, b); return g; };
      const cut = (key, shape, c) => M(geo(key, () => cutGeo(shape())), [K.mat(c), K.mat('#ffffff')]);
      const circ = r => () => { const s = new T.Shape(); s.absarc(0, 0, r, 0, PI * 2); return s; };
      const quad = (rt, rb, h) => () => { const s = new T.Shape(); s.moveTo(-rb, -h / 2); s.lineTo(rb, -h / 2); s.lineTo(rt, h / 2); s.lineTo(-rt, h / 2); s.closePath(); return s; };
      K.ball = (r, c) => pair(() => cut('pb' + r, circ(r), c));
      K.cyl = (rt, rb, h, c) => pair(() => cut(['pc', rt, rb, h].join(), quad(rt, rb, h), c));
      K.cap = (r, len, c) => pair(() => cut(['pp', r, len].join(), quad(r, r, len + r * 2), c));
      K.cone = (r, h, c) => pair(() => cut(['pk', r, h].join(), quad(.001, r, h), c));
      K.disc = (r, c) => { const m = cut('pd' + r, circ(r), c); m.rotation.x = -PI / 2; return m; };
      K.cutout = (key, shape, c) => cut(key, shape, c);
    }
    K.E = (rx, ry, rz, c, o) => { const R = Math.max(rx, ry, rz), m = K.ball(R, c, o); m.scale.set(rx / R, ry / R, rz / R); return m; };
    K.dispose = () => { geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); };
    return K;
  }
  // Material del estilo "juguete de colección": plástico con una capa de barniz.
  // Para el mundo: plástico mate (más barato de dibujar); el barniz solo en piezas con { gloss }.
  const estiloMundo = seg => ({
    kind: 'smooth', seg, round: .24, bev: .16, caja: 3, adapt: true,
    mat: (c, o) => {
      const m = o.gloss ? new T.MeshPhysicalMaterial({ color: c, roughness: .14, clearcoat: .6, clearcoatRoughness: .3, envMapIntensity: .5 }) : new T.MeshStandardMaterial({ color: c, roughness: o.mate ? .85 : .58, envMapIntensity: .32 });
      if (o.op) { m.transparent = true; m.opacity = o.op; }
      if (o.glow) { m.emissive = new T.Color(c); m.emissiveIntensity = o.glow; }
      return m;
    }
  });
  const estilo = seg => ({
    kind: 'smooth', seg, round: .24, bev: .16, caja: seg >= 24 ? 8 : 3,
    mat: (c, o) => {
      const m = new T.MeshPhysicalMaterial({ color: c, roughness: o.gloss ? .12 : (o.mate ? .7 : .42), clearcoat: o.mate ? 0 : .6, clearcoatRoughness: .3, envMapIntensity: .45 });
      if (o.op) { m.transparent = true; m.opacity = o.op; }
      if (o.glow) { m.emissive = new T.Color(c); m.emissiveIntensity = o.glow; }
      return m;
    }
  });
  return { T, PI, rnd, reseed, col, mix, noise, weld, wobble, rboxGeo, rad, layerGeo, ringGeo, blobShape, cutGeo, woodTex, toonRamp, envTex, outMat, make, estilo, estiloMundo };
})();
