const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

test('translation merge protects saved social captions from stale or empty local data', () => {
  const { mergeProductTranslations } = require('../js/supabase.js');
  const remote = { ug: { name: 'ئەسلى' }, custom_social_caption_ug: 'ساقلانغان تېكىست', share_image_ug: 'card.jpg' };
  for (const local of [{}, { custom_social_caption_ug: '' }, { custom_social_caption_ug: '  ' }, { custom_social_caption_ug: null }, { custom_social_caption_ug: 123 }]) {
    assert.equal(mergeProductTranslations(remote, local).custom_social_caption_ug, remote.custom_social_caption_ug);
  }
  assert.equal(mergeProductTranslations(remote, { custom_social_caption_ug: 'كونا تېكىست' }).custom_social_caption_ug, remote.custom_social_caption_ug);
  for (const value of ['', null, undefined]) {
    assert.equal(mergeProductTranslations({ custom_social_caption_ug: value }, { custom_social_caption_ug: 'كونا تېكىست' }).custom_social_caption_ug, value);
  }
  assert.equal(remote.custom_social_caption_ug, 'ساقلانغان تېكىست');
  assert.equal(Object.hasOwn(mergeProductTranslations({}, { custom_social_caption_ug: 'stale' }), 'custom_social_caption_ug'), false);
});

function cloud(remote = {}, options = {}) {
  const calls = [];
  const warnings = [];
  const sb = {
    from(table) {
      calls.push({ table });
      return {
        select(columns) {
          assert.equal(columns, 'translations');
          return { eq(key, id) {
            assert.equal(key, 'id');
            assert.equal(id, 'p1');
            return { async maybeSingle() {
              if (options.readThrows) throw new Error('read failed');
              return { data: options.missing ? null : { translations: remote }, error: options.readError || null };
            } };
          } };
        },
        update(payload) {
          calls.push({ payload: plain(payload) });
          return { eq(key, id) {
            calls.push({ key, id });
            return { async select(columns) {
              assert.equal(columns, 'id');
              if (options.writeThrows) throw new Error('write failed');
              return {
                data: Object.hasOwn(options, 'updateData') ? options.updateData : [{ id }],
                error: options.writeError || null
              };
            } };
          } };
        },
        async upsert(row) { calls.push({ row: plain(row) }); return { error: options.writeError }; }
      };
    }
  };
  const window = options.noClient ? {} : { supabase: { createClient: () => sb } };
  const module = { exports: {} };
  vm.runInNewContext(read('js/supabase.js'), { window, module, console: { warn(...args) { warnings.push(args); } } });
  assert.equal(module.exports.TeklimakanSupabase, window.TeklimakanSupabase);
  return { api: window.TeklimakanSupabase, calls, warnings };
}

test('patchProductFields writes only valid scalar fields and invalidates cache', async () => {
  const { api, calls } = cloud();
  api._productsCache = ['cached'];
  api._productsCacheTime = 123;
  assert.equal(await api.patchProductFields('p1', {
    stock: -3.2, sales: '8.9', featured: 1, approval_status: 'approved',
    name: 'stale', translations: { tr: {} }, description: 'stale', system_auto_push_paused: false
  }), true);
  assert.deepEqual(calls, [
    { table: 'products' },
    { payload: { stock: 0, sales: 8, featured: true, approval_status: 'approved' } },
    { key: 'id', id: 'p1' }
  ]);
  assert.equal(api._productsCache, null);
  assert.equal(api._productsCacheTime, 0);
  assert.equal(await api.patchProductFields('p1', { stock: '4.8', sales: -1, featured: false }), true);
  assert.deepEqual(calls[4].payload, { stock: 4, sales: 0, featured: false });
});

