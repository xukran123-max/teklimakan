const crypto = require('node:crypto');
const COOKIE = '__Host-teklimakan_admin';
const SESSION_SECONDS = 14400;
const SESSION_MS = SESSION_SECONDS * 1000;
function signingSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || process.env.TELEGRAM_BOT_TOKEN || process.env.META_PAGE_ACCESS_TOKEN || process.env.WHATSAPP_API_TOKEN || '';
}
function signature(value) {
  return crypto.createHmac('sha256', signingSecret()).update(value).digest('hex');
}
function adminCookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
function readCookie(req, name) {
  return String(req.headers?.cookie || '').split(';').map(s => s.trim())
    .find(s => s.startsWith(name + '='))?.slice(name.length + 1);
}
function createSessionCookie() {
  if (!signingSecret()) return null;
  const value = String(Date.now() + SESSION_MS);
  return adminCookie(COOKIE, `${value}.${signature(value)}`, SESSION_SECONDS);
}
function clearSessionCookie() {
  return adminCookie(COOKIE, '', 0);
}
function hasAdminSession(req) {
  if (!signingSecret()) return false;
  const token = readCookie(req, COOKIE);
  if (!token || !/^\d{13}\.[a-f0-9]{64}$/.test(token)) return false;
  const [expiry, mac] = token.split('.');
  const now = Date.now();
  return Number(expiry) > now && Number(expiry) <= now + SESSION_MS && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(signature(expiry)));
}
module.exports = { createSessionCookie, clearSessionCookie, hasAdminSession, signingSecret, adminCookie, readCookie };
