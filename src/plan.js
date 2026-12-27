// 位置總表。單位是公尺；咖啡館的房間以原點附近為中心，+z 是廣場，+x 是東邊的街。
// 室內 x -5.2～5.2、z -5.6～4.2；要搬動吧台、桌子、門，改這裡
export const ROOM = { x0: -5.2, x1: 5.2, z0: -5.6, z1: 4.2, H: 4.5 };
export const DOOR = { x: 0.7, half: 1.7, spring: 2.1, rise: 1.3, outer: 5.4 }, SIDE = { z: 1.75, half: 1.4, spring: 2.1, rise: 1.2, outer: 5.9 }, BAKE = { x: -3.7, half: 0.72, spring: 1.95, rise: 0.72 };
export const BAR = { x0: -2.3, x1: -1.7, z0: -2.2, z1: 2.2, top: 0.96, caseZ0: -3.9 }, BACK = { x: -4.6, top: 0.95 };
export const MACHINE = { x: -4.35, z: -0.55 }, CASSA = { x: -2.05, z: -1.78 };
export const TABLES = { prof: [1.62, -2.02], amici: [3.2, 0.42], amiche: [1.32, 0.86], angolo: [2.95, -4.42], fuori1: [4.6, 6.7], fuori2: [-1.9, 6.75], fuori3: [7.0, 1.8] };
export const TOP = 0.7, SEAT = 0.42, STOOL = 0.66, HIGH = 0.98; // 桌面、椅面、高腳椅面、高桌面的高度
export const DARIO = { table: [-1.32, 3.62], stool: [-0.78, 3.3], stool2: [-1.94, 3.4] }, PANCA = { x: 2.95, z: -5.22, w: 1.9 }; // PANCA：最裡面靠牆的長椅，留給走進來的你
export const STOVE = [4.55, -3.3];
// 椅子：[x, z, 面朝的方向（弧度，0 是 +z）]
export const CHAIRS = {
  prof: [2.3, -2.16, -1.38], renzo: [2.98, 1.1, 2.9], aldo: [3.9, 0.36, -1.6], renzo2: [2.5, 0.2, 1.35],
francesca: [0.88, 1.3, 2.35], amiche3: [1.86, 1.18, -2.1], paola: [1.3, 0.24, 0.05], prof2: [1.0, -1.72, 1.8], amici4: [3.3, -0.4, 0.02],
};
export const SUN_DIR = [0.4, 0.5, 0.86];
// 吧台裡面墊高的木踏板；店外的人行道比石板路高一階
export const PEDANA = { x0: -4.12, x1: -2.34, z0: -3.95, z1: 2.5, h: 0.2 }, COBBLE = -0.12;
// 長街走到底的石階。(x, z) 是最下面一階的中間，往 (ux, uz) 的方向上去；run 石階多長、h 多高、deep 上面的平台多深、x0～x1 左右多寬
export const SCALA = { x: 17.72, z: -45.25, ux: 0.2607, uz: -0.9654, ry: -0.2638, run: 5.1, h: 2.6, deep: 9.2, x0: -4.9, x1: 4.5 };
export const scala = (s, t) => [SCALA.x + s * SCALA.ux - t * SCALA.uz, SCALA.z + s * SCALA.uz + t * SCALA.ux], onScala = (x, z) => [(x - SCALA.x) * SCALA.ux + (z - SCALA.z) * SCALA.uz, (z - SCALA.z) * SCALA.ux - (x - SCALA.x) * SCALA.uz]; // [往上多遠, 往右多遠] 與世界座標互換
export const lift = (x, z) => { if (z > -40) return 0; const [s, t] = onScala(x, z); return s <= 0 || s > SCALA.run + SCALA.deep + 0.5 || t < SCALA.x0 - 0.4 || t > SCALA.x1 + 0.4 ? 0 : SCALA.h * Math.min(1, s / SCALA.run); };
export const groundAt = (x, z) => lift(x, z) + flatAt(x, z), flatAt = (x, z) => (x > PEDANA.x0 && x < PEDANA.x1 && z > PEDANA.z0 && z < PEDANA.z1 ? PEDANA.h : x > -10.4 && x < 8.3 && z < 8.0 && !(x > 5.1 && z > 4.8 && Math.hypot(x - 5.1, z - 4.8) > 3.2) ? 0 : COBBLE);
