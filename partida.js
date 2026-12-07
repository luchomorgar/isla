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
    rapida: { n: 'Rápida', rondas: 14, estrella: 8, dados: 2, t: 'Todos tiran dos dados. Las estrellas cuestan 8 monedas.' },
    normal: { n: 'Normal', rondas: 28, estrella: 12, dados: 1, t: 'Un dado por turno. Las estrellas cuestan 12 monedas.' },
    larga: { n: 'Larga', rondas: 40, estrella: 20, dados: 1, t: 'Un dado por turno. Las estrellas cuestan 20 monedas.' }
  };
  const OBJ = {
    botas: { n: 'Botas veloces', d: 'Avanzas 3 casillas más de lo que saques.', $: 3 },
    doble: { n: 'Dado doble', d: 'Tiras un dado más y se suman.', $: 5 },
    escudo: { n: 'Casco', d: 'Te salva de la próxima trampa o robo. Se usa solo.', $: 6 },
    trucado: { n: 'Dado a elección', d: 'Tú eliges el número, del 1 al 6.', $: 10 }
  }, VENTA = ['botas', 'doble', 'escudo', 'trucado'], MOCHILA = 3;
  const PREMIOS = { 1: [10], 2: [10, 3], 3: [10, 5, 2], 4: [10, 6, 3, 1] };
  const CLAVE = 'isla.partida.v2', CONF = 'isla.conf.v2';
  const leer = k => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const conf = Object.assign({ e: {}, look: {}, largo: 'normal', minis: 2, mudo: false, musica: true, calidad: 'auto' }, leer(CONF));
  QUIEN.forEach((q, i) => { if (!conf.e[q]) conf.e[q] = i < 2 ? 'persona' : 'maquina'; conf.look[q] = Object.assign(FIG.lookBase(q), conf.look[q]); });
  if (!LARGO[conf.largo]) conf.largo = 'normal';
  const icoC = {}, ico = (t, pide, sub) => { const k = t + (pide || '') + (sub || ''); return icoC[k] || (icoC[k] = TABLERO.icono(t, pide, sub).toDataURL()); };

  let J = null, L = LARGO.normal, W = null, N = null, truco = [], RUTAS = {};
  const esIA = p => p.tipo === 'maquina';
  const hayPersonas = () => J && J.jug.some(p => p.tipo === 'persona');

  /* ---------- lo que se ve ---------- */
  function pinta(cambio) {
    if (E.turbo || !J) return;
    $('#ronda').innerHTML = `Ronda <b>${J.ronda}</b> de ${L.rondas}`;
    $('#jug').innerHTML = J.jug.map((p, i) => `<div class="pj${i === J.turno ? ' act' : ''}${p.pierde ? ' zz' : ''}${p === cambio ? ' pum' : ''}" style="--c:${DEF[p.who].col}"><img class="ret" src="${RET[p.who]}" alt=""><div class="dat"><b>${p.n}</b><span class="es">${'<u>★</u>'.repeat(p.estrellas)}${'★'.repeat(Math.max(0, 3 - p.estrellas))}</span></div><div class="ob">${p.objs.map(o => `<img src="${HUD.icoObj(o)}" alt="${OBJ[o].n}" title="${OBJ[o].n}">`).join('')}</div><div class="mo">${p.monedas}</div></div>`).join('');
    mapita();
  }
  const mapita = () => { if (J && !E.turbo) HUD.mapaPinta(J.jug.map((p, i) => { const f = figs[p.who]; return { x: f.position.x, z: f.position.z, col: DEF[p.who].col, letra: p.n[0], act: i === J.turno }; })); };
  let mapT = 0; JG.cadaCuadro(t => { if (t - mapT > .25) { mapT = t; mapita(); } });
  const cara = (p, g, ms = 1400) => { if (E.turbo) return; const f = figs[p.who]; f.gesto(g); clearTimeout(f.gt); f.gt = setTimeout(() => f.gesto('feliz'), ms / E.vel); };
  const pose = (p, m, ms = 1400) => { if (E.turbo) return; const f = figs[p.who]; f.modo = m; clearTimeout(f.mt); f.mt = setTimeout(() => { f.modo = null; }, ms / E.vel); };
  function paga(p, n, callado) {
    const antes = p.monedas; p.monedas = Math.max(0, p.monedas + n); const d = p.monedas - antes;
    if (d) { HUD.flota(figs[p.who], (d > 0 ? '+' : '−') + Math.abs(d), d > 0 ? 'mas' : 'menos'); if (!callado) son(d > 0 ? 'moneda' : 'malo'); cara(p, d > 0 ? 'feliz' : 'triste'); }
    pinta(p); return d;
  }
  const todos = n => J.jug.forEach((p, i) => paga(p, n, i > 0));
  const ultimo = () => [...J.jug].sort((a, b) => N[a.nodo].rango - N[b.nodo].rango || a.estrellas - b.estrellas || a.monedas - b.monedas)[0];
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
  // ¿le conviene a la máquina brincar a `dest`? (le acerca a la estrella que le falta, o a la puerta)
  function conviene(p, dest) {
    const z = N[p.nodo].zona, g = N[W.puertas[z]]; if (!g) return false;
    const objs = p.estrellas < g.pide ? N.filter(n => n.zona === z && n.tipo === 'estrella') : N.filter(n => n.next.includes(g.id)); if (!objs.length) return false;
    const d = id => Math.min(...objs.map(o => dist(id, o.id)));
    return d(dest) < d(p.nodo);
  }
  // por dónde sigue desde la casilla a
  async function elegir(p, a) {
    if (a.next.length < 2) return a.next[0];
    const gid = a.next.find(id => N[id].tipo === 'puerta');
    if (gid != null) {
      const g = N[gid], otro = a.next.find(id => id !== gid);
      if (p.estrellas >= g.pide) { if (esIA(p) || !(await carta({ img: ico('puerta', g.pide), titulo: `Puerta a ${ZONAS[g.zona]}`, texto: `Ya tienes ${g.pide === 1 ? 'la estrella' : 'las ' + g.pide + ' estrellas'} que pide. ¿Subes?`, bot: ['Subir', 'Quedarme aquí'] }))) return gid; }
      else aviso(`La puerta a ${ZONAS[g.zona]} pide ${g.pide} ★. ${p.n} tiene ${p.estrellas}.`, 1100);
      return otro;
    }
    if (esIA(p)) {
      let w = a.next.map(id => RUTAS[id] ? RUTAS[id].ia(p) : null); const s = w.reduce((x, y) => x + (y || 0), 0); w = w.map(x => x == null ? Math.max(0, 1 - s) : x);
      let r = Math.random() * w.reduce((x, y) => x + y, 0); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return a.next[i]; } return a.next[0];
    }
    const i = await carta({ titulo: '¿Por dónde vas?', ancha: 1, bot: a.next.map(id => RUTAS[id] || { t: 'Seguir derecho', sub: `El camino de siempre por ${ZONAS[a.zona]}.` }) });
    return a.next[i];
  }
  // dónde caería si avanza k casillas por el camino de siempre (para que la máquina piense)
  function simula(p, k) {
    let id = p.nodo, estrella = false;
    for (let i = 0; i < k; i++) {
      const a = N[id], gid = a.next.find(x => N[x].tipo === 'puerta'); if (!a.next.length) break;
      id = gid != null && p.estrellas >= N[gid].pide ? gid : a.next.find(x => x !== gid);
      if (N[id].tipo === 'estrella') estrella = true; if (N[id].tipo === 'cima') break;
    }
    return { n: N[id], estrella };
  }
  function valor(p, k) {
    const { n, estrella } = simula(p, k), t = n.tipo; let v = k * .4;
    if (t === 'cima') return 100;
    if (estrella && p.estrellas < 3 && p.monedas >= L.estrella) v += 10;
    v += t === 'premio' ? 9 : t === 'azul' ? 3 : t === 'roja' ? -3 : t === 'robo' ? 4 : t === 'sorpresa' ? 1 : t === 'trampa' ? (p.objs.includes('escudo') ? -2 : -9) : 0;
    return v;
  }

  /* ---------- casillas ---------- */
  async function ofreceEstrella(p) {
    const c = L.estrella;
    if (p.estrellas >= 3) return;
    if (p.monedas < c) { if (!esIA(p)) await aviso(`La estrella cuesta ${c} monedas. A ${p.n} le faltan ${c - p.monedas}.`, 1400); return; }
    if (!esIA(p) && await carta({ img: ico('estrella'), titulo: 'Poste de estrella', texto: `¿Compras una estrella por ${c} monedas? Tienes ${p.monedas}.`, bot: ['Comprar', 'No, gracias'] })) return;
    paga(p, -c, true); p.estrellas++; son('estrella'); HUD.flota(figs[p.who], '★', 'mas'); pinta(p);
    await festejo(p, `${p.n} consigue su estrella número ${p.estrellas}.`, 1800);
  }
  function iaCompra(p) {
    const g = N[W.puertas[N[p.nodo].zona]], reserva = g && p.estrellas < g.pide ? L.estrella : 0, hay = p.monedas - reserva, tiene = o => p.objs.includes(o);
    if (hay >= 10 && !tiene('trucado') && Math.random() < .45) return 'trucado';
    if (hay >= 6 && !tiene('escudo') && N[p.nodo].zona >= 2 && Math.random() < .7) return 'escudo';
    if (hay >= 5 && Math.random() < .8) return 'doble';
    if (hay >= 3 && Math.random() < .6) return 'botas';
    return null;
  }
  async function tienda(p) {
    const n = N[p.nodo];
    if (p.objs.length >= MOCHILA) { if (!esIA(p)) await aviso(`La mochila de ${p.n} está llena (${MOCHILA} objetos).`, 1200); return; }
    if (p.monedas < OBJ.botas.$) { if (!esIA(p)) await aviso('Tienda: lo más barato cuesta 3 monedas.', 1100); return; }
    let pick;
    if (esIA(p)) pick = iaCompra(p);
    else {
      const i = await carta({ img: ico('tienda'), titulo: 'Tienda', texto: `Tienes <b>${p.monedas}</b> ${p.monedas === 1 ? 'moneda' : 'monedas'} y ${MOCHILA - p.objs.length} ${MOCHILA - p.objs.length === 1 ? 'lugar' : 'lugares'} en la mochila.`, ancha: 1, bot: [...VENTA.map(id => ({ t: OBJ[id].n, sub: OBJ[id].d, img: HUD.icoObj(id), der: OBJ[id].$, dis: p.monedas < OBJ[id].$ })), 'No comprar'] });
      pick = VENTA[i];
    }
    if (!pick) return;
    efecto('tienda', n); paga(p, -OBJ[pick].$, true); p.objs.push(pick); son('compra'); pinta(p);
    await aviso(`${p.n} compra: ${OBJ[pick].n}.`, 1200);
  }
  async function regala(p, por) {
    if (p.objs.length >= MOCHILA) { paga(p, 6); return aviso(`${por} Como su mochila está llena, ${p.n} recibe 6 monedas.`, 1700); }
    const o = elige(['doble', 'doble', 'botas', 'botas', 'escudo', 'trucado']); p.objs.push(o); son('objeto'); pinta(p); cara(p, 'wow');
    return aviso(`${por} ${p.n} recibe: ${OBJ[o].n}.`, 1700);
  }
  async function ofreceViaje(p, tele) {
    const n = N[p.nodo], cuesta = tele ? 3 : 0;
    if (n.otro == null || p.monedas < cuesta) { if (tele && !esIA(p)) await aviso('El teleférico cuesta 3 monedas y no te alcanza.', 1300); return false; }
    let si;
    if (esIA(p)) si = conviene(p, n.otro) && (!tele || p.monedas >= 3 + (p.estrellas < 3 ? L.estrella : 0));
    else si = !(await carta(tele ? { img: ico('teleferico'), titulo: 'Estación del teleférico', texto: 'Por 3 monedas cruzas la ciudad por el aire hasta la otra estación. ¿Te subes?', bot: ['Subir', 'No'] }
      : { img: ico('trufi'), titulo: 'Parada de trufi', texto: 'El trufi te lleva gratis a la otra parada del valle. ¿Te subes?', bot: ['Subir', 'No'] }));
    if (!si) return false;
    if (cuesta) paga(p, -cuesta, true);
    efecto(tele ? 'teleferico' : 'trufi', n); aviso(tele ? `${p.n} cruza en teleférico.` : `${p.n} se sube al trufi.`, 1300);
    await viaje(p, n.otro, tele ? 11 : 6, tele ? 1.9 : 1.5); return true;
  }
  const quitaEscudo = p => { const i = p.objs.indexOf('escudo'); if (i < 0) return false; p.objs.splice(i, 1); pinta(p); return true; };
  async function robar(p) {
    const riv = J.jug.filter(q => q !== p && q.monedas > 0).sort((a, b) => b.monedas - a.monedas);
    if (!riv.length) return aviso('Nadie tiene monedas. No hay nada que robar.', 1300);
    let v = riv[0];
    if (!esIA(p) && riv.length > 1) v = riv[await carta({ img: ico('robo'), titulo: 'Casilla de robo', texto: '¿A quién le quitas 4 monedas?', bot: riv.map(q => ({ t: q.n, sub: `Tiene ${mon(q.monedas)}${q.objs.includes('escudo') ? ' y un casco' : ''}.`, img: RET[q.who] })) })];
    efecto('robo', N[p.nodo]);
    if (quitaEscudo(v)) { son('toc'); cara(v, 'guiño', 1600); return aviso(`${p.n} quiso robarle a ${v.n}, pero su casco lo protege.`, 1700); }
    const n = Math.min(4, v.monedas); paga(v, -n, true); paga(p, n); cara(v, 'triste'); son('risa');
    await aviso(elige([`${p.n} le quita ${mon(n)} a ${v.n}.`, `${p.n} le quita ${mon(n)} a ${v.n}. Sin rencores.`, `${v.n} pierde ${mon(n)}. Se las llevó ${p.n}.`]), 1500);
  }
  const CARTAS = [
    { t: '¡Cayó la quincena!', x: 'Depósito recibido. Ganas 8 monedas.', f: p => paga(p, 8) },
    { t: 'Mercado alcista', x: 'Hoy todo sube. Todos ganan 3 monedas.', f: () => todos(3) },
    { t: 'Mercado bajista', x: 'Hoy todo baja. Todos pierden 3 monedas.', f: () => todos(-3) },
    { t: 'Auditoría', x: 'Encontraron algo raro en tus gastos. Pierdes 5 monedas.', f: p => paga(p, -5) },
    { t: 'Bono de productividad', x: 'Alguien sí trabajó este mes. Ganas 5 monedas.', f: p => paga(p, 5) },
    { t: 'Racha ganadora', x: 'Estás en racha. Tiras el dado otra vez.', f: p => { p.otra = 1; cara(p, 'wow'); } },
    { t: 'Se cayó el sistema', x: 'Hay que repetir el trámite. Retrocedes 3 casillas.', f: p => atras(p, 3, 'triste') },
    { t: 'Dividendos', x: 'Tus estrellas pagan: 3 monedas por cada estrella que tengas (y 1 de consuelo si no tienes).', f: p => paga(p, p.estrellas ? 3 * p.estrellas : 1) },
    { t: 'Aguinaldo adelantado', x: 'Quien va más atrás recibe 6 monedas.', f: () => paga(ultimo(), 6) },
    { t: 'Regalo de la casa', x: 'Te tocó un objeto gratis.', f: p => regala(p, '') },
    { t: 'Día de suerte', x: 'Encuentras una billetera con 6 monedas… y nadie la reclama.', f: p => paga(p, 6) }
  ];
  const TRAMPA = {
    ola: { x: p => `¡Ola gigante! Arrastra a ${p.n} 3 casillas atrás.`, f: p => atras(p, 3) },
    derrumbe: { x: p => `¡Derrumbe! ${p.n} retrocede 4 casillas.`, f: p => atras(p, 4) },
    bloqueo: { x: p => `Hay bloqueo en el camino. ${p.n} pierde su siguiente turno.`, f: p => { p.pierde = 1; }, pose: 'triste' },
    telarana: { x: p => `${p.n} quedó pegado en la telaraña y pierde su siguiente turno.`, f: p => { p.pierde = 1; } },
    ciclope: { x: p => `El cíclope cobra peaje: ${p.n} pierde 6 monedas.`, f: p => { paga(p, -6); } },
    videollamada: { x: p => `Videollamada sorpresa. ${p.n} va distraído: su siguiente dado solo saca 1, 2 o 3.`, f: p => { p.lento = 1; }, pose: 'triste' },
    lava: { x: p => `¡Lava! ${p.n} regresa a la entrada del volcán.`, f: p => viaje(p, W.entradaVolcan, 9, 1.6) }
  };
  const PREMIO = {
    tesoro: { x: p => `¡Un tesoro! ${p.n} gana 10 monedas.`, f: p => { paga(p, 10, true); son('monedas'); } },
    quincena: { x: p => `¡Cayó la quincena! ${p.n} cobra 8 monedas.`, f: p => { paga(p, 8, true); son('monedas'); } },
    caballo: { x: () => '', f: p => regala(p, 'El caballo de Troya traía un regalo.') },
    mirador: { x: p => `Desde el mirador se ve todo. ${p.n} gana 5 monedas y vuelve a tirar.`, f: p => { paga(p, 5); p.otra = 1; } }
  };
  async function trampa(p, n) {
    const t = TRAMPA[n.sub] || TRAMPA.ola, f = figs[p.who];
    JG.vista('evento', n); const s = efecto(n.sub, n); son(n.sub === 'ola' ? 'ola' : 'trampa');
    if (quitaEscudo(p)) { cara(p, 'guiño', 1800); await aviso(`¡${SUBS[n.sub]}! El casco salva a ${p.n}.`, Math.max(1700, s * 900)); JG.vista('sigue', f); return; }
    cara(p, 'triste', 2800); pose(p, t.pose || 'cae', 1500);
    aviso(t.x(p), 2400); await espera(Math.max(1200, Math.min(2300, s * 650)));
    JG.vista('sigue', f); await t.f(p); pinta(); await espera(650);
  }
  async function premio(p, n) {
    const t = PREMIO[n.sub] || PREMIO.tesoro, f = figs[p.who];
    JG.vista('evento', n); const s = efecto(n.sub, n); cara(p, 'wow', 2400); pose(p, 'festeja', 1800);
    if (t.x(p)) aviso(t.x(p), 2300);
    await espera(Math.max(900, Math.min(1900, s * 550))); await t.f(p); await espera(900); JG.vista('sigue', f);
  }
  async function caer(p) {
    const n = N[p.nodo], t = n.tipo;
    if (t === 'azul') { paga(p, 3); await espera(600); }
    else if (t === 'roja') { paga(p, -3); await espera(600); }
    else if (t === 'sorpresa') { const c = elige(CARTAS); await carta({ img: ico('sorpresa'), titulo: c.t, texto: c.x, bot: ['Seguir'], sola: esIA(p) }); await c.f(p); await espera(650); }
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
      const b = N[to]; if (!E.turbo) await JG.camina(f, a, b); p.nodo = to; k--; HUD.pasos(k); son('paso');
      if (b.tipo === 'cima') { p.gano = 1; llegaCima(p); break; }
      if (b.tipo === 'puerta') { son('puerta'); cara(p, 'wow'); HUD.zona(ZONAS[b.zona], LEMA[b.zona]); musica(b.zona); aviso(`¡${p.n} sube a ${ZONAS[b.zona]}!`, 1300); }
      if (b.tipo === 'estrella' || b.tipo === 'tienda' || b.tipo === 'teleferico') HUD.pasos(0);   // el globito de pasos estorba en los acercamientos
      if (b.tipo === 'estrella') await ofreceEstrella(p);
      if (b.tipo === 'tienda') await tienda(p);
      if (b.tipo === 'teleferico' && k > 0 && await ofreceViaje(p, true)) { k = 0; p.viajo = 1; }
      HUD.pasos(k);
    }
    HUD.pasos(0); acomoda(p.nodo);
  }

  /* ---------- el dado y los objetos ---------- */
  function iaObjeto(p) {
    const tiene = o => p.objs.includes(o), z = N[p.nodo].zona, g = N[W.puertas[z]], prisa = z === 3 || !g || p.estrellas >= g.pide;
    if (tiene('trucado')) { let mejor = 1, v = -99, suma = 0; for (let k = 1; k <= 6; k++) { const x = valor(p, k); suma += x; if (x > v) { v = x; mejor = k; } } if (v >= 50 || v - suma / 6 >= 5) return ['trucado', mejor]; }
    if (tiene('doble') && Math.random() < (prisa ? .85 : .25)) return ['doble'];
    if (tiene('botas') && Math.random() < (prisa ? .8 : .2)) return ['botas'];
    return [null];
  }
  async function tirar(p) {
    const f = figs[p.who]; let usa = null, pedido = 0;
    if (esIA(p)) { await espera(650); [usa, pedido] = iaObjeto(p); }
    else usa = await HUD.tirar([...new Set(p.objs)].filter(o => o !== 'escudo').map(o => ({ id: o, n: OBJ[o].n, d: OBJ[o].d, img: HUD.icoObj(o) })));
    if (usa) { p.objs.splice(p.objs.indexOf(usa), 1); pinta(p); son('objeto'); aviso(`${p.n} usa: ${OBJ[usa].n}.`, 1000); }
    if (usa === 'trucado' && !esIA(p)) pedido = 1 + await carta({ img: HUD.icoObj('trucado'), titulo: 'Dado a elección', texto: '¿Qué número quieres?', bot: ['1', '2', '3', '4', '5', '6'] });
    const nd = L.dados + (usa === 'doble' ? 1 : 0); let vals = Array.from({ length: nd }, () => 1 + azar(6));
    if (usa === 'trucado') vals[0] = pedido || 1 + azar(6);
    if (p.lento) { p.lento = 0; vals = vals.map(v => Math.ceil(v / 2)); }
    if (truco.length) { vals = [Math.min(6, truco.shift())]; }
    let total = vals.reduce((a, b) => a + b, 0) + (usa === 'botas' ? 3 : 0);
    if (!E.turbo) { JG.tw(.36, k => { f.fig.position.y = Math.sin(k * PI) * .55; }); await JG.tiraDados(f, vals, usa === 'botas' ? `${total - 3}+3` : total); }
    return total;
  }
  async function turno(p) {
    const f = figs[p.who]; if (p.gano) return; HUD.foco = f; pinta();
    QUIEN.forEach(q => { figs[q].flecha.visible = q === p.who && !E.turbo; figs[q].mira = null; });
    f.mira = f.rumbo; JG.CAM.G.yaw = .38; JG.vista('sigue', f); musica(N[p.nodo].zona);
    if (p.pierde) { p.pierde = 0; cara(p, 'triste', 2200); pose(p, 'triste', 2000); await carta({ img: RET[p.who], titulo: 'Turno perdido', texto: `${p.n} sigue atorado y no tira esta vez.`, bot: ['Ni modo'], sola: esIA(p) }); pinta(); return; }
    await aviso(`Turno de ${p.n}`, 800);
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
      const m = elige(MINI.lista);
      await carta({ img: ico('estrella'), titulo: '¡Minijuego!', texto: `<b>${m.n}</b><br>${m.d || ''}<br><small>Premios: ${PREMIOS[nj].join(', ')} monedas. Quien gana se lleva además un dado doble.</small>`, bot: ['¡Vamos!'] });
      SON.musica(-1);
      orden = await JG.minijuego(m.id, J.jug.map(p => ({ who: p.who, look: p.look, n: p.n, tipo: p.tipo, col: DEF[p.who].col })), conf.mudo);
      if (!Array.isArray(orden) || orden.length !== nj) orden = J.jug.map((_, i) => i);
      JG.verMapa(false); JG.vista('isla'); musica(N[J.jug[0].nodo].zona);
    }
    const pr = PREMIOS[nj]; orden.forEach((ix, lugar) => { const p = J.jug[ix]; p.monedas += pr[lugar] || 0; });
    const g = J.jug[orden[0]]; let extra = ''; if (g.objs.length < MOCHILA) { g.objs.push('doble'); extra = ` ${g.n} se lleva también un dado doble.`; }
    pinta(); son('monedas');
    if (!E.turbo && hayPersonas()) await carta({ titulo: 'Resultado del minijuego', texto: `<ol class="podio">${orden.map((ix, lugar) => `<li style="--c:${DEF[J.jug[ix].who].col}"><img src="${RET[J.jug[ix].who]}" alt=""><b>${J.jug[ix].n}</b><span>+${pr[lugar] || 0}</span></li>`).join('')}</ol>${extra}`, bot: ['Seguir'] });
  }
  async function finRonda() {
    if (J.ronda >= L.rondas) { J.fin = 'rondas'; return; }
    if (conf.minis > 0 && J.ronda % conf.minis === 0) await minijuego();
    J.ronda++; pinta();
    if (J.ronda === L.rondas) await aviso('¡Última ronda!', 1500); else if (L.rondas - J.ronda === 4) await aviso('Quedan 5 rondas.', 1300);
  }
  async function corre() {
    while (!J.fin) {
      guardar();
      await turno(J.jug[J.turno]);
      if (++J.turno >= J.jug.length) { J.turno = 0; if (J.cima) { J.fin = 'cima'; break; } await finRonda(); }
    }
  }
  const baraja = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const nuevaJ = (largo, lista) => ({ largo, ronda: 1, turno: 0, fin: null, jug: baraja(lista).map(([who, tipo]) => ({ who, tipo, n: DEF[who].name, look: conf.look[who], monedas: 10, estrellas: 0, nodo: W.inicio, pierde: 0, lento: 0, objs: [] })) });
  function guardar() {
    if (E.turbo || !J || J.fin) return;
    escribir(CLAVE, { v: 2, largo: J.largo, ronda: J.ronda, turno: J.turno, cima: J.cima || 0, jug: J.jug.map(p => ({ who: p.who, tipo: p.tipo, monedas: p.monedas, estrellas: p.estrellas, nodo: p.nodo, pierde: p.pierde || 0, lento: p.lento || 0, objs: p.objs, gano: p.gano || 0 })) });
  }
  const orden = () => [...J.jug].sort((a, b) => (b.gano | 0) - (a.gano | 0) || (a.gano && b.gano ? b.monedas - a.monedas : 0) || N[b.nodo].rango - N[a.nodo].rango || b.estrellas - a.estrellas || b.monedas - a.monedas);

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
    if (nueva) await paseo();
    $('#hud').hidden = false; JG.vista('sigue', figs[J.jug[J.turno].who]); pinta();
    await corre(); final();
  }
  let fuegos = 0;
  function final() {
    try { localStorage.removeItem(CLAVE); } catch (e) { }
    if (E.turbo) return;
    const r = orden(), g = r[0], f = figs[g.who];
    $('#hud').hidden = true; HUD.foco = null; HUD.pasos(0); JG.verMapa(false);
    QUIEN.forEach(q => { figs[q].flecha.visible = false; });
    J.jug.forEach(p => { const x = figs[p.who]; clearTimeout(x.gt); clearTimeout(x.mt); x.gesto(p === g ? 'risa' : 'triste'); x.modo = p === g ? 'festeja' : 'triste'; x.mira = null; });
    JG.vista('lugar', { x: f.position.x, z: f.position.z, dy: 1.25, d: 7.5, az: f.rotation.y + .3, el: .1, giro: .16, ritmo: 2.2, foco: 30 });
    if (J.fin === 'cima') { const n = N[W.cima]; efecto('cima', n); fuegos = setInterval(() => efecto('cima', n), 5200); }
    $('#fTit').textContent = J.fin === 'cima' ? `¡${g.n} conquistó el volcán!` : `¡Gana ${g.n}!`;
    const arriba = r.filter(p => p.gano).length;
    $('#fSub').textContent = J.fin !== 'cima' ? 'Se acabaron las rondas y era quien iba más arriba.' : arriba > 1 ? `Llegaron ${arriba} a la cima en la ronda ${J.ronda}. Gana quien traía más monedas.` : `Llegó a la cima en la ronda ${J.ronda}.`;
    $('#fLista').innerHTML = r.map((p, i) => `<li style="--c:${DEF[p.who].col}"><img src="${RET[p.who]}" alt=""><b>${i + 1}. ${p.n}</b><span>${p.gano ? 'La cima' : ZONAS[N[p.nodo].zona]} · ${'★'.repeat(p.estrellas) || 'sin ★'} · ${mon(p.monedas)}</span></li>`).join('');
    $('#confeti').innerHTML = Array.from({ length: 44 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ffc93d', '#3b9cf2', '#ec5f8f', '#2fbf6b', '#a66bf0', '#ff7a59'][i % 6]};animation-duration:${2.4 + Math.random() * 2.4}s;animation-delay:${-Math.random() * 4}s"></i>`).join('');
    $('#fin').hidden = false; SON.musica(-1); son('gana');
  }

  /* ---------- pantalla de inicio ---------- */
  const ESTADOS = ['persona', 'maquina', 'no'], ETIQ = { persona: 'Persona', maquina: 'Máquina', no: 'No juega' }, MINIS = [[1, 'Cada ronda'], [2, 'Cada 2 rondas'], [3, 'Cada 3'], [0, 'Sin minijuegos']];
  function pintaInicio() {
    const act = QUIEN.filter(q => conf.e[q] !== 'no');
    $('#slots').innerHTML = QUIEN.map(q => `<div class="slot" data-q="${q}" data-e="${conf.e[q]}" style="--c:${DEF[q].col}"><img src="${RET[q]}" alt=""><b>${DEF[q].name}</b><button type="button" class="est" data-a="est" aria-label="${DEF[q].name}: ${ETIQ[conf.e[q]]}. Clic para cambiar.">${ETIQ[conf.e[q]]}</button><button type="button" class="ropa" data-a="ropa">Cambiar ropa</button></div>`).join('');
    $('#largos').innerHTML = Object.keys(LARGO).map(k => `<button type="button" data-k="${k}" aria-pressed="${k === conf.largo}">${LARGO[k].n}</button>`).join('');
    $('#minis').innerHTML = MINIS.map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${k === conf.minis}">${n}</button>`).join('');
    const l = LARGO[conf.largo]; $('#largoTxt').textContent = `${l.t} Máximo ${l.rondas} rondas.`;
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
  $('#bJugar').onclick = () => { const l = QUIEN.filter(q => conf.e[q] !== 'no').map(q => [q, conf.e[q]]); if (l.length < 2) return; SON.despierta(); J = nuevaJ(conf.largo, l); son('puerta'); empieza(true); };
  $('#bCont').onclick = () => {
    const s = leer(CLAVE); if (!s || !LARGO[s.largo]) return; SON.despierta();
    J = { largo: s.largo, ronda: s.ronda, turno: s.turno, fin: null, cima: s.cima || 0, jug: s.jug.filter(p => DEF[p.who] && N[p.nodo]).map(p => Object.assign({ n: DEF[p.who].name, look: conf.look[p.who], objs: [], lento: 0 }, p)) };
    if (J.jug.length < 2) return; J.turno = Math.min(J.turno, J.jug.length - 1); son('puerta'); empieza(false);
  };
  $('#bMini').onclick = async () => {
    if (typeof MINI === 'undefined' || !MINI.lista.length) return; SON.despierta();
    const l = QUIEN.filter(q => conf.e[q] !== 'no'); if (l.length < 2) return; $('#inicio').hidden = true; SON.musica(-1);
    await JG.minijuego(MINI.lista[0].id, l.map(q => ({ who: q, look: conf.look[q], n: DEF[q].name, tipo: conf.e[q], col: DEF[q].col })), conf.mudo);
    $('#inicio').hidden = false;
  };

  /* ---------- menús ---------- */
  const CAL = ['auto', 'alta', 'media', 'baja'], CALN = { auto: 'automática', alta: 'alta', media: 'media', baja: 'baja' };
  function pintaMenu() { $('#mSon').textContent = 'Sonidos: ' + (conf.mudo ? 'no' : 'sí'); $('#mMus').textContent = 'Música: ' + (conf.musica ? 'sí' : 'no'); $('#mCal').textContent = 'Calidad de imagen: ' + CALN[conf.calidad]; }
  const abreAyuda = () => { $('#ayuda').hidden = false; };
  const pausa = v => { if ($('#hud').hidden || JG.mini) return; $('#menu').hidden = !v; if (v) pintaMenu(); };
  $('#bComo').onclick = abreAyuda; $('#mAyuda').onclick = () => { $('#menu').hidden = true; abreAyuda(); }; $('#aCerrar').onclick = () => { $('#ayuda').hidden = true; };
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
    if (k === 'Escape') { if (!$('#ayuda').hidden) $('#ayuda').hidden = true; else pausa($('#menu').hidden); }
    else if (k === 'm' || k === 'M') mapa();
    else if (k === 'ArrowLeft') JG.CAM.gira(-.3); else if (k === 'ArrowRight') JG.CAM.gira(.3);
  };

  /* ---------- arranque ---------- */
  async function arranca() {
    SON.conf(conf); JG.calidad(conf.calidad);
    W = await JG.arma(conf.look); N = JG.N;
    const tb = W.tab;
    RUTAS = {
      [tb.O[0].id]: { t: 'Cruzar a la isla de la Odisea', sub: 'Un desvío largo con estrella, tesoro y el caballo de Troya. Cuidado con el cíclope.', img: ico('premio', 0, 'caballo'), ia: p => p.estrellas < 3 ? .4 : .08 },
      [tb.CR[0].id]: { t: 'Subir al cerro del Cristo', sub: 'Un desvío corto con estrella y un mirador con premio.', img: ico('premio', 0, 'mirador'), ia: p => p.estrellas < 3 ? .5 : .12 },
      [tb.Q[2].id]: { t: 'La quebrada de las arañas', sub: 'El camino corto. Hay una telaraña más.', img: ico('trampa', 0, 'telarana'), ia: () => .6 },
      [tb.Q[5].id]: { t: 'El camino largo', sub: 'Dos casillas más, tranquilo y con un tesoro.', img: ico('premio', 0, 'tesoro'), ia: () => .4 }
    };
    $('#lista').innerHTML = Object.keys(TIPOS).map(k => `<li><img src="${ico(k, 1, k === 'trampa' ? 'ola' : k === 'premio' ? 'tesoro' : null)}" alt=""><span><b>${TIPOS[k].n}.</b> ${TIPOS[k].d}</span></li>`).join('');
    $('#listaObj').innerHTML = VENTA.map(k => `<li><img src="${HUD.icoObj(k)}" alt=""><span><b>${OBJ[k].n}</b> (${OBJ[k].$} monedas). ${OBJ[k].d}</span></li>`).join('');
    $('#bCont').hidden = !leer(CLAVE); $('#bMini').hidden = !(typeof MINI !== 'undefined' && MINI.lista.length);
    portada(); pintaInicio(); JG.CAM.corta(); $('#inicio').hidden = false; $('#carga').hidden = true;
  }

  // para pruebas desde la consola
  window.ISLA = {
    get J() { return J; }, get N() { return N; }, get W() { return W; }, JG, conf, LARGO, OBJ,
    turbo: v => { E.turbo = v; }, vel: v => { E.vel = v; }, truco: a => { truco = a; },
    pon(i, nodo, monedas, estrellas, objs) { const p = J.jug[i]; if (nodo != null) { p.nodo = nodo; JG.coloca(figs[p.who], N[nodo]); } if (monedas != null) p.monedas = monedas; if (estrellas != null) p.estrellas = estrellas; if (objs) p.objs = objs; pinta(); },
    async sim(veces = 30, largo = 'normal', nj = 4) {   // juega partidas completas entre máquinas, sin animación, para afinar reglas
      const res = []; E.turbo = true; const minis0 = conf.minis;
      for (let i = 0; i < veces; i++) { J = nuevaJ(largo, QUIEN.slice(0, nj).map(q => [q, 'maquina'])); L = LARGO[largo]; await corre(); const g = orden()[0]; res.push({ fin: J.fin, ronda: J.ronda, gana: g.who, asiento: J.jug.indexOf(g), estrellas: J.jug.map(p => p.estrellas).join(''), zonas: J.jug.map(p => N[p.nodo].zona).join(''), monedas: J.jug.map(p => p.monedas).join(',') }); }
      E.turbo = false; J = null; conf.minis = minis0;
      const c = res.filter(r => r.fin === 'cima'), rs = c.map(r => r.ronda).sort((a, b) => a - b);
      return { veces, cima: c.length, rondasMin: rs[0], rondasMed: rs[rs.length >> 1], rondasMax: rs[rs.length - 1], asientos: [0, 1, 2, 3].slice(0, nj).map(a => res.filter(r => r.asiento === a).length).join(' '), monedasMed: res.map(r => r.monedas.split(',').reduce((x, y) => x + +y, 0) / nj).sort((a, b) => a - b)[res.length >> 1], muestra: res.slice(0, 2) };
    }
  };
  arranca();
})();
