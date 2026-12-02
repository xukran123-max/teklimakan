const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');

const root = path.resolve(__dirname, '..');
const product = { id: 'PRD-TEST', name: 'سىناق تاۋار', price: 850, old_price: 1200, stock: 1, image: 'images/test.jpg' };

// Isolated modules: no real credentials, filesystem writes, or network access.
function setup({ stored = {}, readOnly = true, failRead = false, failPatch = false, missing = false,
  history = [], products = [product], staticLocal = false, staticRemote = false } = {}) {
  let translations = { ug: { name: 'ساقلىنىدىغان نام' }, system_auto_push_paused: true, system_social_settings: stored, system_social_history: history };
  const rows = structuredClone(products);
  const calls = [];
  const writes = [];
  const pushCalls = [];
  const env = { META_PAGE_ACCESS_TOKEN: 'env-secret-token', META_FACEBOOK_PAGE_ID: 'test-page' };
  const fakeFs = {
    existsSync: file => file.includes(`${path.sep}images${path.sep}products${path.sep}`) ? staticLocal : true,
    readFileSync: () => JSON.stringify({ accessToken: 'local-secret-token' }),
    writeFileSync(file, body) {
      writes.push({ file, body });
      if (readOnly) throw Object.assign(new Error('read-only filesystem'), { code: 'EROFS' });
    }
  };
  const fetch = async (url, options = {}) => {
    calls.push({ url, ...options });
    if (options.method === 'HEAD') {
      assert.match(url, /^https:\/\/teklimakan.com\/images\/products\/PRD-\d+-share-ug.jpg$/);
      return { ok: staticRemote };
    }
    assert.ok(url.includes('/rest/v1/'), 'Only mocked Supabase requests are allowed');
    if (url.endsWith('/products?id=eq.PRD-226')) {
      if (options.method === 'PATCH') {
        if (!failPatch) translations = JSON.parse(options.body).translations;
        return { ok: !failPatch };
      }
      return { ok: !failRead, json: async () => missing ? [] : [{ translations }] };
    }
    if (url.includes('/products?select=')) return { ok: true, json: async () => rows };
    const row = rows.find(p => url.endsWith(`/products?id=eq.${encodeURIComponent(p.id)}`));
    assert.ok(row, `Unexpected Supabase request: ${url}`);
    if (options.method === 'PATCH') {
      if (!failPatch) row.translations = JSON.parse(options.body).translations;
      return { ok: !failPatch };
    }
    return { ok: !failRead, json: async () => [row] };
  };
  function load(relative, dependencies) {
    const module = { exports: {} };
    vm.runInNewContext(fs.readFileSync(path.join(root, relative), 'utf8'), {
      module, exports: module.exports, __dirname: path.dirname(path.join(root, relative)),
      require(name) {
        assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
        return dependencies[name];
      },
      process: { env }, fetch, console: { warn() {}, error() {} }, Intl, Date, setTimeout, AbortSignal
    }, { filename: relative });
    return module.exports;
  }
  const push = {
    getNextRotationalProduct: async () => product,
    async runDailyAutomatedPush(dryRun) {
      pushCalls.push(dryRun);
      return { success: true, dryRun };
    }
  };
  const meta = load('lib/meta-service.js', { fs: fakeFs, path, './push-service': push });
  const handler = load('api/daily-broadcast.js', { '../lib/meta-service': meta, '../lib/push-service': push });
  async function request(method, body, url = '/api/social-broadcast?channel=social') {
    const res = { setHeader() {}, status(code) { this.statusCode = code; return this; }, json(data) { this.data = data; return this; } };
    const query = Object.fromEntries(new URL(url, 'https://teklimakan.com').searchParams);
    await handler({ method, body, query, url }, res);
    return res;
  }
  return { meta, request, calls, writes, pushCalls, rows, translations: () => translations };
}

test('social image resolution prefers regenerated cards over static and uses static cards otherwise', async () => {
  for (const options of [{ staticLocal: true }, { staticRemote: true }]) {
    const ctx = setup(options);
    const regenUrl = await ctx.meta.resolveSocialImageUrl({ ...product, id: 'prd-123', translations: { share_image_ug: 'data:image/jpeg;base64,/9j/' } });
    assert.equal(regenUrl, 'https://teklimakan.com/api/product-image?id=prd-123&variant=share-ug');
    assert.equal(ctx.calls.length, 0);

    const staticUrl = await ctx.meta.resolveSocialImageUrl({ ...product, id: 'prd-123', translations: {} });
    assert.equal(staticUrl, 'https://teklimakan.com/images/products/PRD-123-share-ug.jpg');
    assert.equal(ctx.calls.length, options.staticLocal ? 0 : 1);
  }
});

