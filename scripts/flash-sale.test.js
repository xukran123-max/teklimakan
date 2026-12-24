const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const source = read('js/store.js');
const app = read('js/app.js');
const methods = ['getIstanbulDateParts', 'selectDailyFlashSaleProducts', 'getCustomerDailyFlashSaleProducts', 'getFlashSalePreview',
  'getActiveFlashSaleMap', 'getActiveFlashSaleForProduct', 'calculateSecondItemPromo', 'getCartDetailed', 'createOrder', 'addToCart'];
function harness(products = [], cart = [], flash = { enabled: true, discountPercentage: 20 }, extra = {}) {
  const saved = new Map();
  const context = { window: {}, console, localStorage: { setItem: (k, v) => saved.set(k, v) },
    STORAGE_KEYS: { PRODUCTS: 'products', ORDERS: 'orders' }, ...extra };
  const body = methods.map(name => {
    const start = source.indexOf(`  ${name}(`);
    const end = /\n  \w+\(/.exec(source.slice(start + 5));
    assert.ok(start >= 0 && end, name);
    return source.slice(start, start + 5 + end.index);
  }).join('\n');
  const store = vm.runInNewContext(`new (class {${body}})()`, context);
  Object.assign(store, { getProducts: () => products, getCart: () => cart,
    getCustomerRetentionSettings: () => ({ flashSale: flash }), getLocalizedProduct: p => p,
    formatPrice: n => `${Number(n).toFixed(2)} ₺`, convertPrice: n => n,
    getFreeShippingThreshold: () => 1000, getOrders: () => [], getSettings: () => ({}),
    saveUserEdit() {}, notifyDataChange() {}, clearCart() {}, addCustomerInboxNotification() {},
    sendTelegramAlert() {}, sendWhatsAppCustomerMessage() {} });
  return { store, saved };
}
const catalog = n => Array.from({ length: n }, (_, i) => ({ id: `P-${String(i).padStart(3, '0')}`, price: 100, stock: 20 }));
const ids = items => Array.from(items, p => p.id);
const day = n => new Date(n * 86400000 + 3600000);
const disjoint = (a, b) => a.every(id => !b.includes(id));

test('Istanbul date parts cross midnight, year and leap-day boundaries', () => {
  const { store } = harness();
  for (const [iso, key, h, m, s] of [
    ['2026-12-06T20:59:59Z', '2026-12-06', 23, 59, 59],
    ['2026-12-06T21:00:00Z', '2026-12-07', 0, 0, 0],
    ['2026-12-31T21:00:00Z', '2027-01-01', 0, 0, 0],
    ['2024-02-28T21:00:00Z', '2024-02-29', 0, 0, 0]
  ]) {
    const p = store.getIstanbulDateParts(new Date(iso));
    assert.equal(p.dateKey, key);
    assert.deepEqual([p.hours, p.minutes, p.seconds], [h, m, s]);
    assert.equal(p.dayNumber, Date.parse(key) / 86400000);
  }
});

test('Istanbul helper falls back to UTC+3 and normalizes Intl hour 24', () => {
  const fallback = harness([], [], {}, { Intl: { DateTimeFormat() { throw new Error('unsupported'); } } }).store;
  const expected = harness().store.getIstanbulDateParts(new Date('2026-12-31T21:00:00Z'));
  assert.deepEqual(plain(fallback.getIstanbulDateParts(new Date('2026-12-31T21:00:00Z'))), plain(expected));
  const midnight = harness([], [], {}, { Intl: { DateTimeFormat: function () {
    return { formatToParts: () => Object.entries({ year: '2026', month: '12', day: '07', hour: '24', minute: '00', second: '00' }).map(([type, value]) => ({ type, value })) };
  } } }).store;
  assert.equal(midnight.getIstanbulDateParts().hours, 0);
  assert.equal(midnight.getIstanbulDateParts().dateKey, '2026-12-07');
});

test('30 products cover every cycle without repeats, including consecutive cycle boundaries', () => {
  const { store } = harness();
  const products = catalog(30);
  for (let cycle = 4100; cycle < 4120; cycle++) {
    const sets = Array.from({ length: 6 }, (_, i) => ids(store.selectDailyFlashSaleProducts(products, day(cycle * 5 + i))));
    assert.ok(sets.every(set => set.length === 6 && new Set(set).size === 6));
    assert.equal(new Set(sets.slice(0, 5).flat()).size, 30);
    for (let i = 1; i < sets.length; i++) assert.ok(disjoint(sets[i - 1], sets[i]));
  }
});

test('rotation is input-order independent, does not mutate input, and handles small catalogs', () => {
  const { store } = harness();
  const products = catalog(30), original = ids(products);
  for (let i = 0; i < 10; i++) {
    assert.deepEqual(ids(store.selectDailyFlashSaleProducts(products, day(20550 + i))),
      ids(store.selectDailyFlashSaleProducts(products.slice().reverse(), day(20550 + i))));
  }
  assert.deepEqual(ids(products), original);
  assert.deepEqual(ids(store.selectDailyFlashSaleProducts(catalog(4).reverse())), ids(catalog(4)));
  assert.equal(store.selectDailyFlashSaleProducts([]).length, 0);
});

test('non-divisible catalogs return unique full days, visit all products, and preserve cycle boundaries', () => {
  const { store } = harness();
  for (const n of [7, 11, 12, 13, 14, 17, 29, 31]) {
    const size = Math.ceil(n / 6), products = catalog(n);
    for (let cycle = 6800; cycle < 6810; cycle++) {
      const sets = Array.from({ length: size + 1 }, (_, i) => ids(store.selectDailyFlashSaleProducts(products, day(cycle * size + i))));
      assert.ok(sets.every(set => set.length === 6 && new Set(set).size === 6));
      assert.equal(new Set(sets.slice(0, size).flat()).size, n);
      if (n >= 12) assert.ok(disjoint(sets[size - 1], sets[size]), `boundary ${n}/${cycle}`);
    }
  }
});

test('manual IDs override rotation, approval/stock filters apply, and discounts clamp', () => {
  const products = catalog(30);
  const flash = { enabled: true, discountPercentage: 20, productIds: [products[20].id] };
  const { store } = harness(products, [], flash);
  store.selectDailyFlashSaleProducts = () => { throw new Error('manual mode rotated'); };
  for (const now of [day(20550), day(20551)]) assert.deepEqual(ids(store.getCustomerDailyFlashSaleProducts('ug', now)), [products[20].id]);
  for (const [discount, expected] of [[100, 80], [-5, 1], [0, 20]]) {
    flash.discountPercentage = discount;
    assert.equal(store.getActiveFlashSaleForProduct(products[20].id).flashDiscountPercent, expected);
  }
  assert.equal(store.getActiveFlashSaleForProduct('missing'), null);
  flash.enabled = false;
  assert.equal(store.getActiveFlashSaleMap().size, 0);
  const filtered = harness([{ id: 'a', price: 100, stock: 0 }, { id: 'b', price: 100, stock: 1, approvalStatus: 'pending' }, { id: 'c', price: 1, stock: 1 }]).store;
  assert.deepEqual(ids(filtered.getCustomerDailyFlashSaleProducts()), ['c']);
  assert.equal(filtered.getCustomerDailyFlashSaleProducts()[0].price, 1);
});

test('continuous daily windows never overlap and cover the catalog within the coverage bound', () => {
  const { store } = harness();
  for (const n of [12, 13, 14, 17, 18, 19, 30]) {
    const products = catalog(n), coverageDays = Math.ceil(n / 6);
    // Include Dec 7/8 and many cycle boundaries, with requests made out of order.
    const sets = Array.from({ length: 60 + coverageDays }, (_, i) =>
      ids(store.selectDailyFlashSaleProducts(products, new Date(Date.UTC(2026, 11, 6 + i, 12)))));
    for (let i = 0; i < 60; i++) {
      assert.equal(new Set(sets[i]).size, 6, `${n}: unique day ${i}`);
      assert.ok(disjoint(sets[i], sets[i + 1]), `${n}: adjacent days ${i}/${i + 1}`);
      assert.equal(new Set(sets.slice(i, i + coverageDays).flat()).size, n, `${n}: coverage from ${i}`);
    }
    assert.deepEqual(ids(store.selectDailyFlashSaleProducts(products.slice().reverse(),
      new Date('2026-12-06T12:00:00Z'))), sets[0]);
  }
});

test('deleted, ineligible and empty manual selections fall back consistently in customer and preview', () => {
  const products = catalog(15);
  products[0].stock = 0;
  products[1].approvalStatus = 'pending';
  const { store } = harness(products, [], { enabled: true, discountPercentage: 20, productIds: ['deleted'] });
  const now = new Date('2026-12-06T12:00:00Z');
  for (const overrides of [{}, { productIds: [] }, { productIds: ['P-000', 'P-001'] }]) {
    const preview = store.getFlashSalePreview('ug', now, overrides);
    assert.equal(preview.manual, false);
    assert.equal(preview.manualConfigured, !Array.isArray(overrides.productIds) || overrides.productIds.length > 0);
    for (const [key, date] of [['today', now], ['tomorrow', new Date(now.getTime() + 86400000)]]) {
      assert.equal(preview[key].products.length, 6);
      assert.deepEqual(plain(preview[key].products), plain(store.getCustomerDailyFlashSaleProducts('ug', date, overrides)));
      assert.deepEqual(ids(preview[key].products), ids(store.getCustomerDailyFlashSaleProducts('ug', date, { productIds: [] })));
    }
  }
  const active = store.getFlashSalePreview('ug', now, { productIds: ['deleted', 'P-002'] });
  assert.equal(active.manual, true);
  assert.deepEqual(ids(active.today.products), ['P-002']);
});

test('Meta Pixel cart and quick view values use the selected currency, with converter fallback', () => {
  for (const [currency, rate] of [['TRY', 1], ['USD', 0.025], ['EUR', 0.02], [undefined, 1]]) {
    for (const enabled of [true, false]) {
      for (const converterPresent of [true, false]) {
        const products = catalog(1), events = [];
        const { store } = harness(products, [], { enabled, discountPercentage: 20 },
          { window: { fbq: (...args) => events.push(args) } });
        store.currentCurrency = currency;
        store.convertPrice = converterPresent ? n => n * rate : undefined;
        store.getProductById = () => products[0];
        const unitPrice = enabled ? 80 : 100;
        const convertedUnit = unitPrice * (converterPresent ? rate : 1);
        store.addToCart(products[0].id, 2);
        assert.equal(events[0][2].value, convertedUnit * 2);
        assert.equal(events[0][2].currency, currency || 'TRY');
        // Exercise the real quick-view entry through its Pixel event, stopping at the absent modal.
        const start = app.indexOf('  function openQuickView(');
        const end = app.indexOf("    if (!modal || !modalBody) return;", start);
        vm.runInNewContext(app.slice(start, end) + '\n}\nopenQuickView("P-000");', {
          window: { appStore: store, fbq: (...args) => events.push(args) },
          document: { getElementById: () => null }, updateProductJsonLd() {}
        });
        assert.equal(events.length, 2);
        assert.deepEqual(events[1].slice(0, 2), ['track', 'ViewContent']);
        assert.equal(events[1][2].value, convertedUnit);
        assert.equal(events[1][2].currency, currency || 'TRY');
      }
    }
  }
});

test('storefront and admin load current shared CSS and JavaScript versions', () => {
  for (const file of ['index.html', 'seidiye.html']) {
    const html = read(file);
    assert.equal(html.match(/css\/style\.css\?v=([^"']+)/)[1], '20261209_v1');
    assert.equal(html.match(/js\/store\.js\?v=([^"']+)/)[1], '20261206_v5');
  }
  assert.ok(read('index.html').includes('js/app.js?v=20261206_v8'));
  assert.ok(read('seidiye.html').includes('js/admin.js?v=20261222_v1'));
});

test('admin note distinguishes active manual selection from empty or deleted selections', () => {
  const admin = read('js/admin.js');
  const start = admin.indexOf('  function renderFlashSalePreview(');
  const end = admin.indexOf("    for (const key of ['today', 'tomorrow'])", start);
  const code = admin.slice(start, end) + '\n}\nrenderFlashSalePreview();';
  for (const [manualMode, manualConfigured, manual, text, hidden] of [
    [true, true, true, 'قولدا تاللانغان — ھەر كۈنى ئوخشاش', false],
    [true, false, false, 'قولدا تاللانغان مەھسۇلات يوق — ئاپتوماتىك نۆۋەتلىشىش كۆرسىتىلدى', false],
    [true, true, false, 'قولدا تاللانغان مەھسۇلات يوق — ئاپتوماتىك نۆۋەتلىشىش كۆرسىتىلدى', false],
    [false, false, false, null, true]
  ]) {
    const note = {};
    vm.runInNewContext(code, {
      window: { appStore: { getCustomerRetentionSettings: () => ({ flashSale: {} }),
        getFlashSalePreview: () => ({ manual, manualConfigured }) } },
      document: { querySelectorAll: () => [], getElementById: id => ({
        flashSalePreview: {}, flashModeManual: { checked: manualMode }, flashSalePreviewManualNote: note
      })[id] }
    });
    assert.equal(note.hidden, hidden);
    if (text) assert.equal(note.textContent, text);
  }
});

test('mixed cart uses flash prices without stacking while normal items keep second-item promotion', () => {
  const products = catalog(2);
  const { store } = harness(products, [{ productId: products[0].id, quantity: 3 }, { productId: products[1].id, quantity: 2 }],
    { enabled: true, productIds: [products[0].id], discountPercentage: 20 });
  const cart = store.getCartDetailed('ug', day(20550));
  const [flash, normal] = cart.items;
  assert.equal(flash.product.price, 80);
  assert.equal(flash.product.originalPrice, 100);
  assert.equal(flash.product.isFlashSale, true);
  assert.equal(flash.flashSaleSavingsCny, 60);
  assert.equal(flash.secondItemSavingsCny, 0);
  assert.equal(flash.discountedUnits, 0);
  assert.equal(flash.itemTotalCny, 240);
  assert.equal(normal.secondItemSavingsCny, 50);
  assert.equal(normal.flashSaleSavingsCny, 0);
  assert.equal(cart.flashSaleSavingsCny, 60);
  assert.equal(cart.flashSaleSavingsFormatted, '60.00 ₺');
  assert.equal(cart.subtotalCny, 390);
  assert.equal(cart.totalCny, 490);
  assert.equal(products[0].price, 100, 'localization must not mutate catalog');
});

test('createOrder persists flash unit prices, mixed-cart totals, and both savings notes', () => {
  const products = catalog(2);
  const { store, saved } = harness(products, [{ productId: products[0].id, quantity: 2 }, { productId: products[1].id, quantity: 2 }],
    { enabled: true, productIds: [products[0].id], discountPercentage: 20 });
  const cart = store.getCartDetailed();
  const result = store.createOrder({ name: 'خېرىدار' }, 'بانكا', 'ئەسكەرتىش');
  assert.equal(result.success, true);
  assert.equal(result.order.items[0].price, 80);
  assert.equal(result.order.items[1].price, 100);
  assert.equal(result.order.totalCny, cart.totalCny);
  assert.equal(result.order.subtotalCny, cart.subtotalCny);
  assert.ok(result.order.notes.includes('⚡ كۈندىلىك ئالاھىدە ئېتىبار: -40.00 ₺'));
  assert.ok(result.order.notes.includes('2-سى %50'));
  assert.equal(JSON.parse(saved.get('orders'))[0].items[0].price, 80);
});

test('QuickBuy flash pricing skips second-item discounts at all quantities', () => {
  const code = app.slice(app.indexOf('  function secondItemPromoTotals('), app.indexOf('\nfunction initTeklimakanApp('));
  const pricing = vm.runInNewContext(code + '\nquickBuyPricing');
  const { store } = harness();
  for (const qty of [1, 2, 3, 4]) {
    const flash = pricing(80, qty, store, { isFlashSale: true });
    const normal = pricing(80, qty, store, { isFlashSale: false });
    assert.equal(flash.net, 80 * qty);
    assert.equal(flash.savings, 0);
    assert.equal(flash.discountedUnits, 0);
    assert.equal(normal.savings, Math.floor(qty / 2) * 40);
    assert.equal(normal.net, 80 * qty - normal.savings);
    assert.deepEqual(plain(pricing(80, qty, store)), plain(normal));
  }
});

test('WhatsApp instant-buy quotes use flash prices without stacking the second-item promotion', () => {
  const helpers = app.slice(app.indexOf('  function secondItemPromoTotals('), app.indexOf('\nfunction initTeklimakanApp('));
  const pricing = vm.runInNewContext(helpers + '\nquickViewQuotePricing');
  const handler = app.slice(app.indexOf("    const instantWaBtn = document.getElementById('modalInstantBuyWaBtn');"),
    app.indexOf("    const shareBtn = document.getElementById('modalShareProductBtn');"));
  assert.match(handler, /quickViewQuotePricing\(effectivePrice, currentQty, !!flashInfo\)/);
  assert.doesNotMatch(handler, /secondItemPromoTotals\(product\.price, currentQty\)/);
  for (const [effectivePrice, isFlashSale, quantity, gross, savings, net, selection = null] of [
    [80, true, 1, 80, 0, 80], [80, true, 2, 160, 0, 160],
    [100, false, 1, 100, 0, 100], [100, false, 2, 200, 50, 150],
    [240, false, 2, 480, 120, 360, { color: 'كۆك', size: 'چوڭ', option: '250 گرام' }]
  ]) {
    assert.deepEqual(plain(pricing(effectivePrice, quantity, isFlashSale)),
      { gross, savings, net, discountedUnits: isFlashSale ? 0 : Math.floor(quantity / 2) });
    let click, opened;
    vm.runInNewContext(helpers + '\n' + handler, {
      product: { id: 'P-001', name: 'مەھسۇلات', price: 100 },
      currentQty: quantity, effectivePrice, selection, flashInfo: isFlashSale ? { price: 80 } : null,
      document: { getElementById: () => ({ addEventListener: (event, fn) => { click = fn; } }) },
      window: {
        appStore: { formatPrice: value => `${value} TRY` },
        appI18n: { getLang: () => 'ug', t: key => key, getCategoryName: () => '' },
        location: { origin: 'https://teklimakan.com' }, open: url => { opened = url; }
      }
    });
    click();
    const message = new URL(opened).searchParams.get('text');
    assert.ok(message.includes(`waPriceLabel ${net} TRY (${quantity}${selection ? ' دانە' : ''})`));
    if (selection) assert.ok(message.includes('مەھسۇلات (كۆك / چوڭ / 250 گرام)'));
  }
  assert.equal(pricing(80.123, 2, true).net, 160.25, 'flash totals round to cents');
});

test('AddToCart Meta Pixel value uses the active flash unit price', () => {
  for (const enabled of [true, false]) {
    for (const quantity of [1, 2]) {
      const products = catalog(1), events = [];
      const { store } = harness(products, [], { enabled, discountPercentage: 20, productIds: [products[0].id] },
        { window: { fbq: (...args) => events.push(args) } });
      store.getProductById = id => products.find(product => product.id === id);
      assert.equal(store.addToCart(products[0].id, quantity).success, true);
      assert.equal(events.length, 1);
      assert.deepEqual(events[0].slice(0, 2), ['track', 'AddToCart']);
      assert.equal(events[0][2].value, (enabled ? 80 : 100) * quantity);
    }
  }
});

test('countdown rolls over at Istanbul midnight and refreshes open views once', () => {
  const start = app.indexOf('  function initFlashCountdown(');
  const end = app.indexOf('\n  //', start);
  let current = '2026-12-06T20:59:59Z', tick;
  const calls = [];
  const elements = { flashHours: {}, flashMinutes: {}, flashSeconds: {},
    quickViewModal: { classList: { contains: () => true }, dataset: { productId: 'P-001' } } };
  const { store } = harness();
  vm.runInNewContext(app.slice(start, end) + '\ninitFlashCountdown();', {
    Date: class extends Date { constructor() { super(current); } },
    window: { appStore: store }, document: { getElementById: id => elements[id] },
    setInterval: fn => { tick = fn; }, renderFlashProductsCards: () => calls.push('cards'),
    updateCartUI: () => calls.push('cart'), openQuickView: id => calls.push(id)
  });
  assert.deepEqual([elements.flashHours.textContent, elements.flashMinutes.textContent, elements.flashSeconds.textContent], ['00', '00', '01']);
  current = '2026-12-06T21:00:00Z'; tick(); tick();
  assert.deepEqual(calls, ['cards', 'cart', 'P-001']);
  assert.equal(elements.flashHours.textContent, '24');
  current = '2026-12-06T21:00:01Z'; tick();
  assert.equal(elements.flashHours.textContent, '23');
  assert.equal(elements.flashSeconds.textContent, '59');
});

test('flash UI has LTR numbers, escaped product fields, image fallback and current assets', () => {
  const html = read('index.html');
  assert.ok(html.includes('<div class="countdown-clock" dir="ltr">'));
  assert.ok(app.includes('dir="ltr">-${discPct}%'));
  assert.ok(app.includes('class="qv-flash-pill" dir="rtl">⚡ بۈگۈنكى <bdi dir="ltr">'));
  const cards = app.slice(app.indexOf('  function renderFlashProductsCards('), app.indexOf('\n  window.openProductQuickView'));
  assert.ok(cards.includes('const cleanTitle = escapeStorefrontHtml(formatCleanProductTitle(p.name));'));
  assert.ok(cards.includes('alt="${cleanTitle}"'));
  assert.ok(cards.includes('title="${cleanTitle}">${cleanTitle}</h4>'));
  assert.ok(!cards.includes('${escapeStorefrontHtml(p.name)}'));
  assert.ok(cards.includes('onclick="openQuickView(this.dataset.id)"'));
  assert.ok(cards.includes('data-id="${escapeStorefrontHtml(p.id)}"'));
  assert.ok(cards.includes("onerror=\"this.onerror=null; this.src='images/default_product.jpg'\""));
  assert.ok(html.includes('js/store.js?v=20261206_v5'));
  assert.ok(html.includes('js/app.js?v=20261206_v8'));
  assert.ok(read('seidiye.html').includes('js/store.js?v=20261206_v5'));
  for (const file of ['js/store.js', 'js/app.js', 'css/style.css', 'index.html', 'seidiye.html']) {
    assert.equal(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(path.join(__dirname, '..', file))), read(file), `${file} valid UTF-8`);
  }
  assert.doesNotMatch(cards, /\?{3,}|\uFFFD/);
});

test('preview auto days are different and disjoint for a 30-product catalog', () => {
  const { store } = harness(catalog(30));
  const preview = store.getFlashSalePreview('ug', new Date('2026-12-06T12:00:00Z'));
  assert.equal(preview.manual, false);
  assert.equal(preview.today.dateKey, '2026-12-06');
  assert.equal(preview.tomorrow.dateKey, '2026-12-07');
  assert.equal(preview.today.products.length, 6);
  assert.equal(preview.tomorrow.products.length, 6);
  assert.notDeepEqual(ids(preview.today.products), ids(preview.tomorrow.products));
  assert.ok(disjoint(ids(preview.today.products), ids(preview.tomorrow.products)));
  assert.deepEqual(plain(preview.today.products), plain(store.getCustomerDailyFlashSaleProducts('ug', new Date('2026-12-06T12:00:00Z'))));
});

test('preview manual saved and overridden IDs produce identical days', () => {
  const products = catalog(30);
  const { store } = harness(products, [], { enabled: true, discountPercentage: 20, productIds: ['P-020', 'P-021'] });
  for (const overrides of [{}, { productIds: ['P-005'] }]) {
    const preview = store.getFlashSalePreview('ug', day(20550), overrides);
    assert.equal(preview.manual, true);
    assert.deepEqual(ids(preview.today.products), overrides.productIds || ['P-020', 'P-021']);
    assert.deepEqual(plain(preview.today.products), plain(preview.tomorrow.products));
  }
  const auto = store.getFlashSalePreview('ug', day(20550), { productIds: [] });
  assert.equal(auto.manual, false);
  assert.ok(disjoint(ids(auto.today.products), ids(auto.tomorrow.products)));
});

test('preview discount and enabled overrides never write or mutate settings or catalog', () => {
  const products = catalog(30);
  const flash = Object.freeze({ enabled: false, discountPercentage: 20, productIds: Object.freeze(['P-020']) });
  const { store, saved } = harness(products, [], flash);
  const before = JSON.stringify(products);
  for (const [discountPercentage, expected] of [[50, 50], [1, 99], [80, 20], [0, 80], [81, 80], ['', 80], ['invalid', 80]]) {
    const preview = store.getFlashSalePreview('ug', day(20550), { enabled: true, discountPercentage });
    assert.equal(preview.today.products[0].price, expected);
    assert.equal(preview.tomorrow.products[0].price, expected);
  }
  assert.equal(store.getFlashSalePreview('ug', day(20550)).today.products.length, 0);
  assert.equal(saved.size, 0);
  assert.equal(flash.enabled, false);
  assert.equal(flash.discountPercentage, 20);
  assert.equal(JSON.stringify(products), before);
});

test('preview today rolls over exactly at Istanbul midnight', () => {
  const { store } = harness(catalog(30));
  const before = store.getFlashSalePreview('ug', new Date('2026-12-06T20:59:59Z'));
  const after = store.getFlashSalePreview('ug', new Date('2026-12-06T21:00:00Z'));
  assert.equal(before.today.dateKey, '2026-12-06');
  assert.equal(after.today.dateKey, '2026-12-07');
  assert.equal(after.tomorrow.dateKey, '2026-12-08');
  assert.deepEqual(ids(before.tomorrow.products), ids(after.today.products));
});

test('admin preview uses textContent for product names and formatted prices with LTR dates', () => {
  const admin = read('js/admin.js');
  const preview = admin.slice(admin.indexOf('  function renderFlashSalePreview('), admin.indexOf('  function renderWheelSlicesTable('));
  assert.match(preview, /name\.textContent = product\.name/);
  assert.doesNotMatch(preview, /innerHTML|insertAdjacentHTML|\$\{[^}]*\.name/);
  assert.match(preview, /date\.dir = 'ltr'/);
  assert.match(preview, /formatPrice\(product\.originalPrice\)/);
  assert.match(preview, /formatPrice\(product\.price\)/);
  assert.ok(read('seidiye.html').includes('js/admin.js?v=20261222_v1'));
});
