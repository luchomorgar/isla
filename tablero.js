'use strict';
/* El tablero: una carrera de la playa al cráter del volcán. Un solo camino que pasa por toda la isla, con tres cruces donde hay un atajo peligroso.
   TABLERO.crea() devuelve { N, E, ... }. Cada nodo: { id, x, y, z, tipo, sub, zona, next[], prev, paso, r, dir }.
   next[0] es siempre el camino; en un cruce next[1] es el atajo. paso = casilla de la carrera (en un atajo, lo que vale por avance).
   Algunas casillas traen además: lugar (clave del rincón de la isla que tiene al lado, en W.lugares, para la cámara), atajo (número del cruce
   si la casilla está en su atajo) y estacion (la llegada del teleférico).
   Cada camino E['a>b']: { a, b, pts (Vector3 a lo largo del camino), aire (true donde hay puente), sup (superficie), L }.
   Las coordenadas de diseño van como [x, z, y]: x crece al este, z crece al sur, y es la altura. */
const TABLERO = (() => {
  const T = THREE, PI = Math.PI;
  const ZONAS = ['La Playa', 'El Valle', 'La Altura', 'El Volcán'];
  // c = color, n = nombre, d = lo que hace (una línea)
  const TIPOS = {
    salida: { c: '#2fbf6b', n: 'Salida', d: 'Aquí empiezan todos.' },
    azul: { c: '#3b9cf2', n: 'Azul', d: 'Avanzas 2 casillas.' },
    roja: { c: '#f0564f', n: 'Roja', d: 'Retrocedes 2 casillas.' },
    sorpresa: { c: '#a66bf0', n: 'Sorpresa', d: 'Sale una carta: puede ser buena o mala.' },
    robo: { c: '#a61e4d', n: 'Zorro', d: 'El zorro asusta al que va primero: retrocede 3.' },
    tienda: { c: '#f06595', n: 'Casco', d: 'Te dan un casco: te salva de la próxima trampa.' },
    premio: { c: '#12b886', n: 'Premio', d: 'Avanzas 4 casillas.' },
    trampa: { c: '#2b2530', n: 'Trampa', d: 'Cuidado: te hace retroceder o perder un turno.' },
    trufi: { c: '#ff8a3c', n: 'Trufi', d: 'El trufi te lleva 3 casillas adelante.' },
    teleferico: { c: '#19b8a6', n: 'Teleférico', d: 'Subes al teleférico: avanzas 10 casillas.' },
    bajada: { c: '#0b7a70', n: 'Bajada', d: 'El teleférico te regresa: retrocedes 10 casillas.' },
    estacion: { c: '#19b8a6', n: 'Estación', d: 'Aquí llega el teleférico. No pasa nada.' },
    vuelo: { c: '#2748a8', n: 'Aeropuerto', d: 'Tiras un dado: con un 6 subes al avión y bajas en paracaídas al comienzo de El Alto.' },
    paracaidas: { c: '#4c8be8', n: 'Llegada en paracaídas', d: 'Aquí bajan en paracaídas los que vuelan desde la Playa. No pasa nada.' },
    llegada: { c: '#2748a8', n: 'Aeropuerto de El Alto', d: 'Aquí paran los aviones. Si un derrumbe te tumba en el volcán, ruedas hasta aquí.' },
    duelo: { c: '#5f3dc4', n: 'Duelo', d: 'Eliges a quién retar y cuánto apostar (2, 4 o 6 casillas): quien gana el minijuego avanza eso y el otro retrocede lo mismo.' },
    lugar: { c: '#0b7285', n: 'Lugar de la isla', d: 'Un rincón famoso de la isla. Cada uno hace algo distinto.' },
    cruce: { c: '#f59f00', n: 'Cruce', d: 'Aquí eliges: el camino largo y seguro o el atajo peligroso. Al entrar al atajo tiras un dado: con poco te caes y te quedas en el cruce.' },
    borde: { c: '#8a5412', n: 'Borde del cráter', d: 'Para entrar al cráter necesitas el número justo o un 6.' },
    cima: { c: '#ffc93d', n: 'El cráter', d: 'El primero en entrar gana la carrera.' }
  };
  // Trampas, premios y lugares (lo que hace cada uno: SUBD; los efectos están en partida.js)
  const SUBS = {
    ola: 'Ola gigante', bloqueo: 'Bloqueo', ciclope: 'Polifemo', telarana: 'Telaraña', derrumbe: 'Derrumbe', videollamada: 'Videollamada', lava: 'Lava', trading: 'Trading',
    caida: 'Barranco', socavon: 'Socavón',
    tesoro: 'Tesoro', caballo: 'El caballo de Troya', mirador: 'El mirador', maleta: 'La maleta perdida', ofrenda: 'La ofrenda', veta: 'Veta de plata',
    farmacia: 'Farmacia Simi', gorditas: 'Gorditas de la Cruz', cine: 'Cine Norte', juegos: 'Juegos de Mesa', levelup: 'Level Up', bolsa: 'La Bolsa', karaoke: 'Karaoke'
  };
  const SUBD = {
    ola: 'Una ola te arrastra: retrocedes 4.', bloqueo: 'Calle bloqueada: pierdes un turno.', ciclope: 'Polifemo te atrapa: pierdes un turno.', telarana: 'Te pegas en la telaraña: pierdes un turno.',
    derrumbe: 'Ruedas cerro abajo hasta el aeropuerto de El Alto.', videollamada: 'Te llaman: tu próximo tiro es con un solo dado.', lava: 'Lava: regresas al pie del volcán.', trading: 'Mala inversión: retrocedes 5.',
    caida: 'Te caes al barranco: vuelves al cruce donde empieza el atajo.', socavon: 'Te caes a un socavón: pierdes un turno.',
    tesoro: 'Avanzas 4.', caballo: 'Avanzas 4.', maleta: 'Avanzas 4.', ofrenda: 'Avanzas 4.', veta: 'Avanzas 4.', mirador: 'Desde el mirador ves todo: tiras otra vez.',
    farmacia: 'Vitaminas: tu próximo tiro lleva un dado de bronce.', gorditas: 'Comes rico y corres: avanzas 3.', cine: 'Invitas al cine al que va primero: pierde su próximo turno.',
    juegos: 'Juegas una partida: tiras otra vez.', levelup: 'Subes de nivel: avanzas 4.', bolsa: 'Tiras un dado: con 4, 5 o 6 avanzas 5; si no, retrocedes 3.', karaoke: 'Cantas: tiras un dado y avanzas lo que salga.'
  };
  const PASO = 4.5, K = 12;   // distancia entre casillas y muestras por camino

  /* ---------- dibujos de las casillas ---------- */
  const icos = {};
  function icono(tipo, pide, sub) {
    const key = tipo + (pide || '') + (sub || ''); if (icos[key]) return icos[key];
    const c = icos[key] = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), W = '#ffffff', bg = TIPOS[tipo].c, Y = '#ffd43b';
    x.fillStyle = bg; x.fillRect(0, 0, 256, 256); x.fillStyle = W; x.strokeStyle = W; x.lineCap = x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const txt = (s, sz, px = 128, py = 136, f = W) => { x.fillStyle = f; x.font = `600 ${sz}px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; x.fillText(s, px, py); };
    const star = (cx, cy, R, f) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 - PI / 2, q = i % 2 ? R * .47 : R; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); };
    const rb = (px, py, w, h, r, f) => { x.fillStyle = f; x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); x.fill(); };
    const dot = (cx, cy, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(cx, cy, r, 0, PI * 2); x.fill(); };
    const lin = (pts, w, f) => { x.strokeStyle = f; x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.stroke(); };
    if (tipo === 'azul') txt('+2', 150);
    else if (tipo === 'roja') txt('−2', 150);
    else if (tipo === 'sorpresa') txt('?', 190, 128, 140);
    else if (tipo === 'estrella') star(128, 134, 96, W);
    else if (tipo === 'puerta') { star(88, 132, 66, '#ffab0f'); txt(String(pide), 130, 192, 138, '#4a3b32'); }
    else if (tipo === 'robo') { x.beginPath(); x.ellipse(128, 128, 94, 48, 0, 0, PI * 2); x.fill(); for (const s of [1, -1]) { x.fillStyle = bg; x.beginPath(); x.ellipse(128 + s * 42, 128, 24, 17, -s * .2, 0, PI * 2); x.fill(); } }
    else if (tipo === 'trufi') { rb(44, 74, 168, 92, 26, W); rb(60, 88, 38, 32, 7, bg); rb(108, 88, 38, 32, 7, bg); rb(156, 88, 40, 32, 7, bg); for (const px of [88, 170]) { dot(px, 168, 26, bg); dot(px, 168, 17, W); } }
    else if (tipo === 'teleferico') { lin([[36, 74], [220, 46]], 12, W); lin([[128, 60], [128, 104]], 10, W); rb(76, 100, 104, 100, 24, W); rb(92, 118, 72, 38, 8, bg); }
    else if (tipo === 'tienda') { x.beginPath(); x.arc(128, 150, 86, PI, 0); x.closePath(); x.fill(); rb(28, 142, 200, 30, 14, W); rb(118, 58, 20, 92, 8, bg); dot(128, 114, 14, Y); }
    else if (tipo === 'cruce') { const O2 = '#5a3d1e'; rb(118, 56, 20, 168, 8, O2); x.fillStyle = '#2fbf6b'; x.beginPath(); x.moveTo(52, 70); x.lineTo(176, 70); x.lineTo(210, 96); x.lineTo(176, 122); x.lineTo(52, 122); x.closePath(); x.fill(); x.fillStyle = '#f0564f'; x.beginPath(); x.moveTo(204, 136); x.lineTo(80, 136); x.lineTo(46, 162); x.lineTo(80, 188); x.lineTo(204, 188); x.closePath(); x.fill(); }
    else if (tipo === 'bajada' || tipo === 'estacion') { lin([[36, 60], [220, 34]], 12, W); lin([[128, 48], [128, 84]], 10, W); rb(70, 80, 116, 92, 22, W); rb(86, 96, 84, 34, 8, bg); x.fillStyle = W; x.beginPath(); if (tipo === 'bajada') { x.moveTo(92, 186); x.lineTo(164, 186); x.lineTo(128, 236); } else { x.moveTo(92, 226); x.lineTo(164, 226); x.lineTo(128, 180); } x.closePath(); x.fill(); }
    else if (tipo === 'borde') { x.lineWidth = 26; x.strokeStyle = W; x.beginPath(); x.ellipse(128, 136, 92, 58, 0, 0, PI * 2); x.stroke(); x.fillStyle = '#ff8a3c'; x.beginPath(); x.ellipse(128, 136, 62, 32, 0, 0, PI * 2); x.fill(); txt('6', 70, 128, 140, W); }
    else if (tipo === 'salida') { lin([[86, 54], [86, 208]], 15, W); x.fillStyle = W; x.beginPath(); x.moveTo(98, 54); x.lineTo(198, 94); x.lineTo(98, 134); x.closePath(); x.fill(); }
    else if (tipo === 'cima') { x.fillStyle = '#8a5412'; x.beginPath(); [[56, 172], [46, 86], [94, 126], [128, 60], [162, 126], [210, 86], [200, 172]].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fill(); rb(56, 182, 144, 22, 8, '#8a5412'); }
    else if (tipo === 'vuelo' || tipo === 'llegada') { if (tipo === 'llegada') { rb(40, 196, 176, 16, 8, W); } x.save(); x.translate(126, 132); x.rotate(PI / 4); x.fillStyle = W; x.beginPath(); x.ellipse(0, 0, 19, 96, 0, 0, PI * 2); x.fill(); x.beginPath(); x.moveTo(0, -34); x.lineTo(98, 34); x.lineTo(98, 56); x.lineTo(0, 24); x.lineTo(-98, 56); x.lineTo(-98, 34); x.closePath(); x.fill(); x.beginPath(); x.moveTo(0, 58); x.lineTo(42, 88); x.lineTo(42, 102); x.lineTo(0, 90); x.lineTo(-42, 102); x.lineTo(-42, 88); x.closePath(); x.fill(); x.restore(); }
    else if (tipo === 'paracaidas') { x.beginPath(); x.moveTo(30, 112); x.bezierCurveTo(30, 30, 226, 30, 226, 112); for (let i = 4; i >= 0; i--) x.quadraticCurveTo(30 + (i + .5) * 39.2, 92, 30 + i * 39.2, 112); x.closePath(); x.fill(); x.fillStyle = bg; for (const px of [88, 168]) { x.beginPath(); x.moveTo(px, 50); x.quadraticCurveTo(px + (px < 128 ? -14 : 14), 80, px, 104); x.lineTo(px + (px < 128 ? 10 : -10), 104); x.quadraticCurveTo(px + (px < 128 ? -2 : 2), 78, px + (px < 128 ? 12 : -12), 46); x.closePath(); x.fill(); }
      lin([[34, 112], [116, 178]], 6, W); lin([[108, 106], [122, 176]], 6, W); lin([[148, 106], [134, 176]], 6, W); lin([[222, 112], [140, 178]], 6, W); dot(128, 186, 17, W); rb(112, 196, 32, 40, 12, W); }
    else if (tipo === 'duelo') { for (const s of [1, -1]) { x.save(); x.translate(128, 126); x.rotate(s * PI / 4); rb(-9, -104, 18, 152, 8, W); rb(-36, 40, 72, 17, 8, W); rb(-8, 54, 16, 38, 6, W); dot(0, 98, 14, W); x.restore(); } }
    else if (tipo === 'atajo') { x.lineWidth = 24; x.strokeStyle = W; x.beginPath(); x.arc(88, 96, 40, 0, PI * 2); x.stroke(); lin([[118, 126], [204, 212]], 24, W); lin([[166, 176], [190, 152]], 20, W); lin([[198, 208], [222, 184]], 20, W); }
    else if (tipo === 'premio') {
      if (sub === 'maleta') { x.lineWidth = 16; x.strokeStyle = W; x.beginPath(); x.roundRect(96, 46, 64, 52, 14); x.stroke(); rb(42, 86, 172, 124, 22, W); rb(74, 86, 16, 124, 0, bg); rb(166, 86, 16, 124, 0, bg); }
      else if (sub === 'ofrenda') { for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; dot(128 + Math.cos(a) * 60, 130 + Math.sin(a) * 60, 34, W); } dot(128, 130, 44, W); dot(128, 130, 24, bg); }
      else if (sub === 'veta') { lin([[72, 204], [184, 66]], 24, W); x.lineWidth = 30; x.strokeStyle = W; x.beginPath(); x.arc(118, 132, 98, -PI * .64, -PI * .06); x.stroke(); }
      else if (sub === 'quincena') { rb(40, 76, 176, 108, 18, W); dot(128, 130, 34, bg); txt('$', 56, 128, 134, W); }
      else if (sub === 'tesoro') { x.fillStyle = W; x.beginPath(); [[128, 44], [206, 112], [128, 216], [50, 112]].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fill(); lin([[50, 112], [206, 112]], 8, bg); lin([[96, 112], [128, 44], [160, 112], [128, 216], [96, 112]], 8, bg); }
      else if (sub === 'mirador') { dot(128, 132, 44, W); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; lin([[128 + Math.cos(a) * 64, 132 + Math.sin(a) * 64], [128 + Math.cos(a) * 92, 132 + Math.sin(a) * 92]], 14, W); } }
      else { rb(52, 104, 152, 104, 16, W); rb(42, 76, 172, 40, 12, W); rb(116, 76, 24, 132, 0, bg); x.lineWidth = 12; x.strokeStyle = W; x.beginPath(); x.ellipse(104, 60, 24, 16, -.4, 0, PI * 2); x.stroke(); x.beginPath(); x.ellipse(152, 60, 24, 16, .4, 0, PI * 2); x.stroke(); }
    }
    else if (tipo === 'lugar') {
      if (sub === 'farmacia') { rb(100, 46, 56, 164, 18, W); rb(46, 100, 164, 56, 18, W); }
      else if (sub === 'gorditas') { x.beginPath(); x.ellipse(128, 136, 96, 62, 0, 0, PI * 2); x.fill(); x.fillStyle = bg; x.beginPath(); x.ellipse(128, 120, 66, 22, 0, PI, PI * 2); x.fill(); for (const [px, py] of [[84, 158], [128, 168], [172, 158]]) dot(px, py, 9, bg); }
      else if (sub === 'cine') { rb(40, 92, 176, 116, 14, W); x.save(); x.translate(40, 92); x.rotate(-.32); rb(0, -40, 176, 34, 8, W); x.fillStyle = bg; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(22 + i * 42, -40); x.lineTo(44 + i * 42, -40); x.lineTo(30 + i * 42, -6); x.lineTo(8 + i * 42, -6); x.closePath(); x.fill(); } x.restore(); x.fillStyle = bg; x.beginPath(); x.moveTo(110, 122); x.lineTo(160, 150); x.lineTo(110, 178); x.closePath(); x.fill(); }
      else if (sub === 'juegos') { dot(128, 70, 34, W); x.beginPath(); x.moveTo(96, 104); x.lineTo(160, 104); x.lineTo(186, 196); x.lineTo(70, 196); x.closePath(); x.fill(); rb(56, 190, 144, 28, 12, W); }
      else if (sub === 'levelup') { x.beginPath(); x.moveTo(128, 34); x.lineTo(214, 128); x.lineTo(162, 128); x.lineTo(162, 214); x.lineTo(94, 214); x.lineTo(94, 128); x.lineTo(42, 128); x.closePath(); x.fill(); }
      else if (sub === 'bolsa') { for (const [px, y0, y1, h0, h1] of [[72, 64, 200, 96, 168], [128, 44, 176, 70, 140], [184, 88, 214, 120, 190]]) { lin([[px, y0], [px, y1]], 10, W); rb(px - 22, h0, 44, h1 - h0, 8, W); } }
      else { rb(92, 38, 72, 112, 36, W); x.lineWidth = 14; x.strokeStyle = W; x.beginPath(); x.arc(128, 112, 62, 0, PI); x.stroke(); lin([[128, 174], [128, 212]], 14, W); lin([[92, 214], [164, 214]], 14, W); x.fillStyle = bg; for (let i = 0; i < 3; i++) rb(104, 60 + i * 20, 48, 7, 3, bg); }
    }
    else if (tipo === 'trampa') {
      x.fillStyle = Y; x.strokeStyle = Y;
      if (sub === 'trading') { lin([[38, 62], [84, 104], [114, 78], [158, 146], [184, 126], [208, 186]], 18, Y); x.fillStyle = Y; x.beginPath(); x.moveTo(232, 216); x.lineTo(172, 206); x.lineTo(222, 156); x.closePath(); x.fill(); rb(40, 150, 22, 62, 5, Y); rb(76, 172, 22, 40, 5, Y); rb(112, 190, 22, 22, 5, Y); }
      else if (sub === 'ola') { x.lineWidth = 18; for (const dy of [0, 52]) { x.beginPath(); x.moveTo(40, 110 + dy); x.bezierCurveTo(70, 70 + dy, 100, 70 + dy, 128, 110 + dy); x.bezierCurveTo(156, 150 + dy, 186, 150 + dy, 216, 110 + dy); x.stroke(); } }
      else if (sub === 'bloqueo') { rb(36, 96, 184, 52, 10, Y); x.fillStyle = bg; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(52 + i * 46, 148); x.lineTo(78 + i * 46, 96); x.lineTo(98 + i * 46, 96); x.lineTo(72 + i * 46, 148); x.closePath(); x.fill(); } rb(58, 148, 16, 60, 4, Y); rb(182, 148, 16, 60, 4, Y); }
      else if (sub === 'ciclope') { x.beginPath(); x.ellipse(128, 132, 92, 58, 0, 0, PI * 2); x.fill(); dot(128, 132, 38, bg); dot(128, 132, 16, Y); lin([[60, 60], [196, 60]], 16, Y); }
      else if (sub === 'telarana') { for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .26; lin([[128, 128], [128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98]], 8, Y); } for (const R of [34, 64, 92]) { x.lineWidth = 7; x.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * PI * 2 + .26; x[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * R, 128 + Math.sin(a) * R); } x.stroke(); } }
      else if (sub === 'derrumbe') { dot(96, 160, 46, Y); dot(168, 168, 36, Y); dot(140, 96, 34, Y); lin([[60, 60], [84, 84]], 10, Y); lin([[196, 52], [180, 76]], 10, Y); }
      else if (sub === 'caida') { x.beginPath(); x.moveTo(40, 92); x.lineTo(120, 92); x.lineTo(120, 214); x.lineTo(40, 214); x.closePath(); x.fill(); lin([[150, 70], [200, 70], [200, 190]], 18, Y); x.beginPath(); x.moveTo(176, 186); x.lineTo(224, 186); x.lineTo(200, 226); x.closePath(); x.fill(); }
      else if (sub === 'socavon') { x.beginPath(); x.ellipse(128, 160, 92, 40, 0, 0, PI * 2); x.fill(); x.fillStyle = bg; x.beginPath(); x.ellipse(128, 164, 62, 22, 0, 0, PI * 2); x.fill(); dot(92, 84, 22, Y); dot(150, 70, 16, Y); dot(176, 104, 12, Y); }
      else if (sub === 'videollamada') { rb(40, 84, 124, 96, 20, Y); x.beginPath(); x.moveTo(172, 124); x.lineTo(216, 92); x.lineTo(216, 172); x.lineTo(172, 140); x.closePath(); x.fill(); dot(84, 118, 12, bg); }
      else { x.beginPath(); x.moveTo(128, 28); x.bezierCurveTo(150, 80, 208, 110, 208, 164); x.bezierCurveTo(208, 210, 172, 234, 128, 234); x.bezierCurveTo(84, 234, 48, 210, 48, 164); x.bezierCurveTo(48, 130, 76, 118, 84, 84); x.bezierCurveTo(100, 100, 108, 110, 112, 124); x.bezierCurveTo(124, 100, 130, 66, 128, 28); x.fill(); x.fillStyle = '#ff6b2c'; x.beginPath(); x.ellipse(128, 186, 34, 40, 0, 0, PI * 2); x.fill(); }
    }
    if (tipo === 'premio' && sub !== 'mirador') { x.globalAlpha = .9; rb(78, 200, 100, 46, 20, '#0b7a5c'); x.globalAlpha = 1; txt('+4', 40, 128, 225, W); }
    return c;
  }

  /* ---------- puentes: donde el camino va por el aire y el terreno no se aplana ---------- */
  const VC = [70, -60];   // centro del volcán
  const PUENTES = [
    { n: 'odisea1', x: 56.5, z: 40.6, r: 7.4, tipo: 'madera' },
    { n: 'odisea2', x: 56.6, z: 53.2, r: 7.4, tipo: 'madera' },
    { n: 'arana', x: 30.4, z: -71.6, r: 4.2, tipo: 'tela' },
    { n: 'crater', x: VC[0], z: VC[1], r: 7.6, r0: 2.9, tipo: 'piedra' },
    { n: 'mina1', x: -40.6, z: -47.7, r: 5.2, tipo: 'madera' },
    { n: 'mina2', x: -47.5, z: -34.7, r: 5, tipo: 'madera' }
  ];
  // explanadas: partes que el terreno deja planas a una altura (pistas, plataformas, plazas). Rectángulo { x0, z0, x1, z1 } o círculo { x, z, r }; m = ancho de la orilla donde se funde con lo de alrededor
  const LLANOS = [
    { n: 'aeropuertoPlaya', x0: -62, z0: 84, x1: -8, z1: 108, y: 1.5, m: 4 },
    { n: 'pistaAlto', x0: 34, z0: -16.2, x1: 76, z1: -9.6, y: 18.2, m: 2.5, bio: 3 },
    { n: 'terminalAlto', x0: 50, z0: -23, x1: 70, z1: -16.2, y: 18.2, m: 2.5, bio: 3 },
    { n: 'plazaQueretaro', x: 13, z: 24.8, r: 9.6, y: 2.5, m: 4 },
    { n: 'bocamina', x: -60.5, z: -54.5, r: 4.5, y: 25.2, m: 3 }
  ];
  const enPuente = (x, z) => { for (const p of PUENTES) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r && d > (p.r0 || 0)) return p; } return null; };

  /* ---------- el tablero ---------- */
  function crea() {
    const N = [], E = {};
    const V3 = p => new T.Vector3(p[0], p[2], p[1]);
    const curva = (pts, cerrada) => new T.CatmullRomCurve3(pts.map(V3), !!cerrada, 'centripetal');
    const nodo = (v, spec, zona) => { const [tipo, sub] = (spec || 'azul').split(':'), n = { id: N.length, x: v.x, y: v.y, z: v.z, tipo, sub: sub || null, zona, next: [], prev: -1, r: 1.1 }; N.push(n); return n; };
    const une = (a, b, pts, sup) => {
      a.next.push(b.id); if (b.prev < 0) b.prev = a.id;
      let L = 0; for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]);
      E[a.id + '>' + b.id] = { a: a.id, b: b.id, pts, sup, L, aire: pts.map(p => !!enPuente(p.x, p.z)) };
    };
    const BASE = ['azul', 'azul', 'sorpresa', 'azul', 'roja', 'azul', 'sorpresa'];
    let ib = 0;
    // un tramo de camino: sale de la casilla `a`, pasa por los puntos y llega a `b` (o termina en una casilla nueva si b es null).
    // Las casillas quedan a unos 4.5 m (o n casillas si se pide).
    function va(a, ctrl, b, zona, sup, tipos = [], n) {
      const pts = [[a.x, a.z, a.y], ...ctrl]; if (b) pts.push([b.x, b.z, b.y]);
      const cu = curva(pts, false); if (!n) n = Math.max(1, Math.round(cu.getLength() / PASO) - (b ? 1 : 0));
      const seg = b ? n + 1 : n, P = cu.getSpacedPoints(seg * K), ns = [];
      for (let j = 1; j <= n; j++) ns.push(nodo(P[j * K], tipos[j - 1] || BASE[(ib++) % BASE.length], zona));
      let ant = a; ns.forEach((q, j) => { une(ant, q, P.slice(j * K, (j + 1) * K + 1), sup); ant = q; });
      if (b) une(ant, b, P.slice(n * K), sup);
      return ns;
    }
    const fin = ns => ns[ns.length - 1];
    const cerca = (ns, x, z) => ns.reduce((a, b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a);
    const pon = (ns, x, z, spec, ex) => { const n = cerca(ns, x, z), [tipo, sub] = spec.split(':'); n.tipo = tipo; n.sub = sub || null; Object.assign(n, ex); return n; };
    const lugar = (ns, x, z, sub, clave) => pon(ns, x, z, 'lugar:' + sub, { lugar: clave });

    /* LA PLAYA: de la salida hacia el este, la vuelta a la isla de la Odisea, Querétaro (o el malecón), el paseo de palmeras,
       la península del aeropuerto y la orilla oeste hasta la escalera que sube al Valle */
    const S = nodo(V3([6, 63, 1.3]), 'salida', 0);
    const P1 = va(S, [[15, 63.4, 1.3], [24, 62.5, 1.3], [31, 60.4, 1.3], [36, 57, 1.3]], null, 0, 'tabla');
    const O = va(fin(P1), [[42, 56.4, 1.5], [48, 56, 1.6], [58, 53, 2.3], [67, 50, 1.9], [77, 50, 2.0], [86, 46, 2.6], [87, 37, 3.6], [80, 31, 4.6], [71, 33, 3], [63, 38, 2.3], [54, 42, 2.3], [45, 45, 1.5], [36, 48, 1.4]], null, 0, 'piedra');
    const P2 = va(fin(O), [[31, 44.6, 1.5], [26.5, 41.8, 1.5]], null, 0, 'tabla'), F1 = fin(P2);
    const J1 = nodo(V3([9, 39.3, 1.6]), 'azul', 0);
    const QR = va(F1, [[28.5, 34.5, 2.4], [25.5, 27.5, 2.5], [20, 20.5, 2.5], [13, 17.2, 2.5], [6, 18.8, 2.5], [3.2, 25, 2.5], [5, 32, 2.5]], J1, 0, 'adoquin');
    const M1 = va(F1, [[21, 40.6, 1.6], [15, 39.8, 1.6]], J1, 0, 'tabla', ['trampa:ola', 'robo', 'trampa:caida']);   // atajo del malecón
    const P3 = va(J1, [[0, 38.8, 1.6], [-6, 39, 1.6], [-14, 39.5, 1.6], [-22, 40.5, 1.5]], null, 0, 'tabla');
    const P4 = va(fin(P3), [[-28, 42.6, 1.5], [-32, 46, 1.4], [-33.4, 51, 1.3], [-33, 55, 1.3], [-29, 59.4, 1.3], [-24, 62, 1.3], [-18, 63.6, 1.3], [-12, 64, 1.3]], null, 0, 'tabla');
    const AP = va(fin(P4), [[-16, 71, 1.4], [-24, 77, 1.5], [-34, 80, 1.55], [-44, 78, 1.55], [-49, 70, 1.5]], null, 0, 'ciudad');
    const C1 = va(fin(AP), [[-48.6, 62, 1.45], [-47, 54, 1.4], [-45.5, 46, 1.4], [-43.6, 38.6, 1.6]], null, 0, 'tabla');
    const S1 = va(fin(C1), [[-40, 31, 4.6], [-33, 25.5, 7.4], [-36, 17, 9]], null, 1, 'escalera'), V0 = fin(S1);
    pon(P1, 24, 62.5, 'sorpresa'); pon(P1, 31, 60.4, 'trampa:ola');
    pon(O, 71, 33, 'premio:caballo'); pon(O, 87.5, 39, 'trampa:ciclope'); pon(O, 80, 49.5, 'premio:tesoro'); pon(O, 62, 51.5, 'duelo');
    pon(QR, 5.9, 18.8, 'premio:ofrenda'); pon(QR, 24.6, 26.1, 'duelo'); lugar(QR, 0.5, 26.9, 'gorditas', 'gorditas'); pon(QR, 16.7, 18.4, 'azul');
    lugar(P3, -13.3, 39.5, 'farmacia', 'farmacia'); pon(P3, -4, 39, 'tienda');
    pon(P4, -18, 63.6, 'trampa:ola');
    const vu1 = pon(AP, -35.1, 80, 'vuelo'); pon(AP, -29.2, 79.1, 'premio:maleta'); pon(AP, -45.9, 76.3, 'duelo');
    pon(C1, -47, 54, 'roja');

    /* EL VALLE: por la laguna y el cerro del Cristo (o el atajo de la florería) hasta la escalera de La Altura */
    const J2 = nodo(V3([-27, -8, 9]), 'azul', 1);
    const VO = va(V0, [[-43, 18.7, 9], [-50, 19, 9], [-57, 17.6, 9], [-63, 15, 9]], null, 1, 'adoquin');
    const CR = va(fin(VO), [[-73, 15, 11.5], [-81, 10, 14], [-86, 3, 16], [-80, -5, 13.5], [-72, -8, 11], [-66, -6, 9]], null, 1, 'sendero');
    const VN = va(fin(CR), [[-60, -9.2, 9], [-54, -11, 9], [-47, -11.7, 9], [-40, -11.5, 9], [-33, -10, 9]], J2, 1, 'adoquin');
    const VE = va(V0, [[-28, 15, 9], [-22, 11, 9], [-19, 1, 9], [-21.5, -4.6, 9]], J2, 1, 'adoquin', ['azul', 'trampa:bloqueo', 'sorpresa', 'tienda', 'trampa:caida', 'azul', 'trampa:bloqueo']);   // atajo de la florería
    const tr1 = pon(VO, -50, 19, 'trufi'); const tr2 = pon(VN, -40, -11.5, 'trufi');
    pon(CR, -86, 3, 'premio:mirador'); pon(CR, -73, 15, 'trampa:bloqueo');
    lugar(VN, -61.7, -6, 'juegos', 'juegosMesa'); pon(VN, -48, -12, 'duelo'); lugar(VN, -35.6, -12, 'cine', 'cine'); pon(VN, -31, -10, 'robo');
    const S2 = va(J2, [[-21, -10, 9.4], [-13, -9, 12.2], [-10, -15, 15.2], [-18, -22, 18.6]], null, 2, 'escalera', ['azul', 'sorpresa', 'azul', 'roja', 'azul', 'azul']), A0 = S2.pop();
    A0.tipo = 'paracaidas'; A0.sub = null;   // el comienzo de El Alto: aquí bajan en paracaídas los que vuelan desde la Playa

    /* LA ALTURA: el barrio de ladrillo, la mina, el lado norte de la ciudad y, del cruce, la Green Tower, el teleférico y el aeropuerto de El Alto
       (o el atajo de la quebrada de las arañas) */
    const A1 = va(A0, [[-25, -24.6, 19.3], [-29, -28, 20], [-31, -32, 20.6]], null, 2, 'ciudad');
    const MI = va(fin(A1), [[-37, -32.2, 20.8], [-43, -32.5, 20.9], [-52, -37, 21.8], [-58.5, -44, 23.6], [-57, -52, 25.1], [-49, -48, 22.6], [-40, -47.6, 22.6], [-31, -48.5, 22.2]], null, 2, 'sendero');
    const A2 = va(fin(MI), [[-22, -46, 22], [-15, -47.4, 21.7], [-8, -48.5, 21.4], [8, -49, 20.6], [16, -48.6, 20.1], [24, -47, 19.6]], null, 2, 'ciudad'), F3 = fin(A2);
    const X2 = nodo(V3([38, -77, 29.5]), 'azul', 3);
    const A3 = va(F3, [[31, -44, 19.2], [34, -40, 18.8], [35.5, -35, 18.5], [35, -30.5, 18.3]], null, 2, 'ciudad'), TE = fin(A3);
    const EA = va(TE, [[32, -25.6, 18.2], [27.2, -21.4, 18.2], [31, -18.3, 18.2], [36, -17.4, 18.2], [40, -17.6, 18.2], [44.5, -17.9, 18.2], [47.5, -21, 18.2], [47, -26, 18.25]], null, 2, 'ciudad');
    const C3 = va(fin(EA), [[46, -33, 21.5], [44, -42, 24], [42.5, -51, 25], [42.5, -58, 24.8], [44.5, -64.5, 25.8], [46, -71, 27.8]], X2, 3, 'canon');
    const QA = va(F3, [[27, -53, 20.8], [30, -60, 23.2], [27.5, -66, 25.2], [31, -72.5, 27.4]], X2, 3, 'canon', ['azul', 'trampa:telarana', 'sorpresa', 'trampa:telarana', 'premio:tesoro', 'trampa:caida', 'azul']);   // atajo de la quebrada
    lugar(A1, -21.6, -30.4, 'levelup', 'levelUp');
    pon(MI, -58.2, -50.2, 'premio:veta'); pon(MI, -58.5, -44, 'trampa:socavon'); pon(MI, -49.6, -35.3, 'duelo');
    const te1 = pon(A2, -22, -46, 'teleferico'); pon(A2, -2, -49, 'robo'); pon(A2, 12, -49, 'trampa:trading');
    lugar(A3, 30, -40, 'karaoke', 'karaoke'); TE.tipo = 'estacion'; TE.sub = null; TE.estacion = 1;
    pon(EA, 32, -25.6, 'bajada'); lugar(EA, 27.2, -21.4, 'bolsa', 'bbv'); pon(EA, 36, -17.4, 'premio:maleta'); const vu2 = pon(EA, 44.5, -17.9, 'llegada'); pon(EA, 47, -26, 'duelo');
    pon(C3, 44, -42, 'trampa:videollamada'); pon(C3, 44.5, -64.5, 'premio:tesoro');

    /* EL VOLCÁN: del fin de la quebrada al pie de la espiral, la espiral, el borde y el cráter */
    const Q2 = va(X2, [[44.5, -77, 30.8], [50, -73, 32]], null, 3, 'basalto', ['trampa:telarana', 'azul', 'azul'], 3), S0 = fin(Q2);
    const t0 = Math.atan2(S0.z - VC[1], S0.x - VC[0]), r0 = Math.hypot(S0.x - VC[0], S0.z - VC[1]), esp = [];
    for (let i = 1; i <= 9; i++) { const t = i / 9, a = t0 - t * PI * 1.5, r = r0 + (9.6 - r0) * t; esp.push([VC[0] + Math.cos(a) * r, VC[1] + Math.sin(a) * r, 32 + 14.6 * t]); }
    const SP = va(S0, esp, null, 3, 'basalto', ['azul', 'roja', 'sorpresa', 'trampa:lava', 'azul', 'azul', 'tienda', 'robo', 'azul', 'duelo', 'trampa:derrumbe', 'sorpresa', 'azul', 'roja', 'trampa:lava', 'borde'], 16);
    const borde = fin(SP), CI = va(borde, [[(borde.x + VC[0]) / 2, (borde.z + VC[1]) / 2, 47.4], [VC[0], VC[1], 47.2]], null, 3, 'piedra', ['cima'], 1)[0];
    pon([S0], S0.x, S0.z, 'azul');

    /* ---------- los cruces: next[0] el camino, next[1] el atajo ---------- */
    [F1, V0, F3].forEach(n => { n.tipo = 'cruce'; n.sub = null; });
    const cruces = [
      { n: F1.id, une: J1.id, camino: QR[0].id, atajo: M1[0].id, nom: 'el malecón', cam: 'Querétaro' },
      { n: V0.id, une: J2.id, camino: VO[0].id, atajo: VE[0].id, nom: 'la florería', cam: 'el cerro del Cristo' },
      { n: F3.id, une: X2.id, camino: A3[0].id, atajo: QA[0].id, nom: 'la quebrada de las arañas', cam: 'El Alto' }];
    [M1, VE, QA].forEach((ns, k) => ns.forEach(n => { n.atajo = k + 1; }));

    /* ---------- la carrera: el número de casilla de cada una (paso) ---------- */
    const ruta = []; for (let n = S; n; n = N[n.next[0]]) { n.paso = ruta.length; ruta.push(n.id); }
    cruces.forEach((c, k) => {
      const a = N[c.n].paso, b = N[c.une].paso, ns = [M1, VE, QA][k], m = ns.length + 1; c.largo = b - a; c.corto = m;
      ns.forEach((n, i) => { n.paso = a + (b - a) * (i + 1) / m; });
    });
    N.forEach(n => { n.rango = n.paso; });

    N.forEach(n => {
      n.r = 1.1; if (n.tipo === 'salida' || n.tipo === 'cruce') n.r = 1.3; if (n.tipo === 'cima') n.r = 1.9;
      const b = N[n.next[0]]; n.dir = b ? Math.atan2(b.x - n.x, b.z - n.z) : n.prev >= 0 ? Math.atan2(n.x - N[n.prev].x, n.z - N[n.prev].z) : 0;
    });
    // descansos: junto a cada casilla el camino se pone plano a su altura, para que la casilla no quede enterrada en la cuesta
    const sua = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (const e of Object.values(E)) {
      const a = N[e.a], b = N[e.b];
      for (const p of e.pts) {
        const ka = 1 - sua(a.r + .3, a.r + 2.2, Math.hypot(p.x - a.x, p.z - a.z)), kb = 1 - sua(b.r + .3, b.r + 2.2, Math.hypot(p.x - b.x, p.z - b.z));
        p.y += (a.y - p.y) * ka; p.y += (b.y - p.y) * kb;
      }
      e.L = 0; for (let i = 1; i < e.pts.length; i++) e.L += e.pts[i].distanceTo(e.pts[i - 1]);
    }
    // el lazo de la ciudad como era antes (La Altura pone ahí sus aceras, faroles y semáforos) y la avenida del sur, que queda como calle sin casillas
    const lazoA = (() => {
      const NA = 36, P = curva([[-18, -22, 18.6], [-4, -19, 18.2], [12, -18.5, 18.2], [26, -21, 18.2], [35, -29, 18.3], [34, -40, 18.8], [24, -47, 19.6], [8, -49, 20.6], [-8, -48.5, 21.4], [-22, -46, 22], [-31, -38, 21.5], [-29, -28, 20]], true).getSpacedPoints(NA * K), nodos = [], aristas = [];
      for (let i = 0; i < NA; i++) { const p = P[i * K], q = P[(i + 1) * K]; nodos.push({ id: -1, x: p.x, y: p.y, z: p.z, dir: Math.atan2(q.x - p.x, q.z - p.z), tipo: 'azul', sub: null, r: 1.1, next: [], zona: 2 }); aristas.push({ pts: P.slice(i * K, (i + 1) * K + 1), aire: [], sup: 'ciudad' }); }
      [[2, -18.8, 'tienda'], [14, -18.5, 'premio:quincena'], [27, -21.5, 'trampa:videollamada']].forEach(([x, z, sp]) => { const n = cerca(nodos, x, z), [t, sb] = sp.split(':'); n.tipo = t; n.sub = sb || null; });
      return { nodos, aristas };
    })();
    const todos = []; for (const e of Object.values(E)) for (const p of e.pts) todos.push(p);
    const cubre = p => todos.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 1.6);
    const calles = lazoA.aristas.filter(e => { const m = e.pts[6]; return m.z > -24 && e.pts.filter(cubre).length < 7; }).map(e => ({ pts: e.pts.map(p => p.clone()), sup: 'ciudad', aire: [] }));
    // grupos con los nombres que usan los archivos de cada zona
    const P = [S, ...P1, ...P2, ...M1, J1, ...P3, ...P4], V = [...VO, ...VN, ...VE, J2], A = [A0, ...A1, ...A2, ...A3, ...EA];
    return {
      N, E, P, O, QR, AP, C1, S1, V, CR, S2, A, MI, EA, C3, QA, Q2, SP, Qc: QA, Q0: [], Ql: [], Q: [...QA, ...C3, ...Q2],
      X1: cerca(QA, 30, -60).id, X2: X2.id, lazoA, calles, PUENTES, LLANOS, VC, cruces, ruta, meta: CI.paso,
      lugares: N.filter(n => n.lugar).map(n => n.id), aeropuerto: [vu1.id, vu2.id], aterriza: A0.id, teleferico: [te1.id, TE.id],
      inicio: S.id, cima: CI.id, borde: borde.id, entradaVolcan: S0.id, puertas: [], trufi: [tr1.id, tr2.id]
    };
  }
  return { crea, icono, TIPOS, SUBS, SUBD, ZONAS, PUENTES, LLANOS, enPuente, PASO, VC };
})();
