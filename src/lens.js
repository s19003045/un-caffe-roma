// 店裡的鏡頭：不穿進櫃子、不貼在人頭或吊燈上；看人的時候，找一個看得清楚的角度
import { V, clamp, ease, lerp } from './kit.js';
import { BAR, CASSA, MACHINE, TABLES, TOP } from './plan.js';

// 會擋視線的東西：[x0, x1, y0, y1, z0, z1]
const CASE = [-2.42, -1.62, 0, 1.42, BAR.caseZ0 - 0.04, BAR.z0 + 0.02], COUNTER = [BAR.x0 - 0.05, BAR.x1 + 0.05, 0, BAR.top + 0.02, BAR.z0, BAR.z1 + 0.05], TILL = [CASSA.x - 0.22, CASSA.x + 0.22, BAR.top, 1.42, CASSA.z - 0.26, CASSA.z + 0.26];
const top = ([x, z], r) => [x - r, x + r, TOP - 0.05, TOP + 0.02, z - r, z + r], BOX = [CASE, COUNTER, TILL, [MACHINE.x - 0.4, MACHINE.x + 0.4, 0.9, 1.95, MACHINE.z - 0.45, MACHINE.z + 0.45], top(TABLES.prof, 0.36), top(TABLES.amiche, 0.36), top(TABLES.amici, 0.34)];
export const LAMP = [[-1.95, 2.72, 1.5], [-1.95, 2.72, -1.0], [2.3, 2.75, -1.4], [3.1, 2.75, 1.75]].map((p) => V(...p)), FLOWER = [V(TABLES.prof[0] + 0.05, TOP + 0.2, TABLES.prof[1] + 0.2), V(TABLES.amiche[0], TOP + 0.2, TABLES.amiche[1])];

const inBox = (a, b, [x0, x1, y0, y1, z0, z1]) => { let s = 0, e = 1; for (const [p, q, lo, hi] of [[a.x, b.x, x0, x1], [a.y, b.y, y0, y1], [a.z, b.z, z0, z1]]) { const d = q - p; if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; } const u = (lo - p) / d, v = (hi - p) / d; s = Math.max(s, Math.min(u, v)); e = Math.min(e, Math.max(u, v)); if (s > e) return false; } return true; };
const t1 = V(), t2 = V(), inBall = (a, b, c, r, dy = 0) => { t1.copy(b).sub(a); t2.copy(c).sub(a); t2.y += dy; const k = clamp(t2.dot(t1) / t1.lengthSq()); return t2.addScaledVector(t1, -k).lengthSq() < r * r; };
// 從 a 看 h（頭）和胸口，被擋住多少（擋到臉比擋到胸口嚴重）；others 是其他人的頭
const q = V(); export function blocked(a, h, others, low = 0.34) { let n = 0; for (const [dy, w] of [[0, 1], [-low, 0.3]]) { q.copy(h).y += dy; for (const b of BOX) if (inBox(a, q, b)) n += w; for (const c of LAMP) if (inBall(a, q, c, 0.26)) n += w; for (const c of FLOWER) if (inBall(a, q, c, 0.2)) n += w; for (const o of others) if (inBall(a, q, o, 0.38) || inBall(a, q, o, 0.25, -0.5) || inBall(a, q, o, 0.25, -0.9)) n += w; } return n; }

// 櫃子和吧台附近，鏡頭至少要多高
const HIGH = [CASE, COUNTER, TILL]; export const floorAt = (x, z) => { let y = 0.55; for (const [x0, x1, , t, z0, z1] of HIGH) y = Math.max(y, lerp(t + 0.28, 0.55, ease((Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) - 0.12) / 0.7))); return y; };
const push = (p, c, r) => { t1.copy(p).sub(c); const d = t1.length(); if (d < r && d > 1e-4) p.addScaledVector(t1, (r - d) / d); };
export function keepOut(p, heads) { for (const c of LAMP) push(p, c, 1.0); for (const h of heads) push(p, h, 0.8); p.set(clamp(p.x, -4, 4.85), clamp(p.y, floorAt(p.x, p.z), 2.45), clamp(p.z, -5.42, 3.95)); }

// h 要看的點、yaw 那個人面朝哪、from 鏡頭現在在哪、far 最遠退到哪
export function best({ h, yaw, from, others, far, low }) {
  const now = Math.atan2(from.x - h.x, from.z - h.z), off = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); let out = null;
  for (let i = -8; i <= 8; i++) for (const D of [far, far - 0.25, far - 0.5]) for (const up of [0.08, 0.3, 0.55]) {
    const a = yaw + i * 0.26, r = Math.sqrt(D * D - up * up), p = V(h.x + Math.sin(a) * r, h.y + up, h.z + Math.cos(a) * r); if (p.x < -4 || p.x > 4.8 || p.z < -5.3 || p.z > 3.9 || p.y > 2.4) continue;
    const n = blocked(p, h, others, low), near = others.reduce((s, o) => s + Math.max(0, 0.8 - o.distanceTo(p)), 0) + Math.max(0, floorAt(p.x, p.z) - p.y), score = n * 10 + near * 8 + Math.abs(i) * 0.24 + off(a - now) * 0.16 + (far - D) * 0.9 + up * 3.2; if (!out || score < out.score) out = { p, score, n };
  }
  return out ?? { p: from.clone(), score: 99, n: 9 };
}
// 飛過去的路上會穿過櫃子的話，先繞到上面
export const over = (a, b) => (inBox(a, b, CASE) || inBox(a, b, COUNTER) || inBox(a, b, TILL) ? [V((a.x + b.x) / 2, Math.max(a.y, b.y, 1.95), (a.z + b.z) / 2)] : []);
// 平常看店的時候，有人的頭湊到鏡頭前面，就往旁邊讓一讓；人走了再回來
export function stand(home, t, others, fov, aspect, now) {
  const T = Math.tan((fov * Math.PI) / 360), lim = Math.atan(T * Math.max(1, aspect)), dir = V(), v = V(), p = V(); let out = home.clone(), low = Infinity;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (const up of [0, 0.35]) {
    p.set(home.x + i * 0.4, home.y + up, home.z + j * 0.4); if (p.x < -4 || p.x > 4.85 || p.z < -5.42 || p.z > 3.95 || p.y < floorAt(p.x, p.z)) continue; dir.copy(t).sub(p).normalize(); let s = p.distanceTo(home) * 0.22 + p.distanceTo(now) * 0.06;
    for (const o of others) { v.copy(o).sub(p); const d = v.length(), a = Math.atan(0.42 / d); if (dir.angleTo(v) < lim + a) s += Math.max(0, 0.42 / d / T - 0.38) * 3; if (d < 0.8) s += 1; } if (s < low - 1e-6) { low = s; out = p.clone(); }
  }
  return out;
}