test('patchProductFields rejects empty/invalid input without network writes', async () => {
  const { api, calls } = cloud();
  for (const fields of [undefined, null, false, 'stock', [], {}, { name: 'x' },
    { stock: NaN, sales: Infinity, featured: {}, approval_status: ' ' },
    { stock: {}, sales: [], featured: null, approval_status: 2 },
    { stock: undefined, sales: null, featured: undefined }]) {
    assert.equal(await api.patchProductFields('p1', fields), false);
  }
  assert.equal(await api.patchProductFields('', { stock: 1 }), false);
  assert.deepEqual(calls, []);
  assert.equal(await cloud({}, { noClient: true }).api.patchProductFields('p1', { stock: 1 }), false);
});

test('patchProductFields handles returned and thrown errors without invalidating cache', async () => {
  for (const options of [{ writeError: { message: 'failed' } }, { writeThrows: true }]) {
    const { api } = cloud({}, options);
    api._productsCache = 'cached';
    assert.equal(await api.patchProductFields('p1', { stock: 1 }), false);
    assert.equal(api._productsCache, 'cached');
  }
});

test('patchProductFields rejects zero-row updates without invalidating cache', async () => {
  for (const updateData of [[], null]) {
    const { api, warnings } = cloud({}, { updateData });
    const cached = ['cached'];
    api._productsCache = cached;
    api._productsCacheTime = 123;
    let invalidations = 0;
    api.invalidateProductsCache = () => { invalidations++; };
    assert.equal(await api.patchProductFields('p1', { stock: 1 }), false);
    assert.equal(invalidations, 0);
    assert.equal(api._productsCache, cached);
    assert.equal(api._productsCacheTime, 123);
    assert.deepEqual(warnings, [['Supabase patchProductFields: no matching product row', 'p1']]);
  }
});

test('upsertProduct preserves remote translations and server metadata against omissions and stale values', async () => {
  const remote = {
    tr: { name: 'remote tr' }, en: { name: 'remote en' },
    share_image_tr: 'remote-tr.webp', share_image_ug: 'remote-ug.webp',
    custom_social_caption_ug: 'يېڭى ساقلانغان تېكىست',
    system_social_settings: { enabled: true }, system_social_history: ['posted'],
    system_auto_push_paused: true, system_future_key: { value: 1 },
    last_social_posted_date: '2026-12-06', last_push_at: 'today',
    ug: { name: 'old', description: 'keep', extra: 'keep' }, custom: 'remote'
  };
  for (const local of [undefined, {}, Object.fromEntries(Object.keys(remote).map(key => [key, null])),
    { ...Object.fromEntries(Object.keys(remote).map(key => [key, 'stale'])), share_image_ug: '', ug: { name: 'edited' } }]) {
    const { api, calls } = cloud(remote);
    assert.equal(await api.upsertProduct({ id: 'p1', stock: 'invalid', translations: local }), true);
    const row = calls.find(call => call.row).row;
    for (const key of Object.keys(remote).filter(key => key !== 'ug' && key !== 'custom')) {
      assert.deepEqual(row.translations[key], remote[key], key);
    }
    assert.deepEqual(row.translations.ug, { ...remote.ug, ...((local && local.ug) || {}) });
    assert.equal(row.stock, 0);
    assert.equal(api._productsCache, null);
  }
  const { api, calls } = cloud(remote);
  await api.upsertProduct({ id: 'p1', stock: -4, translations: { share_image_ug: 'new.webp', ug: { name: 'edited' } } });
  const row = calls.find(call => call.row).row;
  assert.equal(row.translations.share_image_ug, 'new.webp');
  assert.deepEqual(row.translations.ug, { ...remote.ug, name: 'edited' });
  assert.equal(row.stock, 0);
});

