const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

function promoStoreHarness(products, cart, wholeLira = false) {
  const source = read('js/store.js');
  const saved = new Map(), alerts = [], messages = [];
  const context = { window: { location: { pathname: '/' } }, document: { getElementById: () => null }, CURRENCY_RATES: { TRY: { rate: 1 } }, console, localStorage: { setItem: (k, v) => saved.set(k, v), getItem: k => saved.get(k) || null }, STORAGE_KEYS: { PRODUCTS: 'products', ORDERS: 'orders', CART: 'cart' } };
  const methods = ['formatPrice', 'calculateSecondItemPromo', 'getCartDetailed', 'getActiveFlashSaleMap', 'getCustomerDailyFlashSaleProducts', 'createOrder', 'addAdminManualOrder',
    'normalizeVariantLabel', 'getProductVariants', 'parseProductVariants', 'getVariantPricing', 'addToCart', 'updateCartQuantity', 'removeFromCart'].map(name => {
    const start = source.indexOf(`  ${name}(`), match = /\n  \w+\(/.exec(source.slice(start + 5));
    assert.ok(start > 0 && match, name);
    return source.slice(start, start + 5 + match.index);
  }).join('\n');
  const store = vm.runInNewContext(`new (class {${methods}})()`, context);
  Object.assign(store, {
    getCustomerRetentionSettings: () => ({ flashSale: { enabled: false } }),
    getProducts: () => products, getProductById: id => products.find(product => product.id === id),
    getCart: () => JSON.parse(saved.get('cart') || JSON.stringify(cart)), getLocalizedProduct: p => p,
    ...(wholeLira ? {} : { formatPrice: value => `₺${Number(value).toFixed(2)}` }),
    currentCurrency: 'TRY', convertPrice: v => v,
    getFreeShippingThreshold: () => 1000, getOrders: () => [], getSettings: () => ({}),
    saveUserEdit() {}, notifyDataChange() {}, clearCart() {}, addCustomerInboxNotification() {},
    sendTelegramAlert: value => alerts.push(value), sendWhatsAppCustomerMessage: (...args) => messages.push(args)
  });
  return { store, saved, alerts, messages };
}

test('Uyghur product form preserves its slug and places the three RTL variant fields after the description', () => {
  const html = read('seidiye.html');
  assert.match(html, /<html lang="ug" dir="rtl">/);
  assert.match(html, /https:\/\/teklimakan\.com\/p\/<\/span>/);
  const fields = ['btnAutoGenerateSlug', 'formProductSlug', 'formProductDescUg', 'formProductColors', 'formProductSizes', 'formProductOptions'];
  const positions = fields.map(id => html.indexOf(`id="${id}"`));
  assert.ok(positions[0] >= 0 && positions.every((position, index) => index === 0 || position > positions[index - 1]));
  assert.match(html, /aria-describedby="formProductOptionsHelp"/);
  assert.match(html, /مىقدار:باھا:ئەسلى باھا/);
});

test('Uyghur variants parse either comma, normalize legacy fields, and honor an explicit clear', () => {
  const { store } = promoStoreHarness([], []);
  const legacy = { colors: [{ name: 'قىزىل', swatch: '#f00' }], sizes: ['چوڭ'], options: [{ label: '100 گرام', price: '125.50' }] };
  const product = { translations: { variants: legacy } };
  assert.deepEqual(plain(store.getProductVariants(product)), {
    colors: ['قىزىل'], sizes: ['چوڭ'], options: [{ label: '100 گرام', price: 125.5, oldPrice: null }], hasVariants: true
  });
  const variants = store.parseProductVariants(product, 'قىزىل، كۆك, قىزىل', 'چوڭ، كىچىك',
    '100 گرام:125.50:150، 250 گرام:300:250, 100 گرام:999, 50 گرام:0, 75 گرام:12abc, 90 گرام:2:3:4');
  assert.deepEqual(plain(variants), {
    colors: [{ name: 'قىزىل', swatch: '#f00' }, { name: 'كۆك' }], sizes: ['چوڭ', 'كىچىك'],
    options: [{ label: '100 گرام', price: 125.5, oldPrice: 150 }, { label: '250 گرام', price: 300, oldPrice: null }]
  });
  const cleared = store.parseProductVariants(product, '', '', '');
  assert.equal(store.getProductVariants({ translations: { variants: legacy, ug_variants: cleared } }).hasVariants, false);
  const { mergeProductTranslations } = require('../js/supabase.js');
  const remote = { tr: { name: 'Ürün' }, en: { name: 'Product' }, variants: legacy, ug_variants: variants };
  assert.deepEqual(mergeProductTranslations(remote, { ug: { name: 'مەھسۇلات' } }).ug_variants, variants);
  assert.deepEqual(mergeProductTranslations(remote, { ug_variants: cleared, tr: null, en: { name: 'stale' } }),
    { ...remote, ug: {}, ug_variants: cleared });
});

test('priced selections create separate cart lines, share stock, and persist their order price and options', () => {
  const product = { id: 'a', name: 'مەھسۇلات', price: 100, stock: 3, sales: 0,
    translations: { ug_variants: { colors: ['قىزىل', 'كۆك'], sizes: ['چوڭ'], options: [
      { label: '100 گرام', price: 120 }, { label: '250 گرام', price: 240, oldPrice: 260 }
    ] } } };
  const { store } = promoStoreHarness([product], []);
  store.getActiveFlashSaleMap = () => new Map([['a', { price: 80, originalPrice: 100 }]]);
  const first = { color: 'قىزىل', size: 'چوڭ', option: '100 گرام' };
  const second = { color: 'كۆك', size: 'چوڭ', option: '250 گرام' };
  assert.equal(store.addToCart('a').success, false);
  assert.equal(store.addToCart('a', 1, first).success, true);
  assert.equal(store.addToCart('a', 1, second).success, true);
  assert.equal(store.addToCart('a', 1, second).success, true);
  assert.equal(store.updateCartQuantity('a', 2, first).success, false);
  assert.deepEqual(plain(store.getCartDetailed().items.map(item => [item.variant, item.quantity, item.product.price])),
    [[first, 1, 120], [second, 2, 240]]);
  assert.equal(store.getCartDetailed().flashSaleSavingsCny, 0);
  store.removeFromCart('a', first);
  assert.deepEqual(store.getCart().map(item => item.variant), [second]);
  const result = store.createOrder({ name: 'خېرىدار' }, 'بانكا');
  assert.equal(result.success, true);
  assert.deepEqual(plain(result.order.items[0].variant), second);
  assert.equal(result.order.items[0].price, 240);
  assert.match(result.order.items[0].name, /كۆك \/ چوڭ \/ 250 گرام/);
  assert.equal(product.stock, 1);
});

test('StoreManager second-item pricing covers pairs, odd quantities, normalization and whole-Lira savings', () => {
  const { store } = promoStoreHarness([], []);
  for (const [qty, gross, savings, net, discountedUnits] of [[0, 0, 0, 0, 0], [1, 540, 0, 540, 0], [2, 1080, 270, 810, 1], [3, 1620, 270, 1350, 1], [4, 2160, 540, 1620, 2]]) {
    assert.deepEqual(plain(store.calculateSecondItemPromo(540, qty)), { gross, savings, net, discountedUnits });
  }
  assert.equal(store.calculateSecondItemPromo('540', '2.9').net, 810);
  assert.equal(store.calculateSecondItemPromo(19.99, 2).net, 29.98);
  assert.deepEqual(plain(store.calculateSecondItemPromo(101, 2)), { gross: 202, savings: 51, net: 151, discountedUnits: 1 });
  for (const args of [[-1, 2], [0, 2], ['bad', 2], [540, -1], [540, 'bad']]) assert.deepEqual(plain(store.calculateSecondItemPromo(...args)), { gross: 0, savings: 0, net: 0, discountedUnits: 0 });
});

test('cart applies promotion separately to identical items and uses net prices for shipping', () => {
  const products = [{ id: 'a', price: 540 }, { id: 'b', price: 100 }];
  const { store } = promoStoreHarness(products, [{ productId: 'a', quantity: 2 }, { productId: 'b', quantity: 3 }]);
  const result = store.getCartDetailed();
  assert.equal(result.grossSubtotalCny, 1380); assert.equal(result.secondItemSavingsCny, 320);
  assert.equal(result.subtotalCny, 1060); assert.equal(result.totalCny, 1060); assert.equal(result.deliveryFeeCny, 0);
  assert.equal(result.secondItemSavingsFormatted, '₺320.00');
  assert.equal(result.items[0].itemGrossTotalCny, 1080); assert.equal(result.items[0].secondItemSavingsCny, 270);
  assert.equal(result.items[0].itemTotalCny, 810); assert.equal(result.items[0].itemTotalFormatted, '₺810.00');
  const below = promoStoreHarness(products, [{ productId: 'a', quantity: 2 }]).store.getCartDetailed();
  assert.equal(below.subtotalCny, 810); assert.equal(below.deliveryFeeCny, 205); assert.equal(below.totalCny, 1015);
  const singles = promoStoreHarness(products, [{ productId: 'a', quantity: 1 }, { productId: 'b', quantity: 1 }]).store.getCartDetailed();
  assert.equal(singles.secondItemSavingsCny, 0); assert.equal(singles.subtotalCny, 640);
});

test('customer orders preserve notes, record automatic savings and apply coupons after promotion', () => {
  for (const quantity of [1, 2, 3, 4]) {
    const h = promoStoreHarness([{ id: 'a', name: 'مەھسۇلات', price: 540, stock: 50, sales: 0 }], [{ productId: 'a', quantity }]);
    const cart = h.store.getCartDetailed();
    const result = h.store.createOrder({ name: 'خېرىدار' }, 'بانكا', 'خېرىدار ئەسكەرتىشى', 10);
    assert.equal(result.success, true); assert.equal(result.order.subtotalCny, cart.subtotalCny);
    assert.equal(result.order.totalCny, cart.totalCny - 10); assert.match(result.order.notes, /خېرىدار ئەسكەرتىشى/);
    if (quantity >= 2) {
      assert.ok(result.order.notes.includes(`🔥 2-سى %50 ئېتىبار: -${cart.secondItemSavingsFormatted}`));
      assert.ok(h.alerts.some(alert => alert.message.includes('2-سى %50 ئېتىبار')));
    } else assert.doesNotMatch(result.order.notes, /2-سى %50/);
    assert.equal(JSON.parse(h.saved.get('orders'))[0].totalCny, result.order.totalCny);
    const manual = h.store.addAdminManualOrder({ customer: { name: 'خېرىدار' }, items: [{ id: 'a', price: 540, quantity }], discountCny: cart.secondItemSavingsCny, deliveryFeeCny: cart.deliveryFeeCny, deductStock: false });
    assert.equal(manual.order.totalCny, cart.totalCny);
  }
});

test('manual order cent rounding matches quick buy preview and persisted totals', () => {
  const { store, saved } = promoStoreHarness([{ id: 'a', price: 100.6, stock: 10 }], []);
  const source = read('js/app.js');
  const start = source.indexOf('  function secondItemPromoTotals(');
  const end = source.indexOf('\nfunction initTeklimakanApp(', start);
  assert.ok(start >= 0 && end > start);
  const preview = vm.runInNewContext(source.slice(start, end) + '\nquickBuyPricing(100.6, 3, store)', { store });
  assert.equal(preview.savings, 50);
  assert.equal(preview.deliveryFeeCny, 65);
  assert.equal(preview.totalCny, 316.8);
  const result = store.addAdminManualOrder({
    customer: { name: 'خېرىدار' }, items: [{ id: 'a', price: 100.6, quantity: 3 }],
    discountCny: 50, deliveryFeeCny: 65, deductStock: false
  });
  assert.equal(result.success, true);
  assert.equal(result.order.subtotalCny, 301.8);
  assert.equal(result.order.totalCny, 316.8);
  assert.equal(result.order.totalCny, preview.totalCny);
  assert.equal(Math.round(result.order.totalCny), 317);
  assert.equal(JSON.parse(saved.get('orders'))[0].totalCny, 316.8);
});

test('odd TRY price displays the exact saved whole-Lira total for cart and quick buy', () => {
  const { store, saved } = promoStoreHarness([{ id: 'a', price: 101, stock: 10 }], [{ productId: 'a', quantity: 2 }], true);
  const source = read('js/app.js');
  const start = source.indexOf('  function secondItemPromoTotals(');
  const end = source.indexOf('\nfunction initTeklimakanApp(', start);
  assert.ok(start >= 0 && end > start);
  const preview = vm.runInNewContext(source.slice(start, end) + '\nquickBuyPricing(101, 2, store)', { store });
  assert.deepEqual(plain(preview), { gross: 202, savings: 51, net: 151, discountedUnits: 1, deliveryFeeCny: 40, totalCny: 191 });
  const cart = store.getCartDetailed();
  assert.equal(cart.subtotalCny, preview.net);
  assert.equal(cart.secondItemSavingsCny, preview.savings);
  assert.equal(cart.deliveryFeeCny, preview.deliveryFeeCny);
  assert.equal(cart.totalCny, preview.totalCny);
  const displayedTotal = store.formatPrice(preview.totalCny);
  assert.equal(displayedTotal, '191 ₺');
  assert.equal(cart.totalFormatted, displayedTotal);
  const customer = store.createOrder({ name: 'خېرىدار' }, 'بانكا', '', 0);
  assert.equal(customer.success, true);
  assert.equal(JSON.parse(saved.get('orders'))[0].totalCny, 191);
  const manual = store.addAdminManualOrder({ customer: { name: 'خېرىدار' }, items: [{ id: 'a', price: 101, quantity: 2 }], discountCny: preview.savings, deliveryFeeCny: preview.deliveryFeeCny, deductStock: false });
  assert.equal(manual.success, true);
  for (const order of [customer.order, manual.order, JSON.parse(saved.get('orders'))[0]]) {
    assert.equal(order.totalCny, 191);
    assert.equal(Number(displayedTotal.replace(' ₺', '')), order.totalCny);
    assert.equal(order.totalFormatted, displayedTotal);
  }
});

test('translation merge keeps ug_reviews authoritative on the server', () => {
  const { mergeProductTranslations } = require('../js/supabase.js');
  for (const value of [[], [{ id: 'REV-test', status: 'approved' }], null]) {
    for (const local of [{}, { ug_reviews: [] }, { ug_reviews: [{ status: 'pending' }] }, { ug_reviews: null }]) {
      assert.deepEqual(mergeProductTranslations({ ug_reviews: value }, local).ug_reviews, value);
    }
  }
  assert.equal(Object.hasOwn(mergeProductTranslations({}, { ug_reviews: ['stale'] }), 'ug_reviews'), false);
});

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
  let reads = 0, writes = 0;
  let missing = options.missing || false;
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
              reads++;
              return { data: missing ? null : { translations: plain(remote) }, error: options.readError || null };
            } };
          } };
        },
        update(payload) {
          calls.push({ payload: plain(payload) });
          const conditions = [];
          const query = {
            eq(key, id) { calls.push({ key, id }); conditions.push({ key, id }); return query; },
            is(key, value) { calls.push({ key, is: value }); conditions.push({ key, is: value }); return query; },
            async select(columns) {
              assert.equal(columns, 'id');
              if (options.writeThrows) throw new Error('write failed');
              writes++;
              if (options.beforeUpdate) remote = options.beforeUpdate(remote, writes);
              const condition = conditions.find(c => c.key === 'translations');
              const matches = !condition || (Object.hasOwn(condition, 'is')
                ? remote == null && condition.is === null
                : JSON.stringify(remote) === condition.id);
              const data = Object.hasOwn(options, 'updateData') ? options.updateData : matches ? [{ id: 'p1' }] : [];
              if (data && data.length && !options.writeError && condition) remote = plain(payload.translations);
              return { data, error: options.writeError || null };
            }
          };
          if (options.noIs) delete query.is;
          return query;
        },
        insert: options.noInsert ? undefined : async function(row) {
          calls.push({ row: plain(row), insert: true });
          if (options.insertConflict) {
            remote = plain(options.concurrentTranslations);
            missing = false;
            return { error: options.insertConflict };
          }
          return { error: options.writeError };
        },
        async upsert(row) { calls.push({ row: plain(row), upsert: true }); return { error: options.writeError }; }
      };
    }
  };
  const window = options.noClient ? {} : { supabase: { createClient: () => sb } };
  const module = { exports: {} };
  vm.runInNewContext(read('js/supabase.js'), { window, module, console: { warn(...args) { warnings.push(args); } } });
  assert.equal(module.exports.TeklimakanSupabase, window.TeklimakanSupabase);
  return { api: window.TeklimakanSupabase, calls, warnings, get remote() { return remote; }, get reads() { return reads; }, get writes() { return writes; } };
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
    const row = calls.find(call => call.payload).payload;
    for (const key of Object.keys(remote).filter(key => key !== 'ug' && key !== 'custom')) {
      assert.deepEqual(row.translations[key], remote[key], key);
    }
    assert.deepEqual(row.translations.ug, { ...remote.ug, ...((local && local.ug) || {}) });
    assert.equal(row.stock, 0);
    assert.equal(api._productsCache, null);
  }
  const { api, calls } = cloud(remote);
  await api.upsertProduct({ id: 'p1', stock: -4, translations: { share_image_ug: 'new.webp', ug: { name: 'edited' } } });
  const row = calls.find(call => call.payload).payload;
  assert.equal(row.translations.share_image_ug, 'new.webp');
  assert.deepEqual(row.translations.ug, { ...remote.ug, name: 'edited' });
  assert.equal(row.stock, 0);
});

