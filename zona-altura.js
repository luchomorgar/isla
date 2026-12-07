'use strict';
/* La Altura: el centro de oficinas dentro del lazo (torres de vidrio, la plaza del toro y el oso, la bolsa),
   el teleférico que cruza la ciudad, el barrio de ladrillo que trepa la ladera y el Illimani nevado.
   Trampas y premios de esta zona: quincena, videollamada, derrumbe y el aviso del teleférico. */
MUNDO.zona('altura', ctx => {
  const { T, K, P, C, M, at, pon, siembra, tapiz, alto, lado, libre, ocupa, anim, rnd, rr, pick, PI, ter, tab, vivo } = ctx;
  const G = P.G, TAU = PI * 2, f2 = v => +v.toFixed(2), sh = { sharp: 1 }, cl = (v, a, b) => v < a ? a : v > b ? b : v, col3 = c => new T.Color(c);
  const box = (w, h, d, c, o) => K.box(f2(w), f2(h), f2(d), c, o || sh), rb = (w, h, d, c, r = .25, o) => K.box(f2(w), f2(h), f2(d), c, Object.assign({ r }, o));
  // piezas de pocos triángulos (una bola del kit tiene 250; estas, entre 36 y 126)
  const gB6 = new T.SphereGeometry(1, 6, 4), gB8 = new T.SphereGeometry(1, 8, 6), gB10 = new T.SphereGeometry(1, 10, 7), gB14 = new T.SphereGeometry(1, 14, 10), gT = new Map();
  const elip = (rx, ry, rz, c, o, g = gB10) => { const m = M(g, c, o); m.scale.set(rx, ry, rz); return m; };
  const bola = (r, c, o) => elip(r, r, r, c, o, r < .17 ? gB6 : r < .45 ? gB8 : gB10);
  const tubo = (a, b, h, c, o, n = 8) => { const k = [f2(a), f2(b), f2(h), n].join(); let g = gT.get(k); if (!g) gT.set(k, g = new T.CylinderGeometry(a, b, h, n)); return M(g, c, o); };
  const cono = (r, h, c, o, n = 8) => { const k = ['k', f2(r), f2(h), n].join(); let g = gT.get(k); if (!g) gT.set(k, g = new T.ConeGeometry(r, h, n)); return M(g, c, o); };
  const aro = (R, r, c, arc = PI * 2, o) => M(new T.TorusGeometry(R, r, 5, 14, arc), c, o);
  const cyl = (a, b, h, c, o) => { const r = Math.max(a, b); return r < .2 ? tubo(a, b, h, c, o, 6) : r < .7 ? tubo(a, b, h, c, o, 10) : K.cyl(f2(a), f2(b), f2(h), c, o); };
  const barra = (p, q, r, c) => { const a = new T.Vector3(...p), b = new T.Vector3(...q), m = M(new T.CylinderGeometry(r, r, a.distanceTo(b), 5), c); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); return m; };
  const BL = '#fffaf0', PIED = '#f3e3c6', LOSA = '#d9d2c6', ORO = C.oro, GRIS = '#cfd4dc', OSC = '#3d4658', TEAL = '#19b8a6', CORAL = '#ff7a59', AMA = '#ffd43b', VID = '#2b6ea6', VID2 = '#2fb5a6', VID3 = '#27455f';
  const GL = { sharp: 1, gloss: 1 }, BRI = { gloss: 1 };
  // luces (faroles, balizas): son marcas; al final se dibujan todas juntas en una sola malla instanciada
  const foco = (r, c, f = 2.2, tipo = 0) => { const o = new T.Object3D(); o.userData.foco = { r, c, f, tipo }; return o; }, LUZ = { im: null, bal: [], est: [], pinta: null };
  const A = tab.A, NA = A.length, ed = i => tab.E[A[i].id + '>' + A[(i + 1) % NA].id];

  /* ---------- medidas del lazo ---------- */
  const LOOP = []; for (let i = 0; i < NA; i++) { const e = ed(i); for (let k = 0; k < 12; k++) LOOP.push(e.pts[k]); }
  const NL = LOOP.length, lp = i => LOOP[(i % NL + NL) % NL];
  const tg = i => { const a = lp(i - 1), b = lp(i + 1); let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; return [tx / L, tz / L]; };
  const OTROS = []; { const ids = new Set(A.map(n => n.id)); for (const e of Object.values(tab.E)) { if (ids.has(e.a) && ids.has(e.b)) continue; for (const p of e.pts) if (p.x > -50 && p.x < 50 && p.z > -62 && p.z < -8) OTROS.push(p); } }
  const dDe = (L, x, z) => { let d = 1e9; for (const p of L) { const q = Math.hypot(p.x - x, p.z - z); if (q < d) d = q; } return d; };
  const dCam = (x, z) => Math.min(dDe(LOOP, x, z), dDe(OTROS, x, z));
  // punto a media cuadra entre la casilla i y la siguiente, a d metros hacia adentro (s = 1) o afuera (s = -1)
  const medio = (i, d, s = 1, k = 6) => { const e = ed(i), p = e.pts[k], a = e.pts[k - 1], b = e.pts[k + 1]; let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L; const x = p.x + tz * s * d, z = p.z - tx * s * d; return { x, z, px: p.x, py: p.y, pz: p.z, tx, tz, dir: Math.atan2(tx, tz), ang: Math.atan2(p.x - x, p.z - z) }; };

  // busca junto a la casilla (por dentro del lazo) un sitio libre a más de 'min' de cualquier camino
  const sitio = (n, d, min, ads = [1.7, -1.7, 2.6, -2.6, 0]) => { for (const dd of [d, d + .5, d + 1, d + 1.6]) for (const ad of ads) { const q = lado(n, dd, 1, ad); if (dCam(q.x, q.z) >= min && libre(q.x, q.z, .4)) return q; } return null; };

  /* ---------- utilidades ---------- */
  // junta geometrías con un color por pieza en una sola (para mallas instanciadas)
  function junta(partes) {
    const pos = [], nor = [], cs = [], idx = []; let b = 0;
    for (const [g, c] of partes) {
      const p = g.attributes.position, n = g.attributes.normal, k = col3(c);
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); cs.push(k.r, k.g, k.b); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(b + i);
      b += p.count;
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); o.setIndex(idx); return o;
  }
  const bx = (w, h, d, x, y, z, ry = 0, rx = 0) => { const g = new T.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
  const plano = (w, h, x, y, z, ry = 0) => { const g = new T.PlaneGeometry(w, h); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
  const mVC = new T.MeshLambertMaterial({ vertexColors: true });
  // todo lo propio de color por vértice se junta en tres mallas: el piso de la ciudad, el monte sin sombra y el monte con sombra
  const nuevoB = () => ({ pos: [], nor: [], col: [], idx: [], n: 0 }), MV = { ciudad: nuevoB(), monte: nuevoB(), monteS: nuevoB() };
  // mete en B una copia de la geometría por cada { x, y, z, ry, sx, sy, sz, c } de la lista
  function mete(B, geo, lista) {
    const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color, ix = geo.index, k = new T.Color();
    for (const q of lista) {
      const sx = q.sx || 1, sy = q.sy || 1, sz = q.sz || q.sx || 1, co = Math.cos(q.ry || 0), si = Math.sin(q.ry || 0); k.set(q.c || '#ffffff');
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) * sx, y = p.getY(i) * sy, z = p.getZ(i) * sz, nx = n.getX(i), nz = n.getZ(i);
        B.pos.push(q.x + x * co + z * si, q.y + y, q.z - x * si + z * co); B.nor.push(nx * co + nz * si, n.getY(i), -nx * si + nz * co);
        B.col.push((c ? c.getX(i) : 1) * k.r, (c ? c.getY(i) : 1) * k.g, (c ? c.getZ(i) : 1) * k.b);
      }
      if (ix) for (let i = 0; i < ix.count; i++) B.idx.push(B.n + ix.getX(i)); else for (let i = 0; i < p.count; i++) B.idx.push(B.n + i);
      B.n += p.count;
    }
  }
  const cierra = (B, sombra) => { if (!B.n) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(B.col, 3)); g.setIndex(B.idx); const m = new T.Mesh(g, mVC); m.castShadow = sombra; m.receiveShadow = true; ctx.raiz.add(m); };
  // un grupo de piezas convertido en una sola geometría con sus colores
  const aGeo = grupo => { grupo.updateMatrixWorld(true); const ps = []; grupo.traverse(m => { if (m.isMesh) ps.push([m.geometry.clone().applyMatrix4(m.matrixWorld), '#' + m.material.color.getHexString()]); }); return junta(ps); };
  // reparte copias de una geometría por el terreno (van a las mallas del monte)
  const riega = o => {
    const L = [], es = o.escala || [.8, 1.3];
    for (let i = 0; i < o.n * 30 && L.length < o.n; i++) {
      const [x, z] = typeof o.caja === 'function' ? o.caja() : [rr(o.caja[0], o.caja[1]), rr(o.caja[2], o.caja[3])], y = alto(x, z);
      if (y < (o.y0 ?? .9) || y > (o.y1 ?? 999) || ter.pend(x, z) > (o.pend ?? .1) || !o.bio.includes(ter.bio(x, z)) || (o.si && !o.si(x, z, y)) || ter.camino(x, z) > (o.camino ?? .6) || (o.libre && !libre(x, z, o.libre))) continue;
      const s = rr(es[0], es[1]); L.push({ x, y: y + (o.dy || 0), z, ry: rnd() * 6.28, sx: s, sy: s * rr(.85, 1.2), sz: s, c: pick(o.colores) }); if (o.ocupa) ocupa(x, z, o.ocupa);
    }
    mete(o.sombra ? MV.monteS : MV.monte, o.geo, L); return L.length;
  };
  // pieza que se mueve: funde sus partes en una sola malla
  const funde = (g, sombra = true) => { const f = MUNDO.fusionar(g); if (!sombra) f.traverse(m => { m.castShadow = false; }); return f; };
  const fuera3 = x => 1 - Math.pow(1 - cl(x, 0, 1), 3), rebote = x => { x = cl(x, 0, 1) - 1; return 1 + 2.70158 * x * x * x + 1.70158 * x * x; };
  const azar = i => { const s = Math.sin(i * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };
  const vivos = [];   // piezas con animación propia

  /* ---------- pantallas y letreros ---------- */
  const FUENTE = 'Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
  const matLuz = (tx, e = .85) => new T.MeshStandardMaterial({ map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: e, roughness: .5 });
  // cinta de cotizaciones (inventadas) que corre sin parar
  const txCinta = (() => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#10151f'; x.fillRect(0, 0, 2048, 64); x.font = '600 40px ' + FUENTE; x.textBaseline = 'middle';
    const L = [['TORO', 1, '4.2'], ['OSO', 0, '1.3'], ['LLAMA', 1, '0.8'], ['COCO', 0, '2.5'], ['ISLA', 1, '7.0'], ['TRUFI', 1, '1.5'], ['CIMA', 1, '9.9'], ['OLA', 0, '0.6'], ['SOL', 1, '3.3']];
    const anchos = L.map(e => x.measureText(e[0]).width + 40 + x.measureText(e[2] + '%').width), hueco = (2048 - anchos.reduce((a, b) => a + b, 0)) / L.length; let px = hueco / 2;
    L.forEach(e => {
      const cc = e[1] ? '#39e58c' : '#ff5c5c'; x.fillStyle = '#e9f1ff'; x.fillText(e[0], px, 34); px += x.measureText(e[0]).width + 10;
      x.fillStyle = cc; x.beginPath(); if (e[1]) { x.moveTo(px, 44); x.lineTo(px + 11, 20); x.lineTo(px + 22, 44); } else { x.moveTo(px, 22); x.lineTo(px + 11, 46); x.lineTo(px + 22, 22); } x.closePath(); x.fill(); px += 30;
      x.fillText(e[2] + '%', px, 34); px += x.measureText(e[2] + '%').width + hueco;
    });
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })(), mCinta = matLuz(txCinta, .9);
  const cinta = (w, h, u0 = 0) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u0 + u.getX(i) * (w / h) / 32); return new T.Mesh(g, mCinta); };
  // gráfica al alza con velas (dos cuadros que se alternan)
  const txGraf = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
    for (let f = 0; f < 2; f++) {
      const ox = f * 512; x.fillStyle = '#0f1826'; x.fillRect(ox, 0, 512, 256); x.strokeStyle = 'rgba(120,160,210,.22)'; x.lineWidth = 2;
      for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(ox + 20, i * 42); x.lineTo(ox + 492, i * 42); x.stroke(); }
      const v = [200, 176, 188, 150, 162, 122, 136, 96, 70 - f * 26]; let ant = 214;
      v.forEach((y, i) => { const sube = y < ant, px = ox + 46 + i * 50; x.fillStyle = x.strokeStyle = sube ? '#39e58c' : '#ff5c5c'; x.lineWidth = 4; x.beginPath(); x.moveTo(px, Math.min(y, ant) - 14); x.lineTo(px, Math.max(y, ant) + 14); x.stroke(); x.fillRect(px - 13, Math.min(y, ant), 26, Math.max(8, Math.abs(y - ant))); ant = y; });
      x.strokeStyle = '#ffd43b'; x.lineWidth = 7; x.lineJoin = x.lineCap = 'round'; x.beginPath(); v.forEach((y, i) => x[i ? 'lineTo' : 'moveTo'](ox + 46 + i * 50, y + 30)); x.stroke();
      x.fillStyle = f ? '#7dffb8' : '#39e58c'; x.beginPath(); x.moveTo(ox + 420, 232); x.lineTo(ox + 452, 176); x.lineTo(ox + 484, 232); x.closePath(); x.fill();
    }
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.repeat.x = .5; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })(), mGraf = matLuz(txGraf, .8);
  const pantalla = (w, h) => G(at(box(w + .4, h + .4, .22, VID3), 0, 0, -.13), new T.Mesh(new T.PlaneGeometry(w, h), mGraf));
  // los rótulos comparten una sola textura: [ancho, alto, fondo, letra]
  const ROT = { 'BANCO': [3.4, .62, '#8a6a1f', '#fff3d6'], 'BOLSA': [2.6, .62, VID3, '#ffd43b'], 'CAFÉ': [1.5, .48, '#7a4f2e', BL], 'TELEFÉRICO': [2.3, .56, TEAL, BL], 'LA ALTURA': [2.5, .56, TEAL, BL] };
  const txRot = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 60px ' + FUENTE;
    Object.keys(ROT).forEach((k, j) => { const r = ROT[k], ph = 92, pw = Math.round(ph * r[0] / r[1]), px = 4, py = 4 + j * 100; x.fillStyle = r[2]; x.fillRect(px - 2, py - 2, pw + 4, ph + 4); x.fillStyle = r[3]; x.fillText(k, px + pw / 2, py + ph / 2 + 4, pw - 34); r.uv = [px / 1024, 1 - (py + ph) / 512, (px + pw) / 1024, 1 - py / 512]; });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })(), mRot = new T.MeshStandardMaterial({ map: txRot, roughness: .7 });
  const rot = txt => { const r = ROT[txt], g = new T.PlaneGeometry(r[0], r[1]), u = g.attributes.uv, q = r.uv; for (let i = 0; i < u.count; i++) u.setXY(i, q[0] + u.getX(i) * (q[2] - q[0]), q[1] + u.getY(i) * (q[3] - q[1])); return new T.Mesh(g, mRot); };
  // letrero de poste que se lee por los dos lados
  const letrero = (txt, c, w = 2.3) => { const b = rot(txt); b.rotation.y = PI; return G(at(cyl(.1, .12, 2.0, OSC), 0, 1.0, 0), at(rb(w + .2, .78, .16, c, .3), 0, 2.3, 0), at(rot(txt), 0, 2.3, .09), at(b, 0, 2.3, -.09), at(bola(.12, AMA), 0, 2.8, 0)); };

  /* ---------- mobiliario de pocos triángulos ---------- */
  const farol = () => G(at(tubo(.2, .26, .2, OSC), 0, .1, 0), at(tubo(.07, .09, 3.2, OSC, 0, 6), 0, 1.7, 0), at(tubo(.26, .16, .12, OSC), 0, 3.3, 0), at(foco(.3, '#ffe9a8', 2.0), 0, 3.62, 0), at(cono(.36, .26, OSC), 0, 4.0, 0));
  const banca = (c = C.madera) => G(at(box(1.9, .12, .6, c), 0, .55, 0), at(box(1.9, .5, .1, c), 0, .95, -.28), at(box(.12, .55, .5, C.hierro), .75, .27, 0), at(box(.12, .55, .5, C.hierro), -.75, .27, 0));
  const bandera = (c, h = 4) => G(at(tubo(.08, .1, h, BL, 0, 6), 0, h / 2, 0), at(rb(1.6, .95, .08, c, .2), .9, h - .65, 0), at(bola(.15, ORO), 0, h + .1, 0));
  const sombri = c => G(at(tubo(.06, .06, 2.0, BL, 0, 6), 0, 1.0, 0), at(cono(1.3, .5, c, 0, 8), 0, 2.15, 0), at(cono(.5, .22, BL, 0, 8), 0, 2.34, 0), at(bola(.09, BL), 0, 2.48, 0));
  const mata = (r, c = '#57b86a') => elip(r * 1.15, r, r, c, 0, gB8);
  const jardinera = c => G(at(rb(1.7, .6, .9, c, .2), 0, .3, 0), at(box(1.45, .08, .65, '#7a4f2e'), 0, .6, 0), at(mata(.42), -.38, .82, 0), at(mata(.36, '#6fcf7c'), .4, .78, .05), at(bola(.14, pick([AMA, CORAL, '#ffffff', '#f06595'])), -.1, 1.12, .12), at(bola(.13, pick([AMA, CORAL, '#ffffff'])), .52, 1.05, -.1));
  const basurero = () => G(at(tubo(.28, .24, .8, TEAL), 0, .4, 0), at(tubo(.31, .31, .1, OSC), 0, .85, 0));
  const hidrante = () => G(at(tubo(.2, .25, .6, '#f0564f'), 0, .3, 0), at(bola(.21, '#f0564f'), 0, .64, 0), at(box(.56, .16, .16, BL), 0, .42, 0), at(tubo(.27, .27, .08, BL), 0, .04, 0));
  const kiosco = () => { const g = G(at(rb(2.0, 2.0, 1.4, CORAL, .1), 0, 1.0, 0), at(box(1.6, .9, .1, VID3), 0, 1.35, .68), at(rb(2.5, .2, 2.1, BL, .3), 0, 2.15, .2), at(rb(.9, .5, .9, AMA, .3), 0, 2.5, 0), at(box(1.8, .08, .5, BL), 0, .9, .9)); for (let i = 0; i < 5; i++) g.add(at(box(.28, .36, .05, pick([TEAL, AMA, '#f06595', '#3b9cf2', '#94d82d'])), -.7 + i * .35, 1.12, .95)); return g; };
  const semaforo = () => { const g = G(at(tubo(.12, .16, 1.5, OSC, 0, 6), 0, .75, 0), at(rb(.56, 1.3, .5, OSC, .3), 0, 2.05, 0), at(rb(.66, .1, .6, AMA, .3), 0, 2.75, 0)); for (const s of [1, -1]) g.add(at(bola(.16, '#f0564f'), 0, 2.43, s * .2), at(bola(.16, AMA), 0, 2.05, s * .2), at(bola(.16, '#39c06f'), 0, 1.67, s * .2)); return g; };
  const visor = () => G(at(tubo(.12, .2, 1.0, OSC, 0, 6), 0, .5, 0), at(rb(.5, .46, .8, TEAL, .4), 0, 1.25, 0), at(tubo(.14, .14, .2, BL, 0, 6), .13, 1.25, .46), at(tubo(.14, .14, .2, BL, 0, 6), -.13, 1.25, .46));
  const bici = c => { const g = new T.Group(); for (const z of [.5, -.5]) { const r = aro(.3, .08, OSC); r.rotation.y = PI / 2; g.add(at(r, 0, .38, z)); } g.add(at(box(.1, .12, 1.0, c), 0, .62, 0), at(box(.1, .5, .1, c), 0, .85, .42), at(box(.5, .08, .1, OSC), 0, 1.1, .42), at(box(.2, .1, .34, OSC), 0, .98, -.3), at(box(.1, .4, .1, c), 0, .8, -.3)); return g; };
  const puesto = (c1, c2 = BL) => { const g = G(at(box(2.8, .95, 1.3, C.madera), 0, .48, 0), at(box(3.0, .1, 1.5, C.madera2), 0, 1.0, 0)); for (const s of [1, -1]) g.add(at(tubo(.07, .07, 2.7, BL, 0, 6), s * 1.35, 1.35, .6), at(tubo(.07, .07, 2.7, BL, 0, 6), s * 1.35, 1.35, -.6)); for (let i = 0; i < 6; i++) { const t = box(.5, .1, 2.0, i % 2 ? c1 : c2); t.rotation.x = .22; g.add(at(t, -1.25 + i * .5, 2.75, .12)); } g.add(at(box(.5, .4, .5, AMA), -.9, 1.25, .1), at(bola(.24, '#f0564f'), -.1, 1.28, .2), at(bola(.22, '#3b9cf2'), .35, 1.26, -.1), at(tubo(.2, .16, .5, '#a66bf0'), 1.0, 1.3, .1), at(box(.7, .6, .6, C.madera2), 2.0, .3, .3)); return g; };

  /* ---------- el piso de la ciudad: aceras por dentro y por fuera del lazo ---------- */
  const SUBE = .3, piso = (x, z) => alto(x, z) + SUBE;
  const pp = (o, x, z, r = 0, op = {}) => pon(o, x, z, r, Object.assign({ y: piso(x, z) - .03 }, op));
  const aceraFuera = [];
  {
    const S0 = [-17, -35.2], S1 = [21, -33.6], sx = S1[0] - S0[0], sz = S1[1] - S0[1], sl = sx * sx + sz * sz, R = 7, F = R + 2, pos = [], cs = [], idx = [];
    const tonos = ['#cfc6b8', '#efe8dc', '#e3dbce', '#efe8dc', '#e3dbce', '#efe8dc', '#e3dbce', '#f4eee3', '#f4eee3'].map(col3);
    for (let i = 0; i < NL; i++) {
      const p = LOOP[i], [tx, tz] = tg(i), ix = p.x + tz * 1.8, iz = p.z - tx * 1.8, t = cl(((ix - S0[0]) * sx + (iz - S0[1]) * sz) / sl, 0, 1), ex = S0[0] + sx * t, ez = S0[1] + sz * t;
      pos.push(ix, alto(ix, iz) + .02, iz); cs.push(tonos[0].r, tonos[0].g, tonos[0].b);
      for (let k = 0; k <= R; k++) { const u = k / R, x = ix + (ex - ix) * u, z = iz + (ez - iz) * u, c = tonos[k + 1]; pos.push(x, alto(x, z) + SUBE, z); cs.push(c.r, c.g, c.b); }
    }
    for (let i = 0; i < NL; i++) { const a = i * F, b = ((i + 1) % NL) * F; for (let k = 0; k < F - 1; k++) idx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1); }
    // acera de afuera: solo donde hay meseta y no llega otro camino
    const b0 = pos.length / 3;
    for (let i = 0; i < NL; i++) {
      const p = LOOP[i], [tx, tz] = tg(i), x0 = p.x - tz * 1.8, z0 = p.z + tx * 1.8; let an = 0;
      for (const d of [4.6, 3.9, 3.2, 2.9]) { const x = p.x - tz * d, z = p.z + tx * d; if (alto(x, z) > p.y - .9 && ter.bio(x, z) === 3) { an = d; break; } }
      aceraFuera.push(an && dDe(OTROS, x0, z0) > 2.9 && dDe(OTROS, p.x - tz * 3.4, p.z + tx * 3.4) > 2.9 ? an : 0);
      const x1 = p.x - tz * (an || 3.2), z1 = p.z + tx * (an || 3.2), y = p.y + SUBE - .12, c0 = tonos[0], c1 = tonos[1], c2 = tonos[2];
      pos.push(x0, y - .28, z0, x0, y, z0, x1, y, z1, x1, y - 1.7, z1); cs.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b, c0.r, c0.g, c0.b);
    }
    for (let i = 0; i < NL; i++) { const j = (i + 1) % NL; if (!aceraFuera[i] || !aceraFuera[j]) continue; const a = b0 + i * 4, b = b0 + j * 4; for (let k = 0; k < 3; k++) idx.push(a + k, a + k + 1, b + k, b + k, a + k + 1, b + k + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals();
    mete(MV.ciudad, g, [{ x: 0, y: 0, z: 0 }]);
    // el pasto y las piedritas de la isla no deben asomar entre las losas
    const dentro = (x, z) => { let c = false; for (let i = 0, j = NL - 1; i < NL; j = i++) { const a = LOOP[i], b = LOOP[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c; } return c; };
    const m4 = new T.Matrix4(), cero = new T.Matrix4().makeScale(0, 0, 0);
    ctx.raiz.traverse(o => {
      if (!o.isInstancedMesh || !o.userData.lim || !o.boundingSphere) return; const c = o.boundingSphere.center; if (c.x < -80 || c.x > 85 || c.z < -95 || c.z > 30) return; let n = 0;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4); const x = m4.elements[12], z = m4.elements[14]; if (x < -42 || x > 48 || z < -58 || z > -9) continue;
        let d = 1e9, j = 0; for (let k = 0; k < NL; k++) { const p = LOOP[k], q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; j = k; } }
        if (d > 1.75 && (dentro(x, z) || d < aceraFuera[j] + .1)) { o.setMatrixAt(i, cero); n++; }
      }
      if (n) o.instanceMatrix.needsUpdate = true;
    });
  }

  /* ---------- torres ---------- */
  // bloque de vidrio con losas cada piso y pilares en las esquinas
  function bloque(g, w, d, h, y0, vid, marco = BL, paso = 1.9) {
    g.add(at(box(w, h, d, vid, GL), 0, y0 + h / 2, 0));
    for (let y = y0 + paso; y < y0 + h - .5; y += paso) g.add(at(box(w + .22, .16, d + .22, marco), 0, y, 0));
    for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(at(box(.34, h, .34, marco), sx * w / 2, y0 + h / 2, sz * d / 2));
    g.add(at(box(w + .34, .3, d + .34, marco), 0, y0 + h + .15, 0));
  }
  const aguja = (g, y, h = 3.2) => g.add(at(tubo(.06, .1, h, GRIS, 0, 6), 0, y + h / 2, 0), at(foco(.22, '#ff4d4d', 2.8, 1), 0, y + h + .15, 0));

  // la torre mayor: escalonada, con pantalla, reloj y puerta giratoria. El frente mira a +z (sur)
  const TM = { x: 1.5, z: -39.9 };
  {
    const g = new T.Group(), niveles = [[6.4, 5.5, 8], [5.2, 4.5, 6], [4.0, 3.5, 4.6], [2.8, 2.5, 3]], y0 = piso(TM.x, TM.z) - .05; let y = .5;
    g.add(at(box(7.2, .5, 6.4, LOSA), 0, .25, 0));
    niveles.forEach(([w, d, h]) => { bloque(g, w, d, h, y, VID); g.add(at(box(w + .5, .26, d + .5, ORO), 0, y + h + .43, 0)); y += h + .56; });
    const pir = M(new T.ConeGeometry(1.75, 2.2, 4), ORO, BRI); pir.rotation.y = PI / 4; g.add(at(pir, 0, y + 1.1, 0)); aguja(g, y + 2.1, 3.4);
    g.add(at(pantalla(4.4, 2.5), 0, 5.4, 5.5 / 2 + .3));
    // reloj en el tercer nivel: el minutero da vueltas
    const yr = .5 + 8 + .56 + 6 + .56 + 2.5, zr = 3.5 / 2 + .12, cara = tubo(1.25, 1.25, .16, BL, 0, 20), marco = tubo(1.4, 1.4, .1, ORO, BRI, 20); cara.rotation.x = marco.rotation.x = PI / 2; g.add(at(marco, 0, yr, zr), at(cara, 0, yr, zr + .06));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, m = box(i % 3 ? .08 : .14, i % 3 ? .16 : .3, .04, OSC); m.rotation.z = -a; g.add(at(m, Math.sin(a) * 1.0, yr + Math.cos(a) * 1.0, zr + .15)); }
    const hora = box(.14, .62, .05, CORAL); hora.rotation.z = -1.1; g.add(at(hora, Math.sin(1.1) * .24, yr + Math.cos(1.1) * .24, zr + .18), at(bola(.12, ORO), 0, yr, zr + .3));
    const min = new T.Group(), mm = box(.1, .95, .05, OSC); mm.castShadow = false; min.add(at(mm, 0, .4, 0)); vivo.add(at(min, TM.x, y0 + yr, TM.z + zr + .24)); vivos.push(t => { min.rotation.z = -t * .35; });
    // puerta giratoria y marquesina
    const zp = 5.5 / 2 + .75; g.add(at(tubo(1.05, 1.05, .14, ORO, BRI, 12), 0, 3.02, zp), at(tubo(1.05, 1.1, .12, LOSA, 0, 12), 0, .56, zp), at(rb(3.4, .22, 2.0, CORAL, .3), 0, 3.25, zp - .1));
    for (const s of [1, -1]) g.add(at(tubo(.09, .09, 2.4, ORO, 0, 6), s * 1.02, 1.8, zp), at(tubo(.09, .09, 2.4, ORO, 0, 6), 0, 1.8, zp + s * 1.02));
    const giro = funde(G(at(box(1.9, 2.3, .07, '#9fd8f0'), 0, 1.15, 0), at(box(.07, 2.3, 1.9, '#9fd8f0'), 0, 1.15, 0), at(tubo(.1, .1, 2.3, GRIS, 0, 6), 0, 1.15, 0)), false);
    vivo.add(at(giro, TM.x, y0 + .62, TM.z + zp)); vivos.push(t => { giro.rotation.y = t * 1.1; });
    for (const s of [1, -1]) g.add(at(bandera(s > 0 ? CORAL : TEAL, 4.2), s * 3.1, .5, 2.4));
    pp(g, TM.x, TM.z, 4.3, { y: y0 });
  }
  // torre redonda con la cinta de cotizaciones dando la vuelta
  {
    const g = new T.Group(), r = 3.1, h = 19, vid = '#35b6c9', gAro = new T.CylinderGeometry(r + .17, r + .17, .2, 20);
    g.add(at(M(new T.CylinderGeometry(r + .5, r + .6, .5, 20), LOSA), 0, .25, 0), at(M(new T.CylinderGeometry(r, r, h, 20), vid, BRI), 0, .5 + h / 2, 0));
    for (let y = 2.6; y < h + .4; y += 2.1) if (Math.abs(y - 6.8) > .4) g.add(at(M(gAro, BL), 0, y, 0));
    g.add(at(new T.Mesh(new T.CylinderGeometry(r + .24, r + .24, .9, 20, 1, true), mCinta), 0, 6.8, 0), at(M(new T.CylinderGeometry(r + .3, r + .3, .14, 20), VID3), 0, 6.28, 0), at(M(new T.CylinderGeometry(r + .3, r + .3, .14, 20), VID3), 0, 7.32, 0));
    g.add(at(M(new T.CylinderGeometry(r + .25, r + .25, .34, 20), BL), 0, h + .67, 0), at(tubo(2.2, 2.2, 2.2, vid, BRI, 16), 0, h + 1.94, 0), at(tubo(2.36, 2.36, .22, BL, 0, 16), 0, h + 3.1, 0), at(M(new T.SphereGeometry(2.2, 16, 6, 0, TAU, 0, PI / 2), CORAL), 0, h + 3.2, 0));
    aguja(g, h + 5.3, 2.4);
    g.add(at(rb(2.2, .2, 1.6, AMA, .3), 0, 3.1, r + .5), at(box(1.5, 2.5, .12, VID3, GL), 0, 1.75, r - .02));
    pp(g, 8.6, -38.8, r + .7, { ry: -.25 });
  }
  // torres gemelas unidas por un puente de vidrio
  {
    const g = new T.Group();
    [[-3, 16.5], [3, 19]].forEach(([x, h]) => {
      const t = new T.Group(); t.add(at(box(5, .5, 5, LOSA), 0, .25, 0)); bloque(t, 4.4, 4.4, h, .5, VID2); bloque(t, 3, 3, 2.2, h + .8, VID2);
      const pir = M(new T.ConeGeometry(2.25, 2.4, 4), BL); pir.rotation.y = PI / 4; t.add(at(pir, 0, h + 4.5, 0)); aguja(t, h + 5.6, 2.2);
      t.add(at(box(1.4, 2.4, .12, VID3, GL), 0, 1.7, 2.22), at(rb(2.2, .2, 1.3, CORAL, .3), 0, 3.05, 2.6)); g.add(at(t, x, 0, 0));
    });
    g.add(at(box(1.9, 1.5, 1.8, '#5ad1ff', GL), 0, 11, 0), at(box(2.0, .18, 2.0, BL), 0, 11.84, 0), at(box(2.0, .18, 2.0, BL), 0, 10.16, 0));
    // cartel de formas en la fachada
    const disco = tubo(.55, .55, .1, CORAL, 0, 12); disco.rotation.x = PI / 2; g.add(at(G(at(box(3.4, 1.9, .16, VID3), 0, 0, 0), at(disco, -1.0, 0, .1), at(box(.9, .9, .1, AMA), .1, 0, .1), at(M(new T.ConeGeometry(.6, 1.0, 3), '#5ad1ff'), 1.15, -.05, .12)), -3, 9.2, 2.34));
    pp(g, 18.5, -38.1, 5.6, { ry: -.165 });
  }
  // torre aguja: delgada, de vidrio oscuro y filos dorados
  {
    const g = new T.Group(); g.add(at(box(4.2, .5, 4.2, LOSA), 0, .25, 0)); bloque(g, 3.6, 3.6, 13, .5, VID3, ORO, 1.6); bloque(g, 2.4, 2.4, 3, 14.3, VID3, ORO, 1.6);
    const pir = M(new T.ConeGeometry(1.2, 3.4, 4), ORO, BRI); pir.rotation.y = PI / 4; g.add(at(pir, 0, 19.6, 0)); aguja(g, 21, 2.6);
    g.add(at(box(1.2, 2.3, .12, '#5ad1ff', GL), 0, 1.65, 1.82));
    pp(g, -8, -40, 2.9);
  }
  // torre de piedra con helipuerto y helicóptero
  const TH = { x: -15.6, z: -31.0, h: 13.5 };
  {
    const g = new T.Group(), y0 = piso(TH.x, TH.z) - .05, yt = TH.h + .3, w = 4.6;
    g.add(at(box(w, TH.h, w, PIED), 0, TH.h / 2, 0), at(box(w + .3, .8, w + .3, '#d9c9ad'), 0, .4, 0), at(box(w + .25, .3, w + .25, '#e2d2b6'), 0, TH.h + .15, 0));
    for (let y = 2.1; y < TH.h - .9; y += 1.75) g.add(at(box(w - .7, .95, w + .06, '#46607c', GL), 0, y, 0), at(box(w + .06, .95, w - .7, '#46607c', GL), 0, y, 0));
    const cir = aro(2.0, .09, AMA); cir.rotation.x = PI / 2; g.add(at(tubo(2.65, 2.65, .3, OSC, 0, 20), 0, yt + .15, 0), at(tubo(2.3, 2.3, .05, '#55617a', 0, 20), 0, yt + .32, 0), at(cir, 0, yt + .34, 0));
    for (const s of [1, -1]) g.add(at(box(.22, .05, 1.5, BL), s * .5, yt + .36, 0)); g.add(at(box(1.2, .05, .22, BL), 0, yt + .36, 0));
    // helicóptero de juguete
    const he = new T.Group(), ch = CORAL;
    he.add(at(elip(.75, .65, 1.05, ch), 0, .95, .1), at(elip(.6, .45, .6, '#9fd8f0', BRI, gB8), 0, 1.02, .62), at(rb(.3, .3, 1.7, ch, .4), 0, 1.1, -1.5), at(box(.12, .7, .5, BL), 0, 1.45, -2.2), at(tubo(.12, .12, .4, OSC, 0, 6), 0, 1.7, .1));
    for (const s of [1, -1]) he.add(at(box(.12, .1, 1.9, OSC), s * .6, .2, .1), at(tubo(.05, .05, .5, OSC, 0, 5), s * .5, .45, .5), at(tubo(.05, .05, .5, OSC, 0, 5), s * .5, .45, -.3));
    he.rotation.y = .6; g.add(at(he, 0, yt + .3, 0));
    const rotor = funde(G(box(3.6, .06, .26, OSC), box(.26, .06, 3.6, OSC), at(tubo(.16, .16, .14, AMA, 0, 6), 0, .05, 0)), false);
    vivo.add(at(rotor, TH.x + Math.sin(.6) * .1, y0 + yt + 2.25, TH.z + Math.cos(.6) * .1)); vivos.push(t => { rotor.rotation.y = t * 9; });
    g.add(at(box(1.8, 2.5, .12, '#46607c', GL), 0, 1.6, w / 2 + .03), at(rb(2.6, .2, 1.1, TEAL, .3), 0, 2.95, w / 2 + .45));
    pp(g, TH.x, TH.z, 3.8, { y: y0 });
  }
  // el banco: columnas, frontón y una moneda de oro
  {
    const g = new T.Group(), w = 6.5, d = 5;
    g.add(at(box(w + .9, .3, d + 1.5, LOSA), 0, .15, .2), at(box(w + .4, .3, d + 1.0, '#f3ede2'), 0, .45, .2), at(box(w - .6, 5.0, d - .8, PIED), 0, 3.1, -.3));
    for (let i = 0; i < 6; i++) { const x = -w / 2 + .5 + i * (w - 1) / 5; g.add(at(tubo(.3, .34, 4.5, BL, 0, 10), x, 2.95, d / 2 - .25), at(box(.8, .22, .8, BL), x, 5.3, d / 2 - .25), at(box(.8, .2, .8, BL), x, .7, d / 2 - .25)); }
    g.add(at(box(w + .3, .7, d + .5, BL), 0, 5.75, 0));
    const fr = new T.CylinderGeometry(3.93, 3.93, d + .5, 3).rotateX(-PI / 2); fr.scale(1, .29, 1); fr.translate(0, .57, 0); g.add(at(M(fr, BL), 0, 6.1, 0));
    const mon = tubo(.55, .55, .14, ORO, BRI, 14); mon.rotation.x = PI / 2; g.add(at(mon, 0, 6.85, d / 2 + .3), at(box(1.5, 2.7, .12, '#7a4f2e'), 0, 1.95, d / 2 - .68), at(bola(.09, ORO), .4, 1.9, d / 2 - .58));
    g.add(at(rot('BANCO'), 0, 5.75, d / 2 + .27));
    for (const s of [1, -1]) g.add(at(farol(), s * 3.9, .3, 2.9));
    pp(g, -9.1, -29.3, 4.2);
  }
  // la bolsa: vitrina, cinta de cotizaciones y la gráfica en la azotea
  {
    const g = new T.Group(), w = 7.5, d = 4.6;
    g.add(at(box(w + .6, .4, d + 1.3, LOSA), 0, .2, .3), at(box(w, 5.3, d, BL), 0, 3.05, 0), at(box(w - 1.2, 3.0, .14, VID, GL), 0, 2.3, d / 2 + .02), at(box(w + .3, .3, d + .3, VID3), 0, 5.85, 0));
    for (let i = 0; i < 5; i++) g.add(at(box(.16, 3.0, .2, BL), -w / 2 + .6 + i * (w - 1.2) / 4, 2.3, d / 2 + .08));
    g.add(at(cinta(w + .1, .7), 0, 5.05, d / 2 + .06), at(box(w + .2, .9, .1, VID3), 0, 5.05, d / 2));
    for (const s of [1, -1]) { const c = cinta(d + .1, .7, .4); c.rotation.y = s * PI / 2; g.add(at(c, s * (w / 2 + .06), 5.05, 0)); }
    g.add(at(rot('BOLSA'), 0, 4.2, d / 2 + .12), at(rb(2.6, .2, 1.3, CORAL, .3), 0, 3.5, d / 2 + .6), at(box(1.5, 2.6, .1, VID3, GL), 0, 1.7, d / 2 + .1));
    g.add(at(pantalla(5.2, 2.6), 0, 8.0, .4), at(tubo(.1, .1, 1.2, OSC, 0, 6), -2, 6.5, .2), at(tubo(.1, .1, 1.2, OSC, 0, 6), 2, 6.5, .2));
    for (const s of [1, -1]) g.add(at(bandera(s > 0 ? '#39c06f' : '#f0564f', 3), s * 3.4, 6, -1.6));
    pp(g, 17, -27.8, 4.4);
  }

  /* ---------- la plaza: fuente con la flecha al alza, el toro y el oso ---------- */
  const PZ = { x: 5.0, z: -32, r: 4.8 }, yPZ = piso(PZ.x, PZ.z) + .1;
  function toro() {
    const c = '#f2b23c', c2 = '#ffd774', cu = '#fff3d6', os = '#a8691f', g = new T.Group(), o = BRI;
    const cuerpo = elip(1.0, .95, 1.55, c, o, gB14); cuerpo.rotation.x = .1; g.add(at(cuerpo, 0, 1.3, 0), at(elip(.86, .86, .86, c, o, gB14), 0, 1.72, .78));
    const cab = new T.Group(); cab.add(rb(1.1, 1.0, 1.0, c, .42, o), at(rb(.84, .56, .5, c2, .45, o), 0, -.26, .55), at(bola(.07, os), .2, -.22, .82), at(bola(.07, os), -.2, -.22, .82));
    const ar = aro(.17, .05, '#ffffff'); cab.add(at(ar, 0, -.52, .76));
    for (const s of [1, -1]) {
      const h1 = cono(.2, .7, cu), h2 = cono(.13, .5, cu), ceja = box(.36, .09, .1, os); h1.rotation.z = -s * 1.15; h2.rotation.z = -s * .25; ceja.rotation.z = -s * .4;
      cab.add(at(h1, s * .82, .42, .05), at(h2, s * 1.2, .78, .05), at(elip(.2, .12, .14, c2, o, gB6), s * .66, .1, -.2), at(bola(.11, '#ffffff'), s * .3, .12, .47), at(bola(.06, '#3a2a1c'), s * .3, .12, .56), at(ceja, s * .3, .3, .5));
    }
    cab.rotation.x = .35; g.add(at(cab, 0, 1.4, 1.9));
    for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(at(tubo(.28, .25, .9, c, o, 10), sx * .55, .5, sz * .85 + .1), at(tubo(.29, .31, .22, os, 0, 10), sx * .55, .11, sz * .85 + .1));
    const cola = tubo(.07, .07, 1.0, c, o, 6); cola.rotation.x = -.7; g.add(at(cola, 0, 1.75, -1.75), at(bola(.17, os), 0, 2.15, -2.05));
    return g;
  }
  function oso() {
    const c = '#c9803f', c2 = '#eebd84', os = '#5b3a1e', cu = '#fff3d6', g = new T.Group(), o = BRI;
    g.add(at(elip(1.05, 1.25, .95, c, o, gB14), 0, 1.75, 0), at(elip(.7, .85, .5, c2, o), 0, 1.65, .55), at(elip(.8, .8, .8, c, o, gB14), 0, 3.25, .1), at(elip(.38, .3, .32, c2, o, gB8), 0, 3.12, .78), at(bola(.12, os), 0, 3.24, 1.05), at(elip(.16, .12, .08, os, 0, gB6), 0, 2.98, .98));
    for (const s of [1, -1]) {
      const br = tubo(.27, .27, .9, c, o, 8); br.rotation.z = -s * .56;
      g.add(at(tubo(.38, .42, .8, c, o, 10), s * .5, .4, 0), at(elip(.42, .2, .55, c, o, gB8), s * .5, .2, .22), at(br, s * 1.15, 2.98, .15), at(bola(.3, c, o), s * 1.5, 3.55, .15), at(bola(.28, c, o), s * .9, 2.6, .15));
      for (let i = -1; i <= 1; i++) { const u = cono(.07, .22, cu, 0, 5); u.rotation.z = -s * .5; g.add(at(u, s * 1.62 + i * .13, 3.84, .15 + .05 * i)); }
      g.add(at(bola(.27, c, o), s * .6, 3.9, 0), at(bola(.15, c2, o), s * .6, 3.9, .17), at(bola(.08, os), s * .3, 3.45, .78));
    }
    g.add(at(bola(.2, c, o), 0, 1.2, -.95));
    return g;
  }
  {
    const g = new T.Group();
    g.add(at(M(new T.CylinderGeometry(PZ.r, PZ.r + .12, .5, 28), '#efe6d6'), 0, -.25, 0), at(M(new T.CylinderGeometry(PZ.r - .45, PZ.r - .45, .04, 28), '#e0d2b8'), 0, .02, 0), at(M(new T.CylinderGeometry(3.3, 3.3, .04, 24), '#f7efe0'), 0, .04, 0));
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 8, s = box(.5, .05, 1.1, i % 2 ? CORAL : TEAL); s.rotation.y = a; g.add(at(s, Math.sin(a) * 3.85, .05, Math.cos(a) * 3.85)); }
    // fuente
    g.add(at(M(new T.CylinderGeometry(1.55, 1.7, .55, 20), BL), 0, .28, 0), at(tubo(.5, .62, .9, BL, 0, 10), 0, .45, 0), at(tubo(.62, .5, .16, ORO, BRI, 10), 0, .98, 0));
    // estatuas en sus pedestales: flanquean la fuente, se miran de reojo y dan la cara a la entrada
    const pt = G(at(rb(2.4, 1.0, 3.7, BL, .1), 0, .5, 0), at(box(2.6, .4, 3.9, LOSA), 0, -.04, 0), at(box(1.1, .4, .08, ORO, GL), 0, .55, 1.87), at(toro(), 0, 1.0, -.2)); pt.rotation.y = .75; g.add(at(pt, -3.2, .02, -.6));
    const po = G(at(rb(2.5, 1.0, 2.5, BL, .1), 0, .5, 0), at(box(2.7, .4, 2.7, LOSA), 0, -.04, 0), at(box(1.1, .4, .08, ORO, GL), 0, .55, 1.27), at(oso(), 0, 1.0, 0)); po.rotation.y = -.7; g.add(at(po, 3.2, .02, -1.0));
    // tableros de cotizaciones a los lados de la entrada
    for (const s of [1, -1]) { const tb = G(at(rb(.5, 2.6, .5, OSC, .3), 0, 1.3, 0), at(box(2.3, .6, .12, VID3), 0, 2.2, .3), at(cinta(2.2, .5, s > 0 ? .1 : .6), 0, 2.2, .37)); tb.rotation.y = s * .5; g.add(at(tb, s * 2.9, 0, 3.7)); }
    g.add(at(banca(), 0, 0, -3.8));
    for (const a of [1.2, -1.2]) { const lx = Math.sin(a) * 4.5, lz = Math.cos(a) * 4.5; if (dCam(PZ.x + lx, PZ.z + lz) > 5.4) g.add(at(farol(), lx, 0, lz)); }
    pp(g, PZ.x, PZ.z, PZ.r + .2, { y: yPZ });
    const agua = new T.Mesh(new T.CircleGeometry(1.35, 20).rotateX(-PI / 2), ctx.flujo({ a: '#35b0e6', b: '#a8ecfa', vel: 1.4, bandas: 9, orilla: 0 })); vivo.add(at(agua, PZ.x, yPZ + .5, PZ.z));
    // la flecha al alza gira sobre la fuente
    const fl = new T.Group();
    [[-.75, .0], [-.25, .55], [.3, .25], [.85, 1.05]].forEach((p, i, L) => { if (!i) return; const a = L[i - 1], dx = p[0] - a[0], dy = p[1] - a[1], s = rb(Math.hypot(dx, dy) + .22, .24, .26, ORO, .4, BRI); s.rotation.z = Math.atan2(dy, dx); fl.add(at(s, (a[0] + p[0]) / 2, (a[1] + p[1]) / 2 + 1.4, 0)); });
    const punta = cono(.36, .62, ORO, BRI); punta.rotation.z = -.62; fl.add(at(punta, 1.02, 2.62, 0), at(bola(.2, ORO, BRI), -.75, 1.4, 0));
    for (let i = 0; i < 3; i++) fl.add(at(tubo(.3, .3, .1, AMA, BRI, 10), 0, 1.12 + i * .1, 0));
    const flecha = funde(fl, false); vivo.add(at(flecha, PZ.x, yPZ, PZ.z)); vivos.push(t => { flecha.rotation.y = t * .7; flecha.position.y = yPZ + .08 * Math.sin(t * 2); });
  }

  /* ---------- café y tienda ---------- */
  {
    const g = new T.Group();
    g.add(at(rb(2.4, 1.15, 1.5, TEAL, .12), 0, .58, 0), at(box(2.6, .12, 1.7, BL), 0, 1.2, 0), at(box(2.4, 1.2, .14, BL), 0, 1.85, -.7));
    for (let i = 0; i < 6; i++) { const t = box(.44, .1, 1.5, i % 2 ? TEAL : BL); t.rotation.x = .26; g.add(at(t, -1.1 + i * .44, 2.5, .25)); }
    for (const s of [1, -1]) g.add(at(tubo(.06, .06, 1.3, BL, 0, 6), s * 1.2, 1.85, .75));
    // la taza gigante del techo
    g.add(at(tubo(.52, .4, .8, BL, 0, 12), 0, 3.05, -.2), at(tubo(.45, .45, .06, '#7a4f2e', 0, 12), 0, 3.44, -.2), at(aro(.3, .09, BL), .58, 3.05, -.2), at(tubo(.6, .6, .08, CORAL, 0, 12), 0, 2.62, -.2));
    g.add(at(rot('CAFÉ'), 0, 1.95, -.62), at(tubo(.16, .14, .3, BL, 0, 6), -.7, 1.4, .1), at(tubo(.16, .14, .3, CORAL, 0, 6), -.3, 1.4, .25), at(box(.5, .34, .4, '#b97f4c'), .6, 1.42, .1));
    pp(g, 11.0, -24.7, 1.6, { ry: -.1 });
    for (const [x, z, c] of [[9.2, -27.1, CORAL], [12.2, -27.6, AMA], [10.8, -29.4, TEAL]]) {
      const m = G(at(tubo(.6, .6, .08, BL, 0, 10), 0, .8, 0), at(tubo(.07, .07, .8, OSC, 0, 6), 0, .4, 0), sombri(c));
      for (let k = 0; k < 2; k++) { const a = k * PI + .6, s = G(at(box(.42, .1, .42, c), 0, .48, 0), at(box(.42, .5, .08, c), 0, .75, -.19), at(box(.08, .46, .08, OSC), .15, .23, .15), at(box(.08, .46, .08, OSC), -.15, .23, -.15)); s.rotation.y = a + PI; m.add(at(s, Math.sin(a) * .95, 0, Math.cos(a) * .95)); }
      pp(m, x, z, 1.2, { ry: rr(0, 6) });
    }
  }
  // la tienda: un cholet de fantasía junto a su casilla
  {
    const n = A.find(q => q.tipo === 'tienda'), q = lado(n, 7.8, 1), g = new T.Group(), w = 4.6, d = 3.4, tq = '#22c1b0', mg = '#e64980', nj = '#ff922b', lm = '#94d82d', mo = '#7950f2', esp = '#5ad1ff';
    g.add(at(box(w + .5, .3, d + .5, LOSA), 0, .15, 0), at(box(w, 6.2, d, tq), 0, 3.4, 0), at(box(w - 1.0, 2.0, .12, VID3, GL), 0, 1.5, d / 2 + .02));
    for (let i = 0; i < 7; i++) { const t = box(w / 7, .12, 1.3, i % 2 ? '#f06595' : BL); t.rotation.x = .3; g.add(at(t, -w / 2 + w / 14 + i * w / 7, 2.85, d / 2 + .55)); }
    for (const sx of [-1, -.34, .34, 1]) g.add(at(box(.36, 6.2, .2, mg), sx * (w / 2 - .18), 3.4, d / 2 + .06), at(rb(.6, .34, .36, AMA, .3), sx * (w / 2 - .18), 6.5, d / 2 + .08), at(rb(.6, .3, .36, AMA, .3), sx * (w / 2 - .18), .5, d / 2 + .08));
    g.add(at(box(w + .12, .34, d + .12, nj), 0, 3.3, 0), at(box(w + .3, .4, d + .3, mo), 0, 6.7, 0));
    for (const sx of [-1, 1]) g.add(at(rb(1.0, 1.7, .14, AMA, .4), sx * 1.45, 4.9, d / 2 + .05), at(box(.74, 1.4, .1, esp, GL), sx * 1.45, 4.9, d / 2 + .12));
    const rm = box(1.6, 1.6, .1, AMA), rombo = box(1.22, 1.22, .12, esp, GL); rm.rotation.z = rombo.rotation.z = PI / 4; g.add(at(rm, 0, 4.9, d / 2 + .04), at(rombo, 0, 4.9, d / 2 + .1));
    const gPir = new T.ConeGeometry(.36, .7, 4).rotateY(PI / 4); for (let i = 0; i < 7; i++) g.add(at(M(gPir, [lm, AMA, mg, nj][i % 4]), -w / 2 + .33 + i * (w - .66) / 6, 7.25, d / 2 - .25));
    const te = M(new T.ConeGeometry(1.9, 1.3, 4), mg), ojo = tubo(.4, .4, .1, esp, BRI, 10); te.rotation.y = PI / 4; ojo.rotation.x = PI / 2; g.add(at(box(2.3, 1.5, 2.0, AMA), 0, 7.65, -.3), at(te, 0, 9.05, -.3), at(ojo, 0, 7.75, .72));
    // mostrador con mercancía y la bolsa de compras de emblema
    g.add(at(rb(3.0, .9, .7, C.madera, .12), 0, .75, d / 2 + .75), at(rb(.5, .5, .5, AMA, .2), -1.0, 1.45, d / 2 + .75), at(bola(.26, '#f0564f'), -.3, 1.46, d / 2 + .8), at(tubo(.2, .16, .5, mo, 0, 6), .3, 1.45, d / 2 + .7), at(rb(.6, .4, .5, lm, .2), 1.0, 1.4, d / 2 + .75));
    g.add(at(rb(.8, .8, .3, '#f06595', .15), 0, 3.3, d / 2 + .3), at(aro(.2, .05, BL, PI), 0, 3.7, d / 2 + .3));
    pp(g, q.x, q.z, 3.0, { ry: q.ang });
  }

  /* ---------- teleférico: dos estaciones, dos pilones y seis cabinas dando vueltas ---------- */
  const TELE = (() => {
    const OE = { x: 24.3, z: -31.6 }, OW = { x: -20, z: -36.2 }, D0 = Math.hypot(OW.x - OE.x, OW.z - OE.z), ux = (OW.x - OE.x) / D0, uz = (OW.z - OE.z) / D0, nx = uz, nz = -ux, RW = 1.3, ZR = 1.9, HC = 3.6;
    const WE = { x: OE.x - ux * ZR, z: OE.z - uz * ZR }, WW = { x: OW.x + ux * ZR, z: OW.z + uz * ZR }, Lc = D0 + ZR * 2, yE = piso(OE.x, OE.z) + HC, yW = piso(OW.x, OW.z) + HC;
    const s1 = Lc * .3, s2 = Lc * .66, en = s => ({ x: WE.x + ux * s, z: WE.z + uz * s }), p1 = en(s1), p2 = en(s2), HP = 11, y1 = piso(p1.x, p1.z) + HP, y2 = piso(p2.x, p2.z) + HP, sal = ZR + 3.3;
    const yCable = s => s < sal ? yE : s < s1 ? yE + (y1 - yE) * (s - sal) / (s1 - sal) : s < s2 ? y1 + (y2 - y1) * (s - s1) / (s2 - s1) - .55 * Math.sin(PI * (s - s1) / (s2 - s1)) : s < Lc - sal ? y2 + (yW - y2) * (s - s2) / (Lc - sal - s2) : yW;
    function estacion() {
      const g = new T.Group();
      g.add(at(box(5.2, .5, 6.6, '#e9e4dc'), 0, .25, 0), at(box(5.4, .08, .3, AMA), 0, .52, 3.15), at(box(.3, .08, 6.6, AMA), 2.45, .52, 0), at(box(.3, .08, 6.6, AMA), -2.45, .52, 0), at(box(5.4, .22, 6.8, BL), 0, 4.9, 0));
      for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(at(tubo(.2, .24, 4.3, BL), sx * 2.35, 2.65, sz * 2.9));
      const arco = new T.CylinderGeometry(2.7, 2.7, 6.8, 12, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2); arco.scale(1, .5, 1); g.add(at(M(arco, TEAL), 0, 5.0, 0));
      const gCos = new T.CylinderGeometry(2.78, 2.78, .3, 12, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2); gCos.scale(1, .5, 1); for (const z of [-3.2, 0, 3.2]) g.add(at(M(gCos, BL), 0, 5.02, z));
      g.add(at(tubo(.28, .36, 3.3, OSC), 0, 2.15, -ZR), at(box(5.2, 1.3, .2, TEAL), 0, 1.15, -3.2), at(box(5.0, 2.3, .12, VID, GL), 0, 2.95, -3.2));
      for (const s of [1, -1]) for (const z of [-2.15, 2.15]) g.add(at(box(.1, .9, 1.9, BL), s * 2.5, 1.0, z), at(box(.14, .1, 1.9, TEAL), s * 2.5, 1.5, z));
      g.add(at(rb(1.0, 1.9, 1.0, CORAL, .2), 1.75, 1.45, -2.4), at(box(.7, .5, .06, VID3, GL), 1.75, 1.75, -1.88), at(box(1.2, .14, 1.2, BL), 1.75, 2.47, -2.4), at(banca(), -1.75, .5, -2.3));
      for (const x of [-.5, .5]) g.add(at(rb(.26, .9, .5, GRIS, .3), x * 2.2, .95, 2.6));
      g.add(at(foco(.32, AMA, 1.9, 2), 0, 6.62, 3.2), at(tubo(.12, .16, .3, OSC, 0, 6), 0, 6.38, 3.2), at(rb(2.4, .8, .2, BL, .3), 0, 5.5, 3.5));
      return g;
    }
    const ruedas = [], aros = [];
    [[OE, 1], [OW, -1]].forEach(([O, s], k) => {
      const ry = Math.atan2(ux * s, uz * s), y0 = piso(O.x, O.z) - .05;
      pp(estacion(), O.x, O.z, 4.3, { ry, y: y0 });
      const w = aro(RW, .14, AMA), rueda = new T.Group(); w.rotation.x = PI / 2; rueda.add(w, tubo(.3, .3, .3, OSC)); for (let i = 0; i < 4; i++) { const b = box(RW * 2, .1, .16, AMA); b.rotation.y = i * PI / 4; rueda.add(b); }
      const fr = funde(rueda, false), wc = k ? WW : WE; vivo.add(at(fr, wc.x, y0 + HC + .05, wc.z)); ruedas.push(fr);
    });
    // aros de luz que suben alrededor de la casilla cuando alguien toma el teleférico
    for (let i = 0; i < 3; i++) { const ar = new T.Mesh(new T.TorusGeometry(1, .07, 6, 28).rotateX(PI / 2), new T.MeshStandardMaterial({ color: AMA, emissive: AMA, emissiveIntensity: 1.6, transparent: true, opacity: 0, depthWrite: false })); ar.visible = false; ar.userData.siempre = true; vivo.add(ar); aros.push(ar); }
    // pilones
    for (const [p, y] of [[p1, y1], [p2, y2]]) {
      const g = new T.Group(), h = HP + .3;
      g.add(at(tubo(.7, .9, .6, LOSA, 0, 10), 0, .3, 0), at(tubo(.3, .46, h - .6, BL), 0, .6 + (h - .6) / 2, 0), at(rb(3.6, .36, .5, TEAL, .3), 0, h + .12, 0), at(foco(.2, '#ff4d4d', 2.8, 1), 0, h + .5, 0));
      for (let i = 1; i < 4; i++) g.add(at(tubo(.44, .47, .5, TEAL), 0, h * i / 4.3, 0));
      for (const s of [1, -1]) g.add(at(box(.3, .42, 1.3, OSC), s * RW, h - .13, 0));
      pp(g, p.x, p.z, 1.0, { ry: Math.atan2(ux, uz), y: y - HP - .03 });
    }
    // cables (ida y vuelta)
    const cb = new T.Group(), SS = [0, sal, s1, s1 + (s2 - s1) / 3, s1 + (s2 - s1) * 2 / 3, s2, Lc - sal, Lc];
    for (const s of [1, -1]) for (let i = 1; i < SS.length; i++) { const a = en(SS[i - 1]), b = en(SS[i]); cb.add(barra([a.x + nx * RW * s, yCable(SS[i - 1]) + .02, a.z + nz * RW * s], [b.x + nx * RW * s, yCable(SS[i]) + .02, b.z + nz * RW * s], .05, OSC)); }
    ctx.est.add(cb);
    // cabinas
    const semi = PI * RW, vuelta = Lc * 2 + semi * 2, cols = ['#f0564f', AMA, '#39c06f', '#3b9cf2', '#ff8a3c', '#a66bf0'], cabs = [];
    const gCab = aGeo(G(at(box(.5, .18, .34, OSC), 0, -.05, 0), at(tubo(.07, .07, 1.0, OSC, 0, 5), 0, -.6, 0), at(rb(1.25, .2, 1.6, '#ffffff', .3), 0, -1.16, 0), at(rb(1.45, 1.6, 1.8, '#ffffff', .28), 0, -2.0, 0), at(box(1.5, .62, 1.3, '#3a5f80'), 0, -1.72, 0), at(box(1.05, .62, 1.85, '#3a5f80'), 0, -1.72, 0), at(box(1.48, .12, 1.83, '#ffffff'), 0, -2.36, 0)));
    const imCab = new T.InstancedMesh(gCab, mVC, cols.length), ob = new T.Object3D(), kc = new T.Color(); cols.forEach((c, i) => { imCab.setColorAt(i, kc.set(c)); cabs.push(i * vuelta / cols.length); });
    imCab.frustumCulled = false; imCab.castShadow = false; imCab.userData.siempre = true; vivo.add(imCab);
    const mueve = (u, o) => {
      let x, z, y, dx, dz;
      if (u < Lc) { const q = en(u); x = q.x + nx * RW; z = q.z + nz * RW; y = yCable(u); dx = ux; dz = uz; }
      else if (u < Lc + semi) { const a = (u - Lc) / RW, c = Math.cos(a), s = Math.sin(a); x = WW.x + nx * RW * c + ux * RW * s; z = WW.z + nz * RW * c + uz * RW * s; y = yW; dx = -nx * s + ux * c; dz = -nz * s + uz * c; }
      else if (u < Lc * 2 + semi) { const sq = Lc - (u - Lc - semi), q = en(sq); x = q.x - nx * RW; z = q.z - nz * RW; y = yCable(sq); dx = -ux; dz = -uz; }
      else { const a = (u - Lc * 2 - semi) / RW, c = Math.cos(a), s = Math.sin(a); x = WE.x - nx * RW * c - ux * RW * s; z = WE.z - nz * RW * c - uz * RW * s; y = yE; dx = nx * s - ux * c; dz = nz * s - uz * c; }
      o.position.set(x, y, z); o.rotation.y = Math.atan2(dx, dz);
    };
    vivos.push(t => { cabs.forEach((u0, i) => { mueve((u0 + t * 2.6) % vuelta, ob); ob.rotation.z = .05 * Math.sin(t * 1.7 + u0); ob.updateMatrix(); imCab.setMatrixAt(i, ob.matrix); }); imCab.instanceMatrix.needsUpdate = true; ruedas[0].rotation.y = -t * 2; ruedas[1].rotation.y = -t * 2; });
    return { OE, OW, aros };
  })();
  // camino de losas y letrero de cada parada
  A.filter(n => n.tipo === 'teleferico').forEach((n, k) => {
    const O = k ? TELE.OW : TELE.OE, q = sitio(n, 3.3, 3.0, k ? [-1.7, 1.7, -2.6, 2.6, 0] : [1.7, -1.7, 2.6, -2.6, 0]);
    if (q) pp(letrero('TELEFÉRICO', TEAL), q.x, q.z, .5, { ry: q.ang });
    const dx = O.x - n.x, dz = O.z - n.z, L = Math.hypot(dx, dz); for (let s = 2.6; s < L - 3.4; s += 1.15) { const x = n.x + dx / L * s, z = n.z + dz / L * s, l = box(1.5, .1, .8, AMA); l.rotation.y = Math.atan2(dx, dz); pp(l, x, z, .5, { y: piso(x, z) + .02 }); }
  });

  /* ---------- quincena, antenas de señal, zorro ladrón, peñasco ---------- */
  const nQuin = A.find(n => n.sub === 'quincena'), qQuin = lado(nQuin, 3.4, 1), yQuin = piso(qQuin.x, qQuin.z);
  {
    const g = new T.Group(), c = '#12b886';
    g.add(at(rb(1.5, 1.9, 1.0, c, .16), 0, .95, 0), at(rb(1.7, .24, 1.3, BL, .3), 0, 2.0, .05), at(box(1.0, .62, .08, '#10151f'), 0, 1.36, .5), at(box(.86, .5, .04, '#5dfc9f'), 0, 1.36, .53), at(box(.8, .1, .12, OSC), 0, .86, .5), at(rb(.9, .3, .3, BL, .3), 0, .6, .5));
    pp(g, qQuin.x, qQuin.z, 1.0, { ry: qQuin.ang, y: yQuin - .03 });
    const mo0 = tubo(.38, .38, .12, ORO, BRI, 12); mo0.rotation.x = PI / 2; const mon = funde(G(mo0, box(.1, .42, .16, '#a8691f', GL)), false);
    vivo.add(at(mon, qQuin.x, yQuin + 2.52, qQuin.z)); vivos.push(t => { mon.rotation.y = t * 2.2; mon.position.y = yQuin + 2.52 + .07 * Math.sin(t * 3); });
  }
  // antena de señal junto a cada casilla de videollamada
  A.filter(n => n.sub === 'videollamada').forEach(n => {
    const q = sitio(n, 6.1, 5.85, [-1.2, 1.2, 0, 2.4, -2.4]) || lado(n, 7, 1, 0), g = new T.Group();
    g.add(at(tubo(.5, .6, .4, LOSA), 0, .2, 0), at(tubo(.12, .2, 4.4, BL, 0, 6), 0, 2.6, 0), at(tubo(.24, .24, .3, CORAL), 0, 1.6, 0), at(tubo(.22, .22, .3, CORAL), 0, 3.2, 0), at(foco(.2, '#ff4d4d', 2.8, 1), 0, 5.0, 0));
    const plato = elip(.75, .75, .2, GRIS, 0, gB8); plato.rotation.x = -.5; g.add(at(plato, 0, 3.95, .3), at(tubo(.04, .04, .6, OSC, 0, 5), 0, 4.1, .55));
    for (let i = 0; i < 3; i++) { const a = aro(.4 + i * .22, .05, '#5ad1ff', PI * .5); a.rotation.z = PI / 4; g.add(at(a, 0, 5.0, 0)); }
    if (libre(q.x, q.z, .7)) pp(g, q.x, q.z, .7, { ry: q.ang });
  });
  // el zorro ladrón: asoma detrás de un buzón con su costal de monedas
  {
    const n = A.find(q => q.tipo === 'robo'), q = lado(n, 3.5, 1, .4), y0 = piso(q.x, q.z), c = '#e8793a', c2 = '#fff3e0', os = '#2b2530', g = new T.Group();
    g.add(at(elip(.5, .62, .46, c), 0, .72, 0), at(elip(.3, .42, .2, c2, 0, gB8), 0, .68, .32), at(tubo(.16, .18, .34, os, 0, 6), .24, .17, .08), at(tubo(.16, .18, .34, os, 0, 6), -.24, .17, .08));
    const br = tubo(.11, .11, .6, c, 0, 6); br.rotation.z = 1.1; g.add(at(br, .52, .9, .12), at(bola(.13, os), .8, 1.02, .12));
    const mn = tubo(.17, .17, .05, ORO, BRI, 8); mn.rotation.x = PI / 2; g.add(at(elip(.42, .46, .4, '#c9a877'), 1.05, .5, .2), at(tubo(.12, .2, .22, '#b08d5c', 0, 6), 1.05, .98, .2), at(mn, 1.05, .55, .6));
    g.add(at(rb(.7, 1.15, .55, AMA, .3), -1.0, .58, .1), at(box(.44, .08, .05, os), -1.0, .85, .39), at(tubo(.3, .3, .1, AMA), -1.0, 1.2, .1));
    const cl0 = elip(.2, .2, .5, c, 0, gB8); cl0.rotation.set(-.5, .5, 0); g.add(at(cl0, -.25, .6, -.55), at(bola(.19, c2), -.45, .82, -.92));
    pp(g, q.x, q.z, 1.3, { ry: q.ang, y: y0 - .03 });
    const cab = new T.Group(); cab.add(elip(.42, .42, .42, c), at(elip(.2, .15, .26, c2, 0, gB8), 0, -.1, .38), at(bola(.07, os), 0, -.06, .62), at(box(.74, .17, .2, os), 0, .08, .3));
    for (const s of [1, -1]) { const o = cono(.17, .36, c, 0, 5), o2 = cono(.09, .2, os, 0, 5); o.rotation.z = -s * .25; o2.rotation.z = -s * .25; cab.add(at(o, s * .26, .46, 0), at(o2, s * .29, .58, 0), at(bola(.06, '#ffffff'), s * .17, .09, .4), at(elip(.2, .14, .12, c2, 0, gB6), s * .3, -.14, .22)); }
    const cabeza = funde(cab, false); vivo.add(at(cabeza, q.x, y0 + 1.55, q.z));
    vivos.push(t => { cabeza.rotation.set(.1 * Math.sin(t * 1.3), q.ang + .5 * Math.sin(t * .9), .12 * Math.sin(t * 2.1)); cabeza.position.y = y0 + 1.55 + .05 * Math.sin(t * 2.6); });
  }
  // el peñasco del derrumbe, en la orilla de la meseta
  const nDer = A.find(n => n.sub === 'derrumbe'), qDer = (() => { let q = lado(nDer, 5.4, -1); for (const d of [6.2, 5.8, 5.4, 5.0]) { q = lado(nDer, d, -1); if (alto(q.x, q.z) > nDer.y - 1.2) break; } return q; })();
  {
    const g = new T.Group(), c = '#b9a48a', c2 = '#9d8a74';
    g.add(at(elip(2.3, 2.6, 1.9, c), 0, 1.2, 0), at(elip(1.5, 1.9, 1.4, c2), 1.3, .7, .5), at(elip(1.3, 2.4, 1.2, c2), -1.2, 1.6, -.3), at(elip(.95, .8, .9, c, 0, gB8), .2, 3.9, .1), at(elip(.7, .6, .65, c2, 0, gB8), -.9, 4.2, .2), at(elip(.55, .5, .5, c, 0, gB8), .9, 3.2, .7));
    pon(g, qDer.x, qDer.z, 2.4, { hunde: 1.3, ry: qDer.ang });
    // aviso de piedras y conos
    const a = sitio(nDer, 3.4, 3.0, [-2.2, 2.2, -3, 3]) || lado(nDer, 4, 1, 0), av = G(at(tubo(.08, .1, 1.5, OSC, 0, 6), 0, .75, 0), at(M(new T.CylinderGeometry(.75, .75, .1, 3).rotateX(PI / 2), AMA), 0, 1.9, 0), at(bola(.14, OSC), -.12, 1.72, .08), at(bola(.1, OSC), .18, 1.66, .08), at(bola(.08, OSC), .05, 2.0, .08));
    pp(av, a.x, a.z, .4, { ry: a.ang });
    for (const k of [-1, 1]) { const b = lado(nDer, 2.9, -1, k * 2.4); pon(G(at(cono(.26, .7, '#ff8a3c'), 0, .4, 0), at(box(.6, .06, .6, '#ff8a3c'), 0, .03, 0), at(tubo(.2, .23, .12, BL), 0, .36, 0)), b.x, b.z, .3, { y: nDer.y + SUBE - .12 }); }
  }

  /* ---------- plazuelas de las estrellas, bienvenida, feria y mirador ---------- */
  A.filter(n => n.tipo === 'estrella').forEach(n => {
    for (const [d, ad] of [[3.6, -2.3], [3.6, 2.3], [5.0, 0]]) {
      const q = lado(n, d, 1, ad); if (!libre(q.x, q.z, .8)) continue;
      pp(G(at(rb(1.5, .6, 1.5, BL, .2), 0, .3, 0), at(box(1.2, .1, 1.2, '#7a4f2e'), 0, .6, 0), at(mata(.5), 0, 1.0, 0), at(bola(.2, AMA), .3, 1.3, .2), at(bola(.2, CORAL), -.3, 1.25, -.1), at(bola(.18, '#ffffff'), 0, 1.4, -.25)), q.x, q.z, .9, { ry: q.ang });
    }
    const s = lado(n, 2.9, 1, 0), est = M(ctx.estrellaGeo(.5, .06), ORO, BRI); est.rotation.x = -PI / 2; if (libre(s.x, s.z, .4)) pp(est, s.x, s.z, 0, { y: piso(s.x, s.z) + .05 });
  });
  { const q = sitio(A[0], 4.0, 3.1, [1.5, -1.5, 2.5, -2.5]); if (q) pp(letrero('LA ALTURA', TEAL, 2.5), q.x, q.z, .5, { ry: q.ang }); }
  // feria en la orilla oeste, frente al barrio
  [[-38.5, -40.2, '#f06595'], [-38.7, -35.8, TEAL], [-38.5, -29.6, '#ff922b']].forEach(([x, z, c]) => { if (ter.bio(x, z) === 3 && dCam(x, z) > 6.2) { pon(puesto(c), x, z, 2.0, { ry: PI / 2 }); const b = G(at(tubo(.42, .42, 1.0, C.madera2), 0, .5, 0), at(box(.8, .8, .8, C.madera), .9, .4, .2), at(mata(.3, '#f0564f'), .9, 1.0, .2)); pon(b, x + .3, z + 2.3, .8); } });
  // mirador del este: una glorieta sobre la orilla y un cartel de formas
  {
    const x = 37.6, z = -19.4; if (ter.bio(x, z) === 3 && dCam(x, z) > 6.2) {
      const g = new T.Group(); g.add(at(tubo(2.4, 2.5, .3, BL, 0, 12), 0, .15, 0));
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.add(at(tubo(.14, .16, 2.4, BL, 0, 6), Math.sin(a) * 2.0, 1.5, Math.cos(a) * 2.0)); }
      g.add(at(cono(2.7, 1.3, CORAL, 0, 12), 0, 3.35, 0), at(tubo(2.5, 2.5, .16, BL, 0, 12), 0, 2.74, 0), at(bola(.2, ORO, BRI), 0, 4.1, 0), at(banca(), 0, .3, -.6));
      pon(g, x, z, 2.6, { ry: .6 });
    }
    const cx = 41.6, cz = -27.6; if (ter.bio(cx, cz) === 3 && dCam(cx, cz) > 6) {
      const disco = tubo(.7, .7, .12, AMA, 0, 12), tri = M(new T.ConeGeometry(.8, 1.3, 3), '#5ad1ff'), g = new T.Group(); disco.rotation.x = PI / 2;
      g.add(at(box(.2, 3.4, .2, OSC), -1.9, 1.7, 0), at(box(.2, 3.4, .2, OSC), 1.9, 1.7, 0), at(box(5.0, 2.4, .2, VID3), 0, 3.6, 0), at(disco, -1.5, 3.6, .14), at(box(1.1, 1.1, .12, CORAL), 0, 3.6, .14), at(tri, 1.5, 3.55, .16), at(box(5.2, .14, .3, BL), 0, 4.87, 0));
      pon(g, cx, cz, 1.2, { ry: -PI / 2 });
    }
  }

  /* ---------- mobiliario de la calle ---------- */
  const PLAN = { 0: 'j', 1: 't', 2: 'b', 3: 'j', 4: 'z', 5: 'j', 6: 'b', 7: 'h', 8: 'j', 9: 'j', 10: 'b', 11: 'z', 12: 'k', 13: 'j', 14: 'k', 15: 't', 16: 'b', 17: 'j', 18: 'z', 19: 'h', 20: 'b', 21: '', 22: 'j', 23: 'b', 24: 'j', 25: 'z', 26: 'j', 27: 'j' };
  const COLJ = [BL, '#f6c7a4', BL, '#bfe8e2'];
  for (let i = 0; i < NA; i++) {
    const que = PLAN[i], m = medio(i, 3.3, 1);
    if (que === 'j' && libre(m.x, m.z, .9)) pp(jardinera(COLJ[i % 4]), m.x, m.z, .9, { ry: m.dir + PI / 2 });
    else if (que === 'b') { if (libre(m.x, m.z, .9)) pp(banca(), m.x, m.z, .9, { ry: m.ang }); const q = medio(i, 3.2, 1, 9); if (libre(q.x, q.z, .4)) pp(basurero(), q.x, q.z, .4); }
    else if (que === 'h') { if (libre(m.x, m.z, .4)) pp(hidrante(), m.x, m.z, .4); const q = medio(i, 3.3, 1, 3); if (libre(q.x, q.z, .9)) pp(jardinera(COLJ[i % 4]), q.x, q.z, .9, { ry: q.dir + PI / 2 }); }
    else if (que === 'k') { const q = medio(i, 4.3, 1); if (libre(q.x, q.z, 1.4)) pp(kiosco(), q.x, q.z, 1.4, { ry: q.ang }); }
    else if (que === 't') { const q = medio(i, 4.5, 1); if (libre(q.x, q.z, 2.0)) pp(P.trufi(i === 1 ? '#2fbf6b' : '#3b9cf2'), q.x, q.z, 2.2, { ry: q.dir, y: piso(q.x, q.z) - .12 }); }
    else if (que === 'z') {
      for (let k = -3; k <= 3; k++) { const l = box(.26, .04, 2.5, BL), sx = m.px + m.tx * k * .52, sz = m.pz + m.tz * k * .52; let by = m.py, bd = 1e9; for (const p of ed(i).pts) { const dd = Math.hypot(p.x - sx, p.z - sz); if (dd < bd) { bd = dd; by = p.y; } } l.rotation.y = m.dir + PI / 2; pon(l, sx, sz, 0, { y: by + .145 }); }
      for (const s of [1, -1]) { const q = medio(i, 3.0, s, s > 0 ? 3 : 9); if (s > 0 ? libre(q.x, q.z, .4) : aceraFuera[i * 12 + 9] >= 3.2) pon(semaforo(), q.x, q.z, .4, { ry: m.dir, y: (s > 0 ? piso(q.x, q.z) : m.py + SUBE - .12) - .03 }); }
    }
    // faroles por dentro, una casilla sí y otra no
    if (i % 2 === 0) { const q = lado(A[i], 5.3, 1, i % 4 ? 1.2 : -1.2); if (libre(q.x, q.z, .5) && dCam(q.x, q.z) > 5.4) pp(farol(), q.x, q.z, .5); }
  }
  // un par de bicis junto al café y visores en la orilla sur
  { const q = medio(5, 4.6, 1, 3); for (let k = 0; k < 2; k++) { const x = q.x + q.tx * k * .8, z = q.z + q.tz * k * .8; if (libre(x, z, .4)) pp(bici(k ? TEAL : CORAL), x, z, .4, { ry: q.dir + PI / 2 + .2 }); } }
  for (const i of [2, 5, 7]) { const q = medio(i, 3.6, -1, 3); if (aceraFuera[i * 12 + 3] >= 4.6) pon(visor(), q.x, q.z, .4, { ry: q.ang + PI, y: q.py + SUBE - .15 }); }
  // barandal en la orilla de afuera: postes instanciados y dos barras
  {
    const postes = [], barras = new T.Group(); let ant = null;
    for (let i = 0; i <= NL; i += 3) {
      const j = i % NL, an = aceraFuera[j]; if (!an) { ant = null; continue; }
      const p = LOOP[j], [tx, tz] = tg(j), d = Math.max(2.82, an - .3), x = p.x - tz * d, z = p.z + tx * d, y = p.y + SUBE - .12;
      postes.push({ x, y, z });
      if (ant) barras.add(barra([ant[0], ant[1] + .9, ant[2]], [x, y + .9, z], .05, GRIS), barra([ant[0], ant[1] + .5, ant[2]], [x, y + .5, z], .04, GRIS));
      ant = [x, y, z];
    }
    ctx.est.add(barras);
    mete(MV.ciudad, junta([[new T.CylinderGeometry(.09, .11, 1.0, 5, 1, true).translate(0, .5, 0), OSC], [new T.OctahedronGeometry(.16).translate(0, 1.06, 0), AMA]]), postes);
  }

  /* ---------- el barrio de ladrillo ---------- */
  const LAD = '#d9703f', CAL = '#b9c6cf';
  const geoCasa = (pisos, fach, tanque, fierros) => {
    const h = 1.25 * pisos + .25, F = 5.2, vent = '#2f4a66', ps = [[bx(2.3, h, 2.3, 0, h / 2, 0), LAD], [bx(2.42, F, 2.42, 0, -F / 2, 0), '#b39a80'], [bx(2.56, .12, 2.56, 0, h + .08, 0, 0, .05), CAL], [plano(.52, .95, -.55, .48, 1.19), fach ? '#fffaf0' : '#3b6f8f']];
    if (fach) ps.push([plano(2.14, h - .1, 0, h / 2 + .02, 1.17), fach]);
    for (let k = 0; k < pisos; k++) { ps.push([plano(.56, .5, .5, .8 + k * 1.25, 1.19), vent], [plano(.56, .5, 1.17, .8 + k * 1.25, .2, PI / 2), vent], [plano(.56, .5, -1.17, .8 + k * 1.25, -.2, -PI / 2), vent]); if (k) ps.push([plano(.56, .5, -.5, .8 + k * 1.25, 1.19), vent]); }
    if (tanque) ps.push([new T.CylinderGeometry(.3, .3, .55, 6).translate(.6, h + .42, -.5), tanque]);
    if (fierros) for (const sx of [1, -1]) ps.push([bx(.1, .6, .1, sx * 1.0, h + .4, 1.0), '#8a93a3']);
    return junta(ps);
  };
  const CANCHA = (() => { let mej = null; for (let x = -70; x <= -52; x += 2) for (let z = -52; z <= -30; z += 2) { let a = 1e9, b = -1e9; for (const dx of [-4.5, 0, 4.5]) for (const dz of [-2.8, 0, 2.8]) { const h = alto(x + dx, z + dz); a = Math.min(a, h); b = Math.max(b, h); } if (ter.bio(x, z) === 6 && (!mej || b - a < mej.d)) mej = { x, z, d: b - a, y: b }; } return mej; })();
  const ESC = [-33.5, -44.5, -56];   // escalinatas (a lo largo de x)
  {
    const tipos = [[], [], []], tintes = ['#ffffff', '#ffe9dc', '#f3d9cc', '#fff3e0', '#ecd0c0'];
    for (let x = -86; x <= -37.5; x += 2.5) for (let z = -66; z <= -25; z += 2.5) {
      const px = x + rr(-.4, .4), pz = z + rr(-.4, .4), h = alto(px, pz), b = ter.bio(px, pz);
      if (!(b === 6 || b === 1) || h < 3.2 || h > 31 || ter.pend(px, pz) > .34 || KIT.noise(px * .09, 3, pz * .09) < -.5) continue;
      if (ESC.some(e => Math.abs(pz - e) < 1.7) || Math.hypot(px - CANCHA.x, (pz - CANCHA.z) * 1.5) < 7.4 || !libre(px, pz, .3)) continue;
      const gx = alto(px + 1, pz) - alto(px - 1, pz), gz = alto(px, pz + 1) - alto(px, pz - 1), ry = (Math.hypot(gx, gz) > .12 ? Math.atan2(-gx, -gz) : PI / 2) + rr(-.2, .2);
      const hs = [alto(px + 1.2, pz + 1.2), alto(px - 1.2, pz + 1.2), alto(px + 1.2, pz - 1.2), alto(px - 1.2, pz - 1.2)], y = Math.max(h - .15, Math.max(...hs) - 1.15); if (y - Math.min(...hs) > 3.4) continue;
      tipos[Math.floor(rnd() * 3)].push({ x: px, y, z: pz, ry, sx: rr(.92, 1.18), sy: rr(.9, 1.25), c: pick(tintes) }); ocupa(px, pz, 1.5);
    }
    [geoCasa(1, null, '#3b6fd6', false), geoCasa(2, '#3cc0b0', '#2b2530', true), geoCasa(3, '#f7b2c4', null, true)].forEach((g, i) => mete(MV.monteS, g, tipos[i]));
    // escalinatas con barandal amarillo
    const pel = [], gPel = junta([[bx(1.9, .3, .85, 0, .05, 0), '#efe2c8'], [bx(.1, .8, .1, .95, .5, 0), AMA]]);
    for (const z of ESC) for (let x = -47; x >= -80; x -= .8) { const h = alto(x, z), b = ter.bio(x, z); if ((b === 6 || b === 1) && h > 3 && h < 31 && ter.pend(x, z) < .5) pel.push({ x, y: h, z, ry: PI / 2 }); }
    mete(MV.monte, gPel, pel);
    // la cancha del barrio
    const c = new T.Group(), W = 9, D = 5.6;
    c.add(at(box(W + .8, 3, D + .8, '#c9b9a0'), 0, -1.5, 0), at(box(W, .08, D, '#3b9cf2'), 0, .04, 0), at(box(W - .5, .02, D - .5, '#4fb0ff'), 0, .09, 0), at(box(.1, .03, D - .5, BL), 0, .1, 0));
    for (const s of [1, -1]) c.add(at(box(1.6, .03, 2.8, '#ff8a3c'), s * (W / 2 - 1.05), .1, 0), at(box(.1, 1.3, .1, BL), s * (W / 2 - .2), .7, 1.0), at(box(.1, 1.3, .1, BL), s * (W / 2 - .2), .7, -1.0), at(box(.1, .1, 2.1, BL), s * (W / 2 - .2), 1.35, 0), at(box(.14, 2.6, .14, OSC), s * (W / 2 - .2), 1.4, -D / 2 - .1), at(box(.9, .6, .08, BL), s * (W / 2 - .45), 2.5, -D / 2 - .1));
    for (let i = 0; i < 3; i++) c.add(at(box(W - 1, .4, .7, [CORAL, AMA, TEAL][i]), 0, .2 + i * .4, D / 2 + .7 + i * .7));
    c.add(at(bola(.22, BL), .8, .3, .5));
    pon(c, CANCHA.x, CANCHA.z, 6, { y: CANCHA.y + .1 });
    // ropa tendida: del techo de una casa alta a un poste
    const altas = tipos[1].concat(tipos[2]), ropa = new T.Group();
    for (let k = 0; k < 9 && altas.length > 4; k++) {
      const a = altas[Math.floor(rnd() * altas.length)], ang = rr(0, TAU), bxp = a.x + Math.cos(ang) * 3.4, bz = a.z + Math.sin(ang) * 3.4, yg = alto(bxp, bz), ya = a.y + 2.9, yb = Math.max(yg + 2.0, ya - 1.2);
      ropa.add(barra([a.x, ya, a.z], [bxp, yb, bz], .03, BL), barra([bxp, yg - .3, bz], [bxp, yb + .15, bz], .06, OSC));
      for (let j = 1; j < 5; j++) { const u = j / 5, r = box(.5, .56, .05, pick(['#f06595', AMA, '#3b9cf2', BL, '#94d82d', CORAL])); r.rotation.y = -ang; ropa.add(at(r, a.x + (bxp - a.x) * u, ya + (yb - ya) * u - .32, a.z + (bz - a.z) * u)); }
    }
    ctx.est.add(ropa);
  }

  /* ---------- el Illimani ---------- */
  const PICO = ter.PICOS[0];
  {
    // pinos al pie de la montaña y en las quebradas
    const cn = (r, h, y) => new T.ConeGeometry(r, h, 7, 1, true).translate(0, y, 0);
    const gPino = junta([[new T.CylinderGeometry(.2, .28, 1.3, 5, 1, true).translate(0, .65, 0), C.trunk], [cn(1.5, 2.2, 2.0), '#3f9d6a'], [cn(1.2, 2.0, 3.2), '#52ad78'], [cn(.85, 1.8, 4.4), '#69bd89']]);
    riega({ n: 135, caja: () => rnd() < .72 ? [rr(-98, -44), rr(-100, -22)] : [rr(-48, -3), rr(-58, -24)], geo: gPino, colores: ['#ffffff', '#e4ffe9', '#f3ffe6', '#d8f2e0'], bio: [6, 1], y0: 1.6, y1: 33, pend: .36, escala: [.8, 1.5], sombra: 1, libre: 1.6, ocupa: .9, camino: .3, si: (x, z, y) => ter.bio(x, z) === 6 ? y > 11 : y < 11 && x > -50 });
    // paja brava
    const gPaja = junta([0, 1, 2].map(i => { const c = new T.ConeGeometry(.17, .9, 3, 1, true); c.rotateZ((i - 1) * .34); c.translate((i - 1) * .18, .42, (i % 2) * .14); return [c, '#ffffff']; }));
    tapiz({ n: 420, caja: [-98, -30, -100, -22], geo: gPaja, mat: mVC, colores: ['#e3c66a', '#d1b158', '#efd98a', '#c9c06a'], bio: [6], y0: 11, y1: 38, pend: .4, escala: [.8, 1.6], libre: 1.2 });
    // rocas, hielo y montones de nieve
    const gRoca = new T.IcosahedronGeometry(1, 0); gRoca.scale(1, .7, .9);
    riega({ n: 46, caja: [-98, -32, -100, -22], geo: junta([[gRoca, '#ffffff']]), colores: ['#a59fbf', '#8f89a8', '#b9b3cf', '#c9c2b4'], bio: [6], y0: 11, y1: 44, pend: .6, escala: [.6, 1.7], dy: -.1, sombra: 1, libre: 1.4, camino: 2 });
    const gHielo = new T.IcosahedronGeometry(.7, 0); gHielo.scale(1, .8, .9);
    riega({ n: 110, caja: [-98, -30, -102, -58], geo: junta([[gHielo, '#ffffff']]), colores: ['#ffffff', '#dff3ff', '#bfe6fb', '#eaf8ff'], bio: [6], y0: 38, pend: .8, escala: [.7, 2.3], camino: 2 });
    const gNieve = new T.SphereGeometry(1, 8, 5, 0, TAU, 0, PI / 2); gNieve.scale(2.1, .62, 1.7);
    riega({ n: 64, caja: [-94, -32, -101, -58], geo: junta([[gNieve, '#ffffff']]), colores: ['#ffffff', '#f4fbff', '#e9f6ff'], bio: [6], y0: 33, pend: .7, escala: [.8, 2.1], dy: -.2, camino: 2 });
    // refugio de montaña con su bandera
    let ref = null; for (let x = -70; x <= -46; x += 2) for (let z = -72; z <= -56; z += 2) { const h = alto(x, z), p = ter.pend(x, z); if (ter.bio(x, z) === 6 && h > 28 && h < 42 && libre(x, z, 3) && (!ref || p < ref.p)) ref = { x, z, p, h }; }
    if (ref) {
      const g = new T.Group(), te = M(new T.ConeGeometry(3.3, 1.8, 4), '#d2452f'), mu = '#c9c2d6'; te.rotation.y = PI / 4;
      g.add(at(box(5.6, 2.4, 5.0, '#9d96bd'), 0, -1.1, 0), at(box(3.8, 2.7, 3.2, mu), 0, 1.35, 0), at(te, 0, 3.6, 0), at(box(.95, 1.7, .12, C.trunk), 0, .85, 1.62), at(box(.8, .8, .1, VID3), 1.15, 1.6, 1.62), at(box(.8, .8, .1, VID3), -1.15, 1.6, 1.62), at(box(.7, 1.3, .7, '#8780aa'), 1.0, 3.6, -.6), at(bandera(CORAL, 4.6), -2.4, 0, 1.9));
      for (let i = 0; i < 5; i++) { const t = tubo(.2, .2, 1.2, C.trunk, 0, 6); t.rotation.x = PI / 2; g.add(at(t, 2.3 + (i > 2 ? .2 : 0), .25 + (i > 2 ? .36 : 0), 1.3 + (i % 3) * .42 - (i > 2 ? 1.05 : 0))); }
      pon(g, ref.x, ref.z, 3.4, { y: ref.h + .15, ry: 1.9 });
    }
    // llamas
    const llama = (lana, cara) => {
      const g = new T.Group(), ng = '#2b2530';
      const cab = new T.Group(); cab.position.set(0, 1.5, .55);   // cuello y cabeza giran sobre este punto
      g.add(at(rb(.92, .86, 1.5, lana, .42), 0, 1.12, 0), at(bola(.16, lana), 0, 1.3, -.8), cab);
      cab.add(at(tubo(.24, .3, 1.05, lana), 0, .45, .07), at(rb(.46, .44, .64, lana, .42), 0, 1.06, .23), at(box(.3, .24, .3, cara), 0, .98, .59));
      for (const s of [1, -1]) { cab.add(at(box(.07, .1, .06, ng), s * .16, 1.16, .55), at(cono(.09, .3, lana, 0, 5), s * .15, 1.42, .07), at(box(.1, .14, .1, CORAL), s * .22, 1.28, .05)); for (const z of [.5, -.5]) g.add(at(tubo(.15, .13, .75, lana, 0, 6), s * .28, .38, z), at(box(.3, .14, .3, '#5b3a1e'), s * .28, .07, z)); }
      g.add(at(box(.96, .14, .9, '#e64980'), 0, 1.58, 0), at(box(.98, .15, .2, AMA), 0, 1.58, .22), at(box(.98, .15, .2, TEAL), 0, 1.58, -.22));
      g.userData.cab = cab; return g;
    };
    const LAN = [['#fffaf0', '#f1dcb8'], ['#b07a4a', '#e7c9a0'], ['#f1dcb8', '#fffaf0'], ['#6b4a33', '#c9a877']];
    siembra(9, [-94, -46, -72, -24], 1.5, () => { const l = llama(...pick(LAN)); l.rotation.y = rr(0, 6); l.scale.setScalar(rr(.9, 1.15)); return l; }, { bio: [6], y0: 13, y1: 34, pend: .22 });
    // dos llamas que miran al que pasa, junto a la feria
    for (const [x, z] of [[-37.4, -32.8], [-36.4, -44.3]]) if (libre(x, z, 1.0) && ter.bio(x, z) === 3) {
      const l = llama(...pick(LAN)), cab = l.userData.cab, y = alto(x, z), a0 = Math.atan2(-31 - x, -37 - z), k = x * 3; l.remove(cab); cab.position.set(0, 0, 0); pon(l, x, z, 1.2, { ry: a0 });
      const c = funde(cab, false); vivo.add(at(c, x + Math.sin(a0) * .55, y + 1.5, z + Math.cos(a0) * .55)); vivos.push(t => { c.rotation.set(.1 * Math.sin(t * 1.1 + k), a0 + .6 * Math.sin(t * .5 + k), 0); });
    }
    // cóndores planeando alrededor de los picos
    const condor = () => {
      const neg = '#2b2530', g = new T.Group(), pico = cono(.12, .4, AMA, 0, 5); pico.rotation.x = PI / 2;
      g.add(elip(.55, .45, 1.5, neg, 0, gB8), at(elip(.42, .22, .36, '#ffffff', 0, gB6), 0, .12, 1.15), at(bola(.28, '#e8b8a0'), 0, .16, 1.62), at(pico, 0, .1, 1.98), at(box(.9, .12, .8, neg), 0, 0, -1.6));
      for (const s of [1, -1]) { const a = box(3.6, .2, 1.4, neg), b = box(2.2, .14, .55, '#ffffff'); a.rotation.z = b.rotation.z = s * .16; g.add(at(a, s * 2.1, .4, 0), at(b, s * 2.0, .5, .3)); for (let i = 0; i < 4; i++) { const p = box(1.0, .12, .26, neg); p.rotation.z = s * .3; g.add(at(p, s * 4.2, .82, -.55 + i * .36)); } }
      return funde(g, false);
    };
    [[-62, -82, 27, 71, .22, 0, 1.7], [-50, -70, 17, 60, -.3, 2, 1.2]].forEach(([cx, cz, R, y, vel, f, s]) => {
      const c = condor(); c.scale.setScalar(s); vivo.add(c);
      vivos.push(t => { const a = t * vel + f; c.position.set(cx + Math.cos(a) * R, y + 2.5 * Math.sin(t * .4 + f), cz + Math.sin(a) * R); c.rotation.set(.06 * Math.sin(t * .7 + f), -a + (vel > 0 ? 0 : PI), (vel > 0 ? -1 : 1) * (.28 + .08 * Math.sin(t * .9 + f)), 'YXZ'); });
    });
    // corona de nubes lentas alrededor de la cumbre
    const an = new T.Group(), nube = s => { const c = '#ffffff', o = { noShadow: 1 }, p = G(elip(2.1 * s, 1.05 * s, 1.3 * s, c, o, gB8), at(elip(1.45 * s, .9 * s, 1.1 * s, c, o, gB8), 1.8 * s, -.15 * s, .15 * s), at(elip(1.3 * s, .8 * s, 1.0 * s, c, o, gB8), -1.75 * s, -.2 * s, -.1 * s), at(elip(1.2 * s, .85 * s, .95 * s, c, o, gB8), .4 * s, .55 * s, 0)); p.traverse(m => { m.receiveShadow = false; }); return p; };
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + rr(-.2, .2), n = nube(rr(1.6, 2.7)), R = rr(23, 30); n.rotation.y = -a + PI / 2; an.add(at(n, Math.cos(a) * R, rr(-3, 3), Math.sin(a) * R)); }
    const anillo = funde(an, false); vivo.add(at(anillo, PICO[0], 50, PICO[1])); vivos.push(t => { anillo.rotation.y = t * .025; });
  }

  /* ---------- lo que se mueve siempre ---------- */
  let balOn = null;
  anim((t, dt) => {
    txCinta.offset.x = (t * .035) % 1; txGraf.offset.x = (t * 1.4) % 2 < 1 ? 0 : .5;
    const on = Math.sin(t * 3.4) > .2; if (LUZ.im && on !== balOn) { balOn = on; LUZ.bal.forEach(i => LUZ.pinta(i, on ? 2.8 : .4)); LUZ.im.instanceColor.needsUpdate = true; }
    for (const f of vivos) f(t, dt);
  });

  /* ---------- efectos de las casillas ---------- */
  const activos = [];
  anim((t, dt) => { for (let i = activos.length - 1; i >= 0; i--) { const e = activos[i]; e.k += dt; if (e.k >= e.dur) { activos.splice(i, 1); e.fin(); } else e.paso(e.k, dt); } });
  const lanza = (nombre, dur, paso, fin) => { const j = activos.findIndex(e => e.nombre === nombre); if (j >= 0) { activos[j].fin(); activos.splice(j, 1); } activos.push({ nombre, k: 0, dur, paso, fin }); paso(0, 0); return dur; };

  // teleférico: la estación parpadea y suelta aros de luz
  const luzEst = f => { if (!LUZ.im) return; LUZ.est.forEach(i => LUZ.pinta(i, f)); LUZ.im.instanceColor.needsUpdate = true; };
  ctx.efecto('teleferico', n => {
    TELE.aros.forEach(a => { a.visible = true; });
    return lanza('teleferico', 2.4, q => {
      TELE.aros.forEach((a, i) => { const u = (q * .9 + i / 3) % 1; a.position.set(n.x, n.y + .4 + u * 4.2, n.z); a.scale.setScalar(2.1 - u * .9); a.material.opacity = .9 * Math.sin(u * PI) * cl((2.4 - q) / .4, 0, 1); });
      luzEst(1.9 + 3.5 * Math.abs(Math.sin(q * 9)));
    }, () => { TELE.aros.forEach(a => { a.visible = false; a.material.opacity = 0; }); luzEst(1.9); });
  });

  // quincena: el cajero suelta monedas y billetes hacia la casilla
  {
    const NM = 18, NB = 10, mon = new T.InstancedMesh(new T.CylinderGeometry(.2, .2, .06, 10), K.mat(ORO, BRI), NM), bil = new T.InstancedMesh(new T.BoxGeometry(.5, .02, .26), K.mat('#39c06f', {}), NB), o = new T.Object3D();
    for (const m of [mon, bil]) { m.visible = false; m.frustumCulled = false; m.castShadow = true; m.userData.siempre = true; vivo.add(m); }
    ctx.efecto('quincena', n => {
      const dx = n.x - qQuin.x, dz = n.z - qQuin.z, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, suelo = n.y + .36, DUR = 3.0; mon.visible = bil.visible = true;
      const pinta = (im, N, q, base) => {
        for (let i = 0; i < N; i++) {
          const a = azar(i + base), b = azar(i * 3 + base + 7), c = azar(i * 5 + base + 13), t = q - i * (1.5 / N) - .1, vx = fx * (1.5 + a * 1.9) + fz * (b - .5) * 2.6, vz = fz * (1.5 + a * 1.9) - fx * (b - .5) * 2.6, vy = 5.2 + c * 2.4, g = 13;
          if (t <= 0) { o.scale.setScalar(.001); o.position.set(qQuin.x, yQuin + 1.2, qQuin.z); }
          else {
            const tc = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, yQuin + 1.4 - suelo))) / g, tt = Math.min(t, tc), y = yQuin + 1.4 + vy * tt - .5 * g * tt * tt, fin = cl((DUR - .1 - q) / .35, 0, 1);
            o.position.set(qQuin.x + fx * .5 + vx * tt, t < tc ? y : suelo + .05 + Math.abs(Math.sin((t - tc) * 9)) * .16 * Math.max(0, 1 - (t - tc) * 2), qQuin.z + fz * .5 + vz * tt);
            o.rotation.set(t < tc ? t * (5 + a * 6) : 0, a * 6 + (t < tc ? t * 4 : 0), t < tc ? t * (3 + b * 5) : 0); o.scale.setScalar(Math.min(1, t * 6) * fin + .001);
          }
          o.updateMatrix(); im.setMatrixAt(i, o.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
      };
      return lanza('quincena', DUR, q => { pinta(mon, NM, q, 0); pinta(bil, NB, q, 50); }, () => { mon.visible = bil.visible = false; });
    });
  }

  // videollamada: una laptop gigante aparece delante de la casilla con una llamada entrante
  {
    const tx = (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 320; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, '#1d3b5c'); g.addColorStop(1, '#0f1d30'); x.fillStyle = g; x.fillRect(0, 0, 512, 320);
      x.fillStyle = '#2f5d8a'; x.beginPath(); x.arc(256, 118, 74, 0, TAU); x.fill(); x.fillStyle = '#dbe9f7'; x.beginPath(); x.arc(256, 98, 28, 0, TAU); x.fill(); x.beginPath(); x.ellipse(256, 168, 48, 36, 0, PI, 0); x.fill();
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.font = '600 30px ' + FUENTE; x.fillText('Videollamada sorpresa', 256, 222); x.fillStyle = '#9fc3e6'; x.font = '500 20px ' + FUENTE; x.fillText('llamada entrante…', 256, 250);
      for (const [px, cc] of [[196, '#39c06f'], [316, '#f0564f']]) { x.fillStyle = cc; x.beginPath(); x.arc(px, 288, 24, 0, TAU); x.fill(); x.fillStyle = '#ffffff'; x.fillRect(px - 12, 281, 17, 14); x.beginPath(); x.moveTo(px + 6, 288); x.lineTo(px + 14, 281); x.lineTo(px + 14, 295); x.closePath(); x.fill(); }
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
    })();
    const lap = new T.Group(), est = new T.Group(), plata = '#dfe5ee', tapa = new T.Group(), bis = new T.Group();
    tapa.add(at(rb(2.7, 1.85, .14, plata, .3), 0, .925, 0), at(box(2.46, 1.6, .04, '#10151f'), 0, .95, .075)); tapa.rotation.x = -.2; tapa.position.set(0, .12, -.12);
    est.add(at(rb(2.7, .16, 1.8, plata, .4), 0, .08, .75), at(box(2.3, .03, 1.1, '#aeb7c6'), 0, .175, .62), at(box(.8, .03, .45, '#c5ccd8'), 0, .175, 1.38), tapa); lap.add(funde(est));
    bis.position.copy(tapa.position); bis.rotation.x = -.2; bis.add(at(new T.Mesh(new T.PlaneGeometry(2.4, 1.5), matLuz(tx, .95)), 0, .95, .1)); lap.add(bis);
    const ondas = [0, 1].map(() => { const m = new T.Mesh(new T.TorusGeometry(.5, .05, 6, 24), new T.MeshStandardMaterial({ color: '#7dffb8', emissive: '#39e58c', emissiveIntensity: 1.6, transparent: true, opacity: 0, depthWrite: false })); bis.add(at(m, 0, 1.12, .2)); return m; });
    lap.visible = false; lap.userData.siempre = true; vivo.add(lap);
    ctx.efecto('videollamada', n => {
      const fx = Math.sin(n.dir), fz = Math.cos(n.dir), x = n.x + fx * 3.3, z = n.z + fz * 3.3, y = n.y + 1.0; lap.visible = true; lap.rotation.y = n.dir + PI;
      return lanza('videollamada', 3.2, q => {
        const s = 1.5 * (q < .4 ? rebote(q / .4) : q > 2.85 ? Math.max(.001, 1 - fuera3((q - 2.85) / .35)) : 1), suena = q > .4 && q < 2.8 && ((q - .4) % .9) < .5;
        lap.scale.setScalar(Math.max(.001, s)); lap.position.set(x, y + .15 * Math.sin(q * 3), z); lap.rotation.z = suena ? .05 * Math.sin(q * 46) : 0;
        ondas.forEach((m, i) => { const u = ((q * 1.3 + i * .5) % 1); m.scale.setScalar(.5 + u * 1.5); m.material.opacity = q > .4 && q < 2.8 ? .9 * (1 - u) : 0; });
      }, () => { lap.visible = false; });
    });
  }

  // derrumbe: ruedan piedras del peñasco hasta el camino y luego se deshacen
  {
    const NR = 6, rocas = [], polvos = [], mp = new T.MeshStandardMaterial({ color: '#efe3cf', roughness: .9, transparent: true, opacity: .55, depthWrite: false });
    for (let i = 0; i < NR; i++) { const r = .42 + azar(i) * .34, m = elip(r * 1.15, r * .85, r, i % 2 ? '#b9a48a' : '#9d8a74', 0, gB8); m.userData.s = [r * 1.15, r * .85, r]; m.userData.siempre = true; m.visible = false; vivo.add(m); rocas.push(m); const p = new T.Mesh(gB8, mp); p.userData.siempre = true; p.visible = false; vivo.add(p); polvos.push(p); }
    ctx.efecto('derrumbe', n => {
      const y0 = alto(qDer.x, qDer.z) + 3.2, suelo = n.y + .3, DUR = 3.3, dst = rocas.map((m, i) => { const a = n.dir + (i % 2 ? 1 : -1) * (.5 + azar(i + 9) * .9) + (i > 2 ? PI : 0), d = 1.55 + azar(i + 4) * .9; return [n.x + Math.sin(a) * d, n.z + Math.cos(a) * d]; });
      return lanza('derrumbe', DUR, q => {
        rocas.forEach((m, i) => {
          const t = q - i * .16, vu = .85, S = m.userData.s, fin = cl((DUR - .05 - q) / .4, 0, 1), p = polvos[i]; m.visible = t > 0; p.visible = false; if (t <= 0) return;
          const u = Math.min(1, t / vu), x = qDer.x + (dst[i][0] - qDer.x) * u, z = qDer.z + (dst[i][1] - qDer.z) * u, bote = u < 1 ? Math.abs(Math.sin(u * PI * 2.5)) * (1 - u) * 1.6 : Math.abs(Math.sin((t - vu) * 10)) * .25 * Math.max(0, 1 - (t - vu) * 2.2);
          m.position.set(x, y0 + (suelo + S[1] * fin - y0) * fuera3(u * .9 + .1) + bote, z); m.rotation.set(u * 9 + i, i, u * 7); const s = Math.max(.001, fin); m.scale.set(S[0] * s, S[1] * s, S[2] * s);
          const tp = t - vu; if (tp > 0 && tp < .9) { p.visible = true; p.position.set(dst[i][0], suelo + .3 + tp * .8, dst[i][1]); p.scale.setScalar((.35 + tp * 1.3) * (1 - tp / .9 * .4)); }
        });
      }, () => { rocas.forEach(m => { m.visible = false; }); polvos.forEach(p => { p.visible = false; }); });
    });
  }

  /* ---------- cierre: todo lo chico de la zona se junta aquí en muy pocas mallas ---------- */
  {
    ctx.est.updateMatrixWorld(true);
    // las luces
    const L = []; ctx.est.traverse(o => { if (o.userData.foco) L.push(o); });
    if (L.length) {
      const im = new T.InstancedMesh(gB8, new T.MeshBasicMaterial({ color: '#ffffff' }), L.length), ob = new T.Object3D(), kc = new T.Color(), sc = new T.Vector3();
      LUZ.pinta = (i, f) => im.setColorAt(i, kc.set(L[i].userData.foco.c).multiplyScalar(f));
      L.forEach((o, i) => { const d = o.userData.foco; o.getWorldPosition(ob.position); o.getWorldScale(sc); ob.scale.setScalar(d.r * sc.x); ob.updateMatrix(); im.setMatrixAt(i, ob.matrix); LUZ.pinta(i, d.f); if (d.tipo === 1) LUZ.bal.push(i); if (d.tipo === 2) LUZ.est.push(i); });
      im.castShadow = im.receiveShadow = false; im.computeBoundingSphere(); ctx.raiz.add(im); LUZ.im = im;
    }
    // pantallas y rótulos (una malla por textura) y las piezas lisas chicas y medianas (una por tipo de plástico).
    // Lo grande se queda en ctx.est: la isla lo funde y la cámara lo esquiva
    const sets = new Map(), TEX = [mCinta, mGraf, mRot];
    ctx.est.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh) return; const mt = m.material, g = m.geometry; let k;
      if (TEX.includes(mt)) k = mt.uuid;
      else {
        if (Array.isArray(mt) || mt.map || mt.transparent || mt.isShaderMaterial || mt.side !== T.FrontSide || mt.vertexColors || (mt.emissiveIntensity > 0 && mt.emissive && mt.emissive.getHex() > 0)) return;
        if (!g.boundingSphere) g.computeBoundingSphere(); const R = g.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis(); if (R >= 2) return;
        k = 'r' + mt.roughness + 'c' + (mt.clearcoat || 0) + (m.castShadow && R >= .7 ? 'S' : '-');
      }
      let s = sets.get(k); if (!s) sets.set(k, s = { mat: mt, tex: TEX.includes(mt), cast: k.endsWith('S'), ms: [] }); s.ms.push(m);
    });
    const v = new T.Vector3(), nm = new T.Matrix3();
    sets.forEach(s => {
      const pos = [], nor = [], col = [], uv = [], idx = []; let b = 0;
      for (const m of s.ms) {
        const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = m.material.color; nm.getNormalMatrix(m.matrixWorld);
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); if (s.tex) uv.push(u.getX(i), u.getY(i)); else col.push(c.r, c.g, c.b); }
        if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(b + i);
        b += p.count;
      }
      s.ms.forEach(m => m.removeFromParent());
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (s.tex) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); else g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx);
      let mat = s.mat; if (!s.tex) { mat = s.mat.clone(); mat.color.set('#ffffff'); mat.vertexColors = true; }
      const m = new T.Mesh(g, mat); m.castShadow = s.cast; m.receiveShadow = !s.tex; if (!s.cast && !s.tex) { g.computeBoundingSphere(); m.userData.lim = 200; } ctx.raiz.add(m);
    });
    // y lo de color por vértice
    cierra(MV.ciudad, false); cierra(MV.monte, false); cierra(MV.monteS, true);
  }

  /* ---------- lugares para la cámara ---------- */
  ctx.lugar('altura', { x: 0, z: -34, d: 92, az: .15, el: .62 });
  ctx.lugar('oficinas', { x: 5, z: -33, d: 36, az: .1, el: .36 });
  ctx.lugar('teleferico', { x: 0, z: -35, d: 58, az: -.55, el: .5 });
  ctx.lugar('illimani', { x: -62, z: -62, d: 112, az: .62, el: .3 });
});