test('social image resolution falls through to stored cards and clean catalog URLs', async () => {
  const ctx = setup();
  const cases = [
    [{ id: 'PRD-123', translations: { share_image_ug: 'data:image/jpeg;base64,/9j/' } }, 'https://teklimakan.com/api/product-image?id=PRD-123&variant=share-ug'],
    [{ translations: { share_image_ug: 'images/card.jpg' } }, 'https://teklimakan.com/api/product-image?id=PRD-TEST&variant=share-ug'],
    [{ translations: { share_image_ug: 'https://cdn.example/card.jpg' } }, 'https://cdn.example/card.jpg'],
    [{ image: 'data:image/jpeg;base64,/9j/' }, 'https://teklimakan.com/api/product-image?id=PRD-TEST'],
    [{ image: 'http://cdn.example/product.jpg' }, 'https://cdn.example/product.jpg'],
    [{ image: '/images/product.jpg' }, 'https://teklimakan.com/images/product.jpg']
  ];
  for (const [patch, expected] of cases) assert.equal(await ctx.meta.resolveSocialImageUrl({ ...product, ...patch }), expected);
});

test('durable history preserves translations, caps entries and merges PRD-226 into one PATCH', async () => {
  for (const id of ['PRD-226', 'PRD-TEST']) {
    const timestamp = new Date().toISOString();
    const history = Array.from({ length: 30 }, (_, i) => ({ timestamp: '2020-01-01T00:00:00Z', product_id: String(i) }));
    const ctx = setup({ history, products: [{ ...product, translations: { ug: { name: 'ئەسلى نام' }, custom: true } }] });
    const record = await ctx.meta.recordSocialBroadcastToSupabase({
      product: { ...product, id }, dispatchResults: { instagram: { url: 'https://instagram.com/p/test', mediaId: 'ig1' }, facebook: { url: 'https://facebook.com/test', postId: 'fb1' } },
      imageUrl: 'https://teklimakan.com/card.jpg', timestamp
    });
    const patches = ctx.calls.filter(call => call.method === 'PATCH');
    assert.equal(patches.length, id === 'PRD-226' ? 1 : 2);
    const tr = ctx.translations();
    assert.equal(tr.system_social_history.length, 30);
    assert.equal(tr.system_social_history[0].product_id, id);
    assert.equal(tr.system_social_history[0].type, 'meta_social_broadcast');
    assert.equal(tr.system_social_history[0].instagram_media_id, 'ig1');
    assert.equal(tr.system_social_history[0].facebook_post_id, 'fb1');
    assert.equal(tr.system_social_history[0].image_url, 'https://teklimakan.com/card.jpg');
    assert.equal(tr.ug.name, 'ساقلىنىدىغان نام');
    assert.equal(tr.system_auto_push_paused, true);
    assert.deepEqual(tr.system_social_settings, {});
    const posted = id === 'PRD-226' ? tr : ctx.rows[0].translations;
    assert.equal(posted.last_social_posted_at, timestamp);
    assert.equal(posted.last_social_posted_date, ctx.meta.getIstanbulDateString(new Date(timestamp)));
    if (id !== 'PRD-226') {
      assert.equal(posted.custom, true);
      assert.equal(posted.ug.name, 'ئەسلى نام');
    }
    const status = await ctx.meta.getSocialDailyStatus();
    assert.equal(status.sentToday, true);
    assert.equal(status.record.timestamp, record.timestamp);
    assert.equal(status.recentLogs.length, 30);
  }
});

test('social status matches Istanbul dates across UTC midnight and ignores older history', async () => {
  const ctx = setup({ history: [{ timestamp: '2020-01-01T00:00:00Z' }] });
  assert.equal((await ctx.meta.getSocialDailyStatus()).sentToday, false);
  assert.equal(ctx.meta.getIstanbulDateString(new Date('2026-12-01T21:30:00Z')), '2026-12-02');
});

test('social rotation skips recent posts, today markers, default images and inactive products', async () => {
  const now = Date.now();
  const daysAgo = days => new Date(now - days * 86400000).toISOString();
  const candidates = [
    { ...product, id: 'recent', translations: { last_social_posted_at: daysAgo(2) } },
    { ...product, id: 'today', translations: { last_social_posted_date: setup().meta.getIstanbulDateString() } },
    { ...product, id: 'default', image: 'images/default_product.jpg' },
    { ...product, id: 'inactive', stock: 0 },
    { ...product, id: 'eligible', image: '', translations: { share_image_ug: 'data:image/jpeg;base64,/9j/', last_social_posted_at: daysAgo(31) } }
  ];
  assert.equal((await setup({ products: candidates }).meta.getNextSocialRotationalProduct()).id, 'eligible');
  assert.equal((await setup({ products: [candidates[0], { ...product, id: 'oldest', translations: { last_social_posted_at: daysAgo(10) } }] }).meta.getNextSocialRotationalProduct()).id, 'oldest');
  assert.equal(await setup({ products: [] }).meta.getNextSocialRotationalProduct(), null);
});

