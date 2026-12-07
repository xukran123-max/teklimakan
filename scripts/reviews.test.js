const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { handleReviewsRequest } = require('../lib/reviews-service');
const { createSessionCookie, hasAdminSession } = require('../lib/admin-session');
const { createHmac } = require('node:crypto');
const signingKeys = ['ADMIN_SESSION_SECRET', 'ADMIN_PASSWORD', 'TELEGRAM_BOT_TOKEN', 'META_PAGE_ACCESS_TOKEN', 'WHATSAPP_API_TOKEN'];
const read = p => fs.readFileSync(require('node:path').join(__dirname, '..', p), 'utf8');
let sequence = 0;
const review = (status = 'pending', rating = 4, id = 'REV-test') => ({ id, author: 'خېرىدار', comment: 'ياخشى مەھسۇلات', rating, status, verifiedPurchase: true, createdAt: '2026-12-06T00:00:00.000Z', moderatedAt: null, orderRef: 'ORD-12345' });
const submit = extra => ({ action: 'submit', productId: 'PRD-123', author: 'خېرىدار', comment: 'ياخشى مەھسۇلات', rating: 4, ...extra });
function fixture(options = {}) {
  let product = options.missing ? null : { id: 'PRD-123', name: 'مەھسۇلات', translations: { ug: { name: 'ئەسلى' }, tr: { name: 'other' }, en: {}, system_flag: 1, share_image_ug: 'x.jpg', custom_social_caption_ug: 'saved', ug_reviews: options.reviews || [] } };
  const calls = [], patches = [], alerts = [];
  let conflicts = options.conflicts || 0;
  const original = global.fetch;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'private-test-service-key';
  global.fetch = async (url, init = {}) => {
    calls.push({ url, init });
    if (url.includes('api.telegram.org')) { alerts.push(JSON.parse(init.body)); if (options.telegramDown) throw new Error(url); return { ok: false }; }
    const parsed = new URL(url);
    if (parsed.pathname.endsWith('/orders')) {
      if (options.ordersDown) throw new Error('private data');
      if (options.legacyOrders && parsed.searchParams.get('select').includes('customer_phone')) return { ok: false };
      return { ok: true, json: async () => options.orders || [] };
    }
    if (init.method === 'PATCH') {
      const payload = JSON.parse(init.body); patches.push(payload);
      const condition = parsed.searchParams.get('translations');
      assert.equal(condition, product.translations == null ? 'is.null' : 'eq.' + JSON.stringify(product.translations));
      assert.equal(init.headers.Prefer, 'return=representation');
      if (conflicts-- > 0) { product.translations = { ...product.translations, system_neighbor: 'concurrent' }; return { ok: true, json: async () => [] }; }
      product = { ...product, ...payload };
      return { ok: true, json: async () => [product] };
    }
    return { ok: true, json: async () => product ? [JSON.parse(JSON.stringify(product))] : [] };
  };
  const ip = 'test-' + ++sequence;
  return {
    calls, patches, alerts, get product() { return product; },
    async request(body, options = {}) {
      const headers = { 'x-forwarded-for': ip, ...options.headers };
      if (options.admin) headers.cookie = createSessionCookie().split(';')[0];
      const req = { method: body ? 'POST' : 'GET', query: body ? {} : { productId: 'PRD-123' }, body, headers, ...options, headers };
      const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, json(data) { this.data = data; return this; }, end() { return this; } };
      await handleReviewsRequest(req, res); return res;
    }, restore() { global.fetch = original; if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey; }
  };
}
test('public GET exposes only approved entries, statistics and no order references', async () => {
  const f = fixture({ reviews: [review('pending'), review('rejected'), review('approved', 3), review('approved', 5, 'REV-new')] });
  try { const r = await f.request(); assert.equal(r.code, 200); assert.equal(r.data.reviews.length, 2); assert.equal(r.data.averageRating, 4); assert.equal(r.data.verifiedCount, 2); assert.equal(JSON.stringify(r.data).includes('ORD-'), false); } finally { f.restore(); }
});
test('submit validation rejects invalid IDs, rating bounds/fractions, lengths and optional input types', async () => {
  for (const extra of [{ productId: '../bad' }, { productId: ['PRD-1'] }, { rating: 0 }, { rating: 6 }, { rating: 2.5 }, { rating: '4' }, { author: 'a' }, { comment: 'abc' }, { author: 'a'.repeat(41) }, { comment: 'a'.repeat(501) }, { orderOrPhone: 123 }, { orderOrPhone: 'a'.repeat(41) }]) {
    const f = fixture(); try { assert.equal((await f.request(submit(extra))).code, 400); assert.equal(f.patches.length, 0); } finally { f.restore(); }
  }
});
test('submit strips HTML, ignores forged moderation fields and stores no phone or input PII fields', async () => {
  const f = fixture();
  try {
    const result = await f.request(submit({ author: '<b>خېرىدار</b>', comment: '<img onerror=alert(1)>ياخشى مەھسۇلات', orderOrPhone: '+90 555 123 4567', status: 'approved', verifiedPurchase: true, phone: 'secret' }));
    assert.equal(result.code, 201); const r = f.product.translations.ug_reviews[0];
    assert.equal(r.author, 'خېرىدار'); assert.equal(r.comment, 'ياخشى مەھسۇلات'); assert.equal(r.status, 'pending'); assert.equal(r.verifiedPurchase, false); assert.equal(r.moderatedAt, null); assert.match(r.id, /^REV-\d+-[a-f0-9]{8}$/);
    assert.equal(JSON.stringify(f.patches).includes('555'), false); assert.equal(Object.hasOwn(r, 'orderRef'), false);
    assert.deepEqual(Object.keys(r).sort(), ['id', 'author', 'rating', 'comment', 'verifiedPurchase', 'status', 'createdAt', 'moderatedAt'].sort());
  } finally { f.restore(); }
});
test('verified purchase matches order IDs and normalized formatted phones without storing private references', async () => {
  for (const orderOrPhone of ['ORD-12345', '+90 555 123 4567']) {
    const f = fixture({ orders: [{ id: 'ORD-12345', customer_phone: '+90 (555) 123-4567', items: JSON.stringify([{ product_id: 'PRD-123' }]) }] });
    try {
      const result = await f.request(submit({ orderOrPhone }));
      assert.equal(result.code, 201);
      assert.equal(result.data.review.verifiedPurchase, true);
      const saved = f.product.translations.ug_reviews[0];
      assert.equal(saved.verifiedPurchase, true);
      assert.deepEqual(Object.keys(saved).sort(), ['id', 'author', 'rating', 'comment', 'verifiedPurchase', 'status', 'createdAt', 'moderatedAt'].sort());
      assert.equal(Object.hasOwn(saved, 'orderRef'), false);
      assert.equal(JSON.stringify(f.product).includes('ORD-12345'), false);
      assert.equal(JSON.stringify(f.patches).includes('ORD-12345'), false);
      assert.equal(JSON.stringify(f.patches).includes('555'), false);
      assert.equal(f.calls.find(c => c.url.includes('/orders')).init.method, undefined);
    } finally { f.restore(); }
  }
});
test('invalid order references, unrelated items, substring phones and failed order lookups never verify', async () => {
  for (const options of [{ ordersDown: true }, { orders: [{ id: '5551234567', phone: '5551234567', items: [{ id: 'PRD-123' }] }] }, { orders: [{ id: 'ORD-12345', phone: '905551234567', items: [{ id: 'PRD-123' }] }] }, { orders: [{ id: 'ORD-12345', phone: '5551234567', items: [{ id: 'PRD-1234' }] }] }]) {
    const f = fixture(options); try { const r = await f.request(submit({ orderOrPhone: '5551234567' })); assert.equal(r.code, 201); assert.equal(r.data.review.verifiedPurchase, false); } finally { f.restore(); }
  }
});
test('original repository customer JSON schema also verifies purchases without persisting private references', async () => {
  for (const orderOrPhone of ['ORD-12345', '+90 555 123 4567']) {
    const f = fixture({ legacyOrders: true, orders: [{ id: 'ORD-12345', customer: { phone: '+905551234567' }, items: [{ id: 'PRD-123' }] }] });
    try { const result = await f.request(submit({ orderOrPhone })); assert.equal(result.code, 201); assert.equal(result.data.review.verifiedPurchase, true); assert.equal(f.product.translations.ug_reviews[0].verifiedPurchase, true); assert.equal(Object.hasOwn(f.product.translations.ug_reviews[0], 'orderRef'), false); assert.equal(JSON.stringify(f.patches).includes('ORD-12345'), false); assert.equal(JSON.stringify(f.patches).includes('555'), false); assert.equal(f.calls.filter(c => c.url.includes('/orders')).length, 2); } finally { f.restore(); }
  }
});
test('rate limiter rejects sixth request and returns Retry-After', async () => {
  const f = fixture(); try { for (let i = 0; i < 5; i++) assert.equal((await f.request(submit())).code, 201); const r = await f.request(submit()); assert.equal(r.code, 429); assert.ok(Number(r.headers['Retry-After']) > 0); } finally { f.restore(); }
});
test('moderation requires a server signed session, including private admin listing', async () => {
  const f = fixture(); try { assert.equal((await f.request(null, { query: { mode: 'admin' } })).code, 401); assert.equal((await f.request({ action: 'moderate', productId: 'PRD-123', reviewId: 'REV-test', decision: 'approve' })).code, 401); assert.equal((await f.request(null, { query: { mode: 'admin' }, headers: { cookie: '__Host-teklimakan_admin=forged' } })).code, 401); } finally { f.restore(); }
});
test('approve/reject/delete atomically recalculate rating and preserve neighboring translations across retry', async () => {
  const previous = process.env.ADMIN_PASSWORD; process.env.ADMIN_PASSWORD = 'unit-test-private-password';
  try {
    for (const decision of ['approve', 'reject', 'delete']) {
      const f = fixture({ reviews: [review(), review('approved', 2, 'REV-other')], conflicts: 1 });
      const neighbors = { ...f.product.translations }; delete neighbors.ug_reviews;
      try {
        const r = await f.request({ action: 'moderate', productId: 'PRD-123', reviewId: 'REV-test', decision }, { admin: true });
        assert.equal(r.code, 200); assert.equal(f.patches.length, 2); assert.equal(r.data.rating, decision === 'approve' ? 3 : 2); assert.equal(r.data.ratingCount, decision === 'approve' ? 2 : 1);
        for (const key of Object.keys(neighbors)) assert.deepEqual(f.product.translations[key], neighbors[key]);
        assert.equal(f.product.translations.system_neighbor, 'concurrent');
        const saved = f.product.translations.ug_reviews.find(r => r.id === 'REV-test');
        if (decision === 'delete') assert.equal(saved, undefined); else { assert.equal(saved.status, decision === 'approve' ? 'approved' : 'rejected'); assert.ok(saved.moderatedAt); }
      } finally { f.restore(); }
    }
  } finally { if (previous === undefined) delete process.env.ADMIN_PASSWORD; else process.env.ADMIN_PASSWORD = previous; }
});
test('persistent conflicts return 409; missing product/review return 404; empty approvals use fallback rating', async () => {
  const previous = process.env.ADMIN_PASSWORD; process.env.ADMIN_PASSWORD = 'test-password';
  try {
    for (const [options, expected] of [[{ reviews: [review()], conflicts: 3 }, 409], [{ missing: true }, 404], [{ reviews: [] }, 404], [{ reviews: [review()] }, 200]]) {
      const f = fixture(options); try { const r = await f.request({ action: 'moderate', productId: 'PRD-123', reviewId: 'REV-test', decision: 'reject' }, { admin: true }); assert.equal(r.code, expected); if (expected === 200) { assert.equal(r.data.rating, 5); assert.equal(r.data.ratingCount, 1); assert.equal(r.data.approvedCount, 0); } if (expected === 409) assert.equal(f.patches.length, 3); } finally { f.restore(); }
    }
  } finally { if (previous === undefined) delete process.env.ADMIN_PASSWORD; else process.env.ADMIN_PASSWORD = previous; }
});
test('admin list orders pending first and calculates all counts', async () => {
  const old = process.env.ADMIN_PASSWORD; process.env.ADMIN_PASSWORD = 'test-password';
  const f = fixture({ reviews: [review('approved'), review('pending', 4, 'REV-next'), review('rejected')] });
  try { const r = await f.request(null, { admin: true, query: { mode: 'admin' } }); assert.equal(r.code, 200); assert.equal(r.data.reviews[0].status, 'pending'); assert.equal(r.data.reviews[0].productId, 'PRD-123'); assert.deepEqual(r.data.counts, { pending: 1, approved: 1, rejected: 1, verified: 3, total: 3 }); } finally { f.restore(); if (old === undefined) delete process.env.ADMIN_PASSWORD; else process.env.ADMIN_PASSWORD = old; }
});
test('capacity retains approved entries ahead of older pending or rejected entries; submit retries conflicts', async () => {
  const reviews = Array.from({ length: 50 }, (_, i) => ({ ...review(i < 48 ? 'approved' : 'rejected', 4, 'REV-' + i), createdAt: new Date(1700000000000 + i).toISOString() }));
  const f = fixture({ reviews, conflicts: 1 }); try { assert.equal((await f.request(submit())).code, 201); assert.equal(f.product.translations.ug_reviews.length, 50); assert.equal(f.product.translations.ug_reviews.filter(r => r.status === 'approved').length, 48); assert.match(f.product.translations.ug_reviews[0].id, /^REV-\d{13}/); assert.equal(f.patches.length, 2); } finally { f.restore(); }
});
test('submit at capacity leaves all 50 approved reviews untouched without PATCH writes', async () => {
  const reviews = Array.from({ length: 50 }, (_, i) => ({ ...review('approved', i % 5 + 1, 'REV-' + i), createdAt: new Date(1700000000000 + i).toISOString() }));
  const f = fixture({ reviews });
  const before = JSON.parse(JSON.stringify(f.product));
  try {
    const result = await f.request(submit());
    assert.equal(result.code, 409);
    assert.equal(result.data.error, 'بۇ مەھسۇلاتنىڭ باھا سىغىمى توشقان.');
    assert.equal(f.patches.length, 0);
    assert.deepEqual(f.product, before);
    assert.equal(f.product.translations.ug_reviews.length, 50);
    assert.equal(f.alerts.length, 0);
  } finally { f.restore(); }
});

