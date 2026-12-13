const { test } = require('node:test');
const assert = require('node:assert/strict');
const https = require('node:https');
const { EventEmitter } = require('node:events');
const sitemap = require('../api/sitemap');
const productShare = require('../api/product-share');
const whatsapp = require('../api/whatsapp-group');

function response() {
  return {
    setHeader() {},
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('sitemap emits escaped product locations, image titles and public image URLs', async t => {
  const products = [
    { id: 'PRD-6', name: 'PRD-6', image: 'HTTPS://example.com/a.jpg' },
    { id: 'PRD-7', name: 'PRD-7', image: '//cdn.example.com/b.jpg' },
    { id: 'PRD-1&<>"\'', name: 'مەھسۇلات & <>"\'', image: '/images/product.jpg' },
    { id: 'PRD-2', name: 'مەھسۇلات', image: ' https://example.com/image.jpg?a=1&b=2 ' },
    { id: 'PRD-3', name: 'مەھسۇلات', image: 'data:image/png;base64,AA==' },
    { id: 'PRD-4', name: 'مەھسۇلات', image: 'data:image/webp;base64,AA==' },
    { id: 'PRD-5', name: 'مەھسۇلات', image: '' }
  ];
  t.mock.method(https, 'get', (url, options, callback) => {
    assert.match(url, /select=id,name,category,image,created_at,stock&limit=1000$/);
    const stream = new EventEmitter();
    callback(stream);
    queueMicrotask(() => {
      stream.emit('data', JSON.stringify(products));
      stream.emit('end');
    });
    return new EventEmitter();
  });
  const res = response();
  await sitemap({}, res);
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /xmlns:image="http:\/\/www.google.com\/schemas\/sitemap-image\/1.1"/);
  assert.match(res.body, /<loc>https:\/\/teklimakan.com\/p\/mehsulat-prd-1&amp;&lt;&gt;&quot;&apos;<\/loc>/);
  assert.match(res.body, /<loc>https:\/\/teklimakan.com\/\?category=%/);
  assert.equal((res.body.match(/<image:image>/g) || []).length, 6);
  for (const location of [
    'HTTPS://example.com/a.jpg',
    'https://cdn.example.com/b.jpg',
    'https://teklimakan.com/images/product.jpg',
    'https://example.com/image.jpg?a=1&amp;b=2',
    'https://teklimakan.com/product-preview/PRD-3.png',
    'https://teklimakan.com/product-preview/PRD-4.jpg'
  ]) assert.ok(res.body.includes(`<image:loc>${location}</image:loc>`));
  assert.ok(res.body.includes('<image:title>مەھسۇلات &amp; &lt;&gt;&quot;&apos;</image:title>'));
});

test('sitemap strips invalid XML characters while retaining valid whitespace and escaping', async t => {
  const invalid = '\u0000\u0001\u0008\u000B\u000C\u000E\u001F\uFFFE\uFFFF';
  t.mock.method(https, 'get', (url, options, callback) => {
    const stream = new EventEmitter();
    callback(stream);
    queueMicrotask(() => {
      stream.emit('data', JSON.stringify([{
        id: `PRD-1${invalid}`,
        name: `مەھسۇلات${invalid}\t\n\r&<>"'🌿`,
        image: `https://example.com/${invalid}image.jpg?a=1&b=2`
      }]));
      stream.emit('end');
    });
    return new EventEmitter();
  });
  const res = response();
  await sitemap({}, res);
  assert.equal(res.statusCode, 200);
  assert.doesNotMatch(res.body, /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/);
  assert.ok(res.body.includes('<image:title>مەھسۇلات\t\n\r&amp;&lt;&gt;&quot;&apos;🌿</image:title>'));
  assert.ok(res.body.includes('<image:loc>https://example.com/image.jpg?a=1&amp;b=2</image:loc>'));
  assert.ok(res.body.includes('<loc>https://teklimakan.com/p/mehsulat-prd-1</loc>'));
});

test('sitemap replaces lone surrogates in IDs, names and image URLs without returning 500', async t => {
  t.mock.method(https, 'get', (url, options, callback) => {
    const stream = new EventEmitter();
    callback(stream);
    queueMicrotask(() => {
      stream.emit('data', JSON.stringify([
        { id: 'PRD-1\uD800', name: 'مەھسۇلات\uD800', image: 'data:image/png;base64,AA==' },
        { id: 'PRD-2\uDC00', name: 'مەھسۇلات', image: 'data:image/jpeg;base64,AA==' },
        { id: 'PRD-3🌿', name: 'مەھسۇلات', image: 'data:image/png;base64,AA==' },
        { id: 'PRD-4', name: 'مەھسۇلات', image: 'https://example.com/\uDC00image.jpg' }
      ]));
      stream.emit('end');
    });
    return new EventEmitter();
  });
  const res = response();
  await sitemap({}, res);
  assert.equal(res.statusCode, 200);
  for (const path of ['PRD-1%EF%BF%BD.png', 'PRD-2%EF%BF%BD.jpg', 'PRD-3%F0%9F%8C%BF.png']) {
    assert.ok(res.body.includes(`<image:loc>https://teklimakan.com/product-preview/${path}</image:loc>`));
  }
  assert.equal(res.body.isWellFormed(), true);
  assert.ok(res.body.includes('<image:title>مەھسۇلات\uFFFD</image:title>'));
  assert.ok(res.body.includes('<image:loc>https://example.com/\uFFFDimage.jpg</image:loc>'));
});

test('product metadata reflects stock and permits indexing', async t => {
  let stock = 0;
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, json: async () => [{ id: 'PRD-1', name: 'مەھسۇلات', price: 10, stock }]
  }));
  for (const [value, availability] of [[0, 'OutOfStock'], ['0', 'OutOfStock'], [-2, 'OutOfStock'], [3, 'InStock'], [null, 'InStock'], [undefined, 'InStock']]) {
    stock = value;
    const res = response();
    await productShare({ query: { id: 'PRD-1' }, headers: {} }, res);
    assert.equal(res.statusCode, 200);
    const schema = JSON.parse(res.body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(schema.offers.availability, `https://schema.org/${availability}`);
    assert.ok(res.body.includes('<meta name="robots" content="index, follow">'));
    assert.match(res.body, /<html lang="ug" dir="rtl">/);
  }
});

