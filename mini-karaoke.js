'use strict';
/* Minijuego "Noche de Karaoke".
   Un bar de karaoke de juguete, de noche: tarima con focos, bola de espejos, público (Frida y Baileys en primera fila) y una pantalla grande.
   Todos cantan a la vez la misma canción original, "Luna de Neón" (hecha aquí con sintetizador: voz, bajo, acordes y batería).
   Cada quien tiene su carril de su color en la pantalla; las notas llegan hacia una línea: hay que tocar el botón justo cuando la nota llega
   y mantenerlo en las notas largas. ¡Perfecto! (±70 ms) vale 10, ¡Bien! (±140 ms) vale 5 y la racha multiplica (x2, x3, x4).
   El último tramo es el gran final: la canción sube un tono, vienen más notas y todo vale doble. Gana quien sume más puntos.
   Con sonido, el tiempo del juego sale del reloj de audio (lo que se está oyendo) para que las notas caigan a tiempo; sin sonido, del de cada cuadro. */
(() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, { clamp } = MINI;

  /* ---------- la canción: "Luna de Neón", en re mayor; en el gran final sube a mi ---------- */
  const BPM = 120, PB = 60 / BPM, CP = PB * 4, NC = 22, DUR = NC * CP, SUBE = 16, TG = SUBE * CP;   // 22 compases = 44 s; el gran final empieza a los 32 s
  const RAIZ = 293.66;                                                // re
  const GRADO = [-5, -3, -1, 0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];   // grado de la escala (de -2 a 12) en semitonos: GRADO[g + 2]
  const semi = g => GRADO[g + 2];
  const I = [0, 0], IV = [5, 0], V = [7, 0], VI = [9, 1];             // acordes: raíz en semitonos y si es menor
  const ACO = [I, V, VI, IV, I, V, IV, V, I, V, VI, IV, VI, IV, I, V, I, V, VI, IV, V, I];
  const PARTE = ['intro0', 'intro1', 'verso', 'verso', 'verso', 'verso', 'subida', 'subida2', 'coro', 'coro', 'coro', 'coro', 'verso2', 'verso2', 'verso2', 'verso2b', 'final', 'final', 'final', 'final', 'cierre0', 'cierre1'];
  // la melodía: [compás, tiempo, grado, duración en tiempos]; las de 1.5 tiempos o más son notas largas
  const MEL = [
    [2, 0, 6, 1], [2, 1, 5, .5], [2, 1.5, 6, .5], [2, 2, 3, 1], [2, 3, 5, 1],
    [3, 0, 4, 1.5], [3, 2, 3, .5], [3, 2.5, 2, .5], [3, 3, 1, 1],
    [4, 0, 3, 1], [4, 1, 5, 1], [4, 2, 8, 1], [4, 3, 7, .5], [4, 3.5, 6, .5],
    [5, 0, 5, 2.5], [5, 3, 5, .5], [5, 3.5, 6, .5],
    [6, 0, 6, 1], [6, 1, 5, .5], [6, 1.5, 4, .5], [6, 2, 5, 1], [6, 3, 6, 1],
    [7, 0, 7, 1], [7, 1, 8, 1], [7, 2, 9, 2],
    [8, 0, 8, 1.5], [8, 1.5, 7, .5], [8, 2, 6, 1], [8, 3, 5, 1],
    [9, 0, 5, .5], [9, .5, 6, .5], [9, 1, 7, 1], [9, 2, 9, 1], [9, 3, 8, 1],
    [10, 0, 6, 1], [10, 1, 8, .5], [10, 1.5, 9, .5], [10, 2, 10, 1], [10, 3, 9, 1],
    [11, 0, 8, 2], [11, 2.5, 6, .5], [11, 3, 5, 1],
    [12, 0, 6, .5], [12, .5, 6, .5], [12, 1, 5, 1], [12, 2, 3, .5], [12, 2.5, 5, .5], [12, 3, 6, 1],
    [13, 0, 4, 1.5], [13, 2, 5, .5], [13, 2.5, 4, .5], [13, 3, 3, 1],
    [14, 0, 3, .5], [14, .5, 5, .5], [14, 1, 8, 1], [14, 2, 7, .5], [14, 2.5, 8, .5], [14, 3, 9, 1],
    [15, 0, 9, 2], [15, 2.5, 8, .5], [15, 3, 9, .5], [15, 3.5, 10, .5],
    [16, 0, 8, 1], [16, 1, 8, .5], [16, 1.5, 7, .5], [16, 2, 6, .5], [16, 2.5, 7, .5], [16, 3, 8, 1],
    [17, 0, 5, .5], [17, .5, 6, .5], [17, 1, 7, .5], [17, 1.5, 8, .5], [17, 2, 9, 1], [17, 3, 8, .5], [17, 3.5, 7, .5],
    [18, 0, 6, .5], [18, .5, 8, .5], [18, 1, 9, .5], [18, 1.5, 8, .5], [18, 2, 10, 1], [18, 3, 9, .5], [18, 3.5, 8, .5],
    [19, 0, 8, .5], [19, .5, 9, .5], [19, 1, 10, 1], [19, 2, 9, .5], [19, 2.5, 8, .5], [19, 3, 6, .5], [19, 3.5, 7, .5],
    [20, 0, 5, 1], [20, 1, 7, 1], [20, 2, 8, 4]
  ];
  // batería por dieciseisavos: bombo, caja, platillo cerrado, platillo abierto, palmas, pandero
  const BATERIA = {
    intro0: ['x.......x.......', '................', 'x.x.x.x.x.x.x.x.', '................', '................', '................'],
    intro1: ['x...x...x...x...', '....x.......x.xx', 'x.x.x.x.x.x.x.x.', '................', '................', '................'],
    verso: ['x.....x.x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.', '................', '................', '................'],
    subida: ['x...x...x...x...', '....x.......x...', 'xxxxxxxxxxxxxxxx', '................', '................', '................'],
    subida2: ['x...x...x...x...', '....x...x.x.xxxx', 'xxxxxxxxxxxxxxxx', '................', '................', '................'],
    coro: ['x...x...x...x...', '....x.......x...', '................', '..x...x...x...x.', '....x.......x...', '................'],
    verso2: ['x.....x.x.....x.', '....x.......x...', 'x.x.x.x.x.x.x.x.', '................', '................', '.x.x.x.x.x.x.x.x'],
    verso2b: ['x.....x.x...x...', '....x...x.x.xxxx', 'x.x.x.x.x.x.x.x.', '..............x.', '................', '.x.x.x.x........'],
    final: ['x...x...x...x...', '....x.......x...', 'x.x.x.x.x.x.x.x.', '..x...x...x...x.', '....x.......x...', '.x.x.x.x.x.x.x.x'],
    cierre0: ['x...x...x...x...', 'x...x...x...x.xx', '................', '................', 'x...x...x...x...', '................'],
    cierre1: ['x...............', '................', '................', '................', '................', '................']
  };
  // bajo: x = raíz, o = una octava arriba
  const BAJOS = { intro0: 'x.......x.......', intro1: 'x.x.x.x.x.x.x.x.', verso: 'x..x..x.x..x..x.', subida: 'x.x.x.x.x.x.x.x.', subida2: 'x.x.x.x.x.x.x.x.', coro: 'x.o.x.o.x.o.x.o.', verso2: 'x..x..x.x..x..x.', verso2b: 'x..x..x.x.x.x.x.', final: 'x.o.x.o.x.o.x.o.', cierre0: 'x...x...x...x...', cierre1: 'x...............' };

  /* ---------- reglas ---------- */
  const PERF = .07, BIEN = .14, ANTES = .19;   // ventanas de acierto (s) y hasta cuánto antes un toque adelantado cuenta como fallo
  const LAT = .035;                            // lo que tarda un toque de una persona (pantalla y dedo) en llegar: se le descuenta
  const VE = 1.9;                              // segundos que se ve venir cada nota
  const SOST = .2;                             // una nota larga se puede soltar este tanto antes de que termine
  const PTS = [0, 5, 10], RACHA = [8, 16, 24]; // puntos de un fallo, un ¡Bien! y un ¡Perfecto!; racha que da x2, x3 y x4
  // Máquinas. sd = qué tan disparejo tocan (s); ses = si tocan un poco tarde; falla = se les pasa la nota; lapso = se distraen 2 o 3 notas;
  // suelta = sueltan antes las notas largas
  const NIV = [
    { sd: .082, ses: .02, falla: .09, lapso: .035, suelta: .5 },
    { sd: .05, ses: .01, falla: .03, lapso: .012, suelta: .16 },
    { sd: .036, ses: .005, falla: .012, lapso: .004, suelta: .05 }
  ];
  const NOTAS = MEL.map(([b, k, g, d], i) => {
    const t = (b * 4 + k) * PB, larga = d >= 1.5;
    return { i, b, t, dur: d * PB, fin: larga ? t + d * PB - SOST : t, f: RAIZ * Math.pow(2, (semi(g) + (b >= SUBE ? 2 : 0)) / 12), g, gran: b >= SUBE, larga, cerca: false, voc: i % 4 };
  });
  for (let i = 1; i < NOTAS.length; i++) NOTAS[i].cerca = NOTAS[i].t - NOTAS[i - 1].t < .3;
  const NN = NOTAS.length;
  const gauss = () => { let u = 0; while (u === 0) u = Math.random(); return clamp(Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random()), -3, 3); };

  /* ---------- el escenario ---------- */
  const SY0 = .62, ZJ = .3, FS = 1.1, PAR_K = 1.3, PAR_EL = .42;                              // altura de la tarima, dónde se paran y tamaño de los muñecos
  const SW = 14.2, SH = 5.6, SYc = 3.3 + SH / 2, SZ = -2.8;        // la pantalla grande: ancho, alto, centro (y, z)
  const MG = .2, TBH = .56, LBH = .56;                             // margen; alto de la banda del título y de la "letra"
  const XL = -SW / 2 + MG, XR = SW / 2 - MG, NW = 1.85, HX = XL + NW + .55, VEL = (XR - HX) / VE;
  const TY1 = SH / 2 - MG, TY0 = TY1 - TBH, LY0 = -SH / 2 + MG, LY1 = LY0 + LBH, CY1 = TY0 - .12, CY0 = LY1 + .12;

  /* ---------- sonido: un sintetizador propio (contexto compartido entre partidas) ---------- */
  let AC = null, RUIDO = null, ECO = null;
  const VOL = .62;
  function contexto() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    if (!AC) { try { AC = new C({ latencyHint: 'interactive' }); } catch (e) { try { AC = new C(); } catch (e2) { return null; } } }
    if (AC.state !== 'running' && AC.state !== 'closed') AC.resume().catch(() => {});
    return AC;
  }
  // Los instrumentos. `dest` es a dónde sale todo (las bocinas, o un contexto sin bocinas para medir).
  function banda(ac, dest) {
    if (!RUIDO || RUIDO.sampleRate !== ac.sampleRate) { RUIDO = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = RUIDO.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (!ECO || ECO.sampleRate !== ac.sampleRate) {
      const L = Math.floor(ac.sampleRate * 1.7); ECO = ac.createBuffer(2, L, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ECO.getChannelData(c); for (let i = 0; i < L; i++) { const u = i / L; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - u, 2.8) * Math.min(1, i / 300); } }
    }
    const sal = ac.createGain(), comp = ac.createDynamicsCompressor(), tope = ac.createDynamicsCompressor(), master = ac.createGain(), nodos = [sal, comp, tope, master];
    sal.gain.value = .0001; comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .2;
    tope.threshold.value = -4; tope.knee.value = 0; tope.ratio.value = 20; tope.attack.value = .001; tope.release.value = .08;   // y un tope para que nunca truene
    master.gain.value = .68;   // los compresores suben el volumen solos: aquí se baja a la altura de los demás sonidos del juego
    sal.connect(comp); comp.connect(tope); tope.connect(master); master.connect(dest || ac.destination);
    const rev = ac.createConvolver(), revG = ac.createGain(); rev.buffer = ECO; revG.gain.value = .55; rev.connect(revG); revG.connect(sal); nodos.push(rev, revG);
    const bus = (v, r) => { const g = ac.createGain(); g.gain.value = v; g.connect(sal); nodos.push(g); if (r) { const s = ac.createGain(); s.gain.value = r; g.connect(s); s.connect(rev); nodos.push(s); } return g; };
    const BAT = bus(.85, .05), BAJ = bus(.4, 0), ACO = bus(.5, .3), VOZ = bus(.5, .42), FX = bus(.5, .25), PUB = bus(.5, .35);
    const vib = ac.createOscillator(), vibG = ac.createGain(); vib.frequency.value = 5.3; vibG.gain.value = 11; vib.connect(vibG); vib.start(); nodos.push(vib, vibG);
    const osc = (tipo, f, t, fin, dst, det) => { const o = ac.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det; o.connect(dst); o.start(t); o.stop(fin); return o; };
    const gan = (dst) => { const g = ac.createGain(); g.connect(dst); return g; };
    const filtro = (tipo, f, q, dst) => { const b = ac.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; if (dst) b.connect(dst); return b; };
    function ruido(t, dur, tipo, f, q, vol, dst, f2, ataque) {
      const s = ac.createBufferSource(), fl = filtro(tipo, f, q, null), g = gan(dst);
      fl.connect(g); s.buffer = RUIDO; s.loop = true;
      if (f2) { fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur); }
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + (ataque || .003)); g.gain.exponentialRampToValueAtTime(.0004, t + dur);
      s.connect(fl); s.start(t, Math.random() * 1.5); s.stop(t + dur + .03);
    }
    const B = {
      sal, ac,
      bombo(t, v = 1) {
        const g = gan(BAT); osc('sine', 150, t, t + .4, g).frequency.exponentialRampToValueAtTime(46, t + .11);
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.95 * v, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + .36);
        ruido(t, .02, 'bandpass', 3200, .8, .32 * v, BAT);
        const k = gan(BAT); osc('triangle', 210, t, t + .07, k).frequency.exponentialRampToValueAtTime(120, t + .05);   // el golpe que se oye en bocinas chicas
        k.gain.setValueAtTime(.32 * v, t); k.gain.exponentialRampToValueAtTime(.001, t + .06);
      },
      caja(t, v = 1) {
        ruido(t, .2, 'highpass', 1100, .6, .52 * v, BAT); ruido(t, .1, 'bandpass', 2700, 1.1, .28 * v, BAT);
        const g = gan(BAT); osc('triangle', 210, t, t + .13, g).frequency.exponentialRampToValueAtTime(150, t + .08);
        g.gain.setValueAtTime(.3 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .1);
      },
      palmas(t, v = 1) { for (let i = 0; i < 3; i++) ruido(t + i * .012, i === 2 ? .17 : .022, 'bandpass', 1350, 1.3, .33 * v, BAT); },
      plato(t, abierto, v = 1) { ruido(t, abierto ? .26 : .045, 'highpass', 7400, .8, (abierto ? .26 : .22) * v, BAT); },
      pandero(t, v = 1) { ruido(t, .07, 'bandpass', 9000, 2.2, .17 * v, BAT); },
      crash(t, v = 1) { ruido(t, 1.8, 'highpass', 5600, .5, .2 * v, BAT, 3600); },
      subida(t, dur) { ruido(t, dur, 'bandpass', 320, 1.6, .16, FX, 5200, dur * .9); },
      bajo(t, f, dur, v = 1) {
        const fl = filtro('lowpass', 1300, 5, null), g = gan(BAJ); fl.connect(g);
        osc('sawtooth', f, t, t + dur + .25, fl); osc('triangle', f, t, t + dur + .25, fl, 7);
        fl.frequency.setValueAtTime(1500, t); fl.frequency.exponentialRampToValueAtTime(280, t + Math.min(.3, dur + .05));
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.46 * v, t + .006); g.gain.setTargetAtTime(.3 * v, t + .03, .08); g.gain.setTargetAtTime(.0001, t + dur, .035);
      },
      acorde(t, fs, dur, v = 1, brillo = 1) {
        const fl = filtro('lowpass', 2400 * brillo, 1, null), g = gan(ACO); fl.connect(g);
        fl.frequency.setValueAtTime(2600 * brillo, t); fl.frequency.exponentialRampToValueAtTime(650, t + dur);
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.22 * v, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
        for (const f of fs) osc('sawtooth', f, t, t + dur + .05, fl, (Math.random() - .5) * 14);
      },
      colchon(t, fs, dur, v = 1, brillo = 1) {
        const fl = filtro('lowpass', 1100 * brillo, .7, null), g = gan(ACO); fl.connect(g);
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.13 * v, t + .25); g.gain.setValueAtTime(.13 * v, t + dur); g.gain.exponentialRampToValueAtTime(.0005, t + dur + .45);
        for (const f of fs) { osc('sawtooth', f, t, t + dur + .5, fl, -8); osc('sawtooth', f, t, t + dur + .5, fl, 8); }
      },
      chispa(t, f, v = 1) { const g = gan(ACO); osc('triangle', f, t, t + .26, g); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.24 * v, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + .24); },
      // La voz que canta la melodía: dos dientes de sierra por tres filtros de vocal (a, o, e…), con vibrato. Devuelve su volumen (para callarla si nadie le atina).
      voz(t, f, dur, vocal, v = 1) {
        const F = [[730, 1090, 2440], [570, 840, 2410], [530, 1840, 2480], [660, 1250, 2550]][vocal % 4], g = gan(VOZ), fin = t + dur + .2;
        const fs = F.map((fq, q) => { const b = filtro('bandpass', fq, [6, 8, 10][q], null), gg = gan(g); b.connect(gg); gg.gain.value = [1.6, 1, .55][q]; return b; });
        const cuerpo = filtro('lowpass', 900, .5, null), gc = gan(g); cuerpo.connect(gc); gc.gain.value = .35;
        for (const det of [-6, 6]) { const o = osc('sawtooth', f * .97, t, fin, fs[0], det); o.frequency.exponentialRampToValueAtTime(f, t + .07); o.connect(fs[1]); o.connect(fs[2]); o.connect(cuerpo); vibG.connect(o.detune); }
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.5 * v, t + .035); g.gain.setValueAtTime(.5 * v, t + dur); g.gain.exponentialRampToValueAtTime(.0005, t + dur + .16);
        return g;
      },
      acierto(t, f, perf, v = 1) {
        const g = gan(FX); osc('triangle', f * 2, t, t + .2, g); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime((perf ? .16 : .1) * v, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + .18);
        if (perf) { const h = gan(FX); osc('sine', f * 4, t + .03, t + .25, h); h.gain.setValueAtTime(.0001, t + .03); h.gain.linearRampToValueAtTime(.07 * v, t + .035); h.gain.exponentialRampToValueAtTime(.0005, t + .24); }
      },
      // un gallo: la voz se cae de tono y tiembla
      desafina(t, f) {
        const fl = filtro('lowpass', 1600, 2, null), g = gan(FX), lfo = ac.createOscillator(), lg = ac.createGain(); fl.connect(g);
        const o = osc('sawtooth', f, t, t + .36, fl); o.frequency.setValueAtTime(f * 1.02, t); o.frequency.exponentialRampToValueAtTime(f * .86, t + .3);
        lfo.frequency.value = 11; lg.gain.value = 45; lfo.connect(lg); lg.connect(o.detune); lfo.start(t); lfo.stop(t + .36);
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.12, t + .02); g.gain.exponentialRampToValueAtTime(.0005, t + .32);
      },
      sube(t) { [0, 4, 7, 12].forEach((s, i) => { const g = gan(FX), f = 880 * Math.pow(2, s / 12); osc('square', f, t + i * .045, t + i * .045 + .12, g); g.gain.setValueAtTime(.0001, t + i * .045); g.gain.linearRampToValueAtTime(.035, t + i * .045 + .004); g.gain.exponentialRampToValueAtTime(.0005, t + i * .045 + .11); }); },
      brillo(t) { for (let i = 0; i < 5; i++) { const g = gan(FX), f = 1760 * Math.pow(2, [0, 4, 7, 11, 14][i] / 12); osc('sine', f, t + i * .04, t + i * .04 + .3, g); g.gain.setValueAtTime(.0001, t + i * .04); g.gain.linearRampToValueAtTime(.04, t + i * .04 + .005); g.gain.exponentialRampToValueAtTime(.0005, t + i * .04 + .28); } },
      // el público: un rumor que crece, palmas sueltas y algún silbido
      rumor(t, dur, v = 1, f = 800) { ruido(t, dur, 'bandpass', f, .9, .22 * v, PUB, f * 1.1, dur * .35); ruido(t, dur * .8, 'bandpass', f * 2.6, 1.4, .06 * v, PUB, f * 2.4, dur * .3); },
      aplauso(t, dur, v = 1) {
        const k = Math.floor(dur * 34 * v);
        for (let i = 0; i < k; i++) { const u = Math.random(), e = Math.sin(PI * Math.min(1, u * 1.15)); ruido(t + u * dur, .025 + Math.random() * .02, 'bandpass', 900 + Math.random() * 1900, 1.4, .13 * v * (.3 + .7 * e), PUB); }
      },
      silbido(t) { const g = gan(PUB), o = osc('sine', 1700, t, t + .6, g); o.frequency.linearRampToValueAtTime(2700, t + .22); o.frequency.linearRampToValueAtTime(2300, t + .5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.045, t + .05); g.gain.exponentialRampToValueAtTime(.0005, t + .55); },
      uuh(t) { const fl = filtro('bandpass', 420, 3, null), g = gan(PUB); fl.connect(g); for (const f of [180, 213, 247]) { const o = osc('sawtooth', f, t, t + .75, fl); o.frequency.exponentialRampToValueAtTime(f * .78, t + .7); } g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.22, t + .12); g.gain.exponentialRampToValueAtTime(.0005, t + .72); },
      cierra() {
        const a = ac.currentTime; try { sal.gain.cancelScheduledValues(a); sal.gain.setValueAtTime(sal.gain.value, a); sal.gain.linearRampToValueAtTime(.0001, a + .12); } catch (e) { /* ya cerrado */ }
        setTimeout(() => { try { vib.stop(); } catch (e) { /* ya parado */ } nodos.forEach(x => { try { x.disconnect(); } catch (e) { /* suelto */ } }); }, 300);
      }
    };
    return B;
  }
  // Todo lo que suena en la canción, con su tiempo: [{ t, f(tiempo del contexto) }], en orden. `voz` guarda el volumen de la voz de cada nota.
  function partitura(B, voz) {
    const E = [], ev = (t, f) => E.push({ t, f }), hz = s => RAIZ * Math.pow(2, s / 12);
    const rango = (s, lo) => { while (s >= lo + 12) s -= 12; while (s < lo) s += 12; return s; };
    for (let b = 0; b < NC; b++) {
      const pa = PARTE[b], t0 = b * CP, sub = b >= SUBE ? 2 : 0, [r, men] = ACO[b], R = r + sub, bt = BATERIA[pa], bj = BAJOS[pa];
      const tri = [R, R + (men ? 3 : 4), R + 7], med = tri.map(s => hz(rango(s, -10))), alto = tri.map(s => hz(rango(s, 7))).sort((a, c) => a - c), fb = hz(rango(R, -22));
      const colchon = med.concat([hz(rango(R, -10) + 12)]), coro = pa === 'coro' || pa === 'final';
      for (let q = 0; q < 16; q++) {
        const tt = t0 + q * PB / 4, fuerte = q % 4 === 0 ? 1 : .72;
        if (bt[0][q] === 'x') ev(tt, c => B.bombo(c, pa === 'cierre1' ? 1.15 : 1));
        if (bt[1][q] === 'x') { const v = q % 4 === 0 || q === 4 || q === 12 ? 1 : .5 + q / 40; ev(tt, c => B.caja(c, v)); }
        if (bt[2][q] === 'x') ev(tt, c => B.plato(c, false, fuerte * (pa === 'subida' || pa === 'subida2' ? .75 : 1)));
        if (bt[3][q] === 'x') ev(tt, c => B.plato(c, true));
        if (bt[4][q] === 'x') ev(tt, c => B.palmas(c));
        if (bt[5][q] === 'x') ev(tt, c => B.pandero(c, fuerte));
        if (bj[q] !== '.') { let k = q + 1; while (k < 16 && bj[k] === '.') k++; const d = Math.min(8, k - q) * PB / 4 * .88, f = bj[q] === 'o' ? fb * 2 : fb; ev(tt, c => B.bajo(c, f, d, pa === 'cierre1' ? 1.1 : 1)); }
        // acordes
        const stab = pa === 'verso' || pa === 'verso2' || pa === 'verso2b' || pa === 'intro1' ? (q === 0 || q === 6 || q === 12) : pa === 'final' ? (q % 4 === 2) : pa === 'cierre0' ? (q % 4 === 0) : (pa === 'subida' || pa === 'subida2') ? q % 2 === 0 : false;
        if (stab) ev(tt, c => B.acorde(c, med, pa === 'cierre0' ? .4 : .32, pa === 'subida' || pa === 'subida2' ? .55 : pa === 'cierre0' ? 1.2 : 1, pa === 'final' ? 1.3 : 1));
        const arp = coro ? 1 : pa === 'intro0' || pa === 'intro1' || pa === 'verso2' || pa === 'verso2b' ? (q % 2 === 0 ? 1 : 0) : 0;
        if (arp) { const k = q % 4, f = k === 3 ? alto[0] * 2 : alto[k]; ev(tt, c => B.chispa(c, f, coro ? (pa === 'final' ? .95 : .8) : .5)); }
      }
      if (pa === 'intro0' || pa === 'intro1' || pa === 'subida' || pa === 'subida2' || pa === 'coro' || pa === 'final') ev(t0, c => B.colchon(c, colchon, CP * .96, pa === 'final' ? 1.15 : pa.startsWith('intro') ? .8 : 1, pa === 'final' ? 1.4 : 1));
      if (pa === 'cierre1') { ev(t0, c => { B.colchon(c, colchon, 2.4, 1.3, 1.5); B.acorde(c, med.concat([hz(rango(R, 7))]), 1.6, 1.3, 1.4); }); }
      if (b === 8 || b === 12 || b === 16 || b === 21) ev(t0, c => B.crash(c, b === 21 ? 1.3 : 1));
      if (b === 7 || b === 15) ev(t0, c => B.subida(c, CP));
    }
    NOTAS.forEach((n, i) => ev(n.t, c => { voz[i] = B.voz(c, n.f, n.dur * .93, n.voc, n.gran ? 1.1 : 1); }));
    E.sort((a, c) => a.t - c.t); return E;
  }

  /* ---------- letreros del marcador ---------- */
  const SVG = {
    corona: '<svg viewBox="0 0 26 20"><path d="M3 17L1.6 5.5l6.4 4.6L13 2l5 8.1 6.4-4.6L23 17z" fill="#ffc93d" stroke="#b77700" stroke-width="2" stroke-linejoin="round"/></svg>',
    nota: '<svg viewBox="0 0 40 40"><rect x="2" y="12" width="36" height="16" rx="8" fill="#2a1d55"/><circle cx="14" cy="20" r="9" fill="#fff" stroke="#ec5f8f" stroke-width="3.4"/><path d="M15.5 14.5v8.2" stroke="#2a1d55" stroke-width="2.2" stroke-linecap="round"/><circle cx="13" cy="23" r="2.6" fill="#2a1d55"/><path d="M15.5 14.5c2 .4 3.2 1.4 3.4 3" fill="none" stroke="#2a1d55" stroke-width="2" stroke-linecap="round"/><rect x="29" y="12" width="3" height="16" rx="1.5" fill="#ffd23f"/></svg>',
    larga: '<svg viewBox="0 0 40 40"><rect x="2" y="12" width="36" height="16" rx="8" fill="#2a1d55"/><rect x="10" y="16" width="26" height="8" rx="4" fill="#9fd8ff" stroke="#3b82f6" stroke-width="1.6"/><circle cx="11" cy="20" r="8" fill="#fff" stroke="#3b82f6" stroke-width="3.2"/><path d="M12.4 15v7.4" stroke="#2a1d55" stroke-width="2" stroke-linecap="round"/><circle cx="10.2" cy="22.6" r="2.3" fill="#2a1d55"/></svg>',
    estrella: '<svg viewBox="0 0 40 40"><path d="M20 3.5l5 10.3 11.4 1.5-8.4 7.9 2.2 11.3L20 29l-10.2 5.5L12 23.2l-8.4-7.9L15 13.8z" fill="#ffc93d" stroke="#b77700" stroke-width="2.6" stroke-linejoin="round"/><text x="20" y="25" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-weight="700" font-size="11" fill="#7a4a00">x2</text></svg>'
  };
  const CSS = `
.ka-hud { position: absolute; left: 50%; top: max(9px, env(safe-area-inset-top, 0px)); transform: translateX(-50%); display: flex; gap: 8px; animation: ka-baja .45s cubic-bezier(.2, 1.2, .4, 1) both; }
.ka-j { position: relative; display: flex; align-items: center; gap: 7px; background: rgba(255, 251, 246, .96); border-radius: 99px; padding: 5px 9px 6px 9px; box-shadow: 0 3px 0 #d8c6ee, 0 8px 20px rgba(20, 8, 50, .4); transition: background .25s, box-shadow .25s; }
.ka-j > b { font-size: 16px; white-space: nowrap; max-width: 92px; overflow: hidden; text-overflow: ellipsis; }
.ka-pto { flex: none; display: block; width: 18px; height: 18px; border-radius: 50%; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .16), inset 0 2px 0 rgba(255, 255, 255, .45); }
.ka-num { font: 600 26px/1 Fredoka, Nunito, sans-serif; min-width: 2.35em; text-align: right; font-variant-numeric: tabular-nums; }
.ka-x { flex: none; font: 600 14px/1 Fredoka, Nunito, sans-serif; color: #fff; background: var(--c); border-radius: 99px; padding: 4px 0 5px; width: 32px; text-align: center; opacity: .0; transform: scale(.5); transition: opacity .2s, transform .28s cubic-bezier(.2, 1.7, .4, 1); box-shadow: inset 0 -2px 0 rgba(0, 0, 0, .18); transform-origin: 25% 50%; }
.ka-x.ka-on { opacity: 1; transform: scale(1); }
.ka-x.ka-max { background: linear-gradient(#ffdc64, #ffb52e); color: #5a3500; }
.ka-cor { position: absolute; left: 2px; top: -13px; width: 27px; height: 21px; transform: rotate(-16deg) scale(0); transition: transform .28s cubic-bezier(.2, 1.7, .4, 1); }
.ka-cor svg { display: block; width: 100%; height: 100%; filter: drop-shadow(0 2px 0 rgba(120, 70, 0, .35)); }
.ka-j.ka-lider { background: #fff3c9; box-shadow: 0 3px 0 #f0d98a, 0 8px 20px rgba(20, 8, 50, .4); }
.ka-j.ka-lider .ka-cor { transform: rotate(-16deg) scale(1); }
.ka-j.ka-mas .ka-num { animation: ka-mas .26s cubic-bezier(.2, 1.6, .4, 1); }
.ka-j.ka-pop .ka-x { animation: ka-pop .4s cubic-bezier(.2, 1.6, .4, 1); }
.ka-cartel { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); font: 600 min(clamp(56px, 15vh, 130px), 13vw)/1 Fredoka, Nunito, sans-serif; color: #ffd23f; -webkit-text-stroke: 10px #2a1240; paint-order: stroke fill; text-shadow: 0 9px 0 rgba(20, 8, 40, .35); white-space: nowrap; animation: ka-cartel 2.2s cubic-bezier(.2, 1.4, .4, 1) both; }
@media (max-aspect-ratio: 3/4) { .ka-cartel { white-space: normal; width: 94vw; text-align: center; text-wrap: balance; } }
.ka-ley { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0 auto 14px; max-width: 600px; }
.ka-ley div { display: grid; justify-items: center; align-content: start; gap: 1px; background: #fff; border-radius: 16px; padding: 8px 6px 8px; box-shadow: 0 3px 0 var(--borde); }
.ka-ley svg { display: block; width: 46px; height: 46px; }
.ka-ley b { font-size: 15.5px; line-height: 1.15; }
.ka-ley span { font-size: 12.5px; line-height: 1.2; color: var(--dim); text-wrap: balance; }
.ka-raiz .mn-palo { display: none !important; }
.ka-raiz .mn-aviso { top: max(64px, calc(env(safe-area-inset-top, 0px) + 58px)); }
@keyframes ka-baja { from { opacity: 0; transform: translate(-50%, -22px); } }
@keyframes ka-mas { 0% { transform: scale(1); } 45% { transform: scale(1.22); } 100% { transform: scale(1); } }
@keyframes ka-pop { 0% { transform: scale(1); } 40% { transform: translateX(4px) scale(1.4) rotate(-6deg); } 100% { transform: scale(1); } }
@keyframes ka-cartel { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.3) rotate(-6deg); } 15% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(2deg); } 25% { transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 80% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-1deg); } 100% { opacity: 0; transform: translate(-50%, -62%) scale(.92); } }
@media (max-width: 900px) { .ka-j > b { display: none; } .ka-hud { gap: 6px; } }
@media (max-height: 520px) { .ka-hud { top: max(5px, env(safe-area-inset-top, 0px)); } .ka-j { padding: 3px 7px 4px 7px; gap: 5px; } .ka-j > b { font-size: 14px; } .ka-num { font-size: 21px; } .ka-pto { width: 14px; height: 14px; } .ka-x { font-size: 12px; width: 27px; padding: 3px 0 4px; } .ka-cor { width: 22px; height: 17px; top: -10px; } .ka-ley { gap: 6px; margin-bottom: 8px; max-width: none; } .ka-ley div { grid-template-columns: auto 1fr; justify-items: start; align-items: center; column-gap: 8px; padding: 4px 8px; border-radius: 12px; text-align: left; } .ka-ley svg { width: 30px; height: 30px; grid-row: 1 / 3; } .ka-ley b { font-size: 13.5px; } .ka-ley span { font-size: 11.5px; } .ka-raiz .mn-aviso { top: 48px; } }
@media (max-aspect-ratio: 5/4) { .ka-hud { flex-wrap: wrap; justify-content: center; width: calc(100% - 16px); } .ka-ley { grid-template-columns: 1fr; } }
@media (max-aspect-ratio: 5/4) and (max-width: 480px) { .ka-hud { flex-wrap: nowrap; gap: 5px; } .ka-j { padding: 4px 9px 5px 7px; gap: 4px; } .ka-pto { width: 13px; height: 13px; } .ka-num { font-size: 20px; min-width: 2.2em; } .ka-x { position: absolute; right: -8px; top: -12px; width: 27px; font-size: 11.5px; padding: 3px 0 4px; } }
@media (prefers-reduced-motion: reduce) { .ka-hud, .ka-cartel { animation: none; } }
`;
  let hoja = null, usos = 0;

  MINI.registra({ id: 'karaoke', n: 'Noche de Karaoke', d: 'Canta en el bar: toca justo cuando la nota llega a la línea y mantén las notas largas.', crea });

  function crea(X) {
    const jug = X.jug, n = jug.length, pr = X.prueba;
    const esc = new T.Scene(), cam = new T.PerspectiveCamera(31, 16 / 9, .3, 420);
    const P = jug.map((j, i) => ({
      j, i, hum: j.humano, niv: j.niv == null ? X.nivel : clamp(j.niv | 0, 0, 2),
      pts: 0, racha: 0, maxR: 0, mult: 1, perf: 0, bien: 0, fallo: 0, k: 0, des: Math.random(), hold: null, boton: false,
      est: new Uint8Array(NN),           // cómo quedó cada nota: 0 viene, 1 acertada, 2 fallada, 3 sosteniendo, 4 soltada antes, 5 sostenida completa
      ia: { k: -1, tp: 0, va: false, tr: 0, lapso: 0 }
    }));
    const humanos = P.filter(p => p.hum);
    let fase = pr || X.demo ? 'juego' : 'intro', t = pr || X.demo ? -1.2 : -1, tv = 0, tRem = 0, hecho = false, orden = null, ganador = null, finOk, V = null, podioYa = false, pausa = false, gran = false;
    const fin = new Promise(r => { finOk = r; });
    const oida = new Uint8Array(NN), juzgadas = new Uint8Array(NN);   // por nota: si alguna persona le atinó y cuántas personas ya la tocaron

    /* ---------- reglas ---------- */
    function juzga(p, k, tipo, err) {
      const nt = NOTAS[k];
      if (tipo) {
        p.racha++; if (p.racha > p.maxR) p.maxR = p.racha;
        const m = 1 + (p.racha >= RACHA[2] ? 3 : p.racha >= RACHA[1] ? 2 : p.racha >= RACHA[0] ? 1 : 0), sube = m > p.mult;
        p.mult = m; p.pts += PTS[tipo] * m * (nt.gran ? 2 : 1);
        if (tipo === 2) p.perf++; else p.bien++;
        if (nt.larga) { p.hold = { k, fin: nt.fin, acum: 0 }; p.est[k] = 3; } else p.est[k] = 1;
        if (p.hum) oida[k] = 1;
        if (V) { V.juzga(p, k, tipo, err, 0); if (sube) V.mult(p); }
      } else {
        const r = p.racha; p.racha = 0; p.mult = 1; p.fallo++; p.est[k] = 2;
        if (V) V.juzga(p, k, 0, err, r);
      }
      if (p.hum && ++juzgadas[k] === humanos.length && !oida[k] && V) V.calla(k);
    }
    // un toque en el tiempo tp (ya corregido): le toca a la primera nota que falta
    function toca(p, tp) {
      if (p.hold || p.k >= NN) return;
      const k = p.k, d = tp - NOTAS[k].t;
      if (d >= -BIEN) { p.k++; const a = Math.abs(d); juzga(p, k, a <= PERF ? 2 : a <= BIEN ? 1 : 0, d); }
      else if (d >= -ANTES) { p.k++; juzga(p, k, 0, d); }      // demasiado pronto (antes de eso, el toque no cuenta)
    }
    function sostiene(p, h) {
      const H = p.hold; if (!H) return;
      const nt = NOTAS[H.k], x = nt.gran ? 2 : 1;
      if (t >= H.fin) { p.hold = null; p.pts += 5 * p.mult * x; p.est[H.k] = 5; if (V) V.completa(p, H.k); return; }
      if (!p.boton) { p.hold = null; p.est[H.k] = 4; if (V) V.suelta(p, H.k); return; }
      H.acum += h; while (H.acum >= PB / 4) { H.acum -= PB / 4; p.pts += p.mult * x; }
    }
    function vence(p) {
      const tt = p.hum ? t - LAT : t;
      while (p.k < NN && !p.hold && tt > NOTAS[p.k].t + BIEN) juzga(p, p.k++, 0, 1);
    }
    function planea(p) {
      const ia = p.ia, L = NIV[p.niv], nt = NOTAS[p.k], dif = (nt.gran ? 1.2 : 1) * (nt.cerca ? 1.1 : 1);
      ia.k = p.k; ia.va = true;
      if (ia.lapso > 0) { ia.lapso--; ia.va = false; }
      else if (Math.random() < L.lapso) { ia.lapso = 1 + Math.floor(Math.random() * 2); ia.va = false; }
      else if (Math.random() < L.falla * (nt.gran ? 1.6 : 1)) ia.va = false;
      ia.tp = nt.t + L.ses + gauss() * L.sd * dif;
      ia.tr = nt.larga ? (Math.random() < L.suelta ? nt.t + (nt.fin - nt.t) * (.25 + Math.random() * .55) : nt.fin + .04 + Math.random() * .15) : 0;
    }
    function maquina(p) {
      const ia = p.ia;
      if (ia.k !== p.k && p.k < NN && !p.hold) planea(p);
      if (ia.va && ia.k === p.k && t >= ia.tp) { ia.va = false; toca(p, ia.tp); }
      p.boton = !!p.hold && t < ia.tr;
    }
    // Lo que tocan las personas: el teclado y los mandos (X.ent), y además los dedos en cualquier parte de la pantalla (su mitad, si son dos).
    const dedo = P.map(() => ({ ap: false, n: 0 })), dedos = new Map();
    function persona(p, h) {
      const e = X.ent.leer(p.i), q = dedo[p.i], ap = e.ap || q.ap, a = e.a || q.n > 0;
      q.ap = false; p.boton = a; sostiene(p, h);
      if (ap && fase === 'juego') { toca(p, t - h * .5 - LAT); if (V) V.boton(p); }
    }
    function paso(h) {
      for (const p of P) {
        if (p.hum) persona(p, h); else { maquina(p); sostiene(p, h); }
        vence(p);
      }
    }
    function termina() {
      fase = 'remate'; tRem = 0;
      for (const p of P) if (p.hold) { p.est[p.hold.k] = 5; p.hold = null; }
      const l = P.slice().sort((a, b) => b.pts - a.pts || b.perf - a.perf || b.maxR - a.maxR || a.des - b.des);
      orden = l.map(p => p.i); ganador = l[0];
      if (pr) { hecho = true; finOk(orden); return; }
      V.tiempo();
    }

    /* ---------- el reloj: con sonido manda el audio ---------- */
    let AU = null;
    if (!pr && !X.demo && !(X.son && X.son.mudo)) { const ac = contexto(); if (ac) AU = reloj(ac); }
    function reloj(ac) {
      const voz = [], B = banda(ac), E = partitura(B, voz);
      let ancla = null, ie = 0, latencia = .02;
      const oido = () => {     // el momento del audio que se está oyendo ahora mismo
        latencia = clamp(ac.outputLatency || ac.baseLatency || .02, 0, .5);
        if (ac.getOutputTimestamp) { const s = ac.getOutputTimestamp(); if (s && s.contextTime > 0 && s.performanceTime > 0) { const v = s.contextTime + (performance.now() - s.performanceTime) / 1000; if (v < ac.currentTime + .03 && v > ac.currentTime - .7) return v; } }
        return ac.currentTime - latencia;
      };
      const salta = () => { while (ie < E.length && E[ie].t < t) ie++; };
      return {
        B, voz,
        avanza(h) {
          t += h;
          if (ac.state !== 'running') { ancla = null; return; }
          const a = oido();
          if (ancla === null) { ancla = a - t; salta(); return; }
          const d = a - ancla - t;
          if (Math.abs(d) > .25) { ancla = a - t; salta(); }        // un salto (la pestaña se durmió, un tirón): se sigue desde donde iba
          else t += Math.abs(d) > .03 ? d : d * .3;                 // se pega al audio sin tirones
        },
        programa() {
          if (ancla === null) return;
          const ya = ac.currentTime, lim = t + .3 + latencia;
          while (ie < E.length && E[ie].t < lim) { const e = E[ie++], c = ancla + e.t; if (c < ya - .03) continue; try { e.f(Math.max(c, ya)); } catch (er) { /* un nodo de más */ } }
        },
        ahora: () => ac.currentTime,
        vivo: () => ac.state === 'running',
        desfase: () => ancla === null ? null : oido() - ancla - t,
        latencia: () => latencia,
        enciende() { const a = ac.currentTime; B.sal.gain.cancelScheduledValues(a); B.sal.gain.setValueAtTime(Math.max(.0001, B.sal.gain.value), a); B.sal.gain.linearRampToValueAtTime(VOL, a + .4); },
        cierra() { B.cierra(); }
      };
    }
    // en el teléfono el audio solo arranca con un toque: cualquier toque lo despierta
    const despierta = () => { if (AC && AC.state !== 'running' && AC.state !== 'closed') AC.resume().catch(() => {}); };
    const oyentes = [];
    const oye = (ev, f, op) => { window.addEventListener(ev, f, op); oyentes.push(() => window.removeEventListener(ev, f, op)); };
    if (AU) ['pointerdown', 'touchend', 'keydown', 'click'].forEach(ev => oye(ev, despierta, true));
    if (humanos.length && !pr && !X.demo) {
      const fuera = tg => tg && tg.closest && tg.closest('button, .mn-caja, .mn-res');
      oye('touchstart', e => {
        const r = X.dom.getBoundingClientRect();
        for (const tc of e.changedTouches) {
          if (fuera(tc.target)) continue;
          const h = humanos.length > 1 && (tc.clientX - r.left) / r.width > .5 ? 1 : 0, p = humanos[h]; if (!p) continue;
          dedos.set(tc.identifier, p.i); dedo[p.i].ap = true; dedo[p.i].n++;
        }
      }, { passive: true });
      const suelta = e => { for (const tc of e.changedTouches) { const i = dedos.get(tc.identifier); if (i == null) continue; dedos.delete(tc.identifier); dedo[i].n = Math.max(0, dedo[i].n - 1); } };
      oye('touchend', suelta); oye('touchcancel', suelta);
      if (humanos.length === 1) {
        const p = humanos[0];
        oye('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0 || fuera(e.target)) return; dedo[p.i].ap = true; dedo[p.i].n = 1; });
        oye('pointerup', e => { if (e.pointerType === 'mouse') dedo[p.i].n = 0; });
      }
    }

    function tick(dt) {
      if (pausa) return;
      dt = Math.min(Math.max(dt, 0), .05); tv += dt;
      if (fase === 'juego') {
        if (AU) { AU.avanza(dt); AU.programa(); } else t += dt;
        if (!gran && t >= TG) { gran = true; if (V) V.gran(); }
        paso(dt);
        if (t >= DUR) termina();
      } else if (fase === 'intro' || fase === 'cuenta') for (const p of humanos) { X.ent.leer(p.i); dedo[p.i].ap = false; }
      if (fase === 'remate' && !pr) {
        tRem += dt;
        if (tRem > 3.8 && !podioYa) {
          podioYa = true;
          if (X.demo) { hecho = true; finOk(orden); }
          else X.ui.flash().then(() => { if (hecho) return; fase = 'podio'; V.podio(orden); return X.ui.resultado(orden, { nota: i => P[i].pts + ' puntos' }); }).then(() => { if (!hecho) { hecho = true; finOk(orden); } });
        }
      }
      if (V) V.cuadro(dt);
    }

    /* ---------- todo lo que se ve ---------- */
    function vista() {
      const ui = X.ui, ch = MINI.chispas(esc, 420), conDom = !X.demo;
      const ob = new T.Object3D(), col = new T.Color(), v3 = new T.Vector3(), propios = [], tmp = [];
      let W = 1280, Hh = 720, sem = 20261208, pod = null, tConf = 0, animo = 0, flashF = 0, lider = null, cartelE = null;
      const rs = () => (sem = sem * 16807 % 2147483647) / 2147483647, ra = (a, b) => a + (b - a) * rs(), elige = l => l[Math.floor(rs() * l.length)];
      const at = (o, x, y, z) => { o.position.set(x, y, z); return o; }, rt = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
      // piezas de paso: con ellas se arman los adornos, se funden en una sola malla (color en los vértices) y se tiran
      const MD = new T.MeshBasicMaterial(); propios.push(MD);
      const pz = (g, c) => { const m = new T.Mesh(g, MD); m.userData.c = c; tmp.push(g); return m; };
      const caja = (w, h, p, c, r) => pz(r ? KIT.rboxGeo(w, h, p, r * Math.min(w, h, p), 3) : new T.BoxGeometry(w, h, p), c);
      const cil = (r1, r2, h, c, k = 12) => pz(new T.CylinderGeometry(r1, r2, h, k), c);
      const bola = (r, c, k = 12) => pz(new T.SphereGeometry(r, k, Math.max(5, Math.round(k * .7))), c);
      const elip = (rx, ry, rz, c, k = 12) => { const m = bola(1, c, k); m.scale.set(rx, ry, rz); return m; };
      const cono = (r, h, c, k = 10) => pz(new T.ConeGeometry(r, h, k), c);
      const toro = (R, r, c, a = TAU, k = 18) => pz(new T.TorusGeometry(R, r, 8, k, a), c);
      const G = (...l) => { const g = new T.Group(); l.forEach(o => g.add(o)); return g; };
      function fundeGeo(g) {
        g.updateMatrixWorld(true);
        const pos = [], nor = [], cl = [], nm = new T.Matrix3(), c = new T.Color();
        g.traverse(m => {
          if (!m.isMesh) return;
          const ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = ge.attributes.position, nr = ge.attributes.normal;
          c.set(m.userData.c || '#ffffff'); nm.getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < p.count; i++) {
            v3.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v3.x, v3.y, v3.z);
            v3.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); nor.push(v3.x, v3.y, v3.z); cl.push(c.r, c.g, c.b);
          }
          if (ge !== m.geometry) ge.dispose();
        });
        tmp.forEach(q => q.dispose()); tmp.length = 0;
        const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); return o;
      }
      const mMate = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, envMapIntensity: .3 });
      const mLiso = new T.MeshStandardMaterial({ vertexColors: true, roughness: .32, envMapIntensity: .6 });
      const mLuz = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      propios.push(mMate, mLiso, mLuz);

      /* ---------- luz de noche ---------- */
      esc.background = new T.Color('#120b28'); esc.environment = X.env; esc.fog = new T.Fog('#120b28', 34, 80);
      const hemi = new T.HemisphereLight('#a99bff', '#3b2148', .95), sol = new T.DirectionalLight('#fff0de', 2.2);
      sol.position.set(3.5, 12, 15); sol.target.position.set(0, 1.2, -.6); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
      { const sc = sol.shadow.camera; sc.left = -9.5; sc.right = 9.5; sc.top = 5.5; sc.bottom = -5; sc.near = 5; sc.far = 40; }
      const luzA = new T.PointLight('#ff4fb4', 0, 20, 1.3), luzB = new T.PointLight('#45d8ff', 0, 20, 1.3); luzA.position.set(-6.4, 5.2, -1.2); luzB.position.set(6.4, 5.2, -1.2);
      esc.add(hemi, sol, sol.target, luzA, luzB);

      /* ---------- el salón: piso, pared, cortinas ---------- */
      const fijo = new T.Group(), liso = new T.Group(), luces = new T.Group(); let masM = [], NPUB0 = 0;
      {
        const pos = [], nor = [], cl = [], A = new T.Color('#3d2f75'), Bc = new T.Color('#2f245e'), L = 1.3;
        for (let i = -18; i < 18; i++) for (let j = -3; j < 16; j++) {
          const x0 = i * L, z0 = j * L, x1 = x0 + L, z1 = z0 + L, c = (i + j) & 1 ? A : Bc;
          pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0); for (let k = 0; k < 6; k++) { nor.push(0, 1, 0); cl.push(c.r, c.g, c.b); }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
        const piso = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .38, envMapIntensity: .5 })); piso.receiveShadow = true; esc.add(piso); propios.push(piso.material);
      }
      // pared de fondo con listones y cortinas de terciopelo a los lados
      fijo.add(at(caja(46, 16, .3, '#241a4e'), 0, 8, -3.6));
      for (let x = -22; x <= 22; x += .9) fijo.add(at(caja(.42, 16, .12, Math.round(x / .9) & 1 ? '#2b2060' : '#2f2368'), x, 8, -3.42));
      for (const s of [-1, 1]) {
        for (let k = 0; k < 16; k++) { const x = s * (7.75 + k * .4); fijo.add(at(cil(.27, .3, 11.5, k & 1 ? '#a3175b' : '#c02470', 10), x, 5.75, -3.05 + (k & 1) * .14)); }
        fijo.add(at(caja(6.6, .18, .5, '#f2c14e', .4), s * 10.9, 2.0, -2.8), at(bola(.2, '#f2c14e', 10), s * 7.85, 2.0, -2.55));
      }

      /* ---------- la tarima ---------- */
      const TX = 6.9, TZ0 = -3.4, TZ1 = 1.95;
      liso.add(at(caja(TX * 2, SY0, TZ1 - TZ0, '#1f1940', .12), 0, SY0 / 2, (TZ0 + TZ1) / 2));
      liso.add(at(caja(TX * 2 - .2, .05, TZ1 - TZ0 - .2, '#2a2258'), 0, SY0 + .005, (TZ0 + TZ1) / 2));
      liso.add(at(caja(TX * 2 + .06, .08, .12, '#f2c14e', .4), 0, SY0 - .02, TZ1 + .01));
      for (const s of [-1, 1]) liso.add(at(caja(.12, .08, TZ1 - TZ0, '#f2c14e', .4), s * (TX + .01), SY0 - .02, (TZ0 + TZ1) / 2));
      // escalones al frente
      liso.add(at(caja(2.4, .22, .5, '#2a2252', .2), 0, .11, TZ1 + .27), at(caja(2.4, .42, .3, '#2a2252', .2), 0, .21, TZ1 + .12));
      // las bocinas grandes a los lados (en el piso) y los monitores de cada cantante
      const WOOF = [];
      for (const s of [-1, 1]) {
        const x = s * 8.35, z = .5;
        liso.add(at(caja(1.6, 1.7, 1.2, '#1d1a29', .12), x, .85, z), at(caja(1.3, 1.15, 1.05, '#1d1a29', .12), x, 2.28, z), at(caja(1.66, .08, 1.26, '#f2c14e', .4), x, 1.71, z));
        WOOF.push([x, .85, z + .61, .5], [x - .3, 2.42, z + .53, .27], [x + .3, 2.42, z + .53, .27], [x, 2.0, z + .53, .16]);
        // dos focos móviles encima de cada torre
        for (const d of [-.32, .32]) liso.add(at(cil(.2, .2, .1, '#2a2638', 12), x + d, 2.91, z), at(rt(cil(.13, .17, .3, '#3b3850', 12), -.25, 0, 0), x + d, 3.12, z));
      }
      // las mesitas del público con sus bebidas
      const MESAS = [[-4.6, 4.2], [0, 4.6], [4.6, 4.2], [-2.4, 6.6], [2.4, 6.6], [-7.4, 6.2], [7.4, 6.2]];
      // más mesas atrás: solo se ven con el celular parado (ahí la cámara mira el salón desde más arriba y sin ellas quedaba piso vacío)
      const MESAS2 = [[-4.8, 9.1], [0, 9.3], [4.8, 9.1], [-2.4, 11.6], [2.4, 11.6], [-7.2, 11.2], [7.2, 11.2], [-4.8, 13.9], [0, 14.1], [4.8, 13.9]], NM = MESAS.length;
      const masT = new T.Group(), masL = new T.Group();
      const TAPAS = ['#5fd3b6', '#ff7a6b', '#ffd166', '#8fb8ff', '#ff9ad1', '#b4f08c', '#ffb38a'];
      MESAS.concat(MESAS2).forEach(([x, z], i) => {
        const tapa = TAPAS[i % TAPAS.length], liso2 = i < NM ? liso : masT, luces2 = i < NM ? luces : masL;
        liso2.add(at(cil(.66, .66, .08, tapa, 24), x, .8, z), at(cil(.62, .62, .03, '#ffffff', 24), x, .845, z), at(cil(.07, .09, .76, '#d9dde6', 8), x, .4, z), at(cil(.36, .4, .05, '#d9dde6', 16), x, .03, z));
        for (let k = 0; k < 3; k++) {
          const a = k * 2.1 + i, cx = x + Math.cos(a) * .32, cz = z + Math.sin(a) * .28, cc = ['#ff5c8a', '#ffd23f', '#3fd8c6', '#a66bf0'][(i + k) % 4];
          liso2.add(at(cil(.075, .06, .2, cc, 8), cx, .96, cz), at(rt(cil(.012, .012, .26, '#ffffff', 5), .3, 0, .25), cx + .03, 1.1, cz));
        }
        luces2.add(at(cil(.07, .07, .1, '#ffcf6e', 8), x + .05, .92, z - .1));
      });
      // la pantalla grande: marco, borde cromado y foquitos alrededor
      liso.add(at(caja(SW + .7, SH + .7, .36, '#17132c', .1), 0, SYc, SZ - .2));
      liso.add(at(caja(SW + .16, .08, .1, '#d8dde6', .4), 0, SYc + SH / 2 + .06, SZ + .02), at(caja(SW + .16, .08, .1, '#d8dde6', .4), 0, SYc - SH / 2 - .06, SZ + .02));
      for (const s of [-1, 1]) liso.add(at(caja(.08, SH + .2, .1, '#d8dde6', .4), s * (SW / 2 + .06), SYc, SZ + .02));
      // tubo de neón rosa alrededor de la pantalla
      {
        const w = SW / 2 + .42, h = SH / 2 + .42, r = .35, sh = new T.Shape();
        sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.absarc(w - r, -h + r, r, -PI / 2, 0); sh.lineTo(w, h - r); sh.absarc(w - r, h - r, r, 0, PI / 2); sh.lineTo(-w + r, h); sh.absarc(-w + r, h - r, r, PI / 2, PI); sh.lineTo(-w, -h + r); sh.absarc(-w + r, -h + r, r, PI, PI * 1.5);
        const pts = sh.getSpacedPoints(120).map(p => new T.Vector3(p.x, p.y + SYc, SZ + .02)); pts.pop();
        luces.add(pz(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 240, .045, 6, true), '#ff6ac1'));
      }
      // el riel de focos del techo
      liso.add(at(caja(19, .14, .14, '#b8bfcc'), 0, 9.75, -.6), at(caja(19, .14, .14, '#b8bfcc'), 0, 9.75, -1.4));
      for (let x = -9; x <= 9; x += 1.5) liso.add(at(rt(caja(.06, .06, .9, '#b8bfcc'), 0, 0, 0), x, 9.75, -1));
      const BOLA = [-6.1, 8.75, -.6];   // la bola de espejos: se acomoda en la esquina de arriba según la forma de la pantalla (ver encuadra)

      /* los cantantes: dónde se para cada quien, su monitor y su plato de luz */
      const XS = n === 2 ? [-1.6, 1.6] : n === 3 ? [-2.5, 0, 2.5] : [-3.3, -1.1, 1.1, 3.3];
      const monG = G();
      XS.forEach(x => {
        const m = G(at(caja(1, .4, .62, '#1d1a29', .25), 0, .2, 0), at(caja(.82, .26, .04, '#4a4760', .3), 0, .22, .31));
        m.rotation.x = -.42; m.position.set(x, SY0, 1.38); monG.add(m);
      });
      const XP = n === 2 ? [-3.6, 3.6] : n === 3 ? [-4.5, 4.5] : [-5.3, 5.3];   // Frida y Baileys, sentadas al frente de la tarima

      {
        // la pared y las cortinas: mucha pantalla y nada de sombras encima, así que van con un material más barato
        const mFondo = new T.MeshLambertMaterial({ vertexColors: true }); propios.push(mFondo);
        const mf = new T.Mesh(fundeGeo(fijo), mFondo); esc.add(mf);
        const ml = new T.Mesh(fundeGeo(liso), mLiso); ml.receiveShadow = true; ml.castShadow = true; esc.add(ml);
        const mz = new T.Mesh(fundeGeo(luces), mLuz); esc.add(mz);
        masM = [new T.Mesh(fundeGeo(masT), mLiso), new T.Mesh(fundeGeo(masL), mLuz)]; masM.forEach(m => { m.visible = false; esc.add(m); });
      }
      const monitores = new T.Mesh(fundeGeo(monG), mLiso); monitores.castShadow = true; esc.add(monitores);   // aparte: en el podio se quitan

      /* ---------- foquitos: los del marco de la pantalla y los del frente de la tarima ---------- */
      const FOCOS = [];
      { const w = SW / 2 + .2, h = SH / 2 + .2, k = Math.round(w * 2 / .55); for (let i = 0; i <= k; i++) { const x = -w + i * w * 2 / k; FOCOS.push([x, SYc + h, SZ + .02, 0], [x, SYc - h, SZ + .02, 0]); } const kv = Math.round(h * 2 / .55); for (let i = 1; i < kv; i++) { const y = SYc - h + i * h * 2 / kv; FOCOS.push([-w, y, SZ + .02, 0], [w, y, SZ + .02, 0]); } }
      for (let x = -TX + .35; x <= TX - .3; x += .5) FOCOS.push([x, .32, TZ1 + .05, 1]);
      const focos = new T.InstancedMesh(new T.SphereGeometry(.075, 8, 6), new T.MeshBasicMaterial({ toneMapped: false }), FOCOS.length);
      FOCOS.forEach((q, i) => { ob.position.set(q[0], q[1], q[2]); ob.updateMatrix(); focos.setMatrixAt(i, ob.matrix); focos.setColorAt(i, col.set('#fff3c4')); });
      esc.add(focos);
      const woof = new T.InstancedMesh(fundeGeo(G(rt(cil(1, .55, .22, '#3b3850', 18), PI / 2, 0, 0), at(bola(.3, '#9aa0ad', 10), 0, 0, .06), rt(toro(1, .1, '#2a2838', TAU, 22), 0, 0, 0))), mLiso, WOOF.length);
      woof.frustumCulled = false; woof.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(woof);

      /* ---------- brillos: una sola malla para charcos de luz, destellos de la bola y halos ---------- */
      const NG = 220, gGl = new T.PlaneGeometry(1, 1), aGl = new T.InstancedBufferAttribute(new Float32Array(NG * 4), 4); aGl.setUsage(T.DynamicDrawUsage); gGl.setAttribute('aC', aGl);
      const mGl = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: 'attribute vec4 aC; varying vec2 vU; varying vec4 vC; void main(){ vU = uv * 2. - 1.; vC = aC; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float r = length(vU); float a = smoothstep(1., .0, r); a = a * a * (.55 + .45 * smoothstep(.5, .0, r)); if (a * vC.a < .003) discard; gl_FragColor = vec4(vC.rgb * a * vC.a, 1.); }'
      });
      const glow = new T.InstancedMesh(gGl, mGl, NG); glow.frustumCulled = false; glow.instanceMatrix.setUsage(T.DynamicDrawUsage); glow.count = 0; glow.renderOrder = 2; esc.add(glow);
      let ng = 0;
      function brillo(x, y, z, sx, sy, rx, ry, c, a) {
        if (ng >= NG) return;
        ob.position.set(x, y, z); ob.rotation.set(rx, ry, 0); ob.scale.set(sx, sy, 1); ob.updateMatrix(); glow.setMatrixAt(ng, ob.matrix);
        aGl.setXYZW(ng, c.r, c.g, c.b, a); ng++;
      }

      /* ---------- haces de luz: los focos de las torres de bocinas barren hacia arriba; al final, uno cae sobre quien ganó ---------- */
      const NH = 5, gHaz = new T.CylinderGeometry(.06, 1, 1, 12, 1, true).translate(0, -.5, 0), aHz = new T.InstancedBufferAttribute(new Float32Array(NH * 4), 4); aHz.setUsage(T.DynamicDrawUsage); gHaz.setAttribute('aC', aHz);
      const mHaz = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: 'attribute vec4 aC; varying vec4 vC; varying float vY; varying float vF; void main(){ vC = aC; vY = -position.y; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vec3 nw = normalize(mat3(modelMatrix * instanceMatrix) * vec3(position.x, 0., position.z)); vF = abs(dot(nw, normalize(cameraPosition - w.xyz))); gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: 'varying vec4 vC; varying float vY; varying float vF; void main(){ float a = pow(vF, 1.4) * (1. - vY) * smoothstep(0., .08, vY) * vC.a * 1.7; gl_FragColor = vec4(vC.rgb * a, 1.); }'
      });
      const haz = new T.InstancedMesh(gHaz, mHaz, NH); haz.frustumCulled = false; haz.instanceMatrix.setUsage(T.DynamicDrawUsage); haz.renderOrder = 1; esc.add(haz);
      const HAZ = [], ABAJO = new T.Vector3(0, -1, 0), dirH = new T.Vector3();
      for (const s of [-1, 1]) for (const d of [-.32, .32]) HAZ.push({ x: s * 8.35 + d, y: 3.2, z: .5, s, f: (d + 1) * 2.3 + (s > 0 ? 1.1 : 0) });
      const NK = ['n0', 'n1', 'n2', 'n3'], XK = ['', 'x1', 'x2', 'x3', 'x4'];
      const CONF = ['#ffd23f', '#ff4fb4', '#45d8ff', '#4dffa8', '#ffffff', '#a66bf0'], ZP = -.55;
      const PAL = ['#ff4fb4', '#45d8ff', '#ffd23f', '#a66bf0', '#4dffa8', '#ff8a3c'].map(c => new T.Color(c));

      /* ---------- la bola de espejos ---------- */
      const gBola = new T.IcosahedronGeometry(.62, 2).toNonIndexed(); gBola.computeVertexNormals();
      const bolaE = new T.Mesh(gBola, new T.MeshStandardMaterial({ color: '#e8edf6', metalness: 1, roughness: .16, flatShading: true, envMapIntensity: 1.4, emissive: '#3a3470', emissiveIntensity: .5 }));
      const cadena = new T.Mesh(new T.CylinderGeometry(.03, .03, 20, 5).translate(0, 10.55, 0), mLiso), bolaG = new T.Group();
      bolaG.add(bolaE, cadena); bolaG.position.set(BOLA[0], BOLA[1], BOLA[2]); esc.add(bolaG); propios.push(bolaE.material);
      const MOTAS = []; for (let i = 0; i < 90; i++) { const u = rs() * 1.7 - .95, a = rs() * TAU; MOTAS.push({ a, y: u, c: i % 6 }); }

      /* ---------- el público: frijolitos de colores sentados a las mesas, de espaldas ---------- */
      const PUB = [];
      MESAS.concat(MESAS2).forEach(([x, z], i) => { if (i === NM) NPUB0 = PUB.length; const k = i < 3 || i >= NM ? 3 : 2; for (let q = 0; q < k; q++) { const a = (q - (k - 1) / 2) * .9; PUB.push({ x: x + Math.sin(a) * 1.05, z: z + Math.cos(a) * .95, ry: a + PI, c: elige(['#ff9ab3', '#8fd3ff', '#ffd27a', '#b4f08c', '#c9a7ff', '#ffb38a', '#7ee0d2', '#ff7a7a']), piel: elige(['#f3cba9', '#d9a273', '#f9dcc8', '#b97a52', '#efc6a4']), pelo: elige(['#2a1d1a', '#5a3b2a', '#e6bd52', '#c4451f', '#1d1d24']), f: rs() * TAU, v: .8 + rs() * .5 }); } });
      const gCuerpo = fundeGeo(G(at(elip(.36, .44, .3, '#ffffff'), 0, .98, 0), at(cil(.3, .3, .1, '#ffffff', 12), 0, .66, 0)));
      const gCabeza = fundeGeo(G(at(bola(.29, '#ffffff', 14), 0, 1.62, 0))), gPelo = fundeGeo(G(at(elip(.305, .21, .31, '#ffffff', 14), 0, 1.73, -.035), at(elip(.24, .2, .12, '#ffffff', 10), 0, 1.6, -.22)));
      const gBanco = fundeGeo(G(at(cil(.3, .3, .1, '#ffffff', 14), 0, .58, 0), at(cil(.04, .04, .55, '#c9ced8', 6), 0, .28, 0)));
      const pubC = new T.InstancedMesh(gCuerpo, mMate, PUB.length), pubH = new T.InstancedMesh(gCabeza, mMate, PUB.length), pubP = new T.InstancedMesh(gPelo, mMate, PUB.length), pubB = new T.InstancedMesh(gBanco, mLiso, PUB.length);
      const gBarra = new T.CylinderGeometry(.035, .035, .55, 6).translate(0, .27, 0), pubL = new T.InstancedMesh(gBarra, new T.MeshBasicMaterial({ toneMapped: false }), PUB.length);
      PUB.forEach((q, i) => { pubC.setColorAt(i, col.set(q.c)); pubH.setColorAt(i, col.set(q.piel)); pubP.setColorAt(i, col.set(q.pelo)); pubB.setColorAt(i, col.set(elige(TAPAS))); pubL.setColorAt(i, col.set(elige(['#ff5fd2', '#5ff2ff', '#b6ff5f', '#ffe55f']))); ob.position.set(q.x, 0, q.z); ob.rotation.set(0, q.ry, 0); ob.updateMatrix(); pubB.setMatrixAt(i, ob.matrix); });
      for (const m of [pubC, pubH, pubP, pubL]) { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); esc.add(m); }
      esc.add(pubB);

      /* ---------- Frida (la beagle de Lucho) y Baileys (la perrita blanca de Yorka) ---------- */
      function perra(tipo) {
        const g = new T.Group(), cu = new T.Group(), ca = new T.Group(), co = new T.Group();
        if (tipo === 'frida') {
          const CA = '#c98042', BL = '#fffaf0', NE = '#2a2326', OR = '#8a4a22';
          cu.add(at(elip(.24, .27, .22, CA), 0, .34, -.04), at(elip(.2, .2, .16, NE), 0, .42, -.12), at(elip(.17, .22, .1, BL), 0, .33, .13));
          for (const s of [-1, 1]) cu.add(at(cil(.055, .05, .3, BL, 8), s * .1, .15, .1), at(elip(.065, .045, .085, BL), s * .1, .02, .14), at(elip(.1, .09, .16, CA), s * .17, .12, -.08), at(elip(.06, .04, .1, BL), s * .18, .03, .04));
          ca.add(at(elip(.19, .18, .19, CA), 0, 0, 0), at(elip(.1, .09, .14, BL), 0, -.05, .15), at(elip(.04, .14, .05, BL), 0, .07, .13), at(bola(.045, NE, 8), 0, -.02, .29), at(bola(.032, NE, 8), .08, .05, .15), at(bola(.032, NE, 8), -.08, .05, .15));
          for (const s of [-1, 1]) ca.add(at(rt(elip(.05, .19, .11, OR), 0, 0, s * .16), s * .18, -.06, .0));
          co.add(at(cil(.03, .045, .3, CA, 7), 0, .15, 0), at(elip(.045, .07, .045, BL), 0, .32, 0));
        } else {
          const b = '#ffffff', b2 = '#f1ece2', NE = '#22202a';
          cu.add(at(elip(.27, .3, .25, b), 0, .34, -.04), at(bola(.16, b2), .13, .44, -.14), at(bola(.16, b2), -.13, .44, -.12), at(bola(.17, b), 0, .5, .05), at(bola(.15, b2), 0, .26, .14));
          for (const s of [-1, 1]) cu.add(at(cil(.065, .06, .26, b, 8), s * .1, .13, .12), at(bola(.08, b2), s * .1, .03, .15), at(bola(.13, b), s * .17, .12, -.08));
          cu.add(at(caja(.32, .05, .3, '#ff8fb1', .4), 0, .56, .02));
          ca.add(at(bola(.22, b), 0, 0, 0), at(bola(.12, b2), .13, .13, -.02), at(bola(.12, b2), -.13, .13, -.02), at(bola(.11, b), 0, .17, .02), at(elip(.11, .09, .11, b2), 0, -.06, .17), at(bola(.048, NE, 8), 0, -.03, .27), at(bola(.04, NE, 8), .085, .05, .17), at(bola(.04, NE, 8), -.085, .05, .17));
          for (const s of [-1, 1]) ca.add(at(elip(.08, .15, .09, b2), s * .2, -.02, -.02));
          ca.add(at(caja(.06, .02, .08, '#ff8fb1'), 0, -.12, .2));
          co.add(at(bola(.12, b), 0, .05, -.04), at(bola(.09, b2), 0, .14, -.1));
        }
        const mc = new T.Mesh(fundeGeo(cu), mMate), mh = new T.Mesh(fundeGeo(ca), mMate), mt = new T.Mesh(fundeGeo(co), mMate);
        mc.castShadow = mh.castShadow = mt.castShadow = true;
        const cab = new T.Group(); cab.add(mh); cab.position.set(0, tipo === 'frida' ? .66 : .72, .06); const cola = new T.Group(); cola.add(mt); cola.position.set(0, .22, -.26); cola.rotation.x = -.6;
        g.add(mc, cab, cola); return { g, cab, cola };
      }
      const PERRAS = [perra('baileys'), perra('frida')];
      // cada una en su cojín (el cojín va con ella si se mueve)
      PERRAS.forEach((q, k) => {
        const m = new T.Mesh(fundeGeo(G(at(caja(.76, .11, .64, k ? '#3b82f6' : '#ff8fb1', .45), 0, .055, 0))), mMate); m.receiveShadow = true; q.g.add(m);
        q.g.position.set(XP[k], SY0, 1.32); q.g.rotation.y = -Math.sign(XP[k]) * .38; q.g.scale.setScalar(1.25); esc.add(q.g);
      });

      /* ---------- el atlas de letreros: juicios, multiplicadores, notitas y los nombres ---------- */
      const LHc = Math.min(1.25, (CY1 - CY0 - (n - 1) * .1) / n);   // alto de cada carril de la pantalla
      const AT = {}, cvA = document.createElement('canvas'); cvA.width = cvA.height = 512;
      {
        const c = cvA.getContext('2d'), F = '"Fredoka", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
        const pon = (k, x, y, w, h) => { AT[k] = [x / 512, 1 - (y + h) / 512, w / 512, h / 512, w / h]; };
        const texto = (s, x, y, w, h, tam, relleno, borde, bw) => {
          c.save(); c.font = `600 ${tam}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
          let k = 1; const mw = c.measureText(s).width; if (mw > w - bw * 2) k = (w - bw * 2) / mw;
          c.translate(x + w / 2, y + h / 2 + tam * .04); c.scale(k, k);
          if (bw) { c.lineWidth = bw; c.strokeStyle = borde; c.strokeText(s, 0, 0); }
          c.fillStyle = relleno; c.fillText(s, 0, 0); c.restore();
        };
        texto('¡Perfecto!', 0, 0, 320, 84, 60, '#ffd23f', '#2a1240', 13); pon('perf', 0, 0, 320, 84);
        texto('¡Bien!', 320, 0, 192, 84, 60, '#8ff0ff', '#2a1240', 13); pon('bien', 320, 0, 192, 84);
        texto('Fallo', 0, 88, 200, 84, 56, '#ff8a8a', '#2a1240', 13); pon('fallo', 0, 88, 200, 84);
        [['x2', '#ffffff'], ['x3', '#ffffff'], ['x4', '#ffd23f']].forEach(([s, f], k) => { texto(s, 200 + k * 100, 88, 100, 84, 58, f, '#2a1240', 12); pon(s, 200 + k * 100, 88, 100, 84); });
        // ♪ y ♫ dibujados a mano (blancos, se tiñen)
        const corchea = (x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(-6, 18, 11, 8.5, -.42, 0, TAU); c.fill(); c.fillRect(2.5, -24, 5, 42); c.beginPath(); c.moveTo(7.5, -24); c.bezierCurveTo(14, -20, 22, -12, 17, 2); c.bezierCurveTo(16, -6, 12, -10, 7.5, -10); c.fill(); c.restore(); };
        corchea(40, 214, 1.15); pon('nota', 0, 176, 80, 80);
        c.save(); c.translate(120, 216); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(-16, 14, 10, 7.5, -.42, 0, TAU); c.fill(); c.beginPath(); c.ellipse(14, 9, 10, 7.5, -.42, 0, TAU); c.fill(); c.fillRect(-9.5, -22, 4.5, 36); c.fillRect(20.5, -27, 4.5, 36); c.beginPath(); c.moveTo(-9.5, -22); c.lineTo(25, -27); c.lineTo(25, -17); c.lineTo(-9.5, -12); c.fill(); c.restore(); pon('notas', 80, 176, 80, 80);
        // estrella
        c.save(); c.translate(200, 216); c.fillStyle = '#ffffff'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i & 1 ? 15 : 34; c[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, -Math.cos(a) * r + 3); } c.closePath(); c.fill(); c.restore(); pon('estr', 160, 176, 80, 80);
        // los nombres, en una pastilla de su color
        jug.forEach((j, k) => {
          const y = 264 + k * 62, w = 300, h = 56;
          c.save(); c.fillStyle = '#ffffff'; c.beginPath(); if (c.roundRect) c.roundRect(4, y + 2, w - 8, h - 4, 26); else c.rect(4, y + 2, w - 8, h - 4); c.fill();
          c.fillStyle = j.col; c.beginPath(); if (c.roundRect) c.roundRect(9, y + 7, w - 18, h - 14, 21); else c.rect(9, y + 7, w - 18, h - 14); c.fill(); c.restore();
          texto(j.n, 14, y, w - 28, h, 38, '#ffffff', 'rgba(30, 10, 50, .55)', 7); pon('n' + k, 0, y, w, h);
        });
      }
      // lo que cabe a la izquierda de la diana de cada carril: el nombre, o el juicio cuando toca
      const AX0 = -SW / 2 + .14, AX1 = HX - LHc * .38 - .1, AXC = (AX0 + AX1) / 2, AW = AX1 - AX0;
      const HN = jug.map((j, k) => Math.min(LHc * .42, .4, AW / AT['n' + k][4])), HJ = Math.min(LHc * .62, .62, AW / (AT.perf[4] * 1.15));
      const txA = new T.CanvasTexture(cvA); txA.colorSpace = T.SRGBColorSpace; txA.anisotropy = 4;
      // el título de la canción y el del gran final
      const cvT = document.createElement('canvas'); cvT.width = 512; cvT.height = 128;
      {
        const c = cvT.getContext('2d'), F = '"Fredoka", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
        c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round';
        c.font = `600 40px ${F}`; c.shadowColor = '#ff4fb4'; c.shadowBlur = 14; c.fillStyle = '#ffffff'; c.fillText('♪ Luna de Neón ♪', 10, 34);
        c.shadowColor = '#ffae00'; c.shadowBlur = 14; c.fillStyle = '#ffe27a'; c.font = `600 38px ${F}`; c.fillText('★ ¡Gran final! Puntos x2', 10, 98);
      }
      const txT = new T.CanvasTexture(cvT); txT.colorSpace = T.SRGBColorSpace; txT.anisotropy = 4;
      propios.push(txA, txT);

      /* ---------- la pantalla: fondo, carriles, línea, avance y la "letra" (solo barras de colores) ---------- */
      const NL = n, LH = LHc, LT = NL * LH + (NL - 1) * .1, LTOP = (CY0 + CY1) / 2 + LT / 2;
      const LY = []; for (let k = 0; k < NL; k++) LY.push(LTOP - LH / 2 - k * (LH + .1));
      const RN = LH * .5 * .66;    // radio de la cabeza de una nota
      const U = {
        uT: { value: 0 }, uBt: { value: 0 }, uGran: { value: 0 }, uProg: { value: 0 }, uModo: { value: 0 }, uN: { value: NL }, uTitK: { value: 0 },
        uS: { value: new T.Vector2(SW, SH) }, uX: { value: new T.Vector4(XL, HX, XR, VEL) }, uB: { value: new T.Vector4(TY0, TY1, LY0, LY1) },
        uCol: { value: [0, 1, 2, 3].map(k => new T.Color(jug[k] ? jug[k].col : '#ffffff')) },
        uL: { value: [0, 1, 2, 3].map(k => new T.Vector4(LY[k] || 0, LH / 2, 0, 0)) }, uF: { value: [0, 1, 2, 3].map(() => new T.Vector4(1, 0, 1, 0)) },
        uLe: { value: Array.from({ length: 16 }, () => new T.Vector4()) }, uLeX: { value: new T.Vector4(XL + .25, XR - .25, 0, 0) },
        uFiesta: { value: new T.Color('#ffd23f') }, uTit: { value: txT }
      };
      const mPan = new T.ShaderMaterial({
        uniforms: U, extensions: { derivatives: true },
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `
          #define PB ${PB.toFixed(4)}
          #define GRANU ${(TG / DUR).toFixed(4)}
          uniform float uT, uBt, uGran, uProg, uModo, uN, uTitK;
          uniform vec2 uS; uniform vec4 uX, uB, uLeX; uniform vec3 uCol[4]; uniform vec4 uL[4], uF[4], uLe[16]; uniform vec3 uFiesta; uniform sampler2D uTit;
          varying vec2 vU;
          float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
          float lin(float d, float w, float aa){ return smoothstep(w + aa, w - aa, abs(d)); }
          void main(){
            vec2 q = (vU - .5) * uS;
            float aa = max(fwidth(q.x), fwidth(q.y)) * .85 + 1e-4;
            vec3 c = mix(vec3(.03, .025, .085), vec3(.085, .045, .17), vU.y);
            float h = sin(q.x * .45 + uT * .6) * sin(q.y * 1.1 - uT * .35 + q.x * .2);
            c += vec3(.045, .02, .08) * h * h + vec3(.05, .025, .09) * uBt * .45;
            c = mix(c, c * vec3(1.3, 1.05, .55) + vec3(.05, .035, 0.), uGran * .7);
            if (uModo > .5) {
              vec2 cq = q - vec2(0., -.8);
              float an = atan(cq.y, cq.x), r = length(cq), ray = smoothstep(-.1, .1, sin(an * 9. + uT * .7));
              vec3 bg = vec3(.06, .035, .14), f = mix(bg, mix(bg, uFiesta, .5), ray * (1. - smoothstep(1.5, 9., r) * .6));
              f += uFiesta * .5 * exp(-r * .45);
              vec2 cg = q * 1.4, ce = floor(cg); float h = fract(sin(dot(ce, vec2(12.9898, 78.233))) * 43758.5453);
              vec2 lc = fract(cg) - .5 - (vec2(fract(h * 7.1), fract(h * 13.3)) - .5) * .5;
              float tw = pow(max(0., sin(uT * 2.2 + h * 40.)), 10.) * step(.55, h);
              f += vec3(1., .95, .8) * tw * (smoothstep(.08, 0., length(lc)) + smoothstep(.025, 0., abs(lc.x)) * smoothstep(.22, 0., abs(lc.y)) + smoothstep(.025, 0., abs(lc.y)) * smoothstep(.22, 0., abs(lc.x)));
              gl_FragColor = vec4(f, 1.);
              #include <colorspace_fragment>
              return;
            }
            // título y avance de la canción
            if (q.y > uB.x - .05) {
              float th = uB.y - uB.x, tw = th * 7.6;
              vec2 tu = vec2((q.x - uX.x) / tw, (q.y - uB.x) / th);
              if (tu.x >= 0. && tu.x <= 1. && tu.y >= 0. && tu.y <= 1.) { vec4 a = texture2D(uTit, vec2(tu.x, .5 + tu.y * .5)), b = texture2D(uTit, vec2(tu.x, tu.y * .5)); vec4 tt = mix(a, b, uTitK); c = mix(c, tt.rgb, tt.a); }
              float px0 = uX.x + tw + .3, px1 = uX.z, py = (uB.x + uB.y) * .5, u = (q.x - px0) / (px1 - px0);
              float db = rbox(q - vec2((px0 + px1) * .5, py), vec2((px1 - px0) * .5, .085), .085), kb = smoothstep(aa, -aa, db), gz = step(GRANU, u);
              vec3 fb = mix(vec3(.17, .13, .32), vec3(.36, .27, .06), gz), pc = mix(mix(vec3(1., .36, .72), vec3(.3, .86, 1.), u), vec3(1., .82, .22), gz);
              c = mix(c, mix(fb, pc, step(u, uProg)), kb);
              float dd = length(q - vec2(mix(px0, px1, uProg), py)); c = mix(c, vec3(1.), smoothstep(.15 + aa, .15 - aa, dd));
            }
            // la "letra": barras que se van llenando con la canción
            if (q.y < uB.w + .05) {
              float y0 = uB.z, y1 = uB.w, hh = y1 - y0;
              float ds = rbox(q - vec2((uLeX.x + uLeX.y) * .5, (y0 + y1) * .5), vec2((uLeX.y - uLeX.x) * .5 + .1, hh * .5), hh * .45);
              c = mix(c, vec3(.03, .02, .07), smoothstep(aa, -aa, ds) * .65);
              for (int i = 0; i < 16; i++) {
                if (float(i) >= uLeX.w) break;
                vec4 e = uLe[i];
                float py = y0 + hh * (.24 + .52 * e.z);
                float dn = rbox(q - vec2((e.x + e.y) * .5, py), vec2(max(.06, (e.y - e.x) * .5), hh * .1), hh * .1);
                float kn = smoothstep(aa, -aa, dn);
                vec3 lleno = mix(vec3(1., .42, .78), vec3(.36, .88, 1.), clamp((q.x - uLeX.x) / (uLeX.y - uLeX.x), 0., 1.));
                vec3 cn = e.w > 1.5 ? lleno : e.w > .5 ? mix(vec3(.62, .58, .78), lleno * 1.25 + .15, step(q.x, uLeX.z)) : vec3(.42, .38, .58);
                c = mix(c, cn, kn);
              }
              float sw = lin(q.x - uLeX.z, .022, aa) * smoothstep(y0, y0 + .05, q.y) * smoothstep(y1, y1 - .05, q.y) * step(.5, uLeX.w);
              c = mix(c, vec3(1., .92, .6), sw);
            }
            // los carriles
            for (int k = 0; k < 4; k++) {
              if (float(k) >= uN) break;
              vec4 L = uL[k], F = uF[k]; vec3 cl = uCol[k];
              vec2 lp = q - vec2((uX.x + uX.z) * .5, L.x);
              float d = rbox(lp, vec2((uX.z - uX.x) * .5, L.y), L.y * .5);
              if (d > .3) continue;
              float dentro = smoothstep(aa, -aa, d), xr = q.x - uX.y;
              vec3 base = vec3(.06, .045, .14) + cl * .12 + cl * .12 * exp(-max(xr, 0.) * .45);
              base = mix(base, base * .55 + vec3(.01, 0., .03), smoothstep(-L.y * .9, -L.y * .9 - aa * 2., xr));
              if (xr > 0.) {
                float s = uT + xr / uX.w;
                float fb = abs(fract(s / PB + .5) - .5) * PB * uX.w, fc = abs(fract(s / (4. * PB) + .5) - .5) * 4. * PB * uX.w;
                base += vec3(.07, .06, .12) * smoothstep(.03 + aa, .03 - aa, fb) + cl * .3 * smoothstep(.045 + aa, .045 - aa, fc);
              }
              if (F.z < 1.) base = mix(base, vec3(.6, .06, .14), (1. - F.z) * .6 * exp(-max(xr, 0.) * .3));
              vec3 bc = mix(cl * (.8 + .2 * uBt), vec3(1., .84, .3), uGran * (.55 + .45 * sin(q.x * 1.8 - uT * 6.)));
              bc = mix(bc, vec3(1.), L.w / 3. * .35);
              c = mix(c, base, dentro);
              c = mix(c, bc, lin(d + .035, .035, aa));
              c += cl * (.12 + .3 * L.w / 3.) * smoothstep(.28, 0., d) * step(0., d) * (.7 + .3 * uBt);
              // la diana
              vec2 dp = q - vec2(uX.y, L.x); float rd = length(dp), R = L.y * .76;
              float disco = smoothstep(R + aa, R - aa, rd);
              vec3 dc = mix(vec3(.05, .03, .12), cl * .7, clamp(L.z * .7 + F.w * (.45 + .25 * sin(uT * 22.)), 0., 1.));
              c = mix(c, dc, disco * .9);
              c = mix(c, mix(cl, vec3(1.), .3 + .55 * L.z), lin(rd - R, .06, aa));
              c = mix(c, vec3(1.), lin(rd - R * .45, .025, aa) * .35);
              if (F.x < 1.) { float e = F.x, on = lin(rd - R * (1. + e * 1.1), .09 * (1. - e) + .01, aa) * (1. - e); vec3 oc = mix(vec3(.55, .95, 1.), vec3(1., .86, .28), F.y); c += oc * on * 1.3 + oc * (1. - e) * (1. - e) * disco * .7; }
            }
            gl_FragColor = vec4(c, 1.);
            #include <colorspace_fragment>
          }`
      });
      const pan = new T.Mesh(new T.PlaneGeometry(SW, SH), mPan); pan.position.set(0, SYc, SZ); pan.renderOrder = -1; esc.add(pan); propios.push(mPan);   // primero: lo que queda detrás ya no se pinta

      /* ---------- las notas que vienen ---------- */
      const NMX = 120, gNo = new T.PlaneGeometry(1, 1), aNA = new T.InstancedBufferAttribute(new Float32Array(NMX * 4), 4), aNC = new T.InstancedBufferAttribute(new Float32Array(NMX * 4), 4);
      aNA.setUsage(T.DynamicDrawUsage); aNC.setUsage(T.DynamicDrawUsage); gNo.setAttribute('aA', aNA); gNo.setAttribute('aC', aNC);
      const gl1 = AT.nota;
      const mNo = new T.ShaderMaterial({
        transparent: true, depthWrite: false, extensions: { derivatives: true },
        uniforms: { uAt: { value: txA }, uG: { value: new T.Vector4(gl1[0], gl1[1], gl1[2], gl1[3]) }, uT: { value: 0 } },
        vertexShader: 'attribute vec4 aA; attribute vec4 aC; varying vec2 vP; varying vec4 vA; varying vec4 vC; void main(){ float r = aA.x, L = aA.y; vec2 p = vec2(mix(-r * 1.3, L + r * 1.3, position.x + .5), position.y * 2.6 * r); vP = p; vA = aA; vC = aC; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 0., 1.); }',
        fragmentShader: `
          uniform sampler2D uAt; uniform vec4 uG; uniform float uT;
          varying vec2 vP; varying vec4 vA; varying vec4 vC;
          float seg(vec2 p, float L){ return length(vec2(p.x - clamp(p.x, 0., L), p.y)); }
          void main(){
            float r = vA.x, L = vA.y, est = vA.z, oro = vA.w, aa = fwidth(vP.x) + 1e-4;
            vec3 cl = vC.rgb; vec4 o = vec4(0.);
            float sombra = smoothstep(r * 1.12, r * .7, length(vP + vec2(0., r * .1)));
            if (L > .001) {
              float d = seg(vP, L) - r * .5, k = smoothstep(aa, -aa, d);
              vec3 cc = mix(cl, vec3(1.), .3); cc = mix(cc, cl * .6, smoothstep(-r * .13 - aa, -r * .13 + aa, d));
              if (est > .5 && est < 1.5) cc = mix(cl * 1.2 + .08, vec3(1.), .25 + .2 * sin(uT * 28. - vP.x * 3.));
              o = vec4(cc, k);
              sombra = max(sombra, smoothstep(r * .7, r * .45, seg(vP, L)));
            }
            float dh = length(vP) - r, kh = smoothstep(aa, -aa, dh - (oro > .5 ? r * .2 : 0.));
            float an = smoothstep(-r * .26 - aa, -r * .26 + aa, dh);
            vec3 chh = mix(vec3(1.), cl, an);
            if (oro > .5) { float b = .75 + .25 * sin(uT * 9. + atan(vP.y, vP.x) * 3.); chh = mix(vec3(1., .8, .2) * b + vec3(.25, .2, 0.) * step(.97, b), chh, smoothstep(aa, -aa, dh)); }
            vec2 g = vP / (r * 1.5) + .5;
            if (g.x > 0. && g.x < 1. && g.y > 0. && g.y < 1.) { float gl = texture2D(uAt, uG.xy + g * uG.zw).a; chh = mix(chh, vec3(.16, .08, .3), gl * (1. - an)); }
            if (est > .5 && est < 1.5) chh = mix(chh, vec3(1.), .35 + .25 * sin(uT * 28.));
            o.rgb = mix(o.rgb, chh, kh); o.a = max(o.a, kh);
            o = vec4(mix(vec3(.02, .0, .06), o.rgb, o.a), max(o.a, sombra * .5));
            if (est > 1.5) o.rgb = mix(o.rgb, vec3(dot(o.rgb, vec3(.3, .59, .11))) * .55, .82);
            o.a *= vC.a;
            if (o.a < .01) discard;
            gl_FragColor = o;
            #include <colorspace_fragment>
          }`
      });
      const notas = new T.InstancedMesh(gNo, mNo, NMX); notas.frustumCulled = false; notas.instanceMatrix.setUsage(T.DynamicDrawUsage); notas.count = 0; notas.renderOrder = 3; esc.add(notas); propios.push(mNo);

      /* ---------- letreros sueltos (todos del atlas): nombres, juicios, multiplicadores, notitas que salen de la boca ---------- */
      const NR = 72, gRo = new T.PlaneGeometry(1, 1), aRU = new T.InstancedBufferAttribute(new Float32Array(NR * 4), 4), aRK = new T.InstancedBufferAttribute(new Float32Array(NR * 4), 4);
      aRU.setUsage(T.DynamicDrawUsage); aRK.setUsage(T.DynamicDrawUsage); gRo.setAttribute('aR', aRU); gRo.setAttribute('aK', aRK);
      const mRo = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uAt: { value: txA } },
        vertexShader: 'attribute vec4 aR; attribute vec4 aK; varying vec2 vU; varying vec4 vK; void main(){ vU = aR.xy + (position.xy + .5) * aR.zw; vK = aK; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform sampler2D uAt; varying vec2 vU; varying vec4 vK; void main(){ vec4 c = texture2D(uAt, vU); c.rgb *= vK.rgb; c.a *= vK.a; if (c.a < .01) discard; gl_FragColor = c;\n#include <colorspace_fragment>\n}'
      });
      const roT = new T.InstancedMesh(gRo, mRo, NR); roT.frustumCulled = false; roT.instanceMatrix.setUsage(T.DynamicDrawUsage); roT.count = 0; roT.renderOrder = 4; esc.add(roT); propios.push(mRo);
      let nr = 0;
      const BL = new T.Color('#ffffff');
      function rotulo(k, x, y, z, h, rz, c, a) {
        if (nr >= NR || a <= .01) return;
        const e = AT[k]; ob.position.set(x, y, z); ob.rotation.set(0, 0, rz); ob.scale.set(h * e[4], h, 1); ob.updateMatrix(); roT.setMatrixAt(nr, ob.matrix);
        aRU.setXYZW(nr, e[0], e[1], e[2], e[3]); aRK.setXYZW(nr, c.r, c.g, c.b, a); nr++;
      }
      // notitas que salen al cantar
      const NOTI = []; for (let i = 0; i < 28; i++) NOTI.push({ v: 0, x: 0, y: 0, z: 0, vx: 0, c: new T.Color(), k: 'nota', g: 0 });
      let ino = 0;
      function notita(x, y, z, c, gordo) { const o = NOTI[ino]; ino = (ino + 1) % NOTI.length; o.v = 1; o.x = x; o.y = y; o.z = z; o.vx = (Math.random() - .3) * .6; o.c.set(c); o.k = Math.random() < .4 ? 'notas' : 'nota'; o.g = gordo ? 1.35 : 1; o.f = Math.random() * TAU; }

      /* ---------- los cantantes ---------- */
      const PV = P.map((p, i) => {
        const g = new T.Group(), porta = new T.Group(), fig = X.figura(p.j);
        fig.scale.setScalar(FS); porta.add(fig); g.add(porta); g.position.set(XS[i], SY0, ZJ); esc.add(g);
        const f = fig.fig, mic = new T.Mesh(fundeGeo(G(at(cil(.034, .026, .2, p.j.col, 10), 0, 0, 0), at(cil(.045, .036, .035, '#2a2638', 10), 0, .115, 0), at(bola(.062, '#dfe3ea', 12), 0, .17, 0), at(toro(.063, .008, '#9aa0ad', TAU, 16), 0, .17, 0))), mLiso);
        mic.castShadow = true;
        if (f && f.arms && f.arms[1]) { mic.position.set(0, -.37, .02); mic.rotation.set(1.25, 0, 0); f.arms[1].add(mic); } else { mic.position.set(-.2, 1.1, .3); fig.add(mic); }
        return { g, porta, fig, mic, s: 0, vs: 0, canta: 0, triste: 0, brazo: 0, lev: 0, gesto: '', cc: new T.Color(p.j.col), juicio: -1, tJ: 9, pop: 0, xk: 1, tx: 9, alto: (fig.H || 1.85) * FS };
      });
      const gesto = (o, k) => { if (o.gesto !== k) { o.gesto = k; try { o.fig.gesto(k); } catch (e) { /* gesto que no existe */ } } };
      const LF = [0, 1, 2, 3].map(() => ({ hit: 9, perf: 0, miss: 9, press: 0 }));

      /* ---------- marcador ---------- */
      let hud = null; const fichas = [];
      if (conDom) {
        if (!usos++) hoja = MINI.el('style', null, CSS, document.head);
        X.dom.classList.add('ka-raiz');
        hud = MINI.el('div', 'ka-hud', null, X.dom); hud.hidden = true;
        jug.forEach(j => {
          const c = MINI.el('div', 'ka-j', null, hud); c.style.setProperty('--c', j.col);
          const cor = MINI.el('i', 'ka-cor', null, c); cor.innerHTML = SVG.corona; MINI.el('i', 'ka-pto', null, c); MINI.el('b', null, j.n, c);
          const num = MINI.el('span', 'ka-num', '0', c), x = MINI.el('span', 'ka-x', 'x2', c);
          fichas.push({ c, num, x, v: -1, m: 1 });
        });
      }
      function marcador() {
        let l = null, m = -1, emp = false; for (const p of P) { if (p.pts > m) { m = p.pts; l = p; emp = false; } else if (p.pts === m) emp = true; }
        lider = emp || m <= 0 ? null : l;
        P.forEach((p, i) => {
          const f = fichas[i]; if (!f) return;
          f.c.classList.toggle('ka-lider', p === lider);
          if (f.v !== p.pts) { const sube = p.pts > f.v && f.v >= 0; f.v = p.pts; f.num.textContent = p.pts; if (sube) { f.c.classList.remove('ka-mas'); void f.num.offsetWidth; f.c.classList.add('ka-mas'); } }
          if (f.m !== p.mult) { const sube = p.mult > f.m; f.m = p.mult; f.x.textContent = 'x' + p.mult; f.x.classList.toggle('ka-on', p.mult > 1); f.x.classList.toggle('ka-max', p.mult >= 4); if (sube) { f.c.classList.remove('ka-pop'); void f.x.offsetWidth; f.c.classList.add('ka-pop'); } }
        });
      }
      function cartel(txt) { if (!conDom) return; if (cartelE) cartelE.remove(); cartelE = MINI.el('div', 'ka-cartel', txt, X.dom); }

      /* ---------- cámara ---------- */
      const CK = ['az', 'el', 'D', 'x', 'yc', 'tz'], camP = new T.PerspectiveCamera(), JG = { D: 20, yc: 6, x: 0, tz: 0, el: .07 }, co = { x: 0, yc: 6, D: 20, el: .07, az: 0 }, m = Object.assign({}, co);
      let tEnc = 0;
      // Lo más cerca posible con la pantalla entera debajo del marcador y, abajo, los cantantes con sus perritas, en la zona libre.
      // En el celular parado el lente es más abierto y la cámara mira un poco más desde arriba: los cantantes (que están más cerca
      // que la pantalla) se ven más grandes y la tarima llena lo que sobra abajo.
      function encuadra() {
        const par = MINI.forma(W, Hh) < .4, fov = par ? 46 : 31; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
        // en pantallas anchas y bajitas (teléfono acostado) basta con ver a los cantantes de la cintura para arriba; si no, de cuerpo entero
        const ancha = cam.aspect > 1.95, xs = [XS[0], XS[XS.length - 1]];
        const pts = [[-SW / 2 - .5, SYc + SH / 2 + .45, SZ], [SW / 2 + .5, SYc + SH / 2 + .45, SZ], [-SW / 2 - .5, SYc - SH / 2 - .4, SZ], [SW / 2 + .5, SYc - SH / 2 - .4, SZ]];
        if (ancha) pts.push([XP[0], SY0 + .6, 1.32], [XP[1], SY0 + .6, 1.32], [xs[0], SY0 + .8, ZJ], [xs[1], SY0 + .8, ZJ]);
        else pts.push([XP[0], SY0 + .03, 1.32 + .4], [XP[1], SY0 + .03, 1.32 + .4], [xs[0], SY0 - .04, ZJ + .3], [xs[1], SY0 - .04, ZJ + .3]);
        // celular parado: la cámara mira el salón desde más arriba: la pantalla arriba, la tarima con los cantantes (más grandes)
        // al medio y el público (con las mesas de atrás) llenando la parte de abajo; así no queda piso vacío
        if (par) pts.push([-2.4, 0, 7.4], [2.4, 0, 7.4]);
        masM.forEach(m => { m.visible = par; }); for (const m of [pubC, pubH, pubP, pubL, pubB]) m.count = par ? PUB.length : NPUB0;
        PV.forEach(o => o.g.scale.setScalar(par && fase !== 'podio' ? PAR_K : 1));
        const mg = conDom ? MINI.margenes(X.dom, { hud: '.ka-hud', tactil: X.ent.humanos }) : { arr: 8, aba: 8, izq: 6, der: 6 };
        const r = MINI.encuadre(cam, pts, { az: 0, el: par ? PAR_EL : .07, W, H: Hh, margen: mg, z: SZ });
        JG.D = r.d; JG.yc = r.y; JG.x = r.x; JG.tz = r.z - SZ; JG.el = r.el;
        // la bola de espejos cuelga en la esquina de arriba a la izquierda, justo encima del marco de la pantalla
        camP.fov = cam.fov; camP.aspect = cam.aspect; camP.updateProjectionMatrix();
        camP.position.set(JG.x, JG.yc + Math.sin(JG.el) * JG.D, SZ + JG.tz + Math.cos(JG.el) * JG.D); camP.lookAt(JG.x, JG.yc, SZ + JG.tz); camP.updateMatrixWorld(true);
        v3.set(-SW / 2, SYc + SH / 2 + .5, SZ).project(camP); const yf = v3.y, dz = camP.position.z - BOLA[2], rN = .62 / (dz * Math.tan(cam.fov * PI / 360));
        v3.set(-.86, Math.min(yf + rN * .3, 1 - rN * 1.05), .5).unproject(camP); v3.sub(camP.position);
        const k = (BOLA[2] - camP.position.z) / v3.z; bolaG.position.set(camP.position.x + v3.x * k, camP.position.y + v3.y * k, BOLA[2]);
      }
      function pose() {
        const ce = Math.cos(co.el), se = Math.sin(co.el);
        cam.position.set(co.x + Math.sin(co.az) * ce * co.D, co.yc + se * co.D, SZ + (co.tz || 0) + Math.cos(co.az) * ce * co.D);
        cam.lookAt(co.x, co.yc, SZ + (co.tz || 0));
      }
      function camara(dt) {
        if (fase === 'podio') return;
        let vel = 3;
        m.tz = JG.tz; tEnc -= dt; if (tEnc <= 0) { tEnc = .5; encuadra(); }
        if (fase === 'intro') { m.az = Math.sin(tv * .22 - .5) * .3; m.el = .1 + .03 * Math.sin(tv * .3); m.D = JG.D * 1.32; m.x = JG.x; m.yc = JG.yc - .3; vel = 4; }
        else if (fase === 'remate' && tRem > 1.2 && ganador) { const o = PV[ganador.i]; m.az = -.05 * Math.sign(o.g.position.x || 1); m.el = .2; m.D = JG.D * .5; m.x = o.g.position.x * .75; m.yc = SY0 + 1.75; m.tz = ZJ - SZ; vel = 1.6; }
        else { m.az = 0; m.el = JG.el; m.D = JG.D; m.x = JG.x; m.yc = JG.yc; vel = fase === 'cuenta' ? 3.2 : 6; }
        const k = 1 - Math.exp(-dt * vel);
        for (const c of CK) co[c] = (co[c] || 0) + ((m[c] || 0) - (co[c] || 0)) * k;
        pose();
      }

      /* ---------- cada cuadro ---------- */
      function cuadro(dt) {
        const jg = fase === 'juego', suena = (jg || fase === 'remate') && t > -.2 && t < DUR + .4, ts = jg || fase === 'remate' ? t : tv;
        const beat = (suena ? t : tv * .5) / PB, fb = beat - Math.floor(beat), bt = suena ? Math.exp(-fb * 5) : .25 + .1 * Math.sin(tv * 2), compas = Math.floor(Math.max(0, beat) / 4);
        ng = 0; nr = 0; flashF = Math.max(0, flashF - dt * 2.2);
        const kg = gran ? 1 : 0; U.uGran.value += (kg - U.uGran.value) * Math.min(1, dt * 3);
        // ánimo del público
        let rach = 0; for (const p of P) rach += Math.min(1, p.racha / 18); rach /= n;
        animo += ((jg ? .25 + rach * .6 + (gran ? .3 : 0) : fase === 'remate' || fase === 'podio' ? 1 : .15) - animo) * Math.min(1, dt * 1.5);

        /* luces */
        luzA.intensity = (suena ? 26 + 40 * bt : 14) * (1 + .5 * U.uGran.value); luzB.intensity = luzA.intensity;
        luzA.color.copy(PAL[(compas * 2) % 6]); luzB.color.copy(PAL[(compas * 2 + 1) % 6]);
        if (gran && suena) { luzA.color.lerp(PAL[2], .5); }
        hemi.intensity = .95 + flashF * .8 + (gran && suena && fb < .12 && Math.floor(beat) % 2 === 0 ? .35 : 0);
        for (let i = 0; i < FOCOS.length; i++) {
          const q = FOCOS[i], on = suena ? ((i + Math.floor(beat * 2)) % 4 < 2 ? 1 : .35) : .55 + .45 * Math.sin(tv * 3 + i * .7);
          col.set(q[3] ? '#ffe9a8' : '#fff3c4').multiplyScalar(.35 + .85 * on); if (gran && suena) col.lerp(PAL[2], .4); focos.setColorAt(i, col);
        }
        focos.instanceColor.needsUpdate = true;
        for (let i = 0; i < HAZ.length; i++) {
          const h = HAZ[i], th = -h.s * (.03 + .3 * (.5 + .5 * Math.sin(ts * (gran ? 1.5 : .8) + h.f)));
          dirH.set(Math.sin(th), Math.cos(th), -.3).normalize(); ob.position.set(h.x, h.y, h.z); ob.quaternion.setFromUnitVectors(ABAJO, dirH); ob.scale.set(1.02, 9, 1.02); ob.updateMatrix(); haz.setMatrixAt(i, ob.matrix);
          let c = PAL[(i * 2 + compas) % 6]; if (gran && suena && i % 2) c = PAL[2];
          aHz.setXYZW(i, c.r, c.g, c.b, fase === 'podio' ? .1 : suena ? .18 + .22 * bt : .13);
        }
        { // el foco del final, sobre quien ganó
          const o = ganador && (fase === 'remate' || fase === 'podio') ? PV[ganador.i] : null, a = o ? Math.min(1, tRem * 1.5) * .35 : 0;
          if (o) { dirH.set(o.g.position.x - o.g.position.x * .3, o.g.position.y + .3 - 10.5, o.g.position.z - (ZJ + 2.4)).normalize(); ob.position.set(o.g.position.x * .3, 10.5, ZJ + 2.4); ob.quaternion.setFromUnitVectors(ABAJO, dirH); ob.scale.set(1.15, 10.4, 1.15); ob.updateMatrix(); haz.setMatrixAt(4, ob.matrix); }
          aHz.setXYZW(4, 1, .95, .8, a); haz.count = o ? 5 : 4;
        }
        haz.instanceMatrix.needsUpdate = true; aHz.needsUpdate = true;
        // bocinas que laten
        for (let i = 0; i < WOOF.length; i++) { const w = WOOF[i]; ob.position.set(w[0], w[1], w[2] + (suena ? bt * .03 : 0)); ob.rotation.set(0, 0, 0); ob.scale.setScalar(w[3] * (1 + (suena ? bt * .07 : 0))); ob.updateMatrix(); woof.setMatrixAt(i, ob.matrix); }
        woof.instanceMatrix.needsUpdate = true;
        // bola de espejos y sus destellos (en las cortinas, la pared de arriba y el piso)
        bolaE.rotation.y += dt * .7;
        const bx = bolaG.position.x, by = bolaG.position.y, bz = bolaG.position.z, am = (suena ? .5 + .35 * bt : .5) * (fase === 'podio' ? .6 : 1);
        for (let i = 0; i < MOTAS.length; i++) {
          const q = MOTAS[i], a = q.a + bolaE.rotation.y, rr = Math.sqrt(1 - q.y * q.y), dx = Math.cos(a) * rr, dy = q.y, dz = Math.sin(a) * rr;
          let x, y, z, rx = 0;
          if (dz < -.05) { const k = (-2.86 - bz) / dz; x = bx + dx * k; y = by + dy * k; z = -2.86; if (y < .2 || y > 16 || (Math.abs(x) < 7.55 && y < SYc + SH / 2 + .6)) continue; }
          else if (dy < -.1) { let k = (SY0 + .05 - by) / dy; x = bx + dx * k; z = bz + dz * k; y = SY0 + .05; if (Math.abs(x) > TX || z > TZ1 || z < TZ0) { k = (.03 - by) / dy; x = bx + dx * k; z = bz + dz * k; y = .03; } rx = -PI / 2; if (z > 14 || Math.abs(x) > 20) continue; }
          else continue;
          brillo(x, y, z, .38, .38, rx, 0, PAL[q.c], am);
        }
        // focos que barren el piso de la tarima
        if (fase !== 'podio') for (let i = 0; i < 4; i++) { const u = ts * (.35 + i * .07) + i * 1.7; brillo(Math.sin(u) * (TX - 1.2), SY0 + .045, -1.2 + Math.sin(u * 1.37 + i) * 1.1, 2.1, 2.1, -PI / 2, 0, PAL[(i + compas) % 6], suena ? .32 + .3 * bt : .25); }
        // charcos de luz bajo cada cantante
        for (let i = 0; i < n; i++) { const o = PV[i], x = o.g.position.x; brillo(x, SY0 + .04, o.g.position.z, 2.3 + o.canta * .6, 2.3 + o.canta * .6, -PI / 2, 0, o.cc, .35 + .35 * (suena ? bt : .3) + o.canta * .5); }
        for (const q of XP) brillo(q, SY0 + .042, 1.32, 1.8, 1.8, -PI / 2, 0, PAL[2], .18);
        for (let i = 0; i < MESAS.length; i++) brillo(MESAS[i][0] + .05, 1.0, MESAS[i][1] - .1, .7, .7, 0, 0, PAL[5], .5);

        /* la pantalla */
        if (fase === 'remate' && tRem > 1.2 && U.uModo.value < .5 && ganador) { U.uModo.value = 1; U.uFiesta.value.set(ganador.j.col); }
        const enCarril = U.uModo.value < .5;
        U.uT.value = jg || fase === 'remate' ? t : tv * .5; U.uBt.value = bt; U.uProg.value = clamp(t / DUR, 0, 1); U.uTitK.value += ((gran && fase !== 'podio' ? 1 : 0) - U.uTitK.value) * Math.min(1, dt * 4);
        for (let k = 0; k < n; k++) {
          const p = P[k], f = LF[k], L = U.uL.value[k], F = U.uF.value[k];
          f.hit += dt; f.miss += dt; f.press = Math.max(p.boton ? 1 : 0, f.press - dt * 7);
          L.z = f.press; L.w += (p.mult - 1 - L.w) * Math.min(1, dt * 6);
          F.set(Math.min(1, f.hit / .38), f.perf, Math.min(1, f.miss / .32), p.hold ? 1 : 0);
        }
        // la letra: las notas de los dos compases que van sonando
        {
          const v = Math.max(0, ts), w0 = Math.floor(v / (CP * 2)) * CP * 2, w1 = w0 + CP * 2, x0 = U.uLeX.value.x, x1 = U.uLeX.value.y, kx = (x1 - x0) / (w1 - w0);
          let c = 0;
          if (jg || fase === 'remate') for (let i = 0; i < NN && c < 16; i++) { const nt = NOTAS[i]; if (nt.t < w0 || nt.t >= w1) continue; const e = U.uLe.value[c++], fn = nt.t + nt.dur * .85; e.set(x0 + (nt.t - w0) * kx, x0 + (fn - w0) * kx, (semi(nt.g) + 5) / 24, fn < v ? 2 : nt.t <= v ? 1 : 0); }
          U.uLeX.value.z = x0 + (v - w0) * kx; U.uLeX.value.w = c;
        }
        // las notas de cada carril
        let nn = 0;
        if ((jg || fase === 'remate') && enCarril) for (let k = 0; k < n; k++) {
          const p = P[k], y = LY[k], cc = PV[k].cc;
          for (let i = Math.max(0, p.k - 8); i < NN && nn < NMX; i++) {
            const nt = NOTAS[i]; if (nt.t > t + VE + .15) break;
            const e = p.est[i]; if (e === 1 || e === 5) continue;
            let xh = HX + (nt.t - t) * VEL, L = nt.larga ? (nt.fin - nt.t) * VEL : 0, a = 1;
            if (e === 3) { L = Math.max(0, (nt.fin - t) * VEL); xh = HX; }
            if (e === 2 || e === 4) { const xe = xh + L; if (xe < XL + .1) continue; a = clamp((xe - XL) / 1.2, 0, 1) * .85; }
            if (xh + L < XL) continue;
            if (xh > XR + RN) continue;
            const cut = Math.max(0, xh + L + RN - XR); L = Math.max(0, L - cut);
            ob.position.set(xh, SYc + y, SZ + .012); ob.rotation.set(0, 0, 0); ob.scale.set(1, 1, 1); ob.updateMatrix(); notas.setMatrixAt(nn, ob.matrix);
            const fade = clamp((XR + RN - xh) / (RN * 2.5), 0, 1);
            aNA.setXYZW(nn, RN, L, e === 3 ? 1 : e === 2 || e === 4 ? 2 : 0, nt.gran ? 1 : 0); aNC.setXYZW(nn, cc.r, cc.g, cc.b, a * fade); nn++;
          }
        }
        notas.count = nn; notas.instanceMatrix.needsUpdate = true; aNA.needsUpdate = true; aNC.needsUpdate = true; mNo.uniforms.uT.value = tv;
        // nombres, juicios y multiplicadores en la pantalla; placas en los monitores
        for (let k = 0; k < n; k++) {
          const o = PV[k], y = SYc + LY[k], xc = AXC, tj = o.tJ, hN = HN[k];
          const muestra = o.juicio >= 0 && tj < .55, aJ = muestra ? clamp((.55 - tj) / .18, 0, 1) : 0, sJ = muestra ? (tj < .1 ? .6 + tj / .1 * .55 : 1.15 - Math.min(1, (tj - .1) / .12) * .15) : 1;
          if (enCarril) {
            rotulo(NK[k], xc, y, SZ + .024, hN, 0, BL, 1 - aJ * .85);
            if (aJ > 0) rotulo(o.juicio === 2 ? 'perf' : o.juicio === 1 ? 'bien' : 'fallo', xc, y + tj * .25, SZ + .03, HJ * sJ, 0, BL, aJ);
            if (P[k].mult > 1) { o.pop = Math.max(0, o.pop - dt * 3); rotulo(XK[P[k].mult], xc + hN * AT[NK[k]][4] * .5, y + hN * .62, SZ + .036, Math.min(.42, hN * 1.05) * (1 + o.pop * .6), -.15, BL, 1 - aJ * .6); }
          }
          rotulo(NK[k], XS[k], SY0 + .26, 1.38 + .32 * Math.cos(.42) + .03, .2, 0, BL, fase === 'podio' ? 0 : 1);
        }
        // notitas que suben de los cantantes
        for (const q of NOTI) if (q.v > 0) { q.v -= dt * .85; if (q.v <= 0) continue; const u = 1 - q.v; rotulo(q.k, q.x + q.vx * u + Math.sin(u * 6 + q.f) * .12, q.y + u * 1.5, q.z, .3 * q.g * (u < .12 ? u / .12 : 1), Math.sin(u * 5 + q.f) * .3, q.c, Math.min(1, q.v * 2.5)); }
        roT.count = nr; roT.instanceMatrix.needsUpdate = true; aRU.needsUpdate = true; aRK.needsUpdate = true;

        /* muñecos */
        if (fase !== 'podio') for (let i = 0; i < n; i++) {
          const p = P[i], o = PV[i], f = o.fig.fig;
          o.canta = Math.max(0, o.canta - dt); o.triste = Math.max(0, o.triste - dt); o.brazo = Math.max(0, o.brazo - dt); o.tJ += dt;
          const sost = !!p.hold && jg, cantando = o.canta > 0 || sost;
          let cara = 'feliz', modo = false;
          if (fase === 'remate' && tRem > .4) { const ult = orden && orden[n - 1] === p.i && n > 2; modo = p === ganador ? 'festeja' : ult ? 'triste' : false; cara = p === ganador ? 'risa' : ult ? 'triste' : 'feliz'; }
          else if (o.triste > 0) cara = 'triste';
          else if (cantando) cara = p.racha >= 16 && !sost && o.canta < .15 ? 'risa' : 'wow';
          o.fig.anim(tv + i * .37, modo); gesto(o, cara);
          o.lev += ((cantando ? 1 : 0) - o.lev) * Math.min(1, dt * 14);
          if (f && f.arms && modo !== 'festeja') {
            const A = f.arms;
            A[1].rotation.x = -1.72 - .2 * o.lev; A[1].rotation.z = -.62 - .06 * o.lev; A[1].rotation.y = .35;
            if (o.brazo > 0) { const q = Math.min(1, o.brazo / .15); A[0].rotation.z += (2.55 + .2 * Math.sin(tv * 14) - A[0].rotation.z) * q; A[0].rotation.x += (-.2 - A[0].rotation.x) * q; }
            if (f.head) { f.head.rotation.x -= .2 * o.lev - .25 * Math.min(1, o.triste * 3); f.head.rotation.y += Math.sin(tv * 26) * .16 * Math.min(1, o.triste * 2.5); }
          }
          o.vs += (-220 * o.s - 14 * o.vs) * dt; o.s = clamp(o.s + o.vs * dt, -.35, .35);
          const baile = suena ? (.5 + animo * .6) : .3, sw = Math.sin(beat * PI + i);
          o.porta.scale.set(1 - o.s * .5, 1 + o.s, 1 - o.s * .5);
          o.porta.rotation.z = sw * .055 * baile - (cantando ? .02 : 0); o.porta.rotation.x = -.06 * o.lev + .05 * Math.min(1, o.triste * 3);
          o.porta.position.y = Math.abs(Math.sin(beat * PI)) * .045 * baile;
        }
        /* público y perritas */
        const brazos = animo > .55 || (fase === 'remate') || (gran && suena);
        for (let i = 0; i < PUB.length; i++) {
          const q = PUB[i], b = suena || fase === 'remate' ? Math.abs(Math.sin(beat * PI + q.f)) : .3 + .2 * Math.sin(tv * 1.3 + q.f), alto = b * .07 * (.5 + animo) * q.v;
          ob.position.set(q.x, alto, q.z); ob.rotation.set(0, q.ry + Math.sin(beat * PI * .5 + q.f) * .12 * animo, Math.sin(beat * PI + q.f) * .06 * animo); ob.scale.setScalar(1); ob.updateMatrix(); pubC.setMatrixAt(i, ob.matrix);
          ob.position.y = alto * 1.4; ob.updateMatrix(); pubH.setMatrixAt(i, ob.matrix); pubP.setMatrixAt(i, ob.matrix);
          const sube = brazos && (i * 7 + Math.floor(tv * .3)) % 3 !== 0;
          ob.position.set(q.x + Math.sin(beat * PI + q.f) * .25, 1.82 + alto, q.z); ob.rotation.set(0, 0, Math.sin(beat * PI + q.f) * .7); ob.scale.setScalar(sube ? 1 : .0001); ob.updateMatrix(); pubL.setMatrixAt(i, ob.matrix);
        }
        pubC.instanceMatrix.needsUpdate = pubH.instanceMatrix.needsUpdate = pubP.instanceMatrix.needsUpdate = pubL.instanceMatrix.needsUpdate = true;
        for (let k = 0; k < 2; k++) {
          const q = PERRAS[k], vel = 9 + animo * 10;
          q.cola.rotation.z = Math.sin(tv * vel + k) * (.45 + animo * .3); q.cola.rotation.x = -.6 + Math.sin(tv * vel * .5) * .08;
          const aulla = gran && suena && (beat % 8) < 1.2;
          q.cab.rotation.x = aulla ? -.55 : (suena ? Math.sin(beat * PI * 2 + k) * .1 : Math.sin(tv * 1.2 + k) * .05);
          q.cab.rotation.z = suena ? Math.sin(beat * PI + k * 2) * .16 : 0;
        }
        // confeti al final
        if (fase === 'remate' && tRem > .3) { tConf -= dt; if (tConf <= 0) { tConf = .045; ch.emite((Math.random() - .5) * 13, SY0 + 5.6, ZJ + (Math.random() - .5) * 2.4, { n: 3, col: CONF, vel: 1, arriba: 0, tam: .075, vida: 3.4, g: 3, plano: true }); } }
        if (fase === 'podio') cuadroPodio(dt);
        glow.count = ng; glow.instanceMatrix.needsUpdate = true; aGl.needsUpdate = true;
        ch.tick(dt); camara(dt);
      }

      /* ---------- el final: cada quien sobre su pila de discos ---------- */
      function podio(ord) {
        PV.forEach(o => o.g.scale.setScalar(1));
        pod = { items: [], ancho: 0, g: new T.Group() }; esc.add(pod.g);
        if (hud) hud.hidden = true; if (cartelE) { cartelE.remove(); cartelE = null; }
        U.uModo.value = 1; U.uFiesta.value.set(P[ord[0]].j.col); monitores.visible = false;
        // de izquierda a derecha: 2.º, 1.º, 3.º y 4.º
        const xs = [[-1.1, 1.1], [0, -2.15, 2.15], [-1.08, -3.24, 1.08, 3.24]][ord.length - 2] || [0], nd = [7, 5, 3, 1], cs = ['#ffc531', '#d9dfe7', '#e39a5c', '#25222e'], et = ['#ff4fb4', '#45d8ff', '#4dffa8', '#ffd23f'];
        pod.ancho = Math.max(...xs.map(Math.abs)) + 1.05;
        ord.forEach((pi, k) => {
          const o = PV[pi], x = xs[k], h = nd[k] * .14, g = G();
          for (let j = 0; j < nd[k]; j++) g.add(at(cil(.95, .95, .1, cs[k], 32), 0, j * .14 + .07, 0), at(cil(.35, .35, .112, et[k], 20), 0, j * .14 + .07, 0));
          const mat = new T.MeshStandardMaterial({ vertexColors: true, metalness: k < 3 ? .65 : .1, roughness: k < 3 ? .3 : .45, envMapIntensity: 1.1 }); propios.push(mat);
          const pila = new T.Mesh(fundeGeo(g), mat); pila.position.set(x, SY0, ZP); pila.castShadow = pila.receiveShadow = true; pod.g.add(pila);
          o.g.position.set(x, SY0 + h, ZP); o.g.rotation.y = -x * .03;
          pod.items.push({ o, k, ult: k === ord.length - 1 && ord.length > 2 });
        });
        PERRAS.forEach((q, k) => { q.g.position.set(Math.sign(XP[k]) * (pod.ancho + .45), SY0, ZP + .9); q.g.rotation.y = -Math.sign(XP[k]) * .5; });
        co.az = 0; co.tz = ZP - SZ; encPodio();
      }
      function encPodio() {
        const asp = cam.aspect, tf = Math.tan(cam.fov * PI / 360), alto = SY0 + 1.55;
        co.el = .28;
        if (asp <= 1.25) { const fr = Math.min(.46, (pod.items.length * 48 + 174) / Hh); co.x = 0; co.D = Math.max(7, (pod.ancho + .5) / (tf * asp)); co.yc = alto - co.D * tf * (.9 - 2 * fr) * .5; pose(); return; }
        const pw = Hh <= 520 ? Math.min(300, W * .38) : Math.min(360, W * .4), f = Math.min(1, Math.max(.45, 1 - (pw + W * .035 + 16) / W));
        co.D = Math.max(7, (pod.ancho + .35) / (tf * asp * f)); co.D = Math.max(co.D, 2.9 / tf); co.x = (1 - f) * co.D * tf * asp; co.yc = alto; pose();
      }
      function cuadroPodio(dt) {
        tConf -= dt; if (tConf <= 0) { tConf = .07; ch.emite((Math.random() - .5) * 2 * (pod.ancho + 1), SY0 + 5.2, ZP + (Math.random() - .3) * 2.4, { n: 2, col: CONF, vel: .9, arriba: 0, tam: .07, vida: 3.6, g: 3, plano: true }); }
        for (const it of pod.items) {
          const o = it.o, f = o.fig.fig;
          if (it.k === 0) { o.fig.anim(tv, 'festeja'); gesto(o, 'risa'); }
          else if (it.ult) { o.fig.anim(tv + it.k, 'triste'); gesto(o, 'triste'); }
          else { o.fig.anim(tv + it.k, false); gesto(o, it.k === 1 ? 'feliz' : 'normal'); if (f && f.arms) { f.arms[1].rotation.x = -1.8; f.arms[1].rotation.z = -.6; f.arms[1].rotation.y = .35; } }
          o.porta.rotation.set(0, 0, 0); o.porta.position.y = 0; o.porta.scale.set(1, 1, 1);
        }
        encPodio();
      }

      const B = () => AU && AU.B;
      const ahora = () => AU ? AU.ahora() : 0;
      return {
        cuadro, podio, figs: () => PV.map(o => o.fig),
        tam(w, h) { W = w; Hh = h; cam.aspect = w / h; cam.updateProjectionMatrix(); encuadra(); if (fase === 'podio') encPodio(); else if (fase !== 'intro') { Object.assign(co, { az: 0, el: JG.el, D: JG.D, x: JG.x, yc: JG.yc, tz: JG.tz }); pose(); } else { camara(1); pose(); } },
        muestraHud() { if (hud) hud.hidden = false; marcador(); },
        juzga(p, k, tipo, err, racha) {
          const o = PV[p.i], f = LF[p.i], nt = NOTAS[k], xS = HX, yS = SYc + LY[p.i];
          o.juicio = tipo; o.tJ = 0;
          if (tipo) {
            f.hit = 0; f.perf = tipo === 2 ? 1 : 0; o.canta = nt.larga ? .2 : .32; o.vs += tipo === 2 ? 2.6 : 1.6;
            if (tipo === 2 && p.racha >= 8 && p.racha % 4 === 0) o.brazo = .5;
            ch.emite(xS, yS, SZ + .25, { n: tipo === 2 ? 9 : 5, col: tipo === 2 ? ['#fff3b0', '#ffd23f', '#ffffff', p.j.col] : ['#bff6ff', '#ffffff', p.j.col], vel: tipo === 2 ? 2.6 : 1.8, arriba: 1.6, tam: .09, vida: .4, g: 6 });
            const hd = o.g.position, hy = SY0 + o.alto * .86 + o.g.position.y - SY0; if (Math.random() < (tipo === 2 ? .75 : .45)) notita(hd.x + .05, hy, hd.z + .45, p.j.col, tipo === 2 && p.racha >= 16);
            if (p.hum && B()) B().acierto(ahora(), nt.f, tipo === 2, 1 / Math.sqrt(humanos.length));   // con varias personas, cada campanita más bajita
          } else {
            f.miss = 0; o.triste = .55; o.vs -= 1.2;
            if (p.hum && B()) { B().desafina(ahora(), nt.f); if (racha >= 10) B().uuh(ahora() + .05); }
            if (p.hum && racha >= 10) flashF = Math.max(flashF, .3);
          }
          marcador();
        },
        calla(k) { const g = AU && AU.voz[k]; if (!g) return; try { const a = ahora(), v = g.gain.value; g.gain.cancelScheduledValues(a); g.gain.setValueAtTime(Math.min(v, .5), a); g.gain.setTargetAtTime(.0001, a, .025); } catch (e) { /* ya pasó */ } },
        mult(p) { const o = PV[p.i]; o.pop = 1; o.brazo = .6; if (p.mult >= 3) animo = Math.min(1.2, animo + .2); if (p.hum && B()) { B().sube(ahora()); if (p.mult >= 4) B().silbido(ahora() + .1); } marcador(); },
        suelta(p, k) { PV[p.i].canta = 0; if (p.hum && B()) B().desafina(ahora(), NOTAS[k].f * .5); },
        completa(p, k) { const o = PV[p.i]; o.canta = .35; o.brazo = .6; o.vs += 2; LF[p.i].hit = 0; LF[p.i].perf = 1; ch.emite(HX, SYc + LY[p.i], SZ + .25, { n: 12, col: ['#fff3b0', '#ffd23f', '#ffffff', p.j.col], vel: 3, arriba: 2, tam: .1, vida: .5, g: 6 }); notita(o.g.position.x + .05, SY0 + o.alto * .9, o.g.position.z + .45, p.j.col, true); if (p.hum && B()) B().brillo(ahora()); marcador(); },
        boton(p) { LF[p.i].press = 1; },
        gran() { flashF = 1; animo = Math.min(1.3, animo + .4); if (B()) { const a = ahora(); B().rumor(a, 2.4, 1.1, 900); B().silbido(a + .3); B().silbido(a + .8); } },
        tiempo() {
          cartel('¡Bravo!'); flashF = 1; marcador();
          if (B()) { const a = ahora() + .4; B().aplauso(a, 3.6, 1.2); B().rumor(a, 3.4, 1.3, 850); B().silbido(a + .5); B().silbido(a + 1.3); }
        },
        cierra() {
          ch.cierra(); propios.forEach(x => x.dispose()); tmp.forEach(x => x.dispose()); esc.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); MINI.suelta(esc);
          if (conDom) { [hud, cartelE].forEach(e => e && e.remove()); X.dom.classList.remove('ka-raiz'); if (!--usos && hoja) { hoja.remove(); hoja = null; } }
        }
      };
    }

    if (!pr) {
      V = vista();
      if (!X.demo) {
        X.ui.intro({ titulo: 'Noche de Karaoke', regla: 'Toca el botón justo cuando cada nota llegue a la línea, y mantenlo en las notas largas. ¡Gana quien haga más puntos!', accion: 'cantar', pista: 'Si aciertas seguido, la racha multiplica tus puntos. Al final viene el gran final: todo vale doble.', espera: 3800 })
          .then(() => { if (hecho) return; fase = 'cuenta'; V.muestraHud(); if (AU) { despierta(); AU.enciende(); } return X.ui.cuenta(); })
          .then(() => { if (hecho) return; X.ent.limpia(); for (const q of dedo) q.ap = false; t = -.6; fase = 'juego'; });
        const cj = X.dom.querySelector('.mn-caja');
        if (cj) {
          // aquí no hay que moverse: fuera la fila de las flechas, y el dedo toca en vez de arrastrar
          cj.querySelectorAll('.mn-teclas').forEach(d => { const f = d.querySelectorAll('.mn-fila'); if (f.length > 1) f[0].remove(); });
          cj.querySelectorAll('.mn-nota').forEach(e => { e.textContent = e.textContent.replace('o con el dedo: arrastra y toca el botón', humanos.length > 1 ? 'o con el dedo: tu botón o tu mitad de la pantalla' : 'o con el dedo: toca la pantalla o el botón').replace('o tu mando: palanca y botón A', 'o tu mando: botón A'); });
          const rg = cj.querySelector('.mn-regla');
          if (rg) {
            const ley = MINI.el('div', 'ka-ley'); rg.after(ley);
            [['nota', 'Nota', 'tócala justo en la línea'], ['larga', 'Nota larga', 'mantén el botón'], ['estrella', 'Gran final', 'todo vale doble']].forEach(([ic, a, b]) => { const d = MINI.el('div', null, null, ley); d.innerHTML = SVG[ic]; MINI.el('b', null, a, d); MINI.el('span', null, b, d); });
          }
        }
      }
    }

    return {
      escena: esc, camara: cam, fin, tick,
      tam(w, h) { if (V) V.tam(w, h); else { cam.aspect = w / h; cam.updateProjectionMatrix(); } },
      cierra() { hecho = true; oyentes.forEach(f => f()); if (AU) AU.cierra(); if (V) V.cierra(); },
      dev: {
        P, NOTAS, get fase() { return fase; }, get t() { return t; }, get orden() { return orden; }, get hecho() { return hecho; },
        get pausa() { return pausa; }, set pausa(v) { pausa = !!v; }, get marca() { return P.map(p => p.pts); }, get audio() { return AU ? { estado: AC && AC.state, vivo: AU.vivo(), latencia: +AU.latencia().toFixed(4), base: AC.baseLatency, salida: AC.outputLatency } : null; },
        get desfase() { return AU ? AU.desfase() : null; },
        get figs() { return V ? V.figs() : []; },
        salta(s) { t = clamp(s, -1, DUR - .05); for (const p of P) { while (p.k < NN && NOTAS[p.k].t < t - .2) { p.est[p.k] = 1; p.k++; } p.hold = null; } }
      }
    };
  }

  // Para las pruebas: dibuja la canción sin bocinas y dice qué tan fuerte suena cada parte (promesa).
  MINI.karaokeMide = async (seg = DUR + 1, solo, crudo) => {
    const sr = 22050, oc = new OfflineAudioContext(2, Math.ceil(seg * sr), sr), B = banda(oc, oc.destination), E = partitura(B, []);
    B.sal.gain.value = VOL; if (crudo) { B.sal.disconnect(); B.sal.connect(oc.destination); }
    const deja = solo ? new Set(solo) : null;
    for (const e of E) { if (e.t > seg) break; if (deja) { const s = e.f.toString(); if (![...deja].some(k => s.includes('B.' + k))) continue; } e.f(e.t + .05); }
    const buf = await oc.startRendering(), d = buf.getChannelData(0), out = [];
    let pico = 0; for (let i = 0; i < d.length; i++) pico = Math.max(pico, Math.abs(d[i]));
    for (let s = 0; s < seg; s += 2) { let r = 0; const a = Math.floor(s * sr), b = Math.min(d.length, Math.floor((s + 2) * sr)); for (let i = a; i < b; i++) r += d[i] * d[i]; out.push(+Math.sqrt(r / Math.max(1, b - a)).toFixed(3)); }
    return { pico: +pico.toFixed(3), rms: out };
  };
})();
