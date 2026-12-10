'use strict';
/* Las reglas del juego: una carrera de la playa al cráter del volcán. Turnos, casillas, cruces con atajo, cartas sorpresa,
   minijuegos con dados de premio, eventos, la máquina que juega sola y las pantallas de inicio, pausa y final.
   El motor (mover, cámara, dados) está en juego.js. */
(() => {
  const { $, espera, aviso, carta } = HUD, E = HUD.E, PI = Math.PI, view = $('#view');
  const DEF = FIG.DEF, QUIEN = JG.QUIEN, SUBS = TABLERO.SUBS, SUBD = TABLERO.SUBD, ZONAS = TABLERO.ZONAS, TIPOS = TABLERO.TIPOS, figs = JG.figs, RET = JG.RET;
  const azar = n => Math.floor(Math.random() * n), elige = a => a[azar(a.length)], cas = n => n + (n === 1 ? ' casilla' : ' casillas'), cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const son = k => { if (!E.turbo) SON.e(k); }; E.son = son;
  const LEMA = ['Arena, palmeras y olas traviesas', 'La eterna primavera', 'La ciudad en las nubes', 'Telarañas, lava y el cráter'];
  // tope: rondas de seguridad (si se llega, gana quien vaya más adelante; casi nunca pasa)
  const LARGO = {
    rapida: { n: 'Rápida', dados: 3, tope: 40, t: 'Tres dados por turno.' },
    normal: { n: 'Normal', dados: 2, tope: 60, t: 'Dos dados por turno.' },
    larga: { n: 'Larga', dados: 1, tope: 99, t: 'Un dado por turno.' }
  };
  // lo que se afina con las simulaciones (ISLA.reglas lo deja cambiar desde la consola)
  const REG = {
    premios: { 1: [], 2: ['oro'], 3: ['oro', 'plata'], 4: ['oro', 'plata', 'bronce'] },   // dado de premio del minijuego por lugar
    orden: 1,        // cada ronda empieza quien va más atrás
    consuelo: 1,     // quien va hasta atrás solo saca cartas buenas
    vuelo: 6,        // con este número o más en el dado, el avión de la Playa te lleva al comienzo de El Alto
    aterriza: null,  // (pruebas) otra casilla donde bajar del avión; si no, la del tablero (el comienzo de El Alto)
    caeAtajo: [2, 3, 4],   // al entrar a cada atajo se tira un dado: con este número o menos se cae y se queda en el cruce
    azul: 2, roja: 2, premio: 4, tele: 10, trufi: 3,
    riesgo: { lucho: .55, yorka: .42, santi: .62, rubi: .5 },   // qué tanto le gustan los atajos a cada quien (la máquina)
    prem2v2: 'plata',                          // 2 contra 2: cada ganador se lleva este dado
    prem1v3: { solo: 'oro', trio: 'bronce' },  // 1 contra 3: si gana el que va solo, este dado; si gana el trío, este para cada uno
    solo1v3: .5,     // (simulación) qué tan seguido gana el que va solo
    formatoSigue: { '2v2': .94, '1v3': .4 },   // con colores: si quedan 2 y 2 (o 3 y 1), qué tan seguido se juega así; si no, la moneda dice «todos contra todos»
    equiposMini: .5, // por equipos (Lucho y Yorka contra los demás, con 4): qué tan seguido el minijuego es 2 contra 2 con esos equipos
    apuesta: [2, 4, 6],   // las casillas que se pueden apostar en un duelo
    simFormatos: false    // (simulación) hacer como si todos los minijuegos aceptaran todos los formatos
  };
  const DADO = { oro: { n: 'Dado de oro', d: 'del 4 al 9', base: 4 }, plata: { n: 'Dado de plata', d: 'del 3 al 8', base: 3 }, bronce: { n: 'Dado de bronce', d: 'del 2 al 7', base: 2 } }, RDADO = ['bronce', 'plata', 'oro'];
  const CLAVE = 'isla.partida.v6', CONF = 'isla.conf.v2', REC = 'isla.records.v2', ALB = 'isla.album.v1';
  const leer = k => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const conf = Object.assign({ e: {}, look: {}, largo: 'normal', minis: 2, mudo: false, musica: true, calidad: 'auto', dif: 1, rapido: false, equipos: false, tuto: 0 }, leer(CONF));
  QUIEN.forEach((q, i) => { if (!conf.e[q]) conf.e[q] = i < 2 ? 'persona' : 'maquina'; conf.look[q] = Object.assign(FIG.lookBase(q), conf.look[q]); });
  if (!LARGO[conf.largo]) conf.largo = 'normal';
  const icoC = {}, ico = (t, sub) => { const k = t + (sub || ''); return icoC[k] || (icoC[k] = TABLERO.icono(t, 0, sub).toDataURL()); };
  // dibujo de un dado de premio (para las cartas y la ayuda)
  const icoDado = k => icoC['d' + k] || (icoC['d' + k] = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), col = { oro: ['#ffc93d', '#7a4a00'], plata: ['#dfe7f0', '#3d4a5c'], bronce: ['#dd9455', '#5a2e0c'], normal: ['#fffdf6', '#2b2530'] }[k];
    x.fillStyle = col[0]; x.beginPath(); x.roundRect(14, 14, 100, 100, 24); x.fill(); x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.18)'; x.stroke();
    x.fillStyle = col[1]; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 62px Fredoka, Nunito, sans-serif'; x.fillText(k === 'normal' ? '6' : String(DADO[k].base + 5), 64, 68);
    return c.toDataURL();
  })());

  let J = null, L = LARGO.normal, W = null, N = null, truco = [], META = 1, CR = [];
  const esIA = p => p.tipo === 'maquina';
  const hayPersonas = () => J && J.jug.some(p => p.tipo === 'persona');
  const ev = id => !!(J && J.ev && J.ev.id === id);
  const cerrado = (a, b) => !!(J && J.cerrado && J.cerrado[a + '>' + b]);
  const rival = (p, q) => q !== p && !(J.equipos && q.eq === p.eq);
  const paso = p => p.gano ? META + 1 : N[p.nodo].paso;
  const st = k => { if (J) (J.st = J.st || {})[k] = (J.st[k] | 0) + 1; };
  const mide = () => { if (J && !J.pasa && N) { J.pasa = new Array(N.length).fill(0); J.cae = new Array(N.length).fill(0); J.cruce = {}; J.fotos = []; J.tramo = []; J.duel = {}; J.colSt = {}; } };
  // las reacciones de los muñecos (gestos.js): se piden y no se esperan, salvo cuando conviene
  const gesto = (p, tipo, extra) => { if (E.turbo || typeof GESTO === 'undefined' || !GESTO.reacciona) return Promise.resolve(); try { return Promise.resolve(GESTO.reacciona(figs[p.who], tipo, extra)).catch(() => {}); } catch (e) { return Promise.resolve(); } };
  const REAC = { caida: 'derrumbe', socavon: 'derrumbe' };   // trampas nuevas con la reacción de una parecida
  const nombresEq = e => { const l = J.jug.filter(p => p.eq === e).map(p => p.n); return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || ''; };
  const lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || '';
  const ella = p => DEF[p.who] && DEF[p.who].sexo === 'm';
  // lo que hizo cada quien en la carrera (para los premios del final): suma(p, 'trampas'), suma(p, 'retro', 5)…
  const suma = (p, k, v = 1) => { if (!p || !v) return; const e = p.e || (p.e = {}); e[k] = (e[k] || 0) + v; };

  /* ---------- los equipos de color para los minijuegos (con 4 jugadores) ----------
     La casilla donde caíste con el dado decide tu equipo: las buenas (azul, premio, trufi, teleférico, casco) = equipo azul;
     las malas (roja, trampa, zorro, bajada) = equipo rojo; las demás no tienen color y el equipo sale al azar al empezar el minijuego. */
  const COLOR = { azul: 'azul', premio: 'azul', trufi: 'azul', teleferico: 'azul', tienda: 'azul', roja: 'rojo', trampa: 'rojo', robo: 'rojo', bajada: 'rojo' };
  const colorDe = n => (n && COLOR[n.tipo]) || null;
  const usaColores = () => !!J && !J.equipos && J.jug.length === 4 && conf.minis > 0;
  const NOMF = { libre: 'Todos contra todos', '2v2': '2 contra 2', '1v3': '1 contra 3' }, COLEQ = { azul: '#2f7bf5', rojo: '#f03e3e', rosa: '#ec5f8f' }, NOMEQ = { azul: 'Equipo azul', rojo: 'Equipo rojo', rosa: 'Equipo rosa' };
  // qué formatos acepta un minijuego (def.formatos; si no dice nada, solo todos contra todos)
  const formatosDe = m => { try { const d = (MINI.def && MINI.def(m.id)) || (MINI.reg && MINI.reg[m.id]) || m, f = (d && d.formatos) || m.formatos; return Array.isArray(f) && f.length ? f : ['libre']; } catch (e) { return ['libre']; } };
  const minisPara = f => typeof MINI === 'undefined' ? [] : MINI.lista.filter(m => (REG.simFormatos && E.turbo) || formatosDe(m).includes(f));

  /* ---------- el álbum de los mejores momentos ----------
     momento(tipo, p, o) apunta lo que pasó y, si vale la pena, saca una foto del juego (o.tras ms después, en segundo plano) o usa o.foto.
     Se quedan las 8 mejores fotos (con un poco de variedad); se guardan aparte de la partida (ALB) y, si no caben, se sigue sin fotos. */
  const PESO = { crater: 100, vuelo: 90, derrumbe: 76, lava: 66, caida: 62, tele: 52, bajada: 56, atajoOk: 50, atajoCae: 46, duelo: 44, mini: 46, lider: 50 };
  const MAXF = 8;
  const pie = (t, p, o = {}) => {
    const n = p.n, q = o.q ? o.q.n : '';
    switch (t) {
      case 'crater': return elige([`¡${n} entra al cráter y gana la carrera!`, `¡Cráter! ${n} llega primero y la isla entera aplaude.`]);
      case 'vuelo': return elige([`¡${n} vuela ${o.k} casillas y baja en paracaídas sobre El Alto!`, `Pasajero ${n}, salte por favor: ¡${o.k} casillas de un solo vuelo!`]);
      case 'derrumbe': return elige([`¡Derrumbe! ${n} rueda cerro abajo como pelota de fútbol.`, `${n} estaba tan cerca del cráter… y el cerro dijo que no.`]);
      case 'lava': return elige([`¡Quema, quema! ${n} sale corriendo de la lava.`, `${n} pisó lava. Vuelve al pie del volcán con los pies calientes.`]);
      case 'caida': return elige([`${n} se va al barranco y de vuelta al cruce.`, `El atajo era corto, pero el barranco era hondo. ¿Verdad, ${n}?`]);
      case 'tele': return elige([`${n} sube al teleférico y ni se despeina: ¡+${o.k}!`, `Vista panorámica para ${n}: diez casillas sin caminar.`]);
      case 'bajada': return elige([`El teleférico se regresa con ${n} adentro. ¡Ida y vuelta!`, `${n} se subió al teleférico equivocado.`]);
      case 'atajoOk': return elige([`${n} cruza ${o.nom} sin un rasguño.`, `${n} se arriesga por ${o.nom}… ¡y le sale perfecto!`]);
      case 'atajoCae': return elige([`La orilla se desmorona bajo ${n}. ¡Ni entró al atajo!`, `${n} quiso tomar ${o.nom} y la orilla no aguantó.`]);
      case 'duelo': return o.k >= 6 ? `${n} apuesta ${o.k} casillas contra ${q}… ¡y se lleva todo!` : `${n} le gana el duelo a ${q}: +${o.k} casillas.`;
      case 'mini': return o.txt || `${n} gana ${o.m}. ¡Nadie lo paró!`;
      case 'lider': return elige([`${n} pasa al primer lugar. ¡Todos a perseguirlo!`.replace('perseguirlo', ella(p) ? 'perseguirla' : 'perseguirlo'), `Nuevo líder en la carrera: ¡${n}!`]);
    }
    return n;
  };
  function momento(t, p, o = {}) {
    if (!J || !p) return; const m = { t, who: p.who, r: J.ronda, cap: o.cap || pie(t, p, o), peso: PESO[t] || 30 };
    (J.mom = J.mom || []).push({ t, who: p.who, r: J.ronda }); if (J.mom.length > 60) J.mom.shift();
    if (E.turbo) return;
    const al = J.album || (J.album = []), vale = x => x.peso - 14 * al.filter(y => y !== x && y.t === x.t).length - (x.t === 'lider' ? 6 * al.filter(y => y.t === 'lider').length : 0);
    if (al.length >= MAXF && vale(m) <= Math.min(...al.map(vale))) return;
    const pon = foto => {
      if (!foto || !J || J.album !== al) return; m.foto = foto; al.push(m);
      while (al.length > MAXF) { const peor = al.reduce((a, b) => vale(b) < vale(a) ? b : a); al.splice(al.indexOf(peor), 1); }
      guardaAlbum();
    };
    if (o.foto) pon(o.foto); else setTimeout(() => JG.captura(560, .74, o.vista ? null : p.who, o.enc).then(pon), (o.tras || 250) / E.vel);
  }
  function guardaAlbum() {
    if (!J || !J.id) return; const fotos = (J.album || []).map(x => ({ t: x.t, who: x.who, r: x.r, cap: x.cap, peso: x.peso, foto: x.foto }));
    try { localStorage.setItem(ALB, JSON.stringify({ id: J.id, fotos })); } catch (e) { try { localStorage.removeItem(ALB); } catch (e2) { } }
  }

  /* ---------- lo que se ve ---------- */
  const orden = () => [...J.jug].sort((a, b) => (b.gano | 0) - (a.gano | 0) || paso(b) - paso(a) || a.asiento - b.asiento);
  function pinta(cambio) {
    if (E.turbo || !J) return;
    $('#ronda').innerHTML = `Ronda <b>${J.ronda}</b>${J.recta ? '<i>Recta final</i>' : ''}`; $('#ronda').classList.toggle('recta', !!J.recta);
    HUD.evento(J.ev ? { n: EVENTOS[J.ev.id].n, r: J.ev.hasta - J.ronda + 1, id: J.ev.id } : null);
    const pos = orden(), colOn = usaColores(), TITC = { azul: 'Equipo azul en el próximo minijuego', rojo: 'Equipo rojo en el próximo minijuego', nada: 'Sin color: su equipo sale al azar en el próximo minijuego' };
    $('#jug').innerHTML = J.jug.map((p, i) => {
      const ce = colOn ? p.col || 'nada' : '';
      const k = Math.min(META, Math.round(paso(p))), pct = Math.min(100, paso(p) / META * 100), lug = pos.indexOf(p) + 1, d = p.dado && DADO[p.dado];
      const chips = (d ? `<i class="dp ${p.dado}" title="${d.n}: ${d.d}. Se usa en su próximo turno.">${d.base}-${d.base + 5}</i>` : '') + (p.casco ? `<img src="${HUD.icoObj('escudo')}" alt="Casco" title="Casco: le salva de la próxima trampa">` : '') + (p.pierde ? '<i class="zz" title="Pierde su próximo turno">sin turno</i>' : '') + (p.uno ? '<i class="zz" title="Su próximo tiro es con un solo dado">1 dado</i>' : '');
      return `<div class="pj${i === J.turno ? ' act' : ''}${p.pierde ? ' zz' : ''}${p === cambio ? ' pum' : ''}${J.equipos ? ' eq' + p.eq : ''}${ce ? ' ce-' + ce : ''}" style="--c:${DEF[p.who].col}"><img class="ret" src="${RET[p.who]}" alt="">${ce ? `<i class="eqc" title="${TITC[ce]}">${ce === 'nada' ? '?' : ''}</i>` : ''}<div class="dat"><b>${p.n}<em class="lug">${lug}.º</em></b><span class="cas">${p.gano ? '¡En el cráter!' : `Casilla ${k} de ${META}`}</span><span class="barra"><i style="width:${pct.toFixed(1)}%"></i></span></div><div class="ob">${chips}</div></div>`;
    }).join('');
    J.jug.forEach(p => JG.aroEquipo(p.who, colOn && !p.gano ? p.col : null));
    mapita();
  }
  const mapita = () => { if (J && !E.turbo && !EXPLORA.abierto) HUD.mapaPinta(J.jug.map((p, i) => { const f = figs[p.who]; return { x: f.position.x, z: f.position.z, col: DEF[p.who].col, letra: p.n[0], act: i === J.turno }; })); };
  let mapT = 0; JG.cadaCuadro(t => { if (t - mapT > .25) { mapT = t; mapita(); } });
  const cara = (p, g, ms = 1400) => { if (E.turbo) return; const f = figs[p.who]; f.gesto(g); clearTimeout(f.gt); f.gt = setTimeout(() => f.gesto('feliz'), ms / E.vel); };
  const pose = (p, m, ms = 1400) => { if (E.turbo) return; const f = figs[p.who]; f.modo = m; clearTimeout(f.mt); f.mt = setTimeout(() => { f.modo = null; }, ms / E.vel); };
  const acomoda = (id, salvo) => { if (!E.turbo) JG.acomoda(N[id], J.jug.filter(p => p.nodo === id && p !== salvo && !p.gano).map(p => figs[p.who])); };
  const efecto = (nombre, n) => { if (E.turbo) return 0; const f = W.efectos[nombre]; if (!f) return 0; try { return +f(n) || 0; } catch (e) { console.error('efecto ' + nombre, e); return 0; } };
  const musica = z => { if (!E.turbo) SON.musica(z); };
  const dice = (txt, ms = 1700) => E.turbo ? Promise.resolve() : aviso(txt, ms);
  const sigueA = p => { if (!E.turbo) JG.vista('sigue', figs[p.who]); };

  /* ---------- moverse ---------- */
  // casillas que faltan para el cráter por el camino (desde un atajo, por el atajo)
  const alCrater = id => { let k = 0; for (let n = N[id]; n && n.tipo !== 'cima' && k < 999; n = N[n.next[0]]) k++; return k; };
  // a dónde llega quien avanza (o retrocede) k casillas sin elegir: por el camino
  const adelante = (id, k) => { let n = N[id]; for (let i = 0; i < k && n.next.length; i++) { const b = N[n.next[0]]; if (b.tipo === 'cima') break; n = b; } return n.id; };
  const atrasDe = (id, k) => { let n = N[id]; for (let i = 0; i < k && n.prev >= 0 && n.tipo !== 'salida'; i++) n = N[n.prev]; return n.id; };
  function entraZona(p, a, b) {
    if (b.zona === a.zona || E.turbo) return;
    if (b.zona > a.zona) { son('nivel'); gesto(p, 'puerta'); HUD.zona(ZONAS[b.zona], LEMA[b.zona], true); }
    musica(b.zona);
  }
  // o.forzado: lo empuja una casilla o una carta (no elige en los cruces, sigue el camino, y nunca entra al cráter)
  async function avanzar(p, k, o = {}) {
    const f = figs[p.who]; if (!o.forzado) HUD.pasos(k); acomoda(p.nodo, p);
    while (k > 0) {
      const a = N[p.nodo]; if (!a.next.length || (o.borde && a.id === W.tab.borde)) break;
      let to = a.next[0];
      if (a.next.length > 1 && !o.forzado) { to = await elegir(p, a); if (to === a.next[1] && !(await cruzaAtajo(p, a))) break; }
      const b = N[to]; if (b.tipo === 'cima' && (o.forzado || o.borde)) break;
      if (!E.turbo) await JG.camina(f, a, b, o.forzado ? { vel: 12 } : undefined);
      p.nodo = to; k--; if (!o.forzado) HUD.pasos(k); son('paso'); if (J.pasa) J.pasa[to]++;
      if (b.tipo === 'cima') { p.gano = 1; break; }
      entraZona(p, a, b); if (b.id === W.entradaVolcan) await rectaFinal(p);
    }
    if (!o.forzado) HUD.pasos(0); acomoda(p.nodo);
  }
  async function retroceder(p, k) {
    acomoda(p.nodo, p); const f = figs[p.who];
    for (let i = 0; i < k; i++) { const b = N[p.nodo], pv = b.prev; if (pv < 0 || b.tipo === 'salida') break; if (!E.turbo) await JG.camina(f, N[pv], b, { atras: 1, modo: 'cae', vel: 13 }); son('paso'); p.nodo = pv; }
    acomoda(p.nodo);
  }
  async function viaje(p, to, h = 9, dur = 1.5) { const a = p.nodo, f = figs[p.who]; son('viaje'); acomoda(a, p); if (!E.turbo) await JG.salta(f, N[to], dur, h); p.nodo = to; acomoda(to); if (!E.turbo && N[to].zona !== N[a].zona) { HUD.zona(ZONAS[N[to].zona], LEMA[N[to].zona], N[to].zona > N[a].zona); musica(N[to].zona); } }
  // un empujón de k casillas (k < 0: para atrás), con su número flotando y la cara de cada quien
  async function mueve(p, k) {
    if (!k) return; const f = figs[p.who];
    if (!E.turbo) { HUD.flota(f, (k > 0 ? '+' : '−') + Math.abs(k), k > 0 ? 'mas' : 'menos'); son(k > 0 ? 'nivel' : 'malo'); cara(p, k > 0 ? 'risa' : 'triste'); }
    if (k > 0) await avanzar(p, k, { forzado: 1 }); else { const a = paso(p); pose(p, 'cae', 900); await retroceder(p, -k); suma(p, 'retro', a - paso(p)); }
    if (!E.turbo && N[p.nodo].paso >= N[W.entradaVolcan].paso) await rectaFinal(p);
  }
  const mejorDado = (a, b) => !a ? b : !b ? a : RDADO.indexOf(a) >= RDADO.indexOf(b) ? a : b;
  function darDado(p, k) { p.dado = mejorDado(p.dado, k); if (!E.turbo) { son('objeto'); gesto(p, 'objeto', { id: 'doble' }); } }

  /* ---------- los cruces: el camino largo y seguro o el atajo peligroso ---------- */
  const tramoDe = (id, une) => { const l = []; for (let n = N[id]; n && n.id !== une && l.length < 80; n = N[n.next[0]]) l.push(n); return l; };
  function resumen(l) {
    const tr = l.filter(n => n.tipo === 'trampa'), ay = l.filter(n => ['premio', 'trufi', 'teleferico', 'tienda'].includes(n.tipo) || (n.tipo === 'lugar' && n.sub !== 'cine')), cuenta = a => { const m = {}; a.forEach(n => { const k = n.sub ? SUBS[n.sub] : TIPOS[n.tipo].n; m[k] = (m[k] | 0) + 1; }); return Object.entries(m).map(([k, v]) => v > 1 ? v + ' × ' + k.toLowerCase() : k.toLowerCase()).join(', '); };
    return (tr.length ? `Peligros: ${cuenta(tr)}.` : 'Sin trampas.') + (ay.length ? ` Ayudas: ${cuenta(ay)}.` : '');
  }
  async function elegir(p, a) {
    const c = CR.find(x => x.n === a.id); if (!c || a.next.length < 2) return a.next[0];
    let to;
    if (cerrado(a.id, a.next[1])) { to = a.next[0]; if (!E.turbo) await dice(`El atajo está cerrado: ${EVENTOS[J.ev.id].n.toLowerCase()}.`, 1300); }
    else if (esIA(p)) to = iaCruce(p, c);
    else {
      const i = await carta({ titulo: '¿Por dónde vas?', ancha: 1, img: ico('cruce'), bot: [
        { t: 'Camino: ' + c.cam, img: ico('azul'), sub: `<b>${cas(c.largo)}</b> hasta juntarse con el atajo. Más largo, pero más seguro. ${resumen(tramoDe(a.next[0], c.une))}` },
        { t: 'Atajo peligroso: ' + c.nom, img: ico('trampa', 'caida'), sub: `<b>${cas(c.corto)}</b>. Mucho más corto, pero peligroso: al entrar tiras un dado y con ${['', '1', '1 o 2', '1, 2 o 3', 'del 1 al 4'][caeCon(a)]} te caes y te quedas aquí. ${resumen(tramoDe(a.next[1], c.une))}` }] });
      to = a.next[i === 1 ? 1 : 0];
    }
    if (J.cruce) { const r = J.cruce[a.id] || (J.cruce[a.id] = {}); r[to] = (r[to] | 0) + 1; }
    (p.enCruce = p.enCruce || []).push({ c: c.n, une: c.une, at: to === a.next[1] ? 1 : 0, t0: p.turnos | 0 });
    if (to === a.next[1]) suma(p, 'atajoIn'); else suma(p, 'camino');
    if (!E.turbo) { const r = to === a.next[1]; aviso(r ? `¡${p.n} se arriesga por el atajo!` : `${p.n} sigue por el camino.`, 1100); if (r) cara(p, 'wow', 1200); }
    return to;
  }
  // al entrar al atajo: un dado; con poco, la orilla se desmorona y se queda en el cruce sin avanzar más este turno
  const caeCon = a => REG.caeAtajo[CR.findIndex(x => x.n === a.id)] || 2;
  async function cruzaAtajo(p, a) {
    const m = caeCon(a), v = 1 + azar(6);
    if (!E.turbo) { await dice(`Para entrar al atajo, ${p.n} tira un dado: con ${m === 2 ? '1 o 2' : m === 3 ? '1, 2 o 3' : 'del 1 al 4'} se cae.`, 1500); await JG.tiraDados(figs[p.who], [v], String(v)); }
    if (v > m) { if (!E.turbo) { cara(p, 'risa'); son('nivel'); } return true; }
    st('caeAtajo'); if (J.cruce) { const r = J.cruce[a.id]; r.cae = (r.cae | 0) + 1; }
    suma(p, 'atajoCae'); (p.enCruce || []).forEach(x => { if (x.c === a.id) x.f = 1; });
    const cr = CR.find(x => x.n === a.id); momento('atajoCae', p, { nom: cr ? cr.nom : 'el atajo', tras: 700 });
    if (!E.turbo) { efecto('derrumbe', a); gesto(p, 'trampa', { sub: 'derrumbe' }); cara(p, 'triste', 2000); pose(p, 'cae', 1200); await dice(`¡La orilla se desmorona! ${p.n} se queda en el cruce.`, 1800); }
    return false;
  }
  // la máquina: cada quien con su gusto por el riesgo; quien va atrás se arriesga más y quien va adelante, menos (más en difícil)
  function iaCruce(p, c) {
    const lider = Math.max(...J.jug.filter(q => rival(p, q)).map(paso), 0), atras = lider - paso(p), k = [0, .6, 1][conf.dif] ?? .6;
    const q = cl(p.ia.riesgo + k * (cl(atras / 45, 0, .25) - (atras <= 0 ? .12 : 0)), .28, .72);
    return Math.random() < q ? N[c.n].next[1] : N[c.n].next[0];
  }

  /* ---------- las casillas ---------- */
  // quien va justo delante (el rival más cercano que va adelante), y el que va primero
  const justoDelante = p => J.jug.filter(q => rival(p, q) && !q.gano && paso(q) > paso(p)).sort((a, b) => paso(a) - paso(b))[0];
  const primero = p => J.jug.filter(q => rival(p, q) && !q.gano && paso(q) > paso(p)).sort((a, b) => paso(b) - paso(a))[0];
  async function trampa(p, n) {
    const s = n.sub; st('trampa'); efecto(s === 'socavon' || s === 'caida' ? 'derrumbe' : s, n);
    if (p.casco) { p.casco = 0; suma(p, 'casco'); pinta(p); cara(p, 'guiño', 1800); son('objeto'); await dice(`${SUBS[s]}: ¡el casco salva a ${p.n}!`, 1700); return; }
    suma(p, 'trampas'); gesto(p, 'trampa', { sub: REAC[s] || s }); cara(p, 'triste', 2000);
    if (s === 'derrumbe' || s === 'lava' || s === 'caida') momento(s, p, { tras: 650 });
    await dice(`${SUBS[s]}: ${SUBD[s]}`, 1900);
    const a0 = paso(p);
    if (s === 'ola') await mueve(p, -4);
    else if (s === 'trading') await mueve(p, -5);
    else if (s === 'videollamada') p.uno = 1;
    else if (s === 'derrumbe') { await viaje(p, W.tab.aeropuerto[1], 16, 2.2); suma(p, 'retro', a0 - paso(p)); }
    else if (s === 'lava') { await viaje(p, W.entradaVolcan, 10, 1.6); suma(p, 'retro', a0 - paso(p)); }
    else if (s === 'caida') { const c = CR[(n.atajo || 1) - 1]; (p.enCruce || []).forEach(x => { if (x.c === c.n) x.f = 1; }); suma(p, 'barranco'); await viaje(p, c.n, 6, 1.3); suma(p, 'retro', a0 - paso(p)); }
    else p.pierde = 1;   // bloqueo, telaraña, Polifemo, socavón
    pinta(p);
  }
  const CARTAS = [
    { t: 'Viento a favor', x: 'Avanzas 3 casillas.', f: p => mueve(p, 3) },
    { t: 'Atajo secreto', x: 'Avanzas 5 casillas.', f: p => mueve(p, 5) },
    { t: '¡Otra vez!', x: 'Tiras otra vez.', f: p => { p.otra = 1; } },
    { t: 'Dado de plata', x: 'En tu próximo turno tiras un dado de plata (del 3 al 8).', f: p => darDado(p, 'plata') },
    { t: 'Casco', x: 'Te salva de la próxima trampa.', f: p => { p.casco = 1; } },
    { t: 'Cambio de lugar', x: 'Cambias de lugar con quien va justo delante de ti, si está a 12 casillas o menos. Si no, avanzas 3.', f: p => cambia(p) },
    { t: 'Tropiezo', x: 'Retrocedes 3 casillas.', mala: 1, f: p => mueve(p, -3) },
    { t: 'Siesta', x: 'Te da sueño: pierdes tu próximo turno.', mala: 1, f: p => { p.pierde = 1; } },
    { t: 'Viento en contra', x: 'Todos tus rivales retroceden 2 casillas.', f: async p => { for (const q of J.jug) if (rival(p, q) && !q.gano) await mueve(q, -2); sigueA(p); } }
  ];
  async function cambia(p) {
    const q = justoDelante(p); if (!q || paso(q) - paso(p) > 12) { await mueve(p, 3); return; }
    const a = p.nodo, b = q.nodo, fp = figs[p.who], fq = figs[q.who]; son('cambio'); st('cambios'); dice(`¡${p.n} y ${q.n} cambian de lugar!`, 1700);
    acomoda(a, p); acomoda(b, q);
    if (!E.turbo) await Promise.all([JG.salta(fp, N[b], 1.5, 8), JG.salta(fq, N[a], 1.5, 8)]);
    p.nodo = b; q.nodo = a; acomoda(a); acomoda(b); cara(p, 'risa', 1800); cara(q, 'triste', 1800); gesto(q, 'trampa', { sub: 'mareo' }); pinta();
  }
  /* ---------- el duelo: quien cae aquí elige a quién retar y cuántas casillas apostar (2, 4 o 6); quien gana avanza eso y quien pierde retrocede lo mismo ---------- */
  // la máquina: si alguien va delante, reta al que tiene justo delante (o, a veces, al primero); si va primero, al que le pisa los talones
  function iaRival(p, riv) {
    const del = riv.filter(q => paso(q) > paso(p));
    if (del.length) { const jd = justoDelante(p), pr = primero(p); return (Math.random() < .6 ? jd : pr) || jd || pr || elige(del); }
    return [...riv].sort((a, b) => paso(b) - paso(a))[0];
  }
  // la apuesta de la máquina: quien va más atrás se la juega más; quien va adelante apuesta poquito
  function iaApuesta(p) {
    const ap = REG.apuesta, riv = J.jug.filter(q => rival(p, q)), lider = Math.max(...riv.map(paso), 0), atras = lider - paso(p);
    let i = atras > 22 || esUltimo(p) ? 2 : atras > 6 ? 1 : atras > -6 ? (Math.random() < .5 ? 1 : 0) : 0;
    if (Math.random() < .2) i = cl(i + (Math.random() < .5 ? -1 : 1), 0, ap.length - 1);
    return ap[i];
  }
  // el dibujo de una apuesta para la carta: una ficha con el número (verde, naranja, roja)
  const icoApuesta = k => icoC['ap' + k] || (icoC['ap' + k] = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), col = { 2: ['#40c463', '#1f8a3e'], 4: ['#ffb238', '#d17a00'], 6: ['#ff5d52', '#c22a22'] }[k] || ['#a66bf0', '#6b3fc4'];
    const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 58, 0, PI * 2); x.fill();
    x.lineWidth = 7; x.strokeStyle = 'rgba(255,255,255,.85)'; x.setLineDash([14, 10]); x.beginPath(); x.arc(64, 64, 47, 0, PI * 2); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 64px Fredoka, Nunito, sans-serif'; x.fillText(String(k), 64, 69); return c.toDataURL();
  })());
  const lejosDe = (p, q) => { const d = Math.round(paso(q) - paso(p)); return d > 0 ? `${cas(d)} delante de ti` : d < 0 ? `${cas(-d)} detrás de ti` : 'en tu misma casilla'; };
  async function duelo(p) {
    const riv = J.jug.filter(q => rival(p, q) && !q.gano); if (!riv.length) return;
    let v, k;
    if (esIA(p)) { v = iaRival(p, riv); k = iaApuesta(p); }
    else {
      v = riv.length === 1 ? riv[0] : riv[await carta({ img: ico('duelo'), titulo: 'Casilla de duelo', texto: '¿A quién retas? Después eliges cuántas casillas apuestas.', ancha: 1, bot: riv.map(q => ({ t: q.n, sub: `Va ${lejosDe(p, q)} (casilla ${Math.round(paso(q))}).`, img: RET[q.who] })) })];
      const ap = REG.apuesta, SUB = { 2: 'Poquito: si pierdes, casi no pasa nada.', 4: 'Lo normal.', 6: '¡Todo o nada!' };
      k = ap[await carta({ img: RET[v.who], titulo: `¿Cuánto apuestas contra ${v.n}?`, texto: 'Quien gane avanza esas casillas y quien pierda retrocede lo mismo.', ancha: 1, bot: ap.map(a => ({ t: `${a} casillas`, sub: SUB[a] || '', img: icoApuesta(a) })) })] || 4;
    }
    efecto('duelo', N[p.nodo]); son('duelo'); st('duelos'); let gana, fotoD = null;
    const atrasP = paso(p) < paso(v);
    if (!E.turbo && (p.tipo === 'persona' || v.tipo === 'persona') && typeof MINI !== 'undefined' && MINI.lista.length) {
      const l = minisPara('libre'), m = eligeMini('libre', l.length ? l : MINI.lista), par = [p, v];
      await carta({ img: icoApuesta(k), titulo: '¡Duelo!', texto: `<b>${p.n}</b> contra <b>${v.n}</b> en <b>${m.n}</b>.<br><small>Se apuestan <b>${cas(k)}</b>: quien gane avanza ${k} y quien pierda retrocede ${k}.</small>`, bot: ['¡A jugar!'] });
      SON.musica(-1); E.vel = 1;
      const o = await JG.minijuego(m.id, par.map(q => ({ who: q.who, look: q.look, n: q.n, tipo: q.tipo, col: DEF[q.who].col })), conf.mudo, conf.dif, { formato: 'libre', foto: true });
      gana = par[Array.isArray(o) && o.length === 2 ? o[0] : azar(2)]; fotoD = JG.fotoMini; JG.verMapa(false); sigueA(p); musica(N[p.nodo].zona);
    } else {
      await dice(`${p.n} reta a duelo a ${v.n} y apuesta ${cas(k)}.`, 1500);
      let a, b; do { a = 1 + azar(6); b = 1 + azar(6); } while (a === b);
      await dice(`${p.n} saca ${a} y ${v.n} saca ${b}.`, 1500); gana = a > b ? p : v;
    }
    const pierde = gana === p ? v : p; gana.duelos = (gana.duelos | 0) + 1;
    suma(gana, 'duelG'); suma(gana, 'apuestaG', k); suma(pierde, 'duelP');
    if (J.duel) { const d = J.duel[k] || (J.duel[k] = { n: 0, reta: 0, atras: 0, atrasGana: 0 }); d.n++; if (gana === p) d.reta++; if (atrasP) { d.atras++; if (gana === p) d.atrasGana++; } }
    gesto(gana, 'duelo-gana'); gesto(pierde, 'duelo-pierde'); cara(gana, 'risa', 2200); cara(pierde, 'triste', 2200); pose(gana, 'festeja', 1600); sigueA(gana);
    momento('duelo', gana, { k, q: pierde, tras: 700, foto: fotoD });
    await dice(`¡${gana.n} gana el duelo! Avanza ${k} y ${pierde.n} retrocede ${k}.`, 1900);
    await mueve(gana, k); sigueA(pierde); await mueve(pierde, -k); sigueA(p);
  }
  async function zorro(p) {
    const q = primero(p); efecto('robo', N[p.nodo]);
    if (!q) { await dice('El zorro no encuentra a nadie delante de ' + p.n + '.', 1500); return; }
    son('pop'); suma(q, 'zorro'); await dice(`¡El zorro asusta a ${q.n}, que va primero! Retrocede 3.`, 1800);
    sigueA(q); gesto(q, 'trampa', { sub: 'mareo' }); await mueve(q, -3); if (!E.turbo) await espera(400); sigueA(p);
  }
  async function enLugar(p, n) {
    const s = n.sub, lg = W.lugares && W.lugares[n.lugar]; st('lugares');
    if (lg && !E.turbo) { JG.vista('lugar', Object.assign({ giro: .05, foco: 60 }, lg)); await espera(1300); }
    await dice(`${SUBS[s]}: ${SUBD[s]}`, 1900); sigueA(p);
    if (s === 'farmacia') darDado(p, 'bronce');
    else if (s === 'gorditas') await mueve(p, 3);
    else if (s === 'levelup') await mueve(p, 4);
    else if (s === 'juegos') p.otra = 1;
    else if (s === 'cine') { const q = primero(p); if (q) { q.pierde = 1; gesto(q, 'trampa', { sub: 'mareo' }); await dice(`${q.n} se queda viendo la película: pierde su próximo turno.`, 1700); } else await dice('Nadie va delante: ves la película solito.', 1400); }
    else if (s === 'bolsa' || s === 'karaoke') {
      const v = 1 + azar(6); if (!E.turbo) await JG.tiraDados(figs[p.who], [v], String(v));
      if (s === 'karaoke') await mueve(p, v); else await mueve(p, v >= 4 ? 5 : -3);
    }
    pinta(p);
  }
  async function vuelo(p, n) {
    if (ev('paro')) { await dice('Hay paro: hoy no salen aviones.', 1500); return; }
    await dice(REG.vuelo >= 6 ? 'Aeropuerto: con un 6 subes al avión.' : `Aeropuerto: con ${REG.vuelo} o más subes al avión.`, 1500);
    const v = 1 + azar(6); if (!E.turbo) await JG.tiraDados(figs[p.who], [v], String(v));
    if (v < REG.vuelo) { cara(p, 'triste'); await dice('El avión ya salió. ¡Será la próxima!', 1400); return; }
    // el avión cruza la isla y se baja en paracaídas al comienzo de El Alto
    const dest = N[REG.aterriza != null ? REG.aterriza : W.tab.aterriza], k = dest.paso - paso(p);
    st('vuelos'); p.volo = 1; suma(p, 'vuelos'); efecto('vuelo', n); son('avion'); gesto(p, 'puerta'); cara(p, 'risa', 2400); await dice(`¡${p.n} sube al avión!`, 1300);
    acomoda(p.nodo, p);
    if (!E.turbo) await JG.paracaidas(figs[p.who], n, dest, () => { musica(dest.zona); momento('vuelo', p, { k, tras: 1500, enc: { dy: 2.1, d: 9, el: .3 } }); return espera(200); });
    else momento('vuelo', p, { k });
    p.nodo = dest.id; acomoda(dest.id); pinta(p); if (!E.turbo) { HUD.zona(ZONAS[dest.zona], LEMA[dest.zona], true); son('nivel'); }
    await dice(`¡${p.n} baja en paracaídas al comienzo de El Alto! Avanzó ${cas(k)}.`, 1700);
  }
  async function caer(p) {
    const n = N[p.nodo], t = n.tipo; if (J.cae) J.cae[n.id]++;
    if (usaColores()) { p.col = colorDe(n); pinta(p); }   // el equipo de color para el próximo minijuego
    if (!E.turbo) await espera(250);
    if (t === 'azul') await mueve(p, ev('feria') ? 3 : REG.azul);
    else if (t === 'roja') await mueve(p, -REG.roja);
    else if (t === 'premio') { gesto(p, 'puerta'); efecto(n.sub, n); if (n.sub === 'mirador') { await dice(SUBD.mirador, 1500); p.otra = 1; } else { await dice(`${SUBS[n.sub]}: avanzas ${REG.premio}.`, 1300); await mueve(p, REG.premio); } }
    else if (t === 'trampa') await trampa(p, n);
    else if (t === 'sorpresa') { const c = elige(REG.consuelo && esUltimo(p) ? CARTAS.filter(c => !c.mala) : CARTAS); st('cartas'); suma(p, c.mala ? 'cartaMala' : 'cartaBuena'); await carta({ img: ico('sorpresa'), titulo: c.t, texto: c.x, bot: ['Seguir'], sola: esIA(p) }); await c.f(p); }
    else if (t === 'robo') await zorro(p);
    else if (t === 'tienda') { p.casco = 1; son('objeto'); gesto(p, 'objeto', { id: 'escudo' }); await dice(`${p.n} se pone un casco: le salva de la próxima trampa.`, 1600); }
    else if (t === 'trufi') { if (ev('paro')) await dice('Hay paro: no pasa el trufi.', 1300); else { efecto('trufi', n); suma(p, 'trufi'); await dice('¡Sube al trufi! Avanza 3.', 1100); await mueve(p, REG.trufi); } }
    else if (t === 'teleferico') { if (ev('paro')) await dice('Hay paro: el teleférico no funciona.', 1300); else { efecto('teleferico', n); gesto(p, 'puerta'); suma(p, 'tele'); await dice(`¡Al teleférico! ${p.n} avanza ${REG.tele}.`, 1300); momento('tele', p, { k: REG.tele, tras: 1000 }); await viaje(p, adelante(p.nodo, REG.tele), 14, 2.2); } }
    else if (t === 'bajada') { if (ev('paro')) await dice('Hay paro: el teleférico no funciona (¡qué suerte!).', 1300); else { cara(p, 'triste'); suma(p, 'bajadas'); await dice(`El teleférico regresa con ${p.n} adentro: retrocede ${REG.tele}.`, 1600); const a0 = paso(p); momento('bajada', p, { tras: 1000 }); await viaje(p, atrasDe(p.nodo, REG.tele), 14, 2.2); suma(p, 'retro', a0 - paso(p)); } }
    else if (t === 'vuelo') await vuelo(p, n);
    else if (t === 'duelo') await duelo(p);
    else if (t === 'lugar') await enLugar(p, n);
    pinta(p);
  }
  const esUltimo = p => { if (!J || J.jug.length < 2) return false; const o = orden(); return o[o.length - 1] === p && paso(o[0]) - paso(p) > 2; };
  async function rectaFinal(p) {
    if (J.recta) return; J.recta = 1; st('recta');
    if (!E.turbo) { son('recta'); W.estado('recta', true); HUD.zona('¡Recta final!', `${p.n} ya sube al volcán`); }
    pinta();
  }

  /* ---------- el dado ---------- */
  async function tirar(p) {
    const f = figs[p.who], nd = p.uno ? 1 : L.dados, tipos = Array(nd).fill(null); if (p.dado) tipos[0] = p.dado;
    if (!E.turbo) { E.tiposDado = tipos; f.nDados = nd; }
    if (p.dado && !E.turbo) aviso(`${p.n} usa su ${DADO[p.dado].n.toLowerCase()} (${DADO[p.dado].d}).`, 1400);
    if (p.uno && !E.turbo) aviso(`${p.n} tira con un solo dado.`, 1200);
    if (esIA(p)) await espera(650); else await HUD.tirar([]);
    let vals = tipos.map(k => k ? DADO[k].base + azar(6) : 1 + azar(6));
    if (truco.length) vals = [truco.shift()];
    if (p.dado) st('dadoPremio'); p.dado = null; p.uno = 0; pinta(p);
    suma(p, 'seis', vals.filter((v, i) => !tipos[i] && v === 6).length);
    const total = vals.reduce((a, b) => a + b, 0);
    if (!E.turbo) await JG.tiraDados(f, vals, String(total)); else E.tiposDado = null;
    return { total, vals };
  }
  async function turno(p) {
    const f = figs[p.who]; if (p.gano) return; HUD.foco = f; p.turnos = (p.turnos | 0) + 1; pinta();
    E.vel = conf.rapido && esIA(p) ? 2.3 : 1;
    QUIEN.forEach(q => { figs[q].flecha.visible = q === p.who && !E.turbo; figs[q].mira = null; });
    f.mira = f.rumbo; JG.CAM.G.yaw = .38; sigueA(p); musica(N[p.nodo].zona);
    if (p.pierde) { p.pierde = 0; suma(p, 'dormido'); cara(p, 'triste', 2200); pose(p, 'triste', 2000); await carta({ img: RET[p.who], titulo: 'Turno perdido', texto: `${p.n} no tira esta vez.`, bot: ['Ni modo'], sola: esIA(p) }); pinta(); return; }
    gesto(p, 'turno'); await dice(`Turno de ${p.n}`, 800);
    let tiros = 0;
    do {
      p.otra = 0; tiros++;
      if (!E.turbo) JG.brilla(N[p.nodo].next.filter(id => !cerrado(p.nodo, id)), N[p.nodo].next.length > 1 ? '#ffe066' : null);
      const r = await tirar(p); if (!E.turbo) JG.brilla(null);
      // el cráter: se entra con el número justo o con un 6 (en cualquier dado); si no, se espera en el borde
      const d = alCrater(p.nodo); let k = r.total, borde = false;
      if (d <= r.total && !(r.total === d || r.vals.some(v => v >= 6))) { borde = true; k = d - 1; await dice(`Para entrar al cráter hacía falta un ${d} justo o un 6. ${p.n} espera en el borde.`, 1900); }
      if (borde && usaColores()) p.col = null;
      await avanzar(p, k, { borde });
      if (p.gano) break;
      if (!borde) await caer(p);
      if (p.gano) break;
      f.mira = f.rumbo;
    } while (p.otra && tiros < 3);
    if (p.enCruce) p.enCruce = p.enCruce.filter(c => {
      if (paso(p) >= N[c.une].paso && !N[p.nodo].atajo) {
        if (J.tramo) J.tramo.push([c.c, c.at, (p.turnos | 0) - c.t0]);
        if (c.at && !c.f) { const cr = CR.find(x => x.n === c.c); suma(p, 'atajoOk'); if (!p.gano) momento('atajoOk', p, { nom: cr ? cr.nom : 'el atajo', tras: 150 }); }
        return false;
      } return true; });
    f.mira = null;
    if (p.gano) await llegaCrater(p);
    else revisaLider(p);
  }
  // el que pasa al primer lugar (desde la ronda 3): un momento para el álbum
  function revisaLider(p) {
    if (J.equipos || J.jug.length < 2) return; const o = orden(), l = o[0];
    if (J.lider && J.lider !== l.who && l === p && J.ronda >= 3 && paso(l) > paso(o[1])) { suma(p, 'adelanta'); momento('lider', p, { tras: 200 }); }
    J.lider = l.who;
  }
  async function llegaCrater(p) {
    J.fin = 'cima'; J.ganador = p.who; st('crater');
    if (E.turbo) return;
    son('estrella'); cara(p, 'risa', 2600); pose(p, 'festeja', 2600); gesto(p, 'puerta'); efecto('cima', N[W.cima]); momento('crater', p, { tras: 900 });
    await aviso(`¡${p.n} entró al cráter!`, 2200);
  }

  /* ---------- minijuegos y rondas ---------- */
  // el formato del próximo minijuego: { f: 'libre' | '2v2' | '1v3', eq: [0|1 por jugador de J.jug], solo, col: ['azul'|'rojo'|'rosa' por jugador], sorteo: [quienes salieron al azar], fijo }
  // cuál minijuego: nunca el mismo dos veces seguidas, y en cada formato pasan todos antes de repetir uno (una bolsa por formato)
  function eligeMini(f, disp) {
    const B = J.bolsa || (J.bolsa = {}), b = B[f] || (B[f] = []);
    let l = disp.filter(x => !b.includes(x.id) && x.id !== J.miniUlt);
    if (!l.length) { b.length = 0; l = disp.filter(x => x.id !== J.miniUlt); }
    if (!l.length) l = disp;
    const m = elige(l); b.push(m.id); J.miniUlt = m.id; return m;
  }
  function armaFormato() {
    if (J.jug.length !== 4) return { f: 'libre' };
    if (J.equipos) { if (Math.random() >= REG.equiposMini) return { f: 'libre' }; const col = J.jug.map(p => p.eq === 0 ? 'rosa' : 'azul'); return { f: '2v2', col, eq: col.map(c => c === 'azul' ? 0 : 1), fijo: 1 }; }
    if (!usaColores()) return { f: 'libre' };
    const sorteo = [], col = J.jug.map((p, i) => { if (p.col) return p.col; sorteo.push(i); return Math.random() < .5 ? 'azul' : 'rojo'; });
    const nA = col.filter(c => c === 'azul').length, f = nA === 0 || nA === 4 ? 'libre' : nA === 2 ? '2v2' : '1v3';
    if (f === 'libre') return { f, col, sorteo, todos: col[0] };
    if (Math.random() >= REG.formatoSigue[f]) return { f: 'libre', col, sorteo, moneda: f };
    let eq = col.map(c => c === 'azul' ? 0 : 1), solo;
    if (f === '1v3') { solo = col.indexOf(nA === 1 ? 'azul' : 'rojo'); eq = col.map((c, i) => i === solo ? 0 : 1); }
    return { f, eq, solo, col, sorteo };
  }
  // sin jugar de verdad (máquinas solas o simulación): el orden al azar; en equipos, primero los del equipo que gana
  function ordenAzar(F) {
    const ix = J.jug.map((_, i) => i); if (F.f === 'libre') return baraja(ix);
    const ge = F.f === '1v3' ? (Math.random() < REG.solo1v3 ? 0 : 1) : azar(2);
    return [...baraja(ix.filter(i => F.eq[i] === ge)), ...baraja(ix.filter(i => F.eq[i] !== ge))];
  }
  // los dados de premio: [[índice, dado], …]
  function premiosDe(F, orden0) {
    if (F.f === 'libre') { const pr = REG.premios[J.jug.length] || []; return orden0.map((ix, l) => [ix, pr[l]]).filter(x => x[1]); }
    const ge = F.eq[orden0[0]], ganan = orden0.filter(i => F.eq[i] === ge);
    return ganan.map(i => [i, F.f === '2v2' ? REG.prem2v2 : ganan.length === 1 ? REG.prem1v3.solo : REG.prem1v3.trio]);
  }
  const chipEq = (q, alAzar) => `<span class="fq${alAzar ? ' azar' : ''}" style="--c:${DEF[q.who].col}"><img src="${RET[q.who]}" alt=""><b>${q.n}</b>${alAzar ? '<i>al azar</i>' : ''}</span>`;
  // la carta que explica el formato antes del minijuego
  function cartaFormato(F, m) {
    const js = J.jug, lado = e => js.map((q, i) => [q, i]).filter(([, i]) => F.eq[i] === e), azarDe = i => (F.sorteo || []).includes(i);
    let tit, txt, prem;
    if (F.f === 'libre') {
      const pr = REG.premios[js.length] || []; tit = '¡Minijuego!';
      txt = F.todos ? '<p class="fmt-t">Todos cayeron en el mismo color: <b>todos contra todos</b>.</p>' : F.moneda ? `<p class="fmt-t">Los colores quedaron ${F.moneda === '2v2' ? '2 contra 2' : '3 contra 1'}, pero la moneda dijo: <b>todos contra todos</b>.</p>` : F.cae ? '<p class="fmt-t">Esta vez no hay minijuego de equipos: <b>todos contra todos</b>.</p>' : '';
      prem = `Premios para el siguiente turno: ${pr.map((k, i) => `${i + 1}.º ${DADO[k].n.toLowerCase()} (${DADO[k].d})`).join(', ')}.`;
    } else {
      const A = lado(0), B = lado(1), cA = F.col[A[0][1]], cB = F.col[B[0][1]], nom = l => lista(l.map(([q]) => q.n));
      const caja = (l, c) => `<div class="fmt-l ${c}" style="--e:${COLEQ[c] || COLEQ.azul}">${l.map(([q, i]) => chipEq(q, azarDe(i))).join('')}</div>`;
      txt = `<div class="fmt">${caja(A, cA)}<i class="vs">contra</i>${caja(B, cB)}</div>`;
      if (F.f === '2v2') { tit = '¡2 contra 2!'; txt += `<p class="fmt-t">${F.fijo ? 'Equipos de la carrera: ' : ''}<b>${nom(A)}</b> contra <b>${nom(B)}</b>.</p>`; prem = `Premio: un ${DADO[REG.prem2v2].n.toLowerCase()} para cada ganador.`; }
      else { const so = A[0][0]; tit = '¡1 contra 3!'; txt += `<p class="fmt-t"><b>${so.n}</b> va ${ella(so) ? 'sola' : 'solo'} contra <b>${nom(B)}</b>.</p>`; prem = `Si gana ${so.n}: ${DADO[REG.prem1v3.solo].n.toLowerCase()}. Si gana el trío: ${DADO[REG.prem1v3.trio].n.toLowerCase()} para cada uno.`; }
      const az = (F.sorteo || []).map(i => js[i].n); if (az.length) txt += `<p class="fmt-az">${lista(az)} ${az.length > 1 ? 'cayeron en casillas' : 'cayó en una casilla'} sin color: su equipo salió al azar.</p>`;
    }
    return carta({ img: F.f === 'libre' ? icoDado('oro') : null, titulo: tit, ancha: 1, texto: `${txt}<p class="fmt-mini"><b>${m.n}</b>${m.d ? '<br>' + m.d : ''}</p><small class="fmt-p">${prem}</small>`, bot: ['¡Vamos!'] });
  }
  let colPrueba = null;   // solo para pruebas: los colores del próximo minijuego
  async function minijuego() {
    if (colPrueba) { J.jug.forEach((p, i) => { p.col = colPrueba[i] || null; }); colPrueba = null; pinta(); }
    const nj = J.jug.length, hay = typeof MINI !== 'undefined' && MINI.lista.length, real = !E.turbo && hayPersonas() && hay;
    let F = armaFormato(), m = null;
    if (hay) {
      let disp = minisPara(F.f); if (!disp.length && F.f !== 'libre') { F = { f: 'libre', cae: F.f }; disp = minisPara('libre'); }
      if (!disp.length) disp = MINI.lista; m = eligeMini(F.f, disp);
    } else if (F.f !== 'libre') F = { f: 'libre' };
    st('f_' + F.f);
    let orden0;
    if (!real) orden0 = ordenAzar(F);
    else {
      J.miniUlt = m.id; E.vel = 1;
      await cartaFormato(F, m);
      SON.musica(-1);
      // los colores de verdad de cada equipo (azul, rojo o el rosa de Lucho y Yorka), para que el minijuego muestre lo mismo que el tablero
      const equipos = F.eq ? [0, 1].map(e => { const c = F.col[F.eq.indexOf(e)]; return F.f === '1v3' ? { col: COLEQ[c] || COLEQ.azul } : { n: NOMEQ[c] || 'Equipo', col: COLEQ[c] || COLEQ.azul }; }) : null;
      orden0 = await JG.minijuego(m.id, J.jug.map(p => ({ who: p.who, look: p.look, n: p.n, tipo: p.tipo, col: DEF[p.who].col })), conf.mudo, conf.dif, { formato: F.f, equipo: F.eq, solo: F.solo, equipos, foto: true });
      if (!Array.isArray(orden0) || orden0.length !== nj || new Set(orden0).size !== nj) orden0 = ordenAzar(F);
      if (F.f !== 'libre') { const ge = F.eq[orden0[0]]; orden0 = [...orden0.filter(i => F.eq[i] === ge), ...orden0.filter(i => F.eq[i] !== ge)]; }
      JG.verMapa(false); JG.vista('isla'); musica(N[J.jug[0].nodo].zona);
    }
    const pz = premiosDe(F, orden0), ganan = F.f === 'libre' ? [orden0[0]] : pz.map(x => x[0]), dadoDe = ix => (pz.find(x => x[0] === ix) || [])[1];
    st('minis'); ganan.forEach(ix => { J.jug[ix].minis = (J.jug[ix].minis | 0) + 1; });
    pz.forEach(([ix, k]) => { J.jug[ix].dado = mejorDado(J.jug[ix].dado, k); });
    // para la simulación: cuánto premio se lleva cada color en cada formato
    if (J.colSt && F.col) {
      const V = { oro: 3, plata: 2, bronce: 1 };
      F.col.forEach((c, i) => { const r = J.colSt[F.f + ':' + c] || (J.colSt[F.f + ':' + c] = [0, 0, 0]); r[0]++; r[1] += V[dadoDe(i)] || 0; if (ganan.includes(i)) r[2]++; });
      if (F.f === '1v3') { const r = J.colSt.solo || (J.colSt.solo = [0, 0]); r[0]++; if (ganan.includes(F.solo)) r[1]++; }
    }
    pinta(); son('monedas');
    const g0 = J.jug[orden0[0]], mn = m ? m.n : 'el minijuego', nomG = lista(ganan.map(i => J.jug[i].n));
    const tit = F.f === 'libre' ? 'Resultado del minijuego' : ganan.length === 1 ? `¡Gana ${g0.n}!` : F.fijo ? `¡Ganan ${nomG}!` : `¡Gana el equipo ${F.col[orden0[0]]}!`;
    if (real) momento('mini', g0, { foto: JG.fotoMini, cap: F.f === 'libre' ? `${g0.n} gana ${mn}. ¡Nadie ${ella(g0) ? 'la' : 'lo'} paró!` : ganan.length === 1 ? `${g0.n} ${ella(g0) ? 'sola' : 'solo'} contra todos en ${mn}… ¡y gana!` : `${nomG} ganan juntos ${mn}.` });
    if (real) await carta({ titulo: tit, ancha: 1, texto: `<ol class="podio">${orden0.map(ix => { const q = J.jug[ix], k = dadoDe(ix); return `<li style="--c:${DEF[q.who].col}"><img src="${RET[q.who]}" alt=""><b>${q.n}</b>${k ? `<i class="dp ${k}">${DADO[k].n}</i>` : '<i class="ven">Sin dado</i>'}</li>`; }).join('')}</ol><p class="nota-ven">El dado de premio se usa en el siguiente turno, en lugar de un dado normal.</p>`, bot: ['Seguir'] });
    if (!E.turbo) orden0.forEach((ix, lugar) => { gesto(J.jug[ix], 'mini', { lugar: F.f === 'libre' ? lugar + 1 : ganan.includes(ix) ? 1 : 4 }); if (dadoDe(ix)) gesto(J.jug[ix], 'objeto', { id: 'doble' }); });
  }
  /* ---------- eventos que cambian la isla ---------- */
  const EVENTOS = {
    erupcion: { n: 'Erupción', t: '¡El volcán entra en erupción!', x: 'El atajo de la quebrada de las arañas queda cerrado 3 rondas.', dur: 3, lugar: 'volcan', est: 'erupcion', cierra: tb => [[tb.cruces[2].n, N[tb.cruces[2].n].next[1]]] },
    paro: { n: 'Paro de transporte', t: 'Paro de transporte', x: 'Durante 2 rondas no hay trufis, ni teleférico, ni aviones. Toca caminar.', dur: 2, lugar: 'valle', est: 'paro' },
    feria: { n: 'Día de fiesta', t: '¡Día de fiesta!', x: 'Durante 3 rondas las casillas azules te hacen avanzar 3 en vez de 2.', dur: 3, lugar: 'plaza', est: 'feria' }
  };
  const proxEvento = () => J.ronda + 3 + azar(3);
  function ponEvento(id, hasta) {
    const e = EVENTOS[id]; J.ev = { id, hasta }; J.cerrado = {};
    if (e.cierra) e.cierra(W.tab).forEach(([a, b]) => { J.cerrado[a + '>' + b] = 1; });
    if (e.est && !E.turbo) W.estado(e.est, true);
  }
  function quitaEvento() { if (!J.ev) return; const e = EVENTOS[J.ev.id]; if (e.est && !E.turbo) W.estado(e.est, false); J.ev = null; J.cerrado = {}; }
  async function nuevoEvento(forzado) {
    const id = forzado || elige(Object.keys(EVENTOS).filter(k => k !== J.evUlt)), e = EVENTOS[id]; J.evUlt = id; st('eventos');
    ponEvento(id, J.ronda + e.dur - 1);
    if (!E.turbo) {
      const lg = e.lugar && W.lugares[e.lugar]; E.vel = 1; son('evento');
      if (lg) JG.vista('lugar', Object.assign({ giro: .05, foco: 200 }, lg));
      HUD.zona('¡Evento!', e.n); await espera(1500);
      await carta({ titulo: e.t, texto: e.x, bot: ['Seguir'], sola: !hayPersonas(), ms: 3200 });
    }
    pinta();
  }
  async function eventos() {
    if (J.ev && J.ronda > J.ev.hasta) { const n = EVENTOS[J.ev.id].n; quitaEvento(); J.evProx = proxEvento(); pinta(); await dice(`Terminó: ${n.toLowerCase()}.`, 1300); }
    if (!J.ev && J.ronda >= (J.evProx || 0)) await nuevoEvento();
  }
  async function finRonda() {
    if (J.fotos) J.fotos.push([...J.jug].sort((a, b) => a.asiento - b.asiento).map(p => paso(p)));
    if (!J.equipos) { const o = orden(); if (paso(o[0]) > paso(o[1])) suma(o[0], 'lider'); }
    if (J.ronda >= L.tope) { J.fin = 'rondas'; return; }
    E.vel = 1;
    if (conf.minis > 0 && J.ronda % conf.minis === 0) await minijuego();
    J.ronda++;
    const antes = J.jug[0]; if (REG.orden) J.jug = orden().reverse();
    pinta(); if (!E.turbo && J.jug[0] !== antes) aviso(`Esta ronda empieza ${J.jug[0].n}, que va más atrás.`, 1500);
    await eventos();
  }
  async function corre() {
    while (!J.fin) {
      guardar();
      await turno(J.jug[J.turno]);
      if (J.fin) break;
      if (++J.turno >= J.jug.length) { J.turno = 0; await finRonda(); }
    }
  }
  const baraja = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // por equipos: Lucho y Yorka contra los demás (solo si juegan los dos y hay alguien más)
  const puedeEquipos = lista => { const q = lista.map(x => x[0]); return q.includes('lucho') && q.includes('yorka') && q.length > 2; };
  const riesgoDe = who => +cl((REG.riesgo[who] ?? .5) + (Math.random() - .5) * .16, .3, .7).toFixed(2);
  const nuevaJ = (largo, lista) => {
    const eq = !!conf.equipos && puedeEquipos(lista);
    return { id: Date.now().toString(36) + azar(1e4).toString(36), largo, ronda: 1, turno: 0, fin: null, equipos: eq, ev: null, evProx: 3 + azar(2), cerrado: {}, recta: 0, album: [], mom: [], lider: null,
      jug: baraja(lista).map(([who, tipo], asiento) => ({ who, tipo, asiento, n: DEF[who].name, look: conf.look[who], nodo: W.inicio, pierde: 0, uno: 0, dado: null, casco: 0, eq: eq ? (who === 'lucho' || who === 'yorka' ? 0 : 1) : null, minis: 0, duelos: 0, turnos: 0, col: null, e: {}, ia: { riesgo: riesgoDe(who) } })) };
  };
  function guardar() {
    if (E.turbo || !J || J.fin) return;
    escribir(CLAVE, { v: 6, id: J.id, largo: J.largo, ronda: J.ronda, turno: J.turno, equipos: J.equipos, ev: J.ev, evProx: J.evProx, evUlt: J.evUlt, recta: J.recta, miniUlt: J.miniUlt, bolsa: J.bolsa || {}, lider: J.lider, mom: J.mom || [],
      jug: J.jug.map(p => ({ who: p.who, tipo: p.tipo, nodo: p.nodo, pierde: p.pierde || 0, uno: p.uno || 0, dado: p.dado || null, casco: p.casco || 0, eq: p.eq, minis: p.minis | 0, duelos: p.duelos | 0, turnos: p.turnos | 0, ia: p.ia, asiento: p.asiento | 0, col: p.col || null, e: p.e || {}, volo: p.volo || 0, enCruce: p.enCruce || [] })) });
  }
  // por equipos gana el equipo de quien entre al cráter (si se acaban las rondas, el que tenga a alguien más adelante)
  const ordenEq = () => [0, 1].map(e => { const l = J.jug.filter(p => p.eq === e); return { e, l, gano: l.some(p => p.gano) ? 1 : 0, alto: Math.max(...l.map(paso)) }; }).sort((a, b) => b.gano - a.gano || b.alto - a.alto);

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
    ['erupcion', 'puenteCaido', 'paro', 'feria'].forEach(k => W.estado(k, false)); W.estado('recta', !!J.recta);
    if (J.ev && EVENTOS[J.ev.id]) ponEvento(J.ev.id, J.ev.hasta); else { J.ev = null; J.cerrado = {}; }
    $('#bRap').setAttribute('aria-pressed', !!conf.rapido);
    if (nueva) await paseo();
    $('#hud').hidden = false; sigueA(J.jug[J.turno]); pinta();
    if (nueva && hayPersonas() && !conf.tuto) await tutorial();
    await corre(); final();
  }
  // las reglas en cinco tarjetas, la primera vez que se juega
  async function tutorial() {
    const T = [
      [ico('cima'), 'La carrera', 'Gana quien entre primero al <b>cráter del volcán</b>. El camino sale de la playa y pasa por toda la isla: la Playa, el Valle, La Altura y el Volcán. Las flechitas del camino marcan por dónde se va.'],
      [ico('borde'), 'El dado y el cráter', `Tiras ${L.dados === 1 ? 'un dado' : L.dados === 2 ? 'dos dados' : 'tres dados'} y avanzas. Para entrar al cráter necesitas <b>el número justo o sacar un 6</b>; si no, esperas en el borde.`],
      [ico('azul'), 'Las casillas', 'Azul: avanzas 2. Roja: retrocedes 2. Premio: avanzas 4. Las trampas te hacen retroceder o perder un turno. También hay trufis, el teleférico, un avión y lugares famosos. En <b>¿Cómo se juega?</b> está la lista.'],
      [ico('cruce'), 'Los cruces', 'En tres cruces eliges: el <b>camino</b>, más largo y seguro, o el <b>atajo peligroso</b>, mucho más corto pero con trampas y barrancos que te regresan al cruce.'],
      [icoDado('oro'), 'Minijuegos', 'Cada cierto número de rondas hay un minijuego. El 1.º gana un <b>dado de oro</b> (del 4 al 9), el 2.º uno de plata (del 3 al 8) y el 3.º uno de bronce (del 2 al 7). Se usa en el siguiente turno.' + (J && J.jug.length === 4 && !J.equipos ? '<br><small>Con 4 jugadores, la casilla donde caes te da equipo: las buenas, <b style="color:#2f7bf5">azul</b>; las malas, <b style="color:#f03e3e">rojo</b>. Así salen minijuegos de 2 contra 2 o de 1 contra 3.</small>' : '')]
    ];
    for (let i = 0; i < T.length; i++) { const r = await carta({ img: T[i][0], titulo: T[i][1], texto: T[i][2], bot: i < T.length - 1 ? ['Siguiente', 'Saltar'] : ['¡A jugar!'] }); if (r === 1) break; }
    conf.tuto = 1; escribir(CONF, conf);
  }
  let fuegos = 0;
  function final() {
    try { localStorage.removeItem(CLAVE); } catch (e) { }
    if (E.turbo) return;
    E.vel = 1; JG.brilla(null);
    let r = orden(); const eqs = J.equipos ? ordenEq() : null;
    if (eqs) r = [...r.filter(p => p.eq === eqs[0].e), ...r.filter(p => p.eq !== eqs[0].e)];
    const g = r[0], f = figs[g.who], ganan = p => eqs ? p.eq === eqs[0].e : p === g;
    apuntaRecords(r, g, eqs);
    $('#hud').hidden = true; HUD.foco = null; HUD.pasos(0); HUD.evento(null); JG.verMapa(false);
    QUIEN.forEach(q => { figs[q].flecha.visible = false; JG.aroEquipo(q, null); });
    J.jug.forEach(p => { const x = figs[p.who]; clearTimeout(x.gt); clearTimeout(x.mt); x.gesto(ganan(p) ? 'risa' : 'triste'); x.modo = ganan(p) ? 'festeja' : 'triste'; x.mira = null; });
    r.forEach((p, i) => gesto(p, 'final', { lugar: eqs ? (ganan(p) ? 1 : 2) : i + 1 }));
    JG.vista('lugar', { x: f.position.x, z: f.position.z, dy: 1.25, d: 7.5, az: f.rotation.y + .3, el: .1, giro: .16, ritmo: 2.2, foco: 30 });
    if (J.fin === 'cima') { const n = N[W.cima]; efecto('cima', n); fuegos = setInterval(() => efecto('cima', n), 5200); }
    if (eqs) {
      const n0 = nombresEq(eqs[0].e), varios = eqs[0].l.length > 1;
      $('#fTit').textContent = `¡${varios ? 'Ganan' : 'Gana'} ${n0}!`;
      $('#fSub').textContent = J.fin === 'cima' ? `${g.n} entró al cráter en la ronda ${J.ronda}.` : 'Se acabaron las rondas: su equipo iba más adelante.';
    } else {
      $('#fTit').textContent = J.fin === 'cima' ? `¡${g.n} ganó la carrera!` : `¡Gana ${g.n}!`;
      $('#fSub').textContent = J.fin === 'cima' ? `Entró al cráter del volcán en la ronda ${J.ronda}.` : 'Se acabaron las rondas y era quien iba más adelante.';
    }
    $('#fLista').innerHTML = r.map((p, i) => `<li class="${ganan(p) ? 'gana' : ''}" style="--c:${DEF[p.who].col}"><img src="${RET[p.who]}" alt=""><b>${eqs ? '' : i + 1 + '. '}${p.n}</b><span>${p.gano ? '¡En el cráter!' : `Casilla ${Math.round(paso(p))} de ${META}`}${p.minis ? `<br>${p.minis} ${p.minis === 1 ? 'minijuego ganado' : 'minijuegos ganados'}` : ''}</span></li>`).join('');
    $('#confeti').innerHTML = Array.from({ length: 44 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ffc93d', '#3b9cf2', '#ec5f8f', '#2fbf6b', '#a66bf0', '#ff7a59'][i % 6]};animation-duration:${2.4 + Math.random() * 2.4}s;animation-delay:${-Math.random() * 4}s"></i>`).join('');
    $('#fin').hidden = false; SON.musica(5); son('gana');
    // el álbum de los mejores momentos y los premios divertidos: se abren solos al rato (se pueden saltar; «Jugar otra vez» siempre está)
    ALBUM.fotos = (J.album || []).filter(x => x.foto); ALBUM.trofeos = trofeos(); ALBUM.visto = false;
    const hay = ALBUM.fotos.length || ALBUM.trofeos.length; $('#fAlbum').hidden = !hay;
    clearTimeout(ALBUM.t); if (hay) ALBUM.t = setTimeout(() => { if (!$('#fin').hidden && !ALBUM.visto) abreAlbum(); }, 4200);
  }

  /* ---------- premios divertidos del final (con lo que hizo cada quien en la carrera) ---------- */
  const e0 = p => p.e || {};
  const TROFEOS = [
    { id: 'atajos', t: p => ella(p) ? 'Reina de los atajos' : 'Rey de los atajos', v: p => e0(p).atajoOk || 0, min: 2, x: (p, v) => `Cruzó ${v} atajos peligrosos sin caerse.` },
    { id: 'iman', t: () => 'Imán de trampas', v: p => e0(p).trampas || 0, min: 3, x: (p, v) => `Pisó ${v} trampas. ¡Las trampas ${ella(p) ? 'la' : 'lo'} extrañan!` },
    { id: 'viajero', t: () => 'Viajero frecuente', v: p => (e0(p).vuelos || 0) * 3 + (e0(p).tele || 0) * 2 + (e0(p).trufi || 0), min: 3, x: p => { const e = e0(p), l = []; if (e.vuelos) l.push(e.vuelos > 1 ? e.vuelos + ' aviones' : 'un avión'); if (e.tele) l.push(e.tele > 1 ? e.tele + ' teleféricos' : 'un teleférico'); if (e.trufi) l.push(e.trufi > 1 ? e.trufi + ' trufis' : 'un trufi'); return `Se subió a ${lista(l)}. Ya pide ventanilla.`; } },
    { id: 'duelista', t: () => 'Duelista', v: p => (e0(p).duelG || 0) * 2 + (e0(p).apuestaG || 0) / 3, min: 3.4, x: p => { const e = e0(p); return `Ganó ${e.duelG === 1 ? 'un duelo' : e.duelG + ' duelos'} y se llevó ${cas(e.apuestaG || 0)} en apuestas.`; } },
    { id: 'mala', t: () => 'Mala suerte', v: p => e0(p).retro || 0, min: 16, x: (p, v) => `Retrocedió ${cas(v)} en toda la carrera. ¡Que alguien le preste un trébol!` },
    { id: 'minis', t: p => ella(p) ? 'Reina de los minijuegos' : 'Rey de los minijuegos', v: p => p.minis | 0, min: 2, x: (p, v) => `Ganó ${v} minijuegos.` },
    { id: 'seis', t: () => 'Mano de seis', v: p => e0(p).seis || 0, min: 5, x: (p, v) => `Sacó ${v} seises con el dado normal.` },
    { id: 'lider', t: () => 'Siempre adelante', v: p => e0(p).lider || 0, min: 6, x: (p, v) => `Fue primero al terminar ${v} rondas.` },
    { id: 'dormilon', t: p => ella(p) ? 'Dormilona' : 'Dormilón', v: p => e0(p).dormido || 0, min: 2, x: (p, v) => `Se quedó sin turno ${v} veces. Zzz…` },
    { id: 'casco', t: () => 'Cabeza dura', v: p => e0(p).casco || 0, min: 2, x: (p, v) => `Su casco ${ella(p) ? 'la' : 'lo'} salvó de ${v} trampas.` },
    { id: 'kamikaze', t: () => 'Sin miedo al barranco', v: p => (e0(p).atajoCae || 0) + (e0(p).barranco || 0), min: 2, x: (p, v) => `Se cayó ${v} veces probando atajos… y siguió intentando.` },
    { id: 'seguro', t: () => 'Paso seguro', v: p => (e0(p).camino || 0) >= 3 && !e0(p).atajoIn ? 3 : 0, min: 3, x: () => 'Tomó el camino largo en todos los cruces. ¡Cero riesgos!' },
    { id: 'zorro', t: () => 'Amigo del zorro', v: p => e0(p).zorro || 0, min: 2, x: (p, v) => `El zorro ${ella(p) ? 'la' : 'lo'} asustó ${v} veces por ir primero.` }
  ];
  function trofeos() {
    if (!J) return []; const js = J.jug, cand = [];
    for (const T0 of TROFEOS) {
      const vs = js.map(p => [p, T0.v(p)]).sort((a, b) => b[1] - a[1] || Math.random() - .5), [p, v] = vs[0];
      if (v > 0 && (vs.length < 2 || v > vs[1][1] || v >= T0.min * 1.5)) cand.push({ T: T0, p, v, k: v / T0.min });
    }
    cand.sort((a, b) => b.k - a.k); const out = [], por = {};
    for (const c of cand) { if (out.length >= 5) break; if (c.k < 1 && out.length >= 3) break; if (c.k < .5) continue; if ((por[c.p.who] | 0) >= 2) continue; por[c.p.who] = (por[c.p.who] | 0) + 1; out.push({ id: c.T.id, who: c.p.who, n: c.p.n, t: c.T.t(c.p), x: c.T.x(c.p, Math.round(c.v)) }); }
    return out;
  }

  /* ---------- el álbum: una foto por página (se desliza con el dedo, con las flechas o con el teclado) y al final los premios ---------- */
  const ALBUM = { fotos: [], trofeos: [], i: 0, n: 0, visto: false, t: 0 };
  function abreAlbum() {
    clearTimeout(ALBUM.t); ALBUM.visto = true; const fs = ALBUM.fotos, tr = ALBUM.trofeos, pista = $('#alPista');
    const pag = fs.map((m, i) => { const q = J.jug.find(x => x.who === m.who); return `<div class="al-s"><figure class="pola" style="--g:${((i % 3) - 1) * 1.6}deg"><img src="${m.foto}" alt=""><figcaption><b>${m.cap}</b><small>${q ? `<i style="--c:${DEF[q.who].col}"></i>${q.n} · ` : ''}ronda ${m.r}</small></figcaption></figure></div>`; });
    if (tr.length) pag.push(`<div class="al-s al-tr"><h2 class="f">Premios de la carrera</h2><ul class="trofeos">${tr.map((x, i) => `<li style="--c:${DEF[x.who].col};--d:${i * .12}s"><span class="med"><img src="${RET[x.who]}" alt=""></span><span class="tx"><b class="f">${x.t}</b><em>${x.n}</em><small>${x.x}</small></span></li>`).join('')}</ul></div>`);
    if (!fs.length) pag.unshift('<div class="al-s al-vacio"><p>Esta vez no hay fotos de la carrera, pero sí hay premios.</p></div>');
    pista.innerHTML = pag.join(''); ALBUM.n = pag.length; ALBUM.i = 0;
    $('#alPuntos').innerHTML = pag.map((_, i) => `<button type="button" aria-label="Página ${i + 1}" data-i="${i}"></button>`).join('');
    $('#album').hidden = false; $('#fin').classList.add('tapado'); son('carta'); vaAlbum(0, true);
  }
  function vaAlbum(i, ya) {
    const n = ALBUM.n; i = cl(i, 0, n - 1); const cambia = i !== ALBUM.i; ALBUM.i = i;
    $('#alPista').style.transform = `translateX(${-i * 100}%)`; $('#alPista').classList.toggle('ya', !!ya);
    [...$('#alPista').children].forEach((s, k) => s.classList.toggle('act', k === i));
    [...$('#alPuntos').children].forEach((b, k) => b.setAttribute('aria-current', k === i));
    const tr = ALBUM.trofeos.length && i === n - 1; $('#alTit').textContent = tr ? '¡Premios!' : 'Los mejores momentos';
    $('#alCuenta').textContent = !tr && ALBUM.fotos.length ? `${i + 1} de ${ALBUM.fotos.length}` : '';
    $('#alAnt').disabled = i === 0; $('#alSig').disabled = i === n - 1; $('#alCerrar').firstChild.textContent = i === n - 1 ? 'Cerrar ' : 'Saltar ';
    if (cambia && !ya) son(tr ? 'fanfarria' : 'tic');
  }
  const cierraAlbum = () => { $('#album').hidden = true; $('#fin').classList.remove('tapado'); son('toc'); };
  $('#alAnt').onclick = () => vaAlbum(ALBUM.i - 1); $('#alSig').onclick = () => vaAlbum(ALBUM.i + 1);
  $('#alCerrar').onclick = cierraAlbum; $('#alOtra').onclick = () => location.reload(); $('#fAlbum').onclick = () => abreAlbum();
  $('#alPuntos').onclick = e => { const b = e.target.closest('button'); if (b) vaAlbum(+b.dataset.i); };
  { let x0 = null, y0 = 0; const esc = $('#alEsc');
    esc.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
    esc.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) vaAlbum(ALBUM.i + (dx < 0 ? 1 : -1)); else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) { const r = esc.getBoundingClientRect(); vaAlbum(ALBUM.i + (e.clientX > r.left + r.width / 2 ? 1 : -1)); } });
    esc.addEventListener('pointercancel', () => { x0 = null; }); }
  addEventListener('keydown', e => { if ($('#album').hidden) return; if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); vaAlbum(ALBUM.i + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); vaAlbum(ALBUM.i - 1); } else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cierraAlbum(); } }, true);
  // récords entre nosotros: se guardan en esta computadora
  function apuntaRecords(r, g, eqs) {
    if (!hayPersonas()) return;
    const R = Object.assign({ partidas: 0, gana: {}, crater: null, minis: null, duelos: {} }, leer(REC));
    R.partidas++; (eqs ? eqs[0].l : [g]).forEach(p => { R.gana[p.who] = (R.gana[p.who] | 0) + 1; });
    if (J.fin === 'cima' && (!R.crater || J.ronda < R.crater.n)) R.crater = { n: J.ronda, who: g.who, largo: J.largo };
    J.jug.forEach(p => { if ((p.minis | 0) > 0 && (!R.minis || p.minis > R.minis.n)) R.minis = { n: p.minis, who: p.who }; if (p.duelos) R.duelos[p.who] = (R.duelos[p.who] | 0) + p.duelos; });
    escribir(REC, R);
  }
  function verRecords() {
    const R = leer(REC), nom = w => DEF[w] ? DEF[w].name : w;
    if (!R || !R.partidas) return carta({ titulo: 'Récords', texto: 'Todavía no hay carreras terminadas. ¡Jueguen la primera!', bot: ['Cerrar'] });
    const fila = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`, vic = QUIEN.filter(q => R.gana[q]).sort((a, b) => R.gana[b] - R.gana[a]), du = QUIEN.filter(q => R.duelos && R.duelos[q]).sort((a, b) => R.duelos[b] - R.duelos[a]);
    return carta({ titulo: 'Récords', ancha: 1, texto: `<ul class="rec">${fila('Carreras terminadas', R.partidas)}${vic.map(q => fila('Victorias de ' + nom(q), R.gana[q])).join('')}${R.crater ? fila('Cráter más rápido', `ronda ${R.crater.n} · ${nom(R.crater.who)} (${LARGO[R.crater.largo] ? LARGO[R.crater.largo].n.toLowerCase() : ''})`) : ''}${R.minis ? fila('Más minijuegos en una carrera', `${R.minis.n} · ${nom(R.minis.who)}`) : ''}${du.map(q => fila('Duelos ganados por ' + nom(q), R.duelos[q])).join('')}</ul>`, bot: ['Cerrar'] });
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
    const l = LARGO[conf.largo]; $('#largoTxt').textContent = `${l.t} ${META} casillas de la playa al cráter.` + (pe && conf.equipos ? ' Por equipos: gana el equipo de quien entre primero al cráter.' : '');
    const b = $('#bJugar'); b.disabled = act.length < 2; b.textContent = act.length < 2 ? 'Faltan jugadores' : '¡A jugar!';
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
  $('#bJugar').onclick = () => { const l = QUIEN.filter(q => conf.e[q] !== 'no').map(q => [q, conf.e[q]]); if (l.length < 2) return; SON.despierta(); J = nuevaJ(conf.largo, l); try { localStorage.removeItem(ALB); localStorage.removeItem('isla.partida.v5'); } catch (e) { } son('puerta'); empieza(true); };
  $('#bCont').onclick = () => {
    const s = leer(CLAVE); if (!s || s.v !== 6 || !LARGO[s.largo]) return; SON.despierta();
    // las fotos del álbum se guardan aparte; si no están (o no cupieron), se sigue sin ellas
    const al = leer(ALB), fotos = al && al.id === s.id && Array.isArray(al.fotos) ? al.fotos.filter(x => x && x.foto) : [];
    J = { id: s.id || Date.now().toString(36), largo: s.largo, ronda: s.ronda, turno: s.turno, fin: null, equipos: !!s.equipos, ev: s.ev || null, evProx: s.evProx || s.ronda + 3, evUlt: s.evUlt, cerrado: {}, recta: s.recta || 0, miniUlt: s.miniUlt, bolsa: s.bolsa || {}, lider: s.lider || null, mom: s.mom || [], album: fotos,
      jug: s.jug.filter(p => DEF[p.who] && N[p.nodo]).map(p => Object.assign({ n: DEF[p.who].name, look: conf.look[p.who], eq: null, minis: 0, duelos: 0, turnos: 0, col: null, e: {}, ia: { riesgo: .5 } }, p)) };
    J.jug.forEach(p => { if (p.dado && !DADO[p.dado]) p.dado = null; });
    if (J.jug.length < 2) return; J.turno = Math.min(J.turno, J.jug.length - 1); son('puerta'); empieza(false);
  };
  $('#bMini').onclick = async () => {
    if (typeof MINI === 'undefined' || !MINI.lista.length) return; SON.despierta();
    const l = QUIEN.filter(q => conf.e[q] !== 'no'); if (l.length < 2) return;
    const i = await carta({ img: ico('duelo'), titulo: 'Minijuegos', texto: 'Elige uno para practicar. Aquí no se gana ni se pierde nada.', ancha: 1, bot: [...MINI.lista.map(m => ({ t: m.n, sub: m.d || '' })), 'Volver'] });
    const m = MINI.lista[i]; if (!m) return;
    // el formato: los de equipo piden 4 jugadores; si el juego admite varios, se elige
    const fs = formatosDe(m).filter(f => f === 'libre' || l.length === 4);
    if (!fs.length) { await carta({ img: ico('duelo'), titulo: m.n, texto: `Este minijuego es de ${lista(formatosDe(m).map(f => NOMF[f].toLowerCase()))}: hace falta jugar con 4.`, bot: ['Volver'] }); return; }
    let f = fs[0];
    if (fs.length > 1) { const k = await carta({ img: ico('duelo'), titulo: m.n, texto: '¿Cómo lo juegan?', bot: [...fs.map(x => NOMF[x]), 'Volver'] }); if (k == null || k >= fs.length) return; f = fs[k]; }
    // equipos: Lucho y Yorka juntos si están los dos (como en el modo por equipos); si no, los dos primeros contra los otros dos. En 1 contra 3 va solo el primero.
    let eq = null, solo = null;
    let equipos;
    if (f === '2v2') eq = l.includes('lucho') && l.includes('yorka') ? l.map(q => q === 'lucho' || q === 'yorka' ? 0 : 1) : [0, 0, 1, 1];
    if (f === '2v2' && l.includes('lucho') && l.includes('yorka')) equipos = [{ n: NOMEQ.rosa, col: COLEQ.rosa }, { n: NOMEQ.azul, col: COLEQ.azul }];
    if (f === '1v3') { solo = 0; eq = [0, 1, 1, 1]; }
    $('#inicio').hidden = true; SON.musica(-1);
    await JG.minijuego(m.id, l.map(q => ({ who: q, look: conf.look[q], n: DEF[q].name, tipo: conf.e[q], col: DEF[q].col })), conf.mudo, conf.dif, f === 'libre' ? { formato: 'libre' } : { formato: f, equipo: eq, solo, equipos });
    $('#inicio').hidden = false;
  };

  /* ---------- menús ---------- */
  const CAL = JG.calidades || ['auto', 'alta', 'media', 'baja'], CALN = { auto: 'automática', ultra: 'ultra', alta: 'alta', media: 'media', baja: 'baja' };
  if (!CAL.includes(conf.calidad)) conf.calidad = 'auto';
  function pintaMenu() { $('#mSon').textContent = 'Sonidos: ' + (conf.mudo ? 'no' : 'sí'); $('#mMus').textContent = 'Música: ' + (conf.musica ? 'sí' : 'no'); $('#mCal').textContent = 'Calidad de imagen: ' + CALN[conf.calidad]; $('#mFull').textContent = 'Pantalla completa: ' + (document.fullscreenElement ? 'sí' : 'no'); }
  // pantalla completa (F): en el iPhone no existe para páginas (se logra agregándolo a la pantalla de inicio); si ya está así, el botón sobra.
  if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled) || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone) document.body.classList.add('sinFull');
  const pantalla = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) { } };
  $('#bFull').onclick = $('#mFull').onclick = () => { son('toc'); pantalla(); };
  document.addEventListener('fullscreenchange', () => { const v = !!document.fullscreenElement; $('#bFull').setAttribute('aria-pressed', v); $('#bFull').firstChild.textContent = v ? 'Salir de pantalla completa ' : 'Pantalla completa '; pintaMenu(); });
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '')) pantalla(); });
  const abreAyuda = () => { $('#ayuda').hidden = false; };
  const pausa = v => { if ($('#hud').hidden || JG.mini || EXPLORA.abierto) return; $('#menu').hidden = !v; if (v) pintaMenu(); HUD.pausa(v); };
  const cierraAyuda = () => { $('#ayuda').hidden = true; if (E.pausa) $('#menu').hidden = false; };
  $('#bComo').onclick = abreAyuda; $('#mAyuda').onclick = () => { $('#menu').hidden = true; abreAyuda(); }; $('#aCerrar').onclick = cierraAyuda;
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
    W = await JG.arma(conf.look); N = JG.N; META = W.tab.meta; CR = W.tab.cruces;
    // la ayuda: qué hace cada casilla, cada trampa y cada lugar, y los dados de premio
    const fila = (img, b, d) => `<li><img src="${img}" alt=""><span><b>${b}.</b> ${d}</span></li>`;
    $('#lista').innerHTML = Object.keys(TIPOS).filter(k => !['trampa', 'premio', 'lugar'].includes(k)).map(k => fila(ico(k), TIPOS[k].n, TIPOS[k].d)).join('')
      + ['tesoro', 'mirador'].map(s => fila(ico('premio', s), SUBS[s], SUBD[s])).join('')
      + ['ola', 'bloqueo', 'telarana', 'ciclope', 'socavon', 'videollamada', 'trading', 'caida', 'derrumbe', 'lava'].map(s => fila(ico('trampa', s), SUBS[s], SUBD[s])).join('')
      + ['farmacia', 'gorditas', 'cine', 'juegos', 'levelup', 'bolsa', 'karaoke'].map(s => fila(ico('lugar', s), SUBS[s], SUBD[s])).join('');
    $('#listaObj').innerHTML = ['oro', 'plata', 'bronce'].map(k => fila(icoDado(k), DADO[k].n, `Sale ${DADO[k].d}. Lo ganas en un minijuego (o con una carta) y se usa en tu siguiente turno en lugar de un dado normal.`)).join('')
      + fila(HUD.icoObj('escudo'), 'Casco', 'Te salva de la próxima trampa. Se usa solo.');
    $('#bCont').hidden = !(leer(CLAVE) || {}).v; $('#bMini').hidden = !(typeof MINI !== 'undefined' && MINI.lista.length);
    portada(); pintaInicio(); JG.CAM.corta(); $('#inicio').hidden = false; $('#carga').hidden = true;
  }

  // para pruebas desde la consola
  window.ISLA = {
    get J() { return J; }, get N() { return N; }, get W() { return W; }, JG, conf, LARGO, REG, DADO,
    turbo: v => { E.turbo = v; }, vel: v => { E.vel = v; },
    reglas(o = {}) { Object.assign(REG, o.REG || {}); Object.keys(LARGO).forEach(k => { if (o[k]) Object.assign(LARGO[k], o[k]); }); return { REG, LARGO }; },
    truco: a => { truco = a; }, evento: id => nuevoEvento(id), finEvento: () => { quitaEvento(); pinta(); }, EVENTOS, records: verRecords,
    minijuego: () => minijuego(), colores: c => { colPrueba = c; }, duelo: i => duelo(J.jug[i]), album: () => abreAlbum(), trofeos: () => trofeos(), formato: () => armaFormato(), get ALBUM() { return ALBUM; },
    pon(i, nodo, o = {}) { const p = J.jug[i]; if (nodo != null) { p.nodo = nodo; JG.coloca(figs[p.who], N[nodo]); } Object.assign(p, o); pinta(); },
    // juega carreras completas entre máquinas, sin animación, para afinar reglas; o = { minis }
    async sim(veces = 30, largo = 'normal', nj = 4, equipos = false, o = {}) {
      const res = [], sum = {}; E.turbo = true; const minis0 = conf.minis, eq0 = conf.equipos; conf.equipos = equipos; if (o.minis != null) conf.minis = o.minis;
      const cruce = {}, tramos = {}, duel = {}, colSt = {}; let lidGana = 0, ultTop2 = 0, ultGana = 0, nMit = 0, volaron = 0, volaronGanan = 0, turnosTot = 0; const lugarFin = {};
      for (let i = 0; i < veces; i++) {
        J = nuevaJ(largo, QUIEN.slice(0, nj).map(q => [q, 'maquina'])); L = LARGO[largo]; mide(); await corre();
        const ord = orden(), g = J.equipos ? ord.find(p => p.eq === ordenEq()[0].e) : ord[0];
        Object.keys(J.st || {}).forEach(k => { sum[k] = (sum[k] | 0) + J.st[k]; });
        Object.keys(J.cruce).forEach(a => { const c = cruce[a] || (cruce[a] = {}); Object.keys(J.cruce[a]).forEach(t => { c[t] = (c[t] | 0) + J.cruce[a][t]; }); });
        J.tramo.forEach(([c, at, t]) => { const k = c + ':' + at, r = tramos[k] || (tramos[k] = [0, 0]); r[0] += t; r[1]++; });
        Object.keys(J.duel).forEach(k => { const d = duel[k] || (duel[k] = { n: 0, reta: 0, atras: 0, atrasGana: 0 }); Object.keys(d).forEach(x => { d[x] += J.duel[k][x]; }); });
        Object.keys(J.colSt).forEach(k => { const r = colSt[k] || (colSt[k] = J.colSt[k].map(() => 0)); J.colSt[k].forEach((v, i) => { r[i] += v; }); });
        turnosTot += J.jug.reduce((x, p) => x + (p.turnos | 0), 0);
        const mid = J.fotos[Math.max(0, Math.floor(J.fotos.length / 2) - 1)], porAs = [...J.jug].sort((a, b) => a.asiento - b.asiento);
        if (mid && !J.equipos) { const r0 = mid.map((x, k) => k).sort((a, b) => mid[b] - mid[a]), lid = porAs[r0[0]], ult = porAs[r0[r0.length - 1]]; nMit++; if (lid === g) lidGana++; if (ult === g) ultGana++; if (ord.indexOf(ult) < 2) ultTop2++; }
        J.jug.forEach(p => { const k = ord.indexOf(p); (lugarFin[p.who] = lugarFin[p.who] || [0, 0, 0, 0])[k]++; if (p.volo) { volaron++; if (p === g) volaronGanan++; } });
        res.push({ fin: J.fin, ronda: J.ronda, gana: g.who, asiento: g.asiento, eq: J.equipos ? ordenEq()[0].e : -1 });
      }
      E.turbo = false; J = null; conf.minis = minis0; conf.equipos = eq0;
      const c = res.filter(r => r.fin === 'cima'), rs = res.map(r => r.ronda).sort((a, b) => a - b), q = k => rs[Math.min(rs.length - 1, Math.floor(rs.length * k))], por = {}; Object.keys(sum).forEach(k => { por[k] = +(sum[k] / veces).toFixed(2); });
      const cruces = CR.map(cc => { const t = cruce[cc.n] || {}, tot = Object.values(t).reduce((x, y) => x + y, 0) || 1, tr = k => tramos[cc.n + ':' + k] ? +(tramos[cc.n + ':' + k][0] / tramos[cc.n + ':' + k][1]).toFixed(2) : null;
        return { nom: cc.nom, largo: cc.largo, corto: cc.corto, atajoPct: Math.round((t[N[cc.n].next[1]] | 0) / tot * 100), turnosCamino: tr(0), turnosAtajo: tr(1) }; });
      return { veces, largo, nj, minis: o.minis != null ? o.minis : minis0, casillas: META, pctCrater: Math.round(c.length / veces * 100), rondasMin: rs[0], rondasP10: q(.1), rondasMed: q(.5), rondasP90: q(.9), rondasMax: rs[rs.length - 1], rondaMedia: +(res.reduce((x, r) => x + r.ronda, 0) / veces).toFixed(1),
        turnosPorPartida: +(turnosTot / veces).toFixed(1), asientos: Array.from({ length: nj }, (_, a) => res.filter(r => r.asiento === a).length).join(' '), quien: QUIEN.slice(0, nj).map(q => q + ' ' + res.filter(r => r.gana === q).length).join(', '), lugarFin,
        equipos: equipos ? [0, 1].map(e => res.filter(r => r.eq === e).length).join(' ') : '',
        liderMitadGana: nMit ? Math.round(lidGana / nMit * 100) : null, ultimoMitadTop2: nMit ? Math.round(ultTop2 / nMit * 100) : null, ultimoMitadGana: nMit ? Math.round(ultGana / nMit * 100) : null,
        cruces, volaron: +(volaron / veces).toFixed(2), volaronGanan: volaron ? Math.round(volaronGanan / volaron * 100) : null, porPartida: por,
        formatos: (() => { const t = ['libre', '2v2', '1v3'].map(k => sum['f_' + k] | 0), s = t.reduce((a, b) => a + b, 0) || 1; return { libre: Math.round(t[0] / s * 100), '2v2': Math.round(t[1] / s * 100), '1v3': Math.round(t[2] / s * 100), porPartida: +(s / veces).toFixed(1) }; })(),
        duelos: Object.fromEntries(Object.entries(duel).map(([k, d], _, all) => [k, { n: d.n, pct: Math.round(d.n / all.reduce((a, x) => a + x[1].n, 0) * 100), retaGana: Math.round(d.reta / d.n * 100), atrasPct: Math.round(d.atras / d.n * 100), atrasGana: d.atras ? Math.round(d.atrasGana / d.atras * 100) : null }])),
        colores: Object.fromEntries(Object.entries(colSt).map(([k, r]) => [k, k === 'solo' ? Math.round(r[1] / r[0] * 100) + '% gana solo' : `n ${r[0]} · premio medio ${(r[1] / r[0]).toFixed(2)} · gana ${Math.round(r[2] / r[0] * 100)}%`])) };
    }
  };
  arranca();
})();