test('product JSON-LD escapes script-closing product data and round-trips its values', async t => {
  const payload = '</script><script>alert(1)</script>';
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, json: async () => [{
      id: 'PRD-1', name: payload, description: payload, brand: payload, price: 10
    }]
  }));
  const res = response();
  await productShare({ query: { id: 'PRD-1' }, headers: {} }, res);
  assert.equal(res.statusCode, 200);
  const jsonLd = res.body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.doesNotMatch(jsonLd, /</);
  assert.ok(jsonLd.includes('\\u003c/script>'));
  assert.ok(!res.body.includes(payload));
  const schema = JSON.parse(jsonLd);
  assert.equal(schema.description, payload);
  assert.equal(schema.brand.name, payload);
  assert.ok(schema.name.startsWith(payload));
});

test('product descriptions truncate at 250 UTF-16 units without splitting surrogate pairs', async t => {
  let description;
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, json: async () => [{ id: 'PRD-1', name: 'مەھسۇلات', description }]
  }));
  for (const [input, expected] of [
    ['\uD800', '\uFFFD'],
    ['\uDC00', '\uFFFD'],
    ['\uD800' + 'a'.repeat(250), '\uFFFD' + 'a'.repeat(249)],
    ['م'.repeat(249) + '🌿تاللانما', 'م'.repeat(249)],
    ['م'.repeat(248) + '🌿تاللانما', 'م'.repeat(248) + '🌿'],
    ['🌿'.repeat(126), '🌿'.repeat(125)],
    ['م'.repeat(251), 'م'.repeat(250)]
  ]) {
    description = input;
    const res = response();
    await productShare({ query: { id: 'PRD-1' }, headers: {} }, res);
    assert.equal(res.statusCode, 200);
    const schema = JSON.parse(res.body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(schema.description, expected);
    assert.equal(schema.description.isWellFormed(), true);
    assert.ok(res.body.includes(`<meta property="og:description" content="${expected}">`));
    assert.equal(res.body.isWellFormed(), true);
  }
});

