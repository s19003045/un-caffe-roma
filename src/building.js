// 羅馬老房子：灰泥牆、石框窗、百葉窗、簷線、屋瓦、煙囪、屋頂花園。detail 2 近景、1 中景、0 遠景
import { Builder, rnd, pick, PI, clamp } from './kit.js';

// 從一塊實心的牆裡挖出房間：rooms 是 [x0, x1, y0, y1, z0, z1]，只留下看得到的面；colore 決定每一面的顏色
export function scava(b, [x0, x1, y0, y1, z0, z1], rooms, colore) {
  const cut = (a, z, i) => [...new Set([a, z, ...rooms.flatMap((r) => [r[i], r[i + 1]]).filter((v) => v > a && v < z)])].sort((p, q) => p - q), A = [cut(x0, x1, 0), cut(y0, y1, 2), cut(z0, z1, 4)], mid = (a, i) => (A[a][i] + A[a][i + 1]) / 2;
  const full = (I) => { if (I.some((i, a) => i < 0 || i >= A[a].length - 1)) return false; const [x, y, z] = I.map((i, a) => mid(a, i)); return !rooms.some((r) => x > r[0] && x < r[1] && y > r[2] && y < r[3] && z > r[4] && z < r[5]); };
  for (let i = 0; i < A[0].length - 1; i++) for (let j = 0; j < A[1].length - 1; j++) for (let k = 0; k < A[2].length - 1; k++) { const I = [i, j, k]; if (!full(I)) continue; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const J = I.slice(); J[a] += s; if (full(J) || (a === 1 && s < 0 && j === 0)) continue; const u = (a + 1) % 3, v = (a + 2) % 3, at = A[a][I[a] + (s > 0 ? 1 : 0)], P = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([m, n]) => { const p = []; p[a] = at; p[u] = A[u][I[u] + m]; p[v] = A[v][I[v] + n]; return p; }); if (s < 0) P.reverse(); const n = [0, 0, 0]; n[a] = s; const c = I.map((q, e) => mid(e, q)); c[a] = at; b.quad(...P, colore(n, c)); } }
}
export const PLASTER = ['#e0ae7c', '#d99c74', '#e6c08e', '#cf8f70', '#e3c39a', '#c9826a', '#dcb283', '#ead0a8', '#d8a282', '#c98a72'];
export const STONE = '#e6dac4', STONE2 = '#cfc0a6';
const SHUT = ['#5e6b4a', '#6a4a34', '#54614f', '#73533b', '#4d5a55', '#7b5a3c'], GLASS = '#3b4148', LIT = ['#ffcf7c', '#ffbe66', '#ffd994', '#ffb055'];
export const RED = ['#a8392b', '#c25432', '#8e2f2a', '#d2733a', '#b8472f'], GOLD = ['#e0a236', '#eab84c', '#d08a2e', '#f0c862', '#c9772c'], GREEN = ['#6f7f42', '#5c7040', '#839050', '#4f6239'];

