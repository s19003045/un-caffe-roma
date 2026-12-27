// 材質與積木工具：很多小零件併成一個 mesh，套上柔和的卡通明暗、油畫般的色斑與深褐色描邊
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { dividi, salda, unisci, palla } from './dettaglio.js';

export const INK = '#3a2018', TAU = Math.PI * 2, PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => ((k = clamp(k)), k * k * (3 - 2 * k));

let s = 20261227;
export const seed = (n) => { s = n; }, seme = () => s;
export const rnd = (a = 1, b) => { s = (s * 1664525 + 1013904223) % 4294967296; const r = s / 4294967296; return b === undefined ? r * a : a + r * (b - a); };
export const pick = (arr) => arr[Math.floor(rnd(arr.length))];

// 柔和的三階明暗，比純卡通多一點水彩的過渡
const ramp = (() => {
  const n = 64, d = new Uint8Array(n), S = (e0, e1, x) => { const k = clamp((x - e0) / (e1 - e0)); return k * k * (3 - 2 * k); };
  for (let i = 0; i < n; i++) { const x = i / (n - 1); d[i] = 255 * (0.3 * S(0.42, 0.56, x) + 0.4 * S(0.56, 0.7, x) + 0.3 * S(0.74, 0.98, x)); }
  const t = new THREE.DataTexture(d, n, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();

// 全部材質共用的環境參數：室內範圍要暗一點、暖一點；rim 是人物邊緣的光
export const AIR = { room: { value: new THREE.Color(1, 1, 1) }, rim: { value: new THREE.Color('#ffcf8a') }, rimK: { value: 0.35 }, time: { value: 0 }, near: { value: 0 }, luA: { value: new THREE.Vector3(-99, -99, -99) }, luZ: { value: new THREE.Vector3(99, 99, 99) }, stanze: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)) } }; // stanze：長街上走得進去的兩個房間，每個三組：[中心 x, 中心 z, cos, sin]、[半寬, 半深, 0, 0]、[燈 x, y, z, 多亮]
// 走進去的時候，貼到眼前的人會化開，不會整張臉塞滿畫面
const MELT = (d) => `if (uNear > 0.5) { float q = ${d}; if (q < 0.64 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(0.38, 0.62, q)) discard; }`;
// 油畫般的色斑：事先算好一塊 32×32×32 的亂數，畫的時候查三次就好（原本每個點要現算 24 次）
const NUBE = (() => { const n = 32, d = new Uint8Array(n * n * n); let a = 7; for (let i = 0; i < d.length; i++) { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; d[i] = a >>> 24; } const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return { value: t }; })();
const NOISE = `
  uniform sampler3D uNube; uniform vec3 uLuA, uLuZ;
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); return texture(uNube, (i + f*f*(3.0-2.0*f) + 0.5) / 32.0).r; }`;
// 影子的邊緣要查 16 次才柔和，但大部分地方整片亮或整片暗：先查 6 次，都一樣就不用再查
{ const K = 'shadowmap_pars_fragment', S = THREE.ShaderChunk[K], a = 'uv -= f * texelSize;', z = '#elif defined( SHADOWMAP_TYPE_VSM )', i = S.indexOf(a) + a.length, j = S.indexOf(z), q = (x, y) => `texture2DCompare( shadowMap, uv + vec2( ${x}.0, ${y}.0 ) * texelSize, shadowCoord.z )`; THREE.ShaderChunk[K] = `${S.slice(0, i)}\n float so = ${[[-1, -1], [2, -1], [-1, 2], [2, 2], [0, 0], [1, 1]].map(([x, y]) => q(x, y)).join(' + ')};\n if (so < 0.5) shadow = 0.0; else if (so < 5.5) {\n${S.slice(i, j)}\n }\n${S.slice(j)}`; }
// 店裡的燈：只照得到店附近，遠的地方整段跳過；算法和 three.js 的卡通材質一樣，只是把七盞燈合起來算一次顏色。背對太陽的面不用查影子
const LUCI = (() => { let c = THREE.ShaderChunk.lights_fragment_begin; const a = c.indexOf('#if ( NUM_POINT_LIGHTS > 0 )'), z = c.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )'); c = c.slice(0, a) + `
  #if NUM_POINT_LIGHTS > 0
  if (all(greaterThan(vPw, uLuA)) && all(lessThan(vPw, uLuZ))) { vec3 so = vec3(0.0);
    for (int i = 0; i < NUM_POINT_LIGHTS; i++) { vec3 v = pointLights[i].position - geometryPosition; float d2 = dot(v, v) + 1e-4, k = pointLights[i].distance, x = d2 / (k * k); if (x < 1.0) { float q = inversesqrt(d2), w = 1.0 - x * x; so += pointLights[i].color * (q * sqrt(q) * w * w * texture2D(gradientMap, vec2(dot(geometryNormal, v) * q * 0.5 + 0.5, 0.0)).r); } }
    reflectedLight.directDiffuse += so * RECIPROCAL_PI * material.diffuseColor; }
  #endif
` + c.slice(z); return c.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\([^;]*\)) : 1\.0;/g, 'if (receiveShadow && dot(geometryNormal, directLight.direction) > -0.17) directLight.color *= $1;'); })();
export function painterly(mat, { grain = 1, rim = false, bind = false, melt = rim } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uSt: AIR.stanze, uRoom: AIR.room, uRim: AIR.rim, uRimK: AIR.rimK, uNear: AIR.near, uNube: NUBE, uLuA: AIR.luA, uLuZ: AIR.luZ });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPw; varying vec3 vPn;')
      .replace('#include <project_vertex>', `#include <project_vertex>\n vec4 pw = vec4(transformed, 1.0);\n #ifdef USE_INSTANCING\n pw = instanceMatrix * pw;\n #endif\n vPw = (modelMatrix * pw).xyz; vPn = ${bind ? 'position' : 'vPw'};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPw; varying vec3 vPn; uniform vec4 uSt[6]; uniform vec3 uRoom, uRim; uniform float uRimK, uNear;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float a = vn(vPn * vec3(1.1, 1.7, 1.1)), b = vn(vPn * vec3(7.0, 3.4, 7.0) + 9.0), c = vn(vPn * vec3(26.0, 11.0, 26.0));
          float n = a * 0.5 + b * 0.32 + c * 0.18 - 0.5;
          diffuseColor.rgb *= 1.0 + n * ${(0.34 * grain).toFixed(3)} * vec3(0.95, 1.05, 1.15); }`)
      .replace('#include <lights_fragment_begin>', LUCI)
      .replace('#include <opaque_fragment>', `${melt ? MELT('length(vViewPosition)') : ''}
        // rim：人物邊緣的光；lo：店裡背光的臉也留一點暖色，不會發青
        { vec3 q = abs(vPw - vec3(0.0, 2.2, -0.7)) - vec3(5.22, 2.6, 4.92); float inR = 1.0 - smoothstep(-0.02, 0.12, max(q.x, max(q.y, q.z)));
          outgoingLight -= reflectedLight.indirectDiffuse * (1.0 - uRoom) * inR;
          if (vPw.z < -28.0 && vPw.z > -48.0) for (int i = 0; i < 2; i++) { vec4 c = uSt[i * 3], h = uSt[i * 3 + 1], l = uSt[i * 3 + 2]; vec2 d = vPw.xz - c.xy; d = abs(vec2(d.x * c.z - d.y * c.w, d.x * c.w + d.y * c.z)) - h.xy; if (max(d.x, d.y) < 0.0) { vec3 v = (viewMatrix * vec4(l.xyz, 1.0)).xyz + vViewPosition; float r = length(v); outgoingLight += diffuseColor.rgb * vec3(1.0, 0.74, 0.44) * l.w * (0.45 + 0.55 * max(dot(normal, v / r), 0.0)) / (1.0 + 0.16 * r * r); } }
          ${rim ? 'float rk = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6); outgoingLight += uRim * rk * uRimK * diffuseColor.rgb * 1.6; vec3 lo = diffuseColor.rgb * vec3(0.33, 0.215, 0.15) * (0.82 + 0.42 * normal.y) * inR; outgoingLight += max(lo - outgoingLight, 0.0) * 0.85;' : ''} }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `paint${grain}${rim}${bind}${melt}`; return mat;
}

