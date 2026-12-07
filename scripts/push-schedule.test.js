const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const allDays = ['1', '2', '3', '4', '5', '6', '0'];
const monday = new Date('2026-12-06T21:30:00Z');
const neighbors = { ug: { name: 'تاۋار' }, tr: { name: 'remote' }, en: { name: 'remote' },
  ug_reviews: [{ text: 'ياخشى' }], custom_social_caption_ug: 'ساپ تاللانما',
  system_social_settings: { days: ['2'], postTime: '20:00' }, system_social_paused: true };

function setup({ settings = {}, carrier = true, conflict = 0, conflictTranslations = {}, firebase = false, patchFailure = false, representation } = {}) {
  const rows = [{ id: 'PRD-1', name: 'تاۋار', stock: 5, price: 100, image: 'images/product.jpg', translations: {} }];
  if (carrier) rows.push({ id: 'PRD-226', name: 'تەڭشەك', stock: 0, translations: { ...structuredClone(neighbors), ...settings } });
  else Object.assign(rows[0].translations, settings);
  const calls = [];
  let patches = 0;
  const context = {
    module: { exports: {} }, __dirname: path.join(root, 'lib'), Buffer, URLSearchParams,
    console: { warn() {}, error() {} }, process: { env: firebase ? { FIREBASE_SERVICE_ACCOUNT_KEY: JSON.stringify({ project_id: 'test', client_email: 'test', private_key: 'test' }) } : {}, cwd: () => root },
    require(name) {
      if (name === 'fs') return { existsSync: () => false, writeFileSync() {} };
      if (name === 'crypto') return { createSign: () => ({ update() {}, sign: () => 'signature' }) };
      return require(name);
    },
    fetch: async (url, options = {}) => {
      calls.push({ url, ...options });
      const reply = (data, ok = true) => ({ ok, json: async () => structuredClone(data) });
      if (url.includes('oauth2.googleapis.com')) return reply({ access_token: 'test', expires_in: 3600 });
      if (url.includes('fcm.googleapis.com')) return reply({ name: 'messages/test' });
      const params = new URL(url).searchParams;
      const id = params.get('id')?.slice(3);
      let selected = id ? rows.filter(row => row.id === id) : rows;
      if (params.has('stock')) selected = selected.filter(row => row.stock > 0);
      if (params.get('order') === 'id.asc') selected = [...selected].sort((a, b) => a.id.localeCompare(b.id));
      if (params.has('limit')) selected = selected.slice(0, Number(params.get('limit')));
      if (options.method === 'PATCH') {
        patches++;
        if (patchFailure) return reply({}, false);
        if (patches <= conflict) {
          selected[0].translations.en = { name: 'concurrent change' };
          selected[0].translations.system_social_new = 'preserve';
          Object.assign(selected[0].translations, structuredClone(conflictTranslations));
          return reply([]);
        }
        const condition = params.get('translations');
        if (condition && condition !== (selected[0].translations == null ? 'is.null' : `eq.${JSON.stringify(selected[0].translations)}`)) return reply([]);
        if (options.headers.Prefer === 'return=representation' && representation !== undefined) return reply(representation);
        Object.assign(selected[0], JSON.parse(options.body));
      }
      return reply(selected);
    }
  };
  vm.runInNewContext(read('lib/push-service.js'), context);
  const service = context.module.exports;
  async function request(body, method = 'POST') {
    const res = { statusCode: 200, setHeader() {}, status(code) { this.statusCode = code; return this; }, json(data) { this.data = plain(data); return this; } };
    await service.handlePushNotification({ method, headers: {}, body }, res);
    return res;
  }
  return { service, rows, calls, request, markProductPushed: context.markProductPushed };
}

test('push days validate types, deduplicate and sort Monday through Sunday', () => {
  const { validatePushDays } = setup().service;
  assert.deepEqual(plain(validatePushDays([0, '4', 1, '4', 6])), ['1', '4', '6', '0']);
  assert.deepEqual(plain(validatePushDays(['2', 5])), ['2', '5']);
  assert.deepEqual(plain(validatePushDays([])), []);
  assert.deepEqual(plain(validatePushDays(allDays)), allDays);
  for (const value of [null, undefined, {}, true, 1, '1', 'abc', ['7'], ['-1'], [7], [-1], [1.5], [true], [false], [{}], [[]], [''], ['abc'], ['1.0'], [' 1']]) {
    assert.throws(() => validatePushDays(value), err => err.statusCode === 400, JSON.stringify(value));
  }
});

