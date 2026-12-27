// 影子：房子、店面這些不會動的，太陽沒動就只畫一次存起來；之後每次只把存好的那張貼上，再加上會動的人和車
import * as THREE from 'three';
import { PX } from './dettaglio.js';

const STRATO = 5; // 不會動的東西多掛一層，存影子的時候只畫這一層
export function makeOmbre(renderer, scene, sun, tutti) {
  const gl = renderer.getContext(), S = sun.shadow, su = S.updateMatrices.bind(S), fissi = tutti.filter((m) => m.castShadow), cam = new THREE.PerspectiveCamera(1, 1, 0.01, 0.02), punto = new THREE.WebGLRenderTarget(1, 1), fb = (t) => renderer.properties.get(t).__webglFramebuffer; let copia = null, chiave = '', incolla = false;
  cam.position.set(0, -900, 0); cam.layers.set(STRATO); cam.updateMatrixWorld(); sun.layers.enable(STRATO); sun.target.layers.enable(STRATO); for (const m of fissi) { m.layers.enable(STRATO); m.castShadow = false; }
  const travasa = (da, a) => { /* three 記的「目前讀哪張」會過期，所以直接綁，用完綁回來 */ renderer.state.bindFramebuffer(gl.FRAMEBUFFER, fb(a)); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(da)); const n = S.mapSize.x; gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(a)); };
  S.updateMatrices = (l, v) => { su(l, v); if (incolla) travasa(copia, S.map); };
  function salva() {
    const vis = fissi.map((m) => m.visible), l = PX.ombra; PX.ombra = 2; for (const m of fissi) m.visible = m.castShadow = true; incolla = false; renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(punto); renderer.render(scene, cam); PX.ombra = l; fissi.forEach((m, i) => { m.castShadow = false; m.visible = vis[i]; });
    if (!copia) { copia = S.map.clone(); renderer.initRenderTarget(copia); } travasa(S.map, copia); renderer.setRenderTarget(null); incolla = true;
  }
  return { fissi, update(ora, spesso) { // ora：這一格要不要更新影子；spesso：太陽正在動，不用每次都存
    const c = S.camera, p = sun.position, t = sun.target.position, k = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)},${t.x.toFixed(2)},${t.z.toFixed(2)},${c.right},${c.far}`;
    if (k !== chiave) { if (chiave && !spesso) { renderer.shadowMap.needsUpdate = false; return; } chiave = k; salva(); ora = true; } renderer.shadowMap.needsUpdate = ora; } };
}
