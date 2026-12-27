// 廣場、街角、咖啡館、吧台：繞著中心轉一整圈的鏡頭。方向完全照手指走，遇到牆、家具、樹或人，只把距離縮短，過去了再退回來
import * as THREE from 'three';
import { V, clamp, ease, lerp } from './kit.js';
import { floorAt, LAMP } from './lens.js';
import { quanti } from './dettaglio.js';

// 兩塊空間，各切成小格子，記下哪裡有東西。[x0, x1], [y0, y1], [z0, z1]；c 格子大小、r 鏡頭要離東西多遠、vista 往前多遠不能被擋住
const DENTRO = { b: [[-5.3, 5.3], [0.4, 3.2], [-5.8, 4.8]], c: 0.12, r: 0.24, vista: 1.0, largo: 0.2, stanza: [[-4.05, 4.85], [0.55, 2.45], [-5.42, 3.95]] }, FUORI = { b: [[-14, 31], [1.6, 14], [2, 41]], c: 0.4, r: 0.6, vista: 2.6, largo: 0.6, stanza: [[-60, 60], [2.35, 40], [-40, 70]] };

export function makeBraccio(scene, camera, ctl, muri, skip) {
  const ghost = new THREE.PerspectiveCamera(), dir = V(), p = V(), a = V(), lato = V(), verso = V(); let on = false, arm = 0, last = 0, su = 0;
  for (const S of [DENTRO, FUORI]) { S.n = S.b.map(([u, v]) => Math.ceil((v - u) / S.c)); S.g = new Uint8Array(S.n[0] * S.n[1] * S.n[2]); }
  const casella = (S, x, y, z) => { const i = Math.floor((x - S.b[0][0]) / S.c), j = Math.floor((y - S.b[1][0]) / S.c), k = Math.floor((z - S.b[2][0]) / S.c); return i < 0 || j < 0 || k < 0 || i >= S.n[0] || j >= S.n[1] || k >= S.n[2] ? -1 : (k * S.n[1] + j) * S.n[0] + i; };
  // ---- 把不會動的東西畫進格子，每一格畫面只做一點點，不會頓；人在店裡就先畫店裡 ----
  for (const S of [DENTRO, FUORI]) S.coda = []; scene.updateMatrixWorld(true); scene.traverse((m) => { if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.parent?.isMesh || m.material.visible === false || (m.material.transparent && !m.material.depthWrite)) return; for (let o = m; o; o = o.parent) if (skip.has(o)) return; if (!m.geometry.attributes.position?.array) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); for (const S of [DENTRO, FUORI]) if (['x', 'y', 'z'].every((k, i) => b.max[k] > S.b[i][0] && b.min[k] < S.b[i][1])) S.coda.push([m, 0]); });
  const T = [V(), V(), V()], segna = (S) => { const [A, B, C] = T; for (let i = 0; i < 3; i++) { const k = 'xyz'[i]; if (Math.max(A[k], B[k], C[k]) < S.b[i][0] || Math.min(A[k], B[k], C[k]) > S.b[i][1]) return; } const n = Math.min(200, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) / (S.c * 0.8))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, c = casella(S, A.x * w + B.x * u + C.x * v, A.y * w + B.y * u + C.y * v, A.z * w + B.z * u + C.z * v); if (c >= 0) S.g[c] = 1; } };
  const disegna = (ms, dentro) => { const t0 = performance.now(), S = (dentro ? [DENTRO, FUORI] : [FUORI, DENTRO]).find((u) => u.coda.length); while (S?.coda.length) { const q = S.coda[0], [m] = q, P = m.geometry.attributes.position, X = m.geometry.index, n = quanti(m.geometry); for (; q[1] < n; q[1] += 3) { for (let k = 0; k < 3; k++) T[k].fromBufferAttribute(P, X ? X.getX(q[1] + k) : q[1] + k).applyMatrix4(m.matrixWorld); segna(S); if (q[1] % 900 === 0 && performance.now() - t0 > ms) { q[1] += 3; return; } } S.coda.shift(); } };
  // ---- 這個位置可以放鏡頭嗎 ----
  const pieno = (S, q, r) => { const n = Math.ceil(r / S.c); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) { if (Math.hypot(i, j, k) * S.c > r) continue; const c = casella(S, q.x + i * S.c, q.y + j * S.c, q.z + k * S.c); if (c >= 0 && S.g[c]) return true; } return false; };
  const coperto = (S, q, t) => { const D = verso.copy(t).sub(q).length(); verso.divideScalar(D || 1); lato.set(-verso.z, 0, verso.x).normalize(); let n = 0; for (const s of [-1, 0, 1]) for (let d = S.r; d < Math.min(S.vista, D - 0.3); d += S.c) { a.copy(q).addScaledVector(verso, d).addScaledVector(lato, s * S.largo); const c = casella(S, a.x, a.y, a.z); if (c >= 0 && S.g[c]) { n++; break; } } return n > 1; }; // 正前方三條線有兩條被擋住
  // 有人站在鏡頭的位置，就從頭頂上過去：離人越近抬得越高，走過了再降下來
  const sopra = (q, H) => { let y = 0; for (const h of H) y = Math.max(y, lerp(h.y + 0.56, 0, ease((Math.hypot(q.x - h.x, q.z - h.z) - 0.5) / 0.8))); return y; }, dentroDi = (q, H) => H.some((h) => Math.hypot(q.x - h.x, q.z - h.z) < 0.45 && q.y < h.y + 0.4 && q.y > h.y - 1.3);
  // 房子和房間的牆是硬的，一步都不能過
  const muro = (S, t, D) => {
    let R = D; ['x', 'y', 'z'].forEach((k, i) => { const [u, v] = S.stanza[i], d = dir[k]; if (d > 1e-5) R = Math.min(R, (v - t[k]) / d); else if (d < -1e-5) R = Math.min(R, (u - t[k]) / d); }); if (S === DENTRO) return Math.max(R, 0.4);
    for (const h of muri) { const c = Math.cos(h.ry), s = Math.sin(h.ry), X = t.x - h.x, Z = t.z - h.z, o = [X * c - Z * s, t.y - h.y, X * s + Z * c], d = [dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c], lo = [-h.w / 2 - 0.7, -1, -h.d / 2 - 0.7], hi = [h.w / 2 + 0.7, h.H + 3, h.d / 2 + 0.7]; let e = -Infinity, f = Infinity; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) e = Infinity; continue; } const m = (lo[i] - o[i]) / d[i], n = (hi[i] - o[i]) / d[i]; e = Math.max(e, Math.min(m, n)); f = Math.min(f, Math.max(m, n)); } if (e > 0 && e < f) R = Math.min(R, e); }
    return Math.max(R, 0.8);
  };
  const B = {
    get on() { return on; }, stretto: 0, disegna, get pronto() { return !DENTRO.coda.length && !FUORI.coda.length; },
    start() { if (on) return; on = true; ghost.position.copy(camera.position); ghost.quaternion.copy(camera.quaternion); ghost.fov = camera.fov; ghost.aspect = camera.aspect; arm = last = camera.position.distanceTo(ctl.target); su = 0; this.stretto = 0; ctl.object = ghost; },
    stop() { on = false; ctl.object = camera; },
    // 從 a 直直走到 b 會不會穿過東西
    libero(a, b, dentro) { const S = dentro ? DENTRO : FUORI, D = dir.copy(b).sub(a).length(); if (D < 0.05) return true; dir.divideScalar(D); if (!dentro && muro(S, a, D) < D - 0.01) return false; for (let r = S.c; r < D; r += S.c) if (pieno(S, p.copy(a).addScaledVector(dir, r), S.c * 0.6)) return false; return true; },
    // q 是想要的位置；teste 是店裡每個人的頭；mosso 是手指還在動
    metti(q, t, dentro, teste, mosso, dt) {
      const S = dentro ? DENTRO : FUORI, D = dir.copy(q).sub(t).length(); dir.divideScalar(D || 1); const H = teste.filter((h) => Math.hypot(h.x - t.x, h.z - t.z) > 0.4), R = muro(S, t, D), min = Math.min(R, dentro ? 0.8 : 2.2); let r = R;
      // 先試原本的高度；背後就是牆或櫃子、退不到一公尺，就升高一點往下看，不要貼在臉上
      const cerca = (su) => { for (r = R; r > min; r -= S.c) { p.copy(t).addScaledVector(dir, r); p.y = Math.min(p.y + su, S.stanza[1][1]); if (su && p.distanceTo(t) < Math.min(0.95, D)) return false; if (dentro && LAMP.some((l) => l.distanceTo(p) < 0.62)) continue; if (!pieno(S, p, S.r) && !coperto(S, p, t)) return !dentro || p.distanceTo(t) >= Math.min(0.95, D) - 0.01; } r = min; return false; };
      let alto = 0; if (!cerca(0) && dentro) { const r0 = r; for (alto = 0.25; alto < 1.1 && !cerca(alto); alto += 0.25); if (alto >= 1.1) { r = r0; alto = clamp(Math.sqrt(Math.max(0, Math.min(0.95, D) ** 2 - (r * Math.hypot(dir.x, dir.z)) ** 2)) - r * dir.y, 0, 1); } } r = Math.max(r, min);
      arm = Math.min(R, lerp(arm, r, 1 - Math.exp(-dt * (r < arm ? 9 : mosso ? 5 : 2.2)))); const c = camera.position.copy(t).addScaledVector(dir, arm); if (dentro) { const y = Math.max(c.y, floorAt(c.x, c.z)), v = Math.max(alto, sopra(c, H) - y); su = lerp(su, v, 1 - Math.exp(-dt * 9)); c.y = y + su; if (dentroDi(c, H)) { su = v; c.y = y + su; } c.y = Math.min(c.y, 2.45); } camera.lookAt(t); /* 退不開的時候視野放寬一點 */ this.stretto = dentro ? lerp(this.stretto, clamp((Math.min(1.35, D) - c.distanceTo(t)) / 0.45), 1 - Math.exp(-dt * 5)) : 0;
    },
    update(dentro, teste, mosso, dt) {
      const t = ctl.target, d0 = last; ctl.update(); const d1 = ghost.position.distanceTo(t); if (d1 < d0 - 1e-3 && arm < d0 - 0.05) { /* 已經被牆推近了還要拉近：從看到的距離開始算 */ ghost.position.sub(t).multiplyScalar(Math.max(ctl.minDistance, (arm * d1) / d0) / d1).add(t); } last = ghost.position.distanceTo(t); this.metti(ghost.position, t, dentro, teste, mosso, dt);
    },
  };
  return B;
}
// 沿著圓弧從現在的位置 q（看著 t）回到 P（看著 T）
export function arco(q, t, P, T, calm) {
  const t0 = t.clone(), s = new THREE.Spherical(), A = new THREE.Spherical().setFromVector3(V().subVectors(q, t0)), Z = new THREE.Spherical().setFromVector3(V().subVectors(P, T)), giro = Math.atan2(Math.sin(Z.theta - A.theta), Math.cos(Z.theta - A.theta)), tanto = Math.abs(giro) + Math.abs(Z.phi - A.phi) + Math.abs(Math.log(A.radius / Z.radius)) + t0.distanceTo(T) / 40; if (tanto < 0.01) return null;
  return { dur: calm ? 0.3 : clamp(0.4 + tanto * 0.36, 0.5, 1.5), step(u, out) { t.lerpVectors(t0, T, u); s.set(lerp(A.radius, Z.radius, u), lerp(A.phi, Z.phi, u), A.theta + giro * u); return out.setFromSpherical(s).add(t); } };
}
