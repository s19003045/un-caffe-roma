// 主程式：場景、鏡頭、日夜切換、每一格要做的事
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Builder, Quads, bake, cells, texMat, V, clamp, ease, lerp } from './kit.js';
import * as tx from './textures.js';
import { buildCaffe } from './caffe.js';
import { buildTown } from './town.js';
import { makeLight } from './light.js';
import { makePost } from './post.js';
import { makeLife } from './life.js';
import { makeProp } from './props.js';
import { LOOK, dress } from './cast.js';
import { Stage } from './stage.js';
import { DAY, NIGHT } from './script.js';
import { DOOR, SIDE, ROOM } from './plan.js';
import { makeUI } from './ui.js';
import { makeAudio } from './audio.js';
import { makeRitual } from './ritual.js';
import { makeTouch } from './touch.js';
import { makeWalk } from './walk.js';
import * as lens from './lens.js';
import { makeVolo, LIBERO } from './volo.js';
import { makeBraccio, arco } from './braccio.js';
import { makeDettaglio, PX } from './dettaglio.js';
import { makeOmbre } from './ombre.js';

const Q = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, $ = (s) => document.querySelector(s), body = document.body;
const canvas = $('#scene'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; /* 由近到遠畫，被擋住的地方就不用再算；描邊排在後面 */ renderer.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || (a.material.side === THREE.BackSide) - (b.material.side === THREE.BackSide) || (a.object.userData.d ?? 0) - (b.object.userData.d ?? 0) || a.material.id - b.material.id || a.z - b.z || a.id - b.id); renderer.autoClear = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.08, 900), post = makePost(renderer);
const reg = { lamps: [], steam: [], bulbs: [], lucine: [], glowSpots: [], tint: [], tick: [], city: { near: new Builder(), mid: new Builder(), far: new Builder(), lit: new Builder(), roof: new Quads() } };
buildCaffe(scene, reg); buildTown(scene, reg);
// 咖啡館拆成店內、店外兩種小格，看不到的那邊就不畫
const celle = bake(reg.cafe, ([x0, y0, z0, x1, y1, z1]) => { const d = x0 > -5.35 && x1 < 5.35 && z0 > -5.75 && z1 < 4.75 && y1 < 4.7, l = d ? 2.7 : 5; return `${d ? 'd' : 'f'}${Math.floor((x0 + x1) / 2 / l)}|${Math.floor((z0 + z1) / 2 / l)}${d ? '' : `|${y0 > 4.6 ? 1 : 0}`}`; });
const fermi = celle.map(([, m]) => m);
{ const C = reg.city, G = [cells(C.near, 8), cells(C.mid, 24, { outline: false }), cells(C.far, 60, { outline: false })], tetti = C.roof.build(texMat(tx.tiles)); scene.add(...G, tetti); fermi.push(tetti, ...G.flatMap((g) => g.children)); reg.litMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: true }); reg.litMesh = C.lit.build({ mat: reg.litMat, outline: false, cast: false, receive: false, bake: false }); scene.add(reg.litMesh); }

// 店外的零件列一張表：人在店裡時，只畫從門洞看得到的
scene.updateMatrixWorld(true); const outer = []; scene.traverse((m) => { if (!m.isMesh || m === reg.litMesh || (m.parent?.isMesh)) return; let o = m; while (o) { if (o === reg.cafe || o.userData.live) return; o = o.parent; } m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld); if (s.radius < 70) outer.push([m, s]); });
const inner = []; for (const [k, m] of celle) { m.geometry.computeBoundingSphere(); (k[0] === 'd' ? inner : outer).push([m, m.geometry.boundingSphere]); }
const holes = [[[DOOR.x - DOOR.half, 0], [DOOR.x + DOOR.half, 0], [DOOR.x + DOOR.half, 3.45], [DOOR.x - DOOR.half, 3.45]].map(([x, y]) => V(x, y, ROOM.z1)), [[SIDE.z + SIDE.half, 0], [SIDE.z - SIDE.half, 0], [SIDE.z - SIDE.half, 3.35], [SIDE.z + SIDE.half, 3.35]].map(([z, y]) => V(ROOM.x1, y, z))];
const e1 = V(), e2 = V(), nrm = V(), mid = V(), through = (c, s) => holes.some((h) => { mid.copy(h[0]).add(h[2]).multiplyScalar(0.5).sub(c); return h.every((p, i) => { nrm.crossVectors(e1.copy(p).sub(c), e2.copy(h[(i + 1) % 4]).sub(c)).normalize(); if (nrm.dot(mid) < 0) nrm.negate(); return nrm.dot(e1.copy(s.center).sub(c)) > -s.radius; }); });

