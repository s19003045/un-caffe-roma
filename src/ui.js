// 畫面上的文字與按鈕
import { V } from './kit.js';
import { DOOR } from './plan.js';
import { PEOPLE, STRADA } from './people.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.textContent = h; return e; };
// 中文在標點後面換行，不從詞的中間斷開
export const clauses = (t) => (t.match(/[^，。！？；、]+[，。！？；、」』）]*|[，。！？；、]+/g) ?? []).map((c) => el('span', 'c', c));
export function makeUI() {
  const box = $('#bubbles'), live = new Map(), p = V(), card = $('#card'), cast = $('#cast'); let on = {}, last = '', back = null;
  const ui = {
    bind(h) { on = h; $$('#views button').forEach((b) => b.addEventListener('click', () => h.view(b.dataset.view))); $('#b-time').onclick = h.time; $$('.b-sound').forEach((b) => { b.onclick = h.sound; }); $('#b-order').onclick = h.order; $('#b-walk').onclick = h.walk; $('#b-hide').onclick = () => ui.hide(true); $('#b-back').onclick = () => ui.hide(false); $('#b-cast').onclick = () => ui.people(true); $('.close', card).onclick = () => { ui.card(null); h.close(); }; $('.close', cast).onclick = () => ui.people(false); cast.addEventListener('click', (e) => { if (e.target === cast) ui.people(false); }); },
    view(n) { $$('#views button').forEach((b) => { const y = b.dataset.view === n; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); }); },
    time(n) { $('#sub').lastChild.textContent = n ? '下班後的一杯' : '上班前的一杯'; $('#b-time').setAttribute('aria-label', n ? '換成早上' : '換成晚上'); $('#b-time span').textContent = n ? '換早上' : '換晚上'; for (const b of live.values()) b.remove(); live.clear(); },
    sound(m) { for (const b of $$('.b-sound')) { b.dataset.mode = m; b.setAttribute('aria-label', `聲音：${['關', '只有環境聲', '音樂與環境聲'][m]}`); b.title = `${b.getAttribute('aria-label')}（M）`; const t = $('span', b); if (t) t.textContent = ['聲音關', '沒有音樂', '有音樂'][m]; } },
    hide(v) { on.hide(v); $('#b-back').hidden = !v; (v ? $('#b-back') : $('#b-hide')).focus({ preventScroll: true }); },
    escape() { if (!cast.hidden) ui.people(false); else if (!card.hidden) { ui.card(null); on.close(); } else if (document.body.classList.contains('quiet')) ui.hide(false); else return false; return true; }, // 有東西可以關就回傳 true
    now(stage, n, view) { const s = view === 'city' || view === 'piazza' ? (n ? '晚上，快九點' : '早上，快八點') : stage.sceneAt(); if (s + view !== last) { last = s + view; $('#now-scene').textContent = s && (view === 'city' || view === 'piazza' ? s : `這一幕：${s}`); } },
    thing(t) { $('#now-thing').textContent = t ? `今天：${t}` : ''; },
    card(n) { document.body.classList.toggle('visiting', !!n); if (!n) { card.hidden = true; return; } const [name, role, bio, cup, tip] = PEOPLE[n]; $('.tip', card).textContent = tip ?? ''; $('h2', card).textContent = name; $('.role', card).textContent = role; $('.bio', card).replaceChildren(...clauses(bio)); $('.cup', card).textContent = `喝什麼：${cup}`; card.hidden = false; },
    people(v) { cast.hidden = !v; if (!v) { back?.focus(); return; } back = document.activeElement; const ul = $('ul', cast); ul.replaceChildren(...Object.entries(PEOPLE).map(([n, [name, role]]) => { const li = el('li'), b = el('button'), here = on.here(n); b.append(el('b', '', name), el('span', '', role)); if (!here) { b.disabled = true; b.append(el('br'), el('em', '', '現在不在店裡')); } b.onclick = () => { ui.people(false); on.visit(n); }; li.append(b); return li; })); $('.close', cast).focus(); },
    // 對話框跟著說話的人走；人在畫面外時貼在邊緣
    bubbles(stage, pops, camera, near, show) {
      const W = innerWidth, H = innerHeight, seen = new Set(), list = show ? [...[...pops.values()].filter((l) => l.p), ...stage.talk].sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0)) : []; const put = []; /* 正在跟你說話的人先排，別人的話讓開 */
      for (const l of list) { if (l.p) p.copy(l.p); else { const f = stage.fig[l.who]; if (!f?.on) continue; f.eye(p); p.y += 0.34 * f.s; if (!near.inside && p.z < 5.4 && Math.abs(p.x) < 5.9) { if (near.close && Math.hypot(camera.position.x - DOOR.x, camera.position.z - DOOR.outer) > 4.2) continue; p.set(DOOR.x, 2.5, DOOR.outer + 0.2); } /* 走在街上時，靠近門口才聽得到店裡的話 */ if (p.distanceTo(camera.position) > (near.on ? near.far : 0)) continue; } p.project(camera); if (p.z > 1 || (near.close && !l.me && Math.abs(p.x) > 1)) continue; /* 看不到的人說的話，走路時不顯示 */ const id = `${l.who ?? ''}${l.id}`; seen.add(id); let b = live.get(id); if (!b) { b = el('div', 'bub'); const name = near.close && (PEOPLE[l.who]?.[0] ?? STRADA[l.who]), it = el('i', '', l.it); it.lang = 'it'; if (name) b.append(el('b', '', name)); const zh = el('span'); zh.append(...clauses(l.zh)); b.append(it, zh); box.append(b); live.set(id, b); b.w = b.offsetWidth; b.h = b.offsetHeight; requestAnimationFrame(() => b.classList.add('on')); } const x = (p.x * 0.5 + 0.5) * W, y = (0.5 - p.y * 0.5) * H, top = document.body.classList.contains('ritual') ? 74 : W < 720 ? 130 : 84; let X = Math.min(W - b.w - 12, Math.max(12, x - b.w / 2)), Y = l.basso ? H * 0.775 - b.h : Math.min(H * 0.74 - b.h, Math.max(top, y - b.h - 12)); b.classList.toggle('basso', !!l.basso); let hide = false; for (const o of put) if (Math.abs(o.x + o.w / 2 - X - b.w / 2) < (o.w + b.w) / 2 + 6 && Y < o.y + o.h + 8 && o.y < Y + b.h + 8) { if (o.y - b.h - 12 >= top - 8) Y = o.y - b.h - 12; else if (near.close) hide = true; /* 放不下就先不顯示，不蓋住臉 */ else Y = o.y + o.h + 14; } b.classList.toggle('off', hide); if (hide) continue; put.push({ x: X, y: Y, w: b.w, h: b.h }); b.style.transform = `translate3d(${X.toFixed(1)}px, ${Y.toFixed(1)}px, 0)`; b.style.setProperty('--tail', `${Math.min(b.w - 20, Math.max(20, x - X)).toFixed(0)}px`); if (l.k > 0.93) b.classList.remove('on'); }
      for (const [id, b] of live) if (!seen.has(id) && !b.dead) { b.dead = true; b.classList.remove('on'); setTimeout(() => { b.remove(); if (live.get(id) === b) live.delete(id); }, 320); }
    },
  };
  return ui;
}
export { $, $$, el };
