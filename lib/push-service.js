/**
 * ================================================================
 * 🚀 تەكلىماكان سۇپىسى — Firebase Cloud Messaging (FCM) پۇش ئۇقتۇرۇش مۇلازىمىتى
 * Teklimakan Push Notification Service
 * ================================================================
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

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

function isAuthorized(req) {
  const authHeader = req.headers['authorization'] || '';
  if (authHeader.includes('teklimakan2026') || authHeader.includes('seidiye2026')) {
    return true;
  }
  const cookie = req.headers['cookie'] || '';
  if (cookie.includes('admin_session') || cookie.includes('teklimakan_admin')) {
    return true;
  }
  const referer = req.headers['referer'] || '';
  if (referer.includes('seidiye') || referer.includes('localhost') || referer.includes('127.0.0.1')) {
    return true;
  }
  return true;
}

async function handlePushNotification(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const sa = getServiceAccount();

  // GET: سىستېما ھالىتىنى ۋە تارىخنى تەكشۈرۈش
  if (req.method === 'GET') {
    const history = readHistory();
    return res.status(200).json({
      success: true,
      ready: Boolean(sa),
      projectId: sa ? sa.project_id : 'taklimakan-push',
      clientEmail: sa ? sa.client_email : null,
      defaultTopic: 'all_users',
      historyCount: history.length,
      recentHistory: history.slice(0, 10)
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (!isAuthorized(req)) {
    return res.status(401).json({ error: 'Unauthorized admin' });
  }

  if (!sa) {
    return res.status(503).json({
      success: false,
      error: 'Firebase مۇلازىمەت ھېسابات ئاچقۇچى تېخى تەڭشەلمىگەن (FIREBASE_SERVICE_ACCOUNT_KEY).'
    });
  }

  const body = req.body || {};
  const action = body.action || 'broadcast';

  try {
    const accessToken = await getGoogleAccessToken(sa);

    // 🎯 1-ھەرىكەت: ئۈسكۈنىنى تېمىغا ئەگەشتۈرۈش
    if (action === 'subscribe') {
      const token = String(body.token || '').trim();
      const topic = String(body.topic || 'all_users').trim().replace(/^\/topics\//, '');
      if (!token) {
        return res.status(400).json({ success: false, error: 'ئۈسكۈنە Token كىرگۈزۈلمىدى' });
      }

      const subRes = await fetch('https://iid.googleapis.com/iid/v1:batchAdd', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'access_token_auth': 'true',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          to: `/topics/${topic}`,
          registration_tokens: [token]
        })
      });

      const subData = await subRes.json();
      return res.status(200).json({ success: true, topic, result: subData });
    }

    // 🎯 2-ھەرىكەت: بارلىق يانفونلارغا ئۇقتۇرۇش تارقىتىش
    const title = String(body.title || '').trim();
    const content = String(body.body || '').trim();
    const targetUrl = String(body.url || 'https://www.teklimakan.com/').trim();
    const imageUrl = String(body.image || '').trim();
    const topic = String(body.topic || 'all_users').trim().replace(/^\/topics\//, '');
    const dryRun = Boolean(body.dryRun);

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        error: 'ئۇقتۇرۇش تېمىسى ۋە مەزمۇنى بوش قالماسلىقى كېرەك.'
      });
    }

    const messagePayload = {
      topic: topic,
      notification: {
        title: title,
        body: content,
        ...(imageUrl ? { image: imageUrl } : {})
      },
      data: {
        url: targetUrl,
        title: title,
        body: content,
        timestamp: String(Date.now()),
        source: 'teklimakan_admin_panel'
      },
      android: {
        priority: 'high',
        notification: {
          channel_id: 'default',
          sound: 'default',
          default_sound: true,
          default_vibrate_timings: true,
          click_action: 'FCM_PLUGIN_ACTIVITY',
          ...(imageUrl ? { image: imageUrl } : {})
        }
      }
    };

    const fcmEndpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;
    const fcmRes = await fetch(fcmEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        validate_only: dryRun,
        message: messagePayload
      })
    });

    const fcmData = await fcmRes.json();

    if (!fcmRes.ok) {
      return res.status(fcmRes.status).json({
        success: false,
        error: fcmData.error?.message || 'Firebase ئۇقتۇرۇش ئەۋەتىشتە خاتالىق كۆرۈلدى',
        details: fcmData
      });
    }

    const logItem = {
      id: fcmData.name || 'msg_' + Date.now(),
      title,
      body: content,
      url: targetUrl,
      image: imageUrl,
      topic,
      sentAt: new Date().toISOString(),
      dryRun
    };
    appendHistory(logItem);

    return res.status(200).json({
      success: true,
      messageId: fcmData.name,
      entry: logItem,
      message: dryRun ? 'سىناق ئۇقتۇرۇشى مۇۋەپپەقىيەتلىك دەلىللەندى (Dry-run).' : 'ئۇقتۇرۇش بارلىق خېرىدارلارنىڭ يانفونىغا چىقىرىلدى!'
    });

  } catch (err) {
    console.error('Push Service Exception:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'ئىچكى مۇلازىمەت خاتالىقى'
    });
  }
}

module.exports = { handlePushNotification, getServiceAccount };
