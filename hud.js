'use strict';
/* Lo que se ve encima del tablero: avisos, cartas con botones, el botón del dado, números que flotan, el título de cada zona y el mapita.
   No sabe de reglas: el juego (juego.js) le pide que muestre cosas y espera la respuesta.
   HUD.E guarda lo que comparten: turbo (sin animación, para pruebas), vel (acelerador) y teclas(e) para lo que no es de aquí.
   El motor engancha aquí: E.alPaso(k, antes) cada vez que cambia el contador de pasos y E.dadoEspera(sí/no, extra) para el dado que flota. */
const HUD = (() => {
  const $ = s => document.querySelector(s), PI = Math.PI;
  const E = { turbo: false, vel: 1, teclas: null, son: () => { }, pausa: false };
  // pausa de verdad: lo que estaba esperando se queda en la fila y sigue cuando se quita la pausa
  const enFila = [], pausa = v => { E.pausa = !!v; if (!v) enFila.splice(0).forEach(f => f()); };
  const espera = ms => E.turbo ? Promise.resolve() : new Promise(r => setTimeout(() => { if (E.pausa) enFila.push(r); else r(); }, ms / E.vel));
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  /* ---------- avisos ---------- */
  let avT = 0;
  function aviso(txt, ms = 1300) {
    if (E.turbo) return Promise.resolve();
    if (/^Turno de /.test(txt) && foco && foco.def) return turnoDe(txt.slice(9), ms);
    quitaTurno(); const a = $('#aviso'); a.hidden = true; a.textContent = txt; void a.offsetWidth; a.hidden = false; clearTimeout(avT); avT = setTimeout(() => { a.hidden = true; }, (ms + 500) / E.vel);
    return espera(ms);
  }
  // «Turno de …»: una franja con la cara y el color del que juega entra de lado
  // es un solo letrero arriba: si llega un aviso se va la franja del turno, y si llega la franja se va el aviso
  let tuT = 0;
  function quitaTurno() { const a = $('#turno'); if (a.hidden || a.classList.contains('va')) return; clearTimeout(tuT); a.classList.add('va'); tuT = setTimeout(() => { a.hidden = true; }, 260); }
  function turnoDe(nombre, ms) {
    clearTimeout(avT); $('#aviso').hidden = true;
    const a = $('#turno'), r = (typeof JG !== 'undefined' && JG.RET && JG.RET[foco.who]) || ''; clearTimeout(tuT); a.hidden = true; a.classList.remove('va');
    a.style.setProperty('--c', foco.def.col); a.innerHTML = (r ? '<img alt="" src="' + r + '">' : '') + '<span><small>Turno de</small><b></b></span>'; a.querySelector('b').textContent = nombre;
    void a.offsetWidth; a.hidden = false; E.son('turno');
    tuT = setTimeout(() => { a.classList.add('va'); tuT = setTimeout(() => { a.hidden = true; }, 260); }, (ms + 450) / E.vel);
    return espera(ms);
  }
  // el número del dado, grande sobre la cabeza del que tiró; «4+3» se convierte en la suma; luego se encoge hacia el contador de pasos
  let numF = null;
  function numero(n, cls = '') {
    if (E.turbo) return; const a = $('#numero'), s = String(n), m = s.match(/^(\d+)\+(\d+)$/); numF = foco; a.hidden = true; a.className = 'f ' + cls + (foco ? '' : ' centro');
    a.innerHTML = m ? '<b>' + m[1] + '<i>+' + m[2] + '</i></b>' : '<b>' + s + '</b>'; void a.offsetWidth; a.hidden = false;
    [numero.t, numero.t2, numero.t3].forEach(clearTimeout);
    if (m) numero.t3 = setTimeout(() => { const b = a.firstChild; b.textContent = +m[1] + +m[2]; b.animate([{ transform: 'scale(1.6)', color: '#ffd84d' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.2,1.6,.4,1)' }); E.son('pop'); }, 560 / E.vel);
    numero.t = setTimeout(() => a.classList.add('entra'), (m ? 1150 : 820) / E.vel); numero.t2 = setTimeout(() => { a.hidden = true; }, (m ? 1420 : 1090) / E.vel);
  }
  // cuántos pasos le quedan: un globito del color del jugador sobre su cabeza que salta cada vez que baja
  let pasosAnt = 0;
  function pasos(k) {
    const a = $('#pasos'), antes = pasosAnt; k = k > 0 ? k : 0; pasosAnt = k; a.hidden = !k || E.turbo;
    if (k && !E.turbo) {
      if (!a.firstChild) a.innerHTML = '<b></b><small></small>'; const b = a.firstChild;
      if (foco && foco.def) a.style.setProperty('--c', foco.def.col);
      if (b.textContent !== String(k)) { b.textContent = k; a.lastChild.textContent = k === 1 ? 'paso' : 'pasos'; if (antes) b.animate([{ transform: 'scale(1.55)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.2,1.6,.4,1)' }); }
    }
    if (E.alPaso) try { E.alPaso(k, antes); } catch (e) { console.error(e); }
  }
  // título grande al entrar a una zona
  // con `sube`, arriba sale el letrero de "Level Up" (al pasar a una zona más alta)
  function zona(nombre, sub, sube) {
    if (E.turbo) return; const a = $('#titulo'); a.hidden = true; a.classList.toggle('sube', !!sube); a.querySelector('b').textContent = nombre; a.querySelector('span').textContent = sub || ''; void a.offsetWidth; a.hidden = false;
    clearTimeout(zona.t); zona.t = setTimeout(() => { a.hidden = true; }, 2600);
  }

  // el evento que está cambiando la isla: { n, r (rondas que le quedan) } o null
  function evento(o) { const a = $('#evento'); if (!a) return; if (!o || E.turbo) { a.hidden = true; return; } a.innerHTML = `<b>${o.n}</b><span>${o.r > 1 ? 'quedan ' + o.r + ' rondas' : 'última ronda'}</span>`; a.dataset.id = o.id || ''; a.hidden = false; }

  /* ---------- cosas que flotan sobre los muñecos ---------- */
  const flotas = [], pegados = []; let foco = null;
  // una etiqueta pegada a algo del tablero (el número de cada dado): marca(obj, texto, clase, altura) y desmarca(lo que devolvió)
  function marca(obj, txt, cls, dy = 1) { if (E.turbo) return null; const s = el('span', 'peg ' + (cls || ''), '<b></b>'); s.firstChild.textContent = txt; s.style.opacity = 0; $('#flota').appendChild(s); const h = { el: s, o: obj, dy }; pegados.push(h); return h; }
  function desmarca(h) { if (!h) return; const i = pegados.indexOf(h); if (i >= 0) pegados.splice(i, 1); h.el.classList.add('va'); setTimeout(() => h.el.remove(), 260); }
  function flota(obj, txt, cls) { if (E.turbo) return; const s = el('span', cls || ''); s.textContent = txt; $('#flota').appendChild(s); flotas.push({ el: s, f: obj, t: 0 }); }
  function tick(dt, cam, ancho, alto, v3) {
    const pant = (o, dy) => { v3.copy(o.position); v3.y += dy; v3.project(cam); return [(v3.x * .5 + .5) * ancho, (-v3.y * .5 + .5) * alto, v3.z < 1]; };
    const pa = $('#pasos'); if (foco && !pa.hidden) { const p = pant(foco, 2.55); pa.style.transform = `translate(${p[0]}px,${p[1]}px)`; pa.style.opacity = p[2] ? 1 : 0; }
    const nu = $('#numero'); if (numF && !nu.hidden) { const p = pant(numF, 2.5); nu.style.transform = `translate(${p[0]}px,${p[1]}px)`; nu.style.opacity = p[2] ? 1 : 0; }
    for (const h of pegados) { const p = pant(h.o, h.dy); h.el.style.transform = `translate(${p[0]}px,${p[1]}px)`; h.el.style.opacity = p[2] ? 1 : 0; }
    for (let i = flotas.length - 1; i >= 0; i--) {
      const o = flotas[i]; o.t += dt; const p = pant(o.f, 2.2 + o.t * 1.2);
      o.el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) scale(${Math.min(1, o.t * 6)})`; o.el.style.opacity = p[2] ? Math.max(0, Math.min(1, 2.6 - o.t * 2)) : 0;
      if (o.t > 1.3) { o.el.remove(); flotas.splice(i, 1); }
    }
  }

  /* ---------- cartas con botones ----------
     o = { img, titulo, texto, bot: ['Sí', 'No'] o [{ t, sub, img, dis }], sola (se cierra sola), auto (qué botón se elige sola), ms }
     Devuelve el número del botón. Con el teclado: 1, 2, 3… eligen; Espacio o Enter eligen el primero. */
  let cartaFin = null, cartaT0 = 0, cartaN = 0;
  function carta(o) {
    if (E.turbo) return Promise.resolve(o.auto || 0);
    if (E.pausa) return new Promise(res => enFila.push(() => carta(o).then(res)));
    return new Promise(res => {
      const c = $('#carta'), bot = $('#cBot'), caja = c.querySelector('.caja'); let t = 0;
      const img = $('#cImg'); img.hidden = !o.img; if (o.img) img.src = o.img;
      $('#cTit').textContent = o.titulo; $('#cTxt').innerHTML = o.texto || ''; $('#cTxt').hidden = !o.texto; bot.innerHTML = '';
      const fin = i => { clearTimeout(t); c.hidden = true; caja.onclick = null; cartaFin = null; res(i); };
      c.classList.toggle('sola', !!o.sola); const lista = (o.bot || ['Seguir']), rica = lista.some(b => typeof b === 'object');
      bot.classList.toggle('lista', rica); bot.classList.toggle('doble', !!o.doble); caja.classList.toggle('ancha', !!o.ancha); caja.classList.toggle('muy', !!o.doble);
      if (o.sola) { t = setTimeout(() => fin(o.auto || 0), (o.ms || 2000) / E.vel); caja.onclick = () => fin(o.auto || 0); cartaFin = null; }
      else {
        lista.forEach((s, i) => {
          const b = el('button', 'btn' + (i || rica ? '' : ' pri')); b.type = 'button';
          if (typeof s === 'object') { b.className = 'op' + (s.dis ? ' no' : ''); b.disabled = !!s.dis; b.innerHTML = `${s.img ? `<img src="${s.img}" alt="">` : ''}<span><b>${s.t}</b>${s.sub ? `<i>${s.sub}</i>` : ''}</span>${s.der ? `<em>${s.der}</em>` : ''}<kbd>${i + 1}</kbd>`; }
          else b.innerHTML = `${s}${lista.length > 1 ? `<kbd>${i + 1}</kbd>` : ''}`;
          b.onclick = () => { if (!b.disabled) fin(i); }; bot.appendChild(b);
        });
        cartaN = lista.length; cartaT0 = performance.now();
        cartaFin = i => { const b = bot.children[i]; if (b && !b.disabled) fin(i); };
      }
      c.hidden = false; E.son('carta');
    });
  }

  /* ---------- botón del dado y objetos ----------
     tirar([{ id, n, img }]) muestra el botón y los objetos que se pueden usar. Devuelve el id del objeto elegido (o null). */
  let tiroFin = null, elegido = null;
  const flotaDado = () => { if (E.dadoEspera) try { E.dadoEspera(true, elegido === 'doble' ? 1 : 0); } catch (e) { console.error(e); } };
  function tirar(objs = [], etiqueta = 'Tirar dado') {
    if (E.turbo) return Promise.resolve(null);
    if (E.pausa) return new Promise(res => enFila.push(() => tirar(objs, etiqueta).then(res)));
    return new Promise(res => {
      const caja = $('#tiro'), lista = $('#objs'); elegido = null; lista.innerHTML = '';
      $('#bDado').firstChild.textContent = etiqueta + ' ';
      objs.forEach((o, i) => {
        const b = el('button', 'obj', `<img src="${o.img}" alt=""><span>${o.n}</span><kbd>${i + 1}</kbd>`); b.type = 'button'; b.title = o.d || '';
        b.onclick = () => { elegido = elegido === o.id ? null : o.id; [...lista.children].forEach((x, j) => x.setAttribute('aria-pressed', objs[j].id === elegido)); E.son('tic'); flotaDado(); };
        lista.appendChild(b);
      });
      caja.hidden = false; flotaDado();
      tiroFin = k => { if (k != null) { const b = lista.children[k]; if (b) b.click(); return; } tiroFin = null; caja.hidden = true; E.usaObj = elegido; res(elegido); };
    });
  }

  addEventListener('keydown', e => {
    if (e.repeat) return;
    const k = e.key, num = /^[1-9]$/.test(k) ? +k - 1 : -1, ok = k === ' ' || k === 'Enter';
    if (!$('#carta').hidden && cartaFin) { if (performance.now() - cartaT0 < 260) return; if (num >= 0 && num < cartaN) { e.preventDefault(); cartaFin(num); } else if (ok) { e.preventDefault(); cartaFin(0); } return; }
    if (tiroFin && $('#menu').hidden && $('#ayuda').hidden && $('#carta').hidden) { if (ok) { e.preventDefault(); tiroFin(); return; } if (num >= 0) { e.preventDefault(); tiroFin(num); return; } }
    if (E.teclas) E.teclas(e);
  });
  document.addEventListener('click', e => { if (e.target.closest('#bDado') && tiroFin) tiroFin(); });

  /* ---------- dibujos de los objetos ---------- */
  const icos = {};
  function icoObj(id) {
    if (icos[id]) return icos[id];
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), W = '#ffffff';
    const rb = (px, py, w, h, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(px, py, w, h, r); x.fill(); }, dot = (cx, cy, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(cx, cy, r, 0, PI * 2); x.fill(); };
    const fondo = (a, b) => { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, a); g.addColorStop(1, b); rb(0, 0, 128, 128, 30, g); };
    const dadoIco = (px, py, s, pips, ang = 0) => { x.save(); x.translate(px, py); x.rotate(ang); rb(-s / 2, -s / 2, s, s, s * .24, W); pips.forEach(p => dot(p[0] * s * .27, p[1] * s * .27, s * .09, '#2b2530')); x.restore(); };
    if (id === 'doble') { fondo('#b48bf5', '#8a55e0'); dadoIco(46, 52, 52, [[-1, -1], [0, 0], [1, 1]], -.2); dadoIco(84, 82, 52, [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], .15); }
    else if (id === 'botas') { fondo('#5fd58a', '#2fa965'); x.fillStyle = W; x.beginPath(); x.moveTo(44, 22); x.lineTo(74, 22); x.lineTo(74, 70); x.quadraticCurveTo(108, 74, 108, 96); x.lineTo(108, 106); x.lineTo(36, 106); x.lineTo(36, 60); x.closePath(); x.fill(); rb(30, 100, 84, 12, 6, '#1f7a47'); x.strokeStyle = W; x.lineWidth = 7; x.lineCap = 'round'; for (const dy of [36, 54, 72]) { x.beginPath(); x.moveTo(8, dy); x.lineTo(26, dy); x.stroke(); } }
    else if (id === 'pase') { fondo('#ffe07a', '#f2a81d'); x.save(); x.translate(64, 64); x.rotate(-.22); rb(-46, -27, 92, 54, 10, W); dot(-46, 0, 9, '#f6b72c'); dot(46, 0, 9, '#f6b72c'); x.strokeStyle = '#f2a81d'; x.lineWidth = 4; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(-16, -22); x.lineTo(-16, 22); x.stroke(); x.setLineDash([]); x.fillStyle = '#f2a81d'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 - PI / 2, q = i % 2 ? 7 : 16; x[i ? 'lineTo' : 'moveTo'](12 + Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fill(); x.restore(); }
    else if (id === 'cepo') { fondo('#8fd9ff', '#3a9be0'); x.save(); x.translate(64, 70); x.lineCap = 'round'; x.lineJoin = 'round'; for (const [a, c] of [[-2.3, '#ffe36a'], [-.85, '#ffd23e'], [.55, '#ffe36a'], [2.2, '#ffd23e']]) { x.save(); x.rotate(a); x.fillStyle = c; x.beginPath(); x.moveTo(-9, -4); x.quadraticCurveTo(-13, -34, 0, -46); x.quadraticCurveTo(13, -34, 9, -4); x.closePath(); x.fill(); x.restore(); } dot(0, 0, 14, '#ffd23e'); rb(-5, -30, 10, 20, 4, '#8a5a22'); x.restore(); }
    else if (id === 'cambio') { fondo('#ff9fbf', '#e8508a'); x.strokeStyle = W; x.fillStyle = W; x.lineWidth = 11; x.lineCap = 'round'; for (const s of [1, -1]) { x.save(); x.translate(64, 64); x.scale(s, s); x.beginPath(); x.arc(0, 0, 32, -2.6, -.5); x.stroke(); x.translate(Math.cos(-.5) * 32, Math.sin(-.5) * 32); x.rotate(1.1); x.beginPath(); x.moveTo(-15, -6); x.lineTo(15, -6); x.lineTo(0, 16); x.closePath(); x.fill(); x.restore(); } }
    else if (id === 'trucado') { fondo('#ffd45e', '#f3a51c'); dadoIco(64, 66, 76, []); x.fillStyle = '#f3a51c'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 - PI / 2, q = i % 2 ? 12 : 26; x[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * q, 66 + Math.sin(a) * q); } x.closePath(); x.fill(); }
    else { fondo('#6bb8ff', '#2f84e6'); x.fillStyle = W; x.beginPath(); x.moveTo(64, 18); x.lineTo(104, 32); x.quadraticCurveTo(104, 88, 64, 112); x.quadraticCurveTo(24, 88, 24, 32); x.closePath(); x.fill(); x.fillStyle = '#2f84e6'; x.beginPath(); x.moveTo(64, 34); x.lineTo(90, 43); x.quadraticCurveTo(90, 80, 64, 96); x.closePath(); x.fill(); }
    return icos[id] = c.toDataURL();
  }

  /* ---------- mapita ---------- */
  const MX0 = -118, MX1 = 118, MZ0 = -110, MZ1 = 118;
  let base = null, mW = 0, mH = 0;
  const BIO = ['#f3d58c', '#93dc6c', '#84d95f', '#e3c489', '#8195dc', '#6b5a5d', '#b9b3d0', '#d7e09a'];
  function mapaCrea(W) {
    const cv = $('#mapa'); mW = cv.width; mH = cv.height; base = document.createElement('canvas'); base.width = mW; base.height = mH;
    const x = base.getContext('2d'), im = x.createImageData(mW, mH), d = im.data, ter = W.ter, cols = BIO.map(c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
    const wx = px => MX0 + (px + .5) / mW * (MX1 - MX0), wz = py => MZ0 + (py + .5) / mH * (MZ1 - MZ0);
    for (let py = 0; py < mH; py++) for (let px = 0; px < mW; px++) {
      const X = wx(px), Z = wz(py), h = ter.alto(X, Z), i = (py * mW + px) * 4;
      if (h < .08) { d[i] = 126; d[i + 1] = 208; d[i + 2] = 236; d[i + 3] = h < -1.2 ? 0 : 150; continue; }
      let c = cols[ter.bio(X, Z)] || cols[1]; if (h > 44 && ter.bio(X, Z) === 6) c = [255, 255, 255]; if (ter.bio(X, Z) === 5 && h > 40) c = [200, 90, 50];
      const s = Math.max(.72, Math.min(1.15, .95 + (ter.alto(X - 1.5, Z - 1.5) - ter.alto(X + 1.5, Z + 1.5)) * .045));
      d[i] = Math.min(255, c[0] * s); d[i + 1] = Math.min(255, c[1] * s); d[i + 2] = Math.min(255, c[2] * s); d[i + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const X = v => (v - MX0) / (MX1 - MX0) * mW, Z = v => (v - MZ0) / (MZ1 - MZ0) * mH, k = mW / 250;
    x.lineCap = x.lineJoin = 'round';
    // la ruta: el camino blanco y grueso, los atajos con rayitas rojas, flechitas del sentido y las casillas
    const NN = W.nodos, esAt = e => NN[e.a].atajo || NN[e.b].atajo, EE = Object.values(W.E), traza = e => { x.beginPath(); e.pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p.x), Z(p.z))); x.stroke(); };
    for (const paso of [[5 * k, 'rgba(67,52,44,.6)'], [3 * k, '#fffaf0']]) { x.lineWidth = paso[0]; x.strokeStyle = paso[1]; EE.filter(e => !esAt(e)).forEach(traza); }
    x.lineWidth = 3.6 * k; x.strokeStyle = 'rgba(67,52,44,.5)'; EE.filter(esAt).forEach(traza);
    x.setLineDash([3.2 * k, 2.6 * k]); x.lineWidth = 2.2 * k; x.strokeStyle = '#ff5a4a'; EE.filter(esAt).forEach(traza); x.setLineDash([]);
    EE.forEach((e, i) => { if (esAt(e) || i % 3) return; const p = e.pts[6], q = e.pts[8], an = Math.atan2(Z(q.z) - Z(p.z), X(q.x) - X(p.x)); x.save(); x.translate(X(p.x), Z(p.z)); x.rotate(an); x.fillStyle = '#e8590c'; x.beginPath(); x.moveTo(2.6 * k, 0); x.lineTo(-1.6 * k, -1.9 * k); x.lineTo(-1.6 * k, 1.9 * k); x.closePath(); x.fill(); x.restore(); });
    NN.forEach(n => { const g = ['cruce', 'cima', 'salida', 'vuelo', 'paracaidas'].includes(n.tipo); if (!g && n.tipo === 'azul') return; x.fillStyle = TABLERO.TIPOS[n.tipo] ? TABLERO.TIPOS[n.tipo].c : '#fff'; x.beginPath(); x.arc(X(n.x), Z(n.z), (g ? 3.4 : 1.7) * k, 0, PI * 2); x.fill(); if (g) { x.lineWidth = 1.2 * k; x.strokeStyle = '#fffaf0'; x.stroke(); } });
    mapaPinta([]);
  }
  const mapaMundo = (u, v) => [MX0 + u * (MX1 - MX0), MZ0 + v * (MZ1 - MZ0)];
  function mapaPinta(js) {
    if (!base || E.turbo) return; const cv = $('#mapa'), x = cv.getContext('2d'), k = mW / 250;
    x.clearRect(0, 0, mW, mH); x.drawImage(base, 0, 0);
    const X = v => (v - MX0) / (MX1 - MX0) * mW, Z = v => (v - MZ0) / (MZ1 - MZ0) * mH;
    [...js].sort((a, b) => (a.act ? 1 : 0) - (b.act ? 1 : 0)).forEach(j => {
      const px = X(j.x), py = Z(j.z), r = (j.act ? 8.5 : 6.5) * k;
      x.beginPath(); x.arc(px, py, r, 0, PI * 2); x.fillStyle = '#fffaf0'; x.fill(); x.beginPath(); x.arc(px, py, r - 1.8 * k, 0, PI * 2); x.fillStyle = j.col; x.fill();
      x.fillStyle = '#fff'; x.font = `600 ${Math.round(r * 1.1)}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(j.letra, px, py + .5 * k);
    });
  }

  return {
    E, $, el, espera, pausa, mapaMundo, aviso, numero, pasos, zona, evento, flota, marca, desmarca, tick, carta, tirar, icoObj, mapaCrea, mapaPinta,
    tira() { if (tiroFin) tiroFin(); }, get tirando() { return !!tiroFin; }, set foco(f) { foco = f; }, get foco() { return foco; }
  };
})();
