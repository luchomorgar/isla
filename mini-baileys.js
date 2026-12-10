'use strict';
/* Minijuego "Atrapa a Baileys".
   El jardín de la casa: pasto a rayas, una fuente al centro, cuatro setos sueltos con un hoyito cada uno (con 2 jugadores, dos están
   tapados con una maceta), a la izquierda un seto con un túnel de juguete, a la derecha una banca entre dos jardineras, dos arbustos,
   la casita de Baileys y el tendedero (le falta un calcetín). Frida, la beagle de Lucho, mira y ladra desde afuera de la cerca.
   Baileys, la perrita blanca y peluda de Yorka, se robó un calcetín. Uno de los jugadores es Baileys y los demás la persiguen
   (1 contra 3, 1 contra 2 o 1 contra 1) durante 45 segundos. Quién es Baileys: al azar entre quienes menos veces lo han sido en esta
   sesión (así se turnan; en las simulaciones y en la demostración del menú, al azar puro).
   Si un cazador la toca antes de que se acabe el tiempo, ganan los cazadores; si aguanta, gana Baileys.
   Baileys: gira más cerrado y, según cuántos cazadores hay, corre un poco menos o un poco más que ellos; el botón es una carrerita que
   se recarga (en plena carrerita solo la atrapa quien se lanza) y cabe por los hoyitos, el túnel y debajo de la banca.
   Cazadores: salen un segundo después; el botón es lanzarse de panza (llega más lejos y pasa por encima de lo bajito: la banca, las
   jardineras y el túnel), pero si fallas te cuesta pararte. En los últimos 10 segundos corren un poco más.
   Dos veces sale un premio en el pasto: si lo agarra un cazador, se lo tira a Baileys y, si le cae cerca, ella no se resiste y va a
   comérselo; si lo agarra Baileys, se lo come, se le recarga la carrerita y corre más un ratito.
   Lugares: si Baileys se escapa queda 1.ª y los cazadores, según cuánto tiempo estuvieron cerca de ella; si la atrapan, 1.º quien la
   atrapó, luego los demás cazadores (por lo mismo) y Baileys al final. Con las máquinas en normal Baileys se escapa más o menos la
   mitad de las veces, así que ser Baileys o cazador vale lo mismo en promedio. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp, angdif } = MINI;
  const AX = 12, AZ = 7.5;                                   // medio ancho y medio fondo del jardín, por dentro de la cerca
  const SX0 = 2.8, SX1 = 7.2, SZ = 3.4, ESP = 3.6;             // los setos sueltos (de dónde a dónde van) y cuánto salen de la cerca el del túnel y la banca
  const RC = .36, RB = .3;                                   // radio de un cazador y de Baileys
  const DUR = 45, FINAL = 10, PASO = 1 / 120;                // segundos de partida y los últimos (reloj en rojo, los cazadores aprietan el paso)
  const AGC = 9, AGB = 17;                                   // qué tan pronto alcanza su velocidad cada quien (Baileys da vueltas más cerradas)
  // Lo que pesa en el equilibrio: alc = a qué distancia la atrapa un cazador (cuerpo con cuerpo) y alcM con las manos al lanzarse;
  // carrerita de Baileys (velocidad, cuánto dura, cada cuánto se recarga); lanzarse (velocidad, tiempo en el aire, tirado en el pasto, pararse, recarga)
  const BAL = { pre: [12, 27], preD: 1.7, preErr: 2, tentada: 1, come: .4, espera: 1, alc: .7, alcM: .55, carV: 8.6, carT: .28, carCd: 2.1, lanV: 8.6, lanT: .3, lanS: .46, lanL: .26, lanCd: .7 };
  const PRE_R = .55, PRE_V = .85, PRE_VIDA = 6, PRE_SOLO = 11;   // premio: radio, cuánto vuela, cuánto queda tirado y cuánto espera a que alguien lo agarre
  const TURBO = 2.5, TURBO_K = 1.12;                         // después de comerse un premio corre más un ratito
  const LAN0 = 5;                                            // al empezar, los cazadores esperan a que se cargue su primer lanzarse
  const MINV = 2.6;                                          // dentro de un hoyito, el túnel o bajo la banca Baileys no se puede quedar quieta
  // Según cuántos cazadores hay: su velocidad (vC), la de Baileys (vB), cuánto aprietan al final (fin) y qué hoyitos del seto están
  // abiertos (con menos cazadores se tapan con una maceta).
  const AJ = [null,
    { vC: 5.0, vB: 4.93, fin: 1.06, hue: [1, 0, 0, 1] },
    { vC: 4.75, vB: 5.16, fin: 1.05, hue: [1, 1, 1, 1] },
    { vC: 4.6, vB: 5.2, fin: 1.04, hue: [1, 1, 1, 1] }];
  // Máquinas: fácil, normal y difícil.
  //   Baileys: react = cada cuánto decide (s); vista = hasta dónde busca a dónde ir (m); margen = cuánta ventaja (s) pide sobre los cazadores
  //     para sentirse segura; cand = cuántos lugares compara; zona = cuánto le importa quedarse con espacio alrededor; flojo = prefiere no
  //     ir lejos; tinoB = qué tan seguido usa la carrerita cuando conviene; ruido = qué tan chueco escoge; finta = se hace a un lado cuando
  //     se le lanzan; inercia = cuenta hacia dónde corre cada cazador (le cuesta dar la vuelta); abre y sal = no dejarse arrinconar (lugares
  //     con salidas); borde = cuánto evita la cerca (0: probado, si la evita la atrapan más); esquiva = se aparta de donde va a caer el
  //     premio; premio = va por él. (Difícil: probado parámetro por parámetro contra cazadores normales; ver más lejos o pedir más margen
  //     la hacía peor, decidir más seguido y fintar la hacen mejor.)
  //   Cazadores: reactC; lead = cuánto adelantan a dónde va a estar ella (s); equipo = se reparten (uno la persigue, los demás le cortan
  //     el paso); alcance = desde dónde se lanzan (m); tino = qué tan bien escogen el momento; despiste = a veces se distraen; premioC = van por él
  const NIV = [
    { react: .3, vista: 5, margen: .05, sal: .9, borde: 0, cand: 3, zona: .7, flojo: .3, tinoB: .5, ruido: .55, finta: 0, inercia: 0, abre: .25, esquiva: .3, premio: .4, reactC: .26, lead: .15, equipo: .25, alcance: 2.8, tino: .45, despiste: .06, premioC: .4 },
    { react: .2, vista: 7, margen: .2, sal: .9, borde: 0, cand: 6, zona: 0, flojo: .08, tinoB: .8, ruido: .28, finta: .4, inercia: .6, abre: .55, esquiva: .7, premio: .8, reactC: .2, lead: .25, equipo: .35, alcance: 2.6, tino: .5, despiste: .04, premioC: .8 },
    { react: .13, vista: 7, margen: .2, sal: .9, borde: 0, cand: 6, zona: 0, flojo: .08, tinoB: 1, ruido: .28, finta: .85, inercia: .6, abre: .35, esquiva: 1, premio: 1, reactC: .16, lead: .3, equipo: .45, alcance: 2.5, tino: .6, despiste: .02, premioC: 1 }
  ];

  /* ---------- el jardín, en piezas simples para chocar ----------
     k: 'r' caja (x0, z0, x1, z1, r = esquinas redondas) o 'c' círculo (x, z, r). b = a quién frena: 1 cazador caminando,
     2 cazador lanzándose (en el aire), 4 Baileys. v = qué es (para dibujarlo); ej = por dónde se cruza un pasadizo; h = qué tan alto es. */
  const PIEZAS = (() => {
    const l = [], caja = (x0, z0, x1, z1, b, v, r = 0, o) => l.push(Object.assign({ k: 'r', x0, z0, x1, z1, r, b, v }, o)), circ = (x, z, r, b, v) => l.push({ k: 'c', x, z, r, b, v });
    circ(0, 0, 1.4, 7, 'fuente');
    // cuatro setos sueltos alrededor de la fuente, cada uno con un hoyito al medio que solo deja pasar a Baileys (o tapado con una maceta)
    let k = 0;
    for (const z of [-SZ, SZ]) for (const sx of [-1, 1]) {
      const x0 = Math.min(SX0 * sx, SX1 * sx), x1 = Math.max(SX0 * sx, SX1 * sx), hx = (SX0 + SX1) / 2 * sx;
      caja(x0, z - .4, hx - .5, z + .4, 7, 'seto', .3); caja(hx + .5, z - .4, x1, z + .4, 7, 'seto', .3);
      caja(hx - .5, z - .4, hx + .5, z + .4, 3, 'hoyo', 0, { ej: 'z', hue: k++, h: .55 });
    }
    // a la izquierda, un seto que sale de la cerca con un túnel de juguete que lo atraviesa
    const tx = -AX + 1.9;
    caja(-AX - .5, -.4, tx - .6, .4, 7, 'seto', .3); caja(tx + .6, -.4, -AX + ESP, .4, 7, 'seto', .3);
    caja(tx - .6, -1.1, tx + .6, 1.1, 1, 'tunel', 0, { ej: 'z', h: 1.05 });
    caja(tx - .7, -1.1, tx - .6, 1.1, 4, 'pared'); caja(tx + .6, -1.1, tx + .7, 1.1, 4, 'pared');
    // a la derecha, una banca entre dos macetones que salen de la cerca: Baileys pasa por debajo; un cazador, solo lanzándose por encima
    const bx = AX - 1.9;
    caja(bx + .75, -.6, AX + .5, .6, 5, 'macetón', .22, { h: .5 }); caja(AX - ESP, -.6, bx - .75, .6, 5, 'macetón', .22, { h: .5 });
    caja(bx - .75, -.45, bx + .75, .45, 1, 'banca', 0, { ej: 'z', h: .5 });
    // las esquinas redondas (jardineras; atrás a la izquierda, la casita de Baileys), dos arbustos y los postes del tendedero
    for (const [x, z] of [[-AX, -AZ], [AX, -AZ], [-AX, AZ], [AX, AZ]]) circ(x, z, 1.7, 7, x < 0 && z < 0 ? 'casita' : 'esquina');
    circ(-(SX0 + SX1) / 2, 0, .55, 7, 'arbusto'); circ((SX0 + SX1) / 2, 0, .55, 7, 'arbusto');
    circ(-3, -AZ + .9, .14, 7, 'poste'); circ(3, -AZ + .9, .14, 7, 'poste');
    return l;
  })();
  const dCaja = (q, x, z) => { const hx = (q.x1 - q.x0) / 2, hz = (q.z1 - q.z0) / 2, ax = Math.abs(x - (q.x0 + q.x1) / 2) - (hx - q.r), az = Math.abs(z - (q.z0 + q.z1) / 2) - (hz - q.r); return Math.hypot(Math.max(ax, 0), Math.max(az, 0)) + Math.min(Math.max(ax, az), 0) - q.r; };
  const dPieza = (q, x, z) => q.k === 'c' ? Math.hypot(x - q.x, z - q.z) - q.r : dCaja(q, x, z);

  /* ---------- rejillas: una fina de distancias (para chocar) y otra gruesa con todos los caminos (para las máquinas) ---------- */
  const FR = .1, GX0 = -AX - .5, GZ0 = -AZ - .5, NGX = Math.round((2 * AX + 1) / FR) + 1, NGZ = Math.round((2 * AZ + 1) / FR) + 1;
  const CEL = .5, NX = Math.round(2 * AX / CEL), NZ = Math.round(2 * AZ / CEL), NC = NX * NZ, SIN = 65535;
  const celda = (x, z) => clamp(Math.floor((x + AX) / CEL), 0, NX - 1) + clamp(Math.floor((z + AZ) / CEL), 0, NZ - 1) * NX;
  const ccx = c => -AX + CEL / 2 + (c % NX) * CEL, ccz = c => -AZ + CEL / 2 + ((c / NX) | 0) * CEL;
  // las 8 vecinas de cada casilla (las diagonales, solo si no se corta una esquina)
  const VEC = [[1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5], [1, 1, 7], [1, -1, 7], [-1, 1, 7], [-1, -1, 7]];
  function muestra(D, x, z) {
    const fx = clamp((x - GX0) / FR, 0, NGX - 1.001), fz = clamp((z - GZ0) / FR, 0, NGZ - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = i + j * NGX;
    return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + NGX] * (1 - u) + D[k + NGX + 1] * u) * v;
  }
  const MAPAS = {};
  function mapa(hue) {
    const clave = hue.join(''); if (MAPAS[clave]) return MAPAS[clave];
    const ps = PIEZAS.map(q => q.v === 'hoyo' && !hue[q.hue] ? Object.assign({}, q, { b: 7, v: 'maceta' }) : q);
    const borde = (x, z) => Math.min(AX - Math.abs(x), AZ - Math.abs(z));
    const rejilla = (bit, r) => {
      const D = new Float32Array(NGX * NGZ);
      for (let j = 0; j < NGZ; j++) for (let i = 0; i < NGX; i++) { const x = GX0 + i * FR, z = GZ0 + j * FR; let d = borde(x, z); for (const q of ps) if (q.b & bit) { const e = dPieza(q, x, z); if (e < d) d = e; } D[i + j * NGX] = d - r; }
      return D;
    };
    const D1 = rejilla(1, RC), D2 = rejilla(2, RC), D4 = rejilla(4, RB);
    // casillas: 0 no se pasa; 1 se pasa; 3 (solo cazadores) se pasa lanzándose por encima de algo bajito, y cuesta el triple
    const pasC = new Uint8Array(NC), pasB = new Uint8Array(NC), abre = new Float32Array(NC), pasa = new Uint8Array(NC);
    for (let c = 0; c < NC; c++) {
      const x = ccx(c), z = ccz(c);
      pasB[c] = muestra(D4, x, z) > -.1 ? 1 : 0;
      pasC[c] = muestra(D1, x, z) > -.1 ? 1 : muestra(D2, x, z) > -.1 ? 3 : 0;
      let db = borde(x, z); for (const q of ps) if (q.v === 'esquina' || q.v === 'casita') db = Math.min(db, dPieza(q, x, z));
      abre[c] = clamp((db - .4) / 2.6, 0, 1);
      pasa[c] = pasB[c] && pasC[c] !== 1 ? 1 : 0;   // un pasadizo de Baileys
    }
    const vecinas = pas => {
      const nb = new Int16Array(NC * 8).fill(-1), nw = new Uint8Array(NC * 8);
      for (let c = 0; c < NC; c++) {
        if (!pas[c]) continue; const i = c % NX, j = (c / NX) | 0;
        VEC.forEach(([di, dj, w], k) => {
          const i2 = i + di, j2 = j + dj; if (i2 < 0 || i2 >= NX || j2 < 0 || j2 >= NZ) return; const c2 = i2 + j2 * NX; if (!pas[c2]) return;
          if (di && dj && (!pas[i2 + j * NX] || !pas[i + j2 * NX])) return;
          nb[c * 8 + k] = c2; nw[c * 8 + k] = w * pas[c2];
        });
      }
      return { nb, nw };
    };
    // todas las distancias entre casillas (en décimas de metro), con cubetas: es rápido y se hace una sola vez
    const todas = (pas, V) => {
      const D = new Uint16Array(NC * NC).fill(SIN), NB = 32, cub = Array.from({ length: NB }, () => []);
      for (let s = 0; s < NC; s++) {
        if (!pas[s]) continue; const o = s * NC; D[o + s] = 0; cub[0].push(s); let cur = 0, pend = 1;
        while (pend > 0) {
          const b = cub[cur % NB];
          while (b.length) {
            const c = b.pop(); pend--; const dc = D[o + c]; if (dc !== cur) continue;
            for (let k = 0; k < 8; k++) { const c2 = V.nb[c * 8 + k]; if (c2 < 0) continue; const nd = dc + V.nw[c * 8 + k]; if (nd < D[o + c2]) { D[o + c2] = nd; cub[nd % NB].push(c2); pend++; } }
          }
          cur++;
        }
      }
      return D;
    };
    const VC = vecinas(pasC), VB = vecinas(pasB), DC = todas(pasC, VC), DB = todas(pasB, VB);
    // salidas: hacia cuántos lados (de 16) puede correr Baileys al menos 3 m derecho; en un rincón o en un callejón hay pocas
    const sal = new Float32Array(NC), bor = new Float32Array(NC);   // bor: qué tan pegada a la cerca está (1 junto a ella, 0 a 3 m o más)
    for (let c = 0; c < NC; c++) bor[c] = Math.max(0, 1 - Math.min(AX - Math.abs(ccx(c)), AZ - Math.abs(ccz(c))) / 3);
    for (let c = 0; c < NC; c++) {
      if (!pasB[c]) continue; const x = ccx(c), z = ccz(c); let k = 0;
      for (let u = 0; u < 16; u++) { const a = u / 16 * TAU, sx = Math.sin(a), sz = Math.cos(a); let ok = true; for (let d = .25; d <= 3; d += .25) if (muestra(D4, x + sx * d, z + sz * d) < 0) { ok = false; break; } if (ok) k++; }
      sal[c] = k / 16;
    }
    // la casilla de paso más cercana a cada casilla (por si alguien queda pegado a un seto)
    const cerca = pas => { const r = new Int16Array(NC); for (let c = 0; c < NC; c++) { if (pas[c]) { r[c] = c; continue; } let m = 1e9, b = c; for (let c2 = 0; c2 < NC; c2++) if (pas[c2]) { const d = Math.hypot(ccx(c) - ccx(c2), ccz(c) - ccz(c2)); if (d < m) { m = d; b = c2; } } r[c] = b; } return r; };
    const cerC = cerca(pasC.map(v => v === 1 ? 1 : 0)), cerB = cerca(pasB);
    return (MAPAS[clave] = { ps, D1, D2, D4, pasC, pasB, abre, sal, bor, pasa, VC, VB, DC, DB, cerC, cerB, pasadizos: ps.filter(q => q.ej && q.v !== 'maceta'), bajos: ps.filter(q => q.b === 1 || q.b === 5) });
  }

  // Lo que este juego agrega a las pantallas comunes: el marcador (Baileys a la izquierda, el reloj al centro, los cazadores a la derecha),
  // los carteles grandes, la etiqueta del rol en la tarjeta de inicio y la leyenda.
  const SVG = {
    pata: '<svg viewBox="0 0 40 40"><g fill="currentColor"><ellipse cx="20" cy="27" rx="9.5" ry="8"/><ellipse cx="9" cy="17" rx="4" ry="5.2" transform="rotate(-18 9 17)"/><ellipse cx="16" cy="10" rx="4" ry="5.4" transform="rotate(-6 16 10)"/><ellipse cx="24" cy="10" rx="4" ry="5.4" transform="rotate(6 24 10)"/><ellipse cx="31" cy="17" rx="4" ry="5.2" transform="rotate(18 31 17)"/></g></svg>',
    mano: '<svg viewBox="0 0 40 40"><g fill="#43342c" stroke="#43342c" stroke-width="4.4" stroke-linejoin="round"><rect x="11.5" y="8" width="5" height="18" rx="2.5"/><rect x="17" y="5.5" width="5" height="20" rx="2.5"/><rect x="22.5" y="7" width="5" height="19" rx="2.5"/><rect x="28" y="11" width="4.6" height="15" rx="2.3"/><rect x="11.5" y="17" width="21.1" height="17.5" rx="7.5"/><rect x="5.1" y="21" width="5" height="10.5" rx="2.5" transform="rotate(-30 10 31)"/></g><g fill="currentColor"><rect x="11.5" y="8" width="5" height="18" rx="2.5"/><rect x="17" y="5.5" width="5" height="20" rx="2.5"/><rect x="22.5" y="7" width="5" height="19" rx="2.5"/><rect x="28" y="11" width="4.6" height="15" rx="2.3"/><rect x="11.5" y="17" width="21.1" height="17.5" rx="7.5"/><rect x="5.1" y="21" width="5" height="10.5" rx="2.5" transform="rotate(-30 10 31)"/></g></svg>',
    hueso: '<svg viewBox="0 0 40 40"><path d="M11 15.5a4.6 4.6 0 1 1 3.8-7.2 4.6 4.6 0 1 1 6.7 5.2l5 5a4.6 4.6 0 1 1 5.2 6.7 4.6 4.6 0 1 1-7.2 3.8 4.6 4.6 0 0 1-1.3-1.7l-9.6-9.6a4.6 4.6 0 0 1-2.6-2.2z" fill="#e0a25e" stroke="#7a4a22" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    perro: '<svg viewBox="0 0 40 40"><g stroke="#43342c" stroke-width="2"><circle cx="20" cy="22" r="12.5" fill="#fff"/><circle cx="12" cy="11.5" r="5.5" fill="#fff"/><circle cx="28" cy="11.5" r="5.5" fill="#fff"/><circle cx="20" cy="9.5" r="6" fill="#fff"/><ellipse cx="8.5" cy="21" rx="3.6" ry="6.5" fill="#f1ece2"/><ellipse cx="31.5" cy="21" rx="3.6" ry="6.5" fill="#f1ece2"/></g><circle cx="15.5" cy="20.5" r="2.1" fill="#22202a"/><circle cx="24.5" cy="20.5" r="2.1" fill="#22202a"/><ellipse cx="20" cy="26" rx="3" ry="2.3" fill="#22202a"/><path d="M18.4 29.5h3.2v3a1.6 1.6 0 0 1-3.2 0z" fill="#ff8fb1"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 9.3v4.2l2.8 1.8M9.4 2.6h5.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const CSS = `
.ab-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 10px; animation: ab-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.ab-lado { display: flex; gap: 8px; }
.ab-j { position: relative; display: flex; align-items: center; gap: 6px; background: var(--pan); border-radius: 99px; padding: 6px 14px 11px 7px; box-shadow: 0 3px 0 var(--borde), 0 8px 18px rgba(110, 60, 30, .18); }
.ab-j .ab-ico { flex: none; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--c); color: #fff; box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16); }
.ab-j .ab-ico svg { display: block; width: 21px; height: 21px; }
.ab-j b { font-size: 16.5px; white-space: nowrap; max-width: 96px; overflow: hidden; text-overflow: ellipsis; }
.ab-j small { display: block; font: 600 11.5px/1 Nunito, sans-serif; color: var(--dim); margin-bottom: 1px; }
.ab-cd { position: absolute; left: 40px; right: 15px; bottom: 5px; height: 4px; border-radius: 4px; background: #eadbcd; overflow: hidden; }
.ab-cd i { display: block; height: 100%; background: var(--c); transform-origin: left; }
.ab-perro { background: #fff; box-shadow: 0 3px 0 var(--c), 0 8px 18px rgba(110, 60, 30, .2); padding-right: 16px; }
.ab-perro .ab-ico { width: 38px; height: 38px; background: #fff; box-shadow: 0 0 0 3px var(--c); }
.ab-perro .ab-ico svg { width: 34px; height: 34px; }
.ab-perro .ab-cd { left: 50px; }
.ab-j.ab-cae { opacity: .55; }
.ab-reloj { display: flex; align-items: center; justify-content: center; gap: 6px; min-width: 96px; background: #43342c; color: #fff; border-radius: 99px; padding: 7px 18px 9px 13px; box-shadow: 0 3px 0 #1f1713, 0 8px 18px rgba(60, 30, 10, .25); font: 600 30px/1 Fredoka, Nunito, sans-serif; font-variant-numeric: tabular-nums; }
.ab-reloj svg { display: block; width: 24px; height: 24px; }
.ab-reloj.ab-ult { background: linear-gradient(#ff7a8a, #e23a55); box-shadow: 0 3px 0 #a01a32, 0 8px 22px rgba(226, 58, 85, .5); animation: ab-late .5s ease-in-out infinite; }
.ab-vs { font: 600 13px/1 Fredoka, Nunito, sans-serif; color: #fff; background: rgba(67, 52, 44, .55); border-radius: 99px; padding: 4px 9px 5px; }
.ab-brillo { position: absolute; inset: 0; box-shadow: inset 0 0 120px 28px rgba(255, 90, 120, .35); opacity: 0; transition: opacity .9s; pointer-events: none; }
.ab-brillo.ab-on { opacity: 1; animation: ab-brilla .6s ease-in-out infinite alternate; }
.ab-cartel { position: absolute; left: 50%; top: 29%; transform: translate(-50%, -50%); font: 600 min(clamp(44px, 12.5vh, 112px), 13vw)/1.02 Fredoka, Nunito, sans-serif; color: #fff; -webkit-text-stroke: 10px #43342c; paint-order: stroke fill; text-shadow: 0 9px 0 rgba(67, 52, 44, .3); white-space: nowrap; text-align: center; animation: ab-cartel 2.4s cubic-bezier(.2, 1.4, .4, 1) both; pointer-events: none; }
@media (max-aspect-ratio: 3/4) { .ab-cartel { white-space: normal; width: 94vw; text-align: center; text-wrap: balance; } }
.ab-cartel span { display: block; }
.ab-cartel small { display: block; font-size: .42em; -webkit-text-stroke-width: 7px; margin-top: .15em; }
.ab-cartel.ab-rosa { color: #ff6f8e; }
.ab-cartel.ab-oro { color: #ffd23f; }
.ab-cartel.ab-peq { top: 21%; font-size: clamp(30px, 7.5vh, 66px); -webkit-text-stroke-width: 8px; }
.ab-rol { display: inline-block; vertical-align: 2px; margin-left: 7px; font: 600 12.5px/1 Fredoka, Nunito, sans-serif; border-radius: 99px; padding: 4px 9px 5px; background: #fff; color: #43342c; box-shadow: 0 2px 0 var(--borde); white-space: nowrap; }
.ab-rol.ab-rp { background: #43342c; color: #fff; box-shadow: 0 2px 0 #1f1713; }
.ab-ley { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 600px; }
.ab-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px; box-shadow: 0 3px 0 var(--borde); }
.ab-ley svg { display: block; width: 40px; height: 40px; color: #43342c; }
.ab-ley b { font-size: 15.5px; line-height: 1.15; }
.ab-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.ab-raiz .mn-aviso { top: max(96px, calc(env(safe-area-inset-top, 0px) + 88px)); }
.ab-raiz .mn-emb::after { content: ''; position: absolute; inset: -9px; border-radius: 50%; background: conic-gradient(#fff calc(var(--k, 1) * 360deg), rgba(255, 255, 255, .25) 0); -webkit-mask: radial-gradient(circle, transparent 62%, #000 64%); mask: radial-gradient(circle, transparent 62%, #000 64%); pointer-events: none; }
.ab-raiz .mn-emb.ab-carga { filter: saturate(.55) brightness(.92); }
.ab-raiz .mn-emb > i { display: none; }
.ab-raiz .mn-emb > b { position: absolute; inset: 14px; color: #fff; pointer-events: none; }
.ab-raiz .mn-emb > b svg { display: block; width: 100%; height: 100%; }
.ab-fin .mn-emb, .ab-fin .mn-palo { display: none !important; }
@keyframes ab-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes ab-late { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.09); } }
@keyframes ab-brilla { from { box-shadow: inset 0 0 90px 18px rgba(255, 90, 120, .25); } to { box-shadow: inset 0 0 140px 40px rgba(255, 100, 140, .5); } }
@keyframes ab-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); } 14% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 22% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 82% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -64%) scale(.92); } }
@media (max-width: 900px) { .ab-j b { display: none; } .ab-perro b { display: block; } .ab-j { padding-right: 11px; } .ab-hud, .ab-lado { gap: 6px; } .ab-cd { left: 12px; right: 12px; } .ab-vs { display: none; } }
@media (max-height: 520px) { .ab-hud { top: max(6px, env(safe-area-inset-top, 0px)); } .ab-j { padding: 4px 11px 9px 5px; } .ab-j .ab-ico { width: 26px; height: 26px; } .ab-j .ab-ico svg { width: 18px; height: 18px; } .ab-perro .ab-ico { width: 32px; height: 32px; } .ab-perro .ab-ico svg { width: 28px; height: 28px; } .ab-j b { font-size: 14px; } .ab-cd { bottom: 4px; height: 3px; } .ab-reloj { font-size: 23px; min-width: 78px; padding: 5px 14px 7px 10px; } .ab-reloj svg { width: 20px; height: 20px; } .ab-raiz .mn-aviso { top: max(62px, calc(env(safe-area-inset-top, 0px) + 56px)); } .ab-cartel { top: 31%; } }
@media (max-height: 520px) { .ab-ley { margin: 0 auto 8px; gap: 6px; } .ab-ley div { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 5px 8px; border-radius: 12px; } .ab-ley svg { width: 26px; height: 26px; } .ab-ley span { display: none; } }
@media (max-width: 620px) { .ab-ley { grid-template-columns: 1fr; } }
`;
  let hoja = null, usos = 0;

  MINI.registra({ id: 'baileys', n: 'Atrapa a Baileys', d: 'Baileys se robó un calcetín. Uno es Baileys y los demás la persiguen: ¿la atrapan antes de que se acabe el tiempo?', crea });

  const VECES = {};   // cuántas veces ha sido Baileys cada muñeco en esta sesión (para turnarse)

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, nh = Math.max(1, n - 1), A = AJ[Math.min(3, nh)], M = mapa(A.hue);
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(40, 16 / 9, .4, 700);
    let azCam = 0;   // hacia dónde mira la cámara (en celular parado, de costado): la palanca se gira igual

    /* ---------- ¿quién es Baileys? ---------- */
    let ip;
    if (pr || X.demo) ip = Math.floor(Math.random() * n);
    else {
      let mn = 1e9; for (const j of jug) mn = Math.min(mn, VECES[j.who] || 0);
      const l = jug.filter(j => (VECES[j.who] || 0) === mn); ip = l[Math.floor(Math.random() * l.length)].i; VECES[jug[ip].who] = (VECES[jug[ip].who] || 0) + 1;
    }

    /* ---------- jugadores ---------- */
    const P = jug.map((j, i) => ({ j, i, perro: false, x: 0, z: 0, vx: 0, vz: 0, mira: 0, est: 'corre', tE: 0, cd: 0, car: 0, cx: 0, cz: 0, turbo: 0, lx: 0, lz: 0, dL: 9, lanzas: 0, casi: 0,
      cerca: 0, dmin: 99, azar: Math.random(), hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2), ctl: { x: 0, z: 0, ap: false },
      ia: { t: Math.random() * .2, meta: -1, mx: 0, mz: 0, ap: 0, giro: 0, seg: 0 } }));
    let B = null, C = [];
    // Dónde empieza cada quien: Baileys adelante, con el calcetín; los cazadores salen juntos del fondo del jardín (por la puerta de la casa),
    // en un orden al azar para que ningún asiento salga favorecido. A veces todo va al revés (de izquierda a derecha).
    const SPOTS = { 1: [[0, -AZ + 1.3]], 2: [[-.9, -AZ + 1.3], [.9, -AZ + 1.3]], 3: [[-1.5, -AZ + 1.35], [0, -AZ + 1], [1.5, -AZ + 1.35]] };
    function reparte(k) {
      ip = k; P.forEach(p => { p.perro = p.i === ip; }); B = P[ip]; C = P.filter(p => !p.perro);
      const fx = Math.random() < .5 ? 1 : -1, hs = SPOTS[Math.min(3, nh)].slice(), s0 = [[0, 2.3], [-1.3, 2], [1.3, 2]][Math.floor(Math.random() * 3)];
      for (let i = hs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = hs[i]; hs[i] = hs[j]; hs[j] = x; }
      B.x = s0[0] * fx; B.z = s0[1]; B.mira = 0;
      C.forEach((p, k) => { p.x = hs[k % hs.length][0] * fx; p.z = hs[k % hs.length][1]; p.mira = Math.atan2(B.x - p.x, B.z - p.z); });
      for (const p of P) { p.vx = p.vz = 0; p.est = 'corre'; p.cd = p.perro ? 0 : LAN0; p.cdT = LAN0; }   // el primer lanzarse se carga al empezar: así casi nunca la atrapan en los primeros segundos
    }
    reparte(ip);

    let fase = pr || X.demo ? 'juego' : 'intro', t = 0, tFinal = 0, tv = 0, acum = 0, lento = 1, frena = 0, tRem = 0, hecho = false, orden = null, finOk, V = null, podioYa = false, atrapo = null, sigPre = 0;
    const fin = new Promise(r => { finOk = r; });
    const PR = { est: 0, x: 0, z: 0, t: 0, quien: null, x0: 0, z0: 0, x1: 0, z1: 0, tv: 0, usado: false, k: -1 };   // el premio: 0 no hay, 1 en el pasto, 2 en la mano, 3 volando, 4 tirado (ya usado)
    const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const activo = q => q.est === 'corre' || q.est === 'lanza' || q.est === 'tira';
    const vC = () => A.vC * (t > DUR - FINAL ? A.fin : 1), vB = () => A.vB * (B.turbo > 0 ? TURBO_K : 1);

    /* ---------- moverse sin atravesar nada ---------- */
    function despega(D, p) {
      for (let k = 0; k < 3; k++) {
        const d = muestra(D, p.x, p.z); if (d >= 0) return;
        const gx = muestra(D, p.x + .05, p.z) - muestra(D, p.x - .05, p.z), gz = muestra(D, p.x, p.z + .05) - muestra(D, p.x, p.z - .05), m = Math.hypot(gx, gz) || 1, nx = gx / m, nz = gz / m;
        p.x -= nx * d; p.z -= nz * d;
        const vn = p.vx * nx + p.vz * nz; if (vn < 0) { p.vx -= vn * nx; p.vz -= vn * nz; }
      }
    }
    // ¿Se puede ir derecho de un punto a otro sin chocar?
    function libre(D, x0, z0, x1, z1) {
      const L = Math.hypot(x1 - x0, z1 - z0), k = Math.ceil(L / .22);
      for (let i = 1; i <= k; i++) { const u = i / k; if (muestra(D, x0 + (x1 - x0) * u, z0 + (z1 - z0) * u) < .015) return false; }
      return true;
    }
    // ¿Está en un pasadizo de Baileys (hoyito, túnel o bajo la banca)? Devuelve la pieza.
    const enPasadizo = p => { for (const q of M.pasadizos) if (dPieza(q, p.x, p.z) < -.02) return q; return null; };
    // ¿Va por encima de algo bajito? Devuelve qué tan alto es (para dibujar al que se lanza por encima).
    const bajo = (x, z) => { let h = 0; for (const q of M.bajos) if (dPieza(q, x, z) < .25 && (q.h || .5) > h) h = q.h || .5; return h; };

    function mueve(p, h) {
      const c = p.ctl, juego = fase === 'juego';
      let ix = c.x, iz = c.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
      if (!juego) { ix = iz = 0; c.ap = false; }
      if (p.cd > 0) p.cd -= h;
      if (p.perro) {
        if (p.turbo > 0) p.turbo -= h;
        if (p.est === 'tentada') {   // no se resiste: va derecho al premio
          p.tE -= h; const dx = PR.x - p.x, dz = PR.z - p.z, d = Math.hypot(dx, dz) || 1; ix = dx / d; iz = dz / d;
          if (PR.est !== 4 && PR.est !== 1 || p.tE <= 0) p.est = 'corre';
        } else if (p.est === 'come') { ix = iz = 0; p.tE -= h; if (p.tE <= 0) { p.est = 'corre'; p.cd = 0; p.turbo = TURBO; if (V) V.comio(p); } }
        if (c.ap && p.est === 'corre' && p.cd <= 0 && juego) {
          c.ap = false; p.car = BAL.carT; p.cd = BAL.carCd;
          const mm = Math.hypot(ix, iz); if (mm > .25) { p.cx = ix / mm; p.cz = iz / mm; } else { p.cx = Math.sin(p.mira); p.cz = Math.cos(p.mira); }
          p.vx = p.cx * BAL.carV; p.vz = p.cz * BAL.carV; if (V) V.carrera(p);
        }
        c.ap = false;
        const vm = vB() * (p.est === 'tentada' ? .9 : 1);
        if (p.car > 0) {   // la carrerita: sale disparada y todavía puede doblar un poco
          p.car -= h; const mm = Math.hypot(ix, iz);
          if (mm > .25) { const a = Math.atan2(p.cx, p.cz), b = Math.atan2(ix, iz), na = a + clamp(angdif(a, b), -h * 7, h * 7); p.cx = Math.sin(na); p.cz = Math.cos(na); }
          p.vx = p.cx * BAL.carV; p.vz = p.cz * BAL.carV;
        } else { const a = 1 - Math.exp(-AGB * h); p.vx += (ix * vm - p.vx) * a; p.vz += (iz * vm - p.vz) * a; }
        // en un pasadizo no se puede quedar: sigue de largo
        const q = juego && enPasadizo(p);
        if (q) {
          const ax = q.ej === 'x', va = ax ? p.vx : p.vz;
          if (Math.abs(va) < MINV) { const s = Math.sign(va || (ax ? ix : iz) || (ax ? -(q.x0 + q.x1) / 2 + p.x : -(q.z0 + q.z1) / 2 + p.z) || 1); if (ax) p.vx = s * MINV; else p.vz = s * MINV; }
        }
        p.x += p.vx * h; p.z += p.vz * h; despega(M.D4, p);
        const sp = Math.hypot(p.vx, p.vz); if (sp > .4) p.mira = Math.atan2(p.vx, p.vz);
        return;
      }
      // un cazador (al principio esperan un ratito: Baileys sale con ventaja)
      if (t < BAL.espera) { ix = iz = 0; c.ap = false; }
      if (p.est === 'corre') {
        if (c.ap && p.cd <= 0 && juego) lanza(p, ix, iz);
        else { const a = 1 - Math.exp(-AGC * h), vm = vC(); p.vx += (ix * vm - p.vx) * a; p.vz += (iz * vm - p.vz) * a; }
      }
      c.ap = false;
      if (p.est === 'lanza') {
        p.tE -= h; const k = .72 + .28 * Math.max(0, p.tE / BAL.lanT); p.vx = p.lx * BAL.lanV * k; p.vz = p.lz * BAL.lanV * k;
        p.dL = Math.min(p.dL, dist(p, B));
        if (p.tE <= 0 && (muestra(M.D1, p.x, p.z) >= 0 || p.tE < -.3)) { p.est = 'suelo'; p.tE = BAL.lanS; p.vx *= .55; p.vz *= .55; if (V) V.cae(p); if (juego && p.dL < 1.3 && fase === 'juego') { p.casi++; if (V) V.casi(p, p.dL); } }
      } else if (p.est === 'suelo') { const f = Math.exp(-7 * h); p.vx *= f; p.vz *= f; p.tE -= h; if (p.tE <= 0) { p.est = 'levanta'; p.tE = BAL.lanL; } }
      else if (p.est === 'levanta') { p.vx = p.vz = 0; p.tE -= h; if (p.tE <= 0) { p.est = 'corre'; p.cd = p.cdT = BAL.lanCd; } }
      else if (p.est === 'tira') { const f = Math.exp(-10 * h); p.vx *= f; p.vz *= f; p.tE -= h; if (p.tE <= 0) { p.est = 'corre'; tiraPremio(p); } }
      p.x += p.vx * h; p.z += p.vz * h; despega(p.est === 'lanza' ? M.D2 : M.D1, p);
      if (p.est !== 'lanza' && muestra(M.D1, p.x, p.z) < -.05) despega(M.D1, p);
      const sp = Math.hypot(p.vx, p.vz); if (p.est === 'corre' && sp > .4) p.mira = Math.atan2(p.vx, p.vz);
    }
    // Lanzarse de panza hacia donde mira (si Baileys está cerca y más o menos enfrente, se ayuda un poco a apuntarle).
    function lanza(p, ix, iz) {
      const mm = Math.hypot(ix, iz); let a = mm > .3 ? Math.atan2(ix, iz) : p.mira;
      const px = B.x + B.vx * .15, pz = B.z + B.vz * .15, d = Math.hypot(px - p.x, pz - p.z);
      if (d < 3.4) { const b = Math.atan2(px - p.x, pz - p.z), e = angdif(a, b); if (Math.abs(e) < .7) a += e * .75; }
      p.est = 'lanza'; p.tE = BAL.lanT; p.lx = Math.sin(a); p.lz = Math.cos(a); p.mira = a; p.dL = 9; p.lanzas++; p.vx = p.lx * BAL.lanV; p.vz = p.lz * BAL.lanV;
      if (V) V.lanza(p);
    }

    /* ---------- el premio ---------- */
    function premios(h) {
      if (PR.est === 0 && sigPre < BAL.pre.length && t >= BAL.pre[sigPre]) { sigPre++; if (ponPremio()) { PR.est = 1; PR.t = 0; PR.usado = false; if (V) V.premio(); } }
      if (PR.est === 1 || PR.est === 4) {
        PR.t += h; if (PR.t > (PR.est === 4 ? PRE_VIDA : PRE_SOLO)) { PR.est = 0; if (V) V.premioSeVa(); return; }
        if (B.est === 'corre' || B.est === 'tentada') { if (Math.hypot(B.x - PR.x, B.z - PR.z) < PRE_R + RB) { B.est = 'come'; B.tE = BAL.come; B.car = 0; B.vx *= .2; B.vz *= .2; PR.est = 0; if (V) V.come(B); return; } }
        if (PR.est === 1) for (const p of C) if (p.est === 'corre' && Math.hypot(p.x - PR.x, p.z - PR.z) < PRE_R + RC) { PR.est = 2; PR.quien = p; p.est = 'tira'; p.tE = .3; if (V) V.agarra(p); break; }
      } else if (PR.est === 2) { const p = PR.quien; PR.x = p.x; PR.z = p.z; if (p.est !== 'tira' && p.est !== 'corre') tiraPremio(p); }
      else if (PR.est === 3) {
        PR.tv += h; const u = Math.min(1, PR.tv / PRE_V); PR.x = PR.x0 + (PR.x1 - PR.x0) * u; PR.z = PR.z0 + (PR.z1 - PR.z0) * u;
        if (u >= 1) {
          PR.est = 4; PR.t = 0; PR.usado = true; const d = Math.hypot(B.x - PR.x, B.z - PR.z);
          if (d < BAL.preD && B.est === 'corre') { B.est = 'tentada'; B.tE = BAL.tentada; B.car = 0; if (V) V.tentada(B); } else if (V) V.cayoPremio();
        }
      }
    }
    // Un lugar en el pasto, lejos de todos y a donde Baileys y los cazadores puedan llegar.
    function ponPremio() {
      const l = [];
      for (let c = 0; c < NC; c++) {
        if (M.pasC[c] !== 1 || !M.pasB[c] || M.abre[c] < .25) continue; const x = ccx(c), z = ccz(c);
        if (muestra(M.D1, x, z) < .3 || muestra(M.D4, x, z) < .3) continue;
        const db = Math.hypot(x - B.x, z - B.z); if (db < 3.5 || db > 9) continue;
        let ok = true; for (const p of C) if (Math.hypot(x - p.x, z - p.z) < 2.5) ok = false; if (ok) l.push(c);
      }
      if (!l.length) return false; const c = l[Math.floor(Math.random() * l.length)]; PR.x = ccx(c) + (Math.random() - .5) * .3; PR.z = ccz(c) + (Math.random() - .5) * .3; return true;
    }
    function tiraPremio(p) {
      if (PR.est !== 2 || PR.quien !== p) return;
      let x = B.x + B.vx * PRE_V * .55 + (Math.random() - .5) * BAL.preErr, z = B.z + B.vz * PRE_V * .55 + (Math.random() - .5) * BAL.preErr;
      const q = { x, z, vx: 0, vz: 0 }; q.x = clamp(q.x, -AX + .6, AX - .6); q.z = clamp(q.z, -AZ + .6, AZ - .6); despega(M.D4, q); despega(M.D1, q);
      PR.x0 = p.x; PR.z0 = p.z; PR.x1 = q.x; PR.z1 = q.z; PR.tv = 0; PR.est = 3; if (V) V.tira(p);
    }

    /* ---------- máquinas ---------- */
    const hc = new Int16Array(4), TK = new Float32Array(4), hd = new Float32Array(4), hvx = new Float32Array(4), hvz = new Float32Array(4), hk = [];
    // Lo que cada cazador tarda en ponerse a correr (si está tirado o parándose) y su casilla.
    function cazadores() {
      hk.length = 0;
      for (const q of C) {
        const k = hk.length; hk.push(q); hc[k] = M.cerC[celda(q.x, q.z)];
        hd[k] = q.est === 'suelo' ? q.tE + BAL.lanL : q.est === 'levanta' ? q.tE : q.est === 'lanza' ? Math.max(0, q.tE) + BAL.lanS + BAL.lanL : q.est === 'tira' ? q.tE : 0;
        hvx[k] = q.vx; hvz[k] = q.vz;
      }
    }
    // Cuánto le falta al cazador más rápido para llegar a la casilla c (con su vuelta si viene corriendo para otro lado).
    function tCaz(c, iner) {
      const cc = M.pasC[c] === 1 ? c : M.cerC[c], extra = cc !== c ? .2 : 0, x = ccx(c), z = ccz(c), v = vC(); let m = 1e9;
      for (let k = 0; k < hk.length; k++) {
        const dh = M.DC[hc[k] * NC + cc]; if (dh === SIN) continue; let tk = dh / 10 / v + hd[k] + extra;
        if (iner) { const s = Math.hypot(hvx[k], hvz[k]); if (s > 1.5) { const q = hk[k], dx = x - q.x, dz = z - q.z, dd = Math.hypot(dx, dz) || 1; tk += iner * .22 * (1 - (dx * hvx[k] + dz * hvz[k]) / (dd * s)) * Math.min(1, s / 4); } }
        TK[k] = tk; if (tk < m) m = tk;
      }
      if (hk.length > 1) { let jn = 0; for (let k = 0; k < hk.length; k++) if (TK[k] < m + .7) jn++; m -= (jn - 1) * .18; }   // si llegan varios a la vez, es peor
      return m;
    }
    // Hacia dónde caminar desde p para llegar a la casilla meta (por el camino corto de su clase), o derecho al punto (tx, tz) si se ve.
    const RU = { x: 0, z: 0, sig: -1 };
    function rumbo(p, perro, meta, tx, tz) {
      const D = perro ? M.D4 : M.D1, DD = perro ? M.DB : M.DC, V8 = perro ? M.VB : M.VC, cer = perro ? M.cerB : M.cerC; RU.sig = -1;
      if (libre(D, p.x, p.z, tx, tz)) { RU.x = tx - p.x; RU.z = tz - p.z; return RU; }
      let c = cer[celda(p.x, p.z)], bx = 0, bz = 0, ok = false, prim = -1;
      for (let k = 0; k < 10 && c !== meta; k++) {
        let mejor = DD[c * NC + meta], sig = -1;
        for (let u = 0; u < 8; u++) { const c2 = V8.nb[c * 8 + u]; if (c2 < 0) continue; const v = DD[c2 * NC + meta]; if (v < mejor) { mejor = v; sig = c2; } }
        if (sig < 0) break; c = sig; if (prim < 0) { prim = sig; RU.sig = sig; }
        if (libre(D, p.x, p.z, ccx(c), ccz(c))) { bx = ccx(c); bz = ccz(c); ok = true; } else if (ok) break;
      }
      if (!ok) { if (prim < 0) { RU.x = tx - p.x; RU.z = tz - p.z; return RU; } bx = ccx(prim); bz = ccz(prim); }
      RU.x = bx - p.x; RU.z = bz - p.z; return RU;
    }
    const dirige = (p, r, k = 1) => { const m = Math.hypot(r.x, r.z); if (m < 1e-4) { p.ctl.x = p.ctl.z = 0; return; } p.ctl.x = r.x / m * k; p.ctl.z = r.z / m * k; };

    // Baileys: su "zona segura" son las casillas a las que llega antes que cualquier cazador (con un margen), yendo solo por casillas
    // seguras. De ahí escoge la más honda (la que más tardan en alcanzar los cazadores), mejor si tiene salidas para varios lados.
    // Si ya no le queda zona segura, va a donde le saca más ventaja al cazador más cercano (y usa la carrerita).
    const TH = new Float32Array(NC), SELLO = new Uint32Array(NC), DP = new Uint16Array(NC), CU = Array.from({ length: 16 }, () => []), RN = new Float32Array(NC);
    let sello = 0, tRN = -9;
    const SC = new Float32Array(NC), CA = [], DQ = new Uint16Array(NC), SQ = new Uint32Array(NC), HOR = .5; let sq = 0;
    // Cuánto terreno (m², hasta 40) sigue siendo de Baileys si está en la casilla c dentro de off segundos: las casillas cercanas a las que
    // ella llegaría desde ahí antes que los cazadores (que mientras tanto se acercan).
    function zona(c, off, v, mg, th) {
      sq++; SQ[c] = sq; DQ[c] = 0; if (off + mg > th(c)) return 0;
      CU[0].push(c); let cur = 0, pend = 1, n = 0;
      while (pend > 0) {
        const b = CU[cur & 15];
        while (b.length) {
          const a = b.pop(); pend--; if (DQ[a] !== cur) continue; n++;
          for (let u = 0; u < 8; u++) {
            const a2 = M.VB.nb[a * 8 + u]; if (a2 < 0) continue; const nd = cur + M.VB.nw[a * 8 + u]; if (nd > 60 || (SQ[a2] === sq && nd >= DQ[a2])) continue;
            if (off + nd / 10 / v + mg > th(a2)) continue;
            SQ[a2] = sq; DQ[a2] = nd; CU[nd & 15].push(a2); pend++;
          }
        }
        cur++;
      }
      return Math.min(n * CEL * CEL, 40) / 10;
    }
    function piensaPerro(p, L) {
      const ia = p.ia; ia.t -= PASO; if (ia.t > 0) return; ia.t = L.react * (.75 + Math.random() * .5);
      cazadores(); sello++;
      if (t - tRN > 1.6) { tRN = t; for (let c = 0; c < NC; c++) RN[c] = (Math.random() - .5) * L.ruido; }   // sus "ganas" de ir a un lado u otro cambian de a poco
      const c0 = M.cerB[celda(p.x, p.z)], v = vB(), cr = p.cd <= 0 && p.est === 'corre', lim = L.vista * 10, mg = L.margen;
      const tdd = d => cr ? (d <= 24 ? d / 10 / BAL.carV : BAL.carT + (d - 24) / 10 / v) : d / 10 / v;
      const th = c => { if (SELLO[c] !== sello) { SELLO[c] = sello; TH[c] = tCaz(c, L.inercia); } return TH[c]; };
      DP.fill(SIN); DP[c0] = 0; CU[0].push(c0); let cur = 0, pend = 1, nseg = 0;
      while (pend > 0) {
        const b = CU[cur & 15];
        while (b.length) {
          const c = b.pop(); pend--; const dc = DP[c]; if (dc !== cur) continue; nseg++;
          for (let u = 0; u < 8; u++) {
            const c2 = M.VB.nb[c * 8 + u]; if (c2 < 0) continue; const nd = dc + M.VB.nw[c * 8 + u]; if (nd >= DP[c2] || nd > lim) continue;
            if (tdd(nd) + mg > th(c2)) continue;   // ahí llega un cazador antes que ella
            DP[c2] = nd; CU[nd & 15].push(c2); pend++;
          }
        }
        cur++;
      }
      let mejor = -1e9, bc = c0;
      const premio = (PR.est === 1 || PR.est === 4) && Math.random() < L.premio, pc = premio ? M.cerB[celda(PR.x, PR.z)] : -1, vuela = PR.est === 3 || PR.est === 2;
      if (nseg > 1) {
        // 1) un puntaje rápido para cada casilla segura: lo honda que es, sus salidas y lo que le cuesta llegar
        for (let c = 0; c < NC; c++) {
          const dd = DP[c]; if (dd === SIN) { SC[c] = -1e9; continue; } const td = tdd(dd), h = th(c);
          let s = Math.min(h, 4) + .25 * Math.min(h - td, 1.5) - L.flojo * td + L.abre * (.4 * M.abre[c] + L.sal * M.sal[c]) - L.borde * M.bor[c] + RN[c] - (M.pasa[c] ? .4 : 0);
          if (c === pc) s += 1.5;
          if (vuela && L.esquiva > 0 && Math.hypot(ccx(c) - PR.x1, ccz(c) - PR.z1) < BAL.preD + .6) s -= 2 * L.esquiva;
          SC[c] = s;
        }
        // 2) las mejores (separadas entre sí, más donde está y a donde iba): cuánto terreno le quedaría dentro de un ratito
        CA.length = 0; CA.push(c0); if (ia.meta >= 0 && DP[ia.meta] !== SIN && ia.meta !== c0) CA.push(ia.meta);
        for (let r = 0; r < L.cand; r++) {
          let b = -1, bs = -1e9;
          for (let c = 0; c < NC; c++) { if (SC[c] <= bs) continue; let ok = true; for (const e of CA) if (Math.abs(ccx(c) - ccx(e)) < 1.6 && Math.abs(ccz(c) - ccz(e)) < 1.6) { ok = false; break; } if (ok) { bs = SC[c]; b = c; } }
          if (b < 0) break; CA.push(b);
        }
        for (const c of CA) {
          const zz = L.zona ? zona(c, Math.max(tdd(DP[c]), HOR), v, mg, th) : 0, s = SC[c] + L.zona * zz + (c === ia.meta && c !== c0 ? .15 : 0);   // no cambiar de idea por poquito
          if (s > mejor) { mejor = s; bc = c; }
        }
      } else {   // sin zona segura: la casilla cercana donde le saca más ventaja al primer cazador
        for (let c = 0; c < NC; c++) {
          if (!M.pasB[c]) continue; const dd = M.DB[c0 * NC + c]; if (dd > 40 || c === c0) continue;
          const s = th(c) - tdd(dd) + .3 * M.sal[c] + RN[c] * .5; if (s > mejor) { mejor = s; bc = c; }
        }
      }
      ia.meta = bc; ia.mx = ccx(bc); ia.mz = ccz(bc); ia.seg = nseg;
      // Luego prueba en la cabeza varios rumbos (16 direcciones, el camino a su meta y, si quiere, el del premio): corre ~1 s por cada uno
      // (resbalando por lo que choca) y mira qué tanta ventaja le queda sobre los cazadores en todo el trayecto y cuánto terreno le queda al final.
      const r0 = rumbo(p, true, bc, ia.mx, ia.mz), m0 = Math.hypot(r0.x, r0.z) || 1, ax = r0.x / m0, az = r0.z / m0;
      let px = 0, pz = 0; if (pc >= 0) { const r1 = rumbo(p, true, pc, PR.x, PR.z), m1 = Math.hypot(r1.x, r1.z) || 1; px = r1.x / m1; pz = r1.z / m1; }
      const vp = Math.hypot(p.vx, p.vz), hx = vp > .5 ? p.vx / vp : 0, hz = vp > .5 ? p.vz / vp : 0;
      let mj = -1e9, dx = ax, dz = az, dmj = 0, mjS = 0, carr = false;
      const nr = pc >= 0 ? 18 : 17;
      for (let u = 0; u < nr; u++) {
        let ex, ez; if (u < 16) { const a = u / 16 * TAU + ia.giro; ex = Math.sin(a); ez = Math.cos(a); } else if (u === 16) { ex = ax; ez = az; } else { ex = px; ez = pz; }
        for (let k = 0; k < (cr ? 2 : 1); k++) {
          const S = simula(p, ex, ez, v, k === 1, th);
          let s = 2.6 * Math.min(S.m, .9) + .45 * Math.min(S.th, 2.5) + (L.zona ? L.zona * zona(S.c, S.t, v, mg, th) : 0) + L.abre * (.5 * M.abre[S.c] + .55 * L.sal * M.sal[S.c]) - .6 * L.borde * M.bor[S.c] + (ex * hx + ez * hz) * .25 + RN[S.c] * .5;
          if (u === 16) s += .35; if (u === 17) s += 1.2;
          if (vuela && L.esquiva > 0 && Math.hypot(S.x - PR.x1, S.z - PR.z1) < BAL.preD + .4) s -= 2 * L.esquiva;
          if (k === 1) s -= .5;   // la carrerita se guarda para cuando hace falta
          if (s > mj) { mj = s; dx = S.dx; dz = S.dz; carr = k === 1; mjS = S.m; }
        }
      }
      ia.giro = Math.random() * TAU / 16;
      p.ctl.x = dx; p.ctl.z = dz; if (carr && p.est === 'corre' && Math.random() < L.tinoB) p.ctl.ap = true;
      // carrerita: para hacerse a un lado justo cuando se le lanzan
      if (p.cd <= 0 && p.est === 'corre') {
        let lz = null;
        for (const q of C) if (q.est === 'lanza' && dist(p, q) < 2.4 + BAL.alc) lz = q;
        if (lz && Math.random() < L.finta) {   // finta: a un lado de la panza que viene
          const s = (p.x - lz.x) * lz.lz - (p.z - lz.z) * lz.lx >= 0 ? 1 : -1; p.ctl.x = lz.lz * s; p.ctl.z = -lz.lx * s; p.ctl.ap = true;
        }
      }
    }
    // Imagina a Baileys corriendo derecho hacia (ex, ez) por ~1 s (con carrerita al principio, si car): dónde termina, la menor ventaja
    // que tuvo sobre los cazadores en el camino (s) y la que le queda al final.
    const SI = { x: 0, z: 0, c: 0, m: 0, th: 0, t: 0, dx: 0, dz: 0 };
    function simula(p, ex, ez, v, car, th) {
      let x = p.x, z = p.z, m = 9, t0 = 0, dx = ex, dz = ez, primero = true, quieta = false;
      for (let s = 1; s <= 12; s++) {
        const dt = .08, vv = car && t0 < BAL.carT ? BAL.carV : v; t0 += dt;
        let nx = x + ex * vv * dt, nz = z + ez * vv * dt;
        if (!quieta && muestra(M.D4, nx, nz) < 0) {   // choca: resbala por el borde
          const gx = muestra(M.D4, nx + .05, nz) - muestra(M.D4, nx - .05, nz), gz = muestra(M.D4, nx, nz + .05) - muestra(M.D4, nx, nz - .05), g = Math.hypot(gx, gz) || 1, d = ex * gx / g + ez * gz / g;
          if (d < 0) { ex -= d * gx / g; ez -= d * gz / g; const e = Math.hypot(ex, ez); if (e < .25) quieta = true; else { ex /= e; ez /= e; } }
          nx = x + ex * vv * dt; nz = z + ez * vv * dt; if (muestra(M.D4, nx, nz) < 0) quieta = true;
        }
        if (primero) { dx = ex; dz = ez; primero = false; }
        if (!quieta) { x = nx; z = nz; } const c = M.cerB[celda(x, z)], h = th(c) - t0 - (th(c) < .7 ? .15 : 0); if (h < m) m = h;
      }
      const c = M.cerB[celda(x, z)]; SI.x = x; SI.z = z; SI.c = c; SI.m = m; SI.th = th(c) - t0; SI.t = Math.max(t0, .5); SI.dx = dx; SI.dz = dz; return SI;
    }

    // Los cazadores: el que está más cerca la persigue; los demás le cortan el paso hacia donde ella quiere ir (si son buenos en equipo).
    const PLAN = { t: -1, caza: null, meta: new Int16Array(4).fill(-1), tx: new Float32Array(4), tz: new Float32Array(4) };
    function plan() {
      if (t - PLAN.t < .1) return; PLAN.t = t; cazadores();
      const cb = M.cerB[celda(B.x, B.z)], v = vB(), vc = vC();
      // a dónde le conviene ir a Baileys (lo mismo que piensa ella), las dos mejores salidas
      let e1 = -1, s1 = -1e9, e2 = -1, s2 = -1e9;
      for (let c = 0; c < NC; c += 1) {
        if (!M.pasB[c] || M.pasa[c]) continue; const dd = M.DB[cb * NC + c]; if (dd > 70) continue;
        const s = Math.min(tCaz(c, .6) - dd / 10 / v, 2.4) + .5 * M.abre[c];
        if (s > s1) { if (e1 >= 0 && Math.hypot(ccx(c) - ccx(e1), ccz(c) - ccz(e1)) > 3) { e2 = e1; s2 = s1; } e1 = c; s1 = s; }
        else if (s > s2 && Math.hypot(ccx(c) - ccx(e1), ccz(c) - ccz(e1)) > 3) { e2 = c; s2 = s; }
      }
      // quién la persigue: el que llega antes
      let caza = null, m = 1e9; const tl = [];
      for (let k = 0; k < hk.length; k++) { const q = hk[k], cc = M.pasC[cb] === 1 ? cb : M.cerC[cb], tk = M.DC[hc[k] * NC + cc] / 10 / vc + hd[k]; tl.push(tk); if (tk < m) { m = tk; caza = q; } }
      PLAN.caza = caza;
      // los demás: a cortarle el paso, cada uno a una salida (el que llega antes a la mejor)
      const libres = hk.filter(q => q !== caza), sal = [e1, e2].filter(e => e >= 0);
      PLAN.meta.fill(-1);
      for (const e of sal) {
        let mq = null, mt = 1e9; for (const q of libres) { if (PLAN.meta[q.i] >= 0) continue; const k = hk.indexOf(q), tq = M.DC[hc[k] * NC + (M.pasC[e] === 1 ? e : M.cerC[e])] / 10 / vc + hd[k]; if (tq < mt) { mt = tq; mq = q; } }
        if (!mq) break;
        // el primer punto del camino de Baileys hacia esa salida al que este cazador llega antes que ella
        const k = hk.indexOf(mq); let w = cb, cel = e;
        for (let s = 0; s < 40 && w !== e; s++) {
          let best = M.DB[w * NC + e], sig = -1;
          for (let u = 0; u < 8; u++) { const c2 = M.VB.nb[w * 8 + u]; if (c2 < 0) continue; const vv = M.DB[c2 * NC + e]; if (vv < best) { best = vv; sig = c2; } }
          if (sig < 0) break; w = sig; if (M.pasC[w] !== 1) continue;
          const td = M.DB[cb * NC + w] / 10 / v, tq = M.DC[hc[k] * NC + w] / 10 / vc + hd[k];
          if (tq < td + .15) { cel = w; break; }
        }
        if (M.pasC[cel] !== 1) cel = M.cerC[cel];
        PLAN.meta[mq.i] = cel; PLAN.tx[mq.i] = ccx(cel); PLAN.tz[mq.i] = ccz(cel);
      }
    }
    function piensaCazador(p, L) {
      const ia = p.ia; ia.t -= PASO; if (ia.t > 0) return; ia.t = L.reactC * (.75 + Math.random() * .5);
      if (p.est !== 'corre') { p.ctl.x = p.ctl.z = 0; return; }
      if (Math.random() < L.despiste) { ia.t += .3; return; }
      plan();
      // ¿Va por el premio? El que llega antes (y antes que Baileys), si no la tiene encima.
      if (PR.est === 1 && Math.random() < L.premioC) {
        const tq = Math.hypot(PR.x - p.x, PR.z - p.z) / vC(), tb = Math.hypot(PR.x - B.x, PR.z - B.z) / vB();
        let yo = true; for (const q of C) if (q !== p && activo(q) && Math.hypot(PR.x - q.x, PR.z - q.z) / vC() < tq) yo = false;
        if (yo && tq < tb + .6 && dist(p, B) > 2.2) { const pc = M.cerC[celda(PR.x, PR.z)]; dirige(p, rumbo(p, false, pc, PR.x, PR.z)); return; }
      }
      const lead = L.lead * Math.min(1, dist(p, B) / 3);
      let tx = B.x + B.vx * lead, tz = B.z + B.vz * lead; const q = { x: clamp(tx, -AX + .4, AX - .4), z: clamp(tz, -AZ + .4, AZ - .4), vx: 0, vz: 0 }; despega(M.D4, q); tx = q.x; tz = q.z;
      let meta = M.cerC[celda(tx, tz)];
      if (PLAN.caza !== p && PLAN.meta[p.i] >= 0 && Math.random() < L.equipo * 1.15) { meta = PLAN.meta[p.i]; tx = PLAN.tx[p.i]; tz = PLAN.tz[p.i]; if (Math.hypot(tx - p.x, tz - p.z) < .6) { tx = B.x; tz = B.z; meta = M.cerC[celda(tx, tz)]; } }
      const r = rumbo(p, false, meta, tx, tz); dirige(p, r);
      // lanzarse: si la tiene enfrente y a su alcance (o para pasar por encima de algo bajito que le estorba)
      if (p.cd <= 0) {
        const px = B.x + B.vx * .22, pz = B.z + B.vz * .22, d = Math.hypot(px - p.x, pz - p.z), a = Math.atan2(px - p.x, pz - p.z), fr = Math.abs(angdif(Math.atan2(p.vx, p.vz), a));
        if (d < L.alcance && d > .5 && fr < .55 && B.est !== 'come' && Math.random() < L.tino) { p.ctl.x = Math.sin(a); p.ctl.z = Math.cos(a); p.ctl.ap = true; }
        else if (B.est === 'come' && d < 2.2 && Math.random() < L.tino) { p.ctl.x = Math.sin(a); p.ctl.z = Math.cos(a); p.ctl.ap = true; }
        else if (RU.sig >= 0 && M.pasC[RU.sig] === 3 && Math.hypot(ccx(RU.sig) - p.x, ccz(RU.sig) - p.z) < 1.15 && Math.hypot(p.vx, p.vz) > 2) p.ctl.ap = true;
      }
    }

    /* ---------- un paso ---------- */
    function paso(h) {
      t += h; const juego = fase === 'juego';
      if (juego) premios(h);
      for (const p of P) { if (juego && !p.hum) { if (p.perro) piensaPerro(p, NIV[p.niv]); else piensaCazador(p, NIV[p.niv]); } mueve(p, h); }
      // los cazadores no se atraviesan entre ellos
      for (let a = 0; a < C.length; a++) for (let b = a + 1; b < C.length; b++) {
        const P1 = C[a], P2 = C[b], dx = P2.x - P1.x, dz = P2.z - P1.z, d = Math.hypot(dx, dz); if (d >= RC * 2 || d < 1e-5) continue;
        const nx = dx / d, nz = dz / d, s = (RC * 2 - d) / 2; P1.x -= nx * s; P1.z -= nz * s; P2.x += nx * s; P2.z += nz * s; despega(M.D1, P1); despega(M.D1, P2);
        if (V && juego) V.choque(P1, P2);
      }
      if (!juego) return;
      // ¿la atraparon?
      for (const p of C) {
        if (p.est === 'suelo' || p.est === 'levanta') continue; const d = dist(p, B);
        if (d < 2.5) p.cerca += h; if (d < p.dmin) p.dmin = d;
        const dm = p.est === 'lanza' ? Math.hypot(p.x + p.lx * .5 - B.x, p.z + p.lz * .5 - B.z) : 9;
        if ((d < BAL.alc && !(B.car > 0 && p.est !== 'lanza')) || dm < BAL.alcM) { termina(p); return; }   // en plena carrerita se escurre: solo la atrapa quien se lanza
      }
      if (t >= DUR) termina(null);
    }
    function termina(quien) {   // quien: el cazador que la atrapó (o nadie si se acabó el tiempo)
      fase = 'remate'; tRem = 0; atrapo = quien; tFinal = t;
      const hs = C.slice().sort((a, b) => b.cerca - a.cerca || a.dmin - b.dmin || a.azar - b.azar);
      orden = quien ? [quien.i, ...hs.filter(p => p !== quien).map(p => p.i), B.i] : [B.i, ...hs.map(p => p.i)];
      if (pr) { hecho = true; finOk(orden); return; }
      for (const p of P) { p.ctl.x = p.ctl.z = 0; p.ctl.ap = false; }   // todos se paran a ver qué pasó
      lento = .22; if (V) V.termina(quien);
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') for (const p of P) if (p.hum) { const e = X.ent.leer(p.i), g = MINI.gira(e.x, e.y, azCam); p.ctl.x = g[0]; p.ctl.z = g[1]; if (e.ap) p.ctl.ap = true; }
        frena = Math.max(0, frena - dt); acum += dt * lento * (frena > 0 ? .35 : 1); let k = 0; while (acum >= PASO && k++ < 16 && !hecho) { paso(PASO); acum -= PASO; }
      }
      if (fase === 'remate' && !pr) {
        tRem += dt; if (tRem > .7) lento = Math.min(1, lento + dt * 2);
        if (tRem > 3.6 && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; if (V) V.podio(orden); return X.ui.resultado(orden, { nota: nota }); }).then(() => { hecho = true; finOk(orden); });
        }
      }
      if (V) V.cuadro(dt, dt * lento * (frena > 0 ? .35 : 1));
    }
    const nota = (i, k) => {
      const p = P[i];
      if (p.perro) return atrapo ? 'La atraparon a los ' + Math.round(tFinal) + ' s' : '¡Se escapó con el calcetín!';
      if (p === atrapo) return '¡La atrapó!';
      return p.cerca >= .5 ? 'Estuvo cerca ' + Math.round(p.cerca) + ' s' : 'No la alcanzó';
    };

    /* ---------- todo lo que se ve y se oye ---------- */
    function vista() {
      const ui = X.ui, son = X.son, conDom = !X.demo, pon = ui.etiquetas(), ch = MINI.chispas(esc, 460);
      const v3 = new T.Vector3(), v4 = new T.Vector3(), ob = new T.Object3D(), propios = [], tmp = [], FS = 1.1, DS = .84, BLANCO = new T.Color('#ffffff');
      let W = 1280, Hh = 720, hudAb = 0, sac = 0, sem = 1208, ultSeg = -1, tConf = 0, pod = null, comp = 0, tComp = 0, tCasi = 0, tGota = 0, tLadra = 0, fiebre = false, dijoFin = false, tFin = 0, tChoque = 0;
      const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, ra = (a, b) => a + (b - a) * rs(), elige = l => l[Math.floor(rs() * l.length)];
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      // Piezas de paso: se arman con ellas los adornos, se funden en una sola malla (con el color en los vértices) y se tiran.
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 10, ab = false, a0 = 0, al = TAU) => pz(new T.CylinderGeometry(r1, r2, h, k, 1, ab, a0, al), c);
      const bola = (r, c, k = 10) => pz(new T.SphereGeometry(r, k, Math.max(5, Math.round(k * .7))), c);
      const elip = (rx, ry, rz, c, k = 12) => { const m = bola(1, c, k); m.scale.set(rx, ry, rz); return m; };
      const cono = (r, h, c, k = 10) => pz(new T.ConeGeometry(r, h, k), c);
      const torno = (pts, c, k = 14) => pz(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), k), c);
      const aro = (r, t, c, k = 16, a = TAU) => pz(new T.TorusGeometry(r, t, 6, k, a), c);
      const G = (...l) => { const g = new T.Group(); l.forEach(o => g.add(o)); return g; };
      function fundeGeo(g) {
        g.updateMatrixWorld(true);
        const pos = [], nor = [], cl = [], nm = new T.Matrix3(), c = new T.Color();
        g.traverse(m => {
          if (!m.isMesh) return;
          const ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = ge.attributes.position, nr = ge.attributes.normal, vc = ge.attributes.color;
          c.set(m.userData.c || '#ffffff'); nm.getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < p.count; i++) {
            v3.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v3.x, v3.y, v3.z);
            v3.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); nor.push(v3.x, v3.y, v3.z);
            if (vc) cl.push(vc.getX(i) * c.r, vc.getY(i) * c.g, vc.getZ(i) * c.b); else cl.push(c.r, c.g, c.b);
          }
          if (ge !== m.geometry) ge.dispose();
        });
        tmp.forEach(q => q.dispose()); tmp.length = 0;
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); propios.push(o); return o;
      }
      // Pinta los triángulos de una geometría según dónde quedan: f(x, y, z) devuelve un color.
      function tiñe(g, f) {
        const ge = g.index ? g.toNonIndexed() : g, p = ge.attributes.position, cl = [];
        for (let i = 0; i < p.count; i += 3) { const c = f((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3); for (let q = 0; q < 3; q++) cl.push(c.r, c.g, c.b); }
        ge.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); if (ge !== g) g.dispose(); tmp.push(ge); return ge;
      }
      const mMate = new T.MeshStandardMaterial({ vertexColors: true, roughness: .84, envMapIntensity: .3 });
      const mLiso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .36, envMapIntensity: .55 });
      const mPelo = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .45, emissive: '#2a2622', emissiveIntensity: .12 });
      propios.push(mMate, mLiso, mPelo);
      const malla = (g, m = mMate, som = true, rec = true) => { const o = new T.Mesh(g, m); o.castShadow = som; o.receiveShadow = rec; return o; };
      function lienzo(w, h, f) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h); const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; propios.push(tx); return tx; }

      /* cielo y luz */
      esc.background = new T.Color('#bfe0f7'); esc.environment = X.env; esc.fog = new T.Fog('#dceaf3', 70, 300);
      const domo = MINI.cielo('#3b8fe6', '#e4f1fb', '#f0e2cc', 450); esc.add(domo);
      const hemi = new T.HemisphereLight('#f4f8ff', '#b7c98a', 1.05), sol = new T.DirectionalLight('#fff0d6', 2.5);
      sol.position.set(-10, 24, 13); sol.target.position.set(0, 0, -1); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = -AX - 3.5; sc.right = AX + 3.5; sc.top = AZ + 6.5; sc.bottom = -AZ - 5; sc.near = 2; sc.far = 70; }
      esc.add(hemi, sol, sol.target);

      /* ---------- el pasto: el jardín a rayas (recién cortado) y el de afuera ---------- */
      const txJ = lienzo(1024, 640, (c, w, h) => {
        const N = 12; for (let i = 0; i < N; i++) { c.fillStyle = i & 1 ? '#62b04e' : '#71c05a'; c.fillRect(i * w / N, 0, w / N + 1, h); }
        for (let i = 0; i < 11000; i++) { c.fillStyle = rs() < .5 ? 'rgba(40, 95, 30, .15)' : 'rgba(215, 245, 165, .13)'; c.fillRect(rs() * w, rs() * h, 2, 3); }
        for (let i = 0; i < 60; i++) { const x = rs() * w, y = rs() * h; c.fillStyle = elige(['#ffffff', '#fff6b8', '#ffd6e4']); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; c.beginPath(); c.arc(x + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 2.3, 0, TAU); c.fill(); } c.fillStyle = '#ffcf3d'; c.beginPath(); c.arc(x, y, 1.9, 0, TAU); c.fill(); }
      });
      txJ.anisotropy = Math.min(8, X.renderer.capabilities.getMaxAnisotropy());
      const txF = lienzo(256, 256, (c, w, h) => { c.fillStyle = '#7cb75a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.fillStyle = rs() < .5 ? 'rgba(45, 95, 35, .18)' : 'rgba(225, 245, 170, .14)'; c.fillRect(rs() * w, rs() * h, 2, 3); } });
      txF.wrapS = txF.wrapT = T.RepeatWrapping; txF.repeat.set(70, 70);
      const fuera = new T.Mesh(new T.PlaneGeometry(320, 320).rotateX(-PI / 2), new T.MeshLambertMaterial({ map: txF })); fuera.position.y = -.02; fuera.receiveShadow = true;
      const jardin = new T.Mesh(new T.PlaneGeometry(2 * AX + .7, 2 * AZ + .7).rotateX(-PI / 2), new T.MeshLambertMaterial({ map: txJ })); jardin.position.y = .005; jardin.receiveShadow = true;
      esc.add(fuera, jardin); propios.push(fuera.geometry, fuera.material, jardin.geometry, jardin.material);

      /* ---------- el jardín: setos, túnel, banca, fuente, jardineras, la casita de Baileys, la cerca y la casa ---------- */
      const VERDES = ['#2f8a3e', '#3a9a48', '#2a7a36', '#47a653', '#348f42'];
      // un seto: un bloque redondeado cubierto de mechones de hojas
      function seto(g, x0, z0, x1, z1, y0 = 0, y1 = 1.05) {
        const w = x1 - x0, d = z1 - z0, h = y1 - y0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        g.add(at(caja(w - .08, h - .04, d - .08, '#2c7a37', .3), cx, y0 + h / 2, cz));
        const nx = Math.max(1, Math.round(w / .34)), nz = Math.max(1, Math.round(d / .34));
        for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) g.add(at(bola(ra(.15, .21), elige(VERDES), 7), x0 + (i + .5) * w / nx + ra(-.05, .05), y1 - .08 + ra(-.03, .05), z0 + (k + .5) * d / nz + ra(-.05, .05)));
        const ny = Math.max(1, Math.round(h / .34));
        for (let j = 0; j < ny; j++) {
          const y = y0 + (j + .5) * h / ny;
          for (let i = 0; i < nx; i++) { const x = x0 + (i + .5) * w / nx; g.add(at(bola(ra(.13, .18), elige(VERDES), 6), x + ra(-.05, .05), y, z0 + .06), at(bola(ra(.13, .18), elige(VERDES), 6), x + ra(-.05, .05), y, z1 - .06)); }
          for (let k = 0; k < nz; k++) { const z = z0 + (k + .5) * d / nz; g.add(at(bola(ra(.13, .18), elige(VERDES), 6), x0 + .06, y, z), at(bola(ra(.13, .18), elige(VERDES), 6), x1 - .06, y, z)); }
        }
      }
      function maceta(g, x, z, r = .42, flor = '#ff6f8e') {
        g.add(at(torno([[0, 0], [r * .78, 0], [r, r * 1.2], [r * 1.08, r * 1.24], [r * 1.08, r * 1.42], [0, r * 1.42]], '#d0683f', 16), x, 0, z));
        g.add(at(cil(r * .98, r * .98, .04, '#5b3a22', 14), x, r * 1.4, z));
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = i ? r * .55 : 0; g.add(at(bola(ra(.13, .18) * r / .42, elige(VERDES), 7), x + Math.sin(a) * q, r * 1.55 + ra(0, .1), z + Math.cos(a) * q)); }
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .4, q = r * .5; g.add(at(bola(.075 * r / .42 + .02, i % 3 ? flor : '#ffffff', 6), x + Math.sin(a) * q, r * 1.85, z + Math.cos(a) * q)); }
      }
      function huellas(x, zc, hueco, desde = 1.35) {
        for (let z = -desde, k = 0; z <= desde + .01; z += .34, k++) {
          if (Math.abs(z) < hueco) continue; const px = x + (k & 1 ? .1 : -.1), pzz = zc + z, sg = z < 0 ? 1 : -1;
          deco.add(at(cil(.068, .068, .012, '#6b4a2e', 9), px, .014, pzz), ...[-.064, -.023, .023, .064].map((dx, i) => at(cil(.029, .029, .012, '#6b4a2e', 7), px + dx, .014, pzz + sg * (i === 0 || i === 3 ? .064 : .093))));
        }
      }
      const FLORES = ['#ff6f8e', '#ffd23f', '#ffffff', '#b07cff', '#ff9a3c', '#6fb7ff'];
      const deco = new T.Group(), deco2 = new T.Group();
      for (const q of M.ps) {
        if (q.v === 'seto') seto(deco, q.x0, q.z0, q.x1, q.z1);
        else if (q.v === 'hoyo' || q.v === 'maceta') {   // el hoyito: el seto sigue por arriba y abajo queda el hueco (o una maceta que lo tapa)
          const cz = (q.z0 + q.z1) / 2;
          if (q.v === 'hoyo') { seto(deco, q.x0 - .02, cz - .24, q.x1 + .02, cz + .24, .97, 1.12); huellas((q.x0 + q.x1) / 2, cz, .3); }
          else seto(deco, q.x0 - .02, q.z0, q.x1 + .02, q.z1, .84, 1.08);
          for (const s of [-1, 1]) deco.add(at(bola(.17, elige(VERDES), 6), (q.x0 + q.x1) / 2 + s * .44, .76, q.z0 + .1), at(bola(.17, elige(VERDES), 6), (q.x0 + q.x1) / 2 + s * .44, .76, q.z1 - .1));
          if (q.v === 'maceta') maceta(deco, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, .36, elige(FLORES));
        } else if (q.v === 'fuente') {
          deco.add(at(torno([[0, 0], [q.r + .05, 0], [q.r + .1, .1], [q.r + .1, .46], [q.r + .2, .52], [q.r + .16, .6], [q.r - .12, .6], [q.r - .16, .5], [q.r - .16, .3], [0, .3]], '#e9dfcf', 28), q.x, 0, q.z));
          deco.add(at(torno([[0, .3], [.3, .3], [.22, .7], [.16, 1.05], [.5, 1.12], [.58, 1.2], [.52, 1.26], [.12, 1.24], [.1, 1.5], [.2, 1.6], [.06, 1.72], [0, 1.74]], '#efe6d8', 18), q.x, 0, q.z));
          for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; deco.add(at(bola(.07, '#d8ccb8', 6), q.x + Math.sin(a) * (q.r + .15), .58, q.z + Math.cos(a) * (q.r + .15))); }
        } else if (q.v === 'arbusto') {   // un arbusto redondo, podado como bola, en su maceta cuadrada
          deco.add(at(caja(.8, .36, .8, '#c9704a', .15), q.x, .18, q.z), at(caja(.86, .06, .86, '#e08a5f', .3), q.x, .37, q.z));
          deco.add(at(bola(.6, '#2f8a3e', 14), q.x, .9, q.z)); for (let i = 0; i < 14; i++) { const a = i * 2.4, b = Math.acos(1 - 2 * (i + .5) / 14); if (b > 2.3) continue; deco.add(at(bola(.2, elige(VERDES), 6), q.x + Math.sin(b) * Math.cos(a) * .55, .9 + Math.cos(b) * .55, q.z + Math.sin(b) * Math.sin(a) * .55)); }
        } else if (q.v === 'tunel') {   // un túnel de juguete de colores, medio enterrado
          huellas((q.x0 + q.x1) / 2, 0, 1.2, 1.95); const n = 7, L = q.z1 - q.z0, cols = ['#ff5a5f', '#ffb13b', '#ffe04a', '#4cc96b', '#3fa9f5', '#9b6cff', '#ff5a5f'];
          for (let i = 0; i < n; i++) { const m = cil(.58, .58, L / n + .01, cols[i], 18, true, PI / 2, PI); rt(m, PI / 2, 0, 0); m.scale.z = 1.75; deco.add(at(m, (q.x0 + q.x1) / 2, .0, q.z0 + (i + .5) * L / n)); }
          for (let i = 0; i <= n; i++) { const m = aro(.58, .035, '#fffaf0', 18, PI); m.scale.y = 1.75; deco.add(at(m, (q.x0 + q.x1) / 2, 0, q.z0 + i * L / n)); }
          for (const s of [0, 1]) { const bo = pz(new T.CircleGeometry(.54, 16, 0, PI), '#3a2c3a'); rt(bo, 0, s ? 0 : PI, 0); bo.scale.y = 1.75; deco.add(at(bo, (q.x0 + q.x1) / 2, 0, s ? q.z1 - .06 : q.z0 + .06)); }
        } else if (q.v === 'banca') {   // una banca de madera: Baileys pasa por debajo
          const cx = (q.x0 + q.x1) / 2, w = q.x1 - q.x0; huellas(cx, 0, .5);
          for (let i = 0; i < 4; i++) deco.add(at(caja(w + .1, .06, .2, i & 1 ? '#c98a52' : '#b97a46', .3), cx, .47, q.z0 + .12 + i * .22));
          for (const sx of [-1, 1]) { deco.add(at(caja(.08, .45, .08, '#3d3d46'), cx + sx * (w / 2 - .08), .22, q.z0 + .1), at(caja(.08, .45, .08, '#3d3d46'), cx + sx * (w / 2 - .08), .22, q.z1 - .1), at(caja(.08, .06, q.z1 - q.z0 - .1, '#3d3d46'), cx + sx * (w / 2 - .08), .1, (q.z0 + q.z1) / 2)); }
        } else if (q.v === 'macetón') {   // jardinera de madera con lavanda y flores
          const x0 = Math.max(q.x0, -AX - .3), x1 = Math.min(q.x1, AX + .3), cx = (x0 + x1) / 2, w = x1 - x0, d = q.z1 - q.z0;
          deco.add(at(caja(w, .46, d, '#a8693f', .12), cx, .23, (q.z0 + q.z1) / 2), at(caja(w + .08, .07, d + .08, '#c98a52', .3), cx, .48, (q.z0 + q.z1) / 2));
          for (let i = 0; i < 3; i++) deco.add(at(caja(w + .01, .02, d + .01, '#8e5631'), cx, .1 + i * .13, (q.z0 + q.z1) / 2));
          const k = Math.round(w / .26); for (let i = 0; i < k; i++) for (let j = 0; j < 3; j++) { const x = x0 + (i + .5) * w / k, z = q.z0 + .2 + j * (d - .4) / 2; deco.add(at(bola(.14, elige(VERDES), 6), x, .58, z)); if ((i + j) % 2 === 0) deco.add(at(cil(.012, .012, .26, '#4b8a3c', 4), x, .72, z), at(elip(.04, .11, .04, j === 1 ? '#9b6cff' : '#b48cff', 6), x, .88, z)); else deco.add(at(bola(.06, elige(FLORES), 6), x, .7, z)); }
        } else if (q.v === 'esquina' || q.v === 'casita') {   // jardineras redondas en las esquinas, con bordillo de ladrillo
          const sx = Math.sign(q.x), sz = Math.sign(q.z), a0 = Math.atan2(-sx, -sz);
          for (let i = 0; i <= 12; i++) { const a = a0 - PI / 4 + i / 12 * PI / 2, b = caja(.34, .2, .16, i & 1 ? '#c4643f' : '#d27450', .2); rt(b, 0, a, 0); deco.add(at(b, q.x + Math.sin(a) * (q.r - .02), .1, q.z + Math.cos(a) * (q.r - .02))); }
          deco.add(at(cil(q.r - .08, q.r - .08, .12, '#6b4a2f', 20, false, a0 - PI / 4 - .05, PI / 2 + .1), q.x, .06, q.z));
          if (q.v === 'esquina') {
            for (let i = 0; i < 16; i++) { const a = a0 + ra(-.65, .65), r = ra(.45, q.r - .3), x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r; deco.add(at(bola(ra(.15, .22), elige(VERDES), 6), x, .2, z), at(bola(.07, elige(FLORES), 6), x + ra(-.08, .08), .36, z + ra(-.08, .08))); }
            if (q.z < 0) { const x = q.x - sx * .7, z = q.z - sz * .7; deco.add(at(cil(.09, .13, 1.4, '#8a5a3a', 7), x, .7, z), at(bola(.85, '#3f9b47', 12), x, 1.9, z), at(bola(.55, '#4aa851', 10), x + .4, 2.2, z + .3), at(bola(.5, '#358a3e', 10), x - .35, 2.25, z + .2)); for (let i = 0; i < 9; i++) deco.add(at(bola(.09, '#ffd23f', 6), x + ra(-.7, .7), 1.8 + ra(-.3, .6), z + ra(-.2, .75))); }
          }
        }
      }
      // la casita de Baileys, atrás a la izquierda, con su plato y su nombre
      {
        const q = M.ps.find(e => e.v === 'casita'), a = Math.atan2(-q.x, -q.z) + .1, cg = new T.Group();
        cg.add(at(caja(1.5, .12, 1.4, '#b97f4c'), 0, .06, 0), at(caja(1.3, .9, 1.2, '#fff4e4'), 0, .55, 0));
        for (let i = 0; i < 4; i++) cg.add(at(caja(1.32, .03, 1.22, '#efdcc2'), 0, .25 + i * .2, 0));
        const te = new T.Shape(); te.moveTo(-.82, 0); te.lineTo(0, .62); te.lineTo(.82, 0); te.lineTo(-.82, 0);
        const tg = pz(new T.ExtrudeGeometry(te, { depth: 1.42, bevelEnabled: false }), '#ec5f8f'); cg.add(at(tg, 0, .98, -.71));
        cg.add(at(caja(.1, .08, 1.5, '#ffffff'), 0, 1.62, 0));
        const pu = cil(.3, .3, .06, '#3a2b33', 18); rt(pu, PI / 2, 0, 0); cg.add(at(pu, 0, .62, .6), at(caja(.6, .34, .06, '#3a2b33'), 0, .42, .6));
        cg.add(at(cil(.2, .15, .1, '#3b9cf2', 14), .9, .05, .55), at(cil(.16, .16, .02, '#bfe6f5', 12), .9, .1, .55), at(cil(.2, .15, .1, '#ff6f8e', 14), .9, .05, .05), at(bola(.12, '#9a6544', 7), .9, .1, .05));
        const hu = G(at(rt(cil(.03, .03, .2, '#fffaf0', 6), 0, 0, PI / 2), 0, 0, 0), at(bola(.04, '#fffaf0', 6), .1, .02, .02), at(bola(.04, '#fffaf0', 6), .1, -.02, -.02), at(bola(.04, '#fffaf0', 6), -.1, .02, .02), at(bola(.04, '#fffaf0', 6), -.1, -.02, -.02));
        cg.add(at(rt(hu, 0, .6, 0), -.55, .05, .85));
        cg.position.set(q.x + Math.sin(a) * .5, 0, q.z + Math.cos(a) * .5); cg.rotation.y = a; deco.add(cg);
        const txN = lienzo(256, 80, (c, w, h) => { c.fillStyle = '#ec5f8f'; c.beginPath(); c.roundRect ? c.roundRect(0, 0, w, h, 22) : c.rect(0, 0, w, h); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.roundRect ? c.roundRect(6, 6, w - 12, h - 12, 16) : c.rect(6, 6, w - 12, h - 12); c.fill(); c.font = '600 50px Fredoka, Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#d43f76'; c.fillText('Baileys', w / 2 + 6, h / 2 + 2); c.fillStyle = '#ec5f8f'; c.beginPath(); c.arc(30, 44, 9, 0, TAU); c.fill(); for (const [dx, dy] of [[-10, -12], [-3, -17], [6, -16], [12, -10]]) { c.beginPath(); c.arc(30 + dx, 44 + dy, 4.4, 0, TAU); c.fill(); } });
        const pl = new T.Mesh(new T.PlaneGeometry(.78, .245), new T.MeshStandardMaterial({ map: txN, roughness: .6 })); pl.position.set(0, 1.22, .72); cg.add(pl); propios.push(pl.geometry, pl.material);
      }
      // el tendedero: dos postes, la cuerda y la ropa colgada (falta un calcetín…)
      const ROPA = [];
      {
        const pP = M.ps.filter(e => e.v === 'poste'), y = 2.75, xa = pP[0].x, xb = pP[1].x, zc = pP[0].z;
        for (const q of pP) deco.add(at(cil(.06, .07, 2.85, '#9aa3ad', 8), q.x, 1.42, q.z), at(caja(.07, .07, .7, '#9aa3ad'), q.x, 2.78, q.z), at(cil(.12, .14, .08, '#7c858f', 8), q.x, .04, q.z));
        const cur = new T.QuadraticBezierCurve3(new T.Vector3(xa, y, zc), new T.Vector3((xa + xb) / 2, y - .4, zc), new T.Vector3(xb, y, zc));
        deco.add(pz(new T.TubeGeometry(cur, 24, .014, 4, false), '#fffaf0'));
        const cosas = [['camisa', jug[0] ? jug[0].col : '#3b82f6'], ['calcetin', '#fff'], ['toalla', '#ffd23f'], ['camisa', jug[1] ? jug[1].col : '#ec5f8f'], ['pinza'], ['calcetin', '#fff'], ['camisa', jug[2] ? jug[2].col : '#2fbf6b'], ['short', jug[3] ? jug[3].col : '#f59e0b']];
        cosas.forEach(([k, c], i) => {
          const u = .1 + i / (cosas.length - 1) * .8, pc = cur.getPoint(u); const g = new T.Group();
          if (k === 'camisa') g.add(at(caja(.62, .58, .04, c, .2), 0, -.34, 0), at(rt(caja(.26, .2, .04, c, .2), 0, 0, .6), -.38, -.12, 0), at(rt(caja(.26, .2, .04, c, .2), 0, 0, -.6), .38, -.12, 0), at(caja(.18, .06, .045, '#ffffff', .3), 0, -.06, 0));
          else if (k === 'toalla') g.add(at(caja(.5, .7, .03, c, .1), 0, -.36, 0), at(caja(.5, .06, .035, '#ffffff'), 0, -.58, 0));
          else if (k === 'short') g.add(at(caja(.48, .24, .04, c, .2), 0, -.14, 0), at(caja(.2, .22, .04, c, .2), -.13, -.36, 0), at(caja(.2, .22, .04, c, .2), .13, -.36, 0));
          else if (k === 'calcetin') g.add(at(caja(.12, .36, .05, c, .3), 0, -.2, 0), at(caja(.22, .11, .05, c, .3), .05, -.38, 0), at(caja(.125, .05, .055, '#ff6f8e'), 0, -.1, 0), at(caja(.125, .05, .055, '#22b8b0'), 0, -.2, 0));
          g.add(at(caja(.03, .09, .03, '#d9a86b'), 0, 0, 0)); if (k === 'pinza') g.add(at(caja(.03, .09, .03, '#d9a86b'), .14, 0, 0));
          const ge = fundeGeo(g), m = malla(ge, mMate); m.position.copy(pc); esc.add(m); ROPA.push({ m, f: i * 1.7, k: k === 'toalla' ? .7 : 1, a: 0, w: 0 });
        });
      }
      // la cerca blanca alrededor del jardín (atrás tiene una puertita que da a la casa)
      const CX = AX + .35, CZ = AZ + .35, picos = [];
      for (let x = -CX; x <= CX + .01; x += .24) { picos.push([x, CZ, 0]); if (Math.abs(x) > 1.25) picos.push([x, -CZ, 0]); }
      for (let z = -CZ + .24; z < CZ - .01; z += .24) { picos.push([-CX, z, PI / 2], [CX, z, PI / 2]); }
      const gPico = fundeGeo(G(at(caja(.1, .62, .045, '#fbf7ef'), 0, .31, 0), at(rt(caja(.075, .075, .046, '#fbf7ef'), 0, 0, PI / 4), 0, .62, 0)));
      const imP = new T.InstancedMesh(gPico, mMate, picos.length); picos.forEach(([x, z, r], i) => { ob.position.set(x, 0, z); ob.rotation.set(0, r, 0); ob.scale.set(1, 1, 1); ob.updateMatrix(); imP.setMatrixAt(i, ob.matrix); }); imP.castShadow = true; imP.receiveShadow = true; esc.add(imP);
      for (const y of [.2, .46]) { deco.add(at(caja(2 * CX + .1, .07, .04, '#efe9df'), 0, y, CZ - .04)); for (const s of [-1, 1]) deco.add(at(caja(CX - 1.25, .07, .04, '#efe9df'), s * (CX + 1.25) / 2, y, -CZ + .04), at(caja(.04, .07, 2 * CZ, '#efe9df'), s * (CX - .04), y, 0)); }
      for (const s of [-1, 1]) deco.add(at(caja(.16, .95, .16, '#fbf7ef', .2), s * 1.3, .48, -CZ), at(bola(.1, '#fbf7ef', 8), s * 1.3, 1, -CZ));
      // piedras del caminito de la casa a la fuente
      for (let i = 0; i < 4; i++) deco.add(at(cil(.32 - i * .02, .34 - i * .02, .05, '#e3dccd', 9), (i & 1 ? .12 : -.1), .02, -CZ + .55 + i * .82));
      // la casa (atrás): pared, puerta abierta, ventanas con flores y techo de teja
      {
        const z0 = -CZ - 1.6, hc = 3.1, ac = 15;
        deco.add(at(caja(ac, hc, 5, '#f6e7cf'), 0, hc / 2, z0 - 2.5), at(caja(ac + .2, .25, 5.2, '#e7d2b4'), 0, .12, z0 - 2.5));
        const te = new T.Shape(); te.moveTo(-2.9, 0); te.lineTo(0, 1.85); te.lineTo(2.9, 0); te.lineTo(-2.9, 0);
        const tg = pz(new T.ExtrudeGeometry(te, { depth: ac + 1, bevelEnabled: false }), '#d9694a'); deco.add(at(rt(tg, 0, PI / 2, 0), -ac / 2 - .5, hc, z0 - 2.5));
        for (let i = 0; i < 9; i++) deco.add(at(caja(ac + 1.02, .05, .07, '#c45a3e'), 0, hc + .08 + i * .2, z0 + .35 - i * .312));
        deco.add(at(caja(1.5, 2.3, .12, '#7a4a22'), 0, 1.15, z0 + .02), at(caja(1.2, 2.1, .1, '#2e2230'), 0, 1.05, z0 + .06), at(rt(caja(.1, 2.06, .62, '#3fa7a0', .2), 0, -1.1, 0), -.86, 1.05, z0 + .4));
        deco.add(at(caja(2.2, .16, 1.1, '#d6c6ae'), 0, .08, z0 + .55), at(caja(1.8, .14, .5, '#e3d6c2'), 0, .22, z0 + .25));
        for (const x of [-5.2, -2.7, 2.7, 5.2]) {
          deco.add(at(caja(1.3, 1.25, .1, '#ffffff'), x, 1.75, z0 + .02), at(caja(1.1, 1.05, .1, '#9fd3f0'), x, 1.75, z0 + .05), at(caja(.06, 1.05, .12, '#ffffff'), x, 1.75, z0 + .07), at(caja(1.1, .06, .12, '#ffffff'), x, 1.75, z0 + .07));
          deco.add(at(caja(1.35, .26, .3, '#c9704a', .2), x, 1, z0 + .17)); for (let i = 0; i < 6; i++) deco.add(at(bola(.11, i & 1 ? elige(FLORES) : elige(VERDES), 6), x - .55 + i * .22, 1.18, z0 + .2));
        }
        deco.add(at(caja(.55, .9, .5, '#d0683f', .2), -1.25, .45, z0 + .55), at(bola(.45, '#3a9a48', 10), -1.25, 1.15, z0 + .55));
      }
      // árboles redondos alrededor (afuera de la cerca) y montañas nevadas a lo lejos
      const ARB = [[-15.5, -3], [-16.5, 3.5], [-17.5, 9], [15.6, -2.5], [16.8, 4], [17.8, 10], [-9.5, -12.5], [9.8, -12.8], [-14, -9], [14.5, -9.5], [-4, -16], [4.5, -15.5]];
      for (const [x, z] of ARB) { const h = ra(1.6, 2.4), r = ra(1.4, 2); deco2.add(at(cil(.18, .26, h, '#8a5a3a', 7), x, h / 2, z), at(bola(r, elige(['#3f9b47', '#4aa851', '#358a3e']), 12), x, h + r * .7, z), at(bola(r * .7, elige(['#4aa851', '#57b65c']), 10), x + r * .5, h + r * .9, z + r * .3)); }
      deco2.add(at(cono(34, 36, '#7d90ad', 7), 30, 0, -175), at(cono(12.3, 13, '#ffffff', 7), 30, 11.5, -175), at(cono(28, 27, '#8a9cb8', 6), -38, 0, -180), at(cono(9.3, 9, '#ffffff', 6), -38, 9, -180), at(cono(22, 19, '#93a5bf', 6), -8, 0, -200));
      const mDeco = malla(fundeGeo(deco), mMate), mDeco2 = malla(fundeGeo(deco2), mMate, true, false); esc.add(mDeco, mDeco2);
      // el agua de la fuente
      const fu = M.ps.find(e => e.v === 'fuente'), agua = new T.Mesh(new T.CircleGeometry(fu.r - .14, 32).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: '#6cc6ee', roughness: .08, metalness: .1, envMapIntensity: 1.2, emissive: '#1d6f9a', emissiveIntensity: .25 }));
      agua.position.set(fu.x, .5, fu.z); const agua2 = new T.Mesh(new T.CircleGeometry(.47, 20).rotateX(-PI / 2), agua.material); agua2.position.set(fu.x, 1.19, fu.z); esc.add(agua, agua2); propios.push(agua.geometry, agua2.geometry, agua.material);

      /* ---------- marcas en el piso: una sola malla para aros, sombras, ondas y el aviso del premio ---------- */
      const ND = 64, gDec = new T.PlaneGeometry(2, 2).rotateX(-PI / 2), aD = new T.InstancedBufferAttribute(new Float32Array(ND * 4), 4), aC = new T.InstancedBufferAttribute(new Float32Array(ND * 3), 3);
      aD.setUsage(T.DynamicDrawUsage); aC.setUsage(T.DynamicDrawUsage); gDec.setAttribute('aD', aD); gDec.setAttribute('aC', aC);
      const mDec = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
        vertexShader: 'attribute vec4 aD; attribute vec3 aC; varying vec2 vU; varying vec4 vD; varying vec3 vC; void main(){ vU = uv * 2. - 1.; vD = aD; vC = aC; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float t; varying vec2 vU; varying vec4 vD; varying vec3 vC;
          float aro(float r, float c, float w){ return smoothstep(w + .035, w, abs(r - c)); }
          void main(){
            float r = length(vU), an = atan(vU.y, vU.x), k = vD.x, tp = vD.y, a = 0.; vec3 c = vC, som = vec3(.08, .1, .06);
            if (tp < .5) { float ar = aro(r, .9, .05) * step(.35, fract(an * 2.546 + t * 1.2)), di = smoothstep(.92, .5, r) * .22; a = max(ar, di) * (.65 + .35 * sin(t * 9.)); }
            else if (tp < 1.5) { float p = .5 + .5 * sin(t * 6. + vD.w), ar = aro(r, .72 + .14 * p, .07), gl = smoothstep(.95, .2, r) * .35; a = max(ar, gl); c = mix(vC, vec3(1.), .45 * ar * p); }
            else if (tp < 4.5) { a = smoothstep(1., .1, r) * .42 * k; c = som; }
            else if (tp < 5.5) {
              float ar = smoothstep(.025, -.025, abs(r - .82) - .1), f = fract(an * .15915 + .25), lleno = step(f, k), bo = aro(r, .97, .04), lis = step(.995, k);
              a = max(ar * mix(.4, 1., lleno), bo * .95) + smoothstep(.7, .2, r) * .16 * (1. - ar);
              c = mix(som, mix(vC, vec3(1.), .4 * lis * (.5 + .5 * sin(t * 9.))), ar); c = mix(c, vec3(1.), bo * (1. - ar));
            }
            else { a = aro(r, .1 + .82 * k, .05 + .07 * (1. - k)) * (1. - k); }
            a *= vD.z; if (a < .004) discard;
            gl_FragColor = vec4(c, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      const dec = new T.InstancedMesh(gDec, mDec, ND); dec.frustumCulled = false; dec.instanceMatrix.setUsage(T.DynamicDrawUsage); dec.count = 0; dec.renderOrder = 2; esc.add(dec); propios.push(gDec, mDec);
      let nd = 0; const YD = .04;
      function marca(x, z, s, tipo, k, alfa, c, y, w) {
        if (nd >= ND) return;
        ob.position.set(x, y || YD, z); ob.rotation.set(0, 0, 0); ob.scale.set(s, 1, s); ob.updateMatrix(); dec.setMatrixAt(nd, ob.matrix);
        aD.setXYZW(nd, k, tipo, alfa, w || 0); aC.setXYZ(nd, c.r, c.g, c.b); nd++;
      }
      const ondas = []; for (let i = 0; i < 14; i++) ondas.push({ v: 0, d: 1, x: 0, z: 0, s: 1, c: new T.Color() });
      let io = 0; function onda(x, z, s, c, d = .45) { const o = ondas[io]; io = (io + 1) % ondas.length; o.v = o.d = d; o.x = x; o.z = z; o.s = s; o.c.set(c); }
      const CN = new T.Color('#000000'), CPRE = new T.Color('#ffb347'), CBL = new T.Color('#ffffff');

      /* ---------- letreros que flotan (¡Casi!, ¡Guau!) ---------- */
      const texs = new Map();
      function texto(s, col = '#ffffff') {
        const kk = s + col; let tx = texs.get(kk); if (tx) return tx;
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 112; const c = cv.getContext('2d');
        c.font = '600 66px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 15; c.strokeStyle = '#43342c'; c.strokeText(s, 128, 60); c.fillStyle = col; c.fillText(s, 128, 60);
        tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; texs.set(kk, tx); return tx;
      }
      const flot = []; for (let i = 0; i < 5; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: texto('¡Casi!'), transparent: true, depthTest: false, depthWrite: false })); sp.visible = false; sp.renderOrder = 5; esc.add(sp); propios.push(sp.material); flot.push({ sp, v: 0, x: 0, y: 0, z: 0, s: 1, sig: null }); }
      let ifl = 0;
      function flota(x, y, z, s, col, esc2 = 1, sig = null) { const f = flot[ifl]; ifl = (ifl + 1) % flot.length; f.x = x; f.y = y; f.z = z; f.v = 1; f.s = esc2; f.sig = sig; f.sp.material.map = texto(s, col); f.sp.visible = true; }

      /* ---------- Baileys: una nubecita blanca con ojos y nariz negros, collar rosado y el calcetín robado ---------- */
      function perrita() {
        const b = '#ffffff', b2 = '#f1ece2', ng = '#22202a', rosa = '#ff8fb1', raiz = new T.Group(), cu = new T.Group(), cab = new T.Group();
        const PIV = [0, .6, .32];
        const gc = fundeGeo(G(at(elip(.3, .27, .42, b), 0, .4, 0), at(bola(.2, b2), .15, .54, -.2), at(bola(.2, b2), -.15, .54, -.18), at(bola(.19, b), .12, .55, .12), at(bola(.19, b), -.13, .55, .1), at(bola(.18, b2), 0, .6, -.04), at(bola(.19, b), 0, .4, -.36), at(bola(.17, b), .2, .36, .02), at(bola(.17, b2), -.2, .37, .04), at(bola(.15, b), 0, .3, .26),
          at(rt(aro(.19, .035, rosa, 18), -.85, 0, 0), 0, .55, .33)));
        const cuerpo = malla(gc, mPelo); cu.add(cuerpo);
        const med = new T.Mesh(new T.CylinderGeometry(.06, .06, .025, 14).rotateX(PI / 2), new T.MeshStandardMaterial({ color: '#ffd23f', roughness: .3, metalness: .5, envMapIntensity: .9 })); med.position.set(0, .38, .5); med.rotation.x = -.35; cu.add(med); propios.push(med.geometry, med.material);
        const rel = (x, y, z) => [x - PIV[0], y - PIV[1], z - PIV[2]];
        const gh = fundeGeo(G(at(bola(.25, b, 14), ...rel(0, .68, .4)), at(bola(.13, b2), ...rel(.15, .86, .36)), at(bola(.13, b2), ...rel(-.15, .86, .36)), at(bola(.12, b), ...rel(0, .92, .42)), at(bola(.1, b2), ...rel(.17, .58, .5)), at(bola(.1, b2), ...rel(-.17, .58, .5)),
          at(elip(.13, .1, .13, b2), ...rel(0, .62, .6)), at(bola(.055, ng, 10), ...rel(0, .66, .72)), at(bola(.048, ng, 10), ...rel(.1, .74, .6)), at(bola(.048, ng, 10), ...rel(-.1, .74, .6)), at(bola(.016, '#ffffff', 6), ...rel(.115, .76, .64)), at(bola(.016, '#ffffff', 6), ...rel(-.085, .76, .64))));
        const cabeza = malla(gh, mPelo); cab.add(cabeza); cab.position.set(...PIV); cu.add(cab);
        const len = malla(fundeGeo(at(elip(.045, .015, .07, rosa, 8), 0, 0, .05)), mLiso, false); len.position.set(...rel(0, .56, .66)); cab.add(len);
        const orejas = [1, -1].map(s => { const o = new T.Group(), e = malla(fundeGeo(at(elip(.09, .17, .1, b2, 10), 0, -.12, 0)), mPelo); o.add(e); o.position.set(...rel(s * .23, .79, .36)); o.rotation.z = s * .25; cab.add(o); return o; });
        const gp = fundeGeo(G(at(cil(.075, .07, .22, b, 7), 0, -.11, 0), at(bola(.085, b2, 8), 0, -.22, .02)));
        const patas = [[.14, .2], [-.14, .2], [.14, -.2], [-.14, -.2]].map(([x, z]) => { const q = malla(gp, mPelo); q.position.set(x, .28, z); cu.add(q); return q; });
        const cola = new T.Group(); cola.add(malla(fundeGeo(G(at(bola(.13, b), 0, .04, -.08), at(bola(.1, b2), 0, .13, -.17))), mPelo)); cola.position.set(0, .56, -.44); cu.add(cola);
        cu.scale.setScalar(DS); raiz.add(cu);
        return { raiz, cu, cab, cuerpo, len, orejas, patas, cola, med, f: 0 };
      }
      const perro = perrita(); esc.add(perro.raiz);
      // el calcetín: tres pedacitos que cuelgan de la boca y se sacuden
      const gCal = fundeGeo(G(at(caja(.11, .15, .07, '#fffaf2', .35), 0, -.075, 0), at(caja(.115, .035, .075, '#ff6f8e'), 0, -.04, 0), at(caja(.115, .035, .075, '#22b8b0'), 0, -.1, 0)));
      const gPun = fundeGeo(G(at(caja(.11, .13, .07, '#fffaf2', .35), 0, -.06, 0), at(caja(.17, .08, .075, '#fffaf2', .35), .03, -.13, 0), at(caja(.172, .03, .08, '#ff6f8e'), .03, -.16, 0)));
      const cal = { seg: [malla(gCal, mMate), malla(gCal, mMate), malla(gPun, mMate)], pt: [0, 1, 2, 3].map(() => new T.Vector3()), vel: [0, 1, 2, 3].map(() => new T.Vector3()), suelto: 0, quien: null, x0: 0, y0: 0, z0: 0 };
      cal.seg.forEach(m => esc.add(m));
      const ANC = new T.Vector3(.11, -.05, .33);   // en la cabeza: el lado de la boca
      function ancla(out) { perro.cab.updateWorldMatrix(true, false); return out.copy(ANC).applyMatrix4(perro.cab.matrixWorld); }
      function calcetin(dt) {
        if (cal.enCabeza) return;
        const pt = cal.pt, L = .14;
        if (cal.suelto > 0) {   // sale volando hacia la cabeza de quien la atrapó
          cal.suelto = Math.min(1, cal.suelto + dt / .7); const u = cal.suelto, q = PV[cal.quien.i], hy = q.g.position.y + q.alto + .08;
          v3.set(cal.x0 + (q.g.position.x - cal.x0) * u, cal.y0 + (hy - cal.y0) * u + Math.sin(u * PI) * 1.6, cal.z0 + (q.g.position.z - cal.z0) * u);
          pt[0].copy(v3); if (u >= 1) pt[0].y = hy;
        } else if (cal.fijo) pt[0].copy(cal.fijo); else ancla(pt[0]);
        for (let k = 1; k < 4; k++) {
          const a = pt[k], v = cal.vel[k]; v.y -= 9 * dt; v.multiplyScalar(Math.exp(-3.2 * dt)); a.addScaledVector(v, dt);
          v4.subVectors(a, pt[k - 1]); const d = v4.length() || 1e-4; v4.multiplyScalar(L / d); const nx = pt[k - 1].x + v4.x, ny = pt[k - 1].y + v4.y, nz = pt[k - 1].z + v4.z;
          if (dt > 0) { v.x += (nx - a.x) / Math.max(dt, .004) * .5; v.y += (ny - a.y) / Math.max(dt, .004) * .5; v.z += (nz - a.z) / Math.max(dt, .004) * .5; }
          a.set(nx, Math.max(.03, ny), nz);
        }
        for (let k = 0; k < 3; k++) { const m = cal.seg[k]; m.position.copy(pt[k]); v4.subVectors(pt[k + 1], pt[k]).normalize(); m.quaternion.setFromUnitVectors(ABAJO, v4); m.visible = perro.raiz.visible || cal.suelto > 0; }
      }
      const ABAJO = new T.Vector3(0, -1, 0);
      function calReset() { ancla(cal.pt[0]); for (let k = 1; k < 4; k++) { cal.pt[k].copy(cal.pt[0]); cal.pt[k].y -= k * .14; cal.vel[k].set(0, 0, 0); } cal.suelto = 0; cal.quien = null; }

      /* ---------- los cazadores (y el muñeco de quien es Baileys, que espera para el podio) ---------- */
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), porta = new T.Group(), fig = X.figura(p.j);
        fig.scale.setScalar(FS); porta.add(fig); giro.add(porta); g.add(giro); esc.add(g); fig.traverse(o => { if (o.isMesh) o.castShadow = true; });
        return { g, giro, porta, fig, alto: (fig.H || 1.8) * FS, yaw: p.mira, s: 0, vs: 0, gesto: '', cc: new T.Color(p.j.col), inc: 0, alza: 0, tumba: 0, lan: 0, risa: 0 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      function roles() {
        P.forEach((p, i) => { PV[i].g.visible = !p.perro; });
        perro.med.material.color.set(B.j.col); perro.raiz.position.set(B.x, 0, B.z); perro.raiz.rotation.set(0, B.mira, 0); perro.raiz.visible = true; calReset();
      }

      /* ---------- el premio: una galleta de hueso ---------- */
      const gHueso = fundeGeo(G(at(rt(cil(.065, .065, .34, '#d99a55', 8), 0, 0, PI / 2), 0, 0, 0), at(bola(.08, '#e0a25e', 8), .17, 0, .06), at(bola(.08, '#e0a25e', 8), .17, 0, -.06), at(bola(.08, '#e0a25e', 8), -.17, 0, .06), at(bola(.08, '#e0a25e', 8), -.17, 0, -.06)));
      const hueso = malla(gHueso, mLiso, true, false); hueso.scale.setScalar(1.25); hueso.visible = false; esc.add(hueso);

      /* ---------- Frida, la beagle de Lucho, mira desde afuera de la cerca y ladra ---------- */
      function beagle() {
        const p = new T.Group(), CA = '#c98042', BL = '#fffaf0', NE = '#2a2326', OR = '#8a4a22', cu = new T.Group(), cab = new T.Group();
        cu.add(malla(fundeGeo(G(at(elip(.21, .17, .36, CA), 0, .44, 0), at(elip(.185, .1, .27, NE), 0, .56, -.05), at(elip(.17, .1, .3, BL), 0, .33, .02), at(elip(.15, .15, .13, BL), 0, .43, .28))), mMate));
        cab.add(malla(fundeGeo(G(at(elip(.16, .15, .17, CA), 0, .08, .07), at(elip(.085, .08, .13, BL), 0, .01, .2), at(elip(.04, .12, .05, BL), 0, .14, .16), at(bola(.045, NE, 8), 0, .04, .32), at(bola(.032, NE, 8), .075, .12, .19), at(bola(.032, NE, 8), -.075, .12, .19), at(rt(elip(.045, .17, .1, OR), 0, 0, .2), .16, 0, .05), at(rt(elip(.045, .17, .1, OR), 0, 0, -.2), -.16, 0, .05))), mMate));
        cab.position.set(0, .6, .32); cu.add(cab);
        const gp = fundeGeo(G(at(cil(.055, .048, .3, BL, 7), 0, -.15, 0), at(elip(.065, .04, .085, BL, 7), 0, -.31, .02)));
        const patas = [[.1, .23], [-.1, .23], [.1, -.22], [-.1, -.22]].map(([x, z]) => { const q = malla(gp, mMate); q.position.set(x, .36, z); cu.add(q); return q; });
        const cola = new T.Group(); cola.add(malla(fundeGeo(G(at(cil(.028, .045, .3, CA, 7), 0, .15, 0), at(elip(.045, .07, .045, BL, 7), 0, .32, 0))), mMate)); cola.position.set(0, .54, -.32); cola.rotation.x = -.45; cu.add(cola);
        p.add(cu); cu.scale.setScalar(.95); return { g: p, cu, cab, patas, cola, f: 0, x: 6, z: CZ + 1.25, yaw: 0, salto: 0, vy: 0, ladra: 0, aull: 0 };
      }
      const frida = beagle(); frida.g.position.set(frida.x, 0, frida.z); esc.add(frida.g);
      function ladra(fuerte) { if (frida.ladra > 0) return; frida.ladra = .5; frida.vy = 2.4; if (fase === 'juego') flota(frida.x, 1.55, frida.z, '¡Guau!', '#ffd23f', .7, frida); son.tono(640, 470, .07, 'square', fuerte ? .07 : .045); son.tono(600, 430, .08, 'square', fuerte ? .06 : .04, .14); }

      /* ---------- palomas que se espantan cuando alguien pasa corriendo ---------- */
      const gPal = fundeGeo(G(at(elip(.13, .11, .19, '#9aa3b5', 9), 0, .15, 0), at(bola(.075, '#7c86a0', 8), 0, .27, .13), at(rt(cono(.025, .06, '#f2a65a', 5), PI / 2, 0, 0), 0, .26, .22), at(bola(.016, '#111111', 5), .045, .29, .17), at(bola(.016, '#111111', 5), -.045, .29, .17), at(elip(.07, .02, .12, '#6f7891', 6), 0, .16, -.2), at(cil(.012, .012, .08, '#f2a65a', 4), .04, .04, 0), at(cil(.012, .012, .08, '#f2a65a', 4), -.04, .04, 0)));
      const gAla = fundeGeo(at(elip(.15, .02, .08, '#b3bacb', 8), .13, 0, 0));
      const PAL = [0, 1, 2, 3, 4].map(k => { const g = new T.Group(), cu = malla(gPal, mMate), a1 = malla(gAla, mMate, false), a2 = malla(gAla, mMate, false); a1.position.set(.05, .19, 0); a2.position.set(-.05, .19, 0); a2.scale.x = -1; g.add(cu, a1, a2); g.scale.setScalar(1.3); g.visible = false; esc.add(g); return { g, a1, a2, est: 0, t: ra(0, 3), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pico: 0 }; });
      function lugarPaloma(q) {
        for (let i = 0; i < 40; i++) {
          const x = ra(-AX + 1.5, AX - 1.5), z = ra(-AZ + 1.5, AZ - 1.5); if (muestra(M.D1, x, z) < .6) continue;
          let ok = true; for (const p of P) if (Math.hypot(p.x - x, p.z - z) < 4) ok = false; for (const o of PAL) if (o !== q && o.est && Math.hypot(o.x - x, o.z - z) < 1.2) ok = false;
          if (ok) { q.x = x; q.z = z; return true; }
        }
        return false;
      }

      /* ---------- marcador, reloj y letreros (no hay en la demostración del menú) ---------- */
      let hud = null, reloj = null, relojN = null, brillo = null, cartelE = null, fichas = [], botones = [];
      if (conDom) { if (!usos++) hoja = MINI.el('style', null, CSS, document.head); X.dom.classList.add('ab-raiz'); brillo = MINI.el('div', 'ab-brillo', null, X.dom); }
      function armaHud() {
        if (!conDom) return; const vis = hud ? !hud.hidden : false; if (hud) hud.remove(); fichas = [];
        hud = MINI.el('div', 'ab-hud', null, X.dom); hud.hidden = !vis;
        const ficha = (p, padre) => {
          const c = MINI.el('div', 'ab-j' + (p.perro ? ' ab-perro' : ''), null, padre); c.style.setProperty('--c', p.j.col);
          const ic = MINI.el('i', 'ab-ico', null, c); ic.innerHTML = p.perro ? SVG.perro : SVG.mano;
          if (p.perro) { const s = MINI.el('span', null, null, c); MINI.el('small', null, 'Baileys', s); MINI.el('b', null, p.j.n, s); } else MINI.el('b', null, p.j.n, c);
          const cd = MINI.el('span', 'ab-cd', null, c), rel = MINI.el('i', null, null, cd); fichas[p.i] = { c, rel, k: -1, cae: false };
        };
        ficha(B, hud); reloj = MINI.el('div', 'ab-reloj' + (fiebre ? ' ab-ult' : ''), null, hud); reloj.innerHTML = SVG.reloj; relojN = MINI.el('b', null, String(Math.max(0, Math.ceil(DUR - t))), reloj);
        const lado = MINI.el('div', 'ab-lado', null, hud); C.forEach(p => ficha(p, lado));
        // el botón redondo del celular: con el dibujo de lo que hace y su recarga alrededor
        botones = []; buscaBotones();
      }
      let tBot = 0;
      function buscaBotones() {
        const hum = jug.filter(j => j.humano).slice(0, 2); if (botones.length >= hum.length) return; botones = [];
        hum.forEach((j, h) => { const b = X.dom.querySelector('.mn-emb' + (hum.length === 1 ? 1 : h)); if (!b) return; let ic = b.querySelector('b'); if (!ic) ic = MINI.el('b', null, null, b); ic.innerHTML = P[j.i].perro ? SVG.pata : SVG.mano; botones.push({ b, p: P[j.i], k: -1 }); });
        if (botones.length) tocaBajo = 40;
      }
      function mideHud() { hudAb = hud && !hud.hidden ? hud.offsetTop + hud.offsetHeight : 0; }
      function cartel(txt, clase, peq) { if (!conDom) return; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'ab-cartel' + (clase ? ' ' + clase : ''), null, X.dom); txt.split('|').forEach(s => MINI.el('span', null, s, cartelE)); if (peq) MINI.el('small', null, peq, cartelE); }
      const carga = p => p.perro ? (p.est === 'corre' && p.cd <= 0 ? 1 : p.est === 'corre' ? 1 - p.cd / BAL.carCd : 0) : (p.est === 'corre' ? (p.cd > 0 ? 1 - p.cd / (p.cdT || BAL.lanCd) : 1) : p.est === 'tira' ? 1 : 0);
      function marcador() {
        for (const p of P) {
          const f = fichas[p.i]; if (!f) continue; const k = Math.round(carga(p) * 20) / 20;
          if (f.k !== k) { f.k = k; f.rel.style.transform = 'scaleX(' + k + ')'; }
          const cae = !p.perro && (p.est === 'suelo' || p.est === 'levanta'); if (f.cae !== cae) { f.cae = cae; f.c.classList.toggle('ab-cae', cae); }
        }
        if ((tBot -= 1) <= 0) { tBot = 30; buscaBotones(); }
        for (const o of botones) { const k = Math.round(carga(o.p) * 24) / 24; if (o.k !== k) { o.k = k; o.b.style.setProperty('--k', k); o.b.classList.toggle('ab-carga', k < 1); } }
        if (fase === 'juego' && relojN) { const s = Math.max(0, Math.ceil(DUR - t)); if (s !== ultSeg) { ultSeg = s; relojN.textContent = s; if (s <= 3 && s > 0) son.tono(880, 880, .11, 'square', .06); } }
      }

      /* ---------- cámara: siempre desde el frente y arriba; se acerca o se aleja para que se vean todos ---------- */
      const EL = .96, co = { x: 0, y: 0, z: 0, d: 30, el: EL, az: 0 }, mt = { x: 0, y: 0, z: 0, d: 30, el: EL, az: 0 };
      let tocaBajo = 0, par = false, mg = { arr: 8, aba: 8, izq: 6, der: 6 }, tMg = 0;
      // la zona libre: debajo del marcador (y de las etiquetas que se quedan pegadas a él) y fuera de los botones
      function mide() { par = MINI.forma(W, Hh) < .4; if (conDom) { mg = MINI.margenes(X.dom, { hud: '.ab-hud', tactil: X.ent.humanos, extra: { arr: hudAb ? 26 : 0 } }); if (tocaBajo && !par) mg.aba = Math.max(mg.aba, 14); } }
      // Encuadra la caja [x0, x1] × [z0, z1] (con la altura de las cabezas) lo más cerca posible en la zona libre.
      // En el celular parado el jardín se ve de costado y más desde arriba: lo largo va hacia arriba y llena la pantalla.
      function encuadra(x0, x1, z0, z1, el, out) {
        const pts = [[x0, 0, z0], [x1, 0, z0], [x0, 0, z1], [x1, 0, z1], [x0, 1.9, z0], [x1, 1.9, z0], [x0, 1.9, z1], [x1, 1.9, z1]];
        const r = MINI.encuadre(cam, pts, { az: par ? PI / 2 : 0, el: par ? 1.1 : el, W, H: Hh, margen: mg });
        out.x = r.x; out.z = r.z; out.d = r.d; out.el = r.el; out.az = r.az; azCam = r.az;
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.d, co.y + se * co.d, co.z + Math.cos(co.az) * ce * co.d);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .45; cam.position.y += (Math.random() - .5) * sac * .45; }
        cam.lookAt(co.x, co.y, co.z); domo.position.copy(cam.position);
      }
      function cajaDe(...l) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, x1, z0, z1]; }
      function camara(dt) {
        if (fase === 'podio') return;
        let vel = 2.2;
        tMg -= dt; if (tMg <= 0) { tMg = .5; mide(); }
        if (fase === 'intro') { mt.az = Math.sin(tv * .16 - .5) * .42; mt.el = .5; mt.d = Math.min(30 / Math.min(1, cam.aspect / 1.5), 44); mt.x = 0; mt.z = -1.2; vel = 4; }
        else if (fase === 'cuenta' && tv - tCuenta < 1.1) { mt.az = .35; mt.el = .5; mt.d = 5.2; mt.x = B.x - .9; mt.z = B.z - .7; vel = 6; }
        else if (fase === 'remate' && tRem > .25) {
          const fx = perro.raiz.position.x, fz = perro.raiz.position.z, an = Math.min(1, cam.aspect / 1.4);
          mt.az = azCam + (atrapo ? .22 : -.18); mt.el = .8; mt.d = 10 / Math.max(an, .55); mt.x = fx; mt.z = fz - 1.1; vel = 2.4;
        } else {
          // la caja de todos (y del premio), con su margen y nunca más chica que 16 × 9 m; sin irse lejos del jardín
          const l = P.map(p => [p.x, p.z]); if (PR.est === 3) l.push([PR.x1, PR.z1]); let [x0, x1, z0, z1] = cajaDe(...l);
          x0 -= 1.6; x1 += 1.6; z0 -= 1.4; z1 += 1.1;
          const mw = par ? 15 : Math.min(2 * CX + 1, 21), md = par ? 10 : Math.min(2 * CZ + 1, cam.aspect > 1.9 ? 10.5 : 12.5);
          if (x1 - x0 < mw) { const c = (x0 + x1) / 2; x0 = c - mw / 2; x1 = c + mw / 2; } if (z1 - z0 < md) { const c = (z0 + z1) / 2; z0 = c - md / 2; z1 = c + md / 2; }
          const lx = CX + 1.2, lz0 = -CZ - 1.4, lz1 = CZ + 1.6;
          if (x0 < -lx) { x1 += -lx - x0; x0 = -lx; } if (x1 > lx) { x0 -= x1 - lx; x1 = lx; } if (z0 < lz0) { z1 += lz0 - z0; z0 = lz0; } if (z1 > lz1) { z0 -= z1 - lz1; z1 = lz1; }
          x0 = Math.max(x0, -lx); x1 = Math.min(x1, lx); z0 = Math.max(z0, lz0); z1 = Math.min(z1, lz1);
          encuadra(x0, x1, z0, z1, EL, mt); vel = fase === 'cuenta' ? 1.6 : 1.5;
        }
        const k = 1 - Math.exp(-dt * vel);
        co.el += (mt.el - co.el) * k; co.d += (mt.d - co.d) * k; co.x += (mt.x - co.x) * k; co.z += (mt.z - co.z) * k; co.az += angdif(co.az, mt.az) * k;
        pose();
      }
      let tCuenta = 0;

      /* ---------- sonidos (todos hechos aquí) ---------- */
      const S = {
        carrera(h) { son.ruido(.2, 700, 3200, h ? .09 : .05, .8); son.tono(480, 980, .1, 'triangle', h ? .045 : .025); son.tono(820, 640, .06, 'square', h ? .03 : .018, .05); },
        lanza(h) { son.ruido(.26, 500, 2400, h ? .09 : .05, .7); son.tono(300, 520, .14, 'triangle', h ? .04 : .022); },
        cae() { son.tono(150, 62, .2, 'sine', .14); son.ruido(.14, 900, 250, .08, 1); },
        casi() { son.tono(1300, 280, .5, 'sine', .07); son.ruido(.4, 3000, 500, .05, .6); },
        atrapa() { son.tono(200, 640, .22, 'sine', .16); son.tono(320, 900, .25, 'triangle', .08, .12); son.ruido(.2, 1500, 400, .1, 1); [0, 1, 2, 3, 4, 5].forEach(k => { son.tono(620 + (k & 1) * 90 - k * 18, 560 - k * 12, .09, 'triangle', .05, .35 + k * .13); son.tono(880 - k * 20, 760, .08, 'sine', .03, .4 + k * .13); }); },
        escapa() { son.tono(1700, 2300, .18, 'sine', .07); son.tono(2300, 1500, .3, 'sine', .06, .2); son.notas([523, 659, 784, 1047, 1319], .1, 'triangle', .1); },
        premio() { son.notas([1047, 1319, 1568, 2093], .06, 'triangle', .05); },
        crunch() { for (let k = 0; k < 4; k++) son.ruido(.06, 2600, 900, .07, 1.4, k * .1); },
        plop() { son.tono(420, 180, .12, 'sine', .08); },
        tira() { son.ruido(.25, 600, 2200, .05, .8); },
        choque() { son.tono(300, 300, .06, 'square', .05); son.ruido(.08, 2600, 1200, .07, 1.5); },
        aleteo() { son.ruido(.35, 1300, 3400, .035, 2.5); },
        aulla() { son.tono(460, 760, .5, 'sine', .07); son.tono(760, 560, .7, 'sine', .06, .48); }
      };
      // música: unos saltitos de bajo y una melodía juguetona; en los últimos 10 segundos va más rápido y más agudo
      const BAJ = [130.8, 196, 174.6, 196], MEL = [523.3, 587.3, 659.3, 784, 880, 1046.5, 784, 659.3];
      function musica(dt) {
        if (fase !== 'juego') return; tComp -= dt; if (tComp > 0) return; if (tComp < -.5) tComp = 0;
        tComp += fiebre ? .118 : .15; const k = comp++, sub = k % 4, ac = (k >> 3) % 4, tr = fiebre ? 1.1225 : 1;
        if (sub === 0) son.tono(BAJ[ac] * tr, BAJ[ac] * tr * .98, .14, 'triangle', .055); else if (sub === 2) son.tono(BAJ[ac] * 1.5 * tr, BAJ[ac] * 1.5 * tr, .1, 'triangle', .04);
        son.ruido(sub === 0 ? .08 : .03, 6000, 4400, sub === 0 ? .012 : .008, 3);
        if (k % 2 === 1 && (k % 16) < 12) { const f = MEL[(k * 3 + (k >> 4)) % 8] * tr; son.tono(f, f, .085, 'square', .011); }
      }

      /* ---------- cada cuadro ---------- */
      const GOTA = { n: 1, col: ['#bfe9f7', '#ffffff'], vel: .8, arriba: 2.1, tam: .065, vida: .7, g: 9 }, PELO = { n: 1, col: ['#ffffff', '#f4efe6'], vel: .8, arriba: .9, tam: .1, vida: .45, g: 1.5 };
      const POLVO = { n: 1, col: ['#d9cdb3', '#b8d79a'], vel: 1.4, arriba: 1.3, tam: .12, vida: .45, g: 4 }, HOJA = { n: 1, col: ['#3a9a48', '#5fb85a', '#2f8a3e'], vel: 1.6, arriba: 2, tam: .075, vida: .7, g: 6 };
      const CONF = { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 3.6, g: 4, plano: true };
      const MIGA = { n: 1, col: ['#e0a25e', '#c98042'], vel: 1.2, arriba: 1.6, tam: .05, vida: .4, g: 9 }, BRILLO = { n: 1, col: ['#fff3b0', '#ffffff'], vel: .4, arriba: .9, tam: .06, vida: .5, g: 0 };
      function cuadro(dt, dl) {
        const jg = fase === 'juego', ex = jg || fase === 'remate' ? acum : 0;
        mDec.uniforms.t.value = tv; sac = Math.max(0, sac - dt * 3); nd = 0; tCasi -= dt;
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        tGota -= dt; if (tGota <= 0) { tGota = .05; const a = Math.random() * TAU; GOTA.dx = Math.sin(a) * .75; GOTA.dz = Math.cos(a) * .75; ch.emite(fu.x + Math.sin(a) * .08, 1.72, fu.z + Math.cos(a) * .08, GOTA); GOTA.dx = GOTA.dz = 0; }
        marca(fu.x, fu.z, fu.r - .2, 6, (tv * .7) % 1, .55, CBL, .52); marca(fu.x, fu.z, fu.r - .2, 6, (tv * .7 + .5) % 1, .55, CBL, .52);
        for (const r of ROPA) { for (const p of P) if (Math.abs(p.x - r.m.position.x) < .5 && Math.abs(p.z - r.m.position.z) < .6) r.w -= (p.vz || 1) * dl * 6; r.w += (-14 * r.a - 2.2 * r.w) * dl; r.a = clamp(r.a + r.w * dl, -1.3, 1.3); r.m.rotation.x = r.a + Math.sin(tv * 1.4 + r.f) * .13 * r.k + Math.sin(tv * .45 + r.f) * .06; }
        if (jg && !fiebre && t >= DUR - FINAL) { fiebre = true; cartel('¡Últimos 10 segundos!', 'ab-rosa ab-peq', 'los cazadores corren más'); if (reloj) reloj.classList.add('ab-ult'); if (brillo) brillo.classList.add('ab-on'); son.notas([784, 988, 784, 988, 1175], .085, 'square', .05); }
        animaPerro(dl, ex);
        for (const p of C) animaCazador(p, dl, ex);
        // aros de color bajo cada quien (con su recarga) y los nombres
        const enCancha = fase !== 'intro';
        for (const p of P) {
          const o = PV[p.i], perroP = p.perro, x = perroP ? perro.raiz.position.x : p.x + p.vx * ex, z = perroP ? perro.raiz.position.z : p.z + p.vz * ex;
          if (enCancha) marca(x, z, perroP ? .72 : .78, 5, carga(p), 1, o.cc, YD + .005);
          const hy = perroP ? 1.1 + perro.raiz.position.y : o.alto + .42 + o.porta.position.y * .5 - (o.inc > .8 ? o.alto * .6 : 0);
          const q = MINI.aPantalla(x, hy, z, cam, W, Hh); pon(p.i, q[0], hudAb ? Math.max(q[1], hudAb + 28) : q[1], enCancha && q[2] && fase !== 'cuenta' || (fase === 'cuenta' && tv - tCuenta > 1.1 && q[2]));
        }
        premioVista(dl);
        animaFrida(dl); animaPalomas(dl); calcetin(dl);
        for (const o of ondas) if (o.v > 0) { o.v -= dl; if (o.v > 0) marca(o.x, o.z, o.s, 6, 1 - o.v / o.d, 1, o.c, YD + .01); }
        for (const f of flot) if (f.v > 0) {
          f.v -= dt * .8; if (f.v <= 0) { f.sp.visible = false; continue; }
          if (f.sig) { f.x = f.sig.x; f.z = f.sig.z; }
          const k = 1 - f.v, e = (k < .14 ? .4 + k / .14 * .85 : 1.25 - Math.min(1, (k - .14) / .2) * .25) * f.s;
          f.sp.position.set(f.x, f.y + k * (2 - k) * .9, f.z); f.sp.scale.set(2 * e, .875 * e, 1); f.sp.material.opacity = Math.min(1, f.v * 4);
        }
        dec.count = nd; dec.instanceMatrix.needsUpdate = true; aD.needsUpdate = true; aC.needsUpdate = true;
        if (conDom && fase !== 'intro') marcador();
        if (fase === 'remate') {
          tFin -= dt;
          if (!atrapo && tFin <= 0) { tFin = .07; ch.emite(B.x + (Math.random() - .5) * 12, 7, B.z + (Math.random() - .5) * 7, CONF); }
          if (!dijoFin && tRem > .9) { dijoFin = true; if (atrapo) ui.aviso('¡' + atrapo.j.n + ' atrapó a Baileys!', atrapo.j.col, 2600); else ui.aviso('¡' + B.j.n + ' se escapó con el calcetín!', B.j.col, 2600); }
        }
        musica(dt); ch.tick(dl); camara(dt);
      }

      /* ---------- Baileys corriendo, comiendo, rodando o brincando ---------- */
      Object.assign(perro, { yaw: B.mira, s: 0, vs: 0, tumba: 0, st: 0, ag: 0, kx: 0, kz: 0 });
      function animaPerro(dl, ex) {
        const p = B, d = perro, sp = Math.hypot(p.vx, p.vz), rem = fase === 'remate' && tRem > .05; let x = p.x + p.vx * ex, z = p.z + p.vz * ex;
        let k = clamp(sp / 4.5, 0, 1), y = 0, rx = 0, rz = 0, cabX = 0, cabY = 0, cola = Math.sin(tv * (k > .5 ? 11 : 17)) * .65;
        d.f += dl * (5 + sp * 3.3);
        d.vs += (-170 * d.s - 12 * d.vs) * dl; d.s = clamp(d.s + d.vs * dl, -.3, .45);
        d.st += ((p.car > 0 ? 1 : 0) - d.st) * Math.min(1, dl * 18);
        if (fase === 'intro' || fase === 'cuenta') {   // la invitación a jugar: patas de adelante abajo, la cola a mil y sacude el calcetín
          k = 0; rx = .2 + Math.sin(tv * 3) * .03; cabX = -.15; cabY = Math.sin(tv * 9) * .38; cola = Math.sin(tv * 22) * .85; d.yaw += angdif(d.yaw, .25) * Math.min(1, dl * 4);
        } else if (rem && atrapo) {   // la atraparon: rueda panza arriba, feliz igual
          d.tumba = Math.min(1, d.tumba + dl / .6); const u = d.tumba, e = u * u * (3 - 2 * u); rz = PI * e; x += d.kx * .95 * e; z += d.kz * .95 * e; y = Math.sin(u * PI) * .5 + .4 * (1 - Math.cos(rz)) / 2; k = 0; cola = Math.sin(tv * 24) * .9; cabY = Math.sin(tv * 7) * .3;
        } else if (rem) {   // se escapó: brinca y sacude el calcetín
          y = Math.abs(Math.sin(tv * 7.5)) * .32; cabY = Math.sin(tv * 15) * .45; cola = Math.sin(tv * 24) * .9; k = .3; d.yaw += dl * 1.4;
        } else {
          const hacia = sp > .4 ? Math.atan2(p.vx, p.vz) : p.mira; d.yaw += angdif(d.yaw, hacia) * Math.min(1, dl * 16);
          cabX = Math.sin(d.f * 2) * .06 * k;
          if (p.est === 'come') { cabX = .5 + Math.sin(tv * 22) * .12; k = 0; }
          else if (p.est === 'tentada') { cabX = -.2; cola = Math.sin(tv * 26) * .9; }
        }
        const pa = Math.sin(d.f) * .85 * k, pb = Math.sin(d.f + 2.3) * .85 * k;
        if (rem && atrapo) { const w = Math.sin(tv * 26) * .7; d.patas.forEach((q, i) => { q.rotation.x = i & 1 ? w : -w; }); }
        else if (fase === 'intro' || fase === 'cuenta') { d.patas[0].rotation.x = d.patas[1].rotation.x = -.7; d.patas[2].rotation.x = d.patas[3].rotation.x = .1; }
        else { d.patas[0].rotation.x = pa; d.patas[1].rotation.x = pa * .8; d.patas[2].rotation.x = pb; d.patas[3].rotation.x = pb * .8; }
        const st = d.st + d.s; let ag = 0; if (fase === 'juego') for (const q of M.pasadizos) if (dPieza(q, x, z) < .42) ag = q.v === 'banca' ? 1 : q.v === 'hoyo' ? .45 : .15;
        d.ag += (ag - d.ag) * Math.min(1, dl * 14);
        d.cu.position.y = Math.abs(Math.sin(d.f)) * .07 * k * (1 - d.ag) + y; d.cu.rotation.set(rx + Math.sin(d.f) * .08 * k, 0, rz); d.cu.scale.set(DS * (1 - .1 * st) * (1 + .16 * d.ag), DS * (1 - .07 * st) * (1 - .48 * d.ag), DS * (1 + .28 * st) * (1 + .1 * d.ag));
        d.orejas.forEach((o, i) => { const s = i ? -1 : 1; o.rotation.z = s * (.25 + .4 * k + Math.sin(d.f * 2 + i) * .22 * k); o.rotation.x = -.6 * Math.max(k, d.st); });
        d.cola.rotation.set(-.2 + Math.sin(tv * 5) * .1, cola, 0); d.cab.rotation.set(cabX, cabY, 0); d.len.visible = k > .3 || rem || fase === 'intro' || fase === 'cuenta';
        d.raiz.position.set(x, 0, z); d.raiz.rotation.y = d.yaw;
        if (fase !== 'juego') return;
        if (p.car > 0 && Math.random() < .9) ch.emite(x, .3, z, PELO); else if (sp > 3.2 && Math.random() < dl * 5) ch.emite(x, .2, z, PELO);
        if (p.turbo > 0 && Math.random() < .6) ch.emite(x + (Math.random() - .5) * .4, .5, z + (Math.random() - .5) * .4, BRILLO);
        const q = enPasadizo(p); if (q && q.v === 'hoyo' && Math.random() < .5) ch.emite(x, .75, z, HOJA);
      }

      /* ---------- los cazadores: corren, se lanzan de panza, quedan tirados y se paran ---------- */
      function animaCazador(p, dl, ex) {
        const o = PV[p.i], x = p.x + p.vx * ex, z = p.z + p.vz * ex, sp = Math.hypot(p.vx, p.vz), rem = fase === 'remate' && tRem > .6, jg = fase === 'juego';
        o.g.position.set(x, 0, z);
        const hacia = p.est === 'lanza' || p.est === 'suelo' || p.est === 'levanta' ? p.mira : sp > .9 ? Math.atan2(p.vx, p.vz) : Math.atan2(B.x - p.x, B.z - p.z);
        o.yaw += angdif(o.yaw, hacia) * Math.min(1, dl * (p.est === 'lanza' ? 30 : 14)); o.giro.rotation.y = o.yaw;
        o.vs += (-210 * o.s - 15 * o.vs) * dl; o.s = clamp(o.s + o.vs * dl, -.4, .4);
        let inc = 0, alza = 0, modo = false, cara = 'feliz', brazos = 0;
        if (p.est === 'lanza') { const u = clamp(1 - p.tE / BAL.lanT, 0, 1); inc = 1.32; alza = .12 + Math.sin(u * PI) * .4 + bajo(p.x, p.z) * .85; modo = 'empuja'; cara = 'enojo'; brazos = 1; }
        else if (p.est === 'suelo') { inc = 1.5; alza = .03; modo = 'empuja'; cara = p.dL < 1.3 ? 'triste' : 'wow'; brazos = 1; }
        else if (p.est === 'levanta') { const u = clamp(1 - p.tE / BAL.lanL, 0, 1); inc = 1.5 * (1 - u) * (1 - u); cara = 'normal'; brazos = 1 - u; }
        else if (p.est === 'tira') cara = 'guiño';
        else if (rem) { if (atrapo) { modo = 'festeja'; cara = 'risa'; } else { modo = 'triste'; cara = 'triste'; } }
        else if (fase === 'cuenta' || fase === 'intro' || (jg && t < BAL.espera)) cara = 'enojo';
        else if (sp > 3.2) { modo = 'corre'; cara = Math.hypot(B.x - p.x, B.z - p.z) < 2.8 ? 'enojo' : 'feliz'; } else if (sp > .5) modo = true;
        o.inc += (inc - o.inc) * Math.min(1, dl * (inc > o.inc ? 24 : 12)); o.alza += (alza - o.alza) * Math.min(1, dl * 18);
        o.porta.rotation.x = o.inc; o.porta.position.set(0, o.alza, -o.alto * .42 * Math.sin(o.inc)); o.porta.scale.set(1 - o.s * .5, 1 + o.s, 1 - o.s * .5);
        o.fig.anim(tv + p.i * .37, modo); gesto(o, cara);
        const f = o.fig.fig;
        if (f && f.arms) {
          if (brazos > 0) { const a = -1.38 - 1.6 * brazos; f.arms[0].rotation.x = a; f.arms[1].rotation.x = a; f.arms[0].rotation.z = -.14; f.arms[1].rotation.z = .14; }
          if (p.est === 'tira') f.arms[1].rotation.x = -2.7 + clamp(1 - p.tE / .3, 0, 1) * 2.3;
          else if (PR.est === 2 && PR.quien === p) f.arms[1].rotation.x = -2.5;
        }
        if (jg && p.est === 'suelo' && sp > 1 && Math.random() < .5) ch.emite(x + p.lx * .5, .1, z + p.lz * .5, POLVO);
      }

      /* ---------- el premio: en el pasto (brilla), en la mano, volando (con su aviso en el piso) ---------- */
      function premioVista(dl) {
        if (!PR.est || fase === 'remate') { hueso.visible = false; return; }
        hueso.visible = true; let x = PR.x, y = .3, z = PR.z;
        if (PR.est === 1 || PR.est === 4) { y = .32 + Math.sin(tv * 4) * .06; hueso.rotation.set(.25, tv * 2.2, 0); marca(x, z, .8, 1, 0, PR.est === 4 ? .6 : 1, CPRE, YD + .012, 0); if (Math.random() < dl * 7) ch.emite(x + (Math.random() - .5) * .5, .45, z + (Math.random() - .5) * .5, BRILLO); }
        else if (PR.est === 2) { const q = PR.quien, o = PV[q.i], s = Math.sin(o.yaw), c = Math.cos(o.yaw); x = q.x - c * .28 + s * .12; z = q.z + s * .28 + c * .12; y = o.alto * 1.12; hueso.rotation.set(0, o.yaw, .5); }
        else if (PR.est === 3) { const u = Math.min(1, PR.tv / PRE_V); y = (1 - u) * 1.6 + Math.sin(u * PI) * 2.2 + .3 * u; hueso.rotation.set(tv * 12, tv * 3, 0); marca(PR.x1, PR.z1, BAL.preD, 0, u, 1, CPRE, YD + .014); }
        hueso.position.set(x, y, z);
      }

      /* ---------- Frida y las palomas ---------- */
      function animaFrida(dl) {
        const fr = frida; let meta = clamp(B.x * .85, -CX + .8, CX - .8); if (fase === 'intro' || fase === 'cuenta') meta = 5.5;
        const v = clamp((meta - fr.x) * 2.6, -5.2, 5.2), sp = Math.abs(v), k = clamp(sp / 4, 0, 1); fr.x += v * dl;
        fr.yaw += angdif(fr.yaw, sp > .6 ? (v > 0 ? PI / 2 : -PI / 2) : PI) * Math.min(1, dl * 7);
        fr.f += dl * (4 + sp * 3.2); const s = Math.sin(fr.f) * .7 * k; fr.patas[0].rotation.x = s; fr.patas[3].rotation.x = s; fr.patas[1].rotation.x = -s; fr.patas[2].rotation.x = -s;
        fr.vy -= 16 * dl; fr.salto = Math.max(0, fr.salto + fr.vy * dl); if (fr.salto <= 0) fr.vy = Math.max(0, fr.vy);
        fr.ladra = Math.max(0, fr.ladra - dl); fr.aull = Math.max(0, fr.aull - dl);
        fr.cab.rotation.x = fr.aull > 0 ? -.85 : -fr.ladra * .7 + Math.sin(fr.f * 2) * .05 * k;
        fr.cola.rotation.z = Math.sin(tv * 13) * .55; fr.cola.rotation.x = -.45 + Math.sin(tv * 6.5) * .08;
        fr.g.position.set(fr.x, fr.salto, fr.z); fr.g.rotation.y = fr.yaw; fr.cu.position.y = Math.abs(Math.cos(fr.f)) * .03 * k;
        tLadra -= dl; if (fase === 'juego' && tLadra <= 0) { tLadra = 4 + Math.random() * 5; if (Math.hypot(B.x - fr.x, B.z - fr.z) < 7) ladra(false); }
      }
      const PLUMA = { n: 1, col: ['#b3bacb', '#ffffff'], vel: 1.5, arriba: 1.5, tam: .06, vida: .6, g: 2 };
      for (const q of PAL.slice(0, 3)) if (lugarPaloma(q)) { q.est = 1; q.y = 0; q.yaw = ra(0, TAU); q.g.visible = true; }
      function animaPalomas(dl) {
        for (const q of PAL) {
          if (q.est === 0) { q.t -= dl; if (q.t <= 0 && (fase === 'juego' || fase === 'intro')) { if (lugarPaloma(q)) { q.est = 3; q.y = 7; q.yaw = ra(0, TAU); q.g.visible = true; } else q.t = 1; } continue; }
          let ala = 0;
          if (q.est === 3) { q.y = Math.max(0, q.y - dl * 4); ala = Math.sin(tv * 30) * .9; if (q.y <= 0) { q.est = 1; q.t = ra(.5, 2); } }
          else if (q.est === 1) {
            q.t -= dl; if (q.t <= 0) { q.t = ra(.6, 2.2); q.yaw += ra(-1.2, 1.2); }
            q.pico = Math.max(0, Math.sin(tv * 7 + q.x * 3));
            for (const p of P) { const d = Math.hypot(p.x - q.x, p.z - q.z); if ((d < 2.2 && Math.hypot(p.vx, p.vz) > 1.5) || d < .9) { q.est = 2; const a = Math.atan2(q.x - p.x, q.z - p.z) + ra(-.5, .5); q.vx = Math.sin(a) * 4; q.vz = Math.cos(a) * 4; q.vy = 3.5; q.yaw = a; S.aleteo(); for (let i = 0; i < 4; i++) ch.emite(q.x, .3, q.z, PLUMA); break; } }
          } else if (q.est === 2) { q.vy += 3 * dl; q.x += q.vx * dl; q.y += q.vy * dl; q.z += q.vz * dl; ala = Math.sin(tv * 34); if (q.y > 10) { q.est = 0; q.t = ra(5, 10); q.g.visible = false; } }
          q.g.position.set(q.x, q.y, q.z); q.g.rotation.set(q.est === 1 ? q.pico * .35 : q.est === 2 ? -.3 : 0, q.yaw, 0); q.a1.rotation.z = ala; q.a2.rotation.z = -ala;
        }
      }

      /* ---------- el final: cada quien sobre una maceta volteada ---------- */
      function podio(ord) {
        pod = { g: new T.Group(), items: [], ancho: 0 }; esc.add(pod.g); pod.g.position.set(0, 0, CZ + 3.3);
        if (hud) hud.hidden = true; hudAb = 0; if (brillo) brillo.classList.remove('ab-on'); if (cartelE) { cartelE.remove(); cartelE = null; } if (conDom) X.dom.classList.add('ab-fin');
        P.forEach((p, i) => { pon(i, 0, 0, false); PV[i].g.visible = false; });
        hueso.visible = false; PAL.forEach(q => { q.g.visible = false; q.est = 0; q.t = 99; }); dec.count = 0; for (const f of flot) { f.sp.visible = false; f.v = 0; }
        const xs = [[-1.4, 1.4], [0, -2.7, 2.7], [-1.35, -4.05, 1.35, 4.05]][ord.length - 2] || [0], hs = [1.5, 1.08, .78, .58];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.4;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = hs[k], esP = P[pi].perro, pf = [[0, 0], [1.02, 0], [1.02, .14], [.96, .16], [.78, h - .02], [.74, h], [0, h]], rA = (y) => .96 + (.78 - .96) * (y - .16) / Math.max(.1, h - .18);
          const mac = new T.Mesh(new T.LatheGeometry(pf.map(q => new T.Vector2(q[0], q[1])), 32), new T.MeshStandardMaterial({ color: '#d0683f', roughness: .72, envMapIntensity: .4 })); mac.position.set(x, 0, 0); mac.castShadow = mac.receiveShadow = true; pod.g.add(mac);
          const y0 = .16 + (h - .18) * .42, y1 = .16 + (h - .18) * .72, ban = new T.Mesh(new T.CylinderGeometry(rA(y1) + .015, rA(y0) + .015, y1 - y0, 32, 1, true), new T.MeshStandardMaterial({ color: jug[pi].col, roughness: .4, envMapIntensity: .7, emissive: k ? '#000000' : '#5a3a00', emissiveIntensity: k ? 0 : .2 }));
          ban.position.set(x, (y0 + y1) / 2, 0); pod.g.add(ban);
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.25); o.fig.position.set(x - (esP ? .3 : 0), h, .05); o.fig.rotation.set(0, 0, 0); o.fig.visible = true; pod.g.add(o.fig);
          if (esP) { perro.raiz.removeFromParent(); perro.raiz.position.set(x + .42, h, .28); perro.raiz.rotation.set(0, -.35, 0); perro.raiz.visible = true; pod.g.add(perro.raiz); perro.cu.scale.setScalar(DS * 1.15); perro.cu.rotation.set(0, 0, 0); perro.cu.position.y = 0; }
          pod.items.push({ o, k, h, x, esP, ult: k === ord.length - 1 && ord.length > 2 });
        });
        frida.g.removeFromParent(); frida.g.position.set(-(pod.ancho + 1), 0, .5); frida.g.rotation.set(0, .5, 0); frida.salto = 0; pod.g.add(frida.g);
        pod.g.updateMatrixWorld(true);
        const fa = atrapo && PV[atrapo.i].fig.fig;
        if (fa && fa.head) {
          const hr = (fa.hr || .45) * 1.06, top = (PV[atrapo.i].fig.H || 1.8) - (fa.headY || 1.3) + .03, ps = [-.5, -.05, .45, .9].map(a => new T.Vector3(Math.sin(a) * hr, Math.cos(a) * top, .12 * hr));
          cal.seg.forEach((m, k) => { fa.head.add(m); m.position.copy(ps[k]); v4.subVectors(ps[k + 1], ps[k]); const L = v4.length(); m.quaternion.setFromUnitVectors(ABAJO, v4.normalize()); m.scale.set(1.2, L / .15, 1.2); m.visible = true; });
          cal.enCabeza = true;
        }
        for (let k = 1; k < 4; k++) cal.vel[k].set(0, 0, 0);
        son.notas([523, 659, 784, 1047], .13);
        co.az = 0; sac = 0; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360); co.az = 0; co.z = CZ + 3.3;
        if (asp <= 1.25) { const fr = Math.min(.46, (pod.items.length * 48 + 174) / Hh); co.x = 0; co.d = Math.max(10.5, (pod.ancho + .5) / (tf * asp)); co.y = Math.max(.5, co.d * tf * (.9 - 2 * fr)); co.el = Math.asin(clamp((2.6 - co.y) / co.d, -.2, .4)); pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.d = Math.max(10.5, (pod.ancho + .9) / (tf * asp * f)); co.x = (1 - f) * co.d * tf * asp; co.y = 2.75; co.el = -.03; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 14, 8.5, CZ + 3.3 + (Math.random() - .5) * 4, CONF); }
        for (const it of pod.items) {
          const o = it.o;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else { o.fig.anim(tv + it.k, false); gesto(o, it.k === 1 ? 'feliz' : 'normal'); }
          if (it.esP) {   // Baileys junto a su persona: brinca con el calcetín si ganó; si no, sentadita y moviendo la cola igual
            const d = perro, gano = it.k === 0;
            d.cu.position.y = gano ? Math.abs(Math.sin(tv * 6)) * .28 : 0; d.cu.rotation.set(gano ? 0 : -.32, 0, 0); d.cab.rotation.set(gano ? 0 : .25, Math.sin(tv * (gano ? 12 : 2)) * (gano ? .4 : .2), 0);
            d.cola.rotation.set(-.2, Math.sin(tv * 20) * .8, 0); d.patas.forEach((q, i) => { q.rotation.x = gano ? Math.sin(tv * 12 + i) * .3 : (i < 2 ? 0 : -1.2); }); d.len.visible = true;
          }
        }
        frida.cola.rotation.z = Math.sin(tv * 13) * .55; frida.cab.rotation.x = Math.sin(tv * 2) * .1;
        calcetin(dt); encPodio();
      }

      return {
        cuadro, podio, roles,
        tam(w, h) {
          W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); mideHud();
          const e = X.dom.querySelector('.mn-emb'); tocaBajo = e && e.offsetParent ? 40 : 0; mide();
          if (pod) encPodio(); else { camara(0); Object.assign(co, mt); pose(); }
        },
        muestraHud() { armaHud(); if (hud) { hud.hidden = false; mideHud(); } },
        cuenta() { tCuenta = tv; },
        arranca() { if (conDom) ui.aviso('¡Corre, Baileys!', B.j.col, 1500); ladra(true); onda(B.x, B.z, 1.6, '#ffffff', .5); },
        carrera(p) { perro.vs += 4; S.carrera(p.hum); ch.emite(p.x, .3, p.z, { n: 10, col: ['#ffffff', '#f4efe6'], vel: 2.2, arriba: 1.2, tam: .13, vida: .4 }); onda(p.x, p.z, 1.3, '#ffffff', .35); },
        lanza(p) { PV[p.i].vs -= 2.5; S.lanza(p.hum); },
        cae(p) { PV[p.i].vs += 3; S.cae(); for (let i = 0; i < 8; i++) ch.emite(p.x + p.lx * .5, .15, p.z + p.lz * .5, POLVO); onda(p.x + p.lx * .4, p.z + p.lz * .4, 1.2, '#e8dcc4', .35); },
        casi(p, d) { if (tCasi > 0 || d > 1.1) return; tCasi = 2.2; frena = .6; sac = Math.max(sac, .3); flota(B.x, 2, B.z, '¡Casi!', '#ffd23f', 1.1); S.casi(); ladra(true); },
        choque(a, b) { if (tv < tChoque || Math.hypot(a.vx - b.vx, a.vz - b.vz) < 4) return; tChoque = tv + 1; S.choque(); PV[a.i].vs -= 2; PV[b.i].vs -= 2; ch.emite((a.x + b.x) / 2, 1.3, (a.z + b.z) / 2, { n: 8, col: ['#ffffff', '#ffe27a'], vel: 3, arriba: 2.5, tam: .1, vida: .35 }); },
        premio() { if (conDom) ui.aviso('¡Salió un premio!', '#c98042', 1500); S.premio(); onda(PR.x, PR.z, 1.6, '#ffd23f', .5); for (let i = 0; i < 10; i++) ch.emite(PR.x, .6, PR.z, BRILLO); },
        premioSeVa() { ch.emite(PR.x, .4, PR.z, { n: 10, col: ['#e0a25e', '#ffffff'], vel: 1.6, arriba: 1.6, tam: .09, vida: .4 }); S.plop(); },
        agarra(p) { if (conDom) ui.aviso('¡' + p.j.n + ' agarró el premio!', p.j.col, 1300); son.notas([660, 990], .06, 'triangle', .06); },
        tira() { S.tira(); },
        tentada(b) { flota(b.x, 1.95, b.z, '¡Mmm!', '#ff8fb1', .9, b); son.notas([523, 659, 784], .07, 'sine', .07); },
        cayoPremio() { S.plop(); onda(PR.x, PR.z, 1, '#ffb347', .3); },
        come(b) { S.crunch(); for (let i = 0; i < 8; i++) ch.emite(b.x, .35, b.z, MIGA); },
        comio(b) { flota(b.x, 1.95, b.z, '¡Turbo!', '#7cf0ff', .9, b); son.notas([784, 1047, 1319], .06, 'triangle', .07); },
        termina(q) {
          sac = q ? 1 : .4; tFin = 0; if (brillo) brillo.classList.remove('ab-on'); if (reloj) reloj.classList.remove('ab-ult');
          if (q) {
            cartel('¡Atrapada!', 'ab-oro'); S.atrapa(); ch.emite(B.x, .5, B.z, { n: 36, col: ['#ffffff', '#f4efe6', '#ffd6e4'], vel: 4, arriba: 3.2, tam: .16, vida: .9, g: 2.5 }); onda(B.x, B.z, 2.6, q.j.col, .6); onda(B.x, B.z, 1.4, '#ffffff', .45);
            { const dx = B.x - q.x, dz = B.z - q.z, m = Math.hypot(dx, dz) || 1; perro.kx = dx / m; perro.kz = dz / m; }
            ancla(v3); cal.x0 = v3.x; cal.y0 = v3.y; cal.z0 = v3.z; cal.quien = q; cal.suelto = .001; frida.vy = 3.2; frida.ladra = 0; ladra(true);
          } else { if (relojN) relojN.textContent = '0'; cartel('¡Se escapó!'); S.escapa(); frida.aull = 1.8; S.aulla(); }
        },
        cierra() {
          ch.cierra(); texs.forEach(x => x.dispose()); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose()); esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc);
          if (conDom) { [hud, brillo, cartelE].forEach(e => e && e.remove()); botones.forEach(o => { const ic = o.b.querySelector('b'); if (ic) ic.remove(); o.b.style.removeProperty('--k'); o.b.classList.remove('ab-carga'); }); X.dom.classList.remove('ab-raiz', 'ab-fin'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista(); V.roles();
      if (!X.demo) {
        const humP = B.hum, accion = humP && C.some(p => p.hum) ? 'acción' : humP ? 'carrerita' : 'lanzarte';
        X.ui.intro({ titulo: 'Atrapa a Baileys', regla: '¡' + B.j.n + ' es Baileys y se robó un calcetín! Los demás tienen ' + DUR + ' segundos para atraparla: basta con tocarla.', accion,
          pista: 'Baileys gira más rápido, tiene carrerita y cabe por los hoyitos de los setos, el túnel y debajo de la banca. Los cazadores se lanzan de panza. Si sale un premio, agárralo.', espera: 4600 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); V.cuenta(); return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; V.arranca(); });
        const cj = X.dom.querySelector('.mn-caja'), rg = cj && cj.querySelector('.mn-regla');
        if (cj) cj.querySelectorAll('.mn-ctrl').forEach((f, i) => {
          const p = P[i], q = f.querySelector('.mn-quien'); if (!p || !q) return;
          MINI.el('span', 'ab-rol' + (p.perro ? ' ab-rp' : ''), p.perro ? 'Baileys' : 'Cazador', q);
          const qs = f.querySelectorAll('.mn-que'); if (qs.length > 1) qs[qs.length - 1].textContent = p.perro ? 'carrerita' : 'lanzarte';
        });
        if (rg) {
          const ley = MINI.el('div', 'ab-ley'); rg.after(ley);
          [['perro', 'Baileys', 'corre, esquiva y aguanta hasta el final'], ['mano', 'Cazadores', 'tócala o lánzate de panza para atraparla'], ['hueso', 'Premio', 'si se lo tiran cerca, Baileys va a comérselo']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
        }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; if (V) { V.cierra(); V = null; } },
      dev: {
        P, PR, M, NIV, AJ, BAL, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get perro() { return ip; }, get atrapo() { return atrapo ? atrapo.i : -1; },
        rol(k) { if (t === 0) { reparte(k); if (V) V.roles(); } return ip; },   // prueba: escoger quién es Baileys (antes del primer paso)
        salta(seg) { t = clamp(seg, 0, DUR - .05); sigPre = BAL.pre.filter(x => x <= t).length; },   // prueba: adelantar el reloj
        piloto(i, niv) { if (P[i]) { P[i].hum = niv == null; if (niv != null) P[i].niv = niv; } return P[i] && !P[i].hum; }   // prueba: una máquina maneja a la persona i
      }
    };
  }
})();