const light = makeLight(scene, reg), fig = {}, props = {}; for (const n in LOOK) fig[n] = dress(n, LOOK[n]); for (const S of [DAY, NIGHT]) for (const [n, [kind]] of Object.entries(S.items)) props[n] ??= makeProp(kind);
const stage = new Stage(scene, reg, fig, props), life = makeLife(scene, reg), audio = makeAudio(), ui = makeUI(); audio.via.nasone = reg.via.punti.nasone; audio.via.orologi = reg.via.pt('E1', 1.1, 0.4); let within = false; const room = (p) => Math.abs(p.x) < 5.4 && p.z < 4.9 && p.z > -5.8; stage.seen = life.crowd.seen = (b) => walk.gate || room(b.center) === within || through(camera.position, b);

// ---- 從哪裡看 ----
// p 鏡頭、t 看著哪、f 視角、r 影子範圍、c 影子中心、az 左右能轉多少、po 上下、di 遠近、follow 跟著說話的人
// p 鏡頭在哪、t 繞著哪裡轉（也是看著的地方）、di 最近和最遠（公尺）、po 俯仰的範圍；每個視角都能轉一整圈
export const VIEWS = {
  city: { p: [36, 25, 56], t: [5.64, 14.65, 23.34], f: 44, r: 52, c: [-3, 14], free: true, every: 6 }, // 可以繞一整圈，範圍在 volo.js
  piazza: { p: [17, 6.5, 32], t: [8.9, 4.925, 20.3], f: 42, r: 30, c: [3, 16], giro: true, po: [0.35, 1.6], di: [1.6, 18], every: 3 },
  corner: { p: [10.8, 4.5, 13.6], t: [4.14, 3.69, 9.28], f: 50, r: 18, c: [0, 7], giro: true, po: [0.4, 1.68], di: [1.4, 11.5], every: 3 },
  caffe: { p: [0.95, 1.78, -5.3], t: [0.35, 1.172, -0.58], f: 50, r: 9, c: [0, 0], giro: true, po: [0.8, 1.62], di: [0.9, 5.2], every: 2, follow: 0.2, inside: true, m: { p: [0.55, 1.72, -4.3], t: [0.235, 1.3, -0.31] } },
  banco: { p: [-0.35, 1.6, -2.1], t: [-1.88, 1.348, -0.54], f: 46, r: 9, c: [0, 0], giro: true, po: [0.8, 1.62], di: [0.8, 3.2], every: 2, follow: 0.12, inside: true },
  walk: { f: 54, r: 20, c: [4, 8], every: 3 }, // 第一人稱，鏡頭在 walk.js
};
const ctl = new OrbitControls(camera, canvas); Object.assign(ctl, { enablePan: false, enableDamping: true, dampingFactor: 0.07, rotateSpeed: 0.38, zoomSpeed: 0.6 }); let view = 'corner', base = V(), touched = -99, now = 0, move = null, wide = 1;
const fovFor = (f) => { const a = camera.aspect, k = Math.tan((f * Math.PI) / 360); return (Math.atan(k * Math.max(1, Math.min(1.75, 1.5 / a))) * 360) / Math.PI; };
const limit = (on, s = VIEWS[view], t = base, p = camera.position) => { braccio.stop(); if (!on) { Object.assign(ctl, { minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI, minDistance: 0, maxDistance: Infinity }); return; } if (s.free) { Object.assign(ctl, LIBERO); return; } Object.assign(ctl, { enablePan: false, rotateSpeed: s.giro ? 0.55 : 0.38, zoomSpeed: 0.6 }); if (s.giro) { Object.assign(ctl, { minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity, minPolarAngle: s.po[0], maxPolarAngle: s.po[1], minDistance: s.di[0], maxDistance: s.di[1] }); return; } const a = Math.atan2(p.x - t.x, p.z - t.z), d = p.distanceTo(t); Object.assign(ctl, { minAzimuthAngle: a - s.az, maxAzimuthAngle: a + s.az, minPolarAngle: s.po[0], maxPolarAngle: s.po[1], minDistance: d * s.di[0], maxDistance: d * s.di[1] }); if (ctl.minAzimuthAngle < -Math.PI) ctl.minAzimuthAngle += Math.PI * 2; if (ctl.maxAzimuthAngle > Math.PI) ctl.maxAzimuthAngle -= Math.PI * 2; };
const braccio = makeBraccio(scene, camera, ctl, reg.city.mura, new Set([life.bike, life.cat, life.birds, reg.nightStool, camera, ...Object.values(props)])), isIn = (p) => Math.abs(p.x) < 5.3 && p.z < 4.7 && p.z > -5.7 && p.y < 4.5;
const setView = (n) => { const v = VIEWS[n]; view = n; light.focus(v.c[0], v.c[1], v.r); ui.view(n); };
let dragged = false, dodge = null, dodgeAt = 0; const home = V(); const settle = (p, t, f, s) => { braccio.stop(); ctl.enableDamping = false; ctl.update(); ctl.enableDamping = true; /* 把還沒滑完的慣性清掉 */ home.copy(p); dragged = false; dodge = null; camera.position.copy(p); base.copy(t); ctl.target.copy(t); wide = f; camera.fov = fovFor(f); camera.updateProjectionMatrix(); limit(true, s, t, p); ctl.enabled = true; ctl.update(); };
const quatAt = (p, t) => { const m = new THREE.Matrix4().lookAt(p, t, V(0, 1, 0)); return new THREE.Quaternion().setFromRotationMatrix(m); };
// 鏡頭沿著一串點走過去；每個點是 [位置, 看著哪, 視角]
function fly(keys, dur, { curve = ease } = {}) {
  ctl.enabled = false; limit(false); const P = [camera.position.clone(), ...keys.map((k) => V(...k[0]))], q = [camera.quaternion.clone(), ...keys.map((k) => quatAt(V(...k[0]), V(...k[1])))], F = [wide, ...keys.map((k) => k[2] ?? wide)]; move?.done(false); const path = P.length > 2 ? new THREE.CatmullRomCurve3(P, false, 'centripetal') : new THREE.LineCurve3(...P), D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.max(0.35, P[i].distanceTo(P[i - 1]))); const L = D.at(-1);
  return new Promise((done) => { move = { t: 0, dur: calm ? Math.min(dur, 0.4) : dur, step(dt) { this.t += dt; const u = curve(clamp(this.t / this.dur)) * L; let i = 1; while (i < D.length - 1 && D[i] < u) i++; const k = (u - D[i - 1]) / (D[i] - D[i - 1]); path.getPoint((i - 1 + k) / (P.length - 1), camera.position); camera.quaternion.slerpQuaternions(q[i - 1], q[i], ease(k)); wide = lerp(F[i - 1], F[i], k); if (this.t >= this.dur) { move = null; done(true); } }, done }; });
}
// 從俯瞰離開、或再按一次「城市」：先沿著圓弧轉回原本的位置，不會直直穿過房子
const posa = (n) => { const s = VIEWS[n]; return camera.aspect < 0.8 && s.m ? { ...s, ...s.m } : s; };
const volo = makeVolo(camera, ctl, light, VIEWS.city), rientro = () => { const v = VIEWS[view], q = V(), h = v.giro && posa(view), a = (ctl.enabled || move?.volo) && (v.free ? volo.torna(calm) : h ? arco(camera.position, ctl.target, V(...h.p), V(...h.t), calm) : null), r = a && !v.free ? { dur: a.dur, step: (u, dt) => { if (!braccio.on) braccio.start(); braccio.metti(a.step(u, q), ctl.target, !!v.inside, v.inside ? heads(null) : [], true, dt); } } : a; if (!r) return true; ctl.enabled = false; limit(false); move?.done(false); return new Promise((done) => { let a = 0; move = { volo: true, done, step(dt) { a += dt; r.step(ease(clamp(a / r.dur)), dt); if (a >= r.dur) { move = null; done(true); } } }; }); };
// 轉過以後，直直走到下一個位置會不會撞到東西
const dritto = (...q) => !dragged || q.every((b, i) => braccio.libero(i ? q[i - 1] : camera.position, b, isIn(camera.position)));
let hop = 0; const fade = (to, dur = 0.4) => tween(dur, (k) => { post.mix.uniforms.fade.value = lerp(fade.from, to, k); }, () => { fade.from = post.mix.uniforms.fade.value; }); fade.from = 0;
const jobs = new Set(); function tween(dur, f, start) { start?.(); return new Promise((ok) => { const j = { t: 0, f, dur: Math.max(dur, 0.001), ok }; jobs.add(j); }); }
async function goTo(n, { dur, snap } = {}) {
  if (!VIEWS[n]) return; if (n === 'walk') return stroll({ snap }); walk.stop(); follow = null; const me = ++hop, s = posa(n), p = V(...s.p), t = V(...s.t); ui.card(null); if (snap) { move?.done(false); move = null; setView(n); settle(p, t, s.f, s); return; }
  const giro = view === n && !dur && s.giro && dragged; /* 轉過以後再按一次同一個視角，沿著圓弧回到原本的構圖 */ const inNow = isIn(camera.position), swap = inNow !== !!s.inside; if (view === 'city' || giro || (!swap && !inNow && !dritto(p))) { ui.view(n); await rientro(); if (me !== hop) return; if (n === view) { settle(p, t, s.f, s); return; } }
  if (swap && !calm) { // 進出店門：靠近、暗一下、換到另一邊
    ui.view(n); const near = inNow ? [[lerp(camera.position.x, 0.7, 0.4), 1.7, lerp(camera.position.z, 3.6, 0.4)], [0.9, 1.6, 7], 52] : [[lerp(camera.position.x, 0.9, 0.35), lerp(camera.position.y, 1.8, 0.35), lerp(camera.position.z, 6, 0.35)], [0.6, 1.5, 0], 46]; const [a0, b0] = near.slice(0, 2).map((c) => V(...c)), va = dritto(a0, a0.clone().lerp(b0, 0.45)); if (va) fly([near], 1.1, { curve: (k) => k * k }); else ctl.enabled = false; await fade(1, va ? 0.95 : 0.6); if (me !== hop) return; move?.done(false); move = null; setView(n); const a = p.clone().lerp(t, -0.16); if (s.inside) { a.z = Math.max(a.z, -5.42); } camera.position.copy(a); camera.quaternion.copy(quatAt(a, t)); wide = s.f + 3; fade(0, 0.8); }
  else setView(n); await fly([...(inNow && !swap && dragged ? lens.over(camera.position, p).map((q) => [q.toArray(), s.t, s.f]) : []), [s.p, s.t, s.f]], dur ?? (swap ? 1.8 : 2.6)); if (me === hop) settle(p, t, s.f, s);
}
// 走進去：鏡頭降到眼睛的高度，換成自己走
async function stroll({ snap, at } = {}) {
  if (walk.on) return; const me = ++hop; follow = null; ui.card(null); audio.begin(); if (!snap && view === 'city') { await rientro(); if (me !== hop) return; } const high = camera.position.y > 12; move?.done(false); move = null; ctl.enabled = false; limit(false); setView('walk'); body.classList.add('walking'); const pose = walk.ready(at);
  if (snap) app.place(...pose); else if ((at || !isIn(camera.position) || camera.position.distanceTo(V(...pose[0])) < 2.5) && dritto(V(...pose[0]))) await fly(high ? [[[16, 8, 27], [0, 2, 5], 48], pose] : [pose], at ? 0.9 : high ? 3 : 1.8); else { await fade(1, 0.4); if (me === hop) app.place(...pose); fade(0, 0.6); } if (me === hop) walk.start();
}
// 走到某個人身邊
let follow = null, lift = 0, stuck = 0, checkAt = 0; const heads = (me) => Object.entries(fig).filter(([n, f]) => n !== me && f.on).map(([, f]) => f.eye());
const aim = (name) => { const f = fig[name], cat = name === 'briciola', h = cat ? V().copy(life.cat.position).add(V(0, 0.3, 0)) : f.eye(), tall = camera.aspect < 0.8; return { h, ...lens.best({ h, yaw: cat ? life.cat.rotation.y : f.root.rotation.y, from: camera.position, others: heads(name), far: cat ? (tall ? 1.15 : 1.25) : tall ? 1.45 : 1.7, low: cat ? 0.1 : 0.34 }) }; };
async function visit(name) {
  const cat = name === 'briciola', f = fig[name]; if (!cat && !f?.on) return; if (walk.on) return walk.meet(name); if (cat && follow === name && !move) return touch.pet();
  if (!isIn(camera.position)) { await goTo('caffe'); if (!isIn(camera.position)) return; } const me = ++hop; follow = name; ui.card(name); if (await approach(name, me) && cat) touch.pet();
}
// 直的畫面下半部是介紹卡，把人往上移
async function approach(name, me, dur = 1.7) { const { h, p } = aim(name), D = p.distanceTo(h); lift = camera.aspect < 0.8 ? D * (name === 'briciola' ? 0.05 : 0.2) : 0; const t = h.clone(); t.y -= lift; await fly([...lens.over(camera.position, p), p].map((q) => [q.toArray(), t.toArray(), 44]), dur); if (me !== hop) return false; settle(p, t, 44, { giro: true, po: [0.8, 1.62], di: [0.9, 2.3] }); stuck = 0; return true; }
// ---- 早晨與夜晚 ----
let k = 0, goal = 0, loaded = -1, shift = 0; const showFor = (n) => { if (loaded === n) return; loaded = n; reg.nightStool.visible = !!n; stage.load(n ? NIGHT : DAY); stage.seek(n ? 2 : 3); body.classList.toggle('night', !!n); ui.time(n); audio.night(n); walk.shift(); };
async function setTime(n, snap) { goal = n; if (snap) { k = n; showFor(n); return; } if (n !== loaded && isIn(camera.position)) { shift = 1; await fade(1, 0.7); k = n; showFor(n); if (n) light.flockGo(); await fade(0, 1.2); shift = 0; } else light.flockGo(); }

