'use strict';
/* Reacciones y gestos de los muñecos en el tablero: poses nuevas, caras, saltos y efectos (monedas, confeti, chispas, polvo, gotas,
   estrellitas de mareo, la gráfica del trading…).
   GESTO.reacciona(fig, tipo, extra) devuelve una promesa que nunca falla (en turbo o con un tipo que no conoce se cumple al instante):
     'turno' · 'gana' {n} · 'pierde' {n} · 'trading' {n} · 'estrella' · 'trampa' {sub} · 'robado' {n, de} · 'roba' {n, de} · 'duelo-gana' ·
     'duelo-pierde' · 'puerta' · 'objeto' {id} · 'mini' {lugar} · 'final' {lugar} · 'aterriza' {nodo} (este lo usa el motor al caer en una casilla)
     (de = el muñeco del otro, si se sabe: las monedas vuelan de uno a otro)
   GESTO.modo(fig) dice qué pose toca en cada cuadro (lo pregunta juego.js): los bailes de cada quien en vez de 'festeja', un 'triste' más
   triste, y lo que hacen los que esperan su turno (miran al que juega, cambian el peso, bostezan…).
   GESTO.arranca() (lo llama juego.js al armar la isla) engancha la vida de cada cuadro.
   Las partículas son mallas instanciadas que se reciclan (una para todas las monedas, otra para el confeti…): no se crea nada por reacción.
   Los adornos (estrellitas, la gráfica, la telaraña, el teléfono…) se arman una sola vez y se cuelgan y descuelgan. */