test('Istanbul weekday crosses UTC midnight and has a safe UTC+3 fallback', () => {
  const ctx = setup();
  assert.equal(ctx.service.getIstanbulWeekday(monday), 1);
  assert.equal(ctx.service.getIstanbulWeekday(new Date('2026-12-06T20:59:00Z')), 0);
  const fallback = { module: { exports: {} }, require, __dirname: root, process, Intl: { DateTimeFormat() { throw new Error('unsupported'); } } };
  vm.runInNewContext(read('lib/push-service.js'), fallback);
  assert.equal(fallback.module.exports.getIstanbulWeekday(monday), 1);
});

test('status reads out-of-stock PRD-226 without Firebase and defaults to all days', async () => {
  const ctx = setup({ settings: { system_auto_push_days: ['4', '1'], system_auto_push_paused: true } });
  const ds = await ctx.service.checkDailyPushStatus(monday);
  assert.equal(ds.today, '2026-12-07');
  assert.equal(ds.todayWeekday, 1);
  assert.equal(ds.isScheduledToday, true);
  assert.equal(ds.autoPushPaused, true);
  assert.equal(ds.totalProducts, 1);
  assert.deepEqual(plain(ds.pushDays), ['1', '4']);
  assert.ok(ctx.calls.some(call => call.url.includes('id=eq.PRD-226')));
  const res = await ctx.request({}, 'GET');
  assert.equal(res.data.ready, false);
  assert.deepEqual(plain((await setup().service.checkDailyPushStatus(monday)).pushDays), allDays);
});

test('settings scan other rows when primary lacks keys, even after a sent record', async () => {
  const ctx = setup();
  ctx.rows[0].translations = { last_pushed_date: '2026-12-07', system_auto_push_days: [], system_auto_push_paused: true };
  const ds = await ctx.service.checkDailyPushStatus(monday);
  assert.equal(ds.sentToday, true);
  assert.equal(ds.autoPushPaused, true);
  assert.deepEqual(plain(ds.pushDays), []);
  ctx.rows[1].translations.system_auto_push_days = ['1'];
  ctx.rows[1].translations.system_auto_push_paused = false;
  const primary = await ctx.service.checkDailyPushStatus(monday);
  assert.equal(primary.autoPushPaused, false);
  assert.deepEqual(plain(primary.pushDays), ['1']);
});

for (const action of ['save_push_schedule', 'toggle_auto_push']) {
  test(`${action} works without Firebase and preserves neighboring translations through retries`, async () => {
    const ctx = setup({ conflict: 2 });
    const res = await ctx.request({ action, pushDays: [0, 1, '1'], paused: true });
    assert.equal(res.statusCode, 200);
    const tr = ctx.rows[1].translations;
    assert.deepEqual(tr, { ...neighbors, en: { name: 'concurrent change' }, system_social_new: 'preserve',
      ...(action === 'save_push_schedule' ? { system_auto_push_days: ['1', '0'], system_auto_push_days_updated_at: tr.system_auto_push_days_updated_at }
        : { system_auto_push_paused: true, system_auto_push_paused_at: tr.system_auto_push_paused_at }) });
    assert.ok(!Number.isNaN(Date.parse(tr.system_auto_push_days_updated_at || tr.system_auto_push_paused_at)));
    const patches = ctx.calls.filter(call => call.method === 'PATCH');
    assert.equal(patches.length, 3);
    for (const patch of patches) {
      assert.equal(patch.headers.Prefer, 'return=representation');
      assert.ok(new URL(patch.url).searchParams.get('translations').startsWith('eq.'));
    }
    const conflict = setup({ conflict: 3 });
    assert.equal((await conflict.request({ action, pushDays: [], paused: false })).statusCode, 409);
    assert.equal(conflict.calls.filter(call => call.method === 'PATCH').length, 3);
    assert.equal((await setup({ patchFailure: true }).request({ action, pushDays: [], paused: false })).statusCode, 500);
  });
}

