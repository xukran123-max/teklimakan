/**
 * ================================================================
 * 📸 تەكلىماكان سۇپىسى — Meta Graph API (Instagram & Facebook) ئاپتوماتىك نەشرىيات مۇلازىمىتى
 * Teklimakan Meta Social Media Auto-Publisher (Instagram Business & Facebook Page)
 * ================================================================
 */

const fs = require('fs');
const path = require('path');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://hvvxnnnpukgpmwexcniq.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_PGV3YrYULBIiX1Xgo0tgag_FQWem2Hp';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SOCIAL_CAPTION_STYLE_COUNT = 6;
const CREDENTIALS_FILE = path.resolve(__dirname, '..', 'secrets', 'meta-credentials.json');

// 1. Meta ئىجازەت ئاچقۇچلىرىنى ئوقۇش (مۇھىت ئۆزگەرگۈچىسى ياكى مەخپىي ھۆججەتتىن)
function getMetaCredentials() {
  let creds = {
    accessToken: process.env.META_PAGE_ACCESS_TOKEN || '',
    pageId: process.env.META_FACEBOOK_PAGE_ID || '',
    instagramId: process.env.META_INSTAGRAM_ACCOUNT_ID || '',
    autoPostPaused: false,
    postTime: '19:30',
    postDays: ['1', '2', '3', '4', '5', '6', '0'] // ھەپتىدە 7 كۈن
  };

  try {
    if (fs.existsSync(CREDENTIALS_FILE)) {
      const fileData = JSON.parse(fs.readFileSync(CREDENTIALS_FILE, 'utf8'));
      creds = { ...creds, ...fileData };
    }
  } catch (e) {
    console.warn('[MetaService] Credential file read warning:', e.message);
  }

  if (process.env.META_PAGE_ACCESS_TOKEN) creds.accessToken = process.env.META_PAGE_ACCESS_TOKEN;
  return creds;
}

// 2. Meta ئىجازەت ئاچقۇچلىرىنى پەقەت يەرلىك مەخپىي ھۆججەتكە ساقلاش
function saveMetaCredentials(newCreds) {
  try {
    const current = getMetaCredentials();
    const merged = {};
    for (const key of ['accessToken', 'pageId', 'instagramId']) {
      merged[key] = newCreds[key] !== undefined ? newCreds[key] : current[key];
    }
    merged.updatedAt = new Date().toISOString();
    let saved = false;

    // A. ئالدى بىلەن local secrets غا سىناش
    try {
      const dir = path.dirname(CREDENTIALS_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(merged, null, 2), 'utf8');
      saved = true;
    } catch (localErr) {
      // Vercel serverless read-only filesystem
    }

    if (!saved) {
      return { success: false, error: 'مەخپىي ھۆججەتكە ساقلىغىلى بولمىدى. Vercel نىڭ Environment Variables تەڭشىكىدە META_PAGE_ACCESS_TOKEN نى بەلگىلەڭ؛ سەھىپە كىملىكى ئۈچۈن META_FACEBOOK_PAGE_ID، Instagram كىملىكى ئۈچۈن META_INSTAGRAM_ACCOUNT_ID نى بەلگىلەڭ.' };
    }

    return { success: true, credentials: getSafeCredentials(merged) };
  } catch (e) {
    console.error('[MetaService] Credential save error:', e.message);
    return { success: false, error: e.message };
  }
}

// Only these non-secret fields may cross the Supabase boundary.
function validateSocialSettingsPatch(patch) {
  const settings = {};
  const invalid = message => {
    const error = new Error(message);
    error.statusCode = 400;
    throw error;
  };
  if (patch.postTime !== undefined) {
    if (typeof patch.postTime !== 'string' || patch.postTime.length !== 5 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(patch.postTime)) {
      invalid('يوللاش ۋاقتىنى HH:MM شەكلىدە توغرا كىرگۈزۈڭ.');
    }
    settings.postTime = patch.postTime;
  }
  if (patch.postDays !== undefined) {
    if (!Array.isArray(patch.postDays) || !patch.postDays.every(day => typeof day === 'string' && ['0', '1', '2', '3', '4', '5', '6'].includes(day))) {
      invalid('يوللاش كۈنلىرى 0 دىن 6 گىچە بولغان تېكىست قىممەتلىرىدىن تۈزۈلگەن تىزىملىك بولۇشى كېرەك.');
    }
    settings.postDays = [...new Set(patch.postDays)];
  }
  if (patch.autoPostPaused !== undefined) {
    if (typeof patch.autoPostPaused !== 'boolean') invalid('توختىتىش ھالىتى توغرا ياكى يالغان قىممەت بولۇشى كېرەك.');
    settings.autoPostPaused = patch.autoPostPaused;
  }
  return settings;
}

const SOCIAL_SETTINGS_URL = `${SUPABASE_URL}/rest/v1/products?id=eq.PRD-226`;
const SOCIAL_SETTINGS_HEADERS = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };

async function readSocialSettingsProduct() {
  const res = await fetch(SOCIAL_SETTINGS_URL, { headers: SOCIAL_SETTINGS_HEADERS });
  if (!res.ok) throw new Error('سوسيال مېدىيا تەڭشەكلىرىنى Supabase دىن ئوقۇغىلى بولمىدى.');
  const [product] = await res.json();
  if (!product) throw new Error('تەڭشەكلەرنى ساقلايدىغان PRD-226 تاۋارى تېپىلمىدى.');
  return product;
}

async function loadSocialSettingsFromSupabase() {
  const product = await readSocialSettingsProduct();
  const stored = product.translations?.system_social_settings || {};
  const settings = validateSocialSettingsPatch(stored);
  if (typeof stored.updatedAt === 'string') settings.updatedAt = stored.updatedAt;
  return settings;
}

async function saveSocialSettingsToSupabase(patch) {
  const validated = validateSocialSettingsPatch(patch);
  const product = await readSocialSettingsProduct();
  const translations = product.translations || {};
  const settings = {
    ...validateSocialSettingsPatch(getMetaCredentials()),
    ...validateSocialSettingsPatch(translations.system_social_settings || {}),
    ...validated,
    updatedAt: new Date().toISOString()
  };
  const res = await fetch(SOCIAL_SETTINGS_URL, {
    method: 'PATCH',
    headers: { ...SOCIAL_SETTINGS_HEADERS, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ translations: { ...translations, system_social_settings: settings } })
  });
  if (!res.ok) throw new Error('سوسيال مېدىيا تەڭشەكلىرىنى Supabase غا ساقلىغىلى بولمىدى.');
  return settings;
}