test('upsertProduct aborts returned and thrown translation read errors without writes', async () => {
  for (const options of [{ readThrows: true }, { readError: { message: 'failed' } }]) {
    const { api, calls } = cloud({ tr: 'unavailable' }, options);
    api._productsCache = 'cached';
    api._productsCacheTime = 123;
    assert.equal(await api.upsertProduct({ id: 'p1', stock: '3', translations: { ug: { name: 'new' } } }), false);
    assert.deepEqual(calls, [{ table: 'products' }]);
    assert.equal(api._productsCache, 'cached');
    assert.equal(api._productsCacheTime, 123);
  }
});

test('upsertProduct creates a product after a confirmed missing remote row', async () => {
  const { api, calls } = cloud({}, { missing: true });
  assert.equal(await api.upsertProduct({ id: 'p1', stock: '3', translations: { ug: { name: 'new' } } }), true);
  const rows = calls.filter(call => call.row);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].row.stock, 3);
  assert.deepEqual(rows[0].row.translations.ug, { name: 'new' });
  assert.equal(rows[0].row.translations.tr, undefined);
});

test('productPatchPayload ignores inherited properties', () => {
  const { productPatchPayload } = require('../js/supabase.js');
  const inherited = { stock: 8, sales: 9, featured: true, approval_status: 'approved' };
  assert.deepEqual(productPatchPayload(Object.create(inherited)), {});
  const fields = Object.assign(Object.create(inherited), { stock: 2, featured: false });
  assert.deepEqual(productPatchPayload(fields), { stock: 2, featured: false });
  const getters = Object.create(Object.fromEntries(Object.keys(inherited).map(key => [key, undefined])));
  for (const key of Object.keys(inherited)) {
    Object.defineProperty(Object.getPrototypeOf(getters), key, { get() { throw new Error('inherited property read'); } });
  }
  assert.deepEqual(productPatchPayload(getters), {});
});

test('mergeProductTranslations safely handles non-object inputs and ug values', () => {
  const { mergeProductTranslations } = require('../js/supabase.js');
  const invalid = [undefined, null, [], ['invalid'], 'invalid', 42, true, Symbol('invalid'), 1n];
  for (const value of invalid) {
    assert.deepEqual(mergeProductTranslations(value, value), { ug: {} });
    assert.deepEqual(mergeProductTranslations(value, { ug: { name: 'local' } }), { ug: { name: 'local' } });
    assert.deepEqual(mergeProductTranslations({ tr: { name: 'remote' }, ug: { name: 'remote' } }, value),
      { tr: { name: 'remote' }, ug: { name: 'remote' } });
    assert.deepEqual(mergeProductTranslations({ ug: value }, { ug: value }), { ug: {} });
    assert.deepEqual(mergeProductTranslations({ ug: value }, { ug: { name: 'local' } }), { ug: { name: 'local' } });
    assert.deepEqual(mergeProductTranslations({ ug: { name: 'remote' } }, { ug: value }), { ug: { name: 'remote' } });
  }
});

const storeSource = read('js/store.js').replace(/\r\n/g, '\n');
function storeHarness(fallback = false) {
  const calls = [];
  const product = { id: 'p1', name: 'test', image: 'real.webp', stock: 2, sales: '3', featured: false };
  const adapter = {
    upsertProduct(value) {
      calls.push({ upsert: plain(value) });
      return Promise.resolve(true);
    }
  };
  if (!fallback) adapter.patchProductFields = (id, fields) => { calls.push({ id, fields: plain(fields) }); return Promise.resolve(true); };
  const context = {
    window: { TeklimakanSupabase: adapter }, localStorage: { setItem() {} },
    STORAGE_KEYS: { PRODUCTS: 'products' }, products: [product],
    cartData: { items: [{ product: { id: 'p1' }, quantity: 5 }] },
    items: [{ id: 'p1', quantity: 5 }], orderData: {}, lowStockAlerts: []
  };
  const store = { getProducts: () => [product], saveUserEdit() {}, notifyDataChange() {}, trackCloudWrite() {} };
  return { calls, product, context, store };
}