// ---- 效能：跑不動就一級一級降 ----
// 解析度：大螢幕先限制總點數，不然畫面越大越卡；還是慢就一級一級降，順了再試著升回來
const tier = [1, 0.84, 0.7, 0.58], PUNTI = 2.1e6; let lv = 0, slow = 0, fast = 0, frames = 0, acc = 0, giri = 0, tetto = 0, ms0 = 0, fermo = false;
function size() { const w = innerWidth, h = innerHeight, dp = devicePixelRatio || 1, r = Math.max(Math.min(dp, 1.75, Math.sqrt(PUNTI / (w * h))), Math.min(dp, 1) * 0.7) * tier[lv]; renderer.setPixelRatio(r); renderer.setSize(w, h, false); post.size(w, h, r); post.on = lv < 3; camera.aspect = w / h; camera.fov = fovFor(wide); camera.updateProjectionMatrix(); } addEventListener('resize', size);
const livello = (n) => { lv = n; slow = fast = 0; size(); };
const pace = (dt) => {
  frames++; acc += dt; if (acc < 0.8) return; const ms = (acc / frames) * 1000; acc = frames = 0; if (fermo || giri++ < 2 || document.visibilityState !== 'visible') return;
  slow = ms > 21 ? slow + 1 : 0; fast = ms < 17.6 ? fast + 1 : 0;
  if (lv === 3 && slow >= 2 && ms > ms0 * 0.88) { fermo = true; livello(1); return; } /* 降到底也沒變快：不是點數的問題（例如手機省電模式只給 30 格），就不要白白變糊 */
  if (slow >= 2 && lv < 3) { if (!lv) ms0 = ms; tetto = lv + 1; livello(lv + (ms > 40 && lv < 2 ? 2 : 1)); } else if (fast >= 12 && lv && tetto < 9) { if (lv <= tetto) tetto = 9; livello(lv - 1); } /* 只再試一次，免得一直變來變去 */
};

