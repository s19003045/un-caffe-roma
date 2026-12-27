// 咖啡館的背景音樂：尼龍弦吉他、電鋼琴、低音提琴、沙鈴。旋律都是自己寫的，要換曲子改這裡
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// 旋律：音名:拍數，r 是休止，| 分小節
const mel = (s) => s.trim().split('|').map((b) => b.trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'); return [n === 'r' ? null : midi(n), +d]; }));
const KIND = { maj9: [4, 11, 14, 7], 9: [4, 10, 14, 7], m9: [3, 10, 14, 7], 13: [4, 10, 14, 21], '7b9': [4, 10, 13, 7], m7: [3, 10, 12, 7], m6: [3, 9, 14, 7], m7b5: [3, 6, 10, 12], 6: [4, 9, 14, 7] };
export const chord = (c) => { const m = /^([A-G](?:#|b)?)(.*)$/.exec(c); return { root: midi(`${m[1]}2`), tones: KIND[m[2]] }; };
const song = (o) => ({ ...o, parts: o.parts.map(([m, c, who]) => ({ m: m && mel(m), c: c.trim().split(/\s+/).map(chord), who })) });

// 街角的十月：早上的 bossa nova
const A1 = 'r:1 G4:.5 B4:.5 E5:2|D5:1.5 B4:.5 G4:2|r:1 A4:.5 C5:.5 F5:2|E5:1.5 B4:.5 A4:2|r:1 F4:.5 A4:.5 C5:1.5 D5:.5|E5:1 D5:1 B4:2|G4:3 r:1|r:2 G4:.5 A4:.5 C#5:1|D5:1.5 C5:.5 A4:2|G#4:1.5 C5:.5 D5:2|B4:1.5 G4:.5 E4:2|r:1 G4:.5 Bb4:.5 C#5:2|D5:1 A4:1 F4:2|E4:1 A4:1 B4:2|G4:4|r:4', A1c = 'Cmaj9 Cmaj9 Dm9 G13 Dm9 G13 Cmaj9 A7b9 Dm9 Fm6 Em7 A7b9 Dm9 G13 Cmaj9 G13';
const A2 = 'A4:1.5 C5:.5 E5:2|G5:1.5 E5:.5 C5:2|F5:1.5 D5:.5 G#4:2|G5:1 F5:1 D5:2|B4:1.5 D5:.5 G5:2|G5:.5 E5:.5 C#5:1 Bb4:2|A4:3 C5:1|B4:4|r:1 C5:.5 E5:.5 A5:2|G#5:1.5 F5:.5 D5:2|G5:1.5 E5:.5 B4:2|Bb4:1 C#5:1 E5:2|F5:1.5 E5:.5 D5:1 C5:1|A4:4|B4:1 D5:1 E5:2|D5:2 r:2', A2c = 'Fmaj9 Fmaj9 Fm6 Bb13 Em7 A7b9 Dm9 G13 Fmaj9 Fm6 Em7 A7b9 Dm9 Dm9 G13 G13';
// 烤栗子：小調的 bossa nova，早晚都放
const B1 = 'E5:1.5 C5:.5 B4:2|r:1 A4:.5 B4:.5 C5:2|F5:1.5 D5:.5 C5:2|r:1 A4:.5 C5:.5 D5:2|E5:1.5 D5:.5 B4:2|G4:1 B4:1 E5:2|C5:1.5 A4:.5 E5:2|D5:1 B4:1 G#4:2|E5:1.5 C5:.5 B4:2|r:1 C5:.5 D5:.5 E5:2|F5:1 A5:1 E5:2|D5:1.5 B4:.5 E5:2|D5:1 B4:1 G4:2|A4:1 C5:1 E5:2|D5:1.5 C5:.5 A4:2|B4:2 G#4:2', B1c = 'Am9 Am9 Dm9 Dm9 G13 Cmaj9 Fmaj9 E7b9 Am9 Am9 Dm9 G13 Cmaj9 Fmaj9 Bm7b5 E7b9';
// 小圓舞曲：早上
const C1 = 'B4:1.5 C5:.5 D5:1|G5:2 D5:1|C5:1.5 B4:.5 A4:1|E5:1 F#5:2|A4:1.5 B4:.5 C5:1|F#5:2 E5:1|D5:1.5 C5:.5 B4:1|D5:3|B4:1.5 C5:.5 D5:1|F5:2 D5:1|E5:1.5 D5:.5 G5:1|Eb5:3|D5:1 B4:1 D5:1|C5:1 A4:1 F#4:1|G4:3|r:3', C1c = 'Gmaj9 G6 D9 D9 Am9 D9 Gmaj9 G6 Gmaj9 G9 Cmaj9 Cm6 Gmaj9 D9 G6 D9';
const C2 = 'E5:1 G5:1 F#5:.5 E5:.5|B4:3|D#5:1 F#5:1 E5:.5 D#5:.5|B4:3|E5:1 G5:1 B5:1|G5:2 E5:1|C5:1 E5:1 D5:.5 C5:.5|A4:3|A4:1 C5:1 F#5:1|E5:2 D5:1|B4:1 D5:1 G5:1|G5:2 F#5:1|E5:1 C5:1 A4:1|F#4:1 A4:1 C5:1|B4:1.5 A4:.5 G4:1|G4:3', C2c = 'Em9 Em9 B7b9 B7b9 Em9 Em9 Am9 Am9 D9 D9 Gmaj9 Em9 Am9 D9 G6 G6';
// 回家的路：晚上的慢歌
const D1 = 'E5:3 D5:1|C5:3 A4:1|G4:2 C5:2|B4:4|C5:2 E5:2|F5:3 E5:1|D5:2 B4:2|G#4:4|A4:2 C5:2|B4:2 D5:2|G5:3 E5:1|C5:4|D5:2 F5:2|E5:2 D5:2|E5:4|r:4', D1c = 'Am9 Fmaj9 Cmaj9 G13 Am9 Dm9 E7b9 E7b9 Fmaj9 G13 Em7 Am9 Dm9 G13 Cmaj9 E7b9';
// 屋頂上的月亮：晚上的慢圓舞曲
const E1 = 'A4:2 C5:1|F5:2 E5:1|D5:2 Bb4:1|A4:3|C5:2 A4:1|D5:1 E5:1 F5:1|G5:2 D5:1|E5:3|E5:2 C5:1|A4:1 C5:1 Eb5:1|D5:2 Bb4:1|C#5:2 G4:1|A4:2 C5:1|F#4:1 A4:1 C5:1|Bb4:2 D5:1|E5:1 D5:1 A4:1', E1c = 'Fmaj9 Dm9 Gm9 C13 Fmaj9 Dm9 Gm9 C13 Am7 D7b9 Gm9 Bbm6 Fmaj9 D7b9 Gm9 C13';
export const SONGS = [
  [song({ bpm: 122, beats: 4, feel: 'bossa', parts: [[null, 'Cmaj9 Cmaj9 Dm9 G13'], [A1, A1c, 'tasti'], [A1, A1c, 'corda'], [A2, A2c, 'tasti'], [A1, A1c, 'corda'], [null, 'Dm9 G13 Cmaj9 Cmaj9']] }),
    song({ bpm: 126, beats: 3, feel: 'valse', parts: [[null, 'Gmaj9 D9 Gmaj9 D9'], [C1, C1c, 'corda'], [C1, C1c, 'tasti'], [C2, C2c, 'corda'], [C1, C1c, 'tasti'], [null, 'Gmaj9 Cm6 G6 G6']] }),
    song({ bpm: 112, beats: 4, feel: 'bossa', parts: [[null, 'Am9 Am9 Dm9 E7b9'], [B1, B1c, 'corda'], [B1, B1c, 'tasti'], [null, 'Am9 Dm9 Am9 Am9']] })],
  [song({ bpm: 66, beats: 4, feel: 'lento', parts: [[null, 'Am9 Fmaj9'], [D1, D1c, 'tasti'], [D1, D1c, 'corda'], [null, 'Fmaj9 G13 Cmaj9 Cmaj9']] }),
    song({ bpm: 98, beats: 4, feel: 'bossa', parts: [[null, 'Am9 Am9 Dm9 E7b9'], [B1, B1c, 'tasti'], [B1, B1c, 'corda'], [null, 'Am9 Dm9 Am9 Am9']] }),
    song({ bpm: 88, beats: 3, feel: 'valse', parts: [[null, 'Fmaj9 C13 Fmaj9 C13'], [E1, E1c, 'tasti'], [E1, E1c, 'corda'], [null, 'Fmaj9 Bbm6 Fmaj9 Fmaj9']] })],
];

// ---- 樂器：每個音先算好一段波形 ----
// 撥弦：一小段雜訊在弦上來回跑，每跑一圈就暗一點、小一點
function string(sr, f, dur, { t60, dark, pick, soft }) {
  const N = sr / f, S = Math.round(dur * sr), y = new Float32Array(S), M = Math.ceil(N) + 2, ex = new Float32Array(M), g = 10 ** (-3 / (f * t60)); let lp = 0; for (let i = 0; i < M - 2; i++) { lp += ((Math.random() * 2 - 1) - lp) * soft; ex[i] = lp; } const pk = Math.max(1, Math.round(N * pick)), e2 = ex.map((v, i) => v - (i >= pk ? ex[i - pk] : 0)); let mean = 0; for (const v of e2) mean += v / M;
  const D = N - dark, d0 = Math.floor(D), fr = D - d0; const at = (i) => (i < 0 ? 0 : y[i]); // dark 是低通帶來的延遲，先扣掉音才準
  for (let i = 0; i < S; i++) { const a = at(i - d0) * (1 - fr) + at(i - d0 - 1) * fr, b = at(i - d0 - 1) * (1 - fr) + at(i - d0 - 2) * fr; y[i] = (i < M ? e2[i] - mean : 0) + g * (a * (1 - dark) + b * dark); }
  let pk2 = 0; for (const v of y) pk2 = Math.max(pk2, Math.abs(v)); const end = Math.min(S, sr * 0.06); for (let i = 0; i < S; i++) y[i] = (y[i] / pk2) * Math.min(1, (S - i) / end, i / (sr * 0.0015)); return y;
}
// 電鋼琴：敲一下音叉，亮的部分很快就暗下來
function keys(sr, f, dur) { const S = Math.round(dur * sr), y = new Float32Array(S), w = (2 * Math.PI * f) / sr, k = Math.min(1, 420 / f); for (let i = 0; i < S; i++) { const t = i / sr, m = (1.15 * Math.exp(-t * 4.2) + 0.22) * k; y[i] = (Math.sin(w * i + m * Math.sin(w * i)) * Math.exp(-t * (0.75 + f / 900)) + Math.sin(w * i * 2.001) * 0.1 * Math.exp(-t * 2.4) + Math.sin(w * i * 7.0) * 0.045 * Math.exp(-t * 16)) * Math.min(1, t / 0.004) * Math.min(1, (S - i) / (sr * 0.12)) * 0.85; } return y; }
const MAKE = {
  chitarra: (sr, f) => string(sr, f, 2.0, { t60: 2.3 * Math.min(1, 260 / f) + 0.7, dark: 0.36, pick: 0.21, soft: 0.42 }),
  corda: (sr, f) => string(sr, f, 2.4, { t60: 3.0 * Math.min(1, 380 / f) + 0.9, dark: 0.24, pick: 0.16, soft: 0.55 }),
  basso: (sr, f) => string(sr, f, 1.8, { t60: 2.4, dark: 0.46, pick: 0.27, soft: 0.13 }),
  tasti: (sr, f) => keys(sr, f, 2.8),
};

export function makeMusic(c, out, noise) {
  const bank = new Map(), SR = 24000, rnd = (a, b) => a + Math.random() * (b - a), wave = (k, m) => { const id = `${k}${m}`; if (!bank.has(id)) { const y = MAKE[k](SR, hz(m)), b = c.createBuffer(1, y.length, SR); b.copyToChannel(y, 0); bank.set(id, b); } return bank.get(id); };
  // 每種樂器一條線：琴身的共鳴、左右位置
  const line = (vol, pan, ...eq) => { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = pan; p.connect(out); let n = c.createGain(); n.gain.value = vol; const first = n; for (const [type, f, q, gain] of eq) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (gain != null) b.gain.value = gain; n.connect(b); n = b; } n.connect(p); return first; };
  const bus = { chitarra: line(0.3, -0.3, ['peaking', 115, 1.2, 4], ['peaking', 230, 1.4, 3], ['lowpass', 3600, 0.4]), corda: line(0.46, 0.12, ['peaking', 210, 1.2, 3], ['peaking', 2600, 0.8, -3], ['lowpass', 5200, 0.4]), basso: line(0.62, 0, ['lowpass', 900, 0.5]), tasti: line(0.36, 0.3, ['lowpass', 3400, 0.3]), shaker: line(0.1, 0.42, ['highpass', 5200, 0.4], ['lowpass', 9500, 0.4]), brush: line(0.12, 0.35, ['bandpass', 2600, 0.5]), rim: line(0.1, -0.45, ['bandpass', 1700, 5]) };
  let dry = null; const hit = (k, m, t, v, d) => { if (dry) return dry.add(`${k} ${m}`); const s = c.createBufferSource(), e = c.createGain(); s.buffer = wave(k, m); e.gain.value = 0; s.connect(e); e.connect(bus[k]); const T = Math.max(t, c.currentTime); s.start(T); e.gain.setValueAtTime(v, T); if (d) { e.gain.setValueAtTime(v, T + d); e.gain.setTargetAtTime(0, T + d, 0.07); s.stop(T + d + 0.5); } };
  const puff = (k, t, v, a, d) => { if (dry) return; const s = c.createBufferSource(), e = c.createGain(), T = Math.max(t, c.currentTime); s.buffer = noise; e.gain.value = 0; e.gain.setValueAtTime(0, T); e.gain.linearRampToValueAtTime(v, T + a); e.gain.exponentialRampToValueAtTime(0.0008, T + a + d); s.connect(e); e.connect(bus[k]); s.start(T, Math.random() * 3); s.stop(T + a + d + 0.02); };
  // 和弦換把位時，挑離上一個和弦最近的
  let last = null; const voice = ({ root, tones }) => { const base = root % 12; let best = null; for (let i = 0; i < 4; i++) for (const o of [48, 60]) { const v = tones.map((x, j) => { let m = base + (x % 12) + o; if (j < i) m += 12; return m; }).sort((a, b) => a - b); if (v[0] < 50 || v[3] > 73) continue; const mid = v.reduce((s, x) => s + x, 0) / 4, s = Math.abs(mid - 61) * 0.5 + (last ? v.reduce((q, x, j) => q + Math.abs(x - last[j]), 0) * 0.35 : 0); if (!best || s < best.s) best = { s, v }; } last = best?.v ?? tones.map((x) => base + (x % 12) + 48).sort((a, b) => a - b); return last; };
  const strum = (v, t, vel, d) => v.forEach((m, i) => hit('chitarra', m, t + i * rnd(0.006, 0.013), vel * rnd(0.82, 1.05) * (i === 3 ? 1.12 : 1), d));
  const low = (r) => (r < 40 ? r + 12 : r); // 手機喇叭放不出太低的音
  function bar(S, P, i, t) {
    const b = 60 / S.bpm, C = P.c[i], nx = P.c[i + 1] ?? C, V = voice(C), r = low(C.root), q = C.tones.includes(6) ? r + 6 : r + 7 > 50 ? r - 5 : r + 7, odd = i % 2, w = () => rnd(-0.006, 0.008);
    if (S.feel === 'bossa') {
      hit('basso', r, t, 0.9, b * 1.35); hit('basso', q, t + b * 2 + w(), 0.78, b * 1.3); if (odd) hit('basso', low(nx.root) + (Math.random() < 0.5 ? 1 : -1), t + b * 3.5, 0.4, b * 0.42);
      for (const [p, v, d] of odd ? [[1, 0.62, 0.8], [2.5, 0.74, 1.2]] : [[0, 0.55, 0.9], [1.5, 0.74, 0.8], [3, 0.6, 0.7]]) strum(V, t + p * b + w(), v, d * b); for (let k = 0; k < 8; k++) puff('shaker', t + k * b * 0.5 + rnd(0, 0.006), [1, 0.4, 0.62, 0.45][k % 4] * rnd(0.8, 1.05), 0.012, 0.045); for (const p of odd ? [1, 2] : [0, 1.5, 3]) puff('rim', t + p * b + w(), rnd(0.55, 0.8), 0.001, 0.03);
    } else if (S.feel === 'valse') {
      hit('basso', odd ? q : r, t, 0.9, b * 2.2); for (const [p, v] of [[1, 0.6], [odd ? 1.66 : 2, 0.52]]) strum(V, t + p * b + w(), v, b * 0.8); puff('brush', t + b + w(), 0.5, 0.03, 0.12); puff('brush', t + b * 1.67, 0.24, 0.01, 0.05); puff('brush', t + b * 2 + w(), 0.42, 0.02, 0.1); puff('shaker', t, 0.4, 0.02, 0.08);
    } else {
      hit('basso', r, t, 0.88, b * 1.8); hit('basso', q, t + b * 2, 0.66, b * 1.7); [0, 1, 2, 3, 2, 1, 3, 2].forEach((k, j) => hit('chitarra', V[k], t + (j + 0.5 * 0) * b * 0.5 + w(), j ? rnd(0.32, 0.44) : 0.5, b * 1.6)); for (let k = 0; k < 4; k++) puff('brush', t + k * b, k % 2 ? 0.55 : 0.28, 0.09, k % 2 ? 0.26 : 0.4);
    }
    if (!P.m) return; let x = t; for (const [m, d] of P.m[i]) { if (m != null) { const L = d * b, off = (x - t) / b, late = S.feel === 'valse' && off % 1 === 0.5 ? b * 0.14 : 0, v = (off === 0 ? 0.88 : 0.78) * (0.92 + 0.1 * Math.sin((i / 8) * Math.PI)) * rnd(0.93, 1.05); hit(P.who, m, x + late + rnd(0, 0.012), v, L * 0.96 + 0.05); if (P.who === 'corda' && d >= 2 && i % 4 === 1) hit('corda', m - 12, x + late + 0.012, v * 0.35, L); } x += d * b; }
    if (P.who === 'corda' && i % 4 === 3) hit('tasti', V[3], t + b * 0.02, 0.28, b * 2.5); // 吉他唱旋律時，電鋼琴在後面補一點
  }
  // 先翻一遍譜，把要用的音在空檔裡一個一個算好，播的時候才不會頓
  let todo = [], ready = false; const warm = (S) => { const keep = last; last = null; dry = new Set(); for (const P of S.parts) P.c.forEach((_, i) => bar(S, P, i, 0)); todo = [...dry].filter((x) => !bank.has(x.replace(' ', ''))); dry = null; last = keep; ready = !todo.length; let n = 0; const go = (mine) => { if (todo !== mine) return; const x = mine.shift(); if (x) { const [k, m] = x.split(' '); wave(k, +m); setTimeout(() => go(mine), 24); } if (++n > 14 || !mine.length) ready = true; }; go(todo); };
  let set = 0, k = 0, p = 0, i = 0, next = 0, warmed = null; const order = [0, 0];
  return {
    night(n) { if (n === set) return; set = n; k = order[n]; p = i = 0; last = null; next = Math.max(next, c.currentTime + 1.2); },
    rest() { next = 0; },
    pump() { { const now = SONGS[set][k % SONGS[set].length], S = p > now.parts.length - 2 ? SONGS[set][(k + 1) % SONGS[set].length] : now; if (warmed !== S) { warmed = S; if (S === now) ready = false; warm(S); if (S !== now) ready = true; } if (!ready) return; } if (next < c.currentTime) next = c.currentTime + 0.25; while (next < c.currentTime + 1.6) { const S = SONGS[set][k % SONGS[set].length], P = S.parts[p]; bar(S, P, i, next); next += (60 / S.bpm) * S.beats; if (++i >= P.c.length) { i = 0; if (++p >= S.parts.length) { p = 0; k++; order[set] = k; last = null; next += 2.8; } } } },
  };
}
export const _test = { MAKE, string, keys };
