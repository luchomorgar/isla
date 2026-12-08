'use strict';
/* Mando (PlayStation, Xbox o cualquiera con la distribución normal) para el tablero y los menús.
   Cruceta o palanca izquierda: mover el foco entre botones · A / ✕: aceptar o tirar · B / ○ y Start: pausa o atrás ·
   Y / △ o Select: ver toda la isla · LB y RB o la palanca derecha: girar la cámara.
   Dentro de un minijuego y al explorar la isla no hace nada: ahí cada pantalla lee el mando por su cuenta. */
(() => {
  const $ = HUD.$; let foco = null, antes = {}, rep = 0, usado = false, revisa = 0, movido = false, firmaAnt = '';
  // solo cuentan los botones que de verdad se pueden pulsar (los que no están tapados por otra pantalla)
  const sirve = b => {
    if (b.disabled || b.hidden) return false; const r = b.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false;
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === b || b.contains(e));
  };
  const botones = () => [...document.querySelectorAll('button')].filter(sirve);
  const prefer = L => L.find(b => b.id === 'bDado') || L.find(b => b.classList.contains('pri')) || L.find(b => b.classList.contains('op') && !b.disabled) || L[0];
  function pon(b) { if (foco) foco.classList.remove('mando-foco'); foco = b || null; if (foco) { foco.classList.add('mando-foco'); try { foco.scrollIntoView({ block: 'nearest' }); } catch (e) { } } }
  function mueve(dx, dy) {
    const L = botones(); if (!L.length) return; movido = true;
    if (!foco || !L.includes(foco)) { pon(prefer(L)); return; }
    // gana el botón más cercano en la dirección pedida (de borde a borde); los que quedan enfrente (se solapan en el otro eje) van antes que los que están en diagonal
    const a = foco.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let mejor = null, mv = 1e9;
    for (const b of L) {
      if (b === foco) continue; const r = b.getBoundingClientRect(), x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay; if (x * dx + y * dy < 6) continue;
      const d = Math.max(0, dx > 0 ? r.left - a.right : dx < 0 ? a.left - r.right : dy > 0 ? r.top - a.bottom : a.top - r.bottom);
      const lat = dx ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right);
      const v = d + lat * 3 + (lat > 0 ? 60 : 0) + Math.abs(dx ? y : x) * .12; if (v < mv) { mv = v; mejor = b; }
    }
    if (mejor) { pon(mejor); HUD.E.son('tic'); }
  }
  function acepta() { const L = botones(); if (!foco || !L.includes(foco)) pon(prefer(L)); if (foco) foco.click(); }
  const tecla = k => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  function tick(now) {
    requestAnimationFrame(tick);
    if (JG.mini || (typeof EXPLORA !== 'undefined' && EXPLORA.abierto)) { if (foco) pon(null); antes = {}; return; }
    let p = null; try { for (const g of (navigator.getGamepads ? navigator.getGamepads() : [])) if (g && g.connected) { p = g; break; } } catch (e) { }
    if (!p) return;
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed), ax = p.axes || [];
    const est = { a: b(0), b: b(1), y: b(3), st: b(9), se: b(8), lb: b(4), rb: b(5), dx: (b(15) || ax[0] > .55 ? 1 : 0) - (b(14) || ax[0] < -.55 ? 1 : 0), dy: (b(13) || ax[1] > .55 ? 1 : 0) - (b(12) || ax[1] < -.55 ? 1 : 0) };
    const baja = k => est[k] && !antes[k];
    if (est.a || est.b || est.dx || est.dy || est.st) usado = true;
    if (est.dx !== antes.dx || est.dy !== antes.dy) { if (est.dx || est.dy) { mueve(est.dx, est.dy); rep = now + 380; } }
    else if ((est.dx || est.dy) && now > rep) { mueve(est.dx, est.dy); rep = now + 150; }
    if (baja('a')) acepta();
    if (baja('b') || baja('st')) tecla('Escape');
    if (baja('y') || baja('se')) tecla('m');
    if (baja('lb')) JG.CAM.gira(-.3); if (baja('rb')) JG.CAM.gira(.3);
    const rx = ax[2] || 0; if (Math.abs(rx) > .25) JG.CAM.gira(rx * .035);
    // al cambiar de pantalla, el foco salta solo al botón principal
    // (mientras nadie mueva la cruceta, el foco sigue al botón que toca: el dado cuando aparece, el botón amarillo de cada carta; en el turno de una máquina no se queda en ningún botón)
    if (usado && now > revisa) {
      revisa = now + 160; const L = botones(), pantalla = [$('#carta'), $('#menu'), $('#inicio'), $('#fin'), $('#ayuda')].some(e => e && !e.hidden);
      const pf = L.find(b => b.id === 'bDado') || L.find(b => b.classList.contains('pri')) || L.find(b => b.classList.contains('op') && !b.disabled) || (pantalla ? L[0] : null) || null;
      const firma = L.length + '|' + (pf ? pf.id || pf.textContent : '');
      if (firma !== firmaAnt) { firmaAnt = firma; movido = false; }
      if (foco && !L.includes(foco)) pon(pf); else if (!movido && foco !== pf) pon(pf);
    }
    antes = est;
  }
  requestAnimationFrame(tick);
})();
