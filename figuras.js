'use strict';
/* Los muñecos del juego, en estilo juguete de colección: Lucho, Yorka, Mike y Rubí.
   FIG.make(K, quien, look) arma la figura; look = { ropa, lentes } (ver FIG.ROPA y FIG.LENTES).
   Cada figura trae cabeza, brazos y piernas que se mueven, parpadea y tiene gestos:
   fig.gesto('feliz' | 'normal' | 'triste' | 'wow' | 'enojo' | 'guiño' | 'risa') y
   fig.anim(t, modo) con modo = false (quieta), true (camina), 'corre', 'festeja', 'triste', 'cae' o 'empuja'.
   Al terminar de armarla, las piezas de cada parte rígida se funden en una sola malla con el color en los vértices. */
const FIG = (() => {
  const T = THREE, PI = Math.PI, { mix, noise } = KIT;
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
  const sc = (o, x, y, z) => { o.scale.set(x, y === undefined ? x : y, z === undefined ? x : z); return o; };
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const INK = '#15120f', GOLD = '#e8b84a', SILVER = '#cfd4dc', FR = '#23262e', NEGRO = '#1c1c21', BLANCO = '#f6f4ee', GL = { gloss: 1 };
  const CHINO = '#cdb58a', CREMA = '#efe6d6', JEANS = '#5b7fb5', SUELA = '#c9a172';

  const DEF = {
    lucho: { name: 'Lucho', col: '#3b82f6', sexo: 'h', skin: '#d9a273', hair: '#221b1a', hair2: '#5a4336', brow: '#1f1918', lip: '#a05a48' },
    yorka: { name: 'Yorka', col: '#ec5f8f', sexo: 'm', skin: '#efc6a4', hair: '#271c19', hair2: '#5e4234', brow: '#3a2a22', lip: '#cf5d68' },
    santi: { name: 'Mike', col: '#2fbf6b', sexo: 'h', skin: '#f3cba9', hair: '#e6bd52', hair2: '#f8e39a', brow: '#c2963a', lip: '#b3685a' },
    rubi: { name: 'Rubí', col: '#f59e0b', sexo: 'm', skin: '#f9dcc8', hair: '#c4451f', hair2: '#ee8442', brow: '#a4401c', lip: '#d9606a' }
  };
  const ALIAS = { toro: 'santi', oso: 'rubi' };

  /* ---------- la ropa de cada quien (la primera es la de siempre) ---------- */
  const ROPAS = {
    lucho: [
      { id: 'negra', n: 'Playera negra', top: { t: 'tee', c: NEGRO, manga: .36 }, bot: { t: 'pant', c: CHINO }, pies: { t: 'tenis', c: BLANCO }, reloj: 1, pulsera: 1 },
      { id: 'lino', n: 'Camisa de lino', top: { t: 'camisa', c: '#2c3b5e', manga: .6, botones: '#f4f1ea' }, bot: { t: 'pant', c: '#25272e' }, pies: { t: 'tenis', c: BLANCO }, reloj: 1, pulsera: 1 },
      { id: 'polo', n: 'Polo negro', top: { t: 'polo', c: NEGRO, c2: '#dcebf3', manga: .36 }, bot: { t: 'pant', c: '#9a9da6' }, pies: { t: 'tenis', c: BLANCO }, reloj: 1 },
      { id: 'sudadera', n: 'Sudadera gris', top: { t: 'sudadera', c: '#c6c8cd', c2: BLANCO, manga: 1 }, bot: { t: 'pant', c: '#272c3c' }, pies: { t: 'tenis', c: BLANCO }, reloj: 1, pulsera: 1 },
      { id: 'conferencia', n: 'De conferencia', top: { t: 'tee', c: '#232327', manga: .36, metido: 1 }, bot: { t: 'pant', c: '#19191d' }, pies: { t: 'zapato', c: '#1a1a1e' }, reloj: 1, pulsera: 1, gafete: 1, cinturon: '#0f0f12' }
    ],
    yorka: [
      { id: 'negro', n: 'Top negro y pantalón crema', top: { t: 'tank', c: NEGRO }, bot: { t: 'pant', c: CREMA, flare: 1.3 }, pies: { t: 'tenis', c: BLANCO }, collar: 1, aretes: 1 },
      { id: 'falda', n: 'Falda de flores', top: { t: 'tirantes', c: NEGRO, u0: .5, u1: .8 }, bot: { t: 'falda3' }, pies: { t: 'sandalia', c: BLANCO }, collar: 1, aretes: 1, pulseraOro: 1 },
      { id: 'rojo', n: 'Vestido rojo largo', top: { t: 'tirantes', c: '#c4132c', u0: .34, u1: .82 }, bot: { t: 'largo', c: '#c4132c', c2: '#9d0d22' }, pies: { t: 'tacon', c: '#d9a441' }, collar: 1, aretes: 1, pulseraOro: 1 },
      { id: 'paseo', n: 'De paseo con sombrero', top: { t: 'tank', c: '#241f1e', v: 1, peplum: 1 }, bot: { t: 'pant', c: '#ece5d8', flare: 1.75 }, pies: { t: 'sandalia', c: '#b98a5a' }, aretes: 1, sombrero: 1 },
      { id: 'marino', n: 'Top azul marino', top: { t: 'tank', c: '#252c44' }, bot: { t: 'pant', c: JEANS, flare: 1.15 }, pies: { t: 'tenis', c: BLANCO }, collar: 1, aretes: 1 }
    ],
    santi: [
      { id: 'verde', n: 'Playera verde y shorts', top: { t: 'tee', c: '#35a970', manga: .36 }, bot: { t: 'short', c: '#e3d2ac' }, pies: { t: 'tenis', c: BLANCO, c2: '#35a970' } },
      { id: 'roja', n: 'Sudadera roja', top: { t: 'sudadera', c: '#d8473f', c2: BLANCO, manga: 1, capucha: 1 }, bot: { t: 'pant', c: JEANS }, pies: { t: 'tenis', c: '#2b2f3a', c2: BLANCO } },
      { id: 'oficina', n: 'De oficina', top: { t: 'camisa', c: '#f1f3f6', manga: 1, botones: '#c9ced6', corbata: '#2c5fa8', metido: 1 }, bot: { t: 'pant', c: '#4a5061' }, pies: { t: 'zapato', c: '#5b3a26' }, cinturon: '#3a2618' }
    ],
    rubi: [
      { id: 'mostaza', n: 'Suéter mostaza', top: { t: 'sueter', c: '#e9a820', manga: 1 }, bot: { t: 'pant', c: JEANS, flare: 1.1 }, pies: { t: 'tenis', c: BLANCO, c2: '#e9a820' }, aretes: 2 },
      { id: 'overol', n: 'Overol de mezclilla', top: { t: 'tee', c: '#fbf7ef', manga: .34, rayas: '#e05a4e', metido: 1 }, bot: { t: 'pant', c: '#4f76ae', flare: 1.15, overol: 1 }, pies: { t: 'tenis', c: '#e05a4e', c2: BLANCO }, aretes: 2 },
      { id: 'turquesa', n: 'Vestido turquesa', top: { t: 'tirantes', c: '#1fa8a0', u0: .34, u1: .82 }, bot: { t: 'corto', c: '#1fa8a0', c2: '#16867f' }, pies: { t: 'sandalia', c: BLANCO }, aretes: 2 }
    ]
  };
  const LENTES = {
    lucho: [{ id: 'suyos', n: 'Sus lentes' }, { id: 'oscuros', n: 'Lentes oscuros' }, { id: 'no', n: 'Sin lentes' }],
    yorka: [{ id: 'no', n: 'Sin lentes' }, { id: 'oscuros', n: 'Lentes oscuros' }],
    santi: [{ id: 'no', n: 'Sin lentes' }, { id: 'oscuros', n: 'Lentes oscuros' }],
    rubi: [{ id: 'no', n: 'Sin lentes' }, { id: 'oscuros', n: 'Lentes oscuros' }]
  };
  const ROPA = {}; for (const k in ROPAS) ROPA[k] = ROPAS[k].map(r => ({ id: r.id, n: r.n }));
  const lookBase = who => ({ ropa: ROPAS[who][0].id, lentes: LENTES[who][0].id });
  function lookOk(who, look) {
    const b = lookBase(who), l = look || {};
    return { ropa: ROPAS[who].some(r => r.id === l.ropa) ? l.ropa : b.ropa, lentes: LENTES[who].some(r => r.id === l.lentes) ? l.lentes : b.lentes };
  }

  /* ---------- piezas sueltas (se funden al final, así que aquí solo importa la forma y el color) ---------- */
  const GEO = new Map(), geo = (k, f) => { let g = GEO.get(k); if (!g) GEO.set(k, g = f()); return g; };
  const DUMMY = new T.MeshBasicMaterial({ color: '#ff00ff' });
  const P = (g, c, o) => { const m = new T.Mesh(g, DUMMY); m.userData.c = c; m.userData.k = o && o.gloss ? 'g' : 'n'; return m; };
  const USEG = [[10, 7], [16, 11], [24, 16], [36, 24]];
  const E = (rx, ry, rz, c, o, q = 1) => sc(P(geo('u' + q, () => new T.SphereGeometry(1, USEG[q][0], USEG[q][1])), c, o), rx, ry, rz);
  const ball = (r, c, o, q) => E(r, r, r, c, o, q);
  const cyl = (r1, r2, h, c, o, n = 16) => P(geo(['c', r1, r2, h, n].join(), () => new T.CylinderGeometry(r1, r2, h, n)), c, o);
  const cap = (r, len, c, o, n = 14) => P(geo(['p', r, len, n].join(), () => new T.CapsuleGeometry(r, len, 5, n)), c, o);
  const tor = (R, r, c, arc = PI * 2, o, n = 28, m = 8) => P(geo(['t', R, r, arc, n, m].join(), () => new T.TorusGeometry(R, r, m, n, arc)), c, o);
  const box = (w, h, d, c, o, r = .25, n = 3) => P(geo(['x', w, h, d, r, n].join(), () => KIT.rboxGeo(w, h, d, r * Math.min(w, h, d), n)), c, o);
  // aro acostado (cuello, bastilla, cinturón): radios en x y z, y grosor
  const aro = (rx, rz, tubo, c, o) => { const m = tor(1, .05, c, PI * 2, o, 32, 8); m.rotation.x = PI / 2; m.scale.set(rx, rz, tubo / .05); return m; };
  const lat = (pts, seg = 24, a0 = 0, al = PI * 2) => geo('l' + seg + '|' + a0.toFixed(3) + '|' + al.toFixed(3) + '|' + pts.map(p => p[0].toFixed(3) + '_' + p[1].toFixed(3)).join(), () => new T.LatheGeometry((pts[pts.length - 1][1] < pts[0][1] ? pts.slice().reverse() : pts).map(p => new T.Vector2(Math.max(p[0], 1e-4), p[1])), seg, a0, al));
  const V = () => { const g = new T.Group(); g.userData.vivo = true; return g; };
  // voltea las caras si la pieza quedó al revés
  function afuera(g) {
    const p = g.attributes.position, ix = g.index.array, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), ce = new T.Vector3(); let vol = 0;
    for (let i = 0; i < p.count; i++) ce.add(a.fromBufferAttribute(p, i)); ce.multiplyScalar(1 / p.count);
    for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(p, ix[i]).sub(ce); b.fromBufferAttribute(p, ix[i + 1]).sub(ce); c.fromBufferAttribute(p, ix[i + 2]).sub(ce); vol += a.dot(b.cross(c)); }
    if (vol < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    g.computeVertexNormals(); return g;
  }
  const mkGeo = (pos, idx, uv) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; };
  // tubo que cambia de grosor a lo largo de una curva (mechones, cola de caballo)
  function tubo(key, pts, rad, n = 14, m = 10, squash = 1, ref = [0, 0, 1]) {
    return geo('tb' + key, () => {
      const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2]))), pos = [], idx = [], rf = new T.Vector3(...ref), tg = new T.Vector3(), bn = new T.Vector3(), nr = new T.Vector3(), c = new T.Vector3();
      for (let i = 0; i <= n; i++) {
        const t = i / n; cv.getPoint(t, c); cv.getTangent(t, tg); bn.crossVectors(tg, rf).normalize(); nr.crossVectors(bn, tg).normalize();
        const r = Math.max(.002, rad(t));
        for (let j = 0; j < m; j++) { const a = j / m * PI * 2, cx = Math.cos(a) * r, cy = Math.sin(a) * r * squash; pos.push(c.x + bn.x * cx + nr.x * cy, c.y + bn.y * cx + nr.y * cy, c.z + bn.z * cx + nr.z * cy); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = i * m + j, B = i * m + (j + 1) % m, C = A + m, D = B + m; idx.push(A, C, B, B, C, D); }
      const c0 = pos.length / 3; cv.getPoint(0, c); pos.push(c.x, c.y, c.z); cv.getPoint(1, c); pos.push(c.x, c.y, c.z);
      for (let j = 0; j < m; j++) { idx.push(c0, j, (j + 1) % m); idx.push(c0 + 1, n * m + (j + 1) % m, n * m + j); }
      return afuera(mkGeo(pos, idx));
    });
  }
  // falda: un torno con pliegues; prof = [[radio, y], ...] de arriba abajo, amp(v) = qué tanto se ondula
  function faldaGeo(key, prof, seg, pliegues, amp, n = 22) {
    return geo('fa' + key, () => {
      const pos = [], idx = [], uv = [], m = prof.length - 1;
      const en = v => { const f = Math.min(m - 1e-6, v * m), i = Math.floor(f), s = f - i; return [lerp(prof[i][0], prof[i + 1][0], s), lerp(prof[i][1], prof[i + 1][1], s)]; };
      for (let i = 0; i <= n; i++) {
        const v = i / n, [r, y] = en(v), am = amp(v);
        for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2, w = r * (1 + am * Math.sin(a * pliegues + v * 2.2)); pos.push(Math.sin(a) * w, y, Math.cos(a) * w); uv.push(j / seg, 1 - v); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const A = i * (seg + 1) + j, B = A + 1, C = A + seg + 1, D = C + 1; idx.push(A, C, B, B, C, D); }
      const g = mkGeo(pos, idx, uv); afuera(g);
      // la costura (primera y última columna) comparte normal
      const nm = g.attributes.normal; for (let i = 0; i <= n; i++) { const A = i * (seg + 1), B = A + seg, x = nm.getX(A) + nm.getX(B), y = nm.getY(A) + nm.getY(B), z = nm.getZ(A) + nm.getZ(B), l = Math.hypot(x, y, z) || 1; nm.setXYZ(A, x / l, y / l, z / l); nm.setXYZ(B, x / l, y / l, z / l); }
      return g;
    });
  }

  /* ---------- pelo: una esfera que se "infla" donde hay pelo ---------- */
  const tab = pts => a => { let i = 0; while (i < pts.length - 2 && a > pts[i + 1][0]) i++; const p = pts[i], q = pts[i + 1]; return lerp(p[1], q[1], ss(p[0], q[0], a)); };
  // qué tan adentro del pelo cae un punto (0 = fuera, 1 = dentro), con el borde igual de suave aunque la línea del pelo baje de golpe
  const borde = (L, a, y) => { const d = (L(a + .03) - L(a - .03)) / .06; return ss(-.045, .085, (y - L(a)) / Math.sqrt(1 + d * d)); };
  // fn(dirección) -> [grosor (negativo = sin pelo), tono 0..1 para los reflejos]
  function capGeo(key, fn, det = 24) {
    return geo('h' + key + det, () => {
      const src = new T.IcosahedronGeometry(1, det), p = src.attributes.position, map = new Map(), raw = [], v = new T.Vector3(), tri = [];
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize();
        const k = Math.round(v.x * 4e3) + ',' + Math.round(v.y * 4e3) + ',' + Math.round(v.z * 4e3);
        let j = map.get(k);
        if (j === undefined) { j = raw.length; map.set(k, j); const r = fn(v); raw.push({ x: v.x * (1 + r[0]), y: v.y * (1 + r[0]), z: v.z * (1 + r[0]), t: r[0], s: r[1], id: -1 }); }
        tri.push(j);
      }
      const pos = [], tono = [], idx = [];
      for (let i = 0; i < tri.length; i += 3) {
        const a = raw[tri[i]], b = raw[tri[i + 1]], c = raw[tri[i + 2]];
        if (a.t < -.035 && b.t < -.035 && c.t < -.035) continue;
        for (const q of [a, b, c]) { if (q.id < 0) { q.id = pos.length / 3; pos.push(q.x, q.y, q.z); tono.push(q.s); } idx.push(q.id); }
      }
      const g = mkGeo(pos, idx); g.setAttribute('tono', new T.Float32BufferAttribute(tono, 1)); g.computeVertexNormals(); src.dispose(); return g;
    });
  }
  const PELO = {
    // Lucho: copete alto peinado hacia arriba y atrás, con raya a su derecha; frente y sienes bien cubiertas
    lucho: (() => {
      const L = tab([[0, .57], [.45, .55], [.9, .44], [1.08, .2], [1.24, -.2], [1.4, -.24], [1.56, .05], [1.86, .08], [2.12, -.3], [PI, -.46]]);
      return v => {
        const a = Math.atan2(v.x, v.z), m = borde(L, Math.abs(a), v.y);
        if (m <= 0) return [-.06, 0];
        const top = ss(.24, .8, v.y), fr = ss(-.95, .75, v.z), p = v.x * .6 + v.z * .8, onda = Math.sin(p * 19 + 1.2 * Math.sin(v.y * 4 + v.x * 2));
        let t = .036 + top * (.1 + .18 * fr + .07 * v.x) + top * .017 * onda;
        t += .075 * Math.exp(-(((v.y - .7) / .17) ** 2)) * ss(.2, .85, v.z) * (1 + .5 * v.x);                      // el rollo del copete, justo arriba de la frente
        t -= .055 * top * Math.exp(-(((v.x + .42) / .075) ** 2)) * ss(-.6, 0, v.z);               // la raya
        return [lerp(-.06, t, m), top * (.5 + .5 * onda) * .38];
      };
    })(),
    // Mike (clave interna santi): rubio despeinado, con fleco hacia un lado
    santi: (() => {
      const L0 = tab([[0, .44], [.8, .42], [1.05, .2], [1.22, -.14], [1.42, -.16], [1.56, 0], [1.86, .02], [2.1, -.36], [PI, -.5]]), L = a => L0(Math.abs(a)) - .17 * Math.exp(-(((a + .35) / .5) ** 2));
      return v => {
        const a = Math.atan2(v.x, v.z), fleco = Math.exp(-(((a + .35) / .5) ** 2)), m = borde(L, a, v.y);
        if (m <= 0) return [-.06, 0];
        const top = ss(.12, .7, v.y), fr = ss(-.9, .8, v.z), p = v.x * .66 + v.z * .75, onda = Math.sin(p * 12.5 + 2.2 * Math.sin(v.y * 3 + v.x * 2.4));
        const t = .075 + top * (.085 + .05 * fr) + .06 * fleco * ss(.2, .9, v.z) + (.012 + .024 * top) * onda + .018 * noise(v.x * 5 + 4, v.y * 5, v.z * 5);
        return [lerp(-.06, t, m), (.5 + .5 * onda) * .55];
      };
    })(),
    // Yorka: raya en medio, liso arriba; a los lados cae hasta los hombros y atrás hasta media espalda, con ondas en las puntas
    yorka: (() => {
      const L = tab([[0, .62], [.2, .57], [.45, .38], [.66, .02], [.8, -.6], [.9, -1.3], [PI, -1.3]]);
      return v => {
        const az = Math.atan2(v.x, v.z), a = Math.abs(az), m = borde(L, a, v.y);
        if (m <= 0) return [-.06, 0];
        const linea = Math.sin(v.z * 24 + 2.5 * Math.abs(v.x));
        let t = .065 + .05 * ss(.5, -.5, v.y) + .007 * linea, tono = (.5 + .5 * linea) * .45 * ss(-.2, .6, v.y);
        t -= .04 * Math.exp(-((v.x / .045) ** 2)) * ss(-.35, .3, v.z) * ss(.3, .7, v.y);
        // de la nuca para abajo el pelo ya no sigue a la cabeza: cae como una cortina (más larga atrás) y se redondea en las puntas
        if (v.y < 0) {
          const hh = Math.sqrt(Math.max(.02, 1 - v.y * v.y)), atras = ss(1.4, 2.3, a), fondo = lerp(1.22, 1.7, atras), mecha = Math.sin(az * 13 + 1.3 * Math.sin(az * 5));
          let s = 1.06 / hh;
          for (let i = 0; i < 6; i++) {
            const y = Math.max(-fondo, s * v.y), punta = ss(-.7, -1.5, y);
            const R = (1.07 - .06 * ss(-.05, -.8, y) + .05 * punta) * (1 - .3 * atras * ss(-.35, -1.6, y)) * (1 + .055 * punta * Math.sin(az * 7 + y * 4) + .01 * mecha * ss(-.05, -.5, y));
            s = 1 / ((hh / R) ** 6 + (-v.y / fondo) ** 6) ** (1 / 6);
          }
          const k = ss(.8, 1.2, a); t = lerp(t, Math.max(t, s - 1), k); tono = lerp(tono, Math.max(tono, (.5 + .5 * mecha) * .3), k * ss(-.05, -.5, v.y));
        }
        return [lerp(-.06, t, m), tono];
      };
    })(),
    // Rubí: fleco de lado y el pelo recogido hacia la cola de caballo
    rubi: (() => {
      const L0 = tab([[0, .3], [.5, .33], [.85, .36], [1.05, .1], [1.2, -.3], [1.36, -.34], [1.52, 0], [1.86, .02], [2.1, -.26], [PI, -.36]]), L = a => L0(Math.abs(a)) + .06 * Math.sin(a * 1.3) * ss(1.3, .4, Math.abs(a));
      const q = new T.Vector3(0, .72, -.69).normalize(), e1 = new T.Vector3(1, 0, 0), e2 = new T.Vector3().crossVectors(q, e1), w = new T.Vector3();
      return v => {
        const a = Math.atan2(v.x, v.z), m = borde(L, a, v.y);
        if (m <= 0) return [-.06, 0];
        w.copy(v).addScaledVector(q, -v.dot(q)); const ang = Math.atan2(w.dot(e1), w.dot(e2)), raya = Math.sin(ang * 18);
        const fl = ss(.5, .95, v.z) * ss(0, .5, v.y), t = .06 + .06 * fl + .009 * raya * (1 - fl) + .012 * fl * Math.sin(a * 16);
        return [lerp(-.06, t, m), (.5 + .5 * raya) * .22];
      };
    })()
  };

  /* ---------- tela de flores (la falda blanca con negro) ---------- */
  let TEXF = null;
  function texFlores() {
    if (TEXF) return TEXF;
    const c = document.createElement('canvas'), S = 512; c.width = c.height = S; const x = c.getContext('2d'), BG = '#fbfaf5', IK = '#17161a';
    x.fillStyle = BG; x.fillRect(0, 0, S, S); x.lineCap = 'round';
    let sd = 21; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const flor = (cx, cy, R) => {
      x.fillStyle = IK; const n = 5 + Math.floor(r() * 2), a0 = r() * 6;
      for (let i = 0; i < n; i++) { const a = a0 + i / n * PI * 2; x.beginPath(); x.ellipse(cx + Math.cos(a) * R * .52, cy + Math.sin(a) * R * .52, R * .56, R * .4, a, 0, PI * 2); x.fill(); }
      x.fillStyle = BG; x.beginPath(); x.arc(cx, cy, R * .14, 0, PI * 2); x.fill();
      x.strokeStyle = BG; x.lineWidth = R * .05; for (let i = 0; i < n; i++) { const a = a0 + (i + .5) / n * PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * R * .3, cy + Math.sin(a) * R * .3); x.lineTo(cx + Math.cos(a) * R * .8, cy + Math.sin(a) * R * .8); x.stroke(); }
    };
    const rama = (cx, cy, L, a) => {
      x.strokeStyle = IK; x.fillStyle = IK; x.lineWidth = 4; x.beginPath(); x.moveTo(cx, cy);
      const ex = cx + Math.cos(a) * L, ey = cy + Math.sin(a) * L; x.quadraticCurveTo(cx + Math.cos(a + .5) * L * .6, cy + Math.sin(a + .5) * L * .6, ex, ey); x.stroke();
      for (let i = 1; i <= 4; i++) { const k = i / 4.4, px = lerp(cx, ex, k), py = lerp(cy, ey, k), b = a + (i % 2 ? 1 : -1) * 1.0, l = L * .3; x.beginPath(); x.ellipse(px + Math.cos(b) * l * .5, py + Math.sin(b) * l * .5, l * .52, l * .2, b, 0, PI * 2); x.fill(); }
      x.beginPath(); x.arc(ex, ey, 7, 0, PI * 2); x.fill();
    };
    const rep = f => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { x.save(); x.translate(dx, dy); f(); x.restore(); } };
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const cx = (i + .5 + (r() - .5) * .5) * S / 3 + (j % 2) * S / 6, cy = (j + .5 + (r() - .5) * .5) * S / 3, R = 40 + r() * 20, a = r() * 6, st = sd;
      rep(() => { sd = st; rama(cx, cy, R * 1.9, a); rama(cx, cy, R * 1.6, a + 2.3 + r()); flor(cx, cy, R); if (r() > .3) flor(cx + Math.cos(a + 4) * R * 1.5, cy + Math.sin(a + 4) * R * 1.5, R * .55); });
    }
    TEXF = new T.CanvasTexture(c); TEXF.wrapS = TEXF.wrapT = T.RepeatWrapping; TEXF.repeat.set(3, 1); TEXF.colorSpace = T.SRGBColorSpace; TEXF.anisotropy = 4; return TEXF;
  }
  const MATS = new WeakMap();
  function matFlores(K) { let m = MATS.get(K); if (!m) { m = K.S.mat('#ffffff', {}); m.map = texFlores(); MATS.set(K, m); } return m; }
  // Para quien crea un renderer aparte y luego lo destruye (el vestidor): suelta lo que las figuras de ese kit dejaron en la tarjeta de video.
  // La tela y la falda se comparten con el juego; se vuelven a subir solas la próxima vez que se dibujen.
  function libera(K) { const m = MATS.get(K); if (m) { m.dispose(); MATS.delete(K); } if (TEXF) TEXF.dispose(); const g = GEO.get('fa3'); if (g) g.dispose(); }

  /* ---------- fundir: cada parte rígida queda en una o dos mallas, con el color en los vértices ---------- */
  function bake(K, node, lista) {
    node.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(node.matrixWorld).invert(), acc = {}, vivos = [], gone = [], mm = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(), c1 = new T.Color(), c2 = new T.Color();
    (function walk(o) {
      for (const ch of o.children) {
        if (ch.userData.vivo) { vivos.push(ch); continue; }
        if (ch.isMesh) {
          if (ch.userData.keep) continue;
          gone.push(ch); const s = acc[ch.userData.k] || (acc[ch.userData.k] = { pos: [], nor: [], col: [], idx: [] });
          const g = ch.geometry, p = g.attributes.position, n = g.attributes.normal, tn = g.attributes.tono, base = s.pos.length / 3;
          mm.multiplyMatrices(inv, ch.matrixWorld); nm.getNormalMatrix(mm); c1.set(ch.userData.c); if (tn) c2.set(ch.userData.c2 || ch.userData.c);
          for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i).applyMatrix4(mm); s.pos.push(v.x, v.y, v.z);
            v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); s.nor.push(v.x, v.y, v.z);
            if (tn) { const k = tn.getX(i); s.col.push(lerp(c1.r, c2.r, k), lerp(c1.g, c2.g, k), lerp(c1.b, c2.b, k)); } else s.col.push(c1.r, c1.g, c1.b);
          }
          if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) s.idx.push(base + ix[i]); } else for (let i = 0; i < p.count; i++) s.idx.push(base + i);
        }
        walk(ch);
      }
    })(node);
    gone.forEach(m => m.parent.remove(m));
    for (const k in acc) {
      const s = acc[k], g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(s.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(s.nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(s.col, 3)); g.setIndex(s.idx);
      const mat = K.mat('#ffffff', k === 'g' ? { vc: 1, gloss: 1 } : { vc: 1 }); if (!mat.vertexColors) { mat.vertexColors = true; mat.needsUpdate = true; }
      const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; node.add(m); lista.push(g);
    }
    vivos.forEach(o => bake(K, o, lista));
  }

  /* ---------- cuerpo ---------- */
  // radio del torso según la altura u (0 = cadera, 1 = cuello)
  function perfil(pts) {
    return u => {
      let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++;
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], h = p2[0] - p1[0], s = Math.min(1, Math.max(0, (u - p1[0]) / h));
      const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * h, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * p1[1] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * p2[1] + (s3 - s2) * m2;
    };
  }
  const CUERPO = {
    h: { lr: .108, lx: .14, hipY: .37, bh: .5, ar: .086, arm: .3, zs: .8, cuello: .1, pf: [[-.22, .12], [-.1, .225], [0, .258], [.14, .268], [.4, .258], [.66, .288], [.84, .286], [.94, .245], [1, .12]] },
    m: { lr: .088, lx: .106, hipY: .39, bh: .48, ar: .066, arm: .3, zs: .82, cuello: .082, pf: [[-.22, .1], [-.1, .2], [0, .228], [.12, .236], [.42, .176], [.66, .212], [.84, .206], [.94, .176], [1, .096]] }
  };

  function zapato(B, p, skin) {
    const g = new T.Group(), lr = B.lr, c = p.c, c2 = p.c2 || '#ffffff';
    if (p.t === 'sandalia') {
      g.add(at(E(lr * 1.22, .022, lr * 2.05, SUELA, null, 1), 0, .022, lr * .5), at(E(lr * .98, lr * .52, lr * 1.75, skin, null, 1), 0, .04 + lr * .42, lr * .45));
      g.add(at(rt(E(lr * 1.08, lr * .5, lr * .62, c, null, 1), .25, 0, 0), 0, .045 + lr * .5, lr * 1.0));
    } else if (p.t === 'tacon') {
      g.add(at(E(lr * .95, lr * .55, lr * 1.9, c, GL, 1), 0, lr * .58, lr * .55), at(cyl(lr * .22, lr * .16, lr * 1.0, c, GL, 8), 0, lr * .45, -lr * .75));
    } else if (p.t === 'zapato') {
      g.add(at(E(lr * 1.26, .03, lr * 2.1, '#15130f', null, 1), 0, .03, lr * .55), at(E(lr * 1.16, lr * .72, lr * 1.95, c, GL, 1), 0, .035 + lr * .56, lr * .52));
    } else {
      g.add(at(E(lr * 1.34, .036, lr * 2.15, '#ffffff', null, 1), 0, .036, lr * .55), at(E(lr * 1.22, lr * .8, lr * 1.95, c, null, 1), 0, .04 + lr * .6, lr * .5));
      g.add(at(E(lr * 1.02, lr * .42, lr * .7, c2, null, 1), 0, .04 + lr * .4, lr * 1.85), at(rt(E(lr * .55, lr * .14, lr * .7, c2, null, 0), -.5, 0, 0), 0, .04 + lr * 1.2, lr * .95));
    }
    return g;
  }

  function persona(K, who, look) {
    const W = DEF[who], B = CUERPO[W.sexo], Rp = ROPAS[who].find(r => r.id === look.ropa), top = Rp.top, bot = Rp.bot, fem = W.sexo === 'm', skin = W.skin;
    const g = new T.Group(), pos = V(); g.add(pos); g.pos = pos;
    const hr = .43, sy = .94, topY = B.hipY + B.bh, headY = topY + .41, yU = u => B.hipY + B.bh * u, R = perfil(B.pf), zs = B.zs, lr = B.lr;
    const conFalda = bot.t === 'falda3' || bot.t === 'largo' || bot.t === 'corto', gordo = top.t === 'sudadera' || top.t === 'sueter', dT = gordo ? .03 : .012;
    const tramo = (u0, u1, d, n = 12) => { const p = []; for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n); p.push([R(u) + d, yU(u)]); } return p; };
    const torno = (pts, c, o, seg) => sc(P(lat(pts, seg), c, o), 1, 1, zs);
    const front = (u, d = 0) => (R(u) + d) * zs;
    // parche pegado al torso: entre u0 y u1, con medio ancho w(u) y centro c(u) en radianes (0 = al frente)
    const parche = (u0, u1, w, col, o = {}) => {
      const n = o.n || 8, m = o.m || 4, d = o.d ?? dT + .008, cf = o.c || (() => 0), pp = [], idx = [];
      for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n), r = R(u) + d, hw = w(u), c0 = cf(u); for (let j = 0; j <= m; j++) { const a = c0 + hw * (j / m * 2 - 1); pp.push(Math.sin(a) * r, yU(u), Math.cos(a) * r * zs); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = i * (m + 1) + j, Bq = A + 1, C = A + m + 1, D = C + 1; idx.push(A, Bq, C, Bq, D, C); }
      const ge = mkGeo(pp, idx); ge.computeVertexNormals(); return P(ge, col, o.gl ? GL : null);
    };

    /* piernas */
    g.legs = [];
    const piso = -(B.hipY - .02), largoP = B.hipY - .02 - .075;
    for (const s of [1, -1]) {
      const l = V(); l.position.set(s * B.lx, B.hipY - .02, 0); pos.add(l); g.legs.push(l);
      if (conFalda) l.add(at(cyl(lr * .9, lr * .78, largoP, skin, null, 14), 0, -largoP / 2, 0));
      else if (bot.t === 'short') {
        const a = largoP * .46; l.add(at(cyl(lr * 1.16, lr * 1.2, a, bot.c, null, 16), 0, -a / 2, 0), at(aro(lr * 1.22, lr * 1.22, .02, mix(bot.c, '#000000', .08)), 0, -a, 0), at(cyl(lr * .92, lr * .8, largoP - a, skin, null, 14), 0, -a - (largoP - a) / 2, 0));
      } else {
        const fl = bot.flare || 1; l.add(at(cyl(lr * 1.1, lr * 1.0 * fl, largoP, bot.c, null, 16), 0, -largoP / 2, 0));
        if (fl < 1.5) l.add(at(aro(lr * 1.03 * fl, lr * 1.03 * fl, .022, mix(bot.c, '#000000', .06)), 0, -largoP + .012, 0));
      }
      l.add(at(zapato(B, Rp.pies, skin), 0, piso, 0));
    }
    g.paso = conFalda ? (bot.t === 'corto' ? .7 : .42) : 1;

    /* torso */
    const body = g.body = V(); pos.add(body);
    const desnudo = top.t === 'tirantes', uh = top.metido ? .3 : (top.peplum ? .36 : .08);
    if (desnudo) {
      body.add(torno(tramo(.2, 1, 0, 12).concat([[.001, topY + .012]]), skin));
      body.add(torno([[R(top.u0) + .02, yU(top.u0)]].concat(tramo(top.u0, top.u1, .014, 8), [[R(top.u1) + .02, yU(top.u1) + .008], [R(top.u1) + .004, yU(top.u1) + .012]]), top.c));
      for (const s of [1, -1]) { const st = tor(front(top.u1) + .004, .011, top.c, PI, null, 16, 6); st.rotation.y = -PI / 2; st.scale.set(1, .62, 1); body.add(at(st, s * R(top.u1) * .55, yU(top.u1) - .005, 0)); }
    } else {
      body.add(torno(tramo(uh, 1, dT, 12).concat([[B.cuello + .012, topY + .018]]), top.c));
      if (!top.peplum) body.add(at(aro(R(uh) + dT + .006, (R(uh) + dT + .006) * zs, gordo ? .05 : .022, gordo ? mix(top.c, '#000000', .07) : top.c), 0, yU(uh) + .008, 0));
      // escote
      if (top.v) body.add(parche(.7, .995, u => .34 * ss(.7, 1, u), skin, { d: dT + .004, n: 6 }));
      else if (top.t === 'tank') body.add(parche(.9, .998, u => .5 * ss(.88, 1, u) + .15, skin, { d: dT + .004, n: 5, m: 6 }));
      else if (top.t === 'tee' || top.t === 'sueter') body.add(at(aro(B.cuello + .03, (B.cuello + .03) * .95, .024, mix(top.c, '#ffffff', .08)), 0, topY + .004, 0));
      if (top.rayas) for (const u of [.42, .56, .7, .84]) body.add(torno(tramo(u, u + .055, dT + .004, 2), top.rayas));
    }
    if (top.peplum) body.add(torno([[R(.4) + dT, yU(.4)], [R(.36) + dT + .01, yU(.36)], [R(.2) + .06, yU(.2)], [R(.08) + .085, yU(.08)], [R(.08) + .07, yU(.08) - .008]], top.c));
    if (top.t === 'camisa') {
      body.add(parche(uh, .99, () => .075, mix(top.c, '#ffffff', .07), { n: 10, m: 2 }));
      for (const u of top.corbata ? [] : [.2, .37, .54, .71, .88]) if (u > uh) body.add(at(E(.02, .02, .009, top.botones, null, 0), 0, yU(u), front(u, dT + .012)));
      for (const s of [1, -1]) body.add(parche(.9, 1.0, u => .2, mix(top.c, '#ffffff', .1), { d: dT + .012, n: 3, m: 3, c: () => s * .3 }));
      if (top.corbata) { body.add(parche(.3, .93, u => .05 + .06 * ss(.93, .42, u) * ss(.26, .4, u), top.corbata, { d: dT + .016, n: 10, m: 2 }), at(box(.07, .06, .04, mix(top.corbata, '#000000', .15)), 0, yU(.94), front(.94, dT + .012))); }
    }
    if (top.t === 'polo') {
      body.add(parche(.66, .99, () => .085, top.c2, { n: 5, m: 2 }), parche(.66, .99, () => .06, top.c, { n: 5, m: 2, d: dT + .012 }));
      for (const u of [.72, .82, .92]) body.add(at(E(.017, .017, .008, '#e9e6dd', null, 0), 0, yU(u), front(u, dT + .016)));
      for (const s of [1, -1]) { body.add(parche(.88, 1.0, u => .3, top.c2, { d: dT + .012, n: 3, m: 4, c: () => s * .42 }), parche(.905, 1.0, u => .26, top.c, { d: dT + .017, n: 3, m: 4, c: () => s * .44 })); }
    }
    if (top.t === 'sudadera') {
      if (top.capucha) { body.add(at(E(.2, .12, .13, mix(top.c, '#000000', .06), null, 1), 0, topY - .05, -R(.9) * zs - .02)); for (const s of [1, -1]) body.add(at(cap(.008, .12, BLANCO, null, 6), s * .05, yU(.8), front(.8, dT + .01))); body.add(parche(.16, .4, () => .6, mix(top.c, '#000000', .07), { d: dT + .01, n: 4, m: 6 })); }
      else {
        body.add(parche(.62, .99, () => .028, SILVER, { d: dT + .012, n: 5, m: 2, gl: 1 }), at(box(.024, .05, .014, SILVER, GL), 0, yU(.6), front(.6, dT + .014)));
        for (const s of [1, -1]) body.add(parche(.86, 1.02, u => .34, mix(top.c, '#ffffff', .1), { d: dT + .014, n: 3, m: 4, c: () => s * .46 }));
        body.add(parche(.93, 1.0, () => .16, top.c2, { d: dT + .006, n: 2, m: 3 }));
      }
    }
    if (!conFalda) {
      body.add(torno([[.001, yU(-.25)]].concat(tramo(-.22, .34, .004, 10)), bot.c));
      if (Rp.cinturon) body.add(at(aro(R(.3) + .014, (R(.3) + .014) * zs, .04, Rp.cinturon), 0, yU(.3), 0), at(box(.06, .045, .02, SILVER, GL), 0, yU(.3), front(.3, .02)));
      if (bot.overol) {
        body.add(parche(.3, .78, u => .46 - .1 * ss(.3, .78, u), bot.c, { d: dT + .01, n: 6, m: 6 }), parche(.5, .64, () => .22, mix(bot.c, '#000000', .1), { d: dT + .016, n: 2, m: 3 }), torno(tramo(.26, .36, dT + .012, 3), bot.c));
        for (const s of [1, -1]) { const st = tor(front(.78) + .012, .026, bot.c, PI, null, 16, 6); st.rotation.y = -PI / 2; st.scale.set(1, .66, 1); body.add(at(st, s * R(.78) * .5, yU(.78) - .01, 0), at(E(.026, .026, .012, GOLD, GL, 0), s * R(.78) * .5, yU(.76), front(.76, dT + .016))); }
      }
    }
    // cuello
    body.add(at(cyl(B.cuello, B.cuello * 1.06, .13, skin, null, 14), 0, topY + .03, 0));

    /* falda o vestido */
    if (conFalda) {
      const fa = g.falda = V(); pos.add(fa); const w = R(.36) + .016;
      if (bot.t === 'falda3') {
        const prof = [[w, yU(.36)], [w + .012, yU(.3)], [.238, .425], [.256, .418], [.288, .29], [.306, .283], [.345, .125], [.337, .115]];
        const m = new T.Mesh(faldaGeo('3', prof, 72, 18, v => .008 + .04 * v, 24), matFlores(K)); m.userData.keep = true; m.castShadow = m.receiveShadow = true; m.scale.z = .92; fa.add(m);
        fa.add(at(aro(w + .01, (w + .01) * zs, .04, BLANCO), 0, yU(.355), 0));
        for (const s of [1, -1]) fa.add(at(rt(tor(.022, .006, BLANCO, PI * 2, null, 10, 5), 0, 0, s * .5), s * .024, yU(.33), front(.34, .03)), at(rt(cap(.005, .09, BLANCO, null, 6), .12, 0, s * .12), s * .014, yU(.2), front(.2, .05)));
      } else if (bot.t === 'largo') {
        const prof = [[w, yU(.36)], [w + .016, yU(.22)], [.236, .46], [.262, .3], [.3, .16], [.355, .05], [.375, .022]];
        fa.add(at(sc(P(faldaGeo('L', prof, 64, 11, v => .085 * v * v, 22), bot.c), 1, 1, 1.02), 0, 0, -.02));
        fa.add(at(aro(w + .008, (w + .008) * zs, .04, bot.c2), 0, yU(.36), 0));
      } else {
        const prof = [[w, yU(.36)], [w + .02, yU(.24)], [.26, .46], [.31, .36], [.335, .3], [.33, .292]];
        fa.add(sc(P(faldaGeo('C', prof, 56, 12, v => .06 * v, 14), bot.c), 1, 1, .94), at(aro(w + .008, (w + .008) * zs, .04, bot.c2), 0, yU(.36), 0));
      }
    }

    /* brazos */
    g.arms = [];
    const ar = B.ar, arm = B.arm, f = top.manga || 0, cm = gordo ? 1.3 : 1.18;
    for (const s of [1, -1]) {
      const a = V(); a.position.set(s * (R(.86) + ar * .1 + (f ? dT : 0)), yU(.86), 0); a.rotation.z = s * .16; body.add(a); g.arms.push(a);
      a.add(at(cap(ar, arm, skin), 0, -arm / 2, 0), at(E(ar * 1.22, ar * 1.3, ar * 1.2, skin, null, 1), 0, -arm - ar * .7, 0), at(ball(ar * .52, skin, null, 0), -s * ar * .55, -arm - ar * .35, ar * .9));
      if (f) {
        const L = arm * f + ar * .2;
        a.add(at(ball(ar * cm * .99, top.c, null, 1), 0, 0, 0), at(cyl(ar * cm, ar * (f >= 1 ? cm * .9 : cm * 1.02), L, top.c, null, 14), 0, -L / 2, 0));
        const borde = top.t === 'polo' ? top.c2 : (f > .5 && f < 1 ? mix(top.c, '#ffffff', .1) : (gordo ? mix(top.c, '#000000', .07) : top.c));
        a.add(at(aro(ar * cm * (f >= 1 ? .95 : 1.05), ar * cm * (f >= 1 ? .95 : 1.05), f > .5 ? .045 : .022, borde), 0, -L + .01, 0));
      } else a.add(ball(ar * 1.1, skin, null, 1));
    }
    if (Rp.reloj) { const a = g.arms[0]; a.add(at(cyl(ar * 1.2, ar * 1.2, .05, SILVER, GL, 14), 0, -arm * .93, 0), at(rt(cyl(.05, .05, .024, '#1b2330', GL, 14), 0, 0, PI / 2), ar * 1.2, -arm * .93, 0), at(rt(cyl(.058, .058, .016, SILVER, GL, 14), 0, 0, PI / 2), ar * 1.17, -arm * .93, 0)); }
    if (Rp.pulsera) g.arms[1].add(at(aro(ar * 1.12, ar * 1.12, .02, SILVER, GL), 0, -arm * .95, 0));
    if (Rp.pulseraOro) g.arms[0].add(at(aro(ar * 1.12, ar * 1.12, .016, GOLD, GL), 0, -arm * .95, 0));
    if (Rp.collar) {
      body.add(parche(.74, 1.0, u => .012, GOLD, { d: (desnudo ? .008 : dT + .008), n: 5, m: 1, c: u => .3 * ss(.76, 1, u), gl: 1 }), parche(.74, 1.0, u => .012, GOLD, { d: (desnudo ? .008 : dT + .008), n: 5, m: 1, c: u => -.3 * ss(.76, 1, u), gl: 1 }));
      const zy = yU(.71), z = front(.71, desnudo ? .012 : dT + .012); body.add(at(box(.024, .08, .014, GOLD, GL), 0, zy, z), at(box(.06, .024, .014, GOLD, GL), 0, zy + .016, z));
    }
    if (Rp.gafete) {
      for (const s of [1, -1]) body.add(parche(.36, 1.0, u => .03, '#2a2a2f', { d: dT + .01, n: 8, m: 1, c: u => s * .34 * ss(.4, 1, u) }));
      body.add(at(box(.14, .17, .016, '#f4f4f1', null, .12), 0, yU(.26), front(.3, dT + .02)), at(box(.085, .014, .018, '#3a3d45', null, .12), -.012, yU(.31), front(.3, dT + .021)), at(box(.06, .01, .018, '#a4a8b0', null, .12), -.024, yU(.26), front(.3, dT + .021)), at(box(.036, .036, .018, '#3a3d45', null, .12), .036, yU(.17), front(.3, dT + .021)));
    }

    /* cabeza */
    const h = g.head = V(); h.position.set(0, headY, 0); pos.add(h);
    h.add(E(hr, hr * sy, hr * .96, skin, null, 3));
    const sf = (x, y) => hr * .96 * Math.sqrt(Math.max(.02, 1 - (x / hr) ** 2 - (y / (hr * sy)) ** 2));
    const C = g.cara = cara(h, hr, { sf, brow: W.brow, lip: W.lip, liner: fem, ojo: fem ? .092 : .085, ceja: fem ? .019 : (who === 'lucho' ? .03 : .024), skin, pecas: who === 'rubi' });
    g.gesto = C.gesto;
    const HA = W.hair, pelo = (k, c2) => { const m = P(capGeo(k, PELO[k]), HA); m.userData.c2 = W.hair2; m.scale.set(hr, hr * sy, hr * .96); return m; };
    const oreja = () => { for (const s of [1, -1]) h.add(at(E(hr * .09, hr * .15, hr * .1, skin, null, 1), s * hr * .965, -hr * .08, -hr * .03), at(E(hr * .04, hr * .08, hr * .05, mix(skin, '#a8553a', .22), null, 0), s * hr * 1.01, -hr * .08, -hr * .01)); };
    h.add(pelo(who)); let alto = .08;
    if (who === 'lucho') { oreja(); alto = .13; }
    else if (who === 'santi') {
      oreja(); alto = .1;
    } else if (who === 'yorka') {
      const HA2 = mix(HA, W.hair2, .1);
      for (const s of [1, -1]) {
        h.add(P(tubo('mechY' + s, [[s * .74 * hr, -.42 * hr, .42 * hr], [s * .8 * hr, -.8 * hr, .34 * hr], [s * .62 * hr, -1.1 * hr, .33 * hr], [s * .47 * hr, -1.38 * hr, .29 * hr], [s * .5 * hr, -1.6 * hr, .25 * hr]], t => hr * (.155 - .09 * t) * (1 + .1 * Math.sin(t * 10)) * ss(1.02, .75, t), 18, 10, .62, [0, 0, 1]), HA2));
        if (Rp.aretes) h.add(at(tor(hr * .085, hr * .02, GOLD, PI * 2, GL, 14, 6), s * hr * .74, -hr * .5, hr * .6));
      }
      alto = Rp.sombrero ? .2 : .07;
      if (Rp.sombrero) {
        const hat = new T.Group(); hat.position.set(0, hr * .52, -hr * .04); hat.rotation.x = -.14; h.add(hat);
        hat.add(P(lat([[hr * .78, 0], [hr * .76, hr * .2], [hr * .7, hr * .42], [hr * .5, hr * .56], [.001, hr * .6]], 28), '#fbf8f1'), at(aro(hr * .79, hr * .79, hr * .13, '#1d1b1c'), 0, hr * .08, 0));
        hat.add(P(faldaGeo('ala', [[hr * .74, hr * .03], [hr * 1.2, hr * .0], [hr * 1.72, -hr * .1], [hr * 1.78, -hr * .14], [hr * 1.2, -hr * .035], [hr * .74, -.005 * hr]], 48, 5, v => .035 * Math.sin(v * PI), 10), '#fbf8f1'));
      }
    } else {
      oreja(); alto = .2;
      h.add(P(tubo('colaR', [[0, .7 * hr, -.6 * hr], [0, 1.04 * hr, -.98 * hr], [0, .8 * hr, -1.46 * hr], [0, .15 * hr, -1.66 * hr], [0, -.5 * hr, -1.56 * hr], [0, -.92 * hr, -1.34 * hr]], t => hr * (.15 + .2 * ss(0, .3, t) - .26 * ss(.45, 1, t)) * (1 + .07 * Math.sin(t * 16)), 18, 12, 1, [1, 0, 0]), mix(HA, W.hair2, .12)));
      h.add(at(rt(tor(hr * .2, hr * .07, '#1fa8a0', PI * 2, null, 14, 6), -.75, 0, 0), 0, .86 * hr, -.76 * hr));
      for (const s of [1, -1]) {
        h.add(P(tubo('mechR' + s, [[s * .86 * hr, .05 * hr, .42 * hr], [s * .95 * hr, -.3 * hr, .36 * hr], [s * .9 * hr, -.62 * hr, .4 * hr]], t => hr * .075 * ss(1.05, .5, t), 8, 8, .7), HA));
        if (Rp.aretes) h.add(at(ball(hr * .05, '#fbf6ea', GL, 0), s * hr * 1.0, -hr * .25, hr * .02));
      }
    }
    lentes(h, hr, sf, look.lentes, who);
    g.H = headY + hr * sy + alto; g.hr = hr; g.headY = headY; return g;
  }

  // Cara: ojos de cuenta con brillo (parpadean), cejas y una boca para cada gesto.
  function cara(h, hr, o) {
    const sf = o.sf, ex = hr * .36, ey = -hr * .06, ez = sf(ex, ey), eyes = [], brows = [], mo = {}, st = { g: 'feliz', wink: 0 };
    for (const s of [1, -1]) {
      const e = V(); e.position.set(s * ex, ey, ez); h.add(e); eyes.push(e);
      e.add(E(hr * o.ojo, hr * o.ojo * 1.36, hr * .05, INK, GL, 1), at(ball(hr * .027, '#ffffff', GL, 0), hr * .028, hr * .05, hr * .044));
      const p = V(); p.add(rt(cap(hr * o.ceja, hr * .15, o.brow, null, 8), 0, 0, PI / 2)); p.position.set(s * ex, ey + hr * .25, sf(ex, ey + hr * .25) + hr * .008); p.rotation.y = s * .35; h.add(p); brows.push(p);
      if (o.liner) { h.add(at(rt(E(hr * .08, hr * .02, hr * .02, INK, null, 0), 0, 0, s * .5), s * (ex + hr * .125), ey + hr * .095, sf(ex + hr * .125, ey + hr * .095))); h.add(at(rt(E(hr * .1, hr * .06, hr * .012, mix(o.skin, '#f07f86', .32), null, 0), 0, s * .62, 0), s * hr * .6, -hr * .34, sf(hr * .6, -hr * .34) + .001)); }
      if (o.pecas) for (const [dx, dy] of [[.5, -.24], [.6, -.3], [.42, -.33], [.68, -.22], [.54, -.38]]) h.add(at(ball(hr * .014, mix(o.skin, '#b9643a', .55), null, 0), s * hr * dx, hr * dy, sf(hr * dx, hr * dy)));
    }
    h.add(at(E(hr * .062, hr * .05, hr * .055, mix(o.skin, '#a8553a', .12), null, 0), 0, -hr * .225, sf(0, -hr * .225) + hr * .012));
    const my = -hr * .44, mz = sf(0, my) + hr * .012, tilt = .3;
    const boca = (k, ...ms) => { const b = V(); ms.forEach(m => b.add(m)); h.add(b); mo[k] = b; };
    const arc = (a, flip, y, R = .15) => { const m = tor(hr * R, hr * .027, o.lip, a, null, 14, 6); m.rotation.set(tilt, 0, flip ? (PI - a) / 2 : PI + (PI - a) / 2); return at(m, 0, y, mz); };
    boca('feliz', arc(PI * .8, 0, my + hr * .1)); boca('normal', arc(PI * .5, 0, my + hr * .12)); boca('triste', arc(PI * .6, 1, my - hr * .08)); boca('enojo', arc(PI * .45, 1, my - hr * .07, .12));
    boca('wow', at(E(hr * .075, hr * .095, hr * .03, '#5a2a2a', null, 1), 0, my, mz));
    const w = hr * .17, sh = new T.Shape(); sh.moveTo(-w, 0); sh.lineTo(w, 0); sh.absarc(0, 0, w, 0, PI, true);
    const risa = new T.Group(); risa.position.set(0, my + hr * .1, mz - hr * .02); risa.rotation.x = tilt * .6;
    risa.add(P(geo('risa', () => new T.ExtrudeGeometry(sh, { depth: hr * .02, bevelEnabled: false, curveSegments: 10 })), '#5a2227'), at(box(w * 1.5, w * .26, hr * .016, '#ffffff', null, .2, 3), 0, -w * .14, hr * .022), at(E(w * .5, w * .26, hr * .012, '#e8707a', null, 0), 0, -w * .72, hr * .022));
    boca('risa', risa);
    const BR = { feliz: [-.1, .27], normal: [0, .25], triste: [-.34, .26], wow: [-.06, .34], enojo: [.42, .2], risa: [-.14, .3] };
    const gesto = name => {
      st.wink = name === 'guiño' || name === 'guino' ? 1 : 0; if (st.wink) name = 'feliz';
      if (!mo[name]) name = 'normal'; st.g = name;
      for (const k in mo) mo[k].visible = k === name;
      brows.forEach((b, i) => { const s = i ? -1 : 1, q = BR[name]; b.rotation.z = s * q[0]; b.position.y = ey + hr * q[1]; });
    };
    const parpadea = c => eyes.forEach((e, i) => { e.scale.y = c || (st.wink && i === 1) ? .1 : (st.g === 'risa' ? .6 : 1); });
    return { gesto, parpadea, st };
  }

  function lentes(h, hr, sf, tipo, who) {
    if (!tipo || tipo === 'no') return;
    const ex = hr * .36, ey = -hr * .06, gz = sf(ex, ey) + hr * .1, pata = (R, y, c, t) => { for (const s of [1, -1]) h.add(at(rt(cyl(t, t, hr * .8, c, null, 6), PI / 2, 0, 0), s * (ex + R), ey + y, gz - hr * .44)); };
    if (tipo === 'suyos') {       // lentes delgados de forma hexagonal
      const R = hr * .25, tb = hr * .022, hex = geo('hex', () => new T.TorusGeometry(R, tb, 6, 6));
      for (const s of [1, -1]) h.add(at(rt(P(hex, FR, GL), 0, s * .3, PI / 6), s * ex, ey, gz));
      pata(R * .95, hr * .02, FR, tb); h.add(at(rt(cyl(tb, tb, ex * 2 - R * 1.8, FR, null, 6), 0, 0, PI / 2), 0, ey + hr * .03, gz + hr * .03));
      return;
    }
    const LENTE = '#14161b';
    if (who === 'lucho') {        // de aviador: gota oscura con aro de metal delgado y doble puente
      for (const s of [1, -1]) {
        const l = new T.Group(); l.position.set(s * ex * 1.04, ey - hr * .02, gz); l.rotation.set(0, s * .3, -s * .14); h.add(l);
        // la gota: arriba casi recta y ancha, abajo más angosta y caída hacia afuera
        const pts = []; for (let i = 0; i < 30; i++) { const th = i / 30 * PI * 2, c = Math.cos(th), sn = Math.sin(th), low = Math.max(0, -sn); pts.push([hr * (.285 * c * (1 - .2 * low * low) + s * .03 * low), hr * (sn > 0 ? .17 * Math.pow(sn, .8) : .27 * sn) + hr * .03]); }
        l.add(P(geo('avL' + s, () => { const sh = new T.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); sh.closePath(); return new T.ExtrudeGeometry(sh, { depth: hr * .02, bevelEnabled: false }).translate(0, 0, -hr * .01); }), '#2b2f38', GL));
        l.add(P(geo('avA' + s, () => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), true), 44, hr * .015, 5, true)), SILVER, GL));
      }
      pata(hr * .26, hr * .1, SILVER, hr * .016);
      h.add(at(rt(cyl(hr * .014, hr * .014, ex * 1.1, SILVER, GL, 6), 0, 0, PI / 2), 0, ey + hr * .17, gz + hr * .05), at(rt(cyl(hr * .014, hr * .014, ex * .7, SILVER, GL, 6), 0, 0, PI / 2), 0, ey + hr * .04, gz + hr * .06));
    } else if (who === 'yorka') { // ovalados y angostos, de pasta negra
      for (const s of [1, -1]) {
        const l = new T.Group(); l.position.set(s * ex * 1.02, ey + hr * .01, gz); l.rotation.set(0, s * .32, s * .06); h.add(l);
        l.add(E(hr * .27, hr * .15, hr * .03, '#0d0d10', null, 1), at(E(hr * .215, hr * .1, hr * .02, '#23262e', GL, 1), 0, 0, hr * .02));
      }
      pata(hr * .25, hr * .04, '#0d0d10', hr * .028); h.add(at(rt(cap(hr * .03, hr * .14, '#0d0d10', null, 6), 0, 0, PI / 2), 0, ey + hr * .04, gz + hr * .045));
    } else if (who === 'santi') { // cuadrados de pasta
      for (const s of [1, -1]) {
        const l = new T.Group(); l.position.set(s * ex * 1.03, ey, gz); l.rotation.set(0, s * .3, -s * .05); h.add(l);
        l.add(box(hr * .5, hr * .36, hr * .05, '#101014', null, .3, 3), at(box(hr * .4, hr * .26, hr * .03, LENTE, GL, .3, 3), 0, -hr * .01, hr * .022));
      }
      pata(hr * .24, hr * .1, '#101014', hr * .028); h.add(at(box(hr * .2, hr * .06, hr * .04, '#101014'), 0, ey + hr * .1, gz + hr * .04));
    } else {                      // redondos con aro dorado
      for (const s of [1, -1]) {
        const l = new T.Group(); l.position.set(s * ex * 1.03, ey, gz); l.rotation.set(0, s * .3, 0); h.add(l);
        l.add(E(hr * .23, hr * .23, hr * .022, '#3a2a22', GL, 1), sc(tor(1, .07, GOLD, PI * 2, GL, 24, 6), hr * .235, hr * .235, hr * .2));
      }
      pata(hr * .23, hr * .05, GOLD, hr * .016); h.add(at(rt(tor(hr * .1, hr * .014, GOLD, PI, GL, 10, 5), 0, 0, 0), 0, ey + hr * .02, gz + hr * .05));
    }
  }

  /* ---------- animación ---------- */
  function pose(t, m, ix) {
    const s = Math.sin, q = { ax0: 0, ax1: 0, az0: .16, az1: .16, lx0: 0, lx1: 0, lean: 0, bob: 0, hx: 0, hz: .04 * s(t * 1.1 + ix * 2), hy: 0, tw: 0, roll: 0 };
    if (m === true || m === 'anda') { const w = t * 9; q.ax0 = .55 * s(w); q.ax1 = -q.ax0; q.lx0 = -.62 * s(w); q.lx1 = -q.lx0; q.bob = .03 * Math.abs(s(w)); q.lean = .06; q.tw = .1 * s(w); }
    else if (m === 'corre') { const w = t * 14; q.ax0 = 1.0 * s(w); q.ax1 = -q.ax0; q.lx0 = -.95 * s(w); q.lx1 = -q.lx0; q.bob = .06 * Math.abs(s(w)); q.lean = .22; q.tw = .16 * s(w); q.az0 = q.az1 = .3; }
    else if (m === 'festeja') { const w = t * 6; q.az0 = 2.5 + .3 * s(w * 2); q.az1 = 2.5 + .3 * s(w * 2 + 1.3); q.bob = .24 * Math.abs(s(w)); q.lx0 = -.3 * Math.abs(s(w)); q.lx1 = .25 * Math.abs(s(w)); q.hx = -.14; q.tw = .22 * s(w); q.hz = .1 * s(w); }
    else if (m === 'triste') { q.hx = .4; q.lean = .13; q.az0 = q.az1 = .07; q.ax0 = q.ax1 = -.14; q.hz = .05 * s(t * .9); q.hy = .12 * s(t * .6); q.bob = -.015; }
    else if (m === 'cae') { const w = t * 17; q.az0 = 2.1 + .55 * s(w); q.az1 = 2.1 + .55 * s(w + 2); q.ax0 = .5 * s(w * .7); q.ax1 = -.5 * s(w * .7); q.lx0 = .75 * s(w); q.lx1 = -.75 * s(w); q.lean = -.32; q.hx = -.22; q.roll = .12 * s(w * .5); }
    else if (m === 'empuja') { const w = t * 10; q.ax0 = q.ax1 = -1.38 + .14 * s(w); q.az0 = q.az1 = .04; q.lean = .3; q.lx0 = .5 + .12 * s(w); q.lx1 = -.32 - .12 * s(w); q.hx = -.12; q.bob = -.02; }
    else { q.ax0 = .1 * s(t * 2.2 + ix); q.ax1 = -q.ax0; }
    return q;
  }

  // La figura completa, con su anillo de color para saber de quién es.
  function make(K, who, look) {
    who = DEF[who] ? who : (ALIAS[who] || 'lucho'); look = lookOk(who, look);
    const g = persona(K, who, look), D = DEF[who], root = new T.Group(), lista = [];
    const ring = K.cyl(.5, .5, .035, D.col, { raw: true }); ring.position.y = .018; ring.castShadow = false;
    root.add(ring, g); bake(K, g, lista);
    root.fig = g; root.who = who; root.def = D; root.look = look; g.gesto('feliz');
    const cur = pose(0, false, 0); let last = null;
    root.anim = (t, modo) => {
      const k = last === null ? 1 : 1 - Math.exp(-Math.min(.1, Math.max(0, t - last)) * 14), q = pose(t, modo, root.ix); last = t;
      for (const c in cur) cur[c] += (q[c] - cur[c]) * k;
      const A = g.arms, L = g.legs, p = g.paso;
      A[0].rotation.x = cur.ax0; A[0].rotation.z = cur.az0; A[1].rotation.x = cur.ax1; A[1].rotation.z = -cur.az1;
      L[0].rotation.x = cur.lx0 * p; L[1].rotation.x = cur.lx1 * p;
      g.pos.rotation.x = cur.lean; g.pos.rotation.z = cur.roll; g.pos.position.y = cur.bob;
      g.head.rotation.x = cur.hx; g.head.rotation.z = cur.hz; g.head.rotation.y = cur.hy;
      g.body.rotation.y = cur.tw; g.body.scale.y = 1 + .012 * Math.sin(t * 2.2 + root.ix);
      if (g.falda) { g.falda.rotation.x = -(cur.lx0 + cur.lx1) * .1 + cur.lean * .5; g.falda.rotation.z = (cur.lx0 - cur.lx1) * .035; }
      const b = (t + root.ix * 1.37) % 3.7; g.cara.parpadea(b < .11 || (b > .32 && b < .4 && root.ix % 2 === 0));
    };
    root.dispose = () => lista.forEach(x => x.dispose());
    root.ix = 0; root.gesto = g.gesto; root.H = g.H; root.anim(0, false); return root;
  }
  return { DEF, ROPA, LENTES, lookBase, make, libera };
})();