// ئاچقۇچنىڭ بىخەتەر يوشۇرۇلغان كۆرۈنۈشى (UI دا كۆرسىتىش ئۈچۈن)
function getSafeCredentials(creds = getMetaCredentials()) {
  const token = creds.accessToken || '';
  const maskedToken = token.length > 10 ? `${token.slice(0, 6)}...${token.slice(-4)}` : (token ? '******' : '');
  return {
    isConfigured: Boolean(creds.accessToken && (creds.pageId || creds.instagramId)),
    hasToken: Boolean(token),
    maskedToken,
    pageId: creds.pageId || '',
    instagramId: creds.instagramId || '',
    autoPostPaused: Boolean(creds.autoPostPaused),
    postTime: creds.postTime || '19:30',
    postDays: creds.postDays || ['1', '2', '3', '4', '5', '6', '0'],
    updatedAt: creds.updatedAt || null
  };
}

// 3. ئىستانبۇل ۋاقتى بويىچە بۈگۈنكى كۈننى ئېلىش (YYYY-MM-DD)
function getIstanbulDateString(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(d);
}

function getIstanbulDayOfWeek(d = new Date()) {
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Istanbul', weekday: 'short' }).format(d);
  return String(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday));
}

// 4. Meta ئۇلىنىشىنى سىناش (Graph API Token Validation)
async function testMetaConnection(tokenOverride = null, pageIdOverride = null, igIdOverride = null) {
  const creds = getMetaCredentials();
  const token = tokenOverride || creds.accessToken;
  const pageId = pageIdOverride || creds.pageId;
  const igId = igIdOverride || creds.instagramId;

  if (!token) {
    return { success: false, error: 'Meta Page Access Token كىرگۈزۈلمىگەن.' };
  }

  const results = {
    facebook: { connected: false, name: null, id: null, error: null },
    instagram: { connected: false, username: null, id: null, error: null }
  };

  try {
    // Facebook Page نى تەكشۈرۈش
    const fbTarget = pageId || 'me';
    const fbRes = await fetch(`https://graph.facebook.com/v20.0/${fbTarget}?fields=id,name,link&access_token=${token}`);
    const fbData = await fbRes.json();
    if (fbRes.ok && fbData.id) {
      results.facebook = {
        connected: true,
        name: fbData.name || 'Facebook Page',
        id: fbData.id,
        link: fbData.link || `https://facebook.com/${fbData.id}`
      };
    } else {
      results.facebook.error = fbData.error?.message || 'Facebook Page تۇتاشتۇرۇلمىدى';
    }

    // Instagram نى تەكشۈرۈش
    if (igId) {
      const igRes = await fetch(`https://graph.facebook.com/v20.0/${igId}?fields=id,username,name,profile_picture_url&access_token=${token}`);
      const igData = await igRes.json();
      if (igRes.ok && igData.id) {
        results.instagram = {
          connected: true,
          username: igData.username ? `@${igData.username}` : '@teklimakancom',
          name: igData.name || igData.username,
          id: igData.id,
          profilePic: igData.profile_picture_url || null
        };
      } else {
        results.instagram.error = igData.error?.message || 'Instagram Account تۇتاشتۇرۇلمىدى';
      }
    } else if (results.facebook.connected && results.facebook.id) {
      // ئەگەر Instagram ID بېرىلمىگەن بولسا، Facebook Page تىن ئاپتوماتىك بايقاش
      try {
        const linkRes = await fetch(`https://graph.facebook.com/v20.0/${results.facebook.id}?fields=instagram_business_account&access_token=${token}`);
        const linkData = await linkRes.json();
        if (linkData.instagram_business_account?.id) {
          const autoIgId = linkData.instagram_business_account.id;
          const autoIgRes = await fetch(`https://graph.facebook.com/v20.0/${autoIgId}?fields=id,username,name&access_token=${token}`);
          const autoIgData = await autoIgRes.json();
          if (autoIgRes.ok && autoIgData.id) {
            results.instagram = {
              connected: true,
              username: autoIgData.username ? `@${autoIgData.username}` : '@teklimakancom',
              name: autoIgData.name || autoIgData.username,
              id: autoIgData.id,
              autoDetected: true
            };
          }
        }
      } catch (e) {}
    }

    const anyConnected = results.facebook.connected || results.instagram.connected;
    return {
      success: anyConnected,
      results,
      message: anyConnected ? 'Meta مۇۋەپپەقىيەتلىك دەلىللەندى!' : 'Meta ئۇلىنىشىدا خاتالىق بايقالدى'
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// 5. Facebook Page قا رەسىم ۋە ئېلان پوستىنى چىقىرىش
async function publishToFacebookPage({ imageUrl, caption, pageId, accessToken }) {
  if (!pageId || !accessToken) {
    return { success: false, error: 'Facebook Page ID ياكى Access Token كەم.', errorCode: null, errorSubcode: null };
  }

  try {
    const postUrl = `https://graph.facebook.com/v20.0/${pageId}/photos`;
    const res = await fetch(postUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: imageUrl,
        caption: caption,
        access_token: accessToken
      })
    });

    const data = await res.json();
    if (!res.ok || !data.id) {
      return { success: false, error: data.error?.message || 'Facebook Photo publish failed', errorCode: data.error?.code || null, errorSubcode: data.error?.error_subcode || null };
    }

    const fbPostId = data.post_id || data.id;
    return {
      success: true,
      id: data.id,
      postId: fbPostId,
      url: `https://www.facebook.com/${fbPostId}`
    };
  } catch (e) {
    console.error('[MetaService] Facebook publish error:', e.message);
    return { success: false, error: e.message, errorCode: null, errorSubcode: null };
  }
}

