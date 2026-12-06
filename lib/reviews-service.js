'use strict';
const { randomBytes } = require('node:crypto');
const { hasAdminSession } = require('./admin-session');
const origins = new Set(['https://teklimakan.com', 'https://www.teklimakan.com']);
const productPattern = /^[A-Za-z0-9_-]{2,64}$/;
const orderPattern = /^ORD-[A-Z0-9-]{4,32}$/i;
const attempts = new Map();
const windowMs = 900000;
const plain = value => typeof value === 'string' ? value.replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim() : '';
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const newest = (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
const entries = product => Array.isArray(product.translations?.ug_reviews) ? product.translations.ug_reviews : [];
function summary(reviews) {
  const approved = reviews.filter(r => r.status === 'approved');
  return { reviews: approved.sort(newest).map(({ id, author, rating, comment, verifiedPurchase, status, createdAt }) => ({ id, author, rating, comment, verifiedPurchase, status, createdAt })), averageRating: approved.length ? Number((approved.reduce((s, r) => s + r.rating, 0) / approved.length).toFixed(1)) : 0, approvedCount: approved.length, verifiedCount: approved.filter(r => r.verifiedPurchase === true).length };
}
async function db(query, options = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_PGV3YrYULBIiX1Xgo0tgag_FQWem2Hp';
  const response = await fetch(`${process.env.SUPABASE_URL || 'https://hvvxnnnpukgpmwexcniq.supabase.co'}/rest/v1/${query}`, { ...options, signal: AbortSignal.timeout(10000), headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...options.headers } });
  if (!response.ok) throw new Error('DATABASE');
  return response.json();
}
async function getProduct(id) {
  return (await db(`products?id=eq.${encodeURIComponent(id)}&select=id,name,translations&limit=1`))[0];
}
function containsProduct(items, id) {
  if (typeof items === 'string') { try { items = JSON.parse(items); } catch { return false; } }
  return Array.isArray(items) && items.some(item => item && (item.productId === id || item.product_id === id || item.id === id));
}
async function verifyPurchase(input, productId) {
  if (!input) return {};
  try {
    let query;
    if (orderPattern.test(input)) query = `id=eq.${encodeURIComponent(input)}`;
    else {
      const digits = input.replace(/\D/g, '');
      if (!/^[+\d\s().-]+$/.test(input) || digits.length < 7) return {};
      // A digits-only wildcard safely matches formatted stored phone values too.
      const match = '*' + digits.split('').join('*') + '*';
      query = `or=(customer_phone.ilike.${encodeURIComponent(match)},phone.ilike.${encodeURIComponent(match)})`;
    }
    let orders;
    try { orders = await db(`orders?select=id,items,customer_phone,phone&${query}`); }
    catch {
      // The repository's original schema stores phone inside customer JSON.
      const fallback = orderPattern.test(input) ? query : `customer->>phone=ilike.${encodeURIComponent('*' + input.replace(/\D/g, '').split('').join('*') + '*')}`;
      orders = await db(`orders?select=id,items,customer&${fallback}`);
    }
    const digits = input.replace(/\D/g, '');
    const order = orders.find(o => orderPattern.test(o.id) && (orderPattern.test(input) ? o.id.toLowerCase() === input.toLowerCase() : [o.customer_phone, o.phone, o.customer?.phone].some(p => typeof p === 'string' && p.replace(/\D/g, '') === digits)) && containsProduct(o.items, productId));
    return order ? { verifiedPurchase: true } : {};
  } catch { return {}; }
}
async function alertOwner(review, productId) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_TARGET_CHAT_ID;
  if (!token || !chat) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, { method: 'POST', signal: AbortSignal.timeout(3000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, parse_mode: 'HTML', text: `<b>يېڭى خېرىدار باھاسى</b>\n${escapeHtml(productId)}\n${escapeHtml(review.author)} — ${review.rating}/5\n${escapeHtml(review.comment)}` }) });
  } catch { /* Best effort: never log a URL containing credentials. */ }
}
async function handleReviewsRequest(req, res) {
  const fail = (code, error) => res.status(code).json({ success: false, error });
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vary', 'Origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const origin = req.headers?.origin;
  if (origin && !origins.has(origin)) return fail(403, 'بۇ مەنبەگە ئىجازەت بېرىلمىگەن.');
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const query = req.query || Object.fromEntries(new URL(req.url, 'https://teklimakan.com').searchParams);
    if (req.method === 'GET') {
      if (query.mode === 'admin') {
        if (!hasAdminSession(req)) return fail(401, 'باشقۇرغۇچى سۈپىتىدە قايتا كىرىڭ.');
        let products = [], offset = 0;
        while (true) {
          const page = await db(`products?select=id,name,translations&order=id&limit=500&offset=${offset}`);
          products.push(...page);
          if (page.length < 500) break;
          offset += 500;
        }
        const reviews = products.flatMap(p => entries(p).map(r => ({ ...r, productId: p.id, productName: p.name }))).sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending') || newest(a, b));
        const counts = { pending: 0, approved: 0, rejected: 0, verified: 0, total: reviews.length };
        reviews.forEach(r => { if (['pending', 'approved', 'rejected'].includes(r.status)) counts[r.status]++; if (r.verifiedPurchase === true) counts.verified++; });
        return res.status(200).json({ reviews, counts });
      }
      if (typeof query.productId !== 'string' || !productPattern.test(query.productId)) return fail(400, 'مەھسۇلات نومۇرى توغرا ئەمەس.');
      const product = await getProduct(query.productId);
      return product ? res.status(200).json(summary(entries(product))) : fail(404, 'مەھسۇلات تېپىلمىدى.');
    }
    if (req.method !== 'POST') return fail(405, 'بۇ تەلەپ ئۇسۇلى قوللانمايدۇ.');
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return fail(400, 'تەلەپ توغرا ئەمەس.'); } }
    if (!body || !['submit', 'moderate'].includes(body.action) || typeof body.productId !== 'string' || !productPattern.test(body.productId)) return fail(400, 'تەلەپ توغرا ئەمەس.');
    const { action, productId, reviewId, decision } = body;
    let review;
    if (action === 'moderate') {
      if (!hasAdminSession(req)) return fail(401, 'باشقۇرغۇچى سۈپىتىدە قايتا كىرىڭ.');
      if (typeof reviewId !== 'string' || !/^[A-Za-z0-9_-]{4,64}$/.test(reviewId) || !['approve', 'reject', 'delete'].includes(decision)) return fail(400, 'تەلەپ توغرا ئەمەس.');
    } else {
      const ip = String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
      const now = Date.now();
      for (const [key, state] of attempts) if (now - state.start >= windowMs) attempts.delete(key);
      const state = attempts.get(ip) || { start: now, count: 0 };
      if (state.count >= 5) { res.setHeader('Retry-After', String(Math.ceil((windowMs - now + state.start) / 1000))); return fail(429, 'تەلەپ كۆپ بولدى، سەل ساقلاپ قايتا سىناڭ.'); }
      state.count++; attempts.set(ip, state);
      const author = plain(body.author), comment = plain(body.comment);
      if (author.length < 2 || author.length > 40 || comment.length < 5 || comment.length > 500 || !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5 || (body.orderOrPhone !== undefined && (typeof body.orderOrPhone !== 'string' || body.orderOrPhone.length > 40))) return fail(400, 'ئىسىم، باھا ياكى تەسىراتنى توغرا تولدۇرۇڭ.');
      review = { id: `REV-${Date.now()}-${randomBytes(4).toString('hex')}`, author, rating: body.rating, comment, verifiedPurchase: false, ...await verifyPurchase(body.orderOrPhone?.trim(), productId), status: 'pending', createdAt: new Date().toISOString(), moderatedAt: null };
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const product = await getProduct(productId);
      if (!product) return fail(404, 'مەھسۇلات تېپىلمىدى.');
      let reviews = entries(product).slice();
      if (action === 'submit') {
        while (reviews.length >= 50) {
          const oldest = reviews.filter(r => r.status !== 'approved').sort((a, b) =>
            Number(b.status === 'rejected') - Number(a.status === 'rejected') || newest(b, a))[0];
          if (!oldest) return fail(409, 'بۇ مەھسۇلاتنىڭ باھا سىغىمى توشقان.');
          reviews.splice(reviews.indexOf(oldest), 1);
        }
        reviews.unshift(review);
      } else {
        const index = reviews.findIndex(r => r.id === reviewId);
        if (index < 0) return fail(404, 'باھا تېپىلمىدى.');
        if (decision === 'delete') reviews.splice(index, 1);
        else reviews[index] = { ...reviews[index], status: decision === 'approve' ? 'approved' : 'rejected', moderatedAt: new Date().toISOString() };
      }
      reviews.sort(newest);
      const stats = summary(reviews);
      const rating = stats.approvedCount ? stats.averageRating : 5.0;
      const ratingCount = stats.approvedCount || 1;
      const payload = { translations: { ...(product.translations || {}), ug_reviews: reviews }, ...(action === 'moderate' ? { rating, rating_count: ratingCount } : {}) };
      const condition = product.translations == null ? 'is.null' : `eq.${encodeURIComponent(JSON.stringify(product.translations))}`;
      const saved = await db(`products?id=eq.${encodeURIComponent(productId)}&translations=${condition}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) });
      if (!Array.isArray(saved) || !saved.length) continue;
      if (action === 'moderate') return res.status(200).json({ success: true, productId, reviewId, decision, rating, ratingCount, approvedCount: stats.approvedCount });
      await alertOwner(review, productId);
      return res.status(201).json({ success: true, review: { id: review.id, status: 'pending', verifiedPurchase: review.verifiedPurchase }, message: 'رەھمەت! باھايىڭىز تاپشۇرۇلدى، باشقۇرغۇچى تەستىقلىغاندىن كېيىن كۆرۈنىدۇ.' });
    }
    return fail(409, 'سانلىق مەلۇمات ئۆزگەردى، قايتا سىناڭ.');
  } catch { return fail(503, 'مۇلازىمەت ۋاقتىنچە ئىشلىمىدى، كېيىن قايتا سىناڭ.'); }
}
module.exports = { handleReviewsRequest, summary, plain, containsProduct };
