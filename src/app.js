// 主程式：場景、鏡頭、日夜切換、每一格要做的事
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Builder, Quads, cells, texMat, V, clamp, ease, lerp } from './kit.js';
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

const Q = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, $ = (s) => document.querySelector(s), body = document.body;
const canvas = $('#scene'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; renderer.autoClear = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.08, 900), post = makePost(renderer);
const reg = { lamps: [], steam: [], bulbs: [], lucine: [], glowSpots: [], tint: [], tick: [], city: { near: new Builder(), mid: new Builder(), far: new Builder(), lit: new Builder(), roof: new Quads() } };
buildCaffe(scene, reg); buildTown(scene, reg);
{ const C = reg.city; scene.add(cells(C.near, 13), cells(C.mid, 24, { outline: false }), cells(C.far, 60, { outline: false }), C.roof.build(texMat(tx.tiles))); reg.litMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: true }); reg.litMesh = C.lit.build({ mat: reg.litMat, outline: false, cast: false, receive: false, bake: false }); scene.add(reg.litMesh); }

// 店外的零件列一張表：人在店裡時，只畫從門洞看得到的
scene.updateMatrixWorld(true); const outer = []; scene.traverse((m) => { if (!m.isMesh || m === reg.litMesh || (m.parent?.isMesh)) return; let o = m; while (o) { if (o === reg.cafe || o.userData.live) return; o = o.parent; } m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld); if (s.radius < 70) outer.push([m, s]); });
const holes = [[[DOOR.x - DOOR.half, 0], [DOOR.x + DOOR.half, 0], [DOOR.x + DOOR.half, 3.45], [DOOR.x - DOOR.half, 3.45]].map(([x, y]) => V(x, y, ROOM.z1)), [[SIDE.z + SIDE.half, 0], [SIDE.z - SIDE.half, 0], [SIDE.z - SIDE.half, 3.35], [SIDE.z + SIDE.half, 3.35]].map(([z, y]) => V(ROOM.x1, y, z))];
const e1 = V(), e2 = V(), nrm = V(), mid = V(), through = (c, s) => holes.some((h) => { mid.copy(h[0]).add(h[2]).multiplyScalar(0.5).sub(c); return h.every((p, i) => { nrm.crossVectors(e1.copy(p).sub(c), e2.copy(h[(i + 1) % 4]).sub(c)).normalize(); if (nrm.dot(mid) < 0) nrm.negate(); return nrm.dot(e1.copy(s.center).sub(c)) > -s.radius; }); });

const light = makeLight(scene, reg), fig = {}, props = {}; for (const n in LOOK) fig[n] = dress(n, LOOK[n]); for (const S of [DAY, NIGHT]) for (const [n, [kind]] of Object.entries(S.items)) props[n] ??= makeProp(kind);
const stage = new Stage(scene, reg, fig, props), life = makeLife(scene, reg), audio = makeAudio(), ui = makeUI(); audio.via.nasone = reg.via.punti.nasone; audio.via.orologi = reg.via.pt('E1', 1.1, 0.4); let within = false; const room = (p) => Math.abs(p.x) < 5.4 && p.z < 4.9 && p.z > -5.8; stage.seen = life.crowd.seen = (b) => walk.gate || room(b.center) === within || through(camera.position, b);

