/**
 * ================================================================
 * 📸 تەكلىماكان سۇپىسى — سوسيال مېدىيا (Instagram & Facebook) باشقۇرۇش كودى
 * Teklimakan Admin Social Media Module
 * ================================================================
 */

(function () {
  'use strict';

  let currentSettings = null;
  let allProducts = [];
  let captionSaving = false;
  const socialDayNames = { '1': 'دۈشەنبە', '2': 'سەيشەنبە', '3': 'چارشەنبە', '4': 'پەيشەنبە', '5': 'جۈمە', '6': 'شەنبە', '0': 'يەكشەنبە' };
  const socialDayOrder = ['1', '2', '3', '4', '5', '6', '0'];

  function scheduleSummary(s) {
    const days = socialDayOrder.filter(day => (s.postDays || socialDayOrder).includes(day));
    const dayText = days.length === 7 ? 'ھەر كۈنى' : (days.length ? days.map(day => socialDayNames[day]).join('، ') : 'ھېچقانداق كۈن تاللانمىغان');
    return `${dayText}؛ سائەت ${s.postTime || '19:30'} (ئىستانبۇل ۋاقتى).`;
  }

  function socialTodayDay(today, now) {
    if (typeof today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(today)) {
      const date = new Date(`${today}T12:00:00Z`);
      if (!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === today) {
        return date.getUTCDay();
      }
    }
    const weekday = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Istanbul', weekday: 'short'
    }).format(now);
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday);
  }

  function dailyQuotaState(data, now = new Date()) {
    const s = data.settings || {};
    if (data.sentToday === true) {
      return {
        badge: '<i class="fas fa-check-circle"></i> 1/1 (بۈگۈن چىقتى)',
        text: `مەھسۇلات: ${data.record?.product_name || 'ئېلان قىلىندى'}`,
        background: '#dcfce7', color: '#15803d'
      };
    }
    if (Boolean(s.autoPostPaused)) {
      return {
        badge: '<i class="fas fa-pause-circle"></i> ۋاقىتلىق توختىتىلدى',
        text: 'ئاپتوماتىك يوللاش ۋاقىتلىق توختىتىلغان',
        background: '#fef3c7', color: '#b45309'
      };
    }
    if (Array.isArray(s.postDays) && s.postDays.length === 0) {
      return {
        badge: '<i class="fas fa-calendar-times"></i> كۈن تاللانمىغان',
        text: 'ھېچقانداق يوللاش كۈنى تاللانمىغان',
        background: '#f1f5f9', color: '#475569'
      };
    }
    const postDays = s.postDays || socialDayOrder;
    const todayDay = socialTodayDay(data.today, now);
    const postTime = s.postTime || '19:30';
    if (!postDays.includes(String(todayDay))) {
      let nextDayName = '';
      for (let offset = 1; offset <= 7; offset++) {
        const day = String((todayDay + offset) % 7);
        if (postDays.includes(day)) {
          nextDayName = socialDayNames[day];
          break;
        }
      }
      return {
        badge: '<i class="fas fa-calendar-minus"></i> بۈگۈن دەم ئېلىش كۈنى',
        text: `كېيىنكى نۆۋەت: ${nextDayName} سائەت ${postTime}`,
        background: '#f1f5f9', color: '#475569'
      };
    }
    return {
      badge: '<i class="fas fa-clock"></i> 0/1 (تېخى چىقمىدى)',
      text: `بۈگۈن سائەت ${postTime} دە ئاپتوماتىك چىقىدۇ`,
      background: '#eff6ff', color: '#1d4ed8'
    };
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initAdminSocial);
  }

  function initAdminSocial() {
    bindSocialEvents();
    loadSocialStatus();
    loadProductsForSocial();
  }

  function bindSocialEvents() {
    // 🎛️ باش توختىتىش / قوزغىتىش كۇنۇپكىسى
    const btnToggle = document.getElementById('btnToggleAutoSocial');
    if (btnToggle) {
      btnToggle.addEventListener('click', handleToggleAutoSocial);
    }

    // ⏰ ۋاقىت جەدۋىلى ساقلاش
    const btnSaveSchedule = document.getElementById('btnSaveSocialSchedule');
    if (btnSaveSchedule) {
      btnSaveSchedule.addEventListener('click', handleSaveSchedule);
    }

    // 🔑 Meta ئۇلىنىشنى سىناش
    const btnTest = document.getElementById('btnTestMetaConnection');
    if (btnTest) {
      btnTest.addEventListener('click', handleTestConnection);
    }

    // 💾 Meta ئاچقۇچ ساقلاش
    const btnSaveCreds = document.getElementById('btnSaveMetaCredentials');
    if (btnSaveCreds) {
      btnSaveCreds.addEventListener('click', handleSaveCredentials);
    }

    // 🚀 دەرھال چىقىرىش
    const btnPublishNow = document.getElementById('btnSocialPublishNow');
    if (btnPublishNow) {
      btnPublishNow.addEventListener('click', handlePublishNow);
    }

    document.getElementById('socialCustomCaptionInput')?.addEventListener('input', updateSocialPreview);
    document.getElementById('btnSaveSocialCaption')?.addEventListener('click', () => saveSocialCaption(false));
    document.getElementById('btnClearSocialCaption')?.addEventListener('click', () => saveSocialCaption(true));
    syncSocialCaptionEditor();

    // تاۋار تاللانغاندا ئالدىن كۆرۈشنى يېڭىلاش
    const selProd = document.getElementById('socialProductSelect');
    if (selProd) {
      selProd.addEventListener('change', () => { syncSocialCaptionEditor(); updateSocialPreview(); });
    }
  }

  // 1. بارلىق تاۋارلارنى تىزىملىككە چىقىرىش
  async function loadProductsForSocial() {
    const sel = document.getElementById('socialProductSelect');
    if (!sel) return;

    try {
      const res = await fetch('https://hvvxnnnpukgpmwexcniq.supabase.co/rest/v1/products?select=id,name,brand,category,price,image,translations&stock=gt.0&order=name.asc', {
        headers: {
          'apikey': 'sb_publishable_PGV3YrYULBIiX1Xgo0tgag_FQWem2Hp',
          'Authorization': 'Bearer sb_publishable_PGV3YrYULBIiX1Xgo0tgag_FQWem2Hp'
        }
      });
      if (res.ok) {
        allProducts = await res.json();
        sel.innerHTML = '<option value="">-- ئاپتوماتىك كېيىنكى تاۋارنى تاللاش (تەۋسىيە) --</option>' +
          allProducts.map(p => `<option value="${p.id}">${p.id} - ${p.name} (₺${p.price})</option>`).join('');
      }
      syncSocialCaptionEditor();
      updateSocialPreview();
    } catch (e) {
      console.warn('Products load warning for social:', e);
    }
  }

  // 2. ھالەت ۋە تەڭشەكلەرنى ئېلىش
  async function loadSocialStatus() {
    try {
      const res = await fetch('/api/social-broadcast?test=1');
      if (!res.ok) throw new Error('ھالەتنى ئېلىش مەغلۇپ بولدى');
      const data = await res.json();
      currentSettings = data.settings || {};

      renderStatusBadges(data);
      renderScheduleUI(currentSettings);
      renderHistoryTable(data.recentLogs || []);
    } catch (e) {
      console.warn('Social status load error:', e);
    }
  }

  // 3. كۆرسەتكۈچ كارتىلىرىنى يېڭىلاش
  function renderStatusBadges(data) {
    const s = data.settings || {};
    const test = data.connectionTest?.results || {};

    // Instagram ھالىتى
    const igBadge = document.getElementById('socialIgBadge');
    const igText = document.getElementById('socialIgText');
    if (igBadge) {
      if (test.instagram?.connected) {
        igBadge.innerHTML = `<i class="fas fa-check-circle"></i> تۇتاشتى`;
        igBadge.style.background = '#dcfce7';
        igBadge.style.color = '#15803d';
        if (igText) igText.textContent = `${test.instagram.username} (ئاكتىپ)`;
      } else {
        igBadge.innerHTML = `<i class="fas fa-exclamation-circle"></i> تېخى ئۇلانمىدى`;
        igBadge.style.background = '#fef3c7';
        igBadge.style.color = '#b45309';
        if (igText) igText.textContent = '@teklimakancom (تەڭشەش كۈتۈلمەكتە)';
      }
    }

    // Facebook ھالىتى
    const fbBadge = document.getElementById('socialFbBadge');
    const fbText = document.getElementById('socialFbText');
    if (fbBadge) {
      if (test.facebook?.connected) {
        fbBadge.innerHTML = `<i class="fas fa-check-circle"></i> تۇتاشتى`;
        fbBadge.style.background = '#dcfce7';
        fbBadge.style.color = '#15803d';
        if (fbText) fbText.textContent = `${test.facebook.name} (ID: ${test.facebook.id})`;
      } else {
        fbBadge.innerHTML = `<i class="fas fa-exclamation-circle"></i> تېخى ئۇلانمىدى`;
        fbBadge.style.background = '#fef3c7';
        fbBadge.style.color = '#b45309';
        if (fbText) fbText.textContent = 'Facebook Page (تەڭشەش كۈتۈلمەكتە)';
      }
    }

    // كۈندىلىك پۇش ھالىتى
    const quotaBadge = document.getElementById('socialQuotaBadge');
    const quotaText = document.getElementById('socialQuotaText');
    const quota = dailyQuotaState(data);
    if (quotaBadge) {
      quotaBadge.innerHTML = quota.badge;
      quotaBadge.style.background = quota.background;
      quotaBadge.style.color = quota.color;
    }
    if (quotaText) quotaText.textContent = quota.text;

    // Master Toggle كۇنۇپكىسى
    const btnToggle = document.getElementById('btnToggleAutoSocial');
    const masterBadge = document.getElementById('socialMasterBadge');
    const masterText = document.getElementById('socialMasterText');
    const isPaused = Boolean(s.autoPostPaused);

    if (isPaused) {
      if (masterBadge) {
        masterBadge.innerHTML = `<i class="fas fa-pause-circle"></i> ۋاقىتلىق توختىتىلدى`;
        masterBadge.style.background = '#fef3c7';
        masterBadge.style.color = '#b45309';
      }
      if (masterText) {
        masterText.textContent = `سوسيال مېدىياغا ئاپتوماتىك چىقىرىش ۋاقىتلىق توختىتىلدى. ۋاقىت جەدۋىلى: ${scheduleSummary(s)}`;
      }
      if (btnToggle) {
        btnToggle.style.background = '#10b981';
        btnToggle.style.color = '#ffffff';
        btnToggle.innerHTML = `<i class="fas fa-play"></i> <span>قايتا قوزغىتىش (ئاكتىپلاش)</span>`;
      }
    } else {
      if (masterBadge) {
        masterBadge.innerHTML = `<i class="fas fa-check-circle"></i> ئاكتىپ`;
        masterBadge.style.background = '#dcfce7';
        masterBadge.style.color = '#15803d';
      }
      if (masterText) {
        masterText.textContent = `Instagram ۋە Facebook قا ئاپتوماتىك يوللاش جەدۋىلى: ${scheduleSummary(s)}`;
      }
      if (btnToggle) {
        btnToggle.style.background = '#f1f5f9';
        btnToggle.style.color = '#334155';
        btnToggle.innerHTML = `<i class="fas fa-pause"></i> <span>ۋاقىتلىق توختىتىش</span>`;
      }
    }
  }

  // 4. تەڭشەكلەرنى كۆزنەككە تولدۇرۇش
  function renderScheduleUI(s) {
    const timeSelect = document.getElementById('socialScheduleTime');
    if (timeSelect && s.postTime) {
      if (!Array.from(timeSelect.options).some(option => option.value === s.postTime)) {
        timeSelect.add(new Option(s.postTime, s.postTime));
      }
      timeSelect.value = s.postTime;
    }
    document.querySelectorAll('#socialScheduleDays input[data-day]').forEach(input => {
      input.checked = (s.postDays || socialDayOrder).includes(input.dataset.day);
    });

    const pageIdInput = document.getElementById('metaPageIdInput');
    if (pageIdInput && s.pageId) pageIdInput.value = s.pageId;

    const igIdInput = document.getElementById('metaIgIdInput');
    if (igIdInput && s.instagramId) igIdInput.value = s.instagramId;

    const tokenInput = document.getElementById('metaTokenInput');
    if (tokenInput && s.hasToken) {
      tokenInput.placeholder = `ھازىرقى ئاچقۇچ ساقلانغان (${s.maskedToken}) — ئۆزگەرتىش ئۈچۈنلا يېڭىسىنى يېزىڭ`;
    }
  }

  // 5. تارىخ جەدۋىلىنى كۆرسىتىش
  function renderHistoryTable(logs) {
    const tbody = document.getElementById('socialHistoryTbody');
    if (!tbody) return;

    if (!logs || logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 2rem; color: #94a3b8;">تېخى خاتىرە يوق.</td></tr>`;
      return;
    }

    tbody.innerHTML = logs.map(item => {
      const d = item.timestamp ? new Date(item.timestamp).toLocaleString('ug-CN', { timeZone: 'Europe/Istanbul' }) : 'نامەلۇم';
      const igLink = item.instagram_post_url
        ? `<a href="${item.instagram_post_url}" target="_blank" style="color: #e1306c; font-weight: 700; text-decoration: none;"><i class="fab fa-instagram"></i> كۆرۈش</a>`
        : `<span style="color: #94a3b8;">-</span>`;
      const fbLink = item.facebook_post_url
        ? `<a href="${item.facebook_post_url}" target="_blank" style="color: #1877f2; font-weight: 700; text-decoration: none;"><i class="fab fa-facebook"></i> كۆرۈش</a>`
        : `<span style="color: #94a3b8;">-</span>`;

      return `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 0.75rem 1rem; font-size: 0.85rem; color: #64748b;">${d}</td>
          <td style="padding: 0.75rem 1rem; font-weight: 700; color: #0f172a;">${item.product_name || item.product_id || 'نامەلۇم'}</td>
          <td style="padding: 0.75rem 1rem;">${igLink}</td>
          <td style="padding: 0.75rem 1rem;">${fbLink}</td>
          <td style="padding: 0.75rem 1rem;">
            <span style="background: #dcfce7; color: #15803d; font-size: 0.75rem; padding: 2px 8px; border-radius: 9999px; font-weight: 700;">
              <i class="fas fa-check"></i> يوللاندى
            </span>
          </td>
        </tr>
      `;
    }).join('');
  }

  // 6. Master Toggle مەشغۇلاتى
  async function handleToggleAutoSocial() {
    const btn = document.getElementById('btnToggleAutoSocial');
    if (!btn) return;
    const isCurrentlyPaused = Boolean(currentSettings?.autoPostPaused);
    const targetState = !isCurrentlyPaused;

    btn.disabled = true;
    btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> بىر تەرەپ قىلىنماقتا...`;

    try {
      const res = await fetch('/api/social-broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_pause', paused: targetState })
      });
      const data = await res.json();
      if (data.success) {
        if (window.showToast) window.showToast(data.message, 'success');
        await loadSocialStatus();
      } else {
        alert(data.error || 'ساقلاش مەغلۇپ بولدى');
      }
    } catch (e) {
      alert('ئالاقە خاتالىقى: ' + e.message);
    } finally {
      btn.disabled = false;
    }
  }

  // 7. ۋاقىت جەدۋىلى ساقلاش
  async function handleSaveSchedule() {
    const timeVal = document.getElementById('socialScheduleTime')?.value || '19:30';
    const postDays = Array.from(document.querySelectorAll('#socialScheduleDays input[data-day]:checked'), input => input.dataset.day);
    const btn = document.getElementById('btnSaveSocialSchedule');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ساقلىنىۋاتىدۇ...`;
    }

    try {
      const res = await fetch('/api/social-broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_settings',
          postTime: timeVal,
          postDays
        })
      });
      const data = await res.json();
      if (data.success) {
        if (window.showToast) window.showToast('يوللاش ۋاقتى ۋە كۈنلىرى مۇۋەپپەقىيەتلىك ساقلاندى!', 'success');
        await loadSocialStatus();
      } else {
        alert(data.error || 'ساقلاش مەغلۇپ بولدى');
      }
    } catch (e) {
      alert('خاتالىق: ' + e.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<i class="fas fa-save"></i> <span>ۋاقىتنى ساقلاش</span>`;
      }
    }
  }

  // 8. Meta ئۇلىنىشنى سىناش
  async function handleTestConnection() {
    const token = document.getElementById('metaTokenInput')?.value.trim();
    const pageId = document.getElementById('metaPageIdInput')?.value.trim();
    const igId = document.getElementById('metaIgIdInput')?.value.trim();

    const resBox = document.getElementById('metaTestResultBox');
    if (resBox) {
      resBox.style.display = 'block';
      resBox.innerHTML = `<div style="padding: 0.75rem; color: #2563eb;"><i class="fas fa-spinner fa-spin"></i> Meta Graph API دەلىللەنمەكتە...</div>`;
    }

    try {
      const res = await fetch('/api/social-broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test_connection',
          accessToken: token || undefined,
          pageId: pageId || undefined,
          instagramId: igId || undefined
        })
      });
      const data = await res.json();
      if (resBox) {
        if (data.success) {
          const fb = data.results?.facebook;
          const ig = data.results?.instagram;
          resBox.innerHTML = `
            <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 0.85rem; color: #065f46;">
              <strong style="display: block; font-size: 0.95rem; margin-bottom: 0.35rem;"><i class="fas fa-check-circle"></i> دەلىللەندى!</strong>
              ${fb?.connected ? `<div>📘 Facebook: <strong>${fb.name}</strong> (ID: ${fb.id})</div>` : `<div style="color: #b91c1c;">📘 Facebook: ${fb?.error || 'ئۇلانمىدى'}</div>`}
              ${ig?.connected ? `<div>📸 Instagram: <strong>${ig.username}</strong> (ID: ${ig.id})</div>` : `<div style="color: #b91c1c;">📸 Instagram: ${ig?.error || 'ئۇلانمىدى'}</div>`}
            </div>
          `;
        } else {
          resBox.innerHTML = `
            <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 0.85rem; color: #991b1b;">
              <strong><i class="fas fa-times-circle"></i> مەغلۇپ بولدى:</strong> ${data.error || 'ئۇچۇر توغرا ئەمەس'}
            </div>
          `;
        }
      }
    } catch (e) {
      if (resBox) {
        resBox.innerHTML = `<div style="color: #b91c1c;">ئالاقە ئۈزۈلدى: ${e.message}</div>`;
      }
    }
  }

  // 9. Meta ئاچقۇچ ساقلاش
  async function handleSaveCredentials() {
    const token = document.getElementById('metaTokenInput')?.value.trim();
    const pageId = document.getElementById('metaPageIdInput')?.value.trim();
    const igId = document.getElementById('metaIgIdInput')?.value.trim();

    const payload = { action: 'save_settings' };
    if (token) payload.accessToken = token;
    if (pageId) payload.pageId = pageId;
    if (igId) payload.instagramId = igId;

    const btn = document.getElementById('btnSaveMetaCredentials');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ساقلىنىۋاتىدۇ...`;
    }

    try {
      const res = await fetch('/api/social-broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        if (window.showToast) window.showToast('Meta ئاچقۇچلىرى مۇۋەپپەقىيەتلىك ساقلاندى!', 'success');
        const tokenIn = document.getElementById('metaTokenInput');
        if (tokenIn) tokenIn.value = '';
        await loadSocialStatus();
      } else {
        alert(data.error || 'ساقلاش مەغلۇپ بولدى');
      }
    } catch (e) {
      alert('خاتالىق: ' + e.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<i class="fas fa-key"></i> <span>ئاچقۇچلارنى ساقلاش</span>`;
      }
    }
  }

  // 10. ئالدىن كۆرۈشنى يېڭىلاش
  function syncSocialCaptionEditor() {
    const prod = allProducts.find(p => p.id === document.getElementById('socialProductSelect')?.value);
    const input = document.getElementById('socialCustomCaptionInput');
    if (input) input.value = prod?.translations?.custom_social_caption_ug || '';
    for (const id of ['socialCustomCaptionInput', 'btnSaveSocialCaption', 'btnClearSocialCaption']) {
      const element = document.getElementById(id);
      if (element) element.disabled = !prod || captionSaving;
    }
    const badge = document.getElementById('socialCaptionModeBadge');
    if (badge) badge.textContent = prod?.translations?.custom_social_caption_ug?.trim()
      ? 'خاس تېكىست ساقلانغان' : 'ئاپتوماتىك 6 خىل ئۇسلۇب';
  }

  async function saveSocialCaption(clear) {
    const prod = allProducts.find(p => p.id === document.getElementById('socialProductSelect')?.value);
    if (!prod || captionSaving) return false;
    const input = document.getElementById('socialCustomCaptionInput');
    const caption = clear ? '' : (input?.value || '');
    if (clear && input) { input.value = ''; updateSocialPreview(); }
    captionSaving = true;
    for (const id of ['socialCustomCaptionInput', 'btnSaveSocialCaption', 'btnClearSocialCaption']) {
      const element = document.getElementById(id);
      if (element) element.disabled = true;
    }
    try {
      const res = await fetch('/api/social-broadcast', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_product_caption', productId: prod.id, caption })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'خاس تېكىستنى ساقلىغىلى بولمىدى.');
      prod.translations = { ...prod.translations };
      if (data.hasCustomCaption) prod.translations.custom_social_caption_ug = data.savedCaption;
      else delete prod.translations.custom_social_caption_ug;
      if (document.getElementById('socialProductSelect')?.value === prod.id) {
        syncSocialCaptionEditor();
        const preview = document.getElementById('socialPreviewCaption');
        if (preview) preview.textContent = data.previewCaption;
      }
      window.showToast?.(clear ? 'ئاپتوماتىك ئۇسلۇبقا قايتۇرۇلدى.' : 'خاس تېكىست ساقلاندى.', 'success');
      return true;
    } catch (error) {
      window.showToast?.('خاس تېكىستنى ساقلىغىلى بولمىدى.', 'error');
      return false;
    } finally {
      captionSaving = false;
      const selected = allProducts.find(p => p.id === document.getElementById('socialProductSelect')?.value);
      for (const id of ['socialCustomCaptionInput', 'btnSaveSocialCaption', 'btnClearSocialCaption']) {
        const element = document.getElementById(id);
        if (element) element.disabled = !selected;
      }
    }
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

  function updateSocialPreview() {
    const prodId = document.getElementById('socialProductSelect')?.value;
    const previewImg = document.getElementById('socialPreviewImage');
    const previewTitle = document.getElementById('socialPreviewTitle');
    const previewCaption = document.getElementById('socialPreviewCaption');

    if (!prodId) {
      if (previewTitle) previewTitle.textContent = 'بۈگۈنكى تاللانغان تاۋار ئاپتوماتىك قاچىلىنىدۇ';
      if (previewCaption) previewCaption.textContent = 'سۈرەت ۋە تونۇشتۇرۇش تېكىستى (ئۇلانمىسىز، باھاسىز) Meta گە دەل ۋاقتىدا چىقىرىلىدۇ.';
      return;
    }

    const prod = allProducts.find(p => p.id === prodId);
    if (!prod) return;

    if (previewTitle) previewTitle.textContent = `✨ ${softenSocialMedicalClaims(sanitizeSocialText(prod.translations?.ug?.name || prod.name) || 'تەبىئىي مەھسۇلات')}`;
    if (previewCaption) {
      previewCaption.textContent = formatCustomSocialCaption(document.getElementById('socialCustomCaptionInput')?.value ?? prod.translations?.custom_social_caption_ug, prod) || `🛒 تەپسىلاتى ۋە نۆۋەتتىكى باھاسى بىيو (Bio) دىكى رەسمىي تور بېكىتىمىزدە.\n\n@teklimakancom\n\n${buildSocialHashtags(prod).join('\n')}`;
    }
    if (previewImg) {
      const normalImage = prod.image || `/api/product-image?id=${encodeURIComponent(prod.id)}`;
      const cleanId = String(prod.id).toUpperCase();
      const staticShare = /^PRD-\d+$/.test(cleanId)
        ? `https://teklimakan.com/images/products/${cleanId}-share-ug.jpg`
        : null;
      const customShare = prod.translations?.share_image_ug
        ? (/^https?:\/\//i.test(prod.translations.share_image_ug)
          ? prod.translations.share_image_ug
          : `/api/product-image?id=${encodeURIComponent(prod.id)}&variant=share-ug`)
        : null;
      const candidates = [customShare, staticShare, `/api/product-image?id=${encodeURIComponent(prod.id)}&variant=share-ug`, normalImage].filter(Boolean);
      const first = candidates.shift();
      previewImg.onerror = () => {
        const next = candidates.shift();
        if (!candidates.length) previewImg.onerror = null;
        if (next) previewImg.src = next;
      };
      if (first) previewImg.src = first;
    }
  }

  // 11. دەرھال سوسيال مېدىياغا چىقىرىش
  function isSocialCaptionDirty(prod) {
    const input = document.getElementById('socialCustomCaptionInput');
    return Boolean(input && input.value.trim() !== (prod.translations?.custom_social_caption_ug || ''));
  }

  async function handlePublishNow() {
    if (captionSaving) {
      const message = 'خاس تېكىست ساقلىنىۋاتىدۇ، بىر سېكۇنت ساقلاڭ.';
      if (window.showToast) window.showToast(message, 'info');
      else alert(message);
      return;
    }
    const prodId = document.getElementById('socialProductSelect')?.value;
    const prod = prodId ? allProducts.find(p => p.id === prodId) : null;

    if (!confirm('بۇ تاۋارنى ھازىرلا Instagram (@teklimakancom) ۋە Facebook سەھىپىسىگە تەڭلا يوللامسىز؟')) {
      return;
    }

    if (prod && isSocialCaptionDirty(prod)) {
      if (!await saveSocialCaption(false)) return;
      // Selection can change while the save request is pending.
      if (document.getElementById('socialProductSelect')?.value !== prod.id || isSocialCaptionDirty(prod)) return;
    }

    const btn = document.getElementById('btnSocialPublishNow');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> يوللانماقتا... (Meta دەلىللەۋاتىدۇ)`;
    }

    try {
      const res = await fetch('/api/social-broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'publish_now',
          product: prod || undefined
        })
      });
      const data = await res.json();
      if (data.success) {
        if (window.showToast) window.showToast('🎉 سوسيال مېدىياغا مۇۋەپپەقىيەتلىك پوست بولدى!', 'success');
        await loadSocialStatus();
      } else {
        alert(data.error || 'يوللاش مەغلۇپ بولدى');
      }
    } catch (e) {
      alert('خاتالىق: ' + e.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<i class="fas fa-paper-plane"></i> <span>ھازىرلا Instagram & FB غا يوللاش</span>`;
      }
    }
  }

  if (typeof window !== 'undefined') {
    window.loadSocialStatus = loadSocialStatus;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { dailyQuotaState };
  }
})();
