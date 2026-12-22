const { randomBytes, randomInt } = require('node:crypto');
const { createSessionCookie, clearSessionCookie, hasAdminSession, signingSecret } = require('../lib/admin-session');
const { DEFAULT_ADMIN_EMAIL, sendAdminSecurityEmail } = require('../lib/email-notifications');
const { normalizeIp, makePenaltyCookie, updateIp, listBlockedIps } = require('../lib/admin-security-state');
const { safeEqual, securityMac, signToken, readToken } = require('../lib/admin-security-token');

const minute = 60_000;
const resetWindow = 15 * minute;
const otpLifetime = 10 * minute;
const origins = new Set(['https://teklimakan.com', 'https://www.teklimakan.com']);
const errors = {
  400: 'كىرگۈزۈلگەن ئۇچۇر توغرا ئەمەس.',
  401: 'كىرگۈزۈلگەن ئۇچۇر توغرا ئەمەس.',
  403: 'بۇ تەلەپكە ئىجازەت بېرىلمىدى.',
  405: 'بۇ تەلەپ ئۇسۇلى قوللىمايدۇ.',
  429: 'بۇ تەلەپنى ھازىر ئورۇندىغىلى بولمايدۇ.',
  503: 'مۇلازىمەت ھازىرچە ئىشلىمەيدۇ. كېيىن قايتا سىناڭ.'
};

const normalize = value => typeof value === 'string' ? value.trim().toLowerCase().slice(0, 321) : '';
const escapeHtml = value => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function isAdminIdentifier(identifier) {
  const configuredUser = normalize(process.env.ADMIN_USERNAME);
  const allowed = [
    process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL, process.env.EMAIL_NOTIFICATION_TO, process.env.SMTP_USER,
    ...(configuredUser ? [configuredUser] : ['seidiye', 'teklimakan'])
  ].map(normalize).filter(Boolean);
  return allowed.reduce((matched, value) => safeEqual(identifier, value) || matched, false);
}

function clientIp(req) {
  // Vercel overwrites the forwarded client IP. Direct servers use the socket address.
  if (process.env.VERCEL === '1') {
    return normalizeIp(req.headers?.['x-vercel-forwarded-for'] || req.headers?.['x-forwarded-for']);
  }
  return normalizeIp(req.socket?.remoteAddress);
}

async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_TARGET_CHAT_ID || process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return { success: false };
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text })
  });
  return { success: response.ok };
}

async function notify(title, body) {
  const results = await Promise.allSettled([
    sendTelegram(`${title}\n\n${body}`),
    sendAdminSecurityEmail({ subject: title, title, textBody: body, htmlBody: `<pre>${escapeHtml(body)}</pre>` })
  ]);
  return results.some(result => result.status === 'fulfilled' && result.value.success);
}

function clearFailures(state) {
  const { phase, failures, lockUntil, ...recovery } = state;
  return recovery;
}

function login(state, now, valid) {
  if (state.lockUntil > now) return { status: 429, penalty: state };
  if (valid) {
    const next = clearFailures(state);
    return { status: 200, next, penalty: next };
  }
  const phase = state.phase || 0;
  const failures = (state.failures || 0) + 1;
  let next = { ...state, failures };
  let status = 401;
  let alert = 0;
  if (failures >= (phase === 0 ? 5 : 3)) {
    alert = phase + 1;
    next = { ...state, phase: alert, failures: 0 };
    if (alert === 3) {
      next.blocked = true;
      status = 403;
    } else {
      next.lockUntil = now + (alert === 1 ? 15 : 60) * minute;
      status = 429;
    }
  }
  return { status, next, penalty: next, alert, now };
}

function limited(state, now, key) {
  const recent = (state[key] || []).filter(time => time > now - resetWindow);
  return recent.length >= 5 ? null : { ...state, [key]: [...recent, now] };
}

function otpProof(challenge, otp) {
  return securityMac('otp-code', JSON.stringify([challenge.ip, challenge.identifier, challenge.nonce, otp]));
}

