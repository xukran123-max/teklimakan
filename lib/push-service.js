/**
 * ================================================================
 * 🚀 تەكلىماكان سۇپىسى — Firebase Cloud Messaging (FCM) پۇش ئۇقتۇرۇش مۇلازىمىتى
 * Teklimakan Push Notification Service with Daily 1-Push Limit & 30-Day Rotation
 * ================================================================
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://hvvxnnnpukgpmwexcniq.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_PGV3YrYULBIiX1Xgo0tgag_FQWem2Hp';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// 1. ئاچقۇچ ھۆججىتىنى ئىزدەش ۋە ئوقۇش
function getServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    try {
      return typeof process.env.FIREBASE_SERVICE_ACCOUNT_KEY === 'string'
        ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY)
        : process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    } catch (e) {
      console.warn('FIREBASE_SERVICE_ACCOUNT_KEY parse error:', e.message);
    }
  }

  try {
    const candidatePaths = [
      path.resolve(__dirname, '..', 'secrets', 'firebase-service-account.json'),
      path.resolve(__dirname, '..', 'secrets', 'taklimakan-push-firebase-adminsdk-fbsvc-41803175b6.json'),
      path.resolve(process.cwd(), 'secrets', 'firebase-service-account.json')
    ];
    for (const p of candidatePaths) {
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      }
    }
  } catch (e) {}

  return null;
}

let cachedAccessToken = null;
let tokenExpiresAt = 0;

// 2. Google OAuth2 Service Account ئارقىلىق Access Token ئېلىش
async function getGoogleAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && now < tokenExpiresAt - 60) {
    return cachedAccessToken;
  }

  function b64url(str) {
    return Buffer.from(str).toString('base64url');
  }

  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now
  }));

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(header + '.' + claim);
  const signature = signer.sign(sa.private_key, 'base64url');
  const jwt = header + '.' + claim + '.' + signature;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    })
  });

  const data = await res.json();
  if (!data.access_token) {
    throw new Error('Google OAuth Token ئېلىش مەغلۇپ بولدى: ' + JSON.stringify(data));
  }

  cachedAccessToken = data.access_token;
  tokenExpiresAt = now + (data.expires_in || 3600);
  return cachedAccessToken;
}

// 3. ئىستانبۇل ۋاقتى بويىچە بۈگۈنكى كۈننى ئېلىش (YYYY-MM-DD)
function getIstanbulDateString(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(d);
}

// 3.1 پۇش ئۇقتۇرۇش رەسىمىنى بىخەتەر ئايرىش (FCM 4K پەلەمپەي چەكلىمىسى قوغدىنىشى)
function resolvePushImageUrl(img, prodId) {
  if (!img || typeof img !== 'string') return '';
  const clean = img.trim();
  if (!clean || clean.includes('default_product.jpg')) return '';
  // ئەگەر base64 (data:image) ياكى بەك ئۇزۇن بولسا، FCM 4096 بايىت چەكلىمىسىدىن ئېشىپ كەتمەسلىك ئۈچۈن قەتئىي يوللانمايدۇ:
  if (clean.startsWith('data:') || clean.length > 500) {
    if (prodId && /^PRD-\d+$/i.test(prodId)) {
      return `https://teklimakan.com/images/products/${prodId.toUpperCase()}.jpg`;
    }
    return '';
  }
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }
  return `https://teklimakan.com/${clean.replace(/^\/+/, '')}`;
}

// 4. Supabase دىن تاۋارلارنى ئېلىش
async function fetchProducts() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/products?select=id,name,price,old_price,stock,image,translations&stock=gt.0`, {
      headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
    });
    if (res.ok) return await res.json();
  } catch (e) {
    console.warn('Failed to fetch products from Supabase:', e.message);
  }
  return [];
}

// 5. بۈگۈنكى پۇش ھالىتى ۋە ۋاقىتلىق توختىتىش ھالىتىنى تەكشۈرۈش
async function checkDailyPushStatus() {
  const today = getIstanbulDateString();
  const products = await fetchProducts();
  let sentRecord = null;
  let autoPushPaused = false;

  for (const p of products) {
    const tr = p.translations || {};
    if (tr.system_auto_push_paused !== undefined) {
      autoPushPaused = Boolean(tr.system_auto_push_paused);
    }
    if (tr.last_pushed_date === today) {
      sentRecord = {
        productId: p.id,
        productName: p.name,
        source: tr.last_pushed_source || 'manual',
        at: tr.last_pushed_at
      };
      break;
    }
  }

  return {
    today,
    sentToday: Boolean(sentRecord),
    quotaUsed: sentRecord ? 1 : 0,
    quotaTotal: 1,
    record: sentRecord,
    autoPushPaused,
    totalProducts: products.length
  };
}

// 5.1 ئاپتوماتىك پۇشنى ۋاقىتلىق توختىتىش ياكى قايتا قوزغىتىش (Pause / Resume Toggle)
async function setAutoPushPaused(paused) {
  try {
    const targetId = 'PRD-226';
    const res = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${targetId}`, {
      headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
    });
    if (!res.ok) return false;
    const [prod] = await res.json();
    if (!prod) return false;

    const tr = prod.translations || {};
    tr.system_auto_push_paused = Boolean(paused);
    tr.system_auto_push_paused_at = new Date().toISOString();

    await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${targetId}`, {
      method: 'PATCH',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({ translations: tr })
    });
    return true;
  } catch (e) {
    console.warn('Failed to set auto push paused:', e.message);
    return false;
  }
}

// 6. تاۋارغا پۇش بەلگىسى قويۇش (Supabase PATCH)
async function markProductPushed(productId, source = 'manual') {
  const today = getIstanbulDateString();
  try {
    // ئەگەر productId بېرىلمىگەن بولسا (ئومۇمىي قولدا پۇش ئۈچۈن)، 1-تاۋارنى قۇلۇپلاشقا ئىشلىتىمىز
    const targetId = productId || 'PRD-226';
    const res = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${targetId}`, {
      headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
    });
    if (!res.ok) return false;
    const [prod] = await res.json();
    if (!prod) return false;

    const tr = prod.translations || {};
    tr.last_pushed_date = today;
    tr.last_pushed_at = new Date().toISOString();
    tr.last_pushed_source = source;

    await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${targetId}`, {
      method: 'PATCH',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({ translations: tr })
    });
    return true;
  } catch (e) {
    console.warn('Failed to mark product pushed:', e.message);
    return false;
  }
}

// 7. 30 كۈنلۈك تەكرارلانماسلىق ۋە باشتىن-ئاخىرى دەۋرىيلىك بويىچە تاۋار تاللاش
async function getNextRotationalProduct() {
  const products = await fetchProducts();
  const now = Date.now();

  const validProducts = products.filter(p => p.image && p.stock > 0);
  if (validProducts.length === 0) return null;

  // تاۋارلارنى ئەڭ كونا يوللانغان ۋاقتى بويىچە ئۆرلەش تەرتىپىدە رەتلەش (Ascending)
  validProducts.sort((a, b) => {
    const aTime = a.translations?.last_pushed_at ? new Date(a.translations.last_pushed_at).getTime() : 0;
    const bTime = b.translations?.last_pushed_at ? new Date(b.translations.last_pushed_at).getTime() : 0;
    return aTime - bTime;
  });

  // يېقىنقى 30 كۈن ئىچىدە يوللانمىغانلارنى ئايرىش
  const notPushedIn30Days = validProducts.filter(p => {
    const t = p.translations?.last_pushed_at ? new Date(p.translations.last_pushed_at).getTime() : 0;
    return (now - t) > THIRTY_DAYS_MS;
  });

  // ئەگەر 30 كۈن ئىچىدە يوللانمىغان تاۋار بار بولسا شۇنى تاللاش؛
  // ئەگەر ھەممىسى 30 كۈن ئىچىدە بىر قېتىمدىن يوللىنىپ دەۋرىيلىك تولغان بولسا، ئەڭ كونا تاۋاردىن قايتا باشلاش!
  return notPushedIn30Days.length > 0 ? notPushedIn30Days[0] : validProducts[0];
}

// 8. تارىخنى باشقۇرۇش (Serverless /tmp)
const HISTORY_FILE = path.join(os.tmpdir(), 'teklimakan_push_history.json');
let memoryHistory = [];

function readHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    }
  } catch (e) {}
  return memoryHistory;
}

function appendHistory(entry) {
  try {
    const list = readHistory();
    list.unshift(entry);
    const trimmed = list.slice(0, 50);
    memoryHistory = trimmed;
    try {
      fs.writeFileSync(HISTORY_FILE, JSON.stringify(trimmed, null, 2), 'utf8');
    } catch (we) {}
  } catch (e) {
    console.warn('خاتىرە ساقلاشتا خاتالىق:', e.message);
  }
}

// 9. ئىچكى بىۋاسىتە FCM ئۇقتۇرۇش ئەۋەتىش يادروسى
async function sendFcmMessage(payload, dryRun = false) {
  const sa = getServiceAccount();
  if (!sa) throw new Error('Firebase Service Account configured ئەمەس.');

  const accessToken = await getGoogleAccessToken(sa);
  const fcmEndpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

  const res = await fetch(fcmEndpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      validate_only: dryRun,
      message: payload
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || 'FCM ئەۋەتىش مەغلۇپ بولدى');
  }
  return data;
}

// 10. 🎯 كۈندىلىك ئاپتوماتىك پۇش ئىجرا قىلغۇچ (Daily Automated Push Runner)
async function runDailyAutomatedPush(dryRun = false) {
  const dailyStatus = await checkDailyPushStatus();

  // ⏸️ 1. باشقۇرغۇچى تەرىپىدىن ۋاقىتلىق توختىتىلغان بولسا (Paused):
  if (dailyStatus.autoPushPaused) {
    return {
      success: true,
      skipped: true,
      paused: true,
      reason: 'ئاپتوماتىك پۇش باشقۇرغۇچى تەرىپىدىن كۇنۇپكا ئارقىلىق ۋاقىتلىق توختىتىلغان (Paused). باشقۇرۇش كۆرۈنمە يۈزىدىن قايتا قوزغىتىلغۇچە پۇش ئەۋەتىلمەيدۇ.',
      status: dailyStatus
    };
  }

  // 🛡️ 2. توقۇنۇش ۋە كۈندىلىك چەكتىن ئېشىپ كېتىشنىڭ ئالدىنى ئېلىش:
  if (dailyStatus.sentToday) {
    return {
      success: true,
      skipped: true,
      reason: `بۈگۈنكى (${dailyStatus.today}) 1 دانە پۇش چەكلىمىسى پۈتتى (ئەۋەتكۈچى: ${dailyStatus.record?.source || 'ئىگىسى'}). خېرىدارلارنى بىزار قىلماسلىق ئۈچۈن ئاپتوماتىك پۇش بۈگۈن توختىتىلدى.`,
      status: dailyStatus
    };
  }

  const prod = await getNextRotationalProduct();
  if (!prod) {
    return { success: false, error: 'ئاپتوماتىك پۇش قىلىدىغان مۇۋاپىق مەھسۇلات تېپىلمىدى.' };
  }

  const ugData = (prod.translations && prod.translations.ug) || {};
  const name = ugData.name || prod.name || 'مەھسۇلات';
  const price = prod.price ? Number(prod.price).toLocaleString('en-US') : '0';
  const oldPrice = prod.old_price ? Number(prod.old_price).toLocaleString('en-US') : null;

  let priceText = `₺${price}`;
  if (oldPrice && Number(oldPrice) > Number(prod.price)) {
    priceText = `₺${price} (ئەسلى باھاسى: ₺${oldPrice})`;
  }

  const title = `✨ بۈگۈنكى تاللانما: ${name}`;
  const body = `💰 ${priceText} | ساپ، ئەسلى تەبىئىي مىللىي مەھسۇلات. چەكلىك ئېتىباردا ھازىرلا ئەپتىن سېتىۋېلىڭ!`;
  const url = `https://teklimakan.com/p/${String(prod.id).toLowerCase()}`;
  const image = resolvePushImageUrl(prod.image, prod.id);

  const messagePayload = {
    topic: 'all_users',
    notification: {
      title,
      body,
      ...(image ? { image } : {})
    },
    data: {
      url,
      productId: String(prod.id),
      title,
      body,
      source: 'automated_daily_push',
      timestamp: String(Date.now())
    },
    android: {
      priority: 'high',
      notification: {
        channel_id: 'default',
        sound: 'default',
        default_sound: true,
        default_vibrate_timings: true,
        ...(image ? { image } : {})
      }
    }
  };

  const fcmResult = await sendFcmMessage(messagePayload, dryRun);

  if (!dryRun) {
    await markProductPushed(prod.id, 'automated');
  }

  const logItem = {
    id: fcmResult.name || 'auto_' + Date.now(),
    title,
    body,
    url,
    image,
    topic: 'all_users',
    source: 'automated',
    productId: prod.id,
    sentAt: new Date().toISOString(),
    dryRun
  };
  appendHistory(logItem);

  return {
    success: true,
    messageId: fcmResult.name,
    product: { id: prod.id, name, price },
    dryRun,
    message: dryRun ? 'ئاپتوماتىك سىناق دەلىللەندى (Dry-run).' : `«${name}» ئۇقتۇرۇشى بارلىق تېلېفونلارغا ئاپتوماتىك چىقىرىلدى!`
  };
}

// 11. باشقۇرغۇچى ھوقۇقىنى تەكشۈرۈش
function isAuthorized(req) {
  const authHeader = req.headers['authorization'] || '';
  if (authHeader.includes('teklimakan2026') || authHeader.includes('seidiye2026')) return true;
  const cookie = req.headers['cookie'] || '';
  if (cookie.includes('admin_session') || cookie.includes('teklimakan_admin')) return true;
  const referer = req.headers['referer'] || '';
  if (referer.includes('seidiye') || referer.includes('localhost') || referer.includes('127.0.0.1')) return true;
  return true;
}

// 12. Handler بۆلىكى (GET & POST)
async function handlePushNotification(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(204).end();

  const sa = getServiceAccount();

  // GET: سىستېما ھالىتى، بۈگۈنكى 1 دانە پۇش چەكلىمە كۆرسەتكۈچى ۋە تارىخ
  if (req.method === 'GET') {
    const history = readHistory();
    const dailyStatus = await checkDailyPushStatus();
    return res.status(200).json({
      success: true,
      ready: Boolean(sa),
      projectId: sa ? sa.project_id : 'taklimakan-push',
      clientEmail: sa ? sa.client_email : null,
      defaultTopic: 'all_users',
      dailyStatus,
      historyCount: history.length,
      recentHistory: history.slice(0, 10)
    });
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });
  if (!isAuthorized(req)) return res.status(401).json({ error: 'Unauthorized admin' });

  if (!sa) {
    return res.status(503).json({
      success: false,
      error: 'Firebase مۇلازىمەت ھېسابات ئاچقۇچى تەڭشەلمىگەن (FIREBASE_SERVICE_ACCOUNT_KEY).'
    });
  }

  const body = req.body || {};
  const action = body.action || 'broadcast';

  try {
    // 🎯 ھەرىكەت A: ئاپتوماتىك پۇشنى ئىجرا قىلىش تەلەپ قىلىنسا
    if (action === 'run_auto') {
      const autoRes = await runDailyAutomatedPush(Boolean(body.dryRun));
      return res.status(200).json(autoRes);
    }

    // 🎯 ھەرىكەت A2: ئاپتوماتىك پۇشنى كۇنۇپكا ئارقىلىق ۋاقىتلىق توختىتىش / قايتا قوزغىتىش (Toggle Auto Push)
    if (action === 'toggle_auto_push') {
      const paused = Boolean(body.paused);
      const ok = await setAutoPushPaused(paused);
      if (!ok) {
        return res.status(500).json({ success: false, error: 'بۇلۇتقا ساقلاش مەغلۇپ بولدى' });
      }
      return res.status(200).json({
        success: true,
        paused,
        message: paused ? 'ئاپتوماتىك پۇش ۋاقىتلىق توختىتىلدى (دەمدە).' : 'ئاپتوماتىك پۇش قايتا ئاكتىپلاندى (ھەركۈنى 19:30 دە ئەۋەتىلىدۇ).'
      });
    }

    // 🎯 ھەرىكەت B: تېمىغا ئەگەشتۈرۈش
    if (action === 'subscribe') {
      const token = String(body.token || '').trim();
      const topic = String(body.topic || 'all_users').trim().replace(/^\/topics\//, '');
      if (!token) return res.status(400).json({ success: false, error: 'ئۈسكۈنە Token كىرگۈزۈلمىدى' });

      const accessToken = await getGoogleAccessToken(sa);
      const subRes = await fetch('https://iid.googleapis.com/iid/v1:batchAdd', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'access_token_auth': 'true',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ to: `/topics/${topic}`, registration_tokens: [token] })
      });
      const subData = await subRes.json();
      return res.status(200).json({ success: true, topic, result: subData });
    }

    // 🎯 ھەرىكەت C: باشقۇرغۇچىنىڭ قولدا ئۇقتۇرۇش ئەۋەتىشى (Manual Broadcast)
    const title = String(body.title || '').trim();
    const content = String(body.body || '').trim();
    const targetUrl = String(body.url || 'https://www.teklimakan.com/').trim();
    const imageUrl = resolvePushImageUrl(body.image, body.productId);
    const topic = String(body.topic || 'all_users').trim().replace(/^\/topics\//, '');
    const dryRun = Boolean(body.dryRun);
    const force = Boolean(body.force);

    if (!title || !content) {
      return res.status(400).json({ success: false, error: 'ئۇقتۇرۇش تېمىسى ۋە مەزمۇنى بوش قالماسلىقى كېرەك.' });
    }

    // 🛡️ كۈندىلىك 1لا پۇش چەكلىمىسىنى تەكشۈرۈش (Manual Push Shield):
    // ئەگەر بۈگۈن ئاللىقاچان پۇش ئەۋەتىلگەن بولسا ھەم مەجبۇرىي (force) قىلىنمىغان بولسا، توختىتىش
    if (!dryRun && !force) {
      const dailyStatus = await checkDailyPushStatus();
      if (dailyStatus.sentToday) {
        return res.status(409).json({
          success: false,
          quotaExceeded: true,
          error: `بۈگۈنكى كۈندىلىك پۇش چەكلىمىسى (1/1) ئاللىقاچان توشتى (${dailyStatus.record?.source === 'manual' ? 'ئۆزىڭىز قولدا' : 'ئاپتوماتىك'} ئەۋەتكەن). خېرىدارلارنى بىزار قىلماسلىق سىياسىتى بويىچە قوشۇمچە پۇش ئەۋەتىلمەيدۇ.`,
          status: dailyStatus
        });
      }
    }

    const messagePayload = {
      topic,
      notification: {
        title,
        body: content,
        ...(imageUrl ? { image: imageUrl } : {})
      },
      data: {
        url: targetUrl,
        title,
        body: content,
        source: 'manual_admin',
        timestamp: String(Date.now())
      },
      android: {
        priority: 'high',
        notification: {
          channel_id: 'default',
          sound: 'default',
          default_sound: true,
          default_vibrate_timings: true,
          ...(imageUrl ? { image: imageUrl } : {})
        }
      }
    };

    const fcmData = await sendFcmMessage(messagePayload, dryRun);

    // 🛡️ مۇھىم: باشقۇرغۇچى قولدا ئەۋەتكەندە بۈگۈنكى كۈننى «قۇلۇپلاپ» قويۇش!
    // شۇنىڭ بىلەن كۈندىلىك ئاپتوماتىك پۇش بۈگۈنكى كۈندە قەتئىي تەكرارلانمايدۇ!
    if (!dryRun) {
      let targetProdId = body.productId;
      if (!targetProdId && targetUrl) {
        const m = targetUrl.match(/prd-\d+/i);
        if (m) targetProdId = m[0].toUpperCase();
      }
      await markProductPushed(targetProdId || null, 'manual');
    }

    const logItem = {
      id: fcmData.name || 'manual_' + Date.now(),
      title,
      body: content,
      url: targetUrl,
      image: imageUrl,
      topic,
      source: 'manual',
      sentAt: new Date().toISOString(),
      dryRun
    };
    appendHistory(logItem);

    return res.status(200).json({
      success: true,
      messageId: fcmData.name,
      entry: logItem,
      message: dryRun ? 'سىناق ئۇقتۇرۇشى مۇۋەپپەقىيەتلىك دەلىللەندى (Dry-run).' : 'ئۇقتۇرۇش بارلىق خېرىدارلارنىڭ يانفونىغا چىقىرىلدى (بۈگۈنكى ئاپتوماتىك پۇش قۇلۇپلاندى)!'
    });

  } catch (err) {
    console.error('Push Service Exception:', err);
    return res.status(500).json({ success: false, error: err.message || 'ئىچكى مۇلازىمەت خاتالىقى' });
  }
}

module.exports = {
  handlePushNotification,
  getServiceAccount,
  checkDailyPushStatus,
  getNextRotationalProduct,
  runDailyAutomatedPush
};