for (const productId of ['PRD-226', null, '']) {
  test(`markProductPushed retries concurrent schedule/pause updates (productId: ${JSON.stringify(productId)})`, async () => {
    const concurrent = { system_auto_push_days: ['2', '5'], system_auto_push_paused: true };
    const ctx = setup({ conflict: 2, conflictTranslations: concurrent,
      settings: { system_auto_push_days: ['1'], system_auto_push_paused: false } });
    assert.equal(await ctx.markProductPushed(productId, 'manual', monday), true);
    assert.deepEqual(ctx.rows[1].translations, { ...neighbors, ...concurrent,
      en: { name: 'concurrent change' }, system_social_new: 'preserve',
      last_pushed_date: '2026-12-07', last_pushed_at: monday.toISOString(), last_pushed_source: 'manual' });
    assert.deepEqual(ctx.rows[0].translations, {});
    const patches = ctx.calls.filter(call => call.method === 'PATCH');
    assert.equal(patches.length, 3);
    assert.equal(ctx.calls.filter(call => call.method !== 'PATCH').length, 3);
    for (const patch of patches) {
      assert.equal(patch.headers.Prefer, 'return=representation');
      const params = new URL(patch.url).searchParams;
      assert.equal(params.get('id'), 'eq.PRD-226');
      assert.ok(params.get('translations').startsWith('eq.'));
    }
    assert.deepEqual(JSON.parse(new URL(patches[1].url).searchParams.get('translations').slice(3)).system_auto_push_days, concurrent.system_auto_push_days);
  });
}

test('markProductPushed handles null translations and returns false for conflicts, missing rows and failures', async () => {
  const ctx = setup();
  ctx.rows[0].translations = null;
  assert.equal(await ctx.markProductPushed('PRD-1', 'automated', monday), true);
  assert.equal(new URL(ctx.calls[1].url).searchParams.get('translations'), 'is.null');
  assert.deepEqual(ctx.rows[0].translations, { last_pushed_date: '2026-12-07',
    last_pushed_at: monday.toISOString(), last_pushed_source: 'automated' });
  const conflict = setup({ conflict: 3 });
  assert.equal(await conflict.markProductPushed(null), false);
  assert.equal(conflict.calls.filter(call => call.method === 'PATCH').length, 3);
  assert.equal(conflict.rows[1].translations.last_pushed_at, undefined);
  assert.equal(await setup({ patchFailure: true }).markProductPushed('PRD-1'), false);
  assert.equal(await setup().markProductPushed('missing'), false);
  const empty = setup();
  empty.rows.length = 0;
  assert.equal(await empty.markProductPushed(null), false);
  assert.equal(empty.calls.some(call => call.method === 'PATCH'), false);
  for (const representation of [{}, [{}, {}]]) {
    assert.equal(await setup({ representation }).markProductPushed('PRD-1'), false);
  }
});

test('schedule endpoint rejects invalid input, accepts empty days and falls back to first row', async () => {
  const ctx = setup({ carrier: false });
  assert.equal((await ctx.request({ action: 'save_push_schedule', pushDays: ['7'] })).statusCode, 400);
  assert.equal(ctx.calls.length, 0);
  const res = await ctx.request({ action: 'save_push_schedule', pushDays: [] });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.data.pushDays, []);
  assert.deepEqual(ctx.rows[0].translations.system_auto_push_days, []);
  assert.equal((await ctx.service.checkDailyPushStatus(monday)).isScheduledToday, false);
});

for (const carrier of [false, true]) {
  test(`out-of-stock settings row preserves empty days, pause and manual quota (primary: ${carrier})`, async () => {
    const ctx = setup({ carrier });
    ctx.rows[0].stock = 0;
    ctx.rows.unshift({ id: 'PRD-2', name: 'تاۋار', stock: 5, translations: {} });
    const targetId = carrier ? 'PRD-226' : 'PRD-1';
    assert.equal(await ctx.service.setAutoPushDays([]), true);
    assert.equal(await ctx.service.setAutoPushPaused(true), true);
    assert.equal(await ctx.markProductPushed(null, 'manual'), true);
    const target = ctx.rows.find(row => row.id === targetId);
    const status = await ctx.service.checkDailyPushStatus(new Date(target.translations.last_pushed_at));
    assert.deepEqual(plain(status.pushDays), []);
    assert.equal(status.autoPushPaused, true);
    assert.equal(status.isScheduledToday, false);
    assert.equal(status.sentToday, true);
    assert.equal(status.record.productId, targetId);
    assert.equal(status.record.source, 'manual');
    assert.equal(status.totalProducts, 1);
    assert.deepEqual(ctx.rows.find(row => row.id === 'PRD-2').translations, {});
    const fallbacks = ctx.calls.filter(call => new URL(call.url).searchParams.has('limit'));
    assert.equal(fallbacks.length, carrier ? 0 : 4);
    for (const call of fallbacks) {
      assert.equal(new URL(call.url).search, '?select=id,name,translations&order=id.asc&limit=1');
    }
  });
}

