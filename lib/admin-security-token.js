const crypto = require('node:crypto');
const { signingSecret } = require('./admin-session');

function safeEqual(left, right) {
  const digest = value => crypto.createHash('sha256').update(value).digest();
  return crypto.timingSafeEqual(digest(left), digest(right));
}

function securityMac(purpose, value) {
  const secret = signingSecret();
  return secret && crypto.createHmac('sha256', secret).update(`admin:${purpose}:${value}`).digest('base64url');
}

function signToken(purpose, data) {
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  return signPayload(purpose, payload);
}

function signPayload(purpose, payload) {
  const mac = securityMac(purpose, payload);
  return mac ? `${payload}.${mac}` : null;
}

function readPayload(purpose, token) {
  if (typeof token !== 'string' || token.length > 3500 || !/^[\w-]+\.[\w-]{43}$/.test(token)) return null;
  const [payload, mac] = token.split('.');
  const expected = securityMac(purpose, payload);
  return expected && safeEqual(mac, expected) ? Buffer.from(payload, 'base64url') : null;
}

function readToken(purpose, token) {
  const payload = readPayload(purpose, token);
  if (!payload) return null;
  try {
    return JSON.parse(payload.toString());
  } catch {
    return null;
  }
}

function sealPenalty(data) {
  const key = securityMac('penalty-encryption', 'v1');
  if (!key) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(key, 'base64url'), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  return signPayload('penalty', Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url'));
}

function openPenalty(token) {
  const payload = readPayload('penalty', token);
  if (!payload || payload.length < 29) return null;
  const key = Buffer.from(securityMac('penalty-encryption', 'v1'), 'base64url');
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, payload.subarray(0, 12));
    decipher.setAuthTag(payload.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString());
  } catch {
    return null;
  }
}

module.exports = { safeEqual, securityMac, signToken, readToken, sealPenalty, openPenalty };
