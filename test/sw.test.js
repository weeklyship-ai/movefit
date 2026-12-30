// 在 Node 裡執行 src/sw.js：安裝後斷網仍能開啟每一頁，而且不碰其他作品的快取。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const BASE = 'https://weeklyship-ai.github.io/movefit/';
const src = path.join(__dirname, '..', 'src');

function start() {
  const stores = new Map(), on = {}, net = { up: true, hang: false };
  const abs = (u) => new URL(u, BASE + 'sw.js').href;
  class Req { constructor(u) { this.url = abs(u.url || u); this.method = 'GET'; this.mode = 'cors'; } }
  const bare = (u) => u.split('?')[0];
  const fetch = async (r) => {
    if (net.hang) return new Promise(() => {});
    if (!net.up) throw new TypeError('offline');
    let p = bare(r.url).slice(BASE.length); if (!p || p.endsWith('/')) p += 'index.html';
    return fs.existsSync(path.join(src, p)) ? new Response('live:' + p) : new Response('', { status: 404 });
  };
  const open = async (n) => {
    if (!stores.has(n)) stores.set(n, new Map());
    const m = stores.get(n), key = (r) => (typeof r === 'string' ? abs(r) : r.url);
    return {
      addAll: async (rs) => { for (const r of rs) { const x = await fetch(r); if (!x.ok) throw new Error('missing ' + r.url); m.set(key(r), x); } },
      put: async (r, x) => { m.set(key(r), x); },
      match: async (r, o) => { const k = key(r), hit = m.get(k) || (o && o.ignoreSearch && [...m].find(([q]) => bare(q) === bare(k))?.[1]); return hit && hit.clone(); },
    };
  };
  const self = { location: new URL(BASE + 'sw.js'), addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  vm.runInNewContext(fs.readFileSync(path.join(src, 'sw.js'), 'utf8'), { self, caches: { open, keys: async () => [...stores.keys()], delete: async (k) => stores.delete(k) }, fetch, Request: Req, Response, URL, Promise, setTimeout, clearTimeout });
  const fire = async (t) => { let p; on[t]({ waitUntil: (x) => { p = x; } }); await p; };
  const get = async (u, mode = 'navigate') => { let p; on.fetch({ request: { url: abs(u), method: 'GET', mode }, respondWith: (x) => { p = x; }, waitUntil() {} }); return p && (await p).text(); };
  return { stores, net, fire, get, open };
}
test('安裝後斷網：每一頁和程式檔都能開', async () => {
  const s = start();
  await s.open('idphoto-abc'); await s.open('movefit-old');
  await s.fire('install'); await s.fire('activate');
  assert.ok(s.stores.has('idphoto-abc'), '不能刪別的作品的快取');
  assert.ok(!s.stores.has('movefit-old'), '舊版要清掉');
  s.net.up = false;
  assert.equal(await s.get('app/'), 'live:app/index.html');
  assert.equal(await s.get('./?home'), 'live:index.html');
  assert.equal(await s.get('privacy/index.html'), 'live:privacy/index.html');
  for (const f of ['core.js', 'draw.js', 'app.js', 'landing.js', 'style.css']) assert.equal(await s.get(f, 'no-cors'), 'live:' + f);
  assert.equal(await s.get('https://weeklyship-ai.github.io/idphoto/', 'navigate'), undefined, '不處理其他作品的網址');
});
test('網路很慢時，3 秒後改用快取', async () => {
  const s = start();
  await s.fire('install'); s.net.hang = true;
  const t = Date.now();
  assert.equal(await s.get('app/'), 'live:app/index.html');
  assert.ok(Date.now() - t < 4000);
});