test('settings writes handle null translations and reject invalid representations', async () => {
  const ctx = setup(); ctx.rows[1].translations = null;
  assert.equal(await ctx.service.setAutoPushDays(['2']), true);
  assert.ok(ctx.calls.some(call => call.url.includes('translations=is.null')));
  for (const representation of [{}, [{}, {}]]) {
    const ctx = setup({ representation });
    const res = await ctx.request({ action: 'save_push_schedule', pushDays: ['1'] });
    assert.equal(res.statusCode, Array.isArray(representation) ? 409 : 500);
  }
});

test('automated push enforces pause, off-days, empty days and daily quota before sending', async () => {
  for (const settings of [
    { system_auto_push_days: ['2'] },
    { system_auto_push_days: [] },
    { system_auto_push_days: ['1'], system_auto_push_paused: true },
    { system_auto_push_days: [], system_auto_push_paused: true }
  ]) {
    const ctx = setup({ settings });
    const res = await ctx.service.runDailyAutomatedPush(false, monday);
    assert.equal(res.success, true);
    assert.equal(res.skipped, true);
    assert.equal(settings.system_auto_push_paused ? res.paused : res.offDay, true);
    assert.equal(ctx.calls.some(call => call.method === 'PATCH' || call.url.includes('googleapis.com')), false);
  }
  const ctx = setup({ settings: { system_auto_push_days: ['1'] } });
  ctx.rows[0].translations.last_pushed_date = '2026-12-07';
  assert.equal((await ctx.service.runDailyAutomatedPush(false, monday)).skipped, true);
  assert.equal(ctx.calls.some(call => call.method === 'PATCH'), false);
});

test('selected Istanbul weekday sends through FCM and marks product pushed', async () => {
  const ctx = setup({ settings: { system_auto_push_days: ['1'] }, firebase: true });
  const res = await ctx.service.runDailyAutomatedPush(false, monday);
  assert.equal(res.success, true);
  assert.equal(res.messageId, 'messages/test');
  assert.equal(ctx.calls.filter(call => call.url.includes('fcm.googleapis.com')).length, 1);
  assert.equal(ctx.rows[0].translations.last_pushed_source, 'automated');
});

const helpers = require('../js/admin-push.js');
test('admin schedule summaries and checked days use canonical order', () => {
  assert.equal(helpers.pushScheduleSummary(allDays), 'ھەر كۈنى؛ سائەت 17:30 (ئىستانبۇل ۋاقتى).');
  assert.equal(helpers.pushScheduleSummary(['4', '1']), 'تاللانغان كۈنلەر: دۈشەنبە، پەيشەنبە؛ سائەت 17:30 (ئىستانبۇل ۋاقتى).');
  assert.equal(helpers.pushScheduleSummary([]), 'ھېچقانداق كۈن تاللانمىغان؛ سائەت 17:30 (ئىستانبۇل ۋاقتى).');
  assert.deepEqual(helpers.collectCheckedPushDays(['0', '4', '1'].map(day => ({ checked: day !== '4', getAttribute: () => day }))), ['1', '0']);
});

test('admin quota helper handles all five states and week wrap in Istanbul time', () => {
  const state = ds => helpers.pushDailyQuotaState(ds, monday);
  assert.equal(state({ sentToday: true, autoPushPaused: true }).badge, '1 / 1 (تولدى - قۇلۇپلاندى)');
  assert.equal(state({ autoPushPaused: true, pushDays: [] }).badge, '0 / 1 (ۋاقىتلىق توختىتىلدى)');
  assert.equal(state({ pushDays: [] }).state, 'empty');
  const off = helpers.pushDailyQuotaState({ pushDays: ['1'] }, new Date('2026-12-05T10:00:00Z'));
  assert.equal(off.state, 'offDay');
  assert.equal(off.nextDay, '1');
  assert.match(off.banner, /كېيىنكى نۆۋەت: دۈشەنبە سائەت 17:30/);
  assert.equal(state({ pushDays: ['1'] }).state, 'active');
  assert.match(state({ pushDays: ['1'] }).banner, /بۈگۈن سائەت 17:30 دە ئاپتوماتىك ئەۋەتىلىدۇ/);
  assert.equal(state({ todayWeekday: 2, pushDays: ['1'] }).state, 'offDay');
});