const dett = makeDettaglio(scene, camera), ombre = makeOmbre(renderer, scene, light.sun, fermi);
const app = { scene, camera, ctl, braccio, dett, reg, light, post, renderer, THREE, stage, life, audio, ui, fig, VIEWS, fly, fade, tween, goTo, stroll, inside: () => isIn(camera.position), setTime, settle, setView, calm, move: (v) => { move?.done(false); move = v; }, place(p, t, f) { ctl.enabled = false; limit(false); camera.position.set(...p); camera.quaternion.copy(quatAt(V(...p), V(...t))); wide = f; camera.fov = fovFor(f); camera.updateProjectionMatrix(); }, cup: null, $, get night() { return goal; }, get k() { return k; }, get view() { return view; }, get now() { return now; }, onFrame: new Set(), quatAt, get level() { return lv; } }; window.app = app;
app.visit = visit; const touch = (app.touch = makeTouch({ scene, camera, reg, life, audio, calm, stage: { get night() { return loaded === 1; } } })), walk = (app.walk = makeWalk(app, touch)), ritual = (app.ritual = makeRitual(app));

// 正在看的人走開了、或被別人擋住了，換個角度；離開店裡就退回來
function watch() { if (!follow || now < checkAt) return; checkAt = now + 0.6; if (follow !== 'briciola' && !fig[follow].on) { follow = null; ui.card(null); goTo(view, { dur: 1.8 }); return; } if (now - touched < 4) { stuck = 0; return; } const a = aim(follow); stuck = lens.blocked(camera.position, a.h, heads(follow), follow === 'briciola' ? 0.1 : 0.34) > a.n ? stuck + 1 : 0; if (stuck > 1) { checkAt = now + 6; approach(follow, ++hop, 1.5); } }
let frame = 0; const spot = V(), cups = [];
function step(dt, draw = true) {
  now += dt; frame++; for (const j of jobs) { j.t += dt; const u = clamp(j.t / j.dur); j.f(u); if (u >= 1) { jobs.delete(j); j.ok(); } }
  if (!shift && k !== goal) { const d = calm ? 9 : dt / 7.5; k = goal > k ? Math.min(goal, k + d) : Math.max(goal, k - d); if ((k > 0.5) !== !!loaded) showFor(k > 0.5 ? 1 : 0); }
  if (move) { move.step(dt); camera.fov = fovFor(wide); camera.updateProjectionMatrix(); }
  else if (ctl.enabled && VIEWS[view].free) volo.update();
  else if (ctl.enabled) { const v = VIEWS[view]; if (v.inside && !follow && !dragged) { if (now >= dodgeAt) { dodgeAt = now + 0.3; dodge = lens.stand(home, base, heads(null), camera.fov, camera.aspect, dodge ?? home); } if (dodge) camera.position.lerp(dodge, 1 - Math.exp(-dt * 2.2)); } if (v.follow && !ctl.lock) { spot.copy(base); if (now - touched > 5 && stage.talk[0] && !follow) { const w = v.follow * (camera.aspect < 0.8 ? 3.4 : 1); stage.head(stage.talk[0].who, e1); spot.lerp(e1.setY(lerp(base.y, e1.y, 0.5)), Math.min(0.7, w)); } else if (follow && fig[follow]?.on) fig[follow].eye(spot).y -= lift; ctl.target.lerp(spot, 1 - Math.exp(-dt * 1.1)); } if (dragged && v.giro) { braccio.start(); braccio.update(!!v.inside, v.inside ? heads(null) : [], now - touched < 1.2, dt); const f = fovFor(wide + 20 * braccio.stretto); if (Math.abs(f - camera.fov) > 0.02) { camera.fov = f; camera.updateProjectionMatrix(); } if (v.inside) watch(); } else { ctl.update(); if (v.inside) { e1.copy(camera.position); lens.keepOut(camera.position, heads(null)); if (e1.distanceToSquared(camera.position) > 1e-8) camera.lookAt(ctl.target); watch(); } } }
  else if (walk.on) walk.update(dt);
  if (frame > 40 && !braccio.pronto) braccio.disegna(4, isIn(camera.position));
  for (const f of app.onFrame) f(dt, now);
  PX.v = (2.6 * Math.tan((camera.fov * Math.PI) / 360)) / innerHeight; PX.ombra = VIEWS[view].r > 12 ? 3 : 2; dett.update(frame < 3);
  const inside = (within = isIn(camera.position)), shown = inside || camera.position.length() < 48, gate = walk.gate; for (const [m, s] of outer) m.visible = !inside || gate || through(camera.position, s); for (const [m, s] of inner) m.visible = inside || gate || through(camera.position, s); reg.via.live.visible = !inside || gate; reg.litMesh.visible = reg.litMat.opacity > 0.01;
  if (shown) stage.update(dt, now, camera); else { stage.t = (stage.t + dt) % stage.show.len; stage.talk = []; for (const n in fig) fig[n].root.visible = false; for (const n in props) props[n].visible = false; }
  cups.length = 0; for (const it of stage.items) if (it.m.visible && /tazza|tazzone/.test(it.kind)) cups.push(it.m.position); if (app.cup) cups.push(app.cup); life.update(dt, now, camera, { k, inside, view, stage, cups }); reg.tick.forEach((f) => f(now)); light.update(k, now, dt, inside, walk.deep); if (reg.sign) reg.sign.material.color?.setScalar?.(1 + k * 0.5);
  post.mix.uniforms.night.value = k; post.glow = inside ? 0.27 : 0.42;  touch.update(dt); ui.bubbles(stage, touch.pops, camera, { inside, on: inside || view === 'corner' || view === 'walk', far: view === 'walk' ? 11 : 24, close: follow === 'briciola' || view === 'walk' }, body.classList.contains('ritual') || view !== 'city'); ui.now(stage, goal, view, view === 'walk' || follow || body.classList.contains('ritual') ? 0 : view === 'city' ? !girato.city && 2 : !girato.altri && 1); audio.tick(dt, { inside, city: view === 'city', at: camera.position, ride: life.ride, lever: stage.down }); if (draw) { renderer.info.reset(); ombre.update(frame % 2 === 0, k === goal || frame % 6 === 0); post.render(scene, camera); }
}
app.step = step; app.info = () => [renderer.info.render.calls, renderer.info.render.triangles];
const clock = new THREE.Clock(); let paused = Q.has('t'); app.run = () => { paused = false; clock.getDelta(); renderer.setAnimationLoop(loop); }; const loop = () => { const raw = clock.getDelta(); if (raw < 0.25) pace(raw); step(Math.min(raw, 0.1)); };

