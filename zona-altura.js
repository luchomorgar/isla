'use strict';
/* La Altura: el centro de oficinas dentro del lazo (torres de vidrio, la plaza del toro y el oso, la bolsa),
   el teleférico que cruza la ciudad, el barrio de ladrillo que trepa la ladera y el Illimani nevado.
   Trampas y premios de esta zona: quincena, videollamada, derrumbe y el aviso del teleférico. */
MUNDO.zona('altura', ctx => {
  const { T, K, P, C, M, at, pon, siembra, tapiz, alto, lado, libre, ocupa, anim, rnd, rr, pick, PI, ter, tab, vivo, mix } = ctx;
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
  // colores de las marcas que pidió el dueño: Level Up (negro, blanco, azul eléctrico y lima) y el BCP (azul intenso y naranja)
  const NEG = '#16161d', IND = '#4f46e5', LIMA = '#d6f25a', AZB = '#0b3fa8', NAR = '#ff7a00';
  // luces (faroles, balizas): son marcas; al final se dibujan todas juntas en una sola malla instanciada
  const foco = (r, c, f = 2.2, tipo = 0) => { const o = new T.Object3D(); o.userData.foco = { r, c, f, tipo }; return o; }, LUZ = { im: null, bal: [], est: [], pinta: null };
  // A: el lazo de la ciudad como era (aceras, faroles, semáforos); AR: las casillas de verdad de la carrera en La Altura
  const LZ = tab.lazoA, AR = tab.A, A = LZ ? LZ.nodos : AR, NA = A.length, ed = i => LZ ? LZ.aristas[i] : tab.E[A[i].id + '>' + A[(i + 1) % NA].id];
  // los desvíos nuevos: la mina (al oeste) y el aeropuerto de El Alto (al este, lo decora otro archivo)
  const MI = tab.MI || [], EA = tab.EA || [], MIP = [], BOCA = (tab.LLANOS || []).find(l => l.n === 'bocamina') || { x: -60.5, z: -54.5, r: 4.5, y: 25.2 };
  { const ids = new Set(MI.map(n => n.id)); for (const e of Object.values(tab.E)) if (ids.has(e.a) || ids.has(e.b)) for (const p of e.pts) MIP.push(p); }
  const suave = x => x * x * (3 - 2 * x);
  // ¿queda (x, z) a menos de d del desvío de la mina, o sobre la explanada de la bocamina?
  const MPOL = MI.length ? [{ x: -23, z: -46 }, ...MI, { x: -31, z: -32 }] : [];
  const dentroMina = (x, z) => { let d = false; for (let i = 0, j = MPOL.length - 1; i < MPOL.length; j = i++) { const a = MPOL[i], b = MPOL[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) d = !d; } return d; };
  const cercaMina = (x, z, d) => dDe(MIP, x, z) < d || Math.hypot(x - BOCA.x, z - BOCA.z) < BOCA.r + 4.5;
  // azar propio para lo nuevo (así no se mueve de sitio lo que ya estaba)
  let sem = 4711; const al = () => (sem = sem * 16807 % 2147483647) / 2147483647, toma = a => a[Math.floor(al() * a.length)];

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
    for (let i = 0, n = 0; i < o.n * 30 && n < o.n; i++) {
      const [x, z] = typeof o.caja === 'function' ? o.caja() : [rr(o.caja[0], o.caja[1]), rr(o.caja[2], o.caja[3])], y = alto(x, z);
      if (y < (o.y0 ?? .9) || y > (o.y1 ?? 999) || ter.pend(x, z) > (o.pend ?? .1) || !o.bio.includes(ter.bio(x, z)) || (o.si && !o.si(x, z, y)) || ter.camino(x, z) > (o.camino ?? .6) || (o.libre && !libre(x, z, o.libre))) continue;
      const s = rr(es[0], es[1]), it = { x, y: y + (o.dy || 0), z, ry: rnd() * 6.28, sx: s, sy: s * rr(.85, 1.2), sz: s, c: pick(o.colores) }; n++; if (!(o.quita && o.quita(x, z))) L.push(it); if (o.ocupa) ocupa(x, z, o.ocupa);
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
  // cinta de cotizaciones que corre sin parar: materias primas y, cada tanto, un guiño
  const ANC = 4096, ASPC = ANC / 64;
  const txCinta = (() => {
    const c = document.createElement('canvas'); c.width = ANC; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#10151f'; x.fillRect(0, 0, ANC, 64); x.textBaseline = 'middle';
    const L = [['ORO', 1, '1,8'], ['PLATA', 1, '2,4'], ['COBRE', 0, '0,7'], ['TACOS', 1, '9,9'], ['LITIO', 1, '3,1'], ['ESTAÑO', 0, '1,2'], ['CAFÉ', 1, '0,9'], ['TIRAMISÚ', 1, '7,0'], ['CACAO', 0, '2,6'], ['PETRÓLEO', 0, '1,5'], ['COQUITA', 1, '4,2'], ['GAS', 1, '0,4'], ['DÓLAR', 0, '0,3'], ['CHARQUE', 1, '5,5']];
    const num = e => (e[1] ? '+' : '−') + e[2] + '%'; let tam = 42, anchos, tot;
    do { tam -= 2; x.font = '600 ' + tam + 'px ' + FUENTE; anchos = L.map(e => x.measureText(e[0]).width + 40 + x.measureText(num(e)).width); tot = anchos.reduce((a, b) => a + b, 0); } while (tot + L.length * 34 > ANC && tam > 24);
    const hueco = (ANC - tot) / L.length; let px = hueco / 2;
    L.forEach(e => {
      const cc = e[1] ? '#39e58c' : '#ff5c5c'; x.fillStyle = '#e9f1ff'; x.fillText(e[0], px, 34); px += x.measureText(e[0]).width + 10;
      x.fillStyle = cc; x.beginPath(); if (e[1]) { x.moveTo(px, 44); x.lineTo(px + 11, 20); x.lineTo(px + 22, 44); } else { x.moveTo(px, 22); x.lineTo(px + 11, 46); x.lineTo(px + 22, 22); } x.closePath(); x.fill(); px += 30;
      x.fillText(num(e), px, 34); px += x.measureText(num(e)).width + hueco;
    });
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })(), mCinta = matLuz(txCinta, .9);
  const cinta = (w, h, u0 = 0) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u0 + u.getX(i) * (w / h) / ASPC); return new T.Mesh(g, mCinta); };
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
  // los rótulos comparten una sola textura: [ancho, alto, fondo, letra, { f: dibujo propio, filas: 2 = el doble de alto }]
  const hojaCV = (x, px, py, pw, ph) => {
    x.fillStyle = '#ffffff'; x.fillRect(px, py, pw, ph); x.fillStyle = IND; x.fillRect(px, py, pw, ph * .1);
    x.fillStyle = '#e3ad80'; x.beginPath(); x.arc(px + pw * .28, py + ph * .29, pw * .13, 0, TAU); x.fill(); x.fillStyle = '#19b8a6'; x.beginPath(); x.ellipse(px + pw * .28, py + ph * .47, pw * .19, ph * .08, 0, PI, 0); x.fill();
    x.fillStyle = '#3d4658'; x.fillRect(px + pw * .54, py + ph * .21, pw * .36, ph * .045); x.fillStyle = '#aeb7c6'; for (let i = 0; i < 2; i++) x.fillRect(px + pw * .54, py + ph * (.31 + i * .08), pw * (.34 - i * .1), ph * .03);
    for (let i = 0; i < 4; i++) { x.fillStyle = [LIMA, '#19b8a6', '#ff7a59', IND][i]; x.beginPath(); x.arc(px + pw * .15, py + ph * (.6 + i * .09), pw * .04, 0, TAU); x.fill(); x.fillStyle = '#aeb7c6'; x.fillRect(px + pw * .25, py + ph * (.585 + i * .09), pw * (.62 - (i % 2) * .16), ph * .03); }
  };
  const pizarron = (x, px, py, pw, ph) => {
    x.fillStyle = '#2f5d50'; x.fillRect(px, py, pw, ph); x.strokeStyle = '#f4f1e6'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 5;
    // la escalera para subir de nivel, con su flecha y su estrella
    x.beginPath(); x.moveTo(px + pw * .44, py + ph * .84); for (let i = 0; i < 4; i++) { x.lineTo(px + pw * (.44 + i * .12), py + ph * (.66 - i * .15)); x.lineTo(px + pw * (.56 + i * .12), py + ph * (.66 - i * .15)); } x.stroke();
    x.strokeStyle = x.fillStyle = '#ffd43b'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, q = (i % 2 ? .045 : .1) * ph; x[i ? 'lineTo' : 'moveTo'](px + pw * .9 + Math.cos(a) * q, py + ph * .13 + Math.sin(a) * q); } x.closePath(); x.fill();
    x.lineWidth = 4; x.strokeStyle = '#f4f1e6'; for (let i = 0; i < 4; i++) { x.beginPath(); for (let k = 0; k <= 8; k++) x[k ? 'lineTo' : 'moveTo'](px + pw * (.06 + k * (.3 - (i % 2) * .08) / 8), py + ph * (.22 + i * .15) + Math.sin(k * 2.2 + i) * 3); x.stroke(); }
    x.fillStyle = '#ff8fb1'; x.fillRect(px + pw * .06, py + ph * .84, pw * .12, ph * .05); x.fillStyle = '#9fe0ff'; x.fillRect(px + pw * .21, py + ph * .84, pw * .12, ph * .05);
  };
  const ROT = {
    'TELEFÉRICO': [2.3, .56, TEAL, BL], 'LA ALTURA': [2.5, .56, TEAL, BL],
    'Café · Nevado de café': [3.9, .58, '#7a4f2e', BL], 'Chocolates': [2.5, .56, '#5b2e1f', '#ffd9a8'], 'Karaoke': [2.3, .6, '#7950f2', '#ffffff'],
    'Tu CV': [1.3, .56, BL, IND], 'Becas': [1.5, .5, LIMA, NEG], 'Lasaña y tiramisú': [3.0, .52, '#c0392b', '#fff3d6'], 'Librería': [2.1, .52, '#2f6f5e', '#fff3d6'],
    'Baileys': [.95, .32, '#ff8fb1', '#ffffff'], 'Pádel': [1.5, .5, '#1f6fd6', '#ffffff'],
    'Bienvenidos a La Altura\n4.000 msnm': [4.8, 1.2, TEAL, BL, { filas: 2 }], 'hoja': [1.2, 1.6, '#ffffff', '', { filas: 2, f: hojaCV }], 'PARO': [2.9, 1.0, '#fffaf0', '#e03131', { filas: 2 }], 'pizarron': [2.6, 1.3, '#2f5d50', '', { filas: 2, f: pizarron }]
  };
  const txRot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; let px = 4, py = 4, alt = 0;
    Object.keys(ROT).forEach(k => {
      const r = ROT[k], o = r[4] || {}, ph = o.filas === 2 ? 176 : 84, pw = Math.round(ph * r[0] / r[1]);
      if (px + pw > 1020) { px = 4; py += alt + 8; alt = 0; } alt = Math.max(alt, ph);
      x.fillStyle = r[2]; x.fillRect(px - 2, py - 2, pw + 4, ph + 4);
      if (o.f) o.f(x, px, py, pw, ph);
      else {
        const ls = k.split('\n'); x.fillStyle = r[3];
        if (ls.length === 1) { x.font = '600 ' + Math.round(ph * .66) + 'px ' + FUENTE; x.fillText(k, px + pw / 2, py + ph / 2 + 4, pw - 30); }
        else { x.font = '600 76px ' + FUENTE; x.fillText(ls[0], px + pw / 2, py + ph * .36, pw - 44); x.font = '600 52px ' + FUENTE; x.fillStyle = '#ffe9a8'; x.fillText(ls[1], px + pw / 2, py + ph * .78, pw - 44); }
      }
      r.uv = [px / 1024, 1 - (py + ph) / 1024, (px + pw) / 1024, 1 - py / 1024]; px += pw + 8;
    });
    if (py + alt > 1024) console.warn('altura: no caben los rótulos');
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })(), mRot = new T.MeshStandardMaterial({ map: txRot, roughness: .7 });
  const rot = (txt, k = 1) => { const r = ROT[txt], g = new T.PlaneGeometry(r[0] * k, r[1] * k), u = g.attributes.uv, q = r.uv; for (let i = 0; i < u.count; i++) u.setXY(i, q[0] + u.getX(i) * (q[2] - q[0]), q[1] + u.getY(i) * (q[3] - q[1])); return new T.Mesh(g, mRot); };
  // pantallas encendidas (videollamadas, karaoke, velas del trading): otra textura compartida
  const PAN = { video: [0, 0, 256, 192], video2: [256, 0, 256, 192], kara: [0, 192, 256, 160], velas: [256, 192, 256, 160], rojo: [0, 352, 256, 160], velas2: [256, 352, 256, 160] };
  const txPan = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round';
    const caja = (px, py, w, h, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(px, py, w, h, r); x.fill(); };
    // videollamada: cuadritos con caritas
    const video = (q, v) => {
      const [px, py, w, h] = q, fondos = ['#2f5d8a', '#7a4fb5', '#2f8a6a', '#b5653a', '#8a2f5d', '#3a6fb5'], pieles = ['#f2c9a0', '#c98d62', '#e3ad80', '#9a6544', '#f7d9bc', '#e3ad80'], pelos = ['#2b2118', '#15151a', '#7a4a22', '#2b2118', '#d9b25f', '#4a2f1d'], ropas = ['#ffd43b', '#fffaf0', '#ff7a59', '#19b8a6', '#fffaf0', '#f06595'];
      x.fillStyle = '#141c2b'; x.fillRect(px, py, w, h);
      for (let i = 0; i < 6; i++) {
        const k = (i + v * 2) % 6, cx = px + 8 + (i % 3) * 82, cy = py + 8 + Math.floor(i / 3) * 76; caja(cx, cy, 76, 70, 8, fondos[k]);
        x.save(); x.beginPath(); x.roundRect(cx, cy, 76, 70, 8); x.clip();
        x.fillStyle = ropas[k]; x.beginPath(); x.ellipse(cx + 38, cy + 74, 27, 22, 0, 0, TAU); x.fill(); x.fillStyle = pelos[k]; x.beginPath(); x.arc(cx + 38, cy + 31, 19, 0, TAU); x.fill(); if (k % 2) x.fillRect(cx + 19, cy + 30, 38, 22);
        x.fillStyle = pieles[k]; x.beginPath(); x.arc(cx + 38, cy + 35, 15, 0, TAU); x.fill(); x.fillStyle = '#2a2228'; x.beginPath(); x.arc(cx + 32, cy + 33, 2.2, 0, TAU); x.arc(cx + 44, cy + 33, 2.2, 0, TAU); x.fill();
        x.strokeStyle = '#2a2228'; x.lineWidth = 2; x.beginPath(); x.arc(cx + 38, cy + 38, 6, .2 * PI, .8 * PI); x.stroke(); x.restore();
        if (i === (v ? 4 : 1)) { x.strokeStyle = '#5dfc9f'; x.lineWidth = 4; x.beginPath(); x.roundRect(cx + 1, cy + 1, 74, 68, 8); x.stroke(); }
      }
      ['#aeb7c6', '#f0564f', '#aeb7c6'].forEach((f, i) => { x.fillStyle = f; x.beginPath(); x.arc(px + w / 2 + (i - 1) * 30, py + 174, 10, 0, TAU); x.fill(); });
    };
    video(PAN.video, 0); video(PAN.video2, 1);
    // karaoke: el tema que suena (un clásico del grupo Camila: solo el título, nada de letra), sus notas y las barras de la letra (la de arriba se va llenando)
    { const [px, py, w, h] = PAN.kara, g = x.createLinearGradient(0, py, 0, py + h); g.addColorStop(0, '#3a1d6e'); g.addColorStop(1, '#8a2f8f'); x.fillStyle = g; x.fillRect(px, py, w, h);
      x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffd43b'; x.font = '700 32px ' + FUENTE; x.fillText('Camila', px + w / 2, py + 21, w - 84);
      x.fillStyle = '#ffffff'; x.font = '600 24px ' + FUENTE; x.fillText('Todo cambió', px + w / 2, py + 48, w - 40); x.restore();
      [[.78, 78], [.6, 101], [.7, 124]].forEach(([k, y], i) => { caja(px + (w - w * k) / 2, py + y, w * k, 13, 6, i ? 'rgba(255,255,255,' + (.8 - i * .2) + ')' : '#ffffff'); if (!i) caja(px + (w - w * k) / 2, py + y, w * k * .58, 13, 6, '#ffd43b'); });
      for (const [nx, ny, cc] of [[34, 20, '#5dfcff'], [208, 18, '#ff8fb1']]) { x.fillStyle = x.strokeStyle = cc; x.lineWidth = 4; x.beginPath(); x.ellipse(px + nx, py + ny + 10, 8, 6, -.4, 0, TAU); x.fill(); x.beginPath(); x.moveTo(px + nx + 7, py + ny + 9); x.lineTo(px + nx + 7, py + ny - 12); x.lineTo(px + nx + 17, py + ny - 7); x.stroke(); } }
    // velas japonesas: al alza, otra con su línea y la del desplome (todo rojo)
    const velas = (q, modo) => {
      const [px, py, w, h] = q; x.fillStyle = modo === 1 ? '#2a0d12' : '#0f1826'; x.fillRect(px, py, w, h); x.strokeStyle = modo === 1 ? 'rgba(255,120,120,.2)' : 'rgba(120,160,210,.22)'; x.lineWidth = 1.5;
      for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(px + 8, py + i * 32); x.lineTo(px + w - 8, py + i * 32); x.stroke(); }
      const v = modo === 1 ? [34, 30, 44, 40, 66, 60, 92, 118, 142] : modo === 2 ? [96, 84, 100, 78, 88, 64, 74, 56, 62] : [128, 112, 120, 94, 102, 74, 84, 56, 38]; let ant = modo === 1 ? 40 : modo === 2 ? 104 : 138;
      v.forEach((y, i) => { const sube = y < ant, cx = px + 24 + i * 26; x.fillStyle = x.strokeStyle = sube ? '#39e58c' : '#ff5c5c'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx, py + Math.min(y, ant) - 9); x.lineTo(cx, py + Math.max(y, ant) + 9); x.stroke(); x.fillRect(cx - 8, py + Math.min(y, ant), 16, Math.max(6, Math.abs(y - ant))); ant = y; });
      if (modo === 2) { x.strokeStyle = '#ffd43b'; x.lineWidth = 4; x.beginPath(); v.forEach((y, i) => x[i ? 'lineTo' : 'moveTo'](px + 24 + i * 26, py + y + 22)); x.stroke(); }
      x.fillStyle = modo === 1 ? '#ff5c5c' : '#39e58c'; x.beginPath(); if (modo === 1) { x.moveTo(px + 14, py + 118); x.lineTo(px + 50, py + 118); x.lineTo(px + 32, py + 148); } else { x.moveTo(px + 206, py + 148); x.lineTo(px + 224, py + 118); x.lineTo(px + 242, py + 148); } x.closePath(); x.fill();
    };
    velas(PAN.velas, 0); velas(PAN.rojo, 1); velas(PAN.velas2, 2);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })(), mPan = matLuz(txPan, .9);
  const pan = (k, w, h) => { const q = PAN[k], g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (q[0] + u.getX(i) * q[2]) / 512, 1 - (q[1] + (1 - u.getY(i)) * q[3]) / 512); return new T.Mesh(g, mPan); };
  // las marcas que pidió el dueño (Level Up, el BCP, la BBV y Minas Sinchi) y dos guiños (el libro del porqué y el seminario): otra textura compartida.
  // Letras propias con los colores de cada marca, sin calcar ningún logo
  const MAR = { lvl: [0, 0, 512, 128], bcp: [0, 128, 512, 104], bbv: [0, 232, 384, 88], bcpIco: [384, 232, 128, 88], mural: [0, 320, 192, 192], diana: [192, 320, 128, 128], sinchi: [192, 448, 320, 64], libro: [320, 320, 98, 128], semi: [420, 320, 92, 128] };
  const cMar = document.createElement('canvas'); cMar.width = cMar.height = 512;
  const txMarca = new T.CanvasTexture(cMar); txMarca.colorSpace = T.SRGBColorSpace; txMarca.anisotropy = 4;
  function pintaMarcas() {
    const x = cMar.getContext('2d'), hay = f => { x.font = '40px ' + f + ', monospace'; const a = x.measureText('EMPIEZA porqué BCP').width; x.font = '40px monospace'; return Math.abs(a - x.measureText('EMPIEZA porqué BCP').width) > .5; };
    const AB = hay('"Arial Black"'), NU = hay('Nunito'), IM = hay('Impact');
    const gruesa = px => AB ? '900 ' + px + 'px "Arial Black", sans-serif' : NU ? '800 ' + px + 'px Nunito, sans-serif' : '700 ' + px + 'px ' + FUENTE;
    // texto que cabe en 'ancho' (se angosta si hace falta); al = 'left' | 'center'; inc = cursiva (se inclina a mano)
    const texto = (t, cx, base, ancho, fuente, color, al = 'center', ang = 1, inc = 0) => { x.font = fuente; const w = x.measureText(t).width, k = Math.min(ang, ancho / w); x.save(); x.translate(cx, base); if (inc) x.transform(1, 0, -inc, 1, 0, 0); x.scale(k, 1); x.textAlign = al; x.fillStyle = color; x.fillText(t, 0, 0); x.restore(); return w * k; };
    const flecha = (fx, fy, s, lw) => { x.strokeStyle = NAR; x.lineWidth = lw; x.lineJoin = 'miter'; x.lineCap = 'butt'; x.beginPath(); x.moveTo(fx - s * .3, fy - s * .5); x.lineTo(fx + s * .22, fy); x.lineTo(fx - s * .3, fy + s * .5); x.stroke(); };
    // el logo de Level Up: LEVEL en negro y UP en azul eléctrico, con la cabecita sobre la U; abajo, una franja lima
    const logoLU = (px, py, w, h, cL, cU, fs) => {
      x.font = gruesa(fs); const wL = x.measureText('LEVEL').width, wU = x.measureText('U').width, wP = x.measureText('P').width, sp = fs * .3, tot = wL + sp + wU + wP, k = Math.min(1, w / tot), alto = x.measureText('U').actualBoundingBoxAscent || fs * .72;
      x.save(); x.translate(px + (w - tot * k) / 2, py + h / 2 + alto * .5 + fs * .06); x.scale(k, 1); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      x.fillStyle = cL; x.fillText('LEVEL', 0, 0); x.fillStyle = cU; x.fillText('U', wL + sp, 0); x.fillText('P', wL + sp + wU, 0);
      x.beginPath(); x.ellipse(wL + sp + wU / 2, -alto - fs * .23, wU * .19 / k, wU * .19, 0, 0, TAU); x.fill(); x.restore();
    };
    x.textBaseline = 'alphabetic';
    { const [px, py, w, h] = MAR.lvl; x.fillStyle = '#ffffff'; x.fillRect(px, py, w, h); logoLU(px + 26, py + 14, w - 52, h - 30, NEG, IND, 88); x.fillStyle = LIMA; x.fillRect(px, py + h - 14, w, 14); }
    // el BCP: letras gruesas en cursiva, azul intenso sobre blanco, con una flechita naranja a cada lado
    { const [px, py, w, h] = MAR.bcp, cx = px + w / 2; x.fillStyle = '#ffffff'; x.fillRect(px, py, w, h);
      const wt = texto('BCP', cx + 8, py + h * .79, 290, gruesa(84), AZB, 'center', 1, .24); flecha(cx - wt / 2 - 52, py + h / 2, 46, 15); flecha(cx + wt / 2 + 58, py + h / 2, 46, 15); }
    // su ícono: blanco sobre azul, las flechitas naranjas y una franjita roja, amarilla y verde
    { const [px, py, w, h] = MAR.bcpIco, cx = px + w / 2; x.fillStyle = AZB; x.fillRect(px, py, w, h); ['#e1251b', '#ffd200', '#1f9d55'].forEach((c, i) => { x.fillStyle = c; x.fillRect(px + i * w / 3, py + h - 12, w / 3 + 1, 12); });
      const wt = texto('BCP', cx + 3, py + 52, 72, gruesa(40), '#ffffff', 'center', 1, .24); flecha(cx - wt / 2 - 17, py + 38, 22, 7); flecha(cx + wt / 2 + 20, py + 38, 22, 7); }
    // la BBV: Bolsa Boliviana de Valores
    { const [px, py, w, h] = MAR.bbv; x.fillStyle = '#1b3553'; x.fillRect(px, py, w, h); x.fillStyle = '#ffd43b'; x.fillRect(px, py + h - 7, w, 7);
      const wb = texto('BBV', px + 16, py + 62, 140, gruesa(56), '#ffd43b', 'left'); x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(px + 30 + wb, py + 16, 4, h - 36);
      texto('Bolsa Boliviana', px + 48 + wb, py + 38, w - 62 - wb, '600 27px ' + FUENTE, '#ffffff', 'left'); texto('de Valores', px + 48 + wb, py + 68, w - 62 - wb, '600 27px ' + FUENTE, '#ffffff', 'left'); }
    // el mural de Level Up: el camino lima que sube por los escalones blancos hasta la diana
    { const [px, py, w, h] = MAR.mural; x.fillStyle = NEG; x.fillRect(px, py, w, h); x.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) x.fillRect(px + 66 + i * 29, py + h - 16 - (i + 1) * 22, 29, (i + 1) * 22);
      x.strokeStyle = LIMA; x.lineCap = 'round'; x.lineJoin = 'round';
      for (const [r, lw] of [[25, 6], [15, 6]]) { x.lineWidth = lw; x.beginPath(); x.arc(px + 158, py + 56, r, 0, TAU); x.stroke(); } x.fillStyle = LIMA; x.beginPath(); x.arc(px + 158, py + 56, 6, 0, TAU); x.fill();
      x.lineWidth = 13; x.beginPath(); x.moveTo(px + 14, py + h - 26); x.bezierCurveTo(px + 70, py + h - 30, px + 62, py + 92, px + 118, py + 74); x.stroke();
      x.beginPath(); x.moveTo(px + 138, py + 64); x.lineTo(px + 112, py + 60); x.lineTo(px + 122, py + 86); x.closePath(); x.fill();
      x.fillStyle = '#ffffff'; x.fillRect(px + 12, py + h - 12, w - 24, 3); logoLU(px + 10, py + 10, 104, 30, '#ffffff', '#7b74ff', 28); }
    // la diana: anillos lima sobre negro
    { const [px, py, w, h] = MAR.diana, cx = px + w / 2, cy = py + h / 2; x.fillStyle = NEG; x.fillRect(px, py, w, h); x.strokeStyle = LIMA;
      for (const r of [54, 37, 20]) { x.lineWidth = 9; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke(); } x.fillStyle = LIMA; x.beginPath(); x.arc(cx, cy, 7, 0, TAU); x.fill(); }
    // el letrero de madera de la bocamina
    { const [px, py, w, h] = MAR.sinchi; x.fillStyle = '#3a2a1c'; x.fillRect(px, py, w, h); x.strokeStyle = '#8a6a44'; x.lineWidth = 3; x.strokeRect(px + 6, py + 6, w - 12, h - 12);
      x.fillStyle = '#c9a877'; for (const [ax, ay] of [[13, 13], [w - 13, 13], [13, h - 13], [w - 13, h - 13]]) { x.beginPath(); x.arc(px + ax, py + ay, 3, 0, TAU); x.fill(); }
      texto('MINAS SINCHI', px + w / 2, py + h * .72, w - 50, '600 40px ' + FUENTE, '#fff3d6'); }
    // la tapa del libro: blanca, con letras rojas gruesas y angostas y un filete rojo
    { const [px, py, w, h] = MAR.libro, R = '#d7262e', fl = IM ? s => s + 'px Impact, sans-serif' : gruesa, an = IM ? 1 : .7; x.fillStyle = '#ffffff'; x.fillRect(px, py, w, h); x.strokeStyle = R; x.lineWidth = 3; x.strokeRect(px + 6, py + 6, w - 12, h - 12);
      texto('EMPIEZA', px + w / 2, py + 44, w - 22, fl(31), R, 'center', an); texto('CON EL', px + w / 2, py + 71, w - 34, fl(24), R, 'center', an); texto('PORQUÉ', px + w / 2, py + 103, w - 22, fl(31), R, 'center', an); }
    // el cartelito del seminario (es un secreto: chiquito y sin colores chillones)
    { const [px, py, w, h] = MAR.semi, cx = px + w / 2; x.fillStyle = '#fbf3e4'; x.fillRect(px, py, w, h); x.fillStyle = '#27455f'; x.fillRect(px, py, w, 22);
      texto('SEMINARIO', cx, py + 16, w - 12, '700 13px ' + FUENTE, '#fbf3e4'); texto('El portafolio', cx, py + 44, w - 8, '700 15px ' + FUENTE, '#2b2b33'); texto('de tu vida', cx, py + 62, w - 10, '700 15px ' + FUENTE, '#2b2b33');
      x.fillStyle = '#8a5a3a'; x.fillRect(px + 16, py + 80, 24, 17); x.fillRect(px + 23, py + 76, 10, 5); x.fillStyle = '#fbf3e4'; x.fillRect(px + 26, py + 78, 4, 3);
      x.strokeStyle = '#2f9e44'; x.lineWidth = 3; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(px + 52, py + 96); x.lineTo(px + 60, py + 88); x.lineTo(px + 67, py + 92); x.lineTo(px + 77, py + 79); x.stroke();
      x.fillStyle = '#c9bfae'; x.fillRect(px + 10, py + 106, w - 20, 2); texto('BBV', cx, py + 121, w - 20, '600 11px ' + FUENTE, '#7d7466'); }
    txMarca.needsUpdate = true;
  }
  pintaMarcas();
  // si la letra gruesa de la web llega tarde (y no hay Arial Black), se vuelven a pintar
  if (document.fonts && document.fonts.check && !document.fonts.check('800 40px Nunito')) document.fonts.load('800 40px Nunito').then(() => pintaMarcas()).catch(() => {});
  const mMarca = new T.MeshStandardMaterial({ map: txMarca, roughness: .6 });
  // una pieza plana (o redonda) con un recorte de esa textura
  const marca = (k, w, h, redonda) => { const q = MAR[k], g = redonda ? new T.CircleGeometry(w, 28) : new T.PlaneGeometry(w, h), u = g.attributes.uv, a = (q[0] + 1) / 512, b = (q[0] + q[2] - 1) / 512, c = 1 - (q[1] + q[3] - 1) / 512, d = 1 - (q[1] + 1) / 512; for (let i = 0; i < u.count; i++) u.setXY(i, a + u.getX(i) * (b - a), c + u.getY(i) * (d - c)); return new T.Mesh(g, mMarca); };
  // monitor con su pie (la pantalla mira a +z)
  const monitor = (k, w = .9, h = .56) => G(at(box(w + .1, h + .1, .06, OSC), 0, 0, -.035), at(pan(k, w, h), 0, 0, .001), at(box(.08, .22, .05, OSC), 0, -h / 2 - .14, -.05), at(box(.36, .03, .22, OSC), 0, -h / 2 - .25, -.03));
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

  /* ---------- gente de juguete ---------- */
  const PIEL = ['#f2c9a0', '#e3ad80', '#c98d62', '#9a6544'], PELO = ['#2b2118', '#4a2f1d', '#15151a', '#7a4a22'], TRAJE = ['#27323f', '#3b5b8c', '#555e6b', '#6b4a32', '#8a2f3a', '#2f6f5e'], CAMISA = ['#fffaf0', '#bfe8e2', '#ffd9a8', '#cfe0ff', '#ffc9d6', '#ffe08a'];
  // muñeco de 1.9 de alto que mira a +z. o: piel, pelo, ropa, pant, largo (melena), corbata, falda (pollera), sombrero ('bombin' | 'casco'), mano (pieza en la mano derecha),
  // bra [giro del brazo derecho, del izquierdo] (un número = hacia adelante; [x, z] = también hacia el lado), sent (sentado), extra(cuerpo).
  // Sin `vivo` es un adorno quieto (se funde con lo demás). Con vivo camina: paso(fase, fuerza). Con vivo: 'brazo' solo mueve el brazo derecho (queda en .brazo;
  // con suelto: 1, el izquierdo). Con vivo: 'brazos' se mueven los dos (quedan en .brazos) y el resto va en una sola malla
  function muneco(o = {}) {
    const piel = o.piel || toma(PIEL), pelo = o.pelo || toma(PELO), ropa = o.ropa || toma(CAMISA), pant = o.pant || toma(TRAJE), ng = '#2a2228', zap = '#3b3340', p = new T.Group(), cu = new T.Group(), bra = o.bra || [0, 0];
    cu.add(at(rb(.6, .66, .4, ropa, .3), 0, 1.02, 0), at(bola(.33, piel), 0, 1.62, 0), at(elip(.345, .25, .35, pelo, 0, gB8), 0, 1.72, -.04), at(bola(.05, ng), .12, 1.64, .3), at(bola(.05, ng), -.12, 1.64, .3));
    if (o.largo) cu.add(at(rb(.56, .5, .2, pelo, .4), 0, 1.45, -.24));
    if (o.corbata) cu.add(at(box(.1, .36, .04, o.corbata), 0, 1.12, .205));
    if (o.falda) cu.add(at(tubo(.33, .66, .7, o.falda, 0, 10), 0, .56, 0), at(tubo(.68, .68, .07, mix(o.falda, '#ffffff', .4), 0, 10), 0, .2, 0), at(box(.2, .12, .3, zap), .15, .06, .1), at(box(.2, .12, .3, zap), -.15, .06, .1));
    else cu.add(at(box(.56, .2, .38, pant), 0, .7, 0));
    if (o.sombrero === 'bombin') cu.add(at(tubo(.2, .24, .25, o.csom || '#5b3a1e', 0, 8), 0, 2.03, 0), at(tubo(.39, .39, .05, o.csom || '#5b3a1e', 0, 10), 0, 1.91, 0));
    if (o.sombrero === 'casco') cu.add(at(elip(.37, .27, .39, AMA, 0, gB8), 0, 1.8, 0), at(box(.5, .05, .24, AMA), 0, 1.75, .3), at(bola(.09, '#fffbe0'), 0, 1.88, .33));
    if (o.extra) o.extra(cu);
    const pierna = sx => { const q = new T.Group(); q.add(at(tubo(.115, .105, .56, pant, 0, 6), 0, -.28, 0), at(box(.25, .12, .36, zap), 0, -.58, .06)); q.position.set(sx * .15, .66, 0); if (o.sent) q.rotation.x = -PI / 2; return q; };
    const brazo = (sx, i) => { const q = new T.Group(), b = bra[i] || 0; q.add(at(tubo(.085, .08, .46, o.manga || ropa, 0, 6), 0, -.23, 0), at(bola(.1, piel), 0, -.47, 0)); if (!i && o.mano) q.add(at(o.mano, 0, -.5, .05)); q.position.set(sx * .39, 1.26, 0); if (b.length) q.rotation.set(b[0], 0, b[1]); else q.rotation.x = b; return q; };
    const L = o.falda ? [] : [pierna(1), pierna(-1)], B = [brazo(-1, 0), brazo(1, 1)];
    if (!o.vivo) { p.add(cu, ...L, ...B); return p; }
    const pv = q => { const h = new T.Group(); h.position.copy(q.position); h.rotation.copy(q.rotation); const f = MUNDO.fusionar(q); f.traverse(m => { m.castShadow = false; }); h.add(f); return h; };
    if (o.vivo === 'brazo') { const k = o.suelto ? 1 : 0, br = pv(B[k]); cu.add(...L, B[1 - k]); p.add(funde(cu), br); p.brazo = br; return p; }
    if (o.vivo === 'brazos') { const bs = B.map(pv); cu.add(...L); p.add(funde(cu), ...bs); p.brazos = bs; return p; }
    cu.add(...B); const cuerpo = funde(cu), Lv = L.map(pv); p.add(cuerpo, ...Lv);
    p.paso = (f, k = 1) => { if (Lv.length) { const a = Math.sin(f) * .62 * k; Lv[0].rotation.x = a; Lv[1].rotation.x = -a; cuerpo.position.y = Math.abs(Math.cos(f)) * .05 * k; } else { cuerpo.rotation.z = Math.sin(f) * .06 * k; cuerpo.position.y = Math.abs(Math.sin(f)) * .04 * k; } };
    return p;
  }
  // Baileys: una nubecita blanca con ojos y nariz negros. Trota: paso(fase, fuerza)
  function perrita() {
    const b = '#ffffff', b2 = '#f3efe6', ng = '#22202a', p = new T.Group(), cu = new T.Group();
    cu.add(at(elip(.3, .27, .42, b), 0, .4, 0), at(bola(.2, b2), .15, .54, -.2), at(bola(.2, b2), -.15, .54, -.18), at(bola(.19, b), .12, .55, .12), at(bola(.19, b), -.13, .55, .1), at(bola(.18, b2), 0, .6, -.04), at(bola(.19, b), 0, .4, -.36));
    cu.add(at(bola(.25, b), 0, .68, .4), at(bola(.13, b2), .15, .86, .36), at(bola(.13, b2), -.15, .86, .36), at(bola(.12, b), 0, .92, .42), at(elip(.13, .1, .13, b2, 0, gB8), 0, .62, .6), at(bola(.055, ng), 0, .66, .72), at(bola(.045, ng), .1, .74, .6), at(bola(.045, ng), -.1, .74, .6));
    cu.add(at(elip(.09, .17, .1, b2, 0, gB8), .25, .66, .34), at(elip(.09, .17, .1, b2, 0, gB8), -.25, .66, .34), at(box(.06, .02, .08, '#ff8fb1'), 0, .555, .68), at(box(.3, .05, .3, '#ff8fb1'), 0, .5, .3));
    const pata = (x, z) => G(at(tubo(.075, .07, .22, b, 0, 6), x, .17, z), at(bola(.085, b2), x, .08, z + .02));
    const cuerpo = funde(cu), pa = funde(G(pata(.14, .2), pata(-.14, -.2)), false), pb = funde(G(pata(-.14, .2), pata(.14, -.2)), false), cola = new T.Group();
    cola.add(funde(G(at(bola(.13, b), 0, .04, -.08), at(bola(.09, b2), 0, .13, -.17)), false)); cola.position.set(0, .56, -.44);
    p.add(cuerpo, pa, pb, cola); p.cola = cola;
    p.paso = (f, k = 1) => { const a = Math.sin(f * 1.7) * k, c = Math.cos(f * 1.7) * k; pa.position.z = a * .07; pb.position.z = -a * .07; pa.position.y = Math.max(0, c) * .05; pb.position.y = Math.max(0, -c) * .05; cuerpo.position.y = Math.abs(a) * .03; cuerpo.rotation.x = .04 * c; };
    return p;
  }
  const hoja = () => G(box(.3, .4, .02, '#ffffff'), at(box(.3, .06, .025, '#1f6fd6'), 0, .17, 0), at(box(.2, .02, .025, '#aeb7c6'), -.02, .04, 0), at(box(.22, .02, .025, '#aeb7c6'), -.01, -.04, 0), at(box(.16, .02, .025, '#aeb7c6'), -.04, -.12, 0));
  const pala = c => G(at(tubo(.035, .035, .2, OSC, 0, 5), 0, -.08, 0), at(elip(.17, .21, .04, c, 0, gB8), 0, -.36, 0));
  const silla = c => { const g = G(at(rb(.52, .1, .5, c, .3), 0, .5, 0), at(rb(.5, .62, .1, c, .3), 0, .92, -.24), at(tubo(.05, .05, .36, GRIS, 0, 5), 0, .27, 0)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, b = box(.07, .05, .3, OSC); b.rotation.y = a; g.add(at(b, Math.sin(a) * .15, .07, Math.cos(a) * .15)); } return g; };
  const taza = c => G(at(tubo(.08, .065, .14, c, 0, 6), 0, .07, 0), at(box(.04, .08, .03, c), .1, .07, 0));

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
      aceraFuera.push(an && !(x0 > 29.5 && z0 > -30.5) && dDe(OTROS, x0, z0) > 2.9 && dDe(OTROS, p.x - tz * 3.4, p.z + tx * 3.4) > 2.9 ? an : 0);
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
    const gCin = new T.CylinderGeometry(r + .24, r + .24, .9, 28, 1, true, PI * .58), uC = gCin.attributes.uv, kC = TAU * (r + .24) / .9 / ASPC; for (let i = 0; i < uC.count; i++) uC.setX(i, uC.getX(i) * kC);
    g.add(at(box(.5, 1.18, .7, VID3), Math.sin(PI * .58) * (r + .12), 6.8, Math.cos(PI * .58) * (r + .12)));
    g.add(at(new T.Mesh(gCin, mCinta), 0, 6.8, 0), at(M(new T.CylinderGeometry(r + .3, r + .3, .14, 20), VID3), 0, 6.28, 0), at(M(new T.CylinderGeometry(r + .3, r + .3, .14, 20), VID3), 0, 7.32, 0));
    g.add(at(M(new T.CylinderGeometry(r + .25, r + .25, .34, 20), BL), 0, h + .67, 0), at(tubo(2.2, 2.2, 2.2, vid, BRI, 16), 0, h + 1.94, 0), at(tubo(2.36, 2.36, .22, BL, 0, 16), 0, h + 3.1, 0), at(M(new T.SphereGeometry(2.2, 16, 6, 0, TAU, 0, PI / 2), CORAL), 0, h + 3.2, 0));
    aguja(g, h + 5.3, 2.4);
    g.add(at(rb(2.2, .2, 1.6, AMA, .3), 0, 3.1, r + .5), at(box(1.5, 2.5, .12, VID3, GL), 0, 1.75, r - .02));
    pp(g, 8.6, -38.8, r + .7, { ry: -.25 });
  }
  // torre turquesa con su cartel de formas (antes tenía una gemela al este: ahora ahí se alza la Green Tower)
  {
    const g = new T.Group();
    [[-3, 16.5]].forEach(([x, h]) => {
      const t = new T.Group(); t.add(at(box(5, .5, 5, LOSA), 0, .25, 0)); bloque(t, 4.4, 4.4, h, .5, VID2); bloque(t, 3, 3, 2.2, h + .8, VID2);
      const pir = M(new T.ConeGeometry(2.25, 2.4, 4), BL); pir.rotation.y = PI / 4; t.add(at(pir, 0, h + 4.5, 0)); aguja(t, h + 5.6, 2.2);
      t.add(at(box(1.4, 2.4, .12, VID3, GL), 0, 1.7, 2.22), at(rb(2.2, .2, 1.3, CORAL, .3), 0, 3.05, 2.6)); g.add(at(t, x, 0, 0));
    });
    // cartel de formas en la fachada
    const disco = tubo(.55, .55, .1, CORAL, 0, 12); disco.rotation.x = PI / 2; g.add(at(G(at(box(3.4, 1.9, .16, VID3), 0, 0, 0), at(disco, -1.0, 0, .1), at(box(.9, .9, .1, AMA), .1, 0, .1), at(M(new T.ConeGeometry(.6, 1.0, 3), '#5ad1ff'), 1.15, -.05, .12)), -3, 9.2, 2.34));
    pp(g, 18.5, -38.1, 0, { ry: -.165 }); ocupa(18.5 - 2.96, -38.1 - .49, 3.4);
  }
  // la Green Tower (la más alta de Bolivia, en Calacoto): esbelta, de base rectangular y toda de vidrio verde esmeralda (más oscuro abajo y más claro arriba,
  // con líneas de piso y montantes finos de muro cortina). Una ranura oscura baja por el centro del frente y de la espalda, y arriba las dos mitades suben y
  // se abren un poquito hacia afuera: una sola corona limpia con un filo de luz en el borde. Podio oscuro y un mirador dentro de la corona
  const GT = { x: 21.9, z: -37.85, ry: -.165 };
  {
    const g = new T.Group(), W = 4.3, D = 3.4, R = .7, hw = (W - R) / 2, y0 = 2.2, NP = 13, FH = 1.6, H = NP * FH, yc = y0 + H, HC = 5.0, k = .11, t = .16;
    const BAJO = '#03593a', ALTO = '#27cf93', LIN = '#d8fcec', MON = '#a9efd2', RAN = '#0b2420', POD = '#22403a';
    // vidrio: material propio, algo metálico y barnizado, que refleja el cielo (la rugosidad .115 no la usa nadie más: así al fundir no se mezcla con otros)
    const VI = {}, vid = c => VI[c] || (VI[c] = new T.MeshPhysicalMaterial({ color: c, roughness: .115, metalness: .3, clearcoat: .7, clearcoatRoughness: .05, envMapIntensity: .95 }));
    const luzF = new T.MeshStandardMaterial({ color: '#eafff6', emissive: '#a6ffdc', emissiveIntensity: 1.1, roughness: .4 }), luzV = new T.MeshStandardMaterial({ color: '#fff3c9', emissive: '#ffd77a', emissiveIntensity: .9, roughness: .5 });
    const pieza = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const vb = (w, h, d, c, x, y, z) => pieza(new T.BoxGeometry(w, h, d).translate(x, y, z), vid(c));
    // la corona: piezas cizalladas (cada unidad que suben se corren k hacia afuera), con la base justo en el techo de la torre
    const cz = (w, h, d, x, y, z, s, mat) => { const geo = new T.BoxGeometry(w, h, d).translate(x, y, z), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (s || Math.sign(p.getX(i))) * k * p.getY(i)); geo.computeVertexNormals(); geo.translate(0, yc, 0); return pieza(geo, typeof mat === 'string' ? (mat[0] === '!' ? K.mat(mat.slice(1), sh) : vid(mat)) : mat); };
    // el podio oscuro, su vidrio, la entrada y la marquesina
    g.add(at(box(W + 1.2, .5, D + 1.2, LOSA), 0, .25, 0), at(box(W + .8, y0 - .5, D + .8, POD), 0, .5 + (y0 - .5) / 2, 0), at(box(W + .86, .8, D + .86, '#3d7568', GL), 0, 1.4, 0), at(box(W + 1.0, .22, D + 1.0, '#e6f2ee'), 0, y0 + .02, 0));
    const zf = (D + .8) / 2; g.add(at(box(1.6, 1.55, .1, '#a8f0d4', GL), 0, 1.28, zf + .03), at(rb(2.5, .16, 1.1, BL, .3), 0, 2.12, zf + .48));
    for (const s of [1, -1]) g.add(at(box(.13, 1.7, .13, '#e6f2ee'), s * .86, 1.35, zf + .06), at(tubo(.05, .05, .9, '#e6f2ee', 0, 6), s * 1.1, 1.65, zf + .92));
    // el núcleo oscuro y hundido entre las dos mitades: la ranura que se ve de frente y de espalda
    g.add(at(box(R + .02, H, D - 1.2, RAN), 0, y0 + H / 2, 0));
    for (const s of [1, -1]) {
      const cx = s * (R / 2 + hw / 2);
      // el vidrio, piso por piso: degradado de oscuro (abajo) a claro (arriba), con un tono alterno muy suave entre pisos
      for (let i = 0; i < NP; i++) { const c = mix(BAJO, ALTO, Math.pow(i / (NP - 1), .9)); vb(hw, FH, D, i % 2 ? mix(c, '#04281c', .07) : c, cx, y0 + FH * (i + .5), 0); }
      // líneas de piso finas y claras
      for (let i = 1; i <= NP; i++) g.add(at(box(hw + .03, .045, D + .03, LIN), cx, y0 + FH * i, 0));
      // montantes verticales finos: tres por cara al frente y atrás, tres en el costado, y el filo claro de la ranura
      for (const z of [1, -1]) {
        for (let j = 1; j <= 3; j++) g.add(at(box(.035, H, .035, MON), s * (R / 2 + hw * j / 4), y0 + H / 2, z * (D / 2 + .005)));
        g.add(at(box(.05, H, .05, LIN), s * (R / 2 + .015), y0 + H / 2, z * (D / 2 + .005)));
      }
      for (let j = 1; j <= 3; j++) g.add(at(box(.035, H, .035, MON), s * (W / 2 + .005), y0 + H / 2, D * (j / 4 - .5)));
      // la corona: las cuatro caras de cada mitad siguen hacia arriba (hueca por dentro, para el mirador) y se abren hacia afuera
      const xi = s * (R / 2), xo = s * (W / 2), cc = s * (R / 2 + hw / 2), tc = ALTO;
      for (const z of [1, -1]) cz(hw, HC, t, cc, HC / 2, z * (D / 2 - t / 2), s, tc);
      cz(t, HC, D - 2 * t, xo - s * t / 2, HC / 2, 0, s, tc); cz(t, HC, D - 2 * t, xi + s * t / 2, HC / 2, 0, s, tc);
      // en la corona también: líneas de piso, montantes y el filo de la ranura
      for (const y of [FH, 2 * FH]) { for (const z of [1, -1]) cz(hw + .03, .045, .05, cc, y, z * (D / 2 - .02), s, '!' + LIN); cz(.05, .045, D + .03, xo, y, 0, s, '!' + LIN); }
      for (const z of [1, -1]) { for (let j = 1; j <= 3; j++) cz(.035, HC, .035, s * (R / 2 + hw * j / 4), HC / 2, z * (D / 2 + .005), s, '!' + MON); cz(.05, HC, .05, s * (R / 2 + .015), HC / 2, z * (D / 2 + .005), s, '!' + LIN); }
      // el remate fino y claro del borde, que además brilla un poco (el filo de luz de la corona)
      for (const z of [1, -1]) cz(hw + .06, .09, t + .06, cc, HC + .045, z * (D / 2 - t / 2), s, luzF);
      cz(t + .06, .09, D - 2 * t, xo - s * t / 2, HC + .045, 0, s, luzF); cz(t + .06, .09, D - 2 * t, xi + s * t / 2, HC + .045, 0, s, luzF);
      // el techo dentro de la corona
      g.add(at(box(hw - 2 * t, .1, D - 2 * t, '#dfeee8'), cc, yc + .05, 0));
    }
    // la ranura sigue en la corona: el núcleo oscuro se ensancha en V al subir, igual que se abren las dos mitades
    cz(R + .02, HC - .02, D - 1.2, 0, (HC - .02) / 2, 0, 0, RAN);
    // unas pocas ventanas encendidas (oficinas que trabajan hasta tarde)
    for (const [s, i, j, z] of [[1, 2, 1, 1], [1, 5, 3, 1], [-1, 3, 2, 1], [-1, 7, 1, 1], [1, 9, 2, 1], [-1, 10, 3, 1], [1, 11, 1, 1], [-1, 5, 3, -1], [1, 7, 2, -1], [-1, 12, 2, 1]])
      g.add(at(new T.Mesh(new T.BoxGeometry(hw / 4 - .1, FH - .5, .02), luzV), s * (R / 2 + hw * (j - .5) / 4), y0 + FH * (i + .5), z * (D / 2 + .012)));
    for (const [i, j] of [[4, 1], [8, 3], [10, 2]]) g.add(at(new T.Mesh(new T.BoxGeometry(.02, FH - .5, D / 4 - .1), luzV), W / 2 + .012, y0 + FH * (i + .5), D * ((j - .5) / 4 - .5)));
    // el mirador dentro de la mitad del este: un piso alto, desde donde dos personas y un visor asoman sobre el borde de vidrio; en la otra mitad, la antena con su baliza
    const yd = HC - 1.0, xd = R / 2 + hw / 2 + k * yd;
    g.add(at(box(hw - 2 * t - .02, .12, D - 2 * t - .02, '#e6f2ee'), xd, yc + yd - .06, 0));
    const m1 = muneco({ ropa: '#ff8fb1', pant: '#27323f', largo: 1, bra: [-.2, -1.0] }), m2 = muneco({ ropa: '#3b9cf2', pant: '#e9dcc0', bra: [-1.4, 0] }); m1.rotation.y = .25; m2.rotation.y = PI / 2 - .3;
    const vs = visor(); vs.scale.setScalar(.8);
    g.add(at(m1, xd - .2, yc + yd, .75), at(m2, xd + .3, yc + yd, -.2), at(vs, xd - .3, yc + yd, -.85));
    const xa = -(R / 2 + hw / 2 + k * HC * .5); g.add(at(tubo(.045, .08, HC + 3.2, GRIS, 0, 6), xa, yc + (HC + 3.2) / 2, 0), at(foco(.2, '#ff4d4d', 2.8, 1), xa, yc + HC + 3.3, 0));
    pp(g, GT.x, GT.z, 0, { ry: GT.ry }); ocupa(GT.x, GT.z, 3.2);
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
  // el BCP (el banco donde se conocieron Lucho y Yorka): columnas, frontón, el friso azul con su letrero grande y su ícono en el frontón
  const BCP = { x: -9.1, z: -29.3 };
  {
    const g = new T.Group(), w = 6.5, d = 5;
    g.add(at(box(w + .9, .3, d + 1.5, LOSA), 0, .15, .2), at(box(w + .4, .3, d + 1.0, '#f3ede2'), 0, .45, .2), at(box(w - .6, 5.0, d - .8, PIED), 0, 3.1, -.3));
    for (let i = 0; i < 6; i++) { const x = -w / 2 + .5 + i * (w - 1) / 5; g.add(at(tubo(.3, .34, 4.5, BL, 0, 10), x, 2.95, d / 2 - .25), at(box(.8, .22, .8, BL), x, 5.3, d / 2 - .25), at(box(.8, .2, .8, BL), x, .7, d / 2 - .25)); }
    g.add(at(box(w + .3, .7, d + .5, AZB), 0, 5.75, 0), at(box(w + .36, .07, d + .56, NAR), 0, 5.43, 0));
    const fr = new T.CylinderGeometry(3.93, 3.93, d + .5, 3).rotateX(-PI / 2); fr.scale(1, .29, 1); fr.translate(0, .57, 0); g.add(at(M(fr, BL), 0, 6.1, 0));
    g.add(at(box(1.5, 2.7, .12, '#7a4f2e'), 0, 1.95, d / 2 - .68), at(bola(.09, ORO), .4, 1.9, d / 2 - .58));
    // el letrero grande (BCP en cursiva, azul intenso sobre blanco, con su flechita naranja a cada lado) y el ícono en el frontón
    g.add(at(rb(4.78, 1.04, .12, BL, .3), 0, 5.75, d / 2 + .31), at(marca('bcp', 4.6, .934), 0, 5.75, d / 2 + .375));
    g.add(at(rb(1.44, .98, .1, BL, .25), 0, 6.8, d / 2 + .3), at(marca('bcpIco', 1.3, .894), 0, 6.8, d / 2 + .356));
    for (const s of [1, -1]) g.add(at(farol(), s * 3.9, .3, 2.9));
    pp(g, BCP.x, BCP.z, 4.2);
  }
  // la bolsa (la BBV, donde dieron juntos su primera charla): vitrina, cinta de cotizaciones, la gráfica en la azotea y, escondido en la vitrina,
  // el cartelito del seminario que dieron ahí ("El portafolio de tu vida")
  const BBV = { x: 17, z: -27.8 };
  {
    const g = new T.Group(), w = 7.5, d = 4.6;
    g.add(at(box(w + .6, .4, d + 1.3, LOSA), 0, .2, .3), at(box(w, 5.3, d, BL), 0, 3.05, 0), at(box(w - 1.2, 3.0, .14, VID, GL), 0, 2.3, d / 2 + .02), at(box(w + .3, .3, d + .3, VID3), 0, 5.85, 0));
    for (let i = 0; i < 5; i++) g.add(at(box(.16, 3.0, .2, BL), -w / 2 + .6 + i * (w - 1.2) / 4, 2.3, d / 2 + .08));
    g.add(at(cinta(w + .1, .7), 0, 5.05, d / 2 + .06), at(box(w + .2, .9, .1, VID3), 0, 5.05, d / 2));
    for (const s of [1, -1]) { const c = cinta(d + .1, .7, s > 0 ? (w + .1) / .7 / ASPC : -(d + .1) / .7 / ASPC); c.rotation.y = s * PI / 2; g.add(at(c, s * (w / 2 + .06), 5.05, 0)); }
    g.add(at(rb(4.06, .98, .12, '#1b3553', .25), 0, 4.2, d / 2 + .16), at(marca('bbv', 3.9, .894), 0, 4.2, d / 2 + .223), at(rb(2.6, .2, 1.3, CORAL, .3), 0, 3.5, d / 2 + .6), at(box(1.5, 2.6, .1, VID3, GL), 0, 1.7, d / 2 + .1));
    g.add(at(box(.54, .72, .02, '#e9dfcd'), 2.36, 1.92, d / 2 + .1), at(marca('semi', .48, .66), 2.36, 1.92, d / 2 + .112));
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
    // el letrero y, arriba, el emblema: un vaso alto de café helado con crema
    g.add(at(rb(4.14, .8, .16, '#7a4f2e', .3), 0, 3.04, -.62), at(rot('Café · Nevado de café'), 0, 3.04, -.53), at(box(.12, .5, .12, '#5b3a1e'), 1.0, 2.6, -.66), at(box(.12, .5, .12, '#5b3a1e'), -1.0, 2.6, -.66), at(rb(1.2, .14, .8, BL, .3), 0, 3.5, -.62));
    { const v = new T.Group(), pj = tubo(.045, .045, 1.2, CORAL, 0, 6); pj.rotation.z = -.32;
      v.add(at(tubo(.3, .26, .34, '#4a2c17', 0, 12), 0, .17, 0), at(tubo(.36, .3, .42, '#8a5a3a', 0, 12), 0, .55, 0), at(tubo(.42, .36, .44, '#d9b48a', 0, 12), 0, .98, 0), at(tubo(.45, .45, .06, '#eaf6ff', 0, 12), 0, 1.22, 0));
      v.add(at(elip(.42, .2, .42, BL), 0, 1.34, 0), at(elip(.31, .18, .31, '#fff3e0'), 0, 1.54, 0), at(bola(.18, BL), 0, 1.72, 0), at(bola(.07, '#f0564f'), .04, 1.92, .02), at(pj, .3, 1.55, 0));
      for (const [x, y, z] of [[.2, 1.46, .26], [-.26, 1.4, .18], [-.1, 1.62, .22], [.24, 1.4, -.2]]) v.add(at(bola(.05, '#5b3a1e'), x, y, z));
      g.add(at(v, 0, 3.57, -.62)); }
    g.add(at(tubo(.16, .14, .3, BL, 0, 6), -.7, 1.4, .1), at(tubo(.16, .14, .3, CORAL, 0, 6), -.3, 1.4, .25), at(box(.5, .34, .4, '#b97f4c'), .6, 1.42, .1));
    pp(g, 11.0, -24.7, 1.6, { ry: -.1 });
    for (const [x, z, c] of [[9.2, -27.1, CORAL], [12.2, -27.6, AMA], [10.8, -29.4, TEAL]]) {
      const m = G(at(tubo(.6, .6, .08, BL, 0, 10), 0, .8, 0), at(tubo(.07, .07, .8, OSC, 0, 6), 0, .4, 0), sombri(c));
      for (let k = 0; k < 2; k++) { const a = k * PI + .6, s = G(at(box(.42, .1, .42, c), 0, .48, 0), at(box(.42, .5, .08, c), 0, .75, -.19), at(box(.08, .46, .08, OSC), .15, .23, .15), at(box(.08, .46, .08, OSC), -.15, .23, -.15)); s.rotation.y = a + PI; m.add(at(s, Math.sin(a) * .95, 0, Math.cos(a) * .95)); }
      pp(m, x, z, 1.2, { ry: rr(0, 6) });
    }
  }
  // el sofá naranja con su mesita (seis tazas, una por amigo) y la camita de Baileys
  const SOFA = { x: 7.3, z: -25.6 }, CAMA = { x: 9.0, z: -23.95 };
  {
    const nj = '#ff8a3c', nj2 = '#f27420', g = new T.Group();
    g.add(at(box(2.9, .1, 2.6, '#8a2f3a'), 0, .06, .5), at(box(2.5, .1, 2.2, '#c9504d'), 0, .07, .5));
    g.add(at(rb(2.0, .36, .86, nj, .3), 0, .42, 0), at(rb(2.0, .8, .28, nj2, .3), 0, .8, -.32));
    for (const sx of [1, -1]) { g.add(at(rb(.3, .62, .9, nj2, .35), sx * 1.08, .52, 0), at(rb(.86, .16, .7, '#ffa35c', .4), sx * .47, .64, .04), at(rb(.86, .5, .16, '#ffa35c', .4), sx * .47, .95, -.2)); for (const sz of [1, -1]) g.add(at(tubo(.05, .04, .2, '#5b3a1e', 0, 6), sx * 1.0, .16, sz * .34)); }
    g.add(at(tubo(.52, .52, .07, C.madera, 0, 12), 0, .5, 1.15), at(tubo(.07, .09, .4, '#5b3a1e', 0, 6), 0, .3, 1.15), at(tubo(.3, .32, .05, '#5b3a1e', 0, 10), 0, .13, 1.15));
    ['#f0564f', AMA, '#3b9cf2', '#39c06f', '#a66bf0', BL].forEach((c, i) => { const a = i / 6 * TAU + .3, t = taza(c); t.rotation.y = a; g.add(at(t, Math.sin(a) * .32, .535, 1.15 + Math.cos(a) * .32)); });
    pp(g, SOFA.x, SOFA.z, 1.5);
    const cm = new T.Group(), ar = aro(.46, .13, '#ff8fb1'), tb = rb(1.05, .4, .06, BL, .3), hu = tubo(.035, .035, .26, BL, 0, 5); ar.rotation.x = PI / 2; hu.rotation.z = PI / 2;
    cm.add(at(tubo(.5, .54, .16, '#f06595', 0, 12), 0, .08, 0), at(tubo(.4, .4, .06, BL, 0, 12), 0, .18, 0), at(ar, 0, .22, 0));
    const pl = G(tb, at(rot('Baileys'), 0, 0, .035)); pl.rotation.x = -.3; cm.add(at(pl, 0, .32, .66), at(hu, .12, .25, .05), at(bola(.06, BL), -.02, .25, .05), at(bola(.06, BL), .26, .25, .05), at(bola(.1, '#f0564f'), -.7, .1, .3));
    pp(cm, CAMA.x, CAMA.z, .7, { ry: -.25 });
  }
  // tiendita de barrio: escaparate, toldo de rayas y su rótulo en la cornisa. Mira a +z
  function tiendita(o) {
    const g = new T.Group(), w = 3.0, d = 2.3, h = 2.7, c = o.c, c2 = o.c2, yr = h + .42 + o.rh / 2 + .1;
    g.add(at(box(w + .3, .2, d + 1.0, LOSA), 0, .1, .3), at(box(w, h, d, c), 0, .2 + h / 2, 0), at(box(w + .2, .22, d + .2, c2), 0, h + .31, 0));
    g.add(at(box(1.7, 1.3, .1, VID3, GL), -.5, 1.56, d / 2 + .02), at(box(1.86, .1, .34, BL), -.5, .86, d / 2 + .14), at(box(.74, 1.75, .1, o.puerta || '#7a4f2e'), .95, 1.08, d / 2 + .02), at(bola(.06, ORO), .7, 1.05, d / 2 + .1));
    const td = o.toldo || 1.0; for (let i = 0; i < 6; i++) { const t = box(w / 6, .1, td, i % 2 ? c2 : BL); t.rotation.x = .3; g.add(at(t, -w / 2 + w / 12 + i * w / 6, 2.46 + (1 - td) * .15, d / 2 + .45 - (1 - td) / 2)); }
    g.add(at(rb(o.rw + .24, o.rh + .22, .14, c2, .3), 0, yr, d / 2 - .1), at(rot(o.txt), 0, yr, d / 2 - .02));
    return g;
  }
  // "Chocolates": cajas de bombones en el escaparate y un bombón gigante en la azotea
  {
    const g = tiendita({ c: '#fff3d6', c2: '#5b2e1f', txt: 'Chocolates', rw: 2.5, rh: .56, puerta: '#8a4b2a' }), d = 2.3, cho = ['#5b2e1f', '#8a4b2a', '#fff3d6', '#f06595'];
    const cajita = (c, abierta) => { const q = G(rb(.56, .1, .42, c, .2)); if (abierta) { for (let i = 0; i < 6; i++) q.add(at(bola(.06, cho[i % 4]), -.17 + (i % 3) * .17, .08, -.08 + Math.floor(i / 3) * .17)); const tp = rb(.56, .05, .42, c, .2); tp.rotation.x = -1.1; q.add(at(tp, 0, .2, -.3)); } else q.add(at(box(.57, .11, .07, ORO), 0, 0, 0), at(box(.07, .11, .43, ORO), 0, 0, 0), at(bola(.05, ORO), 0, .08, 0)); return q; };
    const c1 = cajita('#c0392b', 1), c2 = cajita('#f06595', 1); c1.rotation.x = c2.rotation.x = .5; g.add(at(c1, -.92, 1.08, d / 2 + .22), at(c2, -.1, 1.08, d / 2 + .22), at(cajita('#7950f2'), -.5, .96, d / 2 + .2), at(cajita('#19b8a6'), -.5, 1.07, d / 2 + .2));
    // el bombón de la azotea, en su capacillo
    g.add(at(tubo(.52, .36, .32, '#f7d9bc', 0, 10), -.85, 3.3, -.35), at(elip(.46, .38, .46, '#5b2e1f'), -.85, 3.62, -.35), at(bola(.11, '#f06595'), -.85, 4.0, -.35));
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(at(bola(.07, '#fff3d6'), -.85 + Math.sin(a) * .3, 3.84, -.35 + Math.cos(a) * .3)); }
    // mesita de muestras y la vendedora
    g.add(at(rb(.9, .7, .6, '#8a4b2a', .15), 1.0, .55, d / 2 + 1.0), at(box(1.0, .05, .7, '#fff3d6'), 1.0, .92, d / 2 + 1.0), at(cajita('#c0392b', 1), .82, .99, d / 2 + 1.02), at(cajita('#ffd43b'), 1.25, .99, d / 2 + .92));
    const v = muneco({ ropa: '#f7b2c4', pant: '#5b2e1f', pelo: '#2b2118', largo: 1, piel: '#e3ad80', bra: [-1.0, 0], mano: cajita('#f06595') }); v.rotation.y = .1; g.add(at(v, 1.0, .2, d / 2 + .42));
    pp(g, 23.2, -27.4, 2.0, { ry: .12 });
  }
  // la librería: el libro grande del escaparate es "Empieza con el porqué" (tapa blanca, letras rojas y su filete rojo)
  {
    const g = tiendita({ c: '#f4ece0', c2: '#2f6f5e', txt: 'Librería', rw: 2.1, rh: .52, puerta: '#2f6f5e', toldo: .5 }), d = 2.3, lomos = ['#e8554e', '#2f7fd6', '#ffd23e', '#39b97a', '#b06be0', '#ff8a3c'];
    const lb = new T.Group(); lb.add(at(rb(.98, 1.26, .2, '#fbfaf6', .12), 0, .63, 0), at(box(.9, 1.18, .16, '#efe4cf'), .05, .63, -.02), at(box(.05, 1.22, .21, '#d7262e'), -.47, .63, 0), at(marca('libro', .9, 1.176), 0, .63, .105));
    lb.rotation.x = -.12; lb.scale.setScalar(1.1); g.add(at(lb, -.62, .93, d / 2 + .24));
    for (let i = 0; i < 3; i++) { const b = box(.5 - i * .05, .1, .36, lomos[i + 1]); b.rotation.y = i * .4 - .3; g.add(at(b, .08, .96 + i * .1, d / 2 + .18)); }
    // un libro abierto en la azotea y el carrito de libros en la acera
    for (const sx of [1, -1]) { const h = box(.8, .08, 1.0, BL), t = box(.84, .05, 1.06, CORAL); h.rotation.z = t.rotation.z = sx * .22; g.add(at(h, sx * .4 + .7, 3.4, -.3), at(t, sx * .41 + .7, 3.34, -.3)); }
    g.add(at(rb(1.3, .5, .56, C.madera, .12), 1.0, .62, d / 2 + 1.05), at(box(.08, .5, .08, OSC), .45, .3, d / 2 + 1.05), at(box(.08, .5, .08, OSC), 1.55, .3, d / 2 + 1.05));
    for (let i = 0; i < 9; i++) g.add(at(box(.11, .3 + (i % 3) * .04, .26, lomos[i % 6]), .5 + i * .125, 1.03 + (i % 3) * .02, d / 2 + 1.05));
    const le = muneco({ ropa: '#bfe8e2', pant: '#3b5b8c', pelo: '#7a4a22', piel: '#f2c9a0', bra: [-1.25, -1.25], mano: G(at(box(.36, .26, .05, CORAL), .2, 0, .02)) }); le.rotation.y = -1.9; g.add(at(le, 2.1, .2, d / 2 + .9));
    pp(g, 26.5, -27.3, 2.0, { ry: -.1 });
  }
  // karaoke: una tarima con su micrófono, la pantalla (suena un tema del grupo Camila) y las bocinas. Los que cantan y el público van aparte: se mueven
  const KARA = { x: 27.0, z: -37.6, ry: PI / 2 };
  {
    const g = new T.Group(), mo = '#7950f2', mo2 = '#5f3dc4', osc = '#2b2140';
    g.add(at(rb(3.6, .4, 2.5, mo2, .12), 0, .2, 0), at(box(3.3, .06, 2.2, osc), 0, .41, 0), at(box(3.62, .1, .12, ORO), 0, .37, 1.26), at(box(1.2, .2, .5, mo2), 0, .1, 1.5));
    g.add(at(box(3.4, 3.0, .2, osc), 0, 1.9, -1.12), at(box(2.72, 1.76, .1, OSC), 0, 1.92, -1.0), at(pan('kara', 2.5, 1.56), 0, 1.92, -.94), at(rb(2.56, .84, .16, mo, .3), 0, 3.62, -1.08), at(rot('Karaoke'), 0, 3.62, -.99));
    for (const sx of [1, -1]) {
      const bo = tubo(.17, .17, .05, GRIS, 0, 10), bo2 = tubo(.09, .09, .05, GRIS, 0, 8); bo.rotation.x = bo2.rotation.x = PI / 2;
      g.add(at(rb(.56, 1.0, .5, OSC, .15), sx * 1.48, .92, -.58), at(bo, sx * 1.48, .8, -.32), at(bo2, sx * 1.48, 1.2, -.32), at(tubo(.06, .06, 3.1, GRIS, 0, 6), sx * 1.76, 1.95, -1.0), at(foco(.17, sx > 0 ? '#ff8fb1' : '#5dfcff', 2.2), sx * 1.76, 3.56, -.94));
    }
    // el pie de micrófono (a la altura de la boca de la que canta ahí)
    const boom = tubo(.025, .025, .26, GRIS, 0, 5); boom.rotation.x = -.9;
    g.add(at(tubo(.17, .2, .06, OSC, 0, 8), .5, .46, .76), at(tubo(.03, .03, 1.36, GRIS, 0, 5), .5, 1.17, .76), at(boom, .5, 1.9, .68), at(bola(.085, OSC), .5, 1.96, .59));
    pp(g, KARA.x, KARA.z, 2.3, { ry: KARA.ry }); { const q = medio(11, 3.0, 1, 3); ocupa(q.x, q.z, .45); }
  }
  // gente karaokeando: dos cantan en la tarima (se balancean y el brazo libre sube y baja) y abajo el público aplaude, baila y saluda con el celular
  {
    const kg = new T.Group(), yk = piso(KARA.x, KARA.z) - .03, mic = () => G(at(tubo(.032, .028, .2, OSC, 0, 6), 0, 0, 0), at(bola(.075, GRIS), 0, -.13, 0));
    kg.position.set(KARA.x, yk, KARA.z); kg.rotation.y = KARA.ry; vivo.add(kg);
    // (lx, lz) en la tarima, que mira a +x: lz > 1.3 ya es el piso de la plaza
    const pone = (p, lx, lz, ry) => { const wx = KARA.x + lz, wz = KARA.z - lx, abajo = lz > 1.3; p.position.set(lx, abajo ? piso(wx, wz) - .03 - yk : .44, lz); p.rotation.y = ry; kg.add(p); if (abajo) ocupa(wx, wz, .45); return p; };
    const c1 = pone(muneco({ vivo: 'brazo', suelto: 1, ropa: '#f06595', pant: '#27323f', pelo: '#15151a', piel: '#c98d62', largo: 1, bra: [[-2.2, .35], [-2.6, .5]], mano: mic() }), -.65, .55, .25);
    const c2 = pone(muneco({ vivo: 'brazo', suelto: 1, ropa: '#ffd43b', pant: '#3b5b8c', pelo: '#2b2118', piel: '#e3ad80', bra: [[-.35, -.12], [-2.8, .5]] }), .5, .2, 0);
    const a1 = pone(muneco({ vivo: 'brazos', ropa: '#3b9cf2', pant: '#27323f', pelo: '#4a2f1d', piel: '#f2c9a0', bra: [[-1.35, .5], [-1.35, -.5]] }), -1.05, 2.85, PI + .35);
    const a2 = pone(new T.Group(), .25, 3.3, PI); a2.add(funde(muneco({ ropa: '#39c06f', pant: '#555e6b', pelo: '#15151a', piel: '#9a6544', largo: 1, bra: [[-2.85, -.42], [-2.85, .42]] })));
    const tel = G(at(box(.1, .19, .03, OSC), 0, -.07, .03), at(box(.08, .15, .01, '#9fe0ff'), 0, -.07, .05));
    const a3 = pone(muneco({ vivo: 'brazo', ropa: '#ff8a3c', pant: '#3b5b8c', pelo: '#7a4a22', piel: '#e3ad80', bra: [[-2.9, -.3], [-.2, .1]], mano: tel }), 1.55, 2.55, PI - .4);
    const Y = [c1, c2, a1, a2, a3].map(p => p.position.y);
    vivos.push(t => {
      const b = t * 2.4, s = Math.sin(b);
      // la del micrófono en la mano: se balancea, gira un poco y sube y baja el brazo libre
      c1.rotation.z = .08 * s; c1.position.y = Y[0] + .03 * Math.abs(s); c1.rotation.y = .25 + .2 * Math.sin(t * .7);
      c1.brazo.rotation.set(-2.15 - .75 * (.5 + .5 * Math.sin(t * 1.3)), 0, .45 + .12 * Math.sin(b * 2));
      // la del pie de micrófono: se mece más suave y mueve la mano en lo alto de lado a lado
      c2.rotation.z = -.035 * s; c2.position.y = Y[1] + .02 * Math.abs(s);
      c2.brazo.rotation.set(-2.85, 0, .5 + .42 * Math.sin(b * .5));
      // el público: uno aplaude, otra salta con los brazos arriba y el otro saluda con el celular
      const ap = .5 + .5 * Math.sin(t * 13); a1.brazos[0].rotation.z = .42 + .32 * ap; a1.brazos[1].rotation.z = -.42 - .32 * ap; a1.position.y = Y[2] + .03 * Math.abs(Math.sin(t * 2.4));
      a2.position.y = Y[3] + .16 * Math.abs(Math.sin(b * 1.25)); a2.rotation.z = .09 * Math.sin(b * .625); a2.rotation.y = PI + .35 * Math.sin(t * 1.1);
      a3.brazo.rotation.set(-2.9, 0, -.3 - .35 * Math.sin(b * .5)); a3.position.y = Y[4] + .02 * Math.abs(s);
    });
  }
  // Level Up (el programa de Yorka): el aula donde la maestra da clase, la ventanilla de becas y las computadoras con videollamadas.
  // Con sus colores de verdad: negro y blanco con acentos azul eléctrico y verde lima, el logo grande y, en la azotea, el camino lima que sube
  // por los escalones blancos hasta la diana. En la pared del oeste, su mural
  const LU = { x: -21.6, z: -31.2 }, yLU = piso(LU.x, LU.z) - .03;
  {
    const g = new T.Group(), az = IND, W = 5.6, D = 3.4, H = 3.0, yt = .3 + H + .26;
    g.add(at(box(W + .4, .3, D + .5, LOSA), 0, .15, .05), at(box(W, .06, D, '#f1e3c4'), 0, .31, 0));
    g.add(at(box(W, H, .2, BL), 0, .3 + H / 2, -D / 2 + .1), at(box(.2, H, D, BL), -W / 2 + .1, .3 + H / 2, 0), at(box(.2, H, D, BL), W / 2 - .1, .3 + H / 2, 0), at(box(.16, H, D * .5, BL), .75, .3 + H / 2, -D * .25));
    g.add(at(box(W + .5, .26, D + .6, NEG), 0, .3 + H + .13, .05), at(box(W + .56, .07, D + .66, LIMA), 0, .3 + H + .02, .05), at(box(W + .1, .34, .2, NEG), 0, .3 + H - .17, D / 2 - .1));
    for (const x of [-W / 2 + .12, .75, W / 2 - .12]) g.add(at(box(.2, H, .2, az), x, .3 + H / 2, D / 2 - .1));
    // el logo grande: LEVEL en negro y UP en azul eléctrico (la U con su cabecita), en un letrero blanco con marco negro y franja lima
    g.add(at(rb(3.62, 1.08, .18, NEG, .25), -1.0, yt + .56, D / 2 - .05), at(marca('lvl', 3.4, .85), -1.0, yt + .58, D / 2 + .046));
    // en la azotea: escalones blancos sobre un zócalo negro, el camino lima que los sube y la diana de anillos lima
    const ze = D / 2 - .42, xe = 1.78;
    g.add(at(box(1.86, .12, .72, NEG), xe, yt + .06, ze));
    [.3, .6, .9].forEach((h, i) => g.add(at(box(.5, h, .5, BL), xe - .54 + i * .54, yt + .12 + h / 2, ze)));
    { const cam = new T.CatmullRomCurve3([[-.8, .2], [-.56, .36], [-.26, .6], [.08, .96], [.32, 1.26]].map(([px, py]) => new T.Vector3(xe + px, yt + py, ze + .31))), tb = M(new T.TubeGeometry(cam, 16, .075, 6), LIMA, BRI);
      const fin = cam.getPoint(1), tg = cam.getTangent(1), pu = cono(.16, .3, LIMA, BRI, 6); pu.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tg); g.add(tb, at(pu, fin.x + tg.x * .13, fin.y + tg.y * .13, fin.z)); }
    { const yd = yt + 1.64, aroD = tubo(.52, .52, .12, NEG, 0, 18); aroD.rotation.x = PI / 2; g.add(at(tubo(.045, .045, .4, NEG, 0, 6), xe + .54, yt + 1.06, ze), at(aroD, xe + .54, yd, ze), at(marca('diana', .47, 0, 1), xe + .54, yd, ze + .065)); }
    // el mural de la pared del oeste
    { const mu = G(at(box(.06, 2.66, 3.06, LIMA), 0, 0, 0), at(box(.04, 2.56, 2.96, NEG), -.03, 0, 0)), pm = marca('mural', 2.5, 2.5); pm.rotation.y = -PI / 2; mu.add(at(pm, -.055, 0, 0)); g.add(at(mu, -W / 2 - .03, .3 + H / 2 + .02, 0)); }
    // el aula: pizarrón, pupitres con alumnos de espaldas y la maestra (su brazo se mueve aparte)
    g.add(at(box(2.84, 1.46, .08, '#8a5a3a'), -1.0, 2.02, -D / 2 + .24), at(rot('pizarron'), -1.0, 2.02, -D / 2 + .29), at(box(2.84, .08, .16, '#8a5a3a'), -1.0, 1.26, -D / 2 + .3));
    [[-1.75, .05, '#ff8fb1', 1], [-.75, .05, '#ffd43b', 0], [.2, .05, '#bfe8e2', 1], [-1.25, 1.0, '#3dc1c9', 0], [-.25, 1.0, '#ff8a3c', 1]].forEach(([x, z, c, lg]) => {
      const a = muneco({ sent: 1, ropa: c, largo: lg, bra: [-.9, -.9] }); a.scale.setScalar(.8); a.rotation.y = PI;
      g.add(at(box(.66, .06, .42, C.madera), x, 1.0, z - .42), at(box(.06, .66, .06, OSC), x - .28, .67, z - .5), at(box(.06, .66, .06, OSC), x + .28, .67, z - .5), at(box(.42, .06, .4, TEAL), x, .78, z + .02), at(box(.06, .44, .06, OSC), x, .56, z + .02), at(a, x, .35, z));
    });
    // la oficina: ventanilla de becas al frente y, al fondo, las computadoras en videollamada
    g.add(at(rb(1.76, 1.05, .4, az, .1), 1.78, .86, D / 2 - .3), at(box(1.86, .06, .52, BL), 1.78, 1.41, D / 2 - .3), at(rb(1.66, .64, .1, NEG, .3), 1.78, 2.72, D / 2 - .14), at(rot('Becas'), 1.78, 2.72, D / 2 - .08));
    g.add(at(box(.3, .02, .4, '#ffffff'), 1.4, 1.45, D / 2 - .3), at(box(.3, .02, .4, '#ffffff'), 1.46, 1.47, D / 2 - .27), at(tubo(.07, .09, .08, ORO, BRI, 8), 2.3, 1.48, D / 2 - .25));
    const at0 = muneco({ ropa: IND, pant: '#27323f', pelo: '#4a2f1d', piel: '#e3ad80', bra: [-.7, -.7] }); g.add(at(at0, 1.9, .34, D / 2 - .95));
    g.add(at(box(1.74, .06, .5, C.madera), 1.78, 1.0, -D / 2 + .5), at(box(.06, .68, .44, OSC), 1.0, .66, -D / 2 + .5), at(box(.06, .68, .44, OSC), 2.56, .66, -D / 2 + .5), at(monitor('video', .76, .57), 1.36, 1.6, -D / 2 + .42), at(monitor('video2', .76, .57), 2.2, 1.6, -D / 2 + .42));
    for (const x of [1.36, 2.2]) g.add(at(box(.44, .03, .16, GRIS), x, 1.05, -D / 2 + .62));
    const ma = muneco({ ropa: TEAL, pant: '#27323f', pelo: '#2b2118', piel: '#e3ad80', largo: 1, bra: [.15, 0] }); ma.remove(ma.children[ma.children.length - 1]); ma.rotation.y = .7; g.add(at(ma, -2.3, .34, -.5));
    pp(g, LU.x, LU.z, 0, { y: yLU }); for (const dx of [-1.6, 1.6]) ocupa(LU.x + dx, LU.z, 2.1);
    const bz = new T.Group(), b0 = funde(G(at(tubo(.085, .08, .46, TEAL, 0, 6), 0, -.23, 0), at(bola(.1, '#e3ad80'), 0, -.47, 0), at(tubo(.02, .02, .6, C.madera2, 0, 5), 0, -.78, 0)), false); bz.add(b0);
    bz.position.set(LU.x - 2.3 + .39 * Math.cos(.7), yLU + .34 + 1.26, LU.z - .5 - .39 * Math.sin(.7)); bz.rotation.y = .7; vivo.add(bz); vivos.push(t => { b0.rotation.z = 2.05 + .22 * Math.sin(t * 1.5) + .06 * Math.sin(t * 4.1); });
    // el cartel "Tu CV" y la fila con su hoja en la mano
    const ca = G(at(box(.1, 1.2, .1, OSC), -.5, .6, 0), at(box(.1, 1.2, .1, OSC), .5, .6, 0), at(rb(1.5, 2.3, .12, NEG, .12), 0, 1.75, 0), at(box(1.3, .05, .03, LIMA), 0, 2.28, .07), at(rot('hoja', .92), 0, 1.5, .07), at(rot('Tu CV', .85), 0, 2.56, .07));
    pp(ca, LU.x - 2.35, LU.z + 2.75, .7, { ry: .3 });
    [[1.9, 2.5, '#ffd9a8', .05], [1.75, 3.35, '#cfe0ff', -.1], [2.05, 4.2, '#ffc9d6', .15]].forEach(([x, z, c, ry], i) => pp(muneco({ ropa: c, largo: i === 1, bra: [-1.2, 0], mano: hoja() }), LU.x + x, LU.z + z, .35, { ry: PI + ry }));
  }
  // la cancha de pádel: azul, con paredes de vidrio y su red (los jugadores y la pelota van más abajo)
  const PAD = { x: -15.0, z: -41.4, W: 7.6, D: 4.2 }, yPAD = piso(PAD.x, PAD.z) - .03;
  {
    const g = new T.Group(), W = PAD.W, D = PAD.D, vid = { sharp: 1, op: .3, noShadow: 1 }, cv = '#bfe9f7';
    g.add(at(box(W + .7, .3, D + .7, '#1c4f9c'), 0, .15, 0), at(box(W, .05, D, '#2f7fe0'), 0, .32, 0), at(box(W * .58, .02, .07, BL), 0, .355, 0));
    for (const sx of [1, -1]) g.add(at(box(.07, .02, D, BL), sx * W * .29, .355, 0));
    g.add(at(box(.05, .5, D - .1, '#27323f'), 0, .62, 0), at(box(.08, .09, D - .1, BL), 0, .9, 0), at(tubo(.06, .06, .75, OSC, 0, 6), 0, .68, D / 2 - .02), at(tubo(.06, .06, .75, OSC, 0, 6), 0, .68, -D / 2 + .02));
    for (const sx of [1, -1]) {
      g.add(at(K.box(.08, 1.7, f2(D), cv, vid), sx * W / 2, 1.2, 0), at(box(.1, .08, D, OSC), sx * W / 2, 2.07, 0));
      for (const sz of [1, -1]) g.add(at(K.box(1.9, 1.7, .08, cv, vid), sx * (W / 2 - .95), 1.2, sz * D / 2), at(tubo(.07, .07, 2.0, OSC, 0, 6), sx * W / 2, 1.3, sz * D / 2), at(tubo(.06, .06, 2.0, OSC, 0, 6), sx * (W / 2 - 1.9), 1.3, sz * D / 2));
    }
    for (const sz of [1, -1]) { g.add(at(box(W, .08, .1, OSC), 0, 2.07, sz * D / 2), at(box(W - 3.8, .035, .035, GRIS), 0, 1.2, sz * D / 2)); for (let i = -4; i <= 4; i++) g.add(at(box(.035, 1.7, .035, GRIS), i * .42, 1.2, sz * D / 2)); }
    // la pareja que espera en la red, el rótulo, la banca con las mochilas y dos reflectores
    const j1 = muneco({ ropa: '#ffd43b', pant: '#27323f', bra: [-1.3, -.4], mano: pala('#f0564f') }), j2 = muneco({ ropa: '#ff8fb1', pant: '#fffaf0', largo: 1, bra: [-1.3, -.4], mano: pala('#19b8a6') }); j1.rotation.y = PI / 2; j2.rotation.y = -PI / 2;
    g.add(at(j1, -1.0, .34, -1.05), at(j2, 1.0, .34, 1.05));
    const le = G(at(tubo(.06, .07, 2.3, OSC, 0, 6), 0, 1.15, 0), at(rb(2.34, .88, .12, '#1f6fd6', .3), 0, 2.62, 0), at(rot('Pádel', 1.4), 0, 2.62, .07)), l2 = rot('Pádel', 1.4); l2.rotation.y = PI; le.add(at(l2, 0, 2.62, -.07)); g.add(at(le, W / 2 + .55, .0, -D / 2 - .5)); ocupa(PAD.x + W / 2 + .55, PAD.z - D / 2 - .5, .4);
    g.add(at(banca('#1f6fd6'), -1.6, .0, D / 2 + .85), at(rb(.5, .34, .3, CORAL, .3), -2.1, .78, D / 2 + .85), at(rb(.44, .3, .3, TEAL, .3), -1.2, .76, D / 2 + .85), at(bola(.09, '#d8f24e'), -.7, .7, D / 2 + .8));
    for (const sx of [1, -1]) g.add(at(tubo(.07, .09, 3.6, OSC, 0, 6), sx * (W / 2 + .2), 1.8, D / 2 + .2), at(rb(.6, .2, .4, OSC, .3), sx * (W / 2 + .05), 3.6, D / 2 + .1), at(foco(.2, '#fff6d0', 2.2), sx * (W / 2 + .0), 3.48, D / 2 + .05));
    pp(g, PAD.x, PAD.z, 0, { y: yPAD }); for (const dx of [-2.7, 0, 2.7]) ocupa(PAD.x + dx, PAD.z, 2.3);
  }
  // el rincón del trading: escritorio con pantallas de velas, la silla, las tazas de café y el tablero grande
  const nTra = AR.find(n => n.sub === 'trading'), TRA = { x: 15.0, z: -43.4, ry: -2.6 }, yTRA = piso(TRA.x, TRA.z) - .03;
  const MONS = [[-.98, 1.42, -.1, .34, 'velas'], [0, 1.42, -.24, 0, 'velas2'], [.98, 1.42, -.1, -.34, 'velas'], [0, 2.1, -.3, 0, 'velas2']];
  {
    const g = new T.Group(), ne = '#27323f';
    g.add(at(box(3.1, .1, 2.5, ne), 0, .06, .4), at(box(2.8, .1, 2.2, '#3b5b8c'), 0, .07, .4));
    g.add(at(rb(2.7, .1, 1.0, C.madera, .3), 0, .82, 0), at(box(.5, .72, .8, C.madera2), -1.0, .43, 0), at(box(.08, .77, .8, C.madera2), 1.25, .41, 0), at(box(.4, .04, .04, GRIS), -1.0, .62, .41), at(box(.4, .04, .04, GRIS), -1.0, .36, .41), at(tubo(.04, .04, 1.3, OSC, 0, 5), 0, 1.5, -.38));
    MONS.forEach(([x, y, z, ry, k], i) => { const m = monitor(k); if (i === 3) { m.remove(m.children[3]); m.remove(m.children[2]); m.rotation.x = .1; } m.rotation.y = ry; g.add(at(m, x, y, z)); });
    g.add(at(box(.7, .03, .24, ne), 0, .89, .22), at(elip(.07, .04, .1, ne, 0, gB6), .55, .9, .25), at(taza('#f0564f'), -.62, .87, .28), at(taza(BL), -.95, .87, .12), at(taza(AMA), .95, .87, .3), at(box(.34, .02, .26, '#ffffff'), 1.02, .88, .02));
    for (let i = 0; i < 4; i++) g.add(at(tubo(.075, .06, .12, BL, 0, 6), 1.5, .16 + i * .06, .55)); const tc = tubo(.075, .06, .12, BL, 0, 6); tc.rotation.z = PI / 2; g.add(at(tc, 1.75, .19, .8), at(tubo(.11, .13, .4, '#c0392b', 0, 8), -1.5, .3, .5), at(tubo(.06, .11, .1, ne, 0, 8), -1.5, .55, .5));
    g.add(at(silla(ne), 0, .1, 1.08));
    const tr = muneco({ sent: 1, ropa: '#fffaf0', corbata: '#e03131', pant: ne, pelo: '#2b2118', piel: '#e3ad80', bra: [-1.25, -1.25] }); tr.rotation.y = PI; g.add(at(tr, 0, .1, 1.1));
    // el tablero grande (las velas van aparte: se mueven)
    const tb = G(at(box(.14, 1.2, .14, OSC), -1.0, .6, -.06), at(box(.14, 1.2, .14, OSC), 1.0, .6, -.06), at(box(2.8, 1.8, .14, VID3), 0, 2.0, -.06), at(box(2.6, 1.6, .03, '#0f1826'), 0, 2.0, .02)); tb.rotation.y = -.42; g.add(at(tb, 2.95, .1, -.2));
    g.add(at(tubo(.3, .24, .44, CORAL, 0, 8), -2.0, .3, -.3), at(mata(.44), -2.0, .82, -.3), at(mata(.3, '#6fcf7c'), -1.85, 1.2, -.25));
    pp(g, TRA.x, TRA.z, 0, { y: yTRA, ry: TRA.ry }); ocupa(TRA.x, TRA.z, 1.7); ocupa(TRA.x - 2.3, TRA.z + 1.4, 1.5);
  }
  // arco de bienvenida, arriba de la escalera que viene del valle
  {
    const e = tab.E[tab.S2[tab.S2.length - 1].id + '>' + AR[0].id];
    if (e) {
      const p = e.pts[6], a = e.pts[5], b = e.pts[7], dir = Math.atan2(b.x - a.x, b.z - a.z), g = new T.Group(), txt = 'Bienvenidos a La Altura\n4.000 msnm', t2 = rot(txt); t2.rotation.y = PI;
      for (const sx of [1, -1]) g.add(at(tubo(.2, .24, 6.6, BL, 0, 10), sx * 2.5, 2.3, 0), at(tubo(.44, .52, .5, TEAL, 0, 10), sx * 2.5, .05, 0), at(tubo(.3, .3, .2, TEAL, 0, 10), sx * 2.5, 3.6, 0), at(bola(.3, ORO, BRI), sx * 2.5, 5.75, 0));
      g.add(at(rb(5.4, 1.56, .26, TEAL, .2), 0, 4.6, 0), at(box(5.0, .12, .34, BL), 0, 3.78, 0), at(rot(txt), 0, 4.6, .135), at(t2, 0, 4.6, -.135));
      // el Illimani de remate
      const m1 = cono(.62, .8, '#9d96bd', 0, 6), m2 = cono(.42, .56, '#8780aa', 0, 6), m3 = cono(.5, .64, '#9d96bd', 0, 6); g.add(at(m1, 0, 5.76, 0), at(cono(.3, .4, '#ffffff', 0, 6), 0, 5.97, 0), at(m2, -.7, 5.64, 0), at(cono(.2, .26, '#ffffff', 0, 6), -.7, 5.79, 0), at(m3, .72, 5.68, 0), at(cono(.24, .3, '#ffffff', 0, 6), .72, 5.85, 0));
      pon(g, p.x, p.z, 0, { y: p.y, ry: dir });
      for (const sx of [1, -1]) ocupa(p.x + Math.cos(dir) * sx * 2.5, p.z - Math.sin(dir) * sx * 2.5, .6);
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
    // la altura sale de los mismos tramos del cable dibujado, con las esquinas redondeadas
    const yLin = q => { let i = 1; while (i < SS.length - 1 && q > SS[i]) i++; const a = SS[i - 1], b = SS[i]; return yCable(a) + (yCable(b) - yCable(a)) * cl((q - a) / (b - a), 0, 1); }, yCab = q => (yLin(q - .7) + yLin(q) * 2 + yLin(q + .7)) / 4;
    const mueve = (u, o) => {
      let x, z, y, dx, dz;
      if (u < Lc) { const q = en(u); x = q.x + nx * RW; z = q.z + nz * RW; y = yCab(u); dx = ux; dz = uz; }
      else if (u < Lc + semi) { const a = (u - Lc) / RW, c = Math.cos(a), s = Math.sin(a); x = WW.x + nx * RW * c + ux * RW * s; z = WW.z + nz * RW * c + uz * RW * s; y = yW; dx = -nx * s + ux * c; dz = -nz * s + uz * c; }
      else if (u < Lc * 2 + semi) { const sq = Lc - (u - Lc - semi), q = en(sq); x = q.x - nx * RW; z = q.z - nz * RW; y = yCab(sq); dx = -ux; dz = -uz; }
      else { const a = (u - Lc * 2 - semi) / RW, c = Math.cos(a), s = Math.sin(a); x = WE.x - nx * RW * c - ux * RW * s; z = WE.z - nz * RW * c - uz * RW * s; y = yE; dx = nx * s - ux * c; dz = nz * s - uz * c; }
      o.position.set(x, y, z); o.rotation.y = Math.atan2(dx, dz);
    };
    // van despacio dentro de las estaciones y sueltas por el cable (repartidas para que siempre haya alguna en camino)
    const ritmo = u => { const q = u < Lc ? u : u < Lc + semi ? -1 : u < Lc * 2 + semi ? u - Lc - semi : -1; return q < 0 ? .3 : .3 + .7 * suave(cl((Math.min(q, Lc - q) - .6) / 5.5, 0, 1)); };
    { let tt = 0; const ts = [0]; for (let u = 0; u < vuelta; u += .1) { tt += .1 / ritmo(u + .05); ts.push(tt); } cols.forEach((c, i) => { const q = tt * i / cols.length; let k = 0; while (ts[k + 1] < q) k++; cabs[i] = k * .1; }); }
    let marcha = 1, enParo = false, giro = 0;
    vivos.push((t, dt) => {
      dt = Math.min(.1, dt || .016); marcha += ((enParo ? 0 : 1) - marcha) * Math.min(1, dt * 1.5); if (enParo && marcha < .004) marcha = 0;
      cabs.forEach((u, i) => { u = cabs[i] = (u + 2.9 * ritmo(u) * marcha * dt) % vuelta; mueve(u, ob); ob.rotation.z = (.045 + .05 * (1 - marcha)) * Math.sin(t * 1.7 + i * 1.9); ob.updateMatrix(); imCab.setMatrixAt(i, ob.matrix); });
      imCab.instanceMatrix.needsUpdate = true; giro -= 2.2 * marcha * dt; ruedas[0].rotation.y = giro; ruedas[1].rotation.y = giro;
    });
    // paro: las cabinas se quedan quietas y en cada estación cuelga una pancarta
    const pancartas = new T.Group();
    [[OE, 1], [OW, -1]].forEach(([O, sg]) => {
      const e = new T.Group(), lona = k => G(at(box(2.9 * k + .2, 1.0 * k + .16, .05, '#e03131'), 0, 0, -.03), rot('PARO', k), at(tubo(.02, .02, .5, OSC, 0, 4), -1.3 * k, .5 * k + .25, -.03), at(tubo(.02, .02, .5, OSC, 0, 4), 1.3 * k, .5 * k + .25, -.03));
      const a = lona(1.25), b = lona(.8), c = lona(1.2), sx = sg > 0 ? 1 : -1; a.rotation.y = PI; c.rotation.y = sx * PI / 2; e.add(at(a, 0, 2.95, -3.36), at(b, 0, 5.5, 3.64), at(c, sx * 2.68, 3.45, 0)); e.position.set(O.x, piso(O.x, O.z) - .05, O.z); e.rotation.y = Math.atan2(ux * sg, uz * sg); pancartas.add(e);
    });
    const paro = funde(pancartas, false); paro.visible = false; paro.userData.siempre = true; vivo.add(paro);
    ctx.estado('paro', v => { enParo = !!v; paro.visible = enParo; });
    return { OE, OW, aros };
  })();
  // camino de losas y letrero de cada parada
  AR.filter(n => n.tipo === 'teleferico' || n.estacion).forEach(n => {
    const k = Math.hypot(n.x - TELE.OW.x, n.z - TELE.OW.z) < Math.hypot(n.x - TELE.OE.x, n.z - TELE.OE.z) ? 1 : 0, O = k ? TELE.OW : TELE.OE, q = sitio(n, 3.3, 3.0, k ? [-1.7, 1.7, -2.6, 2.6, 0] : [1.7, -1.7, 2.6, -2.6, 0]);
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
    const lib = libre(q.x, q.z, .7), ax = lib ? q.x : 29.3, az = lib ? q.z : -28.6; if (lib || libre(ax, az, .5)) pp(g, ax, az, .6, { ry: lib ? q.ang : .9 });
  });
  // el zorro ladrón: asoma detrás de un buzón con su costal de monedas
  {
    const n = AR.find(q => q.tipo === 'robo'), q = lado(n, 3.5, 1, .4), y0 = piso(q.x, q.z), c = '#e8793a', c2 = '#fff3e0', os = '#2b2530', g = new T.Group();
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
  const CANCHA = (() => { let mej = null, mej0 = null; for (let x = -70; x <= -52; x += 2) for (let z = -52; z <= -30; z += 2) { let a = 1e9, b = -1e9; for (const dx of [-4.5, 0, 4.5]) for (const dz of [-2.8, 0, 2.8]) { const h = alto(x + dx, z + dz); a = Math.min(a, h); b = Math.max(b, h); } if (ter.bio(x, z) !== 6) continue; const it = { x, z, d: b - a, y: b }; if (!mej0 || it.d < mej0.d) mej0 = it; if (!cercaMina(x, z, 6.5) && (!mej || it.d < mej.d)) mej = it; } return mej || mej0; })();
  const nDer = [...AR, ...(tab.MI || [])].find(n => n.sub === 'socavon' || n.sub === 'derrumbe'), enMina = MI.includes(nDer), qDer = (() => {
    if (enMina) { let m = null; for (const r of [6.2, 7.0, 5.6]) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, x = nDer.x + Math.sin(a) * r, z = nDer.z + Math.cos(a) * r, h = alto(x, z), cx = x - CANCHA.x, cz = z - CANCHA.z; if (dDe(MIP, x, z) > 5.2 && Math.hypot(x - BOCA.x, z - BOCA.z) > BOCA.r + 3 && !(Math.abs(cx) < 7.6 && cz > -5.9 && cz < 7.8) && (!m || h > m.y)) m = { x, z, y: h, ang: Math.atan2(nDer.x - x, nDer.z - z) }; } if (m) return m; }
    let q = lado(nDer, 5.4, -1); for (const d of [6.2, 5.8, 5.4, 5.0]) { q = lado(nDer, d, -1); if (alto(q.x, q.z) > nDer.y - 1.2) break; } return q; })();
  {
    const g = new T.Group(), c = '#b9a48a', c2 = '#9d8a74';
    g.add(at(elip(2.3, 2.6, 1.9, c), 0, 1.2, 0), at(elip(1.5, 1.9, 1.4, c2), 1.3, .7, .5), at(elip(1.3, 2.4, 1.2, c2), -1.2, 1.6, -.3), at(elip(.95, .8, .9, c, 0, gB8), .2, 3.9, .1), at(elip(.7, .6, .65, c2, 0, gB8), -.9, 4.2, .2), at(elip(.55, .5, .5, c, 0, gB8), .9, 3.2, .7));
    pon(g, qDer.x, qDer.z, 2.4, { hunde: 1.3, ry: qDer.ang });
    // aviso de piedras y conos
    const a = enMina ? lado(nDer, 3.2, -1, -2.0) : sitio(nDer, 3.4, 3.0, [-2.2, 2.2, -3, 3]) || lado(nDer, 4, 1, 0), av = G(at(tubo(.08, .1, 1.5, OSC, 0, 6), 0, .75, 0), at(M(new T.CylinderGeometry(.75, .75, .1, 3).rotateX(PI / 2), AMA), 0, 1.9, 0), at(bola(.14, OSC), -.12, 1.72, .08), at(bola(.1, OSC), .18, 1.66, .08), at(bola(.08, OSC), .05, 2.0, .08));
    pon(av, a.x, a.z, .4, { ry: a.ang, y: (enMina ? alto(a.x, a.z) : piso(a.x, a.z)) - .03 });
    for (const k of [-1, 1]) { const b = enMina ? lado(nDer, 2.7, -1, k > 0 ? -.4 : -3.5) : lado(nDer, 2.9, -1, k * 2.4); pon(G(at(cono(.26, .7, '#ff8a3c'), 0, .4, 0), at(box(.6, .06, .6, '#ff8a3c'), 0, .03, 0), at(tubo(.2, .23, .12, BL), 0, .36, 0)), b.x, b.z, .3, { y: enMina ? alto(b.x, b.z) - .02 : nDer.y + SUBE - .12 }); }
  }

  /* ---------- plazuelas de las estrellas, bienvenida, feria y mirador ---------- */
  A.filter(n => n.plaza).forEach(n => {   // las plazuelas donde se posa la estrella viajera
    for (const [d, ad] of [[3.6, -2.3], [3.6, 2.3], [5.0, 0]]) {
      const q = lado(n, d, 1, ad); if (!libre(q.x, q.z, .8)) continue;
      pp(G(at(rb(1.5, .6, 1.5, BL, .2), 0, .3, 0), at(box(1.2, .1, 1.2, '#7a4f2e'), 0, .6, 0), at(mata(.5), 0, 1.0, 0), at(bola(.2, AMA), .3, 1.3, .2), at(bola(.2, CORAL), -.3, 1.25, -.1), at(bola(.18, '#ffffff'), 0, 1.4, -.25)), q.x, q.z, .9, { ry: q.ang });
    }
    const s = lado(n, 2.9, 1, 0), est = M(ctx.estrellaGeo(.5, .06), ORO, BRI); est.rotation.x = -PI / 2; if (libre(s.x, s.z, .4)) pp(est, s.x, s.z, 0, { y: piso(s.x, s.z) + .05 });
  });
  { const q = sitio(A[0], 4.0, 3.1, [1.5, -1.5, 2.5, -2.5]); if (q) pp(letrero('LA ALTURA', TEAL, 2.5), q.x, q.z, .5, { ry: q.ang }); }
  // feria en la orilla oeste, frente al barrio
  [[-38.5, -42.2, '#f06595', 0], [-38.6, -37.8, '#c0392b', 1]].forEach(([x, z, c, lasa]) => {
    if (ter.bio(x, z) !== 3 || dCam(x, z) <= 5.2) return;
    const p = puesto(c);
    if (lasa) {
      while (p.children.length > 12) p.remove(p.children[12]);
      const r2 = rot('Lasaña y tiramisú'); r2.rotation.y = PI;
      p.add(at(box(.06, .6, .06, OSC), -1.3, 3.0, .75), at(box(.06, .6, .06, OSC), 1.3, 3.0, .75), at(rb(3.2, .7, .1, '#c0392b', .3), 0, 3.3, .75), at(rot('Lasaña y tiramisú'), 0, 3.3, .81), at(r2, 0, 3.3, .69));
      // la fuente de lasaña (con una porción servida) y el tiramisú por capas
      p.add(at(rb(.96, .12, .66, '#8a93a3', .2), -.72, 1.11, .08), at(box(.84, .14, .54, '#e8590c'), -.72, 1.2, .08), at(box(.84, .04, .54, '#ffd43b'), -.72, 1.29, .08), at(bola(.05, '#2f9e44'), -.9, 1.32, .1), at(bola(.05, '#2f9e44'), -.6, 1.32, -.02), at(bola(.05, '#2f9e44'), -.45, 1.32, .2));
      p.add(at(tubo(.22, .22, .03, BL, 0, 10), -.02, 1.07, .38), at(box(.22, .07, .2, '#e8590c'), -.02, 1.12, .38), at(box(.22, .03, .2, '#ffd43b'), -.02, 1.17, .38));
      p.add(at(rb(.74, .08, .52, BL, .2), .78, 1.09, .08), at(box(.64, .09, .42, '#6b4424'), .78, 1.17, .08), at(box(.64, .09, .42, '#fff3d6'), .78, 1.26, .08), at(box(.64, .03, .42, '#4a2f1d'), .78, 1.32, .08));
      p.add(at(muneco({ ropa: '#ffffff', pant: '#27323f', piel: '#e3ad80', pelo: '#2b2118', bra: [-.9, -.9], extra: cu => cu.add(at(tubo(.26, .24, .3, '#ffffff', 0, 8), 0, 2.02, 0), at(elip(.33, .17, .33, '#ffffff', 0, gB8), 0, 2.22, 0), at(box(.5, .5, .04, '#c0392b'), 0, .95, .21)) }), 0, 0, -1.05));
    } else p.add(at(muneco({ falda: '#7950f2', ropa: '#fff3d6', pelo: '#15151a', piel: '#c98d62', sombrero: 'bombin', bra: [-.8, 0], extra: cu => cu.add(at(box(.62, .1, .42, '#e64980'), 0, 1.32, -.02), at(box(.05, .5, .05, '#15151a'), .2, 1.3, -.22), at(box(.05, .5, .05, '#15151a'), -.2, 1.3, -.22)) }), .3, 0, -1.05));
    pon(p, x, z, 2.0, { ry: PI / 2 });
    pon(G(at(tubo(.42, .42, 1.0, C.madera2), 0, .5, 0), at(box(.8, .8, .8, C.madera), .9, .4, .2), at(mata(.3, '#f0564f'), .9, 1.0, .2)), x + .3, z + 2.3, .8);
  });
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
  const ESC = [-33.5, -44.5, -56];   // escalinatas (a lo largo de x)
  {
    const tipos = [[], [], []], tintes = ['#ffffff', '#ffe9dc', '#f3d9cc', '#fff3e0', '#ecd0c0'];
    for (let x = -86; x <= -37.5; x += 2.5) for (let z = -66; z <= -25; z += 2.5) {
      const px = x + rr(-.4, .4), pz = z + rr(-.4, .4), h = alto(px, pz), b = ter.bio(px, pz);
      if (!(b === 6 || b === 1) || h < 3.2 || h > 31 || ter.pend(px, pz) > .34 || KIT.noise(px * .09, 3, pz * .09) < -.5) continue;
      if (ESC.some(e => Math.abs(pz - e) < 1.7) || Math.hypot(px - CANCHA.x, (pz - CANCHA.z) * 1.5) < 7.4 || !libre(px, pz, .3)) continue;
      const gx = alto(px + 1, pz) - alto(px - 1, pz), gz = alto(px, pz + 1) - alto(px, pz - 1), ry = (Math.hypot(gx, gz) > .12 ? Math.atan2(-gx, -gz) : PI / 2) + rr(-.2, .2);
      const hs = [alto(px + 1.2, pz + 1.2), alto(px - 1.2, pz + 1.2), alto(px + 1.2, pz - 1.2), alto(px - 1.2, pz - 1.2)], y = Math.max(h - .15, Math.max(...hs) - 1.15); if (y - Math.min(...hs) > 3.4) continue;
      const tp = tipos[Math.floor(rnd() * 3)], it = { x: px, y, z: pz, ry, sx: rr(.92, 1.18), sy: rr(.9, 1.25), c: pick(tintes) }; if (!cercaMina(px, pz, 3.8) && !dentroMina(px, pz) && Math.hypot(px - qDer.x, pz - qDer.z) > 3.6) tp.push(it); ocupa(px, pz, 1.5);
    }
    [geoCasa(1, null, '#3b6fd6', false), geoCasa(2, '#3cc0b0', '#2b2530', true), geoCasa(3, '#f7b2c4', null, true)].forEach((g, i) => mete(MV.monteS, g, tipos[i]));
    // escalinatas con barandal amarillo
    const pel = [], gPel = junta([[bx(1.9, .3, .85, 0, .05, 0), '#efe2c8'], [bx(.1, .8, .1, .95, .5, 0), AMA]]);
    for (const z of ESC) for (let x = -47; x >= -80; x -= .8) { const h = alto(x, z), b = ter.bio(x, z); if (z === -44.5 && x > -61.5) continue; if ((b === 6 || b === 1) && h > 3 && h < 31 && ter.pend(x, z) < .5 && !cercaMina(x, z, 2.7) && Math.hypot(x - qDer.x, z - qDer.z) > 3.3) pel.push({ x, y: h, z, ry: PI / 2 }); }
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
    riega({ n: 135, caja: () => rnd() < .72 ? [rr(-98, -44), rr(-100, -22)] : [rr(-48, -3), rr(-58, -24)], geo: gPino, colores: ['#ffffff', '#e4ffe9', '#f3ffe6', '#d8f2e0'], bio: [6, 1], y0: 1.6, y1: 33, pend: .36, escala: [.8, 1.5], sombra: 1, libre: 1.6, ocupa: .9, camino: .3, quita: (x, z) => cercaMina(x, z, 4.8), si: (x, z, y) => ter.bio(x, z) === 6 ? y > 11 : y < 11 && x > -50 });
    // paja brava
    const gPaja = junta([0, 1, 2].map(i => { const c = new T.ConeGeometry(.17, .9, 3, 1, true); c.rotateZ((i - 1) * .34); c.translate((i - 1) * .18, .42, (i % 2) * .14); return [c, '#ffffff']; }));
    tapiz({ n: 420, caja: [-98, -30, -100, -22], geo: gPaja, mat: mVC, colores: ['#e3c66a', '#d1b158', '#efd98a', '#c9c06a'], bio: [6], y0: 11, y1: 38, pend: .4, escala: [.8, 1.6], libre: 1.2 });
    // rocas, hielo y montones de nieve
    const gRoca = new T.IcosahedronGeometry(1, 0); gRoca.scale(1, .7, .9);
    riega({ n: 46, caja: [-98, -32, -100, -22], geo: junta([[gRoca, '#ffffff']]), colores: ['#a59fbf', '#8f89a8', '#b9b3cf', '#c9c2b4'], bio: [6], y0: 11, y1: 44, pend: .6, escala: [.6, 1.7], dy: -.1, sombra: 1, libre: 1.4, camino: 2, quita: (x, z) => cercaMina(x, z, 2.8) });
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

    /* ---------- la mina de plata: Minas Sinchi (ahí trabaja Yorka) ---------- */
    // la bocamina entra al cerro con su marco de madera; rieles, vagonetas, faroles, mineros con casco y una llama cargada
    {
      const X = BOCA.x, Z = BOCA.z - 5.3, Y = BOCA.y - .02, ro = ['#a59fbf', '#8f89a8', '#b9b3cf'], mad = '#9a6a3c', mad2 = '#6b4424', fie = '#5c6470', pl = '#dfe6f0', pl2 = '#c3ccd9', g = new T.Group();
      // el túnel es una caja oscura (lo que entra deja de verse) y la roca la abraza
      g.add(at(box(2.5, 2.7, 3.4, '#17131c'), 0, 1.35, -1.85), at(elip(1.5, 2.3, 1.7, ro[0]), -2.35, 1.4, -1.0), at(elip(1.5, 2.1, 1.7, ro[1]), 2.35, 1.3, -1.0), at(elip(3.0, 1.3, 1.9, ro[2]), 0, 3.55, -1.25), at(elip(1.2, .8, 1.0, ro[1], 0, gB8), 1.7, 4.3, -1.6), at(elip(1.0, .8, .9, ro[1], 0, gB8), -3.4, .45, .2), at(elip(.8, .6, .7, ro[0], 0, gB8), 3.5, .35, .3));
      // dos marcos de madera, el techo de tablas y el letrero
      for (const z of [.02, .62]) { for (const sx of [1, -1]) { const p = box(.26, 2.75, .26, mad); p.rotation.z = sx * .05; g.add(at(p, sx * 1.3, 1.37, z)); } g.add(at(box(3.2, .3, .32, mad2), 0, 2.85, z)); }
      for (let i = 0; i < 5; i++) g.add(at(box(.5, .08, .9, i % 2 ? mad : mad2), -1.04 + i * .52, 2.66, .32));
      g.add(at(box(.1, .5, .1, mad2), -1.25, 3.2, .7), at(box(.1, .5, .1, mad2), 1.25, 3.2, .7), at(rb(3.86, .86, .12, '#3a2a1c', .3), 0, 3.6, .74), at(marca('sinchi', 3.66, .732), 0, 3.6, .805));
      // faroles colgados del marco
      for (const sx of [1, -1]) g.add(at(box(.5, .06, .06, mad2), sx * 1.62, 2.5, .64), at(box(.03, .26, .03, OSC), sx * 1.8, 2.36, .64), at(box(.22, .3, .22, OSC), sx * 1.8, 2.1, .64), at(foco(.14, '#ffd88a', 2.6), sx * 1.8, 2.1, .64));
      // rieles con durmientes y el tope
      for (const sx of [1, -1]) g.add(at(box(.07, .09, 10.4, fie), sx * .34, .07, 1.9));
      for (let z = .25; z < 7; z += .62) g.add(at(box(1.05, .06, .2, mad2), 0, .03, z));
      g.add(at(box(1.1, .16, .16, mad), 0, .52, 7.2), at(box(.14, .6, .14, mad2), -.45, .3, 7.2), at(box(.14, .6, .14, mad2), .45, .3, 7.2), at(box(.3, .17, .17, '#e03131'), 0, .52, 7.2));
      pon(g, X, Z, 0, { y: Y }); ocupa(X, Z - .8, 3.6); for (const z of [2, 4, 6]) ocupa(X, Z + z, .9);
      // vagonetas: una quieta, llena de mineral, y otra que sale cargada, descarga y vuelve a entrar
      const vagon = () => { const v = G(at(box(1.0, .5, 1.3, fie), 0, .62, 0), at(box(1.12, .08, 1.42, '#3f4650'), 0, .9, 0), at(box(.9, .1, 1.1, '#3f4650'), 0, .34, 0)); for (const sx of [1, -1]) for (const sz of [1, -1]) { const w = tubo(.17, .17, .08, OSC, 0, 8); w.rotation.z = PI / 2; v.add(at(w, sx * .42, .19, sz * .4)); } return v; };
      const mena = () => { const m = G(at(elip(.44, .26, .58, pl2, BRI, gB8), 0, .93, 0)); for (let i = 0; i < 6; i++) m.add(at(elip(.15, .12, .14, i % 2 ? pl : '#aeb9c9', BRI, gB6), -.25 + (i % 3) * .25, 1.1 + (i % 2) * .05, -.3 + Math.floor(i / 3) * .5 + (i % 2) * .1)); return m; };
      const quieta = G(vagon(), mena()); pon(quieta, X + 2.4, Z + 3.9, .9, { y: Y, ry: .55 });
      const pila = new T.Group(); for (let i = 0; i < 9; i++) pila.add(at(elip(.26 + azar(i) * .2, .2 + azar(i + 3) * .12, .24 + azar(i + 5) * .16, i % 3 ? pl2 : pl, BRI, gB6), (azar(i + 11) - .5) * 1.3, .14 + (i > 5 ? .28 : 0), (azar(i + 17) - .5) * 1.0)); pon(pila, X + 1.9, Z + 2.1, .8, { y: Y });
      pon(G(at(box(.7, .6, .7, C.madera), 0, .3, 0), at(box(.56, .5, .56, C.madera2), .1, .85, .05), at(tubo(.3, .3, .8, mad2, 0, 8), .95, .4, .2)), X - 2.7, Z + 1.2, .9, { y: Y });
      const farolMina = () => G(at(tubo(.05, .07, 1.6, mad2, 0, 6), 0, .8, 0), at(box(.5, .06, .06, mad2), .2, 1.56, 0), at(box(.02, .16, .02, OSC), .42, 1.46, 0), at(box(.2, .26, .2, OSC), .42, 1.26, 0), at(foco(.13, '#ffd88a', 2.6), .42, 1.26, 0));
      pon(farolMina(), X + 1.3, Z + 6.7, .3, { y: Y, ry: 2.4 }); pon(farolMina(), X - 2.4, Z + 8.4, .3, { ry: -.9 });
      const car = new T.Group(), carga = funde(mena(), false); car.add(funde(vagon()), carga); car.position.set(X, Y + .02, Z - 2.5); vivo.add(car);
      vivos.push(t => { const c = t % 15, u = c < 4.2 ? suave(c / 4.2) : c < 7.6 ? 1 : c < 11.8 ? 1 - suave((c - 7.6) / 4.2) : 0; car.position.z = Z - 2.5 + u * 8.7; car.rotation.z = u > 0 && u < 1 ? .015 * Math.sin(t * 17) : 0; carga.visible = c < 6.4; carga.scale.setScalar(cl((6.4 - c) / .5, .01, 1)); });
      // la llama cargada de costales y mineral
      const ll = llama('#fffaf0', '#f1dcb8'); ll.add(at(elip(.3, .36, .44, '#c9a877', 0, gB8), .62, 1.2, -.05), at(elip(.3, .36, .44, '#b08d5c', 0, gB8), -.62, 1.2, -.05), at(rb(.8, .3, 1.0, '#8a4b2a', .3), 0, 1.78, -.05), at(elip(.2, .14, .2, pl, BRI, gB6), .12, 2.0, .15), at(elip(.18, .13, .17, pl2, BRI, gB6), -.15, 1.99, -.2), at(box(1.3, .05, .08, mad2), 0, 1.66, .2), at(box(1.3, .05, .08, mad2), 0, 1.66, -.3));
      pon(ll, X - 3.6, Z + 3.2, 1.0, { y: Y, ry: 1.25 });
      // mineros de juguete: casco con lámpara y el pico en la mano
      const pico = () => { const p = G(at(tubo(.03, .03, .95, mad, 0, 5), 0, .3, 0), at(box(.62, .07, .08, '#8a93a3'), 0, .74, 0), at(box(.16, .06, .07, '#8a93a3'), -.36, .7, 0), at(box(.16, .06, .07, '#8a93a3'), .36, .7, 0)); p.rotation.x = 1.1; return p; };
      ctx.gente([[X - 1.4, Z + 2.2], [X - 2.1, Z + 4.2], [X - 2.4, Z + 6.4], [X - 1.7, Z + 7.8], [X - 1.1, Z + 6.8], [X - 1.2, Z + 3.8]], { n: 2, vel: .75, cerrada: true, pausa: 3, hacer: i => muneco({ vivo: 1, sombrero: 'casco', ropa: i ? '#c0392b' : '#3b5b8c', pant: '#4a4038', piel: PIEL[1 + i], pelo: '#15151a', bra: [-1.1, 0], mano: pico() }) });
      // la roca de la veta, a un lado de la bocamina
      const VX = X + 3.7, VZ = Z + 1.3, VY = alto(VX, VZ) - .3, VR = -.45, vr = new T.Group(), VP = [[-.95, 2.25], [-.4, 1.8], [-.62, 1.32], [.02, 1.02], [-.12, .62], [.55, .36]], segs = [];
      vr.add(at(rb(3.0, 2.8, 1.3, ro[1], .5), 0, 1.3, 0), at(elip(1.1, .9, 1.0, ro[0], 0, gB8), -1.5, .5, .3), at(elip(1.2, 1.0, 1.0, ro[2], 0, gB8), 1.3, 2.6, -.2), at(elip(.9, .7, .8, ro[0], 0, gB8), 1.6, .4, .4), at(elip(1.3, .8, 1.0, ro[2], 0, gB8), -.6, 2.9, -.3));
      for (let i = 1; i < VP.length; i++) { const a = VP[i - 1], b = VP[i], dx = b[0] - a[0], dy = b[1] - a[1]; segs.push([Math.hypot(dx, dy), Math.atan2(dy, dx), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
      for (const [L, an, x, y] of segs) { const q = box(L + .1, .15, .08, pl, BRI); q.rotation.z = an; vr.add(at(q, x, y, .66)); }
      for (const [x, y] of [[-.2, 1.55], [.35, .8], [-.85, 1.0], [.6, 1.7]]) vr.add(at(elip(.09, .09, .05, pl, BRI, gB6), x, y, .66));
      pon(vr, VX, VZ, 0, { y: VY, ry: VR }); ocupa(VX, VZ, 1.9);
      const mBr = new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#bfe6ff', emissiveIntensity: 2, transparent: true, opacity: 0, depthWrite: false });
      const brillo = new T.Mesh(junta(segs.map(([L, an, x, y]) => [new T.BoxGeometry(L + .16, .26, .05).rotateZ(an).translate(x, y, .74), '#ffffff'])), mBr); brillo.position.set(VX, VY, VZ); brillo.rotation.y = VR; brillo.visible = false; brillo.castShadow = false; brillo.userData.siempre = true; vivo.add(brillo);
      const aMundo = (x, y, z = .8) => [VX + Math.cos(VR) * x + Math.sin(VR) * z, VY + y, VZ - Math.sin(VR) * x + Math.cos(VR) * z];
      // veta: brilla la veta en la roca y saltan pepitas de plata y monedas hasta la casilla
      const NP = 10, NM = 7, pep = new T.InstancedMesh(new T.IcosahedronGeometry(.15, 0), K.mat(pl, BRI), NP), mon = new T.InstancedMesh(new T.CylinderGeometry(.2, .2, .06, 10), K.mat(ORO, BRI), NM), chi = new T.InstancedMesh(new T.OctahedronGeometry(.16, 0), new T.MeshBasicMaterial({ color: '#eaf6ff' }), 8), o = new T.Object3D();
      for (const m of [pep, mon, chi]) { m.visible = false; m.frustumCulled = false; m.castShadow = m !== chi; m.userData.siempre = true; vivo.add(m); }
      ctx.efecto('veta', n => {
        const DUR = 2.6, suelo = n.y + .34, gr = 13; brillo.visible = pep.visible = mon.visible = chi.visible = true;
        const salta = (im, N, q, base) => {
          for (let i = 0; i < N; i++) {
            const a = azar(i + base), b = azar(i * 3 + base + 7), c = azar(i * 5 + base + 13), t = q - .4 - i * (.6 / N), v = VP[Math.floor(a * VP.length) % VP.length], [x0, y0, z0] = aMundo(v[0], v[1]);
            const an = b * TAU, r = 1.0 + c * .9, x1 = n.x + Math.sin(an) * r, z1 = n.z + Math.cos(an) * r, tf = .75 + c * .3, vy = (suelo - y0 + .5 * gr * tf * tf) / tf, fin = cl((DUR - .05 - q) / .35, 0, 1);
            if (t <= 0) { o.position.set(x0, y0, z0); o.scale.setScalar(.001); }
            else { const tt = Math.min(t, tf), u = tt / tf; o.position.set(x0 + (x1 - x0) * u, t < tf ? y0 + vy * tt - .5 * gr * tt * tt : suelo + .05 + Math.abs(Math.sin((t - tf) * 10)) * .14 * Math.max(0, 1 - (t - tf) * 2.4), z0 + (z1 - z0) * u); o.rotation.set(t < tf ? t * (5 + a * 6) : (im === mon ? 0 : a * 3), a * 6 + t * 3, t < tf ? t * (3 + b * 5) : 0); o.scale.setScalar(Math.min(1, t * 7) * fin * (.8 + c * .5) + .001); }
            o.updateMatrix(); im.setMatrixAt(i, o.matrix);
          }
          im.instanceMatrix.needsUpdate = true;
        };
        return lanza('veta', DUR, q => {
          const f = cl(q / .3, 0, 1) * cl((DUR - q) / .5, 0, 1); mBr.opacity = f * (.75 + .25 * Math.sin(q * 16)); mBr.emissiveIntensity = 1.5 + 2.5 * Math.abs(Math.sin(q * 6));
          for (let i = 0; i < 8; i++) { const v = VP[i % VP.length], w = VP[(i + 1) % VP.length], k = azar(i + 2), [x, y, z] = aMundo(v[0] + (w[0] - v[0]) * k + (azar(i + 30) - .5) * .5, v[1] + (w[1] - v[1]) * k + (azar(i + 40) - .5) * .3, .86); o.position.set(x, y, z); o.rotation.set(0, q * 3 + i, PI / 4); o.scale.setScalar(.001 + f * Math.max(0, Math.sin(q * 9 + i * 1.9)) * (.6 + k)); o.updateMatrix(); chi.setMatrixAt(i, o.matrix); }
          chi.instanceMatrix.needsUpdate = true; salta(pep, NP, q, 0); salta(mon, NM, q, 60);
        }, () => { brillo.visible = pep.visible = mon.visible = chi.visible = false; mBr.opacity = 0; });
      });
    }
  }

  /* ---------- vida nueva: el tablero del trading, el partido de pádel, las notas del karaoke, Baileys, palomas y gente ---------- */
  // tablero del trading: velas que suben y bajan sin parar (con el efecto se desploman en rojo)
  const TRD = (() => {
    const NV = 13, raiz = new T.Group(), bd = new T.Group(), ob = new T.Object3D(), kc = new T.Color(), ver = new T.Color('#3ddc84'), roj = new T.Color('#ff4d4d');
    raiz.position.set(TRA.x, yTRA, TRA.z); raiz.rotation.y = TRA.ry; bd.position.set(2.95, .1, -.2); bd.rotation.y = -.42; raiz.add(bd);
    const im = new T.InstancedMesh(junta([[new T.BoxGeometry(.11, 1, .03), '#ffffff'], [new T.BoxGeometry(.025, 1.4, .02), '#ffffff']]), new T.MeshBasicMaterial({ color: '#ffffff' }), NV); im.castShadow = false; im.frustumCulled = false; bd.add(im);
    const rj = new T.Group(); MONS.forEach(([x, y, z, ry], i) => { const h = new T.Group(); h.position.set(x, y, z); h.rotation.y = ry; if (i === 3) h.rotation.x = .1; h.add(at(pan('rojo', .9, .56), 0, 0, .016)); rj.add(h); });
    const rojos = funde(rj, false); rojos.visible = false; raiz.add(rojos);
    const fl = new T.Mesh(junta([[new T.ConeGeometry(.2, .3, 3).rotateZ(PI), '#ffffff'], [new T.BoxGeometry(.12, .3, .04).translate(0, .28, 0), '#ffffff']]), new T.MeshBasicMaterial({ color: '#ff4d4d' })); fl.visible = false; fl.castShadow = false; bd.add(fl);
    vivo.add(raiz);
    const f = k => .3 * Math.sin(k * .45) + .2 * Math.sin(k * 1.07 + 2) + (azar(k) - .5) * .28, caida = i => .46 - .94 * suave(cl((i - 2) / 9, 0, 1));
    let q = -1;
    vivos.push(t => {
      const s = t * 1.3, k0 = Math.floor(s), fr = s - k0;
      for (let i = 0; i < NV; i++) {
        let a, b, on = true;
        if (q >= 0) { a = caida(i); b = caida(i + 1) - (i > 2 ? .03 : 0); on = i < q * 8; }
        else { const k = k0 + i; a = f(k); b = f(k + 1); if (i === NV - 1) b = a + (b - a) * fr; }
        const h = Math.max(.03, Math.min(.42, Math.abs(b - a)));
        ob.position.set(-1.08 + i * .18, 2.0 + cl((a + b) / 2, -.5, .5), .05); ob.scale.set(on ? 1 : .001, on ? h : .001, 1); ob.updateMatrix(); im.setMatrixAt(i, ob.matrix); im.setColorAt(i, kc.copy(q >= 0 || b < a ? roj : ver));
      }
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    });
    return { rojos, fl, caida, NV, pon: v => { q = v; } };
  })();
  // el partido de pádel: los dos jugadores de fondo corren y pegan, y la pelota va y viene botando
  {
    const y0 = yPAD + .345, T1 = 1.3, X0 = 2.65, zDe = k => (k % 2 ? -1 : 1) * (.25 + azar(k * 7.3 + 1) * 1.0);
    const js = [0, 1].map(i => { const p = muneco({ vivo: 'brazo', ropa: i ? '#3b9cf2' : '#f0564f', pant: i ? '#fffaf0' : '#27323f', largo: i, pelo: i ? '#4a2f1d' : '#15151a', piel: PIEL[i], bra: [-.9, .25], mano: pala(i ? AMA : '#39c06f') }); p.position.set(PAD.x + (i ? 1 : -1) * (X0 + .4), y0, PAD.z); p.rotation.y = i ? -PI / 2 : PI / 2; vivo.add(p); return p; });
    const pel = bola(.09, '#d8f24e'); pel.castShadow = false; vivo.add(at(pel, PAD.x, y0 + 1, PAD.z));
    vivos.push((t, dt) => {
      const s = t / T1, k = Math.floor(s), u = s - k, d = k % 2 ? -1 : 1, v = (u - .72) / .28, w = u < .72 ? 1.0 + 4.4 * u - 7.87 * u * u : .09 + 1.3 * v - .39 * v * v;
      pel.position.set(PAD.x + d * X0 * (2 * u - 1), y0 + w, PAD.z + zDe(k) + (zDe(k + 1) - zDe(k)) * u);
      js.forEach((p, i) => { const kj = k % 2 === i ? (u < .3 ? k : k + 2) : k + 1, sw = Math.max(0, 1 - Math.abs((kj - s) * T1) / .22); p.position.z += (PAD.z + zDe(kj) + (i ? .35 : -.35) - p.position.z) * Math.min(1, (dt || .016) * 4); p.brazo.rotation.x = -.8 - 1.6 * sw; p.position.y = y0 + .05 * Math.abs(Math.sin(t * 6 + i)); });
    });
  }
  // notas que suben del karaoke
  {
    const NN = 5, gN = junta([[new T.SphereGeometry(.13, 6, 5).scale(1.2, .85, 1), '#ffffff'], [new T.BoxGeometry(.04, .5, .04).translate(.13, .25, 0), '#ffffff'], [new T.BoxGeometry(.2, .1, .04).translate(.23, .46, 0), '#ffffff']]);
    const im = new T.InstancedMesh(gN, new T.MeshBasicMaterial({ color: '#ffffff' }), NN), o = new T.Object3D(), kc = new T.Color(); ['#ffd43b', '#ff8fb1', '#5dfcff', '#b197fc', '#ffffff'].forEach((c, i) => im.setColorAt(i, kc.set(c)));
    im.position.set(KARA.x, piso(KARA.x, KARA.z), KARA.z); im.castShadow = false; im.frustumCulled = false; vivo.add(im);
    vivos.push(t => { for (let i = 0; i < NN; i++) { const u = (t * .28 + i / NN) % 1; o.position.set(-.2 + .3 * Math.sin(u * 5 + i * 2), 1.9 + u * 2.8, (i % 2 ? 1 : -1) * (2.05 + .2 * Math.sin(u * 4 + i))); o.rotation.set(0, KARA.ry, .3 * Math.sin(t * 2 + i * 1.3)); o.scale.setScalar(.001 + 1.5 * Math.sin(u * PI)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; });
  }
  // Baileys pasea por la entrada de la plaza, cerca de su camita, y mueve la cola
  const bai = ctx.gente([[8.4, -23.2], [6.6, -23.5], [4.9, -23.4], [3.8, -24.4], [3.7, -26.0], [4.8, -26.7], [5.5, -25.6], [5.3, -24.5], [6.8, -24.2]], { n: 1, vel: .9, cerrada: true, pausa: 3.5, dy: SUBE, hacer: () => { const p = perrita(); p.scale.setScalar(1.15); return p; } })[0];
  vivos.push(t => { bai.cola.rotation.z = .55 * Math.sin(t * 12); });
  // palomas que picotean en la plaza y se apartan dando saltitos cuando pasa Baileys
  {
    const NP = 7, cx = 4.6, cz = -25.1, gP = junta([[new T.SphereGeometry(.15, 6, 5).scale(.8, .75, 1.25).translate(0, .17, 0), '#9aa3b2'], [new T.SphereGeometry(.085, 6, 4).translate(0, .33, .15), '#7f8898'], [new T.ConeGeometry(.03, .09, 4).rotateX(PI / 2).translate(0, .32, .26), '#ffb03b'], [new T.BoxGeometry(.14, .03, .18).translate(0, .17, -.24), '#6b7484'], [new T.BoxGeometry(.2, .05, .2).translate(0, .22, .02), '#c9d0dc']]);
    const im = new T.InstancedMesh(gP, mVC, NP), o = new T.Object3D(), ps = []; im.position.set(cx, piso(cx, cz) - .02, cz); im.castShadow = false; im.frustumCulled = false; vivo.add(im);
    for (let i = 0; i < NP; i++) { const a = i / NP * TAU + azar(i) * .8, r = .5 + azar(i + 5) * .9; ps.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, ox: 0, oz: 0, ry: azar(i + 9) * TAU }); }
    vivos.push((t, dt) => {
      dt = Math.min(.1, dt || .016); const bx0 = bai.position.x - cx, bz0 = bai.position.z - cz;
      ps.forEach((p, i) => {
        const dx = p.x + p.ox - bx0, dz = p.z + p.oz - bz0, d = Math.hypot(dx, dz) || 1, susto = cl((1.5 - d) / 1.0, 0, 1);
        if (susto > 0) { p.ox += dx / d * susto * 3.2 * dt; p.oz += dz / d * susto * 3.2 * dt; p.ry = Math.atan2(dx, dz); } else { p.ox -= p.ox * .35 * dt; p.oz -= p.oz * .35 * dt; }
        const pica = Math.pow(Math.max(0, Math.sin(t * 2.6 + i * 1.9)), 6);
        o.position.set(p.x + p.ox, susto > 0 ? .1 * Math.abs(Math.sin(t * 16 + i)) : 0, p.z + p.oz); o.rotation.set(susto > 0 ? 0 : pica * .75, p.ry + (susto > 0 ? 0 : .5 * Math.sin(t * .5 + i * 2.2)), 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
    });
  }
  // oficinistas por la acera de adentro, pegados al cordón (no pisan las casillas), y cholitas de pollera y bombín por la feria
  {
    const carril = (a, b, d) => { const L = []; for (let i = a; i <= b; i++) for (const k of [2, 6, 10]) { const m = medio(i, d, 1, k); L.push([m.x, m.z]); } return L; };
    const ofi = i => muneco({ vivo: 1, corbata: i % 2 ? null : toma(['#e03131', '#1f6fd6', '#2f9e44']), largo: i % 2, ropa: toma(CAMISA), pant: toma(TRAJE), bra: i % 2 ? [-.5, 0] : [0, 0], mano: i % 2 ? hoja() : G(at(rb(.42, .3, .12, '#5b3a1e', .3), 0, -.1, 0), at(box(.16, .06, .04, '#3a2a1c'), 0, .08, 0)) });
    ctx.gente(carril(1, 6, 2.45), { n: 2, vel: 1.05, pausa: 1.5, dy: SUBE, hacer: ofi });
    ctx.gente(carril(15, 20, 2.45), { n: 1, vel: 1.1, pausa: 1.5, dy: SUBE, hacer: () => ofi(1) });
    const cholita = i => muneco({ vivo: 1, falda: ['#e64980', '#7950f2', '#12b886'][i % 3], ropa: ['#fff3d6', '#ffd9a8', '#cfe0ff'][i % 3], pelo: '#15151a', piel: PIEL[1 + i % 2], sombrero: 'bombin', csom: i % 2 ? '#3a2a1c' : '#5b3a1e', extra: cu => cu.add(at(elip(.3, .26, .2, ['#f0564f', '#3b9cf2', '#ffd43b'][i % 3], 0, gB8), 0, 1.15, -.3), at(box(.62, .1, .42, '#e64980'), 0, 1.32, -.02), at(box(.05, .5, .05, '#15151a'), .2, 1.3, -.22), at(box(.05, .5, .05, '#15151a'), -.2, 1.3, -.22)) });
    ctx.gente([[-36.5, -42.6], [-36.7, -40.0], [-36.5, -37.4], [-36.6, -35.2]], { n: 2, vel: .7, pausa: 2.5, hacer: cholita });
  }

  /* ---------- lo que se mueve siempre ---------- */
  let balOn = null;
  anim((t, dt) => {
    txCinta.offset.x = (t * 1.12 / ASPC) % 1; txGraf.offset.x = (t * 1.4) % 2 < 1 ? 0 : .5;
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

  // trading: las pantallas se ponen en rojo, la gráfica se desploma y las monedas salen volando hasta esfumarse
  {
    const NM = 12, gM = junta([[new T.CylinderGeometry(.2, .2, .05, 10).rotateX(PI / 2), ORO], [new T.BoxGeometry(.34, .15, .02).rotateZ(.5).translate(.32, .12, 0), '#ffffff'], [new T.BoxGeometry(.34, .15, .02).rotateZ(-.5).translate(-.32, .12, 0), '#ffffff']]);
    const mon = new T.InstancedMesh(gM, mVC, NM), o = new T.Object3D(); mon.visible = false; mon.frustumCulled = false; mon.castShadow = false; mon.userData.siempre = true; vivo.add(mon);
    ctx.efecto('trading', n => {
      const DUR = 3.0; mon.visible = TRD.rojos.visible = TRD.fl.visible = true;
      return lanza('trading', DUR, q => {
        TRD.pon(q); TRD.rojos.visible = q > .45 || Math.sin(q * 42) > 0;
        const i = Math.min(TRD.NV - 1, q * 8); TRD.fl.position.set(-1.08 + i * .18, 2.0 + TRD.caida(i) + .44 + .06 * Math.sin(q * 12), .07); TRD.fl.visible = q < 2.8;
        for (let j = 0; j < NM; j++) {
          const t = q - .2 - j * .1, tp = Math.max(0, t), a = azar(j + 3) * TAU + tp * (1.6 + azar(j) * 1.2), r = .5 + tp * (1.5 + azar(j + 8) * 1.3);
          o.scale.setScalar(t <= 0 ? .001 : Math.min(1, t * 5) * cl(1 - (t - 1.0) / .9, 0, 1) + .001);
          o.position.set(n.x + Math.sin(a) * r, n.y + .9 + tp * (2.2 + azar(j + 5)) + .12 * Math.sin(q * 9 + j), n.z + Math.cos(a) * r); o.rotation.set(0, a + PI / 2, .35 * Math.sin(q * 22 + j)); o.updateMatrix(); mon.setMatrixAt(j, o.matrix);
        }
        mon.instanceMatrix.needsUpdate = true;
      }, () => { mon.visible = TRD.rojos.visible = TRD.fl.visible = false; TRD.pon(-1); });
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
    const sets = new Map(), TEX = [mCinta, mGraf, mRot, mPan, mMarca];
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
  ctx.lugar('mina', { x: -60, z: -55, d: 24, az: .3, el: .42, n: 'Minas Sinchi', zona: 'La Altura' });
  ctx.lugar('padel', { x: -15, z: -41.4, d: 15, az: 3.3, el: .6, n: 'La cancha de pádel', zona: 'La Altura' });
  ctx.lugar('cafe', { x: 8.6, z: -25.4, d: 14, az: .2, el: .5, n: 'El café', zona: 'La Altura' });
  ctx.lugar('levelUp', { x: -21.6, z: -30.4, d: 14, az: .1, el: .45, n: 'Level Up', zona: 'La Altura' });
  ctx.lugar('trading', { x: 14.6, z: -44, d: 12, az: 2.7, el: .45, n: 'El rincón del trading', zona: 'La Altura' });
  ctx.lugar('baileys', { x: 6.2, z: -24.4, d: 9, az: .1, el: .5, n: 'Baileys', zona: 'La Altura' });
  ctx.lugar('bcp', { x: BCP.x, z: BCP.z + 2.4, d: 17, az: .08, el: .3, dy: 2.5, n: 'El BCP', zona: 'La Altura' });
  ctx.lugar('greenTower', { x: GT.x, z: GT.z, d: 50, az: .42, el: .26, dy: 13, n: 'La Green Tower', zona: 'La Altura' });
  ctx.lugar('bbv', { x: BBV.x, z: BBV.z + 2.6, d: 15, az: -.1, el: .28, dy: 2.2, n: 'La Bolsa (BBV)', zona: 'La Altura' });
  ctx.lugar('karaoke', { x: KARA.x + 1.3, z: KARA.z, d: 11, az: 1.75, el: .34, dy: 1.2, n: 'El karaoke', zona: 'La Altura' });
});
