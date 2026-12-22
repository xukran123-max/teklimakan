const assert = require('node:assert/strict');
const test = require('node:test');
const nodemailer = require('nodemailer');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const authPath = require.resolve('../api/admin-auth');
const statePath = require.resolve('../lib/admin-security-state');
const minute = 60_000;
const owner = 'xukran123@gmail.com';
const password = 'a-private-test-password';

function fixture(t, { database = false } = {}) {
  const env = process.env;
  const values = {
    VERCEL: undefined,
    ADMIN_USERNAME: 'owner-name',
    ADMIN_PASSWORD: password,
    ADMIN_SESSION_SECRET: 'admin-auth-test-secret',
    ADMIN_EMAIL: undefined,
    EMAIL_NOTIFICATION_TO: undefined,
    SMTP_USER: owner,
    SMTP_PASS: 'test-mail-password',
    TELEGRAM_BOT_TOKEN: 'test-bot',
    TELEGRAM_TARGET_CHAT_ID: 'test-chat',
    TELEGRAM_CHAT_ID: undefined,
    SUPABASE_URL: database ? 'https://database.test' : undefined,
    SUPABASE_SERVICE_ROLE_KEY: database ? 'service-role' : undefined,
    SUPABASE_KEY: undefined
  };
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, env[key]]));
  const setEnv = entries => {
    for (const [key, value] of Object.entries(entries)) {
      if (value === undefined) delete env[key];
      else env[key] = value;
    }
  };
  setEnv(values);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const telegram = [];
  const emails = [];
  const rows = new Map();
  t.mock.method(nodemailer, 'createTransport', () => ({
    async sendMail(message) { emails.push(message); return { messageId: 'test' }; }
  }));
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const target = new URL(url);
    if (target.hostname === 'api.telegram.org') {
      telegram.push(JSON.parse(options.body));
      return Response.json({ ok: true });
    }
    assert.equal(target.origin, values.SUPABASE_URL);
    assert.equal(target.pathname, '/rest/v1/admin_security_ips');
    assert.equal(options.headers.apikey, 'service-role');
    assert.equal(options.headers.Authorization, 'Bearer service-role');
    const query = target.searchParams;
    const ip = query.get('ip')?.slice(3);
    const row = rows.get(ip);
    if (options.method === 'PATCH') {
      if (!row || query.get('revision') !== `eq.${row.revision}`) return Response.json([]);
      Object.assign(row, JSON.parse(options.body));
      return Response.json([row]);
    }
    if (options.method === 'POST') {
      const inserted = JSON.parse(options.body);
      if (rows.has(inserted.ip)) return Response.json([]);
      rows.set(inserted.ip, inserted);
      return Response.json([inserted]);
    }
    if (query.get('blocked') === 'eq.true') {
      return Response.json([...rows.values()].filter(entry => entry.blocked).map(entry => ({ ip: entry.ip })));
    }
    return Response.json(row ? [row] : []);
  });
  const reboot = () => {
    delete require.cache[authPath];
    delete require.cache[statePath];
  };
  reboot();
  t.after(() => { setEnv(previous); reboot(); });

  async function request(body, { ip = '192.0.2.10', cookie, forwarded = '198.51.100.99' } = {}) {
    const res = {
      headers: {}, setHeader(key, value) { this.headers[key] = value; },
      status(code) { this.code = code; return this; },
      json(data) { this.data = data; }
    };
    await require(authPath)({
      method: 'POST', body, socket: { remoteAddress: ip },
      headers: { origin: 'https://teklimakan.com', 'user-agent': 'Admin test browser', 'x-forwarded-for': forwarded, cookie }
    }, res);
    return res;
  }
  return { request, telegram, emails, rows, reboot, setEnv, advance: ms => { now += ms; } };
}

function cookie(result, name = '__Host-teklimakan_admin') {
  return [result.headers['Set-Cookie']].flat().find(value => value?.startsWith(name + '='));
}

function session(result) { return cookie(result).split(';')[0]; }

const validLogin = { username: 'owner-name', password };
const badLogin = { username: 'wrong-identifier', password: 'wrong' };

function silent(result, code) {
  assert.equal(result.code, code);
  assert.deepEqual(Object.keys(result.data), ['error']);
  assert.doesNotMatch(result.data.error, /[0-9]/);
  assert.equal(result.headers['Retry-After'], undefined);
}