const toon = painterly(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }));
export const skinToon = painterly(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }), { grain: 0.32, rim: true, bind: true }), handToon = painterly(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, emissive: '#3a1e10', emissiveIntensity: 0.55 }), { grain: 0.3, rim: true, bind: true, melt: false });
const texStore = new Map();
export const texMat = (map, o = {}) => { const k = `${map.uuid}${JSON.stringify(o)}`; if (!texStore.has(k)) texStore.set(k, painterly(new THREE.MeshToonMaterial({ map, gradientMap: ramp, ...o }), { grain: 0.7 })); return texStore.get(k); };
export const plainMat = (color, o = {}) => painterly(new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...o }), { grain: 0.6 });
export const glowMat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });

export const ink = new THREE.ShaderMaterial({
  side: THREE.BackSide, fog: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { ink: { value: new THREE.Color(INK) }, k: { value: 0.0016 }, maxT: { value: 0.012 } }]),
  vertexShader: `uniform float k, maxT;
    #include <common>
    #include <fog_pars_vertex>
    #include <skinning_pars_vertex>
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      mvPosition.xyz += normalize(normalMatrix * objectNormal) * min(-mvPosition.z * k, maxT);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `uniform vec3 ink;
    #include <common>
    #include <fog_pars_fragment>
    void main() { gl_FragColor = vec4(ink, 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});