test('WhatsApp providers send one image with a bounded caption and intact URL', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ idMessage: '1', sent: true, id: '1' }) };
  });
  const header = 'مەھسۇلات\nتەبىئىي تاللانما\nتەكلىماكان';
  const url = 'https://teklimakan.com/p/mehsulat-PRD-1';
  const footer = `\n\n${url}\nتەكلىماكان`;
  const longText = `${header}\n\n${'🌿'.repeat(800)}`;
  const earlierUrlText = `${header}\n\nhttps://example.com/details\n${'م'.repeat(1100)}${footer}`;
  for (const provider of ['green-api', 'ultramsg']) {
    for (const text of [
      '\uD800', '\uDC00', '\uD800' + 'a'.repeat(1100),
      `${longText}${footer}`, earlierUrlText, `${'م'.repeat(1600)} ${url}`,
      `${header}\n${'م'.repeat(1600)}`, 'مەھسۇلات',
      '  مەھسۇلات  \r\n\r\n\r\n تاللانما  '
    ]) {
      calls.length = 0;
      const res = response();
      await whatsapp({ method: 'POST', body: {
        provider, instanceId: '1', token: 'test', chatId: '1', text,
        imageUrl: 'https://teklimakan.com/images/product.jpg'
      } }, res);
      assert.equal(res.statusCode, 200);
      assert.equal(calls.length, 1);
      assert.ok(calls[0].url.includes(provider === 'green-api' ? '/sendFileByUrl/' : '/messages/image'));
      const caption = provider === 'green-api'
        ? JSON.parse(calls[0].options.body).caption
        : new URLSearchParams(calls[0].options.body).get('caption');
      assert.ok(caption.length <= 1000);
      assert.equal(caption.isWellFormed(), true);
      if (text.startsWith('\uD800') || text === '\uDC00') assert.ok(caption.startsWith('\uFFFD'));
      if (text.includes(url)) assert.ok(caption.includes(url));
      if (text.startsWith(header)) assert.ok(caption.startsWith(header));
      if (text === `${longText}${footer}`) assert.ok(caption.endsWith(footer));
      if (text === earlierUrlText) assert.ok(caption.endsWith(footer));
      if (text === 'مەھسۇلات') assert.equal(caption, text);
      if (text.startsWith('  ')) assert.equal(caption, 'مەھسۇلات\n\nتاللانما');
    }
  }
});

test('WhatsApp providers separate truncation markers from URL tokens', async t => {
  const productUrl = 'https://teklimakan.com/p/PRD-1';
  let caption;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    caption = url.includes('/sendFileByUrl/')
      ? JSON.parse(options.body).caption
      : new URLSearchParams(options.body).get('caption');
    return { ok: true, json: async () => ({ idMessage: '1', sent: true, id: '1' }) };
  });
  for (const provider of ['green-api', 'ultramsg']) {
    for (const [urlPrefix, urlLength] of [
      ['https://example.com/', 964], ['https://example.com/', 965],
      ['HTTPS://example.com/', 964], ['HTTPS://example.com/', 965]
    ]) {
      const externalUrl = urlPrefix + 'x'.repeat(urlLength - urlPrefix.length);
      for (const tail of ['', '\n' + 'م'.repeat(1100)]) {
        const res = response();
        await whatsapp({ method: 'POST', body: {
          provider, instanceId: '1', token: 'test', chatId: '1',
          text: `${externalUrl}\n${'م'.repeat(1100)}\n${productUrl}${tail}`,
          imageUrl: 'https://teklimakan.com/images/product.jpg'
        } }, res);
        assert.equal(res.statusCode, 200);
        assert.ok(caption.length <= 1000);
        assert.equal(caption.isWellFormed(), true);
        assert.deepEqual(caption.match(/https?:\/\/\S+/gi),
          urlLength === 964 ? [externalUrl, productUrl] : [productUrl]);
      }
    }
  }
});

test('WhatsApp providers preserve the product URL when a long body precedes an oversized footer', async t => {
  const header = 'مەھسۇلات\nتەبىئىي تاللانما\nتەكلېماكان';
  const shortUrl = 'https://teklimakan.com/p/PRD-1';
  const text = `${header}\n\n${'م'.repeat(1100)}\n\n${shortUrl}\n${'🌿'.repeat(500)}`;
  let caption;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    caption = url.includes('/sendFileByUrl/')
      ? JSON.parse(options.body).caption
      : new URLSearchParams(options.body).get('caption');
    return { ok: true, json: async () => ({ idMessage: '1', sent: true, id: '1' }) };
  });
  for (const provider of ['green-api', 'ultramsg']) {
    const res = response();
    await whatsapp({ method: 'POST', body: {
      provider, instanceId: '1', token: 'test', chatId: '1', text,
      imageUrl: 'https://teklimakan.com/images/product.jpg'
    } }, res);
    assert.equal(res.statusCode, 200);
    assert.ok(caption.length <= 1000);
    assert.equal(caption.isWellFormed(), true);
    assert.ok(caption.includes(shortUrl));
    assert.ok(caption.startsWith(header));
  }
});