test('capacity evicts the oldest rejected entry before pending, then the oldest pending', async () => {
  for (const rejected of [true, false]) {
    const reviews = Array.from({ length: 50 }, (_, i) => ({ ...review(i < 46 ? 'approved' : rejected && i >= 48 ? 'rejected' : 'pending', 4, 'REV-' + i), createdAt: new Date(1700000000000 + i).toISOString() }));
    const f = fixture({ reviews });
    try {
      assert.equal((await f.request(submit())).code, 201);
      const saved = f.product.translations.ug_reviews;
      assert.equal(saved.length, 50);
      const evictedId = rejected ? 'REV-48' : 'REV-46';
      assert.deepEqual(saved.filter(r => r.status === 'approved'), reviews.filter(r => r.status === 'approved').reverse());
      assert.deepEqual(saved.filter(r => r.id.startsWith('REV-') && !/^REV-\d{13}-/.test(r.id)).map(r => r.id).sort(), reviews.filter(r => r.id !== evictedId).map(r => r.id).sort());
      assert.equal(f.patches.length, 1);
    } finally { f.restore(); }
  }
});

test('strict CORS rejects foreign origins, handles preflight and never emits wildcard', async () => {
  for (const origin of ['https://teklimakan.com', 'https://www.teklimakan.com', 'https://teklimakan.online', 'https://evil.test', 'null']) {
    const f = fixture(); try { const r = await f.request(null, { method: 'OPTIONS', headers: { origin } }); assert.equal(r.code, ['https://teklimakan.com', 'https://www.teklimakan.com'].includes(origin) ? 204 : 403); assert.notEqual(r.headers['Access-Control-Allow-Origin'], '*'); if (r.code === 204) assert.equal(r.headers['Access-Control-Allow-Origin'], origin); } finally { f.restore(); }
  }
});
test('Telegram escapes content and failure never exposes secrets or breaks submission', async () => {
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_TARGET_CHAT_ID;
  process.env.TELEGRAM_BOT_TOKEN = 'private-unit-test-token'; process.env.TELEGRAM_TARGET_CHAT_ID = '123';
  try {
    for (const telegramDown of [false, true]) {
      const f = fixture({ telegramDown }); try { const r = await f.request(submit({ author: 'خېرىدار & "', comment: 'ياخشى & تەسىرات' })); assert.equal(r.code, 201); assert.match(f.alerts[0].text, /&amp;/); assert.match(f.alerts[0].text, /&quot;/); assert.equal(JSON.stringify(r).includes('private-unit-test-token'), false); } finally { f.restore(); }
    }
  } finally { if (token === undefined) delete process.env.TELEGRAM_BOT_TOKEN; else process.env.TELEGRAM_BOT_TOKEN = token; if (chat === undefined) delete process.env.TELEGRAM_TARGET_CHAT_ID; else process.env.TELEGRAM_TARGET_CHAT_ID = chat; }
});
test('rewrite reuses product-share and api directory has strictly 12 JavaScript files', async () => {
  const config = JSON.parse(read('vercel.json'));
  assert.deepEqual(config.rewrites.find(r => r.source === '/api/product-reviews'), { source: '/api/product-reviews', destination: '/api/product-share?channel=reviews' });
  assert.equal(fs.readdirSync(require('node:path').join(__dirname, '../api')).filter(p => p.endsWith('.js')).length, 12);
  const handler = require('../api/product-share'); const f = fixture({ reviews: [review('approved')] });
  try {
    for (const req of [{ url: '/api/product-reviews', query: { productId: 'PRD-123' } }, { url: '/api/product-share', query: { channel: 'reviews', productId: 'PRD-123' } }]) {
      const res = { setHeader() {}, status(n) { this.code = n; return this; }, json(data) { this.data = data; } }; await handler({ method: 'GET', headers: {}, ...req }, res); assert.equal(res.code, 200); assert.equal(res.data.approvedCount, 1);
    }
    const res = { setHeader() {}, status(n) { this.code = n; return this; }, send(html) { this.html = html; }, redirect() { throw Error('unexpected redirect'); } };
    await handler({ method: 'GET', headers: { host: 'teklimakan.com' }, query: { slug: 'PRD-123' }, url: '/p/PRD-123' }, res);
    assert.match(res.html, /<html/); assert.match(res.html, /og:title/);
  } finally { f.restore(); }
});
function browser(file, result) {
  const elements = [], roots = new Map();
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.style = {}; this.dataset = {}; this.attributes = {}; this.isConnected = true; elements.push(this); }
    set innerHTML(_) { throw new Error('unsafe HTML sink'); }
    set textContent(value) { this.text = String(value); this.children = []; }
    get textContent() { return (this.text || '') + this.children.map(c => c.textContent).join(''); }
    appendChild(el) { this.children.push(el); return el; }
    replaceChildren() { this.text = ''; this.children = []; }
    setAttribute(k, v) { this.attributes[k] = v; }
    reset() {}
  }
  for (const id of ['quickViewReviewsSection', 'adminReviewsList', 'menuPendingReviewsBadge', 'refreshAdminReviews', ...['pending', 'approved', 'verified', 'total'].map(k => 'reviewsCount-' + k)]) roots.set(id, new Element('div'));
  const listeners = {}; const window = {};
  const filters = ['pending', 'approved', 'rejected', 'all'].map(value => { const el = new Element('button'); el.dataset.reviewFilter = value; return el; });
  const document = { createElement: tag => new Element(tag), getElementById: id => roots.get(id), querySelectorAll: () => filters, addEventListener: (key, fn) => { listeners[key] = fn; } };
  const calls = [];
  const context = { window, document, Date, console, fetch: async (url, init) => { calls.push({ url, init }); return { ok: true, json: async () => result }; }, module: { exports: {} } };
  vm.runInNewContext(read(file), context);
  return { window, roots, elements, filters, listeners, calls, exports: context.module.exports };
}
test('storefront browser VM renders malicious strings as text, hides pending and submits form safely', async () => {
  const evil = '<img onerror=alert(1)>';
  const b = browser('js/product-reviews.js', { reviews: [{ ...review('approved'), author: evil, comment: evil }, review('pending')], message: 'تاپشۇرۇلدى' });
  await b.window.TeklimakanReviews.mountProductReviews({ id: 'PRD-123' });
  assert.ok(b.roots.get('quickViewReviewsSection').textContent.includes(evil));
  assert.equal(b.elements.some(e => e.tagName === 'img'), false);
  assert.equal(b.elements.filter(e => e.tagName === 'article').length, 1);
  const form = b.elements.find(e => e.tagName === 'form'); assert.equal(form.hidden, true);
  b.elements.find(e => e.tagName === 'button' && e.textContent === 'باھا يېزىش').onclick(); assert.equal(form.hidden, false);
  await form.onsubmit({ preventDefault() {} }); assert.equal(b.calls[1].init.method, 'POST'); assert.equal(JSON.parse(b.calls[1].init.body).action, 'submit');
  assert.equal(b.elements.find(e => e.tagName === 'button' && e.type === 'submit').disabled, false);
  for (const label of ['باھا يېزىش', 'باھانى يوللاش']) {
    const button = b.elements.find(e => e.tagName === 'button' && e.textContent === label);
    assert.match(button.style.cssText, /padding:0.55rem 1.1rem;border-radius:8px;font-weight:700;border:none;cursor:pointer/);
  }
});

