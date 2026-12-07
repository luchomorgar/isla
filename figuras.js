'use strict';
/* Los muñecos del juego, en estilo juguete de colección: Lucho, Yorka, el Toro y el Oso.
   Cada figura trae brazos y cabeza que se mueven y una cara con gestos: fig.gesto('feliz' | 'triste' | 'wow' | 'normal'). */
const FIG = (() => {
  const T = THREE, PI = Math.PI, { mix } = KIT;
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const INK = '#15120f', GOLD = '#e8b84a', FR = '#23262e', SILVER = '#cfd4dc';
  const DEF = {
    lucho: { name: 'Lucho', col: '#3b82f6', skin: '#dba878', hair: '#1d1d23', top: '#1b1b20', bottom: '#cdb58a', shoes: '#f4f4ee' },
    yorka: { name: 'Yorka', col: '#ec5f8f', skin: '#f1cdb0', hair: '#1e1817', top: '#1b1b20', bottom: '#efe6d6', shoes: '#f4f4ee' },
    toro: { name: 'Toro', col: '#2fbf6b', fur: '#a06c45', fur2: '#ecd8ba', top: '#2fae6b', hoof: '#4a3426' },
    oso: { name: 'Oso', col: '#f59e0b', fur: '#73503a', fur2: '#dcbd98', top: '#e0524a', hoof: '#4a3426' }
  };
  const small = { raw: true };

  // Cuerpo común: piernas, cadera, torso y brazos. Devuelve la altura de los hombros.
  function cuerpo(K, g, o) {
    const E = K.E, lr = o.lr, bw = o.bw, bh = o.bh, ar = o.ar, lx = bw * .48, hipY = lr * 1.1 + o.leg, topY = hipY + bh, cy = hipY + bh * .52;
    for (const s of [1, -1]) {
      g.add(at(E(lr * 1.3, lr * .9, lr * 2, o.shoes), s * lx, lr * .85, lr * .5));
      g.add(at(K.cyl(lr * .92, lr * (o.flare || 1), o.leg + lr * .4, o.bottom), s * lx, lr * 1.1 + o.leg / 2, 0));
    }
    const body = g.body = new T.Group(); g.add(body);
    body.add(at(E(bw * 1.02, bw * .66, bw * .84, o.bottom), 0, hipY + bw * .1, 0), at(E(bw, bh * .6, bw * .8, o.top), 0, cy, 0));
    g.front = y => bw * .8 * Math.sqrt(Math.max(0, 1 - ((y - cy) / (bh * .6)) ** 2));
    g.arms = [];
    for (const s of [1, -1]) {
      const a = new T.Group(); a.position.set(s * bw * .93, topY - bh * .2, 0); a.rotation.z = s * .2; body.add(a); g.arms.push(a);
      a.add(at(K.cap(ar, o.arm, o.hand), 0, -o.arm / 2, 0), at(K.ball(ar * 1.3, o.hand), 0, -o.arm - ar * .7, 0));
      if (o.sleeve) a.add(at(K.cap(ar * 1.22, o.arm * o.sleeve, o.top), 0, -o.arm * o.sleeve / 2, 0)); else a.add(K.ball(ar * 1.12, o.hand));
    }
    g.topY = topY; g.bw = bw; g.bh = bh; return topY;
  }
  // Cara: ojos de cuenta con brillo, cejas y bocas para cada gesto.
  function cara(K, h, hr, o) {
    const E = K.E, sf = o.sf, ex = hr * (o.ex || .37), ey = hr * o.ey, ez = sf(ex, ey), brows = [], mo = {};
    for (const s of [1, -1]) {
      h.add(at(E(hr * .085, hr * .115, hr * .05, INK, { raw: true, gloss: 1 }), s * ex, ey, ez), at(K.ball(hr * .024, '#ffffff', small), s * ex + hr * .025, ey + hr * .045, ez + hr * .045));
      const b = K.cap(hr * .022, hr * .15, o.brow, small); b.rotation.z = PI / 2; const p = new T.Group(); p.add(b); p.position.set(s * ex, ey + hr * .25, sf(ex, ey + hr * .25) + hr * .005); p.rotation.y = s * .35; h.add(p); brows.push(p);
      if (o.liner) { const w = E(hr * .075, hr * .02, hr * .02, INK, small); w.rotation.z = s * .5; h.add(at(w, s * (ex + hr * .12), ey + hr * .09, sf(ex + hr * .12, ey + hr * .09))); }
    }
    const my = hr * o.my, mz = (o.mz ?? sf(0, my)) + hr * .012, tilt = o.mt ?? .3;
    const arc = (a, flip, y) => { const m = K.torus(hr * .15, hr * .026, o.lip, a, small); m.rotation.set(tilt, 0, flip ? (PI - a) / 2 : PI + (PI - a) / 2); return at(m, 0, y, mz); };
    mo.feliz = arc(PI * .8, 0, my + hr * .1); mo.normal = arc(PI * .5, 0, my + hr * .12); mo.triste = arc(PI * .6, 1, my - hr * .08); mo.wow = at(E(hr * .075, hr * .095, hr * .03, '#5a2a2a', small), 0, my, mz);
    Object.values(mo).forEach(m => h.add(m));
    return name => {
      for (const k in mo) mo[k].visible = k === name;
      brows.forEach((b, i) => { const s = i ? -1 : 1; b.rotation.z = s * ({ feliz: -.12, triste: .35, wow: -.05, normal: 0 }[name] || 0); b.position.y = ey + hr * ({ wow: .33, feliz: .28 }[name] || .25); });
    };
  }

  function persona(K, who) {
    const W = DEF[who], f = who === 'yorka', g = new T.Group(), E = K.E, hr = .45, sy = .93, HA = W.hair;
    const topY = cuerpo(K, g, { lr: f ? .1 : .118, bw: f ? .265 : .315, bh: .56, ar: f ? .072 : .092, leg: .2, arm: .3, flare: f ? 1.3 : 1, shoes: W.shoes, bottom: W.bottom, top: W.top, hand: W.skin, sleeve: f ? 0 : .3 });
    const bw = g.bw, bh = g.bh, body = g.body;
    if (f) {
      body.add(at(E(bw * .7, bh * .2, bw * .56, W.skin), 0, topY - bh * .1, 0));
      const nk = K.torus(bw * .46, .015, GOLD); nk.rotation.x = PI / 2 + .42; body.add(at(nk, 0, topY - bh * .15, bw * .1));
      const zy = topY - bh * .34, z = g.front(zy) + .012; body.add(at(K.box(.026, .095, .016, GOLD, small), 0, zy, z), at(K.box(.066, .026, .016, GOLD, small), 0, zy + .02, z));
    } else {
      body.add(at(E(bw * .5, bh * .1, bw * .42, mix(W.top, '#ffffff', .1)), 0, topY - bh * .06, 0));
      g.arms[0].add(at(K.cyl(.115, .115, .06, SILVER, small), 0, -.27, 0), at(K.cyl(.06, .06, .03, '#1b2330', small), .1, -.27, 0));
      g.arms[0].children[g.arms[0].children.length - 1].rotation.z = PI / 2;
      g.arms[1].add(at(K.cyl(.108, .108, .025, SILVER, small), 0, -.28, 0));
    }
    const h = g.head = new T.Group(); h.position.set(0, topY + hr * sy * .9, 0); g.add(h);
    h.add(E(hr, hr * sy, hr * .96, W.skin));
    const sf = (x, y) => hr * .96 * Math.sqrt(Math.max(.02, 1 - (x / hr) ** 2 - (y / (hr * sy)) ** 2));
    g.gesto = cara(K, h, hr, { sf, ey: -.08, my: -.42, brow: f ? '#3a2a22' : HA, lip: f ? '#cf5d68' : '#9a5444', liner: f });
    const cap = (r, th, tilt) => { const d = K.dome(r, th, HA); d.scale.set(1, sy, .98); d.rotation.x = tilt; return d; };
    if (!f) {
      for (const s of [1, -1]) h.add(at(E(hr * .1, hr * .15, hr * .08, W.skin), s * hr * .98, -hr * .06, 0), at(E(hr * .07, hr * .27, hr * .36, HA), s * hr * .93, hr * .4, -hr * .16));
      h.add(cap(hr * 1.04, PI * .44, -.78));
      const q1 = E(hr * .82, hr * .32, hr * .8, HA); q1.rotation.x = -.22; h.add(at(q1, 0, hr * sy * .82, -hr * .02));
      const q2 = E(hr * .6, hr * .27, hr * .42, HA); q2.rotation.set(-.55, 0, -.12); h.add(at(q2, hr * .1, hr * sy * 1.03, hr * .36));
      const q3 = E(hr * .36, hr * .17, hr * .3, HA); q3.rotation.set(-.7, 0, -.2); h.add(at(q3, hr * .28, hr * sy * 1.17, hr * .2));
      // lentes delgados de forma hexagonal
      const ex = hr * .37, ey = -hr * .08, R = hr * .25, tb = hr * .022, gz = sf(ex, ey) + hr * .1, hex = new T.TorusGeometry(R, tb, 6, 6);
      for (const s of [1, -1]) {
        const r = K.raw(hex, FR, { raw: true, gloss: 1 }); r.rotation.set(0, s * .3, PI / 6); h.add(at(r, s * ex, ey, gz));
        const tp = K.cyl(tb, tb, hr * .78, FR, small); tp.rotation.x = PI / 2; h.add(at(tp, s * (ex + R * .95), ey + hr * .02, gz - hr * .42));
      }
      const bg = K.cyl(tb, tb, ex * 2 - R * 1.8, FR, small); bg.rotation.z = PI / 2; h.add(at(bg, 0, ey + hr * .03, gz + hr * .03));
    } else {
      // pelo largo con raya en medio, liso arriba y ondas grandes en las puntas
      h.add(cap(hr * 1.05, PI * .5, -.36));
      for (const s of [1, -1]) {
        const lb = E(hr * .6, hr * .3, hr * .84, HA); lb.rotation.z = -s * .42; h.add(at(lb, s * hr * .43, hr * sy * .76, -hr * .02));
        h.add(at(E(hr * .27, hr * .95, hr * .42, HA), s * hr * .93, -hr * .38, hr * .1));
        h.add(at(K.ball(hr * .22, HA), s * hr * 1.0, -hr * .78, hr * .02), at(K.ball(hr * .23, HA), s * hr * .9, -hr * 1.2, hr * .2), at(K.ball(hr * .26, HA), s * hr * .6, -hr * 1.36, -hr * .5));
        h.add(at(K.torus(hr * .085, hr * .018, GOLD), s * hr * .8, -hr * .5, hr * .56));
      }
      h.add(at(E(hr * 1.0, hr * 1.12, hr * .5, HA), 0, -hr * .45, -hr * .5), at(K.ball(hr * .27, HA), 0, -hr * 1.46, -hr * .62));
    }
    g.H = topY + hr * sy * 1.9; return g;
  }

  function animal(K, who) {
    const W = DEF[who], bull = who === 'toro', g = new T.Group(), E = K.E, hr = .45, sy = .92;
    const topY = cuerpo(K, g, { lr: .118, bw: .32, bh: .56, ar: .095, leg: .2, arm: .3, shoes: W.hoof, bottom: W.fur, top: W.top, hand: W.fur, sleeve: .32 });
    g.body.add(at(E(g.bw * .34, g.bh * .34, .03, W.fur2, small), 0, topY - g.bh * .5, g.front(topY - g.bh * .5) - .01));
    const h = g.head = new T.Group(); h.position.set(0, topY + hr * sy * .88, 0); g.add(h);
    h.add(E(hr, hr * sy, hr * .96, W.fur));
    const sf = (x, y) => hr * .96 * Math.sqrt(Math.max(.02, 1 - (x / hr) ** 2 - (y / (hr * sy)) ** 2));
    if (bull) {
      h.add(at(E(hr * .46, hr * .32, hr * .3, W.fur2), 0, -hr * .34, hr * .72));
      for (const s of [1, -1]) {
        h.add(at(E(hr * .045, hr * .06, hr * .03, '#5b3a2a', small), s * hr * .15, -hr * .28, hr * 1.0));
        const hn = K.cone(hr * .13, hr * .6, '#f6eedd'); hn.rotation.z = -s * 1.0; h.add(at(hn, s * hr * .86, hr * .66, 0));
        const ear = E(hr * .22, hr * .11, hr * .1, W.fur); ear.rotation.z = s * .3; h.add(at(ear, s * hr * 1.0, hr * .22, 0));
      }
      h.add(at(E(hr * .3, hr * .16, hr * .26, mix(W.fur, '#000000', .25)), 0, hr * sy * .95, hr * .12));
      const ring = K.torus(hr * .11, hr * .026, GOLD); ring.rotation.x = .25; h.add(at(ring, 0, -hr * .5, hr * .98));
      g.gesto = cara(K, h, hr, { sf, ey: .06, ex: .4, my: -.5, mz: hr * .9, mt: .1, brow: mix(W.fur, '#000000', .45), lip: '#6b4030' });
    } else {
      h.add(at(E(hr * .38, hr * .28, hr * .26, W.fur2), 0, -hr * .26, hr * .78), at(E(hr * .12, hr * .085, hr * .07, '#2b1c16', { raw: true, gloss: 1 }), 0, -hr * .14, hr * 1.02));
      for (const s of [1, -1]) h.add(at(K.ball(hr * .24, W.fur), s * hr * .68, hr * .72, 0), at(E(hr * .13, hr * .13, hr * .06, W.fur2, small), s * hr * .68, hr * .72, hr * .19));
      g.gesto = cara(K, h, hr, { sf, ey: .06, ex: .36, my: -.36, mz: hr * .98, mt: .05, brow: mix(W.fur, '#000000', .45), lip: '#3a251d' });
    }
    g.H = topY + hr * sy * 1.9; return g;
  }

  // La figura completa, con su anillo de color para saber de quién es.
  function make(K, who) {
    const g = who === 'lucho' || who === 'yorka' ? persona(K, who) : animal(K, who), D = DEF[who], root = new T.Group();
    const ring = K.cyl(.5, .5, .035, D.col, { raw: true }); ring.position.y = .018; ring.castShadow = false;
    root.add(ring, g); root.fig = g; root.who = who; root.def = D; g.gesto('feliz');
    // t = tiempo; paso = 0..1 mientras brinca de una casilla a otra
    root.anim = (t, walking) => {
      const k = walking ? 9 : 2.2, a = walking ? .5 : .1;
      g.arms.forEach((arm, j) => { arm.rotation.x = a * Math.sin(t * k + j * PI); });
      g.head.rotation.z = .04 * Math.sin(t * 1.1 + root.ix * 2); g.body.scale.y = 1 + .012 * Math.sin(t * 2.2 + root.ix);
    };
    root.ix = 0; root.gesto = g.gesto; root.H = g.H; return root;
  }
  return { DEF, make };
})();
