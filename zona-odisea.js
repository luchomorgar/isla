'use strict';
/* La isla de la Odisea: el templo en lo alto, el caballo de Troya en su muelle, la cueva del cíclope,
   las sirenas, la nave griega que da vueltas, el remolino y la plaza del mosaico.
   Efectos que dispara el juego: 'caballo', 'ciclope' y 'tesoro' (este sirve en cualquier casilla de la isla grande). */
MUNDO.zona('odisea', ctx => {
  const { T, K, P, C, M, at, pon, siembra, tapiz, alto, lado, anim, rnd, rr, pick, PI, N, vivo, raiz, mix } = ctx, G = P.G;
  const esf = new T.SphereGeometry(1, 10, 7), esf2 = new T.SphereGeometry(1, 8, 5), esf3 = new T.SphereGeometry(1, 6, 4);
  // bolas aplastadas baratas: mientras más chicas, menos caras
  const B = (rx, ry, rz, c, o) => { const R = Math.max(rx, ry, rz), m = M(R < .3 ? esf3 : R < 1 ? esf2 : esf, c, o); m.scale.set(rx, ry, rz); return m; };
  const B3 = (rx, ry, rz, c, o) => { const m = M(esf3, c, o); m.scale.set(rx, ry, rz); return m; };
  const b = (r, c, o) => { const m = M(r < .17 ? esf3 : esf2, c, o); m.scale.setScalar(r); return m; };
  const caja = (w, h, d, c) => K.box(w, h, d, c, { sharp: 1 });
  const rot = (o, x, y, z) => { o.rotation.set(x || 0, y || 0, z || 0); return o; };
  const funde = g => MUNDO.fusionar(g);
  const sinSombra = g => { g.traverse(m => { m.castShadow = false; }); return g; };
  const MAR = '#fbf6ea', MAR2 = '#eadfc8', AZ = '#2f7fd6', AZ2 = '#1f5fae', ORO = '#ffc93d', BRO = '#c98f3c', TERRA = '#d9773f', ROJO = '#e8554e';
  const ROCA = '#e9d6ae', ROCA2 = '#d6bf92', ROCA3 = '#bfa67a', OLI = '#9db57a', OLI2 = '#7f9c62', TRON = '#8a7460', NEGRO = '#241a22';
  let s0 = 4711; const azar = () => (s0 = s0 * 16807 % 2147483647) / 2147483647, az = (a, c) => a + (c - a) * azar();   // azar de los efectos (no toca el de la isla)

  /* ---------- dónde está el camino ---------- */
  const cam = []; for (const e of Object.values(ctx.tab.E)) for (const p of e.pts) if (p.x > 40 && p.z > 20) cam.push(p.x, p.z);
  const dCam = (x, z) => { let d = 1e9; for (let i = 0; i < cam.length; i += 2) { const q = Math.hypot(x - cam[i], z - cam[i + 1]); if (q < d) d = q; } return d; };
  const nodo = f => N.find(n => n.x > 40 && n.z > 20 && f(n));
  const nCab = nodo(n => n.sub === 'caballo'), nCic = nodo(n => n.sub === 'ciclope');

  /* ---------- efectos: un reloj propio para cada uno ---------- */
  const activos = new Map();
  anim((t, dt) => { activos.forEach((e, k) => { e.t += dt; e.f(Math.min(1, e.t / e.dur), e.t, dt); if (e.t >= e.dur) { activos.delete(k); if (e.fin) e.fin(); } }); });
  const lanza = (k, dur, f, fin) => { const v = activos.get(k); if (v && v.fin) v.fin(); activos.set(k, { t: 0, dur, f, fin }); f(0, 0, 0); return dur; };
  const ss = (a, c, x) => { const k = Math.max(0, Math.min(1, (x - a) / (c - a))); return k * k * (3 - 2 * k); };

  // monedas y confeti que saltan (una sola malla para todos los efectos)
  const NM = 60, mon = new T.InstancedMesh(new T.CylinderGeometry(.24, .24, .08, 8), new T.MeshStandardMaterial({ color: '#ffffff', roughness: .32 }), NM), ps = Array.from({ length: NM }, () => ({ on: 0 })), o3 = new T.Object3D(), cl = new T.Color();
  mon.castShadow = false; mon.frustumCulled = false; mon.visible = false; vivo.add(mon);
  for (let i = 0; i < NM; i++) { o3.scale.setScalar(0); o3.updateMatrix(); mon.setMatrixAt(i, o3.matrix); mon.setColorAt(i, cl.set(ORO)); }
  let hayMon = false;
  function suelta(x, y, z, n, o = {}) {
    let k = 0;
    for (let i = 0; i < NM && k < n; i++) {
      const p = ps[i]; if (p.on > 0) continue; k++;
      const a = o.dir != null ? o.dir + az(-(o.abre ?? .6), o.abre ?? .6) : az(0, PI * 2), v = az(o.v0 ?? 1.5, o.v1 ?? 4.5);
      p.on = az(1.2, 1.8); p.x = x + az(-.25, .25); p.y = y + az(-.2, .2); p.z = z + az(-.25, .25); p.vx = Math.sin(a) * v; p.vz = Math.cos(a) * v; p.vy = az(o.up0 ?? 5, o.up1 ?? 9);
      p.suelo = o.suelo ?? y - 1; p.r = az(0, 6); p.w = az(5, 12); p.s = az(.8, 1.25);
      mon.setColorAt(i, cl.set(o.colores ? o.colores[Math.floor(azar() * o.colores.length)] : ORO));
    }
    mon.instanceColor.needsUpdate = true; hayMon = true; mon.visible = true;
  }
  anim((t, dt) => {
    if (!hayMon) return; let v = 0;
    for (let i = 0; i < NM; i++) {
      const p = ps[i]; if (p.on <= 0) continue;
      p.on -= dt; p.vy -= 17 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.suelo) { p.y = p.suelo; p.vy *= -.42; p.vx *= .6; p.vz *= .6; }
      o3.position.set(p.x, p.y, p.z); o3.rotation.set(p.r + t * p.w, p.r, t * p.w * .7); o3.scale.setScalar(p.on > 0 ? p.s * Math.min(1, p.on * 3) : 0); o3.updateMatrix(); mon.setMatrixAt(i, o3.matrix); if (p.on > 0) v++;
    }
    mon.instanceMatrix.needsUpdate = true; hayMon = v > 0; mon.visible = hayMon;
  });

  /* ---------- piezas griegas ---------- */
  const fustes = {};
  const fuste = (r0, r1, h) => { const k = r0 + ',' + r1 + ',' + h; if (!fustes[k]) { const q = new T.CylinderGeometry(r0, r1, h, 10, 1, true).toNonIndexed(); q.computeVertexNormals(); fustes[k] = q; } return fustes[k]; };
  // columna con estrías (caras planas), anillo azul y capitel
  const columna = (h = 4.2, c = MAR) => G(at(K.cyl(.52, .58, .24, MAR2), 0, .12, 0), at(M(fuste(.34, .42, h - .78), c), 0, .24 + (h - .78) / 2, 0), at(K.cyl(.4, .4, .14, AZ), 0, h - .5, 0), at(K.cyl(.6, .4, .28, c), 0, h - .34, 0), at(caja(1.16, .2, 1.16, MAR2), 0, h - .1, 0));
  const tambor = (r = .42, h = .7, c = MAR) => M(fuste(r, r, h), c);
  const rota = (h = 1.6) => { const g = G(at(K.cyl(.52, .58, .24, MAR2), 0, .12, 0), at(M(fuste(.4, .42, h), MAR), 0, .24 + h / 2, 0)); const t = tambor(.4, .5, MAR2); t.rotation.set(.35, 0, .3); g.add(at(t, .1, h + .42, .05)); return g; };
  const anfora = (s = 1, c = TERRA) => { const g = G(K.lathe([[0, 0], [.16, 0], [.3, .25], [.36, .6], [.3, .95], [.16, 1.15], [.14, 1.3], [.22, 1.42]], c), at(K.cyl(.365, .365, .1, NEGRO), 0, .62, 0)); for (const d of [1, -1]) g.add(at(caja(.1, .34, .08, c), d * .3, 1.12, 0)); g.scale.setScalar(s); return g; };
  const GL = { glow: 1.7, noShadow: 1 }, fuego = (s = 1) => { const g = G(at(B(.25, .27, .25, '#ff9f2e', GL), 0, .2, 0), at(K.cone(.17, .55, '#ffe9a8', GL), 0, .62, 0), at(rot(K.cone(.1, .34, '#ff9f2e', GL), 0, 0, .5), -.2, .5, 0), at(rot(K.cone(.1, .3, '#ff9f2e', GL), .5, 0, -.4), .18, .48, -.08)); g.scale.setScalar(s); return g; };
  const antorcha = () => G(at(K.cyl(.2, .26, .16, MAR2), 0, .08, 0), at(K.cyl(.1, .14, 1.8, BRO), 0, 1.05, 0), at(K.cyl(.44, .2, .34, BRO), 0, 2.08, 0), at(fuego(), 0, 2.12, 0));
  const llama = K.mat('#ff9f2e', { glow: 1.7, noShadow: 1 }), llama2 = K.mat('#ffe9a8', { glow: 1.7, noShadow: 1 });
  anim(t => { const k = 1.5 + .35 * Math.sin(t * 9) + .2 * Math.sin(t * 23.7); llama.emissiveIntensity = k; llama2.emissiveIntensity = k; });
  const olivo = (s = 1) => {
    const g = new T.Group(), t1 = K.cyl(.2, .32, 1.3, TRON), t2 = K.cyl(.14, .2, 1.0, TRON); t1.rotation.z = .22; t2.rotation.z = -.4;
    g.add(at(t1, .1, .62, 0), at(t2, .05, 1.55, 0), at(B(1.25, .85, 1.1, OLI), -.25, 2.35, 0), at(B(.9, .7, .85, OLI2), .75, 2.1, .3), at(B(.8, .62, .8, mix(OLI, '#ffffff', .15)), -.2, 2.85, -.3), at(B(.7, .55, .7, OLI2), -.9, 2.05, .35));
    g.scale.setScalar(s); g.rotation.y = rr(0, 6.28); return g;
  };
  const cipres = (h = 5.2) => { const r = Math.min(.62, .16 + h * .085); return G(at(K.cyl(.14, .18, .7, TRON), 0, .35, 0), at(B(r, h / 2, r, '#3f8f63'), 0, .5 + h / 2, 0), at(B(r * .68, h / 3, r * .68, '#4c9d6f'), r * .16, .5 + h * .68, .05)); };
  // espuma alrededor de una roca que sale del mar
  const espuma = (g, rx, rz, n = 8) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + rr(0, .5); g.add(at(rot(B(rr(.9, 1.5), .05, rr(.45, .75), '#ffffff'), 0, -a - PI / 2, 0), Math.cos(a) * rx, .03, Math.sin(a) * rz)); } return g; };
  const mata = (r = .7, c = OLI) => G(at(B(r * 1.2, r * .7, r, c), 0, r * .4, 0), at(B(r * .7, r * .5, r * .7, mix(c, '#ffffff', .14)), r * .7, r * .45, r * .25));
  const penya = (r = 1, c = ROCA2) => { const g = G(at(B(r * 1.25, r * .8, r, c), 0, r * .25, 0)); if (r > .6) g.add(at(B(r * .62, r * .5, r * .6, mix(c, '#000000', .07)), r * .9, r * .1, r * .35)); g.rotation.y = rr(0, 6.28); return g; };
  const oveja = () => {
    const g = G(at(B(.55, .5, .72, '#ffffff'), 0, .78, 0), at(b(.36, '#fbf7ee'), .2, 1.05, -.25), at(b(.34, '#fbf7ee'), -.22, 1.02, .2), at(B(.25, .28, .32, '#3b3340'), 0, .95, .78), at(b(.2, '#ffffff'), 0, 1.2, .62));
    for (const sx of [1, -1]) { g.add(at(caja(.13, .46, .13, '#3b3340'), sx * .28, .23, .4), at(caja(.13, .46, .13, '#3b3340'), sx * .28, .23, -.4), at(b(.055, '#ffffff'), sx * .13, 1.02, 1.04), at(B(.16, .07, .09, '#3b3340'), sx * .3, 1.05, .7)); }
    return g;
  };

  /* ---------- el templo: mira hacia +z; su piso queda en y = 0 ---------- */
  function templo() {
    const g = new T.Group(), W = 6.4, L = 8.4, zf = L / 2 - .65, H = 4.42;
    g.add(at(caja(W + 1.6, 3.2, L + 1.6, MAR2), 0, -2.34, 0), at(caja(W + 1.66, .26, L + 1.66, AZ), 0, -1.2, 0), at(caja(W + 1.7, .1, L + 1.7, ORO), 0, -1.02, 0), at(caja(W + 1.1, .37, L + 1.1, MAR), 0, -.555, 0), at(caja(W + .55, .37, L + .55, '#f3ead8'), 0, -.185, 0));
    for (let i = 0; i < 7; i++) { const h = 3.6 - i * .37; g.add(at(caja(4.3, h, .56, i % 2 ? MAR : '#f3ead8'), 0, -i * .37 - h / 2, L / 2 + .5 + i * .5)); }
    for (const s of [1, -1]) {
      g.add(at(caja(.9, 2.9, 3.9, MAR2), s * 2.6, -1.95, L / 2 + 2.2), at(caja(1.05, .2, 4.05, MAR), s * 2.6, -.42, L / 2 + 2.2), at(K.cyl(.5, .28, .4, BRO), s * 2.6, -.12, L / 2 + 3.5), at(fuego(1.25), s * 2.6, -.02, L / 2 + 3.5));
    }
    const col = (x, z) => g.add(at(columna(H), x, 0, z));
    for (const x of [-2.55, -.95, .95, 2.55]) { col(x, zf); col(x, -zf); }
    for (let i = 1; i < 5; i++) { const z = -zf + i * zf * 2 / 5; col(2.55, z); col(-2.55, z); }
    g.add(at(caja(6.2, .46, L - .2, MAR), 0, H + .23, 0), at(caja(6.1, .42, L - .3, AZ), 0, H + .67, 0), at(caja(6.9, .22, L + .5, MAR), 0, H + .99, 0));
    for (let i = 0; i < 7; i++) for (const s of [1, -1]) g.add(at(caja(.34, .42, .1, ORO), -2.55 + i * .85, H + .67, s * (L / 2 - .12)));
    for (let i = 0; i < 9; i++) for (const s of [1, -1]) g.add(at(caja(.1, .42, .34, ORO), s * 3.07, H + .67, -L / 2 + .55 + i * (L - 1.1) / 8));
    // frontones y techo
    const yT = H + 1.1, tri = (w, h, d) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); const q = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); q.translate(0, 0, -d / 2); return q; };
    g.add(at(M(tri(6.9, 1.8, L + .5), MAR), 0, yT, 0));
    for (const s of [1, -1]) {
      const losa = caja(4.0, .2, L + 1.0, TERRA); losa.rotation.z = -s * Math.atan2(1.8, 3.45); g.add(at(losa, s * 1.76, yT + .98, 0));
      g.add(at(M(tri(5.0, 1.3, .12), AZ), 0, yT + .16, s * (L / 2 + .26)), at(M(ctx.estrellaGeo(.42, .1), ORO), 0, yT + .62, s * (L / 2 + .36)), at(b(.3, ORO), 0, yT + 2.0, s * (L / 2 + .2)));
      for (const e of [1, -1]) g.add(at(b(.24, ORO), e * 3.4, yT + .18, s * (L / 2 + .2)));
    }
    g.add(at(caja(.3, .24, L + 1.0, '#c4622f'), 0, yT + 1.86, 0));
    // la cella con su puerta y el búho dorado
    g.add(at(caja(3.5, H, 4.6, '#f3ead6'), 0, H / 2, -1.2), at(caja(1.5, 2.8, .1, '#27324a'), 0, 1.4, 1.12), at(caja(1.8, .18, .14, ORO), 0, 2.9, 1.13), at(caja(.16, 2.9, .14, ORO), .85, 1.45, 1.13), at(caja(.16, 2.9, .14, ORO), -.85, 1.45, 1.13));
    const buho = G(at(caja(1.1, .5, 1.1, MAR2), 0, .25, 0), at(B(.5, .62, .46, ORO), 0, 1.1, 0), at(B(.48, .42, .44, ORO), 0, 1.85, .02), at(K.cone(.1, .22, BRO), 0, 1.8, .46));
    for (const s of [1, -1]) { buho.add(at(b(.17, '#ffffff'), s * .2, 1.92, .36), at(b(.085, NEGRO), s * .2, 1.92, .5), at(K.cone(.12, .3, ORO), s * .3, 2.3, 0), at(B(.14, .46, .32, BRO), s * .5, 1.1, 0)); }
    g.add(at(buho, 0, 0, 2.45));
    return g;
  }
  const TEM = { x: 78.6, z: 40.6, y: 4.1 };
  pon(templo(), TEM.x, TEM.z, 0, { y: TEM.y, ry: -PI / 2 });
  ctx.ocupa(TEM.x, TEM.z, 5.2); ctx.ocupa(TEM.x - 5.5, TEM.z, 3); ctx.ocupa(TEM.x + 4, TEM.z, 3.4);
  // cipreses de guardia y olivos del recinto (solo donde no tapan el camino)
  for (const [x, z, h] of [[73.2, 36.7, 5.4], [73.2, 44.5, 5.0], [83.2, 44.4, 4.6], [70.6, 37.6, 4.4]]) if (dCam(x, z) > 5) pon(cipres(h), x, z, .8);

  /* ---------- la plaza del mosaico, con la lira dorada y la pérgola ---------- */
  function mosaico() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), R = 256;
    x.fillStyle = '#efe6d2'; x.fillRect(0, 0, 512, 512); x.translate(R, R);
    const anillo = (r0, r1, f) => { x.fillStyle = f; x.beginPath(); x.arc(0, 0, r1, 0, 7); x.arc(0, 0, r0, 0, 7, true); x.fill('evenodd'); };
    anillo(222, 256, '#2f6fb5'); anillo(214, 222, '#ffc93d');
    x.strokeStyle = '#ffffff'; x.lineWidth = 6; x.lineCap = 'round';
    for (let i = 0; i < 24; i++) { x.save(); x.rotate(i / 24 * PI * 2); x.beginPath(); x.arc(0, -239, 8, PI * .1, PI * 1.5); x.stroke(); x.restore(); }
    for (let i = 0; i < 32; i++) { const a0 = i / 32 * PI * 2, a1 = (i + 1) / 32 * PI * 2, am = (a0 + a1) / 2; x.fillStyle = i % 2 ? '#d9773f' : '#2f7fd6'; x.beginPath(); x.moveTo(Math.cos(a0) * 210, Math.sin(a0) * 210); x.lineTo(Math.cos(a1) * 210, Math.sin(a1) * 210); x.lineTo(Math.cos(am) * 174, Math.sin(am) * 174); x.closePath(); x.fill(); }
    anillo(158, 166, '#2f6fb5');
    for (let k = 0; k < 2; k++) { x.fillStyle = k ? '#ffc93d' : '#2f6fb5'; x.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2 + k * PI / 8, q = i % 2 ? 50 : (k ? 112 : 148); x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fill(); }
    x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(0, 0, 38, 0, 7); x.fill(); x.fillStyle = '#d9773f'; x.beginPath(); x.arc(0, 0, 22, 0, 7); x.fill();
    x.setTransform(1, 0, 0, 1, 0, 0); x.strokeStyle = 'rgba(255,250,235,.4)'; x.lineWidth = 1.5; for (let i = 0; i <= 512; i += 13) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const PLA = { x: 67.3, z: 42.4, y: 2.05, r: 3.4 };
  {
    const g = new T.Group(), piso = new T.Mesh(new T.CircleGeometry(PLA.r - .12, 40).rotateX(-PI / 2), new T.MeshStandardMaterial({ map: mosaico(), roughness: .55 })); piso.receiveShadow = true;
    g.add(at(K.cyl(PLA.r, PLA.r + .1, 2.6, MAR2), 0, -1.3, 0), at(K.cyl(PLA.r + .55, PLA.r + .65, 2.3, '#dccfb4'), 0, -1.45, 0), at(piso, 0, .02, 0));
    // la lira dorada en su pedestal
    const lira = G(at(K.cyl(.55, .65, .5, MAR), 0, .25, 0), at(K.cyl(.42, .5, .3, MAR2), 0, .65, 0), at(B(.42, .3, .2, ORO), 0, 1.05, 0), at(rot(K.cyl(.06, .06, 1.0, ORO), 0, 0, PI / 2), 0, 2.2, 0));
    for (const s of [1, -1]) { lira.add(at(rot(B(.1, .62, .1, ORO), 0, 0, -s * .38), s * .42, 1.7, 0), at(b(.11, ORO), s * .56, 2.3, 0)); }
    for (let i = 0; i < 4; i++) lira.add(at(caja(.03, 1.05, .03, '#ffffff'), -.21 + i * .14, 1.7, 0));
    g.add(lira);
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; g.add(at(antorcha(), Math.sin(a) * (PLA.r - .5), 0, Math.cos(a) * (PLA.r - .5))); }
    for (const a of [0, PI]) { const bn = G(at(caja(1.8, .16, .6, MAR), 0, .5, 0), at(caja(.3, .42, .5, MAR2), .6, .21, 0), at(caja(.3, .42, .5, MAR2), -.6, .21, 0)); bn.rotation.y = a; g.add(at(bn, Math.sin(a) * 2.2, 0, Math.cos(a) * 2.2)); }
    pon(g, PLA.x, PLA.z, PLA.r + .8, { y: PLA.y });
    // pérgola con parra al sur de la plaza
    const pg = new T.Group();
    for (const x of [-2, 0, 2]) for (const z of [-1, 1]) pg.add(at(K.cyl(.13, .15, 2.4, MAR), x, 1.2, z), at(caja(.4, .14, .4, MAR2), x, 2.45, z));
    for (const z of [-1, 1]) pg.add(at(caja(4.8, .14, .2, '#b57a41'), 0, 2.58, z));
    for (let i = 0; i < 7; i++) pg.add(at(caja(.14, .1, 2.7, '#c98f52'), -2.1 + i * .7, 2.7, 0));
    for (let i = 0; i < 8; i++) pg.add(at(B(rr(.5, .8), .28, rr(.5, .8), pick(['#6fae5a', '#8cc46a', '#5a9c52'])), rr(-2.1, 2.1), 2.85, rr(-1.1, 1.1)));
    for (let i = 0; i < 5; i++) { const x = rr(-1.9, 1.9), z = rr(-.9, .9); pg.add(at(b(.16, '#8a4fb8'), x, 2.42, z), at(b(.13, '#9a5fc8'), x + .08, 2.24, z), at(b(.1, '#8a4fb8'), x, 2.1, z + .05)); }
    pg.add(at(anfora(1.1), 1.3, 0, .2), at(anfora(.8, '#e8a04f'), .7, 0, -.3));
    if (dCam(67.9, 46.7) > 2.7) pon(pg, 67.9, 46.7, 2.4, { ry: .12 });
  }
  ctx.ocupa(71.6, TEM.z, 2.6);
  siembra(5, [64, 85, 36.5, 46.5], 1.5, () => olivo(rr(1.2, 1.5)), { bio: [7], y0: 1, pend: .3, si: (x, z) => dCam(x, z) > 5.4 });

  /* ---------- el caballo de Troya en su muelle de piedra ---------- */
  const CAB = { x: 71.2, z: 25.3, y: 1.5 };
  let caballoMec, caballoTapa, caballoRaiz;
  {
    const m1 = '#cf9558', m2 = '#b57a41', m3 = '#8f5a2e', osc = '#6e4526', g = new T.Group();
    g.add(at(K.box(3.5, .5, 8.2, m3, { r: .2 }), 0, 1.35, 0));
    for (const sx of [1, -1]) for (const sz of [2.7, -2.7]) {
      g.add(at(rot(K.cyl(1.05, 1.05, .5, osc), 0, 0, PI / 2), sx * 2.0, 1.05, sz), at(rot(K.cyl(.4, .4, .58, ORO), 0, 0, PI / 2), sx * 2.0, 1.05, sz));
      for (let k = 0; k < 4; k++) g.add(at(rot(caja(.12, 1.8, .2, m1), k * PI / 4), sx * 2.27, 1.05, sz));
      g.add(at(K.box(.95, 1.5, 1.05, m1, { r: .15 }), sx * .95, 2.35, sz * .85), at(K.box(.9, 1.55, 1.0, m2, { r: .15 }), sx * .95, 3.8, sz * .85), at(caja(1.06, .3, 1.16, osc), sx * .95, 1.74, sz * .85));
    }
    for (let i = 0; i < 6; i++) g.add(at(K.box(3.0, 2.9, 1.1, i % 2 ? m2 : m1, { r: .22 }), 0, 5.75, -2.65 + i * 1.06));
    g.add(at(B(1.42, 1.36, 1.0, m2), 0, 5.75, -3.2), at(B(1.42, 1.36, 1.0, m1), 0, 5.75, 3.2));
    for (const z of [-1.59, 1.59]) g.add(at(K.box(3.08, 2.98, .16, osc, { r: .22 }), 0, 5.75, z));
    // cuello y cabeza
    const cu = new T.Group(); cu.position.set(0, 6.5, 2.7); cu.rotation.x = .5;
    for (let i = 0; i < 3; i++) cu.add(at(K.box(1.7 - i * .1, 1.3, 1.9 - i * .1, i % 2 ? m2 : m1, { r: .2 }), 0, .65 + i * 1.2, 0));
    for (let i = 0; i < 6; i++) cu.add(at(caja(.34, .7, .6, i % 2 ? '#ffffff' : AZ), 0, .5 + i * .6, -1.1));
    const ca = new T.Group(); ca.position.set(0, 4.0, .1); ca.rotation.x = -.12;
    ca.add(at(K.box(1.5, 1.55, 3.0, m2, { r: .25 }), 0, 0, .8), at(K.box(1.56, .5, 1.3, m1, { r: .3 }), 0, -.2, 1.75), at(caja(1.6, .16, 1.9, osc), 0, .2, .9), at(caja(.36, .7, .6, AZ), 0, 1.05, -.2), at(caja(.36, .6, .6, '#ffffff'), 0, 1.0, .4));
    for (const s of [1, -1]) ca.add(at(b(.27, '#ffffff'), s * .72, .32, .35), at(b(.14, NEGRO), s * .9, .32, .42), at(b(.1, osc), s * .42, .1, 2.3), at(K.cone(.26, .75, m3), s * .5, 1.05, -.5));
    cu.add(ca); g.add(cu);
    g.add(at(rot(B(.38, 1.3, .38, AZ), -.45), 0, 5.3, -3.95), at(b(.34, '#ffffff'), 0, 4.2, -4.4));
    for (const z of [-2.1, 0, 2.1]) g.add(at(rot(K.cyl(.62, .62, .14, ORO), 0, 0, PI / 2), 1.54, 5.9, z), at(rot(K.cyl(.3, .3, .2, AZ), 0, 0, PI / 2), 1.56, 5.9, z));
    for (const z of [-2.3, 2.3]) g.add(at(rot(K.cyl(.5, .5, .14, ORO), 0, 0, PI / 2), -1.54, 5.9, z));
    g.add(at(caja(.1, 1.7, 2.0, '#1b1420'), -1.49, 5.75, 0));
    const tapa = G(at(K.box(.18, 1.8, 2.1, m3, { r: .12 }), 0, .9, 0), at(caja(.22, .14, 2.14, osc), 0, .35, 0), at(caja(.22, .14, 2.14, osc), 0, 1.45, 0), at(b(.13, ORO), -.12, 1.5, 0));
    caballoMec = new T.Group(); caballoMec.add(funde(g)); caballoTapa = new T.Group(); caballoTapa.position.set(-1.6, 4.86, 0); caballoTapa.add(funde(tapa)); caballoMec.add(caballoTapa);
    caballoRaiz = new T.Group(); caballoRaiz.add(caballoMec); pon(caballoRaiz, CAB.x, CAB.z, 0, { vivo: 1, y: CAB.y, ry: PI / 2 });
    // el muelle
    const mu = G(at(caja(5.6, 3.4, 10.8, MAR2), 0, -1.7, 0), at(caja(5.9, .3, 11.1, MAR), 0, -.15, 0));
    for (const z of [-5, 5]) for (const x of [-2.5, 2.5]) mu.add(at(K.cyl(.26, .3, .7, BRO), x, .35, z));
    mu.add(at(anfora(1.2), 2.2, 0, -4.2), at(anfora(.9, '#e8a04f'), 2.3, 0, -3.3), at(anfora(1.0), -2.3, 0, 4.4));
    pon(mu, CAB.x, CAB.z, 5.5, { y: CAB.y, ry: PI / 2 });
    for (let i = 0; i < 7; i++) { const a = rr(0, 6.28), d = rr(5.6, 7.4), x = CAB.x + Math.cos(a) * d * 1.1, z = CAB.z + Math.sin(a) * d * .62; if (alto(x, z) < .9 && dCam(x, z) > 3) pon(penya(rr(.7, 1.3)), x, z, 0, { y: Math.max(-.3, alto(x, z)) }); }
  }
  const pv = new T.Vector3();
  ctx.efecto('caballo', () => lanza('caballo', 3.2, (k, t) => {
    const abre = ss(.25, .7, t) * (1 - ss(2.6, 3.1, t)), temblor = (1 - ss(1.8, 3.0, t)) * (.3 + .7 * ss(0, .3, t));
    caballoTapa.rotation.z = abre * 1.75 + (t > .7 && t < 1.2 ? Math.sin((t - .7) * 18) * .12 * (1.2 - t) * 2 : 0);
    caballoMec.rotation.z = Math.sin(t * 13) * .035 * temblor; caballoMec.rotation.x = Math.sin(t * 9.5) * .02 * temblor; caballoMec.position.y = Math.abs(Math.sin(t * 13)) * .08 * temblor;
    const fase = Math.floor(t / .28);
    if (t > .7 && t < 2.3 && fase !== caballoMec.userData.fase) { caballoMec.userData.fase = fase; pv.set(-2.2, 5.6, 0); caballoRaiz.localToWorld(pv); suelta(pv.x, pv.y, pv.z, 9, { dir: 0, abre: .7, v0: 2.5, v1: 6, up0: 3, up1: 7.5, suelo: nCab.y + .3, colores: [ORO, ORO, ORO, '#ffe27a', ROJO, AZ, '#ffffff', '#7bd389'] }); }
  }, () => { caballoTapa.rotation.z = 0; caballoMec.rotation.set(0, 0, 0); caballoMec.position.y = 0; caballoMec.userData.fase = -1; }));

  /* ---------- la cueva del cíclope ---------- */
  const CUE = { x: 94.4, z: 34.6, piso: 3.4 }; CUE.ry = Math.atan2(nCic.x - CUE.x, nCic.z - CUE.z);
  let cic, cicBrazos, cicBoca, ojo, iris;
  {
    const g = new T.Group(), F = CUE.piso, negro = new T.MeshBasicMaterial({ color: '#150f1c' });
    g.add(at(B(4.2, 6.5, 3.8, ROCA), 0, 4.2, 0), at(B(2.7, 4.8, 2.6, ROCA2), 3.1, 2.8, .3), at(B(2.3, 3.2, 2.2, ROCA3), 4.9, 1.0, -.7), at(B(2.5, 3.6, 2.3, ROCA2), -1.5, 5.6, -1.7), at(B(3.2, 2.6, 2.6, ROCA3), .8, .9, -3.3), at(B(1.7, 2.0, 1.6, ROCA), .5, 10.2, -.5), at(B(2.0, 1.5, 1.8, ROCA3), -3.3, 2.4, 2.3), at(B(1.5, 1.2, 1.4, ROCA2), 3.4, 2.2, 2.9), at(B(1.7, 2.6, 1.6, ROCA2), 3.7, F + 1.6, 2.5), at(B(1.3, 2.0, 1.3, ROCA2), -3.2, F + 2.3, 2.3), at(B(2.7, 1.3, 1.6, ROCA), 0, F + 6.5, 2.7), at(B(1.2, .9, 1.1, ROCA3), 2.6, F + 5.6, 2.9), at(B(1.1, .8, 1.0, ROCA3), -2.5, F + 5.4, 2.9));
    const hoyo = new T.Mesh(esf, negro); hoyo.scale.set(2.5, 2.95, .9); hoyo.castShadow = false; g.add(at(hoyo, 0, F + 2.4, 3.15));
    for (let i = 0; i < 9; i++) { const a = -PI * .08 + i / 8 * PI * 1.16, p = K.box(1.3, 1.05, 1.2, i % 2 ? '#f1e3c2' : '#dcc79f', { r: .3 }); p.rotation.z = a - PI / 2; g.add(at(p, Math.cos(a) * 2.95, F + 2.35 + Math.sin(a) * 3.35, 3.45)); }
    for (let i = 0; i < 5; i++) { const x = -1.5 + i * .75; g.add(at(rot(K.cone(.24, .7 + (i % 2) * .3, '#fbf3df'), PI), x, F + 5.1 - Math.abs(x) * .5 - (i % 2) * .1, 3.85)); }
    for (const s of [1, -1]) g.add(at(K.cone(.3, .8, '#fbf3df'), s * 1.9, F + .3, 3.9));
    g.add(at(caja(4.2, .3, 1.8, '#dccfb4'), 0, F - .1, 4.3), at(caja(2.6, .3, 1.4, MAR2), .4, F - .28, 5.5));
    g.add(at(cipres(2.6), 1.1, 11.4, -.6), at(mata(.7, '#8aa35a'), -.4, 11.6, -.2), at(mata(.8, '#8aa35a'), 3.4, 7.0, .2), at(mata(.6, '#a9bf8a'), -2.4, 8.6, -1.2));
    pon(g, CUE.x, CUE.z, 0, { y: 0, ry: CUE.ry }); ctx.ocupa(CUE.x, CUE.z, 4.6);
    // el ojo que acecha en lo oscuro
    const og = G(at(B(.7, .7, .22, '#ffffff'), 0, 0, 0), at(B(.4, .4, .12, '#ffb300'), 0, 0, .16), at(B(.19, .26, .08, '#150f1c'), 0, 0, .26));
    ojo = new T.Group(); const of = funde(og); of.traverse(m => { if (m.isMesh) { m.material = new T.MeshBasicMaterial({ vertexColors: true }); m.castShadow = false; } }); ojo.add(of);
    // el cíclope (pies en y = 0, mira hacia +z): piel tostada, barba oscura, túnica de oveja, como en el minijuego
    const piel = '#eaa77c', piel2 = '#d98d63', pelo = '#3d2618', lana = '#f3ead6', cuero = '#7a4a2a', cu = new T.Group();
    cu.add(at(B(2.0, 2.2, 1.7, lana), 0, 2.4, 0), at(B(2.04, .32, 1.74, cuero), 0, 1.55, 0), at(B(.36, .28, .14, '#e0b33a'), 0, 1.55, 1.74), at(B(2.08, .95, 1.78, cuero), 0, .95, 0), at(B(1.75, 1.55, 1.55, piel), 0, 4.9, .1));
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; cu.add(at(rot(K.cone(.42, .8, '#5e3820'), PI), Math.sin(a) * 1.65, .3, Math.cos(a) * 1.4)); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; cu.add(at(b(.42, lana), Math.sin(a) * 1.55, 3.55, Math.cos(a) * 1.15)); }
    cu.add(at(B(1.8, .85, 1.6, pelo), 0, 5.85, -.12), at(B(1.45, 1.15, .75, pelo), 0, 3.85, 1.0));
    cu.add(at(B(.85, .85, .35, '#ffffff'), 0, 5.1, 1.4), at(B(.48, .48, .2, '#ffb300'), 0, 5.1, 1.68), at(B(.23, .3, .1, NEGRO), 0, 5.1, 1.84), at(b(.09, '#ffffff'), .15, 5.32, 1.92));
    for (const s of [1, -1]) { cu.add(at(rot(K.box(1.15, .34, .5, pelo, { r: .4 }), 0, 0, -s * .34), s * .52, 6.02, 1.28), at(B(.3, .45, .3, piel2), s * 1.72, 4.95, 0), at(rot(B(.5, .17, .2, pelo), 0, 0, s * .3), s * .36, 4.36, 1.62), at(B(.5, .34, .62, piel2), s * .8, .16, .5)); }
    cu.add(at(b(.32, '#d9775a'), 0, 4.66, 1.64));
    const br = new T.Group();
    for (const s of [1, -1]) br.add(at(rot(B(.58, 1.6, .58, piel), 0, 0, s * .34), s * 1.95, 1.7, 0), at(B(.72, .66, .72, piel2), s * 1.45, 3.5, .1));
    br.add(at(B(1.5, 1.3, 1.4, '#7f8898'), 0, 4.75, .1), at(B(.7, .6, .7, '#69717f'), .9, 5.3, .5), at(B(.6, .5, .6, '#9aa3b2'), -.8, 4.3, .9));
    cic = new T.Group(); cic.add(funde(cu)); cicBrazos = new T.Group(); cicBrazos.position.set(0, 3.5, 0); cicBrazos.add(funde(br)); cic.add(cicBrazos);
    cicBoca = new T.Group(); cicBoca.add(sinSombra(funde(G(B(.62, .34, .2, '#4a1524'), at(B(.4, .16, .14, '#ff7a8a'), 0, -.14, .1))))); cic.add(at(cicBoca, 0, 4.0, 1.78));
    cic.scale.setScalar(.8); cic.visible = false;
    const raizC = new T.Group(); raizC.position.set(CUE.x, 0, CUE.z); raizC.rotation.y = CUE.ry; raizC.add(cic, at(ojo, 0, CUE.piso + 3.1, 4.1)); vivo.add(raizC);
    iris = of;
    anim(t => {
      if (!ojo.visible) return; const p = (t * .37) % 1, parp = p > .94 ? Math.abs(Math.cos((p - .94) / .06 * PI)) : 1;
      ojo.scale.set(1, .08 + .92 * parp, 1); ojo.rotation.y = Math.sin(t * .6) * .35; ojo.position.x = Math.sin(t * .6) * .5;
    });
    // letrero y ovejas del cíclope
    const q = lado(nCic, 3.2, 1); pon(P.letrero('¡POLIFEMO!', '#b57a41', '#fff2c4'), q.x, q.z, .6, { ry: q.ang });
    siembra(3, [84.5, 92.5, 40, 51], .9, () => { const o = oveja(); o.rotation.y = rr(0, 6.28); return o; }, { y0: 1.4, pend: .3, si: (x, z) => dCam(x, z) > 2.9 && dCam(x, z) < 6 });
  }
  ctx.efecto('ciclope', () => lanza('ciclope', 3.3, (k, t) => {
    const sale = ss(0, .55, t) * (1 - ss(2.7, 3.25, t)), sube = ss(.5, 1.05, t) * (1 - ss(2.15, 2.4, t)), ruge = ss(1.0, 1.25, t) * (1 - ss(2.0, 2.2, t)), golpe = ss(2.15, 2.4, t) * (1 - ss(2.6, 2.9, t));
    cic.visible = true; ojo.visible = false;
    cic.position.set(Math.sin(t * 31) * .05 * ruge, CUE.piso + Math.abs(Math.sin(t * 6.5)) * .12 * sale, -.9 + sale * 6.0);
    cic.rotation.x = -.12 * sube + .22 * golpe; cic.rotation.z = Math.sin(t * 27) * .05 * ruge;
    cicBrazos.rotation.x = 1.15 - 1.3 * sube + .95 * golpe + Math.sin(t * 30) * .05 * ruge;
    cicBoca.scale.set(1 + .45 * ruge, .4 + 1.6 * ruge, 1);
  }, () => { cic.visible = false; ojo.visible = true; }));

  /* ---------- el cofre del tesoro: sale junto a la casilla que sea ---------- */
  let cofre, cofreTapa, cofreLuz;
  {
    const ba = G(at(K.box(1.5, .8, 1.0, '#a8663c', { r: .12 }), 0, .4, 0), at(caja(1.56, .12, 1.06, ORO), 0, .74, 0), at(caja(1.3, .06, .82, '#ffd43b'), 0, .79, 0), at(K.box(.26, .32, .12, ORO, { r: .2 }), 0, .56, .52));
    for (const s of [1, -1]) ba.add(at(caja(.16, .84, 1.06, ORO), s * .52, .4, 0)); for (let i = 0; i < 5; i++) ba.add(at(b(.15, ORO), -.45 + i * .22, .86, (i % 2) * .2 - .1));
    const ta = G(at(rot(K.cyl(.5, .5, 1.5, '#b9743f'), 0, 0, PI / 2), 0, 0, .5)); for (const s of [1, -1]) ta.add(at(rot(K.cyl(.53, .53, .16, ORO), 0, 0, PI / 2), s * .52, 0, .5));
    cofre = new T.Group(); cofre.add(funde(ba)); cofreTapa = new T.Group(); cofreTapa.position.set(0, .8, -.5); cofreTapa.add(funde(ta)); cofre.add(cofreTapa);
    cofreLuz = new T.Mesh(new T.ConeGeometry(1.1, 3.0, 12, 1, true), new T.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: .4, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false }));
    cofreLuz.rotation.x = PI; cofreLuz.position.y = 2.2; cofre.add(cofreLuz); cofre.visible = false; vivo.add(cofre);
  }
  ctx.efecto('tesoro', n => {
    let q = null; for (const s of [1, -1]) { const p = lado(n, 2.75, s); p.dif = Math.abs(p.y - n.y); if (!q || p.dif < q.dif) q = p; }
    if (q.dif > .9) { const fx = Math.sin(n.dir), fz = Math.cos(n.dir); q = { x: n.x - fx * 2.7, z: n.z - fz * 2.7, y: alto(n.x - fx * 2.7, n.z - fz * 2.7), ang: n.dir }; }
    const y0 = Math.max(q.y, n.y - .4), S = 1.45; cofre.rotation.y = q.ang; cofre.userData.f = -1;
    return lanza('tesoro', 3.2, (k, t) => {
      const sube = ss(0, .5, t) * (1 - ss(2.75, 3.2, t)), abre = ss(.5, .9, t) * (1 - ss(2.4, 2.75, t));
      cofre.visible = true; cofre.scale.setScalar(S * (.6 + .4 * sube)); cofre.position.set(q.x, y0 - 1.5 * S * (1 - sube) + Math.abs(Math.sin(t * 11)) * .1 * (1 - abre) * sube, q.z);
      cofre.rotation.z = Math.sin(t * 22) * .05 * sube * (1 - abre); cofreTapa.rotation.x = -1.95 * abre - (t > .9 && t < 1.3 ? Math.sin((t - .9) * 16) * .1 : 0);
      cofreLuz.scale.set(abre, .3 + .7 * abre, abre); cofreLuz.material.opacity = .42 * abre * (.85 + .15 * Math.sin(t * 14)); cofreLuz.visible = abre > .02;
      const f = Math.floor(t / .22); if (t > .85 && t < 2.3 && f !== cofre.userData.f) { cofre.userData.f = f; suelta(q.x, y0 + 1.3, q.z, 6, { v0: .8, v1: 2.6, up0: 6, up1: 9.5, suelo: y0 + .15, colores: [ORO, ORO, '#ffe27a', ORO] }); }
    }, () => { cofre.visible = false; });
  });

  /* ---------- las sirenas en su roca ---------- */
  function sirena(piel, pelo, cola, top) {
    const g = new T.Group(), cola2 = mix(cola, '#ffffff', .32);
    g.add(at(B(.55, .5, .6, cola), 0, .45, 0), at(rot(B(.42, .4, .75, cola), 0, .5), .5, .36, .55), at(rot(B(.32, .3, .65, cola), 0, 1.1), 1.1, .3, .95), at(rot(B(.22, .2, .5, cola), 0, 1.5, .4), 1.75, .42, 1.05));
    for (const s of [1, -1]) g.add(at(rot(B(.14, .44, .32, cola2), s * .55, 0, -.5), 2.2, .78, 1.05 + s * .24));
    g.add(at(B(.42, .58, .36, piel), 0, 1.25, 0), at(B(.45, .26, .39, top), 0, 1.38, .02), at(B(.5, .5, .48, piel), 0, 2.2, .02));
    g.add(at(B(.56, .43, .53, pelo), 0, 2.42, -.08), at(B(.52, .98, .34, pelo), 0, 1.72, -.36), at(B(.22, .62, .22, pelo), .44, 1.72, -.08), at(B(.22, .62, .22, pelo), -.44, 1.72, -.08));
    for (const s of [1, -1]) g.add(at(b(.075, NEGRO), s * .19, 2.24, .47), at(b(.07, '#ff9a9a'), s * .32, 2.08, .4));
    g.add(at(B(.1, .05, .05, ROJO), 0, 2.04, .48), at(rot(B(.13, .5, .13, piel), 0, 0, -.9), .64, 1.78, .05), at(b(.15, piel), 1.0, 2.14, .05), at(rot(B(.13, .44, .13, piel), -.7, 0, .5), -.5, 1.15, .28), at(b(.15, '#ffd43b'), .32, 2.74, .2));
    return g;
  }
  {
    const SX = 74, SZ = 60.6, roca = '#8fa3b8', roca2 = '#7b8fa6';
    const r = G(at(B(3.5, 2.5, 2.9, roca), 0, .1, 0), at(B(2.0, 1.6, 1.8, roca2), 2.6, 0, 1.2), at(B(1.7, 1.4, 1.6, roca2), -2.7, -.1, -.8), at(B(1.9, .5, 1.6, '#6fbf8a'), -.2, 2.3, 0)); espuma(r, 4.3, 3.6, 9);
    r.add(at(b(.22, '#ff8fb1'), 1.9, 1.7, 1.4), at(b(.18, '#ffd43b'), -1.6, 2.0, 1.2), at(K.cone(.2, .4, '#fff2c4'), 2.4, 1.35, .2));
    { const fr = funde(sinSombra(r)); fr.position.set(SX, 0, SZ); raiz.add(fr); }      // lejos del camino: una sola malla
    const datos = [[-1.5, 1.85, .7, 3.64, '#f2c9a0', '#e8554e', '#2fb8a6', '#ffd43b'], [.3, 2.5, -.2, 2.94, '#c98f5e', '#7a4fc0', '#ff7fa8', '#fff2c4'], [2.0, 1.45, .9, 2.24, '#f6d7b0', '#27a3c9', '#8a5fe0', '#ff9f2e']];
    datos.forEach((d, i) => {
      const f = funde(sirena(d[4], d[5], d[6], d[7])), h = new T.Group(); h.add(f); h.position.set(SX + d[0], d[1], SZ + d[2]); h.rotation.y = d[3]; h.scale.setScalar(1.05); h.traverse(m => { m.castShadow = false; }); vivo.add(h);
      anim(t => { h.rotation.z = Math.sin(t * 1.3 + i * 2.1) * .09; h.rotation.y = d[3] + Math.sin(t * .7 + i) * .22; h.position.y = d[1] + Math.sin(t * 1.3 + i * 2.1) * .04; });
    });
  }

  /* ---------- la nave griega que rodea la isla ---------- */
  {
    const mad = '#b57a41', mad2 = '#8f5a2e', g = new T.Group();
    g.add(at(B(1.8, 1.5, 7.0, mad), 0, 0, 0), at(B(1.86, .4, 6.95, AZ), 0, .8, 0), at(caja(2.5, .16, 10.2, '#e3c08a'), 0, 1.28, -.2));
    for (const s of [1, -1]) {
      g.add(at(caja(.2, .5, 9.4, mad2), s * 1.3, 1.5, -.2));
      for (let i = 0; i < 5; i++) g.add(at(rot(K.cyl(.42, .42, .1, [ORO, ROJO, '#ffffff', AZ, ORO][i]), 0, 0, PI / 2), s * 1.44, 1.52, -3.4 + i * 1.6), at(b(.26, BRO), s * .85, 1.75, -2.6 + i * 1.6), at(caja(.08, .24, .3, ROJO), s * .85, 2.05, -2.6 + i * 1.6));
      g.add(at(rot(B(.5, .5, .1, '#ffffff'), 0, s * .32), s * .98, .95, 4.6), at(rot(B(.27, .27, .07, AZ2), 0, s * .32), s * 1.04, .95, 4.66), at(b(.12, NEGRO), s * 1.1, .95, 4.72));
    }
    g.add(at(rot(K.box(.6, 2.3, .75, mad2, { r: .3 }), .5), 0, 2.0, 6.3), at(rot(K.box(.5, 1.5, .6, mad2, { r: .3 }), -.25), 0, 3.5, 6.75), at(b(.32, ORO), 0, 4.35, 6.6), at(rot(K.cone(.42, 2.2, BRO), PI / 2), 0, .3, 7.7));
    g.add(at(rot(K.box(.6, 2.7, .75, mad2, { r: .3 }), -.5), 0, 2.2, -6.3), at(rot(K.box(.5, 1.5, .6, mad2, { r: .3 }), .95), 0, 3.75, -6.3), at(b(.3, ORO), 0, 4.2, -5.6));
    g.add(at(K.cyl(.14, .18, 7.4, mad2), 0, 5.0, .3), at(rot(K.cyl(.1, .1, 6.2, mad2), 0, 0, PI / 2), 0, 7.7, .3), at(b(.18, ORO), 0, 8.8, .3), at(caja(1.0, .42, .06, AZ), .55, 8.4, .3));
    for (let i = 0; i < 5; i++) g.add(at(K.box(1.16, 4.3, .22, i % 2 ? ROJO : '#fffaf0', { r: .3 }), -2.32 + i * 1.16, 5.45, .55 + .32 * (1 - Math.pow((i - 2) / 2, 2))));
    g.add(at(rot(K.cyl(.72, .72, .1, ORO), PI / 2), 0, 5.6, 1.0), at(B(1.7, .03, 2.6, '#ffffff'), 0, .03, -7.9), at(B(.9, .03, 3.6, '#ffffff'), 1.7, .03, -3), at(B(.9, .03, 3.6, '#ffffff'), -1.7, .03, -3));
    const nave = new T.Group(), casco = funde(g); nave.add(casco);
    const rem = new T.Group(); for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const z = -3.6 + i * 1.4; rem.add(at(rot(caja(3.3, .09, .09, '#e3c08a'), 0, 0, -s * .44), s * 2.85, .65, z), at(caja(.55, .05, .3, '#fffaf0'), s * 4.4, -.07, z)); }
    const remos = new T.Group(); remos.add(sinSombra(funde(rem))); nave.add(remos);      // las dos bandas reman a la vez: una sola malla
    nave.scale.setScalar(.9); vivo.add(nave);
    const CX = 77, CZ = 40, pts = [], pol = (r, gr) => new T.Vector3(CX + Math.cos(gr * PI / 180) * r, 0, CZ + Math.sin(gr * PI / 180) * r);
    for (let a = 92; a >= -70; a -= 18) pts.push(pol(28.5, a)); pts.push(pol(36.5, -85));
    for (let a = -70; a <= 92; a += 18) pts.push(pol(44, a)); pts.push(pol(36.5, 105));
    const ruta = new T.CatmullRomCurve3(pts, true, 'centripetal'), largo = ruta.getLength(), p = new T.Vector3(), tg = new T.Vector3();
    anim(t => {
      const u = (t * 2.3 / largo + .08) % 1; ruta.getPointAt(u, p); ruta.getTangentAt(u, tg);
      nave.position.set(p.x, -.15 + Math.sin(t * 1.1) * .12, p.z); nave.rotation.set(Math.sin(t * .9) * .025, Math.atan2(tg.x, tg.z), Math.sin(t * 1.3) * .035);
      remos.position.set(0, Math.sin(t * 2.4) * .17, Math.cos(t * 2.4) * .45);
    });
  }

  /* ---------- el remolino, con un barril que no logra salir ---------- */
  {
    const RX = 94.5, RZ = 53.5, RR = 4.6, mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 } }]),
      vertexShader: `#include <common>
#include <fog_pars_vertex>
varying vec2 vP;
void main(){ vP = position.xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float t; varying vec2 vP;
#include <common>
#include <fog_pars_fragment>
void main(){
  float r = length(vP), a = atan(vP.y, vP.x);
  float s = sin(a * 3. - r * 7.5 - t * 1.7) * .5 + .5, s2 = sin(a * 5. - r * 12. - t * 2.4) * .5 + .5;
  vec3 c = mix(vec3(.08, .42, .76), vec3(.3, .76, .93), smoothstep(.15, 1., r));
  float espuma = smoothstep(.6, .95, s) * (.5 + .5 * s2) * smoothstep(.06, .3, r);
  c = mix(c, vec3(1.), espuma * .92); c = mix(c, vec3(.03, .17, .42), smoothstep(.24, .0, r));
  gl_FragColor = vec4(c, smoothstep(1., .7, r) * (.78 + .22 * espuma));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
    });
    const d = new T.Mesh(new T.CircleGeometry(1, 48).rotateX(-PI / 2), mat); d.scale.set(RR, 1, RR); d.position.set(RX, .07, RZ); d.renderOrder = 2; vivo.add(d);
    const ba = new T.Group(); ba.add(sinSombra(funde(P.barril('#b57a41')))); vivo.add(ba);
    anim(t => { mat.uniforms.t.value = t; const k = (t * .07) % 1, r = RR * (.82 - .62 * k), a = t * (.9 + k * 2.2); ba.position.set(RX + Math.cos(a) * r, -.15 + Math.sin(t * 3) * .05, RZ + Math.sin(a) * r); ba.rotation.set(1.2, a, .3); ba.scale.setScalar(.9 * Math.min(1, k * 8, (1 - k) * 6)); });
  }

  /* ---------- ruinas en un peñón frente a la costa norte ---------- */
  {
    const g = G(at(B(3.6, 2.2, 3.0, ROCA2), 0, .2, 0), at(B(2.2, 1.5, 2.0, ROCA3), 2.9, 0, .8), at(B(1.6, 1.1, 1.5, ROCA3), -2.9, 0, -.6), at(caja(4.6, .3, 3.0, MAR2), 0, 2.3, 0)); espuma(g, 4.4, 3.6, 9);
    for (const x of [-1.6, 0, 1.6]) g.add(at(columna(3.3), x, 2.45, -.6));
    g.add(at(caja(4.3, .4, 1.1, MAR), 0, 5.95, -.6), at(caja(2.2, .3, 1.0, AZ), -.8, 6.3, -.6), at(rot(tambor(.4, .9), 0, .4, PI / 2), 1.2, 2.85, .8), at(rota(1.1), -1.4, 2.45, .9), at(cipres(2.8), 2.9, 1.2, .6), at(mata(.6, OLI), -2.6, 1.0, -.4));
    pon(g, 76.5, 18.2, 0, { y: 0, ry: .25 });
  }

  /* ---------- el muelle de la caleta y su barca ---------- */
  {
    const mdr = C.madera, g = new T.Group();
    for (let i = 0; i < 8; i++) g.add(at(caja(.78, .14, 1.9, i % 2 ? mdr : C.madera2), -3.0 + i * .82, .9, 0));
    for (const x of [-3.2, -.6, 2.4]) for (const z of [-.85, .85]) g.add(at(K.cyl(.13, .15, 2.4, C.madera2), x, .1, z));
    g.add(at(P.caja(.6), 2.2, .97, .4), at(anfora(.8), 1.4, .97, -.5), at(K.cyl(.1, .1, 1.5, C.madera2), -3.2, 1.7, .85), at(b(.2, '#ffe9a8', { glow: 1.7, noShadow: 1 }), -3.2, 2.55, .85));
    pon(g, 61.4, 45.5, 0, { y: 0, ry: -.1 });
    const bo = G(at(B(.95, .5, 2.0, AZ), 0, .1, 0), at(B(.8, .26, 1.8, '#fffaf0'), 0, .38, 0), at(caja(1.5, .1, .3, C.madera), 0, .52, .4), at(caja(1.4, .1, .3, C.madera), 0, .52, -.6), at(rot(caja(.08, .08, 2.6, C.madera2), .1, .5), .5, .6, 0));
    const h = new T.Group(); h.add(sinSombra(funde(bo))); h.position.set(59.6, 0, 47.4); vivo.add(h);
    anim(t => { h.position.y = -.05 + Math.sin(t * 1.5) * .06; h.rotation.set(Math.sin(t * 1.1) * .05, 1.9, Math.sin(t * 1.5 + 1) * .06); });
    for (const [x, z, s] of [[65.3, 46.6, 1], [64.9, 43.9, .8]]) if (alto(x, z) > .5) pon(anfora(s), x, z, .4);
  }

  /* ---------- entradas de los puentes: pilares con fuego o banderín, rocas bajo las casillas ---------- */
  {
    const ext = [];
    for (const e of Object.values(ctx.tab.E)) for (let i = 1; i < e.pts.length; i++) if (e.aire[i] !== e.aire[i - 1] && e.pts[i].x > 40 && e.pts[i].z > 20) {
      const a = e.pts[i - 1], q = e.pts[i], L = Math.hypot(q.x - a.x, q.z - a.z) || 1, tx = (q.x - a.x) / L, tz = (q.z - a.z) / L, s = e.aire[i] ? -1 : 1, t = e.aire[i] ? a : q; ext.push([t.x + s * tx * 1.3, t.z + s * tz * 1.3, tx, tz]);
    }
    ext.forEach(([x, z, tx, tz]) => {
      for (const s of [1, -1]) {
        const px = x + tz * s * 3.0, pz = z - tx * s * 3.0; if (px < 48.2 || alto(px, pz) < .7) continue;
        const p = G(at(K.box(.8, 1.9, .8, MAR, { r: .12 }), 0, .95, 0), at(caja(.92, .2, .92, AZ), 0, 1.5, 0), at(caja(1.0, .18, 1.0, MAR2), 0, .09, 0), at(caja(.96, .16, .96, MAR2), 0, 1.96, 0));
        if (x > 58) p.add(at(K.cyl(.4, .2, .3, BRO), 0, 2.18, 0), at(fuego(.9), 0, 2.24, 0));
        else p.add(at(K.cyl(.05, .05, .9, '#ffffff'), 0, 2.45, 0), at(caja(.7, .4, .05, s > 0 ? AZ : '#ffffff'), .38, 2.65, 0), at(b(.09, ORO), 0, 2.94, 0));
        pon(p, px, pz, .6, { ry: Math.atan2(tx, tz) });
      }
    });
    N.filter(n => n.x > 50 && n.x < 64 && n.z > 36 && n.z < 58 && ctx.tab.E && TABLERO.enPuente(n.x, n.z)).forEach(n => {
      for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + rr(0, .5), d = rr(2.9, 3.6), x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d; if (dCam(x, z) > 2.3 && alto(x, z) < 1.2) pon(B(rr(.9, 1.4), rr(.8, 1.3), rr(.9, 1.3), pick([ROCA2, ROCA3, ROCA])), x, z, 0, { y: Math.max(-.6, alto(x, z) - .2) }); }
    });
    const n29 = nodo(n => Math.hypot(n.x - 48.7, n.z - 43.8) < 1.5); if (n29) { const q = lado(n29, 3.3, -1); if (q.x > 48) pon(P.letrero('ODISEA', AZ, '#fffaf0'), q.x, q.z, .6, { ry: q.ang }); }
  }

  /* ---------- lo demás: antorchas junto al camino, olivos bajos, ánforas, columnas rotas, rocas y amapolas ---------- */
  N.filter(n => n.x > 64 && n.z > 26 && n.z < 56).forEach((n, i) => { const q = lado(n, 3.0, i % 2 ? 1 : -1); if (q.y > 1.2 && Math.abs(q.y - n.y) < 1.2 && ctx.libre(q.x, q.z, .5) && dCam(q.x, q.z) > 2.7) pon(antorcha(), q.x, q.z, .5); });
  const isla = [62, 93, 25, 56], cerca = (x, z) => { const d = dCam(x, z); return d > 2.9 && d < 7; };
  siembra(9, isla, 1.2, () => olivo(rr(.82, .98)), { bio: [7], y0: 1.2, pend: .25, si: cerca });
  siembra(10, isla, .55, () => { const g = new T.Group(), n = 1 + Math.floor(rnd() * 3); for (let i = 0; i < n; i++) { const a = anfora(rr(.7, 1.1), pick([TERRA, '#e8a04f', '#c9652f'])); if (i === 2) a.rotation.z = 1.45; g.add(at(a, i * .55 - .3, i === 2 ? .3 : 0, (i % 2) * .4)); } g.rotation.y = rr(0, 6.28); return g; }, { bio: [7], y0: 1.2, pend: .2, si: cerca });
  siembra(7, isla, .8, () => { const k = rnd(); if (k < .5) return rota(rr(1.0, 2.0)); const t = tambor(.42, .8, pick([MAR, MAR2])); t.rotation.set(PI / 2, 0, rr(0, 3)); return G(at(t, 0, .42, 0), at(rot(tambor(.4, .6, MAR2), 0, rr(0, 3), 0), .9, .3, .5)); }, { bio: [7], y0: 1.2, pend: .2, si: cerca });
  siembra(26, isla, .7, () => mata(rr(.5, .85), pick([OLI, '#8aa35a', '#a9bf8a', '#b7cf7a'])), { bio: [7], y0: 1.0, pend: .4, si: (x, z) => dCam(x, z) > 2.7 });
  siembra(22, [60, 95, 23, 57], .8, () => penya(rr(.5, 1.25), pick([ROCA, ROCA2, ROCA3])), { y0: -.3, y1: 1.1, pend: .6, si: (x, z) => dCam(x, z) > 2.8 && ctx.ter.costa(x, z) < 3 });
  const petalo = new T.OctahedronGeometry(.17, 0); petalo.scale(1, .55, 1); petalo.translate(0, .3, 0);
  tapiz({ n: 420, caja: isla, geo: petalo, colores: [ROJO, ROJO, '#ff7a59', '#ffffff', '#ffd23e'], bio: [7], pend: .2, y0: 1.2, escala: [.8, 1.5] });
  // gaviotas que planean sobre el templo y la nave
  {
    const pj = G(at(B3(.19, .16, .46, '#ffffff'), 0, 0, 0), at(rot(B3(.56, .035, .2, '#ffffff'), 0, 0, .34), .5, .16, .04), at(rot(B3(.56, .035, .2, '#ffffff'), 0, 0, -.34), -.5, .16, .04), at(rot(B3(.42, .03, .14, '#aab4c2'), 0, .25, -.12), 1.28, .28, -.06), at(rot(B3(.42, .03, .14, '#aab4c2'), 0, -.25, .12), -1.28, .28, -.06), at(rot(M(new T.ConeGeometry(.06, .2, 4), '#ff9f2e'), PI / 2), 0, 0, .52), at(B3(.12, .03, .16, '#ffffff'), 0, .02, -.5)); const f = funde(pj).children[0], NG = 6, im = new T.InstancedMesh(f.geometry, f.material, NG), o = new T.Object3D(); im.castShadow = false; im.frustumCulled = false; vivo.add(im);
    const v = Array.from({ length: NG }, (_, i) => ({ cx: [78, 78, 74, 90, 71, 96][i], cz: [39, 41, 58, 36, 27, 50][i], r: rr(6, 13), y: rr(12, 18), w: rr(.22, .4) * (i % 2 ? 1 : -1), f: rr(0, 6) }));
    anim(t => { v.forEach((q, i) => { const a = q.f + t * q.w; o.position.set(q.cx + Math.cos(a) * q.r, q.y + Math.sin(t * .8 + q.f) * .8, q.cz + Math.sin(a) * q.r); o.rotation.set(0, -a + (q.w > 0 ? 0 : PI), (q.w > 0 ? -1 : 1) * .3, 'YXZ'); o.scale.setScalar(1.25); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; });
  }

  /* ---------- peces que saltan alrededor de la isla (una malla para todos y otra para sus salpicaduras) ---------- */
  let s1 = 90917; const az2 = () => (s1 = s1 * 16807 % 2147483647) / 2147483647, ra = (a, c) => a + (c - a) * az2();   // azar propio de lo nuevo
  const ANILLO = new T.TorusGeometry(1, .14, 5, 20).rotateX(PI / 2);
  {
    const pz = funde(G(at(B(.2, .25, .55, '#ffffff'), 0, 0, 0), at(rot(B(.04, .22, .16, '#ffffff'), -.55, 0, 0), 0, .1, -.62), at(rot(B(.04, .22, .16, '#ffffff'), .55, 0, 0), 0, -.1, -.62), at(rot(B(.03, .16, .22, '#ffffff'), -.4, 0, 0), 0, .27, .02))).children[0];
    const PZ = [], cols = ['#ff8a3d', '#ffc93d', '#2f9be0', '#ff6f91', '#7fd36b'];
    for (let q = 0; q < 200 && PZ.length < 5; q++) {
      const a = ra(0, PI * 2), r = ra(21, 27), x = 77 + Math.cos(a) * r, z = 40 + Math.sin(a) * r, h = a + PI / 2, hx = Math.sin(h), hz = Math.cos(h);
      if (alto(x, z) > -.8 || alto(x + hx * 2, z + hz * 2) > -.6 || alto(x - hx * 2, z - hz * 2) > -.6) continue;
      if ([[56.5, 40.6, 10], [56.6, 53.2, 10], [94.5, 53.5, 7.5], [76.5, 18.2, 6.5]].some(([cx, cz, d]) => Math.hypot(x - cx, z - cz) < d) || PZ.some(p => Math.hypot(p.x - x, p.z - z) < 9)) continue;
      PZ.push({ x, z, h, hx, hz, P: ra(4.5, 7.5), off: ra(0, 8), L: ra(2.6, 3.4), H: ra(1.1, 1.7) });
    }
    const im = new T.InstancedMesh(pz.geometry, pz.material, PZ.length), sp = new T.InstancedMesh(ANILLO, K.mat('#ffffff'), PZ.length * 2), o = new T.Object3D(); o.rotation.order = 'YXZ';
    PZ.forEach((p, i) => im.setColorAt(i, new T.Color(cols[i % cols.length])));
    [im, sp].forEach(m => { m.castShadow = false; m.frustumCulled = false; m.userData.siempre = true; vivo.add(m); });
    const pone = (m, i, x, y, z, s, sy) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(s, sy, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
    anim(t => {
      PZ.forEach((p, i) => {
        const u = ((t + p.off) % p.P) / 1.05, d = (Math.min(u, 1) - .5) * p.L;
        if (u < 1) { o.position.set(p.x + p.hx * d, -.35 + p.H * 4 * u * (1 - u), p.z + p.hz * d); o.rotation.set(-Math.atan(p.H * 4 * (1 - 2 * u) / p.L), p.h, Math.sin(u * 9) * .15); o.scale.setScalar(1.1); }
        else { o.position.set(p.x, -5, p.z); o.scale.setScalar(.001); }
        o.updateMatrix(); im.setMatrixAt(i, o.matrix);
        // salpicadura al salir y al caer
        for (const [k, u0, sx] of [[0, 0, -1], [1, 1, 1]]) { const v = (u - u0) / .6; if (v < 0 || v > 1) pone(sp, i * 2 + k, p.x, -5, p.z, .001, .001); else pone(sp, i * 2 + k, p.x + p.hx * p.L * .5 * sx, .04, p.z + p.hz * p.L * .5 * sx, .35 + v * 1.1, .6 * (1 - v)); }
      });
      im.instanceMatrix.needsUpdate = sp.instanceMatrix.needsUpdate = true;
    });
  }

  /* ---------- cabras que pastan en las lomas (el cuerpo quieto; las cabezas, instanciadas, suben y bajan) ---------- */
  {
    const BL = '#f6f1e7', CR = '#e9dfcc', CU = '#b89a6a', CB = [];
    // primero en las lomas de pasto; si no hay sitio, en las peñas de la orilla (como cabras de monte)
    for (let q = 0; q < 1600 && CB.length < 3; q++) {
      const x = ra(62, 86), z = ra(24, 57), y = alto(x, z), orilla = q >= 800, pe = Math.max(Math.abs(alto(x + .9, z) - alto(x - .9, z)), Math.abs(alto(x, z + .9) - alto(x, z - .9)));
      if (orilla ? (y < .45 || y > 1.4 || pe > .8) : (ctx.ter.bio(x, z) !== 7 || y < 1.2 || pe > .45)) continue;
      if (dCam(x, z) < 3.4 || ctx.choca(x, z, orilla ? .35 : .6) || CB.some(c => Math.hypot(c.x - x, c.z - z) < 6)) continue;
      CB.push({ x, z, ry: ra(0, PI * 2), P: ra(6, 9), off: ra(0, 9), f: ra(0, 6) }); ctx.ocupa(x, z, 1);
    }
    const cuerpo = () => { const g = G(at(B(.4, .38, .62, BL), 0, .82, 0), at(b(.13, BL), 0, 1.0, -.62), at(rot(B(.17, .3, .17, BL), .5, 0, 0), 0, 1.06, .5)); for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(at(caja(.12, .56, .12, CR), sx * .22, .3, sz * .38), at(caja(.14, .1, .14, '#5a4a42'), sx * .22, .05, sz * .38)); return g; };
    const cab = new T.Group(); cab.add(at(B(.23, .25, .33, BL), 0, .06, .2), at(B(.16, .15, .19, CR), 0, -.04, .46), at(b(.05, '#e48aa0'), 0, .0, .64), at(B(.06, .14, .06, '#d8cdb8'), 0, -.22, .4));
    for (const sx of [1, -1]) cab.add(at(b(.055, NEGRO), sx * .17, .14, .34), at(rot(B(.2, .06, .09, CR), 0, 0, -sx * .4), sx * .28, .12, .12), at(rot(K.cone(.07, .44, CU), -.75, 0, 0), sx * .1, .34, .06));
    const piezas = funde(cab).children, o = new T.Object3D(); o.rotation.order = 'YXZ';
    CB.forEach(c => { const g = cuerpo(); g.rotation.y = c.ry; pon(g, c.x, c.z, 0, { y: alto(c.x, c.z) - .03 }); });
    const ims = piezas.map(m => { const im = new T.InstancedMesh(m.geometry, m.material, Math.max(1, CB.length)); im.count = CB.length; im.castShadow = false; im.frustumCulled = false; im.userData.siempre = true; vivo.add(im); return im; });
    anim(t => {
      CB.forEach((c, i) => {
        const u = ((t + c.off) % c.P) / c.P, baja = ss(.05, .22, u) * (1 - ss(.62, .8, u)), cs = Math.cos(c.ry), sn = Math.sin(c.ry);
        o.position.set(c.x + sn * .62, alto(c.x, c.z) - .03 + 1.2, c.z + cs * .62); o.rotation.set(.15 + baja * (.95 + .06 * Math.sin(t * 9 + c.f)), c.ry + (1 - baja) * .35 * Math.sin(t * .5 + c.f), 0); o.updateMatrix();
        ims.forEach(im => im.setMatrixAt(i, o.matrix));
      });
      ims.forEach(im => { im.instanceMatrix.needsUpdate = true; });
    });
  }

  /* ---------- el puente tomado: ISLA.W.estado('puenteCaido', true) saca del mar un monstruo que abraza el primer puente
     y pone una barrera en la entrada del desvío; con false todo se hunde y desaparece. Apagado no cuesta nada ---------- */
  {
    const PU = TABLERO.PUENTES.find(p => p.n === 'odisea1'), ps = [];
    for (const e of Object.values(ctx.tab.E)) e.pts.forEach((p, i) => { if (e.aire[i] && Math.hypot(p.x - PU.x, p.z - PU.z) < PU.r) ps.push(p); });
    let A0 = ps[0], A1 = ps[0], Lp = 1;
    for (const p of ps) for (const q of ps) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d > Lp) { Lp = d; A0 = p; A1 = q; } }
    if (A0.x > A1.x) { const q = A0; A0 = A1; A1 = q; }
    const tx = (A1.x - A0.x) / Lp, tz = (A1.z - A0.z) / Lp, nx = -tz, nz = tx;   // t: de la playa a la isla; n: hacia el sur
    const sDe = (x, z) => (x - A0.x) * tx + (z - A0.z) * tz, en = (s, h) => [A0.x + tx * s + nx * h, A0.z + tz * s + nz * h];
    const yEn = s => { let m = ps[0], md = 1e9; for (const p of ps) { const d = Math.abs(sDe(p.x, p.z) - s); if (d < md) { md = d; m = p; } } return m.y; };
    // lo abraza en el hueco más largo entre las casillas del puente, para no pasar nunca encima de una
    const sC = N.filter(n => TABLERO.enPuente(n.x, n.z) === PU).map(n => sDe(n.x, n.z)).sort((p, q) => p - q);
    let sW = Lp * .62, hueco = 0; for (let i = 1; i < sC.length; i++) if (sC[i] - sC[i - 1] > hueco) { hueco = sC[i] - sC[i - 1]; sW = (sC[i] + sC[i - 1]) / 2; }
    const yc = yEn(sW) + .2, gM = new T.Group(); gM.visible = false; gM.userData.siempre = true; vivo.add(gM);
    // los tentáculos: dos le dan la vuelta al puente y tres se asoman alrededor, enroscados
    const TEN = [
      { ab: 1, s: sW - .8, sg: -1, R: 2.15, r0: .72, f: 0 }, { ab: 1, s: sW + .8, sg: 1, R: 2.15, r0: .72, f: 2.1 },
      { s: sW - 5.0, h: -4.8, L: 7.8, r0: .58, f: 1.0 }, { s: sW + 4.2, h: -4.9, L: 8.4, r0: .62, f: 3.3 }, { s: sW - 4.0, h: 4.2, L: 7.0, r0: .52, f: 4.6 }
    ];
    TEN.forEach(sp => { const [x, z] = en(sp.s, sp.ab ? sp.sg * sp.R : sp.h); sp.bx = x; sp.bz = z; });
    const NS = 30, NR = 10, nT = TEN.length, VR = (NS + 1) * NR, CS = [], SN = [];
    for (let j = 0; j < NR; j++) { CS.push(Math.cos(j / NR * PI * 2)); SN.push(Math.sin(j / NR * PI * 2)); }
    const gT = new T.BufferGeometry(), pos = new Float32Array(nT * VR * 3), nor = new Float32Array(nT * VR * 3), cl = new Float32Array(nT * VR * 3), idx = [];
    const cPiel = new T.Color('#8a5ce6'), cLomo = new T.Color('#6d48c8'), cPanza = new T.Color('#ffd0e0');
    for (let k = 0; k < nT; k++) for (let i = 0; i <= NS; i++) for (let j = 0; j < NR; j++) {
      (CS[j] > .5 ? cPanza : CS[j] < -.55 ? cLomo : cPiel).toArray(cl, (k * VR + i * NR + j) * 3);
      if (i < NS) { const a = k * VR + i * NR + j, a2 = k * VR + i * NR + (j + 1) % NR; idx.push(a, a2, a + NR, a2, a2 + NR, a + NR); }
    }
    gT.setAttribute('position', new T.BufferAttribute(pos, 3)); gT.setAttribute('normal', new T.BufferAttribute(nor, 3)); gT.setAttribute('color', new T.BufferAttribute(cl, 3)); gT.setIndex(idx);
    { const [cx, cz] = en(sW, -1.5); gT.boundingSphere = new T.Sphere(new T.Vector3(cx, 2.5, cz), 13); }
    const mT = K.mat('#ffffff').clone(); mT.vertexColors = true;
    const tent = new T.Mesh(gT, mT); tent.castShadow = true; tent.receiveShadow = true; gM.add(tent);
    // las ventosas: dos filas por el lado de adentro de cada tentáculo
    const VI = []; for (let k = 0; k < nT; k++) for (let i = 7; i < NS - 2; i += 2) VI.push([k, i, (i >> 1) % 2 ? .62 : -.62]);
    const imV = new T.InstancedMesh(esf2, K.mat('#ff8fb4'), VI.length); imV.castShadow = false; imV.frustumCulled = false; gM.add(imV);
    // espuma: un aro quieto donde cada tentáculo (y la cabeza) rompe el agua y otro que se abre; y gotas que saltan
    const SRC = TEN.map(sp => [sp.bx, sp.bz, sp.r0 * 1.7]);
    const imA = new T.InstancedMesh(ANILLO, K.mat('#ffffff'), (nT + 1) * 2), NG = 40, GO = [], imG = new T.InstancedMesh(esf3, K.mat('#e6f7ff'), NG);
    [imA, imG].forEach(m => { m.castShadow = false; m.frustumCulled = false; gM.add(m); });
    // la cabeza que se asoma del agua, del lado norte, mirando el puente y a quien llega por la playa
    const [hx, hz] = en(sW - .2, -7.1), hRy = Math.atan2(nx * .77 - tx * .64, nz * .77 - tz * .64), head = new T.Group(), cara = new T.Group(), ojos = new T.Group();
    cara.add(at(B(2.5, 2.25, 2.3, '#8a5ce6'), 0, 0, 0));
    for (const [a, e, r] of [[.55, .95, .42], [-.75, .72, .34], [2.3, .55, .52], [-2.2, .9, .4], [3.1, .35, .46], [1.5, 1.2, .32], [-1.4, .3, .36]]) {
      const x = Math.sin(a) * Math.cos(e) * 2.48, y = Math.sin(e) * 2.23, z = Math.cos(a) * Math.cos(e) * 2.28, m = B(r, r * .3, r, '#b394f5');
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x / 6.25, y / 5.06, z / 5.29).normalize()); cara.add(at(m, x, y, z));
    }
    for (const sx of [1, -1]) cara.add(at(rot(K.box(1.0, .28, .32, '#4f2f9c', { r: .12 }), .15, 0, sx * .38), sx * .8, 1.72, 1.6), at(rot(B(1.0, .16, .55, '#ff7aa8'), 0, sx * .35, sx * .45), sx * 2.45, .45, -.2));
    for (const sx of [1, -1]) ojos.add(at(B(.6, .66, .42, '#ffffff'), sx * .8, 0, 0), at(B(.36, .38, .12, '#ffd23e'), sx * .82, -.05, .36), at(B(.19, .22, .08, NEGRO), sx * .84, -.07, .46), at(b(.07, '#ffffff'), sx * .7, .1, .52));
    head.add(funde(cara), at(funde(ojos), 0, 1.05, 1.92)); head.rotation.y = hRy; head.scale.setScalar(1.12); head.traverse(m => { m.castShadow = false; }); gM.add(head);
    const ojo = head.children[1];
    SRC.push([hx, hz, 2.75]);
    for (let i = 0; i < NG; i++) GO.push({ k: i % SRC.length, a: ra(0, PI * 2), v: ra(.8, 2.2), vy: ra(2.5, 4.6), P: ra(1.3, 2.3), off: ra(0, 3), s: ra(.1, .19) });
    // la barrera de la entrada: junto al lazo de la playa, a unos pasos de la casilla donde sale el desvío
    const nIn = N.find(n => Math.hypot(n.x - 36, n.z - 48) < 3 && n.next.some(i => N[i].x > 40)), eIn = nIn && ctx.tab.E[nIn.id + '>' + nIn.next.find(i => N[i].x > 40)];
    let barr = null, mLuz = null;
    if (eIn) {
      let pB = eIn.pts[0], dd = 0; for (let i = 1; i < eIn.pts.length; i++) { dd += Math.hypot(eIn.pts[i].x - eIn.pts[i - 1].x, eIn.pts[i].z - eIn.pts[i - 1].z); pB = eIn.pts[i]; if (dd >= 4.0) break; }
      const g = new T.Group(), ROJ = '#e8364a', NAR = '#ff8a2e';
      for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(at(rot(caja(.13, 1.32, .13, '#fffaf0'), sz * .28, 0, sx * .08), sx * 1.32, .62, sz * .19));
      for (const y of [1.08, .64]) for (let i = 0; i < 6; i++) g.add(at(caja(.5, .3, .1, (i + (y > 1 ? 0 : 1)) % 2 ? '#ffffff' : ROJ), -1.25 + i * .5, y, .05));
      g.add(at(K.cyl(.07, .09, 1.0, '#8a7460'), 0, 1.6, -.14), at(K.box(2.75, .64, .14, ROJ, { r: .25 }), 0, 1.98, 0), at(P.rotulo('PUENTE CERRADO', 2.5, .52, ROJ, '#ffffff'), 0, 1.98, .08));
      for (const sx of [1, -1]) g.add(at(caja(.62, .08, .62, NAR), sx * 1.95, .04, .5), at(K.cone(.27, .82, NAR), sx * 1.95, .45, .5), at(K.cyl(.19, .22, .12, '#ffffff'), sx * 1.95, .46, .5));
      mLuz = K.mat('#ffd240', GL); g.add(at(M(esf2, '#ffd240', GL), -1.32, 1.36, .19), at(M(esf2, '#ffd240', GL), 1.32, 1.36, .19)); g.children.slice(-2).forEach(m => m.scale.setScalar(.15));
      barr = funde(g); barr.rotation.y = Math.atan2(nIn.x - pB.x, nIn.z - pB.z); barr.position.set(pB.x, pB.y - .02, pB.z); barr.visible = false; vivo.add(barr);
    }
    // el estado: sube despacio (1.8 s) y se hunde un poco más rápido
    const EST = { on: false, k: 0 };
    ctx.estado('puenteCaido', v => { EST.on = !!v; if (EST.on && EST.k <= 0) { gM.visible = true; head.position.y = -6; if (barr) { barr.visible = true; barr.scale.setScalar(.001); } } });
    const C3 = new Float32Array((NS + 1) * 3), D3 = new Float32Array((NS + 1) * 3), RA = new Float32Array(NS + 1), E1 = new Float32Array(nT * (NS + 1) * 3), E2 = new Float32Array(nT * (NS + 1) * 3), Y1 = new T.Vector3(0, 1, 0), vv = new T.Vector3(), o = new T.Object3D();
    const vis = (u, g) => Math.max(0, Math.min(1, (g * 1.3 - u) / .3));
    const linea = (sp, t, g) => {
      if (sp.ab) {   // sube por un lado, pasa por encima del puente y se mete por debajo del otro lado
        const R = sp.R * (1 + .035 * Math.sin(t * 2.1 + sp.f)), L1 = yc + 1.4, BM = 4.45, q1 = L1 / (L1 + R * BM);
        for (let i = 0; i <= NS; i++) {
          const u = i / NS, w3 = i * 3; let h, y, ds = 0, dh, dy;
          if (u <= q1) { const w = u / q1; y = -1.4 + L1 * w; h = sp.sg * (R + Math.sin(PI * w) * (.3 + .22 * Math.sin(t * 1.6 + sp.f + y * .7))); dh = -sp.sg; dy = 0; }
          else { const be = (u - q1) / (1 - q1) * BM, r2 = R * (1 + .06 * Math.sin(be * 3 - t * 2.8 + sp.f)); h = sp.sg * r2 * Math.cos(be); y = yc + r2 * Math.sin(be); ds = .38 * sp.sg * Math.sin(be * .5); dh = -sp.sg * Math.cos(be); dy = -Math.sin(be); }
          const s = sp.s + ds; C3[w3] = A0.x + tx * s + nx * h; C3[w3 + 1] = y; C3[w3 + 2] = A0.z + tz * s + nz * h; D3[w3] = nx * dh; D3[w3 + 1] = dy; D3[w3 + 2] = nz * dh;
          RA[i] = sp.r0 * (1 - .8 * Math.pow(u, 1.1)) * vis(u, g);
        }
      } else {       // sube del agua, se inclina hacia el puente y se enrosca en la punta, meciéndose
        const sg = Math.sign(sp.h), sw = .3 * Math.sin(t * .5 + sp.f), cr = 5.4 * (.85 + .15 * Math.sin(t * 1.1 + sp.f)), du = 1 / NS;
        let gx = -sg * nx + tx * sw, gz = -sg * nz + tz * sw; const gl = Math.hypot(gx, gz); gx /= gl; gz /= gl;
        let th = PI / 2 + .25 + .12 * Math.sin(t * .9 + sp.f), x = sp.bx, y = -1.4, z = sp.bz;
        for (let i = 0; i <= NS; i++) {
          const u = i / NS, w3 = i * 3, sn = Math.sin(th), cs = Math.cos(th);
          C3[w3] = x; C3[w3 + 1] = y; C3[w3 + 2] = z; D3[w3] = sn * gx; D3[w3 + 1] = -cs; D3[w3 + 2] = sn * gz;
          RA[i] = sp.r0 * (1 - .82 * Math.pow(u, .95)) * vis(u, g);
          const st = sp.L * du; x += cs * gx * st; y += sn * st; z += cs * gz * st;
          th -= (cr * (.22 + 2.5 * u * u * u) + .9 * Math.sin(t * 1.6 + sp.f - u * 3) * u) * du;
        }
      }
      RA[NS] = 0;
    };
    anim((t, dt) => {
      if (!EST.on && EST.k <= 0) return;
      EST.k = Math.max(0, Math.min(1, EST.k + (EST.on ? dt / 1.8 : -dt / 1.3)));
      if (EST.k <= 0) { gM.visible = false; if (barr) barr.visible = false; return; }
      const g = ss(0, 1, EST.k);
      TEN.forEach((sp, k) => {
        linea(sp, t, g);
        for (let i = 0; i <= NS; i++) {
          const w3 = i * 3, a = Math.max(0, i - 1) * 3, c = Math.min(NS, i + 1) * 3;
          let Tx = C3[c] - C3[a], Ty = C3[c + 1] - C3[a + 1], Tz = C3[c + 2] - C3[a + 2], l = Math.hypot(Tx, Ty, Tz) || 1; Tx /= l; Ty /= l; Tz /= l;
          let ex = D3[w3], ey = D3[w3 + 1], ez = D3[w3 + 2]; const dd = ex * Tx + ey * Ty + ez * Tz; ex -= Tx * dd; ey -= Ty * dd; ez -= Tz * dd; l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l;
          const fx = Ty * ez - Tz * ey, fy = Tz * ex - Tx * ez, fz = Tx * ey - Ty * ex, e3 = (k * (NS + 1) + i) * 3, r = RA[i];
          E1[e3] = ex; E1[e3 + 1] = ey; E1[e3 + 2] = ez; E2[e3] = fx; E2[e3 + 1] = fy; E2[e3 + 2] = fz;
          for (let j = 0; j < NR; j++) { const dx = ex * CS[j] + fx * SN[j], dy = ey * CS[j] + fy * SN[j], dz = ez * CS[j] + fz * SN[j], v = (k * VR + i * NR + j) * 3; pos[v] = C3[w3] + dx * r; pos[v + 1] = C3[w3 + 1] + dy * r; pos[v + 2] = C3[w3 + 2] + dz * r; nor[v] = dx; nor[v + 1] = dy; nor[v + 2] = dz; }
        }
        // las ventosas de este tentáculo
        VI.forEach(([kk, i, ph], n) => {
          if (kk !== k) return; const e3 = (k * (NS + 1) + i) * 3, r = RA[i], cs = Math.cos(ph), sn = Math.sin(ph);
          vv.set(E1[e3] * cs + E2[e3] * sn, E1[e3 + 1] * cs + E2[e3 + 1] * sn, E1[e3 + 2] * cs + E2[e3 + 2] * sn);
          o.position.set(C3[i * 3] + vv.x * r * .93, C3[i * 3 + 1] + vv.y * r * .93, C3[i * 3 + 2] + vv.z * r * .93); o.quaternion.setFromUnitVectors(Y1, vv); o.scale.set(r * .36, r * .2, r * .36); o.updateMatrix(); imV.setMatrixAt(n, o.matrix);
        });
      });
      gT.attributes.position.needsUpdate = gT.attributes.normal.needsUpdate = true; imV.instanceMatrix.needsUpdate = true;
      o.quaternion.identity();
      // espuma y gotas
      SRC.forEach(([x, z, r], i) => {
        const ab = i === nT ? .45 : .85; o.position.set(x, .05, z); o.scale.set(r * g * (1 + .06 * Math.sin(t * 3 + i)), .8, r * g * (1 + .06 * Math.sin(t * 3 + i))); o.updateMatrix(); imA.setMatrixAt(i * 2, o.matrix);
        const u = (t * .7 + i * .37) % 1; o.scale.set(r * g * (1 + ab * u), (1 - u), r * g * (1 + ab * u)); o.updateMatrix(); imA.setMatrixAt(i * 2 + 1, o.matrix);
      });
      GO.forEach((p, i) => {
        const [x, z, r] = SRC[p.k], tt = (t + p.off) % p.P, y = .1 + p.vy * tt - 7 * tt * tt;
        if (y < 0 || g < .5) { o.position.set(x, -5, z); o.scale.setScalar(.001); } else { const d = r * .8 + p.v * tt; o.position.set(x + Math.cos(p.a) * d, y, z + Math.sin(p.a) * d); o.scale.setScalar(p.s); }
        o.updateMatrix(); imG.setMatrixAt(i, o.matrix);
      });
      imA.instanceMatrix.needsUpdate = imG.instanceMatrix.needsUpdate = true;
      // la cabeza sube y baja, mira a los lados y parpadea
      head.position.set(hx, .15 - 4.2 * (1 - g) + .14 * Math.sin(t * 1.3), hz); head.rotation.set(Math.sin(t * .8) * .04, hRy + Math.sin(t * .45) * .14, Math.sin(t * .9) * .05);
      const pp = (t % 3.7) / 3.7; ojo.scale.y = pp > .94 ? Math.max(.1, Math.abs(pp - .97) / .03) : 1;
      if (barr) { const q = Math.min(1, EST.k * 2.2), s = 1.7; barr.scale.setScalar(Math.max(.001, EST.on ? 1 + (s + 1) * Math.pow(q - 1, 3) + s * Math.pow(q - 1, 2) : g)); mLuz.emissiveIntensity = (t * 2.2) % 1 < .5 ? 2.2 : .2; }
    });
  }

  /* ---------- en el puente de las sirenas cuelgan candados de colores de la baranda, y uno dorado dice «L ♥ Y».
     Es un secreto: no se anuncia en Explorar. Van del lado de afuera de las cuerdas (el camino queda libre) y lejos de las casillas */
  {
    const PU = (TABLERO.PUENTES || []).find(p => p.n === 'odisea2'), LAT = 2.7 / 2 + .16, tramos = [];   // la baranda va a 1.51 del centro del camino (como en mundo.js)
    if (PU) for (const e of Object.values(ctx.tab.E)) for (let k = 1; k < e.pts.length; k++) { const p = e.pts[k - 1], q = e.pts[k]; if (e.aire[k] && e.aire[k - 1] && Math.hypot((p.x + q.x) / 2 - PU.x, (p.z + q.z) / 2 - PU.z) < PU.r - .5) tramos.push([p, q, k]); }
    if (tramos.length) {
      let sem = 9157; const az = () => (sem = sem * 16807 % 2147483647) / 2147483647;
      const [p0, q0] = tramos[0], L0 = Math.hypot(q0.x - p0.x, q0.z - p0.z), dx = (q0.x - p0.x) / L0, dz = (q0.z - p0.z) / L0, sitios = [];
      // dónde pueden ir: en cada punto del camino y, donde no hay poste, también a medio tramo; en las dos cuerdas de los dos lados
      for (const [p, q, k] of tramos) for (const t of k % 2 ? [0, .5] : [0]) for (const sd of [1, -1]) for (const [h, rc] of [[1.22, .05], [.72, .04]]) {
        const x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t, ang = Math.atan2(q.x - p.x, q.z - p.z);
        if (N.some(n => Math.hypot(n.x - x, n.z - z) < 1.3)) continue;
        sitios.push({ x: x + Math.cos(ang) * sd * LAT, y: p.y + (q.y - p.y) * t + h, z: z - Math.sin(ang) * sd * LAT, ang, sd, h, rc, u: (x - PU.x) * dx + (z - PU.z) * dz });
      }
      // el dorado: arriba, del lado de afuera que mira al sur; los de colores se juntan en racimos a sus lados y unos pocos sueltos
      const lado = sitios.filter(q => q.h > 1).sort((a, b) => a.u - b.u), sur = lado.filter(q => -Math.sin(q.ang) * q.sd > 0);
      const oro = (sur.length ? sur : lado).reduce((m, q) => Math.abs(q.u + 2.2) < Math.abs(m.u + 2.2) ? q : m);
      const cerca = q => q.sd === oro.sd && Math.abs(q.u - oro.u) < 2.4, otro = q => q.sd !== oro.sd && Math.abs(q.u - 2.6) < 1.6;
      const pone = (o, q, gira, mece) => { o.position.set(q.x, q.y + q.rc, q.z); o.rotation.set(0, q.ang + gira, mece); o.traverse(m => { m.castShadow = false; }); ctx.est.add(o); };
      // un candado: el arco pasa por encima de la cuerda y el cuerpo cuelga (el origen queda en lo alto de la cuerda)
      const COL = ['#e8554e', '#2f7fd6', '#f6c937', '#3fae5a', '#e8558f', '#7a4fc9', '#f28a1e', '#5cc3ea', '#ffffff'], ARCO = '#cfd3d8';
      const candado = c => G(at(K.torus(.065, .013, ARCO, PI), 0, -.052, 0), at(K.cyl(.013, .013, .05, ARCO), .065, -.077, 0), at(K.cyl(.013, .013, .05, ARCO), -.065, -.077, 0), at(caja(.15, .12, .055, c), 0, -.162, 0), at(rot(K.cyl(.012, .012, .058, '#3b3340'), PI / 2), 0, -.18, 0));
      let n = 0; for (const q of sitios) { if (q === oro || (q.h === oro.h && q.sd === oro.sd && Math.abs(q.u - oro.u) < .3)) continue; if (az() < (cerca(q) ? .62 : otro(q) ? .5 : .06)) { pone(candado(COL[n++ % COL.length]), q, (az() - .5) * .7, (az() - .5) * .3); } }
      // el dorado, más grande, con «L ♥ Y» grabado en las dos caras
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 208; const x = cv.getContext('2d'), tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
      const pinta = () => {
        const gr = x.createLinearGradient(0, 0, 256, 208); gr.addColorStop(0, '#ffe9a0'); gr.addColorStop(.45, '#f7c548'); gr.addColorStop(1, '#d99a26'); x.fillStyle = gr; x.fillRect(0, 0, 256, 208);
        x.lineWidth = 6; x.strokeStyle = 'rgba(140,90,20,.55)'; x.strokeRect(9, 9, 238, 190); x.lineWidth = 2; x.strokeStyle = 'rgba(255,246,205,.85)'; x.strokeRect(16, 16, 224, 176);
        x.font = '700 100px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        for (const [l, cx] of [['L', 58], ['Y', 198]]) { x.fillStyle = 'rgba(255,248,215,.95)'; x.fillText(l, cx + 2, 112); x.fillStyle = '#7a4c10'; x.fillText(l, cx, 109); }
        const cor = (cx, cy, k) => { x.beginPath(); x.moveTo(cx, cy + 30 * k); x.bezierCurveTo(cx - 46 * k, cy + 2 * k, cx - 36 * k, cy - 38 * k, cx, cy - 14 * k); x.bezierCurveTo(cx + 36 * k, cy - 38 * k, cx + 46 * k, cy + 2 * k, cx, cy + 30 * k); x.closePath(); };
        cor(128, 110, 1); x.fillStyle = '#7a4c10'; x.fill(); cor(128, 108, .8); x.fillStyle = '#e23a4e'; x.fill();
        x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.ellipse(117, 97, 7, 4, -.6, 0, PI * 2); x.fill();
        tx.needsUpdate = true;
      };
      pinta(); if (document.fonts && document.fonts.load) document.fonts.load('700 60px Fredoka').then(pinta).catch(() => { });
      const mCara = new T.MeshStandardMaterial({ map: tx, roughness: .32, metalness: .25, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: .16 }), cara = new T.PlaneGeometry(.2, .163);
      const go = G(at(K.torus(.085, .016, ORO, PI, { gloss: 1 }), 0, -.068, 0), at(K.cyl(.016, .016, .06, ORO), .085, -.098, 0), at(K.cyl(.016, .016, .06, ORO), -.085, -.098, 0), at(K.box(.22, .18, .06, ORO, { gloss: 1 }), 0, -.218, 0));
      for (const k of [1, -1]) { const c = new T.Mesh(cara, mCara); c.position.set(0, -.218, k * .0315); c.rotation.y = k > 0 ? 0 : PI; go.add(c); }
      pone(go, oro, .55 * oro.sd, .05);   // de medio lado, para que la cara se lea desde afuera del puente
    }
  }

  /* ---------- puntos de cámara ---------- */
  ctx.lugar('odisea', { x: 76, z: 40, d: 60, az: .75, el: .5 });
  ctx.lugar('caballo', { x: CAB.x + 1, z: CAB.z + 2, d: 27, az: -.8, el: .3 });
  ctx.lugar('ciclope', { x: 90.2, z: 37.8, d: 20, az: -.45, el: .3 });
});
