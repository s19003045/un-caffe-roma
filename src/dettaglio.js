// 越遠畫得越簡單。每個小零件先把重複的點併起來，再替整塊幾何排好五段索引：完整、差 3 公釐、8 公釐、2 公分、5 公分。
// 畫的時候依距離選一段（差距小於一個像素，看不出來），影子固定用很簡單的一段。點都是原本的點，只是少連幾個
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ERR = [0, 0.003, 0.008, 0.022, 0.055];

// ---- 併點 ----
const stessi = new Map(); // 同一種形狀的重複方式都一樣，算一次就好
function trova(P, N, n) { const map = new Map(), id = new Uint32Array(n), first = []; for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)},${Math.round(N.getX(i) * 99)},${Math.round(N.getY(i) * 99)},${Math.round(N.getZ(i) * 99)}`; let q = map.get(k); if (q === undefined) { q = first.length; map.set(k, q); first.push(i); } id[i] = q; } return { id, first }; }
export function salda(g) {
  const { position: P, normal: N } = g.attributes, n = P.count, key = g.type === 'IcosahedronGeometry' || (g.type === 'BoxGeometry' && n > 300) ? `${g.type}${n}` : n === 6 ? 'quad' : ''; let r;
  if (key === 'quad') r = { id: [0, 1, 2, 0, 2, 3], first: [0, 1, 2, 5] }; else if (key) { r = stessi.get(key); if (!r) stessi.set(key, (r = trova(P, N, n))); } else r = trova(P, N, n);
  if (key === 'quad') { const a = P.array; for (let j = 0; j < 3; j++) if (a[j] !== a[9 + j] || a[6 + j] !== a[12 + j] || Math.abs(N.array[j] - N.array[9 + j]) > 0.02) { r = trova(P, N, n); break; } }
  g.setIndex([...r.id]); if (r.first.length === n) return g; for (const k of ['position', 'normal']) { const a = g.attributes[k].array, out = new Float32Array(r.first.length * 3); r.first.forEach((i, q) => { out[q * 3] = a[i * 3]; out[q * 3 + 1] = a[i * 3 + 1]; out[q * 3 + 2] = a[i * 3 + 2]; }); g.setAttribute(k, new THREE.BufferAttribute(out, 3)); } return g;
}

// 多面的小球（葉子、樹冠、花）用得最多：每種做一次、併好點，之後只抄一份放大
const palle = new Map();
export function palla(r = 1, d = 0) { let u = palle.get(d); if (!u) { u = salda(new THREE.IcosahedronGeometry(1, d)); palle.set(d, u); } const g = new THREE.BufferGeometry(), p = new Float32Array(u.attributes.position.array); for (let i = 0; i < p.length; i++) p[i] *= r; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(u.attributes.normal.array), 3)); g.setIndex(new THREE.BufferAttribute(u.index.array.slice(), 1)); return g; }

// ---- 合併，記住每個零件從哪個點開始 ----
export function unisci(list) { const pezzi = [], g = mergeGeometries(list, false); let v = 0, i = 0; for (const x of list) { for (const [a, b] of x.userData.pezzi ?? [[0, 0]]) pezzi.push([v + a, i + b]); v += x.attributes.position.count; i += x.index.count; } g.userData = { pezzi }; return g; }

// 把一塊幾何依零件的位置拆成一格一格（店裡很大一塊，看不到的那幾格就不用畫）
export function dividi(g, nome) { // nome：零件的範圍 → 要放進哪一格
  const pezzi = g.userData.pezzi, P = g.attributes.position.array, I = g.index.array, nv = P.length / 3, celle = new Map(), nomi = Object.keys(g.attributes);
  pezzi.forEach(([v, i], k) => { const v1 = pezzi[k + 1]?.[0] ?? nv, i1 = pezzi[k + 1]?.[1] ?? I.length; const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let q = v; q < v1; q++) for (let j = 0; j < 3; j++) { const x = P[q * 3 + j]; if (x < b[j]) b[j] = x; if (x > b[3 + j]) b[3 + j] = x; } const key = nome(b); let c = celle.get(key); if (!c) celle.set(key, (c = { p: [], nv: 0, ni: 0 })); c.p.push([v, v1, i, i1]); c.nv += v1 - v; c.ni += i1 - i; });
  return new Map([...celle].map(([key, c]) => { const x = new THREE.BufferGeometry(), idx = new Uint32Array(c.ni), tab = [], arr = nomi.map((n) => { const a = g.attributes[n]; return [n, a.itemSize, a.array, new a.array.constructor(c.nv * a.itemSize)]; }); let v = 0, i = 0; for (const [a, b, s, e] of c.p) { tab.push([v, i]); for (const [, w, da, in_] of arr) in_.set(da.subarray(a * w, b * w), v * w); for (let q = s; q < e; q++) idx[i++] = I[q] - a + v; v += b - a; } for (const [n, w, , dove] of arr) x.setAttribute(n, new THREE.BufferAttribute(dove, w)); x.setIndex(new THREE.BufferAttribute(idx, 1)); x.userData = { pezzi: tab }; return [key, x]; }));
}

// ---- 替一塊幾何算出簡化的索引 ----
let chiavi = new Float64Array(1 << 14), posti = new Int32Array(1 << 14), timbro = new Int32Array(1 << 14), giro = 0;
export function semplifica(g) {
  if (g.userData.liv) return g; const pezzi = g.userData.pezzi; if (!pezzi || !g.index) return g;
  const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, nv = P.length / 3, ni = I.length, rep = new Uint32Array(nv), bravo = new Float32Array(nv), out = [[0, ni]], buf = [I]; let prima = I, conf = pezzi.map(([, i], k) => [i, k + 1 < pezzi.length ? pezzi[k + 1][1] : ni]);
  const box = pezzi.map(([v], k) => { const z = k + 1 < pezzi.length ? pezzi[k + 1][0] : nv, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = v; i < z; i++) for (let j = 0; j < 3; j++) { const x = P[i * 3 + j]; if (x < b[j]) b[j] = x; if (x > b[3 + j]) b[3 + j] = x; } return b; }); let base = ni;
  for (let l = 1; l < ERR.length; l++) {
    const e = ERR[l], J = new Uint32Array(prima.length), nuovo = []; let w = 0;
    for (let k = 0; k < pezzi.length; k++) {
      const [a, z] = conf[k], b = box[k], ex = b[3] - b[0], ey = b[4] - b[1], ez = b[5] - b[2], inizio = w; if (Math.hypot(ex, ey, ez) < e * 1.6) { nuovo.push([w, w]); continue; }
      if (z - a <= 36) { for (let i = a; i < z; i++) J[w++] = prima[i]; nuovo.push([inizio, w]); continue; }
      /* 圓的東西可以併得比較粗；還看得出形狀的小葉子至少留兩格，才不會變稀 */ const D = Math.max(ex, ey, ez), H = Math.min(Math.max(e, Math.sqrt(2.5 * Math.min(ex, ey, ez) * e)), D > e * 3.5 ? D / 1.6 : D * 2), nx = Math.max(1, Math.round(ex / H)), ny = Math.max(1, Math.round(ey / H)), nz = Math.max(1, Math.round(ez / H)), sx = nx / (ex || 1), sy = ny / (ey || 1), sz = nz / (ez || 1);
      let cap = 64; while (cap < (z - a) * 1.5) cap *= 2; if (cap > chiavi.length) { chiavi = new Float64Array(cap); posti = new Int32Array(cap); timbro = new Int32Array(cap); giro = 0; } giro++; const mask = cap - 1;
      for (let i = a; i < z; i++) { const v = prima[i], q = v * 3, X = N[q], Y = N[q + 1], Z = N[q + 2], ax = Math.abs(X), ay = Math.abs(Y), az = Math.abs(Z), d = ax >= ay && ax >= az ? (X < 0 ? 0 : 1) : ay >= az ? (Y < 0 ? 2 : 3) : Z < 0 ? 4 : 5, s = Math.max(ax, ay, az), cx = Math.min(nx - 1, ((P[q] - b[0]) * sx) | 0), cy = Math.min(ny - 1, ((P[q + 1] - b[1]) * sy) | 0), cz = Math.min(nz - 1, ((P[q + 2] - b[2]) * sz) | 0), key = ((cx * 65536 + cy) * 65536 + cz) * 6 + d; let h = (Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791) ^ Math.imul(d, 2654435761)) & mask;
        while (timbro[h] === giro && chiavi[h] !== key) h = (h + 1) & mask; if (timbro[h] !== giro) { timbro[h] = giro; chiavi[h] = key; posti[h] = v; bravo[v] = s; } else if (s > bravo[posti[h]] + 1e-4) { posti[h] = v; bravo[v] = s; } rep[v] = h; }
      for (let i = a; i < z; i += 3) { const A = posti[rep[prima[i]]], B = posti[rep[prima[i + 1]]], C = posti[rep[prima[i + 2]]]; if (A === B || B === C || A === C) continue; J[w++] = A; J[w++] = B; J[w++] = C; }
      nuovo.push([inizio, w]);
    }
    prima = J.subarray(0, w); conf = nuovo; buf.push(prima); out.push([base, w]); base += w;
  }
  const tutto = new (nv > 65535 ? Uint32Array : Uint16Array)(base); let o = 0; for (const x of buf) { tutto.set(x, o); o += x.length; } g.setIndex(new THREE.BufferAttribute(tutto, 1)); g.setDrawRange(0, ni);
  // 法線和顏色用比較短的數字存，省記憶體
  const n8 = new Int8Array(nv * 4); for (let i = 0; i < nv; i++) for (let j = 0; j < 3; j++) n8[i * 4 + j] = Math.round(N[i * 3 + j] * 127); g.setAttribute('normal', new THREE.BufferAttribute(n8, 4, true));
  const C = g.attributes.color?.array; if (C) { const c16 = new Uint16Array(nv * 4).fill(65535); for (let i = 0; i < nv; i++) for (let j = 0; j < 3; j++) c16[i * 4 + j] = Math.min(65535, Math.round(C[i * 3 + j] * 65535)); g.setAttribute('color', new THREE.BufferAttribute(c16, 4, true)); }
  g.userData = { liv: out }; return g;
}
// 共用同一份點、自己選段落的分身（描邊用）
export const gemello = (g) => { const x = new THREE.BufferGeometry(); for (const k in g.attributes) x.setAttribute(k, g.attributes[k]); x.setIndex(g.index); x.userData = g.userData; x.boundingSphere = g.boundingSphere; x.boundingBox = g.boundingBox; x.setDrawRange(g.drawRange.start, g.drawRange.count); return x; };
export const PX = { v: 0.001, ombra: 2 }; // v：一公尺外，畫面上的一個點有多寬；ombra：影子用第幾段
export const mettiLiv = (g, l) => { const [a, n] = g.userData.liv[l]; g.setDrawRange(a, n); };
export const quanti = (g) => g.userData.liv?.[0][1] ?? g.index?.count ?? g.attributes.position.count; // 完整的那一段有幾個索引
export const adatta = (d, px = PX.v) => { let l = 0; while (l < ERR.length - 1 && ERR[l + 1] < d * px) l++; return l; };
// 影子：畫的那一刻換成簡單的一段，畫完換回來
export const ombra = (m) => { let a = 0, n = 0; m.onBeforeShadow = (r, o, c, s, g) => { a = g.drawRange.start; n = g.drawRange.count; mettiLiv(g, Math.max(PX.ombra, m.userData.l ?? 0)); }; m.onAfterShadow = (r, o, c, s, g) => g.setDrawRange(a, n); };

// ---- 整個場景：把不會動的大塊登記起來，每幾格看一次距離 ----
export const dopo = []; // 開場後再慢慢算的（人物）
export function makeDettaglio(scene, camera) {
  const lista = [], c = new THREE.Vector3(), q = new THREE.Vector3(), z = new THREE.Vector3(); scene.updateMatrixWorld(true);
  const righe = new Set(), fatti = new Map(); // 同一塊幾何可能有好幾個物件在用
  scene.traverse((m) => { if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || !(m.geometry.userData.pezzi || m.geometry.userData.liv) || righe.has(m)) return; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingSphere) g.computeBoundingSphere(); const riga = m.children.find((x) => x.isMesh && x.geometry === g); if (riga) righe.add(riga); lista.push({ m, g, riga, l: 0, pronto: false }); });
  const coda = [...lista];
  // 簡化版不用等：先用完整的畫，開場後每格算幾毫秒，算好一塊換一塊
  function prepara(o) { const { m, g, riga } = o; if (!g.userData.liv) { if (!fatti.has(g)) { g.dispose(); semplifica(g); fatti.set(g, true); } } if (riga) { riga.geometry = gemello(g); riga.userData.riga = true; } if (m.castShadow || m.layers.isEnabled(5)) ombra(m); o.pronto = true; }
  let volta = 0, attesa = 0;
  return {
    lista, get resto() { return coda.length + dopo.length; },
    update(subito) {
      if ((coda.length || dopo.length) && ++attesa > 2) { const t = performance.now(); do { if (dopo.length) dopo.pop()(); else prepara(coda.pop()); } while ((coda.length || dopo.length) && performance.now() - t < 5); }
      camera.getWorldPosition(c); /* 平常四格看一次；鏡頭一下子跳很遠就馬上重看 */ if (volta++ % 4 && !subito && c.distanceToSquared(z) < 1) return; z.copy(c); const px = PX.v;
      for (const o of lista) { if (!o.pronto) continue; const { m, g, riga } = o; q.copy(c); m.worldToLocal(q); const d = g.boundingBox.distanceToPoint(q) * m.matrixWorld.getMaxScaleOnAxis(), l = adatta(d, px); m.userData.d = d; if (l !== o.l && (l < o.l || adatta(d * 0.92, px) === l)) { o.l = m.userData.l = l; mettiLiv(g, l); if (riga) mettiLiv(riga.geometry, l); } if (riga) riga.visible = 0.012 > d * px * 0.42; }
    },
  };
}
