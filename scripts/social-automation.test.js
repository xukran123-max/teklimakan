const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');

const root = path.resolve(__dirname, '..');
const { dailyQuotaState } = require('../js/admin-social.js');
const product = { id: 'PRD-TEST', name: 'سىناق تاۋار', price: 850, old_price: 1200, stock: 1, image: 'images/test.jpg' };

test('custom caption backend and preview remove multiline contacts, prices, prompts, clinical claims and inline footer tokens', () => {
  const { meta } = setup();
  const browser = { module: { exports: {} } };
  const source = fs.readFileSync(path.join(root, 'js/admin-social.js'), 'utf8');
  vm.runInNewContext(source.replace('module.exports = { dailyQuotaState };', 'module.exports = { formatCustomSocialCaption };'), browser);
  const cases = [
    ...['850-900 TL', 'USD 850-900', '850–900 TL', 'باھا: 850', 'باھاسى: 850',
      'باھا 850-900', '₺850-900', '$10 - $20', 'USD 850–USD 900',
      'ئاغرىقنى پەسەيتىدۇ', 'ئاغرىقىنى پەسەيتىدۇ',
      '+90\n555.07\n16031', '0090\n555.07\n16031',
      'example.\ncom', 'teklimakan.\ncom']
      .map(text => [`ساپ تاللانما\n${text}`, 'ساپ تاللانما']),
    ...['500g', '1kg', '25ml', '%100', '2-3 دانە', '+90\n12.34', '00\n12.34']
      .map(text => [`ساپ تاللانما\n${text}`, `ساپ تاللانما\n${text}`]),
    ['چاچ\nچۈشۈشنى توختىتىدۇ', 'چاچنى ئاسراشقا ياردەم بېرىدۇ'],
    ['چاچ\nچۈشۈشنى\nتوختىتىش', 'چاچنى ئاسراش ۋە قۇۋۋەتلەش'],
    ['تېرە\nكۆيۈكى\nۋە\nجاراھەتلەرنى\nئەسلىگە\nكەلتۈرۈشكە', 'تېرىنى ئاسراش ۋە يۇمشىتىشقا'],
    ['تەبىئىي\nشىپا', 'تەبىئىي تاللانما'],
    ['تەبىئىي\nشىپالىق\nخام\nدورا', 'تەبىئىي ئۆسۈملۈك تەركىبلىرى'],
    ['ساپ تاللانما\n\nچاچ\nچۈشۈشنى توختىتىدۇ\n\nئېسىل تاللانما', 'ساپ تاللانما\n\nچاچنى ئاسراشقا ياردەم بېرىدۇ\n\nئېسىل تاللانما'],
    ['ساپ\t تاللانما\n\nئېسىل\t تاللانما', 'ساپ تاللانما\n\nئېسىل تاللانما'],
    ...['Whats\nApp', 'Whats\nApp:', '¥850', '&yen;850', '£20', '&pound;20',
      'CNY 100', 'RMB 100', 'GBP 20', 'JPY 850', '100 CNY', '100 RMB', '20 GBP', '850 JPY']
      .map(text => [`ساپ تاللانما ${text}`, 'ساپ تاللانما']),
    ...['ئۇچۇر\nئەۋەتىڭ', 'ئۇچۇر\nيېزىڭ', 'ئۇچۇر\nقالدۇرۇڭ', 'شەخسىي\nئۇچۇر', 'بىزگە\nيېزىڭ',
      'قان\nبېسىمىنى تۆۋەنلىتىدۇ', 'قەنت\nكېسىلى', 'يۈرەك\nكېسىلى', 'جىگەر\nكېسىلى', 'بۆرەك\nكېسىلى', 'ئاشقازان\nيارىسى',
      'تېلېفون:\n12345'].map(text => [`ساپ تاللانما\n${text}`, 'ساپ تاللانما']),
    ...['&#36;850', '&#x24;850', '&dollar;850', '&euro;850', 'USD&nbsp;850',
      'WhatsApp&plus;90\n555 071\n6031', 'تېلېفون&colon;\n12345', 'example&period;com',
      'https&colon;&sol;&sol;example.com'].map(text => [`ساپ تاللانما ${text}`, 'ساپ تاللانما']),
    ['ساپ تاللانما\n\nقان\nبېسىمىنى تۆۋەنلىتىدۇ.\n\nئېسىل تاللانما', 'ساپ تاللانما\n\n\n\nئېسىل تاللانما'],
    ['ساپ تاللانما\nWhatsApp +90\n555 071\n6031', 'ساپ تاللانما'],
    ['ساپ تاللانما\n+90\n555\n071\n6031', 'ساپ تاللانما'],
    ['ساپ تاللانما\n\nئېسىل تاللانما', 'ساپ تاللانما\n\nئېسىل تاللانما'],
    ['ساپ تاللانما @TeKlimakanCom #تەكلىماكان_سودا_تورى #خاس', 'ساپ تاللانما'],
    ['ساپ تاللانما 500g 1kg 25ml %100 USD 850 850 دوللار 500 لىرا ئۇچۇر ئەۋەتىڭ', 'ساپ تاللانما 500g 1kg 25ml %100'],
    ...['EUR 40', 'TL 500', 'TRY 500', '₺850', '$25', '200 ياۋرو', '850 يۈەن', 'باھاسى: USD 850', 'باھاسى 850 دوللار', 'DM', 'PM', 'inbox', 'ئۇچۇر يېزىڭ', 'ئۇچۇر قالدۇرۇڭ', 'شەخسىي ئۇچۇر', 'ئالاقىلىشىڭ', 'بىزگە يېزىڭ'].map(text => [`ساپ تاللانما ${text}`, 'ساپ تاللانما']),
    ...['قان بېسىمىنى تۆۋەنلىتىدۇ', 'دىئابېتنى داۋالايدۇ', 'قەنت كېسىلى', 'راك', 'يۈرەك كېسىلى', 'جىگەر كېسىلى', 'بۆرەك كېسىلى', 'ئاشقازان يارىسى', 'ئۆسمە'].map(text => [`${text}. ساپ تاللانما`, 'ساپ تاللانما'])
  ];
  for (const [raw, body] of cases) {
    const expected = `${body}\n\n@teklimakancom\n\n${meta.buildSocialHashtags(product).join('\n')}`;
    assert.equal(meta.formatCustomSocialCaption(raw, product), expected, raw);
    assert.equal(browser.module.exports.formatCustomSocialCaption(raw, product), expected, raw);
    assert.equal((expected.match(/@teklimakancom/giu) || []).length, 1);
    assert.equal((expected.match(/#تەكلىماكان_سودا_تورى/gu) || []).length, 1);
  }
});

test('admin publishing blocks pending saves, saves dirty previews first and aborts failed saves', async () => {
  const ids = ['socialProductSelect', 'socialCustomCaptionInput', 'btnSaveSocialCaption', 'btnClearSocialCaption', 'socialPreviewCaption', 'btnSocialPublishNow'];
  const elements = Object.fromEntries(ids.map(id => [id, { value: '', listeners: {}, addEventListener(event, fn) { this.listeners[event] = fn; } }]));
  const item = { ...product, translations: { custom_social_caption_ug: 'ساپ تاللانما' } };
  const requests = [], toasts = [];
  let ready, releaseSave, failSave = false;
  vm.runInNewContext(fs.readFileSync(path.join(root, 'js/admin-social.js'), 'utf8'), {
    window: { showToast: (...args) => toasts.push(args) }, console, confirm: () => true,
    alert: message => { throw new Error(message); },
    document: { addEventListener(event, fn) { ready = fn; }, getElementById: id => elements[id] || null, querySelectorAll: () => [] },
    fetch: async (url, options = {}) => {
      if (url.includes('supabase.co')) return { ok: true, json: async () => [structuredClone(item)] };
      if (!options.method) return { ok: true, json: async () => ({ success: true }) };
      const body = JSON.parse(options.body); requests.push(body);
      if (body.action === 'save_product_caption') {
        await new Promise(resolve => { releaseSave = resolve; });
        return { ok: !failSave, json: async () => ({ success: !failSave, savedCaption: body.caption.trim(), hasCustomCaption: Boolean(body.caption.trim()), previewCaption: body.caption.trim() }) };
      }
      return { ok: true, json: async () => ({ success: true }) };
    }
  });
  ready(); await new Promise(resolve => setImmediate(resolve));
  elements.socialProductSelect.value = item.id;
  elements.socialProductSelect.listeners.change();
  const input = elements.socialCustomCaptionInput;
  const publish = elements.btnSocialPublishNow.listeners.click;
  input.value = 'يېڭى تاللانما'; input.listeners.input();
  const saving = elements.btnSaveSocialCaption.listeners.click();
  await publish();
  assert.equal(requests.length, 1);
  assert.equal(toasts.at(-1)[0], 'خاس تېكىست ساقلىنىۋاتىدۇ، بىر سېكۇنت ساقلاڭ.');
  releaseSave(); await saving;
  input.value = 'يەنە يېڭى تاللانما'; input.listeners.input();
  const publishing = publish();
  assert.equal(requests.at(-1).action, 'save_product_caption');
  assert.equal(requests.filter(r => r.action === 'publish_now').length, 0);
  releaseSave(); await publishing;
  assert.deepEqual(requests.slice(-2).map(r => r.action), ['save_product_caption', 'publish_now']);
  assert.equal(requests.at(-1).product.translations.custom_social_caption_ug, input.value);
  const count = requests.length;
  await publish();
  assert.equal(requests.length, count + 1);
  assert.equal(requests.at(-1).action, 'publish_now');
  failSave = true; input.value = 'ساقلانمىغان'; input.listeners.input();
  const failed = publish(); releaseSave(); await failed;
  assert.equal(requests.at(-1).action, 'save_product_caption');
  assert.equal(requests.filter(r => r.action === 'publish_now').length, 2);
  assert.equal(input.value, 'ساقلانمىغان');
});

test('custom captions retain natural short lines, soften claims and append one safe footer', () => {
  const { meta } = setup();
  const caption = meta.formatCustomSocialCaption('  ساپ تاللانما\r\nقەۋزىيەت. ياخشى!\nچاچ چۈشۈشنى توختىتىدۇ\n@teklimakancom\n#خاس #تاۋار\n', product);
  assert.equal(caption, `ساپ تاللانما\nياخشى!\nچاچنى ئاسراشقا ياردەم بېرىدۇ\n\n@teklimakancom\n\n${meta.buildSocialHashtags(product).join('\n')}`);
  assertSocialHashtags(caption);
  for (const raw of [null, undefined, 12, {}, '', '  ', 'قەۋزىيەت.', '@teklimakancom\n#خاس', 'https://example.com\nWhatsApp +90 555 071 6031\n850 TL\nئۇچۇر (DM)']) {
    assert.equal(meta.formatCustomSocialCaption(raw, product), null, String(raw));
  }
  for (const contact of ['https://example.com', 'www.example.org', 'example.tr', '0555/160/9999', 'تېلېفون: 12345', 'WhatsApp', 'ۋاتساپ', '&#104;ttps://example.net', '850 TL', '€850', 'باھاسى: 850', 'DM']) {
    assert.equal(meta.formatCustomSocialCaption(`ساپ تاللانما ${contact}`, product), meta.formatCustomSocialCaption('ساپ تاللانما', product), contact);
  }
  for (const text of ['ساپ '.repeat(500), 'س'.repeat(1600), 'س'.repeat(1399) + '🌿🌿']) {
    const body = meta.formatCustomSocialCaption(text, product).split('\n\n@')[0];
    assert.ok(body.length <= 1400);
    assert.ok(body.isWellFormed());
    assert.equal(body, body.trim());
  }
});

test('save_product_caption saves and clears only the custom translation key', async () => {
  const neighbors = { ug: { name: 'ئەسلى نام' }, tr: { name: 'remote' }, en: { name: 'remote' }, system_social_settings: { postTime: '20:00' }, system_other: true, share_image_ug: 'card.jpg', share_image_tr: 'other.jpg', last_social_posted_at: 'old', last_push_date: 'old' };
  const ctx = setup({ products: [{ ...product, translations: neighbors }] });
  for (const caption of ['  ساپ تاللانما  ', '', null, undefined, 'قەۋزىيەت.']) {
    const res = await ctx.request('POST', { action: 'save_product_caption', productId: product.id, caption });
    assert.equal(res.statusCode, 200);
    assert.equal(res.data.success, true);
    const trimmed = (caption ?? '').trim();
    assert.equal(res.data.productId, product.id);
    assert.equal(res.data.savedCaption, trimmed);
    assert.equal(res.data.hasCustomCaption, Boolean(trimmed));
    const translations = JSON.parse(JSON.stringify(ctx.rows[0].translations));
    if (trimmed) assert.equal(translations.custom_social_caption_ug, trimmed);
    else assert.equal(Object.hasOwn(translations, 'custom_social_caption_ug'), false);
    delete translations.custom_social_caption_ug;
    assert.deepEqual(translations, neighbors);
    const updated = ctx.rows[0];
    assert.equal(res.data.previewCaption, ctx.meta.formatCustomSocialCaption(trimmed, updated) || ctx.meta.generateSocialCaption(updated));
    assert.deepEqual(Object.keys(JSON.parse(ctx.calls.filter(c => c.method === 'PATCH').at(-1).body)), ['translations']);
  }
});

test('caption saves retry concurrent translations and preserve the latest language and system keys', async () => {
  for (const caption of ['ساپ تاللانما', '']) {
    let attempts = 0;
    const ctx = setup({ products: [{ ...product, translations: { ug: { name: 'ئەسلى' }, custom_social_caption_ug: 'old' } }],
      beforeCaptionPatch(row) {
        if (++attempts === 1) row.translations = { ...row.translations, tr: { name: 'concurrent' }, system_future_key: { enabled: true } };
      } });
    const result = await ctx.meta.saveProductCustomSocialCaption(product.id, caption);
    assert.equal(attempts, 2);
    assert.equal(ctx.calls.filter(call => call.url.includes('&select=id,name,brand,category,description,translations')).length, 2);
    assert.deepEqual(JSON.parse(JSON.stringify(ctx.rows[0].translations)), {
      ug: { name: 'ئەسلى' }, tr: { name: 'concurrent' }, system_future_key: { enabled: true },
      ...(caption ? { custom_social_caption_ug: caption } : {})
    });
    assert.equal(result.hasCustomCaption, Boolean(caption));
  }
});

test('caption saves stop after three conflicts with 409 and preserve competing writes', async () => {
  let attempts = 0;
  const ctx = setup({ beforeCaptionPatch(row) { row.translations = { system_revision: ++attempts }; } });
  await assert.rejects(ctx.meta.saveProductCustomSocialCaption(product.id, 'ساپ تاللانما'), error => {
    assert.equal(error.statusCode, 409);
    assert.equal(error.message, 'مەھسۇلات مەلۇماتى باشقا يەردە تەڭلا يېڭىلانغان، قايتا سىناپ بېقىڭ.');
    return true;
  });
  assert.equal(attempts, 3);
  assert.deepEqual(ctx.rows[0].translations, { system_revision: 3 });
});

test('save_product_caption rejects invalid data before fetching and reports upstream failures', async () => {
  for (const productId of [undefined, null, 12, '', 'a', 'a'.repeat(65), 'p&x', 'p/x', 'p\n']) {
    const ctx = setup();
    assert.equal((await ctx.request('POST', { action: 'save_product_caption', productId, caption: '' })).statusCode, 400);
    assert.equal(ctx.calls.length, 0);
  }
  for (const caption of [123, {}, [], 'س'.repeat(1501)]) {
    const ctx = setup();
    assert.equal((await ctx.request('POST', { action: 'save_product_caption', productId: product.id, caption })).statusCode, 400);
    assert.equal(ctx.calls.length, 0);
  }
  for (const [options, status] of [[{ missing: true }, 404], [{ failRead: true }, 502], [{ failPatch: true }, 502]]) {
    const ctx = setup(options);
    const res = await ctx.request('POST', { action: 'save_product_caption', productId: product.id, caption: 'ساپ تاللانما' });
    assert.equal(res.statusCode, status);
    assert.equal(res.data.success, false);
    if (!options.failPatch) assert.ok(ctx.calls.every(c => c.method !== 'PATCH'));
  }
  const ctx = setup();
  assert.equal((await ctx.meta.saveProductCustomSocialCaption(product.id, '  ' + 'س'.repeat(1500) + '  ')).savedCaption.length, 1500);
});

test('automatic and dry-run publishing use saved captions and empty bodies fall back', async () => {
  for (const dryRun of [false, true]) {
    for (const raw of ['ساپ تاللانما', '', '  ', 'قەۋزىيەت.\nhttps://example.com', '@teklimakancom\n#خاس']) {
      const item = { ...product, translations: { custom_social_caption_ug: raw } };
      const sent = [];
      const ctx = setup({ products: [item], graphRequest: async (url, options) => {
        sent.push(JSON.parse(options.body).caption);
        return { ok: true, json: async () => ({ id: 'photo', post_id: 'post' }) };
      } });
      const result = await ctx.meta.publishToSocialChannels({ dryRun });
      const expected = ctx.meta.formatCustomSocialCaption(raw, item) || ctx.meta.generateSocialCaption(item);
      assert.equal(result.success, true);
      if (dryRun) { assert.equal(result.caption, expected); assert.equal(sent.length, 0); }
      else assert.deepEqual(sent, [expected]);
    }
  }
  const ctx = setup();
  const result = await ctx.meta.publishToSocialChannels({ product: { ...product, translations: { custom_social_caption_ug: 'ساپ تاللانما' } }, customCaption: 'explicit override', dryRun: true });
  assert.equal(result.caption, 'explicit override');
});

test('admin browser IIFE loads, previews, saves and clears per-product custom captions', async () => {
  const html = fs.readFileSync(path.join(root, 'seidiye.html'), 'utf8');
  const editor = html.slice(html.indexOf('<label for="socialCustomCaptionInput"'), html.indexOf('id="btnSocialPublishNow"'));
  assert.match(editor, /id="socialCustomCaptionInput" rows="4" maxlength="1500" dir="rtl" disabled/);
  assert.match(editor, /font: inherit; line-height: 1\.8; text-align: right/);
  for (const label of ['ئاپتوماتىك 6 خىل ئۇسلۇب', 'خاس تېكىستنى ساقلاش', 'ئاپتوماتىكقا قايتۇرۇش']) assert.ok(editor.includes(label));
  assert.doesNotMatch(editor, /\?{2,}|\uFFFD/);
  assert.match(html, /js\/admin-social\.js\?v=20261206_v2/);
  for (const file of ['seidiye.html', 'index.html']) assert.match(fs.readFileSync(path.join(root, file), 'utf8'), /js\/supabase\.js\?v=20261206_v3/);
  const { meta } = setup();
  const item = { ...product, translations: { custom_social_caption_ug: 'ساپ تاللانما', en: { name: 'remote' } } };
  const ids = ['socialProductSelect', 'socialCustomCaptionInput', 'btnSaveSocialCaption', 'btnClearSocialCaption', 'socialCaptionModeBadge', 'socialPreviewCaption'];
  const elements = Object.fromEntries(ids.map(id => [id, { value: '', disabled: false, textContent: '', listeners: {}, addEventListener(event, callback) { this.listeners[event] = callback; } }]));
  const sent = [], toasts = [];
  let ready, failSave = false;
  vm.runInNewContext(fs.readFileSync(path.join(root, 'js/admin-social.js'), 'utf8'), {
    window: { showToast: (...args) => toasts.push(args) }, console,
    document: { addEventListener(event, fn) { ready = fn; }, getElementById: id => elements[id] || null, querySelectorAll: () => [] },
    fetch: async (url, options = {}) => {
      if (url.includes('supabase.co')) return { ok: true, json: async () => [structuredClone(item)] };
      if (!options.method) return { ok: true, json: async () => ({ success: true }) };
      const body = JSON.parse(options.body); sent.push(body);
      const savedCaption = body.caption.trim();
      return { ok: !failSave, json: async () => ({ success: !failSave, savedCaption, hasCustomCaption: Boolean(savedCaption), previewCaption: meta.formatCustomSocialCaption(savedCaption, item) || meta.generateSocialCaption(item) }) };
    }
  });
  ready();
  await new Promise(resolve => setImmediate(resolve));
  const select = elements.socialProductSelect, input = elements.socialCustomCaptionInput;
  assert.equal(input.disabled, true);
  select.value = product.id;
  select.listeners.change();
  assert.equal(input.value, 'ساپ تاللانما');
  assert.equal(input.disabled, false);
  assert.equal(elements.socialCaptionModeBadge.textContent, 'خاس تېكىست ساقلانغان');
  assert.equal(elements.socialPreviewCaption.textContent, meta.formatCustomSocialCaption(input.value, item));
  input.value = 'ياخشى!\nقەۋزىيەت.\nhttps://example.com\n850 TL';
  input.listeners.input();
  assert.equal(elements.socialPreviewCaption.textContent, meta.formatCustomSocialCaption(input.value, item));
  await elements.btnSaveSocialCaption.listeners.click();
  assert.deepEqual(sent[0], { action: 'save_product_caption', productId: product.id, caption: input.value });
  const saved = input.value;
  select.value = ''; select.listeners.change();
  assert.equal(input.disabled, true);
  assert.equal(elements.btnSaveSocialCaption.disabled, true);
  select.value = product.id; select.listeners.change();
  assert.equal(input.value, saved);
  await elements.btnClearSocialCaption.listeners.click();
  assert.equal(sent.at(-1).caption, '');
  assert.equal(input.value, '');
  assert.equal(elements.socialCaptionModeBadge.textContent, 'ئاپتوماتىك 6 خىل ئۇسلۇب');
  assert.equal(elements.socialPreviewCaption.textContent, meta.generateSocialCaption(item));
  select.value = ''; select.listeners.change(); select.value = product.id; select.listeners.change();
  assert.equal(input.value, '');
  failSave = true; input.value = 'ساقلانمىغان';
  await elements.btnSaveSocialCaption.listeners.click();
  assert.equal(toasts.at(-1)[1], 'error');
  assert.equal(input.disabled, false);
  select.listeners.change(); assert.equal(input.value, '');
  assert.equal(toasts.filter(t => t[1] === 'success').length, 2);
});

test('admin daily quota prioritizes sent today over pause and empty days', () => {
  const data = { sentToday: true, record: { product_name: product.name }, settings: { autoPostPaused: true, postDays: [] } };
  assert.deepEqual(dailyQuotaState(data), {
    badge: '<i class="fas fa-check-circle"></i> 1/1 (بۈگۈن چىقتى)',
    text: `مەھسۇلات: ${product.name}`, background: '#dcfce7', color: '#15803d'
  });
  assert.equal(dailyQuotaState({ sentToday: true }).text, 'مەھسۇلات: ئېلان قىلىندى');
});

test('admin daily quota shows paused before checking empty days', () => {
  assert.deepEqual(dailyQuotaState({ settings: { autoPostPaused: true, postDays: [] } }), {
    badge: '<i class="fas fa-pause-circle"></i> ۋاقىتلىق توختىتىلدى',
    text: 'ئاپتوماتىك يوللاش ۋاقىتلىق توختىتىلغان', background: '#fef3c7', color: '#b45309'
  });
});

test('admin daily quota shows no selected days', () => {
  assert.deepEqual(dailyQuotaState({ settings: { postDays: [] } }), {
    badge: '<i class="fas fa-calendar-times"></i> كۈن تاللانمىغان',
    text: 'ھېچقانداق يوللاش كۈنى تاللانمىغان', background: '#f1f5f9', color: '#475569'
  });
});

test('admin daily quota finds Tuesday after Sunday and Saturday after Friday', () => {
  const settings = { postDays: ['2', '4', '6'] };
  const now = new Date('2026-12-05T12:00:00Z');
  assert.deepEqual(dailyQuotaState({ today: '2026-12-06', settings }, now), {
    badge: '<i class="fas fa-calendar-minus"></i> بۈگۈن دەم ئېلىش كۈنى',
    text: 'كېيىنكى نۆۋەت: سەيشەنبە سائەت 19:30', background: '#f1f5f9', color: '#475569'
  });
  assert.equal(dailyQuotaState({ today: '2026-12-04', settings }, now).text,
    'كېيىنكى نۆۋەت: شەنبە سائەت 19:30');
  assert.equal(dailyQuotaState({ today: '2026-12-06', settings: { ...settings, postTime: '20:00' } }, now).text,
    'كېيىنكى نۆۋەت: سەيشەنبە سائەت 20:00');
});

test('admin daily quota shows active Saturday and honors custom times', () => {
  const data = { today: '2026-12-05', settings: { postDays: ['2', '4', '6'] } };
  const now = new Date('2026-12-06T12:00:00Z');
  assert.deepEqual(dailyQuotaState(data, now), {
    badge: '<i class="fas fa-clock"></i> 0/1 (تېخى چىقمىدى)',
    text: 'بۈگۈن سائەت 19:30 دە ئاپتوماتىك چىقىدۇ', background: '#eff6ff', color: '#1d4ed8'
  });
  assert.equal(dailyQuotaState({ ...data, settings: { ...data.settings, postTime: '20:00' } }, now).text,
    'بۈگۈن سائەت 20:00 دە ئاپتوماتىك چىقىدۇ');
});

test('admin daily quota defaults missing days to every day and requires strict sent boolean', () => {
  const now = new Date('2026-12-06T12:00:00Z');
  for (const settings of [undefined, {}, { postDays: undefined }]) {
    assert.equal(dailyQuotaState({ settings, sentToday: 'true' }, now).text,
      'بۈگۈن سائەت 19:30 دە ئاپتوماتىك چىقىدۇ');
  }
  assert.equal(dailyQuotaState({ settings: { autoPostPaused: 1 } }, now).text,
    'ئاپتوماتىك يوللاش ۋاقىتلىق توختىتىلغان');
});

test('admin daily quota falls back to Istanbul weekday for missing or invalid dates', () => {
  // UTC Saturday is already Sunday in Istanbul; invalid calendar dates must not roll over.
  const now = new Date('2026-12-05T22:30:00Z');
  for (const today of [undefined, null, '', 'invalid', '2026-12-5', '2026-13-01', '2026-02-30']) {
    assert.equal(dailyQuotaState({ today, settings: { postDays: ['2', '4', '6'] } }, now).text,
      'كېيىنكى نۆۋەت: سەيشەنبە سائەت 19:30');
  }
});

test('admin browser IIFE renders all daily quota states through existing status loader', async () => {
  const elements = {
    socialQuotaBadge: { innerHTML: '', style: {} },
    socialQuotaText: { textContent: '' }
  };
  let data;
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'js/admin-social.js'), 'utf8'), {
    window, console,
    document: {
      addEventListener() {},
      getElementById: id => elements[id] || null,
      querySelectorAll: () => []
    },
    fetch: async () => ({ ok: true, json: async () => data })
  });
  for (const state of [
    { sentToday: true },
    { settings: { autoPostPaused: true } },
    { settings: { postDays: [] } },
    { today: '2026-12-06', settings: { postDays: ['2', '4', '6'] } },
    { today: '2026-12-05', settings: { postDays: ['2', '4', '6'] } }
  ]) {
    data = state;
    await window.loadSocialStatus();
    const expected = dailyQuotaState(data);
    assert.equal(elements.socialQuotaBadge.innerHTML, expected.badge);
    assert.equal(elements.socialQuotaBadge.style.background, expected.background);
    assert.equal(elements.socialQuotaBadge.style.color, expected.color);
    assert.equal(elements.socialQuotaText.textContent, expected.text);
  }
});

