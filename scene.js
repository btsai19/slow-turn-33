import * as THREE from 'three';
import { audio, wave, readWave, hit, elapsed } from './audio.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
const CAM = 10, FOV = 30, VH = 2 * CAM * Math.tan(FOV * Math.PI / 360);

/* ---------- 唱片：半徑 1，中心軸是 z ---------- */
function recordGeometry(seg) {
  const t = .011, p = [[.024, -t], [.33, -t], [.345, -t * .8], [.965, -t * .8], [.99, -t], [1, 0], [.99, t], [.965, t * .8], [.345, t * .8], [.33, t], [.024, t], [.024, -t]];
  const g = new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  return g.rotateX(Math.PI / 2);
}
const discVert = `
#ifdef INST
attribute vec3 aVinyl, aLabel;
#else
uniform vec3 uVinyl, uLabel;
#endif
varying vec3 vL, vW, vN, vX, vY, vVinyl, vLabel; varying float vD;
void main(){
  #ifdef INST
  mat4 m = modelMatrix * instanceMatrix; vVinyl = aVinyl; vLabel = aLabel;
  #else
  mat4 m = modelMatrix; vVinyl = uVinyl; vLabel = uLabel;
  #endif
  vec4 w = m * vec4(position, 1.); vL = position; vW = w.xyz;
  vN = mat3(m) * normal; vX = mat3(m) * vec3(1.,0.,0.); vY = mat3(m) * vec3(0.,1.,0.);
  vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const discFrag = `
