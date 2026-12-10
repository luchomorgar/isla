'use strict';
/* Minijuego "Tanquecitos".
   Cada quien maneja un tanque de juguete dentro de un corral de castillos de arena, en la playa. Las balas son lentas y gordas,
   y rebotan dos veces en las paredes (¡también le pueden pegar a quien las tiró!). Tres golpes y quedas fuera.
   Las cajas que caen en paracaídas dan un escudo o un disparo triple. Al minuto sube la marea y el corral se queda sin
   arena seca: gana el último tanque que quede.
   Controles: la palanca o las teclas llevan el tanque (gira hacia donde empujas y avanza); un botón dispara. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const AX = 11.5, AZ = 7;            // mitad del corral: de pared a pared mide 23 × 14
  const RT = .8, RS = .27;            // radio del tanque y de la bala
  const VEL = 4.5, GIRO = 7.5;        // qué tan rápido avanza y gira el tanque
  const VB = 6.8, REB = 2;            // velocidad de la bala y cuántas veces rebota
  const CD = .8, VIDAS = 3, INV = 1.3; // recarga, golpes que aguanta y segundos de parpadeo tras un golpe
  const BOCA = 1.25;                  // de dónde sale la bala, medido desde el centro del tanque
  const ABRE = .2;                    // qué tanto se abre el disparo triple (radianes)
  const TIEMPO = 60, MAREA = 10;      // al minuto sube la marea; MAREA segundos después ya no queda arena seca
  const PASO = 1 / 120, PX = 300, PZ = -70;
  // Máquinas: fácil, normal y difícil. react = cada cuánto deciden; ruido = qué tan mal apuntan; ade = cuánto se adelantan al paso del otro;
  // banco = rebotes que saben usar; esq = esquivan balas; hor = con cuánta anticipación las ven; seg = revisan que su bala no les regrese;
  // caja = ganas de ir por cajas; loco = disparan porque sí; tol = qué tan alineadas disparan; dist = a qué distancia pelean; lado = se mueven de lado al pelear.
  const NIV = [
    { react: .3, ruido: .36, ade: .2, banco: 0, esq: .64, hor: .85, seg: 0, caja: .4, loco: .05, tol: .18, dist: 5, lado: 0, cad: [1.8, 4.2], cerca: 2.8, azar: 1.3 },
    { react: .2, ruido: .16, ade: .75, banco: 1, esq: .78, hor: 1.05, seg: .8, caja: .7, loco: .01, tol: .09, dist: 6.5, lado: .7, cad: [.8, 2.6], cerca: 4.2, azar: .5 },
    { react: .11, ruido: .05, ade: 1, banco: 2, esq: .85, hor: 1.4, seg: 1, caja: 1, loco: 0, tol: .05, dist: 7.5, lado: 1, cad: [.35, 1.5], cerca: 5, azar: .25 }
  ];
  // Paredes de castillo (no se rompen): centro, mitad de ancho y mitad de fondo. Todo es simétrico: las cuatro esquinas son iguales.
  const MUROS = [];
  for (const s of [1, -1]) { MUROS.push({ x: 0, z: s * (AZ - 1.4), hx: .6, hz: 1.4 }, { x: s * (AX - 1.5), z: 0, hx: 1.5, hz: .6 }); for (const u of [1, -1]) MUROS.push({ x: s * 4.9, z: u * 2.5, hx: .75, hz: .75 }); }
  // Torres de cubeta (se deshacen con dos balazos)
  const TORRES = [[2.4, 0], [-2.4, 0]], RTO = .68;
  for (const s of [1, -1]) for (const u of [1, -1]) TORRES.push([s * 6.7, u * 5.2], [s * 9.4, u * 2.4]);
  const SITIOS = [[0, 0], [0, 2.8], [0, -2.8], [6.3, 0], [-6.3, 0]];   // donde caen las cajas: siempre igual de lejos de dos esquinas (o de las cuatro)
  const ESQ = [[-1, -1], [1, -1], [1, 1], [-1, 1]], SAL = [9.3, 5];     // esquinas de salida
  const GC = .5, GX = Math.round(AX * 2 / GC), GZ = Math.round(AZ * 2 / GC), GN = GX * GZ;   // rejilla con la que las máquinas buscan camino

  /* ---------- piezas que no dependen de la partida ---------- */
  const orilla = x => Math.min(-11.8 + .022 * x * x + .8 * Math.sin(x * .3 + .7) + .4 * Math.sin(x * .62 + 2.1), 14);   // hasta dónde llega la arena (en z) según x: el corral está en una punta de la playa
  const ss = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const textura = c => { const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; return x; };
  const COR = 'M12 21.4C5.2 15.7 1.4 12 1.4 7.6 1.4 4.3 3.9 2 6.9 2c2 0 3.8 1 5.1 2.7C13.3 3 15.1 2 17.1 2c3 0 5.5 2.3 5.5 5.6 0 4.4-3.8 8.100-10.6 13.8z'.replace('8.100', '8.1');
  function corazones(padre) {
    const s = MINI.el('span', 'tq-cor', null, padre), l = [], NS = 'http://www.w3.org/2000/svg';
    for (let i = 0; i < VIDAS; i++) { const v = document.createElementNS(NS, 'svg'), c = document.createElementNS(NS, 'path'); v.setAttribute('viewBox', '0 0 24 23'); c.setAttribute('d', COR); v.appendChild(c); s.appendChild(v); l.push(v); }
    return l;
  }
  // Funde todas las piezas de un grupo en una o dos mallas (mate y con barniz), con el color en los vértices. El grupo no debe colgar de nada.
  function funde(grupo, o) {
    grupo.updateMatrixWorld(true);
    const acc = [null, null], v = new T.Vector3(), nm = new T.Matrix3(), c = new T.Color(), sal = new T.Group();
    grupo.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry, p = g.attributes.position, nr = g.attributes.normal, vc = g.attributes.color, k = m.material.clearcoat > 0 ? 1 : 0, s = acc[k] || (acc[k] = { pos: [], nor: [], col: [], idx: [] }), base = s.pos.length / 3;
      nm.getNormalMatrix(m.matrixWorld); c.copy(m.material.color);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); s.pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); s.nor.push(v.x, v.y, v.z);
        if (vc) s.col.push(c.r * vc.getX(i), c.g * vc.getY(i), c.b * vc.getZ(i)); else s.col.push(c.r, c.g, c.b);
      }
      if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) s.idx.push(base + ix[i]); } else for (let i = 0; i < p.count; i++) s.idx.push(base + i);
    });
    acc.forEach((s, k) => {
      if (!s) return; const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(s.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(s.nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(s.col, 3)); g.setIndex(s.idx);
      const m = new T.Mesh(g, k ? o.brillo : o.mate); m.castShadow = o.sombra !== false; m.receiveShadow = true; sal.add(m);
    });
    return sal;
  }
  // Pinta una geometría por gajos (sombrillas, pelotas de playa, flotadores): n gajos alrededor del eje, alternando colores.
  function gajos(geo, n, cols, plano) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, cc = [], cs = cols.map(c => new T.Color(c));
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = plano ? (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 : (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const q = cs[Math.floor((Math.atan2(y, x) + PI) / TAU * n + 1e-4) % n % cs.length]; for (let k = 0; k < 3; k++) cc.push(q.r, q.g, q.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); if (g !== geo) geo.dispose(); return g;
  }
  const EJE = new T.Vector3(0, 1, 0), VA = new T.Vector3();
  // un palito entre dos puntos
  function palo(K, a, b, r, c, o) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = K.cyl(r, r, +L.toFixed(2), c, o);
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(EJE, VA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()); return m;
  }
  const CSS = `
.tq-vida { position: absolute; left: 0; top: 0; will-change: transform; display: flex; align-items: center; gap: 5px; font: 600 12.5px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border: 2.5px solid #fff; border-radius: 99px; padding: 3px 8px 4px 9px; box-shadow: 0 3px 8px rgba(60, 30, 10, .3); white-space: nowrap; }
.tq-vida::after { content: ''; position: absolute; left: 50%; bottom: -8px; width: 0; height: 0; margin-left: -6px; border: 6px solid transparent; border-top: 7px solid #fff; border-bottom: 0; }
.tq-cor { display: inline-flex; gap: 1.5px; align-items: center; }
.tq-cor svg { display: block; width: 13px; height: 12.5px; fill: #fff; overflow: visible; }
.tq-cor svg.tq-no { fill: rgba(40, 20, 10, .34); }
.tq-cor svg.tq-pum { animation: tq-pum .55s cubic-bezier(.2, 1.4, .4, 1) both; }
.mn-chip .tq-cor { margin-left: 1px; }
.mn-chip .tq-cor svg { width: 16px; height: 15px; fill: var(--c); }
.mn-chip .tq-cor svg.tq-no { fill: #e6d8ca; }
.mn-chip.mn-out .tq-cor { display: none; }
.tq-mas { font: 600 11px/1 Fredoka, Nunito, sans-serif; color: var(--c); background: #fff; border-radius: 99px; padding: 2px 6px; margin-right: -3px; }
.tq-reloj { display: flex; align-items: center; justify-content: center; gap: 6px; min-width: 74px; padding: 0 14px 3px; background: var(--pan); border-radius: 99px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(110, 60, 30, .18); font: 600 25px/1 Fredoka, Nunito, sans-serif; color: var(--ink); font-variant-numeric: tabular-nums; }
.tq-reloj i { display: block; width: 15px; height: 15px; border-radius: 50%; border: 3px solid currentColor; position: relative; opacity: .8; margin-top: 3px; }
.tq-reloj i::after { content: ''; position: absolute; left: 3px; top: 0; width: 3px; height: 6px; background: currentColor; border-radius: 2px; }
.tq-reloj.tq-poco { color: #e2501c; animation: tq-late .5s ease-in-out infinite alternate; }
.tq-reloj.tq-mar { background: #1d9fd0; color: #fff; font-size: 17px; padding: 0 16px 2px; box-shadow: 0 3px 0 #1479a3, 0 8px 18px rgba(20, 90, 130, .3); }
.tq-reloj.tq-mar i { display: none; }
.tq-flota { position: absolute; left: 0; top: 0; font: 600 21px/1 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 5px var(--c); paint-order: stroke fill; white-space: nowrap; animation: tq-flota 1s ease-out both; }
@keyframes tq-flota { 0% { opacity: 0; transform: translate(-50%, 0) scale(.5); } 18% { opacity: 1; transform: translate(-50%, -20px) scale(1.12); } 70% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -62px) scale(1); } }
@keyframes tq-pum { 0% { transform: scale(2.1); fill: #fff; } 100% { transform: scale(1); } }
@keyframes tq-late { from { transform: scale(1); } to { transform: scale(1.09); } }
@media (max-height: 520px) { .tq-reloj { font-size: 19px; min-width: 58px; padding: 0 10px 2px; } .tq-reloj.tq-mar { font-size: 14px; } .mn-chip .tq-cor svg { width: 12px; height: 11.5px; } .tq-vida { font-size: 11px; padding: 2px 6px 3px 7px; } .tq-cor svg { width: 11px; height: 10.5px; } }
@media (max-width: 760px) { .mn-chip .tq-cor svg { width: 12px; height: 11.5px; } .tq-reloj { font-size: 20px; min-width: 60px; padding: 0 10px 2px; } }
`;

  MINI.registra({ id: 'tanques', n: 'Tanquecitos', d: 'Dispara a los demás tanques. Las balas rebotan en las paredes: con tres golpes quedas fuera.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(36, 16 / 9, .5, 560);
    let azCam = 0;   // hacia dónde mira la cámara (en celular parado, de costado): la palanca se gira igual
    const muros = MUROS, torres = TORRES.map((q, i) => ({ i, x: q[0], z: q[1], r: RTO, hp: 2 }));

    /* ---------- jugadores: cada quien en una esquina, al azar (así ningún asiento sale mejor que otro) ---------- */
    const esqs = n === 2 ? (Math.random() < .5 ? [0, 2] : [1, 3]) : [0, 1, 2, 3];
    for (let i = esqs.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)), w = esqs[i]; esqs[i] = esqs[k]; esqs[k] = w; }
    const P = jug.map((j, i) => {
      const e = ESQ[esqs[i]], x = e[0] * SAL[0], z = e[1] * SAL[1], niv = j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2);
      return {
        j, i, esq: esqs[i], x, z, a: Math.atan2(-x, -z), v: 0, vx: 0, vz: 0, kx: 0, kz: 0, xa: x, za: z, vid: VIDAS, vivo: true, tF: 0, cd: .5, inv: 0, esc: false, tri: 0, aci: 0, agua: 0, hum: j.humano, niv,
        ctl: { x: 0, z: 0, fuego: false, pide: 0 },
        ia: { t: Math.random() * .3, obj: null, tiro: null, err: (Math.random() - .5) * 2 * NIV[niv].ruido, lado: Math.random() < .5 ? 1 : -1, ladoT: 0, amId: -1, amOk: false, ex: 0, ez: 0, calma: 1 + Math.random(), ban: null, banV: 0, banT: 0, caja: null, df: pr || !j.humano ? new Int16Array(GN) : null, navT: 0, gx: 99, gz: 99, ver: -1, atasco: 0, libT: 0, lx: 0, lz: 0, px: 0, pz: 0, pT: 0 },
        ret: 0, sq: 0, gol: 0, fel: 0, luz: 0
      };
    });
    const balas = []; for (let i = 0; i < 72; i++) balas.push({ i, viva: false, x: 0, z: 0, vx: 0, vz: 0, d: null, reb: 0, ed: 0, id: 0 });
    const cajas = [], mar = { on: false, k: 1 }, est = { tiros: 0, dir: 0, ban: 0, pro: 0, agua: 0, esc: 0, cajas: 0, choq: 0, torres: 0 };
    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, lento = 1, congela = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, apuro = false, nBal = 0, nCaj = 0, nViv = n, tCaja = 6 + Math.random() * 3, verRej = 0;
    const fin = new Promise(r => { finOk = r; }), fuera = [], caidos = [];

    /* ---------- geometría: por dónde pasa una bala ---------- */
    const RY = { t: 0, eje: 0, tor: null };
    // Desde (x, z) hacia (dx, dz): cuánto avanza una bala hasta tocar algo. Deja en RY si fue una torre y, si no, de qué lado rebota (0 = cambia x, 1 = cambia z).
    function rayo(x, z, dx, dz) {
      let tm = 1e9, eje = 0, tor = null;
      if (dx > 1e-9) { const k = (AX - RS - x) / dx; if (k < tm) { tm = k; eje = 0; } } else if (dx < -1e-9) { const k = (-AX + RS - x) / dx; if (k < tm) { tm = k; eje = 0; } }
      if (dz > 1e-9) { const k = (AZ - RS - z) / dz; if (k < tm) { tm = k; eje = 1; } } else if (dz < -1e-9) { const k = (-AZ + RS - z) / dz; if (k < tm) { tm = k; eje = 1; } }
      for (let i = 0; i < muros.length; i++) {
        const b = muros[i], HX = b.hx + RS, HZ = b.hz + RS; let t0 = -1e9, t1 = 1e9, ej = 0;
        if (Math.abs(dx) < 1e-9) { if (Math.abs(x - b.x) >= HX) continue; } else { let a = (b.x - HX - x) / dx, c = (b.x + HX - x) / dx; if (a > c) { const w = a; a = c; c = w; } t0 = a; t1 = c; }
        if (Math.abs(dz) < 1e-9) { if (Math.abs(z - b.z) >= HZ) continue; } else { let a = (b.z - HZ - z) / dz, c = (b.z + HZ - z) / dz; if (a > c) { const w = a; a = c; c = w; } if (a > t0) { t0 = a; ej = 1; } if (c < t1) t1 = c; }
        if (t0 <= t1 && t0 >= -1e-4 && t0 < tm) { tm = t0; eje = ej; tor = null; }
      }
      for (let i = 0; i < torres.length; i++) {
        const q = torres[i]; if (q.hp <= 0) continue;
        const ox = q.x - x, oz = q.z - z, b = ox * dx + oz * dz; if (b <= 0) continue;
        const R = q.r + RS, c2 = ox * ox + oz * oz - b * b; if (c2 >= R * R) continue;
        const k = b - Math.sqrt(R * R - c2); if (k >= 0 && k < tm) { tm = k; tor = q; }
      }
      RY.t = tm = Math.max(0, tm); RY.eje = eje; RY.tor = tor; return tm;
    }
    // El camino completo de una bala a la que le quedan `reb` rebotes: deja los puntos en TR.
    const TR = { n: 0, x: new Float32Array(REB + 3), z: new Float32Array(REB + 3) };
    function traza(x, z, dx, dz, reb) {
      let k = 0; TR.x[0] = x; TR.z[0] = z;
      for (;;) { const d = rayo(x, z, dx, dz); x += dx * d; z += dz * d; k++; TR.x[k] = x; TR.z[k] = z; if (RY.tor || k > reb) break; if (RY.eje === 0) dx = -dx; else dz = -dz; }
      return TR.n = k;
    }
    const DS = { u: 0 };
    function dseg(px, pz, x0, z0, x1, z1) { const ex = x1 - x0, ez = z1 - z0, l2 = ex * ex + ez * ez, u = l2 > 1e-9 ? clamp(((px - x0) * ex + (pz - z0) * ez) / l2, 0, 1) : 0; DS.u = u; return Math.hypot(x0 + ex * u - px, z0 + ez * u - pz); }
    // ¿A quién le pegaría una bala que sale de p con ángulo a? Deja en EV a quién, en cuánto tiempo, en qué tramo, y si antes le regresa a quien dispara.
    const EV = { q: null, t: 0, tramo: 0, propio: false };
    function evalua(p, a, reb, ade) {
      const ns = traza(p.x, p.z, Math.sin(a), Math.cos(a), reb); let largo = 0; EV.q = null; EV.propio = false; EV.t = 0; EV.tramo = 0;
      for (let k = 0; k < ns; k++) {
        const x0 = TR.x[k], z0 = TR.z[k], x1 = TR.x[k + 1], z1 = TR.z[k + 1], L = Math.hypot(x1 - x0, z1 - z0); let mu = 2, mq = null;
        for (let i = 0; i < n; i++) {
          const q = P[i]; if (q === p || !q.vivo) continue;
          dseg(q.x, q.z, x0, z0, x1, z1); const tt = (largo + DS.u * L) / VB * ade;
          if (dseg(q.x + q.vx * tt, q.z + q.vz * tt, x0, z0, x1, z1) < RT * .8 && DS.u < mu) { mu = DS.u; mq = q; }
        }
        if (k > 0 && dseg(p.x, p.z, x0, z0, x1, z1) < RT + RS + .5 && DS.u < mu) { EV.propio = true; return; }
        if (mq) { EV.q = mq; EV.t = (largo + mu * L) / VB; EV.tramo = k; return; }
        largo += L;
      }
    }
    // Balas que me pueden alcanzar pronto: apunto dónde va a estar cada una en los próximos instantes.
    const NM = 18, DTM = .08, MB = 12, BX = new Float32Array(MB * NM), BZ = new Float32Array(MB * NM), BID = new Int32Array(MB), HU = { id: -1 }; let nB = 0, nM = 0;
    function mira(p, hor, mias) {
      nB = 0; nM = Math.min(NM, Math.ceil(hor / DTM) + 1); const alc = hor * (VB + VEL) + RT + RS + .5;
      for (let i = 0; i < balas.length && nB < MB; i++) {
        const s = balas[i], nueva = s.d === p && s.reb === 0; if (!s.viva || (nueva && !mias) || Math.hypot(p.x - s.x, p.z - s.z) > alc) continue;
        const nt = traza(s.x, s.z, s.vx / VB, s.vz / VB, REB - s.reb); let k = 0, x0 = TR.x[0], z0 = TR.z[0], x1 = TR.x[1], z1 = TR.z[1], L = Math.hypot(x1 - x0, z1 - z0), ini = 0;
        for (let j = 0; j < nM; j++) {
          const d = j * DTM * VB; while (k < nt - 1 && d > ini + L) { ini += L; k++; x0 = x1; z0 = z1; x1 = TR.x[k + 1]; z1 = TR.z[k + 1]; L = Math.hypot(x1 - x0, z1 - z0); }
          const u = L > 1e-6 ? (d - ini) / L : 2, o = nB * NM + j;
          if (u > 1 || (nueva && k === 0)) { BX[o] = BZ[o] = 1e6; } else { BX[o] = x0 + (x1 - x0) * u; BZ[o] = z0 + (z1 - z0) * u; }   // 1e6 = para entonces ya se deshizo
        }
        BID[nB++] = s.id;
      }
      return nB;
    }
    // Si desde ahora voy hacia (dx, dz) con ese empuje (0 = me quedo), ¿qué tan cerca me pasa la bala que más se me acerca? Deja en HU.id cuál es.
    function hueco(p, dx, dz, mag) {
      const anda = mag > .4, t0 = anda ? Math.abs(angdif(p.a, Math.atan2(dx, dz))) / GIRO * .8 : 0, v = anda ? VEL * .9 : 0; let x = p.x, z = p.z, mn = 1e9, ok = true;
      for (let j = 0; j < nM; j++) {
        const tt = j * DTM;
        if (anda && ok && tt > t0) { const nx = p.x + dx * v * (tt - t0), nz = p.z + dz * v * (tt - t0); if (sitio(nx, nz)) { x = nx; z = nz; } else ok = false; }
        else if (!anda && tt < .12) { x = p.x + p.vx * tt * .6; z = p.z + p.vz * tt * .6; }
        for (let b = 0; b < nB; b++) { const d = Math.hypot(BX[b * NM + j] - x, BZ[b * NM + j] - z); if (d < mn) { mn = d; HU.id = BID[b]; } }
      }
      return mn;
    }

    /* ---------- caminos: una rejilla con lo que estorba y un "campo" que dice cuánto falta para llegar ---------- */
    const blo = new Uint8Array(GN), COLA = new Int16Array(GN), RU = { x: 0, z: 0 };
    function rejilla() {
      const R = RT + .08; verRej++;
      for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
        const x = (i + .5) * GC - AX, z = (j + .5) * GC - AZ; let b = Math.abs(x) > AX - R || Math.abs(z) > AZ - R;
        for (let k = 0; k < muros.length && !b; k++) { const m = muros[k]; b = Math.hypot(Math.max(0, Math.abs(x - m.x) - m.hx), Math.max(0, Math.abs(z - m.z) - m.hz)) < R; }
        for (let k = 0; k < torres.length && !b; k++) { const q = torres[k]; b = q.hp > 0 && Math.hypot(x - q.x, z - q.z) < R + q.r; }
        blo[i + j * GX] = b ? 1 : 0;
      }
    }
    rejilla();
    const celda = (x, z) => clamp(Math.floor((x + AX) / GC), 0, GX - 1) + clamp(Math.floor((z + AZ) / GC), 0, GZ - 1) * GX;
    const sitio = (x, z) => Math.abs(x) < AX && Math.abs(z) < AZ && !blo[celda(x, z)];
    function celdaLibre(x, z) {
      const cx = clamp(Math.floor((x + AX) / GC), 0, GX - 1), cz = clamp(Math.floor((z + AZ) / GC), 0, GZ - 1); if (!blo[cx + cz * GX]) return cx + cz * GX;
      let mejor = -1, md = 1e9;
      for (let r = 1; r <= 4 && mejor < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = cx + i, b = cz + j; if (a < 0 || b < 0 || a >= GX || b >= GZ || blo[a + b * GX]) continue;
        const d = Math.hypot((a + .5) * GC - AX - x, (b + .5) * GC - AZ - z); if (d < md) { md = d; mejor = a + b * GX; }
      }
      return mejor;
    }
    function campo(df, gx, gz) {
      df.fill(-1); const g = celdaLibre(gx, gz); if (g < 0) return; let qi = 0, qn = 0; COLA[qn++] = g; df[g] = 0;
      while (qi < qn) {
        const c = COLA[qi++], d = df[c] + 1, cx = c % GX;
        if (cx > 0 && !blo[c - 1] && df[c - 1] < 0) { df[c - 1] = d; COLA[qn++] = c - 1; }
        if (cx < GX - 1 && !blo[c + 1] && df[c + 1] < 0) { df[c + 1] = d; COLA[qn++] = c + 1; }
        if (c >= GX && !blo[c - GX] && df[c - GX] < 0) { df[c - GX] = d; COLA[qn++] = c - GX; }
        if (c < GN - GX && !blo[c + GX] && df[c + GX] < 0) { df[c + GX] = d; COLA[qn++] = c + GX; }
      }
    }
    function libre(x0, z0, x1, z1) { const m = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .3); for (let k = 1; k <= m; k++) { const u = k / m; if (blo[celda(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u)]) return false; } return true; }
    // Deja en RU el punto al que hay que ir ahora para llegar a (gx, gz) rodeando lo que estorba.
    function ve(p, gx, gz) {
      const ia = p.ia, df = ia.df;
      if (ia.navT <= 0 || ia.ver !== verRej || Math.hypot(gx - ia.gx, gz - ia.gz) > 1.2) { ia.navT = .45 + Math.random() * .2; ia.gx = gx; ia.gz = gz; ia.ver = verRej; campo(df, gx, gz); }
      RU.x = gx; RU.z = gz;
      let c = celdaLibre(p.x, p.z); if (c < 0 || df[c] < 0 || libre(p.x, p.z, gx, gz)) return;
      RU.x = (c % GX + .5) * GC - AX; RU.z = (Math.floor(c / GX) + .5) * GC - AZ;
      for (let k = 0; k < 18 && df[c] > 0; k++) {
        const cx = c % GX, cz = (c - cx) / GX; let nc = -1, nd = df[c];
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          if (!i && !j) continue; const a = cx + i, b = cz + j; if (a < 0 || b < 0 || a >= GX || b >= GZ) continue;
          const q = a + b * GX, d = df[q]; if (d < 0 || d >= nd || (i && j && (blo[a + cz * GX] || blo[cx + b * GX]))) continue; nd = d; nc = q;
        }
        if (nc < 0) break; c = nc; const wx = (c % GX + .5) * GC - AX, wz = (Math.floor(c / GX) + .5) * GC - AZ;
        if (k > 0 && !libre(p.x, p.z, wx, wz)) break; RU.x = wx; RU.z = wz;
      }
    }

    /* ---------- máquinas ---------- */
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl, L = NIV[p.niv];
      ia.t -= h; ia.navT -= h; ia.ladoT -= h; ia.banT -= h; ia.libT -= h; ia.pT -= h;
      // el disparo sale en cuanto el cañón queda donde quería
      if (ia.tiro !== null && p.cd <= 0 && Math.abs(angdif(p.a, ia.tiro)) < L.tol) { c.fuego = true; ia.tiro = null; ia.err = (Math.random() - .5) * 2 * L.ruido; ia.calma = CD + (L.cad[0] + Math.random() * (L.cad[1] - L.cad[0])) * (1.9 - .225 * nViv); }
      ia.calma -= h; const listo = ia.calma <= 0;
      // ¿atorada contra algo?
      if (Math.hypot(c.x, c.z) > .8 && Math.hypot(p.vx, p.vz) < .7) { ia.atasco += h; if (ia.atasco > .7) { ia.atasco = 0; ia.libT = .5 + Math.random() * .4; const a = Math.random() * TAU; ia.lx = Math.sin(a); ia.lz = Math.cos(a); ia.lado = -ia.lado; ia.navT = 0; } } else ia.atasco = Math.max(0, ia.atasco - h * 2);
      if (ia.t > 0) return;
      ia.t = L.react * (.7 + Math.random() * .6);
      let dx = 0, dz = 0, mag = 1, modo = 0;

      // a quién le tiro: al más cercano, sin cambiar de idea a cada rato
      let obj = null, mejor = -1e9;
      for (let i = 0; i < n; i++) { const q = P[i]; if (q === p || !q.vivo) continue; const v = -Math.hypot(q.x - p.x, q.z - p.z) + (ia.obj === q ? 1.5 : 0) - (q.inv > .5 ? 3 : 0) + Math.random() * (p.niv ? .6 : 3); if (v > mejor) { mejor = v; obj = q; } }
      ia.obj = obj;

      // ¿hay tiro? Primero derecho (adelantándome a su paso) y, si no, de rebote.
      let sol = null, directo = false, loVeo = false, dObj = 0, ox = 0, oz = 0;
      if (obj) {
        ox = obj.x - p.x; oz = obj.z - p.z; dObj = Math.hypot(ox, oz) || 1e-3;
        loVeo = rayo(p.x, p.z, ox / dObj, oz / dObj) >= dObj - RT - RS;
        let tt = dObj / VB * L.ade, qx = obj.x + obj.vx * tt, qz = obj.z + obj.vz * tt; tt = Math.hypot(qx - p.x, qz - p.z) / VB * L.ade; qx = obj.x + obj.vx * tt; qz = obj.z + obj.vz * tt;
        const dq = Math.hypot(qx - p.x, qz - p.z) || 1e-3, ad = Math.atan2(qx - p.x, qz - p.z);
        if (rayo(p.x, p.z, (qx - p.x) / dq, (qz - p.z) / dq) >= dq - RT - RS) { sol = ad; directo = true; }
        else if (L.banco && listo) {
          if (ia.banT <= 0) {
            ia.banT = .28 + Math.random() * .25; ia.ban = null; let bt = 1e9; const N = L.banco > 1 ? 40 : 24, a0 = Math.random() * TAU;
            for (let k = 0; k < N; k++) { const a = a0 + k / N * TAU; evalua(p, a, L.banco, L.ade); if (EV.q && !EV.propio && EV.tramo > 0 && EV.t < bt) { bt = EV.t; ia.ban = a; } }
            ia.banV = t + .55;
          }
          if (ia.ban !== null && t < ia.banV) sol = ia.ban;
        }
        if (sol !== null && directo && L.seg && Math.random() < L.seg && dObj < 2.2 && obj.esc) sol = null;   // de cerca y con escudo, mejor no
      }
      // tiros porque sí (los fáciles) y tiros que salen solos: si a donde apunto ya le pego a alguien, disparo
      if (p.cd <= 0 && listo) {
        let va = Math.random() < L.loco;
        if (!va) { evalua(p, p.a - ia.err, p.niv ? L.banco : 0, L.ade); va = EV.q && !EV.propio && (EV.tramo === 0 || Math.random() < .8); }
        if (va) { c.fuego = true; ia.calma = CD + (L.cad[0] + Math.random() * (L.cad[1] - L.cad[0])) * (1.9 - .225 * nViv); }
      }

      // 2) la marea: a la arena seca
      if (!modo && mar.on && (p.niv > 0 || p.agua > 0 || Math.random() < .45)) {
        const kf = clamp(mar.k - 1.5 / MAREA, 0, 1), hx = Math.max(0, AX * kf - 1.1), hz = Math.max(0, AZ * kf - 1.1);
        if (Math.abs(p.x) > hx || Math.abs(p.z) > hz) { ve(p, clamp(p.x, -hx * .6, hx * .6), clamp(p.z, -hz * .6, hz * .6)); dx = RU.x - p.x; dz = RU.z - p.z; modo = 2; }
      }
      // 3) una caja que me sirve y me queda cerca
      if (!modo && cajas.length && L.caja > 0) {
        let bc = null, bd = 1e9;
        for (const cj of cajas) { if ((cj.tipo === 0 && p.esc) || (cj.tipo === 1 && p.tri > 0)) continue; const d = Math.hypot(cj.x - p.x, cj.z - p.z); if (d < bd) { bd = d; bc = cj; } }
        if (bc && bd < 4 + 7 * L.caja) {
          let otro = 1e9; for (let i = 0; i < n; i++) { const q = P[i]; if (q !== p && q.vivo) otro = Math.min(otro, Math.hypot(bc.x - q.x, bc.z - q.z)); }
          if (bd < otro + 2.5 && (ia.caja === bc || Math.random() < L.caja)) { ia.caja = bc; ve(p, bc.x, bc.z); dx = RU.x - p.x; dz = RU.z - p.z; modo = 3; }
        }
      }
      // 4) pelear: apunto cuando ya casi puedo disparar; mientras, busco un buen sitio (ni muy cerca de nadie ni muy lejos de mi rival)
      if (!modo && obj) {
        const at = sol === null ? 0 : sol + ia.err;
        if (sol !== null && Math.max(p.cd, ia.calma) < Math.abs(angdif(p.a, at)) / GIRO + L.react + .1) { ia.tiro = at; dx = Math.sin(at); dz = Math.cos(at); mag = dObj > L.dist + 2.5 ? 1 : .32; modo = 4; }
        else if (!loVeo && dObj > L.dist + 3) { ia.tiro = null; ve(p, obj.x, obj.z); dx = RU.x - p.x; dz = RU.z - p.z; }
        else {
          ia.tiro = null; if (ia.ladoT <= 0) { ia.ladoT = 1 + Math.random() * 1.8; if (Math.random() < .5) ia.lado = -ia.lado; }
          const ux = ox / dObj, uz = oz / dObj, hx = Math.sin(p.a), hz = Math.cos(p.a); let mv = -1e9;
          for (let k = 0; k < 12; k++) {
            const a = k * TAU / 12, cx = Math.sin(a), cz = Math.cos(a), qx = p.x + cx * 2, qz = p.z + cz * 2; if (!sitio(p.x + cx * 1.1, p.z + cz * 1.1) || !sitio(qx, qz)) continue;
            let v = (cx * hx + cz * hz) * .5 + (-uz * cx + ux * cz) * ia.lado * L.lado * .8 + Math.random() * L.azar;
            for (let i = 0; i < n; i++) { const e = P[i]; if (e === p || !e.vivo) continue; const d = Math.hypot(e.x - qx, e.z - qz); if (d < L.cerca) v -= (L.cerca - d) * 1.6; }
            const dq = Math.hypot(obj.x - qx, obj.z - qz) || 1e-3; v -= Math.abs(dq - L.dist - 1) * .45;
            if (L.lado && rayo(qx, qz, (obj.x - qx) / dq, (obj.z - qz) / dq) >= dq - RT - RS) v += .7;
            if (v > mv) { mv = v; dx = cx; dz = cz; }
          }
          if (mv === -1e9) { ve(p, 0, 0); dx = RU.x - p.x; dz = RU.z - p.z; }
        }
      }
      if (modo !== 4 && modo !== 0) ia.tiro = null;
      if (ia.libT > 0) { dx = ia.lx; dz = ia.lz; mag = 1; }
      { const m = Math.hypot(dx, dz); if (m > 1e-3) { dx /= m; dz /= m; } else mag = 0; }
      // 5) si por donde voy me alcanza una bala, busco hacia dónde quitarme (o me freno) para que pase de largo
      if (L.esq > 0 && mira(p, L.hor, L.seg > 0)) {
        const R = RT * .9 + RS + .3;
        if (hueco(p, dx, dz, mag) < R) {
          if (HU.id !== ia.amId) { ia.amId = HU.id; ia.amOk = Math.random() < L.esq; }
          if (ia.amOk) {
            let mv = Math.min(hueco(p, 0, 0, 0), R + .4) - .12, bx = 0, bz = 0, bm = 0;
            for (let k = 0; k < 12; k++) {
              const a = p.a + k * TAU / 12, cx = Math.sin(a), cz = Math.cos(a), v = Math.min(hueco(p, cx, cz, 1), R + .4) + (cx * dx + cz * dz) * .05 * mag + (cx * ia.ex + cz * ia.ez) * .1;
              if (v > mv) { mv = v; bx = cx; bz = cz; bm = 1; }
            }
            dx = bx; dz = bz; mag = bm; ia.ex = bx; ia.ez = bz; modo = 1;
          }
        } else { ia.ex = ia.ez = 0; }
      }
      // no me encimo con otros tanques
      if (modo !== 4 && modo !== 1 && mag > 0) for (let i = 0; i < n; i++) { const q = P[i]; if (q === p || !q.vivo) continue; const rx = p.x - q.x, rz = p.z - q.z, d = Math.hypot(rx, rz); if (d < 2.3 && d > 1e-3) { dx += rx / d * (2.3 - d) * 1.2; dz += rz / d * (2.3 - d) * 1.2; } }
      const m = Math.hypot(dx, dz); if (m > 1e-3 && mag > 0) { c.x = dx / m * mag; c.z = dz / m * mag; } else c.x = c.z = 0;
    }

    /* ---------- reglas ---------- */
    function saca(p, b) {
      const dx = p.x - b.x, dz = p.z - b.z, ex = dx - clamp(dx, -b.hx, b.hx), ez = dz - clamp(dz, -b.hz, b.hz), d2 = ex * ex + ez * ez; if (d2 >= RT * RT) return;
      if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (RT - d) / d; p.x += ex * k; p.z += ez * k; }
      else { const px = b.hx - Math.abs(dx), pz = b.hz - Math.abs(dz); if (px < pz) p.x += (dx < 0 ? -1 : 1) * (px + RT); else p.z += (dz < 0 ? -1 : 1) * (pz + RT); }
    }
    function choca(p) {
      p.x = clamp(p.x, -AX + RT, AX - RT); p.z = clamp(p.z, -AZ + RT, AZ - RT);
      for (let k = 0; k < muros.length; k++) saca(p, muros[k]);
      for (let k = 0; k < torres.length; k++) { const q = torres[k]; if (q.hp <= 0) continue; const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), R = RT + q.r; if (d < R && d > 1e-6) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); } }
    }
    function dispara(p) {
      let a = p.a; const nb = p.tri > 0 ? 3 : 1;
      if (p.hum) {   // a las personas les ayudo un poquito a apuntar (con teclas solo hay ocho direcciones)
        let md = .19, corr = 0;
        for (let i = 0; i < n; i++) { const q = P[i]; if (q === p || !q.vivo) continue; const d = Math.hypot(q.x - p.x, q.z - p.z), tt = d / VB * .7, dif = angdif(a, Math.atan2(q.x + q.vx * tt - p.x, q.z + q.vz * tt - p.z)); if (Math.abs(dif) < md && rayo(p.x, p.z, (q.x - p.x) / d, (q.z - p.z) / d) >= d - RT - RS) { md = Math.abs(dif); corr = dif; } }
        a += corr * .8;
      }
      for (let k = 0; k < nb; k++) {
        const ak = a + (k - (nb - 1) / 2) * ABRE, dx = Math.sin(ak), dz = Math.cos(ak), d0 = Math.min(BOCA, Math.max(0, rayo(p.x, p.z, dx, dz) - .03));
        let s = null; for (let i = 0; i < balas.length; i++) if (!balas[i].viva) { s = balas[i]; break; }
        if (!s) break;
        s.viva = true; s.x = p.x + dx * d0; s.z = p.z + dz * d0; s.vx = dx * VB; s.vz = dz * VB; s.d = p; s.reb = 0; s.ed = 0; s.id = ++nBal; est.tiros++;
        if (V) V.balaNueva(s);
      }
      p.cd = CD; if (p.tri > 0) p.tri--; p.kx -= Math.sin(a) * 1.6; p.kz -= Math.cos(a) * 1.6;
      if (V) V.dispara(p, a, nb);
    }
    // s = la bala que le pegó (o null si fue el agua)
    function golpea(p, s) {
      if (p.esc) { p.esc = false; p.inv = .5; est.esc++; if (V) V.escudoRoto(p); return; }
      const d = s ? s.d : null; p.vid--; p.inv = s ? INV : .8;
      if (!s) est.agua++; else if (d === p) est.pro++; else { d.aci++; if (s.reb) est.ban++; else est.dir++; }
      if (s) { p.kx += s.vx * .5; p.kz += s.vz * .5; }
      if (p.vid <= 0) { p.vivo = false; p.tF = t; caidos.push(p); }
      if (V) V.golpe(p, s, d);
    }
    function nuevaCaja() {
      const ls = SITIOS.filter(s => !cajas.some(c => c.x === s[0] && c.z === s[1]) && !P.some(p => p.vivo && Math.hypot(p.x - s[0], p.z - s[1]) < 2.2));
      if (!ls.length) return false;
      const s = ls[Math.floor(Math.random() * ls.length)], cj = { id: ++nCaj, x: s[0], z: s[1], tipo: Math.random() < .5 ? 0 : 1, y: 9 };
      cajas.push(cj); if (V) V.cajaNueva(cj); return true;
    }
    function rompe(q, deUna) { q.hp = deUna ? 0 : q.hp - 1; est.torres++; if (q.hp <= 0) rejilla(); if (V) V.torre(q); }

    /* ---------- un paso de física ---------- */
    function paso(h) {
      t += h; const juego = fase === 'juego';
      if (juego) {
        if (t < TIEMPO - 6) { tCaja -= h; if (tCaja <= 0) tCaja = cajas.length < 2 && nuevaCaja() ? 7.5 + Math.random() * 3.5 : 1.5; }
        if (!mar.on && t >= TIEMPO) { mar.on = true; if (V) V.marea(); }
        if (mar.on) {
          mar.k = clamp(1 - (t - TIEMPO - 1) / MAREA, 0, 1); const hx = AX * mar.k, hz = AZ * mar.k;
          for (let k = 0; k < torres.length; k++) { const q = torres[k]; if (q.hp > 0 && (Math.abs(q.x) > hx + .3 || Math.abs(q.z) > hz + .3)) rompe(q, true); }
          for (let k = cajas.length - 1; k >= 0; k--) { const cj = cajas[k]; if (Math.abs(cj.x) > hx + .3 || Math.abs(cj.z) > hz + .3) { cajas.splice(k, 1); if (V) V.cajaFuera(cj); } }
        }
      }
      for (let k = 0; k < cajas.length; k++) { const cj = cajas[k]; if (cj.y > 0) { cj.y = Math.max(0, cj.y - 6 * h); if (cj.y === 0 && V) V.cajaCae(cj); } }

      // tanques
      for (let i = 0; i < n; i++) {
        const p = P[i]; if (!p.vivo) continue; const c = p.ctl;
        if (juego) { if (!p.hum) piensa(p, h); } else { c.x = c.z = 0; c.fuego = false; c.pide = 0; }
        p.cd = Math.max(0, p.cd - h); p.inv = Math.max(0, p.inv - h); p.xa = p.x; p.za = p.z;
        let ix = c.x, iz = c.z, m = Math.hypot(ix, iz), vd = 0; if (m > 1) { ix /= m; iz /= m; m = 1; }
        if (m > .15) { const ao = Math.atan2(ix, iz), g = GIRO * h; p.a += clamp(angdif(p.a, ao), -g, g); const al = Math.cos(angdif(p.a, ao)); vd = VEL * clamp((m - .3) / .5, 0, 1) * (al > 0 ? al * al : 0); }
        if (p.agua > 0) vd *= .85;
        p.v += (vd - p.v) * Math.min(1, h * 14);
        p.x += (Math.sin(p.a) * p.v + p.kx) * h; p.z += (Math.cos(p.a) * p.v + p.kz) * h; const f = Math.exp(-7 * h); p.kx *= f; p.kz *= f;
        if (c.fuego) { c.fuego = false; c.pide = .18; }
        if (c.pide > 0) { c.pide -= h; if (p.cd <= 0 && juego) { c.pide = 0; dispara(p); } }
        choca(p);
      }
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], B = P[b]; if (!A.vivo || !B.vivo) continue;
        const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz); if (d >= RT * 2 || d < 1e-6) continue;
        const k = (RT * 2 - d) / 2 / d; A.x -= dx * k; A.z -= dz * k; B.x += dx * k; B.z += dz * k; choca(A); choca(B);
      }
      const hx = AX * mar.k, hz = AZ * mar.k;
      for (let i = 0; i < n; i++) {
        const p = P[i]; if (!p.vivo) continue; const kv = Math.min(1, h * 18);
        p.vx += ((p.x - p.xa) / h - p.vx) * kv; p.vz += ((p.z - p.za) / h - p.vz) * kv;
        if (!juego) continue;
        for (let k = cajas.length - 1; k >= 0; k--) {
          const cj = cajas[k]; if (cj.y > 0 || Math.hypot(cj.x - p.x, cj.z - p.z) > RT + .55) continue;
          cajas.splice(k, 1); est.cajas++; if (cj.tipo === 0) p.esc = true; else p.tri = 3; if (V) V.cajaToma(p, cj);
        }
        if (mar.on && (Math.abs(p.x) > hx + .15 || Math.abs(p.z) > hz + .15)) { p.agua += h; if (p.agua >= .6 && p.inv <= 0) { p.agua = .3; golpea(p, null); } } else p.agua = 0;
      }

      // balas
      for (let i = 0; i < balas.length; i++) {
        const s = balas[i]; if (!s.viva) continue;
        s.ed += h; s.x += s.vx * h; s.z += s.vz * h; let reb = false, ej = 0;
        if (s.x > AX - RS) { s.x = 2 * (AX - RS) - s.x; s.vx = -s.vx; reb = true; } else if (s.x < -AX + RS) { s.x = 2 * (-AX + RS) - s.x; s.vx = -s.vx; reb = true; }
        if (s.z > AZ - RS) { s.z = 2 * (AZ - RS) - s.z; s.vz = -s.vz; reb = true; ej = 1; } else if (s.z < -AZ + RS) { s.z = 2 * (-AZ + RS) - s.z; s.vz = -s.vz; reb = true; ej = 1; }
        for (let k = 0; k < muros.length; k++) {
          const b = muros[k], dx = s.x - b.x, dz = s.z - b.z, px = b.hx + RS - Math.abs(dx), pz = b.hz + RS - Math.abs(dz); if (px <= 0 || pz <= 0) continue;
          if (px < pz) { s.x += dx < 0 ? -px : px; if ((s.vx < 0) === (dx > 0)) s.vx = -s.vx; ej = 0; } else { s.z += dz < 0 ? -pz : pz; if ((s.vz < 0) === (dz > 0)) s.vz = -s.vz; ej = 1; }
          reb = true;
        }
        if (reb) { s.reb++; if (s.reb > REB) { s.viva = false; if (V) V.balaFin(s, 1); continue; } if (V) V.rebote(s, ej); }
        for (let k = 0; k < torres.length; k++) { const q = torres[k]; if (q.hp > 0 && Math.hypot(s.x - q.x, s.z - q.z) < q.r + RS) { s.viva = false; rompe(q, false); if (V) V.balaFin(s, 2); break; } }
        if (!s.viva || !juego) continue;
        for (let k = 0; k < n; k++) {
          const p = P[k]; if (!p.vivo || p.inv > 0 || (p === s.d && (s.reb === 0 || s.ed < .45))) continue;
          if (Math.hypot(s.x - p.x, s.z - p.z) < RT * .9 + RS) { s.viva = false; golpea(p, s); if (V) V.balaFin(s, 3); break; }
        }
      }
      // dos balas de distinto dueño que se encuentran se deshacen
      for (let i = 0; i < balas.length; i++) {
        const a = balas[i]; if (!a.viva) continue;
        for (let k = i + 1; k < balas.length; k++) { const b = balas[k]; if (!b.viva || b.d === a.d || Math.abs(a.x - b.x) > RS * 2 || Math.hypot(a.x - b.x, a.z - b.z) > RS * 1.9) continue; a.viva = b.viva = false; est.choq++; if (V) { V.balaFin(a, 4); V.balaFin(b, 0); } break; }
      }

      if (!juego) return;
      // ¿quién quedó fuera? Si caen varios a la vez, sale primero quien menos golpes dio.
      if (caidos.length) {
        if (caidos.length > 1) { for (const p of caidos) p.des = p.aci + Math.random() * .5; caidos.sort((a, b) => a.des - b.des); }
        for (const p of caidos) { fuera.push(p); if (V) V.fuera(p, n - fuera.length + 1); }
        caidos.length = 0;
      }
      let vivos = 0, ult = null; for (let i = 0; i < n; i++) if (P[i].vivo) { vivos++; ult = P[i]; }
      nViv = vivos;
      if (vivos <= 1) remata(ult);
      else if (t > TIEMPO + MAREA + 10) {   // por si acaso: nunca se queda trabado
        const v = P.filter(p => p.vivo).sort((a, b) => (a.vid - b.vid) || (a.aci - b.aci) || (Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z)));
        for (let k = 0; k < v.length - 1; k++) { v[k].vivo = false; v[k].tF = t; fuera.push(v[k]); if (V) V.fuera(v[k], n - fuera.length + 1); }
        remata(v[v.length - 1]);
      }
    }
    function remata(g) {
      fase = 'remate'; tRem = 0; if (!g) g = fuera[fuera.length - 1];
      ganador = g; orden = [g.i, ...fuera.filter(p => p !== g).reverse().map(p => p.i)];
      for (let i = 0; i < balas.length; i++) { const s = balas[i]; if (s.viva) { s.viva = false; if (V) V.balaFin(s, 1); } }
      if (pr) { hecho = true; finOk(orden); return; }
      lento = .25; V.gana(g);
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') for (const p of P) if (p.hum && p.vivo) { const e = X.ent.leer(p.i), g = MINI.gira(e.x, e.y, azCam); p.ctl.x = g[0]; p.ctl.z = g[1]; if (e.ap || (e.a && p.cd <= 0)) p.ctl.fuego = true; }
        let nh = 0, nhv = 0; for (let i = 0; i < n; i++) if (P[i].hum) { nh++; if (P[i].vivo) nhv++; }
        const prisa = fase === 'juego' && !pr && !X.demo && nh && !nhv ? 2.5 : 1;   // si ya no queda ninguna persona, lo demás pasa rápido
        if (prisa > 1 && !apuro) { apuro = true; X.ui.aviso('Avance rápido', '#6b7a8c', 1800); }
        if (congela > 0) congela -= dt; else { acum += dt * lento * prisa; let k = 0; while (acum >= PASO && k++ < 18) { paso(PASO); acum -= PASO; } if (acum > PASO) acum = 0; }
      }
      if (fase === 'remate' && !pr) {
        tRem += dt; if (tRem > 1.1) lento = 1;
        if (tRem > 3.4 && !podioYa) { podioYa = true; if (X.demo) { hecho = true; finOk(orden); } else X.ui.flash().then(() => { fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: i => P[i].aci === 1 ? '1 acierto' : P[i].aci + ' aciertos' }); }).then(() => { hecho = true; finOk(orden); }); }
      }
      if (V) V.cuadro(dt, congela > 0 ? 0 : dt * lento);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const K = X.K, KD = KIT.make(KIT.estilo(14)), KB = KIT.make(KIT.estilo(8)), ui = X.ui, son = X.son, demo = X.demo, hud = ui.hud(), ch = MINI.chispas(esc, 300);
      const d = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), PR = { x: 0, y: 0 }, tmp = [], mt1 = { mate: 1 };
      let KE = KB, W = 1280, Hh = 720, sac = 0, pod = null, tConf = 0, tLento = 0, cerrado = false, segV = -99, mrA = 0, tPit = 0;
      const mMate = new T.MeshLambertMaterial({ vertexColors: true }), mBri = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .6, clearcoatRoughness: .3, envMapIntensity: .45 });
      const FU = { mate: mMate, brillo: mBri }, FUS = { mate: mMate, brillo: mBri, sombra: false };
      const css = MINI.el('style', null, CSS, document.head);
      const pon = (m, x, y, z, ry = 0, rx = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
      const rn = (() => { let s = 31; return (a = 0, b = 1) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647); })();
      const propia = g => { tmp.push(g); return g; };   // geometrías hechas a mano que solo sirven para fundir: se sueltan al terminar de armar

      esc.background = new T.Color('#bfe9f6'); esc.environment = X.env; esc.fog = new T.Fog('#cdeef6', 95, 340);
      const domo = MINI.cielo('#2f9ae8', '#e6f8f6', '#8fdcea'); esc.add(domo);
      const hemi = new T.HemisphereLight('#fffaf0', '#f1c98e', 1.05), sol = new T.DirectionalLight('#fff2d8', 2.45);
      sol.position.set(-9, 19, 9); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = -19; sc.right = 19; sc.bottom = -15; sc.top = 15; sc.near = 1; sc.far = 60; }
      esc.add(hemi, sol, sol.target);

      /* ----- playa, piso del corral y mar ----- */
      const [gc, gx] = lienzo(128, 128); gx.fillStyle = '#ffffff'; gx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 1700; i++) { gx.fillStyle = i % 2 ? 'rgba(150, 100, 40, .11)' : 'rgba(255, 255, 255, .6)'; gx.fillRect(rn(0, 128), rn(0, 128), 1.5, 1.5); }
      const grano = textura(gc); grano.wrapS = grano.wrapT = T.RepeatWrapping;
      {
        const nx = 120, nz = 76, x0 = -75, x1 = 75, z0 = -45, z1 = 50, pos = [], cols = [], uv = [], idx = [], seca = new T.Color('#f6dca2'), moj = new T.Color('#d8ae74'), fon = new T.Color('#9fd9cd');
        for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
          const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz, s = z - orilla(x), lejos = ss(15, 24, Math.max(Math.abs(x) * .85, Math.abs(z) + 5));
          pos.push(x, -2.2 * (1 - ss(-9, 3.5, s)) + lejos * ss(2, 9, s) * (.3 + .4 * KIT.noise(x * .16, 0, z * .16)), z); uv.push(x * .23, z * .23);
          col.copy(seca).lerp(moj, 1 - ss(.5, 3.4, s)).lerp(fon, 1 - ss(-4, -.5, s)); const v = 1 + .05 * KIT.noise(x * .45, 3, z * .45); cols.push(col.r * v, col.g * v, col.b * v);
        }
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (Math.abs(x0 + (x1 - x0) * (i + .5) / nx) < 11 && Math.abs(z0 + (z1 - z0) * (j + .5) / nz) < 7.2) continue; const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, map: grano })); m.receiveShadow = true; esc.add(m);
      }
      function texPiso() {
        const S = 40, w = (AX * 2 + 2) * S, h = (AZ * 2 + 2) * S, [cv, c] = lienzo(w, h), X0 = w / 2, Z0 = h / 2;   // 40 pixeles por unidad
        c.fillStyle = '#f9e7bd'; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 30; i++) { const x = rn(0, w), y = rn(0, h), R = rn(60, 210), g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, i % 2 ? 'rgba(255, 250, 228, .6)' : 'rgba(236, 204, 146, .3)'); g.addColorStop(1, 'rgba(249, 231, 189, 0)'); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); }
        for (let i = 0; i < 9000; i++) { c.fillStyle = i % 3 ? 'rgba(170, 120, 60, .14)' : 'rgba(255, 255, 255, .4)'; c.fillRect(rn(0, w), rn(0, h), rn(1, 2.6), rn(1, 2.6)); }
        c.strokeStyle = 'rgba(186, 140, 76, .1)'; c.lineWidth = 2;   // rayas del rastrillo
        for (let k = 0; k < 36; k++) { const y0 = k / 36 * h; c.beginPath(); for (let x = 0; x <= w; x += 20) c[x ? 'lineTo' : 'moveTo'](x, y0 + Math.sin(x * .012 + k * .7) * 7); c.stroke(); }
        c.strokeStyle = 'rgba(255, 255, 255, .6)'; c.lineWidth = 5; c.beginPath(); c.roundRect(S * 1.45, S * 1.45, w - S * 2.9, h - S * 2.9, S * 1.1); c.stroke();
        // el sol del centro, dibujado en la arena
        c.fillStyle = 'rgba(255, 255, 255, .34)'; c.beginPath(); c.arc(X0, Z0, S * .95, 0, TAU); c.fill();
        c.lineCap = 'round'; c.lineWidth = 9; c.strokeStyle = 'rgba(255, 255, 255, .34)'; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, r0 = S * 1.3, r1 = S * (k % 2 ? 1.62 : 1.95); c.beginPath(); c.moveTo(X0 + Math.cos(a) * r0, Z0 + Math.sin(a) * r0); c.lineTo(X0 + Math.cos(a) * r1, Z0 + Math.sin(a) * r1); c.stroke(); }
        // de dónde sale cada quien
        for (const p of P) {
          const e = ESQ[p.esq], x = X0 + e[0] * SAL[0] * S, y = Z0 + e[1] * SAL[1] * S;
          c.globalAlpha = .5; c.fillStyle = p.j.col; c.beginPath(); c.arc(x, y, S * 1.22, 0, TAU); c.fill(); c.globalAlpha = 1;
          c.lineWidth = 7; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(x, y, S * 1.22, 0, TAU); c.stroke(); c.lineWidth = 3; c.strokeStyle = p.j.col; c.beginPath(); c.arc(x, y, S * .86, 0, TAU); c.stroke();
        }
        return textura(cv);
      }
      { const m = new T.Mesh(new T.PlaneGeometry(AX * 2 + 2, AZ * 2 + 2).rotateX(-PI / 2), new T.MeshLambertMaterial({ map: texPiso() })); m.position.y = .012; m.receiveShadow = true; esc.add(m); }
      const GLSL = `float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }`;
      const marMat = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, c0: { value: new T.Color('#8fe9df') }, c1: { value: new T.Color('#27bfd2') }, c2: { value: new T.Color('#1583cc') }, nieb: { value: new T.Color('#cdeef6') }, isl: { value: new T.Vector3(PX, PZ, 8.1) } },
        vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float t; uniform vec3 c0, c1, c2, nieb, isl; varying vec3 vP;
          ${GLSL}
          float orilla(float x){ return min(-11.8 + .022 * x * x + .8 * sin(x * .3 + .7) + .4 * sin(x * .62 + 2.1), 14.); }
          void main(){
            vec2 p = vP.xz; float d = min(orilla(p.x) - p.y, length(p - isl.xy) - isl.z);    // qué tan mar adentro
            float r = n1(p * .33 + vec2(t * .12, -t * .09)) * .6 + n1(p * .9 - vec2(t * .2, t * .15)) * .4;
            vec3 c = mix(c0, c1, smoothstep(.2, 5.5, d + r * 1.6));
            c = mix(c, c2, smoothstep(7., 40., d + r * 5.));
            c += vec3(.1, .11, .09) * smoothstep(.63, .7, r) * (1. - smoothstep(25., 70., d));
            float ola = smoothstep(.88, .98, sin(d * .85 - t * 1.05 + r * 2.6)) * (1. - smoothstep(1.5, 11., d)) * smoothstep(.4, 1.2, d);
            float esp = 1. - smoothstep(0., .5 + .22 * sin(t * 1.3 + p.x * .5) + r * .45, d);
            c = mix(c, vec3(1.), clamp(max(esp, ola * .8), 0., 1.));
            c = mix(c, nieb, smoothstep(80., 330., length(vP - cameraPosition)));
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      const oceano = new T.Mesh(new T.PlaneGeometry(1100, 700).rotateX(-PI / 2), marMat); oceano.position.set(150, -.4, -160); esc.add(oceano);

      /* ----- el corral: cerco de castillo, bloques y torres de cubeta ----- */
      const A1 = '#e6b877', A2 = '#fbe9bd', A3 = '#d09a58', R1 = '#a9b1c6', R2 = '#c8cedd', R3 = '#8c94ab';
      {
        const gm = new T.Group(), caja = (w, h, dd, c, x, y, z, r) => { const m = KD.box(w, h, dd, c, { mate: 1, r: r == null ? .2 : r }); m.position.set(x, y, z); gm.add(m); return m; };
        for (const s of [1, -1]) {
          caja(AX * 2 + 2, 1.1, 1, A1, 0, .05, s * (AZ + .5), .16); caja(1, 1.1, AZ * 2, A1, s * (AX + .5), .05, 0, .16);
          for (let x = -AX + .55; x < AX; x += 1.1) caja(.62, .3, .8, A2, x, .66, s * (AZ + .5), .3);
          for (let z = -AZ + .72; z < AZ; z += 1.14) caja(.8, .3, .62, A2, s * (AX + .5), .66, z, .3);
        }
        for (const [sx, sz] of ESQ) {
          const x = sx * (AX + .5), z = sz * (AZ + .5), alto = sz < 0 ? 1.75 : 1.15;
          gm.add(pon(KD.cyl(.92, 1.04, alto + .5, A1, mt1), x, (alto - .5) / 2, z), pon(KD.cyl(1.06, 1.06, .2, A2, mt1), x, alto + .02, z), pon(KD.cyl(.8, .8, .1, A3, mt1), x, alto + .1, z));
          for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .5; caja(.42, .3, .36, A2, x + Math.sin(a) * .8, alto + .24, z + Math.cos(a) * .8, .3).rotation.y = a; }
          caja(.3, .46, .12, '#c08f52', x, alto * .55, z + 1, .4);
          if (sz < 0) gm.add(pon(KD.cyl(.04, .04, 1.5, '#fffaf0'), x, alto + .8, z), pon(KD.ball(.08, '#ffc93d'), x, alto + 1.58, z));
        }
        let np = 0;
        for (const b of MUROS) {
          if (b.hx === b.hz) {   // los cuatro bloques sueltos son de piedra, con una estrella o una concha encima
            caja(1.5, 1.45, 1.5, R1, b.x, .22, b.z, .15); caja(1.62, .44, 1.62, R3, b.x, -.02, b.z, .3); caja(1.2, .2, 1.2, R2, b.x, .93, b.z, .3);
            if (np % 2) concha(gm, b.x + .1, b.z, np % 4 === 1 ? '#ffd9cf' : '#fff1dc', np * 1.3); else estrella(gm, b.x, b.z + .05, np % 4 ? '#ff8a5c' : '#ffc93d', .85, np * .9);
            gm.children[gm.children.length - 1].position.y = 1.03; np++; continue;
          }
          caja(b.hx * 2, 1.35, b.hz * 2, A1, b.x, .275, b.z, .1); caja(b.hx * 2 + .14, .5, b.hz * 2 + .14, A3, b.x, -.03, b.z, .25);
          const nx = Math.max(2, Math.round(b.hx * 2 / .85)), nz = Math.max(2, Math.round(b.hz * 2 / .85));
          for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue; caja(.42, .3, .42, A2, b.x + (i / (nx - 1) - .5) * (b.hx * 2 - .44), 1.04, b.z + (j / (nz - 1) - .5) * (b.hz * 2 - .44), .3); }
        }
        esc.add(funde(gm, FU));
      }
      // banderines de las torres del fondo (ondean)
      const banderas = [];
      for (const [s, c] of [[-1, '#ff7a3c'], [1, '#22b8a8']]) { const g = new T.Group(), b = K.box(.66, .36, .05, c, { r: .2 }); b.position.x = .36; g.add(b); g.position.set(s * (AX + .5), 3.05, -AZ - .5); esc.add(g); banderas.push(g); }

      const T1 = '#e7a55a', T2 = '#f2c07c', T3 = '#cf8d46', tIM = [];
      {
        const g1 = new T.Group(), g2 = new T.Group(), g0 = new T.Group();   // entera, a medio deshacer y deshecha (queda el montoncito)
        g0.add(pon(KD.E(.74, .1, .7, T1, mt1), 0, .02, 0), pon(KD.E(.4, .09, .36, T2, mt1), -.12, .07, .1), pon(KD.box(.2, .13, .19, T2, { mate: 1, r: .3 }), .42, .06, -.3, .7), pon(KD.box(.18, .12, .18, T2, { mate: 1, r: .3 }), -.46, .05, -.36, 1.9), pon(KD.box(.4, .035, .24, '#ef4b5c', { mate: 1, r: .2 }), .16, .14, .2, .5));
        g1.add(pon(KD.cyl(.5, .68, 1, T1, mt1), 0, .5, 0), pon(KD.cyl(.71, .73, .16, T3, mt1), 0, .08, 0), pon(KD.torus(.6, .06, T2, TAU, mt1), 0, .42, 0, 0, PI / 2), pon(KD.cyl(.57, .57, .14, T2, mt1), 0, 1, 0));
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g1.add(pon(KD.box(.27, .22, .25, T2, { mate: 1, r: .3 }), Math.sin(a) * .4, 1.17, Math.cos(a) * .4, a)); }
        g1.add(pon(KD.cyl(.028, .028, .9, '#fffaf0'), 0, 1.45, 0), pon(KD.box(.42, .25, .04, '#ef4b5c', { r: .2 }), .23, 1.74, 0));
        g2.add(pon(KD.E(.78, .34, .76, T1, mt1), 0, .16, 0), pon(KD.E(.5, .3, .46, T2, mt1), .1, .44, -.06), pon(KD.cyl(.71, .73, .14, T3, mt1), 0, .06, 0), pon(KD.box(.26, .2, .24, T2, { mate: 1, r: .3 }), -.5, .16, .42, .5, 0, .3), pon(KD.box(.24, .2, .24, T2, { mate: 1, r: .3 }), .46, .12, .5, 1.2, .2, 0));
        g2.add(pon(KD.cyl(.028, .028, .7, '#fffaf0'), .14, .8, 0, 0, 0, -.5), pon(KD.box(.4, .24, .04, '#ef4b5c', { r: .2 }), .46, .98, 0, 0, 0, -.5));
        for (const g of [g1, g2, g0]) { const f = funde(g, FU); for (const m of f.children) { const im = new T.InstancedMesh(m.geometry, m.material, torres.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.cual = g === g1 ? 2 : g === g2 ? 1 : 0; if (g === g0) im.castShadow = false; esc.add(im); tIM.push(im); } }
      }
      const TV = torres.map(() => ({ tem: 0 }));
      // Cada malla lleva solo las torres que están como ella (enteras o a medio deshacer); al recibir un balazo tiemblan un momento.
      function ponTorres() {
        for (let j = 0; j < tIM.length; j++) {
          const im = tIM[j]; let k = 0;
          for (let i = 0; i < torres.length; i++) {
            const q = torres[i]; if (q.hp !== im.userData.cual) continue;
            const u = TV[i].tem > 0 ? TV[i].tem / .35 : 0, s = 1 + Math.sin(u * PI * 3) * .13 * u;
            d.position.set(q.x, 0, q.z); d.rotation.set(0, i * 1.3, 0); d.scale.set(1 / s, s, 1 / s); d.updateMatrix(); im.setMatrixAt(k++, d.matrix);
          }
          im.count = k; im.instanceMatrix.needsUpdate = true;
        }
      }
      ponTorres();

      /* ----- lo de alrededor: palmeras, sombrillas, juguetes de playa, muelle... (todo fundido en un par de mallas) ----- */
      const deco = new T.Group(), mNube = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#dcebf7', emissiveIntensity: .62 });
      function palmera(g0, x, z, alto, cae, giro) {
        const g = new T.Group(), ns = 7, L = alto / ns; let px = 0, py = -.4;
        for (let i = 0; i < ns; i++) { const u = i / (ns - 1), r0 = .31 - .13 * u, an = cae * u * 1.1, s = KD.cyl(+(r0 - .03).toFixed(2), +(r0 + .02).toFixed(2), +(L + .1).toFixed(2), i % 2 ? '#b0814e' : '#c79960', mt1); s.position.set(px + Math.sin(an) * L / 2, py + Math.cos(an) * L / 2, 0); s.rotation.z = -an; px += Math.sin(an) * L; py += Math.cos(an) * L; g.add(s); }
        const copa = new T.Group(); copa.position.set(px, py, 0); g.add(copa);
        for (let k = 0; k < 8; k++) {
          const h = new T.Group(), c1 = ['#3fb561', '#33a153', '#58c672'][k % 3]; h.rotation.y = k / 8 * TAU + rn(-.2, .2); h.rotation.z = rn(-.12, .12);
          h.add(pon(KE.E(1.2, .09, .37, c1, mt1), 1, .12, 0, 0, 0, -.2), pon(KE.E(.88, .07, .29, c1, mt1), 2.42, -.44, 0, 0, 0, -.78)); copa.add(h);
        }
        for (let k = 0; k < 3; k++) copa.add(pon(KE.ball(.2, '#7b5433'), Math.sin(k * 2.1) * .28, -.28, Math.cos(k * 2.1) * .28));
        g.position.set(x, 0, z); g.rotation.y = giro; g0.add(g);
      }
      function sombrilla(g0, x, z, c1, c2, giro) {
        const g = new T.Group(), techo = new T.Mesh(propia(gajos(new T.ConeGeometry(2.15, .85, 12, 1), 12, [c1, c2])), KD.mat('#ffffff', mt1)); techo.geometry.computeVertexNormals();
        g.add(pon(KD.cyl(.06, .06, 3.3, '#fffaf0'), 0, 1.65, 0), pon(techo, 0, 3.2, 0), pon(KD.ball(.11, c1), 0, 3.68, 0));
        g.add(pon(KD.box(1.5, .07, 2.7, c2, { mate: 1, r: .4 }), 1.5, .04, .4, .3), pon(KD.box(1.52, .075, .5, '#ffffff', { mate: 1, r: .4 }), 1.5, .042, .4, .3));
        g.position.set(x, 0, z); g.rotation.set(.1, giro, .12); g0.add(g);
      }
      function cubeta(g0, x, z, c, giro) {
        const g = new T.Group(); g.add(pon(KD.cyl(.44, .32, .64, c), 0, .32, 0), pon(KD.torus(.44, .05, '#ffffff'), 0, .64, 0, 0, PI / 2), pon(KD.torus(.42, .03, '#ffffff', PI), 0, .64, 0, 0, 0, 0), pon(KD.cyl(.38, .38, .04, '#f2d08a', mt1), 0, .6, 0));
        g.add(palo(KD, [.75, .05, .2], [1.5, .05, -.3], .045, '#ffc93d'), pon(KD.box(.36, .06, .46, '#ef4b5c', { r: .3 }), 1.68, .05, -.42, .98));
        g.position.set(x, 0, z); g.rotation.y = giro; g0.add(g);
      }
      function estrella(g0, x, z, c, s, giro) { const g = new T.Group(); g.add(pon(KE.E(.2, .09, .2, c), 0, .06, 0)); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.add(pon(KE.E(.3, .075, .12, c), Math.sin(a) * .3, .05, Math.cos(a) * .3, a + PI / 2)); } g.position.set(x, orillaY(x, z), z); g.rotation.y = giro; g.scale.setScalar(s); g0.add(g); }
      function concha(g0, x, z, c, giro) { const g = new T.Group(); g.add(pon(KE.E(.3, .1, .26, c), 0, .06, 0), pon(KE.E(.1, .06, .08, '#ffffff'), 0, .08, -.24)); for (let k = -2; k <= 2; k++) g.add(pon(KE.E(.035, .1, .22, '#ffffff', mt1), k * .1, .07, .03, k * .22)); g.position.set(x, orillaY(x, z), z); g.rotation.y = giro; g0.add(g); }
      function tabla(g0, x, z, c1, c2, giro) { const g = new T.Group(); g.add(pon(KD.E(.46, .07, 1.6, c1), 0, 1.35, 0, 0, PI / 2 - .2), pon(KD.E(.1, .078, 1.56, c2), 0, 1.35, 0, 0, PI / 2 - .2)); g.position.set(x, 0, z); g.rotation.y = giro; g0.add(g); }
      function pelota(g0, x, z, r) { const m = new T.Mesh(propia(gajos(new T.SphereGeometry(r, 18, 12), 6, ['#ef4b5c', '#ffffff', '#3b82f6', '#ffffff', '#ffc93d', '#ffffff'])), KD.mat('#ffffff')); m.position.set(x, r, z); m.rotation.set(.5, 1, .3); g0.add(m); }
      function roca(g0, x, z, s) { g0.add(pon(KE.E(s * 1.2, s * .7, s, ['#9aa4ae', '#868f9a', '#a9b1b8'][Math.floor(rn(0, 3))], mt1), x, orillaY(x, z) + s * .1, z, rn(0, 3), rn(-.2, .2))); }
      function castillito(g0, x, z, s) { const g = new T.Group(); g.add(pon(KD.cyl(.4, .52, .7, T1, mt1), 0, .35, 0), pon(KD.cyl(.3, .36, .5, T2, mt1), 0, .95, 0), pon(KD.cone(.36, .5, '#ef4b5c'), 0, 1.45, 0), pon(KD.cyl(.3, .4, .5, T1, mt1), .75, .25, .2), pon(KD.cyl(.3, .4, .5, T1, mt1), -.7, .25, .3), pon(KD.E(1.3, .16, 1, A3, mt1), 0, .02, 0)); g.position.set(x, 0, z); g.scale.setScalar(s); g0.add(g); }
      function orillaY(x, z) { return -2.2 * (1 - ss(-9, 3.5, z - orilla(x))); }
      // izquierda
      palmera(deco, -17.2, 4.6, 7.4, -.55, .25); palmera(deco, -15.4, -2.6, 6.2, -.42, -.5); palmera(deco, -20.5, 9.5, 8, -.3, 1.2);
      sombrilla(deco, -16.6, 1.2, '#ef4b5c', '#ffffff', 2.6); cubeta(deco, -14.3, 6.6, '#3b82f6', .6); tabla(deco, -14.4, -6.2, '#ffc93d', '#ffffff', .9); tabla(deco, -15.1, -5.4, '#22b8a8', '#ffffff', 1.1);
      estrella(deco, -14.2, 3.4, '#ff8a5c', 1, .4); concha(deco, -13.9, -1, '#ffd9cf', 1); castillito(deco, -18.6, -3.2, 1);
      // derecha
      palmera(deco, 16.4, 5.6, 7, .5, -.2); palmera(deco, 18.4, -1.2, 6.6, .45, .5); palmera(deco, 21.5, 10, 8.2, .3, -1);
      sombrilla(deco, 16.2, -4.2, '#ffc93d', '#22b8a8', .4); pelota(deco, 14.5, 2.4, .62); cubeta(deco, 15.2, 8, '#2fbf6b', 2.4); castillito(deco, 14.6, -1.4, .8);
      estrella(deco, 14.1, 5.2, '#ec5f8f', 1.1, 1); concha(deco, 15.6, .9, '#fff1dc', 2); tabla(deco, 19.8, 3.4, '#ec5f8f', '#ffffff', -.8);
      // al fondo: la orilla, con rocas, conchas y un muelle
      for (const [x, z, s] of [[-9.5, -10.3, .7], [-8.3, -10.8, .45], [4.6, -10.6, .6], [5.8, -10, .4], [-12.6, -8.9, .5], [1.6, -11.6, .5], [12.4, -8.6, .45]]) roca(deco, x, z, s);
      estrella(deco, -3.2, -9.4, '#ffc93d', 1, .3); estrella(deco, 6.4, -9.2, '#ff8a5c', .9, 2); concha(deco, 2.2, -9.3, '#ffd9cf', .5); concha(deco, -6.2, -9.1, '#fff1dc', 2.2); pelota(deco, -11, -9.2, .5);
      for (let k = 0; k < 8; k++) { deco.add(pon(KD.box(1.7, .12, .62, k % 2 ? '#c99a66' : '#b98852', { mate: 1, r: .3 }), 10, .32, -9.2 - k * .72)); if (k % 3 === 1) for (const s of [1, -1]) deco.add(pon(KD.cyl(.12, .12, 2.2, '#9a6b42', mt1), 10 + s * .84, -.5, -9.2 - k * .72)); }
      // delante (lo que alcanza a verse): solo cosas bajitas
      estrella(deco, -6, 9.4, '#ec5f8f', 1.1, .7); concha(deco, 4.2, 9.2, '#ffd9cf', 1.4); estrella(deco, 9.5, 9.7, '#ffc93d', .9, 2.2); cubeta(deco, -10.4, 10.2, '#ec5f8f', -2.2);
      esc.add(funde(deco, FU));
      // Lo que queda lejos, sobre el mar (islotes y nubes), solo se alcanza a ver desde el podio: se arma hasta entonces.
      function horizonte() {
        const lejos = new T.Group(), nubes = new T.Group();
        for (const [x, z, s] of [[44, -150, 1.5], [150, -190, 1.2], [392, -190, 1.3], [226, -210, 1], [520, -160, 1.4]]) {
          lejos.add(pon(KD.E(13 * s, 3.2 * s, 9 * s, '#f3deb0', mt1), x, -1, z), pon(KD.E(10 * s, 5.2 * s, 6.6 * s, '#56b86c', mt1), x, .4, z), pon(KD.E(5 * s, 4.4 * s, 4 * s, '#3fa35a', mt1), x + 3 * s, 2.6 * s, z - 1));
        }
        for (let i = 0; i < 12; i++) { const nb = MINI.nube(KD, rn(4, 9)); nb.position.set(60 + i * 42 + rn(-12, 12), rn(22, 46), rn(-250, -150)); nubes.add(nb); }
        esc.add(funde(lejos, FUS), funde(nubes, { mate: mNube, brillo: mNube, sombra: false }));
      }

      // barquito, flotador y cangrejos: se mueven
      const barco = new T.Group(), flota = new T.Group(), cangrejos = [];
      { const g = new T.Group(); g.add(pon(KD.E(.95, .5, 2, '#ffffff'), 0, .05, 0), pon(KD.E(.99, .16, 2.04, '#ef4b5c'), 0, .2, 0), pon(KD.E(.8, .12, 1.8, '#f2d08a', mt1), 0, .38, 0), pon(KD.cyl(.05, .05, 3, '#9a6b42', mt1), 0, 1.8, .2));
        const v1 = KD.cone(1, 2.4, '#ffffff', mt1); v1.scale.set(.05, 1, 1); g.add(pon(v1, 0, 2, -.42)); const v2 = KD.cone(.7, 1.9, '#ffb347', mt1); v2.scale.set(.05, 1, 1); g.add(pon(v2, 0, 1.75, .78)); barco.add(funde(g, FU)); barco.position.set(-13.5, -.32, -13.2); barco.rotation.y = .7; esc.add(barco); }
      { const m = new T.Mesh(gajos(new T.TorusGeometry(.62, .22, 10, 24), 8, ['#ef4b5c', '#ffffff'], true), mBri); m.rotation.x = PI / 2; flota.add(m); flota.position.set(14.6, -.3, -11.6); esc.add(flota); }
      for (const [x, z, a, l] of [[-15.6, 8.2, .3, 2.2], [17.6, 1.6, 1.3, 1.8], [-2, -9.9, 0, 3]]) {
        const g = new T.Group(), C = '#ee5a43'; g.add(pon(KB.E(.3, .17, .22, C), 0, .2, 0), pon(KB.ball(.055, '#ffffff'), .1, .4, .12), pon(KB.ball(.055, '#ffffff'), -.1, .4, .12), pon(KB.ball(.03, '#15120f'), .1, .41, .16), pon(KB.ball(.03, '#15120f'), -.1, .41, .16), pon(KB.E(.14, .1, .1, C), .36, .22, .16), pon(KB.E(.14, .1, .1, C), -.36, .22, .16));
        for (const s of [1, -1]) for (let k = 0; k < 3; k++) g.add(palo(KB, [s * .22, .16, -.1 + k * .1], [s * .44, 0, -.16 + k * .14], .028, C));
        const f = funde(g, FU), o = new T.Group(); o.add(f); o.rotation.y = a; o.position.set(x, 0, z); esc.add(o); cangrejos.push({ o, f, x, z, a, l, k: rn(0, 6) });
      }

      /* ----- tanques ----- */
      const burbMat = new T.ShaderMaterial({
        transparent: true, depthWrite: false,
        vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: `varying vec3 vN, vV; void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.); gl_FragColor = vec4(mix(vec3(.3, .8, 1.), vec3(1.), f * .8), .1 + f * .8);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
      }), burbGeo = new T.SphereGeometry(1.32, 24, 16);
      const fogGeo = new T.SphereGeometry(.3, 10, 8), fogMat = new T.MeshBasicMaterial({ color: '#fff0a8', transparent: true, opacity: .92, depthWrite: false });
      const aroGeo = new T.RingGeometry(RT + .2, RT + .4, 48).rotateX(-PI / 2);
      const PV = P.map(p => {
        const c = p.j.col, cl = KIT.mix(c, '#ffffff', .4), co = KIT.mix(c, '#1b1622', .34), mt = mMate.clone(), mb = mBri.clone(), F = { mate: mt, brillo: mb };
        const g = new T.Group(), cuerpo = new T.Group(), torre = new T.Group(), canon = new T.Group(), tri = new T.Group(), ant = new T.Group(), porta = new T.Group();
        mt.emissive = new T.Color('#ffffff'); mb.emissive = new T.Color('#ffffff'); mt.emissiveIntensity = mb.emissiveIntensity = 0;
        // casco: orugas, ruedas y carrocería
        const gc1 = new T.Group();
        for (const s of [1, -1]) {
          gc1.add(pon(K.box(.38, .46, 1.74, '#434a59', { mate: 1, r: .46 }), s * .6, .23, 0));
          for (const z of [-.57, 0, .57]) gc1.add(pon(K.cyl(.17, .17, .07, '#e6e9ef'), s * .8, .22, z, 0, 0, PI / 2), pon(K.cyl(.07, .07, .09, c), s * .81, .22, z, 0, 0, PI / 2));
          gc1.add(pon(KD.ball(.085, '#fff3b0'), s * .33, .58, .75), pon(K.cyl(.06, .06, .24, '#cfd4dc'), s * .2, .86, -.66, 0, -.5));
        }
        gc1.add(pon(K.box(1.06, .44, 1.52, c, { r: .34 }), 0, .5, 0), pon(K.box(1.1, .13, 1.58, '#ffffff', { r: .45 }), 0, .37, 0), pon(K.box(.8, .14, .44, cl, { r: .4 }), 0, .7, .5, 0, .3), pon(K.box(.72, .2, .36, co, { r: .3 }), 0, .76, -.54));
        cuerpo.add(funde(gc1, F));
        // torreta
        const gt = new T.Group(); gt.add(pon(K.cyl(.5, .57, .3, cl), 0, .86, 0), pon(K.torus(.43, .065, '#ffffff'), 0, 1.02, 0, 0, PI / 2), pon(K.cyl(.41, .41, .04, '#2a2d36', mt1), 0, .995, 0), pon(K.box(.44, .27, .28, co, { r: .3 }), 0, .87, .5));
        torre.add(funde(gt, F));
        const gk = new T.Group(); gk.add(pon(K.cyl(.125, .125, .92, '#eef1f5'), 0, .87, .98, 0, PI / 2), pon(K.cyl(.185, .185, .2, c), 0, .87, 1.44, 0, PI / 2), pon(K.cyl(.1, .1, .03, '#22252c', mt1), 0, .87, 1.545, 0, PI / 2));
        canon.add(funde(gk, F)); torre.add(canon);
        const gs = new T.Group(); for (const s of [1, -1]) { const b = new T.Group(); b.add(pon(K.cyl(.09, .09, .72, '#ffb347'), 0, 0, .46, 0, PI / 2), pon(K.cyl(.135, .135, .16, '#ffffff'), 0, 0, .84, 0, PI / 2)); b.position.set(s * .2, .87, .42); b.rotation.y = s * ABRE; gs.add(b); }
        tri.add(funde(gs, F)); tri.visible = false; torre.add(tri);
        const ga = new T.Group(); ga.add(pon(K.cyl(.018, .018, .8, '#3a3f4b', mt1), 0, .4, 0), pon(KD.ball(.07, '#ffffff'), 0, .84, 0)); ant.add(funde(ga, F)); ant.position.set(-.33, .84, -.42); cuerpo.add(ant);
        // el muñeco va en la torreta: solo se le ve de la cintura para arriba
        const fig = X.figura(p.j), ff = fig.fig || {}; (ff.legs || []).forEach(l => { l.visible = false; }); if (ff.falda) ff.falda.visible = false;
        fig.scale.setScalar(.74); porta.position.y = .7; porta.add(fig); torre.add(porta); cuerpo.add(torre);
        const fogon = new T.Mesh(fogGeo, fogMat); fogon.position.set(0, .87, 1.72); fogon.scale.set(1, 1, 1.5); fogon.visible = false; torre.add(fogon);
        const burb = new T.Mesh(burbGeo, burbMat); burb.position.y = .82; burb.visible = false; burb.renderOrder = 5; g.add(cuerpo, burb);
        g.position.set(p.x, 0, p.z); g.rotation.y = p.a; esc.add(g);
        // aro del piso: se va llenando mientras recarga
        const au = { c: { value: new T.Color(c) }, k: { value: 1 }, b: { value: 0 } }, am = new T.ShaderMaterial({
          uniforms: au, transparent: true, depthWrite: false,
          vertexShader: 'varying vec2 vU; void main(){ vU = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `uniform vec3 c; uniform float k, b; varying vec2 vU; void main(){ float a = atan(vU.x, -vU.y) / 6.2832 + .5; float on = step(a, k); gl_FragColor = vec4(mix(c, vec3(1.), b * .55), mix(.2, .92, on));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
        }), aro = new T.Mesh(aroGeo, am); aro.position.set(p.x, .034, p.z); aro.visible = false; esc.add(aro);
        // etiqueta: nombre y corazones
        let lab = null, cors = null, corsH = null, mas = null;
        if (!demo) { lab = MINI.el('div', 'tq-vida', null, X.dom); lab.style.setProperty('--c', c); lab.hidden = true; mas = MINI.el('span', 'tq-mas', '', lab); mas.hidden = true; MINI.el('span', null, p.j.n, lab); cors = corazones(lab); }
        const arms = ff.arms || [];
        return { g, cuerpo, torre, canon, tri, ant, porta, fig, ff, mt, mb, fogon, burb, aro, au, lab, cors, corsH, mas, arms, arm0: arms.map(a => a.rotation.z), aPrev: p.a, vPrev: 0, cab: 0, lad: 0, fog: 0, luzV: 0, gesto: '', hu: 0, pol: 0, listo: true, masV: '', vu: null, vg: null, pc: null, lx: -1, ly: -1 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      // los avisos van debajo del marcador (en el celular parado, con «¡Marea!», el marcador ocupa dos filas)
      function aviso(txt, c, ms) {
        ui.aviso(txt, c, ms); if (!X.dom || X.prueba || !X.dom.querySelector) return;
        const a = X.dom.querySelector('.mn-aviso'), h = X.dom.querySelector('.mn-hud'); if (!a) return; a.style.top = ''; a.style.zIndex = 30;   // por encima de los letreros de los tanques
        if (!h || h.hidden) return; const b = h.getBoundingClientRect().bottom - X.dom.getBoundingClientRect().top + 8; if (b > a.offsetTop) a.style.top = b + 'px';
      }
      // corazones y relojito en el marcador de arriba
      let reloj = null;
      { const h = X.dom.querySelector('.mn-hud'); if (h) { h.hidden = true; const cs = h.querySelectorAll('.mn-chip'); PV.forEach((o, i) => { if (cs[i]) o.corsH = corazones(cs[i]); if (cs[i]) { const lug = cs[i].querySelector('.mn-lug'); if (lug) cs[i].appendChild(lug); } }); reloj = MINI.el('div', 'tq-reloj'); MINI.el('i', null, null, reloj); MINI.el('span', null, String(TIEMPO), reloj); h.insertBefore(reloj, cs[Math.ceil(n / 2)] || null); } }
      function vidas(p, pum) {
        const o = PV[p.i];
        for (const l of [o.cors, o.corsH]) if (l) l.forEach((v, k) => { const no = k >= p.vid; if (no && !v.classList.contains('tq-no')) { v.classList.add('tq-no'); if (pum) { v.classList.remove('tq-pum'); void v.getBoundingClientRect(); v.classList.add('tq-pum'); } } });
      }
      function flotante(p, txt, c) {
        if (demo || cerrado || !proy(p.x, 2.2, p.z)) return;
        const e = MINI.el('div', 'tq-flota', txt, X.dom); e.style.setProperty('--c', c); e.style.left = PR.x.toFixed(0) + 'px'; e.style.top = PR.y.toFixed(0) + 'px'; setTimeout(() => e.remove(), 1050);
      }
      function proy(x, y, z) { v3.set(x, y, z).project(cam); PR.x = (v3.x * .5 + .5) * W; PR.y = (-v3.y * .5 + .5) * Hh; return v3.z < 1 && Math.abs(v3.x) < 1.15 && Math.abs(v3.y) < 1.15; }

      /* ----- balas, huellas, cajas, marea ----- */
      const bIM = new T.InstancedMesh(new T.SphereGeometry(RS, 14, 10), new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: .22, clearcoat: .7, clearcoatRoughness: .25, envMapIntensity: .5, emissive: '#ffffff', emissiveIntensity: .06 }), balas.length);
      const bB = new T.InstancedMesh(new T.TorusGeometry(RS * .93, RS * .2, 5, 16), new T.MeshStandardMaterial({ color: '#ffffff', roughness: .4 }), balas.length);
      for (const im of [bIM, bB]) { im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); d.position.set(0, -50, 0); d.scale.setScalar(1e-4); d.updateMatrix(); for (let i = 0; i < balas.length; i++) { im.setMatrixAt(i, d.matrix); if (im === bIM) im.setColorAt(i, col.set('#ffffff')); } im.count = 0; esc.add(im); }
      bIM.castShadow = true; const CJ = P.map(p => new T.Color(p.j.col));
      const OE = P.map(p => ({ n: 1, col: [p.j.col, KIT.mix(p.j.col, '#ffffff', .55), '#ffffff'], vel: .25, arriba: .12, g: 0, tam: .2, vida: .34 }));
      const OPolvo = { n: 1, col: ['#f6e3b6', '#ecd29b', '#fff3d6'], vel: .5, arriba: .9, g: 2.2, tam: .15, vida: .5, rx: .3 }, OAgua = { n: 2, col: ['#ffffff', '#bdf0f4', '#6fd6e6'], vel: 1.3, arriba: 2.6, g: 12, tam: .12, vida: .45, rx: .9 };
      const NH = 640, hGeo = new T.BufferGeometry();
      { const pp = [], ii = []; for (const s of [1, -1]) { const x = s * .6, b = pp.length / 3; pp.push(x - .15, 0, -.06, x + .15, 0, -.06, x + .15, 0, .06, x - .15, 0, .06); ii.push(b, b + 2, b + 1, b, b + 3, b + 2); } hGeo.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); hGeo.setIndex(ii); }
      const hIM = new T.InstancedMesh(hGeo, new T.MeshBasicMaterial({ color: '#c79c62', transparent: true, opacity: .25, depthWrite: false }), NH); let hK = 0;
      hIM.frustumCulled = false; hIM.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let i = 0; i < NH; i++) hIM.setMatrixAt(i, d.matrix); hIM.renderOrder = 1; esc.add(hIM);
      function huella(x, z, a) { d.position.set(x, .024, z); d.rotation.set(0, a, 0); d.scale.setScalar(1); d.updateMatrix(); hIM.setMatrixAt(hK, d.matrix); hK = (hK + 1) % NH; hIM.instanceMatrix.needsUpdate = true; }
      // manchas de quemado donde revienta un tanque
      const [qc, qx] = lienzo(128, 128); { const g = qx.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, 'rgba(70, 48, 34, .46)'); g.addColorStop(.55, 'rgba(100, 68, 44, .26)'); g.addColorStop(1, 'rgba(120, 80, 50, 0)'); qx.fillStyle = g; qx.fillRect(0, 0, 128, 128); }
      const quemaMat = new T.MeshBasicMaterial({ map: textura(qc), transparent: true, depthWrite: false }), quemaGeo = new T.PlaneGeometry(3, 3).rotateX(-PI / 2), quemas = P.map(() => { const m = new T.Mesh(quemaGeo, quemaMat); m.visible = false; m.position.y = .03; m.renderOrder = 2; esc.add(m); return m; });
      // destello y onda de las explosiones
      const bum = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshBasicMaterial({ color: '#fff3b8', transparent: true, opacity: 0, depthWrite: false })), onda = new T.Mesh(new T.RingGeometry(.82, 1, 48).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
      bum.visible = onda.visible = false; onda.position.y = .06; esc.add(bum, onda); let tBum = 0;

      // cajas: una azul con escudo y una naranja con tres balas
      function texCaja(tipo) {
        const [cv, c] = lienzo(128, 128), A = tipo ? '#ff8a1f' : '#2f9bf0', B = tipo ? '#ffb347' : '#63bdfa', O = tipo ? '#d96a00' : '#1774c9';
        c.fillStyle = O; c.fillRect(0, 0, 128, 128); c.fillStyle = A; c.beginPath(); c.roundRect(9, 9, 110, 110, 16); c.fill(); c.fillStyle = B; c.beginPath(); c.roundRect(16, 16, 96, 46, 12); c.fill(); c.fillStyle = A; c.fillRect(16, 44, 96, 30);
        c.fillStyle = '#ffffff'; c.strokeStyle = O; c.lineWidth = 5; c.lineJoin = 'round';
        if (tipo) for (const [x, y] of [[40, 80], [88, 80], [64, 42]]) { c.beginPath(); c.arc(x, y, 17, 0, TAU); c.fill(); c.stroke(); }
        else { c.beginPath(); c.moveTo(64, 22); c.lineTo(98, 34); c.quadraticCurveTo(98, 84, 64, 106); c.quadraticCurveTo(30, 84, 30, 34); c.closePath(); c.fill(); c.stroke(); c.fillStyle = A; c.beginPath(); c.moveTo(64, 38); c.lineTo(84, 45); c.quadraticCurveTo(83, 76, 64, 90); c.closePath(); c.fill(); }
        return textura(cv);
      }
      const cajaGeo = KIT.rboxGeo(.88, .88, .88, .13, 4), cajaMat = [0, 1].map(k => new T.MeshPhysicalMaterial({ map: texCaja(k), roughness: .34, clearcoat: .5, clearcoatRoughness: .3, envMapIntensity: .45 })), CCOL = ['#2f9bf0', '#ff8a1f'];
      const pcGeo = (() => { const g = new T.Group(), dm = new T.Mesh(propia(gajos(new T.SphereGeometry(.9, 12, 5, 0, TAU, 0, 1.2), 12, ['#ffffff', '#ef4b5c'])), KD.mat('#ffffff')); dm.geometry.computeVertexNormals(); dm.scale.y = .78; g.add(dm); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .4; g.add(palo(KD, [Math.sin(a) * .82, .22, Math.cos(a) * .82], [Math.sin(a) * .3, -1.5, Math.cos(a) * .3], .014, '#fffaf0')); } return funde(g, FUS); })();
      const anGeo = new T.RingGeometry(.72, .9, 40).rotateX(-PI / 2);
      const CV = [0, 1, 2].map(() => {
        const g = new T.Group(), caja = new T.Mesh(cajaGeo, cajaMat[0]), pc = new T.Group(), am = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8, depthWrite: false }), an = new T.Mesh(anGeo, am);
        caja.castShadow = true; pcGeo.children.forEach(m => pc.add(new T.Mesh(m.geometry, m.material))); pc.position.y = 2.2; g.add(caja, pc); g.visible = an.visible = false; an.renderOrder = 2; esc.add(g, an);
        return { g, caja, pc, an, am, cj: null, t: 0, sale: 0 };
      });
      const cajaDe = cj => CV.find(o => o.cj === cj), OBrillo = CCOL.map(c => ({ n: 1, col: ['#ffffff', c], vel: .7, arriba: 1.6, tam: .08, vida: .55, g: 1, rx: .9 }));

      const mrU = { t: { value: 0 }, a: { value: 0 }, h: { value: new T.Vector2(AX + 2, AZ + 2) }, c0: { value: new T.Color('#6fdfe0') }, c1: { value: new T.Color('#1fa6cf') } };
      const marea = new T.Mesh(new T.PlaneGeometry(150, 100).rotateX(-PI / 2), new T.ShaderMaterial({
        uniforms: mrU, transparent: true, depthWrite: false,
        vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float t, a; uniform vec2 h; uniform vec3 c0, c1; varying vec2 vP;
          ${GLSL}
          void main(){
            float r = min(1.6, min(h.x, h.y)); vec2 q = abs(vP) - h + r; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;   // distancia a la arena seca
            float w = n1(vP * .7 + vec2(t * .5, -t * .4));
            d += .12 * sin(vP.x * 1.7 + t * 2.1) * sin(vP.y * 1.9 - t * 1.7) + (w - .5) * .3;
            if (d < 0.) discard;
            float esp = 1. - smoothstep(.05, .5, d);
            esp = max(esp, smoothstep(.8, .97, sin(d * 2.4 - t * 2.4 + w * 3.)) * (1. - smoothstep(.5, 5., d)) * .7);
            vec3 c = mix(c0, c1, smoothstep(0., 5., d)) + vec3(.1) * smoothstep(.66, .72, w);
            gl_FragColor = vec4(mix(c, vec3(1.), esp), a * mix(.7, .97, esp));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      }));
      marea.position.y = .15; marea.visible = false; marea.renderOrder = 3; esc.add(marea);
      tmp.forEach(g => g.dispose()); tmp.length = 0;

      /* ----- cámara: da una vuelta en la presentación y luego se queda donde se ve todo el corral ----- */
      const J = { d: 30, x: 0, y: 0, z: 0, az: 0, el: .93 }, m = { az: .5, el: .55, d: 26, x: 0, y: .6, z: 0 }, co = Object.assign({}, m), EL = .93;
      // el corral con sus paredes y lo alto de los letreros de vida de la fila de atrás
      const EX = AX + 1.8, PTS = [[EX, 0, -AZ - 2.2], [-EX, 0, -AZ - 2.2], [EX + .35, 0, AZ + 1.6], [-EX - .35, 0, AZ + 1.6], [AX - 1, 2.9, -AZ + .9], [1 - AX, 2.9, -AZ + .9], [AX - 1, 2.9, AZ - .9], [1 - AX, 2.9, AZ - .9]];
      let tEnc = 0;
      // Lo más cerca posible con todo el corral en la zona libre (debajo del marcador, fuera de los botones). En celular parado
      // el corral se ve de costado y más desde arriba: lo largo va hacia arriba y llena la pantalla.
      function ajusta() {
        const par = MINI.forma(W, Hh) < .4, mg = demo ? { arr: 8, aba: 8, izq: 6, der: 6 } : MINI.margenes(X.dom, { tactil: X.ent.humanos });
        Object.assign(J, MINI.encuadre(cam, PTS, { az: par ? PI / 2 : 0, el: par ? 1.08 : EL, W, H: Hh, margen: mg })); azCam = J.az;
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .5; cam.position.y += (Math.random() - .5) * sac * .5; }
        cam.lookAt(co.x, co.y, co.z); cam.updateMatrixWorld(); domo.position.copy(cam.position);
      }
      function camara(dt) {
        let vel = 3;
        tEnc -= dt; if (tEnc <= 0 && !pod) { tEnc = .5; ajusta(); }
        if (fase === 'intro') { m.az = J.az - .5 + Math.sin(tv * .22) * .55; m.el = .5; m.x = 0; m.y = .8; m.z = 0; m.d = J.d * .8; vel = 5; }
        else if (fase === 'remate' && tRem > 1.1 && ganador) { m.az = J.az; m.el = .62; m.x = ganador.x + Math.sin(J.az) * .4; m.y = 1.1; m.z = ganador.z + Math.cos(J.az) * .4; m.d = Math.max(11, 8 / Math.min(cam.aspect, 1.4)); vel = 3.2; }
        else {
          let sx = 0, sz = 0, k = 0; for (let i = 0; i < n; i++) if (P[i].vivo) { sx += P[i].x; sz += P[i].z; k++; }
          m.az = J.az + (demo ? Math.sin(tv * .13) * .1 : 0); m.el = J.el; m.y = J.y; m.x = J.x + (k ? sx / k * .035 : 0); m.z = J.z + (k ? sz / k * .035 : 0); m.d = J.d; if (fase === 'cuenta') vel = 2.4;
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (m.el - co.el) * k; co.d += (m.d - co.d) * k; co.x += (m.x - co.x) * k; co.y += (m.y - co.y) * k; co.z += (m.z - co.z) * k; co.az += angdif(co.az, m.az) * k;
        pose();
      }

      /* ----- cada cuadro ----- */
      function unTanque(p, o, i, dt, dj, enJuego) {
        p.ret = Math.max(0, p.ret - dt * 5); p.sq = Math.max(0, p.sq - dt * 4.5); p.gol = Math.max(0, p.gol - dt); p.fel = Math.max(0, p.fel - dt); p.luz = Math.max(0, p.luz - dt * 4);
        if (!p.vivo) { vuelo(p, o, i, dt); return; }
        const sp = Math.abs(p.v), gir = dj > 0 ? angdif(o.aPrev, p.a) / dj : 0, ac = dj > 0 ? (p.v - o.vPrev) / dj : 0, sa = Math.sin(p.a), ca = Math.cos(p.a); o.aPrev = p.a; o.vPrev = p.v;
        o.g.position.set(p.x, 0, p.z); o.g.rotation.y = p.a; o.g.visible = !(p.inv > 0 && fase === 'juego' && Math.floor(tv * 14) % 3 === 0);
        // el casco se mece: hacia atrás al arrancar y al disparar, de lado al girar
        o.cab += (clamp(-ac * .012, -.12, .12) - p.ret * .12 - o.cab) * Math.min(1, dt * 10); o.lad += (clamp(gir * .014, -.1, .1) - o.lad) * Math.min(1, dt * 8);
        o.cuerpo.rotation.x = o.cab; o.cuerpo.rotation.z = o.lad; o.cuerpo.position.y = Math.sin(tv * 31 + i * 2) * .007 * (sp > .5 ? 1.7 : 1);
        o.cuerpo.scale.set(1 + p.sq * .14, 1 - p.sq * .16, 1 + p.sq * .14);
        // el cañón da el culatazo y va saliendo otra vez mientras recarga
        const rec = clamp(p.cd / CD, 0, 1); o.canon.position.z = -.3 * Math.pow(rec, .7) - p.ret * .1; o.torre.scale.set(1 + p.ret * .1, 1 - p.ret * .08, 1 + p.ret * .1);
        if (rec <= 0 && !o.listo && p.hum && fase === 'juego') son.tono(1500, 1900, .04, 'sine', .035); o.listo = rec <= 0;
        o.tri.visible = p.tri > 0; o.burb.visible = p.esc; if (p.esc) { const s = 1 + .035 * Math.sin(tv * 5 + i); o.burb.scale.set(s, 2 - s, s); }
        o.ant.rotation.x = clamp(-ac * .02, -.5, .5) + Math.sin(tv * 9 + i) * .05 * Math.min(1, sp / 2) - p.ret * .5; o.ant.rotation.z = clamp(-gir * .04, -.5, .5);
        if (o.fog > 0) { o.fog -= dt; o.fogon.visible = o.fog > 0; const s = 1.7 - o.fog / .09; o.fogon.scale.set(s, s, s * 1.5); }
        if (p.luz !== o.luzV) { o.luzV = p.luz; o.mt.emissiveIntensity = o.mb.emissiveIntensity = p.luz * .85; }
        // muñeco
        const gana = fase === 'remate' && p === ganador && tRem > 1.1, feliz = gana || p.fel > 0;
        o.fig.anim(tv + i, feliz ? 'festeja' : p.gol > 0 ? 'cae' : p.ret > .4 ? 'empuja' : false);
        gesto(o, feliz ? 'risa' : p.gol > 0 ? 'wow' : p.ret > .2 ? 'enojo' : 'feliz');
        o.porta.rotation.x = -o.cab * 1.4; o.porta.rotation.z = -o.lad * 1.6 + (p.gol > 0 ? Math.sin(tv * 34) * .1 * p.gol : 0);
        if (gana) p.a += angdif(p.a, 0) * Math.min(1, dt * 3);
        // aro de recarga
        o.aro.visible = fase === 'juego'; if (o.aro.visible) { o.aro.position.set(p.x, .034, p.z); o.aro.rotation.y = p.a; o.au.k.value = 1 - rec; o.au.b.value = rec <= 0 ? .5 + .5 * Math.sin(tv * 8 + i) : 0; }
        hud.carga(i, 1 - rec);
        // huellas, polvo y, con la marea, salpicones
        if (dj > 0 && sp > .4) {
          o.hu += sp * dj; if (o.hu > .27) { o.hu = 0; if (p.agua <= 0) huella(p.x - sa * .2, p.z - ca * .2, p.a); }
          o.pol -= dj * sp; if (o.pol <= 0) { o.pol = .5; const s = Math.random() < .5 ? .6 : -.6; if (p.agua > 0) ch.emite(p.x - sa * .7, .2, p.z - ca * .7, OAgua); else ch.emite(p.x - sa * .85 + ca * s, .1, p.z - ca * .85 - sa * s, OPolvo); }
        }
        // etiqueta
        if (o.lab) {
          const ve = enJuego && proy(p.x, 2.62, p.z);
          if (!ve) { if (!o.lab.hidden) o.lab.hidden = true; }
          else { if (o.lab.hidden) o.lab.hidden = false; if (Math.abs(PR.x - o.lx) > .3 || Math.abs(PR.y - o.ly) > .3) { o.lx = PR.x; o.ly = PR.y; o.lab.style.transform = `translate(${PR.x.toFixed(1)}px, ${PR.y.toFixed(1)}px) translate(-50%, -100%)`; } }
          const tx = p.tri > 0 ? '×' + p.tri : ''; if (tx !== o.masV) { o.masV = tx; o.mas.textContent = tx; o.mas.hidden = !tx; }
        }
      }
      // quien quedó fuera sale volando, abre su paracaídas y va a sentarse a mirar desde el cerco
      const asientos = [];
      function despega(p, o) {
        const lados = [[-AX - .5, clamp(p.z, -AZ + 1.4, AZ - 2.4), Math.abs(p.x + AX)], [AX + .5, clamp(p.z, -AZ + 1.4, AZ - 2.4), Math.abs(p.x - AX)], [clamp(p.x, -AX + 1.6, AX - 1.6), -AZ - .5, Math.abs(p.z + AZ) * 1.25]].sort((a, b) => a[2] - b[2]);
        let [x1, z1] = lados[0]; const enX = Math.abs(z1) > AZ;
        for (let k = 0; k < 8 && asientos.some(a => Math.hypot(a[0] - x1, a[1] - z1) < 1.25); k++) { if (enX) x1 += x1 > 0 ? -1.3 : 1.3; else z1 += z1 > 0 ? -1.3 : 1.3; }
        asientos.push([x1, z1]);
        const vg = new T.Group(), pc = new T.Group(), c = p.j.col;
        { const g = new T.Group(), dm = new T.Mesh(gajos(new T.SphereGeometry(.95, 12, 5, 0, TAU, 0, 1.2), 12, [c, '#ffffff']), K.mat('#ffffff')); dm.geometry.computeVertexNormals(); dm.scale.y = .78; g.add(dm); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .4; g.add(palo(K, [Math.sin(a) * .86, .22, Math.cos(a) * .86], [Math.sin(a) * .22, -1.25, Math.cos(a) * .22], .014, '#fffaf0')); } pc.add(funde(g, FUS)); dm.geometry.dispose(); }
        pc.position.y = 2.75; pc.scale.setScalar(.001); o.fig.removeFromParent(); (o.ff.legs || []).forEach(l => { l.visible = true; }); if (o.ff.falda) o.ff.falda.visible = true;
        o.fig.scale.setScalar(.8); o.fig.position.set(0, 0, 0); o.fig.rotation.set(0, 0, 0); vg.add(o.fig, pc); vg.position.set(p.x, .7, p.z); vg.rotation.y = p.a; esc.add(vg);
        o.vg = vg; o.pc = pc; o.vu = { t: 0, T: 1.9 + Math.hypot(x1 - p.x, z1 - p.z) * .07, x0: p.x, z0: p.z, x1, z1, y1: .6, alto: 4.6, f: 0, a1: Math.atan2(-x1, -z1 * .6) };
      }
      function vuelo(p, o, i, dt) {
        const u = o.vu; if (!u) return; u.t += dt; const k = Math.min(1, u.t / u.T), e = k * k * (3 - 2 * k);
        if (u.f < 2) {
          const y = k < .22 ? .7 + (u.alto - .7) * Math.sin(k / .22 * PI / 2) : u.alto + (u.y1 - u.alto) * Math.pow((k - .22) / .78, 1.15);
          o.vg.position.set(u.x0 + (u.x1 - u.x0) * e, y, u.z0 + (u.z1 - u.z0) * e);
          if (u.f === 0) { o.vg.rotation.y += dt * 9; o.fig.anim(tv + i, 'cae'); gesto(o, 'wow'); if (k >= .2) { u.f = 1; son.ruido(.14, 500, 1500, .09, .8); son.tono(300, 520, .12, 'sine', .08); } }
          else {
            const ab = Math.min(1, (k - .2) / .08); o.pc.scale.setScalar(.001 + ab * (1 + .2 * Math.sin(ab * PI))); o.vg.rotation.y += angdif(o.vg.rotation.y, u.a1) * Math.min(1, dt * 4); o.vg.rotation.z = Math.sin(tv * 3.2 + i) * .16 * (1 - k);
            o.fig.anim(tv + i, false); o.arms.forEach((a, s) => { a.rotation.z = (s ? -1 : 1) * 2.7; }); gesto(o, 'triste');
            if (k >= 1) { u.f = 2; u.t = 0; o.vg.rotation.z = 0; ch.emite(u.x1, u.y1 + .1, u.z1, { n: 8, col: ['#f6e3b6', '#fff3d6'], vel: 1.4, arriba: 1.2, tam: .14, vida: .4, g: 5 }); son.tono(200, 120, .08, 'sine', .08); }
          }
        } else {
          if (u.t < .4) o.pc.scale.setScalar(Math.max(.001, 1 - u.t / .4)); else if (o.pc.visible) o.pc.visible = false;
          const aplaude = fase === 'remate' && u.t > 1.2; o.fig.anim(tv + i, aplaude ? 'festeja' : u.t < 2.4 ? 'triste' : false); gesto(o, aplaude ? 'feliz' : u.t < 2.4 ? 'triste' : 'normal');   // desde el cerco le aplauden a quien gana
          o.fig.position.y = u.t < .3 ? -Math.sin(u.t / .3 * PI) * .08 : 0;
        }
      }
      function cuadro(dt, dj) {
        marMat.uniforms.t.value = tv; sac = Math.max(0, sac - dt * 3);
        if (tLento > 0) { tLento -= dt; if (tLento <= 0 && fase === 'juego') lento = 1; }
        oceano.position.y = -.4 + Math.sin(tv * .8) * .05;
        barco.position.y = oceano.position.y + .08 + Math.sin(tv * 1.3) * .06; barco.rotation.z = Math.sin(tv * 1.1) * .07; barco.rotation.x = Math.sin(tv * .9 + 1) * .05; barco.position.x = -13.5 + Math.sin(tv * .1) * 2.5;
        flota.position.y = oceano.position.y + .1 + Math.sin(tv * 1.7 + 2) * .05; flota.rotation.z = Math.sin(tv * 1.2) * .1; flota.rotation.y = tv * .2;
        for (const c of cangrejos) { const w = Math.sin(tv * .5 + c.k) * c.l, ca = Math.cos(c.a), sa = Math.sin(c.a); c.o.position.set(c.x + ca * w, 0, c.z - sa * w); c.f.position.y = Math.abs(Math.sin(tv * 9 + c.k)) * .04 * Math.abs(Math.cos(tv * .5 + c.k)); }
        for (let k = 0; k < banderas.length; k++) { const b = banderas[k]; b.rotation.y = Math.sin(tv * 3 + k) * .35 + .2; b.children[0].rotation.y = Math.sin(tv * 6.5 + k) * .2; }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        camara(dt);
        const enJuego = fase === 'juego' || fase === 'remate' || fase === 'cuenta';
        for (let i = 0; i < n; i++) unTanque(P[i], PV[i], i, dt, dj, enJuego);
        // balas: giran, dejan estela y dan un saltito al rebotar
        let nv = 0;   // solo se dibujan las que están en el aire
        for (let i = 0; i < balas.length; i++) {
          const s = balas[i]; if (!s.viva) continue;
          s.pul = Math.max(0, s.pul - dt * 6); const e = 1.16 + s.pul * .35 + (s.ed < .1 ? (.1 - s.ed) * 4 : 0), ry = Math.atan2(s.vx, s.vz);
          d.position.set(s.x, .74, s.z); d.rotation.set(0, ry, 0); d.scale.setScalar(e); d.updateMatrix(); bIM.setMatrixAt(nv, d.matrix); bIM.setColorAt(nv, CJ[s.d.i]);
          d.rotation.set(Math.sin(s.ed * 9) * .5, ry, s.ed * 7, 'YXZ'); d.updateMatrix(); bB.setMatrixAt(nv, d.matrix); d.rotation.order = 'XYZ'; nv++;
          s.tr -= dj; if (s.tr <= 0 && dj > 0) { s.tr = .034; ch.emite(s.x - s.vx * .03, .74, s.z - s.vz * .03, OE[s.d.i]); }
        }
        bIM.count = bB.count = nv; if (nv) bIM.instanceMatrix.needsUpdate = bB.instanceMatrix.needsUpdate = bIM.instanceColor.needsUpdate = true;
        { let hay = false; for (let k = 0; k < torres.length; k++) { const o = TV[k]; if (o.tem > 0) { o.tem = Math.max(0, o.tem - dt); hay = true; } } if (hay) ponTorres(); }
        // cajas
        for (const o of CV) {
          if (!o.g.visible) continue; o.t += dt; const cj = o.cj;
          if (o.sale > 0) { o.sale -= dt; const k = Math.max(0, o.sale / .18); o.g.scale.setScalar(k * 1.25); o.an.scale.setScalar(1 + (1 - k) * 1.5); o.am.opacity = k * .8; if (o.sale <= 0) { o.g.visible = o.an.visible = false; o.cj = null; } continue; }
          if (cj.y > 0) { o.g.position.set(cj.x + Math.sin(o.t * 2.2) * .12, cj.y + .46, cj.z); o.g.rotation.z = Math.sin(o.t * 2.2) * .12; o.pc.scale.setScalar(Math.min(1, o.t * 5)); o.an.scale.setScalar(.7 + .35 * Math.abs(Math.sin(o.t * 5))); o.am.opacity = .35 + .4 * Math.abs(Math.sin(o.t * 5)); }
          else { const b = Math.min(1, o.tS / .25), sq = Math.sin(b * PI) * .22; o.tS += dt; o.g.position.set(cj.x, .46 + Math.sin(o.t * 2.6) * .05, cj.z); o.g.rotation.set(0, o.t * .7, 0); o.caja.scale.set(1 + sq, 1 - sq, 1 + sq); o.pc.scale.setScalar(Math.max(.001, 1 - o.tS / .3)); o.pc.visible = o.tS < .3; o.an.scale.setScalar(1 + .06 * Math.sin(o.t * 4)); o.am.opacity = .75; if (Math.random() < dt * 4) ch.emite(cj.x, .9, cj.z, OBrillo[cj.tipo]); }
        }
        // marea
        if (mar.on || mrA > 0) {
          mrA = Math.min(1, mrA + dt * (mar.on ? 1.1 : -2)); const e = clamp(t - TIEMPO, 0, 1), ex = (1 - e) * (1 - e) * 2.2;
          marea.visible = mrA > 0; mrU.a.value = mrA; mrU.t.value = tv; mrU.h.value.set(AX * mar.k + .2 + ex, AZ * mar.k + .2 + ex);
          if (fase === 'juego') { tPit -= dt; if (tPit <= 0 && mar.k < .5) { tPit = .5; son.tono(1040, 1040, .06, 'square', .03); } }
        }
        // reloj
        if (reloj && fase === 'juego') {
          const s = mar.on ? -1 : Math.max(0, Math.ceil(TIEMPO - t));
          if (s !== segV) { segV = s; if (s < 0) { reloj.className = 'tq-reloj tq-mar'; reloj.lastChild.textContent = '¡Marea!'; } else { reloj.lastChild.textContent = String(s); reloj.classList.toggle('tq-poco', s <= 10); if (s <= 5 && s > 0 && fase === 'juego') son.tono(880, 880, .09, 'square', .05); } }
        }
        if (tBum > 0) { tBum -= dt; const k = 1 - Math.max(0, tBum) / .3; bum.scale.setScalar(.5 + k * 2.4); bum.material.opacity = (1 - k) * .9; onda.scale.setScalar(.6 + k * 4.2); onda.material.opacity = (1 - k) * .8; if (tBum <= 0) bum.visible = onda.visible = false; }
        if (fase === 'remate' && tRem > 1.1 && ganador) { tConf -= dt; if (tConf <= 0) { tConf = .08; ch.emite(ganador.x, 5.4, ganador.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.2, arriba: 1.5, tam: .11, vida: 2, g: 5, plano: true, rx: 3.6 }); } }
        ch.tick(dt);
      }

      /* ----- podio: un islote con torres de arena ----- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; pod.g.position.set(PX, 0, PZ); esc.add(pod.g); KE = KD; horizonte();
        hud.quita(); PV.forEach(o => { if (o.lab) o.lab.hidden = true; o.aro.visible = false; o.g.visible = false; if (o.vg) o.vg.visible = false; });
        const g = new T.Group(), xs = [[-1.3, 1.3], [0, -2.5, 2.5], [-1.25, -3.75, 1.25, 3.75]][ord.length - 2] || [0], alt = [1.75, 1.3, 1, .72], tc = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'], fc = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'];
        const lm = new T.Mesh(propia(new T.LatheGeometry([[0, 0], [6.4, 0], [7.2, -.1], [8.1, -.4], [9.3, -1], [10.2, -1.7]].map(q => new T.Vector2(q[0] || 1e-3, q[1])).reverse(), 56)), KD.mat('#f8e4b6', mt1)); g.add(lm);
        { const p = lm.geometry.attributes.position, cc = [], a = new T.Color('#f8e4b6'), b = new T.Color('#d9b47e'); for (let i = 0; i < p.count; i++) { col.copy(a).lerp(b, ss(-.05, -.5, p.getY(i))); cc.push(col.r / a.r, col.g / a.g, col.b / a.b); } lm.geometry.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); }
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.3;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = alt[k];
          g.add(pon(KD.cyl(.98, 1.1, h + .3, A1, mt1), x, (h - .3) / 2, 0), pon(KD.cyl(1.12, 1.12, .18, A2, mt1), x, h - .07, 0), pon(KD.cyl(1.13, 1.15, .2, A3, mt1), x, .06, 0));
          for (let q = 0; q < 8; q++) { const a = q / 8 * TAU + .39; if (Math.cos(a) > .8) continue; g.add(pon(KD.box(.34, .24, .3, A2, { mate: 1, r: .3 }), x + Math.sin(a) * .92, h + .1, Math.cos(a) * .92, a)); }
          const [cv, c2] = lienzo(128, 128); c2.fillStyle = fc[k]; c2.beginPath(); c2.arc(64, 64, 62, 0, TAU); c2.fill(); c2.fillStyle = '#ffffff'; c2.beginPath(); c2.arc(64, 64, 50, 0, TAU); c2.fill(); c2.fillStyle = tc[k]; c2.font = '600 78px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(k + 1), 64, 70);
          const s = Math.min(.42, h * .3), pl = new T.Mesh(new T.CircleGeometry(s, 32), new T.MeshBasicMaterial({ map: textura(cv) })); pl.position.set(x, h * .5, 1.09 - (h * .5 / (h + .3)) * .06); pod.g.add(pl);
          o.fig.removeFromParent(); (o.ff.legs || []).forEach(l => { l.visible = true; }); if (o.ff.falda) o.ff.falda.visible = true;
          o.fig.scale.setScalar(1.08); o.fig.position.set(x, h + .02, .05); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig); o.arms.forEach((a, s2) => { a.rotation.z = o.arm0[s2]; a.rotation.x = 0; });
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        palmera(g, -6.2, -2.2, 6.4, -.45, .3); palmera(g, 6.6, -1.6, 7, .5, -.3); castillito(g, -5.5, 2.4, .95); pelota(g, 5.2, 2.6, .6); cubeta(g, 4.4, 4, '#3b82f6', 1.2);
        for (const [x, z, c] of [[-2.6, 3.6, '#ff8a5c'], [1.4, 4.4, '#ec5f8f'], [6.6, .8, '#ffc93d']]) { const e = new T.Group(); estrella(e, 0, 0, c, 1, x); e.children[0].position.set(x, 0, z); g.add(e); }
        pod.g.add(funde(g, FU)); tmp.forEach(q => q.dispose()); tmp.length = 0;
        sol.target.position.set(PX, 0, PZ); sol.position.set(PX - 8, 19, PZ + 11);
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; co.el = .1; co.z = PZ; sac = 0; encPodio();
      }
      /* el podio se centra en lo que deja libre el panel de resultados (a la derecha; abajo si la pantalla es alta) */
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) { co.x = PX; co.y = 3.2; co.d = Math.max(10, (pod.ancho + .6) / (tf * asp)); pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(10, (pod.ancho + 1) / (tf * asp * f)); co.x = PX + (1 - f) * co.d * tf * asp; co.y = 2.4; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite(PX + (Math.random() - .5) * 13, 7.6, PZ + (Math.random() - .5) * 3 - .5, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        for (const it of pod.items) {
          const o = it.o, f = o.ff; o.fig.anim(tv + it.k, it.k === 0 ? 'festeja' : it.ult ? 'triste' : false);
          if (it.k === 0) gesto(o, 'risa'); else if (it.ult) gesto(o, 'triste'); else if (it.k === 1) { gesto(o, 'feliz'); o.arms.forEach(a => { a.rotation.x = -1.15 + .22 * Math.sin(tv * 15); }); } else gesto(o, 'normal');
          o.fig.position.y = it.h + .02;
        }
        encPodio();
      }

      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); ajusta(); if (pod) encPodio(); },
        muestraHud() { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = false; },
        balaNueva(s) { s.tr = 0; s.pul = 0; },
        dispara(p, a, nb) {
          const o = PV[p.i], dx = Math.sin(a), dz = Math.cos(a), x = p.x + dx * 1.55, z = p.z + dz * 1.55; p.ret = 1; p.sq = Math.max(p.sq, .3); o.fog = .09; o.fogon.visible = true;
          ch.emite(x, .87, z, { n: 7, col: ['#fff6c8', '#ffd45e', '#ffffff'], vel: 2, arriba: 1.2, tam: .12, vida: .26, g: 4, dx: dx * 4, dz: dz * 4 });
          ch.emite(x, .87, z, { n: 4, col: ['#ffffff', '#f1eadf'], vel: .8, arriba: .9, tam: .3, vida: .5, g: -.6, dx: dx * 1.1, dz: dz * 1.1 });
          son.tono(200, 70, .17, 'triangle', .15); son.ruido(.13, 950, 280, .12, .9); if (nb > 1) { son.tono(300, 120, .15, 'square', .04, .03); son.ruido(.1, 1400, 500, .06, .9, .05); }
          sac = Math.max(sac, .06 + .05 * nb);
        },
        rebote(s) {
          s.pul = 1; ch.emite(s.x, .74, s.z, { n: 7, col: ['#ffffff', '#fff3b0', s.d.j.col], vel: 2.6, arriba: 2.2, tam: .1, vida: .3 });
          son.tono(900 + s.reb * 260, 640 + s.reb * 120, .07, 'sine', .07); son.ruido(.04, 3200, 1800, .03, 1.5);
        },
        // como: 1 = se le acabaron los rebotes, 2 = dio en una torre, 3 = dio en un tanque, 4 = chocó con otra bala
        balaFin(s, como) {
          if (como === 1) { ch.emite(s.x, .74, s.z, { n: 8, col: ['#ffffff', KIT.mix(s.d.j.col, '#ffffff', .5), '#f1eadf'], vel: 1.5, arriba: 1.2, tam: .16, vida: .34, g: 2 }); son.ruido(.09, 1300, 500, .045, 1); }
          else if (como === 4) { ch.emite(s.x, .74, s.z, { n: 14, col: ['#ffffff', '#fff3b0', '#ffd45e'], vel: 3.4, arriba: 2.6, tam: .12, vida: .36 }); son.tono(1250, 500, .1, 'triangle', .1); son.ruido(.08, 2600, 900, .08, 1.2); }
        },
        torre(q) {
          TV[q.i].tem = .35; ponTorres();
          ch.emite(q.x, q.hp > 0 ? .9 : .5, q.z, { n: q.hp > 0 ? 12 : 26, col: [T1, T2, '#f6e3b6', T3], vel: q.hp > 0 ? 2.4 : 3.4, arriba: q.hp > 0 ? 2.6 : 3.6, tam: .17, vida: .55, rx: .7 });
          if (q.hp > 0) son.ruido(.16, 520, 160, .12, .7); else { ch.emite(q.x, 1.3, q.z, { n: 5, col: ['#ef4b5c', '#ffffff'], vel: 2, arriba: 4, tam: .12, vida: .9, g: 9, plano: true }); son.ruido(.32, 420, 90, .17, .6); son.tono(150, 60, .22, 'sine', .12); }
        },
        golpe(p, s, quien) {
          const o = PV[p.i]; p.gol = .75; p.sq = 1; p.luz = 1; sac = Math.max(sac, .6); vidas(p, true);
          if (s) { ch.emite(s.x, .8, s.z, { n: 16, col: ['#ffffff', '#ffe27a', p.j.col, s.d.j.col], vel: 4, arriba: 3.4, tam: .14, vida: .45 }); ch.emite(p.x, 1, p.z, { n: 6, col: ['#5a5560', '#8a8590', '#ffffff'], vel: 1.3, arriba: 1.8, tam: .34, vida: .7, g: -1 }); son.ruido(.2, 1900, 200, .2, .8); son.tono(330, 90, .26, 'sawtooth', .09); son.tono(150, 50, .3, 'sine', .2); }
          else { ch.emite(p.x, .3, p.z, { n: 22, col: ['#ffffff', '#bdf0f4', '#6fd6e6'], vel: 2.8, arriba: 5, tam: .16, vida: .6, rx: 1 }); son.ruido(.32, 700, 2000, .16, .6); son.tono(260, 90, .25, 'sine', .14); }
          if (quien && quien !== p) { quien.fel = 1.1; }
          if (o.lab) { o.lab.animate([{ transform: o.lab.style.transform + ' scale(1.35)' }, { transform: o.lab.style.transform + ' scale(1)' }], { duration: 260, easing: 'ease-out' }); }
        },
        escudoRoto(p) {
          p.sq = .6; sac = Math.max(sac, .3); ch.emite(p.x, .9, p.z, { n: 22, col: ['#ffffff', '#9fe8ff', '#5cc9f5'], vel: 4.2, arriba: 2.8, tam: .13, vida: .5, rx: 1.6 });
          son.tono(1500, 520, .22, 'sine', .12); son.tono(2200, 900, .18, 'triangle', .06, .02); son.ruido(.12, 4000, 1500, .07, 1.5); flotante(p, '¡Paf!', '#2f9bf0');
        },
        fuera(p, lugar) {
          const o = PV[p.i], quedan = P.filter(q => q.vivo).length; hud.fuera(p.i, lugar); vidas(p, false);
          if (quedan > 1) aviso('¡' + p.j.n + ' queda fuera!', p.j.col, 1600);
          o.g.visible = false; o.aro.visible = false; if (o.lab) o.lab.hidden = true;
          const q = quemas[p.i]; q.position.set(p.x, .03, p.z); q.rotation.y = Math.random() * 6; q.visible = true;
          bum.position.set(p.x, .9, p.z); onda.position.set(p.x, .06, p.z); bum.visible = onda.visible = true; tBum = .3;
          ch.emite(p.x, .9, p.z, { n: 30, col: ['#ffffff', '#ffe27a', '#ff9a3c', p.j.col], vel: 6, arriba: 5.5, tam: .17, vida: .7 });
          ch.emite(p.x, .9, p.z, { n: 20, col: ['#6b6672', '#9b96a2', '#c9c5cf', '#ffffff', '#fff3d6'], vel: 2.4, arriba: 2.6, tam: .4, vida: 1.05, g: -1.2, rx: .9 });
          ch.emite(p.x, 1, p.z, { n: 16, col: [p.j.col, KIT.mix(p.j.col, '#ffffff', .4), '#434a59', '#e6e9ef'], vel: 4.4, arriba: 7, tam: .2, vida: 1.2, g: 16, plano: true });
          son.ruido(.7, 950, 60, .3, .5); son.tono(130, 35, .6, 'sine', .26); son.tono(950, 220, .75, 'sine', .08, .12);
          sac = 1.1; congela = .13; lento = .4; tLento = .6; despega(p, o);
        },
        cajaNueva(cj) { const o = CV.find(q => !q.g.visible) || CV[0]; o.cj = cj; o.t = 0; o.tS = 0; o.sale = 0; o.caja.material = cajaMat[cj.tipo]; o.caja.scale.setScalar(1); o.g.scale.setScalar(1); o.g.rotation.set(0, 0, 0); o.g.visible = o.an.visible = o.pc.visible = true; o.pc.scale.setScalar(.001); o.an.position.set(cj.x, .04, cj.z); o.am.color.set(CCOL[cj.tipo]); son.tono(1250, 700, .55, 'sine', .045); },
        cajaCae(cj) { const o = cajaDe(cj); if (o) o.tS = 0; ch.emite(cj.x, .1, cj.z, { n: 12, col: ['#f6e3b6', '#fff3d6', '#ecd29b'], vel: 2.4, arriba: 1.4, tam: .16, vida: .45, g: 4 }); son.tono(170, 80, .14, 'sine', .14); son.ruido(.08, 700, 250, .06, .9); },
        cajaToma(p, cj) {
          const o = cajaDe(cj); if (o) o.sale = .18; p.sq = Math.max(p.sq, .5); p.fel = Math.max(p.fel, .7);
          ch.emite(cj.x, .8, cj.z, { n: 18, col: ['#ffffff', CCOL[cj.tipo], '#ffe27a'], vel: 3.2, arriba: 4, tam: .12, vida: .55 });
          if (cj.tipo === 0) { son.notas([660, 880, 1320], .07, 'sine', .12); flotante(p, '¡Escudo!', CCOL[0]); } else { son.notas([523, 659, 784], .06, 'square', .055); flotante(p, '¡Triple!', CCOL[1]); }
        },
        cajaFuera(cj) { const o = cajaDe(cj); if (o) o.sale = .18; ch.emite(cj.x, .4, cj.z, { n: 10, col: ['#ffffff', '#bdf0f4'], vel: 2, arriba: 3, tam: .14, vida: .5 }); },
        marea() { aviso('¡Sube la marea!', '#1787b8', 2400); son.ruido(1.7, 300, 1500, .16, .5); son.notas([392, 330, 262], .16, 'triangle', .12); },
        gana(g) { son.notas([523, 659, 784], .1, 'triangle', .13); aviso('¡' + g.j.n + ' gana la batalla!', g.j.col, 2600); },
        cierra() { cerrado = true; css.remove(); PV.forEach(o => { if (o.lab) o.lab.remove(); }); if (reloj) reloj.remove(); X.dom.querySelectorAll('.tq-flota').forEach(e => e.remove()); ch.cierra(); KD.dispose(); KB.dispose(); tmp.forEach(q => q.dispose()); [burbGeo, burbMat, fogGeo, fogMat, aroGeo, cajaGeo, anGeo, quemaGeo, quemaMat, mMate, mBri, mNube, grano].forEach(q => q.dispose()); cajaMat.forEach(q => { q.map.dispose(); q.dispose(); }); if (quemaMat.map) quemaMat.map.dispose(); PV.forEach(o => { o.mt.dispose(); o.mb.dispose(); if (o.fig.parent == null) MINI.suelta(o.fig); }); MINI.suelta(esc); }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) X.ui.intro({ titulo: 'Tanquecitos', regla: 'Dispara a los demás tanques. Las balas rebotan en las paredes. Con tres golpes quedas fuera: gana el último tanque que quede.', accion: 'disparar', pista: 'Las cajas dan un escudo o un disparo triple. ¡Cuidado: tus propias balas también te pegan cuando rebotan! Al minuto sube la marea.' })
        .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
        .then(() => { X.ent.limpia(); fase = 'juego'; });
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) V.cierra(); },
      dev: { P, balas, torres, cajas, muros, mar, est, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get fuera() { return fuera.map(p => ({ i: p.i, t: p.tF })); } }
    };
  }
})();