// ---- 從哪裡看 ----
// p 鏡頭、t 看著哪、f 視角、r 影子範圍、c 影子中心、az 左右能轉多少、po 上下、di 遠近、follow 跟著說話的人
export const VIEWS = {
  city: { p: [36, 25, 56], t: [-30, 2.5, -15], f: 44, r: 52, c: [-3, 14], az: 0.5, po: [1.12, 1.5], di: [0.82, 1.05], every: 6 },
  piazza: { p: [17, 6.5, 32], t: [-1, 3, 6], f: 42, r: 30, c: [3, 16], az: 0.55, po: [1.0, 1.55], di: [0.5, 1.1], every: 3 },
  corner: { p: [10.8, 4.5, 13.6], t: [-4, 2.7, 4.0], f: 50, r: 18, c: [0, 7], az: 0.42, po: [1.05, 1.6], di: [0.55, 1.15], every: 3 },
  caffe: { p: [0.95, 1.78, -5.3], t: [0.2, 1.02, 0.6], f: 50, r: 9, c: [0, 0], az: 0.5, po: [1.05, 1.62], di: [0.35, 1.05], every: 2, follow: 0.2, inside: true, m: { p: [0.55, 1.72, -4.3], t: [0.1, 1.12, 1.4] } },
  banco: { p: [-0.35, 1.6, -2.1], t: [-2.9, 1.18, 0.5], f: 46, r: 9, c: [0, 0], az: 0.75, po: [1.05, 1.6], di: [0.5, 1.1], every: 2, follow: 0.12, inside: true },
  walk: { f: 54, r: 20, c: [4, 8], every: 3 }, // 第一人稱，鏡頭在 walk.js
};
const ctl = new OrbitControls(camera, canvas); Object.assign(ctl, { enablePan: false, enableDamping: true, dampingFactor: 0.07, rotateSpeed: 0.38, zoomSpeed: 0.6 }); let view = 'corner', base = V(), touched = -99, now = 0, move = null, wide = 1;
const fovFor = (f) => { const a = camera.aspect, k = Math.tan((f * Math.PI) / 360); return (Math.atan(k * Math.max(1, Math.min(1.75, 1.5 / a))) * 360) / Math.PI; };
const limit = (on, s = VIEWS[view], t = base, p = camera.position) => { if (!on) { Object.assign(ctl, { minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI, minDistance: 0, maxDistance: Infinity }); return; } const a = Math.atan2(p.x - t.x, p.z - t.z), d = p.distanceTo(t); Object.assign(ctl, { minAzimuthAngle: a - s.az, maxAzimuthAngle: a + s.az, minPolarAngle: s.po[0], maxPolarAngle: s.po[1], minDistance: d * s.di[0], maxDistance: d * s.di[1] }); if (ctl.minAzimuthAngle < -Math.PI) ctl.minAzimuthAngle += Math.PI * 2; if (ctl.maxAzimuthAngle > Math.PI) ctl.maxAzimuthAngle -= Math.PI * 2; };
const isIn = (p) => Math.abs(p.x) < 5.3 && p.z < 4.7 && p.z > -5.7 && p.y < 4.5;
const setView = (n) => { const v = VIEWS[n]; view = n; light.focus(v.c[0], v.c[1], v.r); ui.view(n); };
let dragged = false, dodge = null, dodgeAt = 0; const home = V(); const settle = (p, t, f, s) => { home.copy(p); dragged = false; dodge = null; camera.position.copy(p); base.copy(t); ctl.target.copy(t); wide = f; camera.fov = fovFor(f); camera.updateProjectionMatrix(); limit(true, s, t, p); ctl.enabled = true; ctl.update(); };
const quatAt = (p, t) => { const m = new THREE.Matrix4().lookAt(p, t, V(0, 1, 0)); return new THREE.Quaternion().setFromRotationMatrix(m); };
// 鏡頭沿著一串點走過去；每個點是 [位置, 看著哪, 視角]
function fly(keys, dur, { curve = ease } = {}) {
  ctl.enabled = false; limit(false); const P = [camera.position.clone(), ...keys.map((k) => V(...k[0]))], q = [camera.quaternion.clone(), ...keys.map((k) => quatAt(V(...k[0]), V(...k[1])))], F = [wide, ...keys.map((k) => k[2] ?? wide)]; move?.done(false); const path = P.length > 2 ? new THREE.CatmullRomCurve3(P, false, 'centripetal') : new THREE.LineCurve3(...P), D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.max(0.35, P[i].distanceTo(P[i - 1]))); const L = D.at(-1);
  return new Promise((done) => { move = { t: 0, dur: calm ? Math.min(dur, 0.4) : dur, step(dt) { this.t += dt; const u = curve(clamp(this.t / this.dur)) * L; let i = 1; while (i < D.length - 1 && D[i] < u) i++; const k = (u - D[i - 1]) / (D[i] - D[i - 1]); path.getPoint((i - 1 + k) / (P.length - 1), camera.position); camera.quaternion.slerpQuaternions(q[i - 1], q[i], ease(k)); wide = lerp(F[i - 1], F[i], k); if (this.t >= this.dur) { move = null; done(true); } }, done }; });
}
let hop = 0; const fade = (to, dur = 0.4) => tween(dur, (k) => { post.mix.uniforms.fade.value = lerp(fade.from, to, k); }, () => { fade.from = post.mix.uniforms.fade.value; }); fade.from = 0;
const jobs = new Set(); function tween(dur, f, start) { start?.(); return new Promise((ok) => { const j = { t: 0, f, dur: Math.max(dur, 0.001), ok }; jobs.add(j); }); }
async function goTo(n, { dur, snap } = {}) {
  if (!VIEWS[n]) return; if (n === 'walk') return stroll({ snap }); walk.stop(); follow = null; const me = ++hop, s0 = VIEWS[n], s = camera.aspect < 0.8 && s0.m ? { ...s0, ...s0.m } : s0, p = V(...s.p), t = V(...s.t); ui.card(null); if (snap) { move?.done(false); move = null; setView(n); settle(p, t, s.f, s); return; }
  const inNow = isIn(camera.position), swap = inNow !== !!s.inside; if (swap && !calm) { // 進出店門：靠近、暗一下、換到另一邊
    ui.view(n); const near = inNow ? [[lerp(camera.position.x, 0.7, 0.4), 1.7, lerp(camera.position.z, 3.6, 0.4)], [0.9, 1.6, 7], 52] : [[lerp(camera.position.x, 0.9, 0.35), lerp(camera.position.y, 1.8, 0.35), lerp(camera.position.z, 6, 0.35)], [0.6, 1.5, 0], 46]; fly([near], 1.1, { curve: (k) => k * k }); await fade(1, 0.95); if (me !== hop) return; move?.done(false); move = null; setView(n); const a = p.clone().lerp(t, -0.16); if (s.inside) { a.z = Math.max(a.z, -5.42); } camera.position.copy(a); camera.quaternion.copy(quatAt(a, t)); wide = s.f + 3; fade(0, 0.8); }
  else setView(n); await fly([[s.p, s.t, s.f]], dur ?? (swap ? 1.8 : 2.6)); if (me === hop) settle(p, t, s.f, s);
}
// 走進去：鏡頭降到眼睛的高度，換成自己走
async function stroll({ snap, at } = {}) {
  if (walk.on) return; const me = ++hop, high = camera.position.y > 12; follow = null; ui.card(null); move?.done(false); move = null; ctl.enabled = false; limit(false); audio.begin(); setView('walk'); body.classList.add('walking'); const pose = walk.ready(at);
  if (snap) app.place(...pose); else if (at || !isIn(camera.position) || camera.position.distanceTo(V(...pose[0])) < 2.5) await fly(high ? [[[16, 8, 27], [0, 2, 5], 48], pose] : [pose], at ? 0.9 : high ? 3 : 1.8); else { await fade(1, 0.4); if (me === hop) app.place(...pose); fade(0, 0.6); } if (me === hop) walk.start();
}
// 走到某個人身邊
let follow = null, lift = 0, stuck = 0, checkAt = 0; const heads = (me) => Object.entries(fig).filter(([n, f]) => n !== me && f.on).map(([, f]) => f.eye());
const aim = (name) => { const f = fig[name], cat = name === 'briciola', h = cat ? V().copy(life.cat.position).add(V(0, 0.3, 0)) : f.eye(), tall = camera.aspect < 0.8; return { h, ...lens.best({ h, yaw: cat ? life.cat.rotation.y : f.root.rotation.y, from: camera.position, others: heads(name), far: cat ? (tall ? 1.15 : 1.25) : tall ? 1.45 : 1.7, low: cat ? 0.1 : 0.34 }) }; };
async function visit(name) {
  const cat = name === 'briciola', f = fig[name]; if (!cat && !f?.on) return; if (walk.on) return walk.meet(name); if (cat && follow === name && !move) return touch.pet();
  if (!isIn(camera.position)) { await goTo('caffe'); if (!isIn(camera.position)) return; } const me = ++hop; follow = name; ui.card(name); if (await approach(name, me) && cat) touch.pet();
}
// 直的畫面下半部是介紹卡，把人往上移
async function approach(name, me, dur = 1.7) { const { h, p } = aim(name), D = p.distanceTo(h); lift = camera.aspect < 0.8 ? D * (name === 'briciola' ? 0.05 : 0.2) : 0; const t = h.clone(); t.y -= lift; await fly([...lens.over(camera.position, p), p].map((q) => [q.toArray(), t.toArray(), 44]), dur); if (me !== hop) return false; settle(p, t, 44, { az: 0.8, po: [0.8, 1.62], di: [0.6, 1.15] }); stuck = 0; return true; }
// ---- 早晨與夜晚 ----
let k = 0, goal = 0, loaded = -1, shift = 0; const showFor = (n) => { if (loaded === n) return; loaded = n; reg.nightStool.visible = !!n; stage.load(n ? NIGHT : DAY); stage.seek(n ? 2 : 3); body.classList.toggle('night', !!n); ui.time(n); audio.night(n); walk.shift(); };
async function setTime(n, snap) { goal = n; if (snap) { k = n; showFor(n); return; } if (n !== loaded && isIn(camera.position)) { shift = 1; await fade(1, 0.7); k = n; showFor(n); if (n) light.flockGo(); await fade(0, 1.2); shift = 0; } else light.flockGo(); }