uniform vec3 uBg; uniform float uFog, uFade, uSheen;
#ifndef INST
uniform sampler2D uTexA, uTexB;
#endif
varying vec3 vL, vW, vN, vX, vY, vVinyl, vLabel; varying float vD;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }
vec3 streak(vec3 L, vec3 c, vec3 V, vec3 T, vec3 R, vec3 N, float rough){
  vec3 H = normalize(L + V); float th = dot(T, H), lit = smoothstep(-.12, .4, dot(N, L));
  float base = max(0., 1. - th * th);
  float s = pow(base, 230. * rough) * .95 + pow(base, 26.) * .1;
  // 溝槽的繞射：很淡的彩光
  vec3 rb = .5 + .5 * cos(6.283 * (dot(R, H) * 2.6 + vec3(0., .33, .67)));
  return c * s * lit * mix(vec3(1.), rb * 1.5, .3);
}
void main(){
  float r = length(vL.xy); vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  vec2 d = vL.xy / max(r, 1e-4);
  vec3 T = normalize(-d.y * vX + d.x * vY), R = normalize(d.x * vX + d.y * vY);
  float ndv = max(dot(N, V), 0.); vec3 col;
  vec3 L1 = normalize(vec3(.55, .75, .55)), L2 = normalize(vec3(-.8, .1, .45)), L3 = normalize(vec3(.3, -.8, .5));
  if (r < .334) {
    #ifdef INST
    vec3 c = vLabel; float ring = smoothstep(.012, .004, abs(r - .30)) + smoothstep(.012, .004, abs(r - .1));
    float bar = step(abs(vL.y - .16), .014) * step(abs(vL.x), .14) + step(abs(vL.y + .17), .01) * step(abs(vL.x), .09);
    c = mix(c, vec3(.02), min(1., ring * .5 + bar * .85));
    #else
    vec2 uv = vec2(vL.z > 0. ? vL.x : -vL.x, vL.y) / .668 + .5;
    vec3 c = vL.z > 0. ? texture2D(uTexA, uv).rgb : texture2D(uTexB, uv).rgb;
    #endif
    float df = .52 + .5 * max(dot(N, L1), 0.);
    col = c * df + .05 * pow(max(dot(N, normalize(L1 + V)), 0.), 30.);
    col = mix(col, vec3(.01), smoothstep(.034, .028, r));
  } else {
    float gapA = 0.;
    for (int i = 0; i < 4; i++) { float c0 = .50 + float(i) * .125 + h1(float(i) + 3.) * .03; gapA = max(gapA, smoothstep(.0055, .002, abs(r - c0))); }
    float plain = max(gapA, max(smoothstep(.405, .395, r), smoothstep(.972, .980, r)));
    float band = .55 + .3 * n1(r * 95.) + .25 * n1(r * 31.);
    float f = r * 175., w = fwidth(f);
    float line = mix(.5, .5 - .5 * cos(6.2832 * f), smoothstep(.55, .12, w));
    float shade = mix(band * (.35 + 1.3 * line), .22, plain);
    vec3 sp = streak(L1, vec3(1., .93, .84), V, T, R, N, 1.) + streak(L2, vec3(1., .5, .34) * .55, V, T, R, N, 1.5) + streak(L3, vec3(.72, .82, 1.) * .3, V, T, R, N, .8);
    float fr = pow(1. - ndv, 4.);
    col = vVinyl * (.55 + .8 * max(dot(N, L1), 0.)) * (.55 + .7 * line * band) + sp * shade * uSheen + fr * .1 * uSheen;
    if (r > .97) col += .16 * uSheen * pow(max(dot(N, normalize(L1 + V)), 0.), 12.);
  }
  float fog = 1. - exp(-pow(max(vD - 9., 0.) * uFog, 1.6));
  gl_FragColor = vec4(mix(col, uBg, max(fog, uFade)), 1.);
}`;
const discUniforms = bg => ({ uBg: { value: bg }, uFog: { value: .042 }, uFade: { value: 0 }, uSheen: { value: 1 } });

/* ---------- 圓標：A 面中文、B 面英文 ---------- */
function drawLabel(tex, r, lang) {
  const c = tex.image, g = c.getContext('2d'), n = c.width, m = n / 2, zh = lang === 'zh';
  const serif = s => `900 ${s * n}px "ST Serif",serif`, sans = s => `700 ${s * n}px "ST Sans",sans-serif`;
  g.fillStyle = r.label; g.fillRect(0, 0, n, n);
  g.fillStyle = g.strokeStyle = r.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = n * .005; g.beginPath(); g.arc(m, m, n * .455, 0, 7); g.stroke();
  g.beginPath(); g.arc(m, m, n * .115, 0, 7); g.stroke();
  g.font = serif(zh ? .115 : .075); g.fillText(zh ? '慢轉 33' : 'Slow Turn 33', m, n * .2);
  g.font = sans(.034); g.fillText(r.band[lang], m, n * .3);
  g.font = serif(.13); g.fillText(zh ? 'A' : 'B', n * .19, n * .505); g.font = serif(.06); g.fillText('33⅓', n * .81, n * .505);
  let s = zh ? .088 : .066; g.font = serif(s);
  const w = g.measureText(r.title[lang]).width; if (w > n * .68) g.font = serif(s * n * .68 / w);
  g.fillText(r.title[lang], m, n * .72);
  g.font = sans(.034); g.fillText(String(r.year), m, n * .82);
  tex.needsUpdate = true;
}
function labelTexture(aniso) {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}

/* ---------- 唱盤 ---------- */
function turntable() {
  const g = new THREE.Group(), std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .55, ...o });
  const add = (geo, m, x = 0, y = 0, z = 0, p = g) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); p.add(e); return e; };
  const cyl = (r, h, s = 72, r2 = r) => new THREE.CylinderGeometry(r2, r, h, s).rotateX(Math.PI / 2);
  const s = new THREE.Shape(), w = 1.52, h = 1.2, k = .12;
  s.moveTo(-w + k, -h); s.lineTo(w - k, -h); s.quadraticCurveTo(w, -h, w, -h + k); s.lineTo(w, h - k); s.quadraticCurveTo(w, h, w - k, h); s.lineTo(-w + k, h); s.quadraticCurveTo(-w, h, -w, h - k); s.lineTo(-w, -h + k); s.quadraticCurveTo(-w, -h, -w + k, -h);
  const plinth = new THREE.ExtrudeGeometry(s, { depth: .24, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 4, curveSegments: 10 });
  add(plinth, std('#e6d8bd'), .3, 0, -.415);
  const dark = std('#1c1714', { roughness: .4 }), steel = std('#cfc8bc', { roughness: .28, metalness: .35 });
  add(cyl(1.07, .1), std('#3a332d', { roughness: .35, metalness: .2 }), 0, 0, -.085);
  add(cyl(1.02, .02), std('#4a1a12', { roughness: .95 }), 0, 0, -.028);
  add(cyl(.02, .13, 20), steel, 0, 0, .02);
  for (const [x, y] of [[-1.1, 1.08], [1.7, 1.08], [-1.1, -1.08], [1.7, -1.08]]) add(cyl(.13, .12, 32), dark, x, y, -.49);
  add(cyl(.1, .05, 40), std('#e8432a'), 1.6, -1.02, -.14); add(cyl(.055, .06, 32), dark, 1.36, -1.02, -.14);
  add(cyl(.17, .1, 48, .15), dark, 1.42, .82, -.12); add(cyl(.06, .2, 32), steel, 1.42, .82, 0);
  // 唱臂沿 +x 建模，以支點旋轉
  const arm = new THREE.Group(); arm.position.set(1.42, .82, .1); g.add(arm);
  const tilt = new THREE.Group(); arm.add(tilt);
  add(new THREE.CylinderGeometry(.018, .018, 1.6, 16).rotateZ(Math.PI / 2), steel, .6, 0, 0, tilt);
  add(new THREE.CylinderGeometry(.075, .075, .17, 40).rotateZ(Math.PI / 2), dark, -.24, 0, 0, tilt);
  const head = add(new THREE.BoxGeometry(.2, .09, .035), dark, 1.44, .012, -.015, tilt); head.rotation.z = .35;
  add(new THREE.BoxGeometry(.05, .035, .05), std('#e8432a'), 1.49, .03, -.05, tilt);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.filter = 'blur(9px)'; x.fillStyle = '#000'; x.fillRect(26, 26, 76, 76);
  const sh = add(new THREE.PlaneGeometry(5.1, 4.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .38, depthWrite: false }), .3, -.12, -.56);
  sh.renderOrder = -1;
  g.userData = { arm, tilt };
  return g;
}

/* ---------- 溝槽：同心圓 → 直線 → 波形 ---------- */
function grooveField(lines, seg) {
  const pos = [], idx = [];
  for (let l = 0; l < lines; l++) for (let i = 0; i <= seg; i++) for (let s = 0; s < 2; s++) {
    pos.push(i / seg * 2 - 1, l, s * 2 - 1);
    if (i < seg && !s) { const a = (l * (seg + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const tex = new THREE.DataTexture(new Uint8Array(256).fill(128), 256, 1, THREE.RedFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uStraight: { value: 0 }, uWave: { value: 0 }, uAlpha: { value: 0 }, uLive: { value: 0 }, uW: { value: 6 }, uRes: { value: new THREE.Vector2(1, 1) }, uWaveTex: { value: tex }, uCol: { value: new THREE.Color('#eadfc9') }, uRed: { value: new THREE.Color('#e8432a') } },
    vertexShader: `uniform float uT,uStraight,uWave,uLive,uW; uniform sampler2D uWaveTex; varying float vA,vRed,vS;
    float wav(float x, float l){
      float e = exp(-x * x * 3.2);
      float syn = sin(x * 9. + l * .7 + uT * 1.3) * .5 + sin(x * 21. - l * 1.9 - uT * 1.9) * .32 + sin(x * 43. + l * 3.1 + uT * 2.6) * .16;
      float live = (texture2D(uWaveTex, vec2(fract(x * .32 + .5 + l * .013), .5)).r - .5) * 5.;
      return mix(syn, live, uLive) * e;
    }
    vec3 at(float x, float l){
      float k = l / ${(lines - 1).toFixed(1)};
      float R = 2.4 + k * 6.2, a = x * 1.15; vec3 arc = vec3(sin(a) * R, cos(a) * R - 5.4, 0.);
      vec3 st = vec3(x * uW, (k - .5) * 7.4, 0.);
      vec3 p = mix(arc, st, uStraight);
      float me = step(abs(l - ${Math.round(lines * .42)}.), .1);
      p.z += wav(x, l) * uWave * mix(.55, 1.05, me);
      return p;
    }
    void main(){
      float x = position.x, l = position.y;
      vec3 p = at(x, l), q = at(x + .004, l); vec4 a = modelViewMatrix * vec4(p, 1.), b = modelViewMatrix * vec4(q, 1.);
      vec4 ca = projectionMatrix * a; vec2 dir = normalize((b.xy / b.z - a.xy / a.z) * -1. + 1e-6);
      vRed = step(abs(l - ${Math.round(lines * .42)}.), .1);
      float w = mix(.0085, .02, vRed); a.xy += vec2(-dir.y, dir.x) * w * position.z;
      vS = position.z; vA = (1. - smoothstep(.72, 1., abs(x)) * uStraight) * mix(1., .55, uWave * (1. - vRed)) * smoothstep(16., 9., -a.z);
      gl_Position = projectionMatrix * a;
    }`,
    fragmentShader: `uniform float uAlpha; uniform vec3 uCol,uRed; uniform vec2 uRes; varying float vA,vRed,vS;
    void main(){ vec2 u = gl_FragCoord.xy / uRes; float q = mix(.1, 1., smoothstep(.62, 1.15, length(u / (uRes.x > uRes.y ? vec2(.56, .5) : vec2(1.3, .52))))); gl_FragColor = vec4(mix(uCol, uRed, vRed), uAlpha * vA * q * mix(.62, 1., vRed)); }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.userData.tex = tex; return o;
}