// Isolated modules: no real credentials, filesystem writes, or network access.
function setup({ stored = {}, readOnly = true, failRead = false, failPatch = false, missing = false,
  history = [], products = [product], staticLocal = false, staticRemote = false,
  graphRequest, telegramRequest, beforeCaptionPatch, envOverrides = {} } = {}) {
  let translations = { ug: { name: 'ساقلىنىدىغان نام' }, system_auto_push_paused: true, system_social_settings: stored, system_social_history: history };
  const rows = structuredClone(products);
  const calls = [];
  const writes = [];
  const pushCalls = [];
  const env = { META_PAGE_ACCESS_TOKEN: 'env-secret-token', META_FACEBOOK_PAGE_ID: 'test-page', ...envOverrides };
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
    if (url.startsWith('https://graph.facebook.com/')) {
      assert.ok(graphRequest, 'Meta requests require an explicit mock');
      return graphRequest(url, options);
    }
    if (url.startsWith('https://api.telegram.org/')) {
      assert.ok(telegramRequest, 'Telegram requests require an explicit mock');
      return telegramRequest(url, options);
    }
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
    if (url.includes('&select=id,name,brand,category,description,translations')) {
      const id = decodeURIComponent(url.split('id=eq.')[1].split('&')[0]);
      return { ok: !failRead, json: async () => missing ? [] : structuredClone(rows.filter(p => p.id === id)) };
    }
    if (url.includes('/products?select=')) return { ok: true, json: async () => rows };
    const query = new URL(url).searchParams;
    const row = rows.find(p => query.get('id') === `eq.${p.id}`);
    assert.ok(row, `Unexpected Supabase request: ${url}`);
    if (options.method === 'PATCH') {
      if (query.has('translations')) {
        assert.equal(options.headers.Prefer, 'return=representation');
        assert.equal(query.get('select'), 'id');
        if (beforeCaptionPatch) beforeCaptionPatch(row);
        const condition = query.get('translations');
        const matches = condition === 'is.null' ? row.translations == null
          : condition.startsWith('eq.') && JSON.stringify(row.translations) === condition.slice(3);
        if (!matches) return { ok: true, json: async () => [] };
        if (!failPatch) row.translations = JSON.parse(options.body).translations;
        return { ok: !failPatch, json: async () => [{ id: row.id }] };
      }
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
  assertWebsiteCaption(res.data.caption);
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

test('caption omits current and original prices and points to the official website in Bio', () => {
  const { meta } = setup();
  for (const old_price of [1200, 800]) {
    const caption = meta.generateSocialCaption({ ...product, old_price });
    assertWebsiteCaption(caption);
    assertSocialHashtags(caption);
  }
});

test('generated captions preserve quantities while stripping currency and labeled prices', () => {
  const { meta } = setup();
  const quantities = ['(500g)', '(25ml)', '%100', '30 دانە', '1 كىلوگرام'];
  const prices = ['₺850', '900₺', '1,200 TL', '$25', 'باھاسى: 950',
    '€ 12.50', '£30', '40 TRY', '50 USD', '60 EUR', '70 لىرا',
    '80 tl', 'ئەسلى باھاسى： 990', '₺', '$', '€', '£'];
  for (const field of ['name', 'description']) {
    for (const translated of [false, true]) {
      for (const price of prices) {
        const clean = `ساپ مەھسۇلات ${quantities.join(' ')}`;
        const copy = `${clean} ${price}`;
        const input = translated
          ? { ...product, translations: { ug: { [field]: copy } } }
          : { ...product, [field]: copy };
        const expected = translated
          ? { ...product, translations: { ug: { [field]: clean } } }
          : { ...product, [field]: clean };
        const caption = meta.generateSocialCaption(input, { styleIndex: 0 });
        // Hashtags are derived separately from the original catalog name.
        assert.equal(caption.split('@teklimakancom')[0],
          meta.generateSocialCaption(expected, { styleIndex: 0 }).split('@teklimakancom')[0], `${field}: ${price}`);
        assert.doesNotMatch(caption, /[₺$€£]|850|900|1,200|950|12\.50|990/u);
        for (const quantity of quantities) assert.ok(caption.includes(quantity), quantity);
      }
    }
  }
});

function assertWebsiteCaption(caption) {
  assert.match(caption, /بىيو \(Bio\) دىكى رەسمىي تور بېكىتىمىزدە|بىيو \(Bio\) دىكى رەسمىي تور بېكىتىمىزدىن كۆرەلەيسىز/u);
  assert.doesNotMatch(caption, /₺|💰|850|1,?200|800|DM|ئۇچۇر \(DM\)/iu);
  assertContactFree(caption);
}

function assertContactFree(caption) {
  assert.doesNotMatch(caption, /https?:\/\/|www\.|whats\s*app/i);
  assert.doesNotMatch(caption, /(?:[\p{L}\p{N}_-]+\.)+[a-z]{2,}|\.(?:com|net|org|online|tr)\b/iu);
  assert.doesNotMatch(caption, /\+?\p{Nd}(?:[\s().-]*\p{Nd}){6,}/u);
  assert.doesNotMatch(caption, /<[^>]*>/);
}

const riskyHashtags = /دورا|دورىلار|دورىلىق|شىپا|شىپالىق|داۋالاش|داۋالايدۇ|تېبابەت|تېبابىتى|تىبابەت|تىبابىتى|كېسەللىك|كېسەل|ئاغرىق|ھەيىز|سۈيدۈك|جاراھەت/u;

function assertSocialHashtags(caption) {
  const lines = caption.split('\n');
  const mention = lines.indexOf('@teklimakancom');
  assert.ok(mention >= 0);
  assert.equal(lines[mention - 1], '');
  assert.equal(lines[mention + 1], '');
  const tags = lines.filter(line => line.startsWith('#'));
  assert.equal(tags.length, 5);
  assert.equal(new Set(tags).size, 5);
  assert.deepEqual(lines.slice(mention + 2), tags);
  assert.equal(tags[0], '#تەكلىماكان_سودا_تورى');
  assert.equal(tags[1], '#تەكلىماكان_سودا_بازىرى');
  for (const tag of tags) {
    assert.match(tag, /^#[؀-ۿ]+(?:_[؀-ۿ]+)*$/u);
    assert.doesNotMatch(tag, /[^#_\p{L}]|\p{Script=Latin}|\p{N}/u);
    assert.doesNotMatch(tag, riskyHashtags);
    assert.ok(tag.length <= 35, tag);
  }
  assertContactFree(caption);
  return tags;
}

test('hashtags derive two product searches, prefer translations and retain category on line five', () => {
  const { meta } = setup();
  for (const [name, category, searches, categoryTag] of [
    ['تەبىئىي ئەنجۈر ئۇرۇقى مېيى (25ml)', 'ماي', ['#ئەنجۈر_ئۇرۇقى_مېيى', '#ئەنجۈر_مېيى'], '#تەبىئىي_مايلار'],
    ['پىننە گۈلقەنتى', 'گۈلقەنت', ['#پىننە_گۈلقەنتى', '#گۈلقەنتى'], '#تەبىئىي_گۈلقەنت'],
    ['تۇرپان تەبىئىي يېشىل ئۈزۈمى (500g)', 'مېۋە', ['#تۇرپان_يېشىل_ئۈزۈمى', '#تۇرپان_ئۈزۈمى'], '#قۇرۇق_يەل_يېمىش']
  ]) {
    for (const translated of [false, true]) {
      const input = translated
        ? { ...product, name: 'ignored', category: 'ignored', translations: { ug: { name, category } } }
        : { ...product, name, category };
      const tags = assertSocialHashtags(meta.generateSocialCaption(input));
      assert.deepEqual(tags.slice(2, 4), searches);
      assert.equal(tags[4], categoryTag);
      assert.deepEqual(Array.from(meta.buildSocialHashtags(input)), tags);
    }
  }
});

test('all category mappings and risky, empty, long and duplicate names produce five safe unique tags', () => {
  const { meta } = setup();
  const categories = [
    ['قۇرۇق يەل-يېمىش', '#قۇرۇق_يەل_يېمىش'], ['بادام', '#قۇرۇق_يەل_يېمىش'],
    ['چاي', '#تەبىئىي_ئۆسۈملۈك'], ['ئۆسۈملۈك', '#تەبىئىي_ئۆسۈملۈك'],
    ['گۈزەللىك پەرۋىش چاچ تېرە', '#تەبىئىي_پەرۋىش'], ['قامۇس كىتاب', '#مەدەنىيەت_مىراسى'],
    ['تېبابەت تىبابەت مەجۈن سوقماق', '#ئەنئەنىۋى_مەھسۇلات'],
    ['Geleneksel Şifa Ürünleri', '#ئەنئەنىۋى_مەھسۇلات'], ['Doğal Bitkisel Yağlar', '#تەبىئىي_مايلار'],
    ['ياغ', '#تەبىئىي_مايلار'], ['', '#مىللىي_مەھسۇلات']
  ];
  const names = ['', 'ماي', 'تەبىئىي مايلار', 'تەكلىماكان سودا تورى', 'ئۇيغۇر مەھسۇلاتى',
    'دورا شىپا تېبابەت شىپالىق دورىلار دورىلىق داۋالاش داۋالايدۇ تىبابەت كېسەللىك كېسەل ئاغرىق ھەيىز سۈيدۈك جاراھەت',
    'Geleneksel Şifa Ürünleri Doğal Bitkisel Yağlar 123', 'ئا'.repeat(50),
    'تەبىئىي ساپ ئەسلى ئەنئەنىۋى خۇشپۇراق پىننە گۈلقەنتى (30 دانە) (5L) 500g ٢٥ml !،؛'];
  for (const [category, expected] of categories) {
    for (const name of names) {
      const tags = assertSocialHashtags(meta.generateSocialCaption({ ...product, name, category }));
      assert.equal(tags[4], expected);
    }
  }
  const tags = Array.from(meta.buildSocialHashtags({ name: names.at(-1) }));
  assert.deepEqual(tags.slice(2, 4), ['#پىننە_گۈلقەنتى', '#گۈلقەنتى']);
});

test('hashtag stripping handles unmatched opening brackets in under 50ms', () => {
  const { buildSocialHashtags } = setup().meta;
  buildSocialHashtags({ ...product, name: 'بادام (25) （25） [25]' });
  for (const opener of ['(', '（', '[']) {
    const input = { ...product, name: opener.repeat(32000) };
    // Warm each character representation before measuring steady-state matching.
    buildSocialHashtags(input);
    const start = performance.now();
    const tags = buildSocialHashtags(input);
    const elapsed = performance.now() - start;
    assert.ok(elapsed < 50, `32000 ${opener} characters took ${elapsed.toFixed(2)}ms`);
    assert.equal(tags.length, 5);
  }
  assert.deepEqual(Array.from(buildSocialHashtags({ ...product, name: 'بادام (چىلان) （چىلان） [چىلان]' })).slice(2, 4),
    ['#بادام', '#تەبىئىي_بادام']);
});

test('single-word hashtags remain product-specific and combine both category fields', () => {
  const { buildSocialHashtags } = setup().meta;
  for (const name of ['بادام', 'چىلان', 'قەلەمپۇر', 'مادداتۇلھايات']) {
    for (const category of ['', 'مەھسۇلات']) {
      const input = { ...product, category: 'قۇرۇق يەل-يېمىش', translations: { ug: { name, category } } };
      const tags = Array.from(buildSocialHashtags(input));
      assert.deepEqual(tags.slice(2, 4), ['#' + name, '#تەبىئىي_' + name]);
      assert.equal(tags[4], '#قۇرۇق_يەل_يېمىش');
    }
  }
  // The shorter prefix still fits when the preferred tag exceeds the length limit.
  const name = 'ئا'.repeat(14);
  assert.deepEqual(Array.from(buildSocialHashtags({ ...product, name })).slice(2, 4), ['#' + name, '#ئەلا_' + name]);
});

test('medical conditions cannot become hashtags', () => {
  const { buildSocialHashtags } = setup().meta;
  for (const condition of ['قەۋزىيەت', 'راك', 'يۆتەل']) {
    for (const name of [condition, 'بادام ' + condition]) {
      const tags = Array.from(buildSocialHashtags({ ...product, name }));
      assert.equal(tags.length, 5);
      assert.ok(tags.every(tag => !tag.includes(condition)));
    }
  }
});

test('social medical phrasing is softened naturally without a disclaimer footer', () => {
  const { meta } = setup();
  for (const [text, expected] of [
    ...['تەبىئىي شىپالىق خام دورا', 'شىپالىق خام دورا', 'خام دورا'].map(text => [text, 'تەبىئىي ئۆسۈملۈك تەركىبلىرى']),
    ...['دورىلىق', 'دورىلار', 'دورا'].map(text => [text, 'تەبىئىي ئۆسۈملۈك']),
    ['تەبىئىي شىپا', 'تەبىئىي تاللانما'], ['شىپالىق', 'ئەنئەنىۋى تەبىئىي'],
    ...['داۋالايدۇ', 'ساقايتىدۇ'].map(text => [text, 'ئاسراشقا ياردەم بېرىدۇ']),
    ...['داۋالاش', 'ساقايتىش'].map(text => [text, 'ئاسراش']),
    ['چاچ چۈشۈشنى توختىتىش', 'چاچنى ئاسراش ۋە قۇۋۋەتلەش'],
    ['تېرە كۆيۈكى ۋە جاراھەتلەرنى ئەسلىگە كەلتۈرۈشكە', 'تېرىنى ئاسراش ۋە يۇمشىتىشقا'],
    ...['جاراھەتلەرنى', 'جاراھەتنى'].map(text => [text, 'تېرىنى']),
    ['جاراھەت', 'تېرە'],
    ['جاراھەتنى ساقايتىدۇ.', 'تېرىنى ئاسراشقا ياردەم بېرىدۇ.'],
    ['چاچ چۈشۈشنى توختىتىدۇ.', 'چاچنى ئاسراشقا ياردەم بېرىدۇ.'],
    ['تۈگىتىپ', 'پەسەيتىشكە ياردەم بېرىپ'],
    ...['كېسەللىكلىرىنى', 'كېسەللىكنى', 'كېسەللىك'].map(text => [text, 'بىئاراملىقنى'])
  ]) assert.equal(meta.softenSocialMedicalClaims(text), expected);
  const fallback = 'ئەنئەنىۋى ئۇسۇلدا تاللانغان ساپ ۋە تەبىئىي مىللىي مەھسۇلات، كۈندىلىك تۇرمۇش ۋە ئاسراش ئۈچۈن ئېسىل تاللانما.';
  const safe = 'كۈندىلىك تۇرمۇش ئۈچۈن ئېسىل تاللانما.';
  for (const clinical of ['ھەيىز', 'سۈيدۈك', 'قاننى سۇيۇلدۇرۇپ', 'قان تومۇرلاردىكى', 'ئۇيۇشۇپ قالغان',
    'سوزۇلما قۇرۇق يۆتەل', 'قەۋزىيەت', 'ئاغرىقىنى پەسەيتىدۇ', 'كۆز قاراڭغۇلىشىش']) {
    assert.equal(meta.softenSocialMedicalClaims(`${clinical}.`), fallback);
    assert.equal(meta.softenSocialMedicalClaims(`${clinical}. ساپ.`), fallback);
    assert.equal(meta.softenSocialMedicalClaims(`${clinical}. ${safe}`), safe);
    assert.equal(meta.softenSocialMedicalClaims(`${safe} ${clinical}.`), safe);
    const caption = meta.generateSocialCaption({ ...product, description: `${clinical}. خام دورا داۋالايدۇ ساقايتىدۇ.` });
    assert.doesNotMatch(caption, /خام دورا|داۋالايدۇ|ساقايتىدۇ|ھەيىز|سۈيدۈك|قاننى سۇيۇلدۇرۇپ|بۇنى يېزىشنىڭ ھاجىتى يوق|دىئاگنوز|دوختۇر/u);
    assertSocialHashtags(caption);
  }
  assert.equal(meta.softenSocialMedicalClaims(' ، خام دورا ،، : '), 'تەبىئىي ئۆسۈملۈك تەركىبلىرى');
});

test('social brands reject Latin and medical names after sanitizing contacts', () => {
  const { meta } = setup();
  for (const brand of ['', 'Teklimakan Online', 'تەكلىماكان شىپا', 'تېبابىتى', 'تېبابەت', 'تىبابىتى', 'تىبابەت', 'دورا', 'Şifa', 'https://example.com']) {
    assert.equal(meta.normalizeSocialBrand(brand), 'تەكلىماكان سۇپىسى');
    for (const translated of [false, true]) {
      const input = translated ? { ...product, translations: { ug: { brand } } } : { ...product, brand };
      assert.match(meta.generateSocialCaption(input), /🏷️ ماركىسى: تەكلىماكان سۇپىسى\n/u);
    }
  }
  assert.equal(meta.normalizeSocialBrand('تەكلىماكان https://example.com +90 555 071 6031'), 'تەكلىماكان');
});

test('social product queries include the caption and hashtag fields', async () => {
  const ctx = setup();
  await ctx.meta.getNextSocialRotationalProduct();
  assert.equal(new URL(ctx.calls[0].url).searchParams.get('select'), 'id,name,brand,category,description,price,old_price,stock,image,translations');
  const source = fs.readFileSync(path.join(root, 'js/admin-social.js'), 'utf8');
  assert.ok(source.includes('select=id,name,brand,category,price,image,translations&'));
});

test('all six styles are distinct and keep every caption field free of contacts, prices and DM', () => {
  const { meta } = setup();
  assert.equal(meta.SOCIAL_CAPTION_STYLE_COUNT, 6);
  const input = { ...product, translations: { ug: {
    name: 'بادام https://example.com +90 555 160 9999 850₺ ئۇچۇر (DM)',
    brand: 'تەكلىماكان www.example.org 1200₺ DM',
    description: 'خام دورا داۋالايدۇ. WhatsApp: 5551600 example.com ١٢٠٠₺ DM ئۇچۇر (DM)'
  } } };
  const captions = Array.from({ length: 6 }, (_, styleIndex) => meta.generateSocialCaption(input, { styleIndex }));
  assert.equal(new Set(captions).size, 6);
  assert.equal(new Set(captions.map(caption => caption.split('\n')[0])).size, 6);
  assert.equal(captions[1].split('\n')[0], 'بۈگۈن بادام بىلەن تونۇشۇپ باقايلى.');
  for (const caption of captions) {
    assertWebsiteCaption(caption);
    assert.doesNotMatch(caption, /\p{N}|₺|DM|داۋالايدۇ|خام دورا|دىئاگنوز|دوختۇر/iu);
    assert.deepEqual(assertSocialHashtags(caption), Array.from(meta.buildSocialHashtags(input)));
    assert.doesNotMatch(caption.replace('@teklimakancom', '').replace('(Bio)', ''), /\p{Script=Latin}/u);
  }
});

test('style selection wraps explicit indices and deterministically varies by product and Istanbul date', () => {
  const { meta } = setup();
  const caption = options => meta.generateSocialCaption(product, options);
  assert.equal(caption({ styleIndex: -1 }), caption({ styleIndex: 5 }));
  assert.equal(caption({ styleIndex: 12 }), caption({ styleIndex: 0 }));
  assert.equal(caption(), caption({ date: meta.getIstanbulDateString() }));
  assert.equal(caption({ styleIndex: 1.5, date: '2026-12-01' }), caption({ date: '2026-12-01' }));
  const dates = Array.from({ length: 6 }, (_, i) => `2026-12-0${i + 1}`);
  const dateCaptions = dates.map(date => caption({ date }));
  assert.equal(new Set(dateCaptions).size, 6);
  assert.deepEqual(dates.map(date => caption({ date })), dateCaptions);
  const products = Array.from({ length: 6 }, (_, i) => ({ ...product, id: `PRD-${i}` }));
  const productCaptions = products.map(p => meta.generateSocialCaption(p, { date: dates[0] }));
  assert.equal(new Set(productCaptions).size, 6);
  assert.deepEqual(products.map(p => meta.generateSocialCaption(p, { date: dates[0] })), productCaptions);
});

test('safety brake recognizes all specified codes and messages but excludes transient failures', () => {
  const { isMetaSafetyBrakeError } = setup().meta;
  for (const errorCode of [4, 10, 17, 32, 190, 200, 368, 613, 2207050, 2207051]) {
    assert.equal(isMetaSafetyBrakeError({ success: false, errorCode }), true);
    assert.equal(isMetaSafetyBrakeError({ success: true, errorCode }), false);
  }
  for (const error of ['Restricted', 'blocked', 'policy', 'community standards', 'spam', 'suspended',
    'limit reached', 'permission', 'kısıtlama', 'yasaklı', 'Action blocked',
    'Error validating access token: Session has expired', 'Session has expired', 'OAuth error']) {
    assert.equal(isMetaSafetyBrakeError({ success: false, error }), true, error);
  }
  for (const error of ['getaddrinfo ENOTFOUND policy.example.com', 'ECONNRESET policy.example.com',
    'ETIMEDOUT policy.example.com', 'EAI_AGAIN policy.example.com', 'fetch failed policy.example.com']) {
    for (const errorCode of [null, undefined]) {
      assert.equal(isMetaSafetyBrakeError({ success: false, errorCode, error }), false, error);
    }
    assert.equal(isMetaSafetyBrakeError({ success: false, errorCode: 190, error }), true, error);
  }
  for (const result of [null, undefined, {}, { errorCode: 368 },
    ...['ETIMEDOUT', 'fetch failed', '500 server hiccup'].map(error => ({ success: false, error }))]) {
    assert.equal(isMetaSafetyBrakeError(result), false);
  }
});

test('Facebook and both Instagram failure stages preserve Graph error codes and subcodes', async () => {
  for (const stage of ['facebook', 'container', 'publish']) {
    const ctx = setup({ graphRequest: async url => {
      if (stage === 'publish' && url.endsWith('/media')) return { ok: true, json: async () => ({ id: 'container' }) };
      return { ok: false, status: 400, json: async () => ({ error: { message: 'denied', code: 190, error_subcode: 463 } }) };
    } });
    const args = { imageUrl: 'https://teklimakan.com/card.jpg', caption: 'سىناق', pageId: 'page', instagramId: 'ig', accessToken: 'test' };
    const result = await (stage === 'facebook' ? ctx.meta.publishToFacebookPage(args) : ctx.meta.publishToInstagram(args));
    assert.equal(result.success, false);
    assert.equal(result.error, 'denied');
    assert.equal(result.errorCode, 190);
    assert.equal(result.errorSubcode, 463);
  }
});

const telegramEnv = { TELEGRAM_BOT_TOKEN: 'test-bot-secret', TELEGRAM_TARGET_CHAT_ID: 'test-chat', META_INSTAGRAM_ACCOUNT_ID: 'test-ig' };
const blockedGraph = async () => ({ ok: false, status: 400, json: async () => ({
  error: { code: 368, error_subcode: 99, message: 'Action blocked: community standards <policy> & test-bot-secret env-secret-token' }
}) });

test('Meta HTTP 400 code 368 durably pauses posting and sends an escaped Telegram HTML alert', async () => {
  const ctx = setup({ envOverrides: telegramEnv, graphRequest: blockedGraph,
    telegramRequest: async () => ({ ok: true, json: async () => ({ ok: true }) }) });
  const result = await ctx.meta.publishToSocialChannels({ product: { ...product, name: 'سىناق <تاۋار> &' }, force: true });
  assert.equal(result.success, false);
  assert.equal(result.safetyBrakeTriggered, true);
  assert.equal(result.safetyBrakeAlertSent, true);
  for (const platform of ['facebook', 'instagram']) {
    assert.equal(result[platform].errorCode, 368);
    assert.equal(result[platform].errorSubcode, 99);
  }
  assert.equal(ctx.translations().system_social_settings.autoPostPaused, true);
  assert.equal(ctx.translations().ug.name, 'ساقلىنىدىغان نام');
  assert.equal(ctx.translations().system_auto_push_paused, true);
  const patches = ctx.calls.filter(call => call.method === 'PATCH');
  assert.equal(patches.length, 1);
  assert.equal(JSON.parse(patches[0].body).translations.system_social_settings.autoPostPaused, true);
  const alerts = ctx.calls.filter(call => call.url.startsWith('https://api.telegram.org/'));
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].url, `https://api.telegram.org/bot${telegramEnv.TELEGRAM_BOT_TOKEN}/sendMessage`);
  const alert = JSON.parse(alerts[0].body);
  assert.equal(alert.parse_mode, 'HTML');
  assert.equal(alert.chat_id, telegramEnv.TELEGRAM_TARGET_CHAT_ID);
  assert.match(alert.text, /فېيسبۇك/);
  assert.match(alert.text, /ئىنستاگرام/);
  assert.match(alert.text, /سىناق &lt;تاۋار&gt; &amp;/);
  assert.match(alert.text, /PRD-TEST/);
  assert.match(alert.text, /Action blocked: community standards &lt;policy&gt; &amp;/);
  assert.match(alert.text, /autoPostPaused: true/);
  assert.doesNotMatch(alerts[0].body + JSON.stringify(patches), /test-bot-secret|env-secret-token/);
  assert.equal(ctx.writes.length, 0);
});

test('a restriction on one platform still pauses after a successful post on the other', async () => {
  const ctx = setup({ envOverrides: telegramEnv, graphRequest: async url => url.endsWith('/photos')
    ? { ok: true, json: async () => ({ id: 'fb-photo', post_id: 'fb-post' }) }
    : blockedGraph(), telegramRequest: async () => ({ ok: true, json: async () => ({ ok: true }) }) });
  const result = await ctx.meta.publishToSocialChannels({ product, force: true });
  assert.equal(result.success, true);
  assert.equal(result.safetyBrakeTriggered, true);
  assert.equal(ctx.translations().system_social_settings.autoPostPaused, true);
  assert.equal(ctx.translations().system_social_history[0].facebook_post_id, 'fb-post');
  const alert = JSON.parse(ctx.calls.find(call => call.url.includes('api.telegram.org')).body);
  assert.match(alert.text, /ئىنستاگرام/);
  assert.doesNotMatch(alert.text, /فېيسبۇك/);
  const paused = await ctx.meta.publishToSocialChannels({ product });
  assert.equal(paused.paused, true);
  assert.equal(paused.safetyBrakeTriggered, false);
});

test('successful publication does not pause or send alerts', async () => {
  const ctx = setup({ graphRequest: async () => ({ ok: true, json: async () => ({ id: 'fb-photo' }) }) });
  const result = await ctx.meta.publishToSocialChannels({ product, force: true });
  assert.equal(result.success, true);
  assert.equal(result.safetyBrakeTriggered, false);
  assert.equal(ctx.translations().system_social_settings.autoPostPaused, undefined);
  assert.ok(ctx.calls.every(call => !call.url.includes('api.telegram.org')));
});

test('transient fetch failures do not pause posting or send Telegram alerts', async () => {
  const ctx = setup({ envOverrides: telegramEnv, graphRequest: async () => { throw new Error('fetch failed'); } });
  const result = await ctx.meta.publishToSocialChannels({ product, force: true });
  assert.equal(result.safetyBrakeTriggered, false);
  assert.equal(result.safetyBrakeAlertSent, false);
  assert.equal(ctx.translations().system_social_settings.autoPostPaused, undefined);
  assert.equal(ctx.calls.filter(call => call.method === 'PATCH' || call.url.includes('api.telegram.org')).length, 0);
});

test('brake response survives persistence and Telegram failures, and missing alert credentials skip safely', async () => {
  for (const options of [
    {},
    { envOverrides: { TELEGRAM_BOT_TOKEN: 'test-bot-secret' } },
    { envOverrides: { TELEGRAM_TARGET_CHAT_ID: 'test-chat' } },
    { envOverrides: telegramEnv, telegramRequest: async () => { throw new Error('secret URL must not escape'); } },
    { envOverrides: telegramEnv, telegramRequest: async () => ({ ok: false }) },
    { envOverrides: telegramEnv, telegramRequest: async () => ({ ok: true, json: async () => ({ ok: false }) }) }
  ]) {
    const ctx = setup({ ...options, failPatch: true, graphRequest: blockedGraph });
    const result = await ctx.meta.publishToSocialChannels({ product, force: true });
    assert.equal(result.safetyBrakeTriggered, true);
    assert.equal(result.safetyBrakeAlertSent, false);
    assert.equal(ctx.calls.filter(call => call.method === 'PATCH').length, 1);
    if (!options.telegramRequest) assert.ok(ctx.calls.every(call => !call.url.includes('api.telegram.org')));
  }
});

test('dry run never triggers the brake or dispatches even with policy failures configured', async () => {
  const ctx = setup({ envOverrides: telegramEnv, graphRequest: blockedGraph });
  const result = await ctx.meta.publishToSocialChannels({ product, force: true, dryRun: true });
  assert.equal(result.safetyBrakeTriggered, false);
  assert.ok(ctx.calls.every(call => !call.method && call.url.includes('/rest/v1/')));
});

test('first social caption style has warm Uyghur copy without links or contacts', () => {
  const caption = setup().meta.generateSocialCaption(product, { styleIndex: 0 });
  assert.equal(caption, [
    '✨ بۈگۈنكى ئېسىل تاللانما: سىناق تاۋار',
    '🏷️ ماركىسى: تەكلىماكان سۇپىسى',
    '',
    '🌿 ئالاھىدىلىكى:',
    'ئەنئەنىۋى ئۇسۇلدا تاللانغان ساپ ۋە تەبىئىي مىللىي مەھسۇلات، كۈندىلىك تۇرمۇش ۋە ئاسراش ئۈچۈن ئېسىل تاللانما.',
    '',
    '🛒 تەپسىلاتى ۋە نۆۋەتتىكى باھاسى بىيو (Bio) دىكى رەسمىي تور بېكىتىمىزدە.',
    '',
    'كېيىن تەپسىلىي كۆرۈش ئۈچۈن ساقلاپ قويۇڭ.',
    '',
    '@teklimakancom',
    '',
    '#تەكلىماكان_سودا_تورى',
    '#تەكلىماكان_سودا_بازىرى',
    '#سىناق_تاۋار',
    '#تاۋار',
    '#مىللىي_مەھسۇلات'
  ].join('\n'));
  assertWebsiteCaption(caption);
  assertSocialHashtags(caption);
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
  for (const field of ['name', 'brand', 'description', 'category']) {
    for (const translated of [false, true]) {
      for (const contact of contacts) {
        const fields = { [field]: `<b>ساپ</b>  ${contact}\n  <em>مەھسۇلات</em>` };
        const input = translated
          ? { ...product, [field]: 'ئىشلىتىلمەيدىغان تېكىست', translations: { ug: fields } }
          : { ...product, ...fields };
        const caption = meta.generateSocialCaption(input);
        assertContactFree(caption);
        if (field !== 'category') assert.ok(caption.includes('ساپ مەھسۇلات'), `${field}: ${contact}`);
        assertSocialHashtags(caption);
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
  assert.match(empty.split('\n')[0], /تەبىئىي مەھسۇلات/);
  assert.match(empty, /ماركىسى: تەكلىماكان سۇپىسى/);
  assert.match(empty, /ئەنئەنىۋى ئۇسۇلدا تاللانغان ساپ ۋە تەبىئىي مىللىي مەھسۇلات/);
  const long = meta.generateSocialCaption({ ...product, description: `${unsafe} ${'ساپ '.repeat(100)} ${unsafe}` });
  assertContactFree(long);
  const description = long.split('\n')[4];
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

test('admin preview and static placeholder omit prices, DM and contacts', () => {
  const source = fs.readFileSync(path.join(root, 'js/admin-social.js'), 'utf8');
  const helper = source.slice(source.indexOf('  function decodeSocialEntities('), source.indexOf('  // 11.'));
  // The browser cannot import the server module; keep both implementations identical.
  const server = fs.readFileSync(path.join(root, 'lib/meta-service.js'), 'utf8');
  assert.equal(helper.slice(0, helper.indexOf('  function updateSocialPreview()')).replace(/^  /gm, '').trimEnd(),
    server.slice(server.indexOf('function decodeSocialEntities('), server.indexOf('function generateSocialCaption(')).trimEnd());
  const select = { value: '' };
  const caption = { textContent: '' };
  const title = { textContent: '' };
  const sandbox = {
    allProducts: [product],
    document: { getElementById: id => id === 'socialProductSelect' ? select : id === 'socialPreviewCaption' ? caption : id === 'socialPreviewTitle' ? title : null }
  };
  vm.runInNewContext(`${helper}; updateSocialPreview();`, sandbox);
  assert.equal(caption.textContent, 'سۈرەت ۋە تونۇشتۇرۇش تېكىستى (ئۇلانمىسىز، باھاسىز) Meta گە دەل ۋاقتىدا چىقىرىلىدۇ.');
  const html = fs.readFileSync(path.join(root, 'seidiye.html'), 'utf8');
  const placeholder = html.match(/<span id="socialPreviewCaption">([^<]*)<\/span>/)[1];
  assert.equal(placeholder, caption.textContent);
  for (const text of [placeholder, caption.textContent]) {
    assert.doesNotMatch(text, /₺|💰|\p{N}|DM|ئۇچۇر \(DM\)/iu);
    assertContactFree(text);
  }
  assert.equal(title.textContent, 'بۈگۈنكى تاللانغان تاۋار ئاپتوماتىك قاچىلىنىدۇ');
  select.value = product.id;
  vm.runInNewContext('updateSocialPreview();', sandbox);
  assert.equal(caption.textContent, '🛒 تەپسىلاتى ۋە نۆۋەتتىكى باھاسى بىيو (Bio) دىكى رەسمىي تور بېكىتىمىزدە.\n\n@teklimakancom\n\n#تەكلىماكان_سودا_تورى\n#تەكلىماكان_سودا_بازىرى\n#سىناق_تاۋار\n#تاۋار\n#مىللىي_مەھسۇلات');
  assertSocialHashtags(caption.textContent);
  assertWebsiteCaption(caption.textContent);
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
  for (const category of ['دورا شىپا تېبابەت', 'Geleneksel Şifa Ürünleri', 'Doğal Bitkisel Yağlar']) {
    const selected = { ...product, translations: { ug: {
      name: 'تەبىئىي ئەنجۈر ئۇرۇقى مېيى (25ml) شىپا دورا https://example.com +90 555 071 6031',
      category
    } } };
    sandbox.allProducts = [selected];
    vm.runInNewContext('updateSocialPreview();', sandbox);
    const tags = assertSocialHashtags(caption.textContent);
    assert.deepEqual(tags, Array.from(setup().meta.buildSocialHashtags(selected)));
    assert.deepEqual(tags.slice(2, 4), ['#ئەنجۈر_ئۇرۇقى_مېيى', '#ئەنجۈر_مېيى']);
    assertContactFree(title.textContent);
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
  assertWebsiteCaption(res.data.caption);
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