test('upsertProduct keeps large share images in the update payload and out of the filters', async () => {
  const shareImage = `data:image/webp;base64,${'A'.repeat(64 * 1024)}`;
  const remoteTimestamp = '2026-12-06T12:00:00Z';
  const updatedAt = '2026-12-06T12:01:00Z';
  for (const timestamp of [remoteTimestamp, undefined, '', 123]) {
    const remote = { share_image_ug: shareImage };
    if (timestamp !== undefined) remote.updatedAt = timestamp;
    const { api, calls } = cloud(remote);

    assert.equal(await api.upsertProduct({ id: 'p1', updatedAt }), true);
    const filters = calls.filter(call => call.key);
    assert.ok(filters.every(call => String(call.id).length <= 1500), 'update filters must stay small');
    assert.deepEqual(filters, timestamp === remoteTimestamp
      ? [{ key: 'id', id: 'p1' }, { key: 'translations->>updatedAt', id: remoteTimestamp }]
      : [{ key: 'id', id: 'p1' }]);
    const { translations } = calls.find(call => call.payload).payload;
    assert.equal(translations.share_image_ug, shareImage);
    assert.equal(translations.updatedAt, updatedAt);
  }
});

test('upsertProduct recomputes moderated ratings despite stale local statistics', async () => {
  const reviews = [{ id: 'REV-approved', status: 'approved', rating: 2 }];
  const { api, calls } = cloud({ ug_reviews: reviews });
  assert.equal(await api.upsertProduct({ id: 'p1', rating: 5, ratingCount: 1, translations: { ug_reviews: [] } }), true);
  const row = calls.find(call => call.payload).payload;
  assert.equal(row.rating, 2);
  assert.equal(row.rating_count, 1);
  assert.deepEqual(row.translations.ug_reviews, reviews);
});

