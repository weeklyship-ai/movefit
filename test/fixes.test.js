const test = require('node:test');
const assert = require('node:assert/strict');
const { C, box, rnd, gen } = require('./helpers.js');
test('照著建議改，真的過得去', () => {
  let n = 0;
  for (let i = 0; i < 160; i++) {
    const type = Object.keys(gen)[i % 4], v = gen[type](), it = box(rnd(60, 230), rnd(40, 110), rnd(40, 110), i % 3 ? { upright: i % 5 === 0 } : { arm: 35, back: 15 });
    const r = C.check({ type, v }, it);
    if (r.level !== 'no') continue;
    for (const f of r.fixItem) { n++; assert.notEqual(C.check({ type, v }, { ...it, [f.key]: it[f.key] - f.cm }).level, 'no', JSON.stringify({ type, v, it, f })); }
    for (const f of r.fixOpen) { n++; const s = { type, v: { ...v, [f.key]: v[f.key] + f.cm } }; assert.ok(C.stepReady(s)); assert.notEqual(C.check(s, it).level, 'no', JSON.stringify({ type, v, it, f })); }
  }
  assert.ok(n > 50, String(n));
});
