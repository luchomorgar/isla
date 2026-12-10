'use strict';
/* Minijuego "Último en la Cima".
   Cada quien va parado sobre una pelota en la punta del volcán. El piso son columnas de piedra que se hunden en la lava,
   de afuera hacia adentro. Chocas a los demás para sacarlos; quien cae a la lava queda fuera. Gana el último que quede arriba.
   Un solo botón: embestir (un empujón corto que tarda un par de segundos en recargarse). */
(() => {
  const T = THREE, PI = Math.PI, R3 = Math.sqrt(3), { clamp, angdif } = MINI;
  const RH = 1.2;               // radio de cada columna (son hexágonos)
  const RB = .82;               // radio de la pelota
  const LAVA = -7.2;            // altura de la lava
  const ALTO = 11;              // largo de las columnas
  const ACEL = 11.5, ROCE = 1.35, G = 30;
  const EMB = 8.5, EMB_T = .36, EMB_CD = 2.2;   // embestida: empujón, cuánto dura la fuerza extra y cuánto tarda en recargar
  const VMAX = 8.6;             // lo más rápido que sale alguien de un choque
  const AVISO = 1.5;            // segundos que tiembla una columna antes de hundirse
  const T0 = 3.5, TF = 72;      // cuándo empieza a hundirse el piso y cuándo ya no quedaría nada
  const PASO = 1 / 120, PX = 600, EL = .7;
  // Máquinas: fácil, normal y difícil. react = cada cuánto deciden; ruido = qué tan mal apuntan; borde = cuánto cuidan la orilla;
  // mira = cuánto se adelantan a su propio impulso; emb = ganas de embestir; esq = esquivan embestidas; salva = se salvan embistiendo hacia adentro.
  const NIV = [
    { react: .3, ruido: .45, borde: .95, mira: .32, emb: .25, esq: 0, salva: .1 },
    { react: .2, ruido: .24, borde: 1.15, mira: .45, emb: .6, esq: .4, salva: .45 },
    { react: .1, ruido: .08, borde: 1.5, mira: .55, emb: .9, esq: .9, salva: 1 }
  ];
  const PISO = ['#ffcf4a', '#fff4e2', '#ffe3bd', '#ffcba0', '#f9ad8b', '#ee8f7b'];
  const ROCA = ['#6e5650', '#5f4947', '#523d3e', '#7b625c'];

  MINI.registra({ id: 'cima', n: 'Último en la Cima', d: 'Empuja a los demás fuera de la cima. El piso se va hundiendo: gana quien quede arriba.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, N = 4, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(38, 16 / 9, .5, 520);

    /* ---------- el piso: columnas en panal ---------- */
    const tiles = [], mapa = new Map();
    for (let q = -N; q <= N; q++) for (let r = Math.max(-N, -q - N); r <= Math.min(N, -q + N); r++) {
      const x = RH * R3 * (q + r / 2), z = RH * 1.5 * r, an = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
      const t = { q, r, x, z, an, d: Math.hypot(x, z), est: 0, ta: 0, y: 0, vy: 0, sal: false, i: tiles.length, tem: Math.random() * 9, col: new T.Color(PISO[Math.min(an, PISO.length - 1)]) };
      t.col.offsetHSL(0, 0, (Math.random() - .5) * .035); tiles.push(t); mapa.set(q + ',' + r, t);
    }
    // se hunden de afuera hacia adentro, con algo de desorden para que la orilla no sea un círculo perfecto
    const cola = tiles.slice().sort((a, b) => (b.d + b.tem * .15) - (a.d + a.tem * .15));
    cola.forEach((q, k) => { q.tAv = T0 + (TF - T0) * (1 - Math.sqrt(1 - k / cola.length)); });
    function hex(x, z) {
      const fq = (R3 / 3 * x - z / 3) / RH, fr = (2 / 3 * z) / RH; let q = Math.round(fq), r = Math.round(fr);
      const s = Math.round(-fq - fr), dq = Math.abs(q - fq), dr = Math.abs(r - fr), ds = Math.abs(s + fq + fr);
      if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
      return mapa.get(q + ',' + r);
    }
    // 0 = no hay piso, 1 = está temblando, 2 = firme
    const suelo = (x, z) => { const t = hex(x, z); return !t || t.est >= 2 ? 0 : t.est === 1 ? 1 : 2; };
    const C = { x: 0, z: 0, R: 1, Rm: 1 };   // centro del piso firme, su radio aproximado y hasta dónde llega lo que queda
    function centro() {
      let sx = 0, sz = 0, k = 0, m = 0;
      for (const q of tiles) if (q.est === 0) { sx += q.x; sz += q.z; k++; }
      if (!k) for (const q of tiles) if (q.est === 1) { sx += q.x; sz += q.z; k++; }
      if (k) { C.x = sx / k; C.z = sz / k; }
      C.R = Math.max(1, Math.sqrt(Math.max(k, 1) * 2.598 / PI) * RH);
      for (const q of tiles) if (q.est < 2) m = Math.max(m, Math.hypot(q.x - C.x, q.z - C.z));
      C.Rm = m + RH;
    }
    centro();

    /* ---------- jugadores ---------- */
    const a0 = Math.random() * PI * 2, r0 = N * RH * R3 * .5;
    const P = jug.map((j, i) => {
      const a = a0 + i / n * PI * 2;
      return { j, i, x: Math.sin(a) * r0, z: Math.cos(a) * r0, y: 0, vx: 0, vz: 0, vy: 0, vivo: true, hundido: false, tF: 0, cd: 2.6, emb: 0, atur: 0, mira: a + PI, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), ctl: { x: 0, z: 0, emb: false, pide: 0 }, ia: { t: Math.random() * .3, obj: null, lado: Math.random() < .5 ? 1 : -1 }, sq: 0, gol: 0 };
    });

    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, sig = 0, lento = 1, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, apuro = false;
    const fin = new Promise(r => { finOk = r; }), mov = [], fuera = [];

    /* ---------- máquinas ---------- */
    function piensa(p, h) {
      const ia = p.ia, c = p.ctl; ia.t -= h; if (ia.t > 0) return;
      const L = NIV[p.niv]; ia.t = L.react * (.7 + Math.random() * .6);
      // 1) miedo a la orilla: un empujón contrario a donde ya no hay piso
      let ax = 0, az = 0;
      for (let k = 0; k < 8; k++) {
        const a = k * PI / 4, sx = Math.sin(a), sz = Math.cos(a), s1 = suelo(p.x + sx * 1.25 * RH, p.z + sz * 1.25 * RH), s2 = suelo(p.x + sx * 2.5 * RH, p.z + sz * 2.5 * RH);
        const f = (s1 === 0 ? 1 : s1 === 1 ? .7 : 0) + (s2 === 0 ? .4 : s2 === 1 ? .25 : 0);
        ax -= sx * f; az -= sz * f;
      }
      // 2) a dónde me lleva mi propio impulso
      const sp = Math.hypot(p.vx, p.vz), sf = suelo(p.x + p.vx * L.mira, p.z + p.vz * L.mira);
      // 3) a quién voy: al que esté más cerca de la orilla y no muy lejos de mí
      let obj = null, mejor = -1e9;
      for (const q of P) if (q !== p && q.vivo) {
        const val = Math.hypot(q.x - C.x, q.z - C.z) / C.R * 2 - Math.hypot(q.x - p.x, q.z - p.z) * .2 + (ia.obj === q ? .35 : 0) + Math.random() * .1;
        if (val > mejor) { mejor = val; obj = q; }
      }
      ia.obj = obj;
      const cx = C.x - p.x, cz = C.z - p.z, cd = Math.hypot(cx, cz) || 1;
      let dx = 0, dz = 0, emb = false, ex = 0, ez = 0;
      if (obj) {
        const ox = obj.x - C.x, oz = obj.z - C.z, ol = Math.hypot(ox, oz), ux = ol > .3 ? ox / ol : 0, uz = ol > .3 ? oz / ol : 0;   // "hacia afuera", visto desde el rival
        const tx = obj.x - p.x, tz = obj.z - p.z, td = Math.hypot(tx, tz) || 1, al = ol > .3 ? (tx * ux + tz * uz) / td : 1;      // 1 = empujarlo ahora lo manda derecho afuera
        if (al > .2 || td < RB * 2 + .4) { dx = tx / td; dz = tz / td; }
        else {   // lo rodeo para quedar del lado de adentro
          const qx = obj.x - ux * 2.4 - uz * ia.lado * 1.4 - p.x, qz = obj.z - uz * 2.4 + ux * ia.lado * 1.4 - p.z, ql = Math.hypot(qx, qz) || 1; dx = qx / ql; dz = qz / ql;
        }
        // embestir: alineado, a buena distancia y con piso detrás del rival (o con el rival ya muy afuera)
        if (p.cd <= 0 && al > .35 && td > RB * 2 + .2 && td < 3.9 && Math.random() < L.emb) {
          const k = td / 13, lx = obj.x + obj.vx * k - p.x, lz = obj.z + obj.vz * k - p.z, ll = Math.hypot(lx, lz) || 1;
          const seguro = p.niv === 0 || suelo(p.x + lx / ll * 3.4, p.z + lz / ll * 3.4) !== 0;
          if (seguro && (p.vx * tx + p.vz * tz) / td > -1.5) { emb = true; ex = lx / ll; ez = lz / ll; }
        }
      }
      // no persigo a nadie hacia la orilla si yo también estoy afuera
      const af = cd / C.R, hf = -(dx * cx + dz * cz) / cd;
      if (hf > 0 && af > .55) { const w = Math.max(.12, 1 - (af - .55) * 2.6 * (.5 + L.borde * .5)); dx *= w; dz *= w; }
      // 4) quedarme en la parte de adentro
      const kc = clamp((af - .5) * 2.4, 0, 1.8);
      dx += cx / cd * kc + ax * L.borde * .55; dz += cz / cd * kc + az * L.borde * .55;
      // 5) si el impulso me saca, freno y vuelvo (y si puedo, me salvo embistiendo hacia adentro)
      if (sf !== 2 && sp > .5) {
        const w = sf === 0 ? 2.4 : 1.1; dx = dx * .3 - p.vx / sp * w + cx / cd * w * .6; dz = dz * .3 - p.vz / sp * w + cz / cd * w * .6; emb = false;
        if (sf === 0 && sp > 3 && p.cd <= 0 && Math.random() < L.salva) { emb = true; const l = Math.hypot(dx, dz) || 1; ex = dx / l; ez = dz / l; }
      }
      // 6) esquivar una embestida que viene derecho a mí
      if (L.esq) for (const q of P) if (q !== p && q.vivo && q.emb > 0) {
        const rx = p.x - q.x, rz = p.z - q.z, rd = Math.hypot(rx, rz) || 1, qs = Math.hypot(q.vx, q.vz) || 1;
        if (rd < 4.5 && (q.vx * rx + q.vz * rz) / (qs * rd) > .8 && Math.random() < L.esq) {
          let px = -q.vz / qs, pz = q.vx / qs; if (px * cx + pz * cz < 0) { px = -px; pz = -pz; }
          dx = px * 1.6 + dx * .3; dz = pz * 1.6 + dz * .3; emb = false;
        }
      }
      // 7) pulso: las máquinas fáciles apuntan peor
      if (emb) { dx = ex; dz = ez; }
      const m = Math.hypot(dx, dz), an = Math.atan2(dx, dz) + (Math.random() - .5) * 2 * L.ruido * (emb ? .6 : 1);
      if (m < .05) c.x = c.z = 0; else { c.x = Math.sin(an); c.z = Math.cos(an); }
      if (emb) c.emb = true;
    }

    /* ---------- un paso de física ---------- */
    function paso(h) {
      t += h;
      if (fase === 'juego') {
        while (sig < cola.length && cola[sig].tAv <= t) { const q = cola[sig++]; q.est = 1; q.ta = t; mov.push(q); centro(); if (V) V.avisa(q); }
      }
      for (let k = mov.length - 1; k >= 0; k--) {
        const q = mov[k];
        if (q.est === 1 && fase === 'juego' && t - q.ta >= AVISO) { q.est = 2; q.vy = -1; centro(); if (V) V.sueltaCol(q); }
        if (q.est === 2) {
          q.vy -= G * .7 * h; q.y += q.vy * h;
          if (!q.sal && q.y < LAVA + .2) { q.sal = true; if (V) V.hunde(q); }
          if (q.y < LAVA - 2.5) { q.est = 3; mov.splice(k, 1); if (V) V.toca(q); }
        }
      }
      for (const p of P) {
        if (p.hundido) continue;
        if (p.vivo) {
          if (fase === 'juego') { if (!p.hum) piensa(p, h); } else { p.ctl.x = p.ctl.z = 0; p.ctl.emb = false; p.ctl.pide = 0; }
          p.cd = Math.max(0, p.cd - h); p.emb = Math.max(0, p.emb - h); p.atur = Math.max(0, p.atur - h);
          const c = p.ctl; let ix = c.x, iz = c.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
          if (m > .25) p.mira = Math.atan2(ix, iz);
          if (c.emb) { c.emb = false; c.pide = .2; }
          if (c.pide > 0) { c.pide -= h; if (p.cd <= 0) { c.pide = 0; p.vx += Math.sin(p.mira) * EMB; p.vz += Math.cos(p.mira) * EMB; p.cd = EMB_CD; p.emb = EMB_T; if (V) V.embiste(p); } }
          // la embestida es un salto corto: quien embiste frena pronto; al que le pegan, en cambio, resbala lejos
          const k = p.atur > 0 ? .35 : 1, f = Math.exp(-(fase !== 'juego' ? ROCE * 5 : p.cd > EMB_CD - .75 ? ROCE * 2.4 : p.atur > 0 ? ROCE * 1.3 : ROCE) * h);
          p.vx = (p.vx + ix * ACEL * k * h) * f; p.vz = (p.vz + iz * ACEL * k * h) * f;
          const nx = p.x + p.vx * h, nz = p.z + p.vz * h;
          if (fase !== 'juego' && suelo(nx, nz) === 0) { p.vx = p.vz = 0; } else { p.x = nx; p.z = nz; }   // quien ya ganó no se cae por el impulso
        } else {
          p.vy -= G * h; p.y += p.vy * h; p.x += p.vx * h; p.z += p.vz * h;
          if (p.y < LAVA - RB * .3) { p.hundido = true; if (V) V.chapuzon(p); }
        }
      }
      // choques entre pelotas
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], B = P[b]; if (A.hundido || B.hundido || Math.abs(A.y - B.y) > RB * 1.4) continue;
        const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz); if (d >= RB * 2 || d < 1e-5) continue;
        const nx = dx / d, nz = dz / d, sol = (RB * 2 - d) / 2; A.x -= nx * sol; A.z -= nz * sol; B.x += nx * sol; B.z += nz * sol;
        const vn = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz; if (vn >= 0) continue;
        const ma = A.emb > 0 ? 2.3 : 1, mb = B.emb > 0 ? 2.3 : 1;       // quien embiste pesa más: empuja mucho y casi no rebota
        const jn = Math.max(1.82 * -vn / (1 / ma + 1 / mb), 1.4), ga = jn / ma, gb = jn / mb;
        A.vx -= nx * ga; A.vz -= nz * ga; B.vx += nx * gb; B.vz += nz * gb;
        for (const q of [A, B]) { const s = Math.hypot(q.vx, q.vz); if (s > VMAX) { q.vx *= VMAX / s; q.vz *= VMAX / s; } }   // nadie sale volando más de la cuenta
        if (ga > 3) A.atur = Math.max(A.atur, clamp(ga * .035, .1, .3)); if (gb > 3) B.atur = Math.max(B.atur, clamp(gb * .035, .1, .3));
        if (V) V.choque(A, B, -vn, ga, gb, A.x + nx * RB, A.z + nz * RB);
      }
      // ¿a quién se le acabó el piso?
      if (fase === 'juego') {
        let cay = null;
        for (const p of P) if (p.vivo && suelo(p.x, p.z) === 0) { p.vivo = false; p.tF = t; p.vy = 0; (cay || (cay = [])).push(p); }
        if (cay) {
          cay.sort((a, b) => Math.hypot(b.x - C.x, b.z - C.z) - Math.hypot(a.x - C.x, a.z - C.z));   // si caen a la vez, sale primero el que estaba más afuera
          for (const p of cay) { fuera.push(p); if (V) V.cae(p, n - fuera.length + 1); }
        }
        const v = P.filter(p => p.vivo); if (v.length <= 1) remata(v[0] || null);
      }
    }
    function remata(g) {
      fase = 'remate'; tRem = 0;
      if (!g) { g = fuera[fuera.length - 1]; }
      ganador = g; orden = [g.i, ...fuera.filter(p => p !== g).reverse().map(p => p.i)];
      for (let k = mov.length - 1; k >= 0; k--) { const q = mov[k]; if (q.est === 1) { q.est = 0; mov.splice(k, 1); if (V) V.toca(q); } }
      centro();
      if (pr) { hecho = true; finOk(orden); return; }
      lento = .22; V.gana(g);
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') for (const p of P) if (p.hum && p.vivo) { const e = X.ent.leer(p.i); p.ctl.x = e.x; p.ctl.z = e.y; if (e.ap) p.ctl.emb = true; }
        const prisa = fase === 'juego' && !pr && !X.demo && P.some(p => p.hum) && !P.some(p => p.hum && p.vivo) ? 2 : 1;
        if (prisa > 1 && !apuro) { apuro = true; X.ui.aviso('Avance rápido', '#6b7a8c', 1800); }
        acum += dt * lento * prisa; let k = 0; while (acum >= PASO && k++ < 14) { paso(PASO); acum -= PASO; }
      }
      if (fase === 'remate' && !pr) {
        tRem += dt; if (tRem > 1.05) lento = 1;
        if (tRem > 3.2 && !podioYa) { podioYa = true; if (X.demo) { hecho = true; finOk(orden); } else X.ui.flash().then(() => { fase = 'podio'; V.podio(orden); return X.ui.resultado(orden); }).then(() => { hecho = true; finOk(orden); }); }
      }
      if (V) V.cuadro(dt, dt * lento);
    }

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const K = X.K, ui = X.ui, son = X.son, hud = ui.hud(), pon = ui.etiquetas(), ch = MINI.chispas(esc, 300);
      const d = new T.Object3D(), col = new T.Color(), CAL = new T.Color('#ff4a12'), eje = new T.Vector3(), sucias = new Set(), propios = [];
      let W = 1280, Hh = 720, sac = 0, tTic = 0, tBur = 0, pod = null, tConf = 0, avisado = false;
      esc.background = new T.Color('#bfe3f8'); esc.environment = X.env; esc.fog = new T.Fog('#d9ecf7', 90, 330);
      const domo = MINI.cielo('#4fa8ee', '#ffe9d2', '#8fcdf6'); esc.add(domo);
      const hemi = new T.HemisphereLight('#fff6ea', '#ff8a4a', 1.0), sol = new T.DirectionalLight('#fff1dc', 2.3);
      sol.position.set(9, 20, 10); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = sc.bottom = -13; sc.right = sc.top = 13; sc.near = 1; sc.far = 70; }
      esc.add(hemi, sol, sol.target);

      // columnas: una sola malla con todas
      function columnaGeo() {
        const g = new T.LatheGeometry([[.96, -ALTO], [.96, LAVA], [.96, LAVA + 2.8], [.96, -.16], [.915, -.045], [.85, 0], [0, 0]].map(p => new T.Vector2(p[0] * RH, p[1])), 6).toNonIndexed(); g.computeVertexNormals();
        const p = g.attributes.position, c = [], a = new T.Color(), top = new T.Color(1, 1, 1), bis = new T.Color(.86, .8, .78), lad = new T.Color(.56, .42, .42), hon = new T.Color(.36, .23, .25), bra = new T.Color(2.4, .8, .22);
        for (let i = 0; i < p.count; i++) {
          const y = p.getY(i);
          if (y > -.001) a.copy(top); else if (y > -.1) a.copy(bis); else if (y > LAVA + 2.79) a.copy(lad).lerp(hon, clamp((-.16 - y) / (-.16 - (LAVA + 2.8)), 0, 1)); else a.copy(hon).lerp(bra, clamp((LAVA + 2.8 - y) / 2.8, 0, 1));
          c.push(a.r, a.g, a.b);
        }
        g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
      }
      const cm = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .46, clearcoat: .5, clearcoatRoughness: .35, envMapIntensity: .45 });
      const cols = new T.InstancedMesh(columnaGeo(), cm, tiles.length); cols.castShadow = cols.receiveShadow = true; cols.frustumCulled = false; cols.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(cols);
      function ponCol(q) {
        let x = q.x, y = q.y, z = q.z; col.copy(q.col);
        if (q.est === 1) { const k = clamp((t - q.ta) / AVISO, 0, 1), am = .012 + .04 * k; x += Math.sin(tv * 47 + q.tem) * am; z += Math.cos(tv * 41 + q.tem * 2) * am; y = -.03 - .1 * k; col.lerp(CAL, .18 + .62 * k * (.5 + .5 * Math.sin((t - q.ta) * (8 + 14 * k)))); }
        else if (q.est === 2) col.lerp(CAL, .8);
        d.position.set(x, y, z); d.rotation.set(0, 0, 0); d.scale.setScalar(q.est === 3 ? 1e-4 : 1); d.updateMatrix(); cols.setMatrixAt(q.i, d.matrix); cols.setColorAt(q.i, col);
      }
      tiles.forEach(ponCol);

      // lava: manchas de tres tonos que se mueven despacio
      const lm = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, c0: { value: new T.Color('#c23a10') }, c1: { value: new T.Color('#ff5a14') }, c2: { value: new T.Color('#ffd95a') } },
        vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float t; uniform vec3 c0, c1, c2; varying vec2 vP;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
          float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
          void main(){
            vec2 p = vP * .2; float tt = t * .07;
            vec2 q = vec2(fbm(p + vec2(tt, -tt)), fbm(p + vec2(5.2 - tt, 1.3 + tt)));
            float f = fbm(p * 1.5 + q * 2.4 + vec2(0., tt * 1.5));
            vec3 c = mix(c0, c1, smoothstep(.3, .44, f));
            c = mix(c, c2 * 1.2, smoothstep(.58, .7, f + .03 * sin(t * 1.6 + f * 30.)));
            c *= 1. - .3 * smoothstep(13., 19., length(vP));
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      const lava = new T.Mesh(new T.CircleGeometry(24, 56).rotateX(-PI / 2), lm); lava.position.y = LAVA; esc.add(lava);

      // cráter: pared, rocas de la orilla, chorros de lava, y a lo lejos nubes y una montaña nevada
      const deco = new T.Group(); esc.add(deco);
      { const pm = K.mat('#5a4245', { mate: 1 }).clone(); pm.side = T.BackSide; propios.push(pm); const w = new T.Mesh(new T.CylinderGeometry(19.6, 16.6, 9, 64, 1, true), pm); w.position.y = LAVA + 3.6; w.receiveShadow = true; deco.add(w);
        const fal = new T.Mesh(new T.CylinderGeometry(20.6, 58, 38, 64, 1, true), K.mat('#6a5250', { mate: 1 })); fal.position.y = LAVA + 8.1 - 19; deco.add(fal); }   // la falda del volcán, por fuera
      { const gm = new T.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .32, depthWrite: false }), r = new T.Mesh(new T.RingGeometry(15.2, 17.2, 72).rotateX(-PI / 2), gm); r.position.y = LAVA + .03; deco.add(r); }
      let sem = 5; const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd(), mate = { mate: 1, raw: true };
      for (let i = 0; i < 46; i++) {
        const a = i / 46 * PI * 2 + rr(-.04, .04), r = rr(19.8, 22), s = rr(1.5, 2.9), m = K.E(s * rr(.9, 1.3), s * rr(.7, 1.2), s * rr(.9, 1.3), ROCA[i % 4], mate);
        m.position.set(Math.sin(a) * r, LAVA + 8.1 + rr(-.5, 1.1), Math.cos(a) * r); m.rotation.set(rr(-.4, .4), rr(0, 3), rr(-.4, .4)); deco.add(m);
        if (i % 2) { const s2 = rr(1, 1.8), m2 = K.E(s2 * 1.2, s2 * .8, s2, ROCA[(i + 1) % 4], mate); m2.position.set(Math.sin(a + .07) * rr(15.6, 16.6), LAVA + rr(.1, .6), Math.cos(a + .07) * rr(15.6, 16.6)); m2.rotation.y = rr(0, 3); deco.add(m2); }
      }
      for (const a of [PI + .5, PI - .62, PI + 1.55, PI - 1.5, .9, -.8]) {
        const g = new T.Group(), ch1 = K.cyl(.42, .95, 7, '#ff6a1c', { raw: true, glow: .55 }), ch2 = K.cyl(.16, .5, 7, '#ffb640', { raw: true, glow: .7 }); ch1.scale.z = .3; ch2.scale.z = .34; ch2.position.set(.08, 0, .06);
        const boca = K.E(1.7, 1, 1.3, ROCA[2], mate); boca.position.y = 3.8; g.add(ch1, ch2, boca); g.position.set(Math.sin(a) * 17.9, LAVA + 3.5, Math.cos(a) * 17.9); g.rotation.order = 'YXZ'; g.rotation.y = a + PI; g.rotation.x = -.32; deco.add(g);
      }
      const nubes = [];
      for (let i = 0; i < 30; i++) { const a = rr(0, PI * 2), r = rr(30, 125), nb = MINI.nube(K, rr(3.5, 8.5)); nb.position.set(Math.sin(a) * r, rr(-20, -5) + r * .09, Math.cos(a) * r); nb.rotation.y = rr(-.4, .4); deco.add(nb); nubes.push(nb); }
      for (const [x, z, s] of [[-70, -190, 1], [-22, -210, .72], [-118, -200, .6]]) {
        const m = K.cone(46 * s, 70 * s, '#938eb0', mate), nv = K.cone(15.2 * s, 23 * s, '#ffffff', mate); m.position.set(x, -18 + 35 * s, z); nv.position.set(x, -18 + 70 * s - 11.5 * s + .2, z); m.castShadow = nv.castShadow = false; deco.add(m, nv);
      }

      // pelotas y muñecos
      const PV = P.map(p => {
        const g = new T.Group(), bs = new T.Group(), bola = new T.Group(), giro = new T.Group(), porta = new T.Group(), fig = X.figura(p.j);
        bola.add(K.ball(RB, p.j.col, { gloss: 1 }));
        const banda = K.torus(RB * .99, RB * .08, '#ffffff'); banda.rotation.x = PI / 2; bola.add(banda);
        for (const s of [1, -1]) { const tp = K.E(RB * .36, RB * .09, RB * .36, '#ffffff', { raw: true }); tp.position.y = s * RB * .955; bola.add(tp); }
        bola.position.y = RB; bola.rotation.set(Math.random() * 3, Math.random() * 3, 0); bs.add(bola);
        fig.scale.setScalar(.96); porta.add(fig); giro.add(porta); giro.position.y = RB * 2 - .05; giro.rotation.y = p.mira; g.add(bs, giro); g.position.set(p.x, 0, p.z); esc.add(g);
        const am = new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: .85, depthWrite: false }), aro = new T.Mesh(new T.RingGeometry(RB * 1.08, RB * 1.36, 44).rotateX(-PI / 2), am); aro.position.set(p.x, .035, p.z); esc.add(aro);
        const arms = (fig.fig && fig.fig.arms) || [];
        return { g, bs, bola, giro, porta, fig, aro, am, yaw: p.mira, lag: 0, gesto: '', arms, arm0: arms.map(a => a.rotation.z), tum: 0 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      const brazos = (o, k) => o.arms.forEach((a, s) => { a.rotation.z = (s ? -1 : 1) * k; });
      { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = true; }

      /* cámara: gira despacio en la presentación y luego encuadra el piso que queda */
      const m = { az: .7, el: .46, d: 34, x: 0, y: .5, z: 0 }, co = Object.assign({}, m), pc = [];
      let mg = { arr: 8, aba: 8, izq: 6, der: 6 }, tMg = 0;
      for (let i = 0; i < 24; i++) pc.push([0, 0, 0]);
      function camara(dt) {
        tMg -= dt; if (tMg <= 0) { tMg = .5; if (!X.demo) mg = MINI.margenes(X.dom, { tactil: X.ent.humanos }); }
        const tf = Math.tan(cam.fov * PI / 360), asp = cam.aspect; let vel = 2.6;
        if (fase === 'podio') return;
        if (fase === 'intro') { m.az = .7 + tv * .16; m.el = .46; m.x = 0; m.y = .6; m.z = 0; m.d = Math.max((C.Rm + 2.5) / (tf * Math.min(asp, 1.7)) * 1.4, 27); if (asp < 1) m.d = Math.min(m.d, 58); vel = 5; }
        else {
          let sx = 0, sz = 0, k = 0; for (const p of P) if (p.vivo) { sx += p.x; sz += p.z; k++; }
          // lo más cerca posible con todo el piso que queda (y las cabezas de la orilla de atrás) en la zona libre;
          // en el celular parado se mira más desde arriba para que el piso redondo ocupe más alto de la pantalla
          const mx = k ? sx / k : C.x, mz = k ? sz / k : C.z, hB = 3.5, R = Math.max(C.Rm, 3.2), el = MINI.forma(W, Hh) < .4 ? 1.02 : EL;
          for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, x = Math.sin(a), z = Math.cos(a); pc[i][0] = C.x + x * (R + .3); pc[i][2] = C.z + z * (R + .3); pc[i + 12][0] = C.x + x * R * .85; pc[i + 12][1] = hB; pc[i + 12][2] = C.z + z * R * .85; }
          const r = MINI.encuadre(cam, pc, { az: 0, el, W, H: Hh, margen: mg });
          m.az = 0; m.el = el; m.y = r.y; m.x = r.x + (mx - C.x) * .2; m.z = r.z + (mz - C.z) * .12; m.d = Math.max(r.d, 11);
          if (fase === 'remate' && tRem > 1.05 && ganador) { m.x = ganador.x; m.z = ganador.z + .6; m.y = 1.5; m.d = Math.max(10.5, 7.5 / Math.min(asp, 1.4)); m.el = .5; vel = 3.2; }
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (m.el - co.el) * k; co.d += (m.d - co.d) * k; co.x += (m.x - co.x) * k; co.y += (m.y - co.y) * k; co.z += (m.z - co.z) * k; co.az += angdif(co.az, m.az) * k;
        pose();
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .55; cam.position.y += (Math.random() - .5) * sac * .55; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }

      function cuadro(dt, dj) {
        lm.uniforms.t.value = tv; sac = Math.max(0, sac - dt * 2.8);
        if (mov.length || sucias.size) { for (const q of mov) ponCol(q); sucias.forEach(ponCol); sucias.clear(); cols.instanceMatrix.needsUpdate = true; cols.instanceColor.needsUpdate = true; }
        nubes.forEach((nb, i) => { nb.position.x += dt * (.25 + (i % 3) * .12); if (nb.position.x > 130) nb.position.x = -130; });
        // burbujas de lava
        tBur -= dt; if (tBur <= 0 && fase !== 'podio') { tBur = .16; const a = Math.random() * PI * 2, r = 3 + Math.random() * 17; if (suelo(Math.sin(a) * r, Math.cos(a) * r) === 0) ch.emite(Math.sin(a) * r, LAVA + .1, Math.cos(a) * r, { n: 3, col: ['#ffd95a', '#ff8a2a', '#ffb347'], vel: .9, arriba: 3.4, tam: .17, vida: .75, g: 9 }); }
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        const enJuego = fase === 'juego' || fase === 'remate' || fase === 'cuenta';
        P.forEach((p, i) => {
          const o = PV[i];
          if (p.hundido) { if (o.g.visible) { o.g.visible = false; o.aro.visible = false; pon(i, 0, 0, false); } return; }
          const sp = Math.hypot(p.vx, p.vz);
          o.g.position.set(p.x, p.y, p.z);
          if (sp > .02) { eje.set(p.vz, 0, -p.vx).normalize(); o.bola.rotateOnWorldAxis(eje, sp * dj / RB); }
          p.sq = Math.max(0, p.sq - dt * 4.5); p.gol = Math.max(0, p.gol - dt);
          const sy = 1 - p.sq * .2; o.bs.scale.set(1 + p.sq * .16, sy, 1 + p.sq * .16);
          if (p.vivo) {
            const im = Math.hypot(p.ctl.x, p.ctl.z), obj = im > .25 || p.emb > 0 ? p.mira : sp > 1.2 ? Math.atan2(p.vx, p.vz) : o.yaw;
            o.yaw += angdif(o.yaw, obj) * Math.min(1, dt * 11); o.giro.rotation.y = o.yaw;
            o.giro.position.y = (RB * 2 - .05) * sy + Math.abs(Math.sin(tv * (7 + sp * 1.5))) * .05 * Math.min(1, sp / 2);
            const fw = Math.sin(o.yaw) * p.vx + Math.cos(o.yaw) * p.vz, emb = p.emb > 0 ? 1 : 0, at = p.atur > 0 ? p.atur / .3 : 0;
            o.porta.rotation.x += ((clamp(fw * .04, -.2, .3) + emb * .3 - at * .35) - o.porta.rotation.x) * Math.min(1, dt * 12);
            o.porta.rotation.z = Math.sin(tv * 34) * .12 * at;
            const gana = fase === 'remate' && p === ganador && tRem > 1.05;
            o.fig.anim(tv, sp > 1.3 && !gana);
            if (gana) { gesto(o, 'feliz'); brazos(o, 2.5 + .25 * Math.sin(tv * 11)); o.giro.position.y += Math.abs(Math.sin(tv * 5.5)) * .3; o.yaw += angdif(o.yaw, 0) * Math.min(1, dt * 6); }
            else gesto(o, p.gol > 0 ? 'wow' : p.emb > 0 ? 'normal' : 'feliz');
            if (p.emb > 0 && Math.random() < .7) ch.emite(p.x, RB * .5, p.z, { n: 1, col: ['#ffffff', p.j.col], vel: .8, arriba: 1.2, tam: .16, vida: .35, g: 3 });
            const lista = p.cd <= 0; o.aro.visible = fase === 'juego'; o.aro.position.set(p.x, .035, p.z); o.am.opacity = lista ? .9 : .22 + .4 * (1 - p.cd / EMB_CD); o.aro.scale.setScalar(lista ? 1 + .05 * Math.sin(tv * 7 + i) : .82);
            hud.carga(i, 1 - p.cd / EMB_CD);
            const s = MINI.aPantalla(p.x, RB * 2 + 1.9, p.z, cam, W, Hh); pon(i, s[0], s[1], enJuego && s[2]);
          } else {   // cayendo: el muñeco se queda un instante en el aire, manotea y cae dando vueltas
            o.aro.visible = false; o.lag = Math.min(1.5, o.lag + dt * 3.2); o.giro.position.y = RB * 2 - .05 + o.lag; o.tum += dt * 5.5; o.porta.rotation.x = Math.sin(o.tum) * .5; o.porta.rotation.z = Math.cos(o.tum * .8) * .4; o.giro.rotation.y += dt * 4;
            o.fig.anim(tv, true); gesto(o, 'wow'); brazos(o, 2.6 + .3 * Math.sin(tv * 22)); pon(i, 0, 0, false);
          }
        });
        if (fase === 'remate' && tRem > 1.05) { tConf -= dt; if (tConf <= 0 && ganador) { tConf = .09; ch.emite(ganador.x, 5.2, ganador.z, { n: 4, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 2.2, arriba: 1.5, tam: .11, vida: 2, g: 5, plano: true, rx: 3.4 }); } }
        ch.tick(dt); camara(dt);
      }

      /* podio: la entrega de lugares, sobre una nube */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; pod.g.position.set(PX, 0, 0); esc.add(pod.g);
        hud.quita(); P.forEach((p, i) => { pon(i, 0, 0, false); PV[i].aro.visible = false; PV[i].g.visible = false; });
        const base = MINI.nube(K, 1); base.scale.set(6.4, 2.7, 5.4); base.position.set(0, -2.95, -.4); pod.g.add(base);
        const esce = K.cyl(5.7, 6, .5, '#fff3df', { raw: true }); esce.position.y = -.25; esce.receiveShadow = true; const fil = K.torus(5.72, .1, '#ffc93d'); fil.rotation.x = PI / 2; fil.position.y = -.02; pod.g.add(esce, fil);
        for (let i = 0; i < 9; i++) { const nb = MINI.nube(K, 2.5 + (i % 3) * 1.4); nb.position.set(-34 + i * 8.5 + (i % 2) * 3, -4 + (i * 37 % 11), -22 - (i * 53 % 30)); pod.g.add(nb); pod.items.push({ nb }); }
        const xs = [[-1.3, 1.3], [0, -2.5, 2.5], [-1.25, -3.75, 1.25, 3.75]][ord.length - 2] || [0], alt = [1.7, 1.25, .95, .68], pc = ['#ffc93d', '#dfe4ea', '#eda06a', '#fff3df'], tc = ['#b77700', '#6b7684', '#9a5320', '#a08a7a'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.3;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = alt[k], caja = K.box(2.15, h, 2, pc[k], { r: .1 }); caja.position.set(x, h / 2, 0); pod.g.add(caja);
          const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d'); c2.fillStyle = '#ffffff'; c2.beginPath(); c2.arc(64, 64, 60, 0, PI * 2); c2.fill(); c2.fillStyle = tc[k]; c2.font = '600 86px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(k + 1), 64, 71);
          const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const s = Math.min(.42, h * .36), pl = new T.Mesh(new T.CircleGeometry(s, 32), new T.MeshBasicMaterial({ map: tx })); pl.position.set(x, h / 2, 1.012); pod.g.add(pl);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.08); o.fig.position.set(x, h, .15); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig); o.arms.forEach((a, s2) => { a.rotation.z = o.arm0[s2]; a.rotation.x = 0; });
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        sol.target.position.set(PX, 0, 0); sol.position.set(PX + 8, 19, 11);
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; co.el = .07; co.z = 0; sac = 0; encPodio();
      }
      /* el podio se centra en lo que deja libre el panel de resultados (a la derecha; abajo si la pantalla es alta) */
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360);
        if (asp <= 1.25) {
          // celular parado: la tarjeta va abajo, así que el podio (de los pies a las cabezas, y ≈ 0..4.2) entra entero en lo de arriba
          const r = X.dom.querySelector('.mn-res'), tope = r ? r.offsetTop - 14 : Hh * .55, arr = Math.max(8, Hh * .03), lib = Math.max(Hh * .3, tope - arr);
          const alto = 4.6, d = Math.max(9.5, (pod.ancho + .5) / (tf * asp), alto * Hh / (2 * tf * lib)), cy = 1 - (arr + tope) / Hh;   // centro de lo libre, de -1 a 1
          co.x = PX; co.d = d; co.y = 2.1 - cy * d * tf; pose(); return;
        }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(9.5, (pod.ancho + .9) / (tf * asp * f)); co.x = PX + (1 - f) * co.d * tf * asp; co.y = 2.35; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite(PX + (Math.random() - .5) * 13, 7.5, (Math.random() - .5) * 3 - .5, { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        for (const it of pod.items) {
          if (it.nb) { it.nb.position.x += dt * .3; continue; }
          const o = it.o, f = o.fig.fig; o.fig.anim(tv + it.k, false);
          if (it.k === 0) { o.fig.position.y = it.h + Math.abs(Math.sin(tv * 5.2)) * .34; gesto(o, 'feliz'); brazos(o, 2.5 + .28 * Math.sin(tv * 10)); }
          else if (it.ult) { gesto(o, 'triste'); if (f && f.head) f.head.rotation.x = .26; }
          else if (it.k === 1) { gesto(o, 'feliz'); o.arms.forEach(a => { a.rotation.x = -1.15 + .22 * Math.sin(tv * 15); }); }
          else gesto(o, 'normal');
        }
        encPodio();
      }

      return {
        cuadro, podio,
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); },
        toca(q) { sucias.add(q); },
        avisa(q) { if (!avisado) { avisado = true; ui.aviso('¡El piso se hunde!', '#e2501c', 1700); } if (tv - tTic > .12) { tTic = tv; son.tono(760, 520, .06, 'square', .025); } },
        sueltaCol(q) { son.tono(130, 55, .32, 'sine', .1); },
        hunde(q) { ch.emite(q.x, LAVA + .15, q.z, { n: 7, col: ['#ffd95a', '#ff7a1f', '#ff5a14'], vel: 2.2, arriba: 5.5, tam: .22, vida: .8 }); son.ruido(.22, 700, 180, .05); },
        embiste(p) { son.ruido(.24, 500, 2600, .13, .7); ch.emite(p.x, RB * .6, p.z, { n: 7, col: ['#ffffff', p.j.col], vel: 2.4, arriba: 1.6, tam: .17, vida: .4, g: 4 }); p.sq = Math.max(p.sq, .5); },
        choque(A, B, fz, ga, gb, x, z) {
          const k = clamp(fz / 12, 0, 1);
          son.tono(170 + fz * 12, 80, .13, 'sine', .08 + k * .2); son.ruido(.07, 2200, 700, .04 + k * .1, 1.2); if (fz > 9) son.tono(90, 45, .22, 'triangle', .16);
          ch.emite(x, RB, z, { n: 5 + Math.round(k * 12), col: ['#ffffff', '#ffe27a', A.j.col, B.j.col], vel: 2.2 + k * 4.5, arriba: 2.5 + k * 2.5, tam: .1 + k * .07, vida: .45 });
          A.sq = Math.max(A.sq, .35 + k * .65); B.sq = Math.max(B.sq, .35 + k * .65); if (ga > 3) A.gol = .55; if (gb > 3) B.gol = .55;
          if (fz > 4) sac = Math.max(sac, .25 + k * .9);
        },
        cae(p, lugar) { hud.fuera(p.i, lugar); if (fuera.length < n) ui.aviso('¡' + p.j.n + ' se cae!', p.j.col, 1500); son.tono(980, 170, .8, 'sine', .13); },
        chapuzon(p) {
          ch.emite(p.x, LAVA + .2, p.z, { n: 30, col: ['#ffd95a', '#ff7a1f', '#ff5a14', '#ffb347'], vel: 4.2, arriba: 9.5, tam: .32, vida: 1.1 });
          ch.emite(p.x, LAVA + .5, p.z, { n: 9, col: ['#fff3e6', '#e9d8cf'], vel: 1.2, arriba: 3, tam: .6, vida: 1.5, g: -1.2 });
          son.ruido(.5, 1300, 140, .22, .6); son.tono(210, 55, .45, 'sine', .16); sac = Math.max(sac, .7);
        },
        gana(g) { son.notas([523, 659, 784], .1, 'triangle', .13); ui.aviso('¡' + g.j.n + ' se queda con la cima!', g.j.col, 2600); },
        muestraHud() { const h = X.dom.querySelector('.mn-hud'); if (h) h.hidden = false; },
        cierra() { ch.cierra(); propios.forEach(x => x.dispose()); MINI.suelta(esc); }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) X.ui.intro({ titulo: 'Último en la Cima', regla: 'Empuja a los demás fuera de la cima. El piso se va hundiendo: gana quien quede arriba.', accion: 'embestir', pista: 'Embestir da un empujón fuerte y tarda un par de segundos en recargar. ¡Cuidado con salirte tú!' })
        .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); return X.ui.cuenta(); })
        .then(() => { X.ent.limpia(); fase = 'juego'; });
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) V.cierra(); },
      dev: { P, tiles, C, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get fuera() { return fuera.map(p => ({ i: p.i, t: p.tF })); } }
    };
  }
})();