// ---- 效能：跑不動就一級一級降 ----
const tier = [1, 0.82, 0.68, 0.56]; let lv = innerWidth * innerHeight * Math.min(devicePixelRatio, 1.75) ** 2 > 5.5e6 ? 1 : 0, slow = 0, frames = 0, acc = 0;
function size() { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, 1.75) * tier[lv]; renderer.setPixelRatio(r); renderer.setSize(w, h, false); post.size(w, h, r); post.on = lv < 3; camera.aspect = w / h; camera.fov = fovFor(wide); camera.updateProjectionMatrix(); } addEventListener('resize', size);
const pace = (dt) => { frames++; acc += dt; if (acc < 1.6) return; const ms = (acc / frames) * 1000; acc = frames = 0; slow = ms > 22 ? slow + 1 : 0; if (slow >= 3 && lv < 3 && document.visibilityState === 'visible') { lv++; slow = 0; size(); } };

const app = { scene, camera, reg, light, post, renderer, THREE, stage, life, audio, ui, fig, VIEWS, fly, fade, tween, goTo, stroll, inside: () => isIn(camera.position), setTime, settle, setView, calm, move: (v) => { move?.done(false); move = v; }, place(p, t, f) { ctl.enabled = false; limit(false); camera.position.set(...p); camera.quaternion.copy(quatAt(V(...p), V(...t))); wide = f; camera.fov = fovFor(f); camera.updateProjectionMatrix(); }, cup: null, $, get night() { return goal; }, get k() { return k; }, get view() { return view; }, get now() { return now; }, onFrame: new Set(), quatAt, get level() { return lv; } }; window.app = app;
app.visit = visit; const touch = (app.touch = makeTouch({ scene, camera, reg, life, audio, calm, stage: { get night() { return loaded === 1; } } })), walk = (app.walk = makeWalk(app, touch)), ritual = (app.ritual = makeRitual(app));

