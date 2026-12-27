// 點一杯：約三分鐘的儀式。從整座城市，走到吧台，再走回自己的工作
// 台詞、選項、呼吸的節奏都在這裡改
import * as THREE from 'three';
import { B, V, PI, clamp, ease, lerp } from './kit.js';
import { SPOT } from './script.js';
import { $, clauses, el } from './ui.js';

// ---- 內容 ----
const DRINKS = {
  caffe: { it: 'Un caffè', zh: '小小一杯濃縮，站著喝', say: ['Un caffè. Subito!', '一杯 caffè，馬上來！'], coffee: '#3b1d10', crema: '#b9773c' },
  macchiato: { it: 'Macchiato', zh: '濃縮，加一小朵奶泡', say: ['Macchiato, con una nuvoletta.', 'Macchiato，加一小朵雲。'], coffee: '#6b3a20', crema: '#f3dfc0' },
  cappuccino: { it: 'Cappuccino', zh: '奶泡多一點，早上才有', say: ['Cappuccino. Solo di mattina, eh!', '卡布奇諾。只有早上可以點喔！'], coffee: '#a8683c', crema: '#fff3df', big: 1.3 },
  cioccolata: { it: 'Cioccolata calda', zh: '濃熱巧克力，要用湯匙吃', say: ['Cioccolata calda. Densa, densa.', '熱巧克力，濃濃的那種。'], coffee: '#3a1a12', crema: '#5a2a1a', big: 1.3 },
  camomilla: { it: 'Camomilla', zh: '洋甘菊茶，沒有咖啡因', say: ['Camomilla, come la faceva nonna.', '洋甘菊茶，跟我奶奶泡的一樣。'], coffee: '#d9a23c', crema: '#e8bf62', big: 1.25 },
  deca: { it: 'Decaffeinato', zh: '低因濃縮，香味都在', say: ['Un deca. Il profumo c’è tutto.', '低因的。香味一點都沒少。'], coffee: '#3b1d10', crema: '#b9773c' },
};
const MENU = [['caffe', 'macchiato', 'cappuccino'], ['cioccolata', 'camomilla', 'deca']];
// 留下的那一杯，後來是誰喝到的
const WHO = ['Dario 喝了。他說，今天第三趟車沒那麼冷了。', '一位等公車的老太太喝了。她舉起杯子，敬一個不認識的人。', '市場的大哥喝了。他在吧台上留了兩顆柳橙。', '一個剛面試完的年輕人喝了。走出去的時候，背挺得很直。', 'Silvia 喝了。隔天，她也留了一杯。'];
const FLY = [ // 位置、看著哪、視角
  [[36, 25, 56], [-30, 2.5, -15], 44], [[15, 7.5, 31], [-1, 3, 5], 44], [[7.2, 2.7, 13], [0.6, 1.9, 4.6], 48], [[1.25, 1.62, 7.4], [0.4, 1.45, 0.5], 52], [[0.75, 1.74, 2.6], [-1.6, 1.4, -0.9], 52], [[0.2, 1.62, 0.5], [-2.4, 1.32, -0.5], 51],
];
const BANCO = [SPOT.player, [-2.75, 1.2, -0.3], 50], SERGIO = [-2.68, -0.34, PI / 2], CUP = V(-1.98, 0.962, -0.37);

