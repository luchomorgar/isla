'use strict';
/* La isla completa: junta el terreno, el tablero (caminos, casillas, puentes, puertas) y la decoración de cada zona.
   MUNDO.build(K, { solo }) devuelve { g, nodos, E, tab, ter, anim, alto, inicio, cima, entradaVolcan, puertas, viajera }.
   viajera: las tres estrellas viajeras (Playa, Valle, Altura): viajera.pon(z, id), viajera.vuela(z, id) → segundos, viajera.ver(z, v).
   Cada zona se decora en su propio archivo con MUNDO.zona('nombre', ctx => { ... }); abajo está lo que trae ctx. */
const MUNDO = (() => {
  const T = THREE, PI = Math.PI, { mix } = KIT, { TIPOS, ZONAS, SUBS, icono } = TABLERO;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd(), pick = a => a[Math.floor(rnd() * a.length)];
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, gy = (o, a) => { o.rotation.y = a; return o; };
  const C = {
    sand: '#f7d990', grass: '#84d95f', grass2: '#5fc65a', leaf: '#4fb56c', leaf2: '#7fd08a', trunk: '#a0694a', trunk2: '#b57a55', nut: '#7a4f2e', rock: '#c2b9b2', rockPlaya: '#e6c59a',
    pad: '#fffaf0', madera: '#dba96c', madera2: '#b97f4c', teja: '#e2674a', muro: '#fff7ea', oro: '#ffc93d', vidrio: '#3c4a5c', hierro: '#4a5061', water: '#3db3ec', water2: '#93e0f7', lava: '#ff5416', nieve: '#ffffff'
  };
  const zonas = [];
  const zona = (nombre, f) => { zonas.push({ nombre, f }); };

  function estrellaGeo(R, d) {
    const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 + PI / 2, q = i % 2 ? R * .5 : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: d * .5, bevelSize: R * .1, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -d / 2); return g;
  }

  /* Junta las piezas quietas en pocas mallas. Las de color liso se funden en una sola por tipo de plástico
     (el color pasa a los vértices); las que tienen textura, brillo propio o transparencia se juntan por material. */
  const CHICA = .7, MEDIANA = 2, LIM = [0, 190, 78];   // radio de pieza chica y mediana; a qué distancia se dejan de dibujar
  function fusionar(root, trozo = 0) {
    root.updateMatrixWorld(true);
    const sets = new Map(), out = new T.Group(), sueltos = [], v = new T.Vector3(), nm = new T.Matrix3(), inv = new T.Matrix4().copy(root.matrixWorld).invert(), mm = new T.Matrix4();
    root.traverse(m => {
      if (m.isInstancedMesh) { sueltos.push(m); return; }
      if (!m.isMesh) return;
      for (let q = m; q && q !== root.parent; q = q.parent) if (!q.visible) return;   // lo escondido no se funde
      const mt = m.material, raro = Array.isArray(mt) || mt.map || mt.transparent || mt.isShaderMaterial || mt.side !== T.FrontSide || (mt.emissiveIntensity > 0 && mt.emissive && mt.emissive.getHex() > 0) || (mt.vertexColors && !m.geometry.attributes.color);   // lo ya fundido (con colores por vértice) se puede volver a fundir
      // con `trozo`, las piezas se reparten en cuadros del mapa y por tamaño (0 grande, 1 mediana, 2 chica): así lo chico y lejano se puede dejar de dibujar
      let cl = 0, tz = trozo;
      if (trozo) {
        const gg = m.geometry; if (!gg.boundingSphere) gg.computeBoundingSphere();
        v.copy(gg.boundingSphere.center).applyMatrix4(m.matrixWorld); const R = gg.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis();
        cl = R < CHICA ? 2 : R < MEDIANA ? 1 : 0; if (cl === 2) tz = trozo / 2;
      }
      const key = (raro ? mt.uuid : 'r' + mt.roughness + 'c' + (mt.clearcoat || 0)) + (m.castShadow ? 'c' : '') + (m.receiveShadow ? 'r' : '') + (trozo ? '|' + cl + '|' + Math.floor(v.x / tz) + ',' + Math.floor(v.z / tz) : '');
      let s = sets.get(key); if (!s) sets.set(key, s = { mat: mt, raro, cl, cast: m.castShadow, rec: m.receiveShadow, ms: [], nv: 0, ni: 0, uv: !!(raro && (mt.map || mt.isShaderMaterial)) });
      s.ms.push(m); s.nv += m.geometry.attributes.position.count; s.ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
    });
    sets.forEach(s => {
      const pos = new Float32Array(s.nv * 3), nor = new Float32Array(s.nv * 3), col = s.raro ? null : new Float32Array(s.nv * 3), uv = s.uv ? new Float32Array(s.nv * 2) : null, idx = new Uint32Array(s.ni); let b = 0, bi = 0;
      for (const m of s.ms) {
        const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = m.material.color, ca = m.material.vertexColors ? g.attributes.color : null; mm.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(mm);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(mm); pos[(b + i) * 3] = v.x; pos[(b + i) * 3 + 1] = v.y; pos[(b + i) * 3 + 2] = v.z;
          if (n) { v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor[(b + i) * 3] = v.x; nor[(b + i) * 3 + 1] = v.y; nor[(b + i) * 3 + 2] = v.z; } else nor[(b + i) * 3 + 1] = 1;
          if (col) { if (ca) { col[(b + i) * 3] = c.r * ca.getX(i); col[(b + i) * 3 + 1] = c.g * ca.getY(i); col[(b + i) * 3 + 2] = c.b * ca.getZ(i); } else { col[(b + i) * 3] = c.r; col[(b + i) * 3 + 1] = c.g; col[(b + i) * 3 + 2] = c.b; } }
          if (uv && u) { uv[(b + i) * 2] = u.getX(i); uv[(b + i) * 2 + 1] = u.getY(i); }
        }
        if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[bi + i] = b + a[i]; bi += a.length; } else { for (let i = 0; i < p.count; i++) idx[bi + i] = b + i; bi += p.count; }
        b += p.count;
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new T.BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(idx, 1));
      let mat = s.mat; if (!s.raro) { mat = s.mat.clone(); mat.color.set('#ffffff'); mat.vertexColors = true; }
      const m = new T.Mesh(g, mat); m.castShadow = s.cast; m.receiveShadow = s.rec; out.add(m);
      if (s.cl) { g.computeBoundingSphere(); m.userData.lim = LIM[s.cl]; }
    });
    sueltos.forEach(m => { m.updateMatrixWorld(true); const w = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld); m.removeFromParent(); m.matrix.copy(w); m.matrixAutoUpdate = false; m.matrix.decompose(m.position, m.quaternion, m.scale); out.add(m); });
    return out;
  }

  /* Texturas de los caminos, pintadas a mano en un lienzo (u cruza el camino, v avanza). */
  const texs = {};
  function texCamino(sup) {
    if (texs[sup]) return texs[sup];
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let s0 = 99; const r = () => (s0 = s0 * 16807 % 2147483647) / 2147483647;
    const fondo = f => { x.fillStyle = f; x.fillRect(0, 0, 256, 256); }, caja = (px, py, w, h, f, rad = 6) => { x.fillStyle = f; x.beginPath(); x.roundRect(px, py, w, h, rad); x.fill(); };
    const losas = (base, tonos, fw, fh, junta) => { fondo(junta); for (let j = 0; j * fh < 256; j++) for (let i = -1; i * fw < 256; i++) { const ox = (j % 2) * fw / 2; caja(i * fw + ox + 2, j * fh + 2, fw - 4, fh - 4, mix(base, tonos[Math.floor(r() * tonos.length)], r() * .6), 7); if (i * fw + ox + fw > 256) caja(i * fw + ox + 2 - 256, j * fh + 2, fw - 4, fh - 4, x.fillStyle, 7); } };
    if (sup === 'tabla') { fondo('#9a6a3c'); for (let j = 0; j < 8; j++) { caja(3, j * 32 + 2, 250, 28, mix('#e3b477', '#cf9c5f', r()), 5); x.fillStyle = 'rgba(120,80,40,.25)'; for (let k = 0; k < 3; k++) x.fillRect(10 + r() * 200, j * 32 + 6 + r() * 18, 30 + r() * 60, 1.5); for (const px of [16, 240]) { x.fillStyle = '#7a5230'; x.beginPath(); x.arc(px, j * 32 + 16, 3, 0, 7); x.fill(); } } }
    else if (sup === 'adoquin') losas('#efe3cc', ['#e2d2b6', '#f7eedd', '#d9c7a8'], 64, 32, '#b9a688');
    else if (sup === 'ciudad') { losas('#d9d3d6', ['#cfc8cc', '#e4dfe1'], 128, 64, '#aaa2a8'); x.fillStyle = '#ffffff'; x.fillRect(6, 0, 8, 256); x.fillRect(242, 0, 8, 256); }
    else if (sup === 'piedra') losas('#f1e8d2', ['#e6dabf', '#faf4e4', '#dccfb0'], 85.34, 51.2, '#c4b594');
    else if (sup === 'escalera') { fondo('#cbb694'); for (let j = 0; j < 4; j++) { caja(2, j * 64 + 4, 252, 50, mix('#efe2c8', '#e3d3b4', r()), 4); x.fillStyle = 'rgba(90,70,50,.35)'; x.fillRect(0, j * 64 + 54, 256, 10); } }
    else if (sup === 'canon') losas('#a3aee0', ['#8f9ad0', '#b5bfeb', '#7f89c2'], 85.34, 64, '#5f68b4');
    else if (sup === 'basalto') { losas('#7a6a6c', ['#6a5a5d', '#8a797a', '#5e4f52'], 64, 51.2, '#3d3136'); x.fillStyle = 'rgba(255,110,40,.5)'; for (let k = 0; k < 5; k++) x.fillRect(r() * 256, r() * 256, 26, 2.5); }
    else { fondo('#dcbf8f'); for (let k = 0; k < 220; k++) { x.fillStyle = mix('#c9a877', '#ecd5ab', r()); x.beginPath(); x.arc(r() * 256, r() * 256, 2 + r() * 5, 0, 7); x.fill(); } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return texs[sup] = t;
  }
  const BORDE = { tabla: '#b07a45', adoquin: '#cdbb9a', ciudad: '#b8b0b6', piedra: '#d6c7a4', escalera: '#cbb694', canon: '#6f79c0', basalto: '#4a3d41', sendero: '#c9a877' };

  /* Material de líquidos que corren (río, cascada, lava): franjas que avanzan y espuma en las orillas. */
  function flujo(o = {}) {
    const m = new T.ShaderMaterial({
      fog: true, transparent: !!o.op, side: o.doble ? T.DoubleSide : T.FrontSide,
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, cA: { value: new T.Color(o.a || '#3db3ec') }, cB: { value: new T.Color(o.b || '#93e0f7') }, cE: { value: new T.Color(o.espuma || '#ffffff') }, vel: { value: o.vel ?? 1 }, bandas: { value: o.bandas ?? 6 }, brillo: { value: o.brillo ?? 1 }, orilla: { value: Math.max(.0001, o.orilla ?? .14) }, op: { value: o.op ?? 1 } }]),
      vertexShader: `#include <common>
#include <fog_pars_vertex>
varying vec2 vUv;
void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float t, vel, bandas, brillo, orilla, op; uniform vec3 cA, cB, cE; varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
void main(){
  float s = sin(vUv.y * bandas - t * vel + sin(vUv.x * 7. + t * .6) * .9) * .5 + .5, s2 = sin(vUv.y * bandas * 2.3 - t * vel * 1.6 + vUv.x * 11.) * .5 + .5;
  vec3 c = mix(cA, cB, smoothstep(.35, .95, s) * .8 + s2 * .2);
  float e = smoothstep(orilla, 0., min(vUv.x, 1. - vUv.x)) * (.6 + .4 * s2);
  c = mix(c, cE, e) * brillo;
  gl_FragColor = vec4(c, op);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
    });
    m.userData.flujo = true; return m;
  }
  // cinta a lo largo de una lista de puntos [x, y, z] con ancho w (u cruza, v avanza)
  function cintaGeo(pts, w, uvEsc = 1) {
    const pos = [], uv = [], idx = [], nor = []; let d = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], p = pts[i], wi = Array.isArray(w) ? w[i] : w; let tx = b[0] - a[0], tz = b[2] - a[2]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
      pos.push(p[0] + tz * wi / 2, p[1], p[2] - tx * wi / 2, p[0] - tz * wi / 2, p[1], p[2] + tx * wi / 2); uv.push(0, d * uvEsc, 1, d * uvEsc); nor.push(0, 1, 0, 0, 1, 0);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  /* ---------- la isla ---------- */
  function build(K, opt = {}) {
    seed = 7;
    const t0 = performance.now(), tab = TABLERO.crea(), N = tab.N, ter = TERRENO.crea(tab), alto = ter.alto;
    const g = new T.Group(), fijo = new T.Group(), vivo = new T.Group(), anim = [], flujos = [], efectos = {}, lugares = {}, M = K.M, E = K.E;
    g.add(ter.cielo, ter.malla, ter.sombra, ter.agua); anim.push(t => ter.tiempo(t));
    const P = PROPS.crea(K, { rnd, rr, pick, C });
    const mFlujo = o => { const m = flujo(o); flujos.push(m); return m; };
    anim.push(t => { for (const m of flujos) m.uniforms.t.value = t; });

    /* caminos: una cinta con textura sobre el terreno, con su bordillo */
    const ANCHO = 2.7, porSup = {};
    const acum = sup => porSup[sup] || (porSup[sup] = { pos: [], uv: [], idx: [], bp: [], bi: [] });
    for (const e of Object.values(tab.E)) {
      const A = acum(e.sup), base = A.pos.length / 3, bb = A.bp.length / 3, n = e.pts.length; let d = 0;
      for (let i = 0; i < n; i++) {
        const p = e.pts[i], a = e.pts[Math.max(0, i - 1)], b = e.pts[Math.min(n - 1, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
        if (i) d += p.distanceTo(e.pts[i - 1]);
        const lx = tz * ANCHO / 2, lz = -tx * ANCHO / 2, y = p.y + .12, v = d / ANCHO;
        A.pos.push(p.x + lx, y, p.z + lz, p.x - lx, y, p.z - lz); A.uv.push(0, v, 1, v);
        A.bp.push(p.x + lx, y, p.z + lz, p.x + lx * 1.13, y - .2, p.z + lz * 1.13, p.x - lx, y, p.z - lz, p.x - lx * 1.13, y - .2, p.z - lz * 1.13);
        if (i) { const k = base + i * 2; A.idx.push(k - 2, k - 1, k, k, k - 1, k + 1); const q = bb + i * 4; A.bi.push(q - 4, q, q - 3, q - 3, q, q + 1, q - 2, q - 1, q + 2, q + 2, q - 1, q + 3); }
      }
    }
    for (const sup in porSup) {
      const A = porSup[sup], gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(A.pos, 3)); gg.setAttribute('uv', new T.Float32BufferAttribute(A.uv, 2)); gg.setIndex(A.idx); gg.computeVertexNormals();
      const m = new T.Mesh(gg, new T.MeshLambertMaterial({ map: texCamino(sup) })); m.receiveShadow = true; g.add(m);
      const gb = new T.BufferGeometry(); gb.setAttribute('position', new T.Float32BufferAttribute(A.bp, 3)); gb.setIndex(A.bi); gb.computeVertexNormals();
      const mb = new T.Mesh(gb, new T.MeshLambertMaterial({ color: BORDE[sup] || '#c9a877' })); mb.receiveShadow = true; g.add(mb);
    }
    // escalones donde el camino sube fuerte
    {
      const pasos = []; const geo = new T.BoxGeometry(ANCHO + .3, .2, .62), o = new T.Object3D();
      for (const e of Object.values(tab.E)) { let d = 0, sig = .4; for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z), pend = (b.y - a.y) / (L || 1); d += L; if (Math.abs(pend) > .2 && !e.aire[i] && d > sig) { sig = d + .62; pasos.push([b.x, b.y + .14 + Math.abs(pend) * .12, b.z, Math.atan2(b.x - a.x, b.z - a.z), e.sup]); } } }
      if (pasos.length) { const im = new T.InstancedMesh(geo, K.mat('#efe2c8', { mate: 1 }), pasos.length), cl = new T.Color(); pasos.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.rotation.set(0, s[3], 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, cl.set(s[4] === 'basalto' ? '#8a797a' : s[4] === 'canon' ? '#b5bfeb' : '#efe2c8')); }); im.castShadow = true; im.receiveShadow = true; g.add(im); }
    }

    /* puentes: tablero grueso, barandales y pilotes */
    for (const e of Object.values(tab.E)) {
      let i = 0; const n = e.pts.length;
      while (i < n) {
        if (!e.aire[i]) { i++; continue; }
        let j = i; while (j + 1 < n && e.aire[j + 1]) j++;
        const pu = TABLERO.enPuente(e.pts[i].x, e.pts[i].z), tipo = pu ? pu.tipo : 'madera', cP = tipo === 'piedra' ? '#8a797a' : tipo === 'tela' ? '#ffffff' : C.madera2, cD = tipo === 'piedra' ? '#6a5a5d' : C.madera2;
        for (let k = Math.max(1, i); k <= Math.min(n - 1, j + 1); k++) {
          const a = e.pts[k - 1], b = e.pts[k], L = a.distanceTo(b), ang = Math.atan2(b.x - a.x, b.z - a.z), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mz = (a.z + b.z) / 2;
          const losa = K.box(ANCHO + .5, .34, +(L + .06).toFixed(2), cD, { sharp: 1 }); losa.rotation.y = ang; fijo.add(at(losa, mx, my - .08, mz));
          for (const s of [1, -1]) {
            const px = mx + Math.cos(ang) * s * (ANCHO / 2 + .16), pz = mz - Math.sin(ang) * s * (ANCHO / 2 + .16);
            if (tipo === 'piedra') { const mu = K.box(.34, .62, +(L + .06).toFixed(2), '#8a797a', { sharp: 1 }); mu.rotation.y = ang; fijo.add(at(mu, px, my + .36, pz)); }
            else {
              if (k % 2 === 0) fijo.add(at(K.cyl(.1, .12, 1.25, cP), px, my + .7, pz));
              const ax = a.x + Math.cos(ang) * s * (ANCHO / 2 + .16), az = a.z - Math.sin(ang) * s * (ANCHO / 2 + .16), bx = b.x + Math.cos(ang) * s * (ANCHO / 2 + .16), bz = b.z - Math.sin(ang) * s * (ANCHO / 2 + .16);
              fijo.add(P.barra([ax, a.y + 1.22, az], [bx, b.y + 1.22, bz], .05, tipo === 'tela' ? '#ffffff' : '#f3e2c2'), P.barra([ax, a.y + .72, az], [bx, b.y + .72, bz], .04, tipo === 'tela' ? '#ffffff' : '#f3e2c2'));
            }
            if (k % 4 === 0 && tipo !== 'tela') { const suelo = Math.max(alto(px, pz), -2.6), hh = my - suelo; if (hh > .4) fijo.add(at(tipo === 'piedra' ? K.box(.7, +hh.toFixed(1), .7, '#6a5a5d', { sharp: 1 }) : K.cyl(.16, .2, +hh.toFixed(1), C.madera2), px - Math.cos(ang) * s * .2, suelo + hh / 2 - .2, pz + Math.sin(ang) * s * .2)); }
          }
        }
        i = j + 1;
      }
    }

    /* casillas */
    const AROS = { duelo: '#ff6b6b', vuelo: '#eaf6ff', atajo: '#ff9a3d' };   // las casillas nuevas llevan su aro de color, para verlas de lejos
    const sGeoC = estrellaGeo(.24, .05), padGeo = new T.CylinderGeometry(1.2, 1.27, .24, 40), topGeo = new T.CylinderGeometry(1.06, 1.06, .1, 40), icoGeo = new T.CircleGeometry(1.0, 40).rotateX(-PI / 2), aroGeo = new T.TorusGeometry(1.14, .07, 6, 40).rotateX(PI / 2), icoMats = {};
    const icoMat = n => { const key = n.tipo + (n.pide || '') + (n.sub || ''); if (!icoMats[key]) { const tx = new T.CanvasTexture(icono(n.tipo, n.pide, n.sub)); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; icoMats[key] = new T.MeshPhysicalMaterial({ map: tx, roughness: .38, clearcoat: .7, clearcoatRoughness: .25, envMapIntensity: .5 }); } return icoMats[key]; };
    N.forEach(n => {
      const p = new T.Group(), ic = new T.Mesh(icoGeo, icoMat(n)), k = n.r / 1.25; ic.receiveShadow = true;
      p.add(at(M(padGeo, C.pad), 0, .12, 0), at(M(topGeo, TIPOS[n.tipo].c), 0, .27, 0), at(ic, 0, .325, 0));
      if (n.tipo === 'trampa') p.add(at(M(aroGeo, '#ffd43b', { noShadow: 1 }), 0, .3, 0)); else if (n.tipo === 'estrella' || n.tipo === 'cima' || n.tipo === 'premio') p.add(at(M(aroGeo, C.oro, { noShadow: 1, gloss: 1 }), 0, .3, 0));
      else if (AROS[n.tipo]) p.add(at(M(aroGeo, AROS[n.tipo], { noShadow: 1, gloss: 1 }), 0, .3, 0));
      // donde se puede posar la estrella viajera: una corona de estrellitas doradas alrededor de la casilla
      if (n.spot) for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .26, e = M(sGeoC, C.oro, { gloss: 1, noShadow: 1 }); e.rotation.set(-PI / 2, 0, a); p.add(at(e, Math.cos(a) * 1.52, .1, Math.sin(a) * 1.52)); }
      p.scale.set(k, 1, k); fijo.add(at(p, n.x, n.y, n.z));
    });
    // punto al lado de una casilla: d metros a la derecha (s = 1) o izquierda (s = -1) del sentido del camino
    const lado = (n, d, s = 1, adelante = 0) => { const fx = Math.sin(n.dir), fz = Math.cos(n.dir), x = n.x + fz * s * d + fx * adelante, z = n.z - fx * s * d + fz * adelante; return { x, z, y: alto(x, z), ang: Math.atan2(n.x - x, n.z - z) }; };

    /* puertas de estrellas */
    const sGeo = estrellaGeo(.42, .14), sGeoG = estrellaGeo(1.05, .32);
    N.filter(n => n.tipo === 'puerta').forEach(n => {
      const p = new T.Group(), col = ['#19b8a6', '#ff7a59', '#a66bf0'][n.pide - 1], W = 2.75;
      for (const s of [1, -1]) p.add(at(K.cyl(.36, .46, 5.6, C.pad), s * W, 2.8, 0), at(K.ball(.52, col), s * W, 5.9, 0), at(K.cyl(.62, .7, .4, col), s * W, .2, 0), at(K.cyl(.42, .42, .22, col), s * W, 4.2, 0));
      p.add(at(K.box(W * 2 + 1.1, 1.35, .42, col, { r: .4 }), 0, 5.05, 0), at(K.box(W * 2 + .5, .22, .5, C.pad, { r: .4 }), 0, 4.28, 0));
      for (let i = 0; i < n.pide; i++) for (const f of [1, -1]) p.add(at(M(sGeo, C.oro, { gloss: 1 }), (i - (n.pide - 1) / 2) * 1.2, 5.05, f * .27));
      p.rotation.y = n.dir; fijo.add(at(p, n.x, n.y, n.z));
    });

    /* dónde ya hay algo, para no encimar adornos */
    const CEL = 8, oc = new Map(), okey = (x, z) => Math.floor(x / CEL) + ',' + Math.floor(z / CEL);
    const ocupa = (x, z, r) => { const k = okey(x, z); let L = oc.get(k); if (!L) oc.set(k, L = []); L.push(x, z, r); };
    const choca = (x, z, r) => { const cx = Math.floor(x / CEL), cz = Math.floor(z / CEL), R = Math.ceil((r + 6) / CEL); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const L = oc.get((cx + a) + ',' + (cz + b)); if (L) for (let i = 0; i < L.length; i += 3) if (Math.hypot(x - L[i], z - L[i + 1]) < r + L[i + 2]) return true; } return false; };
    const enCamino = (x, z, r) => { if (ter.camino(x, z) > .85 || ter.llano(x, z)) return true; for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; if (ter.camino(x + Math.cos(a) * r, z + Math.sin(a) * r) > .85) return true; } return false; };
    for (const e of Object.values(tab.E)) e.pts.forEach((p, i) => { if (e.aire[i] && i % 3 === 0) ocupa(p.x, p.z, 2.2); });
    const libre = (x, z, r = 1) => !enCamino(x, z, r) && !choca(x, z, r);

    /* la estrella viajera: una por zona (Playa, Valle y Altura). Flota sobre su casilla con un haz de luz que se ve desde toda la isla;
       la casilla se pinta de dorado mientras está ahí. Cuando alguien la compra, vuela a otro lugar de su zona. */
    const viajera = (() => {
      const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
      const txHaz = lienzo(8, 128, (x, w, h) => { const gr = x.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,236,170,1)'); gr.addColorStop(.18, 'rgba(255,214,110,.75)'); gr.addColorStop(.6, 'rgba(255,200,90,.28)'); gr.addColorStop(1, 'rgba(255,200,90,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
      const txBrillo = lienzo(128, 128, (x, w) => { const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,246,200,1)'); gr.addColorStop(.25, 'rgba(255,214,100,.7)'); gr.addColorStop(1, 'rgba(255,190,60,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); });
      const aditivo = map => ({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: true });
      const gHaz = new T.CylinderGeometry(1.1, .5, 1, 20, 1, true); gHaz.translate(0, .5, 0);   // el rayo sale de la estrella hacia arriba (así la estrella no se pierde en su luz)
      const mHaz = new T.MeshBasicMaterial(Object.assign(aditivo(txHaz), { side: T.DoubleSide, opacity: .55, fog: false })), mBri = new T.SpriteMaterial(Object.assign(aditivo(txBrillo), { opacity: .8 }));
      const mSue = new T.MeshBasicMaterial(Object.assign(aditivo(txBrillo), { opacity: .9 })), gSue = new T.CircleGeometry(2.6, 32).rotateX(-PI / 2);
      const txIco = new T.CanvasTexture(icono('estrella')); txIco.colorSpace = T.SRGBColorSpace; txIco.anisotropy = 8;
      const mDisco = new T.MeshPhysicalMaterial({ map: txIco, roughness: .3, clearcoat: .8, clearcoatRoughness: .2, emissive: new T.Color('#ffab0f'), emissiveIntensity: .35 }), gDisco = new T.CircleGeometry(1.0, 40).rotateX(-PI / 2);
      const gEst = estrellaGeo(1.15, .36), gChica = estrellaGeo(.2, .06), ZN = tab.spots.length, est = [];
      for (let z = 0; z < ZN; z++) {
        const raiz = new T.Group(); raiz.userData.siempre = true; raiz.visible = false; vivo.add(raiz);
        const s = M(gEst, C.oro, { gloss: 1, glow: .55 }); s.castShadow = true;
        const bri = new T.Sprite(mBri); bri.scale.set(4.6, 4.6, 1);
        const haz = new T.Mesh(gHaz, mHaz); haz.renderOrder = 3; haz.frustumCulled = false;
        const sue = new T.Mesh(gSue, mSue); sue.renderOrder = 2;
        const dis = new T.Mesh(gDisco, mDisco); dis.receiveShadow = true;
        const chicas = Array.from({ length: 4 }, () => { const c = M(gChica, C.oro, { gloss: 1, glow: .6, noShadow: 1 }); raiz.add(c); return c; });
        raiz.add(s, bri, haz, sue, dis);
        est.push({ z, raiz, s, bri, haz, sue, dis, chicas, nodo: -1, x: 0, y: 0, z0: 0, vuelo: null, tAt: 0, hazK: 1 });
      }
      const sitio = (e, n) => { e.nodo = n.id; e.x = n.x; e.y = n.y; e.z0 = n.z; e.k = n.r / 1.25; };
      // pon: la deja quieta en la casilla id (o la esconde con id < 0)
      const pon = (z, id) => { const e = est[z]; if (!e) return; if (id == null || id < 0) { e.raiz.visible = false; e.nodo = -1; return; } sitio(e, N[id]); e.vuelo = null; e.raiz.visible = true; e.hazK = 1; };
      // vuela: sale de donde está, hace un arco alto y se posa en la casilla id. Devuelve cuánto dura.
      const vuela = (z, id, dur = 2.6) => { const e = est[z]; if (!e) return 0; if (e.nodo < 0) { pon(z, id); return 0; } const a = { x: e.x, y: e.y, z: e.z0 }; sitio(e, N[id]); e.vuelo = { a, t: 0, dur }; e.raiz.visible = true; return dur; };
      const ver = (z, v) => { const e = est[z]; if (e) e.raiz.visible = !!v && e.nodo >= 0; };
      const pos = z => { const e = est[z]; return e && e.nodo >= 0 ? { x: e.raiz.position.x + e.s.position.x, y: e.raiz.position.y + e.s.position.y, z: e.raiz.position.z + e.s.position.z } : null; };
      anim.push((t, dt) => {
        for (const e of est) {
          if (!e.raiz.visible) continue;
          let x = e.x, y = e.y, zz = e.z0, enVuelo = 0;
          if (e.vuelo) {
            const v = e.vuelo; v.t += Math.min(.1, dt || .016); const k = Math.min(1, v.t / v.dur), u = k * k * (3 - 2 * k), d = Math.hypot(e.x - v.a.x, e.z0 - v.a.z);
            x = v.a.x + (e.x - v.a.x) * u; zz = v.a.z + (e.z0 - v.a.z) * u; y = v.a.y + (e.y - v.a.y) * u + Math.sin(k * PI) * (12 + d * .22); enVuelo = 1 - Math.abs(k * 2 - 1);
            if (k >= 1) { e.vuelo = null; e.hazK = 0; }
          }
          e.hazK = Math.min(1, e.hazK + (dt || .016) * .8);
          e.raiz.position.set(x, y, zz);
          const fl = 4.3 + Math.sin(t * 1.7 + e.z) * .22, aire = e.vuelo ? 1 : 0;
          e.s.position.set(0, fl, 0); e.s.rotation.y = t * 1.6 + e.z; e.s.scale.setScalar(1 + enVuelo * 1.1);   // en el aire crece para que se vea desde la cámara lejana
          e.bri.position.set(0, fl, 0); const pl = (1 + Math.sin(t * 3.1 + e.z) * .08) * (1 + enVuelo * 1.4); e.bri.scale.set(4.6 * pl, 4.6 * pl, 1);
          e.haz.visible = !aire; e.haz.scale.set(1, 66 * e.hazK * e.hazK, 1); e.haz.position.y = fl + 1.25; mHaz.opacity = .4 + Math.sin(t * 2) * .06;
          e.sue.visible = e.dis.visible = !aire; e.sue.position.y = .37; e.dis.position.y = .36; e.dis.scale.set(e.k, 1, e.k); e.sue.scale.setScalar(.85 + .15 * Math.sin(t * 2.4 + e.z));
          e.chicas.forEach((c, i) => { const a = t * 1.3 + i * PI / 2 + e.z; c.position.set(Math.cos(a) * 1.9, fl + Math.sin(t * 2 + i) * .5, Math.sin(a) * 1.9); c.rotation.y = -a; c.visible = !aire; });
        }
      });
      return { pon, vuela, ver, pos, get nodos() { return est.map(e => e.nodo); } };
    })();

    /* aguas dulces: laguna, poza, río y la cascada de la altura */
    {
      const mLago = mFlujo({ a: '#35b0e6', b: '#7fd9f2', vel: .5, bandas: 14, orilla: .0 }), disco = (o, r = 1.02) => { const m = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-PI / 2), mLago); m.scale.set(o.rx * r, 1, o.rz * r); return at(m, o.x, o.y, o.z); };
      g.add(disco(ter.LAGUNA), disco(ter.POZA, 1.05));
      const pr = [], NR = 60; for (let i = 0; i <= NR; i++) { const t = i / NR, f = t * (ter.RIO.length - 1), k = Math.min(ter.RIO.length - 2, Math.floor(f)), u = f - k, a = ter.RIO[k], b = ter.RIO[k + 1]; pr.push([a[0] + (b[0] - a[0]) * u, ter.RIOY[0] + (ter.RIOY[1] - ter.RIOY[0]) * t, a[1] + (b[1] - a[1]) * u]); }
      const cr = new T.CatmullRomCurve3(pr.map(p => new T.Vector3(...p))).getSpacedPoints(90).map(p => [p.x, p.y, p.z]);
      g.add(new T.Mesh(cintaGeo(cr, 3.6, .12), mFlujo({ a: '#35b0e6', b: '#8ee2f6', vel: 2.2, bandas: 5, orilla: .2 })));
      // cascada: cae desde el borde de la altura hasta la poza
      const cx = ter.POZA.x, zt = -11.6, yt = alto(cx, zt - 1.5), cas = [[cx, yt + .15, zt - 4.5], [cx, yt + .1, zt - .6], [cx, yt - .6, zt + .5], [cx, yt - 5, zt + 1.5], [cx, ter.POZA.y + 2.5, zt + 2.2], [cx, ter.POZA.y + .1, zt + 2.6]];
      const cc = new T.CatmullRomCurve3(cas.map(p => new T.Vector3(...p))).getSpacedPoints(40).map(p => [p.x, p.y, p.z]);
      g.add(new T.Mesh(cintaGeo(cc, 3.2, .1), mFlujo({ a: '#6fd0f0', b: '#dff6fd', vel: 5, bandas: 4, orilla: .25, doble: 1 })));
      for (let i = 0; i < 6; i++) { const s = K.ball(.9, '#ffffff', { op: .7 }); s.castShadow = false; vivo.add(s); anim.push(t => { const k = (t * .35 + i / 6) % 1; s.position.set(cx + Math.sin(i * 2.4) * 1.6, ter.POZA.y + .2 + k * 1.6, zt + 3.2 + Math.cos(i * 1.7) * .8); s.scale.setScalar(.5 + k * 1.1); s.material.opacity = .7 * (1 - k); }); }
      ocupa(ter.LAGUNA.x, ter.LAGUNA.z, ter.LAGUNA.rx); ocupa(ter.POZA.x, ter.POZA.z, ter.POZA.rx + 1);
      cr.forEach((p, i) => { if (i % 3 === 0) ocupa(p[0], p[2], 2.6); });
    }

    /* contexto para decorar las zonas */
    const pon = (o, x, z, r = 0, op = {}) => { if (r) ocupa(x, z, r); (op.vivo ? vivo : ctx.est).add(at(o, x, (op.y ?? alto(x, z)) - (op.hunde || 0), z)); if (op.ry != null) o.rotation.y = op.ry; if (op.s) o.scale.setScalar(op.s); return o; };
    const enCaja = c => typeof c === 'function' ? c() : [rr(c[0], c[1]), rr(c[2], c[3])];
    const pasa = (x, z, o) => { const y = alto(x, z); return !(y < (o.y0 ?? .9) || y > (o.y1 ?? 999) || ter.pend(x, z) > (o.pend ?? .1) || (o.bio && !o.bio.includes(ter.bio(x, z))) || (o.si && !o.si(x, z, y))); };
    // reparte n piezas en una caja [x0, x1, z0, z1] (o una función que da [x, z]) sin encimar ni pisar caminos
    function siembra(n, caja, r, hacer, o = {}) { let ok = 0; for (let i = 0; i < n * 40 && ok < n; i++) { const [x, z] = enCaja(caja); if (!pasa(x, z, o) || !libre(x, z, r)) continue; const ob = hacer(x, z); if (!ob) continue; pon(ob, x, z, r, o); ok++; } return ok; }
    // muchas copias de una geometría chica (pasto, flores, piedritas) en una sola malla
    function tapiz(o) {
      const lista = []; for (let i = 0; i < o.n * 30 && lista.length < o.n; i++) { const [x, z] = enCaja(o.caja); if (!pasa(x, z, o) || ter.camino(x, z) > (o.camino ?? .6) || ter.llano(x, z) || (o.libre && choca(x, z, o.libre))) continue; lista.push(x, alto(x, z), z); }
      if (!lista.length) return null;
      // una malla por cuadro del mapa: lo que queda lejos o fuera de la vista no se dibuja
      const CU = 36, cuadros = new Map(), ob = new T.Object3D(), cl = new T.Color(), es = o.escala || [.8, 1.3], mat = o.mat || K.mat('#ffffff', { mate: 1 }), grupo = new T.Group();
      if (!o.geo.boundingSphere) o.geo.computeBoundingSphere();
      const Rg = (o.geo.boundingSphere.radius + o.geo.boundingSphere.center.length()) * es[1], lim = o.lim ?? (Rg < 1.3 ? 80 : Rg < 3.2 ? 200 : 0);
      for (let i = 0; i < lista.length / 3; i++) { const k = Math.floor(lista[i * 3] / CU) + ',' + Math.floor(lista[i * 3 + 2] / CU); let c = cuadros.get(k); if (!c) cuadros.set(k, c = []); c.push(i); }
      cuadros.forEach(c => {
        const im = new T.InstancedMesh(o.geo, mat, c.length);
        c.forEach((i, j) => { ob.position.set(lista[i * 3], lista[i * 3 + 1] + (o.dy || 0), lista[i * 3 + 2]); ob.rotation.set(0, rnd() * 6.28, 0); const s = rr(es[0], es[1]); ob.scale.set(s, s * rr(.85, 1.2), s); ob.updateMatrix(); im.setMatrixAt(j, ob.matrix); im.setColorAt(j, cl.set(pick(o.colores))); });
        im.castShadow = !!o.sombra; im.receiveShadow = true; im.frustumCulled = true; im.computeBoundingSphere(); im.userData.lim = lim; grupo.add(im);
      });
      g.add(grupo); return grupo;
    }
    /* ---------- vida: rutas, gente que camina y estados de la isla ---------- */
    // ruta(puntos, cerrada): camino suave por puntos [x, z]. Da f(d) → { x, z, ang } a d unidades del inicio (el mismo objeto cada vez) y f.largo.
    // Si no es cerrada, va y vuelve.
    function ruta(pts, cerrada) {
      const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1])), !!cerrada, 'catmullrom', .5), L = cv.getLength(), n = Math.max(8, Math.ceil(L / 1.1)), sp = cv.getSpacedPoints(n), o = { x: 0, z: 0, ang: 0 };
      const f = d => {
        let q, inv = false;
        if (cerrada) q = ((d % L) + L) % L; else { q = ((d % (2 * L)) + 2 * L) % (2 * L); if (q > L) { q = 2 * L - q; inv = true; } }
        const fi = q / L * n, i = Math.min(n - 1, Math.floor(fi)), u = fi - i, a = sp[i], b = sp[i + 1];
        o.x = a.x + (b.x - a.x) * u; o.z = a.z + (b.z - a.z) * u; o.ang = Math.atan2(b.x - a.x, b.z - a.z) + (inv ? PI : 0); return o;
      };
      f.largo = L; return f;
    }
    // peaton({ piel, pelo, ropa, pant, largo, gorro, s }): una figurita sencilla de juguete (1.9 de alto) que sabe caminar: p.paso(fase, fuerza)
    const PIEL = ['#f2c9a0', '#e3ad80', '#c98d62', '#9a6544', '#f7d9bc'], PELO = ['#2b2118', '#4a2f1d', '#15151a', '#7a4a22', '#d9b25f', '#9a9aa2'], ROPA = ['#e8554e', '#2f7fd6', '#ffd23e', '#39b97a', '#b06be0', '#ff8a3c', '#fffaf0', '#27323f', '#ff8fb1', '#3dc1c9'], PANT = ['#27323f', '#3b5b8c', '#e9dcc0', '#6b4a32', '#555e6b', '#8a2f3a'];
    function peaton(op = {}) {
      const piel = op.piel || pick(PIEL), pelo = op.pelo || pick(PELO), ropa = op.ropa || pick(ROPA), pant = op.pant || pick(PANT), largo = op.largo ?? rnd() < .45, p = new T.Group(), cu = new T.Group();
      cu.add(at(K.box(.6, .66, .4, ropa, { r: .16 }), 0, 1.02, 0), at(K.box(.56, .2, .38, pant, { r: .08 }), 0, .7, 0), at(K.ball(.33, piel), 0, 1.62, 0));
      const cap = K.ball(.345, pelo); cap.scale.set(1, .72, 1.02); cu.add(at(cap, 0, 1.72, -.04));
      if (largo) cu.add(at(K.box(.56, .5, .2, pelo, { r: .09 }), 0, 1.45, -.24));
      if (op.gorro) { cu.add(at(K.cyl(.36, .37, .16, op.gorro), 0, 1.9, 0), at(K.cyl(.5, .5, .04, op.gorro), 0, 1.83, .1)); }
      for (const s of [1, -1]) cu.add(at(K.ball(.045, '#2a2228'), s * .12, 1.64, .3));
      const cuerpo = fusionar(cu); p.add(cuerpo);
      const miembro = (x, y, r, h, c, pie) => { const q = new T.Group(), gm = new T.Group(); gm.add(at(K.cyl(r, r * .92, h, c), 0, -h / 2, 0)); if (pie) gm.add(at(K.box(r * 2.2, .12, r * 3.1, pie, { r: .05 }), 0, -h - .02, .06)); else gm.add(at(K.ball(r * 1.15, piel), 0, -h, 0)); q.add(fusionar(gm)); q.position.set(x, y, 0); p.add(q); return q; };
      const L = [miembro(.15, .66, .115, .56, pant, op.zapato || '#3b3340'), miembro(-.15, .66, .115, .56, pant, op.zapato || '#3b3340')], A = [miembro(.39, 1.26, .085, .46, ropa), miembro(-.39, 1.26, .085, .46, ropa)];
      p.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); cuerpo.traverse(m => { if (m.isMesh) m.castShadow = true; });
      p.cuerpo = cuerpo; p.brazos = A; p.piernas = L;
      p.paso = (f, k = 1) => { const s = Math.sin(f) * .62 * k; L[0].rotation.x = s; L[1].rotation.x = -s; A[0].rotation.x = -s * .8; A[1].rotation.x = s * .8; cuerpo.position.y = Math.abs(Math.cos(f)) * .05 * k; };
      if (op.s) p.scale.setScalar(op.s);
      return p;
    }
    // gente(puntos, { n, vel, cerrada, hacer, s, pausa }): n figuritas caminando por una ruta. hacer(i) puede dar una figura propia con .paso(fase, fuerza).
    // Con pausa > 0 se detienen un rato de vez en cuando. Devuelve la lista de figuras.
    function gente(pts, o = {}) {
      const r = ruta(pts, o.cerrada), n = o.n || 2, L = r.largo * (o.cerrada ? 1 : 2), lista = [];
      for (let i = 0; i < n; i++) {
        const p = o.hacer ? o.hacer(i) : peaton({ s: o.s }), vel = (o.vel || 1.25) * rr(.85, 1.15), d0 = L * (i + rr(-.25, .25)) / n, sent = o.cerrada && i % 2 ? -1 : 1, pausa = o.pausa || 0, fase = rr(0, 20);
        const q = r(d0); p.position.set(q.x, alto(q.x, q.z), q.z); vivo.add(p); lista.push(p);
        let d = d0, tp = 0, quieto = 0;
        anim.push((t, dt) => {
          if (!p.parent.visible) return; dt = Math.min(.1, dt || .016);
          if (pausa) { tp += dt; const c = (tp + fase) % (9 + pausa); quieto += ((c > 9 ? 1 : 0) - quieto) * Math.min(1, dt * 6); }
          const k = 1 - quieto; d += sent * vel * k * dt; const u = r(d);
          p.position.set(u.x, (o.y != null ? o.y : alto(u.x, u.z)) + (o.dy || 0), u.z); p.rotation.y = u.ang + (sent < 0 ? PI : 0); if (p.paso) p.paso(d * 3.3 + fase, k);
        });
      }
      return lista;
    }
    // estado('erupcion', v => …): lo que cambia en la isla cuando el juego enciende o apaga un evento. El juego llama W.estado(nombre, valor).
    const estados = {}, oyentes = {};
    const estado = (nombre, v) => { estados[nombre] = v; (oyentes[nombre] || []).forEach(f => { try { f(v); } catch (er) { console.error('estado ' + nombre, er); } }); };
    const ctx = {
      T, K, P, C, M, E, at, gy, mix, rnd, rr, pick, PI, tab, N, ter, alto, lado, libre, ocupa, choca, pon, siembra, tapiz, vivo, est: null, raiz: g,
      ruta, peaton, gente, fusionar, estado: (nombre, f) => { (oyentes[nombre] = oyentes[nombre] || []).push(f); if (nombre in estados) f(estados[nombre]); }, estados,
      anim: f => anim.push(f), flujo: mFlujo, cintaGeo, estrellaGeo, TIPOS, SUBS,
      // efecto('ciclope', nodo => segundos): animación de una sola vez que el juego dispara cuando alguien cae en esa trampa o premio
      efecto: (nombre, f) => { efectos[nombre] = f; },
      // lugar('arco', { x, z, d, az, el }): un punto bonito para que la cámara lo enseñe
      lugar: (nombre, o) => { lugares[nombre] = o; },
      nodos: f => N.filter(f), cerca: (x, z, f) => N.filter(f || (() => true)).reduce((a, b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)
    };

    /* duelo: dos espadas de juguete que caen cruzadas sobre la casilla y un aro que se abre (una zona puede poner el suyo encima con efecto('duelo', …)) */
    {
      const esp = () => { const s = new T.Group(); s.add(at(K.box(.15, 1.5, .06, '#e9eef5', { gloss: 1 }), 0, .98, 0), at(K.box(.58, .13, .13, C.oro, { gloss: 1 }), 0, .2, 0), at(K.cyl(.07, .07, .42, '#8a4f2d'), 0, -.06, 0)); s.traverse(m => { m.castShadow = false; }); return s; };
      const gD = new T.Group(), e1 = esp(), e2 = esp(), aro = new T.Mesh(new T.TorusGeometry(1, .07, 6, 40).rotateX(PI / 2), new T.MeshBasicMaterial({ color: '#ff5b5b', transparent: true, depthWrite: false }));
      gD.add(e1, e2, aro); gD.visible = false; g.add(gD); let tD = -1;
      efectos.duelo = n => { gD.position.set(n.x, n.y + .45, n.z); gD.visible = true; tD = 0; return 1.6; };
      anim.push((t, dt) => {
        if (tD < 0) return; tD += Math.min(.1, dt || .016); const k = Math.min(1, tD / 1.6), b = 1 - Math.pow(1 - Math.min(1, tD / .32), 3), fin = k > .86 ? (1 - k) / .14 : 1;
        [e1, e2].forEach((e, i) => { const s = i ? -1 : 1; e.position.set(s * 1.7 * (1 - b), 2.3 - 1.15 * b + Math.sin(Math.min(1, tD / .6) * PI) * .18, 0); e.rotation.z = s * (PI - (PI - .6) * b); e.scale.setScalar(1.3 * fin + .001); });
        aro.scale.setScalar(.5 + k * 2.8); aro.material.opacity = (1 - k) * .9; gD.rotation.y = .6 + tD * 1.4;
        if (k >= 1) { gD.visible = false; tD = -1; }
      });
    }

    /* pasto, flores y piedritas por toda la isla (cada zona puede sumar los suyos) */
    {
      const mata = (() => { const gs = []; for (let i = 0; i < 3; i++) { const c = new T.ConeGeometry(.1, .5 + i * .12, 3, 1, true); c.translate(0, .25 + i * .06, 0); c.rotateZ((i - 1) * .35); c.translate((i - 1) * .1, 0, (i % 2) * .08); gs.push(c); } const pos = [], nor = [], idx = []; let b = 0; gs.forEach(c => { const p = c.attributes.position, nn = c.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(nn.getX(i) * .3, 1, nn.getZ(i) * .3); } for (let i = 0; i < c.index.count; i++) idx.push(b + c.index.getX(i)); b += p.count; }); const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setIndex(idx); return o; })();
      const flor = (() => { const a = new T.OctahedronGeometry(.15, 0).toNonIndexed(); a.setIndex([...Array(a.attributes.position.count).keys()]); a.computeVertexNormals(); a.translate(0, .36, 0); const b = new T.ConeGeometry(.03, .34, 3, 1, true); b.translate(0, .17, 0); const pos = [], nor = [], idx = []; let k = 0; [a, b].forEach(c => { const p = c.attributes.position, nn = c.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(nn.getX(i), nn.getY(i), nn.getZ(i)); } for (let i = 0; i < c.index.count; i++) idx.push(k + c.index.getX(i)); k += p.count; }); const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setIndex(idx); return o; })();
      const piedra = new T.IcosahedronGeometry(.2, 0); piedra.scale(1.15, .5, .95); piedra.translate(0, .03, 0);
      const todo = [ter.X0 + 6, ter.X1 - 6, ter.Z0 + 6, ter.Z1 - 6], dens = opt.tapiz ?? 1;
      if (dens > 0) {
        tapiz({ n: 5200 * dens, caja: todo, geo: mata, colores: ['#6fcf5a', '#8fe070', '#58bd55', '#a5e67c'], bio: [1, 2], pend: .16, escala: [.8, 1.5] });
        tapiz({ n: 1500 * dens, caja: todo, geo: mata, colores: ['#d9c27a', '#c9ad66', '#b9c46a'], bio: [3, 6], pend: .16, y1: 30, escala: [.7, 1.2] });
        tapiz({ n: 900 * dens, caja: todo, geo: mata, colores: ['#5f73c8', '#7f95e6', '#4d5fb5'], bio: [4], pend: .16, escala: [.8, 1.4] });
        tapiz({ n: 600 * dens, caja: todo, geo: mata, colores: ['#b7cf7a', '#9cc06a'], bio: [7], pend: .16, y0: 2.2 });
        tapiz({ n: 1600 * dens, caja: todo, geo: flor, colores: ['#ff8fb1', '#ffffff', '#ffd23e', '#ff7a59', '#c9a6ff'], bio: [1, 2], pend: .12, escala: [.8, 1.4] });
        tapiz({ n: 320 * dens, caja: todo, geo: flor, colores: ['#ff5a5a', '#ff8a8a', '#ffffff'], bio: [4], pend: .12, escala: [.9, 1.5] });
        tapiz({ n: 2200 * dens, caja: todo, geo: piedra, colores: ['#dcc9a0', '#cdb98f', '#e6d7b4', '#c9b79a'], bio: [0, 1, 2, 3, 7], pend: .3, escala: [.5, 1.6], camino: 2 });
        tapiz({ n: 900 * dens, caja: todo, geo: piedra, colores: ['#4b3c40', '#6a5a5d', '#3d3136'], bio: [5], pend: .6, y0: 4, escala: [.8, 2.6], camino: 2 });
        tapiz({ n: 600 * dens, caja: todo, geo: piedra, colores: ['#5f68b4', '#8f9ad0', '#4d5499'], bio: [4], pend: .5, escala: [.8, 2.2], camino: 2 });
      }
    }
    // nubes que pasan despacio
    for (let i = 0; i < 10; i++) { const cl = P.nube(rr(1.1, 2.1)), x = rr(-190, 190), y = rr(84, 118), z = rr(-190, 40); vivo.add(at(cl, x, y, z)); anim.push(t => { cl.position.x = ((x + t * (1.2 + i * .12) + 220) % 440) - 220; }); }

    // tapan: las piezas grandes y medianas que están quietas (edificios, columnas, árboles, rocas); la cámara las esquiva para que no tapen al muñeco
    const tapan = [], anotaTapan = f => f.children.forEach(m => { if (m.isMesh && !m.isInstancedMesh && m.userData.lim !== LIM[2] && !m.material.transparent) tapan.push(m); });
    { const f = fusionar(fijo, 48); g.add(f); anotaTapan(f); }
    const quiere = z => !opt.solo || opt.solo.includes(z.nombre);
    zonas.filter(quiere).forEach(z => {
      seed = 1000 + z.nombre.length * 131 + z.nombre.charCodeAt(0); ctx.est = new T.Group(); ctx.zona = z.nombre;
      try { z.f(ctx); } catch (er) { console.error('zona ' + z.nombre, er); }
      const f = fusionar(ctx.est, 48); f.name = 'zona-' + z.nombre; g.add(f); anotaTapan(f);
    });
    g.add(vivo);
    // también estorban las piezas repetidas de buen tamaño (palmeras, pinos, columnas, postes altos) que no se funden
    { const m4 = new T.Matrix4(); g.traverse(m => { if (!m.isInstancedMesh || !m.count || m.material.transparent) return; for (let q = m.parent; q; q = q.parent) if (q === vivo) return; const gg = m.geometry; if (!gg.boundingSphere) gg.computeBoundingSphere(); m.getMatrixAt(0, m4); if (gg.boundingSphere.radius * m4.getMaxScaleOnAxis() >= 1) tapan.push(m); }); }
    // …y las piezas sueltas de buen tamaño que las zonas ponen directo (rocas, postes de estrella, letreros), si no son tan pesadas que revisarlas cueste
    { const ya = new Set(tapan); g.updateMatrixWorld(true); g.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || ya.has(m) || m === ter.malla || m === ter.agua || m === ter.cielo || m.userData.lim === LIM[2]) return;
      const mt = m.material; if (Array.isArray(mt) || mt.transparent || mt.isShaderMaterial || mt.depthWrite === false) return;
      for (let q = m; q; q = q.parent) if (!q.visible) return;
      const gg = m.geometry; if (!gg.attributes.position) return; if ((gg.index ? gg.index.count : gg.attributes.position.count) > 24000) return;
      if (!gg.boundingSphere) gg.computeBoundingSphere(); const R = gg.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis(); if (R < 1 || R > 40) return;
      if (gg.boundingBox === null) gg.computeBoundingBox(); if ((gg.boundingBox.max.y - gg.boundingBox.min.y) * m.matrixWorld.getMaxScaleOnAxis() < .9) return;   // lo plano (caminos, casillas, plazas) no estorba
      tapan.push(m);
    }); }
    // lo que resulta moverse de sitio (trufis, lanchas, cabinas, el globo) no cuenta: la cámara no debe reaccionar a lo que pasa por delante
    { const enVivo = m => { for (let q = m.parent; q; q = q.parent) if (q === vivo) return true; return false; };
      const mv = tapan.filter(enVivo).map(m => ({ m, p: m.getWorldPosition(new T.Vector3()) })), v = new T.Vector3(); let reloj = 0, rev = 0;
      const revisa = () => { for (const o of mv) if (o.m.getWorldPosition(v).distanceTo(o.p) > .6) { const i = tapan.indexOf(o.m); if (i >= 0) tapan.splice(i, 1); o.p.set(1e9, 0, 0); } };
      // (la primera vez solo se anota dónde está cada pieza: varias se colocan al primer cuadro)
      anim.push((t, dt) => { if (rev > 2) return; reloj += dt || 0; if (reloj > [.5, 3.5, 10][rev]) { if (rev++) revisa(); else for (const o of mv) o.m.getWorldPosition(o.p); } }); }
    /* poda: lo chico deja de dibujarse cuando queda lejos de la cámara (no se nota y la isla corre mucho más ligera) */
    const podables = [], es = new T.Sphere(), caja = new T.Box3();
    g.updateMatrixWorld(true);
    g.traverse(m => { if ((m.isMesh || m.isInstancedMesh) && m.userData.lim) { const b = m.isInstancedMesh ? m.boundingSphere : m.geometry.boundingSphere; es.copy(b).applyMatrix4(m.matrixWorld); podables.push({ m, x: es.center.x, y: es.center.y, z: es.center.z, r: es.radius, lim: m.userData.lim }); } });
    // las piezas con movimiento: cada una entera, según su tamaño. Van dentro de un grupo propio para no pisar su `visible` (lo usan los efectos)
    vivo.children.slice().forEach(o => {
      if (o.userData.siempre) return; caja.setFromObject(o); if (caja.isEmpty()) return; caja.getBoundingSphere(es); if (es.radius > 9) return;
      const h = new T.Group(); vivo.add(h); h.add(o);
      podables.push({ m: h, o, x: es.center.x, y: es.center.y, z: es.center.z, x0: o.position.x, y0: o.position.y, z0: o.position.z, r: es.radius, lim: Math.max(70, Math.min(260, es.radius * 70)) });
    });
    function poda(cam, factor = 1) {
      const cx = cam.x, cy = cam.y, cz = cam.z;
      for (let i = 0; i < podables.length; i++) {
        const p = podables[i], o = p.o; let x = p.x, y = p.y, z = p.z; if (o) { x += o.position.x - p.x0; y += o.position.y - p.y0; z += o.position.z - p.z0; }
        const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz)) - p.r, ve = d < p.lim * factor;
        if (p.m.visible !== ve) p.m.visible = ve;
      }
    }
    console.log('isla lista en ' + Math.round(performance.now() - t0) + ' ms');
    return { g, nodos: N, E: tab.E, tab, ter, anim, alto, lado, efectos, lugares, estado, estados, alEstado: ctx.estado, poda, podables, tapan, viajera, inicio: tab.inicio, cima: tab.cima, entradaVolcan: tab.entradaVolcan, puertas: tab.puertas };
  }
  return { zona, build, icono, estrellaGeo, fusionar, flujo, cintaGeo, TIPOS, ZONAS, SUBS, C };
})();
