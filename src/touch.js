// 點了會有反應的東西：貓、偉士牌、鴿子、噴泉、麵包櫃、街上的人。台詞與反應都在這裡改
import * as THREE from 'three';
import { B, V, PI, clamp, ease, softSprite, canvasTex } from './kit.js';
import { cornetto } from './caffe.js';
import { BAR, DOOR, ROOM } from './plan.js';
import { VIA, turno } from './parole.js';

const HELLO = { castagnaio: [['Caldarroste, belle calde!', '烤栗子，熱騰騰的！'], ['Scaldano le mani!', '拿著手就暖了！'], ['Senti come scoppiettano?', '聽到劈啪聲了嗎？'], ['In fondo alla via si vede il Colosseo!', '東邊那條長街走到底，看得到競技場喔！']], fioraia: [['Un fiore per lei?', '要帶一朵花嗎？'], ['Oggi i crisantemi sono bellissimi.', '今天的菊花開得很漂亮。'], ['Che colore le piace?', '你喜歡什麼顏色？']], fruttivendolo: [['Dolci dolci, ’ste arance!', '柳橙很甜喔！'], ['Vengono dalla Sicilia!', '從西西里來的！'], ['Prenda, prenda!', '拿一顆，拿一顆！']] };
const DAYTIME = [['Buongiorno!', '早安！'], ['Ciao!', '嗨！'], ['Buona giornata!', '祝你今天順利！'], ['Che bella giornata!', '今天天氣真好！'], ['Buon lavoro!', '上班加油！'], ['Salve!', '您好！']], NIGHTTIME = [['Buonasera!', '晚上好！'], ['Ciao!', '嗨！'], ['Buona serata!', '晚上愉快！'], ['Buon riposo!', '好好休息！'], ['Che stelle, stasera!', '今天晚上好多星星！'], ['A domani!', '明天見！']];
const HORN = [['Peee-pe!', '叭叭！'], ['Pepè! Pepè!', '叭！叭！']], WISH = [['Esprimi un desiderio!', '許個願吧！'], ['Plin!', '撲通！'], ['Tornerai a Roma.', '丟了硬幣，就會再回到羅馬。']], BREAD = [['Appena sfornati!', '剛出爐的！'], ['Quale vuoi?', '想要哪一個？'], ['Il maritozzo è finito quasi subito!', '奶油麵包最快賣完！']], CAT = [['Miao!', '喵！'], ['Frrr… frrr…', '呼嚕……呼嚕……'], ['Mrrr?', '再摸一下？']];

