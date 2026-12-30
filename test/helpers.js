const assert = require('node:assert/strict');
const C = require('../src/core.js');
const box = (w, d, h, x = {}) => ({ w, d, h, ...x });
/* 獨立驗證：用分離軸定理檢查動畫每一格（含格與格之間）有沒有碰牆。角度每 1 度取樣，容許 3.5 mm 誤差 */
const rect = (f, L, t) => {
  const g = f.g * Math.PI / 180, c = Math.cos(g), s = Math.sin(g);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [f.x + i * L / 2 * c - j * t / 2 * s, f.y + i * L / 2 * s + j * t / 2 * c]);
};
function overlap(A, B) {
  let min = Infinity;
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length], n = Math.hypot(x2 - x1, y2 - y1);
    const nx = (y2 - y1) / n, ny = (x1 - x2) / n;
    const pr = (Q) => { const d = Q.map((q) => q[0] * nx + q[1] * ny); return [Math.min(...d), Math.max(...d)]; };
    const [a, b] = pr(A), [c, d] = pr(B);
    min = Math.min(min, Math.min(b, d) - Math.max(a, c));
  }
  return min;
}
let seed = 7;
const rnd = (a, b) => { seed = (seed * 48271) % 2147483647; return Math.round((a + (b - a) * seed / 2147483647) * 10) / 10; };
const gen = {
  elevator: () => ({ dw: rnd(70, 110), dh: rnd(195, 215), cw: rnd(90, 170), cd: rnd(90, 170), ch: rnd(215, 250) }),
  corner: () => ({ w1: rnd(45, 110), w2: rnd(45, 110), h: rnd(190, 260) }),
  turnin: () => ({ w1: rnd(70, 160), dw: rnd(65, 110), dh: rnd(190, 215) }),
  stairs: () => { const w = rnd(75, 130); return { w, d: rnd(75, 140), pw: rnd(w * 2, w * 2 + 40), h: rnd(190, 240) }; },
};
function sweep(type) {
  let yes = 0, no = 0; const modes = new Set();
  for (let i = 0; i < 250; i++) {
    const it = box(rnd(60, 240), rnd(20, 100), rnd(20, 100), { upright: i % 6 === 0 });
    const r = C.check({ type, v: gen[type]() }, it);
    if (r.level === 'no') { no++; assert.ok(r.margin <= 0); continue; }
    yes++; modes.add(r.how.mode);
    const fr = C.path(r), W = C.walls(type, r.v, r.how.mode);
    assert.ok(fr.length > 40);
    for (let k = 1; k < fr.length; k++) for (const u of [0, 0.5]) {
      const a = fr[k - 1], b = fr[k];
      const f = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, g: a.g + (b.g - a.g) * u };
      const R = rect(f, r.how.L, r.how.t);
      for (const w of W) { const o = overlap(R, w); assert.ok(o < 0.35, `${type} ${JSON.stringify({ it, v: r.v, how: r.how, k, o })}`); }
    }
  }
  assert.ok(yes > 20 && no > 20, `${yes}/${no}`);
  if (type !== 'elevator') assert.ok(modes.has('pivot'));
  else assert.ok(modes.has('yaw') && modes.has('lift'));
}
module.exports = { C, box, rnd, gen, sweep };