// 6. Instagram Business قا مەزمۇن ۋە سۈرەت پوستىنى چىقىرىش (Media Container -> Media Publish)
async function publishToInstagram({ imageUrl, caption, instagramId, accessToken }) {
  if (!instagramId || !accessToken) {
    return { success: false, error: 'Instagram Account ID ياكى Access Token كەم.', errorCode: null, errorSubcode: null };
  }

  try {
    // 1-باسقۇچ: Media Container قۇرۇش
    const containerUrl = `https://graph.facebook.com/v20.0/${instagramId}/media`;
    const cRes = await fetch(containerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: imageUrl,
        caption: caption,
        access_token: accessToken
      })
    });

    const cData = await cRes.json();
    if (!cRes.ok || !cData.id) {
      return { success: false, error: cData.error?.message || 'Instagram Media Container creation failed', errorCode: cData.error?.code || null, errorSubcode: cData.error?.error_subcode || null };
    }

    const creationId = cData.id;

    // 2-باسقۇچ: سەل ساقلاش ۋە تەكشۈرۈش (Meta رەسىمنى چۈشۈرۈپ تەييارلىغۇچە 2 سېكۇنت ساقلاش)
    await new Promise(resolve => setTimeout(resolve, 2500));

    // 3-باسقۇچ: Media Publish قىلىش
    const publishUrl = `https://graph.facebook.com/v20.0/${instagramId}/media_publish`;
    const pRes = await fetch(publishUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: creationId,
        access_token: accessToken
      })
    });

    const pData = await pRes.json();
    if (!pRes.ok || !pData.id) {
      return { success: false, error: pData.error?.message || 'Instagram Media Publish failed', errorCode: pData.error?.code || null, errorSubcode: pData.error?.error_subcode || null };
    }

    const publishedMediaId = pData.id;

    // 4-باسقۇچ: Instagram بىۋاسىتە ئۇلانمىسىنى ئېلىش (Permalink)
    let permalink = `https://www.instagram.com/teklimakancom/`;
    try {
      const linkRes = await fetch(`https://graph.facebook.com/v20.0/${publishedMediaId}?fields=permalink&access_token=${accessToken}`);
      const linkData = await linkRes.json();
      if (linkData.permalink) permalink = linkData.permalink;
    } catch (le) {}

    return {
      success: true,
      mediaId: publishedMediaId,
      url: permalink
    };
  } catch (e) {
    console.error('[MetaService] Instagram publish error:', e.message);
    return { success: false, error: e.message, errorCode: null, errorSubcode: null };
  }
}