test('product-image serves share JPEG binary and preserves catalog fallbacks', async () => {
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  for (const [share, image, expected] of [
    [`data:image/jpeg;base64,${bytes.toString('base64')}`, null, bytes],
    [undefined, 'images/catalog.jpg', 'https://teklimakan.com/images/catalog.jpg'],
    ['https://cdn.example/card.jpg', 'images/catalog.jpg', 'https://cdn.example/card.jpg'],
    ['http://cdn.example/card.jpg', null, 'http://cdn.example/card.jpg'],
    ['/images/share.jpg', null, 'https://teklimakan.com/images/share.jpg']
  ]) {
    const module = { exports: {} };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'api/product-image.js'), 'utf8'), {
      module, Buffer, console,
      fetch: async url => {
        assert.match(url, /select=id,image,translations/);
        return { ok: true, json: async () => [{ image, translations: { share_image_ug: share } }] };
      }
    });
    const res = {
      headers: {}, setHeader(key, value) { this.headers[key] = value; },
      status(code) { this.statusCode = code; return this; },
      send(body) { this.body = body; }, redirect(code, url) { this.statusCode = code; this.url = url; }
    };
    await module.exports({ headers: {}, query: { id: 'PRD-123', variant: 'share-ug' } }, res);
    if (Buffer.isBuffer(expected)) {
      assert.equal(res.statusCode, 200);
      assert.deepEqual(res.body, expected);
      assert.equal(res.headers['Content-Type'], 'image/jpeg');
      assert.equal(res.headers['Content-Length'], bytes.length);
      assert.equal(res.headers['Cache-Control'], 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
    } else {
      assert.equal(res.statusCode, 302);
      assert.equal(res.url, expected);
    }
  }
});

test('branded card fits portrait and landscape images and exports a separate JPEG', async () => {
  const source = fs.readFileSync(path.join(root, 'js/admin.js'), 'utf8');
  const helper = source.slice(source.indexOf('    async function generateBrandedShareCardDataUrl('), source.indexOf('    // تاۋار جەدۋىلىنى ساقلاش'));
  for (const [width, height] of [[400, 800], [1600, 400]]) {
    const calls = [];
    const ctx = new Proxy({}, { get: (target, key) => target[key] || ((...args) => calls.push([key, ...args])) });
    const canvas = { getContext: () => ctx, toDataURL: (...args) => { calls.push(['export', ...args]); return 'data:image/jpeg;base64,test'; } };
    const sandbox = {
      document: { createElement: () => canvas }, setTimeout, clearTimeout,
      Image: class {
        constructor() { this.naturalWidth = width; this.naturalHeight = height; }
        set src(value) { this.source = value; this.onload(); }
      }
    };
    vm.runInNewContext(`${helper}; this.generate = generateBrandedShareCardDataUrl;`, sandbox);
    assert.equal(await sandbox.generate('data:image/png;base64,original'), 'data:image/jpeg;base64,test');
    assert.equal(canvas.width, 1080);
    assert.equal(canvas.height, 1080);
    const [, , x, y, w, h] = calls.find(call => call[0] === 'drawImage');
    assert.ok(w <= 1080 && h <= 1080 * 0.88);
    assert.equal(w / h, width / height);
    assert.equal(x, (1080 - w) / 2);
    assert.equal(y, (1080 * 0.88 - h) / 2);
    assert.deepEqual(calls.find(call => call[0] === 'fillText'), ['fillText', 'teklimakan.com', 540, 972]);
    assert.equal(ctx.direction, 'ltr');
    assert.deepEqual(calls.at(-1), ['export', 'image/jpeg', 0.85]);
  }
});

test('social preview falls back from static card to share endpoint to catalog image', () => {
  const source = fs.readFileSync(path.join(root, 'js/admin-social.js'), 'utf8');
  const helper = source.slice(source.indexOf('  function updateSocialPreview()'), source.indexOf('  // 11.'));
  const preview = {};
  vm.runInNewContext(`${helper}; updateSocialPreview();`, {
    allProducts: [{ ...product, id: 'prd-123' }],
    document: { getElementById: id => id === 'socialProductSelect' ? { value: 'prd-123' } : id === 'socialPreviewImage' ? preview : null }
  });
  assert.equal(preview.src, 'https://teklimakan.com/images/products/PRD-123-share-ug.jpg');
  preview.onerror();
  assert.equal(preview.src, '/api/product-image?id=prd-123&variant=share-ug');
  preview.onerror();
  assert.equal(preview.src, product.image);
  assert.equal(preview.onerror, null);
});

test('social_only GET runs social dry-run without status payload, FCM or WhatsApp', async () => {
  const ctx = setup();
  const res = await ctx.request('GET', undefined, '/api/daily-broadcast?action=social_only&dryRun=1');
  assert.equal(res.statusCode, 200);
  assert.equal(res.data.success, true);
  assert.equal(res.data.dryRun, true);
  assert.equal(res.data.product.id, product.id);
  assert.match(res.data.caption, /₺1,200/);
  assert.equal(res.data.settings, undefined);
  assert.equal(res.data.connectionTest, undefined);
  assert.equal(res.data.shareUrl, undefined);
  assert.deepEqual(ctx.pushCalls, []);
  assert.ok(ctx.calls.every(call => !call.method));
  assert.equal(ctx.writes.length, 0);
});

test('social channel and exact social-broadcast path still return GET status', async () => {
  for (const url of ['/api/daily-broadcast?channel=social', '/api/social-broadcast']) {
    const ctx = setup();
    const res = await ctx.request('GET', undefined, url);
    assert.equal(res.statusCode, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.settings.postTime, '19:30');
    assert.equal(res.data.connectionTest, null);
    assert.equal(res.data.dryRun, undefined);
    assert.deepEqual(ctx.pushCalls, []);
  }
});