/* ---------- 碰撞：真的用「圓盤對圓盤」找最近點，不是用球代替 ---------- */
const _a = new V3(), _b = new V3(), _n = new V3(), _ra = new V3(), _rb = new V3(), _v = new V3(), _j = new V3();
function toDisc(p, d, out) {
  out.copy(p).sub(d.p); out.addScaledVector(d.n, -out.dot(d.n));
  const l = out.length(); if (l > d.r) out.multiplyScalar(d.r / l);
  return out.add(d.p);
}
function collide(A, B) {
  const R = A.r + B.r; if (A.p.distanceToSquared(B.p) > R * R) return 0;
  _b.copy(B.p); for (let i = 0; i < 5; i++) { toDisc(_b, A, _a); toDisc(_a, B, _b); }
  const gap = .035 * (A.r + B.r), dist = _a.distanceTo(_b); if (dist > gap) return 0;
  if (dist > 1e-3) _n.subVectors(_b, _a).divideScalar(dist); else _n.subVectors(B.p, A.p).normalize();
  _ra.subVectors(_a, A.p); _rb.subVectors(_b, B.p);
  _v.crossVectors(B.w, _rb).add(B.v); _v.sub(_j.crossVectors(A.w, _ra)).sub(A.v);
  const vn = _v.dot(_n), push = (gap - dist) * .3, s = 1 / A.m + 1 / B.m;
  A.p.addScaledVector(_n, -push / A.m / s); B.p.addScaledVector(_n, push / B.m / s);
  if (vn >= 0) return 0;
  const ia = 1 / (.3 * A.m * A.r * A.r), ib = 1 / (.3 * B.m * B.r * B.r);
  const k = s + _j.crossVectors(_ra, _n).lengthSq() * ia + _j.crossVectors(_rb, _n).lengthSq() * ib;
  const J = -1.55 * vn / k; _j.copy(_n).multiplyScalar(J);
  A.v.addScaledVector(_j, -1 / A.m); B.v.addScaledVector(_j, 1 / B.m);
  A.w.addScaledVector(_v.crossVectors(_ra, _j), -ia); B.w.addScaledVector(_v.crossVectors(_rb, _j), ib);
  return -vn;
}

