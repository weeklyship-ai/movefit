const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const door = (w, h) => ({ type: 'door', v: { w, h } });
const box = (w, d, h, x = {}) => ({ w, d, h, ...x });

test('門：看最小的兩邊', () => {
  assert.equal(C.check(door(90, 210), box(210, 85, 80)).level, 'ok');
  assert.equal(C.check(door(70, 210), box(210, 85, 80)).level, 'no');
  const r = C.check(door(85, 210), box(210, 100, 82));
  assert.equal(r.level, 'tight');
  assert.ok(Math.abs(r.margin - 3) < 0.1, String(r.margin));
});
test('門：差幾公分和怎麼救', () => {
  const r = C.check(door(80, 200), box(220, 95, 86));
  assert.equal(r.level, 'no');
  assert.ok(Math.abs(r.margin + 6) < 0.1);
  assert.deepEqual(r.fixItem[0], { key: 'h', cm: 6 });
  assert.ok(r.fixOpen.some((f) => f.key === 'w' && f.cm === 6));
});
test('門：短開口可以斜著過（長方形放進長方形）', () => {
  // 100×8 的板子放不進 80×80，斜放可以
  assert.equal(C.check(door(80, 80), box(300, 100, 8)).pose.kind, 'roll');
  assert.equal(C.check(door(70, 70), box(300, 100, 8)).level, 'no');
});
test('沙發側面不是長方形時，斜著能過更窄的門', () => {
  const plain = box(210, 95, 90), sofa = box(210, 95, 90, { arm: 35, back: 15 });
  assert.equal(C.check(door(84, 210), plain).level, 'no');
  assert.notEqual(C.check(door(84, 210), sofa).level, 'no');
});
test('只能直立的家具不會被放倒，最多傾斜 45 度', () => {
  const f = box(70, 75, 180, { upright: true });
  assert.equal(C.check(door(80, 182), f).level, 'tight');
  assert.equal(C.check(door(80, 150), f).level, 'no');
  assert.notEqual(C.check(door(80, 150), { ...f, upright: false }).level, 'no');
  for (const p of C.poses(f)) { assert.equal(p.up, 'h'); assert.ok(p.ang <= 45); }
});
test('轉角：和已知的梯子問題公式一致', () => {
  // 沒有厚度的梯子通過 a、b 走道的最大長度 = (a^(2/3)+b^(2/3))^(3/2)
  const max = (100 ** (2 / 3) + 120 ** (2 / 3)) ** 1.5;
  assert.ok(C.canPivot(100, 120, max - 0.2, 0));
  assert.ok(!C.canPivot(100, 120, max + 0.5, 0));
});
test('電梯：太長時要立起來', () => {
  const e = { type: 'elevator', v: { dw: 90, dh: 210, cw: 140, cd: 135, ch: 230 } };
  const r = C.check(e, box(210, 85, 80));
  assert.notEqual(r.level, 'no');
  assert.ok(r.how.g1 > 0 || r.pose.up === 'w');
  assert.equal(C.check(e, box(300, 85, 80)).level, 'no');
  // 5 尺床墊要立著、在車廂裡轉斜；6 尺的放不進這種大小的車廂
  const m = C.check(e, box(152, 188, 25));
  assert.notEqual(m.level, 'no'); assert.equal(m.how.mode, 'yaw');
  assert.equal(C.check(e, box(182, 188, 25)).level, 'no');
});
test('最大寬度落在過得去和過不去的交界', () => {
  const steps = [{ type: 'elevator', v: { dw: 90, dh: 210, cw: 140, cd: 135, ch: 230 } }, door(90, 210)];
  const m = C.maxWidth(steps, box(10, 85, 80));
  assert.ok(m > 200 && m < 240, String(m));
  assert.ok(steps.every((s) => C.check(s, box(m, 85, 80)).level !== 'no'));
  assert.ok(steps.some((s) => C.check(s, box(m + 2, 85, 80)).level === 'no'));
});
test('樓梯：斜段的頭頂高度也要夠', () => {
  const s = { type: 'stairs', v: { w: 100, d: 100, pw: 210, h: 210 } };
  assert.equal(C.check(s, box(120, 60, 200)).level, 'no'); // 平台站得住，但樓梯上會頂到
  assert.ok(!C.flight(210, 60, 208, true, true));
  assert.ok(C.flight(210, 70, 170, true, true)); // 往上坡靠 45 度拉上去
  assert.ok(C.flight(210, 200, 90, false, true)); // 順著樓梯斜放
});
test('有椅背厚度的沙發，立起來轉個角度也能進電梯', () => {
  const e = { type: 'elevator', v: { dw: 84, dh: 210, cw: 140, cd: 135, ch: 230 } };
  assert.notEqual(C.check(e, box(200, 95, 90, { arm: 35, back: 15 })).level, 'no');
});
test('剛好留 5 公分算過得去；最大寬度不少算 1 公分', () => {
  assert.equal(C.check(door(90, 210), box(210, 85, 88)).level, 'ok');
  assert.equal(C.maxWidth([{ type: 'elevator', v: { dw: 90, dh: 210, cw: 140, cd: 80, ch: 210 } }], box(210, 80, 80)), 210);
});
test('平台上可以橫著搬', () => assert.notEqual(C.check({ type: 'stairs', v: { w: 104, d: 95, pw: 218, h: 230 } }, box(98, 94, 60, { upright: true })).level, 'no'));
test('不完整或不合理的輸入不計算', () => {
  assert.equal(C.check(door('', 200), box(1, 2, 3)), null);
  assert.equal(C.check(door(80, 200), box('x', 2, 3)), null);
  assert.equal(C.check({ type: 'constructor', v: {} }, box(1, 2, 3)), null);
  for (const v of [NaN, Infinity, -5, 0, 1e9, null, true]) assert.equal(C.num(v), null);
  assert.equal(C.stepReady({ type: 'stairs', v: { w: 100, d: 100, pw: 90, h: 200 } }), false);
});
test('整體結論由最糟的一關決定', () => {
  assert.deepEqual(C.verdict([{ level: 'ok', margin: 9 }, null, { level: 'no', margin: -2 }]), { level: 'no', worst: 2 });
  assert.equal(C.verdict([null]).level, 'none');
});

test('一關的計算夠快', () => {
  const t = process.hrtime.bigint();
  for (let i = 0; i < 10; i++) C.check({ type: 'stairs', v: { w: 90, d: 90, pw: 190, h: 210 } }, box(230, 95, 90, { arm: 60, back: 20 }));
  const ms = Number(process.hrtime.bigint() - t) / 1e7;
  assert.ok(ms < 250, `${ms} ms`);
});
