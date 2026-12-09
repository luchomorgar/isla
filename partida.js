'use strict';
/* Las reglas del juego: turnos, casillas, estrellas, objetos y tienda, trampas y premios, desvíos, minijuegos,
   la máquina que juega sola, y las pantallas de inicio, pausa y final. El motor (mover, cámara, dados) está en juego.js. */
(() => {
  const { $, espera, aviso, carta } = HUD, E = HUD.E, PI = Math.PI, view = $('#view');
  const DEF = FIG.DEF, QUIEN = JG.QUIEN, SUBS = TABLERO.SUBS, ZONAS = TABLERO.ZONAS, TIPOS = TABLERO.TIPOS, figs = JG.figs, RET = JG.RET;
  const azar = n => Math.floor(Math.random() * n), elige = a => a[azar(a.length)], mon = n => n + (n === 1 ? ' moneda' : ' monedas');
  const son = k => { if (!E.turbo) SON.e(k); }; E.son = son;
  const LEMA = ['Arena, palmeras y olas traviesas', 'La eterna primavera', 'La ciudad en las nubes', 'Telarañas, lava y la cima'];
  const LARGO = {
    rapida: { n: 'Rápida', rondas: 16, estrella: 10, dados: 3, inicio: 14, vuela: [.5, 2], t: 'Tres dados por turno.' },
    normal: { n: 'Normal', rondas: 30, estrella: 32, dados: 2, t: 'Dos dados por turno.' },
    larga: { n: 'Larga', rondas: 40, estrella: 32, dados: 1, desvio: 2, t: 'Un dado por turno. Los premios de los desvíos pagan el doble.' }
  };
  // lo que se afina con las simulaciones (ISLA.reglas lo deja cambiar desde la consola)
  const REG = {
    inicio: 10,                                   // monedas al empezar
    premios: { 1: [10], 2: [10, 3], 3: [10, 5, 2], 4: [10, 6, 3, 1] },   // monedas del minijuego por lugar
    ventaja: ['dado', 'dos', 'uno'],              // lo que gana cada lugar del minijuego para su próximo turno
    consuelo: 1,                                  // quien va hasta atrás: cartas buenas y tienda más barata
    lejos: 1,                                     // la estrella vuela adelante de quienes todavía la necesitan (ver nuevoSitio)
    vuela: [1.2, 4.6],                            // …a esa distancia, en tiros promedio
    orden: 1,                                     // cada ronda empieza quien va más atrás
    ia: [2, 1],                                   // la máquina: cuánto le pesa alejarse de la estrella (si la necesita para la puerta / si no)
    tv: [3, 2.4],                                 // la máquina: cuántas monedas vale un turno (base + minijuegos)
    porMinis: { 1: 1.55, 2: 1, 3: .85, 0: .5 }    // el precio de la estrella según cada cuánto hay minijuego (los minijuegos son buena parte de las monedas)
  };
  const VENTAJA = { dado: { n: 'Dado extra', c: '+1 dado', d: 'tira un dado más' }, dos: { n: '+2 casillas', c: '+2', d: 'avanza 2 casillas más' }, uno: { n: '+1 casilla', c: '+1', d: 'avanza 1 casilla más' } };
  const OBJ = {
    botas: { n: 'Botas veloces', d: 'Avanzas 3 casillas más de lo que saques.', $: 3 },
    doble: { n: 'Dado doble', d: 'Tiras un dado más y se suman.', $: 5 },
    escudo: { n: 'Casco', d: 'Te salva de la próxima trampa o robo. Se usa solo.', $: 6 },
    trucado: { n: 'Dado a elección', d: 'Tú eliges el número, del 1 al 6.', $: 10 },
    pase: { n: 'Pase dorado', d: 'Tu próximo teleférico, vuelo o túnel sale gratis. Se usa solo.', $: 3 },
    cepo: { n: 'Cáscara de plátano', d: 'La dejas en tu casilla: el primer rival que caiga ahí resbala y te paga 6 monedas.', $: 4 },
    cambio: { n: 'Cambiazo', d: 'Cambias de lugar con otro jugador, si tienes las estrellas que pide su zona.', $: 8 }
  }, VENTA = ['botas', 'pase', 'cepo', 'doble', 'escudo', 'cambio', 'trucado'], MOCHILA = 3;
  const CLAVE = 'isla.partida.v4', CONF = 'isla.conf.v2', REC = 'isla.records.v1';
  const leer = k => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const conf = Object.assign({ e: {}, look: {}, largo: 'normal', minis: 2, mudo: false, musica: true, calidad: 'auto', dif: 1, rapido: false, equipos: false, tuto: 0 }, leer(CONF));
  QUIEN.forEach((q, i) => { if (!conf.e[q]) conf.e[q] = i < 2 ? 'persona' : 'maquina'; conf.look[q] = Object.assign(FIG.lookBase(q), conf.look[q]); });
  if (!LARGO[conf.largo]) conf.largo = 'normal';
  const icoC = {}, ico = (t, pide, sub) => { const k = t + (pide || '') + (sub || ''); return icoC[k] || (icoC[k] = TABLERO.icono(t, pide, sub).toDataURL()); };

  let J = null, L = LARGO.normal, W = null, N = null, truco = [], RUTAS = {};
  const esIA = p => p.tipo === 'maquina';
  const hayPersonas = () => J && J.jug.some(p => p.tipo === 'persona');
  // eventos de la isla, caminos cerrados y equipos
  const ev = id => !!(J && J.ev && J.ev.id === id);
  const cerrado = (a, b) => !!(J && J.cerrado && J.cerrado[a + '>' + b]);
  const rival = (p, q) => q !== p && !(J.equipos && q.eq === p.eq);
  const AZUL = () => (ev('alcista') ? 5 : 3) * (J.recta ? 2 : 1), ROJA = () => 3 * (J.recta ? 2 : 1);
  const precio = (id, p) => Math.max(1, OBJ[id].$ - (ev('feria') ? 2 : 0) - (p && esUltimo(p) ? 2 : 0)), cuestaEstrella = () => { const b = precioBase(); return b - (ev('rebaja') ? Math.round(b / 4) : 0); };
  const precioBase = (largo = J ? J.largo : conf.largo, mi = conf.minis) => Math.max(5, Math.round(LARGO[largo].estrella * (REG.porMinis[mi] != null ? REG.porMinis[mi] : 1)));
  const st = k => { if (J) (J.st = J.st || {})[k] = (J.st[k] | 0) + 1; };   // cuenta lo que pasa en la partida (para las pruebas)
  // estadística de la partida (para afinar reglas): por dónde se pasa, qué se elige en cada cruce y de dónde salen las monedas
  let motivo = 'otro';
  const mide = () => { if (J && !J.pasa && N) { J.pasa = new Array(N.length).fill(0); J.cae = new Array(N.length).fill(0); J.cruce = {}; J.flujo = {}; J.fotos = []; J.compras = []; } };
  // las reacciones de los muñecos (gestos.js): se piden y no se esperan, salvo cuando conviene
  const gesto = (p, tipo, extra) => { if (E.turbo || typeof GESTO === 'undefined' || !GESTO.reacciona) return Promise.resolve(); try { return Promise.resolve(GESTO.reacciona(figs[p.who], tipo, extra)).catch(() => {}); } catch (e) { return Promise.resolve(); } };

  /* ---------- la estrella viajera: una en la Playa, otra en el Valle y otra en la Altura ----------
     Flota sobre una casilla de su zona; al pasar por ahí se puede comprar. Cuando alguien la compra, vuela a otro lugar de la misma zona
     (los lugares posibles están repartidos por los lazos y por los desvíos: la Odisea, Querétaro, el Cristo, la mina, los aeropuertos…). */
  const ZDE = ['de la Playa', 'del Valle', 'de la Altura'];
  const spots = z => (W.tab.spots && W.tab.spots[z]) || [];
  const estrellaEn = id => J && J.est ? J.est.indexOf(id) : -1;   // de qué zona es la estrella que está en la casilla id (o -1)
  // al empezar, cada una en cualquier lugar de su zona (la de la Playa, a más de dos tiros de la salida, para que no la gane quien tira primero)
  const sitiosIniciales = (largo = 'normal') => { const am = LARGO[largo].dados * 3.5 + .4; return [0, 1, 2].map(z => { const l = spots(z).filter(id => z || dist(W.inicio, id) >= Math.max(9, 2.2 * am)); return elige(l.length ? l : spots(z)); }); };
  const pintaEstrellas = () => { if (E.turbo || !J || !J.est || !W.viajera) return; J.est.forEach((id, z) => W.viajera.pon(z, id)); };
  /* a dónde vuela: a otro lugar de su zona, al azar, pero de preferencia a uno que quede adelante (ni encima ni muy lejos) de quienes
     todavía la necesitan en esa zona; y si alguno va hasta atrás, un poco más cerca de él. Así nadie tiene que dar la vuelta entera por mala suerte. */
  function nuevoSitio(z) {
    const a = J.est[z], l = spots(z).filter(id => id !== a), nec = J.jug.filter(q => !q.gano && N[q.nodo].zona === z && puedeComprar(q, z));
    if (!REG.lejos || !nec.length) return elige(l);
    const u = nec.find(esUltimo), am = L.dados * 3.5 + .4, vu = L.vuela || REG.vuela, lo = Math.round(vu[0] * am), hi = Math.round(vu[1] * am);
    const w = l.map(id => { const d = nec.map(q => dist(q.nodo, id)), m = Math.min(...d); return m >= lo && m <= hi ? 1 + (u && dist(u.nodo, id) <= hi ? 1.5 : 0) : m > hi && m < 1e8 ? .15 : .03; });
    let r = Math.random() * w.reduce((x, y) => x + y, 0); for (let i = 0; i < l.length; i++) { r -= w[i]; if (r <= 0) return l[i]; } return l[0];
  }
  async function vuelaEstrella(z) {
    const a = N[J.est[z]], id = nuevoSitio(z), n = N[id]; J.est[z] = id; st('estrellaVuela');
    if (E.turbo) return;
    // la cámara se aleja de lado para ver todo el arco (del lado sur, que es el que mira hacia la montaña), y al final se acerca a donde se posó
    const f = figs[J.jug[J.turno].who], dx = n.x - a.x, dz = n.z - a.z, D = Math.hypot(dx, dz); let az = Math.atan2(dx, dz) + PI / 2; if (Math.cos(az) < 0) az += PI;
    J.vuela = z; pinta(); await espera(500);
    JG.vista('lugar', { x: (a.x + n.x) / 2, z: (a.z + n.z) / 2, dy: 5 + Math.min(12, (12 + D * .22) * .55), d: Math.max(32, D * 1.1 + 18), az, el: .36, giro: 0, foco: 200 }); await espera(900);
    const dur = W.viajera.vuela(z, id, Math.min(4.2, 2.6 + D / 70)); son('viaje');
    aviso(`¡La estrella ${ZDE[z]} se fue volando! Ahora está ${n.spot}.`, dur * 1000 + 2300); await espera(dur * 1000 + 200);
    J.vuela = null; JG.vista('lugar', { x: n.x, z: n.z, d: 15, az, el: .4, dy: 3, giro: .05, foco: 40 }); son('estrella'); pinta();
    await espera(1900); JG.vista('sigue', f);
  }
  // la cámara mira la estrella de cerca (al comprarla)
  const miraEstrella = (p, z) => { if (E.turbo) return; const n = N[J.est[z]], f = figs[p.who]; JG.vista('lugar', { x: n.x, z: n.z, d: 10.5, az: Math.atan2(f.position.x - n.x, f.position.z - n.z) + .5, el: .3, dy: 3.4, giro: .04, foco: 30 }); };
  // casillas hasta la estrella de su zona por el camino (sin cruzar puertas); 1e9 si no hay
  const aEstrella = (p, desde = p.nodo) => { const z = N[desde].zona; return z < 3 && J.est ? dist(desde, J.est[z]) : 1e9; };
  // en cada zona solo se le vende la estrella a quien todavía la necesita para la puerta de esa zona (1, 2 y 3 estrellas)
  const pideZ = z => { const g = N[W.puertas[z]]; return g ? g.pide : 3; };
  const puedeComprar = (p, z) => z < 3 && p.estrellas < pideZ(z);
  const quiereEstrella = (p, z = N[p.nodo].zona) => puedeComprar(p, z);
  const usaPase = p => { const i = p.objs.indexOf('pase'); if (i < 0) return false; p.objs.splice(i, 1); pinta(p); return true; };
  const nombresEq = e => { const l = J.jug.filter(p => p.eq === e).map(p => p.n); return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || ''; };

  /* ---------- lo que se ve ---------- */
  function pinta(cambio) {
    if (E.turbo || !J) return;
    $('#ronda').innerHTML = `Ronda <b>${J.ronda}</b> de ${L.rondas}${J.recta ? '<i>×2</i>' : ''}`; $('#ronda').classList.toggle('recta', !!J.recta);
    HUD.evento(J.ev ? { n: EVENTOS[J.ev.id].n, r: J.ev.hasta - J.ronda + 1, id: J.ev.id } : null);
    $('#jug').innerHTML = J.jug.map((p, i) => `<div class="pj${i === J.turno ? ' act' : ''}${p.pierde ? ' zz' : ''}${p === cambio ? ' pum' : ''}${J.equipos ? ' eq' + p.eq : ''}" style="--c:${DEF[p.who].col}"><img class="ret" src="${RET[p.who]}" alt=""><div class="dat"><b>${p.n}</b><span class="es">${'<u>★</u>'.repeat(p.estrellas)}${'★'.repeat(Math.max(0, 3 - p.estrellas))}</span></div>${p.ventaja && VENTAJA[p.ventaja] ? `<i class="ven" title="Ventaja del minijuego: ${VENTAJA[p.ventaja].d}">${VENTAJA[p.ventaja].c}</i>` : ''}<div class="ob">${p.objs.map(o => `<img src="${HUD.icoObj(o)}" alt="${OBJ[o].n}" title="${OBJ[o].n}">`).join('')}</div><div class="mo">${p.monedas}</div></div>`).join('');
    // dónde está la estrella de la zona de quien juega
    const a = J.jug[J.turno], z = a ? N[a.nodo].zona : 3, ch = chipEstrella();
    if (a && z < 3 && J.est && N[J.est[z]]) {
      const id = J.est[z], d = dist(a.nodo, id);
      ch.innerHTML = J.vuela === z ? `<b>★</b> La estrella ${ZDE[z]}<em>va volando…</em>` : `<b>★</b> La estrella ${ZDE[z]}<em>está ${N[id].spot}</em>${!puedeComprar(a, z) ? `<span>${a.n} ya tiene la suya</span>` : d > 0 && d < 200 ? `<span>${a.n} está a ${d} ${d === 1 ? 'casilla' : 'casillas'}</span>` : ''}`; ch.hidden = false;
    }
    else ch.hidden = true;
    mapita();
  }
  let chEst = null;
  const chipEstrella = () => { if (!chEst) { chEst = HUD.el('div', 'f'); chEst.id = 'estrellaTxt'; chEst.hidden = true; $('#evento').after(chEst); } return chEst; };
  const estrellasMapa = () => J && J.est && W.viajera ? J.est.map((id, z) => { const q = W.viajera.pos(z) || N[id]; return { x: q.x, z: q.z, col: '#f2a20c', letra: '★' }; }) : [];
  const mapita = () => { if (J && !E.turbo && !EXPLORA.abierto) HUD.mapaPinta([...estrellasMapa(), ...J.jug.map((p, i) => { const f = figs[p.who]; return { x: f.position.x, z: f.position.z, col: DEF[p.who].col, letra: p.n[0], act: i === J.turno }; })]); };
  let mapT = 0; JG.cadaCuadro(t => { if (t - mapT > .25) { mapT = t; mapita(); } });
  const cara = (p, g, ms = 1400) => { if (E.turbo) return; const f = figs[p.who]; f.gesto(g); clearTimeout(f.gt); f.gt = setTimeout(() => f.gesto('feliz'), ms / E.vel); };
  const pose = (p, m, ms = 1400) => { if (E.turbo) return; const f = figs[p.who]; f.modo = m; clearTimeout(f.mt); f.mt = setTimeout(() => { f.modo = null; }, ms / E.vel); };
  // espera a que termine una reacción grande (así el siguiente turno no la corta), con tope por si acaso
  let ultGesto = Promise.resolve();
  const esperaGesto = (g, min = 600, tope = 3000) => Promise.all([espera(min), Promise.race([g, espera(tope)])]);
  const SIN_GESTO = new Set(['robo', 'duelo', 'trading', 'estrella', 'tienda', 'viaje', 'cascara', 'mini', 'cine']);   // esos tienen su propia reacción
  function paga(p, n, callado) {
    const antes = p.monedas; p.monedas = Math.max(0, p.monedas + n); const d = p.monedas - antes;
    if (d > 0) p.ganado = (p.ganado | 0) + d;
    if (d && J && J.flujo) J.flujo[motivo] = (J.flujo[motivo] || 0) + d;
    if (d && !SIN_GESTO.has(motivo)) ultGesto = gesto(p, d > 0 ? 'gana' : 'pierde', { n: Math.abs(d) });
    if (d) { HUD.flota(figs[p.who], (d > 0 ? '+' : '−') + Math.abs(d), d > 0 ? 'mas' : 'menos'); if (!callado) son(d > 0 ? 'moneda' : 'malo'); cara(p, d > 0 ? 'feliz' : 'triste'); }
    pinta(p); return d;
  }
  const todos = n => J.jug.forEach((p, i) => paga(p, n, i > 0));
  const ultimo = () => [...J.jug].sort((a, b) => N[a.nodo].rango - N[b.nodo].rango || a.estrellas - b.estrellas || a.monedas - b.monedas)[0];
  // quien va hasta atrás (si no van todos parejos): le tocan cartas buenas y la tienda le cobra 2 monedas menos
  const esUltimo = p => { if (!J || J.jug.length < 2) return false; const u = ultimo(); return u === p && J.jug.some(q => q !== p && (N[q.nodo].rango !== N[p.nodo].rango || q.estrellas !== p.estrellas)); };
  // qué tan adelante va alguien (para que la máquina sepa a quién molestar)
  const adelante = q => N[q.nodo].rango + q.estrellas * 60 + q.monedas * .4 + (q.gano ? 1e4 : 0);
  const acomoda = (id, salvo) => { if (!E.turbo) JG.acomoda(N[id], J.jug.filter(p => p.nodo === id && p !== salvo).map(p => figs[p.who])); };
  const efecto = (nombre, n) => { if (E.turbo) return 0; const f = W.efectos[nombre]; if (!f) return 0; try { return +f(n) || 0; } catch (e) { console.error('efecto ' + nombre, e); return 0; } };
  const musica = z => { if (!E.turbo) SON.musica(z); };
  async function festejo(p, txt, ms = 1700, g = 'wow') { const f = figs[p.who]; cara(p, g, ms + 300); pose(p, 'festeja', ms); JG.vista('frente', f); await aviso(txt, ms); JG.vista('sigue', f); }

  /* ---------- moverse ---------- */
  async function viaje(p, to, h = 9, dur = 1.5) { const a = p.nodo, f = figs[p.who]; son('viaje'); acomoda(a, p); if (!E.turbo) await JG.salta(f, N[to], dur, h); p.nodo = to; acomoda(to); }
  async function atras(p, k, modo) {
    acomoda(p.nodo, p); const f = figs[p.who];
    for (let i = 0; i < k; i++) { const b = N[p.nodo], pv = b.prev; if (pv < 0 || b.tipo === 'puerta' || b.tipo === 'salida') break; if (!E.turbo) await JG.camina(f, N[pv], b, { atras: 1, modo: modo || 'cae', vel: 13 }); son('paso'); p.nodo = pv; }
    acomoda(p.nodo);
  }
  // cuántas casillas hay de a hasta b, sin cruzar puertas
  function dist(a, b) {
    const q = [[a, 0]], vis = new Set([a]);
    while (q.length) { const [id, d] = q.shift(); if (id === b) return d; for (const nx of N[id].next) if (!vis.has(nx) && N[nx].tipo !== 'puerta') { vis.add(nx); q.push([nx, d + 1]); } }
    return 1e9;
  }
  // ¿le conviene a la máquina brincar a `dest`? (le acerca a la estrella viajera que le falta, o a la puerta); k = pasos que le quedaban y pierde al brincar
  function conviene(p, dest, k = 0) {
    const z = N[p.nodo].zona, g = N[W.puertas[z]]; if (!g) return false;
    const objs = p.estrellas < g.pide && J.est && z < 3 ? [J.est[z]] : N.filter(n => n.next.includes(g.id)).map(n => n.id); if (!objs.length) return false;
    const d = id => Math.min(...objs.map(o => dist(id, o)));
    return d(dest) + 1 < d(p.nodo) - k;
  }
  /* ---------- cómo piensa la máquina en un cruce ----------
     Cada camino vale lo que se espera ganar en sus casillas menos el tiempo que cuesta recorrerlo (hasta donde se junta con el otro),
     más lo que le acerque a la estrella viajera si le hace falta. Quien anda corto de monedas valora más las casillas ricas;
     quien ya tiene sus estrellas tiene prisa. Cada máquina tiene su carácter (más o menos prisa) y en "fáciles" se equivoca más. */
  const VPREMIO = { tesoro: 12, quincena: 8, caballo: 6, maleta: 9, ofrenda: 10, veta: 12, mirador: 8 }, VPASA = { tesoro: 12, caballo: 5, maleta: 4, ofrenda: 10, veta: 12, mirador: 5 };
  const VLUGAR = { farmacia: 4, gorditas: 7, cine: 2, juegos: 3, levelup: 5, bolsa: 0, karaoke: 7 };
  const VTRAMPA = { ola: -6, derrumbe: -7, bloqueo: -8, telarana: -8, ciclope: -6, videollamada: -4, lava: -14 };
  function valorCasilla(n, p) {
    if (estrellaEn(n.id) >= 0) return 0;
    const t = n.tipo; let v = 0;
    if (t === 'azul') v = AZUL(); else if (t === 'roja') v = -ROJA(); else if (t === 'sorpresa') v = 1.5; else if (t === 'robo') v = 4; else if (t === 'duelo') v = .5; else if (t === 'tienda') v = 1;
    else if (t === 'premio') v = (VPREMIO[n.sub] || 6) * (DESVIO.has(n.id) ? xDesvio() : 1); else if (t === 'lugar') v = VLUGAR[n.sub] || 2;
    else if (t === 'trampa') v = p.objs.includes('escudo') ? 0 : n.sub === 'trading' ? -Math.ceil(p.monedas / 2) : (VTRAMPA[n.sub] || -6);
    if (J.cepos && J.cepos[n.id] && J.cepos[n.id] !== p.who) v -= 5;
    return v;
  }
  const avanceMedio = () => L.dados * 3.5 + .4, turnoVale = () => REG.tv[0] + (conf.minis ? REG.tv[1] / conf.minis : 0);
  function utilidad(p, a, o, ops) {
    const g = N[W.puertas[a.zona]], falta = !!g && p.estrellas < g.pide, c = cuestaEstrella();
    const urg = (falta ? (p.monedas < c ? .6 : 1) : a.zona === 3 ? 2.8 : 1.4) * (p.ia ? p.ia.prisa : 1), paso = turnoVale() / avanceMedio() * urg;
    let v = o.pasos.reduce((s, id) => s + (cobraAlPasar(N[id]) ? (VPASA[N[id].sub] || 5) * xDesvio() + (valorCasilla(N[id], p) - (VPASA[N[id].sub] || 5) * xDesvio()) / avanceMedio() : valorCasilla(N[id], p) / avanceMedio()), 0) - o.largo * paso;
    // el avión de la Playa: con 2 estrellas y para el boleto, se salta todo el Valle
    if (o.pasos.some(id => N[id].tipo === 'vuelo' && N[N[id].otro].zona > a.zona) && p.estrellas >= pideZ(0) && (p.monedas >= 6 + cuestaEstrella() || p.objs.includes('pase'))) v += 22 * paso;
    if (quiereEstrella(p) && a.zona < 3 && J.est) {
      const sE = J.est[a.zona], d = id => 1 + dist(id, sE), dm = Math.min(...ops.map(x => d(x.id)));
      if (dm < 1e8) v -= Math.min(60, d(o.id) - dm) * paso * (falta ? REG.ia[0] : REG.ia[1]);
    }
    return v;
  }
  function iaCruce(p, ops, a) {
    const u = ops.map(o => utilidad(p, a, o, ops)), temp = [4, 2.2, 1.1][conf.dif] || 2.2, mx = Math.max(...u), w = u.map(x => Math.exp((x - mx) / temp));
    let r = Math.random() * w.reduce((x, y) => x + y, 0); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return ops[i].id; } return ops[0].id;
  }
  // los cruces del tablero: para cada opción, las casillas que recorre hasta juntarse con la otra
  let CRUCES = {};
  function armaCruces() {
    CRUCES = {};
    const bfs = s => { const d = new Map([[s, 0]]), pa = new Map(), q = [s]; while (q.length) { const u = q.shift(); for (const v of N[u].next) if (!d.has(v) && N[v].tipo !== 'puerta') { d.set(v, d.get(u) + 1); pa.set(v, u); q.push(v); } } return { d, pa }; };
    N.forEach(a => {
      const op = a.next.filter(id => N[id].tipo !== 'puerta'); if (op.length < 2) return;
      const b = op.map(bfs); let m = -1, mejor = 1e9;
      b[0].d.forEach((v, id) => { if (b[1].d.has(id)) { const s = Math.max(v, b[1].d.get(id)) * 100 + v + b[1].d.get(id); if (s < mejor) { mejor = s; m = id; } } });
      if (m < 0) return;
      CRUCES[a.id] = { junta: m, op: op.map((s, i) => { const l = []; for (let u = m; u !== s && u != null; u = b[i].pa.get(u)) l.unshift(u); l.unshift(s); l.pop(); return { id: s, pasos: l, largo: l.length + 1 }; }) };
    });
  }
  // por dónde sigue desde la casilla a (y lo apunta para la estadística)
  async function elegir(p, a) {
    const to = await elegir0(p, a);
    if (J.cruce && a.next.length > 1 && to != null) {
      const c = J.cruce[a.id] || (J.cruce[a.id] = {}); c[to] = (c[to] | 0) + 1;
      // aparte, los cruces donde la estrella (que le sirva) no está en ninguno de los dos caminos
      const cr = CRUCES[a.id], sE = J.est && a.zona < 3 && quiereEstrella(p, a.zona) ? J.est[a.zona] : -1;
      if (cr && !cr.op.some(o => o.id === sE || o.pasos.includes(sE))) { const l = (J.cruceL = J.cruceL || {})[a.id] || (J.cruceL[a.id] = {}); l[to] = (l[to] | 0) + 1; }
    }
    if (to != null && CRUCES[a.id] && to !== a.next[0] && N[to].tipo !== 'puerta') p.desvios = (p.desvios | 0) + 1;
    return to;
  }
  async function elegir0(p, a) {
    const nx = a.next.filter(id => !cerrado(a.id, id));
    if (nx.length < 2) { if (nx.length < a.next.length && !esIA(p)) aviso('El desvío está cerrado: ' + EVENTOS[J.ev.id].n.toLowerCase() + '.', 1000); return nx[0]; }
    const gid = nx.find(id => N[id].tipo === 'puerta');
    if (gid != null) {
      const g = N[gid], otro = nx.find(id => id !== gid);
      if (p.estrellas >= g.pide) { if (esIA(p) || !(await carta({ img: ico('puerta', g.pide), titulo: `Puerta a ${ZONAS[g.zona]}`, texto: `Ya tienes ${g.pide === 1 ? 'la estrella' : 'las ' + g.pide + ' estrellas'} que pide. ¿Subes?`, bot: ['Subir', 'Quedarme aquí'] }))) return gid; }
      else { st('vueltaSinEstrella' + a.zona); aviso(`La puerta a ${ZONAS[g.zona]} pide ${g.pide} ★. ${p.n} tiene ${p.estrellas}.`, 1100); }
      return otro;
    }
    const cr = CRUCES[a.id], ops = nx.map(id => (cr && cr.op.find(o => o.id === id)) || { id, pasos: [id], largo: 1 });
    if (esIA(p)) return iaCruce(p, ops, a);
    const sE = a.zona < 3 && J.est ? J.est[a.zona] : -1;
    const i = await carta({ titulo: '¿Por dónde vas?', ancha: 1, bot: ops.map(o => {
      const r = RUTAS[o.id] || { t: 'Seguir derecho', sub: `El camino de siempre por ${ZONAS[a.zona]}.`, img: ico('azul') }, de = sE >= 0 ? 1 + dist(o.id, sE) : 1e9;
      return { t: r.t, img: r.img, sub: (cr ? `<b>${o.largo} casillas.</b> ` : '') + r.sub.replace(/\{(\d+)\}/g, (_, v) => Math.round(v * xDesvio())) + (de < 80 ? ` <b class="rumbo">★ Por aquí la estrella está a ${de} ${de === 1 ? 'casilla' : 'casillas'}.</b>` : '') };
    }) });
    return nx[i];
  }
  // dónde caería si avanza k casillas por el camino de siempre (para que la máquina piense)
  function simula(p, k) {
    let id = p.nodo, estrella = false;
    for (let i = 0; i < k; i++) {
      const a = N[id], gid = a.next.find(x => N[x].tipo === 'puerta'); if (!a.next.length) break;
      id = gid != null && p.estrellas >= N[gid].pide ? gid : (a.next.find(x => x !== gid && !cerrado(a.id, x)) ?? a.next.find(x => x !== gid));
      if (estrellaEn(id) >= 0) estrella = true; if (N[id].tipo === 'cima') break;
    }
    return { n: N[id], estrella };
  }
  function valor(p, k) {
    const { n, estrella } = simula(p, k); let v = k * .4;
    if (n.tipo === 'cima') return 100;
    if (estrella && quiereEstrella(p) && p.monedas >= cuestaEstrella()) v += 12;   // (simula avisa si pasa por la estrella de su zona)
    return v + valorCasilla(n, p);
  }

  /* ---------- casillas ---------- */
  // pasar (o caer) por la casilla donde está la estrella viajera de la zona z
  async function ofreceEstrella(p, z) {
    const c = cuestaEstrella(); motivo = 'estrella';
    if (!puedeComprar(p, z)) { st('estrellaLlena'); if (!esIA(p)) await aviso(p.estrellas >= 3 ? `${p.n} ya tiene sus 3 estrellas.` : `${p.n} ya tiene ${pideZ(z) === 1 ? 'la estrella' : 'las ' + pideZ(z) + ' ★'} que pide la puerta ${ZDE[z]}. Esta estrella se queda para los demás.`, 1600); return; }
    if (p.monedas < c) { st('estrellaSinMonedas' + z); if (!esIA(p)) await aviso(`La estrella ${ZDE[z]} cuesta ${c} monedas. A ${p.n} le faltan ${c - p.monedas}.`, 1600); return; }
    miraEstrella(p, z); if (esIA(p)) await espera(900);
    if (!esIA(p) && await carta({ img: ico('estrella'), titulo: `La estrella ${ZDE[z]}`, texto: `¿La compras por ${c} monedas? Tienes ${p.monedas}.<br><small>Después volará a otro lugar ${ZDE[z]}.</small>`, bot: ['Comprar', 'No, gracias'] })) return;
    paga(p, -c, true); p.estrellas++; son('estrella'); if (J.compras) J.compras.push([J.ronda, p.asiento | 0, p.nodo]); HUD.flota(figs[p.who], '★', 'mas'); pinta(p);
    gesto(p, 'estrella'); await festejo(p, `${p.n} consigue su estrella número ${p.estrellas}.`, 1800);
    await vuelaEstrella(z);
  }
  function iaCompra(p) {
    const z = N[p.nodo].zona, g = N[W.puertas[z]], reserva = g && p.estrellas < g.pide ? cuestaEstrella() : 0, hay = p.monedas - reserva, tiene = o => p.objs.includes(o), pr = id => precio(id, p);
    if (hay >= pr('trucado') && !tiene('trucado') && Math.random() < .45) return 'trucado';
    if (hay >= pr('cambio') && !tiene('cambio') && J.jug.some(q => rival(p, q) && !q.gano && N[q.nodo].zona > z && N[q.nodo].zona <= p.estrellas) && Math.random() < .6) return 'cambio';
    if (hay >= pr('escudo') && !tiene('escudo') && z >= 2 && Math.random() < .7) return 'escudo';
    if (hay >= pr('doble') && Math.random() < .7) return 'doble';
    if (hay >= pr('cepo') && !tiene('cepo') && Math.random() < .35) return 'cepo';
    if (hay >= pr('pase') && !tiene('pase') && (z >= 2 || p.estrellas >= 2) && Math.random() < .4) return 'pase';
    if (hay >= pr('botas') && Math.random() < .6) return 'botas';
    return null;
  }
  async function tienda(p) {
    const n = N[p.nodo];
    if (p.objs.length >= MOCHILA) { if (!esIA(p)) await aviso(`La mochila de ${p.n} está llena (${MOCHILA} objetos).`, 1200); return; }
    const barato = Math.min(...VENTA.map(id => precio(id, p))), rebaja = esUltimo(p) && REG.consuelo;
    if (p.monedas < barato) { if (!esIA(p)) await aviso(`Tienda: lo más barato cuesta ${mon(barato)}.`, 1100); return; }
    let pick;
    if (esIA(p)) pick = iaCompra(p);
    else {
      const i = await carta({ img: ico('tienda'), titulo: ev('feria') ? 'Tienda · día de feria' : 'Tienda', texto: `Tienes <b>${p.monedas}</b> ${p.monedas === 1 ? 'moneda' : 'monedas'} y ${MOCHILA - p.objs.length} ${MOCHILA - p.objs.length === 1 ? 'lugar' : 'lugares'} en la mochila.${ev('feria') ? ' Hoy todo cuesta 2 monedas menos.' : ''}${rebaja ? ' Como vas hasta atrás, te hacen 2 monedas de descuento.' : ''}`, ancha: 1, doble: 1, bot: [...VENTA.map(id => ({ t: OBJ[id].n, sub: OBJ[id].d, img: HUD.icoObj(id), der: precio(id, p), dis: p.monedas < precio(id, p) })), 'No comprar'] });
      pick = VENTA[i];
    }
    if (!pick) return; motivo = 'tienda';
    efecto('tienda', n); paga(p, -precio(pick, p), true); p.objs.push(pick); son('compra'); pinta(p);
    await aviso(`${p.n} compra: ${OBJ[pick].n}.`, 1200);
  }
  async function regala(p, por) {
    if (p.objs.length >= MOCHILA) { paga(p, 6); return aviso(`${por} Como su mochila está llena, ${p.n} recibe 6 monedas.`, 1700); }
    const o = elige(['doble', 'doble', 'botas', 'botas', 'escudo', 'trucado', 'pase', 'cepo', 'cambio']); p.objs.push(o); son('objeto'); pinta(p); cara(p, 'wow');
    return aviso(`${por} ${p.n} recibe: ${OBJ[o].n}.`, 1700);
  }
  async function ofreceViaje(p, tele, alPasar = 0) {
    const n = N[p.nodo], pase = tele && p.objs.includes('pase'), cuesta = tele && !pase ? 3 : 0;
    if (ev('paro')) { if (!esIA(p) && !alPasar) await aviso(tele ? 'Hay paro: hoy el teleférico no funciona.' : 'Hay paro: hoy no pasan los trufis.', 1400); return false; }
    if (n.otro == null || p.monedas < cuesta) { if (tele && !esIA(p)) await aviso('El teleférico cuesta 3 monedas y no te alcanza.', 1300); return false; }
    let si;
    if (esIA(p)) si = conviene(p, n.otro, alPasar | 0) && (!tele || pase || p.monedas >= 3 + (p.estrellas < 3 ? Math.min(cuestaEstrella(), 6) : 0));
    else si = !(await carta(tele ? { img: ico('teleferico'), titulo: 'Estación del teleférico', texto: (pase ? 'Con tu Pase dorado cruzas gratis' : 'Por 3 monedas cruzas') + ' la ciudad por el aire hasta la otra estación. ¿Te subes?', bot: ['Subir', 'No'] }
      : { img: ico('trufi'), titulo: 'Parada de trufi', texto: 'El trufi te lleva gratis a la otra parada del valle. ¿Te subes?', bot: ['Subir', 'No'] }));
    if (!si) return false;
    motivo = 'viaje'; if (pase) usaPase(p); else if (cuesta) paga(p, -cuesta, true);
    efecto(tele ? 'teleferico' : 'trufi', n); aviso(tele ? `${p.n} cruza en teleférico.` : `${p.n} se sube al trufi.`, 1300);
    await viaje(p, n.otro, tele ? 11 : 6, tele ? 1.9 : 1.5); return true;
  }
  const quitaEscudo = p => { const i = p.objs.indexOf('escudo'); if (i < 0) return false; p.objs.splice(i, 1); pinta(p); return true; };
  async function robar(p) {
    const riv = J.jug.filter(q => rival(p, q) && q.monedas > 0).sort((a, b) => b.monedas - a.monedas);
    if (!riv.length) return aviso('Nadie tiene monedas. No hay nada que robar.', 1300);
    let v = riv[0];
    if (!esIA(p) && riv.length > 1) v = riv[await carta({ img: ico('robo'), titulo: 'Casilla de robo', texto: '¿A quién le quitas 4 monedas?', bot: riv.map(q => ({ t: q.n, sub: `Tiene ${mon(q.monedas)}${q.objs.includes('escudo') ? ' y un casco' : ''}.`, img: RET[q.who] })) })];
    efecto('robo', N[p.nodo]);
    if (quitaEscudo(v)) { son('toc'); cara(v, 'guiño', 1600); return aviso(`${p.n} quiso robarle a ${v.n}, pero su casco lo protege.`, 1700); }
    const n = Math.min(4, v.monedas); paga(v, -n, true); paga(p, n); cara(v, 'triste'); son('risa');
    // las monedas vuelan de quien pierde a quien roba
    const g = Promise.all([gesto(v, 'robado', { n, de: figs[p.who] }), gesto(p, 'roba', { n, de: figs[v.who] })]);
    await Promise.all([aviso(elige([`${p.n} le quita ${mon(n)} a ${v.n}.`, `${p.n} le quita ${mon(n)} a ${v.n}. Sin rencores.`, `${v.n} pierde ${mon(n)}. Se las llevó ${p.n}.`]), 1500), esperaGesto(g, 0)]);
  }
  const CARTAS = [
    { t: '¡Cayó la quincena!', x: 'Depósito recibido. Ganas 8 monedas.', f: p => paga(p, 8) },
    { t: 'Mercado alcista', x: 'Hoy todo sube. Todos ganan 3 monedas.', f: () => todos(3) },
    { mala: 1, t: 'Mercado bajista', x: 'Hoy todo baja. Todos pierden 3 monedas.', f: () => todos(-3) },
    { mala: 1, t: 'Auditoría', x: 'Encontraron algo raro en tus gastos. Pierdes 5 monedas.', f: p => paga(p, -5) },
    { t: 'Bono de productividad', x: 'Alguien sí trabajó este mes. Ganas 5 monedas.', f: p => paga(p, 5) },
    { t: 'Racha ganadora', x: 'Estás en racha. Tiras el dado otra vez.', f: p => { p.otra = 1; cara(p, 'wow'); } },
    { mala: 1, t: 'Se cayó el sistema', x: 'Hay que repetir el trámite. Retrocedes 3 casillas.', f: p => atras(p, 3, 'triste') },
    { t: 'Dividendos', x: 'Tus estrellas pagan: 3 monedas por cada estrella que tengas (y 1 de consuelo si no tienes).', f: p => paga(p, p.estrellas ? 3 * p.estrellas : 1) },
    { t: 'Aguinaldo adelantado', x: 'Quien va más atrás recibe 6 monedas.', f: () => paga(ultimo(), 6) },
    { t: 'Regalo de la casa', x: 'Te tocó un objeto gratis.', f: p => regala(p, '') },
    { t: 'Día de suerte', x: 'Encuentras una billetera con 6 monedas… y nadie la reclama.', f: p => paga(p, 6) },
    { t: 'Level Up', x: 'Arreglaste tu CV y te llamaron al día siguiente. Ganas 6 monedas.', f: p => paga(p, 6) },
    { t: 'Beca aprobada', x: 'Te aprobaron la beca. Ganas 7 monedas.', f: p => paga(p, 7) },
    { mala: 1, t: 'Noche de tacos', x: 'Hoy invitas tú: le das 2 monedas a cada jugador.', f: p => { J.jug.forEach(q => { if (q !== p) { const k = Math.min(2, p.monedas); if (k) { paga(p, -k, true); paga(q, k, true); } } }); } },
    { t: 'Tiramisú casero', x: 'Te quedó tan rico que te lo compran. Ganas 4 monedas.', f: p => paga(p, 4) },
    { mala: 1, t: 'Función en el Cine Norte', x: 'Palomitas grandes y una cola bien fría. Pierdes 3 monedas, pero sales feliz.', f: p => { paga(p, -3); cara(p, 'feliz', 1800); } },
    { mala: 1, t: 'Maratón de tu serie', x: 'Otra vez los seis amigos y el sofá naranja. Se te fue el día: tu siguiente dado solo saca 1, 2 o 3.', f: p => { p.lento = 1; } },
    { t: 'Noche de karaoke', x: 'Cantaste tan bien que te dejaron propina. Ganas 4 monedas.', f: p => paga(p, 4) },
    { t: 'Día de gimnasio', x: 'Saliste con toda la energía. Tiras el dado otra vez.', f: p => { p.otra = 1; cara(p, 'wow'); } },
    { mala: 1, t: 'Vuelo retrasado', x: 'Tu avión sale tarde. Retrocedes 2 casillas.', f: p => atras(p, 2, 'triste') },
    { t: 'Empieza con el porqué', x: 'Releíste tu libro favorito y lo ves todo claro. Te llevas un objeto.', f: p => regala(p, '') },
    { t: 'Tinto de verano', x: 'Una tarde tranquila en la terraza. Todos ganan 2 monedas.', f: () => todos(2) },
    { t: 'Caja de chocolates', x: 'Te regalaron chocolates y vendiste casi todos. Ganas 3 monedas.', f: p => paga(p, 3) },
    { t: 'Inversión a largo plazo', x: 'No vendiste en la caída y te fue bien: 2 monedas, más 2 por cada estrella que tengas.', f: p => paga(p, 2 + 2 * p.estrellas) },
    { mala: 1, t: 'Lasaña de domingo', x: 'Comiste de más. Pierdes 2 monedas en antiácidos.', f: p => paga(p, -2) },
    { t: 'Nevado de café', x: 'Con tanta azúcar vas volando. Tiras el dado otra vez.', f: p => { p.otra = 1; cara(p, 'wow'); } },
    { t: 'Paseo con Frida y Baileys', x: 'Las perritas encontraron algo enterrado: 5 monedas.', f: p => { paga(p, 5); son('ladra'); } },
    { t: 'Partido de pádel', x: 'Ganaste el partido y la apuesta: quien tiene más monedas te paga 3.', f: p => { const r = J.jug.filter(q => q !== p && q.monedas > 0).sort((a, b) => b.monedas - a.monedas)[0]; if (r) { const k = Math.min(3, r.monedas); paga(r, -k, true); paga(p, k); } } },
    { mala: 1, t: 'Maleta con sobrepeso', x: 'Empacaste de más para el viaje. Pagas 4 monedas.', f: p => paga(p, -4) }
  ];
  const TRAMPA = {
    ola: { x: p => `¡Ola gigante! Arrastra a ${p.n} 3 casillas atrás.`, f: p => atras(p, 3) },
    derrumbe: { x: p => `¡Derrumbe! ${p.n} retrocede 4 casillas.`, f: p => atras(p, 4) },
    bloqueo: { x: p => `Hay bloqueo en el camino. ${p.n} pierde su siguiente turno.`, f: p => { p.pierde = 1; }, pose: 'triste' },
    telarana: { x: p => `${p.n} quedó pegado en la telaraña y pierde su siguiente turno.`, f: p => { p.pierde = 1; } },
    ciclope: { x: p => `El cíclope cobra peaje: ${p.n} pierde 6 monedas.`, f: p => { paga(p, -6); } },
    videollamada: { x: p => `Videollamada sorpresa. ${p.n} va distraído: su siguiente dado solo saca 1, 2 o 3.`, f: p => { p.lento = 1; }, pose: 'triste' },
    trading: { x: p => `${p.n} se puso a hacer trading… y perdió la mitad de sus monedas.`, f: async p => { const k = Math.ceil(p.monedas / 2); motivo = 'trading'; paga(p, -k); son('trading'); await esperaGesto(gesto(p, 'trading', { n: k }), 0, 3600); }, pose: 'triste' },
    lava: { x: p => `¡Lava! ${p.n} regresa a la entrada del volcán.`, f: p => viaje(p, W.entradaVolcan, 9, 1.6) }
  };
  const PREMIO = {
    tesoro: { x: p => `¡Un tesoro! ${p.n} gana ${xd(12)} monedas.`, f: p => { paga(p, xd(12), true); son('monedas'); } },
    quincena: { x: p => `¡Cayó la quincena! ${p.n} cobra 8 monedas.`, f: p => { paga(p, 8, true); son('monedas'); } },
    caballo: { x: () => '', f: p => regala(p, 'El caballo de Troya traía un regalo.') },
    maleta: { x: (p, pasa) => pasa ? `${p.n} ve la maleta perdida y saca ${xd(4)} monedas. Si cae justo ahí, la abre completa.` : '', f: async (p, pasa) => { paga(p, xd(4), true); son('monedas'); if (!pasa) await regala(p, `¡Apareció la maleta perdida! Traía ${xd(4)} monedas y algo más.`); } },
    ofrenda: { x: p => `La ofrenda trae buena fortuna: ${p.n} gana ${xd(10)} monedas.`, f: p => { paga(p, xd(10), true); son('monedas'); } },
    veta: { x: p => `¡Una veta de plata! ${p.n} gana ${xd(12)} monedas.`, f: p => { paga(p, xd(12), true); son('monedas'); } },
    mirador: { x: (p, pasa) => `Desde el mirador se ve todo. ${p.n} gana ${xd(5)} monedas${pasa ? '' : ' y vuelve a tirar'}.`, f: (p, pasa) => { paga(p, xd(5)); if (!pasa) p.otra = 1; } }
  };
  // en la partida larga (un dado) el desvío cuesta más turnos, así que sus premios pagan más
  let xDes = 1; const xd = v => Math.round(v * xDes), xDesvio = () => (L && L.desvio) || 1;
  // los premios de los desvíos se cobran con solo pasar (así el camino largo paga lo que tarda)
  let DESVIO = new Set();
  const cobraAlPasar = n => n.tipo === 'premio' && DESVIO.has(n.id);
  async function trampa(p, n) {
    const t = TRAMPA[n.sub] || TRAMPA.ola, f = figs[p.who];
    JG.vista('evento', n); const s = efecto(n.sub, n); son(n.sub === 'ola' ? 'ola' : 'trampa');
    if (quitaEscudo(p)) { cara(p, 'guiño', 1800); await aviso(`¡${SUBS[n.sub]}! El casco salva a ${p.n}.`, Math.max(1700, s * 900)); JG.vista('sigue', f); return; }
    cara(p, 'triste', 2800); pose(p, t.pose || 'cae', 1500); if (n.sub !== 'trading') gesto(p, 'trampa', { sub: n.sub });
    aviso(t.x(p), 2400); await espera(Math.max(1200, Math.min(2300, s * 650)));
    JG.vista('sigue', f); await t.f(p); pinta(); await espera(650);
  }
  async function premio(p, n, pasa) {
    const t = PREMIO[n.sub] || PREMIO.tesoro, f = figs[p.who]; motivo = n.sub; xDes = DESVIO.has(n.id) ? xDesvio() : 1;
    JG.vista('evento', n); const s = efecto(n.sub, n); cara(p, 'wow', 2400); pose(p, 'festeja', 1800);
    if (t.x(p, pasa)) aviso((pasa ? 'De paso: ' : '') + t.x(p, pasa), 2300);
    await espera(Math.max(900, Math.min(1900, s * 550))); await t.f(p, pasa); await espera(pasa ? 500 : 900); JG.vista('sigue', f);
  }
  /* ---------- los lugares de la isla: casillas junto a un rincón famoso. La cámara va a verlo y pasa algo distinto en cada uno ---------- */
  const LUGAR = {
    farmacia: { t: 'Farmacia Simi', f: async p => {
      if (p.objs.length < MOCHILA && !p.objs.includes('escudo')) { p.objs.push('escudo'); pinta(p); son('objeto'); gesto(p, 'objeto', { id: 'escudo' }); return `Consulta gratis en la Farmacia Simi: ${p.n} sale con un Casco: la próxima trampa o robo no le hará nada.`; }
      paga(p, 4); return `Consulta gratis y unas vitaminas en la Farmacia Simi: ${p.n} gana 4 monedas.`; } },
    gorditas: { t: 'Gorditas de la Cruz', f: p => { paga(p, 7, true); son('monedas'); return `${p.n} se come unas gorditas de la Cruz y sale con toda la energía: gana 7 monedas.`; } },
    cine: { t: 'Cine Norte', f: async p => {
      const riv = J.jug.filter(q => rival(p, q) && !q.gano && !q.lento);
      if (!riv.length) return `En el Cine Norte no hay a quién invitar hoy.`;
      if (p.monedas < 3) return `Los boletos del Cine Norte cuestan 3 monedas y a ${p.n} no le alcanza.`;
      let v;
      if (esIA(p)) v = [...riv].sort((a, b) => adelante(b) - adelante(a))[0];
      else { const i = await carta({ img: ico('lugar', 0, 'cine'), titulo: 'Cine Norte', texto: 'Por 3 monedas invitas a un rival a una película larguísima: su próximo dado solo saca 1, 2 o 3. ¿A quién invitas?', ancha: 1, bot: [...riv.map(q => ({ t: q.n, sub: `Va en ${ZONAS[N[q.nodo].zona]} con ${q.estrellas} ★.`, img: RET[q.who] })), 'A nadie'] }); v = riv[i]; if (!v) return `${p.n} mejor se guarda sus monedas.`; }
      motivo = 'cine'; paga(p, -3, true); v.lento = 1; cara(v, 'triste', 2000); gesto(v, 'trampa', { sub: 'cine' }); son('risa'); st('cine');
      return `${p.n} invita a ${v.n} al Cine Norte: una película de tres horas. El próximo dado de ${v.n} solo saca 1, 2 o 3.`; } },
    juegos: { t: 'Juegos de Mesa', f: p => { p.otra = 1; cara(p, 'wow'); return `Noche de juegos de mesa: ${p.n} gana la partida y vuelve a tirar el dado.`; } },
    levelup: { t: 'Level Up', f: async p => { await regala(p, 'Le dan una beca en Level Up.'); return ''; } },
    bolsa: { t: 'La Bolsa', f: async p => {
      if (p.monedas < 5) return `${p.n} se asoma a la Bolsa, pero para apostar hacen falta 5 monedas.`;
      let i;
      if (esIA(p)) i = p.monedas < cuestaEstrella() || esUltimo(p) ? azar(2) : (Math.random() < .5 ? 2 : azar(2));
      else i = await carta({ img: ico('lugar', 0, 'bolsa'), titulo: 'La Bolsa', texto: 'Apuestas 5 monedas: ¿la Bolsa sube o baja? Si aciertas, recuperas tus 5 y ganas 5 más.', bot: ['Sube', 'Baja', 'No apuesto'] });
      if (i === 2) return `${p.n} prefiere no arriesgar en la Bolsa.`;
      const sube = Math.random() < .5; st('bolsa');
      if ((i === 0) === sube) { paga(p, 5); return `¡La Bolsa ${sube ? 'sube' : 'baja'}! ${p.n} le atinó y gana 5 monedas.`; }
      paga(p, -5); return `La Bolsa ${sube ? 'sube' : 'baja'}… ${p.n} apostó a que ${sube ? 'bajaba' : 'subía'} y pierde 5 monedas.`; } },
    karaoke: { t: 'Karaoke', f: async p => { const d = 1 + azar(6); if (!E.turbo) await JG.tiraDados(figs[p.who], [d], d); paga(p, d * 2, true); son('monedas'); pose(p, 'festeja', 1500); return `${p.n} canta en el karaoke y el público aplaude: sacó ${d} y gana ${d * 2} monedas.`; } }
  };
  async function enLugar(p, n) {
    const lu = LUGAR[n.sub]; if (!lu) return; st('lugares'); const f = figs[p.who], lg = W.lugares && W.lugares[n.lugar];
    if (!E.turbo && lg) { JG.vista('lugar', Object.assign({ giro: .04, foco: 60 }, lg)); son('evento'); HUD.zona(lu.t, ZONAS[n.zona]); await espera(1900); }
    const txt = await lu.f(p);
    if (txt) await carta({ img: ico('lugar', 0, n.sub), titulo: lu.t, texto: txt, bot: ['Seguir'], sola: esIA(p), ms: 2600 });
    JG.vista('sigue', f); await espera(300);
  }
  /* ---------- lo nuevo: vuelos, túnel, duelos, cáscaras, cambiazo ---------- */
  async function ofreceVuelo(p) {
    const n = N[p.nodo], dest = N[n.otro], sube = dest.zona > n.zona, pase = p.objs.includes('pase'), cuesta = ev('promo') ? 3 : 6, a = sube ? 'La Altura' : 'la Playa';
    if (sube && p.estrellas < pideZ(0)) { if (!esIA(p)) await aviso(`Para volar a La Altura hace falta la estrella de la Playa.`, 1500); return false; }
    if (!pase && p.monedas < cuesta) { if (!esIA(p)) await aviso(`El vuelo cuesta ${cuesta} monedas y no te alcanza.`, 1300); return false; }
    let si;
    if (esIA(p)) si = sube && (pase || p.monedas >= cuesta + cuestaEstrella() || Math.random() < .3);
    else si = !(await carta({ img: ico('vuelo'), titulo: sube ? 'Aeropuerto de la Playa' : 'Aeropuerto de El Alto', texto: (pase ? 'Con tu Pase dorado vuelas gratis' : `Por ${cuesta} monedas vuelas`) + ` a ${a}. ¿Te subes al avión?`, bot: ['Volar', 'No'] }));
    if (!si) return false; st('vuelos'); motivo = 'viaje'; if (sube) p.volo = 1;
    if (!usaPase(p)) paga(p, -cuesta, true);
    const f = figs[p.who]; JG.vista('evento', n); const s = efecto('vuelo', n); son('avion'); aviso(`${p.n} despega rumbo a ${a}.`, 1700); await espera(Math.max(700, Math.min(2600, s * 700)));
    JG.vista('sigue', f); await viaje(p, dest.id, 30, 2.6);
    const lu = W.lugares && W.lugares[sube ? 'aeropuertoAlto' : 'aeropuertoPlaya'], sa = efecto('aterriza', dest); son('aterriza');
    if (lu && sa > 0) { JG.vista('lugar', lu); await espera(Math.min(3300, sa * 1000 + 300)); JG.vista('sigue', f); }   // la cámara mira la pista mientras aterriza el avión
    if (dest.zona !== n.zona) { HUD.zona(ZONAS[dest.zona], LEMA[dest.zona], sube); musica(dest.zona); if (sube) son('nivel'); }
    await espera(700); return true;
  }
  async function ofreceAtajo(p) {
    const n = N[p.nodo], pase = p.objs.includes('pase'), cuesta = 5; if (n.otro == null) return false;
    if (!pase && p.monedas < cuesta) { if (!esIA(p)) await aviso('El túnel de lava cuesta 5 monedas y no te alcanza.', 1300); return false; }
    let si;
    if (esIA(p)) si = pase || Math.random() < .85;
    else si = !(await carta({ img: ico('atajo'), titulo: 'El túnel de lava', texto: (pase ? 'Con tu Pase dorado pasas gratis por' : 'Por 5 monedas tomas') + ' un atajo escondido que sale más arriba del volcán. ¿Entras?', bot: ['Entrar', 'No'] }));
    if (!si) return false; st('atajos'); motivo = 'viaje';
    if (!usaPase(p)) paga(p, -cuesta, true);
    JG.vista('evento', n); const s = efecto('atajo', n); son('tunel'); aviso(`${p.n} se mete al túnel de lava.`, 1500); await espera(Math.max(500, Math.min(1900, s * 650)));
    JG.vista('sigue', figs[p.who]); await viaje(p, n.otro, 5, 1.5); efecto('atajoSale', N[n.otro]); await espera(500); return true;
  }
  async function duelo(p) {
    const riv = J.jug.filter(q => rival(p, q) && !q.gano); if (!riv.length) return;
    let v;
    if (esIA(p)) v = [...riv].sort((a, b) => b.monedas - a.monedas)[0];
    else v = riv.length === 1 ? riv[0] : riv[await carta({ img: ico('duelo'), titulo: 'Casilla de duelo', texto: '¿A quién retas? Quien gane le quita 6 monedas al otro.', bot: riv.map(q => ({ t: q.n, sub: `Tiene ${mon(q.monedas)}.`, img: RET[q.who] })) })];
    efecto('duelo', N[p.nodo]); son('duelo'); st('duelos'); let gana;
    if (!E.turbo && (p.tipo === 'persona' || v.tipo === 'persona') && typeof MINI !== 'undefined' && MINI.lista.length) {
      const m = elige(MINI.lista.filter(x => MINI.lista.length < 2 || x.id !== J.miniUlt)), par = [p, v]; J.miniUlt = m.id;   // que no se repita el minijuego que se acaba de jugar
      await carta({ img: ico('duelo'), titulo: '¡Duelo!', texto: `<b>${p.n}</b> contra <b>${v.n}</b> en <b>${m.n}</b>.<br><small>Quien gane le quita 6 monedas al otro.</small>`, bot: ['¡A pelear!'] });
      SON.musica(-1); E.vel = 1;
      const o = await JG.minijuego(m.id, par.map(q => ({ who: q.who, look: q.look, n: q.n, tipo: q.tipo, col: DEF[q.who].col })), conf.mudo, conf.dif);
      gana = par[Array.isArray(o) && o.length === 2 ? o[0] : azar(2)]; JG.verMapa(false); JG.vista('sigue', figs[p.who]); musica(N[p.nodo].zona);
    } else {
      // dos máquinas: lo resuelven con un dado cada una
      await aviso(`${p.n} reta a duelo a ${v.n}.`, 1300);
      let a, b; do { a = 1 + azar(6); b = 1 + azar(6); } while (a === b);
      await aviso(`${p.n} saca ${a} y ${v.n} saca ${b}.`, 1500); gana = a > b ? p : v;
    }
    const pierde = gana === p ? v : p, k = Math.min(6, pierde.monedas);
    paga(pierde, -k, true); paga(gana, k); gana.duelos = (gana.duelos | 0) + 1; gesto(gana, 'duelo-gana'); gesto(pierde, 'duelo-pierde'); cara(gana, 'risa', 2200); cara(pierde, 'triste', 2200); pose(gana, 'festeja', 1600);
    await aviso(k ? `${gana.n} gana el duelo y le quita ${mon(k)} a ${pierde.n}.` : `${gana.n} gana el duelo, pero ${pierde.n} no traía monedas.`, 1900);
  }
  // la cáscara de plátano que alguien dejó en una casilla
  const cascaras = {};
  function cascara(id, on) {
    if (E.turbo) return; const T = THREE, m0 = cascaras[id];
    if (!on) { if (m0) { JG.scene.remove(m0); delete cascaras[id]; } return; }
    if (m0) return;
    const n = N[id], g = new T.Group(), am = new T.MeshStandardMaterial({ color: '#ffd93b', roughness: .55 }), cl = new T.MeshStandardMaterial({ color: '#fff3b0', roughness: .7 });
    for (let i = 0; i < 4; i++) { const h = new T.Group(), c = new T.Mesh(new T.ConeGeometry(.17, .7, 6), i % 2 ? cl : am); c.rotation.z = -PI / 2 + .32; c.position.set(.3, .12, 0); c.castShadow = true; h.rotation.y = i * PI / 2 + .4; h.add(c); g.add(h); }
    const t = new T.Mesh(new T.CylinderGeometry(.06, .1, .24, 6), new T.MeshStandardMaterial({ color: '#7a5a22', roughness: .8 })); t.position.y = .22; g.add(t);
    g.position.set(n.x + n.r * .5, n.y + .05, n.z - n.r * .5); JG.scene.add(g); cascaras[id] = g;
  }
  const pintaCascaras = () => { Object.keys(cascaras).forEach(id => { if (!J || !J.cepos || !J.cepos[id]) cascara(id, false); }); if (J && J.cepos) Object.keys(J.cepos).forEach(id => cascara(+id, true)); };
  async function pisaCascara(p) {
    const w = J.cepos && J.cepos[p.nodo], d = w && J.jug.find(q => q.who === w); if (!d || !rival(p, d)) return;
    delete J.cepos[p.nodo]; cascara(p.nodo, false); son('resbala'); st('cascaras'); motivo = 'cascara';
    if (quitaEscudo(p)) { cara(p, 'guiño', 1800); await aviso(`${p.n} pisa una cáscara de plátano, pero el casco lo salva.`, 1700); return; }
    const k = Math.min(6, p.monedas); cara(p, 'triste', 2200); pose(p, 'cae', 1400); paga(p, -k, true); paga(d, k); gesto(p, 'trampa', { sub: 'cascara' });
    await aviso(`${p.n} resbala con la cáscara de ${d.n}` + (k ? ` y le paga ${mon(k)}.` : ', pero no traía monedas.'), 1900);
  }
  // con quién puede cambiar de lugar (hace falta tener las estrellas que pide la zona del otro)
  const cambiables = p => J.jug.filter(q => q !== p && !q.gano && N[q.nodo].tipo !== 'cima' && N[q.nodo].zona <= p.estrellas);
  async function cambiazo(p, q) {
    const a = p.nodo, b = q.nodo, fp = figs[p.who], fq = figs[q.who]; son('cambio'); st('cambios'); aviso(`¡Cambiazo! ${p.n} y ${q.n} cambian de lugar.`, 1700);
    acomoda(a, p); acomoda(b, q);
    if (!E.turbo) { JG.vista('sigue', fp); await Promise.all([JG.salta(fp, N[b], 1.7, 14), JG.salta(fq, N[a], 1.7, 14)]); }
    p.nodo = b; q.nodo = a; acomoda(a); acomoda(b); cara(p, 'risa', 1800); cara(q, 'triste', 1800);
    if (N[a].zona !== N[b].zona) { HUD.zona(ZONAS[N[b].zona], LEMA[N[b].zona], N[b].zona > N[a].zona); musica(N[b].zona); }
    pinta(); await espera(700);
    if (N[b].zona === 3 || N[a].zona === 3) await rectaFinal('Ya hay alguien en el volcán.');
  }
  // la recta final: las últimas 5 rondas, o en cuanto alguien entra al volcán. Azules y rojas valen el doble.
  async function rectaFinal(porque) {
    if (J.recta) return; J.recta = 1; st('recta'); son('recta');
    if (!E.turbo) { W.estado('recta', true); HUD.zona('¡Recta final!', 'Las casillas azules y rojas valen el doble'); }
    pinta(); await aviso(porque, 2400);
  }
  async function caer(p) {
    const n = N[p.nodo], t = n.tipo; if (J.cae) J.cae[n.id]++;
    await pisaCascara(p); motivo = n.sub || t;
    if (estrellaEn(n.id) >= 0) { await espera(400); return; }   // la casilla de la estrella no hace nada más
    if (t === 'azul') { ultGesto = Promise.resolve(); paga(p, AZUL()); await esperaGesto(ultGesto); }
    else if (t === 'roja') { ultGesto = Promise.resolve(); paga(p, -ROJA()); await esperaGesto(ultGesto); }
    else if (t === 'vuelo') await ofreceVuelo(p);
    else if (t === 'atajo') await ofreceAtajo(p);
    else if (t === 'duelo') await duelo(p);
    else if (t === 'lugar') await enLugar(p, n);
    else if (t === 'sorpresa') { const c = elige(REG.consuelo && esUltimo(p) ? CARTAS.filter(c => !c.mala) : CARTAS); await carta({ img: ico('sorpresa'), titulo: c.t, texto: c.x, bot: ['Seguir'], sola: esIA(p) }); await c.f(p); await espera(650); }
    else if (t === 'robo') await robar(p);
    else if (t === 'trufi') await ofreceViaje(p, false);
    else if (t === 'teleferico') await ofreceViaje(p, true);
    else if (t === 'premio') await premio(p, n);
    else if (t === 'trampa') await trampa(p, n);
  }
  // Llegar a la cima no corta la partida en seco: la ronda se termina para que todos hayan tirado las mismas veces.
  function llegaCima(p) {
    const faltan = J.jug.slice(J.turno + 1).filter(q => !q.gano).length, primero = !J.cima; J.cima = 1; son('estrella'); cara(p, 'risa', 2600); pose(p, 'festeja', 2600);
    if (faltan) aviso(primero ? '¡' + p.n + ' llegó a la cima! A los demás les queda un último turno.' : '¡' + p.n + ' también llegó a la cima!', 2400);
  }
  async function avanzar(p, n) {
    let k = n; const f = figs[p.who]; HUD.pasos(k); acomoda(p.nodo, p);
    while (k > 0) {
      const a = N[p.nodo], to = await elegir(p, a); if (to == null) break;
      const b = N[to]; if (!E.turbo) await JG.camina(f, a, b); p.nodo = to; k--; HUD.pasos(k); son('paso'); if (J.pasa) J.pasa[to]++;
      if (b.tipo === 'cima') { p.gano = 1; llegaCima(p); break; }
      if (b.tipo === 'puerta') { son('puerta'); son('nivel'); cara(p, 'wow'); gesto(p, 'puerta'); HUD.zona(ZONAS[b.zona], LEMA[b.zona], true); musica(b.zona); aviso(`¡${p.n} sube de nivel: ${ZONAS[b.zona]}!`, 1500); if (b.zona === 3 && !J.recta) { await espera(2000); await rectaFinal(`${p.n} ya está en el volcán.`); } }
      const ze = estrellaEn(b.id);
      if (ze >= 0 || b.tipo === 'tienda' || b.tipo === 'teleferico') HUD.pasos(0);   // el globito de pasos estorba en los acercamientos
      if (ze >= 0) await ofreceEstrella(p, ze);
      if (b.tipo === 'tienda') await tienda(p);
      if (k > 0 && cobraAlPasar(b)) { HUD.pasos(0); await premio(p, b, true); HUD.pasos(k); }
      if (b.tipo === 'teleferico' && k > 0 && await ofreceViaje(p, true, k)) { k = 0; p.viajo = 1; }
      if (b.tipo === 'vuelo' && k > 0 && (esIA(p) ? N[b.otro].zona > b.zona : true) && (HUD.pasos(0), await ofreceVuelo(p))) { k = 0; p.viajo = 1; }
      if (b.tipo === 'atajo' && k > 0 && (HUD.pasos(0), await ofreceAtajo(p))) { k = 0; p.viajo = 1; }
      HUD.pasos(k);
    }
    HUD.pasos(0); acomoda(p.nodo);
  }

  /* ---------- el dado y los objetos ---------- */
  function iaObjeto(p) {
    const tiene = o => p.objs.includes(o), z = N[p.nodo].zona, g = N[W.puertas[z]], prisa = z === 3 || !g || p.estrellas >= g.pide;
    if (tiene('trucado')) { let mejor = 1, v = -99, suma = 0; for (let k = 1; k <= 6; k++) { const x = valor(p, k); suma += x; if (x > v) { v = x; mejor = k; } } if (v >= 50 || v - suma / 6 >= 5) return ['trucado', mejor]; }
    if (tiene('cambio')) { const c = cambiables(p).filter(q => rival(p, q) && N[q.nodo].rango - N[p.nodo].rango >= (z === 3 ? 6 : 900)).sort((a, b) => N[b.nodo].rango - N[a.nodo].rango)[0]; if (c && Math.random() < .8) return ['cambio', c]; }
    if (tiene('cepo') && !(J.cepos && J.cepos[p.nodo]) && !['salida', 'puerta', 'cima'].includes(N[p.nodo].tipo) && Math.random() < .5) return ['cepo'];
    if (tiene('doble') && Math.random() < (prisa ? .85 : .25)) return ['doble'];
    if (tiene('botas') && Math.random() < (prisa ? .8 : .2)) return ['botas'];
    return [null];
  }
  async function tirar(p) {
    const f = figs[p.who]; let usa = null, pedido = 0;
    if (esIA(p)) { await espera(650); [usa, pedido] = iaObjeto(p); }
    else usa = await HUD.tirar([...new Set(p.objs)].filter(o => o !== 'escudo' && o !== 'pase').map(o => ({ id: o, n: OBJ[o].n, d: OBJ[o].d, img: HUD.icoObj(o) })));
    // la cáscara y el cambiazo se usan antes de tirar; luego el dado va normal
    if (usa === 'cepo') {
      if ((J.cepos && J.cepos[p.nodo]) || ['salida', 'puerta', 'cima'].includes(N[p.nodo].tipo)) { if (!esIA(p)) await aviso('Aquí no se puede dejar la cáscara.', 1100); }
      else { p.objs.splice(p.objs.indexOf('cepo'), 1); (J.cepos = J.cepos || {})[p.nodo] = p.who; cascara(p.nodo, true); pinta(p); son('pop'); await aviso(`${p.n} deja una cáscara de plátano en su casilla.`, 1300); }
      usa = null;
    } else if (usa === 'cambio') {
      const c = cambiables(p); let q = esIA(p) ? pedido : null;
      if (!c.length) { if (!esIA(p)) await aviso('No hay nadie con quien puedas cambiar de lugar todavía.', 1400); }
      else {
        if (!esIA(p)) { const i = await carta({ img: HUD.icoObj('cambio'), titulo: 'Cambiazo', texto: '¿Con quién cambias de lugar?', ancha: 1, bot: [...c.map(x => ({ t: x.n, sub: `Está en ${ZONAS[N[x.nodo].zona]}.`, img: RET[x.who] })), 'Mejor no'] }); q = c[i] || null; }
        if (q && c.includes(q)) { p.objs.splice(p.objs.indexOf('cambio'), 1); pinta(p); await cambiazo(p, q); }
      }
      usa = null; pedido = 0;
    }
    if (usa) { p.objs.splice(p.objs.indexOf(usa), 1); pinta(p); son('objeto'); gesto(p, 'objeto', { id: usa }); aviso(`${p.n} usa: ${OBJ[usa].n}.`, 1000); }
    const ven = p.ventaja; p.ventaja = null; if (ven) { pinta(p); st('ventajas'); if (!usa) aviso(`Ventaja del minijuego: ${p.n} ${VENTAJA[ven].d}.`, 1100); }
    if (usa === 'trucado' && !esIA(p)) pedido = 1 + await carta({ img: HUD.icoObj('trucado'), titulo: 'Dado a elección', texto: '¿Qué número quieres?', bot: ['1', '2', '3', '4', '5', '6'] });
    const nd = L.dados + (usa === 'doble' ? 1 : 0) + (ven === 'dado' ? 1 : 0); let vals = Array.from({ length: nd }, () => 1 + azar(6));
    if (usa === 'trucado') vals[0] = pedido || 1 + azar(6);
    if (p.lento) { p.lento = 0; vals = vals.map(v => Math.ceil(v / 2)); }
    if (truco.length) { vals = [Math.min(6, truco.shift())]; }
    const mas = (usa === 'botas' ? 3 : 0) + (ven === 'dos' ? 2 : ven === 'uno' ? 1 : 0); let total = vals.reduce((a, b) => a + b, 0) + mas;
    if (!E.turbo) { await JG.tiraDados(f, vals, mas ? `${total - mas}+${mas}` : total); }
    return total;
  }
  async function turno(p) {
    const f = figs[p.who]; if (p.gano) return; HUD.foco = f; pinta();
    E.vel = conf.rapido && esIA(p) ? 2.3 : 1;
    QUIEN.forEach(q => { figs[q].flecha.visible = q === p.who && !E.turbo; figs[q].mira = null; });
    f.mira = f.rumbo; JG.CAM.G.yaw = .38; JG.vista('sigue', f); musica(N[p.nodo].zona);
    if (p.pierde) { p.pierde = 0; cara(p, 'triste', 2200); pose(p, 'triste', 2000); await carta({ img: RET[p.who], titulo: 'Turno perdido', texto: `${p.n} sigue atorado y no tira esta vez.`, bot: ['Ni modo'], sola: esIA(p) }); pinta(); return; }
    gesto(p, 'turno'); await aviso(`Turno de ${p.n}`, 800);
    let tiros = 0;
    do {
      p.otra = 0; p.viajo = 0; tiros++;
      const n = await tirar(p);
      await avanzar(p, n);
      if (p.gano) { await espera(1200); return; }
      if (!p.viajo) await caer(p);
      f.mira = f.rumbo;
    } while (p.otra && tiros < 3);
    f.mira = null;
  }

  /* ---------- minijuegos y rondas ---------- */
  async function minijuego() {
    const nj = J.jug.length, hay = typeof MINI !== 'undefined' && MINI.lista.length;
    let orden;
    if (E.turbo || !hayPersonas() || !hay) orden = baraja(J.jug.map((_, i) => i));
    else {
      // que no se repita el mismo dos veces seguidas
      const disp = MINI.lista.filter(x => MINI.lista.length < 2 || x.id !== J.miniUlt), m = elige(disp); J.miniUlt = m.id; E.vel = 1;
      await carta({ img: ico('estrella'), titulo: '¡Minijuego!', texto: `<b>${m.n}</b><br>${m.d || ''}<br><small>${J.equipos ? 'Por equipos: 8 monedas para cada quien del equipo que quede mejor y 3 para los demás.' : `Premios: ${REG.premios[nj].join(', ')} monedas.`} Y para el siguiente turno: ${textoVentajas(nj)}.</small>`, bot: ['¡Vamos!'] });
      SON.musica(-1);
      orden = await JG.minijuego(m.id, J.jug.map(p => ({ who: p.who, look: p.look, n: p.n, tipo: p.tipo, col: DEF[p.who].col })), conf.mudo, conf.dif);
      if (!Array.isArray(orden) || orden.length !== nj) orden = J.jug.map((_, i) => i);
      JG.verMapa(false); JG.vista('isla'); musica(N[J.jug[0].nodo].zona);
    }
    // premios: cada quien por su lugar; por equipos gana el equipo que en promedio quedó mejor (si empatan, el del primer lugar) y cobra parejo
    let pr = REG.premios[nj], g = J.jug[orden[0]], cab = '';
    if (J.equipos) {
      const pts = [0, 0], cnt = [0, 0]; orden.forEach((ix, lugar) => { const e = J.jug[ix].eq; pts[e] += nj - lugar; cnt[e]++; });
      const m0 = pts[0] / (cnt[0] || 1), m1 = pts[1] / (cnt[1] || 1), eg = m0 === m1 ? J.jug[orden[0]].eq : m0 > m1 ? 0 : 1;
      pr = orden.map(ix => J.jug[ix].eq === eg ? 8 : 3); g = J.jug[orden.find(ix => J.jug[ix].eq === eg)]; cab = `<p>Gana el equipo de <b>${nombresEq(eg)}</b>.</p>`;
    }
    orden.forEach((ix, lugar) => { const p = J.jug[ix]; p.monedas += pr[lugar] || 0; p.ganado = (p.ganado | 0) + (pr[lugar] || 0); if (J.flujo) J.flujo.mini = (J.flujo.mini || 0) + (pr[lugar] || 0); });
    g.minis = (g.minis | 0) + 1;
    // el lugar en el minijuego también cuenta para la carrera: ventaja para el siguiente turno (el último no gana ventaja)
    orden.forEach((ix, lugar) => { J.jug[ix].ventaja = lugar < nj - 1 ? REG.ventaja[lugar] || null : null; });
    pinta(); son('monedas');
    if (!E.turbo && hayPersonas()) await carta({ titulo: 'Resultado del minijuego', ancha: 1, texto: `${cab}<ol class="podio">${orden.map((ix, lugar) => { const q = J.jug[ix], v = q.ventaja && VENTAJA[q.ventaja]; return `<li style="--c:${DEF[q.who].col}"><img src="${RET[q.who]}" alt=""><b>${q.n}</b>${v ? `<i class="ven">${v.n}</i>` : ''}<span>+${pr[lugar] || 0}</span></li>`; }).join('')}</ol><p class="nota-ven">La ventaja se usa en el siguiente turno.</p>`, bot: ['Seguir'] });
    if (!E.turbo) orden.forEach((ix, lugar) => gesto(J.jug[ix], 'mini', { lugar: lugar + 1 }));
  }
  const textoVentajas = nj => REG.ventaja.slice(0, nj - 1).map((k, i) => `${['1.º', '2.º', '3.º'][i]} ${VENTAJA[k].d}`).join(', ');
  /* ---------- eventos que cambian la isla ---------- */
  const EVENTOS = {
    erupcion: { n: 'Erupción', t: '¡El volcán entra en erupción!', x: 'El camino corto de la quebrada queda cerrado 3 rondas. La ceniza le quita 3 monedas a quien esté en el volcán.', dur: 3, lugar: 'volcan', est: 'erupcion', cierra: tb => [[tb.X1, tb.Qc[0].id]], al: () => J.jug.forEach(p => { if (N[p.nodo].zona === 3 && !p.gano) paga(p, -3, true); }) },
    puente: { n: 'Puente tomado', t: '¡Un monstruo marino tomó el puente!', x: 'El desvío a la isla de la Odisea queda cerrado 3 rondas. Quien ya esté allá puede salir por el otro puente.', dur: 3, lugar: 'odisea', est: 'puenteCaido', cierra: tb => [[N.find(n => n.next.includes(tb.O[0].id)).id, tb.O[0].id]] },
    paro: { n: 'Paro de transporte', t: 'Paro de transporte', x: 'No hay trufis ni teleférico durante 2 rondas. Toca caminar.', dur: 2, lugar: 'valle', est: 'paro' },
    feria: { n: 'Día de feria', t: '¡Día de feria!', x: 'Todo en las tiendas cuesta 2 monedas menos durante 3 rondas.', dur: 3, lugar: 'plaza', est: 'feria' },
    alcista: { n: 'Mercado alcista', t: '¡Mercado alcista!', x: 'Las casillas azules dan 5 monedas durante 3 rondas.', dur: 3, lugar: 'oficinas' },
    promo: { n: 'Vuelos en oferta', t: '¡Vuelos en oferta!', x: 'Volar cuesta solo 3 monedas durante 3 rondas.', dur: 3, lugar: 'aeropuertoPlaya' },
    rebaja: { n: 'Estrellas en oferta', t: '¡Estrellas en oferta!', get x() { return `Las estrellas cuestan ${Math.round(precioBase() / 4)} monedas menos durante 2 rondas.`; }, dur: 2 },
    lluvia: { n: 'Lluvia de monedas', t: '¡Lluvia de monedas!', x: 'Todos reciben 5 monedas.', dur: 0, al: () => todos(5) }
  };
  const proxEvento = () => J.ronda + (L.rondas <= 16 ? 2 + azar(2) : 3 + azar(3));
  function ponEvento(id, hasta) {   // enciende (o al cargar, vuelve a encender) lo que el evento cambia
    const e = EVENTOS[id]; J.ev = { id, hasta }; J.cerrado = {};
    if (e.cierra) e.cierra(W.tab).forEach(([a, b]) => { J.cerrado[a + '>' + b] = 1; });
    if (e.est && !E.turbo) W.estado(e.est, true);
  }
  function quitaEvento() { if (!J.ev) return; const e = EVENTOS[J.ev.id]; if (e.est && !E.turbo) W.estado(e.est, false); J.ev = null; J.cerrado = {}; }
  async function nuevoEvento(forzado) {
    const id = forzado || elige(Object.keys(EVENTOS).filter(k => k !== J.evUlt)), e = EVENTOS[id]; J.evUlt = id; st('eventos');
    if (e.dur > 0) ponEvento(id, J.ronda + e.dur - 1);
    if (!E.turbo) {
      const lg = e.lugar && W.lugares[e.lugar]; E.vel = 1; son('evento');
      if (lg) JG.vista('lugar', Object.assign({ giro: .05, foco: 200 }, lg));
      HUD.zona('¡Evento!', e.n); await espera(1500);
      await carta({ titulo: e.t, texto: e.x, bot: ['Seguir'], sola: !hayPersonas(), ms: 3200 });
    }
    motivo = 'evento'; if (e.al) e.al();
    pinta();
  }
  async function eventos() {
    if (J.ev && J.ronda > J.ev.hasta) { const n = EVENTOS[J.ev.id].n; quitaEvento(); J.evProx = proxEvento(); pinta(); await aviso(`Terminó: ${n.toLowerCase()}.`, 1300); }
    if (!J.ev && J.ronda >= (J.evProx || 0) && L.rondas - J.ronda >= 2) { await nuevoEvento(); if (!J.ev) J.evProx = proxEvento(); }
  }
  async function finRonda() {
    if (J.ronda >= L.rondas) { J.fin = 'rondas'; return; }
    E.vel = 1;
    if (conf.minis > 0 && J.ronda % conf.minis === 0) await minijuego();
    J.ronda++;
    // cada ronda empieza quien va más atrás (y así hasta quien va adelante): el que va perdiendo llega primero a la estrella
    const antes = J.jug[0]; if (REG.orden) J.jug = orden().reverse();
    pinta(); if (!E.turbo && J.jug[0] !== antes) aviso(`Esta ronda empieza ${J.jug[0].n}, que va más atrás.`, 1500);
    await eventos();
    if (J.ronda === L.rondas) await aviso('¡Última ronda!', 1500);
    else if (L.rondas - J.ronda === 4) await rectaFinal('Quedan 5 rondas.');
  }
  async function corre() {
    while (!J.fin) {
      guardar();
      await turno(J.jug[J.turno]);
      if (++J.turno >= J.jug.length) { J.turno = 0; if (J.fotos) J.fotos.push([...J.jug].sort((a, b) => a.asiento - b.asiento).map(p => [N[p.nodo].zona, N[p.nodo].rango, p.estrellas, p.monedas, p.gano | 0])); if (J.cima) { J.fin = 'cima'; break; } await finRonda(); }
    }
  }
  const baraja = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // por equipos: Lucho y Yorka contra los demás (solo si juegan los dos y hay alguien más)
  const puedeEquipos = lista => { const q = lista.map(x => x[0]); return q.includes('lucho') && q.includes('yorka') && q.length > 2; };
  const nuevaJ = (largo, lista) => {
    const eq = !!conf.equipos && puedeEquipos(lista), L0 = LARGO[largo];
    return { largo, ronda: 1, turno: 0, fin: null, equipos: eq, ev: null, evProx: L0.rondas <= 16 ? 2 + azar(2) : 3 + azar(2), cerrado: {}, cepos: {}, recta: 0, est: sitiosIniciales(largo),
      jug: baraja(lista).map(([who, tipo], asiento) => ({ who, tipo, asiento, n: DEF[who].name, look: conf.look[who], monedas: L0.inicio || REG.inicio, estrellas: 0, nodo: W.inicio, pierde: 0, lento: 0, objs: [], eq: eq ? (who === 'lucho' || who === 'yorka' ? 0 : 1) : null, minis: 0, ganado: 0, duelos: 0, ventaja: null, ia: { prisa: +(.8 + Math.random() * .45).toFixed(2) } })) };
  };
  function guardar() {
    if (E.turbo || !J || J.fin) return;
    escribir(CLAVE, { v: 4, largo: J.largo, ronda: J.ronda, turno: J.turno, cima: J.cima || 0, equipos: J.equipos, ev: J.ev, evProx: J.evProx, evUlt: J.evUlt, cepos: J.cepos, recta: J.recta, miniUlt: J.miniUlt, est: J.est,
      jug: J.jug.map(p => ({ who: p.who, tipo: p.tipo, monedas: p.monedas, estrellas: p.estrellas, nodo: p.nodo, pierde: p.pierde || 0, lento: p.lento || 0, objs: p.objs, gano: p.gano || 0, eq: p.eq, minis: p.minis | 0, ganado: p.ganado | 0, duelos: p.duelos | 0, ventaja: p.ventaja || null, ia: p.ia, asiento: p.asiento | 0 })) });
  }
  // premios del final: una estrella extra a quien ganó más minijuegos y otra a quien juntó más monedas en toda la partida
  function premiosFinales() {
    const mx = k => Math.max(...J.jug.map(p => p[k] | 0)), a = mx('minis'), b = mx('ganado');
    J.jug.forEach(p => { p.bono = 0; p.titulos = []; if (a > 0 && (p.minis | 0) === a) { p.bono++; p.titulos.push('más minijuegos ganados'); } if (b > 0 && (p.ganado | 0) === b) { p.bono++; p.titulos.push('más monedas juntadas'); } });
  }
  const estr = p => p.estrellas + (p.bono | 0);
  const orden = () => [...J.jug].sort((a, b) => (b.gano | 0) - (a.gano | 0) || (a.gano && b.gano ? b.monedas - a.monedas : 0) || N[b.nodo].rango - N[a.nodo].rango || estr(b) - estr(a) || b.monedas - a.monedas);
  // por equipos gana el que tenga a alguien en la cima; si no, el que sume más estrellas (y luego el que llegó más arriba y el que tiene más monedas)
  const ordenEq = () => [0, 1].map(e => { const l = J.jug.filter(p => p.eq === e), s = f => l.reduce((x, p) => x + f(p), 0); return { e, l, gano: l.some(p => p.gano) ? 1 : 0, estrellas: s(estr), alto: Math.max(...l.map(p => N[p.nodo].rango)), monedas: s(p => p.monedas) }; })
    .sort((a, b) => b.gano - a.gano || (a.gano && b.gano ? b.monedas - a.monedas : 0) || b.estrellas - a.estrellas || b.alto - a.alto || b.monedas - a.monedas);

  /* ---------- principio y final ---------- */
  const LUG = { volcan: { x: 62, z: -62, d: 92, az: 2.3, el: .48 }, altura: { x: 0, z: -34, d: 78, az: .45, el: .5 }, valle: { x: -46, z: 4, d: 74, az: -.5, el: .5 }, playa: { x: 0, z: 54, d: 66, az: .25, el: .38 } };
  async function paseo() {
    if (E.turbo) return;
    let fuera = false; const corta = () => { fuera = true; }; $('#salta').hidden = false; view.addEventListener('pointerdown', corta, { once: true }); E.saltar = corta;
    const lista = [['volcan', 3], ['altura', 2], ['valle', 1], ['playa', 0]];
    for (let i = 0; i < lista.length && !fuera; i++) {
      const [k, z] = lista[i]; JG.vista('lugar', Object.assign({ giro: .06, foco: 200 }, W.lugares[k] || LUG[k])); if (!i) JG.CAM.corta();
      HUD.zona(ZONAS[z], LEMA[z]); musica(z); for (let t = 0; t < 27 && !fuera; t++) await espera(100);
    }
    $('#salta').hidden = true; $('#titulo').hidden = true; E.saltar = null; view.removeEventListener('pointerdown', corta);
  }
  async function empieza(nueva) {
    L = LARGO[J.largo]; $('#inicio').hidden = true; JG.verMapa(false); JG.CAM.G.libre = true;
    QUIEN.forEach(q => { figs[q].visible = false; figs[q].modo = null; });
    J.jug.forEach(p => { p.look = conf.look[p.who]; const f = figs[p.who]; f.visible = true; f.gesto('feliz'); });
    new Set(J.jug.map(p => p.nodo)).forEach(id => { const ps = J.jug.filter(p => p.nodo === id); ps.forEach((p, i) => JG.coloca(figs[p.who], N[id], i, ps.length)); });
    // la isla empieza sin eventos; al continuar una partida se vuelve a encender el que estaba
    ['erupcion', 'puenteCaido', 'paro', 'feria'].forEach(k => W.estado(k, false)); W.estado('recta', !!J.recta);
    if (J.ev && EVENTOS[J.ev.id]) ponEvento(J.ev.id, J.ev.hasta); else { J.ev = null; J.cerrado = {}; }
    J.cepos = J.cepos || {}; pintaCascaras(); pintaEstrellas(); $('#bRap').setAttribute('aria-pressed', !!conf.rapido);
    if (nueva) await paseo();
    $('#hud').hidden = false; JG.vista('sigue', figs[J.jug[J.turno].who]); pinta();
    if (nueva && hayPersonas() && !conf.tuto) await tutorial();
    await corre(); final();
  }
  // las reglas en cinco tarjetas, la primera vez que se juega
  async function tutorial() {
    const T = [
      [ico('cima'), 'La meta', 'Gana quien llegue primero a la <b>cima del volcán</b>. La isla sube en cuatro zonas: la Playa, el Valle, la Altura y el Volcán.'],
      [ico('estrella'), 'La estrella viajera', `Entre zona y zona hay una puerta que pide 1, 2 y 3 estrellas. En la Playa, el Valle y la Altura flota una <b>estrella viajera</b>: pasa por su casilla con ${precioBase()} monedas y es tuya. Luego vuela a otro rincón de la zona, a veces a un desvío. Arriba a la derecha dice dónde está.`],
      [ico('azul'), 'Las casillas', 'Las azules dan monedas y las rojas quitan. Hay sorpresas, premios, trampas, tiendas, duelos, aeropuertos y <b>lugares de la isla</b> como el Cine Norte o la Farmacia Simi, cada uno con su sorpresa. En <b>¿Cómo se juega?</b> está la lista completa.'],
      [HUD.icoObj('doble'), 'Objetos', 'En la tienda compras objetos: dados extra, un casco, la cáscara de plátano o el cambiazo. Elígelos <b>antes de tirar el dado</b>.'],
      [ico('duelo'), 'Minijuegos y eventos', 'Cada cierto número de rondas hay un <b>minijuego</b> que reparte monedas y ventajas: el 1.º tira un dado extra en su siguiente turno, el 2.º avanza 2 casillas más y el 3.º, 1 más. Y de vez en cuando la isla cambia: una erupción, un paro, una feria…']
    ];
    for (let i = 0; i < T.length; i++) { const r = await carta({ img: T[i][0], titulo: T[i][1], texto: T[i][2], bot: i < T.length - 1 ? ['Siguiente', 'Saltar'] : ['¡A jugar!'] }); if (r === 1) break; }
    conf.tuto = 1; escribir(CONF, conf);
  }
  let fuegos = 0;
  function final() {
    try { localStorage.removeItem(CLAVE); } catch (e) { }
    if (E.turbo) return;
    premiosFinales(); E.vel = 1;
    let r = orden(); const eqs = J.equipos ? ordenEq() : null;
    if (eqs) r = [...r.filter(p => p.eq === eqs[0].e), ...r.filter(p => p.eq !== eqs[0].e)];   // primero el equipo ganador
    const g = r[0], f = figs[g.who], ganan = p => eqs ? p.eq === eqs[0].e : p === g;
    apuntaRecords(r, g, eqs);
    $('#hud').hidden = true; HUD.foco = null; HUD.pasos(0); HUD.evento(null); JG.verMapa(false);
    QUIEN.forEach(q => { figs[q].flecha.visible = false; });
    J.jug.forEach(p => { const x = figs[p.who]; clearTimeout(x.gt); clearTimeout(x.mt); x.gesto(ganan(p) ? 'risa' : 'triste'); x.modo = ganan(p) ? 'festeja' : 'triste'; x.mira = null; });
    r.forEach((p, i) => gesto(p, 'final', { lugar: eqs ? (ganan(p) ? 1 : 2) : i + 1 }));
    JG.vista('lugar', { x: f.position.x, z: f.position.z, dy: 1.25, d: 7.5, az: f.rotation.y + .3, el: .1, giro: .16, ritmo: 2.2, foco: 30 });
    if (J.fin === 'cima') { const n = N[W.cima]; efecto('cima', n); fuegos = setInterval(() => efecto('cima', n), 5200); }
    const arriba = r.filter(p => p.gano).length;
    if (eqs) {
      const n0 = nombresEq(eqs[0].e), varios = eqs[0].l.length > 1;
      $('#fTit').textContent = J.fin === 'cima' ? `¡${n0} ${varios ? 'conquistaron' : 'conquistó'} el volcán!` : `¡${varios ? 'Ganan' : 'Gana'} ${n0}!`;
      $('#fSub').textContent = J.fin === 'cima' ? `Su equipo llegó a la cima en la ronda ${J.ronda}.` : `Se acabaron las rondas: su equipo sumó ${eqs[0].estrellas} ★ contra ${eqs[1].estrellas} ★.`;
    } else {
      $('#fTit').textContent = J.fin === 'cima' ? `¡${g.n} conquistó el volcán!` : `¡Gana ${g.n}!`;
      $('#fSub').textContent = J.fin !== 'cima' ? 'Se acabaron las rondas y era quien iba más arriba.' : arriba > 1 ? `Llegaron ${arriba} a la cima en la ronda ${J.ronda}. Gana quien traía más monedas.` : `Llegó a la cima en la ronda ${J.ronda}.`;
    }
    $('#fLista').innerHTML = r.map((p, i) => `<li class="${ganan(p) ? 'gana' : ''}" style="--c:${DEF[p.who].col}"><img src="${RET[p.who]}" alt=""><b>${eqs ? '' : i + 1 + '. '}${p.n}${p.titulos.length ? `<small>★ extra: ${p.titulos.join(' y ')}</small>` : ''}</b><span>${p.gano ? 'La cima' : ZONAS[N[p.nodo].zona]} · ${'★'.repeat(p.estrellas) || 'sin ★'}${p.bono ? ' +' + '★'.repeat(p.bono) : ''} · ${mon(p.monedas)}</span></li>`).join('');
    $('#confeti').innerHTML = Array.from({ length: 44 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ffc93d', '#3b9cf2', '#ec5f8f', '#2fbf6b', '#a66bf0', '#ff7a59'][i % 6]};animation-duration:${2.4 + Math.random() * 2.4}s;animation-delay:${-Math.random() * 4}s"></i>`).join('');
    $('#fin').hidden = false; SON.musica(5); son('gana');
  }
  // récords entre nosotros: se guardan en esta computadora
  function apuntaRecords(r, g, eqs) {
    if (!hayPersonas()) return;
    const R = Object.assign({ partidas: 0, gana: {}, cima: null, monedas: null, minis: null, duelos: {} }, leer(REC));
    R.partidas++; (eqs ? eqs[0].l : [g]).forEach(p => { R.gana[p.who] = (R.gana[p.who] | 0) + 1; });
    if (J.fin === 'cima' && (!R.cima || J.ronda < R.cima.n)) R.cima = { n: J.ronda, who: g.who, largo: J.largo };
    J.jug.forEach(p => { if (!R.monedas || p.monedas > R.monedas.n) R.monedas = { n: p.monedas, who: p.who }; if ((p.minis | 0) > 0 && (!R.minis || p.minis > R.minis.n)) R.minis = { n: p.minis, who: p.who }; if (p.duelos) R.duelos[p.who] = (R.duelos[p.who] | 0) + p.duelos; });
    escribir(REC, R);
  }
  function verRecords() {
    const R = leer(REC), nom = w => DEF[w] ? DEF[w].name : w;
    if (!R || !R.partidas) return carta({ titulo: 'Récords', texto: 'Todavía no hay partidas terminadas. ¡Jueguen la primera!', bot: ['Cerrar'] });
    const fila = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`, vic = QUIEN.filter(q => R.gana[q]).sort((a, b) => R.gana[b] - R.gana[a]), du = QUIEN.filter(q => R.duelos && R.duelos[q]).sort((a, b) => R.duelos[b] - R.duelos[a]);
    return carta({ titulo: 'Récords', ancha: 1, texto: `<ul class="rec">${fila('Partidas terminadas', R.partidas)}${vic.map(q => fila('Victorias de ' + nom(q), R.gana[q])).join('')}${R.cima ? fila('Cima más rápida', `ronda ${R.cima.n} · ${nom(R.cima.who)}`) : ''}${R.monedas ? fila('Más monedas al terminar', `${R.monedas.n} · ${nom(R.monedas.who)}`) : ''}${R.minis ? fila('Más minijuegos en una partida', `${R.minis.n} · ${nom(R.minis.who)}`) : ''}${du.map(q => fila('Duelos ganados por ' + nom(q), R.duelos[q])).join('')}</ul>`, bot: ['Cerrar'] });
  }

  /* ---------- pantalla de inicio ---------- */
  const ESTADOS = ['persona', 'maquina', 'no'], ETIQ = { persona: 'Persona', maquina: 'Máquina', no: 'No juega' }, MINIS = [[1, 'Cada ronda'], [2, 'Cada 2 rondas'], [3, 'Cada 3'], [0, 'Sin minijuegos']];
  const DIFS = ['Fáciles', 'Normales', 'Difíciles'];
  function pintaInicio() {
    const act = QUIEN.filter(q => conf.e[q] !== 'no');
    $('#slots').innerHTML = QUIEN.map(q => `<div class="slot" data-q="${q}" data-e="${conf.e[q]}" style="--c:${DEF[q].col}"><img src="${RET[q]}" alt=""><b>${DEF[q].name}</b><button type="button" class="est" data-a="est" aria-label="${DEF[q].name}: ${ETIQ[conf.e[q]]}. Clic para cambiar.">${ETIQ[conf.e[q]]}</button><button type="button" class="ropa" data-a="ropa">Cambiar ropa</button></div>`).join('');
    $('#largos').innerHTML = Object.keys(LARGO).map(k => `<button type="button" data-k="${k}" aria-pressed="${k === conf.largo}">${LARGO[k].n}</button>`).join('');
    $('#minis').innerHTML = MINIS.map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${k === conf.minis}">${n}</button>`).join('');
    const hayMaq = act.some(q => conf.e[q] === 'maquina'), pe = puedeEquipos(act.map(q => [q]));
    $('#opDif').hidden = !hayMaq; $('#difs').innerHTML = DIFS.map((n, k) => `<button type="button" data-k="${k}" aria-pressed="${k === conf.dif}">${n}</button>`).join('');
    $('#opEq').hidden = !pe; $('#equipos').innerHTML = [['Todos contra todos', false], ['Lucho y Yorka contra los demás', true]].map(([n, v]) => `<button type="button" data-k="${v ? 1 : 0}" aria-pressed="${!!conf.equipos === v}">${n}</button>`).join('');
    const l = LARGO[conf.largo]; $('#largoTxt').textContent = `${l.t} Cada estrella cuesta ${precioBase(conf.largo)} monedas. Máximo ${l.rondas} rondas.` + (pe && conf.equipos ? ' Por equipos: gana el equipo que ponga a alguien en la cima; si se acaban las rondas, el que sume más estrellas.' : '');
    const b = $('#bJugar'); b.disabled = act.length < 2; b.textContent = act.length < 2 ? 'Faltan jugadores' : '¡A jugar!';
    // los que juegan posan en la playa, de cara a la cámara
    QUIEN.forEach(q => { figs[q].visible = false; });
    act.forEach((q, i) => { const f = figs[q], x = 8.95 + i * 1.6 - (act.length - 4) * .2, z = 66.4 + (i % 2) * .5; f.visible = true; f.position.set(x, W.alto(x, z) + .02, z); f.base = f.position.y; f.mira = null; f.rumbo = PI; f.modo = null; f.flecha.visible = false; });
    escribir(CONF, conf);
  }
  function portada() { JG.vista('lugar', { x: 8.2, z: 62.5, dy: 2.6, d: 15, az: 0, el: -.03, vaiven: .07, foco: 70, ritmo: 2 }); JG.CAM.G.libre = false; }
  $('#slots').onclick = e => {
    const b = e.target.closest('button'), s = e.target.closest('.slot'); if (!b || !s) return; const q = s.dataset.q;
    if (b.dataset.a === 'est') { conf.e[q] = ESTADOS[(ESTADOS.indexOf(conf.e[q]) + 1) % 3]; son('toc'); pintaInicio(); }
    else { son('tic'); VESTIDOR.abre({ who: q, look: conf.look[q], alCerrar: (look, ok) => { if (!ok) return; conf.look[q] = look; JG.ponFig(q, look); pintaInicio(); } }); }
  };
  $('#largos').onclick = e => { const b = e.target.closest('button'); if (!b) return; conf.largo = b.dataset.k; son('toc'); pintaInicio(); };
  $('#minis').onclick = e => { const b = e.target.closest('button'); if (!b) return; conf.minis = +b.dataset.k; son('toc'); pintaInicio(); };
  $('#difs').onclick = e => { const b = e.target.closest('button'); if (!b) return; conf.dif = +b.dataset.k; son('toc'); pintaInicio(); };
  $('#equipos').onclick = e => { const b = e.target.closest('button'); if (!b) return; conf.equipos = b.dataset.k === '1'; son('toc'); pintaInicio(); };
  $('#bRec').onclick = () => { son('tic'); verRecords(); };
  $('#bRap').onclick = () => { conf.rapido = !conf.rapido; $('#bRap').setAttribute('aria-pressed', conf.rapido); escribir(CONF, conf); son('toc'); if (J && !J.fin) E.vel = conf.rapido && esIA(J.jug[J.turno]) ? 2.3 : 1; };
  $('#bJugar').onclick = () => { const l = QUIEN.filter(q => conf.e[q] !== 'no').map(q => [q, conf.e[q]]); if (l.length < 2) return; SON.despierta(); J = nuevaJ(conf.largo, l); son('puerta'); empieza(true); };
  $('#bCont').onclick = () => {
    const s = leer(CLAVE); if (!s || !LARGO[s.largo]) return; SON.despierta();
    J = { largo: s.largo, ronda: s.ronda, turno: s.turno, fin: null, cima: s.cima || 0, equipos: !!s.equipos, ev: s.ev || null, evProx: s.evProx || s.ronda + 2, evUlt: s.evUlt, cerrado: {}, cepos: s.cepos || {}, recta: s.recta || 0, miniUlt: s.miniUlt,
      est: Array.isArray(s.est) && s.est.length === 3 && s.est.every((id, z) => spots(z).includes(id)) ? s.est : sitiosIniciales(s.largo),
      jug: s.jug.filter(p => DEF[p.who] && N[p.nodo]).map(p => Object.assign({ n: DEF[p.who].name, look: conf.look[p.who], objs: [], lento: 0, eq: null, minis: 0, ganado: 0, duelos: 0, ventaja: null, ia: { prisa: 1 } }, p)) };
    J.jug.forEach(p => { p.objs = (p.objs || []).filter(o => OBJ[o]); if (p.ventaja && !VENTAJA[p.ventaja]) p.ventaja = null; });
    if (J.jug.length < 2) return; J.turno = Math.min(J.turno, J.jug.length - 1); son('puerta'); empieza(false);
  };
  $('#bMini').onclick = async () => {
    if (typeof MINI === 'undefined' || !MINI.lista.length) return; SON.despierta();
    const l = QUIEN.filter(q => conf.e[q] !== 'no'); if (l.length < 2) return;
    const i = await carta({ img: ico('duelo'), titulo: 'Minijuegos', texto: 'Elige uno para practicar. Aquí no se gana ni se pierde nada.', ancha: 1, bot: [...MINI.lista.map(m => ({ t: m.n, sub: m.d || '' })), 'Volver'] });
    const m = MINI.lista[i]; if (!m) return;
    $('#inicio').hidden = true; SON.musica(-1);
    await JG.minijuego(m.id, l.map(q => ({ who: q, look: conf.look[q], n: DEF[q].name, tipo: conf.e[q], col: DEF[q].col })), conf.mudo, conf.dif);
    $('#inicio').hidden = false;
  };

  /* ---------- menús ---------- */
  const CAL = JG.calidades || ['auto', 'alta', 'media', 'baja'], CALN = { auto: 'automática', ultra: 'ultra', alta: 'alta', media: 'media', baja: 'baja' };
  if (!CAL.includes(conf.calidad)) conf.calidad = 'auto';
  function pintaMenu() { $('#mSon').textContent = 'Sonidos: ' + (conf.mudo ? 'no' : 'sí'); $('#mMus').textContent = 'Música: ' + (conf.musica ? 'sí' : 'no'); $('#mCal').textContent = 'Calidad de imagen: ' + CALN[conf.calidad]; $('#mFull').textContent = 'Pantalla completa: ' + (document.fullscreenElement ? 'sí' : 'no'); }
  // pantalla completa (F): para la tele o para jugar sin la barra del navegador
  // En el iPhone no existe la pantalla completa para páginas (se logra agregándolo a la pantalla de inicio); si ya está así, el botón sobra.
  if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled) || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone) document.body.classList.add('sinFull');
  const pantalla = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) { } };
  $('#bFull').onclick = $('#mFull').onclick = () => { son('toc'); pantalla(); };
  document.addEventListener('fullscreenchange', () => { const v = !!document.fullscreenElement; $('#bFull').setAttribute('aria-pressed', v); $('#bFull').firstChild.textContent = v ? 'Salir de pantalla completa ' : 'Pantalla completa '; pintaMenu(); });
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '')) pantalla(); });
  const abreAyuda = () => { $('#ayuda').hidden = false; };
  const pausa = v => { if ($('#hud').hidden || JG.mini || EXPLORA.abierto) return; $('#menu').hidden = !v; if (v) pintaMenu(); HUD.pausa(v); };
  const cierraAyuda = () => { $('#ayuda').hidden = true; if (E.pausa) $('#menu').hidden = false; };
  $('#bComo').onclick = abreAyuda; $('#mAyuda').onclick = () => { $('#menu').hidden = true; abreAyuda(); }; $('#aCerrar').onclick = cierraAyuda;
  // explorar la isla sin jugar: desde la portada o desde la pausa (la partida se queda en pausa mientras tanto)
  $('#bExplora').onclick = () => { SON.despierta(); son('puerta'); $('#inicio').hidden = true; EXPLORA.abre({ alSalir: () => { $('#inicio').hidden = false; JG.CAM.G.libre = false; } }); };
  $('#mExplora').onclick = () => { son('puerta'); $('#menu').hidden = true; EXPLORA.abre({ alSalir: () => { $('#menu').hidden = false; pinta(); } }); };
  $('#bMenu').onclick = () => pausa(true); $('#mSeguir').onclick = () => pausa(false);
  $('#mSon').onclick = () => { conf.mudo = !conf.mudo; SON.conf(conf); escribir(CONF, conf); pintaMenu(); son('toc'); };
  $('#mMus').onclick = () => { conf.musica = !conf.musica; SON.conf(conf); escribir(CONF, conf); pintaMenu(); son('toc'); };
  $('#mCal').onclick = () => { conf.calidad = CAL[(CAL.indexOf(conf.calidad) + 1) % CAL.length]; JG.calidad(conf.calidad); escribir(CONF, conf); pintaMenu(); son('toc'); };
  $('#mSalir').onclick = () => location.reload();
  $('#fOtra').onclick = () => location.reload();
  const mapa = () => { if ($('#hud').hidden) return; const v = JG.verMapa(); $('#bIsla').setAttribute('aria-pressed', v); $('#bIsla').firstChild.textContent = v ? 'Volver ' : 'Ver isla '; };
  $('#bIsla').onclick = mapa; $('#mapa').onclick = mapa;
  E.teclas = e => {
    const k = e.key;
    if (E.saltar && (k === ' ' || k === 'Enter' || k === 'Escape')) { e.preventDefault(); E.saltar(); return; }
    if (k === 'Escape') { if (!$('#ayuda').hidden) cierraAyuda(); else pausa($('#menu').hidden); }
    else if (k === 'm' || k === 'M') mapa();
    else if (k === 'ArrowLeft') JG.CAM.gira(-.3); else if (k === 'ArrowRight') JG.CAM.gira(.3);
  };

  /* ---------- arranque ---------- */
  async function arranca() {
    SON.conf(conf); JG.calidad(conf.calidad);
    W = await JG.arma(conf.look); N = JG.N;
    const tb = W.tab;
    // lo que ofrece cada desvío (la carta del cruce agrega cuántas casillas son y a cuántas queda la estrella)
    RUTAS = {
      [tb.O[0].id]: { t: 'Cruzar a la isla de la Odisea', sub: 'El desvío más largo: el caballo de Troya y un tesoro de {12} monedas que te llevas con solo pasar, y una tienda. Cuidado con el cíclope.', img: ico('premio', 0, 'caballo') },
      [tb.AP[0].id]: { t: 'Ir al aeropuerto de la Playa', sub: 'La maleta perdida ({4} monedas al pasar) y un duelo. Con la estrella de la Playa y 6 monedas vuelas directo a La Altura (ahí te faltarán 2 ★).', img: ico('vuelo') },
      [tb.QR[0].id]: { t: 'Pasear por Querétaro', sub: 'La ofrenda ({10} monedas al pasar), las gorditas de la Cruz, una tienda y un duelo.', img: ico('lugar', 0, 'gorditas') },
      [tb.CR[0].id]: { t: 'Subir al cerro del Cristo', sub: 'Un mirador que da {5} monedas al pasar (y si caes ahí, tiras otra vez). Te saltas un bloqueo.', img: ico('premio', 0, 'mirador') },
      [tb.EA[0].id]: { t: 'Ir al aeropuerto de El Alto', sub: 'Otra maleta perdida ({4} monedas al pasar), un duelo y vuelos a la Playa. Te saltas una videollamada.', img: ico('vuelo') },
      [tb.MI[0].id]: { t: 'Bajar a la mina', sub: 'Una veta de plata que da {12} monedas al pasar… y un derrumbe. Te saltas el teleférico.', img: ico('premio', 0, 'veta') },
      [tb.Qc[0].id]: { t: 'La quebrada de las arañas', sub: 'El camino corto, pero con una telaraña.', img: ico('trampa', 0, 'telarana') },
      [tb.Ql[0].id]: { t: 'El camino largo', sub: 'Dos casillas más, sin telarañas y con un tesoro (si caes en él).', img: ico('premio', 0, 'tesoro') }
    };
    armaCruces(); DESVIO = new Set(['O', 'AP', 'QR', 'CR', 'EA', 'MI'].flatMap(k => (tb[k] || []).map(n => n.id)));
    $('#lista').innerHTML = Object.keys(TIPOS).map(k => `<li><img src="${ico(k, 1, k === 'trampa' ? 'ola' : k === 'premio' ? 'tesoro' : k === 'lugar' ? 'cine' : null)}" alt=""><span><b>${TIPOS[k].n}.</b> ${TIPOS[k].d}</span></li>`).join('');
    $('#listaObj').innerHTML = VENTA.map(k => `<li><img src="${HUD.icoObj(k)}" alt=""><span><b>${OBJ[k].n}</b> (${OBJ[k].$} monedas). ${OBJ[k].d}</span></li>`).join('');
    $('#bCont').hidden = !leer(CLAVE); $('#bMini').hidden = !(typeof MINI !== 'undefined' && MINI.lista.length);
    portada(); pintaInicio(); JG.CAM.corta(); $('#inicio').hidden = false; $('#carga').hidden = true;
  }

  // para pruebas desde la consola
  window.ISLA = {
    get J() { return J; }, get N() { return N; }, get W() { return W; }, JG, conf, LARGO, OBJ,
    turbo: v => { E.turbo = v; }, vel: v => { E.vel = v; }, REG, get CRUCES() { return CRUCES; },
    // cambia reglas para probar: ISLA.reglas({ REG: {...}, normal: { estrella: 15, rondas: 30 }, pide: [1, 2, 3] })
    reglas(o = {}) { Object.assign(REG, o.REG || {}); Object.keys(LARGO).forEach(k => { if (o[k]) Object.assign(LARGO[k], o[k]); }); if (o.pide) W.puertas.forEach((g, z) => { if (N[g] && o.pide[z] != null) N[g].pide = o.pide[z]; }); return { REG, LARGO }; }, truco: a => { truco = a; }, evento: id => nuevoEvento(id), finEvento: () => { quitaEvento(); pinta(); }, EVENTOS, records: verRecords,
    pon(i, nodo, monedas, estrellas, objs) { const p = J.jug[i]; if (nodo != null) { p.nodo = nodo; JG.coloca(figs[p.who], N[nodo]); } if (monedas != null) p.monedas = monedas; if (estrellas != null) p.estrellas = estrellas; if (objs) p.objs = objs; pinta(); },
    // juega partidas completas entre máquinas, sin animación, para afinar reglas; o = { minis } y devuelve un resumen con todo lo medido
    async sim(veces = 30, largo = 'normal', nj = 4, equipos = false, o = {}) {
      const res = [], sum = {}; E.turbo = true; const minis0 = conf.minis, eq0 = conf.equipos; conf.equipos = equipos; if (o.minis != null) conf.minis = o.minis;
      const tb = W.tab, grupo = new Array(N.length).fill('?'), GR = { P: 'Playa', O: 'Odisea', AP: 'Aeropuerto playa', QR: 'Querétaro', S1: 'Subida 1', V: 'Valle', CR: 'Cristo', S2: 'Subida 2', A: 'Altura', EA: 'El Alto', MI: 'Mina', Q: 'Quebrada', SP: 'Espiral' };
      Object.keys(GR).forEach(k => (tb[k] || []).forEach(n => { grupo[n.id] = GR[k]; })); grupo[tb.cima] = 'Espiral';
      const pasa = new Array(N.length).fill(0), cae = new Array(N.length).fill(0), cruce = {}, cruceL = {}, flujo = {}, estR = [], rEst = [[], [], [], [], [], []];
      let lidGana = 0, ultTop2 = 0, ultGana = 0, nMit = 0, volaron = 0, volaronGanan = 0; const lugarFin = {}, posFin = [];
      const rk = f => f.map((x, i) => i).sort((a, b) => f[b][4] - f[a][4] || f[b][1] - f[a][1] || f[b][2] - f[a][2] || f[b][3] - f[a][3]);
      for (let i = 0; i < veces; i++) {
        J = nuevaJ(largo, QUIEN.slice(0, nj).map(q => [q, 'maquina'])); L = LARGO[largo]; mide(); await corre(); premiosFinales();
        const ord = orden(), g = ord[0]; if (o.guarda) window.__ultJ = J;
        Object.keys(J.st || {}).forEach(k => { sum[k] = (sum[k] | 0) + J.st[k]; });
        J.pasa.forEach((v, k) => { pasa[k] += v; }); J.cae.forEach((v, k) => { cae[k] += v; });
        Object.keys(J.cruce).forEach(a => { const c = cruce[a] || (cruce[a] = {}); Object.keys(J.cruce[a]).forEach(t => { c[t] = (c[t] | 0) + J.cruce[a][t]; }); });
        Object.keys(J.cruceL || {}).forEach(a => { const c = cruceL[a] || (cruceL[a] = {}); Object.keys(J.cruceL[a]).forEach(t => { c[t] = (c[t] | 0) + J.cruceL[a][t]; }); });
        Object.keys(J.flujo).forEach(k => { flujo[k] = (flujo[k] || 0) + J.flujo[k]; });
        // estrellas por ronda (la última foto se repite hasta la ronda 40 para promediar parejo)
        for (let r = 0; r < 40; r++) { const fo = J.fotos[Math.min(r, J.fotos.length - 1)]; if (!fo) continue; estR[r] = (estR[r] || 0) + fo.reduce((x, y) => x + y[2], 0) / nj; }
        const yaE = J.jug.map(() => 0); J.compras.forEach(([r, pi]) => { if (yaE[pi] < 6) rEst[yaE[pi]++].push(r); });
        // remontadas: quién iba primero y último a media partida y dónde terminó
        const mid = J.fotos[Math.max(0, Math.floor(J.fotos.length / 2) - 1)];
        const porAs = [...J.jug].sort((a, b) => a.asiento - b.asiento);
        if (mid && !J.equipos) { const r0 = rk(mid), lid = porAs[r0[0]], ult = porAs[r0[r0.length - 1]]; nMit++; if (lid === g) lidGana++; if (ult === g) ultGana++; if (ord.indexOf(ult) < 2) ultTop2++; }
        J.jug.forEach(p => { const k = ord.indexOf(p); (lugarFin[p.who] = lugarFin[p.who] || [0, 0, 0, 0])[k]++; if (p.volo) { volaron++; if (k === 0) volaronGanan++; } });
        res.push({ fin: J.fin, ronda: J.ronda, gana: g.who, asiento: g.asiento, eq: J.equipos ? ordenEq()[0].e : -1, estrellas: J.jug.map(p => p.estrellas).join(''), zonas: J.jug.map(p => N[p.nodo].zona).join(''), monedas: J.jug.map(p => p.monedas).join(',') });
      }
      E.turbo = false; J = null; conf.minis = minis0; conf.equipos = eq0;
      const c = res.filter(r => r.fin === 'cima'), rs = c.map(r => r.ronda).sort((a, b) => a - b), q = k => rs[Math.min(rs.length - 1, Math.floor(rs.length * k))], por = {}; Object.keys(sum).forEach(k => { por[k] = +(sum[k] / veces).toFixed(2); });
      const med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
      // uso de cada parte del tablero: entradas por casilla y por partida
      const uso = {}; Object.values(GR).forEach(gn => { const ids = N.filter(n => grupo[n.id] === gn).map(n => n.id); if (ids.length) uso[gn] = +(ids.reduce((x, k) => x + pasa[k], 0) / ids.length / veces).toFixed(2); });
      // cruces: cuántas veces se eligió cada opción
      const cruces = Object.keys(cruce).map(a => { const tot = Object.values(cruce[a]).reduce((x, y) => x + y, 0), n = N[a]; return { en: +a, zona: grupo[a], tot: +(tot / veces).toFixed(2), op: Object.keys(cruce[a]).map(t => ({ a: +t, n: N[t].tipo === 'puerta' ? 'puerta' : grupo[t] !== grupo[a] ? grupo[t] : 'seguir (' + grupo[t] + ')', pct: Math.round(cruce[a][t] / tot * 100), libre: cruceL[a] ? Math.round((cruceL[a][t] | 0) / Object.values(cruceL[a]).reduce((x, y) => x + y, 0) * 100) : null })), nLibre: cruceL[a] ? +(Object.values(cruceL[a]).reduce((x, y) => x + y, 0) / veces).toFixed(2) : 0 }; });
      const fl = {}; Object.keys(flujo).forEach(k => { fl[k] = +(flujo[k] / veces / nj).toFixed(1); });
      return { veces, largo, minis: o.minis != null ? o.minis : minis0, cima: c.length, pctCima: Math.round(c.length / veces * 100), rondasMin: rs[0], rondasP10: q(.1), rondasMed: q(.5), rondasP90: q(.9), rondasMax: rs[rs.length - 1], rondaMedia: +(res.reduce((x, r) => x + r.ronda, 0) / veces).toFixed(1),
        asientos: [0, 1, 2, 3].slice(0, nj).map(a => res.filter(r => r.asiento === a).length).join(' '), quien: QUIEN.slice(0, nj).map(q => q + ' ' + res.filter(r => r.gana === q).length).join(', '), lugarFin,
        equipos: equipos ? [0, 1].map(e => res.filter(r => r.eq === e).length).join(' ') : '', monedasMed: med(res.map(r => r.monedas.split(',').reduce((x, y) => x + +y, 0) / nj)),
        estrellasPorRonda: estR.map(x => +(x / veces).toFixed(2)), rondaDeEstrella: rEst.map(a => a.length ? med(a) : null), compradasPorJugador: +(rEst.reduce((x, a) => x + a.length, 0) / veces / nj).toFixed(2),
        liderMitadGana: nMit ? Math.round(lidGana / nMit * 100) : null, ultimoMitadTop2: nMit ? Math.round(ultTop2 / nMit * 100) : null, ultimoMitadGana: nMit ? Math.round(ultGana / nMit * 100) : null,
        flujoPorJugador: fl, uso, cruces, volaron: +(volaron / veces).toFixed(2), volaronGanan: volaron ? Math.round(volaronGanan / volaron * 100) : null, porPartida: por, muestra: res.slice(0, 2) };
    }
  };
  arranca();
})();