// 正在看的人走開了、或被別人擋住了，換個角度；離開店裡就退回來
function watch() { if (!follow || now < checkAt) return; checkAt = now + 0.6; if (follow !== 'briciola' && !fig[follow].on) { follow = null; ui.card(null); goTo(view, { dur: 1.8 }); return; } if (now - touched < 4) { stuck = 0; return; } const a = aim(follow); stuck = lens.blocked(camera.position, a.h, heads(follow), follow === 'briciola' ? 0.1 : 0.34) > a.n ? stuck + 1 : 0; if (stuck > 1) { checkAt = now + 6; approach(follow, ++hop, 1.5); } }
let frame = 0; const spot = V(), cups = [];
function step(dt, draw = true) {
  now += dt; frame++; for (const j of jobs) { j.t += dt; const u = clamp(j.t / j.dur); j.f(u); if (u >= 1) { jobs.delete(j); j.ok(); } }
  if (!shift && k !== goal) { const d = calm ? 9 : dt / 7.5; k = goal > k ? Math.min(goal, k + d) : Math.max(goal, k - d); if ((k > 0.5) !== !!loaded) showFor(k > 0.5 ? 1 : 0); }
  if (move) { move.step(dt); camera.fov = fovFor(wide); camera.updateProjectionMatrix(); }
  else if (ctl.enabled) { const v = VIEWS[view]; if (v.inside && !follow && !dragged) { if (now >= dodgeAt) { dodgeAt = now + 0.3; dodge = lens.stand(home, base, heads(null), camera.fov, camera.aspect, dodge ?? home); } if (dodge) camera.position.lerp(dodge, 1 - Math.exp(-dt * 2.2)); } if (v.follow && !ctl.lock) { spot.copy(base); if (now - touched > 5 && stage.talk[0] && !follow) { const w = v.follow * (camera.aspect < 0.8 ? 3.4 : 1); stage.head(stage.talk[0].who, e1); spot.lerp(e1.setY(lerp(base.y, e1.y, 0.5)), Math.min(0.7, w)); } else if (follow && fig[follow]?.on) fig[follow].eye(spot).y -= lift; ctl.target.lerp(spot, 1 - Math.exp(-dt * 1.1)); } ctl.update(); if (v.inside) { e1.copy(camera.position); lens.keepOut(camera.position, heads(null)); if (e1.distanceToSquared(camera.position) > 1e-8) camera.lookAt(ctl.target); watch(); } }
  else if (walk.on) walk.update(dt);
  for (const f of app.onFrame) f(dt, now);
  const inside = (within = isIn(camera.position)), shown = inside || camera.position.length() < 48, gate = walk.gate; for (const [m, s] of outer) m.visible = !inside || gate || through(camera.position, s); reg.via.live.visible = !inside || gate; reg.litMesh.visible = reg.litMat.opacity > 0.01;
  if (shown) stage.update(dt, now, camera); else { stage.t = (stage.t + dt) % stage.show.len; stage.talk = []; for (const n in fig) fig[n].root.visible = false; for (const n in props) props[n].visible = false; }
  cups.length = 0; for (const it of stage.items) if (it.m.visible && /tazza|tazzone/.test(it.kind)) cups.push(it.m.position); if (app.cup) cups.push(app.cup); life.update(dt, now, camera, { k, inside, view, stage, cups }); reg.tick.forEach((f) => f(now)); light.update(k, now, dt, inside, walk.deep); if (reg.sign) reg.sign.material.color?.setScalar?.(1 + k * 0.5);
  post.mix.uniforms.night.value = k; post.glow = inside ? 0.27 : 0.42; renderer.shadowMap.needsUpdate = frame < 4 || frame % (VIEWS[view].every + (lv > 1 ? 2 : 0)) === 0; touch.update(dt); ui.bubbles(stage, touch.pops, camera, { inside, on: inside || view === 'corner' || view === 'walk', far: view === 'walk' ? 11 : 24, close: follow === 'briciola' || view === 'walk' }, body.classList.contains('ritual') || view !== 'city'); ui.now(stage, goal, view); audio.tick(dt, { inside, city: view === 'city', at: camera.position, ride: life.ride, lever: stage.down }); if (draw) { renderer.info.reset(); post.render(scene, camera); }
}
app.step = step; app.info = () => [renderer.info.render.calls, renderer.info.render.triangles];
const clock = new THREE.Clock(); let paused = Q.has('t'); app.run = () => { paused = false; clock.getDelta(); renderer.setAnimationLoop(loop); }; const loop = () => { const raw = clock.getDelta(); if (raw < 0.25) pace(raw); step(Math.min(raw, 0.1)); };