test('push_only ignores unrelated social query text and runs only FCM', async () => {
  const ctx = setup();
  const res = await ctx.request('GET', undefined, '/api/daily-broadcast?action=push_only&dryRun=1&note=social');
  assert.equal(res.statusCode, 200);
  assert.equal(res.data.success, true);
  assert.equal(res.data.dryRun, true);
  assert.deepEqual(ctx.pushCalls, [true]);
  assert.equal(ctx.calls.length, 0);
  assert.equal(ctx.writes.length, 0);
});

test('Vercel has exactly the separate daily social and push crons', () => {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  assert.deepEqual(config.crons, [
    { path: '/api/daily-broadcast?action=social_only', schedule: '30 16 * * *' },
    { path: '/api/daily-broadcast?action=push_only', schedule: '30 14 * * *' }
  ]);
});

test('Istanbul weekday handles UTC midnight boundaries and every weekday', () => {
  const { meta } = setup();
  assert.equal(meta.getIstanbulDayOfWeek(new Date('2026-11-29T20:59:59Z')), '0');
  assert.equal(meta.getIstanbulDayOfWeek(new Date('2026-11-29T21:00:00Z')), '1');
  assert.equal(meta.getIstanbulDayOfWeek(new Date('2026-12-05T21:00:00Z')), '0');
  for (let day = 0; day < 7; day++) {
    assert.equal(meta.getIstanbulDayOfWeek(new Date(Date.UTC(2026, 10, 29 + day, 12))), String(day));
  }
});

test('caption retains formatted original price for a 1200 to 850 discount', () => {
  const { meta } = setup();
  assert.match(meta.generateSocialCaption(product), /₺850 \(ئەسلى باھاسى: ₺1,200\)/);
  assert.doesNotMatch(meta.generateSocialCaption({ ...product, old_price: 800 }), /ئەسلى باھاسى/);
});

function assertContactFree(caption) {
  assert.doesNotMatch(caption, /https?:\/\/|www\.|whats\s*app/i);
  assert.doesNotMatch(caption, /(?:[\p{L}\p{N}_-]+\.)+[a-z]{2,}|\.(?:com|net|org|online|tr)\b/iu);
  assert.doesNotMatch(caption, /\+?\p{Nd}(?:[\s().-]*\p{Nd}){6,}/u);
  assert.doesNotMatch(caption, /<[^>]*>/);
}

test('default social caption has the requested Uyghur copy without links or contacts', () => {
  const caption = setup().meta.generateSocialCaption(product);
  assert.equal(caption, [
    '✨ بۈگۈنكى ئېسىل تاللانما: سىناق تاۋار',
    '🏷️ ماركىسى: تەكلىماكان شىپا',
    '💰 باھاسى: ₺850 (ئەسلى باھاسى: ₺1,200)',
    '',
    '🌿 ئالاھىدىلىكى:',
    'ساپ، ئەسلى تەبىئىي مىللىي مەھسۇلات.',
    '',
    '🛒 زاكاز قىلىش ئۈچۈن بىيو (Bio) دىكى ئۇلانمىدىن كىرىڭ ياكى ئۇچۇر (DM) يېزىڭ.',
    '',
    '🚚 تۈركىيە بويىچە تېز ھەم ئىشەنچلىك يەتكۈزۈش كاپالىتى بار!',
    '',
    '#تەكلىماكان #ئۇيغۇر_تېبابىتى #مىللىي_مەھسۇلات #تەبىئىي_شىپا #teklimakan #uyghurfood #istanbul'
  ].join('\n'));
  assertContactFree(caption);
});

test('every dynamic caption field strips embedded links, domains and phone contacts', () => {
  const { meta } = setup();
  const contacts = [
    'https://teklimakan.com/p/prd-100', 'http://example.net/product',
    'www.example.com', 'teklimakan.online', 'teklimakan.com',
    'shop.example.org/order', 'example.tr', 'example.com.tr', 'EXAMPLE.COM',
    'https://wa.me/905550716031', 'ftp://example.net/catalog',
    '0555 160 9999', '+90 555 071 6031', '05551609999', '+905550716031',
    '0555/160/9999', '+90/555/160/9999', '555-160-9999', '555-1600',
    'مثال.إختبار', 'teklimakan.com/p/123',
    '+90 (555) 071-6031', '0555.160.9999', 'WhatsApp: 0555 160 9999',
    '٠٥٥٥ ١٦٠ ٩٩٩٩', 'www&#46;example&#46;com',
    '&lt;b&gt;https://teklimakan.com/p/prd-100&lt;/b&gt;',
    'WhatsApp: &#43;90 555 071 6031', 'WhatsApp: 5551600',
    'www.teklimakan.online/p/1', 't.me/teklimakan', 'wa.me/905551609999',
    'shop.tr', 'bit.ly/x', '0090 555 160 9999'
  ];
  for (const field of ['name', 'brand', 'description']) {
    for (const translated of [false, true]) {
      for (const contact of contacts) {
        const fields = { [field]: `<b>ساپ</b>  ${contact}\n  <em>مەھسۇلات</em>` };
        const input = translated
          ? { ...product, [field]: 'ئىشلىتىلمەيدىغان تېكىست', translations: { ug: fields } }
          : { ...product, ...fields };
        const caption = meta.generateSocialCaption(input);
        assertContactFree(caption);
        assert.ok(caption.includes('ساپ مەھسۇلات'), `${field}: ${contact}`);
        assert.doesNotMatch(caption, /ئىشلىتىلمەيدىغان تېكىست/);
      }
    }
  }
});

