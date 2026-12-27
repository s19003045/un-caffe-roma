// 檢查劇本：名字有沒有打錯、走路來不來得及、會不會撞到人或桌椅、道具在誰手上、頭尾接不接得起來
// 用法：npm run check
const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ctx, width: 0, height: 0, style: {} }), querySelector: () => null }; globalThis.window ??= globalThis;
const { DAY, NIGHT, SPOT } = await import('../src/script.js'), { compile, whereAt, talkLen } = await import('../src/stage.js'), { BASE, ARM, MOOD } = await import('../src/acts.js'), { LOOK } = await import('../src/cast.js'), { kinds } = await import('../src/props.js'), P = await import('../src/plan.js'), { PEOPLE } = await import('../src/people.js');

const bad = []; let what = ''; const err = (m) => bad.push(`${what}${m}`), near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// 家具：[名稱, x, z, 半徑]；椅子只擋不坐它的人
const tables = Object.entries(P.TABLES).map(([n, [x, z]]) => [`桌子 ${n}`, x, z, n === 'amici' ? 0.38 : 0.34]).concat([['外送員的高桌', ...P.DARIO.table, 0.24], ['火爐', ...P.STOVE, 0.3]]);
const chairs = Object.entries(P.CHAIRS).map(([n, [x, z]]) => [`椅子 ${n}`, x, z, 0.2]).concat([['高腳椅', ...P.DARIO.stool, 0.17]]);
const inside = (x, z, r) => x > r[0] && x < r[1] && z > r[2] && z < r[3], BAR = [P.BAR.x0, P.BAR.x1, P.BAR.caseZ0, P.BAR.z1], BACKBAR = [-5.2, -4.12, -3.4, 2.4];
const DOORS = (x, z) => Math.abs(x - P.DOOR.x) < P.DOOR.half - 0.12 || Math.abs(x - P.BAKE.x) < P.BAKE.half || z < P.ROOM.z1 - 0.1 || z > P.DOOR.outer;

