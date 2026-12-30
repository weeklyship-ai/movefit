/* 首頁示範：和 App 用同一套計算與畫圖。 */
(() => {
  'use strict';
  const C = window.Movefit, svg = document.getElementById('demo'), cap = document.getElementById('demoText');
  const DEMO = {
    stairs: [{ type: 'stairs', v: { w: 100, d: 105, pw: 215, h: 205 } }, { w: 152, d: 188, h: 25 }, '5 尺床墊立著搬，樓梯轉得過去'],
    elevator: [{ type: 'elevator', v: { dw: 90, dh: 210, cw: 140, cd: 135, ch: 235 } }, { w: 216, d: 82, h: 78 }, '216 公分的沙發，要在電梯裡立起來'],
    bed: [{ type: 'elevator', v: { dw: 90, dh: 210, cw: 140, cd: 135, ch: 230 } }, { w: 182, d: 188, h: 25 }, '6 尺床墊，進不了這台電梯'],
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, a = null, k = 0, last = 0;
  function tick(now) {
    if (last) k += Math.min(60, now - last) / a.ms;
    last = now;
    a.set(Math.min(1, k));
    if (k > 1.25) { raf = 0; return; } // 播一次就停，按按鈕可重看
    raf = requestAnimationFrame(tick);
  }
  function show(id) {
    const [step, item, text] = DEMO[id];
    const r = C.check(step, { ...item, upright: false }, 3);
    cancelAnimationFrame(raf); raf = 0;
    a = window.MovefitDraw.scene(svg, r); cap.textContent = text; cap.className = 'demo-t ' + r.level;
    svg.setAttribute('aria-label', '示範：' + text);
    for (const b of document.querySelectorAll('[data-demo]')) b.setAttribute('aria-pressed', b.dataset.demo === id);
    if (still.matches) { a.set(a.stuck ? 1 : a.key); return; }
    k = 0; last = 0; a.set(0); raf = requestAnimationFrame(tick);
  }
  for (const b of document.querySelectorAll('[data-demo]')) b.onclick = () => show(b.dataset.demo);
  show('stairs');
})();