function runStoreMethod(harness, name, nextName, ...args) {
  // Execute the actual source method with storage/cloud dependencies stubbed.
  const start = storeSource.indexOf(`  ${name}(`);
  const end = storeSource.indexOf(`\n  ${nextName}(`, start);
  assert.ok(start >= 0 && end > start);
  const object = vm.runInNewContext(`({${storeSource.slice(start, end)}\n})`, harness.context);
  return object[name].apply(harness.store, args);
}

test('store stock, featured and rejection mutations patch only their own fields', () => {
  const cases = [
    ['updateStock', 'toggleProductFeatured', ['p1', '7'], { stock: 7 }],
    ['toggleProductFeatured', 'duplicateProduct', ['p1'], { featured: true }],
    ['rejectProduct', 'resetProductsToDefault', ['p1', 'reason'], null]
  ];
  for (const [name, next, args, fields] of cases) {
    const h = storeHarness();
    runStoreMethod(h, name, next, ...args);
    assert.deepEqual(h.calls, [{ id: 'p1', fields: fields || { approval_status: h.product.approvalStatus } }]);
    const legacy = storeHarness(true);
    runStoreMethod(legacy, name, next, ...args);
    assert.deepEqual(legacy.calls, [{ upsert: plain(legacy.product) }]);
  }
  const h = storeHarness();
  assert.equal(runStoreMethod(h, 'updateStock', 'toggleProductFeatured', 'p1', 'invalid'), false);
  assert.equal(h.product.stock, 2);
  assert.deepEqual(h.calls, []);
});

test('store approval publishes local-only products with upsertProduct', () => {
  for (const fallback of [false, true]) {
    const h = storeHarness(fallback);
    const result = runStoreMethod(h, 'approveProduct', 'rejectProduct', 'p1');
    assert.equal(result.success, true);
    assert.ok(h.product.approvedAt);
    assert.deepEqual(h.calls, [{ upsert: plain(h.product) }]);
  }
});

test('customer and admin inventory deduction patch stock/sales and clamp stock to zero', () => {
  const customerStart = storeSource.indexOf('    cartData.items.forEach(item => {', storeSource.indexOf('const lowStockAlerts = []'));
  const customerEnd = storeSource.indexOf('    localStorage.setItem(STORAGE_KEYS.PRODUCTS', customerStart);
  const adminStart = storeSource.indexOf('    if (orderData.deductStock !== false) {');
  const adminEnd = storeSource.indexOf('    const orders = this.getOrders();', adminStart);
  assert.ok(customerStart > 0 && customerEnd > customerStart && adminStart > 0 && adminEnd > adminStart);
  for (const block of [storeSource.slice(customerStart, customerEnd), storeSource.slice(adminStart, adminEnd)]) {
    for (const fallback of [false, true]) {
      const h = storeHarness(fallback);
      vm.runInNewContext(`(function() {${block}})`, h.context).call(h.store);
      assert.equal(h.product.stock, 0);
      assert.equal(h.product.sales, 8);
      assert.deepEqual(h.calls, fallback ? [{ upsert: plain(h.product) }] : [{ id: 'p1', fields: { stock: 0, sales: 8 } }]);
    }
  }
});

test('Supabase helpers can be required without browser globals', () => {
  const { productPatchPayload, mergeProductTranslations } = require('../js/supabase.js');
  assert.deepEqual(productPatchPayload({ stock: -1 }), { stock: 0 });
  assert.deepEqual(mergeProductTranslations({ tr: 'remote' }, { tr: 'stale' }).tr, 'remote');
});

test('browser scripts parse and Supabase initializes without CommonJS globals', () => {
  new vm.Script(read('js/store.js'), { filename: 'js/store.js' });
  const window = {};
  vm.runInNewContext(read('js/supabase.js'), { window });
  assert.equal(typeof window.TeklimakanSupabase.patchProductFields, 'function');
  assert.equal(typeof window.TeklimakanSupabase.upsertProduct, 'function');
});