// ---- 按鈕與鍵盤 ----
ui.bind({
  view: (n) => { follow = null; goTo(n); }, time: () => setTime(goal ? 0 : 1), sound: () => ui.sound(audio.cycle()), order: () => { follow = null; ritual.start(); }, walk: () => stroll(), hide: (v) => body.classList.toggle('quiet', v), visit: (n) => visit(n), close: () => { if (follow) { follow = null; goTo(VIEWS[view].inside ? view : 'caffe', { dur: 1.5 }); } },
  here: (n) => (n === 'briciola' ? true : !!stage.track?.[n] && fig[n].on !== false),
}); ui.sound(audio.mode); addEventListener('pointerdown', () => audio.wake(), { once: true }); document.addEventListener('sound', (e) => ui.sound(e.detail));
let down = null, girato = {}; canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, e.timeStamp]; touched = now; }); addEventListener('pointermove', (e) => { if (!down) return; touched = now; if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) { dragged = true; girato[view === 'city' ? 'city' : 'altri'] = girato.altri = true; } }); addEventListener('wheel', () => { touched = now; dragged = true; }, { passive: true });
canvas.addEventListener('pointerup', (e) => { const d = down; down = null; if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 7 || e.timeStamp - d[2] > 500) return; if (body.classList.contains('ritual')) return ritual.tap(); if (body.classList.contains('quiet')) return ui.hide(false); if (view === 'city') return; const inside = isIn(camera.position), people = view === 'piazza' ? [] : Object.values(fig).filter((f) => f.on && f.root.visible).map((f) => f.hit); if (inside) people.push(...life.cat.children.filter((c) => c.userData.person)); const n = touch.tap(e.clientX, e.clientY, { inside, view, people, walk: walk.on ? walk.street : null }); if (walk.on) walk.tap(e.clientX, e.clientY, n); else if (typeof n === 'string') visit(n); });
addEventListener('keydown', (e) => { if (e.target.matches?.('input') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'm' || e.key === 'M') ui.sound(audio.cycle()); if (body.classList.contains('ritual')) { if (e.key === 'Escape' && ritual.running && document.querySelector('#receipt').hidden) ritual.quit(); return; } const n = '123456'.indexOf(e.key); if (n >= 0) goTo(Object.keys(VIEWS)[n]); if (e.key === 'n' || e.key === 'N') setTime(goal ? 0 : 1); if (e.key === 'h' || e.key === 'H') ui.hide(!body.classList.contains('quiet')); if (e.key === 'Escape' && !ui.escape() && walk.on) goTo(isIn(camera.position) ? 'caffe' : 'corner'); });
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); renderer.setAnimationLoop(null); location.reload(); });

