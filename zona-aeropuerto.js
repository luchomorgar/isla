'use strict';
/* Los dos aeropuertos: el de la Playa (península del sur) y el de El Alto (lengua al este de La Altura),
   con sus aviones, torres, maletas y los vuelos entre uno y otro.
   Dos aviones de juguete (uno con colores de aire mexicano y otro de aire boliviano) despegan a la vez cada 40 s,
   uno de cada aeropuerto, cruzan la isla a distinta altura y aterrizan en el otro.
   Efectos que dispara el juego: 'vuelo' (despega el avión del aeropuerto de esa casilla), 'aterriza' y 'maleta'. */
MUNDO.zona('aeropuerto', ctx => {
  const { T, K, P, at, pon, alto, lado, PI, vivo } = ctx, G = P.G;
  const rot = (o, x, y, z) => { o.rotation.set(x || 0, y || 0, z || 0); return o; };
  const ss = (a, c, x) => { const k = Math.max(0, Math.min(1, (x - a) / (c - a))); return k * k * (3 - 2 * k); };
  const lerp = (a, b, k) => a + (b - a) * k, dAng = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  let s0 = 7741; const azar = () => (s0 = s0 * 16807 % 2147483647) / 2147483647, az = (a, b) => a + (b - a) * azar(), elige = l => l[Math.floor(azar() * l.length)];
  const caja = (w, h, d, c, o) => K.box(w, h, d, c, Object.assign({ sharp: 1 }, o));
  const funde = g => ctx.fusionar(g);
  const BL = '#fbfbf8', ASF = '#4b5466', RAYA = '#f6f3ea', AMA = '#ffd23e', CORAL = '#ff7a59', TURQ = '#2fb3bf', VID = '#4f84a6', CREMA = '#fff7ea';
  const NAVY = '#1f2f6b', AZUL = '#2f6fd6', ROJO = '#e23b3b', VERDE = '#2fa35a', ADOBE = '#dba46a', ADOBE2 = '#b9794c', TEJA = '#c0583a', PIEDRA = '#8f7a6a', MADERA = '#7a4a2e';

  /* ---------- letreros pintados en lienzos chicos ---------- */
  const FUENTE = (s, p = 600) => `${p} ${s}px Fredoka, "Arial Rounded MT Bold", sans-serif`;
  function lienzo(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  function escribe(x, txt, cx, cy, maxW, sz, color, peso = 600, alin = 'center') { x.fillStyle = color; x.textAlign = alin; x.textBaseline = 'middle'; let s = sz; x.font = FUENTE(s, peso); while (x.measureText(txt).width > maxW && s > 10) { s -= 2; x.font = FUENTE(s, peso); } x.fillText(txt, cx, cy); }
  const lamina = (tex, w, h, basico) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), basico ? new T.MeshBasicMaterial({ map: tex }) : new T.MeshStandardMaterial({ map: tex, roughness: .6, envMapIntensity: .3 })); m.castShadow = false; m.receiveShadow = !basico; return m; };

  const texNomPlaya = lienzo(512, 80, (x, W, H) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H); x.fillStyle = CORAL; x.beginPath(); x.arc(34, H / 2, 17, 0, PI * 2); x.fill(); x.beginPath(); x.arc(W - 34, H / 2, 17, 0, PI * 2); x.fill(); escribe(x, 'Aeropuerto de la Playa', W / 2, H / 2 + 2, W - 110, 52, '#17838f', 700); });
  const texNomAlto = lienzo(512, 112, (x, W, H) => {
    x.fillStyle = '#fff3e0'; x.fillRect(0, 0, W, H);
    const fr = ['#b0306b', '#e8554e', '#ffd23e', '#39b97a', '#2f7fd6']; fr.forEach((c, i) => { x.fillStyle = c; x.fillRect(0, i * 3, W, 3); x.fillRect(0, H - 15 + i * 3, W, 3); });
    escribe(x, 'Aeropuerto de El Alto', W / 2, 46, W - 40, 50, '#7a3b22', 700); escribe(x, '4.000 msnm', W / 2, 82, W - 60, 28, '#a05a34', 600);
  });
  const texSal = lienzo(512, 256, (x, W, H) => {
    x.fillStyle = '#16213d'; x.fillRect(0, 0, W, H); x.fillStyle = '#22315a'; x.fillRect(0, 0, W, 46);
    escribe(x, 'SALIDAS', 18, 25, 200, 32, AMA, 700, 'left'); escribe(x, 'Hoy', W - 18, 25, 120, 22, '#9fb3d9', 600, 'right');
    const filas = [['08:15', 'Los Cabos', 'A tiempo'], ['09:40', 'Cochabamba', 'Abordando'], ['10:05', 'La Paz', 'A tiempo'], ['11:30', 'Querétaro', 'A tiempo'], ['12:50', 'Ciudad de México', 'A tiempo'], ['14:20', 'Madrid', 'Demorado']];
    filas.forEach(([h, d, e], i) => { const y = 72 + i * 34; if (i % 2) { x.fillStyle = '#1b294b'; x.fillRect(0, y - 17, W, 34); } escribe(x, h, 18, y, 80, 26, AMA, 700, 'left'); escribe(x, d, 112, y, 262, 26, '#ffffff', 600, 'left'); escribe(x, e, 384, y, 120, 22, e === 'Abordando' ? '#5dff8a' : e === 'Demorado' ? '#ff9a7a' : '#cfe0ff', 600, 'left'); });
  });
  const texAg = lienzo(256, 32, (x, W, H) => {
    [['#b0306b', 0, 3], ['#e8554e', 3, 3], ['#ffd23e', 6, 2], ['#2f7fd6', 8, 16], ['#ffd23e', 24, 2], ['#39b97a', 26, 3], ['#b0306b', 29, 3]].forEach(([c, y, h]) => { x.fillStyle = c; x.fillRect(0, y, W, h); });
    for (let i = 0; i < 16; i++) { const cx = 8 + i * 16; x.fillStyle = i % 2 ? '#ff8fb1' : '#ffd23e'; x.beginPath(); x.moveTo(cx, 10); x.lineTo(cx + 6, 16); x.lineTo(cx, 22); x.lineTo(cx - 6, 16); x.closePath(); x.fill(); x.fillStyle = '#ffffff'; x.fillRect(cx - 1, 15, 2, 2); }
  });
  texAg.wrapS = T.RepeatWrapping;
  const matAg = new T.MeshStandardMaterial({ map: texAg, roughness: .7, envMapIntensity: .3 });
  const aguayo = (w, h) => { const g = new T.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.max(1, Math.round(w / 1.3))); const m = new T.Mesh(g, matAg); m.castShadow = false; m.receiveShadow = true; return m; };

  /* ---------- aviones de juguete (la nariz mira a +z, las ruedas tocan y = 0) ---------- */
  const RF = .82, LF = 4.2, HL = LF / 2 + RF, FY = 1.5;
  const geoFus = (() => { const g = new T.CapsuleGeometry(RF, LF, 8, 28); g.rotateX(PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setY(i, (p.getZ(i) + HL) / (2 * HL)); return g; })();
  // el fuselaje lleva su librea pintada: u da la vuelta (0 abajo, .25 lado +x, .5 arriba) y v va de la cola a la nariz
  function texAvion(L) {
    return lienzo(256, 256, (x, W, H) => {
      const uY = y => Math.acos(Math.max(-1, Math.min(1, -y / RF))) / (2 * PI), vZ = z => (1 - (z + HL) / (2 * HL)) * H, X = (u, s) => (s > 0 ? u : 1 - u) * W;
      x.fillStyle = BL; x.fillRect(0, 0, W, H);
      const ub = uY(-.46) * W; x.fillStyle = '#e2e6ec'; x.fillRect(0, 0, ub, H); x.fillRect(W - ub, 0, ub, H);
      const sube = z => z < -.8 ? (-.8 - z) * .32 : 0;
      for (const [y0, y1, c] of L.franjas) {
        x.fillStyle = c;
        for (const s of [1, -1]) { x.beginPath(); let i = 0; for (let z = -2.7; z <= 2.01; z += .1, i++) { const px = X(uY(Math.min(RF * .96, y1 + sube(z))), s), py = vZ(z); if (i) x.lineTo(px, py); else x.moveTo(px, py); } for (let z = 2.0; z >= -2.71; z -= .1) x.lineTo(X(uY(Math.min(RF * .96, y0 + sube(z))), s), vZ(z)); x.closePath(); x.fill(); }
      }
      x.fillStyle = '#2d3a52'; for (let z = 1.45; z > -2.0; z -= .38) for (const s of [1, -1]) { x.beginPath(); x.ellipse(X(uY(.25), s), vZ(z), 4.4, 3.4, 0, 0, PI * 2); x.fill(); }
      x.strokeStyle = '#aeb6c2'; x.lineWidth = 1.6; for (const zc of [1.82, -2.2]) for (const s of [1, -1]) { const a = X(uY(-.32), s), b = X(uY(.48), s); x.beginPath(); x.roundRect(Math.min(a, b), vZ(zc + .15), Math.abs(b - a), vZ(zc - .15) - vZ(zc + .15), 3); x.stroke(); }
      x.fillStyle = '#26324a'; const ua = uY(.1) * W; x.fillRect(ua, vZ(2.56), W - 2 * ua, vZ(2.3) - vZ(2.56)); x.fillStyle = BL; for (const f of [.4, .5, .6]) x.fillRect(f * W - 1.5, vZ(2.56), 3, vZ(2.3) - vZ(2.56));
    });
  }
  const LIB = {
    mx: { cola: NAVY, motor: NAVY, aro: ROJO, franjas: [[-.2, .03, ROJO], [-.27, -.22, NAVY]] },
    bo: { cola: AZUL, motor: AZUL, aro: AMA, franjas: [[.03, .11, ROJO], [-.06, .02, AMA], [-.15, -.07, VERDE]] }
  };
  for (const L of Object.values(LIB)) L.mat = new T.MeshStandardMaterial({ map: texAvion(L), roughness: .4, envMapIntensity: .45 });
  const extr = (pts, d, bev) => { const s = new T.Shape(); pts.forEach((p, i) => { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); }); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 2 }); g.translate(0, 0, -d / 2); return g; };
  const geoAla = extr([[0, 1.0], [3.0, -.1], [3.1, -.62], [0, -1.0]], .1, .05).rotateX(PI / 2);
  const geoCola = extr([[1.3, 0], [2.5, 1.65], [3.15, 1.65], [2.95, 0]], .12, .06).rotateY(PI / 2);
  const geoEstab = extr([[0, -2.0], [1.5, -2.55], [1.5, -2.9], [0, -2.8], [-1.5, -2.9], [-1.5, -2.55]], .09, .04).rotateX(PI / 2);
  function avion(L) {
    const g = new T.Group(), M = K.M, fus = new T.Mesh(geoFus, L.mat); fus.castShadow = true; fus.receiveShadow = true; g.add(at(fus, 0, FY, 0));
    const aD = M(geoAla, BL), aI = M(geoAla, BL); aD.rotation.z = .07; aI.rotation.z = PI - .07; g.add(at(aD, .3, FY - .5, .15), at(aI, -.3, FY - .5, .15));
    for (const s of [1, -1]) {
      const ex = s * 1.55, ey = .72, ez = .75;
      g.add(at(rot(K.cyl(.34, .3, 1.3, L.motor), PI / 2, 0, 0), ex, ey, ez), at(rot(K.cyl(.35, .35, .18, L.aro), PI / 2, 0, 0), ex, ey, ez + .45));
      g.add(at(rot(K.cyl(.26, .26, .05, '#39414f'), PI / 2, 0, 0), ex, ey, ez + .66), at(K.ball(.11, '#e9edf2'), ex, ey, ez + .68));
      g.add(at(rot(K.box(.07, .5, .45, L.cola, { r: .3 }), 0, 0, -s * .2), s * 3.44, 1.47, -.25), at(K.ball(.07, s > 0 ? '#ff4d4d' : '#3ee07a'), s * 3.42, 1.22, .04));
      g.add(at(K.cyl(.06, .06, .7, '#9aa3ae'), s * .62, .62, -.3), at(rot(K.cyl(.27, .27, .22, '#2a2a30'), 0, 0, PI / 2), s * .62, .27, -.3), at(rot(K.cyl(.12, .12, .24, '#cfd4dc'), 0, 0, PI / 2), s * .62, .27, -.3));
    }
    g.add(at(M(geoCola, L.cola), 0, FY + .2, 0), at(M(geoEstab, BL), 0, FY + .32, 0));
    g.add(at(K.cyl(.05, .05, .5, '#9aa3ae'), 0, .44, 2.0), at(rot(K.cyl(.19, .19, .16, '#2a2a30'), 0, 0, PI / 2), 0, .19, 2.0), at(K.ball(.08, '#ff4d4d'), 0, FY + RF + .02, -.4));
    return g;
  }
  function avioneta() {   // la chiquita del hangar (mira a +z)
    const g = new T.Group(), R = '#ff6b5a';
    g.add(at(rot(K.cap(.36, 1.7, R), PI / 2, 0, 0), 0, .75, 0), at(K.E(.3, .2, .34, '#3e5670', { gloss: 1 }), 0, 1.02, .35), at(K.box(4.2, .1, .75, BL, { r: .4 }), 0, 1.12, .2));
    g.add(at(K.box(.08, .7, .55, R, { r: .3 }), 0, 1.15, -1.1), at(K.box(1.5, .07, .4, BL, { r: .4 }), 0, .85, -1.1), at(K.ball(.13, BL), 0, .75, 1.22), at(caja(.07, 1.1, .1, '#3b3340'), 0, .75, 1.3));
    for (const s of [1, -1]) g.add(at(rot(K.cyl(.16, .16, .1, '#2a2a30'), 0, 0, PI / 2), s * .45, .16, .3), at(K.cyl(.03, .03, .5, '#9aa3ae'), s * .4, .4, .3));
    g.add(at(rot(K.cyl(.1, .1, .08, '#2a2a30'), 0, 0, PI / 2), 0, .1, -1.0));
    return g;
  }
  function avionVivo(L, nombre) { const a = new T.Group(); a.add(funde(avion(L))); a.rotation.order = 'YXZ'; a.userData.siempre = true; a.name = nombre; vivo.add(a); return a; }

  /* ---------- pistas (con rayas, números y lucecitas) ---------- */
  const texNum = lienzo(256, 128, (x, W, H) => { x.fillStyle = ASF; x.fillRect(0, 0, W, H); escribe(x, '09', 64, 68, 116, 100, RAYA, 700); escribe(x, '27', 192, 68, 116, 100, RAYA, 700); });
  const matNum = new T.MeshStandardMaterial({ map: texNum, roughness: .85, envMapIntensity: .32 });
  const numero = (cual, x, y, z, ry) => { const gg = new T.PlaneGeometry(2.1, 2.1), uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .5 + cual * .5); const m = new T.Mesh(gg, matNum); m.rotation.order = 'YXZ'; m.rotation.set(-PI / 2, ry, 0); m.receiveShadow = true; m.castShadow = false; return at(m, x, y, z); };
  function pista(g, x0, x1, zc, y, w, pads, luces) {
    const L = x1 - x0, xc = (x0 + x1) / 2, r = (a, b, x, z) => g.add(at(caja(a, .02, b, RAYA, { mate: 1 }), x, y + .1, z));
    g.add(at(caja(L, .12, w, ASF, { mate: 1 }), xc, y + .03, zc));
    for (const px of pads) g.add(at(K.cyl(2.95, 2.95, .1, ASF, { mate: 1 }), px, y + .03, zc));
    for (const s of [1, -1]) r(L - 1.2, .14, xc, zc + s * (w / 2 - .3));
    for (let x = x0 + 7.6; x < x1 - 8.5; x += 3.6) r(1.9, .2, x + .95, zc);
    for (const [xe, sx] of [[x0, 1], [x1, -1]]) {
      for (let i = 0; i < 4; i++) for (const s of [1, -1]) r(2.2, .26, xe + sx * 1.8, zc + s * (.42 + i * .44));
      for (const s of [1, -1]) r(3.0, .5, xe + sx * 10.2, zc + s * 1.0);
      g.add(numero(sx > 0 ? 0 : 1, xe + sx * 5.2, y + .102, zc, sx > 0 ? -PI / 2 : PI / 2));
    }
    for (let x = x0 + .5; x <= x1 - .4; x += 4) for (const s of [1, -1]) luces.push([x, y + .1, zc + s * (w / 2 + .18), '#fff2c4']);
    for (const s of [-1, -.5, 0, .5, 1]) { luces.push([x0 - .3, y + .1, zc + s * (w / 2 - .35), '#5dff8a']); luces.push([x1 + .3, y + .1, zc + s * (w / 2 - .35), '#5dff8a']); }
  }
  function farolitos(lista) {
    const im = new T.InstancedMesh(new T.SphereGeometry(.12, 8, 6), new T.MeshBasicMaterial({ color: '#ffffff' }), lista.length), o = new T.Object3D(), c = new T.Color();
    lista.forEach((l, i) => { o.position.set(l[0], l[1], l[2]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(l[3])); });
    im.castShadow = false; im.receiveShadow = false; im.computeBoundingSphere(); im.name = 'ae-luces'; ctx.raiz.add(im); return im;
  }

  /* ---------- piezas de los dos aeropuertos ---------- */
  function torre(o) {
    const t = new T.Group(), H = o.h, rA = y => lerp(1.3, 1.0, y / H);
    t.add(at(K.cyl(1.0, 1.3, H, o.base), 0, H / 2, 0), at(K.cyl(1.5, 1.6, .3, o.banda), 0, .15, 0));
    for (const y of o.bandas) t.add(at(K.cyl(rA(y) + .05, rA(y) + .05, .32, o.banda), 0, y, 0));
    for (const y of [H * .42, H * .72]) t.add(at(K.box(.4, .55, .12, '#3e5670', { r: .3 }), 0, y, rA(y) + .03));
    t.add(at(K.box(.9, 1.6, .14, o.puerta, { r: .3 }), 0, .95, 1.27));
    t.add(at(K.cyl(1.7, 1.15, .55, o.banda), 0, H + .25, 0), at(K.cyl(1.55, 1.62, 1.45, '#5d8fae', { gloss: 1 }), 0, H + 1.25, 0));
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; t.add(rot(at(caja(.12, 1.5, .14, o.marco), Math.sin(a) * 1.6, H + 1.25, Math.cos(a) * 1.6), 0, a, 0)); }
    t.add(at(K.cyl(1.95, 1.8, .28, o.techo), 0, H + 2.1, 0), at(K.cyl(1.0, 1.45, .45, o.techo), 0, H + 2.45, 0));
    t.add(at(K.cyl(.05, .05, 1.5, '#ffffff'), 0, H + 3.4, 0), at(K.ball(.16, '#ff4d4d', { glow: .9 }), 0, H + 4.2, 0));
    return t;
  }
  function manga(x, z, y, fase) {   // manga de viento: el poste quieto y la manga que se mece
    pon(G(at(K.cyl(.08, .1, 3.4, '#e9edf2'), 0, 1.7, 0), at(K.cyl(.32, .38, .2, '#9aa3ae'), 0, .1, 0), at(K.ball(.12, '#ff4d4d'), 0, 3.48, 0)), x, z, 0, { y });
    const sk = new T.Group(); let r = .34; for (let i = 0; i < 4; i++) { sk.add(at(rot(K.cyl(r - .055, r, .46, i % 2 ? '#ffffff' : '#ff7a2a'), PI / 2, 0, 0), 0, 0, .27 + i * .46)); r -= .055; }
    sk.add(at(K.torus(.35, .04, '#9aa3ae'), 0, 0, .03), at(K.cyl(.03, .03, .4, '#9aa3ae'), 0, .2, 0));
    const pv = new T.Group(); pv.add(funde(sk)); pv.rotation.order = 'YXZ'; pv.position.set(x, y + 3.2, z); pv.name = 'ae-manga'; vivo.add(pv);
    ctx.anim(t => { pv.rotation.y = 1.25 + Math.sin(t * .7 + fase) * .35 + Math.sin(t * 2.3 + fase) * .08; pv.rotation.x = .22 + Math.sin(t * 1.9 + fase) * .08; });
  }
  function radar(x, z, y) {
    pon(G(at(K.cyl(.55, .75, .5, '#cfd4dc'), 0, .25, 0), at(K.cyl(.14, .18, 3.2, '#e9edf2'), 0, 1.9, 0), at(K.cyl(.32, .32, .3, '#9aa3ae'), 0, 3.55, 0)), x, z, 0, { y });
    const an = new T.Group(); an.add(at(rot(K.box(2.6, .75, .16, '#f4f6f8', { r: .35 }), -.3, 0, 0), 0, .5, .12), at(K.cyl(.07, .07, .55, '#9aa3ae'), 0, .27, 0), at(K.ball(.1, '#ff4d4d'), 0, .95, .05), at(caja(.5, .2, .3, '#9aa3ae'), 0, .5, -.15));
    const rr = new T.Group(); rr.add(funde(an)); rr.position.set(x, y + 3.7, z); rr.name = 'ae-radar'; vivo.add(rr); ctx.anim(t => { rr.rotation.y = t * 1.6; });
  }
  const palma = (x, z, y, h) => pon(P.palma(h, az(.15, .4)), x, z, 0, { y });
  const maceta = (c1, flores) => { const g = G(at(K.cyl(.38, .3, .5, c1), 0, .25, 0), at(K.ball(.4, '#4fb56c'), 0, .62, 0)); flores.forEach((f, i) => g.add(at(K.ball(.11, f), Math.sin(i * 2.2) * .3, .82 + (i % 2) * .1, Math.cos(i * 2.2) * .3))); return g; };
  const geoBoveda = (r, len) => { const g = new T.CylinderGeometry(r, r, len, 26, 1, false, -PI / 2, PI); g.rotateZ(PI / 2); g.rotateX(-PI / 2); return g; };
  // gente: viajeros con su maleta de rueditas y cholitas con pollera, bombín y aguayo
  const viajero = () => { const p = ctx.peaton({}); p.add(at(funde(G(at(K.box(.44, .6, .26, elige([CORAL, TURQ, AMA, '#b06be0', AZUL]), { r: .25 }), 0, .36, 0), at(K.cyl(.025, .025, .45, '#3b3340'), 0, .88, 0), at(K.ball(.06, '#2a2a30'), .14, .05, .08), at(K.ball(.06, '#2a2a30'), -.14, .05, .08))), .55, 0, -.3)); return p; };
  const cholita = () => { const p = ctx.peaton({ piel: '#b97c56', pelo: '#15151a', largo: true, ropa: elige(['#b0306b', '#e8554e', AZUL]), pant: '#6b4a32', gorro: '#3b3340' }); const k = K.ball(.26, '#3b3340'); k.scale.y = .8; p.add(funde(G(at(K.cyl(.3, .52, .56, elige(['#ff8fb1', '#39b97a', '#ffd23e', '#8a2f3a'])), 0, .62, 0), at(K.box(.62, .5, .3, '#e8554e', { r: .3 }), 0, 1.1, -.32), at(caja(.64, .06, .32, AMA), 0, 1.0, -.32), at(caja(.64, .06, .32, '#39b97a'), 0, 1.2, -.32), at(k, 0, 2.0, 0)))); return p; };
  const LUCES_P = [], LUCES_A = [];

  /* =============================== AEROPUERTO DE LA PLAYA =============================== */
  const YP = alto(-36, 103), PYP = YP + .09;
  {
    const g = new T.Group(); ctx.est.add(g);
    pista(g, -60, -12, 103, YP, 4.8, [-57.4, -14.6], LUCES_P);
    // plataforma, plaza de la entrada y rayas amarillas
    g.add(at(caja(30, .1, 8.2, '#c9cdd5', { mate: 1 }), -35.5, YP + .01, 96.3), at(caja(21, .1, 3.4, '#efe3c8', { mate: 1 }), -35, YP + .01, 85.3), at(caja(2.4, .1, 2.0, '#efe3c8', { mate: 1 }), -35, YP + .01, 82.8));
    for (const px of [-43.5, -35.5]) g.add(at(caja(.14, .02, 6.6, AMA, { mate: 1 }), px, YP + .07, 97.2));
    g.add(at(caja(26, .02, .14, AMA, { mate: 1 }), -35.5, YP + .07, 92.6));
    // terminal (mira al norte, al camino)
    const t = new T.Group(), W = 14, D = 4.5, H = 3.2;
    t.add(at(K.box(W + .6, .3, D + .6, '#e9dcc0', { r: .2 }), 0, .15, 0), at(K.box(W, H, D, CREMA, { r: .05 }), 0, .3 + H / 2, 0));
    for (const s of [1, -1]) {
      t.add(at(caja(W - 1.4, 1.55, .08, VID, { gloss: 1 }), 0, 1.75, s * (D / 2 + .03)), at(caja(W + .1, .24, .2, TURQ), 0, 3.05, s * (D / 2 + .05)));
      for (let x = -W / 2 + .7; x <= W / 2 - .69; x += 1.26) t.add(at(caja(.14, 1.65, .14, '#ffffff'), x, 1.75, s * (D / 2 + .05)));
    }
    const bov = K.M(geoBoveda(D / 2 + .55, W + .9), TURQ); bov.scale.y = .52; t.add(at(bov, 0, .3 + H, 0));
    t.add(at(K.box(5.6, .26, 2.4, CORAL, { r: .3 }), 0, 2.85, D / 2 + 1.1));
    for (const s of [1, -1]) t.add(at(K.cyl(.13, .15, 2.6, '#ffffff'), s * 2.45, 1.6, D / 2 + 2.0));
    t.add(at(caja(2.6, 2.1, .1, '#5d8fae', { gloss: 1 }), 0, 1.35, D / 2 + .09), at(caja(.08, 2.1, .14, '#ffffff'), 0, 1.35, D / 2 + .12));
    t.add(at(K.box(7.4, 1.25, .24, '#ffffff', { r: .35 }), 0, 4.05, D / 2 + .45), at(lamina(texNomPlaya, 7.0, 1.0), 0, 4.05, D / 2 + .58));
    t.add(at(K.box(4.0, 2.2, .2, '#27323f', { r: .2 }), -4.35, 1.85, D / 2 + .14), at(lamina(texSal, 3.7, 1.85, true), -4.35, 1.85, D / 2 + .25));
    t.add(at(K.box(1.4, 1.4, .16, '#ffffff', { r: .45 }), 4.6, 2.2, D / 2 + .14), at(rot(K.cyl(.55, .55, .06, '#27323f'), PI / 2, 0, 0), 4.6, 2.2, D / 2 + .24));   // reloj
    t.add(at(rot(caja(.06, .42, .04, '#ffffff'), 0, 0, .9), 4.6 + .12, 2.29, D / 2 + .29), at(caja(.06, .3, .04, '#ffffff'), 4.6, 2.32, D / 2 + .3));
    pon(t, -35, 89.25, 0, { y: YP, ry: PI });
    // pasarelas hacia los aviones estacionados
    for (const px of [-43.5, -35.5]) pon(G(at(K.box(.95, .95, 2.3, '#e9edf2', { r: .2 }), 0, 2.15, 0), at(caja(.98, .3, 2.32, VID, { gloss: 1 }), 0, 2.2, 0), at(K.box(1.2, 1.1, 1.0, '#e9edf2', { r: .25 }), .15, 2.1, 1.5), at(K.cyl(.12, .14, 1.6, '#9aa3ae'), .15, .8, 1.5), at(caja(.7, .22, .4, '#3b3340'), .15, .11, 1.5)), px - 1.6, 92.75, 0, { y: YP });
    // aviones estacionados (miran a la terminal), su gente y la pipa de combustible
    pon(avion(LIB.mx), -43.5, 96.6, 0, { y: PYP - .04, ry: PI }); pon(avion(LIB.bo), -35.5, 96.6, 0, { y: PYP - .04, ry: PI });
    const pipa = G(at(K.box(1.5, 1.2, 1.3, AMA, { r: .25 }), 0, 1.0, 1.25), at(caja(1.3, .5, .1, '#3e5670', { gloss: 1 }), 0, 1.3, 1.92), at(rot(K.cap(.62, 1.7, '#f4f6f8'), PI / 2, 0, 0), 0, 1.25, -.75), at(rot(K.cyl(.65, .65, .25, ROJO), PI / 2, 0, 0), 0, 1.25, -.75), at(caja(1.4, .25, 3.8, '#5b6472'), 0, .5, 0));
    for (const sx of [1, -1]) for (const sz of [1.3, -.4, -1.35]) pipa.add(at(rot(K.cyl(.32, .32, .24, '#2a2a30'), 0, 0, PI / 2), sx * .72, .32, sz));
    pon(pipa, -48.6, 95.2, 0, { y: YP + .06, ry: .25 });
    const marshal = ctx.peaton({ ropa: '#ff8a3c', pant: '#27323f', gorro: AMA }); marshal.brazos.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * 2.4; b.add(at(K.cyl(.05, .05, .5, '#ff5a2a', { glow: .5 }), 0, -.75, 0)); }); pon(marshal, -39.5, 93.3, 0, { y: YP + .06, ry: .1 });
    pon(ctx.peaton({ ropa: '#ff8a3c', pant: '#27323f', gorro: AMA }), -46.6, 93.6, 0, { y: YP + .06, ry: -2.2 });
    // torre de control, radar, manga de viento y hangar con su avioneta
    pon(torre({ h: 7.2, base: '#ffffff', banda: CORAL, bandas: [2.4, 4.8], marco: '#ffffff', techo: TURQ, puerta: TURQ }), -54.5, 89.6, 0, { y: YP, ry: PI });
    radar(-59.3, 93.2, YP); manga(-50.5, 99.3, YP, 0);
    const hg = new T.Group(), RH = 2.7, LH = 6.4;   // bajito, para que no tape el despegue desde el camino
    hg.add(at(K.M(geoBoveda(RH, LH), '#a9cbe0'), 0, .4, 0), at(caja(LH + .4, .4, 2 * RH + .4, '#e9dcc0'), 0, .2, 0));   // bóveda con el eje en x: la puerta mira al oeste
    for (let i = 0; i < 5; i++) hg.add(at(rot(K.torus(RH + .02, .09, '#ffffff', PI), 0, PI / 2, 0), -LH / 2 + .2 + i * (LH - .4) / 4, .4, 0));
    const hueco = new T.Mesh(new T.CircleGeometry(RH - .3, 26, 0, PI), K.mat('#2a3140')); hueco.rotation.y = -PI / 2; hg.add(at(hueco, -LH / 2 - .02, .4, 0));
    hg.add(at(rot(K.torus(RH - .15, .16, CORAL, PI), 0, PI / 2, 0), -LH / 2 - .04, .4, 0));
    const av = avioneta(); av.rotation.y = -PI / 2; hg.add(at(av, -LH / 2 - 1.5, .02, 0));
    pon(hg, -15.2, 91.4, 0, { y: YP });
    // cercas bajas al norte, palmeras, bancas y macetas
    pon(P.cerca(15, '#ffffff', .8), -53.5, 84.3, 0, { y: YP }); pon(P.cerca(12, '#ffffff', .8), -17.5, 84.3, 0, { y: YP });
    for (const [x, z, h] of [[-57.4, 87.2, 5.4], [-61, 86.6, 6.6], [-10.6, 85.8, 6.0], [-52, 107.9, 6.4], [-40.5, 108.0, 5.6], [-28.5, 107.9, 6.8], [-18.5, 108.0, 5.9]]) palma(x, z, YP, h);
    for (const [x, ry] of [[-41.2, PI], [-28.8, PI]]) pon(P.banca(TURQ), x, 85.8, 0, { y: YP + .06, ry });
    for (const x of [-45.2, -38.9, -31.1, -24.8]) pon(maceta(CORAL, ['#ff8fb1', '#ffffff', AMA, '#ff5a5a']), x, 86.4, 0, { y: YP + .06 });
    // luces que corren sobre el mar hacia la pista (la aproximación llega desde el oeste)
    for (let i = 0; i < 5; i++) { const x = -64.4 - i * 2; pon(G(at(K.cyl(.09, .11, 2.6, '#e9edf2'), 0, -1.3 + .2, 0), at(caja(.5, .08, .5, '#9aa3ae'), 0, .02, 0)), x, 103, 0, { y: YP + .2 }); }
    ctx.lugar('aeropuertoPlaya', { x: -36, z: 96, d: 50, az: -.45, el: .5, n: 'Aeropuerto de la Playa', zona: 'La Playa' });
  }
  // las lucecitas del mar se encienden una tras otra
  {
    const im = new T.InstancedMesh(new T.SphereGeometry(.16, 8, 6), new T.MeshBasicMaterial({ color: '#fff6c8' }), 5), o = new T.Object3D(); im.castShadow = false; im.frustumCulled = false; im.name = 'ae-luces';
    ctx.raiz.add(im);
    ctx.anim(t => { const k = Math.floor(t * 7) % 8; for (let i = 0; i < 5; i++) { o.position.set(-64.4 - i * 2, YP + .32, 103); o.scale.setScalar(4 - i === k ? 1.35 : .55); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; });
  }
  // carrito de maletas que da vueltas por la plataforma
  {
    const ruta = ctx.ruta([[-30.4, 93.4], [-23.4, 93.4], [-21.7, 96.0], [-23.4, 98.7], [-30.4, 98.7], [-31.6, 96.0]], true);
    const ruedas = (g, y) => { for (const sx of [1, -1]) for (const sz of [.38, -.38]) g.add(at(rot(K.cyl(.17, .17, .12, '#2a2a30'), 0, 0, PI / 2), sx * .42, y, sz)); };
    const tr = G(at(K.box(.85, .5, 1.1, AMA, { r: .3 }), 0, .5, 0), at(K.box(.7, .55, .1, '#3b3340', { r: .2 }), 0, .95, -.28), at(K.box(.5, .1, .4, '#3b3340', { r: .3 }), 0, .82, -.05)); ruedas(tr, .17);
    const piezas = [funde(tr)];
    for (let k = 0; k < 2; k++) { const c = G(at(caja(.85, .1, 1.2, '#9aa3ae'), 0, .4, 0), at(caja(.06, .4, 1.2, '#9aa3ae'), .42, .62, 0), at(caja(.06, .4, 1.2, '#9aa3ae'), -.42, .62, 0)); ruedas(c, .17); [[CORAL, -.2, .6, .25], [TURQ, .18, .6, -.28], ['#b06be0', 0, .92, 0], [AMA, .1, .6, .28]].forEach(([cl, x, y, z]) => c.add(at(K.box(.42, .3, .5, cl, { r: .3 }), x, y, z))); piezas.push(funde(c)); }
    piezas.forEach(p => { p.name = 'ae-carrito'; vivo.add(p); });
    let d = 0; ctx.anim((t, dt) => { d += 2.2 * Math.min(.1, dt || .016); piezas.forEach((p, i) => { const q = ruta(d - i * 1.45); p.position.set(q.x, YP + .06, q.z); p.rotation.y = q.ang; }); });
  }
  ctx.gente([[-43.6, 84.3], [-26.4, 84.3]], { n: 3, vel: 1.05, dy: .07, pausa: 2.5, hacer: () => viajero() }).forEach(p => { p.name = 'ae-gente'; });

  /* =============================== AEROPUERTO DE EL ALTO =============================== */
  const YA = alto(60, -12.7), PYA = YA + .09;
  {
    const g = new T.Group(); ctx.est.add(g);
    pista(g, 47.5, 73.6, -12.7, YA, 4.4, [50.4, 70.6], LUCES_A);
    g.add(at(caja(19.5, .1, 5.2, '#cdbfa8', { mate: 1 }), 59.6, YA + .01, -20.5));   // explanada de piedra de la terminal
    // terminal chiquita de adobe con aguayos (el frente mira a la pista)
    const t = new T.Group(), W = 9, D = 4, H = 3.0;
    t.add(at(K.box(W + .5, .45, D + .5, PIEDRA, { r: .15 }), 0, .22, 0), at(K.box(W, H, D, ADOBE, { r: .05 }), 0, .45 + H / 2, 0), at(K.box(W + .3, .35, D + .3, TEJA, { r: .15 }), 0, .45 + H + .12, 0));
    for (const [w, x, z, ry] of [[W, 0, D / 2 + .02, 0], [W, 0, -D / 2 - .02, PI], [D, W / 2 + .02, 0, PI / 2], [D, -W / 2 - .02, 0, -PI / 2]]) { const m = aguayo(w, .5); m.rotation.y = ry; t.add(at(m, x, .45 + H - .42, z)); }
    for (const x of [-2.9, 0, 2.9]) t.add(at(caja(1.5, 1.1, .1, VID, { gloss: 1 }), x, 1.5, D / 2 + .04), at(rot(K.cyl(.75, .75, .1, VID, { gloss: 1 }), PI / 2, 0, 0), x, 2.05, D / 2 + .04), at(caja(1.75, .14, .24, MADERA), x, .92, D / 2 + .1), at(rot(K.torus(.8, .07, MADERA, PI), 0, 0, 0), x, 2.05, D / 2 + .1));
    t.add(at(caja(.1, 2.0, 1.4, MADERA), -W / 2 - .04, 1.45, 0), at(rot(K.cyl(.7, .7, .1, MADERA), 0, 0, PI / 2), -W / 2 - .04, 2.45, 0), at(caja(.12, .1, .1, AMA), -W / 2 - .1, 1.45, .45));
    t.add(at(K.box(3.4, .25, 1.6, TEJA, { r: .2 }), 0, 3.0, D / 2 + .75)); for (const s of [1, -1]) t.add(at(K.box(.32, 2.55, .32, ADOBE2, { r: .2 }), s * 1.5, 1.72, D / 2 + 1.35));
    // la chakana (cruz andina escalonada) en el muro del camino
    for (const [w, h] of [[1.1, .38], [.38, 1.1], [.74, .74]]) t.add(at(caja(.08, h, w, '#8a5a3a'), -W / 2 - .06, 3.0, 1.55));
    const sg = new T.Group(); sg.add(at(K.box(6.4, 1.55, .22, '#fff3e0', { r: .3 }), 0, 1.15, 0), at(lamina(texNomAlto, 6.1, 1.33), 0, 1.15, .12)); for (const s of [1, -1]) sg.add(at(K.cyl(.08, .08, .8, MADERA), s * 2.4, .2, -.05));
    sg.rotation.y = -.45; t.add(at(sg, -.4, .45 + H + .3, .3));
    pon(t, 57.6, -20.6, 0, { y: YA });
    // letrero bajito junto al camino, para quien llega por el oeste
    pon(G(at(K.box(4.0, 1.15, .22, '#fff3e0', { r: .3 }), 0, 1.25, 0), at(lamina(texNomAlto, 3.8, .98), 0, 1.25, .12), at(K.box(4.4, .5, .5, PIEDRA, { r: .25 }), 0, .25, 0), at(K.box(.3, .7, .3, PIEDRA, { r: .2 }), 1.5, .6, 0), at(K.box(.3, .7, .3, PIEDRA, { r: .2 }), -1.5, .6, 0)), 51.4, -21.4, 0, { y: YA, ry: -PI / 2 + .25 });
    pon(torre({ h: 6.2, base: ADOBE, banda: TEJA, bandas: [2.2, 4.2], marco: MADERA, techo: TEJA, puerta: MADERA }), 67.2, -20.5, 0, { y: YA, ry: -.4 });
    manga(65.6, -17.4, YA, 2);
    // kantutas en maceta junto a la puerta y matas de paja brava
    for (const z of [-21.6, -19.6]) pon(maceta(TEJA, ['#e8403a', AMA, '#2fa35a', '#e8403a']), 52.6, z, 0, { y: YA + .06 });
    const paja = () => { const p = new T.Group(); for (let i = 0; i < 5; i++) p.add(rot(at(K.cone(.12, .7 + (i % 3) * .15, elige(['#d9c27a', '#c9ad66', '#e3cf8c'])), Math.sin(i * 2.4) * .14, .35, Math.cos(i * 2.4) * .14), Math.cos(i * 2.4) * .25, 0, -Math.sin(i * 2.4) * .25)); return p; };
    for (const [x, z] of [[63.2, -22.6], [64.5, -22.2], [69.8, -22.4], [70.4, -18.2], [62.9, -18.1], [54.2, -17.4], [61.0, -22.8]]) pon(paja(), x, z, 0, { y: YA });
    for (const [x, z, r] of [[69.4, -22.9, .5], [53.2, -23.1, .4]]) pon(P.roca(r, '#9a8a80'), x, z, 0, { y: YA });
    ctx.lugar('aeropuertoAlto', { x: 60, z: -15, d: 36, az: -.75, el: .42, n: 'Aeropuerto de El Alto', zona: 'La Altura' });
  }
  // la llama curiosa: el cuerpo quieto y la cabeza que sigue a los aviones
  const LLX = 62.6, LLZ = -17.4, LLR = 0;
  const llamaCab = new T.Group();
  {
    const LAN = '#f3e6cf', LAN2 = '#e6d0aa', cu = new T.Group();
    cu.add(at(K.E(.42, .46, .78, LAN), 0, 1.15, 0), at(K.ball(.16, LAN), 0, 1.32, -.76));
    for (const [x, z] of [[.22, .45], [-.22, .45], [.22, -.45], [-.22, -.45]]) cu.add(at(K.cyl(.1, .085, .85, LAN2), x, .5, z), at(K.ball(.09, '#5a4636'), x, .06, z));
    cu.add(at(K.box(.92, .1, .78, '#e8554e', { r: .3 }), 0, 1.58, -.05), at(caja(.94, .11, .16, AMA), 0, 1.59, -.05), at(caja(.94, .12, .08, '#2f7fd6'), 0, 1.6, .2), at(caja(.94, .12, .08, '#39b97a'), 0, 1.6, -.3));
    for (const s of [1, -1]) for (const z of [-.35, .25]) cu.add(at(K.ball(.07, s > 0 ? '#ff5fa2' : AMA), s * .47, 1.42, z));
    pon(cu, LLX, LLZ, 0, { y: YA, ry: LLR, s: .9 });
    const cb = new T.Group();
    cb.add(at(K.cap(.16, .6, LAN), 0, .4, 0), at(K.E(.21, .23, .33, LAN), 0, .95, .1), at(K.E(.15, .14, .2, LAN2), 0, .88, .37), at(K.ball(.045, '#3b3340'), 0, .91, .56));
    for (const s of [1, -1]) cb.add(at(K.ball(.05, '#2a2228'), s * .15, 1.02, .24), at(rot(K.cone(.07, .3, LAN), 0, 0, -s * .25), s * .12, 1.24, .02), at(K.ball(.075, '#ff5fa2'), s * .19, 1.42, .02));
    llamaCab.add(funde(cb)); llamaCab.rotation.order = 'YXZ'; llamaCab.scale.setScalar(.9); llamaCab.position.set(LLX, YA + 1.3 * .9, LLZ + .52 * .9); llamaCab.name = 'ae-llama'; vivo.add(llamaCab);
  }
  ctx.gente([[56.2, -17.3], [61.4, -17.3]], { n: 2, vel: .8, pausa: 4, dy: .07, hacer: () => cholita() }).forEach(p => { p.name = 'ae-gente'; });
  farolitos(LUCES_P); farolitos(LUCES_A);

  /* =============================== LOS VUELOS =============================== */
  // Cada avión sigue una curva suave de punta a punta: carrera, rotación, ascenso, viraje, crucero, aproximación, toque,
  // frenado y el rodaje hasta quedar listo para salir otra vez. Los puntos con 4.º número fijan la velocidad (u/s).
  const PISTAS = [[-63, -8.5, 99, 107.5, PYP], [44, 75.5, -16.5, -9.2, PYA]];
  const vuelta = (xc, zc, R, hx, ld, y) => { const o = []; for (let i = 0; i <= 4; i++) { const a = i / 4 * PI; o.push([xc + hx * R * Math.sin(a), y, zc + ld * R * Math.cos(a)]); } return o; };
  const HP = [-30, 103], HA = [66.6, -12.85];   // en la Playa el avión espera a media pista (escondido tras la terminal)
  const rutaPA = [
    [HP[0], PYP, HP[1], 0], [-25, PYP, 103], [-20, PYP, 103], [-15, PYP + .12, 103, 15],
    [-9, PYP + 1.0, 102.9], [-2, 3.6, 102.4, 17], [6, 6.0, 100.8], [13, 9.0, 97], [19, 14, 89], [23.5, 22, 75, 20], [25.5, 34, 52], [28, 47, 24], [36, 57, -4], [53, 61, -28, 21],
    [78, 62.5, -42], [103, 58, -41], [119, 46, -31], [125, 38, -19, 18], [118, 32, -13.2], [104, 27.5, -12.8, 16.5], [91, 23.8, -12.7], [82, 21.2, -12.7], [76, 19.5, -12.7], [72.5, PYA + .45, -12.7], [69.5, PYA, -12.7, 13.5],
    [63, PYA, -12.7], [57.5, PYA, -12.8, 3], [55, PYA, -13.1, 2.4], [53.1, PYA, -13.9, 2],
    ...vuelta(51.6, -12.7, 1.35, -1, -1, PYA), [53.5, PYA, -11.4, 2.6], [57, PYA, -11.35, 4], [63, PYA, -11.35, 4], [66.9, PYA, -11.35, 2.3],
    ...vuelta(68.6, -12.7, 1.35, 1, 1, PYA), [67.6, PYA, -13.6, 1.4], [HA[0], PYA, HA[1], 0]
  ].map((p, i, a) => (p.length < 4 && (i === 0 || i === a.length - 1)) ? [...p, 0] : p);
  // de El Alto sale hacia el oeste, cruza bajito las tierras del sur y entra a la Playa desde el mar del oeste
  const rutaAP = [
    [HA[0], PYA, HA[1], 0], [62, PYA, -12.7], [57, PYA, -12.7], [52.5, PYA, -12.7, 15],
    [47.5, PYA + .8, -12.5], [42, PYA + 2.2, -11.9, 16.5], [36, PYA + 3.9, -11.0], [30, PYA + 5.8, -10.0], [25, PYA + 8.3, -7.5], [21, 29, -2], [17, 31.5, 8, 18], [8, 33, 22],
    [-10, 33, 38], [-35, 31, 52, 20], [-62, 28, 63], [-88, 24, 72], [-106, 19.5, 82, 18.5], [-115, 15.5, 93], [-110, 12, 102.5], [-96, 8.6, 104.6, 17], [-82, 6.0, 104.8], [-70, 3.9, 104.5],   // algo al sur: al norte hay rocas
    [-62, PYP + .6, 103.6], [-57, PYP, 103.1, 13.5], [-50, PYP, 103], [-43, PYP, 103, 6.5], [-36, PYP, 103, 2.4], [HP[0], PYP, HP[1], 0]
  ];
  function trayecto(pts) {
    const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])), false, 'centripetal'), n = pts.length - 1, SUB = 20, NS = n * SUB + 1;
    const X = new Float32Array(NS), Y = new Float32Array(NS), Z = new Float32Array(NS), S = new Float32Array(NS), TT = new Float32Array(NS), YAW = new Float32Array(NS), PIT = new Float32Array(NS), ROL = new Float32Array(NS), V = new Float32Array(NS), suelo = new Uint8Array(NS), q = new T.Vector3();
    for (let k = 0; k < NS; k++) {
      cv.getPoint(k / (NS - 1), q); let y = q.y;
      for (const r of PISTAS) if (q.x > r[0] && q.x < r[1] && q.z > r[2] && q.z < r[3] && y < r[4] + .05) { y = r[4]; suelo[k] = 1; }
      X[k] = q.x; Y[k] = y; Z[k] = q.z; if (k) S[k] = S[k - 1] + Math.hypot(X[k] - X[k - 1], Y[k] - Y[k - 1], Z[k] - Z[k - 1]);
    }
    const kn = []; pts.forEach((p, j) => { if (p[3] != null) kn.push([S[j * SUB], p[3]]); });
    for (let k = 0, a = 0; k < NS; k++) { while (a < kn.length - 2 && S[k] > kn[a + 1][0]) a++; const [sa, va] = kn[a], [sb, vb] = kn[a + 1], u = Math.max(0, Math.min(1, (S[k] - sa) / Math.max(1e-6, sb - sa))); V[k] = Math.sqrt(Math.max(0, va * va + (vb * vb - va * va) * u)); }
    for (let k = 1; k < NS; k++) TT[k] = TT[k - 1] + 2 * (S[k] - S[k - 1]) / Math.max(.12, V[k] + V[k - 1]);
    for (let k = 0; k < NS; k++) { const a = Math.max(0, k - 1), b = Math.min(NS - 1, k + 1), dx = X[b] - X[a], dy = Y[b] - Y[a], dz = Z[b] - Z[a], dh = Math.hypot(dx, dz); YAW[k] = dh > 1e-4 ? Math.atan2(dx, dz) : (k ? YAW[k - 1] : 0); PIT[k] = suelo[k] ? 0 : Math.atan2(dy, dh) + .05; }
    for (let k = 0; k < NS; k++) { const a = Math.max(0, k - 3), b = Math.min(NS - 1, k + 3), w = dAng(YAW[a], YAW[b]) / Math.max(.05, TT[b] - TT[a]); ROL[k] = suelo[k] ? 0 : Math.max(-.6, Math.min(.6, -Math.atan(V[k] * w / 9.8))); }
    const suave = A => { const B = Float32Array.from(A); for (let k = 0; k < NS; k++) { let s = 0, c = 0; for (let j = Math.max(0, k - 6); j <= Math.min(NS - 1, k + 6); j++) { s += B[j]; c++; } A[k] = s / c; } };
    suave(PIT); suave(ROL); suave(PIT); suave(ROL);
    const dur = TT[NS - 1];
    let toque = 0; for (let k = 1; k < NS; k++) if (suelo[k] && !suelo[k - 1] && S[k] > 60) { toque = TT[k]; break; }
    const en = (t, o) => { t = Math.max(0, Math.min(dur, t)); let lo = 0, hi = NS - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TT[m] <= t) lo = m; else hi = m; } const u = TT[hi] > TT[lo] ? (t - TT[lo]) / (TT[hi] - TT[lo]) : 0; o.x = lerp(X[lo], X[hi], u); o.y = lerp(Y[lo], Y[hi], u); o.z = lerp(Z[lo], Z[hi], u); o.yaw = YAW[lo] + dAng(YAW[lo], YAW[hi]) * u; o.pit = lerp(PIT[lo], PIT[hi], u); o.rol = lerp(ROL[lo], ROL[hi], u); o.v = lerp(V[lo], V[hi], u); return o; };
    return { en, dur, toque };
  }
  const PA = trayecto(rutaPA), AP = trayecto(rutaAP), MEDIO = 40;
  const pose = (fase, o) => { fase = ((fase % 80) + 80) % 80; return fase < MEDIO ? PA.en(fase, o) : AP.en(fase - MEDIO, o); };
  let reloj = 9, salto = true;
  const aviones = [{ a: avionVivo(LIB.mx, 'avion-mx'), d: 0, yaw: 0, pit: 0, rol: 0 }, { a: avionVivo(LIB.bo, 'avion-bo'), d: MEDIO, yaw: 0, pit: 0, rol: 0 }], pz = { x: 0, y: 0, z: 0, yaw: 0, pit: 0, rol: 0, v: 0 };
  const coloca = (o, dt) => { pose(reloj + o.d, pz); o.a.position.set(pz.x, pz.y, pz.z); const k = salto ? 1 : Math.min(1, dt * 7); o.yaw += dAng(o.yaw, pz.yaw) * k; o.pit += (pz.pit - o.pit) * k; o.rol += (pz.rol - o.rol) * k; o.a.rotation.set(-o.pit, o.yaw, o.rol); };
  aviones.forEach(o => coloca(o, 0));
  let llYaw = 0, llPit = 0;
  ctx.anim((t, dt) => {
    dt = Math.min(.1, dt || .016); reloj += dt; aviones.forEach(o => coloca(o, dt)); salto = false;
    // la llama mira al avión que esté más cerca (si no hay, mira de un lado a otro)
    let mejor = null, dm = 55; for (const o of aviones) { const p = o.a.position, d = Math.hypot(p.x - LLX, p.z - LLZ); if (d < dm) { dm = d; mejor = p; } }
    let yw = Math.sin(t * .35) * .7 + Math.sin(t * 1.3) * .15, pt = 0;
    if (mejor) { yw = Math.max(-1.3, Math.min(1.3, dAng(LLR, Math.atan2(mejor.x - LLX, mejor.z - LLZ)))); pt = Math.max(-.2, Math.min(.5, Math.atan2(mejor.y - YA - 2, dm))); }
    llYaw += dAng(llYaw, yw) * Math.min(1, dt * 4); llPit += (pt - llPit) * Math.min(1, dt * 4); llamaCab.rotation.set(-llPit, LLR + llYaw, 0);
  });
  const esPlaya = n => n.x < 0;
  // vuelo: el avión de ese aeropuerto sale ya (si no estaba listo para salir, salta a ese momento).
  // Cuándo asoma el avión en la vista del juego: en la Playa sale de detrás de la terminal; en El Alto pasa junto a la cámara
  const cruza = (R, f) => { const o = {}; for (let t = 0; t < 15; t += .02) { R.en(t, o); if (f(o.x)) return t; } return 1; };
  const ADV_P = Math.max(0, cruza(PA, x => x > -15) - .8), ADV_A = Math.max(0, cruza(AP, x => x < 50) - .6);
  ctx.efecto('vuelo', n => { const adv = esPlaya(n) ? ADV_P : ADV_A, b = Math.floor(reloj / MEDIO) * MEDIO, f = reloj - b;
    if (f < adv - .4) { reloj = b + adv; salto = true; } else if (f > adv + .6) { reloj = b + MEDIO + adv; salto = true; } return 3.5; });
  // aterriza: en la Playa se ve la aproximación sobre el mar (llega del oeste); en El Alto, el toque y la carrera
  ctx.efecto('aterriza', n => { const tl = esPlaya(n) ? AP.toque : PA.toque, meta = tl - (esPlaya(n) ? 2.4 : 1.0), b = Math.floor(reloj / MEDIO) * MEDIO, f = reloj - b;
    if (f < meta) reloj = b + meta; else if (f > tl + 1.2) reloj = b + MEDIO + meta; else return 3; salto = true; return 3; });

  /* =============================== LA MALETA PERDIDA =============================== */
  const mal = new T.Group(), malTapa = new T.Group();
  {
    const base = G(at(K.box(1.3, .34, .9, CORAL, { r: .25 }), 0, .2, 0), at(caja(1.16, .02, .76, '#fff3d6'), 0, .375, 0), at(rot(K.torus(.16, .045, '#3b3340', PI), PI / 2, 0, 0), 0, .2, .44));
    for (const s of [1, -1]) base.add(at(caja(.14, .36, .92, AMA), s * .36, .2, 0));
    for (const [x, z] of [[.5, .32], [-.5, .32], [.5, -.32], [-.5, -.32]]) base.add(at(K.ball(.07, '#3b3340'), x, .03, z));
    const tp = G(at(K.box(1.3, .2, .9, CORAL, { r: .3 }), 0, .1, .45));
    for (const s of [1, -1]) tp.add(at(caja(.14, .22, .92, AMA), s * .36, .1, .45));
    tp.add(at(caja(.36, .03, .26, '#ffffff'), -.1, .215, .6), at(caja(.22, .03, .22, TURQ), .12, .215, .25), at(K.cyl(.11, .11, .03, '#ff8fb1'), -.12, .215, .22));
    malTapa.add(funde(tp)); malTapa.position.set(0, .37, -.45); mal.add(funde(base), malTapa);
    mal.visible = false; mal.userData.siempre = true; vivo.add(mal);
  }
  const junta = geos => { let nv = 0, ni = 0; geos.forEach(g => { nv += g.attributes.position.count; ni += g.index.count; }); const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint16Array(ni); let b = 0, bi = 0; geos.forEach(g => { pos.set(g.attributes.position.array, b * 3); nor.set(g.attributes.normal.array, b * 3); for (let i = 0; i < g.index.count; i++) idx[bi + i] = b + g.index.getX(i); b += g.attributes.position.count; bi += g.index.count; }); const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(pos, 3)); o.setAttribute('normal', new T.BufferAttribute(nor, 3)); o.setIndex(new T.BufferAttribute(idx, 1)); return o; };
  const NR = 14, NMO = 16;
  const ropa = new T.InstancedMesh(junta([new T.BoxGeometry(.46, .05, .52), new T.BoxGeometry(.24, .05, .2).translate(.31, 0, .13), new T.BoxGeometry(.24, .05, .2).translate(-.31, 0, .13)]), new T.MeshStandardMaterial({ color: '#ffffff', roughness: .75 }), NR);
  const mon = new T.InstancedMesh(new T.CylinderGeometry(.17, .17, .05, 12), new T.MeshStandardMaterial({ color: '#ffc93d', roughness: .3, metalness: .25 }), NMO);
  {
    const cl = new T.Color(), COLS = ['#ff8fb1', TURQ, AMA, '#b06be0', '#39b97a', '#ffffff', AZUL, '#ff7a2a', ROJO];
    for (let i = 0; i < NR; i++) ropa.setColorAt(i, cl.set(COLS[i % COLS.length]));
    for (const m of [ropa, mon]) { m.castShadow = false; m.frustumCulled = false; m.visible = false; m.userData.siempre = true; vivo.add(m); }
  }
  const parts = [...Array(NR + NMO)].map((_, i) => ({ m: i < NR ? ropa : mon, i: i < NR ? i : i - NR, tela: i < NR, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, c: 0, wa: 0, wb: 0, wc: 0, piso: 0 }));
  let tM = -1, qM = null, y0M = 0, sueltaR = false, sueltaM = false;
  const o3 = new T.Object3D();
  const suelta = (tela) => { for (const p of parts) if (p.tela === tela) { const a = az(0, PI * 2), v = tela ? az(1.1, 2.8) : az(1.4, 3.4); p.x = qM.x + az(-.2, .2); p.y = y0M + .55; p.z = qM.z + az(-.2, .2); p.vx = Math.sin(a) * v; p.vz = Math.cos(a) * v; p.vy = tela ? az(4.2, 6.2) : az(5.5, 8.5); p.a = az(0, 6); p.b = az(0, 6); p.c = az(0, 6); p.wa = az(-9, 9); p.wb = az(-6, 6); p.wc = az(-9, 9); p.piso = 0; } };
  ctx.efecto('maleta', n => {
    let q = null; for (const s of [1, -1]) { const p = lado(n, 2.8, s); p.dif = Math.abs(p.y - n.y); if (!q || p.dif < q.dif) q = p; }
    qM = q; y0M = Math.max(q.y, n.y - .3); tM = 0; sueltaR = sueltaM = false; mal.rotation.set(0, q.ang, 0); return 2.6;
  });
  ctx.anim((t, dt) => {
    if (tM < 0) return; dt = Math.min(.05, dt || .016); tM += dt; const T2 = tM, S = 1.25;
    if (T2 >= 2.6) { tM = -1; mal.visible = ropa.visible = mon.visible = false; return; }
    const pop = ss(0, .28, T2), sale = 1 - ss(2.2, 2.6, T2), hop = T2 < .95 ? Math.abs(Math.sin(T2 / .95 * PI * 2)) * (1 - T2 / .95 * .6) * .75 : 0;
    mal.visible = true; mal.position.set(qM.x, y0M + hop * S, qM.z); mal.scale.setScalar(S * (.3 + .7 * pop) * sale + .001); mal.rotation.z = T2 < 1 ? Math.sin(T2 * 24) * .07 : 0;
    const abre = ss(.95, 1.18, T2); malTapa.rotation.x = -1.95 * abre - (T2 > 1.18 && T2 < 1.6 ? Math.sin((T2 - 1.18) * 22) * .1 * (1.6 - T2) : 0);
    if (T2 >= 1.0 && !sueltaR) { sueltaR = true; suelta(true); ropa.visible = true; }
    if (T2 >= 1.12 && !sueltaM) { sueltaM = true; suelta(false); mon.visible = true; }
    if (!sueltaR) return;
    const fin = 1 - ss(2.15, 2.55, T2);
    for (const p of parts) {
      if (p.tela ? !sueltaR : !sueltaM) continue;
      if (!p.piso) {
        p.vy -= (p.tela ? 9.5 : 17) * dt; if (p.tela) { p.vx *= 1 - 1.2 * dt; p.vz *= 1 - 1.2 * dt; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.wa * dt; p.b += p.wb * dt; p.c += p.wc * dt;
        const suelo = y0M + .04; if (p.y <= suelo && p.vy < 0) { if (!p.tela && p.vy < -3) { p.vy *= -.35; p.y = suelo; } else { p.y = suelo; p.piso = 1; } }
      } else { p.a *= 1 - Math.min(1, dt * 10); p.c *= 1 - Math.min(1, dt * 10); }
      o3.position.set(p.x, p.y, p.z); o3.rotation.set(p.a, p.b, p.c); o3.scale.setScalar(fin + .001); o3.updateMatrix(); p.m.setMatrixAt(p.i, o3.matrix);
    }
    ropa.instanceMatrix.needsUpdate = true; mon.instanceMatrix.needsUpdate = true;
  });
});
