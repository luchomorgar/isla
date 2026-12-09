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
      { id: 'conferencia', n: 'De conferencia', top: { t: 'tee', c: '#232327', manga: .36, metido: 1 }, bot: { t: 'pant', c: '#19191d' }, pies: { t: 'zapato', c: '#1a1a1e' }, reloj: 1, pulsera: 1, gafete: 1, cinturon: '#0f0f12' },
      { id: 'terno', n: 'Terno gris', top: { t: 'saco', c: '#41444b', c2: '#33363c', camisa: '#fbfaf6', corbata: '#1b2030', manga: .74, puno: '#fbfaf6' }, bot: { t: 'pant', c: '#41444b' }, pies: { t: 'zapato', c: '#141417' } },
      { id: 'yate', n: 'De yate', top: { t: 'camisa', c: '#26365a', manga: .56, botones: '#f4f1ea', arremangada: 1, abierta: 1 }, bot: { t: 'short', c: '#1b1c21', largo: .5 }, pies: { t: 'sandalia', c: '#4a3324', tiras: 1 }, reloj: 1, pulsera: 1 },
      { id: 'playa', n: 'De playa', top: { t: 'tee', c: '#1f2c4d', manga: .34, ribete: '#ffffff' }, bot: { t: 'short', c: '#a9b8d2', largo: .5, cordon: '#ffffff' }, pies: { t: 'chancla', c: '#2a2e38' }, gorra: { c: '#f2ebdd', c2: '#5d7fb3', parche: '#2f4a78' }, pulsera: 1, pulseraTela: '#ffd02e' },
      { id: 'gym', n: 'De gimnasio', top: { t: 'tee', c: '#1e2b4f', manga: .34, tono: '#2a3b67' }, bot: { t: 'short', c: '#17181c', largo: .36, ancho: 1.2 }, pies: { t: 'tenis', c: '#ffffff', c2: '#ffffff', franja: '#17181c', bajo: 1 }, medias: { c: '#ffffff', alto: .158 }, reloj: 1, pulsera: 1 }
    ],
    yorka: [
      { id: 'negro', n: 'Top negro y pantalón crema', top: { t: 'tank', c: NEGRO }, bot: { t: 'pant', c: CREMA, flare: 1.3 }, pies: { t: 'tenis', c: BLANCO }, collar: 1, aretes: 1 },
      { id: 'falda', n: 'Falda de flores', top: { t: 'tirantes', c: NEGRO, u0: .5, u1: .8 }, bot: { t: 'falda3' }, pies: { t: 'sandalia', c: BLANCO }, collar: 1, aretes: 1, pulseraOro: 1 },
      { id: 'volantes', n: 'Falda de volantes', top: { t: 'halter', c: '#50533a' }, bot: { t: 'volantes', c: '#f4ead2' }, pies: { t: 'sandalia', c: BLANCO }, collar: 'dije', aretes: 1, pulseraOro: 1 },
      { id: 'rojo', n: 'Vestido rojo', top: { t: 'tirantes', c: '#c8102e', u0: .22, u1: .8, v: 1, fino: 1 }, bot: { t: 'midi', c: '#c8102e', c2: '#ff4d63', abertura: -.72 }, pies: { t: 'tacon', c: '#1d1b20' }, peinado: 'mono', collar: 'dije', aretes: 1, pulseras: 1 },
      { id: 'paseo', n: 'De paseo con sombrero', top: { t: 'tank', c: '#241f1e', v: 1, peplum: 1 }, bot: { t: 'pant', c: '#ece5d8', flare: 1.75 }, pies: { t: 'sandalia', c: '#b98a5a' }, aretes: 1, sombrero: 1 },
      { id: 'marino', n: 'Top azul marino', top: { t: 'tank', c: '#252c44' }, bot: { t: 'pant', c: JEANS, flare: 1.15 }, pies: { t: 'tenis', c: BLANCO }, collar: 'estrella', aretes: 1 },
      { id: 'playa', n: 'De playa', top: { t: 'tank', c: '#ffffff', corto: .25 }, bot: { t: 'bikini', c: '#16161a', c2: '#ffffff' }, pies: { t: 'descalzo' }, gorra: { c: '#f2ebdd', c2: '#1d2742' }, collar: 'cadena', pulseraTela: '#ffd02e', aretes: 1 },
      { id: 'gym', n: 'De gimnasio', top: { t: 'deportivo', c: '#b7cdf6' }, bot: { t: 'short', c: '#b7cdf6', largo: .2, licra: 1, alto: 1 }, pies: { t: 'tenis', c: '#ffffff', c2: '#ffffff', bajo: 1 }, medias: { c: '#ffffff', alto: .105 }, aretes: 1 }
    ],
    santi: [
      { id: 'verde', n: 'Playera verde y shorts', top: { t: 'tee', c: '#35a970', manga: .36 }, bot: { t: 'short', c: '#e3d2ac' }, pies: { t: 'tenis', c: BLANCO, c2: '#35a970' } },
      { id: 'roja', n: 'Sudadera roja', top: { t: 'sudadera', c: '#d8473f', c2: BLANCO, manga: 1, capucha: 1 }, bot: { t: 'pant', c: JEANS }, pies: { t: 'tenis', c: '#2b2f3a', c2: BLANCO } },
      { id: 'oficina', n: 'De oficina', top: { t: 'camisa', c: '#f1f3f6', manga: 1, botones: '#c9ced6', corbata: '#2c5fa8', metido: 1 }, bot: { t: 'pant', c: '#4a5061' }, pies: { t: 'zapato', c: '#5b3a26' }, cinturon: '#3a2618' },
      { id: 'playa', n: 'De playa', top: { t: 'hawaiana', c: '#1f87c6', c2: '#ffffff', manga: .36 }, bot: { t: 'short', c: '#ff8a3c', largo: .62, ancho: 1.22, franja: '#ffffff', cordon: '#ffffff' }, pies: { t: 'chancla', c: '#2f6fd0' }, conchas: 1 },
      { id: 'gym', n: 'De gimnasio', top: { t: 'tank', c: '#2fbf6b', sisa: 1 }, bot: { t: 'short', c: '#2c303b', largo: .36, ancho: 1.2, franja: '#2fbf6b' }, pies: { t: 'tenis', c: '#ffffff', c2: '#ffffff', franja: '#2fbf6b', bajo: 1 }, medias: { c: '#ffffff', alto: .15 }, munequera: '#ffffff' }
    ],
    rubi: [
      { id: 'mostaza', n: 'Suéter mostaza', top: { t: 'sueter', c: '#e9a820', manga: 1 }, bot: { t: 'pant', c: JEANS, flare: 1.1 }, pies: { t: 'tenis', c: BLANCO, c2: '#e9a820' }, aretes: 2 },
      { id: 'overol', n: 'Overol de mezclilla', top: { t: 'tee', c: '#fbf7ef', manga: .34, rayas: '#e05a4e', metido: 1 }, bot: { t: 'pant', c: '#4f76ae', flare: 1.15, overol: 1 }, pies: { t: 'tenis', c: '#e05a4e', c2: BLANCO }, aretes: 2 },
      { id: 'turquesa', n: 'Vestido turquesa', top: { t: 'tirantes', c: '#1fa8a0', u0: .34, u1: .82 }, bot: { t: 'corto', c: '#1fa8a0', c2: '#16867f' }, pies: { t: 'sandalia', c: BLANCO }, aretes: 2 },
      { id: 'playa', n: 'De playa', top: { t: 'tirantes', c: '#ff6f61', u0: .14, u1: .8, ancho: 1 }, bot: { t: 'pareo', c: '#22b8b0', c2: '#ffffff', abertura: -1.0 }, pies: { t: 'sandalia', c: '#ff6f61' }, pamela: { c: '#efd49c', c2: '#ff6f61' }, peinado: 'baja', aretes: 2 },
      { id: 'gym', n: 'De gimnasio', top: { t: 'deportivo', c: '#ff7a4d' }, bot: { t: 'pant', c: '#2a2c35', licra: 1 }, pies: { t: 'tenis', c: '#ffffff', c2: '#ff7a4d' }, aretes: 2 }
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
  // falda: un torno con pliegues; prof = [[radio, y], ...] de arriba abajo, amp(v) = qué tanto se ondula; ola(a, v) cambia la forma de la onda (por omisión, un seno)
  function faldaGeo(key, prof, seg, pliegues, amp, n = 22, ola) {
    return geo('fa' + key, () => {
      const pos = [], idx = [], uv = [], m = prof.length - 1;
      const en = v => { const f = Math.min(m - 1e-6, v * m), i = Math.floor(f), s = f - i; return [lerp(prof[i][0], prof[i + 1][0], s), lerp(prof[i][1], prof[i + 1][1], s)]; };
      for (let i = 0; i <= n; i++) {
        const v = i / n, [r, y] = en(v), am = amp(v);
        for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2, w = r * (1 + am * (ola ? ola(a, v) : Math.sin(a * pliegues + v * 2.2))); pos.push(Math.sin(a) * w, y, Math.cos(a) * w); uv.push(j / seg, 1 - v); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const A = i * (seg + 1) + j, B = A + 1, C = A + seg + 1, D = C + 1; idx.push(A, C, B, B, C, D); }
      const g = mkGeo(pos, idx, uv); afuera(g);
      // la costura (primera y última columna) comparte normal
      const nm = g.attributes.normal; for (let i = 0; i <= n; i++) { const A = i * (seg + 1), B = A + seg, x = nm.getX(A) + nm.getX(B), y = nm.getY(A) + nm.getY(B), z = nm.getZ(A) + nm.getZ(B), l = Math.hypot(x, y, z) || 1; nm.setXYZ(A, x / l, y / l, z / l); nm.setXYZ(B, x / l, y / l, z / l); }
      return g;
    });
  }
  // Tela con grosor (vestido ajustado, pareo): de la cintura (y0) al dobladillo (y1(a)), con corte elíptico rx/rz,
  // pliegues suaves y una abertura opcional centrada en el ángulo o.as que se abre hacia abajo (o.ws(v) = medio ancho).
  // Por dentro lleva forro, y el dobladillo y los bordes de la abertura son redondos, así que por la abertura no se ve a través.
  // o.brillo(v, a) da el tono de cada punto de afuera (0 = color, 1 = c2): brillos del satín o una franja.
  function telaGeo(key, o) {
    return geo('vt' + key, () => {
      const n = o.n || 18, S = o.seg || 64, pos = [], idx = [], tono = [], O = [], I = [], ws = o.ws || (() => 0), th = o.th || .012;
      for (let i = 0; i <= n; i++) {
        const v = i / n, w = ws(v); O.push([]); I.push([]);
        for (let j = 0; j <= S; j++) {
          const a = o.as + w + j / S * (2 * PI - 2 * w), y = lerp(o.y0, o.y1(a), v), f = 1 + o.amp(v) * Math.sin(a * o.plieg + v * 2.2 + (o.fase || 0));
          const rx = o.rx(v) * f, rz = o.rz(v) * f, sa = Math.sin(a), ca = Math.cos(a);
          O[i].push(pos.length / 3); pos.push(sa * rx, y, ca * rz); tono.push(o.brillo ? o.brillo(v, a) : 0);
          I[i].push(pos.length / 3); pos.push(sa * (rx - th), y + (i === n ? th * .5 : 0), ca * (rz - th)); tono.push(0);
        }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) {
        idx.push(O[i][j], O[i + 1][j], O[i][j + 1], O[i][j + 1], O[i + 1][j], O[i + 1][j + 1]);
        idx.push(I[i][j], I[i][j + 1], I[i + 1][j], I[i][j + 1], I[i + 1][j + 1], I[i + 1][j]);
      }
      for (let j = 0; j < S; j++) idx.push(O[n][j], I[n][j], O[n][j + 1], O[n][j + 1], I[n][j], I[n][j + 1]);
      for (let i = 0; i < n; i++) if (ws((i + 1) / n) > 1e-4) {
        idx.push(O[i][0], I[i][0], O[i + 1][0], O[i + 1][0], I[i][0], I[i + 1][0]);
        idx.push(O[i][S], O[i + 1][S], I[i][S], O[i + 1][S], I[i + 1][S], I[i][S]);
      }
      const g = mkGeo(pos, idx); g.setAttribute('tono', new T.Float32BufferAttribute(tono, 1)); g.computeVertexNormals();
      // donde la tela está cerrada, la costura comparte normal
      const nm = g.attributes.normal;
      for (let i = 0; i <= n; i++) if (ws(i / n) <= 1e-4) for (const M of [O, I]) { const A = M[i][0], Bq = M[i][S], x = nm.getX(A) + nm.getX(Bq), y = nm.getY(A) + nm.getY(Bq), z = nm.getZ(A) + nm.getZ(Bq), l = Math.hypot(x, y, z) || 1; nm.setXYZ(A, x / l, y / l, z / l); nm.setXYZ(Bq, x / l, y / l, z / l); }
      return g;
    });
  }
  // flor de cinco pétalos, plana, de radio 1 y grosor 1 (mirando hacia +z): para estampados
  const florGeo = () => geo('flor', () => {
    const g = new T.CylinderGeometry(1, 1, 1, 35, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = .6 + .4 * Math.pow(Math.abs(Math.cos(Math.atan2(x, z) * 2.5)), .7); p.setX(i, x * k); p.setZ(i, z * k); }
    g.rotateX(PI / 2); g.computeVertexNormals(); return g;
  });
  // estrella de cinco puntas, gordita y con el canto redondeado, de radio 1 (mirando hacia +z): el dije del collar
  const estrellaGeo = () => geo('estrella', () => {
    const sh = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, r = i % 2 ? .5 : 1; if (i) sh.lineTo(Math.sin(a) * r, Math.cos(a) * r); else sh.moveTo(0, 1); }
    sh.closePath();
    return new T.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelThickness: .1, bevelSize: .08, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -.06);
  });
  // torno con dibujo hecho con el color de los vértices (fn(x, y, z) da 0 = color, 1 = c2): telas con textura sin imágenes
  const latTono = (k, pts, seg, fn) => geo('lt' + k + '|' + seg + '|' + pts.map(p => p[0].toFixed(3) + '_' + p[1].toFixed(3)).join(), () => {
    const g = lat(pts, seg).clone(), p = g.attributes.position, t = [];
    for (let i = 0; i < p.count; i++) t.push(fn(p.getX(i), p.getY(i), p.getZ(i)));
    g.setAttribute('tono', new T.Float32BufferAttribute(t, 1)); return g;
  });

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
    rubi: peloRubi([0, .72, -.69]),
    // Rubí con la cola baja (para el sombrero de playa): el pelo va hacia la nuca
    rubiBaja: peloRubi([0, -.4, -.92]),
    // Yorka con moño bajo: raya en medio, todo peinado hacia atrás (deja ver las orejas) y recogido en la nuca, un poco despeinado
    yorkaMono: (() => {
      const L = tab([[0, .62], [.2, .57], [.45, .4], [.7, .17], [.95, .04], [1.16, .2], [1.42, .27], [1.74, .22], [2.05, -.06], [2.5, -.36], [PI, -.44]]);
      const q = new T.Vector3(0, -.42, -.91).normalize(), e1 = new T.Vector3(1, 0, 0), e2 = new T.Vector3().crossVectors(q, e1), w = new T.Vector3();
      return v => {
        const a = Math.atan2(v.x, v.z), m = borde(L, Math.abs(a), v.y);
        if (m <= 0) return [-.06, 0];
        w.copy(v).addScaledVector(q, -v.dot(q)); const ang = Math.atan2(w.dot(e1), w.dot(e2)), raya = Math.sin(ang * 34 + 1.6 * Math.sin(ang * 6) + 2.5 * noise(v.x * 3 + 1, v.y * 3, v.z * 3));
        let t = .047 + .02 * ss(-.3, .75, v.y) + .0032 * raya + .012 * Math.max(0, noise(v.x * 4.5 + 7, v.y * 4.5, v.z * 4.5));
        t -= .03 * Math.exp(-((v.x / .045) ** 2)) * ss(-.35, .3, v.z) * ss(.3, .7, v.y);   // la raya en medio
        return [lerp(-.06, t, m), (.12 + .2 * (.5 + .5 * raya)) * ss(-.6, .5, v.y)];
      };
    })()
  };
  function peloRubi(qq) {
    const L0 = tab([[0, .3], [.5, .33], [.85, .36], [1.05, .1], [1.2, -.3], [1.36, -.34], [1.52, 0], [1.86, .02], [2.1, -.26], [PI, -.36]]), L = a => L0(Math.abs(a)) + .06 * Math.sin(a * 1.3) * ss(1.3, .4, Math.abs(a));
    const q = new T.Vector3(...qq).normalize(), e1 = new T.Vector3(1, 0, 0), e2 = new T.Vector3().crossVectors(q, e1), w = new T.Vector3();
    return v => {
      const a = Math.atan2(v.x, v.z), m = borde(L, a, v.y);
      if (m <= 0) return [-.06, 0];
      w.copy(v).addScaledVector(q, -v.dot(q)); const ang = Math.atan2(w.dot(e1), w.dot(e2)), raya = Math.sin(ang * 18);
      const fl = ss(.5, .95, v.z) * ss(0, .5, v.y), t = .06 + .06 * fl + .009 * raya * (1 - fl) + .012 * fl * Math.sin(a * 16);
      return [lerp(-.06, t, m), (.5 + .5 * raya) * .22];
    };
  }
  // El pelo bajo un sombrero o una gorra: arriba del borde (borde(a) = altura del borde según el ángulo) queda aplastado y
  // más arriba ya no hace falta (la copa lo tapa); abajo del borde se queda como es.
  const bajo = (fn, bordeF) => v => {
    const r = fn(v); if (r[0] < 0) return r;
    const y0 = bordeF(Math.atan2(v.x, v.z));
    if (v.y > y0 + .2) return [-.06, 0];
    const k = ss(y0 - .05, y0 + .07, v.y); return k > 0 ? [lerp(r[0], Math.min(r[0], .035), k), r[1]] : r;
  };

  /* ---------- gorra de visera (sirve para todos): copa redonda de seis gajos, visera curva, botón arriba y la abertura de atrás con su correa ----------
     Se arma en el espacio de la cabeza "de radio 1" (como el pelo) y luego se escala igual que la cabeza, así asienta en cualquiera. */
  const GR = 1.085, ARCO = .36;
  const bordeG0 = tab([[0, .53], [.55, .5], [1.15, .36], [1.7, .23], [2.4, .11], [PI, .08]]);
  const bordeG = a => { a = Math.abs(a); const d = (PI - a) / ARCO; return bordeG0(a) + (d < 1 ? .25 * Math.pow(1 - d * d, .45) : 0); };
  const COSTURAS = [0, PI / 3, 2 * PI / 3, PI, 4 * PI / 3, 5 * PI / 3, 2 * PI];
  const radioCopa = el => GR + .045 * ss(.3, 1.3, el);
  function copaGeo() {
    return geo('gcopa', () => {
      const TH = new Set(), add = x => TH.add(Math.round(x * 1e5) / 1e5);
      for (let i = 0; i <= 84; i++) add(i / 84 * 2 * PI);
      for (const c of COSTURAS) for (const d of [-.03, 0, .03]) if (c + d >= 0 && c + d <= 2 * PI) add(c + d);
      for (let i = 0; i <= 18; i++) add(PI - ARCO * 1.04 + i / 18 * ARCO * 2.08);
      for (const d of [-1, 1]) for (const k of [.985, .995, 1.004]) add(PI + d * ARCO * k);
      const th = [...TH].sort((a, b) => a - b), J = th.length, pos = [], tono = [], idx = [], rows = [];
      const filas = [[-.05, .004, 0], [.012, .016, 0]]; for (let i = 0; i <= 16; i++) filas.push([0, 0, i / 16]);
      filas.forEach(([dr, de, t], k) => {
        const row = []; rows.push(row);
        th.forEach(tt => {
          const a = tt > PI ? tt - 2 * PI : tt, yr = bordeG(a), el0 = Math.asin(Math.min(.98, yr / GR));
          const el = k < 2 ? el0 + de : lerp(el0 + .035, PI / 2, t), costura = COSTURAS.some(c => Math.abs(c - tt) < 1e-4) && k > 1;
          const r = (k < 2 ? GR : radioCopa(el)) + dr - (costura ? .012 : 0);
          row.push(pos.length / 3); pos.push(Math.cos(el) * Math.sin(tt) * r, Math.sin(el) * r, Math.cos(el) * Math.cos(tt) * r); tono.push(costura ? 1 : 0);
        });
      });
      for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < J - 1; j++) { const A = rows[k][j], Bq = rows[k][j + 1], C = rows[k + 1][j], D = rows[k + 1][j + 1]; idx.push(A, Bq, C, Bq, D, C); }
      const g = mkGeo(pos, idx); g.setAttribute('tono', new T.Float32BufferAttribute(tono, 1)); g.computeVertexNormals();
      const nm = g.attributes.normal; rows.forEach(r => { const A = r[0], Bq = r[J - 1], x = nm.getX(A) + nm.getX(Bq), y = nm.getY(A) + nm.getY(Bq), z = nm.getZ(A) + nm.getZ(Bq), l = Math.hypot(x, y, z) || 1; nm.setXYZ(A, x / l, y / l, z / l); nm.setXYZ(Bq, x / l, y / l, z / l); });
      return g;
    });
  }
  // la visera: una lámina con grosor que sale del borde de enfrente, se curva hacia los lados y cae un poco; abajo es un tono más oscura
  function viseraGeo() {
    return geo('gvisera', () => {
      const n = 28, m = 10, A = 1.2, L = .74, T0 = .075, pos = [], tono = [], idx = [], Tp = [], Bt = [];
      const rim = a => { const y = bordeG(a), rr = Math.sqrt(GR * GR - y * y); return [Math.sin(a) * rr, y, Math.cos(a) * rr]; };
      const [xs, , zs0] = rim(A), y0 = bordeG(0), z0 = Math.sqrt(GR * GR - y0 * y0), Lz = z0 + L - zs0;
      for (let i = 0; i <= n; i++) {
        const u = i / n * 2 - 1, ri = rim(u * A), xi = ri[0] * .95, zi = ri[2] * .95, yi = ri[1] - .012;
        const xo = xs * Math.sin(u * PI / 2), zo = zs0 + Lz * Math.cos(u * PI / 2), yo = y0 - .13 * (zo - z0) / L - .3 * xo * xo;
        Tp.push([]); Bt.push([]);
        for (let j = 0; j <= m; j++) {
          const v = j / m, x = lerp(xi, xo, v), z = lerp(zi, zo, v), y = lerp(yi, yo, v) + .03 * Math.sin(v * PI) * (1 - u * u);
          const th = T0 * Math.sqrt(Math.max(0, 1 - v ** 3)) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 6)), borde = j === m || i === 0 || i === n;
          const it = pos.length / 3; pos.push(x, y + th * .5, z); tono.push(borde ? .5 : 0); Tp[i].push(it);
          if (borde) Bt[i].push(it); else { pos.push(x, y - th * .5, z); tono.push(1); Bt[i].push(it + 1); }
        }
      }
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < m; j++) {
          idx.push(Tp[i][j], Tp[i][j + 1], Tp[i + 1][j], Tp[i + 1][j], Tp[i][j + 1], Tp[i + 1][j + 1]);
          idx.push(Bt[i][j], Bt[i + 1][j], Bt[i][j + 1], Bt[i + 1][j], Bt[i + 1][j + 1], Bt[i][j + 1]);
        }
        idx.push(Tp[i][0], Tp[i + 1][0], Bt[i][0], Tp[i + 1][0], Bt[i + 1][0], Bt[i][0]);
      }
      const g = mkGeo(pos, idx); g.setAttribute('tono', new T.Float32BufferAttribute(tono, 1)); g.computeVertexNormals(); return g;
    });
  }
  // o = { c: copa, c2: visera (y botón), parche: color del parchecito de enfrente (opcional) }
  function gorra(h, hr, sy, o) {
    const gg = new T.Group(); gg.scale.set(hr, hr * sy, hr * .96); h.add(gg);
    const cp = P(copaGeo(), o.c); cp.userData.c2 = mix(o.c, '#6b5a44', .22); gg.add(cp);
    const vi = P(viseraGeo(), o.c2); vi.userData.c2 = mix(o.c2, '#000000', .22); gg.add(vi);
    const top = radioCopa(PI / 2);
    gg.add(at(E(.1, .045, .1, o.c2, null, 1), 0, top + .012, 0));
    // ojalitos bordados, uno por gajo
    for (let k = 0; k < 6; k++) {
      const tt = PI / 6 + k * PI / 3, el = 1.12, r = radioCopa(el) + .004, e = at(E(.034, .034, .012, mix(o.c, '#6b5a44', .3), null, 0), Math.cos(el) * Math.sin(tt) * r, Math.sin(el) * r, Math.cos(el) * Math.cos(tt) * r);
      e.rotation.set(-el, tt, 0, 'YXZ'); gg.add(e);
    }
    if (o.parche) {
      const el = .76, r = radioCopa(el) + .012, p = new T.Group(); p.position.set(0, Math.sin(el) * r, Math.cos(el) * r); p.rotation.x = -el; gg.add(p);
      p.add(box(.4, .25, .04, o.parche, null, .45), at(sc(tor(.075, .016, '#ffffff', PI, null, 14, 5), 1, .8, .6), -.06, -.02, .022), at(sc(tor(.075, .016, '#ffffff', PI, null, 14, 5), 1, .8, .6), .09, -.02, .022), at(ball(.038, '#ffd24a', null, 0), .1, .06, .02));
    }
    // la correa de atrás, con su hebilla
    const yb = bordeG0(PI) + .045, rb = GR + .006, pts = []; for (let i = 0; i <= 8; i++) { const a = PI - ARCO * 1.05 + i / 8 * ARCO * 2.1, rr = Math.sqrt(rb * rb - yb * yb); pts.push([Math.sin(a) * rr, yb, Math.cos(a) * rr]); }
    gg.add(P(tubo('gcorrea', pts, () => .045, 16, 8, .3, [0, 0, 1]), mix(o.c, '#6b5a44', .1)));
    gg.add(at(box(.13, .07, .04, SILVER, GL, .4), 0, yb, -Math.sqrt(rb * rb - yb * yb) - .02));
    return gg;
  }
  // sombrero de playa de ala ancha (paja, con cinta y moño); se inclina hacia atrás para dejar ver la cara
  const bordeP = a => .37 + .21 * Math.cos(a);
  function pamela(h, hr, sy, o) {
    const gg = new T.Group(); gg.scale.set(hr, hr * sy, hr * .96); h.add(gg);
    const hat = new T.Group(); hat.position.set(0, .37, 0); hat.rotation.x = -.21; gg.add(hat);
    hat.add(P(lat([[1.04, -.03], [1.03, .2], [.98, .42], [.86, .6], [.6, .72], [.3, .76], [.001, .77]], 36), o.c));
    hat.add(at(aro(1.045, 1.045, .1, o.c2), 0, .1, 0));
    const ala = P(faldaGeo('pamela', [[1.0, .02], [1.3, -.02], [1.6, -.11], [1.8, -.22], [1.82, -.26], [1.77, -.25], [1.56, -.13], [1.26, -.04], [1.0, -.02]], 64, 7, v => .022 * Math.sin(v * PI), 10), o.c); hat.add(ala);
    hat.add(at(aro(1.8, 1.8, .02, mix(o.c, '#8a6a3a', .25)), 0, -.243, 0));
    // el moño de la cinta, de lado
    const mo = new T.Group(); mo.position.set(.86, .12, -.58); mo.rotation.y = 2.2; hat.add(mo);
    mo.add(ball(.08, o.c2, null, 1), at(rt(E(.17, .1, .05, o.c2, null, 1), 0, 0, .35), .15, .03, 0), at(rt(E(.17, .1, .05, o.c2, null, 1), 0, 0, -.35), -.15, .03, 0), at(rt(E(.05, .2, .03, o.c2, null, 1), 0, 0, .25), .07, -.2, .01), at(rt(E(.05, .2, .03, o.c2, null, 1), 0, 0, -.2), -.06, -.21, .01));
    return gg;
  }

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

  // pie descalzo (también va dentro de chanclas y sandalias): empeine y cinco deditos; s = de qué lado está (el dedo gordo va por dentro)
  function pie(g, lr, skin, s, y0) {
    g.add(at(E(lr * .92, lr * .44, lr * 1.7, skin, null, 1), 0, y0 + lr * .42, lr * .42));
    for (const [x, r, z] of [[-.5, .25, 1.84], [-.16, .19, 1.96], [.1, .175, 1.93], [.34, .16, 1.85], [.56, .14, 1.71]]) g.add(at(E(lr * r, lr * r * .82, lr * r * 1.12, skin, null, 0), s * x * lr, y0 + lr * r * .78, z * lr));
  }
  function zapato(B, p, skin, s) {
    const g = new T.Group(), lr = B.lr, c = p.c, c2 = p.c2 || '#ffffff';
    if (p.t === 'descalzo') pie(g, lr, skin, s, 0);
    else if (p.t === 'chancla') {
      g.add(at(E(lr * 1.14, .02, lr * 2.08, c, null, 1), 0, .02, lr * .5), at(E(lr * 1.07, .008, lr * 1.99, mix(c, '#ffffff', .2), null, 1), 0, .034, lr * .5));
      pie(g, lr, skin, s, .032);
      for (const k of [1, -1]) g.add(P(tubo('ch' + s + k + lr, [[-s * .33 * lr, .04, lr * 1.66], [-s * .31 * lr, .032 + lr * .6, lr * 1.56], [k * .4 * lr, .032 + lr * .84, lr * 1.12], [k * .8 * lr, .032 + lr * .62, lr * .7], [k * .97 * lr, .046, lr * .5]], () => .011, 14, 6, .65, [0, 1, 0]), mix(c, '#000000', .15)));
    } else if (p.t === 'sandalia' && p.tiras) {   // sandalias de piel de dos tiras anchas (de hombre)
      g.add(at(E(lr * 1.2, .028, lr * 2.08, mix(c, '#000000', .3), null, 1), 0, .028, lr * .5), at(E(lr * 1.12, .009, lr * 1.98, mix(c, '#d9b48a', .35), null, 1), 0, .047, lr * .5));
      pie(g, lr, skin, s, .044);
      for (const z of [.6, 1.18]) g.add(at(rt(E(lr * 1.0, lr * .5, lr * .27, c, null, 1), .25, 0, 0), 0, .05 + lr * .5, z * lr));
    } else if (p.t === 'sandalia') {
      g.add(at(E(lr * 1.22, .022, lr * 2.05, SUELA, null, 1), 0, .022, lr * .5), at(E(lr * .98, lr * .52, lr * 1.75, skin, null, 1), 0, .04 + lr * .42, lr * .45));
      g.add(at(rt(E(lr * 1.08, lr * .5, lr * .62, c, null, 1), .25, 0, 0), 0, .045 + lr * .5, lr * 1.0));
    } else if (p.t === 'tacon') {                  // sandalia de tacón bajito y tiras finas
      const ft = new T.Group(); ft.position.set(0, .03, 0); ft.rotation.x = .12; g.add(ft);
      ft.add(at(E(lr * 1.0, .014, lr * 1.92, c, GL, 1), 0, 0, lr * .5));
      pie(ft, lr * .94, skin, s, .006);
      ft.add(at(tor(lr * .76, lr * .055, c, PI, GL, 16, 5), 0, .006, lr * 1.42), at(tor(lr * .82, lr * .05, c, PI, GL, 16, 5), 0, .006, lr * .62));
      g.add(at(cyl(lr * .26, lr * .2, .05, c, GL, 10), 0, .025, -lr * .62), at(aro(lr * .8, lr * .8, .011, c, GL), 0, .105, -lr * .04));
    } else if (p.t === 'zapato') {
      g.add(at(E(lr * 1.26, .03, lr * 2.1, '#15130f', null, 1), 0, .03, lr * .55), at(E(lr * 1.16, lr * .72, lr * 1.95, c, GL, 1), 0, .035 + lr * .56, lr * .52));
    } else if (p.bajo) {                       // tenis deportivos bajitos (dejan ver las medias)
      g.add(at(E(lr * 1.32, .034, lr * 2.12, '#ffffff', null, 1), 0, .034, lr * .55), at(E(lr * 1.18, lr * .6, lr * 1.92, c, null, 1), 0, .04 + lr * .44, lr * .52));
      g.add(at(E(lr * .98, lr * .34, lr * .66, c2, null, 1), 0, .04 + lr * .3, lr * 1.86), at(rt(E(lr * .5, lr * .12, lr * .62, c2, null, 0), -.42, 0, 0), 0, .04 + lr * .94, lr * 1.0));
      // una franja recta que sube en diagonal por cada lado, pegada a la forma del tenis
      if (p.franja) {
        const ex = lr * 1.18, ey = lr * .6, ez = lr * 1.92, cy = .04 + lr * .44, cz = lr * .52, n = 10, w = .19;
        for (const k of [1, -1]) {
          const pp = [], idx = [];
          for (let i = 0; i <= n; i++) {
            const t = i / n, yr = lerp(-.16, .62, t), zc = lerp(-.36, .2, t);
            for (const j of [-1, 1]) { const zr = zc + j * w * lr / ez, q = Math.max(0, 1 - yr * yr - zr * zr); pp.push(k * (ex * Math.sqrt(q) + .0022), cy + yr * ey, cz + zr * ez); }
          }
          for (let i = 0; i < n; i++) { const A = i * 2, Bq = A + 1, C = A + 2, D = A + 3; if (k > 0) idx.push(A, C, Bq, Bq, C, D); else idx.push(A, Bq, C, Bq, D, C); }
          const ge = mkGeo(pp, idx); ge.computeVertexNormals(); g.add(P(ge, p.franja));
        }
      }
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
    const conFalda = ['falda3', 'largo', 'corto', 'midi', 'pareo', 'volantes'].includes(bot.t), piernaLibre = conFalda || bot.t === 'bikini';
    const gordo = top.t === 'sudadera' || top.t === 'sueter', saco = top.t === 'saco', dT = gordo ? .03 : saco ? .02 : .012, hawa = top.t === 'hawaiana';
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
    // banda de tela alrededor del torso, de u0 a u1(a) (el borde de arriba puede bajar, como un escote en V); arriba lleva un dobladillo redondo
    const banda = (u0, u1f, d, col, seg = 64, n = 8) => {
      const pp = [], idx = [], filas = [];
      for (let i = 0; i <= n + 2; i++) {
        const row = []; filas.push(row);
        for (let j = 0; j <= seg; j++) {
          const a = -PI + j / seg * 2 * PI, ut = u1f(a), u = i <= n ? lerp(u0, ut, i / n) : ut + (i === n + 1 ? .004 : .006), r = R(u) + (i <= n ? d : i === n + 1 ? d + .005 : d - .009);
          row.push(pp.length / 3); pp.push(Math.sin(a) * r, yU(u), Math.cos(a) * r * zs);
        }
      }
      for (let i = 0; i < n + 2; i++) for (let j = 0; j < seg; j++) { const A = filas[i][j], Bq = filas[i][j + 1], C = filas[i + 1][j], D = filas[i + 1][j + 1]; idx.push(A, Bq, C, Bq, D, C); }
      const ge = mkGeo(pp, idx); ge.computeVertexNormals(); return P(ge, col);
    };
    // pega una pieza plana (una flor, un parche) sobre el torso, de cara hacia afuera
    const sobre = (m, u, a, d, giro = 0) => { const r = R(u) + d; m.position.set(Math.sin(a) * r, yU(u), Math.cos(a) * r * zs); m.rotation.set(0, Math.atan2(Math.sin(a), Math.cos(a) / zs), giro, 'YXZ'); return m; };
    const FLOR = ['#fffdf6', '#ffb070'], CENTRO = '#ffd23e', HOJA = '#38b26c';
    const flor = (r, k) => { const f = new T.Group(); f.add(sc(P(florGeo(), FLOR[k % 2]), r, r, .009), at(ball(r * .3, CENTRO, null, 0), 0, 0, .004)); return f; };

    /* piernas */
    g.legs = [];
    const piso = -(B.hipY - .02), largoP = B.hipY - .02 - .075;
    for (const s of [1, -1]) {
      const l = V(); l.position.set(s * B.lx, B.hipY - .02, 0); pos.add(l); g.legs.push(l);
      if (piernaLibre) l.add(at(cyl(lr * .9, lr * .78, largoP, skin, null, 14), 0, -largoP / 2, 0));
      else if (bot.t === 'short') {
        // el de licra va pegado al muslo (casi del grosor de la pierna) y con un ribete finito
        const a = largoP * (bot.largo || .46), an = bot.licra ? 1.07 : (bot.ancho || 1.16), r0 = lr * an, r1 = lr * (bot.licra ? 1.0 : an + .04);
        l.add(at(cyl(r0, r1, a, bot.c, null, 16), 0, -a / 2, 0), at(aro(r1 + lr * .01, r1 + lr * .01, bot.licra ? .007 : .02, mix(bot.c, '#000000', .08)), 0, -a, 0), at(cyl(lr * .92, lr * .8, largoP - a, skin, null, 14), 0, -a - (largoP - a) / 2, 0));
        if (bot.franja) l.add(at(box(.016, a * .9, .05, bot.franja, null, .4), s * (lerp(r0, r1, .5) + .004), -a * .5 + .004, 0));
      } else if (bot.licra) {
        const a = largoP * .42; l.add(at(cyl(lr * 1.3, lr * 1.0, a, bot.c, null, 16), 0, -a / 2, 0), at(cyl(lr * 1.0, lr * .86, largoP - a, bot.c, null, 16), 0, -a - (largoP - a) / 2, 0), at(aro(lr * .89, lr * .89, .012, mix(bot.c, '#000000', .12)), 0, -largoP + .022, 0));
      } else {
        const fl = bot.flare || 1; l.add(at(cyl(lr * 1.1, lr * 1.0 * fl, largoP, bot.c, null, 16), 0, -largoP / 2, 0));
        if (fl < 1.5) l.add(at(aro(lr * 1.03 * fl, lr * 1.03 * fl, .022, mix(bot.c, '#000000', .06)), 0, -largoP + .012, 0));
      }
      if (Rp.medias) { const hs = Rp.medias.alto, y0 = -largoP - .02; l.add(at(cyl(lr * .9, lr * .87, hs, Rp.medias.c, null, 14), 0, y0 + hs / 2, 0), at(aro(lr * .91, lr * .91, .016, Rp.medias.c), 0, y0 + hs - .004, 0)); }
      l.add(at(zapato(B, Rp.pies, skin, s), 0, piso, 0));
    }
    g.paso = conFalda ? (bot.t === 'corto' || bot.t === 'pareo' || bot.t === 'volantes' ? .7 : bot.t === 'midi' ? .4 : .42) : 1;
    // con la falda de volantes los brazos van un poquito abiertos, para que las manos no se hundan en el vuelo
    g.abre = bot.t === 'volantes' ? .07 : 0;

    /* torso */
    const body = g.body = V(); pos.add(body);
    // top.corto = hasta dónde llega la prenda (0 = cadera, 1 = cuello): la blusa cortita deja ver el ombligo
    const desnudo = top.t === 'tirantes' || top.t === 'deportivo' || top.t === 'halter', uh = top.corto || (top.metido ? .3 : (top.peplum ? .36 : saco ? -.05 : .08)), cT = hawa ? top.c2 : top.c;
    if (desnudo) {
      body.add(torno(tramo(bot.licra && bot.t === 'short' ? .36 : .2, 1, 0, 12).concat([[.001, topY + .012]]), skin));
      if (top.t === 'deportivo') {           // top deportivo: banda elástica abajo, escote redondo y tirantes anchos
        const u0 = .55, u1 = .86;
        body.add(torno([[R(u0) + .016, yU(u0) - .004]].concat(tramo(u0, u1, .016, 8), [[R(u1) + .02, yU(u1) + .008], [R(u1) + .004, yU(u1) + .013]]), top.c));
        body.add(at(aro(R(u0) + .021, (R(u0) + .021) * zs, .022, mix(top.c, '#ffffff', .5)), 0, yU(u0) + .01, 0));
        body.add(parche(.74, u1 + .004, u => .6 * ss(.73, u1 + .01, u) + .06, skin, { d: .022, n: 5, m: 6 }));
        for (const s of [1, -1]) { const st = tor(front(u1) + .008, .012, top.c, PI, null, 16, 6); st.rotation.y = -PI / 2; st.scale.set(1, .64, 2.6); body.add(at(st, s * R(u1) * .52, yU(u1) - .006, 0)); }
      } else if (top.t === 'halter') {       // top de amarrar al cuello: dos triángulos que suben hacia el cuello, banda bajo el busto y la tira que da la vuelta por la nuca
        const lin = pts => a => { a = Math.abs(a); let i = 0; while (i < pts.length - 2 && a > pts[i + 1][0]) i++; const p = pts[i], q = pts[i + 1]; return lerp(p[1], q[1], Math.min(1, (a - p[0]) / (q[0] - p[0]))); };
        const u0 = .55, ap = .36, up = .93, u1f = lin([[0, .67], [.08, .7], [ap, up], [1.2, .68], [PI, .64]]);
        body.add(banda(u0, u1f, .014, top.c, 96, 7));
        body.add(torno([[R(u0 - .012) + .01, yU(u0 - .012) - .003]].concat(tramo(u0 - .012, u0 + .045, .021, 3), [[R(u0 + .045) + .01, yU(u0 + .045) + .003]]), mix(top.c, '#000000', .14)));
        const rp = R(up) + .02, cue = B.cuello + .012, yc = topY + .012, tira = [];
        for (const s of [-1, 1]) {
          const pk = [s * Math.sin(ap) * rp, yU(up) + .004, Math.cos(ap) * rp * zs];
          const pts = [pk, [s * cue * .86, yc - .004, cue * .5], [s * cue * .98, yc + .004, -cue * .2], [s * cue * .62, yc + .008, -cue * .82]];
          tira.push(...(s < 0 ? pts : pts.reverse()));
          if (s < 0) tira.push([0, yc + .008, -cue * 1.02]);
        }
        body.add(P(tubo('halter' + W.sexo, tira, () => .0085, 48, 6, .75, [0, 1, 0]), top.c));
        body.add(at(E(.018, .016, .014, top.c, null, 0), 0, yc + .006, -cue * 1.06));
      } else if (top.v) {                    // de tirantes con escote en V
        const W0 = .5, u1f = a => top.u1 - .21 * Math.pow(Math.max(0, 1 - Math.abs(a) / W0), 1.1);
        body.add(banda(top.u0, u1f, .014, top.c));
        for (const s of [1, -1]) { const st = tor(front(top.u1) + .004, top.fino ? .0072 : .011, top.c, PI, null, 16, 6); st.rotation.y = -PI / 2; st.scale.set(1, .62, 1); body.add(at(st, s * Math.sin(W0) * (R(top.u1) + .014) * 1.02, yU(top.u1) - .004, 0)); }
      } else {
        body.add(torno([[R(top.u0) + .02, yU(top.u0)]].concat(tramo(top.u0, top.u1, .014, 8), [[R(top.u1) + .02, yU(top.u1) + .008], [R(top.u1) + .004, yU(top.u1) + .012]]), top.c));
        for (const s of [1, -1]) { const st = tor(front(top.u1) + .004, top.ancho ? .013 : .011, top.c, PI, null, 16, 6); st.rotation.y = -PI / 2; st.scale.set(1, .62, top.ancho ? 1.7 : 1); body.add(at(st, s * R(top.u1) * .55, yU(top.u1) - .005, 0)); }
      }
    } else {
      if (top.tono) { const m = sc(P(latTono('dep' + W.sexo + uh, tramo(uh, 1, dT, 30).concat([[B.cuello + .012, topY + .018]]), 64, (x, y, z) => { const r = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return .75 * (r - Math.floor(r)); }), cT), 1, 1, zs); m.userData.c2 = top.tono; body.add(m); }
      else if (saco) {                       // el saco no se mete en la cadera: de la cintura para abajo cae recto
        const rS = u => (u < .1 ? R(.1) + .008 * ss(.1, uh, u) : R(u)) + dT, pts = [];
        for (let i = 0; i <= 14; i++) { const u = lerp(uh, 1, i / 14); pts.push([rS(u), yU(u)]); }
        body.add(torno(pts.concat([[B.cuello + .012, topY + .018]]), cT));
        body.add(at(aro(rS(uh) + .004, (rS(uh) + .004) * zs, .022, cT), 0, yU(uh) + .008, 0));
      } else body.add(torno(tramo(uh, 1, dT, 12).concat([[B.cuello + .012, topY + .018]]), cT));
      if (!top.peplum && !saco) body.add(at(aro(R(uh) + dT + .006, (R(uh) + dT + .006) * zs, gordo ? .05 : .022, gordo ? mix(cT, '#000000', .07) : cT), 0, yU(uh) + .008, 0));
      // escote
      if (top.v) body.add(parche(.7, .995, u => .34 * ss(.7, 1, u), skin, { d: dT + .004, n: 6 }));
      else if (top.t === 'tank' || hawa) body.add(parche(.9, .998, u => .5 * ss(.88, 1, u) + .15, skin, { d: dT + .004, n: 5, m: 6 }));
      else if (top.t === 'tee' || top.t === 'sueter') body.add(at(aro(B.cuello + .03, (B.cuello + .03) * .95, top.ribete ? .03 : .024, top.ribete || mix(top.c, '#ffffff', .08)), 0, topY + .004, 0));
      // camiseta sin mangas de sisa grande
      if (top.sisa) for (const s of [1, -1]) body.add(parche(.58, .97, u => .36 * ss(.56, .8, u), skin, { d: dT + .004, n: 6, m: 4, c: () => s * PI / 2 }));
      if (top.rayas) for (const u of [.42, .56, .7, .84]) body.add(torno(tramo(u, u + .055, dT + .004, 2), top.rayas));
    }
    if (top.peplum) body.add(torno([[R(.4) + dT, yU(.4)], [R(.36) + dT + .01, yU(.36)], [R(.2) + .06, yU(.2)], [R(.08) + .085, yU(.08)], [R(.08) + .07, yU(.08) - .008]], top.c));
    if (top.t === 'camisa') {
      const uA = top.abierta ? .73 : .99;
      body.add(parche(uh, uA, () => .075, mix(top.c, '#ffffff', .07), { n: 10, m: 2 }));
      if (top.abierta) body.add(parche(.71, 1.0, u => .31 * Math.pow(ss(.71, 1, u), .9) + .025, skin, { d: dT + .01, n: 6, m: 4 }));
      for (const u of top.corbata ? [] : [.2, .37, .54, .71, .88]) if (u > uh && u < uA) body.add(at(E(.02, .02, .009, top.botones, null, 0), 0, yU(u), front(u, dT + .012)));
      for (const s of [1, -1]) body.add(parche(.9, 1.0, u => .2, mix(top.c, '#ffffff', .1), { d: dT + .014, n: 3, m: 3, c: () => s * (top.abierta ? .44 : .3) }));
      if (top.corbata) { body.add(parche(.3, .93, u => .05 + .06 * ss(.93, .42, u) * ss(.26, .4, u), top.corbata, { d: dT + .016, n: 10, m: 2 }), at(box(.07, .06, .04, mix(top.corbata, '#000000', .15)), 0, yU(.94), front(.94, dT + .012))); }
    }
    // saco de terno: la camisa blanca y la corbata en la V, solapas con su muesca, dos botones, bolsillos con tapa y un pañuelito
    if (saco) {
      const ub = .4, vw = u => .03 + .27 * Math.pow(ss(ub, 1, u), .8), lw = u => .04 + .036 * ss(ub, .78, u), osc = mix(top.c, '#000000', .3);
      body.add(parche(ub, .998, vw, top.camisa, { d: dT + .004, n: 10, m: 6 }));
      body.add(parche(ub + .035, .93, u => .036 + .036 * ss(.93, .6, u) * ss(ub + .03, ub + .12, u), top.corbata, { d: dT + .01, n: 10, m: 2 }), at(box(.058, .048, .026, mix(top.corbata, '#ffffff', .06), null, .5), 0, yU(.94), front(.94, dT + .009)));
      body.add(at(aro(B.cuello + .026, (B.cuello + .026) * .96, .02, top.camisa), 0, topY + .012, -.004));
      for (const s of [1, -1]) {
        body.add(parche(ub - .03, .83, lw, top.c2, { d: dT + .012, n: 12, m: 3, c: u => s * (vw(u) + lw(u) - .01) }));
        body.add(parche(.865, .995, u => .05 - .012 * ss(.87, 1, u), top.c2, { d: dT + .012, n: 4, m: 3, c: u => s * (vw(u) + .04) }));
        body.add(parche(.15, .2, () => .19, top.c2, { d: dT + .006, n: 2, m: 3, c: () => s * .98 }));
      }
      body.add(parche(.7, .725, () => .13, top.c2, { d: dT + .006, n: 2, m: 3, c: () => .64 }), parche(.722, .77, u => .025 + .075 * ss(.78, .722, u), top.camisa, { d: dT + .009, n: 3, m: 3, c: () => .64 }));
      body.add(parche(.1, ub - .02, () => .006, osc, { d: dT + .004, n: 6, m: 1 }));
      for (const u of [ub - .045, .23]) body.add(at(E(.02, .02, .009, '#1a1b1f', GL, 0), 0, yU(u), front(u, dT + .012)));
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
    // camisa hawaiana abierta encima de la camiseta: con cuello camisero, tapetas y estampado de flores y hojas
    if (hawa) {
      const gap = .34, dd = dT + .024, u1 = .975, rb = R(.05) + dd;
      body.add(sc(P(lat(tramo(.05, u1, dd, 12).concat([[B.cuello + .05, topY + .024]]), 40, gap, 2 * PI - 2 * gap), top.c), 1, 1, zs));
      body.add(sc(P(lat([[rb - .006, yU(.05) - .002], [rb + .006, yU(.05) + .004], [rb + .007, yU(.05) + .02], [rb - .002, yU(.05) + .03]], 40, gap - .01, 2 * PI - 2 * gap + .02), top.c), 1, 1, zs));
      for (const s of [1, -1]) {
        body.add(parche(.05, .955, () => .05, mix(top.c, '#ffffff', .05), { d: dd + .006, n: 12, m: 2, c: () => s * (gap + .03) }));
        body.add(parche(.8, .995, u => .22 * ss(.78, .9, u) + .05, mix(top.c, '#ffffff', .1), { d: dd + .014, n: 4, m: 4, c: u => s * lerp(.62, .44, ss(.8, 1, u)) }));
      }
      body.add(at(aro(B.cuello + .05, (B.cuello + .05) * .95, .024, top.c), 0, topY + .018, -.012));
      let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, ya = [];
      for (let k = 0; k < 200 && ya.length < 17; k++) {
        const u = .12 + rnd() * .76, a = gap + .17 + rnd() * (2 * PI - 2 * gap - .34);
        if (ya.some(p => Math.hypot((p[0] - u) * B.bh, Math.abs(Math.atan2(Math.sin(p[1] - a), Math.cos(p[1] - a))) * .25) < .085)) continue;
        ya.push([u, a]);
      }
      ya.forEach(([u, a], k) => body.add(k % 3 === 2 ? sobre(E(.05, .018, .008, HOJA, null, 0), u, a, dd + .006, rnd() * PI) : sobre(flor(.034 + rnd() * .012, k), u, a, dd + .006, rnd() * 6)));
    }
    if (!conFalda) {
      if (bot.t === 'bikini') {            // parte de abajo de bikini: con ribete y moñitos a los lados
        body.add(torno([[.001, yU(-.25)]].concat(tramo(-.22, .34, .002, 10)), skin));
        const wb = u => lerp(.3, 1.08, Math.pow(ss(-.235, .05, u), 1.3));
        for (const c0 of [0, PI]) body.add(parche(-.235, .05, u => wb(u) + .05, bot.c2, { d: .008, n: 10, m: 10, c: () => c0 }), parche(-.235, .05, wb, bot.c, { d: .013, n: 10, m: 10, c: () => c0 }));
        body.add(torno(tramo(-.03, .005, .015, 2), bot.c));
        for (const s of [1, -1]) {
          const bw = new T.Group(); bw.position.set(s * (R(-.012) + .024), yU(-.012), 0); bw.rotation.y = s * PI / 2; body.add(bw);
          bw.add(ball(.011, bot.c, null, 0), at(rt(E(.026, .014, .008, bot.c, null, 0), 0, 0, .35), .022, .006, 0), at(rt(E(.026, .014, .008, bot.c, null, 0), 0, 0, -.35), -.022, .006, 0), at(rt(cap(.0045, .032, bot.c, null, 6), 0, 0, .25), .008, -.024, .004), at(rt(cap(.0045, .03, bot.c, null, 6), 0, 0, -.2), -.007, -.023, .004));
        }
      } else {
        const ua = bot.alto ? .42 : .34, pts = [[.001, yU(-.25)]].concat(tramo(-.22, ua, .004, 10));
        if (bot.licra) {
          // la licra va pegada: abajo, entre las piernas, la cadera no se abomba hacia adelante ni atrás (si no, parece pañal)
          const corto = bot.t === 'short', ge = geo('pelvisL' + W.sexo + ua + (corto ? 'S' : ''), () => {
            const g2 = lat(pts, 32).clone(), p = g2.attributes.position;
            for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = ss(yU(.1), yU(-.2), y), m = ss(yU(.19), yU(.09), y); p.setZ(i, p.getZ(i) * (1 - .26 * k - .04 * m)); p.setX(i, p.getX(i) * (1 - .05 * m));
              if (corto) { const t = ss(yU(.38), yU(.2), y); p.setX(i, p.getX(i) * (1 - .06 * t - .08 * ss(yU(.16), yU(-.06), y))); p.setZ(i, p.getZ(i) * (1 - .12 * t - .05 * ss(yU(.18), yU(0), y))); if (y < yU(-.12)) p.setY(i, yU(-.12) + (y - yU(-.12)) * .55); } }
            g2.computeVertexNormals(); return g2;
          });
          body.add(sc(P(ge, bot.c), 1, 1, zs));
        } else body.add(torno(pts, bot.c));
        if (bot.alto) body.add(at(aro(R(ua) + .008, (R(ua) + .008) * zs, .02, mix(bot.c, '#ffffff', .12)), 0, yU(ua) - .004, 0));
        if (bot.cordon) for (const s of [1, -1]) body.add(at(rt(cap(.006, .05, bot.cordon, null, 6), .12, 0, s * .2), s * .022, yU(.02), front(.02, .012)), at(ball(.009, bot.cordon, null, 0), s * .03, yU(.02) - .036, front(.0, .016)));
      }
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
      } else if (bot.t === 'midi') {          // vestido ajustado a media pantorrilla, de satín, con abertura en una pierna
        const y0 = yU(.36), as = bot.abertura || -.55, ancho = v => v < .2 ? lerp(w, .242, ss(0, .2, v)) : lerp(.242, .206, ss(.2, 1, v));
        const o = { y0, y1: () => .145, as, n: 18, seg: 64, th: .011, plieg: 9, fase: 1.3, rx: ancho, rz: v => ancho(v) * lerp(zs, .8, v) + .006 * ss(0, .25, v),
          amp: v => .005 + .02 * v * v, ws: v => .125 * Math.pow(ss(.5, 1, v), .8),
          brillo: (v, a) => Math.min(1, .75 * ss(.5, 1, Math.sin(a * 9 + v * 2.2 + 1.3)) * ss(.12, .5, v) + .4 * Math.exp(-(((a - .35) / .45) ** 2)) * ss(.05, .25, v) * ss(.98, .6, v)) };
        const m = P(telaGeo('midi' + W.sexo + as, o), bot.c); m.userData.c2 = bot.c2; fa.add(m);
        fa.add(at(aro(w + .003, (w + .003) * zs, .016, bot.c), 0, y0 - .002, 0));
      } else if (bot.t === 'pareo') {         // pareo amarrado a la cadera, abierto de un lado, con franja blanca abajo
        const y0 = yU(.2), w2 = R(.2) + .02, as = bot.abertura || -1, hem = a => .2 + .075 * (.5 + .5 * Math.cos(a - as));
        const o = { y0, y1: hem, as, n: 14, seg: 64, th: .01, plieg: 7, fase: .4, rx: v => lerp(w2, .3, v), rz: v => lerp(w2 * zs, .27, v), amp: v => .008 + .03 * v, ws: v => .2 * Math.pow(ss(.06, 1, v), .6), brillo: v => ss(.8, .87, v) };
        const m = P(telaGeo('pareo' + W.sexo + as, o), bot.c); m.userData.c2 = bot.c2; fa.add(m);
        fa.add(at(aro(w2 + .003, (w2 + .003) * zs, .016, bot.c), 0, y0 - .002, 0));
        const kn = new T.Group(), ky = lerp(y0, hem(as), .07); kn.position.set(Math.sin(as) * (w2 + .016), ky, Math.cos(as) * (w2 * zs + .016)); kn.rotation.y = Math.atan2(Math.sin(as), Math.cos(as) / zs); fa.add(kn);
        kn.add(E(.032, .027, .022, bot.c, null, 1), at(rt(E(.022, .066, .012, bot.c, null, 1), 0, 0, .25), .022, -.062, .004), at(rt(E(.02, .056, .012, bot.c, null, 1), 0, 0, -.3), -.02, -.054, .008));
      } else if (bot.t === 'volantes') {      // minifalda de dos volantes con pretina alta fruncida (cada volante tiene grosor y dobladillo, así no se ve hueca)
        const cP = mix(bot.c, '#c9b98f', .08), pre = [[R(.43) + .004, yU(.43) + .004]];
        for (let i = 0; i <= 6; i++) { const u = lerp(.42, .17, i / 6); pre.push([R(u) + .015, yU(u)]); }
        pre.push([R(.165) + .004, yU(.165) - .004]);
        fa.add(sc(P(faldaGeo('VP' + W.sexo, pre, 64, 32, () => .014, 9), cP), 1, 1, zs));
        for (const u of [.36, .3, .24]) { const m = tor(1, .05, mix(cP, '#8f7d58', .22), PI * 2, null, 40, 4); m.rotation.x = PI / 2; m.scale.set(R(u) + .017, (R(u) + .017) * zs, .09); fa.add(at(m, 0, yU(u), 0)); }
        // los volantes: frunces anchos y suaves (con una segunda onda para que no se vean como pliegues de cartón)
        const tier = (k, prof, pl, am, n, fs) => fa.add(sc(P(faldaGeo(k, prof, 96, pl, v => .006 + am * ss(0, .62, v), n, (a, v) => .8 * Math.sin(a * pl + v * 1.2 + fs) + .2 * Math.sin(a * Math.round(pl * 1.5 + 1) + fs * 3)), bot.c), 1, 1, .86));
        tier('V1', [[.212, .497], [.236, .462], [.268, .42], [.292, .392], [.298, .382], [.29, .376], [.262, .4]], 15, .072, 14, 0);
        tier('V2', [[.226, .44], [.258, .396], [.3, .342], [.336, .292], [.343, .279], [.333, .273], [.302, .304]], 18, .074, 14, 1.1);
      } else {
        const prof = [[w, yU(.36)], [w + .02, yU(.24)], [.26, .46], [.31, .36], [.335, .3], [.33, .292]];
        fa.add(sc(P(faldaGeo('C', prof, 56, 12, v => .06 * v, 14), bot.c), 1, 1, .94), at(aro(w + .008, (w + .008) * zs, .04, bot.c2), 0, yU(.36), 0));
      }
      // el vestido y el pareo se mecen desde la cintura (no desde el piso), así al correr no se despegan del cuerpo
      if (bot.t === 'midi' || bot.t === 'pareo' || bot.t === 'volantes') { const piv = yU(bot.t === 'midi' ? .36 : bot.t === 'pareo' ? .2 : .3); fa.children.forEach(ch => { ch.position.y -= piv; }); fa.position.y = piv; }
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
        const bm = top.ribete || (top.t === 'polo' ? top.c2 : (f > .5 && f < 1 && !top.puno ? mix(top.c, '#ffffff', .1) : (gordo ? mix(top.c, '#000000', .07) : top.c)));
        // el puño de la camisa que asoma bajo la manga del saco
        if (top.puno) a.add(at(cyl(ar * 1.1, ar * 1.08, .03, top.puno, null, 14), 0, -L - .016, 0));
        if (top.arremangada) a.add(at(aro(ar * cm * 1.1, ar * cm * 1.1, .034, bm), 0, -L + .026, 0), at(aro(ar * cm * 1.07, ar * cm * 1.07, .022, mix(top.c, '#ffffff', .05)), 0, -L + .064, 0));
        else a.add(at(aro(ar * cm * (f >= 1 ? .95 : 1.05), ar * cm * (f >= 1 ? .95 : 1.05), f > .5 && !top.puno ? .045 : (top.ribete ? .03 : .022), bm), 0, -L + .01, 0));
        if (hawa) for (const [yy, da, k] of [[.42, .15, 0], [.78, -.75, 1]]) { const an = s * PI / 2 + da, rs = ar * cm * 1.01 + .006, fl = flor(.03, k + (s > 0 ? 0 : 1)); fl.position.set(Math.sin(an) * rs, -L * yy, Math.cos(an) * rs); fl.rotation.set(0, an, s * 1.3, 'YXZ'); a.add(fl); }
      } else a.add(ball(ar * 1.1, skin, null, 1));
    }
    if (Rp.reloj) { const a = g.arms[0]; a.add(at(cyl(ar * 1.2, ar * 1.2, .05, SILVER, GL, 14), 0, -arm * .93, 0), at(rt(cyl(.05, .05, .024, '#1b2330', GL, 14), 0, 0, PI / 2), ar * 1.2, -arm * .93, 0), at(rt(cyl(.058, .058, .016, SILVER, GL, 14), 0, 0, PI / 2), ar * 1.17, -arm * .93, 0)); }
    if (Rp.pulsera) g.arms[1].add(at(aro(ar * 1.12, ar * 1.12, .02, SILVER, GL), 0, -arm * .95, 0));
    if (Rp.pulseraOro) g.arms[0].add(at(aro(ar * 1.12, ar * 1.12, .016, GOLD, GL), 0, -arm * .95, 0));
    // la pulsera de tela del hotel ("todo incluido"), en la muñeca izquierda
    if (Rp.pulseraTela) { const y = -arm * (Rp.reloj ? .74 : .9); g.arms[0].add(at(cyl(ar * 1.13, ar * 1.13, .03, Rp.pulseraTela, null, 16), 0, y, 0), at(box(.02, .026, .016, mix(Rp.pulseraTela, '#000000', .12), null, .3), ar * 1.14, y, 0)); }
    // pulseras finas de oro, varias en cada muñeca
    if (Rp.pulseras) for (const [k, y, t] of [[0, .85, .14], [0, .9, -.1], [0, .95, .06], [1, .89, -.12], [1, .94, .1]]) { const gr = new T.Group(); gr.position.y = -arm * y; gr.rotation.z = t; gr.add(aro(ar * 1.13, ar * 1.13, .0085, GOLD, GL)); g.arms[k].add(gr); }
    if (Rp.munequera) g.arms[1].add(at(cyl(ar * 1.2, ar * 1.2, .06, Rp.munequera, null, 16), 0, -arm * .86, 0));
    if (Rp.collar) {
      const dC = desnudo ? .008 : dT + .008, fino = Rp.collar !== 1, u0 = Rp.collar === 'cadena' ? .79 : .74;
      for (const s of [1, -1]) body.add(parche(u0, 1.0, u => fino ? .0085 : .012, Rp.collar === 'estrella' ? SILVER : GOLD, { d: dC, n: 6, m: 1, c: u => s * .3 * ss(u0 + .02, 1, u), gl: 1 }));
      const zy = yU(u0 - .03), z = front(u0 - .03, dC + .004);
      if (Rp.collar === 1) body.add(at(box(.024, .08, .014, GOLD, GL), 0, zy, z), at(box(.06, .024, .014, GOLD, GL), 0, zy + .016, z));
      else if (Rp.collar === 'estrella') {    // dije de estrella de plata con una piedrita brillante al centro (regalo de Lucho)
        const re = .031, ye = yU(u0) - .008 - re, ze = front(u0 - .06, dC + .006);
        body.add(at(sc(P(estrellaGeo(), SILVER, GL), re), 0, ye, ze), at(sc(P(geo('gema', () => new T.IcosahedronGeometry(1, 0)), '#f4f9ff', GL), .0085, .0085, .006), 0, ye - .001, ze + .0075));
        body.add(at(rt(tor(.0065, .0022, SILVER, PI * 2, GL, 12, 5), 0, PI / 2, 0), 0, yU(u0) - .006, ze - .001));
      }
      else if (Rp.collar === 'dije') body.add(at(E(.013, .019, .008, GOLD, GL, 0), 0, zy - .004, z), at(ball(.006, GOLD, GL, 0), 0, zy + .017, z));
    }
    // collar de conchitas: va por encima de los hombros y por enfrente queda sobre la camiseta
    if (Rp.conchas) for (let k = 0; k < 17; k++) {
      const th = k / 17 * 2 * PI, f2 = (Math.cos(th) + 1) / 2, u = lerp(.985, .9, f2 * f2), lado = ss(.25, .6, Math.abs(Math.atan2(Math.sin(th), Math.cos(th))));
      body.add(sobre(E(.017, .015, .011, k % 3 ? '#fbf6ea' : '#e2cba6', null, 0), u, th, dT + lerp(.016, .046, lado), k));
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
    const HA = W.hair, HA2 = mix(HA, W.hair2, .1);
    const oreja = () => { for (const s of [1, -1]) h.add(at(E(hr * .09, hr * .15, hr * .1, skin, null, 1), s * hr * .965, -hr * .08, -hr * .03), at(E(hr * .04, hr * .08, hr * .05, mix(skin, '#a8553a', .22), null, 0), s * hr * 1.01, -hr * .08, -hr * .01)); };
    // el pelo: el de siempre o un peinado del traje; bajo una gorra o un sombrero se aplasta para que no atraviese
    const mono = who === 'yorka' && Rp.peinado === 'mono', baja = who === 'rubi' && Rp.peinado === 'baja';
    let kp = mono ? 'yorkaMono' : baja ? 'rubiBaja' : who, fp = PELO[kp];
    if (Rp.gorra) { fp = bajo(fp, bordeG); kp += 'G'; } else if (Rp.pamela) { fp = bajo(fp, bordeP); kp += 'P'; }
    const pelo = P(capGeo(kp, fp), HA); pelo.userData.c2 = W.hair2; pelo.scale.set(hr, hr * sy, hr * .96); h.add(pelo);
    let alto = .08;
    if (who === 'lucho') { oreja(); alto = .13; }
    else if (who === 'santi') {
      oreja(); alto = .1;
    } else if (who === 'yorka') {
      if (mono) {
        // moño bajo desordenado: un rollo de pelo enroscado en la nuca, un par de mechones que se salen y uno suelto junto a la cara
        oreja();
        const c0 = new T.Vector3(0, -.42 * hr, -1.06 * hr), ax = new T.Vector3(0, -.36, -.93).normalize(), e1 = new T.Vector3(1, 0, 0), e2 = new T.Vector3().crossVectors(ax, e1);
        const pt = (rr, an, d) => [c0.x + rr * (Math.cos(an) * e1.x + Math.sin(an) * e2.x) + d * ax.x, c0.y + rr * (Math.cos(an) * e1.y + Math.sin(an) * e2.y) + d * ax.y, c0.z + rr * (Math.cos(an) * e1.z + Math.sin(an) * e2.z) + d * ax.z];
        const HA3 = mix(HA, W.hair2, .22);
        h.add(at(E(hr * .26, hr * .23, hr * .2, HA, null, 2), c0.x, c0.y, c0.z + .012));
        const rollo = []; for (let i = 0; i <= 36; i++) { const t = i / 36; rollo.push(pt(hr * (.25 - .13 * t) * (1 + .08 * Math.sin(t * 19)), .6 + t * 2 * PI * 1.75, hr * (-.07 + .2 * t))); }
        h.add(P(tubo('monoY', rollo, t => hr * (.13 - .045 * t) * (1 + .09 * Math.sin(t * 31)) * ss(1.02, .9, t), 72, 12, 1, [0, 0, 1]), HA2));
        // mechoncitos que se salen del moño (desordenado)
        h.add(P(tubo('monoP0', [pt(hr * .2, 2.0, hr * .1), pt(hr * .29, 2.7, hr * .1), pt(hr * .27, 3.4, hr * .06), pt(hr * .2, 3.9, hr * .07)], t => hr * .05 * (1 - .5 * t), 16, 8, 1, [0, 0, 1]), HA3));
        h.add(P(tubo('monoP1', [[.12 * hr, -.56 * hr, -1.03 * hr], [.2 * hr, -.68 * hr, -1.0 * hr], [.18 * hr, -.8 * hr, -.95 * hr], [.23 * hr, -.88 * hr, -.9 * hr]], t => hr * .042 * (1 - .7 * t), 14, 7, .7, [0, 0, 1]), HA3));
        // el mechón suelto junto a la cara, con ondas
        h.add(P(tubo('mechM', [[-.42 * hr, .62 * hr, .78 * hr], [-.66 * hr, .38 * hr, .76 * hr], [-.8 * hr, .08 * hr, .68 * hr], [-.74 * hr, -.2 * hr, .66 * hr], [-.82 * hr, -.46 * hr, .55 * hr], [-.74 * hr, -.7 * hr, .5 * hr], [-.8 * hr, -.86 * hr, .42 * hr]], t => hr * .07 * (1 - .55 * t) * ss(1.04, .86, t) * ss(-.02, .1, t), 32, 9, .55, [0, 0, 1]), HA3));
        if (Rp.aretes) for (const s of [1, -1]) h.add(at(rt(tor(hr * .075, hr * .017, GOLD, PI * 2, GL, 14, 6), 0, s * 1.15, 0), s * hr * 1.0, -hr * .31, -hr * .01));
        alto = .07;
      } else {
        for (const s of [1, -1]) {
          h.add(P(tubo('mechY' + s, [[s * .74 * hr, -.42 * hr, .42 * hr], [s * .8 * hr, -.8 * hr, .34 * hr], [s * .62 * hr, -1.1 * hr, .33 * hr], [s * .47 * hr, -1.38 * hr, .29 * hr], [s * .5 * hr, -1.6 * hr, .25 * hr]], t => hr * (.155 - .09 * t) * (1 + .1 * Math.sin(t * 10)) * ss(1.02, .75, t), 18, 10, .62, [0, 0, 1]), HA2));
          if (Rp.aretes) h.add(at(tor(hr * .085, hr * .02, GOLD, PI * 2, GL, 14, 6), s * hr * .74, -hr * .5, hr * .6));
        }
        alto = Rp.sombrero ? .2 : .07;
      }
      if (Rp.sombrero) {
        const hat = new T.Group(); hat.position.set(0, hr * .52, -hr * .04); hat.rotation.x = -.14; h.add(hat);
        hat.add(P(lat([[hr * .78, 0], [hr * .76, hr * .2], [hr * .7, hr * .42], [hr * .5, hr * .56], [.001, hr * .6]], 28), '#fbf8f1'), at(aro(hr * .79, hr * .79, hr * .13, '#1d1b1c'), 0, hr * .08, 0));
        hat.add(P(faldaGeo('ala', [[hr * .74, hr * .03], [hr * 1.2, hr * .0], [hr * 1.72, -hr * .1], [hr * 1.78, -hr * .14], [hr * 1.2, -hr * .035], [hr * .74, -.005 * hr]], 48, 5, v => .035 * Math.sin(v * PI), 10), '#fbf8f1'));
      }
    } else {
      oreja(); alto = .2;
      if (baja) {
        h.add(P(tubo('colaRb', [[0, -.2 * hr, -.86 * hr], [0, -.42 * hr, -1.1 * hr], [0, -.78 * hr, -1.2 * hr], [0, -1.16 * hr, -1.1 * hr], [0, -1.46 * hr, -.96 * hr]], t => hr * (.13 + .07 * ss(0, .25, t) - .16 * ss(.45, 1, t)) * (1 + .07 * Math.sin(t * 16)), 18, 12, 1, [1, 0, 0]), mix(HA, W.hair2, .12)));
        h.add(at(rt(tor(hr * .14, hr * .065, Rp.pamela ? Rp.pamela.c2 : '#1fa8a0', PI * 2, null, 14, 6), -.72, 0, 0), 0, -.29 * hr, -.93 * hr));
        alto = .08;
      } else {
        h.add(P(tubo('colaR', [[0, .7 * hr, -.6 * hr], [0, 1.04 * hr, -.98 * hr], [0, .8 * hr, -1.46 * hr], [0, .15 * hr, -1.66 * hr], [0, -.5 * hr, -1.56 * hr], [0, -.92 * hr, -1.34 * hr]], t => hr * (.15 + .2 * ss(0, .3, t) - .26 * ss(.45, 1, t)) * (1 + .07 * Math.sin(t * 16)), 18, 12, 1, [1, 0, 0]), mix(HA, W.hair2, .12)));
        h.add(at(rt(tor(hr * .2, hr * .07, '#1fa8a0', PI * 2, null, 14, 6), -.75, 0, 0), 0, .86 * hr, -.76 * hr));
      }
      for (const s of [1, -1]) {
        h.add(P(tubo('mechR' + s, [[s * .86 * hr, .05 * hr, .42 * hr], [s * .95 * hr, -.3 * hr, .36 * hr], [s * .9 * hr, -.62 * hr, .4 * hr]], t => hr * .075 * ss(1.05, .5, t), 8, 8, .7), HA));
        if (Rp.aretes) h.add(at(ball(hr * .05, '#fbf6ea', GL, 0), s * hr * 1.0, -hr * .25, hr * .02));
      }
    }
    if (Rp.gorra) { gorra(h, hr, sy, Rp.gorra); alto = Math.max(.07, (radioCopa(PI / 2) + .06 - 1) * hr * sy); }
    if (Rp.pamela) { pamela(h, hr, sy, Rp.pamela); alto = .12; }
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
  // Poses de otros archivos (gestos.js): FIG.poses[nombre] = (q, t, s, ix) => { ...cambia q... }. Se usan con fig.anim(t, nombre).
  const POSES = {};
  function pose(t, m, ix) {
    const s = Math.sin, q = { ax0: 0, ax1: 0, az0: .16, az1: .16, lx0: 0, lx1: 0, lean: 0, bob: 0, hx: 0, hz: .04 * s(t * 1.1 + ix * 2), hy: 0, tw: 0, roll: 0 };
    if (m === true || m === 'anda') { const w = t * 9; q.ax0 = .55 * s(w); q.ax1 = -q.ax0; q.lx0 = -.62 * s(w); q.lx1 = -q.lx0; q.bob = .03 * Math.abs(s(w)); q.lean = .06; q.tw = .1 * s(w); }
    else if (m === 'corre') { const w = t * 14; q.ax0 = 1.0 * s(w); q.ax1 = -q.ax0; q.lx0 = -.95 * s(w); q.lx1 = -q.lx0; q.bob = .06 * Math.abs(s(w)); q.lean = .22; q.tw = .16 * s(w); q.az0 = q.az1 = .3; }
    else if (m === 'festeja') { const w = t * 6; q.az0 = 2.5 + .3 * s(w * 2); q.az1 = 2.5 + .3 * s(w * 2 + 1.3); q.bob = .24 * Math.abs(s(w)); q.lx0 = -.3 * Math.abs(s(w)); q.lx1 = .25 * Math.abs(s(w)); q.hx = -.14; q.tw = .22 * s(w); q.hz = .1 * s(w); }
    else if (m === 'triste') { q.hx = .4; q.lean = .13; q.az0 = q.az1 = .07; q.ax0 = q.ax1 = -.14; q.hz = .05 * s(t * .9); q.hy = .12 * s(t * .6); q.bob = -.015; }
    else if (m === 'cae') { const w = t * 17; q.az0 = 2.1 + .55 * s(w); q.az1 = 2.1 + .55 * s(w + 2); q.ax0 = .5 * s(w * .7); q.ax1 = -.5 * s(w * .7); q.lx0 = .75 * s(w); q.lx1 = -.75 * s(w); q.lean = -.32; q.hx = -.22; q.roll = .12 * s(w * .5); }
    else if (m === 'empuja') { const w = t * 10; q.ax0 = q.ax1 = -1.38 + .14 * s(w); q.az0 = q.az1 = .04; q.lean = .3; q.lx0 = .5 + .12 * s(w); q.lx1 = -.32 - .12 * s(w); q.hx = -.12; q.bob = -.02; }
    else if (typeof m === 'string' && POSES[m]) POSES[m](q, t, s, ix);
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
      A[0].rotation.x = cur.ax0; A[0].rotation.z = cur.az0 + g.abre; A[1].rotation.x = cur.ax1; A[1].rotation.z = -cur.az1 - g.abre;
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
  return { DEF, ROPA, LENTES, lookBase, make, libera, poses: POSES };
})();