// 7. سوسيال مېدىيا تېكىستى ۋە تەشۋىقات قېلىپىنى قۇرۇش
async function saveProductCustomSocialCaption(productId, caption) {
  const fail = (message, statusCode) => { throw Object.assign(new Error(message), { statusCode }); };
  if (typeof productId !== 'string' || !/^[A-Za-z0-9_-]{2,64}$/.test(productId)) {
    fail('تاۋار كىملىكى توغرا ئەمەس.', 400);
  }
  caption = caption ?? '';
  if (typeof caption !== 'string' || caption.trim().length > 1500) {
    fail('خاس تېكىست 1500 ھەرپتىن ئاشماسلىقى كېرەك.', 400);
  }
  const trimmed = caption.trim();
  const url = `${SUPABASE_URL}/rest/v1/products?id=eq.${encodeURIComponent(productId)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    let products;
    try {
      const res = await fetch(`${url}&select=id,name,brand,category,description,translations`, { headers: SOCIAL_SETTINGS_HEADERS });
      if (!res.ok) fail('تاۋار ئۇچۇرىنى ئوقۇغىلى بولمىدى.', 502);
      products = await res.json();
      if (!Array.isArray(products)) fail('تاۋار ئۇچۇرىنى ئوقۇغىلى بولمىدى.', 502);
    } catch (error) {
      fail('تاۋار ئۇچۇرىنى ئوقۇغىلى بولمىدى.', 502);
    }
    if (!products.length) fail('تاۋار تېپىلمىدى.', 404);
    const product = products[0];
    const nextTranslations = { ...product.translations };
    if (trimmed) nextTranslations.custom_social_caption_ug = trimmed;
    else delete nextTranslations.custom_social_caption_ug;
    const condFilter = product.translations == null ? 'translations=is.null'
      : `translations=eq.${encodeURIComponent(JSON.stringify(product.translations))}`;
    let patched;
    try {
      const res = await fetch(`${url}&${condFilter}&select=id`, {
        method: 'PATCH',
        headers: { ...SOCIAL_SETTINGS_HEADERS, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ translations: nextTranslations })
      });
      if (!res.ok) fail('خاس تېكىستنى ساقلىغىلى بولمىدى.', 502);
      patched = await res.json();
      if (!Array.isArray(patched)) fail('خاس تېكىستنى ساقلىغىلى بولمىدى.', 502);
    } catch (error) {
      fail('خاس تېكىستنى ساقلىغىلى بولمىدى.', 502);
    }
    if (!patched.length) continue;
    const updatedProduct = { ...product, translations: nextTranslations };
    const previewCaption = (trimmed && formatCustomSocialCaption(trimmed, updatedProduct)) || generateSocialCaption(updatedProduct);
    return { productId, savedCaption: trimmed, hasCustomCaption: Boolean(trimmed), previewCaption };
  }
  fail('مەھسۇلات مەلۇماتى باشقا يەردە تەڭلا يېڭىلانغان، قايتا سىناپ بېقىڭ.', 409);
}

function decodeSocialEntities(value) {
  return String(value || '')
    // Decode common HTML escapes before filtering so encoded contacts cannot survive.
    .replace(/&#(x[0-9a-f]+|\d+);?/gi, (match, code) => {
      const point = code[0].toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : Number(code);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : ' ';
    })
    .replace(/&(?:nbsp|amp|lt|gt|quot|apos|period|colon|sol|plus|dollar|euro|pound|yen);/gi, entity => ({
      '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"',
      '&apos;': "'", '&period;': '.', '&colon;': ':', '&sol;': '/', '&plus;': '+', '&dollar;': '$', '&euro;': '€', '&pound;': '£', '&yen;': '¥'
    })[entity.toLowerCase()]);
}

function sanitizeSocialText(value) {
  return decodeSocialEntities(value)
    .replace(/<[^<>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    // Labeled contacts include short local numbers; remove them before numeric exceptions.
    .replace(/(?:whats\s*app|ۋاتساپ|تېلېفون|tel|phone)\s*[:：=.,،؛\-]?\s*[+\p{Nd}][\p{Nd}\s()+./\-\u2010-\u2015]*/giu, contact =>
      (contact.match(/\p{Nd}/gu) || []).length >= 5 ? ' ' : contact)
    // Consume each token once, including words without a dot or URL scheme.
    .replace(/[^\s<>"'،؛]+/gu, token => {
      const schemeEnd = token.indexOf('://');
      if (schemeEnd >= 0 && /^[a-z][a-z\d+.-]*$/i.test(token.slice(0, schemeEnd).split(/[:：]/u).pop().replace(/^[([{]+/, ''))) return ' ';
      if (/(?:^|[:：])[([{]*www\./i.test(token)) return ' ';
      const host = token.split(/[/?#]/u, 1)[0];
      // This always consumes a complete label run; no retry at every letter.
      for (const [run] of host.matchAll(/[\p{L}\p{N}\p{M}_.-]+/gu)) {
        const labels = run.split('.');
        while (labels.length && labels[labels.length - 1] === '') labels.pop();
        const tld = labels[labels.length - 1];
        const preceding = labels[labels.length - 2];
        if (preceding && (/^xn--[a-z\d-]+$/i.test(tld) ||
          /^[a-z]{2,24}$/i.test(tld) ||
          /^(?:إختبار|شبكة|موقع|السعودية|امارات|مصر|قطر|عمان|الاردن|فلسطين|البحرين|الجزائر|تونس|المغرب|سوريا)$/u.test(tld))) return ' ';
      }
      return token;
    })
    .replace(/[+\p{Nd}\s()./\-\u2010-\u2015]+/gu, run => {
      const result = [];
      let pending = [];
      const flush = () => {
        const text = pending.join('');
        const groups = text.match(/\p{Nd}+/gu) || [];
        const digits = groups.join('');
        const count = Array.from(digits).length;
        const ratio = count < 10 && /^[1-9١-٩۱-۹]\p{Nd}*\s+\/\s+\p{Nd}+$/u.test(text.trim());
        const priceRange = count < 10 && /^[1-9١-٩۱-۹]\p{Nd}*\s+-\s+\p{Nd}+$/u.test(text.trim());
        const phone = !ratio && !priceRange && count >= 7 && (groups.length > 1 || text.includes('+') ||
          /^[0٠۰]{2}/u.test(digits) || count >= 10);
        result.push(phone ? ' ' : text);
        pending = [];
      };
      // Dates, decimals and thousands-grouped quantities are boundaries, so neighboring
      // values cannot combine into a phone number. Leading zero/+ groups are contacts.
      for (const part of run.split(/(\s+)/u)) {
        if (/^\p{Nd}{1,4}\.\p{Nd}{1,2}$/u.test(part) ||
          (/^[1-9١-٩۱-۹]\p{Nd}{0,2}(?:\.\p{Nd}{3})+$/u.test(part) &&
            (/^[1-9١-٩۱-۹]\p{Nd}?\./u.test(part) || /\.[0٠۰]{3}$/u.test(part))) ||
          /^\d{4}[/-]\d{1,2}[/-]\d{1,2}$/.test(part) ||
          /^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(part)) {
          flush();
          result.push(part);
        } else {
          pending.push(part);
        }
      }
      flush();
      return result.join('');
    })
    .replace(/(?:whats\s*app|ۋاتساپ)\s*[:：]?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSocialBrand(brand) {
  const clean = sanitizeSocialText(brand);
  return !clean || /\p{Script=Latin}|شىپا|تېبابىتى|تېبابەت|تىبابەت|تىبابىتى|دورا/u.test(clean)
    ? 'تەكلىماكان سۇپىسى' : clean;
}

const socialClinicalPattern = /ھەيىز|سۈيدۈك|قاننى\s+سۇيۇلدۇرۇپ|قان\s+تومۇرلاردىكى|ئۇيۇشۇپ\s+قالغان|سوزۇلما\s+قۇرۇق\s+يۆتەل|قەۋزىيەت|ئاغرىق(?:ى)?نى\s+پەسەيتىدۇ|كۆز\s+قاراڭغۇلىشىش|قان\s+بېسىم|دىئابېت|قەنت\s+كېسىلى|(?:^|[^\p{L}])راك|يۈرەك\s+كېسىلى|جىگەر\s+كېسىلى|بۆرەك\s+كېسىلى|ئاشقازان\s+يارىسى|ئۆسمە/u;

function removeSocialClinicalSentences(value) {
  // Join line breaks within clinical phrases before filtering sentences; preserve other paragraphs.
  const joined = value.replace(new RegExp(socialClinicalPattern.source, 'gu'), phrase => phrase.replace(/\s+/gu, ' '));
  return (joined.match(/[^.!?؟؛\n\r\u2028\u2029]+[.!?؟؛]*|[\n\r\u2028\u2029]+/gu) || [])
    .filter(sentence => !socialClinicalPattern.test(sentence)).join('');
}

function softenSocialMedicalClaims(text, { preserveShortCopy = false, preserveLineBreaks = false } = {}) {
  const fallback = 'ئەنئەنىۋى ئۇسۇلدا تاللانغان ساپ ۋە تەبىئىي مىللىي مەھسۇلات، كۈندىلىك تۇرمۇش ۋە ئاسراش ئۈچۈن ئېسىل تاللانما.';
  const clinical = socialClinicalPattern;
  const clean = preserveLineBreaks ? removeSocialClinicalSentences(text) : sanitizeSocialText(text);
  // Remove clinical sentences before substitutions can obscure their meaning.
  let softened = preserveLineBreaks ? clean : (clean.match(/[^.!?؟؛]+[.!?؟؛]*/gu) || [])
    .filter(sentence => !clinical.test(sentence)).join('');
  softened = softened
    .replace(/(?:تەبىئىي\s+)?(?:شىپالىق\s+)?خام\s+دورا/gu, 'تەبىئىي ئۆسۈملۈك تەركىبلىرى')
    .replace(/چاچ\s+چۈشۈشنى\s+توختىتىدۇ/gu, 'چاچنى ئاسراشقا ياردەم بېرىدۇ')
    .replace(/چاچ\s+چۈشۈشنى\s+توختىتىش/gu, 'چاچنى ئاسراش ۋە قۇۋۋەتلەش')
    .replace(/تېرە\s+كۆيۈكى\s+ۋە\s+جاراھەتلەرنى\s+ئەسلىگە\s+كەلتۈرۈشكە/gu, 'تېرىنى ئاسراش ۋە يۇمشىتىشقا')
    .replace(/دورىلىق|دورىلار|دورا/gu, 'تەبىئىي ئۆسۈملۈك')
    .replace(/تەبىئىي\s+شىپا(?!لىق)/gu, 'تەبىئىي تاللانما')
    .replace(/شىپالىق/gu, 'ئەنئەنىۋى تەبىئىي')
    .replace(/داۋالايدۇ|ساقايتىدۇ/gu, 'ئاسراشقا ياردەم بېرىدۇ')
    .replace(/داۋالاش|ساقايتىش/gu, 'ئاسراش')
    .replace(/جاراھەتلەرنى|جاراھەتنى/gu, 'تېرىنى')
    .replace(/جاراھەت/gu, 'تېرە')
    .replace(/تۈگىتىپ/gu, 'پەسەيتىشكە ياردەم بېرىپ')
    .replace(/كېسەللىكلىرىنى|كېسەللىكنى|كېسەللىك/gu, 'بىئاراملىقنى')
    .replace(preserveLineBreaks ? /[ \t]+([،,:؛.!?؟])/gu : /\s+([،,:؛.!?؟])/gu, '$1')
    .replace(/[،,:؛.!?؟]{2,}/gu, match => match.slice(-1))
    .replace(/^[\s،,:؛.!?؟]+|[\s،,:؛]+$/gu, '')
    .replace(preserveLineBreaks ? /[ \t]+/gu : /\s+/gu, ' ').trim();
  if (preserveShortCopy) return softened;
  return !softened || (clinical.test(clean) && softened.length < 20) ? fallback : softened;
}

function buildSocialHashtags(product) {
  const ug = product.translations?.ug || {};
  const forbidden = /دورا|دورىلار|دورىلىق|شىپا|شىپالىق|داۋالاش|داۋالايدۇ|تېبابەت|تېبابىتى|تىبابەت|تىبابىتى|كېسەللىك|كېسەل|ئاغرىق|ھەيىز|سۈيدۈك|جاراھەت|قەۋزىيەت|راك|يۆتەل/u;
  const filler = /^(?:تەبىئىي|ساپ|ئەسلى|ئەنئەنىۋى|خۇشپۇراق|دانە|گىرام|گرام|كىلوگرام|كىلوگىرام|مىللىلىتىر|لىتىر)$/u;
  const words = sanitizeSocialText(ug.name || product.name)
    .replace(/\([^()]*\)|（[^（）]*）|\[[^\[\]]*\]/gu, ' ')
    .replace(/[^\p{L}\s]|\p{Script=Latin}/gu, ' ')
    .split(/\s+/u)
    .filter(word => /^[\u0600-\u06ff]+$/u.test(word) && !filler.test(word) && !forbidden.test(word));
  const category = sanitizeSocialText(`${ug.category || ''} ${product.category || ''}`).toLowerCase();
  const categories = [
    [/قۇرۇق|يەل-يېمىش|يېمىش|مېۋە|ياڭاق|بادام/u, '#قۇرۇق_يەل_يېمىش'],
    [/گۈلقەنت/u, '#تەبىئىي_گۈلقەنت'],
    [/ماي|ياغ|yağ/u, '#تەبىئىي_مايلار'],
    [/ئۆسۈملۈك|چاي/u, '#تەبىئىي_ئۆسۈملۈك'],
    [/گۈزەللىك|پەرۋىش|چاچ|تېرە/u, '#تەبىئىي_پەرۋىش'],
    [/كىتاب|مەدەنىيەت|قامۇس/u, '#مەدەنىيەت_مىراسى'],
    [/تېبابەت|تىبابەت|پىششىق|شىپا|şifa|مەجۈن|سوقماق|ئەنئەنىۋى/u, '#ئەنئەنىۋى_مەھسۇلات']
  ];
  const categoryTag = categories.find(([pattern]) => pattern.test(category))?.[1] || '#مىللىي_مەھسۇلات';
  const valid = tag => tag.length <= 35 && /^#[\u0600-\u06ff]+(?:_[\u0600-\u06ff]+)*$/u.test(tag)
    && !/[^#_\p{L}]/u.test(tag) && !forbidden.test(tag);
  const tags = ['#تەكلىماكان_سودا_تورى', '#تەكلىماكان_سودا_بازىرى'];
  const primary = '#' + words.join('_');
  const singleWordTags = words.length === 1 ? [`#تەبىئىي_${words[0]}`, `#ئەلا_${words[0]}`] : [];
  const secondary = '#' + (words.length >= 3 ? [words[0], words[words.length - 1]].join('_') : words[words.length - 1] || '');
  // Reserve the final line for the category, including names that duplicate it.
  for (const tag of [primary, ...singleWordTags, secondary, ...words.map(word => '#' + word), '#ئۇيغۇر_مەھسۇلاتى', '#تەبىئىي_تاللانما', '#ئېسىل_تاللانما']) {
    if (tags.length === 4) break;
    if (valid(tag) && tag !== categoryTag && !tags.includes(tag)) tags.push(tag);
  }
  return [...new Set([...tags, categoryTag])].filter(valid).slice(0, 5);
}