export function makeTouch({ scene, camera, reg, life, stage, audio, calm }) {
  const pops = new Map(), next = turno(), quanto = (d, zh) => (thrower ? Math.max(d, 5.2, 3 + zh.length * 0.24) : d); let clock = 0, thrower = null; // 走動時對話框留久一點，來得及看
  const pop = (key, [it, zh], at, d = 2.8, o = {}) => pops.set(key, { id: `t${key}${clock.toFixed(2)}`, it, zh, at, d: quanto(d, zh), t: 0, ...o });
  // ---- 看不見的點擊範圍 ----
  const none = new THREE.MeshBasicMaterial({ visible: false }), zone = (geo, x, y, z, act, out = true, parent = scene) => { const m = new THREE.Mesh(geo, none); m.position.set(x, y, z); m.userData.act = act; m.userData.out = out; parent.add(m); return m; }, zones = [];
  const beep = (v) => { v.hop = 1; audio.sfx('horn'); pop('vespa', next('horn', HORN), () => v.position.clone().add(V(0, 1.6, 0))); }, ciaoRider = () => { audio.sfx('horn'); pop('rider', next('hello', stage.night ? NIGHTTIME : DAYTIME), () => (life.ride ?? life.sosta)?.clone().add(V(0, 2.1, 0))); }, loaf = () => { bread.t = 0; audio.sfx('tap'); pop('bread', next('bread', BREAD), () => V(-1.95, 1.62, bread.z)); };
  const F = reg.fountain, L = BAR.z0 - BAR.caseZ0; zones.push(zone(new THREE.CylinderGeometry(1.6, 3.0, 3.8, 14), F.x, F.y + 0.8, F.z, () => { thrower ? thrower() : wish(); }));
  for (const v of reg.vespas) zones.push(zone(new THREE.SphereGeometry(0.95, 8, 6), 0, 0.65, 0, () => beep(v), true, v));
  zones.push(zone(new THREE.SphereGeometry(1.05, 8, 6), 0, 0.95, 0, () => ciaoRider(), true, life.bike));
  zones.push(zone(new THREE.BoxGeometry(0.8, 1.0, L), -2.02, 0.92, (BAR.z0 + BAR.caseZ0) / 2, () => loaf(), false));
  const list = [...zones, ...Object.values(life.fig).map((f) => f.hit)];
  // ---- 許願的硬幣、跳起來的可頌、貓的愛心、車燈 ----
  const cb = B(); cb.cyl(0.13, 0.13, 0.03, '#f0b93c', 0, 0, 0, { seg: 18 }); const coin = cb.build({ bake: false, mat: new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ffe9b8' }) }); coin.visible = false; scene.add(coin); const toss = { t: 9, a: V(), b: V() };
  const bb = B(); cornetto(bb, -0.03, 0, 0, 1.15, 0); const bun = bb.build({ bake: false }); bun.visible = false; scene.add(bun); const bread = { t: 9, z: -3 };
  const heart = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#d8453a'; g.strokeStyle = '#fff4e2'; g.lineWidth = 4; g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(2, 34, 8, 8, 24, 10); g.bezierCurveTo(30, 11, 32, 17, 32, 20); g.bezierCurveTo(32, 17, 34, 11, 40, 10); g.bezierCurveTo(56, 8, 62, 34, 32, 54); g.closePath(); g.fill(); g.stroke(); });
  const hearts = [0, 1, 2, 3].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heart, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return s; }); let love = 9, lover = null;
  const lampS = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite, color: '#ffe2a0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); lampS.scale.setScalar(1.1); scene.add(lampS);
  // from：從誰的手裡丟出去；硬幣離手時小小的，飛遠了放大一點才看得到
  const wish = (from) => { const d = camera.position.clone().sub(F).setY(0).normalize(); toss.t = 0; toss.near = !!from; from ? toss.a.copy(from) : toss.a.copy(F).addScaledVector(d, 5).setY(1.1); toss.b.copy(F).addScaledVector(d, 1.9).setY(0.7); toss.splash = false; audio.sfx('coin'); pop('fountain', next('wish', WISH), () => F.clone().setY(4.6), 3.4); };
  const pet = () => { life.pet(); love = 0; lover = null; const l = next('cat', CAT); audio.sfx(l === CAT[0] ? 'meow' : 'purr'); pop('cat', l, () => life.cat.position.clone().add(V(0, 0.62, 0)), 2.4); };
  const flush = () => { life.scatter(); audio.sfx('flap'); };
  // 街上的人打招呼；給 line 就說那一句
  const hello = (n, line, g = 'wave', o = {}) => { const f = life.fig[n], [it, zh] = line ?? next(n, VIA[n]?.[stage.night ? 1 : 0] ?? HELLO[n] ?? (stage.night ? NIGHTTIME : DAYTIME)); life.crowd.say = { who: n, it, zh, o: { g, mood: 'happy' }, k: 0, t: 0, d: quanto(2.8, zh), id: `h${clock}` }; pop('hello', [it, zh], () => f.on && f.eye().add(V(0, 0.34 * f.s, 0)), 2.8, { who: n, ...o }); };
  // ---- 點到什麼 ----
  const ray = new THREE.Raycaster(), P = V(), door = V();
  // 人在店裡時，要從門口看得到才點得到外面
  const seenOut = (inside) => { if (!inside) return true; const o = ray.ray.origin, d = ray.ray.direction; if (d.z <= 0) return false; door.copy(d).multiplyScalar((ROOM.z1 - o.z) / d.z).add(o); return Math.abs(door.x - DOOR.x) < DOOR.half && door.y < DOOR.spring + DOOR.rise; };
  return {
    set thrower(f) { thrower = f; }, zona(geo, x, y, z, act, parent) { const m = zone(geo, x, y, z, act, true, parent); list.push(m); return m; }, pet, wish, flush, beep, ciaoRider, hello, pop, bread: loaf, hearts(at) { love = 0; lover = at; }, get pops() { return pops; },
    // 回傳點到的那個人的名字，或 true（已經有反應），或 null
    tap(x, y, { inside, view, people, walk }) {
      ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera); const out = seenOut(inside), all = [...people, ...list.filter((m) => (m.userData.out === false ? inside : out) && (m.parent === scene || m.parent.visible) && (!m.userData.person || (life.fig[m.userData.person].on && life.fig[m.userData.person].root.visible)))], hits = ray.intersectObjects(all, false), first = (f) => { const i = hits.findIndex(f); if (i > 0) hits.unshift(...hits.splice(i, 1)); };
      if (hits[0]?.object === zones[0] && hits[0].point.y > F.y + 1.8) first((q) => q.object.userData.person); /* 噴泉的水柱擋不住後面的人 */ first((q) => q.object.userData.prio && q.distance < hits[0].distance + 0.8); /* 小東西優先，例如書堆上的貓 */
      for (const { object } of hits) { const u = object.userData; if (u.act) { if (u.act() === false) continue; return true; } /* 回傳 false 是「太遠了，不算」，看後面有什麼 */ const f = life.fig[u.person]; if (!f) return u.person; walk ? walk(u.person) : hello(u.person); return true; }
      if (out && view !== 'city' && life.birds.visible) for (const b of life.flock) { P.set(b.x, 0.05 + b.y, b.z).project(camera); if (P.z < 1 && Math.hypot((P.x * 0.5 + 0.5) * innerWidth - x, (0.5 - P.y * 0.5) * innerHeight - y) < 30) { flush(); return true; } } return null;
    },
    update(dt) {
      clock += dt; for (const [k, p] of pops) { p.t += dt; p.k = p.t / p.d; p.p = p.at(); if (p.k >= 1 || !p.p) pops.delete(k); } const s = life.crowd.say; if (s) { s.t += dt; s.k = s.t / s.d; if (s.k >= 1) life.crowd.say = null; }
      let glow = 0; for (const v of reg.vespas) { v.hop = Math.max(0, (v.hop ?? 0) - dt / 0.9); const a = v.hop; v.position.y = v.userData.y + (calm ? 0 : Math.abs(Math.sin(a * PI * 3)) * 0.14 * a); v.rotation.z = calm ? 0 : Math.sin(a * PI * 7) * 0.09 * a; if (a > glow) { glow = a; lampS.position.set(0, 1.02, 0.55).applyMatrix4(v.matrixWorld); } } lampS.material.opacity = Math.min(1, glow * 2); lampS.visible = glow > 0;
      toss.t += dt / (toss.near ? 1.25 : 0.95); coin.visible = toss.t < 1; if (coin.visible) { coin.position.lerpVectors(toss.a, toss.b, toss.t); coin.position.y += Math.sin(toss.t * PI) * (toss.near ? 0.75 : 2.6); coin.scale.setScalar(toss.near ? 0.08 + 0.62 * ease(toss.t / 0.6) : 1); coin.rotation.set(clock * 13, clock * 5, 0); } else if (toss.splash === false) { toss.splash = true; reg.splash(); audio.sfx('splash'); }
      bread.t += dt / 0.95; bun.visible = bread.t < 1; if (bun.visible) { bun.position.set(-1.95, 1.3 + Math.sin(bread.t * PI) * 0.42, bread.z); bun.rotation.set(0, bread.t * PI * 2, Math.sin(bread.t * PI) * 0.3); bun.scale.setScalar(1.5 * ease(Math.min(bread.t, 1 - bread.t) * 6)); }
      love += dt / 2; hearts.forEach((h, i) => { const u = clamp((love - i * 0.13) / 0.6); h.visible = u > 0 && u < 1; if (h.visible) { h.position.copy(lover ? lover() : life.cat.position).add(V((i % 2 ? 0.13 : -0.13) + Math.sin(u * 5 + i) * 0.04, (lover ? 0.1 : 0.5) + u * 0.42, 0)); h.material.opacity = Math.sin(u * PI); h.scale.setScalar(0.1 + 0.03 * (i % 3)); } });
    },
  };
}
