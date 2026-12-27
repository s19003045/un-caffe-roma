// 哪裡能走：把場景裡及膝到胸口高的東西投影到地上，做成一張格子地圖；也負責找路
import { quanti } from './dettaglio.js';
import { ROOM, BAR, SIDE, DOOR, SCALA, lift } from './plan.js';
const C = 0.12, X0 = -26, Z0 = -61.5, W = 460, H = 800, LO = 0.24, HI = 1.5, BODY = 0.21; // 格子大小、範圍、要避開的高度、人的半徑（公尺）
export const cell = (x, z) => { const i = Math.floor((x - X0) / C), j = Math.floor((z - Z0) / C); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; }, at = (c) => [X0 + ((c % W) + 0.5) * C, Z0 + (Math.floor(c / W) + 0.5) * C];

export function makeGround(scene, skip, chiuso = []) { // chiuso：[x, z, 半徑]，不給進去的地方
  const tall = new Float32Array(W * H), wall = new Uint8Array(W * H), near = new Uint8Array(W * H), low = new Uint8Array(W * H), leaf = new Uint8Array(W * H), reach = new Uint8Array(W * H);
  // ---- 畫地圖 ----
  const mark = (x, z, y, bot) => { const c = cell(x, z); if (c < 0) return; if (y > tall[c]) tall[c] = y; if (bot < 0.9) low[c] = 1; };
  const cut = (P, y, up) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = up ? a[1] >= y : a[1] <= y, ib = up ? b[1] >= y : b[1] <= y; if (ia) out.push(a); if (ia !== ib) { const k = (y - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * k, y, a[2] + (b[2] - a[2]) * k]); } } return out; };
  const face = (a, b, c) => { const top = Math.max(a[1], b[1], c[1]); if (top < LO || Math.min(a[1], b[1], c[1]) > HI) return; const P = cut(cut([a, b, c], LO, true), HI, false), y = Math.min(top, 4); for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / (C * 0.5)) || 1; for (let k = 0; k <= n; k++) mark(p[0] + ((q[0] - p[0]) * k) / n, p[2] + ((q[2] - p[2]) * k) / n, y, p[1] + ((q[1] - p[1]) * k) / n); } };
  scene.updateMatrixWorld(true); scene.traverse((m) => {
    if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.parent?.isMesh || m.material.visible === false || (m.material.transparent && !m.material.depthWrite)) return; for (let o = m; o; o = o.parent) if (skip.has(o)) return;
    const g = m.geometry, p = g.attributes.position?.array, ix = g.index?.array, e = m.matrixWorld.elements; if (!p) return; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(m.matrixWorld); if (b.max.y < LO || b.min.y > HI + (b.min.z < SCALA.z ? SCALA.h : 0) || b.max.x < X0 || b.min.x > X0 + W * C || b.max.z < Z0 || b.min.z > Z0 + H * C) return;
    const n = quanti(g), T = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) { const j = (ix ? ix[i + k] : i + k) * 3, x = p[j], y = p[j + 1], z = p[j + 2], t = T[k]; t[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; t[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; t[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; t[1] -= lift(t[0], t[2]); /* 石階上的東西，從那裡的地面算起 */ } face(T[0], T[1], T[2]); }
  });
  // 吧台裡面、麵包房後面不給進；地圖最外圈是盡頭
  const shut = (x, z) => (x < BAR.x1 && x > ROOM.x0 - 1 && z < 2.6 && z > ROOM.z0 - 2) || (z < ROOM.z0 + 0.15 && z > -12 && Math.abs(x) < 5) || x < -24.5 || x > (z < -20 ? 29 : 23.5) || z < (x > 5 ? -61 : x < -8 ? -4.3 : -13) || z > 34.4;
  const grow = (out, r, v, src = tall) => { const n = Math.ceil(r / C), D = []; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) * C <= r) D.push([i, j]); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (src[j * W + i]) for (const [a, b] of D) { const x = i + a, z = j + b; if (x >= 0 && z >= 0 && x < W && z < H) out[z * W + x] = v; } };
  grow(wall, BODY, 1); grow(near, 0.42, 1); /* 只有上面有東西的（樹冠、垂下來的葉子）離遠一點，頭才不會鑽進去 */ for (let c = 0; c < W * H; c++) leaf[c] = tall[c] && !low[c] ? 1 : 0; grow(wall, 0.36, 1, leaf); grow(near, 0.56, 1, leaf); for (let c = 0; c < W * H; c++) { const [x, z] = at(c); if (shut(x, z) || chiuso.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) wall[c] = 1; }
  { const q = [cell(DOOR.x, DOOR.outer + 1.2)]; reach[q[0]] = 1; while (q.length) { const c = q.pop(); for (const d of [1, -1, W, -W]) if (!reach[c + d] && !wall[c + d]) { reach[c + d] = 1; q.push(c + d); } } }
  const open = (x, z) => { const c = cell(x, z); return c >= 0 && reach[c] === 1; };
  // 最近的一格空地
  const free = (x, z, ok = open, max = 5) => { if (ok(x, z)) return [x, z]; for (let r = C; r < max; r += C) { let best = null; for (let a = 0; a < 6.28; a += C / r / 1.2) { const p = x + Math.sin(a) * r, q = z + Math.cos(a) * r; if (ok(p, q)) { best = [p, q]; break; } } if (best) return best; } return null; };
  const clear = (a, b, ok) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (C * 0.5)) || 1; for (let i = 0; i <= n; i++) if (!ok(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
  // ---- 找路（A*），再把鋸齒拉直 ----
  const G = new Float64Array(W * H), from = new Int32Array(W * H), seen = new Uint32Array(W * H), done = new Uint32Array(W * H); let turn = 0; const S2 = Math.SQRT2, STEP = [[1, 1], [-1, 1], [W, 1], [-W, 1], [W + 1, S2], [W - 1, S2], [-W + 1, S2], [-W - 1, S2]];
  // fine：前面幾格不拉直，一格一格走（卡在轉角時用）
  function route(a, b, bodies = [], fine = 0) {
    const ok = (x, z) => open(x, z) && !bodies.some(([p, q, r]) => (x - p) ** 2 + (z - q) ** 2 < r * r), s = free(...a, open), e = free(...b, ok); if (!s || !e) return null; const S = cell(...s), E = cell(...e), ex = E % W, ez = (E / W) | 0, h = (c) => { const x = Math.abs((c % W) - ex), z = Math.abs(((c / W) | 0) - ez); return Math.max(x, z) + 0.414 * Math.min(x, z); }; turn++;
    const K = [], F = [], push = (c, f) => { let i = K.length; K.push(c); F.push(f); while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; K[i] = K[p]; F[i] = F[p]; i = p; } K[i] = c; F[i] = f; }, pop = () => { const c = K[0], k = K.pop(), f = F.pop(); if (K.length) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= K.length) break; if (j + 1 < K.length && F[j + 1] < F[j]) j++; if (F[j] >= f) break; K[i] = K[j]; F[i] = F[j]; i = j; } K[i] = k; F[i] = f; } return c; };
    const busy = new Set(); for (const [p, q, r] of bodies) for (let x = p - r; x <= p + r; x += C) for (let z = q - r; z <= q + r; z += C) if ((x - p) ** 2 + (z - q) ** 2 < r * r) busy.add(cell(x, z));
    seen[S] = turn; G[S] = 0; from[S] = -1; push(S, h(S)); let hit = false; while (K.length) { const c = pop(); if (c === E) { hit = true; break; } if (done[c] === turn) continue; done[c] = turn; for (const [d, w] of STEP) { const n = c + d; if (!reach[n] || done[n] === turn || busy.has(n)) continue; if (w > 1 && (!reach[c + (d > 0 ? W : -W)] || !reach[c + d - (d > 0 ? W : -W)])) continue; const g = G[c] + w * (near[n] ? 1.7 : 1); if (seen[n] === turn && G[n] <= g) continue; seen[n] = turn; G[n] = g; from[n] = c; push(n, g + h(n)); } } if (!hit) return null;
    const P = []; for (let c = E; c >= 0; c = from[c]) P.push(at(c)); P.reverse(); P[P.length - 1] = e; const out = []; let i = 0; while (i < Math.min(fine, P.length - 1)) out.push(P[++i]); while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 90); while (j > i + 1 && !clear(P[i], P[j], ok)) j--; out.push(P[j]); i = j; } if (!out.length) return [e]; if (!clear(a, out[0], open)) out.unshift(at(S)); return out;
  }
  // 從眼睛沿著視線走，看點到的是地面還是先碰到牆；回傳地上的位置
  const aim = (o, d) => { if (d.y > 0.2) return null; let last = null; const L = Math.hypot(d.x, d.z) || 1e-6; for (let s = 0.3; s < 45; s += C * 0.7) { const x = o.x + (d.x / L) * s, z = o.z + (d.z / L) * s, y = o.y + (d.y / L) * s - lift(x, z), c = cell(x, z); if (c < 0) break; if (y < tall[c]) return last; if (reach[c]) last = [x, z]; if (y < 0) return last ?? [x, z]; } return d.y < -0.02 ? last : null; };
  return { open, free, clear, route, aim, wall, reach, tall, W, H, C, X0, Z0 };
}
