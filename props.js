'use strict';
/* Piezas comunes para decorar la isla, a escala del mundo nuevo (un muñeco mide 1.5; una casa, 4 o 5).
   PROPS.crea(K, h) devuelve las fábricas: cada una arma un Group con su base en y = 0, mirando hacia +z.
   h trae { rnd, rr, pick, C }. Las piezas propias de cada zona viven en su archivo zona-*.js. */
const PROPS = (() => {
  const T = THREE, PI = Math.PI, { mix } = KIT;
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  function crea(K, h) {
    const { rnd, rr, pick, C } = h, E = K.E, M = K.M, P = {}, f2 = v => +v.toFixed(2);
    const G = (...xs) => { const g = new T.Group(); xs.forEach(x => x && g.add(x)); return g; };
    const sharp = { sharp: 1 }, det = { sharp: 1, raw: 1 };

    // barra entre dos puntos (cables, cuerdas, barandales)
    P.barra = (p, q, r, c, o) => { const a = new T.Vector3(...p), b = new T.Vector3(...q), m = M(new T.CylinderGeometry(r, r, a.distanceTo(b), 6), c, Object.assign({ noShadow: 1 }, o)); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); return m; };

    /* ----- plantas ----- */
    P.palma = (alto = rr(5.2, 7.4), lean = rr(.15, .5)) => {
      const p = new T.Group(), n = 6; let x = 0, y = 0;
      for (let i = 0; i < n; i++) { const L = alto / n, a = lean * (i + .5) / n * 1.4, s = K.cyl(f2(.3 - i * .025), f2(.36 - i * .025), f2(L * 1.14), i % 2 ? C.trunk : C.trunk2); s.rotation.z = -a; p.add(at(s, x + Math.sin(a) * L / 2, y + Math.cos(a) * L / 2, 0)); x += Math.sin(a) * L; y += Math.cos(a) * L; }
      const top = new T.Group(); top.position.set(x, y, 0); p.add(top);
      for (let i = 0; i < 9; i++) { const q = new T.Group(), f = E(1.9, .12, .52, i % 2 ? C.leaf : C.leaf2), f1 = E(1.0, .1, .4, i % 2 ? C.leaf : C.leaf2); f.position.x = 1.6; f1.position.set(3.1, -.5, 0); f1.rotation.z = -.55; q.add(f, f1); q.rotation.y = i / 9 * PI * 2 + .3; q.rotation.z = -.38 - (i % 3) * .14; top.add(q); }
      top.add(at(K.ball(.3, C.nut), .3, -.3, .2), at(K.ball(.28, C.nut), -.22, -.34, -.18), at(K.ball(.26, C.nut), .05, -.4, -.3), at(K.ball(.36, C.leaf2), 0, .1, 0));
      p.rotation.y = rr(0, 6.28); return p;
    };
    P.arbol = (s = 1, c1 = C.leaf, c2 = C.leaf2) => {
      const p = G(at(K.cyl(.26, .36, 1.9, C.trunk), 0, .95, 0), at(K.ball(1.6, c1), 0, 2.9, 0), at(K.ball(1.15, c2), .95, 3.7, .35), at(K.ball(1.0, c2), -.9, 3.5, -.35), at(K.ball(.9, c1), .1, 4.3, -.2), at(K.ball(.8, c1), -.3, 2.6, 1.0));
      p.scale.setScalar(s); p.rotation.y = rr(0, 6.28); return p;
    };
    P.pino = (s = 1, c = '#3f9d6a') => {
      const p = G(at(K.cyl(.2, .28, 1.3, C.trunk), 0, .65, 0), at(K.cone(1.5, 2.2, c), 0, 2.0, 0), at(K.cone(1.2, 2.0, mix(c, '#ffffff', .1)), 0, 3.2, 0), at(K.cone(.85, 1.8, mix(c, '#ffffff', .2)), 0, 4.4, 0));
      p.scale.setScalar(s); return p;
    };
    P.cipres = (s = 1, c = '#3d8f63') => { const p = G(at(K.cyl(.14, .18, .7, C.trunk), 0, .35, 0), at(E(.62, 2.6, .62, c), 0, 3.0, 0)); p.scale.setScalar(s); return p; };
    P.arbusto = (r = .8, c = C.leaf2) => G(at(E(r * 1.3, r, r * 1.1, c), 0, r * .55, 0), at(K.ball(f2(r * .62), mix(c, '#ffffff', .12)), r * .7, r * .7, r * .2));
    P.cactus = (s = 1) => { const c = '#5fae6c', p = G(at(K.cap(.34, 1.9, c), 0, 1.3, 0)); for (const d of [1, -1]) { const b = K.cap(.2, .5, c); b.rotation.z = PI / 2; p.add(at(b, d * .55, 1.3 + d * .25, 0), at(K.cap(.2, .6, c), d * .9, 1.75 + d * .25, 0)); } p.add(at(K.ball(.14, '#ff8fb1'), 0, 2.65, 0)); p.scale.setScalar(s); return p; };
    P.roca = (r = 1, c = C.rock) => { const o = E(r * 1.25, r * .8, r, c), g = G(at(o, 0, r * .3, 0)); if (r > .7) g.add(at(E(r * .6, r * .45, r * .55, mix(c, '#000000', .06)), r * .9, r * .15, r * .3)); g.rotation.y = rr(0, 6.28); return g; };

    /* ----- mobiliario ----- */
    P.farol = (c = '#3d4658', luz = '#ffe9a8') => G(at(K.cyl(.2, .26, .2, c), 0, .1, 0), at(K.cyl(.07, .09, 3.2, c), 0, 1.7, 0), at(K.cyl(.26, .16, .12, c), 0, 3.3, 0), at(K.ball(.3, luz, { glow: 1.6, raw: 1 }), 0, 3.62, 0), at(K.cone(.36, .26, c), 0, 4.0, 0));
    P.banca = (c = C.madera) => G(at(K.box(1.9, .12, .6, c, { r: .3 }), 0, .55, 0), at(K.box(1.9, .5, .1, c, { r: .3 }), 0, .95, -.28), at(K.box(.12, .55, .5, C.hierro, sharp), .75, .27, 0), at(K.box(.12, .55, .5, C.hierro, sharp), -.75, .27, 0));
    // tramo de cerca de largo L a lo largo de x
    P.cerca = (L = 3, c = C.madera, altoC = .9) => { const g = new T.Group(), n = Math.max(2, Math.round(L / 1.4) + 1); for (let i = 0; i < n; i++) g.add(at(K.cyl(.09, .1, altoC, c), -L / 2 + L * i / (n - 1), altoC / 2, 0)); for (const y of [.42, .78]) g.add(at(K.box(f2(L), .09, .07, c, sharp), 0, y * altoC / .9, 0)); return g; };
    // letrero con texto pintado
    P.rotulo = (txt, w = 2.4, alto = .9, bg = '#fffaf0', fg = '#4a3b32') => {
      const c = document.createElement('canvas'); c.width = 384; c.height = Math.round(384 * alto / w); const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
      let sz = c.height * .62; x.font = `600 ${sz}px Fredoka, "Arial Rounded MT Bold", sans-serif`; while (x.measureText(txt).width > c.width * .88 && sz > 12) { sz -= 3; x.font = `600 ${sz}px Fredoka, "Arial Rounded MT Bold", sans-serif`; } x.fillText(txt, c.width / 2, c.height * .54);
      const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, alto), new T.MeshStandardMaterial({ map: tx, roughness: .6 })); m.receiveShadow = true; return m;
    };
    P.letrero = (txt, c = C.madera, bg = '#fffaf0') => G(at(K.cyl(.09, .11, 2.2, c), 0, 1.1, 0), at(K.box(2.6, 1.05, .14, c, { r: .25 }), 0, 2.3, 0), at(P.rotulo(txt, 2.35, .82, bg), 0, 2.3, .08));
    P.bandera = (c = C.oro, alto = 5) => G(at(K.cyl(.1, .12, alto, '#ffffff'), 0, alto / 2, 0), at(K.box(1.8, 1.05, .08, c, { r: .2 }), 1.0, alto - .7, 0), at(K.ball(.17, C.oro, { gloss: 1 }), 0, alto + .12, 0));
    // puesto con toldo de rayas (tienda)
    P.puesto = (c1 = '#f06595', c2 = '#fffaf0') => {
      const g = G(at(K.box(3.0, 1.0, 1.5, C.madera, { r: .12 }), 0, .5, 0), at(K.box(3.2, .12, 1.7, C.madera2, { r: .3 }), 0, 1.06, 0));
      for (const s of [1, -1]) g.add(at(K.cyl(.08, .08, 2.9, '#ffffff'), s * 1.45, 1.45, .7), at(K.cyl(.08, .08, 2.9, '#ffffff'), s * 1.45, 1.45, -.7));
      for (let i = 0; i < 6; i++) { const t = K.box(.56, .12, 2.3, i % 2 ? c1 : c2, { r: .3 }); t.rotation.x = .22; g.add(at(t, -1.4 + i * .56, 2.95, .15)); }
      g.add(at(K.box(.5, .4, .5, '#ffd43b', { r: .2 }), -.9, 1.32, .1), at(K.ball(.24, '#f0564f'), -.1, 1.36, .2), at(K.ball(.22, '#3b9cf2'), .35, 1.34, -.1), at(K.cyl(.2, .16, .5, '#a66bf0'), 1.0, 1.36, .1), at(K.box(.7, .6, .6, C.madera2, { r: .12 }), 2.1, .3, .5), at(K.box(.6, .5, .5, C.madera, { r: .12 }), 2.0, .85, .45));
      return g;
    };
    P.barril = (c = C.madera2) => G(at(K.cyl(.42, .42, 1.0, c), 0, .5, 0), at(K.cyl(.45, .45, .1, C.hierro), 0, .25, 0), at(K.cyl(.45, .45, .1, C.hierro), 0, .78, 0));
    P.caja = (s = .8, c = C.madera) => G(at(K.box(s, s, s, c, { r: .1 }), 0, s / 2, 0), at(K.box(s * 1.04, s * .12, s * 1.04, C.madera2, sharp), 0, s * .5, 0));
    P.cofre = () => { const tapa = K.cyl(.4, .4, 1.2, '#b9743f'); tapa.rotation.z = PI / 2; return G(at(K.box(1.2, .6, .8, '#a8663c', { r: .12 }), 0, .3, 0), at(tapa, 0, .6, 0), at(K.box(1.26, .12, .84, C.oro, sharp), 0, .58, 0), at(K.box(.2, .26, .1, C.oro, { r: .3, gloss: 1 }), 0, .5, .42)); };
    P.sombrilla = (c = '#ffc93d') => {
      const p = G(at(K.cyl(.07, .07, 3.2, '#ffffff'), 0, 1.6, 0), at(K.cone(2.1, .8, c), 0, 3.4, 0), at(K.ball(.13, '#ffffff'), 0, 3.86, 0));
      for (let i = 0; i < 4; i++) { const s = M(new T.ConeGeometry(2.12, .82, 4, 1, true, i * PI / 2 + .2, PI / 4), '#ffffff', { noShadow: 1 }); p.add(at(s, 0, 3.41, 0)); }
      const tw = K.box(1.1, .1, 2.2, mix(c, '#ffffff', .35), { r: .4 }); tw.rotation.y = .3; p.add(at(tw, 1.6, .07, .4)); return p;
    };

    /* ----- construcciones ----- */
    // casa genérica. o: { w, d, alto, muro, techo, tipo: 'teja' | 'plano' | 'paja', pisos, puerta, marco }
    P.casa = (o = {}) => {
      const w = o.w || rr(3.4, 4.4), d = o.d || rr(3.2, 4.0), pisos = o.pisos || 1, al = o.alto || 2.5 * pisos + .2, muro = o.muro || C.muro, techo = o.techo || C.teja, tipo = o.tipo || 'teja', p = new T.Group();
      p.add(at(K.box(f2(w), f2(al), f2(d), muro, { r: .06 }), 0, al / 2, 0), at(K.box(f2(w + .16), .3, f2(d + .16), mix(muro, '#000000', .1), sharp), 0, .15, 0));
      if (tipo === 'teja') { const rf = M(new T.ConeGeometry(Math.max(w, d) * .84, 1.7, 4), techo); rf.rotation.y = PI / 4; rf.scale.set(1, 1, d / w); p.add(at(rf, 0, al + .8, 0)); const rf2 = M(new T.ConeGeometry(Math.max(w, d) * .9, .5, 4), mix(techo, '#000000', .12)); rf2.rotation.y = PI / 4; rf2.scale.set(1, 1, d / w); p.add(at(rf2, 0, al + .2, 0)); }
      else if (tipo === 'paja') { p.add(at(K.cone(f2(Math.max(w, d) * .82), 2.0, techo), 0, al + 1.0, 0)); }
      else { p.add(at(K.box(f2(w + .3), .22, f2(d + .3), techo, sharp), 0, al + .11, 0), at(K.box(.9, .7, .9, mix(techo, '#ffffff', .2), { r: .1 }), w * .2, al + .55, -d * .15)); }
      p.add(at(K.box(.95, 1.7, .12, o.puerta || C.trunk, { r: .12 }), 0, .85, d / 2 + .02), at(K.ball(.07, C.oro, { raw: 1 }), .3, .85, d / 2 + .1));
      for (let k = 0; k < pisos; k++) for (const sx of [-1, 1]) { const y = 1.5 + k * 2.5; if (k === 0 && Math.abs(sx * w * .3) < .7) continue; p.add(at(K.box(.8, .85, .1, C.vidrio, det), sx * w * .3, y, d / 2 + .02), at(K.box(.96, .12, .16, o.marco || '#ffffff', det), sx * w * .3, y - .48, d / 2 + .04)); }
      for (let k = 0; k < pisos; k++) for (const sz of [-1, 1]) p.add(at(K.box(.1, .85, .8, C.vidrio, det), w / 2 + .02, 1.5 + k * 2.5, sz * d * .22), at(K.box(.1, .85, .8, C.vidrio, det), -w / 2 - .02, 1.5 + k * 2.5, sz * d * .22));
      return p;
    };
    // edificio de oficinas con franjas de ventanas. o: { w, d, alto, c, vidrio, remate }
    P.edificio = (o = {}) => {
      const w = o.w || rr(5, 7), d = o.d || rr(5, 6.5), al = o.alto || rr(10, 20), c = o.c || pick(['#f3e3c6', '#e8d2bd', '#d9e3ea', '#f4ece0']), vid = o.vidrio || '#46607c', p = new T.Group();
      p.add(at(K.box(f2(w), f2(al), f2(d), c, { r: .04 }), 0, al / 2, 0), at(K.box(f2(w + .3), .8, f2(d + .3), mix(c, '#000000', .12), sharp), 0, .4, 0), at(K.box(f2(w + .25), .3, f2(d + .25), mix(c, '#000000', .08), sharp), 0, al + .15, 0));
      for (let y = 2.1; y < al - .9; y += 1.75) { p.add(at(K.box(f2(w - .7), .95, f2(d + .06), vid, { sharp: 1, raw: 1, gloss: 1 }), 0, y, 0), at(K.box(f2(w + .06), .95, f2(d - .7), vid, { sharp: 1, raw: 1, gloss: 1 }), 0, y, 0)); }
      p.add(at(K.box(1.6, 1.5, .1, vid, { sharp: 1, raw: 1, gloss: 1 }), 0, .95, d / 2 + .02));
      if (o.remate !== false) p.add(at(K.box(1.6, .9, 1.6, '#cfd4dc', { r: .1 }), w * .18, al + .75, -d * .12), at(K.cyl(.05, .05, 2.2, '#8a93a3'), -w * .25, al + 1.4, d * .2));
      return p;
    };
    // trufi (minibús); mira hacia +z
    P.trufi = (c = '#2fbf6b') => {
      const t = new T.Group(), gl = { r: .2, raw: 1, gloss: 1 };
      t.add(at(K.box(2.0, 1.75, 4.2, '#fdfbf5', { r: .3 }), 0, 1.4, 0), at(K.box(2.06, .4, 4.26, c, { r: .2 }), 0, 1.0, 0), at(K.box(2.1, .58, 2.9, C.vidrio, gl), 0, 1.78, -.35), at(K.box(1.6, .62, .16, C.vidrio, gl), 0, 1.72, 2.08), at(K.box(1.5, .5, .16, C.vidrio, gl), 0, 1.74, -2.08));
      for (const sx of [1, -1]) for (const sz of [1.3, -1.3]) { const w = K.cyl(.45, .45, .3, '#2a2a30'); w.rotation.z = PI / 2; const hb = K.cyl(.2, .2, .32, '#cfd4dc'); hb.rotation.z = PI / 2; t.add(at(w, sx * .98, .45, sz), at(hb, sx * 1.0, .45, sz)); }
      t.add(at(K.box(1.0, .3, .6, C.oro, { r: .3 }), 0, 2.42, 1.2), at(K.ball(.15, '#fff3b0', { raw: 1, glow: .8 }), .7, 1.0, 2.12), at(K.ball(.15, '#fff3b0', { raw: 1, glow: .8 }), -.7, 1.0, 2.12), at(K.box(1.9, .2, .2, '#cfd4dc', { r: .4 }), 0, .62, 2.12));
      return t;
    };
    P.barca = (c = '#f27b5c', vela = '#ffffff') => {
      const b = G(at(E(2.6, .7, 1.1, c), 0, .3, 0), at(E(2.2, .3, .85, mix(c, '#ffffff', .5)), 0, .62, 0), at(K.cyl(.09, .09, 4.0, C.trunk), 0, 2.5, 0));
      const s1 = M(new T.ConeGeometry(1.5, 3.0, 3), vela); s1.scale.z = .08; b.add(at(s1, .75, 2.7, 0)); return b;
    };
    P.nube = (s = 1) => { const c = '#ffffff', p = G(E(4.2, 2.1, 2.6, c), at(E(2.9, 1.8, 2.2, c), 3.6, -.3, .3), at(E(2.6, 1.6, 2.0, c), -3.5, -.4, -.2), at(E(2.4, 1.7, 1.9, c), .8, 1.1, 0)); p.traverse(m => { m.castShadow = false; m.receiveShadow = false; }); p.scale.setScalar(s); return p; };
    P.G = G; P.at = at;
    return P;
  }
  return { crea };
})();