export function windowAt(b, lit, x, y, w, h, { shutter = '#5e6b4a', detail = 2, top = '', half = false, lamp = rnd() < 0.42 } = {}) {
  if (detail === 0) { b.quad([x - w * 0.95, y, 0.03], [x + w * 0.95, y, 0.03], [x + w * 0.95, y + h, 0.03], [x - w * 0.95, y + h, 0.03], shutter).quad([x - w / 2, y, 0.05], [x + w / 2, y, 0.05], [x + w / 2, y + h, 0.05], [x - w / 2, y + h, 0.05], GLASS); if (lamp) lit.quad([x - w * 0.46, y + 0.05, 0.08], [x + w * 0.46, y + 0.05, 0.08], [x + w * 0.46, y + h - 0.05, 0.08], [x - w * 0.46, y + h - 0.05, 0.08], pick(LIT)); return; }
  b.box(w + 0.3, h + 0.26, 0.1, STONE, x, y - 0.08, 0.02).box(w + 0.44, 0.09, 0.2, STONE, x, y - 0.12, 0.07).box(w, h, 0.05, GLASS, x, y, 0.06);
  if (lamp) { const P = [[x - w / 2 + 0.03, y + 0.03, 0.092], [x + w / 2 - 0.03, y + 0.03, 0.092], [x + w / 2 - 0.03, y + h - 0.03, 0.092], [x - w / 2 + 0.03, y + h - 0.03, 0.092]], c = pick(LIT); if (!lit.finestra?.(P, c)) lit.quad(...P, c); } // finestra：晚上會開燈關燈的窗，交給 veduta.js
  b.box(0.05, h, 0.04, '#7a5a42', x, y, 0.09); if (detail === 2) { b.box(w, 0.045, 0.04, '#7a5a42', x, y + h * 0.36, 0.09).box(w, 0.045, 0.04, '#7a5a42', x, y + h * 0.7, 0.09).box(w * 0.4, h * 0.93, 0.012, '#f1e2c6', x - w * 0.27, y + 0.04, 0.075); }
  for (const s of [-1, 1]) { const sw = w * 0.5, open = half && s > 0 ? 0.9 : 0.12; b.at(x + s * (w / 2 + 0.02), y, 0.1, s > 0 ? -open : PI + open, (b) => { b.box(sw, h, 0.05, shutter, sw / 2, 0, 0); if (detail === 2) for (let i = 0; i < 7; i++) b.box(sw * 0.74, 0.035, 0.075, shutter, sw / 2, h * 0.06 + (i * h) / 7.4, 0, {}); }); }
  if (top === 'ped') b.box(w + 0.6, 0.1, 0.24, STONE, x, y + h + 0.2, 0.06).add(tri(w + 0.56, 0.32), STONE2, x, y + h + 0.3, 0.0).box(w + 0.5, 0.05, 0.27, STONE, x, y + h + 0.14, 0.06); else if (top === 'lip') b.box(w + 0.5, 0.09, 0.22, STONE, x, y + h + 0.2, 0.06);
}
import * as THREE from 'three';
const tri = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false }); };
// 窗台與陽台的盆花：秋冬的仙客來、菊花、石楠
export function planter(b, x, y, z, w, c = pick([['#c9476a', '#e07b94'], ['#d9832f', '#e9a93f'], ['#a33a4a', '#c65a5a'], ['#e9dcc0', '#f3ead2']])) { b.box(w, 0.2, 0.22, '#a8573a', x, y, z).leaves(Math.ceil(w * 7), 0.17, 0.09, GREEN, x, y + 0.26, z, [w * 2.6, 0.6, 0.7]).leaves(Math.ceil(w * 6), 0.17, 0.055, c, x, y + 0.36, z + 0.03, [w * 2.5, 0.55, 0.8]); }
// 燈籠：細細的鐵架，中間是玻璃，晚上會亮
export function lanterna(b, lit, x, y, z, s = 1) { b.cyl(0.118 * s, 0.066 * s, 0.32 * s, '#f0dfb4', x, y + 0.01 * s, z, { seg: 6, open: true }); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2, p = (r) => [x + Math.sin(a) * r * s, z + Math.cos(a) * r * s], [q0, q1] = p(0.074), [w0, w1] = p(0.134); b.tube([[q0, y, q1], [(q0 + w0) / 2, y + 0.17 * s, (q1 + w1) / 2], [w0, y + 0.34 * s, w1]], 0.011 * s, '#33302b', { seg: 1, tube: 4 }); } b.cyl(0.08 * s, 0.07 * s, 0.03 * s, '#33302b', x, y - 0.02 * s, z, { seg: 6 }).cyl(0.02 * s, 0.19 * s, 0.16 * s, '#33302b', x, y + 0.34 * s, z, { seg: 6 }).ball(0.026 * s, '#33302b', x, y + 0.52 * s, z, { seg: 6 }); lit.frames = [...b.frames]; lit.cyl(0.121 * s, 0.069 * s, 0.32 * s, '#ffe7b0', x, y + 0.01 * s, z, { seg: 6, open: true }); lit.frames = []; }
export function balcony(b, x, y, w, d = 0.7) { b.box(w + 0.2, 0.14, d + 0.1, STONE, x, y - 0.14, d / 2); for (const s of [-1, 1]) b.box(0.18, 0.34, d * 0.7, STONE2, x + s * w * 0.36, y - 0.46, d * 0.36); const n = Math.round(w / 0.16); for (let i = 0; i <= n; i++) b.cyl(0.013, 0.013, 0.86, '#2f2622', x - w / 2 + (i * w) / n, y, d, { seg: 5 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.cyl(0.013, 0.013, 0.86, '#2f2622', x + (s * w) / 2, y, 0.1 + (i * d) / 4, { seg: 5 }); b.box(w + 0.06, 0.045, 0.05, '#2f2622', x, y + 0.86, d); for (const s of [-1, 1]) b.box(0.05, 0.045, d, '#2f2622', x + (s * w) / 2, y + 0.86, d / 2); }
// 爬牆虎：深秋轉紅，沿著一條折線長
export function creeper(b, pts, R = 0.3, n = 12, colors = RED) { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], c = pts[i], m = Math.max(1, Math.round(Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) / (R * 0.9))); for (let k = 0; k < m; k++) { const t = k / m; b.leaves(Math.round(n * rnd(0.6, 1.1)), R * rnd(0.7, 1.15), 0.075, rnd() < 0.24 ? GREEN : colors, a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t, [1, 1, 1], { det: 0, flat: 0.55 }); } } }

