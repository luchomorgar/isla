'use strict';
/* El dinosaurito amarillo: un bebé dinosaurio de juguete, nuestro (amarillo yema, panza crema, cachetes rosas,
   puntitas naranja suave en la espalda y una cresta chiquita), que corre a saltitos por todos los caminos del tablero.
   Va de casilla en casilla por un lado del camino (rodea las casillas, nunca se para encima), da vueltas a la playa,
   escoge desvíos, sube las escaleras al valle y a la altura, llega al volcán y vuelve a bajar a la playa, una y otra vez.
   De vez en cuando se detiene (lejos de las casillas, nunca en un puente ni en una escalera): saluda a la cámara,
   brinca de alegría, da una maroma, una vuelta de carro, se rueda como pelota, persigue una mariposa, se sienta o mira alrededor.
   Es UNA sola malla con huesos (la mariposa va en la misma malla): una llamada de dibujo y su sombra.
   Deja el lugar 'dino' en Explorar la isla, que lo sigue mientras corre. */
MUNDO.zona('mascota', ctx => {
  const { T, PI, N, alto, vivo } = ctx, TAU = PI * 2, tab = ctx.tab, EE = tab.E;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const angdif = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
  const suave = u => u * u * (3 - 2 * u);
  let sem = 4242; const az = () => (sem = sem * 16807 % 2147483647) / 2147483647, entre = (a, b) => a + (b - a) * az(), deLista = a => a[Math.floor(az() * a.length)];
  const AMA = '#f7c948', AMA2 = '#eeac2c', CREMA = '#fff0c6', NAR = '#ffa552', ROSA = '#ff8d9f', OJO = '#1b1512', BLANCO = '#ffffff', BOCA = '#7c2a30', LENGUA = '#ff7d8f', NARIZ = '#9a5a2c';

  /* ====================== el muñeco: huesos y piezas ====================== */
  // cada hueso guarda dónde está en la pose de descanso (en la malla, con los pies en y = 0 y mirando a +z)
  const HU = [], H = {};
  const hueso = (nom, padre, x, y, z) => {
    const b = new T.Bone(); b.name = nom; b.userData.w = [x, y, z];
    if (padre) { const p = HU[H[padre]], w = p.userData.w; b.position.set(x - w[0], y - w[1], z - w[2]); p.add(b); } else b.position.set(x, y, z);
    H[nom] = HU.length; HU.push(b); return b;
  };
  hueso('raiz', null, 0, 0, 0); hueso('cuerpo', 'raiz', 0, .3, 0); hueso('cabeza', 'cuerpo', 0, .52, .03);
  hueso('ojoI', 'cabeza', .1, .748, .27); hueso('ojoD', 'cabeza', -.1, .748, .27); hueso('felices', 'cabeza', 0, .75, .27);
  hueso('sonrisa', 'cabeza', 0, .62, .31); hueso('abierta', 'cabeza', 0, .6, .31);
  hueso('brazoI', 'cuerpo', .2, .47, .1); hueso('brazoD', 'cuerpo', -.2, .47, .1);
  hueso('piernaI', 'cuerpo', .13, .21, 0); hueso('piernaD', 'cuerpo', -.13, .21, 0);
  hueso('cola1', 'cuerpo', 0, .27, -.2); hueso('cola2', 'cola1', 0, .26, -.4); hueso('cola3', 'cola2', 0, .3, -.56);
  const MC = [0, .72, .06];   // la mariposa descansa escondida dentro de la cabeza
  hueso('mari', null, ...MC); hueso('alaI', 'mari', ...MC); hueso('alaD', 'mari', ...MC);

  // todas las piezas van a una sola geometría: posición, normal, color y a qué hueso (o a qué par de huesos) se pegan
  const VP = [], nor = [], col = [], si = [], sw = [], idx = [];
  const v3 = new T.Vector3(), m3 = new T.Matrix3(), cc = new T.Color(), c2 = new T.Color(AMA2), qq = new T.Quaternion(), ee = new T.Euler(), s3 = new T.Vector3(), p3 = new T.Vector3(), ARR = new T.Vector3(0, 1, 0), ABA = new T.Vector3(0, -1, 0);
  const mt = (x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(p3.set(x, y, z), qq.setFromEuler(ee.set(rx, ry, rz)), s3.set(sx, sy, sz));
  const mq = (x, y, z, q, sx, sy = sx, sz = sx) => new T.Matrix4().compose(p3.set(x, y, z), q, s3.set(sx, sy, sz));
  // c: color o función (punto, color) para pintar con degradado; h: nombre del hueso o función (punto) -> [hueso1, hueso2, peso del 2]
  function pieza(g, m, c, h) {
    const p = g.attributes.position, n = g.attributes.normal, b0 = VP.length / 3; m3.getNormalMatrix(m); if (typeof c !== 'function') cc.set(c);
    for (let i = 0; i < p.count; i++) {
      v3.fromBufferAttribute(p, i).applyMatrix4(m); VP.push(v3.x, v3.y, v3.z);
      if (typeof c === 'function') c(v3, cc);
      if (typeof h === 'function') { const [a, b, w] = h(v3); si.push(H[a], H[b], 0, 0); sw.push(1 - w, w, 0, 0); } else { si.push(H[h], 0, 0, 0); sw.push(1, 0, 0, 0); }
      v3.fromBufferAttribute(n, i).applyMatrix3(m3).normalize(); nor.push(v3.x, v3.y, v3.z); col.push(cc.r, cc.g, cc.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b0 + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(b0 + i);
  }
  const ESF = new T.SphereGeometry(1, 26, 18), ESF2 = new T.SphereGeometry(1, 13, 9), ESF3 = new T.SphereGeometry(1, 8, 6);   // piezas grandes lisas; las chicas con menos caras
  const bola = (g, x, y, z, rx, ry, rz, c, h, rX = 0, rY = 0, rZ = 0) => pieza(g, mt(x, y, z, rx, ry, rz, rX, rY, rZ), c, h);
  // amarillo con un degradado muy suave: más hondo abajo y atrás, como pintado a mano
  const tono = (v, c) => c.set(AMA).lerp(c2, clamp((.5 - v.y) * .85 - v.z * .7, 0, 1) * .5);
  // puntita redonda (una gota aplastada) que sale de la piel en la dirección (nx, ny, nz)
  const nv = new T.Vector3();
  const punta = (x, y, z, nx, ny, nz, h, w, l, hu) => { nv.set(nx, ny, nz).normalize(); const q = new T.Quaternion().setFromUnitVectors(ARR, nv); pieza(ESF2, mq(x - nv.x * h * .3, y - nv.y * h * .3, z - nv.z * h * .3, q, w, h, l), NAR, hu); };

  // panza, cuerpo de pera y cola
  {
    // un solo cuerpo en forma de pera (más ancho abajo), para que no se vea la unión de dos bolas
    const g = ESF.clone(), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const y = a.getY(i), k = 1 + .12 * ss(.55, -.75, y); a.setXYZ(i, a.getX(i) * k, y < -.7 ? -.7 + (y + .7) * .6 : y, a.getZ(i) * k); }
    g.computeVertexNormals(); bola(g, 0, .36, -.015, .29, .3, .275, tono, 'cuerpo');
  }
  bola(ESF, 0, .33, .13, .215, .21, .165, CREMA, 'cuerpo');
  // cola: un tubo que adelgaza y se levanta un poco en la punta (se dobla con tres huesos)
  {
    const cv = new T.CatmullRomCurve3([[0, .3, -.14], [0, .25, -.34], [0, .26, -.5], [0, .32, -.63], [0, .42, -.71]].map(p => new T.Vector3(...p))), n = 16, m = 12, P = [], I = [];
    const c = new T.Vector3(), tg = new T.Vector3(), a1 = new T.Vector3(), a2 = new T.Vector3(), X = new T.Vector3(1, 0, 0);
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = .135 * Math.pow(1 - t, .85) + .026; cv.getPoint(t, c); cv.getTangent(t, tg); a1.crossVectors(X, tg).normalize(); a2.crossVectors(tg, a1).normalize();
      for (let j = 0; j < m; j++) { const a = j / m * TAU, ca = Math.cos(a) * r, sa = Math.sin(a) * r; P.push(c.x + a1.x * ca + a2.x * sa, c.y + a1.y * ca + a2.y * sa, c.z + a1.z * ca + a2.z * sa); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = i * m + j, B = i * m + (j + 1) % m; I.push(A, B, A + m, B, B + m, A + m); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    // que las caras miren hacia afuera
    const nn = g.attributes.normal, pp = g.attributes.position; cv.getPoint(0, c); if ((pp.getX(0) - c.x) * nn.getX(0) + (pp.getY(0) - c.y) * nn.getY(0) + (pp.getZ(0) - c.z) * nn.getZ(0) < 0) { for (let i = 0; i < I.length; i += 3) { const k = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = k; } g.setIndex(I); g.computeVertexNormals(); }
    const peso = p => p.z > -.28 ? ['cuerpo', 'cola1', ss(-.14, -.28, p.z)] : p.z > -.47 ? ['cola1', 'cola2', ss(-.36, -.47, p.z)] : ['cola2', 'cola3', ss(-.53, -.61, p.z)];
    pieza(g, new T.Matrix4(), tono, peso);
    bola(ESF2, 0, .42, -.71, .028, .028, .028, tono, 'cola3');
    // puntitas de la cola
    punta(0, .37, -.36, 0, 1, -.15, .05, .022, .04, 'cola1'); punta(0, .345, -.52, 0, 1, .1, .042, .019, .034, 'cola2');
  }
  // puntitas de la espalda (de la nuca a la cola)
  for (const [a, h] of [[1.22, .074], [1.6, .068], [1.97, .058]]) punta(0, .36 + .3 * Math.cos(a), -.015 - .285 * Math.sin(a), 0, Math.cos(a) / .3, -Math.sin(a) / .285, h, .03, .056, 'cuerpo');
  // cabeza grande y redonda, con trompita
  const HC = [0, .71, .05], HR = [.27, .25, .255];
  bola(ESF, ...HC, ...HR, tono, 'cabeza');
  bola(ESF, 0, .645, .17, .2, .135, .15, tono, 'cabeza');
  bola(ESF2, 0, .6, .155, .165, .075, .125, CREMA, 'cabeza');
  // cresta: tres puntitas en la coronilla y dos en la nuca
  // el mechón: tres puntitas en abanico sobre la frente, y luego una fila por la coronilla y la nuca
  for (const [a, sx, h, l] of [[-.2, 0, .1, .056], [-.1, 1, .074, .046], [-.1, -1, .074, .046], [.42, 0, .08, .052], [.86, 0, .07, .048], [1.28, 0, .062, .044]]) {
    const y = HC[1] + HR[1] * Math.cos(a) - Math.abs(sx) * .012, z = HC[2] - HR[2] * Math.sin(a);
    punta(sx * .055, y, z, sx * .55 * Math.cos(a) / HR[1], Math.cos(a) / HR[1], -Math.sin(a) / HR[2], h, .03, l, 'cabeza');
  }
  // ojos de cuenta con su brillo, ojitos felices (^ ^), cachetes, naricitas y la boca (sonrisa y abierta)
  for (const s of [1, -1]) {
    const hu = s > 0 ? 'ojoI' : 'ojoD', x = .1 * s;
    bola(ESF2, x, .748, .268, .044, .06, .03, OJO, hu, -.08, s * .36, 0);
    bola(ESF3, x + .016, .772, .292, .016, .016, .01, BLANCO, hu, 0, s * .36, 0);
    bola(ESF3, x - .01, .728, .297, .008, .008, .006, BLANCO, hu, 0, s * .36, 0);
    pieza(new T.TorusGeometry(.036, .0105, 6, 14, PI), mt(x, .738, .277, 1, 1, 1, -.1, s * .36, 0), OJO, 'felices');
    bola(ESF2, s * .168, .655, .243, .05, .033, .02, ROSA, 'cabeza', 0, s * .62, 0);
    bola(ESF3, s * .034, .692, .308, .011, .008, .008, NARIZ, 'cabeza');
  }
  pieza(new T.TorusGeometry(.04, .0105, 6, 16, PI * .78), mt(0, .628, .312, 1, 1, 1, .38, 0, -PI / 2 - PI * .39), BOCA, 'sonrisa');
  pieza(new T.SphereGeometry(1, 16, 8, 0, TAU, PI / 2, PI / 2), mt(0, .612, .3, .056, .05, .022, .3, 0, 0), BOCA, 'abierta');
  bola(ESF2, 0, .582, .315, .028, .014, .012, LENGUA, 'abierta', .3, 0, 0);
  // bracitos cortos con manita y dos uñitas
  for (const s of [1, -1]) {
    const hu = s > 0 ? 'brazoI' : 'brazoD', d = new T.Vector3(.32 * s, -.6, .72).normalize(), o = [.2 * s, .47, .1], q = new T.Quaternion().setFromUnitVectors(ABA, d);
    pieza(new T.CapsuleGeometry(.05, .08, 4, 12), mq(o[0] + d.x * .07, o[1] + d.y * .07, o[2] + d.z * .07, q, 1), tono, hu);
    const ex = o[0] + d.x * .145, ey = o[1] + d.y * .145, ez = o[2] + d.z * .145;
    bola(ESF2, ex, ey, ez, .058, .054, .058, tono, hu);
    for (const k of [-1, 1]) bola(ESF3, ex + d.x * .045 + k * .022, ey + d.y * .045, ez + d.z * .045, .016, .016, .018, CREMA, hu);
  }
  // patitas cortas: pierna, pie con suela crema y tres deditos
  for (const s of [1, -1]) {
    const hu = s > 0 ? 'piernaI' : 'piernaD', x = .13 * s;
    pieza(new T.CapsuleGeometry(.086, .07, 4, 14), mt(x, .15, 0, 1), tono, hu);
    bola(ESF2, x, .056, .05, .1, .062, .13, tono, hu);
    bola(ESF2, x, .018, .055, .092, .022, .12, CREMA, hu);
    for (const k of [-1, 0, 1]) bola(ESF3, x + k * .044, .042, .168, .025, .024, .024, CREMA, hu);
  }
  // la mariposa (azul celeste, con las puntas oscuras y un lunar blanco): cuerpo, antenas y cuatro alas
  {
    const [mx, my, mz] = MC, CU = '#3a2f45';
    pieza(new T.CapsuleGeometry(.013, .05, 3, 8), mt(mx, my, mz, 1, 1, 1, PI / 2, 0, 0), CU, 'mari');
    for (const s of [1, -1]) {
      pieza(new T.CylinderGeometry(.003, .003, .05, 4), mt(mx + s * .012, my + .014, mz + .05, 1, 1, 1, .9, 0, -s * .35), CU, 'mari');
      bola(ESF3, mx + s * .02, my + .03, mz + .07, .007, .007, .007, CU, 'mari');
      const hu = s > 0 ? 'alaI' : 'alaD';
      bola(ESF2, mx + s * .07, my + .003, mz + .02, .072, .005, .052, '#4fb3ff', hu, 0, s * .35, 0);
      bola(ESF2, mx + s * .05, my + .002, mz - .03, .05, .005, .036, '#9fdcff', hu, 0, -s * .5, 0);
      bola(ESF3, mx + s * .118, my + .005, mz + .036, .026, .0055, .02, '#284a8c', hu, 0, s * .35, 0);
      bola(ESF3, mx + s * .075, my + .006, mz + .03, .014, .006, .011, BLANCO, hu);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(VP, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); geo.setIndex(idx); geo.computeBoundingSphere();
  // plástico de juguete con barniz, como los muñecos
  const dino = new T.SkinnedMesh(geo, new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .4, clearcoat: .6, clearcoatRoughness: .26, envMapIntensity: .5 }));
  dino.add(HU[H.raiz], HU[H.mari]); dino.updateMatrixWorld(true); dino.bind(new T.Skeleton(HU));
  dino.castShadow = true; dino.receiveShadow = true; dino.name = 'dinosaurito';
  dino.boundingSphere = new T.Sphere(new T.Vector3(0, .6, 0), 3.4);   // alcanza a la mariposa y a las maromas
  dino.boundingBox = new T.Box3(new T.Vector3(-.5, 0, -.8), new T.Vector3(.5, 1.05, .4));
  const ESC = .9; dino.scale.setScalar(ESC); vivo.add(dino);
  const B = n => HU[H[n]], bRaiz = B('raiz'), bCu = B('cuerpo'), bCa = B('cabeza'), bOI = B('ojoI'), bOD = B('ojoD'), bFe = B('felices'), bSo = B('sonrisa'), bAb = B('abierta');
  const bBI = B('brazoI'), bBD = B('brazoD'), bPI = B('piernaI'), bPD = B('piernaD'), bC1 = B('cola1'), bC2 = B('cola2'), bC3 = B('cola3'), bMa = B('mari'), bAI = B('alaI'), bAD = B('alaD');
  const CU0 = bCu.position.y, PC = .44; bCa.rotation.order = 'YXZ'; bMa.rotation.order = 'YXZ'; bBI.rotation.order = bBD.rotation.order = 'ZYX';   // brazos: primero adelante-atrás, luego hacia el lado, luego arriba

  /* ====================== los caminos ====================== */
  // por cada camino del tablero: sus puntos, cuánto mide, dónde hay escalones y qué partes van por un puente (o cerca de uno)
  const TR = {};
  for (const k in EE) {
    const e = EE[k], p = e.pts, n = p.length, s = new Float32Array(n), st = [], pu = new Uint8Array(n), pu2 = new Uint8Array(n);
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z);
    // los escalones son los mismos que pone mundo.js donde el camino sube fuerte: [distancia, altura de su tapa]
    let d = 0, sig = .4;
    for (let i = 1; i < n; i++) { const a = p[i - 1], b = p[i], L = Math.hypot(b.x - a.x, b.z - a.z), pend = (b.y - a.y) / (L || 1); d += L; if (Math.abs(pend) > .2 && !e.aire[i] && d > sig) { sig = d + .62; st.push(s[i], b.y + .24 + Math.abs(pend) * .12); } }
    for (let i = 0; i < n; i++) for (let j = Math.max(0, i - 6); j <= Math.min(n - 1, i + 6); j++) if (e.aire[j]) { pu[i] = 1; if (Math.abs(j - i) <= 2) pu2[i] = 1; }
    TR[k] = { e, p, n, s, L: s[n - 1], st, pu, pu2 };
  }
  const ADJ = N.map(() => []);
  for (const k in EE) { const e = EE[k]; ADJ[e.a].push({ to: e.b, k, L: TR[k].L }); ADJ[e.b].push({ to: e.a, k, L: TR[k].L }); }
  // caminos cerrados por un evento: la erupción cierra la quebrada corta y el monstruo toma el puente de la Odisea
  const cerrado = new Set(), cierra = (k, v) => { if (v) cerrado.add(k); else cerrado.delete(k); };
  ctx.estado('erupcion', v => { if (tab.Q && tab.Q[2]) cierra(tab.Q[1].id + '>' + tab.Q[2].id, !!v); });
  ctx.estado('puenteCaido', v => { const o0 = tab.O && tab.O[0]; const a = o0 && N.find(n => n.next.includes(o0.id)); if (a) cierra(a.id + '>' + o0.id, !!v); });
  // el camino más corto (con un poco de azar, para que no repita siempre el mismo) de una casilla a otra, en cualquier sentido
  function camino(desde, hasta) {
    const n = N.length, d = new Float64Array(n).fill(1e9), pr = new Int32Array(n).fill(-1), listo = new Uint8Array(n); d[desde] = 0;
    for (;;) {
      let u = -1, m = 1e9; for (let i = 0; i < n; i++) if (!listo[i] && d[i] < m) { m = d[i]; u = i; }
      if (u < 0 || u === hasta) break; listo[u] = 1;
      for (const a of ADJ[u]) { if (cerrado.has(a.k)) continue; const w = d[u] + a.L * entre(.85, 1.5); if (w < d[a.to]) { d[a.to] = w; pr[a.to] = u; } }
    }
    if (pr[hasta] < 0) return null;
    const out = []; for (let k = hasta; k !== desde; k = pr[k]) out.unshift(k); return out;
  }
  // a dónde va después: hacia adelante como los jugadores (con desvíos y subidas al azar); al llegar a su meta en el volcán, de regreso a la playa
  let plan = [], meta = -1, festeja = false; const vueltas = new Map();
  function aCasa(n) { const r = camino(n, deLista(tab.P).id); if (r && r.length) { plan = r; return plan.shift(); } return -1; }
  function siguiente(n, ant) {
    if (plan.length) return plan.shift();
    const nn = N[n];
    if (n === meta || !nn.next.length) { meta = -1; festeja = true; const b = aCasa(n); if (b >= 0) return b; }
    let op = nn.next.filter(b => !cerrado.has(n + '>' + b));
    if (!op.length) { const b = aCasa(n); return b >= 0 ? b : ant; }
    if (op.length > 1) {
      const sube = op.filter(b => N[b].zona > nn.zona), igual = op.filter(b => N[b].zona === nn.zona);
      if (sube.length && igual.length) { const k = (vueltas.get(n) || 0) + 1; vueltas.set(n, k); if (az() < (k >= 2 ? .8 : .35)) { op = sube; vueltas.set(n, 0); } else op = igual; }
    }
    const b = deLista(op);
    if (N[b].zona === 3 && nn.zona !== 3) meta = az() < .45 ? tab.cima : tab.SP[2 + Math.floor(az() * 9)].id;
    return b;
  }

  /* ---------- el recorrido planeado: una tira de puntos por donde corre (por un lado del camino, rodeando las casillas) ---------- */
  const CAP = 1600, BX = new Float32Array(CAP), BY = new Float32Array(CAP), BZ = new Float32Array(CAP), BS = new Float32Array(CAP), BO = new Float32Array(CAP), BF = new Uint8Array(CAP), BUF = [BX, BY, BZ, BS, BO, BF];
  let nB = 0, iB = 0, pos = 0, fin = tab.P[0].id, finAnt = -1, lado = 1, latX = 0, latZ = 0, marca = -1;
  // banderas de cada punto: 1 puente, 2 escalera o cuesta, 4 junto a una casilla (ahí no se detiene)
  function push(x, y, z, o, f) {
    if (nB && Math.hypot(x - BX[nB - 1], z - BZ[nB - 1]) < .02) return;
    if (nB >= CAP) compacta();
    BS[nB] = nB ? BS[nB - 1] + Math.hypot(x - BX[nB - 1], z - BZ[nB - 1]) : 0; BX[nB] = x; BY[nB] = y; BZ[nB] = z; BO[nB] = o; BF[nB] = f; nB++;
  }
  function compacta() {
    const k = Math.max(0, iB - 1); if (!k) return; const s0 = BS[k];
    for (const A of BUF) A.copyWithin(0, k, nB);
    nB -= k; iB -= k; for (let i = 0; i < nB; i++) BS[i] -= s0; pos -= s0; if (marca >= 0) marca -= s0;
  }
  // cuánto se aparta del centro del camino junto a cada casilla (rodea su borde) y en medio
  const RL = n => n.tipo === 'puerta' ? 1.8 : n.r + .42, M0 = .95;
  const MX = 200, LX = new Float32Array(MX), LY = new Float32Array(MX), LZ = new Float32Array(MX), LTX = new Float32Array(MX), LTZ = new Float32Array(MX), LO = new Float32Array(MX), LO2 = new Float32Array(MX), LTOP = new Float32Array(MX), LF = new Uint8Array(MX), LPU = new Uint8Array(MX), LP2 = new Uint8Array(MX), LAI = new Uint8Array(MX), LMIN = new Float32Array(MX);
  // ¿estorba algo en ese punto al lado del camino? (algo puesto, agua, un desnivel)
  const duro = (i, s, o) => { if (LP2[i] || o < .05) return false; const x = LX[i] + LTZ[i] * s * o, z = LZ[i] - LTX[i] * s * o, y = alto(x, z); return y < .45 || Math.abs(y - LY[i]) > .5; };   // agua o desnivel
  const bloq = (i, s, o) => duro(i, s, o) || (!LP2[i] && o >= .05 && ctx.choca(LX[i] + LTZ[i] * s * o, LZ[i] - LTX[i] * s * o, .3));   // o algo puesto
  function agrega() {
    const a = fin, b = siguiente(fin, finAnt); if (b == null || b < 0 || b === a) return false;
    let k = a + '>' + b, dir = 1; if (!TR[k]) { k = b + '>' + a; dir = -1; } const R = TR[k]; if (!R) return false;
    if (festeja) { festeja = false; marca = nB ? BS[nB - 1] : 0; }
    const L = R.L, m = Math.min(MX - 1, Math.max(6, Math.ceil(L / .18))), h = L / m, A = N[a], Bn = N[b], rA = RL(A), rB = RL(Bn);
    let j = dir > 0 ? 0 : R.n - 2;
    for (let i = 0; i <= m; i++) {
      const sv = dir > 0 ? i * h : L - i * h;
      while (j < R.n - 2 && R.s[j + 1] < sv) j++; while (j > 0 && R.s[j] > sv) j--;
      const p0 = R.p[j], p1 = R.p[j + 1], sl = (R.s[j + 1] - R.s[j]) || 1, u = clamp((sv - R.s[j]) / sl, 0, 1);
      LX[i] = p0.x + (p1.x - p0.x) * u; LY[i] = p0.y + (p1.y - p0.y) * u; LZ[i] = p0.z + (p1.z - p0.z) * u;
      const tx = (p1.x - p0.x) * dir, tz = (p1.z - p0.z) * dir, tl = Math.hypot(tx, tz) || 1; LTX[i] = tx / tl; LTZ[i] = tz / tl;
      let top = -1; for (let q = 0; q < R.st.length; q += 2) if (Math.abs(R.st[q] - sv) < .31) { top = R.st[q + 1]; break; } LTOP[i] = top;
      const kk = u < .5 ? j : j + 1, pend = Math.abs(p1.y - p0.y) / sl, dA = i * h, dB = L - i * h;
      LPU[i] = R.pu[kk]; LP2[i] = R.pu2[kk]; LAI[i] = R.e.aire[kk] ? 1 : 0;
      // lo mínimo que se aparta junto a una casilla para no pisarla
      LMIN[i] = Math.sqrt(Math.max(0, (A.r + .4) ** 2 - dA * dA, (Bn.r + .4) ** 2 - dB * dB));
      LF[i] = (LPU[i] ? 1 : 0) | (top >= 0 || pend > .14 ? 2 : 0) | (Math.min(dA, dB) < 1.9 ? 4 : 0);
      let o = Math.max(rA + (M0 - rA) * ss(rA + .1, rA + 1.7, dA), rB + (M0 - rB) * ss(rB + .1, rB + 1.7, dB)); if (LP2[i]) { o = Math.min(o, .8); LMIN[i] = Math.min(LMIN[i], 1.05); }   // en un puente, entre los barandales (si hay casilla, pasa rozando su orilla)
      LO[i] = Math.max(o, LMIN[i]);
    }
    // de qué lado va: el mismo de antes si se puede (para no cruzar sin razón), el otro si de este lado estorba algo
    let s = nB ? ((latX * LTZ[0] - latZ * LTX[0]) >= 0 ? 1 : -1) : lado, c1 = 0, c2 = 0;
    for (let i = 0; i <= m; i += 2) { const w = LF[i] & 4 ? 3 : 1; if (bloq(i, 1, LO[i])) c1 += w; if (bloq(i, -1, LO[i])) c2 += w; }
    const cs = s > 0 ? c1 : c2, co = s > 0 ? c2 : c1;
    if (co + 1 < cs || (!cs && !co && az() < .1)) s = -s;
    // donde algo estorba, se arrima al centro (y lo suaviza para que no zigzaguee)
    const Q4 = [1, .72, .5, .3], prueba = (i, o, piso, fn) => { for (const q of Q4) { const t = Math.max(o * q, piso); if (!fn(i, s, t)) return t; } return -1; };
    for (let i = 0; i <= m; i++) {
      const o = LO[i]; let f = prueba(i, o, LMIN[i], bloq);
      if (f < 0 && LMIN[i] > 0) f = prueba(i, o, LMIN[i], duro);   // junto a una casilla, rodearla importa más que rozar un adorno
      if (f < 0) { LMIN[i] = 0; f = Math.max(0, prueba(i, o, 0, bloq)); }   // si de ese lado hay agua o un barranco, la cruza de pasada
      LO2[i] = f;
    }
    for (let i = 0; i <= m; i++) { let mn = 9; for (let q = Math.max(0, i - 4); q <= Math.min(m, i + 4); q++) mn = Math.min(mn, LO2[q]); LO[i] = Math.max(mn, LMIN[i]); }
    for (let i = 0; i <= m; i++) { let sm = 0, c = 0; for (let q = Math.max(0, i - 2); q <= Math.min(m, i + 2); q++) { sm += LO[q]; c++; } LO2[i] = Math.max(sm / c, LMIN[i]); }
    // rodea la casilla de salida por fuera, desde donde acabó el tramo anterior
    const x0 = LX[0] + LTZ[0] * s * LO2[0], z0 = LZ[0] - LTX[0] * s * LO2[0];
    if (nB) arco(A, BX[nB - 1], BZ[nB - 1], x0, z0, LTX[0], LTZ[0]);
    for (let i = 0; i <= m; i++) {
      const o = LO2[i], x = LX[i] + LTZ[i] * s * o, z = LZ[i] - LTX[i] * s * o; let y = LY[i] + .12;
      if (!LAI[i]) { if (LTOP[i] >= 0 && o < 1.45) y = Math.max(y, LTOP[i]); const ya = alto(x, z) + .03; if (o > 1.25) y += (ya - y) * ss(1.25, 1.5, o); y = Math.max(y, ya); }
      push(x, y, z, s * o, LF[i]);
    }
    latX = LTZ[m] * s; latZ = -LTX[m] * s; lado = s; finAnt = a; fin = b;
    return true;
  }
  // vuelta alrededor de la casilla n, de (x0, z0) a (x1, z1); si los puntos quedan en lados opuestos, pasa por delante (hacia donde sigue)
  function arco(n, x0, z0, x1, z1, tx, tz) {
    const a0 = Math.atan2(z0 - n.z, x0 - n.x), a1 = Math.atan2(z1 - n.z, x1 - n.x), r0 = Math.hypot(x0 - n.x, z0 - n.z), r1 = Math.hypot(x1 - n.x, z1 - n.z);
    if (Math.hypot(x1 - x0, z1 - z0) < .3 || r0 < .4 || r1 < .4) return;
    let d = angdif(a1, a0);
    if (Math.abs(d) > 2.5) { const df = angdif(Math.atan2(tz, tx), a0); if (Math.sign(df) !== Math.sign(d)) d -= Math.sign(d) * TAU; }
    // la vuelta solo vale si va por suelo parejo (ni agua, ni barranco, ni pared); si no, prueba por el otro lado o la cruza de pasada
    const vale = dd => { const k = Math.ceil(Math.abs(dd) * Math.max(r0, r1) / .2); for (let i = 1; i < k; i++) { const u = i / k, a = a0 + dd * u, r = r0 + (r1 - r0) * u, y = alto(n.x + Math.cos(a) * r, n.z + Math.sin(a) * r); if (y < .45 || Math.abs(y - n.y) > .45) return 0; } return k; };
    let k = vale(d); if (!k) { const d2 = d - Math.sign(d) * TAU; if (Math.abs(d2) < 4.4 && (k = vale(d2))) d = d2; }
    if (!k) return;
    for (let i = 1; i < k; i++) { const u = i / k, a = a0 + d * u, r = r0 + (r1 - r0) * u, x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r; push(x, Math.max(alto(x, z) + .03, n.y + .1), z, 0, 4); }
  }
  // punto del recorrido a la distancia d: posición, rumbo, banderas y de qué lado va
  function en(d, o) {
    let i = iB; while (i < nB - 2 && BS[i + 1] <= d) i++;
    const L = BS[i + 1] - BS[i], u = L > 1e-6 ? clamp((d - BS[i]) / L, 0, 1) : 0;
    o.x = BX[i] + (BX[i + 1] - BX[i]) * u; o.y = BY[i] + (BY[i + 1] - BY[i]) * u; o.z = BZ[i] + (BZ[i + 1] - BZ[i]) * u;
    if (L > 1e-6) o.h = Math.atan2(BX[i + 1] - BX[i], BZ[i + 1] - BZ[i]); o.f = BF[i] | BF[i + 1]; o.o = BO[i]; return o;
  }
  function avanza(d) {
    pos = Math.min(pos + d, BS[nB - 1]);
    while (iB < nB - 2 && BS[iB + 1] <= pos) iB++;
    for (let g = 0; g < 4 && BS[nB - 1] - pos < 10; g++) { if (iB > 700) compacta(); if (!agrega()) break; }
  }
  // cuánto camino libre tiene por delante para detenerse (lejos de casillas, puentes y escaleras)
  function libre() {
    if (BF[iB] & 7) return 0;
    for (let i = iB + 1; i < nB; i++) if (BF[i] & 7) return Math.max(0, BS[i] - pos);
    return Math.max(0, BS[nB - 1] - pos - .5);
  }
  function arranca(id) { nB = iB = 0; pos = 0; marca = -1; plan = []; meta = -1; fin = id; finAnt = -1; agrega(); agrega(); }
  arranca(tab.P[0].id);

  /* ====================== el lugar para Explorar la isla (lo sigue) ====================== */
  const lug = { x: 0, z: 0, d: 9.5, az: 0, el: .3, dy: 0, n: '¿Dónde está el dinosaurito?', zona: 'Otros lugares' };
  ctx.lugar('dino', lug);
  // si en Explorar la isla eligieron «¿Dónde está el dinosaurito?», la cámara lo va siguiendo mientras corre (hasta que la lleven a otro lado)
  let sigo = 0;
  function seguir(dt, x, y, z) {
    const G = typeof JG !== 'undefined' && JG && JG.CAM && JG.CAM.G;
    if (!G || G.modo !== 'vuelo' || !G.v) { sigo = 0; return; }
    const b = document.querySelector('#exLug button[aria-pressed="true"]');
    if (!b || b.textContent !== lug.n) { sigo = 0; return; }
    const V = G.v, d = Math.hypot(V.x - x, V.z - z);
    if (sigo !== 1 && d < (sigo ? 1.2 : 2.4)) sigo = 1; else if (sigo === 1 && d > 5) sigo = 2;
    if (sigo !== 1) return;
    const k = 1 - Math.exp(-dt * 4); V.x += (x - V.x) * k; V.z += (z - V.z) * k; V.dy = (V.dy || 0) + (y + .4 - 1 - Math.max(0, alto(x, z)) - (V.dy || 0)) * k;
  }

  /* ====================== cómo se mueve ====================== */
  const DUR = { saluda: 2.9, brinca: 2.6, maroma: 2.1, carro: 2.5, rueda: 2.6, sienta: 5.4, mira: 2.5, mariposa: 6.6 };
  // cada truco: qué tan seguido sale y cuánto camino libre necesita por delante (frenar más lo que avanza haciéndolo)
  const TRUCOS = [['brinca', 1.2, .75], ['maroma', 1, .75], ['carro', 1, 1.75], ['rueda', 1, 2.15], ['sienta', .9, .75], ['mira', .8, .75], ['mariposa', 1.2, .9], ['saluda', .7, .75]];
  const Q = { lean: 0, roll: 0, cuY: 0, hx: 0, hy: 0, hz: 0, bIx: 0, bIy: 0, bIz: 0, bDx: 0, bDy: 0, bDz: 0, pIx: 0, pIz: 0, pDx: 0, pDz: 0, c1x: 0, c1y: 0, c2y: 0, c3x: 0, c3y: 0, boca: 0, feliz: 0 }, C = Object.assign({}, Q), KQ = Object.keys(Q);
  const st = { x: 0, y: 0, z: 0, h: 0, f: 0, o: 0 }, st2 = { x: 0, y: 0, z: 0, h: 0, f: 0, o: 0 };
  let v = 0, yaw = 0, yS = null, fase = 0, modo = 'corre', tm = 0, dur = 0, proxT = entre(4, 8), cdSal = 5, parp = 2, sprint = -3, ultimo = '', lc = 1;
  let ox = 0, oz = 0, fijo = null, quieto = false;
  // la mariposa: centro del círculo, ángulo inicial, por dónde entra y hacia dónde se va
  let mcx = 0, mcz = 0, mpsi = 0, mex = 0, mey = 0, mez = 0, msx = 0, msz = 0, mbx = 0, mbz = 0;
  en(0, st); yaw = st.h;
  function sorteo(hay) {
    const ok = TRUCOS.filter(([n, , l]) => n !== ultimo && l <= hay); if (!ok.length) return null;
    let tot = 0; for (const [, w] of ok) tot += w;
    let r = az() * tot; for (const [n, w] of ok) { r -= w; if (r <= 0) return n; } return ok[0][0];
  }
  function empieza(nom, cam) {
    modo = nom; tm = 0; dur = DUR[nom]; ultimo = nom;
    const h = st.h, lx = Math.cos(h), lz = -Math.sin(h), sg = st.o >= 0 ? 1 : -1;
    if (nom === 'carro') lc = cam ? (angdif(Math.atan2(cam.x - st.x, cam.z - st.z), h) > 0 ? 1 : -1) : sg;   // de lado, mirando a la cámara (o hacia afuera del camino)
    if (nom === 'mariposa') {
      // da vueltas hacia afuera del camino si hay lugar (si no, hacia el camino, sin llegar al centro)
      const fx = st.x + lx * sg * .4, fz = st.z + lz * sg * .4, ok = !ctx.choca(fx, fz, .62) && Math.abs(alto(fx, fz) + .03 - st.y) < .25 && alto(fx, fz) > .5;
      const k = ok ? .4 : -.3; mcx = st.x + lx * sg * k; mcz = st.z + lz * sg * k; mpsi = Math.atan2(st.z - mcz, st.x - mcx);
      mex = st.x + lx * sg * 2.4 + Math.sin(h) * 1.4; mey = st.y + 2.2; mez = st.z + lz * sg * 2.4 + Math.cos(h) * 1.4;
      msx = lx * sg * .8 - Math.sin(h) * .6; msz = lz * sg * .8 - Math.cos(h) * .6; mbx = mex; mbz = mez;
    }
  }
  const mira = (px, py, pz, x, y, z, k = 1) => { const a = angdif(Math.atan2(px - x, pz - z), yaw), dh = Math.hypot(px - x, pz - z); Q.hy = clamp(a, -1.1, 1.1) * k; Q.hx = clamp(-Math.atan2(py - (y + .7), dh) * .85, -.65, .35) * k; };

  ctx.anim((t, dt) => {
    dt = Math.min(.05, dt || 0);
    const cam = typeof JG !== 'undefined' && JG && JG.cam ? JG.cam.position : null;
    if (fijo) { modo = fijo.modo; tm = fijo.tm; dur = DUR[modo] || 9; v = 0; }
    else if (modo !== 'corre') { tm += dt; if (tm >= dur) { if (modo === 'saluda') cdSal = 14; modo = 'corre'; proxT = entre(6, 13); } }
    else if (!quieto) {
      proxT -= dt; cdSal -= dt;
      const hay = libre();
      if (marca >= 0 && pos >= marca) { if (hay >= .75) { marca = -1; empieza('brinca', cam); } }   // llegó hasta arriba: ¡festeja! (en cuanto se aleja de la casilla)
      else if (cam && cdSal <= 0 && (cam.x - st.x) ** 2 + (cam.z - st.z) ** 2 < 170 && Math.abs(cam.y - st.y) < 14 && hay >= .75) empieza('saluda', cam);
      else if (proxT <= 0 && hay >= .75) { const n = sorteo(hay); if (n) empieza(n, cam); }
    }
    // velocidad: corre, en las escaleras va más despacio, a ratos acelera; para los trucos se detiene (o rueda, o da la vuelta de carro hacia adelante)
    let vT = 0;
    if (modo === 'corre') { sprint -= dt; if (sprint < -7 && az() < dt * .1) sprint = entre(1.2, 2.4); vT = st.f & 2 ? 2.3 : sprint > 0 ? 4.8 : 3.3; }
    else if (modo === 'rueda' && tm > .3 && tm < 1.9) vT = 1.05; else if (modo === 'carro' && tm > .4 && tm < 1.4) vT = 1.05;
    if (quieto || fijo) vT = 0;
    v += (vT - v) * (1 - Math.exp(-dt * (vT > v ? 3.5 : 7)));
    if (fijo || quieto) v = 0;
    avanza(v * dt); en(pos, st);
    // el lugar de Explorar: un poco adelante de donde va, para que la cámara llegue con él
    en(Math.min(pos + Math.max(v, .5) * 1.3, BS[nB - 1]), st2);
    lug.x = st2.x; lug.z = st2.z; lug.dy = st2.y + .4 - 1 - Math.max(0, alto(st2.x, st2.z)); lug.az = yaw + .6;
    if (cam && dt > 0) seguir(dt, st.x, st.y, st.z);
    fase += v * dt * 6; if (fijo && fijo.f != null) fase = fijo.f;
    parp -= dt; if (parp <= 0) parp = entre(2.2, 4.8);
    const visto = !dino.parent || dino.parent.visible;
    // posición en el mundo: sobre el recorrido, más el desvío de cuando persigue la mariposa
    let oxT = 0, ozT = 0;
    if (modo === 'mariposa' && tm > 1.2 && tm < 5.1) { const ps = mpsi + (tm - 1.2) * 2.1, r = .35 + .17 * ss(1.2, 1.8, tm); oxT = mcx + Math.cos(ps) * r - st.x; ozT = mcz + Math.sin(ps) * r - st.z; }
    const ko = 1 - Math.exp(-dt * 7); ox += (oxT - ox) * ko; oz += (ozT - oz) * ko;
    const x = st.x + ox, z = st.z + oz, yT = Math.max(st.y, alto(x, z) + .02);
    if (yS === null || Math.abs(yT - yS) > 1.2) yS = yT; else yS += (yT - yS) * (1 - Math.exp(-dt * 16));
    if (!visto && !fijo) { dino.position.set(x, yS, z); yaw = st.h; return; }   // lejos de la cámara: solo avanza

    /* ---------- la pose ---------- */
    const w = Math.sin(t * 3.2);
    Q.lean = 0; Q.roll = 0; Q.cuY = .006 * Math.sin(t * 3.3); Q.hx = 0; Q.hy = 0; Q.hz = 0; Q.bIx = -.15; Q.bIy = 0; Q.bIz = .28; Q.bDx = -.15; Q.bDy = 0; Q.bDz = -.28; Q.pIx = 0; Q.pIz = 0; Q.pDx = 0; Q.pDz = 0;
    Q.c1x = .12; Q.c1y = .2 * w; Q.c2y = .22 * Math.sin(t * 3.2 - .8); Q.c3x = .25; Q.c3y = .28 * Math.sin(t * 3.2 - 1.6); Q.boca = 0; Q.feliz = 0;
    let salto = 0, ap = 0, gx = 0, gy = 0, gz = 0, yawT = yaw, cierra = parp < .12, bocaO = false, bocaG = false, mVis = false;
    const arriba = (k = 1, a = 1.6, w = 0) => { Q.bIx = Q.bDx = 0; Q.bIy = .95 * k; Q.bDy = -.95 * k; Q.bIz = .28 + (a - .28 + w * Math.sin(tm * 17)) * k; Q.bDz = -.28 - (a - .28 + w * Math.sin(tm * 17 + 1)) * k; };
    const adios = on => { Q.bDx = -.15 + .1 * on; Q.bDy = -1.0 * on; Q.bDz = -.28 - 1.25 * on + .38 * Math.sin(tm * 11) * on; };
    const colaFeliz = (f, a = .45) => { Q.c1x = .32; Q.c1y = a * Math.sin(tm * f); Q.c2y = a * Math.sin(tm * f - .8); Q.c3y = (a + .05) * Math.sin(tm * f - 1.6); };
    switch (modo) {
      case 'corre': {
        const k = clamp((fijo && fijo.v != null ? fijo.v : v) / 3.1, 0, 1.25), s1 = Math.sin(fase), a1 = Math.abs(s1);
        Q.lean = .16 * k; Q.roll = .07 * s1 * k; Q.hx = -.05 * k + .04 * Math.cos(fase * 2) * k; Q.hz = -.06 * s1 * k;
        Q.pIx = -.85 * s1 * k; Q.pDx = .85 * s1 * k; Q.bIx = -.2 + .55 * s1 * k; Q.bDx = -.2 - .55 * s1 * k; Q.bIz = .3; Q.bDz = -.3;
        Q.c1x = .1 + .1 * k; Q.c1y = .34 * Math.sin(fase) * Math.min(1, k + .3); Q.c2y = .36 * Math.sin(fase - .8) * Math.min(1, k + .3); Q.c3y = .42 * Math.sin(fase - 1.6) * Math.min(1, k + .3); Q.c3x = .3;
        salto = .085 * a1 * k; ap = -.3 * (a1 - .45) * k; Q.boca = sprint > 0 ? 1 : 0; yawT = st.h;
        break;
      }
      case 'saluda': {   // se voltea a la cámara, ladea la cabeza y saluda con la manita
        if (cam) { yawT = Math.atan2(cam.x - x, cam.z - z); mira(cam.x, cam.y, cam.z, x, yS, z); Q.hy *= .6; }
        const on = ss(.15, .5, tm) * ss(dur, dur - .35, tm);
        adios(on); Q.bIz = .28 + .2 * on; Q.bIx = -.15 + .2 * on;
        Q.hz = .2 * Math.sin(tm * 2.4) * on; Q.boca = on > .5 ? 1 : 0; Q.feliz = tm > 1.2 && tm < 2.1 ? 1 : 0;
        colaFeliz(15); salto = .045 * Math.abs(Math.sin(tm * 6.5)) * on;
        break;
      }
      case 'brinca': {   // tres brincos de alegría con los bracitos arriba; en el último da una vuelta
        if (tm < 2.4) {
          const k = Math.min(2, Math.floor(tm / .8)), u = (tm - k * .8) / .8, sube = 4 * u * (1 - u);
          salto = .5 * sube; ap = u < .14 ? (1 - u / .14) * (k ? .9 : .5) : 0;
          arriba(1, 1.65, .25);
          Q.pIx = Q.pDx = -.55 * sube; Q.boca = 1; Q.feliz = 1; Q.hx = -.15; colaFeliz(16);
          if (k === 2) gy = TAU * suave(clamp(u * 1.15, 0, 1));
        } else ap = .85 * ss(2.6, 2.42, tm);
        if (cam) yawT = Math.atan2(cam.x - x, cam.z - z);
        break;
      }
      case 'maroma': {   // se agacha, salta y da una maroma hacia adelante; cae y hace «¡ta-rán!»
        if (tm < .35) { ap = .9 * ss(0, .3, tm); Q.hx = .25; Q.bIx = Q.bDx = .6; }
        else if (tm < 1.15) { const u = (tm - .35) / .8; salto = .85 * 4 * u * (1 - u); gx = TAU * suave(u); Q.hx = .7; Q.pIx = Q.pDx = -1.15; Q.bIx = Q.bDx = -1.1; Q.bIz = .5; Q.bDz = -.5; Q.c1x = .7; Q.boca = 1; }
        else if (tm < 1.4) ap = .8 * (1 - (tm - 1.15) / .25);
        if (tm >= 1.3) { arriba(1, 1.55, .12); Q.boca = 1; Q.feliz = 1; Q.hz = .15 * Math.sin(tm * 5); colaFeliz(14); }
        yawT = st.h;
        break;
      }
      case 'carro': {   // se pone de lado y da una vuelta de carro hacia adelante, con brazos y patas abiertos
        yawT = tm < 1.9 ? st.h + PI / 2 * lc : st.h;
        if (tm < .4) { arriba(ss(0, .3, tm), 2.0); ap = .5 * ss(.1, .35, tm); }
        else if (tm < 1.4) { const u = tm - .4; gz = lc * TAU * suave(u); salto = .42 * Math.sin(PI * u); arriba(1, 2.1); Q.pIz = .6; Q.pDz = -.6; Q.boca = 1; }
        else { if (tm < 1.6) ap = .7 * (1 - (tm - 1.4) / .2); arriba(1, 1.6, .12); Q.boca = 1; Q.feliz = 1; colaFeliz(14); }
        break;
      }
      case 'rueda': {   // se hace bolita y rueda por el camino; se levanta mareado y contento
        const bo = ss(0, .3, tm) * ss(2.15, 1.9, tm);
        Q.hx = .75 * bo; Q.pIx = Q.pDx = -1.25 * bo; Q.bIx = Q.bDx = -1.2 * bo; Q.bIz = .45; Q.bDz = -.45; Q.c1x = .12 + .7 * bo; Q.c3x = .6; ap = .25 * bo;
        if (tm > .3 && tm < 1.9) gx = TAU * suave((tm - .3) / 1.6);
        if (tm >= 1.9) { const u = tm - 1.9, k = ss(1.9, 2.1, tm); salto = .28 * Math.sin(Math.min(1, u / .35) * PI); arriba(k, 1.5); Q.boca = 1; Q.feliz = 1; Q.hz = .3 * Math.sin(tm * 10) * ss(2.6, 2.2, tm); }
        yawT = st.h;
        break;
      }
      case 'sienta': {   // se sienta con las patitas para adelante, mira alrededor (o a la cámara) y bosteza
        const k = ss(0, .45, tm) * ss(dur, dur - .6, tm), bo = ss(2.5, 2.8, tm) * ss(3.7, 3.4, tm);
        Q.cuY = -.1 * k; Q.lean = -.2 * k; Q.pIx = Q.pDx = -1.35 * k; Q.c1x = .12 - .3 * k; Q.c3x = .25 + .2 * k; Q.bIx = Q.bDx = -.15 - .3 * k; Q.bIz = .22; Q.bDz = -.22;
        if (cam && (cam.x - x) ** 2 + (cam.z - z) ** 2 < 300) mira(cam.x, cam.y, cam.z, x, yS, z, k); else { Q.hy = .6 * Math.sin(tm * 1.3) * k; Q.hx = .05; }
        if (bo > 0) { Q.boca = 1; bocaG = true; cierra = cierra || bo > .5; Q.hx = -.3 * bo; Q.hy *= 1 - bo; Q.bIy = .95 * bo; Q.bDy = -.95 * bo; Q.bIz = .22 + 1.5 * bo; Q.bDz = -.22 - 1.5 * bo; }
        break;
      }
      case 'mira': {   // se detiene, mira a un lado y al otro, mueve la cola y da un brinquito
        const k = ss(0, .3, tm) * ss(dur, dur - .3, tm); Q.hy = .75 * Math.sin(tm * 2.3) * k; Q.hx = .12 * k; Q.hz = .1 * Math.sin(tm * 2.3 + 1) * k; colaFeliz(11, .35);
        if (tm > 2) salto = .14 * Math.sin(clamp((tm - 2) / .35, 0, 1) * PI);
        break;
      }
      case 'mariposa': {   // llega una mariposa: la mira, la persigue dando brinquitos en círculo y luego se despide
        const T0 = 1.2, T1 = 5.1; let bx, by, bz; mVis = tm < dur - .15;
        const gy0 = st.y, psE = mpsi + .9 + (T1 - T0) * 2.1;
        if (tm < T0) { const u = suave(tm / T0), a = mpsi + .9, cx = mcx + Math.cos(a) * .62, cz = mcz + Math.sin(a) * .62; bx = mex + (cx - mex) * u + .15 * Math.sin(tm * 7); by = mey + (gy0 + 1.05 - mey) * u + .1 * Math.sin(tm * 9); bz = mez + (cz - mez) * u; }
        else if (tm < T1) { const ps = mpsi + .9 + (tm - T0) * 2.1; bx = mcx + Math.cos(ps) * .62; bz = mcz + Math.sin(ps) * .62; by = gy0 + 1.05 + .2 * Math.sin(tm * 4.7); }
        else { const u = (tm - T1) / (dur - T1), cx = mcx + Math.cos(psE) * .62, cz = mcz + Math.sin(psE) * .62; bx = cx + msx * u * 5; by = gy0 + 1.05 + u * u * 3.5 + .15 * Math.sin(tm * 8); bz = cz + msz * u * 5; }
        const bh = Math.hypot(bx - mbx, bz - mbz) > 1e-4 ? Math.atan2(bx - mbx, bz - mbz) : bMa.userData.h || 0; mbx = bx; mbz = bz; bMa.userData.h = bh;
        // la mariposa va en la malla: su hueso se pone donde va, en las medidas de la malla
        const dx = (bx - x) / ESC, dyy = (by - yS) / ESC, dz = (bz - z) / ESC, cy = Math.cos(yaw), sy = Math.sin(yaw);
        bMa.position.set(dx * cy - dz * sy, dyy, dx * sy + dz * cy); bMa.rotation.set(.15 * Math.sin(t * 6), bh - yaw, 0); const fl = .25 + .95 * (.5 + .5 * Math.sin(t * 30)); bAI.rotation.z = fl; bAD.rotation.z = -fl;
        mira(bx, by, bz, x, yS, z);
        if (tm < T0) { bocaO = true; Q.boca = 1; Q.bIx = Q.bDx = -.4; colaFeliz(10, .3); }
        else if (tm < T1) { const ps = mpsi + (tm - T0) * 2.1; yawT = Math.atan2(-Math.sin(ps), Math.cos(ps)); salto = .2 * Math.abs(Math.sin(tm * 6.5)); arriba(1, 1.45, .3); Q.bIx = Q.bDx = -.35; Q.boca = 1; Q.pIx = -.5 * Math.sin(tm * 13); Q.pDx = -Q.pIx; colaFeliz(15); }
        else { const on = ss(T1 + .2, T1 + .5, tm) * ss(dur, dur - .3, tm); adios(on); Q.boca = 1; colaFeliz(12, .3); }
        break;
      }
    }
    if (!mVis) { bMa.position.set(...MC); bMa.scale.setScalar(1e-4); } else bMa.scale.setScalar(1.3 * (tm > dur - .5 ? Math.max(1e-4, (dur - .15 - tm) / .35) : 1));
    if (fijo && fijo.yaw != null) yawT = fijo.yaw;
    yaw += angdif(yawT, yaw) * (fijo ? 1 : 1 - Math.exp(-dt * (modo === 'corre' ? 9 : 7)));
    const kE = fijo ? 1 : 1 - Math.exp(-dt * 14); for (const k of KQ) C[k] += (Q[k] - C[k]) * kE;

    /* ---------- a los huesos ---------- */
    dino.position.set(x, yS + salto, z); dino.rotation.y = yaw;
    bRaiz.rotation.set(gx, gy, gz); v3.set(0, PC, 0).applyEuler(bRaiz.rotation); bRaiz.position.set(-v3.x, PC - v3.y, -v3.z);
    bRaiz.scale.set(1 + .12 * ap, 1 - .2 * ap, 1 + .12 * ap);
    bCu.position.y = CU0 + C.cuY; bCu.rotation.set(C.lean, 0, C.roll);
    bCa.rotation.set(C.hx - C.lean * .6, C.hy, C.hz);
    bBI.rotation.set(C.bIx, C.bIy, C.bIz); bBD.rotation.set(C.bDx, C.bDy, C.bDz);
    bPI.rotation.set(C.pIx - C.lean, 0, C.pIz); bPD.rotation.set(C.pDx - C.lean, 0, C.pDz);
    bC1.rotation.set(C.c1x, C.c1y, 0); bC2.rotation.set(0, C.c2y, 0); bC3.rotation.set(C.c3x, C.c3y, 0);
    if (C.feliz > .5) { bOI.scale.setScalar(1e-4); bOD.scale.setScalar(1e-4); bFe.scale.setScalar(1); }
    else { const ey = cierra ? .1 : 1; bOI.scale.set(1, ey, 1); bOD.scale.set(1, ey, 1); bFe.scale.setScalar(1e-4); }
    const ab = ss(.25, .75, C.boca); bSo.scale.setScalar(C.boca < .5 ? 1 : 1e-4);
    bAb.scale.set(Math.max(1e-4, ab * (bocaO ? .62 : 1)), Math.max(1e-4, ab * (bocaG ? 1.45 : bocaO ? 1.25 : 1)), Math.max(1e-4, ab));
  });

  // para probar desde la consola: ISLA.W.lugares.dino.api
  Object.defineProperty(lug, 'api', {
    enumerable: false, value: {
      get estado() { return { x: +dino.position.x.toFixed(2), y: +dino.position.y.toFixed(2), z: +dino.position.z.toFixed(2), yaw: +yaw.toFixed(2), modo, tm: +tm.toFixed(2), casilla: fin, v: +v.toFixed(2) }; },
      get pista() { return { x: st.x, y: st.y, z: st.z, h: st.h, f: st.f, o: st.o, fin, meta, plan: plan.length, libre: libre() }; },
      get buf() { const o = []; for (let i = Math.max(0, iB - 4); i < Math.min(nB, iB + 5); i++) o.push([i - iB, +BX[i].toFixed(2), +BZ[i].toFixed(2), +BO[i].toFixed(2), BF[i], +BS[i].toFixed(2)]); return o; },
      choca: (x, z, r) => ctx.choca(x, z, r),
      truco: n => { if (DUR[n]) empieza(n, typeof JG !== 'undefined' ? JG.cam.position : null); },
      quieto: q => { quieto = !!q; },
      fijo: (m, tt = 0, yw = null, vv = null, ff = null) => { fijo = m ? { modo: m, tm: tt, yaw: yw, v: vv, f: ff } : null; },
      arranca: id => { arranca(id); modo = 'corre'; tm = 0; yS = null; en(0, st); yaw = st.h; },
      avanza: d => { avanza(d); en(pos, st); yS = null; },
      dino
    }
  });
});
