'use strict';
/* Sonido del tablero: efectos cortos y una musiquita de fondo, todo hecho con el sintetizador del navegador (sin archivos).
   SON.e('moneda') toca un efecto. SON.musica(zona) pone la música de esa zona (0 playa … 3 volcán; -1 la apaga).
   SON.conf({ mudo, musica }) prende o apaga. El navegador solo deja sonar después del primer clic o tecla. */
const SON = (() => {
  let ac = null, sal = null, mudo = false, conMusica = true, zona = -1, reloj = 0, paso = 0, sig = 0, mus = null;
  function ctx() {
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); sal = ac.createGain(); sal.gain.value = 2.2; const tope = ac.createDynamicsCompressor(); tope.threshold.value = -14; tope.knee.value = 10; tope.ratio.value = 8; tope.attack.value = .003; tope.release.value = .2; sal.connect(tope); tope.connect(ac.destination); mus = ac.createGain(); mus.gain.value = .0; mus.connect(sal); }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { ac = null; }
    return ac;
  }
  function nota(f, t0, d, tipo = 'sine', v = .12, f2, dst) {
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t + t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + t0 + d);
    g.gain.setValueAtTime(.0001, t + t0); g.gain.linearRampToValueAtTime(v, t + t0 + .012); g.gain.exponentialRampToValueAtTime(.0001, t + t0 + d); o.connect(g); g.connect(dst || sal); o.start(t + t0); o.stop(t + t0 + d + .03);
  }
  function ruido(t0, d, v = .08, f = 1800, q = 1, dst) {
    const t = ac.currentTime, n = Math.max(1, Math.floor(ac.sampleRate * d)), b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(v, t + t0); g.gain.exponentialRampToValueAtTime(.0001, t + t0 + d); s.connect(fl); fl.connect(g); g.connect(dst || sal); s.start(t + t0);
  }
  const E = {
    paso: () => { nota(420, 0, .07, 'triangle', .07, 620); ruido(0, .05, .03, 900, .8); },
    toc: () => nota(660, 0, .08, 'sine', .1),
    tic: () => nota(880, 0, .04, 'sine', .05),
    dado: () => { for (let i = 0; i < 7; i++) nota(300 + Math.random() * 500, i * .1, .05, 'square', .03); },
    moneda: () => { nota(988, 0, .08, 'square', .045); nota(1319, .07, .22, 'square', .045); },
    monedas: () => { for (let i = 0; i < 5; i++) { nota(988 + i * 60, i * .07, .07, 'square', .035); nota(1319 + i * 80, i * .07 + .04, .12, 'square', .035); } },
    malo: () => nota(240, 0, .38, 'sawtooth', .055, 110),
    trampa: () => { nota(196, 0, .5, 'sawtooth', .06, 82); nota(233, .02, .5, 'square', .03, 98); ruido(0, .4, .06, 300, .6); },
    estrella: () => [523, 659, 784, 1047, 1319].forEach((f, i) => nota(f, i * .09, .34, 'triangle', .12)),
    puerta: () => [392, 523, 659, 784].forEach((f, i) => nota(f, i * .07, .5, 'triangle', .1)),
    zona: () => { [262, 330, 392, 523].forEach(f => nota(f, 0, .9, 'triangle', .06)); [523, 659, 784].forEach((f, i) => nota(f, .25 + i * .12, .5, 'sine', .08)); },
    carta: () => { nota(440, 0, .1, 'triangle', .08); nota(660, .09, .16, 'triangle', .08); },
    compra: () => { nota(1568, 0, .06, 'square', .04); nota(2093, .06, .28, 'square', .04); ruido(.0, .08, .04, 5000, 2); },
    objeto: () => [659, 880, 1175].forEach((f, i) => nota(f, i * .06, .2, 'triangle', .09)),
    viaje: () => { nota(300, 0, .9, 'sine', .07, 900); ruido(0, .9, .03, 1200, .5); },
    cae: () => nota(900, 0, .7, 'sine', .07, 160),
    ola: () => { ruido(0, 1.6, .12, 600, .4); ruido(.3, 1.2, .08, 1400, .5); },
    risa: () => [392, 349, 392, 349, 330].forEach((f, i) => nota(f, i * .09, .09, 'square', .035)),
    gana: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => nota(f, i * .15, .34, 'triangle', .12))
  };
  function e(k) { if (mudo || !ctx() || !E[k]) return; try { E[k](); } catch (er) { } }

  /* música: una rueda de cuatro acordes con marimba, bajo y sonajas; cada zona tiene su tono y su paso */
  const ESC = [0, 2, 4, 7, 9], hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const ZON = [
    { base: 60, bpm: 104, acordes: [0, 7, 9, 5], onda: 'sine' },        // playa: do mayor, alegre
    { base: 62, bpm: 96, acordes: [0, 5, 7, 0], onda: 'triangle' },     // valle: re mayor, tranquila
    { base: 57, bpm: 112, acordes: [0, 3, 7, 5], onda: 'triangle' },    // altura: la, con prisa de ciudad
    { base: 52, bpm: 88, acordes: [0, 1, 0, -2], onda: 'sawtooth' }     // volcán: mi, tensa
  ];
  let sem = 5;
  const rnd = () => (sem = sem * 16807 % 2147483647) / 2147483647;
  function compas() {
    if (!ac || zona < 0 || mudo || !conMusica) return;
    const Z = ZON[zona], dur = 60 / Z.bpm / 2;
    while (sig < ac.currentTime + .25) {
      const t0 = Math.max(0, sig - ac.currentTime), k = paso % 32, ac4 = Z.acordes[(k >> 3) % 4], raiz = Z.base + ac4, menor = zona === 3 || ac4 === 9;
      if (k % 8 === 0) nota(hz(raiz - 24), t0, dur * 5, 'triangle', .1, null, mus);
      if (k % 8 === 4) nota(hz(raiz - 17), t0, dur * 3, 'triangle', .06, null, mus);
      if (k % 2 === 0 || rnd() < .45) { const g = ESC[Math.floor(rnd() * 5)] + (menor && rnd() < .5 ? -1 : 0), oct = rnd() < .3 ? 12 : 0; nota(hz(raiz + g + oct), t0, dur * 1.6, Z.onda === 'sawtooth' ? 'triangle' : Z.onda, .075, null, mus); }
      if (k % 4 === 2) ruido(t0, .05, .025, 6000, 3, mus);
      if (k % 8 === 6 && zona !== 1) ruido(t0, .03, .02, 8000, 4, mus);
      sig += dur; paso++;
    }
  }
  function musica(z) {
    if (z === zona) return; zona = z; sem = 5 + z * 7; paso = 0;
    if (!ctx()) return;
    sig = ac.currentTime + .1; mus.gain.cancelScheduledValues(ac.currentTime); mus.gain.setTargetAtTime(z < 0 || !conMusica || mudo ? 0 : .5, ac.currentTime, .4);
    clearInterval(reloj); if (z >= 0) reloj = setInterval(compas, 90);
  }
  function conf(o) {
    if (o.mudo != null) mudo = !!o.mudo; if (o.musica != null) conMusica = !!o.musica;
    if (ac && mus) mus.gain.setTargetAtTime(zona < 0 || !conMusica || mudo ? 0 : .5, ac.currentTime, .3);
  }
  return { e, musica, conf, despierta: ctx, get mudo() { return mudo; }, get conMusica() { return conMusica; }, get nodos() { return { ac, sal, mus }; } };   // `nodos` es solo para medir el volumen en las pruebas
})();
