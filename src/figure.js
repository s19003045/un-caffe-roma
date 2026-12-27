// 人物：一個人是一張蒙皮（SkinnedMesh），關節彎曲時布料會跟著走。
// 角色座標：面朝 +z、腳底 y=0；左手在 +x、右手在 -x。造型資料在 cast.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, V, PI, TAU, clamp, lerp, ease, skinToon, skinInk } from './kit.js';

export const HIP = 0.64, THIGH = 0.28, SHIN = 0.28, CHEST = 0.08, SHO = 0.25, NECK = 0.325, UA = 0.19, FA = 0.18, HEAD = 0.185, R = 0.2;
// 骨頭：名稱 → [上一節, 相對位置]
const BONES = {
  hip: [null, 0, HIP, 0], chest: ['hip', 0, CHEST, 0], head: ['chest', 0, NECK, 0],
  uL: ['chest', 0.14, SHO, 0], fL: ['uL', 0, -UA, 0], hL: ['fL', 0, -FA, 0], uR: ['chest', -0.14, SHO, 0], fR: ['uR', 0, -UA, 0], hR: ['fR', 0, -FA, 0],
  tL: ['hip', 0.068, -0.01, 0], sL: ['tL', 0, -THIGH, 0], aL: ['sL', 0, -SHIN + 0.01, 0], tR: ['hip', -0.068, -0.01, 0], sR: ['tR', 0, -THIGH, 0], aR: ['sR', 0, -SHIN + 0.01, 0],
  eyes: ['head', 0, HEAD - 0.012, 0.165], happy: ['head', 0, HEAD - 0.012, 0.165], smile: ['head', 0, HEAD - 0.105, 0.17], open: ['head', 0, HEAD - 0.108, 0.168], bL: ['head', 0.074, HEAD + 0.052, 0.17], bR: ['head', -0.074, HEAD + 0.052, 0.17],
  L0: ['hL', 0, 0, 0], L1: ['hL', 0, 0, 0], L2: ['hL', 0, 0, 0], L3: ['hL', 0, 0, 0], R0: ['hR', 0, 0, 0], R1: ['hR', 0, 0, 0], R2: ['hR', 0, 0, 0], R3: ['hR', 0, 0, 0], extra: ['hip', 0, 0, 0],
};
const NAMES = Object.keys(BONES), ID = Object.fromEntries(NAMES.map((n, i) => [n, i])), BIND = {};
for (const n of NAMES) { const [p, x, y, z] = BONES[n], q = p ? BIND[p] : [0, 0, 0]; BIND[n] = [q[0] + x, q[1] + y, q[2] + z]; }
export const HAND = { relax: 0, point: 1, pinch: 2, grip: 3 };

// 裁縫：每個零件指定跟著哪根骨頭走，或在兩三根骨頭之間漸變
export class Tailor {
  constructor(o = {}) { this.list = []; this.wide = o.wide ?? 1; }
  on(bone, f, weigh) {
    const b = new Builder(), [x, y, z] = BIND[bone]; b.at(x, y, z, 0, f); if (!b.parts.length) return this;
    for (const p of b.parts) p.setAttribute('ol', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count).fill(p.userData.ol), 1));
    const g = mergeGeometries(b.parts, false), P = g.attributes.position, n = P.count, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const w = weigh ? weigh(P.getX(i) - x, P.getY(i) - y, P.getZ(i) - z) : [[bone, 1]]; w.forEach(([k, v], j) => { si[i * 4 + j] = ID[k]; sw[i * 4 + j] = v; }); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); this.list.push(g); return this;
  }
  // 手臂與腿：一根圓管跨過關節；prof 是 [半徑, 離根部多遠]，由末端排到根部
  limb(a, b, len, prof, color, o = {}) { const k = o.soft ?? 0.05; return this.on(a, (B) => B.lathe(prof.map(([r, y]) => [r, -y]), color, 0, 0, 0, { seg: o.seg ?? 12, scale: o.scale }), (x, y) => { const t = clamp((-y - len + k) / (2 * k)); return [[a, 1 - t], [b, t]]; }); }
  // 身體：下半跟著骨盆，上半跟著胸口
  trunk(f) { return this.on('hip', f, (x, y) => { const t = ease((y + 0.02) / 0.16); return [['hip', 1 - t], ['chest', t]]; }); }
  // 裙襬與大衣下襬：越往下越跟著腿走
  skirt(f, k = 0.8, len = 0.3) { return this.on('hip', f, (x, y) => { const t = clamp(-y / len) * k, s = clamp(0.5 + x / 0.12); return [['hip', 1 - t], ['tL', t * s], ['tR', t * (1 - s)]]; }); }
  build() { const g = mergeGeometries(this.list, false); this.list.forEach((x) => x.dispose()); return g; }
}

