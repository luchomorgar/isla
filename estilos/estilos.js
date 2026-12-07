'use strict';
/* Galería de estilos visuales: la misma islita y los mismos dos personajes, hechos en cada estilo. */
(() => {
  const T = THREE, PI = Math.PI, { mix, rnd, reseed, noise, rad } = KIT, $ = s => document.querySelector(s);
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

  /* ---------- medidas de la islita ---------- */
  const SR = 6.3, SK = 1.3, SW = .6, GR = 4.85, GK = .4, GC = [-.2, -.3], HX = -2.3, HZ = -2.1, SY = .3, GY = .75, HR = [2.45, 1.85, 1.3, .78];
  const PATH = new T.CatmullRomCurve3([[-3.4, 1.9], [-1.9, 3.0], [0, 2.6], [.5, 1.0], [1.9, 0], [3.4, .7], [2.9, 2.4]].map(p => new T.Vector3(p[0], 0, p[1]))).getSpacedPoints(9);
  const TYPES = ['green', 'blue', 'blue', 'blue', 'red', 'blue', 'purple', 'blue', 'red', 'gold'];
  const BASE = { sand: '#f3dba2', grass: '#7cc65a', grass2: '#5cae4b', rock: '#9b9088', snow: '#ffffff', trunk: '#8d5b3a', leaf: '#3fa35a', leaf2: '#5ec274', water: '#35a3e3', water2: '#7ad3f2', foam: '#ffffff', hut: '#f6e8cc', roof: '#dc5a41', door: '#7a4a2c', white: '#ffffff', blue: '#3b82f6', red: '#ef4d4d', green: '#2fbf6b', gold: '#f6b92e', purple: '#a35cf0', pebble: '#fff6e0', cloud: '#ffffff', die: '#ffffff', pip: '#23262f', boat: '#d9573f', nut: '#6b4423' };

  /* ---------- los estilos ---------- */
  let ramp, wood, env;
  const std = (c, o, p) => { const m = new T.MeshStandardMaterial(Object.assign({ color: c }, p)); if (o.op) { m.transparent = true; m.opacity = o.op; } return m; };
  const size = g => { g.computeBoundingSphere(); return g.boundingSphere.radius; };
  const STY = [
    {
      id: 'bloques', name: 'Bloques', tag: 'El estilo de Toros y Osos, pero con mejor luz y sombras.',
      good: ['Ya lo dominamos: es el más rápido de producir', 'Corre bien en cualquier celular'], hard: ['Se ve retro; cuesta que parezca de lujo', 'Caras con poca expresión'],
      kind: 'voxel', bg: '#aee0fb', water: 'sea', hill: 'vox', tree: 'ball', sun: ['#fff3dc', 2.3, [8, 14, 9]], hemi: ['#d6eeff', '#86a05e', 1.0],
      pal: {}, mat: (c, o) => std(c, o, { roughness: .95, envMapIntensity: .2 }), chars: () => who => PERS.vox(who)
    },
    {
      id: 'vinilo', name: 'Juguete de colección', tag: 'Figuras redondas de cabeza grande, con brillo de plástico. La isla parece una maqueta.',
      good: ['Se ve muy pro y tierno a la vez', 'Los personajes se reconocen al instante'], hard: ['Cada objeto nuevo toma más trabajo que en bloques', 'Sin boca: la emoción sale del cuerpo, no de la cara'],
      kind: 'smooth', seg: 30, round: .24, bev: .16, bg: '#f7e7dc', floor: '#f3dccd', tone: 1, water: 'disc', hill: 'mound', tree: 'ball', sun: ['#ffffff', 2.0, [8, 14, 9]], hemi: ['#ffffff', '#f0d8c8', .7],
      pal: { sand: '#f7d894', grass: '#7dd45c', grass2: '#58bd55', water: '#3db3ec', water2: '#93e0f7', leaf: '#4fb56c', leaf2: '#7fd08a', roof: '#f27b5c', rock: '#bdb4ae', trunk: '#a0694a' },
      mat: (c, o) => { const m = new T.MeshPhysicalMaterial({ color: c, roughness: o.gloss ? .1 : .42, clearcoat: .6, clearcoatRoughness: .3, envMapIntensity: .45 }); if (o.op) { m.transparent = true; m.opacity = o.op; } return m; },
      chars: K => who => PERS.round(K, who, { k: 1.15, head: .45, sy: .93, leg: .2, bh: .56, bw: .3, arm: .3, armR: .085, legR: .115, neck: 0, eye: 'bead', eyeY: -.08 })
    },
    {
      id: 'lowpoly', name: 'Low poly', tag: 'Formas de caras planas, como cristal tallado, con luz de atardecer.',
      good: ['Moderno y limpio', 'El más ligero: permite islas enormes'], hard: ['Personajes con menos detalle', 'Las caras casi no gesticulan'],
      kind: 'lowpoly', seg: 8, bg: '#ffc09a', tone: 1, water: 'facet', hill: 'peak', tree: 'cone', sun: ['#ffd9b0', 3.1, [-9, 9, 8]], hemi: ['#bcdcff', '#6a5a86', 1.0],
      pal: { sand: '#f4cd90', grass: '#74c47e', grass2: '#429c7a', rock: '#84769a', water: '#2f93a8', water2: '#56bcc2', leaf: '#2f9a7a', leaf2: '#59bb8c', roof: '#ea6c4c', hut: '#f8dfbc', cloud: '#fff0e4', snow: '#fff4ec' },
      mat: (c, o) => std(c, o, { roughness: .85, flatShading: true, envMapIntensity: .3 }), proc: g => KIT.wobble(g, Math.min(.09, size(g) * .09), 1.7, 3),
      chars: K => who => PERS.round(K, who, { k: 1, head: .37, sy: 1, leg: .46, bh: .62, bw: .25, arm: .46, armR: .075, legR: .1, neck: .03, eye: 'dot' })
    },
    {
      id: 'caricatura', name: 'Caricatura', tag: 'Colores planos y contorno negro, como dibujo animado en 3D.',
      good: ['El más expresivo: ojos, cejas y boca', 'Alegre; ideal para reacciones y minijuegos'], hard: ['El contorno pide cuidar cada modelo', 'Un poco más pesado que low poly'],
      kind: 'smooth', seg: 26, round: .22, bev: .14, bg: '#8fdcff', water: 'sea', hill: 'mound', tree: 'ball', sun: ['#ffffff', 2.4, [8, 14, 9]], hemi: ['#ffffff', '#cfe0ea', 1.7],
      pal: { sand: '#ffe28e', grass: '#77d845', grass2: '#45b93d', water: '#21a9f5', water2: '#73d8ff', leaf: '#25ac4c', leaf2: '#52d463', roof: '#ff5c3e', rock: '#a79eac' },
      mat: (c, o) => { const m = new T.MeshToonMaterial({ color: c, gradientMap: ramp }); if (o.op) { m.transparent = true; m.opacity = o.op; } return m; }, outline: .026,
      chars: K => who => PERS.round(K, who, { k: 1, head: .41, sy: .98, leg: .5, bh: .6, bw: .245, arm: .48, armR: .07, legR: .092, neck: .05, eye: 'toon' })
    },
    {
      id: 'plastilina', name: 'Plastilina', tag: 'Todo parece moldeado a mano, como película de muñecos.',
      good: ['Único y cálido: casi nadie lo usa', 'Mucho encanto en los detalles'], hard: ['El más lento de producir', 'El más pesado para celulares viejos'],
      kind: 'smooth', seg: 22, round: .3, bev: .2, bg: '#f2dfca', floor: '#ecd3b8', tone: 1, water: 'clay', hill: 'mound', tree: 'ball', sun: ['#fff0dc', 2.8, [7, 13, 9]], hemi: ['#fff3e4', '#b89478', 1.0], unique: true,
      pal: { sand: '#f0cb92', grass: '#8ac458', grass2: '#62a148', water: '#429fd6', water2: '#80c9ea', roof: '#da573e', hut: '#f4e3c4', rock: '#aa998c', leaf: '#4c9c4a', leaf2: '#74b85a' },
      mat: (c, o) => std(mix(c, rnd() < .5 ? '#000000' : '#ffffff', rnd() * .05), o, { roughness: .93, envMapIntensity: .25 }), proc: g => KIT.weld(KIT.wobble(g, Math.min(.05, size(g) * .075), 1.5, rnd() * 40)),
      chars: K => who => PERS.round(K, who, { k: 1.1, head: .46, sy: .9, leg: .26, bh: .58, bw: .3, arm: .36, armR: .1, legR: .13, neck: 0, eye: 'clay' })
    },
    {
      id: 'papel', name: 'Papel recortado', tag: 'Una isla de capas de papel, como libro que se levanta. Los personajes son dibujos de pie.',
      good: ['Personajes dibujados: mucha expresión y atuendos fáciles', 'Muy ligero para el celular'], hard: ['Los personajes son planos, no 3D completo', 'Se mueven como títeres'],
      kind: 'paper', bg: '#efe5d3', floor: '#eadfca', water: 'paper', hill: 'steps', tree: 'ball', sun: ['#ffffff', 2.2, [5, 15, 7]], hemi: ['#ffffff', '#efe6d6', 1.75],
      pal: { sand: '#f6e4bf', grass: '#abd48c', grass2: '#84bb7c', rock: '#cdc3b8', leaf: '#63ad74', leaf2: '#8cc98a', roof: '#ea7a62', hut: '#fbf1dc', trunk: '#b18360', blue: '#5b9bf0', red: '#f0706c', green: '#58c487', gold: '#f5c451', purple: '#b382ee', boat: '#ea7a62' },
      mat: (c, o) => std(c, o, { roughness: 1, envMapIntensity: 0 }), chars: K => who => PERS.flat(K, who)
    },
    {
      id: 'madera', name: 'Juego de mesa de madera', tag: 'Fichas torneadas y un tablero pintado, puesto sobre una mesa.',
      good: ['Se siente un juego de mesa de verdad', 'Elegante y muy claro de leer'], hard: ['Fichas sin brazos ni piernas', 'Los minijuegos de acción quedan limitados'],
      kind: 'smooth', seg: 30, round: .08, bev: .06, bg: '#2a201b', tone: 1, water: 'wood', hill: 'steps', tree: 'cone', sun: ['#ffe4c2', 2.9, [7, 13, 8]], hemi: ['#ffeeda', '#4a342a', .75],
      pal: { sand: '#ebd2a0', grass: '#93c26e', grass2: '#6da65c', rock: '#b8aa9c', water: '#4b9bc6', water2: '#74b9d8', leaf: '#4f9c5c', leaf2: '#70b46c', roof: '#cb573f', hut: '#f2e3c8', trunk: '#bd8852', cloud: '#fbf5ea', die: '#f6efe2' },
      mat: (c, o) => std(c, o, { map: wood, roughness: .5, envMapIntensity: .55 }), chars: K => who => PERS.peg(K, who)
    }
  ];
  STY.forEach(S => { S.c = n => S.pal[n] || BASE[n]; });

  /* ---------- piezas del mundo ---------- */
  function voxGround(K, w) {
    const c = K.S.c, cs = .4, cells = [], hc = [c('grass2'), mix(c('grass2'), c('rock'), .6), c('rock'), c('snow')];
    for (let i = -22; i < 22; i++) for (let j = -22; j < 22; j++) {
      const x = (i + .5) * cs, z = (j + .5) * cs, d = Math.hypot(x, z), a = Math.atan2(z, x), dg = Math.hypot(x - GC[0], z - GC[1]), ag = Math.atan2(z - GC[1], x - GC[0]), od = (i + j) & 1;
      let h, k;
      if (dg < rad(ag, GR, GK)) {
        h = GY; k = od ? c('grass') : mix(c('grass'), '#ffffff', .07);
        HR.forEach((r, q) => { if (Math.hypot(x - HX, z - HZ) < rad(Math.atan2(z - HZ, x - HX), r, q + 1.7)) { h = GY + (q + 1) * .4; k = od ? hc[q] : mix(hc[q], '#ffffff', .06); } });
      } else if (d < rad(a, SR, SK, SW)) { h = SY; k = od ? c('sand') : mix(c('sand'), '#ffffff', .1); }
      else if (d < rad(a, SR, SK, SW) + .75) { h = .14; k = od ? c('water2') : mix(c('water2'), '#ffffff', .25); }
      else continue;
      cells.push([x, z, h, k]);
    }
    const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), K.mat('#ffffff'), cells.length), o = new T.Object3D(), q = new T.Color();
    cells.forEach(([x, z, h, k], i) => { o.position.set(x, (h - .7) / 2, z); o.scale.set(cs, h + .7, cs); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, q.set(k)); });
    m.castShadow = m.receiveShadow = true; w.add(m);
  }
  function ground(K, w) {
    const S = K.S, c = S.c;
    if (S.kind === 'voxel') return voxGround(K, w);
    w.add(K.layer(SR, SK, -.7, SY, c('sand'), SW), at(K.layer(GR, GK, SY - .12, GY, c('grass')), GC[0], 0, GC[1]));
    if (S.hill === 'steps') HR.forEach((r, i) => w.add(at(K.layer(r, i + 1.7, GY - .06 + i * .34, GY + (i + 1) * .34, [c('grass2'), mix(c('grass2'), c('rock'), .6), c('rock'), c('snow')][i]), HX + i * .08, 0, HZ - i * .05)));
    else if (S.hill === 'peak') w.add(at(K.cone(2.75, 1.5, c('grass2')), HX, GY + .62, HZ), at(K.cone(2.3, 3.2, c('rock')), HX, GY + 1.5, HZ), at(K.cone(.98, 1.3, c('snow')), HX, GY + 2.5, HZ));
    else w.add(at(K.E(2.35, 1.9, 2.15, c('grass2')), HX, GY - .25, HZ), at(K.E(1.3, 1.05, 1.2, c('rock')), HX + .1, GY + 1.2, HZ - .1), at(K.E(.66, .44, .6, c('snow')), HX + .12, GY + 2.0, HZ - .1));
  }
  function water(K, w, anim) {
    const S = K.S, c = S.c, flat = (g, col, y, o) => { const m = new T.Mesh(g, K.mat(col, o)); m.position.y = y; m.receiveShadow = true; w.add(m); return m; };
    const shore = () => {
      w.add(at(K.ring(SR, SK, SW, -1, 1.5, c('water2')), 0, .112, 0), at(K.ring(SR, SK, SW, -.3, .24, c('foam')), 0, .124, 0));
      const f = at(K.ring(SR, SK, SW, .62, .76, c('foam'), { op: .7 }), 0, .118, 0); w.add(f); anim.push(t => { const s = 1 + .012 * Math.sin(t * 1.3); f.scale.set(s, 1, s); });
    };
    const floor = () => flat(new T.CircleGeometry(90, 48).rotateX(-PI / 2), S.floor || S.bg, -.52);
    if (S.water === 'sea') { flat(new T.CircleGeometry(90, 48).rotateX(-PI / 2), c('water'), .1, { gloss: 1 }); if (S.kind !== 'voxel') shore(); }
    else if (S.water === 'facet') {
      const g = new T.PlaneGeometry(150, 150, 44, 44).rotateX(-PI / 2), p = g.attributes.position, b = [];
      for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) + (noise(i * .7, 2, 0)) * 1.1); p.setZ(i, p.getZ(i) + noise(0, i * .7, 5) * 1.1); b.push(p.getX(i), p.getZ(i)); }
      flat(g, c('water'), 0, { gloss: 1 }); anim.push(t => { for (let i = 0; i < p.count; i++) p.setY(i, .08 + .11 * noise(b[i * 2] * .35 + t * .35, b[i * 2 + 1] * .35, t * .25)); p.needsUpdate = true; });
      w.add(at(K.ring(SR, SK, SW, -1, 1.2, c('water2')), 0, .2, 0));
    } else if (S.water === 'disc') { w.add(K.layer(9.4, 0, -.5, .1, c('water'), 0, { gloss: 1 })); shore(); floor(); }
    else if (S.water === 'clay') {
      w.add(K.layer(9.2, 2.2, -.5, .12, c('water'), .3));
      for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2 + rnd() * .1, r = rad(a, SR, SK, SW) + .12 + rnd() * .1, f = K.E(.34 + rnd() * .16, .07, .15, c('foam')); f.rotation.y = -a + PI / 2; w.add(at(f, Math.cos(a) * r, .14, Math.sin(a) * r)); }
      for (let i = 0; i < 9; i++) { const a = rnd() * PI * 2, r = 7.4 + rnd() * 1.2, f = K.E(.3 + rnd() * .2, .05, .09, c('water2')); f.rotation.y = rnd() * 3; w.add(at(f, Math.cos(a) * r, .13, Math.sin(a) * r)); }
      floor();
    } else if (S.water === 'paper') { [['#c9ebf0', 7.4], ['#a5dbe9', 8.7], ['#84c8de', 10.2], ['#69b5d2', 12.2]].forEach(([k, r], i) => w.add(K.layer(r, 1 + i * 1.3, .2 - i * .07 - .06, .2 - i * .07, k, .45))); floor(); }
    else {
      w.add(at(K.cyl(8.7, 8.7, .3, c('water')), 0, -.03, 0), at(K.cyl(9.05, 9.05, .22, '#c79a63'), 0, -.2, 0), at(K.torus(8.72, .09, '#d8ae78'), 0, .1, 0));
      w.children[w.children.length - 1].rotation.x = PI / 2;
      w.add(at(K.ring(SR, SK, SW, -1, .55, c('water2')), 0, .125, 0));
      const tb = new T.Mesh(new T.PlaneGeometry(120, 120).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: '#8a5c3c', map: wood.clone(), roughness: .6, envMapIntensity: .4 })); tb.material.map.repeat.set(14, 5); tb.material.map.needsUpdate = true; tb.position.y = -.31; tb.receiveShadow = true; w.add(tb);
    }
  }
  function palm(K, h, lean) {
    const g = new T.Group(), c = K.S.c, n = 5; let x = 0, y = 0;
    for (let i = 0; i < n; i++) { const L = h / n, a = lean * (i + .5) / n * 1.4, s = K.cyl(.1 - i * .008, .125 - i * .008, L * 1.12, c('trunk')); s.rotation.z = -a; g.add(at(s, x + Math.sin(a) * L / 2, y + Math.cos(a) * L / 2, 0)); x += Math.sin(a) * L; y += Math.cos(a) * L; }
    const top = new T.Group(); top.position.set(x, y, 0); g.add(top);
    if (K.S.kind === 'paper') {
      const fr = () => { const s = new T.Shape(); s.moveTo(-1, -.4); s.quadraticCurveTo(0, .95, 1, -.4); s.quadraticCurveTo(0, .28, -1, -.4); return s; };
      for (let i = 0; i < 3; i++) { const m = K.cutout('frond', fr, i % 2 ? c('leaf') : c('leaf2')); m.rotation.y = i * PI / 3 + .2; top.add(m); }
    } else for (let i = 0; i < 7; i++) { const p = new T.Group(), f = K.E(.62, .05, .2, i % 2 ? c('leaf') : c('leaf2')); f.position.x = .55; p.add(f); p.rotation.y = i / 7 * PI * 2 + .3; p.rotation.z = -.42 - (i % 2) * .16; top.add(p); }
    top.add(at(K.ball(.1, c('nut')), .1, -.1, .08), at(K.ball(.1, c('nut')), -.08, -.12, -.06));
    return g;
  }
  function tree(K, s = 1) {
    const g = new T.Group(), c = K.S.c; g.add(at(K.cyl(.09, .12, .6, c('trunk')), 0, .3, 0));
    if (K.S.tree === 'cone') g.add(at(K.cone(.6, .95, c('leaf')), 0, .95, 0), at(K.cone(.44, .78, c('leaf2')), 0, 1.5, 0));
    else g.add(at(K.ball(.56, c('leaf')), 0, 1.0, 0), at(K.ball(.4, c('leaf2')), .32, 1.3, .12), at(K.ball(.34, c('leaf2')), -.3, 1.22, -.12));
    g.scale.setScalar(s); return g;
  }
  function hut(K) {
    const g = new T.Group(), c = K.S.c, V = K.S.kind === 'voxel' || K.S.kind === 'paper';
    g.add(at(V ? K.box(1.4, .9, 1.4, c('hut')) : K.cyl(.8, .86, .9, c('hut')), 0, .45, 0), at(K.cone(1.18, .95, c('roof')), 0, 1.36, 0));
    g.add(at(K.box(.36, .52, .08, c('door'), { r: .3 }), 0, .26, V ? .72 : .82), at(K.box(.26, .26, .06, c('water2'), { r: .3 }), .52, .56, V ? .72 : .64));
    if (!V) g.children[3].rotation.y = .68;
    return g;
  }
  function die(K) {
    const g = new T.Group(), c = K.S.c, s = .62, h = s / 2 + .002, d = .16, PA = K.S.kind === 'paper';
    g.add(K.box(s, s, s, c('die'), { r: .24 }));
    const pip = (x, y, z, ax) => {
      let p; if (PA) { p = K.disc(.055, c('pip')); p.rotation.set(ax === 1 ? -PI / 2 : 0, ax === 0 ? PI / 2 : 0, 0); } else { p = K.E(.058, .058, .058, c('pip'), { raw: true, noOut: true }); p.scale.setComponent(ax, .3); }
      g.add(at(p, x, y, z));
    };
    [[0, 0], [d, d], [-d, -d], [d, -d], [-d, d]].forEach(([a, b]) => pip(a, h, b, 1));
    [[0, 0], [d, d], [-d, -d]].forEach(([a, b]) => pip(a, b, h, 2));
    [[d, d], [-d, -d]].forEach(([a, b]) => pip(h, a, b, 0));
    [[d, d], [-d, -d], [d, -d], [-d, d]].forEach(([a, b]) => pip(-h, a, b, 0));
    [[d, d], [d, 0], [d, -d], [-d, d], [-d, 0], [-d, -d]].forEach(([a, b]) => pip(a, b, -h, 2));
    return g;
  }
  function cloud(K) { const g = new T.Group(), c = K.S.c('cloud'); g.add(K.E(.8, .42, .5, c), at(K.E(.55, .36, .42, c), .7, -.06, .05), at(K.E(.5, .32, .4, c), -.68, -.08, -.04), at(K.E(.45, .34, .36, c), .15, .22, 0)); return g; }
  function boat(K) {
    const g = new T.Group(), c = K.S.c; g.add(at(K.E(.72, .2, .32, c('boat')), 0, .12, 0), at(K.cyl(.03, .03, 1.1, c('trunk')), 0, .7, 0));
    const s = K.cone(.42, .85, c('white')); s.scale.z = .12; g.add(at(s, .2, .8, 0)); return g;
  }

  function build(S) {
    reseed(11);
    const K = KIT.make(S), w = new T.Group(), anim = [], c = S.c, V = S.kind === 'voxel', PA = S.kind === 'paper';
    ground(K, w); water(K, w, anim);
    // casillas
    PATH.forEach((p, i) => {
      const g = new T.Group(), k = c(TYPES[i]);
      if (V) g.add(at(K.box(.86, .1, .86, c('white')), 0, .05, 0), at(K.box(.66, .08, .66, k), 0, .13, 0));
      else if (PA) g.add(at(K.disc(.47, '#ffffff'), 0, .03, 0), at(K.disc(.38, k), 0, .075, 0));
      else g.add(at(K.cyl(.47, .47, .07, c('white')), 0, .035, 0), at(K.cyl(.38, .38, .06, k), 0, .09, 0));
      w.add(at(g, p.x, GY, p.z));
      if (i) { const q = PATH[i - 1], m = PA ? K.disc(.09, c('pebble')) : V ? K.box(.2, .06, .2, c('pebble')) : K.cyl(.09, .09, .05, c('pebble')); w.add(at(m, (p.x + q.x) / 2, GY + .03, (p.z + q.z) / 2)); }
    });
    const last = PATH[PATH.length - 1], coin = V ? K.box(.5, .5, .12, c('gold')) : PA ? K.ball(.28, c('gold')) : K.cyl(.28, .28, .07, c('gold'));
    if (!V && !PA) { coin.rotation.x = PI / 2; } const cg = new T.Group(); cg.add(coin); w.add(at(cg, last.x, GY + 1, last.z)); anim.push(t => { cg.rotation.y = t * 1.6; cg.position.y = GY + 1 + .08 * Math.sin(t * 2); });
    // naturaleza y casita
    [[5.4, 1.5, 2.3, .4, 2.6], [-5.3, 2.0, 2.0, .36, .4], [1.2, 5.35, 2.5, .44, 1.2], [-2.9, 4.85, 1.8, .3, 2.1]].forEach(([x, z, h, l, r]) => { const p = palm(K, h, l); p.rotation.y = r; w.add(at(p, x, SY - .02, z)); });
    [[-4.2, -.4, 1], [-.4, -3.9, 1.15], [3.8, -.9, .95], [1.0, -3.3, .85], [.3, -1.4, 1.05]].forEach(([x, z, s]) => w.add(at(tree(K, s), x, GY - .02, z)));
    [[-3.3, .3, .26], [2.5, 3.5, .22], [-1.6, 1.1, .2], [3.9, 1.9, .2]].forEach(([x, z, r]) => w.add(at(K.E(r * 1.3, r, r * 1.1, c('leaf2')), x, GY + r * .5, z)));
    [[3.9, 4.25, .3], [-5.7, -1.4, .36], [5.5, -1.9, .28], [-1.2, 5.5, .2]].forEach(([x, z, r]) => w.add(at(K.E(r * 1.2, r * .8, r, c('rock')), x, SY + r * .35, z)));
    const hu = hut(K); hu.rotation.y = -.35; w.add(at(hu, 2.7, GY - .02, -2.3));
    const bo = boat(K); bo.rotation.y = .5; w.add(at(bo, 6.2, S.water === 'paper' ? .16 : .1, 5.4)); anim.push(t => { bo.rotation.z = .06 * Math.sin(t * 1.4); });
    [[-4.4, 5.3, -3.4, 1], [4.3, 6.2, -1.3, .8], [.5, 6.8, -5.5, .65]].forEach(([x, y, z, s], i) => { const cl = cloud(K); cl.scale.setScalar(s); w.add(at(cl, x, y, z)); anim.push(t => { cl.position.x = x + .5 * Math.sin(t * .2 + i * 2); }); });
    // dado y personajes
    const sh = PATH[3].clone().sub(PATH[2]).normalize().multiplyScalar(.17), pl = PATH[2].clone().sub(sh), py = PATH[3].clone().add(sh), d = die(K); d.rotation.set(.5, .6, .2); w.add(d); anim.push(t => { d.position.set((pl.x + py.x) / 2 + .1, GY + 2.72 + .08 * Math.sin(t * 1.7), (pl.z + py.z) / 2 - 1.1); d.rotation.y = .6 + t * .5; });
    const mk = S.chars(K), chars = [['lucho', pl, .3], ['yorka', py, -.3]].map(([who, p, ry], i) => {
      const g = mk(who); g.rotation.y = ry; g.scale.multiplyScalar(1.22); w.add(at(g, p.x, GY + (V ? .17 : PA ? .1 : .12), p.z));
      const y0 = g.position.y; anim.push((t, az) => {
        g.position.y = y0 + .025 * Math.abs(Math.sin(t * 2.2 + i * 1.3));
        if (g.stand) g.stand.rotation.y = az - ry;
        if (g.arms) g.arms.forEach((a, j) => { a.rotation.x = .12 * Math.sin(t * 2.2 + i * 1.3 + j * PI); });
        if (g.head) g.head.rotation.z = .04 * Math.sin(t * 1.1 + i * 2);
      });
      return g;
    });
    return { w, K, anim, chars, mid: new T.Vector3((pl.x + py.x) / 2, GY + 1.42, (pl.z + py.z) / 2) };
  }

  /* ---------- la pantalla ---------- */
  const view = $('#view'), renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const mobile = matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; view.appendChild(renderer.domElement);
  ramp = KIT.toonRamp(); wood = KIT.woodTex(); env = KIT.envTex(renderer);
  STY[3].outline = KIT.outMat(STY[3].outline, '#2a2430');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .5, 400); scene.environment = env; scene.fog = new T.Fog('#ffffff', 30, 80);
  const sun = new T.DirectionalLight('#ffffff', 2), hemi = new T.HemisphereLight('#ffffff', '#888888', 1); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 60 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035;
  let cur = null, idx = 0, mode = 0, W = 1, H = 1, tIdle = 0, time = 0;
  const C = { az: .35, el: .6, d: 30, x: 0, y: 1, z: .2 }, G = { az: .35, el: .6 };

  function dispose(o) { o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); cur.K.dispose(); cur.chars.forEach(g => { if (g.tex) g.tex.dispose(); }); }
  function go(i, snap) {
    idx = (i + STY.length) % STY.length; const S = STY[idx];
    if (cur) { scene.remove(cur.w); dispose(cur.w); }
    cur = build(S); scene.add(cur.w);
    scene.background = new T.Color(S.bg); scene.fog.color.set(S.bg);
    renderer.toneMapping = S.tone ? T.ACESFilmicToneMapping : T.NoToneMapping; renderer.toneMappingExposure = 1.05;
    sun.color.set(S.sun[0]); sun.intensity = S.sun[1]; sun.position.set(...S.sun[2]).multiplyScalar(1.6); hemi.color.set(S.hemi[0]); hemi.groundColor.set(S.hemi[1]); hemi.intensity = S.hemi[2];
    $('#num').textContent = (idx + 1) + ' de ' + STY.length; $('#name').textContent = S.name; $('#tag').textContent = S.tag;
    $('#good').innerHTML = S.good.map(t => '<li>' + t + '</li>').join(''); $('#hard').innerHTML = S.hard.map(t => '<li>' + t + '</li>').join('');
    document.querySelectorAll('#dots button').forEach((b, j) => b.setAttribute('aria-current', j === idx ? 'true' : 'false'));
    if (snap) place(1);
  }
  function setMode(m) { mode = m; document.querySelectorAll('#modes button').forEach((b, j) => b.setAttribute('aria-pressed', j === m ? 'true' : 'false')); if (m) G.az = 0; tIdle = 0; }
  function goal() {
    const tv = Math.tan(16 * PI / 180), th = tv * W / H;
    return mode ? { el: .12, d: Math.max(1.8 / th, 1.86 / tv), x: cur.mid.x, y: cur.mid.y, z: cur.mid.z } : { el: G.el, d: Math.max(8.1 / th, 6.3 / tv), x: 0, y: .9, z: .3 };
  }
  function place(k) {
    const g = goal(); C.az += (G.az - C.az) * k; for (const q of ['el', 'd', 'x', 'y', 'z']) C[q] += (g[q] - C[q]) * k;
    const ce = Math.cos(C.el); cam.position.set(C.x + Math.sin(C.az) * ce * C.d, C.y + Math.sin(C.el) * C.d, C.z + Math.cos(C.az) * ce * C.d); cam.lookAt(C.x, C.y, C.z);
    scene.fog.near = C.d + 10; scene.fog.far = C.d + 55;
  }
  function resize() { W = view.clientWidth || 1; H = view.clientHeight || 1; renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(view); resize();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt; tIdle += dt;
    if (tIdle > 2.5) { if (mode) G.az = .5 * Math.sin(time * .35); else G.az += dt * .1; }
    place(1 - Math.exp(-dt * 5)); cur.anim.forEach(f => f(time, C.az)); renderer.render(scene, cam); requestAnimationFrame(frame);
  }

  // girar con el dedo o el ratón
  let drag = null;
  view.addEventListener('pointerdown', e => { if (e.target !== renderer.domElement) return; drag = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); $('#hint').classList.add('off'); });
  view.addEventListener('pointermove', e => { if (!drag) return; G.az -= (e.clientX - drag[0]) * .008; if (!mode) G.el = Math.min(1.25, Math.max(.22, G.el + (e.clientY - drag[1]) * .005)); if (mode) G.az = Math.max(-1.2, Math.min(1.2, G.az)); drag = [e.clientX, e.clientY]; tIdle = 0; });
  const up = () => { drag = null; }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  $('#prev').onclick = () => go(idx - 1); $('#next').onclick = () => go(idx + 1);
  $('#dots').innerHTML = STY.map((S, i) => `<button aria-label="${S.name}" title="${S.name}">${i + 1}</button>`).join('');
  document.querySelectorAll('#dots button').forEach((b, i) => { b.onclick = () => go(i); });
  document.querySelectorAll('#modes button').forEach((b, i) => { b.onclick = () => setMode(i); });
  addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(idx + 1); else if (e.key === 'ArrowLeft') go(idx - 1); });

  // para sacar capturas desde las pruebas
  window.EST = {
    STY, go, setMode, state: () => ({ idx, mode, W, H }),
    snap(i, m, w, h, az = .35, el = .6) {
      go(i); mode = m; G.az = C.az = m ? az * .5 : az; G.el = el; const pr = renderer.getPixelRatio(), ow = W, oh = H;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); W = w; H = h; cam.aspect = w / h; cam.updateProjectionMatrix(); place(1); cur.anim.forEach(f => f(1.2, C.az)); renderer.render(scene, cam);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(renderer.domElement, 0, 0);
      renderer.setPixelRatio(pr); W = ow; H = oh; resize(); return c;
    }
  };
  go(0, true); setMode(0); C.az = G.az; requestAnimationFrame(frame);
})();
