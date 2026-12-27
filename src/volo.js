// 俯瞰：繞著廣場飛。可以轉一整圈、幾乎往正下方看、平移、拉近，鏡頭永遠在屋頂上面
import * as THREE from 'three';
import { V, clamp, lerp } from './kit.js';
import { arco } from './braccio.js';

const TETTI = 19, ALTI = [[2.6, 45.5, 25.5, 7], [-22.4, 22.4, 22.5, 4]]; // 屋頂最高到哪；廣場南側的圓頂和西側的鐘樓更高，靠近時要再飛高一點
const CAMPO = [[-30, 36], [-52, 46]], VICINO = 24, LONTANO = 74, GIU = 3; // 平移的範圍 x、z；最近、最遠；拉到最近時看著多高的地方
export const LIBERO = { minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity, minPolarAngle: 0.06, maxPolarAngle: 1.5, minDistance: VICINO, maxDistance: LONTANO, enablePan: true, screenSpacePanning: false, rotateSpeed: 0.6, zoomSpeed: 1 };
const quota = (x, z) => ALTI.reduce((y, [a, b, h, r]) => Math.max(y, h - Math.max(0, Math.hypot(x - a, z - b) - r) * 1.1), TETTI);

export function makeVolo(camera, ctl, light, casa) {
  const T = V(...casa.t), S = new THREE.Spherical().setFromVector3(V(...casa.p).sub(T)), q = camera.position, t = ctl.target, s = new THREE.Spherical();
  const mira = (d) => lerp(GIU, T.y, clamp((d - VICINO) / (S.radius - VICINO))), sposta = (x, y, z) => { for (const p of [t, q]) { p.x += x; p.y += y; p.z += z; } };
  return {
    // 每一格：不飛出城、拉近時跟著降低、不碰到屋頂，影子跟著看的地方走
    update() {
      ctl.update(); sposta(clamp(t.x, ...CAMPO[0]) - t.x, 0, clamp(t.z, ...CAMPO[1]) - t.z); const d = q.distanceTo(t); sposta(0, mira(d) - t.y, 0);
      const y = quota(q.x, q.z); ctl.maxPolarAngle = Math.min(1.5, Math.acos(clamp((y - t.y) / d))); if (q.y < y) { /* 一下子拉近時，同一格就抬高，不會先沉下去 */ s.setFromVector3(V().subVectors(q, t)); s.phi = ctl.maxPolarAngle; q.setFromSpherical(s).add(t); camera.lookAt(t); } const passo = (a, b) => Math.round((a - b) / 12) * 12; light.focus(casa.c[0] + passo(t.x, T.x), casa.c[1] + passo(t.z, T.z), casa.r);
    },
    // 沿著圓弧回到原本的構圖；本來就在那裡就不用動
    torna(calm) { const r = arco(q, t, V(...casa.p), T, calm); return r && { dur: r.dur, step(u) { r.step(u, q); q.y = Math.max(q.y, quota(q.x, q.z)); camera.lookAt(t); } }; },
  };
}
