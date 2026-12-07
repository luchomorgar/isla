'use strict';
/* Lucho y Yorka en cada estilo. Los rasgos que no cambian:
   Lucho: pelo oscuro hacia atrás, lentes delgados, playera negra, pantalón beige, tenis blancos, reloj.
   Yorka: pelo negro largo con raya en medio, piel clara, delineado, top negro, collar dorado con cruz, jeans, tenis blancos. */
const PERS = (() => {
  const T = THREE, PI = Math.PI, { mix } = KIT;
  const WHO = {
    lucho: { skin: '#dba878', hair: '#1d1d23', top: '#1b1b20', bottom: '#cdb58a', shoes: '#f4f4ee', base: '#3b82f6' },
    yorka: { skin: '#f3d2b8', hair: '#17161c', top: '#1b1b20', bottom: '#3d5080', shoes: '#f4f4ee', base: '#ec5f8f' }
  };
  const FR = '#20242c', GOLD = '#e8b84a', INK = '#15120f';
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

  /* ---------- figura redonda: sirve para vinilo, low poly, caricatura y plastilina ---------- */
  function round(K, who, P) {
    const W = WHO[who], f = who === 'yorka', g = new T.Group(), E = K.E, hr = P.head, sy = P.sy ?? .95, bw = P.bw * (f ? .88 : 1), bh = P.bh, lr = P.legR * (f ? .88 : 1), ar = P.armR * (f ? .85 : 1);
    const lx = bw * .48, hipY = lr * 1.1 + P.leg, topY = hipY + bh, small = { raw: true };
    // tenis, piernas y cadera
    for (const s of [1, -1]) {
      g.add(at(E(lr * 1.3, lr * .9, lr * 2, W.shoes), s * lx, lr * .85, lr * .5));
      g.add(at(K.cyl(lr * .92, lr, P.leg + lr * .4, W.bottom), s * lx, lr * 1.1 + P.leg / 2, 0));
    }
    g.add(at(E(bw * 1.02, bw * .66, bw * .84, W.bottom), 0, hipY + bw * .1, 0));
    // torso
    const cy = hipY + bh * .52, body = new T.Group(); g.add(body);
    body.add(at(E(bw, bh * .6, bw * .8, W.top), 0, cy, 0));
    const front = y => bw * .8 * Math.sqrt(Math.max(0, 1 - ((y - cy) / (bh * .6)) ** 2));
    if (f) {
      body.add(at(E(bw * .7, bh * .2, bw * .56, W.skin), 0, topY - bh * .1, 0));
      const nk = K.torus(bw * .46, .013 * P.k, GOLD); nk.rotation.x = PI / 2 + .42; body.add(at(nk, 0, topY - bh * .15, bw * .1));
      const zy = topY - bh * .34, z = front(zy) + .012;
      body.add(at(K.box(.022 * P.k, .085 * P.k, .014, GOLD, small), 0, zy, z), at(K.box(.058 * P.k, .022 * P.k, .014, GOLD, small), 0, zy + .018 * P.k, z));
    } else body.add(at(E(bw * .5, bh * .1, bw * .42, mix(W.top, '#ffffff', .1)), 0, topY - bh * .06, 0));
    // brazos
    g.arms = [];
    for (const s of [1, -1]) {
      const a = new T.Group(); a.position.set(s * bw * .93, topY - bh * .2, 0); a.rotation.z = s * .2; g.add(a); g.arms.push(a);
      a.add(at(K.cap(ar, P.arm, W.skin), 0, -P.arm / 2, 0), at(K.ball(ar * 1.3, W.skin), 0, -P.arm - ar * .7, 0));
      if (!f) { a.add(at(K.cap(ar * 1.22, P.arm * .28, W.top), 0, -P.arm * .14, 0)); if (s > 0) a.add(at(K.cyl(ar * 1.22, ar * 1.22, .05 * P.k, '#cfd4dc', small), 0, -P.arm + ar * .2, 0)); }
      else a.add(at(K.ball(ar * 1.12, W.skin), 0, 0, 0));
    }
    if (P.neck) g.add(at(K.cyl(bw * .28, bw * .32, P.neck + .1, W.skin), 0, topY + P.neck / 2 - .03, 0));
    // cabeza
    const h = g.head = new T.Group(); h.position.set(0, topY + P.neck + hr * sy * .9, 0); g.add(h);
    h.add(E(hr, hr * sy, hr * .96, W.skin));
    const sf = (x, y) => hr * .96 * Math.sqrt(Math.max(.02, 1 - (x / hr) ** 2 - (y / (hr * sy)) ** 2));
    const ex = hr * .37, ey = hr * (P.eyeY ?? -.04), ez = sf(ex, ey);
    if (!f) for (const s of [1, -1]) h.add(at(E(hr * .1, hr * .15, hr * .08, W.skin), s * hr * .98, -hr * .06, 0));
    for (const s of [1, -1]) {
      if (P.eye === 'bead') h.add(at(E(hr * .085, hr * .115, hr * .05, INK, { raw: true, gloss: 1 }), s * ex, ey, ez));
      else if (P.eye === 'dot') h.add(at(K.box(hr * .13, hr * .17, hr * .08, INK, small), s * ex, ey, ez + hr * .03));
      else if (P.eye === 'clay') { h.add(at(K.ball(hr * .125, '#ffffff', small), s * ex, ey, ez - hr * .04), at(K.ball(hr * .062, INK, small), s * ex * .95, ey - hr * .01, ez + hr * .06)); }
      else {
        const e = new T.Group(); e.position.set(s * ex, ey, ez); e.rotation.y = s * .32; h.add(e);
        e.add(E(hr * .125, hr * .16, hr * .04, '#ffffff', small), at(E(hr * .08, hr * .105, hr * .035, f ? '#4a2c1a' : '#3a2216', small), 0, -hr * .012, hr * .025),
          at(E(hr * .042, hr * .06, hr * .03, INK, small), 0, -hr * .012, hr * .042), at(K.ball(hr * .024, '#ffffff', small), hr * .035, hr * .04, hr * .062));
        const br = K.cap(hr * .024, hr * (f ? .17 : .2), f ? '#3a2a22' : W.hair, small); br.rotation.z = PI / 2 - s * (f ? .03 : .1); e.add(at(br, 0, hr * (f ? .27 : .26), hr * .0));
        if (f) {
          const li = E(hr * .155, hr * .03, hr * .03, INK, small); e.add(at(li, 0, hr * .145, hr * .028));
          const wg = E(hr * .08, hr * .024, hr * .022, INK, small); wg.rotation.z = s * .55; e.add(at(wg, s * hr * .16, hr * .175, hr * .005));
        }
      }
    }
    if (P.eye === 'toon' || P.eye === 'clay') {
      h.add(at(E(hr * .07, hr * .06, hr * .08, mix(W.skin, '#b5604a', .28), small), 0, -hr * .2, sf(0, -hr * .2)));
      const mo = K.torus(hr * .17, hr * .028, f ? '#cf5d68' : '#9a5444', PI * .76, small); mo.rotation.z = PI + PI * .12; h.add(at(mo, 0, -hr * .34, sf(0, -hr * .46) + hr * .01));
      if (f) for (const s of [1, -1]) { const b = E(hr * .11, hr * .07, hr * .02, '#f2a49b', small); b.rotation.y = s * .5; h.add(at(b, s * hr * .56, -hr * .26, sf(hr * .56, -hr * .26) - hr * .005)); }
    }
    // pelo
    const HA = W.hair, cap = (r, th, tilt) => { const d = K.dome(r, th, HA); d.scale.set(1, sy, .98); d.rotation.x = tilt; return d; };
    if (!f) {
      h.add(cap(hr * 1.04, PI * .44, -.78));
      const q1 = E(hr * .8, hr * .3, hr * .78, HA); q1.rotation.x = -.22; h.add(at(q1, 0, hr * sy * .82, -hr * .02));
      const q2 = E(hr * .56, hr * .25, hr * .4, HA); q2.rotation.set(-.55, 0, -.12); h.add(at(q2, hr * .12, hr * sy * 1.02, hr * .36));
      const q3 = E(hr * .34, hr * .16, hr * .3, HA); q3.rotation.set(-.7, 0, -.2); h.add(at(q3, hr * .3, hr * sy * 1.15, hr * .2));
      for (const s of [1, -1]) h.add(at(E(hr * .12, hr * .36, hr * .44, HA), s * hr * .92, hr * .3, -hr * .12));
      // lentes
      const R = hr * (P.eye === 'bead' ? .25 : .23), tb = hr * .026, gz = ez + hr * .1;
      for (const s of [1, -1]) {
        const r = K.torus(R, tb, FR); r.rotation.y = s * .3; h.add(at(r, s * ex, ey, gz));
        const tp = K.cyl(tb, tb, hr * .78, FR, small); tp.rotation.x = PI / 2; h.add(at(tp, s * (ex + R * .98), ey + hr * .02, gz - hr * .42));
      }
      const bg = K.cyl(tb, tb, ex * 2 - R * 1.9, FR, small); bg.rotation.z = PI / 2; h.add(at(bg, 0, ey + hr * .03, gz + hr * .03));
    } else {
      h.add(cap(hr * 1.05, PI * .5, -.36));
      for (const s of [1, -1]) {
        const lb = E(hr * .6, hr * .3, hr * .84, HA); lb.rotation.z = -s * .42; h.add(at(lb, s * hr * .43, hr * sy * .76, -hr * .02));
        h.add(at(E(hr * .27, hr * 1.12, hr * .42, HA), s * hr * .93, -hr * .52, hr * .1));
        h.add(at(K.ball(hr * .2, HA), s * hr * .9, -hr * 1.52, hr * .2), at(K.ball(hr * .22, HA), s * hr * .55, -hr * 1.62, -hr * .62));
      }
      h.add(at(E(hr * 1.0, hr * 1.3, hr * .5, HA), 0, -hr * .55, -hr * .5), at(K.ball(hr * .24, HA), 0, -hr * 1.74, -hr * .66));
    }
    g.H = topY + P.neck + hr * sy * 1.9; return g;
  }

  /* ---------- ficha de madera torneada ---------- */
  function peg(K, who) {
    const W = WHO[who], f = who === 'yorka', g = new T.Group(), E = K.E, hr = .37, hy = 1.6, small = { raw: true };
    g.add(at(K.cyl(.5, .52, .09, W.base), 0, .045, 0), at(K.cyl(.44, .44, .03, '#f1e3cc'), 0, .1, 0));
    g.add(K.lathe([[0, .1], [.37, .1], [.4, .22], [.34, .66]], W.bottom), K.lathe([[.34, .66], [.345, .92], [.31, 1.1], [.26, 1.17]], W.top));
    g.add(K.lathe(f ? [[.26, 1.17], [.2, 1.23], [.14, 1.3], [0, 1.3]] : [[.26, 1.17], [.17, 1.25], [.14, 1.3], [0, 1.3]], f ? W.skin : W.top), at(K.cyl(.13, .14, .1, W.skin), 0, 1.3, 0));
    const h = g.head = new T.Group(); h.position.y = hy; g.add(h); h.add(K.ball(hr, W.skin));
    const sf = (x, y) => Math.sqrt(Math.max(.01, hr * hr - x * x - y * y));
    for (const s of [1, -1]) h.add(at(E(.038, .05, .02, INK, small), s * .13, -.01, sf(.13, .01)));
    const mo = K.torus(.06, .011, '#9a5444', PI * .7, small); mo.rotation.z = PI + PI * .15; h.add(at(mo, 0, -.1, sf(0, .16) + .004));
    const cap = (th, tilt) => { const d = K.dome(hr * 1.04, th, W.hair); d.rotation.x = tilt; return d; };
    if (!f) {
      h.add(cap(PI * .5, -.5)); const q = E(hr * .72, hr * .24, hr * .62, W.hair); q.rotation.x = -.3; h.add(at(q, .02, hr * .9, .05));
      for (const s of [1, -1]) { const r = K.torus(.085, .011, FR); r.rotation.y = s * .32; h.add(at(r, s * .13, -.01, sf(.13, .01) + .035)); }
      const bg = K.cyl(.011, .011, .1, FR, small); bg.rotation.z = PI / 2; h.add(at(bg, 0, 0, sf(0, 0) + .03));
    } else {
      h.add(cap(PI * .5, -.36));
      for (const s of [1, -1]) {
        const lb = E(hr * .6, hr * .28, hr * .84, W.hair); lb.rotation.z = -s * .42; h.add(at(lb, s * hr * .43, hr * .74, 0));
        h.add(at(E(hr * .27, hr * 1.0, hr * .42, W.hair), s * hr * .93, -hr * .45, hr * .08));
        h.add(at(E(.05, .032, .012, '#f2a49b', small), s * .2, -.085, sf(.2, .085)));
        const wg = E(.035, .01, .01, INK, small); wg.rotation.z = s * .5; h.add(at(wg, s * .18, .03, sf(.18, .03)));
      }
      h.add(at(E(hr * 1.0, hr * 1.25, hr * .5, W.hair), 0, -hr * .5, -hr * .5));
      const nk = K.torus(.2, .012, GOLD); nk.rotation.x = PI / 2 + .3; g.add(at(nk, 0, 1.2, .03));
      g.add(at(K.box(.02, .07, .012, GOLD, small), 0, 1.1, .315), at(K.box(.05, .02, .012, GOLD, small), 0, 1.115, .315));
    }
    g.H = 2; return g;
  }

  /* ---------- figura de papel: un dibujo 2D recortado y parado ---------- */
  function draw(who) {
    const W = WHO[who], f = who === 'yorka', c = document.createElement('canvas'); c.width = 400; c.height = 660; const x = c.getContext('2d');
    const rr = (a, b, w, h, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
    const ci = (a, b, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
    const ln = (pts, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.stroke(); };
    const el = (a, b, rx, ry, col, rot = 0) => { x.fillStyle = col; x.beginPath(); x.ellipse(a, b, rx, ry, rot, 0, 7); x.fill(); };
    const SK = W.skin, SK2 = mix(SK, '#8a4a30', .22), HA = W.hair, lw = f ? 34 : 42;
    if (f) { // pelo de atrás
      x.fillStyle = HA; x.beginPath(); x.moveTo(104, 170); x.bezierCurveTo(94, 40, 306, 40, 296, 170); x.lineTo(312, 372); x.quadraticCurveTo(304, 424, 262, 414); x.lineTo(138, 414); x.quadraticCurveTo(96, 424, 88, 372); x.closePath(); x.fill();
      for (const a of [108, 150, 250, 292]) ci(a, 410, 22, HA);
    }
    for (const s of [1, -1]) { // piernas y tenis
      rr(200 + s * (f ? 24 : 27) - lw / 2, 420, lw, 178, 14, W.bottom);
      rr(200 + s * (f ? 26 : 30) - 31 + s * 4, 584, 62, 36, 16, '#f7f7f2'); rr(200 + s * (f ? 26 : 30) - 31 + s * 4, 608, 62, 12, 6, '#cfd3da');
    }
    if (f) rr(140, 262, 120, 44, 20, SK);
    for (const s of [1, -1]) { // brazos
      const sx = 200 + s * (f ? 62 : 74), hx = 200 + s * (f ? 76 : 90);
      ln([[sx, 292], [hx, 428]], f ? 30 : 38, SK); ci(hx + s * 1, 438, f ? 19 : 23, SK);
      if (!f) { ln([[sx, 290], [sx + s * 6, 344]], 46, W.top); if (s > 0) ln([[hx - 20, 404], [hx + 18, 408]], 12, '#cfd4dc'); }
    }
    x.fillStyle = W.top; x.beginPath(); // torso
    if (f) { x.roundRect(146, 290, 108, 150, [16, 16, 22, 22]); x.fill(); rr(158, 262, 13, 40, 5, W.top); rr(229, 262, 13, 40, 5, W.top); }
    else { x.roundRect(126, 266, 148, 178, [44, 44, 22, 22]); x.fill(); }
    rr(180, 232, 40, 46, 10, SK2);
    if (f) { x.strokeStyle = GOLD; x.lineWidth = 4; x.beginPath(); x.moveTo(174, 268); x.quadraticCurveTo(200, 312, 226, 268); x.stroke(); ln([[200, 292], [200, 314]], 5, GOLD); ln([[192, 300], [208, 300]], 5, GOLD); }
    else { x.strokeStyle = mix(W.top, '#ffffff', .22); x.lineWidth = 6; x.beginPath(); x.arc(200, 262, 26, .15 * PI, .85 * PI); x.stroke(); }
    // cabeza
    if (!f) for (const s of [1, -1]) ci(200 + s * 80, 176, 15, SK);
    el(200, 168, f ? 73 : 79, f ? 82 : 85, SK);
    if (!f) {
      x.fillStyle = HA; x.beginPath(); x.moveTo(119, 176); x.bezierCurveTo(108, 60, 292, 50, 282, 176); x.bezierCurveTo(274, 132, 250, 108, 200, 110); x.bezierCurveTo(150, 108, 128, 132, 119, 176); x.fill();
      el(212, 84, 76, 36, HA, -.14); el(236, 66, 44, 22, HA, -.3);
      for (const s of [1, -1]) { ci(200 + s * 31, 176, 7.5, INK); ln([[200 + s * 16, 142], [200 + s * 48, 139]], 7, HA); }
      x.strokeStyle = FR; x.lineWidth = 5.5; for (const s of [1, -1]) { x.beginPath(); x.roundRect(200 + s * 33 - 29, 152, 58, 48, 15); x.stroke(); ln([[200 + s * 62, 170], [200 + s * 80, 164]], 5, FR); }
      ln([[196, 172], [204, 172]], 5, FR);
      x.strokeStyle = '#9a5444'; x.lineWidth = 5.5; x.beginPath(); x.arc(200, 208, 24, .18 * PI, .82 * PI); x.stroke();
    } else {
      for (const s of [1, -1]) {
        x.fillStyle = HA; x.beginPath(); x.moveTo(200, 84); x.bezierCurveTo(200 - s * 62, 82, 200 - s * 86, 130, 200 - s * 83, 214); x.lineTo(200 - s * 84, 332); x.quadraticCurveTo(200 - s * 72, 348, 200 - s * 58, 330); x.lineTo(200 - s * 60, 214); x.bezierCurveTo(200 - s * 60, 160, 200 - s * 38, 122, 200, 106); x.closePath(); x.fill();
        el(200 + s * 29, 180, 8.5, 10, '#3a2216'); ci(200 + s * 29 + 3, 176, 2.6, '#ffffff');
        x.strokeStyle = INK; x.lineWidth = 4.5; x.beginPath(); x.arc(200 + s * 29, 183, 14, 1.12 * PI, 1.88 * PI); x.stroke(); ln([[200 + s * 41, 175], [200 + s * 52, 166]], 4.5, INK);
        ln([[200 + s * 16, 156], [200 + s * 44, 152]], 4, '#3a2a22');
        x.globalAlpha = .55; ci(200 + s * 47, 208, 12, '#f2a49b'); x.globalAlpha = 1;
      }
      x.strokeStyle = '#cf5d68'; x.lineWidth = 6; x.beginPath(); x.arc(200, 206, 18, .2 * PI, .8 * PI); x.stroke();
    }
    // borde blanco de calcomanía
    const o = document.createElement('canvas'); o.width = 400; o.height = 660; const y = o.getContext('2d');
    for (let i = 0; i < 20; i++) y.drawImage(c, Math.cos(i / 20 * PI * 2) * 9, Math.sin(i / 20 * PI * 2) * 9);
    y.globalCompositeOperation = 'source-in'; y.fillStyle = '#ffffff'; y.fillRect(0, 0, 400, 660); y.globalCompositeOperation = 'source-over'; y.drawImage(c, 0, 0);
    return o;
  }
  function flat(K, who) {
    const g = new T.Group(), t = new T.CanvasTexture(draw(who)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(1.2, 1.98), new T.MeshStandardMaterial({ map: t, alphaTest: .5, side: T.DoubleSide, roughness: 1 }));
    m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: t, alphaTest: .5 }); m.castShadow = true; m.position.y = .99 - .05;
    const st = new T.Group(); st.add(m); g.add(st); g.stand = st; g.tex = t;
    const b = K.disc(.42, WHO[who].base); b.position.y = .03; g.add(b);
    g.H = 2; return g;
  }

  /* ---------- bloques: los mismos de Toros y Osos ---------- */
  function vox(who) { const g = who === 'lucho' ? VOX.hero(0) : VOX.yorka(0); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.scale.setScalar(1.12); g.arms = [g.armL, g.armR]; return g; }

  return { WHO, round, peg, flat, vox };
})();