function stripSocialPrices(value) {
  return decodeSocialEntities(value)
    .replace(/(?:\b(?:USD|EUR|TL|TRY|CNY|RMB|GBP|JPY)\b|[₺$€£¥])\s*\p{N}+(?:[.,]\p{N}+)*(?:\s*[-\u2010-\u2015]\s*(?:(?:\b(?:USD|EUR|TL|TRY|CNY|RMB|GBP|JPY)\b|[₺$€£¥])\s*)?\p{N}+(?:[.,]\p{N}+)*)?/giu, ' ')
    .replace(/\p{N}+(?:[.,]\p{N}+)*(?:\s*[-\u2010-\u2015]\s*\p{N}+(?:[.,]\p{N}+)*)?\s*(?:[₺$€£¥]|(?:TL|TRY|USD|EUR|CNY|RMB|GBP|JPY)\b|دوللار|لىرا|ياۋرو|يۈەن)/giu, ' ')
    .replace(/(?:ئەسلى\s+)?باھا(?:سى)?(?:\s*[:：]?\s*\p{N}+(?:[.,]\p{N}+)*(?:\s*[-\u2010-\u2015]\s*\p{N}+(?:[.,]\p{N}+)*)?)?/giu, ' ')
    .replace(/[₺$€£¥]/gu, ' ');
}

function removeSocialMessagingPrompts(value) {
  return value
    .replace(/ئۇچۇر\s*\(\s*(?:DM|PM)\s*\)|\b(?:DM|PM|inbox)\b|ئۇچۇر\s+(?:ئەۋەتىڭ|يېزىڭ|قالدۇرۇڭ)|شەخسىي\s+ئۇچۇر|ئالاقىلىشىڭ|بىزگە\s+يېزىڭ/giu, ' ');
}