test('upsertProduct averages only approved finite ratings and preserves statistics for unmanaged reviews', async () => {
  for (const [reviews, rating, count] of [
    [[null, { status: 'approved', rating: '2' }, { status: 'approved', rating: 3 }, { status: 'approved', rating: 3 }, { status: 'approved', rating: 'invalid' }, { status: 'pending', rating: 5 }, { status: 'rejected', rating: 5 }], 2.7, 3],
    [[{ status: 'pending', rating: 2 }], 5, 1],
    [null, 4, 7]
  ]) {
    const { api, calls } = cloud({ ug_reviews: reviews });
    assert.equal(await api.upsertProduct({ id: 'p1', rating: 4, ratingCount: 7 }), true);
    const row = calls.find(call => call.payload).payload;
    assert.equal(row.rating, rating);
    assert.equal(row.rating_count, count);
  }
});

test('upsertProduct resets managed reviews with no approvals despite stale local ratings', async () => {
  for (const reviews of [[], [{ status: 'pending', rating: 2 }], [{ status: 'rejected', rating: 2 }]]) {
    const { api, calls } = cloud({ ug_reviews: reviews });
    assert.equal(await api.upsertProduct({ id: 'p1', rating: 2, ratingCount: 3 }), true);
    const row = calls.find(call => call.payload).payload;
    assert.equal(row.rating, 5.0);
    assert.equal(row.rating_count, 1);
    assert.deepEqual(row.translations.ug_reviews, reviews);
  }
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
  assert.equal(rows[0].insert, true);
  assert.equal(rows[0].row.stock, 3);
  assert.deepEqual(rows[0].row.translations.ug, { name: 'new' });
  assert.equal(rows[0].row.translations.tr, undefined);
});