// ---- 按鈕與鍵盤 ----
ui.bind({
  view: (n) => { follow = null; goTo(n); }, time: () => setTime(goal ? 0 : 1), sound: () => ui.sound(audio.cycle()), order: () => { follow = null; ritual.start(); }, walk: () => stroll(), hide: (v) => body.classList.toggle('quiet', v), visit: (n) => visit(n), close: () => { if (follow) { follow = null; goTo(VIEWS[view].inside ? view : 'caffe', { dur: 1.5 }); } },
  here: (n) => (n === 'briciola' ? true : !!stage.track?.[n] && fig[n].on !== false),
}); ui.sound(audio.mode); addEventListener('pointerdown', () => audio.wake(), { once: true }); document.addEventListener('sound', (e) => ui.sound(e.detail));
let down = null; canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, e.timeStamp]; touched = now; }); addEventListener('pointermove', (e) => { if (!down) return; touched = now; if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) dragged = true; }); addEventListener('wheel', () => { touched = now; dragged = true; }, { passive: true });
canvas.addEventListener('pointerup', (e) => { const d = down; down = null; if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 7 || e.timeStamp - d[2] > 500) return; if (body.classList.contains('ritual')) return ritual.tap(); if (body.classList.contains('quiet')) return ui.hide(false); if (view === 'city') return; const inside = isIn(camera.position), people = view === 'piazza' ? [] : Object.values(fig).filter((f) => f.on && f.root.visible).map((f) => f.hit); if (inside) people.push(...life.cat.children.filter((c) => c.userData.person)); const n = touch.tap(e.clientX, e.clientY, { inside, view, people, walk: walk.on ? walk.street : null }); if (walk.on) walk.tap(e.clientX, e.clientY, n); else if (typeof n === 'string') visit(n); });
addEventListener('keydown', (e) => { if (e.target.matches?.('input') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'm' || e.key === 'M') ui.sound(audio.cycle()); if (body.classList.contains('ritual')) { if (e.key === 'Escape' && ritual.running && document.querySelector('#receipt').hidden) ritual.quit(); return; } const n = '123456'.indexOf(e.key); if (n >= 0) goTo(Object.keys(VIEWS)[n]); if (e.key === 'n' || e.key === 'N') setTime(goal ? 0 : 1); if (e.key === 'h' || e.key === 'H') ui.hide(!body.classList.contains('quiet')); if (e.key === 'Escape' && !ui.escape() && walk.on) goTo(isIn(camera.position) ? 'caffe' : 'corner'); });
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); renderer.setAnimationLoop(null); location.reload(); });

