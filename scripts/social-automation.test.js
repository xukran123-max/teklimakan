const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const product = { id: 'PRD-TEST', name: 'سىناق تاۋار', price: 850, old_price: 1200 };

// Isolated modules: no real credentials, filesystem writes, or network access.
function setup({ stored = {}, readOnly = true, failRead = false, failPatch = false, missing = false } = {}) {
  let translations = { ug: { name: 'ساقلىنىدىغان نام' }, system_auto_push_paused: true, system_social_settings: stored };
  const calls = [];
  const writes = [];
  const pushCalls = [];
  const env = { META_PAGE_ACCESS_TOKEN: 'env-secret-token', META_FACEBOOK_PAGE_ID: 'test-page' };
  const fakeFs = {
    existsSync: () => true,
    readFileSync: () => JSON.stringify({ accessToken: 'local-secret-token' }),
    writeFileSync(file, body) {
      writes.push({ file, body });
      if (readOnly) throw Object.assign(new Error('read-only filesystem'), { code: 'EROFS' });
    }
  };
  const fetch = async (url, options = {}) => {
    calls.push({ url, ...options });
    assert.ok(url.includes('/rest/v1/'), 'Only mocked Supabase requests are allowed');
    if (url.endsWith('/products?id=eq.PRD-226')) {
      if (options.method === 'PATCH') {
        if (!failPatch) translations = JSON.parse(options.body).translations;
        return { ok: !failPatch };
      }
      return { ok: !failRead, json: async () => missing ? [] : [{ translations }] };
    }
    assert.ok(url.includes('/push_broadcast_logs?'));
    assert.equal(options.method, undefined, 'Dry runs must never write broadcast logs');
    return { ok: true, json: async () => [] };
  };
  function load(relative, dependencies) {
    const module = { exports: {} };
    vm.runInNewContext(fs.readFileSync(path.join(root, relative), 'utf8'), {
      module, exports: module.exports, __dirname: path.dirname(path.join(root, relative)),
      require(name) {
        assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
        return dependencies[name];
      },
      process: { env }, fetch, console: { warn() {}, error() {} }, Intl, Date, setTimeout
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
  return { meta, request, calls, writes, pushCalls, translations: () => translations };
}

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
    { path: '/api/daily-broadcast?action=push_only', schedule: '30 17 * * *' }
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
