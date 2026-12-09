'use strict';
/* Sonido de La Isla: efectos y música, todo hecho con el sintetizador del navegador (sin archivos de audio).
     SON.e('moneda')            toca un efecto corto (la lista está en EFECTOS, más abajo). SON.e('sale', { n: 6 }) le pasa datos a los que los usan.
     SON.musica(n)              pone una pista con fundido: 0 playa, 1 valle, 2 altura, 3 volcán, 4 minijuego o duelo, 5 final; -1 la apaga.
     SON.conf({ mudo, musica }) prende o apaga todo, o solo la música.
     SON.despierta()            arranca el audio (el navegador solo deja sonar después del primer clic o tecla).
   Para las pruebas: SON.nodos ({ ac, sal, mus, fin, vivos }), SON.pistas, SON.efectos y SON.fuera() (dibuja el sonido sin bocinas).

   Cómo está hecho:
   1. PISTAS son las partituras: melodías escritas nota por nota, acordes, y patrones de bajo, arpegio, rasgueo y percusión.
   2. compila() convierte cada partitura en una lista de pasos (semicorcheas) con lo que suena en cada uno.
   3. motor() es el sintetizador: instrumentos hechos con osciladores y ruido filtrado, una sala (eco) y la mesa de mezcla.
   4. El director programa las notas un poquito antes de que suenen y funde una pista con la siguiente. */
