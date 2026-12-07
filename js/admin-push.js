/**
 * ================================================================
 * 🚀 تەكلىماكان سۇپىسى — پۇش ئۇقتۇرۇش باشقۇرۇش كودى (Admin Push Center)
 * Teklimakan Admin FCM Push Notification Controller
 * ================================================================
 */

(function () {
  const pushDayNames = { '1': 'دۈشەنبە', '2': 'سەيشەنبە', '3': 'چارشەنبە', '4': 'پەيشەنبە', '5': 'جۈمە', '6': 'شەنبە', '0': 'يەكشەنبە' };
  const pushDayOrder = ['1', '2', '3', '4', '5', '6', '0'];
  const normalizedDays = days => Array.isArray(days) ? pushDayOrder.filter(day => days.includes(day)) : pushDayOrder.slice();

  function pushScheduleSummary(pushDays) {
    const days = normalizedDays(pushDays);
    const label = days.length === 7 ? 'ھەر كۈنى' : days.length === 0 ? 'ھېچقانداق كۈن تاللانمىغان' : `تاللانغان كۈنلەر: ${days.map(day => pushDayNames[day]).join('، ')}`;
    return `${label}؛ سائەت 17:30 (ئىستانبۇل ۋاقتى).`;
  }

  function collectCheckedPushDays(inputs) {
    const checked = Array.from(inputs).filter(input => input.checked).map(input => input.getAttribute('data-day'));
    return pushDayOrder.filter(day => checked.includes(day));
  }

  function pushDailyQuotaState(ds, now = new Date()) {
    const days = normalizedDays(ds.pushDays);
    let todayDay = ds.todayWeekday;
    if (!Number.isInteger(todayDay) || todayDay < 0 || todayDay > 6) {
      try {
        todayDay = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Istanbul', weekday: 'short' }).format(now));
      } catch (e) {
        todayDay = new Date(now.getTime() + 10800000).getUTCDay();
      }
    }
    if (ds.sentToday) return { state: 'sent', badge: '1 / 1 (تولدى - قۇلۇپلاندى)', subtext: 'بۈگۈن پۇش ئەۋەتىلگەن، كۈندىلىك چەك توشتى.', banner: 'بۈگۈنكى پۇش چەكلىمىسى توشتى؛ قوشۇمچە ئاپتوماتىك پۇش ئەۋەتىلمەيدۇ.', background: '#fef2f2', color: '#991b1b', border: '#fca5a5' };
    if (ds.autoPushPaused) return { state: 'paused', badge: '0 / 1 (ۋاقىتلىق توختىتىلدى)', subtext: 'ئاپتوماتىك پۇش ۋاقىتلىق توختىتىلغان.', banner: 'ئاپتوماتىك پۇش ۋاقىتلىق توختىتىلدى؛ يوللاش كۈنلىرىنى داۋاملىق تەھرىرلىيەلەيسىز.', background: '#fffbeb', color: '#92400e', border: '#fde68a' };
    if (days.length === 0) return { state: 'empty', badge: 'كۈن تاللانمىغان', subtext: 'پۇش يوللاش ئۈچۈن كۈنلەرنى تاللاپ ساقلاڭ.', banner: 'ھېچقانداق پۇش كۈنى تاللانمىغان؛ ئاپتوماتىك پۇش يوللانمايدۇ.', background: '#f1f5f9', color: '#334155', border: '#cbd5e1' };
    if (!days.includes(String(todayDay))) {
      let nextDay;
      for (let offset = 1; offset <= 7; offset++) {
        const day = String((todayDay + offset) % 7);
        if (days.includes(day)) { nextDay = day; break; }
      }
      const next = `كېيىنكى نۆۋەت: ${pushDayNames[nextDay]} سائەت 17:30`;
      return { state: 'offDay', badge: 'بۈگۈن دەم ئېلىش كۈنى', subtext: next, banner: `بۈگۈن ئاپتوماتىك پۇش يوللانمايدۇ. ${next}`, nextDay, background: '#f1f5f9', color: '#334155', border: '#cbd5e1' };
    }
    return { state: 'active', badge: '0 / 1 (تېخى ئەۋەتىلمىدى)', subtext: 'بۈگۈن سائەت 17:30 دە ئاپتوماتىك ئەۋەتىلىدۇ', banner: 'بۈگۈن سائەت 17:30 دە ئاپتوماتىك ئەۋەتىلىدۇ؛ قولدا ئەۋەتسىڭىز بۈگۈنكى ئاپتوماتىك پۇش توختايدۇ.', background: '#ecfdf5', color: '#065f46', border: '#a7f3d0' };
  }

  const helpers = { pushScheduleSummary, pushDailyQuotaState, collectCheckedPushDays };
  if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
  if (typeof window === 'undefined') return;
  window.TeklimakanAdminPushHelpers = helpers;

  let isPushInitialized = false;

  // 1. تېز قېلىپلار ئامبىرى
  const TEMPLATES = {
    discount: {
      title: '💥 بۈگۈنكى ئالاھىدە ئېتىبار باشلاندى!',
      body: 'تەكلىماكان سۇپىسىدىكى بارلىق تەبىئىي تاۋارلارغا 20% ئېتىبار بېرىلدى. قاچىلاپ كۆرۈپ بېقىڭ!',
      url: 'https://www.teklimakan.com/',
      image: 'https://www.teklimakan.com/images/favicon.png'
    },
    new_product: {
      title: '✨ يېڭى ئۆزگىچە مەھسۇلات كەلدى!',
      body: 'دۇكىنىمىزغا ساپ ئەسلى تەبىئىي مەھسۇلاتلار يېڭىدىن قوشۇلدى، ھازىرلا كۆرۈپ زاكاز قىلىڭ.',
      url: 'https://www.teklimakan.com/',
      image: ''
    },
    free_shipping: {
      title: '🚚 ھەقسىز يەتكۈزۈش پائالىيىتى!',
      body: 'بۈگۈنكى بارلىق زاكازلار ھەقسىز يەتكۈزۈپ بېرىلىدۇ! پۇرسەتنى غەنىيمەت بىلىڭ.',
      url: 'https://www.teklimakan.com/',
      image: ''
    },
    gift: {
      title: '🎁 سىز ئۈچۈن مەخسۇس سوۋغات كۇپونى!',
      body: 'تەكلىماكان ئەپىدىن سىزگە 50 لىرالىق ئېتىبار كۇپونى سوۋغات قىلىندى، ھازىرلا پايدىلىنىڭ.',
      url: 'https://www.teklimakan.com/',
      image: ''
    }
  };

  // 2. كۆرۈنمە يۈزنى دەسلەپلەشتۈرۈش
  async function initPushAdminView() {
    updateLivePreview();
    bindEvents();
    await checkFcmStatus();
  }

  // 3. ھادىسە تىڭشىغۇچلارنى باغلاش
  function bindEvents() {
    if (isPushInitialized) return;
    isPushInitialized = true;

    const titleInput = document.getElementById('pushTitleInput');
    const bodyInput = document.getElementById('pushBodyInput');
    const urlInput = document.getElementById('pushUrlInput');
    const imgInput = document.getElementById('pushImageInput');
    const btnSend = document.getElementById('btnSendPushNotification');

    if (titleInput) titleInput.addEventListener('input', updateLivePreview);
    if (bodyInput) bodyInput.addEventListener('input', updateLivePreview);
    if (imgInput) imgInput.addEventListener('input', updateLivePreview);

    if (btnSend) {
      btnSend.addEventListener('click', handleSendPush);
    }

    document.getElementById('btnSavePushSchedule')?.addEventListener('click', handleSavePushSchedule);

    const btnToggleAuto = document.getElementById('btnToggleAutoPush');
    if (btnToggleAuto) {
      btnToggleAuto.addEventListener('click', handleToggleAutoPush);
    }

    // تېز قېلىپ كۇنۇپكىلىرىنى باغلاش
    document.querySelectorAll('[data-push-template]').forEach(btn => {
      btn.addEventListener('click', function () {
        const key = this.getAttribute('data-push-template');
        applyTemplate(key);
      });
    });
  }

  // 4. قېلىپنى كىرگۈزۈش
  function applyTemplate(key) {
    const tpl = TEMPLATES[key];
    if (!tpl) return;

    const titleInput = document.getElementById('pushTitleInput');
    const bodyInput = document.getElementById('pushBodyInput');
    const urlInput = document.getElementById('pushUrlInput');
    const imgInput = document.getElementById('pushImageInput');

    if (titleInput) titleInput.value = tpl.title;
    if (bodyInput) bodyInput.value = tpl.body;
    if (urlInput && tpl.url) urlInput.value = tpl.url;
    if (imgInput) imgInput.value = tpl.image || '';

    updateLivePreview();

    // ئەسكەرتىش چىقىرىش
    showPushAlert('info', `«${tpl.title}» قېلىپى جەدۋەلگە كىرگۈزۈلدى.`);
  }

  // 5. يانفون نەق مەيدان كۆرۈنۈشى (Live Mobile Mockup Preview)
  function updateLivePreview() {
    const title = (document.getElementById('pushTitleInput')?.value || '').trim() || 'تەكلىماكان پۇش ئۇقتۇرۇشى';
    const body = (document.getElementById('pushBodyInput')?.value || '').trim() || 'بۇ يەردە ئۇقتۇرۇش مەزمۇنى كۆرۈنىدۇ...';
    const imgUrl = (document.getElementById('pushImageInput')?.value || '').trim();

    const previewTitle = document.getElementById('phonePreviewTitle');
    const previewBody = document.getElementById('phonePreviewBody');
    const previewImg = document.getElementById('phonePreviewImage');

    if (previewTitle) previewTitle.textContent = title;
    if (previewBody) previewBody.textContent = body;
    if (previewImg) {
      if (imgUrl) {
        previewImg.src = imgUrl;
        previewImg.style.display = 'block';
      } else {
        previewImg.style.display = 'none';
      }
    }
  }

  let lastDailyStatus = null;

  // 6. FCM سىستېما ھالىتى ۋە بۈگۈنكى پۇش چەكلىمىسىنى تەكشۈرۈش
  async function checkFcmStatus() {
    const statusBadge = document.getElementById('fcmStatusBadge');
    const quotaBadge = document.getElementById('pushQuotaCardBadge');
    const quotaSubtext = document.getElementById('pushQuotaCardSubtext');
    const statusBanner = document.getElementById('pushDailyStatusBanner');
    const forceLabel = document.getElementById('pushForceCheckboxLabel');
    const forceCheckbox = document.getElementById('pushForceCheckbox');

    try {
      const res = await fetch('/api/send-push');
      const data = await res.json();
      lastDailyStatus = data.dailyStatus || null;

      if (data.ready && data.success) {
        if (statusBadge) {
          statusBadge.innerHTML = `<span style="display: inline-flex; align-items: center; gap: 0.35rem; background: #ecfdf5; color: #059669; padding: 4px 10px; border-radius: 9999px; font-weight: 800; font-size: 0.8rem; border: 1px solid #a7f3d0;"><i class="fas fa-check-circle"></i> سىستېما تەييار (${data.projectId})</span>`;
        }
        renderHistoryList(data.recentHistory || []);
      } else {
        if (statusBadge) {
          statusBadge.innerHTML = `<span style="background: #fef2f2; color: #dc2626; padding: 4px 10px; border-radius: 9999px; font-weight: 800; font-size: 0.8rem;"><i class="fas fa-exclamation-triangle"></i> تەڭشەلمىگەن</span>`;
        }
      }

      // 🛡️ كۈندىلىك 1لا پۇش سىياسىتى ۋە باش كونترول ھالىتىنى يېڭىلاش
      if (data.dailyStatus) {
        const ds = data.dailyStatus;
        const days = normalizedDays(ds.pushDays);
        document.querySelectorAll('#pushScheduleDays input[data-day]').forEach(input => {
          input.checked = days.includes(input.getAttribute('data-day'));
        });
        const isPaused = Boolean(ds.autoPushPaused);

        // 🎛️ باش كونترول كۇنۇپكىسى (Master Toggle Button) ھالىتىنى يېڭىلاش
        const masterBadge = document.getElementById('pushMasterStatusBadge');
        const masterText = document.getElementById('pushMasterStatusText');
        const masterIcon = document.getElementById('pushMasterToggleIcon');
        const btnToggle = document.getElementById('btnToggleAutoPush');

        if (isPaused) {
          if (masterBadge) {
            masterBadge.innerHTML = '<i class="fas fa-pause-circle"></i> ۋاقىتلىق توختىتىلدى';
            masterBadge.style.background = '#fef3c7';
            masterBadge.style.color = '#b45309';
            masterBadge.style.borderColor = '#fde68a';
          }
          if (masterText) {
            masterText.textContent = 'ئاپتوماتىك پۇش ۋاقىتلىق توختىتىلدى. ' + pushScheduleSummary(days);
          }
          if (masterIcon) {
            masterIcon.style.background = '#fef3c7';
            masterIcon.style.color = '#d97706';
            masterIcon.innerHTML = '<i class="fas fa-pause"></i>';
          }
          if (btnToggle) {
            btnToggle.style.background = '#10b981';
            btnToggle.style.color = '#ffffff';
            btnToggle.innerHTML = '<i class="fas fa-play"></i> <span>قايتا قوزغىتىش (ئاكتىپلاش)</span>';
          }
        } else {
          if (masterBadge) {
            masterBadge.innerHTML = '<i class="fas fa-check-circle"></i> ئاكتىپ';
            masterBadge.style.background = '#dcfce7';
            masterBadge.style.color = '#15803d';
            masterBadge.style.borderColor = '#86efac';
          }
          if (masterText) {
            masterText.textContent = 'ئاپتوماتىك پۇش ئاكتىپ. ' + pushScheduleSummary(days);
          }
          if (masterIcon) {
            masterIcon.style.background = '#ecfdf5';
            masterIcon.style.color = '#059669';
            masterIcon.innerHTML = '<i class="fas fa-play-circle"></i>';
          }
          if (btnToggle) {
            btnToggle.style.background = '#f1f5f9';
            btnToggle.style.color = '#334155';
            btnToggle.innerHTML = '<i class="fas fa-pause"></i> <span>ۋاقىتلىق توختىتىش</span>';
          }
        }

        const state = pushDailyQuotaState(ds);
        if (quotaBadge) {
          quotaBadge.textContent = state.badge;
          quotaBadge.style.color = state.color;
        }
        if (quotaSubtext) quotaSubtext.textContent = state.subtext;
        if (statusBanner) {
          Object.assign(statusBanner.style, { display: 'flex', background: state.background, borderColor: state.border, color: state.color });
          statusBanner.textContent = state.banner;
        }
        if (forceLabel) forceLabel.style.display = ds.sentToday ? 'flex' : 'none';
        if (!ds.sentToday && forceCheckbox) forceCheckbox.checked = false;
      }

    } catch (err) {
      if (statusBadge) {
        statusBadge.innerHTML = `<span style="background: #fffbeb; color: #d97706; padding: 4px 10px; border-radius: 9999px; font-weight: 800; font-size: 0.8rem;"><i class="fas fa-info-circle"></i> ئالاقە كۈتۈلمەكتە</span>`;
      }
    }
  }

  async function handleSavePushSchedule() {
    const button = document.getElementById('btnSavePushSchedule');
    const pushDays = collectCheckedPushDays(document.querySelectorAll('#pushScheduleDays input[data-day]'));
    if (button) button.disabled = true;
    try {
      const res = await fetch('/api/send-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer teklimakan2026' },
        body: JSON.stringify({ action: 'save_push_schedule', pushDays })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'پۇش كۈنلىرىنى ساقلىغىلى بولمىدى.');
      showPushAlert('success', data.message || 'پۇش يوللاش كۈنلىرى ساقلاندى!');
      await checkFcmStatus();
    } catch (err) {
      showPushAlert('error', err.message);
    } finally {
      if (button) button.disabled = false;
    }
  }

  // 7. ئۇقتۇرۇش ئەۋەتىشنى بىر تەرەپ قىلىش
  async function handleSendPush() {
    const titleInput = document.getElementById('pushTitleInput');
    const bodyInput = document.getElementById('pushBodyInput');
    const urlInput = document.getElementById('pushUrlInput');
    const imgInput = document.getElementById('pushImageInput');
    const dryRunCheckbox = document.getElementById('pushDryRunCheckbox');
    const forceCheckbox = document.getElementById('pushForceCheckbox');
    const btnSend = document.getElementById('btnSendPushNotification');

    const title = (titleInput?.value || '').trim();
    const body = (bodyInput?.value || '').trim();
    const url = (urlInput?.value || 'https://www.teklimakan.com/').trim();
    const image = (imgInput?.value || '').trim();
    const dryRun = Boolean(dryRunCheckbox?.checked);
    const force = Boolean(forceCheckbox?.checked);

    if (!title) {
      showPushAlert('error', '⚠️ ئىلتپماس، ئۇقتۇرۇش تېمىسىنى كىرگۈزۈڭ!');
      if (titleInput) titleInput.focus();
      return;
    }
    if (!body) {
      showPushAlert('error', '⚠️ ئىلتپماس، ئۇقتۇرۇش مەزمۇنىنى كىرگۈزۈڭ!');
      if (bodyInput) bodyInput.focus();
      return;
    }

    // 🛡️ توقۇنۇش ۋە كۈندىلىك 1لا پۇش چەكلىمىسىنى ئالدىن تەكشۈرۈش
    if (!dryRun && lastDailyStatus?.sentToday && !force) {
      showPushAlert('error', '⚠️ بۈگۈنكى كۈندىلىك پۇش چەكلىمىسى (1/1) ئاللىقاچان توشتى! خېرىدارلارنى بىزار قىلماسلىق سىياسىتى بويىچە قايتا ئەۋەتىلمەيدۇ. ئەگەر جىددىي بولۇپ چوقۇم چىقىرىش زۆرۈر بولسا، تۆۋەندىكى «⚠️ بۈگۈن 1/1 قېتىم تولغان بولسىمۇ، جىددىي قوشۇمچە پۇش ئەۋەتىش» تاللانمىسىنى تاللاڭ.');
      return;
    }

    // ئەۋەتىش كۇنۇپكىسىنى قۇلۇپلاش ۋە كۆرۈنۈشىنى ئۆزگەرتىش
    const originalBtnHtml = btnSend.innerHTML;
    btnSend.disabled = true;
    btnSend.style.opacity = '0.7';
    btnSend.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>ئۇقتۇرۇش بارلىق تېلېفونلارغا چىقىرىلىۋاتىدۇ...</span>';
    showPushAlert('info', 'Google Firebase Cloud Messaging بۇلۇتىغا ئۇلىنىپ ئۇقتۇرۇش چىقىرىلماقتا...');

    try {
      const response = await fetch('/api/send-push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer teklimakan2026'
        },
        body: JSON.stringify({
          action: 'broadcast',
          title,
          body,
          url,
          image,
          topic: 'all_users',
          dryRun,
          force
        })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        showPushAlert('success', `🎉 ${result.message || 'ئۇقتۇرۇش بارلىق خېرىدارلارنىڭ يانفونىغا مۇۋەپپەقىيەتلىك تارقىتىلدى!'}`);
        await checkFcmStatus();
      } else {
        showPushAlert('error', `❌ ئەۋەتىش توختىتىلدى: ${result.error || 'نامەلۇم سەۋەب'}`);
      }
    } catch (err) {
      showPushAlert('error', `❌ تور ياكى مۇلازىمەت ئالاقە خاتالىقى: ${err.message}`);
    } finally {
      btnSend.disabled = false;
      btnSend.style.opacity = '1';
      btnSend.innerHTML = originalBtnHtml;
    }
  }

  // 8. نەتىجە ئەسكەرتىش كۆرسەتكۈچى
  function showPushAlert(type, message) {
    const alertBox = document.getElementById('pushSendResultAlert');
    if (!alertBox) return;

    let bg = '#eff6ff', border = '#3b82f6', color = '#1d4ed8', icon = 'fa-info-circle';
    if (type === 'success') {
      bg = '#ecfdf5'; border = '#10b981'; color = '#047857'; icon = 'fa-check-circle';
    } else if (type === 'error') {
      bg = '#fef2f2'; border = '#ef4444'; color = '#b91c1c'; icon = 'fa-times-circle';
    }

    alertBox.style.display = 'flex';
    alertBox.style.background = bg;
    alertBox.style.borderColor = border;
    alertBox.style.color = color;
    alertBox.innerHTML = `
      <div style="font-size: 1.25rem; flex-shrink: 0;"><i class="fas ${icon}"></i></div>
      <div style="font-size: 0.92rem; font-weight: 700; line-height: 1.5;">${message}</div>
    `;
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // 9. ئەۋەتىلگەن ئۇقتۇرۇشلار تارىخىنى سىزىش
  function renderHistoryList(list) {
    const container = document.getElementById('pushHistoryList');
    if (!container) return;

    if (!list || list.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; color: #94a3b8; padding: 2rem 1rem; font-size: 0.88rem;">
          <i class="fas fa-inbox" style="font-size: 2.5rem; color: #cbd5e1; display: block; margin-bottom: 0.5rem;"></i>
          ھازىرچە تارقىتىلغان ئۇقتۇرۇش يوق.
        </div>
      `;
      return;
    }

    let html = '<div style="display: flex; flex-direction: column; gap: 0.75rem;">';
    list.forEach(item => {
      const timeStr = item.sentAt ? new Date(item.sentAt).toLocaleString('ug-CN', { hour12: false }) : '';
      const dryTag = item.dryRun ? '<span style="background: #fef3c7; color: #d97706; padding: 1px 6px; border-radius: 4px; font-size: 0.7rem; font-weight: 800;">سىناق</span>' : '<span style="background: #dcfce7; color: #15803d; padding: 1px 6px; border-radius: 4px; font-size: 0.7rem; font-weight: 800;">تارقىتىلدى</span>';

      html += `
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 0.85rem 1rem; box-shadow: 0 1px 3px rgba(0,0,0,0.04);">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.35rem; gap: 0.5rem;">
            <strong style="color: #0f172a; font-size: 0.92rem;">${item.title}</strong>
            <div style="display: flex; align-items: center; gap: 0.4rem;">
              ${dryTag}
              <span style="font-size: 0.75rem; color: #64748b; font-family: monospace;">${timeStr}</span>
            </div>
          </div>
          <div style="font-size: 0.84rem; color: #475569; line-height: 1.4; margin-bottom: 0.35rem;">
            ${item.body}
          </div>
          ${item.url ? `<div style="font-size: 0.76rem; color: #2563eb; direction: ltr; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"><i class="fas fa-link"></i> ${item.url}</div>` : ''}
        </div>
      `;
    });
    html += '</div>';
    container.innerHTML = html;
  }

  // 10. ئاپتوماتىك پۇشنى ۋاقىتلىق توختىتىش / قايتا قوزغىتىش بىر تەرەپ قىلغۇچ
  async function handleToggleAutoPush() {
    const btnToggle = document.getElementById('btnToggleAutoPush');
    if (!btnToggle) return;
    const currentlyPaused = Boolean(lastDailyStatus?.autoPushPaused);
    const newPausedState = !currentlyPaused;

    const originalHtml = btnToggle.innerHTML;
    btnToggle.disabled = true;
    btnToggle.style.opacity = '0.7';
    btnToggle.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>تەڭشەلمەكتە...</span>';

    try {
      const res = await fetch('/api/send-push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer teklimakan2026'
        },
        body: JSON.stringify({
          action: 'toggle_auto_push',
          paused: newPausedState
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showPushAlert('success', data.message || (newPausedState ? '⏸️ ئاپتوماتىك پۇش ۋاقىتلىق توختىتىلدى.' : '🟢 ئاپتوماتىك پۇش قايتا قوزغىتىلدى.'));
        await checkFcmStatus();
      } else {
        showPushAlert('error', '❌ خاتالىق كۆرۈلدى: ' + (data.error || 'تەڭشەش مەغلۇپ بولدى'));
      }
    } catch (err) {
      showPushAlert('error', '❌ ئالاقە خاتالىقى: ' + err.message);
    } finally {
      btnToggle.disabled = false;
      btnToggle.style.opacity = '1';
    }
  }

  // سىستېمىغا ئاشكارىلاش
  window.checkFcmStatus = checkFcmStatus;
  window.handleSavePushSchedule = handleSavePushSchedule;
  window.initPushAdminView = initPushAdminView;
  window.applyPushTemplate = applyTemplate;
  window.handleToggleAutoPush = handleToggleAutoPush;
})();