// 遠遠看的時候用的簡化版：把靠得很近、同顏色、跟著同一根骨頭的點併成一個
function lite(g, C = 0.027) {
  const P = g.attributes.position, K = g.attributes.color, I = g.attributes.skinIndex, ix = g.index.array, n = P.count, ids = new Int32Array(n), map = new Map(), sum = [], first = []; for (let i = 0; i < n; i++) { const key = `${Math.round(P.getX(i) / C)},${Math.round(P.getY(i) / C)},${Math.round(P.getZ(i) / C)},${I.getX(i)},${K ? Math.round(K.getX(i) * 9) * 100 + Math.round(K.getY(i) * 9) * 10 + Math.round(K.getZ(i) * 9) : 0}`; let q = map.get(key); if (q == null) { q = first.length; map.set(key, q); first.push(i); sum.push([0, 0, 0, 0]); } ids[i] = q; const s = sum[q]; s[0] += P.getX(i); s[1] += P.getY(i); s[2] += P.getZ(i); s[3]++; }
  const out = new THREE.BufferGeometry(), m = first.length; for (const [k, a] of Object.entries(g.attributes)) { const w = a.itemSize, arr = new a.array.constructor(m * w); for (let q = 0; q < m; q++) for (let j = 0; j < w; j++) arr[q * w + j] = a.array[first[q] * w + j]; out.setAttribute(k, new THREE.BufferAttribute(arr, w, a.normalized)); } const p = out.attributes.position; for (let q = 0; q < m; q++) { const s = sum[q]; p.setXYZ(q, s[0] / s[3], s[1] / s[3], s[2] / s[3]); }
  const J = [], seen = new Set(); for (let i = 0; i < ix.length; i += 3) { const a = ids[ix[i]], b = ids[ix[i + 1]], c = ids[ix[i + 2]]; if (a === b || b === c || a === c) continue; const lo = Math.min(a, b, c), key = lo === a ? `${a},${b},${c}` : lo === b ? `${b},${c},${a}` : `${c},${a},${b}`; if (seen.has(key)) continue; seen.add(key); J.push(a, b, c); } out.setIndex(J); return out;
}
const DOWN = V(0, -1, 0), E = (x = 0, y = 0, z = 0, o = 'YXZ') => new THREE.Euler(x, y, z, o), ONE = V(1, 1, 1), sin = Math.sin, cos = Math.cos;
const tQ = new THREE.Quaternion(), tV = V(), tV2 = V();