function verifyReset(state, now, body, ip, identifier, validIdentifier) {
  let next = limited(state, now, 'resetChecks');
  if (!next) return { status: 429, penalty: state };
  const challenge = readToken('reset', body.challengeToken);
  const otp = typeof body.otp === 'string' ? body.otp : '';
  const used = (state.usedChallenges || []).filter(item => item.expires > now);
  const valid = challenge && challenge.expires > now && challenge.ip === ip && validIdentifier
    && safeEqual(challenge.identifier, identifier) && /^\d{6}$/.test(otp)
    && safeEqual(challenge.proof, otpProof(challenge, otp)) && !used.some(item => item.nonce === challenge.nonce);
  if (valid) {
    next = { ...clearFailures(next), usedChallenges: [...used, { nonce: challenge.nonce, expires: challenge.expires }] };
  }
  return { status: valid ? 200 : 401, next, penalty: next };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const fail = status => res.status(status).json({ error: errors[status] });
  if (req.method !== 'POST') return fail(405);
  const origin = req.headers?.origin;
  if (origin && !origins.has(origin)) return fail(403);

  const body = req.body || {};
  const { action = 'login' } = body;
  if (action === 'verify') {
    const authenticated = hasAdminSession(req);
    return res.status(authenticated ? 200 : 401).json({ authenticated });
  }
  if (action === 'logout') {
    res.setHeader('Set-Cookie', clearSessionCookie());
    return res.status(200).json({ authenticated: false });
  }

  try {
    if (['blacklist_list', 'blacklist_add', 'blacklist_remove'].includes(action)) {
      if (!hasAdminSession(req)) return fail(401);
      if (action === 'blacklist_list') return res.status(200).json({ blockedIps: await listBlockedIps() });
      const ip = normalizeIp(body.ip);
      if (!ip) return fail(400);
      const blocked = action === 'blacklist_add';
      await updateIp(ip, null, state => ({ next: blocked ? { ...state, blocked } : {} }));
      return res.status(200).json({ ip, blocked });
    }
    if (!['login', 'request_reset', 'verify_reset'].includes(action)) return fail(400);
    const ip = clientIp(req);
    if (!ip) return fail(503);
    const identifier = normalize(body.username);
    const validIdentifier = isAdminIdentifier(identifier);
    const password = typeof body.password === 'string' ? body.password : '';
    const expected = process.env.ADMIN_PASSWORD;
    const validLogin = validIdentifier && Boolean(expected) && safeEqual(password, expected);
    const result = await updateIp(ip, req, (state, now) => {
      if (state.blocked) return { status: 403, penalty: state };
      if (action === 'login') return login(state, now, validLogin);
      if (!signingSecret()) return { status: 503 };
      if (action === 'verify_reset') return verifyReset(state, now, body, ip, identifier, validIdentifier);
      const next = limited(state, now, 'resetRequests');
      if (!next) return { status: 429, penalty: state };
      return { status: validIdentifier ? 200 : 401, next, penalty: next, now };
    });

    const cookies = [];
    const penalty = result.penalty && makePenaltyCookie(req, ip, result.penalty, Date.now());
    if (penalty) cookies.push(penalty);
    if (result.status === 200 && action !== 'request_reset') {
      const session = createSessionCookie();
      if (!session) return fail(503);
      cookies.unshift(session);
    }
    if (cookies.length) res.setHeader('Set-Cookie', cookies.length === 1 ? cookies[0] : cookies);

    if (result.alert) {
      const title = result.alert === 3
        ? 'جىددىي بىخەتەرلىك ئاگاھلاندۇرۇشى: IP قارا تىزىملىككە كىرگۈزۈلدى'
        : 'بىخەتەرلىك ئاگاھلاندۇرۇشى: كىرىش ۋاقىتلىق توسۇلدى';
      const userAgent = String(req.headers?.['user-agent'] || '').slice(0, 500);
      const details = [`IP: ${ip}`, `كىرگۈزۈلگەن نام: ${identifier}`, `User-Agent: ${userAgent}`,
        `ۋاقىت: ${new Date(result.now).toISOString()}`].join('\n');
      await notify(title, details);
    }
    if (result.status !== 200) return fail(result.status);
    if (action === 'request_reset') {
      const otp = String(randomInt(1_000_000)).padStart(6, '0');
      const challenge = { ip, identifier, nonce: randomBytes(16).toString('base64url'), expires: result.now + otpLifetime };
      const challengeToken = signToken('reset', { ...challenge, proof: otpProof(challenge, otp) });
      const sent = await notify('باشقۇرغۇچىنى دەلىللەش كودى', `دەلىللەش كودى: ${otp}\nبۇ كودنىڭ كۈچكە ئىگە ۋاقتى 10 مىنۇت.`);
      return sent ? res.status(200).json({ challengeToken }) : fail(503);
    }
    return res.status(200).json(action === 'verify_reset'
      ? { authenticated: true, recovered: true }
      : { authenticated: true, role: 'super_admin' });
  } catch {
    return fail(503);
  }
};