function cleanSocialCopy(value) {
  return sanitizeSocialText(removeSocialMessagingPrompts(stripSocialPrices(value)))
    .replace(/@teklimakancom|#[\p{L}\p{N}_]+/giu, ' ')
    .replace(/\s+/gu, ' ').trim();
}

// Check numeric runs before splitting lines; retain all unrelated paragraph breaks.
function removeMultilineSocialContacts(value) {
  return removeSocialMessagingPrompts(stripSocialPrices(value))
    .replace(/\.[ \t]*(?:\r\n|[\n\r\u2028\u2029])[ \t]*(?=[a-z])/giu, '.')
    .replace(/(?:whats\s*app|ۋاتساپ|تېلېفون|tel|phone)\s*[:：=.,،؛\-]?\s*[+\p{Nd}][\p{Nd}\s()+./\-\u2010-\u2015]*/giu, contact =>
      (contact.match(/\p{Nd}/gu) || []).length >= 5 ? '' : contact)
    .replace(/[+\p{Nd}][\p{Nd}\s()./\-\u2010-\u2015]*\p{Nd}/gu, run =>
      /[\n\r\u2028\u2029]/u.test(run) &&
      ((/^(?:\+|[0٠۰]{2})/u.test(run) && (run.match(/\p{Nd}/gu) || []).length >= 7) || !sanitizeSocialText(run)) ? '' : run)
    .replace(/whats\s*app\s*[:：]?/gi, ' ');
}

function formatCustomSocialCaption(rawCaption, product) {
  if (typeof rawCaption !== 'string' || !rawCaption.trim()) return null;
  const body = softenSocialMedicalClaims(removeMultilineSocialContacts(rawCaption), {
    preserveShortCopy: true, preserveLineBreaks: true
  }).split(/\r\n|[\n\r\u2028\u2029]/u)
    .map(line => !line.trim() ? '' : (softenSocialMedicalClaims(cleanSocialCopy(line), { preserveShortCopy: true }) || null))
    .filter(line => line !== null)
    .join('\n').trim();
  // Prefer whole words/lines and never leave half of a UTF-16 surrogate pair.
  const limited = body.length <= 1400 ? body : body.slice(0, 1400)
    .replace(/[\uD800-\uDBFF]$/u, '').replace(/\s+\S*$/u, '').trim();
  if (!limited) return null;
  return `${limited}\n\n@teklimakancom\n\n${buildSocialHashtags(product).join('\n')}`;
}

function generateSocialCaption(product, options = {}) {
  // Keep arbitrary catalog copy from reintroducing prices or private-message prompts.
  const ug = (product.translations && product.translations.ug) || {};
  const name = softenSocialMedicalClaims(cleanSocialCopy(ug.name || product.name) || 'تەبىئىي مەھسۇلات');
  const brand = normalizeSocialBrand(cleanSocialCopy(ug.brand || product.brand));
  const desc = softenSocialMedicalClaims(cleanSocialCopy(ug.description || product.description)).slice(0, 300).trim();
  let hash = 0;
  for (const character of `${product.id || ''}:${options.date || getIstanbulDateString()}`) {
    hash = (hash * 31 + character.codePointAt(0)) % SOCIAL_CAPTION_STYLE_COUNT;
  }
  const styleIndex = Number.isInteger(options.styleIndex)
    ? ((options.styleIndex % SOCIAL_CAPTION_STYLE_COUNT) + SOCIAL_CAPTION_STYLE_COUNT) % SOCIAL_CAPTION_STYLE_COUNT
    : hash % SOCIAL_CAPTION_STYLE_COUNT;
  const styles = [
    [`✨ بۈگۈنكى ئېسىل تاللانما: ${name}`, '🌿 ئالاھىدىلىكى:',
      '🛒 تەپسىلاتى ۋە نۆۋەتتىكى باھاسى بىيو (Bio) دىكى رەسمىي تور بېكىتىمىزدە.',
      'كېيىن تەپسىلىي كۆرۈش ئۈچۈن ساقلاپ قويۇڭ.'],
    [`بۈگۈن ${name} بىلەن تونۇشۇپ باقايلى.`, 'بۇ مەھسۇلات ھەققىدە ئازراق تونۇشتۇرۇش:',
      'تەپسىلاتىنى بىيو (Bio) دىكى رەسمىي تور بېكىتىمىزدىن كۆرەلەيسىز.',
      'سىز مەھسۇلات تاللىغاندا قايسى ئالاھىدىلىكىگە كۆپرەك قارايسىز؟'],
    [`تاللىشىڭىزغا بىر پىكىر: ${name}`, 'تاللاشتىن بۇرۇن بىلىۋېلىشقا تېگىشلىكلىرى:',
      'تولۇق ئۇچۇرى ۋە نۆۋەتتىكى باھاسى بىيو (Bio) دىكى رەسمىي تور بېكىتىمىزدە.',
      'ئۆزىڭىزگە ماس كېلىدىغان تاللانمىنى ئالدىرىماي كۆرۈپ بېقىڭ.'],
    [`${name} ھەققىدە بىلگۈڭىز بارمۇ؟`, 'بىرلىكتە تونۇشۇپ باقايلى:',
      'مەھسۇلاتنىڭ تەپسىلاتىنى بىيو (Bio) دىكى رەسمىي تور بېكىتىمىزدىن كۆرەلەيسىز.',
      'قايتا كۆرۈشنى ئويلىسىڭىز، بۇ تونۇشتۇرۇشنى ساقلاپ قويۇڭ.'],
    [`كۈندىلىك تاللانمىلىرىمىزدىن سىزگە: ${name}`, 'قىسقىچە تونۇشتۇرۇشى مۇنداق:',
      'تېخىمۇ كۆپ ئۇچۇر بىيو (Bio) دىكى رەسمىي تور بېكىتىمىزدە.',
      'سىز بۇ خىل مەھسۇلات بىلەن بۇرۇن تونۇشقانمۇ؟'],
    [`بۈگۈنكى تونۇشتۇرۇشىمىزنى ${name} غا بېغىشلىدۇق.`, 'ئۇنىڭ ھەققىدە تۆۋەندىكىلەرنى كۆرۈپ بېقىڭ:',
      'تاللاشقا كېرەكلىك تەپسىلاتلارنى بىيو (Bio) دىكى رەسمىي تور بېكىتىمىزدىن كۆرەلەيسىز.',
      'خاتىرجەم كۆرۈپ چىقىڭ، تاللاش ئۆزىڭىزدىن.']
  ];
  const [opening, introduction, bio, engagement] = styles[styleIndex];

  return [
    opening,
    `🏷️ ماركىسى: ${brand}`,
    '',
    introduction,
    desc,
    '',
    bio,
    '',
    engagement,
    '',
    '@teklimakancom',
    '',
    ...buildSocialHashtags(product)
  ].join('\n');
}

function isMetaSafetyBrakeError(result) {
  if (result && result.errorCode == null &&
    /getaddrinfo|ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed/i.test(result.error || '')) return false;
  return Boolean(result && result.success === false && (
    [4, 10, 17, 32, 190, 200, 368, 613, 2207050, 2207051].includes(result.errorCode) ||
    /restrict|blocked|policy|community standard|spam|suspended|limit reached|permission|kısıtlama|yasaklı|action blocked|access token|session has expired|oauth/i.test(result.error || '')
  ));
}

async function sendSafetyBrakeTelegramAlert({ product, failures } = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_TARGET_CHAT_ID;
  if (!token || !chatId) return false;
  try {
    const secrets = [token, getMetaCredentials().accessToken].filter(Boolean);
    const escape = value => {
      let text = String(value || '');
      for (const secret of secrets) text = text.split(secret).join('[يوشۇرۇلدى]');
      return text.slice(0, 500).replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[char]);
    };
    const summaries = Object.entries(failures).map(([platform, result]) =>
      `${platform === 'facebook' ? 'فېيسبۇك' : 'ئىنستاگرام'}: ${escape(result.error)} (${escape(result.errorCode)})`);
    const text = [
      '<b>سوسيال يوللاشتىكى قوغداش ئاگاھلاندۇرۇشى</b>',
      `تاۋار: ${escape(product.translations?.ug?.name || product.name)} (${escape(product.id)})`,
      ...summaries,
      'ھېساباتنى قوغداش ئۈچۈن ئاپتوماتىك يوللاش ۋاقىتلىق توختىتىلدى. <code>autoPostPaused: true</code>'
    ].join('\n');
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, parse_mode: 'HTML', text }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) return false;
    return (await response.json()).ok === true;
  } catch (_) {
    // Telegram request errors may contain the bot token in the URL; never log them.
    return false;
  }
}