/* ---------- 景深、暗角、顆粒，一次做完 ---------- */
const postFrag = `
uniform sampler2D tC, tD; uniform vec2 uRes; uniform float uFocus, uMax, uT, uDark; varying vec2 vUv;
float dep(vec2 u){ float z = texture2D(tD, u).x * 2. - 1.; return 2. * .1 * 80. / (80.1 - z * 79.9); }
float coc(float d){ return min(uMax, max(0., abs(d - uFocus) - .9) / d * uMax * 2.4); }
void main(){
  float cd = dep(vUv), cs = coc(cd), tot = 1., rad = STEP; vec3 col = texture2D(tC, vUv).rgb;
  if (uMax > .5) for (int i = 0; i < 80; i++) {
    if (rad >= uMax) break;
    vec2 u = vUv + vec2(cos(float(i) * 2.39996), sin(float(i) * 2.39996)) * rad / uRes;
    float sd = dep(u), ss = coc(sd); if (sd > cd) ss = min(ss, cs * 2.);
    col += mix(col / tot, min(texture2D(tC, u).rgb, vec3(1.6)), smoothstep(rad - .5, rad + .5, ss)); tot += 1.; rad += STEP / rad * 1.4;
  }
  col /= tot;
  float v = length((vUv - .5) * vec2(1.1, 1.));
  col *= 1. - smoothstep(.45, .95, v) * .55 * uDark;
  col = mix(col, .86 + .14 * (1. - exp(-(col - .86) / .14)), step(.86, col));
  col = mix(col * 12.92, 1.055 * pow(max(col, 0.), vec3(.41667)) - .055, step(.0031308, col));
  col += (fract(sin(dot(gl_FragCoord.xy + mod(uT, 9.) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .035 * uDark;
  gl_FragColor = vec4(col, 1.);
}`;

