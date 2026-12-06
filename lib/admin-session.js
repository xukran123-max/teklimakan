const crypto = require('node:crypto');
const COOKIE = '__Host-teklimakan_admin';
function signingSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || process.env.TELEGRAM_BOT_TOKEN || process.env.META_PAGE_ACCESS_TOKEN || process.env.WHATSAPP_API_TOKEN || '';
}
function signature(value) {
  return crypto.createHmac('sha256', signingSecret()).update(value).digest('hex');
}
function createSessionCookie() {
  if (!signingSecret()) return null;
  const value = String(Date.now() + 8 * 60 * 60 * 1000);
  return `${COOKIE}=${value}.${signature(value)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800`;
}
function hasAdminSession(req) {
  if (!signingSecret()) return false;
  const token = String(req.headers?.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  if (!token || !/^\d{13}\.[a-f0-9]{64}$/.test(token)) return false;
  const [expiry, mac] = token.split('.');
  return Number(expiry) > Date.now() && Number(expiry) <= Date.now() + 28800000 && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(signature(expiry)));
}
module.exports = { createSessionCookie, hasAdminSession };