test('caption sanitizes before truncation and supplies fallbacks for emptied fields', () => {
  const { meta } = setup();
  const unsafe = 'https://teklimakan.com/p/prd-100 WhatsApp 0555 160 9999';
  const empty = meta.generateSocialCaption({ ...product, name: unsafe, brand: unsafe, description: unsafe });
  assertContactFree(empty);
  assert.match(empty, /تاللانما: تەبىئىي مەھسۇلات/);
  assert.match(empty, /ماركىسى: تەكلىماكان شىپا/);
  assert.match(empty, /ساپ، ئەسلى تەبىئىي مىللىي مەھسۇلات\./);
  const long = meta.generateSocialCaption({ ...product, description: `${unsafe} ${'ساپ '.repeat(100)} ${unsafe}` });
  assertContactFree(long);
  const description = long.split('🌿 ئالاھىدىلىكى:\n')[1].split('\n')[0];
  assert.ok(description.length <= 300);
  assert.equal(description, description.trim());
});

test('publication dry-run uses sanitized default captions and preserves custom captions', async () => {
  const ctx = setup();
  const unsafeProduct = { ...product, name: 'ساپ https://teklimakan.com/p/prd-100 +90 555 071 6031' };
  const result = await ctx.meta.publishToSocialChannels({ product: unsafeProduct, dryRun: true, force: true });
  assert.equal(result.caption, ctx.meta.generateSocialCaption(unsafeProduct));
  assertContactFree(result.caption);
  const customCaption = 'ساپ مەھسۇلات\nئۇچۇر يېزىڭ.';
  const custom = await ctx.meta.publishToSocialChannels({ product, customCaption, dryRun: true, force: true });
  assert.equal(custom.caption, customCaption);
  assertContactFree(ctx.meta.generateSocialCaption(unsafeProduct));
  assert.equal(ctx.writes.length, 0);
});

test('sanitizer preserves decimals, weights, counts and sentence periods', () => {
  const { sanitizeSocialText } = setup().meta;
  for (const text of ['1.5 2.5 3.5 4.5', '1.5 كىلوگرام', '500 گرام', '1250000',
    '1.25 كىلوگرام', 'ساپ. مەھسۇلات', '500 گرام 1250000',
    'ساپ.مەھسۇلات', '500 / 1000', '1.250.000', '١.٢٥٠.٠٠٠', '۱.۲۵۰.۰۰۰']) {
    assert.equal(sanitizeSocialText(text), text);
  }
  assert.equal(sanitizeSocialText('1.5 0555/160/9999 2.5'), '1.5 2.5');
});

test('sanitizer distinguishes punctuation and quantities from explicit contacts', () => {
  const { sanitizeSocialText } = setup().meta;
  for (const contact of ['teklimakan.com', 'example.photography', 'تەكلىماكان.com', 'www.teklimakan.online/p/1',
    't.me/teklimakan', 'wa.me/905551609999', 'مثال.إختبار',
    'example.xn--kgbechtv', 'example.com:8080/path?query#hash',
    '0555 160 9999', '0555/160/9999', '0555.160.9999', '+90 555 071 6031',
    '05551609999', '555-160-9999', '0090 555 160 9999',
    'WhatsApp: 5551600', 'ۋاتساپ: 5551600', 'تېلېفون: 5551600',
    'tel: 5551600', 'phone: 5551600', 'WhatsApp: 1.250.000',
    '0500 / 1000', '+500 / 1000', '55555 / 16000']) {
    assert.equal(sanitizeSocialText(contact), '', contact);
    assert.equal(sanitizeSocialText(`ساپ ${contact} مەھسۇلات`), 'ساپ مەھسۇلات', contact);
  }
  for (const text of ['ساپ.مەھسۇلات', '500 / 1000', '1.250.000']) {
    assert.equal(sanitizeSocialText(text), text);
    assert.equal(sanitizeSocialText(`ساپ ${text} مەھسۇلات`), `ساپ ${text} مەھسۇلات`);
  }
});

test('sanitizer removes colon-attached URLs and accented Latin domains', () => {
  const { sanitizeSocialText } = setup().meta;
  for (const contact of ['ئۇلانما:https://teklimakan.com/p/1', 'ئۇلانما:teklimakan.com',
    'ئۇلانما：www.teklimakan.com/p/1', 'ئۇلانما：www.teklimakan.com',
    'ئۇلانما：https://teklimakan.com/p/1', 'ئۇلانما：teklimakan.com',
    'ئۇلانما:www.teklimakan.com', 'café.com', 'ئۇلانما:café.com', 'münchen.de']) {
    assert.equal(sanitizeSocialText(contact), '', contact);
    assert.equal(sanitizeSocialText(`ساپ ${contact} مەھسۇلات`), 'ساپ مەھسۇلات', contact);
  }
  assert.equal(sanitizeSocialText('ساپ.مەھسۇلات'), 'ساپ.مەھسۇلات');
});

