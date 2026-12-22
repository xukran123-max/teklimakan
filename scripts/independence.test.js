const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { TextDecoder } = require('node:util');

const root = path.resolve(__dirname, '..');
const read = file => new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(path.join(root, file)));
const scripts = dir => fs.readdirSync(path.join(root, dir)).filter(name => name.endsWith('.js')).map(name => `${dir}/${name}`);

test('homepage WhatsApp greetings decode as clean Uyghur UTF-8', () => {
  const links = [...read('index.html').matchAll(/https:\/\/wa\.me\/[^"'\s<>]*[?&](?:amp;)?text=([^"'\s<>&]*)/g)];
  assert.ok(links.length > 0, 'Expected a WhatsApp greeting link');
  for (const [, encoded] of links) {
    const greeting = decodeURIComponent(encoded);
    assert.match(greeting, /^[ئاەبپتجچخدرزژسشغفقكگڭلمنھوىۇۆۈۋېيە ،؛؟.!0-9]+$/u);
  }
  const expected = 'ئەسسالامۇ ئەلەيكۇم، تەكلىماكان تور تاللا بازىرى مەھسۇلاتلىرى توغرىسىدا مەسلىھەت سورىماقچى ئىدىم.';
  const hub = read('index.html').match(/href="https:\/\/wa\.me\/\d+\?text=([^"]+)"[^>]*class="hub-menu-item hub-item-whatsapp"/);
  assert.ok(hub, 'Expected the floating WhatsApp contact link');
  assert.equal(hub[1], encodeURIComponent(expected));
});

test('backend, cargo and admin broadcasts have no dependency on the other site', () => {
  assert.equal(fs.existsSync(path.join(root, 'lib/notification-relay.js')), false);
  const apis = scripts('api');
  assert.ok(apis.length <= 12, `Vercel Hobby limit: ${apis.length} API files`);
  for (const file of [...apis, ...scripts('lib'), 'js/cargo-bridge.js', 'js/whatsapp-broadcaster.js', 'seidiye.html']) {
    const source = read(file);
    const code = file === 'lib/email-notifications.js'
      ? source.replace("const DEFAULT_ADMIN_EMAIL = 'teklimakan.online@gmail.com';", '')
      : source;
    assert.doesNotMatch(code, /teklimakan\.online/i, file);
  }
  assert.doesNotMatch(read('js/cargo-bridge.js'), /Teklimakan Online|TEKLİMAKAN ONLINE/i);
  assert.doesNotMatch(read('seidiye.html'), /id="btnWaLangTr"/);
});

// VM-local env, dependencies and fetch prevent use of real credentials or networks,
// even when the suite runs with --test-isolation=none.
function setup(file, env = {}, dependencies = {}, reply = { ok: true }) {
  const calls = [];
  const module = { exports: {} };
  vm.runInNewContext(read(file), {
    module, exports: module.exports, process: { env },
    console: { warn() {}, error() {}, log() {} },
    require(name) {
      assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
      return dependencies[name];
    },
    fetch: async (url, options) => {
      calls.push({ url, options });
      return { ok: true, json: async () => typeof reply === 'function' ? reply(url, options) : reply };
    }
  }, { filename: file });
  async function request({ method = 'POST', body = {}, origin = '', query = {}, url = '/api/notify' } = {}) {
    const res = {
      headers: {},
      setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
      status(code) { this.statusCode = code; return this; },
      json(data) { this.data = data; return this; },
      end() { return this; }
    };
    await module.exports({ method, body, headers: { origin }, query, url }, res);
    return res;
  }
  return { calls, request };
}

const order = { id: 'independence-test', customer: { name: 'خېرىدار', phone: '05551234567', city: 'ئىستانبۇل', address: 'ئادرېس' }, items: [] };
const cases = [
  { file: 'api/order-notify.js', keys: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_TARGET_CHAT_ID'], host: 'api.telegram.org', body: order, error: 'Telegram order notification is not configured' },
  { file: 'api/telegram-notify.js', keys: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_TARGET_CHAT_ID'], host: 'api.telegram.org', body: { title: 'ئۇقتۇرۇش', message: 'ئۇچۇر' }, error: 'Telegram notification is not configured' },
  { file: 'api/whatsapp-notify.js', keys: ['WHATSAPP_INSTANCE_ID', 'WHATSAPP_API_TOKEN'], host: '7107.api.greenapi.com', body: { phone: '05551234567', message: 'ئۇچۇر' }, error: 'WhatsApp notification is not configured' }
];

for (const entry of cases) {
  test(`${entry.file} delivers directly with configured credentials`, async () => {
    const emails = [];
    const ctx = setup(entry.file, Object.fromEntries(entry.keys.map(key => [key, 'test-value'])), {
      '../lib/email-notifications': { sendOrderEmail: async value => { emails.push(value); return { success: true, configured: true }; } }
    }, { ok: true, idMessage: 'test-message' });
    const res = await ctx.request({ body: entry.body });
    assert.equal(res.statusCode, 200);
    assert.equal(res.data.success, true);
    assert.equal(ctx.calls.length, 1);
    assert.equal(new URL(ctx.calls[0].url).hostname, entry.host);
    assert.doesNotMatch(ctx.calls[0].url, /teklimakan\.online/);
    assert.equal(ctx.calls[0].options.method, 'POST');
    const sent = JSON.parse(ctx.calls[0].options.body);
    if (entry.host === 'api.telegram.org') assert.equal(sent.chat_id, 'test-value');
    else assert.equal(sent.chatId, '905551234567@c.us');
    if (entry.file === 'api/order-notify.js') {
      assert.equal(res.data.botNotification, true);
      assert.equal(res.data.emailNotification, true);
      assert.equal(res.data.emailConfigured, true);
      assert.equal(emails[0], entry.body);
    }
  });

  test(`${entry.file} returns 503 without network calls if either credential is absent`, async () => {
    for (const missing of [entry.keys, [entry.keys[0]], [entry.keys[1]]]) {
      const env = Object.fromEntries(entry.keys.filter(key => !missing.includes(key)).map(key => [key, 'test-value']));
      const ctx = setup(entry.file, env, {
        '../lib/email-notifications': { sendOrderEmail: () => assert.fail('Unconfigured notification must return immediately') }
      });
      const res = await ctx.request({ body: entry.body });
      assert.equal(res.statusCode, 503);
      assert.equal(res.data.error, entry.error);
      assert.equal(ctx.calls.length, 0);
    }
  });
}

for (const file of ['api/order-notify.js', 'api/iyisecenek-sync.js']) {
  test(`${file} CORS allows only the two com origins and preserves same-origin requests`, async () => {
    const ctx = setup(file, {}, { '../lib/email-notifications': {} });
    for (const origin of ['https://teklimakan.com', 'https://www.teklimakan.com', 'https://teklimakan.online', 'https://www.teklimakan.online', '']) {
      const res = await ctx.request({ method: 'OPTIONS', origin });
      assert.equal(res.statusCode, 200);
      assert.equal(res.headers['access-control-allow-origin'], origin.endsWith('teklimakan.com') ? origin : undefined);
      assert.match(res.headers['access-control-allow-methods'], /POST/);
    }
    if (file === 'api/iyisecenek-sync.js') {
      const res = await ctx.request();
      assert.equal(res.statusCode, 200);
      assert.equal(res.data.needsCredentials, true);
    }
    assert.equal(ctx.calls.length, 0);
  });
}

test('order push routing still bypasses Telegram configuration', async () => {
  for (const route of [{ query: { channel: 'push' } }, { url: '/api/send-push' }]) {
    let pushes = 0;
    const ctx = setup('api/order-notify.js', {}, {
      '../lib/email-notifications': {},
      '../lib/push-service': { handlePushNotification(req, res) { pushes++; return res.status(200).json({ success: true }); } }
    });
    assert.equal((await ctx.request(route)).statusCode, 200);
    assert.equal(pushes, 1);
    assert.equal(ctx.calls.length, 0);
  }
});

test('WhatsApp broadcaster generates Uyghur even if a caller requests Turkish', () => {
  const window = {};
  vm.runInNewContext(read('js/whatsapp-broadcaster.js'), { window });
  const api = window.TeklimakanWhatsApp;
  const product = { id: 'PRD-123', price: 10, translations: { ug: { name: 'ئۇيغۇرچە مەھسۇلات' }, tr: { name: 'Turkish product' } } };
  assert.equal(api.getNextBroadcastLanguage(), 'ug');
  const expected = api.formatProductBroadcastText(product);
  assert.equal(api.formatProductBroadcastText(product, { lang: 'tr', isTurkish: true }), expected);
  assert.match(expected, /ئۇيغۇرچە مەھسۇلات/);
  assert.match(expected, /https:\/\/teklimakan\.com\/p\//);
  assert.doesNotMatch(expected, /Turkish product/);
  assert.equal(api.getProductCanonicalUrl(product, 'tr'), api.getProductCanonicalUrl(product));
});

test('daily broadcast ignores Turkish requests and uses Uyghur text, links, images and history', async () => {
  const product = { id: 'PRD-123', name: 'مەھسۇلات', price: 10, image: 'images/product.jpg', translations: { ug: { name: 'ئۇيغۇرچە مەھسۇلات' }, tr: { name: 'Turkish product' } } };
  const ctx = setup('api/daily-broadcast.js', {}, {
    '../lib/push-service': { runDailyAutomatedPush: async () => ({ success: true }) },
    '../lib/meta-service': { publishToSocialChannels: async () => ({ success: true }) }
  }, (url, options) => {
    assert.equal(new URL(url).hostname, 'hvvxnnnpukgpmwexcniq.supabase.co');
    if (options.method === 'POST') {
      assert.equal(JSON.parse(options.body).language, 'ug');
      return {};
    }
    return url.includes('/products?') ? [product] : [];
  });
  for (const route of [{ query: { lang: 'tr' } }, { body: { lang: 'tr' } }]) {
    const res = await ctx.request(route);
    assert.equal(res.statusCode, 200);
    assert.equal(res.data.language, 'ug');
    assert.match(res.data.broadcastText, /ئۇيغۇرچە مەھسۇلات/);
    assert.doesNotMatch(res.data.broadcastText, /Turkish product/);
    assert.equal(new URL(res.data.product.url).hostname, 'teklimakan.com');
    assert.equal(res.data.imageUrl, 'https://teklimakan.com/images/products/PRD-123-share-ug.jpg');
  }
});