test('configured username, email and four-hour HttpOnly session verification', async t => {
  const f = fixture(t);
  for (const username of ['admin', 'yonetici', 'seidiye', 'teklimakan']) {
    silent(await f.request({ username, password }), 401);
  }
  const login = await f.request(validLogin);
  assert.equal(login.code, 200);
  assert.match(cookie(login), /^__Host-teklimakan_admin=.+; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=14400$/);
  const email = await f.request({ username: ` ${owner.toUpperCase()} `, password });
  assert.equal(email.code, 200);
  f.setEnv({ ADMIN_EMAIL: 'primary@example.test', EMAIL_NOTIFICATION_TO: 'notify@example.test' });
  assert.equal((await f.request({ username: 'PRIMARY@example.test', password })).code, 200);
  assert.equal((await f.request({ username: 'notify@example.test', password })).code, 200);
  f.setEnv({ ADMIN_USERNAME: undefined });
  for (const username of ['seidiye', 'teklimakan']) assert.equal((await f.request({ username, password })).code, 200);
  f.setEnv({ ADMIN_PASSWORD: undefined });
  silent(await f.request({ username: 'seidiye', password: 'seidiye2026' }), 401);
  const verify = options => f.request({ action: 'verify' }, options);
  assert.deepEqual((await verify()).data, { authenticated: false });
  assert.equal((await verify()).code, 401);
  assert.deepEqual((await verify({ cookie: session(email) })).data, { authenticated: true });
  assert.equal((await verify({ cookie: session(email) + '0' })).code, 401);
  f.advance(14_400_000);
  assert.equal((await verify({ cookie: session(email) })).code, 401);
  assert.match(cookie(await f.request({ action: 'logout' })), /Max-Age=0$/);
});

test('lockout stages, immediate blacklist enforcement and dual alerts survive instance changes', async t => {
  const f = fixture(t, { database: true });
  const retry = () => f.request(badLogin);
  for (let i = 0; i < 4; i++) silent(await retry(), 401);
  silent(await retry(), 429);
  f.reboot();
  f.advance(15 * minute - 1);
  silent(await f.request(validLogin), 429);
  f.advance(1);
  for (let i = 0; i < 2; i++) silent(await retry(), 401);
  silent(await retry(), 429);
  f.advance(60 * minute - 1);
  silent(await retry(), 429);
  f.advance(1);
  for (let i = 0; i < 2; i++) silent(await retry(), 401);
  silent(await retry(), 403);
  f.reboot();
  f.advance(7 * 24 * 60 * minute);
  silent(await f.request(validLogin), 403);
  silent(await f.request({ action: 'request_reset', username: owner }), 403);
  silent(await f.request({ action: 'verify_reset' }), 403);
  assert.equal(f.telegram.length, 3);
  assert.equal(f.emails.length, 3);
  for (const message of [...f.telegram, ...f.emails]) {
    assert.match(message.text, /192\.0\.2\.10[\s\S]*wrong-identifier[\s\S]*Admin test browser[\s\S]*\d{4}-\d\d-\d\dT/);
  }
  assert.match(f.emails[2].subject, /جىددىي/);
});

test('parallel failed attempts increment once each and send one lockout alert', async t => {
  const f = fixture(t, { database: true });
  const results = await Promise.all(Array.from({ length: 6 }, () => f.request(badLogin)));
  assert.deepEqual(results.map(result => result.code).sort(), [401, 401, 401, 401, 429, 429]);
  assert.equal(f.telegram.length, 1);
  assert.equal(f.emails.length, 1);
});

test('fallback map and authenticated penalty cookie enforce a lock without Supabase', async t => {
  const f = fixture(t);
  for (let i = 0; i < 4; i++) silent(await f.request(badLogin), 401);
  const locked = await f.request(badLogin);
  silent(locked, 429);
  const penalty = cookie(locked, '__Host-teklimakan_admin_penalty');
  assert.match(penalty, /HttpOnly; Secure; SameSite=Strict/);
  silent(await f.request(validLogin), 429);
  f.reboot();
  const browserCookie = penalty.split(';')[0];
  silent(await f.request(validLogin, { cookie: browserCookie }), 429);
  f.reboot();
  assert.equal((await f.request(validLogin, { cookie: browserCookie + '0' })).code, 200);
});

