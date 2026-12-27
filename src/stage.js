// 舞台：照著時間軸決定每個人在哪裡、做什麼、手上拿什麼、正在說哪句話
import * as THREE from 'three';
import { V, clamp, ease, lerp, PI, TAU } from './kit.js';
import { BASE, ARM, MOOD } from './acts.js';
import { groundAt } from './plan.js';

const ang = (a) => ((((a + PI) % TAU) + TAU) % TAU) - PI;
// 手上沒事的姿勢：可以轉身、可以揮手
const BUSY = new Set(['lever', 'tira', 'wipe', 'reach', 'point', 'pat', 'type', 'knead', 'hug', 'write', 'pillow', 'knob', 'lead', 'push']); export const FREE = new Set([undefined, 'rest', 'lap', 'table', 'chat', 'hip', 'chin', 'swing', 'bar', 'fold', 'folded', 'open']);
ARM.towel = (f, k, c) => { f.fingers(k, 'grip'); f.hand(k, (k === 'L' ? 0.05 : -0.05) * f.s, f.hy + 0.23 * f.s, 0.235 * f.s, { flare: 0.6 }); };

// 先把走路算成一段一段的路，任何時間都能直接問「這時候人在哪」
export function compile(track, len) {
  let x = 0, z = 0, yaw = 0; const out = track.map(([t, base, o], i) => {
    const s = { t, base, o, t1: track[i + 1]?.[0] ?? len }; if (base === 'go') { const P = [o.from ?? [x, z], ...o.via].map((p) => [p[0], p[1]]), D = [0]; for (let j = 1; j < P.length; j++) D.push(D[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1])); s.P = P; s.D = D; s.L = D.at(-1); s.v = o.v ?? 0.9; s.arrive = t + s.L / s.v; [x, z] = P.at(-1); const q = P.at(-2) ?? P[0]; yaw = o.yaw ?? Math.atan2(x - q[0], z - q[1]); } else if (o.at) [x, z, yaw = yaw] = o.at; s.x = x; s.z = z; s.yaw = yaw; return s; }); return out;
}
export function whereAt(segs, t) {
  let i = segs.length - 1; while (i > 0 && segs[i].t > t) i--; const s = segs[i], r = { s, i, x: s.x, z: s.z, yaw: s.yaw, d: 0, moving: false, off: s.base === 'off' };
  if (s.base === 'go') { const d = (t - s.t) * s.v; if (d < s.L) { let j = 1; while (j < s.D.length - 1 && s.D[j] < d) j++; const a = s.P[j - 1], b = s.P[j], k = (d - s.D[j - 1]) / (s.D[j] - s.D[j - 1] || 1); r.x = lerp(a[0], b[0], k); r.z = lerp(a[1], b[1], k); r.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); r.d = d; r.moving = true; } }
  if (s.base === 'dance') { const { c, r: R, a, w } = s.o, q = (t - s.t) * w, g = q + a - PI / 2; r.x = c[0] + Math.sin(g) * R; r.z = c[1] + Math.cos(g) * R; r.yaw = g + PI; } return r;
}
export const talkLen = (l) => l[4]?.d ?? Math.max(2.1, 1.1 + l[2].length * 0.075);