// 人物用的墨線：每個零件粗細不同，顏色帶一點布料本身的顏色
export const skinInk = ink.clone(); skinInk.vertexColors = true; skinInk.uniforms.k.value = 0.0013; skinInk.uniforms.maxT.value = 0.008; skinInk.uniforms.uNear = AIR.near;
skinInk.vertexShader = ink.vertexShader.replace('uniform float k, maxT;', 'uniform float k, maxT; attribute float ol; varying vec3 vTone; varying float vNear;').replace('* min(-mvPosition.z * k, maxT);', '* min(-mvPosition.z * k, maxT) * ol;\n vTone = color.rgb; vNear = length(mvPosition.xyz);').replace('#include <fog_vertex>', 'if (ol < 0.02) gl_Position = vec4(3.0, 3.0, 3.0, 1.0);\n #include <fog_vertex>');
skinInk.fragmentShader = ink.fragmentShader.replace('uniform vec3 ink;', 'uniform vec3 ink; varying vec3 vTone; varying float vNear; uniform float uNear;').replace('void main() {', `void main() { ${MELT('vNear')}`).replace('vec4(ink, 1.0)', 'vec4(mix(ink, vTone * vec3(0.46, 0.3, 0.22), 0.7), 1.0)');

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V2 = (x, y) => new THREE.Vector2(x, y);