async function loadSocialHistoryFromSupabase() {
  const product = await readSocialSettingsProduct();
  const history = product.translations?.system_social_history;
  return Array.isArray(history) ? history : [];
}

async function recordSocialBroadcastToSupabase({ product, dispatchResults, imageUrl, timestamp }) {
  const settingsProduct = await readSocialSettingsProduct();
  const translations = settingsProduct.translations || {};
  const record = {
    type: 'meta_social_broadcast',
    product_id: product.id,
    product_name: product.name,
    instagram_post_url: dispatchResults.instagram?.url || null,
    instagram_media_id: dispatchResults.instagram?.mediaId || null,
    facebook_post_url: dispatchResults.facebook?.url || null,
    facebook_post_id: dispatchResults.facebook?.postId || null,
    image_url: imageUrl || null,
    timestamp
  };
  const posted = {
    last_social_posted_date: getIstanbulDateString(new Date(timestamp)),
    last_social_posted_at: timestamp
  };
  const patch = async (url, value) => {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { ...SOCIAL_SETTINGS_HEADERS, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ translations: value })
    });
    if (!res.ok) throw new Error('سوسيال يوللاش خاتىرىسىنى ساقلىغىلى بولمىدى.');
  };
  const history = Array.isArray(translations.system_social_history) ? translations.system_social_history : [];
  await patch(SOCIAL_SETTINGS_URL, {
    ...translations,
    system_social_history: [record, ...history].slice(0, 30),
    ...(product.id === 'PRD-226' ? posted : {})
  });
  if (product.id !== 'PRD-226') {
    const url = `${SUPABASE_URL}/rest/v1/products?id=eq.${encodeURIComponent(product.id)}`;
    const res = await fetch(url, { headers: SOCIAL_SETTINGS_HEADERS });
    if (!res.ok) throw new Error('تاۋارنىڭ سوسيال يوللاش ئۇچۇرىنى ئوقۇغىلى بولمىدى.');
    const [row] = await res.json();
    if (!row) throw new Error('تاۋار تېپىلمىدى.');
    await patch(url, { ...row.translations, ...posted });
  }
  return record;
}

