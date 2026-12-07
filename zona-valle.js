'use strict';
/* El Valle: un pueblo de valle, verde y tibio, alrededor de su laguna. Desde el cerro lo cuida el Cristo.
   Este archivo solo decora: los caminos, las casillas, el agua de la laguna y el pasto base los pone mundo.js.
   Deja listos los efectos 'mirador', 'trufi' y 'bloqueo' y los lugares 'valle', 'cristo', 'plaza' y 'laguna'. */
MUNDO.zona('valle', ctx => {
  const { T, K, P, C, M, at, mix, pon, siembra, tapiz, alto, lado, libre, ocupa, anim, rnd, rr, pick, PI, ter, vivo, raiz, tab } = ctx;
  const G = P.G, L = ter.LAGUNA, TAU = PI * 2, f2 = v => +v.toFixed(2);
  const CHK = typeof location !== 'undefined' && /chk=1/.test(location.search);
  const nTrufi = tab.V.filter(n => n.tipo === 'trufi'), nTienda = tab.V.find(n => n.tipo === 'tienda'), nRobo = tab.V.find(n => n.tipo === 'robo'), nMirador = tab.CR.find(n => n.sub === 'mirador');
  const nEstrellas = [...tab.V, ...tab.CR].filter(n => n.tipo === 'estrella');

  /* ---------- medidas del terreno ---------- */
  // distancia al camino más cercano (lo alto se queda a 5 o más para no tapar al jugador)
  const ptsCam = []; for (const e of Object.values(tab.E)) for (const p of e.pts) if (p.x < 8 && p.z > -36 && p.z < 44) ptsCam.push(p.x, p.z);
  const dCam = (x, z) => { let m = 1e9; for (let i = 0; i < ptsCam.length; i += 2) { const d = Math.hypot(ptsCam[i] - x, ptsCam[i + 1] - z); if (d < m) m = d; } return m; };
  const haciaCamino = (x, z) => { let m = 1e9, k = 0; for (let i = 0; i < ptsCam.length; i += 2) { const d = Math.hypot(ptsCam[i] - x, ptsCam[i + 1] - z); if (d < m) { m = d; k = i; } } return Math.atan2(ptsCam[k] - x, ptsCam[k + 1] - z); };
  const qLag = (x, z) => Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz);
  const techo = (x, z, r) => { let m = alto(x, z); for (let k = 0; k < 8; k++) m = Math.max(m, alto(x + Math.cos(k * PI / 4) * r, z + Math.sin(k * PI / 4) * r)); return m; };
  // el lado de afuera del lazo (lejos de la laguna)
  const afuera = (n, d, ad = 0) => { const a = lado(n, d, 1, ad), b = lado(n, d, -1, ad); return Math.hypot(a.x - L.x, a.z - L.z) > Math.hypot(b.x - L.x, b.z - L.z) ? a : b; };
  // por dónde anda la cámara cuando sigue al jugador desde atrás (en las curvas se sale del camino): ahí no va nada alto
  const camSeg = []; [...tab.V, ...tab.CR, ...tab.S1, tab.S2[0], tab.S2[1]].forEach(n => camSeg.push(n.x, n.z, n.x - Math.sin(n.dir) * 11.5, n.z - Math.cos(n.dir) * 11.5));
  // y la cámara de evento (trampas y premios), que mira la casilla de lado desde 13 de distancia
  const camEv = []; [...tab.V, ...tab.CR].filter(n => n.tipo === 'trampa' || n.tipo === 'premio').forEach(n => { const a = n.dir + PI + 2.25, x = n.x + Math.sin(a) * 12.4, z = n.z + Math.cos(a) * 12.4; camSeg.push(n.x, n.z, x, z); camEv.push(x, z); });
  const enCamara = (x, z, r = 1) => { for (let i = 0; i < camEv.length; i += 2) if (Math.hypot(x - camEv[i], z - camEv[i + 1]) < r + 3.4) return true; for (let i = 0; i < camSeg.length; i += 4) { const ax = camSeg[i], az = camSeg[i + 1], ex = camSeg[i + 2] - ax, ez = camSeg[i + 3] - az; let t = ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez); t = t < .2 ? .2 : t > 1 ? 1 : t; if (Math.hypot(x - ax - ex * t, z - az - ez * t) < r + 1.4) return true; } return false; };
  const alta = (o, x, z, r, op, nombre) => { if (CHK && enCamara(x, z, r || 1)) console.warn('valle: ' + (nombre || 'pieza alta') + ' en el paso de la cámara', x.toFixed(1), z.toFixed(1)); if (CHK && dCam(x, z) < 5) console.warn('valle: ' + (nombre || 'pieza alta') + ' a ' + dCam(x, z).toFixed(1) + ' del camino', x.toFixed(1), z.toFixed(1)); return pon(o, x, z, r, op); };

  /* ---------- piezas baratas (pocos triángulos) ---------- */
  const ICO = new T.IcosahedronGeometry(1, 1), OCT = new T.OctahedronGeometry(1, 0), geos = {};
  const blob = (rx, ry, rz, c, o) => { const m = M(ICO, c, o); m.scale.set(rx, ry, rz); return m; };
  const cil = (rt, rb, h, c, seg = 8, o) => { const k = [rt, rb, h, seg].join(); return M(geos[k] || (geos[k] = new T.CylinderGeometry(rt, rb, h, seg)), c, o); };
  const caja = (w, h, d, c, o) => { const k = 'x' + [w, h, d].join(); return M(geos[k] || (geos[k] = new T.BoxGeometry(w, h, d)), c, o); };
  const hoja = (l, w, c) => { const m = M(OCT, c); m.scale.set(l, .09, w); return m; };
  const gira = (o, y) => { o.rotation.y = y; return o; };
  const flor = (r, c) => { const m = M(OCT, c, { noShadow: 1 }); m.scale.set(r, r * .85, r); return m; };   // florecita: un diamante de 8 caras, sin sombra
  // cerca de tablas a lo largo de x
  const cerquita = (Lc, c = '#fffaf0', h = .8) => { const g = new T.Group(), np = Math.max(2, Math.round(Lc / 1.1) + 1); for (let i = 0; i < np; i++) g.add(at(caja(.1, h, .1, c), -Lc / 2 + Lc * i / (np - 1), h / 2, 0)); const kL = f2(Lc); g.add(at(caja(kL, .07, .05, c), 0, h * .5, 0), at(caja(kL, .07, .05, c), 0, h * .88, 0)); return g; };
  // trufi y puesto como los de props.js pero con menos triángulos (aquí hay muchos y algunos se mueven)
  function trufiV(c) {
    const g = new T.Group(), V = '#3c4a5c';
    g.add(at(K.box(2.0, 1.75, 4.2, '#fdfbf5', { r: .3 }), 0, 1.4, 0), at(caja(2.04, .4, 4.22, c), 0, 1.0, 0), at(caja(2.06, .56, 2.9, V), 0, 1.78, -.35), at(caja(1.6, .6, .1, V), 0, 1.74, 2.08), at(caja(1.5, .5, .1, V), 0, 1.74, -2.08));
    for (const sx of [1, -1]) for (const sz of [1.3, -1.3]) { const w = cil(.45, .45, .3, '#2a2a30', 10), hb = cil(.2, .2, .32, '#cfd4dc', 8); w.rotation.z = hb.rotation.z = PI / 2; g.add(at(w, sx * .98, .45, sz), at(hb, sx * 1.0, .45, sz)); }
    g.add(at(K.box(1.0, .3, .6, C.oro, { r: .3 }), 0, 2.42, 1.2), at(caja(.3, .2, .08, '#fff3b0'), .7, 1.0, 2.12), at(caja(.3, .2, .08, '#fff3b0'), -.7, 1.0, 2.12), at(caja(1.9, .2, .2, '#cfd4dc'), 0, .62, 2.12));
    return g;
  }
  function puestoV(c1, c2 = '#fffaf0') {
    const g = G(at(K.box(3.0, 1.0, 1.5, C.madera, { r: .12 }), 0, .5, 0), at(caja(3.2, .12, 1.7, C.madera2), 0, 1.06, 0));
    for (const sx of [1, -1]) g.add(at(cil(.07, .07, 2.9, '#ffffff', 6), sx * 1.45, 1.45, .7), at(cil(.07, .07, 2.9, '#ffffff', 6), sx * 1.45, 1.45, -.7));
    for (let i = 0; i < 6; i++) { const t = caja(.56, .12, 2.3, i % 2 ? c1 : c2); t.rotation.x = .22; g.add(at(t, -1.4 + i * .56, 2.95, .15), at(caja(.56, .32, .06, i % 2 ? c2 : c1), -1.4 + i * .56, 2.56, 1.27)); }
    g.add(at(caja(.5, .4, .5, '#ffd43b'), -.9, 1.32, .1), at(blob(.24, .24, .24, '#f0564f'), -.1, 1.36, .2), at(blob(.22, .22, .22, '#3b9cf2'), .35, 1.34, -.1), at(cil(.2, .16, .5, '#a66bf0', 8), 1.0, 1.36, .1), at(caja(.7, .6, .6, C.madera2), 2.1, .3, .3));
    for (let i = 0; i < 4; i++) g.add(at(flor(.16, pick(FLOR)), -1.1 + i * .3, 1.22, .55));
    return g;
  }
  // junta un grupo en una sola malla (para lo que se mueve: una pieza = un dibujo)
  const llano = g => { g.traverse(m => { if (m.isMesh && !Array.isArray(m.material) && !m.material.map && !m.material.isShaderMaterial) m.material = K.mat('#' + m.material.color.getHexString()); }); return g; };
  const funde = (g, sombra = true) => { llano(g).traverse(m => { if (m.isMesh) m.castShadow = sombra; }); return MUNDO.fusionar(g); };
  const molde = g => funde(g, false).children[0];
  function tejadoGeo(w, h, d) {
    const a = [-w / 2, 0, -d / 2], b = [w / 2, 0, -d / 2], c = [0, h, -d / 2], e = [-w / 2, 0, d / 2], f = [w / 2, 0, d / 2], g = [0, h, d / 2], pos = [];
    [a, e, g, a, g, c, b, c, g, b, g, f, a, c, b, e, f, g].forEach(p => pos.push(...p));
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.computeVertexNormals(); return o;
  }
  // quita el pasto y las flores base de donde ahora hay piso (plaza, calle, cancha...)
  const pisos = [];
  const piso = (x, z, r) => pisos.push(x, z, r);
  function limpiaPasto(extra) {
    const m4 = new T.Matrix4(), v = new T.Vector3(), cero = new T.Matrix4().makeScale(0, 0, 0);
    raiz.traverse(im => {
      if (!im.isInstancedMesh || im.geometry.type === 'BoxGeometry') return; let toco = false;
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m4); v.setFromMatrixPosition(m4); if (v.x > 0 || v.z > 40 || v.z < -30) continue;
        let fuera = extra(v.x, v.z); for (let k = 0; !fuera && k < pisos.length; k += 3) fuera = Math.hypot(v.x - pisos[k], v.z - pisos[k + 1]) < pisos[k + 2];
        if (fuera) { im.setMatrixAt(i, cero); toco = true; }
      }
      if (toco) im.instanceMatrix.needsUpdate = true;
    });
  }

  /* ---------- plantas ---------- */
  const MOR = ['#a77bf0', '#c3a1ff', '#9068e6', '#b48cf5'], FLOR = ['#ff6b8b', '#ffd23e', '#ffffff', '#ff8a3c', '#c9a6ff', '#f0564f'], VERDE = ['#5fc65a', '#7fd08a', '#4fb56c'];
  const jacas = [];
  function jacaranda(s = 1) {
    const g = new T.Group(), c1 = pick(MOR), c2 = pick(MOR), tr = '#8a5a3c';
    const r1 = cil(.12, .18, 1.5, tr, 6), r2 = cil(.12, .18, 1.5, tr, 6); r1.rotation.z = .7; r2.rotation.z = -.6;
    g.add(at(cil(.2, .34, 2.3, tr, 7), 0, 1.15, 0), at(r1, -.55, 2.6, 0), at(r2, .5, 2.7, .1));
    g.add(at(blob(1.75, 1.15, 1.65, c1), 0, 3.95, 0), at(blob(1.3, .9, 1.25, c2), -1.35, 3.35, .3), at(blob(1.25, .85, 1.2, c2), 1.3, 3.45, -.3), at(blob(1.05, .8, 1.05, mix(c1, '#ffffff', .28)), .1, 4.6, .5));
    g.scale.setScalar(s); g.rotation.y = rr(0, TAU); return g;
  }
  function molle(s = 1) {
    const g = new T.Group(), c = pick(['#5fb56a', '#6cc070', '#4fae6c']), c2 = mix(c, '#d8f0a0', .35);
    g.add(at(cil(.24, .42, 2.0, '#9b6a48', 7), 0, 1.0, 0), at(blob(1.9, 1.2, 1.8, c), 0, 3.5, 0), at(blob(1.1, .8, 1.1, c2), .3, 4.35, -.2));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rr(-.2, .2); g.add(at(blob(.55, 1.2, .55, i % 2 ? c2 : c), Math.cos(a) * 1.45, 2.7, Math.sin(a) * 1.45)); }
    g.scale.setScalar(s); g.rotation.y = rr(0, TAU); return g;
  }
  const cipres = (s = 1, c = '#3d9a66') => { const g = G(at(cil(.13, .17, .7, C.trunk, 6), 0, .35, 0), at(blob(.62, 2.3, .62, c), 0, 2.8, 0), at(blob(.4, 1.1, .4, mix(c, '#ffffff', .12)), 0, 4.4, 0)); g.scale.setScalar(s); return g; };
  function palmera(h = 6) {
    const g = new T.Group(); let x = 0;
    for (let i = 0; i < 5; i++) { x = Math.sin(i / 5 * 1.2) * .5; g.add(at(cil(f2(.2 - i * .015), f2(.25 - i * .015), f2(h / 5 + .06), i % 2 ? '#b98a5e' : '#a87a50', 7), x, h / 5 * (i + .5), 0)); }
    const top = new T.Group(); top.position.set(x + .05, h, 0);
    for (let i = 0; i < 8; i++) { const q = new T.Group(), c = i % 2 ? '#4fb56c' : '#6fcf7a', a = hoja(1.05, .46, c), b = hoja(.95, .42, c), e = hoja(.8, .3, mix(c, '#ffffff', .12)); a.position.set(.95, .2, 0); a.rotation.z = .12; b.position.set(2.45, .0, 0); b.rotation.z = -.42; e.position.set(3.55, -.8, 0); e.rotation.z = -.95; q.add(a, b, e); q.rotation.y = i / 8 * TAU; top.add(q); }
    top.add(at(blob(.3, .3, .3, '#7a4f2e'), 0, -.15, 0)); g.add(top); g.rotation.y = rr(0, TAU); return g;
  }
  const mata = (r = .5, c = pick(VERDE), sola) => sola ? at(blob(r * 1.25, r * .85, r * 1.1, c), 0, r * .45, 0) : G(at(blob(r * 1.25, r * .8, r * 1.05, c), 0, r * .5, 0), at(blob(r * .65, r * .55, r * .65, mix(c, '#ffffff', .14)), r * .7, r * .62, r * .2));
  function macizo(w = 2, d = .9, n = 5) { const g = G(at(K.box(f2(w), .42, f2(d), '#4fae5c', { r: .45 }), 0, .21, 0)); for (let i = 0; i < n; i++) g.add(at(flor(.18, pick(FLOR)), rr(-w / 2 + .22, w / 2 - .22), .5, rr(-d / 2 + .2, d / 2 - .2))); return g; }
  const cactus = (s = 1) => { const c = '#5fae6c', g = G(at(blob(.3, 1.15, .3, c), 0, 1.1, 0), at(blob(.2, .55, .2, c), .46, 1.4, 0), at(blob(.19, .45, .19, c), -.44, 1.1, 0), at(flor(.11, '#ff6b8b'), 0, 2.25, 0)); g.scale.setScalar(s); g.rotation.y = rr(0, TAU); return g; };
  const maceta = (c = '#e8a27c') => { const g = G(at(cil(.42, .3, .5, c, 8), 0, .25, 0), at(blob(.42, .3, .42, '#4fae5c'), 0, .6, 0)); for (let i = 0; i < 3; i++) g.add(at(flor(.16, pick(FLOR)), Math.cos(i * 2.1) * .22, .86, Math.sin(i * 2.1) * .22)); return g; };

  /* ---------- mobiliario ---------- */
  const farola = () => { const c = '#3d4658'; return G(at(cil(.16, .2, .3, c, 6), 0, .15, 0), at(cil(.05, .07, 2.5, c, 6), 0, 1.5, 0), at(caja(.5, .06, .06, c), .22, 2.7, 0), at(caja(.3, .34, .3, '#fff3c4'), .45, 2.5, 0), at(cil(.02, .26, .18, c, 4), .45, 2.76, 0)); };
  const banco = (c = '#dba96c') => G(at(caja(1.7, .1, .55, c), 0, .5, 0), at(caja(1.7, .42, .08, c), 0, .86, -.26), at(caja(.1, .5, .5, '#4a5061'), .7, .25, 0), at(caja(.1, .5, .5, '#4a5061'), -.7, .25, 0));
  const poste = (h = 2, c = '#ffffff') => at(cil(.05, .06, h, c, 6), 0, h / 2, 0);
  function tendedero() {
    const g = G(poste(1.9, '#b97f4c'), at(poste(1.9, '#b97f4c'), 2.8, 0, 0), P.barra([0, 1.8, 0], [2.8, 1.8, 0], .02, '#ffffff'));
    ['#3b9cf2', '#ffffff', '#f0564f', '#ffd23e', '#ffffff'].forEach((c, i) => { const r = caja(.42, i % 2 ? .5 : .66, .04, c); r.rotation.z = rr(-.08, .08); g.add(at(r, .4 + i * .5, i % 2 ? 1.52 : 1.44, 0)); });
    return g;
  }

  /* ---------- casas ---------- */
  const MUROS = ['#ffe9a8', '#fffaf0', '#ffd9b8', '#ffc9a3', '#fff1c9', '#ffe1d6'], TEJAS = ['#e2674a', '#d9603f', '#e8845c', '#cf5a3e'], PUERTAS = ['#3b9cf2', '#2fbf6b', '#a0694a', '#f0564f', '#19b8a6'];
  function casita(o = {}) {
    const w = o.w || f2(rr(3.6, 4.3)), d = o.d || f2(rr(3.2, 3.7)), pisosC = o.pisos || 1, al = 2.5 * pisosC + .2, jar = o.jardin ?? 1.6;
    const g = P.casa({ w, d, pisos: pisosC, muro: o.muro || pick(MUROS), techo: o.techo || pick(TEJAS), puerta: o.puerta || pick(PUERTAS) });
    g.add(at(caja(1.4, .16, .5, '#e3d8c2'), 0, .08, d / 2 + .3), at(caja(f2(w + .2), 1.6, f2(d + .2), '#e3d8c2'), 0, -.8, 0));
    for (const sx of [-1, 1]) { g.add(at(caja(.95, .18, .24, '#b97f4c'), sx * w * .3, .98, d / 2 + .16)); for (let i = 0; i < 3; i++) g.add(at(flor(.14, pick(FLOR)), sx * w * .3 + (i - 1) * .3, 1.16, d / 2 + .18)); }
    g.add(at(caja(.5, 1.2, .5, '#c9553b'), w * .24, al + 1.0, -d * .18), at(caja(.64, .14, .64, '#fffaf0'), w * .24, al + 1.65, -d * .18));
    if (pisosC > 1) { g.add(at(caja(f2(w * .62), .12, .7, '#fffaf0'), 0, 2.72, d / 2 + .35), at(caja(f2(w * .62), .5, .06, '#8a5a3c'), 0, 3.05, d / 2 + .68)); for (const sx of [-1, 1]) g.add(at(caja(.06, .5, .7, '#8a5a3c'), sx * w * .31, 3.05, d / 2 + .35)); for (let i = 0; i < 4; i++) g.add(at(flor(.15, pick(FLOR)), -w * .25 + i * w * .167, 3.38, d / 2 + .66)); }
    if (jar > 0) {                                                               // jardín con cerca
      const fz = d / 2 + jar, fw = w + 1.2, c = pick(['#fffaf0', '#dba96c', '#fffaf0']);
      for (const sx of [-1, 1]) { g.add(at(cerquita(f2(fw / 2 - .75), c), sx * (fw / 4 + .38), 0, fz)); g.add(at(gira(cerquita(f2(jar), c), PI / 2), sx * fw / 2, 0, fz - jar / 2)); }
      g.add(at(mata(rr(.4, .55)), -w * .34, 0, d / 2 + .75), at(macizo(1.2, .55, 4), w * .32, 0, d / 2 + .7));
    }
    return g;
  }
  // una casa mirando al camino
  function casa(x, z, o = {}) { const g = casita(o); if (CHK && enCamara(x, z, 2.2)) console.warn('valle: casa en el paso de la cámara', x, z); pon(g, x, z, 2.9, { ry: o.ry ?? haciaCamino(x, z), hunde: .12 }); piso(x, z, 2.2); return g; }

  /* ================= EL CRISTO Y SU CERRO ================= */
  const SX = -95.0, SZ = 3.4, SY = 18.1;
  {
    const g = new T.Group(), W = '#ffffff', W2 = '#e9edf4', S = '#ece2cc', S2 = '#d8ccb1';
    g.add(at(cil(3.5, 3.8, 1.6, S2, 12), 0, -.2, 0), at(K.box(4.6, .5, 4.6, S, { r: .3 }), 0, .85, 0), at(K.box(3.0, 2.6, 3.0, S, { r: .1 }), 0, 2.3, 0), at(K.box(3.5, .42, 3.5, S2, { r: .3 }), 0, 3.75, 0), at(caja(1.5, .9, .08, C.oro), 0, 2.4, 1.53));
    const y0 = 3.95, st = new T.Group(); st.position.y = y0;
    st.add(K.lathe([[0, 0], [1.8, 0], [1.75, .3], [1.4, 2.4], [1.18, 4.3], [1.28, 5.3], [1.5, 5.95], [1.25, 6.45], [.6, 6.8], [0, 6.86]], W));       // túnica
    const banda = K.box(.5, 3.6, .3, W2, { r: .5 }); banda.rotation.z = .5; st.add(at(banda, 0, 4.6, 1.02));
    st.add(at(K.E(1.8, .72, 1.05, W), 0, 5.95, 0));                                // hombros
    for (const s of [-1, 1]) {                                                    // brazos abiertos, con la manga ancha que cuelga
      const br = K.cyl(.72, .5, 3.3, W); br.rotation.z = -s * (PI / 2 - .07); st.add(at(br, s * 2.85, 5.9, 0));
      const pano = K.box(1.9, 1.35, .36, W2, { r: .42 }); pano.rotation.z = s * .2; st.add(at(pano, s * 3.25, 5.2, 0), at(K.ball(.34, W), s * 4.7, 5.9, .08));
      st.add(at(K.E(.26, .72, .38, W2), s * .68, 7.38, .02), at(blob(.07, .085, .04, '#9aa3b5'), s * .27, 7.8, .85));     // pelo a los lados y ojos
    }
    st.add(at(K.cyl(.36, .46, .5, W), 0, 6.95, 0), at(K.ball(.8, W), 0, 7.74, .05), at(K.E(.88, .84, .82, W2), 0, 7.97, -.22), at(K.E(.76, 1.0, .5, W2), 0, 7.2, -.5), at(K.E(.46, .36, .3, W2), 0, 7.2, .5));
    st.scale.setScalar(1.12); g.add(st);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; g.add(at(caja(.34, .3, .34, '#fff3c4'), Math.cos(a) * 3.0, .72, Math.sin(a) * 3.0)); }
    // bastión de piedra que lo levanta sobre la ladera, con dos cornisas
    g.add(at(cil(3.9, 4.6, 10.4, '#cfc3a8', 14), 0, -6.1, 0), at(cil(4.25, 4.25, .4, S, 14), 0, -1.2, 0), at(cil(4.55, 4.55, .4, S, 14), 0, -5.2, 0));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.add(at(caja(.5, 1.3, .16, '#b9ad92'), Math.sin(a) * 4.16, -3.2, Math.cos(a) * 4.16)); g.children[g.children.length - 1].rotation.y = a; }
    pon(g, SX, SZ, 4.2, { ry: PI / 2, y: SY }); piso(SX, SZ, 4.2);
    ctx.lugar('cristo', { x: -92, z: 3.2, d: 37, az: 1.32, el: .12, dy: 5.5 });
  }
  // mirador: una terraza que se asoma al valle junto a su casilla
  let fuegos = [];
  {
    const n = nMirador, ox = n.x - SX, oz = n.z - SZ, l = Math.hypot(ox, oz), ux = ox / l, uz = oz / l, g = new T.Group(), S = '#ece2cc';
    const media = new T.CylinderGeometry(3.0, 3.0, .3, 16, 1, false, -PI / 2, PI);
    g.add(at(M(media, S), 0, -.1, 0), at(caja(6, .3, .12, '#d8ccb1'), 0, -.1, 0), at(M(new T.CylinderGeometry(2.3, 2.3, .06, 16, 1, false, -PI / 2, PI), '#e8a27c'), 0, .07, .1));
    const rail = K.torus(2.85, .06, '#ffffff', PI); rail.rotation.x = PI / 2; g.add(at(rail, 0, 1.0, 0));
    const rail2 = K.torus(2.85, .04, '#ffffff', PI); rail2.rotation.x = PI / 2; g.add(at(rail2, 0, .55, 0));
    for (let i = 0; i <= 8; i++) { const a = i / 8 * PI; g.add(at(cil(.07, .08, 1.05, '#ffffff', 6), Math.cos(a) * 2.85, .5, Math.sin(a) * 2.85)); }
    for (const s of [-1, 1]) { const a = PI / 2 + s * .62, b = new T.Group(); b.add(at(cil(.07, .1, 1.0, '#4a5061', 6), 0, .5, 0), at(K.box(.34, .36, .56, '#3b9cf2', { r: .3 }), 0, 1.16, 0), at(cil(.09, .09, .12, '#fffaf0', 8), .09, 1.16, .3), at(cil(.09, .09, .12, '#fffaf0', 8), -.09, 1.16, .3)); b.children[2].rotation.x = b.children[3].rotation.x = PI / 2; b.rotation.y = PI / 2 - a; g.add(at(b, Math.cos(a) * 2.35, 0, Math.sin(a) * 2.35)); }
    g.add(at(gira(banco('#fffaf0'), PI), 0, .05, 1.1));
    for (const s of [-1, 1]) g.add(at(cil(.06, .06, 2.6, '#ffffff', 6), s * 2.85, 1.3, .05), at(caja(.9, .5, .05, s > 0 ? '#f0564f' : '#ffd23e'), s * 2.85 - s * .5, 2.3, .05));
    for (const a of [.5, PI / 2, PI - .5]) { const px = Math.cos(a) * 2.2, pz = Math.sin(a) * 2.2; g.add(at(cil(.14, .18, 5, '#b97f4c', 6), px, -2.6, pz)); }
    const dx = n.x + ux * 1.6, dz = n.z + uz * 1.6, ry = Math.atan2(ux, uz);
    pon(g, dx, dz, 0, { ry, y: n.y + .22 }); for (let k = 0; k < 3; k++) piso(n.x + ux * (2 + k * 1.2), n.z + uz * (2 + k * 1.2), 2.6); ocupa(n.x + ux * 3, n.z + uz * 3, 2.6);
    fuegos = [-.9, 0, .9].map(a => ({ x: n.x + (ux * Math.cos(a) - uz * Math.sin(a)) * 4.4, z: n.z + (uz * Math.cos(a) + ux * Math.sin(a)) * 4.4, y: n.y + 1.2 }));
  }
  // la subida: cipreses a los lados del sendero y macetas en las casillas
  tab.CR.forEach((n, i) => {
    for (const s of [1, -1]) {
      const q = lado(n, 5.4, s, i % 2 ? 1.4 : -1.4); if (Math.hypot(q.x - SX, q.z - SZ) > 5.5 && dCam(q.x, q.z) >= 5 && !enCamara(q.x, q.z, .7) && libre(q.x, q.z, .8) && alto(q.x, q.z) > 9.3) alta(cipres(rr(.85, 1.15), i % 2 ? '#3d9a66' : '#4aa873'), q.x, q.z, .8, { hunde: .1 }, 'ciprés');
      const m = lado(n, 3.0, s, 2.9); if (libre(m.x, m.z, .6) && dCam(m.x, m.z) > 2.6 && Math.abs(alto(m.x, m.z) - n.y) < 1.6) pon(i % 2 ? maceta() : mata(.5, '#6cc070'), m.x, m.z, .6, { hunde: .05 });
    }
  });
  siembra(26, () => { const a = rr(0, TAU), r = rr(7, 17); return [-88.6 + Math.cos(a) * r, 3 + Math.sin(a) * r]; }, 1.1, () => rnd() < .6 ? mata(rr(.5, .9), pick(VERDE), 1) : cipres(rr(.7, 1.0), '#4aa873'), { y0: 9.6, y1: 17.2, pend: 1.4, si: (x, z) => dCam(x, z) > 5.2 && !enCamara(x, z, 1) });

  /* ================= LA LAGUNA Y SU COSTANERA ================= */
  const RX = 11.7, RZ = 8.5, NC = 72, ruta = [];
  for (let i = 0; i < NC; i++) { const a = i / NC * TAU, x = L.x + Math.cos(a) * RX, z = L.z + Math.sin(a) * RZ, nx = Math.cos(a), nz = Math.sin(a); ruta.push([x, Math.max(alto(x, z), alto(x + nx, z + nz), alto(x - nx, z - nz)) + .07, z]); }
  {
    const pos = [], idx = [], w = 2.0;
    for (let i = 0; i < NC; i++) {
      const a = ruta[(i - 1 + NC) % NC], b = ruta[(i + 1) % NC], p = ruta[i]; let tx = b[0] - a[0], tz = b[2] - a[2]; const l = Math.hypot(tx, tz); tx /= l; tz /= l; const lx = tz * w / 2, lz = -tx * w / 2;
      pos.push(p[0] + lx * 1.14, p[1] - .34, p[2] + lz * 1.14, p[0] + lx, p[1], p[2] + lz, p[0] - lx, p[1], p[2] - lz, p[0] - lx * 1.14, p[1] - .34, p[2] - lz * 1.14);
      if (i % 2 === 0) { const d = caja(.7, .05, .13, '#ffffff', { noShadow: 1 }); d.rotation.y = Math.atan2(tx, tz) + PI / 2; ctx.est.add(at(d, p[0], p[1] + .01, p[2])); }
    }
    for (let i = 0; i < NC; i++) { const a = i * 4, b = ((i + 1) % NC) * 4; for (let k = 0; k < 3; k++) idx.push(a + k, a + k + 1, b + k, b + k, a + k + 1, b + k + 1); }
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals();
    ctx.est.add(M(gg, '#8d93a6'));
    for (let i = 0; i < NC; i += 2) ocupa(ruta[i][0], ruta[i][2], 1.25);
  }
  const enCalle = (x, z) => { const q = Math.hypot((x - L.x) / RX, (z - L.z) / RZ); return q > .87 && q < 1.13; };
  // trufis que dan la vuelta a la laguna
  const yRuta = a => { const f = ((a / TAU) % 1 + 1) % 1 * NC, i = Math.floor(f), u = f - i; return ruta[i % NC][1] + (ruta[(i + 1) % NC][1] - ruta[i % NC][1]) * u; };
  ['#2fbf6b', '#ff8a3c', '#3b9cf2'].forEach((c, i) => {
    const tr = funde(trufiV(c)); tr.scale.setScalar(.8); vivo.add(tr); let a = i / 3 * TAU + .4;
    anim((t, dt) => { a += 3.1 * dt / Math.hypot(RX * Math.sin(a), RZ * Math.cos(a)); const x = L.x + Math.cos(a) * RX, z = L.z + Math.sin(a) * RZ; tr.position.set(x, yRuta(a) + .02 + Math.abs(Math.sin(t * 9 + i)) * .025, z); tr.rotation.y = Math.atan2(-RX * Math.sin(a), RZ * Math.cos(a)); });
  });
  // pabellón en el agua con su muelle
  function glorieta(tj = '#19b8a6') {
    const g = new T.Group(), S = '#f1e8d6';
    g.add(at(cil(2.0, 2.1, .5, S, 8), 0, .25, 0), at(cil(1.8, 1.8, .08, '#dba96c', 8), 0, .52, 0), at(cil(2.4, 2.4, .14, '#ffffff', 8), 0, 2.75, 0), at(cil(.3, 2.35, 1.1, tj, 8), 0, 3.37, 0), at(cil(.12, .3, .5, tj, 8), 0, 4.1, 0), at(blob(.2, .2, .2, C.oro), 0, 4.45, 0));
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; g.add(at(cil(.07, .08, 2.2, '#ffffff', 6), Math.cos(a) * 1.75, 1.6, Math.sin(a) * 1.75)); }
    const r = K.torus(1.75, .05, '#ffffff'); r.rotation.x = PI / 2; g.add(at(r, 0, 1.2, 0)); const r2 = K.torus(1.75, .04, '#ffffff'); r2.rotation.x = PI / 2; g.add(at(r2, 0, .85, 0));
    return g;
  }
  const PVX = L.x + 5.6, PVZ = L.z - .1;
  {
    const g = glorieta('#e2674a'); for (let i = 0; i < 4; i++) g.add(at(cil(.14, .14, 1.4, '#b97f4c', 6), Math.cos(i * PI / 2 + .4) * 1.5, -.6, Math.sin(i * PI / 2 + .4) * 1.5));
    pon(g, PVX, PVZ, 0, { y: L.y - .22 });
    const x0 = PVX + 1.9, x1 = L.x + RX - 1.0, m = new T.Group();
    for (let x = x0; x < x1; x += .52) m.add(at(caja(.46, .1, 1.3, rnd() < .5 ? '#dba96c' : '#cf9c5f'), x, .2, 0));
    for (let x = x0 + .4; x < x1; x += 1.5) for (const s of [-1, 1]) m.add(at(cil(.09, .09, 1.5, '#b97f4c', 6), x, -.3, s * .6), at(cil(.05, .05, .7, '#ffffff', 6), x, .55, s * .62));
    for (const s of [-1, 1]) m.add(P.barra([x0, .85, s * .62], [x1 - .3, .85, s * .62], .03, '#ffffff'));
    pon(m, 0, PVZ, 0, { y: L.y });
    pon(gira(P.barca('#3b9cf2', '#fffaf0'), .5), PVX + 2.6, PVZ + 1.9, 0, { y: L.y - .12, s: .55 });
  }
  // cisnes a pedal, patos y cisnes de verdad
  const cisnePedal = c => { const g = new T.Group(), W = '#ffffff'; g.add(at(blob(.78, .34, 1.2, c), 0, .14, 0), at(blob(.62, .2, .98, W), 0, .36, -.05), at(caja(.95, .4, .12, c), 0, .62, -.6), at(blob(.21, .5, .21, W), 0, .72, 1.0), at(blob(.19, .46, .19, W), 0, 1.3, 1.1), at(blob(.25, .22, .3, W), 0, 1.68, 1.24), at(blob(.09, .07, .2, '#ff8a3c'), 0, 1.63, 1.54), at(blob(.05, .05, .05, '#2a2a30'), .17, 1.74, 1.38), at(blob(.05, .05, .05, '#2a2a30'), -.17, 1.74, 1.38)); for (const s of [-1, 1]) g.add(at(blob(.13, .3, .62, W), s * .76, .48, -.1)); return g; };
  [['#ffd23e', -52.2, 4.8, 2.5, 1.9, .2], ['#ff8fb1', -46.2, 8.0, 2.6, 1.1, -.16]].forEach(([c, cx, cz, a, b, w], i) => {
    const o = funde(cisnePedal(c), false); vivo.add(o);
    anim(t => { const th = t * w + i * 2; o.position.set(cx + Math.cos(th) * a, L.y - .02 + Math.sin(t * 1.6 + i) * .03, cz + Math.sin(th) * b); o.rotation.set(Math.sin(t * 1.3 + i) * .03, Math.atan2(-a * Math.sin(th) * w, b * Math.cos(th) * w), 0); });
  });
  {
    const pato = molde(G(at(blob(.3, .21, .42, '#ffffff'), 0, .12, 0), at(blob(.16, .16, .17, '#ffffff'), 0, .4, .3), at(blob(.07, .045, .13, '#ff8a3c'), 0, .37, .48), at(blob(.1, .09, .14, '#ffffff'), 0, .26, -.42), at(blob(.035, .035, .035, '#2a2a30'), .1, .45, .4), at(blob(.035, .035, .035, '#2a2a30'), -.1, .45, .4)));
    const cisne = molde(G(at(blob(.42, .3, .62, '#ffffff'), 0, .16, 0), at(blob(.13, .34, .13, '#ffffff'), 0, .56, .5), at(blob(.12, .3, .12, '#ffffff'), 0, .98, .58), at(blob(.16, .14, .2, '#ffffff'), 0, 1.24, .7), at(blob(.06, .05, .13, '#ff8a3c'), 0, 1.2, .9), at(blob(.2, .2, .34, '#ffffff'), .3, .34, -.2), at(blob(.2, .2, .34, '#ffffff'), -.3, .34, -.2)));
    const aves = [[pato, [[-53.4, 1.6, 1.3, .9, .5, '#ffffff'], [-53.0, 7.2, 1.5, .8, -.45, '#fff1c9'], [-47.5, 1.2, 2.2, .7, .4, '#ffffff'], [-44.6, 8.3, 1.2, .7, .55, '#e8c9a0'], [-49.6, 6.4, 1.0, 1.0, -.6, '#ffe9a8'], [-43.4, 1.3, 1.0, .6, .5, '#ffffff']]], [cisne, [[-49.5, 3.4, 2.4, 1.2, .22, '#ffffff'], [-45.6, 5.6, 1.5, 1.5, -.2, '#ffffff']]]];
    const d = new T.Object3D(), cl = new T.Color();
    aves.forEach(([m, lista]) => {
      const im = new T.InstancedMesh(m.geometry, m.material, lista.length); im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; lista.forEach((q, i) => im.setColorAt(i, cl.set(q[5]))); vivo.add(im);
      const mueve = t => { lista.forEach((q, i) => { const th = t * q[4] + i * 1.7; d.position.set(q[0] + Math.cos(th) * q[2], L.y - .03 + Math.sin(t * 2.2 + i * 2) * .025, q[1] + Math.sin(th) * q[3]); d.rotation.set(0, Math.atan2(-q[2] * Math.sin(th) * q[4], q[3] * Math.cos(th) * q[4]), Math.sin(t * 2 + i) * .05); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.instanceMatrix.needsUpdate = true; };
      mueve(0); anim(mueve);
    });
  }
  // nenúfares, totora y piedras en la orilla
  for (let i = 0; i < 16; i++) { const a = rr(0, TAU), q = rr(.5, .9), x = L.x + Math.cos(a) * L.rx * q, z = L.z + Math.sin(a) * L.rz * q; if (Math.hypot(x - PVX, z - PVZ) < 3 || (x > PVX && Math.abs(z - PVZ) < 1.4)) continue; const s = rr(.3, .5), g = G(cil(s, s, .04, pick(['#4fae5c', '#62c06a']), 7)); if (i % 3 === 0) g.add(at(flor(.15, pick(['#ff8fb1', '#ffffff'])), .05, .12, 0)); pon(g, x, z, 0, { y: L.y + .02 }); }
  {
    const tot = new T.ConeGeometry(.07, 1.3, 4); tot.translate(0, .65, 0);
    tapiz({ n: 190, caja: () => { const a = rr(0, TAU), q = rr(.96, 1.1); return [L.x + Math.cos(a) * L.rx * q, L.z + Math.sin(a) * L.rz * q]; }, geo: tot, colores: ['#6cc070', '#8fd070', '#c9c46a', '#58b060'], escala: [.7, 1.3], pend: 9, y0: 8, si: (x, z) => !(x > L.x + 8 && Math.abs(z - PVZ) < 1.2), dy: -.15 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rr(-.2, .2), x = L.x + Math.cos(a) * L.rx * 1.06, z = L.z + Math.sin(a) * L.rz * 1.08; if (!(x > L.x + 8 && Math.abs(z - PVZ) < 1.5)) pon(blob(rr(.3, .5), rr(.2, .3), rr(.3, .45), pick(['#d6cfc4', '#c2b9b2', '#e6ddd0'])), x, z, 0, { hunde: .02 }); }
  }
  ctx.lugar('laguna', { x: L.x, z: L.z, d: 34, az: -.4, el: .42 });

  /* ================= LA PLAZA ================= */
  const PX = -29.4, PZ = 3.2, PR = 4.4, yP = techo(PX, PZ, PR) + .03;
  {
    const g = new T.Group(), S = '#f1e8d6', S2 = '#dccfb4';
    g.add(at(cil(PR, PR + .1, .6, '#e3cfa6', 20), 0, -.27, 0), at(cil(PR - .45, PR - .45, .6, '#f7ecd2', 20), 0, -.24, 0), at(cil(2.6, 2.6, .6, '#e8a27c', 16), 0, -.21, 0));
    // fuente
    g.add(at(cil(2.0, 2.15, .58, S2, 16), 0, .36, 0), at(cil(.3, .44, 1.3, S, 8), 0, 1.2, 0), at(cil(1.05, .3, .32, S, 12), 0, 1.86, 0), at(cil(.2, .26, .8, S, 8), 0, 2.3, 0), at(cil(.55, .18, .24, S, 10), 0, 2.72, 0), at(blob(.2, .26, .2, C.oro), 0, 3.05, 0));
    const br = K.torus(1.98, .14, S); br.rotation.x = PI / 2; g.add(at(br, 0, .66, 0));
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + PI / 4, c = Math.cos(a), s = Math.sin(a);
      g.add(at(gira(macizo(2.1, .8, 6), -a + PI / 2), c * 3.15, .08, s * 3.15), at(gira(farola(), -a), c * 4.0, .08, s * 4.0));
      if (i % 2) g.add(at(gira(banco(), -(i * PI / 2) + PI / 2 + PI), Math.cos(i * PI / 2) * 3.3, .1, Math.sin(i * PI / 2) * 3.3));
    }
    // carrito de helados
    const hel = new T.Group(); hel.add(at(K.box(1.2, .8, .8, '#fffaf0', { r: .2 }), 0, .75, 0), at(caja(1.24, .2, .84, '#ff8fb1'), 0, .55, 0), at(cil(.04, .04, 1.5, '#ffffff', 6), 0, 1.7, 0));
    for (let i = 0; i < 6; i++) { const t = M(new T.CylinderGeometry(.02, 1.0, .38, 6, 1, true, i / 6 * TAU, TAU / 6), i % 2 ? '#ff8fb1' : '#fffaf0'); hel.add(at(t, 0, 2.5, 0)); }
    for (const sx of [-1, 1]) { const w = cil(.3, .3, .1, '#4a5061', 10); w.rotation.z = PI / 2; hel.add(at(w, sx * .64, .3, -.1)); }
    hel.add(at(blob(.14, .14, .14, '#ffd23e'), -.3, 1.24, 0), at(blob(.14, .14, .14, '#ff8fb1'), 0, 1.26, .1), at(blob(.14, .14, .14, '#8fe0c0'), .3, 1.24, -.05));
    g.add(at(gira(hel, -.6), -2.3, .1, -2.6));
    pon(g, PX, PZ, 0, { y: yP }); piso(PX, PZ, PR + .5); ocupa(PX, PZ, PR + .3);
    // agua de la fuente (una sola malla que corre)
    const mAgua = ctx.flujo({ a: '#58c4ee', b: '#d6f4fc', vel: -5, bandas: 9, orilla: .001, op: .88, doble: 1 }), gs = [new T.CircleGeometry(1.86, 16).rotateX(-PI / 2).translate(0, .6, 0), new T.CylinderGeometry(.5, .98, .78, 12, 1, true).translate(0, 2.3, 0), new T.CylinderGeometry(1.0, 1.5, 1.2, 14, 1, true).translate(0, 1.26, 0)];
    const pos = [], nor = [], uv = [], idx = []; let b = 0;
    gs.forEach(q => { const p = q.attributes.position, nn = q.attributes.normal, u = q.attributes.uv; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(nn.getX(i), nn.getY(i), nn.getZ(i)); uv.push(u.getX(i), u.getY(i)); } for (let i = 0; i < q.index.count; i++) idx.push(b + q.index.getX(i)); b += p.count; });
    const ga = new T.BufferGeometry(); ga.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ga.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); ga.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ga.setIndex(idx);
    vivo.add(at(new T.Mesh(ga, mAgua), PX, yP, PZ));
    // palmeras en las esquinas y globos
    for (const [dx, dz] of [[.3, -5.4], [-3.3, -3.9]]) alta(palmera(rr(5.4, 6.4)), PX + dx, PZ + dz, .7, {}, 'palmera');
    for (const [dx, dz] of [[.3, 5.4], [-3.3, 3.9]]) { const m = maceta('#ffd166'); m.scale.setScalar(1.7); pon(m, PX + dx, PZ + dz, .8); }
    const gl = new T.Group(); gl.add(at(cil(.04, .05, 2.0, '#ffffff', 6), 0, 1.0, 0)); ['#f0564f', '#ffd23e', '#3b9cf2', '#2fbf6b', '#ff8fb1', '#a66bf0'].forEach((c, i) => { const a = i / 6 * TAU; gl.add(at(blob(.26, .32, .26, c), Math.cos(a) * .36, 2.25 + (i % 2) * .34, Math.sin(a) * .36)); });
    const gf = funde(gl, false); vivo.add(at(gf, PX - 2.3, yP + .1, PZ + 2.5)); anim(t => { gf.rotation.z = Math.sin(t * 1.4) * .07; gf.rotation.x = Math.sin(t * 1.1 + 1) * .05; });
    // paso de cebra hacia el muelle
    for (let i = 0; i < 4; i++) ctx.est.add(at(caja(.3, .05, 1.5, '#ffffff', { noShadow: 1 }), L.x + RX - .75 + i * .5, yRuta(0) + .012, PVZ));
    ctx.lugar('plaza', { x: PX, z: PZ, d: 21, az: .95, el: .42 });
  }

  /* ================= EL PARQUE DEL OESTE: glorieta de música ================= */
  {
    const gx = -62.3, gz = 6.8; alta(glorieta('#19b8a6'), gx, gz, 2.3, { y: techo(gx, gz, 2) - .12 }, 'glorieta'); piso(gx, gz, 2.4);
    for (const [dx, dz] of [[2.7, 3.8]]) { alta(jacaranda(1.05), gx + dx, gz + dz, 1.2, {}, 'jacaranda'); jacas.push([gx + dx, gz + dz]); }
    pon(gira(banco(), PI / 2), gx + .2, gz - 2.9, .9); pon(gira(banco(), PI / 2), gx + .2, gz + 3.0, .9);
    pon(macizo(2.2, .8, 6), gx - 2.4, gz - 2.4, 1); pon(macizo(2.2, .8, 6), gx - 1.6, gz + 3.1, 1);
  }

  /* ================= LA IGLESIA ================= */
  const IX = -53.5, IZ = -18.7;
  {
    const g = new T.Group(), W = '#fffaf0', Y = '#ffd166', TJ = '#d9603f', MAD = '#7a4f2e', VID = '#46607c';
    g.add(at(caja(5.2, 5.0, 4.0, W), 0, 2.0, -1.0), at(M(tejadoGeo(5.8, 1.7, 4.4), TJ), 0, 4.5, -1.0));
    g.add(at(caja(5.6, 5.4, .5, W), 0, 2.3, 1.2), at(blob(2.8, 1.5, .25, W), 0, 5.0, 1.2), at(caja(5.9, .24, .62, Y), 0, 3.9, 1.2), at(caja(6.0, .5, .74, '#e3d8c2'), 0, -.1, 1.25));
    for (const s of [-1, 1]) g.add(at(caja(.42, 3.9, .16, Y), s * 1.55, 1.95, 1.5), at(caja(.7, 1.3, .1, VID), s * 2.62, 2.5, -1.0).rotateY(PI / 2));
    g.add(at(K.box(1.7, 2.6, .16, Y, { r: .3 }), 0, 1.2, 1.47), at(K.box(1.34, 2.3, .2, MAD, { r: .3 }), 0, 1.1, 1.5), at(blob(.07, .07, .07, C.oro), .32, 1.1, 1.62));
    const ros = cil(.7, .7, .1, '#6fc3f7', 14); ros.rotation.x = PI / 2; g.add(at(ros, 0, 4.75, 1.46), at(K.torus(.7, .09, Y), 0, 4.75, 1.5));
    g.add(at(caja(.14, .9, .14, C.oro), 0, 6.85, 1.2), at(caja(.56, .14, .14, C.oro), 0, 6.98, 1.2));
    for (const s of [-1, 1]) {
      const t = new T.Group(); t.position.set(s * 3.55, 0, .35);
      t.add(at(caja(2.0, 7.0, 2.0, W), 0, 2.7, 0), at(caja(2.3, .26, 2.3, Y), 0, 6.3, 0), at(caja(1.7, 1.8, 1.7, W), 0, 7.3, 0), at(caja(2.0, .22, 2.0, Y), 0, 8.3, 0), at(K.dome(.95, PI / 2, TJ), 0, 8.4, 0), at(caja(.1, .7, .1, C.oro), 0, 9.65, 0), at(caja(.4, .1, .1, C.oro), 0, 9.75, 0), at(caja(2.3, .5, 2.3, '#e3d8c2'), 0, -.1, 0));
      for (let k = 0; k < 4; k++) { const v = new T.Group(); v.rotation.y = k * PI / 2; v.add(at(K.box(.8, 1.15, .08, '#4a3b32', { r: .45 }), 0, 7.3, .86)); if (k === 0) v.add(at(cil(.12, .3, .42, C.oro, 8), 0, 7.2, .93)); t.add(v); }
      t.add(at(caja(.5, .75, .08, VID), 0, 4.4, 1.02), at(caja(.5, .75, .08, VID), 0, 2.4, 1.02));
      g.add(t);
    }
    g.add(at(caja(4.4, .2, 1.1, '#e3d8c2'), 0, .0, 2.0), at(caja(3.6, .2, .6, '#f1e8d6'), 0, .16, 1.8));
    alta(g, IX, IZ, 0, { y: techo(IX, IZ + .6, 3) + .04 }, 'iglesia'); for (const dx of [-3.4, 0, 3.4]) { ocupa(IX + dx, IZ - .4, 2.7); piso(IX + dx, IZ, 3); }
    // atrio: cruz, macetas y dos cipreses
    pon(G(at(caja(.9, .5, .9, '#e3d8c2'), 0, .25, 0), at(caja(.6, .4, .6, '#f1e8d6'), 0, .7, 0), at(caja(.16, 1.5, .16, '#fffaf0'), 0, 1.65, 0), at(caja(.8, .16, .16, '#fffaf0'), 0, 1.95, 0)), IX - 6.6, IZ + 2.6, .7);
    for (const s of [-1, 1]) { pon(maceta('#ffd166'), IX + s * 1.5, IZ + 2.9, .5); alta(cipres(1.05), IX + s * 5.6, IZ + .9, .7, {}, 'ciprés'); }
  }
  // palomas dando vueltas a los campanarios
  {
    const m = molde(G(blob(.13, .1, .28, '#ffffff'), at(hoja(.34, .15, '#ffffff'), .34, .04, 0), at(hoja(.34, .15, '#eef1f6'), -.34, .04, 0), at(blob(.08, .08, .09, '#ffffff'), 0, .08, .26)));
    const NPa = 8, im = new T.InstancedMesh(m.geometry, m.material, NPa), d = new T.Object3D(); im.castShadow = false; im.frustumCulled = false; vivo.add(im);
    const vuela = t => { for (let i = 0; i < NPa; i++) { const r = 4.5 + (i % 3) * 1.6, w = .5 + (i % 4) * .07, th = t * w + i * .9; d.position.set(IX + Math.cos(th) * r, 19.6 + (i % 3) * .9 + Math.sin(t * 1.3 + i) * .6, IZ + 1 + Math.sin(th) * r * .8); d.rotation.set(0, -th, Math.sin(t * 10 + i * 2) * .55); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } im.instanceMatrix.needsUpdate = true; };
    vuela(0); im.userData.siempre = true; anim(vuela);
  }

  /* ================= EL MERCADO (junto a la tienda) ================= */
  {
    const n = nTienda, colores = [['#f06595', '#fffaf0'], ['#ffc93d', '#fffaf0'], ['#19b8a6', '#fffaf0']];
    [[-25.3, -.1, 1], [-24.2, 3.2, 0], [-25.3, 6.5, 2]].forEach(([x, z, i]) => { const p = puestoV(colores[i][0], colores[i][1]); pon(cil(2.0, 2.1, .3, '#e3cfa6', 12), x, z, 0, { y: techo(x, z, 1.5) - .1 }); alta(p, x, z, 1.9, { ry: Math.atan2(n.x - x, n.z - z), y: techo(x, z, 1.5) + .04 }, 'puesto'); piso(x, z, 2.2); });
    // portales: galería de arcos con tejado, detrás de los puestos
    const g = new T.Group(), Lg = 13, W = '#fffaf0', Y = '#ffd166', vano = (Lg - .8) / 5;
    g.add(at(caja(Lg + .4, .3, 3.2, '#e3d8c2'), 0, .0, 0), at(caja(Lg, 3.4, 1.4, Y), 0, 1.85, -.8), at(caja(Lg + .3, .6, .7, W), 0, 4.15, 1.15), at(caja(Lg + .3, .5, 2.6, W), 0, 4.2, -.2));
    const tj = caja(Lg + .7, .22, 3.7, '#d9603f'); tj.rotation.x = .3; g.add(at(tj, 0, 4.95, .1), at(caja(Lg + .7, .3, .4, '#cf5a3e'), 0, 5.5, -1.55));
    for (let i = 0; i <= 5; i++) g.add(at(caja(.46, 2.6, .46, W), -Lg / 2 + .4 + i * vano, 1.45, 1.15), at(caja(.6, .2, .6, Y), -Lg / 2 + .4 + i * vano, 2.72, 1.15));
    for (let i = 0; i < 5; i++) { const x = -Lg / 2 + .4 + (i + .5) * vano; g.add(at(K.torus(f2(vano / 2 - .08), .2, W, PI), x, 2.78, 1.15), at(K.box(1.0, 1.9, .1, i % 2 ? '#7a4f2e' : '#46607c', { r: .3 }), x, 1.1, -.08)); }
    g.add(at(P.rotulo('MERCADO', 3.4, .62, '#fffaf0', '#c9553b'), 0, 4.16, 1.52));
    const ax = n.x + 9.4, az = n.z + .6; alta(g, ax, az, 0, { ry: -PI / 2, y: techo(ax, az, 1.5) + .12 }, 'portales'); for (let k = -3; k <= 3; k++) { ocupa(ax, az + k * 2, 1.9); piso(ax, az + k * 2, 2.2); }
    // cajones de fruta, costales y canastos entre los puestos
    const fruta = c => { const g2 = G(at(caja(.8, .4, .6, '#dba96c'), 0, .2, 0)); for (let i = 0; i < 5; i++) g2.add(at(flor(.16, c), -.26 + (i % 3) * .26, .48 + (i > 2 ? .12 : 0), i > 2 ? 0 : (i % 2 ? .12 : -.12))); return g2; };
    const costal = c => G(at(blob(.36, .42, .32, c), 0, .36, 0), at(blob(.2, .1, .18, mix(c, '#000000', .12)), 0, .76, 0));
    for (let i = 0; i < 14; i++) { const q = i < 9 ? afuera(n, rr(3.6, 6.6), rr(-7, 7)) : { x: rr(-27, -23), z: rr(-2.5, 9) }; if (!libre(q.x, q.z, .6) || dCam(q.x, q.z) < 2.9) continue; const k = i % 4; pon(k === 0 ? fruta(pick(['#ff8a3c', '#f0564f', '#ffd23e', '#8fd070'])) : k === 1 ? costal(pick(['#e6d3a8', '#d9c08a'])) : k === 2 ? P.caja(.7) : P.barril(), q.x, q.z, .6, { ry: rr(0, TAU) }); }
  }

  /* ================= PARADAS DE TRUFI ================= */
  const paradas = {};
  {
    const rot = P.rotulo('TRUFI', 1.6, .46, '#ff8a3c', '#ffffff');
    nTrufi.forEach((n, i) => {
      const q = afuera(n, 3.7), g = new T.Group(), c = '#ff8a3c';
      g.add(at(K.box(2.9, .16, 1.4, c, { r: .4 }), 0, 2.3, 0), at(caja(2.6, 1.5, .06, '#bfe6f5'), 0, 1.45, -.6), at(caja(2.3, .1, .5, '#dba96c'), 0, .5, -.3), at(caja(.1, .5, .46, '#4a5061'), .9, .25, -.3), at(caja(.1, .5, .46, '#4a5061'), -.9, .25, -.3), at(caja(3.0, .12, 1.5, '#e3d8c2'), 0, .0, 0));
      for (const s of [-1, 1]) g.add(at(cil(.06, .06, 2.3, '#ffffff', 6), s * 1.3, 1.15, -.6), at(cil(.06, .06, 2.3, '#ffffff', 6), s * 1.3, 1.15, .55));
      g.add(at(new T.Mesh(rot.geometry, rot.material), 0, 2.62, .66), at(caja(1.7, .56, .08, c), 0, 2.62, .6));
      pon(g, q.x, q.z, 1.6, { ry: q.ang, y: techo(q.x, q.z, 1) + .04 }); piso(q.x, q.z, 1.8);
      // el trufi estacionado junto a la acera, pasando la parada (así se ve desde la cámara que sigue al jugador)
      const p = afuera(n, 4.5, 3.3), tr = funde(trufiV(i ? '#2fbf6b' : '#ffc93d')), y = techo(p.x, p.z, 1.2) + .03; tr.scale.setScalar(.86); tr.position.set(p.x, y, p.z); tr.rotation.y = n.dir; vivo.add(tr); ocupa(p.x, p.z, 2.2); piso(p.x, p.z, 1.6);
      const luces = [-1, 1].map(s => { const b = blob(.2, .2, .1, '#fff3b0', { glow: 2 }); b.castShadow = false; b.visible = false; b.position.set(s * .6, .86, 1.84); tr.add(b); return b; });
      paradas[n.id] = { tr, y, luces, x: p.x, z: p.z };
    });
  }

  /* ================= LAS CASAS ================= */
  casa(-63.6, -17.3, { pisos: 2, muro: '#ffe9a8', techo: '#e2674a' }); casa(-69.6, -15.4, { muro: '#fffaf0', puerta: '#3b9cf2' }); casa(-75.3, -13.8, { muro: '#ffd9b8' });
  casa(-36.2, -18.7, { pisos: 2, muro: '#fff1c9', techo: '#d9603f', puerta: '#2fbf6b', jardin: 0 });
  casa(-53.6, 26.2, { muro: '#fffaf0', techo: '#e8845c', jardin: 0 }); casa(-59.6, 25.8, { muro: '#ffe9a8', puerta: '#f0564f' }); casa(-65.9, 24.6, { muro: '#ffc9a3' }); casa(-71.6, 22.9, { muro: '#fff1c9', puerta: '#19b8a6' });
  casa(-12.6, 14.9, { muro: '#ffe1d6', techo: '#e2674a' });
  pon(tendedero(), -67.2, 26.3, 1.2, { ry: .3 }); pon(tendedero(), -72.6, -17.6, 1.2, { ry: -.5 });

  /* ================= LA CANCHITA ================= */
  {
    const cx = -19.3, cz = 21.0, g = new T.Group(), y = techo(cx, cz, 3.5) + .04;
    g.add(at(caja(8.2, .7, 4.8, '#58bd55'), 0, -.3, 0), at(caja(.08, .02, 4.4, '#ffffff'), 0, .06, 0));
    for (const s of [-1, 1]) g.add(at(caja(7.8, .02, .08, '#ffffff'), 0, .06, s * 2.2), at(caja(.08, .02, 4.4, '#ffffff'), s * 3.9, .06, 0), at(cil(.05, .05, 1.2, '#ffffff', 6), s * 3.9, .6, .8), at(cil(.05, .05, 1.2, '#ffffff', 6), s * 3.9, .6, -.8), at(caja(.06, .06, 1.66, '#ffffff'), s * 3.9, 1.2, 0), at(caja(.5, 1.0, 1.6, '#ffffff', { op: .35 }), s * 4.16, .55, 0));
    const aro = K.torus(.8, .04, '#ffffff'); aro.rotation.x = PI / 2; g.add(at(aro, 0, .07, 0), at(blob(.2, .2, .2, '#fffaf0'), .9, .26, .5));
    g.add(at(caja(3.2, .3, .5, '#dba96c'), 0, .2, 3.0), at(caja(3.2, .3, .5, '#cf9c5f'), 0, .5, 3.45));
    pon(g, cx, cz, 0, { y, ry: .06 }); for (const dx of [-2.6, 0, 2.6]) { ocupa(cx + dx, cz, 2.7); piso(cx + dx, cz, 2.9); }
  }

  /* ================= RINCONES ================= */
  let zorro = null, zy = 0;
  // el ladrón: un zorrito con antifaz sentado sobre su botín
  {
    const q = afuera(nRobo, 3.5, -.3), g = new T.Group(), N1 = '#ff8a3c', B = '#fffaf0', NG = '#2a2a30';
    g.add(at(caja(.9, .9, .9, '#b97f4c'), 0, .45, 0), at(caja(.94, .12, .94, '#8a5a34'), 0, .16, 0), at(caja(.94, .12, .94, '#8a5a34'), 0, .74, 0), at(blob(.42, .5, .38, N1), 0, 1.3, 0), at(blob(.26, .34, .2, B), 0, 1.24, .24), at(blob(.4, .36, .36, N1), 0, 2.0, .06), at(blob(.2, .15, .22, B), 0, 1.9, .36), at(blob(.06, .05, .05, NG), 0, 1.94, .57));
    g.add(at(caja(.74, .14, .1, NG), 0, 2.06, .34), at(blob(.06, .06, .04, B), .15, 2.07, .4), at(blob(.06, .06, .04, B), -.15, 2.07, .4));
    for (const s of [-1, 1]) { const o = cil(.02, .15, .34, N1, 4); g.add(at(o, s * .24, 2.42, .02), at(blob(.1, .22, .1, N1), s * .3, .98, .34), at(blob(.11, .1, .16, NG), s * .22, .9, .5)); }
    const cola = blob(.2, .2, .5, N1); cola.rotation.x = -.7; g.add(at(cola, .42, 1.2, -.42), at(blob(.14, .14, .2, B), .42, 1.52, -.72));
    g.add(at(blob(.42, .46, .4, '#d9c08a'), -.86, .42, .2), at(blob(.16, .1, .16, '#c9ad70'), -.86, .9, .2), at(cil(.14, .14, .05, C.oro, 8), -.5, .04, .7), at(cil(.14, .14, .05, C.oro, 8), -.2, .04, .92), at(cil(.14, .14, .05, C.oro, 8), -.75, .08, .82));
    zorro = funde(g); zy = alto(q.x, q.z); zorro.position.set(q.x, zy, q.z); zorro.rotation.y = q.ang; vivo.add(zorro); ocupa(q.x, q.z, 1.1);
  }
  // placitas de las estrellas: media luna de macetas
  nEstrellas.forEach(n => { for (let i = -2; i <= 2; i++) for (const s of [1, -1]) { const q = lado(n, 3.3 - Math.abs(i) * .12, s, i * 1.25); if (libre(q.x, q.z, .5) && dCam(q.x, q.z) > 2.7 && Math.abs(alto(q.x, q.z) - n.y) < .8) pon(i % 2 ? maceta('#ffd166') : maceta(), q.x, q.z, .5); } });
  // bienvenida al llegar por la escalera
  { const n = tab.S1[tab.S1.length - 1], m = tab.S1[tab.S1.length - 2], q = lado(n, 3.4, -1, 2.2); const lv = P.letrero('EL VALLE', '#b97f4c'), r0 = lv.children[2], r1 = new T.Mesh(r0.geometry, r0.material); r1.rotation.y = PI; r1.position.set(0, 2.3, -.08); lv.add(r1); pon(lv, q.x, q.z, .7, { ry: Math.atan2(m.x - q.x, m.z - q.z) }); }

  /* ================= VECINOS, PERROS Y CHACRAS ================= */
  // vecinitos de juguete: cuerpo de bolo, cabeza redonda y sombrero
  const PIEL = ['#ffd9b8', '#e8b98f', '#c98d62'], ROPA = ['#f0564f', '#3b9cf2', '#ffd23e', '#2fbf6b', '#a66bf0', '#ff8fb1', '#19b8a6', '#ff8a3c'];
  function vecino(tipo = 0) {
    const c = pick(ROPA), g = G(at(cil(.15, .27, .66, c, 8), 0, .33, 0), at(blob(.2, .2, .2, pick(PIEL)), 0, .86, 0));
    if (tipo === 0) g.add(at(cil(.3, .32, .04, '#f1e0b0', 8), 0, 1.02, 0), at(blob(.17, .12, .17, '#f1e0b0'), 0, 1.06, 0));          // sombrero de paja
    else if (tipo === 1) g.add(at(blob(.2, .12, .2, '#4a3b32'), 0, 1.0, 0), at(cil(.24, .24, .03, '#4a3b32', 8), 0, .98, 0), at(blob(.07, .2, .07, '#2a2a30'), .17, .62, -.1), at(blob(.07, .2, .07, '#2a2a30'), -.17, .62, -.1), at(cil(.3, .34, .3, mix(c, '#ffffff', .3), 8), 0, .2, 0));   // bombín, trenzas y pollera
    else g.add(at(blob(.21, .14, .21, pick(['#4a3b32', '#7a4f2e', '#2a2a30'])), 0, .98, -.03));                                          // pelo
    g.scale.setScalar(1.18); return g;
  }
  const gente = (x, z, ry, tipo) => { if (libre(x, z, .35) && dCam(x, z) > 2.5) pon(vecino(tipo), x, z, .35, { ry }); };
  gente(PX + 1.6, PZ + 2.9, 2.6, 1); gente(PX - 1.0, PZ - 3.2, .4, 2); gente(PX + 2.9, PZ - 1.2, 1.9, 0); gente(-26.6, 4.4, 1.4, 1); gente(-26.9, 1.4, 1.2, 0);
  gente(IX + .8, IZ + 3.4, 0, 1); gente(IX - 1.2, IZ + 3.8, .3, 2); gente(L.x + RX - 2.6, PVZ + .1, -PI / 2, 2);
  nTrufi.forEach((n, i) => { const q = afuera(n, 3.2, 1.2 - i * 2.4); gente(q.x, q.z, q.ang, i); });
  { const ux = (nMirador.x - SX), uz = (nMirador.z - SZ), l = Math.hypot(ux, uz); pon(vecino(0), nMirador.x + ux / l * 3.4 + .5, nMirador.z + uz / l * 3.4 - .9, 0, { y: nMirador.y + .3, ry: Math.atan2(ux, uz) }); }
  const perro = (c = '#c98d62') => G(at(blob(.24, .17, .42, c), 0, .17, 0), at(blob(.16, .14, .18, c), .08, .22, .46), at(blob(.07, .05, .1, '#2a2a30'), .1, .2, .62), at(blob(.06, .1, .05, mix(c, '#000000', .25)), .2, .3, .4), at(blob(.06, .1, .05, mix(c, '#000000', .25)), -.04, .3, .42), at(blob(.05, .05, .2, c), -.1, .12, -.5));
  pon(perro(), PX + 3.0, PZ + 2.2, .4, { ry: 2.2, y: yP + .08 }); pon(perro('#fffaf0'), IX + 2.6, IZ + 3.3, .4, { ry: -.6 }); pon(perro('#4a3b32'), -45.2, 21.6, .4, { ry: .9 });
  // chacras al pie del barranco: surcos de colores, una choza, un espantapájaros y dos vacas
  {
    const surco = new T.BoxGeometry(.5, .22, 1), plots = [[-93.5, 22.5, .15, '#8fd070', '#6cc070'], [-87.5, 25.5, .2, '#ffd23e', '#e8b93a'], [-93.0, 28.4, .1, '#c9a6ff', '#a77bf0'], [-86.5, 20.6, .25, '#7fc56f', '#ff8a3c']];
    plots.forEach(([cx, cz, ry, c1, c2]) => {
      if (alto(cx, cz) < .9 || alto(cx, cz) > 4 || !libre(cx, cz, 2.5)) return; const g = new T.Group(); g.add(at(caja(5.0, .3, 3.6, '#b98a5e'), 0, -.06, 0));
      for (let i = 0; i < 6; i++) { const m = M(surco, i % 2 ? c1 : c2); m.scale.set(1, 1, 3.3); g.add(at(m, -1.88 + i * .75, .18, 0)); }
      pon(g, cx, cz, 2.9, { ry, y: techo(cx, cz, 2.2) + .05 }); for (const dx of [-1.6, 1.6]) piso(cx + dx, cz, 2.3);
    });
    if (libre(-90.2, 17.8, 2.4)) { pon(P.casa({ w: 3.4, d: 3.0, muro: '#ffe9a8', techo: '#d9c08a', tipo: 'paja' }), -90.2, 17.8, 2.4, { ry: .9 }); piso(-90.2, 17.8, 2); }
    const esp = G(at(cil(.05, .06, 1.9, '#b97f4c', 6), 0, .95, 0), at(caja(1.5, .08, .08, '#b97f4c'), 0, 1.45, 0), at(blob(.34, .42, .22, '#f0564f'), 0, 1.25, 0), at(blob(.2, .2, .2, '#f1e0b0'), 0, 1.86, 0), at(cil(.3, .32, .04, '#c98d62', 8), 0, 2.02, 0), at(cil(.02, .16, .26, '#c98d62', 6), 0, 2.16, 0));
    if (libre(-90.4, 25.6, .6)) pon(esp, -90.4, 25.6, .6, { ry: 1.2 });
    const vaca = c => { const g = G(at(blob(.42, .36, .7, '#fffaf0'), 0, .72, 0), at(blob(.24, .22, .3, '#fffaf0'), 0, .92, .78), at(blob(.14, .1, .14, '#ffb8c2'), 0, .84, 1.03), at(blob(.2, .16, .26, c), .2, .86, .1), at(blob(.22, .18, .2, c), -.22, .7, -.3)); for (const sx of [-1, 1]) { g.add(at(cil(.07, .07, .5, '#fffaf0', 6), sx * .24, .25, .42), at(cil(.07, .07, .5, '#fffaf0', 6), sx * .24, .25, -.42), at(cil(.01, .05, .14, '#f1e0b0', 5), sx * .14, 1.16, .76)); } return g; };
    for (const [x, z, ry, c] of [[-96.5, 18.6, .7, '#4a3b32'], [-84.0, 28.4, -2, '#c98d62'], [-97.6, 24.8, 2.4, '#4a3b32']]) if (alto(x, z) > .9 && libre(x, z, .9)) pon(vaca(c), x, z, .9, { ry });
  }

  /* ================= ÁRBOLES, FAROLAS Y FLORES POR EL PUEBLO ================= */
  // avenida de jacarandas entre el camino y la costanera, y sueltos por afuera
  const plano = (x, z) => { const y = alto(x, z); return y > 8.5 && y < 9.8 && ter.pend(x, z) < .14; };
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + .12, x = L.x + Math.cos(a) * (RX + 2.9), z = L.z + Math.sin(a) * (RZ + 2.7); if (plano(x, z) && dCam(x, z) >= 5.1 && !enCamara(x, z, 1.4) && libre(x, z, 1.3) && Math.hypot(x - PX, z - PZ) > PR + 2.6) { alta(i % 3 === 2 ? molle(.85) : jacaranda(rr(.8, .95)), x, z, 1.2, {}, 'árbol'); if (i % 3 !== 2) jacas.push([x, z]); } }
  siembra(16, [-82, -8, -24, 30], 1.5, (x, z) => { if (rnd() < .6) { jacas.push([x, z]); return jacaranda(rr(.85, 1.1)); } return molle(rr(.85, 1.05)); }, { si: (x, z) => plano(x, z) && dCam(x, z) >= 5.3 && !enCamara(x, z, 1.6) && !enCalle(x, z) && qLag(x, z) > 1.25 && Math.hypot(x - nTienda.x, z - nTienda.z) > 10 });
  // farolas, bancos y macizos pegados al camino (todo bajo)
  [...tab.V].forEach((n, i) => {
    const q = afuera(n, 3.25, 2.9); if (i % 2 === 0 && plano(q.x, q.z) && libre(q.x, q.z, .5) && dCam(q.x, q.z) > 3 && Math.hypot(q.x - zorro.position.x, q.z - zorro.position.z) > 4.5) pon(farola(), q.x, q.z, .4, { ry: q.ang - PI / 2 });
    const a = lado(n, 3.3, 1, 2.9), b = lado(n, 3.3, -1, 2.9), inn = Math.hypot(a.x - L.x, a.z - L.z) < Math.hypot(b.x - L.x, b.z - L.z) ? a : b;
    if (plano(inn.x, inn.z) && libre(inn.x, inn.z, 1.1) && dCam(inn.x, inn.z) > 3 && !enCalle(inn.x, inn.z)) pon(i % 3 === 0 ? gira(banco(), 0) : i % 3 === 1 ? macizo(rr(1.6, 2.2), .8, 5) : maceta(pick(['#e8a27c', '#ffd166', '#fffaf0'])), inn.x, inn.z, 1.0, { ry: inn.ang });
  });
  siembra(46, [-84, -6, -24, 30], .7, () => rnd() < .5 ? mata(rr(.4, .7)) : gira(macizo(rr(1.2, 1.8), .7, 4), rr(0, TAU)), { si: (x, z) => plano(x, z) && dCam(x, z) > 3 && !enCalle(x, z) && qLag(x, z) > 1.22 });
  // matas y cactus agarrados a los barrancos, y árboles al pie
  siembra(46, [-100, -4, -27, 33], 1.0, () => rnd() < .75 ? mata(rr(.6, 1.1), pick(['#5fb56a', '#4fae6c', '#7fc56f']), 1) : cactus(rr(.8, 1.2)), { y0: 3, y1: 8.6, pend: 1.6, bio: [2], si: (x, z) => ter.pend(x, z) > .3 && dCam(x, z) > 3.2 });
  siembra(20, [-101, -72, -24, 31], 1.6, (x, z) => { if (rnd() < .5) { jacas.push([x, z]); return jacaranda(rr(.9, 1.2)); } return molle(rr(.9, 1.2)); }, { y0: .9, y1: 5.5, pend: .22, bio: [1, 2], si: (x, z) => dCam(x, z) > 5.5 && !enCamara(x, z, 1.6) && Math.hypot(x - SX, z - SZ) > 15 });
  siembra(12, [-72, -30, -29, -21.5], 1.5, () => rnd() < .5 ? P.pino(rr(.8, 1.1)) : molle(rr(.9, 1.1)), { y0: 1.5, y1: 8, pend: .3, si: (x, z) => dCam(x, z) > 5.5 });
  // pétalos morados caídos bajo las jacarandas
  if (jacas.length) tapiz({ n: 300, caja: () => { const j = pick(jacas), a = rr(0, TAU), r = rr(.3, 2.6); return [j[0] + Math.cos(a) * r, j[1] + Math.sin(a) * r]; }, geo: new T.OctahedronGeometry(.11, 0).scale(1, .22, 1), colores: MOR, escala: [.7, 1.4], pend: .3, dy: .03 });

  /* ================= COMETAS Y BARCAS ================= */
  {
    const H = 9.5, D = 5.5, g = new T.Group(), rom = M(OCT, '#ffffff'); rom.scale.set(.8, 1.05, .04); rom.rotation.x = -.5;
    g.add(P.barra([0, 0, 0], [0, H, D], .025, '#ffffff'), at(rom, 0, H, D)); for (let i = 1; i <= 4; i++) { const m = M(OCT, '#ffffff'); m.scale.set(.16, .16, .03); g.add(at(m, Math.sin(i * 1.3) * .25, H - 1.0 - i * .55, D + .5 + i * .28)); }
    const m = molde(g), sitios = [[-60.5, 27.2, '#f0564f', .2], [-46, 27.6, '#ffd23e', -.3], [-17.5, 23.6, '#3b9cf2', .5]], im = new T.InstancedMesh(m.geometry, m.material, sitios.length), d = new T.Object3D(), cl = new T.Color();
    im.castShadow = false; im.frustumCulled = false; sitios.forEach((s, i) => im.setColorAt(i, cl.set(s[2]))); vivo.add(im);
    const ys = sitios.map(s => alto(s[0], s[1]) + .9), ondea = t => { sitios.forEach((s, i) => { d.position.set(s[0], ys[i], s[1]); d.rotation.set(Math.sin(t * .8 + i * 2) * .1, s[3] + Math.sin(t * .5 + i) * .22, Math.sin(t * .63 + i) * .08); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.instanceMatrix.needsUpdate = true; };
    ondea(0); im.userData.siempre = true; anim(ondea);
    sitios.forEach(s => pon(G(at(blob(.2, .3, .2, '#3b9cf2'), 0, .45, 0), at(blob(.16, .16, .16, '#ffd9b8'), 0, .86, 0), at(blob(.17, .1, .17, '#7a4f2e'), 0, .96, -.02)), s[0], s[1], .4));
  }
  {
    const b = molde(P.barca('#ffffff', '#ffffff')), lista = [[-112, -8, '#f27b5c', .6], [-109, 16, '#3b9cf2', 2.2], [-116, 5, '#ffd23e', -1]], im = new T.InstancedMesh(b.geometry, b.material, lista.length), d = new T.Object3D(), cl = new T.Color();
    im.castShadow = false; im.frustumCulled = false; lista.forEach((s, i) => im.setColorAt(i, cl.set(s[2]))); vivo.add(im);
    const flota = t => { lista.forEach((s, i) => { d.position.set(s[0] + Math.sin(t * .12 + i * 2) * 2.5, .05 + Math.sin(t * 1.2 + i) * .08, s[1] + Math.cos(t * .1 + i) * 2); d.rotation.set(Math.sin(t * 1.1 + i) * .05, s[3] + Math.sin(t * .1 + i) * .4, Math.sin(t * .9 + i * 2) * .06); d.scale.setScalar(1.7); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.instanceMatrix.needsUpdate = true; };
    flota(0); im.userData.siempre = true; anim(flota);
    for (const [x, z, r] of [[-106, -14, 1.6], [-107.5, -12.4, 1.0], [-105, 24, 1.4], [-108, 11, 1.1]]) pon(G(blob(r * 1.2, r * .9, r, '#c2b9b2'), at(blob(r * .6, r * .5, r * .55, '#d6cfc4'), r * .9, -.1, r * .3)), x, z, 0, { y: -.1 });
  }

  limpiaPasto(enCalle);
  ctx.lugar('valle', { x: -47, z: 3, d: 82, az: .22, el: .6 });

  /* ================= EFECTOS ================= */
  let sem = 4242; const az = () => (sem = sem * 16807 % 2147483647) / 2147483647, ar = (a, b) => a + (b - a) * az();
  const activos = [];
  const corre = (dur, f, fin) => activos.push({ t: 0, dur, f, fin });
  anim((t, dt) => { for (let i = activos.length - 1; i >= 0; i--) { const a = activos[i]; a.t += dt; a.f(Math.min(1, a.t / a.dur), a.t, dt); if (a.t >= a.dur) { activos.splice(i, 1); if (a.fin) a.fin(); } } });
  // chispas: confeti, fuegos, monedas
  const NP = 150, chis = new T.InstancedMesh(new T.OctahedronGeometry(.17, 0), new T.MeshBasicMaterial({ color: '#ffffff' }), NP), cp = [], dm = new T.Object3D(), cc = new T.Color(); let cN = 0;
  chis.frustumCulled = false; chis.visible = false; chis.castShadow = false; chis.userData.siempre = true; vivo.add(chis);
  dm.scale.setScalar(0); dm.updateMatrix(); for (let i = 0; i < NP; i++) { cp.push({ v: 0 }); chis.setMatrixAt(i, dm.matrix); chis.setColorAt(i, cc.set('#ffffff')); }
  function chispa(x, y, z, vx, vy, vz, col, vida, tam = 1, g = 9) { cN = (cN + 1) % NP; Object.assign(cp[cN], { x, y, z, vx, vy, vz, v: vida, v0: vida, tam, g, giro: ar(0, 6) }); chis.setColorAt(cN, cc.set(col)); chis.instanceColor.needsUpdate = true; chis.visible = true; }
  anim((t, dt) => {
    if (!chis.visible) return; let vivas = 0;
    for (let i = 0; i < NP; i++) { const p = cp[i]; if (p.v0 === undefined) continue; if (p.v > 0) { p.v -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } const k = Math.max(0, p.v / p.v0); dm.position.set(p.x, p.y, p.z); dm.rotation.set(p.giro + t * 3, p.giro * 2 + t * 2, 0); dm.scale.setScalar(p.v > 0 ? p.tam * (.3 + .7 * Math.min(1, k * 2.5)) : 0); dm.updateMatrix(); chis.setMatrixAt(i, dm.matrix); if (p.v > 0) vivas++; }
    chis.instanceMatrix.needsUpdate = true; if (!vivas) chis.visible = false;
  });
  const FUEGO = ['#ff5a7a', '#ffd23e', '#5ad1ff', '#8dff8a', '#ff9d3c', '#d59bff', '#ffffff'];
  const estalla = (x, y, z, col, n = 22, v = 5, tam = 1) => { for (let i = 0; i < n; i++) { const a = ar(0, TAU), e = ar(-1, 1), c = Math.sqrt(1 - e * e), s = v * ar(.55, 1); chispa(x, y, z, Math.cos(a) * c * s, e * s + 1.2, Math.sin(a) * c * s, i % 5 === 0 ? '#ffffff' : col, ar(.9, 1.4), ar(.8, 1.3) * tam, 4.5); } };

  // MIRADOR: fuegos artificiales desde la terraza y monedas que saltan
  ctx.efecto('mirador', n => {
    const plan = [[0, 0], [.3, 2], [.6, 1], [.95, 0], [1.3, 2], [1.6, 1], [1.95, 0], [2.25, 2]]; let k = 0, mon = 0;
    corre(3.2, (q, tt) => {
      while (k < plan.length && tt >= plan[k][0]) { const f = fuegos[plan[k][1]], col = FUEGO[(k * 2 + plan[k][1]) % FUEGO.length], alt = ar(2.8, 4.8), dx = ar(-.8, .8), dz = ar(-.8, .8); k++; corre(.4, (u, t2, dt) => { chispa(f.x + dx * u, f.y + alt * u, f.z + dz * u, ar(-.3, .3), -.5, ar(-.3, .3), '#fff3b0', .3, .9, 2); }, () => estalla(f.x + dx, f.y + alt, f.z + dz, col, 16, 4.2, 1.7)); }
      while (mon < 12 && tt >= .15 + mon * .12) { const a = mon / 12 * TAU; chispa(n.x + Math.cos(a) * 1.5, n.y + .5, n.z + Math.sin(a) * 1.5, Math.cos(a) * 1.2, ar(5, 7), Math.sin(a) * 1.2, mon % 3 ? '#ffc93d' : '#fff3b0', 1.1, 1.6, 12); mon++; }
    });
    return 3.2;
  });

  // TRUFI: el minibús de la parada brinca, toca bocina y prende las luces
  const bocina = (p, t0, dur) => {
    p.ver = (p.ver || 0) + 1; const v = p.ver, tr = p.tr, fx = Math.sin(tr.rotation.y), fz = Math.cos(tr.rotation.y); let pit = t0;
    corre(t0 + dur, (q, tt) => {
      if (p.ver !== v || tt < t0) return; const u = (tt - t0) / dur, e = Math.max(0, 1 - u * .5), s = Math.abs(Math.sin((tt - t0) * 9)) * e;
      tr.position.y = p.y + s * .34; tr.scale.set(.86 * (1 + s * .06), .86 * (1 - s * .1 + Math.max(0, Math.sin(tt * 18)) * .05), .86 * (1 + s * .04)); tr.rotation.z = Math.sin(tt * 13) * .05 * e;
      p.luces.forEach(l => { l.visible = Math.sin(tt * 16) > -.2; });
      if (tt > pit) { pit += .22; for (const s2 of [-1, 1]) chispa(p.x + fx * 1.7 + fz * s2 * .5, p.y + 1.9, p.z + fz * 1.7 - fx * s2 * .5, fx * 1.6 + ar(-1, 1), ar(2.5, 4), fz * 1.6 + ar(-1, 1), pick2(['#ffd23e', '#ffffff', '#ff8a3c', '#5ad1ff']), .8, 1.4, 4); }
    }, () => { if (p.ver !== v) return; tr.position.y = p.y; tr.scale.setScalar(.86); tr.rotation.z = 0; p.luces.forEach(l => { l.visible = false; }); });
  };
  ctx.efecto('trufi', n => {
    const p = paradas[n.id] || Object.values(paradas)[0]; if (!p) return 0; const q = n.otro != null && n.otro !== n.id ? paradas[n.otro] : null;
    bocina(p, 0, 1.2); if (q) bocina(q, 1.2, 1.2);       // el jugador salta de una parada a la otra: bocina al salir y al llegar
    return 2.4;
  });
  const pick2 = a => a[Math.floor(az() * a.length)];

  // ROBO: las monedas saltan de la casilla; en el valle, el zorro brinca y se las lleva (sirve para cualquier casilla de robo de la isla)
  ctx.efecto('robo', n => {
    const mio = n === nRobo && zorro, dx = mio ? zorro.position.x - n.x : 0, dz = mio ? zorro.position.z - n.z : 0; let k = 0;
    corre(2.0, (q, tt) => {
      while (k < 10 && tt >= k * .09) { const a = k / 10 * TAU; chispa(n.x + Math.cos(a) * .7, n.y + .5, n.z + Math.sin(a) * .7, mio ? dx * .92 + Math.cos(a) * .4 : Math.cos(a) * 1.6, ar(5, 6.4), mio ? dz * .92 + Math.sin(a) * .4 : Math.sin(a) * 1.6, k % 3 ? '#ffc93d' : '#fff3b0', 1.1, 1.1, 11); k++; }
      if (mio) { const e = Math.max(0, 1 - q); zorro.position.y = zy + Math.abs(Math.sin(tt * 7)) * e * .55; zorro.rotation.z = Math.sin(tt * 14) * .08 * e; }
    }, () => { if (mio) { zorro.position.y = zy; zorro.rotation.z = 0; } });
    return 2.0;
  });

  // BLOQUEO: vallas, llantas y conos que salen del suelo y cierran el paso
  const bq = new T.Group(), GIRO_EV = -.9; bq.visible = false; vivo.add(bq);
  const bandera = new T.Group();
  {
    const g = new T.Group(), valla = () => { const v = new T.Group(); for (let i = 0; i < 6; i++) v.add(at(caja(.42, .46, .12, i % 2 ? '#fffaf0' : '#f0564f'), -1.05 + i * .42, 1.0, 0)); for (let i = 0; i < 6; i++) v.add(at(caja(.42, .2, .1, i % 2 ? '#f0564f' : '#fffaf0'), -1.05 + i * .42, .52, 0)); for (const s of [-1, 1]) v.add(at(caja(.12, 1.3, .12, '#4a5061'), s * 1.12, .65, 0), at(caja(.14, .1, .8, '#4a5061'), s * 1.12, .05, 0)); return v; };
    const cono = () => G(at(caja(.5, .06, .5, '#ff7a1a'), 0, .03, 0), at(cil(.05, .2, .62, '#ff7a1a', 8), 0, .36, 0), at(cil(.11, .15, .14, '#ffffff', 8), 0, .36, 0));
    const llanta = y => { const l = K.torus(.3, .16, '#2a2a30'); l.rotation.x = PI / 2; return at(l, 0, y, 0); };
    g.add(at(valla(), -.5, 0, 0), at(gira(valla(), .22), 1.5, 0, .35));
    g.add(at(G(llanta(.16), llanta(.46), llanta(.76)), -2.5, 0, .2), at(G(llanta(.16), llanta(.46)), -3.2, 0, -.3));
    g.add(at(cono(), 2.9, 0, -.2), at(cono(), 3.5, 0, .5), at(cono(), -1.6, 0, .9));
    // el cartel mira hacia donde se pone la cámara de evento (adelante y a un lado de la casilla)
    g.add(at(gira(G(at(cil(.05, .06, 2.5, '#b97f4c', 6), 0, 1.25, 0), at(caja(2.3, .7, .08, '#ffd23e'), 0, 2.25, 0)), GIRO_EV), -.5, 0, -.15));
    bq.add(funde(g, true)); bq.add(at(gira(G(at(P.rotulo('BLOQUEO', 2.16, .58, '#ffd23e', '#2b2530'), 0, 2.25, .05)), GIRO_EV), -.5, 0, -.15));
    bandera.add(at(cil(.04, .04, 2.0, '#ffffff', 6), 0, 1.0, 0), at(caja(.8, .18, .04, '#f0564f'), .44, 1.86, 0), at(caja(.8, .18, .04, '#ffd23e'), .44, 1.68, 0), at(caja(.8, .18, .04, '#2fbf6b'), .44, 1.5, 0));
    const bf = funde(bandera, false); bf.position.set(1.5, .9, .35); bq.add(bf); bq.userData.bandera = bf;
  }
  ctx.efecto('bloqueo', n => {
    const fx = Math.sin(n.dir), fz = Math.cos(n.dir), x = n.x + fx * 2.5, z = n.z + fz * 2.5, y = Math.max(alto(x, z), n.y) + .14; bq.userData.ver = (bq.userData.ver || 0) + 1; const v = bq.userData.ver, bf = bq.userData.bandera;
    bq.position.set(x, y - 2.6, z); bq.rotation.y = n.dir; bq.visible = true;
    for (let i = 0; i < 14; i++) { const s = ar(-3.2, 3.2); chispa(x + fz * s, y + .1, z - fx * s, ar(-1, 1), ar(1.5, 3.5), ar(-1, 1), i % 2 ? '#e3d8c2' : '#cdbb9a', .7, 1.3, 5); }
    corre(3.0, (q, tt) => {
      if (bq.userData.ver !== v) return; const sube = Math.min(1, tt / .38), baja = Math.max(0, (tt - 2.6) / .4), e = 1 - Math.pow(1 - sube, 3), bote = sube >= 1 ? Math.max(0, Math.sin((tt - .38) * 14)) * Math.exp(-(tt - .38) * 6) * .25 : 0;
      bq.position.y = y - 2.6 * (1 - e) + bote - baja * baja * 2.6; bq.rotation.z = Math.sin(tt * 30) * .012 * (sube < 1 ? 1 : 0); bf.rotation.y = Math.sin(tt * 7) * .5; bf.rotation.z = Math.sin(tt * 5) * .12;
    }, () => { if (bq.userData.ver === v) bq.visible = false; });
    return 3.0;
  });
});
