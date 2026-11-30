/**
 * ================================================================
 * 📸 تەكلىماكان سۇپىسى — Meta Graph API (Instagram & Facebook) ئاپتوماتىك نەشرىيات مۇلازىمىتى
 * Teklimakan Meta Social Media Auto-Publisher (Instagram Business & Facebook Page)
 * ================================================================
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://hvvxnnnpukgpmwexcniq.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_PGV3YrYULBIiX1Xgo0tgag_FQWem2Hp';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const CREDENTIALS_FILE = path.resolve(__dirname, '..', 'secrets', 'meta-credentials.json');
const TMP_CREDENTIALS_FILE = path.join(os.tmpdir(), 'meta-credentials.json');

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
    if (fs.existsSync(TMP_CREDENTIALS_FILE)) {
      const tmpData = JSON.parse(fs.readFileSync(TMP_CREDENTIALS_FILE, 'utf8'));
      creds = { ...creds, ...tmpData };
    }
  } catch (e) {
    console.warn('[MetaService] Credential file read warning:', e.message);
  }

  return creds;
}

// 2. Meta ئىجازەت ئاچقۇچلىرىنى ساقلاش (Local secrets ياكى Serverless /tmp قا ماسلىشىش)
function saveMetaCredentials(newCreds) {
  try {
    const current = getMetaCredentials();
    const merged = { ...current, ...newCreds, updatedAt: new Date().toISOString() };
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

    // B. ئەگەر local بولمىسا os.tmpdir() غا ساقلاش
    if (!saved) {
      try {
        fs.writeFileSync(TMP_CREDENTIALS_FILE, JSON.stringify(merged, null, 2), 'utf8');
        saved = true;
      } catch (tmpErr) {
        console.warn('[MetaService] Temp file write failed:', tmpErr.message);
      }
    }

    if (!saved) {
      return { success: false, error: 'ئىجازەت ئاچقۇچىنى ھۆججەت سىستېمىسىغا ساقلاش مەغلۇپ بولدى.' };
    }

    return { success: true, credentials: getSafeCredentials(merged) };
  } catch (e) {
    console.error('[MetaService] Credential save error:', e.message);
    return { success: false, error: e.message };
  }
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
    return { success: false, error: 'Facebook Page ID ياكى Access Token كەم.' };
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
      throw new Error(data.error?.message || 'Facebook Photo publish failed');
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
    return { success: false, error: e.message };
  }
}

// 6. Instagram Business قا مەزمۇن ۋە سۈرەت پوستىنى چىقىرىش (Media Container -> Media Publish)
async function publishToInstagram({ imageUrl, caption, instagramId, accessToken }) {
  if (!instagramId || !accessToken) {
    return { success: false, error: 'Instagram Account ID ياكى Access Token كەم.' };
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
      throw new Error(cData.error?.message || 'Instagram Media Container creation failed');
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
      throw new Error(pData.error?.message || 'Instagram Media Publish failed');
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
    return { success: false, error: e.message };
  }
}

// 7. سوسيال مېدىيا تېكىستى ۋە تەشۋىقات قېلىپىنى قۇرۇش
function generateSocialCaption(product) {
  const ug = (product.translations && product.translations.ug) || {};
  const name = ug.name || product.name || 'تەبىئىي مەھسۇلات';
  const brand = ug.brand || product.brand || 'تەكلىماكان شىپا';
  const price = product.price ? Number(product.price).toLocaleString('en-US') : '0';
  const oldPrice = product.old_price ? Number(product.old_price).toLocaleString('en-US') : null;
  const desc = (ug.description || product.description || 'ساپ، ئەسلى تەبىئىي مىللىي مەھسۇلات.').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  const prodUrl = `https://teklimakan.com/p/${String(product.id).toLowerCase()}`;

  let priceLine = `💰 باھاسى: ₺${price}`;
  if (oldPrice && Number(oldPrice) > Number(product.price)) {
    priceLine = `💰 باھاسى: ₺${price} (ئەسلى باھاسى: ₺${oldPrice})`;
  }

  return [
    `✨ بۈگۈنكى ئېسىل تاللانما: ${name}`,
    `🏷️ ماركىسى: ${brand}`,
    priceLine,
    '',
    `🌿 ئالاھىدىلىكى:`,
    desc,
    '',
    `🛒 تەپسىلاتى ۋە سېتىۋېلىش:`,
    prodUrl,
    '',
    `🚚 تۈركىيە بويىچە تېز ھەم ئىشەنچلىك يەتكۈزۈش كاپالىتى بار!`,
    `📲 زاكاز تېلېفون / WhatsApp: 0555 160 9999 | 0555 071 6031`,
    '',
    `#تەكلىماكان #ئۇيغۇر_تېبابىتى #مىللىي_مەھسۇلات #تەبىئىي_شىپا #teklimakan #uyghurfood #istanbul`
  ].join('\n');
}

// 8. بۈگۈنكى سوسيال مېدىيا يوللاش ھالىتىنى ئېلىش
async function getSocialDailyStatus() {
  const today = getIstanbulDateString();
  const creds = getMetaCredentials();

  let todayRecord = null;
  let recentLogs = [];

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/push_broadcast_logs?type=eq.meta_social_broadcast&order=timestamp.desc&limit=20`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
    });
    if (res.ok) {
      recentLogs = await res.json();
      todayRecord = recentLogs.find(log => {
      try {
        return getIstanbulDateString(new Date(log.timestamp)) === today;
      } catch (e) {
        return (log.timestamp || '').startsWith(today);
      }
    }) || null;
    }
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
  const creds = getMetaCredentials();
  const safeCreds = getSafeCredentials(creds);

  if (!safeCreds.isConfigured && !dryRun) {
    return {
      success: false,
      error: 'Meta ئىجازەت ئاچقۇچى (Access Token) تەڭشەلمىگەن. باشقۇرۇش كۆزنىكىدىن ئاچقۇچنى كىرگۈزۈڭ.'
    };
  }

  // ⏸️ ۋاقىتلىق توختىتىلغان بولسا
  if (creds.autoPostPaused && !force) {
    return {
      success: true,
      skipped: true,
      paused: true,
      reason: 'سوسيال مېدىياغا ئاپتوماتىك يوللاش كۇنۇپكا ئارقىلىق ۋاقىتلىق توختىتىلغان (Paused).'
    };
  }

  // 📅 ھەپتە كۈنلىرى چەكلىمىسىنى تەكشۈرۈش
  const currentDay = String(new Date().getDay());
  if (creds.postDays && Array.isArray(creds.postDays) && !creds.postDays.includes(currentDay) && !force) {
    return {
      success: true,
      skipped: true,
      reason: 'بۈگۈن تەڭشەكتە بېكىتىلگەن سوسيال مېدىيا يوللاش كۈنى ئەمەس.'
    };
  }

  // 🛡️ ئەگەر بۈگۈن ئاللىقاچان چىققان بولسا
  const dailyStatus = await getSocialDailyStatus();
  if (dailyStatus.sentToday && !force && !dryRun) {
    return {
      success: true,
      skipped: true,
      reason: `بۈگۈنكى سوسيال مېدىيا ئېلانى (${dailyStatus.today}) ئاللىقاچان يوللانغان (${dailyStatus.record?.product_name || ''}).`
    };
  }

  // ئەگەر تاۋار بېرىلمىگەن بولسا، ئەڭ ماس كېلىدىغان تاۋارنى ئېلىش
  let targetProduct = product;
  if (!targetProduct) {
    const { getNextRotationalProduct } = require('./push-service');
    targetProduct = await getNextRotationalProduct();
  }

  if (!targetProduct) {
    return { success: false, error: 'ئېلان قىلىدىغان مۇۋاپىق تاۋار تېپىلمىدى.' };
  }

  const caption = customCaption || generateSocialCaption(targetProduct);

  // 🖼️ سۈزۈك سۈرەت ئادرېسىنى بېكىتىش (Meta پەقەت ھەقىقىي سۈزۈك HTTPS URL لارنى قوبۇل قىلىدۇ)
  let imageUrl = `https://teklimakan.com/images/products/${targetProduct.id}.jpg`;
  if (targetProduct.image && targetProduct.image.startsWith('http') && !targetProduct.image.startsWith('data:')) {
    imageUrl = targetProduct.image;
  } else if (targetProduct.image && !targetProduct.image.startsWith('data:')) {
    imageUrl = `https://teklimakan.com/${targetProduct.image.replace(/^\/+/, '')}`;
  }

  if (dryRun) {
    return {
      success: true,
      dryRun: true,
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

  const fbOk = dispatchResults.facebook?.success;
  const igOk = dispatchResults.instagram?.success;
  const overallSuccess = fbOk || igOk;

  // 3. خاتىرىنى Supabase push_broadcast_logs غا ساقلاش
  if (overallSuccess) {
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/push_broadcast_logs`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: 'meta_social_broadcast',
          title: targetProduct.name || 'سوسيال مېدىيا ئېلانى',
          body: caption ? caption.slice(0, 300) : '',
          product_id: targetProduct.id,
          product_name: targetProduct.name,
          facebook_post_url: dispatchResults.facebook?.url || null,
          facebook_post_id: dispatchResults.facebook?.postId || null,
          instagram_post_url: dispatchResults.instagram?.url || null,
          instagram_media_id: dispatchResults.instagram?.mediaId || null,
          timestamp: new Date().toISOString()
        })
      });
    } catch (logErr) {
      console.warn('[MetaService] Log write warning:', logErr.message);
    }
  }

  return {
    success: overallSuccess,
    product: { id: targetProduct.id, name: targetProduct.name },
    imageUrl,
    facebook: dispatchResults.facebook,
    instagram: dispatchResults.instagram,
    message: overallSuccess ? 'سوسيال مېدىياغا مۇۋەپپەقىيەتلىك تارقىتىلدى!' : 'سوسيال مېدىياغا چىقىرىش مەغلۇپ بولدى'
  };
}

module.exports = {
  getMetaCredentials,
  saveMetaCredentials,
  getSafeCredentials,
  testMetaConnection,
  publishToFacebookPage,
  publishToInstagram,
  generateSocialCaption,
  getSocialDailyStatus,
  publishToSocialChannels
};
