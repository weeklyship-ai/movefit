/* 搬得進嗎：App。資料只存在這台裝置（localStorage 的 movefit:state）。 */
(() => {
  'use strict';
  const C = window.Movefit, Draw = window.MovefitDraw, $ = (id) => document.getElementById(id);
  const KEY = 'movefit:state', THEME = 'movefit:theme';
  const DIM = { w: '寬', d: '深', h: '高' };
  const LEVEL = { ok: ['過得去', '✓'], tight: ['很緊', '!'], no: ['過不去', '✕'], none: ['還沒量', '–'] };
  const GAPS = [0, 3, 5, 8];
  const MAX = { items: 12, steps: 12 };

  /* 常見大小只是起點，介面會提醒改成商品頁的數字 */
  const ITEMS = [
    ['三人沙發', 210, 90, 85, { sofa: true }], ['雙人沙發', 160, 85, 85, { sofa: true }], ['雙人床墊 5 尺', 152, 188, 25, { soft: true }], ['加大床墊 6 尺', 182, 188, 25, { soft: true }],
    ['單人床墊 3.5 尺', 106, 188, 25, { soft: true }], ['衣櫃', 120, 60, 200], ['對開冰箱', 91, 75, 178, { upright: true }], ['雙門冰箱', 60, 70, 170, { upright: true }],
    ['滾筒洗衣機', 60, 65, 85, { upright: true }], ['餐桌', 150, 80, 75], ['書桌', 120, 60, 75], ['其他家具', 100, 60, 80],
  ];
  const HOW = {
    door: '把門開到最大，量門框內側最窄的地方。門片打不到底的話，要扣掉門片。',
    elevator: '有扶手就從扶手量起。計算時把門當作在車廂正中間，電梯外面有足夠的空間。',
    corner: '量牆到牆，扣掉鞋櫃、消防箱。高度量樑或燈的下緣。',
    turnin: '站在門口，量背後的牆到門的距離，就是門前走道寬。計算時當作門後的房間是空的。',
    stairs: '樓梯寬量扶手到牆。平台深是最後一階到對面的牆，平台寬是左牆到右牆。高度從台階往上直直量到天花板最低處。',
  };
  const STEP = {
    door: { w: 90, h: 210 }, elevator: { dw: 90, dh: 210, cw: 140, cd: 135, ch: 230 }, corner: { w1: 120, w2: 120, h: 230 },
    turnin: { w1: 120, dw: 90, dh: 210 }, stairs: { w: 100, d: 100, pw: 210, h: 210 },
  };
  const ROUTES = {
    lift: [['door', '一樓大門'], ['elevator', '電梯'], ['turnin', '走道轉進家門'], ['turnin', '走道轉進房間', { w1: 100, dw: 80, dh: 205 }]],
    walk: [['door', '一樓大門'], ['stairs', '樓梯轉折'], ['turnin', '樓梯口轉進家門', { w1: 110, dw: 90, dh: 205 }], ['turnin', '走道轉進房間', { w1: 100, dw: 80, dh: 205 }]],
    door: [['door', '房間門', { w: 80, h: 205 }]],
  };

  /* ---- 狀態 ---- */
  const text = (s, d) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, 20) : d);
  const newItem = ([name, w, d, h, x = {}]) => ({ done: false, name, w, d, h, arm: null, back: null, upright: !!x.upright, sofa: !!x.sofa, soft: !!x.soft });
  const newStep = ([type, name, v]) => ({ type, name: name || C.TYPES[type].name, v: { ...STEP[type], ...v }, done: false });
  const fresh = () => ({ items: [newItem(ITEMS[0])], cur: 0, steps: ROUTES.lift.map(newStep), open: 0, gap: 5 });
  function sanitize(s) {
    if (!s || typeof s !== 'object' || !Array.isArray(s.items) || !Array.isArray(s.steps)) return fresh();
    const items = s.items.slice(0, MAX.items).filter((i) => i && typeof i === 'object').map((i) => ({
      done: i.done === true, name: text(i.name, '家具'), w: C.num(i.w), d: C.num(i.d), h: C.num(i.h), arm: C.num(i.arm), back: C.num(i.back), upright: i.upright === true, sofa: i.sofa === true, soft: i.soft === true,
    }));
    const steps = s.steps.slice(0, MAX.steps).filter((x) => x && typeof x === 'object' && typeof x.type === 'string' && Object.hasOwn(C.TYPES, x.type)).map((x) => {
      const v = {}; for (const k of Object.keys(C.TYPES[x.type].fields)) v[k] = C.num(x.v && x.v[k]);
      return { type: x.type, name: text(x.name, C.TYPES[x.type].name), v, done: x.done === true };
    });
    const idx = (n, len) => (Number.isInteger(n) && n >= 0 && n < len ? n : 0);
    return { items: items.length ? items : fresh().items, cur: idx(s.cur, items.length), steps, open: s.open === -1 ? -1 : idx(s.open, steps.length), gap: GAPS.includes(s.gap) ? s.gap : 5 };
  }
  const load = () => { try { return sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); } };
  let st = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* 私密瀏覽或空間不足：照常使用，只是不記住 */ } };

  /* ---- 小工具 ---- */
  function h(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n[k] = v; else if (k === 'text') n.textContent = v;
      else if (k.startsWith('aria-')) n.setAttribute(k, String(v));
      else if (v === true) n.setAttribute(k, ''); else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v);
    }
    n.append(...kids.filter((x) => x !== null && x !== false));
    return n;
  }
  const cm = (n) => String(Math.round(n * 10) / 10);
  const badge = (lv, small) => h('span', { class: `lv ${lv}${small ? ' sm' : ''}` }, h('i', { 'aria-hidden': 'true', text: LEVEL[lv][1] }), LEVEL[lv][0]);
  let toastTimer;
  function toast(msg, undo) {
    const t = $('toast');
    t.replaceChildren(h('span', { text: msg }), undo ? h('button', { type: 'button', text: '復原', onclick: () => { t.hidden = true; undo(); } }) : '');
    t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 7000 : 3500);
  }

  /* ---- 計算（同樣的輸入不重算） ---- */
  const memo = new Map();
  function check(step, item) {
    const k = JSON.stringify([step.type, step.v, item.w, item.d, item.h, item.arm, item.back, item.upright, st.gap]);
    if (!memo.has(k)) { if (memo.size > 400) memo.clear(); memo.set(k, C.check(step, item, st.gap)); }
    return memo.get(k);
  }
  const results = (item) => st.steps.map((s) => check(s, item));
  const levelOf = (item, rs = results(item)) => (rs.length && rs.every(Boolean) ? C.verdict(rs).level : C.verdict(rs).level === 'no' ? 'no' : 'none');

  let view = -1; // 正在看哪一關；-1 = 自動看最糟的
  /* ---- 數字欄位 ---- */
  function numField(label, value, on, extra = {}) {
    const input = h('input', { type: 'number', inputmode: 'decimal', min: 1, max: 1000, step: 'any', value: value ?? '', ...extra });
    const wrap = h('label', { class: 'nf' }, h('span', { text: label }), h('span', { class: 'nf-in' }, input, h('em', { text: '公分' })));
    const mark = () => { const bad = input.validity.badInput || (input.value !== '' && C.num(input.value) === null); wrap.classList.toggle('bad', bad); input.setAttribute('aria-invalid', bad); };
    input.oninput = () => { mark(); on(C.num(input.value)); };
    return wrap;
  }

  /* ---- 家具 ---- */
  function drawChips() {
    $('chips').replaceChildren(...st.items.map((it, i) => h('button', { type: 'button', class: 'chip', 'aria-pressed': i === st.cur, onclick: () => { st.cur = i; view = -1; all(); $('chips').children[i].focus(); } },
      h('span', { text: it.name }), badge(levelOf(it), true))));
    $('addItem').disabled = st.items.length >= MAX.items;
  }
  function drawItem() {
    const it = st.items[st.cur], upd = (k) => (v) => { it[k] = v; it.done = true; changed(); };
    const name = h('input', { type: 'text', maxlength: 20, value: it.name, oninput: (e) => { it.name = text(e.target.value, '家具'); changed(); } });
    const up = h('input', { type: 'checkbox' }); up.checked = it.upright; up.onchange = () => { it.upright = up.checked; drawItem(); $('item').querySelector('input[type=checkbox]').focus(); changed(); };
    const parts = [
      h('label', { class: 'tf' }, h('span', { text: '名稱' }), name),
      h('div', { class: 'dims3' }, ...Object.keys(DIM).map((k) => numField(DIM[k], it[k], upd(k)))),
      h('p', { class: 'hint', text: '先填了常見大小，請改成商品頁的數字。有外箱就填外箱尺寸，椅腳拆得掉就扣掉。' }),
      h('label', { class: 'ck' }, up, h('span', {}, '搬的時候要保持直立', h('small', { text: '冰箱、洗衣機適用，最多傾斜 45 度。實際限制請看說明書。' }))),
    ];
    if (it.sofa && !it.upright) parts.push(h('details', { class: 'more', open: it.arm !== null || it.back !== null }, h('summary', { text: '椅背是斜的？多填兩個數字' }),
      h('p', { class: 'hint', text: '扶手比椅背矮的沙發，斜著抬可以過更窄的門。兩格都填才會算進去。' }),
      h('div', { class: 'dims3 two' }, numField('扶手高', it.arm, upd('arm')), numField('椅背頂端厚', it.back, upd('back')))));
    if (it.soft) parts.push(h('p', { class: 'hint', text: '床墊當作不能彎來算。能稍微彎的床墊，實際會更好搬。' }));
    parts.push(h('button', { type: 'button', class: 'link', text: '刪除這件家具', disabled: st.items.length < 2, onclick: () => {
      const i = st.cur, gone = st.items.splice(i, 1)[0]; st.cur = Math.max(0, i - 1); view = -1; all(); $('chips').children[st.cur].focus();
      toast(`已刪除「${gone.name}」`, () => { if (st.items.length < MAX.items) { st.items.splice(Math.min(i, st.items.length), 0, gone); st.cur = st.items.indexOf(gone); all(); } });
    } }));
    $('item').replaceChildren(...parts);
  }

  /* ---- 路線 ---- */
  function stairsNote(s) {
    if (s.type !== 'stairs') return '';
    const w = C.num(s.v.w), pw = C.num(s.v.pw);
    if (!w || !pw) return '';
    return pw < w ? '平台寬不會比樓梯窄，請再量一次。' : pw < 2 * w ? '平台通常至少是兩段樓梯那麼寬，建議再量一次。' : '';
  }
  function drawSteps() {
    const n = st.steps.length;
    $('steps').replaceChildren(...st.steps.map((s, i) => {
      const open = st.open === i;
      const head = h('button', { type: 'button', class: 'step-h', 'aria-expanded': open, 'aria-controls': `sb${i}`, onclick: () => { st.open = open ? -1 : i; view = i; save(); drawSteps(); drawResult(); $('steps').querySelectorAll('.step-h')[i].focus(); } },
        h('span', { class: 'no', text: i + 1 }), h('span', { class: 'step-n' }, h('b', { text: s.name }), h('small', { class: 'tag' })), h('span', { class: 'step-l' }));
      const li = h('li', { class: 'step' + (open ? ' open' : '') }, head);
      if (open) {
        const done = h('input', { type: 'checkbox' }); done.checked = s.done; done.onchange = () => { s.done = done.checked; changed(); };
        const note = h('p', { class: 'warn', role: 'status', text: stairsNote(s) });
        const move = (d) => { const j = i + d; [st.steps[i], st.steps[j]] = [st.steps[j], st.steps[i]]; st.open = j; view = j; drawSteps(); changed(); $('steps').querySelectorAll('.step-h')[j].focus(); };
        li.append(h('div', { class: 'step-b', id: `sb${i}` },
          h('p', { class: 'hint', text: HOW[s.type] }),
          h('label', { class: 'tf' }, h('span', { text: '名稱' }), h('input', { type: 'text', maxlength: 20, value: s.name, oninput: (e) => { s.name = text(e.target.value, C.TYPES[s.type].name); head.querySelector('b').textContent = s.name; changed(); } })),
          h('div', { class: 'dims3' }, ...Object.entries(C.TYPES[s.type].fields).map(([k, l]) => numField(l, s.v[k], (v) => { s.v[k] = v; s.done = done.checked = true; note.textContent = stairsNote(s); view = i; changed(); }))),
          note,
          h('label', { class: 'ck' }, done, h('span', { text: '這一關我量過了' })),
          h('div', { class: 'step-t' },
            h('button', { type: 'button', class: 'btn sm', text: '上移', disabled: i === 0, onclick: () => move(-1) }),
            h('button', { type: 'button', class: 'btn sm', text: '下移', disabled: i === n - 1, onclick: () => move(1) }),
            h('button', { type: 'button', class: 'link', text: '刪除這一關', onclick: () => {
              st.steps.splice(i, 1); st.open = -1; view = -1; all(); ($('steps').querySelectorAll('.step-h')[Math.max(0, i - 1)] || $('addStep').querySelector('button')).focus();
              toast(`已刪除「${s.name}」`, () => { if (st.steps.length < MAX.steps) { st.steps.splice(Math.min(i, st.steps.length), 0, s); st.open = view = st.steps.indexOf(s); all(); } });
            } }))));
      }
      return li;
    }));
    $('noSteps').hidden = n > 0;
    for (const b of $('addStep').children) b.disabled = n >= MAX.steps;
    levels();
  }
  function levels() { // 只更新標籤，不重畫欄位，打字時才不會失去焦點
    const rs = results(st.items[st.cur]), shown = pick(rs);
    [...$('steps').children].forEach((li, i) => {
      li.querySelector('.step-l').replaceChildren(badge(rs[i] ? rs[i].level : 'none', true));
      li.querySelector('.tag').textContent = st.steps[i].done ? '' : '範例數字，還沒量';
      li.classList.toggle('shown', i === shown);
    });
  }

  /* ---- 結果 ---- */
  const pick = (rs) => (view >= 0 && view < rs.length ? view : C.verdict(rs).worst);
  function headline(rs, item) {
    const { level, worst } = C.verdict(rs), miss = rs.filter((r) => !r).length;
    if (!st.steps.length) return ['none', '先排出搬運路線', '加入大門、電梯、樓梯這些會經過的地方，就能開始算。'];
    if (!C.itemReady(item)) return ['none', '家具的寬、深、高要填完', '三個數字都有了才能算。'];
    if (worst < 0) return ['none', '把路線的數字填完', '點左邊任何一關，照說明量好填進去。'];
    const at = st.steps[worst].name, m = rs[worst].margin;
    const nos = rs.filter((r) => r && r.level === 'no').length;
    if (level === 'no') return ['no', `「${at}」過不去`, `${nos > 1 ? `一共有 ${nos} 關過不去，這裡差最多。` : '其他地方都沒問題，只卡在這裡。'}`.replace('其他地方都沒問題', miss ? '其他填好的地方沒問題' : '其他地方都沒問題') + (st.steps[worst].done ? '' : '這關還是範例數字，換成你量的再看一次。') + (item.done ? '' : '家具大小也請改成商品頁的數字。')];
    if (miss) return ['none', `還有 ${miss} 關沒填完`, '填完的部分目前都過得去。'];
    const samples = st.steps.filter((s) => !s.done).length;
    const tail = samples && !item.done ? `不過家具大小和 ${samples} 關都還是範例數字，換成實際的才算數。` : samples ? `不過有 ${samples} 關還是範例數字，量完才算數。` : !item.done ? '不過家具大小還是範例數字，換成商品頁的才算數。' : '';
    if (level === 'tight') return ['tight', '過得去，但是很緊', `最緊的是「${at}」，只剩 ${cm(Math.max(0, m))} 公分。${tail || '下訂前再量一次，並先問搬運師傅。'}`];
    return ['ok', '整條路線都過得去', `最緊的是「${at}」，還有 ${m >= 60 ? '60 公分以上' : cm(m) + ' 公分'}可以喬。${tail}`];
  }
  function poseText(r) {
    const p = r.pose, how = r.how, out = [];
    out.push({ h: '正放，不用翻', d: '往前或往後翻倒，讓「深」那一邊朝上', w: '整件立起來，讓「寬」那一邊朝上' }[p.up]);
    if (p.kind === 'roll') out[0] = `${p.prof || p.up === 'h' ? '從正放開始' : out[0]}，再往側邊傾斜大約 ${p.ang} 度`;
    if (p.kind === 'spin') out[0] = '整件立起來，再水平轉個角度，讓斜的椅背順著開口過';
    if (p.kind === 'pitch') out[0] = `${p.up === 'h' ? '從正放開始' : out[0]}，再把前端抬高大約 ${p.ang} 度`;
    if (r.type === 'elevator') {
      if (how.mode === 'yaw') out.push('前端先進電梯頂到底，再水平轉斜，讓尾端進門');
      else if (how.g1 !== how.g0) out.push(`前端${how.g0 ? `抬高約 ${how.g0} 度` : ''}先進電梯頂到底，再${how.g1 >= 89 ? '整件立直' : `立到大約 ${how.g1} 度`}`);
      else out.push(how.g0 ? `前端抬高約 ${how.g0} 度推進去` : '直直推進去');
    } else if (r.type === 'stairs' && how.mode === 'slide') out.push('在平台上不用轉向：推進平台，橫移，再倒退著上去');
    else if (r.type !== 'door') out.push(how.mode === 'slide' ? '不用轉向：先推到底，再橫著移過去' : '貼著外側的牆，邊推邊轉');
    return out.join('。') + '。';
  }
  function fixes(r, step, item) {
    if (r.level !== 'no') return [];
    const names = C.TYPES[step.type].fields, out = [];
    const a = r.fixItem.find((f) => f.cm <= 40), b = r.fixOpen.find((f) => f.cm <= 40);
    if (a) out.push(`家具的「${DIM[a.key]}」少 ${cm(a.cm)} 公分就過得去${a.key === 'h' && a.cm <= 15 ? '。先看椅腳或底座能不能拆' : ''}。`);
    if (b) out.push(`「${names[b.key]}」多 ${cm(b.cm)} 公分就過得去${(b.key === 'w' && step.type === 'door') || (b.key === 'dw' && step.type === 'turnin') ? '。拆掉門片通常能多出幾公分' : ''}。`);
    if (r.headroom) out.push('平台上轉得過去，問題是樓梯斜著，搬上去時頭頂的高度不夠。');
    if (step.type === 'stairs') out.push('這裡沒有算「抬高越過扶手」的搬法，樓梯中間有空間的話，師傅可能搬得過。');
    if (step.type === 'elevator') out.push('問管理室有沒有貨梯，或改走樓梯：在路線加一關「樓梯折返」就能算。');
    if (!a && !b) out.push(-r.margin <= 40 ? `只改一邊不夠，寬、深、高都要少大約 ${cm(-r.margin)} 公分。` : '差很多，換小一點的尺寸，或找能拆開搬的款式。');
    if (item.soft) out.push('床墊能不能彎，先問店家。');
    return out;
  }

  let anim = null, raf = 0, k = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function stop() { cancelAnimationFrame(raf); raf = 0; const b = $('play'); b.textContent = k >= 1 ? '重播' : '播放'; }
  function show(x) { k = Math.min(1, Math.max(0, x)); if (anim) anim.set(k); $('time').value = Math.round(k * 1000); $('time').setAttribute('aria-valuetext', `搬到 ${Math.round(k * 100)}%`); $('stuck').hidden = !(anim && anim.stuck && k >= 0.995); }
  function play() {
    if (!anim) return;
    if (raf) { stop(); return; }
    if (k >= 1) show(0);
    let last = 0; $('play').textContent = '暫停';
    const tick = (now) => { if (last) show(k + (now - last) / anim.ms); last = now; if (k >= 1) stop(); else raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  let shownKey = '';
  function drawResult() {
    const item = st.items[st.cur], rs = results(item), [lv, big, sub] = headline(rs, item), i = pick(rs), r = rs[i], step = st.steps[i];
    $('verdict').className = 'verdict ' + lv;
    $('vBig').textContent = big; $('vSub').textContent = sub; $('vIcon').textContent = LEVEL[lv][1];
    $('bar').className = 'bar ' + lv; $('barText').textContent = big;
    $('stage').hidden = !r; $('empty').hidden = !!r;
    if (!r) $('empty').textContent = st.steps.length ? '數字填完，這裡會畫出家具怎麼過去。' : '還沒有路線。';
    const max = C.itemReady(item) ? C.maxWidth(st.steps, item, 0) : null;
    const all = st.steps.length > 0 && st.steps.every(C.stepReady);
    $('max').hidden = !all || !C.itemReady(item);
    if (all && C.itemReady(item)) $('max').textContent = max === null ? `深 ${cm(item.d)}、高 ${cm(item.h)} 公分的家具，再窄也過不了這條路線，要換更薄或更矮的。`
      : max < item.d ? `深 ${cm(item.d)}、高 ${cm(item.h)} 公分的款式，寬只能到 ${max} 公分。想買更寬的，要找淺一點或矮一點的。`
      : max >= 400 ? '深和高不變的話，寬度幾乎沒有限制。' : `深和高不變的話，寬最多 ${max} 公分能走完這條路線（貼著牆的極限，買的時候請再小一點）。`;
    if (!r) { stop(); anim = null; shownKey = ''; return; }
    const key = JSON.stringify([i, step.type, step.v, item, st.gap]);
    $('where').textContent = `第 ${i + 1} 關：${step.name}`;
    $('whereLv').replaceChildren(badge(r.level));
    $('gapNow').textContent = r.level === 'no' ? '所有擺法都試過，還是會碰到牆。' : r.margin >= 60 ? '四周都還很空。' : `最緊的地方還剩 ${cm(Math.max(0, r.margin))} 公分。`;
    $('poseH').textContent = r.level === 'no' ? '最接近成功的搬法' : '可以這樣搬';
    $('pose').textContent = poseText(r);
    const fx = fixes(r, step, item);
    $('fix').hidden = !fx.length; $('fixL').replaceChildren(...fx.map((t) => h('li', { text: t })));
    const isDoor = step.type === 'door', side = r.type === 'elevator' && r.how.mode !== 'yaw' ? '從側面看' : '從上面看';
    $('front').setAttribute('aria-label', `從正面看：${step.name}的開口和家具大小`);
    $('main-svg').setAttribute('aria-label', `${side}：${item.name}通過${step.name}，${LEVEL[r.level][0]}。${poseText(r)}`);
    if (key === shownKey) return;
    shownKey = key; stop();
    Draw.front($('front'), r);
    $('mainFig').hidden = $('ctrl').hidden = isDoor; $('figs').classList.toggle('one', isDoor);
    if (isDoor) { anim = null; return; }
    anim = Draw.scene($('main-svg'), r);
    const o = C.opening(r), over = o.iw > o.w + 0.05 || o.ih > o.h + 0.05;
    $('mainCap').textContent = anim.view + (r.level !== 'no' || anim.stuck ? '' : r.headroom ? '。平台轉得過去，但樓梯斜段的高度不夠。' : over ? '。這個角度過得去，問題出在正面，看旁邊那張圖。' : '。只差不到 1 公分，圖上幾乎看不出來。');
    show(anim.stuck ? 1 : anim.key); stop();
  }

  let timer = 0;
  function changed() { save(); clearTimeout(timer); timer = setTimeout(() => { drawChips(); levels(); drawResult(); }, 140); }
  function all() { clearTimeout(timer); save(); drawChips(); drawItem(); drawSteps(); drawResult(); }

  /* ---- 事件 ---- */
  $('newItems').replaceChildren(...ITEMS.map((p) => h('button', { type: 'button', class: 'btn sm', text: p[0], onclick: () => {
    if (st.items.length >= MAX.items) return;
    st.items.push(newItem(p)); st.cur = st.items.length - 1; view = -1; $('newItems').hidden = true; $('addItem').setAttribute('aria-expanded', 'false'); all(); $('item').querySelector('input[type=number]').focus();
  } })));
  $('addItem').onclick = () => { const o = $('newItems').hidden; $('newItems').hidden = !o; $('addItem').setAttribute('aria-expanded', o); if (o) $('newItems').firstChild.focus(); };
  $('addStep').replaceChildren(...Object.keys(C.TYPES).map((t) => h('button', { type: 'button', class: 'btn sm', text: '＋ ' + C.TYPES[t].name, onclick: () => {
    if (st.steps.length >= MAX.steps) return;
    st.steps.push(newStep([t])); st.open = view = st.steps.length - 1; all(); $('steps').lastChild.querySelector('input[type=number]').focus();
  } })));
  for (const b of document.querySelectorAll('[data-route]')) b.onclick = () => {
    const old = { steps: st.steps, open: st.open };
    st.steps = ROUTES[b.dataset.route].map(newStep); st.open = 0; view = -1; all();
    toast('已換成新的路線', () => { Object.assign(st, old); view = -1; all(); });
  };
  $('gap').value = String(st.gap);
  $('gap').onchange = () => { st.gap = GAPS.includes(+$('gap').value) ? +$('gap').value : 5; shownKey = ''; all(); };
  $('play').onclick = play;
  $('time').oninput = () => { const x = $('time').value / 1000; if (raf) stop(); show(x); $('play').textContent = x >= 1 ? '重播' : '播放'; };
  $('bar').onclick = () => { $('result').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' }); $('vBig').focus({ preventScroll: true }); };
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => $('bar').classList.toggle('off', e[0].isIntersecting), { threshold: 0.12 }).observe($('result'));

  function summary() {
    const it = st.items[st.cur], rs = results(it), [, big, sub] = headline(rs, it);
    return [`【${it.name}】寬 ${it.w ?? '?'}、深 ${it.d ?? '?'}、高 ${it.h ?? '?'} 公分${it.done ? '' : '（範例數字）'}`, `結果：${big}。${sub}`, '',
      ...st.steps.map((s, i) => `${i + 1}. ${s.name}：${rs[i] ? LEVEL[rs[i].level][0] : '還沒填完'}（${Object.entries(C.TYPES[s.type].fields).map(([f, l]) => `${l} ${s.v[f] ?? '未填'}`).join('、')}${s.done ? '' : '，範例數字'}）`),
      '', '用「搬得進嗎」試算，實際以現場為準：https://weeklyship-ai.github.io/movefit/'].join('\n');
  }
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(summary()); toast('已複製，可以貼給家人、店家或搬家公司'); } catch {
      const t = h('textarea', { class: 'sr' }); t.value = summary(); document.body.append(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch { /* 下面會提示 */ } t.remove(); $('copy').focus(); toast(ok ? '已複製' : '這個瀏覽器不讓網頁複製，請改用截圖');
    }
  };
  function sheet() {
    $('sheet').replaceChildren(h('h1', { text: '搬家具丈量單' }), h('p', { text: '單位都是公分。每個地方量最窄、最低的那一點，量兩次，寫小的那個數字。' }),
      ...st.steps.map((s, i) => h('section', {}, h('h2', { text: `${i + 1}. ${s.name}` }), h('p', { text: HOW[s.type] }),
        h('table', {}, h('tr', {}, ...Object.values(C.TYPES[s.type].fields).map((l) => h('th', { text: l }))), h('tr', {}, ...Object.keys(C.TYPES[s.type].fields).map((f) => h('td', { text: s.done ? s.v[f] ?? '' : '' })))))),
      h('section', {}, h('h2', { text: '家具' }), h('table', {}, h('tr', {}, ...['名稱', '寬', '深', '高'].map((l) => h('th', { text: l }))),
        ...st.items.map((it) => h('tr', {}, ...[it.name, it.w, it.d, it.h].map((x) => h('td', { text: x ?? '' })))))),
      h('p', { text: 'weeklyship-ai.github.io/movefit' }));
  }
  addEventListener('beforeprint', sheet);
  $('print').onclick = () => { sheet(); window.print(); };
  $('reset').onclick = () => { const old = st; st = fresh(); try { localStorage.removeItem(KEY); } catch { /* ignore */ } $('gap').value = '5'; view = -1; all(); toast('已清除，回到範例', () => { st = old; $('gap').value = String(st.gap); view = -1; all(); }); };

  // 另一個分頁改過或清除了、或按「上一頁」回到舊畫面：重新讀取，不讓舊資料蓋回去
  const reload = () => { clearTimeout(timer); st = load(); $('gap').value = String(st.gap); view = -1; $('toast').hidden = true; drawChips(); drawItem(); drawSteps(); drawResult(); };
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) reload(); });
  addEventListener('pageshow', (e) => { if (e.persisted) reload(); });

  /* ---- 主題、安裝 ---- */
  $('theme').onclick = () => {
    const el = document.documentElement;
    const dark = el.dataset.theme ? el.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    el.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem(THEME, el.dataset.theme); } catch { /* ignore */ }
  };
  let inst = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); inst = e; $('install').hidden = false; });
  $('install').onclick = async () => { if (!inst) return; inst.prompt(); try { await inst.userChoice; } catch { /* ignore */ } inst = null; $('install').hidden = true; };
  addEventListener('appinstalled', () => { $('install').hidden = true; toast('已安裝，沒有網路也能開啟'); });

  all();
  if (!still.matches && anim) { show(0); play(); }
})();