test('storefront shows the Uyghur empty state when no reviews are approved', async () => {
  const b = browser('js/product-reviews.js', { reviews: [review('pending'), review('rejected')] });
  await b.window.TeklimakanReviews.mountProductReviews({ id: 'PRD-123' });
  assert.ok(b.roots.get('quickViewReviewsSection').textContent.includes('بۇ مەھسۇلاتقا تېخى باھا يېزىلمىدى'));
  assert.equal(b.elements.filter(e => e.tagName === 'article').length, 0);
});
test('admin browser VM renders untrusted fields as text, updates badge and invokes authenticated moderation', async () => {
  const evil = '<img onerror=alert(1)>';
  const b = browser('js/admin-reviews.js', { reviews: [{ ...review(), productId: 'PRD-123', productName: evil, author: evil, comment: evil }], counts: { pending: 1, approved: 0, verified: 1, total: 1 } });
  await b.window.loadAdminReviews();
  assert.ok(b.roots.get('adminReviewsList').textContent.includes(evil)); assert.equal(b.elements.some(e => e.tagName === 'img'), false); assert.equal(b.roots.get('menuPendingReviewsBadge').textContent, '1');
  await b.elements.find(e => e.tagName === 'button' && e.textContent === 'تەستىقلاش').onclick();
  const call = b.calls.find(c => c.init?.method === 'POST'); assert.equal(JSON.parse(call.init.body).decision, 'approve'); assert.equal(call.init.credentials, 'same-origin');
  assert.ok(b.listeners.DOMContentLoaded);
  b.listeners.DOMContentLoaded();
  assert.equal(b.filters[0].attributes['aria-pressed'], 'true');
  assert.match(b.filters[0].style.cssText, /background:#2563eb;color:#fff/);
  b.filters[3].onclick();
  assert.equal(b.filters[0].attributes['aria-pressed'], 'false');
  assert.equal(b.filters[3].attributes['aria-pressed'], 'true');
  assert.match(b.filters[3].style.cssText, /background:#2563eb;color:#fff/);
  for (const [label, color] of [['تەستىقلاش', '#16a34a'], ['رەت قىلىش', '#d97706'], ['ئۆچۈرۈش', '#dc2626']]) {
    const button = b.elements.find(e => e.tagName === 'button' && e.textContent === label);
    assert.ok(button.style.cssText.includes(`background:${color};color:#fff`));
    assert.match(button.style.cssText, /padding:0.4rem 0.85rem;border-radius:8px;border:none;cursor:pointer/);
  }
});
test('admin login preserves live defaults, strictly enforces a configured password and clears logout cookies', async () => {
  const previous = { password: process.env.ADMIN_PASSWORD, username: process.env.ADMIN_USERNAME, secret: process.env.ADMIN_SESSION_SECRET };
  process.env.ADMIN_SESSION_SECRET = 'private-auth-test-secret';
  const handler = require('../api/admin-auth');
  process.env.ADMIN_USERNAME = 'unit-admin'; process.env.ADMIN_PASSWORD = 'a-long-private-password';
  const request = async body => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(code) { this.code = code; return this; }, json(data) { this.data = data; } };
    await handler({ method: 'POST', body, headers: { origin: 'https://teklimakan.com', 'x-forwarded-for': 'auth-test-' + ++sequence } }, res); return res;
  };
  try {
    for (const username of ['unit-admin', 'seidiye', 'admin', 'teklimakan', 'yonetici']) {
      for (const password of ['teklimakan2026', 'seidiye2026', 'wrong']) assert.equal((await request({ username, password })).code, 401);
      assert.equal((await request({ username, password: 'a-long-private-password' })).code, 200);
    }
    assert.equal((await request({ username: 'unknown', password: 'a-long-private-password' })).code, 401);
    const good = await request({ username: 'unit-admin', password: 'a-long-private-password' }); assert.equal(good.code, 200);
    assert.match(good.headers['Set-Cookie'], /HttpOnly; Secure; SameSite=Strict/);
    assert.equal(hasAdminSession({ headers: { cookie: good.headers['Set-Cookie'].split(';')[0] } }), true);
    assert.equal(hasAdminSession({ headers: { cookie: good.headers['Set-Cookie'].split(';')[0] + '0' } }), false);
    assert.match((await request({ action: 'logout' })).headers['Set-Cookie'], /Max-Age=0/);
    delete process.env.ADMIN_PASSWORD;
    assert.equal((await request({ username: 'unit-admin', password: 'a-long-private-password' })).code, 401);
    for (const username of ['unit-admin', 'seidiye', 'admin', 'teklimakan', 'yonetici']) {
      for (const password of ['teklimakan2026', 'seidiye2026']) {
        const result = await request({ username, password }); assert.equal(result.code, 200);
        assert.equal(hasAdminSession({ headers: { cookie: result.headers['Set-Cookie'].split(';')[0] } }), true);
      }
    }
    assert.equal((await request({ username: 'unknown', password: 'teklimakan2026' })).code, 401);
    assert.equal((await request({ username: 'seidiye', password: 'wrong' })).code, 401);
    delete process.env.ADMIN_USERNAME;
    assert.equal((await request({ username: ' Seidiye ', password: 'seidiye2026' })).code, 200);
  } finally {
    if (previous.secret === undefined) delete process.env.ADMIN_SESSION_SECRET; else process.env.ADMIN_SESSION_SECRET = previous.secret;
    if (previous.password === undefined) delete process.env.ADMIN_PASSWORD; else process.env.ADMIN_PASSWORD = previous.password;
    if (previous.username === undefined) delete process.env.ADMIN_USERNAME; else process.env.ADMIN_USERNAME = previous.username;
  }
});
test('signed sessions use secret priority and reject missing, malformed, tampered, expired and future cookies', () => {
  const keys = signingKeys;
  const previous = keys.map(key => process.env[key]);
  const now = Date.now(); const realNow = Date.now;
  Date.now = () => now;
  const signed = (expiry, secret) => `__Host-teklimakan_admin=${expiry}.${createHmac('sha256', secret).update(String(expiry)).digest('hex')}`;
  try {
    const values = ['session-test-secret', 'password-test-secret', 'telegram-test-secret', 'meta-test-secret', 'whatsapp-test-secret'];
    keys.forEach((key, i) => { process.env[key] = values[i]; });
    for (const secret of values) {
      const cookie = createSessionCookie().split(';')[0];
      assert.equal(cookie, signed(now + 28800000, secret));
      assert.equal(hasAdminSession({ headers: { cookie: `other=value; ${cookie}` } }), true);
      for (const invalid of [undefined, '', '__Host-teklimakan_admin=forged', cookie + '0', signed(now + 1000, 'wrong-secret'), signed(now, secret), signed(now - 1, secret), signed(now + 28800001, secret)]) {
        assert.equal(hasAdminSession({ headers: { cookie: invalid } }), false);
      }
      const [name, token] = cookie.split('=');
      const [expiry, mac] = token.split('.');
      assert.equal(hasAdminSession({ headers: { cookie: `${name}=${expiry}.${mac[0] === 'a' ? 'b' : 'a'}${mac.slice(1)}` } }), false);
      const index = values.indexOf(secret); if (index >= 0) delete process.env[keys[index]];
    }
    assert.equal(hasAdminSession({}), false);
  } finally {
    Date.now = realNow;
    keys.forEach((key, i) => { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; });
  }
});

test('zero-secret environments reject hardcoded-key forgeries and issue no session cookie', async () => {
  const previous = signingKeys.map(key => process.env[key]);
  const f = fixture();
  try {
    signingKeys.forEach(key => { delete process.env[key]; });
    const expiry = String(Date.now() + 60000);
    const cookie = `__Host-teklimakan_admin=${expiry}.${createHmac('sha256', 'teklimakan2026').update(expiry).digest('hex')}`;
    assert.equal(createSessionCookie(), null);
    assert.equal(hasAdminSession({ headers: { cookie } }), false);
    assert.equal((await f.request(null, { query: { mode: 'admin' }, headers: { cookie } })).code, 401);
    assert.equal((await f.request({ action: 'moderate', productId: 'PRD-123', reviewId: 'REV-test', decision: 'approve' }, { headers: { cookie } })).code, 401);
    const res = { headers: {}, setHeader(k, v) { assert.notEqual(v, null); this.headers[k] = v; }, status(code) { this.code = code; return this; }, json() {} };
    await require('../api/admin-auth')({ method: 'POST', body: { username: 'seidiye', password: 'teklimakan2026' }, headers: { 'x-forwarded-for': 'no-secret-' + ++sequence } }, res);
    assert.equal(res.code, 200);
    assert.equal(Object.hasOwn(res.headers, 'Set-Cookie'), false);
    assert.equal(f.calls.length, 0);
  } finally {
    f.restore();
    signingKeys.forEach((key, i) => { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; });
  }
});

test('admin login issues valid sessions with Telegram or explicit session secret alone', async () => {
  const previous = signingKeys.map(key => process.env[key]);
  try {
    for (const key of ['TELEGRAM_BOT_TOKEN', 'ADMIN_SESSION_SECRET']) {
      signingKeys.forEach(key => { delete process.env[key]; });
      process.env[key] = 'private-login-test-secret';
      const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(code) { this.code = code; return this; }, json() {} };
      await require('../api/admin-auth')({ method: 'POST', body: { username: 'seidiye', password: 'teklimakan2026' }, headers: { 'x-forwarded-for': 'private-secret-' + ++sequence } }, res);
      assert.equal(res.code, 200);
      assert.match(res.headers['Set-Cookie'], /HttpOnly; Secure; SameSite=Strict/);
      const cookie = res.headers['Set-Cookie'].split(';')[0];
      assert.equal(hasAdminSession({ headers: { cookie } }), true);
      const expiry = cookie.split('=')[1].split('.')[0];
      assert.equal(cookie.split('.')[1], createHmac('sha256', process.env[key]).update(expiry).digest('hex'));
    }
  } finally {
    signingKeys.forEach((key, i) => { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; });
  }
});