const hr = new Date().getHours(), n0 = Q.has('k') ? +Q.get('k') : hr >= 5 && hr < 17 ? 0 : 1; size(); setTime(n0, true); goTo(Q.get('v') ?? 'corner', { snap: true }); renderer.compile(scene, camera); step(0.016); step(0.016);
// 測試用：網址加 ?t 可以停住時間，直接跳到某一刻
app.at = (v, n, t, cam) => { setTime(n, true); goTo(v, { snap: true }); if (cam) settle(V(...cam[0]), V(...cam[1]), cam[2] ?? 45, { az: 3, po: [0, 3.1], di: [0.1, 9] }); stage.seek(t - 0.5); for (let i = 0; i < 14; i++) step(1 / 28); return app.info(); };
requestAnimationFrame(() => { body.classList.remove('loading'); if (!paused) { app.run(); if (!Q.has('v')) intro(); } });
function intro() { const s = VIEWS.corner; camera.position.set(19, 9.5, 27); camera.quaternion.copy(quatAt(camera.position, V(-3, 3.2, 5))); const me = ++hop; fly([[s.p, s.t, s.f]], 5.5, { curve: (u) => 1 - (1 - u) ** 3 }).then((ok) => { if (ok && me === hop) settle(V(...s.p), V(...s.t), s.f, s); }); }