export class Figure {
  constructor(id, geo, { scale = 1, sx = 0.14 } = {}) {
    this.id = id; this.s = scale; this.root = new THREE.Group(); this.bones = {}; const list = NAMES.map((n) => { const b = new THREE.Bone(); b.position.set(...BONES[n].slice(1)); this.bones[n] = b; return b; }); NAMES.forEach((n) => BONES[n][0] && this.bones[BONES[n][0]].add(this.bones[n]));
    const inv = NAMES.map((n) => new THREE.Matrix4().makeTranslation(...BIND[n].map((v) => -v))); this.sx = sx; this.bones.uL.position.x = sx; this.bones.uR.position.x = -sx;
    const sk = new THREE.Skeleton(list, inv); this.mesh = new THREE.SkinnedMesh(geo, skinToon); this.line = new THREE.SkinnedMesh(geo, skinInk); this.rig = new THREE.Group(); this.rig.scale.setScalar(scale); this.rig.add(this.bones.hip, this.mesh, this.line); this.root.add(this.rig);
    for (const m of [this.mesh, this.line]) { m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.raycast = () => {}; } this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    const hit = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.95, 3, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.72; hit.userData.person = id; this.rig.add(hit); this.hit = hit;
    this.keys = NAMES.slice(0, 15); this.goal = Object.fromEntries(this.keys.map((n) => [n, { p: V(...BONES[n].slice(1)), q: new THREE.Quaternion() }])); this.goal.uL.p.x = sx; this.goal.uR.p.x = -sx;
    this.m = new THREE.Matrix4(); this.n = new THREE.Matrix4(); this.face = { smile: 1, open: 0, happy: 0, brow: 0, tilt: 0 }; this.now = { ...this.face }; this.phase = (id.length * 1.7 + id.charCodeAt(0) * 0.37 + id.charCodeAt(1) * 0.11) % TAU; this.blink = 0; this.grip = { L: 0, R: 0 };
  }
  // 離多遠：超過 15 公尺換成簡化版
  lod(d) { const far = this.low ? d > 13 : d > 15; if (far === !!this.low) return; this.low = far; this.geo ??= [this.mesh.geometry]; if (far) this.geo[1] ??= lite(this.geo[0]); this.mesh.geometry = this.line.geometry = this.geo[far ? 1 : 0]; }
  // ---- 設定目標姿勢（公尺，角色座標）----
  body(y, { z = 0, x = 0, pitch = 0, yaw = 0, roll = 0, lean = 0, twist = 0, side = 0 } = {}) {
    const h = this.goal.hip, c = this.goal.chest; h.p.set(x / this.s, y / this.s, z / this.s); h.q.setFromEuler(E(pitch, yaw, roll)); c.q.setFromEuler(E(lean, twist, side));
    this.m.compose(h.p, h.q, ONE).multiply(this.n.compose(c.p, c.q, ONE)).invert();
  }
  look(x, y = 0, z = 0) { this.goal.head.q.setFromEuler(E(x, y, z)); }
  leg(k, a, knee, out = 0.04, foot) { const s = k === 'L' ? 1 : -1; this.goal[`t${k}`].q.setFromEuler(E(a, 0, s * out)); this.goal[`s${k}`].q.setFromEuler(E(knee)); this.goal[`a${k}`].q.setFromEuler(E(foot ?? -(a + knee), s * 0.12)); }
  legs(a, knee, out, foot) { this.leg('L', a, knee, out, foot); this.leg('R', a, knee, out, foot); }
  // 腳掌踩在指定位置（公尺，角色座標；y 是鞋底高度），膝蓋朝前
  foot(k, x, y, z, { out = 0.12, toe = 0, knee = 0 } = {}) {
    const s = k === 'L' ? 1 : -1, h = this.goal.hip, J = tV2.set(s * 0.068, -0.01, 0), T = tV.set(x, y, z).divideScalar(this.s); T.y += 0.085; T.sub(h.p).applyQuaternion(tQ.copy(h.q).invert()).sub(J); const L1 = THIGH, L2 = SHIN - 0.01, len = clamp(T.length(), 0.06, L1 + L2 - 0.002), dir = T.normalize().clone(), ca = clamp((L1 * L1 + len * len - L2 * L2) / (2 * L1 * len), -1, 1), pole = V(s * knee, 0, 1); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-5) pole.set(0, 1, 0); pole.normalize();
    const kn = dir.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(1 - ca * ca)), t = this.goal[`t${k}`].q.setFromUnitVectors(DOWN, kn), w = dir.multiplyScalar(len).addScaledVector(kn, -L1).normalize().applyQuaternion(tQ.copy(t).invert()), n = this.goal[`s${k}`].q.setFromUnitVectors(DOWN, w);
    this.goal[`a${k}`].q.copy(h.q).multiply(t).multiply(n).invert().multiply(tQ.setFromEuler(E(toe, s * out, 0)));
  }
  // 兩段式反向運動：讓手掌到達指定位置。wrist 是手腕再轉多少
  hand(k, x, y, z, { flare = 0.5, wrist, back = -0.5 } = {}) {
    const side = k === 'L' ? 1 : -1, S = tV2.set(side * this.sx, SHO, 0), T = tV.set(x, y, z).divideScalar(this.s).applyMatrix4(this.m), FL = FA + 0.045, d = T.sub(S), len = clamp(d.length(), 0.09, UA + FL - 0.003), dir = d.normalize().clone();
    const ca = clamp((UA * UA + len * len - FL * FL) / (2 * UA * len), -1, 1), pole = V(side * flare, -1, back); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const el = dir.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(1 - ca * ca)), u = this.goal[`u${k}`].q.setFromUnitVectors(DOWN, el), w = dir.multiplyScalar(len).addScaledVector(el, -UA).normalize().applyQuaternion(tQ.copy(u).invert()); this.goal[`f${k}`].q.setFromUnitVectors(DOWN, w);
    wrist ? this.goal[`h${k}`].q.setFromEuler(E(wrist[0], wrist[1] * side, wrist[2] * side, 'XYZ')) : this.goal[`h${k}`].q.identity();
  }
  // 讓手指朝向角色座標裡的某個方向（例如 🤌 要朝上）
  aim(k, dir, roll = 0) { const q = new THREE.Quaternion().multiplyQuaternions(this.goal.hip.q, this.goal.chest.q).multiply(this.goal[`u${k}`].q).multiply(this.goal[`f${k}`].q).invert(), d = V(...dir).normalize().applyQuaternion(q); this.goal[`h${k}`].q.setFromUnitVectors(DOWN, d).multiply(tQ.setFromAxisAngle(V(0, 1, 0), roll * (k === 'L' ? 1 : -1))); }
  fingers(k, name) { this.grip[k] = HAND[name] ?? 0; }
  settle(k, dt, t) {
    for (const n of this.keys) { const b = this.bones[n], g = this.goal[n]; b.quaternion.slerp(g.q, k); if (n === 'hip') b.position.lerp(g.p, k); }
    for (const s of 'LR') for (let i = 0; i < 4; i++) this.bones[s + i].scale.setScalar(i === this.grip[s] ? 1 : 0.0001);
    const f = this.now, q = Math.min(1, dt * 11); for (const n in f) f[n] += (this.face[n] - f[n]) * q; this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + ((sin(t * 7.3 + this.phase * 9) + 1) * 2.1); const shut = this.blink < 0 ? 0.1 : 1, h = f.happy > 0.5, B = this.bones;
    B.eyes.scale.set(1, h ? 0.0001 : shut * (f.sleep > 0.5 ? 0.08 : 1), h ? 0.0001 : 1); B.happy.scale.setScalar(h ? 1 : 0.0001); const o = f.open; B.open.scale.set(0.72 + o * 0.36, Math.max(0.0001, o), o > 0.06 ? 1 : 0.0001); B.smile.scale.setScalar(o > 0.12 ? 0.0001 : Math.max(0.55, f.smile));
    for (const [n, s] of [['bL', 1], ['bR', -1]]) { B[n].position.y = BONES[n][2] + f.brow * 0.02; B[n].rotation.z = s * f.tilt * 0.35; }
  }
  // 手掌現在的世界座標
  palm(k, out = V()) { return out.set(0, -0.05, 0.008).applyMatrix4(this.bones[`h${k}`].matrixWorld); }
  eye(out = V()) { return out.set(0, HEAD, 0).applyMatrix4(this.bones.head.matrixWorld); }
}
export { lerp, cos, PI, BIND };