test('reviews use service-role, anon or project keys in order and require a private secret for admin authentication', async () => {
  const keys = ['SUPABASE_ANON_KEY', ...signingKeys];
  const previous = keys.map(key => process.env[key]);
  try {
    for (const key of keys) delete process.env[key];
    for (const expected of ['private-test-service-key', 'anon-test-project-key', 'sb_publishable_PGV3YrYULBIiX1Xgo0tgag_FQWem2Hp']) {
      const f = fixture();
      try {
        if (expected !== 'private-test-service-key') delete process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (expected !== 'sb_publishable_PGV3YrYULBIiX1Xgo0tgag_FQWem2Hp') process.env.SUPABASE_ANON_KEY = 'anon-test-project-key';
        else delete process.env.SUPABASE_ANON_KEY;
        assert.equal((await f.request(null, { query: { mode: 'admin' } })).code, 401);
        assert.equal((await f.request({ action: 'moderate', productId: 'PRD-123', reviewId: 'REV-test', decision: 'approve' })).code, 401);
        assert.equal(f.calls.length, 0);
        const result = await f.request(submit()); assert.equal(result.code, 201);
        process.env.ADMIN_SESSION_SECRET = 'private-review-test-secret';
        assert.equal((await f.request(null, { admin: true, query: { mode: 'admin' } })).code, 200);
        assert.equal((await f.request({ action: 'moderate', productId: 'PRD-123', reviewId: result.data.review.id, decision: 'approve' }, { admin: true })).code, 200);
        assert.equal((await f.request()).data.approvedCount, 1);
        assert.ok(f.patches.length >= 2);
        for (const call of f.calls) {
          assert.equal(call.init.headers.apikey, expected);
          assert.equal(call.init.headers.Authorization, `Bearer ${expected}`);
        }
      } finally { f.restore(); delete process.env.ADMIN_SESSION_SECRET; }
    }
  } finally { keys.forEach((key, i) => { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; }); }
});

test('database errors reveal no upstream detail', async () => {
  const f = fixture();
  try {
    global.fetch = async () => { throw new Error('secret=private-secret'); };
    const response = await f.request(); assert.equal(response.code, 503); assert.equal(JSON.stringify(response).includes('private-secret'), false);
  } finally { f.restore(); }
});
test('review UI integration preserves UTF-8 Uyghur labels, RTL, inherited fonts and cache versions', () => {
  const admin = read('seidiye.html'); const section = admin.slice(admin.indexOf('<section id="tab-reviews"'), admin.indexOf('</section>', admin.indexOf('<section id="tab-reviews"')));
  assert.match(section, /dir="rtl"/); assert.match(section, /خېرىدار باھالىرى/); assert.doesNotMatch(section, /\?{2,}|\uFFFD/);
  assert.match(read('index.html'), /js\/product-reviews\.js\?v=20261206_v1/);
  assert.match(admin, /js\/admin-reviews\.js\?v=20261206_v1/);
  for (const file of ['js/product-reviews.js', 'js/admin-reviews.js']) { const source = read(file); assert.doesNotMatch(source, /innerHTML|\uFFFD|\?{3}/); assert.match(source, /font.*inherit/); assert.match(source, /rtl/); }
  assert.match(read('js/app.js'), /quickViewReviewsSection/); assert.match(read('js/admin.js'), /tabId === 'reviews'.*loadAdminReviews/);
  for (const name of ['scripts/reviews-protection.sql', 'scripts/reviews-setup.txt']) assert.equal(fs.existsSync(require('node:path').join(__dirname, '..', name)), false);
});