test('sanitizer preserves price ranges, dates and short quantities while removing dotted phones', () => {
  const { sanitizeSocialText } = setup().meta;
  for (const text of ['1250 - 1500', '12500 - 1500', '2026/12/02', '02/12/2026',
    '2026-12-02', '02-12-2026', '2026/1/2', '2/1/2026',
    '1.5', '12.50', '1234.50', '1.250.000', '25.000', '500.000']) {
    assert.equal(sanitizeSocialText(text), text);
    assert.equal(sanitizeSocialText(`ساپ ${text} مەھسۇلات`), `ساپ ${text} مەھسۇلات`);
  }
  for (const phone of ['555.160.999', '055516099.99', '+1250 - 1500',
    '0250 - 1500', '125000 - 150000']) {
    assert.equal(sanitizeSocialText(phone), '', phone);
    assert.equal(sanitizeSocialText(`ساپ ${phone} مەھسۇلات`), 'ساپ مەھسۇلات', phone);
  }
  assert.equal(sanitizeSocialText('0555/160/9999 2026/12/02 0555/160/9999'), '2026/12/02');
});

test('sanitizer collapses long whitespace before contact matching', () => {
  const { sanitizeSocialText } = setup().meta;
  sanitizeSocialText('phone !');
  const text = 'phone' + ' '.repeat(40000) + '!';
  const start = performance.now();
  const sanitized = sanitizeSocialText(text);
  const elapsed = performance.now() - start;
  assert.equal(sanitized, 'phone !');
  assert.ok(elapsed < 50, `40000 spaces took ${elapsed.toFixed(2)}ms`);
});

test('sanitizer scans long words and malformed tokens in linear time', () => {
  const { sanitizeSocialText } = setup().meta;
  sanitizeSocialText('ساپ');
  for (const size of [20000, 50000]) {
    const text = 'a'.repeat(size);
    const start = performance.now();
    const sanitized = sanitizeSocialText(text);
    const elapsed = performance.now() - start;
    assert.equal(sanitized, text);
    assert.ok(elapsed < 200, `${size} letters took ${elapsed.toFixed(2)}ms`);
  }
  for (const text of ['<'.repeat(20000), '1'.repeat(20000), 'a.'.repeat(10000)]) {
    const start = performance.now();
    sanitizeSocialText(text);
    assert.ok(performance.now() - start < 200);
  }
});

test('admin preview default and selected title and caption contain no contacts', () => {
  const source = fs.readFileSync(path.join(root, 'js/admin-social.js'), 'utf8');
  const helper = source.slice(source.indexOf('  function sanitizeSocialText('), source.indexOf('  // 11.'));
  // The browser cannot import the server module; keep both implementations identical.
  const server = fs.readFileSync(path.join(root, 'lib/meta-service.js'), 'utf8');
  assert.equal(helper.slice(0, helper.indexOf('  function updateSocialPreview()')).replace(/^  /gm, ''),
    server.slice(server.indexOf('function sanitizeSocialText('), server.indexOf('function generateSocialCaption(')));
  const select = { value: '' };
  const caption = { textContent: '' };
  const title = { textContent: '' };
  const sandbox = {
    allProducts: [product],
    document: { getElementById: id => id === 'socialProductSelect' ? select : id === 'socialPreviewCaption' ? caption : id === 'socialPreviewTitle' ? title : null }
  };
  vm.runInNewContext(`${helper}; updateSocialPreview();`, sandbox);
  assert.equal(caption.textContent, 'سۈرەت، باھا ۋە تونۇشتۇرۇش تېكىستى (ئۇلانمىسىز) Meta گە دەل ۋاقتىدا چىقىرىلىدۇ.');
  assertContactFree(caption.textContent);
  assert.equal(title.textContent, 'بۈگۈنكى تاللانغان تاۋار ئاپتوماتىك قاچىلىنىدۇ');
  select.value = product.id;
  vm.runInNewContext('updateSocialPreview();', sandbox);
  assert.equal(caption.textContent, '💰 باھاسى: ₺850\n🛒 زاكاز ئۈچۈن بىيو (Bio) دىن كىرىڭ ياكى ئۇچۇر (DM) يېزىڭ.\n#تەكلىماكان #ئۇيغۇر_تېبابىتى');
  assertContactFree(caption.textContent);
  assert.equal(title.textContent, `✨ ${product.name}`);
  for (const contact of ['https://teklimakan.com/p/123', 'teklimakan.com/p/123',
    'مثال.إختبار', '0555/160/9999', '+90/555/160/9999', 'WhatsApp: 0555 160 9999',
    'www&#46;example&#46;com', 'WhatsApp: 5551600']) {
    sandbox.allProducts = [{ ...product, name: `ساپ ${contact} مەھسۇلات` }];
    vm.runInNewContext('updateSocialPreview();', sandbox);
    assert.equal(title.textContent, '✨ ساپ مەھسۇلات', contact);
  }
  sandbox.allProducts = [{ ...product, name: 'WhatsApp 05551609999' }];
  vm.runInNewContext('updateSocialPreview();', sandbox);
  assert.equal(title.textContent, '✨ تەبىئىي مەھسۇلات');
  sandbox.allProducts = [{ ...product, name: '1.5 كىلوگرام' }];
  vm.runInNewContext('updateSocialPreview();', sandbox);
  assert.equal(title.textContent, '✨ 1.5 كىلوگرام');
  for (const text of ['ساپ.مەھسۇلات', '500 / 1000', '1.250.000']) {
    sandbox.allProducts = [{ ...product, name: text }];
    vm.runInNewContext('updateSocialPreview();', sandbox);
    assert.equal(title.textContent, `✨ ${text}`);
  }
});