const hr = new Date().getHours(), n0 = Q.has('k') ? +Q.get('k') : hr >= 5 && hr < 17 ? 0 : 1; size(); setTime(n0, true); goTo(Q.get('v') ?? 'corner', { snap: true }); renderer.compile(scene, camera); step(0.016); step(0.016);
// 測試用：網址加 ?t 可以停住時間，直接跳到某一刻
app.at = (v, n, t, cam) => { setTime(n, true); goTo(v, { snap: true }); if (cam) settle(V(...cam[0]), V(...cam[1]), cam[2] ?? 45, { az: 3, po: [0, 3.1], di: [0.1, 9] }); stage.seek(t - 0.5); for (let i = 0; i < 14; i++) step(1 / 28); return app.info(); };
requestAnimationFrame(() => { body.classList.remove('loading'); if (!paused) { app.run(); if (!Q.has('v')) intro(); } });
function intro() { const s = VIEWS.corner; camera.position.set(19, 9.5, 27); camera.quaternion.copy(quatAt(camera.position, V(-3, 3.2, 5))); const me = ++hop; fly([[s.p, s.t, s.f]], 5.5, { curve: (u) => 1 - (1 - u) ** 3 }).then((ok) => { if (ok && me === hop) settle(V(...s.p), V(...s.t), s.f, s); }); }