// These renderers are named createSingleProductCard and openQuickView in this repository.
function storefrontCards(product, products = [product]) {
  const source = read('js/app.js');
  new vm.Script(source, { filename: 'js/app.js' });
  const names = ['escapeStorefrontHtml', 'storefrontImageUrl', 'secondItemPromoTotals', 'formatCleanProductTitle', 'extractProductSpecs', 'selectSimilarProducts', 'quickBuyPricing', 'formatCardUnitLabel', 'productDiscountPercent', 'approvedProductReviewStats', 'getMerchantBadgeHtml', 'getAgentBadgeHtml', 'createSingleProductCard', 'createShowcaseShelfElement', 'openQuickView'];
  const functions = names.map(name => {
    const start = source.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    const next = /\n(?:  )?function \w+\(/.exec(source.slice(start + 1));
    assert.ok(next, `function boundary for ${name}`);
    return source.slice(start, start + 1 + next.index);
  }).join('\n');
  class Element {
    constructor() {
      this.children = []; this.dataset = {}; this.style = {}; this.innerHTML = ''; this.events = {}; this.selectors = new Map(); this.attributes = {};
      this.classes = new Set();
      this.classList = { add: v => this.classes.add(v), remove: v => this.classes.delete(v), toggle: (v, on) => on ? this.classes.add(v) : this.classes.delete(v), contains: v => this.classes.has(v) };
    }
    appendChild(el) { this.children.push(el); return el; }
    setAttribute(key, value) { this.attributes[key] = value; }
    addEventListener(name, handler) { this.events[name] = handler; }
    scrollBy(options) { this.scrolledBy = options; }
    querySelectorAll(selector) {
      if (this.selectors.has(selector)) return this.selectors.get(selector);
      const matches = [...this.innerHTML.matchAll(/<\w+\b([^>]*)>/g)].filter(m => selector[0] === '.'
        ? (m[1].match(/class="([^"]*)"/)?.[1] || '').split(' ').includes(selector.slice(1))
        : m[1].includes(`id="${selector.slice(1)}"`));
      const result = matches.map(m => {
        const el = new Element(); el.innerHTML = this.innerHTML;
        for (const [, key, value] of m[1].matchAll(/data-([\w-]+)="([^"]*)"/g)) el.dataset[key.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
        for (const cls of (m[1].match(/class="([^"]*)"/)?.[1] || '').split(' ')) el.classes.add(cls);
        return el;
      });
      this.selectors.set(selector, result); return result;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  }
  const roots = new Map();
  const document = {
    createElement: () => new Element(),
    getElementById(id) { if (!roots.has(id)) roots.set(id, new Element()); return roots.get(id); }
  };
  const i18n = {
    t: key => ({ reviewsText: 'باھا', addToCart: 'سېۋەتكە قوشۇش', outOfStock: 'ئامباردا يوق', itemsUnit: 'دانە', inStock: 'ئامباردا بار:', brandLabel: 'ماركا:', agentIdLabel: 'ۋاكالەتچى ID:' })[key] || '',
    getLang: () => 'ug', getUnitName: v => v, getBadgeName: v => v,
    getCategoryName: v => v, getBrandName: v => v
  };
  const store = {
    isInWishlist: () => false, formatPrice: value => `₺${Number(value).toFixed(2)}`,
    getActiveFlashSaleForProduct: () => null,
    getProductById: id => products.find(p => String(p.id) === String(id)),
    getProducts: () => products, getLocalizedProduct: p => p,
    convertPrice: v => v, getFreeShippingThreshold: () => 1000,
    addToCart: (id, qty) => { added.push({ id, qty }); return { success: true, message: 'سېۋەتكە قوشۇلدى' }; },
    getCharityFundConfig: () => ({ enabled: true, percentage: 5 })
  };
  let mounted;
  const added = [], toasts = [];
  let cartUpdates = 0;
  const context = {
    document, window: { appI18n: i18n, appStore: store, TeklimakanReviews: { mountProductReviews: p => { mounted = p; } } },
    requestAnimationFrame() {}, updateProductJsonLd() {},
    updateCartUI() { cartUpdates++; }, showToast(...args) { toasts.push(args); }
  };
  vm.runInNewContext(functions, context);
  return {
    context, roots, added, toasts, get cartUpdates() { return cartUpdates; },
    unit: p => context.formatCardUnitLabel(p),
    discount: (price, oldPrice) => context.productDiscountPercent(price, oldPrice),
    stats: p => context.approvedProductReviewStats(p),
    card: () => context.createSingleProductCard(product, i18n, store).innerHTML,
    shelf: () => context.createShowcaseShelfElement({ id: 'test', title: 'مەھسۇلاتلار', products: [product] }).children[1].children[1].children[0].innerHTML,
    modal() { context.openQuickView(product.id); assert.equal(mounted, product); return roots.get('quickViewModalBody').innerHTML; }
  };
}
const cardProduct = extra => ({ id: 'PRD-123', name: 'سىناق مەھسۇلاتى', price: 25, oldPrice: 30, unit: 'دانە', stock: 39, ratingCount: 38, sales: 66, category: 'يېمەكلىك', brand: 'سىناق ماركىسى', agentId: 'AG-123', description: 'مەھسۇلاتنىڭ تولۇق چۈشەندۈرۈشى', translations: { ug_reviews: [] }, ...extra });
const cardReviews = () => [review('approved', 4), review('approved', '5'), review('pending', 1), review('rejected', 2), null, review('approved', 'bad'), review('approved', 0), review('approved', 6), review('approved', Infinity)];

test('flash QuickView shows real prices, no bundle, and discounted donation and pixel values', () => {
  const product = cardProduct({ price: 100, oldPrice: 120 });
  const b = storefrontCards(product);
  b.context.window.appStore.getActiveFlashSaleForProduct = () => ({ price: 80, originalPrice: 100, flashDiscountPercent: 20 });
  let pixel;
  b.context.window.fbq = (...args) => { pixel = args[2]; };
  const html = b.modal();
  assert.match(html, /₺80\.00/);
  assert.match(html, /line-through[^>]*>₺100\.00/);
  assert.match(html, /qv-flash-pill/);
  assert.match(html, /<bdi dir="ltr">-20%<\/bdi>/);
  assert.doesNotMatch(html, /qv-bundle-selector/);
  assert.match(html, /₺4\.00/);
  assert.equal(pixel.value, 80);
});

test('flash QuickBuy preview and submitted order re-resolve prices without stacking', async () => {
  const product = cardProduct({ price: 100 });
  const { context } = storefrontCards(product);
  let active = true, submitted;
  context.window.appStore.getActiveFlashSaleForProduct = () => active ? { price: 80, originalPrice: 100, flashDiscountPercent: 20 } : null;
  context.window.appStore.addAdminManualOrder = data => { submitted = data; return { success: false, message: 'سىناق' }; };
  context.currentQuickBuyProduct = product;
  context.currentQuickBuyQty = 2;
  const get = id => context.document.getElementById(id);
  for (const [id, value] of Object.entries({ quickBuyCustName: 'Customer', quickBuyCustPhone: '05551234567', quickBuyCustCity: 'City', quickBuyCustDistrict: 'District', quickBuyCustAddress: 'Street 123' })) get(id).value = value;
  context.document.querySelector = () => ({ value: 'بانكا' });
  const source = read('js/app.js');
  const start = source.indexOf('  function refreshQuickBuyProduct(');
  const setup = source.indexOf('  (function setupQuickBuyListeners()');
  const end = source.indexOf('  })();', setup) + '  })();'.length;
  vm.runInNewContext(source.slice(start, end), context);
  context.updateQuickBuyTotal();
  assert.equal(get('quickBuyFinalTotal').textContent, '₺200.00');
  await get('quickBuyForm').events.submit({ preventDefault() {} });
  assert.equal(submitted.items[0].price, 80);
  assert.equal(submitted.discountCny, 0);
  assert.equal(submitted.deliveryFeeCny, 40);
  assert.match(submitted.notes, /⚡ كۈندىلىك -20% ئالاھىدە ئېتىبار/);
  assert.doesNotMatch(submitted.notes, /2-سى %50/);
  active = false;
  context.updateQuickBuyTotal();
  assert.equal(get('quickBuyFinalTotal').textContent, '₺190.00');
  await get('quickBuyForm').events.submit({ preventDefault() {} });
  assert.equal(submitted.items[0].price, 100);
  assert.equal(submitted.discountCny, 50);
});

test('second-item totals normalize quantities and round each monetary amount', () => {
  const { context } = storefrontCards(cardProduct());
  for (const [quantity, gross, savings, net, discountedUnits] of [
    [0, 0, 0, 0, 0], [1, 540, 0, 540, 0], [2, 1080, 270, 810, 1],
    [3, 1620, 270, 1350, 1], [4, 2160, 540, 1620, 2], ['2.9', 1080, 270, 810, 1]
  ]) assert.deepEqual(JSON.parse(JSON.stringify(context.secondItemPromoTotals(540, quantity))), { gross, savings, net, discountedUnits });
  for (const args of [[0, 2], [-4, 2], ['bad', 2], [540, -1], [540, 'bad']]) assert.equal(context.secondItemPromoTotals(...args).net, 0);
  assert.equal(context.secondItemPromoTotals(19.99, 2).savings, 10);
  assert.deepEqual(JSON.parse(JSON.stringify(context.secondItemPromoTotals(101, 2))), { gross: 202, savings: 51, net: 151, discountedUnits: 1 });
});

test('clean product titles remove measurement tags while preserving meaningful parentheses and safe fallbacks', () => {
  const { formatCleanProductTitle: clean } = storefrontCards(cardProduct()).context;
  for (const tag of [
    '500g', '25ml', '250g', '100g', '500ml', '30 دانە', '5L', '1kg', '1.5kg', '1,5kg',
    '500 گرام', '250 گرام قۇتا', 'گراملىق', '2mg', '1 كىلوگرام', '1 كىلو',
    '20 مىللىگرام', '25 مىللىلىتىر', '5 لىتىر', '2 بولاق', '2 قۇتا', '2 قاچا',
    '2 شىشە', '2 بوتۇلكا', '2 خالتا', '2 توم', '2 ئورالما', '2 يۈرۈشلۈك',
    '250 گراملىق', '250 گرام ئەينەك شىشە', ' 500 G '
  ]) {
    assert.equal(clean(`مەھسۇلات (${tag})`), 'مەھسۇلات', tag);
    assert.equal(clean(`(${tag}) مەھسۇلات`), 'مەھسۇلات', tag);
  }
  assert.equal(clean('  مەھسۇلات  (250g)   (500ml)  '), 'مەھسۇلات');
  assert.equal(clean('مەھسۇلات (تەكلىماكان) (يېڭى نەشرى) (250g)'), 'مەھسۇلات (تەكلىماكان) (يېڭى نەشرى)');
  for (const title of ['مەھسۇلات (2026)', 'مەھسۇلات (ساپ)', 'مەھسۇلات (250)', 'مەھسۇلات (250g/قۇتا)', 'مەھسۇلات (250g يېڭى نەشرى)', 'مەھسۇلات 250g']) {
    assert.equal(clean(title), title);
  }
  assert.equal(clean(' (500g) '), '(500g)');
  assert.equal(clean('(گراملىق)'), '(گراملىق)');
  for (const value of ['', '   ', null, undefined]) assert.equal(clean(value), '');
  assert.equal(clean(123), '123');
});

test('clean titles are escaped across storefront, shelf, modal and similar cards without mutating raw data', () => {
  const product = cardProduct({ name: 'مەھسۇلات "<ساپ>" (250g)' });
  const similar = cardProduct({ id: 'similar', name: 'ئوخشاش "<ساپ>" (5L)' });
  const before = JSON.stringify([product, similar]);
  const b = storefrontCards(product, [product, similar]);
  const title = 'مەھسۇلات &quot;&lt;ساپ&gt;&quot;';
  for (const html of [b.card(), b.shelf(), b.modal()]) {
    assert.ok(html.includes(`alt="${title}"`));
    assert.ok(html.includes(`>${title}</h`));
    assert.doesNotMatch(html, /<ساپ>/);
  }
  const modal = b.modal();
  const similarHtml = modal.match(/<article class="qv-similar-card"[\s\S]*?<\/article>/)[0];
  assert.match(similarHtml, /aria-label="ئوخشاش &quot;&lt;ساپ&gt;&quot;"/);
  assert.match(similarHtml, /alt="ئوخشاش &quot;&lt;ساپ&gt;&quot;"/);
  assert.match(similarHtml, /<h4>ئوخشاش &quot;&lt;ساپ&gt;&quot;<\/h4>/);
  assert.doesNotMatch(similarHtml, /5L/);
  assert.equal(JSON.stringify([product, similar]), before);
});

test('QuickView keeps raw name and unit measurements in four RTL spec boxes beneath clean titles', () => {
  for (const [tag, amount] of [['250g', '250 گرام'], ['5L', '5 لىتىر'], ['30 دانە', '30 دانە']]) {
    for (const inName of [true, false]) {
      const product = cardProduct({ name: inName ? `مەھسۇلات (${tag})` : 'مەھسۇلات', unit: inName ? '' : `(${tag})` });
      const before = JSON.stringify(product);
      const html = storefrontCards(product).modal();
      assert.match(html, /<h3 style="[^"]*">مەھسۇلات<\/h3>/);
      assert.match(html, /alt="مەھسۇلات" class="protected-img"/);
      assert.match(html, /class="qv-specs-grid" dir="rtl"/);
      assert.equal((html.match(/class="qv-spec-box"/g) || []).length, 4);
      assert.ok(html.includes(`<small>مىقدارى</small><strong>${amount}</strong>`));
      if (!inName) assert.ok(html.includes(` / <bdi>(${tag})</bdi>`));
      assert.equal(JSON.stringify(product), before);
    }
  }
});

test('QuickView retains packaging and legacy amount units beneath clean titles', () => {
  for (const [name, unit, amount, packaging] of [
    ['مەھسۇلات (250g)', 'قاچا', '250 گرام', 'قاچا'],
    ['مەھسۇلات (2 توم)', 'توم', '2 توم', 'توم'],
    ['مەھسۇلات (250 گراملىق)', '', '250 گرام', 'ئەسلى ئورالما'],
    ['مەھسۇلات (2 توم)', '', '2 توم', 'توم'],
    ['مەھسۇلات (2 قاچا)', '', '2 قاچا', 'قاچا'],
    ['مەھسۇلات (گراملىق)', '', 'گراملىق', 'ئەسلى ئورالما'],
    ['مەھسۇلات (1.5 كىلو)', '', '1.5 كىلوگرام', 'ئەسلى ئورالما'],
    ...['بولاق', 'قۇتا', 'شىشە', 'بوتۇلكا', 'خالتا', 'ئورالما', 'يۈرۈشلۈك'].map(packaging =>
      [`مەھسۇلات (2 ${packaging})`, '', `2 ${packaging}`, packaging]),
    ['مەھسۇلات (250 گرام ئەينەك شىشە)', '', '250 گرام', 'ئەينەك شىشە'],
    ['مەھسۇلات (2 قاچا)', 'گراملىق', '2 قاچا', 'قاچا'],
    ['مەھسۇلات', 'kg', '1 كىلوگرام', 'ئەسلى ئورالما'],
    ['مەھسۇلات', 'قۇتا (گراملىق)', 'گراملىق', 'قۇتا']
  ]) {
    const product = cardProduct({ name, unit });
    const before = JSON.stringify(product);
    const view = storefrontCards(product);
    const specs = view.context.extractProductSpecs(product);
    assert.equal(specs.amount, amount);
    assert.equal(specs.packaging, packaging);
    const html = view.modal();
    assert.match(html, /<h3 style="[^"]*">مەھسۇلات<\/h3>/);
    assert.ok(html.includes(`<small>مىقدارى</small><strong>${amount}</strong>`));
    assert.ok(html.includes(`<small>ئورالمىسى</small><strong>${packaging}</strong>`));
    assert.equal(JSON.stringify(product), before);
  }
});

test('spec extraction localizes measurements and legacy packaging without leaking Turkish or HTML', () => {
  const { context } = storefrontCards(cardProduct());
  const i18n = { getCategoryName: () => 'يېمەكلىك', getBadgeName: value => value };
  const specs = context.extractProductSpecs({ name: 'مەجۈن 250g', badge: 'تەبىئىي', unit: 'Cam Şişe (Gramlık)' }, i18n);
  assert.deepEqual(JSON.parse(JSON.stringify(specs)), { feature: 'تەبىئىي', amount: '250 گرام', packaging: 'ئەينەك شىشە', category: 'يېمەكلىك' });
  for (const [unit, amount, packaging] of [['1,5kg خالتا', '1,5 كىلوگرام', 'خالتا'], ['30دانە قۇتا', '30دانە', 'قۇتا'], ['500ml بوتۇلكا', '500 مىللىلىتىر', 'بوتۇلكا']]) {
    const result = context.extractProductSpecs({ unit }); assert.equal(result.amount, amount); assert.equal(result.packaging, packaging);
  }
  const fallback = context.extractProductSpecs({ badge: '<img onerror=alert(1)>تەبىئىي', unit: 'Kutu', category: 'Gıda' }, { getCategoryName: v => v });
  assert.equal(fallback.feature, 'تەبىئىي'); assert.equal(fallback.category, 'ئەنئەنىۋى مەھسۇلات'); assert.equal(fallback.packaging, 'قۇتا');
  assert.doesNotMatch(JSON.stringify(fallback), /[<>]|Kutu|Gıda/);
  assert.equal(context.escapeStorefrontHtml('<شىشە>"&\''), '&lt;شىشە&gt;&quot;&amp;&#39;');
  assert.equal(context.extractProductSpecs({ unit: '1g', translations: { ug: { unit: '2mg ئورالما' } } }).amount, '2 مىللىگرام');
  for (const unit of ['قاچا', 'توم']) assert.equal(context.extractProductSpecs({ unit }).packaging, unit);
  for (const unit of ['kg', ' KG ', 'كىلوگرام', 'كىلو']) assert.equal(context.extractProductSpecs({ unit }).amount, '1 كىلوگرام');
  assert.equal(context.extractProductSpecs({ unit: 'قۇتا (گراملىق)' }).amount, 'گراملىق');
  for (const [product, amount, packaging] of [
    [{ name: 'مەھسۇلات (گراملىق)', unit: 'قۇتا' }, 'گراملىق', 'قۇتا'],
    [{ name: 'زەپە (2 شىشە)', unit: 'گراملىق' }, '2 شىشە', 'شىشە']
  ]) {
    const specs = context.extractProductSpecs(product);
    assert.equal(specs.amount, amount);
    assert.equal(specs.packaging, packaging);
  }
  assert.equal(context.extractProductSpecs({ name: 'مەھسۇلات (250g)', unit: 'kg' }).amount, '250 گرام');
  assert.equal(context.extractProductSpecs({ unit: 'kg', translations: { ug: { unit: 'گراملىق' } } }).amount, 'گراملىق');
  assert.equal(context.extractProductSpecs().amount, '1 دانە');
});

test('similar product selection prioritizes category, rejects unavailable/unapproved entries and respects limits without mutation', () => {
  const { context } = storefrontCards(cardProduct());
  const current = cardProduct();
  const products = [current, cardProduct({ id: 'other', category: 'باشقا' }), cardProduct({ id: 'same' }), cardProduct({ id: 'out', stock: 0 }), cardProduct({ id: 'rejected', approvalStatus: 'rejected' }), cardProduct({ id: 'pending', approval_status: 'pending' })];
  const before = JSON.stringify(products);
  assert.deepEqual(Array.from(context.selectSimilarProducts(products, current), p => p.id), ['same', 'other']);
  assert.deepEqual(Array.from(context.selectSimilarProducts(products, current, 1), p => p.id), ['same']);
  assert.equal(context.selectSimilarProducts(products, current, 0).length, 0);
  const many = [...products, ...Array.from({ length: 7 }, (_, i) => cardProduct({ id: 'same' + i }))];
  assert.equal(context.selectSimilarProducts(many, current).length, 6);
  assert.ok(context.selectSimilarProducts(many, current).every(p => p.category === current.category));
  assert.equal(JSON.stringify(products), before);
});

test('similar products canonicalize localized and raw categories on both sides', () => {
  const { context } = storefrontCards(cardProduct());
  const i18n = { getCategoryName: category => String(category).trim().toLowerCase() === 'food' ? 'يېمەكلىك' : category };
  const localized = cardProduct();
  const raw = cardProduct({ id: 'raw', category: ' FOOD ' });
  const translated = cardProduct({ id: 'translated', category: 'food', translations: { ug: { category: ' يېمەكلىك ' } } });
  const others = Array.from({ length: 6 }, (_, i) => cardProduct({ id: 'other' + i, category: 'باشقا' }));
  const products = [...others, raw, translated];
  const before = JSON.stringify(products);
  assert.deepEqual(Array.from(context.selectSimilarProducts(products, localized, 2, i18n), p => p.id), ['raw', 'translated']);
  assert.deepEqual(Array.from(context.selectSimilarProducts([...others, translated], localized, 1), p => p.id), ['translated']);
  assert.deepEqual(Array.from(context.selectSimilarProducts([...others, localized], raw, 1, i18n), p => p.id), [localized.id]);
  assert.equal(JSON.stringify(products), before);

  const b = storefrontCards(localized, [localized, ...products]);
  b.context.window.appI18n.getCategoryName = i18n.getCategoryName;
  const html = b.modal();
  assert.ok(html.indexOf('data-id="raw"') < html.indexOf('data-id="other0"'));
});

test('front and shelf cards omit promotion and discount pills while quick view bundles require two available units and a positive price', () => {
  for (const [stock, price, expected] of [[0, 540, false], [1, 540, false], [2, 540, true], ['3', '540', true], [2, 0, false]]) {
    const renderers = storefrontCards(cardProduct({ stock, price }));
    assert.doesNotMatch(renderers.card(), /promo-second-pill|product-discount-pill|2-سى %50|-20%/);
    assert.doesNotMatch(renderers.shelf(), /promo-second-pill|product-discount-pill|2-سى %50|-20%/);
    const modal = renderers.modal();
    assert.equal(modal.includes('qv-bundle-selector'), expected);
    assert.equal(modal.includes('2-سى %50 ئېتىبارلىق'), expected);
  }
});

test('quick view bundles, reviews and similar quick-add render safely and stay synchronized with quantity', () => {
  const product = cardProduct({ price: 540 });
  const other = cardProduct({ id: 'PRD-456', name: '<img src=x onerror=alert(1)>شىشە', image: 'javascript:alert(1)' });
  const b = storefrontCards(product, [product, other]); const html = b.modal();
  for (const value of ['qv-specs-grid', 'qv-bundle-selector', '₺270.00 تېجىلىدۇ!', '₺810.00', 'quickViewReviewsSection', 'quickViewSimilarSection', 'qv-similar-add-btn', 'aria-label="سېۋەتكە قوشۇش">+']) assert.ok(html.includes(value), value);
  assert.ok(html.indexOf('qv-specs-grid') < html.indexOf('qv-bundle-selector'));
  assert.ok(html.indexOf('quickViewReviewsSection') < html.indexOf('quickViewSimilarSection'));
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/); assert.doesNotMatch(html, /src="javascript:|<img src=x/);
  const body = b.roots.get('quickViewModalBody'), cards = body.querySelectorAll('.qv-bundle-card');
  cards[1].events.click(); assert.equal(b.roots.get('modalQtyInput').value, 2); assert.equal(cards[1].classList.contains('active'), true);
  b.roots.get('modalQtyPlus').events.click(); assert.equal(b.roots.get('modalQtyInput').value, 3); assert.equal(cards[1].classList.contains('active'), true);
  b.roots.get('modalQtyMinus').events.click(); b.roots.get('modalQtyMinus').events.click();
  assert.equal(b.roots.get('modalQtyInput').value, 1); assert.equal(cards[0].classList.contains('active'), true);
  cards[1].events.click(); cards[0].events.click(); assert.equal(b.roots.get('modalQtyInput').value, 1);
  const similar = body.querySelector('#quickViewSimilarSection'); let stopped = false;
  const track = similar.querySelector('.qv-similar-track'); track.clientWidth = 400;
  similar.querySelector('#qvSimilarNext').events.click(); assert.equal(track.scrolledBy.left, -320);
  similar.querySelector('#qvSimilarPrev').events.click(); assert.equal(track.scrolledBy.left, 320);
  similar.querySelectorAll('.qv-similar-add-btn')[0].events.click({ stopPropagation() { stopped = true; } });
  assert.equal(stopped, true); assert.deepEqual(b.added, [{ id: other.id, qty: 1 }]); assert.equal(b.cartUpdates, 1); assert.equal(b.toasts[0][1], 'success');
  similar.querySelectorAll('.qv-similar-card')[0].events.click(); assert.equal(b.roots.get('quickViewModal').dataset.productId, other.id); assert.equal(body.scrollTop, 0);
  assert.doesNotMatch(storefrontCards(cardProduct({ stock: 1 })).modal(), /qv-bundle-selector|quickViewSimilarSection/);
});

test('card and detail text escape hostile product and merchant strings without executing markup', () => {
  const payload = '<img src=x onerror=alert(1)>ئەسلى';
  const b = storefrontCards(cardProduct({ name: payload, unit: payload, badge: payload, description: payload, merchantBadge: payload, agentId: payload }));
  for (const html of [b.card(), b.modal()]) {
    assert.doesNotMatch(html, /<img src=x/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.doesNotMatch(html, /\uFFFD/);
  }
});

test('quick buy preview and submitted manual orders use the same discounted totals and net shipping threshold', () => {
  const { context } = storefrontCards(cardProduct());
  for (const qty of [1, 2, 3, 4]) {
    const result = context.quickBuyPricing(540, qty, { convertPrice: v => v, getFreeShippingThreshold: () => 1000 });
    assert.equal(result.net, [0, 540, 810, 1350, 1620][qty]);
    assert.equal(result.deliveryFeeCny, [0, 135, 205, 0, 0][qty]);
    assert.equal(result.totalCny, result.net + result.deliveryFeeCny);
  }
  const source = read('js/app.js');
  assert.match(source, /totalCny: total \} = quickBuyPricing\(singlePrice, currentQuickBuyQty, window.appStore, \{ isFlashSale: !!currentQuickBuyProduct.isFlashSale \}\)/);
  assert.match(source, /const promoTotals = quickBuyPricing\(currentQuickBuyProduct.price, currentQuickBuyQty, window.appStore, \{ isFlashSale: !!currentQuickBuyProduct.isFlashSale \}\)/);
  assert.match(source, /discountCny: promoTotals.savings/); assert.match(source, /deliveryFeeCny: promoTotals.deliveryFeeCny/);
  assert.match(source, /🔥 2-سى %50 ئېتىبار: -\$\{window.appStore.formatPrice\(promoTotals.savings\)\}/);
});

test('quick buy quantity controls update preview and submit identical promotion/shipping amounts', async () => {
  const source = read('js/app.js');
  const b = storefrontCards(cardProduct({ price: 540 }));
  const context = b.context;
  context.currentQuickBuyProduct = cardProduct({ price: 540 }); context.currentQuickBuyQty = 1;
  const get = id => context.document.getElementById(id);
  for (const [id, value] of Object.entries({ quickBuyCustName: 'Customer', quickBuyCustPhone: '05551234567', quickBuyCustCity: 'City', quickBuyCustDistrict: 'District', quickBuyCustAddress: 'Street 123' })) get(id).value = value;
  context.document.querySelector = () => ({ value: 'بانكا' });
  context.console = console;
  let submitted;
  context.window.appStore.addAdminManualOrder = data => { submitted = data; return { success: false, message: 'سىناق' }; };
  const totalStart = source.indexOf('  function refreshQuickBuyProduct('), setupStart = source.indexOf('  (function setupQuickBuyListeners()');
  const setupEnd = source.indexOf('  })();', setupStart) + '  })();'.length;
  vm.runInNewContext(source.slice(totalStart, setupStart) + source.slice(setupStart, setupEnd), context);
  for (const quantity of [1, 2, 3, 4]) {
    if (quantity > 1) get('quickBuyQtyPlus').events.click(); else context.updateQuickBuyTotal();
    const expected = context.quickBuyPricing(540, quantity, context.window.appStore);
    assert.equal(get('quickBuyFinalTotal').textContent, context.window.appStore.formatPrice(expected.totalCny));
    await get('quickBuyForm').events.submit({ preventDefault() {} });
    assert.equal(submitted.items[0].quantity, quantity);
    assert.equal(submitted.discountCny, expected.savings); assert.equal(submitted.deliveryFeeCny, expected.deliveryFeeCny);
    assert.equal(submitted.items[0].price * quantity - submitted.discountCny + submitted.deliveryFeeCny, expected.totalCny);
    if (quantity > 1) assert.ok(submitted.notes.includes(`2-سى %50 ئېتىبار: -${context.window.appStore.formatPrice(expected.savings)}`));
    else assert.doesNotMatch(submitted.notes, /2-سى %50/);
  }
  get('quickBuyQtyMinus').events.click(); assert.equal(get('quickBuyFinalTotal').textContent, '₺1350.00');
});

test('complete storefront script exposes pricing to the standalone quick-buy engine before app initialization', () => {
  const nodes = new Map();
  const document = { readyState: 'loading', addEventListener() {}, getElementById: id => nodes.get(id) || null };
  const context = { document, navigator: {}, localStorage: { getItem: () => null }, window: { navigator: {}, matchMedia: () => ({ matches: false }), addEventListener() {}, location: { protocol: 'file:', hostname: '' }, appStore: { getProductById: () => null, getActiveFlashSaleForProduct: () => null, formatPrice: v => `₺${v}`, convertPrice: v => v, getFreeShippingThreshold: () => 1000 } } };
  vm.runInNewContext(read('js/app.js'), context);
  nodes.set('quickBuyFinalTotal', {});
  vm.runInNewContext('currentQuickBuyProduct = { price: 540 }; currentQuickBuyQty = 2; updateQuickBuyTotal();', context);
  assert.equal(nodes.get('quickBuyFinalTotal').textContent, '₺1015');
});

test('cart drawer renders per-item and subtotal savings then clears the indicator for an empty cart', () => {
  const b = storefrontCards(cardProduct({ price: 540 })), context = b.context;
  const doc = context.document;
  for (const id of ['cartDrawerItems', 'cartSubtotalPrice', 'cartDeliveryPrice', 'cartDiscountPrice', 'cartTotalPrice']) doc.getElementById(id);
  b.roots.get('cartSubtotalPrice').parentElement = { insertAdjacentElement(where, el) { b.roots.set(el.id, el); } };
  doc.getElementById = id => b.roots.get(id) || null;
  doc.querySelectorAll = () => [];
  let data = { items: [{ product: cardProduct({ price: 540 }), quantity: 2, itemTotalFormatted: '₺810.00', secondItemSavingsCny: 270 }], count: 2, subtotalCny: 810, subtotalFormatted: '₺810.00', secondItemSavingsCny: 270, totalCny: 1015, deliveryFeeCny: 205, deliveryFeeFormatted: '₺205.00', threshold: 1000, convertedSubtotal: 810 };
  context.appliedCoupon = null;
  context.window.appStore.getCartDetailed = () => data;
  context.window.appStore.getCurrencyInfo = () => ({ symbol: '₺' });
  const source = read('js/app.js'), start = source.indexOf('  function updateCartUI('), end = start + 5 + /\n  function \w+\(/.exec(source.slice(start + 5)).index;
  vm.runInNewContext(source.slice(start, end), context);
  context.updateCartUI();
  assert.equal(b.roots.get('cartSubtotalPrice').textContent, '₺810.00');
  assert.equal(b.roots.get('cartTotalPrice').textContent, '₺1015.00');
  assert.equal(b.roots.get('cartSecondItemSavings').hidden, false);
  assert.match(b.roots.get('cartSecondItemSavings').textContent, /2-سى %50 ئېتىبار: -₺270.00/);
  assert.match(b.roots.get('cartDrawerItems').children[0].innerHTML, /2-سى %50: -₺270.00/);
  data = { ...data, items: [], count: 0, secondItemSavingsCny: 0 };
  context.updateCartUI(); assert.equal(b.roots.get('cartSecondItemSavings').hidden, true); assert.equal(b.roots.get('cartSecondItemSavings').textContent, '');
});

test('new storefront surfaces preserve RTL, responsive grids, white photos and cache versions', () => {
  const css = read('css/style.css');
  assert.match(css, /\.qv-specs-grid\s*\{[^}]*repeat\(4,[^}]*direction:\s*rtl/);
  assert.match(css, /@media\s*\(max-width:\s*600px\)[\s\S]*?\.qv-specs-grid\s*\{[^}]*repeat\(2,/);
  assert.match(css, /\.qv-bundle-selector\s*\{[^}]*repeat\(2,[^}]*direction:\s*rtl/);
  assert.match(css, /body.dark-mode \.qv-similar-thumb img\s*\{\s*background:\s*#ffffff;/);
  assert.match(read('index.html'), /js\/store\.js\?v=20261206_v5/);
  assert.match(read('seidiye.html'), /js\/store\.js\?v=20261206_v5/);
});

test('approved product review statistics handle missing arrays, invalid ratings and rounding without mutations', () => {
  const b = storefrontCards(cardProduct());
  for (const product of [undefined, {}, { translations: { ug_reviews: {} } }]) {
    assert.equal(b.stats(product).count, 0); assert.equal(b.stats(product).average, 0);
  }
  const product = cardProduct({ translations: { ug_reviews: cardReviews() } });
  const before = JSON.stringify(product);
  assert.equal(b.stats(product).count, 2); assert.equal(b.stats(product).average, 4.5);
  assert.equal(JSON.stringify(product), before);
  assert.equal(b.stats(cardProduct({ translations: { ug_reviews: [review('approved', 4), review('approved', 4), review('approved', 5)] } })).average, 4.3);
});

test('product cards with normal stock omit repeated metadata and legacy fake reviews', () => {
  const html = storefrontCards(cardProduct()).card();
  assert.doesNotMatch(html, /product-category-row|product-category-tag|getMerchantBadgeHtml|ئىشەنچىلىك سودىگەر|product-merchant-tag|product-agent-badge|سېتىلغىنى|ئامباردا بار:|\(38 باھا\)|product-rating|product-stock-bar/);
  for (const value of ['product-card-thumb', 'product-wish-btn', 'product-share-btn', 'product-title', 'سىناق مەھسۇلاتى', 'current-price', '₺25.00', 'original-price', '₺30.00', 'product-card-actions', 'btn-add-cart', 'سېۋەتكە قوشۇش']) assert.ok(html.includes(value), value);
  assert.doesNotMatch(html, /product-unit-line/);
});

test('product cards render only real approved ratings, with priority over stock warnings', () => {
  for (const stock of [39, 3, 0]) {
    const html = storefrontCards(cardProduct({ stock, translations: { ug_reviews: cardReviews() } })).card();
    assert.match(html, /class="product-rating"><i class="fas fa-star"><\/i><span>4\.5<\/span><span class="rating-count">\(2 باھا\)/);
    assert.doesNotMatch(html, /product-stock-bar|\(38 باھا\)/);
  }
});

test('unreviewed product cards show a single stock warning only at the required thresholds', () => {
  const html = storefrontCards(cardProduct({ stock: 3 })).card();
  assert.match(html, /stock-status-low/);
  assert.match(html, /پەقەت <bdi class="number-latin">3<\/bdi> دانە قالدى/);
  assert.doesNotMatch(html, /product-rating|stock-status-in/);
  assert.match(storefrontCards(cardProduct({ stock: '5' })).card(), /stock-status-low/);
  assert.doesNotMatch(storefrontCards(cardProduct({ stock: 6 })).card(), /product-stock-bar/);
  const empty = storefrontCards(cardProduct({ stock: 0 })).card();
  assert.match(empty, /stock-status-out/); assert.match(empty, /ئامباردا يوق/);
  assert.match(empty, /class="btn-add-cart"[^>]*disabled/);
});

test('showcase shelves hide unapproved ratings and display only the real approved average and count', () => {
  assert.doesNotMatch(storefrontCards(cardProduct({ translations: { ug_reviews: [review('pending'), review('rejected')] } })).shelf(), /shelf-card-rating/);
  const html = storefrontCards(cardProduct({ translations: { ug_reviews: cardReviews() } })).shelf();
  assert.match(html, /class="shelf-card-rating"/);
  assert.match(html, />4\.5<\/span>/);
  assert.match(html, /class="rating-count">\(<bdi class="number-latin">2<\/bdi>\)/);
  assert.doesNotMatch(html, /fa-camera|cam-icon|>38<\/bdi>/);
});

test('quick view detail modal retains complete metadata, exact stock, actions and RTL reviews', () => {
  const html = storefrontCards(cardProduct()).modal();
  for (const value of ['يېمەكلىك', 'سىناق ماركىسى', 'product-merchant-tag', 'ئىشەنچىلىك سودىگەر', 'product-agent-badge', 'AG-123', 'quick-view-charity-badge', '%5', '₺25.00', '₺30.00', 'دانە', 'مەھسۇلاتنىڭ تولۇق چۈشەندۈرۈشى', 'product-stock-status in-stock', '>39</strong>', 'quick-view-actions', 'modalQuickBuyBtn', 'modalAddToCartBtn', 'modalInstantBuyWaBtn', 'modalShareProductBtn', 'id="quickViewReviewsSection" dir="rtl"']) assert.ok(html.includes(value), value);
  assert.match(storefrontCards(cardProduct({ stock: 0 })).modal(), /ئامباردا يوق/);
  assert.doesNotMatch(html, /\uFFFD/);
  assert.match(read('index.html'), /<html[^>]*dir="rtl"/);
  assert.match(read('index.html'), /js\/app\.js\?v=20261206_v8/);
  assert.match(read('css/fonts.css'), /Noto Naskh Arabic/);
});

test('card unit labels translate legacy units, prefer Uyghur and remove only exact title measurements', () => {
  const { unit } = storefrontCards(cardProduct());
  assert.equal(unit({ unit: '500g Kavanoz' }), '500g شىشە');
  assert.equal(unit({ unit: 'Cam Şişe (Gramlık)' }), 'ئەينەك شىشە (گراملىق)');
  assert.equal(unit({ unit: 'CAM ŞİŞE' }), 'ئەينەك شىشە');
  assert.equal(unit({ unit: 'Paketleme' }), 'Paketleme');
  assert.equal(unit({ name: 'Product 250g', unit: '250g/L' }), '250g/L');
  assert.equal(unit({ name: 'Product 250g', unit: '250g / L' }), '250g / L');
  assert.equal(unit({ unit: 'Şişe Kutu Paket Adet' }), 'شىشە قۇتا ئورالما دانە');
  assert.equal(unit({ name: 'كۆز ئاسراش مەجۈنى (250g)', unit: 'قۇتا (250g)' }), 'قۇتا');
  assert.equal(unit({ name: 'مەھسۇلات (500ml)', unit: 'ئەينەك شىشە (500 ML)' }), 'ئەينەك شىشە');
  assert.equal(unit({ name: 'مەھسۇلات (250 g)', unit: 'قۇتا 250g' }), 'قۇتا');
  assert.equal(unit({ name: 'مەھسۇلات (1kg)', unit: 'ئورالما 1 KG' }), 'ئورالما');
  assert.equal(unit({ name: 'مەھسۇلات (30 دانە)', unit: 'قۇتا (30دانە)' }), 'قۇتا');
  for (const name of ['مەھسۇلات 1250g', 'مەھسۇلات 250kg', 'مەھسۇلات 250grams']) {
    assert.equal(unit({ name, unit: 'قۇتا 250g' }), 'قۇتا 250g');
  }
  assert.equal(unit({ unit: 'قۇتا', translations: { ug: { unit: 'شىشە' }, unit: 'ئورالما' } }), 'شىشە');
  assert.equal(unit({ translations: { unit: '  ئورالما   500g  ' } }), 'ئورالما 500g');
  for (const product of [undefined, {}, { unit: 'custom' }, { unit: 123 }]) assert.equal(unit(product), '');
  const product = { name: 'مەھسۇلات (250g)', unit: 'قۇتا (250g)' };
  const before = JSON.stringify(product); unit(product); assert.equal(JSON.stringify(product), before);
});

test('product discounts round numeric prices and suppress invalid or small discounts', () => {
  const { discount } = storefrontCards(cardProduct());
  for (const [price, oldPrice, expected] of [
    [280, 350, 20], [800, 980, 18], ['280', '350', 20], [99, 100, 0],
    [95, 100, 5], [95.4, 100, 0], [280, undefined, 0], [280, 200, 0], [280, 280, 0],
    [0, 350, 0], [-1, 350, 0], [NaN, 350, 0], [280, Infinity, 0], [280, 'bad', 0]
  ]) assert.equal(discount(price, oldPrice), expected);
});

test('storefront cards show clean titles without unit lines and only current and optional old prices without pills', () => {
  const product = cardProduct({ name: 'مەھسۇلات (250g)', unit: 'قۇتا (250g)', price: 280, oldPrice: 350 });
  const html = storefrontCards(product).card();
  assert.match(html, /<h3 class="product-title" title="مەھسۇلات">مەھسۇلات<\/h3>/);
  assert.match(html, /class="product-card-thumb" title="مەھسۇلات - /);
  assert.match(html, /alt="مەھسۇلات"/);
  assert.doesNotMatch(html, /product-unit-line|250g/);
  const pricing = html.match(/<div class="product-pricing">([\s\S]*?)<\/div>/)[1];
  assert.match(pricing, /<span class="current-price">₺280\.00<\/span>/);
  assert.match(pricing, /<span class="original-price">₺350\.00<\/span>/);
  assert.doesNotMatch(html, /promo-second-pill|product-discount-pill|-20%/);
  assert.equal(pricing.replace(/<[^>]*>/g, '').trim().replace(/\s+/g, ' '), '₺280.00 ₺350.00');
  assert.doesNotMatch(pricing.replace(/<[^>]*>/g, ''), /\/|قۇتا|250g/);
  assert.doesNotMatch(pricing, /unit-text|<small/);
  assert.doesNotMatch(storefrontCards(cardProduct({ unit: '' })).card(), /product-unit-line/);
  assert.doesNotMatch(storefrontCards(cardProduct({ unit: '<شىشە>' })).card(), /product-unit-line|<شىشە>|&lt;شىشە&gt;/);
  const shelf = storefrontCards(product).shelf();
  assert.match(shelf, /class="shelf-card-title" title="مەھسۇلات">مەھسۇلات<\/h4>/);
  assert.match(shelf, /class="shelf-card-img"[^>]*alt="مەھسۇلات"/);
  assert.doesNotMatch(shelf, /250g/);
  const shelfPricing = shelf.match(/<div class="shelf-card-pricing">([\s\S]*?)<\/div>/)[1];
  assert.match(shelfPricing, /<span class="shelf-card-price number-latin">₺280\.00<\/span>/);
  assert.match(shelfPricing, /<span class="shelf-card-old-price number-latin">₺350\.00<\/span>/);
  assert.equal(shelfPricing.replace(/<[^>]*>/g, '').trim().replace(/\s+/g, ' '), '₺280.00 ₺350.00');
  assert.doesNotMatch(shelf, /promo-second-pill|product-discount-pill|-20%/);
  for (const oldPrice of [undefined, 200, 280, 282, 350]) {
    const cards = storefrontCards({ ...product, oldPrice });
    const card = cards.card();
    const shelfCard = cards.shelf();
    assert.doesNotMatch(card, /promo-second-pill|product-discount-pill|-20%/);
    assert.doesNotMatch(shelfCard, /promo-second-pill|product-discount-pill|-20%/);
    assert.match(card, /class="current-price"/);
    assert.match(shelfCard, /class="shelf-card-price number-latin"/);
    assert.equal(card.includes('class="original-price"'), Boolean(oldPrice));
    assert.equal(shelfCard.includes('class="shelf-card-old-price number-latin"'), Boolean(oldPrice));
  }
});

test('bottom navigation uses equal spacing and matching icon rows to align all labels', () => {
  const css = read('css/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = selector => {
    const block = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(match => match[1].trim() === selector);
    assert.ok(block, selector);
    return block[2];
  };
  assert.match(rule('.store-bottom-nav-container'), /align-items:\s*flex-end\s*;/);
  assert.match(rule('.store-bottom-nav-container'), /display:\s*flex\s*;/);
  assert.match(rule('html[dir="ltr"] .store-bottom-nav-container'), /flex-direction:\s*row-reverse\s*;/);
  const item = rule('.bottom-nav-item');
  for (const declaration of [/justify-content:\s*flex-end\s*;/, /flex:\s*1 1 0\s*;/, /min-width:\s*0\s*;/, /max-width:\s*150px\s*;/, /padding:\s*0\.35rem 0\.5rem 0\.25rem\s*;/]) assert.match(item, declaration);
  assert.match(rule('.bottom-nav-cart'), /margin-top:\s*0\s*;/);
  for (const selector of ['.bottom-nav-icon-wrap', '.bottom-nav-cart-badge-wrap']) assert.match(rule(selector), /height:\s*32px\s*;/);
  const cartRow = rule('.bottom-nav-cart-badge-wrap');
  for (const declaration of [/display:\s*flex\s*;/, /align-items:\s*flex-end\s*;/, /justify-content:\s*center\s*;/, /overflow:\s*visible\s*;/]) assert.match(cartRow, declaration);
  const circle = rule('.bottom-nav-cart-circle');
  for (const declaration of [/width:\s*48px\s*;/, /height:\s*48px\s*;/, /flex-shrink:\s*0\s*;/]) assert.match(circle, declaration);
  assert.match(rule('.bottom-nav-text'), /line-height:\s*1\.3\s*;/);
  for (const selector of ['.bottom-nav-text', '.bottom-nav-cart .bottom-nav-text']) assert.match(rule(selector), /margin-top:\s*4px\s*;/);
});

test('product photo surfaces stay pure white in light and dark themes with inherited RTL typography', () => {
  const css = read('css/style.css');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const selectors = ['.product-card-thumb', '.product-card-thumb img', '.shelf-card-thumb-wrap', '.shelf-card-img', '.quick-view-media'];
  for (const selector of selectors) {
    for (const prefix of ['', 'body.dark-mode ']) {
      const matches = rules.filter(rule => rule[1].trim().split(/,\s*/).includes(prefix + selector));
      assert.ok(matches.some(rule => /background(?:-color)?:\s*#ffffff\s*;/i.test(rule[2])), prefix + selector);
      assert.ok(matches.every(rule => !/background(?:-color)?:\s*(?!#ffffff\b)[^;\s][^;]*;/i.test(rule[2])), prefix + selector);
    }
  }
  assert.match(css, /\.product-unit-line\s*\{[^}]*min-height:\s*1\.15rem/);
  assert.match(css, /\.product-discount-pill\s*\{[^}]*direction:\s*ltr;[^}]*unicode-bidi:\s*isolate;/);
  assert.match(read('index.html'), /css\/style\.css\?v=20261206_v3/);
  assert.match(read('AGENTS.md'), /بارلىق مەھسۇلات سۈرەتلىرىنىڭ تەگلىكى بىردەك ساپ ئاق \(`#FFFFFF`\) بولىدۇ\./);
});