const KEY = 'un-caffe-roma'; export const save = { get() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }, set(o) { try { localStorage.setItem(KEY, JSON.stringify({ ...save.get(), ...o })); } catch { /* 無痕模式存不了，就不存 */ } } };
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function makeRitual(app) {
  const { stage, scene, camera, audio, ui, fig, calm } = app, box = $('#ritual'), cap = $('#cap'), ask = $('#ask'), breath = $('#breath'), receipt = $('#receipt'); let run = null;
  // ---- 你的那一杯 ----
  const cup = new THREE.Group(), dish = new THREE.Group(), spoon = new THREE.Group(); let liquid = null, where = null, level = 1; for (const o of [cup, dish, spoon]) { o.visible = false; scene.add(o); }
  { const b = B(); b.lathe([[0, 0.005], [0.036, 0], [0.074, 0.011], [0.079, 0.018], [0.074, 0.018], [0.038, 0.008], [0, 0.008]], '#fffaf0', 0, 0, 0, { seg: 36 }).ring(0.0745, 0.0016, '#b5402e', 0, 0.0178, 0, { rx: PI / 2, seg: 40, tube: 5 }); dish.add(b.build({ bake: false })); const s = B(); s.ball(0.013, '#e3e0da', 0, 0, 0, { scale: [0.8, 0.4, 1.3], seg: 12 }).tube([[0, 0.003, 0.012], [0, 0.03, 0.035], [0, 0.085, 0.055], [0, 0.1, 0.062]], 0.0028, '#e3e0da', { seg: 10, tube: 6 }); spoon.add(s.build({ bake: false })); }
  function brew(d) { cup.clear(); const b = B(), s = d.big ?? 1; b.lathe([[0, 0.003], [0.021, 0], [0.024, 0.005], [0.03, 0.016], [0.038, 0.036], [0.0405, 0.058], [0.0385, 0.0595], [0.0365, 0.058], [0.0335, 0.036], [0.026, 0.018], [0, 0.012]].map(([a, h]) => [a * s, h * s]), '#fffaf0', 0, 0, 0, { seg: 36 }).tube([[0.036 * s, 0.047 * s, 0], [0.056 * s, 0.05 * s, 0], [0.058 * s, 0.03 * s, 0], [0.034 * s, 0.022 * s, 0]], 0.0042 * s, '#fffaf0', { seg: 16, tube: 8 }).ring(0.0392 * s, 0.0014, '#b5402e', 0, 0.0555 * s, 0, { rx: PI / 2, seg: 40, tube: 5 }); cup.add(b.build({ bake: false })); const l = B(); l.cyl(0.0355 * s, 0.0355 * s, 0.001, d.crema, 0, 0, 0, { seg: 32 }).cyl(0.017 * s, 0.017 * s, 0.0006, d.coffee, 0.004, 0.0009, 0.002, { seg: 24 }); liquid = l.build({ bake: false, outline: false }); liquid.userData.s = s; cup.add(liquid); level = 1; }
  const tilt = new THREE.Quaternion(), tq = new THREE.Quaternion(), X = V(1, 0, 0), tp = V(); let mixT = 1, from = V(), fq = new THREE.Quaternion(), dur = 0.6; const move = (to, d = 0.8) => { from.copy(cup.position); fq.copy(cup.quaternion); mixT = 0; dur = calm ? 0.01 : d; where = to; };
  app.onFrame.add((dt) => {
    if (!run) return; run.tick?.(dt); if (stage.say) stage.say.k = Math.min(0.99, (stage.say.age = (stage.say.age ?? 0) + dt) / stage.say.d);
    if (!cup.visible) return; const s = liquid.userData.s, h = lerp(0.016, 0.049, level) * s; liquid.position.y += (h - liquid.position.y) * Math.min(1, dt * 3); const r = lerp(0.66, 1, clamp((liquid.position.y / s - 0.016) / 0.033)); liquid.scale.set(r, 1, r);
    mixT = Math.min(1, mixT + dt / dur); const k = ease(mixT); if (where === 'hand') { fig.sergio.palm('R', tp).add(V(0.02, -0.03, 0)); tq.identity(); } else if (where === 'sip' || where === 'near') { camera.updateMatrixWorld(); const sip = where === 'sip'; tp.set(0, sip ? -0.1 : -0.2, sip ? -0.27 : -0.42).applyMatrix4(camera.matrixWorld); tq.copy(camera.quaternion).multiply(tilt.setFromAxisAngle(X, sip ? 0.75 : 0.42)); } else { tp.copy(CUP).y += 0.009; tq.identity(); }
    cup.position.lerpVectors(from, tp, k); if (where === 'bar' && mixT < 1) cup.position.y += Math.sin(k * PI) * 0.05; cup.quaternion.slerpQuaternions(fq, tq, k); app.cup = cup.position;
  });
  // ---- 小工具 ----
  const stop = Symbol('quit'), guard = (p) => { const me = run; return p.then((v) => { if (run !== me || me?.over) throw stop; return v; }); };
  const wait = (s, { skip = true } = {}) => guard(new Promise((ok) => { let t = 0; const me = run, f = (dt) => { t += dt; if (t >= s || me.over || (skip && (me.next || me.rush))) { me.next = false; app.onFrame.delete(f); ok(); } }; me.next = false; app.onFrame.add(f); }));
  let capN = 0; const hush = () => { capN++; cap.classList.remove('on'); }, say = async (it, zh) => { hush(); const me = capN; await app.tween(calm ? 0.01 : 0.35, () => {}); if (!run || me !== capN) return; $('.it', cap).textContent = it ?? ''; $('.zh', cap).replaceChildren(...(zh ?? '').split('\n').map((l) => { const e = el('span', 'l'); e.append(...clauses(l)); return e; })); cap.classList.add('on'); };
  const speak = async (who, it, zh, o = {}) => { const d = o.d ?? Math.max(2.6, 1.5 + zh.length * 0.13); stage.say = { who, it, zh, o, k: 0, d, id: `r${Math.random()}` }; await wait(d); stage.say = null; };
  const choose = (list) => guard(new Promise((ok) => { ask.replaceChildren(...list.map(([v, b, s, cls], i) => { const e = el('button', cls ?? 'pick'); if (cls) e.textContent = b; else e.append(el('b', '', b), el('span', '', s)); e.style.animationDelay = `${i * 0.09}s`; e.onclick = () => { ask.replaceChildren(); audio.sfx('tap'); ok(v); }; return e; })); run.out = ok; ask.firstChild.focus({ preventScroll: true, focusVisible: false }); }));
  const write = (ph, yes, no, max = 40) => guard(new Promise((ok) => { const f = el('form', 'note'), i = el('input'), y = el('button', 'main', yes), n = el('button', 'ghost', no); i.maxLength = max; i.placeholder = ph; i.setAttribute('aria-label', ph); i.enterKeyHint = 'done'; i.autocomplete = 'off'; n.type = 'button'; f.append(i, y, n); const end = (v) => { i.blur(); ask.replaceChildren(); audio.sfx('tap'); ok(v); }; f.onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); if (v) end(v); else i.focus(); }; n.onclick = () => end(''); i.onkeydown = (e) => { if (e.key === 'Escape') quit(); }; run.out = ok; ask.replaceChildren(f); if (matchMedia('(pointer: fine)').matches) i.focus({ preventScroll: true }); }));
  const focus = (to, d = 1) => { const u = app.post.mix.uniforms.focus, a = u.value; return app.tween(d, (k) => { u.value = lerp(a, to, ease(k)); }); };
  const put = (o) => { stage.force.sergio = { base: o.base ?? 'stand', d: 0, o: { at: SERGIO, R: 'bar', L: 'bar', mood: 'happy', cam: true, ...o } }; };
  const walk = async (to, yaw, extra = {}) => { const a = stage.force.sergio.o.at, L = Math.max(0.01, Math.hypot(to[0] - a[0], to[1] - a[1])), y = Math.atan2(to[0] - a[0], to[1] - a[1]), T = L / 0.95; let t = 0; const g = { base: 'walk', d: 0, o: { ...extra, at: [a[0], a[1], y] } }; stage.force.sergio = g; run.tick = (dt) => { t = Math.min(T, t + dt); g.d = t * 0.95; g.o.at = [lerp(a[0], to[0], t / T), lerp(a[1], to[1], t / T), y]; }; await wait(T, { skip: false }); run.tick = null; put({ at: [to[0], to[1], yaw], cam: false, ...extra }); };
  const look = (p, t, f, d = 1.4) => guard(app.fly([[p, t, f]], d));
  const breathe = async (n, up, down, words, on) => { const arc = $('.arc', breath), disc = $('.disc', breath), p = $('p', breath); breath.hidden = false; try { for (let r = 0; r < n; r++) for (const [d, inn] of [[up, 1], [down, 0]]) { p.textContent = words[inn ? 0 : 1]; audio.breath(inn, d); let t = 0; const me = run; me.tick = (dt) => { t += dt; const k = clamp(t / d), v = inn ? ease(k) : 1 - ease(k); arc.style.strokeDasharray = `${(inn ? k : 1 - k) * 100} 100`; disc.style.transform = `scale(${0.45 + v * 0.55})`; on(v, r, inn, k); }; await wait(d); if (run.rush) return; } } finally { breath.hidden = true; if (run) run.tick = null; } };

  // ---- 從城市走到吧台 ----
  async function arrive(night, short) {
    const at = (n) => { if (app.view !== n) app.setView(n); }; await guard(app.fade(1, 0.6)); app.move(null); const keys = short ? FLY.slice(2) : FLY.slice(1), a = short ? [[10.8, 4.5, 13.6], [-4, 2.7, 4], 50] : [[42, 30, 66], [-30, 3, -15], 44]; app.place(...a); at(short ? 'corner' : 'city'); const len = stage.show.len, T = calm ? 1 : short ? 8 : 19; stage.seek(len - T + 1); void guard(app.fade(0, 1)).catch(() => {});
    const lines = short ? [[0.3, night ? '街角那間還亮著。' : '老地方，門開著。']] : night ? [[0.6, '晚上了，窗戶一扇一扇亮起來。'], [7, '街角那間還開著。'], [13, '推開門，是巧克力和木柴的味道。']] : [[0.6, '早安，羅馬。整座城市都在上班的路上。'], [7, '街角在烤栗子，葉子又掉了一些。'], [13, '門開著，咖啡的味道已經到街上了。']];
    let t = 0, i = 0, rang = false; run.tick = (dt) => { t += dt; if (lines[i] && t > lines[i][0]) say(i || short ? '' : night ? 'Buonasera, Roma.' : 'Buongiorno, Roma.', lines[i++][1]); const p = camera.position; if (p.z < 5.6) { at('caffe'); if (!rang) { rang = true; audio.sfx('door'); hush(); } } else if (p.z < 18) at('corner'); else if (p.z < 40) at('piazza'); if (run?.next) { run.next = false; run.jump = true; app.move(null); } };
    await guard(app.fly([...keys, BANCO], T, { curve: (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2) * 0.35 + k * 0.65 })); run.tick = null; hush(); if (run.jump) { run.jump = false; await guard(app.fade(1, 0.35)); app.place(...BANCO); at('caffe'); stage.seek(1); audio.sfx('door'); await guard(app.fade(0, 0.6)); } app.place(...BANCO); at('caffe');
  }

  async function play() {
    const night = app.night, S = save.get(), D = today(), bar = night ? 1 : 0; let thing = S.thingDate === D ? S.thing : '', done = '', good = '', left = false;
    put({ R: 'towel', look: null }); if (run.here) { await guard(app.fly([BANCO], 1.3)); app.place(...BANCO); app.setView('caffe'); } else await arrive(night, S.last === D); stage.quiet = true;
    // 三、招呼
    if (night) await speak('sergio', 'Buonasera! Siediti, siediti.', '晚上好！先坐下，先坐下。', { g: 'open' }); else await speak('sergio', S.drink?.[0] ? 'Buongiorno! Il solito?' : 'Buongiorno! Che ti preparo?', S.drink?.[0] ? '早安！老樣子嗎？' : '早安！今天喝什麼？', { g: 'open' });
    if (S.sospeso && S.sospeso !== D) { const w = WHO[(S.n ?? 0) % WHO.length]; await speak('sergio', 'Il tuo caffè sospeso…', '對了，你上次留的那一杯——', { g: 'heart' }); say('', w); audio.sfx('coin'); await wait(5.2); hush(); save.set({ sospeso: null }); }
    const last = S.drink?.[bar], menu = [...MENU[bar]].sort((a, b) => (b === last) - (a === last)), id = await choose(menu.map((d) => [d, DRINKS[d].it, d === last ? `老樣子。${DRINKS[d].zh}` : DRINKS[d].zh])), drink = DRINKS[id];
    run.making = true; await speak('sergio', ...drink.say, { g: 'pinch' }); brew(drink);
    // 四、做咖啡，跟著呼吸
    void focus(0.7, 2); if (!night) {
      if (!run.rush) { audio.sfx('grind'); const there = walk([SPOT.macchina[0], SPOT.macchina[1]], SPOT.macchina[2], { R: 'lever', L: 'saucer', mood: 'calm' }); there.catch(() => {}); await look([-1.25, 1.42, -0.36], [-4.1, 1.42, -0.42], 38, 2.2); await there; run.tick = null; put({ at: SPOT.macchina, R: 'lever', L: 'saucer', mood: 'calm', cam: false }); stage.pull = 0; say('', '跟著拉霸呼吸。'); await wait(2.4); hush();
      await breathe(2, 4, 8, ['吸氣', '慢慢吐氣'], (v, r, inn, k) => { stage.pull = v; if (!inn && k < 0.05 && run.poured !== r) { run.poured = r; audio.sfx('pour'); } }); } run.making = run.rush = false; stage.pull = undefined; cup.visible = true; where = 'hand'; mixT = 1; void look(...BANCO, 1.6).catch(() => {}); await walk(SERGIO, PI / 2, { R: 'hold', L: 'rest', mood: 'happy', cam: true });
    } else { put({ R: 'hold', L: 'bar' }); cup.visible = true; where = 'hand'; mixT = 1; await wait(0.8); }
    put({ R: 'reach', p: [CUP.x - 0.1, CUP.y + 0.05, CUP.z], L: 'bar' }); await wait(0.7, { skip: false }); dish.visible = true; dish.position.copy(CUP); move('bar', 0.5); audio.sfx('cup'); await wait(0.5, { skip: false }); put({ R: 'bar', L: 'bar' }); await speak('sergio', night ? 'Ecco. Piano piano.' : `Ecco a te.`, night ? '來，慢慢喝。' : '來，你的。');
    if (night && !run.rush) { await look([-1.28, 1.44, -0.37], [CUP.x - 0.05, CUP.y + 0.04, CUP.z], camera.aspect < 0.8 ? 25 : 34, 1.8); spoon.visible = true; say('', '拿起小湯匙，跟著它轉。'); await wait(2.4); hush(); let a = 0; const s = drink.big ?? 1; await breathe(2, 4, 8, ['吸氣', '慢慢吐氣'], (v, r, inn, k) => { a = (r + (inn ? k * 0.5 : 0.5 + k * 0.5)) * PI * 2 * 1; spoon.position.set(CUP.x + Math.cos(a) * 0.014 * s, CUP.y + 0.03 * s, CUP.z + Math.sin(a) * 0.014 * s); spoon.rotation.set(0.25, 0.9 + Math.sin(a) * 0.3, 0); if (!inn && k < 0.04 && run.poured !== r) { run.poured = r; audio.sfx('spoon'); } }); spoon.visible = false; await look(...BANCO, 1.4); } run.making = run.rush = false;
    // 五、三口
    const sip = async (n, it, zh) => { put({ R: n === 1 ? 'polish' : 'towel', L: n === 1 ? 'polish' : 'bar', mood: 'calm', cam: n !== 1 }); move('near', 0.9); await wait(1, { skip: false }); say(it, zh); move('sip', 0.7); await wait(0.6, { skip: false }); audio.sfx('sip'); level = 1 - n / 3; await wait(1.5, { skip: false }); move('bar', 0.9); await wait(0.9, { skip: false }); audio.sfx('cup'); };
    await sip(1, 'Uno.', night ? '第一口，暖手。\n今天到這裡就好。' : '第一口，醒來。\n有點苦，剛剛好。'); await wait(2.6);
    if (!night) { await sip(2, 'Due.', '第二口，選一件事。\n今天只做完一件，會是哪一件？'); thing = await write('例如：把提案的第一頁寫完', '就是它', '還沒想好'); hush(); if (thing) { save.set({ thing, thingDate: D, done: '' }); ui.thing(thing); await speak('sergio', 'Una cosa alla volta.', '一次一件，就夠了。', { g: 'point', p: [-2.2, 1.35, -0.3] }); } else await speak('sergio', 'Non c’è fretta.', '不急，走在路上就會想到。', { g: 'shrug' }); } else if (thing) { await sip(2, 'Due.', `第二口，今天的那件事。\n「${thing}」後來呢？`); done = await choose([['做到了', '做到了', '有好好做完'], ['做了一部分', '做了一部分', '有往前走'], ['明天再說', '明天再說', '今天先這樣']]); hush(); save.set({ done }); const a = { 做到了: ['Bravissimo! Brindiamo!', '太好了！這杯要敬你！', 'cheer'], 做了一部分: ['Piano piano, si arriva.', '慢慢走，會到的。', 'heart'], 明天再說: ['Domani è un altro giorno.', '明天又是新的一天。', 'shrug'] }[done]; if (done === '做到了') audio.sfx('cheer'); await speak('sergio', a[0].replace('Bravissimo', 'Evviva'), a[1], { g: a[2], mood: 'happy' }); } else { await sip(2, 'Due.', '第二口，想一件今天的好事。\n很小的也可以。'); good = await write('例如：中午的太陽很暖', '記下來', '一時想不到'); hush(); await speak('sergio', good ? 'Che bello.' : 'Va bene così.', good ? '真好，這要記著。' : '沒關係，今天有來就很好。', { g: 'heart' }); }
    await sip(3, 'Tre.', '第三口，放下一件事。\n寫下來，就跟著熱氣散掉，不留下。'); const down = await write('有什麼先不帶走的？', '放下它', night ? '沒有，這樣就好' : '沒有，準備好了'); if (down) { cap.classList.remove('on'); await wait(0.35, { skip: false }); const z = $('.zh', cap); $('.it', cap).textContent = ''; z.replaceChildren(...[...down].map((c, i) => { const e = el('span', 'puff', c === ' ' ? '\u00a0' : c); e.style.animationDelay = `${1 + i * 0.09 + (i % 3) * 0.12}s`; return e; })); cap.classList.add('on'); audio.sfx('steam'); await wait(3.4 + down.length * 0.09, { skip: false }); z.textContent = ''; } hush();
    // 六、留一杯
    if (!night) { say('Un caffè sospeso, come a Napoli?', '學拿坡里人，多留一杯給需要的人。\n只是故事，不會真的收錢。'); left = await choose([[true, '留一杯', '給一個你不認識的人'], [false, '這次先不用', '下次也可以']]); hush(); if (left) { save.set({ sospeso: D }); audio.sfx('coin'); put({ R: 'heart', L: 'bar' }); await speak('sergio', 'Grazie. Farà contento qualcuno.', '謝謝。今天會有人因此開心。', { g: 'heart' }); } } else { say('Il domani è di domani.', '明天的事，留給明天的那一杯。'); await wait(4); hush(); }
    // 七、回去
    put({ R: 'wave', L: 'bar', mood: 'happy' }); void focus(0, 1.2); if (night) { await speak('sergio', 'Buonanotte!', '晚安！', { g: 'wave' }); } else { await speak('sergio', 'Buon lavoro!', '工作順利！', { g: 'wave' }); }
    const n = S.last === D && S.lastBar === bar ? S.n ?? 1 : (S.n ?? 0) + 1; save.set({ n, last: D, lastBar: bar, drink: Object.assign([null, null], S.drink, { [bar]: id }) }); paper({ night, drink, n, thing, done, good, left });
  }
  function paper({ night, drink, n, thing, done, good, left }) {
    const dl = $('dl', receipt), row = (a, b) => dl.append(el('dt', '', a), el('dd', '', b)), d = new Date(); dl.replaceChildren(); row('日期', `${d.getMonth() + 1} 月 ${d.getDate()} 日，${night ? '晚上' : '早晨'}`); row('喝了', drink.it); if (left) row('留給別人', '1 杯'); if (done) row('今天那件事', done); const big = night ? thing || good : thing; dl.append(el('dt', 'wide', night ? (thing ? '今天的一件事' : '今天的好事') : '今天的一件事'), el('dd', 'big', big || (night ? '有來，就很好' : '先去做，路上會想到'))); $('.bye', receipt).textContent = night ? 'Buonanotte!' : 'Buon lavoro!'; $('.bye-zh', receipt).textContent = night ? '晚安，明天見' : '工作順利，慢慢來'; $('.stamp', receipt).textContent = `第\n${n}\n杯`; $('#p-work').textContent = night ? '回家休息' : '開始工作'; box.hidden = true; receipt.hidden = false; audio.sfx('print'); $('#p-work').focus({ preventScroll: true, focusVisible: false });
  }
  // 走進來點的，喝完就站在吧台前繼續走
  let here = false; const back = (dur) => (here ? app.stroll({ at: [-0.95, -0.42, -PI / 2] }) : app.goTo('caffe', { dur }));
  function clean() { if (run) run.over = true; run = null; app.cup = null; box.hidden = true; receipt.hidden = true; breath.hidden = true; ask.replaceChildren(); hush(); for (const o of [cup, dish, spoon]) o.visible = false; stage.say = null; stage.quiet = false; stage.pull = undefined; delete stage.force.sergio; void focus(0, 0.6); document.body.classList.remove('ritual'); }
  function quit() { if (!run) return; const out = run.out; clean(); out?.(); void app.fade(0, 0.4); back(1.6); $('#b-order').focus({ preventScroll: true, focusVisible: false }); }
  // 「快一點」：做咖啡和呼吸這一整段，按一次就過
  $('#r-quit').onclick = quit; $('#r-skip').onclick = () => { if (!run) return; run.next = true; if (run.making && !run.rush) { run.rush = true; app.move(null); } };
  $('#p-stay').onclick = () => { clean(); back(2.4); };
  $('#p-work').onclick = () => { clean(); audio.sfx('door'); app.goTo('corner').then(() => ui.hide(true)); };
  { const S = save.get(); if (S.thing && S.thingDate === today()) ui.thing(S.thing); }
  return { get running() { return !!run; }, quit, tap() { if (run && !ask.firstChild && stage.say) run.next = true; }, async start(o = {}) { if (run) return; here = !!o.here; app.walk.stop(); run = { over: false, here }; ui.card(null); document.body.classList.add('ritual'); box.hidden = false; $('.it', cap).textContent = $('.zh', cap).textContent = ''; audio.begin(); try { await play(); } catch (e) { if (e !== stop) { console.error(e); clean(); app.goTo('caffe', { snap: true }); app.fade(0, 0.3); } } } };
}