async function getNextSocialRotationalProduct() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/products?select=id,name,brand,category,description,price,old_price,stock,image,translations&stock=gt.0&order=id.asc`, {
    headers: SOCIAL_SETTINGS_HEADERS
  });
  if (!res.ok) throw new Error('سوسيال يوللاش ئۈچۈن تاۋارلارنى ئوقۇغىلى بولمىدى.');
  const products = await res.json();
  const postedAt = p => Date.parse(p.translations?.last_social_posted_at) || 0;
  const valid = products.filter(p => p.stock > 0 && (
    (typeof p.image === 'string' && p.image.trim() && !p.image.includes('default_product.jpg')) || p.translations?.share_image_ug
  )).sort((a, b) => postedAt(a) - postedAt(b));
  const now = Date.now();
  const today = getIstanbulDateString(new Date(now));
  return valid.find(p => p.translations?.last_social_posted_date !== today &&
    (!postedAt(p) || now - postedAt(p) >= THIRTY_DAYS_MS)) || valid[0] || null;
}

async function resolveSocialImageUrl(product) {
  const baseUrl = 'https://teklimakan.com';
  const shareImage = product.translations?.share_image_ug;
  if (shareImage) {
    return /^https:\/\//i.test(shareImage) ? shareImage : `${baseUrl}/api/product-image?id=${encodeURIComponent(product.id)}&variant=share-ug`;
  }
  if (/^PRD-\d+$/i.test(product.id)) {
    const cleanId = product.id.toUpperCase();
    const filename = `${cleanId}-share-ug.jpg`;
    const url = `${baseUrl}/images/products/${filename}`;
    if (fs.existsSync(path.resolve(__dirname, '..', 'images', 'products', filename))) return url;
    try {
      const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(3000) });
      if (res.ok) return url;
    } catch (err) { /* Continue with the stored image when the static check fails. */ }
  }
  const image = (product.image || '').trim();
  if (image.startsWith('data:image/')) return `${baseUrl}/api/product-image?id=${encodeURIComponent(product.id)}`;
  if (/^https?:\/\//i.test(image)) return image.replace(/^http:/i, 'https:');
  if (image) return `${baseUrl}/${image.replace(/^\/+/, '')}`;
  return `${baseUrl}/api/product-image?id=${encodeURIComponent(product.id)}`;
}

// 8. بۈگۈنكى سوسيال مېدىيا يوللاش ھالىتىنى ئېلىش
async function getSocialDailyStatus() {
  const today = getIstanbulDateString();
  const creds = { ...getMetaCredentials(), ...await loadSocialSettingsFromSupabase() };

  let todayRecord = null;
  let recentLogs = [];

  try {
    recentLogs = await loadSocialHistoryFromSupabase();
    todayRecord = recentLogs.find(log => {
      try {
        return getIstanbulDateString(new Date(log.timestamp)) === today;
      } catch (e) {
        return (log.timestamp || '').startsWith(today);
      }
    }) || null;
  } catch (e) {
    console.warn('[MetaService] Log fetch warning:', e.message);
  }

  return {
    today,
    sentToday: Boolean(todayRecord),
    record: todayRecord,
    settings: getSafeCredentials(creds),
    recentLogs
  };
}

// 9. 🚀 ئاپتوماتىك / قولدا بارلىق سوسيال قاناللارغا (Instagram & FB) پوسىت چىقىرىش
async function publishToSocialChannels({ product = null, customCaption = null, force = false, dryRun = false } = {}) {
  const creds = { ...getMetaCredentials(), ...await loadSocialSettingsFromSupabase() };
  const safeCreds = getSafeCredentials(creds);

  if (!safeCreds.isConfigured && !dryRun) {
    return {
      success: false,
      safetyBrakeTriggered: false,
      error: 'Meta ئىجازەت ئاچقۇچى (Access Token) تەڭشەلمىگەن. باشقۇرۇش كۆزنىكىدىن ئاچقۇچنى كىرگۈزۈڭ.'
    };
  }

  // ⏸️ ۋاقىتلىق توختىتىلغان بولسا
  if (creds.autoPostPaused && !force) {
    return {
      success: true,
      safetyBrakeTriggered: false,
      skipped: true,
      paused: true,
      reason: 'سوسيال مېدىياغا ئاپتوماتىك يوللاش كۇنۇپكا ئارقىلىق ۋاقىتلىق توختىتىلغان (Paused).'
    };
  }

  // 📅 ھەپتە كۈنلىرى چەكلىمىسىنى تەكشۈرۈش
  const currentDay = getIstanbulDayOfWeek();
  if (creds.postDays && Array.isArray(creds.postDays) && !creds.postDays.includes(currentDay) && !force) {
    return {
      success: true,
      safetyBrakeTriggered: false,
      skipped: true,
      reason: 'بۈگۈن تەڭشەكتە بېكىتىلگەن سوسيال مېدىيا يوللاش كۈنى ئەمەس.'
    };
  }

  // 🛡️ ئەگەر بۈگۈن ئاللىقاچان چىققان بولسا
  const dailyStatus = await getSocialDailyStatus();
  if (dailyStatus.sentToday && !force && !dryRun) {
    return {
      success: true,
      safetyBrakeTriggered: false,
      skipped: true,
      reason: `بۈگۈنكى سوسيال مېدىيا ئېلانى (${dailyStatus.today}) ئاللىقاچان يوللانغان (${dailyStatus.record?.product_name || ''}).`
    };
  }

  // ئەگەر تاۋار بېرىلمىگەن بولسا، ئەڭ ماس كېلىدىغان تاۋارنى ئېلىش
  let targetProduct = product;
  if (!targetProduct) {
    targetProduct = await getNextSocialRotationalProduct();
  }

  if (!targetProduct) {
    return { success: false, safetyBrakeTriggered: false, error: 'ئېلان قىلىدىغان مۇۋاپىق تاۋار تېپىلمىدى.' };
  }

  const caption = customCaption || formatCustomSocialCaption(targetProduct.translations?.custom_social_caption_ug, targetProduct) || generateSocialCaption(targetProduct);

  // 🖼️ سۈزۈك سۈرەت ئادرېسىنى بېكىتىش (Meta پەقەت ھەقىقىي سۈزۈك HTTPS URL لارنى قوبۇل قىلىدۇ)
  const imageUrl = await resolveSocialImageUrl(targetProduct);

  if (dryRun) {
    return {
      success: true,
      dryRun: true,
      safetyBrakeTriggered: false,
      product: { id: targetProduct.id, name: targetProduct.name },
      imageUrl,
      caption,
      message: 'سوسيال مېدىيا سىناق ھالىتى دەلىللەندى (Dry-Run PASS).'
    };
  }

  const dispatchResults = {
    facebook: null,
    instagram: null
  };

  // 1. Facebook Page قا چىقىرىش
  if (creds.pageId && creds.accessToken) {
    dispatchResults.facebook = await publishToFacebookPage({
      imageUrl,
      caption,
      pageId: creds.pageId,
      accessToken: creds.accessToken
    });
  }

  // 2. Instagram قا چىقىرىش
  if (creds.instagramId && creds.accessToken) {
    dispatchResults.instagram = await publishToInstagram({
      imageUrl,
      caption,
      instagramId: creds.instagramId,
      accessToken: creds.accessToken
    });
  }

  const failures = Object.fromEntries(Object.entries(dispatchResults)
    .filter(([, result]) => isMetaSafetyBrakeError(result)));
  const safetyBrakeTriggered = Object.keys(failures).length > 0;
  let safetyBrakeAlertSent = false;
  if (safetyBrakeTriggered) {
    try {
      await saveSocialSettingsToSupabase({ autoPostPaused: true });
    } catch (_) {
      console.warn('[MetaService] Safety brake settings save failed');
    }
    try {
      safetyBrakeAlertSent = await sendSafetyBrakeTelegramAlert({ product: targetProduct, failures });
    } catch (_) {
      // Alert delivery must never interrupt the publication response.
    }
  }

  const fbOk = dispatchResults.facebook?.success;
  const igOk = dispatchResults.instagram?.success;
  const overallSuccess = fbOk || igOk;

  // 3. خاتىرىنى Supabase غا ساقلاش
  if (overallSuccess) {
    try {
      await recordSocialBroadcastToSupabase({
        product: targetProduct, dispatchResults, imageUrl, timestamp: new Date().toISOString()
      });
    } catch (logErr) {
      console.warn('[MetaService] Log write warning:', logErr.message);
    }
  }

  return {
    success: overallSuccess,
    safetyBrakeTriggered,
    safetyBrakeAlertSent,
    product: { id: targetProduct.id, name: targetProduct.name },
    imageUrl,
    facebook: dispatchResults.facebook,
    instagram: dispatchResults.instagram,
    message: overallSuccess ? 'سوسيال مېدىياغا مۇۋەپپەقىيەتلىك تارقىتىلدى!' : 'سوسيال مېدىياغا چىقىرىش مەغلۇپ بولدى'
  };
}

module.exports = {
  SOCIAL_CAPTION_STYLE_COUNT,
  isMetaSafetyBrakeError,
  sendSafetyBrakeTelegramAlert,
  getIstanbulDateString,
  loadSocialHistoryFromSupabase,
  recordSocialBroadcastToSupabase,
  getNextSocialRotationalProduct,
  resolveSocialImageUrl,
  getIstanbulDayOfWeek,
  validateSocialSettingsPatch,
  loadSocialSettingsFromSupabase,
  saveSocialSettingsToSupabase,
  getMetaCredentials,
  saveMetaCredentials,
  getSafeCredentials,
  testMetaConnection,
  publishToFacebookPage,
  publishToInstagram,
  sanitizeSocialText,
  buildSocialHashtags,
  softenSocialMedicalClaims,
  normalizeSocialBrand,
  formatCustomSocialCaption,
  saveProductCustomSocialCaption,
  generateSocialCaption,
  getSocialDailyStatus,
  publishToSocialChannels
};