test('GET loads persisted schedule without trusting secret fields from Supabase', async () => {
  const ctx = setup({ stored: { postTime: '20:00', postDays: ['2', '4'], autoPostPaused: true, updatedAt: '2026-12-01T00:00:00Z', accessToken: 'untrusted-secret', pageId: 'untrusted-id' } });
  const res = await ctx.request('GET');
  assert.equal(res.statusCode, 200);
  assert.equal(res.data.settings.postTime, '20:00');
  assert.deepEqual(Array.from(res.data.settings.postDays), ['2', '4']);
  assert.equal(res.data.settings.autoPostPaused, true);
  assert.equal(res.data.settings.pageId, 'test-page');
  assert.equal(ctx.meta.getMetaCredentials().accessToken, 'env-secret-token');
  assert.equal(res.data.settings.hasToken, true);
  assert.equal(res.data.settings.updatedAt, '2026-12-01T00:00:00Z');
  assert.equal(ctx.writes.length, 0);
});

test('toggle_pause persists both states and preserves neighboring translations', async () => {
  const ctx = setup({ stored: { postTime: '12:00', postDays: ['1'] } });
  for (const paused of [true, false]) {
    const res = await ctx.request('POST', { action: 'toggle_pause', paused });
    assert.equal(res.statusCode, 200);
    assert.equal(res.data.success, true);
    assert.equal(ctx.translations().system_social_settings.autoPostPaused, paused);
  }
  assert.equal(ctx.translations().ug.name, 'ساقلىنىدىغان نام');
  assert.equal(ctx.translations().system_auto_push_paused, true);
  assert.equal(ctx.translations().system_social_settings.postTime, '12:00');
  assert.equal(ctx.writes.length, 0);
});

test('schedule-only save_settings succeeds on read-only filesystem and survives reload', async () => {
  const ctx = setup();
  const res = await ctx.request('POST', { action: 'save_settings', postTime: '23:59', postDays: ['1', '3', '1'], autoPostPaused: true });
  assert.equal(res.statusCode, 200);
  assert.equal(res.data.success, true);
  assert.deepEqual(ctx.translations().system_social_settings.postDays, ['1', '3']);
  assert.ok(ctx.translations().system_social_settings.updatedAt);
  assert.deepEqual(Object.keys(ctx.translations().system_social_settings).sort(), ['autoPostPaused', 'postDays', 'postTime', 'updatedAt']);
  assert.equal(ctx.writes.length, 0);
  const fresh = setup({ stored: ctx.translations().system_social_settings });
  const reloaded = await fresh.request('GET');
  assert.equal(reloaded.data.settings.postTime, '23:59');
  assert.equal(reloaded.data.settings.autoPostPaused, true);
  assert.equal(JSON.stringify(ctx.calls).includes('secret-token'), false);
});

test('invalid times, days and pause values are rejected before any writes', async () => {
  for (const patch of [{ postTime: '24:00' }, { postTime: '7:30' }, { postTime: '19:60' }, { postTime: '19:30\n' }, { postDays: ['1\n'] }, { postDays: ['7'] }, { postDays: [1] }, { postDays: '1' }, { postDays: null }, { autoPostPaused: 'false' }]) {
    const ctx = setup();
    const res = await ctx.request('POST', { action: 'save_settings', ...patch });
    assert.equal(res.statusCode, 400);
    assert.equal(res.data.success, false);
    assert.equal(ctx.calls.length, 0);
    assert.equal(ctx.writes.length, 0);
  }
});

test('empty day selection is preserved and automatic publication skips', async () => {
  const ctx = setup();
  assert.equal((await ctx.request('POST', { action: 'save_settings', postDays: [] })).data.success, true);
  const result = await ctx.meta.publishToSocialChannels({ product, dryRun: true });
  assert.equal(result.skipped, true);
  assert.equal(result.dryRun, undefined);
});

test('read-only token save reports Vercel environment instructions with no tmp fallback', async () => {
  const ctx = setup();
  const res = await ctx.request('POST', { action: 'save_settings', accessToken: 'new-secret', postTime: '20:00' });
  assert.equal(res.statusCode, 500);
  assert.equal(res.data.success, false);
  assert.match(res.data.error, /Vercel.*Environment Variables.*META_PAGE_ACCESS_TOKEN/);
  assert.equal(ctx.writes.length, 1);
  assert.equal(ctx.writes[0].file, path.join(root, 'secrets', 'meta-credentials.json'));
  assert.equal(ctx.calls.length, 0);
});