export function hipRoof(roof, b, { x, z, ry = 0, w, d, y, over = 0.4, pitch = 0.36, detail = 1 }) {
  const c = Math.cos(ry), s = Math.sin(ry), T = (a, h, e) => [x + a * c + e * s, h, z - a * s + e * c], swap = d > w, W = (swap ? d : w) / 2 + over, D = (swap ? w : d) / 2 + over, H = D * Math.tan(pitch), R = W - D, P = (a, h, e) => (swap ? T(e, h, -a) : T(a, h, e)), sl = Math.hypot(D, H) / 2.2, u = (k) => k / 2.2;
  roof.quad(P(-W, y, D), P(W, y, D), P(R, y + H, 0), P(-R, y + H, 0), [u(-W), 0], [u(W), 0], [u(R), sl], [u(-R), sl]).quad(P(W, y, -D), P(-W, y, -D), P(-R, y + H, 0), P(R, y + H, 0), [u(-W), 0], [u(W), 0], [u(R), sl], [u(-R), sl]);
  roof.tri(P(W, y, D), P(W, y, -D), P(R, y + H, 0), [u(-D), 0], [u(D), 0], [0, sl]).tri(P(-W, y, -D), P(-W, y, D), P(-R, y + H, 0), [u(-D), 0], [u(D), 0], [0, sl]);
  if (detail) b.at(x, 0, z, ry, (b) => { b.box(w + over * 2 - 0.02, 0.12, d + over * 2 - 0.02, '#8a5036', 0, y - 0.125, 0); if (detail > 1) { const L = [[-W, D], [W, D], [W, -D], [-W, -D]]; for (const [a, e] of L) { const p = swap ? [e, y + 0.03, -a] : [a, y + 0.03, e], q0 = Math.sign(a) * R, q = swap ? [0, y + H + 0.03, -q0] : [q0, y + H + 0.03, 0]; b.tube([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], q], 0.085, '#c67a52', { seg: 6 }); } if (R > 0.1) b.tube(swap ? [[0, y + H + 0.04, R], [0, y + H + 0.04, 0], [0, y + H + 0.04, -R]] : [[-R, y + H + 0.04, 0], [0, y + H + 0.04, 0], [R, y + H + 0.04, 0]], 0.095, '#c67a52', { seg: 4 }); } });
  return H;
}
// 從高處繞一圈才看得到的背面：窗簡單一點，被隔壁擋住的不做。C.mura 是所有房子的外牆，manca 是還沒有窗的那幾面
export function retro(C) {
  const coperto = (x, y, z, me) => C.mura.some((h) => { if (h === me || y > h.y + h.H) return false; const c = Math.cos(h.ry), s = Math.sin(h.ry), X = x - h.x, Z = z - h.z; return Math.abs(X * c - Z * s) < h.w / 2 + 0.3 && Math.abs(X * s + Z * c) < h.d / 2 + 0.3; });
  for (const h of C.mura) for (const [k, a, len, off] of [['f', 0, h.w, h.d / 2], ['r', PI / 2, h.d, h.w / 2], ['b', PI, h.w, h.d / 2], ['l', -PI / 2, h.d, h.w / 2]]) { if (!h.manca.includes(k)) continue;
    const n = Math.max(1, Math.round((len - 1) / 2.7)), gap = len / n, c = Math.cos(h.ry), s = Math.sin(h.ry); C.mid.at(h.x, h.y, h.z, h.ry, (b) => b.at(Math.sin(a) * off, 0, Math.cos(a) * off, a, (b) => { C.lit.frames = [...b.frames];
      for (let i = 0; i < n; i++) for (let f = h.terra ? 0 : 1; f < h.floors; f++) { const cx = -len / 2 + gap * (i + 0.5), y = f ? h.h0 + (f - 1) * h.fh + 0.75 : 1.35, half = rnd() < 0.1, lamp = rnd() < 0.4, o = off + 0.7, X = Math.sin(a) * o + cx * Math.cos(a), Z = Math.cos(a) * o - cx * Math.sin(a); if (coperto(h.x + X * c + Z * s, h.y + y + 0.8, h.z - X * s + Z * c, h)) continue; windowAt(b, C.lit, cx, y, 0.92, !f ? 1.35 : f === h.floors - 1 && h.floors > 3 ? 1.1 : 1.62, { shutter: h.shutter, detail: 1, half, lamp }); }
      C.lit.frames = []; })); }
}
export function chimney(b, x, y, z, s = 1, color = '#cf8a5a') { b.box(0.62 * s, 1.1 * s, 0.62 * s, color, x, y, z).box(0.8 * s, 0.1 * s, 0.8 * s, STONE2, x, y + 1.1 * s, z).box(0.56 * s, 0.26 * s, 0.56 * s, '#5b3527', x, y + 1.2 * s, z); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(0.13 * s, 0.28 * s, 0.13 * s, color, x + a * 0.28 * s, y + 1.2 * s, z + c * 0.28 * s); b.box(0.84 * s, 0.09 * s, 0.84 * s, '#b8633f', x, y + 1.47 * s, z); }

