// 動作庫。BASE 決定身體怎麼站坐，ARM 決定一隻手在做什麼，兩者可以任意搭配。
// 手的位置用「身體單位」：x 往外、y 從髖關節算起（肩 0.33、嘴 0.485）、z 往前
import { ease, lerp, PI, TAU } from './kit.js';
import { HIP } from './figure.js';
import { SEAT, STOOL, TOP, BAR } from './plan.js';
const { sin, cos, abs, max, min, floor } = Math, hash = (a, b = 0) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); };
const U = (f, k, x, y, z, o) => f.hand(k, (k === 'L' ? x : -x) * f.s, f.hy + y * f.s, z * f.s, o);
const flat = (f, z = 0, w = 0.078) => { for (const [k, s] of [['L', 1], ['R', -1]]) f.foot(k, s * w * f.s, 0, z * f.s); };

export const BASE = {
  stand(f, c) { const w = sin(c.T * 0.42 + f.phase), b = sin(c.T * 1.7 + f.phase); f.hy = (HIP - 0.012) * f.s; f.body(f.hy + b * 0.003, { x: w * 0.014, roll: w * 0.02, side: -w * 0.03, lean: (c.o.lean ?? 0.02) + b * 0.008 + c.nod, twist: c.twist, yaw: c.twist * 0.2 }); flat(f); },
  sit(f, c) { const b = sin(c.T * 1.6 + f.phase), seat = c.o.seat ?? SEAT; f.hy = seat + 0.078 * f.s; f.body(f.hy, { z: -0.02, lean: (c.o.lean ?? 0.06) + b * 0.012 + c.nod, pitch: -0.06, twist: c.twist }); const low = f.hy - 0.44 * f.s, sw = low > 0.02 ? sin(c.T * 3 + f.phase) * 0.05 : 0; for (const [k, s] of [['L', 1], ['R', -1]]) f.foot(k, s * 0.085 * f.s, max(0, low), (0.3 + s * (0.02 + sw)) * f.s, { knee: 0.12 }); },
  stool(f, c) { const b = sin(c.T * 1.6 + f.phase); f.hy = STOOL + 0.078 * f.s; f.body(f.hy, { z: -0.02, lean: (c.o.lean ?? 0.08) + b * 0.012 + c.nod, pitch: -0.05, twist: c.twist }); for (const [k, s] of [['L', 1], ['R', -1]]) f.foot(k, s * 0.08 * f.s, 0.245, (0.17 + (s > 0 ? 0.03 : 0)) * f.s, { knee: 0.2 }); },
  walk(f, c) { const S = 0.33 * f.s * (c.run ? 1.35 : 1), p = (c.d / (2 * S)) * TAU, bob = abs(sin(p)) * (c.run ? 0.034 : 0.018); f.hy = (HIP - 0.02) * f.s; f.body(f.hy + bob, { roll: sin(p) * 0.045, side: -sin(p) * 0.04, yaw: sin(p) * 0.1, twist: -sin(p) * 0.2 + c.twist * 0.6, lean: (c.o.lean ?? 0.05) + (c.run ? 0.12 : 0) }); for (const [k, s] of [['L', 0], ['R', PI]]) { const a = p + s, sw = cos(a) > 0; f.foot(k, (k === 'L' ? 1 : -1) * 0.062 * f.s, sw ? cos(a) * 0.075 * f.s * (c.run ? 1.5 : 1) : 0, sin(a) * S * 0.5, { out: 0.08, toe: sw ? sin(-a) * 0.35 : max(0, -sin(a)) * 0.3 }); } f.step = sin(p); },
  // 蹲下來抱小孩
  kneel(f, c) { f.hy = 0.36 * f.s; f.body(f.hy, { lean: 0.16 + c.nod, twist: c.twist }); f.foot('L', 0.1 * f.s, 0, 0.17 * f.s); f.foot('R', -0.08 * f.s, 0.02, -0.2 * f.s, { toe: 0.9 }); },
  // 趴在桌上睡
  sleep(f, c) { const b = sin(c.T * 1.1); f.hy = (c.o.seat ?? SEAT) + 0.078 * f.s; f.body(f.hy, { z: -0.01, lean: 0.66 + b * 0.02, pitch: 0.05 }); const low = max(0, f.hy - 0.44 * f.s); for (const [k, s] of [['L', 1], ['R', -1]]) f.foot(k, s * 0.08 * f.s, low, 0.28 * f.s); },
  dance(f, c) { const p = c.t * PI * 1.35, st = c.o.lead ? 1 : -1; f.hy = (HIP - 0.02) * f.s; f.body(f.hy + abs(sin(p)) * 0.02, { x: sin(p) * 0.03 * st, roll: sin(p) * 0.05 * st, side: -sin(p) * 0.07 * st, lean: 0.03 }); for (const [k, s] of [['L', 0], ['R', PI]]) { const a = p * 1 + s + (c.o.lead ? 0 : PI); f.foot(k, (k === 'L' ? 1 : -1) * 0.075 * f.s, max(0, cos(a)) * 0.04, sin(a) * 0.06 * f.s, { toe: max(0, cos(a)) * 0.25 }); } },
};

