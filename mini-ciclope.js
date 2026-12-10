'use strict';
/* Minijuego "El Cíclope Dormido".
   La cueva de Polifemo, en la isla de la Odisea. Todos salen de lo más hondo de la cueva y caminan de puntitas hacia la luz de la
   salida, que está al fondo, junto al cíclope dormido. Mientras ronca (le salen zetas y se le infla la burbuja de la nariz) se puede
   caminar. Cuando deja de roncar, algo va a pasar: a veces solo gruñe, estornuda o entreabre el ojo medio dormido (sin ver nada), y a
   veces lo abre de verdad: el ojo se prende y a quien se esté moviendo le grita "¡TE VI!" y lo manda volando de regreso.
   Un solo botón: mantenerlo es caminar (y se va acelerando un poco) y soltarlo es frenar, pero con un poquito de impulso: hay que
   soltar a tiempo. Las ovejas que pasean por la cueva tapan a quien se esconde en su sombra, y se pueden ir empujando… hasta que la oveja
   se harta y se hace a un lado. En el último tramo el cíclope tiene el sueño más ligero. Gana quien llegue primero a la luz; los demás,
   por lo que avanzaron.
   Polifemo: gigante griego de juguete, piel tostada, un solo ojo grande con una ceja tupida, nariz de papa, pelo y barba oscuros,
   túnica de piel de oveja con cinturón y un garrote al lado.
   Cámara: detrás de los jugadores, mirando hacia el cíclope; sigue a la persona (a la de más atrás, si son varias) y siempre deja ver su ojo.
   En celular parado se acerca a la persona y ajusta el ángulo de visión para que entre justo desde sus pies hasta la cabeza del cíclope. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp } = MINI;
  const L = 56, CARRIL = 2.7, ULT = .72;                                   // largo del camino, separación de los carriles y dónde empieza el último tramo
  const V0 = 1, V1 = 2.1, RAMPA = 1.3, ACEL = 7, FRENO = 5;               // velocidad al arrancar y la máxima (manteniendo RAMPA s); aceleración y frenado (el impulso)
  const VUMB = .22, GRACIA = .05;                                         // desde qué velocidad te ve moverte, y por cuánto tiempo
  const TOPE = 1.05, V_EMP = 1.05, HARTA = 1.5, SOMBRA = 2.6, ANCHO = .66, OX = 5.6;   // ovejas: distancia al empujarla, velocidad empujando, cuánto aguanta, su sombra (largo y medio ancho) y hasta dónde pasean
  const T_PIL = .5, T_VUELA = 1.05, T_MAREO = .85, T_MAX = 92;            // atrapado: el susto, el vuelo, el mareo; y el tope de la partida
  const TA = .42, WMIN = .45;                                             // lo que tarda el ojo en abrirse; el aviso más corto antes de abrirlo
  const PASO = 1 / 120;
  const GX = -3.2, GZ = -L - 9, GS = 2.4;                              // dónde se sienta el cíclope (x, z) y su tamaño respecto al del tablero
  const XS = 6.9, ZS = GZ - 4.2;                                          // la salida: un arco en la pared del fondo, a la derecha del cíclope
  // Lo que se ve del cíclope: 0 ronca · 1 se acomoda (ojo cerrado, aún sin roncar) · 2 algo pasa (no ronca) · 3 abre el ojo · 4 te ve · 5 cierra el ojo
  //   6 va a estornudar ("ah… ah…") · 7 estornudó · 8 se nota que el ojo solo se entreabrió, dormido (no ve)
  const CAT = { duerme: 0, acomoda: 1, inquieto: 2, eh: 2, sospecha: 2, ah: 6, achu: 7, abre: 3, medio: 3, mira: 4, atrapa: 4, final: 4, cierra: 5 };
  // Máquinas: fácil, normal, difícil y (3) la política de "una persona buena", solo para probar el equilibrio.
  //   rA: reacción cuando deja de roncar (media y desvío) · rO: cuando abre el ojo · rV: para volver a caminar · lapso: no se dan cuenta de que dejó de roncar
  //   codicia: [probabilidad, mín, máx] de seguir caminando tras el aviso · calcula: saben cuánto pueden seguir sin que los vean · oveja: usan la sombra de las ovejas
  //   harta: se fijan en que la oveja ya se está hartando · paciencia: esperan a que se acomode antes de volver a caminar · tope: hasta qué velocidad se animan · nervios: se frenan sin motivo
  //   sabe: reconocen los engaños (el "ah… ah…" del estornudo y el ojo entreabierto dormido) y siguen caminando
  const NIV = [
    { rA: [.5, .15], rO: [.32, .08], rV: [.55, .18], lapso: .12, codicia: [.25, .15, .7], calcula: 0, oveja: .15, harta: .3, paciencia: .35, tope: 2.1, nervios: .05, sabe: .12 },
    { rA: [.4, .12], rO: [.27, .07], rV: [.4, .12], lapso: .1, codicia: [.3, .1, .6], calcula: .4, oveja: .45, harta: .6, paciencia: .5, tope: 2.1, nervios: .03, sabe: .35 },
    { rA: [.28, .07], rO: [.21, .05], rV: [.25, .07], lapso: .03, codicia: [.1, 0, 0], calcula: .9, oveja: .8, harta: .9, paciencia: .75, tope: 2.1, nervios: .01, sabe: .7 },
    { rA: [.3, .07], rO: [.24, .05], rV: [.3, .08], lapso: .04, codicia: [.2, .1, .3], calcula: .7, oveja: .6, harta: .8, paciencia: .6, tope: 2.1, nervios: .015, sabe: .75 },
    { rA: [.6, .18], rO: [.4, .1], rV: [.5, .16], lapso: .15, codicia: [.4, .2, .7], calcula: 0, oveja: .2, harta: .3, paciencia: .3, tope: 2.1, nervios: .02, sabe: .1 }   // (4) una persona que recién aprende
  ];
  const ra = (a, b) => a + (b - a) * Math.random(), suave = k => k * k * (3 - 2 * k);
  const gauss = (m, d) => { let u = 0; while (u === 0) u = Math.random(); return m + d * clamp(Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random()), -2.5, 2.5); };
  const elige = l => l[Math.floor(Math.random() * l.length)];

  /* ---------- sonido: un sintetizador propio (la voz del cíclope, los ronquidos, las ovejas), con eco de cueva ---------- */
  let AC = null, RUI = null, ECO = null;
  function contexto() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    if (!AC) { try { AC = new C({ latencyHint: 'interactive' }); } catch (e) { try { AC = new C(); } catch (e2) { return null; } } }
    if (AC.state === 'suspended') AC.resume().catch(() => {});
    return AC;
  }
  function sintes(ac) {
    if (!RUI || RUI.sampleRate !== ac.sampleRate) { RUI = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = RUI.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (!ECO || ECO.sampleRate !== ac.sampleRate) {   // eco de cueva: una cola larga con rebotes al principio
      const n = Math.floor(ac.sampleRate * 2.3); ECO = ac.createBuffer(2, n, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ECO.getChannelData(c); for (let i = 0; i < n; i++) { const u = i / n; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - u, 3.2) * Math.min(1, i / 400) * (u < .09 && (i % 1900 < 90) ? 2.4 : 1); } }
    }
    const sal = ac.createGain(), comp = ac.createDynamicsCompressor(), nodos = [sal, comp];
    sal.gain.value = .0001; comp.threshold.value = -15; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2;
    sal.connect(comp); comp.connect(ac.destination);
    const rev = ac.createConvolver(), revG = ac.createGain(); rev.buffer = ECO; revG.gain.value = .5; rev.connect(revG); revG.connect(sal); nodos.push(rev, revG);
    const bus = (v, r) => { const g = ac.createGain(); g.gain.value = v; g.connect(sal); nodos.push(g); if (r) { const s = ac.createGain(); s.gain.value = r; g.connect(s); s.connect(rev); nodos.push(s); } return g; };
    const VOZ = bus(.95, .42), FX = bus(.75, .22), AMB = bus(.5, .55), PIE = bus(.6, .2);
    const tono = (dst, tipo, f0, f1, t, dur, vol, at = .008) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g); g.connect(dst); o.start(t); o.stop(t + dur + .05);
    };
    const ruido = (dst, t, dur, tipo, f0, f1, q, vol, at = .006) => {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = RUI; s.loop = true; f.type = tipo; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
      s.connect(f); f.connect(g); g.connect(dst); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
    };
    // Una vocal cantada por una garganta: dos dientes de sierra que pasan por tres filtros (los formantes). k achica o agranda la garganta;
    // `aspera` (Hz) le pone el gruñido (la voz tiembla de volumen); `vib` es un temblor de tono (las ovejas).
    const VOC = { a: [800, 1150, 2800], e: [480, 1720, 2520], i: [290, 2100, 2900], o: [500, 850, 2500], u: [330, 700, 2400], m: [260, 1000, 2200] };
    function vocal(t, dur, v, fa, fb, vol, o = {}) {
      const F = VOC[v], k = o.k || .8, g = ac.createGain(), m = ac.createGain(), fin = t + dur + .05;
      g.connect(o.dst || VOZ); m.connect(g); m.gain.value = 1;
      F.forEach((fq, q) => { const b = ac.createBiquadFilter(), gg = ac.createGain(); b.type = 'bandpass'; b.frequency.value = fq * k; b.Q.value = [6, 9, 12][q]; gg.gain.value = [1.7, 1, .5][q] * (v === 'm' && q ? .35 : 1); b.connect(gg); gg.connect(m); o['b' + q] = b; });
      const lp = ac.createBiquadFilter(), lg = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900 * k; lg.gain.value = v === 'm' ? .8 : .3; lp.connect(lg); lg.connect(m);
      if (o.aspera) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = o.aspera; a.gain.value = .5; m.gain.value = .55; l.connect(a); a.connect(m.gain); l.start(t); l.stop(fin); }
      let vb = null; if (o.vib) { vb = ac.createOscillator(); const a = ac.createGain(); vb.frequency.value = o.vib; a.gain.value = fa * .06; vb.connect(a); vb.start(t); vb.stop(fin); vb.g = a; }
      for (const det of [-8, 8]) {
        const s = ac.createOscillator(); s.type = 'sawtooth'; s.detune.value = det; s.frequency.setValueAtTime(fa, t); s.frequency.exponentialRampToValueAtTime(Math.max(30, fb), t + dur);
        if (vb) vb.g.connect(s.frequency);
        s.connect(o.b0); s.connect(o.b1); s.connect(o.b2); s.connect(lp); s.start(t); s.stop(fin);
      }
      const at = o.at || .035; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + at); g.gain.setValueAtTime(vol, t + Math.max(at, dur * .62)); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    }
    let zum = null;   // el zumbido grave mientras el ojo está prendido
    const A = {
      sal,
      enciende() { const a = ac.currentTime; sal.gain.cancelScheduledValues(a); sal.gain.setValueAtTime(Math.max(.0001, sal.gain.value), a); sal.gain.linearRampToValueAtTime(.9, a + .35); },
      ahora: () => ac.currentTime + .02,
      // ronquido: al jalar aire (la garganta aletea) y al soltarlo (silbidito)
      jala(t, dur) { vocal(t, dur, 'o', 62, 56, .42, { aspera: 23, at: dur * .5, k: .75 }); ruido(AMB, t, dur, 'bandpass', 480, 720, 1.2, .06, dur * .5); },
      suelta(t, dur) { tono(VOZ, 'sine', 1250, 720, t, dur * .9, .045, dur * .25); ruido(AMB, t, dur * .8, 'bandpass', 1900, 1300, 2, .03, dur * .2); },
      plop(t) { tono(FX, 'sine', 820, 170, t, .11, .26, .004); ruido(FX, t, .05, 'highpass', 3200, 3200, .7, .08); },
      grune(t) { vocal(t, .62, 'm', 80, 70, .5, { aspera: 17 }); vocal(t + .55, .5, 'o', 74, 64, .38, { aspera: 21 }); },
      olfatea(t) { for (let i = 0; i < 3; i++) ruido(FX, t + i * .17, .11, 'bandpass', 2500, 3300, 1.4, .16); vocal(t + .55, .4, 'm', 86, 78, .3); },
      labios(t) { for (let i = 0; i < 2; i++) ruido(FX, t + i * .16, .03, 'bandpass', 1300, 900, 2, .2); vocal(t + .35, .5, 'm', 76, 72, .32, { aspera: 9 }); },
      rasca(t) { for (let i = 0; i < 6; i++) ruido(FX, t + i * .09, .07, 'bandpass', 1100 + (i % 2) * 500, 900, 1.6, .1); vocal(t + .1, .7, 'm', 72, 68, .26); },
      abre(t) {   // el párpado rechina
        const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(380, t + .4);
        f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 5; l.frequency.value = 38; lg.gain.value = .5; l.connect(lg); lg.connect(g.gain);
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.13, t + .05); g.gain.exponentialRampToValueAtTime(.0005, t + .42); o.connect(f); f.connect(g); g.connect(FX); o.start(t); o.stop(t + .45); l.start(t); l.stop(t + .45);
        tono(FX, 'triangle', 220, 330, t, .42, .04);
      },
      brilla(t) { tono(FX, 'sine', 74, 36, t, .9, .5, .004); ruido(FX, t, .7, 'lowpass', 400, 90, .7, .22); tono(FX, 'triangle', 1568, 1568, t + .02, .6, .045); tono(FX, 'triangle', 2349, 2217, t + .05, .7, .03); },
      zumba(on) {
        const a = ac.currentTime;
        if (on && !zum) { zum = { g: ac.createGain(), f: ac.createBiquadFilter(), os: [] }; zum.f.type = 'lowpass'; zum.f.frequency.value = 260; zum.g.gain.setValueAtTime(.0001, a); zum.g.gain.linearRampToValueAtTime(.09, a + .4); zum.f.connect(zum.g); zum.g.connect(AMB); for (const f of [55, 58.3, 82.4]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(zum.f); o.start(a); zum.os.push(o); } }
        else if (!on && zum) { const z = zum; zum = null; z.g.gain.cancelScheduledValues(a); z.g.gain.setValueAtTime(Math.max(.0001, z.g.gain.value), a); z.g.gain.exponentialRampToValueAtTime(.0005, a + .35); setTimeout(() => { z.os.forEach(o => { try { o.stop(); } catch (e) { /* ya */ } }); try { z.g.disconnect(); } catch (e) { /* ya */ } }, 500); }
      },
      teVi(t, muchos) {
        if (muchos) { vocal(t, .08, 'u', 120, 125, .3, { k: .78 }); vocal(t + .07, .2, 'o', 126, 134, .72, { aspera: 28 }); ruido(VOZ, t + .26, .12, 'highpass', 4200, 4500, .8, .3); }
        else { ruido(VOZ, t + .2, .025, 'highpass', 3600, 3600, .8, .4, .002); vocal(t + .22, .2, 'e', 126, 136, .75, { aspera: 30 }); }
        vocal(t + .4, .07, 'u', 118, 124, .25); vocal(t + .45, .65, 'i', 152, 88, .85, { aspera: 26 });
        tono(FX, 'sine', 64, 34, t + .4, 1.1, .55, .01); ruido(FX, t + .4, 1, 'lowpass', 260, 60, .8, .26, .02);
      },
      cierra(t) { vocal(t, .6, 'm', 92, 66, .34, { aspera: 8 }); tono(FX, 'sine', 560, 400, t + .05, .5, .045); },
      sospecha(t) { vocal(t, .6, 'm', 76, 128, .42, { aspera: 6 }); },
      ah(t, k) { vocal(t, .48, 'a', 104 + 16 * k, 134 + 24 * k, .42 + .1 * k, { at: .12 }); ruido(AMB, t, .45, 'bandpass', 900, 1400, 1, .07, .2); },
      achu(t) { ruido(VOZ, t, .13, 'bandpass', 3100, 2300, 1.2, .55, .004); vocal(t + .08, .24, 'u', 196, 118, .6, { aspera: 14 }); ruido(FX, t + .05, 1, 'bandpass', 900, 220, .7, .28, .01); },
      eh(t) { vocal(t, .36, 'e', 96, 156, .48); },
      bosteza(t) { vocal(t, .8, 'a', 124, 70, .34, { at: .2 }); vocal(t + .7, .35, 'm', 70, 64, .24); },
      que(t) { ruido(VOZ, t, .03, 'highpass', 2500, 2500, .8, .4, .002); vocal(t + .03, .6, 'e', 104, 196, .9, { aspera: 30 }); tono(FX, 'sine', 70, 36, t, .9, .5, .01); },
      ruge(t) { vocal(t, 1.3, 'a', 92, 70, .8, { aspera: 33, at: .08 }); ruido(FX, t, 1.4, 'lowpass', 500, 90, .8, .3, .05); tono(FX, 'sine', 58, 32, t, 1.4, .5, .02); },
      bee(t, f, enojo) { vocal(t, enojo ? .42 : .6, 'e', f, f * (enojo ? 1.08 : .94), enojo ? .34 : .2, { k: 2.3, vib: enojo ? 11 : 7.5, at: .03, dst: AMB }); },
      uy(t, f) { vocal(t, .3, 'u', f, f * 1.5, .28, { k: 1.45, at: .02, dst: FX }); },
      paso(t, f, vol) { tono(PIE, 'triangle', f, f * .985, t, .13, .085 * vol, .002); tono(PIE, 'sine', f * 2, f * 2, t, .06, .025 * vol, .002); },
      arrastra(t) { ruido(PIE, t, .22, 'bandpass', 1500, 900, 1.3, .07, .01); },
      latido(t, v) { tono(FX, 'sine', 64, 42, t, .17, .3 * v, .004); tono(FX, 'sine', 60, 40, t + .21, .14, .2 * v, .004); },
      chispa(t, v) { ruido(AMB, t, .012 + Math.random() * .02, 'highpass', 2200 + Math.random() * 2500, 2000, .7, .05 * v, .001); },
      gota(t) { const f = 1500 + Math.random() * 700; tono(AMB, 'sine', f, f * .62, t, .08, .05, .002); },
      wuu(t) { ruido(FX, t, .5, 'bandpass', 380, 1700, 1.4, .2, .05); },
      boing(t) { tono(FX, 'sine', 230, 80, t, .2, .26, .004); tono(FX, 'triangle', 320, 560, t + .03, .14, .06); ruido(FX, t, .12, 'lowpass', 900, 300, .8, .12); },
      estrellas(t) { for (let i = 0; i < 4; i++) tono(FX, 'sine', 1900 + i * 180, 1700 + i * 180, t + i * .09, .1, .03); },
      tramo(t) { for (const k of [0, .34]) { tono(FX, 'sawtooth', 98, 92, t + k, .3, .08, .01); tono(FX, 'sine', 49, 46, t + k, .34, .22, .01); } },
      fiesta(t) { [523, 659, 784, 1047, 1319].forEach((f, i) => tono(FX, 'triangle', f, f, t + i * .085, i === 4 ? .5 : .14, .12)); for (let i = 0; i < 5; i++) { const f = 3000 + Math.random() * 1500; tono(AMB, 'sine', f, f * 1.25, t + .3 + i * .13, .07, .03); } },
      cierraTodo() {
        const a = ac.currentTime; A.zumba(false);
        try { sal.gain.cancelScheduledValues(a); sal.gain.setValueAtTime(Math.max(.0001, sal.gain.value), a); sal.gain.linearRampToValueAtTime(.0001, a + .15); } catch (e) { /* ya */ }
        setTimeout(() => nodos.forEach(x => { try { x.disconnect(); } catch (e) { /* suelto */ } }), 400);
      }
    };
    return A;
  }

  /* ---------- dibujitos para la tarjeta de inicio y el marcador ---------- */
  const SVG = {
    zzz: '<svg viewBox="0 0 40 40"><circle cx="13" cy="27" r="9" fill="#bfe6ff" stroke="#3b7fc4" stroke-width="2.4"/><circle cx="10" cy="24" r="2.4" fill="#fff"/><text x="21" y="20" font-family="Fredoka, Nunito, sans-serif" font-weight="700" font-size="15" fill="#2b4c8c">Z</text><text x="29" y="12" font-family="Fredoka, Nunito, sans-serif" font-weight="700" font-size="11" fill="#2b4c8c">z</text><text x="34" y="6" font-family="Fredoka, Nunito, sans-serif" font-weight="700" font-size="8" fill="#2b4c8c">z</text></svg>',
    ojo: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ff5a3c" opacity=".25"/><ellipse cx="20" cy="20" rx="14" ry="11" fill="#fff" stroke="#3a1a10" stroke-width="2.6"/><circle cx="20" cy="20" r="7.4" fill="#ff7a1a" stroke="#b33a00" stroke-width="1.6"/><ellipse cx="20" cy="20" rx="2.8" ry="4" fill="#24121a"/><circle cx="23" cy="16.6" r="1.6" fill="#fff"/><path d="M6 9l6 4M34 9l-6 4M20 3v5" stroke="#ff3b2f" stroke-width="2.6" stroke-linecap="round"/></svg>',
    oveja: '<svg viewBox="0 0 40 40"><path d="M9 35h22" stroke="#43342c" stroke-width="2" opacity=".25" stroke-linecap="round"/><g fill="#fff" stroke="#8a776b" stroke-width="1.6"><circle cx="12" cy="20" r="6"/><circle cx="19" cy="15" r="6.5"/><circle cx="26" cy="19" r="6"/><circle cx="19" cy="23" r="7"/></g><rect x="13" y="26" width="3" height="8" rx="1.5" fill="#3b3340"/><rect x="22" y="26" width="3" height="8" rx="1.5" fill="#3b3340"/><ellipse cx="31" cy="21" rx="4.6" ry="5.4" fill="#3b3340"/><circle cx="32.6" cy="19.6" r="1.2" fill="#fff"/></svg>',
    sal: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#ffe27a" opacity=".45"/><path d="M6 36V20a14 14 0 0 1 28 0v16z" fill="#bfe6ff" stroke="#8a6a44" stroke-width="2.6"/><path d="M8 31c5-3 9 1 13-1s8-3 11 0v5H8z" fill="#36c4c0"/><circle cx="24" cy="15" r="4.2" fill="#ffd23f"/></svg>',
    pie: '<svg viewBox="0 0 48 48"><g fill="#fff"><ellipse cx="17" cy="29" rx="6.4" ry="9.6" transform="rotate(-12 17 29)"/><circle cx="12.6" cy="16" r="2.4"/><circle cx="17" cy="14.4" r="2.2"/><circle cx="21" cy="15.6" r="2"/><ellipse cx="32" cy="21" rx="6" ry="9" transform="rotate(10 32 21)"/><circle cx="28.4" cy="8.6" r="2.2"/><circle cx="32.6" cy="7.4" r="2"/><circle cx="36.4" cy="8.8" r="1.8"/></g></svg>',
    mon: k => `<svg viewBox="0 0 64 64"><defs><clipPath id="cc-cl${k}"><ellipse cx="32" cy="34" rx="19" ry="14.5"/></clipPath></defs>` +
      '<path d="M13 15Q32 7 51 15" stroke="#3d2618" stroke-width="6" stroke-linecap="round" fill="none"/><ellipse cx="32" cy="34" rx="19" ry="14.5" fill="#fffdf6"/><circle class="cc-iris" cx="32" cy="34" r="9.5" fill="#a8692f" stroke="#6b3d16" stroke-width="1.5"/><ellipse cx="32" cy="34" rx="3.6" ry="5.2" fill="#150f1c"/><circle cx="35.6" cy="30" r="2" fill="#fff"/>' +
      `<g clip-path="url(#cc-cl${k})"><g class="cc-lid"><rect x="10" y="18" width="44" height="33" fill="#eaa77c"/><path d="M13 44Q32 52 51 44" stroke="#3a2016" stroke-width="2.6" stroke-linecap="round" fill="none"/></g></g>` +
      '<ellipse cx="32" cy="34" rx="19" ry="14.5" fill="none" stroke="#3a2016" stroke-width="2.6"/><g class="cc-zz" font-family="Fredoka, Nunito, sans-serif" font-weight="700" fill="#bfe6ff" stroke="#3a2418" stroke-width="3" paint-order="stroke"><text x="47" y="17" font-size="15">z</text><text x="55" y="8" font-size="11">z</text></g><g class="cc-ex"><circle cx="53" cy="10" r="9" fill="#ffd23f" stroke="#3a2418" stroke-width="2.4"/><path d="M53 5v6" stroke="#3a2418" stroke-width="3" stroke-linecap="round"/><circle cx="53" cy="14.6" r="1.6" fill="#3a2418"/></g></svg>',
    corona: '<svg viewBox="0 0 26 20"><path d="M3 17L1.6 5.5l6.4 4.6L13 2l5 8.1 6.4-4.6L23 17z" fill="#ffc93d" stroke="#b77700" stroke-width="2" stroke-linejoin="round"/></svg>'
  };
  const CSS = `
.cc-raiz .mn-palo, .cc-raiz .mn-emb { display: none !important; }
.cc-hud { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 12px; animation: cc-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.cc-mon { position: relative; flex: none; width: 66px; height: 66px; border-radius: 50%; background: #3a2418; border: 3px solid #fff; box-shadow: 0 3px 0 #d9c3ae, 0 8px 22px rgba(40, 18, 8, .4); transition: background .2s, box-shadow .2s; }
.cc-mon svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.cc-mon .cc-lid { transform-origin: 32px 19px; transform: scaleY(1); transition: transform .3s cubic-bezier(.3, 1.3, .5, 1); }
.cc-mon[data-e=m] .cc-lid { transform: scaleY(.6); } .cc-mon[data-e=o] .cc-lid, .cc-mon[data-e=v] .cc-lid { transform: scaleY(.03); transition-duration: .42s; }
.cc-mon .cc-zz, .cc-mon .cc-ex { opacity: 0; transition: opacity .2s; } .cc-mon[data-e=z] .cc-zz { opacity: 1; } .cc-mon[data-e=a] .cc-ex { opacity: 1; }
.cc-mon .cc-zz text { animation: cc-zz 2.6s ease-in-out infinite; } .cc-mon .cc-zz text + text { animation-delay: -.9s; }
.cc-mon[data-e=a] { background: #7a3a12; animation: cc-tiembla .3s linear infinite; }
.cc-mon[data-e=v] { background: #ff3b2f; box-shadow: 0 0 0 4px rgba(255, 59, 47, .5), 0 0 28px 8px rgba(255, 59, 47, .75); animation: cc-late .45s ease-in-out infinite; }
.cc-mon[data-e=v] .cc-iris { fill: #ffe14a; }
.cc-mon b { position: absolute; left: 50%; top: calc(100% - 9px); transform: translateX(-50%); white-space: nowrap; font: 600 13px/1 Fredoka, Nunito, sans-serif; color: #fff; background: #3a2418; padding: 3px 8px 4px; border-radius: 9px; border: 2px solid #fff; }
.cc-mon[data-e=a] b { background: #ff8a1e; } .cc-mon[data-e=v] b, .cc-mon[data-e=o] b { background: #ff3b2f; } .cc-mon[data-e=m] b { background: #5b7bd5; }
.cc-reloj { position: absolute; left: 50%; top: calc(100% + 8px); transform: translateX(-50%); display: flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px 0 4px; border-radius: 99px; background: rgba(255, 251, 246, .95); box-shadow: 0 3px 0 #d9c3ae, 0 8px 18px rgba(40, 18, 8, .35); font: 600 22px/1 Fredoka, Nunito, sans-serif; color: #3a2418; font-variant-numeric: tabular-nums; }
.cc-reloj svg { width: 24px; height: 24px; margin-left: 8px; }
.cc-reloj { background: var(--c, #fffbf6); color: #fff; text-shadow: 0 1px 0 rgba(0, 0, 0, .25); }
.cc-reloj.cc-ult { animation: cc-late .5s ease-in-out infinite alternate; }
@keyframes cc-late { to { transform: translateX(-50%) scale(1.08); } }
.cc-pista { position: relative; width: min(560px, 54vw); height: 42px; background: rgba(255, 251, 246, .95); border-radius: 99px; box-shadow: 0 3px 0 #d9c3ae, 0 8px 22px rgba(40, 18, 8, .4); }
.cc-carril { position: absolute; left: 24px; right: 56px; top: 0; bottom: 0; }
.cc-raya { position: absolute; left: -6px; right: -10px; top: 50%; height: 6px; margin-top: -3px; border-radius: 3px; background: repeating-linear-gradient(90deg, #d9c3ae 0 9px, transparent 9px 15px); }
.cc-tramo { position: absolute; left: ${ULT * 100}%; right: -12px; top: 50%; height: 18px; margin-top: -9px; border-radius: 9px; background: linear-gradient(90deg, rgba(255, 96, 60, 0), rgba(255, 96, 60, .26)); }
.cc-sal { position: absolute; right: 7px; top: 50%; width: 38px; height: 38px; margin-top: -19px; }
.cc-sal svg, .cc-f i svg { display: block; width: 100%; height: 100%; }
.cc-f { position: absolute; top: 50%; width: 26px; height: 26px; margin: -13px 0 0 -13px; border-radius: 50%; background: var(--c); border: 3px solid #fff; box-shadow: 0 2px 6px rgba(40, 18, 8, .35); color: #fff; font: 600 13px/20px Fredoka, Nunito, sans-serif; text-align: center; text-shadow: 0 1px 0 rgba(0, 0, 0, .25); transition: box-shadow .2s; will-change: left; }
.cc-f i { position: absolute; left: 1px; top: -15px; width: 20px; height: 15px; transform: rotate(-12deg) scale(0); transition: transform .3s cubic-bezier(.2, 1.7, .4, 1); }
.cc-f.cc-yo { z-index: 2; box-shadow: 0 0 0 2.5px var(--c), 0 2px 6px rgba(40, 18, 8, .35); }
.cc-f.cc-pum { animation: cc-pum .7s; box-shadow: 0 0 0 3px #ff3b2f, 0 2px 6px rgba(40, 18, 8, .35); }
.cc-f.cc-gana i { transform: rotate(-12deg) scale(1); }
.cc-cartel { position: absolute; left: 50%; top: 58%; transform: translate(-50%, -50%); font: 600 min(clamp(60px, 18vh, 168px), 17vw)/1 Fredoka, Nunito, sans-serif; color: #ff4a2f; -webkit-text-stroke: 11px #2b0d08; paint-order: stroke fill; text-shadow: 0 10px 0 rgba(30, 5, 0, .35); white-space: nowrap; letter-spacing: .02em; animation: cc-cartel 1.5s cubic-bezier(.2, 1.4, .4, 1) both; }
.cc-cartel.cc-achu { color: #a8e6ff; -webkit-text-stroke-color: #12324a; }
.cc-cartel.cc-tramo2 { color: #ffd23f; -webkit-text-stroke-color: #3a2200; font-size: min(clamp(42px, 12vh, 110px), 10.5vw); animation-duration: 1.9s; }
.cc-cartel.cc-oro { color: #ffd23f; -webkit-text-stroke-color: #3a2200; font-size: min(clamp(44px, 13vh, 116px), 10vw); animation-duration: 2.6s; }
.cc-velo { position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 min(20vh, 150px) rgba(255, 34, 12, .6); opacity: 0; transition: opacity .2s; }
.cc-velo.cc-on { opacity: 1; animation: cc-late 1.1s ease-in-out infinite; }
.cc-bot { position: absolute; bottom: max(16px, env(safe-area-inset-bottom, 0px)); width: 118px; height: 118px; border-radius: 50%; pointer-events: auto; background: var(--c) !important; border: 5px solid #fff !important; box-shadow: 0 6px 0 rgba(0, 0, 0, .2), 0 10px 24px rgba(0, 0, 0, .32); display: grid; place-items: center; touch-action: none; opacity: .93; transition: transform .07s, filter .07s; }
.cc-bot svg { width: 54px; height: 54px; margin-top: -14px; }
.cc-bot b { position: absolute; left: 0; right: 0; bottom: 17px; font-size: 16px; color: #fff; text-shadow: 0 1px 0 rgba(0, 0, 0, .25); }
.cc-bot.cc-on { transform: scale(.91); filter: brightness(1.12); }
.cc-bot0 { left: max(18px, env(safe-area-inset-left, 0px)); }
.cc-bot1 { right: max(18px, env(safe-area-inset-right, 0px)); }
.cc-marca { position: absolute; left: 0; top: 0; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; display: grid; place-items: center; font: 600 34px/1 Fredoka, Nunito, sans-serif; color: #fff; background: #ff3b2f; border: 3px solid #fff; box-shadow: 0 4px 12px rgba(60, 0, 0, .45); }
.cc-marca.cc-pop { animation: cc-marca .5s cubic-bezier(.2, 1.8, .4, 1) both; }
.cc-ley { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 600px; }
.cc-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px 8px; box-shadow: 0 3px 0 var(--borde); }
.cc-ley svg { display: block; width: 46px; height: 46px; }
.cc-ley b { font-size: 15.5px; line-height: 1.15; }
.cc-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.cc-raiz .mn-aviso { top: max(66px, calc(env(safe-area-inset-top, 0px) + 60px)); }
.mn.cc-podio .cc-bot, .cc-raiz:not(.cc-va) .cc-bot { opacity: 0 !important; pointer-events: none !important; }
@keyframes cc-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes cc-pum { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-5px) scale(1.25); } 40% { transform: translateX(5px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(2px); } }
@keyframes cc-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.25) rotate(-8deg); } 14% { opacity: 1; transform: translate(-50%, -50%) scale(1.14) rotate(3deg); } 22% { transform: translate(-50%, -50%) scale(.97) rotate(-2deg); } 30% { transform: translate(-50%, -50%) scale(1.02) rotate(-1deg); } 82% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -62%) scale(.9); } }
@keyframes cc-tiembla { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-6deg); } 75% { transform: rotate(6deg); } }
@keyframes cc-zz { 0%, 100% { opacity: .3; transform: translateY(2px); } 50% { opacity: 1; transform: translateY(-2px); } }
@keyframes cc-late { 0%, 100% { opacity: .78; } 50% { opacity: 1; } }
@keyframes cc-marca { from { transform: scale(.2) rotate(-25deg); } }
@media (max-height: 520px) {
  .cc-hud { top: max(6px, env(safe-area-inset-top, 0px)); gap: 9px; } .cc-mon { width: 50px; height: 50px; border-width: 2.5px; } .cc-mon b { font-size: 11px; padding: 2px 6px 3px; top: calc(100% - 8px); }
  .cc-pista { width: min(420px, 48vw); height: 34px; } .cc-carril { left: 18px; right: 44px; } .cc-sal { width: 30px; height: 30px; margin-top: -15px; right: 6px; }
  .cc-f { width: 21px; height: 21px; margin: -10.5px 0 0 -10.5px; font-size: 11px; line-height: 15px; border-width: 2.5px; } .cc-f i { width: 16px; height: 12px; top: -12px; }
  .cc-bot { width: 104px; height: 104px; } .cc-bot svg { width: 46px; height: 46px; } .cc-bot b { font-size: 14px; bottom: 14px; }
  .cc-marca { width: 36px; height: 36px; margin: -18px 0 0 -18px; font-size: 26px; }
  .cc-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .cc-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .cc-ley svg { width: 30px; height: 30px; grid-row: 1 / 3; } .cc-ley b { font-size: 13.5px; } .cc-ley span { font-size: 11.5px; }
  .cc-raiz .mn-aviso { top: 46px; }
}
@media (max-aspect-ratio: 5/4) { .cc-ley { grid-template-columns: 1fr; } .cc-cartel { top: 56%; } .cc-pista { width: min(560px, 78vw); } }
@media (prefers-reduced-motion: reduce) { .cc-mon, .cc-mon .cc-zz text, .cc-hud, .cc-cartel, .cc-velo.cc-on, .cc-f.cc-pum { animation: none; } }`;
  let hoja = null, usos = 0, nMon = 0;

  MINI.registra({ id: 'ciclope', n: 'El Cíclope Dormido', d: 'Camina de puntitas mientras ronca y quédate quieto cuando abra el ojo. ¡Sal primero de la cueva!', formatos: ['libre', '1v3'], crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba, demo = X.demo;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(46, 16 / 9, .3, 420);

    /* ---------- jugadores: el carril de cada quien sale al azar, para que ningún asiento salga favorecido ---------- */
    const SOLO = X.formato === '1v3' && n === 4 && X.solo != null && X.solo >= 0 && X.solo < n ? X.solo : -1, ncar = SOLO >= 0 ? n - 1 : n;
    const car = [...Array(ncar).keys()]; for (let i = ncar - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = car[i]; car[i] = car[j]; car[j] = x; }
    const P = jug.map((j, i) => ({
      j, i, hum: j.humano, per: j.humano, niv: j.niv >= 3 ? j.niv | 0 : j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2),
      x: i === SOLO ? GX - 2.2 : (car[i - (SOLO >= 0 && i > SOLO ? 1 : 0)] - (ncar - 1) / 2) * CARRIL, s: 0, v: 0, tB: 0, boton: false, anda: false, suelta: false, est: 'anda', tE: 0, s0: 0, s1: 0, mov: 0,
      atr: 0, oculto: false, emp: null, tF: 0, des: Math.random(),
      ia: { k: 0, dk: -1, dd: 0, c: 0, tc: 0, ciego: false, gr: 0, espera: false, oveja: false, tPausa: 0 }
    }));
    const Q = SOLO >= 0 ? P[SOLO] : null, PER = P.filter(p => p.per && p !== Q), CAM = P.filter(p => p !== Q);
    // 1 contra 3: el equipo gana si uno de los tres sale antes de T1 segundos; si no, gana el cíclope. Con el cíclope persona: mantener el
    // botón = despertar (primero un aviso, después abre el ojo, como mucho OJO_MAX s); soltar antes del aviso = solo gruñe. Luego descansa.
    const T1 = 55, OJO_MAX = 2.6, DESC = 2;
    if (Q) { Q.est = 'cic'; Q.s = L + 1.6; }

    /* ---------- las ovejas ---------- */
    const NO = n <= 2 ? 3 : 4, O = [];
    for (let k = 0; k < NO; k++) O.push({ k, x: ra(-OX + .8, OX - .8), s: 7 + (k + .2 + Math.random() * .6) * (L - 14) / NO, tx: 0, ts: 0, e: 'pasta', t: 0, d: ra(.4, 3), mol: 0, yaw: Math.random() * TAU, h0: null, emp: false, harta: false });

    /* ---------- el cíclope ---------- */
    const C = { e: 'duerme', t: 0, d: 1e9, cola: [], cat: 0, brilla: false, sub: '', resto: 0 };
    const hist = [{ t: -1, c: 0 }];   // cada vez que cambia lo que se ve del cíclope (las máquinas lo ven con su retraso)
    let fase = pr || demo ? 'juego' : 'intro', t = 0, tv = 0, acum = 0, hecho = false, orden = null, ganador = null, finOk, V = null, tRem = 0, podioYa = false, ultimo = false;
    const fin = new Promise(r => { finOk = r; });
    const pos = p => p.est === 'pillado' || p.est === 'vuela' ? p.s1 : p.s;
    const lider = () => { let m = 0; for (const p of P) if (p !== Q) m = Math.max(m, pos(p)); return m; };

    function arranca() { C.e = 'duerme'; C.t = 0; C.d = pr || demo ? ra(2.2, 3.4) : ra(3.2, 4.4); C.cola.length = 0; }
    if (fase === 'juego') arranca();

    function pon(e, d, tipo, vuelta) {
      const antes = C.e; C.e = e; C.t = 0; C.d = d; C.sub = tipo || '';
      C.brilla = e === 'mira' || e === 'atrapa' || e === 'final';
      const c = CAT[e]; if (c !== C.cat) { C.cat = c; hist.push({ t, c }); } C.mv = false;
      if (V) V.cic(e, antes, vuelta);
    }
    // cuánto duerme: a veces poquito, casi siempre un rato y a veces mucho (en el último tramo, menos; y si la partida se alarga, le gana el sueño)
    const sueno = f => { const r = Math.random(), k = (f ? .74 : 1) * (Q ? [1.1, 1, .93][clamp(Q.niv, 0, 2)] : 1 + .7 * clamp((t - 48) / 24, 0, 1)); return k * (r < .25 ? ra(1.3, 2.3) : r < .75 ? ra(2.5, 4.4) : ra(4.6, 6.4)); };
    // Lo que hace después de dormir: despertar de verdad, solo gruñir, entreabrir el ojo (dormido, no ve) o estornudar (y a veces eso lo despierta).
    function planea() {
      const f = lider() > L * ULT, q = C.cola, r = Math.random(), W = () => f ? ra(WMIN, 1.15) : ra(.6, 1.5), M = () => f ? ra(1.9, 3.4) : ra(1.5, 3);
      const mira = () => { q.push({ e: 'abre', d: TA }, { e: 'mira', d: M() }, { e: 'cierra', d: .45 }); if (Math.random() < (f ? .3 : .18)) q.push({ e: 'sospecha', d: ra(.55, .9) }, { e: 'abre', d: TA }, { e: 'mira', d: ra(1.1, 1.9) }, { e: 'cierra', d: .45 }); q.push({ e: 'acomoda', d: ra(.5, .8) }); };
      const pR = f ? .6 : .5, pG = f ? .13 : .17, pM = f ? .14 : .16;
      if (r < pR) { q.push({ e: 'inquieto', d: W(), tipo: elige(['grune', 'olfatea', 'labios']) }); mira(); }
      else if (r < pR + pG) q.push({ e: 'inquieto', d: ra(.9, 1.7), tipo: elige(['grune', 'rasca', 'labios']) }, { e: 'acomoda', d: ra(.35, .6) });
      else if (r < pR + pG + pM) q.push({ e: 'inquieto', d: W(), tipo: 'grune' }, { e: 'medio', d: ra(.85, 1.3) }, { e: 'cierra', d: .4 }, { e: 'acomoda', d: ra(.4, .6) });
      else { q.push({ e: 'ah', d: ra(1, 1.4) }, { e: 'achu', d: .5 }); if (Math.random() < .3) { q.push({ e: 'eh', d: .38 }); mira(); } else q.push({ e: 'acomoda', d: ra(.5, .8) }); }
      q.push({ e: 'duerme', d: sueno(f) });
    }
    // el cíclope que maneja una persona
    const CP = { carga: 0, ojo: 0, ap: false };
    function giganteP(h) {
      C.t += h; CP.carga = Math.max(0, CP.carga - h); const b = Q.boton && fase === 'juego';
      if (C.e === 'final') return;
      if (C.e === 'atrapa') { if (C.t >= C.d) pon('mira', 9, '', true); CP.ojo += h; return; }
      if (C.e === 'duerme' || C.e === 'acomoda') { if (C.e === 'acomoda' && C.t >= C.d) pon('duerme', 1e9); if (b && !CP.ap && CP.carga <= 0) pon('inquieto', 1e9, 'grune'); CP.ap = b; return; }
      CP.ap = b;
      if (C.e === 'inquieto') { const av = ultimo ? WMIN : .6; if (!b) { pon('acomoda', .4); CP.carga = .5; } else if (C.t >= av) { pon('abre', TA); CP.ojo = 0; } return; }
      if (C.e === 'abre') { CP.ojo += h; if (C.t >= C.d) pon('mira', 9); return; }
      if (C.e === 'mira') { CP.ojo += h; if (!b || CP.ojo >= OJO_MAX) pon('cierra', .45); return; }
      if (C.e === 'cierra') { if (C.t >= C.d) { pon('acomoda', .5); CP.carga = DESC; } return; }
      if (C.t >= C.d) pon('duerme', 1e9);
    }
    function gigante(h) {
      if (Q && Q.hum) return giganteP(h);
      C.t += h;
      if (C.e === 'medio' && !C.mv && C.t > .32) { C.mv = true; hist.push({ t, c: 8 }); }   // ya se nota que lo abrió a medias, dormido
      if (C.t < C.d || C.e === 'final') return;
      if (C.e === 'atrapa') { pon('mira', C.resto, '', true); return; }
      if (!C.cola.length) planea();
      const s = C.cola.shift(); pon(s.e, s.d, s.tipo);
    }

    /* ---------- ovejas: pasean, pastan, se dejan empujar un rato y luego se hartan ---------- */
    const otraOveja = (o, x, s) => O.some(q => q !== o && Math.hypot(q.x - x, q.s - s) < 1.7);
    function ovejas(h) {
      for (const o of O) {
        o.t += h; if (!o.emp) o.mol = Math.max(0, o.mol - h * .35); o.emp = false;
        if (o.e === 'salta') { const u = Math.min(1, o.t / o.d); o.x = o.h0[0] + (o.h0[1] - o.h0[0]) * suave(u); o.s = o.h0[2] + (o.h0[3] - o.h0[2]) * u; if (u >= 1) { o.e = 'pasta'; o.t = 0; o.d = ra(1.5, 3); o.harta = false; } continue; }
        if (o.e === 'pasta') { if (o.t > o.d) { for (let k = 0; k < 6; k++) { o.tx = clamp(o.x + ra(-3.5, 3.5), -OX, OX); o.ts = clamp(o.s + ra(-3.2, 3.2), 4, L - 3.5); if (!otraOveja(o, o.tx, o.ts)) break; } o.e = 'camina'; o.t = 0; } continue; }
        const dx = o.tx - o.x, ds = o.ts - o.s, dd = Math.hypot(dx, ds);
        if (dd < .05) { o.e = 'pasta'; o.t = 0; o.d = ra(1.5, 4.5); continue; }
        const st = Math.min(dd, .75 * h), nx = o.x + dx / dd * st, ns = o.s + ds / dd * st;
        if (P.some(p => p.est !== 'fuera' && p !== Q && Math.abs(p.x - nx) < .95 && Math.abs(p.s - ns) < 1.15) || otraOveja(o, nx, ns)) { o.e = 'pasta'; o.t = 0; o.d = ra(.5, 1.4); continue; }
        o.x = nx; o.s = ns; o.yaw = Math.atan2(dx, -ds);
      }
    }
    function brinca(o, lejos) {   // se hace a un lado de un brinco, hacia donde haya lugar
      let mej = -1e9, bx = o.x;
      for (const sg of [-1, 1]) { const x = clamp(o.x + sg * ra(1.7, 2.2), -OX, OX); let sc = Math.abs(x - o.x) + Math.random() * .3; for (const p of P) if (Math.abs(p.x - x) < .9) sc -= .6; if (otraOveja(o, x, o.s)) sc -= 2; if (sc > mej) { mej = sc; bx = x; } }
      o.e = 'salta'; o.t = 0; o.d = .5; o.h0 = [o.x, bx, o.s, Math.min(o.s + (lejos ? .6 : .3), L - 3)]; o.mol = 0; o.harta = false;
      if (V) V.oveja(o, 'salta');
    }
    // ¿Hay una oveja justo delante de p (en su carril)?
    function delante(p) { let b = null; for (const o of O) { const g = o.s - p.s; if (g > -.2 && g < TOPE + .08 && Math.abs(o.x - p.x) < .75 && (!b || g < b.s - p.s)) b = o; } return b; }
    function cubierto(p) { for (const o of O) { const g = o.s - p.s; if (g > .25 && g < SOMBRA && Math.abs(o.x - p.x) < ANCHO) return o; } return null; }

    /* ---------- máquinas: ven al cíclope con su propio retraso, y deciden si siguen caminando ---------- */
    function percibe(p, c, tc) {
      const ia = p.ia, N = NIV[p.niv], prev = ia.c; ia.c = c; ia.tc = tc;
      if (c === 2 || c === 6 || c === 7) {
        ia.ciego = c === 2 && (prev === 0 || prev === 1) && Math.random() < N.lapso;
        // quien calcula sabe cuánto avisa como mínimo (y cuánto tarda en frenar); los demás, a veces se arriesgan de más
        const aviso = c === 7 ? .88 : c === 6 ? 1 : prev === 7 ? .38 : prev === 5 ? .55 : ultimo ? WMIN : .6;
        if (Math.random() < N.calcula) ia.gr = Math.max(0, aviso + TA + GRACIA - N.rO[0] - Math.max(p.v, V0) / FRENO - .16 - Math.random() * .12) * (Math.random() < N.codicia[0] ? 1.25 : 1);
        else ia.gr = Math.random() < N.codicia[0] ? ra(N.codicia[1], N.codicia[2]) : 0;
        if (c === 6) ia.sabe = Math.random() < N.sabe;
        if (c === 7 && prev !== 6) ia.sabe = false;
      } else ia.ciego = false;
      if (c === 8) ia.sabe = Math.random() < N.sabe;
      if (c === 5) ia.espera = Math.random() < N.paciencia;
      if (c === 3) { ia.oveja = Math.random() < N.oveja; ia.lim = Math.random() < N.harta ? .65 : 1.3; }
    }
    function piensa(p, h) {
      const ia = p.ia, N = NIV[p.niv];
      while (ia.k + 1 < hist.length) {
        const hk = hist[ia.k + 1];
        if (ia.dk !== ia.k + 1) { ia.dk = ia.k + 1; const r = hk.c === 3 || hk.c === 4 ? N.rO : hk.c === 2 || hk.c === 6 || hk.c === 7 ? N.rA : N.rV; ia.dd = Math.max(.08, gauss(r[0], r[1])); }
        if (t < hk.t + ia.dd) break;
        ia.k++; percibe(p, hk.c, hk.t + ia.dd);
      }
      let c = ia.c; if (c === 2 && ia.ciego) c = 0;
      if ((c === 6 || c === 7 || c === 8) && ia.sabe) c = 0;   // "es un estornudo" / "está dormido": a seguir
      if (c === 8) c = 3;
      if (c === 0 || c === 1) {
        if (c === 1 && ia.espera && Math.random() < .5 * h) ia.espera = false;   // a veces se cansan de esperar
        if (c === 1 && ia.espera) return false;
        if (ia.tPausa > 0) { ia.tPausa -= h; return false; }
        if (Math.random() < N.nervios * h * 6) { ia.tPausa = ra(.15, .5); return false; }
        if (N.tope < V1 && p.v >= N.tope && Math.random() < h * 8) { ia.tPausa = ra(.1, .22); return false; }   // a pasitos, para no ir tan rápido
        return true;
      }
      if (c === 2 || c === 6 || c === 7) return t - ia.tc < ia.gr;
      if (c === 3 || c === 4) {   // con el ojo abierto solo se mueve quien va tapado por una oveja
        if (!ia.oveja || !p.oculto) return false;
        const o = p.oculto, g = o.s - p.s;
        if (g > TOPE + .15) return p.v < .9;
        return o.mol < ia.lim && p.v < V_EMP && o.s < L - 2.6;
      }
      if (c === 5) return !ia.espera;
      return false;
    }

    /* ---------- un paso de física ---------- */
    function jugador(p, h) {
      p.tE += h; if (p === Q) return;
      if (p.est === 'anda') {
        let q = fase === 'juego' && (p.hum ? p.boton : piensa(p, h));
        if (p.suelta) { if (!q || !p.hum) p.suelta = false; q = false; }   // después de caer hay que soltar el botón antes de volver a caminar
        p.anda = q;
        if (q) { p.tB += h; const meta = V0 + (V1 - V0) * suave(Math.min(1, p.tB / RAMPA)); p.v = p.v < meta ? Math.min(meta, p.v + ACEL * h) : Math.max(meta, p.v - FRENO * h); }
        else { p.tB = Math.max(0, p.tB - h * 4); p.v = Math.max(0, p.v - FRENO * h); }
        let s1 = p.s + p.v * h; p.emp = null;
        const o = delante(p);
        if (o && p.v > 0) {
          if (o.e === 'salta') s1 = Math.min(s1, Math.max(p.s, o.s - TOPE));
          else if (s1 > o.s - TOPE) {
            if (o.s + (s1 - (o.s - TOPE)) > L - 2.6) { brinca(o, false); s1 = Math.min(s1, o.s - TOPE); }
            else { p.v = Math.min(p.v, V_EMP); s1 = Math.min(s1, p.s + p.v * h); o.s = Math.max(o.s, s1 + TOPE); o.mol += h; o.emp = true; p.emp = o; if (o.e === 'camina') { o.e = 'pasta'; o.t = 0; o.d = ra(1, 2.5); } if (o.mol > .8 && !o.harta) { o.harta = true; if (V) V.oveja(o, 'harta'); } if (o.mol >= HARTA) brinca(o, true); }
          }
        }
        p.s = Math.max(p.s, s1);
        if (fase === 'juego' && p.s >= L) escapa(p);
      } else if (p.est === 'pillado') { if (p.tE >= T_PIL) { p.est = 'vuela'; p.tE = 0; if (V) V.vuela(p); } }
      else if (p.est === 'vuela') { const u = Math.min(1, p.tE / T_VUELA); p.s = p.s0 + (p.s1 - p.s0) * (1 - (1 - u) * (1 - u)); if (u >= 1) { p.s = p.s1; p.est = 'mareado'; p.tE = 0; if (V) V.aterriza(p); } }
      else if (p.est === 'mareado') { if (p.tE >= T_MAREO) { p.est = 'anda'; p.tE = 0; p.suelta = true; p.v = 0; p.tB = 0; } }
      p.oculto = p.est === 'anda' ? cubierto(p) : null;
    }
    function vigila(h) {
      if (!C.brilla || C.e === 'final') return;
      for (const p of P) {
        if (p.est !== 'anda') { p.mov = 0; continue; }
        if (p.v > VUMB && !p.oculto) { p.mov += h; if (p.mov >= GRACIA) atrapa(p); } else p.mov = 0;
      }
    }
    function atrapa(p) {
      p.est = 'pillado'; p.tE = 0; p.s0 = p.s; p.s1 = Math.max(0, p.s - (2.6 + .14 * p.s)); p.v = 0; p.mov = 0; p.atr++; p.anda = false;
      if (C.e !== 'atrapa') { C.resto = Math.max(.7, C.d - C.t); pon('atrapa', 1.35); } else C.d = Math.max(C.d, C.t + .8);
      if (V) V.atrapa(p);
    }
    function escapa(p) { p.est = 'fuera'; p.tF = t; p.v = 0; if (V) V.escapa(p); remata(p); }
    function remata(g) {
      if (fase !== 'juego') return;
      fase = 'remate'; tRem = 0;
      if (Q && !g) g = Q;   // se acabó el tiempo y nadie salió: gana el cíclope
      if (!g) g = P.reduce((a, b) => pos(b) > pos(a) ? b : a);
      ganador = g;
      orden = P.slice().sort((a, b) => (a === g ? -1 : b === g ? 1 : 0) || (a === Q ? 1 : b === Q ? -1 : 0) || pos(b) - pos(a) || a.atr - b.atr || a.des - b.des).map(p => p.i);
      if (pr) { hecho = true; finOk(orden); return; }
      pon('final', 1e9); V.remate(g, g.est === 'fuera');
    }
    function paso(h) {
      t += h;
      if (fase === 'juego') { gigante(h); if (!ultimo && lider() > L * ULT) { ultimo = true; if (V) V.tramo(); } }
      ovejas(h);
      for (const p of P) jugador(p, h);
      if (fase === 'juego') { vigila(h); if (t >= (Q ? T1 : T_MAX)) remata(null); }
    }

    /* ---------- lo que hacen las personas: teclado y mando (X.ent), dedos y ratón ---------- */
    const dedo = P.map(() => ({ n: 0, raton: false })), dedos = new Map(), oyentes = [], humanos = P.filter(p => p.hum);
    const oye = (ev, f, op) => { window.addEventListener(ev, f, op); oyentes.push(() => window.removeEventListener(ev, f, op)); };
    let botones = [];
    if (humanos.length && !pr && !demo) {
      const fuera = tg => tg && tg.closest && !tg.closest('.cc-bot') && tg.closest('button, .mn-caja, .mn-res, a, input');
      oye('touchstart', e => {
        if (!botones.length && V) botones = V.botones();
        const r = X.dom.getBoundingClientRect();
        for (const tc of e.changedTouches) {
          if (fuera(tc.target)) continue;
          const b = tc.target && tc.target.closest && tc.target.closest('.cc-bot');
          let h = b ? +b.dataset.h : humanos.length > 1 && (tc.clientX - r.left) / r.width > .5 ? 1 : 0; const p = humanos[h]; if (!p) continue;
          dedos.set(tc.identifier, p.i); dedo[p.i].n++;
        }
        if (fase === 'juego' && e.cancelable && e.target && e.target.closest && e.target.closest('.cc-bot')) e.preventDefault();
      }, { passive: false });
      const suelta = e => { for (const tc of e.changedTouches) { const i = dedos.get(tc.identifier); if (i == null) continue; dedos.delete(tc.identifier); dedo[i].n = Math.max(0, dedo[i].n - 1); } };
      oye('touchend', suelta); oye('touchcancel', suelta);
      if (humanos.length === 1) {
        const p = humanos[0];
        oye('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0 || fuera(e.target)) return; dedo[p.i].raton = true; });
        oye('pointerup', e => { if (e.pointerType === 'mouse') dedo[p.i].raton = false; });
        oye('blur', () => { dedo[p.i].raton = false; });
      }
    }
    function botonesDe() {
      for (const p of humanos) {
        const e = X.ent.leer(p.i), q = dedo[p.i];
        p.boton = e.a || e.y < -.5 || q.n > 0 || q.raton;
      }
    }

    function tick(dt) {
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego' || fase === 'remate') {
        if (fase === 'juego') botonesDe(); else for (const p of humanos) p.boton = false;
        acum += dt; let k = 0; while (acum >= PASO && k++ < 12 && !hecho) { paso(PASO); acum -= PASO; }
      } else if (fase === 'intro' || fase === 'cuenta') { botonesDe(); C.t += dt; for (const p of P) p.tE += dt; }
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.9 && !podioYa) {
          podioYa = true;
          if (demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: (i, k) => P[i] === Q ? (ganador === Q ? 'Nadie salió de la cueva' : 'Mandó de regreso ' + P.reduce((a, p) => a + p.atr, 0) + ' veces') : P[i].est === 'fuera' ? 'Escapó en ' + Math.round(P[i].tF) + ' s' : k === 0 ? 'Llegó más lejos' : 'Le faltaron ' + Math.max(1, Math.round(L - pos(P[i]))) + ' m' }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt);
    }

    /* ======================================================================================================
       todo lo que se ve y se oye
       ====================================================================================================== */
    function vista() {
      const K = X.K, ui = X.ui, conDom = !demo, ch = MINI.chispas(esc, 420);
      const d = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), v4 = new T.Vector3(), vC = new T.Vector3(), propios = [], tmp = [];
      let W = 1280, Hh = 720, sem = 20261208, sac = 0, pod = null, tConf = 0, tChis = 0, tGota = 2, nRon = -1, cartelE = null, luzF = 1, tFlu = 0, tLat = 0, tBee = 3, pasoK = 0;
      const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
      const S = !X.son.mudo && !demo ? (() => { const ac = contexto(); return ac ? sintes(ac) : null; })() : null;
      const sn = (f, ...a) => { if (S) try { S[f](S.ahora(), ...a); } catch (e) { /* un nodo de más */ } };
      const despierta = () => { if (AC && AC.state !== 'running' && AC.state !== 'closed') AC.resume().catch(() => {}); };
      if (S) ['pointerdown', 'touchend', 'keydown', 'click'].forEach(ev => oye(ev, despierta, true));

      // piezas de paso: se funden en una sola malla con el color en los vértices
      const pz = (g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix(); return { g, c, m: d.matrix.clone() }; };
      function funde(ps) {
        let nv = 0; const gs = ps.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); g.applyMatrix4(p.m); nv += g.attributes.position.count; return g; });
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), co = new Float32Array(nv * 3); let o = 0;
        ps.forEach((p, u) => {
          const a = gs[u].attributes, k = a.position.count; pos.set(a.position.array, o * 3); nor.set(a.normal.array, o * 3); col.set(p.c);
          for (let i = 0; i < k; i++) { if (p.cf) p.cf(col, a.position.getX(i), a.position.getY(i), a.position.getZ(i)); co[(o + i) * 3] = col.r; co[(o + i) * 3 + 1] = col.g; co[(o + i) * 3 + 2] = col.b; }
          o += k; gs[u].dispose();
        });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(co, 3)); propios.push(g); return g;
      }
      const geo = g => { tmp.push(g); return g; };
      const bola = geo(new T.SphereGeometry(1, 16, 12)), bolita = geo(new T.SphereGeometry(1, 9, 7)), cil = geo(new T.CylinderGeometry(1, 1, 1, 16)), cil8 = geo(new T.CylinderGeometry(1, 1, 1, 8)), cono = geo(new T.ConeGeometry(1, 1, 14)), caja = geo(new T.BoxGeometry(1, 1, 1)), cajaR = geo(KIT.rboxGeo(1, 1, 1, .22, 3));
      const roca = geo(KIT.wobble(new T.SphereGeometry(1, 12, 9), .16, 1.4, 3)); roca.computeVertexNormals();
      const mMate = new T.MeshLambertMaterial({ vertexColors: true }), mPiel = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, envMapIntensity: .35 }), mBrillo = new T.MeshStandardMaterial({ vertexColors: true, roughness: .22, envMapIntensity: .6 });
      const mLuz = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
      propios.push(mMate, mPiel, mBrillo, mLuz);
      const malla = (ps, m, sombra = false) => { const me = new T.Mesh(funde(ps), m); me.castShadow = sombra; return me; };   // (solo el piso recibe sombras: es lo que más cuesta en la gráfica integrada)
      const mezcla = (a, b, k) => '#' + new T.Color(a).lerp(new T.Color(b), k).getHexString();
      const lienzo = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h); const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; propios.push(tx); return tx; };

      /* ---------- luz de cueva: cálida del fuego, fresca de la salida ---------- */
      esc.background = new T.Color('#1d120d'); esc.environment = X.env; esc.fog = new T.Fog('#2a1a12', 46, 120);
      const hemi = new T.HemisphereLight('#ffe7cc', '#6b4a38', 1.15), sol = new T.DirectionalLight('#fff0dc', 1.7);
      sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0005; sol.shadow.normalBias = .04; sol.shadow.autoUpdate = false;
      { const sc = sol.shadow.camera; sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 2; sc.far = 70; }
      esc.add(hemi, sol, sol.target);
      const FUE = { x: GX - 7.4, z: GZ + 5.4 };

      /* ---------- la cueva: un túnel de roca que al fondo se abre en la sala del cíclope ---------- */
      const Z0 = 16, Z1 = GZ - 4.4;                                  // de dónde a dónde llega la cueva
      const RX = z => 10.2 + 4.4 * suave(clamp((-L + 6 - z) / 12, 0, 1)), RY = z => 10 + 10.5 * clamp((8 - z) / (L + 6), 0, 1);   // el techo sube poco a poco: desde el camino siempre se ve la cara del cíclope
      const ROC = ['#a98b6a', '#9b7d5f', '#b39472', '#8e7258'];
      const piedra = (c, x, y, z) => {   // color de la roca según la altura y un ruido: abajo cálida, arriba oscura
        const nz = KIT.noise(x * .17, y * .23, z * .17); c.set(ROC[(Math.floor(y * .55 + nz * 2.2) % 4 + 4) % 4]);
        c.lerp(new T.Color('#4a3428'), clamp((y - 3) / 13, 0, .7)); c.multiplyScalar(.92 + nz * .12);
        if (z < -L + 2) c.lerp(new T.Color('#c98a55'), clamp((-L + 2 - z) / 16, 0, .32));     // la sala del fondo, alumbrada por el fuego
        if (z > 4) c.lerp(new T.Color('#2c1d16'), clamp((z - 4) / 12, 0, .6));                // la boca de atrás se va a lo oscuro
      };
      {
        const NA = 30, pts = [], idx = [], cs = [];
        const zs = []; for (let z = Z0; z > Z1; z -= 1.4) zs.push(z); zs.push(Z1);
        for (const z of zs) for (let a = 0; a <= NA; a++) {
          const th = -.06 + a / NA * (PI + .12), rx = RX(z), ry = RY(z), w = 1 + .1 * KIT.noise(a * .5, z * .19, 3.3) + .05 * KIT.noise(a * 1.7, z * .6, 9.1);
          const x = Math.cos(th) * rx * w, y = Math.sin(th) * ry * w - .4; pts.push(x, y, z + KIT.noise(a * .4, z * .3, 5) * .5); piedra(col, x, y, z); cs.push(col.r, col.g, col.b);
        }
        for (let i = 0; i < zs.length - 1; i++) for (let a = 0; a < NA; a++) { const A = i * (NA + 1) + a, B = A + 1, C2 = A + NA + 1, D = C2 + 1; idx.push(A, C2, B, B, C2, D); }
        // la pared del fondo (con el arco de la salida) y la de atrás de todo
        const tapa = (z0, k, hueco) => {
          const base = pts.length / 3, NU = 26, NV = 14, rx = RX(z0), ry = RY(z0);
          for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) { const uu = -1 + 2 * u / NU, vv = v / NV, x = uu * rx * 1.04, y = vv * ry * Math.sqrt(Math.max(0, 1 - uu * uu)) * 1.04 - .4, b = (1 - uu * uu) * (1 - vv * vv); pts.push(x, y, z0 - k * b * 3 + KIT.noise(x * .3, y * .3, z0) * .6); piedra(col, x, y, z0); cs.push(col.r, col.g, col.b); }
          for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) {
            const A = base + v * (NU + 1) + u, B = A + 1, C2 = A + NU + 1, D = C2 + 1;
            if (hueco) { const cx = (pts[A * 3] + pts[D * 3]) / 2, cy = (pts[A * 3 + 1] + pts[D * 3 + 1]) / 2; if (((cx - XS) / 3.3) ** 2 + (cy / 7.4) ** 2 < 1) continue; }
            if (k > 0) idx.push(A, B, C2, B, D, C2); else idx.push(A, C2, B, B, C2, D);
          }
        };
        tapa(Z1, 1, true); tapa(Z0, -1, false);
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.setIndex(idx); g.computeVertexNormals(); propios.push(g);
        const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); m.renderOrder = 2; propios.push(m.material); esc.add(m);   // la cueva y el piso se dibujan al final de lo opaco: lo de adelante tapa y la gráfica se ahorra pintar dos veces
      }
      // el piso: arena y roca, más claro por donde se camina
      {
        const g = new T.PlaneGeometry(30, Z0 - Z1 + 4, 30, 80).rotateX(-PI / 2); g.translate(0, 0, (Z0 + Z1) / 2); const p = g.attributes.position, cs = [], A = new T.Color('#d7bb8e'), B2 = new T.Color('#b7966c'), Cc = new T.Color('#8f7154');
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i), nz = KIT.noise(x * .21, 1.7, z * .21), nz2 = KIT.noise(x * 1.1, 4.2, z * 1.1);
          col.copy(A).lerp(B2, clamp(.45 + nz * .9, 0, 1)).lerp(Cc, clamp((Math.abs(x) - 6.5) / 4, 0, .75)); col.multiplyScalar(.95 + nz2 * .06);
          if (z > 4) col.lerp(new T.Color('#3b2a1f'), clamp((z - 4) / 12, 0, .55)); if (z < -L + 1) col.lerp(new T.Color('#e2b07a'), clamp((-L + 1 - z) / 10, 0, .25));
          p.setY(i, (Math.abs(x) > 7 ? (Math.abs(x) - 7) * .12 : 0) + nz2 * .03); cs.push(col.r, col.g, col.b);
        }
        g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.computeVertexNormals(); propios.push(g);
        const m = new T.Mesh(g, mMate); m.receiveShadow = true; m.renderOrder = 1; esc.add(m);
      }

      /* ---------- lo de afuera, que se ve por el arco: cielo, mar, arena y una islita ---------- */
      {
        const l = [];
        const cielo = new T.PlaneGeometry(90, 40, 1, 12), cp = cielo.attributes.position, cs = [], a = new T.Color('#7cc8f2'), b2 = new T.Color('#e9f8ff');
        for (let i = 0; i < cp.count; i++) { col.copy(b2).lerp(a, clamp(cp.getY(i) / 20 + .3, 0, 1)); cs.push(col.r, col.g, col.b); }
        cielo.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); cielo.translate(XS + 10, 18, Z1 - 40); propios.push(cielo);
        const mc = new T.Mesh(cielo, mLuz); esc.add(mc);
        l.push(pz(caja, '#2fc4c9', XS + 6, -.2, Z1 - 22, 0, 0, 0, 70, .2, 36), pz(caja, '#7fe0dc', XS + 6, -.12, Z1 - 5.6, 0, 0, 0, 40, .2, 2.4), pz(caja, '#f3dfae', XS, -.1, Z1 - 2.6, 0, 0, 0, 16, .3, 4.2));
        for (const [x, z, s, c] of [[XS + 9, Z1 - 34, 5, '#5e9f58'], [XS + 4, Z1 - 36, 3.4, '#4f8d4b'], [XS - 7, Z1 - 38, 4, '#6aa860']]) l.push(pz(bola, c, x, 0, z, 0, 0, 0, s * 1.6, s * .8, s));
        for (const [x, y, z, s] of [[XS - 2, 9, Z1 - 30, 2.2], [XS + 6, 12, Z1 - 34, 2.6], [XS + 1, 6.6, Z1 - 26, 1.4]]) for (const [dx, dy, k] of [[0, 0, 1], [1.1, -.2, .74], [-1.1, -.15, .7], [.4, .4, .66]]) l.push(pz(bolita, '#ffffff', x + dx * s, y + dy * s, z, 0, 0, 0, k * s * 1.2, k * s * .8, k * s));
        l.push(pz(cono, '#ffffff', XS + 1.6, 1.7, Z1 - 16, 0, 0, 0, 1.1, 2.6, .1), pz(caja, '#a8663c', XS + 1.5, .35, Z1 - 16, 0, 0, 0, 2.4, .5, .7));   // un barquito a lo lejos
        esc.add(new T.Mesh(funde(l), mLuz));
      }
      // el arco de la salida, con sus piedras claras como en el tablero, y la luz que entra
      {
        const l = [];
        for (let i = 0; i < 11; i++) { const a = -PI * .06 + i / 10 * PI * 1.12, x = XS + Math.cos(a) * 3.6, y = Math.sin(a) * 7.7; l.push(pz(cajaR, i % 2 ? '#f1e3c2' : '#dcc79f', x, Math.max(.4, y), Z1 + .3, 0, 0, a - PI / 2, 1.7, 1.25, 1.6)); }
        for (let i = 0; i < 5; i++) { const x = XS - 2 + i; l.push(pz(cono, '#fbf3df', x, 7.6 - Math.abs(x - XS) * .5 - (i % 2) * .2, Z1 + .9, PI, 0, 0, .3, .8 + (i % 2) * .35, .3)); }
        esc.add(malla(l, mMate));
      }
      const tLuz = lienzo(64, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.25, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, w, h); const g2 = c.createLinearGradient(0, 0, w, 0); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(.2, 'rgba(0,0,0,0)'); g2.addColorStop(.8, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g2; c.fillRect(0, 0, w, h); });
      tLuz.colorSpace = T.NoColorSpace;
      // la mancha de sol en el piso: es la meta (su orilla de adelante es la raya)
      const mSol = new T.MeshBasicMaterial({ color: '#ffe9b0', map: tLuz, transparent: true, opacity: .62, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
      const manchaSol = new T.Mesh(new T.PlaneGeometry(15.5, 1, 1, 1).rotateX(-PI / 2), mSol); propios.push(manchaSol.geometry, mSol);
      manchaSol.scale.set(1, 1, 6.4); manchaSol.position.set(.6, .035, -L - 3.2); manchaSol.rotation.y = PI; manchaSol.renderOrder = 2; esc.add(manchaSol);
      const raya = new T.Mesh(new T.PlaneGeometry(12.6, .16).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#fff6d6', transparent: true, opacity: .9, depthWrite: false, toneMapped: false, fog: false })); raya.position.set(0, .04, -L); raya.renderOrder = 3; esc.add(raya); propios.push(raya.geometry, raya.material);
      // el chorro de luz que entra por el arco
      const mRayo = new T.MeshBasicMaterial({ color: '#fff1c4', map: tLuz, transparent: true, opacity: .2, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false }); propios.push(mRayo);
      {
        const pos = [], uv = [], idx = [], base = [[XS - 3, .1], [XS - 2.2, 5.8], [XS, 7.6], [XS + 2.2, 5.8], [XS + 3, .1]];
        base.forEach(([x, y], i) => { pos.push(x, y, Z1 + .3, x * .5 - 1, .02, -L + 2.5 - y * .25); uv.push(i / 4, 1, i / 4, 0); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); propios.push(g);
        const m = new T.Mesh(g, mRayo); m.renderOrder = 4; esc.add(m);
      }

      /* ---------- adornos: rocas, estalactitas, el corral, la quesera, el fuego, letreros ---------- */
      const llamas = []; let resplandor = null;
      {
        const l = [], b = [];
        sem = 31;
        // rocas al pie de las paredes (tapan la unión con el piso)
        for (let z = Z0 - 1; z > Z1 + 1; z -= rr(1.6, 2.6)) for (const s of [-1, 1]) { const rx = RX(z) * .96 - rr(0, .8), r = rr(.9, 1.9); l.push({ g: roca, c: ROC[Math.floor(rr(0, 4))], m: pz(roca, '', s * rx, r * .25, z, rr(0, 3), rr(0, 3), 0, r * 1.2, r * .8, r).m, cf: (c, x, y, zz) => piedra(c, x, y * .4, zz) }); }
        // estalactitas
        // (en el túnel, solo a los lados, para que no tapen la vista; en la sala, lejos de la cara del cíclope)
        for (let i = 0; i < 44; i++) { const z = rr(Z1 + 2, Z0 - 4), sala = z < -L + 4, x = sala ? (rnd() < .6 ? rr(2.2, .8 * RX(z)) : rr(-.85 * RX(z), GX - 5.5)) : (rnd() < .5 ? -1 : 1) * rr(.55, .86) * RX(z), y = RY(z) * Math.sqrt(Math.max(0, 1 - (x / RX(z)) ** 2)) - .9, h = sala ? rr(1.4, 3.2) : rr(.7, 1.7); l.push({ g: cono, c: '#8c7058', m: pz(cono, '', x, y - h / 2 + .4, z, PI, 0, 0, rr(.28, .5), h, rr(.28, .5)).m, cf: (c, xx, yy, zz) => { c.set('#9b7f63').lerp(new T.Color('#cdb08a'), clamp((y - yy) / h, 0, 1) * .7); } }); }
        // piedritas y paja en el camino
        for (let i = 0; i < 70; i++) { const z = rr(-L + 1, 6), x = rr(-7, 7); if (Math.abs(x) < 5.6 && rnd() < .5) continue; l.push(pz(roca, mezcla('#a68a6b', '#d2b78f', rnd()), x, .05, z, 0, rr(0, 3), 0, rr(.12, .35), rr(.08, .2), rr(.12, .35))); }
        for (let i = 0; i < 60; i++) { const z = rr(-L - 3, 8), x = rr(-8, 8); l.push(pz(caja, rnd() < .5 ? '#e8c96a' : '#d4ad4e', x, .03, z, 0, rr(0, PI), 0, .05, .03, rr(.4, .9))); }
        // el corral de las ovejas (pared izquierda) con su paja
        const zc0 = -12, zc1 = -22, xc = -8.1;
        for (let z = zc0; z >= zc1; z -= 1.67) l.push(pz(cil8, '#8a5a35', xc, .75, z, 0, 0, 0, .13, 1.5, .13), pz(bolita, '#7a4c2c', xc, 1.52, z, 0, 0, 0, .15));
        for (const y of [.55, 1.15]) l.push(pz(cajaR, '#a8703f', xc, y, (zc0 + zc1) / 2, 0, 0, 0, .12, .16, zc0 - zc1 + .3));
        l.push(pz(bola, '#e3c165', -9.2, .2, -15, 0, .3, 0, 1.6, .5, 2.4), pz(bola, '#d6b257', -9.4, .3, -19.5, 0, -.2, 0, 1.3, .6, 1.8));
        // la quesera (pared derecha): repisas de madera con quesos
        const xq = 8.9, zq = -26;
        for (const dz of [-2.2, 2.2]) l.push(pz(cajaR, '#7a4c2c', xq, 1.6, zq + dz, 0, 0, 0, .25, 3.2, .25));
        for (const y of [.6, 1.6, 2.6]) { l.push(pz(cajaR, '#a8703f', xq, y, zq, 0, 0, 0, 1.2, .14, 4.8)); for (let k = 0; k < 4; k++) if (rnd() < .85) { const r = rr(.42, .55); b.push(pz(cil, '#ffd35a', xq - .05, y + .07 + r * .3, zq - 1.7 + k * 1.15, 0, 0, 0, r, r * .6, r)); b.push(pz(cil, '#fff0a8', xq - .05, y + .075 + r * .6, zq - 1.7 + k * 1.15, 0, 0, 0, r * .86, .012, r * .86)); } }
        // ánforas y una cubeta de leche
        for (const [x, z, s] of [[-8.6, -6.5, 1], [-8.2, -7.6, .8], [8.3, -9, .9], [8.7, -33, 1.1], [-9.4, -32.5, .9]]) { l.push(pz(bola, '#d9773f', x, .9 * s, z, 0, 0, 0, .55 * s, .85 * s, .55 * s), pz(cil, '#c4622f', x, 1.75 * s, z, 0, 0, 0, .22 * s, .35 * s, .22 * s), pz(cil, '#241a22', x, 1.13 * s, z, 0, 0, 0, .56 * s, .06, .56 * s)); }
        l.push(pz(cil, '#b08a5c', 7.7, .45, -4.2, 0, 0, 0, .55, .9, .55), pz(cil, '#fffaf0', 7.7, .9, -4.2, 0, 0, 0, .48, .02, .48));
        // el fuego: piedras en rueda, leños y un caldero en su tripié
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; l.push(pz(roca, '#8e8378', FUE.x + Math.cos(a) * 1.75, .25, FUE.z + Math.sin(a) * 1.75, 0, a, 0, .55, .4, .5)); }
        for (const a of [.3, 1.9, 3.6]) l.push(pz(cil, '#6b4226', FUE.x + Math.cos(a) * .4, .3, FUE.z + Math.sin(a) * .4, PI / 2 - .25, a, 0, .2, 2.2, .2));
        for (const a of [0, 2.1, 4.2]) l.push(pz(cil8, '#3a3240', FUE.x + Math.cos(a) * 1.3, 1.9, FUE.z + Math.sin(a) * 1.3, Math.sin(a) * .35, 0, -Math.cos(a) * .35, .08, 4, .08));
        b.push(pz(bola, '#2f2a33', FUE.x, 2.7, FUE.z, 0, 0, 0, 1.05, .85, 1.05), pz(cil, '#e9e2c9', FUE.x, 3.25, FUE.z, 0, 0, 0, .92, .05, .92), pz(cil, '#2f2a33', FUE.x, 3.3, FUE.z, 0, 0, 0, 1, .12, 1));
        // el garrote del cíclope, recargado en la pared
        { const gc = geo(new T.CylinderGeometry(1, .55, 1, 12)); l.push(pz(gc, '#8b5a33', GX - 7.3, 3.5, GZ + .4, .08, 0, .26, .7, 7.4, .7), pz(bola, '#7a4c2c', GX - 8.24, 7.1, GZ + .7, .08, 0, .26, .82, .7, .82)); for (let i = 0; i < 6; i++) { const yy = 1.6 + i * 1.05, a = i * 2.2; l.push(pz(bola, i % 2 ? '#6e4426' : '#9a6a3e', GX - 7.3 - (yy - 3.5) * .27 + Math.cos(a) * .55, yy, GZ + .4 + Math.sin(a) * .55, 0, a, 0, .26, .32, .22)); } }
        // su cama de paja y su tazón
        l.push(pz(bola, '#e2c063', GX, .1, GZ - .4, 0, 0, 0, 6.2, .9, 4.4), pz(bola, '#d6b257', GX - 2.5, .3, GZ + 1.6, 0, .4, 0, 2.2, .7, 1.4));
        l.push(pz(cil, '#a8703f', GX + 5.6, .5, GZ + 4.6, 0, 0, 0, 1.2, 1, 1.2), pz(cil, '#fffaf0', GX + 5.6, .98, GZ + 4.6, 0, 0, 0, 1.08, .03, 1.08));
        esc.add(malla(l, mMate, false), malla(b, mBrillo, false));
        // antorchas en las paredes del túnel (llamas que titilan, sin luz propia)
        const ll = [], tor = [];
        for (const [x, z] of [[-9.2, -3], [9.2, -14], [-9.6, -27], [9.4, -36]]) {
          const s = Math.sign(x); tor.push(pz(cil8, '#6b4226', x - s * .25, 3.2, z, 0, 0, s * .35, .12, 1.4, .12), pz(cil, '#c98f3c', x - s * .5, 3.95, z, 0, 0, 0, .25, .3, .25));
          ll.push(pz(bolita, '#ff9f2e', x - s * .5, 4.25, z, 0, 0, 0, .26, .3, .26), pz(cono, '#ffe9a8', x - s * .5, 4.55, z, 0, 0, 0, .17, .6, .17));
        }
        esc.add(malla(tor, mMate));
        const mLl = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); propios.push(mLl);
        const lt = new T.Mesh(funde(ll), mLl); esc.add(lt); llamas.push(lt);
        // las llamas del fuego grande (se encogen cuando el cíclope despierta)
        const lf = [pz(bolita, '#ff7a1e', 0, .55, 0, 0, 0, 0, .9, .8, .9), pz(cono, '#ffb43a', 0, 1.5, 0, 0, 0, 0, .75, 2.1, .75), pz(cono, '#ffe9a8', .1, 1.4, .1, 0, 0, 0, .4, 1.5, .4), pz(cono, '#ff9a2e', -.45, 1.1, .2, 0, 0, .35, .38, 1.3, .38), pz(cono, '#ff9a2e', .45, 1.05, -.2, 0, 0, -.4, .34, 1.2, .34)];
        const fg = new T.Mesh(funde(lf), mLl); fg.position.set(FUE.x, .3, FUE.z); esc.add(fg); llamas.push(fg);
        // el resplandor del fuego (en lugar de una luz, que en la gráfica integrada cuesta mucho)
        const tRes = lienzo(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,190,90,1)'); g.addColorStop(.35, 'rgba(255,130,40,.45)'); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
        resplandor = new T.Sprite(new T.SpriteMaterial({ map: tRes, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); propios.push(resplandor.material); resplandor.position.set(FUE.x, 2, FUE.z + .5); resplandor.renderOrder = 4; esc.add(resplandor);
      }
      // letreros pintados a mano
      const tabla = (w, h, txt, sub) => lienzo(w, h, (c, ww, hh) => {
        c.fillStyle = '#b57a41'; c.beginPath(); c.roundRect ? c.roundRect(4, 4, ww - 8, hh - 8, 22) : c.rect(4, 4, ww - 8, hh - 8); c.fill(); c.fillStyle = '#fff2c4'; c.beginPath(); c.roundRect ? c.roundRect(16, 16, ww - 32, hh - 32, 14) : c.rect(16, 16, ww - 32, hh - 32); c.fill();
        c.fillStyle = '#5a3418'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${sub ? hh * .36 : hh * .42}px Fredoka, "Arial Rounded MT Bold", sans-serif`; c.fillText(txt, ww / 2, sub ? hh * .4 : hh * .53);
        if (sub) { c.font = `600 ${hh * .2}px Fredoka, "Arial Rounded MT Bold", sans-serif`; c.fillText(sub, ww / 2, hh * .73); }
      });
      const letrero = (tx, w, h, x, y, z, ry, poste) => {
        const g = new T.Group(), m = new T.MeshLambertMaterial({ map: tx }); propios.push(m);
        const p = new T.Mesh(new T.PlaneGeometry(w, h), m); propios.push(p.geometry); p.position.y = y; g.add(p);
        const tras = new T.Mesh(new T.BoxGeometry(w, h, .08), new T.MeshLambertMaterial({ color: '#8a5a35' })); propios.push(tras.geometry, tras.material); tras.position.set(0, y, -.05); g.add(tras);
        if (poste) { const q = new T.Mesh(new T.CylinderGeometry(.08, .1, y, 8), tras.material); propios.push(q.geometry); q.position.y = y / 2 - h / 2 + .02; q.position.z = -.12; g.add(q); }
        g.position.set(x, 0, z); g.rotation.y = ry; g.traverse(o => { o.castShadow = true; o.receiveShadow = true; }); esc.add(g); return g;
      };
      letrero(tabla(256, 160, '¡Shhh!', 'Polifemo duerme'), 1.9, 1.2, -6.4, 1.6, -1.5, .45, true);
      letrero(tabla(320, 110, 'NO MOLESTAR'), 2.9, 1, GX + 4.6, 2.4, GZ + 5.2, -.2, true);

      /* ---------- el cíclope: un gigante griego de juguete (piel tostada, un solo ojo grande, cejota, narizota, pelo y barba
         oscuros y alborotados, túnica de piel de oveja con cinturón, manos grandes), sentado y dormido ---------- */
      const piel = '#eaa77c', piel2 = '#d98d63', piel3 = '#f4c39c', rubor = '#ec7d66', pelo = '#3d2618', pelo2 = '#563622', lana = '#f3ead6', lana2 = '#e2d3b3', cuero = '#7a4a2a', cuero2 = '#5a3420', oro = '#e2ac3f';
      const toro = geo(new T.TorusGeometry(1, .12, 8, 28)), CY = 4.05, CZ = .3, CEJA = 1.2;   // dónde va la cabeza sobre el cuerpo, y la ceja
      const G = { raiz: new T.Group(), torso: new T.Group(), cab: new T.Group() };
      G.raiz.position.set(GX, 0, GZ); G.raiz.scale.setScalar(GS); esc.add(G.raiz);
      // un mechón: bolita con la punta hacia afuera (pelo, barba, lana)
      const mecha = (l, c, x, y, z, s, sy = s, sz = s, rx = 0, ry = 0, rz = 0) => l.push(pz(bolita, c, x, y, z, rx, ry, rz, s, sy, sz));
      {
        // el faldón de cuero con la orilla deshilachada, las piernas y los pies descalzos (las plantas miran a la cueva)
        const l = [pz(bola, cuero, 0, .95, 0, 0, 0, 0, 2.2, 1.02, 1.9)];
        for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; l.push(pz(cono, i % 2 ? cuero : cuero2, Math.sin(a) * 1.95, .32, Math.cos(a) * 1.66, PI + Math.cos(a) * .25, 0, -Math.sin(a) * .25, .36, .62, .3)); }
        for (const s of [1, -1]) {
          l.push(pz(bola, piel, s * 1.15, .78, 1.2, 0, 0, 0, .86, .74, 1.32), pz(bola, piel2, s * 1.32, .98, 2.42, -.2, s * .15, 0, .7, .9, .52), pz(bola, piel3, s * 1.32, .92, 2.84, -.2, s * .15, 0, .48, .64, .1));
          for (let k = 0; k < 4; k++) l.push(pz(bola, piel2, s * 1.32 + (k - 1.5) * .24, 1.74 - Math.abs(k - 1.5) * .07 - (k === (s > 0 ? 0 : 3) ? -.06 : 0), 2.56, 0, 0, 0, k === (s > 0 ? 0 : 3) ? .2 : .16, k === (s > 0 ? 0 : 3) ? .2 : .17, .16));
        }
        G.raiz.add(malla(l, mPiel, true));
      }
      G.torso.position.set(0, 1.1, -.15); G.raiz.add(G.torso);
      {
        // la panza (piel), la túnica de lana que la cubre y una tira de lana sobre un hombro; el cinturón con su hebilla
        const l = [pz(bola, piel, 0, 1.25, 0, 0, 0, 0, 2.05, 2.15, 1.7)];
        const gTun = geo(new T.SphereGeometry(1, 28, 16, 0, TAU, PI * .4, PI * .6));
        const TT = .3; l.push(pz(gTun, lana, 0, 1.25, 0, 0, 0, TT, 2.13, 2.22, 1.78));
        for (const s of [1, -1]) l.push(pz(bola, piel, s * 1.5, 2.45, -.05, 0, 0, 0, .68, .62, .68));
        // la tira sobre el hombro izquierdo (el de la derecha de la pantalla): un rollo de lana que baja al pecho
        for (let k = 0; k < 7; k++) { const u = k / 6; mecha(l, k % 2 ? lana : lana2, 1.62 - u * 1.25, 3.05 - u * 1.3, -.1 + u * 1.55, .48 - u * .06); }
        // la orilla de arriba de la túnica, esponjosa
        const yT = 1.25 + 2.22 * Math.cos(PI * .4), fT = Math.sin(PI * .4);
        for (let k = 0; k <= 24; k++) { const a = -PI * .66 + k / 24 * PI * 1.32, x0 = Math.sin(a) * 2.13 * fT * 1.01, y0 = yT - 1.25 + (k % 2) * .09 - .04, c = Math.cos(TT), sn2 = Math.sin(TT); mecha(l, k % 3 ? lana : lana2, x0 * c - y0 * sn2, 1.25 + x0 * sn2 + y0 * c, Math.cos(a) * 1.78 * fT * 1.01, .2 + (k % 3) * .04, .17 + (k % 2) * .04, .16, 0, 0, TT); }
        // grumos de lana por toda la túnica (de frente, que es lo que se ve)
        sem = 77; for (let k = 0; k < 22; k++) { const a = rr(-1.2, 1.2), b = rr(.56, .9) * PI, x = Math.sin(b) * Math.sin(a), y = Math.cos(b), z = Math.sin(b) * Math.cos(a); l.push(pz(bolita, rnd() < .6 ? lana : lana2, x * 2.12, 1.25 + y * 2.21, z * 1.77, -(b - PI / 2), a, 0, rr(.2, .28), rr(.14, .2), .06)); }
        l.push(pz(toro, cuero2, 0, .55, 0, PI / 2, 0, 0, 2.06, 1.73, 1.7), pz(cajaR, oro, 0, .55, 1.72, -.15, 0, 0, .56, .44, .14), pz(cajaR, cuero2, 0, .55, 1.79, -.15, 0, 0, .3, .2, .06));
        G.torso.add(malla(l, mPiel, true));
      }
      G.cab.position.set(0, CY, CZ); G.torso.add(G.cab);
      const cara = {};
      {
        // la cabeza: piel, el pelo alborotado (arriba y atrás), la cejota, las patillas y la barba que le cae sobre la panza, el bigote y los cachetes colorados
        const l = [pz(bola, piel, 0, .08, 0, 0, 0, 0, 1.62, 1.92, 1.5), pz(bola, pelo, 0, .8, -.35, 0, 0, 0, 1.72, 1.48, 1.45)];
        sem = 91;
        // el pelo: mechones por la orilla de la frente, arriba y atrás
        for (let k = 0; k < 17; k++) { const a = -PI * .56 + k / 16 * PI * 1.12, x = Math.sin(a) * 1.42, z = Math.cos(a) * .72 - .06; mecha(l, k % 2 ? pelo : pelo2, x, 1.8 - Math.abs(Math.sin(a)) * .55 + rr(-.04, .06), z, rr(.34, .42), rr(.28, .36), rr(.32, .4), 0, 0, -Math.sin(a) * .5); }
        for (const [x, y, z, s] of [[-.5, 2.12, .3, .44], [.12, 2.2, .28, .48], [.7, 2.1, .25, .42], [0, 2.38, -.3, .52], [-.75, 2.3, -.45, .5], [.8, 2.28, -.5, .5], [-1.32, 1.72, -.25, .46], [1.34, 1.7, -.3, .46]]) mecha(l, pelo2, x, y, z, s, s * .85, s);
        for (let k = 0; k < 12; k++) { const a = rr(0, TAU); mecha(l, k % 2 ? pelo : pelo2, Math.sin(a) * 1.5, rr(-.3, 1.8), -Math.abs(Math.cos(a)) * 1.2 - .3, rr(.42, .58)); }
        // la barba: una masa oscura por la quijada y mechones encima, alborotados; los de abajo se apoyan en la panza
        l.push(pz(bola, pelo, 0, -1.42, .5, 0, 0, 0, 1.36, 1.0, .86));
        const panza = (x, y) => { const yt = y + CY - 1.25, q = 1 - (yt / 2.22) ** 2 - (x / 2.13) ** 2; return q > 0 ? 1.78 * Math.sqrt(q) - CZ : -9; };
        const cara0 = (x, y) => { const q = 1 - (x / 1.62) ** 2 - ((y - .08) / 1.92) ** 2; return q > 0 ? 1.5 * Math.sqrt(q) : 0; };
        for (let j = 0; j < 6; j++) {
          const yj = -.35 - j * .4, w = [1.52, 1.5, 1.38, 1.18, .88, .5][j], nk = [7, 8, 9, 8, 6, 3][j];
          for (let k = 0; k < nk; k++) {
            const u = k / (nk - 1) * 2 - 1, x = u * w, y = yj - (1 - u * u) * (j < 3 ? .42 : .22) + rr(-.05, .05);
            if (j < 2 && Math.abs(u) < (j ? .6 : .72)) continue;                            // ahí van la nariz, el bigote y la boca
            if (j === 2 && Math.abs(u) < .42) continue;
            const s = rr(.27, .35), z = Math.max(cara0(x, y) - .05, panza(x, y) + s * .45, .55);
            mecha(l, (j + k) % 3 ? pelo : pelo2, x, y, z, s, s * 1.3, s * .9, rr(-.25, .1), 0, -u * .4 + rr(-.15, .15));
          }
        }
        for (const s of [1, -1]) {
          l.push(pz(bola, rubor, s * .86, -.36, 1.2, 0, s * .5, 0, .3, .19, .1));
          mecha(l, pelo, s * .3, -.98, 1.5, .32, .14, .17, 0, s * .2, s * .38); mecha(l, pelo2, s * .62, -1.1, 1.38, .26, .12, .15, 0, s * .4, s * .7);
        }
        G.cab.add(malla(l, mPiel, true));
        // las orejas (redondas, como de persona; se mueven solas)
        cara.orejas = [1, -1].map(s => { const g = new T.Group(); g.position.set(s * 1.56, .15, .05); g.add(new T.Mesh(funde([pz(bola, piel, s * .1, 0, 0, 0, s * .3, 0, .22, .42, .32), pz(bola, piel2, s * .2, 0, .05, 0, s * .3, 0, .08, .26, .18)]), mPiel)); G.cab.add(g); return g; });
        // la cejota: una sola, gruesa y peluda, de lado a lado sobre el ojo (dos mitades que giran desde el centro: así se enoja o se relaja)
        cara.cejas = [1, -1].map(s => {
          const g = new T.Group(); g.name = 'ceja'; g.position.set(0, CEJA, 1.42); g.userData.s = s; G.cab.add(g); const c = [];
          for (let k = 0; k < 5; k++) { const u = k / 4; mecha(c, k % 2 ? pelo : pelo2, s * (.05 + u * .92), -u * u * .16, -u * u * .58, .33 - u * .07, .22 - u * .04, .25, 0, 0, -s * u * .35); }
          g.add(new T.Mesh(funde(c), mPiel)); return g;
        });
        // la narizota de papa, colorada en la punta, con sus hoyos (se infla) y la burbuja del ronquido
        cara.nariz = new T.Group(); cara.nariz.position.set(0, -.62, 1.42); G.cab.add(cara.nariz);
        cara.nariz.add(new T.Mesh(funde([pz(bola, piel2, 0, .28, -.16, 0, 0, 0, .2, .3, .2), pz(bola, mezcla(piel2, rubor, .35), 0, 0, 0, 0, 0, 0, .46, .38, .4), pz(bola, mezcla(piel, '#fff3e0', .4), -.13, .11, .31, 0, 0, 0, .1, .07, .05), pz(bola, '#5a2a22', .15, -.21, .21, 0, 0, 0, .085, .06, .06), pz(bola, '#5a2a22', -.15, -.21, .21, 0, 0, 0, .085, .06, .06)]), mPiel));
        // la boca, dentro de la barba: labios, hueco, lengua y una fila de dientes de arriba (se abre al roncar y al gritar)
        cara.boca = new T.Group(); cara.boca.position.set(0, -1.5, 1.5); G.cab.add(cara.boca);
        cara.hueco = new T.Mesh(funde([pz(bola, '#c46a52', 0, 0, -.05, 0, 0, 0, .62, .4, .2), pz(bola, '#4a1620', 0, 0, 0, 0, 0, 0, .54, .32, .2), pz(bola, '#e0707a', 0, -.16, .07, 0, 0, 0, .34, .13, .13)]), mPiel); cara.boca.add(cara.hueco);
        cara.dientes = new T.Mesh(funde([pz(cajaR, '#fffaf0', 0, 0, 0, 0, 0, 0, .54, .12, .1)]), mPiel); cara.dientes.position.z = .12; cara.boca.add(cara.dientes);
        // el ojo: blanco, iris café (que se prende), pupila y brillo; con párpado de arriba que sube y baja y uno fijo abajo
        cara.ojo = new T.Group(); cara.ojo.position.set(0, .36, .8); cara.ojo.scale.setScalar(.96); G.cab.add(cara.ojo);
        const mBl = new T.MeshStandardMaterial({ color: '#fffdf6', roughness: .2, envMapIntensity: .5 }); propios.push(mBl);
        cara.blanco = new T.Mesh(bola, mBl); cara.blanco.scale.setScalar(.82); cara.ojo.add(cara.blanco);
        cara.mIris = new T.MeshStandardMaterial({ color: '#9a6232', emissive: '#ff2a08', emissiveIntensity: 0, roughness: .3 }); propios.push(cara.mIris);
        cara.iris = new T.Group(); cara.ojo.add(cara.iris);
        const ir = new T.Mesh(bola, cara.mIris); ir.scale.set(.42, .42, .12); ir.position.z = .74; cara.iris.add(ir);
        const mPu = new T.MeshBasicMaterial({ color: '#150f1c' }); propios.push(mPu);
        cara.pupila = new T.Mesh(bola, mPu); cara.pupila.scale.set(.2, .22, .06); cara.pupila.position.z = .83; cara.iris.add(cara.pupila);
        const mBr = new T.MeshBasicMaterial({ color: '#ffffff' }); propios.push(mBr);
        const br = new T.Mesh(bolita, mBr); br.scale.setScalar(.085); br.position.set(.15, .17, .86); cara.iris.add(br);
        const gPa = new T.SphereGeometry(.97, 28, 14, 0, TAU, 0, PI * .6), gPb = new T.SphereGeometry(.94, 28, 8, 0, TAU, PI * .66, PI * .34); propios.push(gPa, gPb);
        const pinta = (g, c) => { const cc = new T.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = cc.r; a[i + 1] = cc.g; a[i + 2] = cc.b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); };
        pinta(gPa, mezcla(piel, piel2, .7)); pinta(gPb, mezcla(piel, piel3, .5));
        { const nn = gPb.attributes.normal, v = new T.Vector3(); for (let i = 0; i < nn.count; i++) { v.fromBufferAttribute(nn, i); v.y = v.y * .25 + .55; v.z = Math.max(v.z, 0) + .5; v.normalize(); nn.setXYZ(i, v.x, v.y, v.z); } }
        cara.parpado = new T.Group(); cara.ojo.add(cara.parpado); cara.parpado.add(new T.Mesh(gPa, mPiel)); cara.ojo.add(new T.Mesh(gPb, mPiel));
        // la orilla del párpado: una raya oscura con pestañas cortas (con el ojo cerrado se ve como un ojo que duerme)
        const gRaya = geo(new T.TorusGeometry(.94, .075, 6, 30, PI * .84).rotateZ(PI * .08).rotateX(PI / 2).translate(0, -.29, 0)), pe = [pz(gRaya, '#3a2016')];
        for (const k of [-2, 0, 2]) { const ph = PI / 2 + k * .3, th = PI * .6, r = .97, x = -r * Math.cos(ph) * Math.sin(th), y = r * Math.cos(th), z = r * Math.sin(ph) * Math.sin(th); pe.push(pz(cono, '#3a2016', x * 1.02, y - .1, z + .06, .7 + PI, 0, -x * .9, .06, .24, .06)); }
        cara.parpado.add(new T.Mesh(funde(pe), mPiel));
      }
      // la burbuja del ronquido
      const mBur = new T.MeshStandardMaterial({ color: '#cfeeff', transparent: true, opacity: .5, roughness: .05, envMapIntensity: 1.4, depthWrite: false }); propios.push(mBur);
      const burbuja = new T.Mesh(bola, mBur); burbuja.renderOrder = 5; G.cab.add(burbuja); burbuja.visible = false;
      // los brazos: cuelgan de los hombros; manos grandes con dedos y una muñequera de cuero
      cara.brazos = [1, -1].map(s => {
        const g = new T.Group(); g.position.set(s * 1.85, 2.45, -.05); G.torso.add(g);
        const l = [pz(bola, piel, 0, -1.3, 0, 0, 0, 0, .62, 1.5, .62), pz(toro, cuero2, 0, -2.3, .02, PI / 2, 0, 0, .5, .5, 1.3), pz(bola, piel, 0, -2.88, .12, 0, 0, 0, .8, .7, .74), pz(bola, piel, s * -.5, -2.62, .58, 0, 0, s * .5, .26, .36, .26)];
        for (let k = 0; k < 4; k++) l.push(pz(bola, k % 2 ? piel : piel2, s * (.36 - k * .24), -3.36 + Math.abs(k - 1.5) * .07, .32, -.55, 0, 0, .14, .4, .17));
        g.add(new T.Mesh(funde(l), mPiel)); g.children[0].castShadow = true; g.userData.s = s; return g;
      });
      G.raiz.traverse(o => { if (o.isMesh) o.castShadow = false; });   // su sombra cae detrás de él, donde no se ve: no se dibuja
      G.raiz.updateMatrixWorld(true);
      const OJO = new T.Vector3(); cara.ojo.getWorldPosition(OJO);
      // las zetas del ronquido
      const tZ = lienzo(128, 128, (c, w, h) => { c.font = '700 104px Fredoka, "Arial Rounded MT Bold", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 14; c.strokeStyle = '#ffffff'; c.lineJoin = 'round'; c.strokeText('Z', w / 2, h / 2 + 6); c.fillStyle = '#2b4c8c'; c.fillText('Z', w / 2, h / 2 + 6); });
      const zetas = [0, 1, 2].map(k => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tZ, transparent: true, depthWrite: false, fog: false, toneMapped: false })); propios.push(m.geometry, m.material); m.renderOrder = 6; m.visible = false; esc.add(m); return { m, u: k / 3 }; });
      // el brillo del ojo cuando ve
      const tBri = lienzo(128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(.25, 'rgba(255,120,40,.8)'); g.addColorStop(.6, 'rgba(255,40,10,.25)'); g.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
      const brillo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tBri, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); propios.push(brillo.geometry, brillo.material); brillo.renderOrder = 7; esc.add(brillo);
      // la luz del ojo en el piso: toda la cueva se pone roja, menos la sombra de las ovejas (ahí no te ve)
      const uLuz = { uK: { value: 0 }, uO: { value: Array.from({ length: 4 }, () => new T.Vector3(0, 0, -99)) }, uM: { value: new T.Vector2(0, -20) }, uT: { value: 0 } };
      const mPiso = new T.ShaderMaterial({
        uniforms: uLuz, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
        vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float uK, uT; uniform vec3 uO[4]; uniform vec2 uM; varying vec2 vP;
          void main(){
            float sh = 0.;
            for (int k = 0; k < 4; k++) { vec2 d = vP - uO[k].xy; float a = smoothstep(${ANCHO.toFixed(2)} + .1, ${ANCHO.toFixed(2)} - .06, abs(d.x)) * smoothstep(.05, .35, d.y) * smoothstep(${SOMBRA.toFixed(2)} + .15, ${SOMBRA.toFixed(2)} - .2, d.y); sh = max(sh, a * uO[k].z); }
            float lejos = clamp(1. - (vP.y - ${(-L - 4).toFixed(1)}) / ${(L + 12).toFixed(1)}, .35, 1.), orilla = smoothstep(7.6, 5.8, abs(vP.x));
            float foco = smoothstep(4.2, 0., distance(vP, uM)) * (.75 + .25 * sin(uT * 9.));
            vec3 c = vec3(1., .2, .07) * uK * (lejos * .55 + foco * .5) * orilla * (1. - sh);
            gl_FragColor = vec4(c, 1.);
          }`
      }); propios.push(mPiso);
      const pisoLuz = new T.Mesh(new T.PlaneGeometry(16, L + 12, 1, 1).rotateX(-PI / 2), mPiso); pisoLuz.position.set(0, .05, -L / 2 - 3); pisoLuz.renderOrder = 3; pisoLuz.frustumCulled = false; esc.add(pisoLuz); propios.push(pisoLuz.geometry);
      // la sombra de cada oveja, siempre visible (más oscura con el ojo abierto): ahí se esconde uno
      const tSom = lienzo(64, 128, (c, w, h) => { c.clearRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(30,14,8,.95)'); g.addColorStop(.8, 'rgba(30,14,8,.8)'); g.addColorStop(1, 'rgba(30,14,8,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(w * .18, 0); c.lineTo(w * .82, 0); c.lineTo(w * .95, h); c.lineTo(w * .05, h); c.closePath(); c.fill(); });
      const gSom = new T.PlaneGeometry(ANCHO * 2.15, SOMBRA - .2).rotateX(-PI / 2); propios.push(gSom);

      /* ---------- las ovejas ---------- */
      const OV = O.map(o => {
        const g = new T.Group(), cuerpo = new T.Group(), cabeza = new T.Group(), S2 = 1.32;
        const lc = [pz(bola, '#ffffff', 0, .8, 0, 0, 0, 0, .58, .52, .74), pz(bolita, '#fbf7ee', .22, 1.08, -.25, 0, 0, 0, .38), pz(bolita, '#fbf7ee', -.24, 1.05, .18, 0, 0, 0, .36), pz(bolita, '#ffffff', .05, 1.15, .05, 0, 0, 0, .4), pz(bolita, '#f6f1e6', 0, .82, -.66, 0, 0, 0, .3)];
        for (const sx of [1, -1]) lc.push(pz(cajaR, '#3b3340', sx * .28, .24, .4, 0, 0, 0, .14, .48, .14), pz(cajaR, '#3b3340', sx * .28, .24, -.4, 0, 0, 0, .14, .48, .14));
        cuerpo.add(new T.Mesh(funde(lc), mBrillo));
        const lh = [pz(bola, '#3b3340', 0, 0, .1, 0, 0, 0, .26, .29, .33), pz(bolita, '#ffffff', 0, .24, -.04, 0, 0, 0, .21)];
        for (const sx of [1, -1]) lh.push(pz(bolita, '#ffffff', sx * .13, .07, .36, 0, 0, 0, .06), pz(bolita, '#111111', sx * .13, .07, .41, 0, 0, 0, .03), pz(bola, '#3b3340', sx * .3, .1, -.06, 0, 0, sx * .5, .17, .07, .09));
        cabeza.add(new T.Mesh(funde(lh), mBrillo)); cabeza.position.set(0, .95, .7); cuerpo.add(cabeza);
        g.add(cuerpo); g.scale.setScalar(S2); esc.add(g); g.traverse(m => { if (m.isMesh) m.castShadow = true; });
        const som = new T.Mesh(gSom, new T.MeshBasicMaterial({ map: tSom, transparent: true, opacity: .2, depthWrite: false, fog: false })); propios.push(som.material); som.renderOrder = 2; esc.add(som);
        return { g, cuerpo, cabeza, som, ty: 0, vy: 0, sac: 0, bal: 0 };
      });

      /* ---------- jugadores ---------- */
      const FS = 1.18, gAro = new T.RingGeometry(.46, .66, 36).rotateX(-PI / 2), gRay = new T.CylinderGeometry(.55, 1.15, 7, 20, 1, true).translate(0, 3.5, 0); propios.push(gAro, gRay);
      // el foco rojo que cae sobre quien pilló: más fuerte abajo, se borra hacia arriba
      const tFoco = lienzo(4, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }); tFoco.colorSpace = T.NoColorSpace;
      const gEst = (() => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, r = i % 2 ? .07 : .17; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }).translate(0, 0, -.025); })(); propios.push(gEst);
      const mEst = new T.MeshBasicMaterial({ color: '#ffe14a' }); propios.push(mEst);
      const PV = P.map(p => {
        const g = new T.Group(), giro = new T.Group(), porta = new T.Group(), eje = new T.Group(), fig = X.figura(p.j), F = fig.fig || {}, alto = (fig.H || 1.8) * FS;
        fig.scale.setScalar(FS); eje.position.y = alto / 2; fig.position.y = -alto / 2; eje.add(fig); porta.add(eje); giro.add(porta); g.add(giro); giro.rotation.y = PI; g.position.set(p.x, 0, 0); esc.add(g);   // eje: para dar vueltas en el aire desde el centro del cuerpo
        const am = new T.MeshBasicMaterial({ color: p.j.col, transparent: true, opacity: .9, depthWrite: false, fog: false }), aro = new T.Mesh(gAro, am); aro.renderOrder = 2; esc.add(aro);
        const rm = new T.MeshBasicMaterial({ color: '#ff3a14', map: tFoco, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), rayo = new T.Mesh(gRay, rm); rayo.visible = false; rayo.renderOrder = 8; esc.add(rayo); propios.push(rm);
        const est = new T.Group(); for (let i = 0; i < 3; i++) { const e = new T.Mesh(gEst, mEst); const a = i / 3 * TAU; e.position.set(Math.sin(a) * .42, 0, Math.cos(a) * .42); est.add(e); } est.visible = false; esc.add(est);
        g.traverse(m => { if (m.isMesh) m.castShadow = true; });
        return { g, giro, porta, eje, fig, F, A: F.arms || [], Lg: F.legs || [], aro, am, rayo, rm, est, alto, gesto: '', tw: 0, pose: 0, kP: 0, kQ: 0, kF: 0, kE: 0, sq: 0, vsq: 0, yv: 0, gir: 0, pv: 0, vant: 0, pasoF: 0, sacu: 0 };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };

      /* ---------- pantallas: marcador del camino, avisos grandes, velo rojo y botones para el dedo ---------- */
      let hud = null, velo = null, mon = null, monT = null, relE = null, relN = null, relV = -1; const fichas = [], marcas = [], pon = conDom ? ui.etiquetas() : () => {};
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('cc-raiz');
        velo = MINI.el('div', 'cc-velo', null, X.dom);
        hud = MINI.el('div', 'cc-hud', null, X.dom); hud.hidden = true;
        mon = MINI.el('div', 'cc-mon', null, hud); mon.dataset.e = 'z'; mon.innerHTML = SVG.mon(++nMon); monT = MINI.el('b', null, 'ronca', mon);
        const pista = MINI.el('div', 'cc-pista', null, hud), carril = MINI.el('div', 'cc-carril', null, pista);
        MINI.el('i', 'cc-raya', null, carril); MINI.el('i', 'cc-tramo', null, carril); const sa = MINI.el('span', 'cc-sal', null, pista); sa.innerHTML = SVG.sal;
        if (Q) { mon.style.borderColor = Q.j.col; mon.style.boxShadow = '0 0 0 3px ' + Q.j.col + ', 0 8px 22px rgba(40, 18, 8, .4)'; relE = MINI.el('div', 'cc-reloj', null, hud); relE.style.setProperty('--c', Q.j.col); relE.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 9.5v4.2l2.8 1.8M9.5 3h5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>'; relN = MINI.el('b', null, String(T1), relE); }
        P.forEach(p => { if (p === Q) { fichas.push(null); return; } const f = MINI.el('b', 'cc-f' + (p.per ? ' cc-yo' : ''), (p.j.n || '?').slice(0, 1).toUpperCase(), carril); f.style.setProperty('--c', p.j.col); f.style.marginTop = (-13 + (p.i - (n - 1) / 2) * 5) + 'px'; const c = MINI.el('i', null, null, f); c.innerHTML = SVG.corona; fichas.push({ f, k: -1 }); });
        P.forEach(() => { const m = MINI.el('div', 'cc-marca', '!', X.dom); m.hidden = true; marcas.push(m); });
      }
      function cartel(txt, clase, ms = 1500) { if (!conDom) return; if (cartelE) cartelE.remove(); const e = cartelE = MINI.el('div', 'cc-cartel' + (clase ? ' ' + clase : ''), txt, X.dom); setTimeout(() => { if (cartelE === e) { e.remove(); cartelE = null; } }, ms); }
      const bots = [];
      function botones() {   // un botón grande por persona (dos como mucho): mantenerlo es caminar
        if (!conDom || bots.length) return bots;
        humanos.slice(0, 2).forEach((p, h) => {
          const b = MINI.el('button', 'cc-bot cc-bot' + (humanos.length === 1 ? 1 : h), null, X.dom); b.type = 'button'; b.dataset.h = h; b.style.setProperty('--c', p.j.col); b.setAttribute('aria-label', (p === Q ? 'Despertar: ' : 'Caminar: ') + p.j.n);
          b.innerHTML = p === Q ? SVG.ojo : SVG.pie; MINI.el('b', null, humanos.length > 1 ? p.j.n : p === Q ? 'Despierta' : 'Camina', b); bots.push({ b, p });
        });
        return bots;
      }
      if (conDom && humanos.length && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) botones();

      /* ---------- cámara ---------- */
      const co = { x: 0, y: 7, z: 10, lx: 0, ly: 3, lz: -20, fov: 46 }, cm = Object.assign({}, co);
      const fovDe = () => cam.aspect >= 1.5 ? 44 : clamp(2 * Math.atan(Math.tan(22 * PI / 180) * 1.5 / cam.aspect) * 180 / PI, 44, 74);
      const FOC = []; let fCam = '';
      // Busca desde dónde se ve a quien va más atrás (abajo) y el ojo del cíclope (arriba), con la cámara a la altura justa.
      function encuadra(dt) {
        FOC.length = 0; for (const p of PER) if (p.est !== 'fuera') FOC.push(p); if (!FOC.length) for (const p of CAM) if (p.est !== 'fuera') FOC.push(p);
        let sA = L, xm = 0; for (const p of FOC) { const s = p.est === 'vuela' || p.est === 'pillado' ? p.s1 : p.s; if (s < sA) sA = s; xm += p.x; } xm = FOC.length ? xm / FOC.length : 0;
        const zA = -sA + .4, By = OJO.y + 3.6, zB = OJO.z, k = .44 - .1 * clamp(sA / L, 0, 1), h0 = 1.5;
        if (cam.aspect < 1.2) return encuadraParado(sA, zA, By, zB, k, h0);
        cm.fov = fovDe();
        const f = cam.fov * PI / 360, hf = Math.atan(Math.tan(f) * cam.aspect), mT = (Hh < 520 ? 62 : 74) / Hh, mB = .04, disp = 2 * f * (1 - mT - mB);
        const span = D => { const H = k * D + h0; return Math.atan2(By - H, D + zA - zB) - Math.atan2(-H, D); };
        let a = Math.max(PER.length === 1 ? 6.4 : 7.5, 5.6 / Math.tan(hf)), b2 = Math.max(a, Z0 - 2.5 - zA);
        if (span(a) > disp) { for (let i = 0; i < 24; i++) { const m = (a + b2) / 2; if (span(m) > disp) a = m; else b2 = m; } a = b2; }
        const D = a, H = k * D + h0, c = Math.atan2(-H, D) + f - 2 * f * mB;
        cm.x = PER.length === 1 ? xm * .3 : xm * .15; cm.y = H; cm.z = zA + D; cm.lx = cm.x * .6 + GX * .08; cm.ly = H + Math.sin(c) * 12; cm.lz = cm.z - Math.cos(c) * 12;
      }
      // Celular parado (o pantalla angosta): la cámara se acerca a la persona (su carril y los de al lado, no los cuatro) y el ángulo
      // de visión se ajusta para que entre justo desde sus pies hasta la cabeza del cíclope, sin cielo de cueva vacío arriba.
      let tHud = 0, mHud = .11;
      function encuadraParado(sA, zA, By, zB, k, h0) {
        tHud -= 1 / 60; if (tHud <= 0 && hud && !hud.hidden && Hh > 0) { tHud = .5; const b = hud.getBoundingClientRect(), r = X.dom.getBoundingClientRect(); if (b.height > 0) mHud = clamp((b.bottom - r.top + 8) / Hh, .06, .2); }
        let x0 = 1e9, x1 = -1e9; for (const p of FOC) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); }
        const todos = !PER.length && !Q, asp = cam.aspect, hw = todos ? 5.4 : Math.max(2.9, (x1 - x0) / 2 + 1.8), xc = todos ? 0 : (x0 + x1) / 2;
        const mT = mHud, mB = .1, Dmax = Math.max(6.5, Z0 - 2.5 - zA);
        let fov = 60, D = 8, H = 5, aB = 0, aT = 0;
        for (let i = 0; i < 5; i++) {
          D = clamp(hw / (Math.tan(fov * PI / 360) * asp), 6.5, Dmax); H = k * D + h0;
          aB = Math.atan2(-H, D); aT = Math.atan2(By - H, D + zA - zB);
          fov = clamp(Math.max((aT - aB) / (1 - mT - mB), 2 * Math.atan(hw / (D * asp))) * 180 / PI, 46, 84);
        }
        const f = fov * PI / 360, e = Math.max(0, 2 * f * (1 - mT - mB) - (aT - aB)), c = aB + f - 2 * f * mB - e / 2;
        cm.fov = fov; cm.x = xc; cm.y = H; cm.z = zA + D; cm.lx = xc * .85 + GX * .05; cm.ly = H + Math.sin(c) * 12; cm.lz = cm.z - Math.cos(c) * 12;
      }
      function camara(dt) {
        if (fase === 'podio') return;
        let vel = 2.2;
        if (fase === 'intro') {   // el cíclope ronca de cerquita, mientras se lee la tarjeta
          cm.x = OJO.x + 1.5 + 2.2 * Math.sin(tv * .16); cm.y = OJO.y - 2.6 + .5 * Math.sin(tv * .23); cm.z = OJO.z + 15.5; cm.lx = OJO.x + .4; cm.ly = OJO.y - 2.4; cm.lz = OJO.z; cm.fov = fovDe(); vel = 1.5;
        } else if (fase === 'remate' && ganador) {
          const u = clamp(tRem / 1.4, 0, 1);
          const dx = cam.aspect < 1 ? -2.4 : 0;
          cm.x = 2.2 + dx + u * .6; cm.y = 7.6; cm.z = -L + 18 - u * 2.5; cm.lx = 1 + dx + 1.2 * u; cm.ly = 8.2; cm.lz = GZ + 1; cm.fov = fovDe(); vel = 1.8;
        } else { encuadra(dt); vel = fase === 'cuenta' ? 1.6 : 2.3; }
        if (fCam !== fase) { if (fase === 'cuenta' || fCam === '') Object.assign(co, cm); fCam = fase; }   // de la tarjeta al juego: corte directo
        const kk = 1 - Math.exp(-dt * vel);
        for (const q of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov']) co[q] += (cm[q] - co[q]) * kk;
        pose();
      }
      function pose() {
        if (co.fov > 1 && Math.abs(cam.fov - co.fov) > .01) { cam.fov = co.fov; cam.updateProjectionMatrix(); }
        cam.position.set(co.x, co.y, co.z);
        if (sac > 0) { cam.position.x += (Math.random() - .5) * sac * .45; cam.position.y += (Math.random() - .5) * sac * .45; }
        cam.lookAt(co.lx, co.ly, co.lz); cam.updateMatrixWorld();
      }

      /* ---------- el cíclope cada cuadro ---------- */
      const ojo = { k: 0, kv: 0, glow: 0, mx: 0, my: 0, bur: 0, ron: 0, cab: 0, gr: 0, nar: 0, fuego: 1, ceja: 0, boca: .5, brazo: 0, ach: 0, salta: 0, rueda: 0 };
      const PER_R = 2.6;   // un ronquido
      // el monitor del ojo, arriba: [estado, letrero]
      const MON = { duerme: ['z', 'ronca'], acomoda: ['z', 'se acomoda'], inquieto: ['a', '¡ojo!'], eh: ['a', '¿eh?'], sospecha: ['a', '¿mmm?'], ah: ['a', 'ah… ah…'], achu: ['a', '¡achú!'], abre: ['o', '¡quieto!'], medio: ['m', 'dormido'], mira: ['v', '¡quieto!'], atrapa: ['v', '¡te vio!'], final: ['v', '¡despertó!'], cierra: ['m', 'cierra el ojo'] };
      function cuadroCic(dt) {
        const e = C.e, u = C.d > 0 && C.d < 1e8 ? clamp(C.t / C.d, 0, 1) : 0, k = Math.min(1, dt * 10);
        let ojoM = 0, glowM = 0, burM = 0, cabX = 0, cabZ = 0, cabY = 0, nar = 0, fuegoM = 1, cejaM = .35, bocaM = .5, brazoM = 0, mx = 0, my = 0, torsoX = -.14;
        if (e === 'duerme') {
          const ph = (C.t % PER_R) / PER_R, ex = ph < .5 ? 0 : (ph - .5) * 2;   // primera mitad jala aire, segunda lo suelta (y se infla la burbuja)
          burM = ph < .5 ? Math.max(0, ojo.bur - dt * 1.4) : .25 + .75 * suave(ex); cabX = .12 + .06 * Math.sin(ph * TAU); bocaM = .55 + .3 * Math.sin(ph * TAU); torsoX = -.16 + .03 * Math.sin(ph * TAU); cabZ = .1;
          const nr = Math.floor(C.t / PER_R * 2); if (nr !== nRon && fase !== 'podio') { nRon = nr; if (fase !== 'cuenta' || true) { if (nr % 2 === 0) sn('jala', PER_R * .48); else sn('suelta', PER_R * .46); } }
        } else nRon = -1;
        if (e === 'inquieto' || e === 'acomoda' || e === 'ah' || e === 'eh' || e === 'sospecha') { fuegoM = e === 'acomoda' ? .9 : .55; }
        if (e === 'inquieto') {
          cabX = .05; cejaM = -.05;
          if (C.sub === 'grune') { cabZ = Math.sin(C.t * 9) * .06; bocaM = .35 + .15 * Math.sin(C.t * 14); }
          else if (C.sub === 'olfatea') { nar = Math.max(0, Math.sin(C.t * 18)) * (C.t < .6 ? 1 : .3); cabX = -.08; }
          else if (C.sub === 'labios') { bocaM = .2 + .3 * Math.abs(Math.sin(C.t * 10)); cabY = Math.sin(C.t * 3) * .1; }
          else if (C.sub === 'rasca') { brazoM = 1; cabZ = .14; }
          nar = Math.max(nar, .3 * Math.max(0, Math.sin(C.t * 6)));
        } else if (e === 'acomoda') { cabX = .1 * u; bocaM = .9 - .4 * u; cejaM = .15; }
        else if (e === 'ah') { const a = C.t / C.d; cabX = -.18 * a; nar = .6 + .4 * a; bocaM = .6 + .4 * a; cejaM = .3; }
        else if (e === 'achu') { cabX = .28 * Math.max(0, 1 - C.t * 3); bocaM = 1.1 * Math.max(0, 1 - C.t * 2); nar = 0; cejaM = .3; }
        else if (e === 'eh') { cabX = -.04; cejaM = -.25; ojoM = .12; }
        else if (e === 'sospecha') { ojoM = .16; cejaM = -.3; mx = Math.sin(C.t * 2.4) * .35; cabY = mx * .2; fuegoM = .45; }
        else if (e === 'abre') { ojoM = C.t < .14 ? .12 : .12 + .88 * suave(clamp((C.t - .14) / (TA - .14), 0, 1)); cejaM = -.2; fuegoM = .4; bocaM = .3; }
        else if (e === 'medio') { ojoM = C.t < .14 ? .12 : .12 + .33 * suave(clamp((C.t - .14) / .28, 0, 1)); cejaM = .4; fuegoM = .5; bocaM = .55; my = -.34; mx = Math.sin(C.t * 1.7) * .3; cabZ = .14 + Math.sin(C.t * 2) * .05; }
        else if (e === 'mira' || e === 'atrapa') {
          ojoM = 1; glowM = 1; cejaM = -.45; fuegoM = .3; bocaM = .62; torsoX = -.04;
          mx = Math.sin(t * 1.1) * .45; my = .22; cabY = mx * .35; cabX = -.06;
          if (e === 'atrapa') { const a = C.t; bocaM = a > .32 && a < 1.15 ? 1.6 : .3; cabX = a > .32 && a < 1.15 ? -.18 : -.06; brazoM = a > .2 && a < 1.2 ? 2 : 0; }
        } else if (e === 'cierra') { ojoM = 1 - suave(u); cejaM = .1; fuegoM = .5 + .4 * u; bocaM = .4; }
        else if (e === 'final') { ojoM = 1; glowM = 1; cejaM = -.5; fuegoM = .25; bocaM = 1.3 + .3 * Math.sin(C.t * 20); brazoM = 3; cabX = -.2; torsoX = .05 + .05 * Math.sin(C.t * 12); }
        if (fase === 'podio') { ojoM = 0; glowM = 0; }
        // suavizado
        ojo.k += (ojoM - ojo.k) * Math.min(1, dt * (e === 'abre' || e === 'cierra' ? 30 : 12)); ojo.glow += (glowM - ojo.glow) * Math.min(1, dt * (glowM > ojo.glow ? 14 : 8));
        ojo.bur = e === 'duerme' ? burM : 0; ojo.nar += (nar - ojo.nar) * k; ojo.fuego += (fuegoM - ojo.fuego) * Math.min(1, dt * 4); ojo.ceja += (cejaM - ojo.ceja) * k; ojo.boca += (bocaM - ojo.boca) * Math.min(1, dt * 12);
        ojo.mx += (mx - ojo.mx) * Math.min(1, dt * 5); ojo.my += (my - ojo.my) * Math.min(1, dt * 5); ojo.brazo += (brazoM - ojo.brazo) * Math.min(1, dt * 7);
        ojo.ach = Math.max(0, ojo.ach - dt * 2); ojo.salta = Math.max(0, ojo.salta - dt * 2.5);
        // aplicar
        cara.parpado.rotation.x = .3 - 1.6 * ojo.k;
        cara.iris.rotation.set(ojo.my, ojo.mx, 0);
        cara.mIris.emissiveIntensity = ojo.glow * (2.4 + .5 * Math.sin(tv * 11)); cara.mIris.color.set(ojo.glow > .5 ? '#ffd24a' : '#9a6232');
        cara.pupila.scale.set(.2 - ojo.glow * .07, .27 - ojo.glow * .04, .06);
        G.cab.rotation.x += (cabX - G.cab.rotation.x) * Math.min(1, dt * 6); G.cab.rotation.z += (cabZ - G.cab.rotation.z) * Math.min(1, dt * 6); G.cab.rotation.y += (cabY - G.cab.rotation.y) * Math.min(1, dt * 6);
        if (e === 'achu' && C.t < .1) G.cab.rotation.x = .3;
        G.torso.rotation.x += (torsoX - G.torso.rotation.x) * Math.min(1, dt * 5); G.torso.position.y = 1.1 + ojo.salta * .25 * Math.abs(Math.sin(tv * 20));
        cara.nariz.scale.setScalar(1 + ojo.nar * .25);
        cara.cejas.forEach(c => { const s = c.userData.s, sus = e === 'sospecha' && s > 0 ? .4 : 0; c.rotation.z = -s * ojo.ceja * (ojo.ceja > 0 ? .8 : 1.2) + sus * s; c.position.y = CEJA + (ojo.ceja > 0 ? ojo.ceja * .1 : ojo.ceja * .55); c.position.z = 1.42 + (ojo.ceja < 0 ? -ojo.ceja * .3 : 0); });
        { const eno = ojo.glow, by = Math.max(.15, ojo.boca) * (1 + .4 * eno), bx = (1 + Math.max(0, ojo.boca - 1) * .3) * (1 + .5 * eno); cara.hueco.scale.set(bx, by, 1); cara.dientes.scale.set(bx * (.55 + .45 * Math.min(1, by)), 1, 1); cara.dientes.position.y = .3 * by - .07; }
        cara.orejas.forEach((o, i) => { o.rotation.z = (i ? -1 : 1) * (e === 'inquieto' && Math.sin(C.t * 7 + i * 2) > .7 ? .25 : 0) * (i ? 1 : -1); });
        // los brazos: dormido, uno en la barriga y otro en el piso; atrapando, señala; al final, los dos arriba
        cara.brazos.forEach((b, i) => {
          const s = b.userData.s; let rx = -.62, rz = s * .3;
          if (i === 1) { rx = -.78; rz = s * .22; }
          if (ojo.brazo > 0 && ojo.brazo <= 1.5 && i === 0) { rx = -.4 - .9 * ojo.brazo + Math.sin(tv * 16) * .15 * ojo.brazo; rz = s * .9 * ojo.brazo; }        // se rasca la cabeza
          else if (ojo.brazo > 1.5 && ojo.brazo <= 2.5 && i === 0) { const k2 = ojo.brazo - 1; rx = -.42 - 1.05 * k2; rz = s * .1; }                          // señala hacia la cueva
          else if (ojo.brazo > 2.5) { rx = -.3; rz = s * (2.5 + .2 * Math.sin(tv * 14 + i)); }                                                                    // furioso, brazos arriba
          b.rotation.x += (rx - b.rotation.x) * Math.min(1, dt * 8); b.rotation.z += (rz - b.rotation.z) * Math.min(1, dt * 8);
        });
        // burbuja
        const bs = ojo.bur * .58; burbuja.visible = bs > .03; if (burbuja.visible) { burbuja.scale.setScalar(bs); burbuja.position.set(.15 + bs * .2, -.86 - bs * .3, 1.66 + bs * .75); }
        // zetas
        const ronca = e === 'duerme' || fase === 'podio';
        for (const z of zetas) {
          z.u += dt * .28; if (z.u > 1) { z.u -= 1; z.vive = ronca; }
          if (!ronca && z.u > .02) z.vive = false;
          z.m.visible = !!z.vive && ronca; if (!z.m.visible) continue;
          const uu = z.u; z.m.position.set(OJO.x + 2.2 + uu * 3.2 + Math.sin(uu * 7) * .4, OJO.y + 1.6 + uu * 5.2, OJO.z + .5); z.m.quaternion.copy(cam.quaternion); const s = (.9 + uu * 1.8); z.m.scale.setScalar(s); z.m.material.opacity = Math.min(1, uu * 6) * (1 - suave(clamp((uu - .7) / .3, 0, 1)));
        }
        // brillo del ojo y luz roja en el piso
        cara.ojo.getWorldPosition(v3); brillo.position.copy(v3).addScaledVector(v4.copy(cam.position).sub(v3).normalize(), .4); brillo.quaternion.copy(cam.quaternion); brillo.scale.setScalar(ojo.glow * (9.5 + Math.sin(tv * 13) * .8)); brillo.visible = ojo.glow > .02;
        uLuz.uK.value = ojo.glow; pisoLuz.visible = ojo.glow > .01; uLuz.uT.value = tv; uLuz.uM.value.set(Math.sin(t * 1.1) * 5.5, -lider() - 1.5);
        // el fuego se apaga un poco cuando despierta, y titila siempre
        tFlu -= dt; if (tFlu <= 0) { tFlu = .06 + Math.random() * .08; luzF = .85 + Math.random() * .3; }
        resplandor.material.opacity = .5 * ojo.fuego * (.85 + .3 * luzF); resplandor.scale.setScalar(5.5 + 2.5 * ojo.fuego); llamas[1].scale.set(.7 + .3 * ojo.fuego, (.55 + .45 * ojo.fuego) * (.92 + .16 * luzF), .7 + .3 * ojo.fuego); llamas[1].rotation.y += dt * 1.3;
        llamas[0].material.color.setScalar(.9 + .2 * luzF);
        hemi.intensity = (1.15 - .2 * ojo.glow) * (.9 + .1 * ojo.fuego); hemi.color.set(ojo.glow > .5 ? '#ffd2c2' : '#ffe7cc');
        if (velo) velo.classList.toggle('cc-on', C.brilla && fase === 'juego');
      }

      /* ---------- las ovejas cada cuadro ---------- */
      function cuadroOvejas(dt) {
        O.forEach((o, k) => {
          const v = OV[k]; let y = 0;
          if (o.e === 'salta') y = Math.sin(clamp(o.t / o.d, 0, 1) * PI) * .9;
          v.ty += (y - v.ty) * Math.min(1, dt * 20);
          v.g.position.set(o.x, v.ty + Math.max(0, v.vy), -o.s); if (v.vy > 0) v.vy -= dt * 6; else v.vy = 0;
          v.g.visible = fase === 'podio' || co.z + o.s > 2.4;
          const yawM = o.emp ? PI : o.yaw; let dy = yawM - v.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); v.g.rotation.y += dy * Math.min(1, dt * 6);
          const camina = o.e === 'camina' || o.emp;
          v.cuerpo.rotation.z = camina ? Math.sin(tv * 11 + k) * .07 : o.harta ? Math.sin(tv * 30) * .08 : 0; v.cuerpo.position.y = camina ? Math.abs(Math.sin(tv * 11 + k)) * .06 : 0;
          v.cabeza.rotation.x += ((o.e === 'pasta' && !o.emp ? .75 + .12 * Math.sin(tv * 5 + k) : o.harta ? -.35 : 0) - v.cabeza.rotation.x) * Math.min(1, dt * 6);
          v.cabeza.rotation.y = o.harta ? Math.sin(tv * 9) * .5 : 0;
          v.som.position.set(o.x, .045, -o.s + .25 + (SOMBRA - .2) / 2); v.som.material.opacity = .22 + .42 * ojo.glow;
          uLuz.uO.value[k].set(o.x, -o.s, 1);
        });
      }

      /* ---------- los jugadores cada cuadro ---------- */
      const POSES = [
        (o, w) => { o.Lg[0] && (o.Lg[0].rotation.x = -1.2); o.A[0] && (o.A[0].rotation.z = 1.45 + w, o.A[0].rotation.x = 0); o.A[1] && (o.A[1].rotation.z = -1.45 + w, o.A[1].rotation.x = 0); },     // flamenco
        (o, w) => { o.A[0] && (o.A[0].rotation.z = 2.75 + w, o.A[0].rotation.x = 0); o.A[1] && (o.A[1].rotation.z = -2.75 + w, o.A[1].rotation.x = 0); o.Lg[1] && (o.Lg[1].rotation.x = .4); },         // manos arriba
        (o, w) => { o.A[0] && (o.A[0].rotation.x = -2.15, o.A[0].rotation.z = .55 + w); o.A[1] && (o.A[1].rotation.x = .5, o.A[1].rotation.z = -.2); o.Lg[0] && (o.Lg[0].rotation.x = -.5); },        // shhh
        (o, w) => { o.A[0] && (o.A[0].rotation.x = -1.15, o.A[0].rotation.z = .3 + w); o.A[1] && (o.A[1].rotation.x = -1.15, o.A[1].rotation.z = -.3 + w); o.Lg[0] && (o.Lg[0].rotation.x = -.75); o.Lg[1] && (o.Lg[1].rotation.x = .6); },   // de puntitas
        (o, w) => { o.A[0] && (o.A[0].rotation.z = 2.5 + w, o.A[0].rotation.x = -.3); o.A[1] && (o.A[1].rotation.z = -.55, o.A[1].rotation.x = .35); if (o.F.head) o.F.head.rotation.z = .25; }      // estatua
      ];
      function cuadroJug(dt) {
        const peligro = C.cat >= 2 && C.cat <= 4 && fase === 'juego', seVe = fase === 'juego' || fase === 'remate' || fase === 'cuenta';
        for (const p of P) {
          const o = PV[p.i]; let x = p.x, z = -p.s, y = 0, rx = 0, rz = 0, sq = 0, yaw = PI;
          o.est.visible = false; o.rayo.visible = false; if (p.est !== 'vuela') o.eje.rotation.x = 0;
          if (p === Q) {   // 1 contra 3: quien va solo ES el cíclope: su nombre va sobre la cabeza del gigante (su figura sale recién en el podio)
            o.g.visible = false; o.aro.visible = false; const sc = MINI.aPantalla(OJO.x, OJO.y + 3.4, OJO.z, cam, W, Hh);
            pon(p.i, sc[0], sc[1], seVe && sc[2]); const mk = marcas[p.i]; if (mk && !mk.hidden) mk.hidden = true; continue;
          }
          if (p.est === 'fuera') {   // corre hacia la salida
            const u = clamp((t - p.tF) * .55, 0, 1); x = p.x + (XS - p.x) * suave(u); z = -L - (ZS + L) * -u - .2; yaw = Math.atan2(XS - p.x, ZS + L) + PI;
            const tt = tv * 1.6; o.fig.anim(tt, 'corre'); gesto(o, 'risa'); o.g.visible = u < .98; if (u > .9) o.porta.scale.setScalar(Math.max(.01, (1 - u) * 10));
          } else if (p.est === 'pillado') {
            o.fig.anim(tv, false); gesto(o, 'wow'); x += Math.sin(tv * 70) * .05; sq = .12;
            if (o.A[0]) { o.A[0].rotation.z = 2.3; o.A[1].rotation.z = -2.3; }
            o.rayo.visible = true; o.rayo.position.set(x, 0, z); o.rm.opacity = Math.min(1, p.tE * 8) * (.32 + .12 * Math.sin(tv * 40));
          } else if (p.est === 'vuela') {
            const u = clamp(p.tE / T_VUELA, 0, 1); y = Math.sin(u * PI) * (2.6 + .06 * (p.s0 - p.s1)); o.eje.rotation.x = -suave(u) * TAU; o.gir += dt * 7; yaw = PI + o.gir;
            o.fig.anim(tv, 'cae'); gesto(o, 'wow');
          } else if (p.est === 'mareado') {
            o.fig.anim(tv, 'triste'); gesto(o, 'triste'); o.est.visible = true; o.est.position.set(x, o.alto + .25, z); o.est.rotation.y = tv * 5; rz = Math.sin(tv * 6) * .12; sq = -.1 * Math.max(0, 1 - p.tE * 3);
          } else {
            const oc = p.oculto && peligro, quieto = p.v < .05 && !p.anda;
            if (p.anda || p.v > .05) {
              o.kQ = Math.max(0, o.kQ - dt * 8);
              if (p.anda) {   // de puntitas: brazos adelante, encorvado
                o.tw += dt * (1.6 + p.v * 2.6); o.fig.anim(o.tw, true); gesto(o, peligro ? 'wow' : 'feliz');
                const sw = Math.sin(o.tw * 9) * .12; if (o.A[0]) { o.A[0].rotation.x = -1.05 + sw; o.A[0].rotation.z = .35; o.A[1].rotation.x = -1.05 - sw; o.A[1].rotation.z = -.35; }
                rx = .14 + p.v * .06; if (oc) { rx = .4; sq = .14; }
                // pasos que suenan (solo las personas)
                const fp = Math.floor(o.tw * 9 / PI); if (fp !== o.pasoF) { o.pasoF = fp; if (p.hum && fase === 'juego') { const esc2 = [196, 220, 261.6, 293.7, 329.6, 293.7, 261.6, 220]; sn('paso', esc2[(pasoK++) % 8] * (p.i % 2 ? 1.5 : 1), .7 + .3 * p.v / V1); } }
              } else {          // frenando con impulso: los brazos dan vueltas
                o.fig.anim(tv, false); gesto(o, 'wow'); const k2 = clamp(p.v / V1, 0, 1);
                if (o.A[0]) { o.A[0].rotation.x = tv * 17; o.A[1].rotation.x = tv * 17 + PI; o.A[0].rotation.z = .9; o.A[1].rotation.z = -.9; }
                rx = -.22 * k2 + Math.sin(tv * 25) * .05 * k2;
                if (p.v > 1.1 && o.vant <= 1.1) sn('arrastra');
                if (Math.random() < dt * 30 * k2) ch.emite(x + (Math.random() - .5) * .4, .1, z + .3, { n: 1, col: ['#e8d6b4', '#cdb08a'], vel: .7, arriba: 1, tam: .09, vida: .35, g: 4 });
              }
              if (!o.wasMov) o.pose = Math.floor(Math.random() * POSES.length); o.wasMov = true;
            } else {
              o.wasMov = false;
              if (peligro || (C.cat === 5 && fase === 'juego')) {   // estatua: una pose chistosa, tambaleándose
                o.kQ = Math.min(1, o.kQ + dt * 9); o.fig.anim(tv, false); gesto(o, C.brilla ? 'wow' : 'normal');
                const w = Math.sin(tv * 4.2 + p.i) * .07 * (o.pose === 0 ? 1.6 : 1);
                if (oc) { if (o.A[0]) { o.A[0].rotation.z = 2.3; o.A[0].rotation.x = -.6; o.A[1].rotation.z = -2.3; o.A[1].rotation.x = -.6; } rx = .45; sq = .16; }
                else { POSES[o.pose](o, w); rz = w * .4; }
              } else { o.kQ = 0; o.fig.anim(tv + p.i, false); gesto(o, fase === 'remate' ? 'wow' : 'feliz'); if (fase === 'remate' && o.A[0]) { o.A[0].rotation.z = 2.4; o.A[1].rotation.z = -2.4; } }
            }
            o.vant = p.v;
            if (fase === 'cuenta' && o.A[0]) { POSES[3](o, 0); rx = .18; }
          }
          // muelle de aplastarse
          o.vsq += (-o.sq * 220 - o.vsq * 16) * dt; o.sq = clamp(o.sq + o.vsq * dt, -.4, .4);
          const sqT = sq + o.sq; o.porta.scale.set(1 + sqT * .5, 1 - sqT, 1 + sqT * .5);
          o.porta.rotation.x += (rx - o.porta.rotation.x) * Math.min(1, dt * (p.est === 'vuela' ? 60 : 12)); o.porta.rotation.z += (rz - o.porta.rotation.z) * Math.min(1, dt * 12);
          if (p.est !== 'vuela') o.gir = 0;
          let dy = yaw - o.giro.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); o.giro.rotation.y += dy * Math.min(1, dt * (p.est === 'vuela' ? 40 : 10));
          o.g.position.set(x, y, z);
          const cerca = co.z - z < 2.4 || (fase !== 'podio' && !p.hum && vC.set(x, .95, z).project(cam).y < -1.02); if (cerca) o.g.visible = false; else if (p.est !== 'fuera') o.g.visible = true;   // quien queda debajo de la cámara o cortado por el borde de abajo (solo se le vería la cabeza), no se dibuja
          // aro de color (rojo cuando te ve, blanco tapado)
          o.aro.visible = seVe && p.est !== 'fuera' && p.est !== 'vuela' && p !== Q; o.aro.position.set(x, .06, z);
          if (p.est === 'pillado') { o.am.color.set(Math.sin(tv * 30) > 0 ? '#ff2a10' : '#ffffff'); o.aro.scale.setScalar(1.3); }
          else if (p.oculto && peligro) { o.am.color.set('#ffffff'); o.aro.scale.setScalar(1); o.am.opacity = .55; }
          else { o.am.color.set(p.j.col); o.am.opacity = .9; o.aro.scale.setScalar(1 + (p.per ? .05 * Math.sin(tv * 6) : 0)); }
          // nombre y marca de "¡te vi!"
          const sc = MINI.aPantalla(x, y + o.alto + .55, z, cam, W, Hh);
          pon(p.i, sc[0], sc[1], seVe && !cerca && sc[2] && p.est !== 'fuera' && p.est !== 'pillado' && p.est !== 'vuela' && fase !== 'podio');
          const mk = marcas[p.i]; if (mk) { const ver = p.est === 'pillado' && sc[2]; if (ver !== !mk.hidden) { mk.hidden = !ver; if (ver) { mk.classList.remove('cc-pop'); void mk.offsetWidth; mk.classList.add('cc-pop'); } } if (ver) mk.style.transform = `translate(${sc[0].toFixed(1)}px, ${(sc[1] - 26).toFixed(1)}px)`; }
          // ficha del marcador
          const f = fichas[p.i]; if (f) { const kk = Math.round(clamp(pos(p) / L, 0, 1) * 400) / 4; if (kk !== f.k) { f.k = kk; f.f.style.left = kk + '%'; } f.f.classList.toggle('cc-gana', p.est === 'fuera'); }
        }
      }

      /* ---------- cada cuadro ---------- */
      let nc = 0;
      function cuadro(dt) {
        sac = Math.max(0, sac - dt * 2.6); if ((nc++ & 1) === 0) sol.shadow.needsUpdate = true;
        cuadroCic(dt); cuadroOvejas(dt);
        if (fase === 'podio') { cuadroPodio(dt); ch.tick(dt); return; }
        cuadroJug(dt);
        if (relN && fase === 'juego') { const r = Math.max(0, Math.ceil(T1 - t)); if (r !== relV) { relV = r; relN.textContent = r; relE.classList.toggle('cc-ult', r <= 10); } }
        camara(dt);
        // la sombra sigue a lo que se ve
        const zc = clamp(co.z - 14, GZ + 4, 2); sol.position.set(-6, 22, zc + 10); sol.target.position.set(0, 0, zc); sol.target.updateMatrixWorld();
        // la luz de la salida titila; el polvo flota en el chorro de luz
        mSol.opacity = .55 + .06 * Math.sin(tv * 2.1); mRayo.opacity = .17 + .04 * Math.sin(tv * 1.3);
        tChis -= dt; if (tChis <= 0) { tChis = .12; ch.emite(XS * .6 + rr(-2.5, 2.5), rr(.5, 5), -L - rr(1, 10), { n: 1, col: ['#fff6d0', '#ffffff'], vel: .15, arriba: .2, tam: .05, vida: 3, g: -.1 }); if (fase === 'juego' && Math.random() < .5) sn('chispa', ojo.fuego); }
        if (Math.random() < dt * 3) ch.emite(FUE.x + rr(-.5, .5), 2.2, FUE.z, { n: 1, col: ['#ffd95a', '#ff9a3a'], vel: .4, arriba: 2.2, tam: .07, vida: 1.2, g: -1 });
        tGota -= dt; if (tGota <= 0) { tGota = rr(2.5, 6); if (fase === 'juego') sn('gota'); }
        // latidos en el último tramo y mientras te ve
        if (fase === 'juego' && (C.brilla || ultimo)) { tLat -= dt; if (tLat <= 0) { tLat = C.brilla ? .55 : .85; sn('latido', C.brilla ? 1 : .5); } }
        // balidos de vez en cuando
        tBee -= dt; if (tBee <= 0) { tBee = rr(4, 9); if (fase === 'juego') { const o = O[Math.floor(Math.random() * O.length)]; sn('bee', rr(300, 380), false); OV[o.k].cabeza.rotation.x = -.4; } }
        if (fase === 'remate' && ganador && tRem > .4) { tConf -= dt; if (tConf <= 0) { tConf = .1; ch.emite(rr(-6, 8), 7, -L - rr(2, 8), { n: 2, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff'], vel: 1.4, arriba: .5, tam: .12, vida: 2.4, g: 4, plano: true }); } if (tRem > .6 && tRem < 3) sac = Math.max(sac, .18); }
        ch.tick(dt);
      }

      /* ---------- podio: sobre ruedas de queso, frente al cíclope que ya se volvió a dormir ---------- */
      const ZP = -L + 5.5;   // dónde va el podio
      function podio(ord) {
        pod = { g: new T.Group(), items: [] }; esc.add(pod.g); pod.g.position.set(0, 0, ZP);
        if (hud) hud.hidden = true; if (velo) velo.classList.remove('cc-on'); if (cartelE) { cartelE.remove(); cartelE = null; } X.dom.classList.add('cc-podio');
        P.forEach((p, i) => { pon(i, 0, 0, false); const o = PV[i]; o.aro.visible = false; o.rayo.visible = false; o.est.visible = false; o.g.visible = false; if (marcas[i]) marcas[i].hidden = true; });
        O.forEach((o, k) => { o.x = k % 2 ? 6.6 + k * .5 : -7.2 - k * .4; o.s = L - 1.5 + k * .9; o.e = 'pasta'; o.t = 0; o.d = 99; o.emp = false; o.harta = false; });
        C.e = 'duerme'; C.t = 0; C.d = 1e9; C.brilla = false; if (S) S.zumba(false);
        const xs = [[-1.5, 1.5], [0, -2.9, 2.9], [-1.45, -4.35, 1.45, 4.35]][ord.length - 2] || [0], nq = [3, 2, 1, 0];
        const queso = [];
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k]; let h = 0;
          for (let j = 0; j < nq[k]; j++) { const r = 1.05 - j * .08, hh = .5; queso.push(pz(cil, '#ffd35a', x, h + hh / 2, 0, 0, j * .7, 0, r, hh, r), pz(cil, '#ffe48a', x, h + hh, 0, 0, 0, 0, r * .95, .02, r * .95)); for (let q = 0; q < 5; q++) { const a = j + q * 1.3; queso.push(pz(bolita, '#e9b532', x + Math.sin(a) * r * .98, h + .15 + (q % 3) * .1, Math.cos(a) * r * .98, 0, 0, 0, .09, .07, .09)); } h += hh; }
          o.fig.removeFromParent(); o.fig.scale.setScalar(1.15); o.fig.position.set(x, h, 0); o.fig.rotation.set(0, 0, 0); pod.g.add(o.fig);
          pod.items.push({ o, k, h, ult: k === ord.length - 1 && ord.length > 2 });
        });
        if (queso.length) { const m = malla(queso, mBrillo, true); pod.g.add(m); }
        // al último le hace compañía una oveja
        const u = pod.items[pod.items.length - 1]; if (u && ord.length > 2) { const v = OV[0]; O[0].x = xs[ord.length - 1] + 1.7; O[0].s = -ZP + .9; O[0].yaw = PI * .7; v.g.rotation.y = -.8; }
        sn('fiesta');
        co.x = 0; co.y = 2.6; co.z = ZP + 11; co.lx = 0; co.ly = 2.4; co.lz = ZP; co.fov = cm.fov = fovDe(); encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360), ancho = (pod.items.length > 2 ? 4.4 : 3) + 2.3;
        if (asp <= 1.25) {
          // celular parado: el podio justo encima de la tarjeta del resultado y, arriba, la cara del cíclope entera (que no quede cortada)
          const r = X.dom.querySelector('.mn-res'), tope = r ? r.offsetTop - 18 : Hh * .56, cyT = 1 - 2 * Math.max(Hh * .3, tope - .2 * tope) / Hh;
          const dd = Math.max(11, ancho / (tf * asp)), yc = 1.6 - cyT * dd * tf;
          co.x = 0; co.z = ZP + dd; co.y = yc; co.lx = 0; co.ly = yc + .02 * dd; co.lz = ZP; pose(); return;
        }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        const dd = Math.max(10.5, ancho / (tf * asp * f)), dx = (1 - f) * dd * tf * asp;
        co.x = dx; co.z = ZP + dd; co.y = 2.2; co.lx = dx; co.ly = 4.7; co.lz = ZP; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite(rr(-9, 9), 9, -L + rr(-1, 4), { n: 3, col: ['#ffc93d', '#ec5f8f', '#3b82f6', '#2fbf6b', '#ffffff', '#ff7a3c'], vel: 1.2, arriba: 0, tam: .12, vida: 4, g: 4, plano: true }); }
        for (const it of pod.items) {
          const o = it.o, F = o.F;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else { o.fig.anim(tv + it.k, false); gesto(o, it.k === 1 ? 'feliz' : 'normal'); if (it.k === 1 && o.A[0]) o.A[0].rotation.z = 2.4 + .2 * Math.sin(tv * 9); if (it.k === 2 && F.head) F.head.rotation.y = .25 * Math.sin(tv * 1.3); }
        }
        encPodio();
      }

      /* ---------- lo que el juego le avisa a la vista ---------- */
      return {
        cuadro, podio, botones: () => botones(), dbg: () => ({ co, ojo, PV: PV.map(o => ({ vis: o.g.visible, pos: o.g.position.toArray().map(v => +v.toFixed(2)), eje: +o.eje.rotation.x.toFixed(2), porta: +o.porta.rotation.x.toFixed(2), fw: o.fig.getWorldPosition(new T.Vector3()).toArray().map(v => +v.toFixed(2)), fvis: o.fig.visible, fsc: o.fig.scale.x, por: o.porta.scale.toArray(), n: (() => { let k = 0; o.fig.traverse(m => { if (m.isMesh && m.visible) k++; }); return k; })() })) }),
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.fov = fovDe(); cam.updateProjectionMatrix(); if (fase === 'podio' && pod) encPodio(); else if (fase !== 'intro') { encuadra(0); Object.assign(co, cm); pose(); } else { camara(10); } },
        muestraHud() { if (hud) hud.hidden = false; if (conDom) X.dom.classList.add('cc-va'); },
        cic(e, antes, vuelta) {
          if (mon) { const m = MON[e] || MON.duerme; if (mon.dataset.e !== m[0]) mon.dataset.e = m[0]; monT.textContent = m[1]; }
          if (e === 'inquieto') { sn('plop'); ch.emite(OJO.x + .5, OJO.y - 1.9, OJO.z + 3.5, { n: 14, col: ['#cfeeff', '#ffffff', '#9fd8ff'], vel: 2.6, arriba: 2, tam: .16, vida: .5 }); setTimeout(() => { if (C.e === 'inquieto') sn(C.sub === 'olfatea' ? 'olfatea' : C.sub === 'labios' ? 'labios' : C.sub === 'rasca' ? 'rasca' : 'grune'); }, 170); }
          else if (e === 'ah') { sn('plop'); sn('ah', 0); setTimeout(() => { if (C.e === 'ah') sn('ah', 1); }, Math.max(200, C.d * 520)); }
          else if (e === 'achu') {
            sn('achu'); cartel('¡ACHÚ!', 'cc-achu', 1300); sac = Math.max(sac, .55); ojo.salta = 1;
            ch.emite(OJO.x, OJO.y - 1.6, OJO.z + 3.5, { n: 40, col: ['#e4f6ff', '#ffffff', '#bfe6ff'], vel: 6, arriba: 1.5, tam: .2, vida: .8, g: 2, dz: 8 });
            O.forEach((o, k) => { OV[k].vy = 2.5; if (Math.random() < .6 && o.e !== 'salta') { o.e = 'pasta'; o.d = 0; } });
            for (const p of P) { const o = PV[p.i]; o.vsq -= 4; }
          }
          else if (e === 'eh') sn('eh');
          else if (e === 'abre') { if (antes === 'sospecha' || antes === 'eh') sn('sospecha'); sn('abre'); }
          else if (e === 'medio') sn('abre');
          else if (e === 'mira') { if (!vuelta) { sn('brilla'); sac = Math.max(sac, .3); } if (S) S.zumba(true); }
          else if (e === 'cierra') { if (S) S.zumba(false); sn('cierra'); }
          else if (e === 'sospecha') sn('sospecha');
          else if (e === 'acomoda') sn('bosteza');
          else if (e === 'final') { if (S) S.zumba(false); }
        },
        atrapa(p) {
          const o = PV[p.i], muchos = P.filter(q => q.est === 'pillado').length > 1;
          o.vsq += 6; sn('uy', p.j.who === 'yorka' || p.j.who === 'rubi' ? 330 : 240);
          if (C.e === 'atrapa' && C.t < .05) { setTimeout(() => { if (fase !== 'podio') { cartel(muchos ? '¡LOS VI!' : '¡TE VI!', null, 1500); sn('teVi', muchos); sac = Math.max(sac, .9); } }, 180); }
          else if (muchos && cartelE) cartelE.textContent = '¡LOS VI!';
          if (fichas[p.i]) { const f = fichas[p.i].f; f.classList.remove('cc-pum'); void f.offsetWidth; f.classList.add('cc-pum'); }
          ch.emite(p.x, 1.6, -p.s, { n: 14, col: ['#ff5a2a', '#ffd24a', '#ffffff'], vel: 3.5, arriba: 3, tam: .12, vida: .45 });
        },
        vuela(p) { sn('wuu'); ch.emite(p.x, 1, -p.s, { n: 22, col: ['#ffffff', '#ffe0c8', p.j.col], vel: 4.5, arriba: 3, tam: .16, vida: .55, dz: 3 }); },
        aterriza(p) { const o = PV[p.i]; o.vsq -= 9; sn('boing'); sn('estrellas'); ch.emite(p.x, .2, -p.s, { n: 14, col: ['#e8d6b4', '#cdb08a', '#ffffff'], vel: 2.8, arriba: 1.6, tam: .15, vida: .5 }); if (p.per || PER.length === 0) sac = Math.max(sac, .35); },
        escapa(p) { sn('fiesta'); cartel('¡' + p.j.n + ' escapó!', 'cc-oro', 2600); ch.emite(p.x, 1.5, -L, { n: 30, col: ['#ffc93d', '#ffffff', '#fff3b0', p.j.col], vel: 4, arriba: 4, tam: .14, vida: .9 }); },
        remate(g, sale) {
          setTimeout(() => { if (fase !== 'remate') return; sn(sale ? 'que' : 'ruge'); if (sale) setTimeout(() => { if (fase === 'remate') sn('ruge'); }, 650); sac = Math.max(sac, .7); ojo.salta = 1; if (!sale) cartel(Q && g === Q ? '¡Ganó el cíclope!' : '¡Despertó!', null, 1700); }, sale ? 700 : 100);
          if (velo) velo.classList.remove('cc-on');
        },
        tramo() { cartel('¡Último tramo!', 'cc-tramo2', 1900); sn('tramo'); },
        oveja(o, que) { if (que === 'salta') { sn('bee', rr(380, 440), true); ch.emite(o.x, .3, -o.s, { n: 8, col: ['#ffffff', '#f3ede2'], vel: 2, arriba: 1.5, tam: .14, vida: .4 }); } else if (que === 'harta') sn('bee', rr(420, 470), true); },
        cierra() {
          ch.cierra(); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose()); MINI.suelta(esc); if (S) S.cierraTodo();
          if (conDom) { [hud, velo, cartelE].forEach(e => e && e.remove()); marcas.forEach(m => m.remove()); bots.forEach(b => b.b.remove()); X.dom.classList.remove('cc-raiz', 'cc-podio', 'cc-va'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        },
        sonido() { if (S) { despierta(); S.enciende(); } },
        pulsa() { for (const b of bots) b.b.classList.toggle('cc-on', !!b.p.boton && fase === 'juego'); }
      };
    }

    if (!pr) {
      V = vista();
      if (!demo) {
        X.ui.intro({ titulo: 'El Cíclope Dormido', regla: Q ? (Q.per ? 'Tú eres el cíclope. Mantén el botón para despertar y abrir el ojo: a quien vea moviéndose lo manda de regreso. Si en ' + T1 + ' segundos nadie sale de la cueva, ¡ganas tú!' : Q.j.n + ' es el cíclope. Ustedes tres caminan de puntitas hacia la luz: si uno sale antes de ' + T1 + ' segundos, gana el equipo.') : 'Mantén el botón para caminar de puntitas y suéltalo para frenar. Si el cíclope abre el ojo y te ve moviéndote, ¡te manda de regreso! Gana quien llegue primero a la luz.', accion: Q && Q.per ? 'despertar (mantener)' : 'caminar (mantener)', pista: Q && Q.per ? 'Primero gruñe y después abre el ojo; si sueltas antes, solo gruñe (sirve para asustarlos). El ojo aguanta poco abierto y luego tiene que descansar.' : 'Ojo: frenas con impulso, suelta a tiempo. Cuando deja de roncar algo va a pasar… aunque a veces solo finge. En la sombra de una oveja no te ve.', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); V.sonido(); for (const p of P) p.tE = 0; return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); fase = 'juego'; arranca(); });
        const cj = X.dom.querySelector('.mn-caja');
        if (cj) {
          // aquí no se mueve con flechas: se quita esa fila, y el dedo mantiene un botón
          cj.querySelectorAll('.mn-teclas').forEach(dv => { const f = dv.querySelectorAll('.mn-fila'); if (f.length > 1) f[0].remove(); });
          cj.querySelectorAll('.mn-nota').forEach(e => { e.textContent = e.textContent.replace('o con el dedo: arrastra y toca el botón', humanos.length > 1 ? 'o con el dedo: mantén tu botón (o tu mitad de la pantalla)' : 'o con el dedo: mantén el botón o la pantalla').replace('o tu mando: palanca y botón A', 'o tu mando: mantén el botón A'); });
          const rg = cj.querySelector('.mn-regla');
          if (rg) {
            const ley = MINI.el('div', 'cc-ley'); rg.after(ley);
            [['zzz', 'Ronca', '¡camina!'], ['ojo', 'Abre el ojo', '¡quieto, no te muevas!'], ['oveja', 'Oveja', 'en su sombra no te ve']].forEach(([ic, a, b]) => { const dv = MINI.el('div', null, null, ley); dv.innerHTML = SVG[ic]; MINI.el('b', null, a, dv); MINI.el('span', null, b, dv); });
          }
        }
      }
    }

    // los botones táctiles se iluminan mientras se mantienen
    const tickBase = tick;
    function tick2(dt) { tickBase(dt); if (V && V.pulsa) V.pulsa(); }

    return {
      escena: esc, camara: cam, fin, tick: tick2,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; oyentes.forEach(f => f()); if (V) { V.cierra(); V = null; } },
      dev: {
        P, O, C, NIV, hist, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; }, get ultimo() { return ultimo; },
        vista: () => V && V.dbg(),
        piloto(i, si = true) { if (P[i]) P[i].hum = !si && P[i].per; return P[i] && !P[i].hum; },   // prueba: una máquina maneja a la persona i (la cámara la sigue igual)
        fuerza(l) { C.cola.length = 0; for (const s of l) C.cola.push(Object.assign({}, s)); C.t = C.d; },   // prueba: lo que hará el cíclope en seguida
        lleva(i, s) { if (P[i]) { P[i].s = s; } }
      }
    };
  }
})();