// 座標慣例：x、z 為中心，y 為底部；物件正面朝 +z
export class Builder {
  constructor() { this.parts = []; this.frames = []; this.ol = 1; }
  // 之後加進來的零件，墨線要多粗（0 是不描邊）
  line(k) { this.ol = k; return this; }
  // 之後加進來的零件都放在這個座標系裡
  at(x, y, z, ry = 0, f, scale = 1) { this.frames.push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(scale, scale, scale))); f(this); this.frames.pop(); return this; }
  add(geo, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, scale, order = 'XYZ' } = {}) {
    const g = geo; for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name); if (!g.index) salda(g);
    g.applyMatrix4(m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, order)), scale ? V(...scale) : one));
    for (let i = this.frames.length - 1; i >= 0; i--) g.applyMatrix4(this.frames[i]);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    if (typeof color === 'function') { const a = g.attributes.position; for (let i = 0; i < n; i++) { col.set(color(a.getX(i), a.getY(i), a.getZ(i))); col.toArray(c, i * 3); } } else { col.set(color); for (let i = 0; i < n; i++) col.toArray(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.userData.ol = this.ol; this.parts.push(g); return this;
  }
  box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
    const r = Math.min(o.r ?? 0, Math.min(w, h, d) * 0.49);
    return this.add(r < 0.003 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, o.seg ?? (r > 0.03 ? 3 : 1), r), color, x, y + h / 2, z, o);
  }
  cyl(rt, rb, h, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 14, 1, o.open ?? false), color, x, y + h / 2, z, o); }
  ball(r, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg ?? 14, Math.ceil((o.seg ?? 14) * 0.7)), color, x, y, z, o); }
  ring(R, r, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.TorusGeometry(R, r, o.tube ?? 7, o.seg ?? 22, o.arc ?? TAU), color, x, y, z, o); }
  lathe(prof, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.LatheGeometry(prof.map(([a, b]) => V2(Math.max(a, 0.0005), b)), o.seg ?? 18), color, x, y, z, o); }
  tube(points, r, color, o = {}) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((a) => V(...a)), o.closed), o.seg ?? 18, r, o.tube ?? 6, o.closed), color, o.x ?? 0, o.y ?? 0, o.z ?? 0, o); }
  extrude(shape, depth, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel ?? 0, bevelThickness: o.bevel ?? 0, bevelSegments: 1, curveSegments: o.seg ?? 14 }), color, x, y, z, o); }
  // 四個角（逆時針）的平面
  quad(a, b, c, d, color) { const g = new THREE.BufferGeometry(), P = [a, b, c, a, c, d].flat(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return this.add(g, color); }
  // 葉叢：一團團疊起來的球，顏色在幾種之間變化
  leaves(n, R, r, colors, x, y, z, sc = [1, 1, 1], o = {}) { for (let i = 0; i < n; i++) { const a = rnd(TAU), h = rnd(-1, 1), k = Math.sqrt(1 - h * h) * R * rnd(0.5, 1); this.add(palla(r * rnd(0.65, 1.15), o.det ?? 1), pick(colors), x + Math.cos(a) * k * sc[0], y + h * R * sc[1], z + Math.sin(a) * k * sc[2], { ry: rnd(3), rx: rnd(3), scale: [1, o.flat ?? 0.8, 1] }); } return this; }
  build({ outline = true, cast = true, receive = true, mat = toon, bake = true } = {}) {
    const g = unisci(this.parts); this.parts.forEach((x) => x.dispose()); this.parts = [];
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = cast; mesh.receiveShadow = receive; if (bake && mat === toon) mesh.userData.bake = `${+outline}${+cast}${+receive}`;
    if (outline) { const o = new THREE.Mesh(g, ink); o.raycast = () => {}; mesh.add(o); } return mesh;
  }
}
// 依位置切成一塊塊再合併，看不到的地方就不用畫
export function cells(b, size, o = {}) {
  const g = new THREE.Group(), bins = new Map(), box = new THREE.Box3(), c = V(); for (const p of b.parts) { box.setFromBufferAttribute(p.attributes.position).getCenter(c); const k = `${Math.floor(c.x / size)}|${Math.floor(c.z / size)}`; (bins.get(k) ?? bins.set(k, []).get(k)).push(p); }
  for (const list of bins.values()) { const k = new Builder(); k.parts = list; g.add(k.build({ ...o, bake: false })); } b.parts = []; return g;
}
export const B = () => new Builder();

// 有貼圖的平面：頂點座標加上以公尺計的 UV，例如屋瓦、石板路
export class Quads {
  constructor() { this.p = []; this.u = []; }
  tri(a, b, c, ua, ub, uc) { this.p.push(...a, ...b, ...c); this.u.push(...ua, ...ub, ...uc); return this; }
  quad(a, b, c, d, ua, ub, uc, ud) { return this.tri(a, b, c, ua, ub, uc).tri(a, c, d, ua, uc, ud); }
  build(mat, { cast = true, receive = true } = {}) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = receive; return m; }
}

export function canvasTex(w, h, draw, { repeat, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}
export function panel(w, h, map, x, y, z, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.glow ? glowMat('#ffffff', { map, transparent: !!o.transparent }) : texMat(map, { transparent: !!o.transparent }));
  m.position.set(x, y + h / 2, z); m.rotation.set(o.rx ?? 0, o.ry ?? 0, 0); m.receiveShadow = !o.glow; return m;
}

// 把不會動的零件依位置重新分格再合併；nome 決定每個零件放哪一格，回傳 [格子名稱, mesh]
export function bake(root, nome) {
  root.updateMatrixWorld(true); const bins = new Map(), gone = [], out = [];
  root.traverse((m) => { if (!m.userData.bake) return; let o = m; while (o) { if (o.userData.live) return; o = o.parent; }
    for (const [c, x] of dividi(m.geometry.clone().applyMatrix4(m.matrixWorld), nome)) { const k = `${m.userData.bake}|${c}`; (bins.get(k) ?? bins.set(k, []).get(k)).push(x); } gone.push(m); });
  gone.forEach((m) => { m.parent.remove(m); m.geometry.dispose(); });
  for (const [k, list] of bins) { const [o, cast, rec] = k, b = new Builder(); b.parts = list; const mesh = b.build({ outline: o === '1', cast: cast === '1', receive: rec === '1', bake: false }); root.add(mesh); out.push([k.slice(4), mesh]); } return out;
}
export const softSprite = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