export class Stage {
  constructor(scene, reg, figures, props, crowd = false) { this.crowd = crowd; this.gaze = new Set(); this.scene = scene; this.reg = reg; this.fig = figures; this.props = props; this.t = 0; this.talk = []; this.force = {}; this.quiet = false; this.a = new Map(); this.frustum = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.ball = new THREE.Sphere(V(), 1.1); this.knob = V(); this.held = new Map(); for (const n in figures) scene.add(figures[n].root); for (const n in props) { props[n].visible = false; scene.add(props[n]); } }
  load(show) { this.show = show; this.track = Object.fromEntries(Object.entries(show.cast).map(([n, l]) => [n, compile(l, show.len)])); this.snap = true; for (const n in this.fig) if (!this.track[n]) this.fig[n].root.visible = false; for (const n in this.props) this.props[n].visible = false; this.items = Object.entries(show.items).map(([n, [kind, tr]]) => ({ n, kind, tr, m: this.props[`${n}`], p: V(), from: V(), mix: 1, last: -1 })); }
  seek(t) { this.t = ((t % this.show.len) + this.show.len) % this.show.len; this.snap = true; }
  // 走路的人遇到你，會往旁邊讓一步（me：你站的地方，open：那裡能不能走）
  pass(f, w, dt) {
    const M = this.me, sx = Math.sin(w.yaw), cz = Math.cos(w.yaw), dx = w.x - M.x, dz = w.z - M.z, far = Math.abs(dx * sx + dz * cz), lat = dx * cz - dz * sx; let want = 0; if (w.moving && far < 2.4 && Math.abs(lat) < 1.05) { const go = (s) => 1.05 - s * lat, ok = (s, k) => M.open(w.x + cz * s * go(s) * k, w.z - sx * s * go(s) * k); if (!f.side) { const s = lat >= 0 ? 1 : -1; f.side = ok(s, 1) || !ok(-s, 1) ? s : -s; } const k = [1, 0.7, 0.4].find((q) => ok(f.side, q)) ?? 0; want = f.side * go(f.side) * k * (1 - ease((far - 0.7) / 1.7)); } else f.side = 0;
    f.dodge = (f.dodge ?? 0) + (want - (f.dodge ?? 0)) * (1 - Math.exp(-dt * 5)); if (Math.abs(f.dodge) > 0.004) { w.x += cz * f.dodge; w.z -= sx * f.dodge; }
  }
  sceneAt(t = this.t) { let n = ''; for (const [s, name] of this.show.scenes) if (t >= s) n = name; return n; }
  head(n, out = V()) { const f = this.fig[n]; return f.eye(out); }
  update(dt, now, camera) {
    if (!this.show) return; this.t += dt; if (this.t >= this.show.len) this.t -= this.show.len; const t = this.t, snap = this.snap; this.snap = false; const more = this.me ? 1.8 : 0; /* 走動時留久一點，來得及轉頭看；m 是嘴巴動到哪裡 */ this.talk = this.quiet ? [] : this.show.lines.filter((l, i, L) => t >= l[0] && t < l[0] + talkLen(l) + more && (t < l[0] + talkLen(l) || !L.some((q, j) => j > i && t >= q[0] && (q[1] === l[1] || j > i + 1)))).map((l) => ({ who: l[1], it: l[2], zh: l[3], o: l[4] ?? {}, k: (t - l[0]) / (talkLen(l) + more), m: (t - l[0]) / talkLen(l), id: l[0] })); if (this.say) this.talk = [...this.talk.filter((l) => l.who !== this.say.who), this.say];
    this.reg.knob.getWorldPosition(this.knob); camera.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let lever = null;
    for (const n in this.track) {
      const f = this.fig[n], w = whereAt(this.track[n], t), ov = this.force[n], line = this.talk.find((l) => l.who === n); f.on = !w.off || !!ov; if (!f.on) { f.root.visible = false; f.fresh = true; continue; }
      const s = ov ?? w.s, o = s.o, P = f.root.position; if (ov) { w.x = o.at[0]; w.z = o.at[1]; w.yaw = o.at[2]; w.moving = ov.base === 'walk'; w.d = ov.d ?? 0; } if (!ov && !w.moving && s.base === 'stand' && this.gaze.has(n) && !BUSY.has(s.o.R) && !BUSY.has(s.o.L)) w.yaw += clamp(ang(Math.atan2(camera.position.x - w.x, camera.position.z - w.z) - w.yaw), -1.5, 1.5); if (this.me) this.pass(f, w, dt); const first = snap || f.fresh || Math.hypot(P.x - w.x, P.z - w.z) > 1.5; f.fresh = false; const gy = groundAt(w.x, w.z) + (o.y ?? 0), h = f.root.rotation;
      if (first) { P.set(w.x, gy, w.z); h.y = w.yaw; } else { const q = 1 - Math.exp(-dt * (w.moving ? 26 : 7)); P.x += (w.x - P.x) * q; P.z += (w.z - P.z) * q; P.y += (gy - P.y) * (1 - Math.exp(-dt * 10)); h.y += ang(w.yaw - h.y) * (1 - Math.exp(-dt * 7)); }
      f.root.updateMatrixWorld(); this.ball.center.set(P.x, P.y + 0.75, P.z); f.near = camera.position.distanceTo(this.ball.center); f.root.visible = this.frustum.intersectsSphere(this.ball) && !(this.clip && Math.hypot(camera.position.x - P.x, camera.position.z - P.z) < this.clip) && (!this.seen || this.seen(this.ball)); if (f.root.visible) f.lod(f.near); f.line.visible = f.near < 20; f.mesh.castShadow = f.near < 24; if (!f.root.visible && !first && (this.crowd || f.near > 20)) continue;
      // ---- 這一刻的姿勢 ----
      const base = w.moving ? 'walk' : s.base === 'go' ? 'stand' : s.base, inv = this.m.copy(f.root.matrixWorld).invert(), c = { T: now, t: t - (w.s.t ?? 0), o, base, d: w.d, run: o.run, talk: !!line, knob: this.knob, spout: this.reg.spout, nod: line ? Math.sin(now * 5.2) * 0.022 : 0, twist: 0, world: (x, y, z) => V(x, y, z).applyMatrix4(inv).toArray() };
      const mood = line?.o.mood ?? o.mood ?? 'smile', m = MOOD[mood] ?? MOOD.smile, tgt = o.look; let ly = 0, lp = 0; f.up = 0; f.tip = 0; f.grip.L = f.grip.R = 0;
      let L = null; if (typeof tgt === 'string') { const g = this.fig[tgt]; if (g?.on !== false && g?.root.visible !== undefined && this.track[tgt] && !whereAt(this.track[tgt], t).off) L = g.eye(); } else if (tgt) L = V(...tgt); if (o.cam || (this.gaze.has(n) && s.base !== 'sleep')) L = camera.position;
      if (L) { const q = L.clone().applyMatrix4(inv), ey = (f.hy ?? 0.64) + 0.59 * f.s; ly = clamp(Math.atan2(q.x, q.z), -1.35, 1.35); lp = clamp(-Math.atan2(q.y - ey, Math.hypot(q.x, q.z)), -0.6, 0.75); } c.twist = ly * 0.3; if (mood === 'laugh') { c.nod += Math.sin(now * 14) * 0.028 - 0.05; }
      (BASE[base] ?? BASE.stand)(f, c); const swing = w.moving ? (o.run ? 'run' : 'swing') : base === 'sit' || base === 'stool' ? 'lap' : 'rest'; for (const k of 'RL') { let a = o[k] ?? swing; if ((a === 'swing' || a === 'run') && !w.moving) a = 'rest'; if (line?.o.g && k === 'R' && (a !== 'carry' && a !== 'hug')) a = line.o.g; if (line?.o.g === 'shrug') a = 'shrug'; (ARM[a] ?? ARM.rest)(f, k, c); }
      const calm = base === 'sleep' ? 0 : 1; f.look(clamp(lp - f.up * 1.0 + c.nod * 1.4 + Math.sin(now * 0.7 + f.phase) * 0.02 * calm + (base === 'sleep' ? 0.12 : 0) - (s.o.lean ?? 0) * 0.5, -0.6, 0.8), clamp(ly * 0.72, -0.98, 0.98) + Math.sin(now * 0.43 + f.phase * 2) * 0.05 * calm + (base === 'sleep' ? 0.5 : 0), Math.sin(now * 0.5 + f.phase) * 0.03 + (line ? Math.sin(now * 2.6) * 0.04 : 0) + (mood === 'laugh' ? Math.sin(now * 14) * 0.02 : 0) + (base === 'sleep' ? 0.25 : 0));
      Object.assign(f.face, { sleep: 0 }, m); f.face.open = line && (line.m ?? line.k) < 0.9 ? 0.25 + 0.6 * Math.abs(Math.sin(now * 9.5) * Math.sin(now * 4.1 + 1)) : c.chew ? 0.25 * Math.abs(Math.sin(now * 8)) : mood === 'laugh' ? 0.75 : mood === 'wow' ? 0.32 : 0; if (c.shut) { f.face.open = 0; f.face.smile = 0.55; }
      f.settle(first ? 1 : 1 - Math.exp(-dt * (w.moving ? 18 : 9)), dt, now); if (f.root.visible) f.root.updateMatrixWorld(true); else f.bones.hip.updateMatrixWorld(true); if (o.R === 'lever' && !w.moving) lever = true;
    }
    if (this.crowd) return;
    // ---- 拉霸：壓下去，慢慢回來 ----
    const u = (now % 9) / 9, down = lever ? ease((u - 0.3) / 0.12) * (1 - ease((u - 0.5) / 0.42)) : 0, G = this.pull ?? down; const r = this.reg.lever.rotation; r.x += (0.35 + G * 1.05 - r.x) * Math.min(1, dt * 9 + (snap ? 1 : 0)); this.down = G;
    // ---- 道具 ----
    for (const it of this.items) { let i = it.tr.length - 1; while (i > 0 && it.tr[i][0] > t) i--; const [, how, who] = it.tr[i], m = it.m, f = this.fig[who]; if (how === 'off' || (typeof who === 'string' && !f.on)) { m.visible = false; it.last = i; continue; } if (it.last !== i) { it.mix = it.last < 0 || !m.visible || snap ? 1 : 0; it.from.copy(m.position); it.last = i; } it.mix = Math.min(1, it.mix + dt * 4); m.visible = true; const u2 = m.userData, H = u2.hold ?? [0, 0, 0];
      if (how === 'put') { it.p.set(...who); m.rotation.set(0, u2.yaw ?? 0, 0); } else if (how === 'naso') { it.p.set(0.01, HEADN, 0.235).applyMatrix4(f.bones.head.matrixWorld); f.bones.head.getWorldQuaternion(m.quaternion); } else if (how === 'two') { f.palm('L', it.p).add(f.palm('R')).multiplyScalar(0.5); m.rotation.set(u2.tiltK ? -f.tip : 0, f.root.rotation.y, 0, 'YXZ'); it.p.add(V(...H).applyEuler(new THREE.Euler(0, f.root.rotation.y, 0))); } else { f.palm(how, it.p); if (u2.hand) { f.bones[`h${how}`].getWorldQuaternion(m.quaternion); it.p.add(V(H[0] * (how === 'L' ? 1 : -1), H[1], H[2]).applyQuaternion(m.quaternion)); } else { m.rotation.set(-f.tip, f.root.rotation.y, 0, 'YXZ'); it.p.add(V(H[0] * (how === 'L' ? -1 : 1), H[1], H[2]).applyEuler(m.rotation)); } }
      it.mix < 1 ? m.position.lerpVectors(it.from, it.p, ease(it.mix)) : m.position.copy(it.p); if (typeof who === 'string') m.visible = f.root.visible; }
  }
}
const HEADN = 0.185 - 0.05;
