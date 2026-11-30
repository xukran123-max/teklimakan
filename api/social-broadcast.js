/**
 * ================================================================
 * 📸 تەكلىماكان سۇپىسى — Meta سوسيال مېدىيا ئاپتوماتلاشتۇرۇش Serverless API
 * Teklimakan Social Media (Instagram & Facebook) API Handler
 * ================================================================
 */

const {
  getSafeCredentials,
  saveMetaCredentials,
  testMetaConnection,
  getSocialDailyStatus,
  publishToSocialChannels
} = require('../lib/meta-service');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // 1. GET: ھالەت، تەڭشەكلەر ۋە كۈندىلىك تارىخ
  if (req.method === 'GET') {
    try {
      const dailyStatus = await getSocialDailyStatus();
      const testConn = (req.query && req.query.test) ? await testMetaConnection() : null;

      return res.status(200).json({
        success: true,
        ...dailyStatus,
        connectionTest: testConn
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  // 2. POST ھەرىكەتلىرى
  if (req.method === 'POST') {
    const body = req.body || {};
    const action = body.action || 'status';

    try {
      // A. Meta ئۇلىنىشىنى سىناش
      if (action === 'test_connection') {
        const testRes = await testMetaConnection(body.accessToken, body.pageId, body.instagramId);
        return res.status(200).json(testRes);
      }

      // B. تەڭشەكلەر ۋە ئاچقۇچلارنى ساقلاش
      if (action === 'save_settings') {
        const updatePayload = {};
        if (body.accessToken !== undefined) updatePayload.accessToken = String(body.accessToken).trim();
        if (body.pageId !== undefined) updatePayload.pageId = String(body.pageId).trim();
        if (body.instagramId !== undefined) updatePayload.instagramId = String(body.instagramId).trim();
        if (body.autoPostPaused !== undefined) updatePayload.autoPostPaused = Boolean(body.autoPostPaused);
        if (body.postTime !== undefined) updatePayload.postTime = String(body.postTime).trim();
        if (body.postDays !== undefined) updatePayload.postDays = body.postDays;

        const saveRes = saveMetaCredentials(updatePayload);
        return res.status(200).json(saveRes);
      }

      // C. ۋاقىتلىق توختىتىش / قايتا قوزغىتىش (Master Toggle)
      if (action === 'toggle_pause') {
        const paused = Boolean(body.paused);
        saveMetaCredentials({ autoPostPaused: paused });
        return res.status(200).json({
          success: true,
          paused,
          message: paused ? 'سوسيال مېدىياغا ئاپتوماتىك يوللاش ۋاقىتلىق توختىتىلدى (دەمدە).' : 'سوسيال مېدىيا ئاپتوماتىك نەشرىياتى قايتا قوزغىتىلدى!'
        });
      }

      // D. ھازىرلا دەرھال چىقىرىش (Instant Publish Now)
      if (action === 'publish_now') {
        const force = Boolean(body.force);
        const dryRun = Boolean(body.dryRun);
        const customCaption = body.customCaption || null;
        const targetProduct = body.product || null;

        const pubRes = await publishToSocialChannels({
          product: targetProduct,
          customCaption,
          force: true, // قولدا بۇيرۇق بەرگەندە كۈندىلىك چەككە قارىماي چىقىرىش
          dryRun
        });

        return res.status(200).json(pubRes);
      }

      // E. ئاپتوماتىك پۇشقا ماس كۈندىلىك ئىجرا
      if (action === 'run_auto') {
        const autoRes = await publishToSocialChannels({
          dryRun: Boolean(body.dryRun),
          force: Boolean(body.force)
        });
        return res.status(200).json(autoRes);
      }

      return res.status(400).json({ success: false, error: 'نامەلۇم ھەرىكەت (action)' });
    } catch (err) {
      console.error('[SocialBroadcastAPI] Error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
};