test('local token save stays in secrets and never enters Supabase', async () => {
  const ctx = setup({ readOnly: false });
  const res = await ctx.request('POST', { action: 'save_settings', accessToken: 'new-secret', postDays: ['0'] });
  assert.equal(res.data.success, true);
  assert.equal(JSON.parse(ctx.writes[0].body).accessToken, 'new-secret');
  assert.equal(JSON.stringify(ctx.calls).includes('new-secret'), false);
});

test('Supabase failures and missing settings product never report a successful save', async () => {
  for (const options of [{ failRead: true }, { failPatch: true }, { missing: true }]) {
    for (const body of [{ action: 'toggle_pause', paused: true }, { action: 'save_settings', postTime: '20:00' }]) {
      const ctx = setup(options);
      const res = await ctx.request('POST', body);
      assert.equal(res.statusCode, 500);
      assert.equal(res.data.success, false);
    }
  }
});

test('publish_now dryRun previews while paused without Meta calls or Supabase writes', async () => {
  const ctx = setup({ stored: { autoPostPaused: true, postDays: [] } });
  const res = await ctx.request('POST', { action: 'publish_now', product, dryRun: true });
  assert.equal(res.statusCode, 200);
  assert.equal(res.data.success, true);
  assert.equal(res.data.dryRun, true);
  assert.match(res.data.caption, /₺1,200/);
  assert.ok(ctx.calls.every(call => !call.method));
  assert.equal(ctx.writes.length, 0);
});

test('automatic publish uses durable pause state', async () => {
  const ctx = setup({ stored: { autoPostPaused: true } });
  const result = await ctx.meta.publishToSocialChannels({ product, dryRun: true });
  assert.equal(result.paused, true);
  assert.ok(ctx.calls.every(call => !call.method));
});

test('admin schedule renders days and hour, collects checked days, and summarizes all/none/subsets', async () => {
  const html = fs.readFileSync(path.join(root, 'seidiye.html'), 'utf8');
  const fieldset = html.match(/<fieldset id="socialScheduleDays"[\s\S]*?<\/fieldset>/)[0];
  assert.match(fieldset, /dir="rtl"/);
  assert.match(fieldset, /font: inherit/);
  const names = ['دۈشەنبە', 'سەيشەنبە', 'چارشەنبە', 'پەيشەنبە', 'جۈمە', 'شەنبە', 'يەكشەنبە'];
  const days = ['1', '2', '3', '4', '5', '6', '0'];
  const checkboxes = days.map((day, i) => {
    assert.ok(fieldset.includes(`data-day="${day}" checked> ${names[i]}`));
    return { dataset: { day }, checked: true };
  });
  const elements = {
    socialScheduleTime: { value: '', options: [{ value: '19:30' }], add(option) { this.options.push(option); } },
    socialMasterText: { textContent: '' },
    btnSaveSocialSchedule: { disabled: false, innerHTML: '' }
  };
  const settings = { postTime: '23:45', postDays: ['2', '5'], autoPostPaused: false };
  let sent;
  const window = {};
  const document = {
    addEventListener() {},
    getElementById: id => elements[id] || null,
    querySelectorAll: selector => selector.endsWith(':checked') ? checkboxes.filter(input => input.checked) : checkboxes
  };
  // Expose only in this VM; production code and its public interface stay unchanged.
  const source = fs.readFileSync(path.join(root, 'js/admin-social.js'), 'utf8')
    .replace('window.loadSocialStatus = loadSocialStatus;', 'window.loadSocialStatus = loadSocialStatus; window.saveSchedule = handleSaveSchedule;');
  vm.runInNewContext(source, {
    document, window, console, Option: function (text, value) { this.text = text; this.value = value; },
    alert(message) { assert.fail(message); },
    fetch: async (url, options) => {
      if (options) {
        sent = JSON.parse(options.body);
        settings.postDays = sent.postDays;
        settings.postTime = sent.postTime;
      }
      return { ok: true, json: async () => options ? { success: true } : { settings, recentLogs: [] } };
    }
  });
  await window.loadSocialStatus();
  assert.equal(elements.socialScheduleTime.value, '23:45');
  assert.deepEqual(checkboxes.filter(input => input.checked).map(input => input.dataset.day), ['2', '5']);
  assert.match(elements.socialMasterText.textContent, /سەيشەنبە، جۈمە.*23:45/);
  checkboxes.forEach(input => { input.checked = ['1', '0'].includes(input.dataset.day); });
  elements.socialScheduleTime.value = '20:00';
  await window.saveSchedule();
  assert.deepEqual(sent, { action: 'save_settings', postTime: '20:00', postDays: ['1', '0'] });
  assert.equal(elements.btnSaveSocialSchedule.disabled, false);
  assert.match(elements.socialMasterText.textContent, /دۈشەنبە، يەكشەنبە.*20:00/);
  settings.postDays = days;
  await window.loadSocialStatus();
  assert.match(elements.socialMasterText.textContent, /ھەر كۈنى/);
  settings.postDays = [];
  settings.autoPostPaused = true;
  await window.loadSocialStatus();
  assert.ok(checkboxes.every(input => !input.checked));
  assert.match(elements.socialMasterText.textContent, /توختىتىلدى.*ھېچقانداق كۈن تاللانمىغان.*20:00/);
});