test('upsertProduct falls back to upsert only for clients without insert', async () => {
  const { api, calls } = cloud({}, { missing: true, noInsert: true });
  assert.equal(await api.upsertProduct({ id: 'p1' }), true);
  assert.equal(calls.find(call => call.row).upsert, true);
});

test('upsertProduct retries missing-row insert conflicts and preserves concurrent reviews and translations', async () => {
  for (const insertConflict of [{ code: '23505' }, { message: 'Duplicate key' }, { message: 'Conflict' }, { message: 'Row already exists' }]) {
    const reviews = [{ id: 'REV-concurrent', status: 'approved', rating: 4 }, { id: 'REV-pending', status: 'pending', rating: 1 }];
    const concurrentTranslations = { ug_reviews: reviews, tr: { name: 'concurrent' }, system_flag: 2 };
    const h = cloud({}, { missing: true, insertConflict, concurrentTranslations });
    h.api._productsCache = 'cached';
    assert.equal(await h.api.upsertProduct({ id: 'p1', rating: 2, ratingCount: 3, translations: { ug: { name: 'edited' }, ug_reviews: [] } }), true);
    assert.equal(h.reads, 2);
    assert.equal(h.writes, 1);
    assert.equal(h.calls.filter(c => c.insert).length, 1);
    assert.equal(h.calls.some(c => c.upsert), false);
    assert.deepEqual(h.remote.ug_reviews, reviews);
    assert.deepEqual(h.remote.tr, concurrentTranslations.tr);
    assert.equal(h.remote.system_flag, 2);
    assert.equal(h.remote.ug.name, 'edited');
    const row = h.calls.find(c => c.payload).payload;
    assert.equal(row.rating, 4);
    assert.equal(row.rating_count, 1);
    assert.equal(h.api._productsCache, null);
  }
});

