'use strict';
/* Voxel helpers and every model in the game. A box is [cx, y0, cz, w, h, d, color]:
   centred on x/z, sitting on y0, in voxel units that get multiplied by a scale. */
window.G = {};
const VOX = (() => {
  const T = THREE;
  const MAT = new T.MeshLambertMaterial({ vertexColors: true });
  const _c = new T.Color(); let PAL = null;
  // Build a model with some of its colours swapped: withPal({'#old': '#new'}, () => ENEMY.bear())
  function withPal(pal, f) { PAL = pal; try { return f(); } finally { PAL = null; } }
  const bg = new T.BoxGeometry(1, 1, 1), bp = bg.attributes.position.array, bn = bg.attributes.normal.array, bi = bg.index.array;

  function geo(boxes, s = 1) {
    const n = boxes.length, P = new Float32Array(n * 72), N = new Float32Array(n * 72), C = new Float32Array(n * 72), I = new Uint32Array(n * 36);
    for (let k = 0; k < n; k++) {
      const b = boxes[k], o = k * 72; _c.set(PAL && PAL[b[6]] || b[6]);
      const cx = b[0] * s, cy = (b[1] + b[4] / 2) * s, cz = b[2] * s, w = b[3] * s, h = b[4] * s, d = b[5] * s;
      for (let i = 0; i < 72; i += 3) {
        P[o + i] = bp[i] * w + cx; P[o + i + 1] = bp[i + 1] * h + cy; P[o + i + 2] = bp[i + 2] * d + cz;
        N[o + i] = bn[i]; N[o + i + 1] = bn[i + 1]; N[o + i + 2] = bn[i + 2];
        C[o + i] = _c.r; C[o + i + 1] = _c.g; C[o + i + 2] = _c.b;
      }
      for (let i = 0; i < 36; i++) I[k * 36 + i] = bi[i] + k * 24;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.setAttribute('color', new T.BufferAttribute(C, 3));
    g.setIndex(new T.BufferAttribute(I, 1));
    return g;
  }
  function mesh(boxes, s = 1, mat) {
    const m = new T.Mesh(geo(boxes, s), mat || MAT);
    m.castShadow = true; m.receiveShadow = true; return m;
  }
  // Copy a model's boxes into a world list, scaled, moved and turned in quarter turns.
  function put(out, boxes, x, y, z, s = 1, rot = 0) {
    for (const b of boxes) {
      let bx = b[0], bz = b[2], w = b[3], d = b[5];
      for (let r = 0; r < (rot & 3); r++) { const t = bx; bx = bz; bz = -t; const u = w; w = d; d = u; }
      out.push([x + bx * s, y + b[1] * s, z + bz * s, w * s, b[4] * s, d * s, b[6]]);
    }
  }

  /* ---------- palette ---------- */
  const C = {
    trunk: '#6b4423', trunkD: '#553519', leaf: '#2f9a36', leafL: '#4cc04a', leafD: '#237a2c', pine: '#1f7a3d', pineL: '#2c9450',
    fallA: '#ef8f1f', fallB: '#f7b53a', fallC: '#dd5a2a', st: '#9da1ad', stL: '#b9bdc8', stD: '#767a88', wood: '#9a6a3c', woodD: '#74491f', woodL: '#b98a55',
    wall: '#f4e8cf', wallD: '#dccfae', gold: '#ffc83d', goldD: '#e09a1a', red: '#d9483b', redD: '#b3352b', blue: '#3b6fd9', blueD: '#2a4fa8',
    navy: '#1f2a52', steel: '#8b93a3', steelD: '#636b7b', black: '#1c1c22', white: '#f4f4ee', ice: '#9fe3ff', iceD: '#5cc3f2', purple: '#7a4fd0', purpleD: '#55349a'
  };

  /* ---------- scenery ---------- */
  const tree = (A, B, h = 0) => [[0, 0, 0, 2, 4 + h, 2, C.trunk], [0, 3 + h, 0, 6, 6, 6, A], [0, 4 + h, 0, 8, 4, 6.2, A], [0, 4.2 + h, 0, 6.2, 3.6, 8, A], [0, 9 + h, 0, 4, 1, 4, B], [-1.7, 6.4 + h, 1.7, 3, 2.4, 3, B]];
  const pine = (h = 0) => [[0, 0, 0, 2, 3 + h, 2, C.trunkD], [0, 3 + h, 0, 8, 2, 8, C.pine], [0, 5 + h, 0, 6, 2, 6, C.pineL], [0, 7 + h, 0, 4.4, 2, 4.4, C.pine], [0, 9 + h, 0, 2.6, 2, 2.6, C.pineL], [0, 11 + h, 0, 1.2, 1.2, 1.2, C.pine]];
  const deadTree = () => [[0, 0, 0, 1.8, 7, 1.8, '#4a3a3a'], [1.6, 5, 0, 3, 1, 1, '#4a3a3a'], [3, 5.8, 0, 1, 2.4, 1, '#4a3a3a'], [-1.6, 3.6, 0, 3, 1, 1, '#3d2f30'], [-3, 4.4, 0, 1, 2, 1, '#3d2f30'], [0, 7, 0.6, 1, 2, 1, '#3d2f30']];
  const bush = (A, B) => [[0, 0, 0, 4.4, 3, 4.4, A], [0.6, 3, -0.4, 2.4, 1.2, 2.4, B]];
  const rock = () => [[0, 0, 0, 5, 3, 4, C.st], [1, 3, 0.2, 3, 1.4, 2.2, C.stL], [-2.4, 0, 2, 2.2, 1.6, 2, C.stD]];
  const flower = col => [[0, 0, 0, 0.6, 2, 0.6, '#2e8b3a'], [0, 2, 0, 1.7, 1.2, 1.7, col], [0, 2.4, 0, 0.8, 1, 0.8, '#ffe36e']];
  const mushroom = () => [[0, 0, 0, 1, 1.4, 1, '#f1e8d8'], [0, 1.4, 0, 2.6, 1.2, 2.6, '#e0433a'], [0.6, 2.6, 0.4, 0.7, 0.2, 0.7, '#fff']];
  const crystal = () => [[0, 0, 0, 1.6, 5, 1.6, '#b06cff'], [1.4, 0, 0.6, 1.2, 3, 1.2, '#8a4ae0'], [-1.2, 0, -0.5, 1, 2.2, 1, '#d2a6ff']];
  function house(roof, roofD) {
    const b = [[0, 0, 0, 8, 5, 7, C.wall], [0, 0, 3.55, 2, 3.2, 0.3, C.woodD], [0.55, 1.5, 3.72, 0.4, 0.4, 0.2, C.gold],
      [2.7, 2, 3.55, 1.7, 1.7, 0.3, '#7fc8f0'], [-2.7, 2, 3.55, 1.7, 1.7, 0.3, '#7fc8f0'], [4.05, 2, 0, 0.3, 1.7, 2, '#7fc8f0'], [-4.05, 2, 0, 0.3, 1.7, 2, '#7fc8f0'],
      [4.1, 0, 3.6, 0.7, 5, 0.5, C.wood], [-4.1, 0, 3.6, 0.7, 5, 0.5, C.wood], [4.1, 0, -3.6, 0.7, 5, 0.5, C.wood], [-4.1, 0, -3.6, 0.7, 5, 0.5, C.wood], [0, 4.4, 3.6, 8.6, 0.7, 0.5, C.wood],
      [0, 5, 0, 10.4, 1.2, 9, roof], [0, 6.2, 0, 8, 1.2, 9.2, roofD], [0, 7.4, 0, 5.4, 1.2, 9, roof], [0, 8.6, 0, 2.6, 1, 9.2, roofD],
      [2.6, 6.6, -2.2, 1.7, 4, 1.7, '#a8574a'], [2.6, 10.6, -2.2, 2.1, 0.6, 2.1, C.stD]];
    return b;
  }
  function castle() { // gate on -x, unit = 0.25
    const A = C.stL, B = C.st, D = C.stD, b = [];
    b.push([0, 0, 0, 13, 0.3, 13, '#a9a391']);
    b.push([-7, 0, -5.25, 2, 7, 4.5, B], [-7, 0, 5.25, 2, 7, 4.5, B], [-7, 4.8, 0, 2, 2.2, 6, B], [-6.6, 0, 0, 0.6, 4.8, 6, '#241d2b']);
    b.push([7, 0, 0, 2, 7, 16, B], [0, 0, -7, 12, 7, 2, B], [0, 0, 7, 12, 7, 2, B]);
    for (let i = -5; i <= 5; i += 2) b.push([i, 7, -7.6, 1, 1.1, 0.9, A], [i, 7, 7.6, 1, 1.1, 0.9, A], [7.6, 7, i, 0.9, 1.1, 1, A], [-7.6, 7, i, 0.9, 1.1, 1, A]);
    for (let i = 0; i < 6; i++) b.push([-6.25, i * 0.8, -2.5 + i, 0.2, 0.3, 0.3, C.steelD]); // portcullis hint
    for (const z of [-2, -1, 0, 1, 2]) b.push([-6.2, 0, z * 1.1, 0.25, 4.8, 0.3, '#5a5f6e']);
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const x = sx * 7, z = sz * 7;
      b.push([x, 0, z, 4.2, 10.5, 4.2, A], [x, 10.5, z, 5.2, 1, 5.2, B], [x, 11.5, z, 5.4, 1.4, 5.4, C.blue], [x, 12.9, z, 4, 1.4, 4, C.blueD], [x, 14.3, z, 2.6, 1.4, 2.6, C.blue], [x, 15.7, z, 1.2, 1.6, 1.2, C.blueD]);
      b.push([x - sx * 0.1, 6, z + sz * 2.15, 1, 1.8, 0.2, '#2b2f45'], [x + sx * 2.15, 6, z, 0.2, 1.8, 1, '#2b2f45']);
      b.push([x, 17.3, z, 0.3, 3, 0.3, C.woodD], [x, 18.8, z + 1, 0.2, 1.4, 2, sx < 0 ? C.red : C.gold]);
    }
    b.push([1.2, 0, 0, 8, 12.5, 8, A], [1.2, 12.5, 0, 9.2, 1, 9.2, B]);
    for (let i = -3; i <= 3; i += 2) b.push([1.2 + i, 13.5, -4.2, 1, 1, 0.8, A], [1.2 + i, 13.5, 4.2, 1, 1, 0.8, A], [5.4, 13.5, i, 0.8, 1, 1, A], [-3, 13.5, i, 0.8, 1, 1, A]);
    b.push([1.2, 13.5, 0, 6.6, 1.6, 6.6, C.blue], [1.2, 15.1, 0, 5, 1.6, 5, C.blueD], [1.2, 16.7, 0, 3.4, 1.6, 3.4, C.blue], [1.2, 18.3, 0, 1.8, 1.8, 1.8, C.blueD], [1.2, 20.1, 0, 0.5, 2.4, 0.5, C.gold], [1.2, 22.5, 0, 1, 1, 1, C.gold]);
    for (const z of [-2, 2]) b.push([-2.85, 3, z, 0.2, 2.2, 1.1, '#2b2f45'], [1.2 + z, 8.5, 4.05, 1.1, 2.2, 0.2, '#2b2f45'], [1.2 + z, 8.5, -4.05, 1.1, 2.2, 0.2, '#2b2f45']);
    // banner with a golden M over the gate
    b.push([-2.95, 6, 0, 0.25, 5.6, 4.2, C.navy], [-3.0, 11.6, 0, 0.4, 0.4, 4.8, C.gold]);
    const M = ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X'];
    M.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'X') b.push([-3.12, 10.4 - r * 0.75, (c - 2) * 0.72, 0.2, 0.7, 0.66, C.gold]); }));
    b.push([-8.4, 0, -3.6, 0.5, 3.4, 0.5, C.woodD], [-8.4, 3.4, -3.6, 0.9, 0.9, 0.9, '#ffb13d'], [-8.4, 0, 3.6, 0.5, 3.4, 0.5, C.woodD], [-8.4, 3.4, 3.6, 0.9, 0.9, 0.9, '#ffb13d']);
    return b;
  }
  const windmill = () => [[0, 0, 0, 7, 5, 7, C.wall], [0, 5, 0, 6, 5, 6, C.wallD], [0, 10, 0, 5, 4.4, 5, C.wall], [0, 14.4, 0, 6.4, 1.4, 6.4, C.red], [0, 15.8, 0, 4.4, 1.4, 4.4, C.redD], [0, 17.2, 0, 2.2, 1.2, 2.2, C.red],
    [0, 0, 3.55, 2, 3.4, 0.3, C.woodD], [0, 7, 3.05, 1.4, 1.6, 0.2, '#7fc8f0'], [0, 11.6, 2.6, 1.2, 1.2, 1.6, C.woodD]];
  const windBlades = () => { const b = [[0, -0.7, 0, 1.4, 1.4, 1, C.woodD]]; b.push([0, 0.7, 0, 0.7, 9, 0.35, C.wood], [1.1, 2.4, 0, 1.6, 7, 0.2, '#fff6dd'], [0, -9.7, 0, 0.7, 9, 0.35, C.wood], [-1.1, -9.4, 0, 1.6, 7, 0.2, '#fff6dd'],
    [5.2, -0.35, 0, 9, 0.7, 0.35, C.wood], [5.9, -1.9, 0, 7, 1.6, 0.2, '#fff6dd'], [-5.2, -0.35, 0, 9, 0.7, 0.35, C.wood], [-5.9, 0.3, 0, 7, 1.6, 0.2, '#fff6dd']); return b; };
  const well = () => [[0, 0, 0, 4, 2.4, 4, C.st], [0, 2.4, 0, 2.8, 0.2, 2.8, '#3ea0e8'], [1.8, 2.4, 0, 0.5, 4, 0.5, C.woodD], [-1.8, 2.4, 0, 0.5, 4, 0.5, C.woodD], [0, 6.4, 0, 5.4, 0.8, 4.4, C.red], [0, 7.2, 0, 3.4, 0.8, 4.4, C.redD]];
  const boat = () => [[0, 0, 0, 3, 1, 6, C.wood], [0, 1, 0, 3.6, 0.8, 6.6, C.woodD], [0, 1, 0, 2.6, 0.9, 5.6, C.woodL], [0, 1.8, 0.5, 0.4, 5, 0.4, C.woodD], [0.2, 3, 0.2, 0.2, 3.4, 2.6, '#fff6dd']];
  const barrel = () => [[0, 0, 0, 2.4, 3, 2.4, C.wood], [0, 0.6, 0, 2.6, 0.4, 2.6, C.steelD], [0, 2, 0, 2.6, 0.4, 2.6, C.steelD]];
  const hay = () => [[0, 0, 0, 4, 2.6, 3, '#e8c24a'], [0, 2.6, 0, 3, 1.2, 2.4, '#f3d466']];
  const scarecrow = () => [[0, 0, 0, 0.6, 6, 0.6, C.woodD], [0, 4, 0, 6, 0.6, 0.6, C.woodD], [0, 3, 0, 2.4, 2.6, 1.4, '#c0563b'], [0, 5.6, 0, 2, 2, 2, '#e8c24a'], [0, 7.6, 0, 3, 0.5, 3, C.woodD], [0, 8.1, 0, 1.8, 1.2, 1.8, C.woodD]];
  const portal = () => { const P = '#3a2c4f', b = [[0, 0, -4, 2.4, 9, 2, P], [0, 0, 4, 2.4, 9, 2, P], [0, 9, 0, 2.6, 2, 11, P], [0, 11, 0, 2, 1.2, 5, '#2c2140'], [0, 0, -5.6, 3, 1.4, 1.6, '#2c2140'], [0, 0, 5.6, 3, 1.4, 1.6, '#2c2140']];
    for (const z of [-4, 4]) b.push([1.3, 5, z, 0.3, 1.2, 0.8, '#c77dff']); return b; };

  /* ---------- characters ---------- */
  function humanoid(o) {
    const s = o.s, g = new T.Group(), L = o.L ?? 3, TH = o.TH ?? 5, TW = o.TW ?? 6, TD = o.TD ?? 3.4, HW = o.HW ?? 7, HH = o.HH ?? 6, HD = o.HD ?? 6, AW = o.AW ?? 2;
    const hy = L + TH, body = [[0, L, 0, TW, TH, TD, o.shirt], [0, hy, 0, HW, HH, HD, o.skin]];
    if (o.body) o.body(body, L, hy);
    g.add(g.body = mesh(body, s));
    const mk = (x, boxes, py) => { const m = mesh(boxes, s); m.position.set(x * s, py * s, 0); g.add(m); return m; };
    const leg = () => { const l = [[0, -L, 0, TW / 2 - 0.4, L, TD - 0.6, o.pants], [0, -L, 0.4, TW / 2 - 0.2, 1, TD + 0.3, o.shoes]]; if (o.shorts) l.push([0, -o.shorts[0], 0, TW / 2 - 0.2, o.shorts[0], TD - 0.3, o.shorts[1]]); return l; };
    g.legL = mk(TW / 4 + 0.15, leg(), L); g.legR = mk(-TW / 4 - 0.15, leg(), L);
    const arm = side => { const a = [[0, -2.5, 0, AW, 2.7, AW + 0.2, o.sleeve ?? o.shirt], [0, -TH, 0, AW - 0.25, TH - 2.4, AW - 0.1, o.hand ?? o.skin]]; if (o.arm) o.arm(a, side); return a; };
    const ax = TW / 2 + AW / 2;
    g.armL = mk(ax, arm(1), hy - 0.2); g.armR = mk(-ax, arm(-1), hy - 0.2);
    g.H = (hy + HH + 2) * s; g.kind = 'walk';
    return g;
  }
  function quadruped(body, legBox, lx, ly, lz, s) {
    const g = new T.Group(); g.add(g.body = mesh(body, s)); g.legs = [];
    for (const [sx, sz] of [[1, 1], [-1, -1], [-1, 1], [1, -1]]) { const m = mesh(legBox, s); m.position.set(sx * lx * s, ly * s, sz * lz * s); g.add(m); g.legs.push(m); }
    g.kind = 'quad'; return g;
  }

  /* ---------- the two heroes, dressed by a "look" ---------- */
  // A look is { o: outfit, top, bottom, hair, glasses, hat, cape }; empty fields keep the outfit's own. A bare number is just an outfit.
  const mixC = (a, b, k) => '#' + new T.Color(a).lerp(new T.Color(b), k).getHexString();
  const LOOKS = {
    lucho: [
      { name: 'Playera negra', style: 'tee', top: C.black, bottom: '#cdb58a', shoes: C.white },
      { name: 'Camisa azul', style: 'long', top: '#1f2a4a', bottom: '#2b3350', shoes: C.white },
      { name: 'Traje', style: 'suit', top: '#262b3d', bottom: '#262b3d', shoes: '#15151a' },
      { name: 'Sudadera', style: 'hoodie', top: '#59636f', bottom: '#2b3350', shoes: C.white },
      { name: 'Deportivo', style: 'tee', top: '#d9483b', bottom: '#1d1f2b', shoes: C.white },
      { name: 'Traje de baño', style: 'swim', top: '#16161b', bottom: '#16161b', shoes: '#cf9a6c' }
    ],
    yorka: [
      { name: 'Top negro', style: 'top', top: '#16161b', bottom: '#36466e', shoes: C.white },
      { name: 'Vestido rojo', style: 'dress', top: '#c8283c', bottom: '#c8283c', shoes: '#c8283c' },
      { name: 'Chamarra de mezclilla', style: 'jacket', top: '#5b7fb5', bottom: '#22242c', shoes: C.white },
      { name: 'Suéter', style: 'sweater', top: '#e9d8c4', bottom: '#36466e', shoes: '#b07a4a' },
      { name: 'Vestido de gala', style: 'dress', top: '#23253a', bottom: '#23253a', shoes: '#e8b84a' },
      { name: 'Bikini', style: 'bikini', top: '#16161b', bottom: '#16161b', shoes: '#e9c3a6' }
    ]
  };
  const HAIR0 = { lucho: '#17171b', yorka: '#141318' };
  function look(who, l) {
    if (!l || typeof l !== 'object') l = { o: +l || 0 };
    const P = LOOKS[who][l.o] || LOOKS[who][0];
    return { style: P.style, top: l.top || P.top, bottom: l.bottom || P.bottom, shoes: P.shoes, hair: l.hair || HAIR0[who], glasses: l.glasses || (who === 'lucho' ? 'normal' : 'none'), hat: l.hat || 'none', cape: l.cape || 'none' };
  }
  // Hats sit on the head (top = y of the head's top; w, d = how much they must cover); capes hang from the shoulders.
  function hatBoxes(kind, top, w, d) {
    const b = [], f = d / 2;
    if (kind === 'gorra') b.push([0, top - .9, 0, w + .5, 2.35, d + .5, '#f4f4ee'], [0, top - .9, f + 1.3, w - .4, .4, 2.6, '#2f6fd9'], [0, top + 1.45, 0, 1, .4, 1, '#2f6fd9']);
    else if (kind === 'cap') b.push([0, top - .9, 0, w + .5, 2.35, d + .5, '#2f4a8a'], [0, top - .9, f + 1.3, w - .4, .4, 2.6, '#2f4a8a'], [0, top + 1.45, 0, 1, .4, 1, '#ffc83d'], [0, top - .3, f + .27, 2.2, 1.2, .1, '#ffc83d']);
    else if (kind === 'hat') b.push([0, top - .6, 0, w + 3.6, .5, d + 3.6, '#6b4423'], [0, top - .1, 0, w - .2, 2.8, d - .4, '#7a5230'], [0, top - .1, 0, w, .7, d - .2, '#2a1d14']);
    else if (kind === 'crown') { b.push([0, top - .6, 0, w - .2, 1.4, d - .2, '#ffc83d'], [0, top - .4, f - .05, 1, 1, .2, '#e23d3d']); for (const [x, z] of [[-(w / 2 - .6), f - .6], [w / 2 - .6, f - .6], [-(w / 2 - .6), -(f - .6)], [w / 2 - .6, -(f - .6)], [0, f - .6]]) b.push([x, top + .8, z, .8, 1.4, .8, '#ffc83d']); }
    else if (kind === 'phones') b.push([0, top + .3, -.4, w + .8, .7, 1.4, '#20242c'], [w / 2 + .6, top - 4.2, -.2, 1.3, 2.8, 2.6, '#e23d3d'], [-(w / 2 + .6), top - 4.2, -.2, 1.3, 2.8, 2.6, '#e23d3d'], [w / 2 + .45, top - 1.5, -.3, .6, 1.9, .8, '#20242c'], [-(w / 2 + .45), top - 1.5, -.3, .6, 1.9, .8, '#20242c']);
    else if (kind === 'bow') b.push([2.9, top - .3, f - 1.6, 1.8, 1.8, 1.2, '#ff5fa2'], [.7, top - .3, f - 1.6, 1.8, 1.8, 1.2, '#ff5fa2'], [1.8, top - .1, f - 1.6, .9, 1.3, 1.5, '#d93f84']);
    else if (kind === 'santa') b.push([0, top - .9, 0, w + .5, 1.3, d + .5, '#f4f4ee'], [0, top + .4, -.3, w - .6, 1.7, d - 1, '#d9483b'], [0, top + 2.1, -1, w - 2.8, 1.4, d - 3, '#d9483b'], [0, top + 3.3, -1.8, 2, 1.2, 2, '#d9483b'], [0, top + 3.6, -3.1, 1.6, 1.6, 1.6, '#f4f4ee']);
    else if (kind === 'helmet') b.push([0, top - 1, 0, w + .6, 2.4, d + .6, '#f5c518'], [0, top - 1, f + 1.1, w - .4, .4, 1.8, '#f5c518'], [0, top + 1.4, 0, 1.2, .6, d - .4, '#e0a810']);
    return b;
  }
  const CAPE = { red: ['#c0392b', '#8e2a20'], blue: ['#2f6fd9', '#1f4fa8'], gold: ['#e8b84a', '#b98a1a'], purple: ['#7a4fd0', '#55349a'], black: ['#26262e', '#141418'], pink: ['#ff6fae', '#d93f84'] };
  const capeBoxes = (kind, L, TH, TW, TD) => { const c = CAPE[kind]; return c ? [[0, .8, -(TD / 2 + .35), TW + .8, L + TH - .8, .4, c[0]], [0, L + TH - .55, -(TD / 2), TW + 1.2, .7, 1.3, c[1]]] : []; };
  const coversHair = h => h === 'cap' || h === 'gorra' || h === 'hat' || h === 'crown' || h === 'santa' || h === 'helmet';

  // Lucho: dark swept-back hair, thin dark glasses, black tee, khaki trousers, white sneakers, steel watch (look 0).
  function hero(l) {
    const k = look('lucho', l), SK = '#dba878', HA = k.hair, FR = '#20242c', swim = k.style === 'swim', long = k.style !== 'tee' && !swim, suit = k.style === 'suit';
    return humanoid({
      s: 0.062, skin: SK, shirt: swim ? SK : k.top, pants: swim ? SK : k.bottom, shoes: k.shoes, hand: long ? k.top : undefined, shorts: swim ? [1.7, k.bottom] : undefined, HW: 7.4, HH: 6.4, HD: 6.4,
      body(b, L, y) {
        b.push([0, y + 6.4, -0.3, 7.9, 1.3, 6.9, HA], [0, y + 2.2, -3.3, 7.9, 4.4, 0.9, HA], [3.8, y + 3.4, -0.9, 0.5, 3.1, 4.6, HA], [-3.8, y + 3.4, -0.9, 0.5, 3.1, 4.6, HA]);
        if (!coversHair(k.hat)) b.push([0.5, y + 7.6, 0.9, 6, 1.1, 4.8, HA], [1.2, y + 8.6, 1.7, 4, 0.8, 3, HA]);
        b.push([3.9, y + 2.3, 0.6, 0.5, 1.4, 1.2, SK], [-3.9, y + 2.3, 0.6, 0.5, 1.4, 1.2, SK],
          [1.75, y + 2.7, 3.25, 1, 1.2, 0.2, '#15120f'], [-1.75, y + 2.7, 3.25, 1, 1.2, 0.2, '#15120f'],
          [1.75, y + 4.75, 3.25, 2.1, 0.45, 0.25, HA], [-1.75, y + 4.75, 3.25, 2.1, 0.45, 0.25, HA],
          [0, y + 0.9, 3.25, 1.8, 0.4, 0.2, '#9a5444'], [0, y + 1.9, 3.3, 0.9, 0.9, 0.4, '#cf9a6c']);
        if (k.glasses !== 'none') {
          b.push([0, y + 3.3, 3.45, 0.7, 0.35, 0.3, FR]);
          for (const sx of [1, -1]) {
            b.push([sx * 1.75, y + 4.05, 3.45, 2.9, 0.35, 0.3, FR], [sx * 1.75, y + 1.95, 3.45, 2.9, 0.35, 0.3, FR], [sx * 3.05, y + 1.95, 3.45, 0.35, 2.45, 0.3, FR], [sx * 0.45, y + 1.95, 3.45, 0.35, 2.45, 0.3, FR], [sx * 3.75, y + 3.4, 1.6, 0.25, 0.35, 3.6, FR]);
            if (k.glasses === 'sun') b.push([sx * 1.75, y + 2.3, 3.42, 2.3, 1.75, .2, '#11151c'], [sx * 1.75 + .6, y + 3.45, 3.53, .5, .35, .05, '#6a7a92']);
          }
        }
        if (swim) b.push([0, L, 0, 6.15, 1.1, 3.55, k.bottom], [.35, L + .1, 1.8, .2, .8, .08, '#f4f4ee'], [-.35, L + .1, 1.8, .2, .8, .08, '#f4f4ee'], [0, L + 1.7, 1.72, .35, .35, .05, '#c08a60']);
        else b.push([0, L + 4.7, 1.55, 2.4, 0.35, 0.5, suit ? '#f4f4ee' : mixC(k.top, '#ffffff', .12)]);
        if (suit) { const lp = mixC(k.top, '#ffffff', .1); b.push([0, L + .5, 1.72, 1.9, 4.2, .12, '#f4f4ee'], [0, L + .8, 1.8, .7, 3.7, .12, '#c0392b'], [1.5, L + 2.4, 1.76, 1.1, 2.4, .1, lp], [-1.5, L + 2.4, 1.76, 1.1, 2.4, .1, lp]); }
        if (k.style === 'hoodie') b.push([0, y + .2, -3.95, 6.8, 3, 1.4, k.top], [0, L + .7, 1.76, 3.6, 1.6, .14, mixC(k.top, '#000000', .2)], [.7, L + 3.3, 1.8, .3, 1.4, .1, '#f4f4ee'], [-.7, L + 3.3, 1.8, .3, 1.4, .1, '#f4f4ee']);
        b.push(...hatBoxes(k.hat, y + 6.4, 8, 6.9), ...capeBoxes(k.cape, L, 5, 6, 3.4));
      },
      arm(a, side) { if (side > 0) a.push([0, -4.3, 0, 2.1, 0.7, 2.3, '#cfd4dc']); if (long) a.push([0, -5.02, 0, 1.85, 1.1, 1.97, SK]); }
    });
  }

  // Yorka: long wavy black hair with a centre part, fair skin, winged liner, black sleeveless top, gold necklace with a small cross (look 0).
  function yorka(l) {
    const k = look('yorka', l), SK = '#f3d2b8', HA = k.hair, HL = mixC(k.hair, '#ffffff', .1), GO = '#e8b84a', FR = '#20242c', long = k.style === 'jacket' || k.style === 'sweater', dress = k.style === 'dress', bik = k.style === 'bikini';
    return humanoid({
      s: 0.06, skin: SK, shirt: bik ? SK : k.top, pants: dress || bik ? SK : k.bottom, shoes: k.shoes, shorts: bik ? [.7, k.bottom] : undefined, sleeve: long ? k.top : SK, hand: long ? k.top : undefined, TW: 5.6, AW: 1.8, TD: 3.2, HW: 7, HH: 6.4, HD: 6.2,
      body(b, L, y) {
        if (bik) b.push([0, L, 0, 5.7, .9, 3.3, k.bottom], [1.2, L + 2.6, 1.62, 2, 1.3, .2, k.top], [-1.2, L + 2.6, 1.62, 2, 1.3, .2, k.top], [0, L + 2.9, 0, 5.66, .45, 3.26, k.top], [1.75, L + 3.9, 1.6, .3, 1.1, .14, k.top], [-1.75, L + 3.9, 1.6, .3, 1.1, .14, k.top], [0, L + 1.7, 1.62, .3, .3, .05, '#e0b49a']);
        else b.push([0, L + 4.6, 0, 6.2, .6, 3.6, k.top]);
        if (dress) b.push([0, L - 1.7, 0, 6.5, 2.3, 4, k.bottom], [0, L - .1, 0, 5.9, .5, 3.5, mixC(k.bottom, '#000000', .3)]);
        if (k.style === 'jacket') b.push([0, L + .3, 1.62, 2.2, 4.3, .1, '#f4f4ee']);
        if (k.style === 'sweater') { const dk = mixC(k.top, '#000000', .14); b.push([0, L, 0, 5.8, .6, 3.4, dk], [0, L + 4.9, 0, 3.4, .5, 3.7, dk]); }
        b.push(...hatBoxes(k.hat, y + 6.4, 8.4, 7.4), ...capeBoxes(k.cape, L, 5, 5.6, 3.2));
        if (k.glasses !== 'none') {
          b.push([0, y + 3.2, 3.35, .6, .3, .2, FR]);
          for (const sx of [1, -1]) {
            b.push([sx * 1.65, y + 3.85, 3.35, 2.6, .3, .2, FR], [sx * 1.65, y + 2.05, 3.35, 2.6, .3, .2, FR], [sx * 2.85, y + 2.05, 3.35, .3, 2.1, .2, FR], [sx * .45, y + 2.05, 3.35, .3, 2.1, .2, FR], [sx * 3.55, y + 3.3, 1.6, .25, .3, 3.4, FR]);
            if (k.glasses === 'sun') b.push([sx * 1.65, y + 2.35, 3.42, 2.1, 1.5, .15, '#11151c']);
          }
        }
        // hair: crown, centre part, sides, long back and two front locks over the shoulders
        b.push([1.9, y + 5.9, .2, 3.4, 1.4, 6.8, HA], [-1.9, y + 5.9, .2, 3.4, 1.4, 6.8, HA], [0, y + 6.2, -.8, .5, 1.1, 4.8, HA],
          [2.6, y + 4.9, 3.05, 2, 1.2, .6, HA], [-2.6, y + 4.9, 3.05, 2, 1.2, .6, HA],
          [3.75, y - 1.6, -.4, .9, 7.6, 5.8, HA], [-3.75, y - 1.6, -.4, .9, 7.6, 5.8, HA],
          [0, L - .4, -3.25, 7.6, y + 7.3 - L + .4, 1.3, HA], [0, L + 1, -3.95, 6, 4, .3, HL], [2.4, L - 1.2, -3.2, 2.2, 1.4, 1.1, HA], [-2.2, L - 1.6, -3.2, 2.2, 1.6, 1.1, HA],
          [3.4, L + 1.2, 1.2, 1.4, y - L + 1, 1.4, HA], [-3.4, L + 1.2, 1.2, 1.4, y - L + 1, 1.4, HA], [3.5, L + .2, 1.6, 1.1, 1.2, 1.1, HA], [-3.5, L + .6, 1.6, 1.1, 1.2, 1.1, HA],
          [3.3, L + 4.2, 1.95, .5, 2.4, .2, HL], [-3.3, L + 3, 1.95, .5, 2.4, .2, HL], [4.25, y + 1.6, .6, .2, 2.4, .6, HL], [-4.25, y + .4, -.6, .2, 2.4, .6, HL]);
        // face
        b.push([1.65, y + 2.6, 3.15, 1.2, 1.2, .2, '#3a2216'], [-1.65, y + 2.6, 3.15, 1.2, 1.2, .2, '#3a2216'], [1.9, y + 3.2, 3.22, .4, .4, .15, '#fff'], [-1.4, y + 3.2, 3.22, .4, .4, .15, '#fff'],
          [1.65, y + 3.8, 3.2, 1.6, .35, .2, '#111'], [-1.65, y + 3.8, 3.2, 1.6, .35, .2, '#111'], [2.65, y + 3.95, 3.2, .7, .3, .2, '#111'], [-2.65, y + 3.95, 3.2, .7, .3, .2, '#111'],
          [1.7, y + 4.55, 3.2, 1.8, .3, .2, '#3a2a22'], [-1.7, y + 4.55, 3.2, 1.8, .3, .2, '#3a2a22'],
          [0, y + 1.75, 3.25, .8, .8, .3, '#e9bea2'], [2.45, y + 1.5, 3.15, .9, .5, .12, '#f2a49b'], [-2.45, y + 1.5, 3.15, .9, .5, .12, '#f2a49b'],
          [0, y + .65, 3.15, 2.2, .55, .2, '#cf5d68'], [0, y + .95, 3.2, 1.6, .3, .15, '#fff']);
        // necklace and cross
        b.push([1.1, L + 4.25, 1.68, 1.2, .18, .12, GO], [-1.1, L + 4.25, 1.68, 1.2, .18, .12, GO], [.45, L + 3.75, 1.68, .3, .5, .12, GO], [-.45, L + 3.75, 1.68, .3, .5, .12, GO],
          [0, L + 2.6, 1.7, .3, 1.1, .14, GO], [0, L + 3.1, 1.7, .9, .3, .14, GO], [0, L + 3.12, 1.8, .3, .3, .1, '#e0405a']);
      },
      arm(a, side) { if (side > 0) a.push([0, -4.3, 0, 1.9, .5, 2, GO]); if (long) a.push([0, -5.02, 0, 1.65, 1.1, 1.77, SK]); }
    });
  }

  const ENEMY = {
    slime(col = '#57c93a', colL = '#86e866', s = 0.07) {
      const g = new T.Group();
      g.add(g.body = mesh([[0, 0, 0, 6, 4.6, 6, col], [0, 4.6, 0, 4.4, 0.9, 4.4, colL], [1.4, 2.1, 3.05, 1.1, 1.5, 0.2, '#13251a'], [-1.4, 2.1, 3.05, 1.1, 1.5, 0.2, '#13251a'], [1.6, 3, 3.1, 0.4, 0.4, 0.2, '#fff'], [-1.2, 3, 3.1, 0.4, 0.4, 0.2, '#fff'], [0, 0.9, 3.05, 1.8, 0.5, 0.2, '#13251a'], [-1.9, 3.2, 1.2, 1.2, 1.2, 1.2, colL]], s));
      g.kind = 'slime'; g.H = 6 * s; return g;
    },
    bigslime() {
      const g = ENEMY.slime('#2bb6c9', '#74e4f0', 0.125);
      g.body.add(mesh([[0, 5.5, 0, 3, 0.6, 3, C.gold], [1.2, 6.1, 1.2, 0.6, 0.8, 0.6, C.gold], [-1.2, 6.1, 1.2, 0.6, 0.8, 0.6, C.gold], [1.2, 6.1, -1.2, 0.6, 0.8, 0.6, C.gold], [-1.2, 6.1, -1.2, 0.6, 0.8, 0.6, C.gold]], 0.125));
      g.H = 0.9; return g;
    },
    goblin() {
      const SK = '#6fbf4b';
      return humanoid({ s: 0.05, skin: SK, shirt: '#7a5230', pants: '#5a3d22', shoes: '#3b2a18', HH: 5.6,
        body(b, L, y) { b.push([4.4, y + 2.6, 0, 1.8, 1.4, 1, SK], [-4.4, y + 2.6, 0, 1.8, 1.4, 1, SK], [1.7, y + 2.8, 3.05, 1.3, 1.1, 0.2, '#ffe14a'], [-1.7, y + 2.8, 3.05, 1.3, 1.1, 0.2, '#ffe14a'], [1.7, y + 2.9, 3.1, 0.5, 0.6, 0.2, '#200'], [-1.7, y + 2.9, 3.1, 0.5, 0.6, 0.2, '#200'], [0, y + 1.5, 3.3, 1.1, 1.3, 0.9, '#5aa63c'], [0, y + 0.5, 3.05, 2.6, 0.4, 0.2, '#22301a'], [1, y + 0.5, 3.1, 0.5, 0.7, 0.2, '#fff'], [0, L + 1, 1.75, 6.2, 0.8, 0.2, '#3b2a18']); },
        arm(a, side) { if (side < 0) a.push([0, -5.6, 2, 1.3, 1.3, 5.5, C.woodD], [0, -5.9, 4.6, 1.9, 1.9, 2.2, C.wood]); } });
    },
    wolf() {
      const A = '#7d8597', B = '#a9b0c0', D = '#5b6274';
      const g = quadruped([[0, 3, 0, 4, 3.4, 8, A], [0, 3, 2.6, 4.6, 4, 3.4, B], [0, 4.6, 5.4, 3.6, 3.4, 3.4, A], [0, 4.6, 7.6, 2, 1.8, 1.6, B], [0, 5.6, 8.3, 1, 0.8, 0.5, '#111'], [1.2, 8, 5, 1, 1.5, 1, D], [-1.2, 8, 5, 1, 1.5, 1, D],
        [1.1, 6.6, 7.15, 0.7, 0.7, 0.2, '#ffd23d'], [-1.1, 6.6, 7.15, 0.7, 0.7, 0.2, '#ffd23d'], [0, 5, -5.2, 1.4, 1.4, 3.2, D], [0, 6.4, 0, 2, 0.6, 6, D]], [[0, -3, 0, 1.3, 3, 1.3, D]], 1.4, 3, 3, 0.06);
      g.H = 0.6; return g;
    },
    orc() {
      const SK = '#4c8a3a';
      return humanoid({ s: 0.07, skin: SK, shirt: C.steel, pants: '#4a4f5c', shoes: '#2c2f38', sleeve: C.steelD, TW: 7.4, AW: 2.6, TD: 4,
        body(b, L, y) { b.push([0, y + 4.4, 0, 7.6, 2.2, 6.6, C.steel], [0, y + 6.6, 0, 1.2, 1, 6.6, C.red], [4.2, y + 5.2, 0, 1, 2.6, 1, '#efe6cf'], [-4.2, y + 5.2, 0, 1, 2.6, 1, '#efe6cf'],
          [1.7, y + 2.8, 3.05, 1.2, 0.9, 0.2, '#ff3b30'], [-1.7, y + 2.8, 3.05, 1.2, 0.9, 0.2, '#ff3b30'], [1.6, y + 0.4, 3.1, 0.7, 1.3, 0.5, '#fff'], [-1.6, y + 0.4, 3.1, 0.7, 1.3, 0.5, '#fff'],
          [0, L + 1.6, 2.05, 3, 2.4, 0.2, C.steelD], [0, L, 0, 7.8, 1, 4.4, '#5a3d22']); },
        arm(a, side) { if (side > 0) a.push([1.6, -6, 0.6, 0.8, 5.6, 5, C.redD], [2.1, -4, 0.6, 0.3, 1.6, 1.6, C.gold]); else a.push([0, -5.6, 2.6, 1, 1, 7, C.steelD], [0, -6.4, 5.4, 0.6, 2.6, 2.4, C.stL]); } });
    },
    bat() {
      const g = new T.Group(), s = 0.07, A = '#3d2b56', W = '#6a4a96';
      g.add(g.body = mesh([[0, 0, 0, 3.4, 3.4, 3, A], [1.2, 3.4, 0, 1, 1.6, 0.8, A], [-1.2, 3.4, 0, 1, 1.6, 0.8, A], [0.9, 1.8, 1.55, 0.8, 0.8, 0.2, '#ff3b30'], [-0.9, 1.8, 1.55, 0.8, 0.8, 0.2, '#ff3b30'], [0.6, 0.5, 1.55, 0.4, 0.8, 0.2, '#fff'], [-0.6, 0.5, 1.55, 0.4, 0.8, 0.2, '#fff']], s));
      const wing = sx => { const m = mesh([[sx * 2.5, -0.6, 0, 5, 2.2, 0.5, W], [sx * 5.6, -1.2, 0, 2.2, 2, 0.5, A], [sx * 2, -1.6, 0, 1, 1, 0.5, A], [sx * 4, -1.6, 0, 1, 1, 0.5, A]], s); m.position.set(sx * 1.7 * s, 2.6 * s, 0); g.add(m); return m; };
      g.wingL = wing(1); g.wingR = wing(-1); g.kind = 'bat'; g.H = 0.4; return g;
    },
    shaman() {
      const R = '#6d3fb0', RD = '#4f2c85', BN = '#efe9d6';
      return humanoid({ s: 0.058, skin: '#5a9c54', shirt: R, pants: RD, shoes: RD, L: 1.4, TH: 7, TW: 6.4,
        body(b, L, y) { b.push([0, 0.2, 0, 7.6, 3, 4.8, RD], [0, y + 0.4, 3.1, 5.2, 5.2, 0.5, BN], [1.4, y + 3, 3.4, 1.2, 1.2, 0.2, '#111'], [-1.4, y + 3, 3.4, 1.2, 1.2, 0.2, '#111'], [0, y + 1, 3.4, 2.4, 0.5, 0.2, '#111'],
          [2, y + 6, 0, 1, 3.4, 1, '#ef5b3a'], [0, y + 6, 0, 1, 4.4, 1, '#ffc83d'], [-2, y + 6, 0, 1, 3.4, 1, '#3ad0c0'], [0, L + 3, 1.75, 6.6, 0.8, 0.2, C.gold]); },
        arm(a, side) { if (side < 0) a.push([0, -9, 2, 0.8, 14, 0.8, C.woodD], [0, 5, 2, 2.2, 2.2, 2.2, '#5dff8a']); } });
    },
    troll() {
      const SK = '#7f9bb5', SD = '#64809b';
      return humanoid({ s: 0.098, skin: SK, shirt: SK, pants: '#6b4a2b', shoes: SD, sleeve: SK, TW: 8, TH: 6, TD: 4.6, AW: 3, HW: 6, HH: 5, HD: 5.4,
        body(b, L, y) { b.push([0, L + 0.6, 2.35, 5.4, 3.6, 0.3, '#9fb6cc'], [1.3, y + 2.6, 2.75, 1, 0.9, 0.2, '#ffe14a'], [-1.3, y + 2.6, 2.75, 1, 0.9, 0.2, '#ffe14a'], [0, y + 1, 3, 2, 1.8, 1.2, SD], [1.2, y + 0.2, 2.8, 0.6, 1.4, 0.4, '#fff'], [-1.2, y + 0.2, 2.8, 0.6, 1.4, 0.4, '#fff'], [3.5, y + 2, 0, 1.2, 1.6, 1, SK], [-3.5, y + 2, 0, 1.2, 1.6, 1, SK], [0, y + 4.6, -0.4, 4, 1, 4, '#3a2b20'], [0, L - 0.4, 0, 8.4, 1.6, 5, '#5a3d22']); },
        arm(a, side) { if (side < 0) a.push([0, -8.6, 0.6, 4.2, 3.4, 4.2, C.st], [0.8, -5.4, 0.6, 2, 0.8, 2.4, C.stL]); } });
    },
    bear(king) {
      const A = king ? '#3f2c25' : '#8a5a34', D = king ? '#2b1d18' : '#6c4526', TN = king ? '#8a6f5c' : '#d2a070', s = king ? 0.125 : 0.1;
      const body = [[0, 3.5, 0, 8, 7, 12, A], [0, 10.5, -1, 6, 1.2, 7, A], [0, 6.5, 7.5, 6.4, 6, 5, A], [2.6, 12.5, 7, 1.8, 1.6, 1.4, D], [-2.6, 12.5, 7, 1.8, 1.6, 1.4, D], [0, 7, 10.4, 3.4, 2.8, 1.6, TN], [0, 8.9, 11.2, 1.4, 1, 0.6, '#111'],
        [1.8, 10.2, 10.05, 1, 1, 0.2, king ? '#ff3b30' : '#fff'], [-1.8, 10.2, 10.05, 1, 1, 0.2, king ? '#ff3b30' : '#fff'], [1.8, 10.3, 10.1, 0.5, 0.6, 0.2, '#111'], [-1.8, 10.3, 10.1, 0.5, 0.6, 0.2, '#111'], [0, 6.6, 11.25, 2.2, 0.5, 0.2, '#3a1a14'], [0, 7, -6.4, 2, 2, 1.2, D], [0, 4.5, 6.05, 5, 3, 0.2, TN]];
      if (king) body.push([0, 12.5, 7.4, 4.6, 1, 3.6, C.gold], [1.8, 13.5, 8.8, 0.9, 1.4, 0.9, C.gold], [-1.8, 13.5, 8.8, 0.9, 1.4, 0.9, C.gold], [0, 13.5, 8.8, 0.9, 1.8, 0.9, C.gold], [1.8, 13.5, 6, 0.9, 1.4, 0.9, C.gold], [-1.8, 13.5, 6, 0.9, 1.4, 0.9, C.gold], [0, 14, 8.9, 0.6, 0.6, 0.6, C.red], [0, 3.6, 0, 8.4, 2, 5, C.redD]);
      const g = quadruped(body, [[0, -3.5, 0, 2.8, 3.5, 3.2, D], [0, -3.5, 1.8, 2.8, 0.6, 0.6, '#fff']], 2.6, 3.5, 4.2, s);
      g.H = 15 * s; return g;
    },
    bull(king) {
      const A = king ? '#2a2326' : '#7a3f24', D = king ? '#18141a' : '#5a2c18', SN = king ? '#6b5a55' : '#c99a78', HO = '#efe6cf', s = king ? 0.125 : 0.1;
      const body = [[0, 3.6, 0, 7, 5.6, 12, A], [0, 9.2, 2.4, 6.2, 1.8, 5, A], [0, 4.4, 4.4, 6.2, 4.6, 3, D],
        [0, 5.8, 7.6, 5, 5, 4.4, A], [0, 5.6, 10.2, 4.2, 2.6, 1.4, SN], [.95, 7.2, 10.95, .7, .6, .2, '#3a1a14'], [-.95, 7.2, 10.95, .7, .6, .2, '#3a1a14'],
        [0, 5.4, 11.05, 1.9, .45, .35, C.gold], [0, 4.9, 11.05, .55, .6, .35, C.gold],
        [1.6, 9, 9.85, 1.1, .8, .2, '#ff3b30'], [-1.6, 9, 9.85, 1.1, .8, .2, '#ff3b30'], [1.6, 9.9, 9.9, 1.5, .35, .2, '#111'], [-1.6, 9.9, 9.9, 1.5, .35, .2, '#111'],
        [3, 8.6, 6.8, 1.6, .9, 1, D], [-3, 8.6, 6.8, 1.6, .9, 1, D],
        [3.2, 10, 7.6, 1.6, 1.1, 1.1, HO], [-3.2, 10, 7.6, 1.6, 1.1, 1.1, HO], [4.4, 10.6, 7.6, 1.1, 2.4, 1, HO], [-4.4, 10.6, 7.6, 1.1, 2.4, 1, HO], [4.4, 13, 7.9, .8, .9, .8, '#c9b48a'], [-4.4, 13, 7.9, .8, .9, .8, '#c9b48a'],
        [0, 8, -6.2, .8, .8, 1, A], [0, 4.6, -6.6, .6, 3.4, .6, A], [0, 3.8, -6.6, 1.1, 1.1, 1.1, '#111'], [0, 10.6, 7.4, 2.4, .9, 2, D]];
      if (king) body.push([0, 10.8, 7.4, 3.6, 1, 3, C.gold], [1.3, 11.8, 8.5, .8, 1.3, .8, C.gold], [-1.3, 11.8, 8.5, .8, 1.3, .8, C.gold], [0, 11.8, 8.5, .8, 1.7, .8, C.gold], [0, 12.3, 8.95, .5, .5, .3, C.red],
        [0, 9.2, -1.4, 7.4, .6, 8.4, C.red], [3.75, 5, -1.4, .4, 4.8, 8.4, C.redD], [-3.75, 5, -1.4, .4, 4.8, 8.4, C.redD], [0, 9.8, -1.4, 7.6, .3, 1, C.gold]);
      const g = quadruped(body, [[0, -3.6, 0, 2.4, 3.6, 2.6, D], [0, -3.6, .1, 2.6, .9, 2.8, '#1c1612']], 2.4, 3.6, 4.4, s);
      g.H = 14 * s; return g;
    },
    // a balloon that floats to the castle (the "inflation" enemy)
    balloon() {
      const g = new T.Group(), s = 0.08, A = '#e23d3d', D = '#b82a2a';
      g.add(g.body = mesh([[0, 3, 0, 6, 6, 6, A], [0, 4, 0, 7.2, 4, 5, A], [0, 4, 0, 5, 4, 7.2, A], [0, 9, 0, 4, 1, 4, A], [0, 2.2, 0, 3, 1, 3, D], [0, 1.4, 0, 1, 1, 1, D], [-1.7, 6.6, 2.7, 1.6, 2, 1, '#ff8a7a'],
        [0, -2.2, 0, .3, 3.8, .3, '#f1ead8'], [0, -3.6, 0, 1.8, 1.5, 1.8, C.wood], [-1.3, 6.3, 3.65, 1, 1, .15, '#ffffff'], [1.3, 4.1, 3.65, 1, 1, .15, '#ffffff'], [.8, 6.2, 3.65, .6, .6, .15, '#ffffff'], [0, 5.3, 3.65, .6, .6, .15, '#ffffff'], [-.8, 4.4, 3.65, .6, .6, .15, '#ffffff']], s));
      g.kind = 'float'; g.H = .85; return g;
    },
    bird(A, W2, HD, BK, s = 0.07, extra = []) {
      const g = new T.Group();
      g.add(g.body = mesh([[0, 0, 0, 3, 2.6, 6, A], [0, .6, -3.8, 2.2, .8, 2.2, W2], [0, 1.6, 3.2, 2.2, 2.4, 2.2, HD], [0, 2, 4.8, 1, .8, 1.5, BK], [.8, 2.9, 4.2, .5, .5, .25, '#111111'], [-.8, 2.9, 4.2, .5, .5, .25, '#111111']].concat(extra), s));
      const wing = sx => { const m = mesh([[sx * 3.2, 0, 0, 6, .6, 4, W2], [sx * 7.2, 0, -.3, 3, .5, 2.6, A]], s); m.position.set(sx * 1.5 * s, 1.6 * s, 0); g.add(m); return m; };
      g.wingL = wing(1); g.wingR = wing(-1); g.kind = 'bat'; g.H = .45; return g;
    },
    skeleton() {
      const BN = '#e8e4d6', BD = '#b9b3a2';
      return humanoid({ s: 0.05, skin: BN, shirt: '#2a2630', pants: BD, shoes: BD, sleeve: BN, hand: BN, TW: 5, AW: 1.4, HH: 5.6, HW: 6.4, HD: 6,
        body(b, L, y) { for (let k = 0; k < 4; k++) b.push([0, L + .6 + k * 1.1, 1.72, 4.4 - k * .2, .5, .2, BN]); b.push([0, L, 0, 1, 5, 1, BN], [1.6, y + 2.6, 3.05, 1.5, 1.5, .2, '#111'], [-1.6, y + 2.6, 3.05, 1.5, 1.5, .2, '#111'], [1.6, y + 3, 3.1, .4, .4, .2, '#ff4a3a'], [-1.6, y + 3, 3.1, .4, .4, .2, '#ff4a3a'], [0, y + 1.4, 3.05, .7, .8, .2, '#111'], [0, y + .3, 3.05, 3.4, .8, .2, BD], [0, y + .3, 3.1, 2.8, .25, .2, '#111']); },
        arm(a, side) { if (side < 0) a.push([0, -5.6, 1.6, .5, .5, 4.4, '#8a8f9c'], [0, -5.6, -.4, 1.4, .5, .5, '#6b4423']); } });
    },
    ghost() {
      const R = '#cfd8e8', H = '#b9c4d8', s = 0.07, mat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .62, emissive: 0x23304a });
      const g = new T.Group();
      g.add(g.body = mesh([[0, 1, 0, 4, 5, 4, R], [0, 6, 0, 4.6, 3.4, 4.6, H], [0, 6.4, 2.15, 2.8, 2.4, .4, '#141824'], [.7, 7.4, 2.4, .5, .5, .2, '#9fe3ff'], [-.7, 7.4, 2.4, .5, .5, .2, '#9fe3ff'],
        [2.6, 3.6, 1.2, 1.2, 1.2, 3, R], [-2.6, 3.6, 1.2, 1.2, 1.2, 3, R], [2.6, 3.4, 2.9, .9, .9, .6, '#e9eef8'], [-2.6, 3.4, 2.9, .9, .9, .6, '#e9eef8'],
        [1.3, 0, .8, 1, 1.4, 1, R], [-1.2, -.6, -.6, 1, 2, 1, R], [.2, -.2, -1.4, 1, 1.4, 1, H]], s, mat));
      g.kind = 'ghost'; g.H = .7; return g;
    },
    ram() {
      const W = C.wood, D = C.woodD, s = 0.1, g = new T.Group();
      g.add(g.body = mesh([[0, 1.6, 0, 6, .8, 12, D], [0, 2.4, 0, 6.6, 2.6, 11, '#6b4a2e'], [0, 5, 0, 5, 1.2, 11.4, '#7a5a3a'], [0, 6.2, 0, 3, 1, 11.6, '#8a6a46'], [3.35, 2.4, 0, .3, 2.6, 11, '#5a3d22'], [-3.35, 2.4, 0, .3, 2.6, 11, '#5a3d22'],
        [0, 2.6, 6.5, 2.2, 2.2, 5, '#4a3020'], [0, 2.4, 9.2, 2.8, 2.6, 1.4, '#3a3a42'], [1.4, 4.4, 8.6, .8, 1.8, .8, '#3a3a42'], [-1.4, 4.4, 8.6, .8, 1.8, .8, '#3a3a42'], [0, 3.2, 10, 1.8, .8, .4, '#ff4a3a'],
        [0, 2.4, -6, 6, 1.6, .6, D], [2, 7.2, -3, .3, 3, .3, D], [2, 9, -2.4, .2, 1.4, 1.4, '#8a1c1c']], s));
      for (const [x, z] of [[3.5, 4], [-3.5, 4], [3.5, -4], [-3.5, -4]]) { const w = mesh([[0, -1.5, 0, 1, 3, 3, '#3b2a18'], [0, -.5, 0, 1.2, 1, 1, '#636b7b']], s); w.position.set(x * s, 1.6 * s, z * s); g.add(w); }
      g.kind = 'ram'; g.H = .8; return g;
    },
    necro() {
      const R = '#241a2c', RD = '#160f1c', BN = '#e8e4d6', GR = '#7dff6a';
      return humanoid({ s: 0.11, skin: BN, shirt: R, pants: RD, shoes: RD, hand: BN, L: 1.4, TH: 7.4, TW: 6.6, AW: 2.2,
        body(b, L, y) {
          b.push([0, 0, 0, 8, 2.6, 5, RD], [0, L + 6.8, 0, 9.4, 1.6, 5.4, '#3a2a44'], [3.8, L + 7.6, 0, 1.6, 1.6, 1.6, BN], [-3.8, L + 7.6, 0, 1.6, 1.6, 1.6, BN],
            [0, y + 5.4, -.6, 7.6, 1.8, 7, RD], [0, y - .2, -3.4, 7.8, 7, 1, RD], [3.7, y - .2, -.4, .6, 6.4, 6, RD], [-3.7, y - .2, -.4, .6, 6.4, 6, RD],
            [1.6, y + 2.6, 3.05, 1.5, 1.5, .2, '#111'], [-1.6, y + 2.6, 3.05, 1.5, 1.5, .2, '#111'], [1.6, y + 3, 3.1, .5, .5, .2, GR], [-1.6, y + 3, 3.1, .5, .5, .2, GR], [0, y + .4, 3.05, 3.4, .9, .2, '#111'],
            [0, y + 6.6, 0, 1, 2.6, 1, BN], [2.4, y + 6.2, 0, .8, 2, .8, BN], [-2.4, y + 6.2, 0, .8, 2, .8, BN], [0, L + 3, 2.6, 1.6, 1.6, .2, GR]);
        },
        arm(a, side) { if (side < 0) a.push([0, -11, 2, .9, 17, .9, '#3a2a22'], [0, 6, 2, 2.4, 2.4, 2.4, BN], [0, 8.4, 2, 1.8, 2.4, 1.8, GR]); } });
    },
    dragon() {
      const A = '#7a1f1f', B = '#d8a24a', D = '#4a1414', HO = '#e8dcc0', s = 0.11, g = new T.Group();
      const body = [[0, 0, 0, 5, 4.4, 10, A], [0, -.4, .4, 4.2, 1, 8.6, B], [0, 2.6, 5.6, 2.6, 2.6, 4, A], [0, 4.2, 8.6, 3.4, 2.8, 4.4, A], [0, 3.8, 11.4, 2.6, 1.8, 2.6, A], [0, 3.6, 11.6, 2.2, .5, 2.2, '#2a0c0c'],
        [1.3, 5.6, 10.6, .7, .6, .3, '#ffcc33'], [-1.3, 5.6, 10.6, .7, .6, .3, '#ffcc33'], [1.2, 7, 7.2, .7, 2.6, .7, HO], [-1.2, 7, 7.2, .7, 2.6, .7, HO], [1.2, 9.4, 6.4, .5, .5, 1.4, HO], [-1.2, 9.4, 6.4, .5, .5, 1.4, HO],
        [0, .6, -7, 2.6, 2, 5, A], [0, .8, -11.2, 1.6, 1.4, 4, A], [0, 1, -14, 2.6, .4, 2, D], [2, -3.2, 2.5, 1.6, 3.2, 1.6, A], [-2, -3.2, 2.5, 1.6, 3.2, 1.6, A], [2, -3.2, -2.5, 1.6, 3.2, 1.6, A], [-2, -3.2, -2.5, 1.6, 3.2, 1.6, A]];
      for (let k = 0; k < 7; k++) body.push([0, 4.4, 4 - k * 2.2, .7, 1.2 - k * .08, 1, D]);
      g.add(g.body = mesh(body, s));
      const wing = sx => { const m = mesh([[sx * 5.5, 0, 0, 11, .6, 7, D], [sx * 11.6, 0, -1, 2.6, .6, 4.4, D], [sx * 5.5, .3, 3.2, 11, .7, .7, A], [sx * 11, .3, -3, .7, .7, 5, A], [sx * 6, .3, -1.4, .5, .5, 5, A]], s); m.position.set(sx * 2.4 * s, 3 * s, 1 * s); g.add(m); return m; };
      g.wingL = wing(1); g.wingR = wing(-1); g.kind = 'bat'; g.H = 1.1; return g;
    },
    // people in suits for the city map
    suit(o = {}) {
      const J = o.jacket || '#2b3247', SK = o.skin || '#e0b48f', HR = o.hair || '#2a2019', TI = o.tie === undefined ? '#c0392b' : o.tie;
      return humanoid({ s: o.s || 0.055, skin: SK, shirt: J, pants: o.pants || J, shoes: '#15151a', hand: o.short ? SK : J, HH: 5.6,
        body(b, L, y) {
          if (!o.casual) b.push([0, L + .4, 1.72, 1.8, 4.2, .12, o.shirt || '#f4f4ee']);
          if (TI) b.push([0, L + .8, 1.8, .6, 3.6, .12, TI]);
          b.push([0, y + 5.6, -.2, 7.3, 1, 6.3, HR], [0, y + 2.4, -3.1, 7.3, 3.4, .6, HR],
            [1.7, y + 2.8, 3.05, 1.1, 1, .2, '#111111'], [-1.7, y + 2.8, 3.05, 1.1, 1, .2, '#111111'], [0, y + .8, 3.05, 2, .4, .2, '#7a3a30']);
          if (o.smile) b.push([0, y + .7, 3.12, 2.6, .6, .12, '#ffffff']);
          if (o.lanyard) b.push([.8, L + 2.8, 1.76, .3, 2, .1, o.lanyard], [-.8, L + 2.8, 1.76, .3, 2, .1, o.lanyard], [0, L + 1.4, 1.82, 1.5, 1.6, .12, '#f4f4ee'], [0, L + 2.3, 1.9, 1, .4, .05, '#4f8dff']);
          if (o.headset) b.push([0, y + 6.4, 0, 7.8, .5, 1, '#20242c'], [3.8, y + 2.2, .4, .6, 2, 2, '#20242c'], [2.6, y + 1, 2.4, 2.6, .35, .35, '#20242c'], [1.3, y + .9, 3.05, .6, .6, .5, '#16161b']);
          if (o.shades) b.push([0, y + 2.6, 3.15, 6.2, 1.4, .25, '#111111']);
          if (o.glasses) b.push([1.7, y + 2.3, 3.2, 2.2, 2, .15, '#dfe9f5'], [-1.7, y + 2.3, 3.2, 2.2, 2, .15, '#dfe9f5'], [1.7, y + 2.8, 3.3, .8, .8, .1, '#111111'], [-1.7, y + 2.8, 3.3, .8, .8, .1, '#111111']);
          if (o.hat) b.push([0, y + 5.6, 0, 8.8, .6, 7.8, '#15151a'], [0, y + 6.2, 0, 5.6, 3.6, 5, '#15151a'], [0, y + 6.6, 0, 5.8, .7, 5.2, TI || '#c0392b']);
          if (o.back) o.back(b, L, y);
        },
        arm(a, side) { if (!o.short) a.push([0, -5.02, 0, 1.85, 1, 1.97, SK]); if (side < 0 && o.item) o.item(a); } });
    },

    /* ----- office troubles for El Corporativo ----- */
    // an unread e-mail: an upright envelope that hops, with its red notification
    mail(s = 0.065) {
      const g = new T.Group(), P = '#f4f4ee', D = '#cfd5e0', K = '#16161b';
      g.add(g.body = mesh([[0, 0, 0, 7, 5, 1.4, P], [0, 4.3, .75, 6.6, .45, .2, D], [-2.4, 3.6, .75, 1.8, .45, .2, D], [2.4, 3.6, .75, 1.8, .45, .2, D], [-1.2, 2.95, .75, 1.6, .45, .2, D], [1.2, 2.95, .75, 1.6, .45, .2, D], [0, 2.2, .75, 1.3, .7, .2, '#c0392b'],
        [-1.6, .9, .75, .8, 1, .2, K], [1.6, .9, .75, .8, 1, .2, K], [-1.4, 1.5, .86, .3, .3, .1, P], [1.8, 1.5, .86, .3, .3, .1, P], [0, .35, .75, 1.4, .3, .2, K],
        [3.3, 4.3, 0, 1.9, 1.9, 1.9, '#e23d3d'], [3.3, 4.7, .98, .35, 1.1, .1, '#ffffff']], s));
      g.kind = 'slime'; g.H = 6.3 * s; return g;
    },
    // a deadline: an alarm clock that runs on four little legs
    clock() {
      const R = '#d9483b', F = '#f4f4ee', K = '#16161b', s = 0.075;
      const body = [[0, 3, 0, 7, 7, 3.4, R], [0, 3.6, 1.75, 5.8, 5.8, .2, F], [0, 6.5, 1.9, .45, 2.2, .15, K], [.9, 6.5, 1.9, 1.8, .45, .15, K], [0, 6.5, 1.95, .7, .7, .15, R],
        [-1.5, 4.5, 1.9, .8, .9, .15, K], [1.5, 4.5, 1.9, .8, .9, .15, K], [-1.6, 5.55, 1.9, 1.4, .3, .15, K], [1.6, 5.55, 1.9, 1.4, .3, .15, K], [0, 8.9, 1.9, .4, .4, .1, K], [2.5, 6.5, 1.9, .4, .4, .1, K], [-2.5, 6.5, 1.9, .4, .4, .1, K],
        [2.5, 10, 0, 2.6, 1.6, 2.6, '#ffc83d'], [-2.5, 10, 0, 2.6, 1.6, 2.6, '#ffc83d'], [0, 10.4, 0, .6, 1.2, .6, '#c9a23a'], [0, 10, 0, 3.4, .4, .6, '#c9a23a'], [0, 3, -1.9, 1.4, 1.4, .4, '#a8342a']];
      const g = quadruped(body, [[0, -3, 0, 1, 3, 1, '#2a2d36'], [0, -3, .4, 1.4, .6, 1.8, K]], 2.2, 3, 1.1, s);
      g.H = 11.6 * s; return g;
    },
    // office gossip: a paper plane that flies straight to HR
    plane(s = 0.08) {
      const g = new T.Group(), P = '#ffffff', D = '#dfe4ec';
      g.add(g.body = mesh([[0, 0, 0, .6, 1.4, 8, D], [1.6, 1.2, -.8, 2.6, .2, 6.4, P], [-1.6, 1.2, -.8, 2.6, .2, 6.4, P], [3.6, 1.2, -1.8, 1.6, .2, 4.2, P], [-3.6, 1.2, -1.8, 1.6, .2, 4.2, P], [4.9, 1.2, -2.6, 1.2, .2, 2.4, D], [-4.9, 1.2, -2.6, 1.2, .2, 2.4, D],
        [.42, .7, 2.6, .15, .5, .5, '#16161b'], [-.42, .7, 2.6, .15, .5, .5, '#16161b'], [0, 1.4, -4.2, .4, 1.4, 1.2, '#ff6fae']], s));
      g.kind = 'float'; g.H = .35; return g;
    },
    // a pile of pending work that hops along and splits into e-mails
    stack(s = 0.1) {
      const b = [];
      for (let k = 0; k < 7; k++) b.push([((k * 37) % 5 - 2) * .15, k * 1.1, 0, 7 - (k % 2) * .5, 1.1, 5.4 - (k % 3) * .3, k % 3 === 2 ? '#e8c24a' : k % 2 ? '#ffffff' : '#eef1f6']);
      b.push([2.6, 7.7, 1.3, 1.6, .2, 1.6, '#ffe36e'], [-1.6, 3.2, 2.75, 1, 1.1, .2, '#16161b'], [1.6, 3.2, 2.75, 1, 1.1, .2, '#16161b'], [0, 1.9, 2.75, 2.2, .35, .2, '#16161b'], [-3.1, 5.4, 1.4, .2, 1, 2.2, '#ff6fae']);
      const g = new T.Group(); g.add(g.body = mesh(b, s)); g.kind = 'slime'; g.H = 8 * s; return g;
    },
    // a jammed printer on legs that spits stuck pages at your towers
    printer() {
      return humanoid({ s: 0.085, skin: '#d9dce2', shirt: '#c3c7cf', pants: '#3a3d45', shoes: '#22242a', hand: '#3a3d45', sleeve: '#3a3d45', L: 2.4, TH: 5.4, TW: 9, TD: 7, HW: 9.4, HH: 2, HD: 7.2, AW: 1.6,
        body(b, L, y) {
          b.push([0, y + 2, 0, 8.4, .8, 6.6, '#aeb3bd'], [0, L + 1.2, 3.55, 7, 1.2, .2, '#22242a'], [0, L + 1.5, 4, 6, .3, 1.2, '#ffffff'], [0, L + 3.4, 3.55, 6.4, 1.4, .2, '#2a2d36'],
            [-1.9, L + 3.6, 3.68, 1.4, .9, .1, '#7dd3fc'], [-2.3, L + 3.8, 3.75, .35, .4, .05, '#16161b'], [-1.5, L + 3.8, 3.75, .35, .4, .05, '#16161b'], [2, L + 3.7, 3.68, .8, .8, .1, '#e23d3d'],
            [0, y + 2.8, -1, 6, .3, 4, '#ffffff'], [.4, y + 3.1, -1.2, 5.2, 1.6, .2, '#ffffff'], [-.6, y + 3.4, -.9, 3.4, 1.3, .2, '#f2f2f2']);
        },
        arm(a, side) { if (side < 0) a.push([0, -5.6, .8, 2.6, 2.4, 2, '#ffffff']); } });
    },

    /* ----- beach troubles for Los Cabos ----- */
    // a crab that scuttles along with its claws up
    crab(col = '#e0533a', colD = '#b83a26', s = 0.06) {
      const body = [[0, 2, 0, 7, 2.6, 5, col], [0, 4.6, -.3, 5.4, .8, 3.8, col], [0, 2.4, 2.55, 5.4, 1, .2, colD],
        [2, 4.6, 2.1, .5, 1.8, .5, colD], [-2, 4.6, 2.1, .5, 1.8, .5, colD], [2, 6.2, 2.1, 1.1, 1.1, 1.1, '#ffffff'], [-2, 6.2, 2.1, 1.1, 1.1, 1.1, '#ffffff'], [2, 6.4, 2.66, .5, .6, .1, '#111111'], [-2, 6.4, 2.66, .5, .6, .1, '#111111'],
        [4.3, 3, 2.8, 1, 1, 2.6, colD], [-4.3, 3, 2.8, 1, 1, 2.6, colD], [4.6, 2.6, 4.8, 2.4, 2.2, 2.4, col], [-4.6, 2.6, 4.8, 2.4, 2.2, 2.4, col], [4.6, 3, 6.3, .9, 1.2, .8, colD], [-4.6, 3, 6.3, .9, 1.2, .8, colD],
        [3.9, .6, -.9, 1.4, 1.8, .6, colD], [-3.9, .6, -.9, 1.4, 1.8, .6, colD], [3.9, .6, 1, 1.4, 1.8, .6, colD], [-3.9, .6, 1, 1.4, 1.8, .6, colD], [0, 3.4, 2.62, 1.6, .3, .1, '#5a1a10']];
      const g = quadruped(body, [[0, -2, 0, .7, 2.2, .7, colD]], 3.6, 2, 1.8, s);
      g.H = 7.5 * s; return g;
    },
    // an iguana: low and long, with a spiky crest
    iguana(s = 0.055) {
      const A = '#6f9a4a', D = '#557a38', L = '#a9c878';
      const body = [[0, 2, 0, 3.6, 2.4, 8, A], [0, 2.2, 5.4, 2.6, 2.4, 3.2, A], [0, 2.4, 7.4, 2, 1.8, 1.4, D], [0, 1.4, 4.6, 1.6, 1.4, 2, L],
        [1.32, 3.6, 6.2, .1, .6, .6, '#111111'], [-1.32, 3.6, 6.2, .1, .6, .6, '#111111'], [1.34, 3.8, 6.35, .1, .25, .25, '#ffffff'], [-1.34, 3.8, 6.35, .1, .25, .25, '#ffffff'],
        [0, 2.4, -5.6, 2.2, 1.8, 4, A], [0, 2.4, -9.2, 1.4, 1.3, 3.6, D], [0, 2.4, -12, .8, .9, 2.4, A]];
      for (let k = 0; k < 6; k++) body.push([0, 4.4 - (k > 3 ? .5 : 0), 5.4 - k * 1.6, .4, 1 - k * .08, .7, L]);
      const g = quadruped(body, [[0, -2, 0, 1, 2.2, 1, D], [0, -2, .5, 1.3, .4, 1.4, D]], 2.2, 2, 2.6, s);
      g.H = 5.6 * s; return g;
    },
    // a golf cart that somebody "borrowed": a tourist at the wheel and the golf bags at the back
    golfcart(s = 0.075) {
      const g = new T.Group(), W = '#f4f4ee', R = '#2f9a5a';
      g.add(g.body = mesh([[0, 1.6, 0, 6, 2.2, 10, W], [0, 3.8, -2, 5.6, 1.4, 4, R], [0, 5.2, -3.6, 5.6, 3.4, .8, R],
        [2.6, 3.8, 3, .4, 6.6, .4, '#c9ccd4'], [-2.6, 3.8, 3, .4, 6.6, .4, '#c9ccd4'], [2.6, 3.8, -4.4, .4, 6.6, .4, '#c9ccd4'], [-2.6, 3.8, -4.4, .4, 6.6, .4, '#c9ccd4'],
        [0, 10.4, -.6, 6.4, .6, 9.6, R], [0, 4.6, 3.1, 5, 4, .2, '#bfe6ff'], [0, 3.8, 2.4, .6, 2.4, .6, '#2a2d36'], [0, 6, 2.1, 2, .4, 1.2, '#2a2d36'],
        [2, 2.4, 5.05, 1, .8, .1, '#ffe14a'], [-2, 2.4, 5.05, 1, .8, .1, '#ffe14a'], [0, 1.6, -5.6, 5, 2.4, 1.2, '#55575f'], [1.2, 3.8, -5.6, 1.4, 3.6, 1.4, '#3b6fd9'], [-1.2, 3.8, -5.6, 1.4, 3.2, 1.4, '#e0433a'], [1.2, 7.4, -5.6, .4, 1, .4, '#c9ccd4'], [-1.2, 7, -5.6, .4, 1, .4, '#c9ccd4'],
        [0, 5.2, -.8, 3.2, 3, 2, '#ff8fb0'], [0, 8.2, -.6, 2.4, 2.2, 2.2, '#e0b48f'], [0, 9, .55, 2.4, .6, .1, '#111111'], [0, 9.9, -.6, 2.6, .5, 2.4, '#f4f0dc']], s));
      g.wheels = [];
      for (const [x, z] of [[3, 3.2], [-3, 3.2], [3, -3.2], [-3, -3.2]]) { const w = mesh([[0, -1.3, 0, 1, 2.6, 2.6, '#2a2d36'], [0, -.5, 0, 1.2, 1, 1, '#c9ccd4']], s); w.position.set(x * s, 1.4 * s, z * s); g.add(w); g.wheels.push(w); }
      g.kind = 'ram'; g.H = 11 * s; return g;
    },
    // a jellyfish that floats along the shore
    jelly(col = '#ff8fd0', s = 0.07) {
      const mat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .72, emissive: 0x3a1030 }), g = new T.Group();
      g.add(g.body = mesh([[0, 4.4, 0, 5.6, 2.6, 5.6, col], [0, 7, 0, 4, 1.2, 4, col], [0, 8.2, 0, 2.2, .6, 2.2, '#ffd6ef'], [0, 3.8, 0, 6.2, .6, 6.2, '#ffd6ef'],
        [1.4, 5.6, 2.85, .6, .6, .1, '#3a1030'], [-1.4, 5.6, 2.85, .6, .6, .1, '#3a1030'], [0, 4.7, 2.85, 1.2, .3, .1, '#3a1030'],
        [1.8, 0, 1.8, .5, 3.8, .5, col], [-1.8, .6, 1.8, .5, 3.2, .5, col], [1.8, .4, -1.8, .5, 3.4, .5, col], [-1.8, 0, -1.8, .5, 3.8, .5, col], [0, -.6, 0, .8, 4.4, .8, '#ffd6ef'], [0, 1, 2.4, .4, 2.8, .4, '#ffd6ef'], [0, .8, -2.4, .4, 3, .4, '#ffd6ef']], s, mat));
      g.kind = 'ghost'; g.H = .65; return g;
    },
    // a sea lion that bounces along on its flippers
    sealion(s = 0.09) {
      const A = '#6b5444', D = '#4f3d30', L = '#8a7060', g = new T.Group();
      g.add(g.body = mesh([[0, 0, -.6, 5.6, 3.6, 8, A], [0, 3.6, 1.6, 4.4, 3, 4, A], [0, 6.6, 2.8, 3.4, 2.8, 3.4, L], [0, 6.8, 4.6, 2.2, 1.6, 1.4, L], [0, 7.6, 5.35, .9, .6, .2, '#111111'],
        [1.1, 8.4, 4.5, .6, .6, .2, '#111111'], [-1.1, 8.4, 4.5, .6, .6, .2, '#111111'], [1.3, 8.6, 4.62, .2, .2, .05, '#ffffff'], [-.9, 8.6, 4.62, .2, .2, .05, '#ffffff'], [1.6, 7, 5.3, 1.4, .15, .1, '#e9e2d2'], [-1.6, 7, 5.3, 1.4, .15, .1, '#e9e2d2'],
        [3.4, 0, 2.4, 2.4, .6, 2, D], [-3.4, 0, 2.4, 2.4, .6, 2, D], [0, 0, -5.6, 4.4, .6, 2.4, D], [0, 1.4, -3.6, 4.6, 1.8, 2.4, A]], s));
      g.kind = 'slime'; g.H = 9.4 * s; return g;
    },
    // a sandcastle on the move; when it crumbles the crabs inside run out
    sandcastle(s = 0.1) {
      const A = '#ead39c', B = '#dcc28a', b = [[0, 0, 0, 7, 3, 7, A], [0, 3, 0, 4.6, 2.6, 4.6, B], [0, 5.6, 0, 2.6, 1.6, 2.6, A], [0, 7.2, 0, .3, 2, .3, '#6b4a2b'], [.8, 8.4, 0, 1.4, .8, .1, '#ff3b30'],
        [1.4, 1.4, 3.55, 1.1, 1.1, .2, '#2a2018'], [-1.4, 1.4, 3.55, 1.1, 1.1, .2, '#2a2018'], [1.6, 1.8, 3.62, .4, .4, .1, '#ffffff'], [-1.2, 1.8, 3.62, .4, .4, .1, '#ffffff'], [0, 0, 3.55, 1.6, 1, .2, '#8a6a48'],
        [2.4, 3.2, 2.36, .8, .8, .3, '#ffd6e0'], [-2.6, .5, 3.6, .9, .6, .3, '#f4f4ee']];
      for (const [x, z] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) b.push([x, 3, z, 1.6, 1.8, 1.6, B], [x, 4.8, z, .7, .5, .7, A]);
      const g = new T.Group(); g.add(g.body = mesh(b, s)); g.kind = 'slime'; g.H = 9.2 * s; return g;
    },
    // a sunburnt tourist in a flowery shirt who throws coconuts
    tourist(s = 0.09) {
      const SK = '#f08a6a', SH = '#2fa8c8';
      return humanoid({ s, skin: SK, shirt: SH, pants: SK, shoes: '#8a5a32', hand: SK, sleeve: SH, shorts: [2.2, '#e8d4a8'], L: 3.4, TH: 6.4, TW: 8.4, TD: 5.2, AW: 2.6, HW: 6.4, HH: 5.8, HD: 6,
        body(b, L, y) {
          b.push([2, L + 3.8, 2.65, 1.2, 1.2, .1, '#ffd23d'], [-1.8, L + 1.6, 2.65, 1.2, 1.2, .1, '#ff5fa2'], [1.2, L + .6, 2.65, 1, 1, .1, '#ffffff'], [-2.6, L + 4.4, 2.65, 1, 1, .1, '#ffd23d'], [2.8, L + 2.2, 2.65, 1, 1, .1, '#ff5fa2'],
            [4.25, L + 3, .6, .1, 1.2, 1.2, '#ffffff'], [-4.25, L + 2, -.4, .1, 1.2, 1.2, '#ffd23d'],
            [0, y + 2.8, 3.05, 5.6, 1.4, .25, '#111111'], [0, y + 3.3, 3.2, 1, .35, .1, '#55575f'], [0, y + 1.5, 3.2, 1, 1.1, .5, '#ffffff'], [0, y + .6, 3.05, 2.4, .5, .15, '#8a3030'],
            [0, y + 5.6, 0, 8.4, .5, 8, '#f4f0dc'], [0, y + 5.8, 0, 6.6, 1.8, 6.2, '#f4f0dc'], [0, y + 5.8, 0, 6.7, .6, 6.3, SH],
            [0, L + 3.4, 2.9, 1.6, 1.2, .8, '#2a2d36'], [0, L + 3.6, 3.32, .6, .6, .1, '#7dc4ff'], [.9, L + 4.6, 2.72, .2, 1.8, .1, '#2a2d36'], [-.9, L + 4.6, 2.72, .2, 1.8, .1, '#2a2d36']);
        },
        arm(a, side) { if (side < 0) a.push([0, -8.4, .6, 2.6, 2.6, 2.6, '#6b4a2b'], [.4, -6.2, .6, 1, .6, 1, '#5a3d22']); } });
    },
    // the big wave of the swell
    wave(s = 0.1) {
      const A = '#2fa8d8', L = '#7fd8f0', F = '#ffffff', b = [[0, 0, 0, 10, 3, 6, A], [0, 3, -.6, 9.4, 3, 4.6, A], [0, 6, -.2, 8.6, 2.4, 3.6, L], [0, 8.4, .8, 8, 1.6, 3.2, L], [0, 9.4, 2.4, 7.4, 1.4, 2, F], [0, 8.6, 3.6, 6.8, 1, 1.4, F], [0, 0, 3.4, 10.4, 1, 1.4, F],
        [2.2, 5, 1.85, 1.4, 1.6, .2, '#ffffff'], [-2.2, 5, 1.85, 1.4, 1.6, .2, '#ffffff'], [2.2, 5.2, 1.95, .7, .9, .1, '#0e3a5a'], [-2.2, 5.2, 1.95, .7, .9, .1, '#0e3a5a'], [0, 3.6, 2.35, 3, .5, .2, '#0e3a5a']];
      const g = new T.Group(); g.add(g.body = mesh(b, s)); g.kind = 'slime'; g.H = 11 * s; return g;
    },

    /* ----- El Olimpo: creatures of the Greek myths ----- */
    // a one-eyed giant with a club; the king is Polyphemus, in a sheepskin
    cyclops(king) {
      const SK = king ? '#b98562' : '#d6a57e', SD = king ? '#96684a' : '#b98a64', FUR = king ? '#efe9d6' : '#7a5230', HR = '#2a2019', s = king ? .138 : .112, HD = 6;
      return humanoid({ s, skin: SK, shirt: SK, pants: SK, shoes: '#6b4423', sleeve: SK, hand: SK, L: 3.4, TH: 6.4, TW: 8.6, TD: 4.8, AW: 3, HW: 7, HH: 6, HD,
        body(b, L, y) {
          b.push([0, y + 2.3, HD / 2 + .05, 3.4, 2.7, .2, '#ffffff'], [0, y + 2.7, HD / 2 + .14, 1.8, 1.9, .2, king ? '#e23d3d' : '#e8a020'], [0, y + 3.1, HD / 2 + .22, .8, 1, .2, '#111111'], [.5, y + 3.9, HD / 2 + .3, .4, .4, .1, '#ffffff'],
            [0, y + 5, HD / 2 + .2, 4.6, .9, .6, SD], [0, y + .5, HD / 2 + .05, 3.2, .7, .2, '#3a1a14'], [1.1, y + .8, HD / 2 + .12, .6, .8, .3, '#ffffff'], [-1.1, y + .8, HD / 2 + .12, .6, .8, .3, '#ffffff'],
            [4, y + 2.4, 0, 1, 1.9, 1.2, SD], [-4, y + 2.4, 0, 1, 1.9, 1.2, SD], [0, y + 6, 1.2, 1.3, 1.8, 1.3, '#efe6cf'],
            [0, L - .8, 0, 9, 2, 5.2, FUR], [0, L - 2.6, 2.5, 3.4, 2, .4, king ? '#d8cfb8' : '#8a623a'], [0, L - 2.6, -2.5, 3.4, 2, .4, king ? '#d8cfb8' : '#8a623a'], [0, L + 2.6, 2.42, 5.6, 3, .2, SD]);
          if (king) b.push([0, y + 6, -.8, 7.4, 1.2, 5.6, HR], [0, y + 2, -3.1, 7.4, 4, .8, HR], [0, y - 1.2, 2.6, 4.6, 2.2, 1, HR], [0, L + 3.2, 0, 9.2, 3.4, 5.4, FUR], [3.4, L + 6.4, 0, 3.4, 1.2, 5.6, FUR], [4.6, y + 1.2, 0, .5, 1.2, .5, C.gold]);
          else b.push([0, y + 6, -1.4, 5, .9, 3, HR], [-2.2, L + 2, 2.46, 1.6, 6, .2, '#6b4423'], [0, L + 6, 0, 2, .4, 5, '#6b4423']);
        },
        arm(a, side) { if (side < 0) { a.push([0, -7.2, 3.4, 1.7, 1.7, 8, '#6b4423'], [0, -7.8, 7, 3, 3, 3.6, '#5a3d22']); if (king) a.push([0, -4.8, 7, .8, 1, .8, '#c9ccd4'], [1.7, -6.7, 7, 1, .8, .8, '#c9ccd4'], [-1.7, -6.7, 7, 1, .8, .8, '#c9ccd4'], [0, -6.7, 9, .8, .8, 1, '#c9ccd4']); } else if (king) a.push([0, -4.6, 0, 3.4, 1.4, 3.6, C.gold]); } });
    },
    // the bull-headed man of the labyrinth with a double axe; the king is Asterion in gold
    minotaur(king) {
      const A = king ? '#2a2326' : '#7a4a2c', D = king ? '#18141a' : '#5a3520', SN = king ? '#6b5a55' : '#c99a78', HO = '#efe6cf', CL = king ? '#6a2fb0' : C.red, s = king ? .13 : .106, HD = 6, HW = 6.2;
      return humanoid({ s, skin: A, shirt: A, pants: D, shoes: '#1c1612', sleeve: A, hand: D, L: 3.6, TH: 6.2, TW: 8.4, TD: 4.8, AW: 2.9, HW, HH: 5.6, HD,
        body(b, L, y) {
          b.push([0, y + .3, HD / 2 + 1, 4.2, 2.9, 2.2, SN], [.95, y + 1.5, HD / 2 + 2.15, .7, .6, .1, '#3a1a14'], [-.95, y + 1.5, HD / 2 + 2.15, .7, .6, .1, '#3a1a14'], [0, y + .1, HD / 2 + 2.2, 1.9, .45, .3, C.gold], [0, y - .5, HD / 2 + 2.2, .55, .6, .3, C.gold],
            [1.7, y + 3.5, HD / 2 + .05, 1.2, .8, .2, '#ff3b30'], [-1.7, y + 3.5, HD / 2 + .05, 1.2, .8, .2, '#ff3b30'], [1.7, y + 4.3, HD / 2 + .1, 1.6, .4, .25, '#111111'], [-1.7, y + 4.3, HD / 2 + .1, 1.6, .4, .25, '#111111'],
            [HW / 2 + .8, y + 4, 0, 1.6, 1.1, 1.1, HO], [-HW / 2 - .8, y + 4, 0, 1.6, 1.1, 1.1, HO], [HW / 2 + 2, y + 4.6, 0, 1.1, 2.6, 1, HO], [-HW / 2 - 2, y + 4.6, 0, 1.1, 2.6, 1, HO], [HW / 2 + 2, y + 7.2, .3, .8, .9, .8, '#c9b48a'], [-HW / 2 - 2, y + 7.2, .3, .8, .9, .8, '#c9b48a'],
            [HW / 2 + .7, y + 2.4, -.9, 1.4, .9, 1, D], [-HW / 2 - .7, y + 2.4, -.9, 1.4, .9, 1, D], [0, y + 5.6, -.4, 2.6, .9, 4.4, D], [0, y + 1, -3.1, 4, 4, .8, D],
            [0, L + 2.8, 2.42, 5.4, 3, .2, D], [0, L - .5, 0, 8.8, 1.7, 5.2, '#5a3d22'], [0, L - .2, 2.65, 1.7, 1.2, .2, C.gold], [0, L - 2.6, 2.5, 3.6, 2.2, .35, CL], [0, L - 2.6, -2.5, 3.6, 2.2, .35, CL],
            [0, L + .6, -2.9, .7, .7, 1.2, A], [0, L - 2.6, -3.5, .6, 3.4, .6, A], [0, L - 3.4, -3.5, 1.1, 1.1, 1.1, '#111111']);
          if (king) b.push([4.5, L + 5, 0, 2.8, 1.7, 5.4, C.gold], [-4.5, L + 5, 0, 2.8, 1.7, 5.4, C.gold], [0, y + 5.6, 1.9, 5.6, .9, 1, C.gold], [0, y + 6.5, 2, 1, 1, .8, C.gold], [0, L + 3, 2.5, 2.2, 2.2, .2, C.gold]);
        },
        arm(a, side) { if (side < 0) a.push([0, -9.4, 2.4, .9, 16, .9, C.woodD], [0, 2.4, 2.4, 6.6, 3.8, .5, '#c9ccd4'], [0, 2.4, 2.4, 1.3, 3.8, 1, '#8a8f9c'], [3.1, 2.4, 2.4, .5, 3.8, .6, '#f4f4ee'], [-3.1, 2.4, 2.4, .5, 3.8, .6, '#f4f4ee'], [0, 6.6, 2.4, .7, 1, .7, C.gold]); else if (king) a.push([0, -4.6, 0, 3.2, 1.4, 3.4, C.gold]); } });
    },
    // half horse, half archer
    centaur(s = .075) {
      const HB = '#8a5a34', HDk = '#5f3c20', SK = '#d9a982', HR = '#2a2019', BZ = '#d19a4a';
      const g = quadruped([[0, 4, -.6, 4.4, 4.2, 9.6, HB], [0, 4.4, -4.6, 4.6, 3.6, 1.8, HDk], [0, 3, -5.9, 1.2, 4.4, 1.2, HR], [0, 6.6, -5.6, 1.2, 1.2, 1.4, HR],
        [0, 8, 3, 4.2, 5, 2.8, SK], [0, 7.6, 3, 4.6, 1.1, 3.2, '#6b4423'], [0, 9.2, 4.42, 2.6, 2.4, .1, '#c08a66'], [1.3, 11.6, 3, 1.2, 1.4, 3, '#7a1c1c'], [0, 13, 3, 4.2, 4, 4, SK],
        [0, 16.4, 2.7, 4.6, 1, 4.6, HR], [0, 14.4, .9, 4.6, 2.8, .7, HR], [1.05, 14.9, 5.05, .8, .8, .15, '#111111'], [-1.05, 14.9, 5.05, .8, .8, .15, '#111111'], [0, 13.5, 5.05, 1.4, .35, .15, '#7a3a30'], [0, 16.2, 2.8, 4.8, .5, 4.8, BZ],
        [-.9, 9.6, 1.2, 1.5, 4.4, 1.3, '#7a1c1c'], [-.9, 14, 1.2, .3, 1.4, .3, '#f4f4ee'], [-.4, 14, 1.3, .3, 1.1, .3, '#f4f4ee'],
        [2.8, 10, 3.8, 1.2, 3, 1.4, SK], [2.8, 10, 5.2, 1.1, 1.1, 2.2, SK], [3, 7.4, 6.6, .45, 8, .45, '#6b4423'], [3, 7.2, 6, .45, .6, 1, '#6b4423'], [3, 15, 6, .45, .6, 1, '#6b4423'], [3, 7.6, 5.7, .12, 7.6, .12, '#f4f4ee'],
        [-2.8, 9.2, 3, 1.2, 3.8, 1.2, SK], [-2.8, 9, 3.6, 1, 1, 1.6, SK]], [[0, -4, 0, 1.3, 4, 1.3, HDk], [0, -4, 0, 1.5, .9, 1.5, '#1c1612']], 1.5, 4, 3.3, s);
      g.H = 17.6 * s; return g;
    },
    // Medusa: snakes for hair and a look that turns towers to stone
    gorgon(s = .06) {
      const SK = '#9cc98a', DR = '#2f7a5a', DD = '#235c44', SN = '#3fae4a', SL = '#6fd06a';
      return humanoid({ s, skin: SK, shirt: DR, pants: DD, shoes: DD, sleeve: DR, hand: SK, L: 1.4, TH: 7, TW: 6.2,
        body(b, L, y) {
          b.push([0, .2, 0, 7.4, 3, 4.8, DD], [0, L + 3, 1.75, 6.4, .8, .2, C.gold], [0, L + 5.6, 1.75, 3, .7, .2, C.gold], [0, L + 4.8, 1.8, 1, 1, .2, '#e23d3d'],
            [1.6, y + 2.6, 3.05, 1.5, 1.1, .2, '#ffe14a'], [-1.6, y + 2.6, 3.05, 1.5, 1.1, .2, '#ffe14a'], [1.6, y + 2.6, 3.12, .35, 1.1, .2, '#111111'], [-1.6, y + 2.6, 3.12, .35, 1.1, .2, '#111111'],
            [0, y + .7, 3.05, 2.4, .5, .2, '#5a1a2a'], [.8, y + .2, 3.1, .35, .6, .2, '#ffffff'], [-.8, y + .2, 3.1, .35, .6, .2, '#ffffff'],
            [2.4, y + 6, 1.6, 1, 2.4, 1, SN], [2.4, y + 8.4, 2.2, 1.1, .9, 1.7, SL], [-2.4, y + 6, 1.4, 1, 1.6, 1, SN], [-2.4, y + 7.6, 2, 1.1, .9, 1.7, SL],
            [0, y + 6, -.6, 1.1, 3.2, 1.1, SN], [0, y + 9.2, 0, 1.2, .9, 1.8, SL], [2, y + 6, -2, 1, 1.8, 1, SL], [-2, y + 6, -2, 1, 2.6, 1, SN], [-2, y + 8.6, -1.5, 1.1, .9, 1.6, SL],
            [4, y + 3.6, .2, 1.6, 1, 1, SN], [5, y + 3.6, 1, 1, .9, 1.8, SL], [-4, y + 4.4, -.4, 1.6, 1, 1, SN], [-5, y + 4.4, .4, 1, .9, 1.8, SL], [4, y + 1.2, -1.4, 1.4, 1, 1, SL], [-4, y + 1.6, -1.8, 1.4, 1, 1, SL],
            [2.4, y + 8.7, 3.1, .25, .2, .5, '#e23d3d'], [0, y + 9.5, .95, .25, .2, .5, '#e23d3d'], [5, y + 3.9, 1.95, .25, .2, .5, '#e23d3d']);
        } });
    },
    // three heads on one body; when it falls, each head goes on as a snake
    hydra(s = .1) {
      const A = '#2f8f6a', D = '#1f6a4c', B = '#bfe08a', Y = '#ffe14a';
      const head = (x, y, z) => [[x, y, z, 2.8, 2.3, 4.2, A], [x, y - .5, z + .5, 2.4, .6, 3.6, B], [x + .95, y + 1.5, z + 1.6, .6, .6, .25, Y], [x - .95, y + 1.5, z + 1.6, .6, .6, .25, Y], [x + .8, y - .5, z + 2.2, .35, .6, .3, '#ffffff'], [x - .8, y - .5, z + 2.2, .35, .6, .3, '#ffffff'], [x, y + 2.3, z - .8, .7, .8, 1.6, D]];
      const body = [[0, 3, -1, 6.4, 4.4, 9, A], [0, 2.6, -1, 5.4, .6, 8.2, B], [0, 3.4, -7, 3.2, 2.6, 4, A], [0, 3.6, -10, 1.9, 1.7, 3, A], [0, 3.8, -12, 1, 1, 1.6, D],
        [0, 6, 3.6, 2, 6, 2, A], [3, 5, 3.2, 1.9, 3.2, 1.9, A], [4.2, 7.6, 4, 1.9, 3, 1.9, A], [-3, 5, 3.2, 1.9, 2.6, 1.9, A], [-4.2, 7, 4.2, 1.9, 2.4, 1.9, A]]
        .concat(head(0, 11.4, 5), head(4.4, 10, 5.4), head(-4.4, 8.8, 5.6));
      for (let k = 0; k < 5; k++) body.push([0, 7.4, 2 - k * 2.2, .8, 1.1 - k * .1, 1.1, D]);
      const g = quadruped(body, [[0, -3, 0, 2, 3, 2.2, D], [0, -3, .9, 2.2, .6, .8, '#efe6cf']], 2.7, 3, 3.6, s);
      g.H = 14 * s; return g;
    },
    serpent(s = .055) {
      const A = '#2f8f6a', D = '#1f6a4c', B = '#bfe08a', g = new T.Group();
      g.add(g.body = mesh([[0, 0, 0, 5.4, 1.6, 5.4, A], [0, 1.6, -.2, 3.8, 1.4, 3.8, D], [0, 3, .8, 1.7, 3, 1.7, A], [0, 5.4, 1.7, 2.4, 1.7, 3.2, A], [0, 5, 2.1, 2, .5, 2.6, B],
        [.85, 6.4, 3.1, .5, .5, .25, '#ffe14a'], [-.85, 6.4, 3.1, .5, .5, .25, '#ffe14a'], [0, 5.5, 3.6, .4, .2, 1.3, '#e23d3d'], [2.4, 0, -2.6, 1.4, 1, 1.6, D]], s));
      g.kind = 'slime'; g.H = 7.4 * s; return g;
    },

    /* ----- Bolivia: the traffic of La Paz and Cochabamba ----- */
    // four wheels that spin under any of the vehicles
    wheels(g, s, list, r = 2.6) { g.wheels = []; for (const [x, z] of list) { const w = mesh([[0, -r / 2, 0, 1.1, r, r, '#22242b'], [0, -.5, 0, 1.3, 1, 1, '#c9ccd4']], s); w.position.set(x * s, r / 2 * s, z * s); g.add(w); g.wheels.push(w); } },
    // a shared taxi with its route board and little flags
    trufi(col = '#f4f4ee', band = '#2f9a5a', s = .068) {
      const GL = '#bfe6ff', g = new T.Group();
      g.add(g.body = mesh([[0, 1.2, 0, 5.6, 2.4, 11.4, col], [0, 3.6, -1, 5.2, 2.5, 7, col], [0, 2.6, 0, 5.7, .6, 11.5, band], [0, 3.8, 2.56, 4.6, 2, .1, GL], [0, 3.8, -4.56, 4.6, 1.8, .1, GL],
        [2.62, 3.9, .6, .1, 1.7, 3, GL], [-2.62, 3.9, .6, .1, 1.7, 3, GL], [2.62, 3.9, -2.7, .1, 1.7, 2.6, GL], [-2.62, 3.9, -2.7, .1, 1.7, 2.6, GL],
        [1.9, 2, 5.72, 1.1, .8, .1, '#ffe14a'], [-1.9, 2, 5.72, 1.1, .8, .1, '#ffe14a'], [0, 1.9, 5.72, 2, .9, .1, '#2a2d36'], [0, 1, 5.8, 5.8, .7, .4, '#c9ccd4'], [0, 1, -5.8, 5.8, .7, .4, '#c9ccd4'],
        [1.9, 2.2, -5.72, 1, .7, .1, '#e23d3d'], [-1.9, 2.2, -5.72, 1, .7, .1, '#e23d3d'],
        [0, 6.1, 1.6, 3.8, 1.3, .6, '#ffffff'], [0, 6.4, 1.92, 3.2, .7, .05, band], [0, 6.1, 1.6, 4, .3, .7, '#2a2d36'],
        [2.2, 6.1, -1, .2, 2.4, .2, '#c9ccd4'], [2.2, 7.7, -1.7, .1, .8, 1.3, '#e23d3d'], [-2.2, 6.1, -1, .2, 2.4, .2, '#c9ccd4'], [-2.2, 7.7, -1.7, .1, .8, 1.3, '#ffd23d'],
        [-1.2, 4, 1.4, 1.6, 1.6, 1.4, '#e0b48f'], [-1.2, 5.3, 1.3, 1.7, .5, 1.6, '#2a2019']], s));
      ENEMY.wheels(g, s, [[2.9, 3.6], [-2.9, 3.6], [2.9, -3.6], [-2.9, -3.6]]);
      g.kind = 'ram'; g.H = 8.6 * s; return g;
    },
    // a minibus with bundles on the roof and the helper leaning out to shout the route
    minibus(col = '#f4f4ee', band = '#3b6fd9', s = .074) {
      const GL = '#bfe6ff', g = new T.Group();
      g.add(g.body = mesh([[0, 1.2, 0, 5.8, 5.6, 11.6, col], [0, 2.8, 0, 5.9, .9, 11.7, band], [0, 3.9, 0, 5.9, .25, 11.7, '#ffd23d'], [0, 4.4, 5.82, 5, 2, .1, GL], [0, 4.4, -5.82, 4.6, 1.8, .1, GL],
        [2.92, 4.5, 2.6, .1, 1.7, 2.4, GL], [2.92, 4.5, -.4, .1, 1.7, 2.4, GL], [2.92, 4.5, -3.4, .1, 1.7, 2.4, GL], [-2.92, 4.5, 3, .1, 1.7, 2, GL], [-2.92, 4.5, -3.4, .1, 1.7, 2.4, GL], [-2.92, 1.4, -.2, .1, 5, 2.6, '#55575f'],
        [1.9, 2, 5.82, 1.1, .8, .1, '#ffe14a'], [-1.9, 2, 5.82, 1.1, .8, .1, '#ffe14a'], [0, 1.4, 5.82, 2.4, .5, .1, '#2a2d36'], [0, 1, 5.9, 6, .7, .4, '#c9ccd4'], [0, 1, -5.9, 6, .7, .4, '#c9ccd4'],
        [0, 6.8, -.6, 5, .3, 8, '#55575f'], [1, 7.1, -2.6, 2.6, 1.6, 2.6, '#e0389a'], [1, 7.6, -2.6, 2.7, .4, 2.7, '#ffd23d'], [-1.2, 7.1, .2, 2.2, 1.2, 3, '#8a6a48'], [.8, 7.1, 1.6, 1.8, 1.4, 1.8, '#3fae4a'],
        [0, 6.8, 4.6, 4.4, 1.1, .5, '#ffffff'], [0, 7.05, 4.88, 3.6, .6, .05, '#e23d3d'],
        [-3.6, 4.6, -.2, 1.5, 1.7, 1.6, '#e0b48f'], [-3.6, 5.9, -.2, 1.6, .5, 1.7, '#2a2019'], [-3.5, 2.6, -.2, 1.3, 2, 1.5, '#e8a020'], [-4.4, 4.2, .8, .7, .7, 1.6, '#e0b48f']], s));
      ENEMY.wheels(g, s, [[3, 3.8], [-3, 3.8], [3, -3.8], [-3, -3.8]]);
      g.kind = 'ram'; g.H = 9 * s; return g;
    },
    // the old city bus: a long nose, lots of chrome and a striped body that has seen everything
    micro(col = '#2f6fd9', band = '#ffd23d', s = .084) {
      const GL = '#bfe6ff', CH = '#d8dbe1', g = new T.Group(), b = [[0, 1.4, -1.4, 6.6, 6, 13, col], [0, 1.4, 6.4, 5.4, 3.4, 3, col], [0, 4.8, 6.2, 5, .3, 2.6, col], [0, 7.4, -1.4, 6.2, .5, 12.6, '#f4f4ee'],
        [0, 3.2, -1.4, 6.7, .7, 13.1, band], [0, 2.4, -1.4, 6.7, .35, 13.1, '#f4f4ee'], [0, 3.2, 6.4, 5.5, .7, 3.1, band],
        [0, 5, 5.12, 5.6, 2, .1, GL], [0, 5, -7.92, 5, 1.8, .1, GL], [0, 1.6, 7.92, 3, 2.2, .1, CH], [0, 1.9, 7.98, 2.6, .25, .1, '#2a2d36'], [0, 2.5, 7.98, 2.6, .25, .1, '#2a2d36'], [0, 3.1, 7.98, 2.6, .25, .1, '#2a2d36'],
        [2.1, 2.6, 7.95, 1.1, 1.1, .15, '#ffe14a'], [-2.1, 2.6, 7.95, 1.1, 1.1, .15, '#ffe14a'], [0, 1, 8.1, 6, .8, .5, CH], [0, 1, -8.1, 6.8, .8, .5, CH],
        [0, 7, 4.8, 4.6, 1.2, .6, '#ffffff'], [0, 7.3, 5.12, 3.8, .6, .05, '#e23d3d'], [3.6, 4.6, 5, .9, 1.4, .3, CH], [-3.6, 4.6, 5, .9, 1.4, .3, CH],
        [0, 7.9, -2.6, 5.4, .3, 8, '#55575f'], [-1.2, 8.2, -3, 2.4, 1.4, 2.6, '#8a6a48'], [1.2, 8.2, -.6, 2.2, 1.2, 2.2, '#e0389a'], [1.2, 8.6, -.6, 2.3, .35, 2.3, '#3fae4a'], [0, 8.2, -5.4, 2, 1, 1.6, '#3b6fd9']];
      for (let k = 0; k < 5; k++) b.push([3.32, 5.1, 3.4 - k * 2.5, .1, 1.7, 1.9, GL], [-3.32, 5.1, 3.4 - k * 2.5, .1, 1.7, 1.9, GL]);
      g.add(g.body = mesh(b, s));
      ENEMY.wheels(g, s, [[3.2, 5.6], [-3.2, 5.6], [3.2, -5], [-3.2, -5]], 3);
      g.kind = 'ram'; g.H = 9.6 * s; return g;
    },
    // the long-distance coach between the two cities
    flota(s = .09) {
      const GL = '#9fd0f0', W = '#f4f4ee', g = new T.Group(), b = [[0, 1.4, 0, 6.6, 7.4, 17, W], [0, 1.4, 0, 6.7, 2, 17.1, '#c0392b'], [0, 3.4, 0, 6.7, .5, 17.1, '#ffd23d'], [0, 3.9, 0, 6.7, .5, 17.1, '#2f9a5a'],
        [0, 5.2, 8.52, 5.8, 3.2, .1, GL], [0, 5.6, -8.52, 5, 2, .1, GL], [2.3, 2.2, 8.52, 1.2, .8, .1, '#ffe14a'], [-2.3, 2.2, 8.52, 1.2, .8, .1, '#ffe14a'], [0, 1, 8.6, 6.8, .8, .4, '#55575f'], [0, 1, -8.6, 6.8, .8, .4, '#55575f'],
        [0, 8.8, 0, 6, .4, 16, '#d8dbe1'], [0, 8.8, 6.6, 4, 1.2, 1.6, '#d8dbe1'], [3.9, 6, 8, .8, 1.6, .3, '#2a2d36'], [-3.9, 6, 8, .8, 1.6, .3, '#2a2d36'], [3.32, 1.6, 5.6, .1, 5.4, 2.2, '#c9ccd4']];
      for (let k = 0; k < 6; k++) b.push([3.32, 5.4, 2.8 - k * 2.2, .1, 2, 1.8, GL], [-3.32, 5.4, 5 - k * 2.2, .1, 2, 1.8, GL]);
      g.add(g.body = mesh(b, s));
      ENEMY.wheels(g, s, [[3.2, 5.8], [-3.2, 5.8], [3.2, -4.4], [-3.2, -4.4], [3.2, -6.8], [-3.2, -6.8]], 2.8);
      g.kind = 'ram'; g.H = 9.6 * s; return g;
    },
    // a truck: the dump truck unloads stones on the towers, the cargo one comes with the national blockade
    truck(dump, s = .1) {
      const CB = dump ? '#e8a020' : '#c0392b', CD = dump ? '#b9781a' : '#8e2a20', GL = '#bfe6ff', g = new T.Group();
      const b = [[0, 1.6, 5.4, 6.2, 5, 4, CB], [0, 1.6, 7.9, 6, 2.6, 1.2, CD], [0, 4.4, 7.42, 5.2, 1.9, .1, GL], [3.12, 4.5, 5.6, .1, 1.6, 2.4, GL], [-3.12, 4.5, 5.6, .1, 1.6, 2.4, GL], [0, 6.6, 5.4, 5.8, .4, 3.6, CD],
        [2.2, 2.2, 8.52, 1.1, .9, .1, '#ffe14a'], [-2.2, 2.2, 8.52, 1.1, .9, .1, '#ffe14a'], [0, 2, 8.52, 2.2, 1.2, .1, '#2a2d36'], [0, 1, 8.7, 6.4, .9, .5, '#55575f'], [0, 1.2, -1.6, 5, 1, 12, '#2a2d36'],
        [3.5, 5.8, 3.2, .5, 4.4, .5, '#8a8f9c'], [3.5, 10.2, 3.2, .7, .5, .7, '#3a3d46']];
      if (dump) b.push([0, 2.2, -2.2, 6.8, .6, 10.4, '#6b7280'], [3.2, 2.8, -2.2, .5, 3.4, 10.4, '#6b7280'], [-3.2, 2.8, -2.2, .5, 3.4, 10.4, '#6b7280'], [0, 2.8, 2.8, 6.8, 4.2, .5, '#6b7280'], [0, 2.8, -7.2, 6.8, 2.6, .5, '#55575f'], [0, 6.9, 3.4, 6.4, .4, 1.6, '#6b7280'],
        [0, 2.8, -2.2, 5.8, 3, 9.4, '#8a8f9c'], [1.2, 5.8, -1, 2.6, 1.4, 2.6, '#a3a7b3'], [-1.4, 5.8, -3.6, 2.4, 1.2, 2.4, '#767a88'], [-.8, 5.8, .8, 2, 1, 2, '#9da1ad'], [1.4, 5.8, -5, 2, .9, 2, '#b9bdc8']);
      else b.push([0, 2.2, -2.4, 6.8, 6.4, 10.8, '#3b6fd9'], [0, 8.6, -2.4, 6.2, .5, 10.2, '#2f5cc0'], [0, 2.2, -2.4, 6.9, .5, 10.9, '#8a6a48'], [3.42, 4, 1, .1, 4.6, .3, '#f1e3c2'], [3.42, 4, -2.4, .1, 4.6, .3, '#f1e3c2'], [3.42, 4, -5.8, .1, 4.6, .3, '#f1e3c2'],
        [-3.42, 4, 1, .1, 4.6, .3, '#f1e3c2'], [-3.42, 4, -2.4, .1, 4.6, .3, '#f1e3c2'], [-3.42, 4, -5.8, .1, 4.6, .3, '#f1e3c2'], [0, 6.2, -7.82, 3.6, 1.2, .1, '#ffffff'], [0, 6.5, -7.86, 3, .5, .1, '#e23d3d']);
      g.add(g.body = mesh(b, s));
      ENEMY.wheels(g, s, [[3.2, 5.8], [-3.2, 5.8], [3.2, -3], [-3.2, -3], [3.2, -5.8], [-3.2, -5.8]], 3);
      g.kind = 'ram'; g.H = (dump ? 8 : 9.4) * s; return g;
    },
    // a llama with its woven blanket and ear tassels
    llama(s = .062) {
      const W = '#f1e8d8', D = '#d8cdb6';
      const g = quadruped([[0, 4.6, 0, 3.8, 3.6, 7, W], [0, 7, 3, 2.2, 5, 2.2, W], [0, 11.4, 3.5, 2.4, 2.2, 3.4, W], [0, 11.3, 5.5, 1.6, 1.4, 1, D], [0, 11.5, 6.02, .8, .4, .1, '#3a2a22'],
        [.8, 13.6, 2.8, .6, 1.6, .6, W], [-.8, 13.6, 2.8, .6, 1.6, .6, W], [.8, 15, 2.8, .7, .7, .7, '#e0389a'], [-.8, 15, 2.8, .7, .7, .7, '#3fae4a'],
        [1.22, 12.6, 4.6, .12, .6, .6, '#111111'], [-1.22, 12.6, 4.6, .12, .6, .6, '#111111'], [0, 13.6, 3.4, 2, .7, 2, D],
        [0, 8.2, -.2, 4.2, .5, 4.8, '#e0389a'], [0, 8.25, -1.6, 4.3, .5, .8, '#ffd23d'], [0, 8.25, .2, 4.3, .5, .8, '#3fae4a'], [0, 8.25, 1.6, 4.3, .5, .6, '#3b6fd9'], [2.1, 6.4, -.2, .2, 1.9, 4.8, '#e0389a'], [-2.1, 6.4, -.2, .2, 1.9, 4.8, '#e0389a'],
        [0, 7, -3.9, 1.3, 1.5, 1, W]], [[0, -4.6, 0, 1.1, 4.6, 1.1, D], [0, -4.6, 0, 1.3, .8, 1.3, '#3a2a22']], 1.2, 4.6, 2.5, s);
      g.H = 15.8 * s; return g;
    },
    // a stone of the blockade, with a face and a bad mood
    piedra(s = .068) {
      const g = new T.Group();
      g.add(g.body = mesh([[0, 0, 0, 5.6, 3.6, 4.8, '#8a8f9c'], [.9, 3.6, .2, 3.2, 1.4, 2.6, '#a3a7b3'], [-2.2, 0, 1.8, 2, 1.6, 1.8, '#6f7380'], [2.2, 0, -1.6, 1.8, 2, 1.8, '#767a88'],
        [1.3, 1.9, 2.42, 1.1, 1.1, .15, '#ffffff'], [-1.3, 1.9, 2.42, 1.1, 1.1, .15, '#ffffff'], [1.3, 2, 2.5, .5, .6, .1, '#111111'], [-1.3, 2, 2.5, .5, .6, .1, '#111111'],
        [1.4, 3.05, 2.46, 1.5, .35, .15, '#3a3d46'], [-1.4, 3.05, 2.46, 1.5, .35, .15, '#3a3d46'], [0, .7, 2.42, 1.8, .4, .15, '#3a3d46']], s));
      g.kind = 'slime'; g.H = 5.2 * s; return g;
    }
  };

  /* ---------- towers ---------- */
  function ringOf(b, y, r, w, h, col) { for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.push([sx * r, y, sz * r, w, h, w, col]); }
  const TOWER = {
    archer(lv) {
      const g = new T.Group(), s = 0.113, h = 8 + lv, b = [[0, 0, 0, 8, 2, 8, C.stD], [0, 2, 0, 6, h, 6, C.st], [0, 2 + h, 0, 8.4, 1.4, 8.4, C.wood]];
      for (const [x, y, f] of [[1.4, 4, 1], [-1.2, 7, 1], [1, 6, -1], [-1.6, 3.4, -1]]) b.push([x, y, f * 3.05, 2, 1, 0.2, C.stL], [f * 3.05, y + 1, x, 0.2, 1, 2, C.stD]);
      b.push([0, 5, 3.05, 1, 2.2, 0.2, '#2b2f45']);
      ringOf(b, 3.4 + h, 3.5, 1.4, 1.3, C.stL);
      if (lv >= 2) { ringOf(b, 3.4 + h, 3.5, 0.7, 5.2, C.woodD); b.push([0, 8.4 + h, 0, 10, 1, 10, C.red], [0, 9.4 + h, 0, 7, 1, 7, C.redD], [0, 10.4 + h, 0, 4, 1, 4, C.red]); }
      if (lv >= 3) b.push([0, 11.4 + h, 0, 1.4, 1.4, 1.4, C.gold], [0, 12.8 + h, 0, 0.3, 3, 0.3, C.woodD], [0, 14.2 + h, 0.9, 0.2, 1.4, 1.8, C.gold], [0, 2 + h, 4.25, 4, 1.4, 0.2, C.gold]);
      g.add(mesh(b, s));
      const head = new T.Group(); head.position.y = (3.4 + h) * s;
      head.add(mesh([[0, 0, 0, 2.6, 3, 2, '#2e7d32'], [0, 3, 0, 2.6, 2.4, 2.4, '#dba878'], [0, 4.6, -0.3, 3, 1.1, 3, '#256428'], [0, 3, -1.3, 3, 2.4, 0.5, '#256428'], [0, 0.4, 1.8, 0.4, 4.4, 0.4, C.woodD], [0, 2.4, 1.4, 0.3, 0.3, 1.6, C.wood]], s));
      g.add(head); g.head = head; g.top = (5 + h) * s; return g;
    },
    cannon(lv) {
      const g = new T.Group(), s = 0.113, b = [[0, 0, 0, 8.6, 2, 8.6, C.stD], [0, 2, 0, 7.4, 3 + lv, 7.4, C.st], [0, 5 + lv, 0, 8.4, 1.2, 8.4, C.stD]];
      ringOf(b, 6.2 + lv, 3.6, 1.3, 1, C.st);
      for (const f of [1, -1]) b.push([0, 3, f * 3.75, 2.4, 1.4, 0.2, C.stL], [f * 3.75, 2.6, 0, 0.2, 1.4, 2.4, C.stL]);
      if (lv >= 3) ringOf(b, 7.2 + lv, 3.6, 0.9, 0.5, C.gold);
      g.add(mesh(b, s));
      const head = new T.Group(); head.position.y = (6.2 + lv) * s;
      const hb = [[0, 0, 0, 4.4, 1.6, 4.4, C.woodD], [0, 1.6, 0, 3, 1.2, 3, C.wood]], w = 2.6 + lv * 0.4;
      if (lv < 3) hb.push([0, 1.8, 2, w, w, 7.5, '#2a2d36'], [0, 1.6, 5.6, w + 0.5, w + 0.5, 1, lv >= 2 ? C.gold : '#4a4e5a'], [0, 1.6, -1.4, w + 0.5, w + 0.5, 1, '#4a4e5a']);
      else for (const x of [-1.9, 1.9]) hb.push([x, 1.8, 2, 3, 3, 8, '#2a2d36'], [x, 1.6, 5.8, 3.5, 3.5, 1, C.gold], [x, 1.6, -1.4, 3.5, 3.5, 1, C.gold]);
      head.add(mesh(hb, s)); g.add(head); g.head = head; g.top = (8.6 + lv) * s; return g;
    },
    frost(lv) {
      const g = new T.Group(), s = 0.113, h = 5 + lv, b = [[0, 0, 0, 8, 2, 8, C.stD], [0, 2, 0, 6, 2, 6, '#dff4ff'], [0, 4, 0, 4, h, 4, C.iceD], [0, 4 + h, 0, 6, 1, 6, '#dff4ff']];
      ringOf(b, 2, 3.2, 1.4, 2.6 + lv, C.ice); ringOf(b, 4 + h, 2.6, 0.9, 1.6, '#fff');
      if (lv >= 3) ringOf(b, 0, 4, 1, 1.4, C.gold);
      g.add(mesh(b, s));
      const head = new T.Group(); head.position.y = (7 + h) * s;
      const hb = [[0, 0, 0, 2, 5, 2, C.ice], [0, 1, 0, 3.4, 3, 3.4, '#c8f1ff'], [0, 1.8, 0, 4.4, 1.4, 1.6, C.iceD], [0, 1.8, 0, 1.6, 1.4, 4.4, C.iceD]];
      if (lv >= 2) hb.push([3.4, 1.4, 0, 1, 2.2, 1, '#fff'], [-3.4, 1.4, 0, 1, 2.2, 1, '#fff']);
      if (lv >= 3) hb.push([0, 1.4, 3.4, 1, 2.2, 1, '#fff'], [0, 1.4, -3.4, 1, 2.2, 1, '#fff'], [0, 5, 0, 1, 1.4, 1, C.gold]);
      head.add(mesh(hb, s)); g.add(head); g.head = head; g.spin = true; g.top = (9 + h) * s; return g;
    },
    tesla(lv) {
      const g = new T.Group(), s = 0.113, h = 7 + lv, b = [[0, 0, 0, 8, 2, 8, C.stD], [0, 2, 0, 5.6, h, 5.6, '#8c7bb8'], [0, 2 + h, 0, 7.4, 1, 7.4, C.purpleD],
        [0, 3 + h, 0, 6.4, 1.6, 6.4, C.purple], [0, 4.6 + h, 0, 4.8, 1.6, 4.8, C.purpleD], [0, 6.2 + h, 0, 3.2, 1.6, 3.2, C.purple], [0, 7.8 + h, 0, 1.6, 1.6, 1.6, C.purpleD], [0, 9.4 + h, 0, 0.5, 1.6, 0.5, C.gold]];
      for (const f of [1, -1]) b.push([0, 5, f * 2.85, 1.2, 2.4, 0.2, '#ffe36e'], [f * 2.85, 6 + lv, 0, 0.2, 2, 1.2, '#ffe36e']);
      b.push([0, 0, 3.6, 2, 3.4, 1, C.woodD]);
      if (lv >= 2) ringOf(b, 2 + h, 3.4, 0.8, 3, C.gold);
      if (lv >= 3) b.push([0, 4 + h, 3.3, 2.4, 0.5, 0.2, C.gold], [0, 4 + h, -3.3, 2.4, 0.5, 0.2, C.gold], [3.3, 4 + h, 0, 0.2, 0.5, 2.4, C.gold], [-3.3, 4 + h, 0, 0.2, 0.5, 2.4, C.gold]);
      g.add(mesh(b, s));
      const orb = new T.Mesh(new T.BoxGeometry(0.22 + lv * 0.03, 0.22 + lv * 0.03, 0.22 + lv * 0.03), new T.MeshBasicMaterial({ color: 0xfff27a }));
      orb.position.y = (11.6 + h) * s; g.add(orb); g.head = orb; g.spin = true; g.top = (11.6 + h) * s; return g;
    },
    ballista(lv) {
      const g = new T.Group(), s = 0.113, b = [[0, 0, 0, 8, 1.6, 8, C.stD], [0, 1.6, 0, 6.6, 2 + lv * 0.8, 6.6, C.wood], [0, 3.6 + lv * 0.8, 0, 7.6, 1, 7.6, C.woodD]];
      ringOf(b, 0, 3.6, 1.2, 4.6 + lv * 0.8, C.woodD);
      if (lv >= 2) ringOf(b, 4.6 + lv * 0.8, 3.6, 1.2, 0.8, C.steel);
      if (lv >= 3) ringOf(b, 5.4 + lv * 0.8, 3.6, 0.8, 0.6, C.gold);
      g.add(mesh(b, s));
      const head = new T.Group(); head.position.y = (4.6 + lv * 0.8) * s;
      const hb = [[0, 0, 0, 2, 2, 2, C.woodD], [0, 2, 0.6, 1.6, 1.4, 10, C.wood], [0, 2.2, 4.4, 11 + lv, 1, 1, C.woodD], [5.2 + lv * 0.5, 2.2, 3.4, 1, 1, 2.4, C.woodD], [-5.2 - lv * 0.5, 2.2, 3.4, 1, 1, 2.4, C.woodD], [0, 3.4, 1.6, 0.5, 0.5, 9, C.steel], [0, 3.2, 6.2, 1.1, 0.9, 1.4, lv >= 3 ? C.gold : C.stL]];
      if (lv >= 2) hb.push([0, 1.6, -3.6, 2.4, 2.2, 1.4, C.steelD]);
      head.add(mesh(hb, s)); g.add(head); g.head = head; g.top = (8 + lv * 0.8) * s; return g;
    },
    mine(lv) {
      const g = new T.Group(), s = 0.113, b = [[0, 0, -1, 8, 5, 6, C.st], [0, 5, -1, 6.4, 1.6, 4.6, C.stD], [0, 6.6, -1, 4, 1, 3, C.st], [0, 0, 2.05, 3.4, 3.6, 0.2, '#1d1a22'], [-2, 0, 2.3, 0.7, 4, 0.7, C.woodD], [2, 0, 2.3, 0.7, 4, 0.7, C.woodD], [0, 4, 2.3, 5.2, 0.8, 0.7, C.wood],
        [0, 0, 3.4, 2.6, 0.2, 2, C.woodD], [2.8, 0, 3.4, 2.4, 1.6, 2, C.wood], [2.8, 1.6, 3.4, 1.8, 0.8, 1.4, C.gold], [-3, 0, 3.2, 1.6, 1.2, 1.6, C.gold], [-3.4, 1.2, 3, 0.9, 0.7, 0.9, '#ffe36e'], [3, 5.2, -2.6, 1.2, 1, 1.2, C.gold], [-2.6, 4.2, 2.1, 1, 1, 0.3, C.gold]];
      if (lv >= 2) b.push([-3.6, 0, 1.4, 1.6, 2, 1.6, C.gold], [1.2, 0, 3.8, 1.2, 1, 1.2, '#ffe36e'], [-1, 6.4, 1, 1.4, 1.2, 1.4, C.gold], [3.6, 3, 2.1, 1, 1.2, 0.3, C.gold]);
      if (lv >= 3) b.push([0, 7.6, -1, 2.4, 2, 2.4, C.gold], [0, 9.6, -1, 1.2, 1.2, 1.2, '#ffe36e'], [-3.8, 2, 0, 1.2, 1.6, 1.2, '#ffe36e'], [3.8, 0, 1, 1.4, 2.4, 1.4, C.gold], [0, 0, -1, 8.6, 0.6, 6.6, C.goldD]);
      g.add(mesh(b, s)); g.top = 0.9 + lv * 0.1; return g;
    }
  };

  const tent = (c1, c2) => [[0, 0, 0, 4.4, .2, 5.4, '#5a4a3a'], [0, 0, 0, 4, 1.6, 5, c1], [0, 1.6, 0, 3, 1.2, 5, c1], [0, 2.8, 0, 2, 1, 5, c2], [0, 3.8, 0, 1, .8, 5, c2], [0, 0, 2.55, 1.2, 1.6, .1, '#1a1414'], [0, 4.6, 0, .3, 1.6, .3, C.woodD], [0, 5.6, .6, .15, .8, 1.2, '#8a1c1c']];
  const catapult = () => [[0, .6, 0, 4, .8, 6, C.wood], [1.6, 1.4, 0, .5, 3, .5, C.woodD], [-1.6, 1.4, 0, .5, 3, .5, C.woodD], [0, 4, 0, 3.8, .5, .5, C.woodD], [0, 1.4, -2, .6, 5.4, .6, C.woodD], [0, 6.6, -2, 1.6, .8, 1.6, C.wood], [0, 7.2, -2, 1, .6, 1, '#55575f'],
    [2.2, 0, 2, .6, 1.6, 1.6, '#3b2a18'], [-2.2, 0, 2, .6, 1.6, 1.6, '#3b2a18'], [2.2, 0, -2, .6, 1.6, 1.6, '#3b2a18'], [-2.2, 0, -2, .6, 1.6, 1.6, '#3b2a18']];
  const banner = (c, e) => [[0, 0, 0, .4, 7, .4, C.woodD], [0, 6.6, 0, 2.4, .3, .3, C.woodD], [0, 3.4, .3, 2.2, 3.2, .15, c], [0, 4.4, .4, .8, .8, .1, e], [0, 3.1, .3, .6, .4, .15, c]];
  const ruin = () => [[0, 0, 0, 5, 1.6, 1, C.st], [-1.2, 1.6, 0, 2.4, 1.2, 1, C.stL], [-1.8, 2.8, 0, 1, .8, 1, C.st], [1.8, 1.6, 0, 1.2, .6, 1, C.stD], [2.6, 0, 1, 1, .6, 1, C.stD]];
  const cart = () => [[0, 1, 0, 3, .4, 5, C.wood], [1.4, 1.4, 0, .3, 1, 5, C.woodD], [-1.4, 1.4, 0, .3, 1, 5, C.woodD], [1.7, 0, 1.2, .4, 1.8, 1.8, '#3b2a18'], [-1.7, -.6, -1.2, .4, 1.8, 1.8, '#3b2a18'], [0, .9, 3.6, .3, .3, 3, C.woodD], [.6, 1.4, -1, 1.2, 1, 1.2, '#e8c24a']];
  // A walled fortress city with its gate to the west (-x), in quarter-tile units.
  function fortress() {
    const WL = '#ddd5c4', WD = '#bdb3a0', WT = '#cfc6b3', RF = '#2f5a8a', RD = '#244a73', GD = '#e0b040', b = [];
    b.push([0, 0, 0, 27, .3, 31, '#a9a391']);
    const wall = (x, z, w, d) => { b.push([x, 0, z, w, 8, d, WL], [x, 8, z, w + .4, .6, d + .4, WD]); const n = Math.max(w, d) / 2; for (let k = 0; k < n; k += 2) b.push(w > d ? [x - w / 2 + 1 + k * 2, 8.6, z, 1.2, 1.1, d + .4, WT] : [x, 8.6, z - d / 2 + 1 + k * 2, w + .4, 1.1, 1.2, WT]); };
    wall(-12.5, -10, 2, 11); wall(-12.5, 10, 2, 11); wall(12.5, 0, 2, 31); wall(0, -14.5, 25, 2); wall(0, 14.5, 25, 2);
    b.push([-12.5, 6.4, 0, 2, 1.8, 9, WL], [-12.5, 8.2, 0, 2.4, .6, 9.4, WD], [-13.55, 0, 0, .2, 6.4, 8, '#2a2230'], [-12.5, 5.8, 0, 2.2, .6, 8.4, '#5a5f6e']);
    for (const z of [-3, -1.5, 0, 1.5, 3]) b.push([-13.6, 5.2, z, .25, .9, .3, '#5a5f6e']);
    const tower = (x, z, h, r) => { b.push([x, 0, z, r, h, r, WL], [x, h, z, r + .8, .8, r + .8, WD]); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.push([x + sx * (r / 2), h + .8, z + sz * (r / 2), 1, 1.1, 1, WT]); b.push([x, h + .8, z, r - .6, 1.4, r - .6, RF], [x, h + 2.2, z, r - 2, 1.4, r - 2, RD], [x, h + 3.6, z, 1.4, 1.4, 1.4, RF], [x, h + 5, z, .3, 2, .3, C.woodD], [x, h + 6.2, z + .7, .15, 1, 1.4, GD]); b.push([x - r / 2 - .05, h * .55, z, .2, 1.6, .9, '#2b2f45']); };
    tower(-12.5, -5.6, 11, 4.4); tower(-12.5, 5.6, 11, 4.4); tower(-12.5, -14.5, 10, 4); tower(-12.5, 14.5, 10, 4); tower(12.5, -14.5, 10, 4); tower(12.5, 14.5, 10, 4);
    for (const [x, z, w, d, h, r] of [[-6, -9, 4, 5, 4, 0], [-6, 9, 5, 4, 3.4, 1], [-1, -11, 4, 4, 5, 0], [-1, 11, 4, 4, 4.4, 1], [8, -10, 4, 5, 3.6, 1], [8, 10, 5, 4, 4.6, 0], [-7, -3.5, 3, 3, 2.6, 1], [-7, 3.5, 3, 3, 2.8, 0]]) b.push([x, 0, z, w, h, d, r ? '#e9e1cf' : '#d9cfba'], [x, h, z, w + .4, 1, d + .4, r ? RF : RD], [x, h + 1, z, w - 1, .8, d + .2, r ? RD : RF], [x - w / 2 - .05, h * .45, z, .1, 1, .8, '#ffd27a']);
    b.push([4, 0, 0, 10, 13, 10, WL], [4, 13, 0, 11, .8, 11, WD]);
    for (let k = -4; k <= 4; k += 2) b.push([4 + k, 13.8, -5.2, 1, 1, .8, WT], [4 + k, 13.8, 5.2, 1, 1, .8, WT], [-1.2, 13.8, k, .8, 1, 1, WT], [9.2, 13.8, k, .8, 1, 1, WT]);
    b.push([4, 13.8, 0, 7, 2, 7, GD], [4, 15.8, 0, 5.4, 1.8, 5.4, '#f0c850'], [4, 17.6, 0, 3.6, 1.6, 3.6, GD], [4, 19.2, 0, 1.8, 1.4, 1.8, '#f0c850'], [4, 20.6, 0, .4, 3, .4, GD], [4, 23.6, 0, 1, 1, 1, '#fff2b0']);
    for (const z of [-2.5, 0, 2.5]) b.push([-1.05, 7, z, .2, 2.4, 1.1, '#2b2f45'], [-1.05, 10.4, z, .2, 1.6, .9, '#2b2f45']);
    b.push([-1.1, 1.5, 0, .25, 9, 4, '#f4f1e8'], [-1.2, 5.4, 0, .2, 2, 2, GD], [-1.2, 5.9, 0, .2, 1, 3, GD], [-1.2, 4.9, 0, .2, .3, 1, GD]);
    for (const z of [-4.6, 4.6]) b.push([-14.2, 0, z, .4, 3.4, .4, C.woodD]);
    return b;
  }
  return { T, MAT, C, geo, mesh, put, withPal, humanoid, quadruped, hero, yorka, LOOKS, look, mixC, ENEMY, TOWER,
    M: { tent, catapult, banner, ruin, cart, fortress, tree, pine, deadTree, bush, rock, flower, mushroom, crystal, house, castle, windmill, windBlades, well, boat, barrel, hay, scarecrow, portal } };
})();