const GESTO = (() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a);
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const angdif = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
  const turbo = () => HUD.E.turbo;
  const son = (k, o) => { if (!turbo()) try { SON.e(k, o); } catch (e) { } };
  const dura = s => JG.tw(s, () => { });

  /* ---------- poses (se registran en FIG.poses; las lee figuras.js con el tiempo t del tablero) ----------
     q: ax brazos adelante(−)/atrás(+) · az brazos al lado (0.16 caídos, 2.5 arriba) · lx piernas · lean inclina (+ adelante) · bob sube
        · hx cabeza abajo(+) · hz ladea · hy gira · tw gira el torso · roll ladea todo el cuerpo */
  const PS = [0, 1, 2, 3, 4, 5, 6, 7].map(() => ({ t0: 0, k: 0, hy: 0, v: '', vt: 0, sig: 3 + Math.random() * 4 }));
  const ps = ix => PS[ix] || PS[7];
  const P = FIG.poses, ab = Math.abs, mx = Math.max;
  const lt = (t, ix) => t - ps(ix).t0;   // segundos desde que empezó la pose
  P.listo = (q, t, s) => { const w = t * 5.2; q.hx = -.34; q.bob = .025 * ab(s(w)); q.az0 = q.az1 = .45 + .08 * s(w); q.ax0 = q.ax1 = -.32; q.lean = -.05; q.hz = .06 * s(t * 1.7); };
  // el lanzamiento: atrapa el dado arriba, se agacha y lo avienta (ps.k va de 0 a 1)
  P.lanza = (q, t, s, ix) => {
    const k = ps(ix).k, a = ss(0, .3, k), b = ss(.3, .6, k), c = ss(.62, .8, k);
    q.az0 = q.az1 = lerp(lerp(lerp(.45, 2.75, a), .3, b), .5, c); q.ax0 = q.ax1 = lerp(lerp(-.15, .95, b), -2.45, c);
    q.lean = lerp(.32 * b, -.12, c); q.bob = lerp(-.1 * b, .03, c); q.hx = lerp(lerp(-.4 * a, .05, b), -.3, c); q.lx0 = q.lx1 = -.22 * b * (1 - c);
  };
  P.saluda = (q, t, s) => { q.az1 = 2.6 + .32 * s(t * 11); q.ax1 = -.3; q.az0 = .22; q.ax0 = .08 * s(t * 2); q.hz = .1 * s(t * 5.5); q.hx = -.08; q.bob = .02 * ab(s(t * 5.5)); q.tw = .08 * s(t * 5.5); };
  P.brinca = (q, t, s) => { q.az0 = 2.35 + .18 * s(t * 14); q.az1 = 2.35 + .18 * s(t * 14 + 1); q.ax0 = q.ax1 = -.25; q.hx = -.22; q.lx0 = -.45; q.lx1 = .2; q.lean = -.05; };
  P.alza = (q, t, s) => { q.az0 = q.az1 = 2.85 + .05 * s(t * 8); q.ax0 = q.ax1 = -.35; q.hx = -.35; q.lean = -.06; q.bob = .02 * ab(s(t * 6)); };
  P.bolsillo = (q, t, s) => { q.az0 = q.az1 = .03; q.ax0 = q.ax1 = .34; q.hx = .5; q.lean = .08; q.hy = .32 * s(t * 5); q.tw = .1 * s(t * 5); };
  P.decae = (q, t, s) => { q.lean = .26; q.hx = .55; q.az0 = q.az1 = .03; q.ax0 = -.16 + .05 * s(t * 1.6); q.ax1 = -.16 + .05 * s(t * 1.6 + 1); q.bob = -.05; q.hy = .26 * s(t * 3.4); q.roll = .03 * s(t * 1.6); };
  P.miraArriba = (q, t, s) => { q.hx = -.5; q.lean = -.12; q.az0 = q.az1 = .5; q.ax0 = q.ax1 = -.25; q.hz = .08 * s(t * 3); };
  P.cabeza = (q, t, s) => { q.az0 = 2.95 + .1 * s(t * 9); q.az1 = 2.95 + .1 * s(t * 9 + 1.5); q.ax0 = q.ax1 = -.35; q.hx = -.05 + .15 * s(t * 4.5); q.hy = .32 * s(t * 7); q.lean = -.06 + .1 * s(t * 4.5); q.bob = .02 * s(t * 9); };
  P.pisotea = (q, t, s, ix) => { const w = lt(t, ix) * 8.4, a = s(w); q.lx0 = -.95 * mx(0, a); q.lx1 = -.95 * mx(0, -a); q.bob = -.02 - .03 * ab(a); q.az0 = q.az1 = .06; q.ax0 = q.ax1 = .38 + .25 * ab(a); q.lean = .14; q.hx = .14; q.hz = .08 * a; };
  P.risita = (q, t, s) => { q.lean = .3; q.hx = .18 + .06 * s(t * 9); q.ax0 = q.ax1 = -2.0; q.az0 = q.az1 = -.32; q.bob = .022 * s(t * 28); q.hz = .1 * s(t * 5); q.tw = .15 * s(t * 4); };
  P.mareo = (q, t, s) => { const w = t * 4.2; q.roll = .14 * s(w); q.lean = .1 * Math.cos(w); q.hz = .25 * s(w + 1); q.hx = .12 * Math.cos(w + 1); q.az0 = .95 + .25 * s(w + 2); q.az1 = .95 + .25 * s(w + 3.5); q.ax0 = .3 * s(t * 3); q.ax1 = -.3 * s(t * 3); q.lx0 = .15 * s(w); q.lx1 = -.15 * s(w); };
  P.tirita = (q, t, s) => { q.roll = .045 * s(t * 40); q.hz = .06 * s(t * 37); q.ax0 = q.ax1 = -.95; q.az0 = q.az1 = -.42; q.lean = .12; q.hx = .22; q.bob = -.03; };
  P.susto = (q, t, s) => { q.az0 = q.az1 = 2.6 + .15 * s(t * 20); q.ax0 = q.ax1 = .3; q.lean = -.3; q.hx = -.28; q.hz = .05 * s(t * 30); q.lx0 = -.4; q.lx1 = .1; };
  P.atrapado = (q, t, s) => { q.az0 = q.az1 = .04; q.ax0 = q.ax1 = .05; q.tw = .45 * s(t * 7); q.roll = .08 * s(t * 9); q.lean = .05; q.hz = .15 * s(t * 6); q.lx0 = .2 * s(t * 7); q.lx1 = -q.lx0; };
  P.telefono = (q, t, s) => { q.ax0 = -2.45; q.az0 = -.08; q.hz = .22; q.hx = .08 * s(t * 5); q.az1 = .45 + .3 * s(t * 3); q.ax1 = -.3 * s(t * 3); q.tw = .08 * s(t * 2); };
  P.quema = (q, t, s) => { const w = t * 14; q.lx0 = -1.1 * mx(0, s(w)); q.lx1 = -1.1 * mx(0, -s(w)); q.az0 = 1.6 + .6 * s(w * 1.3); q.az1 = 1.6 + .6 * s(w * 1.3 + 2); q.ax0 = .5 * s(w); q.ax1 = -.5 * s(w); q.bob = .09 * ab(s(w)); q.hx = -.2; q.lean = -.05; };
  P.victoria = (q, t, s) => { q.az0 = q.az1 = 2.45; q.ax0 = q.ax1 = -.2 + .25 * s(t * 9); q.bob = .03 * ab(s(t * 9)); q.hx = -.25; q.lean = -.08; };
  P.aplaude = (q, t, s) => { q.ax0 = q.ax1 = -1.25; q.az0 = q.az1 = -.12 + .32 * (.5 + .5 * s(t * 16)); q.bob = .02 * ab(s(t * 8)); q.hx = -.1; q.hz = .06 * s(t * 4); };
  P.encoge = (q, t, s) => { q.az0 = q.az1 = .62 + .15 * s(t * 3); q.ax0 = q.ax1 = -.45; q.hz = .2; q.hx = -.05; q.roll = .05 * s(t * 3); q.lean = -.04; };
  P.berrinche = (q, t, s) => { q.ax0 = q.ax1 = -1.15; q.az0 = q.az1 = -.52; q.hy = .62; q.hx = .16; q.lean = -.04; q.lx0 = -.22 * ab(s(t * 7)); };
  P.envidia = (q, t, s, ix) => { q.ax0 = q.ax1 = -1.15; q.az0 = q.az1 = -.52; q.hy = ps(ix).hy * .5; q.hx = .1; q.lean = -.05; q.lx0 = -.2 * ab(s(t * 6)); q.hz = -.08; };
  P.burla = (q, t, s) => { q.lean = -.12; q.ax0 = -1.4; q.az0 = .1; q.ax1 = .25; q.az1 = -.22; q.bob = .03 * s(t * 24); q.hx = -.15 + .05 * s(t * 12); q.hz = .06 * s(t * 6); };
  P.llora = (q, t, s) => { q.ax0 = q.ax1 = -2.1; q.az0 = q.az1 = -.3; q.hx = .35; q.lean = .2; q.bob = -.04 + .015 * s(t * 6); q.roll = .02 * s(t * 3); };
  P.triste2 = (q, t, s) => { q.lean = .18; q.hx = .45 + .05 * s(t * .8); q.ax0 = -.12 + .05 * s(t * 1.1); q.ax1 = -.12 + .05 * s(t * 1.1 + 1.3); q.az0 = q.az1 = .03; q.bob = -.03 + .015 * s(t * .8); q.hy = .2 * s(t * .5); q.lx0 = -.3 * mx(0, s(t * 1.3) - .85) * 6; q.roll = .02 * s(t * .8); };
  // los bailes de cada quien (estrella, primer lugar, festejos): w lleva el compás
  const W = (t, ix) => lt(t, ix) * 6.6;
  P['baila-lucho'] = (q, t, s, ix) => { const w = W(t, ix), a = s(w); q.az0 = .35 + 2.35 * mx(0, a); q.az1 = .35 + 2.35 * mx(0, -a); q.ax0 = -.35 * mx(0, a); q.ax1 = -.35 * mx(0, -a); q.bob = .03 * ab(a); q.roll = .1 * a; q.tw = .22 * s(w * .5); q.hx = -.12 + .12 * ab(s(w)); q.hz = -.1 * a; q.lx0 = -.35 * mx(0, -a); q.lx1 = -.35 * mx(0, a); };
  P['baila-yorka'] = (q, t, s, ix) => { const w = W(t, ix); q.az0 = 2.45 + .35 * s(w * .5); q.az1 = 2.45 - .35 * s(w * .5); q.ax0 = q.ax1 = -.15; q.roll = .14 * s(w * .5); q.hz = .16 * s(w * .5 + .6); q.bob = .04 * ab(s(w)); q.lx0 = -.22 * mx(0, s(w)); q.lx1 = -.22 * mx(0, -s(w)); q.hx = -.15; q.lean = -.05; };
  P['baila-santi'] = (q, t, s, ix) => { const w = W(t, ix), b = s(w * .5) > 0; q.az0 = b ? 2.75 : -.25; q.ax0 = b ? -.25 : -1.0; q.az1 = .75; q.ax1 = .35; q.bob = .05 * ab(s(w)); q.roll = .08 * s(w); q.hy = b ? .35 : -.3; q.hx = b ? -.25 : .15; q.tw = b ? .2 : -.2; q.lx0 = -.3 * mx(0, s(w)); q.lx1 = -.3 * mx(0, -s(w)); };
  P['baila-rubi'] = (q, t, s, ix) => { const w = W(t, ix), u = .5 - .5 * Math.cos(w); q.az0 = q.az1 = .3 + 2.5 * u; q.ax0 = q.ax1 = -.15; q.lx0 = -.38 * u; q.lx1 = .3 * u; q.hz = .15 * s(w * .5); q.hx = -.12 * u; };
  // los que esperan su turno: miran al que juega y, de vez en cuando, hacen algo (ps.v)
  P.espera = (q, t, s, ix) => {
    const st = ps(ix), l = t - st.vt, v = st.v, w = t * .9 + ix * 1.7;
    q.ax0 = .07 * s(t * 1.9 + ix); q.ax1 = -q.ax0; q.roll = .025 * s(w); q.lean = .02 * s(w * .7); q.hy = st.hy * .85;
    if (v === 'peso') { const k = ss(0, .4, l) * ss(2.2, 1.7, l); q.roll += .07 * k; q.lx0 = .14 * k; q.hz += .06 * k; }
    else if (v === 'pie') { const k = ss(0, .2, l) * ss(1.8, 1.5, l); q.lx1 = -.24 * k * ab(s(l * 10)); }
    else if (v === 'mira') { const k = ss(0, .3, l) * ss(2.4, 2, l); q.hy = lerp(q.hy, .9 * s(l * 2.2), k); q.hx = -.1 * k; }
    else if (v === 'estira') { const k = ss(0, .35, l) * ss(1.6, 1.15, l); q.az0 = lerp(q.az0, 2.7, k); q.az1 = lerp(q.az1, 2.7, k); q.roll += .12 * k * s(l * 3); q.hx = -.15 * k; }
    else if (v === 'bosteza') { const k = ss(0, .3, l) * ss(1.5, 1.05, l); q.az0 = lerp(q.az0, 2.2, k); q.az1 = lerp(q.az1, 2.2, k); q.ax0 = q.ax1 = -.3 * k; q.hx = -.42 * k; q.lean = -.1 * k; }
    else if (v === 'reloj') { const k = ss(0, .3, l) * ss(1.5, 1.15, l); q.ax0 = lerp(q.ax0, -1.35, k); q.az0 = lerp(q.az0, -.35, k); q.hx = .42 * k; q.hy = lerp(q.hy, .45, k); }
  };
  const BAILE = { lucho: 1, yorka: 1, santi: 1, rubi: 1 };
  const baile = f => 'baila-' + (BAILE[f.who] ? f.who : 'lucho');

  /* ---------- el muñeco entero: saltos, giros y apachurrones (f.fig es el muñeco sin su anillo) ---------- */
  const raiz = f => f.gx || (f.gx = { y: 0, x: 0, ry: 0, rz: 0, sx: 1, sy: 1, dx: 0, dy: 0, dry: 0, pul: 0, usa: 0, sucio: false });
  function brinco(f, h = .5, dur = .5, giro = 0) {
    const r = raiz(f); r.usa++;
    return JG.tw(dur, k => {
      const a = .2, u = clamp((k - a) / (1 - a), 0, 1), sq = k < a ? Math.sin(k / a * PI) * .2 : u > .88 ? Math.sin((u - .88) / .12 * PI) * .14 : -.08 * Math.sin(u * PI);
      r.y = k < a ? 0 : h * 4 * u * (1 - u); r.sy = 1 - sq; r.sx = 1 + sq * .55; if (giro) r.ry = giro * ss(0, 1, u);
      if (k >= 1) { r.y = 0; r.sy = r.sx = 1; r.ry = 0; r.usa = Math.max(0, r.usa - 1); }
    });
  }
  function apachurra(f, fuerza = 1, dur = .32) {
    const r = raiz(f); r.usa++;
    return JG.tw(dur, k => { const sq = Math.sin(k * PI) * (1 - k) * .3 * fuerza; r.sy = 1 - sq; r.sx = 1 + sq * .5; if (k >= 1) { r.sy = r.sx = 1; r.usa = Math.max(0, r.usa - 1); } });
  }
  // movimiento del muñeco entero en los bailes (además de la pose)
  function danza(f, r, t) {
    const l = lt(t, f.ix), w = l * 6.6, a = ab(Math.sin(w));
    if (f.who === 'yorka') { const ph = l % 2.6; r.dy = .05 * a; r.dry = ph < .62 ? TAU * ss(0, .62, ph) : 0; r.dx = 0; }
    else if (f.who === 'rubi') { r.dy = .2 * (.5 - .5 * Math.cos(w)); r.dry = 0; r.dx = 0; }
    else if (f.who === 'santi') { r.dy = .06 * a; r.dry = .35 * Math.sin(w * .5); r.dx = 0; }
    else { r.dy = .07 * a; r.dx = .09 * Math.sin(w * .5); r.dry = .2 * Math.sin(w * .5); }
  }

  /* ---------- partículas ---------- */
  let K = null, listo = false, MON, CON, CHI, POL, GOT;
  const pools = [], ADS = [];
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), QZ = new T.Quaternion(), EU = new T.Euler(0, 0, 0, 'YXZ'), V1 = new T.Vector3(), V2 = new T.Vector3(), S1 = new T.Vector3(), Z = new T.Vector3(0, 0, 1), C1 = new T.Color();
  const COLS = ['#ffc93d', '#3b9cf2', '#ec5f8f', '#2fbf6b', '#a66bf0', '#ff7a59', '#ffffff'].map(c => new T.Color(c));
  function une(lista) {   // junta geometrías (con un color por vértice) en una sola
    const pos = [], nor = [], col = [];
    for (const [g0, c] of lista) {
      const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); const cc = typeof c === 'function' ? c(n.getY(i)) : c; col.push(cc.r, cc.g, cc.b); }
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return o;
  }
  const estrella = (R, r, n = 5) => { const s = new T.Shape(); for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * TAU + PI / 2, q = i % 2 ? r : R; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } return s; };
  // la moneda del juego: dorada, con el canto más oscuro y un aro claro en cada cara (como las del marcador)
  function geoMoneda() {
    const R = .13, H = .036, oro = new T.Color('#ffc93d'), canto = new T.Color('#d38f00'), aro = new T.Color('#fff0a8');
    const cu = new T.CylinderGeometry(R, R, H, 18), a1 = new T.TorusGeometry(R * .64, .013, 4, 18).rotateX(PI / 2).translate(0, H / 2, 0), a2 = a1.clone().translate(0, -H, 0);
    return une([[cu, ny => ab(ny) > .5 ? oro : canto], [a1, aro], [a2, aro]]);
  }
  function pool(geo, mat, cap, o = {}) {
    const m = new T.InstancedMesh(geo, mat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = !!o.sombra; m.receiveShadow = false; m.visible = false; m.renderOrder = 2;
    if (o.color) m.setColorAt(0, C1.set('#ffffff'));
    JG.scene.add(m); const P = { m, cap, ps: [], libres: [], col: !!o.color, tipo: o.tipo }; pools.push(P); return P;
  }
  function init() {
    if (listo || typeof JG === 'undefined' || !JG.scene) return listo;
    K = KIT.make(KIT.estilo(26)); listo = true;
    MON = pool(geoMoneda(), new T.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .3, envMapIntensity: 1.1, emissive: '#6b4200', emissiveIntensity: .22 }), 110, { sombra: true, tipo: 'moneda' });
    CON = pool(new T.PlaneGeometry(.075, .12), new T.MeshLambertMaterial({ side: T.DoubleSide }), 220, { color: true, tipo: 'confeti' });
    CHI = pool(new T.ShapeGeometry(estrella(.16, .045, 4)), new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.2, 1.1), toneMapped: false, side: T.DoubleSide }), 64, { tipo: 'chispa' });
    POL = pool(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), 64, { color: true, tipo: 'polvo' });
    GOT = pool(new T.SphereGeometry(1, 10, 8), new T.MeshStandardMaterial({ color: '#ffffff', roughness: .1, metalness: 0, envMapIntensity: 1.2 }), 48, { color: true, tipo: 'gota' });
    return listo;
  }
  function nueva(P) {
    if (P.ps.length >= P.cap) { const v = P.ps.shift(); P.libres.push(v); }
    const o = P.libres.pop() || { p: new T.Vector3(), v: new T.Vector3(), p0: new T.Vector3(), c: new T.Color() };
    Object.assign(o, { rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, s: 1, s1: 1, t: 0, vida: 1, sal: .3, g: 9.8, suelo: -1e9, reb: .35, drag: 0, modo: 'cae', quieta: false, t1: 0, u: -1, tv: .3, dest: null, alLlegar: null, alGolpe: null, ay: 0, fase: Math.random() * TAU });
    o.v.set(0, 0, 0); P.ps.push(o); return o;
  }
  function mueve(P, dt, cam) {
    const L = P.ps; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const o = L[i]; o.t += dt; if (o.t >= o.vida) { o.muerta = true; continue; } o.muerta = false; if (o.t < 0) continue;
      const m = o.modo;
      if (m === 'cae' || m === 'gota' || (m === 'iman' && o.t < o.t1)) {
        if (!o.quieta) {
          o.v.y -= o.g * dt; if (o.drag) o.v.multiplyScalar(Math.max(0, 1 - o.drag * dt)); o.p.addScaledVector(o.v, dt); o.rx += o.wx * dt; o.ry += o.wy * dt; o.rz += o.wz * dt;
          if (o.p.y < o.suelo) {
            o.p.y = o.suelo; if (m === 'gota') { o.vida = Math.min(o.vida, o.t + .08); }
            else if (o.v.y < -1.6 && o.reb) { o.v.y *= -o.reb; o.v.x *= .55; o.v.z *= .55; o.wx *= .45; o.wz *= .45; if (o.alGolpe) o.alGolpe(o); }
            else { o.quieta = true; o.v.set(0, 0, 0); }
          }
        } else { o.rx += (Math.round(o.rx / PI) * PI - o.rx) * Math.min(1, dt * 12); o.rz += (Math.round(o.rz / PI) * PI - o.rz) * Math.min(1, dt * 12); }
      } else if (m === 'iman') {
        if (o.u < 0) { o.u = 0; o.p0.copy(o.p); }
        o.u = Math.min(1, o.u + dt / o.tv); const u = o.u * o.u; o.dest(V2); o.p.lerpVectors(o.p0, V2, u); o.p.y += Math.sin(o.u * PI) * .35; o.ry += o.wy * dt;
        if (o.u >= 1) { o.vida = o.t; o.muerta = true; if (o.alLlegar) o.alLlegar(o); continue; }
      } else if (m === 'flota') {
        o.v.y -= o.g * dt; o.v.multiplyScalar(Math.max(0, 1 - o.drag * dt)); o.p.addScaledVector(o.v, dt); o.p.x += Math.sin(o.t * 5 + o.fase) * .5 * dt; o.p.z += Math.cos(o.t * 4 + o.fase) * .5 * dt;
        if (o.p.y < o.suelo) { o.p.y = o.suelo; o.v.set(0, 0, 0); o.wx = o.wy = o.wz = 0; o.rx = -PI / 2; } else { o.rx += o.wx * dt; o.ry += o.wy * dt; o.rz += o.wz * dt; }
      } else if (m === 'puff') { o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.max(0, 1 - 2.2 * dt)); o.v.y += o.ay * dt; }
      else if (m === 'chispa') { o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.max(0, 1 - 3.5 * dt)); o.rz += o.wz * dt; }
      // tamaño: aparece, y al final se encoge (no hay transparencia por pieza: se achica)
      const k = o.t / o.vida, fin = ss(o.vida, o.vida - o.sal, o.t);
      if (m === 'puff') { const sc = lerp(o.s, o.s1, 1 - (1 - k) * (1 - k)) * fin; S1.set(sc, sc, sc); }
      else if (m === 'chispa') { const sc = o.s * Math.sin(Math.min(1, k) * PI); S1.set(sc, sc, sc); }
      else if (m === 'gota') { const sp = Math.min(2.2, 1 + o.v.length() * .12); S1.set(o.s, o.s * 1.4 * sp, o.s); }
      else if (m === 'iman') { const sc = o.s * (o.u > .7 ? lerp(1, .4, (o.u - .7) / .3) : 1); S1.set(sc, sc, sc); }
      else S1.setScalar(o.s * fin * ss(0, .06, o.t));
      if (m === 'chispa') { Q.copy(cam.quaternion).multiply(QZ.setFromAxisAngle(Z, o.rz)); }
      else if (m === 'gota') { V1.copy(o.v); if (V1.lengthSq() > .01) Q.setFromUnitVectors(V2.set(0, 1, 0), V1.normalize().negate()); else Q.identity(); }
      else Q.setFromEuler(EU.set(o.rx, o.ry, o.rz));
      M4.compose(o.p, Q, S1); P.m.setMatrixAt(n, M4); if (P.col) P.m.setColorAt(n, o.c); n++;
    }
    let j = 0; for (let i = 0; i < L.length; i++) { const o = L[i]; if (o.muerta && o.t >= o.vida) P.libres.push(o); else L[j++] = o; } L.length = j;
    P.m.count = n; P.m.visible = n > 0;
    if (n) { P.m.instanceMatrix.needsUpdate = true; if (P.col && P.m.instanceColor) P.m.instanceColor.needsUpdate = true; }
  }

  /* ---------- dónde queda cada parte del muñeco (en el mundo) ---------- */
  const alto = f => (f.H || 1.8) * f.scale.y;
  const cab = (f, dy = 0, v = new T.Vector3()) => v.set(f.position.x, f.position.y + (f.fig ? f.fig.position.y * f.scale.y : 0) + alto(f) + dy, f.position.z);
  const pecho = (f, v = new T.Vector3()) => v.set(f.position.x, f.position.y + .9 * f.scale.y + (f.gx ? f.gx.y * f.scale.y : 0), f.position.z);
  function cadera(f, lado, v) { const a = f.rotation.y + (f.fig ? f.fig.rotation.y : 0), x = lado * .27 * f.scale.x, z = .06; return v.set(f.position.x + Math.cos(a) * x + Math.sin(a) * z, f.position.y + .6 * f.scale.y, f.position.z - Math.sin(a) * x + Math.cos(a) * z); }
  const piso = f => f.position.y + .02;

  /* ---------- efectos ---------- */
  // monedas que salen de la casilla y vuelan al muñeco
  function fuente(f, k, fuerza = 1) {
    if (!init()) return;
    for (let i = 0; i < k; i++) {
      const o = nueva(MON), a = rnd(0, TAU), r = rnd(.3, .8), ii = i;
      o.p.set(f.position.x + Math.sin(a) * r, f.position.y + .05, f.position.z + Math.cos(a) * r);
      o.v.set(Math.sin(a) * rnd(.2, .7), rnd(4.3, 5.6) * fuerza, Math.cos(a) * rnd(.2, .7));
      Object.assign(o, { modo: 'iman', g: 12, t: -i * .065, t1: rnd(.36, .5), tv: .24, vida: 4, rx: PI / 2, ry: rnd(0, TAU), wy: rnd(9, 15) * (Math.random() < .5 ? -1 : 1), dest: v => pecho(f, v) });
      o.alLlegar = () => { if (ii % 2 === 0) son('tin', { k: ii }); raiz(f).pul = 1; };
    }
  }
  // monedas que se salen de los bolsillos y caen al suelo
  function derrama(f, k, fuerza = 1) {
    if (!init()) return;
    for (let i = 0; i < k; i++) {
      const lado = i % 2 ? 1 : -1, o = nueva(MON); cadera(f, lado, o.p);
      const a = f.rotation.y + lado * PI / 2 + rnd(-.8, .8) + (Math.random() < .5 ? 0 : -lado * .6), sp = rnd(.7, 1.7) * fuerza;
      o.v.set(Math.sin(a) * sp, rnd(1.4, 3) * (fuerza > 1.3 ? 1.35 : 1), Math.cos(a) * sp);
      Object.assign(o, { modo: 'cae', g: 13, suelo: piso(f), reb: .42, vida: rnd(2.2, 2.9), sal: .35, t: -i * (fuerza > 1.3 ? .03 : .05), wx: rnd(-14, 14), wz: rnd(-14, 14), wy: rnd(-6, 6) });
    }
  }
  // monedas que se van volando (a quien se las quitó, si se sabe) o que llegan volando
  function vuelan(desde, hacia, k, alLlegar) {
    if (!init()) return;
    for (let i = 0; i < k; i++) {
      const o = nueva(MON), ii = i; pecho(desde, o.p); o.p.y += .2;
      const a = rnd(0, TAU); o.v.set(Math.sin(a) * rnd(.6, 1.4), rnd(4, 5.5), Math.cos(a) * rnd(.6, 1.4));
      Object.assign(o, { modo: 'iman', g: 9, t: -i * .07, t1: rnd(.35, .5), tv: hacia ? .5 : .4, vida: 5, rx: PI / 2, wy: rnd(9, 15) });
      if (hacia && hacia.isObject3D) o.dest = v => pecho(hacia, v);
      else { const d = new T.Vector3(desde.position.x + Math.sin(a) * 5, desde.position.y + 7, desde.position.z + Math.cos(a) * 5); o.dest = v => v.copy(d); }
      o.alLlegar = () => { if (alLlegar) alLlegar(ii); };
    }
  }
  function llueven(f, k) {   // monedas que caen del cielo al muñeco
    if (!init()) return;
    for (let i = 0; i < k; i++) {
      const o = nueva(MON), ii = i, a = rnd(0, TAU); o.p.set(f.position.x + Math.sin(a) * 1.6, f.position.y + 4.5, f.position.z + Math.cos(a) * 1.6); o.v.set(0, 0, 0);
      Object.assign(o, { modo: 'iman', t: -i * .08, t1: 0, tv: .45, vida: 4, rx: PI / 2, wy: 12, dest: v => pecho(f, v) });
      o.alLlegar = () => { if (ii % 2 === 0) son('tin', { k: ii }); raiz(f).pul = 1; };
    }
  }
  function confeti(f, k, h = 2.7) {
    if (!init()) return;
    for (let i = 0; i < k; i++) {
      const o = nueva(CON), a = rnd(0, TAU), sp = rnd(.8, 3.4);
      o.p.set(f.position.x + rnd(-.3, .3), f.position.y + h + rnd(0, .4), f.position.z + rnd(-.3, .3)); o.v.set(Math.sin(a) * sp, rnd(2.5, 6), Math.cos(a) * sp);
      Object.assign(o, { modo: 'flota', g: 7, drag: 1.7, vida: rnd(2.4, 3.4), sal: .5, suelo: piso(f), wx: rnd(-12, 12), wy: rnd(-8, 8), wz: rnd(-12, 12), t: -rnd(0, .12) });
      o.c.copy(COLS[i % 6]);
    }
  }
  function chispas(p, k, r = .35, s = 1) {
    if (!init()) return;
    for (let i = 0; i < k; i++) {
      const o = nueva(CHI), a = rnd(0, TAU), b = rnd(-.6, 1.2); V1.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
      o.p.copy(p).addScaledVector(V1, r); o.v.copy(V1).multiplyScalar(rnd(1.6, 3.4) * s);
      Object.assign(o, { modo: 'chispa', vida: rnd(.45, .75), s: rnd(.7, 1.3) * s, wz: rnd(-6, 6), t: -rnd(0, .1) });
    }
  }
  function polvo(p, k, col = '#f1e4cf', o0 = {}) {
    if (!init()) return;
    for (let i = 0; i < k; i++) {
      const o = nueva(POL), a = i / k * TAU + rnd(-.3, .3), sp = (o0.sp || 1.6) * rnd(.7, 1.2); o.p.set(p.x + Math.sin(a) * .25, p.y + .08, p.z + Math.cos(a) * .25);
      o.v.set(Math.sin(a) * sp, (o0.vy || .5) * rnd(.6, 1.2), Math.cos(a) * sp);
      Object.assign(o, { modo: 'puff', vida: rnd(.5, .8) * (o0.vida || 1), sal: .3, s: .06, s1: (o0.s || .2) * rnd(.8, 1.2), ay: o0.ay || 0, rx: rnd(0, 3), ry: rnd(0, 3), t: -(o0.escalona || 0) * i });
      o.c.set(col).offsetHSL(0, 0, rnd(-.04, .04));
    }
  }
  function vapor(f, k = 4) { const p = cab(f, -.15); for (let i = 0; i < k; i++) { const lado = i % 2 ? 1 : -1, a = f.rotation.y + lado * PI / 2; polvo(V1.set(p.x + Math.sin(a) * .35, p.y, p.z + Math.cos(a) * .35), 1, '#ffffff', { sp: .5, vy: 2.2, s: .16, vida: 1.1, escalona: 0 }); POL.ps[POL.ps.length - 1].t = -i * .12; } }
  function gotas(f, k, tipo = 'sudor') {
    if (!init()) return; const h = cab(f, -.3);
    for (let i = 0; i < k; i++) {
      const o = nueva(GOT), a = f.rotation.y + (tipo === 'llanto' ? (i % 2 ? .5 : -.5) : (i % 2 ? 1.3 : -1.3)) + rnd(-.2, .2);
      if (tipo === 'ola') { const b = rnd(0, TAU), r = rnd(0, .55); o.p.set(f.position.x + Math.sin(b) * r, f.position.y + alto(f) + rnd(.3, 1.2), f.position.z + Math.cos(b) * r); o.v.set(Math.sin(b) * rnd(.5, 2), rnd(-1, 1.5), Math.cos(b) * rnd(.5, 2)); }
      else { o.p.set(h.x + Math.sin(a) * .38, h.y + (tipo === 'llanto' ? -.25 : .1), h.z + Math.cos(a) * .38); o.v.set(Math.sin(a) * rnd(.8, 1.5), rnd(1.2, 2.2), Math.cos(a) * rnd(.8, 1.5)); }
      Object.assign(o, { modo: 'gota', g: 9, vida: 1.4, s: tipo === 'ola' ? rnd(.045, .07) : .05, suelo: piso(f), t: -i * (tipo === 'ola' ? .02 : .18) });
      o.c.set(tipo === 'ola' ? '#8fd8ff' : '#c9eeff');
    }
  }

  /* ---------- adornos que se cuelgan del muñeco (se arman una vez y se reciclan) ---------- */
  const adorno = fn => { ADS.push(fn); };
  const quita = o => { if (o && o.parent) o.parent.remove(o); };
  const MAT = {};
  const mat = (c, o = {}) => MAT[c + JSON.stringify(o)] || (MAT[c + JSON.stringify(o)] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .45 }, o)));
  // estrellitas que giran sobre la cabeza (mareo)
  const MAREO = [];
  function mareo(f, dur) {
    if (!init()) return; let g = MAREO[f.ix];
    if (!g) { g = MAREO[f.ix] = new T.Group(); const ge = new T.ExtrudeGeometry(estrella(.11, .05), { depth: .04, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1 }), m = mat('#ffd23e', { emissive: '#ff9d00', emissiveIntensity: .35 }); for (let i = 0; i < 4; i++) { const s = new T.Mesh(ge, m); s.castShadow = false; g.add(s); } }
    JG.scene.add(g); let t = 0;
    adorno(dt => {
      t += dt; cab(f, .12, g.position); const sc = ss(0, .2, t) * ss(dur, dur - .3, t); g.scale.setScalar(sc || .001);
      g.children.forEach((s, i) => { const a = t * 4.5 + i / 4 * TAU; s.position.set(Math.cos(a) * .48, Math.sin(a * 2) * .05, Math.sin(a) * .48); s.rotation.set(0, -a, t * 6); });
      if (t >= dur) { quita(g); return false; }
    });
  }
  // la marca de enojo junto a la cabeza
  const ENOJO = [];
  function enojo(f, dur) {
    if (!init()) return; let g = ENOJO[f.ix];
    if (!g) { g = ENOJO[f.ix] = new T.Group(); const m = new T.MeshBasicMaterial({ color: new T.Color(1.6, .25, .2), toneMapped: false }); for (let i = 0; i < 4; i++) { const a = new T.Mesh(new T.TorusGeometry(.07, .022, 5, 10, PI * .8), m); const b = i / 4 * TAU + PI / 4; a.position.set(Math.cos(b) * .1, Math.sin(b) * .1, 0); a.rotation.z = b + PI * .6; g.add(a); } }
    JG.scene.add(g); let t = 0;
    adorno(dt => {
      t += dt; const c = JG.cam.position, a = Math.atan2(c.x - f.position.x, c.z - f.position.z); cab(f, -.05, g.position); g.position.x += Math.cos(a) * .48; g.position.z -= Math.sin(a) * .48; g.lookAt(c);
      g.scale.setScalar(Math.max(.001, ss(0, .15, t) * ss(dur, dur - .2, t) * (1 + .18 * Math.sin(t * 16)))); if (t >= dur) { quita(g); return false; }
    });
  }
  // la gráfica del trading: sube un poquito y luego se desploma, con la flecha roja
  let GRAF = null;
  function armaGrafica() {
    const g = new T.Group(), pts = [[-.36, -.02], [-.22, .1], [-.1, .02], [.02, .16], [.15, -.06], [.27, -.12], [.36, -.26]];
    const pa = K.box(.96, .66, .06, '#fffdf6', { r: .25, raw: true }); pa.position.z = .01; g.add(K.box(1.04, .74, .05, '#3d2f28', { r: .3, raw: true }), pa);
    for (const y of [-.18, 0, .18]) { const l = K.box(.8, .012, .012, '#e7dccd', { raw: true, sharp: 1 }); l.position.set(0, y, .045); g.add(l); }
    g.segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0), piv = new T.Group(), s = K.box(L + .03, .05, .03, i < 3 ? '#2fbf6b' : '#f0564f', { raw: true, sharp: 1 });
      s.position.x = L / 2; piv.add(s); piv.position.set(x0, y0, .055); piv.rotation.z = Math.atan2(y1 - y0, x1 - x0); piv.scale.x = .001; g.add(piv); g.segs.push(piv);
    }
    const fl = K.cone(.075, .15, '#f0564f', { raw: true }), [xa, ya] = pts[pts.length - 2], [xb, yb] = pts[pts.length - 1]; fl.position.set(xb, yb, .06); fl.rotation.z = Math.atan2(yb - ya, xb - xa) - PI / 2; g.add(fl); g.flecha = fl;
    g.traverse(m => { m.castShadow = false; }); return g;
  }
  function grafica(f, dur) {
    if (!init()) return; const g = GRAF || (GRAF = armaGrafica()); JG.scene.add(g); let t = 0; const n = g.segs.length;
    adorno(dt => {
      t += dt; const c = JG.cam.position; cab(f, .98 + .04 * Math.sin(t * 3), g.position); g.rotation.set(0, Math.atan2(c.x - g.position.x, c.z - g.position.z), 0);
      const sale = ss(0, .25, t), cae = ss(dur - .45, dur, t); g.scale.setScalar(Math.max(.001, (sale * (1 + .15 * Math.sin(ss(0, .35, t) * PI))) * (1 - cae)) * 1.25); g.position.y -= cae * .8;
      g.segs.forEach((s, i) => { const k0 = .15 + i * (i < 3 ? .14 : .1); s.scale.x = Math.max(.001, ss(k0, k0 + (i < 3 ? .13 : .08), t)); });
      g.flecha.scale.setScalar(Math.max(.001, ss(.15 + n * .1, .25 + n * .1, t) * (1 + .2 * Math.sin(t * 14))));
      if (t > .9 && t < 1.4) g.rotation.z = .06 * Math.sin(t * 40) * (1.4 - t);
      if (t >= dur) { quita(g); return false; }
    });
  }
  // la estrella que compró: sube girando sobre la cabeza y al final se le mete
  let ESTR = null;
  function estrellaGrande(f, dur) {
    if (!init()) return;
    if (!ESTR) { ESTR = new T.Mesh(new T.ExtrudeGeometry(estrella(.34, .15), { depth: .12, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 2 }).center(), new T.MeshStandardMaterial({ color: '#ffc93d', metalness: .5, roughness: .25, emissive: '#ff9d00', emissiveIntensity: .45 })); ESTR.castShadow = true; }
    const g = ESTR; JG.scene.add(g); let t = 0;
    adorno(dt => {
      t += dt; const sube = ss(0, .5, t), entra = ss(dur - .35, dur, t); cab(f, lerp(.25, 1.0, sube) * (1 - entra) - .5 * entra, g.position);
      g.rotation.set(0, t * 7 * (1 - entra * .5), 0); g.scale.setScalar(Math.max(.001, (sube * (1 + .2 * Math.sin(ss(0, .5, t) * PI))) * (1 - entra * .8)));
      if (t >= dur) { quita(g); chispas(cab(f, -.2), 14, .3, 1.2); son('brilla'); raiz(f).pul = 1.5; return false; }
    });
  }
  // la telaraña: tres aros y unos hilos alrededor del cuerpo
  let RED = null;
  function telarana(f, dur) {
    if (!init()) return;
    if (!RED) { RED = new T.Group(); const m = mat('#f6f6f2', { roughness: .6 }); [[.45, .62, .25], [.95, .55, -.3], [1.35, .5, .15]].forEach(([y, r, tz]) => { const a = new T.Mesh(new T.TorusGeometry(r, .012, 4, 24), m); a.rotation.set(PI / 2 + tz, 0, tz * .5); a.position.y = y; RED.add(a); }); for (let i = 0; i < 5; i++) { const h = new T.Mesh(new T.CylinderGeometry(.008, .008, 1.5, 3), m); const a = i / 5 * TAU; h.position.set(Math.sin(a) * .5, .9, Math.cos(a) * .5); h.rotation.set(Math.cos(a) * .25, 0, -Math.sin(a) * .25); RED.add(h); } RED.traverse(o => { o.castShadow = false; }); }
    f.add(RED); let t = 0;
    adorno(dt => { t += dt; const k = ss(0, .3, t) * ss(dur, dur - .35, t); RED.scale.set(Math.max(.001, k * 1.1 - .1 * Math.sin(t * 9)), Math.max(.001, k), Math.max(.001, k * 1.1 + .1 * Math.sin(t * 9))); if (t >= dur) { quita(RED); return false; } });
  }
  // el teléfono de la videollamada, en la mano
  let TEL = null;
  function telefono(f, dur) {
    if (!init()) return; const brazo = f.fig && f.fig.arms && f.fig.arms[0]; if (!brazo) return;
    if (!TEL) { TEL = new T.Group(); const pt = K.box(.095, .17, .01, '#7fd8ff', { r: .2, raw: true }); pt.position.set(0, .01, .017); TEL.add(K.box(.12, .22, .03, '#25262c', { r: .3, raw: true }), pt); TEL.traverse(o => { o.castShadow = false; }); }
    if (brazo.manoY == null) { let y = 0; brazo.traverse(o => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox(); y = Math.min(y, o.geometry.boundingBox.min.y); } }); brazo.manoY = y + .06; }
    TEL.position.set(-.06, brazo.manoY, .05); TEL.rotation.set(0, -.4, 0); brazo.add(TEL); let t = 0;
    adorno(dt => { t += dt; TEL.scale.setScalar(Math.max(.001, ss(0, .15, t) * ss(dur, dur - .15, t))); if (t >= dur) { quita(TEL); return false; } });
  }
  // el dibujo del objeto que usa, alzado sobre la cabeza
  const ICO = {};
  function icono(f, id, dur) {
    if (!init()) return; let s = ICO[id];
    if (!s) { const img = new Image(), tx = new T.Texture(img); tx.colorSpace = T.SRGBColorSpace; img.onload = () => { tx.needsUpdate = true; }; try { img.src = HUD.icoObj(id); } catch (e) { } s = ICO[id] = new T.Sprite(new T.SpriteMaterial({ map: tx, toneMapped: false })); }
    JG.scene.add(s); let t = 0;
    adorno(dt => {
      t += dt; cab(f, lerp(.1, .75, ss(0, .4, t)), s.position); const k = ss(0, .3, t) * (1 + .15 * Math.sin(ss(0, .4, t) * PI)) * ss(dur, dur - .12, t); s.scale.setScalar(Math.max(.001, k * .75)); s.material.rotation = .12 * Math.sin(t * 6);
      if (t >= dur) { quita(s); chispas(s.position, 12, .2, 1); return false; }
    });
  }
  // anillo de luz que se abre en la casilla al caer (del color de la casilla)
  const ANI = [];
  function anillo(n, col) {
    if (!init()) return; let a = ANI.find(x => !x.parent);
    if (!a) { if (ANI.length >= 4) return; a = new T.Mesh(new T.RingGeometry(.86, 1, 40).rotateX(-PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); a.renderOrder = 3; ANI.push(a); }
    a.material.color.set(col).multiplyScalar(1.6); JG.scene.add(a); a.position.set(n.x, n.y + JG.PY + .03, n.z); let t = 0; const r = n.r || 1.1;
    adorno(dt => { t += dt; const k = t / .6; a.scale.setScalar(r * lerp(.5, 1.45, 1 - (1 - Math.min(1, k)) ** 2)); a.material.opacity = Math.max(0, 1 - k) * .9; if (k >= 1) { quita(a); return false; } });
  }

  /* ---------- quién reacciona con quién ---------- */
  function toma(f) { const tok = f.gTok = {}; clearTimeout(f.mt); clearTimeout(f.gt); return () => f.gTok === tok; }
  function pone(f, modo, cara) { f.modo = modo; ps(f.ix).t0 = JG.tiempo; if (cara) f.gesto(cara); }
  function suelta(f, vivo) { if (!vivo()) return; f.gTok = null; f.modo = null; f.gesto('feliz'); }
  // los que están cerca voltean a ver: se ríen de una pérdida o les da envidia una estrella
  function rivales(f, tipo, R = 11, dur = 1.7) {
    let n = 0;
    for (const q of JG.QUIEN) {
      const g = JG.figs[q]; if (!g || g === f || !g.visible || g.anda || g.modo || g.gTok || g === HUD.foco) continue;
      const dx = f.position.x - g.position.x, dz = f.position.z - g.position.z; if (dx * dx + dz * dz > R * R) continue;
      const tok = g.gTok = {}, an = Math.atan2(dx, dz), m = tipo === 'risa' ? 'burla' : 'envidia'; g.mira = an; pone(g, m, tipo === 'risa' ? 'risa' : 'enojo'); clearTimeout(g.gt); n++;
      ps(g.ix).hy = 0; JG.tw(dur * rnd(.85, 1.1) + n * .1, () => { }).then(() => { if (g.gTok !== tok) return; g.gTok = null; if (g.modo === m) g.modo = null; if (g.mira === an) g.mira = null; g.gesto('feliz'); });
    }
    if (n && tipo === 'risa') JG.tw(.25, () => { }).then(() => son('risita'));
  }

  /* ---------- las reacciones ---------- */
  const R = {};
  R.turno = async (f, x, vivo) => {
    const m0 = f.mira; f.mira = null; pone(f, 'saluda', 'risa'); son('boing'); brinco(f, .3, .42);
    await dura(.95); if (f.mira === null) f.mira = m0; suelta(f, vivo);
  };
  R.gana = async (f, x, vivo) => {
    const n = Math.max(1, x.n | 0 || 3), k = clamp(Math.round(2 + n * .8), 3, 14);
    pone(f, 'listo', 'feliz'); fuente(f, k, 1 + Math.min(.3, n * .02));
    await dura(.32); if (!vivo()) return; pone(f, 'brinca', 'risa'); await brinco(f, .32 + Math.min(.3, n * .025), .5);
    if (n >= 6 && vivo()) await brinco(f, .28, .42);
    if (!vivo()) return; chispas(cab(f, -.2), 8, .35); pone(f, baile(f)); await dura(.5); suelta(f, vivo);
  };
  R.pierde = async (f, x, vivo) => {
    const n = Math.max(1, x.n | 0 || 3), k = clamp(n, 2, 12);
    pone(f, 'bolsillo', 'wow'); await dura(.3); if (!vivo()) return;
    derrama(f, k, 1); son('derrame', { n: k });
    await dura(.32); if (!vivo()) return; pone(f, 'decae', 'triste'); son('snif'); gotas(f, 1); if (n >= 3) rivales(f, 'risa');
    await dura(1.05); suelta(f, vivo);
  };
  R.trading = async (f, x, vivo) => {
    const n = Math.max(1, x.n | 0 || 10), k = clamp(Math.round(n * .8), 8, 22);
    grafica(f, 2.6); son('trading'); pone(f, 'miraArriba', 'wow');
    await dura(.95); if (!vivo()) return;
    pone(f, 'cabeza', 'enojo'); derrama(f, k, 1.6); son('derrame', { n: 14 }); apachurra(f, 1.2);
    await dura(.45); if (!vivo()) return; rivales(f, 'risa', 13, 2); gotas(f, 2); vapor(f, 2);
    await dura(.65); if (!vivo()) return; pone(f, 'decae', 'triste'); son('snif');
    await dura(.75); suelta(f, vivo);
  };
  R.estrella = async (f, x, vivo) => {
    son('fanfarria'); estrellaGrande(f, 2.1); pone(f, baile(f), 'risa'); confeti(f, 90); son('confeti'); rivales(f, 'envidia', 14, 2.3); chispas(cab(f, .3), 10, .4);
    await dura(.95); if (!vivo()) return; confeti(f, 60, 3.1);
    await dura(1.35); suelta(f, vivo);
  };
  const TRAMPA = {
    ola: async (f, x, vivo) => { gotas(f, 18, 'ola'); son('chapuzon'); pone(f, 'tirita', 'wow'); apachurra(f, 1.2); await dura(.5); if (!vivo()) return; f.gesto('triste'); gotas(f, 1); await dura(1.0); },
    bloqueo: async (f, x, vivo) => { pone(f, 'pisotea', 'enojo'); son('grr'); enojo(f, 1.5); vapor(f, 4); for (let i = 0; i < 3 && vivo(); i++) { await dura(i ? .37 : .2); son('zas'); polvo(f.position, 5, '#efe2cd', { sp: 1.3, s: .16 }); } await dura(.4); if (vivo()) pone(f, 'berrinche'); await dura(.4); },
    ciclope: async (f, x, vivo) => { pone(f, 'susto', 'wow'); son('susto'); brinco(f, .45, .45); gotas(f, 3); await dura(.6); if (!vivo()) return; pone(f, 'tirita', 'triste'); await dura(.9); },
    telarana: async (f, x, vivo) => { telarana(f, 1.8); pone(f, 'atrapado', 'enojo'); son('grr'); await dura(1.0); if (!vivo()) return; f.gesto('triste'); await dura(.8); },
    derrumbe: async (f, x, vivo) => { polvo(f.position, 10, '#d9c3a1', { sp: 2.4, s: .3, vy: 1.2 }); son('zas'); apachurra(f, 1.5); mareo(f, 1.7); pone(f, 'mareo', 'triste'); await dura(.3); son('mareo'); await dura(1.4); },
    videollamada: async (f, x, vivo) => { son('timbre'); telefono(f, 1.9); pone(f, 'telefono', 'wow'); await dura(.6); if (!vivo()) return; f.gesto('normal'); await dura(.8); if (!vivo()) return; f.gesto('triste'); await dura(.5); },
    lava: async (f, x, vivo) => { pone(f, 'quema', 'wow'); son('quema'); for (let i = 0; i < 3 && vivo(); i++) { polvo(f.position, 4, '#7d7570', { sp: .5, vy: 2.4, s: .2, vida: 1.2 }); await brinco(f, .22, .36); } if (vivo()) f.gesto('triste'); await dura(.35); },
    mareo: async (f, x, vivo) => { mareo(f, 1.7); pone(f, 'mareo', 'triste'); son('mareo'); await dura(1.6); },
    // la cáscara de plátano: resbala, cae de lado, ve estrellitas y se levanta enojado
    cascara: async (f, x, vivo) => {
      const r = raiz(f); r.usa++; pone(f, 'cae', 'wow'); son('boing'); brinco(f, .3, .4);
      await JG.tw(.4, k => { r.rz = 1.25 * ss(.2, 1, k); r.x = .25 * ss(0, 1, k); }); polvo(f.position, 6, '#efe2cd', { sp: 1.2, s: .14 }); son('zas'); mareo(f, 1.3);
      if (vivo()) pone(f, 'mareo', 'triste'); await dura(.8);
      await JG.tw(.3, k => { r.rz = 1.25 * (1 - ss(0, 1, k)); r.x = .25 * (1 - k); if (k >= 1) { r.rz = r.x = 0; r.usa = Math.max(0, r.usa - 1); } });
      if (vivo()) { pone(f, 'berrinche', 'enojo'); enojo(f, .9); son('grr'); } await dura(.6);
    }
  };
  R.trampa = async (f, x, vivo) => { if (x.sub === 'trading') return R.trading(f, x, vivo); await (TRAMPA[x.sub] || TRAMPA.mareo)(f, x, vivo); suelta(f, vivo); };
  R.robado = async (f, x, vivo) => {
    const k = clamp(x.n | 0 || 4, 2, 8), de = x.de && x.de.isObject3D ? x.de : null;
    pone(f, 'pisotea', 'enojo'); son('grr'); vuelan(f, de, k); enojo(f, 1.5); vapor(f, 4);
    for (let i = 0; i < 3 && vivo(); i++) { await dura(i ? .37 : .2); son('zas'); polvo(f.position, 5, '#efe2cd', { sp: 1.3, s: .16 }); }
    await dura(.5); suelta(f, vivo);
  };
  R.roba = async (f, x, vivo) => {
    const k = clamp(x.n | 0 || 4, 2, 8), de = x.de && x.de.isObject3D ? x.de : null;
    pone(f, 'risita', 'risa'); son('risita');
    if (de) vuelan(de, f, k, i => { if (i % 2 === 0) son('tin', { k: i }); raiz(f).pul = 1; }); else llueven(f, k);
    await dura(.6); if (!vivo()) return; f.gesto('guiño'); await dura(.8); suelta(f, vivo);
  };
  R['duelo-gana'] = async (f, x, vivo) => { pone(f, 'victoria', 'risa'); son('brilla'); confeti(f, 40); await brinco(f, .4, .5); if (!vivo()) return; await brinco(f, .3, .42); chispas(cab(f), 10); await dura(.5); suelta(f, vivo); };
  R['duelo-pierde'] = async (f, x, vivo) => { pone(f, 'decae', 'triste'); son('snif'); gotas(f, 2); await dura(1.4); suelta(f, vivo); };
  R.puerta = async (f, x, vivo) => {
    pone(f, 'brinca', 'risa'); son('boing'); await brinco(f, .9, .75, TAU); if (!vivo()) return;
    chispas(cab(f, -.2), 14, .4, 1.1); polvo(f.position, 6, '#fff6e2', { sp: 1.6, s: .15 }); pone(f, baile(f)); await dura(.7); suelta(f, vivo);
  };
  R.objeto = async (f, x, vivo) => { pone(f, 'alza', 'wow'); icono(f, x.id || 'doble', 1.15); son('brilla'); await dura(1.2); suelta(f, vivo); };
  R.mini = async (f, x, vivo) => {
    const l = x.lugar | 0;
    if (l === 1) { pone(f, baile(f), 'risa'); confeti(f, 60); son('confeti'); await dura(2.2); }
    else if (l === 2) { pone(f, 'aplaude', 'feliz'); await dura(1.4); }
    else if (l === 3) { pone(f, 'encoge', 'normal'); await dura(1.2); }
    else { pone(f, 'berrinche', 'enojo'); son('grr'); await dura(.8); if (!vivo()) return; f.gesto('triste'); await dura(.8); }
    suelta(f, vivo);
  };
  // la ceremonia final: cada quien se queda en su pose (no se suelta)
  R.final = async (f, x, vivo) => {
    const l = x.lugar | 0;
    if (l === 1) { pone(f, baile(f), 'risa'); confeti(f, 80); son('confeti'); for (const s of [1.2, 1.3]) { await dura(s); if (!vivo()) return; confeti(f, 60, 3.2); chispas(cab(f, .2), 10, .5); } }
    else if (l === 2) { pone(f, 'aplaude', 'feliz'); await dura(2.5); }
    else if (l === 3) { pone(f, 'encoge', 'normal'); await dura(1.2); if (vivo()) pone(f, 'aplaude', 'feliz'); await dura(1.3); }
    else { pone(f, 'llora', 'triste'); let t = 0; adorno(dt => { t += dt; if (f.modo !== 'llora' || !f.visible) return false; if (t > .7) { t = 0; gotas(f, 2, 'llanto'); } }); await dura(2.5); }
  };
  // el motor al caer en una casilla: apachurrón, anillo del color de la casilla y, en azules y rojas, la primera cara
  R.aterriza = async (f, x, vivo) => {
    const n = x.nodo; if (!n) return; const tp = (typeof TABLERO !== 'undefined' && TABLERO.TIPOS[n.tipo]) || {};
    anillo(n, tp.c || '#ffffff'); polvo(f.position, 6, '#fff6e2', { sp: 1.1, s: .12, vy: .3 }); son('pisa');
    if (n.tipo === 'azul') { apachurra(f, 1); f.gesto('risa'); await dura(.12); if (!vivo()) return; pone(f, 'brinca'); await brinco(f, .28, .42); }
    else if (n.tipo === 'roja') { await apachurra(f, 1.3); if (!vivo()) return; pone(f, 'decae', 'triste'); await dura(.55); }
    else await apachurra(f, 1);
    suelta(f, vivo);
  };

  // las reacciones grandes se ven de frente: el muñeco se da la vuelta hacia la cámara mientras dura (la cámara no se mueve) y luego vuelve a mirar su camino
  const DE_FRENTE = new Set(['gana', 'pierde', 'trading', 'trampa', 'robado', 'roba', 'duelo-gana', 'duelo-pierde', 'estrella', 'objeto']);
  function deFrente(f) {
    if (f.anda) return null; if (!f.frTok) { if (f.mira == null) return null; f.frM0 = f.mira; }   // si ya estaba de frente por otra reacción, la nueva se queda con el turno
    const tok = f.frTok = {}, g = f.gTok; f.mira = null;
    // si otra reacción le ganó al muñeco (por ejemplo la del final), se queda como lo dejó esa
    return () => { if (f.frTok !== tok) return; f.frTok = null; if (f.gTok && f.gTok !== g) return; if (f.mira === null && !f.anda) f.mira = f.frM0; };
  }
  function reacciona(f, tipo, extra) {
    try {
      if (!f || !f.isObject3D || turbo() || !R[tipo] || typeof JG === 'undefined' || !JG.W) return Promise.resolve();
      init(); const vivo = toma(f), vuelve = DE_FRENTE.has(tipo) ? deFrente(f) : null;
      return Promise.resolve(R[tipo](f, extra || {}, vivo)).catch(e => { console.error('GESTO ' + tipo, e); }).then(() => { if (vuelve) vuelve(); });
    } catch (e) { console.error('GESTO ' + tipo, e); return Promise.resolve(); }
  }

  /* ---------- cada cuadro: partículas, adornos, saltos y la vida de los que esperan ---------- */
  const VAR = [['peso', 2.2, 3], ['pie', 1.8, 2], ['mira', 2.4, 3], ['estira', 1.6, 1], ['bosteza', 1.5, 1], ['reloj', 1.5, 2]];
  function modo(f) {
    if (f.anda) return f.anda;
    const m = f.modo;
    if (m) return m === 'festeja' ? baile(f) : m === 'triste' ? 'triste2' : m;
    if (f === HUD.foco) return f.dadoArriba ? 'listo' : false;
    return 'espera';
  }
  function vida(t, dt0) {
    const E = HUD.E, dt = E.pausa ? 0 : dt0 * E.vel, cam = JG.cam;
    if (calienta && --calienta === 0) for (const P of pools) { P.m.count = 0; P.m.visible = false; }
    if (listo && dt > 0 && !calienta) { for (const P of pools) mueve(P, dt, cam); for (let i = ADS.length - 1; i >= 0; i--) { let r; try { r = ADS[i](dt); } catch (e) { console.error('GESTO adorno', e); r = false; } if (r === false) ADS.splice(i, 1); } }
    const foco = HUD.foco;
    for (const q of JG.QUIEN) {
      const f = JG.figs[q]; if (!f || !f.visible) continue;
      // el muñeco entero: saltos de las reacciones + el movimiento de los bailes + el latido al recibir monedas
      const r = f.gx, m = f.modo, baila = !f.anda && (m === 'festeja' || (typeof m === 'string' && m.startsWith('baila-')));
      if (r || baila) {
        const g = raiz(f); if (baila) danza(f, g, t); else g.dy = g.dx = g.dry = 0;
        g.pul = Math.max(0, g.pul - dt * 5); const pu = 1 + .07 * Math.sin(g.pul * PI) * (g.pul > 0 ? 1 : 0);
        const activo = g.usa > 0 || baila || g.pul > 0;
        if (activo || g.sucio) { f.fig.position.set(g.x + g.dx, g.y + g.dy, 0); f.fig.rotation.set(0, g.ry + g.dry, g.rz); f.fig.scale.set(g.sx * pu, g.sy * pu, g.sx * pu); g.sucio = activo; }
      }
      // los que esperan: la cabeza sigue al que juega y de vez en cuando hacen algo
      const st = ps(f.ix); let hy = 0;
      if (foco && foco !== f && foco.visible) { const dx = foco.position.x - f.position.x, dz = foco.position.z - f.position.z; if (dx * dx + dz * dz < 900) hy = clamp(angdif(Math.atan2(dx, dz), f.rotation.y), -1.05, 1.05); }
      st.hy += (hy - st.hy) * (1 - Math.exp(-dt0 * 3));
      if (f.anda || f.modo || f === foco || E.turbo) { if (st.v === 'bosteza' && f.fig.cara && f.fig.cara.st.g === 'wow' && !f.modo) f.gesto('feliz'); st.v = ''; continue; }
      if (st.v) { const d = (VAR.find(v => v[0] === st.v) || [0, 2])[1]; if (t - st.vt > d) { if (st.v === 'bosteza' && f.fig.cara && f.fig.cara.st.g === 'wow') f.gesto('feliz'); st.v = ''; } }
      else if (t > st.sig) {
        const ops = VAR.filter(v => v[0] !== 'reloj' || f.who === 'lucho'), tot = ops.reduce((a, v) => a + v[2], 0); let x = Math.random() * tot, e = ops[0];
        for (const v of ops) { x -= v[2]; if (x <= 0) { e = v; break; } }
        st.v = e[0]; st.vt = t; st.sig = t + e[1] + rnd(2.5, 7);
        if (st.v === 'bosteza') { if (f.fig.cara && f.fig.cara.st.g === 'feliz' && !f.fig.cara.st.wink) f.gesto('wow'); else st.v = 'peso'; }
      }
    }
  }
  let enganchado = false;
  // al arrancar se arman las partículas y se compilan sus materiales de una vez (así la primera reacción no da un tirón)
  function arranca() { if (enganchado) return; enganchado = true; JG.cadaCuadro(vida); try { if (init()) precompila(); } catch (e) { console.error('GESTO', e); } }
  // se dibujan de verdad un par de cuadros con una sola partícula de tamaño cero: así se compilan con el mismo camino que usa el juego (sombras y efectos incluidos)
  let calienta = 0; const M0 = new T.Matrix4().makeScale(1e-5, 1e-5, 1e-5);
  function precompila() { for (const P of pools) { P.m.count = 1; P.m.setMatrixAt(0, M0); P.m.instanceMatrix.needsUpdate = true; P.m.visible = true; } calienta = 3; }
  // para las pruebas: cuántas partículas y adornos hay vivos
  const cuenta = () => ({ monedas: MON ? MON.ps.length : 0, confeti: CON ? CON.ps.length : 0, chispas: CHI ? CHI.ps.length : 0, polvo: POL ? POL.ps.length : 0, gotas: GOT ? GOT.ps.length : 0, adornos: ADS.length });

  // avance de una pose por fases (0 a 1), como el lanzamiento del dado: el motor lo lleva con su propio reloj
  const fase = (f, k) => { if (f) ps(f.ix).k = k; };
  return { reacciona, modo, arranca, cuenta, tipos: Object.keys(R), fase, brinco, apachurra, chispas, polvo, confeti, anillo };
})();