// 一棟房子。sides 指定哪幾面要做窗（省面數）：f 前、r 右、b 後、l 左
export function house(C, { x, z, ry = 0, w, d, floors = 3, h0 = 4, fh = 3.1, color = pick(PLASTER), detail = 1, sides = 'frbl', shutter = pick(SHUT), roof = true, door = true, y = 0, noGround = '', bare = [], scavi = null }) {
  const b = detail === 0 ? C.far : detail === 1 ? C.mid : C.near, H = h0 + (floors - 1) * fh + 0.5; C.mura?.push({ x, z, ry, w, d, y, H, h0, fh, floors, shutter, manca: scavi ? '' : [...'frbl'].filter((k) => !sides.includes(k)).join('') });
  /* bare：正面這幾段 [從, 到, 幾層] 不放窗和門，留給店面 */ const junk = new Builder(), free = (k, cx, f) => k !== 'f' || !bare.some(([a, e, n = 1]) => cx > a && cx < e && f < n);
  b.at(x, y, z, ry, (b) => {
    // scavi：這棟的正面有走得進去的門（座標從正面的牆量起）；gap 是門洞從哪到哪，牆腳的石條要讓開
    if (scavi) { scava(b, [-w / 2, w / 2, 0, H, -d / 2, d / 2], scavi.rooms.map((r) => [r[0], r[1], r[2], r[3], r[4] + d / 2, r[5] + d / 2]), (n, [px, py, pz]) => (n[1] > 0 && py > 3.4 ? '#c67a52' : Math.max(Math.abs(px) - w / 2, Math.abs(pz) - d / 2) > -0.001 ? color : scavi.colore)); const [g0, g1] = scavi.gap, fascia = (y0, h, out, c, gap) => { const t = out + 0.12, m = d / 2 + (out - 0.12) / 2; for (const [a, e] of gap ? [[-w / 2 - out, g0], [g1, w / 2 + out]] : [[-w / 2 - out, w / 2 + out]]) b.box(e - a, h, t, c, (a + e) / 2, y0, m); for (const s of [-1, 1]) b.box(t, h, d, c, s * (w / 2 + (out - 0.12) / 2), y0, 0); }; fascia(0, 0.9, 0.06, STONE2, true); fascia(h0 - 0.1, 0.16, 0.08, STONE); fascia(H - 0.24, 0.2, 0.15, STONE); if (scavi.tetto === false) fascia(H, 0.5, 0.02, STONE2); }
    else b.box(w, H, d, color); if (detail && !scavi) b.box(w + 0.12, 0.9, d + 0.12, STONE2).box(w + 0.16, 0.16, d + 0.16, STONE, 0, h0 - 0.1, 0).box(w + 0.3, 0.2, d + 0.3, STONE, 0, H - 0.24, 0); if (detail === 2) b.box(w + 0.5, 0.1, d + 0.5, STONE, 0, H - 0.06, 0);
    for (const [k, a, len, off] of [['f', 0, w, d / 2], ['r', PI / 2, d, w / 2], ['b', PI, w, d / 2], ['l', -PI / 2, d, w / 2]]) { if (!sides.includes(k)) continue;
      const step = detail === 0 ? 2.6 : 2.35, n = Math.max(1, Math.floor((len - 0.9) / step)), gap = len / n, L = C.lit;
      const each = (b0, out0) => { for (let i = 0; i < n; i++) { let b = b0, out = out0; const cx = -len / 2 + gap * (i + 0.5);
        for (let f = 1; f < floors; f++) windowAt(free(k, cx, f) ? b : junk, free(k, cx, f) ? out : junk, cx, h0 + (f - 1) * fh + 0.75, 0.92, f === floors - 1 && floors > 3 ? 1.1 : 1.62, { shutter, detail, top: f === 1 ? (i % 2 ? 'lip' : 'ped') : f === 2 ? 'lip' : '', half: rnd() < 0.16 });
        if (detail === 2 && rnd() < 0.42) planter(b, cx, h0 + (rnd() < 0.5 && floors > 2 ? fh : 0) + 0.62, 0.2, 0.9);
        if (noGround.includes(k)) continue; if (!free(k, cx, 0)) { b = junk; out = junk; } if (detail && door && i % 2 === (k === 'f' ? 0 : 1)) { b.box(1.5, 2.7, 0.12, STONE, cx, 0, 0.03).cyl(0.75, 0.75, 0.12, STONE, cx, 2.64, 0.03, { rx: PI / 2, seg: 20 }).box(1.12, 2.62, 0.08, pick(['#4c5b48', '#5d3a28', '#39504a', '#6d4028']), cx, 0, 0.09).cyl(0.56, 0.56, 0.08, '#33302e', cx, 2.6, 0.07, { rx: PI / 2, seg: 18 }).box(0.03, 2.5, 0.1, '#2b211c', cx, 0, 0.1); if (rnd() < 0.5) out.quad([cx - 0.4, 2.72, 0.15], [cx + 0.4, 2.72, 0.15], [cx + 0.26, 3.02, 0.15], [cx - 0.26, 3.02, 0.15], '#ffc873'); } else windowAt(b, out, cx, 1.35, 0.92, 1.35, { shutter, detail: Math.min(detail, 1), lamp: rnd() < 0.3 }); } };
      const px = Math.sin(a) * off, pz = Math.cos(a) * off; b.at(px, 0, pz, a, (b) => { L.frames = [...b.frames]; each(b, L); L.frames = []; });
      if (detail === 2) b.at(px, 0, pz, a, (b) => { for (const s of [-1, 1]) for (let i = 0; i < Math.floor(H / 0.62) - 1; i++) b.box(i % 2 ? 0.42 : 0.64, 0.54, 0.09, STONE, s * (len / 2 - (i % 2 ? 0.19 : 0.3)), i * 0.62 + 0.2, 0.0); });
    }
  });
  if (roof) { const pitch = rnd(0.3, 0.4), flat = scavi?.tetto === false, b = flat ? junk : detail === 0 ? C.far : detail === 1 ? C.mid : C.near, top = hipRoof(flat ? { quad() { return this; }, tri() { return this; } } : C.roof, b, { x, z, ry, w, d, y: y + H, detail, pitch }); if (detail) for (let i = 0; i < (detail === 2 ? 2 : 1); i++) { const a = rnd(-0.3, 0.3) * w, e = rnd(-0.22, 0.22) * d; b.at(x, y, z, ry, (b) => chimney(b, a, H + top * clamp(1 - Math.abs(e) / (d / 2)) * 0.55, e, detail === 2 ? 0.9 : 0.8)); } }
  return H;
}