test('OTP is delivered twice, remains stateless across instances, and clears login lock on redemption', async t => {
  const f = fixture(t, { database: true });
  for (let i = 0; i < 5; i++) await f.request(badLogin);
  f.setEnv({ ADMIN_EMAIL: owner });
  const reset = await f.request({ action: 'request_reset', username: owner });
  assert.equal(reset.code, 200);
  assert.deepEqual(Object.keys(reset.data), ['challengeToken']);
  const otp = f.telegram.at(-1).text.match(/\b\d{6}\b/)[0];
  assert.equal(f.emails.at(-1).to, owner);
  assert.ok(f.emails.at(-1).text.includes(otp));
  assert.equal(JSON.parse(Buffer.from(reset.data.challengeToken.split('.')[0], 'base64url')).otp, undefined);
  const verify = { action: 'verify_reset', username: owner, challengeToken: reset.data.challengeToken, otp };
  f.reboot();
  silent(await f.request({ ...verify, otp: otp === '123456' ? '123457' : '123456' }), 401);
  silent(await f.request({ ...verify, username: 'owner-name' }), 401);
  silent(await f.request({ ...verify, challengeToken: verify.challengeToken + 'x' }), 401);
  const recovered = await f.request(verify);
  assert.deepEqual(recovered.data, { authenticated: true, recovered: true });
  assert.match(cookie(recovered), /Max-Age=14400$/);
  f.reboot();
  silent(await f.request(verify), 401);
  assert.equal((await f.request(validLogin)).code, 200);
});

test('OTP expires, limits request and verification attempts, and reports unavailable delivery', async t => {
  const f = fixture(t);
  const body = { action: 'request_reset', username: owner };
  const result = await f.request(body);
  const verify = { action: 'verify_reset', username: owner, challengeToken: result.data.challengeToken, otp: f.telegram.at(-1).text.match(/\b\d{6}\b/)[0] };
  f.advance(10 * minute);
  for (let i = 0; i < 5; i++) silent(await f.request(verify), 401);
  silent(await f.request(verify), 429);
  for (let i = 0; i < 4; i++) assert.equal((await f.request(body)).code, 200);
  silent(await f.request(body), 429);
  f.advance(15 * minute);
  f.setEnv({ TELEGRAM_BOT_TOKEN: undefined, SMTP_PASS: undefined });
  silent(await f.request(body), 503);
});

test('only authenticated admins can list, add or remove canonical IPs', async t => {
  const f = fixture(t, { database: true });
  const blockedIp = '192.0.2.44';
  for (const action of ['blacklist_add', 'blacklist_list', 'blacklist_remove']) {
    silent(await f.request({ action, ip: blockedIp }), 401);
  }
  const admin = { cookie: session(await f.request(validLogin)) };
  assert.deepEqual((await f.request({ action: 'blacklist_list' }, admin)).data, { blockedIps: [] });
  silent(await f.request({ action: 'blacklist_add', ip: '192.0.2.0/24' }, admin), 400);
  assert.deepEqual((await f.request({ action: 'blacklist_add', ip: `::ffff:${blockedIp}` }, admin)).data, { ip: blockedIp, blocked: true });
  f.reboot();
  assert.deepEqual((await f.request({ action: 'blacklist_list' }, admin)).data, { blockedIps: [blockedIp] });
  silent(await f.request(validLogin, { ip: blockedIp }), 403);
  assert.deepEqual((await f.request({ action: 'blacklist_remove', ip: blockedIp }, admin)).data, { ip: blockedIp, blocked: false });
  assert.deepEqual((await f.request({ action: 'blacklist_list' }, admin)).data, { blockedIps: [] });
  assert.equal((await f.request(validLogin, { ip: blockedIp })).code, 200);
});

