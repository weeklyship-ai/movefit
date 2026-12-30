const test = require('node:test');
const assert = require('node:assert/strict');
const { C, box, rnd, gen } = require('./helpers.js');
test('家具變大不會從過不去變成過得去', () => {
  for (let i = 0; i < 150; i++) {
    const type = Object.keys(gen)[i % 4], v = gen[type](), it = box(rnd(60, 240), rnd(20, 100), rnd(20, 100));
    if (C.check({ type, v }, it).level === 'no') assert.equal(C.check({ type, v }, box(it.w + 3, it.d + 3, it.h + 3)).level, 'no');
  }
});