const lift = (u, a, b, c, d) => ease((u - a) / (b - a)) * (1 - ease((u - c) / (d - c))); // 0 → 1 → 0
export const ARM = {
  rest(f, k, c) { const b = sin(c.T * 1.7 + f.phase); U(f, k, 0.205, -0.035 + b * 0.003, 0.035); },
  swing(f, k) { const s = (k === 'L' ? -1 : 1) * (f.step ?? 0); U(f, k, 0.2, -0.02 + abs(s) * 0.03, 0.03 + s * 0.14); },
  run(f, k) { const s = (k === 'L' ? -1 : 1) * (f.step ?? 0); U(f, k, 0.2, 0.12 + s * 0.08, 0.1 + s * 0.17); },
  lap(f, k) { U(f, k, 0.085, 0.075, 0.2); },
  table(f, k, c) { const t = max(0, sin(c.T * 2.1 + f.phase)) * 0.006; f.hand(k, (k === 'L' ? 0.12 : -0.12) * f.s, (c.o.top ?? TOP) + 0.035 + t, (c.o.far ?? 0.31) * f.s, { flare: 0.9 }); },
  bar(f, k) { f.hand(k, (k === 'L' ? 0.15 : -0.15) * f.s, BAR.top + 0.035 - (f.root.position.y || 0), 0.34 * f.s, { flare: 1.1 }); },
  hold(f, k, c) { f.fingers(k, 'grip'); U(f, k, 0.11, 0.17 + sin(c.T * 1.3 + f.phase) * 0.006, 0.25); },
  sip(f, k, c) { const P = c.o.every ?? 8, u = ((c.T + f.phase * 2.3) % P) / P, q = c.talk ? 0 : lift(u, 0.52, 0.64, 0.8, 0.93); f.fingers(k, 'grip'); U(f, k, lerp(0.12, 0.012, q), lerp(0.16, 0.42, q), lerp(0.25, 0.245, q)); f.tip = q * 0.62; f.up += q * 0.16; if (q > 0.6) c.shut = true; },
  // 兩手捧著
  warm(f, k, c) { const u = ((c.T + f.phase) % 9) / 9, q = c.talk ? 0 : lift(u, 0.5, 0.62, 0.8, 0.94); f.fingers(k, 'relax'); U(f, k, 0.05, lerp(0.19, 0.41, q), lerp(0.24, 0.235, q), { flare: 0.8 }); f.tip = q * 0.5; f.up += q * 0.14; if (q > 0.5) c.shut = true; },
  eat(f, k, c) { const u = (c.T % 4.2) / 4.2, q = c.talk ? 0 : lift(u, 0.2, 0.36, 0.6, 0.8); f.fingers(k, 'grip'); U(f, k, lerp(0.07, 0.02, q), lerp(0.2, 0.4, q), lerp(0.24, 0.24, q)); if (u > 0.5 && u < 0.95) c.chew = true; },
  // 🤌 義大利人的招牌手勢：手指捏在一起朝上，上下晃
  pinch(f, k, c) { f.fingers(k, 'pinch'); U(f, k, 0.12, 0.27 + sin(c.T * 10.5) * 0.034, 0.27, { flare: 0.9 }); f.aim(k, [k === 'L' ? -0.12 : 0.12, 1, 0.22]); },
  open(f, k, c) { U(f, k, 0.25, 0.2 + sin(c.T * 4 + f.phase) * 0.02, 0.24, { flare: 0.7 }); f.aim(k, [k === 'L' ? 0.5 : -0.5, 0.12, 1], 1.2); },
  shrug(f, k, c) { U(f, k, 0.27, 0.22 + sin(c.T * 3) * 0.01, 0.16, { flare: 1 }); f.aim(k, [k === 'L' ? 0.8 : -0.8, 0.4, 0.5], 1.4); },
  wave(f, k, c) { const w = sin(c.T * 9) * 0.05; U(f, k, 0.25 + w, 0.5, 0.12, { flare: 1 }); f.aim(k, [(k === 'L' ? 1 : -1) * (0.1 + w * 5), 1, 0.05]); },
  hip(f, k) { U(f, k, 0.168, 0.045, 0.03, { flare: 1.6, back: -0.9 }); },
  chin(f, k) { f.fingers(k, 'grip'); U(f, k, 0.03, 0.36, 0.2, { flare: 0.3 }); },
  heart(f, k, c) { U(f, k, -0.03, 0.24 + sin(c.T * 2) * 0.004, 0.17, { flare: 1 }); },
  clap(f, k, c) { const q = abs(sin(c.T * 7.5)); U(f, k, 0.02 + q * 0.06, 0.26, 0.27, { flare: 1.1 }); f.aim(k, [0, 0.8, 0.6]); },
  cheer(f, k, c) { U(f, k, 0.24, 0.56 + sin(c.T * 8) * 0.03, 0.08); f.aim(k, [k === 'L' ? 0.3 : -0.3, 1, 0]); },
  // 看錶
  watch(f, k, c) { const q = sin(c.T * 2) * 0.004; if (k === 'L') U(f, k, -0.01, 0.27 + q, 0.26, { flare: 1.4 }); else U(f, k, 0.02, 0.23 + q, 0.21, { flare: 1.2 }); f.up -= 0.14; },
  bag(f, k) { f.fingers(k, 'grip'); U(f, k, 0.21, -0.03, 0.02 + (f.step ?? 0) * 0.02); },
  shoulder(f, k) { f.fingers(k, 'grip'); U(f, k, 0.1, 0.27, 0.14, { flare: 1 }); },
  tuck(f, k) { f.fingers(k, 'grip'); U(f, k, 0.225, 0.02, 0.05 + (f.step ?? 0) * 0.02, { flare: 1 }); },
  read(f, k, c) { f.fingers(k, 'grip'); U(f, k, 0.185, 0.17 + sin(c.T * 0.9) * 0.004, 0.29, { flare: 1.2 }); f.up -= 0.1; },
  carry(f, k) { f.fingers(k, 'grip'); U(f, k, 0.2, 0.13, 0.27, { flare: 1 }); },
  hug(f, k, c) { const p = sin(c.T * 7) * 0.016 * (k === 'L' ? 1 : 0); U(f, k, 0.1, 0.24 + (k === 'L' ? 0.07 : 0), 0.33 + p, { flare: 1.5 }); },
  // 指著某個地方
  point(f, k, c) { const [x, y, z] = c.world(...(c.o.p ?? [0, 1, 0])), S = (k === 'L' ? 1 : -1) * 0.14 * f.s, sy = f.hy + 0.33 * f.s, d = Math.hypot(x - S, y - sy, z) || 1, q = 0.36 * f.s + sin(c.T * 5) * 0.012; f.fingers(k, 'point'); f.hand(k, S + ((x - S) / d) * q, sy + ((y - sy) / d) * q, (z / d) * q); f.aim(k, [x - S, y - sy, z]); },
  // 伸手去拿或放
  reach(f, k, c) { const [x, y, z] = c.world(...(c.o.p ?? [0, 1, 0])); f.fingers(k, 'grip'); f.hand(k, x, y + 0.03, z, { flare: 0.7 }); },
  // 兩手輪流拉繩子
  tira(f, k, c) { const [x, y, z] = c.world(...(c.o.p ?? [0, 1, 0])), s = sin(c.T * 4.2 + (k === 'L' ? 0 : PI)); f.fingers(k, 'grip'); f.hand(k, x + (k === 'L' ? 0.015 : -0.015), y + s * 0.11, z, { flare: 0.9 }); },
  pat(f, k, c) { const [x, y, z] = c.world(...(c.o.p ?? [0, 1, 0])); f.hand(k, x, y + 0.02 + abs(sin(c.T * 3.2)) * 0.025, z, { flare: 0.8 }); },
  type(f, k, c) { const p = max(0, sin(c.T * 6.5 + (k === 'L' ? 0 : 2))) * 0.03, [x, y, z] = c.world(-2.16, BAR.top + 0.2 + p, -1.78 + (k === 'L' ? -0.08 : 0.08)); f.fingers(k, 'point'); f.hand(k, x, y, z); },
  polish(f, k, c) { const a = c.T * 5.2; if (k === 'L') { f.fingers(k, 'grip'); U(f, k, 0.05, 0.19, 0.25, { flare: 0.8 }); } else U(f, k, -0.005 + cos(a) * 0.02, 0.225 + sin(a) * 0.018, 0.275, { flare: 1 }); f.up -= 0.08; },
  wipe(f, k, c) { const a = c.T * 2.6; f.hand(k, ((k === 'L' ? 0.1 : -0.1) + cos(a) * 0.09) * f.s, BAR.top + 0.03 - f.root.position.y, (0.34 + sin(a) * 0.05) * f.s, { flare: 0.9 }); },
  knead(f, k, c) { const a = c.T * 3 + (k === 'L' ? 0 : PI); U(f, k, 0.08, 0.13 + sin(a) * 0.03, 0.28 + cos(a) * 0.04); f.up -= 0.1; },
  write(f, k, c) { const a = c.T, on = sin(a * 0.8) > -0.5; f.fingers(k, 'grip'); f.hand(k, (-0.05 + (on ? ((a * 0.05) % 0.09) : 0.02)) * f.s + (on ? sin(a * 13) * 0.005 : 0), TOP + 0.055 + (on ? 0 : 0.03), 0.31 * f.s, { flare: 0.8 }); f.up -= 0.16; },
  cards(f, k, c) { const P = 7, u = ((c.T + f.phase) % P) / P, q = lift(u, 0.6, 0.68, 0.76, 0.86); f.fingers(k, 'grip'); if (k === 'L') U(f, k, 0.07, 0.21, 0.25, { flare: 1 }); else q > 0.02 ? f.hand(k, lerp(-0.1, -0.02, q) * f.s, lerp(f.hy + 0.2 * f.s, TOP + 0.05, q), lerp(0.26, 0.35, q) * f.s) : U(f, k, 0.09, 0.2, 0.25); f.up -= 0.06; },
  lever(f, k, c) { const [x, y, z] = c.world(c.knob.x, c.knob.y, c.knob.z); f.fingers(k, 'grip'); f.hand(k, x, y, z, { flare: 0.6 }); },
  saucer(f, k, c) { const [x, y, z] = c.world(c.spout.x, c.spout.y - 0.2, c.spout.z); f.fingers(k, 'grip'); f.hand(k, x, y, z, { flare: 0.6 }); },
  folded(f, k) { U(f, k, k === 'L' ? -0.03 : -0.05, k === 'L' ? 0.17 : 0.2, 0.17, { flare: 1.5 }); },
  pillow(f, k, c) { f.hand(k, (k === 'L' ? 0.05 : -0.05) * f.s, TOP + 0.03, 0.36 * f.s, { flare: 1.6 }); },
  // 跳舞的手：一邊牽著，一邊搭在對方身上
  lead(f, k) { if (k === 'L') U(f, k, 0.27, 0.3, 0.17); else U(f, k, 0.06, 0.13, 0.33, { flare: 1.2 }); },
  follow(f, k) { if (k === 'R') U(f, k, 0.27, 0.33, 0.17); else U(f, k, 0.1, 0.33, 0.3, { flare: 1.3 }); },
  steer(f, k) { f.fingers(k, 'grip'); f.hand(k, (k === 'L' ? 0.28 : -0.28), 1.04, 0.42, { flare: 1 }); },
  // 聊天：輪流比手勢，沒輪到自己就放鬆
  chat(f, k, c) { const n = floor((c.T + f.phase * 5) / 2.6), r = hash(n, f.phase * 10 + (k === 'L' ? 3 : 0)); if (c.talk ? r < 0.62 : r < 0.14) ARM.pinch(f, k, c); else if (c.talk || r < 0.3) ARM.open(f, k, c); else if (r > 0.9 && k === 'R') ARM.chin(f, k, c); else (c.base === 'sit' ? ARM.table : ARM.rest)(f, k, c); },
};
// 表情
export const MOOD = { smile: { smile: 1, happy: 0, brow: 0.15, tilt: 0 }, happy: { smile: 1.25, happy: 1, brow: 0.7, tilt: 0 }, laugh: { smile: 1.2, happy: 1, brow: 0.9, tilt: 0 }, calm: { smile: 0.8, happy: 0, brow: 0, tilt: -0.15 }, worry: { smile: 0.6, happy: 0, brow: 0.5, tilt: -0.9 }, wow: { smile: 0.8, happy: 0, brow: 1.1, tilt: 0 }, tease: { smile: 1.1, happy: 0, brow: 0.2, tilt: 0.6 }, sleep: { smile: 0.8, happy: 0, brow: -0.2, tilt: -0.2, sleep: 1 } };
