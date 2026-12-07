'use strict';
/* La escena común: renderer, luces, sombras y los efectos de imagen (brillo, desenfoque de lejos, viñeta).
   ESCENA.crea(view, { fx }) devuelve { renderer, scene, cam, sun, hemi, mide(), pinta(escena, camara, foco), sombra(x, z, radio), nivel(n) }.
   La usan el juego, los minijuegos y las páginas de prueba, para que todo se vea igual. */
/* Las sombras suaves de three leen el mapa 17 veces por punto: en gráficas integradas es lo más caro de toda la imagen.
   Con 5 lecturas en molinete se ven casi igual (el suavizado final tapa la diferencia). Se cambia antes de armar cualquier material. */
function sombraLigera() {
  const T = THREE, C = T.ShaderChunk; if (C._ligera) return; C._ligera = true;
  const re = /shadow = \(\s*texture2DCompare\( shadowMap, shadowCoord\.xy \+ vec2\( dx0, dy0 \)[\s\S]*?\* \( 1\.0 \/ 17\.0 \);/;
  const s = (x, y) => `texture2DCompare( shadowMap, shadowCoord.xy + vec2( ${x}, ${y} ), shadowCoord.z )`;
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(re, `shadow = ( texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) * 2.0 + ${s('dx2', 'dy0')} + ${s('dx1', 'dy2')} + ${s('dx3', 'dy1')} + ${s('dx0', 'dy3')} ) * ( 1.0 / 6.0 );`);
}
const ESCENA = (() => {
  const T = THREE;
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const sh = (uniforms, frag, o) => new T.ShaderMaterial(Object.assign({ uniforms, vertexShader: VS, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false }, o));

  function crea(view, o = {}) {
    const fxOn = o.fx !== false;
    sombraLigera();
    const renderer = new T.WebGLRenderer({ antialias: !fxOn, powerPreference: 'high-performance' });
    // three ordena lo opaco por material; de adelante hacia atrás la gráfica se ahorra pintar lo que queda tapado
    renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);
    // en pantallas enormes (4K) no se pinta punto por punto: el lienzo y la imagen interna tienen un tope de puntos
    const prBase = Math.min(window.devicePixelRatio || 1, o.prMax || 1.5), LIENZO = 3.7e6;
    let pr = prBase, ancho = 1, altoP = 1, nivel = 2, tope = 2.1e6;
    renderer.setPixelRatio(pr); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    view.appendChild(renderer.domElement);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(46, 1, .5, 1700), env = KIT.envTex(renderer);
    scene.environment = env; scene.fog = new T.Fog('#dcf0f9', 110, 620);
    const SOL = (window.TERRENO && TERRENO.SOL) || new T.Vector3(8, 14, 9).normalize();
    const sun = new T.DirectionalLight('#fff3dc', 2.35), hemi = new T.HemisphereLight('#e2f1ff', '#f3dcc0', .9); scene.add(sun, sun.target, hemi);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
    let sr = 0;
    function sombra(x, z, radio, luz = sun) {
      const r = Math.max(8, radio), paso = r / 48, sx = Math.round(x / paso) * paso, sz = Math.round(z / paso) * paso;
      if (Math.abs(r - sr) > sr * .04 || luz !== sun) { if (luz === sun) sr = r; Object.assign(luz.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 520 }); luz.shadow.camera.updateProjectionMatrix(); }
      luz.target.position.set(sx, 0, sz); luz.position.set(sx + SOL.x * 260, SOL.y * 260, sz + SOL.z * 260);
    }

    /* ---------- efectos ----------
       La escena se pinta en un lienzo aparte (con luz de sobra para el brillo). Luego: brillo (bloom) a un cuarto de tamaño,
       desenfoque de lo lejano a la mitad, y un pase final que suaviza bordes (FXAA), mezcla todo y da el color. */
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new T.Scene(); qs.add(quad); quad.frustumCulled = false;
    let rA = null, rB = [], rD = null, listo = false, escala = 1;
    const HF = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
    const ZL = `#include <packing>
uniform sampler2D tD; uniform float cerca, lejos, foco;
float zLin(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tD, uv).x, cerca, lejos); }
float coc(float z){ return clamp((z - foco * 1.7) / (foco * 7.), 0., 1.) + clamp((foco * .4 - z) / (foco * .4), 0., 1.) * .5; }`;
    const mBrillo = sh({ tC: { value: null }, umbral: { value: 1.0 }, px: { value: new T.Vector2() } }, `uniform sampler2D tC; uniform float umbral; uniform vec2 px; varying vec2 vUv;
void main(){ vec3 c = (texture2D(tC, vUv + px * vec2(-1., -1.)).rgb + texture2D(tC, vUv + px * vec2(1., -1.)).rgb + texture2D(tC, vUv + px * vec2(-1., 1.)).rgb + texture2D(tC, vUv + px * vec2(1., 1.)).rgb) * .25;
  c = min(c, vec3(12.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(umbral, umbral + .9, l), 1.); }`);
    const mBorra = sh({ tC: { value: null }, dir: { value: new T.Vector2() } }, `uniform sampler2D tC; uniform vec2 dir; varying vec2 vUv;
void main(){ vec3 c = texture2D(tC, vUv).rgb * .227; c += (texture2D(tC, vUv + dir * 1.385).rgb + texture2D(tC, vUv - dir * 1.385).rgb) * .316; c += (texture2D(tC, vUv + dir * 3.231).rgb + texture2D(tC, vUv - dir * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`);
    const mCopia = sh({ tC: { value: null } }, 'uniform sampler2D tC; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tC, vUv).rgb, 1.); }');
    const mDof = sh({ tC: { value: null }, tD: { value: null }, px: { value: new T.Vector2() }, cerca: { value: .5 }, lejos: { value: 1700 }, foco: { value: 12 } }, `uniform sampler2D tC; uniform vec2 px; varying vec2 vUv;
${ZL}
void main(){ float k = coc(zLin(vUv)); vec3 s = min(texture2D(tC, vUv).rgb, vec3(6.)); float w = 1.;
  if (k > .02) { float R = (1.5 + 5. * k); for (int i = 0; i < 8; i++) { float a = float(i) * 2.39996 + .5, r = sqrt((float(i) + .5) / 8.); vec2 u = vUv + vec2(cos(a), sin(a)) * r * R * px; float ki = max(coc(zLin(u)), .06); s += min(texture2D(tC, u).rgb, vec3(6.)) * ki; w += ki; } }
  gl_FragColor = vec4(s / w, k); }`);
    const mFinal = sh({
      tC: { value: null }, tD: { value: null }, tB1: { value: null }, tB2: { value: null }, tF: { value: null }, px: { value: new T.Vector2() }, cerca: { value: .5 }, lejos: { value: 1700 },
      foco: { value: 12 }, dof: { value: 1 }, bloom: { value: .55 }, vin: { value: .22 }, ver: { value: 0 }
    }, `uniform sampler2D tC, tB1, tB2, tF; uniform vec2 px; uniform float dof, bloom, vin, ver; varying vec2 vUv;
${ZL}
vec3 S(vec2 u){ return min(texture2D(tC, u).rgb, vec3(5.)); }
float L(vec3 c){ return dot(c / (1. + c), vec3(.299, .587, .114)); }
void main(){
  vec3 nw = S(vUv + vec2(-1., -1.) * px), ne = S(vUv + vec2(1., -1.) * px), sw = S(vUv + vec2(-1., 1.) * px), se = S(vUv + vec2(1., 1.) * px), c = texture2D(tC, vUv).rgb;
  float lnw = L(nw), lne = L(ne), lsw = L(sw), lse = L(se), lm = L(min(c, vec3(5.))), lmin = min(lm, min(min(lnw, lne), min(lsw, lse))), lmax = max(lm, max(max(lnw, lne), max(lsw, lse)));
  if (lmax - lmin > max(.03, lmax * .1)) {
    vec2 dir = vec2(-((lnw + lne) - (lsw + lse)), (lnw + lsw) - (lne + lse));
    float red = max((lnw + lne + lsw + lse) * .03125, .0078), rcp = 1. / (min(abs(dir.x), abs(dir.y)) + red);
    dir = clamp(dir * rcp, vec2(-8.), vec2(8.)) * px;
    vec3 a = .5 * (S(vUv + dir * (1. / 3. - .5)) + S(vUv + dir * (2. / 3. - .5))), b = a * .5 + .25 * (S(vUv - dir * .5) + S(vUv + dir * .5)); float lb = L(b);
    c = (lb < lmin || lb > lmax) ? a : b;
  }
  if (dof > 0.) { float k = coc(zLin(vUv)); if (k > .02) c = mix(c, texture2D(tF, vUv).rgb, clamp(k * 3. * dof, 0., 1.)); }
  c += (texture2D(tB1, vUv).rgb * .6 + texture2D(tB2, vUv).rgb * .8) * bloom;
  float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.1);
  vec2 q = vUv - .5; c *= 1. - vin * smoothstep(.25, .95, dot(q, q) * 2.2);
  if (ver > .5) c = vec3(fract(zLin(vUv) * .05));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, { toneMapped: true });
    function arma() {
      let w = ancho * pr * escala, h = altoP * pr * escala; const kt = Math.sqrt(tope / (w * h)); if (kt < 1) { w *= kt; h *= kt; }
      w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
      [rA, rD, ...rB].forEach(r => r && r.dispose());
      rA = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) });
      const q = (d) => new T.WebGLRenderTarget(Math.max(2, w >> d), Math.max(2, h >> d), HF);
      rB = [q(2), q(2), q(3), q(3)]; rD = q(1); listo = true;
    }
    const pasa = (mat, dst) => { quad.material = mat; renderer.setRenderTarget(dst); renderer.render(qs, oc); };
    function pinta(sc = scene, cm = cam, foco = 14, fx = {}) {
      if (!fxOn) { renderer.setRenderTarget(null); renderer.render(sc, cm); return; }
      if (!listo) arma();
      renderer.setRenderTarget(rA); renderer.render(sc, cm);
      const sx = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      const conBloom = nivel > 0 && (fx.bloom ?? .55) > 0, conDof = nivel > 1 && (fx.dof ?? 1) > 0;
      if (conBloom) {
        mBrillo.uniforms.tC.value = rA.texture; mBrillo.uniforms.px.value.set(1 / rA.width, 1 / rA.height); pasa(mBrillo, rB[0]);
        mBorra.uniforms.tC.value = rB[0].texture; mBorra.uniforms.dir.value.set(1 / rB[0].width, 0); pasa(mBorra, rB[1]);
        mBorra.uniforms.tC.value = rB[1].texture; mBorra.uniforms.dir.value.set(0, 1 / rB[0].height); pasa(mBorra, rB[0]);
        mCopia.uniforms.tC.value = rB[0].texture; pasa(mCopia, rB[2]);
        mBorra.uniforms.tC.value = rB[2].texture; mBorra.uniforms.dir.value.set(1.4 / rB[2].width, 0); pasa(mBorra, rB[3]);
        mBorra.uniforms.tC.value = rB[3].texture; mBorra.uniforms.dir.value.set(0, 1.4 / rB[2].height); pasa(mBorra, rB[2]);
      }
      if (conDof) { const d = mDof.uniforms; d.tC.value = rA.texture; d.tD.value = rA.depthTexture; d.px.value.set(1 / rA.width, 1 / rA.height); d.cerca.value = cm.near; d.lejos.value = cm.far; d.foco.value = foco; pasa(mDof, rD); }
      const u = mFinal.uniforms; u.tC.value = rA.texture; u.tD.value = rA.depthTexture; u.tB1.value = rB[0].texture; u.tB2.value = rB[2].texture; u.tF.value = rD.texture; u.px.value.set(1 / rA.width, 1 / rA.height);
      u.cerca.value = cm.near; u.lejos.value = cm.far; u.foco.value = foco; u.dof.value = conDof ? (fx.dof ?? 1) : 0; u.bloom.value = conBloom ? (fx.bloom ?? .55) : 0; u.vin.value = fx.vin ?? .22; u.ver.value = fx.ver || 0;
      pasa(mFinal, null); renderer.shadowMap.autoUpdate = sx;
    }
    function mide(w, h, p) {
      ancho = w || view.clientWidth || 1; altoP = h || view.clientHeight || 1; pr = p || Math.min(prBase, Math.sqrt(LIENZO / (ancho * altoP)));
      renderer.setPixelRatio(pr); renderer.setSize(ancho, altoP, false); cam.aspect = ancho / altoP; cam.updateProjectionMatrix(); listo = false;
      return [ancho, altoP];
    }
    const api = {
      renderer, scene, cam, sun, hemi, env, SOL, sombra, pinta, mide, fx: fxOn,
      get pr() { return pr; }, get ancho() { return ancho; }, get alto() { return altoP; },
      // nivel de calidad: 2 todo, 1 sin desenfoque, 0 sin brillo y con sombras más chicas
      nivel(n) { nivel = n; listo = false; },
      // escala del lienzo interno (1 = nítido; .7 = más rápido en compus lentas)
      escala(e, t = 2.1e6) { if (e !== escala || t !== tope) { escala = e; tope = t; listo = false; } }, get esc() { return escala; }, get interno() { return rA ? [rA.width, rA.height] : null; },
      get niv() { return nivel; }
    };
    return api;
  }
  return { crea };
})();
