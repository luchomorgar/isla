'use strict';
/* El Valle: un pueblo de valle, verde y tibio, alrededor de su laguna. Desde el cerro lo cuida el Cristo.
   Este archivo solo decora: los caminos, las casillas, el agua de la laguna y el pasto base los pone mundo.js.
   Deja listos los efectos 'mirador', 'trufi' y 'bloqueo' y los lugares 'valle', 'cristo', 'plaza' y 'laguna'. */
MUNDO.zona('valle', ctx => {
  const { T, K, P, C, M, at, mix, pon, siembra, tapiz, alto, lado, libre, ocupa, anim, rnd, rr, pick, PI, ter, vivo, raiz, tab } = ctx;
  const G = P.G, L = ter.LAGUNA, TAU = PI * 2, f2 = v => +v.toFixed(2);
  const CHK = typeof location !== 'undefined' && /chk=1/.test(location.search);
  const nTrufi = tab.V.filter(n => n.tipo === 'trufi'), nTienda = tab.V.find(n => n.tipo === 'tienda'), nRobo = tab.V.find(n => n.tipo === 'robo'), nMirador = tab.CR.find(n => n.sub === 'mirador');
  const nEstrellas = [...tab.V, ...tab.CR].filter(n => n.plaza);   // las placitas donde se posa la estrella viajera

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
  // solares de lo nuevo (cine, parrilla, casita de Frida, estudio, gimnasio, tacos y letreros): ahí no se siembran árboles ni matas al azar
  const LOTES = [[-35.8, -18.4, 4.6], [-36.0, -5.2, 4.1], [-31.0, -5.0, 1.3], [-26.6, 21.4, 3.0], [-45.4, 26.2, 3.0], [-29.8, -15.7, 1.4], [-24.8, -13.6, 1.5], [-66.3, -13.4, 1.2], [-37.7, 22.5, 1.9]];
  const reservado = (x, z, r = 0) => LOTES.some(l => Math.hypot(x - l[0], z - l[1]) < l[2] + r);
  // las casillas del lado norte del lazo: lo alto que quede cerca tapaba al muñeco desde el sur
  const nNorte = tab.V.filter(n => n.z < -8 && n.x > -62 && n.x < -33), tapaNorte = (x, z) => nNorte.some(n => Math.hypot(n.x - x, n.z - z) < 7.4);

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
      if (!im.isInstancedMesh || im.geometry.type === 'BoxGeometry' || im.userData.propio) return; let toco = false;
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
  // con paro de transporte (estado 'paro') frenan despacito y se quedan quietos
  let marcha = 1, marchaObj = 1;
  anim((t, dt) => { marcha += (marchaObj - marcha) * Math.min(1, (dt || .016) * 1.6); });
  ['#2fbf6b', '#ff8a3c', '#3b9cf2'].forEach((c, i) => {
    const tr = funde(trufiV(c)); tr.scale.setScalar(.8); vivo.add(tr); let a = i / 3 * TAU + .4;
    anim((t, dt) => { a += 3.1 * dt * marcha / Math.hypot(RX * Math.sin(a), RZ * Math.cos(a)); const x = L.x + Math.cos(a) * RX, z = L.z + Math.sin(a) * RZ; tr.position.set(x, yRuta(a) + .02 + Math.abs(Math.sin(t * 9 + i)) * .025 * marcha, z); tr.rotation.y = Math.atan2(-RX * Math.sin(a), RZ * Math.cos(a)); });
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
  let sitioFlor = null;      // el puesto turquesa ahora es la florería (se arma más abajo; aquí solo se guarda el sitio)
  {
    const n = nTienda, colores = [['#f06595', '#fffaf0'], ['#ffc93d', '#fffaf0'], ['#19b8a6', '#fffaf0']];
    [[-25.3, -.1, 1], [-24.2, 3.2, 0], [-25.3, 6.5, 2]].forEach(([x, z, i]) => { const p = puestoV(colores[i][0], colores[i][1]), ry = Math.atan2(n.x - x, n.z - z), y = techo(x, z, 1.5) + .04; pon(cil(2.0, 2.1, .3, '#e3cfa6', 12), x, z, 0, { y: techo(x, z, 1.5) - .1 }); if (i === 2) { sitioFlor = { x, z, ry, y }; ocupa(x, z, 1.9); } else alta(p, x, z, 1.9, { ry, y }, 'puesto'); piso(x, z, 2.2); });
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
      // la del lado norte va más afuera y un poco atrás: su techo tapaba al muñeco desde el norte
      const lejos = n.z < 0, q = lejos ? afuera(n, 4.7, -3.9) : afuera(n, 3.7), g = new T.Group(), c = '#ff8a3c';
      g.add(at(K.box(2.9, .16, 1.4, c, { r: .4 }), 0, 2.3, 0), at(caja(2.6, 1.5, .06, '#bfe6f5'), 0, 1.45, -.6), at(caja(2.3, .1, .5, '#dba96c'), 0, .5, -.3), at(caja(.1, .5, .46, '#4a5061'), .9, .25, -.3), at(caja(.1, .5, .46, '#4a5061'), -.9, .25, -.3), at(caja(3.0, .12, 1.5, '#e3d8c2'), 0, .0, 0));
      for (const s of [-1, 1]) g.add(at(cil(.06, .06, 2.3, '#ffffff', 6), s * 1.3, 1.15, -.6), at(cil(.06, .06, 2.3, '#ffffff', 6), s * 1.3, 1.15, .55));
      g.add(at(new T.Mesh(rot.geometry, rot.material), 0, 2.62, .66), at(caja(1.7, .56, .08, c), 0, 2.62, .6));
      pon(g, q.x, q.z, 1.6, { ry: q.ang, y: techo(q.x, q.z, 1) + .04 }); piso(q.x, q.z, 1.8);
      // el trufi estacionado junto a la acera, pasando la parada (así se ve desde la cámara que sigue al jugador)
      const p = lejos ? afuera(n, 4.3, -.2) : afuera(n, 4.5, 3.3), tr = funde(trufiV(i ? '#2fbf6b' : '#ffc93d')), y = techo(p.x, p.z, 1.2) + .03; tr.scale.setScalar(.86); tr.position.set(p.x, y, p.z); tr.rotation.y = n.dir; vivo.add(tr); ocupa(p.x, p.z, 2.2); piso(p.x, p.z, 1.6);
      const luces = [-1, 1].map(s => { const b = blob(.2, .2, .1, '#fff3b0', { glow: 2 }); b.castShadow = false; b.visible = false; b.position.set(s * .6, .86, 1.84); tr.add(b); return b; });
      paradas[n.id] = { tr, y, luces, x: p.x, z: p.z, pq: { x: q.x, z: q.z, ang: q.ang, y: techo(q.x, q.z, 1) + .04 } };
    });
  }

  /* ================= LAS CASAS ================= */
  casa(-63.6, -17.3, { pisos: 2, muro: '#ffe9a8', techo: '#e2674a' }); casa(-69.6, -15.4, { muro: '#fffaf0', puerta: '#3b9cf2' }); casa(-75.3, -13.8, { muro: '#ffd9b8' });
  // (la casa de dos pisos que estaba en (-36.2, -18.7) tapaba la casilla 58 desde el norte: ahí va ahora el Cine Norte, más bajito)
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
  const n0 = ctx.est.children.length;      // (desde aquí, lo sembrado al azar: lo que caiga donde va lo nuevo de esta ronda se quita abajo)
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + .12, x = L.x + Math.cos(a) * (RX + 2.9), z = L.z + Math.sin(a) * (RZ + 2.7); if (plano(x, z) && dCam(x, z) >= 5.1 && !enCamara(x, z, 1.4) && libre(x, z, 1.3) && Math.hypot(x - PX, z - PZ) > PR + 2.6 && !reservado(x, z, 1.2)) { if (tapaNorte(x, z)) { const c = pick(MOR), mb = G(at(blob(.95, .62, .85, c), 0, .55, 0), at(blob(.6, .48, .6, mix(c, '#ffffff', .25)), .45, .85, .2), at(blob(.55, .42, .5, '#5fb56a'), -.6, .4, -.3)); mb.rotation.y = a; pon(mb, x, z, 1); jacas.push([x, z]); continue; } alta(i % 3 === 2 ? molle(.85) : jacaranda(rr(.8, .95)), x, z, 1.2, {}, 'árbol'); if (i % 3 !== 2) jacas.push([x, z]); } }
  siembra(16, [-82, -8, -24, 30], 1.5, (x, z) => { if (rnd() < .6) { jacas.push([x, z]); return jacaranda(rr(.85, 1.1)); } return molle(rr(.85, 1.05)); }, { si: (x, z) => plano(x, z) && dCam(x, z) >= 5.3 && !enCamara(x, z, 1.6) && !enCalle(x, z) && qLag(x, z) > 1.25 && Math.hypot(x - nTienda.x, z - nTienda.z) > 10 && !reservado(x, z, 1.6) && !tapaNorte(x, z) });
  // farolas, bancos y macizos pegados al camino (todo bajo)
  [...tab.V].forEach((n, i) => {
    const q = afuera(n, 3.25, 2.9); if (i % 2 === 0 && plano(q.x, q.z) && libre(q.x, q.z, .5) && !reservado(q.x, q.z, .4) && dCam(q.x, q.z) > 3 && Math.hypot(q.x - zorro.position.x, q.z - zorro.position.z) > 4.5) pon(farola(), q.x, q.z, .4, { ry: q.ang - PI / 2 });
    const a = lado(n, 3.3, 1, 2.9), b = lado(n, 3.3, -1, 2.9), inn = Math.hypot(a.x - L.x, a.z - L.z) < Math.hypot(b.x - L.x, b.z - L.z) ? a : b;
    if (plano(inn.x, inn.z) && libre(inn.x, inn.z, 1.1) && dCam(inn.x, inn.z) > 3 && !enCalle(inn.x, inn.z) && !reservado(inn.x, inn.z, 1)) pon(i % 3 === 0 ? gira(banco(), 0) : i % 3 === 1 ? macizo(rr(1.6, 2.2), .8, 5) : maceta(pick(['#e8a27c', '#ffd166', '#fffaf0'])), inn.x, inn.z, 1.0, { ry: inn.ang });
  });
  siembra(46, [-84, -6, -24, 30], .7, () => rnd() < .5 ? mata(rr(.4, .7)) : gira(macizo(rr(1.2, 1.8), .7, 4), rr(0, TAU)), { si: (x, z) => plano(x, z) && dCam(x, z) > 3 && !enCalle(x, z) && qLag(x, z) > 1.22 && !reservado(x, z, .7) });
  // matas y cactus agarrados a los barrancos, y árboles al pie
  siembra(46, [-100, -4, -27, 33], 1.0, () => rnd() < .75 ? mata(rr(.6, 1.1), pick(['#5fb56a', '#4fae6c', '#7fc56f']), 1) : cactus(rr(.8, 1.2)), { y0: 3, y1: 8.6, pend: 1.6, bio: [2], si: (x, z) => ter.pend(x, z) > .3 && dCam(x, z) > 3.2 });
  siembra(20, [-101, -72, -24, 31], 1.6, (x, z) => { if (rnd() < .5) { jacas.push([x, z]); return jacaranda(rr(.9, 1.2)); } return molle(rr(.9, 1.2)); }, { y0: .9, y1: 5.5, pend: .22, bio: [1, 2], si: (x, z) => dCam(x, z) > 5.5 && !enCamara(x, z, 1.6) && Math.hypot(x - SX, z - SZ) > 15 });
  siembra(12, [-72, -30, -29, -21.5], 1.5, () => rnd() < .5 ? P.pino(rr(.8, 1.1)) : molle(rr(.9, 1.1)), { y0: 1.5, y1: 8, pend: .3, si: (x, z) => dCam(x, z) > 5.5 });
  // solares de lo nuevo (café de juegos de mesa, molle de la orilla, futbolín, hinchas): se quitan las matas, macizos y bancos que cayeron ahí;
  // se hace después de sembrar para que el azar de todo lo demás quede igual que antes
  { const NUEVOS = [[-61.4, -2.5, 3.75], [-44.06, 10.76, 1.4], [-31.0, 10.4, 2.1], [-18.8, 17.95, 2.0]], dentro = (x, z) => NUEVOS.some(l => Math.hypot(x - l[0], z - l[1]) < l[2] + .3); let k = 0;
    for (let i = ctx.est.children.length - 1; i >= n0; i--) { const o = ctx.est.children[i]; if (dentro(o.position.x, o.position.z)) { ctx.est.remove(o); k++; } }
    for (let i = jacas.length - 1; i >= 0; i--) if (dentro(jacas[i][0], jacas[i][1])) { jacas.splice(i, 1); if (CHK) console.warn('valle: quité una jacaranda (cambia el azar de los pétalos)'); }
    if (CHK) console.info('valle: quité ' + k + ' cosas sembradas donde va lo nuevo'); }
  // pétalos morados caídos bajo las jacarandas
  if (jacas.length) tapiz({ n: 300, caja: () => { const j = pick(jacas), a = rr(0, TAU), r = rr(.3, 2.6); return [j[0] + Math.cos(a) * r, j[1] + Math.sin(a) * r]; }, geo: new T.OctahedronGeometry(.11, 0).scale(1, .22, 1), colores: MOR, escala: [.7, 1.4], pend: .3, dy: .03 });

  /* ================= COMETAS Y BARCAS ================= */
  {
    const H = 9.5, D = 5.5, g = new T.Group(), rom = M(OCT, '#ffffff'); rom.scale.set(.8, 1.05, .04); rom.rotation.x = -.5;
    g.add(P.barra([0, 0, 0], [0, H, D], .025, '#ffffff'), at(rom, 0, H, D)); for (let i = 1; i <= 4; i++) { const m = M(OCT, '#ffffff'); m.scale.set(.16, .16, .03); g.add(at(m, Math.sin(i * 1.3) * .25, H - 1.0 - i * .55, D + .5 + i * .28)); }
    const m = molde(g), sitios = [[-60.5, 27.2, '#f0564f', .2], [-42.6, 24.2, '#ffd23e', -.3], [-17.5, 23.6, '#3b9cf2', .5]], im = new T.InstancedMesh(m.geometry, m.material, sitios.length), d = new T.Object3D(), cl = new T.Color();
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

  /* ================= LO NUEVO: Cine Norte, Las Moras, el estudio, Frida, gimnasio, tacos, letreros y más vida ================= */
  const FUENTE = 'Fredoka, "Arial Rounded MT Bold", Nunito, sans-serif';
  function lienzo(pw, ph, dibuja) { const c = document.createElement('canvas'); c.width = pw; c.height = ph; const x = c.getContext('2d'); dibuja(x, pw, ph); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; return tx; }
  const matTx = (tx, luz = 0) => { const m = new T.MeshStandardMaterial({ map: tx, roughness: .6 }); if (luz) { m.emissive = new T.Color('#ffffff'); m.emissiveMap = tx; m.emissiveIntensity = luz; } return m; };
  const cara = (w, h, mat, geo) => { const m = new T.Mesh(geo || new T.PlaneGeometry(w, h), mat); m.receiveShadow = true; return m; };
  const letra = (x, s, cx, cy, sz, col, maxW, peso = 700) => { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; for (;;) { x.font = `${peso} ${sz}px ${FUENTE}`; if (!maxW || x.measureText(s).width <= maxW || sz < 10) break; sz -= 2; } x.fillText(s, cx, cy); };
  const redondo = (x, X, Y, W, H, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); };
  const flecha = (x, cx, cy, s, ang, col) => { x.save(); x.translate(cx, cy); x.rotate(ang); x.fillStyle = col; x.beginPath(); x.moveTo(0, -s); x.lineTo(s * .85, -s * .05); x.lineTo(s * .34, -s * .05); x.lineTo(s * .34, s); x.lineTo(-s * .34, s); x.lineTo(-s * .34, -s * .05); x.lineTo(-s * .85, -s * .05); x.closePath(); x.fill(); x.restore(); };
  // letrero de poste(s): tablero con su cara pintada (y la de atrás igual si es doble)
  function tablero(w, h, mat, o = {}) {
    const g = new T.Group(), al = o.alto ?? 1.9, c = o.c || '#b97f4c', yc = al + h / 2;
    for (const s of (o.postes === 1 ? [0] : [-1, 1])) g.add(at(cil(.08, .1, f2(al + .1), c, 8), s * (w / 2 - .25), (al + .1) / 2, 0));
    g.add(at(K.box(f2(w + .18), f2(h + .18), .16, c, { r: .2 }), 0, yc, 0), at(caja(f2(w + .42), .1, .32, mix(c, '#000000', .18)), 0, yc + h / 2 + .14, 0));
    const fr = cara(w, h, mat); fr.position.set(0, yc, .095); g.add(fr);
    if (o.doble) { const bk = cara(w, h, mat, fr.geometry); bk.position.set(0, yc, -.095); bk.rotation.y = PI; g.add(bk); }
    return g;
  }
  // figurita barata que camina: cuerpo (con brazos) en una malla y dos piernas → 3 dibujos
  function andarin(o = {}) {
    const piel = o.piel || pick(['#f2c9a0', '#e3ad80', '#c98d62', '#9a6544', '#f7d9bc']), pelo = o.pelo || pick(['#2b2118', '#4a2f1d', '#15151a', '#7a4a22', '#d9b25f']), ropa = o.ropa || pick(ROPA), pant = o.pant || pick(['#27323f', '#3b5b8c', '#e9dcc0', '#6b4a32']);
    const p = new T.Group(), cu = new T.Group();
    cu.add(at(K.box(.6, .66, .4, ropa, { r: .16 }), 0, 1.02, 0), at(K.box(.56, .2, .38, pant, { r: .08 }), 0, .7, 0), at(K.ball(.33, piel), 0, 1.62, 0));
    const cap = K.ball(.345, pelo); cap.scale.set(1, .72, 1.02); cu.add(at(cap, 0, 1.72, -.04)); if (o.largo) cu.add(at(K.box(.56, .5, .2, pelo, { r: .09 }), 0, 1.45, -.24));
    if (o.gorra) cu.add(at(K.cyl(.36, .37, .14, o.gorra), 0, 1.88, 0), at(caja(.5, .05, .34, o.gorra), 0, 1.83, .3));
    for (const s of [1, -1]) { const b = cil(.085, .08, .5, ropa, 8); b.rotation.z = s * .12; cu.add(at(b, s * .38, 1.03, 0), at(blob(.1, .1, .1, piel), s * .42, .77, 0), at(blob(.045, .045, .045, '#2a2228'), s * .12, 1.64, .3)); }
    const cuerpo = funde(cu); p.add(cuerpo);
    const piernas = [1, -1].map(s => { const q = new T.Group(); q.add(funde(G(at(cil(.115, .105, .56, pant, 8), 0, -.28, 0), at(caja(.25, .12, .36, '#3b3340'), 0, -.58, .06)), false)); q.position.set(s * .15, .66, 0); p.add(q); return q; });
    p.paso = (f, k = 1) => { const s = Math.sin(f) * .6 * k; piernas[0].rotation.x = s; piernas[1].rotation.x = -s; cuerpo.position.y = Math.abs(Math.cos(f)) * .05 * k; cuerpo.rotation.z = Math.sin(f) * .035 * k; };
    if (o.s) p.scale.setScalar(o.s); return p;
  }
  const quieto = o => { const p = ctx.peaton(o); p.paso(0, 0); return p; };

  // ayudas para juntar lo pintado en un solo lienzo: un cuadro con su parte del lienzo, y varias piezas en una sola malla (= una llamada de dibujo)
  const quadUV = (w, h, r) => { const g = new T.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1])); return g; };
  const conUV = (g, r, x0, y0, w, h) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + (p.getX(i) - x0) / w * (r[2] - r[0]), r[1] + (p.getY(i) - y0) / h * (r[3] - r[1])); return g; };
  const mLoc = (x, y, z, ry = 0, rx = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);
  function junta(lista) {
    let nv = 0, ni = 0; lista.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uvs = new Float32Array(nv * 2), idx = new Uint32Array(ni), v = new T.Vector3(), nm = new T.Matrix3(); let b = 0, bi = 0;
    lista.forEach(([g, m]) => {
      nm.getNormalMatrix(m); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos[(b + i) * 3] = v.x; pos[(b + i) * 3 + 1] = v.y; pos[(b + i) * 3 + 2] = v.z; v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor[(b + i) * 3] = v.x; nor[(b + i) * 3 + 1] = v.y; nor[(b + i) * 3 + 2] = v.z; uvs[(b + i) * 2] = u.getX(i); uvs[(b + i) * 2 + 1] = u.getY(i); }
      if (g.index) { for (let i = 0; i < g.index.count; i++) idx[bi + i] = b + g.index.getX(i); bi += g.index.count; } else { for (let i = 0; i < p.count; i++) idx[bi + i] = b + i; bi += p.count; }
      b += p.count;
    });
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(pos, 3)); o.setAttribute('normal', new T.BufferAttribute(nor, 3)); o.setAttribute('uv', new T.BufferAttribute(uvs, 2)); o.setIndex(new T.BufferAttribute(idx, 1)); return o;
  }
  // lienzo de 512 con su copia de lo que brilla; r(px, py, w, h) da las coordenadas de un trozo
  function atlasL(Wc, Hc, dibuja, brillo = true) {
    const c = document.createElement('canvas'), ce = brillo ? document.createElement('canvas') : null; c.width = Wc; c.height = Hc; if (ce) { ce.width = Wc; ce.height = Hc; }
    const x = c.getContext('2d'), xe = ce && ce.getContext('2d'); if (xe) { xe.fillStyle = '#000000'; xe.fillRect(0, 0, Wc, Hc); } dibuja(x, xe, c);
    const tx = new T.CanvasTexture(c), te = ce && new T.CanvasTexture(ce); tx.colorSpace = T.SRGBColorSpace; if (te) te.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    return { tx, te, r: (px, py, w, h) => [(px + .5) / Wc, 1 - (py + h - .5) / Hc, (px + w - .5) / Wc, 1 - (py + .5) / Hc] };
  }
  // el boleto de cine: rectángulo con las esquinas mordidas en medio círculo y dos muescas donde se corta (sirve para el lienzo y para la pieza)
  function boletoTraza(s, x0, y0, w, h, rc, rn, xp, lienzo2d) {
    const x1 = x0 + w, y1 = y0 + h, arc = lienzo2d ? (cx, cy, r, a, b) => s.arc(cx, cy, r, a, b, true) : (cx, cy, r, a, b) => s.absarc(cx, cy, r, a, b, true);
    s.moveTo(x0 + rc, y0); s.lineTo(xp - rn, y0); arc(xp, y0, rn, PI, 0); s.lineTo(x1 - rc, y0); arc(x1, y0, rc, PI, PI / 2);
    s.lineTo(x1, y1 - rc); arc(x1, y1, rc, -PI / 2, -PI); s.lineTo(xp + rn, y1); arc(xp, y1, rn, 0, -PI); s.lineTo(x0 + rc, y1); arc(x0, y1, rc, 0, -PI / 2);
    s.lineTo(x0, y0 + rc); arc(x0, y0, rc, PI / 2, 0);
  }

  /* ---------- CINE NORTE: azul marino y negro, su boleto amarillo bien grande, vestíbulo con dulcería, alfombra azul, palomitas que saltan, el vaso de cola y la fila ---------- */
  // todo lo pintado del cine en un solo lienzo: fachada, marquesina, boleto y lo de adentro
  const BW = 4.3, BH = 1.45, BRC = .3, BRN = .13, BXP = .72;      // medidas del boleto (ancho, alto, mordida de las esquinas, muesca, dónde se corta)
  const AZB = '#1b3c9a', AMA = '#ffc62e';
  const atCine = atlasL(512, 512, (x, xe, cv) => {
    // fachada (512 × 176 = 6,9 × 2,4)
    let gr = x.createLinearGradient(0, 0, 0, 176); gr.addColorStop(0, '#26385f'); gr.addColorStop(1, '#172240'); x.fillStyle = gr; x.fillRect(0, 0, 512, 176);
    x.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 8; i++) x.fillRect(i * 64 + 31, 6, 2, 156);
    x.fillStyle = '#0c111f'; x.fillRect(0, 162, 512, 14); x.fillStyle = AMA; x.fillRect(0, 0, 512, 4);
    const cartel = (X, fondo, pinta) => { x.fillStyle = '#0b0e18'; redondo(x, X - 7, 28, 72, 112, 8); x.fill(); x.fillStyle = AMA; redondo(x, X - 4, 32, 66, 104, 6); x.fill(); x.save(); redondo(x, X, 37, 58, 94, 4); x.clip(); x.fillStyle = fondo; x.fillRect(X, 37, 58, 94); pinta(X, 37); x.restore(); };
    cartel(14, '#1d2b5c', (X, Y) => { x.fillStyle = '#fffaf0'; for (let i = 0; i < 14; i++) x.fillRect(X + (i * 37) % 56, Y + (i * 23) % 88, 2, 2); x.fillStyle = '#ff9a3c'; x.beginPath(); x.arc(X + 40, Y + 26, 12, 0, TAU); x.fill(); x.strokeStyle = '#ffd23e'; x.lineWidth = 3; x.beginPath(); x.ellipse(X + 40, Y + 26, 20, 5, -.3, 0, TAU); x.stroke(); x.fillStyle = '#e8eef7'; x.beginPath(); x.moveTo(X + 20, Y + 40); x.lineTo(X + 28, Y + 58); x.lineTo(X + 12, Y + 58); x.fill(); x.fillRect(X + 13, Y + 58, 14, 20); x.fillStyle = '#ff5a3c'; x.beginPath(); x.moveTo(X + 14, Y + 78); x.lineTo(X + 20, Y + 90); x.lineTo(X + 26, Y + 78); x.fill(); });
    cartel(84, '#ff8fb1', (X, Y) => { const g2 = x.createLinearGradient(0, Y, 0, Y + 92); g2.addColorStop(0, '#ff9a6b'); g2.addColorStop(1, '#a64ca6'); x.fillStyle = g2; x.fillRect(X, Y, 58, 94); x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(X + 29, Y + 60, 18, PI, 0); x.fill(); x.fillStyle = '#4a2a5c'; x.fillRect(X, Y + 60, 58, 34); const cor = (cx, cy, s) => { x.fillStyle = '#ff3d6e'; x.beginPath(); x.moveTo(cx, cy + s); x.bezierCurveTo(cx - s * 1.6, cy - s * .2, cx - s * .5, cy - s * 1.3, cx, cy - s * .35); x.bezierCurveTo(cx + s * .5, cy - s * 1.3, cx + s * 1.6, cy - s * .2, cx, cy + s); x.fill(); }; cor(X + 20, Y + 24, 9); cor(X + 38, Y + 30, 7); });
    cartel(368, '#7fd08a', (X, Y) => { x.fillStyle = '#fffaf0'; x.beginPath(); x.ellipse(X + 29, Y + 54, 17, 24, 0, 0, TAU); x.fill(); x.fillRect(X + 17, Y + 70, 24, 24); x.beginPath(); x.ellipse(X + 18, Y + 28, 5, 12, -.3, 0, TAU); x.ellipse(X + 40, Y + 28, 5, 12, .3, 0, TAU); x.fill(); x.fillStyle = '#2a2228'; x.fillRect(X + 13, Y + 46, 14, 8); x.fillRect(X + 31, Y + 46, 14, 8); x.fillRect(X + 26, Y + 48, 6, 3); x.fillStyle = '#e8a27c'; x.beginPath(); x.ellipse(X + 29, Y + 66, 8, 5, 0, 0, TAU); x.fill(); });
    cartel(438, '#19b8a6', (X, Y) => { x.fillStyle = '#bff3ef'; x.fillRect(X, Y, 58, 40); x.fillStyle = '#ffd23e'; x.beginPath(); x.arc(X + 44, Y + 14, 8, 0, TAU); x.fill(); x.fillStyle = '#2f7d6a'; x.beginPath(); x.moveTo(X - 4, Y + 62); x.lineTo(X + 20, Y + 22); x.lineTo(X + 42, Y + 62); x.fill(); x.fillStyle = '#1d6a8c'; x.fillRect(X, Y + 60, 58, 34); x.fillStyle = '#fffaf0'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(X + 7 + i * 15, Y + 64, 7, PI, 0); x.fill(); } x.fillStyle = '#e8554e'; x.beginPath(); x.moveTo(X + 18, Y + 76); x.lineTo(X + 40, Y + 76); x.lineTo(X + 35, Y + 84); x.lineTo(X + 23, Y + 84); x.fill(); x.fillRect(X + 28, Y + 62, 2, 14); });
    // boletería: cabina negra con su ventanilla encendida
    x.fillStyle = '#0b0e18'; redondo(x, 150, 42, 54, 122, 8); x.fill();
    gr = x.createLinearGradient(0, 54, 0, 100); gr.addColorStop(0, '#fff3c8'); gr.addColorStop(1, '#ffc96a'); x.fillStyle = gr; redondo(x, 157, 54, 40, 44, 14); x.fill();
    x.fillStyle = '#33456f'; x.beginPath(); x.arc(177, 80, 9, 0, TAU); x.fill(); x.fillRect(166, 88, 22, 10);
    x.fillStyle = AMA; x.fillRect(150, 104, 54, 4); letra(x, 'Boletos', 177, 124, 15, AMA, 46);
    // marco negro de la puerta (el hueco de adentro no se usa: ahí se ve el vestíbulo)
    x.fillStyle = '#0b0e18'; x.fillRect(200, 16, 120, 160); x.fillStyle = AMA; x.fillRect(204, 20, 112, 3);
    x.fillStyle = '#0b0e18'; x.beginPath(); x.arc(340, 84, 19, 0, TAU); x.fill(); letra(x, '★', 340, 86, 30, AMA);
    // marquesina (512 × 64)
    x.fillStyle = '#0d1018'; x.fillRect(0, 180, 512, 64); x.fillStyle = '#fff0b0'; for (let i = 0; i < 26; i++) for (const y of [187, 237]) { x.beginPath(); x.arc(10 + i * 19.6, y, 3.4, 0, TAU); x.fill(); }
    letra(x, 'ESTRENOS', 256, 213, 38, AMA, 400, 700);
    // el boleto (512 × 172)
    const TY = 248, TH = 172, XP = Math.round(512 * BXP), kx = 512 / BW, rc = BRC * kx, rn = BRN * kx;
    gr = x.createLinearGradient(0, TY, 0, TY + TH); gr.addColorStop(0, '#ffd866'); gr.addColorStop(1, '#f6b51c'); x.fillStyle = gr; x.fillRect(0, TY, 512, TH);
    x.strokeStyle = AZB; x.lineWidth = 4; x.setLineDash([11, 7]); x.beginPath(); boletoTraza(x, 15, TY + 15, 512 - 30, TH - 30, rc, rn, XP, true); x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(XP, TY + rn + 8); x.lineTo(XP, TY + TH - rn - 8); x.stroke(); x.setLineDash([]);
    letra(x, 'CINE', XP / 2 + 6, TY + 58, 68, AZB, XP - 70, 700); letra(x, 'NORTE', XP / 2 + 6, TY + 118, 68, AZB, XP - 70, 700);
    letra(x, '★', XP + (512 - XP) / 2, TY + TH / 2 + 6, 82, AZB);
    // por dentro: tablero de la dulcería (256 × 88) y la máquina de palomitas (120 × 88)
    x.fillStyle = '#0d1018'; x.fillRect(0, 424, 256, 88); x.strokeStyle = AMA; x.lineWidth = 3; x.strokeRect(6, 430, 244, 76);
    letra(x, 'Dulcería', 128, 454, 30, AMA, 220, 700);
    x.fillStyle = '#e8333a'; x.beginPath(); x.moveTo(40, 474); x.lineTo(64, 474); x.lineTo(60, 500); x.lineTo(44, 500); x.fill(); x.fillStyle = '#fff3c8'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(44 + i * 6, 472, 5, 0, TAU); x.fill(); }
    x.fillStyle = '#3b9cf2'; x.fillRect(118, 476, 20, 24); x.fillStyle = '#fffaf0'; x.fillRect(116, 472, 24, 5); x.fillRect(130, 462, 3, 12);
    x.fillStyle = '#ff8fb1'; x.beginPath(); x.arc(212, 488, 10, 0, TAU); x.fill(); x.fillStyle = '#ffd23e'; x.beginPath(); x.moveTo(198, 488); x.lineTo(190, 482); x.lineTo(190, 494); x.fill(); x.beginPath(); x.moveTo(226, 488); x.lineTo(234, 482); x.lineTo(234, 494); x.fill();
    x.fillStyle = '#c41f38'; redondo(x, 264, 424, 120, 88, 8); x.fill(); x.fillStyle = '#ffe9a8'; redondo(x, 272, 432, 104, 56, 6); x.fill();
    x.fillStyle = '#fff6d8'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(280 + (i * 37) % 92, 470 - (i * 13) % 26, 7, 0, TAU); x.fill(); } x.fillStyle = AMA; letra(x, 'POP', 324, 500, 18, '#fffaf0', 90);
    // luz de las cosas encendidas (copia más tenue en el lienzo del brillo)
    const copia = (px, py, w, h, a) => { xe.globalAlpha = a; xe.drawImage(cv, px, py, w, h, px, py, w, h); xe.globalAlpha = 1; };
    copia(0, TY, 512, TH, .62); copia(0, 180, 512, 64, 1); for (const X of [14, 84, 368, 438]) copia(X, 37, 58, 94, .4); copia(157, 54, 40, 44, .7); copia(0, 424, 256, 88, .8); copia(264, 424, 120, 88, .75);
  });
  let txColaG = null;
  const mCineA = new T.MeshStandardMaterial({ map: atCine.tx, emissive: new T.Color('#ffffff'), emissiveMap: atCine.te, emissiveIntensity: 1, roughness: .6 });
  const CX = -35.8, CZ = -18.4, cy0 = alto(CX, CZ + 1.4);
  {
    const g = new T.Group(), NAV = '#1d2c50', NAV2 = '#24365f', OSC = '#141b2e', NEG = '#111319', W = 7.0, pint = [];
    g.add(at(caja(W + .4, 3.2, 4.2, '#2e3444'), 0, -1.5, 0));                                                    // cimiento (la parte de atrás da a la ladera)
    // lobby: bloque del fondo, paredes de los lados y dintel; entre ellos el vestíbulo, que se ve por la puerta abierta
    g.add(at(caja(W, 3.1, .7, NAV), 0, 1.55, .65), at(caja(W, .72, .92, NAV), 0, 2.74, 1.45));
    for (const s of [-1, 1]) g.add(at(caja(.3, 3.1, .92, NAV), s * (W / 2 - .15), 1.55, 1.45));
    g.add(at(caja(W + .06, .2, 1.64, NEG), 0, 2.55, 1.1), at(caja(W + .24, .2, 1.84, NEG), 0, 3.15, 1.1), at(caja(W + .1, .16, 1.7, '#0c0f18'), 0, .08, 1.12), at(caja(W + .26, .05, 1.86, AMA), 0, 3.03, 1.1));
    g.add(at(caja(6.4, 4.3, 2.4, OSC), 0, 2.15, -.75), at(caja(6.6, .18, 2.6, NEG), 0, 4.36, -.75));            // la sala, más alta y más atrás
    for (const s of [-1, 1]) for (const z of [-1.6, .1]) g.add(at(caja(.12, 4.1, .34, NAV2), s * 3.22, 2.1, z));
    // la fachada pintada, en tres partes alrededor del hueco de la puerta (x −0,62 … 0,73; y 0 … 2,05)
    const px = p => -3.45 + p / 512 * 6.9, py = p => 2.4 - p / 176 * 2.4;
    [[0, 0, 210, 176], [310, 0, 202, 176], [210, 0, 100, 26]].forEach(([a, b, w, h]) => pint.push([quadUV(w / 512 * 6.9, h / 176 * 2.4, atCine.r(a, b, w, h)), mLoc(px(a + w / 2), py(b + h / 2), 1.911)]));
    // vestíbulo: piso, pared del fondo oscura, dulcería con su tablero, la máquina de palomitas, focos y las puertas abiertas hacia adentro
    g.add(at(caja(W - .6, .08, .9, '#0f1320'), 0, .04, 1.45), at(caja(2.6, 2.1, .04, '#0d1120'), 0, 1.1, 1.02));
    for (const s of [-1, 1]) g.add(at(caja(.08, 2.06, .14, NEG), s > 0 ? .77 : -.66, 1.03, 1.84));
    g.add(at(caja(1.5, .76, .34, NEG), .06, .46, 1.22), at(caja(1.56, .06, .4, AMA), .06, .87, 1.22), at(caja(1.5, .05, .02, '#2563c9'), .06, .62, 1.395));
    pint.push([quadUV(1.25, .43, atCine.r(0, 424, 256, 88)), mLoc(.06, 1.62, 1.045)], [quadUV(.46, .34, atCine.r(264, 424, 120, 88)), mLoc(-.36, 1.08, 1.2)]);
    g.add(at(caja(.5, .03, .26, '#c41f38'), -.36, .91, 1.2), at(cil(.07, .055, .14, '#3b9cf2', 8), .42, .97, 1.26), at(cil(.07, .055, .14, '#e8333a', 8), .6, .97, 1.22), at(cil(.075, .075, .02, '#fffaf0', 8), .42, 1.05, 1.26));
    for (const x of [-.4, .06, .52]) g.add(at(caja(.16, .03, .16, '#fff3c4'), x, 2.37, 1.5));
    for (const [hx, s] of [[-.6, 1], [.71, -1]]) { const hoja2 = G(at(caja(.64, 1.96, .05, NEG), 0, 0, 0), at(caja(.5, 1.7, .055, '#2b3d66'), 0, .02, 0), at(caja(.06, 1.5, .06, '#5a73a8'), -.14 * s, .05, 0), at(caja(.05, .26, .07, AMA), .24 * s, 0, 0)); const a = -s * 1.25; hoja2.rotation.y = a; g.add(at(hoja2, hx + Math.cos(a) * .32 * s, 1.0, 1.78 + Math.sin(a) * .32 * s)); }
    // alfombra azul que sale por la puerta, con filos amarillos
    g.add(at(caja(1.02, .03, .9, '#2563c9'), .06, .095, 1.45), at(caja(1.16, .04, 2.36, '#2563c9'), .06, .02, 3.08));
    for (const s of [-1, 1]) g.add(at(caja(.05, .045, 2.36, AMA), .06 + s * .6, .022, 3.08));
    // marquesina negra con foquitos
    g.add(at(caja(4.5, .44, 1.1, NEG), 0, 2.62, 2.45), at(caja(4.62, .05, 1.2, AMA), 0, 2.86, 2.47), at(caja(4.62, .05, 1.2, AMA), 0, 2.38, 2.47));
    pint.push([quadUV(4.3, .42, atCine.r(0, 180, 512, 64)), mLoc(0, 2.62, 3.011)]);
    for (let i = 0; i < 9; i++) g.add(at(blob(.07, .07, .07, '#fff3b0', { glow: 1.6 }), -2.0 + i * .5, 2.32, 2.95));
    // el boleto gigante, amarillo y un poco echado hacia atrás, encima del lobby
    {
      const sh = new T.Shape(); boletoTraza(sh, -BW / 2, -BH / 2, BW, BH, BRC, BRN, -BW / 2 + BW * BXP);
      const eg = new T.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 2, curveSegments: 8 }); eg.translate(0, 0, -.07);
      const mT = mLoc(0, 3.97, .64, 0, -.1), b3 = M(eg, '#f3b21c'); b3.applyMatrix4(mT); g.add(b3);
      pint.push([conUV(new T.ShapeGeometry(sh, 10), atCine.r(0, 248, 512, 172), -BW / 2, -BH / 2, BW, BH), mT.clone().multiply(new T.Matrix4().makeTranslation(0, 0, .113))]);
      // dos rollos de película a los lados
      for (const s of [-1, 1]) { const ro = G(at(cil(.42, .42, .1, NEG, 18), 0, 0, 0), at(cil(.08, .08, .14, '#cfd4dc', 10), 0, 0, 0)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + s; ro.add(at(cil(.095, .095, .12, NAV2, 8), Math.cos(a) * .23, 0, Math.sin(a) * .23)); } ro.rotation.x = PI / 2; g.add(at(ro, s * 2.72, 3.78, .53)); }
    }
    const mPint = new T.Mesh(junta(pint), mCineA); mPint.receiveShadow = true; g.add(mPint);
    // postes con cordón azul a los dos lados de la alfombra, y la fila frente a la boletería
    const pz = [2.3, 3.2, 4.1];
    for (const x of [-.7, .82]) { pz.forEach(z => g.add(at(cil(.05, .07, .8, NEG, 8), x, .4, z), at(blob(.08, .08, .08, AMA), x, .84, z), at(cil(.14, .16, .06, NEG, 10), x, .03, z))); for (let i = 0; i < 2; i++) g.add(P.barra([x, .7, pz[i]], [x, .7, pz[i + 1]], .03, '#1f4fb5')); }
    alta(g, CX, CZ, 0, { y: cy0 }, 'cine'); ocupa(CX - 2, CZ, 2.6); ocupa(CX + 2, CZ, 2.6); piso(CX, CZ + 2.5, 3.5); piso(CX, CZ + 3.6, 1.4);
    [['#ff8fb1', '#3b5b8c', 1, 0], ['#3dc1c9', '#27323f', 0, 0], ['#ffd23e', '#6b4a32', 1, .5], ['#b06be0', '#27323f', 0, -.2]].forEach(([ropa, pant, largo, gi], i) => pon(quieto({ ropa, pant, largo: !!largo }), CX - 1.12 + (i % 2) * .08, CZ + 2.4 + i * .6, 0, { ry: PI + gi }));
    // cubeta gigante de palomitas (las palomitas saltan) y el vaso de cola
    const bx = CX + 2.55, bz = CZ + 2.75, by = alto(bx, bz), cub = new T.Group();
    for (let i = 0; i < 10; i++) cub.add(M(new T.CylinderGeometry(.55, .4, 1.1, 4, 1, true, i / 10 * TAU, TAU / 10), i % 2 ? '#fffaf0' : '#e8333a'));
    cub.children.forEach(m => { m.position.y = .55; });
    cub.add(at(cil(.4, .4, .05, '#e8333a', 14), 0, .02, 0), at(cil(.54, .54, .06, '#fffaf0', 14), 0, 1.05, 0));
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = i < 6 ? .15 : .36; cub.add(at(blob(.17, .14, .17, i % 3 ? '#fff6d8' : '#ffe9a8'), Math.cos(a) * r, 1.12 + (i < 6 ? .18 : 0), Math.sin(a) * r)); }
    pon(cub, bx, bz, .7);
    const pop = new T.InstancedMesh(new T.IcosahedronGeometry(.075, 0), K.mat('#fff6d8'), 10), gp = new T.Group(), dp = new T.Object3D(); pop.castShadow = false; pop.frustumCulled = false; gp.position.set(bx, by + 1.2, bz); gp.add(pop); vivo.add(gp);
    anim(t => { if (!gp.parent.visible) return; for (let i = 0; i < 10; i++) { const u = (t * .75 + i * .137) % 1, a = i * 2.2; dp.position.set(Math.cos(a) * (.1 + u * .35), 2.6 * u * (1 - u) - .05, Math.sin(a) * (.1 + u * .35)); dp.rotation.set(u * 7, i, 0); dp.scale.setScalar(u > .93 ? 0 : 1); dp.updateMatrix(); pop.setMatrixAt(i, dp.matrix); } pop.instanceMatrix.needsUpdate = true; });
    const txCola = lienzo(512, 128, (x, W, H) => { x.fillStyle = '#e8333a'; x.fillRect(0, 0, W, H); x.fillStyle = '#fffaf0'; x.fillRect(0, 10, W, 6); x.fillRect(0, H - 16, W, 6); for (const cx of [W * .25, W * .75]) letra(x, 'Cola', cx, H / 2 + 2, 70, '#fffaf0', W * .4, 700); });
    txColaG = txCola;
    const vaso = new T.Group(), cuerpoV = new T.Mesh(new T.CylinderGeometry(.47, .36, 1.3, 20, 1, true), matTx(txCola)); cuerpoV.position.y = .65; cuerpoV.rotation.y = -PI / 2;
    vaso.add(cuerpoV, at(cil(.36, .36, .04, '#e8333a', 16), 0, .02, 0), at(cil(.5, .5, .1, '#fffaf0', 18), 0, 1.33, 0), at(cil(.2, .2, .08, '#fffaf0', 12), 0, 1.42, 0));
    const pj = cil(.045, .045, .8, '#e8333a', 6); pj.rotation.z = .25; vaso.add(at(pj, .1, 1.72, 0), at(cil(.047, .047, .12, '#fffaf0', 6), .07, 1.56, 0));
    pon(vaso, CX + 3.55, CZ + 2.5, .6, { ry: -.3 });
    ctx.lugar('cine', { x: CX + .2, z: CZ + 2.0, d: 13.5, az: .12, el: .3, dy: 1.3, n: 'Cine Norte', zona: 'El Valle' });
  }

  /* ---------- TACOS: un carrito con sombrilla junto al cine ---------- */
  {
    const tx = lienzo(256, 80, (x, W, H) => { x.fillStyle = '#ffd23e'; redondo(x, 2, 2, W - 4, H - 4, 18); x.fill(); x.fillStyle = '#e8554e'; redondo(x, 8, 8, W - 16, H - 16, 14); x.fill(); letra(x, 'Tacos', W / 2, H / 2 + 2, 52, '#fffaf0', W * .8, 700); });
    const g = new T.Group();
    [['#2fbf6b', -.58], ['#fffaf0', 0], ['#e8554e', .58]].forEach(([c, x]) => g.add(at(caja(.58, .78, .86, c), x, .66, 0)));
    g.add(at(caja(1.95, .08, 1.0, '#b97f4c'), 0, 1.09, 0), at(caja(1.8, .08, .9, '#8a5a3c'), 0, .25, 0));
    for (const s of [-1, 1]) { const w = cil(.28, .28, .1, '#3b3340', 12); w.rotation.x = PI / 2; w.rotation.z = PI / 2; g.add(at(w, s * .62, .28, -.46)); }
    g.add(at(cil(.04, .04, 1.45, '#ffffff', 6), .55, 1.8, -.2));
    for (let i = 0; i < 8; i++) g.add(at(M(new T.ConeGeometry(1.05, .36, 8, 1, false, i / 8 * TAU, TAU / 8), i % 2 ? '#ffd23e' : '#e8554e'), .55, 2.55, -.2));
    g.add(at(blob(.08, .08, .08, '#ffffff'), .55, 2.76, -.2));
    for (let i = 0; i < 4; i++) { const tc = blob(.16, .1, .07, '#ffd23e'); g.add(at(tc, -.7 + i * .3, 1.2, .2), at(blob(.11, .045, .055, i % 2 ? '#8a3a26' : '#7fd08a'), -.7 + i * .3, 1.25, .2)); }
    g.add(at(cil(.045, .045, .2, '#e8333a', 6), .2, 1.23, -.25), at(cil(.045, .045, .2, '#2fbf6b', 6), .32, 1.23, -.25));
    const fr = cara(1.5, .46, matTx(tx)); fr.position.set(0, .66, .44); g.add(fr);
    g.add(at(quieto({ ropa: '#fffaf0', pant: '#27323f', largo: false, gorro: '#e8554e' }), 0, 0, -1.0));
    pon(g, -29.8, -15.7, 1.3, { ry: -.12 });
  }

  /* ---------- PARRILLA LAS MORAS: cocinita, terraza, mesas, parrilla con brasas y humo, letrero y pizarra ---------- */
  {
    const yT = techo(-35.2, -5.2, 2.2) + .02;
    // terraza de tablas con su barandita
    const d = new T.Group(); d.add(at(caja(4.2, .22, 3.2, '#cf9c5f'), 0, .0, 0)); for (let i = 0; i < 7; i++) d.add(at(caja(.04, .02, 3.1, '#b98a5e'), -1.8 + i * .6, .12, 0));
    d.add(at(cerquita(4.0, '#fffaf0', .62), 0, .1, 1.55), at(gira(cerquita(3.0, '#fffaf0', .62), PI / 2), 2.05, .1, -.05));
    pon(d, -34.8, -5.1, 0, { y: yT });
    // cocinita de teja
    const k = new T.Group(); k.add(at(caja(2.6, 1.4, 3.0, '#e3d8c2'), 0, -.6, 0), at(caja(2.4, 2.1, 2.8, '#fff1c9'), 0, 1.05, 0), at(M(tejadoGeo(2.9, 1.0, 3.3), '#d9603f'), 0, 2.1, 0));
    k.add(at(caja(.06, 1.6, .9, '#2fbf6b'), 1.23, .9, .6), at(caja(.06, .7, .8, '#bfe6f5'), 1.23, 1.35, -.6), at(caja(.08, .12, .96, '#fffaf0'), 1.25, .97, -.6));
    for (let i = 0; i < 3; i++) k.add(at(flor(.16, pick(FLOR)), 1.3, 1.06, -.9 + i * .3));
    pon(k, -38.0, -5.1, 1.6, { y: yT - .02 });
    // mesas con mantel, banquitos y una sombrilla bajita
    [[-33.75, -5.85, 1, 1], [-33.75, -4.25, 0, 1], [-35.75, -4.45, 0, -1]].forEach(([x, z, som, lado], i) => {
      const m = new T.Group(); m.add(at(cil(.07, .1, .7, '#4a5061', 8), 0, .46, 0), at(cil(.52, .52, .06, '#fffaf0', 16), 0, .83, 0), at(cil(.55, .5, .1, i === 1 ? '#2fbf6b' : '#e8554e', 16), 0, .78, 0));
      for (const s2 of [-1, 1]) m.add(at(cil(.2, .17, .45, '#b97f4c', 8), s2 * .75, .34, 0));
      m.add(at(cil(.1, .08, .05, '#fffaf0', 10), .18, .88, .1), at(blob(.07, .05, .07, '#a2452e'), .18, .92, .1), at(cil(.03, .03, .16, '#3b9cf2', 6), -.15, .94, -.1));
      if (som) { m.add(at(cil(.03, .03, 1.5, '#ffffff', 6), 0, 1.5, 0)); for (let s = 0; s < 6; s++) m.add(at(M(new T.ConeGeometry(.95, .32, 6, 1, false, s / 6 * TAU, TAU / 6), s % 2 ? '#fffaf0' : '#7a3b8f'), 0, 2.2, 0)); }
      pon(m, x, z, 0, { y: yT + .11 });
      pon(vecino(i), x + lado * .75, z, 0, { y: yT + .67, ry: lado > 0 ? -PI / 2 : PI / 2 });
    });
    // la parrilla grande: brasas, carne, choclos, chorizos y chimenea
    const pa = new T.Group(); pa.add(at(caja(1.9, .78, .86, '#c9553b'), 0, .39, 0), at(caja(1.98, .1, .94, '#8f3a2a'), 0, .82, 0));
    for (let i = 0; i < 3; i++) pa.add(at(caja(1.92, .03, .88, '#b0472f'), 0, .14 + i * .22, 0));
    pa.add(at(caja(1.6, .05, .62, '#ff6a1a', { glow: 1.5 }), .1, .86, 0));
    for (let i = 0; i < 7; i++) pa.add(at(caja(.03, .03, .66, '#2a2a30'), -.6 + i * .23, .92, 0));
    for (let i = 0; i < 3; i++) { const ch = cil(.065, .065, .48, '#a2452e', 8); ch.rotation.z = PI / 2; pa.add(at(ch, -.35, .99, -.2 + i * .17)); }
    pa.add(at(blob(.22, .05, .16, '#8a3a26'), .25, .97, -.12), at(blob(.2, .05, .15, '#9a4a32'), .3, .97, .17), at(blob(.07, .07, .22, '#ffd23e'), .7, .99, -.05));
    pa.add(at(caja(.46, 1.5, .46, '#b44a36'), -.98, 1.15, -.1), at(caja(.6, .1, .6, '#8f3a2a'), -.98, 1.94, -.1));
    pon(pa, -35.9, -6.25, 1.0, { y: yT + .11 });
    // humo de la parrilla (unas bolitas que suben, crecen y se van)
    const hu = new T.InstancedMesh(new T.IcosahedronGeometry(.3, 1), new T.MeshStandardMaterial({ color: '#b4b7bf', emissive: '#6d7079', emissiveIntensity: .3, roughness: 1, transparent: true, opacity: .4, depthWrite: false }), 7), gh = new T.Group(), dh = new T.Object3D(); hu.castShadow = false; hu.frustumCulled = false;
    gh.position.set(-35.9 - .98, yT + .11 + 2.0, -6.35); gh.add(hu); vivo.add(gh);
    anim(t => { if (!gh.parent.visible) return; for (let i = 0; i < 7; i++) { const u = (t * .32 + i / 7) % 1; dh.position.set(Math.sin(t * .7 + i * 2) * .25 * u + u * .6, u * 2.0, Math.cos(t * .5 + i) * .2 * u); dh.scale.setScalar((.32 + u * 1.15) * (u > .8 ? (1 - u) / .2 : 1)); dh.updateMatrix(); hu.setMatrixAt(i, dh.matrix); } hu.instanceMatrix.needsUpdate = true; });
    // letrero (de los dos lados) y pizarra
    const txM = lienzo(512, 160, (x, W, H) => { x.fillStyle = '#fffaf0'; x.fillRect(0, 0, W, H); x.fillStyle = '#5b2a6e'; redondo(x, 8, 8, W - 16, H - 16, 26); x.fill(); x.fillStyle = '#7fd08a'; x.beginPath(); x.ellipse(70, 52, 24, 12, -.5, 0, TAU); x.fill(); for (const [cx, cy] of [[60, 86], [80, 84], [70, 104], [50, 104], [90, 104], [60, 122], [80, 122], [70, 138]]) { x.fillStyle = '#2b1236'; x.beginPath(); x.arc(cx, cy, 11, 0, TAU); x.fill(); x.fillStyle = '#8f5aa8'; x.beginPath(); x.arc(cx - 3, cy - 3, 4, 0, TAU); x.fill(); } letra(x, 'Las Moras', 300, 72, 84, '#fffaf0', 360, 700); letra(x, 'parrilla y comida casera', 300, 126, 30, '#ffd6f0', 360, 600); });
    const mM = matTx(txM); for (const s2 of [-1, 1]) { const tb = G(at(caja(2.36, .8, .06, '#7a4f2e'), 0, 0, 0)), c = cara(2.24, .7, mM); c.position.z = .035; tb.add(c); tb.position.set(-38.0, yT + 1.38, -5.1 + s2 * 1.44); tb.rotation.y = s2 > 0 ? 0 : PI; ctx.est.add(tb); }
    const txP = lienzo(256, 320, (x, W, H) => { x.fillStyle = '#8a5a3c'; x.fillRect(0, 0, W, H); x.fillStyle = '#26332c'; x.fillRect(14, 14, W - 28, H - 28); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3; x.strokeRect(24, 24, W - 48, H - 48); letra(x, 'Hoy:', W / 2, 78, 54, '#fffaf0', W * .8, 700); letra(x, 'lasaña y', W / 2, 160, 44, '#ffe08a', W * .8, 600); letra(x, 'parrillada', W / 2, 220, 44, '#ffe08a', W * .8, 600); x.fillStyle = '#ff8fb1'; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(64 + i * 32, 270, 6, 0, TAU); x.fill(); } });
    const pz = new T.Group(), mP = matTx(txP);
    for (const s of [1, -1]) { const h = new T.Group(); h.add(at(caja(.62, .8, .05, '#8a5a3c'), 0, 0, 0)); const c = cara(.56, .7, mP); c.position.z = .03; h.add(c); h.position.set(0, .45, s * .16); h.rotation.x = -s * .2; if (s < 0) h.rotation.y = PI; pz.add(h); }
    pon(pz, -32.6, -7.1, .4, { ry: -2.5 });
    // foquitos colgados sobre la terraza
    const fo = new T.Group(), pts = [[-36.75, 2.15, -6.65], [-32.75, 2.15, -6.65], [-32.75, 2.15, -3.55]];
    for (const [x, y, z] of pts.slice(1)) fo.add(at(cil(.05, .06, 2.15, '#4a5061', 6), x, 1.07, z));
    for (let i = 0; i < 2; i++) { const a = pts[i], b = pts[i + 1]; for (let k2 = 0; k2 <= 8; k2++) { const u = k2 / 8, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u, y = a[1] - Math.sin(u * PI) * .3; fo.add(at(blob(.07, .09, .07, k2 % 2 ? '#fff3b0' : '#ffd0a0', { glow: 1.4 }), x, y - .09, z)); if (k2 < 8) { const u2 = (k2 + 1) / 8; fo.add(P.barra([x, y, z], [a[0] + (b[0] - a[0]) * u2, a[1] - Math.sin(u2 * PI) * .3, a[2] + (b[2] - a[2]) * u2], .012, '#3b3340')); } } }
    fo.position.y = yT + .11; ctx.est.add(fo);
    // matas de mora junto a la cocinita
    for (const [x, z] of [[-39.4, -6.6], [-36.5, -3.1]]) { const m = G(at(blob(.6, .45, .55, '#3f8f4f'), 0, .4, 0), at(blob(.4, .32, .4, '#4fa860'), .3, .6, .1)); for (let i = 0; i < 9; i++) m.add(at(blob(.07, .07, .07, i % 3 ? '#2b1236' : '#7a3b8f'), Math.cos(i * 2.3) * .5, .45 + (i % 3) * .14, Math.sin(i * 2.3) * .45)); pon(m, x, z, .6); }
    ctx.lugar('lasMoras', { x: -35.3, z: -5.3, d: 14, az: 2.55, el: .36, dy: .6, n: 'Las Moras', zona: 'El Valle' });
  }

  /* ---------- FRIDA: la beagle de Lucho pasea por la plaza; su casita y su plato ---------- */
  function beagle() {
    const p = new T.Group(), CA = '#c98042', BL = '#fffaf0', NE = '#2a2326', OR = '#8a4a22', cu = new T.Group();
    cu.add(at(blob(.21, .17, .36, CA), 0, .44, 0), at(blob(.185, .1, .27, NE), 0, .56, -.05), at(blob(.17, .1, .3, BL), 0, .33, .02), at(blob(.15, .15, .13, BL), 0, .43, .28));
    cu.add(at(blob(.16, .15, .17, CA), 0, .68, .39), at(blob(.085, .08, .13, BL), 0, .61, .52), at(blob(.04, .12, .05, BL), 0, .74, .48), at(blob(.045, .04, .04, NE), 0, .64, .64), at(blob(.03, .032, .03, NE), .075, .72, .51), at(blob(.03, .032, .03, NE), -.075, .72, .51));
    for (const s of [1, -1]) { const o = blob(.045, .17, .1, OR); o.rotation.z = s * .2; cu.add(at(o, s * .16, .6, .37)); }
    const cuerpo = funde(cu); p.add(cuerpo);
    const patas = [[.1, .23], [-.1, .23], [.1, -.22], [-.1, -.22]].map(([x, z]) => { const q = new T.Group(); q.add(funde(G(at(cil(.055, .048, .3, BL, 8), 0, -.15, 0), at(blob(.065, .04, .085, BL), 0, -.31, .02)), false)); q.position.set(x, .36, z); p.add(q); return q; });
    const cola = new T.Group(); cola.add(funde(G(at(cil(.028, .045, .3, CA, 7), 0, .15, 0), at(blob(.045, .07, .045, BL), 0, .32, 0)), false)); cola.position.set(0, .54, -.32); cola.rotation.x = -.45; p.add(cola);
    p.paso = (f, k = 1) => { const s = Math.sin(f * 2.2) * .55 * k; patas[0].rotation.x = s; patas[3].rotation.x = s; patas[1].rotation.x = -s; patas[2].rotation.x = -s; cuerpo.position.y = Math.abs(Math.cos(f * 2.2)) * .03 * k; };
    p.cola = cola; return p;
  }
  const frida = beagle(), yAnillo = yP + .09;
  {
    const pts = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; pts.push([PX + Math.cos(a) * 2.5, PZ + Math.sin(a) * 2.5]); }
    ctx.gente(pts, { n: 1, vel: .7, cerrada: true, pausa: 2.6, y: yAnillo, hacer: () => frida });
    anim(t => { if (frida.parent && frida.parent.visible) { frida.cola.rotation.z = Math.sin(t * 13) * .55; frida.cola.rotation.x = -.45 + Math.sin(t * 6.5) * .08; } });
    // su casita con nombre, su plato y un hueso
    const txF = lienzo(256, 80, (x, W, H) => { x.fillStyle = '#7a4a22'; redondo(x, 0, 0, W, H, 20); x.fill(); x.fillStyle = '#fffaf0'; redondo(x, 6, 6, W - 12, H - 12, 15); x.fill(); letra(x, 'Frida', W / 2 + 14, H / 2 + 3, 52, '#7a4a22', W * .62, 700); x.fillStyle = '#c98042'; x.beginPath(); x.arc(34, 46, 11, 0, TAU); x.fill(); for (const [dx, dy] of [[-12, -14], [-3, -20], [7, -19], [15, -12]]) { x.beginPath(); x.arc(34 + dx, 46 + dy, 5, 0, TAU); x.fill(); } });
    const g = new T.Group(); g.add(at(caja(1.3, .12, 1.2, '#b97f4c'), 0, .06, 0), at(caja(1.1, .78, 1.0, '#dba96c'), 0, .5, 0), at(M(tejadoGeo(1.38, .58, 1.24), '#e2674a'), 0, .89, 0));
    for (let i = 0; i < 3; i++) g.add(at(caja(1.12, .03, 1.02, '#c9955a'), 0, .25 + i * .22, 0));
    const pu = cil(.27, .27, .05, '#2a2326', 16); pu.rotation.x = PI / 2; g.add(at(pu, 0, .56, .5), at(caja(.54, .3, .05, '#2a2326'), 0, .38, .5));
    const pl = cara(.7, .22, matTx(txF)); pl.position.set(0, 1.08, .64); g.add(pl, at(caja(.76, .26, .04, '#7a4a22'), 0, 1.08, .615));
    g.add(at(cil(.21, .16, .1, '#e8554e', 14), .82, .05, .5), at(blob(.15, .03, .15, '#9a6544'), .82, .1, .5), at(cil(.21, .16, .1, '#3b9cf2', 14), .82, .05, -.05), at(cil(.17, .17, .02, '#bfe6f5', 12), .82, .1, -.05));
    const hueso = G(at(caja(.3, .06, .07, '#fffaf0'), 0, .04, 0)); for (const s of [-1, 1]) for (const r of [-1, 1]) hueso.add(at(blob(.045, .045, .045, '#fffaf0'), s * .16, .045, r * .04)); hueso.rotation.y = .6; g.add(at(hueso, -.75, 0, .6));
    pon(g, -31.0, -5.0, 1.2, { ry: .25 });
    ctx.lugar('frida', { x: PX, z: PZ, d: 10.5, az: .55, el: .5, n: 'Frida', zona: 'El Valle' });
  }

  /* ---------- PALOMAS: en la plaza (se espantan cuando pasa Frida) y en el atrio de la iglesia ---------- */
  {
    const m = molde(G(at(blob(.13, .11, .2, '#ffffff'), 0, .14, 0), at(blob(.075, .075, .08, '#ffffff'), 0, .26, .14), at(blob(.025, .02, .05, '#ffb347'), 0, .25, .22), at(blob(.07, .03, .11, '#ffffff'), 0, .17, -.2), at(blob(.1, .03, .14, '#ffffff'), .1, .18, -.02), at(blob(.1, .03, .14, '#ffffff'), -.1, .18, -.02)));
    const COL = ['#9aa3b5', '#b8bfcc', '#7d8596', '#c9ced8', '#ffffff', '#8d95a6'], d = new T.Object3D(), cl = new T.Color();
    const bandada = (x, y, z, n) => { const im = new T.InstancedMesh(m.geometry, m.material, n), g = new T.Group(); im.castShadow = false; im.frustumCulled = false; for (let i = 0; i < n; i++) im.setColorAt(i, cl.set(COL[i % COL.length])); g.position.set(x, y, z); g.add(im); vivo.add(g); return { im, g }; };
    const pl = bandada(PX, yAnillo, PZ, 7), ps = Array.from({ length: 7 }, (_, i) => ({ th: i / 7 * TAU + .3, r: 2.32 + (i % 3) * .17, v: -1, a0: 0, a1: 0, h: rr(0, TAU) }));
    anim((t, dt) => {
      if (!pl.g.parent.visible) return; dt = Math.min(.1, dt || .016);
      const fa = Math.atan2(frida.position.z - PZ, frida.position.x - PX);
      ps.forEach((q, i) => {
        let y = 0, rx = 0, rz = 0, hd;
        if (q.v < 0) {
          const da = Math.atan2(Math.sin(q.th - fa), Math.cos(q.th - fa));
          if (Math.abs(da) * 2.5 < .95) { q.v = 0; q.a0 = q.th; q.a1 = q.th + (da >= 0 ? 1 : -1) * (1.2 + (i % 3) * .3); }
          rx = Math.max(0, Math.sin(t * 5 + i * 2.1)) * .55; hd = q.h + Math.sin(t * .35 + i) * .7;
        } else {
          q.v += dt; const u = Math.min(1, q.v / 1.25), e = u * u * (3 - 2 * u); q.th = q.a0 + (q.a1 - q.a0) * e; y = Math.sin(PI * u) * 1.2; rz = Math.sin(t * 34 + i) * .45; rx = -.2;
          const sgn = q.a1 > q.a0 ? 1 : -1; hd = Math.atan2(-Math.sin(q.th) * sgn, Math.cos(q.th) * sgn); if (u >= 1) { q.v = -1; q.h = hd; }
        }
        d.position.set(Math.cos(q.th) * q.r, y, Math.sin(q.th) * q.r); d.rotation.set(rx, hd, rz); d.updateMatrix(); pl.im.setMatrixAt(i, d.matrix);
      });
      pl.im.instanceMatrix.needsUpdate = true;
    });
    const ax = IX, az2 = IZ + 4.6, at2 = bandada(ax, alto(ax, az2) + .02, az2, 5), xs = [-2.4, -1.5, -.2, .7, 1.7];
    anim(t => { if (!at2.g.parent.visible) return; for (let i = 0; i < 5; i++) { const a = t * .16 + i * 1.3; d.position.set(xs[i] + Math.cos(a) * .35, 0, Math.sin(a) * .25); d.rotation.set(Math.max(0, Math.sin(t * 4.4 + i * 2)) * .55, -a + (i % 2 ? PI : 0), 0); d.updateMatrix(); at2.im.setMatrixAt(i, d.matrix); } at2.im.instanceMatrix.needsUpdate = true; });
  }

  /* ---------- EL ESTUDIO DE LUCHO: casita abierta de un lado, paredes oscuras, micrófono, cámara, aro de luz, gráfica que sube y EN VIVO ---------- */
  {
    const EX = -26.6, EZ = 21.4, ERY = -.94, W = 4.2, D = 3.3, H = 2.5, EXT = '#fff1c9', GRIS = '#40444d', CAFE = '#4e3d33', NEG = '#22232a';
    const txG = lienzo(256, 144, (x, Wc, Hc) => { x.fillStyle = '#0f1a24'; x.fillRect(0, 0, Wc, Hc); x.strokeStyle = 'rgba(120,160,200,.18)'; x.lineWidth = 1; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(0, i * 24); x.lineTo(Wc, i * 24); x.stroke(); x.beginPath(); x.moveTo(i * 44, 0); x.lineTo(i * 44, Hc); x.stroke(); }
      const ys = [118, 110, 114, 98, 102, 86, 90, 72, 78, 60, 52, 58, 40, 30, 22]; x.beginPath(); ys.forEach((y, i) => x.lineTo(10 + i * 17, y)); x.lineTo(10 + 14 * 17, Hc); x.lineTo(10, Hc); x.closePath(); const gg = x.createLinearGradient(0, 20, 0, Hc); gg.addColorStop(0, 'rgba(60,220,120,.55)'); gg.addColorStop(1, 'rgba(60,220,120,0)'); x.fillStyle = gg; x.fill();
      x.strokeStyle = '#3ddc78'; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath(); ys.forEach((y, i) => x.lineTo(10 + i * 17, y)); x.stroke(); x.fillStyle = '#3ddc78'; x.beginPath(); x.arc(10 + 14 * 17, 22, 7, 0, TAU); x.fill(); flecha(x, 214, 52, 16, PI / 4, '#3ddc78'); x.fillStyle = '#ffd23e'; x.fillRect(14, 10, 46, 8); x.fillStyle = '#5a6a7a'; x.fillRect(14, 22, 30, 6); });
    const txV = lienzo(256, 96, (x, Wc, Hc) => { x.fillStyle = '#1d1f24'; x.fillRect(0, 0, Wc, Hc); x.fillStyle = '#e8333a'; redondo(x, 6, 6, Wc - 12, Hc - 12, 22); x.fill(); x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(44, Hc / 2, 14, 0, TAU); x.fill(); letra(x, 'EN VIVO', 150, Hc / 2 + 3, 46, '#fffaf0', 170, 700); });
    const g = new T.Group(), bz = -D / 2;
    g.add(at(caja(W + .3, 1.5, D + .3, '#e3d8c2'), 0, -.65, 0), at(caja(W - .1, .06, D - .1, NEG), 0, .12, 0), at(caja(1.9, .02, 1.3, '#8a2f3a'), .15, .16, bz + 1.75));
    g.add(at(caja(W, H, .14, EXT), 0, .1 + H / 2, bz + .07), at(caja(W - .34, H - .06, .06, GRIS), 0, .1 + H / 2, bz + .17));
    for (const s of [-1, 1]) g.add(at(caja(.14, H, D, EXT), s * (W / 2 - .07), .1 + H / 2, 0), at(caja(.06, H - .06, D - .3, CAFE), s * (W / 2 - .17), .1 + H / 2, .1), at(caja(.24, H + .02, .26, '#e9d6a6'), s * (W / 2 - .1), .11 + H / 2, D / 2 - .12));
    g.add(at(caja(W + .02, .18, .24, '#e9d6a6'), 0, .1 + H - .09, D / 2 - .12), at(caja(W - .2, .06, D - .1, '#1a1b20'), 0, .1 + H - .03, 0));
    g.add(at(M(tejadoGeo(W + .5, 1.05, D + .5), '#d9603f'), 0, .1 + H, 0), at(M(tejadoGeo(W - .2, .88, .1), EXT), 0, .1 + H + .02, D / 2 + .3));
    const mV = matTx(txV, 1.1), vf = cara(.94, .33, mV); g.add(at(caja(1.0, .39, .06, '#15151a'), 0, .1 + H + .28, D / 2 + .37)); vf.position.set(0, .1 + H + .28, D / 2 + .405); g.add(vf);
    // paneles para el sonido en las paredes de los lados
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.add(at(caja(.05, .46, .46, (i + j) % 2 ? '#2a2b31' : '#6b4a3a'), s * (W / 2 - .21), 1.15 + j * .58, bz + .75 + i * .62));
    // escritorio, monitor con la gráfica que sube, teclado y micrófono de brazo
    g.add(at(caja(2.3, .09, .85, '#2a2a30'), -.15, .95, bz + .7), at(caja(.07, .82, .75, '#1d1f24'), -1.22, .52, bz + .7), at(caja(.55, .55, .75, '#3d4048'), .7, .45, bz + .7));
    g.add(at(caja(1.18, .72, .06, '#15151a'), -.5, 1.53, bz + .42), at(cil(.04, .04, .3, '#15151a', 6), -.5, 1.13, bz + .4), at(caja(.36, .03, .22, '#15151a'), -.5, 1.0, bz + .42), at(caja(.62, .03, .2, '#3d4048'), -.45, 1.01, bz + .88));
    const scr = cara(1.08, .62, matTx(txG, .9)); scr.position.set(-.5, 1.53, bz + .452); g.add(scr);
    const mb = [.75, 1.0, bz + .3], m1 = [.75, 1.48, bz + .3], m2 = [.48, 1.78, bz + .95], m3 = [.38, 1.52, bz + 1.22];
    g.add(at(caja(.12, .06, .14, '#2a2a30'), .75, 1.02, bz + .3), P.barra(mb, m1, .028, '#2a2a30'), P.barra(m1, m2, .028, '#2a2a30'), P.barra(m2, m3, .028, '#2a2a30'));
    const mic = cil(.075, .075, .26, '#2a2a30', 10); mic.rotation.x = .5; g.add(at(mic, .38, 1.43, bz + 1.27), at(blob(.085, .085, .085, '#8a93a3'), .38, 1.55, bz + 1.2));
    // silla
    g.add(at(caja(.62, .12, .6, '#e8333a'), .3, .58, bz + 1.6), at(caja(.62, .85, .12, '#2a2a30'), .3, 1.08, bz + 1.92), at(cil(.05, .05, .42, '#3b3340', 6), .3, .34, bz + 1.6), at(caja(.62, .05, .08, '#3b3340'), .3, .14, bz + 1.6), at(caja(.08, .05, .62, '#3b3340'), .3, .14, bz + 1.6));
    // cámara en trípode
    const cam = new T.Group(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; cam.add(P.barra([Math.cos(a) * .28, 0, Math.sin(a) * .28], [0, 1.2, 0], .022, '#2a2a30')); }
    cam.add(at(caja(.28, .24, .44, '#15151a'), 0, 1.36, 0), at(cil(.1, .12, .22, '#2a2a30', 10).rotateX(PI / 2), 0, 1.36, .32), at(blob(.035, .035, .035, '#ff3b3b', { glow: 2 }), .1, 1.5, .18));
    cam.rotation.y = Math.atan2(.3 + 1.35, -.2); g.add(at(cam, -1.35, .1, bz + 1.85));
    // aro de luz encendido
    const aro = new T.Group(); aro.add(P.barra([0, 0, 0], [0, 1.45, 0], .025, '#2a2a30')); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; aro.add(P.barra([Math.cos(a) * .25, 0, Math.sin(a) * .25], [0, .3, 0], .02, '#2a2a30')); }
    aro.add(at(M(new T.TorusGeometry(.36, .055, 8, 28), '#ffffff', { glow: 1.8 }), 0, 1.75, 0), at(caja(.07, .14, .03, '#15151a'), 0, 1.75, 0));
    aro.rotation.y = Math.atan2(.3 - 1.55, (bz + 1.6) - (bz + 2.3)); g.add(at(aro, 1.55, .1, bz + 2.3));
    // EN VIVO en la pared del fondo, repisa con plantita, un torito verde y un osito rojo
    g.add(at(caja(.84, .34, .05, '#15151a'), 1.45, 1.3, bz + .22)); const vv = cara(.78, .29, mV); vv.position.set(1.45, 1.3, bz + .25); g.add(vv);
    g.add(at(caja(.74, .06, .26, '#6b4a32'), -1.47, 1.66, bz + .32), at(cil(.09, .07, .16, '#e8a27c', 8), -1.71, 1.77, bz + .32), at(blob(.13, .12, .13, '#4fae5c'), -1.71, 1.91, bz + .32));
    g.add(at(blob(.11, .08, .15, '#2fbf6b'), -1.45, 1.76, bz + .32), at(blob(.06, .06, .06, '#2fbf6b'), -1.45, 1.82, bz + .43), at(cil(.012, .02, .1, '#fffaf0', 4).rotateZ(1.2), -1.4, 1.87, bz + .42), at(cil(.012, .02, .1, '#fffaf0', 4).rotateZ(-1.2), -1.5, 1.87, bz + .42));
    g.add(at(blob(.1, .11, .09, '#e8554e'), -1.2, 1.79, bz + .32), at(blob(.07, .07, .07, '#e8554e'), -1.2, 1.91, bz + .36), at(blob(.03, .03, .03, '#e8554e'), -1.15, 1.97, bz + .35), at(blob(.03, .03, .03, '#e8554e'), -1.25, 1.97, bz + .35));
    // plantas en la entrada
    g.add(at(cil(.24, .18, .42, '#e8a27c', 8), -W / 2 + .45, .33, D / 2 - .5), at(blob(.34, .45, .34, '#4fae5c'), -W / 2 + .45, .85, D / 2 - .5), at(blob(.2, .3, .2, '#6cc070'), -W / 2 + .6, 1.1, D / 2 - .45));
    alta(g, EX, EZ, 2.6, { ry: ERY, y: techo(EX, EZ, 2.2) + .02 }, 'estudio'); piso(EX, EZ, 2.6);
    for (const s of [-1, 1]) pon(maceta(s > 0 ? '#ffd166' : '#e8a27c'), EX + Math.sin(ERY) * 2.3 + Math.cos(ERY) * s * 1.6, EZ + Math.cos(ERY) * 2.3 - Math.sin(ERY) * s * 1.6, .5);
    ctx.lugar('estudio', { x: EX, z: EZ, d: 10.5, az: ERY - .25, el: .3, dy: .4, n: 'El estudio', zona: 'El Valle' });
  }

  /* ---------- GIMNASIO con pesas a la vista y la máquina de Cola ---------- */
  {
    const GX = -45.0, GZ = 26.3, W = 3.9, D = 3.0, H = 2.5, AZ = '#2f7fd6', BL = '#fffaf0';
    const tx = lienzo(512, 128, (x, Wc, Hc) => { x.fillStyle = '#ffd23e'; x.fillRect(0, 0, Wc, Hc); x.fillStyle = '#27323f'; redondo(x, 8, 8, Wc - 16, Hc - 16, 22); x.fill(); x.fillStyle = '#ffd23e'; for (const cx of [60, Wc - 60]) { x.fillRect(cx - 26, 54, 52, 12); x.fillRect(cx - 32, 40, 12, 40); x.fillRect(cx + 20, 40, 12, 40); } letra(x, 'Gimnasio', Wc / 2, Hc / 2 + 3, 66, '#fffaf0', 300, 700); });
    const g = new T.Group(), bz = -D / 2;
    g.add(at(caja(W + .3, 1.5, D + .3, '#e3d8c2'), 0, -.65, 0), at(caja(W - .1, .06, D - .1, '#3a3d44'), 0, .12, 0));
    g.add(at(caja(W, H, .16, AZ), 0, .1 + H / 2, bz + .08), at(caja(W - .7, 1.4, .04, '#bfe6f5', { gloss: 1 }), 0, 1.3, bz + .18));
    for (const s of [-1, 1]) g.add(at(caja(.16, H, D, AZ), s * (W / 2 - .08), .1 + H / 2, 0), at(caja(.26, H + .02, .26, BL), s * (W / 2 - .1), .11 + H / 2, D / 2 - .12), at(caja(.06, .5, D - .4, '#ffd23e'), s * (W / 2 - .19), 1.0, .1));
    g.add(at(caja(W + .1, .4, .26, BL), 0, .1 + H - .2, D / 2 - .12), at(caja(W + .4, .2, D + .4, BL), 0, .1 + H + .1, 0));
    g.add(at(K.box(2.7, .62, .14, '#27323f', { r: .2 }), 0, H + .62, D / 2 - .1)); const sg = cara(2.5, .58, matTx(tx)); sg.position.set(0, H + .62, D / 2 - .025); g.add(sg);
    // estante de mancuernas
    g.add(at(caja(2.2, .06, .42, '#2a2a30'), 0, .58, bz + .45), at(caja(2.2, .06, .42, '#2a2a30'), 0, .92, bz + .45)); for (const s of [-1, 1]) g.add(at(caja(.06, .9, .42, '#2a2a30'), s * 1.08, .55, bz + .45));
    ['#e8554e', '#ffd23e', '#3b9cf2', '#2fbf6b', '#b06be0', '#ff8a3c'].forEach((c, i) => { const y = i < 3 ? .68 : 1.02, x = -.7 + (i % 3) * .7; const h = cil(.025, .025, .34, '#8a93a3', 6); h.rotation.z = PI / 2; g.add(at(h, x, y, bz + .45)); for (const s of [-1, 1]) { const e = cil(.075, .075, .09, c, 8); e.rotation.z = PI / 2; g.add(at(e, x + s * .15, y, bz + .45)); } });
    // banco con barra y discos
    g.add(at(caja(.36, .1, 1.1, '#e8333a'), -1.0, .5, .25), at(caja(.08, .38, .08, '#2a2a30'), -1.0, .3, .65), at(caja(.08, .38, .08, '#2a2a30'), -1.0, .3, -.15));
    for (const s of [-1, 1]) g.add(at(cil(.03, .03, 1.0, '#2a2a30', 6), -1.0 + s * .5, .62, -.25));
    const bar = cil(.025, .025, 1.7, '#cfd4dc', 6); bar.rotation.z = PI / 2; g.add(at(bar, -1.0, 1.1, -.25)); for (const s of [-1, 1]) { const dd = cil(.3, .3, .07, '#2a2a30', 14); dd.rotation.z = PI / 2; const d2 = cil(.22, .22, .08, '#e8333a', 12); d2.rotation.z = PI / 2; g.add(at(dd, -1.0 + s * .7, 1.1, -.25), at(d2, -1.0 + s * .62, 1.1, -.25)); }
    // saco de box, pesas rusas y tapete
    g.add(at(cil(.02, .02, .5, '#8a93a3', 4), 1.2, 2.3, .55), at(cil(.21, .21, .85, '#e8333a', 12), 1.2, 1.6, .55), at(cil(.22, .22, .06, '#27323f', 12), 1.2, 2.02, .55));
    [[.6, '#2a2a30'], [.95, '#ff8a3c'], [1.3, '#3b9cf2']].forEach(([x, c]) => g.add(at(blob(.13, .12, .13, c), x, .25, bz + .8), at(K.torus(.08, .025, c), x, .4, bz + .8)));
    g.add(at(caja(.62, .02, 1.3, '#b06be0'), .25, .16, .45));
    alta(g, GX, GZ, 2.7, { ry: PI, y: techo(GX, GZ, 2.2) + .02 }, 'gimnasio'); piso(GX, GZ, 2.6);
    // máquina de Cola roja junto a la pared
    const tc = txColaG.clone(); tc.repeat.x = .5; tc.needsUpdate = true;
    const mq = new T.Group(); mq.add(at(K.box(1.0, 1.9, .72, '#e8333a', { r: .12 }), 0, .95, 0), at(caja(.56, .9, .04, '#bfe6f5', { glow: .25 }), -.12, 1.0, .37), at(caja(.18, .5, .05, '#2a2a30'), .32, 1.05, .37), at(caja(.6, .14, .05, '#2a2a30'), -.12, .35, .37));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) mq.add(at(cil(.05, .05, .2, ['#e8333a', '#fffaf0', '#ffd23e'][j], 6), -.3 + i * .18, .7 + j * .28, .34));
    const fc = cara(.9, .36, matTx(tc, .35)); fc.position.set(0, 1.68, .37); mq.add(fc);
    pon(mq, GX - 2.45, GZ - .9, .7, { ry: PI });
  }

  /* ---------- LETREROS: Playa Turquesa, Urbanización Tunari y Sube de Nivel ---------- */
  {
    const txPl = lienzo(512, 192, (x, W, H) => { const gg = x.createLinearGradient(0, 0, 0, H); gg.addColorStop(0, '#2ad4d2'); gg.addColorStop(1, '#0f9fb5'); x.fillStyle = gg; x.fillRect(0, 0, W, H); x.strokeStyle = '#fffaf0'; x.lineWidth = 8; redondo(x, 10, 10, W - 20, H - 20, 24); x.stroke(); x.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(40 + i * 48, H - 34, 16, PI, 0); x.fill(); } x.fillStyle = '#ffd23e'; x.beginPath(); x.arc(330, 50, 18, 0, TAU); x.fill(); letra(x, 'Playa', 170, 62, 62, '#fffaf0', 300, 700); letra(x, 'Turquesa', 170, 118, 62, '#fffaf0', 300, 700); flecha(x, 428, 96, 56, PI, '#fffaf0'); });
    pon(tablero(2.6, .98, matTx(txPl), { alto: 1.55, c: '#f1e8d6', doble: true }), -37.7, 22.5, .9, { ry: PI - .35 });
    const tbl = G(at(K.box(.32, .06, 1.3, '#ff8a3c', { r: .5 }), 0, .04, 0)); tbl.rotation.y = .5; pon(tbl, -38.4, 23.2, 0);
    const txTu = lienzo(512, 200, (x, W, H) => { x.fillStyle = '#2f7d4f'; x.fillRect(0, 0, W, H); x.strokeStyle = '#fffaf0'; x.lineWidth = 6; redondo(x, 10, 10, W - 20, H - 20, 22); x.stroke(); x.fillStyle = '#e9f5ea'; x.beginPath(); x.moveTo(380, 150); x.lineTo(425, 62); x.lineTo(450, 104); x.lineTo(468, 82); x.lineTo(498, 150); x.fill(); x.fillStyle = '#fffaf0'; x.beginPath(); x.moveTo(410, 92); x.lineTo(425, 62); x.lineTo(440, 92); x.fill(); flecha(x, 74, 100, 54, 0, '#ffd23e'); letra(x, 'Urbanización', 250, 74, 50, '#fffaf0', 250, 700); letra(x, 'Tunari', 250, 136, 62, '#ffd23e', 250, 700); });
    alta(tablero(2.6, 1.02, matTx(txTu), { alto: 1.45, c: '#8a5a3c' }), -66.3, -13.4, 1.0, { ry: .21 }, 'letrero Tunari');
    const txS = lienzo(512, 288, (x, W, H) => { x.fillStyle = '#6b4a32'; x.fillRect(0, 0, W, H); const gg = x.createLinearGradient(0, 12, 0, 186); gg.addColorStop(0, '#ffb43c'); gg.addColorStop(1, '#ff6b3d'); x.fillStyle = gg; redondo(x, 12, 12, W - 24, 174, 26); x.fill(); flecha(x, 82, 100, 62, 0, '#fffaf0'); letra(x, 'Sube de', 300, 66, 66, '#fffaf0', 330, 700); letra(x, 'Nivel', 300, 136, 82, '#fffaf0', 330, 700); x.fillStyle = '#3b4a8c'; redondo(x, 12, 198, W - 24, 78, 20); x.fill(); letra(x, 'La Altura · 4.000 msnm', W / 2, 238, 40, '#fffaf0', W - 60, 700); });
    alta(tablero(2.9, 1.63, matTx(txS), { alto: 1.45, c: '#6b4a32' }), -24.8, -13.6, 1.2, { ry: -.7 }, 'letrero Sube de Nivel');
  }

  /* ---------- VIDA: gente alrededor de la laguna, de la parrilla al cine y niños en la cancha ---------- */
  {
    const sur = []; for (let i = 0; i <= 10; i++) { const a = (25 + i * 13) * PI / 180; sur.push([L.x + Math.cos(a) * 13.7, L.z + Math.sin(a) * 9.95]); }
    ctx.gente(sur, { n: 3, vel: 1.05, pausa: 2, hacer: i => andarin({ largo: i === 1, ropa: ['#ff8fb1', '#3b9cf2', '#ffd23e'][i] }) });
    ctx.gente([[-33.6, -6.9], [-33.1, -9.2], [-33.4, -12.4], [-34.3, -14.9]], { n: 2, vel: .95, pausa: 2.5, hacer: i => andarin({ largo: !i, ropa: ['#39b97a', '#ff8a3c'][i], gorra: i ? '#3b5b8c' : null }) });
    const ccx = -19.3, ccz = 21.0, yc = techo(ccx, ccz, 3.5) + .04 + .06;
    [[[-22.6, 20.2], [-19.4, 21.7], [-16.2, 20.5]], [[-21.8, 22.3], [-18.6, 20.0], [-16.8, 22.1]], [[-17.3, 19.7], [-20.4, 20.9], [-22.2, 21.9]]].forEach((r, i) => ctx.gente(r, { n: 1, vel: 2.0 + i * .2, y: yc, hacer: () => andarin({ s: .62, ropa: ['#e8554e', '#3b9cf2', '#ffd23e'][i], largo: i === 2 }) }));
    const bal = G(at(blob(.17, .17, .17, '#fffaf0'), 0, 0, 0), at(blob(.172, .06, .172, '#27323f'), 0, 0, 0)), gb = funde(bal, true); vivo.add(gb);
    anim(t => { if (gb.parent && !gb.parent.visible) return; gb.position.set(ccx + Math.sin(t * .9) * 2.9, yc + .17 + Math.abs(Math.sin(t * 4.2)) * .55, ccz + Math.sin(t * 1.7) * 1.2); gb.rotation.set(t * 5, t * 2, 0); });
  }

  /* ---------- ESTADOS: paro de transporte y día de feria ---------- */
  {
    // PARO: pancarta en las dos paradas de trufi (casillas 47 y 58); los trufis de la costanera se quedan quietos
    const txParo = lienzo(256, 80, (x, W, H) => { x.fillStyle = '#fffaf0'; x.fillRect(0, 0, W, H); x.fillStyle = '#e8333a'; x.fillRect(0, 0, W, 9); x.fillRect(0, H - 9, W, 9); letra(x, 'PARO', W / 2, H / 2 + 2, 60, '#e8333a', W * .86, 800); });
    const mParo = matTx(txParo), pancartas = [];
    Object.values(paradas).forEach(pa => {
      const q = pa.pq, g = new T.Group(), f = cara(2.3, .64, mParo), b = cara(2.3, .64, mParo, f.geometry);
      f.position.set(0, 1.62, .66); b.position.set(0, 1.62, .62); b.rotation.y = PI; g.add(f, b);
      const fijo = new T.Group(); for (const s of [-1, 1]) for (const y of [1.36, 1.88]) fijo.add(at(caja(.06, .06, .12, '#4a5061'), s * 1.18, y, .64));
      for (const s of [-1, 1]) { fijo.add(at(cil(.03, .03, 1.35, '#b97f4c', 5), s * .95, .67, 1.15), at(caja(.56, .38, .04, '#fffaf0'), s * .95, 1.3, 1.15)); const c1 = cara(.5, .3, mParo); c1.position.set(s * .95, 1.3, 1.175); g.add(c1); }
      g.add(funde(fijo, false)); g.position.set(q.x, q.y, q.z); g.rotation.y = q.ang; g.visible = false; raiz.add(g); pancartas.push(g);
    });
    ctx.estado('paro', v => { marchaObj = v ? 0 : 1; pancartas.forEach(p => { p.visible = !!v; }); });

    // FERIA: banderines sobre la plaza, dos puestos más y globos
    const feria = new T.Group(); feria.visible = false; raiz.add(feria);
    const cuerdas = new T.Group(), top = [PX, yP + 2.95, PZ], tira = [], postes = [];
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; postes.push([PX + Math.cos(a) * 4.0, yP + 2.62, PZ + Math.sin(a) * 4.0]); }
    postes.forEach(p => tira.push([top, p, .35, 6])); for (let i = 0; i < 4; i++) tira.push([postes[i], postes[(i + 1) % 4], .45, 7]);
    const ptsB = [];
    tira.forEach(([a, b, sag, n]) => { let prev = a; for (let k = 1; k <= 8; k++) { const u = k / 8, p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * PI) * sag, a[2] + (b[2] - a[2]) * u]; cuerdas.add(P.barra(prev, p, .014, '#fffaf0')); prev = p; } for (let k = 1; k <= n; k++) { const u = k / (n + 1); ptsB.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * PI) * sag, a[2] + (b[2] - a[2]) * u, Math.atan2(b[0] - a[0], b[2] - a[2])]); } });
    feria.add(funde(cuerdas, false));
    const tri = new T.ConeGeometry(.16, .32, 3); tri.rotateX(PI); tri.scale(1, 1, .18); tri.translate(0, -.16, 0);
    const ban = new T.InstancedMesh(tri, K.mat('#ffffff'), ptsB.length), d = new T.Object3D(), cl = new T.Color(), CB = ['#e8333a', '#ffd23e', '#2fbf6b', '#3b9cf2', '#ff8fb1', '#b06be0', '#ff8a3c'];
    ptsB.forEach((p, i) => { d.position.set(p[0], p[1], p[2]); d.rotation.set(0, p[3] + PI / 2, 0); d.updateMatrix(); ban.setMatrixAt(i, d.matrix); ban.setColorAt(i, cl.set(CB[i % CB.length])); }); ban.castShadow = false; ban.userData.propio = true; feria.add(ban);
    // puestos de feria: algodón de azúcar y juguetes
    const puestoF = (c1, c2, cosas) => { const g = new T.Group(); g.add(at(caja(1.9, .74, .8, '#fffaf0'), 0, .37, 0), at(caja(1.94, .2, .84, c1), 0, .64, 0)); for (const s of [-1, 1]) g.add(at(cil(.04, .04, 2.0, '#ffffff', 6), s * .9, 1.0, -.35)); for (let i = 0; i < 5; i++) { const t2 = caja(.4, .07, 1.3, i % 2 ? c1 : c2); t2.rotation.x = .3; g.add(at(t2, -.8 + i * .4, 2.0, .05)); } cosas(g); return g; };
    const algodon = g => { for (let i = 0; i < 5; i++) g.add(at(cil(.015, .015, .5, '#fffaf0', 4), -.6 + i * .3, 1.0, .05), at(blob(.16, .2, .16, i % 2 ? '#ffb3d1' : '#c9e8ff'), -.6 + i * .3, 1.32, .05)); };
    const juguetes = g => { for (let i = 0; i < 4; i++) { g.add(at(cil(.015, .015, .55, '#fffaf0', 4), -.6 + i * .4, 1.02, .1)); const r = caja(.3, .3, .03, CB[i]); r.rotation.z = PI / 4; g.add(at(r, -.6 + i * .4, 1.33, .1)); } g.add(at(blob(.18, .18, .18, '#ffd23e'), .5, .85, -.15), at(blob(.16, .16, .16, '#e8333a'), .15, .84, -.2)); };
    const sitiosF = [[PX - 3.75, PZ, PI / 2, algodon, '#ff8fb1', '#fffaf0'], [-30.7, -2.4, .05, juguetes, '#3b9cf2', '#ffd23e']], globos = [];
    sitiosF.forEach(([x, z, ry, cosas, c1, c2]) => { if (!libre(x, z, .9) && CHK) console.warn('valle: puesto de feria junto a otra cosa (revisar a ojo)', x, z); const g = funde(puestoF(c1, c2, cosas), true), y = Math.max(alto(x, z), Math.hypot(x - PX, z - PZ) < PR ? yP + .03 : 0); g.position.set(x, y, z); g.rotation.y = ry; feria.add(g); for (let i = 0; i < 5; i++) globos.push({ x: x + Math.sin(ry) * -.35 + Math.cos(ry) * (.95 - i * .08), y: y + 2.6 + (i % 3) * .3, z: z + Math.cos(ry) * -.35 - Math.sin(ry) * (.95 - i * .08), f: i * 1.3 }); });
    for (let i = 0; i < 5; i++) globos.push({ libre: true, f: i / 5 });
    const gl = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), K.mat('#ffffff', { gloss: 1 }), globos.length), hilos = new T.Group();
    globos.forEach((q, i) => { gl.setColorAt(i, cl.set(CB[(i * 3) % CB.length])); if (!q.libre) hilos.add(P.barra([q.x - Math.sin(i) * .1, q.y - 1.0, q.z], [q.x, q.y - .3, q.z], .008, '#fffaf0')); });
    gl.castShadow = false; gl.frustumCulled = false; feria.add(gl, funde(hilos, false));
    anim(t => { if (!feria.visible) return; globos.forEach((q, i) => { if (q.libre) { const u = (t * .05 + q.f) % 1, a = q.f * 9 + t * .3; d.position.set(PX + Math.cos(a) * (1.2 + u * 3), yP + 2 + u * 16, PZ + Math.sin(a) * (1.2 + u * 3)); } else d.position.set(q.x + Math.sin(t * 1.3 + q.f) * .08, q.y + Math.sin(t * 1.7 + q.f) * .05, q.z + Math.cos(t * 1.1 + q.f) * .08); d.rotation.set(0, 0, Math.sin(t + i) * .1); d.scale.set(.26, .32, .26); d.updateMatrix(); gl.setMatrixAt(i, d.matrix); }); gl.instanceMatrix.needsUpdate = true; });
    ctx.estado('feria', v => { feria.visible = !!v; });
  }

  /* ================= ESTA RONDA: florería, café de juegos de mesa, futbolín, Mundial 2026 y un secreto en la orilla ================= */
  {
    const ICO0 = new T.IcosahedronGeometry(1, 0), D0 = .14;
    const bolita = (r, c, o) => { const m = M(ICO0, c, o); m.scale.setScalar(r); return m; };
    const ovalo = (rx, ry, rz, c, o) => { const m = M(ICO0, c, o); m.scale.set(rx, ry, rz); return m; };
    const enSitio = (S, x, y, z, ry = 0, rx = 0) => S.clone().multiply(mLoc(x, y, z, ry, rx));
    // lo muy chico (fichas, cartas, etiquetas, foquitos) no proyecta sombra: casi no se nota y ahorra triángulos en la pasada de sombras (la gente y lo marcado con userData.sombra sí)
    const sinSombra = (g, rMax = .16) => { const v = new T.Vector3(); g.updateMatrixWorld(true); const rec = o => { if (o.brazos || o.userData.sombra) return; if (o.isMesh && !o.isInstancedMesh) { const gg = o.geometry; if (!gg.boundingSphere) gg.computeBoundingSphere(); o.getWorldScale(v); if (gg.boundingSphere.radius * Math.max(v.x, v.y, v.z) < rMax) o.castShadow = false; } o.children.forEach(rec); }; rec(g); return g; };
    const NQ = [];                                    // cuadros pintados de todo lo nuevo: al final van en UNA malla
    const mVC = K.mat('#ffffff').clone(); mVC.vertexColors = true;
    // varias piezas que se mueven juntas en UNA sola malla (una llamada de dibujo): m.mueve(i, matriz) recoloca la pieza i; m.listo() al final del cuadro
    function movil(partes, sombra) {
      let nv = 0, ni = 0; partes.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni), base = [], cl = new T.Color(); let b = 0, bi = 0;
      partes.forEach(([g, c]) => {
        const p = g.attributes.position, n = g.attributes.normal, ca = g.attributes.color, P0 = new Float32Array(p.count * 3), N0 = new Float32Array(p.count * 3); if (c) cl.set(c);
        for (let i = 0; i < p.count; i++) { P0[i * 3] = p.getX(i); P0[i * 3 + 1] = p.getY(i); P0[i * 3 + 2] = p.getZ(i); N0[i * 3] = n.getX(i); N0[i * 3 + 1] = n.getY(i); N0[i * 3 + 2] = n.getZ(i); const k = (b + i) * 3; if (!c && ca) { col[k] = ca.getX(i); col[k + 1] = ca.getY(i); col[k + 2] = ca.getZ(i); } else { col[k] = cl.r; col[k + 1] = cl.g; col[k + 2] = cl.b; } }
        if (g.index) { for (let i = 0; i < g.index.count; i++) idx[bi + i] = b + g.index.getX(i); bi += g.index.count; } else { for (let i = 0; i < p.count; i++) idx[bi + i] = b + i; bi += p.count; }
        base.push([b, p.count, P0, N0]); b += p.count;
      });
      const geo = new T.BufferGeometry(), aP = new T.BufferAttribute(pos, 3), aN = new T.BufferAttribute(nor, 3); aP.setUsage(T.DynamicDrawUsage); aN.setUsage(T.DynamicDrawUsage);
      geo.setAttribute('position', aP); geo.setAttribute('normal', aN); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(new T.BufferAttribute(idx, 1));
      const m = new T.Mesh(geo, mVC), nm = new T.Matrix3(); m.frustumCulled = false; m.castShadow = !!sombra; m.receiveShadow = true;
      m.mueve = (i, M4) => {
        const [o, cnt, P0, N0] = base[i], e = M4.elements; nm.getNormalMatrix(M4); const q = nm.elements;
        for (let k = 0; k < cnt; k++) {
          const x = P0[k * 3], y = P0[k * 3 + 1], z = P0[k * 3 + 2], j = (o + k) * 3, a = N0[k * 3], bb = N0[k * 3 + 1], cc = N0[k * 3 + 2];
          pos[j] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          const nx = q[0] * a + q[3] * bb + q[6] * cc, ny = q[1] * a + q[4] * bb + q[7] * cc, nz = q[2] * a + q[5] * bb + q[8] * cc, l = Math.hypot(nx, ny, nz) || 1; nor[j] = nx / l; nor[j + 1] = ny / l; nor[j + 2] = nz / l;
        }
      };
      m.listo = () => { aP.needsUpdate = true; aN.needsUpdate = true; };
      return m;
    }
    // el muñequito de siempre, sentado (para las mesas)
    const sentado = o => { const p = quieto(o); p.piernas.forEach(l => { l.rotation.x = -1.48; }); p.brazos.forEach((a, i) => { a.rotation.x = -1.05; a.rotation.z = i ? .14 : -.14; }); return p; };

    /* ---- lo pintado de lo nuevo, en un solo lienzo de 512 ---- */
    const atN = atlasL(512, 512, x => {
      // FLORERÍA (348 × 112)
      x.fillStyle = '#2f7d4f'; redondo(x, 0, 0, 348, 112, 20); x.fill(); x.fillStyle = '#fff8ee'; redondo(x, 8, 8, 332, 96, 14); x.fill();
      const flC = (cx, cy, s, c) => { x.fillStyle = c; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - PI / 2; x.beginPath(); x.arc(cx + Math.cos(a) * s * .78, cy + Math.sin(a) * s * .78, s * .6, 0, TAU); x.fill(); } x.fillStyle = '#ffd23e'; x.beginPath(); x.arc(cx, cy, s * .42, 0, TAU); x.fill(); };
      const hjC = (cx, cy, a) => { x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = '#4fae5c'; x.beginPath(); x.ellipse(0, 0, 12, 5, 0, 0, TAU); x.fill(); x.restore(); };
      hjC(28, 66, .7); hjC(46, 30, -.4); hjC(320, 66, -.7); hjC(302, 30, .4);
      flC(34, 44, 15, '#ff6b8b'); flC(26, 82, 10, '#b48cf5'); flC(314, 44, 15, '#ff9f1c'); flC(322, 82, 10, '#ff6b8b');
      letra(x, 'Florería', 174, 60, 64, '#c2255c', 236, 700);
      // JUEGOS DE MESA (348 × 112): pizarra verde con marco de madera, un dado y un peón
      const Y1 = 116;
      x.fillStyle = '#6b4226'; redondo(x, 0, Y1, 348, 112, 16); x.fill(); x.fillStyle = '#1f5f57'; redondo(x, 8, Y1 + 8, 332, 96, 11); x.fill();
      x.fillStyle = '#fffaf0'; redondo(x, 20, Y1 + 36, 40, 40, 8); x.fill(); x.fillStyle = '#1f5f57'; for (const [a, b] of [[30, 46], [50, 66], [40, 56], [30, 66], [50, 46]]) { x.beginPath(); x.arc(a, Y1 + b, 4, 0, TAU); x.fill(); }
      x.fillStyle = '#ffd23e'; x.beginPath(); x.arc(309, Y1 + 42, 9, 0, TAU); x.fill(); x.beginPath(); x.moveTo(299, Y1 + 80); x.lineTo(303, Y1 + 52); x.lineTo(315, Y1 + 52); x.lineTo(319, Y1 + 80); x.closePath(); x.fill(); x.fillRect(295, Y1 + 78, 28, 6);
      letra(x, 'Juegos', 174, Y1 + 38, 44, '#fff3d6', 220, 700); letra(x, 'de Mesa', 174, Y1 + 80, 40, '#ffd23e', 220, 700);
      // MUNDIAL 2026 (512 × 136)
      const Y2 = 244;
      x.fillStyle = '#fffaf0'; x.fillRect(0, Y2, 512, 136);
      [['#75aadb', 0], ['#e8333a', 171], ['#1f9a4f', 342]].forEach(([c, a]) => { x.fillStyle = c; x.fillRect(a, Y2, 171, 13); x.fillRect(341 - a, Y2 + 123, 171, 13); });
      const balon = (cx, cy, r) => { x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); x.strokeStyle = '#15151a'; x.lineWidth = 3; x.stroke(); x.fillStyle = '#15151a'; x.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - PI / 2; x.lineTo(cx + Math.cos(a) * r * .36, cy + Math.sin(a) * r * .36); } x.closePath(); x.fill(); x.lineWidth = 2.5; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - PI / 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * r * .36, cy + Math.sin(a) * r * .36); x.lineTo(cx + Math.cos(a) * r * .95, cy + Math.sin(a) * r * .95); x.stroke(); } };
      balon(46, Y2 + 68, 28); balon(466, Y2 + 68, 28);
      letra(x, 'Mundial 2026', 256, Y2 + 71, 74, '#1b3c9a', 352, 700);
      // AJEDREZ (128 × 128)
      x.fillStyle = '#4a2c18'; x.fillRect(0, 384, 128, 128); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#8a5a34' : '#f3e3c3'; x.fillRect(4 + i * 15, 388 + j * 15, 15, 15); }
      // PARCHÍS (128 × 128)
      const PX0 = 132, PY0 = 384, CP = ['#ffd23e', '#2f6fd6', '#e8333a', '#2fbf6b'];
      x.fillStyle = '#fffaf0'; x.fillRect(PX0, PY0, 128, 128);
      [[0, 0], [80, 0], [80, 80], [0, 80]].forEach(([a, b], i) => { x.fillStyle = CP[i]; x.fillRect(PX0 + a, PY0 + b, 48, 48); x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(PX0 + a + 24, PY0 + b + 24, 15, 0, TAU); x.fill(); x.fillStyle = CP[i]; for (const [c, d] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) { x.beginPath(); x.arc(PX0 + a + 24 + c, PY0 + b + 24 + d, 3.6, 0, TAU); x.fill(); } });
      x.fillStyle = CP[0]; x.fillRect(PX0 + 56, PY0 + 8, 16, 40); x.fillStyle = CP[1]; x.fillRect(PX0 + 80, PY0 + 56, 40, 16); x.fillStyle = CP[2]; x.fillRect(PX0 + 56, PY0 + 80, 16, 40); x.fillStyle = CP[3]; x.fillRect(PX0 + 8, PY0 + 56, 40, 16);
      [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]].forEach(([a, b, c, d], i) => { x.fillStyle = CP[i]; x.beginPath(); x.moveTo(PX0 + 64, PY0 + 64); x.lineTo(PX0 + 48 + a * 32, PY0 + 48 + b * 32); x.lineTo(PX0 + 48 + c * 32, PY0 + 48 + d * 32); x.closePath(); x.fill(); });
      x.strokeStyle = '#9a8a74'; x.lineWidth = 1; for (let k = 0; k <= 6; k++) { x.beginPath(); x.moveTo(PX0 + 48 + k * 5.33, PY0); x.lineTo(PX0 + 48 + k * 5.33, PY0 + 48); x.moveTo(PX0 + 48 + k * 5.33, PY0 + 80); x.lineTo(PX0 + 48 + k * 5.33, PY0 + 128); x.moveTo(PX0, PY0 + 48 + k * 5.33); x.lineTo(PX0 + 48, PY0 + 48 + k * 5.33); x.moveTo(PX0 + 80, PY0 + 48 + k * 5.33); x.lineTo(PX0 + 128, PY0 + 48 + k * 5.33); x.stroke(); }
      x.strokeStyle = '#4a3b32'; x.lineWidth = 3; x.strokeRect(PX0 + 1.5, PY0 + 1.5, 125, 125);
      // CANCHA DEL FUTBOLÍN (196 × 112): franjas verdes y líneas blancas
      const FX0 = 264, FY0 = 384;
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#3f9e4c' : '#49ab57'; x.fillRect(FX0 + i * 24.5, FY0, 24.5, 112); }
      x.strokeStyle = '#ffffff'; x.lineWidth = 2.5; x.strokeRect(FX0 + 6, FY0 + 6, 184, 100); x.beginPath(); x.moveTo(FX0 + 98, FY0 + 6); x.lineTo(FX0 + 98, FY0 + 106); x.stroke(); x.beginPath(); x.arc(FX0 + 98, FY0 + 56, 15, 0, TAU); x.stroke();
      for (const s of [0, 1]) { const ax = s ? FX0 + 190 : FX0 + 6, d = s ? -1 : 1; x.strokeRect(Math.min(ax, ax + d * 30), FY0 + 26, 30, 60); x.strokeRect(Math.min(ax, ax + d * 13), FY0 + 40, 13, 32); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(ax + d * 21, FY0 + 56, 2.2, 0, TAU); x.fill(); }
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(FX0 + 98, FY0 + 56, 2.5, 0, TAU); x.fill();
      // (secreto) el corazón tallado en el tronco, con fondo transparente (160 × 232)
      const X0 = 352, cor = (cx, cy, s) => { x.beginPath(); x.moveTo(cx, cy + s * .95); x.bezierCurveTo(cx - s * 1.5, cy + s * .1, cx - s * .95, cy - s * 1.05, cx, cy - s * .38); x.bezierCurveTo(cx + s * .95, cy - s * 1.05, cx + s * 1.5, cy + s * .1, cx, cy + s * .95); x.closePath(); };
      const tallado = (s, cx, cy, sz, maxW) => { x.textAlign = 'center'; x.textBaseline = 'middle'; for (;;) { x.font = `700 ${sz}px ${FUENTE}`; if (!maxW || x.measureText(s).width <= maxW || sz < 10) break; sz -= 2; } x.lineJoin = 'round'; x.lineWidth = 7; x.strokeStyle = '#3f2414'; x.strokeText(s, cx, cy); x.fillStyle = '#e2b986'; x.fillText(s, cx, cy); };
      x.lineJoin = 'round'; x.lineCap = 'round'; cor(X0 + 80, 96, 60); x.strokeStyle = '#3f2414'; x.lineWidth = 14; x.stroke(); x.strokeStyle = '#e2b986'; x.lineWidth = 6; x.stroke();
      tallado('L', X0 + 50, 98, 40); tallado('Y', X0 + 110, 98, 40);
      cor(X0 + 80, 96, 11); x.strokeStyle = '#3f2414'; x.lineWidth = 5; x.stroke(); x.fillStyle = '#e2b986'; x.fill();
      { x.font = `700 28px ${FUENTE}`; const ps = ['23', '05', '2026'], ws = ps.map(t => x.measureText(t).width), gap = 14, tot = ws.reduce((a, b) => a + b) + gap * 2; let cx = X0 + 80 - tot / 2;   // 23·05·2026, con sus puntitos tallados
        ps.forEach((t, i) => { tallado(t, cx + ws[i] / 2, 198, 28); cx += ws[i]; if (i < 2) { x.beginPath(); x.arc(cx + gap / 2, 198, 3.2, 0, TAU); x.lineWidth = 4; x.strokeStyle = '#3f2414'; x.stroke(); x.fillStyle = '#e2b986'; x.fill(); cx += gap; } }); }
    }, false);
    const mN = new T.MeshStandardMaterial({ map: atN.tx, alphaTest: .5, roughness: .62 });
    const R = { flo: atN.r(0, 0, 348, 112), jue: atN.r(0, 116, 348, 112), mun: atN.r(0, 244, 512, 136), aje: atN.r(0, 384, 128, 128), par: atN.r(132, 384, 128, 128), fut: atN.r(264, 384, 196, 112), fec: atN.r(352, 0, 160, 232) };

    /* ---------- FLORERÍA: el puesto turquesa del mercado (el del lado de la laguna) ahora vende flores ---------- */
    if (sitioFlor) {
      const { x: FX0, z: FZ0, ry: FRY, y: FY0 } = sitioFlor, g = new T.Group(), S = mLoc(FX0, FY0, FZ0, FRY), MA = '#c98f5a', LIL = '#b48cf5', BL = '#fffaf0', VER = '#4fae5c';
      // ramilletes por tipo (todo barato: diamantitos, discos y bolitas)
      const ramo = (tipo, cs) => {
        const r = new T.Group(); r.add(at(ovalo(.15, tipo === 'tuli' ? .13 : .09, .15, VER), 0, .03, 0));
        if (tipo === 'rosa') { r.add(at(flor(.055, cs[0]), 0, .12, 0)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; r.add(at(flor(.05, cs[i % cs.length]), Math.cos(a) * .075, .085, Math.sin(a) * .075)); } }
        else if (tipo === 'tuli') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, rr2 = i % 2 ? .07 : .04; r.add(at(ovalo(.033, .052, .033, cs[i % cs.length]), Math.cos(a) * rr2, .17 + (i % 3) * .025, Math.sin(a) * rr2)); } }
        else if (tipo === 'gira') { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5, d = G(at(cil(.085, .085, .022, '#ffc21a', 10), 0, 0, 0), at(cil(.042, .042, .03, '#6b3f1f', 8), 0, .006, 0)); d.rotation.x = 1.15; const q = new T.Group(); q.add(at(d, 0, 0, 0)); q.rotation.y = i === 0 ? 0 : (i === 1 ? -.55 : .55); r.add(at(q, Math.cos(a) * .06, .24 + (i === 0 ? .06 : 0), Math.sin(a) * .04), at(cil(.012, .012, .24, '#3f8f4a', 4), Math.cos(a) * .06, .12, Math.sin(a) * .04)); } }
        else { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, rr2 = i % 2 ? .075 : .045, d = cil(.045, .045, .012, '#ffffff', 8); d.rotation.x = .5; d.rotation.y = a; r.add(at(d, Math.cos(a) * rr2, .11 + (i % 2) * .03, Math.sin(a) * rr2), at(bolita(.019, '#ffd23e', { noShadow: 1 }), Math.cos(a) * rr2, .12 + (i % 2) * .03, Math.sin(a) * rr2 + .015)); } }
        return r;
      };
      const cubeta = (tipo, cs, big) => { const k = big ? 1.4 : 1, c = G(at(cil(.13 * k, .1 * k, .22 * k, '#a9b6c4', 8), 0, .11 * k, 0)); c.add(at(ramo(tipo, cs), 0, .2 * k, 0)); if (big) c.children[1].scale.setScalar(1.35); return c; };
      // mesón de trabajo atrás, con la florista de mandil
      g.add(at(caja(2.5, .88, .55, BL), 0, .44, -.45), at(caja(2.6, .06, .66, MA), 0, .91, -.45), at(caja(2.52, .12, .57, LIL), 0, .74, -.45));
      const fl = quieto({ ropa: '#ff8fb1', pant: '#3b5b8c', largo: true, piel: '#e3ad80', pelo: '#4a2f1d' }); fl.brazos.forEach((a, i) => { a.rotation.x = -1.1; a.rotation.z = i ? .22 : -.22; });
      fl.add(at(caja(.5, .56, .03, '#3f9e5a'), 0, .92, .215), at(caja(.2, .03, .2, '#3f9e5a'), 0, 1.22, .2)); g.add(at(fl, 0, 0, -1.08));
      // ramos envueltos en papel sobre el mesón (uno en las manos de la florista) y el rollo de papel
      const envuelto = (papel, cs) => { const r = G(at(cil(.13, .02, .38, papel, 7), 0, .19, 0)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; r.add(at(flor(.055, cs[i % cs.length]), Math.cos(a) * .065, .4, Math.sin(a) * .065)); } r.add(at(flor(.06, cs[0]), 0, .44, 0), at(ovalo(.1, .05, .1, VER), 0, .36, 0)); return r; };
      [[-.85, '#e2c7a0', ['#e0314b', '#ff8fb1']], [.05, '#ffc2d6', ['#ffffff', '#ffd23e', '#ff8fb1']], [.8, '#d9c6ff', ['#ffd23e', '#ff9f1c']]].forEach(([x, p, cs], i) => { const r = envuelto(p, cs); r.rotation.set(0, i ? .3 : -.2, PI / 2 + (i ? -.12 : .1)); g.add(at(r, x + .2, 1.07, -.42 + (i === 1 ? -.08 : .05))); });
      { const ro = cil(.06, .06, .62, '#ffc2d6', 10); ro.rotation.z = PI / 2; g.add(at(ro, -.75, 1.0, -.66)); }
      // escalerita de tres gradas al frente, con cinco cubetas por grada
      const GR = [
        [['marg', ['#ffffff']], ['tuli', ['#ef3b4f']], ['rosa', ['#ff8fb1', '#ffb3c8']], ['tuli', ['#ffd23e', '#ffc21a']], ['marg', ['#ffffff']]],
        [['rosa', ['#e0314b', '#c9182f']], ['gira'], ['rosa', ['#fff5f5', '#ffe9ec']], ['gira'], ['tuli', ['#9b5de5', '#b48cf5']]],
        [['gira'], ['rosa', ['#ffd23e', '#ffe066']], ['tuli', ['#ff8fb1', '#ff6b8b']], ['rosa', ['#e0314b', '#ff4d6d']], ['gira']]];
      GR.forEach((fila, k) => { const h = .32 + k * .3, z = 1.12 - k * .3; g.add(at(caja(2.6, h, .3, k % 2 ? MA : mix(MA, '#ffffff', .12)), 0, h / 2, z)); fila.forEach(([tipo, cs], j) => g.add(at(cubeta(tipo, cs || []), -1.04 + j * .52, h, z))); });
      // cubetas grandes a los lados y canastas colgadas del toldo
      g.add(at(cubeta('gira', [], true), -1.72, 0, .55), at(cubeta('rosa', ['#e0314b', '#ff8fb1'], true), 1.72, 0, .55));
      { const c = G(at(cil(.16, .13, .4, '#a9b6c4', 8), 0, .2, 0)); [['#e2c7a0', ['#e0314b']], ['#ffc2d6', ['#ffffff', '#ff8fb1']], ['#d9c6ff', ['#ffd23e']]].forEach(([p, cs], i) => { const r = envuelto(p, cs); r.rotation.set(.25 * (i - 1), 0, .2 * (i - 1)); c.add(at(r, (i - 1) * .07, .25, (i % 2) * .05)); }); g.add(at(c, 1.15, 0, -1.4)); }
      // postes y toldo lila y blanco
      for (const sx of [-1, 1]) g.add(at(cil(.06, .06, 2.45, '#ffffff', 6), sx * 1.45, 1.225, 1.38), at(cil(.06, .06, 2.8, '#ffffff', 6), sx * 1.45, 1.4, -1.05));
      for (let i = 0; i < 6; i++) { const t = caja(.55, .07, 2.62, i % 2 ? BL : LIL); t.rotation.x = .14; g.add(at(t, -1.375 + i * .55, 2.63, .2), at(caja(.55, .26, .04, i % 2 ? LIL : BL), -1.375 + i * .55, 2.33, 1.5)); }
      for (const sx of [-1, 1]) { const c = G(at(cil(.18, .12, .16, '#b5793f', 8), 0, 0, 0), at(ovalo(.2, .1, .2, VER), 0, .08, 0)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.add(at(flor(.06, ['#ff6b8b', '#ffffff', '#b48cf5', '#ffd23e', '#ff9f1c'][(i + (sx > 0 ? 2 : 0)) % 5]), Math.cos(a) * .15, .12, Math.sin(a) * .15)); } c.add(at(cil(.006, .006, .3, '#4a3b32', 4), 0, .23, 0)); g.add(at(c, sx * 1.45, 1.98, 1.5)); }
      // el letrero, encima del toldo y por las dos caras
      g.add(at(caja(2.06, .72, .07, '#2f7d4f'), 0, 2.92, 1.46), at(caja(.06, .5, .06, '#2f7d4f'), -.7, 2.55, 1.46), at(caja(.06, .5, .06, '#2f7d4f'), .7, 2.55, 1.46));
      NQ.push([quadUV(1.9, .612, R.flo), enSitio(S, 0, 2.92, 1.5)], [quadUV(1.9, .612, R.flo), enSitio(S, 0, 2.92, 1.42, PI)]);
      pon(sinSombra(g), FX0, FZ0, 0, { y: FY0, ry: FRY });
      const fr = { x: FX0 + Math.sin(FRY) * .5, z: FZ0 + Math.cos(FRY) * .5 };
      ctx.lugar('floreria', { x: fr.x, z: fr.z, d: 8, az: FRY - .8, el: .3, dy: 1.2, n: 'Florería', zona: 'El Valle' });
    }

    /* ---------- JUEGOS DE MESA: terraza de madera en el parque del oeste, entre el camino y la costanera ---------- */
    {
      const JX = -61.4, JZ = -2.5, JRY = -2.45, JY = techo(JX, JZ, 3.2) + .02, S = mLoc(JX, JY, JZ, JRY), g = new T.Group(), MA = '#d2a06a', MA2 = '#a8703f', OSC = '#6b4a32', D = D0;
      // tarima con bordes, tablas y un escalón
      g.add(at(caja(5.6, .5, 3.8, MA), 0, -.11, 0));
      for (const s of [-1, 1]) g.add(at(caja(5.66, .05, .1, MA2), 0, .165, s * 1.87), at(caja(.1, .05, 3.84, MA2), s * 2.81, .165, 0));
      for (let i = 1; i < 7; i++) g.add(at(caja(.025, .006, 3.7, MA2), -2.8 + i * .8, .142, 0));
      g.add(at(caja(1.2, .08, .32, MA2), 0, .04, 2.06));
      // estante con cajas de juegos apiladas (bajo: no pasa de 2 de alto)
      {
        const e = new T.Group(), CJ = ['#e8333a', '#2f6fd6', '#ffd23e', '#2fbf6b', '#ff8a3c', '#b06be0', '#19b8a6', '#ff8fb1', '#27323f', '#fffaf0', '#c2255c', '#3dc1c9'];
        e.add(at(caja(2.2, 1.72, .04, OSC), 0, .86, -.2), at(caja(.06, 1.72, .44, OSC), -1.08, .86, 0), at(caja(.06, 1.72, .44, OSC), 1.08, .86, 0));
        for (let k = 0; k < 4; k++) e.add(at(caja(2.14, .05, .42, MA2), 0, .2 + k * .5, 0));
        const pilas = [[3, 2, 1, 4], [2, 4, 3, 1], [4, 1, 2, 3], [2, 3, 0, 0]], XS = [-.76, -.3, .16, .6], WS = [.42, .36, .4, .34]; let ci = 0;
        pilas.forEach((pl, k) => pl.forEach((n, s) => { for (let j = 0; j < n; j++) { const w = WS[s] - (j % 2) * .04, h = .075 + ((ci * 5) % 3) * .012, y0 = .225 + k * .5 + j * .088, c = CJ[ci % CJ.length]; e.add(at(caja(w, h, .3, c), XS[s] + (j % 2 ? .015 : -.01), y0 + h / 2, .02), at(caja(w * .72, h * .38, .006, c === '#fffaf0' ? '#e8333a' : '#fffaf0'), XS[s] + (j % 2 ? .015 : -.01), y0 + h / 2, .173)); ci++; } }));
        e.add(at(cil(.11, .08, .16, '#e8a27c', 8), .52, 1.805, 0), at(ovalo(.16, .14, .16, VERDE[0]), .52, 1.95, 0));
        g.add(at(e, -1.55, D, -1.62));
      }
      // barra del café con su cafetera, tazas y la barista
      {
        const b = G(at(caja(1.9, .92, .55, MA2), 0, .46, 0), at(caja(2.0, .06, .66, '#f3e3c3'), 0, .95, 0), at(caja(1.8, .26, .02, '#2f7d6a'), 0, .62, .285));
        b.add(at(caja(.36, .38, .3, '#cfd4dc'), .58, 1.17, -.1), at(caja(.3, .08, .26, '#27323f'), .58, 1.4, -.1), at(caja(.08, .1, .08, '#27323f'), .58, 1.06, .07));
        for (let i = 0; i < 3; i++) b.add(at(cil(.045, .035, .08, '#fffaf0', 8), -.35 + i * .16, 1.02, .14));
        b.add(at(cil(.08, .08, .18, '#cfe8f5', 8), -.75, 1.07, -.05), at(cil(.085, .085, .03, '#e8333a', 8), -.75, 1.175, -.05), at(ovalo(.06, .03, .06, '#c98d62'), -.75, 1.05, -.05));
        g.add(at(b, 1.45, D, -1.3));
        const ba = quieto({ ropa: '#27323f', pant: '#6b4a32', largo: false, piel: '#c98d62', pelo: '#15151a' }); ba.add(at(caja(.5, .5, .03, '#fffaf0'), 0, .9, .215)); ba.brazos[0].rotation.x = -.5; g.add(at(ba, 1.45, D, -1.76));
      }
      // mesas: ajedrez, parchís (con sus dados), cartas y la torre de bloques
      const mesa = (x, z) => g.add(at(G(at(cil(.46, .46, .05, '#f4e9d4', 14), 0, .75, 0), at(cil(.05, .07, .7, OSC, 6), 0, .38, 0), at(cil(.24, .28, .04, OSC, 10), 0, .02, 0)), x, D, z));
      const silla = (x, z, ry) => { const s = G(at(caja(.44, .05, .42, '#3d7f5a'), 0, .46, 0), at(caja(.44, .48, .05, '#3d7f5a'), 0, .73, -.2)); for (const a of [-1, 1]) for (const b of [-1, 1]) s.add(at(caja(.04, .44, .04, '#2f5f45'), a * .18, .22, b * .17)); s.rotation.y = ry; g.add(at(s, x, D, z)); };
      const par = (x, z, o1, o2, extra) => { mesa(x, z); [[x - .74, PI / 2, o1], [x + .74, -PI / 2, o2]].forEach(([px, ry, o], i) => { silla(px, z, ry); const p = sentado(o); if (extra) extra(p, i); p.rotation.y = ry; g.add(at(p, px, D - .12, z)); }); };
      const T1 = [-1.45, -.15], T2 = [1.2, -.15], T3 = [-1.45, 1.2], T4 = [1.2, 1.2], YM = D + .779;
      // ajedrez
      par(T1[0], T1[1], { ropa: '#3b9cf2', pant: '#27323f', largo: false, piel: '#f2c9a0', pelo: '#2b2118' }, { ropa: '#ffd23e', pant: '#3b5b8c', largo: true, piel: '#9a6544', pelo: '#15151a' }, (p, i) => { if (!i) { p.brazos[0].rotation.x = -1.35; p.brazos[0].rotation.z = -.3; } });
      NQ.push([quadUV(.48, .48, R.aje), enSitio(S, T1[0], YM, T1[1], 0, -PI / 2)]);
      { const pz = new T.Group(); [[-3, -3, 1], [-1, -3, 0], [1, -2, 0], [2, -3, 1], [-2, 2, 0], [0, 3, 1], [1, 2, 0], [3, 3, 0], [-3, 2, 0], [2, 1, 1]].forEach(([a, b, rey], i) => { const c = b < 0 ? '#fffaf0' : '#2a2228', h = rey ? .1 : .06; pz.add(at(cil(.022, .03, h, c, 6), b * .06 + .03, h / 2, a * .06 + .03), at(rey ? caja(.018, .045, .018, c) : bolita(.024, c, { noShadow: 1 }), b * .06 + .03, h + (rey ? .02 : .012), a * .06 + .03)); }); g.add(at(pz, T1[0], YM, T1[1])); }
      // parchís: tablero, fichas y dos dados que se tiran por turnos
      par(T2[0], T2[1], { ropa: '#ff8fb1', pant: '#27323f', largo: true, piel: '#e3ad80', pelo: '#7a4a22' }, { ropa: '#39b97a', pant: '#6b4a32', largo: false, piel: '#f7d9bc', pelo: '#d9b25f' });
      NQ.push([quadUV(.5, .5, R.par), enSitio(S, T2[0], YM, T2[1], 0, -PI / 2)]);
      { const pz = new T.Group(); [['#ffd23e', -.17, -.17], ['#ffd23e', -.05, -.2], ['#2f6fd6', .17, -.17], ['#2f6fd6', .03, .1], ['#e8333a', .17, .17], ['#e8333a', -.12, .04], ['#2fbf6b', -.17, .17], ['#2fbf6b', .2, -.02]].forEach(([c, a, b]) => pz.add(at(cil(.012, .03, .07, c, 6), a, .035, b), at(bolita(.022, c, { noShadow: 1 }), a, .08, b))); g.add(at(pz, T2[0], YM, T2[1])); }
      // cartas (cada uno con su abanico) y dados
      par(T3[0], T3[1], { ropa: '#b06be0', pant: '#27323f', largo: true, piel: '#c98d62', pelo: '#2b2118' }, { ropa: '#ff8a3c', pant: '#3b5b8c', largo: false, piel: '#f2c9a0', pelo: '#4a2f1d' }, p => { const ab = new T.Group(); for (let k = 0; k < 4; k++) { const c = caja(.075, .105, .004, '#fffaf0'); c.rotation.z = (k - 1.5) * .3; ab.add(at(c, (k - 1.5) * .025, .03, k * .002)); } ab.rotation.x = -.5; p.add(at(ab, 0, 1.0, .4)); });
      { const pz = G(at(caja(.07, .03, .1, '#e8333a'), 0, .015, 0)); [[.12, .04, .3], [-.1, .1, -.4], [.02, -.13, .9]].forEach(([a, b, r]) => { const c = caja(.07, .004, .1, '#fffaf0'); c.rotation.y = r; pz.add(at(c, a, .003, b)); }); g.add(at(pz, T3[0], YM, T3[1])); }
      // torre de bloques de madera (con huecos y un bloque a medio sacar)
      par(T4[0], T4[1], { ropa: '#e8554e', pant: '#555e6b', largo: false, piel: '#9a6544', pelo: '#15151a' }, { ropa: '#3dc1c9', pant: '#27323f', largo: true, piel: '#f2c9a0', pelo: '#d9b25f' }, (p, i) => { if (i) { p.brazos[1].rotation.x = -1.4; p.brazos[1].rotation.z = .05; } });
      { const tw = new T.Group(), falta = { '3,1': 1, '5,0': 1, '7,1': 1, '9,2': 1 }; for (let j = 0; j < 12; j++) for (let k = 0; k < 3; k++) { if (falta[j + ',' + k]) continue; const sale = j === 6 && k === 1 ? .1 : 0, b = caja(.075, .045, .225, (j + k) % 2 ? '#e8c48f' : '#dcb57c'), o = (k - 1) * .076; if (j % 2) { b.rotation.y = PI / 2; tw.add(at(b, sale, .0225 + j * .045, o)); } else tw.add(at(b, o, .0225 + j * .045, sale)); } for (let k = 0; k < 2; k++) tw.add(at(caja(.075, .045, .225, '#e8c48f'), (k - .5) * .1, .0225 + 12 * .045, 0)); tw.rotation.y = .5; tw.userData.sombra = 1; g.add(at(tw, T4[0], YM, T4[1])); }
      // luces de fiesta por los costados y el fondo (el frente queda abierto, así no tapan a nadie) y macetas
      {
        const l = new T.Group(), Y0 = 2.3, ESQ = [[-2.72, 1.8], [-2.72, -1.86], [2.72, -1.86], [2.72, 1.8]];
        for (const [a, b] of ESQ) l.add(at(cil(.045, .055, Y0 + .02, '#4a3b32', 6), a, (Y0 + .02) / 2, b), at(bolita(.06, '#4a3b32', { noShadow: 1 }), a, Y0 + .04, b));
        for (let s = 0; s < 3; s++) {
          const [ax, az] = ESQ[s], [bx, bz] = ESQ[s + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(6, Math.round(L / .55)), cae = .1 + L * .022;
          let prev = [ax, Y0, az]; for (let k = 1; k <= 8; k++) { const u = k / 8, p = [ax + (bx - ax) * u, Y0 - Math.sin(u * PI) * cae, az + (bz - az) * u]; l.add(P.barra(prev, p, .012, '#2a2a30')); prev = p; }
          for (let k = 1; k < n; k++) { const u = k / n, bb = M(ICO0, '#fff3b0', { glow: 1.6 }); bb.castShadow = false; bb.scale.setScalar(.06); l.add(at(bb, ax + (bx - ax) * u, Y0 - .075 - Math.sin(u * PI) * cae, az + (bz - az) * u)); }
        }
        g.add(at(l, 0, D, 0));
        for (const sx of [-1, 1]) { const m = G(at(cil(.3, .22, .42, '#e8a27c', 8), 0, .21, 0), at(ovalo(.32, .24, .32, '#4fae5c'), 0, .5, 0)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + sx; m.add(at(flor(.1, ['#ff6b8b', '#ffd23e', '#ffffff', '#b48cf5'][i]), Math.cos(a) * .17, .7, Math.sin(a) * .17)); } g.add(at(m, sx * 2.35, D, 1.45)); }
      }
      pon(sinSombra(g), JX, JZ, 0, { y: JY, ry: JRY });
      for (const lx of [-1.9, 0, 1.9]) { const q = { x: JX + Math.cos(JRY) * lx, z: JZ - Math.sin(JRY) * lx }; ocupa(q.x, q.z, 2.0); piso(q.x, q.z, 2.15); }
      // el letrero, mirando al camino (a las casillas 53 y 54), por las dos caras
      {
        const sx = JX + Math.cos(JRY) * 3.3 + Math.sin(JRY) * .3, sz = JZ - Math.sin(JRY) * 3.3 + Math.cos(JRY) * .3, sry = JRY + PI / 2, sy = alto(sx, sz), Ss = mLoc(sx, sy, sz, sry);
        const t = G(at(cil(.06, .07, 1.95, '#6b4226', 6), -1.2, .975, 0), at(cil(.06, .07, 1.95, '#6b4226', 6), 1.2, .975, 0), at(K.box(2.46, .86, .1, '#6b4226', { r: .2 }), 0, 1.38, 0), at(caja(2.62, .07, .3, '#8a5530'), 0, 1.86, 0));
        pon(t, sx, sz, .5, { y: sy, ry: sry });
        NQ.push([quadUV(2.3, .74, R.jue), enSitio(Ss, 0, 1.38, .056)], [quadUV(2.3, .74, R.jue), enSitio(Ss, 0, 1.38, -.056, PI)]);
      }
      // los dados del parchís: se tiran por turnos, ruedan y quedan quietos
      {
        const pip = new T.Group(), dg = K.box(.085, .085, .085, '#fffaf0', { r: .22 }); pip.add(dg); const d = .019, PAT = { 1: [[0, 0]], 2: [[-d, -d], [d, d]], 3: [[-d, -d], [0, 0], [d, d]], 4: [[-d, -d], [-d, d], [d, -d], [d, d]], 5: [[-d, -d], [-d, d], [d, -d], [d, d], [0, 0]], 6: [[-d, -d], [-d, 0], [-d, d], [d, -d], [d, 0], [d, d]] };
        [[1, 'y', 1], [6, 'y', -1], [2, 'x', 1], [5, 'x', -1], [3, 'z', 1], [4, 'z', -1]].forEach(([n, ax, s]) => PAT[n].forEach(([a, b]) => { const p = caja(.015, .015, .015, '#15151a'), o = s * .039; if (ax === 'y') p.position.set(a, o, b); else if (ax === 'x') p.position.set(o, a, b); else p.position.set(a, b, o); pip.add(p); }));
        const gd = molde(pip).geometry, mv = movil([[gd, null], [gd, null]], false); mv.position.set(JX, JY, JZ); mv.rotation.y = JRY; vivo.add(mv);
        let sd = 4242 + 17; const az2 = () => (sd = sd * 16807 % 2147483647) / 2147483647;
        const m4 = new T.Matrix4(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), qa = new T.Quaternion(), eu = new T.Euler(), v = new T.Vector3(), uno = new T.Vector3(1, 1, 1);
        const est = [0, 1].map(i => ({ fin: new T.Quaternion(), ini: new T.Quaternion(), de: new T.Vector3(), a: new T.Vector3(), giro: new T.Vector3() }));
        let turno = -1, t0 = -99;
        const tira = t => { turno = (turno + 1) % 2; t0 = t; const s = turno ? 1 : -1; est.forEach((e, i) => { e.de.set(T2[0] + s * .42, D + .95, T2[1] + (i - .5) * .08); e.a.set(T2[0] + s * (.02 + i * .09) + (az2() - .5) * .06, YM + .0425, T2[1] + .31 + (az2() - .5) * .06); e.ini.copy(e.fin); e.fin.setFromEuler(eu.set(Math.floor(az2() * 4) * PI / 2, Math.floor(az2() * 4) * PI / 2, Math.floor(az2() * 4) * PI / 2)); e.giro.set(5 + az2() * 4, 4 + az2() * 4, 3 + az2() * 4); }); };
        const pinta = t => {
          const u = t - t0;
          est.forEach((e, i) => {
            if (u < .7) { const s = u / .7; v.lerpVectors(e.de, e.a, s); v.y += Math.sin(s * PI) * .28; qa.setFromEuler(eu.set(e.giro.x * s, e.giro.y * s, e.giro.z * s)); q0.copy(e.ini).multiply(qa); q1.copy(q0).slerp(e.fin, Math.max(0, (s - .6) / .4)); }
            else { const s = Math.min(1, (u - .7) / .25); v.copy(e.a); v.y += Math.abs(Math.sin(s * PI)) * .03 * (1 - s); q1.copy(e.fin); }
            mv.mueve(i, m4.compose(v, q1, uno));
          });
          mv.listo();
        };
        est.forEach((e, i) => { e.a.set(T2[0] + (i - .5) * .1, YM + .0425, T2[1] + .31); e.fin.setFromEuler(eu.set(0, i * .7, 0)); e.ini.copy(e.fin); }); t0 = -9; pinta(0);
        anim(t => { if (!mv.parent || !mv.parent.visible) return; if (t - t0 > 4.6) tira(t); if (t - t0 < 1.1) pinta(t); });
        // y dos dados quietos en la mesa de las cartas
        [[.2, .08, .4], [.28, -.02, 1.1]].forEach(([a, b, r]) => { const dq = new T.Mesh(gd, mVC); dq.rotation.y = r; g.add(at(dq, T3[0] + a, YM + .0425, T3[1] + b)); });
      }
      ctx.lugar('juegosMesa', { x: JX - .3, z: JZ - .3, d: 11, az: -2.05, el: .7, dy: .6, n: 'Juegos de Mesa', zona: 'El Valle' });
    }

    /* ---------- FUTBOLÍN: siempre al lado de la plaza (donde se arma la feria), con dos jugando ---------- */
    {
      const FX = -31.0, FZ = 10.4, FRY = -.22, FY = techo(FX, FZ, 1.7) + .02, S = mLoc(FX, FY, FZ, FRY), g = new T.Group(), MA = '#b5773f', MA2 = '#8a5530';
      g.add(at(cil(1.8, 1.9, .3, '#e3cfa6', 16), 0, -.13, 0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(caja(.09, .64, .09, '#4a3324'), sx * .64, .32, sz * .33));
      g.add(at(caja(1.5, .12, .86, MA), 0, .64, 0));
      for (const s of [-1, 1]) g.add(at(caja(1.5, .26, .05, MA), 0, .81, s * .43), at(caja(.05, .26, .86, MA), s * .735, .81, 0), at(caja(1.58, .045, .11, MA2), 0, .955, s * .43), at(caja(.11, .045, .96, MA2), s * .735, .955, 0), at(caja(.02, .09, .27, '#15151a'), s * .708, .75, 0));
      for (const s of [-1, 1]) { g.add(at(caja(.012, .012, .36, '#cfd4dc'), s * .735, 1.0, 0)); for (let i = 0; i < 5; i++) g.add(at(bolita(.024, s < 0 ? '#e8333a' : '#2f6fd6', { noShadow: 1 }), s * .735, 1.0, -.15 + i * .045 + (i > 2 ? .09 : 0))); }
      NQ.push([quadUV(1.42, .81, R.fut), enSitio(S, 0, .704, 0, 0, -PI / 2)]);
      const jug = [quieto({ ropa: '#e8333a', pant: '#27323f', largo: false, piel: '#e3ad80', pelo: '#2b2118' }), quieto({ ropa: '#2f6fd6', pant: '#e9dcc0', largo: true, piel: '#f2c9a0', pelo: '#7a4a22' })];
      jug.forEach((p, i) => { p.brazos.forEach(a => { a.visible = false; }); p.rotation.y = i ? 0 : PI; g.add(at(p, i ? .3 : -.3, 0, i ? -1.15 : 1.15)); });
      pon(sinSombra(g), FX, FZ, 1.9, { y: FY, ry: FRY }); piso(FX, FZ, 2.0);
      // lo que se mueve (barras, jugadorcitos, pelotita y los brazos de los dos) en una sola malla
      const RXs = [-.7, -.5, -.3, -.1, .1, .3, .5, .7], EQ = [0, 0, 1, 0, 1, 0, 1, 1], OFS = [[0], [-.2, .2], [-.24, 0, .24], [-.3, -.15, 0, .15, .3], [-.3, -.15, 0, .15, .3], [-.24, 0, .24], [-.2, .2], [0]], LIM = [.12, .14, .12, .07, .07, .12, .14, .12], DIR = EQ.map(e => e ? -1 : 1);
      const barra = s => { const b = cil(.011, .011, 1.36, '#d5dae2', 6), h = cil(.032, .032, .13, '#202024', 8); b.rotation.x = h.rotation.x = PI / 2; return molde(G(b, at(h, 0, 0, s * .745), at(bolita(.036, '#202024'), 0, 0, s * .815))).geometry; };
      const mono = c => molde(G(at(bolita(.034, '#f2c9a0'), 0, .058, 0), at(caja(.052, .12, .078, c), 0, -.03, 0), at(caja(.044, .052, .058, '#15151a'), 0, -.118, 0))).geometry;
      const gB = [barra(1), barra(-1)], gM = [mono('#e8333a'), mono('#2f6fd6')], manga = new T.CylinderGeometry(.085, .075, 1, 6).translate(0, -.5, 0), mano = new T.IcosahedronGeometry(.1, 0), partes = [];
      RXs.forEach((x, i) => partes.push([gB[EQ[i]], null])); RXs.forEach((x, i) => OFS[i].forEach(() => partes.push([gM[EQ[i]], null]))); partes.push([new T.IcosahedronGeometry(.028, 1), '#fffaf0']);
      for (let k = 0; k < 4; k++) partes.push([manga, k < 2 ? '#e8333a' : '#2f6fd6']); for (let k = 0; k < 4; k++) partes.push([mano, k < 2 ? '#e3ad80' : '#f2c9a0']);
      const mv = movil(partes, true); mv.position.set(FX, FY, FZ); mv.rotation.y = FRY; vivo.add(mv);
      const HOM = [[-.69, 1.26, 1.15], [.09, 1.26, 1.15], [.69, 1.26, -1.15], [-.09, 1.26, -1.15]].map(a => new T.Vector3(...a)), MAN = HOM.map(h => h.clone().add(new T.Vector3(0, -.4, h.z > 0 ? -.38 : .38)));
      const MANOS = [[0, 1, -.45, 1], [3, 5, .15, 1], [7, 6, .45, -1], [4, 2, -.15, -1]];        // [barra si la pelota pasó el umbral, barra si no, umbral, sentido]
      const sl = new Float32Array(8), th = new Float32Array(8), kt = new Float32Array(8).fill(9), cd = new Float32Array(8);
      let bx = 0, bz = 0, vx = .7, vz = .25, gol = 0, golT = 0, lento = 0, rx = 0, rz = 0, sf = 9137;
      const azar = () => (sf = sf * 16807 % 2147483647) / 2147483647;
      const m4 = new T.Matrix4(), q4 = new T.Quaternion(), v3 = new T.Vector3(), esc = new T.Vector3(), ABAJO = new T.Vector3(0, -1, 0), eu = new T.Euler(), obj = new T.Vector3();
      const pinta = () => {
        let k = 0;
        for (let i = 0; i < 8; i++) mv.mueve(k++, m4.makeRotationZ(th[i]).setPosition(RXs[i], .86, sl[i]));
        for (let i = 0; i < 8; i++) for (const o of OFS[i]) mv.mueve(k++, m4.makeRotationZ(th[i]).setPosition(RXs[i], .86, sl[i] + o));
        if (gol) mv.mueve(k++, m4.makeTranslation(gol * .68, .62, bz)); else mv.mueve(k++, m4.makeRotationFromEuler(eu.set(rx, 0, rz)).setPosition(bx, .728, bz));
        for (let h = 0; h < 4; h++) { v3.subVectors(MAN[h], HOM[h]); const L2 = v3.length(); q4.setFromUnitVectors(ABAJO, v3.multiplyScalar(1 / L2)); mv.mueve(k++, m4.compose(HOM[h], q4, esc.set(1, Math.max(.1, L2 - .06), 1))); }
        for (let h = 0; h < 4; h++) mv.mueve(k++, m4.makeTranslation(MAN[h].x, MAN[h].y, MAN[h].z));
        mv.listo();
      };
      anim((t, dt) => {
        if (!mv.parent || !mv.parent.visible) return; dt = Math.min(.05, dt || .016);
        if (gol) { golT += dt; if (golT > 1.3) { gol = 0; bx = 0; bz = (azar() - .5) * .2; vx = (azar() < .5 ? 1 : -1) * (.45 + azar() * .3); vz = (azar() - .5) * .9; } }
        else {
          bx += vx * dt; bz += vz * dt; const fr = Math.exp(-.3 * dt); vx *= fr; vz *= fr; rz -= vx * dt / .028; rx += vz * dt / .028;
          if (bz > .375) { bz = .375; vz = -Math.abs(vz) * .85; } else if (bz < -.375) { bz = -.375; vz = Math.abs(vz) * .85; }
          if (Math.abs(bx) > .68) { if (Math.abs(bz) < .12) { gol = Math.sign(bx); golT = 0; } else { bx = Math.sign(bx) * .68; vx = -vx * .8; } }
          for (let i = 0; i < 8 && !gol; i++) {
            cd[i] -= dt; if (cd[i] > 0 || Math.abs(bx - RXs[i]) > .04 || vx * DIR[i] > .2) continue;
            if (!OFS[i].some(o => Math.abs(bz - sl[i] - o) < .05)) continue;
            cd[i] = .4; if (azar() < .1) continue;                                   // a veces se le escapa
            vx = DIR[i] * (.7 + azar() * .75); vz = (azar() - .5) * 1.2; bx = RXs[i] + DIR[i] * .042; kt[i] = 0;
          }
          if (Math.abs(vx) + Math.abs(vz) < .15) { lento += dt; if (lento > .7) { lento = 0; vx = (azar() - .5) * 1.4; vz = (azar() - .5) * .8; } } else lento = 0;
        }
        for (let i = 0; i < 8; i++) {
          let mejor = 0, md = 9; for (const o of OFS[i]) { const dd = Math.abs(bz - o - sl[i]); if (dd < md) { md = dd; mejor = o; } }
          const meta = Math.max(-LIM[i], Math.min(LIM[i], (gol ? 0 : bz) - mejor)), sp = (.7 + (i % 3) * .12) * dt; sl[i] += Math.max(-sp, Math.min(sp, meta - sl[i]));
          kt[i] += dt; const k = kt[i];
          th[i] = DIR[i] * (k < .09 ? 1.25 * k / .09 : k < .45 ? 1.25 * (1 - (k - .09) / .36) : 0) + Math.sin(t * 1.9 + i * 1.3) * .05;
        }
        const anota = gol && golT < 1.1 ? (gol > 0 ? 0 : 1) : -1;                        // el que metió el gol levanta los brazos
        for (let h = 0; h < 4; h++) {
          const eq = h >> 1, [a, b, u, s] = MANOS[h], r = s * (bx - u) < 0 ? a : b;
          if (anota === eq) obj.set(HOM[h].x + ((h % 2) ? .12 : -.12) * (eq ? -1 : 1), 1.82 + Math.sin(t * 14 + h) * .05, HOM[h].z * .96);
          else obj.set(RXs[r], .86, sl[r] + (EQ[r] ? -.745 : .745));
          MAN[h].lerp(obj, Math.min(1, dt * 12));
        }
        pinta();
      });
      pinta();
      ctx.lugar('futbolin', { x: FX, z: FZ, d: 6.5, az: PI + .12, el: .62, dy: .7, n: 'Futbolín', zona: 'El Valle' });
    }

    /* ---------- MUNDIAL 2026: hinchas junto a la canchita, la manta en la gradería y uno dando toques con una pelota de México ---------- */
    {
      const CCX = -19.3, CCZ = 21.0, CRY = .06, cC = Math.cos(CRY), sC = Math.sin(CRY), yCan = techo(CCX, CCZ, 3.5) + .04, S = mLoc(CCX, yCan, CCZ, CRY);
      const enC = (lx, lz) => ({ x: CCX + lx * cC + lz * sC, z: CCZ - lx * sC + lz * cC });
      // números de camiseta hechos con barritas (como un marcador)
      const numero = (txt, c) => { const g = new T.Group(), w = .15, h = .26, t = .042, SG = { a: [0, h / 2, w, t], b: [w / 2, h / 4, t, h / 2], c: [w / 2, -h / 4, t, h / 2], d: [0, -h / 2, w, t], e: [-w / 2, -h / 4, t, h / 2], f: [-w / 2, h / 4, t, h / 2] }, DG = { 0: 'abcdef', 1: 'bc', 7: 'abc' }, n = txt.length, tot = n * w + (n - 1) * .05;
        [...txt].forEach((ch, i) => { const cx = -tot / 2 + w / 2 + i * (w + .05) - (ch === '1' ? w / 2 : 0); for (const s of DG[ch]) { const [x, y, ww, hh] = SG[s]; g.add(at(caja(ww + (ww > t ? t : 0), hh + (hh > t ? t : 0), .012, c), cx + x, y, 0)); } }); return g; };
      const hincha = (o, arg, num, nc) => { const p = quieto(o); if (arg) for (const x of [-.19, 0, .19]) p.add(at(caja(.08, .52, .412, '#75aadb'), x, 1.02, 0)); if (num) { const n = numero(num, nc); n.rotation.y = PI; p.add(at(n, 0, 1.05, -.207)); } return p; };
      const ar = hincha({ ropa: '#ffffff', pant: '#1d2430', largo: false, piel: '#e3ad80', pelo: '#4a2f1d' }, true, '10', '#15151a'); ar.brazos[0].rotation.z = 2.75; ar.brazos[1].rotation.z = -2.75;
      const po = hincha({ ropa: '#c8102e', pant: '#1f6b3a', largo: false, piel: '#f2c9a0', pelo: '#2b2118' }, false, '7', '#ffd23e'); po.brazos[0].rotation.z = 2.9; po.brazos[1].rotation.z = -.35;
      [[ar, -1.0, -2.95], [po, -.2, -3.0]].forEach(([p, lx, lz]) => { const q = enC(lx, lz); pon(p, q.x, q.z, .4, { ry: CRY }); });
      // el de México da toques: su pierna derecha y la pelota se mueven
      const mx = quieto({ ropa: '#127a42', pant: '#fffaf0', largo: false, piel: '#c98d62', pelo: '#15151a' }); mx.piernas[0].visible = false; mx.piernas[1].add(at(cil(.122, .114, .26, '#e8333a', 8), 0, -.42, 0)); mx.brazos[0].rotation.z = .55; mx.brazos[1].rotation.z = -.55;
      mx.add(at(caja(.3, .05, .05, '#fffaf0'), 0, 1.33, .19));
      const qm = enC(2.4, -3.1), ym = alto(qm.x, qm.z), rym = CRY + PI / 2; pon(mx, qm.x, qm.z, .5, { ry: rym, y: ym });
      const pelotaMx = r => {
        const g = new T.IcosahedronGeometry(r, 1), p = g.attributes.position, col = new Float32Array(p.count * 3), c0 = new T.IcosahedronGeometry(1, 0).attributes.position, V = [];
        for (let i = 0; i < c0.count; i++) { const v = new T.Vector3().fromBufferAttribute(c0, i).normalize(); if (!V.some(w => w.distanceTo(v) < 1e-3)) V.push(v); }
        const CL = [new T.Color('#fffaf0'), new T.Color('#1f9a4f'), new T.Color('#e8333a')], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
        for (let f = 0; f < p.count; f += 3) { a.fromBufferAttribute(p, f); b.fromBufferAttribute(p, f + 1); c.fromBufferAttribute(p, f + 2); a.add(b).add(c).normalize(); let k = 0, kd = -2; V.forEach((v, i) => { const d = v.dot(a); if (d > kd) { kd = d; k = i; } }); const cc = kd > .87 ? CL[1 + (k % 2)] : CL[0]; for (let j = 0; j < 3; j++) { col[(f + j) * 3] = cc.r; col[(f + j) * 3 + 1] = cc.g; col[(f + j) * 3 + 2] = cc.b; } }
        g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
      };
      const pierna = molde(G(at(cil(.115, .106, .56, '#fffaf0', 8), 0, -.28, 0), at(cil(.122, .114, .26, '#e8333a', 8), 0, -.42, 0), at(caja(.25, .12, .36, '#2b2b30'), 0, -.58, .06))).geometry;
      const mv = movil([[pierna, null], [pelotaMx(.16), null]], true); mv.position.set(qm.x, ym, qm.z); mv.rotation.y = rym; vivo.add(mv);
      const m4 = new T.Matrix4(), PER = .95;
      const toque = t => { const u = (t % PER) / PER, w = u < .5 ? u : u - 1, fi = -1.0 * Math.exp(-(w / .085) * (w / .085)); mv.mueve(0, m4.makeRotationX(fi).setPosition(.15, .66, 0)); mv.mueve(1, m4.makeRotationX(t * 7).setPosition(.15, .63 + 1.15 * 4 * u * (1 - u), .52)); mv.listo(); };
      toque(0); anim(t => { if (!mv.parent || !mv.parent.visible) return; toque(t); });
      // la manta "Mundial 2026" en dos palos sobre la gradería de atrás
      const gM = new T.Group();
      for (const s of [-1, 1]) gM.add(at(cil(.04, .05, 2.0, '#fffaf0', 6), s * 1.5, 1.65, 3.62), at(bolita(.06, '#ffd23e'), s * 1.5, 2.68, 3.62));
      gM.add(at(caja(2.86, .8, .025, '#fffaf0'), 0, 2.15, 3.62));
      pon(gM, CCX, CCZ, 0, { y: yCan, ry: CRY });
      NQ.push([quadUV(2.8, .745, R.mun), enSitio(S, 0, 2.15, 3.6015, PI)], [quadUV(2.8, .745, R.mun), enSitio(S, 0, 2.15, 3.6385)]);
      const qv = enC(.6, -1.6);
      ctx.lugar('mundial', { x: qv.x, z: qv.z, d: 11, az: PI + .35, el: .36, dy: .9, n: 'Mundial 2026', zona: 'El Valle' });
    }

    /* ---------- (secreto, no va en Explorar) un molle grande en la orilla sur de la laguna (entre la calle de los trufis y el agua) con un corazón tallado: "L ♥ Y" y "23·05·2026" ---------- */
    {
      const TX = -44.06, TZ = 10.76, ty = alto(TX, TZ), PSI = -.35, SEG = 14, del = PSI - 1.5 * TAU / SEG, TR = '#8a5a3c', g = new T.Group();
      const tronco = cil(.4, .56, 3.1, TR, SEG); tronco.rotation.y = del; g.add(at(tronco, 0, 1.25, 0));
      for (const a of [PSI + PI - .9, PSI + PI, PSI + PI + .9, PSI + 1.7, PSI - 1.7]) { const r = blob(.24, .16, .55, TR); r.rotation.y = a; g.add(at(r, Math.sin(a) * .5, .06, Math.cos(a) * .5)); }
      for (const [a, inc, l] of [[.6, .72, 1.7], [2.7, .66, 1.6], [4.6, .78, 1.5]]) { const b = cil(.13, .21, l, TR, 7); b.rotation.set(inc, a, 0, 'YXZ'); g.add(at(b, Math.sin(a) * Math.sin(inc) * l / 2, 2.45 + Math.cos(inc) * l / 2, Math.cos(a) * Math.sin(inc) * l / 2)); }
      g.add(at(blob(2.25, 1.2, 2.05, '#5fb56a'), 0, 4.3, 0), at(blob(1.45, .95, 1.35, '#6cc070'), -1.35, 3.85, .45), at(blob(1.4, .9, 1.3, '#5fb56a'), 1.3, 3.8, -.4), at(blob(1.15, .8, 1.1, '#8fcf7e'), .25, 5.05, .2));
      // los racimos que caen sobre la calle van más arriba: así los trufis pasan por debajo sin rozarlos
      const dRuta = (x, z) => Math.min(...ruta.map(p => Math.hypot(p[0] - x, p[2] - z)));
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .4, bx = Math.cos(a) * 1.85, bz = Math.sin(a) * 1.75; g.add(at(blob(.42, .72, .42, i % 2 ? '#6cc070' : '#58ad64'), bx, dRuta(TX + bx, TZ + bz) < 1.5 ? 3.62 : 3.2, bz)); }
      pon(g, TX, TZ, .9, { y: ty });
      // el tallado: un trozo de cilindro pegado a tres caras del tronco (mismo cono, apenas más grande)
      const rr0 = y => (.56 - .16 * (y + .3) / 3.1) * 1.026, tg = new T.CylinderGeometry(rr0(1.85), rr0(1.0), .85, 3, 1, true, 0, 3 * TAU / SEG), uv = tg.attributes.uv, fe = R.fec;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, fe[0] + uv.getX(i) * (fe[2] - fe[0]), fe[1] + uv.getY(i) * (fe[3] - fe[1]));
      NQ.push([tg, mLoc(TX, ty + 1.425, TZ, del)]);
    }

    // todo lo pintado de esta ronda en una sola malla
    const mallaN = new T.Mesh(junta(NQ), mN); mallaN.receiveShadow = true; mallaN.castShadow = false; ctx.est.add(mallaN);
  }

  [[-34.8, -5.1, 2.5], [-38.0, -5.1, 1.9], [-31.0, -5.0, 1.0], [-29.8, -15.7, 1.3], [CX - 1.5, CZ + 2.8, 1.9], [CX + 1.6, CZ + 2.8, 1.7], [CX + 3.5, CZ + 2.5, .8], [-37.7, 22.5, 1.0], [-47.45, 25.4, .8]].forEach(([x, z, r]) => piso(x, z, r));
  limpiaPasto(enCalle);
  ctx.lugar('valle',{ x: -47, z: 3, d: 82, az: .22, el: .6 });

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