for (const [name, S] of [['早晨', DAY], ['夜晚', NIGHT]]) {
  const T = {}; for (const [n, l] of Object.entries(S.cast)) {
    what = `[${name}] ${n}：`; if (!LOOK[n]) err('沒有這個人的造型'); if (!PEOPLE[n]) err('人物介紹裡沒有這個人'); l.forEach(([t, base, o], i) => {
      if (i && t <= l[i - 1][0]) err(`${t} 秒的順序不對`); if (base !== 'go' && base !== 'off' && !BASE[base]) err(`${t} 秒的姿勢 ${base} 不存在`); for (const k of 'RL') if (o[k] && !ARM[o[k]]) err(`${t} 秒的動作 ${o[k]} 不存在`); if (o.mood && !MOOD[o.mood]) err(`${t} 秒的表情 ${o.mood} 不存在`); if (typeof o.look === 'string' && !S.cast[o.look]) err(`${t} 秒看著不存在的 ${o.look}`); for (const k of 'RL') if (['point', 'reach', 'pat'].includes(o[k]) && !o.p) err(`${t} 秒的 ${o[k]} 沒說要去哪（p）`); if (t >= S.len) err(`${t} 秒超過長度`); });
    const c = (T[n] = compile(l, S.len)); c.forEach((s, i) => { if (s.base === 'go' && s.arrive > s.t1 + 0.05) err(`${s.t} 秒出發，${s.arrive.toFixed(1)} 秒才走到，但 ${s.t1} 秒就要做下一件事`); const p = c[i - 1]; if (p && p.base !== 'off' && s.base !== 'off' && s.base !== 'go' && s.base !== 'dance' && p.base !== 'dance' && near(p, s) > 0.3) err(`${s.t} 秒會瞬間移動 ${near(p, s).toFixed(2)} 公尺`); if (p && s.o.from && p.base !== 'off') err(`${s.t} 秒不該用 from`); });
    const a = whereAt(c, 0), b = whereAt(c, S.len - 0.001); if (!a.off && !b.off && near(a, b) > 0.35) err(`頭尾接不起來，差 ${near(a, b).toFixed(2)} 公尺`); if (a.off !== b.off && Math.max(Math.abs((a.off ? b : a).x), (a.off ? b : a).z) < 6) err('在店裡憑空出現或消失');
  }
  what = `[${name}] `; const hits = new Map(), HUG = new Set(['francesca|paola', 'luca|tommaso', 'elena|tommaso', 'marisa|sergio']), add = (k, t) => { const h = hits.get(k) ?? [t, t, 0]; h[1] = t; h[2] += 0.1; hits.set(k, h); };
  for (let t = 0; t < S.len; t += 0.1) { const now = Object.entries(T).map(([n, c]) => [n, whereAt(c, t)]).filter(([, w]) => !w.off);
    now.forEach(([a, p], i) => { for (const [b, q] of now.slice(i + 1)) { const d = near(p, q), hug = HUG.has([a, b].sort().join('|')); if (d < (hug ? 0.3 : p.moving || q.moving ? 0.34 : 0.42)) add(`${a} 和 ${b} 撞在一起`, t); }
      const sit = p.s.base === 'sit' || p.s.base === 'sleep' || p.s.base === 'stool'; for (const [n, x, z, r] of tables) if (Math.hypot(p.x - x, p.z - z) < r + 0.1) add(`${a} 穿過${n}`, t); if (!sit) for (const [n, x, z, r] of chairs) { const end = p.s.base === 'go' ? p.s.P.at(-1) : [p.x, p.z], start = p.s.base === 'go' ? p.s.P[0] : end; if (Math.hypot(end[0] - x, end[1] - z) < 0.15 || Math.hypot(start[0] - x, start[1] - z) < 0.15) continue; if (Math.hypot(p.x - x, p.z - z) < r + 0.1) add(`${a} 穿過${n}`, t); }
      if (inside(p.x, p.z, BAR) || inside(p.x, p.z, BACKBAR)) add(`${a} 走進吧台裡`, t); if (p.z < P.ROOM.z0 + 0.15 && Math.abs(p.x) < 5.2) add(`${a} 撞牆`, t); if (Math.abs(p.x) < 5.2 && !DOORS(p.x, p.z)) add(`${a} 沒走門`, t); }); }
  for (const [k, [a, b, d]] of hits) if (d > 0.35) err(`${k}（${a.toFixed(1)}～${b.toFixed(1)} 秒）`);
  S.lines.forEach((l, i) => { const [t, who, it, zh, o] = l; what = `[${name}] ${t} 秒「${zh}」：`; if (i && t < S.lines[i - 1][0]) err('順序不對'); if (!T[who]) return err(`沒有 ${who}`); if (whereAt(T[who], t).off) err(`${who} 這時不在場`); if (!it || !zh) err('少了一種語言'); if (o?.g && !ARM[o.g]) err(`動作 ${o.g} 不存在`); if (S.lines.filter((m) => m[0] <= t && t < m[0] + talkLen(m)).length > 2) err('同時有三個人在說話'); if (t + talkLen(l) > S.len) err('話沒說完就結束了'); });
  for (const [n, [kind, tr]] of Object.entries(S.items)) { what = `[${name}] 道具 ${n}：`; if (!kinds.includes(kind)) err(`沒有 ${kind} 這種道具`); tr.forEach(([t, how, who], i) => { if (i && t <= tr[i - 1][0]) err(`${t} 秒的順序不對`); if (how === 'off' || how === 'put') return; if (!T[who]) return err(`沒有 ${who}`); const to = tr[i + 1]?.[0] ?? S.len; for (let q = t; q < to; q += 0.25) if (whereAt(T[who], q).off) { err(`${q.toFixed(1)} 秒時 ${who} 不在場`); break; } }); }
}
what = ''; if (!SPOT.player) err('沒有玩家站的位置');
if (bad.length) { console.error(`劇本有 ${bad.length} 個問題：\n- ${bad.join('\n- ')}`); process.exit(1); } console.log(`劇本沒問題：早晨 ${DAY.lines.length} 句、夜晚 ${NIGHT.lines.length} 句，${Object.keys(LOOK).length} 個人物`);