test('browser verifies the server session before revealing the dashboard and logs out on idle', async () => {
  const read = file => readFileSync(join(__dirname, '..', file), 'utf8');
  const script = read('js/admin.js');
  const gate = script.slice(script.indexOf('  const localAdmin ='), script.indexOf('  function initAdmin()'));
  assert.ok(gate.includes('setupAuthEvents()'));
  const nodes = new Map();
  const storage = initial => {
    const entries = new Map(initial);
    return {
      getItem: key => entries.get(key),
      setItem: (key, value) => entries.set(key, value),
      removeItem: key => entries.delete(key)
    };
  };
  const getNode = id => {
    if (!nodes.has(id)) nodes.set(id, {
      style: { display: 'none' }, classList: { toggle() {} }, addEventListener() {}, focus() {}
    });
    return nodes.get(id);
  };
  const requests = [];
  let serverHasSession = false;
  let browserTime = Date.now();
  let idleTimeout;
  let initialized = 0;
  const browser = runInNewContext(`${gate}\n({ openAdmin })`, {
    location: { hostname: 'teklimakan.com' },
    sessionStorage: storage([['teklimakan_admin_auth', 'true']]),
    localStorage: storage([]),
    document: { getElementById: getNode, querySelector: getNode, addEventListener() {} },
    window: { addEventListener() {} },
    setupEventListeners() {},
    initAdmin() { initialized++; },
    Date: { now: () => browserTime },
    setTimeout(callback) { idleTimeout = callback; },
    clearTimeout() {},
    async fetch(url, options) {
      assert.equal(url, '/api/admin-auth');
      assert.equal(options.credentials, 'same-origin');
      const { action } = JSON.parse(options.body);
      requests.push(action);
      if (action === 'logout') serverHasSession = false;
      return { ok: action === 'logout' || serverHasSession, json: async () => ({ authenticated: serverHasSession }) };
    }
  });
  await new Promise(setImmediate);
  assert.deepEqual(requests, ['verify']);
  assert.equal(getNode('.admin-app').style.display, 'none');
  assert.equal(initialized, 0);
  serverHasSession = true;
  assert.equal(await browser.openAdmin(), true);
  assert.equal(initialized, 1);
  assert.equal(getNode('.admin-app').style.display, 'flex');
  browserTime += 30 * minute;
  idleTimeout();
  assert.equal(getNode('.admin-app').style.display, 'none');
  assert.deepEqual(requests, ['verify', 'verify', 'logout']);
  assert.equal(await browser.openAdmin(), false);

  const html = read('seidiye.html');
  const login = html.slice(html.indexOf('id="adminLoginOverlay"'), html.indexOf('<div class="admin-app"'));
  assert.match(html, /<html lang="ug" dir="rtl">/);
  assert.match(login, /images\/logo_circle\.png\?v=20261008/);
  assert.match(login, /id="adminResetPanel" hidden/);
  assert.doesNotMatch(login, /onclick|type="checkbox"/);
  assert.match(read('css/admin.css'), /\.admin-login-overlay\s*\{[^}]*#0b1329/);
  assert.match(read('css/admin.css'), /\.admin-login-card\s*\{[^}]*#1e293b/);
});

test('test-email button posts to the server and saves only display settings on success', async () => {
  const script = readFileSync(join(__dirname, '..', 'js/admin.js'), 'utf8');
  assert.ok(!script.includes('/api/send-email'));
  const handler = script.slice(
    script.indexOf("    const btnTestEmail ="),
    script.indexOf("    const themeBtn =", script.indexOf("    const btnTestEmail ="))
  );
  const button = {
    disabled: false,
    innerHTML: 'Test email',
    addEventListener(event, callback) {
      assert.equal(event, 'click');
      this.click = callback;
    }
  };
  const fields = {
    btnTestEmailNotify: button,
    settingSmtpPreset: { value: 'outlook' },
    settingSmtpUser: { value: ' sender@example.test ' },
    settingNotificationEmail: { value: ' notify@example.test ' }
  };
  const toasts = [];
  const saved = [];
  let response;
  runInNewContext(handler, {
    document: { getElementById: id => fields[id] },
    window: { appStore: { updateSettings: settings => saved.push({ ...settings }) } },
    showAdminToast: (message, type) => toasts.push({ message, type }),
    async fetch(url, options) {
      assert.equal(button.disabled, true);
      assert.equal(url, '/api/email-notify');
      assert.deepEqual({ ...options }, { method: 'POST' });
      return response;
    }
  });

  for (const [failure, message] of [
    [Response.json({ configured: false }, { status: 503 }), /تەڭشەلمىگەن/],
    [Response.json({ success: false, configured: true }, { status: 502 }), /ئەۋەتكىلى بولمىدى/],
    [new Response('<h1>Gateway error</h1>', { status: 502 }), /ئەۋەتكىلى بولمىدى/]
  ]) {
    response = failure;
    await button.click();
    assert.equal(toasts.at(-1).type, 'error');
    assert.match(toasts.at(-1).message, message);
    assert.equal(button.disabled, false);
    assert.equal(button.innerHTML, 'Test email');
  }
  assert.deepEqual(saved, []);

  response = Response.json({ success: true, configured: true });
  await button.click();
  assert.equal(toasts.at(-1).type, 'success');
  assert.match(toasts.at(-1).message, /مۇۋەپپەقىيەتلىك ئەۋەتىلدى/);
  assert.deepEqual(saved, [{
    smtpPreset: 'outlook',
    smtpUser: 'sender@example.test',
    notificationEmail: 'notify@example.test'
  }]);
  assert.equal(button.disabled, false);
  assert.equal(button.innerHTML, 'Test email');
});