test('upsertProduct stops on non-conflict insert errors without invalidating cache', async () => {
  const h = cloud({}, { missing: true, writeError: { code: '42501', message: 'permission denied' } });
  h.api._productsCache = 'cached';
  assert.equal(await h.api.upsertProduct({ id: 'p1' }), false);
  assert.equal(h.reads, 1);
  assert.equal(h.calls.filter(c => c.insert).length, 1);
  assert.equal(h.calls.some(c => c.upsert), false);
  assert.equal(h.api._productsCache, 'cached');
});

test('upsertProduct retries concurrent approval and new pending review without losing either', async () => {
  const pending = { id: 'REV-existing', status: 'pending' };
  const approved = { ...pending, status: 'approved', moderatedAt: '2026-12-06T12:00:00Z' };
  const added = { id: 'REV-new', status: 'pending' };
  const remote = { ug_reviews: [pending], tr: { name: 'original' }, system_flag: 1 };
  const h = cloud(remote, { beforeUpdate(value, attempt) {
    return attempt === 1 ? { ...value, ug_reviews: [approved, added], tr: { name: 'concurrent' }, system_flag: 2 } : value;
  } });
  h.api._productsCache = 'cached';
  assert.equal(await h.api.upsertProduct({ id: 'p1', translations: { ug: { name: 'edited' }, ug_reviews: [pending] } }), true);
  assert.equal(h.reads, 2);
  assert.equal(h.writes, 2);
  assert.deepEqual(h.remote.ug_reviews, [approved, added]);
  assert.deepEqual(h.remote.tr, { name: 'concurrent' });
  assert.equal(h.remote.system_flag, 2);
  assert.equal(h.remote.ug.name, 'edited');
  assert.equal(h.api._productsCache, null);
  assert.equal(h.calls.some(c => c.row), false);
});