test('admin DOM syncs saved days while paused, posts selection and refreshes status', async () => {
  const elements = Object.fromEntries(['btnSavePushSchedule', 'pushMasterStatusText', 'pushQuotaCardBadge', 'pushQuotaCardSubtext', 'pushDailyStatusBanner', 'pushSendResultAlert'].map(id => [id, { style: {}, listeners: {}, scrollIntoView() {}, addEventListener(event, fn) { this.listeners[event] = fn; } }]));
  const inputs = allDays.map(day => ({ checked: false, getAttribute: name => name === 'data-day' ? day : null }));
  let ds = { pushDays: ['2', '5'], autoPushPaused: true, todayWeekday: 1 };
  let gets = 0, failure = false;
  const posts = [], window = {};
  vm.runInNewContext(read('js/admin-push.js'), { window, console,
    document: { getElementById: id => elements[id] || null, querySelectorAll: selector => selector === '#pushScheduleDays input[data-day]' ? inputs : [] },
    fetch: async (url, options = {}) => {
      assert.equal(url, '/api/send-push');
      if (options.method === 'POST') {
        const body = JSON.parse(options.body); posts.push(body);
        if (!failure) ds = { ...ds, pushDays: body.pushDays };
        return { ok: !failure, json: async () => ({ success: !failure, error: 'ساقلاش مەغلۇپ بولدى.' }) };
      }
      gets++;
      return { ok: true, json: async () => ({ success: true, ready: false, dailyStatus: ds }) };
    }
  });
  await window.initPushAdminView();
  assert.deepEqual(inputs.filter(input => input.checked).map(input => input.getAttribute('data-day')), ['2', '5']);
  assert.match(elements.pushMasterStatusText.textContent, /سەيشەنبە، جۈمە/);
  assert.match(elements.pushQuotaCardBadge.textContent, /ۋاقىتلىق توختىتىلدى/);
  inputs.forEach(input => { input.checked = ['1', '0'].includes(input.getAttribute('data-day')); });
  await elements.btnSavePushSchedule.listeners.click();
  assert.deepEqual(posts[0], { action: 'save_push_schedule', pushDays: ['1', '0'] });
  assert.equal(gets, 2);
  assert.equal(elements.btnSavePushSchedule.disabled, false);
  assert.match(elements.pushSendResultAlert.innerHTML, /ساقلاندى/);
  failure = true;
  await window.handleSavePushSchedule();
  assert.equal(gets, 2);
  assert.match(elements.pushSendResultAlert.innerHTML, /ساقلاش مەغلۇپ/);
  ds = { pushDays: [], autoPushPaused: false, todayWeekday: 1 };
  await window.checkFcmStatus();
  assert.equal(inputs.some(input => input.checked), false);
  assert.match(elements.pushMasterStatusText.textContent, /ھېچقانداق كۈن تاللانمىغان/);
});

test('API and cron counts stay fixed, push assets are versioned, RTL selector inherits font', () => {
  assert.equal(fs.readdirSync(path.join(root, 'api')).filter(file => file.endsWith('.js')).length, 12);
  assert.equal(JSON.parse(read('vercel.json')).crons.length, 2);
  for (const file of ['index.html', 'seidiye.html']) assert.match(read(file), /js\/supabase\.js\?v=20261207_v1/);
  const html = read('seidiye.html');
  assert.match(html, /js\/admin-push\.js\?v=20261207_v1/);
  const fieldset = html.match(/<fieldset id="pushScheduleDays"[\s\S]*?<\/fieldset>/)[0];
  assert.match(fieldset, /dir="rtl"/);
  assert.match(fieldset, /font: inherit/);
  assert.deepEqual([...fieldset.matchAll(/data-day="([0-6])"/g)].map(match => match[1]), allDays);
  assert.doesNotMatch(fieldset, /[\uFFFD\u200c\u200d]/u);
  const ctx = { module: { exports: {} } };
  vm.runInNewContext(`${read('js/supabase.js').split('const TeklimakanSupabase =')[0]}\nmodule.exports = mergeProductTranslations;`, ctx);
  const remote = { last_pushed_date: '2026-12-07', last_pushed_at: 'now', last_pushed_source: 'automated' };
  assert.deepEqual(plain(ctx.module.exports(remote, { last_pushed_date: 'stale', last_pushed_at: '', last_pushed_source: 'manual' })), { ...remote, ug: {} });
});