const SON = (() => {
  const MUSV = .09;                                   // volumen del canal de música: va por debajo de los efectos
  const hz = n => 440 * Math.pow(2, (n - 69) / 12), lim = (x, a, b) => Math.min(b, Math.max(a, x)), mod = (a, n) => ((a % n) + n) % n;

  /* ================= 1. LAS PARTITURAS =================
     bpm: tiempos por minuto · div: pasos por tiempo · comp: pasos por compás · eco: pasos que tarda el eco · esc: la escala (para la segunda voz)
     forma: «A0 B0 A1 B1» = sección A, sección B y otra vuelta con la variante 1, que suma instrumentos.
     sec:   cada sección trae sus acordes (`ac`, un compás entre barras) y sus líneas escritas. Una línea es una fila de fichas
            nota:avance[:suena] en pasos («e5:3» = mi de la quinta octava, 3 pasos; «r» = silencio; «|» separa compases).
     capas: quién toca y cómo se mezcla. k = qué toca (mel: una línea escrita · bajo, arp: patrón sobre el acorde · rasg: rasgueo o
            acorde seco · pad: acordes largos · bat: percusión, una letra por paso). i = instrumento · v = volumen · pan = lado ·
            rev, eco = cuánta sala y cuánto eco · si = en qué variantes suena · en = en qué secciones · gr: -2 = una tercera abajo. */
  const UNO = ['o', '', '', '', '', '', '', ''];      // un golpe al empezar la sección y nada más
  const PISTAS = [
    { /* 0 · Playa (Los Cabos): calipso ligero en do mayor. Canta el tambor de acero; marimba, sonajas y clave */
      n: 'playa', bpm: 108, div: 4, comp: 16, eco: 3, vol: 1, esc: 'c d e f g a b', forma: 'A0 B0 A1 B1',
      capas: [
        { k: 'mel', de: 'mel', i: 'steel', v: 1.41, pan: .12, rev: .3, eco: .2 },
        { k: 'mel', de: 'mel', i: 'steel', v: .72, pan: -.25, rev: .3, gr: -2, si: '1' },
        { k: 'mel', de: 'ctr', i: 'quena', v: .35, pan: .35, rev: .4, si: '1' },
        { k: 'arp', i: 'marimba', v: .42, pan: -.35, rev: .2, reg: 53, p: ['r:1 2:1 3:2 r:1 1:1 2:2 r:1 2:1 3:2 r:1 1:1 2:2'] },
        { k: 'rasg', i: 'nylon', v: .4, pan: .4, rev: .15, reg: 55, p: ['..x...x...x...x.'], si: '1' },
        { k: 'bajo', i: 'bajo', v: .46, reg: 36, p: ['1:3 1:3 5:2 8:3 5:3 1:2'] },
        { k: 'pad', i: 'pad', v: .11, rev: .4, reg: 55 },
        { k: 'bat', i: 'bombo', v: .42, p: ['x.......x.....o.'] },
        { k: 'bat', i: 'clave', v: .34, pan: .45, rev: .25, p: ['x..x..x...x.x...'] },
        { k: 'bat', i: 'sonaja', v: .21, pan: -.45, p: ['x.oox.oox.oox.oo'] },
        { k: 'bat', i: 'conga', m: 62, v: .38, pan: .25, rev: .15, p: ['....x.....x.x...'], si: '1' },
        { k: 'bat', i: 'conga', m: 57, v: .36, pan: .3, rev: .15, p: ['..o.....o.....x.'], fin: '..o.....o.x.x.xx', si: '1' },
        { k: 'bat', i: 'platillo', v: .59, rev: .3, p: UNO, si: '1' }
      ],
      sec: {
        A: {
          ac: 'C | Am | F | G | C | Am | F G | C',
          mel: 'e5:3 g5:3 c6:4 a5:2 g5:4 | a5:3 c6:3 e6:4 d6:2 c6:4 | f5:2 a5:2 c6:2 a5:2 f5:3 a5:3 g5:2 | g5:6 r:2 b5:2 d6:2 b5:2 g5:2 | ' +
            'e5:3 g5:3 c6:4 a5:2 g5:4 | a5:3 c6:3 e6:4 g6:2 e6:4 | f6:2 e6:2 d6:2 c6:2 b5:3 a5:3 g5:2 | c6:4 g5:2 e5:2 c5:4 r:4',
          ctr: 'c5:8 g4:8 | a4:8 e5:8 | c5:8 a4:8 | b4:8 d5:8 | c5:8 e5:8 | e5:8 c5:8 | a4:4 c5:4 d5:4 b4:4 | g4:4 c5:4 e5:4 r:4'
        },
        B: {
          ac: 'F | C | G | C | F | Em Am | Dm | G',
          mel: 'a5:3 a5:1 c6:2 a5:2 f5:3 a5:5 | g5:3 g5:1 e5:2 g5:6 r:4 | b5:3 b5:1 d6:2 b5:2 g5:3 b5:5 | c6:3 c6:1 g5:2 e6:6 r:4 | ' +
            'f6:2 e6:2 c6:2 a5:2 c6:3 a5:3 f5:2 | g5:2 b5:2 e6:4 e6:2 c6:2 a5:4 | d5:2 f5:2 a5:2 d6:2 f6:3 e6:3 d6:2 | d6:6 r:2 g5:2 a5:2 b5:2 d6:2',
          ctr: 'c5:8 a4:8 | g4:8 c5:8 | d5:8 b4:8 | c5:8 e5:8 | f5:8 c5:8 | b4:8 c5:8 | d5:8 f5:8 | d5:8 b4:8'
        }
      }
    },
    { /* 1 · Valle (Cochabamba, eterna primavera): un 6/8 tranquilo entre sol mayor y mi menor. Canta la zampoña; charango en arpegio */
      n: 'valle', bpm: 66, div: 6, comp: 12, eco: 2, vol: 1, esc: 'g a b c d e f#', forma: 'A0 B0 A1 B1',
      capas: [
        { k: 'mel', de: 'mel', i: 'zampona', v: .67, pan: -.1, rev: .4, eco: .22 },
        { k: 'mel', de: 'mel', i: 'zampona', v: .34, pan: .25, rev: .4, gr: -2, si: '1' },
        { k: 'mel', de: 'ctr', i: 'quena', v: .36, pan: .4, rev: .45, si: '1' },
        { k: 'arp', i: 'charango', v: 1.27, pan: .3, rev: .25, reg: 52, p: ['0:2 2:2 3:2 4:2 3:2 2:2'] },
        { k: 'bajo', i: 'bajo', v: .46, reg: 38, p: ['1:6 5:6', '1:6 5:4 1:2'] },
        { k: 'pad', i: 'pad', v: .13, rev: .45, reg: 55 },
        { k: 'bat', i: 'bombon', v: .36, rev: .15, p: ['x.........o.'] },
        { k: 'bat', i: 'sonaja', v: .15, pan: -.4, rev: .1, p: ['..x.x...x.x.'] },
        { k: 'bat', i: 'aro', v: .27, pan: .3, rev: .25, p: ['......x.....'], si: '1' }
      ],
      sec: {
        A: {
          ac: 'G | D | Em | Em | C | G | D7 | G',
          mel: 'd5:4 e5:2 g5:6 | a5:4 g5:2 e5:2 d5:4 | e5:4 g5:2 b5:6 | b5:2 a5:2 g5:2 e5:6 | g5:4 e5:2 g5:4 a5:2 | b5:4 d6:2 b5:6 | a5:2 b5:2 a5:2 g5:2 e5:2 d5:2 | g5:8 r:4',
          ctr: 'b4:12 | a4:12 | g4:12 | b4:6 g4:6 | e5:12 | d5:12 | f#4:6 a4:6 | b4:12'
        },
        B: {
          ac: 'Em | B7 | Em | Em | C | G | B7 | Em',
          mel: 'b5:4 b5:2 e6:4 d6:2 | b5:6 f#5:2 a5:2 b5:2 | g5:4 a5:2 b5:4 g5:2 | e5:6 r:2 e5:2 g5:2 | c6:4 b5:2 g5:4 e5:2 | d6:4 b5:2 g5:6 | f#5:2 a5:2 b5:2 d#6:4 b5:2 | e6:6 r:6',
          ctr: 'g4:12 | f#4:12 | e4:6 g4:6 | b4:12 | c5:12 | b4:12 | a4:6 f#4:6 | g4:12'
        }
      }
    },
    { /* 2 · Altura (La Paz, la ciudad en las nubes): huayno con prisa de ciudad, en la menor. Quena, charango rasgueado y banda */
      n: 'altura', bpm: 116, div: 4, comp: 16, eco: 3, vol: 1, esc: 'a b c d e f g', forma: 'A0 B0 A1 B1',
      capas: [
        { k: 'mel', de: 'mel', i: 'quena', v: .91, pan: -.1, rev: .3, eco: .25 },
        { k: 'mel', de: 'mel', i: 'zampona', v: .37, pan: .25, rev: .3, gr: -2, si: '1' },
        { k: 'rasg', i: 'charango', v: .61, pan: .35, rev: .15, reg: 60, p: ['d.dud.dud.dud.du'] },
        { k: 'rasg', i: 'metal', v: .56, pan: -.35, rev: .3, lp: 3000, reg: 55, n: 3, p: ['x.....x.........', '........x.x.....'], si: '1' },
        { k: 'bajo', i: 'bajo', v: .44, reg: 36, p: ['1:3 1:1 5:2 1:2 1:3 1:1 5:2 8:2'] },
        { k: 'pad', i: 'pad', v: .1, rev: .4, reg: 55 },
        { k: 'bat', i: 'bombo', v: .41, p: ['x...x...x...x...'] },
        { k: 'bat', i: 'caja', v: .44, rev: .15, p: ['....x.......x...'], fin: '....x.......x.xx' },
        { k: 'bat', i: 'hat', v: .22, pan: .3, p: ['x.xox.xox.xox.xo'] },
        { k: 'bat', i: 'platillo', v: .63, rev: .3, p: UNO, si: '1' }
      ],
      sec: {
        A: {
          ac: 'Am | C | G | Am | Am | C | E7 | Am',
          mel: 'e5:2 a5:1 a5:1 c6:2 a5:2 e5:2 a5:2 c6:4 | d6:2 c6:1 c6:1 e6:2 c6:2 g5:4 r:4 | d6:2 b5:1 b5:1 d6:2 b5:2 g5:2 a5:2 b5:4 | a5:2 c6:1 a5:1 g5:2 e5:2 a5:6 r:2 | ' +
            'e5:2 a5:1 a5:1 c6:2 a5:2 e5:2 a5:2 c6:4 | e6:2 d6:1 c6:1 e6:2 g6:2 e6:4 r:4 | e6:2 d6:1 d6:1 b5:2 g#5:2 b5:2 d6:2 e6:4 | c6:2 a5:1 g5:1 a5:6 r:6'
        },
        B: {
          ac: 'F | C | G | Am | F | C | E7 | Am',
          mel: 'a5:2 c6:2 a5:1 c6:1 a5:2 f5:2 a5:2 c6:4 | g5:2 c6:2 g5:1 c6:1 g5:2 e5:2 g5:2 c6:4 | g5:2 b5:2 d6:1 b5:1 d6:2 g6:4 d6:4 | e6:2 c6:2 a5:1 c6:1 a5:2 e5:4 r:4 | ' +
            'c6:2 a5:2 c6:1 a5:1 f5:2 a5:2 c6:2 f6:4 | e6:2 c6:2 e6:1 c6:1 g5:2 c6:2 e6:2 g6:4 | e6:2 e6:2 d6:1 e6:1 d6:2 b5:2 g#5:2 b5:4 | a5:2 c6:1 a5:1 e5:2 a5:2 a5:8'
        }
      }
    },
    { /* 3 · Volcán: tensa y aventurera, en re menor. Tambores graves en 3+3+2, cuerdas pellizcadas y un corno que cuenta la aventura */
      n: 'volcan', bpm: 100, div: 4, comp: 16, eco: 3, vol: 1, esc: 'd e f g a bb c', forma: 'A0 B0 A1 B1',
      capas: [
        { k: 'mel', de: 'mel', i: 'corno', v: .65, rev: .4, eco: .15 },
        { k: 'mel', de: 'mel', i: 'zampona', v: .31, pan: .3, rev: .45, eco: .2, en: 'A', si: '1' },
        { k: 'mel', de: 'mel', i: 'metal', v: .69, pan: -.25, rev: .35, lp: 2800, oct: -1, en: 'B', si: '1' },
        { k: 'mel', de: 'ctr', i: 'campana', v: .53, pan: -.4, rev: .5, eco: .3, si: '1' },
        { k: 'arp', i: 'pizz', v: .92, pan: .3, rev: .25, reg: 45, p: ['0:2 2:2 3:2 2:2 1:2 2:2 3:2 2:2'] },
        { k: 'bajo', i: 'bajo', v: .52, reg: 33, p: ['1:6 r:2 1:2 r:2 5:4'] },
        { k: 'pad', i: 'pad', v: .13, rev: .5, reg: 53 },
        { k: 'bat', i: 'tom', m: 41, v: .57, pan: -.2, rev: .2, p: ['x.......x.......'] },
        { k: 'bat', i: 'tom', m: 48, v: .35, pan: .25, rev: .2, p: ['...x..x....x..x.'], fin: '...x..x.x.xxx.xx' },
        { k: 'bat', i: 'timbal', m: 38, v: 1.25, rev: .3, p: UNO, en: 'B' },
        { k: 'bat', i: 'sonaja', v: .13, pan: .4, p: ['..x...x...x...x.'] },
        { k: 'bat', i: 'clave', v: .24, pan: -.45, rev: .3, p: ['......x......x..'], si: '1' },
        { k: 'bat', i: 'platillo', v: .63, rev: .4, p: UNO, en: 'B' }
      ],
      sec: {
        A: {
          ac: 'Dm | Dm | Bb | A | Dm | Dm | Gm | A',
          mel: 'd5:6 a4:2 d5:2 e5:2 f5:4 | e5:3 d5:3 a4:6 r:4 | d5:6 bb4:2 d5:2 e5:2 f5:4 | e5:3 c#5:3 a4:6 r:4 | ' +
            'd5:6 a4:2 d5:2 e5:2 f5:4 | a5:3 g5:3 f5:4 e5:2 d5:4 | bb5:6 a5:2 g5:2 f5:2 d5:4 | e5:4 c#5:4 e5:2 g5:2 a5:4',
          ctr: 'r:16 | r:8 d6:2 a5:2 f5:2 a5:2 | r:16 | r:8 c#6:2 a5:2 e5:2 a5:2 | r:16 | r:16 | r:16 | r:16'
        },
        B: {
          ac: 'Bb | C | Dm | Dm | Bb | C | A | A',
          mel: 'f5:4 bb5:6 a5:2 f5:4 | g5:4 c6:6 bb5:2 g5:4 | a5:4 d6:8 c6:2 a5:2 | f5:3 e5:3 d5:6 r:4 | ' +
            'f5:4 bb5:6 d6:2 bb5:4 | e6:4 c6:6 g5:2 c6:4 | c#6:6 a5:2 e5:4 a5:4 | c#6:2 d6:2 e6:8 r:4'
        }
      }
    },
    { /* 4 · Minijuego o duelo: rápida y juguetona, en fa mayor. Xilófono, bajo que brinca y acordes a contratiempo */
      n: 'minijuego', bpm: 150, div: 4, comp: 16, eco: 3, vol: 1, esc: 'f g a bb c d e', forma: 'A0 B0 A1 B1',
      capas: [
        { k: 'mel', de: 'mel', i: 'xilo', v: 1.3, pan: .1, rev: .2 },
        { k: 'mel', de: 'mel', i: 'pulso', v: .7, pan: -.2, rev: .2, eco: .12, lp: 3200, oct: -1, si: '1' },
        { k: 'mel', de: 'mel', i: 'xilo', v: .62, pan: .3, rev: .2, gr: -2, si: '1' },
        { k: 'rasg', i: 'nylon', v: .48, pan: -.35, rev: .12, reg: 57, p: ['..x...x...x...x.'] },
        { k: 'bajo', i: 'bajo', v: .53, reg: 36, p: ['1:4:2 -5:4:2 1:4:2 -5:4:2', '1:4:2 -5:4:2 1:2 3:2 5:2 3:2'] },
        { k: 'pad', i: 'pad', v: .092, rev: .3, reg: 55 },
        { k: 'bat', i: 'bombo', v: .41, p: ['x.......x.......', 'x.....x.x.......'] },
        { k: 'bat', i: 'caja', v: .43, rev: .12, p: ['....x.......x...', '....x..o....x.o.'], fin: '....x...x.x.xxxx' },
        { k: 'bat', i: 'hat', v: .21, pan: .3, p: ['o.x.o.x.o.x.o.x.'] },
        { k: 'bat', i: 'platillo', v: .65, rev: .3, p: UNO },
        { k: 'arp', i: 'campana', v: .28, pan: .4, rev: .4, reg: 72, p: ['0:4 2:4 3:4 2:4'], si: '1' }
      ],
      sec: {
        A: {
          ac: 'F | F | Bb | C | F | Dm | Gm C | F',
          mel: 'c6:2 a5:2 f5:2 a5:2 c6:2 f6:2 c6:4 | d6:1 c6:1 a5:2 c6:1 a5:1 f5:2 a5:4 r:4 | d6:2 bb5:2 f5:2 bb5:2 d6:2 f6:2 d6:4 | e6:1 d6:1 c6:2 d6:1 c6:1 bb5:2 g5:2 e5:2 c5:4 | ' +
            'c6:2 a5:2 f5:2 a5:2 c6:2 f6:2 c6:4 | d6:1 e6:1 f6:2 e6:1 d6:1 a5:2 d6:4 r:4 | g5:2 bb5:2 d6:2 g6:2 e6:2 c6:2 g5:2 bb5:2 | a5:2 f5:2 c6:2 a5:2 f6:4 r:4'
        },
        B: {
          ac: 'Bb | F | C | F | Bb | F | G7 | C',
          mel: 'f5:2 r:2 bb5:2 r:2 d6:3 c6:1 bb5:4 | a5:2 r:2 c6:2 r:2 f6:3 d6:1 c6:4 | g5:2 r:2 c6:2 r:2 e6:3 d6:1 c6:2 bb5:2 | a5:2 c6:2 f6:4 r:8 | ' +
            'd6:2 d6:1 d6:1 c6:2 bb5:2 d6:2 f6:2 d6:4 | c6:2 c6:1 c6:1 a5:2 f5:2 a5:2 c6:2 a5:4 | b5:2 d6:2 f6:2 d6:2 b5:2 d6:2 g6:4 | e6:2 c6:2 g5:2 c6:2 e6:2 r:2 g5:1 a5:1 bb5:1 b5:1'
        }
      }
    },
    { /* 5 · Final o victoria: fiesta en re mayor. Banda de metales, tambor de acero, palmas y platillos */
      n: 'final', bpm: 126, div: 4, comp: 16, eco: 3, vol: 1, esc: 'd e f# g a b c#', forma: 'A0 B0 A1 B1',
      capas: [
        { k: 'mel', de: 'mel', i: 'metal', v: 1.52, pan: -.1, rev: .3, lp: 3000, en: 'A' },
        { k: 'mel', de: 'mel', i: 'steel', v: 1.29, pan: .15, rev: .3, eco: .15, en: 'B' },
        { k: 'mel', de: 'mel', i: 'metal', v: .86, pan: -.3, rev: .3, lp: 2600, gr: -2, si: '1' },
        { k: 'mel', de: 'mel', i: 'steel', v: .8, pan: .3, rev: .3, en: 'A', si: '1' },
        { k: 'mel', de: 'mel', i: 'metal', v: .88, pan: -.1, rev: .3, lp: 3000, en: 'B', si: '1' },
        { k: 'arp', i: 'marimba', v: .39, pan: .35, rev: .2, reg: 50, p: ['0:2 2:2 3:2 2:2 4:2 2:2 3:2 2:2'] },
        { k: 'rasg', i: 'nylon', v: .37, pan: -.4, rev: .12, reg: 57, p: ['..x...x...x...x.'] },
        { k: 'bajo', i: 'bajo', v: .45, reg: 36, p: ['1:3 1:1 5:4 1:3 1:1 5:2 8:2'] },
        { k: 'pad', i: 'pad', v: .1, rev: .35, reg: 55 },
        { k: 'bat', i: 'bombo', v: .42, p: ['x...x...x...x...'] },
        { k: 'bat', i: 'palmas', v: .54, rev: .2, p: ['....x.......x...'] },
        { k: 'bat', i: 'caja', v: .24, rev: .12, p: ['..o.o.xo..o.o.xo'], fin: '..o.o.xox.x.xxxx' },
        { k: 'bat', i: 'sonaja', v: .21, pan: .4, p: ['x.oox.oox.oox.oo'] },
        { k: 'bat', i: 'platillo', v: .36, rev: .35, p: ['x', '', '', '', 'o', '', '', ''] },
        { k: 'arp', i: 'campana', v: .26, pan: .45, rev: .45, reg: 74, p: ['r:2 2:2 3:4 r:2 2:2 4:4'], si: '1' }
      ],
      sec: {
        A: {
          ac: 'D | Bm | G | A | D | Bm | Em A | D',
          mel: 'd5:3 f#5:3 a5:2 d6:4 a5:4 | b5:3 a5:3 f#5:2 d5:4 f#5:4 | g5:3 b5:3 d6:2 e6:4 d6:4 | c#6:3 b5:3 a5:2 e5:2 a5:2 c#6:2 e6:2 | ' +
            'f#6:3 e6:3 d6:2 a5:4 d6:4 | d6:3 c#6:3 b5:2 f#5:4 b5:4 | g5:2 b5:2 e6:4 e6:2 c#6:2 a5:2 c#6:2 | d6:6 r:2 a5:2 f#5:2 d5:4'
        },
        B: {
          ac: 'G | D | A | Bm | G | D | E7 | A',
          mel: 'b5:2 b5:2 d6:2 b5:2 g5:3 b5:5 | a5:2 a5:2 d6:2 a5:2 f#5:3 a5:5 | c#6:2 c#6:2 e6:2 c#6:2 a5:3 c#6:5 | d6:3 c#6:3 b5:6 r:4 | ' +
            'd6:2 d6:2 g6:2 d6:2 b5:3 d6:5 | d6:2 d6:2 f#6:2 d6:2 a5:3 d6:5 | e6:2 d6:2 b5:2 g#5:2 b5:2 d6:2 e6:4 | e6:3 c#6:3 a5:2 a5:2 b5:2 c#6:2 e6:2'
        }
      }
    }
  ];

  /* ================= 2. DE LA PARTITURA A LOS PASOS ================= */
  const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const pc = s => PC[s[0].toLowerCase()] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
  const midi = s => { const m = /^([a-g][#b]?)(\d)$/.exec(s); return m ? pc(m[1]) + 12 * (+m[2] + 1) : NaN; };
  const TIPO = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], dim: [0, 3, 6], 6: [0, 4, 7, 9] };
  const GRADO = { 1: 0, 2: 2, 4: 5, 6: 9, 8: 12 };   // grados del bajo; el 3, el 5 y el 7 salen del acorde
  // "e5:3 g5:3 r:2" → [[paso, ficha, cuánto suena, fuerza], …]. «!» al final de una ficha la acentúa y «?» la suaviza
  function fichas(s, comp, quien) {
    const ev = []; let p = 0, av = 2;
    for (const k of s.trim().split(/\s+/)) {
      if (k === '|') { if (p % comp) console.warn('SON: compás mal contado en ' + quien + ' (paso ' + p + ')'); continue; }
      const q = k.split(':'), m = /^(.+?)([!?]?)$/.exec(q[0]); if (q[1]) av = +q[1];
      if (m[1] !== 'r') ev.push([p, m[1], q[2] ? +q[2] : av, m[2] === '!' ? 1.25 : m[2] === '?' ? .6 : 1]);
      p += av;
    }
    ev.largo = p; return ev;
  }
  // "C | Am | F G" → el acorde que manda en cada paso ({ r: raíz, t: intervalos, b: bajo })
  function acordes(s, comp) {
    const out = [];
    for (const c of s.split('|')) {
      const l = c.trim().split(/\s+/), n = comp / l.length;
      for (const x of l) { const m = /^([A-G][#b]?)([a-z0-9]*)(?:\/([A-G][#b]?))?$/.exec(x), r = pc(m[1]), a = { r, t: TIPO[m[2]] || TIPO[''], b: m[3] ? pc(m[3]) : r }; for (let i = 0; i < n; i++) out.push(a); }
    }
    return out;
  }
  const LISTAS = [];
  function compila(z) {
    if (LISTAS[z]) return LISTAS[z];
    const D = PISTAS[z], comp = D.comp, capas = D.capas, esc = D.esc.split(' ').map(pc).sort((a, b) => a - b), pasos = [], acs = [];
    const es = (a, m) => a.t.some(i => mod(a.r + i - m, 12) === 0);                                          // ¿la nota es del acorde?
    const roza = (a, m) => a.t.some(i => { const d = mod(a.r + i - m, 12); return d === 1 || d === 11; });   // ¿choca a medio tono con el acorde?
    // la segunda voz: bajo una nota del acorde va la nota del acorde que le queda debajo (a una tercera o una cuarta);
    // bajo una nota de paso va la tercera de la escala, salvo que roce con el acorde
    const segunda = (m, n, a) => {
      if (es(a, m)) for (let d = 3; d < 10; d++) if (es(a, m - d)) return m - d;
      const p = mod(m, 12), i = esc.indexOf(p);
      if (i >= 0) { const j = i + n, h = m - p + esc[mod(j, 7)] + 12 * Math.floor(j / 7); if (es(a, h) || !roza(a, h)) return h; }
      let h = m - 3; while (!es(a, h)) h--;
      return h;
    };
    const base = (reg, p) => reg + mod(p - reg, 12);        // la nota de ese nombre que cae en la octava que empieza en `reg`
    let S = 0;
    for (const f of D.forma.split(' ')) {
      const sn = f[0], va = f[1], sec = D.sec[sn], AC = acordes(sec.ac, comp), N = AC.length, nc = N / comp;
      for (let i = 0; i < N; i++) { pasos[S + i] = []; acs[S + i] = AC[i]; }
      capas.forEach((c, ci) => {
        if ((c.si && !c.si.includes(va)) || (c.en && !c.en.includes(sn))) return;
        const pon = (p, m, d, v, dt) => { if (p < N) pasos[S + p].push([ci, c.i, m, d, v, dt || 0]); };
        const pulso = p => p % D.div ? .94 : 1.06;          // las notas que caen en el tiempo van un pelín más fuertes
        if (c.k === 'mel') {                                  // una línea escrita
          const s = sec[c.de]; if (!s) return;
          const ev = fichas(s, comp, D.n + ' ' + sn + '.' + c.de);
          if (ev.largo !== N) console.warn('SON: ' + D.n + ' ' + sn + '.' + c.de + ' mide ' + ev.largo + ' pasos y la sección ' + N);
          for (const [p, n, d, v] of ev) {
            let m = midi(n); if (isNaN(m)) { console.warn('SON: nota rara «' + n + '» en ' + D.n); continue; }
            if (c.gr && p < N) m = segunda(m, c.gr, AC[p]);
            pon(p, m + 12 * (c.oct || 0), d, v * pulso(p));
          }
        } else if (c.k === 'pad') {                           // el acorde completo, largo, cada vez que cambia
          for (let p = 0, q; p < N; p = q) {
            const a = AC[p]; for (q = p; q < N && AC[q] === a;) q++;
            for (const i of a.t.length > 3 ? [a.t[1], a.t[3], a.t[0]] : a.t) pon(p, base(c.reg, a.r + i), q - p, 1);
          }
        } else if (c.k === 'bat' || c.k === 'rasg') {         // una letra por paso: x golpe, X fuerte, o suave, d/u rasgueo hacia abajo o arriba
          for (let b = 0; b < nc; b++) {
            const g = (b === nc - 1 && c.fin) || c.p[b % c.p.length];
            for (let i = 0; i < g.length && i < comp; i++) {
              const ch = g[i]; if (ch === '.') continue;
              const p = b * comp + i, v = ch === 'X' || ch === 'D' ? 1.3 : ch === 'o' ? .5 : ch === 'u' ? .7 : 1;
              if (c.k === 'bat') { pon(p, c.m || 0, 1, v); continue; }
              const a = AC[p], b0 = base(c.reg, a.r), T = a.t, n = c.n || 4, seco = ch === 'x' || ch === 'X'; let ns = [];
              for (let j = 0; j < n; j++) ns.push(b0 + T[j % T.length] + 12 * Math.floor(j / T.length));
              if (ch === 'u') ns = ns.reverse().slice(0, 3);
              ns.forEach((m, j) => pon(p, m, c.d || 2, v * (1 - j * .07), seco ? 0 : j * .012));
            }
          }
        } else {                                              // bajo y arpegio: un patrón por compás, que sigue al acorde
          for (let b = 0; b < nc; b++) for (const [p0, n, d, v] of fichas(c.p[b % c.p.length], comp, D.n + ' ' + c.k)) {
            const p = b * comp + p0, a = AC[p]; if (!a) continue; let m;
            if (c.k === 'bajo') { const ab = n[0] === '-', g = +(ab ? n.slice(1) : n); m = base(c.reg, a.b) + (g === 3 ? a.t[1] : g === 5 ? a.t[2] : g === 7 ? a.t[3] || 10 : GRADO[g] || 0) - (ab ? 12 : 0); }
            else { const i = +n, T = a.t; m = base(c.reg, a.r) + T[i % T.length] + 12 * Math.floor(i / T.length); }
            pon(p, m, d, v * pulso(p));
          }
        }
      });
      S += N;
    }
    const dp = 60 / D.bpm / D.div;
    return LISTAS[z] = { pasos, acs, total: S, dp, seg: S * dp };
  }

  /* ================= 3. EL SINTETIZADOR =================
     Un motor por contexto de audio: el de verdad y, en las pruebas, uno que dibuja el sonido sin bocinas. */
  function motor(ac, enVivo) {
    const sr = ac.sampleRate, G = v => { const g = ac.createGain(); g.gain.value = v; return g; };
    let vivos = 0;                                    // nodos de voces y pistas que siguen conectados (para vigilar que no se acumulen)
    // la salida: todo pasa por `sal` y por un compresor que evita que se sature. La sala (eco de cuarto) es una sola para todos
    const sal = G(2.2), tope = ac.createDynamicsCompressor(), mus = G(MUSV), musR = G(MUSV), fx = G(1), fxm = G(1), fxR = G(.35), sala = ac.createConvolver(), vuelta = G(1.7);
    tope.threshold.value = -14; tope.knee.value = 10; tope.ratio.value = 8; tope.attack.value = .003; tope.release.value = .2;
    sal.connect(tope); tope.connect(ac.destination); mus.connect(sal); fx.connect(sal); fxm.connect(fx); fxm.connect(fxR); fxR.connect(sala); musR.connect(sala); sala.connect(vuelta); vuelta.connect(sal);
    // un solo trozo de ruido para toda la percusión y los soplos, y la sala: segundo y medio de ruido que se apaga y se va oscureciendo
    const RU = ac.createBuffer(1, sr * 2, sr);
    { const d = RU.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    {
      const n = Math.floor(sr * 1.5), b = ac.createBuffer(2, n, sr);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c); let y = 0, g = 0;   // y: el ruido, cada vez más oscuro · g: sus graves, que se le quitan para que la sala no embarre
        for (let i = 0; i < n; i++) { const t = i / sr; y += (Math.random() * 2 - 1 - y) * (.1 + .6 * Math.exp(-t * 5)); g += (y - g) * .03; d[i] = t < .01 ? 0 : (y - g) * Math.exp(-t * 4.4) * (1 - i / n); }
      }
      sala.buffer = b;
    }
    // timbres: cada uno es una mezcla de armónicos suaves (nada de ondas cuadradas o de sierra a pelo)
    const onda = (...h) => { const re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1); h.forEach((a, i) => { im[i + 1] = a; }); return ac.createPeriodicWave(re, im); };
    const W = {
      marimba: onda(1, 0, 0, .22, 0, 0, 0, 0, 0, .06), xilo: onda(1, 0, .3, 0, 0, .1, 0, 0, .04), steel: onda(1, .55, .26, .12, .06, .03), brillo: onda(0, 1, .7, .45, .3, .18),
      campana: onda(1, 0, 0, .22, 0, .1, 0, 0, .05), zampona: onda(1, .07, .3, .03, .11, .02, .04), quena: onda(1, .42, .18, .09, .04, .02),
      cuerda: onda(1, .7, .5, .36, .28, .2, .15, .11, .08, .05, .03), nylon: onda(1, .5, .28, .15, .09, .05, .03), bajo: onda(1, .5, .22, .1, .05), pad: onda(1, .38, .2, .11, .07, .04, .02),
      metal: onda(1, .8, .62, .46, .33, .24, .16, .1, .06, .04), corno: onda(1, .5, .33, .18, .09, .04), pulso: onda(1, 0, .33, 0, .2, 0, .12, 0, .07)
    };

    // envolvente: sube en `a`. Con `s` se sostiene (baja a v·s) hasta `d` y suelta en `r`; sin `s` se apaga sola con la constante `dc`. Devuelve cuándo acaba
    function env(p, t, o) {
      const a = o.a || .004, v = o.v;
      p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a);
      if (o.s == null) { p.setTargetAtTime(0, t + a, o.dc); return t + a + o.dc * 7; }
      const tr = t + Math.max(o.d, a + .005), r = o.r || .05;
      if (o.s < 1) p.setTargetAtTime(v * o.s, t + a, o.dc || .08);
      p.setTargetAtTime(0, tr, r); return tr + r * 6;
    }
    // la cola de una voz: su ganancia (con paneo si se pide) al destino; al terminar la fuente se desconecta todo
    function cola(dst, t, o, fuentes, medio) {
      const g = G(0), fin = env(g.gain, t, o), n = [...fuentes, ...medio, g]; let u = g;
      if (o.pan) { u = ac.createStereoPanner(); u.pan.setValueAtTime(o.pan[0], t); u.pan.linearRampToValueAtTime(o.pan[1], fin); g.connect(u); n.push(u); }
      u.connect(dst); vivos += n.length;
      fuentes[0].onended = () => { for (const x of n) x.disconnect(); if (o.vib) for (const x of fuentes) try { o.vib.disconnect(x.detune); } catch (e) { /* la pista ya se desarmó */ } vivos -= n.length; };
      for (const x of fuentes) x.stop(fin);
      return g;
    }
    // una voz afinada: uno o varios osciladores (det = desafinación de cada uno, en centésimas) con su envolvente.
    // f0 → f: entra desde otra altura · f2/tf: resbala hasta f2 · ff: [[cuándo, altura], …] · vib: vibrato compartido
    function voz(dst, t, o) {
      const os = (o.det || [0]).map(c => {
        const x = ac.createOscillator(), w = o.w || 'sine'; if (typeof w === 'string') x.type = w; else x.setPeriodicWave(w);
        x.frequency.setValueAtTime(o.f0 || o.f, t); if (o.f0) x.frequency.exponentialRampToValueAtTime(o.f, t + (o.t0 || .04));
        if (o.f2) x.frequency.exponentialRampToValueAtTime(o.f2, t + (o.tf || .1));
        if (o.ff) for (const [dt, f] of o.ff) x.frequency.linearRampToValueAtTime(f, t + dt);
        if (c) x.detune.value = c; if (o.vib) o.vib.connect(x.detune);
        x.start(t); return x;
      });
      const g = cola(dst, t, o, os, []); for (const x of os) x.connect(g);
    }
    // un soplo o golpe de ruido filtrado (siempre del mismo trozo de ruido, empezando en un punto al azar)
    function soplo(dst, t, o) {
      const s = ac.createBufferSource(), fl = ac.createBiquadFilter(); s.buffer = RU; s.loop = true;
      fl.type = o.tipo || 'bandpass'; fl.Q.value = o.q || 1; fl.frequency.setValueAtTime(o.f, t); if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + (o.tf || .2));
      s.connect(fl); s.start(t, Math.random() * 1.5); fl.connect(cola(dst, t, o, [s], [fl]));
    }

    /* ----- los instrumentos: (canal, nota MIDI, cuándo, cuánto dura en segundos, fuerza, pista) ----- */
    const INS = {
      marimba: (b, m, t, d, v) => voz(b, t, { w: W.marimba, f: hz(m), v: v * .55, a: .003, dc: lim(.3 - (m - 60) * .006, .09, .42) }),
      xilo: (b, m, t, d, v) => voz(b, t, { w: W.xilo, f: hz(m), v: v * .5, a: .002, dc: lim(.16 - (m - 72) * .004, .06, .22) }),
      steel: (b, m, t, d, v) => { const f = hz(m); voz(b, t, { w: W.steel, f, v: v * .3, a: .005, dc: .3, det: [-5, 5] }); voz(b, t, { w: W.brillo, f, v: v * .14, a: .002, dc: .05 }); },   // tambor de acero: cuerpo que tiembla + brillo del golpe
      campana: (b, m, t, d, v) => voz(b, t, { w: W.campana, f: hz(m), v: v * .4, a: .002, dc: lim(d * 1.2, .14, .45) }),
      charango: (b, m, t, d, v) => voz(b, t, { w: W.cuerda, f: hz(m), v: v * .4, a: .002, dc: .13 }),
      nylon: (b, m, t, d, v) => voz(b, t, { w: W.nylon, f: hz(m), v: v * .45, a: .003, dc: .16 }),
      pizz: (b, m, t, d, v) => voz(b, t, { w: W.nylon, f: hz(m), v: v * .5, a: .003, dc: .1 }),
      zampona: (b, m, t, d, v, P) => {                 // caña con aire: entra un pelín baja, con soplo al atacar
        const f = hz(m), dd = Math.max(d * .9, .1);
        voz(b, t, { w: W.zampona, f, f0: f * .982, t0: .05, v: v * .5, a: .04, s: .82, dc: .12, d: dd, r: .06, vib: P.vib });
        soplo(b, t, { f: f * 2, q: 2.5, v: v * 1.1, a: .015, s: .22, dc: .05, d: dd, r: .05 });
      },
      quena: (b, m, t, d, v, P) => {
        const f = hz(m), dd = Math.max(d * .88, .09);
        voz(b, t, { w: W.quena, f, f0: f * .975, t0: .035, v: v * .45, a: .025, s: .8, dc: .1, d: dd, r: .05, vib: P.vib });
        soplo(b, t, { f: f * 3, q: 2, v: v * .5, a: .01, s: .15, dc: .04, d: dd, r: .04 });
      },
      metal: (b, m, t, d, v, P) => voz(b, t, { w: W.metal, f: hz(m), f0: hz(m) * .97, t0: .03, v: v * .42, a: .022, s: .75, dc: .09, d: Math.max(d * .82, .08), r: .05, vib: P.vib }),
      corno: (b, m, t, d, v, P) => voz(b, t, { w: W.corno, f: hz(m), v: v * .5, a: .05, s: .85, dc: .15, d: Math.max(d * .92, .12), r: .09, vib: P.vib }),
      pulso: (b, m, t, d, v) => voz(b, t, { w: W.pulso, f: hz(m), v: v * .32, a: .004, s: .55, dc: .05, d: Math.max(d * .7, .05), r: .03 }),
      bajo: (b, m, t, d, v) => voz(b, t, { w: W.bajo, f: hz(m), v: v * .7, a: .006, s: .6, dc: .14, d: Math.max(d * .85, .08), r: .045 }),
      pad: (b, m, t, d, v) => voz(b, t, { w: W.pad, f: hz(m), v: v * .22, a: Math.min(.5, d * .35), s: 1, d, r: .3, det: [-7, 7] }),
      // percusión: senos que caen de tono y ruido filtrado
      bombo: (b, m, t, d, v) => voz(b, t, { f: 150, f2: 48, tf: .08, v: v * .9, a: .002, dc: .075 }),
      bombon: (b, m, t, d, v) => { voz(b, t, { f: 110, f2: 55, tf: .12, v: v * .8, a: .004, dc: .16 }); soplo(b, t, { tipo: 'lowpass', f: 300, q: .7, v: v * .5, a: .003, dc: .05 }); },   // bombo andino: grave, de parche flojo
      tom: (b, m, t, d, v) => voz(b, t, { f: hz(m) * 1.5, f2: hz(m), tf: .06, v: v * .8, a: .003, dc: .13 }),
      timbal: (b, m, t, d, v) => voz(b, t, { w: W.bajo, f: hz(m) * 1.12, f2: hz(m), tf: .05, v: v * .7, a: .004, dc: .22 }),
      conga: (b, m, t, d, v) => voz(b, t, { w: 'triangle', f: hz(m) * 1.25, f2: hz(m), tf: .03, v: v * .6, a: .002, dc: .07 }),
      caja: (b, m, t, d, v) => { soplo(b, t, { f: 2200, q: .7, v: v * .7, a: .001, dc: .045 }); voz(b, t, { w: 'triangle', f: 230, f2: 170, tf: .04, v: v * .3, a: .001, dc: .03 }); },
      palmas: (b, m, t, d, v) => { soplo(b, t, { f: 1300, q: 1.3, v: v * .7, a: .001, dc: .008 }); soplo(b, t + .012, { f: 1250, q: 1.1, v: v * .9, a: .001, dc: .05 }); },
      aro: (b, m, t, d, v) => voz(b, t, { w: 'triangle', f: 820, v: v * .5, a: .001, dc: .014 }),
      clave: (b, m, t, d, v) => voz(b, t, { f: 1250, v: v * .5, a: .001, dc: .022 }),
      hat: (b, m, t, d, v) => soplo(b, t, { f: 7500, q: .9, v: v * .8, a: .001, dc: .016 }),
      sonaja: (b, m, t, d, v) => soplo(b, t, { f: 5200, q: 1.1, v: v * .8, a: .01, dc: .028 }),
      platillo: (b, m, t, d, v) => soplo(b, t, { tipo: 'highpass', f: 3800, q: .5, v: v * .35, a: .002, dc: .32 })
    };

    /* ----- una pista sonando: su mesa de mezcla (un canal por capa), su eco y su vibrato ----- */
    function arma(z, t = ac.currentTime) {
      const D = PISTAS[z], C = compila(z), nodos = [], N = n => (nodos.push(n), n);
      const seco = N(G(0)), moj = N(G(0)), lfo = N(ac.createOscillator()), vib = N(G(9));
      lfo.frequency.value = 5.3; lfo.connect(vib); lfo.start(t); seco.connect(mus); moj.connect(musR);
      const ecoE = N(G(1)), ret = N(ac.createDelay(1.5)), fb = N(G(.33)), lp = N(ac.createBiquadFilter());   // eco: retardo al compás que se repite cada vez más apagado
      ret.delayTime.value = C.dp * D.eco; lp.type = 'lowpass'; lp.frequency.value = 2400; ecoE.connect(ret); ret.connect(lp); lp.connect(fb); fb.connect(ret); lp.connect(seco);
      const canal = D.capas.map(c => {
        const g = N(G(c.v)); let u = g;
        if (c.lp) { const f = N(ac.createBiquadFilter()); f.type = 'lowpass'; f.frequency.value = c.lp; f.Q.value = .5; u.connect(f); u = f; }
        if (c.pan) { const p = N(ac.createStereoPanner()); p.pan.value = c.pan; u.connect(p); u = p; }
        u.connect(seco);
        if (c.rev) { const s = N(G(c.rev)); u.connect(s); s.connect(moj); }
        if (c.eco) { const s = N(G(c.eco)); u.connect(s); s.connect(ecoE); }
        return g;
      });
      for (const g of [seco, moj]) { g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(D.vol, t, .2); }   // entra con fundido
      vivos += nodos.length;
      return { z, C, dp: C.dp, canal, vib, seco, moj, lfo, nodos, solo: null, paso: 0, sig: t + .15 };
    }
    function suelta(P, t = ac.currentTime) {            // sale con fundido y, ya en silencio, se desarma
      for (const g of [P.seco, P.moj]) g.gain.setTargetAtTime(0, t, .3);
      P.lfo.stop(t + 9);
      if (enVivo) setTimeout(() => { for (const n of P.nodos) n.disconnect(); vivos -= P.nodos.length; }, 3500);
    }
    function pasoDe(P, n, t) {                          // programa todo lo que suena en el paso n de la pista, a la hora t
      for (const e of P.C.pasos[n % P.C.total]) {
        if (P.solo && !P.solo.includes(e[0])) continue;
        INS[e[1]](P.canal[e[0]], e[2], t + e[5], e[3] * P.dp, e[4] * (.9 + Math.random() * .2), P);
      }
    }

    /* ----- los efectos ----- */
    let D = fx;                                         // a dónde va el efecto que se está tocando: seco, o con un poco de sala
    const NADA = {};
    const nt = (i, m, t, v, d) => INS[i](D, m, t, d || .2, v, NADA);                                                    // una nota de instrumento
    const tin = (t, f, dc, v, w, x) => voz(D, t, Object.assign({ w, f, v, a: .003, dc }, x));                           // golpecito afinado que se apaga solo
    const son = (t, f, d, v, w, x) => voz(D, t, Object.assign({ w, f, v, a: .012, s: 1, d, r: .04 }, x));               // tono sostenido
    const aire = (t, f, dc, v, x) => soplo(D, t, Object.assign({ f, v, dc, a: .002 }, x));                              // golpe de ruido
    const E = {
      paso: t => { tin(t, 400, .035, .09, W.marimba, { f2: 600, tf: .045 }); aire(t, 1000, .012, .16, { q: .8 }); },
      toc: t => { tin(t, 660, .05, .1); tin(t, 1320, .025, .03); },
      tic: t => tin(t, 990, .02, .06),
      dado: t => { for (let i = 0; i < 8; i++) { const u = t + i * .082; tin(u, 500 + Math.random() * 900, .016, .08, W.xilo); if (i % 2) aire(u, 2600, .008, .12); } nt('marimba', 72, t + .7, .2); },
      moneda: t => { nt('campana', 83, t, .22); nt('campana', 88, t + .075, .28); },
      monedas: t => [83, 85, 87, 88, 90].forEach((m, i) => { nt('campana', m, t + i * .07, .16); nt('campana', m + 5, t + i * .07 + .04, .18); }),
      malo: t => son(t, 233, .34, .05, W.corno, { f2: 104, tf: .38, det: [-9, 9] }),
      trampa: t => { son(t, 196, .45, .04, W.metal, { f2: 78, tf: .5, det: [-10, 10] }); son(t + .02, 233, .45, .03, W.pulso, { f2: 92, tf: .5 }); tin(t, 130, .1, .14, 'sine', { f2: 62, tf: .14 }); aire(t, 420, .08, .4, { tipo: 'lowpass', q: .7 }); },
      estrella: t => { [72, 76, 79, 84, 88].forEach((m, i) => { nt('campana', m, t + i * .09, .3); nt('marimba', m - 12, t + i * .09, .14); }); soplo(D, t + .3, { f: 6500, q: .7, v: .05, a: .12, dc: .22 }); },
      puerta: t => [67, 72, 76, 79].forEach((m, i) => { nt('marimba', m, t + i * .07, .22); nt('campana', m + 12, t + i * .07, .1); }),
      zona: t => { [48, 55, 60, 64].forEach(m => nt('pad', m, t, .22, .9)); [72, 76, 79].forEach((m, i) => nt('campana', m, t + .25 + i * .12, .24)); nt('campana', 84, t + .61, .2); },
      carta: t => { soplo(D, t, { f: 1800, f2: 4200, tf: .08, q: 1.5, v: .22, a: .02, dc: .03 }); nt('marimba', 69, t + .02, .16); nt('marimba', 76, t + .1, .16); },
      compra: t => { aire(t, 5200, .02, .12, { q: 2 }); nt('campana', 91, t, .14); nt('campana', 96, t + .06, .2); nt('marimba', 72, t + .06, .12); },
      objeto: t => { [76, 81, 86].forEach((m, i) => nt('marimba', m, t + i * .06, .2)); nt('campana', 93, t + .18, .12); },
      viaje: t => { son(t, 300, .8, .06, 'sine', { f2: 900, tf: .85, a: .1, r: .06 }); soplo(D, t, { f: 500, f2: 2600, tf: .85, q: 1.2, v: .16, a: .5, s: 1, d: .7, r: .08 }); },
      cae: t => son(t, 950, .6, .07, 'sine', { f2: 170, tf: .68, a: .02, r: .05 }),
      ola: t => { soplo(D, t, { f: 500, f2: 900, tf: 1.2, q: .5, v: .2, a: .6, s: 1, d: 1, r: .25 }); soplo(D, t + .3, { f: 1500, q: .6, v: .1, a: .5, s: 1, d: .8, r: .2 }); },
      risa: t => [67, 65, 67, 65, 64].forEach((m, i) => son(t + i * .09, hz(m) * 1.06, .06, .05, W.pulso, { f2: hz(m) * .94, tf: .07, a: .006, r: .012 })),
      gana: t => {
        [72, 72, 72, 76, 79, 76, 79, 84].forEach((m, i) => { const u = t + i * .15, l = i === 7 ? .7 : .11; nt('metal', m, u, .26, l); nt('corno', [67, 67, 67, 72, 76, 72, 76, 79][i], u, .16, l); });
        [60, 64, 67].forEach(m => nt('campana', m + 12, t + 1.05, .16)); INS.platillo(D, 0, t + 1.05, 1, .5); INS.bombo(D, 0, t + 1.05, 1, .25);
      },
      // --- nuevos ---
      duelo: t => {                                     // dos choques de espada y una llamada corta
        [0, .13].forEach((u, i) => { [2093, 3136, 4410, 5274].forEach((f, j) => tin(t + u, f * (1 + i * .06), .04 + .06 / (j + 1), .035 - j * .005, j % 2 ? 'triangle' : 'sine')); aire(t + u, 6000, .018, .14, { q: .8 }); });
        [[74, .32, .08], [74, .43, .08], [79, .54, .45]].forEach(([m, u, l]) => nt('metal', m, t + u, .24, l)); [[71, .54], [67, .54]].forEach(([m, u]) => nt('corno', m, t + u, .14, .45));
      },
      evento: t => {                                    // gong (parciales desafinados que baten) y llamada de metales
        [[98, 1], [147.5, .75], [196.6, .55], [262.3, .4], [331, .28], [415, .16]].forEach(([f, k]) => tin(t, f, .2 + .5 * k, .012 + .05 * k, 'sine', { det: [-6, 7] }));
        soplo(D, t, { tipo: 'lowpass', f: 2500, f2: 300, tf: .9, q: .5, v: .12, a: .004, dc: .3 });
        [[67, .2], [72, .34], [76, .48], [79, .62]].forEach(([m, u], i) => nt('metal', m, t + u, .2, i === 3 ? .55 : .1)); nt('corno', 72, t + .62, .12, .55); nt('corno', 76, t + .62, .12, .55);
      },
      avion: t => {                                     // despegue: el motor sube y el aire crece
        voz(D, t, { w: W.metal, f: 55, f2: 190, tf: 1.25, v: .045, a: .25, s: 1, d: 1.3, r: .12, det: [-12, 9] });
        voz(D, t, { w: W.pulso, f: 110, f2: 400, tf: 1.25, v: .02, a: .4, s: 1, d: 1.3, r: .1 });
        soplo(D, t, { f: 300, f2: 3200, tf: 1.3, q: .9, v: .22, a: 1, s: 1, d: 1.25, r: .12 });
        soplo(D, t, { tipo: 'lowpass', f: 180, q: .6, v: .35, a: .15, s: 1, d: 1.1, r: .15 });
      },
      aterriza: t => {                                  // baja, tocan las ruedas y suena el din-don de llegada
        soplo(D, t, { f: 2800, f2: 350, tf: .7, q: .9, v: .2, a: .08, s: 1, d: .6, r: .1 });
        voz(D, t, { w: W.metal, f: 200, f2: 70, tf: .75, v: .04, a: .05, s: 1, d: .65, r: .1, det: [-10, 8] });
        tin(t + .72, 150, .07, .13, 'sine', { f2: 70, tf: .09 }); aire(t + .72, 600, .03, .25, { tipo: 'lowpass' });
        nt('campana', 88, t + .95, .26); nt('campana', 84, t + 1.17, .26);
      },
      tunel: t => {                                     // un eco grave que se abre y un golpe que rebota y se aleja
        soplo(D, t, { tipo: 'lowpass', f: 140, f2: 1700, tf: 1, q: 2.5, v: .3, a: .25, s: 1, d: .9, r: .2 });
        voz(D, t, { w: W.bajo, f: 65, f2: 110, tf: 1, v: .09, a: .2, s: 1, d: .9, r: .2 });
        for (let i = 0; i < 5; i++) tin(t + .1 + i * .17, 330 * Math.pow(.94, i), .05, .12 * Math.pow(.6, i), W.marimba);
      },
      resbala: t => {                                   // silbido que baja, ¡pum! y un rebote de resorte
        son(t, 1500, .4, .07, 'sine', { f2: 260, tf: .45, a: .01, r: .03 }); son(t, 3000, .4, .01, 'sine', { f2: 520, tf: .45, a: .01, r: .03 });
        tin(t + .47, 170, .07, .26, 'sine', { f2: 55, tf: .1 }); aire(t + .47, 700, .035, .3, { tipo: 'lowpass', q: .7 });
        son(t + .56, 300, .17, .05, W.pulso, { ff: [[.04, 480], [.08, 300], [.12, 440], [.17, 280]], a: .006, r: .03 });
      },
      cambio: t => {                                    // dos «fiu» que se cruzan de lado a lado
        soplo(D, t, { f: 500, f2: 3600, tf: .32, q: 1.6, v: .28, a: .16, s: 1, d: .2, r: .05, pan: [-.9, .9] });
        soplo(D, t + .14, { f: 3600, f2: 500, tf: .32, q: 1.6, v: .28, a: .16, s: 1, d: .2, r: .05, pan: [.9, -.9] });
        son(t, 520, .26, .035, 'sine', { f2: 1040, tf: .3, pan: [-.8, .8] }); son(t + .14, 1040, .26, .035, 'sine', { f2: 520, tf: .3, pan: [.8, -.8] });
      },
      nivel: t => {                                     // subir de nivel: dos escalones rápidos y un acorde que brilla
        [[77, 0], [81, .06], [84, .12], [79, .2], [83, .26], [86, .32]].forEach(([m, u]) => { nt('campana', m, t + u, .24); nt('xilo', m, t + u, .14); });
        [91, 95, 98].forEach(m => nt('campana', m, t + .42, .15)); nt('marimba', 67, t + .42, .2); soplo(D, t + .4, { f: 7000, q: .7, v: .05, a: .05, dc: .2 });
      },
      recta: t => {                                     // redoble que crece y platillo
        for (let i = 0; i < 16; i++) INS.caja(D, 0, t + i * .055, .05, .1 + .3 * i / 15);
        INS.platillo(D, 0, t + .9, 1, .8); INS.bombo(D, 0, t + .9, 1, .3); INS.timbal(D, 43, t + .9, 1, .2);
      },
      premio: t => { [[79, 0], [76, .1], [79, .2], [84, .3]].forEach(([m, u]) => { nt('marimba', m, t + u, .26); nt('campana', m + 12, t + u, .1); }); [84, 88, 91].forEach(m => nt('campana', m, t + .48, .2)); nt('marimba', 60, t + .48, .22); },
      trading: t => {                                   // la gráfica se cae: escalones que bajan y un «buuu» final
        [[76, 0], [72, .11], [74, .22], [69, .33], [65, .44]].forEach(([m, u]) => son(t + u, hz(m), .085, .06, W.pulso, { f2: hz(m - 1), tf: .1, a: .005, r: .015 }));
        son(t + .56, hz(62), .4, .05, W.corno, { f2: hz(50), tf: .45, det: [-9, 9], a: .01, r: .06 }); aire(t + .56, 220, .09, .3, { tipo: 'lowpass' });
      },
      ladra: t => [0, .19].forEach((u, i) => {          // dos ladridos de perrito de juguete
        const k = i ? 1.12 : 1;
        voz(D, t + u, { w: W.metal, f: 330 * k, ff: [[.03, 600 * k], [.11, 270 * k]], v: .1, a: .008, s: 1, d: .09, r: .02 });
        soplo(D, t + u, { f: 1300 * k, q: 1.4, v: .3, a: .006, dc: .035 });
      }),
      pop: t => { tin(t, 360, .022, .16, 'sine', { f2: 1100, tf: .035 }); aire(t, 3200, .006, .12); },
      // --- etapa 5: el dado con suspenso y las reacciones de los muñecos (o = parámetros que manda quien lo toca) ---
      rr: (t, o) => { const v = o.v ?? .5; INS.caja(D, 0, t, .05, .12 + .5 * v); if (v > .45) tin(t, 150 + 60 * v, .05, .05 * v, W.marimba); },   // un golpe del redoble (v sube mientras gira)
      golpe: (t, o) => { const v = o.v ?? 1, f = 1 + (Math.random() - .5) * .25; tin(t, 880 * f, .03, .16 * v, W.xilo); tin(t, 330 * f, .06, .14 * v, W.marimba); aire(t, 2600, .01, .14 * v, { q: 1.2 }); },   // el dado de madera rebota
      tumba: t => { tin(t, 290, .09, .2, W.marimba, { f2: 210, tf: .06 }); aire(t, 700, .03, .2, { tipo: 'lowpass' }); },
      lanza: t => soplo(D, t, { f: 500, f2: 2600, tf: .24, q: 1.4, v: .3, a: .05, s: 1, d: .16, r: .06 }),
      atrapa: t => tin(t, 520, .05, .1, W.marimba, { f2: 820, tf: .05 }),
      sale: (t, o) => {                                 // sale el número: brillante; con 6, fanfarria; con 1, un «oh, no»
        const n = o.n | 0;
        if (n >= 6) { [[67, 0], [72, .09], [76, .18], [79, .27]].forEach(([m, u]) => { nt('metal', m, t + u, .2, .09); nt('campana', m + 12, t + u, .1); }); [72, 76, 79, 84].forEach(m => nt('corno', m, t + .38, .13, .6)); nt('metal', 84, t + .38, .22, .6); INS.platillo(D, 0, t + .38, 1, .55); INS.bombo(D, 0, t + .38, 1, .3); }
        else if (n === 1) { son(t, hz(64), .2, .06, W.corno, { det: [-8, 8], a: .01, r: .04 }); son(t + .24, hz(63), .5, .06, W.corno, { f2: hz(56), tf: .5, det: [-9, 9], a: .01, r: .08 }); }
        else { [79, 84].forEach((m, i) => nt('campana', m, t + i * .06, .26)); nt('marimba', 67, t, .2); nt('marimba', 72, t + .06, .18); aire(t, 5600, .03, .08, { q: .8 }); }
      },
      pisa: t => { tin(t, 210, .06, .14, W.marimba, { f2: 150, tf: .05 }); aire(t, 900, .02, .14, { tipo: 'lowpass' }); },   // cae en una casilla
      turno: t => { soplo(D, t, { f: 700, f2: 3000, tf: .2, q: 1.2, v: .16, a: .06, s: 1, d: .12, r: .05 }); nt('campana', 84, t + .12, .2); nt('campana', 91, t + .2, .16); nt('marimba', 72, t + .12, .14); },
      tin: (t, o) => { const k = o.k | 0; nt('campana', 86 + (k % 5) * 2, t, .13); },   // una moneda que llega
      derrame: (t, o) => { const n = Math.min(14, o.n || 6); for (let i = 0; i < n; i++) { const u = t + i * (.05 + Math.random() * .05); nt('campana', 93 - i * 1.2 + Math.random() * 2, u, .09 + .05 * Math.random()); tin(u, 3000 + Math.random() * 1500, .015, .03, 'triangle'); } },
      zas: t => { tin(t, 120, .09, .3, 'sine', { f2: 55, tf: .1 }); aire(t, 500, .05, .3, { tipo: 'lowpass', q: .7 }); },
      boing: t => son(t, 230, .24, .06, 'sine', { f2: 700, tf: .2, a: .006, r: .04 }),
      risita: t => [79, 81, 79, 81, 79, 76].forEach((m, i) => son(t + i * .085, hz(m), .045, .045, W.pulso, { f2: hz(m) * .93, tf: .05, a: .004, r: .012 })),
      mareo: t => [0, .32].forEach(u => son(t + u, 1300, .3, .025, 'sine', { ff: [[.08, 1900], [.16, 1250], [.24, 1800], [.3, 1200]], a: .01, r: .03 })),
      snif: t => { soplo(D, t, { tipo: 'lowpass', f: 1100, f2: 300, tf: .5, q: .8, v: .22, a: .08, s: 1, d: .4, r: .1 }); son(t + .05, hz(57), .45, .03, W.corno, { f2: hz(52), tf: .45, a: .05, r: .06 }); },
      grr: t => voz(D, t, { w: W.metal, f: 120, ff: [[.1, 104], [.2, 126], [.3, 98], [.42, 110]], v: .05, a: .02, s: 1, d: .42, r: .06, det: [-14, 12] }),
      confeti: t => { soplo(D, t, { tipo: 'highpass', f: 2500, q: .6, v: .3, a: .002, dc: .09 }); tin(t, 240, .05, .2, 'sine', { f2: 90, tf: .06 }); for (let i = 0; i < 6; i++) tin(t + .05 + Math.random() * .3, 2400 + Math.random() * 2600, .02, .035, 'triangle'); },
      fanfarria: t => {                                 // compró una estrella: metales, campanas y platillo
        [[67, 0, .12], [67, .14, .07], [72, .22, .12], [76, .36, .12], [79, .5, .3]].forEach(([m, u, l]) => { nt('metal', m, t + u, .24, l); nt('corno', m - 12, t + u, .12, l); });
        [79, 84, 88, 91].forEach((m, i) => nt('campana', m, t + .82 + i * .06, .2)); [60, 64, 67, 72].forEach(m => nt('corno', m, t + .82, .12, .7)); INS.platillo(D, 0, t + .82, 1, .5); INS.bombo(D, 0, t + .82, 1, .3);
      },
      brilla: t => [91, 95, 98, 103].forEach((m, i) => nt('campana', m, t + i * .045, .09)),
      chapuzon: t => { soplo(D, t, { f: 900, f2: 300, tf: .4, q: .5, v: .3, a: .01, s: 1, d: .3, r: .2 }); for (let i = 0; i < 5; i++) tin(t + .05 + i * .07, 600 + Math.random() * 700, .03, .05, 'sine', { f2: 1400, tf: .03 }); },
      quema: t => { soplo(D, t, { tipo: 'highpass', f: 4000, q: .5, v: .16, a: .04, s: 1, d: .7, r: .2 }); for (let i = 0; i < 4; i++) tin(t + i * .16, 700 + i * 90, .05, .06, W.pulso, { f2: 1300, tf: .05 }); },
      timbre: t => [0, .26].forEach(u => { for (let i = 0; i < 4; i++) tin(t + u + i * .045, i % 2 ? 1320 : 1760, .03, .045, 'sine'); }),
      susto: t => { son(t, 600, .25, .05, W.pulso, { f2: 1500, tf: .12, a: .004, r: .05 }); tin(t, 160, .1, .14, 'sine', { f2: 70, tf: .12 }); }
    };
    const SALA = ['estrella', 'puerta', 'zona', 'gana', 'duelo', 'evento', 'aterriza', 'tunel', 'nivel', 'premio', 'recta', 'ladra', 'sale', 'fanfarria', 'turno', 'brilla'];   // los que llevan un poco de sala
    // el volumen de cada efecto, ajustado midiendo la salida: los avisos pequeños suaves, los festejos arriba, y todos por encima de la música
    const NIVEL = { paso: .87, toc: 1.03, tic: 1.09, dado: .44, moneda: .54, monedas: .32, malo: .9, trampa: .76, estrella: .44, puerta: .45, zona: .37, carta: .6, compra: .6, objeto: .5, viaje: .52, cae: .9, ola: .46, risa: .96, gana: .41, duelo: .64, evento: .67, avion: .48, aterriza: .6, tunel: .39, resbala: .4, cambio: .61, nivel: .44, recta: .33, premio: .46, trading: .69, ladra: .51, pop: .83,
      rr: .55, golpe: .8, tumba: .85, lanza: .5, atrapa: .7, sale: .5, pisa: .7, turno: .45, tin: .42, derrame: .5, zas: .8, boing: .6, risita: .8, mareo: .55, snif: .6, grr: .7, confeti: .55, fanfarria: .42, brilla: .4, chapuzon: .55, quema: .5, timbre: .5, susto: .6 };
    const CANAL = {};                                   // cada efecto tiene su canal (se crea la primera vez que suena)
    function e(k, t0, niv, o) {
      if (!E[k]) return;
      if (!CANAL[k]) { CANAL[k] = G(niv || NIVEL[k] || 1); CANAL[k].connect(SALA.includes(k) ? fxm : fx); }
      D = CANAL[k]; E[k](ac.currentTime + (t0 || 0) + .004, o || NADA);
    }

    return { ac, sal, mus, fin: tope, vuelta, e, arma, suelta, pasoDe, efectos: Object.keys(E), get vivos() { return vivos; } };
  }

  /* ================= 4. EL DIRECTOR ================= */
  let M = null, mudo = false, conMusica = true, zona = -1, cur = null, reloj = 0;
  function ctx() {
    try {
      if (!M) { M = motor(new (window.AudioContext || window.webkitAudioContext)(), true); document.addEventListener('visibilitychange', tic); }
      if (M.ac.state === 'suspended') M.ac.resume();
    } catch (e) { M = null; }
    return M && M.ac;
  }
  function e(k, o) { if (mudo || !ctx()) return; try { M.e(k, 0, 0, o); } catch (er) { console.error('SON.e ' + k, er); } }   // o: parámetros para los efectos que los usan (el dado, las monedas)

  // El planificador: cada décima de segundo programa las notas que vienen (algo más de medio segundo por delante; más si la pestaña está oculta,
  // porque ahí el navegador solo deja pasar un aviso por segundo). Si se atrasa (un tirón, la pestaña dormida), esos pasos se saltan: nunca se amontonan
  function tic() {
    const p = cur; if (!p) return;
    const ahora = M.ac.currentTime;
    if (p.sig < ahora + .03) { const n = Math.ceil((ahora + .08 - p.sig) / p.dp); p.paso += n; p.sig += n * p.dp; }
    try { for (const hasta = ahora + (document.hidden ? 2.5 : .6); p.sig < hasta; p.paso++, p.sig += p.dp) M.pasoDe(p, p.paso, p.sig); }
    catch (er) { console.error('SON.musica', er); p.paso++; p.sig += p.dp; }
  }
  // pone, cambia o quita la pista según lo que se pidió: la vieja se va apagando mientras entra la nueva
  function ajusta() {
    const debe = !mudo && conMusica && zona >= 0 && zona < PISTAS.length;
    if (cur && (!debe || cur.z !== zona)) { M.suelta(cur); cur = null; }
    if (debe && !cur) { cur = M.arma(zona); tic(); }
    if (cur && !reloj) reloj = setInterval(tic, 100); else if (!cur && reloj) { clearInterval(reloj); reloj = 0; }
  }
  function musica(z) { if (z === zona) return; zona = z; if (ctx()) ajusta(); }
  function conf(o) { if (o.mudo != null) mudo = !!o.mudo; if (o.musica != null) conMusica = !!o.musica; if (M) ajusta(); }

  // Para las pruebas: dibuja sin bocinas `seg` segundos de una pista (número) o un efecto (nombre) y devuelve el sonido (promesa de AudioBuffer).
  // Programa las notas segundo a segundo, igual que en vivo. o = { solo: [capas], paso: desde qué paso, fx: [[efecto, cuándo], …],
  // luego: [otra pista, cuándo cambia], sala: volumen de la sala, nivel: volumen del efecto, crudo: true = sin el compresor ni la ganancia final }
  function fuera(que, seg = 20, o = {}) {
    const sr = o.sr || 44100, oc = new OfflineAudioContext(2, Math.ceil(seg * sr), sr), m = motor(oc, false), ps = [];
    const pon = (z, desde, hasta) => { const p = m.arma(z, desde); p.solo = o.solo || null; p.paso = o.paso || 0; p.hasta = hasta; ps.push(p); return p; };
    const avanza = t => { for (const p of ps) for (const h = Math.min(t, p.hasta); p.sig < h; p.paso++, p.sig += p.dp) m.pasoDe(p, p.paso, p.sig); };
    if (o.sala != null) m.vuelta.gain.value = o.sala;
    if (o.crudo) { m.sal.disconnect(); m.sal.gain.value = 1; m.sal.connect(oc.destination); }
    if (typeof que === 'number') { const p = pon(que, 0, o.luego ? o.luego[1] + .4 : seg); if (o.luego) { m.suelta(p, o.luego[1]); pon(o.luego[0], o.luego[1], seg); } }
    else if (que) m.e(que, 0, o.nivel);
    for (const [k, t] of o.fx || []) m.e(k, t);
    avanza(1.5); for (let t = 1; t < seg; t++) oc.suspend(t).then(() => { avanza(t + 1.5); oc.resume(); });
    return oc.startRendering().then(b => { b.vivos = m.vivos; return b; });
  }

  return {
    e, musica, conf, fuera, despierta: ctx,
    get mudo() { return mudo; }, get conMusica() { return conMusica; }, get zona() { return zona; },
    get nodos() { return M ? { ac: M.ac, sal: M.sal, mus: M.mus, fin: M.fin, vivos: M.vivos } : { ac: null, sal: null, mus: null }; },   // solo para medir en las pruebas
    get pistas() { return PISTAS.map((d, i) => Object.assign({ n: d.n, bpm: d.bpm, capas: d.capas }, compila(i))); },
    get efectos() { return M ? M.efectos : []; }
  };
})();