test('upsertProduct stops after three conflicts without overwriting or invalidating cache', async () => {
  const h = cloud({ ug_reviews: [{ id: 'REV-existing', status: 'approved' }] }, {
    beforeUpdate(value, attempt) { return { ...value, system_revision: attempt }; }
  });
  h.api._productsCache = 'cached';
  h.api._productsCacheTime = 123;
  assert.equal(await h.api.upsertProduct({ id: 'p1', translations: { ug: { name: 'stale' } } }), false);
  assert.equal(h.reads, 3);
  assert.equal(h.writes, 3);
  assert.deepEqual(h.remote, { ug_reviews: [{ id: 'REV-existing', status: 'approved' }], system_revision: 3 });
  assert.equal(h.api._productsCache, 'cached');
  assert.equal(h.api._productsCacheTime, 123);
  assert.ok(h.warnings.length);
  assert.equal(h.calls.some(c => c.row), false);
});

test('upsertProduct handles null translations and fails safely on unsupported conditions and write errors', async () => {
  const h = cloud(null);
  assert.equal(await h.api.upsertProduct({ id: 'p1', translations: { ug: { name: 'edited' } } }), true);
  assert.ok(h.calls.some(c => c.key === 'translations' && c.is === null));
  for (const options of [{ noIs: true }, { writeError: { message: 'failed' } }, { writeThrows: true }, { updateData: null }]) {
    const h = cloud(null, options);
    h.api._productsCache = 'cached';
    assert.equal(await h.api.upsertProduct({ id: 'p1' }), false);
    assert.equal(h.api._productsCache, 'cached');
    assert.equal(h.calls.some(c => c.row), false);
  }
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
    quantities: new Map([['p1', 5]]),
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
  const customerStart = storeSource.indexOf('    for (const [productId, quantity] of quantities) {', storeSource.indexOf('const lowStockAlerts = []'));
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
