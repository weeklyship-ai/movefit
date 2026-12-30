/* 把計算結果畫成會動的示意圖（SVG）。只用 createElementNS / textContent，不插入 HTML 字串。 */
(function (root) {
  'use strict';
  const C = root.Movefit, NS = 'http://www.w3.org/2000/svg';
  const W = C.WALL, FAR = 3000; // 地板畫超出圖框，寬螢幕兩側才不會露出斷面
  let uid = 0;
  function el(tag, attrs, parent, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    if (parent) parent.append(n);
    return n;
  }
  const f1 = (n) => String(Math.round(n * 10) / 10);

  /* 公分座標（y 向上）→ SVG（y 向下） */
  const rect = (g, x0, y0, x1, y1, cls) => el('rect', { x: x0, y: -y1, width: x1 - x0, height: y1 - y0, class: cls }, g);

  function dim(g, x0, y0, x1, y1, label, fs, side) {
    el('path', { d: `M${x0} ${-y0}L${x1} ${-y1}`, class: 'dim-line' }, g);
    const v = Math.abs(x1 - x0) < 0.01, k = fs * 0.35;
    for (const [x, y] of [[x0, y0], [x1, y1]]) el('path', { d: v ? `M${x - k} ${-y}h${2 * k}` : `M${x} ${-y - k}v${2 * k}`, class: 'dim-line' }, g);
    const t = el('text', { x: (x0 + x1) / 2 + (v ? side * fs * 0.5 : 0), y: -(y0 + y1) / 2 + (v ? fs * 0.35 : -fs * 0.5), 'font-size': fs, class: 'dim-text', 'text-anchor': v ? (side > 0 ? 'start' : 'end') : 'middle' }, g, label);
    return t;
  }

  function base(svg, box, cls) {
    svg.replaceChildren();
    const [x0, y0, x1, y1] = box, id = 'mf' + (++uid);
    svg.setAttribute('viewBox', `${x0} ${-y1} ${x1 - x0} ${y1 - y0}`);
    svg.setAttribute('class', cls);
    const defs = el('defs', {}, svg);
    const p = el('pattern', { id: id + 't', width: 46, height: 46, patternUnits: 'userSpaceOnUse' }, defs);
    el('rect', { width: 46, height: 46, class: 'floor' }, p);
    for (const [x, y, r, c] of [[6, 9, 1.7, 'a'], [19, 4, 1.1, 'b'], [31, 12, 2, 'c'], [41, 25, 1.3, 'a'], [12, 24, 2.1, 'b'], [25, 30, 1.2, 'a'], [36, 39, 1.8, 'b'], [8, 40, 1.4, 'c'], [21, 43, 1, 'a']]) el('circle', { cx: x, cy: y, r, class: 'chip-' + c }, p);
    el('rect', { x: x0, y: -y1, width: x1 - x0, height: y1 - y0, class: 'wall' }, svg);
    return { floor: `fill:url(#${id}t)`, g: el('g', {}, svg) };
  }

  /* 主圖：俯視或側面 */
  function scene(svg, res) {
    const { type, v, how } = res, s = C.realSize(res);
    const mode = how.mode, R = Math.max(110, Math.min(s.L, 260) * 0.9);
    let box, floors, dims, extra = () => {};
    if (type === 'elevator' && mode !== 'yaw') {
      box = [-R - W, -26, v.cd + 34, v.ch + 30];
      floors = [[-FAR, 0, -W, FAR, 'air'], [-W, 0, 0, v.dh, 'air'], [0, 0, v.cd, v.ch, 'car']];
      dims = (g, fs) => { dim(g, 0, -fs * 1.55, v.cd, -fs * 1.55, `深 ${f1(v.cd)}`, fs, 1); dim(g, v.cd - fs * 0.8, 0, v.cd - fs * 0.8, v.ch, `高 ${f1(v.ch)}`, fs, -1); dim(g, -W - fs, 0, -W - fs, v.dh, `門高 ${f1(v.dh)}`, fs, -1); };
    } else if (type === 'elevator') {
      const o = (v.cw - v.dw) / 2;
      box = [-R - W, -24, v.cd + 26, v.cw + 30];
      floors = [[-FAR, -FAR, -W, FAR], [-W, o, 0, o + v.dw], [0, 0, v.cd, v.cw, 'car']];
      dims = (g, fs) => { dim(g, 0, v.cw + fs * 0.35, v.cd, v.cw + fs * 0.35, `深 ${f1(v.cd)}`, fs, 1); dim(g, -W - fs, o, -W - fs, o + v.dw, `門 ${f1(v.dw)}`, fs, -1); dim(g, v.cd - fs * 0.8, 0, v.cd - fs * 0.8, v.cw, `寬 ${f1(v.cw)}`, fs, -1); };
    } else if (type === 'corner') {
      box = [-R, -22, v.w2 + 22, v.w1 + R];
      floors = [[-FAR, 0, v.w2, v.w1], [0, 0, v.w2, FAR]];
      dims = (g, fs) => { dim(g, -R + fs * 1.2, 0, -R + fs * 1.2, v.w1, f1(v.w1), fs, 1); dim(g, 0, v.w1 + R - fs * 2.2, v.w2, v.w1 + R - fs * 2.2, f1(v.w2), fs, 1); };
    } else if (type === 'turnin') {
      const right = 70;
      box = [-R, -20, v.dw + right, v.w1 + W + R * 0.8];
      floors = [[-FAR, 0, FAR, v.w1], [0, v.w1, v.dw, v.w1 + W], [-FAR, v.w1 + W, FAR, FAR, 'room']];
      dims = (g, fs) => { dim(g, -R + fs * 1.2, 0, -R + fs * 1.2, v.w1, f1(v.w1), fs, 1); dim(g, 0, v.w1 + W + fs * 0.6, v.dw, v.w1 + W + fs * 0.6, `門 ${f1(v.dw)}`, fs, 1); };
    } else {
      const mid = Math.max(0, v.pw - 2 * v.w);
      box = [-R, -20, v.d + 22, v.pw + 22];
      floors = [[-FAR, 0, 0, v.w], [-FAR, v.pw - v.w, 0, v.pw], [0, 0, v.d, v.pw]];
      extra = (g) => {
        for (let x = -26; x > -900; x -= 26) for (const y of [0, v.pw - v.w]) el('path', { d: `M${x} ${-y}v${-v.w}`, class: 'tread' }, g);
        if (mid > 0) el('path', { d: `M${-FAR} ${-v.w}H0V${-(v.pw - v.w)}H${-FAR}`, class: 'rail' }, g);
        else el('path', { d: `M${-FAR} ${-v.w}H0`, class: 'rail' }, g);
      };
      dims = (g, fs) => { dim(g, -R + fs * 1.2, 0, -R + fs * 1.2, v.w, f1(v.w), fs, 1); dim(g, 0, v.pw - fs * 1.6, v.d, v.pw - fs * 1.6, `深 ${f1(v.d)}`, fs, 1); dim(g, v.d - fs * 0.7, 0, v.d - fs * 0.7, v.pw, f1(v.pw), fs, -1); };
    }
    const b = base(svg, box, 'scene ' + res.level), fs = Math.max(11, (box[2] - box[0]) / 27);
    for (const [x0, y0, x1, y1, k] of floors) { const r = rect(b.g, x0, y0, x1, y1, k || 'fl'); if (!k || k === 'room') r.setAttribute('style', b.floor); }
    extra(b.g);
    const item = el('g', { class: 'item' }, svg);
    el('rect', { x: -s.L / 2, y: -s.t / 2, width: s.L, height: s.t, rx: Math.min(3, s.t / 6) }, item);
    el('path', { d: `M${-s.L / 2} 0H${s.L / 2}`, class: 'tape' , 'stroke-width': Math.min(9, s.t / 4) }, item);
    dims(el('g', { class: 'dims' }, svg), fs);

    // 時間軸依實際移動量分配；過不去就停在真的卡住的那一格
    const frames = C.path(res), at = [0];
    let end = frames.length - 1, stuck = false;
    if (res.level === 'no') {
      const i = frames.findIndex((f) => C.clash(res, f, s) > 0.8);
      if (i >= 0) { end = Math.max(1, i); stuck = true; }
    }
    for (let i = 1; i < frames.length; i++) at.push(at[i - 1] + Math.hypot(frames[i].x - frames[i - 1].x, frames[i].y - frames[i - 1].y) + Math.abs(frames[i].g - frames[i - 1].g) * 1.6);
    const total = at[end];
    const set = (k) => {
      const d = Math.min(1, Math.max(0, k)) * total;
      let i = 1; while (i < end && at[i] < d) i++;
      const a = frames[i - 1], z = frames[i], u = at[i] > at[i - 1] ? (d - at[i - 1]) / (at[i] - at[i - 1]) : 1;
      item.setAttribute('transform', `translate(${a.x + (z.x - a.x) * u} ${-(a.y + (z.y - a.y) * u)}) rotate(${-(a.g + (z.g - a.g) * u)})`);
    };
    // 最能說明情況的一格：卡住處，或轉到一半
    let key = 1;
    if (!stuck && (type === 'corner' || type === 'stairs' || type === 'turnin')) {
      const i = frames.findIndex((f) => f.g >= (how.g ? how.g * 0.8 : 45));
      key = i > 0 ? at[i] / total : 0.5;
    }
    set(key);
    return { set, key, stuck, ms: Math.min(7000, 1800 + total * 5), view: type === 'elevator' && mode !== 'yaw' ? '從側面看' : '從上面看' };
  }

  /* 正面圖：開口和家具輪廓 */
  function front(svg, res) {
    const o = C.opening(res), pts = o.pts;
    const m = Math.max(o.w, o.h) * 0.16, wide = Math.max(o.w, o.iw), high = Math.max(o.h, o.ih);
    const cx = o.w / 2, box = [cx - wide / 2 - m, -m * 0.9, cx + wide / 2 + m, high + m];
    const b = base(svg, box, 'scene front ' + (o.iw > o.w + 0.05 || o.ih > o.h + 0.05 ? 'no' : res.level === 'no' ? 'ok' : res.level));
    rect(b.g, 0, 0, o.w, o.h, 'air');
    rect(b.g, box[0], box[1], box[2], 0, 'base');
    const item = el('g', { class: 'item' }, svg), dx = cx - o.iw / 2;
    el('polygon', { points: pts.map(([x, y]) => `${x + dx},${-y}`).join(' ') }, item);
    el('rect', { x: 0, y: -o.h, width: o.w, height: o.h, class: 'frame' }, svg);
    const fs = Math.max(11, (box[2] - box[0]) / 13), g = el('g', { class: 'dims' }, svg);
    el('text', { x: cx, y: -high - m * 0.3, 'font-size': fs, class: 'dim-text', 'text-anchor': 'middle' }, g, `開口 ${f1(o.w)}×${f1(o.h)}`);
    el('text', { x: cx, y: m * 0.62, 'font-size': fs, class: 'dim-text', 'text-anchor': 'middle' }, g, `家具 ${f1(o.iw)}×${f1(o.ih)}`);
  }

  root.MovefitDraw = { scene, front };
})(self);
