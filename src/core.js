/* 搬得進嗎：幾何核心。單位一律公分、角度一律度。沒有 DOM，可在 Node 測試。
 *
 * 家具當成硬的長方體（沙發可另外給扶手高、椅背厚，側面變成五邊形）。
 * 每一關都問同一個問題：「有沒有一種擺法，能一路過去而不碰牆？」
 * 模型偏保守：說過得去的，動畫裡每一格都不會碰牆；說過不去的，老師傅仍可能有辦法。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Movefit = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const WALL = 12; // 走道轉進房門時的牆厚（含門框）
  const SLOPE = 36; // 樓梯坡度，約等於級高 18、級深 25 公分
  const EPS = 1e-6;
  const SIN = [], COS = [];
  for (let i = 0; i <= 360; i++) { SIN.push(Math.sin(i * Math.PI / 180)); COS.push(Math.cos(i * Math.PI / 180)); }
  SIN[0] = SIN[180] = 0; COS[90] = 0;
  const sin = (g) => SIN[g] ?? Math.sin(g * Math.PI / 180), cos = (g) => COS[g] ?? Math.cos(g * Math.PI / 180);

  /* 每種關卡要量的欄位 */
  const TYPES = {
    door: { name: '門或最窄處', fields: { w: '淨寬', h: '淨高' } },
    elevator: { name: '電梯', fields: { dw: '門寬', dh: '門高', cw: '車廂寬', cd: '車廂深', ch: '車廂高' } },
    corner: { name: '走道轉彎', fields: { w1: '轉彎前走道寬', w2: '轉彎後走道寬', h: '最低高度' } },
    turnin: { name: '走道轉進門', fields: { w1: '門前走道寬', dw: '門淨寬', dh: '門淨高' } },
    stairs: { name: '樓梯折返', fields: { w: '樓梯寬', d: '平台深', pw: '平台寬', h: '最低高度' } },
  };
  const LIMIT = { min: 1, max: 1000 };
  const num = (v) => {
    if (v === '' || v === null || v === undefined || typeof v === 'boolean') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= LIMIT.min && n <= LIMIT.max ? Math.round(n * 10) / 10 : null;
  };
  const stepReady = (s) => !!s && Object.hasOwn(TYPES, s.type) && Object.keys(TYPES[s.type].fields).every((k) => num(s.v && s.v[k]) !== null)
    && !(s.type === 'stairs' && num(s.v.pw) < num(s.v.w));
  const itemReady = (it) => !!it && ['w', 'd', 'h'].every((k) => num(it[k]) !== null);

  /* 沙發側面：x 是深度（0 = 椅背那側），y 是高度 */
  function profile(it) {
    const arm = num(it.arm), back = num(it.back);
    if (it.upright || arm === null || back === null || arm >= it.h || back >= it.d) return null;
    return [[0, 0], [it.d, 0], [it.d, arm], [back, it.h], [0, it.h]];
  }
  const boxPoly = (b, c) => [[0, 0], [b, 0], [b, c], [0, c]];
  function rotatePoly(poly, deg) {
    const s = SIN[deg], c = COS[deg];
    const r = poly.map(([x, y]) => [x * c - y * s, x * s + y * c]);
    const mx = Math.min(...r.map((p) => p[0])), my = Math.min(...r.map((p) => p[1]));
    return r.map(([x, y]) => [x - mx, y - my]);
  }

  /* 走訪所有擺法，由簡單到複雜；visit 回傳真值就停下來。
   * a = 沿前進方向的長度，b = 橫向寬度，c = 高度；kind: flat 平放、roll 往側邊傾、pitch 前端抬高 */
  const PERMS = [['w', 'd', 'h'], ['d', 'w', 'h'], ['w', 'h', 'd'], ['h', 'w', 'd'], ['d', 'h', 'w'], ['h', 'd', 'w']];
  const UPRIGHT = PERMS.slice(0, 2), ROLLS = [PERMS[0], PERMS[1], PERMS[5]], PITCHES = PERMS.slice(0, 3);
  function eachPose(it, visit) {
    const up = it.upright, prof = profile(it);
    const go = (kind, ang, [axis, side, top], a, b, c, prf) => visit({ kind, ang, axis, side, up: top, a, b, c, prof: !!prf });
    for (const m of up ? UPRIGHT : PERMS) if (go('flat', 0, m, it[m[0]], it[m[1]], it[m[2]])) return;
    const roll = (m, g) => {
      const a = it[m[0]], b = it[m[1]], c = it[m[2]];
      if (prof && m[0] === 'w') { const [x, y] = extentAt(prof, g); return go('roll', g, m, a, x, y, true); }
      return go('roll', g, m, a, b * COS[g] + c * SIN[g], b * SIN[g] + c * COS[g]);
    };
    const pitch = (m, g) => {
      const a = it[m[0]], b = it[m[1]], c = it[m[2]];
      return go('pitch', g, m, a * COS[g] + c * SIN[g], b, a * SIN[g] + c * COS[g]);
    };
    for (let e = 1; e <= 45; e++) {
      for (const g of up || e === 45 ? [e] : [e, 90 - e]) {
        for (const m of up ? UPRIGHT : ROLLS) if (roll(m, g) || (prof && m[0] === 'w' && roll(m, g + 90))) return;
        for (const m of up ? UPRIGHT : PITCHES) if (pitch(m, g)) return;
        // 沙發整件立起來後，水平轉個角度，讓斜的椅背順著開口
        if (prof) for (const q of [g, g + 90]) { const [x, y] = extentAt(prof, q); if (go('spin', q, ['d', 'h', 'w'], y, x, it.w)) return; }
      }
    }
  }
  const poses = (it) => { const out = []; eachPose(it, (p) => { out.push(p); }); return out; };
  function extentAt(poly, g) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [px, py] of poly) {
      const x = px * COS[g] - py * SIN[g], y = px * SIN[g] + py * COS[g];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return [x1 - x0, y1 - y0];
  }
  /* 從前進方向看過去的輪廓（畫圖用），貼齊原點 */
  function outline(p, it) {
    if (p.kind === 'roll') return rotatePoly(p.prof ? profile(it) : boxPoly(it[p.side], it[p.up]), p.ang);
    return boxPoly(p.b, p.c);
  }

  /* 長 L、厚 t 的長方形，從寬 w1 的走道轉 90 度進寬 w2 的走道。
   * 貼著外側兩面牆轉時，內側轉角到長邊的距離 = w1·cosθ + w2·sinθ − L·sinθ·cosθ，全程都要 ≥ t。 */
  const cornerGap = (w1, w2, L, g) => w1 * COS[g] + w2 * SIN[g] - L * SIN[g] * COS[g];
  function canPivot(w1, w2, L, t) {
    if (cornerGap(w1, w2, L, 45) < t - EPS) return false;
    for (let g = 0; g <= 90; g++) if (cornerGap(w1, w2, L, g) < t - EPS) return false;
    return true;
  }

  /* 長方形（後下角在 (x,y)、角度 g）在水平帶 lo..hi 內佔到的 x 範圍，沒碰到回傳 null */
  function rectPts(x, y, L, t, g) {
    const s = sin(g), c = cos(g);
    return [[x, y], [x + L * c, y + L * s], [x + L * c - t * s, y + L * s + t * c], [x - t * s, y + t * c]];
  }
  function bandRange(pts, lo, hi) {
    let min = Infinity, max = -Infinity;
    const add = (x) => { if (x < min) min = x; if (x > max) max = x; };
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      if (p[1] >= lo && p[1] <= hi) add(p[0]);
      for (const y of [lo, hi]) if ((p[1] - y) * (q[1] - y) < 0) add(p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]));
    }
    return max < min ? null : [min, max];
  }

  /* 電梯俯視：直直推到頂住後壁，再在車廂裡水平轉斜，讓尾端進門。門當作在車廂正中間。
   * 每個角度算出「左右可以放的範圍」，相鄰角度的範圍要接得起來才算過得去。 */
  function yaw(v, L, t) {
    const o = (v.cw - v.dw) / 2;
    if (L < t || o < 0) return null;
    const ys = [];
    let prev = null;
    for (let g = 0; g <= 90; g++) {
      const x0 = v.cd - L * COS[g], left = x0 - t * SIN[g];
      const flip = rectPts(x0, 0, L, t, g).map(([x, y]) => [y, x]);
      const r = bandRange(flip, -WALL, 0);
      let lo = x0 >= 0 ? 0 : -Infinity, hi = v.cw - L * SIN[g] - t * COS[g];
      if (r) { lo = Math.max(lo, o - r[0]); hi = Math.min(hi, o + v.dw - r[1]); }
      if (lo > hi + EPS || (prev && (lo > prev[1] + EPS || hi < prev[0] - EPS))) return null;
      prev = [lo, hi]; ys.push([lo, hi]);
      if (left >= -EPS) return { mode: 'yaw', L, t, g1: g, ys };
    }
    return null;
  }

  /* 樓梯斜段的頭頂空間。樓梯和天花板都當成 SLOPE 度的平行斜面，h 是垂直高度。
   * 家具沿樓梯方向長 L、高 c，兩種搬法擇一：順著樓梯斜放，或往上坡方向靠（像用推車拉上去）。 */
  function flight(h, L, c, upright, flat) {
    const half = SLOPE / 2;
    if (flat || !upright) {
      if (c <= h * COS[SLOPE] + EPS && c / COS[half] + L / 2 * SIN[half] / COS[half] <= h + EPS) return true;
    }
    const max = upright ? (flat ? 45 : 0) : 90;
    for (let g = 0; g <= max; g++) {
      if (c * COS[g] + L * SIN[g] > h + EPS) return false; // 在平地上斜起來時就先頂到
      if (c * Math.abs(COS[g + SLOPE]) + L * SIN[g + SLOPE] <= h * COS[SLOPE] + EPS) return true;
    }
    return false;
  }

  /* 每種關卡：給一種擺法，回傳怎麼過（null = 過不去） */
  const RULES = {
    door: (v, p) => (p.b <= v.w + EPS && p.c <= v.h + EPS ? { mode: 'through' } : null),

    corner(v, p) {
      if (p.c > v.h + EPS) return null;
      const L = Math.max(p.a, p.b), t = Math.min(p.a, p.b);
      if (t > Math.min(v.w1, v.w2) + EPS) return t <= v.w1 + EPS && L <= v.w2 + EPS ? { mode: 'slide', L, t } : null;
      if (canPivot(v.w1, v.w2, L, t)) return { mode: 'pivot', L, t };
      // 不轉向：直直推進去，再橫著移走（或反過來）
      if (L <= v.w2 + EPS && t <= v.w1 + EPS) return { mode: 'slide', L, t };
      if (L <= v.w1 + EPS && t <= v.w2 + EPS) return { mode: 'slide', L: t, t: L };
      return null;
    },

    turnin(v, p) {
      if (p.c > v.dh + EPS) return null;
      const L = Math.max(p.a, p.b), t = Math.min(p.a, p.b);
      if (t > Math.min(v.w1, v.dw) + EPS) return null;
      if (L <= v.dw + EPS) return { mode: 'slide', L, t };
      for (let g = 0; g <= 90; g += 0.5) {
        const r = L * sin(g) + t * cos(g) <= v.w1 ? null : bandRange(rectPts(0, 0, L, t, g), v.w1, v.w1 + WALL);
        if (r && r[1] - r[0] > v.dw - 0.5) return null; // 留 5 mm，涵蓋取樣角度之間的誤差
        // 這個角度整件都能滑過門框
        if (g > 0 && (t + WALL * cos(g)) / sin(g) <= v.dw + EPS) return { mode: 'pivot', L, t, g };
      }
      return null;
    },

    stairs(v, p, it) {
      if (p.c > v.h + EPS) return null;
      const L = Math.max(p.a, p.b), t = Math.min(p.a, p.b);
      const up = (along) => flight(v.h, along, p.c, it.upright, p.kind === 'flat');
      // 不轉向：推進平台、橫移、倒退著上去
      if (t <= v.w + EPS && L <= v.d + EPS && up(L)) return { mode: 'slide', L, t };
      if (L <= v.w + EPS && t <= v.d + EPS && up(t)) return { mode: 'slide', L: t, t: L };
      if (t > v.w + EPS || L > v.pw + EPS || !canPivot(v.w, v.d, L, t)) return null;
      for (let g = 0; g <= 90; g++) if (L * SIN[g] + t * COS[g] > v.pw + EPS) return null;
      return up(L) ? { mode: 'pivot', L, t } : null;
    },

    /* 電梯看側面：前端先進門，頂到車廂後壁，再順勢立起來 */
    elevator(v, p, it) {
      const wide = Math.min(v.dw, v.cw);
      if (p.b > wide + EPS) return null;
      if (p.kind === 'roll') return p.a <= v.cd + EPS && p.c <= Math.min(v.dh, v.ch) + EPS ? { mode: 'lift', L: p.a, t: p.c, g0: 0, g1: 0 } : null;
      if (p.kind === 'pitch') return null; // 抬高的過程由 flat 擺法一次掃完
      const L = p.a, t = p.c, max = it.upright ? 45 : 90;
      let starts = [], ends = [], best = null;
      const close = () => {
        for (const s of starts) for (const e of ends) {
          const cost = Math.abs(s - e) * 2 + s;
          if (!best || cost < best.cost) best = { cost, g0: s, g1: e };
        }
        starts = []; ends = [];
      };
      for (let g = 0; g <= max; g++) {
        const len = L * COS[g] + t * SIN[g], high = L * SIN[g] + t * COS[g];
        const inside = len <= v.cd + EPS, low = high <= v.dh + EPS;
        if (high > v.ch + EPS || !(inside || low || cornerGap(v.dh, v.cd, L, g) >= t - EPS)) { close(); continue; }
        if (low) starts.push(g);
        if (inside) ends.push(g);
      }
      close();
      // 幾乎立直才進得去的，等同「整件立起來」那種擺法，留給它回報
      if (best && best.g0 > 45 && best.g0 === best.g1) return null;
      if (best) return { mode: 'lift', L, t, g0: best.g0, g1: best.g1 };
      return p.c <= Math.min(v.dh, v.ch) + EPS ? yaw(v, p.a, p.b) : null;
    },
  };

  const clean = (step) => {
    const v = {};
    for (const k of Object.keys(TYPES[step.type].fields)) v[k] = num(step.v[k]);
    return v;
  };
  const cleanItem = (it) => ({ w: num(it.w), d: num(it.d), h: num(it.h), arm: num(it.arm), back: num(it.back), upright: !!it.upright });
  const grow = (it, x) => {
    const f = (n) => (n === null ? null : Math.max(0.5, n + x));
    return { ...it, w: f(it.w), d: f(it.d), h: f(it.h), arm: f(it.arm), back: f(it.back) };
  };
  function find(type, v, it) {
    const rule = RULES[type];
    let hit = null;
    eachPose(it, (p) => { const how = rule(v, p, it); if (how) hit = { pose: p, how }; return how; });
    return hit;
  }
  /* 在 [lo, hi] 找最大的 x 使 ok(x) 成立（ok 隨 x 增加由真變假） */
  function bisect(lo, hi, ok, tol = 0.05) {
    if (ok(hi)) return hi;
    if (!ok(lo)) return null;
    while (hi - lo > tol) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
    return lo;
  }

  /* 檢查一關。margin = 家具每個方向再大多少公分仍過得去（負數 = 差多少） */
  function check(step, item, gap = 5) {
    if (!stepReady(step) || !itemReady(item)) return null;
    const v = clean(step), it = cleanItem(item), type = step.type;
    const passes = !!find(type, v, it);
    const big = Math.max(it.w, it.d, it.h);
    const fits = (x) => !!find(type, v, grow(it, x));
    let m = passes ? bisect(0, 60, fits) : bisect(-big, 0, fits);
    if (m !== null) { const near = Math.round(m * 10) / 10; if (near > m && fits(near)) m = near; } // 二分搜尋會略低，補回整齊的數字
    const margin = m === null ? -big : m;
    const sol = find(type, v, grow(it, passes ? Math.min(margin, gap) : margin));
    const level = !passes ? 'no' : margin < gap ? 'tight' : 'ok';
    const res = { type, level, margin, v, pose: sol && sol.pose, how: sol && sol.how, item: it, grown: passes ? Math.min(margin, gap) : margin };
    if (!passes) {
      // 只縮一邊、或只放寬一個開口，各要多少公分
      // 進位後再驗一次，保證照著改真的過得去
      const least = (cap, ok) => {
        const x = cap > 0 ? bisect(-cap, 0, (y) => ok(-y)) : null;
        if (x === null) return null;
        for (let c = Math.max(0.5, Math.floor(-x * 2) / 2); c <= cap; c += 0.5) if (ok(c)) return c;
        return null;
      };
      const list = (keys, f) => keys.map((key) => ({ key, cm: f(key) })).filter((q) => q.cm !== null).sort((p, q) => p.cm - q.cm);
      res.fixItem = list(['w', 'd', 'h'], (k) => least(it[k] - 1, (c) => !!find(type, v, { ...it, [k]: it[k] - c })));
      const cap = (k) => (type === 'elevator' && k === 'dw' ? v.cw - v.dw : type === 'stairs' && k === 'w' ? v.pw - v.w : 200);
      res.fixOpen = list(Object.keys(v), (k) => least(cap(k), (c) => !!find(type, { ...v, [k]: v[k] + c }, it)));
      const q = realSize(res);
      res.headroom = type === 'stairs' && q.c <= v.h + EPS && !flight(v.h, q.L, q.c, it.upright, res.pose.kind === 'flat');
    }
    return res;
  }

  /* 深和高不變，整條路線最長能搬多寬的家具（回傳公分，無解為 null） */
  function maxWidth(steps, item, gap = 0) {
    const ready = steps.filter(stepReady);
    if (!ready.length || !itemReady(item)) return null;
    const it = cleanItem(item);
    const ok = (w) => ready.every((s) => !!find(s.type, clean(s), grow({ ...it, w }, gap)));
    const x = bisect(1, 400, ok, 0.2);
    return x === null ? null : ok(Math.floor(x) + 1) && x < 400 ? Math.floor(x) + 1 : Math.floor(x);
  }

  /* 整條路線的結論：最糟的一關決定結果 */
  function verdict(results) {
    const r = results.filter(Boolean);
    if (!r.length) return { level: 'none', worst: -1 };
    let worst = -1;
    results.forEach((x, i) => { if (x && (worst < 0 || x.margin < results[worst].margin)) worst = i; });
    return { level: results[worst].level, worst };
  }

  /* 動畫路徑：一串 {x, y, g}，(x, y) 是長方形中心、g 是角度。用放大過的尺寸算，所以畫出來會留縫。 */
  function path(res) {
    if (!res || !res.how) return [];
    const { type, v, how } = res;
    const { mode } = how;
    const { L, t } = res.level === 'no' ? realSize(res) : how; // 過不去時用真正的大小，才看得出卡在哪
    const out = [];
    const put = (x, y, g) => { // (x, y) = 後下角
      const s = sin(g), c = cos(g);
      out.push({ x: x + (L * c - t * s) / 2, y: y + (L * s + t * c) / 2, g });
    };
    const line = (n, f) => { for (let i = 0; i <= n; i++) f(i / n); };
    const mix = (a, b, k) => a + (b - a) * k;
    if (type === 'door') return [];
    if (mode === 'yaw') {
      // 從最後一格往回挑位置，左右移動最少
      const y = new Array(how.ys.length);
      for (let g = how.g1; g >= 0; g--) {
        const [lo, hi] = how.ys[g], want = g === how.g1 ? (lo + hi) / 2 : y[g + 1];
        y[g] = Math.min(hi, Math.max(lo, want));
      }
      line(40, (k) => put(mix(-L - 40, v.cd - L, k), y[0], 0));
      for (let g = 1; g <= how.g1; g++) put(v.cd - L * COS[g], y[g], g);
      return out;
    }
    if (type === 'elevator') {
      const x0 = v.cd - L * COS[how.g0];
      line(40, (k) => put(mix(x0 - v.cd - L - 40, x0, k), 0, how.g0));
      const d = how.g1 >= how.g0 ? 1 : -1;
      for (let g = how.g0; g !== how.g1; g += d) put(v.cd - L * COS[g + d], 0, g + d);
      return out;
    }
    if (type === 'corner') {
      const run = Math.max(L, 60) + 40;
      if (mode === 'pivot') {
        line(40, (k) => put(mix(-run - L, v.w2 - L, k), 0, 0));
        for (let g = 1; g <= 90; g++) put(v.w2 - L * COS[g], 0, g);
        line(40, (k) => put(v.w2, mix(0, v.w1 + run, k), 90));
      } else {
        line(40, (k) => put(mix(-run - L, v.w2 - L, k), 0, 0));
        line(40, (k) => put(v.w2 - L, mix(0, v.w1 + run, k), 0));
      }
      return out;
    }
    if (type === 'stairs') {
      const run = Math.max(L, 60) + 40;
      line(40, (k) => put(mix(-run - L, v.d - L, k), 0, 0));
      if (mode === 'slide') {
        line(30, (k) => put(v.d - L, mix(0, v.pw - t, k), 0));
        line(40, (k) => put(mix(v.d - L, -run - L, k), v.pw - t, 0));
        return out;
      }
      for (let g = 1; g <= 90; g++) put(v.d - L * COS[g], 0, g);
      line(20, (k) => put(v.d, mix(0, v.pw - L, k), 90));
      // 上下鏡射、倒著走就是轉出去的那一半
      const half = out.slice(0, 131).reverse().map((f) => ({ x: f.x, y: v.pw - f.y, g: 180 - f.g }));
      return out.concat(half.slice(1));
    }
    // turnin：開口在 x = 0..dw、牆在 y = w1..w1+WALL
    if (mode === 'slide') {
      const x = (v.dw - L) / 2;
      line(40, (k) => put(mix(x - v.dw - L - 40, x, k), 0, 0));
      line(40, (k) => put(x, mix(0, v.w1 + WALL + 30, k), 0));
      return out;
    }
    const top = (g) => (L * cos(g) - t * sin(g));
    const at = (g, y) => { // 讓門框裡的那一段置中
      const r = bandRange(rectPts(0, y, L, t, g), v.w1, v.w1 + WALL);
      return r ? (v.dw - r[0] - r[1]) / 2 : v.dw / 2 - top(g);
    };
    const x0 = at(0, 0);
    line(40, (k) => put(mix(x0 - L - 60, x0, k), 0, 0));
    for (let g = 0.5; g <= how.g; g += 0.5) put(at(g, 0), 0, g);
// 沿著自己的方向滑出去：中心線一直對準門框正中間
    const thru = (y) => {
      const far = (v.w1 + WALL / 2 - y - t * cos(how.g) / 2) / sin(how.g);
      return v.dw / 2 + t * sin(how.g) / 2 - far * cos(how.g);
    };
    const xe = at(how.g, 0);
    line(10, (k) => put(mix(xe, thru(0), k), 0, how.g));
    line(60, (k) => { const y = k * (v.w1 + WALL); put(thru(y), y, how.g); });
    return out;
  }

  /* 牆壁（給畫圖和測試用）：一串凸多邊形 */
  function walls(type, v, mode) {
    const F = 1200, box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    if (mode === 'yaw') {
      const o = (v.cw - v.dw) / 2;
      return [box(-WALL, -F, 0, o), box(-WALL, o + v.dw, 0, F), box(v.cd, -F, F, F), box(0, -F, v.cd, 0), box(0, v.cw, v.cd, F)];
    }
    switch (type) {
      case 'elevator': return [box(-F, -F, F, 0), box(v.cd, -F, F, F), box(-WALL, v.dh, 0, F), box(0, v.ch, F, F)];
      case 'corner': return [box(-F, -F, F, 0), box(v.w2, -F, F, F), box(-F, v.w1, 0, F)];
      case 'stairs': return [box(-F, -F, F, 0), box(v.d, -F, F, F), box(-F, v.pw, F, F)].concat(v.pw > 2 * v.w ? [box(-F, v.w, 0, v.pw - v.w)] : []);
      case 'turnin': return [box(-F, -F, F, 0), box(-F, v.w1, 0, v.w1 + WALL), box(v.dw, v.w1, F, v.w1 + WALL)];
      default: return [];
    }
  }

  /* 用原始尺寸重算同一種擺法（計算時的尺寸有加減過餘裕） */
  function realPose(res) {
    const { pose: p, item: it } = res, a = it[p.axis], b = it[p.side], c = it[p.up], s = SIN[p.ang], k = COS[p.ang];
    if (p.kind === 'spin') {
      const [x, y] = extentAt(profile(it) || boxPoly(it.d, it.h), p.ang);
      return { ...p, a: y, b: x, c };
    }
    if (p.kind === 'roll') {
      const [x, y] = extentAt(p.prof && profile(it) ? profile(it) : boxPoly(b, c), p.ang);
      return { ...p, a, b: x, c: y };
    }
    return p.kind === 'pitch' ? { ...p, a: a * k + c * s, b, c: a * s + c * k } : { ...p, a, b, c };
  }
  /* 圖上那個長方形的實際長 L、厚 t */
  function realSize(res) {
    const { how, pose: p } = res, q = realPose(res);
    if (how.mode === 'through') return { L: q.a, t: q.b, c: q.c };
    if (how.mode === 'lift') return { L: q.a, t: q.c, c: q.b };
    return Math.abs(how.L - p.a) <= Math.abs(how.L - p.b) ? { L: q.a, t: q.b, c: q.c } : { L: q.b, t: q.a, c: q.c };
  }
  /* 家具在這一格插進牆裡多深（分離軸定理；負數或 0 = 沒碰到） */
  function clash(res, f, s) {
    const a = sin(f.g), c = cos(f.g);
    const A = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [f.x + (i * s.L * c - j * s.t * a) / 2, f.y + (i * s.L * a + j * s.t * c) / 2]);
    let worst = -Infinity;
    for (const B of walls(res.type, res.v, res.how.mode)) {
      let depth = Infinity;
      for (const [nx, ny] of [[1, 0], [0, 1], [c, a], [-a, c]]) {
        const span = (P) => { const d = P.map((q) => q[0] * nx + q[1] * ny); return [Math.min(...d), Math.max(...d)]; };
        const p = span(A), q = span(B);
        depth = Math.min(depth, p[1] - q[0], q[1] - p[0]);
      }
      worst = Math.max(worst, depth);
    }
    return worst;
  }
  /* 正面看：這一關最小的開口，和家具通過時的輪廓 */
  function opening(res) {
    const { type, v, how } = res, q = realPose(res), s = realSize(res);
    const [w, h] = { door: [v.w, v.h], elevator: [Math.min(v.dw, v.cw), Math.min(v.dh, v.ch)], corner: [Math.min(v.w1, v.w2), v.h], turnin: [v.dw, v.dh], stairs: [v.w, v.h] }[type];
    let pts;
    if (type === 'door' || (type === 'elevator' && how.mode !== 'yaw' && q.kind === 'roll')) pts = q.kind === 'roll' ? outline(q, res.item) : boxPoly(q.b, q.c);
    else if (how.mode === 'lift') pts = boxPoly(s.c, s.L * SIN[how.g0] + s.t * COS[how.g0]);
    else if (type === 'corner' && how.mode === 'slide') return { w: v.w2, h, iw: s.L, ih: s.c, pts: boxPoly(s.L, s.c) };
    else pts = boxPoly(type === 'turnin' && how.mode === 'slide' ? s.L : s.t, s.c);
    return { w, h, pts, iw: Math.max(...pts.map((p) => p[0])), ih: Math.max(...pts.map((p) => p[1])) };
  }

  return { TYPES, WALL, SLOPE, flight, num, stepReady, itemReady, profile, poses, outline, check, maxWidth, verdict, path, walls, realSize, clash, opening, canPivot, find, LIMIT };
});