export function createScene({ scroll, rec, lang, reduce }) {
  const canvas = document.querySelector('#scene'), hud = document.querySelector('#hud'), hx = hud.getContext('2d');
  const el = { hero: document.querySelector('#a-hero'), rec: document.querySelector('#a-rec'), table: document.querySelector('#a-table') };
  const small = matchMedia('(max-width:820px)').matches || matchMedia('(pointer:coarse)').matches;
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; // 轉 sRGB 在後製那一步做
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, .1, 80);
  const bg = new THREE.Color(), hsv = new THREE.Color();
  const sun = new THREE.DirectionalLight('#fff3e0', 2.5); sun.position.set(3, 5, 5);
  scene.add(sun, new THREE.HemisphereLight('#fff1dd', '#a8402c', 1.7));

  // 主角唱片
  const aniso = gl.capabilities.getMaxAnisotropy(), texA = labelTexture(aniso), texB = labelTexture(aniso);
  const hu = { ...discUniforms(bg), uTexA: { value: texA }, uTexB: { value: texB }, uVinyl: { value: new THREE.Color() }, uLabel: { value: new THREE.Color() } };
  const hero = new THREE.Mesh(recordGeometry(200), new THREE.ShaderMaterial({ uniforms: hu, vertexShader: discVert, fragmentShader: discFrag }));
  scene.add(hero);
  function setRecord(r) { rec = r; hu.uVinyl.value.set(r.vinyl); drawLabel(texA, r, 'zh'); drawLabel(texB, r, 'en'); kick.t = 0; wake(); }

  // 漂流的唱片
  const N = small ? 14 : 30, fg = recordGeometry(small ? 64 : 96), fu = discUniforms(bg);
  const vin = new Float32Array(N * 3), lab = new Float32Array(N * 3);
  const LC = ['#e8432a', '#eadfc9', '#e9ad2f', '#3f8f86', '#e8432a', '#eadfc9', '#e87fa6', '#8fa45a'];
  for (let i = 0; i < N; i++) {
    hsv.set(i % 9 === 4 ? '#7a1a0d' : i % 13 === 7 ? '#8d8574' : '#0c0b0b').toArray(vin, i * 3); hsv.set(LC[i % LC.length]).toArray(lab, i * 3);
  }
  fg.setAttribute('aVinyl', new THREE.InstancedBufferAttribute(vin, 3)); fg.setAttribute('aLabel', new THREE.InstancedBufferAttribute(lab, 3));
  const flock = new THREE.InstancedMesh(fg, new THREE.ShaderMaterial({ defines: { INST: 1 }, uniforms: fu, vertexShader: discVert, fragmentShader: discFrag }), N);
  flock.frustumCulled = false; scene.add(flock);
  let seed = 33; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  const heroB = { p: new V3(), v: new V3(), w: new V3(), n: new V3(), r: 1, m: 14, off: new V3(), rot: new V3() };
  const discs = Array.from({ length: N }, (_, i) => ({ i, p: new V3(), v: new V3(), w: new V3(), n: new V3(), q: new Q(), r: 1, m: 1, sp: 0, goal: new V3() }));
  function spawn(d, z) {
    d.r = .42 + rnd() ** 1.6 * .72; d.m = d.r ** 3; d.aim = rnd() < .42; d.done = false; d.pace = 1.5 + rnd() * 1.3;
    const a = rnd() * 6.283, k = 2.6 + rnd() * 6.5, asp = Math.min(1.5, Math.max(.6, cam.aspect));
    d.p.set(Math.cos(a) * k * asp, Math.sin(a) * k * .8, z);
    if (d.aim) { d.ox = (rnd() - .5) * 2.4; d.oy = (rnd() - .5) * 2.4; }
    d.q.set(rnd() - .5, rnd() - .5, rnd() - .5, rnd() - .5).normalize(); d.w.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(.9); d.v.set(0, 0, d.pace);
  }
  discs.forEach((d, i) => { spawn(d, -26 + i / N * 31); if (d.p.z > -3) d.aim = false; });
  const dq = new Q();
  function physics(dt) {
    for (const d of discs) {
      d.goal.set(Math.sin(d.i * 2.1 + time * .3) * .16, Math.cos(d.i * 1.3 + time * .25) * .12, d.pace);
      if (d.aim && !d.done) { const t = Math.max(.6, (heroB.p.z - d.p.z) / d.pace); if (d.p.z > heroB.p.z - .3) d.done = true; else { d.goal.x = cl((heroB.p.x + d.ox - d.p.x) / t, -1.6, 1.6); d.goal.y = cl((heroB.p.y + d.oy - d.p.y) / t, -1.6, 1.6); } }
      // 靠近鏡頭時往外散開，不要整張糊在臉上
      if (d.p.z > 2) { const k = Math.hypot(d.p.x, d.p.y) || 1; if (k < 2.6) { d.goal.x += d.p.x / k * 1.6; d.goal.y += d.p.y / k * 1.6; } }
      d.v.lerp(d.goal, 1 - Math.exp(-.8 * dt)); d.w.multiplyScalar(Math.exp(-.12 * dt)).clampLength(0, 3.5);
      d.p.addScaledVector(d.v, dt);
      const wl = d.w.length(); if (wl > 1e-4) d.q.premultiply(dq.setFromAxisAngle(_v.copy(d.w).divideScalar(wl), wl * dt)).normalize();
      d.n.copy(Z).applyQuaternion(d.q);
      if (d.p.z > 9.2 - d.r || Math.abs(d.p.x) > 22 || Math.abs(d.p.y) > 16) spawn(d, -25 - rnd() * 4);
    }
    for (let i = 0; i < N; i++) {
      const f = collide(discs[i], heroB);
      if (f > .25) { discs[i].done = true; hit(f, rec.root); }
      for (let j = i + 1; j < N; j++) { const g = collide(discs[i], discs[j]); if (g > .4 && discs[i].p.z > -12) hit(g * .4, rec.root); }
    }
    // 主角被撞開後，由彈簧拉回原位
    heroB.off.add(_v.subVectors(heroB.p, heroB.base)); heroB.p.copy(heroB.base);
    heroB.v.addScaledVector(heroB.off, -9 * dt).multiplyScalar(Math.exp(-2.4 * dt)).clampLength(0, 2.5); heroB.off.addScaledVector(heroB.v, dt);
    heroB.w.addScaledVector(heroB.rot, -9 * dt).multiplyScalar(Math.exp(-2.2 * dt)).clampLength(0, 2.5); heroB.rot.addScaledVector(heroB.w, dt).clampLength(0, .7);
  }
  heroB.base = new V3();

  const table = turntable(); scene.add(table);
  const field = grooveField(small ? 44 : 72, small ? 150 : 260); scene.add(field); const FU = field.material.uniforms;

  // 後製
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4) });
  const pu = { tC: { value: rt.texture }, tD: { value: rt.depthTexture }, uRes: { value: new THREE.Vector2() }, uFocus: { value: 10 }, uMax: { value: 0 }, uT: { value: 0 }, uDark: { value: 1 } };
  const post = new THREE.Scene(), pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: pu, defines: { STEP: small ? '2.4' : '1.5' }, depthTest: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: postFrag })));

  let W = 1, H = 1, dpr = 1, quality = 1, time = 0, spin = .4, last = 0, acc = 0, live = 0, slow = 0, armA = 0, playA = 0;
  const kick = { t: 1 }, fl = { from: lang === 'zh' ? 0 : Math.PI, to: lang === 'zh' ? 0 : Math.PI, t: 1 };
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75) * quality;
    gl.setPixelRatio(dpr); gl.setSize(W, H, false); rt.setSize(Math.round(W * dpr), Math.round(H * dpr)); pu.uRes.value.set(W * dpr, H * dpr); FU.uRes.value.copy(pu.uRes.value);
    const k = Math.min(devicePixelRatio || 1, 2); hud.width = W * k; hud.height = H * k; hx.setTransform(k, 0, 0, k, 0, 0);
    cam.aspect = W / H; cam.updateProjectionMatrix(); FU.uW.value = Math.max(4.2, 4.6 * cam.aspect); wake();
  }

  // 把版面上的佔位框換算成 3D 座標，所以各種螢幕尺寸都對得準
  const place = (e, fixed) => { const b = e.getBoundingClientRect(), k = VH / H; return { x: (b.left + b.width / 2 - W / 2) * k, y: -(b.top + (fixed ? scrollY : 0) + b.height / 2 - H / 2) * k, w: b.width * k }; };
  const P = { p: new V3(), q: new Q(), s: 1 }, eu = new THREE.Euler(), q1 = new Q(), q2 = new Q(), p1 = new V3();
  const euler = (x, y, z, o = q1) => o.setFromEuler(eu.set(x, y, z));

  function pose() {
    const s = scroll, still = reduce.matches, dive = still ? [0, .5, 1][Math.min(2, Math.floor(s.dive * 3))] : s.dive;
    const h = place(el.hero, true), r = place(el.rec), t = place(el.table);
    const pull = still ? 0 : sm(0, 1, s.hero), dv = still ? 0 : sm(.02, .3, dive);
    let recIn = sm(.3, 1, s.rec), bookIn = sm(.25, 1, s.book); if (still) { recIn = s.rec > .3 ? 1 : 0; bookIn = s.book > .45 ? 1 : 0; }
    let hudA = 1, fade = 0;
    if (recIn <= 0) {
      P.p.set(mix(h.x, 0, pull), mix(h.y, 0, pull), 0); P.s = mix(h.w / 2, 1.75, pull);
      euler(mix(-.42, -.5, pull), mix(-.34, 0, pull), mix(.1, 0, pull), P.q);
      P.p.lerp(p1.set(0, -.95, 7.5), dv); P.s = mix(P.s, 1.9, dv); P.q.slerp(euler(-1.16, 0, 0), dv);
      fade = still ? (dive > .2 ? 1 : 0) : sm(.2, .3, dive); hudA = (1 - sm(.35, .85, s.hero));
      if (still && s.hero > .6) hudA = 0;
    } else {
      P.p.set(r.x, r.y, 0); P.s = r.w / 2; euler(-.3, -.38, .06, P.q);
      if (recIn < 1) { P.p.x += (1 - recIn) * (VH * cam.aspect * .6 + 1); P.p.z += (1 - recIn) * 1.5; P.q.multiply(euler(0, (1 - recIn) * 1.9, 0)); }
      hudA = sm(.75, 1, recIn) * (1 - sm(0, .3, bookIn));
    }
    // 唱盤
    const ts = t.w / 3.35; table.visible = s.book > 0 && !s.covered; table.scale.setScalar(ts); table.quaternion.copy(euler(-.86, 0, -.13, q2));
    table.position.set(t.x, t.y, 0).sub(p1.set(.3 * ts, 0, 0).applyQuaternion(q2));
    if (bookIn > 0) { P.p.lerp(table.position, bookIn); P.p.addScaledVector(p1.set(0, .62, .78), Math.sin(bookIn * Math.PI) * 1.1); P.s = mix(P.s, ts, bookIn); P.q.slerp(q2, bookIn); }
    // 溝槽
    const fa = still ? (dive > .2 ? 1 : 0) : sm(.18, .32, dive), out = 1 - sm(0, .3, s.rec), A = fa * out * (recIn > 0 && still ? 0 : 1);
    field.visible = A > .001; FU.uAlpha.value = A; FU.uStraight.value = sm(.34, .48, dive); FU.uWave.value = sm(.66, .86, dive);
    field.rotation.x = -mix(mix(.95, 0, sm(.18, .4, dive)), .98, sm(.6, .82, dive)); field.position.set(0, mix(mix(-.6, 0, sm(.18, .4, dive)), .9, sm(.6, .82, dive)), mix(2.5, 0, sm(.18, .42, dive)));
    fu.uFade.value = Math.max(still ? (s.hero > .6 ? 1 : 0) : sm(.05, .24, dive), s.rec > 0 ? 1 : 0); flock.visible = fu.uFade.value < .999;
    hu.uFade.value = fade; hero.visible = fade < .999;
    pu.uDark.value = 1 - s.cream;
    pu.uMax.value = (small ? 9 : 15) * dpr * (1 - sm(0, .2, dive)) * (s.rec > 0 ? 0 : 1);
    return hudA;
  }

  const c3 = new V3(), ux = new V3(), uy = new V3();
  const proj = (rad, a) => { c3.copy(hero.position).addScaledVector(ux, Math.cos(a) * rad).addScaledVector(uy, Math.sin(a) * rad).project(cam); return [(c3.x + 1) / 2 * W, (1 - c3.y) / 2 * H]; };
  let langNow = lang;
  const HT = { zh: ['每分鐘拍數', '調性', '發行', '每分鐘轉數'], en: ['Beats a minute', 'Key', 'Released', 'Turns a minute'] };
  function drawHud(a) {
    hx.clearRect(0, 0, W, H); if (a < .01 || !hero.visible) return;
    const light = scroll.cream > .5, ink = light ? '#17120e' : '#eadfc9';
    ux.copy(X).applyQuaternion(P.q).multiplyScalar(P.s); uy.copy(Y).applyQuaternion(P.q).multiplyScalar(P.s);
    hx.globalAlpha = a; hx.strokeStyle = hx.fillStyle = ink; hx.lineCap = 'butt';
    const line = (...p) => { hx.beginPath(); p.forEach(([x, y], i) => i ? hx.lineTo(x, y) : hx.moveTo(x, y)); hx.stroke(); };
    // 刻度環：跟唱片一起轉，像轉盤邊緣的測速點
    hx.lineWidth = 1.2; for (let i = 0; i < 120; i++) { const t = i / 120 * 6.2832 - spin * .12; line(proj(1.07, t), proj(i % 10 ? 1.092 : 1.13, t)); }
    // 進度：試聽時走秒，平常緩慢繞行
    const pr = audio.playing ? (elapsed() / 60) % 1 : (time / 40) % 1;
    hx.lineWidth = 3; hx.strokeStyle = '#e8432a'; hx.beginPath();
    for (let i = 0; i <= 80 * pr; i++) { const [x, y] = proj(1.16, Math.PI / 2 - i / 80 * 6.2832); i ? hx.lineTo(x, y) : hx.moveTo(x, y); } hx.stroke();
    hx.strokeStyle = ink; hx.lineWidth = 1.2;
    const vals = [String(rec.bpm), rec.key[langNow], String(rec.year), '33⅓'], big = small ? 19 : cl(W * .0165, 19, 30), sm_ = small ? 12 : 14;
    const spots = small ? [[2.12, -1], [.62, 1], [-.9, 1], [-2.12, -1]] : [[2.2, -1], [.72, 1], [-.95, 1], [-2.2, -1]];
    spots.forEach(([t, dir], i) => {
      const t2 = t + Math.sin(time * .35 + i * 2) * .035, a0 = proj(.52 + i * .11, t2), a1 = proj(1.24, t2);
      hx.font = `900 ${big}px "ST Serif",serif`; const w = Math.max(hx.measureText(vals[i]).width, (hx.font = `400 ${sm_}px "ST Sans",sans-serif`, hx.measureText(HT[langNow][i]).width));
      let x = a1[0] + dir * 26; x = dir > 0 ? Math.min(x, W - 14 - w) : Math.max(x, 14 + w); let y = a1[1]; const tight = dir * (x - a1[0]) < 14; if (tight) y += big + 12;
      hx.beginPath(); hx.arc(a0[0], a0[1], 4, 0, 7); hx.stroke(); tight ? line(a0, a1) : line(a0, a1, [x - dir * 7, y]);
      hx.textAlign = dir > 0 ? 'left' : 'right'; hx.textBaseline = 'alphabetic';
      hx.font = `900 ${big}px "ST Serif",serif`; hx.fillText(vals[i], x, y + big * .3);
      hx.font = `400 ${sm_}px "ST Sans",sans-serif`; hx.fillText(HT[langNow][i], x, y + big * .3 + sm_ * 1.45);
    });
    hx.globalAlpha = 1;
  }

  function frame(now) {
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(.05, raw); last = now; const still = reduce.matches, step = still ? 0 : dt;
    time += step; spin += step * 33.333 / 60 * Math.PI * 2; // 真的是每分鐘 33⅓ 轉
    if (still) { fl.t = 1; kick.t = 1; }
    kick.t = Math.min(1, kick.t + dt / .9); fl.t = Math.min(1, fl.t + dt / .86);
    ptr.sx += (ptr.x - ptr.sx) * (1 - Math.exp(-dt * 3)); ptr.sy += (ptr.y - ptr.sy) * (1 - Math.exp(-dt * 3));
    const par = still ? 0 : (1 - sm(0, .8, scroll.hero)) * .9 + scroll.cream * .35 * (1 - scroll.red);
    cam.position.set(ptr.sx * par, -ptr.sy * par * .6, CAM); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    bg.setRGB(scroll.bg[0] / 255, scroll.bg[1] / 255, scroll.bg[2] / 255, THREE.SRGBColorSpace); gl.setClearColor(bg, 1);
    const hudA = pose();
    heroB.n.copy(Z).applyQuaternion(P.q); heroB.r = P.s; heroB.base.copy(P.p); heroB.p.copy(P.p);
    if (flock.visible && !still) { acc = Math.min(acc + dt, .05); while (acc >= 1 / 60) { physics(1 / 60); acc -= 1 / 60; } }
    if (flock.visible) {
      for (const d of discs) { d.sp += step * 1.6; hero.matrix.compose(d.p, q1.copy(d.q).multiply(q2.setFromAxisAngle(Z, -d.sp)), p1.setScalar(d.r)); flock.setMatrixAt(d.i, hero.matrix); }
      flock.instanceMatrix.needsUpdate = true;
    }
    // 位置 + 撞擊 + 翻面 + 自轉
    const phys = flock.visible && !still ? 1 - sm(0, .1, scroll.dive) : 0, rl = heroB.rot.length();
    hero.position.copy(P.p).addScaledVector(heroB.off, phys);
    if (rl > 1e-4) P.q.premultiply(q1.setFromAxisAngle(p1.copy(heroB.rot).divideScalar(rl), rl * phys));
    const e = fl.t < .5 ? 4 * fl.t ** 3 : 1 - (-2 * fl.t + 2) ** 3 / 2, ang = mix(fl.from, fl.to, e), up = Math.sin(e * Math.PI) * (fl.from === fl.to ? 0 : 1);
    const landed = sm(.25, 1, scroll.book); hero.position.addScaledVector(p1.copy(Z).applyQuaternion(P.q), up * (landed * 1.25 * P.s + .15));
    const kk = Math.sin(kick.t * Math.PI);
    hero.quaternion.copy(P.q).multiply(q1.setFromAxisAngle(X, kk * .35 * (1 - landed))).multiply(q1.setFromAxisAngle(Z, -spin)).multiply(q2.setFromAxisAngle(Y, ang));
    hero.scale.setScalar(P.s * (1 - kk * .05));
    // 唱臂：唱片落定後才下針；翻面時先抬起來
    const want = landed > .985 && fl.t >= 1 ? 1 : 0; armA = still ? want : armA + (want - armA) * (1 - Math.exp(-dt * 2.6));
    if (audio.playing) playA = Math.min(.3, elapsed() / 600); else playA = 0;
    table.userData.arm.rotation.z = mix(-Math.PI / 2, -2.023 - playA, sm(0, .75, armA)); table.userData.tilt.rotation.y = mix(-.07, .035, sm(.75, 1, armA));
    if (field.visible) {
      const on = readWave(); live += ((on ? 1 : 0) - live) * (1 - Math.exp(-dt * 4)); FU.uLive.value = still ? 0 : live; FU.uT.value = time;
      const d = field.userData.tex.image.data; for (let i = 0; i < 256; i++) d[i] = wave[i]; field.userData.tex.needsUpdate = true;
    }
    pu.uFocus.value = CAM - P.p.z; pu.uT.value = still ? 0 : time;
    gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null); gl.render(post, pcam);
    drawHud(hudA);
    // 跑不動就自動降解析度
    if (!still && raw < .2) { // 超過 0.2 秒代表分頁被系統節流，不算
      slow = slow * .96 + (dt > .027 ? 1 : 0) * .04; if (slow > .7 && quality > .55 && time > 3) { quality *= .8; slow = 0; resize(); } }
  }
  let raf = 0;
  const loop = now => { raf = 0; if (scroll.covered || document.hidden) { hx.clearRect(0, 0, W, H); return; } frame(now); if (!reduce.matches) raf = requestAnimationFrame(loop); };
  const wake = () => { if (!raf) { last = Math.max(last, performance.now() - 16); raf = requestAnimationFrame(loop); } };

  addEventListener('resize', resize); addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', wake); reduce.addEventListener('change', wake);
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { texA.needsUpdate = texB.needsUpdate = true; resize(); });
  setRecord(rec); kick.t = 1; resize();
  // 語言切換會改版面高度，所以排版變動時也要重畫
  new ResizeObserver(wake).observe(document.body);
  return {
    setRecord,
    flip(l) { fl.from = mix(fl.from, fl.to, 1); fl.to = l === 'zh' ? 0 : Math.PI; fl.t = 0; wake(); },
    setLang(l) { langNow = l; if (reduce.matches) { fl.from = fl.to = l === 'zh' ? 0 : Math.PI; fl.t = 1; } wake(); },
  };
}