test('WhatsApp providers preserve the product URL when an external URL follows it', async t => {
  let caption;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    caption = url.includes('/sendFileByUrl/')
      ? JSON.parse(options.body).caption
      : new URLSearchParams(options.body).get('caption');
    return { ok: true, json: async () => ({ idMessage: '1', sent: true, id: '1' }) };
  });
  for (const provider of ['green-api', 'ultramsg']) {
    for (const externalUrl of ['https://example.com/details', 'https://teklimakan.com.evil.example/details']) {
      for (const tail of ['', '\n' + 'م'.repeat(1100)]) {
        const text = `${'م'.repeat(1100)}\nhttps://teklimakan.com/p/PRD-1\n${externalUrl}${tail}`;
        const res = response();
        await whatsapp({ method: 'POST', body: {
          provider, instanceId: '1', token: 'test', chatId: '1', text,
          imageUrl: 'https://teklimakan.com/images/product.jpg'
        } }, res);
        assert.equal(res.statusCode, 200);
        assert.ok(caption.includes('https://teklimakan.com/p/PRD-1'));
        assert.ok(caption.length <= 1000);
      }
    }
  }
});

test('WhatsApp providers drop all oversized URLs and keep remaining URLs atomic', async t => {
  const externalUrl = 'https://example.com/' + 'x'.repeat(1100);
  const productUrl = 'https://teklimakan.com/p/' + 'x'.repeat(1100);
  const validUrl = 'https://example.com/details';
  let caption;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    caption = url.includes('/sendFileByUrl/')
      ? JSON.parse(options.body).caption
      : new URLSearchParams(options.body).get('caption');
    return { ok: true, json: async () => ({ idMessage: '1', sent: true, id: '1' }) };
  });
  for (const provider of ['green-api', 'ultramsg']) {
    for (const [content, expectedUrls] of [
      ['', ['https://teklimakan.com/']],
      [`مەھسۇلات\n${validUrl}`, [validUrl]],
      [`${'م'.repeat(980)}\n${validUrl}`, []]
    ]) {
      const res = response();
      await whatsapp({ method: 'POST', body: {
        provider, instanceId: '1', token: 'test', chatId: '1',
        text: `${content}\n${externalUrl}\n${productUrl}`,
        imageUrl: 'https://teklimakan.com/images/product.jpg'
      } }, res);
      assert.equal(res.statusCode, 200);
      assert.ok(caption.length > 0 && caption.length <= 1000);
      assert.equal(caption.isWellFormed(), true);
      assert.deepEqual(caption.match(/https?:\/\/\S+/g) || [], expectedUrls);
    }
  }
});

test('WhatsApp providers keep oversized URLs and footers non-empty, bounded and surrogate-safe', async t => {
  let caption;
  let calls;
  const header = 'مەھسۇلات\nتەبىئىي تاللانما\nتەكلىماكان';
  const oversizedUrl = 'https://teklimakan.com/' + '🌿'.repeat(600);
  const shortUrl = 'https://teklimakan.com/p/PRD-1';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++;
    caption = url.includes('/sendFileByUrl/')
      ? JSON.parse(options.body).caption
      : new URLSearchParams(options.body).get('caption');
    return { ok: true, json: async () => ({ idMessage: '1', sent: true, id: '1' }) };
  });
  for (const provider of ['green-api', 'ultramsg']) {
    for (const text of [
      oversizedUrl,
      `${header}\n\n${oversizedUrl}`,
      `${header}\n\n${shortUrl}\n${'🌿'.repeat(600)}`,
      `${'🌿'.repeat(600)}\n\n${oversizedUrl}`
    ]) {
      calls = 0;
      const res = response();
      await whatsapp({ method: 'POST', body: {
        provider, instanceId: '1', token: 'test', chatId: '1', text,
        imageUrl: 'https://teklimakan.com/images/product.jpg'
      } }, res);
      assert.equal(res.statusCode, 200);
      assert.equal(calls, 1);
      assert.ok(caption.length > 0 && caption.length <= 1000);
      assert.equal(caption.isWellFormed(), true);
      if (text.startsWith(header)) {
        assert.ok(caption.startsWith(header));
        if (text.includes(oversizedUrl)) assert.equal(caption, header);
        else assert.ok(caption.includes(shortUrl));
      }
      if (text === oversizedUrl) assert.equal(caption, 'https://teklimakan.com/');
      else if (text.includes(oversizedUrl)) assert.doesNotMatch(caption, /https?:\/\//);
      if (text.startsWith('🌿')) assert.equal(caption, '🌿'.repeat(500));
    }
  }
});
